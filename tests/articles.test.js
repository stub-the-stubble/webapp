import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { match } from '../src/params/article.js';

const articles = JSON.parse(
    fs.readFileSync(new URL('../src/lib/data/articles.json', import.meta.url)),
);

test('the lightweight matcher retains every published article route', () => {
    for (const { slug } of articles) assert.equal(match(slug), true, slug);
    for (const slug of ['punjab', 'haryana', 'insights', 'resources', 'unknown-article']) {
        assert.equal(match(slug), false, slug);
    }
});

test('recovered articles retain their identities and contain no executable archive markup', () => {
    assert.equal(articles.filter((a) => a.category === 'insights').length, 4);
    assert.equal(articles.filter((a) => a.category === 'resources').length, 1);
    assert.equal(new Set(articles.map((a) => a.slug)).size, 5);
    for (const article of articles) {
        assert.ok(article.author && /^202[34]-\d{2}-\d{2}$/.test(article.published));
        assert.doesNotMatch(
            article.body,
            /<(script|style|iframe|object|embed|svg|form)\b|\bon\w+\s*=|javascript:|data:/i,
        );
        assert.doesNotMatch(article.body, /(?:src|href)="https?:\/\/info\.stubthestubble\.com/i);
        for (const [, src] of article.body.matchAll(/src="([^"]+)"/g)) {
            assert.ok(src.startsWith('/content/recovered/'));
            assert.ok(fs.existsSync(new URL('../static' + src, import.meta.url)));
        }
    }
});

test('an incomplete archived PDF is not offered as a working download', () => {
    const resource = articles.find((a) => a.category === 'resources');
    assert.match(resource.body, /PDF currently unavailable/);
    assert.doesNotMatch(resource.body, /href="[^"]+\.pdf/);
    assert.ok(
        !fs.existsSync(
            new URL(
                '../static/content/recovered/Saroja-Earth---Theory-Of-Change.pdf',
                import.meta.url,
            ),
        ),
    );
});

test('the Five-Canvas article retains its original date, source byline and complete conclusion', () => {
    const article = articles.find((a) => a.slug === 'stubbing-the-stubble-in-north-india');
    assert.equal(article.published, '2024-10-02');
    assert.equal(article.author, 'Saroja Earth');
    assert.match(article.body, /First, academia/);
    assert.match(article.body, /Roshan Shankar is Founder and CEO/);
    assert.match(article.archiveUrl, /20241214060948/);
});
