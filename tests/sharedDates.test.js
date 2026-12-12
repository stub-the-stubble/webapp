import test from 'node:test';
import assert from 'node:assert/strict';
import { format } from 'date-fns';
import { readSharedDates, sharedDateUrl } from '../src/lib/utils/sharedDates.js';
import { fireMarkerLabel } from '../src/lib/utils/firePresentation.js';

test('exact dashboard ranges round-trip without moving when the latest report changes', () => {
    const range = readSharedDates('?start=2026-11-01&end=2026-11-30', '2026-12-12');
    assert.equal(format(range.start, 'yyyy-MM-dd'), '2026-11-01');
    assert.equal(format(range.end, 'yyyy-MM-dd'), '2026-11-30');
    assert.equal(
        sharedDateUrl('https://stubthestubble.com/punjab?other=1#chart', range.start, range.end),
        '/punjab?other=1&start=2026-11-01&end=2026-11-30#chart',
    );
    assert.equal(
        sharedDateUrl('https://stubthestubble.com/punjab?end=2026-11-30', range.start, null),
        '/punjab?start=2026-11-01',
    );
});
test('invalid, inverted, too old and future dates fall back safely', () => {
    for (const query of [
        '?end=2026-11-30',
        '?start=2026-02-30',
        '?start=bad',
        '?start=2026-11-30&end=2026-11-01',
        '?start=2020-01-01',
        '?start=2027-01-01',
        '?start=2026-11-01&end=',
    ]) {
        assert.equal(readSharedDates(query, '2026-12-12'), null, query);
    }
    assert.ok(readSharedDates('?start=2024-02-29', '2026-12-12'));
});
test('map markers identify their district and observation date', () => {
    assert.equal(
        fireMarkerLabel({ district: 'Hisar', observation_date: '2026-11-04' }),
        'Fire observation: Hisar, 2026-11-04. Open details.',
    );
    assert.match(fireMarkerLabel({}), /unassigned district, date unavailable/);
});
