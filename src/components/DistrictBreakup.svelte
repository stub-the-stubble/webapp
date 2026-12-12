<script>
    import DistrictDetail from './DistrictDetail.svelte';
    import { states } from '$lib/data/site_info.js';
    import { fires_data, startDate, endDate } from '../stores.js';
    import { reportCoverage } from '$lib/utils/season.js';
    import { reportRangeLabel } from '$lib/utils/dashboardSummary.js';
    export let state;
    $: key = states[state].code + '_historical';
    $: history = $fires_data?.[key];
    $: coverage = reportCoverage(history?.total.dates, $startDate, $endDate ?? $startDate);
    $: loading = Boolean($fires_data?.pending?.[key]);
</script>

{#if history && coverage.reportedDays}
    <section class="mb-12" aria-labelledby="district-title">
        <header>
            <h2 id="district-title" class="text-xl font-semibold">District totals</h2>
            <span>{reportRangeLabel($startDate, $endDate)}</span>
        </header>
        {#each Object.entries(history.districts) as [name, district] (name)}
            <DistrictDetail {name} data={district.dates} {loading} />
        {/each}
    </section>
{/if}

<style>
    header {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 6px 14px;
        justify-content: space-between;
        padding-bottom: 12px;
    }
    header span {
        color: #574d43;
        font-size: 0.9rem;
    }
</style>
