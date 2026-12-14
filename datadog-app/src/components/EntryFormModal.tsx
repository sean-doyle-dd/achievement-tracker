import { Modal } from '@datadog/druids/dialogs/Modal';
import { Button } from '@datadog/druids/form/Button';
import { InputText } from '@datadog/druids/form/InputText';
import { Select } from '@datadog/druids/form/Select';
import { TextArea } from '@datadog/druids/form/TextArea';
import { AiIcon } from '@datadog/druids/icons/Ai';
import { ExternalLinkIcon } from '@datadog/druids/icons/ExternalLink';
import { StarEmptyIcon } from '@datadog/druids/icons/StarEmpty';
import { StarFilledIcon } from '@datadog/druids/icons/StarFilled';
import { TrashIcon } from '@datadog/druids/icons/Trash';
import { HorizontalSeparator } from '@datadog/druids/layout/HorizontalSeparator';
import { MessageBox } from '@datadog/druids/misc/MessageBox';
import { Text } from '@datadog/druids/typography/Text';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useRef, useState } from 'react';

import { CATEGORIES, type Category, type Comment, type Entry } from '../lib/entry';
import { store } from '../lib/store';
import { compressImage, errText, firstImage, safeLink, today } from '../lib/ui';
import { CommentThread } from './CommentThread';
import type { Draft } from './QuickAdd';

const CATEGORY_OPTIONS = (Object.keys(CATEGORIES) as Category[]).map((k) => ({ label: CATEGORIES[k], value: k }));

const Field = ({ label, full, children }: { label: string; full?: boolean; children: ReactNode }) => (
    <label className={'at-field' + (full ? ' is-full' : '')}>
        <Text size="sm" weight="bold">{label}</Text>
        {children}
    </label>
);

export function EntryFormModal(props: {
    draft: Draft;
    note: string;
    readOnly: boolean;
    comments: Comment[] | null; // null = comments are off
    saving: boolean;
    error: string;
    onSave: (e: Partial<Entry>) => void;
    onDelete?: () => void;
    onClose: () => void;
    onView: (image: string, title: string) => void;
}) {
    const { draft, readOnly } = props;
    const [f, setF] = useState({
        title: draft.title ?? '',
        category: (draft.category ?? 'learning') as Category,
        date: draft.date ?? today(),
        source: draft.source ?? '',
        link: draft.link ?? '',
        notes: draft.notes ?? '',
        impact: draft.impact ?? '',
        image: draft.image ?? '',
        highlight: draft.highlight ?? false,
    });
    const [sure, setSure] = useState(false);
    const qc = useQueryClient();
    // A comment typed but not yet posted is saved with Update (or Close, for your manager) too.
    const [commentText, setCommentText] = useState('');
    const postPending = useMutation({
        mutationFn: async () => {
            const text = commentText.trim();
            if (!text || !props.comments || !draft.id || draft.isNew) return;
            const c = await store.addComment({ entry_id: draft.id, text, reaction: '' });
            qc.setQueryData<Comment[]>(['comments'], (old) => [...(old ?? []), c]);
            qc.invalidateQueries({ queryKey: ['comments'] });
            setCommentText('');
        },
    });
    const [imgErr, setImgErr] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);
    const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
    const addImage = (files: FileList | File[] | null | undefined) => {
        const file = firstImage(files);
        if (!file) return false;
        compressImage(file).then((image) => { setF((p) => ({ ...p, image })); setImgErr(''); }, (e) => setImgErr(e.message));
        return true;
    };
    const link = safeLink(f.link);
    // Bits drafts the impact line from what's already in the form; you edit it before saving.
    const suggest = useMutation({
        mutationFn: () => store.extract({
            purpose: 'impact',
            text: [`Title: ${f.title}`, `Type: ${CATEGORIES[f.category]}`, f.source && `From: ${f.source}`, f.notes && `Notes: ${f.notes}`]
                .filter(Boolean).join('\n'),
        }),
        onSuccess: (e) => { if (e.impact) setF((p) => ({ ...p, impact: e.impact })); },
    });
    const suggestMsg = suggest.isError ? errText(suggest.error, 'Bits could not suggest one.')
        : suggest.isSuccess && !suggest.data.impact ? "Bits didn't find enough in the notes. Add a line about what it changed and try again." : '';
    const canSave = !readOnly && f.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(f.date);
    const save = async () => {
        if (!canSave) return;
        try { await postPending.mutateAsync(); } catch { return; } // the error shows under the comments
        props.onSave({ ...draft, ...f, id: draft.id });
    };
    const close = async () => {
        if (readOnly && commentText.trim()) { try { await postPending.mutateAsync(); } catch { return; } }
        props.onClose();
    };

    const footer = (
        <div className="at-spread" style={{ width: '100%' }}>
            <div className="at-row">
                {props.onDelete && !readOnly && (
                    <Button level="danger" icon={TrashIcon} onClick={() => (sure ? props.onDelete!() : setSure(true))} label={sure ? 'Click again to delete' : 'Delete'} />
                )}
                {link && <Button href={link} isExternal iconRight={ExternalLinkIcon} label="Open link" />}
                {!readOnly && (
                    <Button icon={f.highlight ? StarFilledIcon : StarEmptyIcon} isActive={f.highlight} className={f.highlight ? 'at-star is-on' : 'at-star'}
                        onClick={() => setF({ ...f, highlight: !f.highlight })} label={f.highlight ? 'Starred' : 'Star'}
                        tooltip="Starred entries always come first in your review highlights" />
                )}
            </div>
            <div className="at-row">
                <Button onClick={close} isLoading={readOnly && postPending.isPending} label={readOnly ? (commentText.trim() ? 'Post comment & close' : 'Close') : 'Cancel'} />
                {!readOnly && <Button isPrimary isLoading={props.saving || postPending.isPending} isDisabled={!canSave || props.saving || postPending.isPending} onClick={save} label={draft.isNew ? 'Save' : 'Update'} />}
            </div>
        </div>
    );

    return (
        <Modal isOpen onClose={props.onClose} title={draft.isNew ? 'New achievement' : readOnly ? f.title : 'Edit achievement'} size="md" footer={footer} hasFooterSeparator isScrollable>
            {props.note && <MessageBox level={props.note.startsWith('This looks like') ? 'warning' : 'default'} marginBottom="md">{props.note}</MessageBox>}
            <div
                className="at-form"
                onPaste={(e) => { if (!readOnly && addImage(e.clipboardData?.files)) e.preventDefault(); }}
                onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') save(); }}
            >
                <Field label="Achievement *" full>
                    <InputText value={f.title} onChange={set('title')} isFullWidth hasFocusOnMount={!readOnly} isReadOnly={readOnly} placeholder="e.g. Datadog Fundamentals certification" />
                </Field>
                <Field label="Type">
                    <Select
                        options={CATEGORY_OPTIONS}
                        value={CATEGORY_OPTIONS.find((o) => o.value === f.category)}
                        onChange={(o: unknown) => { const v = (o as { value?: Category } | null)?.value; if (v) setF({ ...f, category: v }); }}
                        disabled={readOnly}
                        clearable={false}
                        searchable={false}
                        isFullWidth
                    />
                </Field>
                <Field label="Date *">
                    <InputText inputType="date" value={f.date} onChange={set('date')} isFullWidth isReadOnly={readOnly} />
                </Field>
                <Field label="From / issuer">
                    <InputText value={f.source} onChange={set('source')} isFullWidth isReadOnly={readOnly} placeholder="Credly, Bits of Learning, customer…" />
                </Field>
                <Field label="Link">
                    <InputText value={f.link} onChange={set('link')} isFullWidth isReadOnly={readOnly} placeholder="https://…"
                        validationMessage={f.link && !link ? 'Links must start with https://' : undefined} validationLevel="warning" />
                </Field>
                <Field label="Impact (for your review)" full>
                    <div className="at-row" style={{ flexWrap: 'nowrap' }}>
                        <InputText value={f.impact} onChange={set('impact')} isFullWidth isReadOnly={readOnly} maxLength={300}
                            placeholder="Why it mattered: who it helped or what it changed, in one line" />
                        {!readOnly && (
                            <Button icon={AiIcon} isLoading={suggest.isPending} isDisabled={!f.title.trim() || suggest.isPending}
                                onClick={() => suggest.mutate()} label="Suggest with Bits" tooltip="Draft the impact line from the title and notes" />
                        )}
                    </div>
                    {suggestMsg && <Text size="sm" variant="secondary">{suggestMsg}</Text>}
                </Field>
                <Field label="Notes" full>
                    <TextArea value={f.notes} onChange={set('notes')} isFullWidth isReadOnly={readOnly} defaultRows={3} maxRows={8} placeholder="What it was" />
                </Field>
                <div className="at-field is-full">
                    <Text size="sm" weight="bold">Screenshot</Text>
                    <div className="at-row">
                        {f.image ? (
                            <button type="button" className="at-thumb is-lg" title="View full size" onClick={() => props.onView(f.image, f.title)}>
                                <img src={f.image} alt="Screenshot" />
                            </button>
                        ) : (
                            <Text size="sm" variant="tertiary">{readOnly ? 'None' : 'Paste one anywhere in this form, or choose a file.'}</Text>
                        )}
                        {!readOnly && <Button size="sm" onClick={() => fileRef.current?.click()} label={f.image ? 'Replace' : 'Choose'} />}
                        {!readOnly && f.image && <Button size="sm" isNaked onClick={() => setF({ ...f, image: '' })} label="Remove" />}
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { addImage(e.target.files); e.target.value = ''; }} />
                    </div>
                    {imgErr && <Text size="sm" variant="danger">{imgErr}</Text>}
                </div>
            </div>
            {props.error && <MessageBox level="danger" marginTop="md">{props.error}</MessageBox>}
            {props.comments && draft.id && !draft.isNew && (
                <>
                    <HorizontalSeparator marginY="md" />
                    <CommentThread entryId={draft.id} comments={props.comments} text={commentText} setText={setCommentText} />
                    {postPending.error && <MessageBox level="danger" marginTop="sm">{errText(postPending.error, 'Could not save the comment.')}</MessageBox>}
                </>
            )}
        </Modal>
    );
}
