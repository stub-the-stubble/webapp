<script>
    import { Header, Footer, StateSummary, DistrictBreakup } from '$components';
    import { page } from '$app/stores';
    import { site, states } from '$lib/data/site_info.js';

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

<div class="container my-12">
    <div class="w-full xl:w-5/6 mx-auto">
        <div class="mb-24">
            <StateSummary {state} />
        </div>
        <DistrictBreakup {state} />
    </div>
</div>
