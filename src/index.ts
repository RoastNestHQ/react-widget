import { 
	RoastnestProviderProps, 
	LocalRoastnestProviderProps, 
	RemoteRoastnestProviderProps, 
	WidgetTheme 
} from "./shared/types";
import RoastnestProvider from "./core/RoastnestProvider";
import useRoastnest from "./core/hooks/useRoastnest";

import "./global.css";
import "./shared/controls.css";

// Referral exports
export {
	ReferralWidget,
	ReferralLifecycle,
	useReferral,
	useReferralWidget,
	useReferralPopup,
	referralController,
	useReferralLifecycle,
	ReferralAPI,
	REFERRAL_EVENT_NAMES,
} from "./features/referral";
export type {
	ReferralConfig,
	ReferralData,
	ConversionEvent,
	QueuedEvent,
	LifecycleStage,
	ReferralEventPayload,
	ReferralWidgetProps,
	ReferralIcons,
	TrackOptions,
	ReferralTracker,
	ReferralEventName,
} from "./features/referral";

// Feedback exports
export { FeedbackWidget, FeedbackProvider, useFeedback, feedbackController } from "./features/feedback";
export type {
	FeedbackCustomizeProps,
	NotificationMessage,
	TriggerButtonPlacement,
	TriggerButtonMode,
	FormSubmitHandler,
	FeedbackWidgetProps,
	FeedbackIcons,
} from "./features/feedback";

// Feedback modal exports
export { FeedbackModal, useFeedbackModal, feedbackModalController } from "./features/feedback-modal";
export type {
	FeedbackModalProps,
	FeedbackModalSubmission,
	FeedbackModalSubmitHandler,
	FeedbackModalIcons,
	FeedbackModalAttachmentOptions,
	FeedbackModalRecordingOptions,
	FeedbackModalPopupOptions,
	FeedbackAttachment,
	FeedbackAttachmentType,
} from "./features/feedback-modal";

// Shared types
export type { WidgetController, WidgetControl } from "./shared/utils/widgetController";
export type { PopupPosition, PopupBackdrop } from "./shared/types";

// Rating exports
export {
	Rating,
	RatingTrigger,
	RatingProvider,
	useRating,
	useRatingState,
	ratingController,
} from "./features/rating";
export type {
	RatingVariant,
	RatingCommentMode,
	RatingTriggerSource,
	RatingLayout,
	RatingSize,
	RatingSubject,
	RatingEmotionOption,
	RatingCommentConfig,
	RatingAutoTriggerRule,
	RatingPopupConfig,
	RatingPopupPosition,
	RatingPopupBackdrop,
	RatingIcons,
	RatingConfig,
	RatingScale,
	RatingSubmission,
	RatingResult,
	RatingSubmitHandler,
	RatingRequestOptions,
	RatingState,
	RatingProviderProps,
	RatingProps,
	RatingTriggerProps,
	UseRatingResult,
	UseRatingStateOptions,
} from "./features/rating";

// Roastnest exports
// `setUser` identifies the visitor for feedback and ratings.
export { RoastnestProvider, useRoastnest };
export type { RoastnestProviderProps };
