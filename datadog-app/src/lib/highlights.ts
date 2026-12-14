import { CATEGORIES, type Category, type Comment, type Entry } from './entry';

/**
 * "Best achievements" for the Wrapped view. The app can't know how hard something was, so it scores
 * what it can see and shows the reasons, so you can tell at a glance why each one ranked.
 */
const TYPE_WEIGHT: Record<Category, number> = {
    project: 5, // tools you built
    ticket: 4, // hard problems solved
    knowledge: 3, // knowledge sharing
    kudos: 3, // recognised by others
    csat: 2,
    learning: 2, // certs & courses
    bol: 1, // Bits of Learning
};
const BIG_LEARNING = /certif|speciali[sz]ation|exam|l[3-5]\b/i;

export type Highlight = { entry: Entry; score: number; reasons: string[] };

export function scoreEntry(e: Entry, comments: Comment[]): Highlight {
    const mine = comments.filter((c) => c.entry_id === e.id);
    const reasons: string[] = [];
    let score = TYPE_WEIGHT[e.category] ?? 1;
    if (e.highlight) { score += 100; reasons.push('Starred by you'); }
    if (e.category === 'project') reasons.push('Tool you built');
    if (e.category === 'ticket') reasons.push('Hard ticket');
    if (e.category === 'kudos') reasons.push('Recognised by others');
    if (mine.some((c) => c.reaction === 'thumbsup')) { score += 3; reasons.push('Endorsed by manager'); }
    const notes = mine.filter((c) => c.text).length;
    if (notes) { score += Math.min(notes, 2); reasons.push(notes === 1 ? 'Manager comment' : `${notes} manager comments`); }
    if ((e.category === 'learning' || e.category === 'bol') && BIG_LEARNING.test(e.title)) { score += 2; reasons.push('Certification'); }
    if (e.impact) score += 1;
    if (e.notes.length > 200) score += 1;
    return { entry: e, score, reasons };
}

/**
 * The top `n` entries, best first; ties go to the more recent one. At most `perType` of one type make
 * the list, so a half with five tools still shows its best ticket win or kudos (the rest fill up after).
 * Entries you starred always come first.
 */
export function topHighlights(entries: Entry[], comments: Comment[], n = 5, perType = 2): Highlight[] {
    const ranked = entries.map((e) => scoreEntry(e, comments))
        .sort((a, b) => b.score - a.score || b.entry.date.localeCompare(a.entry.date));
    const picked: Highlight[] = [];
    const count = new Map<string, number>();
    for (const h of ranked) {
        if (picked.length >= n) break;
        if (!h.entry.highlight && (count.get(h.entry.category) ?? 0) >= perType) continue; // starred ones always make it
        picked.push(h);
        count.set(h.entry.category, (count.get(h.entry.category) ?? 0) + 1);
    }
    for (const h of ranked) if (picked.length < n && !picked.includes(h)) picked.push(h);
    return picked.sort((a, b) => b.score - a.score || b.entry.date.localeCompare(a.entry.date));
}

export type WrappedStats = {
    total: number;
    byType: { category: Category; count: number }[]; // most first
    byMonth: { month: string; count: number }[]; // YYYY-MM, in order
    busiestMonth?: { month: string; count: number };
    endorsed: number;
    managerComments: number;
    withImpact: number;
};

export function wrappedStats(entries: Entry[], comments: Comment[]): WrappedStats {
    const ids = new Set(entries.map((e) => e.id));
    const inScope = comments.filter((c) => ids.has(c.entry_id));
    const byType = (Object.keys(CATEGORIES) as Category[])
        .map((category) => ({ category, count: entries.filter((e) => e.category === category).length }))
        .filter((t) => t.count)
        .sort((a, b) => b.count - a.count);
    const months = new Map<string, number>();
    for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date))) months.set(e.date.slice(0, 7), (months.get(e.date.slice(0, 7)) ?? 0) + 1);
    const byMonth = [...months].map(([month, count]) => ({ month, count }));
    const busiestMonth = [...byMonth].sort((a, b) => b.count - a.count)[0];
    return {
        total: entries.length,
        byType,
        byMonth,
        busiestMonth,
        endorsed: new Set(inScope.filter((c) => c.reaction === 'thumbsup').map((c) => c.entry_id)).size,
        managerComments: inScope.filter((c) => c.text).length,
        withImpact: entries.filter((e) => e.impact).length,
    };
}
