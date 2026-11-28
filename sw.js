/**
 * KeyFlow Studio — Offline-First PWA Service Worker
 * Pre-caches all application assets so the piano studio works 100% offline
 * on iPhone, iPad, Android phones/tablets, and desktop browsers.
 */
'use strict';

const CACHE_NAME = 'keyflow-studio-pwa-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './assets/icon.png',
  './assets/icon-192.png',
  './js/theory.js',
  './js/midi-parser.js',
  './js/storage.js',
  './js/audio.js',
  './js/midi.js',
  './js/mic.js',
  './js/songs.js',
  './js/staff.js',
  './js/keyboard.js',
  './js/highway.js',
  './js/chords.js',
  './js/trainers.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with clean offline cache fallback so updates load fresh when online
  // and play seamlessly with zero internet when offline!
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
