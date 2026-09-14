import { ReactNode } from "react";
import { FormDataProps } from "../../shared/types";

/**
 * Replace any icon the feedback widget draws. Unset keeps the built-in icon;
 * `null` hides it.
 */
export interface FeedbackIcons {
    /** Trigger button in `mode: "icon"`, while feedback mode is off. */
    trigger?: ReactNode;
    /** Trigger button in `mode: "icon"`, while feedback mode is on. */
    triggerActive?: ReactNode;
    /** Shown after feedback is sent. */
    success?: ReactNode;
    /** Notification bubbles, per message type. */
    notification?: Partial<Record<NotificationMessage["type"], ReactNode>>;
    /** Toast messages. */
    toast?: { success?: ReactNode; error?: ReactNode; info?: ReactNode };
}

export interface NotificationMessage {
    message: string; // max length 22 characters
    type: "info" | "hint" | "offer" | "reward" | "social" | "urgent";
}

export type TriggerButtonPlacement =
    | "left-center"
    | "left-bottom"
    | "right-center"
    | "right-bottom"
    | "bottom-left"
    | "bottom-right";

export type TriggerButtonMode = "default" | "icon";

export type FormSubmitHandler = (data: FormDataProps) => Promise<boolean>;

export interface FeedbackCustomizeProps {
    form?: {
        className?: string;
        errorMessage?: string;
        successMessage?: string;
        submitButton?: { label?: string; className?: string };
        cancelButton?: { label?: string; className?: string };
        messageInput?: { placeholder?: string; className?: string };
        output?: {
            excludeFullPageScreenshot?: boolean;
            excludeSelectedElementScreenshot?: boolean;
        };
    };
    triggerButton?: {
        mode?: TriggerButtonMode;
        placement?: TriggerButtonPlacement;
        className?: string;
        label?: string;
        switchButton?: {
            className?: string;
            thumb?: {
                className?: string;
            };
        };
    };
    notifications?: {
        enable?: boolean;
        repeatDelay?: number;
        displayDuration?: number;
        repeatAllowed?: boolean;
        allowDismissal?: boolean;
        allowParmanentDismissal?: boolean;
        paramanentDismissalExpiryDays?: number;
        messages?: NotificationMessage[];
    };
}
