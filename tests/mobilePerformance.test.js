import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkerBatches } from '../src/lib/utils/markerBatches.js';
import { calendarDates } from '../src/lib/utils/calendarDates.js';
import { periodTotal } from '../src/lib/utils/datahelpers.js';

test('a full Punjab-sized render yields and preserves every point in order', async () => {
    const points = Array.from({ length: 7206 }, (_, i) => ({ id: i }));
    const added = [];
    let yields = 0;
    const completed = await renderMarkerBatches(points, {
        signal: new AbortController().signal,
        makeMarker: (point) => point,
        addLayers: (batch) => added.push(...batch),
        yieldTask: async () => {
            yields++;
        },
    });
    assert.equal(completed, true);
    assert.ok(yields > 1);
    assert.deepEqual(added, points);
});

test('changing selection cancels queued markers before they reach the map', async () => {
    const controller = new AbortController();
    const old = [];
    const current = [];
    const render = renderMarkerBatches(Array(1000).fill('old'), {
        signal: controller.signal,
        makeMarker: (point) => point,
        addLayers: (batch) => old.push(...batch),
        yieldTask: async () => {
            controller.abort();
            await renderMarkerBatches(['new'], {
                signal: new AbortController().signal,
                makeMarker: (point) => point,
                addLayers: (batch) => current.push(...batch),
            });
        },
    });
    assert.equal(await render, false);
    assert.equal(old.length, 128);
    assert.deepEqual(current, ['new']);
});

test('cancelled and zero-fire renders do not create any markers', async () => {
    const controller = new AbortController();
    controller.abort();
    const unexpected = () => assert.fail('No marker work should run');
    assert.equal(
        await renderMarkerBatches([1], {
            signal: controller.signal,
            makeMarker: unexpected,
            addLayers: unexpected,
        }),
        false,
    );
    assert.equal(
        await renderMarkerBatches([], {
            signal: new AbortController().signal,
            makeMarker: unexpected,
            addLayers: unexpected,
        }),
        true,
    );
});

test('shared calendar keys preserve inclusive dates, gaps, zeros and corrected counts', () => {
    const start = new Date(2026, 10, 27),
        end = new Date(2026, 10, 30);
    assert.deepEqual(calendarDates(start, end), [
        '2026-11-27',
        '2026-11-28',
        '2026-11-29',
        '2026-11-30',
    ]);
    const counts = { '2026-11-27': 13, '2026-11-28': 14, '2026-11-29': 1, '2026-11-30': 0 };
    assert.equal(periodTotal(counts, start, end), 28);
    counts['2026-11-27'] = 15;
    assert.equal(periodTotal(counts, start, end), 30);
    delete counts['2026-11-30'];
    assert.equal(periodTotal(counts, start, end), null);
    assert.deepEqual(calendarDates(end, start), []);
});
