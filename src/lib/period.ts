/** Performance periods are half-years: H1 = Jan–Jun, H2 = Jul–Dec. Ids look like "2026-H2". */
export type PeriodId = `${number}-H${1 | 2}`;

const ID = /^(\d{4})-H([12])$/;

export function periodOf(date: string): PeriodId {
    const y = Number(date.slice(0, 4)) || new Date().getFullYear();
    const m = Number(date.slice(5, 7)) || 1;
    return `${y}-H${m <= 6 ? 1 : 2}` as PeriodId;
}

export const currentPeriod = (): PeriodId => periodOf(new Date().toISOString().slice(0, 10));

export const isPeriod = (s: string): s is PeriodId => ID.test(s);

/** First and last day (YYYY-MM-DD, inclusive). */
export function periodRange(id: PeriodId): { start: string; end: string } {
    const [, y, h] = ID.exec(id)!;
    return h === '1' ? { start: `${y}-01-01`, end: `${y}-06-30` } : { start: `${y}-07-01`, end: `${y}-12-31` };
}

export function periodLabel(id: PeriodId): string {
    const [, y, h] = ID.exec(id)!;
    return `H${h} ${y} (${h === '1' ? 'Jan–Jun' : 'Jul–Dec'})`;
}

/** Every period that has entries, plus the current one, newest first. */
export function listPeriods(dates: string[]): PeriodId[] {
    const set = new Set<PeriodId>([currentPeriod(), ...dates.map(periodOf)]);
    return [...set].sort((a, b) => b.localeCompare(a));
}

export const inPeriod = (date: string, id: PeriodId) => periodOf(date) === id;
