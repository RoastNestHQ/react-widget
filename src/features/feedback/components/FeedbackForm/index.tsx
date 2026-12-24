import { CLASS_NAMES } from '../../../../utils/classNames';
import { DEFAULT_FEEDBACK_CONFIG } from "../../defaults";
import useRoastnestContext from "../../../../core/hooks/useRoastnestContext";
import useFeedbackContext from "../../hooks/useFeedbackContext";
import PersonManager from "../../../../core/PersonManager";
import ApiInstance from "../../../../shared/utils/api";
import CheckIcon from "../../../../shared/icons/check";
import { pickIcon } from "../../../../shared/utils/icon";
import Textarea from "../../../../shared/components/Textarea";
import { toast } from "../../../../shared/components/Toaster";
import { devLog } from "../../../../shared/utils/devLog";

import { useState, FormEvent, useEffect, useRef } from "react";
import clsx from "clsx";

import "./styles.css";

const FeedbackForm: React.FC = () => {
    const { projectId, userData } = useRoastnestContext();
    const { customize, icons, getScreenshots, onFormSubmit, unSelectElement } = useFeedbackContext();

    const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
    const [isLoading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [email, setEmail] = useState("");

    const [showEmail, setShowEmail] = useState(true);

    useEffect(() => {
        const personManager = new PersonManager();
        const person = personManager.getDetails();

        if (person?.id && person.hasEmail) {
            setShowEmail(false);
        } else if (userData?.email) {
            setShowEmail(false);
        }

        return () => setShowEmail(true);
    }, []);

    // Start typing right away. After the capture, since moving focus can close
    // the very menu being reported.
    const formRef = useRef<HTMLFormElement>(null);
    useEffect(() => {
        let cancelled = false;
        getScreenshots().then(() => {
            const form = formRef.current;
            if (cancelled || !form || form.contains(document.activeElement)) return;
            form.querySelector("textarea")?.focus({ preventScroll: true });
        });
        return () => {
            cancelled = true;
        };
    }, [getScreenshots]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();

        if (isLoading || !message.trim()) return;

        const sentEmail = email.trim() || userData?.email;
        const showError = () =>
            toast.error(customize?.form?.errorMessage || DEFAULT_FEEDBACK_CONFIG.form?.errorMessage, { duration: 5000 });
        const showSuccess = () =>
            toast.success(customize?.form?.successMessage || DEFAULT_FEEDBACK_CONFIG.form?.successMessage);

        setLoading(true);
        try {
            const screenshotBlobs = await getScreenshots();

            // Only set in self-hosted mode
            if (onFormSubmit) {
                const isSubmitted = await onFormSubmit({ message, email: sentEmail, screenshotBlobs });
                devLog("Action", "Self-hosted feedback form submitted", { message, isSubmitted });
                if (!isSubmitted) return showError();
                showSuccess();
                unSelectElement();
                return;
            }

            const api = new ApiInstance({ siteId: projectId! });
            const user = sentEmail ? { ...userData, email: sentEmail } : userData;
            const response = await api.sendFeedback({ message, user, screenshotBlobs });
            if (!response.success) return showError();

            showSuccess();
            // Without a page to follow there is nothing left to show.
            if (response.trackingUrl) setTrackingUrl(response.trackingUrl);
            else unSelectElement();
        } catch (error) {
            console.error("Roastnest Feedback SDK: sending feedback failed:", error);
            showError();
        } finally {
            setLoading(false);
        }
    };

    const onCancel = () => {
        setMessage("");
        setLoading(false);
        unSelectElement();
        setTrackingUrl(null);
    };

    const openTrackingUrl = () => trackingUrl && window.open(trackingUrl, "_blank", "noopener");

    const messageInputPlaceholder =
        customize?.form?.messageInput?.placeholder || DEFAULT_FEEDBACK_CONFIG.form?.messageInput?.placeholder;

    const submitButtonLabel = customize?.form?.submitButton?.label || DEFAULT_FEEDBACK_CONFIG?.form?.submitButton?.label;
    const cancelButtonLabel = customize?.form?.cancelButton?.label || DEFAULT_FEEDBACK_CONFIG?.form?.cancelButton?.label;

    return trackingUrl ? (
        <div className={clsx(CLASS_NAMES.feedback.formSuccess)}>
            <div className="content-group">
                {pickIcon(icons?.success, <CheckIcon />)}
                <p>Thanks for the feedback!</p>
            </div>
            <div className="btns-group">
                <button type="button" onClick={onCancel} disabled={isLoading}>
                    Close
                </button>
                <button type="button" onClick={openTrackingUrl}>
                    Track progress
                </button>
            </div>
        </div>
    ) : (
        <form ref={formRef} className={clsx(CLASS_NAMES.feedback.form, customize?.form?.className)} onSubmit={handleSubmit}>
            <div className="form-inputs">
                <Textarea
                    className={customize?.form?.messageInput?.className}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={messageInputPlaceholder}
                    minRows={3}
                    disabled={isLoading}
                    value={message}
                    required={true}
                    maxHeight={300}
                    name="message"
                />
                {showEmail && (
                    <input
                        type="email"
                        name="email"
                        value={email}
                        className="email-input"
                        placeholder="Email (optional, to hear back)"
                        aria-label="Email address, optional"
                        autoComplete="email"
                        disabled={isLoading}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                )}
            </div>
            <div className="form-btns">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={isLoading}
                    className={clsx(customize?.form?.cancelButton?.className)}
                >
                    {cancelButtonLabel}
                </button>
                <button type="submit" disabled={isLoading} aria-busy={isLoading || undefined} className={clsx(customize?.form?.submitButton?.className)}>
                    {isLoading ? "Sending…" : submitButtonLabel}
                </button>
            </div>
        </form>
    );
};

export default FeedbackForm;
