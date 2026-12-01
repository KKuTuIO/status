<script>
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { Icon } from '@kkutuio/ui';
	import ServiceRow from '$lib/ServiceRow.svelte';
	import { OVERALL, ago, duration, formatDateTime, minutesAgo, overall } from '$lib/status.js';

	const SITE_URL = 'https://kkutuio.github.io/status';
	const DATA_URL = 'https://raw.githubusercontent.com/KKuTuIO/status/main/data/status.json';
	const REPO_URL = 'https://github.com/KKuTuIO/status';
	const GROUPS = [
		{ key: 'service', title: '서비스' },
		{ key: 'game', title: '게임 서버' }
	];

	let { data } = $props();
	let live = $state(null);
	let failed = $state(false);
	let now = $state(Date.now());

	const current = $derived(live ?? data.initial);
	const sites = $derived(current.sites);
	const state = $derived(OVERALL[overall(sites)]);
	const labels = $derived(Object.fromEntries(sites.map((s) => [s.slug, s.group === 'game' ? `게임 서버 ${s.name}` : s.name])));
	const incidents = $derived(current.incidents.slice(0, 8));
	const lastCheck = $derived(
		sites.map((s) => s.checkedAt).filter(Boolean).sort().at(-1) ?? null
	);
	// 점검 워크플로가 30분 넘게 돌지 않았다면 화면의 "정상"을 믿기 어렵다. 빌드 때 구워 둔 데이터로는 판단하지 않는다.
	const stale = $derived(live !== null && (minutesAgo(lastCheck, now) ?? 0) > 30);

	async function refresh() {
		try {
			const res = await fetch(DATA_URL, { cache: 'no-cache' });
			if (!res.ok) throw new Error(String(res.status));
			live = await res.json();
			failed = false;
		} catch {
			failed = true;
		}
		now = Date.now();
	}

	onMount(() => {
		refresh();
		const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>끄투리오 상태</title>
	<meta name="description" content="각종 끄투리오 서비스의 운영 현황을 실시간으로 확인할 수 있습니다." />
	<meta name="theme-color" content="#3553A0" />
	<meta property="og:title" content="끄투리오 상태" />
	<meta property="og:description" content="각종 끄투리오 서비스의 운영 현황을 실시간으로 확인할 수 있습니다." />
	<meta property="og:image" content="{SITE_URL}/og.png" />
	<meta name="twitter:card" content="summary" />
</svelte:head>

<main class="mx-auto max-w-3xl px-4 pt-10 pb-16 sm:pt-16">
	<header class="flex items-center justify-between gap-4">
		<a href="{base}/" class="flex items-center gap-3" aria-label="끄투리오 상태">
			<img class="h-9 dark-hide" src="{base}/bi_main.svg" alt="" />
			<img class="h-9 light-hide" src="{base}/bi_white.svg" alt="" />
			<span class="text-xl font-extrabold">상태</span>
		</a>
		<a class="kk-btn" href="{REPO_URL}/issues?q=is%3Aissue+label%3Astatus" target="_blank" rel="noreferrer">
			<Icon name="history" /> 장애 기록
		</a>
	</header>

	<section class="banner banner-{state.tone} mt-8 flex items-center gap-3 rounded-2xl px-5 py-4 text-lg font-extrabold" aria-live="polite">
		<Icon name={state.icon} size={26} fill />
		{state.text}
	</section>

	{#if stale}
		<p class="mt-3 text-sm font-bold" style="color: var(--kk-warn)">
			최근 점검이 {ago(lastCheck, now)}에 마지막으로 실행됐습니다. 지금 상태와 다를 수 있습니다.
		</p>
	{/if}

	{#each GROUPS as group (group.key)}
		{@const rows = sites.filter((s) => s.group === group.key)}
		{#if rows.length}
			<section class="mt-10">
				<div class="mb-2 flex items-end justify-between px-1">
					<h2 class="text-lg font-extrabold">{group.title}</h2>
					<span class="text-xs" style="color: var(--kk-muted)">최근 90일 업타임</span>
				</div>
				<ul class="kk-card overflow-hidden">
					{#each rows as site (site.slug)}
						<ServiceRow {site} />
					{/each}
				</ul>
			</section>
		{/if}
	{/each}

	<section class="mt-10">
		<h2 class="mb-2 px-1 text-lg font-extrabold">최근 장애</h2>
		<div class="kk-card overflow-hidden">
			{#if incidents.length === 0}
				<p class="px-5 py-6 text-sm" style="color: var(--kk-muted)">기록된 장애가 없습니다.</p>
			{:else}
				<ul>
					{#each incidents as item, i (item.url)}
						<li style={i ? 'border-top: 1px solid var(--kk-line)' : ''}>
							<a class="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[var(--kk-surface-2)]" href={item.url} target="_blank" rel="noreferrer">
								<span class="min-w-0">
									<span class="block font-bold">{labels[item.slug] ?? item.slug}</span>
									<span class="block text-xs" style="color: var(--kk-muted)">{formatDateTime(item.startedAt)} 시작</span>
									<span class="block text-xs" style="color: var(--kk-muted)">{item.resolvedAt ? '지속 시간' : '경과 시간'} {duration(item.startedAt, item.resolvedAt, now)}</span>
								</span>
								<span class="kk-chip shrink-0" class:ongoing={!item.resolvedAt}>{item.resolvedAt ? '해결됨' : '진행 중'}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</section>

	<footer class="mt-10 flex flex-col items-center gap-1 text-xs" style="color: var(--kk-muted)">
		<p class="flex items-center gap-1.5">
			<Icon name="history" size={16} />
			최종 업데이트: {lastCheck ? formatDateTime(lastCheck) : '기록 없음'}
		</p>
		{#if failed}<p>최신 상태를 불러오지 못해 이전에 받은 내용을 보여 주고 있습니다.</p>{/if}
	</footer>
</main>

<style>
	.banner-ok { background: var(--kk-accent-soft); color: var(--kk-accent-strong); border: 1.5px solid var(--kk-accent); }
	.banner-warn { background: var(--kk-warn-soft); color: var(--kk-warn); border: 1.5px solid var(--kk-warn); }
	.banner-bad { background: var(--kk-danger-soft); color: var(--kk-danger); border: 1.5px solid var(--kk-danger); }
	.banner-none { background: var(--kk-surface-2); color: var(--kk-muted); border: 1.5px solid var(--kk-line); }
	.ongoing { background: var(--kk-danger-soft); color: var(--kk-danger); }
	/* 로고는 밝은 화면용/어두운 화면용 두 장. 기기 설정을 따른다. */
	.light-hide { display: none; }
	@media (prefers-color-scheme: dark) {
		.dark-hide { display: none; }
		.light-hide { display: inline; }
	}
</style>
