import { useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { feedbackController, useFeedbackRegistration } from "./controller";

import { ScreenshotBlobs, SelectedElement, Size } from "../../shared/types";
import { FormSubmitHandler, FeedbackCustomizeProps, FeedbackIcons } from "./types";
import { FeedbackContext } from "./context";
import { ToastProvider } from "../../shared/components/Toaster";

import { CLASS_NAMES } from '../../utils/classNames';
import { DEFAULT_FEEDBACK_CONFIG } from "./defaults";
import { devLog } from "../../shared/utils/devLog";
import { captureElementScreenshot, captureFullPageScreenshot } from "../../shared/utils/screenshot";

const initialSelectedValue: SelectedElement = {
    position: { x: 0, y: 0 },
    size: { width: 0, height: 0 },
    isSelected: false,
};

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
    const [screenshotBlobs, setScreenshotBlobs] = useState<ScreenshotBlobs>([]);
    const [triggerButtonHidden, settriggerButtonHidden] = useState<boolean>(false);
    const [active, setActive] = useState<boolean>(false);

    const toggleActive = useCallback(
        () =>
            setActive((prev) => {
                if (prev) unSelectElement();
                setElementHoverable(!prev);
                devLog("Action", prev ? "Feedback widget closed" : "Feedback widget opened");
                return !prev;
            }),
        []
    );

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

    const setElementHoverable = (isHoverable: boolean) => {
        if (isHoverable) {
            document.body.dataset.feedbackActive = "true";
            document.body.style.cursor = "crosshair";
        } else {
            delete document.body.dataset.feedbackActive;
            document.body.style.cursor = "default";
        }
    };

    const unSelectElement = useCallback(() => {
        setScreenshotBlobs([]);
        setElementHoverable(true);
        setSelected(initialSelectedValue);
    }, []);

    const takeScreenshot = async (element: HTMLElement) => {
        const excludeFullPageScreenshot =
            customize?.form?.output?.excludeFullPageScreenshot ||
            DEFAULT_FEEDBACK_CONFIG?.form?.output?.excludeFullPageScreenshot ||
            false;
        const excludeSelectedElementScreenshot =
            customize?.form?.output?.excludeSelectedElementScreenshot ||
            DEFAULT_FEEDBACK_CONFIG?.form?.output?.excludeSelectedElementScreenshot ||
            false;

        setScreenshotBlobs([]);

        // Same capture as the feedback modal (shared/utils/screenshot): the element
        // on its own, then the whole page with that element outlined.
        const blobs: ScreenshotBlobs = [];
        try {
            if (!excludeSelectedElementScreenshot) {
                blobs.push({ type: "selected-screenshot", blob: await captureElementScreenshot(element) });
            }
            if (!excludeFullPageScreenshot) {
                blobs.push({ type: "full-screenshot", blob: await captureFullPageScreenshot({ highlight: element }) });
            }
        } catch (error) {
            console.error("Roastnest Feedback SDK: screenshot failed:", error);
        }
        setScreenshotBlobs(blobs);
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

        window.addEventListener("scroll", handleScroll);
        window.addEventListener("resize", handleResize);
        return () => {
            document.body.classList.remove(CLASS_NAMES.feedback.active);
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("scroll", handleScroll);
        };
    }, [active]);

    useEffect(() => {
        if (!active) return;

        const ignoredClassNames = [CLASS_NAMES.global.avoidElement];

        const isInsideIgnored = (el: HTMLElement | null) => {
            if (!el) return false;
            return ignoredClassNames.some((cn) => !!el.closest(`.${cn}`));
        };

        const handleClick = async (e: MouseEvent) => {
            const currentElement = e.target as HTMLElement | null;
            if (!currentElement) return;

            if (isInsideIgnored(currentElement)) return;

            e.preventDefault();
            e.stopPropagation();

            if (document.querySelector(`.${CLASS_NAMES.feedback.overlay}`)?.contains(currentElement)) {
                unSelectElement();
                return;
            }

            const rect = currentElement.getBoundingClientRect();
            setSelected({
                position: { x: rect.left, y: rect.top },
                size: { width: rect.width, height: rect.height },
                isSelected: true,
            });

            setElementHoverable(false);

            document.querySelector(`.${CLASS_NAMES.feedback.selectedElement}`)?.classList.remove(CLASS_NAMES.feedback.selectedElement);
            currentElement.classList.add(CLASS_NAMES.feedback.selectedElement);

            await takeScreenshot(currentElement);
        };

        window.addEventListener("pointerdown", handleClick, true);
        return () => window.removeEventListener("pointerdown", handleClick, true);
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
                screenshotBlobs,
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
