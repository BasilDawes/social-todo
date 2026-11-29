<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { postsManager } from "$lib/store.svelte";
    import type { Post } from "$lib/types";
    import RedditPost from "./RedditPost.svelte";
  import { base } from "$app/paths";

    let feedPosts = $state<Post[]>([]);
    let sortMode = $state<"hot" | "new" | "top">("hot");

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

<div class="min-h-screen bg-[#DAE0E6] text-stone-900">
    <!-- Top Header -->
    <header class="sticky top-0 z-20 h-12 bg-white border-b border-stone-200 px-4 flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5 shrink-0">
            <div class="w-8 h-8 rounded-full bg-[#FF4500] flex items-center justify-center text-white font-bold text-lg">
                r/
            </div>
            <span class="font-bold text-lg tracking-tight hidden sm:inline">reddit</span>
        </div>

        <div class="flex-1 max-w-xl">
            <div class="flex items-center gap-2 rounded-full bg-stone-100 border border-stone-200 px-3.5 py-1.5 text-sm text-stone-500">
                <svg class="w-4 h-4 shrink-0 text-stone-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span class="truncate">Search your tasks...</span>
            </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
            <a
                href={base}
                class="rounded-full border border-stone-300 px-3.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors"
            >
                Setup
            </a>
        </div>
    </header>

    <!-- Page Body -->
    <div class="mx-auto max-w-5xl px-3 sm:px-6 py-5 flex gap-6 items-start">
        <!-- Main Feed Column -->
        <div class="flex-1 min-w-0 max-w-[640px] mx-auto space-y-3">
            <!-- Sort Bar -->
            <div class="bg-white border border-stone-300 rounded-md px-3 py-2 flex items-center gap-2 text-sm font-semibold">
                <button
                    type="button"
                    onclick={() => (sortMode = "hot")}
                    class="rounded-full px-3 py-1 transition-colors {sortMode === 'hot'
                        ? 'bg-stone-100 text-[#0079D3]'
                        : 'text-stone-500 hover:bg-stone-50'}"
                >
                    🔥 Hot
                </button>
                <button
                    type="button"
                    onclick={() => (sortMode = "new")}
                    class="rounded-full px-3 py-1 transition-colors {sortMode === 'new'
                        ? 'bg-stone-100 text-[#0079D3]'
                        : 'text-stone-500 hover:bg-stone-50'}"
                >
                    ✨ New
                </button>
                <button
                    type="button"
                    onclick={() => (sortMode = "top")}
                    class="rounded-full px-3 py-1 transition-colors {sortMode === 'top'
                        ? 'bg-stone-100 text-[#0079D3]'
                        : 'text-stone-500 hover:bg-stone-50'}"
                >
                    📈 Top
                </button>
            </div>

            <!-- Posts -->
            {#each feedPosts as post (post.id)}
                <RedditPost {post} />
            {/each}

            {#if feedPosts.length === 0}
                <div class="bg-white border border-stone-300 rounded-md text-center py-12 px-4">
                    <div class="text-3xl mb-2">🤖</div>
                    <h3 class="text-base font-semibold text-stone-700 mb-1">
                        No posts yet
                    </h3>
                    <p class="text-sm text-stone-500">
                        Your Reddit feed will appear here as tasks are turned into posts.
                    </p>
                </div>
            {/if}
        </div>

        <!-- Right Sidebar -->
        <aside class="hidden lg:block w-72 shrink-0 space-y-4 sticky top-16">
            <div class="bg-white border border-stone-300 rounded-md overflow-hidden">
                <div class="h-9 bg-[#FF4500]"></div>
                <div class="p-3.5">
                    <div class="flex items-center gap-2 -mt-6 mb-2">
                        <div class="w-10 h-10 rounded-full border-2 border-white shadow flex items-center justify-center bg-[#FF4500] text-white font-bold text-sm">
                            r/
                        </div>
                        <h2 class="font-bold text-sm pt-4">r/socialtodo</h2>
                    </div>
                    <p class="text-xs text-stone-600 leading-relaxed mb-3">
                        Your Google Tasks transformed into productivity threads, tips, and encouragement.
                    </p>
                    <a
                        href={base}
                        class="block w-full text-center rounded-full bg-[#0079D3] hover:bg-[#0066b3] text-white text-xs font-bold py-2 transition-colors"
                    >
                        Switch Skin / Settings
                    </a>
                </div>
            </div>
        </aside>
    </div>
</div>
