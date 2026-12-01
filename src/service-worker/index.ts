import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self as sw } from '$app/service-worker';

const CACHE = `ttr-calculator-${version}`;
const ASSETS = [...immutable, ...assets, ...prerendered].map((f) => f.path);

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

/** Cache first for the app's own files, so the whole app works offline at the game table. */
sw.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	if (event.request.method !== 'GET' || url.origin !== sw.location.origin) return;
	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			const cached = await cache.match(event.request, { ignoreSearch: true });
			if (cached) return cached;
			try {
				const response = await fetch(event.request);
				if (response.ok) void cache.put(event.request, response.clone());
				return response;
			} catch {
				// Offline navigation to a page we have: fall back to the app shell.
				const shell = await cache.match('/');
				if (shell && event.request.mode === 'navigate') return shell;
				throw new Error('Offline and not cached');
			}
		})()
	);
});
