import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { CLASS_NAMES } from "../../utils/classNames";
import { FeedbackAttachment } from "./types";

// ---------------------------------------------------------------------------
// Built-in icons
// ---------------------------------------------------------------------------

const svgProps = {
	width: 18,
	height: 18,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 2,
	strokeLinecap: "round" as const,
	strokeLinejoin: "round" as const,
	"aria-hidden": true,
};

export const DefaultIcons = {
	trigger: (
		<svg {...svgProps} width={20} height={20}>
			<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
		</svg>
	),
	area: (
		<svg {...svgProps}>
			<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
			<rect x="8" y="8" width="8" height="8" rx="1" />
		</svg>
	),
	screenshot: (
		<svg {...svgProps}>
			<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
			<circle cx="12" cy="13" r="3" />
		</svg>
	),
	recording: (
		<svg {...svgProps}>
			<rect x="2" y="6" width="14" height="12" rx="2" />
			<path d="m22 8-6 4 6 4V8z" />
		</svg>
	),
	stop: (
		<svg {...svgProps} width={14} height={14}>
			<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" />
		</svg>
	),
	remove: (
		<svg {...svgProps} width={14} height={14}>
			<line x1="18" y1="6" x2="6" y2="18" />
			<line x1="6" y1="6" x2="18" y2="18" />
		</svg>
	),
	success: (
		<svg {...svgProps} width={40} height={40}>
			<circle cx="12" cy="12" r="10" />
			<path d="m8 12 3 3 5-6" />
		</svg>
	),
};

export function formatDuration(ms: number) {
	const total = Math.floor(ms / 1000);
	return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Element picker ("Select area")
// ---------------------------------------------------------------------------

/**
 * The same picking the element-selector FeedbackWidget uses: hovered elements
 * get the red dashed outline from global.css (`[data-feedback-active]`), and a
 * click picks one. The click never reaches the page, so a picked link or
 * button isn't triggered. Esc cancels.
 */
export function ElementPicker({ onPick, onCancel }: { onPick: (element: HTMLElement) => void; onCancel: () => void }) {
	const callbacks = useRef({ onPick, onCancel });
	callbacks.current = { onPick, onCancel };

	useEffect(() => {
		const body = document.body;
		const previousCursor = body.style.cursor;
		body.dataset.feedbackActive = "true";
		body.style.cursor = "crosshair";

		const isWidget = (el: HTMLElement) => !!el.closest(`.${CLASS_NAMES.global.avoidElement}`);

		const onPointerDown = (event: PointerEvent) => {
			const target = event.target as HTMLElement | null;
			if (!target || isWidget(target)) return;
			event.preventDefault();
			event.stopPropagation();
			callbacks.current.onPick(target);
		};

		// pointerdown's preventDefault doesn't cancel the click that follows.
		const swallowClick = (event: MouseEvent) => {
			const target = event.target as HTMLElement | null;
			if (!target || isWidget(target)) return;
			event.preventDefault();
			event.stopPropagation();
		};

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				callbacks.current.onCancel();
			}
		};

		window.addEventListener("pointerdown", onPointerDown, true);
		window.addEventListener("click", swallowClick, true);
		window.addEventListener("keydown", onKeyDown, true);

		return () => {
			delete body.dataset.feedbackActive;
			body.style.cursor = previousCursor;
			window.removeEventListener("pointerdown", onPointerDown, true);
			window.removeEventListener("keydown", onKeyDown, true);
			// Let the click belonging to the picking pointerdown land (and be swallowed) first.
			setTimeout(() => window.removeEventListener("click", swallowClick, true), 0);
		};
	}, []);

	return (
		<div className={clsx("rrn-fbm-hint", CLASS_NAMES.global.avoidElement)} data-html2canvas-ignore="true" role="status">
			Click an element to capture it · <kbd>Esc</kbd> to cancel
		</div>
	);
}

// ---------------------------------------------------------------------------
// Floating bar while recording
// ---------------------------------------------------------------------------

export function RecordingBar({
	elapsedMs,
	maxMs,
	onStop,
	stopIcon,
	style,
}: {
	elapsedMs: number;
	maxMs: number;
	onStop: () => void;
	stopIcon: React.ReactNode;
	style?: React.CSSProperties;
}) {
	return (
		<div
			className={clsx("rrn-fbm-recording", CLASS_NAMES.global.avoidElement)}
			data-html2canvas-ignore="true"
			style={style}
			role="region"
			aria-label="Screen recording"
		>
			<span className="rrn-fbm-recording-dot" aria-hidden="true" />
			<span className="rrn-fbm-recording-time">
				{formatDuration(elapsedMs)} <span aria-hidden="true">/</span>
				<span className="rrn-fbm-visually-hidden"> of </span> {formatDuration(maxMs)}
			</span>
			<button type="button" className="rrn-fbm-recording-stop" onClick={onStop}>
				{stopIcon}
				Stop
			</button>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Attachment previews
// ---------------------------------------------------------------------------

const TYPE_LABEL: Record<FeedbackAttachment["type"], string> = {
	"selected-screenshot": "Selected area",
	"full-screenshot": "Screenshot",
	"screen-recording": "Recording",
};

export function AttachmentList({
	attachments,
	onRemove,
	removeIcon,
	disabled,
}: {
	attachments: FeedbackAttachment[];
	onRemove: (id: string) => void;
	removeIcon: React.ReactNode;
	disabled?: boolean;
}) {
	if (attachments.length === 0) return null;

	return (
		<ul className="rrn-fbm-attachments" aria-label="Attachments">
			{attachments.map((attachment) => (
				<AttachmentItem key={attachment.id} attachment={attachment} onRemove={onRemove} removeIcon={removeIcon} disabled={disabled} />
			))}
		</ul>
	);
}

function AttachmentItem({
	attachment,
	onRemove,
	removeIcon,
	disabled,
}: {
	attachment: FeedbackAttachment;
	onRemove: (id: string) => void;
	removeIcon: React.ReactNode;
	disabled?: boolean;
}) {
	const [url, setUrl] = useState<string | null>(null);

	// One object URL per preview, released with it.
	useEffect(() => {
		const objectUrl = URL.createObjectURL(attachment.blob);
		setUrl(objectUrl);
		return () => URL.revokeObjectURL(objectUrl);
	}, [attachment.blob]);

	const label = TYPE_LABEL[attachment.type];
	const isVideo = attachment.type === "screen-recording";

	return (
		<li className="rrn-fbm-attachment" data-type={attachment.type}>
			{url &&
				(isVideo ? (
					<video src={url} muted playsInline preload="metadata" aria-label={label} />
				) : (
					<img src={url} alt={label} />
				))}
			<span className="rrn-fbm-attachment-label">
				{label}
				{isVideo && attachment.durationMs !== undefined && ` · ${formatDuration(attachment.durationMs)}`}
			</span>
			<button
				type="button"
				className="rrn-fbm-attachment-remove"
				onClick={() => onRemove(attachment.id)}
				disabled={disabled}
				aria-label={`Remove ${label.toLowerCase()}`}
			>
				{removeIcon}
			</button>
		</li>
	);
}
