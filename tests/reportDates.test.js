import test from 'node:test';
import assert from 'node:assert/strict';
import { parseISO } from 'date-fns';
import {
    reportDates,
    reportPresets,
    dashboardPresetRange,
    reportRangeLabel,
} from '../src/lib/utils/dashboardSummary.js';
import { reportCoverage } from '../src/lib/utils/season.js';

const now = parseISO('2026-12-13');
const history = (dates) => ({ total: { dates } });
const dates = {
    '2026-09-15': 9,
    '2026-11-27': 0,
    '2026-11-29': 3,
    '2026-11-30': 0,
    '2026-12-13': null,
    '2026-12-14': 19,
};
const data = {
    PB_historical: history(dates),
    HR_historical: history({ ...dates, '2026-11-29': null, '2026-12-12': 5 }),
};

test('the comparison uses common reports and each state can show its newer figures', () => {
    const common = reportDates(data, null, '2026-12-13');
    assert.deepEqual(common, ['2026-09-15', '2026-11-27', '2026-11-30']);
    assert.equal(reportDates(data, 'PB', '2026-12-13').at(-1), '2026-11-30');
    assert.equal(reportDates(data, 'HR', '2026-12-13').at(-1), '2026-12-12');
    assert.deepEqual(reportDates(null, null, '2026-12-13'), []);
});

test('dated shortcuts skip gaps, keep reported zeros and use the latest report for rolling periods', () => {
    const days = reportDates(data, null, '2026-12-13');
    const options = reportPresets(days, now);
    assert.deepEqual(
        options.map((item) => item.id),
        ['season', 'latest', 'previous', 'week', 'thirty_days'],
    );
    assert.deepEqual(
        options.map((item) => item.date),
        ['15 Sep – 30 Nov 2026', '30 Nov 2026', '27 Nov 2026', '24–30 Nov 2026', '1–30 Nov 2026'],
    );
    const previous = dashboardPresetRange('previous', days.at(-1), now, days.at(-2));
    assert.equal(+previous.start, +parseISO('2026-11-27'));
    assert.equal(previous.end, null);
    assert.deepEqual(reportPresets([], now), []);
    const live = reportPresets(['2026-12-13'], now);
    assert.deepEqual(live, [{ id: 'latest', label: 'Latest report', date: '13 Dec 2026' }]);
});

test('a missing report has no value, a zero counts, and a partial range identifies its missing day', () => {
    const first = parseISO('2026-11-27');
    const second = parseISO('2026-11-28');
    assert.equal(reportCoverage(dates, first, first).value, 0);
    assert.equal(reportCoverage(dates, second, second).value, null);
    const range = reportCoverage(dates, first, parseISO('2026-11-30'));
    assert.equal(range.value, 3);
    assert.deepEqual(range.missing, ['2026-11-28']);
    assert.equal(range.reportedDays, 3);
    assert.equal(range.expectedDays, 4);
    assert.equal(
        reportRangeLabel(parseISO('2025-12-29'), parseISO('2026-01-03')),
        '29 Dec 2025 – 3 Jan 2026',
    );
});
