import { useEffect, useState } from "react";

/**
 * Counts down the server-side refresh cooldown, once per second. The parent remounts the
 * component (via `key`) when the backend sends a new value, so `now` always starts fresh.
 */
export function useCooldownSeconds(refreshAvailableAt: number): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (refreshAvailableAt <= now) return;

        const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(intervalId);
    }, [refreshAvailableAt, now]);

    return Math.max(0, Math.ceil((refreshAvailableAt - now) / 1000));
}
