import { FeedbackCustomizeProps } from "./types";

export const DEFAULT_FEEDBACK_CONFIG: FeedbackCustomizeProps = {
    form: {
        messageInput: {
            placeholder: "What should we improve here?",
        },
        submitButton: { label: "Send feedback" },
        cancelButton: { label: "Cancel" },
        errorMessage: "Couldn't send your feedback. Please try again.",
        successMessage: "Thanks for your feedback!",
        output: {
            excludeFullPageScreenshot: false,
            excludeSelectedElementScreenshot: false,
        },
    },
    triggerButton: {
        mode: "default",
        label: "Feedback",
        placement: "left-center",
    },
    notifications: {
        enable: true,
        repeatDelay: 15,
        displayDuration: 5,
        allowDismissal: true,
        allowParmanentDismissal: false,
        paramanentDismissalExpiryDays: 7,
        messages: [
			{ message: "See something off? Point at it and tell us.", type: "hint" },
			{ message: "Your feedback helps us improve.", type: "info" },
		],
    },
};
