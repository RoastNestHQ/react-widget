import { ScreenshotBlobs, ScreenshotType, User } from "../types";
import * as device from "react-device-detect";
import PersonManager from "../../core/PersonManager";
import config from "../../core/config/config";
import { devLog } from "./devLog";

const widgetAPI = config.widgetAPI;

// Shared across every ApiInstance (FeedbackWidget and ReferralWidget each
// create their own), keyed by siteId, so that if both widgets are mounted
// together they trigger exactly one /v1/config request instead of two -
// the second caller just awaits the same in-flight/resolved promise.
const configRequestCache = new Map<string, Promise<unknown>>();

interface FeedbackToDBProps {
	user?: User; // Optional user data for tracking or rewards
	message: string; // Message to be sent
	screenshots: Array<{
		// Array of screenshots
		type: ScreenshotType;
		key: string; // Key of the screenshot in S3
	}>;
}

interface SendFeedbackProps {
	message: string; // Message to be sent
	user?: User; // Optional user data for tracking or rewards
	screenshotBlobs: ScreenshotBlobs; // Array of screenshot blobs
}

class ApiInstance {
	private siteId: string;

	constructor({ siteId }: { siteId: string }) {
		if (!siteId) throw new Error("siteId is required");
		this.siteId = siteId;
	}

	private async retry<T>(
		fn: (attempt: number, retries: number) => Promise<T>, // Function to retry
		retries: number = 3, // Number of retries
		delayMs: number = 3000 // 3 seconds
	): Promise<T> {
		let attempt = 0;
		while (attempt < retries) {
			try {
				return await fn(attempt, retries);
			} catch (error) {
				attempt++;
				// Deterministic failures opt out - see uploadScreenshot.
				if ((error as { noRetry?: boolean })?.noRetry) throw error;
				if (attempt >= retries) throw error;
				await new Promise((resolve) => setTimeout(resolve, delayMs));
			}
		}
		throw new Error("Unexpected error in retry function");
	}

	/**
	 * Uploads the screenshot through the API rather than PUTting it straight
	 * to a presigned S3 URL. The bytes cost an extra hop, but s3.amazonaws.com
	 * is a second origin the embedding site would have to allow in its CSP
	 * `connect-src` - and nothing in the install snippet tells them it exists,
	 * since it only appears inside a signed URL at runtime. Sites with a
	 * strict CSP silently failed every upload. `widgetAPI`'s origin is one
	 * they must already allow for the widget to work at all.
	 */
	private async uploadScreenshot(type: ScreenshotType, imageBlob: Blob) {
		return this.retry(async () => {
			const response = await fetch(
				`${widgetAPI}/v1/upload-screenshot?type=${encodeURIComponent(type)}`,
				{
					method: "POST",
					headers: {
						"X-Site-Code": this.siteId,
						"Content-Type": "image/png",
					},
					body: imageBlob,
				}
			);

			// 4xx is a deterministic rejection (bad site code, oversized or
			// malformed image) - retrying just makes the user wait 3s per
			// attempt for the same answer. Only 5xx and network faults are
			// worth another try.
			if (!response.ok) {
				const error = new Error(`Screenshot upload failed (${response.status})`);
				if (response.status >= 400 && response.status < 500) {
					(error as Error & { noRetry?: boolean }).noRetry = true;
				}
				throw error;
			}

			const parsedResponse = await response.json();
			devLog("API", "POST /v1/upload-screenshot response", parsedResponse);
			return { imageKey: parsedResponse.key as string };
		});
	}

	private async submitFeedbackToDB(props: FeedbackToDBProps) {
		return this.retry(async (_attempt, _retries) => {
			const { message, screenshots, user } = props;

			let userData = undefined;

			const personManager = new PersonManager();
			const person = personManager.getDetails();

			if (person?.id && person.hasEmail) {
				userData = person;
			} else if (person?.id && !person.hasEmail && user?.email) {
				userData = user;
			} else if (!person?.id && user?.email) {
				userData = user;
			}

			const response = await fetch(widgetAPI + "/v2/submit-feedback", {
				method: "POST",
				headers: {
					"X-Site-Code": this.siteId,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					message,
					screenshots,
					isLastAttempt: _attempt + 1 === _retries,
					user: userData,
					metadata: {
						device: {
							type: device.deviceType,
							userAgent: device.getUA,
						},
						page: {
							title: document.title,
							url: window.location.href,
						},
						screen: {
							width: window.innerWidth,
							height: window.innerHeight,
							DPR: window.devicePixelRatio,
							orientation: window.screen.orientation
								? window.screen.orientation.type
								: "unknown",
						},
						engine: {
							name: device.engineName,
							version: device.engineVersion,
						},
						browser: {
							name: device.browserName,
							majorVersion: device.browserVersion,
							fullVersion: device.fullBrowserVersion,
						},
						mobile: {
							model: device.mobileModel,
							vendor: device.mobileVendor,
						},
						os: {
							name: device.osName,
							version: device.osVersion,
						},
					},
				}),
			});

			if (!response.ok) throw new Error("Error submitting feedback to DB");

			const responseData = await response.json();
			devLog("API", "POST /v2/submit-feedback response", responseData);

			// If person data is returned, save it to local storage
			personManager.setDetails(responseData.person);

			return responseData;
		});
	}

	async sendFeedback({ message, user, screenshotBlobs }: SendFeedbackProps) {
		try {
			if (!message || !screenshotBlobs || screenshotBlobs.length === 0) {
				throw new Error("Message and screenshot blobs are required");
			}

			const pending = screenshotBlobs.filter((s) => s.blob && s.type);

			// Validate everything before uploading anything. Doing this inside
			// the upload loop meant a bad second screenshot threw only after the
			// first had already been stored, orphaning it in the bucket.
			for (const screenshot of pending) {
				if (!(screenshot.blob instanceof Blob)) throw new Error("Invalid screenshot blob");
				if (screenshot.blob.size === 0) throw new Error("Screenshot blob is empty");
			}

			// Uploads run concurrently - they are independent, and a sequential
			// await made each screenshot wait out the previous one's full round
			// trip. Promise.all preserves order, so `screenshots` still matches
			// the order the widget captured them in.
			const screenshots = await Promise.all(
				pending.map(async (screenshot) => {
					// Upload through the API, which forwards to S3 server-side
					const { imageKey } = await this.uploadScreenshot(screenshot.type, screenshot.blob);
					return { type: screenshot.type, key: imageKey };
				})
			);

			// Submit the feedback to the database
			const response = await this.submitFeedbackToDB({ message, user, screenshots });

			devLog("Action", "Feedback submitted successfully", { trackingUrl: response.trackingUrl });
			return {
				trackingUrl: response.trackingUrl,
				message: "Feedback sent successfully!",
				success: true,
			};
		} catch (error) {
			devLog("Action", "Feedback submission failed", error);
			return {
				message: "Failed to send feedback, try again!",
				success: false,
			};
		}
	}

	/**
	 * One call for feedback + referral customization + theme. Deduped across
	 * every ApiInstance sharing the same siteId - if FeedbackWidget and
	 * ReferralWidget are both mounted, only the first caller actually hits
	 * the network; the second reuses that same request.
	 */
	async getConfig(): Promise<{ feedback?: unknown; referral?: unknown; theme?: unknown }> {
		const cached = configRequestCache.get(this.siteId);
		if (cached) return cached as Promise<{ feedback?: unknown; referral?: unknown; theme?: unknown }>;

		const request = this.retry(async () => {
			const response = await fetch(`${widgetAPI}/v1/config`, {
				method: "POST",
				headers: {
					"X-Site-Code": this.siteId,
				},
			});

			if (!response.ok) throw new Error("Error getting widget config");

			const data = await response.json();
			devLog("API", "POST /v1/config response", data);
			return data;
		});

		configRequestCache.set(this.siteId, request);
		// A failed request must not poison the cache forever - the next
		// caller (or a retry) should get a fresh attempt, not a replayed
		// rejection.
		request.catch(() => configRequestCache.delete(this.siteId));

		return request as Promise<{ feedback?: unknown; referral?: unknown; theme?: unknown }>;
	}

	/**
	 * Identity-verified: returns only the personalized referral code/link.
	 * Customization lives in `getConfig()` instead.
	 */
	async getReferralLink(payload: { visitorId: string; identity?: any; identityHash?: string }) {
		return this.retry(async () => {
			const response = await fetch(`${widgetAPI}/v1/referrals/link`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"X-Site-Code": this.siteId,
				},
				body: JSON.stringify(payload)
			});

			if (!response.ok) throw new Error("Error getting referral link");

			const data = await response.json();
			devLog("API", "POST /v1/referrals/link response", data);
			return data;
		});
	}

	async postReferralEvent(payload: any) {
		return this.retry(async () => {
			const response = await fetch(`${widgetAPI}/v1/referrals/events`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"X-Site-Code": this.siteId,
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) throw new Error(`Error posting referral event: ${response.statusText}`);

			// Some webhook responses might be empty
			const text = await response.text();
			const data = text ? JSON.parse(text) : { success: true };
			devLog("API", "POST /v1/referrals/events response", data);
			return data;
		});
	}
}

export default ApiInstance;
