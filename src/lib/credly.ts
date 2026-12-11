import { type Entry, normalize } from './entry';

/** A Credly username as it appears in a profile URL (credly.com/users/<name>). */
export const CREDLY_USER = /^[A-Za-z0-9._-]{1,100}$/;

/** Public JSON feed of someone's badges; no login or connection needed. */
export const credlyUrl = (user: string, page = 1) =>
    `https://www.credly.com/users/${encodeURIComponent(user)}/badges.json?page=${page}`;

type CredlyBadge = {
    id?: string;
    issued_at_date?: string;
    state?: string;
    public?: boolean;
    issuer?: { entities?: { primary?: boolean; entity?: { name?: string } }[] };
    badge_template?: { name?: string; description?: string };
};
export type CredlyPage = { data?: CredlyBadge[]; metadata?: { total_pages?: number } };

/** Turn one page of the Credly feed into entries. The badge URL is the link, so re-syncing finds duplicates. */
export function credlyToEntries(page: CredlyPage): Entry[] {
    return (page.data ?? [])
        .filter((b) => b.id && b.badge_template?.name && b.state !== 'rejected' && b.public !== false)
        .map((b) => {
            const issuer = b.issuer?.entities?.find((x) => x.primary)?.entity?.name ?? b.issuer?.entities?.[0]?.entity?.name ?? 'Credly';
            const desc = (b.badge_template?.description ?? '').replace(/\s+/g, ' ').trim();
            return normalize({
                category: 'learning',
                title: b.badge_template!.name!.slice(0, 200),
                date: b.issued_at_date ?? '',
                source: issuer,
                link: `https://www.credly.com/badges/${b.id}`,
                notes: desc.length > 240 ? desc.slice(0, 237) + '…' : desc,
                impact: '',
            });
        });
}
