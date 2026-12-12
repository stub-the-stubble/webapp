// Matchers load on every route. Keep article bodies in the article pages.
const articleSlugs = new Set([
    'stubbing-the-stubble-in-north-india',
    'saroja-earth-theory-of-change-2',
    'citizen-led-air-quality-measurement-strategy-can-help-north-india-breathe-better',
    'collaborative-solution-north-indias-stubble-burning',
    'organised-robust-response',
]);

export const match = (slug) => articleSlugs.has(slug);
