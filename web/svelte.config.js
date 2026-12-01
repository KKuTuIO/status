import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: adapter({ pages: 'build', assets: 'build', precompress: false, strict: true }),
		// GitHub Pages의 프로젝트 주소(…/status)로 올릴 때만 BASE_PATH=/status. 커스텀 도메인이면 비운다.
		paths: { base: process.env.BASE_PATH ?? '' }
	}
};

export default config;
