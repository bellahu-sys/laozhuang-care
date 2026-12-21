/*
 * 老庄社區照顧關懷據點 雲端系統：資料庫備份共用程式 backup.js
 *
 * 1. 「交接打包」頁的打包、Excel 總表、雲端快照下載都用這裡的功能。
 * 2. 定時自動備份：在「交接打包」頁勾選「這台電腦負責定時備份」後，
 *    這台電腦只要開著系統任何一頁，到了設定的時間就會自動把資料庫備份成 .zip，
 *    存到指定資料夾（Chrome／Edge 電腦版）或瀏覽器的「下載」資料夾。
 *    nav.js 只會在有勾選的電腦上自動載入本檔，手機與其他電腦不受影響。
 * 3. 雲端自動快照：由 Supabase 資料庫每天凌晨自己備份（不用開電腦），
 *    需先在 Supabase SQL Editor 執行一次設定 SQL（交接打包頁有提供）。
 */
(function () {
  'use strict';
  if (window.LZ_BACKUP) return;

  /* ===== 資料表中文名稱（沒列到的會自動用英文名稱） ===== */
  var TABLE_ZH = {
    cases: '個案基本資料', case_service_status: '個案服務狀況', instructors: '講師資料', temp_staff: '臨時人員資料',
    temp_staff_hours: '臨時人員時數', volunteers: '志工資料', volunteer_certificates: '志工訓練證書',
    phone_checkins: '電話問安記錄', phone_checkin_presets: '電話問安預設名單', delay_pretests: '延緩前測',
    business_contacts: '聯絡電話', daily_work_checklists: '每日工作檢核與系統設定', daily_menus: '每日菜單',
    petty_cash_records: '零用金記錄', petty_cash_denoms: '零用金盤點', official_document_numbers: '公文編號',
    supply_catalog: '常購物品', supply_requests: '物品採購清單', repair_tickets: '設備報修記錄',
    course_schedules: '年度排課行事曆', course_activity_sheets: '課程活動表', course_theme_store: '課程主題',
    instructor_fee_records: '講師鐘點費記錄', instructor_plan_rate_configs: '講師計畫鐘點費設定',
    instructor_reimburse_rate_configs: '講師核銷鐘點費設定', instructor_reimburse_claims: '講師鐘點費核銷明細',
    personal_income_tax_records: '個人所得稅', print_templates: '報表套印範本',
    care_monthly_business_expenses: '關懷每月業務費', monthly_business_expenses: '每月業務費',
    fulltime_payroll_records: '專職人員薪資', food_receipt_items: '食材費收據明細',
    ltc_voucher_details: '長照支出憑證明細', delay_voucher_details: '延緩支出憑證明細',
    ltc_delay_funding_records: '長照與延緩經費收支', ltc_schedule_records: '長照期程',
    delay_material_items: '延緩材料費', delay_reimburse_checklists: '延緩核銷檢核表',
    program_reimburse_checklists: '各計畫核銷檢核表', multi_plan_budgets: '多元經費預算',
    multi_plan_budget_items: '多元經費預算明細', plan_reimburse_guides: '計畫核銷說明',
    work_calendar: '工作行事曆', office_calendar: '辦公行事曆', office_calendar_years: '辦公行事曆年度',
    share_links: '分享連結', temp_db_records: '資料庫臨時記錄',
    work_notes: '工作注意事項', course_schedule_notes: '排課注意事項', property_items: '財產設備'
  };
  var KNOWN_TABLES = Object.keys(TABLE_ZH);
  var SKIP_TABLES = ['lz_db_snapshots'];   // 雲端快照本身不再備份一次

  var CORE_FILES = ['index.html', '登入.html', '分享檢視.html', '分享連結管理.html', '交接打包.html',
    'config.js', 'cloud-store.js', 'private-data.js', 'pages.js', 'nav.js', 'pwa.js', 'sw.js', 'backup.js', 'manifest.json',
    'reminders.js', 'text-mode.js', 'print.js', 'office-calendar.js',
    'app-icon-192.png', 'app-icon-512.png', 'app-icon-maskable-512.png', 'apple-touch-icon.png'];

  var LIB = {
    supabase: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
    jszip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
  };

  var CFG_KEY = 'lz_autobackup_cfg';
  var LAST_KEY = 'lz_autobackup_last';
  var LOCK_KEY = 'lz_autobackup_lock';
  var LOG_TABLE = 'daily_work_checklists';
  var AUTO_PREFIX = '老庄據點_自動備份_';

  /* ===== 小工具 ===== */
  function pad(n) { return String(n).padStart(2, '0'); }
  function rocStamp(d) { return (d.getFullYear() - 1911) + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()); }
  function rocText(d) { return '民國 ' + (d.getFullYear() - 1911) + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function sizeText(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function zhOf(t) { return TABLE_ZH[t] || ''; }
  function deviceName() {
    var ua = navigator.userAgent || '';
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/Android/.test(ua)) return 'Android 手機';
    if (/Windows/.test(ua)) return 'Windows 電腦';
    if (/Mac/.test(ua)) return 'Mac 電腦';
    return '';
  }
  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { bad(new Error('無法載入 ' + src)); };
      document.head.appendChild(s);
    });
  }
  async function ensureLibs(o) {
    o = o || {};
    if (!window.supabase) await loadScript(LIB.supabase);
    if (o.zip && !window.JSZip) await loadScript(LIB.jszip);
    if (o.xlsx && !window.XLSX) await loadScript(LIB.xlsx);
  }

  var sb = null, pageClient = null;
  function setClient(c) { pageClient = c; }
  function client() {
    if (pageClient) return pageClient;
    if (sb) return sb;
    if (!window.supabase || typeof SUPABASE_URL === 'undefined') return null;
    // 沿用本頁已登入的帳號；權杖更新交給頁面本身，避免兩邊同時更新互相衝突（同 reminders.js）
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
    });
    return sb;
  }

  /* ===== 找出系統所有檔案 ===== */
  async function collectFiles(onStep) {
    var R = window.LZ_REGISTRY;
    var files = new Map(), queue = [], queued = new Set();
    function push(name) {
      if (!name) return;
      name = name.trim();
      try { name = decodeURIComponent(name); } catch (e) {}
      if (!/^[^\/\\:?#*"<>|{}$`]+\.(html|js|json|png)$/i.test(name)) return;
      if (queued.has(name)) return;
      queued.add(name); queue.push(name);
    }
    CORE_FILES.forEach(push);
    if (R && R.pages) Object.keys(R.pages).forEach(function (k) { push(R.pages[k].file); });
    var re = /["'(=]\s*([^"'\s<>()\/\\`${}+]+\.(?:html|js|json|png))(?=["'\s)>?#])/gi;
    var done = 0;
    async function worker() {
      while (queue.length) {
        var name = queue.shift();
        try {
          var r = await fetch(encodeURI(name), { cache: 'no-store' });
          if (r.ok) {
            var ct = r.headers.get('content-type') || '';
            var buf = await r.arrayBuffer();
            if (!(/\.js$/i.test(name) && /text\/html/i.test(ct))) {
              files.set(name, buf);
              if (/\.(html|js)$/i.test(name)) {
                var txt = new TextDecoder('utf-8').decode(buf), m;
                re.lastIndex = 0;
                while ((m = re.exec(txt))) push(m[1]);
              }
            }
          }
        } catch (e) {}
        done++;
        if (onStep) onStep(done, done + queue.length);
        if (queued.size > 400) break;
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    return files;
  }

  async function sourceTextsFromSite() {
    var R = window.LZ_REGISTRY, list = [];
    var files = (R && R.pages) ? Object.keys(R.pages).map(function (k) { return R.pages[k].file; }) : [];
    CORE_FILES.filter(function (f) { return /\.(html|js)$/.test(f); }).forEach(function (f) { files.push(f); });
    var uniq = Array.from(new Set(files));
    await Promise.all(uniq.map(async function (f) {
      try { var r = await fetch(encodeURI(f), { cache: 'no-store' }); if (r.ok) list.push([f, await r.text()]); } catch (e) {}
    }));
    return list;
  }

  /* ===== 找出所有資料表 ===== */
  async function discoverTables(sourceTexts) {
    var names = new Set(KNOWN_TABLES), usage = {};
    (sourceTexts || []).forEach(function (pair) {
      var file = pair[0], txt = pair[1], found = new Set(), m;
      var r1 = /\.from\(\s*['"`]([a-z][a-z0-9_]*)['"`]\s*\)/g;
      while ((m = r1.exec(txt))) found.add(m[1]);
      var r2 = /[A-Z_]*TABLE\s*=\s*['"]([a-z][a-z0-9_]*)['"]/g;
      while ((m = r2.exec(txt))) found.add(m[1]);
      found.forEach(function (t) { names.add(t); (usage[t] = usage[t] || []).push(file.replace(/\.(html|js)$/i, '')); });
    });
    try {
      var s = await client().auth.getSession();
      var token = (s && s.data && s.data.session && s.data.session.access_token) || SUPABASE_ANON_KEY;
      var r = await fetch(String(SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/', { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
      if (r.ok) {
        var j = await r.json();
        var defs = j.definitions || (j.components && j.components.schemas) || {};
        Object.keys(defs).forEach(function (n) { if (/^[a-z][a-z0-9_]*$/.test(n)) names.add(n); });
      }
    } catch (e) {}
    SKIP_TABLES.forEach(function (t) { names.delete(t); });
    return { names: Array.from(names).sort(), usage: usage };
  }

  /* ===== 讀取一個資料表的全部資料（每次 1000 筆） ===== */
  async function fetchTable(name) {
    var c = client(), all = [], PAGE = 1000, ordered = true;
    for (var from = 0; ; from += PAGE) {
      var q = c.from(name).select('*').range(from, from + PAGE - 1);
      if (ordered) q = q.order('id', { ascending: true });
      var res = await q;
      if (res.error && ordered && from === 0) {
        ordered = false;
        res = await c.from(name).select('*').range(from, from + PAGE - 1);
      }
      if (res.error) throw res.error;
      var data = res.data || [];
      Array.prototype.push.apply(all, data);
      if (data.length < PAGE) break;
    }
    return all;
  }

  function isMissing(msg) { return /does not exist|not find|schema cache/i.test(msg || ''); }

  async function readAllTables(names, usage, step, log) {
    var out = [], i = 0;
    for (var k = 0; k < names.length; k++) {
      var n = names[k];
      i++;
      try {
        var rows = await fetchTable(n);
        out.push({ name: n, rows: rows, pages: usage[n] || [], err: '' });
        if (log) log('　' + n + (zhOf(n) ? '（' + zhOf(n) + '）' : '') + '：' + rows.length + ' 筆');
      } catch (e) {
        var msg = (e && e.message) || String(e);
        if (!isMissing(msg)) {
          out.push({ name: n, rows: [], pages: usage[n] || [], err: '讀取失敗：' + msg });
          if (log) log('　' + n + ' 讀取失敗：' + msg, 'err');
        }
      }
      if (step) step(i / names.length);
    }
    return out;
  }

  /* ===== Excel 總表 ===== */
  function cellValue(v) {
    if (v == null) return '';
    if (typeof v === 'object') v = JSON.stringify(v);
    if (typeof v === 'string' && v.length > 32000) v = v.slice(0, 32000) + '…（內容過長，完整內容請看 JSON 檔）';
    return v;
  }
  function buildWorkbook(tables) {
    var wb = XLSX.utils.book_new();
    var used = new Set(['目錄']);
    var index = [['資料表', '中文名稱', '筆數', '工作表名稱', '備註']];
    var sheets = [];
    tables.forEach(function (t) {
      var sn = (zhOf(t.name) || t.name).replace(/[\[\]:*?\/\\]/g, '').slice(0, 28) || t.name.slice(0, 28);
      var base = sn, i = 2;
      while (used.has(sn)) sn = base.slice(0, 26) + '_' + (i++);
      used.add(sn);
      index.push([t.name, zhOf(t.name), t.err ? '' : t.rows.length, t.err ? '' : sn, t.err || '']);
      if (t.err) return;
      var cols = [];
      t.rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
      var aoa = [cols].concat(t.rows.map(function (r) { return cols.map(function (k) { return cellValue(r[k]); }); }));
      sheets.push([sn, XLSX.utils.aoa_to_sheet(cols.length ? aoa : [['（沒有資料）']])]);
    });
    var idx = XLSX.utils.aoa_to_sheet(index);
    idx['!cols'] = [{ wch: 34 }, { wch: 22 }, { wch: 8 }, { wch: 24 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, idx, '目錄');
    sheets.forEach(function (p) { XLSX.utils.book_append_sheet(wb, p[1], p[0]); });
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  }

  /* ===== 把資料表加進壓縮檔（json 資料夾＋Excel 總表） ===== */
  function addTablesToZip(zip, folder, tables, when) {
    tables.filter(function (t) { return !t.err; }).forEach(function (t) {
      zip.file(folder + 'json/' + t.name + '.json', JSON.stringify({
        table: t.name, name_zh: zhOf(t.name), exported_at: when.toISOString(), count: t.rows.length, rows: t.rows
      }, null, 1));
    });
    zip.file(folder + '資料庫總表.xlsx', buildWorkbook(tables));
  }

  /* ===== 資料庫備份壓縮檔（定時備份用） ===== */
  async function buildBackupZip(o) {
    o = o || {};
    await ensureLibs({ zip: true, xlsx: true });
    if (!client()) throw new Error('尚未連線雲端資料庫');
    var now = new Date(), zip = new JSZip(), step = o.progress || function () {};
    var texts = [];
    if (o.includeCode) {
      var files = await collectFiles(function (d, t) { step(0.25 * d / Math.max(t, 1)); });
      files.forEach(function (buf, name) {
        zip.file('系統程式/' + name, buf);
        if (/\.(html|js)$/i.test(name)) texts.push([name, new TextDecoder('utf-8').decode(buf)]);
      });
    } else {
      texts = await sourceTextsFromSite();
    }
    step(0.3);
    var d = await discoverTables(texts);
    var tables = await readAllTables(d.names, d.usage, function (p) { step(0.3 + 0.6 * p); }, o.log);
    addTablesToZip(zip, '', tables, now);
    var ok = tables.filter(function (t) { return !t.err; });
    zip.file('請先看我.txt', ('老庄社區照顧關懷據點 資料庫備份\r\n備份時間：' + rocText(now) + '\r\n' +
      '資料表：' + ok.length + ' 個，共 ' + ok.reduce(function (s, t) { return s + t.rows.length; }, 0) + ' 筆\r\n\r\n' +
      '「資料庫總表.xlsx」可直接用 Excel 查看；「json」資料夾是完整原始資料，資料庫出問題時可用來還原。\r\n' +
      '本檔含長輩與人員個資，請妥善保管。\r\n'));
    var blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
      function (m) { step(0.9 + 0.1 * m.percent / 100); });
    return {
      blob: blob, when: now, tables: tables, tableCount: ok.length,
      rowCount: ok.reduce(function (s, t) { return s + t.rows.length; }, 0),
      codeCount: o.includeCode ? zip.file(/^系統程式\//).length : 0
    };
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  /* ===== 指定備份資料夾（Chrome／Edge 電腦版） ===== */
  var IDB_NAME = 'lz_backup', IDB_STORE = 'kv';
  function idb(mode, fn) {
    return new Promise(function (ok, bad) {
      var open = indexedDB.open(IDB_NAME, 1);
      open.onupgradeneeded = function () { open.result.createObjectStore(IDB_STORE); };
      open.onerror = function () { bad(open.error); };
      open.onsuccess = function () {
        var tx = open.result.transaction(IDB_STORE, mode), st = tx.objectStore(IDB_STORE);
        var req = fn(st);
        tx.oncomplete = function () { ok(req && req.result); open.result.close(); };
        tx.onerror = function () { bad(tx.error); };
      };
    });
  }
  function folderSupported() { return typeof window.showDirectoryPicker === 'function'; }
  async function getFolder() {
    if (!folderSupported()) return null;
    try { return (await idb('readonly', function (st) { return st.get('dir'); })) || null; } catch (e) { return null; }
  }
  async function chooseFolder() {
    var h = await window.showDirectoryPicker({ id: 'lz-backup', mode: 'readwrite', startIn: 'documents' });
    await idb('readwrite', function (st) { return st.put(h, 'dir'); });
    return h;
  }
  async function clearFolder() { try { await idb('readwrite', function (st) { return st.delete('dir'); }); } catch (e) {} }
  async function folderState(h, ask) {
    if (!h) return 'none';
    try {
      var o = { mode: 'readwrite' };
      var s = await h.queryPermission(o);
      if (s !== 'granted' && ask) s = await h.requestPermission(o);
      return s;
    } catch (e) { return 'error'; }
  }
  async function writeToFolder(h, blob, name, keep) {
    var fh = await h.getFileHandle(name, { create: true });
    var w = await fh.createWritable();
    await w.write(blob);
    await w.close();
    var removed = 0;
    if (keep > 0) {
      var olds = [];
      for await (var entry of h.values()) {
        if (entry.kind === 'file' && entry.name.indexOf(AUTO_PREFIX) === 0 && /\.zip$/i.test(entry.name)) olds.push(entry.name);
      }
      olds.sort().reverse();
      for (var i = keep; i < olds.length; i++) {
        try { await h.removeEntry(olds[i]); removed++; } catch (e) {}
      }
    }
    return removed;
  }

  /* ===== 定時設定 ===== */
  var DEFAULT_CFG = { enabled: false, freq: 'daily', hour: 9, weekday: 1, monthday: 1, includeCode: false, keep: 30 };
  function getCfg() {
    var c = {};
    try { c = JSON.parse(localStorage.getItem(CFG_KEY) || '{}') || {}; } catch (e) {}
    return Object.assign({}, DEFAULT_CFG, c);
  }
  function setCfg(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) {} }
  function getLast() { var v = null; try { v = localStorage.getItem(LAST_KEY); } catch (e) {} return v ? new Date(v) : null; }
  function setLast(d) { try { localStorage.setItem(LAST_KEY, d.toISOString()); } catch (e) {} }

  // 最近一次「應該備份」的時間點（不晚於 now）
  function lastSlot(cfg, now) {
    var h = Number(cfg.hour) || 0;
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0);
    if (cfg.freq === 'weekly') {
      var back = (d.getDay() - Number(cfg.weekday) + 7) % 7;
      d.setDate(d.getDate() - back);
      if (d > now) d.setDate(d.getDate() - 7);
    } else if (cfg.freq === 'monthly') {
      var md = Math.min(Number(cfg.monthday) || 1, 28);
      d = new Date(now.getFullYear(), now.getMonth(), md, h, 0, 0);
      if (d > now) d = new Date(now.getFullYear(), now.getMonth() - 1, md, h, 0, 0);
    } else if (d > now) {
      d.setDate(d.getDate() - 1);
    }
    return d;
  }
  function nextSlot(cfg, now) {
    var s = lastSlot(cfg, now), last = getLast();
    if (!last || last < s) return s;   // 已到期，下次開系統就會備份
    var n = new Date(s);
    if (cfg.freq === 'weekly') n.setDate(n.getDate() + 7);
    else if (cfg.freq === 'monthly') n = new Date(s.getFullYear(), s.getMonth() + 1, s.getDate(), s.getHours(), 0, 0);
    else n.setDate(n.getDate() + 1);
    return n;
  }
  function isDue(cfg, now) {
    if (!cfg.enabled) return false;
    var last = getLast();
    return !last || last < lastSlot(cfg, now);
  }
  function freqText(cfg) {
    var wd = ['日', '一', '二', '三', '四', '五', '六'];
    var t = pad(cfg.hour) + ':00 以後';
    if (cfg.freq === 'weekly') return '每週' + wd[cfg.weekday] + ' ' + t;
    if (cfg.freq === 'monthly') return '每月 ' + cfg.monthday + ' 日 ' + t;
    return '每天 ' + t;
  }

  /* ===== 備份紀錄（存雲端，所有電腦都看得到） ===== */
  async function writeLog(info) {
    var c = client();
    if (!c) return;
    try {
      await c.from(LOG_TABLE).upsert([{
        roc_year: 0, scope_type: 'backup_log', scope_key: 'backup_' + Date.now().toString(36), task_key: 'log',
        task_label: (info.auto ? '定時備份' : '手動備份') + '：' + (info.file || ''), is_done: true,
        note: JSON.stringify(Object.assign({ at: new Date().toISOString(), device: deviceName() }, info)),
        updated_at: new Date().toISOString()
      }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    } catch (e) {}
  }
  async function listLogs(limit) {
    var c = client();
    if (!c) return [];
    var res = await c.from(LOG_TABLE).select('task_label,note,updated_at')
      .eq('roc_year', 0).eq('scope_type', 'backup_log').order('updated_at', { ascending: false }).limit(limit || 10);
    if (res.error) throw res.error;
    return (res.data || []).map(function (r) {
      var o = {};
      try { o = JSON.parse(r.note || '{}') || {}; } catch (e) {}
      o.label = r.task_label; o.at = o.at || r.updated_at;
      return o;
    });
  }

  /* ===== 執行一次備份（定時或手動） ===== */
  var running = false;
  async function runBackup(o) {
    o = o || {};
    if (running) return { ok: false, error: '備份進行中' };
    running = true;
    if (!pageClient) sb = null;   // 重新讀取最新的登入權杖
    var cfg = getCfg();
    try {
      try { localStorage.setItem(LOCK_KEY, String(Date.now())); } catch (e) {}
      var res = await buildBackupZip({ includeCode: !!cfg.includeCode, progress: o.progress, log: o.log });
      var name = AUTO_PREFIX + rocStamp(res.when) + '.zip';
      var where = 'download', folderName = '', removed = 0;
      var h = await getFolder();
      if (h && (await folderState(h, !!o.ask)) === 'granted') {
        removed = await writeToFolder(h, res.blob, name, Number(cfg.keep) || 0);
        where = 'folder'; folderName = h.name;
      } else {
        download(res.blob, name);
      }
      setLast(res.when);
      var info = { auto: !!o.auto, file: name, size: res.blob.size, tableCount: res.tableCount, rowCount: res.rowCount,
        where: where, folder: folderName, removed: removed };
      await writeLog(info);
      return Object.assign({ ok: true }, info);
    } catch (e) {
      return { ok: false, error: (e && e.message) || String(e) };
    } finally {
      running = false;
      try { localStorage.removeItem(LOCK_KEY); } catch (e) {}
    }
  }

  /* ===== 右下角小通知（左下，避開右下角「＋ 備忘」） ===== */
  function toast(msg, btnText, onBtn, keepOpen) {
    var id = 'lz-backup-toast', old = document.getElementById(id);
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = id;
    box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:1900;max-width:360px;background:#23303d;color:#f5ecd9;' +
      'border-radius:12px;padding:12px 14px;font-size:.9rem;line-height:1.6;box-shadow:0 10px 30px rgba(0,0,0,.25);' +
      'font-family:"Microsoft JhengHei","PingFang TC",sans-serif';
    var t = document.createElement('div');
    t.textContent = msg;
    box.appendChild(t);
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:8px';
    if (btnText) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = btnText;
      b.style.cssText = 'border:none;border-radius:999px;background:#e4f06e;color:#23303d;font-weight:700;padding:5px 14px;cursor:pointer';
      b.onclick = function () { box.remove(); onBtn(); };
      row.appendChild(b);
    }
    var x = document.createElement('button');
    x.type = 'button'; x.textContent = '關閉';
    x.style.cssText = 'border:1px solid #4a5866;border-radius:999px;background:transparent;color:#cfd8e1;padding:5px 12px;cursor:pointer';
    x.onclick = function () { box.remove(); };
    row.appendChild(x);
    box.appendChild(row);
    document.body.appendChild(box);
    if (!keepOpen && !btnText) setTimeout(function () { if (box.parentNode) box.remove(); }, 12000);
    return { set: function (m) { t.textContent = m; }, close: function () { box.remove(); } };
  }

  /* ===== 定時檢查：這台電腦有勾選才會執行 ===== */
  async function checkSchedule() {
    var cfg = getCfg();
    if (!cfg.enabled || running || !isDue(cfg, new Date())) return;
    try {
      var lock = Number(localStorage.getItem(LOCK_KEY) || 0);
      if (lock && Date.now() - lock < 15 * 60 * 1000) return;   // 另一個分頁正在備份
    } catch (e) {}
    await ensureLibs({});
    var h = await getFolder();
    var go = async function (ask) {
      var tip = toast('定時備份中，請不要關閉這一頁…', null, null, true);
      var r = await runBackup({ auto: true, ask: ask, progress: function (p) { tip.set('定時備份中 ' + Math.round(p * 100) + '%，請不要關閉這一頁…'); } });
      tip.close();
      if (r.ok) toast('定時備份完成：' + r.file + '（' + sizeText(r.size) + '）' + (r.where === 'folder' ? '，已存到「' + r.folder + '」資料夾' : '，已存到「下載」資料夾'));
      else toast('定時備份失敗：' + r.error + '。稍後會再試一次，也可到「交接打包」頁按「立即備份一次」。');
    };
    if (h && (await folderState(h, false)) === 'prompt') {
      // 瀏覽器重開後要再按一次允許寫入資料夾（Chrome 可選「每次造訪都允許」就不會再問）
      toast('今天的定時備份時間到了，按「開始備份」允許寫入備份資料夾「' + h.name + '」。', '開始備份', function () { go(true); });
      return;
    }
    go(false);
  }
  function startScheduler() {
    if (!getCfg().enabled) return;
    setTimeout(checkSchedule, 8000);
    setInterval(checkSchedule, 10 * 60 * 1000);
  }

  /* ===== 雲端自動快照（Supabase 每天凌晨自動建立） ===== */
  async function listSnapshots() {
    var res = await client().rpc('lz_snapshot_list');
    if (res.error) throw res.error;
    return res.data || [];
  }
  async function takeSnapshot() {
    var res = await client().rpc('lz_take_snapshot', { p_kind: 'manual', p_keep: 14 });
    if (res.error) throw res.error;
    return res.data;
  }
  async function snapshotZip(snapId, step) {
    await ensureLibs({ zip: true, xlsx: true });
    var c = client();
    var lst = await c.from('lz_db_snapshots').select('table_name,row_count,taken_at').eq('snap_id', snapId).order('table_name');
    if (lst.error) throw lst.error;
    var tables = [], items = lst.data || [];
    for (var i = 0; i < items.length; i++) {
      var one = await c.from('lz_db_snapshots').select('data').eq('snap_id', snapId).eq('table_name', items[i].table_name).limit(1);
      if (one.error) tables.push({ name: items[i].table_name, rows: [], err: '讀取失敗：' + one.error.message });
      else tables.push({ name: items[i].table_name, rows: (one.data && one.data[0] && one.data[0].data) || [], err: '' });
      if (step) step((i + 1) / items.length * 0.9);
    }
    var when = items[0] ? new Date(items[0].taken_at) : new Date();
    var zip = new JSZip();
    addTablesToZip(zip, '', tables, when);
    zip.file('請先看我.txt', ('老庄社區照顧關懷據點 雲端快照\r\n快照時間：' + rocText(when) + '\r\n\r\n' +
      '「資料庫總表.xlsx」可直接用 Excel 查看；「json」資料夾是完整原始資料。\r\n本檔含個資，請妥善保管。\r\n'));
    var blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    if (step) step(1);
    return { blob: blob, name: '老庄據點_雲端快照_' + rocStamp(when) + '.zip' };
  }

  window.LZ_BACKUP = {
    TABLE_ZH: TABLE_ZH, zhOf: zhOf, pad: pad, rocStamp: rocStamp, rocText: rocText, sizeText: sizeText, deviceName: deviceName,
    ensureLibs: ensureLibs, client: client, setClient: setClient,
    collectFiles: collectFiles, sourceTextsFromSite: sourceTextsFromSite, discoverTables: discoverTables,
    fetchTable: fetchTable, readAllTables: readAllTables, buildWorkbook: buildWorkbook, addTablesToZip: addTablesToZip,
    buildBackupZip: buildBackupZip, download: download,
    folderSupported: folderSupported, getFolder: getFolder, chooseFolder: chooseFolder, clearFolder: clearFolder, folderState: folderState,
    getCfg: getCfg, setCfg: setCfg, getLast: getLast, nextSlot: nextSlot, isDue: isDue, freqText: freqText,
    runBackup: runBackup, isRunning: function () { return running; }, listLogs: listLogs,
    listSnapshots: listSnapshots, takeSnapshot: takeSnapshot, snapshotZip: snapshotZip
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startScheduler);
  else startScheduler();
})();
