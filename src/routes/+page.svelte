<script>
    import { StateSummary } from '$components';
    import { site } from '$lib/data/site_info.js';
    import SatelliteOverview from '$components/SatelliteOverview.svelte';
    import DatePicker from '$components/DatePicker.svelte';
</script>

<svelte:head>
    <meta
        name="description"
        content="Explore reported stubble-burning observations, season totals and data coverage for Punjab and Haryana."
    />
    <title>
        {site.name}
    </title>
</svelte:head>

<div class="dashboard-width">
    <SatelliteOverview />
    <DatePicker />
    <div class="state-grid">
        <StateSummary state="punjab" layout="narrow" />
        <StateSummary state="haryana" layout="narrow" />
    </div>
</div>
