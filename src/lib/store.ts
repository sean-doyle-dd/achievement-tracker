/**
 * Storage switch. Laptop: the dev server's /__local API (data/entries.json).
 * Datadog: backend functions backed by the Datastore, once DATASTORE_ID is set in config.ts.
 * The laptop dev server (`npx vite`) always uses the local file, so setting the ID doesn't touch it.
 */
import { deleteEntry, importEntries, type ImportResult, listEntries, saveEntry } from '../entries.backend';
import { extractEntry } from '../extract.backend';
import { DATASTORE_ID } from './config';
import type { Entry } from './entry';
import type { ExtractInput } from './extractRequest';

export const mode: 'local' | 'datadog' = DATASTORE_ID && !import.meta.env.DEV ? 'datadog' : 'local';

async function local<T>(path: string, init?: RequestInit): Promise<T> {
    const r = await fetch('/__local' + path, { headers: { 'content-type': 'application/json' }, ...init });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
    return data as T;
}

export const store = {
    list: (): Promise<Entry[]> => (mode === 'local' ? local('/entries') : listEntries()),
    save: (e: Partial<Entry>): Promise<Entry> =>
        mode === 'local' ? local('/entries', { method: 'PUT', body: JSON.stringify(e) }) : saveEntry({ ...e }),
    /** Imports one chunk of rows; the caller splits big files so each call stays small. */
    importMany: async (rows: Entry[]): Promise<ImportResult> => {
        if (mode === 'datadog') return importEntries(rows.map((r) => ({ ...r })));
        const res: ImportResult = { added: 0, skipped: 0, failed: 0 };
        for (const r of rows) {
            try { await local('/entries', { method: 'PUT', body: JSON.stringify(r) }); res.added++; }
            catch (err) { const m = err instanceof Error ? err.message : ''; if (m.startsWith('Already logged')) res.skipped++; else { res.failed++; res.error ??= m; } }
        }
        return res;
    },
    remove: (id: string): Promise<unknown> =>
        mode === 'local' ? local('/entries/' + encodeURIComponent(id), { method: 'DELETE' }) : deleteEntry(id),
    extract: (input: ExtractInput): Promise<Entry> =>
        mode === 'local' ? local('/extract', { method: 'POST', body: JSON.stringify(input) }) : extractEntry(input),
};
