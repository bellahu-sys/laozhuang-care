/*
 * 老庄社區照顧關懷據點 雲端系統：私人預設資料（private-data.js）
 *
 * 用途：講師、臨時人員、承辦人等真實姓名與金額，不可寫在公開的程式檔裡。
 *       這些「預設資料」放在雲端 Supabase，各頁用 LZPrivate.get('代號') 讀取。
 * 存放：daily_work_checklists（roc_year = 0、scope_type = 'local_sync'、scope_key = 'lz_private_defaults_v1'），
 *       由 cloud-store.js 同步；本檔必須放在 cloud-store.js 後面。
 * 雲端還沒有時：停住該頁（不讓頁面用空白資料計算或存檔），請使用者上傳「私人預設資料」檔。
 * 鐵則：不可把任何代號對應的內容寫回程式檔，也不可寫備用的真實姓名。
 */
(function () {
  'use strict';
  if (window.LZPrivate) return;
  var KEY = 'lz_private_defaults_v1';
  var data = null, asked = false;
  function read() {
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.type === 'lz-private-defaults' && o.data ? o.data : null; }
    catch (e) { return null; }
  }
  data = read();

  function get(k) {
    if (data && Object.prototype.hasOwnProperty.call(data, k)) {
      var v = data[k];
      return v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
    }
    ask();
    throw new Error('私人預設資料尚未載入：' + k);
  }

  function ask() {
    if (asked) return;
    asked = true;
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }

  function show() {
    var box = document.createElement('div');
    box.id = 'lz-private-ask';
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(30,41,59,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Microsoft JhengHei","Noto Sans TC",sans-serif';
    box.innerHTML = '<div style="background:#fff;border-radius:12px;max-width:520px;padding:24px 28px;line-height:1.8;color:#23303d;font-size:16px">' +
      '<h2 style="margin:0 0 8px;font-size:20px">請上傳私人預設資料</h2>' +
      '<p style="margin:0 0 12px">這一頁需要講師、人員的姓名與金額。這些資料只存在雲端，請選擇「老庄_私人預設資料.json」上傳，只要做一次，其他電腦會自動讀到。</p>' +
      '<input type="file" accept=".json" style="font-size:16px;margin-bottom:12px;max-width:100%">' +
      '<div data-msg style="font-weight:bold;min-height:1.8em"></div></div>';
    document.body.appendChild(box);
    var msg = box.querySelector('[data-msg]'), input = box.querySelector('input');
    function say(t, bad) { msg.textContent = t; msg.style.color = bad ? '#b91c1c' : '#166534'; }

    // 登入剛更新時，雲端資料會晚一點到：到了就自動重新整理，不用上傳
    if (window.LZCloud && !window.LZCloud.loadedAtStart) say('正在讀取雲端，請稍候…');
    var timer = setInterval(function () { var d = read(); if (d && !input.files.length) { clearInterval(timer); location.reload(); } }, 800);
    var hadOld = !!read();
    if (hadOld) clearInterval(timer);   // 雲端有資料但缺少這一頁的項目：要上傳新版檔案

    input.addEventListener('change', function () {
      var f = input.files[0];
      if (!f) return;
      f.text().then(function (t) {
        var o = null;
        try { o = JSON.parse(t); } catch (e) {}
        if (!o || o.type !== 'lz-private-defaults' || !o.data) { say('這不是私人預設資料檔，請重新選擇。', true); return; }
        if (!window.LZCloud) { say('無法連線雲端，請重新整理後再試。', true); return; }
        localStorage.setItem(KEY, JSON.stringify(o));
        input.disabled = true;
        say('上傳中…');
        var n = 0;
        (function wait() {
          if (window.LZCloud.pendingKeys().indexOf(KEY) < 0) { say('已存到雲端，重新整理中…'); setTimeout(function () { location.reload(); }, 900); return; }
          if (++n > 40) { input.disabled = false; say('還沒存進雲端，請確認已登入、網路正常，再重新整理。', true); return; }
          setTimeout(wait, 500);
        })();
      });
    });
  }

  window.LZPrivate = { get: get, ready: function () { return !!data; } };
})();
