import { CLASS_NAMES } from "../../utils/classNames";
import getBackgroundColor from "../../utils/getBackgroundColor";

const TARGET_ATTR = "data-screenshot-target";

// Widget UI never appears in a screenshot.
const IGNORED_CLASS_NAMES = [
	CLASS_NAMES.feedback.popover,
	CLASS_NAMES.feedback.triggerButton,
	CLASS_NAMES.feedback.overlay,
	CLASS_NAMES.global.avoidElement,
];

function isIgnored(el: Element) {
	return el.hasAttribute("data-html2canvas-ignore") || IGNORED_CLASS_NAMES.some((cn) => el.classList.contains(cn));
}

function toPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Screenshot failed"))), "image/png");
	});
}

async function loadHtml2Canvas() {
	return (await import("html2canvas-pro")).default;
}

/** Screenshot of one element, on its own resolved background. */
export async function captureElementScreenshot(element: HTMLElement): Promise<Blob> {
	const html2canvas = await loadHtml2Canvas();
	const canvas = await html2canvas(element, { backgroundColor: getBackgroundColor(element) });
	return toPngBlob(canvas);
}

/**
 * Screenshot of the whole page. With `highlight`, that element gets a red
 * dashed outline in the picture (only in the clone - the live page is untouched).
 */
export async function captureFullPageScreenshot(options: { highlight?: HTMLElement } = {}): Promise<Blob> {
	const html2canvas = await loadHtml2Canvas();
	const { highlight } = options;

	if (highlight) highlight.setAttribute(TARGET_ATTR, "true");

	try {
		const canvas = await html2canvas(document.body, {
			useCORS: true,
			foreignObjectRendering: true,
			ignoreElements: isIgnored,
			onclone: (clonedDocument) => {
				if (!highlight) return;
				const clonedElement = clonedDocument.querySelector(`[${TARGET_ATTR}="true"]`) as HTMLElement | null;
				if (clonedElement) {
					clonedElement.style.outline = "4px dashed red";
					clonedElement.style.outlineOffset = "2px";
				}
			},
		});
		return await toPngBlob(canvas);
	} finally {
		if (highlight) highlight.removeAttribute(TARGET_ATTR);
	}
}
