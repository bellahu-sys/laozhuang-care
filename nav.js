/*
 * 老庄社區照顧關懷據點 雲端系統：共用置頂導覽列 + 快速切換列
 * ---------------------------------------------------------
 * ★ 所有標籤、順序、頁面清單皆來自 menu-data.js（window.LZ_MENU）
 *   本檔只負責「渲染」，不再自己存標籤。
 * ---------------------------------------------------------
 * 用法：在每一頁的 </head> 前加入
 *   <script src="config.js"></script>
 *   <script src="menu-data.js"></script>
 *   <script src="nav.js" defer></script>
 * 若某頁不想顯示導覽列，可在 <body> 加上 data-lz-nav="off"。
 */
(function () {
  'use strict';
  if (window.__lzNavLoaded) return;
  window.__lzNavLoaded = true;

  try {
    if (typeof STATION_PASSCODE !== 'undefined' &&
        sessionStorage.getItem('care_auth') !== 'true' &&
        localStorage.getItem('care_auth') !== 'true') return;
  } catch (e) {}

  if (!window.LZ_MENU) {
    console.warn('[nav.js] 找不到 window.LZ_MENU，請確認 menu-data.js 已先載入。');
    return;
  }

  var MENU = window.LZ_MENU;
  var ZONE_ORDER = ['personnel', 'admin', 'course', 'print', 'reimburse'];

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

  /* ---------- 建立各區塊的「頁面 → 名稱」對照 ---------- */
  function allPagesOfZone(zoneKey) {
    var z = MENU[zoneKey];
    var map = {};
    (z.tabs || []).forEach(function (t) {
      (t.cards || []).forEach(function (c) {
        if (!map[c.href]) map[c.href] = c.name;
      });
    });
    return map;
  }

  // 找出目前頁面屬於哪個區塊（可多個）
  function zonesOf(file) {
    return ZONE_ORDER.filter(function (k) {
      return allPagesOfZone(k)[file] !== undefined;
    });
  }

  /* ---------- 快速切換列的分組定義 ---------- */
  // 人事／行政／課程／報表 為單組；核銷則依 quickGroups 拆成三組
  function buildQuickGroups() {
    var groups = [];
    ['personnel', 'admin', 'course', 'print'].forEach(function (k) {
      var z = MENU[k];
      var hrefs = z.quickInclude || [];
      var items = [];
      hrefs.forEach(function (h) {
        var name = allPagesOfZone(k)[h];
        if (name) items.push([h, name]);
      });
      groups.push({ key: k, label: z.label + '快速切換', zones: [k], items: items });
    });

    // 核銷：依 quickGroups 拆組
    var rz = MENU.reimburse;
    if (rz && rz.quickGroups) {
      rz.quickGroups.forEach(function (qg) {
        var tabKeys = qg.tabs || [qg.tab];
        var items = [];
        tabKeys.forEach(function (tk) {
          var t = (rz.tabs || []).filter(function (x) { return x.key === tk; })[0];
          if (t) t.cards.forEach(function (c) {
            // 同檔名只保留一次
            if (!items.some(function (it) { return it[0] === c.href; })) {
              items.push([c.href, c.name]);
            }
          });
        });
        groups.push({
          key: qg.key,
          label: qg.label + '快速切換',
          zones: ['reimburse'],
          items: items
        });
      });
    }
    return groups;
  }
  var QUICK_GROUPS = buildQuickGroups();

  /* ---------- 計算導覽列主選單的 active 區塊 ---------- */
  var lastZone = load('lz_nav_zone');
  var activeZone = null;
  (function () {
    var zs = zonesOf(CUR);
    if (!zs.length) return;
    if (lastZone && zs.indexOf(lastZone) >= 0) activeZone = lastZone;
    else activeZone = zs[0];
  })();

  /* ---------- 計算快速切換列的所屬組別 ----------