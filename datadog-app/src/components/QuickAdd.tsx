import { Button } from '@datadog/druids/form/Button';
import { TextArea } from '@datadog/druids/form/TextArea';
import { AiIcon } from '@datadog/druids/icons/Ai';
import { ImageIcon } from '@datadog/druids/icons/Image';
import { PlusIcon } from '@datadog/druids/icons/Plus';
import { MessageBox } from '@datadog/druids/misc/MessageBox';
import { Text } from '@datadog/druids/typography/Text';
import { useMutation } from '@tanstack/react-query';
import { type DragEvent, type ReactNode, useRef, useState } from 'react';

import { type Entry, findDuplicate } from '../lib/entry';
import { MAX_TEXT_CHARS, needsSignIn } from '../lib/extractRequest';
import { mode, store } from '../lib/store';
import { compressImage, errText, firstImage, safeLink, splitPaste } from '../lib/ui';

export type Draft = Partial<Entry> & { isNew: boolean };

/**
 * One box for everything: paste a link, the text of a Slack kudos or a CSAT comment, or a screenshot.
 * Bits works out the entry; you check it and save. Links behind a sign-in (Slack, Zendesk…) need the text too.
 */
export function QuickAdd({ entries, onDraft, children }: { entries: Entry[]; onDraft: (d: Draft, note: string) => void; children?: ReactNode }) {
    const [input, setInput] = useState('');
    const [shot, setShot] = useState('');
    const [note, setNote] = useState<{ level: 'default' | 'warning' | 'danger'; text: string } | null>(null);
    const [over, setOver] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const { url, text } = splitPaste(input);
    const signIn = needsSignIn(url);
    const empty = !input.trim() && !shot;

    const reset = () => { setInput(''); setShot(''); setNote(null); };
    const pickImage = (files: FileList | File[] | null | undefined) => {
        const f = firstImage(files);
        if (!f) return false;
        compressImage(f).then((u) => { setShot(u); setNote(null); }, (e) => setNote({ level: 'danger', text: e.message }));
        return true;
    };

    const fill = useMutation({
        mutationFn: async () => {
            if (signIn && !text && !(mode === 'local' && shot)) throw new Error('NEEDS_TEXT');
            // In Datadog, Bits reads text only; a screenshot alone goes straight to the form.
            if (mode === 'datadog' && !url && !text) throw new Error('SCREENSHOT_ONLY');
            const image = shot && mode === 'local' ? { mediaType: 'image/jpeg', base64: shot.split(',')[1] } : undefined;
            return store.extract({ url: url || undefined, text: text.slice(0, MAX_TEXT_CHARS) || undefined, image });
        },
        onSuccess: (e) => {
            const dup = findDuplicate(entries, { ...e, id: undefined });
            onDraft({ ...e, id: undefined, created_at: undefined, image: shot, isNew: true },
                dup ? `This looks like "${dup.title}" (${dup.date}), which is already logged.` : 'Check the details, then save.');
            reset();
        },
        onError: (e) => {
            if (e instanceof Error && e.message === 'NEEDS_TEXT') {
                setNote({ level: 'warning', text: `Bits can't sign in to ${signIn}. Paste the message text into the box under the link, then press Fill with Bits again.` });
                return;
            }
            const msg = e instanceof Error && e.message === 'SCREENSHOT_ONLY'
                ? 'Bits reads links and text, not images, so fill in the details yourself. The screenshot is kept.'
                : `${errText(e, 'Could not read that.')} Fill in the details yourself.`;
            onDraft({ link: safeLink(url), notes: text.slice(0, 500), image: shot, isNew: true }, msg);
            reset();
        },
    });

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        if (!pickImage(e.dataTransfer.files)) setInput((v) => [v, e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text')].filter(Boolean).join('\n'));
    };

    return (
        <>
            <section
                className={'at-composer' + (over ? ' is-over' : '')}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}
            >
                <label htmlFor="quick-add" className="at-sr">Add an achievement</label>
                <TextArea
                    id="quick-add"
                    wrapperClassName="at-composer-field"
                    value={input}
                    isFullWidth
                    defaultRows={2}
                    maxRows={10}
                    maxLength={MAX_TEXT_CHARS + 500}
                    onChange={(e) => setInput(e.target.value)}
                    onPaste={(e) => { if (pickImage(e.clipboardData?.files)) e.preventDefault(); }}
                    onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !empty && !fill.isPending) fill.mutate(); }}
                    placeholder="Log a win: paste a course or badge link, a Slack kudos, a CSAT comment, or a screenshot"
                />
                {signIn && !text && (
                    <Text size="sm" variant="secondary" className="at-composer-hint">
                        {signIn} needs a sign-in, so Bits can't open it. Paste the message text on the next line; the link is still saved.
                    </Text>
                )}
                {shot && (
                    <div className="at-composer-shot">
                        <span className="at-thumb"><img src={shot} alt="Screenshot to attach" /></span>
                        <Button size="sm" isNaked onClick={() => setShot('')} label="Remove" />
                    </div>
                )}
                <div className="at-composer-bar">
                    <div className="at-row">
                        <Button size="sm" isNaked icon={ImageIcon} onClick={() => fileRef.current?.click()} label={shot ? 'Replace screenshot' : 'Screenshot'} />
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files); e.target.value = ''; }} />
                        <Button size="sm" isNaked icon={PlusIcon}
                            onClick={() => { onDraft({ link: safeLink(url), notes: text.slice(0, 500), image: shot, isNew: true }, ''); reset(); }} label="Add manually" />
                    </div>
                    <div className="at-row">
                        {!empty && <Text size="xs" variant="tertiary">⌘ Enter</Text>}
                        <Button isPrimary size="sm" icon={AiIcon} isLoading={fill.isPending} isDisabled={empty || fill.isPending} onClick={() => fill.mutate()} label="Fill with Bits" />
                    </div>
                </div>
            </section>
            {note && <MessageBox level={note.level} marginTop="sm" isDismissible onDismiss={() => setNote(null)}>{note.text}</MessageBox>}
            {children}
        </>
    );
}
