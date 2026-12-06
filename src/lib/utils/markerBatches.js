/* global globalThis */
const yieldToBrowser = () =>
    globalThis.scheduler?.yield
        ? globalThis.scheduler.yield()
        : new Promise((resolve) => setTimeout(resolve, 0));

// Keep marker construction and clustering in short tasks. Each render owns its
// group and signal, so an old selection cannot append points to a newer one.
export async function renderMarkerBatches(
    points,
    {
        makeMarker,
        addLayers,
        signal,
        onProgress,
        now = () => performance.now(),
        yieldTask = yieldToBrowser,
    },
) {
    let index = 0;
    let batchSize = 128;
    let lastProgress = -Infinity;
    while (index < points.length) {
        if (signal.aborted) return false;
        const started = now();
        const end = Math.min(index + batchSize, points.length);
        const batch = [];
        while (index < end) batch.push(makeMarker(points[index++]));
        if (signal.aborted) return false;
        addLayers(batch);
        if (index === points.length || now() - lastProgress >= 100) {
            onProgress?.(index, points.length);
            lastProgress = now();
        }
        // Aim for one frame including clustering. A minimum batch avoids
        // repeating cluster bookkeeping and DOM progress updates per point.
        batchSize = Math.max(
            64,
            Math.min(256, Math.floor((batchSize * 16) / Math.max(1, now() - started))),
        );
        if (index < points.length) await yieldTask();
    }
    return !signal.aborted;
}
