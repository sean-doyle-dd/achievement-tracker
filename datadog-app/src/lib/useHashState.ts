import { useCallback, useEffect, useState } from 'react';

/**
 * Small key=value state in the URL fragment (#period=2026-H2&tab=review). Datadog mirrors the app's
 * fragment into its own URL, so a link to a period or to the review view can be shared with a manager.
 */
const read = () => Object.fromEntries(new URLSearchParams(window.location.hash.replace(/^#/, '')));

export function useHashState(): [Record<string, string>, (patch: Record<string, string | undefined>) => void] {
    const [state, setState] = useState(read);
    useEffect(() => {
        const on = () => setState(read());
        window.addEventListener('hashchange', on);
        return () => window.removeEventListener('hashchange', on);
    }, []);
    const update = useCallback((patch: Record<string, string | undefined>) => {
        const next = { ...read(), ...patch };
        const p = new URLSearchParams();
        for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
        const hash = p.toString();
        history.replaceState(null, '', hash ? `#${hash}` : window.location.pathname + window.location.search);
        setState(read());
    }, []);
    return [state, update];
}
