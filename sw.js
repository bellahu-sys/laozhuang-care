/*
 * 老庄社區照顧關懷據點 雲端系統：手機 App（PWA）背景程式 sw.js
 *
 * 必須放在和 index.html 同一個資料夾。
 * 原則：
 *   1. 系統自己的頁面與程式（.html / .js / 圖示）一律「先上網拿最新版」，
 *      拿不到（沒網路）才用手機裡上次存的版本 → 改了檔案上傳後，手機下次開就是新版。
 *   2. 外部程式庫（supabase-js、xlsx、jszip、字型）先用手機裡的，背景再更新，開啟比較快。
 *   3. 雲端資料庫（supabase.co）完全不經過這裡，不會讀到舊資料。
 * 更新本檔時，把 VERSION 改一個數字即可清掉舊的暫存。
 */
var VERSION = 'lz-app-v34';
var LIB_CACHE = 'lz-lib-v1';
var LIB_HOSTS = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
var CORE = ['index.html', '登入.html', 'config.js', 'phone-view.js', 'cloud-store.js', 'private-data.js', 'pages.js', 'nav.js', 'pwa.js',
            'reminders.js', 'text-mode.js', 'backup.js', 'temp-hours-auto.js', 'word-table.js', 'food-planner.js', 'care-calc.js', 'compare-window.js', 'manifest.json', 'app-icon-192.png', 'app-icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      // 個別加入，某一個檔案不存在也不影響安裝
      return Promise.all(CORE.map(function (u) {
        return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== LIB_CACHE && k !== 'lz-share'; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  // 手機從其他 App「分享」到老庄據點：內容只暫存在這支手機，不放進網址、不送到網站
  if (req.method === 'POST' && new URL(req.url).origin === self.location.origin && decodeURIComponent(new URL(req.url).pathname).slice(-11) === 'LINE通知.html') {
    e.respondWith(req.formData().then(function (f) {
      var t = ['title', 'text', 'url'].map(function (k) { return String(f.get(k) || '').trim(); }).filter(Boolean).join('\n');
      return caches.open('lz-share').then(function (c) { return c.put('shared-text', new Response(t)); });
    }).catch(function () {}).then(function () { return Response.redirect('LINE%E9%80%9A%E7%9F%A5.html', 303); }));
    return;
  }
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // 同網站：系統頁面與程式 → 先上網，失敗才用暫存
  if (url.origin === self.location.origin) {
    e.respondWith(networkFirst(req));
    return;
  }
  // 外部程式庫 → 先用暫存，背景更新
  if (LIB_HOSTS.indexOf(url.hostname) >= 0) {
    e.respondWith(staleWhileRevalidate(req));
  }
  // 其他（含 supabase.co 雲端資料庫）不處理，照原本方式連線
});

function networkFirst(req) {
  return fetch(req).then(function (res) {
    if (res && res.ok && res.type === 'basic') {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') {
          return c.match('index.html').then(function (home) {
            return home || offlinePage();
          });
        }
        return Response.error();
      });
    });
  });
}

function staleWhileRevalidate(req) {
  return caches.open(LIB_CACHE).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
        return res;
      }).catch(function () { return hit || Response.error(); });
      return hit || net;
    });
  });
}

function offlinePage() {
  var html = '<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0"><title>目前沒有網路</title></head>' +
    '<body style="font-family:Microsoft JhengHei,PingFang TC,sans-serif;background:#dfe5eb;color:#23303d;text-align:center;padding:60px 20px">' +
    '<h2>目前沒有網路</h2><p>這一頁還沒在手機上開過，連上網路後再試一次。</p>' +
    '<p><button onclick="location.reload()" style="font-size:1rem;padding:10px 20px;border-radius:999px;border:none;background:#3b5f80;color:#fff">重新整理</button></p>' +
    '</body></html>';
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
