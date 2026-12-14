import { Button } from '@datadog/druids/form/Button';
import { ExternalLinkIcon } from '@datadog/druids/icons/ExternalLink';
import { StarEmptyIcon } from '@datadog/druids/icons/StarEmpty';
import { StarFilledIcon } from '@datadog/druids/icons/StarFilled';
import { ThumbsUpIcon } from '@datadog/druids/icons/ThumbsUp';
import { TableEmptyState } from '@datadog/druids/table/TableEmptyState';
import { Text } from '@datadog/druids/typography/Text';

import { CategoryIcon } from '../CategoryIcon';
import { CATEGORIES, type Comment, type Entry } from '../lib/entry';
import { fmtDay, fmtMonth, safeLink } from '../lib/ui';

/** Entries grouped by month, newest first. */
export function EntryList(props: {
    entries: Entry[];
    comments: Comment[];
    newEntryIds?: Set<string>;
    emptyText: string;
    onOpen: (e: Entry) => void;
    onView: (image: string, title: string) => void;
    /** Owner only: star or unstar an entry. Viewers see the star but can't change it. */
    onStar?: (e: Entry) => void;
}) {
    const groups: [string, Entry[]][] = [];
    for (const e of [...props.entries].sort((a, b) => b.date.localeCompare(a.date))) {
        const m = fmtMonth(e.date);
        const last = groups[groups.length - 1];
        if (last?.[0] === m) last[1].push(e);
        else groups.push([m, [e]]);
    }
    const notesFor = (id: string) => props.comments.filter((c) => c.entry_id === id && c.text);
    const endorsed = (id: string) => props.comments.some((c) => c.entry_id === id && c.reaction === 'thumbsup');

    if (!groups.length) return <TableEmptyState title="Nothing here yet" subtitle={props.emptyText} paddingY="xl" />;

    return (
        <>
            {groups.map(([month, list]) => (
                <section key={month}>
                    <Text as="h3" size="xs" weight="bold" variant="secondary" textTransform="uppercase" className="at-month">{month}</Text>
                    {list.map((e) => {
                        const link = safeLink(e.link);
                        const notes = notesFor(e.id);
                        const latest = notes[notes.length - 1];
                        return (
                            <div key={e.id} className="at-item" role="button" tabIndex={0} title="Open"
                                onClick={() => props.onOpen(e)}
                                onKeyDown={(ev) => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) props.onOpen(e); }}>
                                <CategoryIcon category={e.category} />
                                <span className="at-item-main">
                                    <Text size="md" weight="bold" hasEllipsis className="at-item-title">{e.title}</Text>
                                    {e.impact && <Text size="sm" hasEllipsis>{e.impact}</Text>}
                                    <Text size="xs" variant="secondary" hasEllipsis>{[CATEGORIES[e.category], e.source !== CATEGORIES[e.category] && e.source].filter(Boolean).join(' · ')}</Text>
                                    {latest && (
                                        <span className="at-feedback" title={notes.map((c) => c.text).join('\n\n')}>
                                            {props.newEntryIds?.has(e.id) && <span className="at-new">New</span>}
                                            <span className="at-feedback-label">Manager</span>
                                            <Text as="span" size="sm" hasEllipsis>{latest.text}</Text>
                                            {notes.length > 1 && <Text as="span" size="sm" variant="secondary" whiteSpace="nowrap">+{notes.length - 1} more</Text>}
                                        </span>
                                    )}
                                </span>
                                <span className="at-item-side">
                                    {!latest && props.newEntryIds?.has(e.id) && <span className="at-new">New</span>}
                                    {endorsed(e.id) && <span className="at-endorsed" title="Endorsed by your manager"><ThumbsUpIcon size="sm" title="" /></span>}
                                    {props.onStar ? (
                                        <span onClick={(ev) => ev.stopPropagation()}>
                                            <Button size="sm" isBorderless icon={e.highlight ? StarFilledIcon : StarEmptyIcon} className={e.highlight ? 'at-star is-on' : 'at-star'}
                                                onClick={() => props.onStar!(e)} ariaLabel={e.highlight ? 'Unstar' : 'Star as a highlight'}
                                                title={e.highlight ? 'Starred: always in your review highlights' : 'Star as a highlight for your review'} />
                                        </span>
                                    ) : e.highlight && <span className="at-star is-on" title="Starred highlight"><StarFilledIcon size="sm" title="" /></span>}
                                    {e.image && (
                                        <button type="button" className="at-thumb at-hide-sm" title="View screenshot" onClick={(ev) => { ev.stopPropagation(); props.onView(e.image, e.title); }}>
                                            <img src={e.image} alt={`Screenshot for ${e.title}`} />
                                        </button>
                                    )}
                                    {link && (
                                        <span onClick={(ev) => ev.stopPropagation()}>
                                            <Button size="sm" isNaked href={link} isExternal icon={ExternalLinkIcon} ariaLabel="Open link" title={e.link} />
                                        </span>
                                    )}
                                    <Text size="xs" variant="secondary" whiteSpace="nowrap">{fmtDay(e.date)}</Text>
                                </span>
                            </div>
                        );
                    })}
                </section>
            ))}
        </>
    );
}
