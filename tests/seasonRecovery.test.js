import test from 'node:test';
import assert from 'node:assert/strict';
import { parseISO } from 'date-fns';
import { seasonCoverage } from '../src/lib/utils/season.js';
import { summaryPeriods } from '../src/lib/utils/dashboardSummary.js';
import { locationViewDates } from '../src/lib/utils/fireLocations.js';
import { loadSeasonLocations, validateSeasonPayload } from '../src/lib/utils/seasonLocations.js';
import { createLocationCache } from '../src/lib/utils/locationCache.js';

const today = parseISO('2026-12-06');
const dates = locationViewDates('season', '2026-11-26', today);
const history = Object.fromEntries(dates.slice(0, 73).map((day, i) => [day, i === 0 ? 0 : 1]));
const makePayload = (state = 'PB') => ({
    version: 1,
    state,
    season: { year: 2026, crop: 'paddy', start: '2026-09-15', end: '2026-11-30' },
    coverage: {
        reported_days: 73,
        expected_days: 77,
        through: '2026-11-26',
        missing_dates: dates.slice(73),
    },
    days: Object.fromEntries(
        Object.entries(history).map(([day, total]) => [
            day,
            {
                total,
                unassigned_total: 0,
                districts: { A: total },
                source: { series: 'iari-creams-paddy-v1', method: 'wfs-events' },
                locations: total
                    ? [
                          {
                              event_id: `${day}:publisher-id`,
                              state,
                              district: 'A',
                              lat: 30,
                              lon: 75,
                              sat: 'MODIS',
                          },
                      ]
                    : [],
            },
        ]),
    ),
});

test('December and Latest reported preserve dated partial totals and all four missing dates', () => {
    assert.equal(dates.length, 77);
    const coverage = seasonCoverage(history, today);
    assert.equal(coverage.value, 72);
    assert.equal(coverage.reportedDays, 73);
    assert.equal(coverage.expectedDays, 77);
    assert.equal(coverage.active, false);
    assert.deepEqual(coverage.missing, ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30']);
    for (const selected of [today, parseISO('2026-11-26')]) {
        const season = summaryPeriods(history, selected, today).at(-1);
        assert.equal(season.value, 72);
        assert.equal(season.coverage.throughDate, '2026-11-26');
        assert.equal(season.coverage.reportedDays, 73);
    }
    const complete = Object.fromEntries(dates.map((day) => [day, 0]));
    assert.equal(seasonCoverage(complete, today).value, 0);
    assert.equal(seasonCoverage(complete, today).missing.length, 0);
    assert.equal(seasonCoverage({}, today).value, null);
});

test('both season maps use two requests and retain zeros, provenance and missing days', async () => {
    const urls = [];
    for (const state of ['PB', 'HR']) {
        const result = await loadSeasonLocations(
            async (url) => {
                urls.push(url);
                return Response.json(makePayload(state));
            },
            state,
            dates,
            new AbortController().signal,
            new Map(),
            { totals: history },
        );
        assert.equal(result.availableDays, 73);
        assert.equal(result.locations.length, 72);
        assert.deepEqual(result.missing, dates.slice(73));
        assert.deepEqual(result.sources, ['iari-creams-paddy-v1']);
        assert.equal(result.locations[0].sat, 'MODIS');
    }
    assert.equal(urls.length, 2);
    assert.ok(urls.every((url) => url.endsWith('/seasons/2026-paddy.json')));
});

test('invalid coverage, wrong state and inconsistent daily records fail validation', () => {
    const season = seasonCoverage(history, today);
    for (const mutate of [
        (p) => {
            p.coverage.reported_days = 77;
        },
        (p) => {
            p.coverage.missing_dates = [];
        },
        (p) => {
            p.state = 'HR';
        },
        (p) => {
            p.days['2026-09-16'].total = 2;
        },
        (p) => {
            p.days['2026-09-16'].locations[0].state = 'HR';
        },
        (p) => {
            p.days['2026-09-16'].locations[0].event_id = 'wrong-date:id';
        },
    ]) {
        const payload = makePayload();
        mutate(payload);
        assert.equal(validateSeasonPayload(payload, 'PB', season), false);
    }
});

test('failed season downloads never burst into daily requests and cancellation is respected', async () => {
    let calls = 0;
    const fetcher = async () => {
        calls++;
        return new Response('', { status: 503 });
    };
    const result = await loadSeasonLocations(
        fetcher,
        'PB',
        dates,
        new AbortController().signal,
        new Map(),
    );
    assert.equal(calls, 1);
    assert.equal(result.loadError, true);
    assert.equal(result.availableDays, 0);
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(loadSeasonLocations(fetcher, 'PB', dates, controller.signal), {
        name: 'AbortError',
    });
    assert.equal(calls, 1);
});

test('both complete seasons stay cached, but expire and reject corrected totals', async () => {
    let clock = 0,
        calls = 0;
    const cache = createLocationCache({ now: () => clock, ttlMs: 100 });
    const totals = { ...history, ...Object.fromEntries(dates.slice(73).map((day) => [day, 0])) };
    const load = (state) =>
        loadSeasonLocations(
            async () => {
                calls++;
                const data = makePayload(state);
                for (const day of dates.slice(73))
                    data.days[day] = structuredClone(data.days[dates[0]]);
                data.coverage = {
                    reported_days: 77,
                    expected_days: 77,
                    through: dates.at(-1),
                    missing_dates: [],
                };
                return Response.json(data);
            },
            state,
            dates,
            new AbortController().signal,
            cache,
            { totals },
        );
    for (const state of ['PB', 'HR', 'PB', 'HR']) {
        const result = await load(state);
        assert.equal(result.availableDays, 77);
        assert.equal(result.locations.length, 72);
        assert.deepEqual(result.missing, []);
    }
    assert.equal(calls, 2);
    assert.equal(cache.size, 154);
    clock = 101;
    await load('PB');
    assert.equal(calls, 3);
    totals[dates[0]] = 1;
    assert.deepEqual((await load('PB')).missing, [dates[0]]);
    assert.equal(calls, 4);
});
