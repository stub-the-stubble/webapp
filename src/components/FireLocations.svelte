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
    $: singleDaySeason = dates.length === 1 ? getMonitoringSeason(parseISO(dates[0])) : null;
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
            const loader = selectedPeriod === 'season' ? loadSeasonLocations : loadLocations;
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
            >Fire locations</svelte:element
        >
        <select
            aria-label={`${state_code} fire location period`}
            bind:value={period}
            on:change={() => (followsDefault = false)}
            class="max-w-full rounded border border-light-brown bg-white px-3 py-2 text-sm"
        >
            <option value="selected" selected={period === 'selected'}>Dashboard dates</option>
            <option value="latest" selected={period === 'latest'}>Latest reported</option>
            <option value="today" selected={period === 'today'}>Today</option>
            <option value="yesterday" selected={period === 'yesterday'}>Yesterday</option>
            <option value="week" selected={period === 'week'}>7 days</option>
            <option value="month" selected={period === 'month'}>Month</option>
            <option value="thirty" selected={period === 'thirty'}>30 days</option>
            <option value="season" selected={period === 'season'}
                >{season.crop} season{season.active ? '' : ' (ended)'}</option
            >
        </select>
    </div>
    <p class="text-xs text-dark-grey mb-3">
        Map period is chosen separately from the dashboard dates shared in the URL.
    </p>
    {#if period === 'season' && !season.active}
        <p class="text-sm text-grey mb-3">
            Reporting ended {format(season.end, 'd MMM yyyy')}. Showing this season's available fire
            locations.
        </p>
    {/if}
    <div role="status" aria-live="polite" class="text-sm text-grey mb-3 min-h-[20px]">
        {#if result?.availableDays > 0}
            <span class="font-medium text-black"
                >{result.locations.length.toLocaleString()} fires{loading ? ' so far' : ''}</span
            >
            · {rangeLabel}
            {#if result.saved} · Saved locations{/if}
            {#if loading}
                · Loading {result.availableDays}/{dates.length} days…
            {:else}
                · {result.availableDays} of {dates.length} reporting days available{/if}
        {:else if loading || dataPending || (!mounted && dates.length && !initialLocations)}Loading
            locations…
        {:else if !dates.length && $startDate != null}Choose a period of one year or less to view
            locations.
        {:else}No report{rangeLabel ? ` · ${rangeLabel}` : ''}{/if}
    </div>
    {#if singleDaySeason && !singleDaySeason.active}
        <p class="text-sm text-grey mb-3">
            {format(parseISO(dates[0]), 'd MMM yyyy')} is outside the {singleDaySeason.crop.toLowerCase()}
            reporting window ({format(singleDaySeason.start, 'd MMM yyyy')} -- {format(
                singleDaySeason.end,
                'd MMM yyyy',
            )}).
        </p>
    {/if}
    <p class="text-xs text-grey mb-3">
        <strong>0 fires</strong> means the available reports recorded no fires.
        <strong>No report</strong> means data is missing or could not be loaded; it does not mean zero
        fires.
    </p>
    {#if result?.loadError}<p class="text-xs text-grey mb-3" role="status">
            Could not load the season locations.
        </p>{/if}
    {#if !loading && (result?.loadError || result?.missing.length)}
        <button
            class="text-sm underline mb-3"
            on:click={() => refresh(dates, state_code, initialLocations, totals, period)}
            >Retry locations</button
        >
    {/if}
    {#if result?.timedOut}<p class="text-xs text-grey mb-3" role="status">
            Some dates took too long to load.
        </p>{/if}
    {#if result?.missing.length}
        <details class="text-xs text-grey mb-3">
            <summary class="cursor-pointer">Missing dates ({result.missing.length})</summary>
            <p class="mt-1">{result.missing.join(', ')}</p>
        </details>
    {/if}
    <LeafletMap locations_data={result?.locations ?? []} {state_code} />
</section>
