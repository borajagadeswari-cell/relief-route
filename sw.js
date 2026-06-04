const CACHE_NAME = 'relief-route-v8';
const ASSETS_TO_CACHE = [
    '/static/css/style.css',
    '/static/js/main.js',
    '/static/manifest.json',
    '/static/images/icon-192.png',
    '/static/images/icon-512.png',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap'
];

// Install Event
self.addEventListener('install', (event) => {
    self.skipWaiting(); // Force new SW to take over immediately
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
});

// Activate Event (Cleanup old caches)
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keyList) => {
            return Promise.all(keyList.map((key) => {
                if (key !== CACHE_NAME) {
                    return caches.delete(key);
                }
            }));
        })
    );
});

// Fetch Event
// Fetch Event
self.addEventListener('fetch', (event) => {
    // Skip cross-origin if needed, but here we just focus on method
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);

    // Network First Strategy for HTML (Navigation) and API
    // This ensures we get fresh Dashboard HTML (Role based) and fresh Data
    if (event.request.mode === 'navigate' || url.pathname.startsWith('/api/')) {
        event.respondWith(
            fetch(event.request)
                .then(networkResponse => {
                    // Cache the fresh version if successful
                    if (networkResponse && networkResponse.status === 200) {
                        const responseToCache = networkResponse.clone();
                        caches.open(CACHE_NAME).then(cache => {
                            // Don't cache API results in the 'static' cache usually, but for offline shell:
                            if (event.request.mode === 'navigate') {
                                cache.put(event.request, responseToCache);
                            }
                        });
                    }
                    return networkResponse;
                })
                .catch(() => {
                    // Fallback to cache
                    return caches.match(event.request);
                })
        );
        return;
    }

    // Cache First Strategy for Static Assets (CSS, JS, Images)
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }
            return fetch(event.request).then((networkResponse) => {
                if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
                    return networkResponse;
                }
                const responseToCache = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => {
                    cache.put(event.request, responseToCache);
                });
                return networkResponse;
            });
        })
    );
});
