import { RatingEmotionOption, RatingVariant } from "./types";

export const RANGE_MIN = 1;
export const RANGE_MAX = 10;

export const STAR_COUNT_MIN = 3;
export const STAR_COUNT_MAX = 10;

export const DEFAULT_COMMENT_MAX_LENGTH = 1000;

/** Delay before a popup closes itself after a successful submit. */
export const POPUP_SUCCESS_CLOSE_MS = 1600;

/** Shorter auto-hide values are raised to this - nobody can read and rate faster. */
export const POPUP_AUTO_HIDE_MIN_MS = 3000;

export const DEFAULT_EMOTIONS_5: RatingEmotionOption[] = [
	{ value: 1, emoji: "😞", label: "Very bad" },
	{ value: 2, emoji: "🙁", label: "Bad" },
	{ value: 3, emoji: "😐", label: "Okay" },
	{ value: 4, emoji: "🙂", label: "Good" },
	{ value: 5, emoji: "😍", label: "Great" },
];

export const DEFAULT_EMOTIONS_3: RatingEmotionOption[] = [
	{ value: 1, emoji: "🙁", label: "Bad" },
	{ value: 2, emoji: "😐", label: "Okay" },
	{ value: 3, emoji: "😍", label: "Great" },
];

/** Values <= this count as "low" (and trigger the `belowThreshold` comment box). */
export function defaultThreshold(variant: RatingVariant, max: number): number {
	switch (variant) {
		case "thumbs":
			return 0;
		case "range":
			return 4;
		case "emotion":
			return max === 3 ? 1 : 2;
		case "stars":
		default:
			return Math.max(1, Math.floor(max * 0.4));
	}
}

export const DEFAULT_TEXT = {
	question: "How would you rate this?",
	submitLabel: "Submit",
	skipLabel: "Skip",
	successMessage: "Thanks for your feedback!",
	errorMessage: "Couldn't send your rating. Please try again.",
	placeholder: "Tell us more (optional)",
	lowPlaceholder: "What went wrong?",
	triggerLabel: "Rate us",
};
