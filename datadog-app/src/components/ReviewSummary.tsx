import { Button } from '@datadog/druids/form/Button';
import { CopyIcon } from '@datadog/druids/icons/Copy';
import { DownloadIcon } from '@datadog/druids/icons/Download';
import { ThumbsUpIcon } from '@datadog/druids/icons/ThumbsUp';
import { MessageBox } from '@datadog/druids/misc/MessageBox';
import { Badge } from '@datadog/druids/pills/Badge';
import { Text } from '@datadog/druids/typography/Text';
import { useState } from 'react';

import { CategoryIcon } from '../CategoryIcon';
import { CATEGORIES, type Category, type Comment, type Entry, toReviewMarkdown } from '../lib/entry';
import { topHighlights } from '../lib/highlights';
import { download, fmtDay } from '../lib/ui';
import { ReviewWrapped } from './ReviewWrapped';

/** Everything in one performance period, grouped by type, ready to paste into a self-review. */
export function ReviewSummary(props: { label: string; slug: string; entries: Entry[]; comments: Comment[]; onOpen: (e: Entry) => void }) {
    const { entries, comments } = props;
    const [copied, setCopied] = useState(false);
    const title = `Achievements, ${props.label}`;
    const md = toReviewMarkdown(title, entries, comments, topHighlights(entries, comments, 5).map((h) => h.entry));
    const missingImpact = entries.filter((e) => !e.impact).length;
    const cats = (Object.keys(CATEGORIES) as Category[]).filter((k) => entries.some((e) => e.category === k));
    const endorsed = new Set(comments.filter((c) => c.reaction === 'thumbsup').map((c) => c.entry_id));

    const copy = async () => {
        try { await navigator.clipboard.writeText(md); setCopied(true); setTimeout(() => setCopied(false), 2000); }
        catch { download(`review-${props.slug}.md`, md, 'text/markdown'); } // clipboard can be blocked in the iframe
    };

    if (!entries.length) {
        return <MessageBox marginTop="md">Nothing logged for {props.label} yet. Pick another period, or add an achievement above.</MessageBox>;
    }

    return (
        <section style={{ marginTop: 16 }}>
            <div className="at-spread" style={{ alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 360px' }}>
                    <Text as="h2" size="lg" weight="bold">{title}</Text>
                    <Text size="sm" variant="secondary">Everything from this half, grouped by type, with impact and manager feedback. Copy it into your self-review.</Text>
                </div>
                <div className="at-row">
                    <Button size="sm" icon={CopyIcon} onClick={copy} label={copied ? 'Copied' : 'Copy as Markdown'} />
                    <Button size="sm" icon={DownloadIcon} onClick={() => download(`review-${props.slug}.md`, md, 'text/markdown')} label="Download" />
                </div>
            </div>
            <ReviewWrapped label={props.label} entries={entries} comments={comments} onOpen={props.onOpen} />
            <Text as="h2" size="lg" weight="bold" className="at-wr-h">Everything, by type</Text>
            <div className="at-rv-stats">
                <div className="at-rv-total"><Text size="xl" weight="bold">{entries.length}</Text><Text variant="secondary">achievements</Text></div>
                <div className="at-rv-chips">
                    {cats.map((k) => (
                        <span key={k} className="at-rv-chip"><CategoryIcon category={k} size="sm" /><Text size="sm" variant="secondary">{entries.filter((e) => e.category === k).length} {CATEGORIES[k]}</Text></span>
                    ))}
                    {endorsed.size > 0 && <span className="at-rv-chip"><ThumbsUpIcon size="sm" title="" /><Text size="sm" variant="secondary">{endorsed.size} endorsed</Text></span>}
                </div>
            </div>
            {missingImpact > 0 && (
                <MessageBox level="warning" marginBottom="md">
                    {missingImpact} of {entries.length} entries have no impact line. Open them and add one so the summary explains why each one mattered.
                </MessageBox>
            )}
            {cats.map((k) => {
                const list = entries.filter((e) => e.category === k).sort((a, b) => a.date.localeCompare(b.date));
                return (
                    <div key={k} className="at-rv-cat">
                        <div className="at-rv-cat-head">
                            <CategoryIcon category={k} size="sm" />
                            <Text weight="bold">{CATEGORIES[k]}</Text>
                            <Badge label={String(list.length)} size="sm" />
                        </div>
                        {list.map((e) => (
                            <button type="button" key={e.id} className="at-rv-item" onClick={() => props.onOpen(e)}>
                                <Text size="xs" variant="secondary">{fmtDay(e.date)}</Text>
                                <span className="at-rv-body">
                                    <Text size="md" weight="bold" className="at-item-title">{e.title}{endorsed.has(e.id) && <ThumbsUpIcon size="sm" marginLeft="xs" title="Endorsed by your manager" />}</Text>
                                    {e.impact && <Text size="sm">{e.impact}</Text>}
                                    {e.source && e.source !== CATEGORIES[k] && <Text size="xs" variant="secondary">{e.source}</Text>}
                                    {comments.filter((c) => c.entry_id === e.id && c.text).map((c) => (
                                        <span key={c.id} className="at-feedback">
                                            <span className="at-feedback-label">Manager</span>
                                            <Text as="span" size="sm">{c.text}</Text>
                                        </span>
                                    ))}
                                </span>
                            </button>
                        ))}
                    </div>
                );
            })}
        </section>
    );
}
