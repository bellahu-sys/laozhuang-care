/*
 * 老庄社區照顧關懷據點 雲端系統：對照視窗（compare-window.js）
 *
 * 用途：像子母畫面一樣，在目前這一頁旁邊再開另一頁系統頁面，邊看邊比對數字。
 *       浮動（可拖曳、拉大小）／並排（靠右半邊，不擋住原本的表格）／移到最上層（可浮在 Excel、Word 上面，Chrome、Edge 才有）。
 * 載入：由 nav.js 自動載入，導覽列出現「對照」按鈕；手機畫面太小不顯示。
 * 其他頁面可呼叫：LZ_COMPARE.open('每月業務費記錄.html')
 * 在對照視窗裡改了資料，回到原本頁面時會發出 lz-compare-changed 事件，頁面可接這個事件重新讀取。
 * 存放：視窗位置與上次選的頁面只跟這台電腦的螢幕有關，存在瀏覽器（lz_compare_win），不上雲端。
 */
(function () {
  'use strict';
  if (window.LZ_COMPARE) return;
  try { if (window.self !== window.top) return; } catch (e) { return; }

  var KEY = 'lz_compare_win', OPEN_KEY = 'lz_compare_open';
  var MIN_W = 360, MIN_H = 260, SMALL = 900;
  // 這些頁面最常拿來對照的頁面（第一次打開時的預設）
  var SUGGEST = {
    '年度執行概況考核表.html': '關懷每季核銷統計.html',
    '關懷每季核銷統計.html': '每月業務費記錄.html',
    '每月業務費記錄.html': '食材費收據管理.html',
    '關懷核銷檢核表.html': '關懷每季核銷統計.html'
  };
  var cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  cfg.pages = cfg.pages || {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }
  function setOpen(on) { try { if (on) sessionStorage.setItem(OPEN_KEY, '1'); else sessionStorage.removeItem(OPEN_KEY); } catch (e) {} }

  var CUR = location.pathname.split('/').pop() || 'index.html';
  try { CUR = decodeURIComponent(CUR); } catch (e) {}

  var win = null, frame = null, sel = null, btns = {}, pip = null, changed = false, zoomPct = cfg.zoom || 100;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function tooSmall() { return window.innerWidth < SMALL; }

  function css() {
    if (document.getElementById('lz-cw-style')) return;
    var z = Number(window.LZ_ZOOM) || 1;
    var st = el('style'); st.id = 'lz-cw-style';
    st.textContent = [
      '#lz-cw{position:fixed;z-index:1500;display:flex;flex-direction:column;background:#f4f7fa;border:1px solid #8a98a8;border-radius:10px;box-shadow:0 16px 44px rgba(35,48,61,.32);overflow:hidden;font-family:"Microsoft JhengHei","PingFang TC",sans-serif;zoom:' + (1 / z) + '}',
      '#lz-cw *{box-sizing:border-box;font-family:inherit}',
      '#lz-cw.dock{border-radius:0;box-shadow:none;border-width:0 0 0 2px}',
      '#lz-cw .cw-bar{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#3b5f80;color:#fff;cursor:move;user-select:none;touch-action:none;flex:none}',
      '#lz-cw.dock .cw-bar{cursor:default}',
      '#lz-cw .cw-name{font-size:14px;font-weight:700;white-space:nowrap}',
      '#lz-cw select{flex:1;min-width:90px;font-size:14px;padding:4px 6px;border:none;border-radius:6px;background:#fff;color:#23303d}',
      '#lz-cw button{font-size:13px;padding:4px 9px;border:1px solid rgba(255,255,255,.45);border-radius:6px;background:transparent;color:#fff;cursor:pointer;white-space:nowrap}',
      '#lz-cw button:hover{background:#2f4d69}',
      '#lz-cw .cw-body{position:relative;flex:1;overflow:hidden;background:#fff}',
      '#lz-cw iframe{position:absolute;left:0;top:0;border:0;background:#fff;transform-origin:0 0}',
      '#lz-cw.moving iframe{pointer-events:none}',
      '#lz-cw .cw-grip{position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,transparent 50%,#3b5f80 50%)}',
      '#lz-cw.dock .cw-grip{left:0;right:auto;top:0;bottom:0;width:7px;height:auto;cursor:ew-resize;background:transparent}',
      '#lz-cw.dock .cw-grip:hover{background:rgba(59,95,128,.35)}',
      '@media screen{body.lz-cw-docked{margin-right:var(--lz-cw-dock,0px)!important}}',
      '@media print{#lz-cw{display:none!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ===== 可選的頁面：同一組（例如關懷核銷）排最前面 ===== */
  function fillOptions() {
    var R = window.LZ_REGISTRY, seen = {};
    sel.textContent = '';
    function group(label, items) {
      var g = el('optgroup'); g.label = label;
      items.forEach(function (i) {
        if (!i || seen[i.file]) return;
        seen[i.file] = 1;
        var o = el('option', '', (i.short || i.name) + (i.file === CUR ? '（同一頁）' : ''));
        o.value = i.file; g.appendChild(o);
      });
      if (g.children.length) sel.appendChild(g);
    }
    if (!R || !R.quickGroups) return;
    var gs = R.quickGroups();
    var mine = gs.filter(function (g) { return g.items.some(function (i) { return i.file === CUR; }); });
    mine.concat(gs.filter(function (g) { return mine.indexOf(g) < 0; })).forEach(function (g) { group(g.label, g.items); });
  }
  function hasPage(f) { return [].some.call(sel.options, function (o) { return o.value === f; }); }

  /* ===== 位置與大小（一律用螢幕像素） ===== */
  function vw() { return window.innerWidth; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function layout() {
    if (!win) return;
    var W = vw(), H = window.innerHeight, s = win.style;
    if (cfg.dock) {
      var w = clamp(cfg.dockW || Math.round(W * 0.45), MIN_W, W - MIN_W);
      s.left = (W - w) + 'px'; s.top = '0px'; s.width = w + 'px'; s.height = H + 'px';
      document.documentElement.style.setProperty('--lz-cw-dock', (w / (Number(window.LZ_ZOOM) || 1)) + 'px');
    } else {
      var fw = clamp(cfg.w || Math.round(W * 0.42), MIN_W, W - 16), fh = clamp(cfg.h || Math.round(H * 0.62), MIN_H, H - 16);
      s.width = fw + 'px'; s.height = fh + 'px';
      s.left = clamp(cfg.x == null ? W - fw - 24 : cfg.x, 0, W - fw) + 'px';
      s.top = clamp(cfg.y == null ? H - fh - 24 : cfg.y, 0, H - fh) + 'px';
    }
    win.classList.toggle('dock', !!cfg.dock);
    document.body.classList.toggle('lz-cw-docked', !!cfg.dock);
    btns.dock.textContent = cfg.dock ? '改浮動' : '並排';
    window.dispatchEvent(new Event('lz-compare-layout'));
    fitFrame();
  }
  function fitFrame() {
    if (!frame) return;
    var k = zoomPct / 100;
    frame.style.width = (100 / k) + '%'; frame.style.height = (100 / k) + '%';
    frame.style.transform = k === 1 ? '' : 'scale(' + k + ')';
  }

  function drag(handle, onMove) {
    handle.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('select,button')) return;
      e.preventDefault();
      var sx = e.screenX, sy = e.screenY, r = { x: parseFloat(win.style.left), y: parseFloat(win.style.top), w: parseFloat(win.style.width), h: parseFloat(win.style.height) };
      // screenX 的單位和視窗像素相同，不受全站縮放影響
      handle.setPointerCapture(e.pointerId);
      win.classList.add('moving');
      function mv(ev) { onMove(r, ev.screenX - sx, ev.screenY - sy); layout(); }
      function up() {
        win.classList.remove('moving');
        handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
        save();
      }
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
  }

  /* ===== 頁面內容 ===== */
  function watch(f, onPage) {
    f.addEventListener('load', function () {
      try {
        var d = f.contentDocument;
        ['input', 'change'].forEach(function (t) { d.addEventListener(t, function (e) {
          if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) changed = true;
        }, true); });
        var name = decodeURIComponent(f.contentWindow.location.pathname.split('/').pop());
        if (onPage) onPage(name);
      } catch (e) {}
    });
  }
  function show(file) {
    cfg.pages[CUR] = file; save();
    sel.value = file;
    // 用 replace 換頁，瀏覽器的「上一頁」才不會變成在小視窗裡倒退
    var url = new URL(file, location.href).href;
    frame.setAttribute('data-file', file);
    try { frame.contentWindow.location.replace(url); } catch (e) { frame.src = url; }
  }

  function build() {
    css();
    win = el('div'); win.id = 'lz-cw'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', '對照視窗');
    var bar = el('div', 'cw-bar');
    bar.appendChild(el('span', 'cw-name', '對照'));
    sel = el('select'); sel.title = '選擇要對照的頁面';
    sel.addEventListener('change', function () { show(sel.value); });
    bar.appendChild(sel);
    function b(key, text, title, fn) { var x = el('button', '', text); x.type = 'button'; x.title = title; x.addEventListener('click', fn); btns[key] = x; bar.appendChild(x); }
    b('minus', '字小', '內容縮小', function () { zoomTo(-10); });
    b('plus', '字大', '內容放大', function () { zoomTo(10); });
    b('dock', '並排', '靠右並排，不擋住原本的表格', function () { cfg.dock = !cfg.dock; save(); layout(); });
    if ('documentPictureInPicture' in window) b('pip', '移到最上層', '變成獨立小視窗，浮在 Excel、Word 等其他程式上面', toPip);
    b('close', '關閉', '關閉對照視窗', close);
    win.appendChild(bar);
    var body = el('div', 'cw-body');
    frame = el('iframe'); frame.title = '對照的頁面';
    watch(frame, function (name) { if (hasPage(name)) sel.value = name; });
    body.appendChild(frame);
    win.appendChild(body);
    var grip = el('div', 'cw-grip'); grip.title = '拖曳調整大小';
    win.appendChild(grip);
    // 掛在 html 底下：並排時縮窄的是 body，不會影響對照視窗；考核表列印時也不會被印出來
    document.documentElement.appendChild(win);
    fillOptions();
    drag(bar, function (r, dx, dy) { if (!cfg.dock) { cfg.x = r.x + dx; cfg.y = r.y + dy; } });
    drag(grip, function (r, dx, dy) {
      if (cfg.dock) cfg.dockW = r.w - dx;
      else { cfg.x = r.x; cfg.y = r.y; cfg.w = Math.max(MIN_W, r.w + dx); cfg.h = Math.max(MIN_H, r.h + dy); }
    });
  }
  function zoomTo(d) { zoomPct = clamp(zoomPct + d, 50, 150); cfg.zoom = zoomPct; save(); fitFrame(); }

  function open(file) {
    if (tooSmall()) { if (file) window.open(file, '_blank'); return; }
    if (pip) { try { pip.close(); } catch (e) {} }
    if (!win) build();
    var f = file || cfg.pages[CUR] || SUGGEST[CUR];
    if (!f || !hasPage(f)) f = (sel.options[0] && [].find.call(sel.options, function (o) { return o.value !== CUR; }) || {}).value;
    if (!f) return;
    win.style.display = 'flex';
    setOpen(true);
    layout();
    if (sel.value !== f || !frame.getAttribute('data-file')) show(f);
    paint();
  }
  function close() {
    if (win) { win.style.display = 'none'; frame.removeAttribute('data-file'); try { frame.contentWindow.location.replace('about:blank'); } catch (e) {} }
    document.body.classList.remove('lz-cw-docked');
    setOpen(false);
    window.dispatchEvent(new Event('lz-compare-layout'));
    notify(); paint();
  }
  function isOpen() { return !!(win && win.style.display !== 'none'); }

  /* ===== 移到最上層（浮在其他程式上面） ===== */
  function toPip() {
    var file = frame.contentWindow ? frame.contentWindow.location.href : new URL(sel.value, location.href).href;
    var w = Math.round(win.offsetWidth) || 640, h = Math.round(win.offsetHeight) || 480;
    window.documentPictureInPicture.requestWindow({ width: Math.min(w, 900), height: Math.min(h, 700) }).then(function (p) {
      pip = p;
      p.document.title = '對照視窗';
      p.document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden';
      var f = p.document.createElement('iframe');
      f.style.cssText = 'border:0;width:100%;height:100%';
      watch(f);
      f.src = file;
      p.document.body.appendChild(f);
      close();
      p.addEventListener('pagehide', function () { pip = null; notify(); });
    }).catch(function () { alert('這個瀏覽器目前無法移到最上層，請用「並排」或浮動視窗。'); });
  }

  /* ===== 在對照視窗改過資料 → 回到原本頁面時通知重新讀取（稍等自動存檔完成） ===== */
  function notify() {
    if (!changed) return;
    changed = false;
    setTimeout(function () { window.dispatchEvent(new Event('lz-compare-changed')); }, 1800);
  }
  window.addEventListener('focus', notify);
  window.addEventListener('resize', function () {
    if (!isOpen()) return;
    if (tooSmall()) document.body.classList.remove('lz-cw-docked'); else layout();
  });

  /* ===== 導覽列按鈕 ===== */
  var navBtn = null;
  function paint() { if (navBtn) navBtn.classList.toggle('active', isOpen()); }
  function addButton() {
    var sys = document.getElementById('lz-sys-btn');
    if (!sys || navBtn) return;
    var item = el('div', 'lz-item'); item.id = 'lz-cw-item';
    navBtn = el('button', 'lz-btn', '對照'); navBtn.type = 'button';
    navBtn.title = '開一個小視窗，邊看邊比對另一頁的數字';
    navBtn.style.borderColor = '#c6d1dc';
    navBtn.addEventListener('click', function () { if (isOpen()) close(); else open(); });
    item.appendChild(navBtn);
    sys.parentNode.parentNode.insertBefore(item, sys.parentNode);
    var st = el('style'); st.textContent = '@media (max-width:' + (SMALL - 1) + 'px){#lz-cw-item,#lz-cw{display:none!important}}';
    document.head.appendChild(st);
    // 換到另一頁時，對照視窗維持開著
    try { if (sessionStorage.getItem(OPEN_KEY) === '1' && !tooSmall()) open(); } catch (e) {}
  }
  window.LZ_COMPARE = { open: open, close: close, isOpen: isOpen };
  if (document.getElementById('lz-sys-btn')) addButton(); else window.addEventListener('lz-nav-ready', addButton);
})();
