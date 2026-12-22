import { useState, useCallback, useEffect, useMemo } from "react";
import { initializeReferralAPI } from "../../features/referral/hooks/useReferral";
import { parseSite, setApiUrl } from "../config/config";
import { RoastnestContext } from "../context";
import { User, RoastnestProviderProps } from "../../shared/types";

function Provider({ children, mode = "cloud", theme, site, ...rest }: RoastnestProviderProps) {
    const { apiUrl, projectId } = useMemo(() => (site ? parseSite(site) : rest), [site, rest.apiUrl, rest.projectId]);

    // During render, so it is set before any child effect sends a request.
    if (mode === "cloud") setApiUrl(apiUrl);

    const [userData, setUserData] = useState<User | undefined>(undefined);

    // Here rather than in ReferralWidget: an invited visitor can land on any page,
    // long before they have an account or see the widget.
    useEffect(() => {
        if (mode === "cloud" && projectId && apiUrl) initializeReferralAPI({ projectId, mode: "cloud", enabled: true });
    }, [mode, projectId, apiUrl]);

    const setUser = useCallback((user: User) => setUserData(user), []);

    return (
        <RoastnestContext.Provider
            value={{
                mode,
                userData,
                setUser,
                projectId,
                theme,
            }}
        >
            {children}
        </RoastnestContext.Provider>
    );
}

const RoastnestProvider = ({ children, ...props }: RoastnestProviderProps) => (
    <Provider {...props}>
        {children}
    </Provider>
);

export default RoastnestProvider;
