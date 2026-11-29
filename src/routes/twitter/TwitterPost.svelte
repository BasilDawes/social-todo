<script lang="ts">
    import type { PostProps } from "$lib/types";
    import { makeIntersectionObserver } from "$lib/posts";
    import { postsManager } from "$lib/store.svelte";
    import { marked } from "marked";
    import { onMount } from "svelte";

    let { post }: PostProps = $props();
    let postElement: HTMLElement;

    function renderMarkdown(content: string): string {
        return marked.parse(content, {
            breaks: true,
            gfm: true,
            async: false,
        });
    }

    function formatModel(model: string): string {
        const short = model.includes("/") ? model.split("/").pop()! : model;
        return short.replace("gpt-", "GPT-");
    }

    function baseStat(id: string, mod: number): number {
        let hash = 0;
        for (let i = 0; i < id.length; i++) {
            hash = (hash * 31 + id.charCodeAt(i)) % 997;
        }
        return (hash % mod) + 1;
    }

    const repliesCount = $derived(baseStat(post.id, 18));
    const repostsCount = $derived(baseStat(post.id + "r", 24) + (post.interaction === 2 ? 1 : 0));
    const likesCount = $derived(baseStat(post.id + "l", 95) + (post.interaction === 1 ? 1 : 0));
    const viewsCount = $derived(baseStat(post.id + "v", 850) + 120);

    onMount(() => makeIntersectionObserver(postElement, post));
</script>

<article
    bind:this={postElement}
    class="px-4 py-3 border-b border-stone-200 hover:bg-stone-50/70 transition-colors flex gap-3"
>
    <!-- Avatar -->
    <div class="w-10 h-10 rounded-full bg-sky-500 text-white font-bold text-sm flex items-center justify-center shrink-0 select-none">
        AI
    </div>

    <!-- Content -->
    <div class="flex-1 min-w-0">
        <!-- Header row -->
        <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1 min-w-0 text-[15px]">
                <span class="font-bold text-stone-900 truncate">AI Assistant</span>
                <!-- Verified check -->
                <svg class="w-4 h-4 text-[#1D9BF0] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
                </svg>
                <span class="text-stone-500 truncate text-sm">@ai_assistant</span>
                <span class="text-stone-400 text-sm">·</span>
                <span class="text-stone-500 text-sm truncate">{formatModel(post.model)}</span>
            </div>
        </div>

        <!-- Task Context -->
        <div class="text-xs text-stone-500 mt-0.5 mb-1.5 truncate">
            <span class="font-medium text-[#1D9BF0]">#{post.list.toLowerCase().replace(/\s+/g, "")}</span>
            <span class="mx-1">·</span>
            <span>{post.title}</span>
        </div>

        <!-- Tweet Body -->
        <div class="twitter-content text-[15px] leading-normal text-stone-900 break-words">
            {@html renderMarkdown(post.post)}
        </div>

        <!-- Action Bar -->
        <div class="mt-2.5 flex items-center justify-between max-w-md text-stone-500 text-xs">
            <!-- Reply -->
            <button
                type="button"
                aria-label="Reply"
                class="group flex items-center gap-1.5 hover:text-[#1D9BF0] transition-colors"
            >
                <span class="p-1.5 -ml-1.5 rounded-full group-hover:bg-[#1D9BF0]/10">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                </span>
                <span class="tabular-nums">{repliesCount}</span>
            </button>

            <!-- Repost -->
            <button
                type="button"
                onclick={() => postsManager.interact(post.id, post.interaction === 2 ? 0 : 2)}
                aria-label="Repost"
                aria-pressed={post.interaction === 2}
                class="group flex items-center gap-1.5 transition-colors {post.interaction === 2
                    ? 'text-emerald-600'
                    : 'hover:text-emerald-600'}"
            >
                <span class="p-1.5 rounded-full group-hover:bg-emerald-500/10">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                </span>
                <span class="tabular-nums">{repostsCount}</span>
            </button>

            <!-- Like -->
            <button
                type="button"
                onclick={() => postsManager.interact(post.id, post.interaction === 1 ? 0 : 1)}
                aria-label="Like"
                aria-pressed={post.interaction === 1}
                class="group flex items-center gap-1.5 transition-colors {post.interaction === 1
                    ? 'text-rose-500'
                    : 'hover:text-rose-500'}"
            >
                <span class="p-1.5 rounded-full group-hover:bg-rose-500/10">
                    <svg class="w-4 h-4" fill={post.interaction === 1 ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                </span>
                <span class="tabular-nums">{likesCount}</span>
            </button>

            <!-- Views -->
            <div class="flex items-center gap-1 text-stone-400">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <span class="tabular-nums">{viewsCount}</span>
            </div>
        </div>
    </div>
</article>

<style>
    .twitter-content :global(p) {
        margin: 0.25rem 0;
    }

    .twitter-content :global(p:first-child) {
        margin-top: 0;
    }

    .twitter-content :global(p:last-child) {
        margin-bottom: 0;
    }

    .twitter-content :global(a) {
        color: #1d9bf0;
    }

    .twitter-content :global(a:hover) {
        text-decoration: underline;
    }

    .twitter-content :global(ul),
    .twitter-content :global(ol) {
        padding-left: 1.25rem;
        margin: 0.35rem 0;
    }

    .twitter-content :global(ul) {
        list-style-type: disc;
    }

    .twitter-content :global(strong) {
        font-weight: 700;
    }
</style>
