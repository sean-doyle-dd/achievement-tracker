/**
 * Comments on entries, kept in their own Datastore (COMMENTS_DATASTORE_ID). Your manager gets editor
 * access to this one and viewer access to the entries Datastore, so they can comment but not change entries.
 */
import { bulkDeleteDatastoreItems, listDatastoreItems, putDatastoreItem } from '@datadog/action-catalog/dd/apps_datastore';

import { COMMENTS_DATASTORE_ID } from './lib/config';
import { type Comment, normalizeComment } from './lib/entry';

function datastoreId() {
    if (!COMMENTS_DATASTORE_ID) throw new Error('Comments are not set up (COMMENTS_DATASTORE_ID in src/lib/config.ts).');
    return COMMENTS_DATASTORE_ID;
}

type Item = { attributes?: { value?: Record<string, unknown>; primary_column_name?: string }; value?: Record<string, unknown>; primary_column_name?: string };

/** A stored comment and the Datastore key it lives under (Datastores with generated keys may use another column). */
function toRow(raw: unknown): { comment: Comment; key: string } {
    const i = (raw ?? {}) as Item;
    const value = (i.attributes?.value ?? i.value ?? i) as Record<string, unknown>;
    const keyColumn = i.attributes?.primary_column_name ?? i.primary_column_name ?? 'id';
    const key = String(value[keyColumn] ?? value.id ?? '');
    return { comment: normalizeComment({ ...value, id: value.id ?? key }), key };
}

async function listRows() {
    const out: { comment: Comment; key: string }[] = [];
    for (let offset = 0; offset < 5000; offset += 100) {
        const res = await listDatastoreItems({ inputs: { datastoreId: datastoreId(), limit: 100, offset } });
        const items = res.items ?? [];
        out.push(...items.map(toRow).filter((r) => r.comment.entry_id));
        if (items.length < 100) break;
    }
    return out;
}

export async function listComments(): Promise<Comment[]> {
    if (!COMMENTS_DATASTORE_ID) return [];
    return (await listRows()).map((r) => r.comment).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * Datastores created with "automatic key generation" refuse rows that carry their own key. Try with our id;
 * if refused, store it without and let the Datastore generate one (the page reloads comments after a write).
 */
const AUTO_KEY = /key auto-generation is enabled/i;
const errMessage = (e: unknown): string => {
    if (e instanceof Error) return e.message + ' ' + errMessage((e as { cause?: unknown }).cause ?? '');
    if (e && typeof e === 'object') { try { return JSON.stringify(e); } catch { return String(e); } }
    return String(e ?? '');
};

export async function addComment(raw: Record<string, unknown>): Promise<Comment> {
    const c = normalizeComment({ ...raw, id: undefined, created_at: undefined });
    if (!c.entry_id) throw new Error('Missing entry');
    if (!c.text && !c.reaction) throw new Error('Write a comment first.');
    try {
        await putDatastoreItem({ inputs: { datastoreId: datastoreId(), item: { ...c }, overwrite: false } });
    } catch (e) {
        if (!AUTO_KEY.test(errMessage(e))) throw e;
        const item: Record<string, unknown> = { ...c };
        delete item.id;
        await putDatastoreItem({ inputs: { datastoreId: datastoreId(), item, overwrite: false } });
    }
    return c;
}

export async function deleteComment(id: string): Promise<void> {
    if (typeof id !== 'string' || !id) throw new Error('Missing id');
    const keys = (await listRows()).filter((r) => r.comment.id === id || r.key === id).map((r) => r.key).filter(Boolean);
    await bulkDeleteDatastoreItems({ inputs: { datastoreId: datastoreId(), itemKeys: keys.length ? keys : [id] } });
}
