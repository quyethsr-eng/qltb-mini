/* QLTB-VB (Mini) - giữ phần mềm trong máy để mở được khi mất mạng.
   Chỉ cất tệp của phần mềm, không cất dữ liệu thiết bị. Ra bản mới thì đổi BAN. */
var BAN = 'qltbmini-v1.0.0';
var TEP = ['./', 'index.html', 'manifest.webmanifest', 'css/mini.css', 'js/du-lieu.js', 'js/mini.js', 'libs/jszip.min.js', 'libs/jsqr.min.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(BAN).then(function (c) { return c.addAll(TEP.map(function (t) { return new Request(t, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  // Chỉ xóa kho cũ của chính Mini, không đụng ứng dụng khác cùng địa chỉ
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('qltbmini-') === 0 && k !== BAN; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.url.indexOf(self.registration.scope) !== 0) return;
  e.respondWith(caches.open(BAN).then(function (c) { return c.match(e.request, { ignoreSearch: true }).then(function (r) {
    // Kho bị ứng dụng khác cùng địa chỉ xóa thì tự cất lại khi có mạng
    return r || fetch(e.request).then(function (m) { if (m.ok) c.put(e.request, m.clone()); return m; });
  }); }));
});
