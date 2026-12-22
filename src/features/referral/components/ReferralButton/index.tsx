import React from "react";
import clsx from "clsx";
import { CLASS_NAMES } from "../../../../utils/classNames";
import { pickIcon } from "../../../../shared/utils/icon";
import "../../../feedback/components/WidgetTriggerButton/styles.css";
import "./styles.css";

interface ReferralButtonProps {
	onClick: () => void;
	position: "left-center" | "left-bottom" | "right-center" | "right-bottom" | "bottom-left" | "bottom-right" | "bottom-center";
	label?: string;
	icon?: React.ReactNode;
	mode?: "icon" | "text" | "both";
	style?: React.CSSProperties;
}

export const GiftIcon = () => (
	<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<rect x="3" y="8" width="18" height="4" rx="1" />
		<path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
		<path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
	</svg>
);

const ReferralButton: React.FC<ReferralButtonProps> = ({ onClick, position, label, icon, mode = "both", style }) => (
	<button
		type="button"
		className={clsx(CLASS_NAMES.feedback.triggerButton, CLASS_NAMES.global.avoidElement, CLASS_NAMES.referral.btn)}
		data-placement={position}
		data-mode={mode === "icon" ? "icon" : undefined}
		onClick={onClick}
		style={style}
		aria-label={label || "Open referral popup"}
		aria-haspopup="dialog"
		data-roastnest-ignore="true"
	>
		{mode !== "text" && pickIcon(icon, <GiftIcon />)}
		{mode !== "icon" && label && <p>{label}</p>}
	</button>
);

export default ReferralButton;
