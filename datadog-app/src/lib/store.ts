/**
 * Storage switch. Laptop: the dev server's /__local API (data/*.json).
 * Datadog: backend functions backed by Datastores, once DATASTORE_ID is set in config.ts.
 * The laptop dev server (`npx vite`) always uses the local files, so setting the IDs doesn't touch them.
 */
import { addComment, deleteComment, listComments } from '../comments.backend';
import { canEditEntries, deleteEntry, getSettings, importEntries, type ImportResult, listEntries, saveEntry, saveSettings, syncCredly } from '../entries.backend';
import { extractEntry } from '../extract.backend';
import { COMMENTS_DATASTORE_ID, DATASTORE_ID } from './config';
import type { Comment, Entry, Settings } from './entry';
import type { ExtractInput } from './extractRequest';

export const mode: 'local' | 'datadog' = DATASTORE_ID && !import.meta.env.DEV ? 'datadog' : 'local';
/** Comments need their own Datastore in Datadog; on the laptop they're always on. */
export const commentsEnabled = mode === 'local' || Boolean(COMMENTS_DATASTORE_ID);

export type CredlyResult = ImportResult & { found: number };

async function local<T>(path: string, init?: RequestInit): Promise<T> {
    const r = await fetch('/__local' + path, { headers: { 'content-type': 'application/json' }, ...init });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
    return data as T;
}
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const store = {
    /** Laptop: always. Datadog: only if this viewer can write to the entries Datastore. */
    canEdit: (): Promise<boolean> => (mode === 'local' ? Promise.resolve(true) : canEditEntries()),
    list: (): Promise<Entry[]> => (mode === 'local' ? local('/entries') : listEntries()),
    save: (e: Partial<Entry>): Promise<Entry> => (mode === 'local' ? local('/entries', json('PUT', e)) : saveEntry({ ...e })),
    /** Imports one chunk of rows; the caller splits big files so each call stays small. */
    importMany: (rows: Entry[]): Promise<ImportResult> =>
        mode === 'local' ? local('/import', json('POST', rows)) : importEntries(rows.map((r) => ({ ...r }))),
    remove: (id: string): Promise<unknown> =>
        mode === 'local' ? local('/entries/' + encodeURIComponent(id), { method: 'DELETE' }) : deleteEntry(id),
    extract: (input: ExtractInput): Promise<Entry> =>
        mode === 'local' ? local('/extract', json('POST', input)) : extractEntry(input),

    settings: (): Promise<Settings> => (mode === 'local' ? local('/settings') : getSettings()),
    saveSettings: (s: Settings): Promise<Settings> =>
        mode === 'local' ? local('/settings', json('PUT', s)) : saveSettings({ credly_user: s.credlyUser }),
    syncCredly: (user: string): Promise<CredlyResult> =>
        mode === 'local' ? local('/credly', json('POST', { user })) : syncCredly(user),

    comments: (): Promise<Comment[]> => (mode === 'local' ? local('/comments') : listComments()),
    addComment: (c: Pick<Comment, 'entry_id' | 'text' | 'reaction'>): Promise<Comment> =>
        mode === 'local' ? local('/comments', json('POST', c)) : addComment({ ...c }),
    removeComment: (id: string): Promise<unknown> =>
        mode === 'local' ? local('/comments/' + encodeURIComponent(id), { method: 'DELETE' }) : deleteComment(id),
};
