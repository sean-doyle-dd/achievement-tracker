import { Button } from '@datadog/druids/form/Button';
import { TextArea } from '@datadog/druids/form/TextArea';
import { ThumbsUpIcon } from '@datadog/druids/icons/ThumbsUp';
import { MessageBox } from '@datadog/druids/misc/MessageBox';
import { Text } from '@datadog/druids/typography/Text';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Comment } from '../lib/entry';
import { store } from '../lib/store';
import { errText } from '../lib/ui';

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Comments and 👍 on one entry. Stored in the comments Datastore, which your manager can write to. */
export function CommentThread({ entryId, comments, text, setText }: {
    entryId: string;
    comments: Comment[];
    /** The comment being typed. Owned by the entry form, so Update/Close can save it too. */
    text: string;
    setText: (t: string) => void;
}) {
    const qc = useQueryClient();
    const add = useMutation({
        mutationFn: (c: { text: string; reaction: '' | 'thumbsup' }) => store.addComment({ entry_id: entryId, ...c }),
        onSuccess: (c) => {
            qc.setQueryData<Comment[]>(['comments'], (old) => [...(old ?? []), c]);
            qc.invalidateQueries({ queryKey: ['comments'] }); // pick up the stored id if the Datastore generated one
            setText('');
        },
    });
    const remove = useMutation({
        mutationFn: (id: string) => store.removeComment(id),
        onSuccess: (_r, id) => { qc.setQueryData<Comment[]>(['comments'], (old) => (old ?? []).filter((c) => c.id !== id)); qc.invalidateQueries({ queryKey: ['comments'] }); },
    });
    const mine = comments.filter((c) => c.entry_id === entryId);
    const likes = mine.filter((c) => c.reaction === 'thumbsup');
    const notes = mine.filter((c) => c.text);
    const error = add.error ?? remove.error;

    return (
        <div>
            <div className="at-spread" style={{ marginBottom: 8 }}>
                <Text weight="bold" size="sm">Comments</Text>
                <Button
                    size="sm"
                    icon={ThumbsUpIcon}
                    isActive={likes.length > 0}
                    isLoading={add.isPending && !text}
                    onClick={() => (likes.length ? remove.mutate(likes[likes.length - 1].id) : add.mutate({ text: '', reaction: 'thumbsup' }))} label={likes.length ? String(likes.length) : 'Endorse'} />
            </div>
            {notes.length === 0 && <Text size="sm" variant="tertiary">No comments yet. Your manager can add one here.</Text>}
            {notes.map((c) => (
                <div key={c.id} className="at-comment">
                    <Text size="sm" whiteSpace="pre-wrap">{c.text}</Text>
                    <div className="at-row">
                        <Text size="xs" variant="tertiary">{when(c.created_at)}</Text>
                        <Button size="xs" isNaked onClick={() => remove.mutate(c.id)} label="Delete" />
                    </div>
                </div>
            ))}
            <div className="at-row" style={{ marginTop: 8, alignItems: 'flex-start' }}>
                <TextArea value={text} onChange={(e) => setText(e.target.value)} isFullWidth defaultRows={2} maxLength={1000}
                    placeholder="Add a comment (e.g. great impact, use this in your review)" />
                <Button size="sm" isDisabled={!text.trim() || add.isPending} onClick={() => add.mutate({ text: text.trim(), reaction: '' })} label="Comment" />
            </div>
            {error && <MessageBox level="danger" marginTop="sm">{errText(error, 'Could not save the comment.')}</MessageBox>}
        </div>
    );
}
