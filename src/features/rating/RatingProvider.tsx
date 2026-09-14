import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import RoastnestErrorBoundary from "../../shared/components/ErrorBoundary";
import { RatingHost } from "./components/RatingHost";
import { RatingContext, RatingContextValue } from "./context";
import { AutoTriggerManager } from "./core/AutoTriggerManager";
import { RatingQueue } from "./core/RatingQueue";
import { useRatingRuntime } from "./hooks/useRatingRuntime";
import { registerRatingController } from "./ratingController";
import {
	RatingAutoTriggerRule,
	RatingConfig,
	RatingProviderProps,
	RatingRequestOptions,
	RatingResult,
	RatingSubject,
} from "./types";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function splitRequest(options: RatingRequestOptions) {
	// `icons` are React nodes - they must never reach resolveConfig's deep merge.
	const { ratingKey, subject, delayMs, trigger, icons, ...overrides } = options;
	return { ratingKey, subject, delayMs, trigger, icons, overrides: overrides as Partial<RatingConfig> };
}

/**
 * Mount once near the root, inside RoastnestProvider. Loads rating configs,
 * hosts the popup, and powers `useRating()`, `<RatingTrigger>` and
 * `ratingController`.
 */
export function RatingProvider(props: RatingProviderProps) {
	const { children, ratings, autoTriggers, queuePolicy = "queue", theme, icons, onSubmitted } = props;

	const [submissionCount, setSubmissionCount] = useState(0);
	const handleSubmitted = useCallback(
		(result: RatingResult) => {
			setSubmissionCount((n) => n + 1);
			onSubmitted?.(result);
		},
		[onSubmitted],
	);

	const runtime = useRatingRuntime({
		enabled: true,
		mode: props.mode,
		ratings,
		onSubmit: props.mode === "self-hosted" ? props.onSubmit : undefined,
		onSubmitted: handleSubmitted,
		theme,
		owner: "RatingProvider",
	});

	const [queue] = useState(() => new RatingQueue(queuePolicy));
	useEffect(() => queue.setPolicy(queuePolicy), [queue, queuePolicy]);
	useEffect(() => () => queue.clear(), [queue]);

	// Async callers (requestRating awaiting config, auto triggers) must see the
	// latest runtime, not the one captured when they started.
	const runtimeRef = useRef(runtime);
	runtimeRef.current = runtime;

	const readyWaiters = useRef<Array<() => void>>([]);
	useEffect(() => {
		if (!runtime.ready) return;
		readyWaiters.current.forEach((resolve) => resolve());
		readyWaiters.current = [];
	}, [runtime.ready]);

	const whenReady = useCallback(
		() =>
			runtimeRef.current.ready
				? Promise.resolve()
				: new Promise<void>((resolve) => readyWaiters.current.push(resolve)),
		[],
	);

	const hasRated = useCallback((ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">, overrides?: Partial<RatingConfig>) => {
		const current = runtimeRef.current;
		const { cooldownDays } = current.resolve(ratingKey, overrides);
		return current.storage.hasRated(ratingKey, subject, cooldownDays);
	}, []);

	const requestRating = useCallback(
		async (options: RatingRequestOptions): Promise<RatingResult | null> => {
			if (!options?.ratingKey) {
				console.error("Roastnest Rating SDK: requestRating needs a ratingKey.");
				return null;
			}

			await whenReady();
			if (runtimeRef.current.disabled) return null;

			const { ratingKey, subject, delayMs, overrides } = splitRequest(options);

			// Already rated: resolve null without showing anything.
			if (hasRated(ratingKey, subject, overrides)) return null;

			if (delayMs) {
				await sleep(delayMs);
				if (hasRated(ratingKey, subject, overrides)) return null;
			}

			return queue.enqueue({ ...options, delayMs: undefined, trigger: options.trigger ?? "action" });
		},
		[queue, whenReady, hasRated],
	);

	const close = useCallback(() => {
		const active = queue.getActive();
		if (active) queue.settle(active.id, null);
	}, [queue]);

	useEffect(
		() => registerRatingController({ request: requestRating, close, hasRated: (key, subject) => hasRated(key, subject) }),
		[requestRating, close, hasRated],
	);

	// Auto triggers: local rules plus any enabled on the dashboard.
	const rules = useMemo<RatingAutoTriggerRule[]>(() => {
		const cloudRules = Object.entries(runtime.cloudRatings)
			.filter(([, config]) => config?.autoTrigger?.enabled)
			.map(([ratingKey, config]) => {
				const { enabled: _enabled, ...rule } = config.autoTrigger!;
				return { ...rule, ratingKey };
			});
		return [...(autoTriggers ?? []), ...cloudRules];
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [JSON.stringify(autoTriggers ?? []), runtime.cloudRatings]);

	useEffect(() => {
		if (!runtime.ready || runtime.disabled || rules.length === 0) return;

		const manager = new AutoTriggerManager(
			rules,
			(rule) => void requestRating({ ...rule.overrides, ratingKey: rule.ratingKey, trigger: "auto" }),
			(rule) => !queue.getActive() && !hasRated(rule.ratingKey, undefined, rule.overrides),
		);
		manager.start();
		return () => manager.stop();
	}, [runtime.ready, runtime.disabled, rules, requestRating, queue, hasRated]);

	const value = useMemo<RatingContextValue>(
		() => ({
			ready: runtime.ready,
			disabled: runtime.disabled,
			theme: runtime.theme,
			storage: runtime.storage,
			resolve: runtime.resolve,
			submit: runtime.submit,
			requestRating,
			close,
			hasRated: (key, subject) => hasRated(key, subject),
			icons,
			submissionCount,
		}),
		[runtime.ready, runtime.disabled, runtime.theme, runtime.storage, runtime.resolve, runtime.submit, requestRating, close, hasRated, icons, submissionCount],
	);

	return (
		<RatingContext.Provider value={value}>
			{children}
			{!runtime.disabled && (
				// Only the widget's own UI is inside the boundary - never `children`.
				<RoastnestErrorBoundary>
					<RatingHost queue={queue} runtime={runtime} icons={icons} />
				</RoastnestErrorBoundary>
			)}
		</RatingContext.Provider>
	);
}

export default RatingProvider;
