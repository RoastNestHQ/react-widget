/**
 * Turns part of the live page into a canvas, without dependencies.
 *
 * The page is copied with its computed styles, images and fonts inlined, placed
 * in an SVG <foreignObject>, and drawn. The browser does the rendering, so any
 * CSS it supports comes out right - nothing is re-implemented here.
 *
 * It always copies from the page root and crops, so an element is pictured on
 * whatever is really behind it (gradients and images included).
 *
 * Known limits: cross-origin images without CORS headers and iframes become
 * grey boxes, and fonts created in JS (`new FontFace`) fall back.
 */

export interface DomToCanvasOptions {
	/** Page area to capture, in page (not viewport) coordinates. Default: everything. */
	area?: { x: number; y: number; width: number; height: number };
	/** Elements to leave out. */
	ignore?: (element: Element) => boolean;
	/** Outline this element in the picture. The live page is not touched. */
	highlight?: Element;
}

const XHTML = "http://www.w3.org/1999/xhtml";
const SVG = "http://www.w3.org/2000/svg";
// Safari refuses canvases above 16.7M pixels.
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 16_000;
const FETCH_TIMEOUT_MS = 8000;

const SKIPPED_TAGS = new Set(["script", "style", "link", "meta", "title", "head", "noscript", "template", "source", "track", "param"]);
// Everything visual is copied as computed style, so only attributes that carry
// content are kept. Ids, classes, hrefs and handlers never leave the page.
const KEPT_ATTRIBUTES = new Set("type placeholder open colspan rowspan span start reversed multiple size rows cols dir lang min max low high optimum label wrap".split(" "));
const INHERITED = /^(color|cursor|direction|font|letter|line|list|quotes|tab|text|visibility|white|word|overflow-wrap|hyphen|-webkit-(text|font|locale)|fill|stroke|marker|paint|clip-rule|dominant|border-(collapse|spacing)|-webkit-border|caption|empty|caret|accent|image-rendering|writing|unicode|shape-rendering)/;
// Logical duplicates of physical properties, and things that must not run in a still.
const SKIPPED_PROPERTIES = /(^|-)(inline|block)(-|$)|^(animation|transition|d$|cursor|will-change|content-visibility|view-transition|scroll|-webkit-user|user-select)/;
const LINES = ["border-top", "border-right", "border-bottom", "border-left", "outline", "column-rule"];
const TRANSPARENT = /^(transparent|rgba\(\d+, \d+, \d+, 0\))$/;
const GREY = "#e4e4e7";

type StyleMap = Map<string, string>;

function toDataUrl(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
}

async function request(url: string): Promise<Response | null> {
	// "reload" as a second try: an image first loaded without CORS can sit in the
	// HTTP cache without the header that would let us read it.
	for (const cache of ["default", "reload"] as const) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
		try {
			const response = await fetch(url, { cache, signal: controller.signal });
			if (response.ok) return response;
		} catch {
			// Try again, then give up on this file only.
		} finally {
			clearTimeout(timer);
		}
	}
	return null;
}

const XML_INVALID = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g;
const cleanText = (text: string) => text.replace(XML_INVALID, "$1");

class PageCopy {
	// An inert document: nothing loads in it and custom elements don't start.
	private doc = document.implementation.createHTMLDocument("");
	private defaults = new Map<string, StyleMap>();
	private defaultsHost = document.createElement("div");
	private defaultsRoot: HTMLElement;
	private files = new Map<string, Promise<string | null>>();
	private classes = new Map<string, string>();
	private rules: string[] = [];
	private families = new Set<string>();
	private properties?: { name: string; inherited: boolean }[];
	private inheritedValues = new WeakMap<CSSStyleDeclaration, StyleMap>();
	private pending: Promise<unknown>[] = [];
	private backgroundSource = this.findPageBackground();
	private area: { left: number; top: number; right: number; bottom: number };

	constructor(private options: DomToCanvasOptions, area: { x: number; y: number; width: number; height: number }) {
		this.area = {
			left: area.x - window.scrollX,
			top: area.y - window.scrollY,
			right: area.x - window.scrollX + area.width,
			bottom: area.y - window.scrollY + area.height,
		};
		// Browser default styles are read inside a shadow root, out of reach of
		// the page's CSS.
		this.defaultsHost.style.cssText = "all:initial;display:none";
		this.defaultsRoot = document.createElement("div");
		this.defaultsHost.attachShadow({ mode: "open" }).appendChild(this.defaultsRoot);
		document.documentElement.appendChild(this.defaultsHost);
	}

	async build(page: { width: number; height: number }) {
		const html = document.documentElement;
		let copy: Node | null;
		try {
			copy = this.copyElement(html, null, null);
		} finally {
			this.defaultsHost.remove();
		}
		const background = this.copyPageBackground(page);
		const fonts = this.fontRules();
		await Promise.all(this.pending);

		const wrapper = this.doc.createElementNS(XHTML, "div") as HTMLElement;
		const style = this.doc.createElementNS(XHTML, "style");
		style.textContent = (await fonts) + this.rules.join("\n");
		const scheme = getComputedStyle(html).colorScheme;
		wrapper.setAttribute("style", `position:relative;width:100%;height:100%;color-scheme:${scheme};background-color:Canvas;isolation:isolate`);
		wrapper.appendChild(style);
		if (background) wrapper.appendChild(background);
		if (copy) wrapper.appendChild(copy);
		return wrapper;
	}

	/** CSS paints the root's background - or else the body's - over the whole page. */
	private findPageBackground() {
		return [document.documentElement, document.body].find((element) => {
			const style = getComputedStyle(element);
			return style.backgroundImage !== "none" || !TRANSPARENT.test(style.backgroundColor);
		});
	}

	/**
	 * A layer over the whole page carrying that background. The image is sized to
	 * the root element (or the window, if fixed) and repeats past it, so the
	 * content box takes that size and padding covers the rest of the page.
	 */
	private copyPageBackground(page: { width: number; height: number }) {
		if (!this.backgroundSource) return null;
		const computed = getComputedStyle(this.backgroundSource);
		const isFixed = computed.backgroundAttachment === "fixed";
		const root = document.documentElement;
		const box = isFixed
			? { left: 0, top: 0, width: root.clientWidth, height: root.clientHeight }
			: root.getBoundingClientRect();
		const left = Math.max(0, box.left + window.scrollX);
		const top = Math.max(0, box.top + window.scrollY);
		const right = Math.max(0, page.width - left - box.width);
		const bottom = Math.max(0, page.height - top - box.height);

		const style: StyleMap = new Map([
			["position", "absolute"],
			// Below even the page's negative z-indexes
			["z-index", "-2147483647"],
			["left", "0"],
			["top", "0"],
			["box-sizing", "content-box"],
			["width", `${box.width}px`],
			["height", `${box.height}px`],
			["padding", `${top}px ${right}px ${bottom}px ${left}px`],
			["background-clip", "border-box"],
			["background-origin", "content-box"],
		]);
		for (const name of ["color", "image", "size", "position-x", "position-y", "repeat", "blend-mode"]) {
			style.set(`background-${name}`, computed.getPropertyValue(`background-${name}`) || "initial");
		}
		const layer = this.doc.createElementNS(XHTML, "div");
		layer.setAttribute("class", this.classFor(style));
		return layer;
	}

	private file(url: string) {
		if (url.startsWith("data:")) return Promise.resolve<string | null>(url);
		let file = this.files.get(url);
		if (!file) {
			file = request(url)
				.then((response) => response && response.blob())
				.then((blob) => blob && toDataUrl(blob))
				.catch(() => null);
			this.files.set(url, file);
		}
		return file;
	}

	private async inlineUrls(css: string, base = document.baseURI) {
		const urls = [...css.matchAll(/url\((?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)"']*))\)/g)];
		let result = "";
		let index = 0;
		for (const match of urls) {
			result += css.slice(index, match.index);
			index = match.index! + match[0].length;
			const raw = (match[1] ?? match[2] ?? match[3] ?? "").replace(/\\(.)/g, "$1");
			let url = raw;
			try {
				url = new URL(raw, base).href;
			} catch {
				// Leave it as written.
			}
			const [page, hash] = url.split("#");
			// A reference to an SVG filter, mask or gradient on this page.
			if (raw.startsWith("#") || (hash && page === location.href.split("#")[0])) result += `url("#${hash ?? raw.slice(1)}")`;
			else result += `url("${(await this.file(url)) ?? "data:,"}")`;
		}
		return result + css.slice(index);
	}

	private defaultStyle(element: Element, tag: string): StyleMap {
		const key = `${element.namespaceURI}|${tag}`;
		let style = this.defaults.get(key);
		if (!style) {
			// A dash means a custom element: reading a plain one avoids starting it.
			const probe = document.createElementNS(element.namespaceURI, tag.includes("-") ? "span" : tag);
			this.defaultsRoot.appendChild(probe);
			style = new Map();
			const computed = getComputedStyle(probe);
			for (let i = 0; i < computed.length; i++) style.set(computed[i], computed.getPropertyValue(computed[i]));
			// Some defaults follow the text around them (a paragraph's margin is 1em, a
			// border takes the text color). They are not a fixed value to compare with,
			// so forget them: those properties are then always copied.
			this.defaultsRoot.style.cssText = "font-size:23px;color:#123456";
			for (const [name, value] of Array.from(style)) {
				if (computed.getPropertyValue(name) !== value) style.delete(name);
			}
			this.defaultsRoot.style.cssText = "";
			probe.remove();
			this.defaults.set(key, style);
		}
		return style;
	}

	/**
	 * Computed styles that differ from what the copy would get on its own.
	 * Reading them is nearly all of the capture time, so each is read once and
	 * the inherited ones are remembered for the children.
	 */
	private readStyle(computed: CSSStyleDeclaration, defaults: StyleMap, parent: CSSStyleDeclaration | null) {
		this.properties ??= Array.from(computed)
			.filter((name) => !SKIPPED_PROPERTIES.test(name))
			.map((name) => ({ name, inherited: INHERITED.test(name) }));
		const parentValues = parent && this.inheritedValues.get(parent);
		const inheritedValues: StyleMap = new Map();
		const style: StyleMap = new Map();
		for (const { name, inherited } of this.properties) {
			const value = computed.getPropertyValue(name);
			if (inherited) inheritedValues.set(name, value);
			if (value !== defaults.get(name) || (inherited && value !== parentValues?.get(name))) style.set(name, value);
		}
		this.inheritedValues.set(computed, inheritedValues);
		// `border: 0 solid` (every element under Tailwind) has the same width as no
		// border at all, but "solid" on its own would be drawn 3px wide.
		for (const line of LINES) {
			if (style.has(`${line}-style`)) style.set(`${line}-width`, computed.getPropertyValue(`${line}-width`));
		}
		if (style.get("transform") === undefined) style.delete("transform-origin");
		if (style.get("perspective") === undefined) style.delete("perspective-origin");
		return style;
	}

	/** Elements that look the same share a class, which keeps the SVG small. */
	private classFor(style: StyleMap) {
		let css = "";
		style.forEach((value, name) => (css += `${name}:${value};`));
		let name = this.classes.get(css);
		if (!name) {
			name = `r${this.classes.size}`;
			this.classes.set(css, name);
			this.addRule(`.${name}`, css);
		}
		return name;
	}

	private addRule(selector: string, css: string) {
		const index = this.rules.push("") - 1;
		if (css.includes("url(")) this.pending.push(this.inlineUrls(css).then((done) => (this.rules[index] = `${selector}{${done}}`)));
		else this.rules[index] = `${selector}{${css}}`;
	}

	private noteFonts(computed: CSSStyleDeclaration) {
		computed.fontFamily.split(",").forEach((family) => this.families.add(normalizeFamily(family)));
	}

	private copyElement(
		element: Element,
		parentStyle: CSSStyleDeclaration | null,
		scroll: { x: number; y: number } | null,
		insideSvg = false,
	): Element | null {
		const tag = element.localName;
		if (SKIPPED_TAGS.has(tag) || element === this.defaultsHost) return null;

		const computed = getComputedStyle(element);
		const isSvg = element.namespaceURI === SVG;
		// Hidden SVGs still hold the symbols and gradients other icons point to.
		const isSprite = tag === "svg" && computed.display === "none" && !!element.querySelector("[id]");
		if (computed.display === "none" && !insideSvg && !isSprite) return null;

		const ignored = this.options.ignore?.(element) ?? false;
		if (ignored && /fixed|absolute/.test(computed.position)) return null;

		const isRoot = element === document.documentElement || element === document.body;
		const replacement = isSvg ? null : this.replacement(element);
		const outputTag = isRoot ? "div" : replacement ? "img" : tag;
		const copy = this.doc.createElementNS(element.namespaceURI, outputTag);

		const style = this.readStyle(computed, this.defaultStyle(element, outputTag), parentStyle);
		if (isSprite) {
			// display:none would also disable gradients and filters inside it.
			style.set("display", "block").set("position", "absolute").set("width", "0px").set("height", "0px").set("overflow", "hidden");
		}
		if (!isSvg) this.freezePosition(element, computed, style, scroll, isRoot);
		if (ignored) style.set("visibility", "hidden");
		if (element === this.backgroundSource) style.set("background-color", "transparent").set("background-image", "none");
		if (element === document.documentElement) {
			// Paint above the background layer, and like a real root, don't let
			// the first heading's margin push the page down.
			if (computed.position === "static") style.set("position", "relative");
			if (computed.display === "block") style.set("display", "flow-root");
		}
		if (element === this.options.highlight) {
			style.set("outline", "4px dashed red").set("outline-offset", "2px");
		}
		copy.setAttribute("class", this.classFor(style));
		this.noteFonts(computed);

		if (isSvg) {
			for (const attribute of Array.from(element.attributes)) {
				if (/^(class|style|on.*)$/i.test(attribute.name)) continue;
				copy.setAttributeNS(attribute.namespaceURI, attribute.name, cleanText(attribute.value));
			}
			if (tag === "image") {
				const href = element.getAttribute("href") ?? element.getAttribute("xlink:href");
				if (href) this.pending.push(this.file(new URL(href, document.baseURI).href).then((data) => copy.setAttribute("href", data ?? "data:,")));
			}
		} else {
			this.copyAttributes(element, copy);
		}

		if (replacement) {
			this.pending.push(
				replacement.then((data) => {
					if (data) copy.setAttribute("src", data);
					else copy.setAttribute("style", `background-color:${GREY}`);
				}),
			);
			return copy;
		}

		if (ignored || this.isOutside(element, computed)) return copy;

		if (!isSvg) this.copyPseudoElements(element, computed, copy);
		if (element instanceof HTMLTextAreaElement) {
			copy.textContent = cleanText(element.value);
			return copy;
		}

		const childScroll = !isRoot && !isSvg && (element.scrollTop || element.scrollLeft) ? { x: element.scrollLeft, y: element.scrollTop } : null;
		let children: ArrayLike<Node> = (element.shadowRoot ?? element).childNodes;
		if (element instanceof HTMLSlotElement && element.assignedNodes().length) children = element.assignedNodes({ flatten: true });
		for (const child of Array.from(children)) {
			if (child.nodeType === Node.TEXT_NODE) copy.appendChild(this.doc.createTextNode(cleanText(child.nodeValue ?? "")));
			else if (child.nodeType === Node.ELEMENT_NODE) {
				const childCopy = this.copyElement(child as Element, computed, childScroll, insideSvg || (isSvg && tag !== "foreignObject"));
				if (childCopy) copy.appendChild(childCopy);
			}
		}
		return copy;
	}

	/** Boxes outside the captured area keep their size but not their content. */
	private isOutside(element: Element, computed: CSSStyleDeclaration) {
		if (!/^(block|flex|grid|flow-root)$/.test(computed.display) || computed.height === "auto") return false;
		const box = element.getBoundingClientRect();
		const { left, top, right, bottom } = this.area;
		if (box.bottom >= top && box.top <= bottom && box.right >= left && box.left <= right) return false;
		// Something inside may still reach into view.
		return computed.overflow !== "visible" || (element.scrollHeight <= element.clientHeight + 1 && !element.querySelector("svg [id]") && !this.hasEscapingChild(element));
	}

	private hasEscapingChild(element: Element) {
		return Array.from(element.querySelectorAll("*")).some((child) => /fixed|absolute/.test(getComputedStyle(child).position));
	}

	/** The copy isn't scrolled, so anything that depends on scrolling is pinned where it is now. */
	private freezePosition(element: Element, computed: CSSStyleDeclaration, style: StyleMap, scroll: { x: number; y: number } | null, isRoot: boolean) {
		let x = 0;
		let y = 0;
		if (scroll && computed.position !== "fixed") {
			x -= scroll.x;
			y -= scroll.y;
		}
		if (computed.position === "fixed" && (element as HTMLElement).offsetParent === null) {
			x += window.scrollX;
			y += window.scrollY;
		}
		if (computed.position === "sticky") {
			const offset = stickyOffset(element as HTMLElement);
			style.set("position", "relative").set("left", `${offset.x}px`).set("top", `${offset.y}px`).set("right", "auto").set("bottom", "auto");
		}
		if (x || y) {
			const [tx = "0px", ty = "0px"] = computed.translate && computed.translate !== "none" ? computed.translate.split(" ") : [];
			style.set("translate", `calc(${tx} + ${x}px) calc(${ty} + ${y}px)`);
		}

		if (isRoot) style.set("overflow-x", "visible").set("overflow-y", "visible");
		else {
			// No scrollbars in the picture.
			for (const axis of ["overflow-x", "overflow-y"]) {
				if (/auto|scroll/.test(computed.getPropertyValue(axis))) style.set(axis, "hidden");
			}
		}
		if (matches(element, ":modal") || matches(element, ":popover-open")) style.set("z-index", "2147483647");
	}

	private copyAttributes(element: Element, copy: Element) {
		for (const attribute of Array.from(element.attributes)) {
			if (KEPT_ATTRIBUTES.has(attribute.name)) copy.setAttribute(attribute.name, cleanText(attribute.value));
		}
		if (element instanceof HTMLInputElement) {
			if (element.type !== "file") copy.setAttribute("value", isSecret(element) ? "•".repeat(element.value.length) : cleanText(element.value));
			if (element.checked) copy.setAttribute("checked", "");
		} else if (element instanceof HTMLOptionElement && element.selected) {
			copy.setAttribute("selected", "");
		} else if (element instanceof HTMLProgressElement || element instanceof HTMLMeterElement) {
			if (element.hasAttribute("value")) copy.setAttribute("value", String(element.value));
		} else if (element instanceof HTMLLIElement && element.hasAttribute("value")) {
			copy.setAttribute("value", String(element.value));
		}
		if ((element as HTMLInputElement).disabled) copy.setAttribute("disabled", "");
	}

	private copyPseudoElements(element: Element, parent: CSSStyleDeclaration, copy: Element) {
		const add = (pseudo: string, style: StyleMap) => {
			let css = "";
			style.forEach((value, name) => (css += `${name}:${value};`));
			const id = `p${this.rules.length}`;
			copy.setAttribute("class", `${copy.getAttribute("class")} ${id}`);
			this.addRule(`.${id}${pseudo}`, css);
		};
		for (const pseudo of ["::before", "::after"]) {
			const computed = getComputedStyle(element, pseudo);
			if (!computed.content || computed.content === "none" || computed.content === "normal" || computed.display === "none") continue;
			this.noteFonts(computed);
			const style = this.readStyle(computed, this.defaultStyle(element, "span"), parent);
			add(pseudo, style.set("content", computed.content));
		}
		const only = (pseudo: string, names: string[]) => {
			const computed = getComputedStyle(element, pseudo);
			// Some browsers answer with the element's own color instead.
			if (pseudo === "::placeholder" && computed.color === parent.color) return;
			add(pseudo, new Map(names.map((name) => [name, computed.getPropertyValue(name)])));
		};
		if (parent.display === "list-item") only("::marker", ["color", "font-size", "font-weight", "content"]);
		if ((element as HTMLInputElement).placeholder && !(element as HTMLInputElement).value) only("::placeholder", ["color", "opacity", "font-size", "font-style"]);
	}

	/** Elements whose pixels live outside the DOM are swapped for a picture of themselves. */
	private replacement(element: Element): Promise<string | null> | null {
		if (element instanceof HTMLImageElement) {
			const url = element.currentSrc || element.src;
			if (!url) return Promise.resolve("data:,");
			// Not fetchable (e.g. blocked by a CSP) but already decoded on the page.
			return this.file(url).then((data) => data ?? draw(element, element.naturalWidth, element.naturalHeight));
		}
		if (element instanceof HTMLCanvasElement) return Promise.resolve(draw(element, element.width, element.height));
		if (element instanceof HTMLVideoElement) {
			const frame = element.readyState >= 2 ? draw(element, element.videoWidth, element.videoHeight) : null;
			return frame || !element.poster ? Promise.resolve(frame) : this.file(element.poster);
		}
		if (/^(iframe|object|embed)$/.test(element.localName)) return Promise.resolve(null);
		return null;
	}

	/** @font-face rules for the fonts actually used, with their files inlined. */
	private async fontRules() {
		const faces: { css: CSSStyleDeclaration; base: string }[] = [];
		const seen = new Set<CSSStyleSheet>();

		const readSheet = async (sheet: CSSStyleSheet, base: string): Promise<void> => {
			if (seen.has(sheet)) return;
			seen.add(sheet);
			let rules: CSSRuleList;
			try {
				rules = sheet.cssRules;
			} catch {
				// Another origin's stylesheet (Google Fonts, a CDN): download it instead.
				const response = sheet.href ? await request(sheet.href) : null;
				if (!response) return;
				const parsed = this.doc.createElement("style");
				parsed.textContent = await response.text();
				this.doc.head.appendChild(parsed);
				if (!parsed.sheet) return;
				rules = parsed.sheet.cssRules;
			}
			await readRules(rules, base);
		};
		const readRules = async (rules: CSSRuleList, base: string): Promise<void> => {
			for (const rule of Array.from(rules)) {
				if (rule instanceof CSSFontFaceRule || rule.type === 5) faces.push({ css: (rule as CSSFontFaceRule).style, base });
				else if ("styleSheet" in rule && rule.styleSheet) await readSheet(rule.styleSheet as CSSStyleSheet, (rule as CSSImportRule).styleSheet?.href ?? base);
				else if ("cssRules" in rule && !("selectorText" in rule)) await readRules(rule.cssRules as CSSRuleList, base);
			}
		};
		const sheets = [...Array.from(document.styleSheets), ...(document.adoptedStyleSheets ?? [])];
		await Promise.all(sheets.map((sheet) => readSheet(sheet, sheet.href ?? document.baseURI)));

		// The browser only downloads the weights and alphabets a page needs; copy the same ones.
		const unused = new Set<string>();
		document.fonts.forEach((font) => {
			if (font.status !== "loaded") unused.add(faceKey(font.family, font.weight, font.style, font.unicodeRange));
		});

		const css = await Promise.all(
			faces.map(async ({ css, base }) => {
				const get = (name: string) => css.getPropertyValue(name);
				if (!this.families.has(normalizeFamily(get("font-family")))) return "";
				if (unused.has(faceKey(get("font-family"), get("font-weight"), get("font-style"), get("unicode-range")))) return "";
				const sources = get("src").match(/url\([^)]*\)(\s*format\([^)]*\))?/g) ?? [];
				const source = sources.find((src) => /woff2/.test(src)) ?? sources[0];
				if (!source) return css.parentRule?.cssText ?? "";
				let rule = `src:${await this.inlineUrls(source, base)};`;
				for (const name of ["font-family", "font-weight", "font-style", "font-stretch", "unicode-range", "ascent-override", "descent-override", "line-gap-override", "size-adjust"]) {
					if (get(name)) rule += `${name}:${get(name)};`;
				}
				return `@font-face{${rule}}\n`;
			}),
		);
		return css.join("");
	}
}

/** Passwords, card details and login codes don't belong in a bug report. */
const isSecret = (input: HTMLInputElement) => input.type === "password" || /\b(cc-|one-time-code|(current|new)-password)/.test(input.autocomplete);

const normalizeFamily = (family: string) => family.trim().replace(/^["']|["']$/g, "").toLowerCase();

const faceKey = (family: string, weight: string, style: string, range: string) =>
	[
		normalizeFamily(family),
		(weight || "400").replace("normal", "400").replace("bold", "700"),
		style || "normal",
		(range || "U+0-10FFFF").replace(/\s/g, "").toUpperCase().replace(/U\+0+(?=[0-9A-F])/g, "U+").replace("U+0-10FFFF", ""),
	].join("|");

function matches(element: Element, selector: string) {
	try {
		return element.matches(selector);
	} catch {
		return false; // Selector not supported here
	}
}

function draw(source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement, width: number, height: number) {
	if (!width || !height) return null;
	try {
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		canvas.getContext("2d")!.drawImage(source, 0, 0, width, height);
		return canvas.toDataURL();
	} catch {
		return null; // Holds pixels from another origin
	}
}

/** How far a sticky element has moved from its normal place. Nothing is painted in between. */
function stickyOffset(element: HTMLElement) {
	const original = element.getAttribute("style");
	const stuck = element.getBoundingClientRect();
	// As an attribute: after element.style edits, Chrome leaves an empty style="" behind.
	element.setAttribute("style", `${original ?? ""};position:relative!important;inset:auto!important`);
	const normal = element.getBoundingClientRect();
	if (original === null) element.removeAttribute("style");
	else element.setAttribute("style", original);
	return { x: stuck.left - normal.left, y: stuck.top - normal.top };
}

async function loadImage(src: string) {
	const image = new Image();
	image.src = src;
	await image.decode().catch(
		() =>
			new Promise<void>((resolve, reject) => {
				if (image.complete && image.naturalWidth) return resolve();
				image.onload = () => resolve();
				image.onerror = () => reject(new Error("The browser could not draw the page"));
				image.src = src;
			}),
	);
	return image;
}

export async function domToCanvas(options: DomToCanvasOptions = {}): Promise<HTMLCanvasElement> {
	const root = document.documentElement;
	const page = { width: Math.max(root.scrollWidth, root.clientWidth), height: Math.max(root.scrollHeight, root.clientHeight) };
	const wanted = options.area ?? { x: 0, y: 0, ...page };
	const x = Math.max(0, Math.floor(wanted.x));
	const y = Math.max(0, Math.floor(wanted.y));
	const width = Math.max(1, Math.min(page.width, Math.ceil(wanted.x + wanted.width)) - x);
	const height = Math.max(1, Math.min(page.height, Math.ceil(wanted.y + wanted.height)) - y);

	const content = await new PageCopy(options, { x, y, width, height }).build(page);

	const scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (width * height)), MAX_SIDE / Math.max(width, height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(width * scale));
	canvas.height = Math.max(1, Math.round(height * scale));

	const markup = new XMLSerializer().serializeToString(content);
	const svg =
		`<svg xmlns="${SVG}" width="${canvas.width}" height="${canvas.height}" viewBox="${x} ${y} ${width} ${height}" preserveAspectRatio="none">` +
		`<foreignObject x="0" y="0" width="${page.width}" height="${page.height}">${markup}</foreignObject></svg>`;
	// A data: URL, because Chrome marks the canvas unreadable for blob: URLs.
	const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);

	const context = canvas.getContext("2d");
	if (!context) throw new Error("Canvas is not available");
	// Safari reports the SVG as loaded before its fonts and images are, so the
	// first drawing can miss them.
	const attempts = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) ? 4 : 1;
	for (let attempt = 1; attempt <= attempts; attempt++) {
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 120));
	}
	return canvas;
}
