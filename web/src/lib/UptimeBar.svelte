<script>
	import Tooltip from './Tooltip.svelte';
	import { formatDay, lastDays, percent, uptimeOf } from './status.js';

	let { site } = $props();

	const days = $derived(lastDays(site));
	const uptime = $derived(uptimeOf(site));

	const NOTE = { ok: '정상', warn: '일부 장애 또는 지연', bad: '장애', none: '집계 없음' };
</script>

<div class="bars" role="img" aria-label="최근 90일 업타임 {percent(uptime)}">
	{#each days as d (d.date)}
		<Tooltip hold>
			{#snippet content()}
				<span class="block">{formatDay(d.date)}</span>
				{#if d.level !== 'none'}<span class="block">업타임 {percent(d.avail)}</span>{/if}
				{#if d.ms !== null}<span class="block">평균 응답 {d.ms}ms</span>{/if}
				<span class="block font-normal opacity-80">{NOTE[d.level]}</span>
			{/snippet}
			<span class="bar bar-{d.level}"></span>
		</Tooltip>
	{/each}
</div>
<div class="mt-2 flex items-center gap-3 text-xs" style="color: var(--kk-muted)">
	<span>90일 전</span>
	<span class="h-px flex-1" style="background: var(--kk-line)"></span>
	<span class="font-bold">{percent(uptime)} 업타임</span>
	<span class="h-px flex-1" style="background: var(--kk-line)"></span>
	<span>오늘</span>
</div>

<style>
	.bars { display: flex; gap: 1px; height: 2.25rem; touch-action: manipulation; }
	@media (min-width: 640px) { .bars { gap: 2px; } }
	.bar { display: block; flex: 1 1 0; height: 100%; min-width: 0; border-radius: 2px; }
	.bars :global(.bar) { transition: opacity 0.1s; }
	.bars:hover :global(.bar:not(:hover)) { opacity: 0.45; }
	.bar-ok { background: var(--kk-accent); }
	.bar-warn { background: var(--kk-warn); }
	.bar-bad { background: var(--kk-danger); }
	.bar-none { background: var(--kk-line); }
</style>
