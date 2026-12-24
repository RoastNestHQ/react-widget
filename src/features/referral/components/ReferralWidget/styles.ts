import React from "react";
import { WidgetTheme } from "../../../../shared/types";
import { DEFAULT_WIDGET_PROPS } from "./defaults";

/**
 * Black or white, whichever reads better on the given color. Only hex colors can
 * be judged here; anything else gets white, as every button had before.
 */
export function readableOn(color?: string): string {
  const hex = color?.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) return "#ffffff";
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  // White needs a contrast of at least 3:1 to stay legible on a button.
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 3 ? "#ffffff" : "#111111";
}

export function buildThemeVars(theme?: WidgetTheme): React.CSSProperties {
  const t = { ...DEFAULT_WIDGET_PROPS.theme, ...theme };

  return {
    "--rrn-ref-primary": t.primaryColor,
    "--rrn-ref-bg": t.backgroundColor,
    "--rrn-ref-text": t.textColor,
    "--rrn-ref-muted": t.mutedTextColor,
    "--rrn-ref-accent": t.accentColor,
    "--rrn-ref-border": t.borderColor,
    "--rrn-ref-code": t.codeBoxColor,
    "--rrn-ref-success": t.successColor,
    "--rrn-ref-radius": t.borderRadius,
    "--rrn-ref-font": t.fontFamily,
    // Add global feedback variables
    // --rrn-clr-600 is the feedback/trigger-button CSS's actual "primary"
    // slot (WidgetTriggerButton, ReferralButton, and FeedbackForm's submit
    // button all read it directly) - it must carry primaryColor, not
    // mutedTextColor, or theme changes never reach those buttons.
    "--rrn-on-primary": readableOn(t.primaryColor),
    "--rrn-clr-primary": t.primaryColor,
    "--rrn-clr-50": t.backgroundColor,
    "--rrn-clr-900": t.textColor,
    "--rrn-clr-600": t.primaryColor,
    "--rrn-clr-200": t.borderColor,
    "--rrn-clr-radius": t.borderRadius,
    "--rrn-clr-font": t.fontFamily,
  } as React.CSSProperties;
}
