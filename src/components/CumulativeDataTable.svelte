<script>
    import { endDate, startDate, isRangeMode, calendarDay, datePreset } from '../stores.js';
    import { format, parseISO } from 'date-fns';
    import { summaryPeriods } from '$lib/utils/dashboardSummary.js';
    import { periodTotal } from '$lib/utils/datahelpers.js';
    export let data,
        loading = false,
        style = 'default';
    $: selectedDate = $isRangeMode ? $endDate : $startDate;
    $: seasonView = $datePreset === 'season';
    $: periods = summaryPeriods(
        data,
        selectedDate,
        seasonView || $datePreset === 'latest' ? parseISO($calendarDay) : selectedDate,
    );
    $: coverage = periods.at(-1)?.coverage;
    $: minimal = style === 'minimal';
    $: cells =
        $isRangeMode && !seasonView && !minimal
            ? [
                  { label: 'Selected period', value: periodTotal(data, $startDate, $endDate) },
                  ...periods.slice(2),
              ]
            : periods;
</script>

{#if seasonView && coverage && !minimal}
    <div class="season-count">
        <strong
            >{coverage.value?.toLocaleString('en-IN') ??
                (loading ? 'Loading…' : 'No report')}</strong
        >
        {#if coverage.value != null}
            <span
                >{coverage.value === 1 ? 'fire reported' : 'fires reported'}{coverage.missing.length
                    ? ' (partial)'
                    : ''}</span
            >
        {/if}
    </div>
{:else}
    <dl class="metrics" class:minimal class:range={cells.length === 3} aria-busy={loading}>
        {#each cells as cell}
            <div>
                <dt>{cell.label}</dt>
                <dd>
                    {#if cell.value !== null}
                        {cell.value.toLocaleString('en-IN')}
                        {#if cell.coverage?.missing.length}<small>Partial</small>{/if}
                    {:else if loading}…{:else}<small>No report</small>{/if}
                </dd>
            </div>
        {/each}
    </dl>
{/if}
{#if coverage}
    {#if !minimal}
        <p class="coverage" role="status">
            {#if !seasonView}{coverage.crop} · {format(coverage.start, 'd MMM')} – {format(
                    coverage.through,
                    'd MMM yyyy',
                )} ·
            {/if}
            Data for {coverage.reportedDays} of {coverage.expectedDays}
            {coverage.expectedDays === 1 ? 'day' : 'days'}
            {#if coverage.missing.length && coverage.throughDate}
                · through {format(parseISO(coverage.throughDate), 'd MMM yyyy')}
            {/if}
        </p>
    {/if}
    {#if coverage.missing.length && !loading}
        <details class="mt-1 text-sm text-dark-grey">
            <summary class="cursor-pointer">Missing dates ({coverage.missing.length})</summary>
            <p>{coverage.missing.join(', ')}</p>
        </details>
    {/if}
{/if}

<style>
    .season-count {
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
    .metrics {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        text-align: center;
        font-size: 14px;
    }
    .metrics.range {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .metrics div {
        display: grid;
        grid-row: span 2;
        grid-template-rows: subgrid;
        padding: 8px 4px;
        border-left: 1px solid #d9cdbb;
    }
    .metrics div:first-child {
        border: 0;
    }
    dt {
        color: #50483f;
        align-self: end;
    }
    dd {
        font-weight: 650;
        font-size: 20px;
        align-self: center;
        font-variant-numeric: tabular-nums;
    }
    small {
        display: block;
        font-size: 13px;
        font-weight: 500;
    }
    @media (min-width: 1024px) {
        .metrics.minimal {
            height: 100%;
        }
        .minimal dt {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip-path: inset(50%);
        }
        .minimal div {
            display: flex;
            justify-content: center;
            align-items: center;
            border-left: 0;
        }
        .minimal dd {
            font-size: 16px;
        }
    }
    @media (max-width: 980px) {
        .metrics:not(.range) {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            row-gap: 4px;
        }
        .metrics:not(.range) div:nth-child(odd) {
            border-left: 0;
        }
        .metrics div {
            padding: 4px;
        }
        .metrics {
            font-size: 13px;
        }
        .season-count span {
            font-size: 14px;
        }
    }
</style>
