import './App.css';

import { Modal } from '@datadog/druids/dialogs/Modal';
import { Button } from '@datadog/druids/form/Button';
import { Select } from '@datadog/druids/form/Select';
import { HorizontalSeparator } from '@datadog/druids/layout/HorizontalSeparator';
import { MessageBox } from '@datadog/druids/misc/MessageBox';
import { CommentIcon } from '@datadog/druids/icons/Comment';
import { BellIcon } from '@datadog/druids/icons/Bell';
import { ProminentTabList } from '@datadog/druids/nav/ProminentTabList';
import { Badge } from '@datadog/druids/pills/Badge';
import { Text } from '@datadog/druids/typography/Text';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';

import { CATEGORY_ICONS } from './CategoryIcon';
import { CredlySync } from './components/CredlySync';
import { EntryFormModal } from './components/EntryFormModal';
import { EntryList } from './components/EntryList';
import { type Draft, QuickAdd } from './components/QuickAdd';
import { ReviewSummary } from './components/ReviewSummary';
import { CATEGORIES, type Category, duplicateMessage, type Entry, fillBlanks, findDuplicate, normalize, toCSV } from './lib/entry';
import { currentPeriod, inPeriod, isPeriod, listPeriods, type PeriodId, periodLabel } from './lib/period';
import { commentsEnabled, mode, store } from './lib/store';
import { download, errText, isPermissionError, today } from './lib/ui';
import { useHashState } from './lib/useHashState';
import { useSeenComments } from './lib/useSeenComments';

type Tab = 'timeline' | 'review';
// DRUIDS needs a stable tabs array (it re-measures on change).
const TABS: { label: string; value: Tab }[] = [{ label: 'Timeline', value: 'timeline' }, { label: 'Review summary', value: 'review' }];

function App() {
    const qc = useQueryClient();
    const [hash, setHash] = useHashState();
    const period: PeriodId | 'all' = hash.period === 'all' ? 'all' : isPeriod(hash.period ?? '') ? (hash.period as PeriodId) : currentPeriod();
    const tab: Tab = hash.tab === 'review' ? 'review' : 'timeline';
    const [denied, setDenied] = useState(false); // a write came back "forbidden": this viewer can only read
    // Viewers without write access to entries (your manager) are always in manager view.
    const accessQ = useQuery({ queryKey: ['canEdit'], queryFn: () => store.canEdit(), staleTime: Infinity, retry: false });
    const isViewer = accessQ.data === false || denied;
    const readOnly = hash.view === 'manager' || isViewer || accessQ.isPending; // hide add/edit until access is known
    const managerView = hash.view === 'manager' || isViewer;

    const entriesQ = useQuery({ queryKey: ['entries'], queryFn: () => store.list() });
    const commentsQ = useQuery({ queryKey: ['comments'], queryFn: () => store.comments(), enabled: commentsEnabled });
    const entries = useMemo(() => entriesQ.data ?? [], [entriesQ.data]);
    const comments = useMemo(() => commentsQ.data ?? [], [commentsQ.data]);

    const { newComments, newEntryIds, markSeen, markAllSeen } = useSeenComments(comments);
    const [filter, setFilter] = useState<Category | 'all' | 'feedback' | 'new'>('all');
    const [draft, setDraft] = useState<Draft | null>(null);
    const [note, setNote] = useState('');
    const [viewing, setViewing] = useState<{ image: string; title: string } | null>(null);
    const [msg, setMsg] = useState('');
    const importRef = useRef<HTMLInputElement>(null);

    const inScope = useMemo(() => (period === 'all' ? entries : entries.filter((e) => inPeriod(e.date, period))), [entries, period]);
    const withFeedback = useMemo(() => new Set(comments.map((c) => c.entry_id)), [comments]);
    const shown = filter === 'all' ? inScope : filter === 'feedback' ? inScope.filter((e) => withFeedback.has(e.id)) : filter === 'new' ? entries.filter((e) => newEntryIds.has(e.id)) : inScope.filter((e) => e.category === filter);
    const periods = useMemo(() => listPeriods(entries.map((e) => e.date)), [entries]);
    const periodName = period === 'all' ? 'all time' : periodLabel(period);

    const onWriteError = (e: unknown) => { if (isPermissionError(e)) setDenied(true); };
    const save = useMutation({
        mutationFn: async (e: Partial<Entry>) => {
            // Instant check against what's on screen; the server checks again before writing.
            const dup = findDuplicate(entries, normalize({ ...e, id: e.id ?? '' }));
            if (dup) throw new Error(duplicateMessage(dup));
            return store.save(e);
        },
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['entries'] }); setDraft(null); },
        onError: onWriteError,
    });
    // One-click star on a timeline row: saves just the flag, no form.
    const star = useMutation({
        mutationFn: (e: Entry) => store.save({ ...e, highlight: !e.highlight }),
        onMutate: (e) => qc.setQueryData<Entry[]>(['entries'], (old) => (old ?? []).map((x) => (x.id === e.id ? { ...x, highlight: !x.highlight } : x))),
        onSettled: () => qc.invalidateQueries({ queryKey: ['entries'] }),
        onError: (err) => { onWriteError(err); setMsg(`Could not star: ${errText(err, 'unknown error')}`); },
    });
    const remove = useMutation({
        mutationFn: (id: string) => store.remove(id),
        onSuccess: (_r, id) => {
            // Drop it from the list straight away; a refetch right after can still return the row for a moment.
            qc.setQueryData<Entry[]>(['entries'], (old) => (old ?? []).filter((x) => x.id !== id));
            setDraft(null);
            setMsg('Deleted.');
        },
        onError: onWriteError,
    });
    const openDraft = (d: Draft | null, n = '') => {
        if (draft?.id) markSeen(draft.id); // closing: comments added while it was open aren't new either
        if (d?.id) markSeen(d.id);
        save.reset(); remove.reset(); setDraft(d); setNote(n);
    };

    const importJson = async (f: File) => {
        setMsg(`Reading ${f.name}…`);
        try {
            const raw = JSON.parse(await f.text());
            const rows = (Array.isArray(raw) ? raw : raw.entries ?? []).map(normalize).filter((e: Entry) => e.title);
            // Send new rows, and rows that would fill blanks on an entry already logged (e.g. impact lines).
            const fresh = rows.filter((r: Entry) => {
                const match = entries.find((x) => x.id === r.id) ?? findDuplicate(entries, r);
                return !match || fillBlanks(match, r);
            });
            let added = 0, updated = 0, skipped = rows.length - fresh.length, failed = 0, error = '';
            // Chunks of up to 10 rows / ~400 KB, so screenshots don't make one call too big.
            const chunks: Entry[][] = [];
            for (const r of fresh) {
                const last = chunks[chunks.length - 1];
                const size = last ? JSON.stringify(last).length + JSON.stringify(r).length : Infinity;
                if (!last || last.length >= 10 || size > 400_000) chunks.push([r]); else last.push(r);
            }
            for (const c of chunks) {
                setMsg(`Importing ${added + updated + skipped + failed} of ${rows.length}…`);
                try {
                    const res = await store.importMany(c);
                    added += res.added; updated += res.updated ?? 0; skipped += res.skipped; failed += res.failed; error ||= res.error ?? '';
                } catch (err) {
                    failed += c.length; error ||= errText(err, 'unknown error');
                }
            }
            qc.invalidateQueries({ queryKey: ['entries'] });
            setMsg([`Added ${added} of ${rows.length}.`, updated && `Filled in missing details on ${updated} already logged.`, skipped && `Skipped ${skipped} already logged.`,
                failed && `${failed} failed${error ? `: ${error}` : '.'}`].filter(Boolean).join(' '));
        } catch {
            setMsg("That file isn't a valid achievements export.");
        }
    };

    const periodOptions = [...periods.map((p) => ({ label: periodLabel(p), value: p as string })), { label: 'All time', value: 'all' }];
    const counts = (k: Category) => inScope.filter((e) => e.category === k).length;
    const filterOptions = [
        { label: 'All', count: inScope.length, value: 'all' as Category | 'all' | 'feedback' | 'new', icon: undefined as typeof CommentIcon | undefined },
        ...(Object.keys(CATEGORIES) as Category[]).filter((k) => counts(k)).map((k) => ({ label: CATEGORIES[k], count: counts(k), value: k as Category | 'all' | 'feedback' | 'new', icon: CATEGORY_ICONS[k] })),
    ];
    const feedbackCount = inScope.filter((e) => withFeedback.has(e.id)).length;
    if (feedbackCount) filterOptions.push({ label: 'Manager feedback', count: feedbackCount, value: 'feedback', icon: CommentIcon });
    if (newEntryIds.size) filterOptions.push({ label: 'New', count: newEntryIds.size, value: 'new', icon: BellIcon });

    return (
        <main className="at">
            <header className="at-head">
                <div>
                    <div className="at-row">
                        <Text as="h1" size="inherit" weight="bold" className="at-title">Achievements</Text>
                        {mode === 'local' && <Badge label="Local" size="sm" title="Saved to data/*.json on this laptop" />}
                        {managerView && <Badge label="Manager view" size="sm" />}
                    </div>
                    <Text size="sm" variant="secondary">
                        {entriesQ.isLoading ? 'Loading…' : entriesQ.isError ? `Could not load entries: ${errText(entriesQ.error, 'unknown error')}`
                            : [`${inScope.length} logged in ${periodName}`, period !== 'all' && `${entries.length} all time`,
                                commentsEnabled && withFeedback.size > 0 && `${withFeedback.size} with manager feedback`].filter(Boolean).join(' · ')}
                    </Text>
                </div>
                <div style={{ minWidth: 220 }}>
                    <Select
                        options={periodOptions}
                        value={periodOptions.find((o) => o.value === period)}
                        onChange={(o: unknown) => { const v = (o as { value?: string } | null)?.value; if (v) setHash({ period: v === currentPeriod() ? undefined : v }); }}
                        clearable={false}
                        searchable={false}
                        isFullWidth
                        aria-label="Performance period"
                    />
                </div>
            </header>


            {isViewer ? (
                <MessageBox marginBottom="md">
                    Manager view: browse the timeline and the review summary, and open any entry to comment or endorse it. Entries can only be changed by their owner.
                </MessageBox>
            ) : hash.view === 'manager' && (
                <MessageBox marginBottom="md" isDismissible onDismiss={() => setHash({ view: undefined })}>
                    Preview of what your manager sees. They get this view automatically: with Viewer access on the entries Datastore they can't add or edit, only comment and endorse.
                </MessageBox>
            )}

            {newComments.length > 0 && !managerView && (
                <div className="at-newbar">
                    <div className="at-spread">
                        <Text size="sm"><strong>{newComments.length} new from your manager:</strong>{' '}
                            {newComments.filter((c) => c.text).length} comment{newComments.filter((c) => c.text).length === 1 ? '' : 's'}
                            {newComments.some((c) => c.reaction) ? ` and ${newComments.filter((c) => c.reaction).length} endorsement${newComments.filter((c) => c.reaction).length === 1 ? '' : 's'}` : ''} on {newEntryIds.size} entr{newEntryIds.size === 1 ? 'y' : 'ies'} since you last looked.
                        </Text>
                        <div className="at-row">
                            <Button size="sm" isPrimary label="Show them" onClick={() => { setHash({ tab: undefined }); setFilter('new'); }} />
                            <Button size="sm" isNaked label="Mark all read" onClick={() => { markAllSeen(); if (filter === 'new') setFilter('all'); }} />
                        </div>
                    </div>
                </div>
            )}
            {!readOnly && (
                <>
                    <QuickAdd entries={entries} onDraft={(d, n) => openDraft(d, n)}>
                        <CredlySync />
                    </QuickAdd>
                </>
            )}
            {msg && <MessageBox marginTop="sm" isDismissible onDismiss={() => setMsg('')}>{msg}</MessageBox>}

            <ProminentTabList<Tab>
                marginTop="xl"
                tabs={TABS}
                impact="low"
                selectedTab={tab}
                onTabChange={(t) => setHash({ tab: t === 'timeline' ? undefined : t })}
            />

            {tab === 'timeline' ? (
                <>
                    {inScope.length > 0 && (
                        <div className="at-chips" role="group" aria-label="Filter">
                            {filterOptions.map((o) => (
                                <Button key={o.value} size="sm" isBorderless={filter !== o.value} icon={o.icon} onClick={() => setFilter(o.value)}
                                    label={`${o.label} ${o.count}`} ariaAttrs={{ 'aria-pressed': filter === o.value }} />
                            ))}
                        </div>
                    )}
                    <EntryList
                        entries={shown}
                        comments={comments}
                        newEntryIds={newEntryIds}
                        emptyText={entries.length ? `Nothing logged for ${periodName}.` : 'Paste a link, some text or a screenshot above, or sync your Credly badges.'}
                        onOpen={(e) => openDraft({ ...e, isNew: false })}
                        onView={(image, title) => setViewing({ image, title })}
                        onStar={readOnly ? undefined : (e) => star.mutate(e)}
                    />
                </>
            ) : (
                <ReviewSummary label={periodName} slug={period} entries={inScope} comments={comments} onOpen={(e) => openDraft({ ...e, isNew: false })} />
            )}

            <HorizontalSeparator marginTop="xl" marginBottom="md" />
            <footer className="at-row">
                <Text size="sm" variant="secondary">Export:</Text>
                <Button size="sm" isNaked onClick={() => download(`achievements-${today()}.csv`, toCSV(entries), 'text/csv')} label="CSV" />
                <Button size="sm" isNaked onClick={() => download(`achievements-${today()}.json`, JSON.stringify(entries, null, 2), 'application/json')} label="JSON backup (with screenshots)" />
                {!readOnly && (
                    <>
                        <Button size="sm" isNaked onClick={() => importRef.current?.click()} label="Import JSON" />
                        <input ref={importRef} type="file" accept=".json,application/json" hidden
                            onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) importJson(f); }} />
                    </>
                )}
                <span style={{ flex: 1 }} />
                {!isViewer && (
                    <Button size="sm" isNaked onClick={() => setHash({ view: hash.view === 'manager' ? undefined : 'manager' })} label={hash.view === 'manager' ? 'Exit manager view' : 'Preview manager view'} />
                )}
            </footer>

            {draft && (
                <EntryFormModal
                    key={draft.id ?? 'new'}
                    draft={draft}
                    note={note}
                    readOnly={readOnly}
                    comments={commentsEnabled ? comments : null}
                    saving={save.isPending}
                    error={save.error ? errText(save.error, 'Could not save.') : remove.error ? `Delete failed: ${errText(remove.error, 'unknown error')}` : ''}
                    onSave={(e) => save.mutate(e)}
                    onDelete={draft.id ? () => remove.mutate(draft.id!) : undefined}
                    onClose={() => openDraft(null)}
                    onView={(image, title) => setViewing({ image, title })}
                />
            )}
            {viewing && (
                <Modal isOpen onClose={() => setViewing(null)} title={viewing.title || 'Screenshot'} size="lg">
                    <img className="at-shot-full" src={viewing.image} alt={`Screenshot for ${viewing.title}`} />
                </Modal>
            )}
        </main>
    );
}

export default App;
