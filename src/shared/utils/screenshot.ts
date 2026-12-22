import { CLASS_NAMES } from "../../utils/classNames";

// Widget UI never appears in a screenshot.
const IGNORED_CLASS_NAMES = [
	CLASS_NAMES.feedback.popover,
	CLASS_NAMES.feedback.triggerButton,
	CLASS_NAMES.feedback.overlay,
	CLASS_NAMES.global.avoidElement,
];

function ignore(el: Element) {
	return (
		el.hasAttribute("data-roastnest-ignore") ||
		// Sites that hid things from screenshots before 2.0 used this name.
		el.hasAttribute("data-html2canvas-ignore") ||
		IGNORED_CLASS_NAMES.some((cn) => el.classList.contains(cn))
	);
}

function toPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Screenshot failed"))), "image/png");
	});
}

// Loaded on first use, so it costs nothing until someone takes a screenshot.
const loadEngine = async () => (await import("./domToCanvas")).domToCanvas;

/** Screenshot of one element, on whatever is really behind it. */
export async function captureElementScreenshot(element: HTMLElement): Promise<Blob> {
	const domToCanvas = await loadEngine();
	const { left, top, width, height } = element.getBoundingClientRect();
	const area = { x: left + window.scrollX, y: top + window.scrollY, width, height };
	return toPngBlob(await domToCanvas({ area, ignore }));
}

/** Screenshot of the whole page, optionally with one element outlined in red. */
export async function captureFullPageScreenshot(options: { highlight?: HTMLElement } = {}): Promise<Blob> {
	const domToCanvas = await loadEngine();
	return toPngBlob(await domToCanvas({ ignore, highlight: options.highlight }));
}
