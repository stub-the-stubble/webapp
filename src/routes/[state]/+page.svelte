<script>
    import { DatePicker, StateSummary, DistrictBreakup } from '$components';
    import { page } from '$app/stores';
    import { site, states } from '$lib/data/site_info.js';

    import SatelliteOverview from '$components/SatelliteOverview.svelte';
    let state;

    $: state = $page.params.state ?? state;
</script>

<svelte:head>
    <meta
        name="description"
        content={`Explore ${states[state].name} fire observations, district counts, reporting coverage and season maps.`}
    />
    <title>
        {states[state].name} - {site.name}
    </title>
</svelte:head>

<div class="dashboard-width">
    {#key state}<SatelliteOverview {state} />{/key}
    <DatePicker />
    <div class="mb-12">
        <StateSummary {state} />
    </div>
    <DistrictBreakup {state} />
</div>
