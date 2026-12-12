<script>
    import { startDate, endDate, isRangeMode, datePreset, calendarDay } from '../stores.js';
    import { parseISO } from 'date-fns';
    import { defaultDashboardPreset } from '$lib/utils/dashboardSummary.js';
    import { sharedDateUrl } from '$lib/utils/sharedDates.js';
    import { page } from '$app/stores';
    import logo from '$lib/assets/logo/stub_the_stubble_icon.svg';
    $: isDashboard = ['/', '/punjab', '/haryana'].includes(
        $page.url.pathname.replace(/\/$/, '') || '/',
    );
    $: selectionQuery =
        ($datePreset !== 'season' || defaultDashboardPreset(parseISO($calendarDay)) !== 'season') &&
        $startDate != null
            ? sharedDateUrl(
                  'https://stubthestubble.com/',
                  new Date($startDate),
                  $isRangeMode ? new Date($endDate) : null,
              ).slice(1)
            : '';

    let primaryNavItems = [
        {
            text: 'Dashboard',
            url: '/',
        },
        {
            text: 'Punjab',
            url: '/punjab',
        },
        {
            text: 'Haryana',
            url: '/haryana',
        },
    ];
    let secondaryNavItems = [
        {
            text: 'Insights',
            url: '/insights/',
        },
        {
            text: 'Resources',
            url: '/resources/',
        },
    ];
</script>

{#if !isDashboard}
    <header class="publication-header">
        <nav aria-label="Main navigation">
            <a class="publication-brand" href="/"
                ><img src={logo} alt="" width="16" height="40" /><span>Stub the Stubble</span></a
            >
            <div>
                <a href="/">Dashboard</a><a
                    href="/insights/"
                    aria-current={$page.url.pathname === '/insights/' ? 'page' : undefined}
                    >Insights</a
                ><a
                    href="/resources/"
                    aria-current={$page.url.pathname === '/resources/' ? 'page' : undefined}
                    >Resources</a
                >
            </div>
        </nav>
    </header>
{:else}
    <header class="dashboard-header">
        <nav aria-label="Main navigation" class="dashboard-width">
            <a href="/" class="publication-brand"
                ><img src={logo} alt="" width="12" height="36" />Stub the Stubble</a
            >
            <div class="links">
                {#each [...primaryNavItems, ...secondaryNavItems] as item}
                    <a
                        href={item.url + (primaryNavItems.includes(item) ? selectionQuery : '')}
                        aria-current={($page.url.pathname.replace(/\/$/, '') || '/') === item.url
                            ? 'page'
                            : undefined}>{item.text}</a
                    >
                {/each}
            </div>
        </nav>
    </header>
{/if}

<style>
    .dashboard-header {
        background: white;
        border-bottom: 1px solid #dedad3;
    }
    .dashboard-header nav,
    .links {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 12px 24px;
    }
    .dashboard-header nav {
        padding-block: 15px;
    }
    .links {
        font-size: 15px;
        font-weight: 500;
    }
    .links a:hover,
    .links a[aria-current] {
        color: #864719;
        text-decoration: underline;
        text-underline-offset: 5px;
    }
    @media (max-width: 780px) {
        .links {
            width: 100%;
            gap: 8px;
            font-size: 14px;
        }
        .dashboard-header nav {
            padding-block: 12px;
        }
    }
    @media (max-width: 375px) {
        .links {
            font-size: 13px;
            gap: 6px;
        }
    }

    .publication-header {
        background: #fff;
        border-bottom: 1px solid #e0e5e2;
        position: sticky;
        top: 0;
        z-index: 50;
    }
    .publication-header nav {
        width: min(1120px, calc(100% - 64px));
        margin: auto;
        min-height: 76px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 24px;
        color: #182d32;
    }
    .publication-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 19px;
        font-weight: 650;
        letter-spacing: -0.025em;
    }
    .publication-header nav > div {
        display: flex;
        gap: 28px;
        font-size: 14px;
        font-weight: 550;
    }
    .publication-header a:hover,
    .publication-header a[aria-current] {
        color: #8a582c;
    }
    @media (max-width: 640px) {
        .publication-header nav {
            width: calc(100% - 40px);
            flex-wrap: wrap;
            gap: 12px;
            padding: 16px 0;
        }
        .publication-brand {
            font-size: 17px;
        }
        .publication-brand img {
            height: 28px;
            width: auto;
        }
        .publication-header nav > div {
            width: 100%;
            gap: 24px;
            font-size: 13px;
        }
    }
</style>
