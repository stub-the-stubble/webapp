<script>
    import { endDate, startDate, isRangeMode, calendarDay, datePreset } from '../stores.js';
    import { format, parseISO } from 'date-fns';
    import { summaryPeriods } from '$lib/utils/dashboardSummary.js';
    export let data,
        loading = false,
        style = 'default';
    $: selectedDate = $isRangeMode ? $endDate : $startDate;
    $: periods = summaryPeriods(
        data,
        selectedDate,
        $datePreset === 'latest' ? parseISO($calendarDay) : selectedDate,
    );
    $: coverage = periods.find((cell) => cell.coverage)?.coverage;
    $: cells = periods.length
        ? periods
        : ['Day', 'Previous day', 'Month', 'Season'].map((label) => ({ label, value: null }));
</script>

<div
    class="grid grid-cols-4 w-full text-center {style === 'minimal'
        ? 'h-full text-sm'
        : 'bg-light-grey text-sm xs:text-base'}"
    aria-busy={loading}
>
    {#each cells as cell}
        <div class="min-w-0 border-r border-lightest-grey last:border-r-0">
            <div
                class="px-1 py-3 font-medium {style === 'minimal'
                    ? 'md:sr-only'
                    : 'border-b border-lightest-grey'}"
            >
                {cell.label}
            </div>
            <div
                class="px-1 py-3 font-semibold tabular-nums"
                title={cell.value !== null
                    ? undefined
                    : loading
                    ? 'Loading data'
                    : 'Not reported for this period'}
            >
                {#if cell.value !== null}{cell.value.toLocaleString()}{#if cell.coverage?.missing.length}<span
                            class="block text-xs font-normal">Partial</span
                        >{/if}
                {:else if loading}<span class="animate-pulse" aria-label="Loading data">…</span>
                {:else if cell.value === null}<span aria-label="Not reported"> -- </span>
                {/if}
            </div>
        </div>
    {/each}
</div>
{#if coverage}
    <p class="mt-2 text-xs text-grey" role="status">
        {coverage.crop} season: {coverage.reportedDays} of {coverage.expectedDays} reporting days available.
        {#if coverage.throughDate}Through {format(
                parseISO(coverage.throughDate),
                'd MMM yyyy',
            )}.{/if}
        {#if !coverage.active}{#if $datePreset === 'latest'}Reporting season ended {format(
                    coverage.end,
                    'd MMM yyyy',
                )}.{:else}Selected date is outside the reporting season ({format(
                    coverage.start,
                    'd MMM',
                )} -- {format(coverage.end, 'd MMM yyyy')}).{/if}{/if}
    </p>
    {#if coverage.missing.length && !loading}
        <details class="mt-1 text-xs text-grey">
            <summary class="cursor-pointer"
                >Missing reporting dates ({coverage.missing.length})</summary
            >
            <p>{coverage.missing.join(', ')}</p>
        </details>
    {/if}
{/if}
