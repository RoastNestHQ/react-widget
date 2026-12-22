import React from "react";
import { WidgetTheme } from "../../shared/types";
import { buildThemeVars, readableOn } from "../referral/components/ReferralWidget/styles";

const VAR_BY_KEY: Record<keyof WidgetTheme, string> = {
	primaryColor: "--rrn-ref-primary",
	backgroundColor: "--rrn-ref-bg",
	textColor: "--rrn-ref-text",
	mutedTextColor: "--rrn-ref-muted",
	accentColor: "--rrn-ref-accent",
	borderColor: "--rrn-ref-border",
	codeBoxColor: "--rrn-ref-code",
	successColor: "--rrn-ref-success",
	borderRadius: "--rrn-ref-radius",
	fontFamily: "--rrn-ref-font",
};

/**
 * Inline ratings sit inside the host's own UI: only colors that were actually
 * configured are applied, everything else inherits from the page (so a dark
 * app doesn't get black text on its dark background).
 */
export function inlineThemeVars(theme?: WidgetTheme): React.CSSProperties {
	const vars: Record<string, string> = {};
	if (!theme) return vars;
	(Object.keys(VAR_BY_KEY) as Array<keyof WidgetTheme>).forEach((key) => {
		const value = theme[key];
		if (value) vars[VAR_BY_KEY[key]] = value;
	});
	if (theme.primaryColor) vars["--rrn-on-primary"] = readableOn(theme.primaryColor);
	return vars as React.CSSProperties;
}

/** Popups and trigger buttons float over the page and need a full palette. */
export function surfaceThemeVars(theme?: WidgetTheme): React.CSSProperties {
	return buildThemeVars(theme);
}
