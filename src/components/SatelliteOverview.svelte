<script>
    import { onMount, tick } from 'svelte';
    import { format, parseISO } from 'date-fns';
    import { states } from '$lib/data/site_info.js';
    import snapshot from '$lib/data/dashboardSnapshot.json';
    import { fetchObservations } from '$lib/utils/observations.js';
    import LeafletMap from './LeafletMap.svelte';

    export let state = null;
    let data = snapshot.observations;
    let saved = false;
    let stale = false;
    let selection, mapState, preview;
    async function toggleMap(code) {
        mapState = mapState === code ? null : code;
        await tick();
        if (preview && preview.getBoundingClientRect().top > window.innerHeight - 180) {
            preview.scrollIntoView({ block: 'start' });
        }
    }
    $: visible = state ? [states[state]] : Object.values(states);
    $: days = Object.keys(data.firms.days).sort();
    $: latest = days.at(-1);
    $: day = days.includes(selection) ? selection : latest;
    $: highest = Math.max(
        1,
        ...days.flatMap((date) => visible.map((s) => data.firms.days[date][s.code].length)),
    );
    $: points = mapState
        ? data.firms.days[day][mapState].map((p) => ({
              ...p,
              observation_date: day,
              hotspot: true,
          }))
        : [];
    $: records = Object.entries(data.modis)
        .sort(([a], [b]) => b.localeCompare(a))
        .flatMap(([date, row]) =>
            row.points
                .filter((p) => visible.some((s) => s.code === p.state))
                .map((p) => ({ ...p, date })),
        );

    onMount(() => {
        let pending = false;
        const controller = new AbortController();
        const refresh = async () => {
            if (pending || document.hidden) return;
            pending = true;
            const request = new AbortController();
            const abort = () => request.abort();
            controller.signal.addEventListener('abort', abort);
            const timeout = setTimeout(abort, 12000);
            try {
                const next = await fetchObservations(fetch, request.signal);
                if (next.firms.through < data.firms.through) throw Error('Older observations');
                data = next;
                saved = false;
            } catch {
                saved = true;
            } finally {
                stale = Date.now() - Date.parse(data.firms.through) > 36 * 60 * 60 * 1000;
                pending = false;
                clearTimeout(timeout);
                controller.signal.removeEventListener('abort', abort);
            }
        };
        refresh();
        const timer = setInterval(refresh, 300000);
        window.addEventListener('online', refresh);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            controller.abort();
            clearInterval(timer);
            window.removeEventListener('online', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    });
</script>

<section class="observations" aria-labelledby="hotspots-heading">
    <div class="heading">
        <h1 id="hotspots-heading">
            {state ? states[state].name + ' satellite hotspots' : 'Satellite hotspots'}
        </h1>
        <div class="feed">
            <a href="https://firms.modaps.eosdis.nasa.gov/active_fire/">NASA FIRMS</a>
            · NOAA-20 ·
            <span
                >South Asia through {format(parseISO(latest), 'd MMM yyyy')}, {data.firms.through.slice(
                    11,
                    16,
                )} IST</span
            >
        </div>
    </div>
    <p class="intro">
        Satellites detect heat from fires and other sources. A hotspot alone cannot confirm stubble
        burning.
    </p>
    {#if saved || stale}<p class="warning" role="status">
            {saved
                ? 'Refresh unavailable. Showing saved observations.'
                : 'The satellite feed is delayed.'}
        </p>{/if}
    <div class="comparison" class:single={state}>
        {#each visible as item}
            {@const code = item.code}
            {@const count = data.firms.days[day][code].length}
            <section class="reading" aria-label={item.name + ' satellite observations'}>
                <div class="headline">
                    <h2>{item.name}</h2>
                    <div class="count">
                        <strong>{count.toLocaleString()}</strong>
                        {count === 1 ? 'hotspot' : 'hotspots'}
                    </div>
                    <span
                        >{format(parseISO(day), 'd MMM')}{day === latest
                            ? ' · provisional'
                            : ''}</span
                    >
                </div>
                <div class="days" aria-label="Choose a day">
                    {#each days as date}
                        {@const value = data.firms.days[date][code].length}
                        <button
                            class:active={date === day}
                            aria-pressed={date === day}
                            aria-label={item.name +
                                ', ' +
                                format(parseISO(date), 'd MMM yyyy') +
                                ', ' +
                                value +
                                ' hotspots'}
                            on:click={() => (selection = date === latest ? null : date)}
                        >
                            <b>{value}</b>
                            <span class="bar" style:height={(value / highest) * 40 + 'px'} />
                            <span>{format(parseISO(date), 'd MMM')}</span>
                        </button>
                    {/each}
                </div>
                <button
                    class="map-toggle"
                    aria-expanded={mapState === code}
                    on:click={() => toggleMap(code)}
                >
                    {mapState === code ? 'Close map' : 'View ' + item.name + ' hotspots'}
                    <span aria-hidden="true">{mapState === code ? '↑' : '→'}</span>
                </button>
            </section>
        {/each}
    </div>
    {#if mapState}
        <div class="preview" bind:this={preview}>
            <h2>
                {mapState === 'PB' ? 'Punjab' : 'Haryana'} · {format(parseISO(day), 'd MMM yyyy')} ·
                {points.length} hotspots
            </h2>
            {#if points.length}
                {#key mapState}<LeafletMap
                        state_code={mapState}
                        locations_data={points}
                        hotspots
                    />{/key}
            {:else}
                <p>No qualifying hotspots in this file. Satellite coverage can vary.</p>
            {/if}
        </div>
    {/if}
    <details>
        <summary>NRSC crop-area observations and satellite coverage</summary>
        <p>
            The <a href="https://bhuvan-app1.nrsc.gov.in/moef/">NRSC MODIS</a> files have partial coverage.
            These are the available detections over cropland in the last 30 days. Missing days have no
            verified count.
        </p>
        {#if records.length}
            <ul>
                {#each records as record}
                    <li>
                        {format(parseISO(record.date), 'd MMM yyyy')} · {record.state === 'PB'
                            ? 'Punjab'
                            : 'Haryana'} · {record.district ?? 'District unavailable'} · {record.lat}°
                        N, {record.lon}° E
                    </li>
                {/each}
            </ul>
        {:else}<p>No recent crop-area records available.</p>{/if}
        <p>
            NASA counts above include nominal and high confidence NOAA-20 VIIRS hotspots across all
            land types. The time shown is the last observation in the South Asia file. Zero means no
            matching hotspots in that file. A site can be detected more than once. Keep these counts
            separate from NRSC and crop reports. <a
                href="https://stub-the-stubble.github.io/data-pipeline/v2/observations.json"
                >Download observations</a
            >
        </p>
    </details>
</section>

<style>
    .observations {
        padding-block: 30px 22px;
        border-bottom: 1px solid #dedad3;
        margin-bottom: 22px;
    }
    .heading {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 4px 18px;
        flex-wrap: wrap;
    }
    h1 {
        font-size: clamp(1.65rem, 3vw, 2.25rem);
        font-weight: 650;
        line-height: 1.2;
        letter-spacing: -0.035em;
    }
    .feed,
    .intro,
    details,
    .headline span,
    .count {
        color: #54514b;
    }
    .feed,
    details {
        font-size: 0.875rem;
    }
    a {
        text-decoration: underline;
        text-underline-offset: 3px;
    }
    .intro {
        margin-block: 7px 18px;
        line-height: 1.5;
    }
    .warning {
        color: #7d411c;
        margin-bottom: 12px;
    }
    .comparison {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 24px;
    }
    .single {
        grid-template-columns: 1fr;
    }
    .reading {
        padding: 20px 22px 14px;
        background: white;
        border: 1px solid #dedad3;
        border-radius: 12px;
        display: grid;
        grid-template-columns: minmax(142px, 1fr) minmax(0, 2fr);
        column-gap: 16px;
        align-items: center;
    }
    h2 {
        font-weight: 600;
        font-size: 1.2rem;
        line-height: 1.25;
    }
    .count {
        display: flex;
        align-items: baseline;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 14px;
    }
    strong {
        font-size: 2.5rem;
        color: #8d451e;
        line-height: 1.3;
        letter-spacing: -0.04em;
        font-variant-numeric: tabular-nums;
    }
    .headline span {
        font-size: 13px;
    }
    .days {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 3px;
    }
    .days button {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        align-items: center;
        border-radius: 6px;
        padding: 6px 0;
        gap: 4px;
        font-size: 12px;
        white-space: nowrap;
        color: #574d43;
        min-height: 96px;
    }
    .days button:hover,
    .days button.active {
        background: #f9ebd9;
        color: #703808;
    }
    .days button.active {
        box-shadow: inset 0 -2px #934916;
    }
    .bar {
        background: #d9a16b;
        width: 52%;
        border-radius: 3px 3px 0 0;
    }
    .active .bar {
        background: #a64b15;
    }
    .map-toggle {
        grid-column: 1 / -1;
        text-align: left;
        color: #804118;
        font-weight: 600;
        font-size: 14px;
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid #eee9e2;
    }
    .map-toggle:hover {
        text-decoration: underline;
    }
    .map-toggle span {
        float: right;
    }
    .feed span {
        white-space: nowrap;
    }
    .preview {
        margin-top: 16px;
        scroll-margin-top: 12px;
    }
    .preview h2 {
        margin-bottom: 12px;
    }
    details {
        margin-top: 14px;
    }
    summary {
        cursor: pointer;
        width: fit-content;
    }
    details p,
    details ul {
        max-width: 85ch;
        margin-top: 10px;
    }
    details ul {
        list-style: disc;
        padding-left: 20px;
        max-height: 12rem;
        overflow: auto;
    }
    @media (max-width: 1080px) {
        .reading {
            grid-template-columns: 1fr;
            padding: 14px;
        }
        .headline {
            display: flex;
            align-items: center;
            gap: 4px 12px;
            flex-wrap: wrap;
            margin-bottom: 6px;
        }
        .headline h2 {
            margin-right: auto;
        }
        .count strong {
            font-size: 1.8rem;
        }
        .comparison {
            gap: 14px;
        }
    }
    @media (max-width: 740px) {
        .observations {
            padding-block: 20px 16px;
            margin-bottom: 16px;
        }
        .comparison {
            grid-template-columns: 1fr;
        }
        .intro {
            font-size: 14px;
            margin-bottom: 12px;
        }
        .feed,
        details {
            font-size: 13px;
        }
        .days button {
            min-height: 88px;
            padding: 4px 0;
            gap: 2px;
        }
        .headline span {
            font-size: 12px;
        }
        .map-toggle {
            margin-top: 7px;
            padding-top: 8px;
        }
        .reading {
            padding: 10px 14px;
        }
        .headline h2 {
            font-size: 17px;
        }
    }
    @media (max-width: 380px) {
        .days button {
            font-size: 11px;
        }
        .days {
            gap: 1px;
        }
        .reading {
            padding: 10px;
        }
        .headline {
            gap: 4px 8px;
        }
        .headline span {
            font-size: 11px;
        }
    }
</style>
