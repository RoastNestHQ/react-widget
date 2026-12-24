// react-dom is a peer dependency with no @types package installed here; the
// widget only uses createPortal, so declare just that.
declare module "react-dom" {
	import { ReactNode, ReactPortal } from "react";
	export function createPortal(children: ReactNode, container: Element | DocumentFragment, key?: string | null): ReactPortal;
}

declare module "react-dom/client" {
	import { ReactNode } from "react";
	export function createRoot(container: Element): { render(children: ReactNode): void; unmount(): void };
}
