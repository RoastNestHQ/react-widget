import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { RoastnestContext } from "../../../core/context";
import { WidgetTheme } from "../../../shared/types";
import ApiInstance from "../../../shared/utils/api";
import { buildClientMetadata } from "../../../shared/utils/metadata";
import { devLog } from "../../../shared/utils/devLog";
import { mergeDeep } from "../../../utils/mergeDeep";
import { VisitorManager } from "../../referral/core/VisitorManager";
import { RatingRuntime, RatingSubmitArgs } from "../context";
import { resolveConfig, isValidValue } from "../core/resolveConfig";
import { RatingStorage } from "../core/RatingStorage";
import { RatingConfig, RatingResult, RatingSubmitHandler } from "../types";

interface RuntimeOptions {
	/** Skip all work - used when a parent RatingProvider already supplies the runtime. */
	enabled: boolean;
	mode?: "cloud" | "self-hosted";
	ratings?: Record<string, Partial<RatingConfig>>;
	onSubmit?: RatingSubmitHandler;
	onSubmitted?: (result: RatingResult) => void;
	theme?: WidgetTheme;
	/** Component name used in error messages. */
	owner: string;
}

export interface RatingRuntimeWithCloud extends RatingRuntime {
	/** Cloud configs keyed by ratingKey (empty in self-hosted mode). */
	cloudRatings: Record<string, Partial<RatingConfig>>;
}

/**
 * Builds the rating runtime: loads cloud config once, resolves per-key
 * configs, and submits to the cloud API or the self-hosted handler.
 *
 * Used by RatingProvider, and by a lone <Rating> rendered without one.
 */
export function useRatingRuntime(options: RuntimeOptions): RatingRuntimeWithCloud {
	const { enabled, ratings, onSubmit, onSubmitted, owner } = options;

	const roastnest = useContext(RoastnestContext);
	const projectId = roastnest?.projectId;
	const mode = options.mode || roastnest?.mode || "cloud";

	const [cloudRatings, setCloudRatings] = useState<Record<string, Partial<RatingConfig>>>({});
	const [cloudTheme, setCloudTheme] = useState<WidgetTheme | undefined>(undefined);
	const [ready, setReady] = useState(mode !== "cloud");

	// Latest callbacks without re-creating `submit` (and re-rendering every
	// inline rating) whenever the host passes a new inline function.
	const onSubmitRef = useRef(onSubmit);
	const onSubmittedRef = useRef(onSubmitted);
	onSubmitRef.current = onSubmit;
	onSubmittedRef.current = onSubmitted;

	let disabledReason: string | null = null;
	if (enabled) {
		if (!roastnest) {
			disabledReason = `${owner} must be used within a RoastnestProvider.`;
		} else if (mode === "cloud" && !projectId) {
			disabledReason = "projectId is required via RoastnestProvider in cloud mode.";
		} else if (mode === "self-hosted" && !onSubmit) {
			disabledReason = `onSubmit is required on <RatingProvider mode="self-hosted">.`;
		}
	}
	const disabled = disabledReason !== null;

	// Logged once per distinct problem, not on every render of every rating.
	useEffect(() => {
		if (disabledReason) console.error(`Roastnest Rating SDK: ${disabledReason}`);
	}, [disabledReason]);

	useEffect(() => {
		if (!enabled || mode !== "cloud" || !projectId) {
			setReady(true);
			return;
		}

		let cancelled = false;
		setReady(false);

		new ApiInstance({ siteId: projectId })
			.getConfig()
			.then((data) => {
				if (cancelled) return;
				setCloudRatings((data.rating as Record<string, Partial<RatingConfig>>) || {});
				if (data.theme) setCloudTheme(data.theme as WidgetTheme);
			})
			.catch((err) => {
				// Local configs still work - only the dashboard overrides are lost.
				console.error("Roastnest Rating SDK: Error fetching cloud rating config:", err);
			})
			.finally(() => {
				if (!cancelled) setReady(true);
			});

		return () => {
			cancelled = true;
		};
	}, [enabled, mode, projectId]);

	const storage = useMemo(() => new RatingStorage(projectId || "local"), [projectId]);

	const resolve = useCallback(
		(ratingKey: string, overrides?: Partial<RatingConfig>) =>
			resolveConfig(ratingKey, cloudRatings[ratingKey], ratings?.[ratingKey], overrides),
		[cloudRatings, ratings],
	);

	const userData = roastnest?.userData;

	const submit = useCallback(
		async (args: RatingSubmitArgs): Promise<RatingResult> => {
			const { config, value, subject, trigger, clientRatingId } = args;
			const comment = args.comment?.trim() || undefined;

			if (!isValidValue(config, value)) {
				throw new Error(`Invalid value ${value} for a ${config.variant} rating`);
			}

			const visitorId = new VisitorManager().getOrCreate();
			let result: RatingResult;

			if (mode === "self-hosted") {
				const handler = onSubmitRef.current;
				if (!handler) throw new Error("onSubmit is not configured");

				const ok = await handler({
					clientRatingId,
					ratingKey: config.ratingKey,
					variant: config.variant,
					value,
					scale: config.scale,
					subject,
					comment,
					trigger,
					visitorId,
					metadata: buildClientMetadata(),
					submittedAt: new Date().toISOString(),
				});
				if (!ok) throw new Error("onSubmit returned false");

				result = {
					ratingKey: config.ratingKey,
					value,
					comment,
					subject,
					duplicate: false,
					submittedAt: new Date().toISOString(),
				};
			} else {
				if (!projectId) throw new Error("projectId is required");

				const response = await new ApiInstance({ siteId: projectId }).submitRating({
					clientRatingId,
					ratingKey: config.ratingKey,
					variant: config.variant,
					value,
					scale: config.scale,
					subject,
					comment,
					trigger,
					visitorId,
					cooldownDays: subject ? undefined : config.cooldownDays,
					user: userData,
				});

				// On a duplicate the server returns what was stored before, which
				// is what this browser should now show.
				result = {
					ratingId: response.rating.ratingId,
					ratingKey: config.ratingKey,
					value: Number(response.rating.value),
					comment: response.rating.comment ?? undefined,
					subject,
					duplicate: response.duplicate,
					submittedAt: response.rating.createdAt,
				};
			}

			storage.save(config.ratingKey, subject, {
				ratingId: result.ratingId,
				value: result.value,
				comment: result.comment,
				submittedAt: result.submittedAt,
			});

			devLog("Action", "Rating submitted", result);
			onSubmittedRef.current?.(result);
			return result;
		},
		[mode, projectId, storage, userData],
	);

	const theme = useMemo(
		() => mergeDeep(mergeDeep<WidgetTheme>({}, roastnest?.theme), mergeDeep(cloudTheme || {}, options.theme)),
		[roastnest?.theme, cloudTheme, options.theme],
	);

	return { ready, disabled, theme, storage, resolve, submit, cloudRatings };
}
