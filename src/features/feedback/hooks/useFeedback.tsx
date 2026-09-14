import { useContext } from "react";
import { CLASS_NAMES } from '../../../utils/classNames';
import { FeedbackContext } from "../context";
import { useFeedbackControl } from "../controller";

/**
 * Control feedback mode (the element picker) from any component - inside
 * `<FeedbackWidget>`'s children or anywhere else in the app.
 */
export function useFeedback() {
    const context = useContext(FeedbackContext);
    // Always called (Rules of Hooks); only used outside the widget's tree.
    const control = useFeedbackControl();

    if (context) {
        const { active, toggleActive, setTriggerButtonVisibility } = context;
        return {
            isFeedbackOpen: active,
            toggleFeedback: toggleActive,
            openFeedback: () => {
                if (!active) toggleActive();
            },
            closeFeedback: () => {
                if (active) toggleActive();
            },
            avoidElementClassName: CLASS_NAMES.global.avoidElement,
            setTriggerButtonVisibility,
        };
    }

    return {
        isFeedbackOpen: control.isOpen,
        toggleFeedback: control.toggle,
        openFeedback: control.open,
        closeFeedback: control.close,
        avoidElementClassName: CLASS_NAMES.global.avoidElement,
        setTriggerButtonVisibility: control.setTriggerButtonVisibility,
    };
}
