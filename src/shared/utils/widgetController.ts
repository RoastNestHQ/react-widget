import { useEffect, useState } from "react";

interface ControllerState {
	isOpen: boolean;
	/** Set through setTriggerButtonVisibility(); null means "use the prop". */
	triggerHidden: boolean | null;
}

type Listener = (state: ControllerState) => void;

export interface WidgetController {
	open: () => void;
	close: () => void;
	toggle: () => void;
	isOpen: () => boolean;
	/** Show or hide the widget's own trigger button at runtime. */
	setTriggerButtonVisibility: (visible: boolean) => void;
}

export interface WidgetControl {
	isOpen: boolean;
	open: () => void;
	close: () => void;
	toggle: () => void;
	setTriggerButtonVisibility: (visible: boolean) => void;
}

/**
 * Open/close state for one widget that lives outside React's tree, so the
 * widget can be controlled from any component (via the hook) or from plain
 * code (via the controller) - not only from inside the widget's children.
 *
 * The widget itself registers with `useRegistration()` and keeps its own
 * open state in sync with the store.
 */
export function createWidgetController(widgetName: string) {
	let state: ControllerState = { isOpen: false, triggerHidden: null };
	let mounted = 0;
	const listeners = new Set<Listener>();

	const update = (patch: Partial<ControllerState>) => {
		const next = { ...state, ...patch };
		if (next.isOpen === state.isOpen && next.triggerHidden === state.triggerHidden) return;
		state = next;
		listeners.forEach((listener) => listener(state));
	};

	const setOpen = (open: boolean) => {
		if (open && mounted === 0) {
			console.error(`Roastnest SDK: ${widgetName} open() was called but no <${widgetName}> is mounted.`);
			return;
		}
		update({ isOpen: open });
	};

	const controller: WidgetController = {
		open: () => setOpen(true),
		close: () => setOpen(false),
		toggle: () => setOpen(!state.isOpen),
		isOpen: () => state.isOpen,
		setTriggerButtonVisibility: (visible: boolean) => update({ triggerHidden: !visible }),
	};

	function useStoreState() {
		const [current, setCurrent] = useState(state);
		useEffect(() => {
			listeners.add(setCurrent);
			setCurrent(state);
			return () => {
				listeners.delete(setCurrent);
			};
		}, []);
		return current;
	}

	/** @internal For the widget itself: counts it as mounted and exposes the store. */
	function useRegistration() {
		useEffect(() => {
			mounted += 1;
			return () => {
				mounted -= 1;
				if (mounted === 0) update({ isOpen: false });
			};
		}, []);
		const current = useStoreState();
		return { isOpen: current.isOpen, triggerHidden: current.triggerHidden, setOpen: (open: boolean) => update({ isOpen: open }) };
	}

	/** Public hook: works anywhere in the app. */
	function useControl(): WidgetControl {
		const current = useStoreState();
		return {
			isOpen: current.isOpen,
			open: controller.open,
			close: controller.close,
			toggle: controller.toggle,
			setTriggerButtonVisibility: controller.setTriggerButtonVisibility,
		};
	}

	return { controller, useRegistration, useControl };
}
