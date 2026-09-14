import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { RoastnestContext } from "../../core/context";
import PersonManager from "../../core/PersonManager";
import Dialog from "../../shared/components/Dialog";
import RoastnestErrorBoundary from "../../shared/components/ErrorBoundary";
import Textarea from "../../shared/components/Textarea";
import ApiInstance from "../../shared/utils/api";
import { devLog } from "../../shared/utils/devLog";
import { pickIcon } from "../../shared/utils/icon";
import { buildClientMetadata } from "../../shared/utils/metadata";
import { CLASS_NAMES } from "../../utils/classNames";
import { mergeDeep } from "../../utils/mergeDeep";
import { buildThemeVars } from "../referral/components/ReferralWidget/styles";
import { useStableId } from "../rating/hooks/useStableId";
import { generateId } from "../rating/core/RatingStorage";
import { captureElementScreenshot, captureFullPageScreenshot } from "../../shared/utils/screenshot";
import { AttachmentList, DefaultIcons, ElementPicker, RecordingBar } from "./components";
import { useFeedbackModalRegistration } from "./controller";
import { FeedbackAttachment, FeedbackModalPopupOptions, FeedbackModalProps } from "./types";
import { canRecordScreen, MAX_RECORDING_BYTES, useScreenRecorder } from "./useScreenRecorder";
// Same floating-button look and placements as the other widgets' triggers.
import "../feedback/components/WidgetTriggerButton/styles.css";
import "./styles.css";

const TEXT = {
	title: "Send feedback",
	description: "Tell us what's working, what isn't, or what you'd like to see.",
	placeholder: "What's on your mind?",
	emailPlaceholder: "Email address",
	submitLabel: "Send feedback",
	cancelLabel: "Cancel",
	successMessage: "Thanks for your feedback!",
	errorMessage: "Couldn't send your feedback. Please try again.",
	triggerLabel: "Feedback",
};

const DEFAULT_MAX_ATTACHMENTS = 5;
const DEFAULT_RECORDING_SEC = 120;
const MAX_RECORDING_SEC = 300;
const CLOSE_ANIMATION_MS = 200;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function definedOnly<T extends object>(obj: T | undefined): Partial<T> {
	return obj ? (Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>) : {};
}

/** Let the hidden modal and picker leave the screen before capturing. */
function nextPaint(): Promise<void> {
	// setTimeout rather than requestAnimationFrame: rAF never fires in a
	// background tab, which would hang the capture.
	return new Promise((resolve) => setTimeout(resolve, 80));
}

type Phase = "form" | "area" | "capturing" | "recording" | "sending" | "success";

function FeedbackModalInner(props: FeedbackModalProps) {
	const roastnest = useContext(RoastnestContext);
	const mode = props.mode || roastnest?.mode || "cloud";
	const projectId = roastnest?.projectId;

	const { isOpen: open, triggerHidden, setOpen } = useFeedbackModalRegistration();
	const [closing, setClosing] = useState(false);
	const [phase, setPhase] = useState<Phase>("form");

	const [message, setMessage] = useState("");
	const [email, setEmail] = useState("");
	const [attachments, setAttachments] = useState<FeedbackAttachment[]>([]);
	const attachmentsRef = useRef(attachments);
	attachmentsRef.current = attachments;
	const [error, setError] = useState<string | null>(null);
	const [trackingUrl, setTrackingUrl] = useState<string | undefined>(undefined);
	const [knownUser, setKnownUser] = useState(false);

	const titleId = useStableId();
	const returnFocusRef = useRef<string | null>(null);
	const dialogBodyRef = useRef<HTMLDivElement>(null);

	// --- Options --------------------------------------------------------------

	const attachmentOptions = props.attachments ?? {};
	const recordingOptions = typeof attachmentOptions.recording === "object" ? attachmentOptions.recording : {};
	const maxRecordingSec = Math.min(Math.max(recordingOptions.maxDurationSec ?? DEFAULT_RECORDING_SEC, 5), MAX_RECORDING_SEC);
	const maxAttachments = attachmentOptions.max ?? DEFAULT_MAX_ATTACHMENTS;

	const [recordingSupported, setRecordingSupported] = useState(false);
	useEffect(() => setRecordingSupported(canRecordScreen()), []);

	const allow = {
		area: attachmentOptions.area !== false,
		screenshot: attachmentOptions.screenshot !== false,
		recording: attachmentOptions.recording !== false && recordingSupported,
	};

	const icons = props.icons ?? {};
	const emailMode = props.email ?? "optional";
	const messageRequired = props.message?.required !== false;
	const messageMaxLength = props.message?.maxLength ?? 2000;

	const recorder = useScreenRecorder({ maxDurationSec: maxRecordingSec, audio: !!recordingOptions.audio });

	// --- Configuration problems ------------------------------------------------

	let disabledReason: string | null = null;
	if (!roastnest) disabledReason = "FeedbackModal must be used within a RoastnestProvider.";
	else if (mode === "cloud" && !projectId) disabledReason = "projectId is required via RoastnestProvider in cloud mode.";
	else if (mode === "self-hosted" && !props.onSubmit) disabledReason = `onSubmit is required on <FeedbackModal mode="self-hosted">.`;

	useEffect(() => {
		if (disabledReason) console.error(`Roastnest Feedback SDK: ${disabledReason}`);
	}, [disabledReason]);

	// Cloud: position/background set on the dashboard (Customize → Feedback).
	// Shares the deduped /v1/config request with the other widgets.
	const [cloudPopup, setCloudPopup] = useState<FeedbackModalPopupOptions | undefined>(undefined);
	useEffect(() => {
		if (mode !== "cloud" || !projectId) return;
		let cancelled = false;
		new ApiInstance({ siteId: projectId })
			.getConfig()
			.then((data) => {
				const modal = (data.feedback as { modal?: FeedbackModalPopupOptions } | undefined)?.modal;
				if (!cancelled && modal) setCloudPopup(modal);
			})
			.catch((err) => console.error("Roastnest Feedback SDK: Error fetching cloud widget config:", err));
		return () => {
			cancelled = true;
		};
	}, [mode, projectId]);

	// Don't ask for an email we already have.
	useEffect(() => {
		if (!open) return;
		const person = new PersonManager().getDetails();
		setKnownUser(!!roastnest?.userData?.email || !!(person?.id && person.hasEmail));
	}, [open, roastnest?.userData?.email]);

	const callbacksRef = useRef({ onOpen: props.onOpen, onClose: props.onClose });
	callbacksRef.current = { onOpen: props.onOpen, onClose: props.onClose };
	useEffect(() => {
		if (open) callbacksRef.current.onOpen?.();
	}, [open]);

	// --- Open / close ---------------------------------------------------------

	const resetForm = useCallback(() => {
		setMessage("");
		setAttachments([]);
		setError(null);
		setTrackingUrl(undefined);
		setPhase("form");
	}, []);

	const close = useCallback(() => {
		if (phase === "sending" || closing) return;
		setClosing(true);
		setTimeout(() => {
			setClosing(false);
			setOpen(false);
			callbacksRef.current.onClose?.();
			// The draft survives an accidental close; a sent form starts fresh.
			if (phase === "success") resetForm();
		}, CLOSE_ANIMATION_MS);
	}, [phase, closing, setOpen, resetForm]);

	const showForm = useCallback(() => setPhase("form"), []);

	// Back from a capture: put focus on the button that started it. Done after
	// the commit that un-hides the dialog - a hidden element can't take focus.
	useEffect(() => {
		if (phase !== "form" || !returnFocusRef.current) return;
		const target = returnFocusRef.current;
		returnFocusRef.current = null;
		const button = dialogBodyRef.current?.querySelector<HTMLElement>(`[data-action="${target}"]:not(:disabled)`);
		(button || dialogBodyRef.current?.querySelector<HTMLElement>("textarea"))?.focus();
	}, [phase]);

	const addAttachment = (attachment: Omit<FeedbackAttachment, "id">) =>
		setAttachments((prev) => [...prev, { ...attachment, id: generateId() }]);

	// --- Captures --------------------------------------------------------------

	// Both captures use the same functions as the element-picker FeedbackWidget
	// (shared/utils/screenshot), so a report looks the same from either widget.
	const takeScreenshot = async (picked?: HTMLElement) => {
		setPhase("capturing");
		setError(null);
		try {
			await nextPaint();
			if (picked) {
				// The element itself, then the page with it outlined - as the
				// existing widget does. The page shot is skipped if it won't fit.
				const element = await captureElementScreenshot(picked);
				const withPage = attachmentsRef.current.length + 2 <= maxAttachments;
				const page = withPage ? await captureFullPageScreenshot({ highlight: picked }) : null;
				addAttachment({ type: "selected-screenshot", blob: element, mimeType: "image/png" });
				if (page) addAttachment({ type: "full-screenshot", blob: page, mimeType: "image/png" });
			} else {
				const page = await captureFullPageScreenshot();
				addAttachment({ type: "full-screenshot", blob: page, mimeType: "image/png" });
			}
		} catch (err) {
			console.error("Roastnest Feedback SDK: screenshot failed:", err);
			setError("Couldn't capture the page. You can still send your feedback.");
		}
		showForm();
	};

	const startRecording = async () => {
		setError(null);
		setPhase("recording");
		try {
			const result = await recorder.start();
			if (result.blob.size > MAX_RECORDING_BYTES) {
				setError("That recording is over 25 MB. Try a shorter one.");
			} else if (result.blob.size === 0) {
				setError("The recording came out empty. Please try again.");
			} else {
				addAttachment({ type: "screen-recording", blob: result.blob, mimeType: result.mimeType, durationMs: result.durationMs });
			}
		} catch (err) {
			const name = (err as DOMException)?.name;
			// Closing the browser's share picker isn't an error worth shouting about.
			if (name !== "NotAllowedError" && name !== "AbortError") {
				console.error("Roastnest Feedback SDK: recording failed:", err);
				setError("Screen recording isn't available right now.");
			}
		}
		showForm();
	};

	const beginCapture = (action: "area" | "screenshot" | "recording") => {
		returnFocusRef.current = action;
		if (action === "area") {
			setError(null);
			setPhase("area");
		} else if (action === "screenshot") {
			void takeScreenshot();
		} else {
			void startRecording();
		}
	};

	// --- Submit ------------------------------------------------------------------

	const askEmail = emailMode !== "hidden" && !knownUser;
	const emailValue = email.trim();
	const emailInvalid = askEmail && emailValue !== "" && !EMAIL_PATTERN.test(emailValue);
	const emailMissing = askEmail && emailMode === "required" && emailValue === "";
	const messageMissing = messageRequired && message.trim() === "";
	const canSubmit = phase === "form" && !messageMissing && !emailMissing && !emailInvalid;

	const submit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!canSubmit) {
			if (emailInvalid) setError("Please enter a valid email address.");
			return;
		}

		setPhase("sending");
		setError(null);

		const errorMessage = props.errorMessage || TEXT.errorMessage;
		const text = message.trim();
		const sentEmail = askEmail && emailValue ? emailValue : undefined;

		try {
			let url: string | undefined;

			if (mode === "self-hosted") {
				const ok = await props.onSubmit!({
					message: text,
					email: sentEmail,
					attachments,
					metadata: buildClientMetadata(),
				});
				if (!ok) throw new Error("onSubmit returned false");
			} else {
				const userData = roastnest?.userData;
				const user = sentEmail ? { ...userData, email: sentEmail } : userData;
				const response = await new ApiInstance({ siteId: projectId! }).sendFeedbackWithAttachments({
					message: text,
					user,
					attachments,
				});
				if (!response.success) throw new Error("Submission failed");
				url = response.trackingUrl;
			}

			setTrackingUrl(url);
			props.onSubmitted?.({ trackingUrl: url });
			devLog("Action", "Feedback modal submitted", { attachments: attachments.length });
			setPhase("success");
		} catch (err) {
			console.error("Roastnest Feedback SDK: feedback submission failed:", err);
			setError(errorMessage);
			setPhase("form");
		}
	};

	if (disabledReason) return null;

	// --- Render --------------------------------------------------------------------

	const themeVars = buildThemeVars(mergeDeep(mergeDeep({}, roastnest?.theme), props.theme));
	const busy = phase === "sending";
	const atLimit = attachments.length >= maxAttachments;
	const anyCapture = allow.area || allow.screenshot || allow.recording;
	const dialogHidden = phase === "area" || phase === "capturing" || phase === "recording";

	// Props win over the dashboard, field by field.
	const popup = { ...cloudPopup, ...definedOnly(props.popup) };

	const trigger = props.triggerButton ?? {};
	const triggerLabel = trigger.label ?? TEXT.triggerLabel;
	const triggerMode = trigger.mode ?? "default";

	return (
		<>
			{!(triggerHidden ?? props.hideTriggerButton) && !open && (
				<button
					type="button"
					className={clsx(CLASS_NAMES.feedback.triggerButton, CLASS_NAMES.global.avoidElement, "rrn-fbm-trigger")}
					data-placement={trigger.placement ?? "right-bottom"}
					data-mode={triggerMode === "icon" ? "icon" : undefined}
					aria-label={triggerLabel}
					aria-haspopup="dialog"
					onClick={() => setOpen(true)}
					style={themeVars}
					data-html2canvas-ignore="true"
				>
					{pickIcon(icons.trigger, DefaultIcons.trigger)}
					{triggerMode !== "icon" && <p>{triggerLabel}</p>}
				</button>
			)}

			{open && (
				<Dialog
					position={popup.position}
					backdrop={popup.backdrop}
					closeOnBackdropClick={popup.closeOnBackdropClick}
					closing={closing}
					hidden={dialogHidden}
					onRequestClose={close}
					labelledBy={titleId}
					closeIcon={icons.close}
					style={themeVars}
					className="rrn-fbm"
				>
					<div ref={dialogBodyRef}>
						{phase === "success" ? (
							<div className="rrn-fbm-success" role="status">
								<span className="rrn-fbm-success-icon">{pickIcon(icons.success, DefaultIcons.success)}</span>
								<p id={titleId} className="rrn-fbm-title">
									{props.successMessage || TEXT.successMessage}
								</p>
								<div className="rrn-fbm-actions">
									{trackingUrl && (
										<a className="rrn-fbm-btn rrn-fbm-btn-ghost" href={trackingUrl} target="_blank" rel="noopener noreferrer">
											Track progress
										</a>
									)}
									<button type="button" className="rrn-fbm-btn rrn-fbm-btn-primary" onClick={close} autoFocus>
										Close
									</button>
								</div>
							</div>
						) : (
							<form className="rrn-fbm-form" onSubmit={submit} noValidate>
								<div className="rrn-fbm-header">
									<p id={titleId} className="rrn-fbm-title">
										{props.title || TEXT.title}
									</p>
									{(props.description ?? TEXT.description) && (
										<p className="rrn-fbm-description">{props.description ?? TEXT.description}</p>
									)}
								</div>

								{askEmail && (
									<input
										type="email"
										name="email"
										className="rrn-fbm-input"
										value={email}
										onChange={(e) => setEmail(e.target.value)}
										placeholder={emailMode === "required" ? TEXT.emailPlaceholder : `${TEXT.emailPlaceholder} (optional)`}
										aria-label={emailMode === "required" ? "Email address" : "Email address, optional"}
										aria-invalid={emailInvalid || undefined}
										required={emailMode === "required"}
										disabled={busy}
										autoComplete="email"
									/>
								)}

								<Textarea
									name="message"
									value={message}
									onChange={(e) => setMessage(e.target.value)}
									placeholder={props.message?.placeholder || TEXT.placeholder}
									aria-label="Feedback message"
									required={messageRequired}
									disabled={busy}
									maxLength={messageMaxLength}
									minRows={4}
									maxHeight={240}
									autoFocus
									className="rrn-fbm-textarea"
								/>

								{anyCapture && (
									<div className="rrn-fbm-tools" role="group" aria-label="Attach">
										{allow.area && (
											<button type="button" className="rrn-fbm-tool" data-action="area" disabled={busy || atLimit} onClick={() => beginCapture("area")}>
												{pickIcon(icons.area, DefaultIcons.area)}
												Select area
											</button>
										)}
										{allow.screenshot && (
											<button type="button" className="rrn-fbm-tool" data-action="screenshot" disabled={busy || atLimit} onClick={() => beginCapture("screenshot")}>
												{pickIcon(icons.screenshot, DefaultIcons.screenshot)}
												Screenshot
											</button>
										)}
										{allow.recording && (
											<button type="button" className="rrn-fbm-tool" data-action="recording" disabled={busy || atLimit} onClick={() => beginCapture("recording")}>
												{pickIcon(icons.recording, DefaultIcons.recording)}
												Record screen
											</button>
										)}
									</div>
								)}

								<AttachmentList
									attachments={attachments}
									onRemove={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))}
									removeIcon={pickIcon(icons.remove, DefaultIcons.remove)}
									disabled={busy}
								/>

								{error && (
									<p className="rrn-fbm-error" role="alert">
										{error}
									</p>
								)}

								<div className="rrn-fbm-actions">
									<button type="button" className="rrn-fbm-btn rrn-fbm-btn-ghost" onClick={close} disabled={busy}>
										{props.cancelLabel || TEXT.cancelLabel}
									</button>
									<button type="submit" className="rrn-fbm-btn rrn-fbm-btn-primary" disabled={!canSubmit} aria-busy={busy || undefined}>
										{busy ? "Sending…" : props.submitLabel || TEXT.submitLabel}
									</button>
								</div>
							</form>
						)}
					</div>
				</Dialog>
			)}

			{phase === "area" && <ElementPicker onCancel={showForm} onPick={(element) => void takeScreenshot(element)} />}

			{phase === "recording" && recorder.status === "recording" && (
				<RecordingBar
					elapsedMs={recorder.elapsedMs}
					maxMs={maxRecordingSec * 1000}
					onStop={recorder.stop}
					stopIcon={pickIcon(icons.stop, DefaultIcons.stop)}
					style={themeVars}
				/>
			)}
		</>
	);
}

/**
 * A simple feedback form in a modal: message, optional email, and optional
 * attachments (a selected area, a screenshot of the page, a screen recording).
 *
 * Opens from its floating button, or from anywhere via `useFeedbackModal().open()`.
 */
export const FeedbackModal: React.FC<FeedbackModalProps> = (props) => (
	<RoastnestErrorBoundary>
		<FeedbackModalInner {...props} />
	</RoastnestErrorBoundary>
);

export default FeedbackModal;
