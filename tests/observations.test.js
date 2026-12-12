import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseISO } from 'date-fns';
import { defaultDashboardPreset, dashboardPresetRange } from '../src/lib/utils/dashboardSummary.js';
import { defaultLocationPeriod, selectedLocationDates } from '../src/lib/utils/fireLocations.js';
import { validObservations, fetchObservations } from '../src/lib/utils/observations.js';
import { firePopupHtml } from '../src/lib/utils/firePresentation.js';

const { observations } = JSON.parse(
    fs.readFileSync(new URL('../src/lib/data/dashboardSnapshot.json', import.meta.url)),
);

test('the overview keeps a dated, validated regional feed independent of crop reports', async () => {
    assert.equal(validObservations(observations), true);
    const partial = structuredClone(observations);
    delete partial.firms.days[partial.firms.through.slice(0, 10)].HR;
    assert.equal(validObservations(partial), false);
    await assert.rejects(
        fetchObservations(() => Response.json(partial)),
        /Invalid/,
    );
    await assert.rejects(
        fetchObservations(() => Promise.resolve(new Response('', { status: 503 }))),
        /unavailable/,
    );
    const copy = structuredClone(observations);
    const latest = copy.firms.days[copy.firms.through.slice(0, 10)];
    latest.PB = [];
    assert.equal(validObservations(copy), true);
    latest.PB.push({ lat: 30, lon: 75, time: '25:40', district: 'A', confidence: 'nominal' });
    assert.equal(validObservations(copy), false);
});

test('the dashboard and map agree on completed seasons, active dates and explicit daily selections', () => {
    for (const [day, first, last, length] of [
        ['2026-12-13', '2026-09-15', '2026-11-30', 77],
        ['2027-03-31', '2026-09-15', '2026-11-30', 77],
        ['2027-06-01', '2027-04-01', '2027-05-31', 61],
    ]) {
        const today = parseISO(day);
        const preset = defaultDashboardPreset(today);
        const range = dashboardPresetRange(preset, '2026-11-26', today);
        const dates = selectedLocationDates(range.start, range.end, true);
        assert.deepEqual([dates[0], dates.at(-1), dates.length], [first, last, length]);
        assert.equal(defaultLocationPeriod(today, preset), 'season');
        assert.equal(defaultLocationPeriod(today, 'latest'), 'selected');
    }
    for (const day of ['2026-11-30', '2027-04-01', '2027-09-15'])
        assert.equal(defaultDashboardPreset(parseISO(day)), 'latest');
});

test('satellite details show local time and distinguish heat from the crop source', () => {
    const popup = firePopupHtml({
        hotspot: true,
        district: '<b>A',
        observation_date: '2026-12-12',
        time: '00:10',
        confidence: 'high',
    });
    assert.match(popup, /NASA FIRMS/);
    assert.match(popup, /00:10 IST/);
    assert.match(popup, /Cause unknown/);
    assert.doesNotMatch(popup, /<b>/);
});
