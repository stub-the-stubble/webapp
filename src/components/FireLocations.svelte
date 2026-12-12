<script>
    import { onMount, onDestroy } from 'svelte';
    import { format, parseISO } from 'date-fns';
    import LeafletMap from './LeafletMap.svelte';
    import {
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
    import {
        reportDates,
        reportPresets,
        dashboardPresetRange,
        reportRangeLabel,
    } from '$lib/utils/dashboardSummary.js';
    import { getMonitoringSeason } from '$lib/utils/season.js';
    import { loadSeasonLocations } from '$lib/utils/seasonLocations.js';
    export let state_code,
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
    $: days = reportDates($fires_data, state_code, $calendarDay);
    $: selectedLabel = reportRangeLabel($startDate, $endDate);
    $: options = reportPresets(days, parseISO($calendarDay)).filter(
        (option) => defaultPeriod === 'season' || option.date !== selectedLabel,
    );
    $: override = period !== 'selected' && !followsDefault;
    $: range = override
        ? dashboardPresetRange(period, days.at(-1), parseISO($calendarDay), days.at(-2))
        : null;
    $: dates = range
        ? selectedLocationDates(range.start, range.end, Boolean(range.end))
        : selectedLocationDates($startDate, $endDate, $isRangeMode);
    $: initialFiles = dates.map((date) => snapshot.locations[`${state_code}/${date}`]);
    $: initialLocations =
        initialFiles.length && initialFiles.every(Boolean)
            ? summarizeLocations(initialFiles, dates)
            : null;
    $: if (!mounted) result = initialLocations;
    $: rangeLabel = dates.length
        ? reportRangeLabel(parseISO(dates[0]), parseISO(dates.at(-1)))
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
            on:change={(event) => (followsDefault = event.currentTarget.value === defaultPeriod)}
            class="max-w-full rounded border border-light-brown bg-white px-3 py-2 text-sm"
        >
            {#if defaultPeriod !== 'season'}
                <option value="selected" selected={period === 'selected'}>Report dates</option>
            {/if}
            {#each options as option}
                <option value={option.id} selected={period === option.id}
                    >{['latest', 'previous'].includes(option.id)
                        ? option.date
                        : option.label}</option
                >
            {/each}
        </select>
    </div>
    <div role="status" aria-live="polite" class="text-sm text-grey mb-3 min-h-[20px]">
        {#if result?.availableDays > 0}
            {#if override || loading || result.missing.length || result.saved || result.locations.length === 0}
                <span class="font-medium text-black"
                    >{result.locations.length.toLocaleString()}
                    {result.locations.length === 1 ? 'fire' : 'fires'}{loading
                        ? ' so far'
                        : ''}</span
                >
                ·
            {/if}{rangeLabel}
            {#if result.saved} · Saved locations{/if}
            {#if loading}
                · Loading {result.availableDays}/{dates.length} days…
            {:else if dates.length > 1 && (override || result.missing.length || result.saved)}· <span
                    class="whitespace-nowrap">{result.availableDays} of {dates.length} days</span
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
