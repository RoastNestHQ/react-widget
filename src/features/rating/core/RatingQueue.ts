import { RatingRequestOptions, RatingResult } from "../types";
import { generateId } from "./RatingStorage";

export interface QueuedRatingRequest {
	id: string;
	options: RatingRequestOptions;
	resolve: (result: RatingResult | null) => void;
}

const MAX_PENDING = 3;

/**
 * One popup at a time. Requests made while one is open either wait their turn
 * ("queue", capped so a burst of actions can't stack up a string of popups)
 * or resolve to `null` straight away ("drop").
 */
export class RatingQueue {
	private active: QueuedRatingRequest | null = null;
	private pending: QueuedRatingRequest[] = [];
	private listeners = new Set<() => void>();

	constructor(private policy: "queue" | "drop" = "queue") {}

	setPolicy(policy: "queue" | "drop") {
		this.policy = policy;
	}

	getActive() {
		return this.active;
	}

	subscribe(listener: () => void) {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}

	private notify() {
		this.listeners.forEach((listener) => listener());
	}

	enqueue(options: RatingRequestOptions): Promise<RatingResult | null> {
		return new Promise((resolve) => {
			const request: QueuedRatingRequest = { id: generateId(), options, resolve };

			// The same thing is already on screen or waiting - don't ask twice.
			const sameAs = (r: QueuedRatingRequest | null) =>
				!!r &&
				r.options.ratingKey === options.ratingKey &&
				r.options.subject?.type === options.subject?.type &&
				r.options.subject?.id === options.subject?.id;

			if (sameAs(this.active) || this.pending.some(sameAs)) {
				resolve(null);
				return;
			}

			if (!this.active) {
				this.active = request;
				this.notify();
				return;
			}

			if (this.policy === "drop" || this.pending.length >= MAX_PENDING) {
				resolve(null);
				return;
			}

			this.pending.push(request);
		});
	}

	/** Settle the active request and move to the next one. */
	settle(id: string, result: RatingResult | null) {
		if (!this.active || this.active.id !== id) return;
		this.active.resolve(result);
		this.active = this.pending.shift() ?? null;
		this.notify();
	}

	/** Close everything, e.g. when the provider unmounts. */
	clear() {
		this.active?.resolve(null);
		this.pending.forEach((r) => r.resolve(null));
		this.active = null;
		this.pending = [];
		this.notify();
	}
}
