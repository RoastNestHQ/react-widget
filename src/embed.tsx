// The one-line install, for any website and without npm or React:
//
//   <script src="https://feedback.example.com/widget.js" data-site="SITECODE" defer></script>
//
// The RoastNest server that serves this file is the one the widgets talk to.
/// <reference path="./react-dom.d.ts" />
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
	FeedbackModal,
	FeedbackWidget,
	ReferralWidget,
	RoastnestProvider,
	feedbackController,
	feedbackModalController,
	referralController,
	useReferral,
	useRoastnest,
} from "./index";

// Only available while the script first runs.
const script = document.currentScript as HTMLScriptElement | null;

function Api() {
	const { setUser } = useRoastnest();
	const { track, hasReferral, projectId } = useReferral();

	useEffect(() => {
		if (!projectId) return; // not ready yet
		const first = !("RoastNest" in window);
		(window as unknown as { RoastNest: object }).RoastNest = {
			setUser,
			track,
			hasReferral,
			feedback: feedbackController,
			feedbackModal: feedbackModalController,
			referral: referralController,
		};
		if (first) window.dispatchEvent(new Event("roastnest:ready"));
	});
	return null;
}

function start() {
	const site = script?.dataset.site;
	if (!script || !site) {
		console.error('RoastNest: add data-site="YOUR_SITE_CODE" to the script tag.');
		return;
	}
	const widgets = (script.dataset.widgets ?? "feedback").split(/[\s,]+/);
	const root = document.body.appendChild(document.createElement("div"));

	createRoot(root).render(
		<RoastnestProvider apiUrl={new URL(".", script.src).href} projectId={site}>
			<Api />
			{widgets.includes("feedback") && <FeedbackWidget />}
			{widgets.includes("modal") && <FeedbackModal />}
			{widgets.includes("referral") && <ReferralWidget />}
		</RoastnestProvider>,
	);
}

if (document.body) start();
else document.addEventListener("DOMContentLoaded", start);
