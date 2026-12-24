import { useState, useEffect, useMemo, useRef } from "react";
import { ReferralConfig, ReferralData, ConversionEvent, QueuedEvent, ReferrerIdentity, ReferralTracker } from "../components/ReferralWidget/types";
import { ReferralAPI } from "../ReferralAPI";

let apiInstance: ReferralAPI | null = null;

// Kept here so an identity set before the API is ready, or before the widget
// mounts, is not lost.
let currentIdentity: ReferrerIdentity | undefined;

/** @internal */
export const getReferrerIdentity = () => currentIdentity;

// Hooks that rendered before the API was ready.
const readyListeners = new Set<() => void>();

export function initializeReferralAPI(config: ReferralConfig) {
  if (!apiInstance || apiInstance.getConfig().projectId !== config.projectId) {
    apiInstance = ReferralAPI.create(config);
    apiInstance.initialize();
    if (currentIdentity) apiInstance.setReferrerIdentity(currentIdentity);
    readyListeners.forEach((listener) => listener());
  } else if (config.onEvent) {
    // The provider starts tracking first; the widget adds its callback.
    apiInstance.getConfig().onEvent = config.onEvent;
  }
}

/**
 * Main headless hook for open-source users to manage referral state and tracking.
 */
export function useReferral() {
  const [referralData, setReferralData] = useState<ReferralData | null>(apiInstance?.get() || null);
  const [isTracking, setIsTracking] = useState(false);
  const [queuedEvents, setQueuedEvents] = useState<QueuedEvent[]>(apiInstance?.getQueuedEvents() || []);
  const [referrerIdentity, setReferrerIdentityState] = useState<ReferrerIdentity | undefined>(apiInstance?.getReferrerIdentity());

  const [, setReady] = useState(!!apiInstance);

  useEffect(() => {
    const sync = () => {
      if (!apiInstance) return;
      setReady(true);
      setReferralData(apiInstance.get());
      setQueuedEvents(apiInstance.getQueuedEvents());
      setReferrerIdentityState(apiInstance.getReferrerIdentity());
    };
    sync();
    readyListeners.add(sync);

    const handleIdentityUpdate = (e: CustomEvent<ReferrerIdentity | undefined>) => {
      setReferrerIdentityState(e.detail);
    };

    if (typeof window !== "undefined") {
      window.addEventListener('roastnest-identity-updated', handleIdentityUpdate as EventListener);
    }

    return () => {
      readyListeners.delete(sync);
      if (typeof window !== "undefined") {
        window.removeEventListener('roastnest-identity-updated', handleIdentityUpdate as EventListener);
      }
    };
  }, []);

  // Track whether the deprecation warning has been shown already
  const deprecationShown = useRef(false);

  /**
   * @deprecated Use the `track.*` methods instead.
   * This function is kept for backward compatibility only.
   */
  const trackConversion = async (event: ConversionEvent) => {
    if (!apiInstance) {
      console.warn("Roastnest: ReferralAPI not initialized. Use RoastnestProvider in cloud mode, or render ReferralWidget.");
      return;
    }

    // Show deprecation warning once per component lifecycle
    if (!deprecationShown.current) {
      console.warn(
        "Roastnest: trackConversion() is deprecated. Use the type-safe track.* methods instead. " +
        "Example: track.signup(), track.purchase({ value: 49, currency: 'USD' })"
      );
      deprecationShown.current = true;
    }

    setIsTracking(true);
    try {
      await apiInstance.trackConversion(event);
    } finally {
      setIsTracking(false);
      setQueuedEvents(apiInstance.getQueuedEvents());
    }
  };

  /**
   * Type-safe tracker namespace.
   * Provides named methods for each known referral event, plus a
   * `custom()` escape hatch for arbitrary event names.
   */
  const track: ReferralTracker = useMemo(() => {
    if (!apiInstance) {
      // Return a no-op tracker that warns on every call — it will be
      // replaced once the API instance is available.
      const noop = async () => {
        console.warn("Roastnest: ReferralAPI not initialized. Use RoastnestProvider in cloud mode, or render ReferralWidget.");
      };
      return {
        signup: noop,
        purchase: noop,
        subscription: noop,
        trial_started: noop,
        referral_detected: noop,
        custom: noop as ReferralTracker["custom"],
      };
    }

    // Wrap each tracker method so we can sync `isTracking` and `queuedEvents`
    const raw = apiInstance.createTracker();
    const wrapMethod = (fn: (opts?: any) => Promise<void>) => {
      return async (opts?: any): Promise<void> => {
        setIsTracking(true);
        try {
          await fn(opts);
        } finally {
          setIsTracking(false);
          setQueuedEvents(apiInstance!.getQueuedEvents());
        }
      };
    };

    return {
      signup: wrapMethod(raw.signup),
      purchase: wrapMethod(raw.purchase),
      subscription: wrapMethod(raw.subscription),
      trial_started: wrapMethod(raw.trial_started),
      referral_detected: wrapMethod(raw.referral_detected),
      custom: async (event: string, opts?: any): Promise<void> => {
        setIsTracking(true);
        try {
          await raw.custom(event, opts);
        } finally {
          setIsTracking(false);
          setQueuedEvents(apiInstance!.getQueuedEvents());
        }
      },
    };
  }, [apiInstance]);

  const clearReferral = () => {
    if (apiInstance) {
      apiInstance.clear();
      setReferralData(null);
    }
  };

  const retryQueue = async () => {
    if (apiInstance) {
      await apiInstance.retryQueue();
      setQueuedEvents(apiInstance.getQueuedEvents());
    }
  };

  const setReferrerIdentity = (identity: ReferrerIdentity | undefined) => {
    currentIdentity = identity;
    apiInstance?.setReferrerIdentity(identity);
  };

  return {
    referralCode: referralData?.code || null,
    referralData,
    hasReferral: !!referralData,
    visitorId: apiInstance?.getVisitorId() || "",
    sessionId: apiInstance?.getSessionId() || "",
    projectId: apiInstance?.getProjectId() || "",
    isTracking,
    queuedEvents,
    /** @deprecated Use `track.*` methods instead. */
    trackConversion,
    /** Type-safe referral event tracking. */
    track,
    clearReferral,
    retryQueue,
    referrerIdentity,
    setReferrerIdentity,
    getConfig: () => apiInstance?.getConfig(),
  };
}
