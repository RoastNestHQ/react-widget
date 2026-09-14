import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { RatingContext, RatingRuntime } from "../context";
import { generateId } from "../core/RatingStorage";
import { DEFAULT_TEXT } from "../defaults";
import {
	RatingConfig,
	RatingLayout,
	RatingResult,
	RatingState,
	RatingSubject,
	RatingTriggerSource,
} from "../types";
import { useRatingRuntime } from "./useRatingRuntime";

export interface UseRatingStateOptions {
	ratingKey: string;
	subject?: RatingSubject;
	overrides?: Partial<RatingConfig>;
	/** Defaults to "inline". */
	trigger?: RatingTriggerSource;
	/**
	 * "compact" + comment mode "never" submits as soon as a value is clicked.
	 * Everything else waits for an explicit submit.
	 */
	layout?: RatingLayout;
	onChange?: (value: number) => void;
	onSubmitted?: (result: RatingResult) => void;
}

/**
 * The headless rating engine. `<Rating>` and the popup are built on it; use
 * it directly to render your own UI.
 *
 * Works inside a RatingProvider (shared config, one config request) or on its
 * own (falls back to a local runtime).
 */
export function useRatingState(options: UseRatingStateOptions): RatingState & { runtime: RatingRuntime } {
	const { ratingKey, subject, trigger = "inline", layout = "full" } = options;

	const context = useContext(RatingContext);
	// Always called (Rules of Hooks); it does nothing when a provider exists.
	const standalone = useRatingRuntime({ enabled: !context, owner: "<Rating>" });
	const runtime: RatingRuntime = context ?? standalone;

	// Overrides usually arrive as a fresh object literal every render - key the
	// memo on content so every inline rating in a long list doesn't re-resolve.
	// Callers must strip `icons` first: React elements can hold circular
	// references and would make this throw.
	const overridesKey = JSON.stringify(options.overrides ?? {});
	const config = useMemo(
		() => runtime.resolve(ratingKey, options.overrides),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[runtime.resolve, ratingKey, overridesKey],
	);

	const subjectKey = subject ? `${subject.type}:${subject.id}` : "";

	const [value, setValueState] = useState<number | null>(null);
	const [comment, setComment] = useState("");
	const [status, setStatus] = useState<RatingState["status"]>("idle");
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<RatingResult | null>(null);

	const valueRef = useRef<number | null>(null);
	const commentRef = useRef("");
	const submittingRef = useRef(false);
	const clientRatingIdRef = useRef<string | null>(null);
	const callbacksRef = useRef({ onChange: options.onChange, onSubmitted: options.onSubmitted });
	callbacksRef.current = { onChange: options.onChange, onSubmitted: options.onSubmitted };

	valueRef.current = value;
	commentRef.current = comment;

	// Restore an earlier rating for this key/subject, or reset when the
	// component is reused for a different subject (e.g. list virtualization).
	useEffect(() => {
		if (!runtime.ready) return;

		const stored = runtime.storage.hasRated(ratingKey, subject, config.cooldownDays)
			? runtime.storage.get(ratingKey, subject)
			: null;

		submittingRef.current = !!stored;
		clientRatingIdRef.current = null;
		setError(null);

		if (stored) {
			setValueState(stored.value);
			setComment(stored.comment ?? "");
			setResult({
				ratingId: stored.ratingId,
				ratingKey,
				value: stored.value,
				comment: stored.comment,
				subject,
				duplicate: false,
				submittedAt: stored.submittedAt,
			});
			setStatus("success");
		} else {
			setValueState(null);
			setComment("");
			setResult(null);
			setStatus("idle");
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [runtime.ready, runtime.storage, ratingKey, subjectKey, config.cooldownDays]);

	const isLowValue = useCallback((v: number | null) => v !== null && v <= config.comment.threshold, [config]);

	const commentVisibleFor = useCallback(
		(v: number | null) => {
			switch (config.comment.mode) {
				case "never":
					return false;
				case "always":
					return true;
				case "afterRating":
					return v !== null;
				case "belowThreshold":
				default:
					return isLowValue(v);
			}
		},
		[config, isLowValue],
	);

	const submitWith = useCallback(
		async (submitValue: number | null, skipComment: boolean): Promise<RatingResult | null> => {
			if (submitValue === null || submittingRef.current || runtime.disabled || !runtime.ready) return null;

			const commentShown = commentVisibleFor(submitValue);
			const commentText = commentShown && !skipComment ? commentRef.current.trim() : "";

			if (commentShown && config.comment.required && !commentText) {
				setError("Please add a comment.");
				return null;
			}

			submittingRef.current = true;
			clientRatingIdRef.current = clientRatingIdRef.current ?? generateId();
			setStatus("submitting");
			setError(null);

			try {
				const saved = await runtime.submit({
					config,
					value: submitValue,
					comment: commentText || undefined,
					subject,
					trigger,
					clientRatingId: clientRatingIdRef.current,
				});

				setValueState(saved.value);
				setComment(saved.comment ?? "");
				setResult(saved);
				setStatus("success");
				callbacksRef.current.onSubmitted?.(saved);
				return saved;
			} catch (err) {
				console.error("Roastnest Rating SDK: rating submission failed:", err);
				// Same clientRatingId on retry, so a request that actually reached
				// the server before failing isn't saved twice.
				submittingRef.current = false;
				setStatus("error");
				setError(config.errorMessage || DEFAULT_TEXT.errorMessage);
				return null;
			}
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[runtime, config, subjectKey, trigger, commentVisibleFor],
	);

	const setValue = useCallback(
		(next: number, opts?: { commit?: boolean }) => {
			if (submittingRef.current) return;

			setValueState(next);
			valueRef.current = next;
			setError(null);
			setStatus("idle");
			callbacksRef.current.onChange?.(next);

			// Quick ratings (e.g. thumbs under an AI answer): a click is the
			// submit. Arrow-key moves pass commit=false, so browsing with the
			// keyboard never sends anything.
			if (opts?.commit && layout === "compact" && config.comment.mode === "never") {
				void submitWith(next, true);
			}
		},
		[layout, config, submitWith],
	);

	const submit = useCallback(
		(opts?: { skipComment?: boolean }) => submitWith(valueRef.current, !!opts?.skipComment),
		[submitWith],
	);

	const showComment = status !== "success" && commentVisibleFor(value);
	const canSubmit =
		value !== null &&
		status !== "submitting" &&
		status !== "success" &&
		!(showComment && config.comment.required && !comment.trim());

	return {
		runtime,
		config,
		value,
		comment,
		status: runtime.ready ? status : "loading",
		error,
		result,
		showComment,
		isLow: isLowValue(value),
		canSubmit,
		setValue,
		setComment,
		submit,
	};
}
