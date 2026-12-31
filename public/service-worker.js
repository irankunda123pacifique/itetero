// ITETERO Service Worker
// Provides offline support and caching for PWA

const CACHE_NAME = 'itetero-v85';
const STATIC_CACHE = `${CACHE_NAME}-static`;
const DYNAMIC_CACHE = `${CACHE_NAME}-dynamic`;
const IMAGE_CACHE = `${CACHE_NAME}-images`;

// Assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/src/css/main.css',
  '/js/app.js',
  '/js/firebase-config.js',
  '/js/utils/install.js',
  '/js/utils/toast.js',
  '/js/utils/modal.js',
  '/js/utils/i18n.js',
  '/js/utils/permissions.js',
  '/js/utils/push-notifications.js',
  '/js/utils/roles.js',
  '/js/utils/username.js',
  '/js/modules/theme.js',
  '/js/modules/settings.js',
  '/js/modules/language.js',
  '/js/modules/navigation.js',
  '/js/modules/auth.js',
  '/js/modules/dashboard.js',
  '/js/modules/slogans.js',
  '/js/modules/MemberDashboard.js',
  '/js/modules/AdminDashboard.js',
  '/js/modules/SuperAdminDashboard.js',
  '/js/modules/directory.js',
  '/js/modules/gallery.js',
  '/js/modules/events.js',
  '/js/modules/announcements.js',
  '/js/modules/about.js',
  '/js/modules/admin.js',
  '/js/modules/profile.js',
  '/js/modules/family-info.js',
  '/js/modules/committee.js',
  '/js/utils/directory-entry.js',
  '/js/utils/image.js',
  '/js/utils/format.js',
  '/favicon.svg'
];

// Firebase SDK modules are immutable per version; cache them so repeat visits
// do not pay a network round trip before the app can start.
const FIREBASE_SDK = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('Caching static assets');
        // Byte-for-byte fresh copy on install: HTTP cache may still hold the
        // previous build, and this cache name is meant to pin the new one.
        // Cache assets independently: one missing optional file must not
        // abort installation of the entire application shell.
        return Promise.allSettled(
          STATIC_ASSETS.map(url => cache.add(new Request(url, { cache: 'reload' })))
        ).then(results => {
          const failed = results.filter(result => result.status === 'rejected').length;
          if (failed) console.warn(`Skipped ${failed} unavailable optional cache asset(s)`);
          return Promise.allSettled(FIREBASE_SDK.map(url => cache.add(url)));
        });
      })
      // Activate the new build immediately so installed/mobile clients stop
      // serving the previous cached JavaScript and CSS after deployment.
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== STATIC_CACHE && name !== DYNAMIC_CACHE && name !== IMAGE_CACHE)
            .map((name) => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Skip Firebase API requests (let them go to network) and never cache
  // authenticated/private responses in a public cache.
  if (url.hostname.includes('firebase') || url.hostname.includes('googleapis')) {
    return;
  }
  if (request.headers.has('Authorization')) {
    return;
  }

  // Skip Chrome extension requests
  if (url.protocol === 'chrome-extension:') return;

  // Handle different types of requests
  if (request.destination === 'image') {
    event.respondWith(imageCacheStrategy(request));
  } else if (request.destination === 'document' || request.destination === '') {
    event.respondWith(pageCacheStrategy(request, event));
  } else {
    event.respondWith(staticCacheStrategy(request, event));
  }
});

// Cache-first strategy for images
async function imageCacheStrategy(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    // Return placeholder for failed images
    return new Response(
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect fill="#eee" width="200" height="200"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#999" font-family="system-ui" font-size="14">Image unavailable</text></svg>',
      { headers: { 'Content-Type': 'image/svg+xml' } }
    );
  }
}

// Return the cached app shell immediately and refresh it in the background.
async function pageCacheStrategy(request, event) {
  const cache = await caches.open(DYNAMIC_CACHE);
  const cachedResponse = await cache.match(request);
  const network = fetch(request).then(async response => {
    if (response.ok) await cache.put(request, response.clone());
    return response;
  });

  if (cachedResponse) {
    event.waitUntil(network.catch(() => {}));
    return cachedResponse;
  }

  try {
    return await network;
  } catch {
    if (request.mode === 'navigate') {
      const offlinePage = await cache.match('/offline.html');
      if (offlinePage) return offlinePage;
      const shell = await cache.match('/index.html');
      if (shell) return shell;
    }
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
}

// Cache-first for static assets. Versioned URLs (?v=47) are immutable for the
// lifetime of a release, so they are served straight from cache without any
// background network traffic. Unversioned assets use stale-while-revalidate.
async function staticCacheStrategy(request, event) {
  const cache = await caches.open(STATIC_CACHE);
  // App modules and styles use ?v= cache-busting URLs, while the install
  // precache stores their clean paths. Match the clean cached asset as a
  // fallback so versioned imports are served locally instead of revalidated
  // over the network on every app launch.
  const cachedResponse = await cache.match(request) ||
    await cache.match(request, { ignoreSearch: true });
  const isVersioned = new URL(request.url).searchParams.has('v');

  if (cachedResponse && isVersioned) return cachedResponse;

  const network = fetch(request).then((response) => {
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  });

  if (cachedResponse) {
    event.waitUntil(network.catch(() => {}));
    return cachedResponse;
  }

  try {
    return await network;
  } catch {
    return new Response('', { status: 503, statusText: 'Service Unavailable' });
  }
}

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages());
  } else if (event.tag === 'sync-notifications') {
    event.waitUntil(syncNotifications());
  }
});

async function syncMessages() {
  // Implementation would sync pending messages when online
  console.log('Syncing messages...');
}

async function syncNotifications() {
  // Implementation would sync notification reads
  console.log('Syncing notifications...');
}

// Push notification handling
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { body: event.data.text() };
  }
  const notification = payload.notification || payload;
  const data = payload.data || notification.data || {};
  const options = {
    body: notification.body || payload.body || 'New notification',
    icon: notification.icon || '/icon-192.png',
    badge: notification.badge || '/icon-72.png',
    data,
    actions: payload.actions || [],
    requireInteraction: Boolean(payload.requireInteraction),
    tag: payload.tag || data.tag || 'itetero-notification'
  };
  event.waitUntil(
    self.registration.showNotification(notification.title || payload.title || 'ITETERO FAMILY', options)
  );
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const target = event.notification.data?.url;
  const safeTarget = typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')
    ? target
    : '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(async clientList => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            if ('navigate' in client && safeTarget !== '/') await client.navigate(safeTarget);
            return client.focus();
          }
        }
        return clients.openWindow ? clients.openWindow(safeTarget) : undefined;
      })
  );
});

// Message handling from main thread
self.addEventListener('message', (event) => {
  const data = event.data;
  if (data === 'skipWaiting' || data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data === 'clearCache' || data?.type === 'CLEAR_CACHE') {
    clearAllCaches();
  }
});

async function clearAllCaches() {
  const cacheNames = await caches.keys();
  await Promise.all(cacheNames.map(name => caches.delete(name)));
}