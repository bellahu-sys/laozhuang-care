/*
 * 老庄社區照顧關懷據點 雲端系統：文字模式（輸入框 ⇄ 純文字 切換）
 *
 * 用途：頁面上的表格輸入框、說明輸入框不好複製；切到「文字模式」後，
 *       輸入框會暫時變成純文字，可以直接選取表格或文字，複製貼到 Word／Excel。
 *       切回「輸入模式」就恢復原本的輸入框，資料完全不受影響（本功能不存任何資料）。
 *
 * 載入：由 nav.js 自動載入，各頁不用改。頁面上有可轉換的輸入框時，
 *       上方導覽列會出現「文字模式」按鈕。
 *
 * 哪些輸入框會變成文字：
 *   1. 表格（<table>）裡的輸入框、下拉選單、勾選框
 *   2. 所有多行輸入框（<textarea>）
 *   3. 加了 data-text-mode 屬性的區塊裡的所有輸入框
 * 不轉換：導覽列、跳出視窗，以及加了 data-tm-keep 的元素（例如年度、月份篩選）
 * 整頁不要這個功能：在 <body> 加 data-text-mode="off"
 */
(function () {
  'use strict';
  if (window.LZ_TEXT_MODE) return;

  var ON = false, btn = null, timer = null, observer = null;
  var SKIP_TYPES = /^(hidden|button|submit|reset|file|image|range|color)$/i;

  function pageOff() { return document.body && document.body.getAttribute('data-text-mode') === 'off'; }

  function isTarget(el) {
    if (!el || !el.tagName) return false;
    var tag = el.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return false;
    if (tag === 'INPUT' && SKIP_TYPES.test(el.type || '')) return false;
    if (el.closest('#lz-nav, [data-tm-keep], .modal-mask, .modal, [role="dialog"], dialog, .lz-tm-skip')) return false;
    if (tag === 'TEXTAREA') return true;
    if (el.closest('[data-text-mode]:not([data-text-mode="off"])')) return true;
    return !!el.closest('table');
  }

  function textOf(el) {
    if (el.tagName === 'SELECT') {
      var o = el.options[el.selectedIndex];
      return o ? (o.text || '').trim() : '';
    }
    var t = (el.type || '').toLowerCase();
    if (t === 'checkbox' || t === 'radio') return el.checked ? '✓' : '';
    if (t === 'password') return el.value ? '••••' : '';
    return el.value == null ? '' : String(el.value);
  }

  function convert(el) {
    if (el.__lzTm) { refreshOne(el); return; }
    var span = document.createElement('span');
    span.className = 'lz-tm-text' + (el.tagName === 'TEXTAREA' ? ' lz-tm-block' : '');
    var cs = window.getComputedStyle(el);
    if (cs.textAlign === 'right' || cs.textAlign === 'end') span.style.textAlign = 'right';
    if (cs.textAlign === 'center') span.style.textAlign = 'center';
    span.textContent = textOf(el);
    el.__lzTm = { span: span, display: el.style.display };
    el.style.display = 'none';
    el.parentNode.insertBefore(span, el.nextSibling);
  }
  function restore(el) {
    var d = el.__lzTm; if (!d) return;
    if (d.span && d.span.parentNode) d.span.parentNode.removeChild(d.span);
    el.style.display = d.display || '';
    delete el.__lzTm;
  }
  function refreshOne(el) {
    var d = el.__lzTm; if (!d) return;
    var t = textOf(el);
    if (d.span.textContent !== t) d.span.textContent = t;
    if (!d.span.parentNode && el.parentNode) el.parentNode.insertBefore(d.span, el.nextSibling);
    if (el.style.display !== 'none') { d.display = el.style.display; el.style.display = 'none'; }
  }

  function all() {
    var list = document.querySelectorAll('input, textarea, select'), out = [];
    for (var i = 0; i < list.length; i++) if (isTarget(list[i])) out.push(list[i]);
    return out;
  }

  // 文字模式中：頁面重新產生表格或程式改了數值時，自動跟上
  function sync() {
    if (!ON) return;
    all().forEach(convert);
    var conv = document.querySelectorAll('.lz-tm-text');
    for (var i = 0; i < conv.length; i++) {
      var s = conv[i], prev = s.previousSibling;
      if (!prev || !prev.__lzTm || prev.__lzTm.span !== s) s.parentNode.removeChild(s);   // 對應的輸入框已被頁面移除
    }
  }

  function setMode(on) {
    ON = !!on;
    if (ON) {
      all().forEach(convert);
      if (!observer && window.MutationObserver) {
        observer = new MutationObserver(function () { clearTimeout(timer); timer = setTimeout(sync, 120); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
      clearInterval(setMode._iv);
      setMode._iv = setInterval(sync, 1000);
    } else {
      clearInterval(setMode._iv);
      if (observer) { observer.disconnect(); observer = null; }
      var list = document.querySelectorAll('input, textarea, select');
      for (var i = 0; i < list.length; i++) if (list[i].__lzTm) restore(list[i]);
      var left = document.querySelectorAll('.lz-tm-text');
      for (var j = 0; j < left.length; j++) left[j].parentNode.removeChild(left[j]);
    }
    document.documentElement.classList.toggle('lz-text-mode', ON);
    paintBtn();
    try { window.dispatchEvent(new CustomEvent('lz-text-mode', { detail: { on: ON } })); } catch (e) {}
  }

  function paintBtn() {
    if (!btn) return;
    btn.textContent = ON ? '回到輸入模式' : '文字模式';
    btn.title = ON ? '恢復輸入框，可以繼續修改' : '把表格與說明的輸入框暫時變成純文字，方便選取複製';
    btn.classList.toggle('lz-tm-on', ON);
  }

  function updateVisibility() {
    if (!btn) return;
    var show = !pageOff() && (ON || all().length > 0);
    var holder = btn.__holder || btn;
    holder.style.display = show ? '' : 'none';
  }

  function addStyle() {
    if (document.getElementById('lz-tm-style')) return;
    var st = document.createElement('style');
    st.id = 'lz-tm-style';
    st.textContent = [
      '.lz-tm-text{display:inline-block;min-width:1em;white-space:pre-wrap;word-break:break-word;line-height:1.5;vertical-align:middle}',
      '.lz-tm-text.lz-tm-block{display:block;width:100%;padding:4px 2px}',
      'td>.lz-tm-text,th>.lz-tm-text{width:100%}',
      '#lz-nav #lz-tm-btn.lz-tm-on{background:#f59e0b;color:#1e293b}',
      '#lz-tm-float{position:fixed;right:16px;bottom:16px;z-index:850;padding:8px 14px;border-radius:999px;border:1px solid #2c5e4f;background:#fff;color:#2c5e4f;font-weight:bold;font-size:.9rem;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15);font-family:"Microsoft JhengHei",sans-serif}',
      '#lz-tm-float.lz-tm-on{background:#f59e0b;border-color:#f59e0b;color:#1e293b}',
      '@media print{#lz-tm-float{display:none!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function mountButton() {
    if (btn || pageOff()) return;
    addStyle();
    var nav = document.getElementById('lz-nav');
    var menu = nav && nav.querySelector('.lz-menu');
    if (menu) {
      var item = document.createElement('div');
      item.className = 'lz-item';
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lz-btn';
      btn.id = 'lz-tm-btn';
      item.appendChild(btn);
      var remind = document.getElementById('lz-remind-btn');
      var rItem = remind && remind.closest('.lz-item');
      if (rItem && rItem.parentNode === menu) menu.insertBefore(item, rItem); else menu.appendChild(item);
      btn.__holder = item;
    } else {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'lz-tm-float';
      document.body.appendChild(btn);
    }
    btn.addEventListener('click', function (ev) { ev.stopPropagation(); setMode(!ON); });
    paintBtn();
    updateVisibility();
    // 頁面資料晚一點才載入時，再檢查一次要不要顯示按鈕
    setTimeout(updateVisibility, 800);
    setTimeout(updateVisibility, 2500);
    setInterval(updateVisibility, 3000);
  }

  window.LZ_TEXT_MODE = { on: function () { setMode(true); }, off: function () { setMode(false); }, toggle: function () { setMode(!ON); }, isOn: function () { return ON; } };

  function start() {
    if (document.getElementById('lz-nav')) mountButton();
    else {
      window.addEventListener('lz-nav-ready', mountButton);
      setTimeout(mountButton, 1500);   // 沒有導覽列的頁面：右下角浮動按鈕
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
