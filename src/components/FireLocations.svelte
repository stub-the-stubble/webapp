<script>
    import { onMount, onDestroy } from 'svelte';
    import { format, parseISO } from 'date-fns';
    import LeafletMap from './LeafletMap.svelte';
    import {
        locationViewDates,
        selectedLocationDates,
        loadLocations,
        summarizeLocations,
        defaultLocationPeriod,
    } from '$lib/utils/fireLocations.js';
    import {
        startDate,
        endDate,
        isRangeMode,
        calendarDay,
        datePreset,
        fires_data,
    } from '../stores.js';
    import { locationCache } from '$lib/utils/locationCache.js';
    import snapshot from '$lib/data/dashboardSnapshot.json';
    import { getMonitoringSeason } from '$lib/utils/season.js';
    import { loadSeasonLocations } from '$lib/utils/seasonLocations.js';
    export let state_code,
        latestDate,
        dataPending = false,
        headingLevel = 'h2';
    let period = 'selected',
        followsDefault = true,
        mounted = false,
        loading = false,
        result = null;
    let request;
    $: totals = $fires_data?.[`${state_code}_historical`]?.total.dates ?? {};
    // A response for the other state must not cancel this map's downloads.
    $: revision = $fires_data?.revisions?.[`${state_code}_historical`] ?? 0;
    let lastSelection;
    $: selection = `${$startDate}/${$endDate}/${$isRangeMode}/${$datePreset}`;
    $: if (selection !== lastSelection) {
        lastSelection = selection;
        followsDefault = true;
    }
    $: defaultPeriod = defaultLocationPeriod(parseISO($calendarDay), $datePreset);
    $: if (followsDefault) period = defaultPeriod;
    $: dates =
        period === 'selected'
            ? selectedLocationDates($startDate, $endDate, $isRangeMode)
            : locationViewDates(period, latestDate, parseISO($calendarDay));
    $: season = getMonitoringSeason(parseISO($calendarDay));
    $: initialFiles = dates.map((date) => snapshot.locations[`${state_code}/${date}`]);
    $: initialLocations =
        initialFiles.length && initialFiles.every(Boolean)
            ? summarizeLocations(initialFiles, dates)
            : null;
    $: if (!mounted) result = initialLocations;
    $: rangeLabel = dates.length
        ? dates.length === 1
            ? format(parseISO(dates[0]), 'd MMM yyyy')
            : `${format(parseISO(dates[0]), 'd MMM')} – ${format(
                  parseISO(dates.at(-1)),
                  'd MMM yyyy',
              )}`
        : '';
    onMount(() => {
        mounted = true;
    });
    onDestroy(() => request?.abort());
    let lastRequestKey, lastLoadKey;
    $: loadKey = JSON.stringify([state_code, period, dates, dates.map((day) => totals[day])]);
    $: requestKey = JSON.stringify([dates, state_code, revision, period]);
    $: if (mounted && requestKey !== lastRequestKey) {
        // The initial history refresh often confirms the saved counts while the
        // season file is still downloading. Let that identical request finish.
        // Changed dates/counts still cancel it; later refreshes still revalidate.
        const sameLoadInProgress = loading && loadKey === lastLoadKey;
        lastRequestKey = requestKey;
        lastLoadKey = loadKey;
        if (!sameLoadInProgress) refresh(dates, state_code, initialLocations, totals, period);
    }
    async function refresh(requestedDates, state, savedLocations, reportedTotals, selectedPeriod) {
        request?.abort();
        if (!requestedDates.length) {
            request = null;
            result = null;
            loading = false;
            return;
        }
        const current = new AbortController();
        request = current;
        loading = !savedLocations;
        result = savedLocations;
        try {
            const monitoring = getMonitoringSeason(parseISO(requestedDates[0]));
            const fullSeason =
                requestedDates[0] === format(monitoring.start, 'yyyy-MM-dd') &&
                requestedDates.at(-1) === format(monitoring.end, 'yyyy-MM-dd');
            const loader =
                selectedPeriod === 'season' || fullSeason ? loadSeasonLocations : loadLocations;
            const loaded = await loader(
                fetch,
                state,
                requestedDates,
                current.signal,
                locationCache,
                {
                    totals: reportedTotals,
                    onProgress: (partial) => {
                        if (request !== current) return;
                        if (partial.availableDays) result = partial;
                        loading = partial.pending.length > 0;
                    },
                },
            );
            if (request === current)
                result = loaded.availableDays
                    ? loaded
                    : savedLocations
                    ? { ...savedLocations, saved: true }
                    : loaded;
        } catch (error) {
            if (error.name !== 'AbortError' && request === current)
                result = savedLocations
                    ? { ...savedLocations, saved: true }
                    : {
                          locations: [],
                          missing: requestedDates,
                          availableDays: 0,
                      };
        } finally {
            if (request === current) loading = false;
        }
    }
</script>

<section class="mb-8">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
        <svelte:element this={headingLevel} class="text-xl font-semibold"
            >{state_code === 'PB' ? 'Punjab' : 'Haryana'} fire map</svelte:element
        >
        <select
            aria-label={`${state_code} fire location period`}
            bind:value={period}
            on:change={() => (followsDefault = false)}
            class="max-w-full rounded border border-light-brown bg-white px-3 py-2 text-sm"
        >
            <option value="selected" selected={period === 'selected'}>Report dates</option>
            <option value="latest" selected={period === 'latest'}>Latest report</option>
            <option value="today" selected={period === 'today'}>Today</option>
            <option value="yesterday" selected={period === 'yesterday'}>Yesterday</option>
            <option value="week" selected={period === 'week'}>7 days</option>
            <option value="month" selected={period === 'month'}>Month</option>
            <option value="thirty" selected={period === 'thirty'}>30 days</option>
            <option value="season" selected={period === 'season'}>{season.crop} season</option>
        </select>
    </div>
    <div role="status" aria-live="polite" class="text-sm text-grey mb-3 min-h-[20px]">
        {#if result?.availableDays > 0}
            <span class="font-medium text-black"
                >{result.locations.length.toLocaleString()}
                {result.locations.length === 1 ? 'fire' : 'fires'}{loading ? ' so far' : ''}</span
            >
            · {rangeLabel}
            {#if result.saved} · Saved locations{/if}
            {#if loading}
                · Loading {result.availableDays}/{dates.length} days…
            {:else if dates.length > 1}· <span class="whitespace-nowrap"
                    >{result.availableDays} of {dates.length} days</span
                >{/if}
        {:else if loading || dataPending || (!mounted && dates.length && !initialLocations)}Loading
            locations…
        {:else if !dates.length && $startDate != null}Choose up to one year for the map.
        {:else if result?.loadError}Map data unavailable
        {:else}No report{rangeLabel ? ` · ${rangeLabel}` : ''}{/if}
    </div>
    {#if !loading && (result?.loadError || result?.missing.length)}
        <button
            class="text-sm underline mb-3"
            on:click={() => refresh(dates, state_code, initialLocations, totals, period)}
            >Retry</button
        >
    {/if}
    {#if result?.timedOut}<p class="text-xs text-grey mb-3" role="status">
            Some dates timed out.
        </p>{/if}
    {#if result?.missing.length && dates.length > 1}
        <details class="text-xs text-grey mb-3">
            <summary class="cursor-pointer">Missing dates ({result.missing.length})</summary>
            <p class="mt-1">{result.missing.join(', ')}</p>
        </details>
    {/if}
    <LeafletMap locations_data={result?.locations ?? []} {state_code} />
</section>
