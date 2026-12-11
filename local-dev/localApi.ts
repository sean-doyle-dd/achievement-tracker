/**
 * Laptop-only API (vite dev server, never built or uploaded).
 * Stores entries in data/entries.json and runs "Fill with Bits" through the Claude Code CLI
 * (`claude -p`), so your Claude login or CLAUDE_CODE_OAUTH_TOKEN works without an API key.
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Plugin } from 'vite';

import { CREDLY_USER, type CredlyPage, credlyToEntries, credlyUrl } from '../src/lib/credly';
import { type Comment, duplicateMessage, type Entry, fillBlanks, findDuplicate, isReservedId, MAX_ROW_CHARS, normalize, normalizeComment, normalizeSettings, type Settings } from '../src/lib/entry';
import { buildPrompt, type ExtractInput, SCHEMA } from '../src/lib/extractRequest';

const FILE = path.resolve(__dirname, '../data/entries.json');
const COMMENTS_FILE = path.resolve(__dirname, '../data/comments.json');
const SETTINGS_FILE = path.resolve(__dirname, '../data/settings.json');
const TIMEOUT_MS = 120_000;
// Variables a parent Claude Code session sets; a nested `claude -p` that inherits them can attach to it.
const PARENT_VARS = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_CHILD_SESSION',
    'CLAUDE_CODE_MESSAGING_SOCKET', 'CLAUDE_CODE_MESSAGING_TOKEN', 'CLAUDE_CODE_SESSION_ATTENDED', 'CLAUDE_PID', 'CLAUDE_EFFORT'];
const NO_LOGIN = 'The claude CLI isn\'t logged in. Run `claude setup-token` and export CLAUDE_CODE_OAUTH_TOKEN, or run `claude` and /login, then restart the dev server.';

class HttpError extends Error {
    constructor(public status: number, message: string) { super(message); }
}

async function load(): Promise<Entry[]> {
    try {
        return (JSON.parse(await readFile(FILE, 'utf8')) as Record<string, unknown>[]).map(normalize);
    } catch {
        return [];
    }
}
async function writeJson(file: string, data: unknown) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(data, null, 2));
    await rename(file + '.tmp', file); // atomic replace
}
const store = (entries: Entry[]) => writeJson(FILE, entries);
async function readJson<T>(file: string, fallback: T): Promise<T> {
    try { return JSON.parse(await readFile(file, 'utf8')) as T; } catch { return fallback; }
}
const loadComments = async () => (await readJson<Record<string, unknown>[]>(COMMENTS_FILE, [])).map(normalizeComment);
const loadSettings = async (): Promise<Settings> => normalizeSettings(await readJson(SETTINGS_FILE, {}));

/** Same rules as importEntries in entries.backend.ts: skip duplicates, fail rows that can't be stored. */
async function importRows(raw: Record<string, unknown>[]) {
    const seen = await load();
    let added = 0, updated = 0, skipped = 0, failed = 0;
    for (const r of raw) {
        const e = normalize({ ...r, updated_at: (r.updated_at as string) || new Date().toISOString() });
        if (!e.title || isReservedId(e.id) || JSON.stringify(e).length > MAX_ROW_CHARS) { failed++; continue; }
        const match = seen.find((x) => x.id === e.id) ?? findDuplicate(seen, e);
        if (!match) { seen.push(e); added++; continue; }
        const filled = fillBlanks(match, e);
        if (!filled) { skipped++; continue; }
        Object.assign(match, filled, { updated_at: new Date().toISOString() });
        updated++;
    }
    if (added || updated) await store(seen);
    return { added, updated, skipped, failed };
}

/** Laptop-only Credly read. In Datadog the same feed is read through the HTTP action (entries.backend.ts). */
async function syncCredlyLocal(user: string) {
    const name = (user || (await loadSettings()).credlyUser).trim();
    if (!CREDLY_USER.test(name)) throw new HttpError(400, 'Set your Credly username first (the part after credly.com/users/).');
    const found: Entry[] = [];
    for (let page = 1; page <= 10; page++) {
        const r = await fetch(credlyUrl(name, page), { headers: { accept: 'application/json' } });
        if (!r.ok) throw new HttpError(502, r.status === 404 ? `No public Credly profile called "${name}".` : `Credly returned ${r.status}.`);
        const body = (await r.json()) as CredlyPage;
        found.push(...credlyToEntries(body));
        if (page >= (body.metadata?.total_pages ?? 1)) break;
    }
    return { ...(await importRows(found)), found: found.length };
}
async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
    let s = '';
    for await (const c of req) s += c;
    return s ? JSON.parse(s) : {};
}
function send(res: ServerResponse, status: number, data: unknown) {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(data));
}

let workdir: Promise<string> | null = null;

/** One `claude -p` call: no settings, MCP, hooks or sessions; only WebFetch (for public links). */
async function extractWithCli(input: ExtractInput): Promise<Record<string, unknown>> {
    workdir ??= mkdtemp(path.join(tmpdir(), 'achievements-claude-'));
    const cwd = await workdir;
    const tools = input.url && !input.text ? 'WebFetch' : ''; // pasted text replaces fetching a sign-in page
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
        '--model', 'claude-opus-5-5', '--effort', 'low', '--json-schema', JSON.stringify(SCHEMA),
        '--tools', tools, ...(tools ? ['--allowedTools', tools] : []),
        '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', '--disable-slash-commands'];
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !PARENT_VARS.includes(k)));
    env.DISABLE_AUTOUPDATER ??= '1';
    env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC ??= '1';

    const content: unknown[] = [];
    if (input.image) content.push({ type: 'image', source: { type: 'base64', media_type: input.image.mediaType, data: input.image.base64 } });
    content.push({ type: 'text', text: buildPrompt(input, new Date().toISOString().slice(0, 10)) });

    return new Promise((resolve, reject) => {
        let proc;
        try {
            proc = spawn(process.env.CLAUDE_CLI_PATH || 'claude', args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
        } catch {
            return reject(new HttpError(503, 'The claude CLI isn\'t installed.'));
        }
        const timer = setTimeout(() => proc.kill('SIGKILL'), TIMEOUT_MS);
        let out = '', err = '';
        proc.stdout.on('data', (d) => { out += d; });
        proc.stderr.on('data', (d) => { err += d; });
        proc.on('error', () => { clearTimeout(timer); reject(new HttpError(503, 'The claude CLI isn\'t installed.')); });
        proc.on('close', (code, signal) => {
            clearTimeout(timer);
            if (signal === 'SIGKILL') return reject(new HttpError(504, 'Claude took too long. Try again.'));
            const result = out.split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } })
                .filter((e) => e?.type === 'result').pop();
            const detail = `${result?.result ?? ''} ${err}`.toLowerCase();
            if (!result || result.is_error || result.subtype !== 'success') {
                if (/not logged in|\/login|oauth|authentication|401|unauthorized|invalid api key/.test(detail)) return reject(new HttpError(401, NO_LOGIN));
                if (/rate limit|usage limit|429/.test(detail)) return reject(new HttpError(429, 'Your Claude subscription is rate-limited right now. Wait and retry.'));
                return reject(new HttpError(502, `The claude CLI failed (${code}): ${(result?.result || err).toString().trim().slice(0, 300) || 'no output'}`));
            }
            if (result.stop_reason === 'refusal') return reject(new HttpError(502, 'Claude declined to read this.'));
            if (result.structured_output) return resolve(result.structured_output);
            try {
                resolve(JSON.parse(String(result.result).replace(/^```(json)?|```$/g, '').trim()));
            } catch {
                reject(new HttpError(502, 'Claude didn\'t return the entry in the expected format. Try again.'));
            }
        });
        proc.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n');
    });
}

export function localApi(): Plugin {
    return {
        name: 'achievements-local-api',
        apply: 'serve',
        configureServer(server) {
            server.middlewares.use('/__local', async (req, res) => {
                try {
                    const url = req.url ?? '/';
                    if (url === '/entries' && req.method === 'GET') return send(res, 200, await load());
                    if (url === '/entries' && req.method === 'PUT') {
                        const e = normalize({ ...(await body(req)), updated_at: new Date().toISOString() });
                        if (!e.title) return send(res, 400, { error: 'Title is required' });
                        // Same limit as a Datadog Datastore row, so anything that saves here also saves there.
                        if (JSON.stringify(e).length > MAX_ROW_CHARS) return send(res, 413, { error: 'This entry is over the 100 KB Datastore row limit. Use a smaller screenshot or shorter notes.' });
                        const existing = await load();
                        const dup = findDuplicate(existing, e);
                        if (dup) return send(res, 409, { error: duplicateMessage(dup), duplicateId: dup.id });
                        await store([...existing.filter((x) => x.id !== e.id), e]);
                        return send(res, 200, e);
                    }
                    if (url.startsWith('/entries/') && req.method === 'DELETE') {
                        const id = decodeURIComponent(url.slice('/entries/'.length));
                        await store((await load()).filter((x) => x.id !== id));
                        return send(res, 200, { ok: true });
                    }
                    if (url === '/import' && req.method === 'POST') {
                        const rows = await body(req);
                        if (!Array.isArray(rows)) return send(res, 400, { error: 'Expected a list of entries' });
                        return send(res, 200, await importRows(rows));
                    }
                    if (url === '/settings' && req.method === 'GET') return send(res, 200, await loadSettings());
                    if (url === '/settings' && req.method === 'PUT') {
                        const s = normalizeSettings(await body(req));
                        await writeJson(SETTINGS_FILE, s);
                        return send(res, 200, s);
                    }
                    if (url === '/credly' && req.method === 'POST') {
                        const { user } = (await body(req)) as { user?: string };
                        return send(res, 200, await syncCredlyLocal(typeof user === 'string' ? user : ''));
                    }
                    if (url === '/comments' && req.method === 'GET') return send(res, 200, await loadComments());
                    if (url === '/comments' && req.method === 'POST') {
                        const c: Comment = normalizeComment({ ...(await body(req)), id: undefined, created_at: undefined });
                        if (!c.entry_id || (!c.text && !c.reaction)) return send(res, 400, { error: 'Write a comment first.' });
                        await writeJson(COMMENTS_FILE, [...(await loadComments()), c]);
                        return send(res, 200, c);
                    }
                    if (url.startsWith('/comments/') && req.method === 'DELETE') {
                        const id = decodeURIComponent(url.slice('/comments/'.length));
                        await writeJson(COMMENTS_FILE, (await loadComments()).filter((c) => c.id !== id));
                        return send(res, 200, { ok: true });
                    }
                    if (url === '/extract' && req.method === 'POST') {
                        const input = (await body(req)) as ExtractInput;
                        const parsed = await extractWithCli(input);
                        return send(res, 200, normalize({ ...parsed, link: input.url ?? '' }));
                    }
                    send(res, 404, { error: 'Not found' });
                } catch (err) {
                    if (err instanceof HttpError) return send(res, err.status, { error: err.message });
                    send(res, 500, { error: err instanceof Error ? err.message : 'Error' });
                }
            });
        },
    };
}
