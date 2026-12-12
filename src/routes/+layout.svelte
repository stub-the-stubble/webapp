<script>
    import { fires_data, calendarDay } from '../stores.js';
    import { Header, Footer } from '$components';
    import { onMount } from 'svelte';
    import { page } from '$app/stores';
    import { createHistoryRefresh, mergeHistoryUpdate } from '$lib/utils/historyRefresh.js';
    import { getDateISO } from '$lib/utils/datetime.js';
    import '../app.css';

    let mounted = false;
    let refreshers = {};
    $: isDashboard = ['/', '/punjab', '/haryana'].includes(
        $page.url.pathname.replace(/\/$/, '') || '/',
    );
    $: visibleStates =
        $page.params.state === 'punjab'
            ? ['PB']
            : $page.params.state === 'haryana'
            ? ['HR']
            : ['PB', 'HR'];
    function refreshStates(states, force = false) {
        states.forEach((state) => refreshers[state]?.refresh(force));
    }
    $: if (mounted && isDashboard) refreshStates(visibleStates);
    onMount(() => {
        for (const state of ['PB', 'HR']) {
            refreshers[state] = createHistoryRefresh(
                window.fetch.bind(window),
                (data) => {
                    $fires_data = mergeHistoryUpdate($fires_data, data);
                },
                { states: [state] },
            );
        }
        const tick = (force = false) => {
            $calendarDay = getDateISO();
            if (isDashboard && document.visibilityState === 'visible')
                refreshStates(visibleStates, force);
        };
        const online = () => tick(true);
        const visible = () => tick();
        window.addEventListener('online', online);
        document.addEventListener('visibilitychange', visible);
        const timer = setInterval(visible, 60000);
        mounted = true;
        return () => {
            clearInterval(timer);
            window.removeEventListener('online', online);
            document.removeEventListener('visibilitychange', visible);
            Object.values(refreshers).forEach((refresher) => refresher.stop());
        };
    });
</script>

<Header />
<main><slot /></main>
<Footer />
