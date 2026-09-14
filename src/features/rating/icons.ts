import { RatingIcons } from "./types";

/** Later sets win per slot; `emotions` merges per value. */
export function mergeIcons(...sets: Array<RatingIcons | undefined>): RatingIcons {
	const merged: RatingIcons = {};
	for (const set of sets) {
		if (!set) continue;
		for (const [key, value] of Object.entries(set) as Array<[keyof RatingIcons, unknown]>) {
			if (value === undefined) continue;
			if (key === "emotions") {
				merged.emotions = { ...merged.emotions, ...(value as RatingIcons["emotions"]) };
			} else {
				(merged as Record<string, unknown>)[key] = value;
			}
		}
	}
	return merged;
}
