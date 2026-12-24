import { ReactNode } from "react";

export interface Position {
    x: number;
    y: number;
}

export interface Size {
    width: number;
    height: number;
}

export interface SelectedElement {
    isSelected: boolean;
    position: Position;
    size: Size;
}

export type PopupPosition =
    | "center"
    | "top"
    | "bottom"
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right";

/** `dim` / `blur`: modal. `none`: no overlay, page stays usable, focus isn't taken. */
export type PopupBackdrop = "dim" | "blur" | "none";

export type ToastPlacement ="top-right" | "top-left" | "bottom-right" | "bottom-left";

export type ScreenshotType = "full-screenshot" | "selected-screenshot";

export type ScreenshotBlobs = Array<{
    blob: Blob;
    type: ScreenshotType;
}>;

export interface User {
    /** Your own user id. Enough on its own to identify a rater. */
    id?: string;
    name?: string;
    /** Needed for feedback follow-ups and rewards; optional for ratings. */
    email?: string;
    customData?: Record<string, any>;
}

export interface FormDataProps {
    email?: string;
    message: string;
    screenshotBlobs: ScreenshotBlobs;
}



export interface WidgetTheme {
    primaryColor?: string;
    accentColor?: string;
    successColor?: string;
    backgroundColor?: string;
    textColor?: string;
    mutedTextColor?: string;
    borderColor?: string;
    codeBoxColor?: string;
    borderRadius?: string;
    fontFamily?: string;
}

export interface RoastnestContextType {
    mode?: "self-hosted" | "cloud";
    userData?: User;
    projectId?: string;
    theme?: WidgetTheme;
    setUser: (user: User) => void;
}

// Widget Provider

export interface BaseRoastnestProviderProps {
    children: ReactNode;
}

export interface LocalRoastnestProviderProps extends BaseRoastnestProviderProps {
    mode: "self-hosted";
    site?: undefined;
    apiUrl?: undefined;
    projectId?: string;
    theme?: WidgetTheme;
}

export interface RemoteRoastnestProviderProps extends BaseRoastnestProviderProps {
    site?: undefined;
    projectId: string;
    /** URL of your RoastNest server, e.g. "https://feedback.example.com". */
    apiUrl: string;
    mode?: "cloud";
    theme?: WidgetTheme;
}

export interface SiteRoastnestProviderProps extends BaseRoastnestProviderProps {
    /** Your server and site code in one, e.g. "https://feedback.example.com/SITECODE". */
    site: string;
    projectId?: undefined;
    apiUrl?: undefined;
    mode?: "cloud";
    theme?: WidgetTheme;
}

export type RoastnestProviderProps =
    | SiteRoastnestProviderProps
    | RemoteRoastnestProviderProps
    | LocalRoastnestProviderProps;
export type RoastnestWidgetProviderProps = RoastnestProviderProps;
