<script>
    import FireCountChart from './FireCountChart.svelte';
    import { simpleKebab } from '$lib/utils/stringHelpers.js';
    import { startDate, endDate } from '../stores.js';
    import { reportCoverage } from '$lib/utils/season.js';
    export let name,
        data,
        loading = false;
    let expanded = false;
    $: coverage = reportCoverage(data, $startDate, $endDate ?? $startDate);
</script>

<details id={simpleKebab(name)} bind:open={expanded} class="district-row">
    <summary>
        <span>{name}</span>
        <strong>
            {#if loading && coverage.missing.length}…
            {:else if coverage.value == null}No report
            {:else}
                {coverage.value.toLocaleString('en-IN')}
                {#if coverage.missing.length}<small
                        >({coverage.reportedDays} of {coverage.expectedDays} days)</small
                    >{/if}
            {/if}
        </strong>
    </summary>
    {#if expanded}
        <FireCountChart {data} height={220} />
    {/if}
</details>

<style>
    details {
        border-top: 1px solid #dedad3;
        transition: background-color 0.3s;
    }
    summary {
        cursor: pointer;
        line-height: 1.5;
        padding: 14px 4px;
        color: #382e25;
        font-size: 0.94rem;
    }
    summary::marker {
        color: #925327;
    }
    summary span {
        margin-left: 6px;
    }
    strong {
        float: right;
        font-variant-numeric: tabular-nums;
        font-weight: 600;
    }
    small {
        font-weight: 400;
    }
    summary::after {
        content: '';
        display: block;
        clear: both;
    }
    details[open] {
        padding-bottom: 12px;
    }
</style>
