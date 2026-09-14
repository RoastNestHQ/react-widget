import { RatingRequestOptions, RatingResult, RatingSubject } from "./types";

interface RatingControllerImpl {
	request: (options: RatingRequestOptions) => Promise<RatingResult | null>;
	close: () => void;
	hasRated: (ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">) => boolean;
}

let impl: RatingControllerImpl | null = null;

function missingProvider() {
	console.error(
		"Roastnest Rating SDK: ratingController was used before a <RatingProvider> mounted.",
	);
}

/**
 * Ask for a rating from outside React: Redux thunks, API interceptors, plain
 * event handlers. Backed by whichever `<RatingProvider>` is mounted.
 *
 * @example
 * await api.exportReport();
 * ratingController.request({ ratingKey: "export-result", subject: { type: "export", id } });
 */
export const ratingController = {
	request(options: RatingRequestOptions): Promise<RatingResult | null> {
		if (!impl) {
			missingProvider();
			return Promise.resolve(null);
		}
		return impl.request(options);
	},

	close() {
		impl?.close();
	},

	hasRated(ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">): boolean {
		if (!impl) return false;
		return impl.hasRated(ratingKey, subject);
	},
};

/** @internal Called by RatingProvider. Returns the unregister function. */
export function registerRatingController(next: RatingControllerImpl) {
	if (impl) {
		console.warn(
			"Roastnest Rating SDK: more than one <RatingProvider> is mounted; ratingController uses the most recent one.",
		);
	}
	impl = next;
	return () => {
		if (impl === next) impl = null;
	};
}
