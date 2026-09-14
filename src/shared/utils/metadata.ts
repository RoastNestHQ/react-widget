import * as device from "react-device-detect";

/**
 * Device/page context attached to every submission. Shared by feedback and
 * ratings so both land in the dashboard with the same `device_info` shape.
 */
export function buildClientMetadata() {
	return {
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
			orientation: window.screen.orientation ? window.screen.orientation.type : "unknown",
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
	};
}

export type ClientMetadata = ReturnType<typeof buildClientMetadata>;
