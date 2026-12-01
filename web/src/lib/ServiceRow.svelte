<script>
	import UptimeBar from './UptimeBar.svelte';
	import { STATUS_LABEL } from './status.js';

	let { site } = $props();
</script>

<li class="px-5 py-4 sm:px-6" style="border-top: 1px solid var(--kk-line)">
	<div class="mb-2 flex items-baseline justify-between gap-3">
		<h3 class="font-extrabold">{site.name}</h3>
		<span class="state state-{site.status} shrink-0 text-sm font-bold">
			{STATUS_LABEL[site.status] ?? STATUS_LABEL.unknown}
			{#if site.responseTime}<span class="ml-1 font-normal" style="color: var(--kk-muted)">{site.responseTime}ms</span>{/if}
		</span>
	</div>
	<UptimeBar {site} />
</li>

<style>
	.state-up { color: var(--kk-accent-strong); }
	.state-degraded { color: var(--kk-warn); }
	.state-down { color: var(--kk-danger); }
	.state-unknown { color: var(--kk-muted); }
</style>
