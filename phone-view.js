/*
 * 手機精簡檢視（phone-view.js）：老庄、全人兩個系統共用同一份，改一邊要同步另一邊
 *
 * 由 config.js 在每一頁最前面載入，只在「手機」作用；電腦、平板、手機切到「電腦版網站」都完全不影響。
 *   1. 首頁、導覽列、注意事項分頁只列出在電腦上勾選的頁面
 *   2. 寫進雲端的動作一律擋下；只放行在「手機顯示設定.html」打開的例外（勾提醒完成、記一筆、LINE 必辦）
 *   3. 新增、儲存、刪除這類按鈕收起來，表格與長文字只能看
 * 這是避免手機誤改、讓畫面變簡單，不是資安保護；真正的權限仍由登入與資料庫規則控制。
 *
 * 設定存在 daily_work_checklists（roc_year = 0、scope_type = 'phone_view'、scope_key = 'settings'、task_key = 'data'，
 *   note = { on, pages, allow }；pages = null 代表全部頁面），不用另建資料表。
 */
(function () {
  'use strict';
  if (window.LZ_PHONE) return;
  var TABLE = 'daily_work_checklists', SCOPE = 'phone_view';
  var PAGE = decodeURIComponent(location.pathname.split('/').pop() || '') || 'index.html';
  var ID = location.pathname.split('/')[1] || 'site';
  var KEY = 'phone_view_v1:' + ID;
  var COLLECT = 'https://playcraft-lab.github.io/design-db/' + encodeURIComponent('素材收藏.html');
  var MSG = '手機只能檢視，這次沒有存。要修改請用電腦。';
  // 提醒按「已完成」時寫入的種類
  var DONE = ['recurring_done', 'yanhuan_attend', 'yanhuan_test', 'holiday_notify', 'line_notify', 'case_notify', 'course_remind', 'quick_todo'];

  function normalize(c) {
    c = c && typeof c === 'object' ? c : {};
    var a = c.allow || {};
    return { on: c.on !== false, pages: Array.isArray(c.pages) ? c.pages : null,
      allow: { done: a.done !== false, line: a.line !== false, memo: a.memo === true } };
  }
  function isPhone() {
    var d = navigator.userAgentData;
    if (d && typeof d.mobile === 'boolean') return d.mobile;
    return /Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent || '');
  }
  function readCache() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }

  var qs = new URLSearchParams(location.search);
  var outside = ['登入.html', '分享檢視.html'].indexOf(PAGE) >= 0 || qs.has('share');   // 登入頁與給外人看的分享頁不套用
  var phone = isPhone() && !outside;
  var cfg = normalize(readCache());
  var on = phone && cfg.on;
  var P = window.LZ_PHONE = { on: on, cfg: cfg, TABLE: TABLE, SCOPE: SCOPE, normalize: normalize, filter: function () {} };
  if (!phone) return;

  var BASE = String(typeof SUPABASE_URL === 'undefined' ? '' : SUPABASE_URL).replace(/\/+$/, '');
  var EDITABLE = false;
  var rawFetch = window.fetch.bind(window);

  /* ===== 讀取電腦上的設定；和這支手機記住的不同就重新整理一次 ===== */
  function token() {
    try {
      var s = JSON.parse(localStorage.getItem('sb-' + new URL(BASE).hostname.split('.')[0] + '-auth-token') || 'null');
      return s && s.access_token && !(s.expires_at && s.expires_at * 1000 < Date.now() + 5000) ? s.access_token : '';
    } catch (e) { return ''; }
  }
  function sync(tries) {
    var t = token();
    if (!t) { if (tries > 0) setTimeout(function () { sync(tries - 1); }, 1500); return; }
    rawFetch(BASE + '/rest/v1/' + TABLE + '?select=note&roc_year=eq.0&scope_type=eq.' + SCOPE + '&scope_key=eq.settings&task_key=eq.data',
      { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + t }, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (rows) {
        var got = null;
        try { got = rows[0] ? JSON.parse(rows[0].note) : null; } catch (e) {}
        var next = JSON.stringify(normalize(got));
        if (next === JSON.stringify(cfg)) return;
        localStorage.setItem(KEY, next);
        if (window.self === window.top) location.reload();
      }).catch(function (e) { console.warn('手機顯示設定讀取失敗，沿用上次的設定', e); });
  }
  if (BASE) sync(20);
  if (!on) return;

  /* ===== 從其他 App 分享進來的素材：手機統一存到「我的素材收藏資料庫」 ===== */
  if (PAGE === '素材收集.html') {
    var st = (qs.get('title') || '').trim(), sx = [qs.get('text'), qs.get('url')].filter(Boolean).join(' ').trim();
    if (st || sx) {
      location.replace(COLLECT + '#add=' + encodeURIComponent(JSON.stringify({ u: sx || st, t: sx ? st : '' })));
      return;
    }
  }

  /* ===== 提示：只有剛按過畫面才顯示，背景自動寫入不吵人 ===== */
  var touched = 0, toastEl = null, toastTimer = null;
  ['pointerdown', 'keydown', 'input'].forEach(function (n) { document.addEventListener(n, function () { touched = Date.now(); }, true); });
  function toast(text) {
    if (!document.body || Date.now() - touched > 5000) return;
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'pv-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = text; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3500);
  }
  P.blocked = function () { toast(MSG); };

  /* ===== 擋下寫入 ===== */
  function mayWrite(url, method, body) {
    var path = url.slice(BASE.length).split('?')[0], q = new URL(url).searchParams, rows = null;
    if (/^\/rest\/v1\/rpc\//.test(path)) return true;                       // 登入檢查、分享讀取、雲端快照
    if (/^\/storage\/v1\/object\/(sign|list|info)\b/.test(path)) return true;  // 讀取照片用的短期網址與清單
    try { rows = typeof body === 'string' ? JSON.parse(body) : null; } catch (e) {}
    rows = rows == null ? [] : Array.isArray(rows) ? rows : [rows];
    var table = path.replace('/rest/v1/', '');
    var every = function (f) { return rows.length > 0 && rows.every(f); };
    if (table === TABLE) {
      var scope = (q.get('scope_type') || '').replace(/^eq\./, '');
      var of = function (r) { return r.scope_type || scope; };
      // cloud-store.js 之前沒傳完的資料：照樣補傳，才不會卡在這支手機
      if (method === 'POST' && every(function (r) { return of(r) === 'local_sync' || of(r) === 'local_sync_backup'; })) return true;
      if (cfg.allow.done && method !== 'DELETE' && every(function (r) { return r.is_done === true && DONE.indexOf(of(r)) >= 0; })) return true;
      if (cfg.allow.memo && method !== 'DELETE' && every(function (r) { return of(r) === 'quick_todo'; })) return true;
      if (cfg.allow.line && PAGE === 'LINE通知.html' && method === 'POST' && every(function (r) { return of(r) === 'quick_todo'; })) return true;
    }
    if (table === 'memos') {
      if (cfg.allow.done && method === 'PATCH' && every(function (r) { return r.status === 'done'; })) return true;
      if (cfg.allow.memo && method !== 'DELETE') return true;
    }
    return false;
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (BASE && url.indexOf(BASE + '/') === 0 && method !== 'GET' && method !== 'HEAD' && url.indexOf(BASE + '/auth/') !== 0 &&
        !mayWrite(url, method, init && init.body)) {
      toast(MSG);
      return Promise.resolve(new Response(JSON.stringify({ code: 'PHONE_VIEW', message: MSG }), { status: 403, headers: { 'Content-Type': 'application/json' } }));
    }
    return rawFetch(input, init);
  };
  // 手機沒有東西要存，離開頁面時不問「還沒儲存，要離開嗎」
  window.addEventListener('beforeunload', function (e) { if (!EDITABLE) e.stopImmediatePropagation(); });
  // 行事曆的「待上傳」標記：手機上不新增，避免日後把手機上的試改傳上去
  var setRaw = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (/_cloud_dirty_calendar_v1$/.test(String(k))) { var old = {}; try { old = JSON.parse(this.getItem(k) || '{}') || {}; } catch (e) {}
      var now = {}; try { now = JSON.parse(v) || {}; } catch (e) {}
      if (Object.keys(now).some(function (x) { return !(x in old); })) { toast(MSG); return; } }
    return setRaw.call(this, k, v);
  };

  /* ===== 只留下勾選的頁面（pages.js 讀完清單後呼叫） ===== */
  P.filter = function (R) {
    if (!cfg.pages) return;
    var has = function (it) { var r = R.resolve(it); return r && cfg.pages.indexOf(r.file) >= 0; };
    if (R.hub) R.hub.tabs = R.hub.tabs.filter(function (t) { return has(t.page); });
    var hubFile = R.hub && R.hub.tabs.length ? R.hub.file : '';
    var keep = function (it) { var r = R.resolve(it); return r && (r.file === hubFile || (!(R.hub && r.file === R.hub.file) && has(it))); };
    R.sections.forEach(function (s) {
      s.tabs.forEach(function (t) { t.items = t.items.filter(keep); });
      s.tabs = s.tabs.filter(function (t) { return t.items.length; });
    });
    R.sections = R.sections.filter(function (s) { return s.tabs.some(function (t) { return !t.navHide; }); });
    var groups = R.quickGroups;
    R.quickGroups = function () { return groups.call(R).filter(function (g) { return g.items.length; }); };
  };

  /* ===== 畫面：收起修改用的按鈕，表格與長文字改成只能看 ===== */
  var HIDE = /^[^\u4e00-\u9fffA-Za-z0-9]*(新增|儲存|存檔|存成|刪除|移除|清空|匯入|上傳|加入|記一筆|改日期|獨立顯示|併回必辦|貼上)/;
  EDITABLE = (cfg.allow.line && PAGE === 'LINE通知.html') || (cfg.allow.memo && PAGE === '備忘錄.html');
  function memoBox(n) { return cfg.allow.memo && n.closest('#lz-memo-ov'); }
  function tidy() {
    if (EDITABLE) return;
    document.querySelectorAll('button:not([data-pv]),a:not([data-pv]),label:not([data-pv]),input[type=button]:not([data-pv])').forEach(function (b) {
      var t = (b.tagName === 'INPUT' ? b.value : b.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t) return;
      if (b.tagName === 'LABEL' && !b.querySelector('input[type=file]')) return;
      if (b.tagName === 'A' && /\.html/.test(b.getAttribute('href') || '') && !/quick=|new=1/.test(b.getAttribute('href'))) return;
      b.setAttribute('data-pv', t.length <= 24 && HIDE.test(t) && !memoBox(b) && !(cfg.allow.memo && /^[^\u4e00-\u9fff]*記一筆/.test(t)) ? 'hide' : 'keep');
    });
    document.querySelectorAll('textarea:not([readonly]),table input:not([readonly])').forEach(function (n) {
      if (!memoBox(n) && !/^(checkbox|radio|button|submit|file|search)$/.test(n.type)) n.readOnly = true;
    });
    document.querySelectorAll('[contenteditable]:not([contenteditable=false])').forEach(function (n) { n.setAttribute('contenteditable', 'false'); });
  }
  function start() {
    var css = document.createElement('style');
    css.textContent = '[data-pv=hide],.section-block:empty,#fileIndex,.file-index,#lz-memo-fab{display:none!important}' +
      '#pv-bar{background:#fff7d6;color:#4a3b00;font:500 14px/1.5 "Microsoft JhengHei","PingFang TC",sans-serif;padding:6px 14px;text-align:center}' +
      '#pv-toast{position:fixed;left:16px;right:16px;bottom:24px;z-index:99999;background:#23303d;color:#fff;border-radius:10px;padding:12px 16px;font:500 16px/1.5 "Microsoft JhengHei","PingFang TC",sans-serif;text-align:center}' +
      '#pv-toast[hidden]{display:none}@media print{#pv-bar,#pv-toast{display:none!important}}';
    document.head.appendChild(css);
    if (window.self === window.top) {
      var bar = document.createElement('div');
      bar.id = 'pv-bar';
      bar.textContent = EDITABLE ? '手機精簡檢視：這一頁可以存' : '手機精簡檢視：只能看，修改請用電腦';
      document.body.insertBefore(bar, document.body.firstChild);
      if (PAGE === '素材收集.html') {
        var a = document.createElement('a');
        a.href = COLLECT; a.textContent = '要存素材，請到我的素材收藏資料庫'; a.style.cssText = 'display:block;color:inherit;font-weight:700';
        bar.appendChild(a);
      }
    }
    tidy();
    var timer = null;
    new MutationObserver(function () { if (!timer) timer = setTimeout(function () { timer = null; tidy(); }, 120); })
      .observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
