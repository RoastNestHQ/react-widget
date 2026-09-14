import { createWidgetController } from "../../shared/utils/widgetController";

const store = createWidgetController("FeedbackWidget");

/**
 * Turn feedback mode (the element picker) on or off from anywhere, including
 * outside React: `feedbackController.toggle()`.
 */
export const feedbackController = store.controller;

/** @internal Used by FeedbackProvider. */
export const useFeedbackRegistration = store.useRegistration;

/** @internal Used by useFeedback() outside a FeedbackWidget. */
export const useFeedbackControl = store.useControl;
