import React, { useEffect, useState } from "react";
import Dialog from "../../../../shared/components/Dialog";
import { CLASS_NAMES } from "../../../../utils/classNames";
import "./styles.css";

interface ReferralPopupProps {
	isOpen: boolean;
	onClose: () => void;
	children: React.ReactNode;
	style?: React.CSSProperties;
	closeOnBackdropClick?: boolean;
	/** Replaces the built-in ✕. The close button itself always stays. */
	closeIcon?: React.ReactNode;
	label: string;
	width?: number;
	backdropColor?: string;
}

const CLOSE_ANIMATION_MS = 200;

const ReferralPopup: React.FC<ReferralPopupProps> = ({
	isOpen,
	onClose,
	children,
	style,
	closeOnBackdropClick = true,
	closeIcon,
	label,
	width,
	backdropColor,
}) => {
	const [mounted, setMounted] = useState(isOpen);

	useEffect(() => {
		if (isOpen) {
			setMounted(true);
			return;
		}
		const timer = setTimeout(() => setMounted(false), CLOSE_ANIMATION_MS);
		return () => clearTimeout(timer);
	}, [isOpen]);

	if (!isOpen && !mounted) return null;

	return (
		<Dialog
			closing={!isOpen}
			onRequestClose={onClose}
			closeOnBackdropClick={closeOnBackdropClick}
			closeIcon={closeIcon}
			label={label}
			className={CLASS_NAMES.referral.modal}
			style={{
				...style,
				...(width && { "--rrn-dialog-width": `${width}px` }),
				...(backdropColor && { "--rrn-dialog-backdrop": backdropColor }),
			} as React.CSSProperties}
		>
			{children}
		</Dialog>
	);
};

export default ReferralPopup;
