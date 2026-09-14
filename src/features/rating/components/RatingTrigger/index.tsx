import React, { useContext, useEffect, useState } from "react";
import clsx from "clsx";
import RoastnestErrorBoundary from "../../../../shared/components/ErrorBoundary";
import { CLASS_NAMES } from "../../../../utils/classNames";
import { RatingContext } from "../../context";
import { DEFAULT_TEXT } from "../../defaults";
import { surfaceThemeVars } from "../../themeVars";
import { pickIcon } from "../../../../shared/utils/icon";
import { RatingTriggerProps } from "../../types";
// Same floating-button look and placements as the feedback trigger.
import "../../../feedback/components/WidgetTriggerButton/styles.css";
import "./styles.css";

const StarIcon = () => (
	<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
		<path d="M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96L12 2.5z" />
	</svg>
);

function RatingTriggerInner({ ratingKey, label, placement, mode, icon, hideWhenRated = true, overrides, className }: RatingTriggerProps) {
	const context = useContext(RatingContext);
	const [rated, setRated] = useState(false);
	const [open, setOpen] = useState(false);

	const ready = !!context?.ready;
	const submissionCount = context?.submissionCount ?? 0;

	useEffect(() => {
		if (!context) {
			console.error("Roastnest Rating SDK: <RatingTrigger> must be used within a <RatingProvider>.");
			return;
		}
		if (ready) setRated(context.hasRated(ratingKey));
		// Re-check after any rating is saved (e.g. an auto-trigger popup).
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ready, ratingKey, submissionCount]);

	if (!context || !ready || context.disabled) return null;
	if (hideWhenRated && rated && !open) return null;

	const config = context.resolve(ratingKey, overrides);
	const buttonLabel = label ?? config.triggerButton?.label ?? DEFAULT_TEXT.triggerLabel;
	const buttonMode = mode ?? config.triggerButton?.mode ?? "default";

	const onClick = async () => {
		if (open) return;
		setOpen(true);
		const result = await context.requestRating({ ...overrides, ratingKey, trigger: "global" });
		setOpen(false);
		if (result || context.hasRated(ratingKey)) setRated(true);
	};

	return (
		<button
			type="button"
			className={clsx(CLASS_NAMES.feedback.triggerButton, CLASS_NAMES.global.avoidElement, CLASS_NAMES.rating.trigger, className)}
			data-placement={placement ?? config.triggerButton?.placement ?? "right-center"}
			data-mode={buttonMode === "icon" ? "icon" : undefined}
			aria-label={buttonLabel}
			aria-haspopup="dialog"
			aria-expanded={open}
			onClick={onClick}
			style={surfaceThemeVars(context.theme)}
			data-html2canvas-ignore="true"
		>
			{pickIcon(icon !== undefined ? icon : context.icons?.trigger, <StarIcon />)}
			{buttonMode !== "icon" && <p>{buttonLabel}</p>}
		</button>
	);
}

/** A floating "Rate us" button that opens the rating popup. */
export const RatingTrigger: React.FC<RatingTriggerProps> = (props) => (
	<RoastnestErrorBoundary>
		<RatingTriggerInner {...props} />
	</RoastnestErrorBoundary>
);

export default RatingTrigger;
