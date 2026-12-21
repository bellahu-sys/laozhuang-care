/* =========================================================================
 * word-table.js — 可輸入的表格改成 Word 表格樣式（共用）
 * 用法：頁面 </style> 後面加 <script src="word-table.js"></script>，表格 class 加上 word-table。
 * 效果：平常只看到格線與文字，沒有輸入框的框；點格子才顯示藍框可以輸入。
 *       提示字（placeholder）只在點進格子時出現，避免和真的填了的數字搞混。
 *       Enter 或 ↓ 跳到下一列同一欄，↑ 回上一列；滑鼠滾輪不會誤改金額。
 * ========================================================================= */
(function () {
  'use strict';
  var T = 'table.word-table ', IN = 'input:not([type="checkbox"]):not([type="radio"])';
  var css = [
    'table.word-table{border:1px solid #475569;background:#fff}',
    'table.word-table th,table.word-table td{border:1px solid #64748b}',
    T + 'tbody td{padding:3px 5px!important;vertical-align:middle!important}',
    T + 'tbody tr:hover td{background-color:#f3f7fa}',
    T + IN + ',' + T + 'select{display:block;width:100%!important;min-width:0;height:2rem;margin:0;padding:0 4px!important;' +
      'border:0!important;border-radius:0!important;box-shadow:none;background:transparent!important;' +
      'appearance:none;-webkit-appearance:none;font-variant-numeric:tabular-nums}',
    T + 'input[type="number"]{-moz-appearance:textfield;appearance:textfield}',
    T + 'input::-webkit-inner-spin-button,' + T + 'input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}',
    T + 'select{cursor:pointer;text-align:center;text-align-last:center;font-weight:bold}',
    T + 'select.blank{color:#94a3b8;font-weight:normal}',
    T + 'select option{color:#111827}',
    T + 'textarea{display:block;width:100%;min-height:2rem;margin:0;padding:.35rem 4px;border:0!important;border-radius:0!important;background:transparent!important;resize:none;overflow:hidden;font-family:inherit;line-height:1.45}',
    T + 'textarea::placeholder{color:transparent}',
    T + 'textarea:focus::placeholder{color:#94a3b8}',
    T + 'textarea:focus{outline:2px solid #2563eb;outline-offset:-1px;background:#fff!important}',
    T + 'input::placeholder{color:transparent}',
    T + 'input:focus::placeholder{color:#94a3b8}',
    T + IN + ':focus,' + T + 'select:focus{outline:2px solid #2563eb!important;outline-offset:-1px;background:#fff!important}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function field(t) { return t && t.matches && t.matches('table.word-table ' + IN) ? t : null; }
  function move(el, step) {
    var td = el.closest('td'), tr = el.closest('tr');
    if (!td) return false;
    var row = tr;
    while ((row = step > 0 ? row.nextElementSibling : row.previousElementSibling)) {
      var cell = row.cells[td.cellIndex], next = cell && cell.querySelector(IN);
      if (next && !next.readOnly && !next.disabled) { next.focus(); next.select(); return true; }
    }
    return false;
  }
  document.addEventListener('keydown', function (e) {
    var el = field(e.target);
    if (!el || e.isComposing) return;
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (!move(el, 1) && e.key === 'Enter') el.blur(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(el, -1); }
  });
  // 點到格子空白處也能開始輸入
  document.addEventListener('click', function (e) {
    if (!e.target.matches || !e.target.matches('table.word-table tbody td, table.word-table tbody td div')) return;
    var td = e.target.closest('td'), i = td && td.querySelector(IN);
    if (i) i.focus();
  });
  document.addEventListener('wheel', function (e) {
    var a = document.activeElement;
    if (field(a) && a.type === 'number' && a === e.target) a.blur();
  }, { passive: true });
})();
