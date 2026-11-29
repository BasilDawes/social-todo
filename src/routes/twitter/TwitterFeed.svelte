<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { postsManager } from "$lib/store.svelte";
    import type { Post } from "$lib/types";
    import TwitterPost from "./TwitterPost.svelte";
  import { base } from "$app/paths";

    let feedPosts = $state<Post[]>([]);
    let activeTab = $state<"for-you" | "following">("for-you");

    $effect(() => {
        const live = postsManager.platformPosts;
        const current = untrack(() => feedPosts);
        const existingIndexById = new Map(current.map((p, i) => [p.id, i]));
        const next = [...current];
        let changed = false;

        for (const post of live) {
            const idx = existingIndexById.get(post.id);
            if (idx === undefined) {
                next.push(post);
                changed = true;
            } else if (next[idx].interaction !== post.interaction) {
                next[idx] = post;
                changed = true;
            }
        }

        if (changed) {
            feedPosts = next;
        }
    });

    onMount(() => {
        void postsManager.ensureBuffer();
    });
</script>

<div class="min-h-screen bg-white text-stone-900">
    <div class="mx-auto max-w-6xl flex justify-center">
        <!-- Left Sidebar -->
        <aside class="hidden sm:flex flex-col justify-between w-20 xl:w-64 shrink-0 sticky top-0 h-screen px-2 xl:px-4 py-3">
            <div class="space-y-1">
                <!-- X / Twitter Mark -->
                <div class="px-3 py-2.5 mb-2">
                    <svg class="w-7 h-7 text-stone-900" viewBox="0 0 24 24" fill="currentColor" aria-label="X">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                </div>

                <a href="{base}/twitter" class="flex items-center gap-4 px-3 py-2.5 rounded-full hover:bg-stone-100 transition-colors font-bold text-lg">
                    <svg class="w-6 h-6 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 1.696L.622 8.807l1.06 1.696L3 9.679V19.5C3 20.881 4.119 22 5.5 22h13c1.381 0 2.5-1.119 2.5-2.5V9.679l1.318.824 1.06-1.696L12 1.696zM12 16.5c-1.933 0-3.5-1.567-3.5-3.5s1.567-3.5 3.5-3.5 3.5 1.567 3.5 3.5-1.567 3.5-3.5 3.5z" />
                    </svg>
                    <span class="hidden xl:inline">Home</span>
                </a>

                <a href={base} class="flex items-center gap-4 px-3 py-2.5 rounded-full hover:bg-stone-100 transition-colors text-stone-700 text-lg">
                    <svg class="w-6 h-6 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span class="hidden xl:inline">Setup</span>
                </a>

                <div class="pt-3">
                    <a
                        href={base}
                        class="flex items-center justify-center w-12 h-12 xl:w-full xl:h-11 rounded-full bg-[#1D9BF0] hover:bg-[#1a8cd8] text-white font-bold text-sm transition-colors"
                    >
                        <span class="xl:hidden text-lg">+</span>
                        <span class="hidden xl:inline">Switch Skin</span>
                    </a>
                </div>
            </div>
        </aside>

        <!-- Center Timeline -->
        <div class="w-full max-w-[600px] border-x border-stone-200 min-h-screen">
            <!-- Sticky Top Tabs -->
            <header class="sticky top-0 z-10 bg-white/85 backdrop-blur-md border-b border-stone-200">
                <div class="flex items-center justify-between px-4 py-2 sm:hidden border-b border-stone-100">
                    <span class="font-bold text-base">X</span>
                    <a href={base} class="text-xs font-semibold text-[#1D9BF0]">Setup</a>
                </div>
                <div class="grid grid-cols-2 text-sm font-semibold">
                    <button
                        type="button"
                        onclick={() => (activeTab = "for-you")}
                        class="py-3.5 hover:bg-stone-100 transition-colors relative {activeTab === 'for-you'
                            ? 'text-stone-900'
                            : 'text-stone-500'}"
                    >
                        For you
                        {#if activeTab === "for-you"}
                            <span class="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 rounded-full bg-[#1D9BF0]"></span>
                        {/if}
                    </button>
                    <button
                        type="button"
                        onclick={() => (activeTab = "following")}
                        class="py-3.5 hover:bg-stone-100 transition-colors relative {activeTab === 'following'
                            ? 'text-stone-900'
                            : 'text-stone-500'}"
                    >
                        Following
                        {#if activeTab === "following"}
                            <span class="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-[#1D9BF0]"></span>
                        {/if}
                    </button>
                </div>
            </header>

            <!-- Posts -->
            {#each feedPosts as post (post.id)}
                <TwitterPost {post} />
            {/each}

            {#if feedPosts.length === 0}
                <div class="text-center py-14 px-6">
                    <h3 class="text-lg font-bold text-stone-900 mb-1">
                        Nothing on your timeline yet
                    </h3>
                    <p class="text-sm text-stone-500">
                        Your tasks will appear here as short posts once generated.
                    </p>
                </div>
            {/if}
        </div>

        <!-- Right Sidebar -->
        <aside class="hidden lg:block w-80 shrink-0 pl-6 pt-3 space-y-4">
            <div class="flex items-center gap-2.5 rounded-full bg-stone-100 px-4 py-2.5 text-sm text-stone-500">
                <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span>Search</span>
            </div>

            <div class="rounded-2xl bg-stone-50 border border-stone-200/80 p-4">
                <h2 class="font-bold text-base mb-1.5">What's happening</h2>
                <p class="text-xs text-stone-500 leading-relaxed mb-3">
                    Your Google Tasks are being turned into bite-sized timeline posts so you can scroll with momentum.
                </p>
                <a
                    href={base}
                    class="inline-block rounded-full bg-stone-900 hover:bg-stone-700 text-white text-xs font-bold px-4 py-2 transition-colors"
                >
                    Back to Setup
                </a>
            </div>
        </aside>
    </div>
</div>
