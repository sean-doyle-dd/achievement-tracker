import type { ReactElement } from 'react';

import type { Category } from './lib/entry';

/** Small line icons, one per achievement type. Drawn on a 24×24 grid in currentColor. */
const ICONS: Record<Category, ReactElement> = {
    // Bits of Learning: a friendly dog face (a nod to Bits, not the Datadog logo)
    bol: (
        <>
            <path d="M5 10c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5v3.5c0 3.9-3.1 6.5-7 6.5s-7-2.6-7-6.5Z" />
            <path d="M5.4 8.6 3.2 4.6l4.3 1.3M18.6 8.6l2.2-4 -4.3 1.3" />
            <circle cx="9.4" cy="12" r="1" fill="currentColor" stroke="none" />
            <circle cx="14.6" cy="12" r="1" fill="currentColor" stroke="none" />
            <path d="M10.8 15.2h2.4L12 16.6Z" fill="currentColor" />
        </>
    ),
    // Certs & courses: a medal on a ribbon
    learning: (
        <>
            <circle cx="12" cy="9" r="5" />
            <path d="m12 6.6.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2Z" fill="currentColor" stroke="none" />
            <path d="m9.2 13.2-1.7 7.3 4.5-2.4 4.5 2.4-1.7-7.3" />
        </>
    ),
    // Ticket wins: a ticket stub with a perforation
    ticket: (
        <>
            <path d="M3 9V6.5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1V9a3 3 0 0 0 0 6v2.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V15a3 3 0 0 0 0-6Z" />
            <path d="M15 6v12" strokeDasharray="1.6 1.8" />
        </>
    ),
    // Knowledge sharing: an open book
    knowledge: (
        <>
            <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
            <path d="M12 6.5v13" />
        </>
    ),
    // Projects & tooling: a wrench
    project: (
        <path d="M14.8 4.2a4.6 4.6 0 0 0-5.6 6L3.8 15.6a1.9 1.9 0 0 0 2.7 2.7l5.4-5.4a4.6 4.6 0 0 0 6-5.6l-2.7 2.7-2.4-.4-.4-2.4Z" />
    ),
    // CSAT: a smiling speech bubble
    csat: (
        <>
            <path d="M4 5.5h16a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-9l-4.5 3.5V17H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z" />
            <circle cx="9" cy="10" r="0.9" fill="currentColor" stroke="none" />
            <circle cx="15" cy="10" r="0.9" fill="currentColor" stroke="none" />
            <path d="M8.8 12.8c1.6 1.6 4.8 1.6 6.4 0" />
        </>
    ),
    // Kudos: a star
    kudos: (
        <path d="m12 3.6 2.6 5.2 5.8.9-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.9Z" />
    ),
};

export function CategoryIcon({ category, size = 'md' }: { category: Category; size?: 'sm' | 'md' }) {
    return (
        <span className={`at-icon is-${size} c-${category}`} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {ICONS[category] ?? ICONS.learning}
            </svg>
        </span>
    );
}
