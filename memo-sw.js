/*
 * 老庄社區照顧關懷據點 雲端系統：手機通知列「快速記錄」
 * 由 reminders.js 註冊（範圍 ./memo-quick/，不會影響原本的 sw.js 與離線功能）。
 * 通知列按「記靈感」→ 開啟 待辦備忘.html?quick=idea
 *         按「記待辦」→ 開啟 待辦備忘.html?quick=task
 *         按通知本身 → 開啟 待辦備忘.html?quick=idea
 * 是否開啟、關閉，在 待辦備忘.html 下方「手機通知列快速記錄」設定（每台手機各自設定）。
 */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('notificationclick', function (e) {
  var kind = e.action === 'task' ? 'task' : 'idea';
  var url = new URL('../待辦備忘.html?quick=' + kind, self.registration.scope).href;
  // 通知保留在通知列，下次還能再按（不呼叫 close）
  e.waitUntil(self.clients.openWindow(url));
});
