/*
 * 老庄社區照顧關懷據點 雲端系統：共用置頂導覽列 + 快速切換列
 * 用法：在每一頁的 </head> 前加入  <script src="nav.js" defer></script>
 * 之後要增減頁面，只需修改本檔的 ZONES（下拉選單）與 QUICK（快速切換列）。
 * 若某一頁不想顯示，可在 <body> 加上 data-lz-nav="off"。
 */
(function () {
  'use strict';
  if (window.__lzNavLoaded) return;
  window.__lzNavLoaded = true;

  // 未通過通行密碼時不顯示導覽列
  try {
    if (typeof STATION_PASSCODE !== 'undefined' &&
        sessionStorage.getItem('care_auth') !== 'true' &&
        localStorage.getItem('care_auth') !== 'true') return;
  } catch (e) {}

  /* ========== 一、上方下拉選單（分區） ========== */
  var ZONES = [
    { key: 'personnel', label: '人事資料', cols: [
      { title: '人事資料管理', items: [
        ['個案資料管理.html', '個案資料管理'],
        ['個案清單.html', '個案名冊查詢與服務狀況'],
        ['講師資料.html', '講師資料管理'],
        ['臨時人員資料.html', '臨時人員資料管理'],
        ['志工資料管理.html', '志工資料管理']
      ] },
      { title: '人事記錄', items: [
        ['電話問安管理.html', '電話問安記錄'],
        ['延緩前測管理.html', '延緩課程前測記錄'],
        ['聯絡電話.html', '聯絡電話']
      ] }
    ] },
    { key: 'admin', label: '行政類與每日記錄', cols: [
      { title: '', items: [
        ['每日工作檢核表.html', '每日工作檢核表'],
        ['零用金管理中心.html', '零用金清點記錄'],
        ['每日菜單管理.html', '每日菜單管理'],
        ['公文編號記錄.html', '公文編號記錄'],
        ['資料庫臨時記錄.html', '資料庫臨時記錄']
      ] }
    ] },
    { key: 'course', label: '課程安排', cols: [
      { title: '', items: [
        ['年度課程安排行事曆.html', '年度排課行事曆'],
        ['課程活動表.html', '課程活動表'],
        ['講師鐘點費記錄.html', '講師鐘點費計算'],
        ['個人所得稅.html', '個人所得稅'],
        ['月報表套印中心.html', '前往簽到表套印']
      ] }
    ] },
    { key: 'print', label: '報表套印', cols: [
      { title: '核心套印工具', items: [
        ['報表套印設定.html', '報表套印設定（Word / Excel）'],
        ['月報表套印中心.html', '簽到表套印（01～05 表單）']
      ] },
      { title: '人事與名冊報表', items: [
        ['個案基本資料表套印.html', '個案基本資料表套印'],
        ['健康管理表套印.html', '長輩健康管理表套印'],
        ['常來名冊報表.html', '常來個案名冊與報表'],
        ['電話問安管理.html', '電話問安政府範本匯出']
      ] }
    ] },
    { key: 'reimburse', label: '核銷管理', cols: [
      { title: '關懷核銷', items: [
        ['關懷核銷食材費.html', '關懷核銷食材費'],
        ['每月業務費記錄.html', '每月業務費'],
        ['專職人員薪資記錄.html', '專職人員薪資記錄'],
        ['臨時人員時數記錄.html', '臨時人員時數記錄'],
        ['關懷每季核銷統計.html', '關懷核銷統計'],
        ['關懷核銷檢核表.html', '關懷核銷檢核表']
      ] },
      { title: '長照與延緩核銷（同一計畫）', items: [
        ['長照與延緩核銷統計.html', '長照與延緩經費收支'],
        ['長照期程表.html', '長照期程表'],
        ['長照核銷食材費.html', '長照核銷食材費'],
        ['講師鐘點費核銷.html', '講師鐘點費核銷'],
        ['長照講師核銷記錄.html', '長照核銷統計'],
        ['長照核銷檢核表.html', '長照核銷檢核表'],
        ['延緩核銷材料費.html', '延緩核銷材料費'],
        ['延緩核銷統計.html', '延緩核銷統計'],
        ['延緩核銷檢核表.html', '延緩核銷檢核表']
      ] },
      { title: '其他計畫核銷', items: [
        ['多元核銷記錄.html', '多元核銷記錄表單'],
        ['多元核銷檢核表.html', '多元核銷檢核表'],
        ['伯公核銷記錄.html', '伯公核銷記錄表單'],
        ['伯公核銷檢核表.html', '伯公核銷檢核表']
      ] }
    ] }
  ];

  /* ========== 二、第二列：快速切換（每組一個，可在列內切換組別） ========== */
  var QUICK = [
    { key: 'personnel', label: '人事資料', zones: ['personnel'], items: [
      ['個案資料管理.html', '個案資料管理'],
      ['個案清單.html', '個案名冊查詢'],
      ['講師資料.html', '講師資料'],
      ['臨時人員資料.html', '臨時人員資料'],
      ['志工資料管理.html', '志工資料'],
      ['電話問安管理.html', '電話問安記錄'],
      ['延緩前測管理.html', '延緩課程前測'],
      ['聯絡電話.html', '聯絡電話']
    ] },
    { key: 'admin', label: '行政類與每日記錄', zones: ['admin'], items: [
      ['每日工作檢核表.html', '每日工作檢核表'],
      ['零用金管理中心.html', '零用金清點記錄'],
      ['每日菜單管理.html', '每日菜單管理'],
      ['公文編號記錄.html', '公文編號記錄'],
      ['資料庫臨時記錄.html', '資料庫臨時記錄']
    ] },
    { key: 'course', label: '課程安排與報表套印', zones: ['course', 'print'], items: [
      ['年度課程安排行事曆.html', '年度排課行事曆'],
      ['課程活動表.html', '課程活動表'],
      ['講師鐘點費記錄.html', '講師鐘點費計算'],
      ['個人所得稅.html', '個人所得稅'],
      ['個案基本資料表套印.html', '個案基本資料表套印'],
      ['健康管理表套印.html', '長輩健康管理表套印'],
      ['月報表套印中心.html', '簽到表套印'],
      ['常來名冊報表.html', '常來個案名冊與報表'],
      ['報表套印設定.html', '報表套印設定']
    ] },
    { key: 'care', label: '關懷核銷', zones: ['reimburse'], items: [
      ['關懷核銷食材費.html', '關懷核銷食材費'],
      ['每月業務費記錄.html', '1. 每月業務費記錄'],
      ['專職人員薪資記錄.html', '2. 專職人員薪資記錄'],
      ['臨時人員時數記錄.html', '3. 臨時人員時數記錄'],
      ['關懷每季核銷統計.html', '4. 關懷每季核銷統計'],
      ['關懷核銷檢核表.html', '關懷核銷檢核表']
    ] },
    { key: 'ltc', label: '長照與延緩核銷', zones: ['reimburse'], items: [
      ['長照與延緩核銷統計.html', '長照與延緩經費收支'],
      ['長照期程表.html', '長照期程表'],
      ['長照核銷食材費.html', '長照核銷食材費'],
      ['講師鐘點費核銷.html', '講師鐘點費核銷'],
      ['長照講師核銷記錄.html', '長照核銷統計'],
      ['長照核銷檢核表.html', '長照核銷檢核表'],
      ['延緩核銷材料費.html', '延緩核銷材料費'],
      ['延緩核銷統計.html', '延緩核銷統計'],
      ['延緩核銷檢核表.html', '延緩核銷檢核表']
    ] },
    { key: 'other', label: '多元與伯公核銷', zones: ['reimburse'], items: [
      ['多元核銷記錄.html', '多元核銷記錄'],
      ['多元核銷檢核表.html', '多元核銷檢核表'],
      ['伯公核銷記錄.html', '伯公核銷記錄'],
      ['伯公核銷檢核表.html', '伯公核銷檢核表']
    ] }
  ];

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

  /* ========== 樣式 ========== */
  var CSS = [
    'html{scroll-padding-top:calc(var(--lz-nav-h,90px) + 12px)}',
    '#lz-nav,#lz-nav *{box-sizing:border-box;font-family:"Microsoft JhengHei",sans-serif}',
    '#lz-nav{position:sticky;top:0;z-index:800;box-shadow:0 2px 6px rgba(0,0,0,.15)}',
    '#lz-nav .lz-top{background:#2c5e4f;color:#fff;padding:8px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}',
    '#lz-nav .lz-brand{font-weight:bold;font-size:1.1rem;color:#fff;text-decoration:none}',
    '#lz-nav .lz-menu{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
    '#lz-nav .lz-item{position:relative}',
    '#lz-nav .lz-btn{color:#fff;text-decoration:none;padding:6px 13px;border-radius:5px;font-size:.93rem;background:rgba(255,255,255,.12);border:none;cursor:pointer;font-weight:bold;display:inline-block;line-height:1.4}',
    '#lz-nav .lz-btn:hover,#lz-nav .lz-item.open>.lz-btn,#lz-nav .lz-btn.active{background:rgba(255,255,255,.28)}',
    '#lz-nav #lz-remind-btn .lz-badge{display:inline-block;min-width:20px;padding:0 6px;margin-left:6px;border-radius:999px;background:#f59e0b;color:#1e293b;font-size:.8rem;line-height:1.5;text-align:center}',
    '#lz-nav #lz-remind-btn.has-urgent .lz-badge{background:#dc2626;color:#fff}',
    '#lz-nav .lz-dd{display:none;position:absolute;top:100%;left:0;background:#fff;border-radius:6px;box-shadow:0 8px 20px rgba(0,0,0,.2);border:1px solid #cbd5e1;padding:6px 0;z-index:810;align-items:flex-start}',
    '#lz-nav .lz-item.open>.lz-dd{display:flex}',
    '@media (hover:hover){#lz-nav .lz-item:hover>.lz-dd{display:flex}}',
    '#lz-nav .lz-item.right>.lz-dd{left:auto;right:0}',
    '#lz-nav .lz-col{min-width:210px;padding:0 0 2px 0}',
    '#lz-nav .lz-col+.lz-col{border-left:1px solid #e2e8f0}',
    '#lz-nav .lz-title{font-size:.78rem;color:#64748b;padding:5px 15px 3px 15px;font-weight:bold;background:#f8fafc}',
    '#lz-nav .lz-dd a{display:block;padding:8px 15px;color:#1e293b;text-decoration:none;font-size:.92rem;border-bottom:1px solid #f1f5f9;white-space:nowrap}',
    '#lz-nav .lz-dd a:hover{background:#f0fdfa;color:#2c5e4f;font-weight:bold}',
    '#lz-nav .lz-dd a.cur{color:#2c5e4f;font-weight:bold;background:#ecfdf5}',
    '#lz-nav .lz-quick{background:#f1f5f9;border-bottom:1px solid #cbd5e1;padding:6px 20px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '#lz-nav .lz-sel{width:auto;flex:none;border:1px solid #94a3b8;border-radius:5px;background:#fff;color:#2c5e4f;font-weight:bold;font-size:.88rem;padding:4px 8px;cursor:pointer;max-width:100%}',
    '#lz-nav .lz-pill{text-decoration:none;font-size:.86rem;font-weight:bold;padding:4px 11px;border-radius:999px;border:1px solid #cbd5e1;background:#fff;color:#1e293b}',
    '#lz-nav .lz-pill:hover{background:#ecfdf5;border-color:#2c5e4f;color:#2c5e4f}',
    '#lz-nav .lz-pill.cur{background:#2c5e4f;border-color:#2c5e4f;color:#fff}',
    '@media (max-width:760px){',
    '#lz-nav .lz-item{position:static}',
    '#lz-nav .lz-dd{position:fixed;left:8px;right:8px;top:auto;flex-direction:column;max-height:70vh;overflow:auto}',
    '#lz-nav .lz-col+.lz-col{border-left:none;border-top:1px solid #e2e8f0}',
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
    var brand = el('a', 'lz-brand', '老庄社區照顧關懷據點 ｜ 雲端系統');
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
      var btn = el('button', 'lz-btn' + (z.key === activeZone ? ' active' : ''), z.label + ' ▾');
      btn.type = 'button';
      item.appendChild(btn);
      var dd = el('div', 'lz-dd');
      z.cols.forEach(function (c) {
        var col = el('div', 'lz-col');
        if (c.title) col.appendChild(el('div', 'lz-title', c.title));
        c.items.forEach(function (it) {
          var a = el('a', it[0] === CUR ? 'cur' : '', it[1]);
          a.href = it[0];
          a.addEventListener('click', function () { store('lz_nav_zone', z.key); });
          col.appendChild(a);
        });
        dd.appendChild(col);
      });
      item.appendChild(dd);
      // 點擊切換（手機／觸控用；桌機仍可直接滑過展開）
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var was = item.classList.contains('open');
        closeAll();
        if (!was) item.classList.add('open');
      });
      menu.appendChild(item);
    });
    // 提醒按鈕：永遠顯示；提醒內容由 reminders.js 提供，載入失敗時點擊會說明原因
    var rItem = el('div', 'lz-item');
    var rBtn = el('button', 'lz-btn');
    rBtn.type = 'button';
    rBtn.id = 'lz-remind-btn';
    rBtn.setAttribute('data-lz-owned', '1');
    rBtn.appendChild(document.createTextNode('提醒'));
    var rBadge = el('span', 'lz-badge');
    rBadge.style.display = 'none';
    rBtn.appendChild(rBadge);
    rBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (window.LZ_REMIND) window.LZ_REMIND.open();
      else alert('提醒功能尚未載入。\n請確認 reminders.js 與本頁放在同一個資料夾，並按 Ctrl+F5 重新整理。');
    });
    rItem.appendChild(rBtn);
    menu.appendChild(rItem);
    top.appendChild(menu);
    root.appendChild(top);

    // ---- 第二列：快速切換 ----
    if (viewGroup) {
      var quick = el('div', 'lz-quick');
      var sel = el('select', 'lz-sel');
      sel.title = '切換其他分區的快速切換列';
      QUICK.forEach(function (g) {
        var o = el('option', '', g.label + '快速切換');
        o.value = g.key;
        if (g.key === viewGroup.key) o.selected = true;
        sel.appendChild(o);
      });
      quick.appendChild(sel);
      var pills = el('span');
      pills.style.display = 'contents';
      quick.appendChild(pills);

      var renderPills = function (g) {
        pills.textContent = '';
        g.items.forEach(function (it) {
          var a = el('a', 'lz-pill' + (it[0] === CUR ? ' cur' : ''), it[1]);
          a.href = it[0];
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
          if (QUICK[i].key === sel.value) { viewGroup = QUICK[i]; renderPills(QUICK[i]); }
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

    // 載入共用提醒中心（未指派講師、定期提醒、每月固定工作未完成等）
    if (!window.LZ_REMIND && !document.querySelector('script[data-lz-remind]')) {
      var rs = document.createElement('script');
      rs.src = 'reminders.js';
      rs.setAttribute('data-lz-remind', '1');
      document.head.appendChild(rs);
    }

    hideOldBars();
    setTimeout(hideOldBars, 600);
    setTimeout(hideOldBars, 2000);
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
})();
