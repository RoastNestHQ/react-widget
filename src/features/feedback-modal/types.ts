import { ReactNode } from "react";
import { PopupBackdrop, PopupPosition, WidgetTheme } from "../../shared/types";
import { TriggerButtonPlacement } from "../feedback/types";
import type { ClientMetadata } from "../../shared/utils/metadata";

export type FeedbackAttachmentType = "selected-screenshot" | "full-screenshot" | "screen-recording";

export interface FeedbackAttachment {
	id: string;
	type: FeedbackAttachmentType;
	blob: Blob;
	mimeType: string;
	/** Recordings only. */
	durationMs?: number;
}

export interface FeedbackModalSubmission {
	message: string;
	email?: string;
	attachments: FeedbackAttachment[];
	metadata: ClientMetadata;
}

/** Self-hosted: store the feedback yourself. Resolve `false` to show the error state. */
export type FeedbackModalSubmitHandler = (data: FeedbackModalSubmission) => Promise<boolean>;

export interface FeedbackModalIcons {
	trigger?: ReactNode;
	area?: ReactNode;
	screenshot?: ReactNode;
	recording?: ReactNode;
	/** The stop button on the floating recording bar. */
	stop?: ReactNode;
	/** Remove-attachment button. */
	remove?: ReactNode;
	close?: ReactNode;
	success?: ReactNode;
}

export interface FeedbackModalRecordingOptions {
	/** Stops automatically after this many seconds. Default 120, max 300. */
	maxDurationSec?: number;
	/** Also record microphone/tab audio when the browser offers it. Default false. */
	audio?: boolean;
}

export interface FeedbackModalAttachmentOptions {
	/** "Select area": drag a rectangle on the page and attach it as an image. Default true. */
	area?: boolean;
	/** "Screenshot": attach the visible page. Default true. */
	screenshot?: boolean;
	/**
	 * "Record screen". Default true. Hidden automatically where the browser
	 * can't record the screen (e.g. iOS).
	 */
	recording?: boolean | FeedbackModalRecordingOptions;
	/** Default 5. */
	max?: number;
}

export interface FeedbackModalPopupOptions {
	/** Default "center". Phones get a full-width sheet at the top or bottom. */
	position?: PopupPosition;
	/** `dim` (default) and `blur` are modal; `none` leaves the page usable. */
	backdrop?: PopupBackdrop;
	/** Default true. */
	closeOnBackdropClick?: boolean;
}

export interface BaseFeedbackModalProps {
	title?: string;
	description?: string;
	/**
	 * - `optional` (default) / `required`: shown unless the user is already known
	 *   (via `setUser` or a previous submission)
	 * - `hidden`: never asked
	 */
	email?: "optional" | "required" | "hidden";
	message?: { placeholder?: string; required?: boolean; maxLength?: number };
	attachments?: FeedbackModalAttachmentOptions;

	hideTriggerButton?: boolean;
	triggerButton?: { label?: string; placement?: TriggerButtonPlacement; mode?: "default" | "icon" };
	/** Overrides the dashboard's Position / Background settings (cloud), field by field. */
	popup?: FeedbackModalPopupOptions;

	submitLabel?: string;
	cancelLabel?: string;
	successMessage?: string;
	errorMessage?: string;

	theme?: WidgetTheme;
	icons?: FeedbackModalIcons;

	onOpen?: () => void;
	onClose?: () => void;
	onSubmitted?: (result: { trackingUrl?: string }) => void;
}

export type FeedbackModalProps = BaseFeedbackModalProps &
	(
		| { mode?: "cloud"; onSubmit?: never }
		| { mode: "self-hosted"; onSubmit: FeedbackModalSubmitHandler }
	);
