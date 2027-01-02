/*
 * 老庄社區照顧關懷據點 雲端系統：共用置頂導覽列 + 快速切換列
 * 用法：在每一頁的 </head> 前加入  <script src="nav.js" defer></script>
 * 選單與快速切換列的名稱、順序、顏色，全部來自 pages.js（window.LZ_REGISTRY）。
 * 要改標籤或增減頁面，只改 pages.js，不必改本檔。
 * 若某一頁不想顯示，可在 <body> 加上 data-lz-nav="off"。
 * 右側「系統設定」按鈕通往 系統設定.html（安裝 App、打包下載與資料庫備份都在那一頁）；
 * pwa.js 原本放在導覽列的「安裝 App」按鈕會自動隱藏，改到 系統設定.html 安裝。
 * 另會自動載入 reminders.js（提醒）與 pwa.js（手機 App 安裝）。
 * 右側「注意事項」按鈕：選單裡有提醒事項、＋ 記一筆，以及 注意事項.html 的四個分頁（清單來自 pages.js 的 hub）。
 * 頁面放在 注意事項.html 的分頁（iframe）裡時，不顯示導覽列。
 */
(function () {
  'use strict';
  if (window.__lzNavLoaded) return;
  window.__lzNavLoaded = true;
  var REMIND_SRC = 'reminders.js?v=20270102a';   // 版本號：reminders.js 更新時改這裡，避免手機／瀏覽器沿用舊版快取

  // 放在「注意事項.html」分頁裡（iframe）時：不顯示導覽列，只套用全站字體並載入提醒程式（排進提醒、勾完成要用）
  var IN_FRAME = false;
  try { IN_FRAME = window.self !== window.top; } catch (e) { IN_FRAME = true; }
  /* ===== 全站畫面縮放（預設 80%，像瀏覽器按 Ctrl＋－ 兩次） =====
   * 只改 LZ_ZOOM 這個數字：0.8＝80%、0.9＝90%、1＝100%。列印不受影響。
   * 放在注意事項.html 分頁裡的頁面：外層縮放有帶進來就不再縮；沒帶進來（部分瀏覽器）由下方 fixFrameZoom 自動補上 */
  var LZ_ZOOM = 0.8;
  try { var zz = parseFloat(localStorage.getItem('lz_zoom')); if (zz >= 0.5 && zz <= 1.5) LZ_ZOOM = zz; } catch (e) {}
  if (!IN_FRAME && LZ_ZOOM !== 1) {
    var zs = document.createElement('style');
    zs.id = 'lz-zoom-style';
    zs.textContent = '@media screen{html{zoom:' + LZ_ZOOM + '}}';
    (document.head || document.documentElement).appendChild(zs);
  }
  window.LZ_ZOOM = IN_FRAME ? 1 : LZ_ZOOM;

  /* 放在注意事項.html 分頁（iframe）裡：檢查外層的縮放有沒有真的套到這一頁。
   * 新版 Chrome 會把外層 80% 帶進分頁；部分瀏覽器（較舊版 Chrome／Edge 等）不會，分頁就停在 100%。
   * 做法：比較「這一頁」和「外層」的 devicePixelRatio，算出實際縮放，不足的部分由這一頁自己補上，不會重複縮小。 */
  if (IN_FRAME && LZ_ZOOM !== 1) {
    var fixFrameZoom = function () {
      try {
        var pr = window.parent.devicePixelRatio, sr = window.devicePixelRatio;
        if (!pr || !sr) return;
        var old = document.getElementById('lz-zoom-style');
        var cur = old ? (parseFloat(old.getAttribute('data-z')) || 1) : 1;   // 這一頁自己已補上的縮放
        var got = sr / pr;                                                  // 從外層帶進來的縮放（本頁自己的 zoom 不影響這個值）
        var need = LZ_ZOOM / got;
        if (Math.abs(need - 1) < 0.03) need = 1;
        if (Math.abs(need - cur) < 0.03) return;
        if (!old) { old = document.createElement('style'); old.id = 'lz-zoom-style'; (document.head || document.documentElement).appendChild(old); }
        old.setAttribute('data-z', String(need));
        old.textContent = need === 1 ? '' : '@media screen{html{zoom:' + need + '}}';
      } catch (e) {}   // 不同網域時無法讀外層，維持原狀
    };
    fixFrameZoom();
    window.addEventListener('load', fixFrameZoom);
  }

  if (IN_FRAME) {
    var frameInit = function () {
      var st = document.createElement('style');
      st.textContent = '@media screen{html{font-size:17px}}body{font-family:"Microsoft JhengHei","微軟正黑體","PingFang TC",sans-serif;-webkit-font-smoothing:antialiased}' +
        '[data-lz-pwa-hidden],#lz-memo-fab{display:none!important}';
      document.head.appendChild(st);
      if (!window.LZ_REMIND && !document.querySelector('script[data-lz-remind]')) {
        var rs0 = document.createElement('script');
        rs0.src = REMIND_SRC; rs0.setAttribute('data-lz-remind', '1');
        document.head.appendChild(rs0);
      }
    };
    if (document.head) frameInit(); else document.addEventListener('DOMContentLoaded', frameInit);
    return;
  }

  // 手機 App 安裝（PWA）：每一頁自動載入 pwa.js（安裝按鈕、manifest、sw.js）
  if (!window.LZ_PWA && !document.querySelector('script[data-lz-pwa]')) {
    var pw = document.createElement('script');
    pw.src = 'pwa.js';
    pw.setAttribute('data-lz-pwa', '1');
    document.head.appendChild(pw);
  }

  // 定時自動備份：只有在「交接打包」頁勾選「這台電腦負責定時備份」的電腦才載入 backup.js
  try {
    var bc = JSON.parse(localStorage.getItem('lz_autobackup_cfg') || '{}');
    if (bc && bc.enabled && !window.LZ_BACKUP && !document.querySelector('script[src="backup.js"]')) {
      var bk = document.createElement('script');
      bk.src = 'backup.js';
      document.head.appendChild(bk);
    }
  } catch (e) {}

  // 臨時人員天數：每天第一次打開系統時自動更新到今天（分頁 iframe 裡不重複載入）
  if (window.self === window.top && !(window.LZ_PHONE && window.LZ_PHONE.on) && !window.LZ_TEMP_HOURS && !document.querySelector('script[src="temp-hours-auto.js"]')) {
    var th = document.createElement('script');
    th.src = 'temp-hours-auto.js';
    document.head.appendChild(th);
  }

  // 未通過通行密碼時不顯示導覽列
  try {
    if (typeof STATION_PASSCODE !== 'undefined' &&
        sessionStorage.getItem('care_auth') !== 'true' &&
        localStorage.getItem('care_auth') !== 'true') return;
  } catch (e) {}

  /* ========== 從 pages.js 取得選單與快速切換列資料 ========== */
  var ZONES = [], QUICK = [];
  var SYS_PAGE = '系統設定.html', SYS_FILES = [SYS_PAGE];
  function loadRegistry() {
    var R = window.LZ_REGISTRY;
    if (!R) return;
    var sysSec = R.section && R.section('system');
    if (sysSec) sysSec.tabs.forEach(function (t) {
      t.items.forEach(function (it) { var r = R.resolve(it); if (r && SYS_FILES.indexOf(r.file) < 0) SYS_FILES.push(r.file); });
    });
    ZONES = R.navZones().map(function (z) {
      return { key: z.key, label: z.label, color: z.color, cols: z.cols.map(function (c) {
        return { title: c.title, items: c.items.map(function (i) { return [i.file, i.short, z.key]; }) };
      }) };
    });
    QUICK = R.quickGroups().map(function (g) {
      return { key: g.key, label: g.label, zones: g.sections, color: g.color,
               items: g.items.map(function (i) { return [i.file, i.short, i.section]; }) };
    });
  }
  function colorOf(k) {
    var R = window.LZ_REGISTRY;
    return (R && R.colors && R.colors[k]) || { main: '#2c5e4f', dark: '#2c5e4f', bg: '#f1f5f9', border: '#cbd5e1' };
  }

  function start() { loadRegistry(); main(); }
  if (window.LZ_REGISTRY && window.LZ_REGISTRY.navZones) start();
  else {
    var ps = document.createElement('script');
    ps.src = 'pages.js';
    ps.onload = start;
    ps.onerror = function () { console.warn('找不到 pages.js，導覽列只顯示基本按鈕'); start(); };
    document.head.appendChild(ps);
  }

  function main() {
  /* ========== 工具 ========== */
  function store(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }

  function currentFile() {
    var p = location.pathname.split('/').pop() || 'index.html';
    try { p = decodeURIComponent(p); } catch (e) {}
    return p;
  }
  var CUR = currentFile();
  var IS_HOME = (CUR === 'index.html' || CUR === '');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ========== 判斷目前頁面所屬分區與快速切換組別 ========== */
  var lastZone = load('lz_nav_zone');

  function zonesOf(file) {
    return ZONES.filter(function (z) {
      return z.cols.some(function (c) { return c.items.some(function (i) { return i[0] === file; }); });
    }).map(function (z) { return z.key; });
  }
  function groupOf(file) {
    for (var i = 0; i < QUICK.length; i++) {
      if (QUICK[i].items.some(function (it) { return it[0] === file; })) return QUICK[i];
    }
    return null;
  }

  var pageGroup = groupOf(CUR);
  var activeZone = null;
  (function () {
    var zs = zonesOf(CUR);
    if (!zs.length) return;
    if (lastZone && zs.indexOf(lastZone) >= 0) activeZone = lastZone;
    else if (pageGroup) {
      for (var i = 0; i < zs.length; i++) {
        if (pageGroup.zones.indexOf(zs[i]) >= 0) { activeZone = zs[i]; break; }
      }
    }
    if (!activeZone) activeZone = zs[0];
  })();

  var viewGroup = pageGroup;
  if (!viewGroup && !IS_HOME) {
    var lg = load('lz_nav_group');
    for (var q = 0; q < QUICK.length; q++) if (QUICK[q].key === lg) viewGroup = QUICK[q];
  }
  if (pageGroup) store('lz_nav_group', pageGroup.key);

  /* ========== 全站字體（只要改這裡，所有頁面與導覽列一起變） ========== */
  var LZ_BASE_FONT = 17;   // 全站基準字級（px）：原本瀏覽器預設 16；覺得太小改 18，太大改 16
  var LZ_FONT = '"Microsoft JhengHei","微軟正黑體","PingFang TC",sans-serif';

  /* ========== 樣式 ========== */
  var CSS = [
    '@media screen{html{font-size:' + LZ_BASE_FONT + 'px}}',
    'body{font-family:' + LZ_FONT + ';-webkit-font-smoothing:antialiased}',
    'html{scroll-padding-top:calc(var(--lz-nav-h,90px) + 12px)}',
    '#lz-nav,#lz-nav *{box-sizing:border-box;font-family:' + LZ_FONT + '}',
    '#lz-nav{position:sticky;top:0;z-index:800;background:rgba(231,236,241,.95);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-bottom:1px solid #cfd8e1;box-shadow:0 6px 18px rgba(35,48,61,.07)}',
    '#lz-nav .lz-top{color:#23303d;padding:10px 24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}',
    '#lz-nav .lz-brand{display:inline-flex;align-items:baseline;gap:10px;color:#2f4d69;text-decoration:none}',
    '#lz-nav .lz-brand-name{font-family:"Noto Serif TC","Songti TC","PMingLiU",serif;font-weight:700;font-size:1.08rem;letter-spacing:.12em}',
    '#lz-nav .lz-brand-sub{font-size:.72rem;letter-spacing:.2em;color:#7c8a98}',
    '#lz-nav .lz-menu{display:flex;gap:4px;flex-wrap:wrap;align-items:center}',
    '#lz-nav .lz-item{position:relative}',
    '#lz-nav .lz-btn{color:#4a5866;text-decoration:none;padding:6px 14px;border-radius:999px;font-size:.9rem;font-weight:500;letter-spacing:.04em;background:transparent;border:1px solid transparent;cursor:pointer;display:inline-block;line-height:1.4;transition:background .15s,color .15s,border-color .15s}',
    '#lz-nav .lz-btn:hover,#lz-nav .lz-item.open>.lz-btn{background:#d9e1e8;color:#23303d}',
    '#lz-nav .lz-btn.active{background:#3b5f80;color:#f5ecd9}',
    '#lz-nav .lz-caret{font-size:.7em;margin-left:5px;opacity:.6}',
    '#lz-nav #lz-remind-btn{background:#3b5f80;border-color:#3b5f80;color:#fff;animation:none!important}',
    '#lz-nav #lz-remind-btn:hover,#lz-nav #lz-note-item.open>#lz-remind-btn{background:#2f4d69;border-color:#2f4d69;color:#fff}',
    '#lz-nav #lz-remind-btn.cur-page{box-shadow:0 0 0 2px #f5ecd9 inset}',
    '#lz-nav #lz-memo-btn{display:none!important}',
    '#lz-nav .lz-dd a.lz-act{font-weight:700}',
    '#lz-nav .lz-dd a .lz-n{margin-left:auto;font-size:.76rem;font-weight:700;padding:0 7px;border-radius:999px;background:#e4f06e;color:#23303d}',
    '#lz-nav .lz-dd a .lz-n.urgent{background:#b0646e;color:#fff}',
    '#lz-nav #lz-sys-btn{border-color:#c6d1dc}',
    '#lz-nav #lz-sys-btn.active{border-color:#3b5f80}',
    '[data-lz-pwa-hidden]{display:none!important}',
    '#lz-nav #lz-remind-btn .lz-badge{display:inline-block;min-width:20px;padding:0 6px;margin-left:6px;border-radius:999px;background:#fff;color:#2f4d69;font-size:.78rem;font-weight:700;line-height:1.5;text-align:center}',
    '#lz-nav #lz-remind-btn.has-urgent .lz-badge{background:#e4f06e;color:#23303d}',
    '#lz-nav .lz-dd{display:none;position:absolute;top:calc(100% + 6px);left:0;background:#f2f5f8;border-radius:14px;box-shadow:0 14px 34px rgba(35,48,61,.16);border:1px solid #cfd8e1;padding:8px;z-index:810;align-items:flex-start}',
    '#lz-nav .lz-dd::before{content:"";position:absolute;left:0;right:0;top:-8px;height:8px}',
    '#lz-nav .lz-item.open>.lz-dd{display:flex}',
    '@media (hover:hover){#lz-nav .lz-item:hover>.lz-dd{display:flex}}',
    '#lz-nav .lz-item.right>.lz-dd{left:auto;right:0}',
    '#lz-nav .lz-col{min-width:210px;padding:2px 4px}',
    '#lz-nav .lz-col+.lz-col{border-left:1px solid #dde4eb}',
    '#lz-nav .lz-title{font-size:.74rem;color:#7c8a98;padding:6px 12px 6px 12px;font-weight:500;letter-spacing:.12em}',
    '#lz-nav .lz-dd a{display:flex;align-items:center;gap:9px;padding:7px 12px;color:#23303d;text-decoration:none;font-size:.9rem;border-radius:8px;white-space:nowrap}',
    '#lz-nav .lz-dd a::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--dot,#cbd5e1);flex:none}',
    '#lz-nav .lz-dd a:hover{background:#e3e9ef}',
    '#lz-nav .lz-dd a.cur{font-weight:700;background:#dbe3ea;color:#2f4d69}',
    '#lz-nav .lz-quick{background:#e1e7ed;border-top:1px solid #cfd8e1;padding:8px 24px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '#lz-nav .lz-sel{width:auto;flex:none;border:1px solid #c6d1dc;border-radius:999px;background:#f2f5f8;color:#23303d;font-weight:500;font-size:.85rem;padding:4px 12px;cursor:pointer;max-width:100%;margin-right:4px}',
    '#lz-nav .lz-pill{display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-size:.84rem;font-weight:500;padding:4px 12px;border-radius:999px;border:1px solid #cfd8e1;background:#f2f5f8;color:#4a5866;transition:border-color .15s,color .15s,background .15s}',
    '#lz-nav .lz-pill::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--pc-main,#cbd5e1)}',
    '#lz-nav .lz-pill:hover{border-color:var(--pc-main,#3b5f80);color:#23303d}',
    '#lz-nav .lz-pill.cur{background:var(--pc-main,#3b5f80);border-color:var(--pc-main,#3b5f80);color:#fff}',
    '#lz-nav .lz-pill.cur::before{background:#f5ecd9}',
    '@media (max-width:760px){',
    '#lz-nav .lz-top,#lz-nav .lz-quick{padding-left:12px;padding-right:12px}',
    '#lz-nav .lz-brand-sub{display:none}',
    '#lz-nav .lz-item{position:static}',
    '#lz-nav .lz-dd{position:fixed;left:8px;right:8px;top:auto;flex-direction:column;max-height:70vh;overflow:auto}',
    '#lz-nav .lz-col+.lz-col{border-left:none;border-top:1px solid #dde4eb}',
    '#lz-nav .lz-dd a{white-space:normal}',
    '}',
    '@media print{#lz-nav{display:none!important}}'
  ].join('\n');

  /* ========== 建立畫面 ========== */
  function build() {
    if (!document.body || document.body.getAttribute('data-lz-nav') === 'off') return;
    if (document.getElementById('lz-nav')) return;

    var style = el('style');
    style.id = 'lz-nav-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var root = el('div');
    root.id = 'lz-nav';

    // ---- 第一列 ----
    var top = el('div', 'lz-top');
    var brand = el('a', 'lz-brand');
    brand.appendChild(el('span', 'lz-brand-name', '老庄社區照顧關懷據點'));
    brand.appendChild(el('span', 'lz-brand-sub', '雲端系統'));
    brand.href = 'index.html';
    top.appendChild(brand);

    var menu = el('div', 'lz-menu');
    var home = el('div', 'lz-item');
    var homeBtn = el('a', 'lz-btn' + (IS_HOME ? ' active' : ''), '系統首頁');
    homeBtn.href = 'index.html';
    home.appendChild(homeBtn);
    menu.appendChild(home);

    ZONES.forEach(function (z, idx) {
      var item = el('div', 'lz-item' + (idx >= ZONES.length - 2 ? ' right' : ''));
      var btn = el('button', 'lz-btn' + (z.key === activeZone ? ' active' : ''), z.label);
      btn.appendChild(el('span', 'lz-caret', '▾'));
      btn.type = 'button';
      item.appendChild(btn);
      var dd = el('div', 'lz-dd');
      z.cols.forEach(function (c) {
        var col = el('div', 'lz-col');
        if (c.title) col.appendChild(el('div', 'lz-title', c.title));
        c.items.forEach(function (it) {
          var a = el('a', it[0] === CUR ? 'cur' : '', it[1]);
          a.href = it[0];
          a.style.setProperty('--dot', colorOf(it[2] || z.key).main);
          a.addEventListener('click', function () { store('lz_nav_zone', z.key); });
          col.appendChild(a);
        });
        dd.appendChild(col);
      });
      item.appendChild(dd);
      // 桌機：滑過展開選單，直接點分類名稱＝跳到該分類第一頁
      // 手機／觸控：點一下展開選單（不能滑過，所以不直接跳頁）
      var firstPage = '';
      z.cols.some(function (c) { return c.items.some(function (it) { if (it[0]) { firstPage = it[0]; return true; } return false; }); });
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var canHoverNow = window.matchMedia && window.matchMedia('(hover:hover)').matches;
        if (canHoverNow && firstPage) { store('lz_nav_zone', z.key); location.href = firstPage; return; }
        var was = item.classList.contains('open');
        closeAll();
        if (!was) item.classList.add('open');
      });
      menu.appendChild(item);
    });
    // 「注意事項」：把「提醒」「＋ 備忘」與四個注意事項頁整合成一個按鈕
    //   桌機：滑過展開選單，直接按按鈕＝打開提醒事項；手機：按一下展開選單
    //   #lz-memo-btn 保留但隱藏（reminders.js 用它判斷不要顯示右下角浮動按鈕、放閃爍的必辦按鈕）
    var mBtn = el('button', 'lz-btn');
    mBtn.type = 'button';
    mBtn.id = 'lz-memo-btn';
    mBtn.appendChild(el('span', 'lz-badge'));
    var openMemo = function () {
      if (window.LZ_REMIND && window.LZ_REMIND.openMemo) window.LZ_REMIND.openMemo();
      else location.href = '注意事項.html#memo';
    };
    var openRemind = function () {
      if (window.LZ_REMIND) window.LZ_REMIND.open();
      else alert('提醒功能尚未載入。\n請確認 reminders.js 與本頁放在同一個資料夾，並按 Ctrl+F5 重新整理。');
    };
    var HUB_FILE = (window.LZ_REGISTRY && window.LZ_REGISTRY.hub && window.LZ_REGISTRY.hub.file) || '注意事項.html';
    var hubTabs = (window.LZ_REGISTRY && window.LZ_REGISTRY.hubTabs) ? window.LZ_REGISTRY.hubTabs() : [];
    var onHubPage = CUR === HUB_FILE || hubTabs.some(function (t) { return t.file === CUR; });

    var rItem = el('div', 'lz-item right');
    rItem.id = 'lz-note-item';
    var rBtn = el('button', 'lz-btn' + (onHubPage ? ' cur-page' : ''));
    rBtn.type = 'button';
    rBtn.id = 'lz-remind-btn';
    rBtn.title = '點一下查看所有提醒事項（不閃爍）';
    rBtn.setAttribute('data-lz-owned', '1');
    rBtn.appendChild(document.createTextNode('提醒'));
    var rBadge = el('span', 'lz-badge');
    rBadge.style.display = 'none';
    rBadge.title = '目前的提醒數';
    rBtn.appendChild(rBadge);
    rItem.appendChild(rBtn);

    var nDd = el('div', 'lz-dd');
    var c1 = el('div', 'lz-col');
    c1.appendChild(el('div', 'lz-title', '提醒與備忘錄'));
    var aRem = el('a', 'lz-act', '查看所有提醒');
    aRem.href = '#'; aRem.id = 'lz-dd-remind';
    var aRemN = el('span', 'lz-n'); aRemN.style.display = 'none'; aRem.appendChild(aRemN);
    aRem.style.setProperty('--dot', '#3b5f80');
    aRem.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closeAll(); openRemind(); });
    var aMemo = el('a', 'lz-act', '＋ 記一筆（提醒／工作／靈感）');
    aMemo.href = '#';
    aMemo.title = '備忘、工作清單或靈感，手機也能記';
    aMemo.style.setProperty('--dot', '#a7804f');
    aMemo.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closeAll(); openMemo(); });
    c1.appendChild(aRem); c1.appendChild(aMemo);
    nDd.appendChild(c1);
    var c2 = el('div', 'lz-col');
    c2.appendChild(el('div', 'lz-title', '工作檢核與注意事項'));
    hubTabs.forEach(function (t) {
      var a = el('a', t.file === CUR ? 'cur' : '', t.name);
      a.href = t.url;
      a.style.setProperty('--dot', colorOf('admin').main);
      a.addEventListener('click', function () { closeAll(); });
      c2.appendChild(a);
    });
    if (!hubTabs.length) { var a0 = el('a', '', '注意事項'); a0.href = HUB_FILE; c2.appendChild(a0); }
    nDd.appendChild(c2);
    rItem.appendChild(nDd);

    var canHover = window.matchMedia && window.matchMedia('(hover:hover)').matches;
    rBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (canHover) { closeAll(); openRemind(); return; }   // 桌機：選單已經用滑過的方式顯示，按下＝看提醒
      var was = rItem.classList.contains('open');
      closeAll();
      if (!was) rItem.classList.add('open');
    });
    // 提醒數同步顯示在選單的「提醒事項」旁
    if (window.MutationObserver) new MutationObserver(function () {
      aRemN.textContent = rBadge.textContent;
      aRemN.style.display = rBadge.style.display === 'none' ? 'none' : '';
      aRemN.className = 'lz-n' + (rBtn.classList.contains('has-urgent') ? ' urgent' : '');
    }).observe(rBtn, { attributes: true, childList: true, subtree: true, characterData: true });

    // 「系統設定」：放在原本「安裝 App」的位置（安裝 App、打包下載、資料庫備份都在系統設定.html）
    var sItem = el('div', 'lz-item');
    var sBtn = el('a', 'lz-btn' + (SYS_FILES.indexOf(CUR) >= 0 ? ' active' : ''), '系統設定');
    sBtn.id = 'lz-sys-btn';
    sBtn.href = SYS_PAGE;
    sBtn.title = '安裝 App、打包下載與資料庫備份';
    sBtn.setAttribute('data-lz-owned', '1');
    sItem.appendChild(sBtn);
    menu.appendChild(sItem);

    // 隱藏的 #lz-memo-btn 放在「注意事項」前面：必辦的閃爍按鈕會出現在它的位置（注意事項左邊）
    var mWrap = el('div', 'lz-item');
    mWrap.style.display = 'inline-flex';
    mWrap.appendChild(mBtn);
    menu.appendChild(mWrap);
    menu.appendChild(rItem);
    // 文字模式等按鈕之後才加入時，維持「注意事項」在最右邊
    var keepNoteLast = function () {
      if (menu.lastChild !== rItem) menu.appendChild(rItem);
      if (rItem.previousSibling !== mWrap) menu.insertBefore(mWrap, rItem);
    };
    if (window.MutationObserver) new MutationObserver(keepNoteLast).observe(menu, { childList: true });
    top.appendChild(menu);
    root.appendChild(top);

    // ---- 第二列：快速切換 ----
    if (viewGroup) {
      var quick = el('div', 'lz-quick');
      var sel = el('select', 'lz-sel');
      sel.title = '切換到其他分區的第 1 個分頁';
      QUICK.forEach(function (g) {
        var o = el('option', '', g.label + '快速切換');
        o.value = g.key;
        var oc = colorOf(g.zones && g.zones[0]);
        o.style.color = oc.dark;
        if (g.key === viewGroup.key) o.selected = true;
        sel.appendChild(o);
      });
      quick.appendChild(sel);
      var pills = el('span');
      pills.style.display = 'contents';
      quick.appendChild(pills);

      var paintBar = function (g) {
        var gc = colorOf(g.zones && g.zones[0]);
        quick.style.background = gc.quick || '#e1e7ed';
        sel.style.borderColor = gc.border || '#c6d1dc';
        sel.style.color = gc.dark;
      };
      var renderPills = function (g) {
        paintBar(g);
        pills.textContent = '';
        g.items.forEach(function (it) {
          var a = el('a', 'lz-pill' + (it[0] === CUR ? ' cur' : ''), it[1]);
          a.href = it[0];
          var pc = colorOf(it[2]);
          a.style.setProperty('--pc-main', pc.main);
          a.style.setProperty('--pc-dark', pc.dark);
          a.style.setProperty('--pc-bg', pc.bg);
          a.addEventListener('click', function () {
            store('lz_nav_group', g.key);
            if (g.zones.indexOf(lastZone) < 0) store('lz_nav_zone', g.zones[0]);
          });
          pills.appendChild(a);
        });
      };
      renderPills(viewGroup);
      sel.addEventListener('change', function () {
        for (var i = 0; i < QUICK.length; i++) {
          if (QUICK[i].key === sel.value) {
            var g = QUICK[i];
            store('lz_nav_group', g.key);
            if (g.zones && g.zones.length) store('lz_nav_zone', g.zones[0]);
            var first = g.items && g.items[0] && g.items[0][0];
            if (first && first !== CUR) {
              location.href = first;
              return;
            }
            viewGroup = g;
            renderPills(g);
            return;
          }
        }
      });
      window.addEventListener('pageshow', function () {
        if (viewGroup && sel.value !== viewGroup.key) {
          sel.value = viewGroup.key;
          renderPills(viewGroup);
        }
      });
      root.appendChild(quick);
    }

    document.body.insertBefore(root, document.body.firstChild);

    function closeAll() {
      var opened = root.querySelectorAll('.lz-item.open');
      for (var i = 0; i < opened.length; i++) opened[i].classList.remove('open');
    }
    document.addEventListener('click', closeAll);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

    // 把導覽列實際高度存成 CSS 變數，供各頁的 sticky 元素避開（--lz-nav-h）
    var setH = function () {
      document.documentElement.style.setProperty('--lz-nav-h', root.offsetHeight + 'px');
    };
    setH();
    window.addEventListener('resize', setH);
    if (window.ResizeObserver) new ResizeObserver(setH).observe(root);
    window.dispatchEvent(new Event('lz-nav-ready'));

    // 對照視窗（子母畫面）：導覽列「對照」按鈕，功能都在 compare-window.js
    if (!window.LZ_COMPARE && !document.querySelector('script[data-lz-compare]')) {
      var cw = document.createElement('script');
      cw.src = 'compare-window.js?v=20261229a';
      cw.setAttribute('data-lz-compare', '1');
      document.head.appendChild(cw);
    }

    // 載入共用提醒中心（未指派講師、定期提醒、每月固定工作未完成等）
    if (!window.LZ_REMIND && !document.querySelector('script[data-lz-remind]')) {
      var rs = document.createElement('script');
      rs.src = REMIND_SRC;
      rs.setAttribute('data-lz-remind', '1');
      document.head.appendChild(rs);
    }

    // 「文字模式」已停用：表格改成 Word 表格樣式，可以直接選取複製（text-mode.js 不再載入）

    hidePwaInstall();
    if (window.MutationObserver) {
      var pwaTimer = null;
      new MutationObserver(function () {
        if (pwaTimer) return;
        pwaTimer = setTimeout(function () { pwaTimer = null; hidePwaInstall(); }, 50);
      }).observe(document.body, { childList: true, subtree: true });
    }

    hideOldBars();
    setTimeout(hideOldBars, 600);
    setTimeout(hideOldBars, 2000);
  }

  /* ========== 隱藏 pwa.js 自動加的「安裝 App」按鈕（改到 系統設定.html 安裝） ========== */
  // 只隱藏不刪除：系統設定.html 的安裝按鈕會借用它（標記 data-lz-pwa-hidden）
  function hidePwaInstall() {
    var list = document.querySelectorAll('button,a,[role="button"]');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.hasAttribute('data-lz-pwa-hidden') || b.hasAttribute('data-lz-owned')) continue;
      if (b.closest('[data-lz-keep-install]')) continue;
      var t = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length <= 20 && /安裝\s*App/i.test(t)) b.setAttribute('data-lz-pwa-hidden', '1');
    }
  }

  /* ========== 隱藏各頁原本自帶的舊導覽列與舊快速切換列 ========== */
  function hideOldBars() {
    var root = document.getElementById('lz-nav');
    if (!root) return;

    // 舊導覽列
    var olds = document.querySelectorAll('nav.topbar');
    for (var i = 0; i < olds.length; i++) {
      if (!root.contains(olds[i])) { olds[i].style.display = 'none'; olds[i].setAttribute('data-lz-hidden', '1'); }
    }

    // 舊快速切換列：文字含「快速切換」，且整列只由連結（.html）組成，沒有按鈕或輸入欄位
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var hits = [];
    while (walker.nextNode()) {
      var n = walker.currentNode;
      if (/快速切換[：:]\s*$/.test(n.nodeValue) && n.parentElement && !root.contains(n.parentElement)) hits.push(n);
    }
    hits.forEach(function (n) {
      var e = n.parentElement;
      if (!e || e.closest('[data-lz-hidden]')) return;
      while (e.parentElement && e.parentElement !== document.body &&
             e.parentElement.textContent.length < 500) {
        e = e.parentElement;
      }
      if (e === document.body || e === document.documentElement) return;
      if (e.querySelector('button,input,select,textarea,table,canvas')) return;
      if (e.querySelectorAll('a[href$=".html"]').length < 3) return;
      e.style.display = 'none';
      e.setAttribute('data-lz-hidden', '1');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  }
})();
