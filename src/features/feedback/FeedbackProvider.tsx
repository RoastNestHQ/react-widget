import { useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { feedbackController, useFeedbackRegistration } from "./controller";

import { ScreenshotBlobs, SelectedElement, Size } from "../../shared/types";
import { FormSubmitHandler, FeedbackCustomizeProps, FeedbackIcons } from "./types";
import { FeedbackContext } from "./context";
import { ToastProvider } from "../../shared/components/Toaster";

import { CLASS_NAMES } from '../../utils/classNames';
import { devLog } from "../../shared/utils/devLog";
import { captureElementScreenshot, captureFullPageScreenshot } from "../../shared/utils/screenshot";

const initialSelectedValue: SelectedElement = {
    position: { x: 0, y: 0 },
    size: { width: 0, height: 0 },
    isSelected: false,
};

function clearSelectedClass() {
    document.querySelector(`.${CLASS_NAMES.feedback.selectedElement}`)?.classList.remove(CLASS_NAMES.feedback.selectedElement);
}

interface FeedbackProviderProps {
    children: ReactNode;
    customize?: FeedbackCustomizeProps;
    icons?: FeedbackIcons;
    hideTriggerButton?: boolean;
    onFormSubmit?: FormSubmitHandler;
}

export function FeedbackProvider({
    children,
    customize,
    icons,
    onFormSubmit,
    hideTriggerButton = false,
}: FeedbackProviderProps) {
    const [windowSize, setWindowSize] = useState<Size>({
        width: typeof window !== "undefined" ? window.innerWidth : 0,
        height: typeof window !== "undefined" ? window.innerHeight : 0,
    });
    const [selected, setSelected] = useState<SelectedElement>(initialSelectedValue);
    // A promise, so sending right after picking waits for the capture instead of losing it.
    const captureRef = useRef<Promise<ScreenshotBlobs>>(Promise.resolve([]));
    const customizeRef = useRef(customize);
    customizeRef.current = customize;
    const [triggerButtonHidden, settriggerButtonHidden] = useState<boolean>(false);
    const [active, setActive] = useState<boolean>(false);

    const toggleActive = useCallback(() => setActive((prev) => !prev), []);

    const setTriggerButtonVisibility = useCallback((v: boolean) => {
        settriggerButtonHidden(!v);
        feedbackController.setTriggerButtonVisibility(v);
    }, []);

    useEffect(() => {
        if (hideTriggerButton) settriggerButtonHidden(true);
        return () => settriggerButtonHidden(false);
    }, [hideTriggerButton]);

    // Keep feedback mode in sync with feedbackController / useFeedback() used
    // outside this widget, in both directions.
    const store = useFeedbackRegistration();
    const activeRef = useRef(active);
    activeRef.current = active;

    useEffect(() => {
        if (store.isOpen !== activeRef.current) toggleActive();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [store.isOpen]);

    useEffect(() => {
        store.setOpen(active);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active]);

    useEffect(() => {
        if (store.triggerHidden !== null) settriggerButtonHidden(store.triggerHidden);
    }, [store.triggerHidden]);

    const unSelectElement = useCallback(() => {
        clearSelectedClass();
        captureRef.current = Promise.resolve([]);
        setSelected(initialSelectedValue);
    }, []);

    const getScreenshots = useCallback(() => captureRef.current, []);

    // Closing feedback mode, however it happens, also drops the picked element.
    useEffect(() => {
        if (active) devLog("Action", "Feedback widget opened");
        else unSelectElement();
    }, [active, unSelectElement]);

    // Outline what's under the pointer until an element is picked.
    const picking = active && !selected.isSelected;
    useEffect(() => {
        if (!picking) return;
        const body = document.body;
        const previousCursor = body.style.cursor;
        body.dataset.feedbackActive = "true";
        body.style.cursor = "crosshair";
        return () => {
            delete body.dataset.feedbackActive;
            body.style.cursor = previousCursor;
        };
    }, [picking]);

    const takeScreenshot = async (element: HTMLElement): Promise<ScreenshotBlobs> => {
        const output = customizeRef.current?.form?.output;

        // Same capture as the feedback modal (shared/utils/screenshot): the element
        // on its own, then the whole page with that element outlined.
        const blobs: ScreenshotBlobs = [];
        try {
            if (!output?.excludeSelectedElementScreenshot) {
                blobs.push({ type: "selected-screenshot", blob: await captureElementScreenshot(element) });
            }
            if (!output?.excludeFullPageScreenshot) {
                blobs.push({ type: "full-screenshot", blob: await captureFullPageScreenshot({ highlight: element }) });
            }
        } catch (error) {
            console.error("Roastnest Feedback SDK: screenshot failed:", error);
        }
        return blobs;
    };

    useEffect(() => {
        if (!active) {
            document.body.classList.remove(CLASS_NAMES.feedback.active);
            return;
        }
        
        document.body.classList.add(CLASS_NAMES.feedback.active);

        const handleResize = () => {
            setWindowSize({
                width: window.innerWidth,
                height: window.innerHeight,
            });
            updateSelectedElement();
        };

        const handleScroll = () => updateSelectedElement();

        window.addEventListener("scroll", handleScroll, true); // also inside scrolling containers
        window.addEventListener("resize", handleResize);
        return () => {
            document.body.classList.remove(CLASS_NAMES.feedback.active);
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("scroll", handleScroll, true);
        };
    }, [active]);

    useEffect(() => {
        if (!active) return;

        const isWidget = (el: Element) => !!el.closest(`.${CLASS_NAMES.global.avoidElement}`);

        const pick = (target: HTMLElement) => {
            if (target.closest(`.${CLASS_NAMES.feedback.overlay}`)) {
                unSelectElement();
                return;
            }

            const rect = target.getBoundingClientRect();
            clearSelectedClass();
            target.classList.add(CLASS_NAMES.feedback.selectedElement);
            captureRef.current = takeScreenshot(target);
            setSelected({
                position: { x: rect.left, y: rect.top },
                size: { width: rect.width, height: rect.height },
                isSelected: true,
            });
        };

        // Nothing on the page may react while picking. A mouse picks on press, which
        // also works on disabled buttons; a finger picks on tap, so it can still scroll.
        let touch = false;
        const block = (e: Event) => {
            const target = e.target as HTMLElement | null;
            if (!target?.closest || isWidget(target)) return null;
            e.stopPropagation();
            return target;
        };
        const onPointerDown = (e: PointerEvent) => {
            touch = e.pointerType === "touch";
            const target = block(e);
            if (!target || touch || e.button !== 0) return;
            e.preventDefault();
            pick(target);
        };
        const onMouseDown = (e: MouseEvent) => {
            if (block(e)) e.preventDefault();
        };
        const onClick = (e: MouseEvent) => {
            const target = block(e);
            if (!target) return;
            e.preventDefault();
            if (touch) pick(target);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.preventDefault();
            e.stopPropagation();
            if (document.querySelector(`.${CLASS_NAMES.feedback.selectedElement}`)) unSelectElement();
            else setActive(false);
        };

        window.addEventListener("pointerdown", onPointerDown, true);
        window.addEventListener("mousedown", onMouseDown, true);
        window.addEventListener("click", onClick, true);
        window.addEventListener("keydown", onKeyDown, true);
        return () => {
            window.removeEventListener("pointerdown", onPointerDown, true);
            window.removeEventListener("mousedown", onMouseDown, true);
            window.removeEventListener("click", onClick, true);
            window.removeEventListener("keydown", onKeyDown, true);
        };
    }, [active, unSelectElement]);

    const updateSelectedElement = () => {
        const element = document.querySelector(`.${CLASS_NAMES.feedback.selectedElement}`) as HTMLElement | null;
        if (!element) return;

        const rect = element.getBoundingClientRect();
        setSelected((prevSelected: SelectedElement) => ({
            ...prevSelected,
            position: { x: rect.left, y: rect.top },
            size: { width: rect.width, height: rect.height },
        }));
    };

    return (
        <FeedbackContext.Provider
            value={{
                active,
                selected,
                customize,
                icons,
                windowSize,
                triggerButtonHidden,
                onFormSubmit,
                toggleActive,
                unSelectElement,
                getScreenshots,
                setTriggerButtonVisibility,
            }}
        >
            <ToastProvider
                position={customize?.triggerButton?.placement === "bottom-right" ? "top-right" : "bottom-right"}
                max={10}
                icons={icons?.toast}
            >
                {children}
            </ToastProvider>
        </FeedbackContext.Provider>
    );
}
