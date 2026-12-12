<script>
    import comparison from '$lib/data/iariSeasonComparison.json';
    import '$lib/styles/editorial.css';
</script>

<svelte:head>
    <title>IARI paddy-season comparison, 2020–2026 | Stub the Stubble</title>
    <meta
        name="description"
        content="A separate IARI series of paddy-season satellite detections in Punjab and Haryana, with source and comparability notes."
    />
</svelte:head>
<div class="editorial">
    <article class="editorial-wrap article-body">
        <p><a href="/insights/">Back to Insights</a></p>
        <h1>IARI paddy-season comparison, 2020–2026</h1>
        <p>
            Satellite detections reported by ICAR-IARI for <strong>{comparison.period}</strong> in each
            year. Source bulletin dated 30 November 2026; checked 12 December 2026.
        </p>
        <div class="overflow-x-auto">
            <table>
                <caption>IARI paddy-season totals, not unique physical fires or burned area</caption
                >
                <thead
                    ><tr
                        ><th scope="col">Year</th><th scope="col">Punjab</th><th scope="col"
                            >Haryana</th
                        ></tr
                    ></thead
                >
                <tbody
                    >{#each comparison.rows as row}<tr
                            ><th scope="row">{row.year}</th><td
                                >{row.punjab.toLocaleString('en-IN')}</td
                            ><td>{row.haryana.toLocaleString('en-IN')}</td></tr
                        >{/each}</tbody
                >
            </table>
        </div>
        <p>
            <a href={comparison.source}>Read IARI bulletin 77, table on PDF pages 26–28</a>. All 77
            daily rows in each state/year column sum to these 14 totals. All 154 daily values for
            the two states in 2026 agree with the published dashboard histories.
        </p>
        <h2>Keep the series separate</h2>
        <p>
            Older dashboard histories use the NRSC archive. This table is the IARI comparison series
            and does not replace or splice into that archive. For example, IARI reports 6,987 for
            Haryana in 2021; the legacy dashboard series reports 10,741. Mixing these sources would
            produce misleading year-to-year comparisons.
        </p>
        <p>
            Detections depend on satellite coverage, observation time, cloud and the publisher's
            processing. Repeated observations need not be distinct fires, fields or farms. Counts
            are not estimates of burned hectares, straw burned, emissions or health impacts. Sensor
            and method continuity must be reviewed before attributing a change to policy.
        </p>
        <p>
            The source bulletin is linked for inspection. A repackaged daily dataset is not offered
            while redistribution terms remain unverified.
        </p>
    </article>
</div>
