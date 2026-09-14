import { createContext } from "react";
import { WidgetTheme } from "../../shared/types";
import { RatingStorage } from "./core/RatingStorage";
import {
	RatingConfig,
	RatingIcons,
	RatingRequestOptions,
	RatingResult,
	RatingSubject,
	RatingTriggerSource,
	ResolvedRatingConfig,
} from "./types";

export interface RatingSubmitArgs {
	config: ResolvedRatingConfig;
	value: number;
	comment?: string;
	subject?: RatingSubject;
	trigger: RatingTriggerSource;
	clientRatingId: string;
}

/** Everything a rating needs to render and submit, with or without a provider. */
export interface RatingRuntime {
	/** False while cloud config is still loading. */
	ready: boolean;
	/** True when misconfigured (missing projectId / onSubmit). Ratings render nothing. */
	disabled: boolean;
	theme?: WidgetTheme;
	storage: RatingStorage;
	resolve: (ratingKey: string, overrides?: Partial<RatingConfig>) => ResolvedRatingConfig;
	submit: (args: RatingSubmitArgs) => Promise<RatingResult>;
}

export interface RatingContextValue extends RatingRuntime {
	requestRating: (options: RatingRequestOptions) => Promise<RatingResult | null>;
	close: () => void;
	hasRated: (ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">) => boolean;
	icons?: RatingIcons;
	/** Bumps after every saved rating, so triggers can re-check `hasRated`. */
	submissionCount: number;
}

export const RatingContext = createContext<RatingContextValue | undefined>(undefined);
