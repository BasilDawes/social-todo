<script lang="ts">
    import RedditFeed from "./RedditFeed.svelte";
</script>

<svelte:head>
    <title>Reddit Feed · social/TODO</title>
    <meta
        name="description"
        content="Reddit-style feed interface showing AI-generated task posts"
    />
</svelte:head>

<main class="min-h-screen bg-[#DAE0E6]">
    <RedditFeed />
</main>
