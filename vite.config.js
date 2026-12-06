import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function labPwa() {
  return {
    name: 'lab-pwa',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve('dist');
      const files = walk(dist)
        .map((file) => `./${path.relative(dist, file).split(path.sep).join('/')}`)
        .filter((file) => file !== './sw.js');
      const hash = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 8);
      const source = `const CACHE = 'shih-lab-${hash}';
const ASSETS = ${JSON.stringify(files)};
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request);
    try {
      const response = await fetch(event.request);
      if (response && response.status === 200) cache.put(event.request, response.clone());
      return response;
    } catch {
      return cached || (await cache.match('./index.html'));
    }
  })());
});
`;
      fs.writeFileSync(path.join(dist, 'sw.js'), source);
    },
  };
}

export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [labPwa()],
});
