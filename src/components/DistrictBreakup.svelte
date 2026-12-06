<script>
    import DistrictDetail from './DistrictDetail.svelte';
    import { states } from '$lib/data/site_info.js';
    import { fires_data, startDate, endDate, isRangeMode } from '../stores.js';
    import { summaryPeriods } from '$lib/utils/dashboardSummary.js';

    export let state, state_code, historical_data, districts_data;
    $: periods = summaryPeriods(null, $isRangeMode ? $endDate : $startDate).map((p) => p.label);

    $: state_code = states[state].code;

    $: if ($fires_data && historical_data !== $fires_data[state_code + '_historical']) {
        historical_data = $fires_data[state_code + '_' + 'historical'];
        districts_data = Object.entries(historical_data?.districts ?? {});
    }
</script>

<h2 class="mb-6 text-2xl font-semibold capitalize">District-Wise Data Breakup</h2>
<div class="mb-12 last:mb-0">
    {#if historical_data}
        <div
            class="hidden md:flex md:justify-between md:items-center md:gap-4 px-2 md:border-b md:border-dashed md:border-lightish-grey bg-lightest-grey/90 backdrop-blur-sm z-10"
        >
            <div class="basis-1/6 flex-none" />
            <div class="md:basis-2/5 md:flex-none flex">
                {#each periods as period}
                    <div
                        class="basis-1/4 w-1/4 flex-none flex justify-center items-center px-1 py-4 text-center capitalize border-l last:border-r border-dashed border-lightish-grey"
                    >
                        <span class="font-normal break-words">
                            {period}
                        </span>
                    </div>
                {/each}
            </div>
            <div class="basis-2/5 flex-none" />
        </div>
        {#each districts_data as [name, district] (name)}
            <DistrictDetail
                {name}
                data={district.dates}
                loading={Boolean($fires_data?.pending?.[state_code + '_historical'])}
            />
        {/each}
    {/if}
</div>
