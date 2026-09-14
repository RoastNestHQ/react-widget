import { useContext, useEffect } from "react";
import { RatingContext } from "../context";
import { RatingRequestOptions, RatingResult, RatingSubject } from "../types";

export interface UseRatingResult {
	/**
	 * Open the rating popup. Resolves with the saved rating, or `null` when the
	 * visitor dismissed it, already rated, or another popup took the slot.
	 */
	requestRating: (options: RatingRequestOptions) => Promise<RatingResult | null>;
	/** Close the open popup (resolves its request with `null`). */
	close: () => void;
	hasRated: (ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">) => boolean;
}

const noProvider: UseRatingResult = {
	requestRating: () => Promise.resolve(null),
	close: () => {},
	hasRated: () => false,
};

/**
 * Ask for a rating after an action:
 *
 * const { requestRating } = useRating();
 * await exportFile();
 * requestRating({ ratingKey: "export-result", subject: { type: "export", id: jobId }, variant: "emotion" });
 */
export function useRating(): UseRatingResult {
	const context = useContext(RatingContext);

	useEffect(() => {
		if (!context) console.error("Roastnest Rating SDK: useRating must be used within a <RatingProvider>.");
	}, [context]);

	if (!context) return noProvider;

	return {
		requestRating: context.requestRating,
		close: context.close,
		hasRated: context.hasRated,
	};
}
