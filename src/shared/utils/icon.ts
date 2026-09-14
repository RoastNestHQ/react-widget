import { ReactNode } from "react";

/**
 * Resolve one icon slot:
 * - `undefined` (not set) → the widget's built-in icon
 * - `null` / `false`      → no icon at all
 * - anything else         → the custom icon (an SVG component, <img>, an emoji string…)
 *
 * Custom SVGs that use `currentColor` pick up the widget's theme colors.
 */
export function pickIcon(custom: ReactNode | undefined, fallback: ReactNode): ReactNode {
	return custom === undefined ? fallback : custom;
}
