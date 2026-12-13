// Offline-first service worker. Bump VERSION on every release so clients pick up new files.
const VERSION = 'fastheim-v38';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'js/main.js',
  'js/i18n/index.js',
  'js/i18n/en.js',
  'js/i18n/fr.js',
  'js/i18n/pt.js',
  'js/i18n/it.js',
  'js/i18n/de.js',
  'js/ui/lang-ui.js',
  'js/core/store.js',
  'js/core/protocols.js',
  'js/core/phases.js',
  'js/core/time.js',
  'js/core/stats.js',
  'js/content/safety.js',
  'js/content/guide.js',
  'js/content/evidence.js',
  'js/content/support.js',
  'js/core/support.js',
  'js/ui/science.js',
  'js/core/food.js',
  'js/content/food.js',
  'js/content/foods.js',
  'js/ui/food-ui.js',
  'js/ui/confetti.js',
  'js/ui/survey-ui.js',
  'js/core/survey.js',
  'js/core/game.js',
  'js/core/seasons.js',
  'js/ui/realm.js',
  'js/ui/guardian.js',
  'js/ui/motion.js',
  'js/ui/rive.js',
  'js/ui/tree-life.js',
  'js/core/tree-life.js',
  'rive/manifest.json',
  'js/core/guardian.js',
  'img/logo/logo-96.jpg',
  'img/logo/logo-256.jpg',
  'img/rank/yelmo-128.jpg',
  'img/bosses/badajo-512.webp',
  'img/bosses/corazon-512.webp',
  'img/bosses/hueco-512.webp',
  'img/bosses/mordain-512.webp',
  'img/bosses/yunque-512.webp',
  'img/rank/yelmo-256.jpg',
  'img/guardian/knight-336.png',
  'img/guardian/knight-224.png',
  'img/tree/tree-0-semilla-512.jpg',
  'img/tree/tree-0-semilla-256.jpg',
  'img/tree/tree-1-brote-512.jpg',
  'img/tree/tree-1-brote-256.jpg',
  'img/tree/tree-2-arbol-joven-512.jpg',
  'img/tree/tree-2-arbol-joven-256.jpg',
  'img/tree/tree-3-roble-de-la-vela-512.jpg',
  'img/tree/tree-3-roble-de-la-vela-256.jpg',
  'img/tree/tree-4-arbol-ancestral-512.jpg',
  'img/tree/tree-4-arbol-ancestral-256.jpg',
  'js/ui/share.js',
  'js/core/cards.js',
  'js/core/minigames.js',
  'js/ui/games/luz.js',
  'js/ui/games/forja.js',
  'js/ui/games/asedio.js',
  'js/social/config.js',
  'js/social/rules.js',
  'js/social/client.js',
  'js/ui/social-ui.js',
  'js/ui/captcha.js',
  'js/core/entitlements.js',
  'js/ui/paywall.js',
  'js/core/ads.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first for navigations (fresh releases), cache first for static assets.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('index.html')),
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          // Only keep good, same-origin answers: an error page must never be served later as an asset.
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./'))),
  );
});
