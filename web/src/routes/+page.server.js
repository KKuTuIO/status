import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// 빌드 때 저장소의 data/status.json을 읽어 첫 화면을 그린다. 이후 브라우저가 최신본을 다시 받는다.
export function load() {
	return { initial: JSON.parse(readFileSync(join(process.cwd(), '..', 'data', 'status.json'), 'utf8')) };
}
