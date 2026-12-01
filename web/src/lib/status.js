export const DAYS = 90;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export const STATUS_LABEL = { up: '정상 운영 중', degraded: '응답 지연', down: '장애', unknown: '확인 중' };

/** KST 기준 YYYY-MM-DD. */
export function kstDay(date) {
	return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 그날 평균 응답 시간(ms). 집계가 없으면 null. */
export function avgMs(day) {
	return day?.msN ? Math.round(day.ms / day.msN) : null;
}

/** 업타임(%). 응답 지연은 접속 가능으로 본다. 집계가 없으면 null. */
export function availability(day) {
	if (!day) return null;
	const total = day.up + day.down + day.degraded;
	return total ? ((day.up + day.degraded) / total) * 100 : null;
}

/** ok / warn(일부 장애나 지연) / bad(업타임 95% 미만) / none(집계 없음) */
export function levelOf(day) {
	const avail = availability(day);
	if (avail === null) return 'none';
	if (avail < 95) return 'bad';
	if (avail < 99.9 || day.degraded > 0) return 'warn';
	return 'ok';
}

/** 오늘을 마지막으로 하는 최근 90일. */
export function lastDays(site, now = new Date()) {
	return Array.from({ length: DAYS }, (_, i) => {
		const date = kstDay(new Date(now.getTime() - (DAYS - 1 - i) * 86400000));
		const day = site.days[date];
		return { date, day, avail: availability(day), ms: avgMs(day), level: levelOf(day) };
	});
}

/** 90일 업타임(%). 집계가 하나도 없으면 null. */
export function uptimeOf(site, now = new Date()) {
	let ok = 0;
	let total = 0;
	for (const { day } of lastDays(site, now)) {
		if (!day) continue;
		ok += day.up + day.degraded;
		total += day.up + day.down + day.degraded;
	}
	return total ? (ok / total) * 100 : null;
}

/** 소수 둘째 자리, 반올림으로 100.00이 되지 않게 내림한다. */
export function percent(value) {
	return value === null ? '—' : `${(Math.floor(value * 100) / 100).toFixed(2)}%`;
}

export function overall(sites) {
	const known = sites.filter((s) => s.status !== 'unknown');
	if (!known.length) return 'unknown';
	const down = known.filter((s) => s.status === 'down').length;
	if (down === known.length) return 'down';
	if (down || known.some((s) => s.status === 'degraded')) return 'partial';
	return 'up';
}

export const OVERALL = {
	up: { text: '모든 시스템이 정상 운영 중입니다', icon: 'check_circle', tone: 'ok' },
	partial: { text: '일부 시스템에 문제가 있습니다', icon: 'warning', tone: 'warn' },
	down: { text: '모든 시스템에 접속할 수 없습니다', icon: 'error', tone: 'bad' },
	unknown: { text: '상태를 확인하는 중입니다', icon: 'hourglass_top', tone: 'none' }
};

export function minutesAgo(iso, now = Date.now()) {
	if (!iso) return null;
	return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
}

export function ago(iso, now = Date.now()) {
	const m = minutesAgo(iso, now);
	if (m === null) return '기록 없음';
	if (m < 1) return '방금 전';
	if (m < 60) return `${m}분 전`;
	if (m < 1440) return `${Math.floor(m / 60)}시간 전`;
	return `${Math.floor(m / 1440)}일 전`;
}

export function duration(startIso, endIso, now = Date.now()) {
	const end = endIso ? new Date(endIso).getTime() : now;
	const m = Math.max(1, Math.round((end - new Date(startIso).getTime()) / 60000));
	if (m < 60) return `${m}분`;
	const h = Math.floor(m / 60);
	if (h < 24) return m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`;
	return `${Math.floor(h / 24)}일 ${h % 24}시간`;
}

export function formatDate(iso) {
	return new Intl.DateTimeFormat('ko-KR', {
		timeZone: 'Asia/Seoul',
		month: 'long',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	}).format(new Date(iso));
}

/** KST 날짜 키(YYYY-MM-DD)를 "11월 28일 토요일"로. */
export function formatDay(key) {
	return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(
		new Date(`${key}T00:00:00+09:00`)
	);
}

export function formatDateTime(iso) {
	return new Intl.DateTimeFormat('ko-KR', {
		timeZone: 'Asia/Seoul',
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	}).format(new Date(iso));
}
