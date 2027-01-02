/*
 * 老庄社區照顧關懷據點 雲端系統：雲端即時儲存（cloud-store.js）
 *
 * 用途：把各頁原本「只存在這台電腦瀏覽器」的設定與資料，改成存在 Supabase，
 *       一修改就寫回雲端；換電腦、清除瀏覽器資料都不會不見。
 * 用法：每一頁在 <script src="config.js"></script> 後面加一行
 *       <script src="cloud-store.js"></script>
 *       各頁原本的程式不用改：開頁時先把雲端資料放進瀏覽器暫存，
 *       之後程式照常讀寫，寫入時本檔會自動同步到雲端。
 * 存放：daily_work_checklists 資料表（roc_year = 0、scope_type = 'local_sync'，
 *       scope_key = 原本的儲存名稱，note = 內容），不用另建資料表。
 * 要新增同步的項目：在下方 SYNC_EXACT 或 SYNC_PREFIX 加上儲存名稱即可。
 */
(function () {
  'use strict';
  if (window.LZCloud) return;
  if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON_KEY === 'undefined') return;

  /* ===== 要同步到雲端的項目（原本只存在瀏覽器的資料） ===== */
  var SYNC_EXACT = {
    'lz_doc_fixed_prefix': '公文編號：固定字號',
    'lz_doc_station_pool': '公文編號：據點常用文件',
    'lz_doc_assoc_pool': '公文編號：協會常用文件',
    'laozhuang_weekly_courses': '月報表套印：每週固定課表',
    'lz_rate_cfg_sal_teachers': '講師鐘點費：薪資勾選講師',
    'lz_rate_cfg_reb_teachers': '講師鐘點費：核銷勾選講師',
    'lz_monthly_quarter_stats_v1': '每月每季固定統計：期程表',
    'lz_food_receipt_pin_v1': '食材費收據管理：固定的年度與月份',
    'lz_temp_hours_pin_v1': '臨時人員時數記錄：固定的年度與區間',
    'lz_care_quarter_pin_v1': '關懷每季核銷統計：固定的年度與月份',
    'lz_fulltime_staff_profile_v1': '專職人員薪資記錄：清冊基本資料',
    'lz_fulltime_pay_dates_v1': '專職人員薪資記錄：各月薪資領取日與簽名日',
    'lz_withholding_unit_v1': '扣繳憑單：扣繳單位資料',
    'lz_rice_quarter_v1': '米糧需求表：各季數字與表單欄位',
    'lz_private_defaults_v1': '私人預設資料：講師、人員姓名與金額（private-data.js）'
  };
  var SYNC_PREFIX = {
    'lz_care_quarter_stats_': '關懷每季核銷：實際支出',
    'lz_care_approved_cfg_': '關懷每季核銷：核定金額',
    'lz_fee_': '講師鐘點費記錄',
    'lz_tax_only_checked_inst_': '個人所得稅：勾選講師',
    'lz_ltc_reimburse_teachers_': '長照核銷：勾選講師',
    'lz_delay_12_dates_': '講師鐘點費核銷：延緩上課日期',
    'lz_receipt_time_': '講師鐘點費核銷：收據時間',
    'lz_temp_tax_manual_': '臨時人員：所得稅手動表',
    'lz_chk_terminfo_': '核銷檢核表：期別說明'
  };
  // 年度課程安排行事曆自己管理的雲端設定（scope_type = 'calendar_setting'），這裡只負責帶到其他頁（例如提醒）
  var CAL_SCOPE = 'calendar_setting';
  var CAL_MERGED_FLAG = 'lz_cloud_merged_calendar_v1';
  var CAL_DIRTY_KEY = 'lz_cloud_dirty_calendar_v1';

  var TABLE = 'daily_work_checklists';
  var SCOPE = 'local_sync';
  var YEAR = 0;
  var DIRTY_KEY = 'lz_cloud_dirty_v1';      // 這台電腦還沒成功上傳的項目
  var SEEDED_KEY = 'lz_cloud_seeded_v1';    // 這台電腦已做過第一次上傳
  var REST = String(SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/' + TABLE;

  var proto = Storage.prototype;
  var rawSet = proto.setItem, rawGet = proto.getItem, rawRemove = proto.removeItem;
  var LS = window.localStorage;
  function lsGet(k) { try { return rawGet.call(LS, k); } catch (e) { return null; } }
  function lsSet(k, v) { try { rawSet.call(LS, k, v); } catch (e) {} }
  function lsRemove(k) { try { rawRemove.call(LS, k); } catch (e) {} }

  function labelOf(k) {
    if (SYNC_EXACT[k]) return SYNC_EXACT[k];
    for (var p in SYNC_PREFIX) if (k.indexOf(p) === 0) return SYNC_PREFIX[p];
    return '';
  }
  function isSynced(k) { return typeof k === 'string' && !!labelOf(k); }

  /* ===== 登入憑證（與各頁 supabase 共用同一個登入） ===== */
  function session() {
    try {
      var ref = new URL(SUPABASE_URL).hostname.split('.')[0];
      return JSON.parse(lsGet('sb-' + ref + '-auth-token') || 'null');
    } catch (e) { return null; }
  }
  function validToken() {
    var s = session();
    if (!s || !s.access_token) return '';
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 30000) return '';
    return s.access_token;
  }
  function headers(token) {
    return { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
  }

  function readDirty() { try { return JSON.parse(lsGet(DIRTY_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function writeDirty(d) { lsSet(DIRTY_KEY, JSON.stringify(d)); }
  function markDirty(k, on) { var d = readDirty(); if (on) d[k] = 1; else delete d[k]; writeDirty(d); }

  /* ===== 讀取雲端 → 放進瀏覽器暫存；回傳是否有資料被更新 ===== */
  function applyRows(rows) {
    var changed = false;
    var dirty = readDirty();
    var firstSeed = lsGet(SEEDED_KEY) !== '1';
    var calDirty = {};
    try { calDirty = JSON.parse(lsGet(CAL_DIRTY_KEY) || '{}') || {}; } catch (e) {}
    var calReady = lsGet(CAL_MERGED_FLAG) === '1';
    var inCloud = {};
    var backups = [];
    (rows || []).forEach(function (r) {
      var k = r.scope_key;
      if (r.scope_type === CAL_SCOPE) {
        // 行事曆的設定：該頁在這台電腦第一次同步前、或有未上傳的修改時，不要覆蓋
        if (!calReady || calDirty[k] || r.note == null) return;
        if (lsGet(k) !== r.note) { lsSet(k, r.note); changed = true; }
        return;
      }
      if (!isSynced(k)) return;
      inCloud[k] = 1;
      var local = lsGet(k);
      if (dirty[k]) return;                                   // 本機有還沒上傳的修改 → 以本機為準
      if (r.note == null) { if (local != null) { lsRemove(k); changed = true; } return; }
      if (local === r.note) return;
      if (firstSeed && local != null) backups.push({ k: k, v: local });   // 第一次同步、兩邊不同 → 本機版本另存備份
      lsSet(k, r.note);
      changed = true;
    });
    if (firstSeed) {
      // 雲端還沒有、這台電腦有 → 上傳
      for (var i = 0; i < LS.length; i++) {
        var key = LS.key(i);
        if (isSynced(key) && !inCloud[key]) markDirty(key, true);
      }
      lsSet(SEEDED_KEY, '1');
      if (backups.length) pushBackups(backups);
    }
    return changed;
  }
  function queryUrl() {
    return REST + '?select=scope_type,scope_key,note&roc_year=eq.' + YEAR +
      '&scope_type=in.(' + SCOPE + ',' + CAL_SCOPE + ')';
  }

  /* ===== 開頁：登入有效時，先同步讀取雲端，再讓頁面程式執行（頁面一讀就是雲端資料） ===== */
  var loadedSync = false;
  var token0 = validToken();
  if (token0 && navigator.onLine !== false) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', queryUrl(), false);
      var h0 = headers(token0);
      for (var hk in h0) xhr.setRequestHeader(hk, h0[hk]);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        applyRows(JSON.parse(xhr.responseText || '[]'));
        loadedSync = true;
      }
    } catch (e) { console.warn('雲端資料讀取失敗，暫用這台電腦的資料', e); }
  }

  // 登入憑證過期時（例如隔天第一次開），等頁面更新登入後再讀雲端；有新資料就重新整理一次
  function asyncLoad() {
    var tries = 0;
    (function wait() {
      var t = validToken();
      if (!t) { if (++tries < 40) setTimeout(wait, 500); return; }
      fetch(queryUrl(), { headers: headers(t) }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (rows) {
        var changed = applyRows(rows);
        flushSoon();
        if (changed) {
          var last = Number(sessionStorage.getItem('lz_cloud_reloaded_at') || 0);
          if (Date.now() - last > 60000) {
            sessionStorage.setItem('lz_cloud_reloaded_at', String(Date.now()));
            location.reload();
          }
        }
      }).catch(function (e) { console.warn('雲端資料讀取失敗', e); });
    })();
  }

  /* ===== 寫入：攔截各頁的 localStorage.setItem，同步項目自動寫回雲端 ===== */
  proto.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === LS && isSynced(k)) changed(k);
  };
  proto.removeItem = function (k) {
    rawRemove.call(this, k);
    if (this === LS && isSynced(k)) changed(k);
  };
  // 手機精簡檢視時不上傳新的修改（下次開頁會換回雲端內容）
  function changed(k) {
    if (window.LZ_PHONE && window.LZ_PHONE.on) { window.LZ_PHONE.blocked(); return; }
    markDirty(k, true); flushSoon();
  }

  var flushTimer = null, flushing = false, retryDelay = 0;
  function flushSoon(ms) {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, ms == null ? 400 : ms);
  }
  function buildRows(keys) {
    var now = new Date().toISOString();
    return keys.map(function (k) {
      return { roc_year: YEAR, scope_type: SCOPE, scope_key: k, task_key: 'data',
               task_label: labelOf(k), is_done: true, note: lsGet(k), updated_at: now };
    });
  }
  function postRows(rows, token, keepalive) {
    var h = headers(token);
    h['Prefer'] = 'resolution=merge-duplicates,return=minimal';
    return fetch(REST + '?on_conflict=roc_year,scope_type,scope_key,task_key', {
      method: 'POST', headers: h, body: JSON.stringify(rows), keepalive: !!keepalive
    });
  }
  function flush(keepalive) {
    flushTimer = null;
    var keys = Object.keys(readDirty()).filter(isSynced);
    if (!keys.length || flushing) return;
    var t = validToken();
    if (!t) { badge('登入逾時，資料先存在這台電腦，稍後自動上傳', true); flushSoon(5000); return; }
    var rows = buildRows(keys);
    flushing = true;
    badge('儲存到雲端中…');
    postRows(rows, t, keepalive).then(function (res) {
      flushing = false;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var d = readDirty();
      rows.forEach(function (r) { if (lsGet(r.scope_key) === r.note) delete d[r.scope_key]; });
      writeDirty(d);
      retryDelay = 0;
      if (Object.keys(d).length) flushSoon(); else badge('已存到雲端 ' + hhmm());
    }).catch(function (e) {
      flushing = false;
      retryDelay = Math.min(retryDelay ? retryDelay * 2 : 5000, 60000);
      badge('雲端儲存失敗，資料先存在這台電腦，' + Math.round(retryDelay / 1000) + ' 秒後自動重試', true);
      console.warn('雲端儲存失敗', e);
      flushSoon(retryDelay);
    });
  }
  function pushBackups(list) {
    var t = validToken();
    if (!t) return;
    var stamp = Date.now();
    var rows = list.map(function (b, i) {
      return { roc_year: YEAR, scope_type: 'local_sync_backup', scope_key: b.k, task_key: 'backup_' + stamp + '_' + i,
               task_label: '第一次同步時這台電腦的舊資料（備份）', is_done: true, note: b.v, updated_at: new Date().toISOString() };
    });
    postRows(rows, t).catch(function () {});
  }
  window.addEventListener('online', function () { flushSoon(0); });
  window.addEventListener('pagehide', function () {
    if (flushTimer) { clearTimeout(flushTimer); flush(true); }
  });

  /* ===== 右下角小提示 ===== */
  var badgeEl = null, badgeTimer = null;
  function hhmm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function badge(text, isErr) {
    if (!document.body) return;
    if (!badgeEl) {
      badgeEl = document.createElement('div');
      badgeEl.id = 'lz-cloud-badge';
      badgeEl.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9500;padding:5px 12px;border-radius:999px;' +
        'font:500 0.8rem "Noto Sans TC","Microsoft JhengHei",sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.12);transition:opacity .3s;pointer-events:none';
      document.body.appendChild(badgeEl);
    }
    badgeEl.textContent = text;
    badgeEl.style.background = isErr ? '#fef2f2' : '#f0fdf4';
    badgeEl.style.color = isErr ? '#b91c1c' : '#166534';
    badgeEl.style.border = '1px solid ' + (isErr ? '#fecaca' : '#bbf7d0');
    badgeEl.style.opacity = '1';
    clearTimeout(badgeTimer);
    if (!isErr) badgeTimer = setTimeout(function () { badgeEl.style.opacity = '0'; }, 2500);
  }

  window.LZCloud = {
    isSynced: isSynced,
    loadedAtStart: loadedSync,
    flush: function () { flush(); },
    pendingKeys: function () { return Object.keys(readDirty()); }
  };

  if (!loadedSync) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', asyncLoad); else asyncLoad();
  }
  // 有上次沒傳成功的資料，開頁後補傳
  if (Object.keys(readDirty()).length) flushSoon(1500);
})();
