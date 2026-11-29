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

    function formatSubreddit(list: string): string {
        const slug = list.toLowerCase().replace(/[^a-z0-9]+/g, "");
        return `r/${slug || "tasks"}`;
    }

    function formatModel(model: string): string {
        const short = model.includes("/") ? model.split("/").pop()! : model;
        return short.replace("gpt-", "GPT-");
    }

    function baseVotes(id: string): number {
        let hash = 0;
        for (let i = 0; i < id.length; i++) {
            hash = (hash * 31 + id.charCodeAt(i)) % 900;
        }
        return 12 + (hash % 240);
    }

    const voteCount = $derived(
        baseVotes(post.id) + (post.interaction === 1 ? 1 : post.interaction === -1 ? -1 : 0)
    );

    onMount(() => makeIntersectionObserver(postElement, post));
</script>

<article
    bind:this={postElement}
    class="flex bg-white border border-stone-300 rounded-md hover:border-stone-400 transition-colors overflow-hidden"
>
    <!-- Vote Rail -->
    <div class="w-11 shrink-0 bg-stone-50/80 py-2.5 flex flex-col items-center gap-1 select-none">
        <button
            type="button"
            onclick={() => postsManager.interact(post.id, post.interaction === 1 ? 0 : 1)}
            aria-label="Upvote"
            aria-pressed={post.interaction === 1}
            class="p-1 rounded hover:bg-stone-200/70 transition-colors {post.interaction === 1
                ? 'text-[#FF4500]'
                : 'text-stone-400 hover:text-[#FF4500]'}"
        >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill={post.interaction === 1 ? "currentColor" : "none"} stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4l-8 8h5v8h6v-8h5l-8-8z" />
            </svg>
        </button>

        <span
            class="text-xs font-bold tabular-nums {post.interaction === 1
                ? 'text-[#FF4500]'
                : post.interaction === -1
                    ? 'text-[#7193FF]'
                    : 'text-stone-700'}"
        >
            {voteCount}
        </span>

        <button
            type="button"
            onclick={() => postsManager.interact(post.id, post.interaction === -1 ? 0 : -1)}
            aria-label="Downvote"
            aria-pressed={post.interaction === -1}
            class="p-1 rounded hover:bg-stone-200/70 transition-colors {post.interaction === -1
                ? 'text-[#7193FF]'
                : 'text-stone-400 hover:text-[#7193FF]'}"
        >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill={post.interaction === -1 ? "currentColor" : "none"} stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 20l8-8h-5V4H9v8H4l8 8z" />
            </svg>
        </button>
    </div>

    <!-- Main Post Body -->
    <div class="flex-1 min-w-0 p-3 pb-2">
        <!-- Metadata header -->
        <div class="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 mb-1.5">
            <span class="inline-flex items-center gap-1 font-bold text-stone-800 hover:underline cursor-pointer">
                <span class="w-4 h-4 rounded-full bg-[#FF4500] text-white text-[10px] grid place-items-center font-bold">r/</span>
                {formatSubreddit(post.list)}
            </span>
            <span>•</span>
            <span>Posted by u/ai-assistant</span>
            <span>•</span>
            <span class="text-stone-400">{formatModel(post.model)}</span>
        </div>

        <!-- Task Flair -->
        <div class="mb-2 flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[11px] font-medium text-stone-700">
                <span>📌</span>
                <span class="truncate max-w-xs">{post.title}</span>
            </span>
        </div>

        <!-- Markdown Body -->
        <div class="reddit-content text-sm text-stone-900 leading-relaxed">
            {@html renderMarkdown(post.post)}
        </div>

        <!-- Footer Actions -->
        <div class="mt-3 flex items-center gap-1 text-xs font-bold text-stone-500">
            <button
                type="button"
                class="flex items-center gap-1.5 rounded px-2 py-1.5 hover:bg-stone-100 transition-colors"
            >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span>{(voteCount % 23) + 2} Comments</span>
            </button>

            <button
                type="button"
                class="flex items-center gap-1.5 rounded px-2 py-1.5 hover:bg-stone-100 transition-colors"
            >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                <span>Share</span>
            </button>

            <button
                type="button"
                onclick={() => postsManager.interact(post.id, post.interaction === 2 ? 0 : 2)}
                aria-pressed={post.interaction === 2}
                class="flex items-center gap-1.5 rounded px-2 py-1.5 hover:bg-stone-100 transition-colors {post.interaction === 2
                    ? 'text-[#FF4500]'
                    : ''}"
            >
                <svg class="w-4 h-4" fill={post.interaction === 2 ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
                <span>{post.interaction === 2 ? "Saved" : "Save"}</span>
            </button>
        </div>
    </div>
</article>

<style>
    .reddit-content :global(h1),
    .reddit-content :global(h2),
    .reddit-content :global(h3) {
        font-weight: 600;
        color: #1c1917;
        margin: 0.25rem 0 0.5rem;
        line-height: 1.3;
    }

    .reddit-content :global(h1) {
        font-size: 1.15rem;
    }

    .reddit-content :global(h2) {
        font-size: 1.05rem;
    }

    .reddit-content :global(h3) {
        font-size: 0.95rem;
    }

    .reddit-content :global(p) {
        margin: 0.45rem 0;
    }

    .reddit-content :global(ul),
    .reddit-content :global(ol) {
        padding-left: 1.25rem;
        margin: 0.45rem 0;
        list-style-position: outside;
    }

    .reddit-content :global(ul) {
        list-style-type: disc;
    }

    .reddit-content :global(ol) {
        list-style-type: decimal;
    }

    .reddit-content :global(li) {
        margin: 0.2rem 0;
    }

    .reddit-content :global(blockquote) {
        border-left: 3px solid #d6d3d1;
        padding-left: 0.75rem;
        margin: 0.5rem 0;
        color: #57534e;
    }

    .reddit-content :global(code) {
        background-color: #f5f5f4;
        padding: 0.1rem 0.3rem;
        border-radius: 4px;
        font-size: 0.85em;
    }

    .reddit-content :global(a) {
        color: #0079d3;
        text-decoration: underline;
    }
</style>
