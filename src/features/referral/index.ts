// Components
export { ReferralWidget } from "./components/ReferralWidget/index";
export { ReferralLifecycle } from "./components/ReferralLifecycle/index";

// Hooks — for open source users
export { useReferral } from "./hooks/useReferral";
/** @internal The widget's own state hook (needs all widget props). To open/close the popup use `useReferralPopup`. */
export { useReferralWidget } from "./hooks/useReferralWidget";
export { useReferralPopup, referralController } from "./controller";
export { useReferralLifecycle } from "./hooks/useReferralLifecycle";

// Core API
export { ReferralAPI } from "./ReferralAPI";

// Types — so open source users can import them
export type {
  ReferralConfig,
  ReferralData,
  ReferralWidgetProps,
  ReferralIcons,
  ConversionEvent,
  QueuedEvent,
  LifecycleStage,
  ReferralEventPayload,
  TrackOptions,
  ReferralTracker,
  ReferralEventName,
} from "./components/ReferralWidget/types";

// Runtime constants
export { REFERRAL_EVENT_NAMES } from "./components/ReferralWidget/types";
