// Components
export { FeedbackWidget } from "./FeedbackWidget";
export { FeedbackProvider } from "./FeedbackProvider";

// Hooks — for open source users
export { useFeedback } from "./hooks/useFeedback";
export { feedbackController } from "./controller";

// Types — so open source users can import them
export type {
	FeedbackCustomizeProps,
	NotificationMessage,
	TriggerButtonPlacement,
	TriggerButtonMode,
	FormSubmitHandler,
	FeedbackIcons,
} from "./types";
export type { FeedbackWidgetProps } from "./FeedbackWidget";
