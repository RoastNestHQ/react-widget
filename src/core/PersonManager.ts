import { CLASS_NAMES } from '../utils/classNames';
interface Person {
    id: string; // Unique identifier for the person
    hasEmail: boolean; // Optional flag to indicate if the person has an email
}

class PersonManager {
    private storageKey: string;
    constructor() {
        this.storageKey = CLASS_NAMES.referral.personData;
    }

    getDetails(): Person | undefined {
        if (typeof window === "undefined") return undefined;

        try {
            const existing = sessionStorage.getItem(this.storageKey);
            return existing ? JSON.parse(existing) : undefined;
        } catch {
            return undefined;
        }
    }

    setDetails(person: Person): void {
        if (typeof window === "undefined") return;
        if (!person) return;
        // Storage can be blocked. The feedback itself was already saved.
        try {
            sessionStorage.setItem(this.storageKey, JSON.stringify(person));
        } catch {}
    }
}

export default PersonManager;
