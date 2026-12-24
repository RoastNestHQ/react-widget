import { useState, useCallback } from "react";
import { ReferralWidgetProps } from "../components/ReferralWidget/types";
import { devLog } from "../../../shared/utils/devLog";

async function copyText(text: string) {
  // The clipboard API is missing on http:// pages and can be blocked by policy.
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {}
  const previous = document.activeElement as HTMLElement | null;
  const field = document.createElement("textarea");
  field.value = text;
  field.style.cssText = "position:fixed;top:0;opacity:0";
  // Inside the open popup, whose focus trap would otherwise take focus back.
  (previous?.closest('[role="dialog"]') ?? document.body).appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  previous?.focus();
  if (!copied) throw new Error("Copying is blocked by the browser");
}

/**
 * Widget state hook.
 */
export function useReferralWidget(props: ReferralWidgetProps & { projectId: string; referralCode: string; referralLink: string; }) {
  const [isOpen, setIsOpen] = useState(!!props.defaultOpen || !!props.visible);
  const [linkCopied, setLinkCopied] = useState(false);

  const open = useCallback(() => {
    setIsOpen(true);
    devLog("Action", "Referral widget opened");
    props.onOpen?.();
  }, [props.onOpen]);

  const close = useCallback(() => {
    setIsOpen(false);
    devLog("Action", "Referral widget closed");
    props.onClose?.();
  }, [props.onClose]);

  const copyLink = useCallback(async () => {
    try {
      await copyText(props.referralLink);
      setLinkCopied(true);
      devLog("Action", "Referral link copied", { referralLink: props.referralLink });
      props.onLinkCopied?.(props.referralLink, props.projectId!, props.referrerIdentity);
      setTimeout(() => setLinkCopied(false), props.copySuccessDuration || 2000);
    } catch (err) {
      console.error("Failed to copy link", err);
    }
  }, [props.referralLink, props.projectId, props.onLinkCopied, props.copySuccessDuration]);

  const share = useCallback(async () => {
    devLog("Action", "Referral share triggered", { referralLink: props.referralLink });
    props.onShare?.(props.projectId!, props.referrerIdentity);

    const text = props.shareMessage || `Join me on ${props.appName || 'this app'}!`;
    const shareData = {
      title: `${props.appName || 'App'} Referral`,
      text,
      url: props.referralLink
    };

    if (navigator.share && navigator.canShare?.(shareData) !== false) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        // Closing the share sheet is not a failure.
        if ((err as DOMException)?.name !== "AbortError") copyLink();
      }
    } else {
      // Fallback
      copyLink();
    }
  }, [props, copyLink]);

  return {
    isOpen: props.visible !== undefined ? props.visible : isOpen,
    linkCopied,
    open,
    close,
    copyLink,
    share
  };
}
