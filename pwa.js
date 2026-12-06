/*
 * 老庄社區照顧關懷據點 雲端系統：手機 App 安裝（PWA）pwa.js
 *
 * 由 nav.js 自動載入，各頁不用另外加。
 * 功能：
 *   1. 幫每一頁補上 App 需要的設定（manifest.json、圖示、手機狀態列顏色）
 *   2. 啟用 sw.js（讓系統可以安裝到手機桌面，沒網路時也能打開看過的頁面）
 *   3. 導覽列加「安裝 App」按鈕：Android／電腦 Chrome、Edge 直接跳出安裝；
 *      iPhone／iPad 顯示「分享 → 加入主畫面」步驟
 *   4. 從手機桌面開啟（全螢幕、沒有網址列）時，導覽列加「返回」按鈕
 * 注意：App 安裝只在 https 網址有效；直接在電腦雙擊開 .html 檔（file://）時不會出現。
 */
(function () {
  'use strict';
  if (window.LZ_PWA) return;

  var deferred = null;     // Chrome／Edge 的安裝事件
  var btn = null;

  function isStandalone() {
    try {
      return (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches ||
              window.matchMedia('(display-mode: fullscreen)').matches)) || window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function isIOS() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isAndroid() { return /Android/i.test(navigator.userAgent || ''); }
  function canUseSW() {
    return 'serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  }

  /* ===== 1. 補上 App 設定 ===== */
  function addHead(tag, attrs, test) {
    if (document.head.querySelector(test)) return;
    var n = document.createElement(tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    document.head.appendChild(n);
  }
  function injectHead() {
    if (!document.head) return;
    addHead('link', { rel: 'manifest', href: 'manifest.json' }, 'link[rel="manifest"]');
    addHead('meta', { name: 'theme-color', content: '#3b5f80' }, 'meta[name="theme-color"]');
    addHead('meta', { name: 'mobile-web-app-capable', content: 'yes' }, 'meta[name="mobile-web-app-capable"]');
    addHead('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }, 'meta[name="apple-mobile-web-app-capable"]');
    addHead('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }, 'meta[name="apple-mobile-web-app-status-bar-style"]');
    addHead('meta', { name: 'apple-mobile-web-app-title', content: '老庄據點' }, 'meta[name="apple-mobile-web-app-title"]');
    addHead('link', { rel: 'apple-touch-icon', href: 'apple-touch-icon.png' }, 'link[rel="apple-touch-icon"]');
    addHead('link', { rel: 'icon', type: 'image/png', sizes: '192x192', href: 'app-icon-192.png' }, 'link[rel="icon"]');
  }

  /* ===== 2. 啟用 sw.js ===== */
  function registerSW() {
    if (!canUseSW()) return;
    var go = function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function (e) {
        console.warn('手機 App 背景程式（sw.js）啟用失敗：', e && e.message);
      });
    };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go);
  }

  /* ===== 3. 安裝按鈕 ===== */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    paint();
  });
  window.addEventListener('appinstalled', function () {
    deferred = null;
    try { localStorage.setItem('lz_pwa_installed', new Date().toISOString()); } catch (e) {}
    paint();
  });

  function shouldShow() {
    if (isStandalone()) return false;
    if (location.protocol === 'file:') return false;
    return !!deferred || isIOS() || isAndroid();
  }
  function paint() {
    if (!btn) return;
    var holder = btn.__holder || btn;
    holder.style.display = shouldShow() ? '' : 'none';
  }

  function addStyle() {
    if (document.getElementById('lz-pwa-style')) return;
    var st = document.createElement('style');
    st.id = 'lz-pwa-style';
    st.textContent = [
      '#lz-nav #lz-install-btn{border-color:#3b5f80;color:#2f4d69}',
      '#lz-nav #lz-install-btn:hover{background:#3b5f80;color:#fff}',
      '#lz-nav #lz-back-btn{border-color:#c6d1dc;margin-right:4px}',
      '#lz-pwa-mask{position:fixed;inset:0;z-index:2000;background:rgba(35,48,61,.45);display:flex;align-items:flex-end;justify-content:center;padding:12px}',
      '@media (min-width:640px){#lz-pwa-mask{align-items:center}}',
      '#lz-pwa-box{background:#f4f7f9;border-radius:16px;max-width:460px;width:100%;padding:20px 20px 16px;box-shadow:0 18px 40px rgba(35,48,61,.25);font-family:"Microsoft JhengHei","PingFang TC",sans-serif;color:#23303d}',
      '#lz-pwa-box h3{margin:0 0 10px;font-size:1.1rem;color:#2f4d69;letter-spacing:.06em}',
      '#lz-pwa-box ol{margin:0 0 10px;padding-left:1.4em;line-height:1.9;font-size:.98rem}',
      '#lz-pwa-box b{color:#2f4d69}',
      '#lz-pwa-box .tip{font-size:.84rem;color:#7c8a98;line-height:1.6;margin:6px 0 0}',
      '#lz-pwa-box .acts{display:flex;justify-content:flex-end;margin-top:14px}',
      '#lz-pwa-box button{border:none;border-radius:999px;background:#3b5f80;color:#fff;font-size:.95rem;font-weight:700;padding:9px 22px;cursor:pointer}',
      '@media print{#lz-pwa-mask{display:none!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function guide() {
    addStyle();
    var old = document.getElementById('lz-pwa-mask');
    if (old) old.remove();
    var mask = document.createElement('div');
    mask.id = 'lz-pwa-mask';
    var box = document.createElement('div');
    box.id = 'lz-pwa-box';
    var html = '<h3>把系統安裝到手機桌面</h3>';
    if (isIOS()) {
      html += '<ol>' +
        '<li>用 <b>Safari</b> 打開本系統網址（LINE、FB 裡面開的請先改用 Safari 開啟）</li>' +
        '<li>點畫面下方（iPad 在右上）的 <b>分享</b> 按鈕</li>' +
        '<li>往下找到並點選 <b>加入主畫面</b></li>' +
        '<li>名稱保留「老庄據點」，按右上角 <b>新增</b></li>' +
        '</ol>' +
        '<p class="tip">iPhone 會以「目前這一頁」當作 App 的開啟頁，建議先回到<b>系統首頁</b>再加入。之後從桌面的「老庄據點」圖示開啟，就像一般 App，畫面不會有網址列。</p>';
    } else {
      html += '<ol>' +
        '<li>用 <b>Chrome</b> 打開本系統網址（LINE 裡面開的請先點右上角改用瀏覽器開啟）</li>' +
        '<li>點右上角 <b>⋮</b> 選單</li>' +
        '<li>選 <b>安裝應用程式</b> 或 <b>加到主畫面</b></li>' +
        '<li>按 <b>安裝</b>，桌面就會出現「老庄據點」圖示</li>' +
        '</ol>' +
        '<p class="tip">電腦版 Chrome／Edge 也可以安裝：網址列右邊會出現安裝圖示。</p>';
    }
    html += '<p class="tip">登入一次後會記住，下次從桌面打開不用再輸入。系統改版後重新開啟 App 就會是新版本。</p>';
    html += '<div class="acts"><button type="button">知道了</button></div>';
    box.innerHTML = html;
    mask.appendChild(box);
    var close = function () { mask.remove(); };
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    box.querySelector('button').addEventListener('click', close);
    document.body.appendChild(mask);
  }

  function install() {
    if (deferred) {
      var p = deferred;
      deferred = null;
      p.prompt();
      if (p.userChoice) p.userChoice.then(function () { paint(); });
      paint();
      return;
    }
    guide();
  }

  function mountButtons() {
    var nav = document.getElementById('lz-nav');
    var menu = nav && nav.querySelector('.lz-menu');
    if (!menu) return false;
    addStyle();

    if (!document.getElementById('lz-install-btn')) {
      var item = document.createElement('div');
      item.className = 'lz-item';
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lz-btn';
      btn.id = 'lz-install-btn';
      btn.title = '把系統安裝到手機或電腦桌面，像 App 一樣開啟';
      btn.textContent = '安裝 App';
      btn.addEventListener('click', function (ev) { ev.stopPropagation(); install(); });
      item.appendChild(btn);
      btn.__holder = item;
      var remind = document.getElementById('lz-remind-btn');
      var rItem = remind && remind.closest('.lz-item');
      if (rItem && rItem.parentNode === menu) menu.insertBefore(item, rItem); else menu.appendChild(item);
      paint();
    }

    // 從桌面 App 開啟時沒有瀏覽器的上一頁按鈕（iPhone 尤其明顯），補一個「返回」
    var cur = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
    if (isStandalone() && cur !== 'index.html' && cur !== '' && !document.getElementById('lz-back-btn')) {
      var top = nav.querySelector('.lz-top');
      var back = document.createElement('button');
      back.type = 'button';
      back.className = 'lz-btn';
      back.id = 'lz-back-btn';
      back.textContent = '返回';
      back.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (history.length > 1) history.back(); else location.href = 'index.html';
      });
      if (top) top.insertBefore(back, top.firstChild);
    }
    return true;
  }

  function start() {
    injectHead();
    registerSW();
    if (!mountButtons()) {
      window.addEventListener('lz-nav-ready', mountButtons);
      var tries = 0;
      var t = setInterval(function () { if (mountButtons() || ++tries > 20) clearInterval(t); }, 300);
    }
  }

  window.LZ_PWA = {
    install: install,
    guide: guide,
    canPrompt: function () { return !!deferred; },
    isStandalone: isStandalone,
    isIOS: isIOS
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
