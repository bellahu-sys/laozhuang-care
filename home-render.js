/* =========================================================
 * 首頁卡片動態渲染（讀取 window.LZ_MENU）
 * 需在 menu-data.js 之後載入
 * ========================================================= */
(function () {
  'use strict';
  if (!window.LZ_MENU) return;

  // 每區塊的色系 class（對應 index.html 的 CSS）
  var ZONE_CLASS = {
    personnel: 'section-1',
    admin:     'section-2',
    course:    'section-3',
    print:     'section-print',
    reimburse: 'section-4'
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // 建立單張卡片
  function buildCard(card) {
    var cls = 'module-card';
    if (card.highlight) cls += ' highlight-fee';
    if (card.extra) cls += ' ' + card.extra;

    var a = el('a', cls);
    a.href = card.href;
    if (card.desc) a.title = card.desc;

    var wrap = el('div');
    wrap.appendChild(el('div', 'module-name', card.name));
    if (card.desc) wrap.appendChild(el('div', 'module-desc', card.desc));
    a.appendChild(wrap);

    if (card.badge) {
      var bcls = 'module-badge';
      if (card.highlight) bcls += ' fee-badge';
      a.appendChild(el('span', bcls, card.badge));
    }
    return a;
  }

  // 建立卡片格
  function buildGrid(cards) {
    var grid = el('div', 'card-grid');
    cards.forEach(function (c) { grid.appendChild(buildCard(c)); });
    return grid;
  }

  // 建立 tab 按鈕 + 面板
  function buildTabs(zoneKey, zone) {
    var frag = document.createDocumentFragment();
    var tabs = zone.tabs || [];
    if (tabs.length <= 1) {
      // 只有一個 tab：直接顯示卡片，不顯示 tab 列
      frag.appendChild(buildGrid(tabs[0] ? tabs[0].cards : []));
      return frag;
    }

    var tabBar = el('div', zoneKey + '-tabs');
    // 對應不同區塊的 tab 樣式 class
    var tabBtnCls = {
      personnel: 'personnel-tab-btn',
      print: 'print-tab-btn',
      reimburse: 'reimburse-tab-btn'
    }[zoneKey] || 'print-tab-btn';
    var panelCls = {
      personnel: 'personnel-panel',
      print: 'print-panel',
      reimburse: 'reimburse-panel'
    }[zoneKey] || 'print-panel';

    tabs.forEach(function (t, i) {
      var btn = el('button', tabBtnCls + (i === 0 ? ' active' : ''), t.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        tabBar.querySelectorAll('.' + tabBtnCls).forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var panels = frag.querySelectorAll ? [] : [];
        // 改用 id 查找同層面板
        var container = btn.closest('.section-block');
        container.querySelectorAll('.' + panelCls).forEach(function (p) { p.classList.remove('active'); });
        var target = container.querySelector('#tab-' + zoneKey + '-' + t.key);
        if (target) target.classList.add('active');
      });
      tabBar.appendChild(btn);
    });

    frag.appendChild(tabBar);

    tabs.forEach(function (t, i) {
      var panel = el('div', panelCls + (i === 0 ? ' active' : ''));
      panel.id = 'tab-' + zoneKey + '-' + t.key;
      panel.appendChild(buildGrid(t.cards));
      frag.appendChild(panel);
    });
    return frag;
  }

  // 建立單一區塊
  function buildSection(zoneKey, zone) {
    var section = el('div', 'section-block ' + (ZONE_CLASS[zoneKey] || ''));
    section.id = 'sec-' + zoneKey;

    var title = el('h2', 'section-title');
    var s1 = el('span', '', getSectionHeading(zoneKey, zone));
    var s2 = el('span', 'section-tag', zone.tabLabel || '');
    title.appendChild(s1);
    title.appendChild(s2);
    section.appendChild(title);

    section.appendChild(buildTabs(zoneKey, zone));
    return section;
  }

  function getSectionHeading(zoneKey, zone) {
    var heads = {
      personnel: '一、人事資料',
      admin: '二、行政類與每日記錄',
      course: '三、課程安排',
      print: '四、報表套印',
      reimburse: '五、核銷管理'
    };
    return heads[zoneKey] || zone.label;
  }

  // 渲染所有區塊到 #lz-home-sections 容器
  function render() {
    var host = document.getElementById('lz-home-sections');
    if (!host) return;
    host.textContent = '';
    ['personnel', 'admin', 'course', 'print', 'reimburse'].forEach(function (k) {
      if (window.LZ_MENU[k]) host.appendChild(buildSection(k, window.LZ_MENU[k]));
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
})();