import React from "react";
import { PopupBackdrop, PopupPosition, WidgetTheme } from "../../shared/types";
import { TriggerButtonPlacement } from "../feedback/types";
import type { ClientMetadata } from "../../shared/utils/metadata";

export type RatingVariant = "stars" | "range" | "emotion" | "thumbs";

/**
 * When the comment box appears:
 * - `never`          no comment box
 * - `always`         shown from the start
 * - `afterRating`    shown once a value is picked
 * - `belowThreshold` shown only when the picked value is <= `comment.threshold`
 */
export type RatingCommentMode = "never" | "always" | "afterRating" | "belowThreshold";

/** How the rating was shown. Sent with every submission for analytics. */
export type RatingTriggerSource = "inline" | "action" | "global" | "auto";

export type RatingLayout = "full" | "compact";
export type RatingSize = "sm" | "md" | "lg";

/** The thing being rated, e.g. `{ type: "ai_response", id: "msg_8f2" }`. */
export interface RatingSubject {
	type: string;
	id: string;
	/** Anything useful for slicing results later, e.g. `{ model: "x" }`. */
	metadata?: Record<string, unknown>;
}

/**
 * Replace the rating's icons. Unset keeps the built-in icon.
 * Kept separate from RatingConfig on purpose: config is plain data (it comes
 * from the dashboard and is compared as JSON), icons are React nodes.
 */
export interface RatingIcons {
	/**
	 * One star. Drawn twice - a faded copy for empty and a clipped copy for
	 * filled - so an SVG using `currentColor` gets the star color when filled.
	 */
	star?: React.ReactNode;
	thumbUp?: React.ReactNode;
	/** Defaults to `thumbUp` flipped upside down. */
	thumbDown?: React.ReactNode;
	/** Emotion faces by value (1…3 or 1…5), e.g. images instead of emoji. */
	emotions?: Partial<Record<number, React.ReactNode>>;
	/** Popup close button. */
	close?: React.ReactNode;
	/** `<RatingTrigger>` button (its own `icon` prop wins). */
	trigger?: React.ReactNode;
}

export interface RatingEmotionOption {
	value: number;
	emoji: string;
	label: string;
}

export interface RatingCommentConfig {
	mode?: RatingCommentMode;
	/** Values <= threshold count as low. Defaults per variant (thumbs: 0, range: 4, stars: 2). */
	threshold?: number;
	required?: boolean;
	placeholder?: string;
	/** Placeholder used when the value is low, e.g. "What went wrong?". */
	lowPlaceholder?: string;
	maxLength?: number;
}

export type RatingPopupPosition = PopupPosition;

/**
 * What's behind the popup:
 * - `dim`  darkened page, modal (default)
 * - `blur` darkened and blurred page, modal
 * - `none` no overlay; the page stays usable and the popup doesn't take focus
 */
export type RatingPopupBackdrop = PopupBackdrop;

export interface RatingPopupConfig {
	/** Default "center". Phones get a full-width sheet at the top or bottom. */
	position?: RatingPopupPosition;
	backdrop?: RatingPopupBackdrop;
	/** Close when the dimmed/blurred page is clicked. Default true. */
	closeOnBackdropClick?: boolean;
	/**
	 * Close by itself after this many ms if the visitor doesn't start rating.
	 * Pauses while hovered; stops for good once a value is picked. Unset or 0 = never.
	 */
	autoHideMs?: number;
}

export interface RatingAutoTriggerRule {
	ratingKey: string;
	/** Only fire on these paths. `*` matches any characters, e.g. "/dashboard/*". */
	pages?: string[];
	after?: {
		/** Minimum number of browser sessions on this site. */
		sessions?: number;
		/** Seconds spent on the current page. */
		timeOnPageSec?: number;
	};
	/** Extra wait before the popup opens once the rule matches. */
	delayMs?: number;
	overrides?: Partial<RatingConfig>;
}

export interface RatingConfig {
	variant: RatingVariant;
	question?: string;
	description?: string;

	/** stars: 3–10, default 5. */
	starCount?: number;
	/** stars: allow 1.5, 2.5 … */
	allowHalf?: boolean;
	/** emotion: 3 or 5 faces, default 5. */
	emotionCount?: 3 | 5;
	/** emotion: replace the default faces. Length must match `emotionCount`. */
	emotions?: RatingEmotionOption[];
	/** End labels, e.g. `{ low: "Poor", high: "Excellent" }`. */
	labels?: { low?: string; high?: string };

	comment?: RatingCommentConfig;

	submitLabel?: string;
	skipLabel?: string;
	successMessage?: string;
	errorMessage?: string;

	/**
	 * For ratings without a `subject`: days before the same visitor is asked
	 * again. Unset means once per visitor. Ratings with a subject are always
	 * once per subject.
	 */
	cooldownDays?: number;

	/** How the popup looks and behaves (requestRating, RatingTrigger, auto triggers). */
	popup?: RatingPopupConfig;

	/** Used by `<RatingTrigger>` when its own props don't say otherwise. */
	triggerButton?: {
		label?: string;
		placement?: TriggerButtonPlacement;
		mode?: "default" | "icon";
	};

	/** Cloud-only: an auto-trigger rule configured from the dashboard. */
	autoTrigger?: Omit<RatingAutoTriggerRule, "ratingKey"> & { enabled?: boolean };
}

export interface RatingScale {
	min: number;
	max: number;
}

export interface RatingSubmission {
	clientRatingId: string;
	ratingKey: string;
	variant: RatingVariant;
	value: number;
	scale: RatingScale;
	subject?: RatingSubject;
	comment?: string;
	trigger: RatingTriggerSource;
	visitorId: string;
	metadata: ClientMetadata;
	submittedAt: string;
}

export interface RatingResult {
	ratingId?: string;
	ratingKey: string;
	value: number;
	comment?: string;
	subject?: RatingSubject;
	/** True when this subject was already rated (e.g. on another device) and nothing new was saved. */
	duplicate: boolean;
	submittedAt: string;
}

/** Self-hosted: store the rating yourself. Resolve `false` to show the error state. */
export type RatingSubmitHandler = (data: RatingSubmission) => Promise<boolean>;

export interface RatingRequestOptions extends Partial<RatingConfig> {
	ratingKey: string;
	subject?: RatingSubject;
	/** Wait before opening, e.g. to let a success animation finish. */
	delayMs?: number;
	/** Defaults to "action". */
	trigger?: RatingTriggerSource;
	/** Icons for this popup only; merged over the provider's `icons`. */
	icons?: RatingIcons;
}

export interface RatingState {
	config: ResolvedRatingConfig;
	value: number | null;
	comment: string;
	status: "loading" | "idle" | "submitting" | "success" | "error";
	error: string | null;
	result: RatingResult | null;
	/** True when a value is picked and the comment box should show. */
	showComment: boolean;
	isLow: boolean;
	canSubmit: boolean;
	setValue: (value: number, opts?: { commit?: boolean }) => void;
	setComment: (comment: string) => void;
	submit: (opts?: { skipComment?: boolean }) => Promise<RatingResult | null>;
}

export interface ResolvedRatingConfig extends RatingConfig {
	ratingKey: string;
	scale: RatingScale;
	comment: Required<Pick<RatingCommentConfig, "mode" | "threshold" | "required" | "maxLength">> &
		RatingCommentConfig;
}

export interface BaseRatingProviderProps {
	children?: React.ReactNode;
	/** Local configs keyed by ratingKey. Override cloud configs of the same key. */
	ratings?: Record<string, Partial<RatingConfig>>;
	autoTriggers?: RatingAutoTriggerRule[];
	/** What happens to a `requestRating` call while a popup is already open. Default "queue". */
	queuePolicy?: "queue" | "drop";
	theme?: WidgetTheme;
	/** Icons for every rating, popup and trigger in the app. */
	icons?: RatingIcons;
	/** Called after any rating in the app is saved. */
	onSubmitted?: (result: RatingResult) => void;
}

export type RatingProviderProps = BaseRatingProviderProps &
	(
		| { mode?: "cloud"; onSubmit?: never }
		| { mode: "self-hosted"; onSubmit: RatingSubmitHandler }
	);

export interface RatingProps extends Partial<RatingConfig> {
	ratingKey: string;
	subject?: RatingSubject;
	layout?: RatingLayout;
	size?: RatingSize;
	className?: string;
	style?: React.CSSProperties;
	/** Merged over the provider's `icons`. */
	icons?: RatingIcons;
	onChange?: (value: number) => void;
	onSubmitted?: (result: RatingResult) => void;
}

export interface RatingTriggerProps {
	ratingKey: string;
	label?: string;
	placement?: TriggerButtonPlacement;
	mode?: "default" | "icon";
	icon?: React.ReactNode;
	/** Hide the button once the visitor has rated (respects cooldownDays). Default true. */
	hideWhenRated?: boolean;
	overrides?: Partial<RatingConfig>;
	className?: string;
}
