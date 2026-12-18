const CACHE_NAME = 'hotelscuola-pms-v37';
const SHELL_ASSETS = [
  './',
  './index.html',
  './lab_variazioni_hotel.html',
  './concierge_anticipato.html',
  './tour_hotel.html',
  './tour_hotel_vr.html',
  './speaking_concierge.html',
  './menu_tenuta_vr.html',
  './agrihub_tour_builder.html',
  './lab_economato_menu.html',
  './lab_ciclo_turismo.html',
  './recupero_turismo_3.html',
  './escape_hotel.html',
  './educazione_civica.html',
  './ponte_hotel.html',
  './styles.css',
  './app.js',
  './adaptive_tutor_pms.js',
  './ponte_autocorrezione.js',
  './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
