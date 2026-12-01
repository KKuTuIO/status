// 점검 결과(history/*.yml)를 상태 페이지가 읽는 data/status.json으로 모은다.
//
// Upptime의 history/summary.json은 하루에 한 번만 갱신되므로 쓰지 않는다. 대신 점검마다(5분) 이 스크립트가
// 각 사이트의 최신 기록 한 건을 일별 집계(KST 기준)에 더한다. lastUpdated로 중복 집계를 막는다.
// 외부 의존성이 없어야 5분마다 도는 워크플로가 가볍다.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEEP_DAYS = 120;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** .upptimerc.yml의 sites 목록만 읽는다. 값은 전부 한 줄짜리 스칼라라서 줄 단위로 충분하다. */
export function parseSites(yaml) {
	const sites = [];
	let inSites = false;
	for (const raw of yaml.split(/\r?\n/)) {
		if (/^\S/.test(raw)) inSites = /^sites:\s*$/.test(raw);
		if (!inSites) continue;
		const line = raw.replace(/\s+#.*$/, '');
		const start = line.match(/^\s*-\s+(\w+):\s*(.*)$/);
		const field = line.match(/^\s+(\w+):\s*(.*)$/);
		const unquote = (v) => v.trim().replace(/^(['"])(.*)\1$/, '$2');
		if (start) sites.push({ [start[1]]: unquote(start[2]) });
		else if (field && sites.length) sites[sites.length - 1][field[1]] = unquote(field[2]);
	}
	return sites.filter((s) => s.name && s.slug);
}

export function parseHistory(text) {
	const out = {};
	for (const line of text.split(/\r?\n/)) {
		const m = line.match(/^(\w+):\s*(.*)$/);
		if (m) out[m[1]] = m[2].trim();
	}
	return out;
}

export function kstDay(iso) {
	return new Date(new Date(iso).getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * 새 기록이면 그날 집계에 더하고 true를 돌려준다.
 * withPing이면 응답 시간도 합산한다(장애 중 기록은 시간이 의미 없어 뺀다). 게임 서버는 국가에 종속돼 핑을 재지 않는다.
 */
export function addSample(site, sample, withPing = false) {
	if (!sample.lastUpdated || sample.lastUpdated === site.lastSample) return false;
	const status = ['up', 'down', 'degraded'].includes(sample.status) ? sample.status : null;
	if (!status) return false;
	const day = (site.days[kstDay(sample.lastUpdated)] ??= { up: 0, down: 0, degraded: 0 });
	day[status] += 1;
	const ms = Number(sample.responseTime);
	if (withPing && status !== 'down' && ms > 0) {
		day.ms = (day.ms ?? 0) + ms;
		day.msN = (day.msN ?? 0) + 1;
	}
	site.lastSample = sample.lastUpdated;
	return true;
}

export function pruneDays(days, now = new Date()) {
	const limit = kstDay(new Date(now.getTime() - KEEP_DAYS * 86400000).toISOString());
	for (const key of Object.keys(days)) if (key < limit) delete days[key];
}

export function groupOf(slug) {
	return slug.startsWith('game-') ? 'game' : 'service';
}

async function fetchIncidents(repo, token, sites) {
	const url = `https://api.github.com/repos/${repo}/issues?state=all&labels=status&per_page=40`;
	const res = await fetch(url, {
		headers: {
			accept: 'application/vnd.github+json',
			'user-agent': 'kkutuio-status',
			...(token ? { authorization: `Bearer ${token}` } : {})
		}
	});
	if (!res.ok) throw new Error(`issues ${res.status}`);
	const slugs = new Set(sites.map((s) => s.slug));
	return (await res.json())
		.filter((issue) => !issue.pull_request)
		.map((issue) => ({
			slug: issue.labels.map((l) => l.name).find((n) => slugs.has(n)) ?? null,
			startedAt: issue.created_at,
			resolvedAt: issue.state === 'closed' ? issue.closed_at : null,
			url: issue.html_url
		}))
		.filter((i) => i.slug);
}

async function main() {
	const sites = parseSites(readFileSync(join(ROOT, '.upptimerc.yml'), 'utf8'));
	const file = join(ROOT, 'data', 'status.json');
	const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { sites: [], incidents: [] };
	const prevBySlug = new Map(prev.sites.map((s) => [s.slug, s]));

	const next = sites.map((def) => {
		const site = prevBySlug.get(def.slug) ?? { days: {}, lastSample: null };
		site.slug = def.slug;
		site.name = def.name;
		site.group = groupOf(def.slug);
		const historyFile = join(ROOT, 'history', `${def.slug}.yml`);
		if (existsSync(historyFile)) {
			const h = parseHistory(readFileSync(historyFile, 'utf8'));
			const withPing = site.group !== 'game';
			addSample(site, h, withPing);
			site.status = h.status ?? 'unknown';
			site.responseTime = withPing && h.status !== 'down' ? Number(h.responseTime) || null : null;
			site.checkedAt = h.lastUpdated ?? null;
		} else {
			site.status ??= 'unknown';
		}
		pruneDays(site.days);
		return site;
	});

	let incidents = prev.incidents ?? [];
	try {
		incidents = await fetchIncidents(process.env.GITHUB_REPOSITORY ?? 'KKuTuIO/status', process.env.GITHUB_TOKEN, sites);
	} catch (error) {
		console.warn(`incidents kept from the previous run: ${error.message}`);
	}

	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify({ sites: next, incidents }, null, '\t') + '\n');
	console.log(`status.json: ${next.length} sites, ${incidents.length} incidents`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
