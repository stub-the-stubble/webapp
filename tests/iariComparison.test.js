import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('the separate IARI comparison keeps seven dated pairs and the reviewed 2026 totals', () => {
    const data = JSON.parse(
        fs.readFileSync(new URL('../src/lib/data/iariSeasonComparison.json', import.meta.url)),
    );
    assert.deepEqual(
        data.rows.map((r) => r.year),
        [2020, 2021, 2022, 2023, 2024, 2025, 2026],
    );
    assert.equal(data.rows[1].haryana, 6987);
    assert.deepEqual(data.rows.at(-1), { year: 2026, punjab: 7206, haryana: 362 });
    assert.match(data.source, /30Nov_2026/);
    assert.equal(data.sourceDate, '2026-11-30');
});
