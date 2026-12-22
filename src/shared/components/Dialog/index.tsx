/// <reference path="../../../react-dom.d.ts" />
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { CLASS_NAMES } from "../../../utils/classNames";
import { PopupBackdrop, PopupPosition } from "../../types";
import "./styles.css";

export interface DialogProps {
	/** Default "center". Phones get a full-width sheet at the top or bottom. */
	position?: PopupPosition;
	/** `dim` / `blur` are modal (focus trapped); `none` leaves the page usable. Default "dim". */
	backdrop?: PopupBackdrop;
	/** Default true. Ignored for `backdrop: "none"` (there's no backdrop to click). */
	closeOnBackdropClick?: boolean;
	/** Plays the exit animation. The caller unmounts afterwards. */
	closing?: boolean;
	/**
	 * Keep the dialog mounted (and its state) but off screen, e.g. while the
	 * user picks an area of the page. Focus trapping pauses while hidden.
	 */
	hidden?: boolean;
	onRequestClose: () => void;
	/** id of the element that names the dialog, or a `label`. */
	labelledBy?: string;
	label?: string;
	closeIcon?: React.ReactNode;
	className?: string;
	/** Theme CSS variables, applied to the layer. */
	style?: React.CSSProperties;
	children: React.ReactNode;
}

const FOCUSABLE =
	'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Portal-rendered popup shared by the widgets: placement, backdrop, Esc to
 * close, and - when modal - a focus trap that hands focus back on close.
 *
 * Put initial focus inside from the content (e.g. an `autoFocus` effect):
 * where it should land depends on what the dialog shows.
 */
export function Dialog({
	position = "center",
	backdrop = "dim",
	closeOnBackdropClick = true,
	closing = false,
	hidden = false,
	onRequestClose,
	labelledBy,
	label,
	closeIcon,
	className,
	style,
	children,
}: DialogProps) {
	const dialogRef = useRef<HTMLDivElement>(null);

	// Read once: switching between modal and non-modal while open would leave
	// focus handling half-applied.
	const [modal] = useState(backdrop !== "none");

	// Where focus was when the dialog opened. Captured during the first render:
	// by the time this component's effects run, a child's auto-focus effect
	// has already moved focus inside.
	const [previous] = useState(() =>
		typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
	);

	// Refs are detached when the unmount cleanup runs, so whether focus is
	// inside is tracked as it happens rather than looked up at the end.
	const focusInsideRef = useRef(false);

	const stateRef = useRef({ closing, hidden, onRequestClose });
	stateRef.current = { closing, hidden, onRequestClose };

	// Move focus in, unless the content already did. The dialog itself rather than
	// its first button, so nothing looks chosen before the user acts.
	useEffect(() => {
		const dialog = dialogRef.current;
		if (modal && dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
	}, [modal]);

	useEffect(() => {
		return () => {
			if (!previous || !document.contains(previous)) return;
			// Non-modal never took focus: only hand it back if the user moved it in.
			if (modal || focusInsideRef.current) previous.focus();
		};
	}, [previous, modal]);

	// Modal only: keep focus inside. Tab wrapping alone can't catch focus that
	// leaves another way (a click on the page behind, host code calling focus()).
	useEffect(() => {
		if (!modal) return;
		const onFocusIn = (event: FocusEvent) => {
			const dialog = dialogRef.current;
			const { closing: isClosing, hidden: isHidden } = stateRef.current;
			if (!dialog || isClosing || isHidden || dialog.contains(event.target as Node)) return;
			dialog.querySelector<HTMLElement>(FOCUSABLE)?.focus();
		};
		document.addEventListener("focusin", onFocusIn);
		return () => document.removeEventListener("focusin", onFocusIn);
	}, [modal]);

	const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === "Escape") {
			event.stopPropagation();
			onRequestClose();
			return;
		}
		if (modal && event.key === "Tab") trapFocus(event, dialogRef.current);
	};

	if (typeof document === "undefined") return null;

	const stateClass = closing ? CLASS_NAMES.global.closed : CLASS_NAMES.global.open;

	return createPortal(
		<div
			className={clsx("rrn-dialog-layer", CLASS_NAMES.global.avoidElement, stateClass)}
			style={style}
			data-position={position}
			data-backdrop={backdrop}
			hidden={hidden}
			onMouseDown={(e) => {
				if (modal && closeOnBackdropClick && e.target === e.currentTarget) onRequestClose();
			}}
			data-roastnest-ignore="true"
		>
			<div
				ref={dialogRef}
				role="dialog"
				aria-modal={modal}
				aria-labelledby={labelledBy}
				aria-label={label}
				tabIndex={-1}
				className={clsx("rrn-dialog", stateClass, className)}
				onKeyDown={onKeyDown}
				onFocus={() => (focusInsideRef.current = true)}
				onBlur={(e) => {
					if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focusInsideRef.current = false;
				}}
			>
				<button type="button" className="rrn-dialog-close" onClick={onRequestClose} aria-label="Close">
					{closeIcon ?? (
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
							<line x1="18" y1="6" x2="6" y2="18" />
							<line x1="6" y1="6" x2="18" y2="18" />
						</svg>
					)}
				</button>
				{children}
			</div>
		</div>,
		document.body,
	);
}

function trapFocus(event: React.KeyboardEvent, container: HTMLElement | null) {
	if (!container) return;
	const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
	if (focusable.length === 0) return;

	const first = focusable[0];
	const last = focusable[focusable.length - 1];

	if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
		event.preventDefault();
		last.focus();
	} else if (!event.shiftKey && document.activeElement === last) {
		event.preventDefault();
		first.focus();
	}
}

export default Dialog;
