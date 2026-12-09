/** One achievement. Flat on purpose: one Datastore item / one SQL row each, primary key `id`. */
export type Entry = {
    id: string;
    category: Category;
    title: string;
    date: string; // YYYY-MM-DD
    source: string; // issuer or who it came from
    link: string;
    notes: string;
    image: string; // screenshot as a compressed data:image URL, or ''
    created_at: string;
    updated_at: string;
};

export const CATEGORIES = {
    bol: 'Bits of Learning',
    learning: 'Certs & courses',
    ticket: 'Ticket wins',
    knowledge: 'Knowledge sharing',
    project: "Tools I've built",
    kudos: 'Kudos',
    csat: 'CSAT',
} as const;
export type Category = keyof typeof CATEGORIES;

/**
 * Biggest screenshot kept with an entry (~65 KB of image as ~88 KB of text). Datadog Datastore rows are
 * capped at 100 KB each, so the screenshot plus the other fields must fit inside that.
 */
export const MAX_IMAGE_CHARS = 88_000;
/** Datastore row limit with a little headroom (https://docs.datadoghq.com/actions/datastore/create/#limitations). */
export const MAX_ROW_CHARS = 98_000;
const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** CSV columns. The screenshot is left out: it's too big for a spreadsheet cell. */
export const COLUMNS: (keyof Entry)[] = [
    'id', 'category', 'title', 'date', 'source', 'link', 'notes', 'created_at', 'updated_at',
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Coerce anything (form, file, Datastore row, model output) into a valid Entry. */
export function normalize(raw: Record<string, unknown>): Entry {
    const now = new Date().toISOString();
    const category = (str(raw.category) in CATEGORIES ? str(raw.category) : 'learning') as Category;
    const date = str(raw.date);
    const link = str(raw.link);
    const image = typeof raw.image === 'string' && raw.image.length <= MAX_IMAGE_CHARS && IMAGE.test(raw.image) ? raw.image : '';
    return {
        id: str(raw.id, 100) || crypto.randomUUID(),
        category,
        title: str(raw.title, 200),
        date: DATE.test(date) ? date : now.slice(0, 10),
        source: str(raw.source, 200),
        link: /^https:\/\//i.test(link) ? link : '',
        notes: str(raw.notes),
        image,
        created_at: str(raw.created_at) || now,
        updated_at: str(raw.updated_at) || now,
    };
}

const normTitle = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Compare whole links (some sites, like Gmail, put the item's ID after ? or #); only ignore case and a trailing slash.
const normLink = (u: string) => u.trim().replace(/\/+$/, '').toLowerCase();

/**
 * Simple duplicate check: another entry of the same type with the same link, or the same title
 * (ignoring case and punctuation). Different types never clash, so a CSAT and a ticket win on the
 * same ticket can both exist.
 */
export function findDuplicate(entries: Entry[], e: Pick<Entry, 'category' | 'title' | 'link'> & { id?: string }): Entry | undefined {
    const title = normTitle(e.title ?? '');
    const link = e.link ? normLink(e.link) : '';
    return entries.find(
        (x) => x.id !== e.id && x.category === e.category &&
            ((link !== '' && x.link !== '' && normLink(x.link) === link) || (title !== '' && normTitle(x.title) === title)),
    );
}

export const duplicateMessage = (d: Entry) => `Already logged: "${d.title}" (${d.date}). Edit that entry instead.`;

export function toCSV(entries: Entry[]): string {
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    return [COLUMNS.join(','), ...entries.map((e) => COLUMNS.map((c) => cell(String(e[c] ?? ''))).join(','))].join('\n') + '\n';
}
