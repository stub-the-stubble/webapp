<script>
    import DataNotes from './DataNotes.svelte';
    import { page } from '$app/stores';
    $: isDashboard = ['/', '/punjab', '/haryana'].includes(
        $page.url.pathname.replace(/\/$/, '') || '/',
    );
</script>

<footer class="dashboard-width py-6">
    {#if isDashboard}<DataNotes />{/if}
    <p class="text-sm xs:text-base px-6 text-left xs:text-center text-grey">
        A project by <a
            class="underline underline-offset-4 hover:text-brown"
            href="https://www.saroja.earth"
            rel="external"
        >
            Saroja Earth
        </a>
    </p>
</footer>
