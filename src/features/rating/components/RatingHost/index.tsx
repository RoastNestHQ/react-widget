import React, { useCallback, useEffect, useRef, useState } from "react";
import Dialog from "../../../../shared/components/Dialog";
import { QueuedRatingRequest, RatingQueue } from "../../core/RatingQueue";
import { POPUP_AUTO_HIDE_MIN_MS, POPUP_SUCCESS_CLOSE_MS } from "../../defaults";
import { RatingIcons, RatingPopupConfig } from "../../types";
import { mergeIcons } from "../../icons";
import { useRatingState } from "../../hooks/useRatingState";
import { useStableId } from "../../hooks/useStableId";
import { surfaceThemeVars } from "../../themeVars";
import { RatingRuntime } from "../../context";
import { RatingCard } from "../RatingCard";
import "./styles.css";

const CLOSE_ANIMATION_MS = 200;

/** Renders whichever popup request is at the front of the queue. */
export function RatingHost({ queue, runtime, icons }: { queue: RatingQueue; runtime: RatingRuntime; icons?: RatingIcons }) {
	const [active, setActive] = useState<QueuedRatingRequest | null>(() => queue.getActive());

	useEffect(() => {
		setActive(queue.getActive());
		return queue.subscribe(() => setActive(queue.getActive()));
	}, [queue]);

	if (!active || !runtime.ready || typeof document === "undefined") return null;

	return (
		<RatingPopupSession
			key={active.id}
			request={active}
			theme={surfaceThemeVars(runtime.theme)}
			providerIcons={icons}
			onSettle={(result) => queue.settle(active.id, result)}
		/>
	);
}

interface SessionProps {
	request: QueuedRatingRequest;
	theme: React.CSSProperties;
	providerIcons?: RatingIcons;
	onSettle: (result: ReturnType<typeof useRatingState>["result"]) => void;
}

function RatingPopupSession({ request, theme, providerIcons, onSettle }: SessionProps) {
	const { ratingKey, subject, trigger = "action", delayMs: _delay, icons: requestIcons, ...overrides } = request.options;
	const state = useRatingState({ ratingKey, subject, overrides, trigger, layout: "full" });
	const icons = mergeIcons(providerIcons, requestIcons);

	const [closing, setClosing] = useState(false);
	const titleId = useStableId();
	const resultRef = useRef(state.result);
	resultRef.current = state.result;

	const onSettleRef = useRef(onSettle);
	onSettleRef.current = onSettle;

	const closingRef = useRef(false);
	const close = useCallback(() => {
		if (closingRef.current) return;
		closingRef.current = true;
		setClosing(true);
		// Resolves with the saved result, or null if the user dismissed without rating.
		setTimeout(() => onSettleRef.current(resultRef.current), CLOSE_ANIMATION_MS);
	}, []);

	// Close shortly after a successful submit so the thank-you is readable.
	useEffect(() => {
		if (state.status !== "success") return;
		const timer = setTimeout(close, POPUP_SUCCESS_CLOSE_MS);
		return () => clearTimeout(timer);
	}, [state.status, close]);

	// Read once so the popup doesn't change shape while open.
	const [popup] = useState(() => resolvePopup(state.config.popup));

	// Auto-hide counts down only until the visitor engages: picking a value
	// or typing ends it for good, so a half-written comment is never thrown away.
	const engaged = state.value !== null || state.comment !== "" || state.status !== "idle";
	const autoHideActive = popup.autoHideMs > 0 && !engaged && !closing;

	if (state.runtime.disabled || state.status === "loading") return null;

	return (
		<Dialog
			position={popup.position}
			backdrop={popup.backdrop}
			closeOnBackdropClick={popup.closeOnBackdropClick}
			closing={closing}
			onRequestClose={close}
			labelledBy={titleId}
			closeIcon={icons.close}
			style={theme}
		>
			<RatingCard state={state} layout="full" size="lg" titleId={titleId} autoFocus={popup.backdrop !== "none"} icons={icons} />
			{autoHideActive && (
				// The countdown is the bar's CSS animation: it pauses on hover
				// (and while the tab is in the background) with no timer bookkeeping.
				<span
					className="rrn-rating-autohide"
					style={{ animationDuration: `${popup.autoHideMs}ms` }}
					onAnimationEnd={close}
					aria-hidden="true"
				/>
			)}
		</Dialog>
	);
}

function resolvePopup(popup: RatingPopupConfig | undefined) {
	const autoHide = popup?.autoHideMs && popup.autoHideMs > 0 ? Math.max(popup.autoHideMs, POPUP_AUTO_HIDE_MIN_MS) : 0;
	return {
		position: popup?.position ?? "center",
		backdrop: popup?.backdrop ?? "dim",
		closeOnBackdropClick: popup?.closeOnBackdropClick ?? true,
		autoHideMs: autoHide,
	};
}
