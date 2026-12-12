<script>
    import { page } from '$app/stores';
    import { StateMap, CumulativeDataTable, FireCountChart, DistrictBarchart } from '$components';
    import { states } from '$lib/data/site_info.js';
    import {
        endDate,
        fires_data,
        isRangeMode,
        startDate,
        datePreset,
        calendarDay,
    } from '../stores.js';
    import { IntersectionObserver } from '$lib/utils';
    import {
        getFiresTotals,
        getFiresBreakupsByDistrict,
        periodTotal,
    } from '$lib/utils/datahelpers.js';
    import { parseISO } from 'date-fns';
    import { defaultDashboardPreset } from '$lib/utils/dashboardSummary.js';
    import { sharedDateUrl } from '$lib/utils/sharedDates.js';
    import FireLocations from './FireLocations.svelte';

    export let state,
        layout = 'default';

    let state_code, historical_data, isStatePage, headingLevel, subheadingLevel;

    // Variables for state map
    // TODO: Audit all variables for this component
    let totals_data, districts_data, total_count_list, district_breakups_list;

    let selectionTotal, selectionComplete;
    $: unassignedCount = periodTotal(
        historical_data?.unassigned?.dates,
        $startDate,
        $isRangeMode ? $endDate : $startDate,
    );
    $: selectionTotal = periodTotal(
        historical_data?.total.dates,
        $startDate,
        $isRangeMode ? $endDate : $startDate,
    );
    $: selectionComplete =
        selectionTotal !== null &&
        Object.values(historical_data?.districts ?? {}).every(
            (district) =>
                periodTotal(district.dates, $startDate, $isRangeMode ? $endDate : $startDate) !==
                null,
        );
    $: state_code = states[state].code;
    $: isStatePage = $page.params.state === state;
    $: headingLevel = 'h3';
    $: subheadingLevel = 'h4';
    $: stateUrl =
        ($datePreset === 'season' && defaultDashboardPreset(parseISO($calendarDay)) === 'season') ||
        $startDate == null
            ? states[state].url
            : sharedDateUrl(
                  'https://stubthestubble.com' + states[state].url,
                  new Date($startDate),
                  $isRangeMode ? new Date($endDate) : null,
              );

    $: historical_data = $fires_data?.[state_code + '_historical'];
    $: totals_data = historical_data?.total.dates;
    $: districts_data = historical_data?.districts;
    $: total_count_list = getFiresTotals(totals_data, $isRangeMode, $endDate, $startDate);
    $: district_breakups_list = getFiresBreakupsByDistrict(
        districts_data,
        $isRangeMode,
        $endDate,
        $startDate,
    );
</script>

{#key state}
    <div class="state-column">
        <div class="report-box">
            <svelte:element this={headingLevel} class="text-xl font-semibold mb-2">
                {#if isStatePage}{states[state].name}{:else}
                    <a href={stateUrl} class="hover:underline"
                        >{states[state].name} <span aria-hidden="true">→</span></a
                    >
                {/if}
            </svelte:element>
            {#if $fires_data?.errors?.[state_code + '_historical']}
                <p role="status" class="mb-3 text-sm text-grey">
                    {historical_data
                        ? 'Update failed. Showing saved counts.'
                        : 'Counts unavailable. Reload to retry.'}
                </p>
            {:else if historical_data && !selectionComplete}
                <p role="status" class="mb-3 text-sm text-grey">
                    {$fires_data?.pending?.[state_code + '_historical']
                        ? 'Loading counts…'
                        : $isRangeMode
                        ? 'Some reports are missing.'
                        : 'No crop report for this date.'}
                </p>
            {/if}
            {#if unassignedCount > 0}
                <p class="mb-3 text-sm text-grey">
                    {unassignedCount}
                    {unassignedCount === 1 ? 'fire' : 'fires'} with no district listed
                </p>
            {/if}
            <CumulativeDataTable
                data={historical_data?.total.dates}
                loading={Boolean($fires_data?.pending?.[state_code + '_historical'])}
            />
        </div>
        <div class="analysis">
            {#if historical_data}
                <div
                    class="flex flex-col {layout === 'narrow'
                        ? ''
                        : 'md:flex-row'} md:gap-16 mb-12 last:mb-0"
                >
                    <IntersectionObserver>
                        <svelte:element this={subheadingLevel} class="mb-6 text-xl font-semibold">
                            {states[state].name} by district
                        </svelte:element>
                        <div class="mb-8">
                            <!-- New districts lack older history. Keep known districts visible;
                             their missing neighbours remain grey instead of hiding the state. -->
                            <StateMap
                                complete={$isRangeMode
                                    ? Object.keys(total_count_list).length > 0
                                    : selectionTotal !== null}
                                {state}
                                totals_list={total_count_list}
                                {district_breakups_list}
                            />
                        </div>
                    </IntersectionObserver>
                    <IntersectionObserver>
                        <div class="mb-12 last:mb-0">
                            <svelte:element
                                this={subheadingLevel}
                                class="mb-6 text-xl font-semibold"
                            >
                                Top districts{isStatePage ? '' : ' in ' + states[state].name}
                            </svelte:element>
                            <DistrictBarchart
                                complete={selectionComplete}
                                totals_list={total_count_list}
                                {district_breakups_list}
                            />
                        </div>
                        <div class="mb-12 last:mb-0">
                            <svelte:element
                                this={subheadingLevel}
                                class="mb-4 text-xl font-semibold"
                            >
                                Daily fires{isStatePage ? '' : ' in ' + states[state].name}
                            </svelte:element>
                            <FireCountChart data={historical_data?.total.dates} />
                        </div>
                    </IntersectionObserver>
                </div>
            {/if}
            <IntersectionObserver>
                <FireLocations
                    dataPending={!historical_data &&
                        !$fires_data?.errors?.[state_code + '_historical']}
                    latestDate={Object.keys(historical_data?.total.dates ?? {})
                        .sort()
                        .at(-1)}
                    headingLevel={subheadingLevel}
                    {state_code}
                />
            </IntersectionObserver>
        </div>
    </div>
{/key}

<style>
    .report-box {
        background: #f4efe7;
        padding: 18px 22px;
        border: 1px solid #e4d9c9;
        border-radius: 12px;
    }
    .report-box a {
        color: #82421a;
    }
    .analysis {
        margin-block: 24px 32px;
    }
    @media (max-width: 740px) {
        .report-box {
            padding: 14px;
        }
        .analysis {
            margin-block: 10px 18px;
        }
    }
</style>
