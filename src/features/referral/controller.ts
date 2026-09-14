import { createWidgetController, WidgetControl } from "../../shared/utils/widgetController";

const store = createWidgetController("ReferralWidget");

/** Open or close the referral popup from anywhere, including outside React. */
export const referralController = store.controller;

/** @internal Used by <ReferralWidget>. */
export const useReferralRegistration = store.useRegistration;

/**
 * Control the referral popup from any component:
 *
 * const { open } = useReferralPopup();
 * <MenuItem onClick={open}>Invite friends</MenuItem>
 */
export function useReferralPopup(): WidgetControl {
	return store.useControl();
}
