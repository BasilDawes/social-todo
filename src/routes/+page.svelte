<script lang="ts">
    import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { db, UNVIEWED_DATE } from '$lib/db';
	import { postsManager } from '$lib/store.svelte';
	import type { SkinId, Task, LaunchConfig } from "$lib/types"
    import { getSettings, SETTINGS_KEY } from '$lib';
  import { base } from '$app/paths';

	interface Skin {
		id: SkinId;
		name: string;
		blurb: string;
	}

	interface ModelOption {
		id: string;
		name: string;
	}

	type KeyStatus = 'idle' | 'checking' | 'valid' | 'invalid';

	/** Shape of a Google Takeout Tasks.json (only the fields we read). */
	interface TakeoutTask {
		id?: string;
		title?: string;
		notes?: string;
		status?: string;
		due?: string;
		parent?: string;
		updated?: string;
		deleted?: boolean;
	}
	interface TakeoutList {
		kind?: string;
		title?: string;
		items?: TakeoutTask[];
	}

	const DEFAULT_MODEL = 'openrouter/auto';
	const AUTO_OPTION: ModelOption = { id: DEFAULT_MODEL, name: 'Auto (OpenRouter picks)' };

	const skins: Skin[] = [
		{ id: 'reddit', name: 'Reddit', blurb: 'Threads, votes and nested comments.' },
		{ id: 'twitter', name: 'Twitter', blurb: 'Short posts and a fast timeline.' },
		{ id: 'tumblr', name: 'Tumblr', blurb: 'Big visual posts, reblogs and tags.' }
	];

	interface ListSummary {
		name: string;
		count: number;
	}

	// ── Tasks ────────────────────────────────────────────────
	let tasks = $state<Task[]>([]);
	let existingDbCount = $state(0);
	let dbLists = $state<ListSummary[]>([]);
	let excludedLists = $state<string[]>([]);
	let fileName = $state('');
	let fileError = $state('');
	let dragging = $state(false);
	let fileInput = $state<HTMLInputElement>();

	function summarizeLists(items: Array<{ list: string }>): ListSummary[] {
		const counts = new Map<string, number>();
		for (const item of items) {
			counts.set(item.list, (counts.get(item.list) ?? 0) + 1);
		}
		return Array.from(counts, ([name, count]) => ({ name, count }));
	}

	const listCount = $derived(new Set(tasks.map((t) => t.list)).size);
	const availableLists = $derived(tasks.length > 0 ? summarizeLists(tasks) : dbLists);
	const excludedSet = $derived(new Set(excludedLists));
	const selectedListCount = $derived(availableLists.filter((l) => !excludedSet.has(l.name)).length);
	const selectedTaskCount = $derived(
		availableLists.filter((l) => !excludedSet.has(l.name)).reduce((sum, l) => sum + l.count, 0)
	);

	function toggleList(name: string) {
		if (excludedSet.has(name)) {
			excludedLists = excludedLists.filter((l) => l !== name);
		} else {
			excludedLists = [...excludedLists, name];
		}
	}

	function includeAllLists() {
		excludedLists = [];
	}

	function excludeAllLists() {
		excludedLists = availableLists.map((l) => l.name);
	}

	/** Google Takeout → Tasks.json: { items: [ { kind: "tasks#taskList", title, items: [task…] } ] } */
	function parseTakeout(json: unknown): Task[] {
		const root = json as { items?: unknown } | unknown[] | null;
		const lists: TakeoutList[] = Array.isArray(root)
			? (root as TakeoutList[])
			: Array.isArray(root?.items)
				? (root.items as TakeoutList[])
				: [];

		return lists.flatMap((list) =>
			(Array.isArray(list?.items) ? list.items : [])
				.filter((t) => typeof t?.title === 'string' && t.title.trim() && !t.deleted &&  t.status == 'needsAction')
				.map((t) => ({
					id: t.id ?? crypto.randomUUID(),
					title: t.title!.trim(),
					notes: t.notes ?? '',
					due: t.due ?? null,
					list: list.title ?? 'Tasks',
					parent: t.parent ?? null,
					updated: t.updated ?? null
				}))
		);
	}

	async function loadFile(file: File | null | undefined) {
		fileError = '';
		if (!file) return;
		if (/\.(zip|tgz|gz)$/i.test(file.name)) {
			fileError = 'That looks like the whole Takeout archive. Unzip it and pick Takeout/Tasks/Tasks.json.';
			return;
		}
		try {
			const parsed = parseTakeout(JSON.parse(await file.text()));
			if (!parsed.length) {
				fileError = "Couldn't find any tasks in that file. Is it the Tasks.json from Google Takeout?";
				return;
			}
			tasks = parsed;
			fileName = file.name;
		} catch {
			fileError = "That file isn't valid JSON.";
		}
	}

	function clearFile() {
		tasks = [];
		fileName = '';
		if (fileInput) fileInput.value = '';
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		loadFile(e.dataTransfer?.files?.[0]);
	}

	// ── OpenRouter credentials ───────────────────────────────
	let apiKey = $state('');
	let showKey = $state(false);
	let keyStatus = $state<KeyStatus>('idle');
	let keyMessage = $state('');
	let model = $state(DEFAULT_MODEL);
	let models = $state<ModelOption[]>([AUTO_OPTION]);
	let keyCheck: AbortController | null = null;

	async function verifyKey() {
		const key = apiKey.trim();
		if (!key) return;
		keyCheck?.abort();
		keyCheck = new AbortController();
		keyStatus = 'checking';
		keyMessage = '';
		try {
			const res = await fetch('https://openrouter.ai/api/v1/key', {
				headers: { Authorization: `Bearer ${key}` },
				signal: keyCheck.signal
			});
			if (!res.ok) {
				keyStatus = 'invalid';
				keyMessage = res.status === 401 ? 'OpenRouter rejected this key.' : `Check failed (${res.status}).`;
				return;
			}
			const { data } = (await res.json()) as {
				data?: { limit?: number | null; limit_remaining?: number | null; usage?: number };
			};
			keyStatus = 'valid';
			const left = data?.limit_remaining ?? (data?.limit != null ? data.limit - (data.usage ?? 0) : null);
			keyMessage = left != null ? `Key works · $${Number(left).toFixed(2)} credit left` : 'Key works';
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') return;
			keyStatus = 'invalid';
			keyMessage = "Couldn't reach OpenRouter. Check your connection.";
		}
	}

	function onKeyInput() {
		keyCheck?.abort();
		keyStatus = 'idle';
		keyMessage = '';
	}

	// ── Skin ─────────────────────────────────────────────────
	let skin = $state<SkinId | ''>('');

	// ── Readiness ────────────────────────────────────────────
	const missing = $derived(
		[
			!tasks.length && existingDbCount === 0 && 'your tasks file',
			availableLists.length > 0 && selectedListCount === 0 && 'at least one task list',
			keyStatus !== 'valid' && 'a verified API key',
			!model.trim() && 'a model',
			!skin && 'a skin'
		].filter((m): m is string => Boolean(m))
	);
	const canLaunch = $derived(missing.length === 0);
	const skinName = $derived(skins.find((s) => s.id === skin)?.name ?? '');

	async function launch() {
		if (!canLaunch || !skin) return;
		const snapshotTasks = $state.snapshot(tasks);
		if (snapshotTasks.length > 0) {
			const existingIds = new Set(await db.items.toCollection().primaryKeys());
			const newTasks = snapshotTasks.filter((t) => !existingIds.has(t.id));
			if (newTasks.length > 0) {
				await db.items.bulkAdd(newTasks);
			}
		}

		const config: LaunchConfig = {
			skin,
			model: model.trim(),
			apiKey: apiKey.trim(),
			excludedLists: $state.snapshot(excludedLists)
		};
		localStorage.setItem(SETTINGS_KEY, JSON.stringify(config));
		postsManager.syncSettings();
		goto(`${base}/${skin}`);
	}

	// ── Persistence & model list ─────────────────────────────
	onMount(() => {
		db.items
			.toArray()
			.then((items) => {
				existingDbCount = items.length;
				const counts = new Map<string, number>();
				for (const item of items) {
					const isUnviewed =
						!('viewed' in item) || item.viewed.getTime() === UNVIEWED_DATE.getTime();
					counts.set(item.list, (counts.get(item.list) ?? 0) + (isUnviewed ? 1 : 0));
				}
				dbLists = Array.from(counts, ([name, count]) => ({ name, count }));
			})
			.catch(() => {});

		try {
			const saved = getSettings();
			if (saved) {
				apiKey = saved.apiKey;
				model = saved.model;
				skin = saved.skin;
				excludedLists = Array.isArray(saved.excludedLists) ? saved.excludedLists : [];
				if (apiKey) verifyKey();
			}
		} catch {}

		fetch('https://openrouter.ai/api/v1/models')
			.then((r) => (r.ok ? (r.json() as Promise<{ data?: { id: string; name?: string }[] }>) : null))
			.then((json) => {
				const list: ModelOption[] = (json?.data ?? [])
					.map((m) => ({ id: m.id, name: m.name ?? m.id }))
					.filter((m) => m.id !== DEFAULT_MODEL)
					.sort((a, b) => a.name.localeCompare(b.name));
				if (list.length) models = [AUTO_OPTION, ...list];
			})
			.catch(() => {});
	});
</script>

<svelte:head>
	<title>Home - Social/TODO</title>
</svelte:head>

<div class="min-h-dvh bg-stone-50 text-stone-900 antialiased">
	<header class="mx-auto flex max-w-3xl items-center justify-between px-5 pt-6 sm:px-8">
		<span class="text-[15px] font-semibold tracking-tight">social<span class="text-stone-400">/</span>TODO</span>
		<span class="text-xs text-stone-500">Bring your own key</span>
	</header>

	<main class="mx-auto max-w-3xl px-5 pb-32 sm:px-8 sm:pb-16">
		<!-- Hero -->
		<section class="pt-14 pb-12 sm:pt-20 sm:pb-16">
			<h1 class="max-w-xl text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl">
				Doomscroll your to-do list instead.
			</h1>
			<p class="mt-5 max-w-lg text-base leading-relaxed text-stone-600 sm:text-lg">
				Hand us your Google Tasks export and we'll turn it into a feed of posts, threads and replies about the
				things you actually want to get done. Same scroll, better destination.
			</p>
		</section>

		<div class="space-y-4">
			<!-- 1 · Tasks -->
			<section class="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
				<div class="flex items-baseline gap-3">
					<span class="text-xs font-medium text-stone-400 tabular-nums">01</span>
					<h2 class="font-medium">Your tasks</h2>
				</div>
				<p class="mt-1 ml-7 text-sm text-stone-500">
					From <a class="underline decoration-stone-300 underline-offset-2 hover:decoration-stone-500" href="https://takeout.google.com" target="_blank" rel="noreferrer">Google Takeout</a>,
					export Tasks and pick <code class="rounded bg-stone-100 px-1 py-0.5 text-[12px]">Tasks.json</code>. It stays in your browser.
				</p>

				<div class="mt-4 sm:ml-7">
					{#if tasks.length}
						<div class="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
							<div class="min-w-0">
								<p class="truncate text-sm font-medium">{fileName}</p>
								<p class="text-xs text-stone-600">
									{tasks.length} tasks · {listCount} {listCount === 1 ? 'list' : 'lists'}
								</p>
							</div>
							<button type="button" onclick={clearFile} class="shrink-0 rounded-lg px-2.5 py-1.5 text-xs text-stone-600 hover:bg-white hover:text-stone-900">
								Replace
							</button>
						</div>
					{:else}
						<label
							class="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors {dragging
								? 'border-stone-900 bg-stone-50'
								: 'border-stone-300 hover:border-stone-400 hover:bg-stone-50'}"
							ondragover={(e) => { e.preventDefault(); dragging = true; }}
							ondragleave={() => (dragging = false)}
							ondrop={onDrop}
						>
							<span class="text-sm font-medium">Drop Tasks.json here</span>
							<span class="mt-1 text-xs text-stone-500">or tap to choose a file</span>
							<input
								bind:this={fileInput}
								type="file"
								accept=".json,application/json"
								class="sr-only"
								onchange={(e) => loadFile(e.currentTarget.files?.[0])}
							/>
						</label>
					{/if}
					{#if fileError}
						<p class="mt-2 text-sm text-red-600">{fileError}</p>
					{/if}

					{#if availableLists.length > 0}
						<div class="mt-4 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex items-baseline gap-2">
									<span class="text-xs font-medium text-stone-700">Lists in your feed</span>
									<span class="text-xs text-stone-500 tabular-nums">
										{selectedListCount} of {availableLists.length} included
									</span>
								</div>
								<div class="flex items-center gap-1.5 text-xs">
									<button
										type="button"
										onclick={includeAllLists}
										disabled={selectedListCount === availableLists.length}
										class="rounded-md px-2 py-1 text-stone-600 transition hover:bg-white hover:text-stone-900 disabled:cursor-default disabled:opacity-40"
									>
										All
									</button>
									<span class="text-stone-300" aria-hidden="true">/</span>
									<button
										type="button"
										onclick={excludeAllLists}
										disabled={selectedListCount === 0}
										class="rounded-md px-2 py-1 text-stone-600 transition hover:bg-white hover:text-stone-900 disabled:cursor-default disabled:opacity-40"
									>
										None
									</button>
								</div>
							</div>

							<div class="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Task lists to include in feed">
								{#each availableLists as list (list.name)}
									{@const included = !excludedSet.has(list.name)}
									<button
										type="button"
										aria-pressed={included}
										onclick={() => toggleList(list.name)}
										class="inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition {included
											? 'border-stone-900 bg-white font-medium text-stone-900 shadow-2xs'
											: 'border-stone-200 bg-transparent text-stone-400 hover:border-stone-300 hover:text-stone-600'}"
									>
										<span
											class="grid size-3.5 place-items-center rounded border text-[10px] leading-none {included
												? 'border-stone-900 bg-stone-900 text-white'
												: 'border-stone-300 bg-white'}"
											aria-hidden="true"
										>
											{#if included}✓{/if}
										</span>
										<span class={included ? '' : 'line-through'}>{list.name}</span>
										<span class="tabular-nums {included ? 'text-stone-400' : 'text-stone-300'}">{list.count}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			</section>

			<!-- 2 · OpenRouter -->
			<section class="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
				<div class="flex items-baseline gap-3">
					<span class="text-xs font-medium text-stone-400 tabular-nums">02</span>
					<h2 class="font-medium">OpenRouter</h2>
				</div>
				<p class="mt-1 ml-7 text-sm text-stone-500">
					Your key writes the posts. Requests go straight from your browser to OpenRouter.
					<a class="underline decoration-stone-300 underline-offset-2 hover:decoration-stone-500" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">Get a key</a>
				</p>

				<div class="mt-4 grid gap-4 sm:ml-7">
					<div>
						<label for="api-key" class="text-xs font-medium text-stone-600">API key</label>
						<div class="mt-1.5 flex gap-2">
							<div class="relative flex-1">
								<input
									id="api-key"
									type={showKey ? 'text' : 'password'}
									bind:value={apiKey}
									oninput={onKeyInput}
									onblur={() => keyStatus === 'idle' && verifyKey()}
									onkeydown={(e) => e.key === 'Enter' && verifyKey()}
									placeholder="sk-or-v1-…"
									autocomplete="off"
									spellcheck="false"
									class="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-14 pl-3 font-mono text-sm outline-none placeholder:text-stone-400 focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10"
								/>
								<button
									type="button"
									onclick={() => (showKey = !showKey)}
									class="absolute inset-y-0 right-1 my-1 rounded-lg px-2 text-xs text-stone-500 hover:text-stone-900"
									aria-label={showKey ? 'Hide key' : 'Show key'}
								>
									{showKey ? 'Hide' : 'Show'}
								</button>
							</div>
							<button
								type="button"
								onclick={verifyKey}
								disabled={!apiKey.trim() || keyStatus === 'checking'}
								class="shrink-0 rounded-xl border border-stone-300 px-4 text-sm font-medium hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
							>
								{keyStatus === 'checking' ? 'Checking…' : 'Verify'}
							</button>
						</div>
						{#if keyMessage}
							<p class="mt-2 flex items-center gap-1.5 text-sm {keyStatus === 'valid' ? 'text-emerald-700' : 'text-red-600'}">
								<span class="size-1.5 rounded-full {keyStatus === 'valid' ? 'bg-emerald-500' : 'bg-red-500'}"></span>
								{keyMessage}
							</p>
						{/if}
					</div>

					<div>
						<label for="model" class="text-xs font-medium text-stone-600">Model</label>
						<input
							id="model"
							list="model-options"
							bind:value={model}
							placeholder="Search or paste a model id"
							autocomplete="off"
							spellcheck="false"
							class="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 font-mono text-sm outline-none placeholder:text-stone-400 focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10"
						/>
						<datalist id="model-options">
							{#each models as m (m.id)}
								<option value={m.id}>{m.name}</option>
							{/each}
						</datalist>
						<p class="mt-1.5 text-xs text-stone-500">{models.length > 1 ? `${models.length} models available.` : ''} Auto lets OpenRouter choose.</p>
					</div>
				</div>
			</section>

			<!-- 3 · Skin -->
			<section class="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
				<div class="flex items-baseline gap-3">
					<span class="text-xs font-medium text-stone-400 tabular-nums">03</span>
					<h2 class="font-medium">Pick a feed</h2>
				</div>
				<p class="mt-1 ml-7 text-sm text-stone-500">Same tasks, different scroll. You can switch later.</p>

				<div class="mt-4 grid gap-3 sm:ml-7 sm:grid-cols-3" role="radiogroup" aria-label="Feed skin">
					{#each skins as s (s.id)}
						{@const active = skin === s.id}
						<button
							type="button"
							role="radio"
							aria-checked={active}
							onclick={() => (skin = s.id)}
							class="group flex items-center gap-4 rounded-xl border p-3 text-left transition sm:flex-col sm:items-stretch sm:gap-3 {active
								? 'border-stone-900 ring-2 ring-stone-900/10'
								: 'border-stone-200 hover:border-stone-400'}"
						>
							<!-- tiny schematic preview -->
							<div class="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-stone-100 p-2 sm:h-24 sm:w-full" aria-hidden="true">
								{#if s.id === 'reddit'}
									<div class="flex h-full flex-col gap-1.5">
										{#each [0, 1] as _}
											<div class="flex flex-1 gap-1.5 rounded bg-white p-1">
												<div class="flex w-1.5 flex-col items-center justify-between">
													<div class="size-1.5 rounded-sm bg-orange-400"></div>
													<div class="size-1.5 rounded-sm bg-stone-300"></div>
												</div>
												<div class="flex flex-1 flex-col justify-center gap-1">
													<div class="h-1 w-4/5 rounded bg-stone-400"></div>
													<div class="h-1 w-1/2 rounded bg-stone-200"></div>
												</div>
											</div>
										{/each}
									</div>
								{:else if s.id === 'twitter'}
									<div class="flex h-full flex-col gap-1.5">
										{#each [0, 1] as _}
											<div class="flex flex-1 gap-1.5 rounded bg-white p-1">
												<div class="size-3 shrink-0 rounded-full bg-sky-300"></div>
												<div class="flex flex-1 flex-col gap-1 pt-0.5">
													<div class="h-1 w-1/3 rounded bg-stone-400"></div>
													<div class="h-1 w-full rounded bg-stone-200"></div>
												</div>
											</div>
										{/each}
									</div>
								{:else}
									<div class="flex h-full flex-col gap-1 rounded bg-white p-1">
										<div class="h-1 w-1/3 rounded bg-stone-400"></div>
										<div class="flex-1 rounded bg-indigo-200"></div>
										<div class="flex gap-1">
											<div class="h-1 w-3 rounded bg-indigo-300"></div>
											<div class="h-1 w-4 rounded bg-indigo-300"></div>
										</div>
									</div>
								{/if}
							</div>
							<div class="min-w-0 flex-1">
								<div class="flex items-center justify-between">
									<span class="text-sm font-medium">{s.name}</span>
									<span class="grid size-4 place-items-center rounded-full border {active ? 'border-stone-900 bg-stone-900' : 'border-stone-300'}">
										{#if active}<span class="size-1.5 rounded-full bg-white"></span>{/if}
									</span>
								</div>
								<p class="mt-0.5 text-xs leading-snug text-stone-500">{s.blurb}</p>
							</div>
						</button>
					{/each}
				</div>
			</section>
		</div>

		<!-- Launch (sticky on mobile, inline on desktop) -->
		<div class="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-stone-50/90 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
			<div class="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row-reverse sm:items-center sm:justify-between">
				<button
					type="button"
					onclick={launch}
					disabled={!canLaunch}
					class="w-full rounded-xl bg-stone-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-300 sm:w-auto"
				>
					{skinName ? `Open ${skinName} feed` : 'Open feed'} →
				</button>
				<p class="text-center text-xs text-stone-500 sm:text-left" aria-live="polite">
					{#if canLaunch}
						{selectedTaskCount} {selectedTaskCount === 1 ? 'task' : 'tasks'} ready to scroll.
					{:else}
						Still need {missing.join(', ')}.
					{/if}
				</p>
			</div>
		</div>
	</main>
</div>
