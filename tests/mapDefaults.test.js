import test from 'node:test';
import assert from 'node:assert/strict';
import { parseISO } from 'date-fns';
import { defaultLocationPeriod, locationViewDates } from '../src/lib/utils/fireLocations.js';

test('map defaults switch only after the inclusive reporting end and reset for the next season', () => {
    for (const [date, expected] of [
        ['2026-11-30', 'selected'],
        ['2026-12-01', 'season'],
        ['2026-12-08', 'season'],
        ['2027-01-01', 'season'],
        ['2027-03-31', 'season'],
        ['2027-04-01', 'selected'],
        ['2027-05-31', 'selected'],
        ['2027-06-01', 'season'],
        ['2027-09-14', 'season'],
        ['2027-09-15', 'selected'],
    ])
        assert.equal(defaultLocationPeriod(parseISO(date)), expected, date);
});

test('Today, historical/custom dates and other explicit dashboard presets retain daily or range views', () => {
    for (const preset of ['today', 'yesterday', 'custom', 'month', 'thirty_days', 'all_time'])
        assert.equal(defaultLocationPeriod(parseISO('2026-12-06'), preset), 'selected');
});

test('post-season defaults include the full reporting calendar and retain missing trailing dates', () => {
    for (const date of ['2026-12-01', '2026-12-08', '2027-01-01']) {
        const today = parseISO(date);
        const dates = locationViewDates(defaultLocationPeriod(today), '2026-11-26', today);
        assert.equal(dates.length, 77);
        assert.equal(dates[0], '2026-09-15');
        assert.equal(dates.at(-1), '2026-11-30');
    }
    const summer = parseISO('2027-06-01');
    const wheat = locationViewDates(defaultLocationPeriod(summer), '2027-05-20', summer);
    assert.equal(wheat.length, 61);
    assert.equal(wheat[0], '2027-04-01');
    assert.equal(wheat.at(-1), '2027-05-31');
});
