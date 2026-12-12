<script>
    import { startDate, endDate, datePreset } from '../stores.js';
    import { format, parseISO } from 'date-fns';
    import { reportCoverage, seasonCoverage } from '$lib/utils/season.js';
    import { reportRangeLabel } from '$lib/utils/dashboardSummary.js';

    export let data,
        loading = false;
    $: coverage = reportCoverage(data, $startDate, $endDate ?? $startDate);
    $: season =
        $datePreset === 'season' || $startDate == null
            ? null
            : seasonCoverage(data, new Date($endDate ?? $startDate));
    $: partial = coverage.missing.length > 0;
    $: waiting = loading && partial;
</script>

<div class="report-total" role="status" aria-busy={waiting}>
    {#if waiting}
        Loading…
    {:else if coverage.value == null}
        No report
    {:else}
        <strong>{coverage.value.toLocaleString('en-IN')}</strong>
        <span
            >{coverage.value === 1 ? 'fire reported' : 'fires reported'}{partial
                ? ' (partial)'
                : ''}</span
        >
    {/if}
</div>
{#if !waiting && partial && coverage.reportedDays}
    <p class="coverage">
        Data for {coverage.reportedDays} of {coverage.expectedDays} days
        {#if coverage.throughDate}
            · through {format(parseISO(coverage.throughDate), 'd MMM yyyy')}{/if}
    </p>
    <details class="mt-1 text-sm text-dark-grey">
        <summary class="cursor-pointer">Missing dates ({coverage.missing.length})</summary>
        <p>{coverage.missing.join(', ')}</p>
    </details>
{/if}
{#if !waiting && coverage.value == null && season?.value != null}
    <p class="coverage">
        {season.crop} · {reportRangeLabel(season.start, season.through)} · {season.value.toLocaleString(
            'en-IN',
        )} ({season.reportedDays} of {season.expectedDays} days)
    </p>
{/if}

<style>
    .report-total {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 4px 10px;
        color: #544633;
    }
    strong {
        font-size: clamp(1.9rem, 3.6vw, 2.6rem);
        line-height: 1.15;
        color: #282019;
        letter-spacing: -0.04em;
    }
    .coverage {
        font-size: 14px;
        color: #574d43;
        margin-top: 8px;
    }
</style>
