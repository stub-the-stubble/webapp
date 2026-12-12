<script>
    import comparison from '$lib/data/iariSeasonComparison.json';
    import '$lib/styles/editorial.css';
</script>

<svelte:head>
    <title>Paddy fires by year, 2020–2026 | Stub the Stubble</title>
    <meta
        name="description"
        content="Paddy fire counts in Punjab and Haryana from 15 September to 30 November each year, as reported by ICAR-IARI."
    />
</svelte:head>
<div class="editorial">
    <article class="editorial-wrap article-body brief">
        <a class="article-back" href="/insights/">← Insights</a>
        <h1>Paddy fires by year</h1>
        <table>
            <caption>Fires reported from {comparison.period} each year</caption>
            <thead>
                <tr
                    ><th scope="col">Year</th><th scope="col">Punjab</th><th scope="col">Haryana</th
                    ></tr
                >
            </thead>
            <tbody>
                {#each comparison.rows as row}
                    <tr>
                        <th scope="row">{row.year}</th>
                        <td>{row.punjab.toLocaleString('en-IN')}</td>
                        <td>{row.haryana.toLocaleString('en-IN')}</td>
                    </tr>
                {/each}
            </tbody>
        </table>
        <p>
            ICAR-IARI counts satellite detections. A fire can appear more than once. Clouds can hide
            fires.
        </p>
        <p>
            Older dashboard figures come from NRSC. The two sources count differently. For Haryana
            in 2021, ICAR-IARI reported 6,987 and NRSC reported 10,741.
        </p>
        <a href={comparison.source}>ICAR-IARI bulletin, 30 November 2026 (PDF, pp. 26–28)</a>
    </article>
</div>

<style>
    table {
        width: 100%;
        margin-bottom: 24px;
        font-variant-numeric: tabular-nums;
    }
    caption {
        text-align: left;
        margin-bottom: 16px;
    }
    th,
    td {
        text-align: right;
        padding: 8px 0;
        border-bottom: 1px solid var(--rule);
    }
    th:first-child {
        text-align: left;
    }
    tbody tr:last-child {
        font-weight: 650;
        color: var(--accent);
    }
</style>
