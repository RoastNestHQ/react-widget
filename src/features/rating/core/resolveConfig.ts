import { mergeDeep } from "../../../utils/mergeDeep";
import {
	DEFAULT_COMMENT_MAX_LENGTH,
	DEFAULT_EMOTIONS_3,
	DEFAULT_EMOTIONS_5,
	RANGE_MAX,
	RANGE_MIN,
	STAR_COUNT_MAX,
	STAR_COUNT_MIN,
	defaultThreshold,
} from "../defaults";
import { RatingConfig, RatingScale, RatingVariant, ResolvedRatingConfig } from "../types";

const VARIANTS: RatingVariant[] = ["stars", "range", "emotion", "thumbs"];

function clampInt(value: unknown, min: number, max: number, fallback: number) {
	const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
	return Math.min(max, Math.max(min, n));
}

export function scaleFor(config: Pick<RatingConfig, "variant" | "starCount" | "emotionCount">): RatingScale {
	switch (config.variant) {
		case "thumbs":
			return { min: 0, max: 1 };
		case "range":
			return { min: RANGE_MIN, max: RANGE_MAX };
		case "emotion":
			return { min: 1, max: config.emotionCount === 3 ? 3 : 5 };
		case "stars":
		default:
			return { min: 1, max: clampInt(config.starCount, STAR_COUNT_MIN, STAR_COUNT_MAX, 5) };
	}
}

/**
 * Merge order, later wins:
 *   built-in defaults ← cloud config[key] ← provider `ratings[key]` ← per-spot overrides
 *
 * Local always beats cloud here (unlike FeedbackWidget) so one ratingKey can
 * be shown as stars on one page and thumbs on another.
 */
export function resolveConfig(
	ratingKey: string,
	...layers: Array<Partial<RatingConfig> | undefined | null>
): ResolvedRatingConfig {
	let merged: Partial<RatingConfig> = {};
	for (const layer of layers) {
		if (layer) merged = mergeDeep(merged, stripUndefined(layer));
	}

	const variant: RatingVariant = VARIANTS.includes(merged.variant as RatingVariant)
		? (merged.variant as RatingVariant)
		: "stars";

	const emotionCount: 3 | 5 = merged.emotionCount === 3 ? 3 : 5;
	const scale = scaleFor({ variant, starCount: merged.starCount, emotionCount });

	let emotions = merged.emotions;
	if (variant === "emotion" && (!emotions || emotions.length !== emotionCount)) {
		if (emotions) {
			console.error(
				`Roastnest Rating SDK: "${ratingKey}" has ${emotions.length} emotions but emotionCount is ${emotionCount}. Using the default faces.`,
			);
		}
		emotions = emotionCount === 3 ? DEFAULT_EMOTIONS_3 : DEFAULT_EMOTIONS_5;
	}

	return {
		...merged,
		ratingKey,
		variant,
		emotionCount,
		emotions,
		starCount: variant === "stars" ? scale.max : merged.starCount,
		allowHalf: variant === "stars" ? !!merged.allowHalf : false,
		scale,
		comment: {
			...merged.comment,
			mode: merged.comment?.mode ?? "belowThreshold",
			threshold: merged.comment?.threshold ?? defaultThreshold(variant, scale.max),
			required: !!merged.comment?.required,
			maxLength: merged.comment?.maxLength ?? DEFAULT_COMMENT_MAX_LENGTH,
		},
	};
}

// A prop explicitly passed as `undefined` (common when forwarding optional
// props) must not wipe out a value from a lower layer.
function stripUndefined<T extends object>(obj: T): Partial<T> {
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(obj)) {
		if (v !== undefined) out[k] = v;
	}
	return out as Partial<T>;
}

/** Allowed values for a resolved config, in display order (low → high). */
export function valuesFor(config: ResolvedRatingConfig): number[] {
	const { min, max } = config.scale;
	if (config.variant === "stars" && config.allowHalf) {
		const values: number[] = [];
		for (let v = min; v <= max; v += 0.5) values.push(v);
		return values;
	}
	const values: number[] = [];
	for (let v = min; v <= max; v++) values.push(v);
	return values;
}

export function isValidValue(config: ResolvedRatingConfig, value: number) {
	return valuesFor(config).includes(value);
}
