import { RatingSubject } from "../types";

export interface StoredRating {
	ratingId?: string;
	value: number;
	comment?: string;
	submittedAt: string;
}

const PREFIX = "rrn_rated";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Remembers what this browser already rated so a subject is never asked
 * twice and an inline rating reloads showing the value it was given.
 *
 * Every access is wrapped: localStorage throws in private mode on some
 * browsers and doesn't exist during SSR. A failure just means "not rated".
 */
export class RatingStorage {
	constructor(private readonly namespace: string) {}

	private key(ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">) {
		const subjectPart = subject ? `${subject.type}:${subject.id}` : "_";
		return `${PREFIX}:${this.namespace}:${ratingKey}:${subjectPart}`;
	}

	get(ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">): StoredRating | null {
		if (typeof window === "undefined") return null;
		try {
			const raw = localStorage.getItem(this.key(ratingKey, subject));
			return raw ? (JSON.parse(raw) as StoredRating) : null;
		} catch {
			return null;
		}
	}

	save(ratingKey: string, subject: Pick<RatingSubject, "type" | "id"> | undefined, rating: StoredRating) {
		if (typeof window === "undefined") return;
		try {
			localStorage.setItem(this.key(ratingKey, subject), JSON.stringify(rating));
		} catch {
			// Storage full or blocked - the server still dedupes subject ratings.
		}
	}

	/**
	 * Subject ratings: rated once means rated forever.
	 * Subject-less ratings: rated until `cooldownDays` pass (forever if unset).
	 */
	hasRated(ratingKey: string, subject?: Pick<RatingSubject, "type" | "id">, cooldownDays?: number) {
		const stored = this.get(ratingKey, subject);
		if (!stored) return false;
		if (subject || !cooldownDays) return true;

		const age = Date.now() - new Date(stored.submittedAt).getTime();
		return age < cooldownDays * DAY_MS;
	}
}

export function generateId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	// RFC 4122 v4 fallback for older browsers - the server validates the format.
	return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
	});
}
