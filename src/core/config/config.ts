let origin = "";

/** "https://feedback.example.com/SITECODE" → its server and site code. */
export function parseSite(site: string) {
	const match = site.trim().match(/^(https?:\/\/.+)\/([^/?#]+)\/?$/i);
	if (!match) {
		console.error(`Roastnest: site="${site}" is not valid. Copy it from your site's Instructions page, e.g. "https://feedback.example.com/SITECODE".`);
		return { apiUrl: undefined, projectId: undefined };
	}
	return { apiUrl: match[1], projectId: match[2] };
}

/** Called by RoastnestProvider, before any widget below it renders. */
export function setApiUrl(url: string | undefined) {
	origin = (url ?? "").trim().replace(/\/+$/, "");
}

/** Base of the widget API. There is no default: data only goes where you point it. */
export function getWidgetApi() {
	if (!origin) {
		throw new Error('Roastnest: set site on <RoastnestProvider>, e.g. site="https://feedback.example.com/SITECODE"');
	}
	return `${origin}/api/widget`;
}
