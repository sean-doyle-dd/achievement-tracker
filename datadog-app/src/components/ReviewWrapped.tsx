import { Badge } from '@datadog/druids/pills/Badge';
import { Text } from '@datadog/druids/typography/Text';

import { CategoryIcon } from '../CategoryIcon';
import { CATEGORIES, type Comment, type Entry } from '../lib/entry';
import { topHighlights, wrappedStats } from '../lib/highlights';
import { fmtDay } from '../lib/ui';

const monthName = (ym: string, style: 'long' | 'short' = 'long') =>
    new Date(ym + '-01T00:00:00').toLocaleDateString(undefined, { month: style });

/** A one-page "Wrapped" for the half-year: the headline numbers, then your best achievements first. */
export function ReviewWrapped(props: { label: string; entries: Entry[]; comments: Comment[]; onOpen: (e: Entry) => void }) {
    const { entries, comments } = props;
    const s = wrappedStats(entries, comments);
    const top = topHighlights(entries, comments, 5);
    const maxType = Math.max(...s.byType.map((t) => t.count), 1);
    const maxMonth = Math.max(...s.byMonth.map((m) => m.count), 1);
    const lead = s.byType[0];

    return (
        <section className="at-wrapped">
            <div className="at-wr-hero">
                <Text size="sm" weight="bold" textTransform="uppercase" className="at-wr-kicker">Your {props.label}, wrapped</Text>
                <div className="at-wr-big">{s.total}</div>
                <Text size="lg" weight="bold">achievements logged</Text>
                {lead && <Text size="sm" className="at-wr-sub">Mostly {CATEGORIES[lead.category]} ({lead.count}){s.busiestMonth ? `, busiest in ${monthName(s.busiestMonth.month)} (${s.busiestMonth.count})` : ''}.</Text>}
            </div>

            <div className="at-wr-tiles">
                <div className="at-wr-tile"><span className="at-wr-num">{s.endorsed}</span><Text size="sm" variant="secondary">endorsed by your manager</Text></div>
                <div className="at-wr-tile"><span className="at-wr-num">{s.managerComments}</span><Text size="sm" variant="secondary">manager comments</Text></div>
                <div className="at-wr-tile"><span className="at-wr-num">{s.byType.find((t) => t.category === 'project')?.count ?? 0}</span><Text size="sm" variant="secondary">tools built</Text></div>
                <div className="at-wr-tile"><span className="at-wr-num">{s.withImpact}/{s.total}</span><Text size="sm" variant="secondary">with an impact line</Text></div>
            </div>

            <Text as="h3" size="md" weight="bold" className="at-wr-h">Top highlights</Text>
            <ol className="at-wr-top">
                {top.map((h, i) => (
                    <li key={h.entry.id}>
                        <button type="button" className="at-wr-card" onClick={() => props.onOpen(h.entry)}>
                            <span className="at-wr-rank">{i + 1}</span>
                            <CategoryIcon category={h.entry.category} />
                            <span className="at-wr-body">
                                <Text size="md" weight="bold" className="at-item-title">{h.entry.title}</Text>
                                {h.entry.impact && <Text size="sm">{h.entry.impact}</Text>}
                                <span className="at-row" style={{ gap: 6, marginTop: 4 }}>
                                    <Text size="xs" variant="secondary">{CATEGORIES[h.entry.category]} · {fmtDay(h.entry.date)}</Text>
                                    {h.reasons.map((r) => <Badge key={r} label={r} size="sm" />)}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ol>

            <div className="at-wr-cols">
                <div>
                    <Text as="h3" size="md" weight="bold" className="at-wr-h">By type</Text>
                    {s.byType.map((t) => (
                        <div key={t.category} className={'at-wr-bar c-' + t.category}>
                            <span className="at-wr-bar-label"><CategoryIcon category={t.category} size="sm" /><Text size="sm">{CATEGORIES[t.category]}</Text></span>
                            <span className="at-wr-bar-track"><i style={{ width: `${(t.count / maxType) * 100}%` }} /></span>
                            <Text size="sm" weight="bold">{t.count}</Text>
                        </div>
                    ))}
                </div>
                <div>
                    <Text as="h3" size="md" weight="bold" className="at-wr-h">By month</Text>
                    <div className="at-wr-months">
                        {s.byMonth.map((m) => (
                            <div key={m.month} className="at-wr-month" title={`${monthName(m.month)}: ${m.count}`}>
                                <Text size="xs" weight="bold">{m.count}</Text>
                                <i style={{ height: `${Math.max(8, (m.count / maxMonth) * 100)}%` }} />
                                <Text size="xs" variant="secondary">{monthName(m.month, 'short')}</Text>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <Text size="xs" variant="tertiary" className="at-wr-note">
                Highlights rank tools you built and hard tickets above courses, then add points for your manager's endorsement and comments, certifications, an impact line and detailed notes. At most two of one type make the top five.
            </Text>
        </section>
    );
}
