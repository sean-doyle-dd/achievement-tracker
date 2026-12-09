import './App.css';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ClipboardEvent, type DragEvent, type FormEvent, useEffect, useMemo, useState } from 'react';

import { CategoryIcon } from './CategoryIcon';
import { CATEGORIES, type Category, duplicateMessage, type Entry, findDuplicate, MAX_IMAGE_CHARS, normalize, toCSV } from './lib/entry';
import { mode, store } from './lib/store';

type Draft = Partial<Entry> & { isNew: boolean };

const today = () => new Date().toISOString().slice(0, 10);
const fmtDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const fmtMonth = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const safeLink = (u?: string) => (u && /^https:\/\//i.test(u) ? u : '');

/** Shrink a screenshot to a JPEG data URL small enough to fit in one Datadog Datastore row (100 KB). */
async function compressImage(file: File): Promise<string> {
    const bmp = await createImageBitmap(file);
    for (const [maxW, q] of [[1200, 0.72], [1000, 0.65], [850, 0.6], [700, 0.55], [560, 0.5], [440, 0.45]] as const) {
        const scale = Math.min(1, maxW / bmp.width);
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * scale);
        c.height = Math.round(bmp.height * scale);
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#fff'; // transparent PNGs would turn black as JPEG
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(bmp, 0, 0, c.width, c.height);
        const url = c.toDataURL('image/jpeg', q);
        if (url.length <= MAX_IMAGE_CHARS) return url;
    }
    throw new Error('That screenshot is too large to keep.');
}
const firstImage = (files: FileList | File[] | null | undefined) => [...(files ?? [])].find((x) => x.type.startsWith('image/'));

function download(name: string, text: string, type: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Always dark, to match the artifact. Inside Datadog's frame, prefers-color-scheme and the Datadog theme
// input both follow Datadog's own setting, so neither can be trusted to mean "the user wants dark".
const theme = 'dark' as 'light' | 'dark';

/** Backend errors arrive as "Execution failed: Error: <message>\n    at …"; keep just the message. */
const errText = (e: unknown, fallback: string) =>
    (e instanceof Error ? e.message : String(e ?? '')).replace(/^(Execution failed:\s*)?(Error:\s*)?/, '').split(/\n\s*at\s/)[0].trim() || fallback;

function App() {
    const qc = useQueryClient();
    useEffect(() => {
        document.documentElement.style.colorScheme = theme;
        document.documentElement.style.background = document.body.style.background = theme === 'dark' ? '#131117' : '#ffffff';
    }, []);

    const entriesQ = useQuery({ queryKey: ['entries'], queryFn: () => store.list() });
    const entries = useMemo(() => entriesQ.data ?? [], [entriesQ.data]);

    const [filter, setFilter] = useState<Category | ''>('');
    const [link, setLink] = useState('');
    const [shot, setShot] = useState(''); // compressed data URL
    const [draft, setDraft] = useState<Draft | null>(null);
    const [viewing, setViewing] = useState<Entry | null>(null);
    const [msg, setMsg] = useState('');
    const [over, setOver] = useState(false);

    const save = useMutation({
        mutationFn: async (e: Partial<Entry>) => {
            // Instant check against what's on screen; the server checks again before writing.
            const dup = findDuplicate(entries, normalize({ ...e, id: e.id ?? '' }));
            if (dup) throw new Error(duplicateMessage(dup));
            return store.save(e);
        },
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['entries'] }); setDraft(null); setMsg(''); },
    });
    const openDraft = (d: Draft | null) => { save.reset(); remove.reset(); setDraft(d); };
    const remove = useMutation({
        mutationFn: (id: string) => store.remove(id),
        onSuccess: (_r, id) => {
            // Drop it from the list straight away; a refetch right after can still return the row for a moment.
            qc.setQueryData<Entry[]>(['entries'], (old) => (old ?? []).filter((x) => x.id !== id));
            setDraft(null);
            setMsg('Deleted.');
        },
    });
    const fill = useMutation({
        mutationFn: async () => {
            const url = link.trim();
            // In Datadog, Bits reads links only; the screenshot stays in the browser and is attached to the draft.
            if (mode === 'datadog' && !url) throw new Error('SCREENSHOT_ONLY');
            const image = shot && mode === 'local' ? { mediaType: 'image/jpeg', base64: shot.split(',')[1] } : undefined;
            return store.extract({ url: url || undefined, image });
        },
        onSuccess: (e) => {
            openDraft({ ...e, id: undefined, created_at: undefined, image: shot, isNew: true });
            const dup = findDuplicate(entries, { ...e, id: undefined });
            setMsg(dup ? `Heads up: this looks like "${dup.title}" (${dup.date}), which is already logged.` : 'Check the details, then save.');
            setLink('');
            setShot('');
        },
        onError: (e) => {
            setMsg(e instanceof Error && e.message === 'SCREENSHOT_ONLY'
                ? 'Screenshot attached. Bits reads links, not images, so fill in the details below (or add a link and press Fill with Bits).'
                : `${errText(e, 'Could not read that.')} You can add it manually.`);
            openDraft({ link: safeLink(link.trim()), image: shot, isNew: true });
        },
    });

    const pickImage = (files: FileList | File[] | null | undefined) => {
        const f = firstImage(files);
        if (!f) return false;
        compressImage(f).then((url) => { setShot(url); setMsg(''); }, (e) => setMsg(e.message));
        return true;
    };
    const onPaste = (e: ClipboardEvent) => {
        if (draft || !firstImage(e.clipboardData?.files)) return; // the open form handles its own paste
        e.preventDefault();
        pickImage(e.clipboardData.files);
    };
    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        if (!pickImage(e.dataTransfer.files)) setLink(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text') || '');
    };

    const counts = useMemo(() => {
        const c: Partial<Record<Category, number>> = {};
        entries.forEach((e) => { c[e.category] = (c[e.category] ?? 0) + 1; });
        return c;
    }, [entries]);
    const groups = useMemo(() => {
        const list = entries.filter((e) => !filter || e.category === filter).sort((a, b) => b.date.localeCompare(a.date));
        const g: [string, Entry[]][] = [];
        for (const e of list) {
            const m = fmtMonth(e.date);
            const last = g[g.length - 1];
            if (last?.[0] === m) last[1].push(e);
            else g.push([m, [e]]);
        }
        return g;
    }, [entries, filter]);
    const thisYear = entries.filter((e) => e.date.startsWith(String(new Date().getFullYear()))).length;

    return (
        <main className={theme === 'dark' ? 'at is-dark' : 'at'} onPaste={onPaste} style={{ colorScheme: theme }}>
            <header className="at-top">
                <div>
                    <h1>Achievements</h1>
                    <p className="at-mute">
                        {entriesQ.isLoading ? 'Loading…' : entriesQ.isError ? `Could not load entries: ${entriesQ.error instanceof Error ? entriesQ.error.message : 'unknown error'}` : `${entries.length} logged · ${thisYear} this year`}
                    </p>
                </div>
                {mode === 'local' && <span className="at-badge" title="Saved to data/entries.json">Local</span>}
            </header>

            <section
                className={'at-drop' + (over ? ' is-over' : '')}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}
            >
                <form className="at-intake" onSubmit={(e) => { e.preventDefault(); if (link.trim() || shot) fill.mutate(); }}>
                    <label className="at-intake-link">
                        <span className="at-intake-label">Link</span>
                        <input
                            id="link"
                            type="url"
                            value={link}
                            onChange={(e) => setLink(e.target.value)}
                            placeholder="https://… (course, badge, ticket, Slack message)"
                        />
                    </label>
                    <div className="at-intake-shot">
                        <span className="at-intake-label">Screenshot</span>
                        {shot ? (
                            <span className="at-thumb">
                                <img src={shot} alt="Screenshot to attach" />
                                <button type="button" className="at-link" onClick={() => setShot('')}>Remove</button>
                            </span>
                        ) : (
                            <label className="at-shot-slot">
                                Paste, drop or <span className="at-link">choose</span>
                                <input type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files); e.target.value = ''; }} />
                            </label>
                        )}
                    </div>
                    <button className="at-btn is-primary" disabled={fill.isPending || (!link.trim() && !shot)}>
                        {fill.isPending ? 'Reading…' : <><span aria-hidden="true">🐶</span> Fill with Bits</>}
                    </button>
                </form>
                <div className="at-hint">
                    <span>Add a link, a screenshot, or both. Both are saved with the entry.</span>
                    <button className="at-link" onClick={() => { setMsg(''); openDraft({ image: shot, link: safeLink(link.trim()), isNew: true }); setShot(''); setLink(''); }}>Add manually</button>
                </div>
                {msg && <div className="at-note">{msg}</div>}
            </section>

            {draft && (
                <EntryForm
                    key={draft.id ?? 'new'}
                    draft={draft}
                    saving={save.isPending}
                    error={save.error ? errText(save.error, 'Could not save.') : remove.error ? `Delete failed: ${errText(remove.error, 'unknown error')}` : ''}
                    onSave={(e) => save.mutate(e)}
                    onDelete={draft.id ? () => remove.mutate(draft.id!) : undefined}
                    onCancel={() => { openDraft(null); setMsg(''); }}
                    onView={(e) => setViewing(e)}
                />
            )}

            {entries.length > 0 && (
                <div className="at-chips">
                    <button aria-pressed={!filter} onClick={() => setFilter('')}>All <em>{entries.length}</em></button>
                    {(Object.keys(CATEGORIES) as Category[]).filter((k) => counts[k]).map((k) => (
                        <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                            <CategoryIcon category={k} size="sm" />{CATEGORIES[k]} <em>{counts[k]}</em>
                        </button>
                    ))}
                </div>
            )}

            {!entriesQ.isLoading && entries.length === 0 && (
                <div className="at-empty">No achievements yet. Paste a link or drop a screenshot above.</div>
            )}
            {groups.map(([month, list]) => (
                <section key={month}>
                    <div className="at-month">{month}</div>
                    {list.map((e) => (
                        <div
                            key={e.id}
                            className="at-item"
                            role="button"
                            tabIndex={0}
                            title="Edit"
                            onClick={() => openDraft({ ...e, isNew: false })}
                            onKeyDown={(ev) => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) openDraft({ ...e, isNew: false }); }}
                        >
                            <CategoryIcon category={e.category} />
                            <span className="at-item-main">
                                <span className="at-item-title">{e.title}</span>
                                <span className="at-mute">{[CATEGORIES[e.category], e.source].filter(Boolean).join(' · ')}</span>
                            </span>
                            <span className="at-item-side">
                                {e.image && (
                                    <button className="at-shot" title="View screenshot" onClick={(ev) => { ev.stopPropagation(); setViewing(e); }}>
                                        <img src={e.image} alt={`Screenshot for ${e.title}`} />
                                    </button>
                                )}
                                {safeLink(e.link) && (
                                    <a className="at-open" href={safeLink(e.link)} target="_blank" rel="noopener noreferrer" title={e.link} onClick={(ev) => ev.stopPropagation()}>
                                        Open ↗
                                    </a>
                                )}
                                <span className="at-mute at-nowrap">{fmtDay(e.date)}</span>
                            </span>
                        </div>
                    ))}
                </section>
            ))}

            <footer className="at-foot">
                <span>Export:</span>
                <button className="at-link" onClick={() => download(`achievements-${today()}.csv`, toCSV(entries), 'text/csv')}>CSV for Datadog Datastore</button>
                <button className="at-link" onClick={() => download(`achievements-${today()}.json`, JSON.stringify(entries, null, 2), 'application/json')}>JSON backup (with screenshots)</button>
                <label className="at-link">
                    Import JSON
                    <input
                        type="file"
                        accept=".json,application/json"
                        hidden
                        onChange={async (ev) => {
                            const f = ev.target.files?.[0];
                            ev.target.value = '';
                            if (!f) return;
                            setMsg(`Reading ${f.name}…`);
                            try {
                                const raw = JSON.parse(await f.text());
                                const rows = (Array.isArray(raw) ? raw : raw.entries ?? []).map(normalize).filter((e: Entry) => e.title);
                                const fresh = rows.filter((r: Entry) => !entries.some((x) => x.id === r.id) && !findDuplicate(entries, r));
                                let added = 0, skipped = rows.length - fresh.length, failed = 0, error = '';
                                // Chunks of up to 10 rows / ~400 KB, so screenshots don't make one call too big.
                                const chunks: Entry[][] = [];
                                for (const r of fresh) {
                                    const last = chunks[chunks.length - 1];
                                    const size = last ? JSON.stringify(last).length + JSON.stringify(r).length : Infinity;
                                    if (!last || last.length >= 10 || size > 400_000) chunks.push([r]); else last.push(r);
                                }
                                for (const c of chunks) {
                                    setMsg(`Importing ${added + skipped + failed} of ${rows.length}…`);
                                    try {
                                        const res = await store.importMany(c);
                                        added += res.added; skipped += res.skipped; failed += res.failed; error ||= res.error ?? '';
                                    } catch (err) {
                                        failed += c.length; error ||= err instanceof Error ? err.message : String(err);
                                    }
                                }
                                qc.invalidateQueries({ queryKey: ['entries'] });
                                setMsg([`Imported ${added} of ${rows.length}.`, skipped && `Skipped ${skipped} already logged.`,
                                    failed && `${failed} failed${error ? `: ${error}` : '.'}`].filter(Boolean).join(' '));
                            } catch {
                                setMsg("That file isn't a valid achievements export.");
                            }
                        }}
                    />
                </label>
            </footer>

            {viewing?.image && <Lightbox entry={viewing} onClose={() => setViewing(null)} />}
        </main>
    );
}

function Lightbox({ entry, onClose }: { entry: Entry; onClose: () => void }) {
    useEffect(() => {
        const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', k);
        return () => window.removeEventListener('keydown', k);
    }, [onClose]);
    return (
        <div className="at-lightbox" role="dialog" aria-label={`Screenshot for ${entry.title}`} onClick={onClose}>
            <figure onClick={(e) => e.stopPropagation()}>
                <img src={entry.image} alt={`Screenshot for ${entry.title}`} />
                <figcaption>
                    <span>{entry.title}</span>
                    <span className="at-row">
                        {safeLink(entry.link) && <a className="at-btn" href={safeLink(entry.link)} target="_blank" rel="noopener noreferrer">Open link ↗</a>}
                        <button className="at-btn" onClick={onClose}>Close</button>
                    </span>
                </figcaption>
            </figure>
        </div>
    );
}

function EntryForm(props: {
    draft: Draft;
    saving: boolean;
    error: string;
    onSave: (e: Partial<Entry>) => void;
    onDelete?: () => void;
    onCancel: () => void;
    onView: (e: Entry) => void;
}) {
    const { draft } = props;
    const [f, setF] = useState({
        title: draft.title ?? '',
        category: (draft.category ?? 'learning') as Category,
        date: draft.date ?? today(),
        source: draft.source ?? '',
        link: draft.link ?? '',
        notes: draft.notes ?? '',
        image: draft.image ?? '',
    });
    const [sure, setSure] = useState(false);
    const [imgErr, setImgErr] = useState('');
    const [over, setOver] = useState(false);
    const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
    const addImage = (files: FileList | File[] | null | undefined) => {
        const file = firstImage(files);
        if (!file) return false;
        compressImage(file).then((image) => { setF((p) => ({ ...p, image })); setImgErr(''); }, (e) => setImgErr(e.message));
        return true;
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        props.onSave({ ...draft, ...f, id: draft.id });
    };
    const link = safeLink(f.link);

    return (
        <form
            className="at-form"
            onSubmit={submit}
            onKeyDown={(e) => e.key === 'Escape' && props.onCancel()}
            onPaste={(e) => { if (addImage(e.clipboardData?.files)) e.preventDefault(); }}
        >
            <label className="full">Achievement *<input id="e-title" required autoFocus value={f.title} onChange={set('title')} placeholder="e.g. Datadog Fundamentals certification" /></label>
            <label>Type
                <span className="at-form-type">
                    <CategoryIcon category={f.category} />
                    <select id="e-cat" value={f.category} onChange={set('category')}>
                        {(Object.keys(CATEGORIES) as Category[]).map((k) => <option key={k} value={k}>{CATEGORIES[k]}</option>)}
                    </select>
                </span>
            </label>
            <label>Date *<input id="e-date" type="date" required value={f.date} onChange={set('date')} /></label>
            <label>From / issuer<input id="e-src" value={f.source} onChange={set('source')} placeholder="Credly, Bits of Learning, customer…" /></label>
            <label>Link<input id="e-link" type="url" value={f.link} onChange={set('link')} placeholder="https://… (course, badge, ticket)" /></label>
            <label className="full">Notes<textarea id="e-notes" value={f.notes} onChange={set('notes')} placeholder="What it was and why it mattered" /></label>
            <div className="full at-form-shot">
                <span className="at-intake-label">Screenshot</span>
                {f.image ? (
                    <span className="at-form-shot-row">
                        <button type="button" className="at-shot is-lg" title="View full size" onClick={() => props.onView(normalize({ ...draft, ...f }))}>
                            <img src={f.image} alt="Screenshot" />
                        </button>
                        <label className="at-link">
                            Replace
                            <input type="file" accept="image/*" hidden onChange={(e) => { addImage(e.target.files); e.target.value = ''; }} />
                        </label>
                        <button type="button" className="at-link" onClick={() => setF({ ...f, image: '' })}>Remove</button>
                    </span>
                ) : (
                    <label
                        className={over ? 'at-shot-slot is-wide is-over' : 'at-shot-slot is-wide'}
                        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                        onDragLeave={() => setOver(false)}
                        onDrop={(e) => { e.preventDefault(); setOver(false); addImage(e.dataTransfer.files); }}
                    >
                        Add a screenshot: paste, drop or <span className="at-link">choose</span>
                        <input type="file" accept="image/*" hidden onChange={(e) => { addImage(e.target.files); e.target.value = ''; }} />
                    </label>
                )}
                {imgErr && <span className="at-mute">{imgErr}</span>}
            </div>
            {props.error && <div className="full at-form-error" role="alert">{props.error}</div>}
            <div className="at-form-ft">
                <div className="at-row">
                    {props.onDelete && (
                        <button type="button" className="at-btn is-danger" onClick={() => (sure ? props.onDelete!() : setSure(true))}>
                            {sure ? 'Click again to delete' : 'Delete'}
                        </button>
                    )}
                    {link && <a className="at-btn" href={link} target="_blank" rel="noopener noreferrer">Open link ↗</a>}
                </div>
                <div className="at-row">
                    <button type="button" className="at-btn" onClick={props.onCancel}>Cancel</button>
                    <button className="at-btn is-primary" disabled={props.saving}>{draft.isNew ? 'Save' : 'Update'}</button>
                </div>
            </div>
        </form>
    );
}

export default App;
