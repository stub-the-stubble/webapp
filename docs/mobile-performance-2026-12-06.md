# Mobile map benchmark, 6 December 2026

Measured against the complete 2026 paddy season: Punjab 7,206 observations and Haryana 362, each with 77 of 77 reporting days through 30 November. Both 30 November daily reports contain zero observations. A missing December report is outside this reporting window, not a measured zero.

## Method

Lighthouse 13.7.0, headless Edge 158 on Windows, mobile viewport 390 x 844 at device scale factor 1. Each run uses a fresh browser profile and cold caches. Live DevTools throttling applies 1,474.56 Kbps down, 675 Kbps up, 562.5 ms HTTP request latency and 4x CPU slowdown. This is a controlled mobile simulation, not a physical phone measurement. The configuration follows the [Lighthouse throttling documentation](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md).

Three sequential runs per state per version, with no concurrent builds or other benchmark runs. Baseline: production commit `45ccb2e223476133d0a0135a0c3d9209ccc94724`. Optimized implementation: `15646f73431d38018c348aa498f1a02909c9be96`.

The map comparison uses a temporary production-built route containing the actual FireLocations and LeafletMap components, preset to the paddy season and 6 December calendar date. The map is immediately in view. Instrumentation records marker completion after two animation frames, first batch paint, and completion of both tile layers. Application assets use the same local gzip server in both versions; season JSON and Esri tiles come from their real public hosts. The local application transport uses HTTP/1.1, so these navigation timings are not an estimate of Netlify's exact production response time. Full public state pages are audited separately.

The temporary route and timing hooks are excluded from the shipped source. Raw Lighthouse JSON, traces, network logs, harness preparation, configuration and runner scripts are retained in `diagnosis/mobile-performance-20261206` beside the repository.

## Results

Medians of three cold-cache map runs, in seconds:

| Measurement | Punjab before | Punjab after | Haryana before | Haryana after |
| --- | ---: | ---: | ---: | ---: |
| First markers painted, from navigation | 8.13 | 5.40 | 5.76 | 4.85 |
| All markers painted | 8.13 | 7.75 | 5.76 | 5.07 |
| All markers and basemap tiles ready | 8.13 | 7.75 | 7.33 | 6.36 |
| Total blocking time | 2.89 | 0.43 | 0.74 | 0.38 |
| Longest main-thread task | 2.50 | 0.24 | 0.46 | 0.28 |

Total blocking time falls 85% for Punjab and 49% for Haryana. Batching trades some total marker-processing time for responsiveness: Punjab's render phase is 2.53 s versus 2.35 s, and Haryana's is 0.45 s versus 0.23 s. Earlier dependency loading and progressive display still improve the overall readiness times above. This is not an 85% reduction in download time.

Each cold run makes one season JSON request. Actual transferred season response sizes are 141,013 bytes for Punjab and 15,577 bytes for Haryana. Median download durations stay approximately 1.62 s and 0.75 s. Every optimized run finishes with exactly 7,206 or 362 markers. No observations were sampled or dropped.

## Changes and validation

- Build and cluster markers in bounded, cancellable batches. A superseded selection owns a separate group and cannot append stale markers to the current map.
- Generate popup HTML when opened, load the Leaflet runtime and clustering plugin together, and show progress while drawing.
- Reuse complete validated season files through the existing five-minute cache. Keep enough entries for both seasons, reject changed totals, and bypass cached recent days.
- Share immutable calendar keys across state and district totals while always reading current counts.
- Move the exact district outline coordinates into fingerprinted SVG assets. The large shared chart JavaScript chunk drops from approximately 776 KB to 100 KB before compression. The geometry is no longer repeated in HTML and executable JavaScript.
- Defer off-screen district detail tables and charts until their row approaches the viewport. Headings and district jump targets remain present, and each row also has a manual reveal button.

Validation includes 59 tests, focused lint and a production build. Tests cover every point in a Punjab-sized render, cancellation, reported zeros, missing days, cache expiry, corrected totals, and exact preservation of every district outline coordinate. Browser checks cover mobile width, district selection and marker popup content.
