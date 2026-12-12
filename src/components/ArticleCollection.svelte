<script>
    import articles from '$lib/data/articles.json';
    import { articlePresentation } from '$lib/utils/editorial.js';
    import '$lib/styles/editorial.css';
    export let category;
    let topic = 'All topics';
    $: title = category === 'insights' ? 'Insights' : 'Resources';
    $: entries = articles
        .filter((a) => a.category === category)
        .map((a) => ({ ...a, ...articlePresentation(a) }));
    $: topics = ['All topics', ...new Set(entries.map((a) => a.topic))];
    $: visible = entries.filter((a) => topic === 'All topics' || a.topic === topic);
    $: featured = visible[0];
</script>

<svelte:head
    ><title>{title} | Stub the Stubble</title><meta
        name="description"
        content={category === 'insights'
            ? 'Articles on stubble burning and air quality in North India.'
            : 'Paddy straw use in Punjab and Saroja Earth’s work on stubble burning.'}
    /></svelte:head
>
<div class="editorial">
    <div class="editorial-wrap pb-8">
        <header class="collection-heading">
            <h1>{title}</h1>
            {#if category === 'insights'}
                <label class="topic-filter"
                    >Topic
                    <select bind:value={topic} aria-label="Filter insights by topic">
                        {#each topics as item}<option>{item}</option>{/each}
                    </select>
                </label>
            {/if}
        </header>
        <aside class="collection-intro">
            {#if category === 'insights'}
                <a class="editorial-link" href="/insights/iari-paddy-comparison/"
                    >Paddy fires by year, 2020–2026 →</a
                >
            {:else}
                <a class="editorial-link" href="/resources/biomass-evidence/"
                    >Paddy straw at Sukhbir Agro Energy, 2023 →</a
                >
            {/if}
        </aside>
        {#if featured}<article class="featured-story" class:illustrated={featured.image}>
                {#if featured.image}
                    <div class="feature-visual">
                        <img
                            src={featured.image.src}
                            alt={featured.image.alt}
                            width="1200"
                            height="830"
                        />
                    </div>
                {/if}
                <div class="feature-copy">
                    <p class="eyebrow">{featured.topic}</p>
                    <h2>
                        <a class="story-link" href={'/' + featured.slug + '/'}>{featured.title}</a>
                    </h2>
                    <div class="story-byline">
                        <strong>{featured.author}</strong><span
                            ><time datetime={featured.published}>{featured.date}</time> · {featured.minutes}
                            min read</span
                        >
                    </div>
                </div>
            </article>{/if}
        {#if visible.length > 1}<section class="more-stories" aria-labelledby="more-stories-title">
                <div class="section-label">
                    <h2 id="more-stories-title">More articles</h2>
                </div>
                {#each visible.slice(1) as article}<article class="story-row">
                        <div class="row-topic">
                            <span class="eyebrow">{article.topic}</span><time
                                datetime={article.published}>{article.date}</time
                            >
                        </div>
                        <div>
                            <h3>
                                <a class="story-link" href={'/' + article.slug + '/'}
                                    >{article.title}</a
                                >
                            </h3>
                            <span class="row-author"
                                >{article.author} · {article.minutes} min read</span
                            >
                        </div>
                        <span class="row-arrow" aria-hidden="true">↗</span>
                    </article>{/each}
            </section>{/if}
    </div>
</div>
