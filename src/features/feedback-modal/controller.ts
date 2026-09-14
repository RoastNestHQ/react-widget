import { createWidgetController, WidgetControl } from "../../shared/utils/widgetController";

const store = createWidgetController("FeedbackModal");

/** Open or close the feedback modal from anywhere, including outside React. */
export const feedbackModalController = store.controller;

/** @internal Used by <FeedbackModal>: registers it so open() has something to open. */
export const useFeedbackModalRegistration = store.useRegistration;

/**
 * Control the feedback modal from any component:
 *
 * const { open } = useFeedbackModal();
 * <button onClick={open}>Report a problem</button>
 */
export function useFeedbackModal(): WidgetControl {
	return store.useControl();
}
