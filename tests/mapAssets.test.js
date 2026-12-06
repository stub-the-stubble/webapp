import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { map_paths } from '../src/lib/data/map_paths.js';

test('external display assets preserve every district and original coordinate byte', async () => {
    const catalog = await readFile(
        new URL('../src/lib/data/map_catalog.js', import.meta.url),
        'utf8',
    );
    for (const [state, { paths }] of Object.entries(map_paths)) {
        const svg = await readFile(
            new URL(`../src/lib/assets/maps/${state}.svg`, import.meta.url),
            'utf8',
        );
        const matches = [...svg.matchAll(/<path id="district-(\d+)" d="([^"]+)"\/>/g)];
        assert.equal(matches.length, Object.keys(paths).length);
        for (const [i, [district, path]] of Object.entries(paths).entries()) {
            assert.equal(matches[i][1], String(i));
            assert.equal(matches[i][2], path);
            assert.ok(catalog.includes(`${JSON.stringify(district)}: ${state} + '#district-${i}'`));
        }
    }
});
