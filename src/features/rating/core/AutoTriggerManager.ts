import { RatingAutoTriggerRule } from "../types";

const SESSION_COUNT_KEY = "rrn_rating_sessions";
const SESSION_FLAG_KEY = "rrn_rating_session_started";
const FIRED_KEY_PREFIX = "rrn_rating_auto_fired";
const TICK_MS = 1000;

function safe<T>(fn: () => T, fallback: T): T {
	try {
		return fn();
	} catch {
		return fallback;
	}
}

/** "/dashboard/*" → matches "/dashboard/anything". Exact match otherwise. */
export function matchesPath(pattern: string, path: string) {
	const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
	return new RegExp(`^${escaped}$`).test(path);
}

/**
 * Watches the page and fires auto-trigger rules. Each rule fires at most once
 * per browser session; whether the visitor already rated is checked by the
 * caller (`shouldFire`) so cooldowns stay in one place.
 *
 * Paths are polled rather than hooked into a router, so it works the same in
 * Next.js, React Router, or a plain SPA.
 */
export class AutoTriggerManager {
	private timer: ReturnType<typeof setInterval> | null = null;
	private pending = new Set<ReturnType<typeof setTimeout>>();
	private currentPath = "";
	private pathSince = 0;
	private sessions = 0;

	constructor(
		private rules: RatingAutoTriggerRule[],
		private readonly fire: (rule: RatingAutoTriggerRule) => void,
		private readonly shouldFire: (rule: RatingAutoTriggerRule) => boolean,
	) {}

	start() {
		if (typeof window === "undefined" || this.timer || this.rules.length === 0) return;

		this.sessions = this.countSession();
		this.currentPath = window.location.pathname;
		this.pathSince = Date.now();

		this.timer = setInterval(() => this.tick(), TICK_MS);
		this.tick();
	}

	stop() {
		if (this.timer) clearInterval(this.timer);
		this.timer = null;
		this.pending.forEach(clearTimeout);
		this.pending.clear();
	}

	private countSession(): number {
		return safe(() => {
			let count = parseInt(localStorage.getItem(SESSION_COUNT_KEY) || "0", 10) || 0;
			if (!sessionStorage.getItem(SESSION_FLAG_KEY)) {
				count += 1;
				localStorage.setItem(SESSION_COUNT_KEY, String(count));
				sessionStorage.setItem(SESSION_FLAG_KEY, "1");
			}
			return count;
		}, 1);
	}

	private firedKey(rule: RatingAutoTriggerRule, index: number) {
		return `${FIRED_KEY_PREFIX}:${rule.ratingKey}:${index}`;
	}

	private tick() {
		const path = window.location.pathname;
		if (path !== this.currentPath) {
			this.currentPath = path;
			this.pathSince = Date.now();
		}

		const secondsOnPage = (Date.now() - this.pathSince) / 1000;

		this.rules.forEach((rule, index) => {
			const firedKey = this.firedKey(rule, index);
			if (safe(() => sessionStorage.getItem(firedKey), null)) return;

			if (rule.pages?.length && !rule.pages.some((p) => matchesPath(p, path))) return;
			if (rule.after?.sessions && this.sessions < rule.after.sessions) return;
			if (rule.after?.timeOnPageSec && secondsOnPage < rule.after.timeOnPageSec) return;
			if (!this.shouldFire(rule)) return;

			safe(() => sessionStorage.setItem(firedKey, "1"), undefined);

			if (rule.delayMs) {
				const t = setTimeout(() => {
					this.pending.delete(t);
					this.fire(rule);
				}, rule.delayMs);
				this.pending.add(t);
			} else {
				this.fire(rule);
			}
		});
	}
}
