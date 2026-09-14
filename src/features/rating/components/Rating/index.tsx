import React, { useContext } from "react";
import RoastnestErrorBoundary from "../../../../shared/components/ErrorBoundary";
import { inlineThemeVars } from "../../themeVars";
import { RatingContext } from "../../context";
import { mergeIcons } from "../../icons";
import { useRatingState } from "../../hooks/useRatingState";
import { RatingProps } from "../../types";
import { RatingCard } from "../RatingCard";

function RatingInner(props: RatingProps) {
	const { ratingKey, subject, layout = "full", size = "md", className, style, icons, onChange, onSubmitted, ...overrides } =
		props;

	const context = useContext(RatingContext);
	const state = useRatingState({ ratingKey, subject, overrides, layout, onChange, onSubmitted, trigger: "inline" });

	// Nothing until cloud config arrives, so a rating never flashes as the
	// wrong variant.
	if (state.runtime.disabled || state.status === "loading") return null;

	return (
		<RatingCard
			state={state}
			layout={layout}
			size={size}
			className={className}
			style={{ ...inlineThemeVars(state.runtime.theme), ...style }}
			icons={mergeIcons(context?.icons, icons)}
		/>
	);
}

/**
 * An inline rating, e.g. under an AI response:
 *
 * <Rating ratingKey="ai-response" subject={{ type: "ai_response", id: msg.id }} variant="thumbs" layout="compact" />
 */
export const Rating: React.FC<RatingProps> = (props) => (
	<RoastnestErrorBoundary>
		<RatingInner {...props} />
	</RoastnestErrorBoundary>
);

export default Rating;
