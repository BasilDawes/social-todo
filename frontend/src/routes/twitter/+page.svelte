<script lang="ts">
    import TwitterFeed from "./TwitterFeed.svelte";
</script>

<svelte:head>
    <title>Twitter Feed · social/TODO</title>
    <meta
        name="description"
        content="Twitter/X-style feed interface showing AI-generated task posts"
    />
</svelte:head>

<main class="min-h-screen bg-white">
    <TwitterFeed />
</main>
