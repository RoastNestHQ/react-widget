import React from "react";
import { WidgetTheme } from "../../../../shared/types";

export type ReferrerIdentity = {
	/**
	 * Your own user id. Either this or `email` is enough to identify the
	 * referrer - if you would rather not send us email addresses at all, send
	 * only this and we will keep a stable person (and referral code) for it.
	 * It comes back on every referral webhook as `userId`.
	 */
	id?: string;
	name?: string;
	email?: string;
	phone?: string;
	/**
	 * @deprecated Identity verification was removed - identity is now taken at
	 * face value, gated by your project's site code and its allowed-origins
	 * list instead. Still accepted (and ignored) so existing integrations keep
	 * working; safe to delete from your code.
	 */
	hash?: string;
};

export interface ReferralConfig {
	projectId?: string;
	enabled: boolean;
	mode: "cloud" | "self-hosted";
	onEvent?: (payload: ReferralEventPayload) => Promise<void> | void;
	queryParam?: string;
	cookieDurationDays?: number;
}

export interface ReferralData {
	code: string;
	source: "query" | "cookie" | "localStorage";
	createdAt: Date;
}

/**
 * @deprecated Use the type-safe `track.*` methods from `useReferral()` instead.
 * This interface is kept for backward compatibility only.
 */
export interface ConversionEvent {
	event: string;
	value?: number;
	currency?: string;
	metadata?: Record<string, unknown>;
}

/**
 * The set of known referral event names.
 * These are the only values the backend's `qualifying_event` should match.
 */
export type ReferralEventName =
	| "signup"
	| "purchase"
	| "subscription"
	| "trial_started"
	| "referral_detected";

/**
 * Runtime array of all known event names.
 * Used for blocklist validation in `track.custom()` and for
 * dropdown rendering in the dashboard.
 */
export const REFERRAL_EVENT_NAMES: readonly ReferralEventName[] = [
	"signup",
	"purchase",
	"subscription",
	"trial_started",
	"referral_detected",
] as const;

/**
 * Options accepted by each `track.*` method.
 */
export interface TrackOptions {
	/** Monetary value associated with the conversion (e.g. purchase amount). */
	value?: number;
	/** ISO 4217 currency code (e.g. "USD"). */
	currency?: string;
	/** Arbitrary key-value metadata attached to the event. */
	metadata?: Record<string, unknown>;
}

/**
 * A type-safe namespace object for tracking referral conversion events.
 *
 * Returned as `track` from the `useReferral()` hook.
 *
 * @example
 * ```ts
 * const { track } = useReferral();
 * track.signup();
 * track.purchase({ value: 49, currency: "USD" });
 * track.custom("my_event", { metadata: { foo: "bar" } });
 * ```
 */
export interface ReferralTracker {
	/** Friend creates an account. */
	signup(opts?: TrackOptions): Promise<void>;
	/** Friend makes a purchase. */
	purchase(opts?: TrackOptions): Promise<void>;
	/** Friend subscribes to a plan. */
	subscription(opts?: TrackOptions): Promise<void>;
	/** Friend starts a free trial. */
	trial_started(opts?: TrackOptions): Promise<void>;
	/** Auto-fired: referral code detected from URL. */
	referral_detected(opts?: TrackOptions): Promise<void>;
	/**
	 * Escape hatch for custom event names not in the built-in catalog.
	 * Throws if `event` collides with a built-in name — use the named
	 * method instead (e.g. `track.signup()` not `track.custom("signup")`).
	 */
	custom(event: string, opts?: TrackOptions): Promise<void>;
}

export interface ReferralEventPayload {
	projectId: string;
	referralCode: string;
	event: string;
	value?: number;
	currency?: string;
	metadata?: Record<string, unknown>;
	visitorId: string;
	sessionId: string;
	currentPage: string;
	referrerUrl: string;
	browser: string;
	os: string;
	device: string;
	timestamp: string;
}

export interface QueuedEvent {
	id: string;
	payload: ReferralEventPayload;
	retryCount: number;
	createdAt: string;
}

export interface LifecycleStage {
	id: number;
	title: string;
	description: string;
	status: "pending" | "active" | "complete" | "failed";
	payload?: Record<string, unknown>;
}



export interface ReferralIcons {
	/** Floating "Refer & Earn" button. */
	button?: React.ReactNode;
	/** Popup close button. */
	close?: React.ReactNode;
	/** "Copy Link" button. */
	copy?: React.ReactNode;
	/** "Share" button. */
	share?: React.ReactNode;
}

export interface BaseReferralWidgetProps {
	// CONTENT
	appName?: string;
	referrerIdentity?: ReferrerIdentity;
	appIcon?: React.ReactNode;
	rewardDescription?: string;
	referrerRewardType?: "monetary" | "coupon" | "in-app" | "other";
	referrerRewardAmount?: string;
	refereeRewardType?: "monetary" | "coupon" | "in-app" | "other";
	refereeRewardAmount?: string;
	expiryHours?: number;

	// BUTTON
	/**
	 * Don't render the floating button. Open the popup yourself with
	 * `useReferralPopup().open()` or `referralController.open()`.
	 */
	hideTriggerButton?: boolean;
	buttonLabel?: string;
	/** Same as `icons.button` (which wins when both are set). */
	buttonIcon?: React.ReactNode;

	// ICONS
	/**
	 * Replace the widget's icons. Unset keeps the built-in icon; `null` hides
	 * it. Local only - icons are never loaded from the dashboard.
	 */
	icons?: ReferralIcons;
	buttonPosition?:
		| "left-center"
		| "left-bottom"
		| "right-center"
		| "right-bottom"
		| "bottom-left"
		| "bottom-right"
		| "bottom-center";
	buttonMode?: "icon" | "text" | "both";
	buttonStyle?: React.CSSProperties;

	// POPUP
	popupTitle?: string;
	popupWidth?: number;
	backdropColor?: string;

	// BOXES
	showReferralLink?: boolean;
	referralLinkLabel?: string;

	// COPY
	copySuccessLabel?: string;
	copySuccessDuration?: number;

	// SHARE
	showShareButton?: boolean;
	shareButtonLabel?: string;
	copyLinkButtonLabel?: string;
	shareMessage?: string;

	// THEME
	theme?: WidgetTheme;

	// CALLBACKS
	onOpen?: () => void;
	onClose?: () => void;
	onReferralCreated?: (code: string, identity?: ReferrerIdentity) => void;
	onLinkCopied?: (link: string, projectId: string, identity?: ReferrerIdentity) => void;
	onShare?: (projectId: string, identity?: ReferrerIdentity) => void;
	onMount?: (projectId: string) => void;
	onConversionTracked?: (event: ConversionEvent) => void;

	// ADVANCED
	visible?: boolean;
	defaultOpen?: boolean;
	closeOnBackdropClick?: boolean;
	showExpiry?: boolean;
	customCSS?: string;
	renderTrigger?: (props: {
		open: () => void;
		isOpen: boolean;
		projectId: string;
	}) => React.ReactNode;
	renderCard?: (props: {
		code: string;
		link: string;
		projectId: string;
		onCopyLink: () => void;
		onShare: () => void;
	}) => React.ReactNode;
}

export type ReferralWidgetProps = BaseReferralWidgetProps &
	(
		| {
				mode?: "cloud";
				referralLink?: never;
				rewardAmount?: never;
				onEvent?: (payload: ReferralEventPayload) => Promise<void> | void;
		  }
		| {
				mode: "self-hosted";
				referrerRewardAmount?: string;
				refereeRewardAmount?: string;
				referralLink: `http://${string}` | `https://${string}`;
				onEvent: (payload: ReferralEventPayload) => Promise<void> | void;
		  }
	);
