import React from "react";
import { CLASS_NAMES } from "../../../../utils/classNames";
import { pickIcon } from "../../../../shared/utils/icon";
import { BaseReferralWidgetProps } from "../ReferralWidget/types";
import "./styles.css";

interface ReferralCardProps extends BaseReferralWidgetProps {
	linkCopied: boolean;
	onCopyLink: () => void;
	onShare: () => void;
	referralLink?: string;
}

const svgProps = {
	width: 16,
	height: 16,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 2,
	strokeLinecap: "round" as const,
	strokeLinejoin: "round" as const,
	"aria-hidden": true,
};

const CopyIcon = (
	<svg {...svgProps}>
		<rect x="9" y="9" width="12" height="12" rx="2" />
		<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
	</svg>
);

const CheckIcon = (
	<svg {...svgProps}>
		<path d="m5 13 4 4L19 7" />
	</svg>
);

const ShareIcon = (
	<svg {...svgProps}>
		<path d="M12 15V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
	</svg>
);

function defaultDescription(referrerReward?: string, refereeReward?: string) {
	if (referrerReward && refereeReward) return "Share your link. You're both rewarded when a friend joins.";
	if (referrerReward) return `Share your link. You get ${referrerReward} when a friend joins.`;
	if (refereeReward) return `Share your link. Your friend gets ${refereeReward} when they join.`;
	return "Share your link with a friend.";
}

const ReferralCard: React.FC<ReferralCardProps> = ({
	appName,
	appIcon,
	referrerIdentity,
	popupTitle,
	referrerRewardAmount,
	refereeRewardAmount,
	rewardDescription,
	referralLink,
	expiryHours,
	linkCopied,
	onCopyLink,
	onShare,
	showReferralLink,
	referralLinkLabel,
	copySuccessLabel,
	showShareButton,
	shareButtonLabel,
	copyLinkButtonLabel,
	showExpiry,
	icons,
}) => {
	const copyButton = (className: string) => (
		<button type="button" className={className} onClick={onCopyLink} data-copied={linkCopied}>
			{linkCopied ? CheckIcon : pickIcon(icons?.copy, CopyIcon)}
			<span aria-live="polite">{linkCopied ? copySuccessLabel : copyLinkButtonLabel}</span>
		</button>
	);

	return (
		<div className={CLASS_NAMES.referral.card}>
			<div className={CLASS_NAMES.referral.header}>
				{appIcon && <div className={CLASS_NAMES.referral.appIcon}>{appIcon}</div>}
				<h2 className={CLASS_NAMES.referral.message}>
					{popupTitle ||
						(referrerIdentity?.name ? `${referrerIdentity.name}, invite your friends` : appName ? `Invite friends to ${appName}` : "Invite your friends")}
				</h2>
				<p className={CLASS_NAMES.referral.submessage}>
					{rewardDescription || defaultDescription(referrerRewardAmount, refereeRewardAmount)}
				</p>
			</div>

			{referrerRewardAmount && refereeRewardAmount && (
				<dl className="rrn-referral-rewards">
					<div>
						<dt>You get</dt>
						<dd className={CLASS_NAMES.referral.rewardAmount}>{referrerRewardAmount}</dd>
					</div>
					<div>
						<dt>Friend gets</dt>
						<dd className={CLASS_NAMES.referral.rewardAmount}>{refereeRewardAmount}</dd>
					</div>
				</dl>
			)}

			{showReferralLink && (
				<div className={CLASS_NAMES.referral.copyBlock}>
					<div className={CLASS_NAMES.referral.copyLabel}>{referralLinkLabel}</div>
					<div className={CLASS_NAMES.referral.copyContent}>
						<input
							className={CLASS_NAMES.referral.linkText}
							value={referralLink ?? ""}
							readOnly
							aria-label={referralLinkLabel}
							onFocus={(e) => e.currentTarget.select()}
						/>
						{copyButton(CLASS_NAMES.referral.actionBtn)}
					</div>
				</div>
			)}

			{(showShareButton || !showReferralLink) && (
				<div className={CLASS_NAMES.referral.actionsRow}>
					{!showReferralLink && copyButton(CLASS_NAMES.referral.secondaryBtn)}
					{showShareButton && (
						<button type="button" className={CLASS_NAMES.referral.primaryBtn} onClick={onShare}>
							{pickIcon(icons?.share, ShareIcon)}
							{shareButtonLabel}
						</button>
					)}
				</div>
			)}

			{showExpiry && !!expiryHours && (
				<div className={CLASS_NAMES.referral.expiryNote}>Reward link expires in {expiryHours} hours.</div>
			)}
		</div>
	);
};

export default ReferralCard;
