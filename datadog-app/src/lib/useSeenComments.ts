import { useCallback, useMemo, useState } from 'react';

import type { Comment } from './entry';

/**
 * "New" comment tracking, per viewer, in browser storage. It's a convenience only: if storage is blocked
 * or cleared (the app's iframe origin can change), nothing breaks; comments just stop being marked new.
 * The first visit sets a baseline of "now", so old comments don't all show up as new.
 */
const KEY = 'achievements.seenComments.v1';
type Seen = { baseline: string; entries: Record<string, string> };

function load(): Seen {
    try {
        const raw = localStorage.getItem(KEY);
        if (raw) return JSON.parse(raw) as Seen;
    } catch { /* storage blocked */ }
    const fresh = { baseline: new Date().toISOString(), entries: {} };
    persist(fresh);
    return fresh;
}
function persist(s: Seen) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}

export function useSeenComments(comments: Comment[]) {
    const [seen, setSeen] = useState<Seen>(load);
    const isNew = useCallback(
        (c: Comment) => c.created_at > (seen.entries[c.entry_id] ?? '') && c.created_at > seen.baseline,
        [seen],
    );
    const newComments = useMemo(() => comments.filter(isNew), [comments, isNew]);
    const newEntryIds = useMemo(() => new Set(newComments.map((c) => c.entry_id)), [newComments]);
    const update = (fn: (s: Seen) => Seen) => setSeen((s) => { const next = fn(s); persist(next); return next; });
    const markSeen = (entryId: string) => update((s) => ({ ...s, entries: { ...s.entries, [entryId]: new Date().toISOString() } }));
    const markAllSeen = () => update(() => ({ baseline: new Date().toISOString(), entries: {} }));
    return { newComments, newEntryIds, markSeen, markAllSeen };
}
