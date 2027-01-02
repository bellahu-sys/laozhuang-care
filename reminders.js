/*
 * 老庄社區照顧關懷據點 雲端系統：共用提醒中心
 * 由 nav.js 自動載入，不需要在各頁另外加入。
 *
 * 提醒來源：
 *  1. 年度課程安排行事曆：尚未指派講師的課程（course_schedules）
 *  2. 年度課程安排行事曆：拖進日曆的「提醒」事項（course_schedules，plan_type = '提醒'）
 *  3. 定期提醒：工作檢核「四、工作事項表」勾「跳出提醒」的每月／每年／週期工作
 *  4. 每月工作檢核：月底前或月初仍未勾選完成的每月工作（讀工作事項表；未勾「跳出提醒」的項目才彙整在這裡）
 *  5. 物品採購清單：只提醒有勾「提醒」（supply_requests.remind = true）的待購物品，急用或 3 天內要用的排前面；
 *     沒勾的只記錄在清單、不跳提醒。常購物品有填補貨週期的，到期仍會提醒該補貨
 *  6. 設備報修：只追蹤有勾「提醒追蹤」（remind = true）的報修：緊急、尚未聯絡廠商或超過 7 天未修好；
 *     沒勾的只做記錄、不跳提醒。修好但收據未收仍會提醒（核銷要用）
 *  7. 待辦備忘：導覽列「＋ 備忘」隨手記下的事（手機也能記）
 *     ・到期提醒（kind = memo）：到了指定日期／時間就跳出
 *     ・工作清單（kind = task）：還沒做完的工作，可設截止日；排進「今天安排」並排順序
 *     ・靈感（kind = idea）：突然想到的點子，只記錄不提醒，之後可轉成工作
 *     ・手機通知列快速記錄：memo-sw.js 在通知列放「記靈感／記待辦」按鈕（每台手機各自開啟）
 *  8. 延緩課程當天：常駐提醒「確認平台出席率有登錄」（行事曆當天有延緩課程就出現）
 *     ・不能按「今天不再提醒」，要按「已確認出席率」才會消失；確認前每次開頁面都會跳出
 *     ・確認紀錄：scope_type = 'yanhuan_attend', scope_key = 日期
 *     ・還沒確認前，導覽列「＋ 備忘」左邊會出現紅橘閃爍的「延緩：確認出席率」按鈕
 * 10. 延緩前測／後測（跟著行事曆的延緩課程走，不必設定日期）
 *     ・同一期：課程名稱去掉最後的「-堂次」後相同（例如 音樂趣味肌力訓練2--1 … 2--12），相隔超過 30 天視為不同期
 *     ・前測：第一堂前 N 天起（預設 3 天）閃爍，到按「前測已完成」為止
 *     ・後測：最後一堂當天起閃爍，須在最後一堂後 N 天內完成（預設 1 天），按「後測已完成」為止
 *     ・天數在「提醒管理」修改；完成紀錄：scope_type = 'yanhuan_test'
 * 11. LINE 通知講師（跟著行事曆走，不必另外設定）：上課前 N 天（預設 3 天，在「提醒管理」修改）
 *     ・第一堂：這位講師在同一個計畫裡，前 30 天都沒有上過課（新的一期、新的計畫、新老師）
 *     ・換講師／代課：同上，且前一次同星期是別的講師
 *     ・調課：行事曆用「調課」互換過的課（course_change），日期或講師有變
 *     ・停課：有講師的課改成停課，提醒通知講師不用來
 *     ・可按「複製 LINE 訊息」貼給講師；按「已通知」才消失（scope_type = 'line_notify'，同一堂換了講師會再提醒）
 * 12. 上課時間異動，提前通知個案（行事曆點開課程，勾「上課時間異動，要提前通知個案」）
 *     ・上課前 N 天起（每堂自訂，預設 7 天）跳出，可按「複製通知內容」，按「已通知個案」才消失
 *     ・存放：roc_year = 課程年度, scope_type = 'case_notify', scope_key = 課程 id, task_key = 'notice'
 * 13. 課程提醒（行事曆點開課程，勾「這堂課有事要提醒」：老師交代要帶的東西、當天活動、集合等）
 *     ・上課前 N 天起（每堂自訂，預設 3 天，0 = 當天）跳出，可複製內容，按「已處理」才消失
 *     ・存放：roc_year = 課程年度, scope_type = 'course_remind', scope_key = 課程 id, task_key = 'remind'
 * 14. 國定假日前告知長輩（讀 office_calendar 政府辦公日曆，不必另外設定）
 *     ・星期一到五遇到國定假日，在放假前 N 個上班日（預設 1；星期一放假就在星期五）起閃爍，按「已告知長輩」才消失
 *     ・連假合併成一則；行事曆改成「照常服務」的假日不提醒；辦公日曆缺年度時會另外提醒去匯入
 *     ・完成紀錄：roc_year = 0, scope_type = 'holiday_notify', scope_key = 放假第一天, task_key = 'told'
 *
 * 提醒管理.html：所有提醒的總表＋天數設定＋未來會跳出的提醒（資料由本檔 forecast() 提供）。
 *   新增提醒種類時，collect()、forecast() 與 提醒管理.html 的 RULES 三處都要補。
 *
 *  9. 必辦事項（導覽列閃爍，按「已完成」才消失，不能按「今天不再提醒」）
 *     ・待辦備忘勾「必辦」：到期提醒到了那天／時間、工作清單排進今天或截止日到了
 *     ・工作事項表勾「必辦」的每月／每季／每年／週期工作：到期當天起（含逾期）
 *     ・提醒視窗預設把這些必辦合併成一則（設定 mergeMust，在「提醒管理」修改）；
 *       單件可按「獨立顯示」拿出來自己一則，再按「併回必辦」放回去
 *     ・備忘錄、工作清單、定期工作都可按「改日期」，改到哪天就哪天再提醒
 *
 * 工作檢核、待辦備忘、工作注意事項、核銷注意事項都放在 注意事項.html 的分頁裡；
 * 在分頁（iframe）裡載入時不跳提醒視窗，儲存後改請外層頁面更新提醒數。
 *
 * 資料存放：沿用 daily_work_checklists（不必新增資料表）
 *   定期提醒清單與提醒設定 : roc_year = 0, scope_type = 'recurring_tasks'
 *   定期提醒完成紀錄       : scope_type = 'recurring_done', scope_key = 到期日, task_key = 提醒編號
 *   工作事項表             : roc_year = 0, scope_type = 'work_items', scope_key = 'items'
 *   待辦備忘               : roc_year = 0, scope_type = 'quick_todo', scope_key = 備忘編號
 */
(function () {
  'use strict';
  if (window.LZ_REMIND) return;

  var TABLE = 'daily_work_checklists';
  var CAL_PAGE = '年度課程安排行事曆.html';
  var HUB_PAGE = '注意事項.html';               // 工作檢核、待辦備忘等都放在這一頁的分頁裡
  var CHK_PAGE = HUB_PAGE + '#check';
  var CFG_CACHE_KEY = 'lz_remind_cfg_v1';
  var SNOOZE_KEY = 'lz_remind_snooze_v1';
  var POPUP_KEY = 'lz_remind_last_popup';
  var PAUSE_KEY = 'lz_remind_popup_pause_v1';
  var PAUSE_OPTIONS = [
    { id: 'half', label: '半天（4小時）', title: '4 小時內先不自動跳出，時間到再繼續提醒' },
    { id: 'today', label: '今天', title: '今天內先不自動跳出，明天起繼續提醒' },
    { id: 'day', label: '1天（24小時）', title: '24 小時內先不自動跳出，時間到再繼續提醒' }
  ];
  var MEMO_SCOPE = 'quick_todo';
  var MEMO_SEEN_KEY = 'lz_memo_seen_v1';
  var MEMO_PAGE = HUB_PAGE + '#memo';
  // 放在 注意事項.html 分頁（iframe）裡：不自己跳提醒視窗，改請外層頁面更新
  var IN_FRAME = false;
  try { IN_FRAME = window.self !== window.top; } catch (e) { IN_FRAME = true; }
  function parentRemind() { try { return IN_FRAME && window.parent && window.parent.LZ_REMIND ? window.parent.LZ_REMIND : null; } catch (e) { return null; } }
  var YH_SCOPE = 'yanhuan_attend';
  var YH_TEST_SCOPE = 'yanhuan_test';
  var LINE_SCOPE = 'line_notify';   // LINE 通知講師的「已通知」紀錄
  var HOL_SCOPE = 'holiday_notify'; // 國定假日「已告知長輩」紀錄
  var MGR_PAGE = HUB_PAGE + '#remind';
  var PRETEST_PAGE = '延緩前測管理.html';
  // 同一期延緩課程的代號：取「｜」前的分類，去掉最後的「-堂次」
  function yhSeriesBase(name) {
    var cat = String(name || '').split('｜')[0].trim();
    var b = cat.replace(/[-－—]+\s*\d+\s*$/, '').trim();
    return b || cat || '延緩課程';
  }
  function mustLabel(text) { var t = String(text || '').replace(/\s+/g, ' ').trim(); return '必辦：' + (t.length > 12 ? t.slice(0, 12) + '…' : t); }
  // 判斷是不是延緩課程（計畫別或課程名稱含「延緩」；停課、提醒不算）
  function isYanhuan(r) {
    if (!r || r.plan_type === '停課' || r.plan_type === '提醒') return false;
    return String(r.plan_type || '').indexOf('延緩') >= 0 || String(r.course_name || '').indexOf('延緩') >= 0;
  }

  /* 舊版預設每月固定工作（尚未建立工作事項表時才使用） */
  var MONTHLY_DEFAULTS = [
    ['m_platform_course', '平台課程登錄'],
    ['m_ltc_class_sheet', '長照核銷課表'],
    ['m_ltc_lec_receipt', '長照核銷講師領據'],
    ['m_platform_cal', '平台行事曆'],
    ['m_case_signin_print', '個案簽到表列印'],
    ['m_fulltime_signin', '專職人員簽到表'],
    ['m_temp_signin', '臨時人員簽到表'],
    ['m_vol_signin', '志工簽到表'],
    ['m_lunch_fee_rec', '便當收費記錄表'],
    ['m_petty_slip', '零用金小紙條'],
    ['m_date_input', '日期輸入'],
    ['m_elder_health', '長輩健康登記表'],
    ['m_phone_visit', '電話問安'],
    ['m_schedule_sheet', '期程表'],
    ['m_rice_grain', '米糧需求表']
  ];

  var DEFAULT_SETTINGS = {
    instructorMonths: 2,   // 未指派講師預警範圍：0 不提醒，1 本月，2 本月＋下月，3 再加下下月
    calLeadDays: 3,        // 行事曆提醒事項：提前幾天開始提醒（0 = 不提醒）
    monthEndDays: 7,       // 月底前幾天，提醒本月未完成的每月固定工作（0 = 不提醒）
    prevMonthDays: 0,      // 月初幾天內，提醒上個月仍未完成的每月固定工作（0 = 不提醒）
    yhPreDays: 3,          // 延緩前測：第一堂前幾天開始閃爍提醒
    yhPostDays: 1,         // 延緩後測：最後一堂後幾天內要完成
    lineLeadDays: 3,       // LINE 通知講師：上課前幾天開始提醒（0 = 不提醒）
    holidayLead: 1,        // 國定假日：放假前幾個上班日開始提醒告知長輩（0 = 不提醒）
    mergeMust: 'on',       // 提醒視窗：on 把必辦合併成一則，off 每件各一則
    popup: 'daily'         // daily 每天第一次開啟時彈出；every 每次開啟頁面都彈出；off 不自動彈出
  };

  /* ========== 日期工具（一律使用本機時間） ========== */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function toISO(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function today0() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
  function diffDays(a, b) { return Math.round((a.getTime() - b.getTime()) / 86400000); }
  function addMonthsClamp(anchor, months) {
    var total = anchor.getFullYear() * 12 + anchor.getMonth() + months;
    var y = Math.floor(total / 12), m = total % 12;
    return new Date(y, m, Math.min(anchor.getDate(), daysInMonth(y, m + 1)));
  }
  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  function shortDate(d) { return (d.getMonth() + 1) + '/' + d.getDate() + '（' + WEEK[d.getDay()] + '）'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ========== 定期提醒：到期日計算 ========== */
  // 回傳 [from, to]（含）區間內所有到期日（ISO 字串）
  function occurrences(task, from, to) {
    var a = parseISO(task.anchor);
    if (!a) return [];
    var n = Math.max(1, parseInt(task.interval, 10) || 1);
    var out = [], d, k;
    if (task.unit === 'month') {
      for (k = 0; k < 600; k++) {
        d = addMonthsClamp(a, k * n);
        if (d > to) break;
        if (d >= from) out.push(toISO(d));
      }
    } else {
      var step = (task.unit === 'week' ? 7 : 1) * n;
      var k0 = Math.max(0, Math.ceil(diffDays(from, a) / step));
      for (k = k0; k < k0 + 2000; k++) {
        d = addDays(a, k * step);
        if (d > to) break;
        out.push(toISO(d));
      }
    }
    return out;
  }
  function cycleText(task) {
    var n = Math.max(1, parseInt(task.interval, 10) || 1);
    var u = task.unit === 'month' ? '個月' : (task.unit === 'week' ? '週' : '天');
    return '每 ' + n + ' ' + u;
  }
  var LOOKBACK_DAYS = 90;

  /* ========== Supabase ========== */
  var sb = null;
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  async function getClient() {
    if (sb) return sb;
    if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON_KEY === 'undefined') return null;
    try {
      if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
      // 沿用本頁已登入的帳號（讀取同一份登入資料），否則資料表權限會擋下、讀到 0 筆
      // 權杖更新交給頁面本身的連線處理，這裡不自動更新，避免兩邊同時更新互相衝突
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
      });
    } catch (e) { sb = null; }
    return sb;
  }

  /* ========== 設定與定期提醒清單（雲端 + 本機快取） ========== */
  function emptyCfg() { return { tasks: [], settings: Object.assign({}, DEFAULT_SETTINGS) }; }
  function readCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CFG_CACHE_KEY) || 'null');
      if (c && Array.isArray(c.tasks)) { c.settings = Object.assign({}, DEFAULT_SETTINGS, c.settings || {}); return c; }
    } catch (e) {}
    return emptyCfg();
  }
  function writeCache(cfg) { try { localStorage.setItem(CFG_CACHE_KEY, JSON.stringify(cfg)); } catch (e) {} }

  async function loadConfig() {
    var cfg = readCache();
    var c = await getClient();
    if (!c) return cfg;
    try {
      var res = await c.from(TABLE).select('scope_key,note')
        .eq('roc_year', 0).eq('scope_type', 'recurring_tasks');
      if (res.error) return cfg;
      // 讀到 0 筆通常是尚未登入或權限擋下，不可用空白蓋掉本機已有的清單
      if (!res.data || !res.data.length) return cfg;
      var fresh = emptyCfg();
      (res.data || []).forEach(function (row) {
        try {
          var v = JSON.parse(row.note || 'null');
          if (row.scope_key === 'items' && Array.isArray(v)) fresh.tasks = v;
          if (row.scope_key === 'settings' && v && typeof v === 'object') {
            fresh.settings = Object.assign({}, DEFAULT_SETTINGS, v);
          }
        } catch (e) {}
      });
      writeCache(fresh);
      return fresh;
    } catch (e) { return cfg; }
  }

  // part：'tasks' 只存定期提醒清單、'settings' 只存提醒規則；不填則兩個都存
  // （工作檢核與提醒管理可能同時開著，各存各的才不會用舊資料蓋掉對方剛改的）
  async function saveConfig(cfg, part) {
    if (part) {
      var cached = readCache();
      writeCache({ tasks: part === 'tasks' ? (cfg.tasks || []) : cached.tasks,
        settings: part === 'settings' ? cfg.settings : cached.settings });
    } else writeCache(cfg);
    var c = await getClient();
    if (!c) return { ok: false, error: '尚未連線 Supabase' };
    var now = new Date().toISOString();
    var rows = [
      { roc_year: 0, scope_type: 'recurring_tasks', scope_key: 'items', task_key: 'items',
        task_label: '定期提醒清單', is_done: true, note: JSON.stringify(cfg.tasks || []), updated_at: now },
      { roc_year: 0, scope_type: 'recurring_tasks', scope_key: 'settings', task_key: 'settings',
        task_label: '提醒規則設定', is_done: true, note: JSON.stringify(cfg.settings || DEFAULT_SETTINGS), updated_at: now }
    ];
    if (part) rows = rows.filter(function (r) { return r.scope_key === (part === 'tasks' ? 'items' : 'settings'); });
    var res = await c.from(TABLE).upsert(rows, { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    if (res.error) return { ok: false, error: res.error.message };
    return { ok: true };
  }

  async function fetchDoneRows(ids, from, to) {
    var c = await getClient();
    if (!c) return [];
    var q = c.from(TABLE).select('scope_key,task_key,is_done').eq('scope_type', 'recurring_done').eq('is_done', true);
    if (ids && ids.length) q = q.in('task_key', ids);
    if (from) q = q.gte('scope_key', from);
    if (to) q = q.lte('scope_key', to);
    var res = await q;
    return res.error ? [] : (res.data || []);
  }

  async function markDone(task, dueISO) {
    var c = await getClient();
    if (!c) return { ok: false, error: '尚未連線 Supabase' };
    var t0 = today0();
    var floor = addDays(t0, -LOOKBACK_DAYS);
    var due = parseISO(dueISO);
    var dates = occurrences(task, floor, due).filter(function (x) { return x <= dueISO; });
    if (dates.indexOf(dueISO) < 0) dates.push(dueISO);
    var now = new Date().toISOString();
    var rows = dates.map(function (ds) {
      return { roc_year: parseISO(ds).getFullYear() - 1911, scope_type: 'recurring_done', scope_key: ds,
        task_key: task.id, task_label: task.label, is_done: true, note: '', updated_at: now };
    });
    var res = await c.from(TABLE).upsert(rows, { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    if (res.error) return { ok: false, error: res.error.message };
    return { ok: true, count: dates.length };
  }

  // 每個定期提醒的「上次完成」與「下次待辦日」，供設定頁顯示
  async function getStatuses(tasks) {
    var t0 = today0();
    var floorBase = addDays(t0, -LOOKBACK_DAYS);
    var ids = tasks.map(function (t) { return t.id; });
    var rows = ids.length ? await fetchDoneRows(ids, null, null) : [];
    var out = {};
    tasks.forEach(function (t) {
      var mine = rows.filter(function (r) { return r.task_key === t.id; }).map(function (r) { return r.scope_key; });
      mine.sort();
      var anchor = parseISO(t.anchor);
      var floor = anchor && anchor > floorBase ? anchor : floorBase;
      var set = {}; mine.forEach(function (d) { set[d] = true; });
      var horizon = addDays(t0, 800);
      var next = occurrences(t, floor, horizon).filter(function (d) { return !set[d]; })[0] || null;
      out[t.id] = { lastDone: mine.length ? mine[mine.length - 1] : null, nextDue: next };
    });
    return out;
  }

  /* ========== 待辦備忘（非固定事項） ========== */
  function nowHHMM() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function normKind(k) { return k === 'task' || k === 'idea' ? k : 'memo'; }
  function memoFromRow(r) {
    var o = {};
    try { o = JSON.parse(r.note || '{}') || {}; } catch (e) {}
    // 舊版程式把靈感誤存成「沒有日期的到期提醒」；到期提醒一定有日期，沒日期的一律視為靈感
    if (o.kind !== 'task' && o.kind !== 'idea' && !o.date) o.kind = 'idea';
    return { id: r.scope_key, text: r.task_label || '', date: o.date || '', time: o.time || '',
      done: !!r.is_done, doneAt: o.doneAt || '', created: o.created || '',
      kind: normKind(o.kind), deadline: o.deadline || '', plan: o.plan || '',
      order: typeof o.order === 'number' ? o.order : 0, detail: o.detail || '', must: !!o.must, solo: !!o.solo, lead: Math.max(0, parseInt(o.lead, 10) || 0) };   // lead：提前幾天開始提醒
  }
  function sortMemos(a, b) {
    return String(a.date || '9999').localeCompare(String(b.date || '9999')) ||
      String(a.time || '99').localeCompare(String(b.time || '99')) || String(a.created).localeCompare(String(b.created));
  }
  async function listMemos(opts) {
    var c = await getClient();
    if (!c) return [];
    var res = await c.from(TABLE).select('scope_key,task_label,is_done,note').eq('roc_year', 0).eq('scope_type', MEMO_SCOPE);
    if (res.error) return [];
    var arr = (res.data || []).map(memoFromRow);
    if (!(opts && opts.includeDone)) arr = arr.filter(function (m) { return !m.done; });
    return arr.sort(sortMemos);
  }
  function memoChanged() {
    try { window.dispatchEvent(new Event('lz-memo-changed')); } catch (e) {}
    var P = parentRemind();   // 在分頁裡改了備忘：外層導覽列的提醒數一起更新
    if (P) { try { P.refresh(); } catch (e) {} }
  }
  async function saveMemo(m) {
    var c = await getClient();
    if (!c) return { ok: false, error: '尚未連線 Supabase' };
    var res = await c.from(TABLE).upsert([{
      roc_year: 0, scope_type: MEMO_SCOPE, scope_key: m.id, task_key: 'todo',
      task_label: String(m.text || '').slice(0, 500), is_done: !!m.done,
      note: JSON.stringify({ date: m.date || '', time: m.time || '', created: m.created || '', doneAt: m.doneAt || '',
        kind: normKind(m.kind), deadline: m.deadline || '', plan: m.plan || '',
        order: typeof m.order === 'number' ? m.order : 0, detail: m.detail || '', must: !!m.must, solo: !!m.solo, lead: Math.max(0, parseInt(m.lead, 10) || 0) }),
      updated_at: new Date().toISOString()
    }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    if (res.error) return { ok: false, error: res.error.message };
    memoChanged();
    return { ok: true, memo: m };
  }
  async function addMemo(o) {
    var text = String((o && o.text) || '').trim();
    if (!text) return { ok: false, error: '請輸入內容' };
    var kind = normKind(o && o.kind), noDate = kind !== 'memo';
    return saveMemo({ id: 'memo_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: text,
      kind: kind,
      date: noDate ? '' : ((o && o.date) || toISO(today0())), time: noDate ? '' : ((o && o.time) || ''),
      deadline: (o && o.deadline) || '', plan: (o && o.plan) || '', order: (o && typeof o.order === 'number') ? o.order : Date.now() / 1e6,
      detail: (o && o.detail) || '', must: kind !== 'idea' && !!(o && o.must), lead: noDate ? 0 : Math.max(0, parseInt(o && o.lead, 10) || 0), done: false, doneAt: '', created: new Date().toISOString() });
  }
  // 改日期：備忘改提醒日（當天才提醒）；工作清單改截止日，已排進今天的也一起移到那天
  function moveMemo(m, iso) {
    var n = Object.assign({}, m), td = toISO(today0());
    if (m.kind === 'task') {
      if (m.deadline) n.deadline = iso;
      if (!m.deadline || (m.plan && m.plan <= td)) n.plan = iso;
    } else { n.date = iso; n.lead = 0; }
    return saveMemo(n);
  }
  function soloMemo(m, on) { return saveMemo(Object.assign({}, m, { solo: on })); }

  /* 定期工作在提醒視窗的個別狀態：scope_type = 'recurring_view'、scope_key = 工作 id、
     note = { solo, occ, to }：solo 獨立顯示；occ 那一次改到 to 那天才提醒。
     不放進 recurring_tasks 清單，因為工作檢核存檔時會重新產生整份清單 */
  var VIEW_SCOPE = 'recurring_view';
  async function loadViews() {
    var c = await getClient(), out = {};
    if (!c) return out;
    var res = await c.from(TABLE).select('scope_key,note').eq('roc_year', 0).eq('scope_type', VIEW_SCOPE);
    (res.error ? [] : (res.data || [])).forEach(function (r) { try { out[r.scope_key] = JSON.parse(r.note || '{}') || {}; } catch (e) {} });
    return out;
  }
  async function saveView(t, old, patch) {
    var c = await getClient();
    if (!c) return { ok: false, error: '尚未連線 Supabase' };
    var res = await c.from(TABLE).upsert([{ roc_year: 0, scope_type: VIEW_SCOPE, scope_key: t.id, task_key: 'view',
      task_label: String(t.label || '').slice(0, 200), is_done: true, note: JSON.stringify(Object.assign({}, old, patch)), updated_at: new Date().toISOString() }],
      { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    return res.error ? { ok: false, error: res.error.message } : { ok: true };
  }

  async function setMemoDone(m, done) {
    m.done = !!done; m.doneAt = done ? toISO(today0()) : '';
    return saveMemo(m);
  }
  async function removeMemo(id) {
    var c = await getClient();
    if (!c) return { ok: false, error: '尚未連線 Supabase' };
    var res = await c.from(TABLE).delete().eq('roc_year', 0).eq('scope_type', MEMO_SCOPE).eq('scope_key', id);
    if (res.error) return { ok: false, error: res.error.message };
    memoChanged();
    return { ok: true };
  }
  // 到了沒：日期已到，且有填時間的要到了那個時間
  function memoStart(m) { var d = parseISO(m.date); return d ? toISO(addDays(d, -(m.lead || 0))) : ''; }
  // 到了沒：提醒開始日已到；當天才開始的，有填時間的要到了那個時間
  function memoIsDue(m) {
    var td = toISO(today0());
    if (m.kind !== 'memo' || !m.date || m.done) return false;
    var st = memoStart(m);
    if (st < td) return true;
    if (st > td) return false;
    return m.lead > 0 || !m.time || m.time <= nowHHMM();
  }
  function readSeen() { try { return JSON.parse(localStorage.getItem(MEMO_SEEN_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function markMemosSeen(list) {
    var s = readSeen(), td = toISO(today0());
    Object.keys(s).forEach(function (k) { if (s[k] < td) delete s[k]; });
    list.forEach(function (x) { s[x.memoId] = td; });
    try { localStorage.setItem(MEMO_SEEN_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function unseenDueMemos() {
    var s = readSeen(), td = toISO(today0());
    return state.visible.filter(function (x) { return x.memoId && x.memoDue && s[x.memoId] !== td; });
  }

  /* ========== 複製文字（LINE 訊息） ========== */
  async function copyText(t) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return { ok: true, msg: '已複製，可貼到 LINE' }; }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy'); ta.remove();
      if (ok) return { ok: true, msg: '已複製，可貼到 LINE' };
    } catch (e) {}
    window.prompt('請按 Ctrl+C 複製這段訊息：', t);
    return { ok: true, msg: '複製 LINE 訊息' };
  }

  /* ========== 略過（今天不再提醒） ========== */
  function readSnooze() { try { return JSON.parse(localStorage.getItem(SNOOZE_KEY) || '{}'); } catch (e) { return {}; } }
  function snoozeToday(key) {
    var m = readSnooze(), td = toISO(today0());
    Object.keys(m).forEach(function (k) { if (m[k] < td) delete m[k]; });
    m[key] = td;
    try { localStorage.setItem(SNOOZE_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function isSnoozed(key) { var m = readSnooze(); return m[key] && m[key] >= toISO(today0()); }

  /* ========== 提醒視窗暫時先不顯示（半天／今天／1天，到期自動繼續提醒） ========== */
  var pauseTimer = null;
  function readPauseRaw() {
    try {
      var p = JSON.parse(localStorage.getItem(PAUSE_KEY) || 'null');
      if (p && typeof p.until === 'number' && isFinite(p.until)) return p;
    } catch (e) {}
    return null;
  }
  function activePause() {
    var p = readPauseRaw();
    return p && p.until > Date.now() ? p : null;
  }
  function pauseExpired() {
    var p = readPauseRaw();
    return !!(p && p.until <= Date.now());
  }
  function clearPause() {
    try { localStorage.removeItem(PAUSE_KEY); } catch (e) {}
    schedulePauseWakeup();
  }
  function computePauseUntil(mode) {
    var now = Date.now();
    if (mode === 'half') return now + 4 * 60 * 60 * 1000;
    if (mode === 'day') return now + 24 * 60 * 60 * 1000;
    if (mode === 'today') return addDays(today0(), 1).getTime();
    return 0;
  }
  function formatResumeTime(until, mode) {
    var d = new Date(until);
    var t0 = today0(), tmr = addDays(t0, 1);
    var dayIso = toISO(d), tdIso = toISO(t0), tmrIso = toISO(tmr);
    var hhmm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (mode === 'today') return '明天 ' + shortDate(d) + '起繼續提醒';
    if (dayIso === tdIso) return '今天 ' + hhmm + ' 後繼續提醒';
    if (dayIso === tmrIso) return '明天 ' + shortDate(d) + hhmm + ' 後繼續提醒';
    return shortDate(d) + hhmm + ' 後繼續提醒';
  }
  function setPause(mode) {
    var until = computePauseUntil(mode);
    if (!until) { clearPause(); return null; }
    var p = { mode: mode, until: until, setAt: Date.now() };
    try { localStorage.setItem(PAUSE_KEY, JSON.stringify(p)); } catch (e) {}
    schedulePauseWakeup();
    return p;
  }
  function schedulePauseWakeup() {
    if (pauseTimer) { clearTimeout(pauseTimer); pauseTimer = null; }
    if (IN_FRAME) return;
    var p = activePause();
    if (!p) return;
    var wait = p.until - Date.now();
    pauseTimer = setTimeout(function () {
      pauseTimer = null;
      checkPauseWakeup();
    }, Math.min(Math.max(wait + 500, 1000), 30 * 60 * 1000));
  }
  async function checkPauseWakeup() {
    if (IN_FRAME) return;
    if (activePause()) { schedulePauseWakeup(); return; }
    if (!pauseExpired()) return;
    if (document.hidden) return;
    clearPause();
    await refresh(panelIsOpen());
    if (state.visible.length > 0 && popupMode() !== 'off') {
      var td = toISO(today0());
      try { localStorage.setItem(POPUP_KEY, td); } catch (e) {}
      markMemosSeen(state.visible.filter(function (x) { return x.memoId && x.memoDue; }));
      openPanel();
    }
  }

  /* ========== 前往行事曆／檢核表 ========== */
  function goCalendar(iso, hash) {
    var d = parseISO(iso) || today0();
    var search = '?roc=' + (d.getFullYear() - 1911) + '&month=' + (d.getMonth() + 1);
    var cur = decodeURIComponent(location.pathname.split('/').pop() || '');
    if (cur === CAL_PAGE && location.search === search) {
      location.hash = hash || '';
      location.reload();
    } else {
      location.href = CAL_PAGE + search + (hash ? '#' + hash : '');
    }
  }
  function goChecklist(hash) {
    var target = CHK_PAGE + (hash ? ':' + hash : '');   // 注意事項.html#check:month → 開工作檢核的「每月」
    try { if (IN_FRAME) { window.top.location.href = target; return; } } catch (e) {}
    location.href = target;
  }

  /* ========== 國定假日（政府辦公日曆 office_calendar） ========== */
  // 讀某段日期的平日放假、週末補行上班、照常服務與已匯入年度
  async function loadOffice(c, from, to) {
    var rs = await Promise.all([
      c.from('office_calendar').select('date,weekday,is_holiday,note').gte('date', toISO(from)).lte('date', toISO(to))
        .or('and(is_holiday.eq.true,weekday.gte.1,weekday.lte.5),and(is_holiday.eq.false,weekday.in.(0,6))'),
      c.from('office_calendar_years').select('year'),
      c.from(TABLE).select('scope_key').eq('scope_type', 'office_day_override').eq('is_done', true)
        .gte('scope_key', toISO(from)).lte('scope_key', toISO(to))
    ]);
    if (rs[0].error || rs[1].error) return { error: (rs[0].error || rs[1].error).message };
    var o = { hol: {}, mk: {}, open: {}, years: {} };
    (rs[0].data || []).forEach(function (r) { var k = String(r.date).slice(0, 10); if (r.is_holiday) o.hol[k] = r.note || '國定假日'; else o.mk[k] = true; });
    (rs[1].data || []).forEach(function (r) { o.years[Number(r.year)] = true; });
    (rs[2].error ? [] : (rs[2].data || [])).forEach(function (r) { o.open[r.scope_key] = true; });
    return o;
  }
  function stationOpen(d, o) {
    var k = toISO(d), wd = d.getDay();
    if (o.hol[k]) return !!o.open[k];
    if (wd === 0 || wd === 6) return !!(o.mk[k] && o.open[k]);
    return true;
  }
  // 把放假的日子合併成一段一段（中間只隔週末就算同一段連假）
  // 每段：first 放假第一天、days 平日放假日、back 恢復上課日、from 開始提醒日（放假前 lead 個上班日）
  function holidayBlocks(o, from, to, lead) {
    var out = [], d = from, guard;
    while (d <= to) {
      if (!o.hol[toISO(d)] || stationOpen(d, o)) { d = addDays(d, 1); continue; }
      var b = { first: d, days: [], back: null, from: null };
      for (guard = 0; guard < 40 && !stationOpen(d, o); guard++, d = addDays(d, 1)) {
        var nm = o.hol[toISO(d)];
        if (nm) b.days.push({ d: d, name: nm });
      }
      b.back = d;
      var p = b.first, n = Math.max(1, lead);
      for (guard = 0; guard < 60 && n > 0; guard++) { p = addDays(p, -1); if (stationOpen(p, o)) n--; }
      b.from = p;
      out.push(b);
    }
    return out;
  }
  function holidayText(b) {
    var names = [];
    b.days.forEach(function (x) { if (names.indexOf(x.name) < 0) names.push(x.name); });
    var a = b.days[0].d, z = b.days[b.days.length - 1].d;
    return { when: shortDate(a) + (b.days.length > 1 ? '到 ' + shortDate(z) : ''), names: names.join('、') };
  }
  function missingOfficeYears(o, from, to) {
    var out = [];
    for (var y = from.getFullYear(); y <= to.getFullYear(); y++) if (!o.years[y]) out.push(y - 1911);
    return out;
  }

  /* ========== 延緩分期、LINE 通知原因（collect 與 forecast 共用） ========== */
  // 依期別分組；同名但相隔超過 30 天的視為不同期
  function yhGroups(rows) {
    var groups = [], lastOf = {};
    rows.forEach(function (r) {
      var base = yhSeriesBase(r.course_name), d = parseISO(r.course_date);
      if (!d) return;
      var g = lastOf[base];
      if (!g || diffDays(d, parseISO(g.last)) > 30) { g = { base: base, first: r.course_date, last: r.course_date, n: 0 }; groups.push(g); lastOf[base] = g; }
      g.last = r.course_date; g.n++;
    });
    return groups;
  }
  function instOf(x) { return String((x && x.instructor_name) || '').trim(); }
  // 這堂課要不要 LINE 通知講師：回傳原因文字；空字串＝不用通知
  function lineReason(r, crs, ch) {
    var inst = instOf(r), plan = r.plan_type || '關懷', d0 = parseISO(r.course_date);
    if (plan === '停課') return '這堂停課' + (ch && ch.reason ? '（' + ch.reason + '）' : '') + '，請通知講師當天不用來';
    if (ch && ch.kind === 'swap') {
      return ch.mode === 'date'
        ? '調課：原本在 ' + (parseISO(ch.origDate) ? shortDate(parseISO(ch.origDate)) : ch.origDate) + '，改到這天上課'
        : '調課：原講師 ' + (ch.origInstructor || '未指派') + '，改由 ' + inst + ' 上課';
    }
    // 同一個計畫裡，這位講師前 30 天內都沒上過課 → 第一堂，或臨時換人（代課）
    var seen = crs.some(function (x) {
      return x !== r && (x.plan_type || '關懷') === plan && instOf(x) === inst &&
        x.course_date < r.course_date && diffDays(d0, parseISO(x.course_date)) <= 30;
    });
    if (seen) return '';
    // 前一次同星期、同計畫是別的講師 → 視為換講師／代課
    var prevOther = crs.filter(function (x) {
      return (x.plan_type || '關懷') === plan && x.course_date < r.course_date && instOf(x) && instOf(x) !== inst &&
        parseISO(x.course_date).getDay() === d0.getDay() && diffDays(d0, parseISO(x.course_date)) <= 30;
    }).pop();
    return prevOther
      ? '換講師／代課：前一次同時段是 ' + instOf(prevOther) + '，這次是 ' + inst
      : '這位講師在「' + plan + '」的第一堂（前 30 天沒有上過' + plan + '的課）';
  }
  function lineTaskKey(r) { return (instOf(r) + '|' + ((r.plan_type || '關懷') === '停課' ? 'cancel' : 'class')).slice(0, 100); }

  /* ========== 蒐集提醒 ========== */
  var state = { items: [], visible: [], loading: false, error: '' };

  async function collect() {
    var cfg = await loadConfig();
    var S = cfg.settings;
    var c = await getClient();
    var items = [];
    var t0 = today0(), tISO = toISO(t0);

    if (!c) {
      state.error = '尚未連線資料庫，無法讀取雲端提醒';
      return { items: items, cfg: cfg };
    }
    state.error = '';

    /* --- 0. 延緩課程當天：確認平台出席率（常駐，不受提醒規則設定影響） --- */
    try {
      var ry0 = await c.from('course_schedules').select('id,course_name,plan_type,time_slot').eq('course_date', tISO);
      var yh = ry0.error ? [] : (ry0.data || []).filter(isYanhuan);
      if (yh.length) {
        var ck0 = await c.from(TABLE).select('is_done')
          .eq('roc_year', t0.getFullYear() - 1911).eq('scope_type', YH_SCOPE).eq('scope_key', tISO);
        var confirmed = !ck0.error && (ck0.data || []).some(function (r) { return r.is_done; });
        if (!confirmed) {
          items.push({
            key: 'yh:' + tISO, kind: 'yanhuan', pinned: true,
            level: 'urgent', sort: -99,
            title: '確認平台出席率有登錄（今天有延緩課程）',
            navLabel: '延緩：確認出席率',
            detail: yh.map(function (r) { return (r.time_slot ? r.time_slot + ' ' : '') + String(r.course_name || '').replace('｜', ' - '); }).join('、') +
              '。名單上的長輩都要刷健保卡報到，出席率必須 100%；沒刷到的請到平台手動報到。',
            doneLabel: '已確認出席率',
            done: async function () {
              var res0 = await c.from(TABLE).upsert([{
                roc_year: t0.getFullYear() - 1911, scope_type: YH_SCOPE, scope_key: tISO, task_key: 'attend',
                task_label: '延緩課程平台出席率確認', is_done: true, note: new Date().toISOString(), updated_at: new Date().toISOString()
              }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
              return res0.error ? { ok: false, error: res0.error.message } : { ok: true };
            }
          });
        }
      }
    } catch (e) {}

    /* --- 0b. 延緩前測／後測（依行事曆延緩課程的第一堂與最後一堂） --- */
    try {
      var preDays = Math.max(0, parseInt(S.yhPreDays, 10)); if (isNaN(preDays)) preDays = 3;
      var postDays = Math.max(0, parseInt(S.yhPostDays, 10)); if (isNaN(postDays)) postDays = 1;
      var ryt = await c.from('course_schedules').select('course_date,course_name,plan_type')
        .gte('course_date', toISO(addDays(t0, -150))).lte('course_date', toISO(addDays(t0, 150)))
        .order('course_date', { ascending: true });
      var yrows = ryt.error ? [] : (ryt.data || []).filter(isYanhuan);
      if (yrows.length) {
        var groups = yhGroups(yrows);
        var cks = await c.from(TABLE).select('scope_key,task_key,is_done').eq('roc_year', 0).eq('scope_type', YH_TEST_SCOPE);
        var doneT = {};
        (cks.error ? [] : (cks.data || [])).forEach(function (r) { if (r.is_done) doneT[r.scope_key + '|' + r.task_key] = true; });
        var markTest = function (kind, g) {
          return async function () {
            var res1 = await c.from(TABLE).upsert([{
              roc_year: 0, scope_type: YH_TEST_SCOPE, scope_key: kind + ':' + g.first, task_key: g.base.slice(0, 100),
              task_label: '延緩' + (kind === 'pre' ? '前測' : '後測') + '完成：' + g.base, is_done: true,
              note: new Date().toISOString(), updated_at: new Date().toISOString()
            }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
            return res1.error ? { ok: false, error: res1.error.message } : { ok: true };
          };
        };
        groups.forEach(function (g) {
          var fd = parseISO(g.first), ld = parseISO(g.last);
          var dPre = diffDays(fd, t0), dPost = diffDays(t0, ld);
          // 前測：第一堂前 preDays 天起，第一堂後 7 天內仍未確認也繼續提醒
          if (!doneT['pre:' + g.first + '|' + g.base.slice(0, 100)] && dPre <= preDays && dPre >= -7) {
            items.push({
              key: 'yhpre:' + g.base + ':' + g.first, kind: 'yanhuan', pinned: true, level: 'urgent', sort: -98,
              navLabel: '延緩：做前測',
              title: '延緩前測：' + g.base + (dPre > 0 ? '（' + dPre + ' 天後第一堂）' : dPre === 0 ? '（今天第一堂）' : '（第一堂已過 ' + (-dPre) + ' 天）'),
              detail: '第一堂 ' + shortDate(fd) + '。課程開始前要完成前測（ICOPE／SPPB／MNA）。',
              goLabel: '開啟延緩前測管理', go: function () { location.href = PRETEST_PAGE; },
              doneLabel: '前測已完成', done: markTest('pre', g)
            });
          }
          // 後測：最後一堂當天起，到確認完成為止（最多追 14 天）
          if (!doneT['post:' + g.first + '|' + g.base.slice(0, 100)] && dPost >= 0 && dPost <= 14) {
            var dueD = addDays(ld, postDays), left = diffDays(dueD, t0);
            items.push({
              key: 'yhpost:' + g.base + ':' + g.first, kind: 'yanhuan', pinned: true, level: 'urgent', sort: -97,
              navLabel: '延緩：做後測',
              title: '延緩後測：' + g.base + (dPost === 0 ? '（今天最後一堂）' : left >= 0 ? '（' + shortDate(dueD) + ' 前完成）' : '（已超過期限 ' + (-left) + ' 天）'),
              detail: '最後一堂 ' + shortDate(ld) + '，課後 ' + postDays + ' 天內（' + shortDate(dueD) + ' 前）要完成後測。',
              goLabel: '開啟延緩前測管理', go: function () { location.href = PRETEST_PAGE; },
              doneLabel: '後測已完成', done: markTest('post', g)
            });
          }
        });
      }
    } catch (e) {}

    /* --- 0f. 國定假日前告知長輩（讀政府辦公日曆） --- */
    var hLead = parseInt(S.holidayLead, 10); if (isNaN(hLead) || hLead < 0) hLead = 1;
    if (hLead > 0) {
      var hErr = '';
      try {
        var hTo = addDays(t0, hLead * 2 + 14);
        var office = await loadOffice(c, addDays(t0, -21), addDays(hTo, 21));
        if (office.error) hErr = office.error;
        else {
          var miss = missingOfficeYears(office, t0, addDays(t0, 14));
          if (miss.length) items.push({
            key: 'holmiss:' + miss.join(','), kind: 'holiday', level: 'urgent', sort: -1,
            title: miss.join('、') + ' 年的政府辦公日曆還沒匯入',
            detail: '沒有匯入，國定假日前就不會提醒告知長輩。請到行事曆的「政府辦公日曆」匯入。',
            goLabel: '開啟行事曆', go: function () { goCalendar(tISO); }
          });
          var blocks = holidayBlocks(office, t0, hTo, hLead).filter(function (b) { return b.from <= t0 && t0 < b.first; });
          if (blocks.length) {
            var rh = await c.from(TABLE).select('scope_key,is_done').eq('roc_year', 0).eq('scope_type', HOL_SCOPE)
              .in('scope_key', blocks.map(function (b) { return toISO(b.first); }));
            var told = {};
            (rh.error ? [] : (rh.data || [])).forEach(function (r) { if (r.is_done) told[r.scope_key] = true; });
            blocks.forEach(function (b) {
              var fISO = toISO(b.first);
              if (told[fISO]) return;
              var tx = holidayText(b), dh = diffDays(b.first, t0);
              var hMsg = '【放假通知】' + tx.when + ' ' + tx.names + '，據點放假休息，' + shortDate(b.back) + ' 恢復上課，請大家留意，謝謝！';
              items.push({
                key: 'hol:' + fISO, kind: 'holiday', pinned: true, level: 'urgent', sort: -60 + dh,
                navLabel: dh === 1 ? '告知長輩：明天放假' : '告知長輩：' + shortDate(b.first) + '放假',
                title: '告知長輩' + (dh === 1 ? '明天放假' : '放假') + '：' + tx.when + ' ' + tx.names + (dh > 1 ? '（' + dh + ' 天後）' : ''),
                detail: '據點放假，' + shortDate(b.back) + ' 恢復上課。',
                doneLabel: '已告知長輩',
                done: async function () {
                  var res7 = await c.from(TABLE).upsert([{
                    roc_year: 0, scope_type: HOL_SCOPE, scope_key: fISO, task_key: 'told',
                    task_label: ('已告知長輩放假：' + tx.when + ' ' + tx.names).slice(0, 200), is_done: true,
                    note: new Date().toISOString(), updated_at: new Date().toISOString()
                  }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
                  return res7.error ? { ok: false, error: res7.error.message } : { ok: true };
                },
                extra: [{ label: '複製放假通知', noRefresh: true, fn: function () { return copyText(hMsg); } }]
              });
            });
          }
        }
      } catch (e) { hErr = String((e && e.message) || e); }
      if (hErr) items.push({
        key: 'holerr', kind: 'holiday', level: 'soon', sort: 0,
        title: '讀不到政府辦公日曆，國定假日提醒暫時無法判斷',
        detail: '請重新整理；若一直出現，請到行事曆確認辦公日曆是否已匯入。（' + hErr + '）',
        goLabel: '開啟行事曆', go: function () { goCalendar(tISO); }
      });
    }

    /* --- 0c. LINE 通知講師：第一堂、換講師（代課）、調課、停課（跟著行事曆自動判斷） --- */
    try {
      var lineLead = parseInt(S.lineLeadDays, 10); if (isNaN(lineLead)) lineLead = 3;
      if (lineLead > 0) {
        var lEnd = addDays(t0, lineLead);
        var rl = await c.from('course_schedules').select('id,course_date,course_name,plan_type,instructor_name,time_slot')
          .gte('course_date', toISO(addDays(t0, -35))).lte('course_date', toISO(lEnd))
          .order('course_date', { ascending: true }).order('id', { ascending: true });
        var crs = rl.error ? [] : (rl.data || []);
        var upcoming = crs.filter(function (r) { return r.course_date >= tISO && r.plan_type !== '提醒' && instOf(r); });
        if (upcoming.length) {
          var upIds = upcoming.map(function (r) { return String(r.id); });
          var rys = [t0.getFullYear() - 1911];
          if (lEnd.getFullYear() !== t0.getFullYear()) rys.push(lEnd.getFullYear() - 1911);
          var chg = {};
          var rc = await c.from(TABLE).select('scope_key,note').in('roc_year', rys).eq('scope_type', 'course_change').in('scope_key', upIds);
          (rc.error ? [] : (rc.data || [])).forEach(function (r) { try { chg[r.scope_key] = JSON.parse(r.note || '{}'); } catch (e) {} });
          var rdn = await c.from(TABLE).select('scope_key,task_key,is_done').eq('roc_year', 0).eq('scope_type', LINE_SCOPE).in('scope_key', upIds);
          var lineDone = {};
          (rdn.error ? [] : (rdn.data || [])).forEach(function (r) { if (r.is_done) lineDone[r.scope_key + '|' + r.task_key] = true; });

          upcoming.forEach(function (r) {
            var inst = instOf(r), plan = r.plan_type || '關懷', cancel = plan === '停課';
            var ch = chg[String(r.id)] || null;
            var d0 = parseISO(r.course_date);
            var reason = lineReason(r, crs, ch);
            if (!reason) return;
            var tk = lineTaskKey(r);
            if (lineDone[String(r.id) + '|' + tk]) return;
            var days4 = diffDays(d0, t0);
            var who = inst.replace(/老師$/, '');
            var cname = String(r.course_name || '').replace('｜', ' - ');
            var when4 = shortDate(d0) + (r.time_slot ? ' ' + r.time_slot : '');
            var msg = who + '老師您好，' + (cancel
              ? '通知您 ' + when4 + ' 老庄社區照顧關懷據點的「' + cname + '」這堂課停課，當天不用前來，造成不便請見諒，謝謝！'
              : '提醒您 ' + when4 + ' 在老庄社區照顧關懷據點有「' + cname + '」課程，再麻煩您撥空前來，謝謝！');
            items.push({
              key: 'line:' + r.id + ':' + tk, kind: 'line',
              level: days4 <= 1 ? 'urgent' : 'soon', sort: days4,
              title: 'LINE 通知 ' + who + ' 老師：' + shortDate(d0) + (cancel ? ' 停課' : ' 上課') +
                (days4 === 0 ? '（今天）' : days4 === 1 ? '（明天）' : '（' + days4 + ' 天後）'),
              detail: reason + '。' + when4 + ' ' + cname,
              goLabel: '開啟行事曆', go: function () { goCalendar(r.course_date); },
              doneLabel: '已通知',
              done: async function () {
                var res4 = await c.from(TABLE).upsert([{
                  roc_year: 0, scope_type: LINE_SCOPE, scope_key: String(r.id), task_key: tk,
                  task_label: ('LINE 通知 ' + who + ' 老師 ' + r.course_date + ' ' + cname).slice(0, 200), is_done: true,
                  note: new Date().toISOString(), updated_at: new Date().toISOString()
                }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
                return res4.error ? { ok: false, error: res4.error.message } : { ok: true };
              },
              extra: [{ label: '複製 LINE 訊息', noRefresh: true, fn: function () { return copyText(msg); } }]
            });
          });
        }
      }
    } catch (e) {}

    /* --- 0d. 上課時間異動：提前通知個案（行事曆課程勾選，跟著課程日期走） --- */
    try {
      var nys = [t0.getFullYear() - 1911, t0.getFullYear() - 1910];
      var rn = await c.from(TABLE).select('roc_year,scope_key,note').in('roc_year', nys).eq('scope_type', 'case_notify').eq('is_done', false);
      var nrows = rn.error ? [] : (rn.data || []);
      if (nrows.length) {
        var nIds = nrows.map(function (r) { return parseInt(r.scope_key, 10); }).filter(function (x) { return !isNaN(x); });
        var rcs = nIds.length ? await c.from('course_schedules').select('id,course_date,course_name,plan_type,time_slot,actual_time_slot').in('id', nIds) : { data: [] };
        var cMap = {};
        (rcs.error ? [] : (rcs.data || [])).forEach(function (x) { cMap[String(x.id)] = x; });
        nrows.forEach(function (r) {
          var cs = cMap[String(r.scope_key)];
          if (!cs || cs.plan_type === '停課' || cs.plan_type === '提醒') return;
          var nt = {}; try { nt = JSON.parse(r.note || '{}') || {}; } catch (e) {}
          var dn = parseISO(cs.course_date);
          if (!dn || cs.course_date < tISO) return;
          var nLead = parseInt(nt.lead, 10); if (isNaN(nLead) || nLead < 1) nLead = 7;
          var days5 = diffDays(dn, t0);
          if (days5 > nLead) return;
          var nTime = cs.actual_time_slot || cs.time_slot || '';
          var nName = String(cs.course_name || '').replace('｜', ' - ');
          var nMsg = String(nt.msg || '').trim() || ('【上課時間異動】' + shortDate(dn) + ' ' + nName + (nTime ? ' 改為 ' + nTime + ' 上課' : '') + '，請長輩留意，謝謝！');
          items.push({
            key: 'casenotify:' + cs.id, kind: 'casenotify',
            level: days5 <= 2 ? 'urgent' : 'soon', sort: days5,
            title: '通知個案：' + shortDate(dn) + (nTime ? ' ' + nTime : '') + ' 上課時間異動' +
              (days5 === 0 ? '（今天）' : days5 === 1 ? '（明天）' : '（' + days5 + ' 天後）'),
            detail: nMsg,
            goLabel: '開啟行事曆', go: function () { goCalendar(cs.course_date); },
            doneLabel: '已通知個案',
            done: async function () {
              var res5 = await c.from(TABLE).update({ is_done: true, updated_at: new Date().toISOString() })
                .eq('roc_year', r.roc_year).eq('scope_type', 'case_notify').eq('scope_key', String(r.scope_key)).eq('task_key', 'notice');
              return res5.error ? { ok: false, error: res5.error.message } : { ok: true };
            },
            extra: [{ label: '複製通知內容', noRefresh: true, fn: function () { return copyText(nMsg); } }]
          });
        });
      }
    } catch (e) {}

    /* --- 0e. 課程提醒：要帶的東西、當天活動、集合（行事曆課程勾選，跟著課程日期走） --- */
    try {
      var rys = [t0.getFullYear() - 1911, t0.getFullYear() - 1910];
      var rr = await c.from(TABLE).select('roc_year,scope_key,note').in('roc_year', rys).eq('scope_type', 'course_remind').eq('is_done', false);
      var rrows = rr.error ? [] : (rr.data || []);
      if (rrows.length) {
        var rIds = rrows.map(function (r) { return parseInt(r.scope_key, 10); }).filter(function (x) { return !isNaN(x); });
        var rcs2 = rIds.length ? await c.from('course_schedules').select('id,course_date,course_name,plan_type,time_slot,actual_time_slot,instructor_name').in('id', rIds) : { data: [] };
        var cMap2 = {};
        (rcs2.error ? [] : (rcs2.data || [])).forEach(function (x) { cMap2[String(x.id)] = x; });
        rrows.forEach(function (r) {
          var cs = cMap2[String(r.scope_key)];
          if (!cs || cs.plan_type === '停課' || cs.plan_type === '提醒') return;
          var nt = {}; try { nt = JSON.parse(r.note || '{}') || {}; } catch (e) {}
          var rMsg = String(nt.msg || '').trim();
          if (!rMsg) return;
          var dn = parseISO(cs.course_date);
          if (!dn || cs.course_date < tISO) return;
          var rLead = parseInt(nt.lead, 10); if (isNaN(rLead) || rLead < 0) rLead = 3;
          var days6 = diffDays(dn, t0);
          if (days6 > rLead) return;
          var cName = String(cs.course_name || '').split('｜').pop();
          items.push({
            key: 'courseremind:' + cs.id, kind: 'courseremind',
            level: days6 <= 1 ? 'urgent' : 'soon', sort: days6,
            title: '課程提醒：' + shortDate(dn) + ' ' + cName + (cs.instructor_name ? '（' + cs.instructor_name + '）' : '') +
              (days6 === 0 ? '　今天' : days6 === 1 ? '　明天' : '　' + days6 + ' 天後'),
            detail: rMsg,
            goLabel: '開啟行事曆', go: function () { goCalendar(cs.course_date); },
            doneLabel: '已處理',
            done: async function () {
              var res6 = await c.from(TABLE).update({ is_done: true, updated_at: new Date().toISOString() })
                .eq('roc_year', r.roc_year).eq('scope_type', 'course_remind').eq('scope_key', String(r.scope_key)).eq('task_key', 'remind');
              return res6.error ? { ok: false, error: res6.error.message } : { ok: true };
            },
            extra: [{ label: '複製內容', noRefresh: true, fn: function () { return copyText(rMsg); } }]
          });
        });
      }
    } catch (e) {}

    /* --- 1 & 2. 行事曆（course_schedules） --- */
    try {
      var months = Math.max(0, Math.min(6, parseInt(S.instructorMonths, 10) || 0));
      var lead = Math.max(0, parseInt(S.calLeadDays, 10) || 0);
      var rangeEnd = addDays(t0, Math.max(lead, 0));
      if (months > 0) {
        var endM = new Date(t0.getFullYear(), t0.getMonth() + months, 0);
        if (endM > rangeEnd) rangeEnd = endM;
      }
      if (months > 0 || lead > 0) {
        var res = await c.from('course_schedules')
          .select('id,course_date,course_name,plan_type,instructor_name,time_slot')
          .gte('course_date', tISO).lte('course_date', toISO(rangeEnd))
          .order('course_date', { ascending: true }).order('id', { ascending: true });
        if (!res.error) {
          var rows = res.data || [];
          var flagFixed = (localStorage.getItem('lz_flag_care_fixed') === '1');
          // 1. 未指派講師（依月份彙整）
          if (months > 0) {
            var byMonth = {};
            rows.forEach(function (r) {
              if (!r || r.plan_type === '提醒') return;
              if (String(r.instructor_name || '').trim()) return;
              if (!flagFixed && r.plan_type === '關懷' && String(r.course_name || '').indexOf('關懷常態活動') === 0) return;
              var ym = String(r.course_date).slice(0, 7);
              (byMonth[ym] = byMonth[ym] || []).push(r);
            });
            Object.keys(byMonth).sort().forEach(function (ym) {
              var list = byMonth[ym];
              var first = parseISO(list[0].course_date);
              var days = diffDays(first, t0);
              var mNum = parseInt(ym.slice(5, 7), 10);
              var preview = list.slice(0, 4).map(function (r) {
                var dd = parseISO(r.course_date);
                return (dd.getMonth() + 1) + '/' + dd.getDate() + ' ' + String(r.course_name || '').replace('｜', ' - ');
              }).join('、') + (list.length > 4 ? ' …等' : '');
              items.push({
                key: 'ins:' + ym, kind: 'instructor',
                level: days <= 7 ? 'urgent' : 'soon', sort: days,
                title: mNum + ' 月有 ' + list.length + ' 堂課尚未指派講師',
                detail: '最近一堂：' + shortDate(first) + (days === 0 ? '（今天）' : '（' + days + ' 天後）') + '。' + preview,
                goLabel: '前往指派講師',
                go: function () { goCalendar(list[0].course_date, 'assign'); }
              });
            });
          }
          // 2. 行事曆提醒事項
          if (lead > 0) {
            var limit = addDays(t0, lead);
            rows.forEach(function (r) {
              if (!r || r.plan_type !== '提醒') return;
              var dd = parseISO(r.course_date);
              if (!dd || dd > limit) return;
              var days2 = diffDays(dd, t0);
              items.push({
                key: 'cal:' + r.id, kind: 'calendar',
                level: days2 <= 0 ? 'urgent' : 'soon', sort: days2,
                title: String(r.course_name || '行事曆提醒'),
                detail: shortDate(dd) + (days2 === 0 ? '（今天）' : '（' + days2 + ' 天後）') + (r.time_slot ? '。' + r.time_slot : ''),
                goLabel: '開啟行事曆',
                go: function () { goCalendar(r.course_date); },
                del: async function () {
                  var dr = await c.from('course_schedules').delete().eq('id', r.id);
                  return dr.error ? { ok: false, error: dr.error.message } : { ok: true };
                }
              });
            });
          }
        }
      }
    } catch (e) {}

    /* --- 3. 定期提醒 --- */
    try {
      var active = (cfg.tasks || []).filter(function (t) { return t && t.active !== false && parseISO(t.anchor); });
      if (active.length) {
        var maxLead = 0;
        active.forEach(function (t) { maxLead = Math.max(maxLead, parseInt(t.lead, 10) || 0); });
        var doneRows = await fetchDoneRows(active.map(function (t) { return t.id; }),
          toISO(addDays(t0, -LOOKBACK_DAYS - 7)), toISO(addDays(t0, maxLead + 7)));
        var views = await loadViews();
        active.forEach(function (t) {
          var lead2 = Math.max(0, parseInt(t.lead, 10) || 0);
          var anchor = parseISO(t.anchor);
          var floor = addDays(t0, -LOOKBACK_DAYS);
          if (anchor > floor) floor = anchor;
          var doneSet = {};
          doneRows.forEach(function (r) { if (r.task_key === t.id) doneSet[r.scope_key] = true; });
          var pending = occurrences(t, floor, addDays(t0, lead2)).filter(function (d) { return !doneSet[d]; });
          if (!pending.length) return;
          var latest = pending[pending.length - 1];
          var vw = views[t.id] || {};
          var moved = vw.occ === latest && !!parseISO(vw.to);   // 這一次改過提醒日期
          if (moved && vw.to > toISO(t0)) return;
          var ld = parseISO(moved ? vw.to : latest);
          var days3 = diffDays(ld, t0);
          var missed = pending.length - 1;
          var when = days3 < 0 ? '已逾期 ' + (-days3) + ' 天' : (days3 === 0 ? '今天到期' : days3 + ' 天後到期');
          var mustNow = !!t.must && days3 <= 0;   // 必辦：到期當天起（含逾期）導覽列閃爍
          items.push({
            key: 'rt:' + t.id + ':' + latest, kind: mustNow ? 'must' : 'recurring', pinned: mustNow,
            navLabel: mustNow ? mustLabel(t.label) : '',
            level: days3 <= 0 ? 'urgent' : 'soon', sort: days3,
            title: (mustNow ? '【必辦】' : '') + t.label,
            detail: shortDate(ld) + ' ' + when + '（' + cycleText(t) + (moved ? '，原訂 ' + shortDate(parseISO(latest)) : '') + '）' +
              (missed > 0 ? '，另有 ' + missed + ' 次更早的未完成' : '') + (t.note ? '。' + t.note : ''),
            goLabel: '',
            doneLabel: '已完成',
            done: async function () {
              var r = await markDone(t, latest);
              return r;
            },
            solo: !!vw.solo,
            setSolo: function (on) { return saveView(t, vw, { solo: on }); },
            move: function (iso) { return saveView(t, vw, { occ: latest, to: iso }); }
          });
        });
      }
    } catch (e) {}

    /* --- 4. 每月固定工作檢核 --- */
    try {
      var monthEnd = parseInt(S.monthEndDays, 10) || 0;
      var prevDays = parseInt(S.prevMonthDays, 10) || 0;
      var y = t0.getFullYear(), m = t0.getMonth() + 1, dd0 = t0.getDate();
      // 工作事項表：有勾「跳出提醒」的每月工作已個別提醒，這裡只彙整其餘項目
      var workList = null;
      try {
        var rw = await c.from(TABLE).select('note').eq('roc_year', 0).eq('scope_type', 'work_items').eq('scope_key', 'items');
        if (!rw.error && rw.data && rw.data.length) {
          var pw = JSON.parse(rw.data[0].note || '{}');
          var arrW = Array.isArray(pw) ? pw : (pw.items || []);
          workList = arrW.filter(function (t) { return t && t.freq === 'monthly' && t.active !== false && !t.remind; })
            .map(function (t) { return { key: t.id, label: t.label }; });
        }
      } catch (e) { workList = null; }
      var dim = daysInMonth(y, m);
      var checks = [];
      if (monthEnd > 0 && (dim - dd0) < monthEnd) checks.push({ y: y, m: m, prev: false, left: dim - dd0 });
      if (prevDays > 0 && dd0 <= prevDays) {
        var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
        checks.push({ y: py, m: pm, prev: true, left: 0 });
      }
      for (var i = 0; i < checks.length; i++) {
        var ck = checks[i], ry = ck.y - 1911;
        var r1 = await c.from(TABLE).select('task_key,is_done')
          .eq('roc_year', ry).eq('scope_type', 'monthly').eq('scope_key', 'M' + pad2(ck.m));
        if (r1.error) continue;
        var doneMap = {};
        (r1.data || []).forEach(function (r) { if (r.is_done) doneMap[r.task_key] = true; });
        var all, r2 = { data: [] };
        if (workList) all = workList.slice();
        else {
          all = MONTHLY_DEFAULTS.map(function (x) { return { key: x[0], label: x[1] }; });
          r2 = await c.from(TABLE).select('note')
            .eq('roc_year', ry).eq('scope_type', 'custom_tasks').eq('scope_key', 'items');
        }
        (r2.data || []).forEach(function (row) {
          try {
            var arr = JSON.parse(row.note || '[]');
            if (Array.isArray(arr)) arr.forEach(function (t) {
              if (t && t.group && String(t.group).indexOf('monthly_') === 0) all.push({ key: t.id, label: t.label });
            });
          } catch (e) {}
        });
        var undone = all.filter(function (x) { return !doneMap[x.key]; });
        if (!undone.length) continue;
        items.push({
          key: 'mon:' + ry + '-' + pad2(ck.m), kind: 'monthly',
          level: (ck.prev || ck.left <= 2) ? 'urgent' : 'soon', sort: ck.prev ? -1 : ck.left,
          title: ck.m + ' 月的每月工作還有 ' + undone.length + ' 項未勾選',
          detail: (ck.prev ? '上個月的項目，請補完成並勾選。' : '本月剩 ' + ck.left + ' 天。') +
            undone.slice(0, 5).map(function (x) { return x.label; }).join('、') + (undone.length > 5 ? ' …等' : ''),
          goLabel: '前往檢核表',
          go: function () { goChecklist('month'); }
        });
      }
    } catch (e) {}

    /* --- 5. 物品採購清單（supply_requests／supply_catalog；資料表未建立時略過） --- */
    try {
      var sr = await c.from('supply_requests').select('item_name,need_by,urgent,remind').eq('status', 'pending');
      // 雲端還沒加「提醒」欄位時：改讀舊欄位，所有待購都當作不提醒
      if (sr.error && /remind/i.test(sr.error.message || '')) {
        sr = await c.from('supply_requests').select('item_name,need_by,urgent').eq('status', 'pending');
      }
      var sc = await c.from('supply_catalog').select('name,cycle_days,last_bought');
      if (!sr.error) {
        var allPend = sr.data || [];
        var pend = allPend.filter(function (x) { return x.remind === true; });   // 只提醒有勾「提醒」的
        var soonLimit = toISO(addDays(t0, 3));
        var hot = pend.filter(function (x) { return x.urgent || (x.need_by && x.need_by <= soonLimit); });
        var pendNames = {};
        allPend.forEach(function (x) { pendNames[x.item_name] = true; });   // 已在待購清單的不再提醒補貨
        var dueCat = sc.error ? [] : (sc.data || []).filter(function (x) {
          var cyc = parseInt(x.cycle_days, 10) || 0;
          var lb = parseISO(x.last_bought);
          return cyc > 0 && lb && !pendNames[x.name] && toISO(addDays(lb, cyc)) <= soonLimit;
        });
        if (pend.length) {
          // 急用或 3 天內要用的排前面並列為「立即處理」，其餘列在「即將到來」
          var overdue = hot.some(function (x) { return x.urgent || (x.need_by && x.need_by <= tISO); });
          var showList = hot.concat(pend.filter(function (x) { return hot.indexOf(x) < 0; }));
          items.push({
            key: 'sup:need:' + tISO + ':' + pend.length, kind: 'supply',
            level: overdue ? 'urgent' : 'soon', sort: hot.length ? 0 : 5,
            title: hot.length ? '有 ' + pend.length + ' 項要買的東西，其中 ' + hot.length + ' 項急用或快要用到' : '有 ' + pend.length + ' 項要買的東西還沒買',
            detail: showList.slice(0, 6).map(function (x) { return x.item_name + (x.urgent ? '（急）' : ''); }).join('、') +
              (showList.length > 6 ? ' …等' : ''),
            goLabel: '開啟待購清單',
            go: function () { location.href = '物品採購清單.html'; }
          });
        }
        if (dueCat.length) {
          items.push({
            key: 'sup:due:' + dueCat.map(function (x) { return x.name; }).sort().join(','), kind: 'supply',
            level: 'soon', sort: 1,
            title: dueCat.length + ' 項常購物品該補貨了',
            detail: dueCat.slice(0, 6).map(function (x) { return x.name; }).join('、') + (dueCat.length > 6 ? ' …等' : '') + '。到採購清單點一下即可加入待購',
            goLabel: '前往補貨',
            go: function () { location.href = '物品採購清單.html'; }
          });
        }
      }
    } catch (e) {}

    /* --- 6. 設備報修（repair_tickets；資料表未建立時略過） --- */
    try {
      var REP_STATUS = ['reported', 'contacted', 'repairing', 'done'];
      var rt = await c.from('repair_tickets').select('equipment,report_date,urgency,status,cost,receipt_ok,remind')
        .in('status', REP_STATUS);
      // 雲端還沒加「提醒追蹤」欄位時：改讀舊欄位，所有報修都當作不提醒（只保留收據提醒）
      if (rt.error && /remind/i.test(rt.error.message || '')) {
        rt = await c.from('repair_tickets').select('equipment,report_date,urgency,status,cost,receipt_ok')
          .in('status', REP_STATUS);
      }
      if (!rt.error) {
        // 只追蹤有勾「提醒追蹤」的報修；沒勾的只做記錄
        var openT = (rt.data || []).filter(function (x) { return x.status !== 'done' && x.remind === true; });
        var needAct = openT.filter(function (x) {
          var rd = parseISO(x.report_date);
          return x.urgency === 'high' || x.status === 'reported' || (rd && diffDays(t0, rd) > 7);
        });
        if (needAct.length) {
          var hasHigh = needAct.some(function (x) { return x.urgency === 'high'; });
          var oldest = needAct.reduce(function (m, x) { return !m || x.report_date < m ? x.report_date : m; }, '');
          items.push({
            key: 'rep:open:' + tISO + ':' + needAct.length, kind: 'repair',
            level: hasHigh || diffDays(t0, parseISO(oldest)) > 7 ? 'urgent' : 'soon', sort: 0,
            title: needAct.length + ' 件設備報修需要追蹤' + (hasHigh ? '（含緊急）' : ''),
            detail: needAct.slice(0, 5).map(function (x) {
              return x.equipment + '（' + (x.status === 'reported' ? '尚未聯絡廠商' : '已 ' + diffDays(t0, parseISO(x.report_date)) + ' 天') + '）';
            }).join('、') + (needAct.length > 5 ? ' …等' : ''),
            goLabel: '開啟報修記錄',
            go: function () { location.href = '設備報修記錄.html'; }
          });
        }
        var noRcpt = (rt.data || []).filter(function (x) { return x.status === 'done' && !x.receipt_ok && (parseFloat(x.cost) || 0) > 0; });
        if (noRcpt.length) {
          items.push({
            key: 'rep:rcpt:' + noRcpt.length, kind: 'repair', level: 'soon', sort: 1,
            title: noRcpt.length + ' 件已修好的設備還沒拿到收據',
            detail: noRcpt.slice(0, 5).map(function (x) { return x.equipment; }).join('、') + '。拿到後請到維修履歷按「編輯」勾選收據已收',
            goLabel: '開啟維修履歷',
            go: function () { location.href = '設備報修記錄.html#history'; }
          });
        }
      }
    } catch (e) {}

    /* --- 7. 待辦備忘：已到期的跳出；明天的先列在「即將到來」 --- */
    try {
      var memos = await listMemos();
      var tmrISO = toISO(addDays(t0, 1));
      // 工作清單：截止日快到或已過；今天安排的進度
      var tasks = memos.filter(function (m) { return m.kind === 'task'; });
      tasks.forEach(function (m) {
        // 必辦的工作：有設截止日則「截止日當天起」才閃爍；未設截止日但勾「今天要做」則今天閃爍（與「提醒」統一邏輯）
        var taskMustDue = m.deadline ? (m.deadline <= tISO) : (m.plan === tISO);
        if (m.must && taskMustDue) {
          items.push({
            key: 'must:' + m.id, kind: 'must', pinned: true, memoId: m.id, memoDue: false,
            level: 'urgent', sort: -50, navLabel: mustLabel(m.text),
            title: '【必辦】' + m.text,
            detail: '工作清單' + (m.deadline ? '・截止 ' + shortDate(parseISO(m.deadline)) : '・今天要做') + (m.detail ? '。' + m.detail : ''),
            doneLabel: '已完成', done: function () { return setMemoDone(m, true); },
            del: function () { return removeMemo(m.id); },
            solo: m.solo, setSolo: function (on) { return soloMemo(m, on); }, move: function (iso) { return moveMemo(m, iso); },
            goLabel: '打開工作清單', go: function () { location.href = MEMO_PAGE; }
          });
          return;
        }
        if (!m.deadline || m.deadline > tmrISO) return;
        var dl = parseISO(m.deadline);
        if (!dl) return;
        var dd2 = diffDays(dl, t0);
        items.push({
          key: 'task:' + m.id, kind: 'memo', memoId: m.id, memoDue: false,
          level: dd2 <= 0 ? 'urgent' : 'soon', sort: dd2,
          title: m.text,
          detail: '工作清單・截止 ' + shortDate(dl) + (dd2 < 0 ? '（已過 ' + (-dd2) + ' 天）' : dd2 === 0 ? '（今天截止）' : '（明天截止）') + (m.detail ? '。' + m.detail : ''),
          doneLabel: '已完成', done: function () { return setMemoDone(m, true); },
          del: function () { return removeMemo(m.id); },
          move: function (iso) { return moveMemo(m, iso); },
          goLabel: '打開工作清單', go: function () { location.href = MEMO_PAGE; }
        });
      });
      var planned = tasks.filter(function (m) { return m.plan === tISO; }).sort(function (a, b) { return a.order - b.order; });
      var leftover = tasks.filter(function (m) { return m.plan && m.plan < tISO; });
      if (planned.length) {
        items.push({
          key: 'plan:' + tISO + ':' + planned.length, kind: 'plan', level: 'soon', sort: 0,
          title: '今天安排的工作還有 ' + planned.length + ' 項',
          detail: planned.slice(0, 5).map(function (m, i) { return (i + 1) + '. ' + m.text; }).join('　') + (planned.length > 5 ? ' …' : '') +
            (leftover.length ? '。另有 ' + leftover.length + ' 項之前排的還沒做完' : ''),
          goLabel: '打開今天安排', go: function () { location.href = MEMO_PAGE; }
        });
      }
      // 今天還沒安排工作順序：不提醒（避免提醒視窗太亂）
      memos.forEach(function (m) {
        if (m.kind !== 'memo' || !m.date) return;
        var due = memoIsDue(m);
        if (!due && m.date > tmrISO) return;
        var md = parseISO(m.date);
        if (!md) return;
        var dd = diffDays(md, t0);
        if (m.must && due) {
          items.push({
            key: 'must:' + m.id, kind: 'must', pinned: true, memoId: m.id, memoDue: true,
            level: 'urgent', sort: -50 + dd, navLabel: mustLabel(m.text),
            title: '【必辦】' + m.text,
            detail: '備忘錄・' + shortDate(md) + (m.time ? ' ' + m.time : '') + (dd < 0 ? '（已過 ' + (-dd) + ' 天）' : dd === 0 ? '（今天到期）' : '（還有 ' + dd + ' 天到期）') + (m.detail ? '。' + m.detail : ''),
            doneLabel: '已完成', done: function () { return setMemoDone(m, true); },
            del: function () { return removeMemo(m.id); },
            solo: m.solo, setSolo: function (on) { return soloMemo(m, on); }, move: function (iso) { return moveMemo(m, iso); }
          });
          return;
        }
        var whenTxt = dd < 0 ? '（已過 ' + (-dd) + ' 天）' : dd === 0 ? '（今天）' : dd === 1 ? '（明天）' : '（還有 ' + dd + ' 天到期）';
        items.push({
          key: 'memo:' + m.id + (due ? '' : ':pre'), kind: 'memo', memoId: m.id, memoDue: due,
          level: due ? 'urgent' : 'soon', sort: dd,
          title: m.text,
          detail: '備忘錄・' + shortDate(md) + (m.time ? ' ' + m.time : '') + whenTxt + (m.detail ? '。' + m.detail : ''),
          doneLabel: '已完成',
          done: function () { return setMemoDone(m, true); },
          del: function () { return removeMemo(m.id); },
          move: function (iso) { return moveMemo(m, iso); },
          extra: due && !m.lead ? [{ label: '明天再提醒', fn: function () { m.date = tmrISO; m.time = ''; return saveMemo(m); } }] : []
        });
      });
    } catch (e) {}

    var RANK = { yanhuan: -3, holiday: -2.5, must: -2, line: -1.5, casenotify: -1.4, courseremind: -1.3, memo: -1, plan: -0.5, instructor: 0, calendar: 1, repair: 2, supply: 3, recurring: 4, monthly: 5 };
    items.sort(function (a, b) {
      var la = a.level === 'urgent' ? 0 : 1, lb = b.level === 'urgent' ? 0 : 1;
      return la - lb || (RANK[a.kind] - RANK[b.kind]) || (b.solo ? 1 : 0) - (a.solo ? 1 : 0) || a.sort - b.sort;
    });
    return { items: items, cfg: cfg };
  }

  /* ========== 未來會跳出的提醒（提醒管理.html 用） ========== */
  // 回傳明天起 days 天內「開始提醒日」會到的提醒：{ from, date, type, title, detail, pinned, where, url }
  // 今天已經在提醒的由 collect() 提供；某一種讀取失敗時把原因放進 errors，畫面要顯示出來
  function calUrl(iso) { var d = parseISO(iso); return CAL_PAGE + '?roc=' + (d.getFullYear() - 1911) + '&month=' + (d.getMonth() + 1); }
  async function forecast(days) {
    var out = [], errors = [];
    var cfg = await loadConfig(), S = cfg.settings, c = await getClient();
    if (!c) return { items: out, errors: ['尚未連線資料庫'] };
    var t0 = today0(), end = addDays(t0, days);
    function num(k) { var v = parseInt(S[k], 10); return isNaN(v) || v < 0 ? DEFAULT_SETTINGS[k] : v; }
    function add(from, date, o) {
      if (!from || !date || from <= t0 || from > end) return;
      o.from = toISO(from); o.date = toISO(date); out.push(o);
    }
    async function part(name, fn) { try { await fn(); } catch (e) { errors.push(name + '：' + ((e && e.message) || e)); } }
    function ok(r) { if (r.error) throw new Error(r.error.message); return r.data || []; }
    // 雲端一次最多回傳 1000 筆，分批讀完，才不會漏掉後面的課
    async function readAll(make) {
      var all = [], n = 0, got;
      do { got = ok(await make().range(n, n + 999)); all = all.concat(got); n += 1000; } while (got.length === 1000);
      return all;
    }
    var courses = null;
    await part('行事曆', async function () {
      courses = await readAll(function () {
        return c.from('course_schedules').select('id,course_date,course_name,plan_type,instructor_name,time_slot')
          .gte('course_date', toISO(addDays(t0, -150))).lte('course_date', toISO(addDays(end, 150)))
          .order('course_date', { ascending: true }).order('id', { ascending: true });
      });
    });
    function cname(r) { return String(r.course_name || '').replace('｜', ' - '); }

    if (courses) {
      var yh = courses.filter(isYanhuan), seenDay = {};
      yh.forEach(function (r) {
        if (seenDay[r.course_date]) return; seenDay[r.course_date] = true;
        var d = parseISO(r.course_date);
        add(d, d, { type: '延緩出席率', title: '確認平台出席率有登錄', detail: cname(r), pinned: true, where: '行事曆', url: calUrl(r.course_date) });
      });
      await part('延緩前後測', async function () {
        var dn = {};
        ok(await c.from(TABLE).select('scope_key,task_key,is_done').eq('roc_year', 0).eq('scope_type', YH_TEST_SCOPE))
          .forEach(function (r) { if (r.is_done) dn[r.scope_key + '|' + r.task_key] = true; });
        yhGroups(yh).forEach(function (g) {
          var fd = parseISO(g.first), ld = parseISO(g.last), k = g.first + '|' + g.base.slice(0, 100);
          if (!dn['pre:' + k]) add(addDays(fd, -num('yhPreDays')), fd, { type: '延緩前測', title: '延緩前測：' + g.base, detail: '第一堂 ' + shortDate(fd) + ' 前要完成', pinned: true, where: '行事曆', url: calUrl(g.first) });
          if (!dn['post:' + k]) add(ld, addDays(ld, num('yhPostDays')), { type: '延緩後測', title: '延緩後測：' + g.base, detail: '最後一堂 ' + shortDate(ld) + '（目前行事曆排到這天，共 ' + g.n + ' 堂）', pinned: true, where: '行事曆', url: calUrl(g.last) });
        });
      });
      var lead = num('lineLeadDays');
      if (lead > 0) await part('LINE 通知講師', async function () {
        var up = courses.filter(function (r) {
          var d = parseISO(r.course_date);
          return d && d > t0 && d <= addDays(end, lead) && r.plan_type !== '提醒' && instOf(r);
        });
        if (!up.length) return;
        var chg = {}, dn = {};
        ok(await c.from(TABLE).select('scope_key,note').eq('scope_type', 'course_change')
          .in('roc_year', [t0.getFullYear() - 1911, t0.getFullYear() - 1910]))
          .forEach(function (r) { try { chg[r.scope_key] = JSON.parse(r.note || '{}'); } catch (e) {} });
        (await readAll(function () { return c.from(TABLE).select('scope_key,task_key,is_done').eq('roc_year', 0).eq('scope_type', LINE_SCOPE).order('scope_key').order('task_key'); }))
          .forEach(function (r) { if (r.is_done) dn[r.scope_key + '|' + r.task_key] = true; });
        up.forEach(function (r) {
          var why = lineReason(r, courses, chg[String(r.id)] || null);
          if (!why || dn[String(r.id) + '|' + lineTaskKey(r)]) return;
          var d = parseISO(r.course_date);
          add(addDays(d, -lead), d, { type: 'LINE 通知講師', title: '通知 ' + instOf(r).replace(/老師$/, '') + ' 老師' + (r.plan_type === '停課' ? '停課' : '來上課') + '：' + cname(r), detail: why, where: '行事曆', url: calUrl(r.course_date) });
        });
      });
      var cl = num('calLeadDays');
      if (cl > 0) courses.forEach(function (r) {
        if (r.plan_type !== '提醒') return;
        var d = parseISO(r.course_date);
        add(addDays(d, -cl), d, { type: '行事曆提醒', title: r.course_name || '行事曆提醒', detail: r.time_slot || '', where: '行事曆', url: calUrl(r.course_date) });
      });
      var im = num('instructorMonths');
      if (im > 0) {
        var flagFixed = localStorage.getItem('lz_flag_care_fixed') === '1', byM = {};
        courses.forEach(function (r) {
          if (r.plan_type === '提醒' || instOf(r)) return;
          if (!flagFixed && r.plan_type === '關懷' && String(r.course_name || '').indexOf('關懷常態活動') === 0) return;
          var ym = String(r.course_date).slice(0, 7); (byM[ym] = byM[ym] || []).push(r);
        });
        Object.keys(byM).forEach(function (ym) {
          var d = parseISO(byM[ym][0].course_date);
          add(new Date(d.getFullYear(), d.getMonth() - im + 1, 1), d, { type: '未指派講師', title: (d.getMonth() + 1) + ' 月有 ' + byM[ym].length + ' 堂課尚未指派講師', detail: '最近一堂 ' + shortDate(d) + ' ' + cname(byM[ym][0]), where: '行事曆', url: calUrl(byM[ym][0].course_date) + '#assign' });
        });
      }
      // 行事曆單堂課勾選的提醒、上課時間異動通知個案
      await part('課程提醒', async function () {
        var map = {}; courses.forEach(function (r) { map[String(r.id)] = r; });
        ok(await c.from(TABLE).select('scope_type,scope_key,note').in('scope_type', ['course_remind', 'case_notify']).eq('is_done', false)
          .in('roc_year', [t0.getFullYear() - 1911, t0.getFullYear() - 1910])).forEach(function (r) {
          var cs = map[String(r.scope_key)];
          if (!cs || cs.plan_type === '停課' || cs.plan_type === '提醒') return;
          var nt = {}; try { nt = JSON.parse(r.note || '{}') || {}; } catch (e) {}
          var isC = r.scope_type === 'course_remind', d = parseISO(cs.course_date), l = parseInt(nt.lead, 10);
          if (isC && !String(nt.msg || '').trim()) return;
          if (isC ? (isNaN(l) || l < 0) : (isNaN(l) || l < 1)) l = isC ? 3 : 7;
          add(addDays(d, -l), d, { type: isC ? '課程提醒' : '通知個案', title: (isC ? '' : '上課時間異動，通知個案：') + cname(cs), detail: String(nt.msg || ''), where: '行事曆', url: calUrl(cs.course_date) });
        });
      });
    }

    var hl = num('holidayLead');
    if (hl > 0) await part('國定假日', async function () {
      var o = await loadOffice(c, addDays(t0, -21), addDays(end, hl * 2 + 40));
      if (o.error) throw new Error(o.error);
      var miss = missingOfficeYears(o, t0, end);
      if (miss.length) errors.push(miss.join('、') + ' 年的政府辦公日曆還沒匯入，那一年的國定假日不會提醒；請到「年度課程安排行事曆」匯入');
      var told = {};
      ok(await c.from(TABLE).select('scope_key,is_done').eq('roc_year', 0).eq('scope_type', HOL_SCOPE))
        .forEach(function (r) { if (r.is_done) told[r.scope_key] = true; });
      holidayBlocks(o, addDays(t0, 1), addDays(end, hl * 2 + 14), hl).forEach(function (b) {
        if (told[toISO(b.first)]) return;
        var tx = holidayText(b);
        add(b.from, b.first, { type: '國定假日', title: '告知長輩放假：' + tx.when + ' ' + tx.names, detail: shortDate(b.back) + ' 恢復上課', pinned: true, where: '行事曆', url: calUrl(toISO(b.first)) });
      });
    });

    await part('定期工作', async function () {
      var act = (cfg.tasks || []).filter(function (t) { return t && t.active !== false && parseISO(t.anchor); });
      if (!act.length) return;
      var maxL = act.reduce(function (m, t) { return Math.max(m, parseInt(t.lead, 10) || 0); }, 0), dn = {};
      ok(await c.from(TABLE).select('scope_key,task_key').eq('scope_type', 'recurring_done').eq('is_done', true)
        .gte('scope_key', toISO(addDays(t0, -LOOKBACK_DAYS))).lte('scope_key', toISO(addDays(end, maxL))))
        .forEach(function (r) { dn[r.scope_key + '|' + r.task_key] = true; });
      var vws = await loadViews();
      act.forEach(function (t) {
        var v = vws[t.id] || {}, vd = v.occ ? parseISO(v.to) : null;
        if (vd && vd > t0 && !dn[v.occ + '|' + t.id]) {
          add(vd, vd, { type: '定期工作', title: t.label, detail: cycleText(t) + '，原訂 ' + shortDate(parseISO(v.occ)) + (t.note ? '。' + t.note : ''), pinned: !!t.must, where: '工作檢核', url: CHK_PAGE + ':all' });
        }
        var l = Math.max(0, parseInt(t.lead, 10) || 0);
        occurrences(t, addDays(t0, 1), addDays(end, l)).forEach(function (iso) {
          if (dn[iso + '|' + t.id] || (vd && vd > t0 && v.occ === iso)) return;
          var d = parseISO(iso);
          add(addDays(d, -l), d, { type: '定期工作', title: t.label, detail: cycleText(t) + (t.note ? '。' + t.note : ''), pinned: !!t.must, where: '工作檢核', url: CHK_PAGE + ':all' });
        });
      });
    });
    var me = num('monthEndDays');
    if (me > 0) for (var y = t0.getFullYear(), m = t0.getMonth() + 1, k = 0; k <= Math.ceil(days / 28) + 1; k++) {
      var last = new Date(y, m + k, 0);
      add(addDays(last, 1 - me), last, { type: '每月工作', title: (last.getMonth() + 1) + ' 月的每月工作還沒勾完的，彙整提醒', detail: '都勾完就不會跳出', where: '工作檢核', url: CHK_PAGE + ':month' });
    }
    await part('備忘錄', async function () {
      ok(await c.from(TABLE).select('scope_key,task_label,is_done,note').eq('roc_year', 0).eq('scope_type', MEMO_SCOPE)).map(memoFromRow).forEach(function (x) {
        if (x.done || x.kind === 'idea') return;
        var d = parseISO(x.kind === 'task' ? x.deadline : x.date);
        if (!d) return;
        add(addDays(d, -Math.max(1, x.lead || 0)), d, { type: x.kind === 'task' ? '工作清單' : '備忘錄', title: x.text, detail: (x.kind === 'memo' && x.time ? x.time + ' ' : '') + (x.detail || ''), pinned: x.must, where: '備忘錄', url: MEMO_PAGE });
      });
    });
    out.sort(function (a, b) { return a.from.localeCompare(b.from) || a.date.localeCompare(b.date) || (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
    return { items: out, errors: errors };
  }

  /* ========== 畫面 ========== */
  var CSS = [
    '#lz-remind-overlay{display:none;position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:1200;align-items:flex-start;justify-content:center;padding:70px 14px 20px 14px;overflow-y:auto}',
    '#lz-remind-overlay.open{display:flex}',
    '#lz-remind-overlay,#lz-remind-overlay *{box-sizing:border-box;font-family:"Microsoft JhengHei",sans-serif}',
    '#lz-remind-box{background:#fff;border-radius:10px;width:100%;max-width:640px;box-shadow:0 12px 32px rgba(0,0,0,.3);overflow:hidden}',
    '#lz-remind-box .rm-head{display:flex;justify-content:space-between;align-items:center;background:#2c5e4f;color:#fff;padding:12px 18px}',
    '#lz-remind-box .rm-head h3{margin:0;font-size:1.08rem}',
    '#lz-remind-box .rm-close{background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:5px;padding:5px 12px;cursor:pointer;font-weight:bold}',
    '#lz-remind-box .rm-body{padding:14px 18px;max-height:60vh;overflow-y:auto}',
    '#lz-remind-box .rm-group{font-size:.84rem;font-weight:bold;color:#64748b;margin:10px 0 6px 0}',
    '#lz-remind-box .rm-group:first-child{margin-top:0}',
    '#lz-remind-box .rm-item{border:1px solid #e2e8f0;border-left:5px solid #f59e0b;border-radius:6px;padding:10px 12px;margin-bottom:8px;background:#fffbeb}',
    '#lz-remind-box .rm-item.urgent{border-left-color:#dc2626;background:#fef2f2}',
    '#lz-remind-box .rm-title{font-weight:bold;color:#1e293b;font-size:.96rem}',
    '#lz-remind-box .rm-detail{font-size:.86rem;color:#475569;margin-top:3px;line-height:1.5}',
    '#lz-remind-box .rm-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}',
    '#lz-remind-box .rm-btn{border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:5px;padding:4px 11px;font-size:.84rem;font-weight:bold;cursor:pointer}',
    '#lz-remind-box .rm-btn:hover{background:#f1f5f9}',
    '#lz-remind-box .rm-btn.primary{background:#2c5e4f;border-color:#2c5e4f;color:#fff}',
    '#lz-remind-box .rm-btn.primary:hover{background:#1e4237}',
    '#lz-remind-box .rm-btn.danger{border-color:#fecaca;color:#b91c1c;background:#fff}',
    '#lz-remind-box .rm-btn.danger:hover{background:#fee2e2}',
    '#lz-remind-box .rm-empty{text-align:center;color:#64748b;padding:26px 8px}',
    '#lz-remind-box .rm-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid #e2e8f0;padding:10px 18px;background:#f8fafc;font-size:.84rem;color:#64748b}',
    '#lz-remind-box .rm-foot a{color:#2c5e4f;font-weight:bold;text-decoration:none}',
    '#lz-memo-fab{position:fixed;right:18px;bottom:18px;z-index:1100;border:none;border-radius:999px;background:#b45309;color:#fff;font-family:"Microsoft JhengHei",sans-serif;font-weight:bold;font-size:.95rem;padding:11px 18px;box-shadow:0 6px 18px rgba(0,0,0,.28);cursor:pointer}',
    '#lz-memo-fab:hover{background:#92400e}',
    '#lz-memo-ov{display:none;position:fixed;inset:0;background:rgba(35,48,61,.42);z-index:1250;align-items:flex-start;justify-content:center;padding:64px 12px 20px;overflow-y:auto}',
    '#lz-memo-ov.open{display:flex}',
    '#lz-memo-ov,#lz-memo-ov *{box-sizing:border-box;font-family:"Microsoft JhengHei","微軟正黑體","PingFang TC",sans-serif}',
    '#lz-memo-box{--k:#b45309;--k-bg:#fffbeb;--k-tint:#fef3c7;--k-border:#fcd34d;--k-list:#fdf6e7;background:var(--k-bg);border-radius:16px;width:100%;max-width:500px;box-shadow:0 18px 40px rgba(35,48,61,.3);overflow:hidden;border:2px solid var(--k-border);border-top:6px solid var(--k);transition:background .18s,border-color .18s}',
    '#lz-memo-box[data-kind=task]{--k:#0284c7;--k-bg:#f0f9ff;--k-tint:#e0f2fe;--k-border:#7dd3fc;--k-list:#e6f4fd}',
    '#lz-memo-box[data-kind=idea]{--k:#0f766e;--k-bg:#f0fdfa;--k-tint:#ccfbf1;--k-border:#5eead4;--k-list:#e6f7f4}',
    '#lz-memo-box .mm-head{display:flex;align-items:center;gap:8px;padding:11px 16px;background:var(--k-tint);color:var(--k);border-bottom:1px solid var(--k-border);transition:background .18s}',
    '#lz-memo-box .mm-head b{font-size:1.02rem;letter-spacing:.05em;display:inline-flex;align-items:center;gap:6px}',
    '#lz-memo-box .mm-mode-pill{font-size:.78rem;padding:2px 9px;border-radius:999px;background:var(--k);color:#fff;font-weight:bold;letter-spacing:.04em}',
    '#lz-memo-box .mm-head a{margin-left:auto;color:var(--k);font-size:.84rem;text-decoration:none;font-weight:bold}',
    '#lz-memo-box .mm-head a:hover{text-decoration:underline}',
    '#lz-memo-box .mm-x{border:1px solid var(--k-border);background:#fff;color:#475569;border-radius:999px;padding:3px 11px;font-size:.8rem;cursor:pointer;font-weight:bold}',
    '#lz-memo-box .mm-x:hover{background:#f8fafc}',
    '#lz-memo-box .mm-body{padding:12px 16px 6px;display:flex;flex-direction:column;gap:9px}',
    '#lz-memo-box .mm-seg{display:flex;background:rgba(15,23,42,.07);border-radius:999px;padding:3px;gap:3px}',
    '#lz-memo-box .mm-seg button{flex:1;border:none;background:transparent;border-radius:999px;padding:7px 6px;font-size:.9rem;font-weight:bold;color:#475569;cursor:pointer;transition:all .15s}',
    '#lz-memo-box .mm-seg button:hover:not(.on){background:rgba(255,255,255,.55);color:#1e293b}',
    '#lz-memo-box .mm-seg button.on{background:var(--k);color:#fff;box-shadow:0 2px 6px rgba(15,23,42,.18)}',
    '#lz-memo-box textarea{width:100%;min-height:84px;padding:10px 12px;border:1.5px solid var(--k-border);border-left:5px solid var(--k);border-radius:10px;font-size:16px;line-height:1.5;resize:vertical;background:#fff;color:#1e293b}',
    '#lz-memo-box textarea:focus{outline:none;border-color:var(--k);box-shadow:0 0 0 3px var(--k-tint)}',
    '#lz-memo-box .mm-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.88rem;color:#334155}',
    '#lz-memo-box .mm-lbl{font-weight:bold;color:var(--k);margin-right:2px}',
    '#lz-memo-box .mm-hint{font-size:.78rem;color:#64748b}',
    '#lz-memo-box .mm-chk{display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:bold;color:#1e293b;margin-right:8px}',
    '#lz-memo-box .mm-must{color:#be123c}',
    '#lz-memo-box .mm-chip{border:1px solid var(--k-border);background:#fff;border-radius:999px;padding:5px 12px;font-size:.86rem;font-weight:bold;cursor:pointer;color:#334155;transition:all .12s}',
    '#lz-memo-box .mm-chip:hover:not(.on){background:var(--k-tint)}',
    '#lz-memo-box .mm-chip.on{background:var(--k);border-color:var(--k);color:#fff}',
    '#lz-memo-box input[type=date],#lz-memo-box input[type=time]{padding:5px 8px;border:1px solid var(--k-border);border-radius:8px;font-size:16px;background:#fff;color:#1e293b}',
    '#lz-memo-box .mm-foot{display:flex;gap:8px;padding:8px 16px 14px;align-items:center}',
    '#lz-memo-box .mm-msg{margin-right:auto;font-size:.84rem;color:#0f766e;font-weight:bold}',
    '#lz-memo-box .mm-msg.err{color:#be123c}',
    '#lz-memo-box .mm-btn{border:none;border-radius:999px;padding:8px 22px;font-weight:bold;cursor:pointer;font-size:.92rem;box-shadow:0 2px 6px rgba(15,23,42,.15)}',
    '#lz-memo-box .mm-btn.primary{background:var(--k);color:#fff}',
    '#lz-memo-box .mm-btn:disabled{opacity:.6}',
    '#lz-memo-box .mm-list-wrap{background:var(--k-list);border-top:1px solid var(--k-border);padding:10px 12px 12px;transition:background .18s}',
    '#lz-memo-box .mm-list-head{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;font-weight:bold;color:#4a5866;padding:0 4px 6px;letter-spacing:.04em}',
    '#lz-memo-box .mm-list-head a{color:#3b5f80;text-decoration:none;font-weight:normal}',
    '#lz-memo-box #mm-list{display:flex;flex-direction:column;gap:5px;max-height:38vh;overflow-y:auto}',
    '#lz-memo-box .mm-item{display:flex;align-items:flex-start;gap:8px;background:#f2f5f7;border-radius:9px;padding:7px 10px;cursor:pointer;transition:opacity .3s,background .3s}',
    '#lz-memo-box .mm-item input{width:17px;height:17px;margin-top:2px;accent-color:#3b5f80;flex:none;cursor:pointer}',
    '#lz-memo-box .mm-item.new{background:#fbf6d9;box-shadow:inset 3px 0 0 #c9a227}',
    '#lz-memo-box .mm-item.gone{opacity:.25}',
    '#lz-memo-box .mm-tag{flex:none;font-size:.7rem;font-weight:bold;padding:1px 7px;border-radius:999px;margin-top:2px;background:#f0e5d4;color:#7a5a33}',
    '#lz-memo-box .k-task .mm-tag{background:#e0f2fe;color:#0369a1}',
    '#lz-memo-box .k-idea .mm-tag{background:#ccfbf1;color:#0f766e}',
    '#lz-memo-box .mm-txt{flex:1;min-width:0;font-size:.9rem;color:#23303d;word-break:break-word;white-space:pre-wrap}',
    '#lz-memo-box .mm-txt small{display:block;font-size:.74rem;color:#7c8a98;margin-top:1px}',
    '#lz-memo-box .mm-musttag{font-size:.7rem;background:#a14450;color:#fff;border-radius:999px;padding:0 6px;margin-right:4px}',
    '#lz-memo-box .mm-empty{font-size:.84rem;color:#7c8a98;padding:6px 4px}',
    '#lz-memo-box .mm-seg .mm-n{font-weight:normal;font-size:.76rem;margin-left:4px;opacity:.75}',
    '#lz-memo-box .mm-saved{display:block;font-size:.74rem;color:#3f7a5f;font-weight:bold;margin-top:1px}',
    '#lz-memo-box .mm-msg.ok{color:#3f7a5f}',
    '@media (max-width:600px){#lz-memo-ov{padding:10px 8px}#lz-memo-box .mm-key{display:none}}',
    /* 導覽列閃爍提醒（延緩課程出席率未確認等常駐提醒） */
    '@keyframes lzPinBlink{0%,100%{background:#b91c1c;box-shadow:0 0 0 0 rgba(185,28,28,.55)}50%{background:#f97316;box-shadow:0 0 0 6px rgba(249,115,22,0)}}',
    '#lz-nav #lz-pin-alert{background:#b91c1c!important;border-color:#b91c1c!important;color:#fff!important;font-weight:700;animation:lzPinBlink 1.1s ease-in-out infinite!important}',
    '#lz-nav #lz-pin-alert:hover{animation-play-state:paused;background:#991b1b;color:#fff}',
    '#lz-nav #lz-pin-alert.is-paused{background:#64748b!important;border-color:#64748b!important;animation:none!important;opacity:.9}',
    '#lz-nav #lz-pin-alert.is-paused:hover{background:#475569!important;opacity:1}',
    '#lz-nav #lz-remind-btn{animation:none!important}',
    '#lz-remind-box .rm-pause{display:flex;flex-direction:column;gap:5px;padding:10px 18px;background:#f1f5f9;border-bottom:1px solid #cbd5e1}',
    '#lz-remind-box .rm-pause.active{background:#ecfdf5;border-bottom-color:#a7f3d0}',
    '#lz-remind-box .rm-pause.empty{display:none}',
    '#lz-remind-box .rm-pause-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '#lz-remind-box .rm-pause-lbl{font-size:.86rem;font-weight:bold;color:#334155}',
    '#lz-remind-box .rm-pause-opt{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font-size:.86rem;font-weight:bold;cursor:pointer;user-select:none;transition:background .12s,border-color .12s,color .12s}',
    '#lz-remind-box .rm-pause-opt:hover{border-color:#2c5e4f;background:#f8fafc}',
    '#lz-remind-box .rm-pause-opt.on{background:#2c5e4f;border-color:#2c5e4f;color:#fff}',
    '#lz-remind-box .rm-pause-opt input{width:15px;height:15px;margin:0;cursor:pointer;accent-color:#2c5e4f}',
    '#lz-remind-box .rm-pause-opt.on input{accent-color:#fff}',
    '#lz-remind-box .rm-pause-info{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:.82rem;color:#64748b;line-height:1.45}',
    '#lz-remind-box .rm-pause.active .rm-pause-info{color:#065f46;font-weight:bold}',
    '#lz-remind-box .rm-pause-clear{border:none;background:transparent;color:#0f766e;font-size:.82rem;font-weight:bold;text-decoration:underline;cursor:pointer;padding:0}',
    '#lz-remind-box .rm-pause-clear:hover{color:#115e59}',
    '#lz-remind-box .rm-item.pinned{border-left-color:#b91c1c;background:#fee2e2;border-color:#fca5a5}',
    '#lz-remind-box .rm-item.pinned .rm-title{color:#991b1b;font-size:1.02rem}',
    '#lz-remind-box .rm-row{display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap;border-top:1px solid #fca5a5;padding:8px 0;margin-top:8px}',
    '#lz-remind-box .rm-row + .rm-row{margin-top:0}',
    '#lz-remind-box .rm-row:last-child{padding-bottom:0}',
    '#lz-remind-box .rm-row-txt{flex:1 1 220px;min-width:0;word-break:break-word}',
    '#lz-remind-box .rm-row-title{font-weight:bold;color:#1e293b;font-size:.96rem}',
    '#lz-remind-box .rm-row .rm-acts{margin-top:0}',
    '#lz-remind-box .rm-move{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;font-size:.88rem;color:#334155}',
    '#lz-remind-box .rm-move input{padding:4px 8px;border:1px solid #94a3b8;border-radius:5px;font-size:.92rem;background:#fff;color:#1e293b}',
    '@media print{#lz-remind-overlay,#lz-memo-fab,#lz-memo-ov,#lz-pin-alert{display:none!important}}'
  ].join('\n');

  var ui = {};
  function buildUi() {
    if (ui.built) return;
    ui.built = true;
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);

    var ov = document.createElement('div');
    ov.id = 'lz-remind-overlay';
    ov.innerHTML = '<div id="lz-remind-box" role="dialog" aria-label="提醒事項">' +
      '<div class="rm-head"><h3 id="rm-title">提醒事項</h3><button type="button" class="rm-close">關閉</button></div>' +
      '<div class="rm-pause" id="rm-pause"></div>' +
      '<div class="rm-body" id="rm-body"></div>' +
      '<div class="rm-foot"><span id="rm-note"></span><a href="' + MGR_PAGE + '">提醒管理：所有提醒與設定</a></div>' +
      '</div>';
    document.body.appendChild(ov);
    ui.overlay = ov;
    ov.querySelector('.rm-close').addEventListener('click', closePanel);
    ov.addEventListener('click', function (e) { if (e.target === ov) closePanel(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });

    // 按鈕由 nav.js 建立（點擊事件也在 nav.js）；這裡只負責更新數字
    ui.btn = document.getElementById('lz-remind-btn');
    if (ui.btn) ui.badge = ui.btn.querySelector('.lz-badge');
  }

  function updateBadge() {
    // 導覽列「＋ 備忘」上的數字：今天要做（含已過期）的備忘
    var mb = document.getElementById('lz-memo-btn');
    var mbb = mb && mb.querySelector('.lz-badge');
    if (mbb) {
      var mn = state.items.filter(function (x) { return (x.kind === 'memo' || x.kind === 'must') && x.memoId && x.memoDue; }).length;
      var pl = state.items.filter(function (x) { return x.kind === 'plan' && /^今天安排/.test(x.title); })[0];
      if (pl) { var pm = /還有 (\d+) 項/.exec(pl.title); if (pm) mn += parseInt(pm[1], 10); }
      mbb.textContent = mn;
      mbb.style.display = mn > 0 ? 'inline-block' : 'none';
    }
    updatePinAlert();
    if (!ui.btn || !ui.badge) return;
    var n = state.visible.length;
    var urgent = state.visible.some(function (x) { return x.level === 'urgent'; });
    ui.badge.textContent = n;
    ui.badge.style.display = n > 0 ? 'inline-block' : 'none';
    ui.btn.classList.toggle('has-urgent', urgent);
  }

  // 導覽列閃爍按鈕：有常駐提醒（例如延緩課程出席率未確認）時出現在「＋ 備忘」左邊，按了就打開提醒
  function updatePinAlert() {
    var pins = state.visible.filter(function (x) { return x.pinned; });
    var btn = document.getElementById('lz-pin-alert');
    if (!pins.length) { if (btn) btn.remove(); return; }
    var anchor = document.getElementById('lz-memo-btn') || document.getElementById('lz-remind-btn');
    if (!anchor || !anchor.parentNode) return;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'lz-pin-alert'; btn.className = 'lz-btn';
      btn.addEventListener('click', function (ev) { ev.stopPropagation(); openPanel(); });
    }
    if (btn.nextSibling !== anchor) anchor.parentNode.insertBefore(btn, anchor);
    var paused = activePause();
    btn.classList.toggle('is-paused', !!paused);
    btn.textContent = pins.length === 1 ? (pins[0].navLabel || pins[0].title) : pins.length + ' 項必辦提醒';
    btn.title = paused
      ? '提醒視窗已暫停自動跳出（' + formatResumeTime(paused.until, paused.mode) + '）\n按一下仍可隨時查看\n\n' + pins.map(function (x) { return x.title; }).join('\n')
      : pins.map(function (x) { return x.title; }).join('\n') + '\n（按一下開啟提醒，確認後就不再閃爍）';
  }

  // 一則提醒的操作按鈕（單獨一則與合併後的每一列共用）
  function fillActs(it, acts, canSolo) {
    if (it.go) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'rm-btn primary'; b.textContent = it.goLabel || '前往處理';
      b.addEventListener('click', it.go);
      acts.appendChild(b);
    }
    if (it.done) {
      var d = document.createElement('button');
      d.type = 'button'; d.className = 'rm-btn primary'; d.textContent = it.doneLabel || '已完成';
      d.addEventListener('click', async function () {
        d.disabled = true; d.textContent = '儲存中…';
        var r = await it.done();
        if (!r || !r.ok) { d.disabled = false; d.textContent = it.doneLabel || '已完成'; alert('儲存失敗：' + (r && r.error ? r.error : '未知錯誤')); return; }
        await refresh(true);
      });
      acts.appendChild(d);
    }
    if (it.del) {
      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'rm-btn danger'; delBtn.textContent = '刪除';
      delBtn.title = '直接刪除此提醒（不列入已完成紀錄）';
      delBtn.addEventListener('click', async function () {
        if (!confirm('確定要刪除「' + it.title + '」嗎？')) return;
        delBtn.disabled = true; delBtn.textContent = '刪除中…';
        var r = await it.del();
        if (!r || !r.ok) { delBtn.disabled = false; delBtn.textContent = '刪除'; alert('刪除失敗：' + (r && r.error ? r.error : '未知錯誤')); return; }
        await refresh(true);
      });
      acts.appendChild(delBtn);
    }
    if (it.move) {
      var mv = document.createElement('button');
      mv.type = 'button'; mv.className = 'rm-btn'; mv.textContent = '改日期';
      mv.title = '改到哪天，就哪天再提醒';
      mv.addEventListener('click', function () { toggleMove(it, acts); });
      acts.appendChild(mv);
    }
    if (it.setSolo && (canSolo || it.solo)) {
      var so = document.createElement('button');
      so.type = 'button'; so.className = 'rm-btn'; so.textContent = it.solo ? '併回必辦' : '獨立顯示';
      so.title = it.solo ? '放回合併的「必辦」裡' : '從合併的「必辦」拿出來，自己一則排在最上面';
      so.addEventListener('click', async function () {
        so.disabled = true;
        var r = await it.setSolo(!it.solo);
        if (!r || !r.ok) { so.disabled = false; alert('儲存失敗：' + (r && r.error ? r.error : '未知錯誤')); return; }
        await refresh(true);
      });
      acts.appendChild(so);
    }
    (it.extra || []).forEach(function (ex) {
      var e2 = document.createElement('button');
      e2.type = 'button'; e2.className = 'rm-btn'; e2.textContent = ex.label;
      e2.addEventListener('click', async function () {
        e2.disabled = true;
        var r = await ex.fn();
        if (r && r.ok === false) { e2.disabled = false; alert('儲存失敗：' + (r.error || '')); return; }
        if (ex.noRefresh) { e2.disabled = false; e2.textContent = (r && r.msg) || ex.label; setTimeout(function () { e2.textContent = ex.label; }, 2500); return; }
        await refresh(true);
      });
      acts.appendChild(e2);
    });
  }

  // 「改日期」的輸入列：明天、下週一或自己選日期
  function toggleMove(it, acts) {
    var host = acts.parentNode, old = host.querySelector('.rm-move');
    if (old) { old.remove(); return; }
    var tmr = toISO(addDays(today0(), 1));
    var box = document.createElement('div');
    box.className = 'rm-move';
    box.innerHTML = '<span>改到</span><button type="button" class="rm-btn" data-d="' + tmr + '">明天</button>' +
      '<button type="button" class="rm-btn" data-d="' + toISO(nextMonday()) + '">下週一</button>' +
      '<input type="date" min="' + tmr + '" aria-label="改到哪一天"><button type="button" class="rm-btn primary" data-ok>確定</button>';
    async function go(iso) {
      if (!parseISO(iso) || iso < tmr) { alert('請選擇明天以後的日期。'); return; }
      var bs = box.querySelectorAll('button');
      bs.forEach(function (b) { b.disabled = true; });
      var r = await it.move(iso);
      if (!r || !r.ok) { bs.forEach(function (b) { b.disabled = false; }); alert('儲存失敗：' + (r && r.error ? r.error : '未知錯誤')); return; }
      box.remove();
      await refresh(true);
    }
    box.querySelectorAll('[data-d]').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-d')); }); });
    box.querySelector('[data-ok]').addEventListener('click', function () { go(box.querySelector('input').value); });
    host.appendChild(box);
  }

  function mergeMustOn() { return !(lastCfg && lastCfg.settings && lastCfg.settings.mergeMust === 'off'); }

  function renderPauseBar() {
    var bar = document.getElementById('rm-pause');
    if (!bar) return;
    var p = activePause();
    if (!state.visible.length && !p) {
      bar.className = 'rm-pause empty';
      bar.innerHTML = '';
      return;
    }
    bar.className = 'rm-pause' + (p ? ' active' : '');
    bar.innerHTML = '';
    var row = document.createElement('div');
    row.className = 'rm-pause-row';
    var lbl = document.createElement('span');
    lbl.className = 'rm-pause-lbl';
    lbl.textContent = '先不顯示：';
    row.appendChild(lbl);
    PAUSE_OPTIONS.forEach(function (opt) {
      var on = !!(p && p.mode === opt.id);
      var el = document.createElement('label');
      el.className = 'rm-pause-opt' + (on ? ' on' : '');
      el.title = opt.title;
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = on;
      cb.setAttribute('data-pause', opt.id);
      cb.addEventListener('change', function () {
        if (cb.checked) setPause(opt.id);
        else clearPause();
        renderPauseBar();
        updatePinAlert();
      });
      var sp = document.createElement('span');
      sp.textContent = opt.label;
      el.appendChild(cb);
      el.appendChild(sp);
      row.appendChild(el);
    });
    bar.appendChild(row);
    var info = document.createElement('div');
    info.className = 'rm-pause-info';
    var txt = document.createElement('span');
    if (p) {
      txt.textContent = '已暫停自動跳出，預計' + formatResumeTime(p.until, p.mode) + '（隨時可從上方按鈕查看）';
      info.appendChild(txt);
      var clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'rm-pause-clear';
      clr.textContent = '取消暫停';
      clr.addEventListener('click', function () {
        clearPause();
        renderPauseBar();
        updatePinAlert();
      });
      info.appendChild(clr);
    } else {
      txt.textContent = '勾選後這段時間換頁不會再自動跳出，時間到會繼續提醒。';
      info.appendChild(txt);
    }
    bar.appendChild(info);
  }

  function renderPanel() {
    var body = document.getElementById('rm-body');
    if (!body) return;
    var vis = state.visible;
    document.getElementById('rm-title').textContent = '提醒事項（' + vis.length + '）';
    document.getElementById('rm-note').textContent = state.error || '';
    renderPauseBar();
    if (!vis.length) {
      body.innerHTML = '<div class="rm-empty">目前沒有需要處理的提醒</div>';
      return;
    }
    var urgent = vis.filter(function (x) { return x.level === 'urgent'; });
    var soon = vis.filter(function (x) { return x.level !== 'urgent'; });
    // 必辦合併成一則：備忘錄、工作清單、定期工作勾「必辦」的放在同一張，一列一件、各自按完成
    //（延緩、國定假日等系統提醒仍各自一則）；要不要合併在「提醒管理」的「必辦合併顯示」設定
    var allMust = mergeMustOn() ? vis.filter(function (x) { return x.kind === 'must'; }) : [];
    var canSolo = allMust.length > 1;
    var musts = allMust.filter(function (x) { return !x.solo; });   // 按過「獨立顯示」的不併進來
    if (musts.length < 2) musts = [];
    function addMerged() {
      var el = document.createElement('div');
      el.className = 'rm-item urgent pinned rm-merged';
      el.innerHTML = '<div class="rm-title">必辦（' + musts.length + ' 件）</div>';
      musts.forEach(function (it) {
        var row = document.createElement('div');
        row.className = 'rm-row';
        row.innerHTML = '<div class="rm-row-txt"><div class="rm-row-title">' + esc(it.title.replace(/^【必辦】/, '')) + '</div>' +
          '<div class="rm-detail">' + esc(it.detail) + '</div></div><div class="rm-acts"></div>';
        fillActs(it, row.querySelector('.rm-acts'), canSolo);
        el.appendChild(row);
      });
      body.appendChild(el);
    }
    body.innerHTML = '';
    function addGroup(label, list) {
      if (!list.length) return;
      var g = document.createElement('div');
      g.className = 'rm-group'; g.textContent = label;
      body.appendChild(g);
      var mergedShown = false;
      list.forEach(function (it) {
        if (musts.indexOf(it) >= 0) { if (!mergedShown) { mergedShown = true; addMerged(); } return; }
        var el = document.createElement('div');
        el.className = 'rm-item' + (it.level === 'urgent' ? ' urgent' : '') + (it.pinned ? ' pinned' : '');
        el.innerHTML = '<div class="rm-title">' + esc(it.title) + '</div>' +
          '<div class="rm-detail">' + esc(it.detail) + '</div><div class="rm-acts"></div>';
        var acts = el.querySelector('.rm-acts');
        fillActs(it, acts, canSolo);
        if (it.pinned) { body.appendChild(el); return; }   // 常駐提醒：不能略過
        var s = document.createElement('button');
        s.type = 'button'; s.className = 'rm-btn'; s.textContent = '今天不再提醒';
        s.addEventListener('click', function () {
          snoozeToday(it.key);
          applyVisible();
          updateBadge();
          renderPanel();
        });
        acts.appendChild(s);
        body.appendChild(el);
      });
    }
    addGroup('需要立即處理（已逾期、今天或 7 天內）', urgent);
    addGroup('即將到來', soon);
  }

  function applyVisible() {
    state.visible = state.items.filter(function (x) { return x.pinned || !isSnoozed(x.key); });
  }

  function openPanel() { buildUi(); renderPanel(); ui.overlay.classList.add('open'); }
  function closePanel() { if (ui.overlay) ui.overlay.classList.remove('open'); }
  function panelIsOpen() { return !!(ui.overlay && ui.overlay.classList.contains('open')); }

  /* ---------- 「＋ 備忘」快速記錄 ---------- */
  var memoUi = null;
  var MEMO_KIND_KEY = 'lz_memo_last_kind';
  var KIND_TEXT = { memo: '備忘', task: '工作', idea: '靈感' };
  function nextMonday() { var t = today0(); var add = ((8 - t.getDay()) % 7) || 7; return addDays(t, add); }
  // 建立時間（ISO）轉本機日期
  function createdDay(m) { var d = m.created ? new Date(m.created) : null; return d && !isNaN(d) ? toISO(d) : ''; }
  function memoSubText(m) {
    var td = toISO(today0());
    if (m.kind === 'memo' && m.date) {
      var dd = diffDays(parseISO(m.date), today0());
      return shortDate(parseISO(m.date)) + (m.time ? ' ' + m.time : '') + (dd < 0 ? '・已過 ' + (-dd) + ' 天' : dd === 0 ? '・今天' : dd === 1 ? '・明天' : '');
    }
    if (m.kind === 'task') {
      var bits = [];
      if (m.plan === td) bits.push('排在今天');
      if (m.deadline) bits.push('截止 ' + shortDate(parseISO(m.deadline)));
      return bits.join('・') || '工作清單';
    }
    var cd = createdDay(m);
    return cd ? shortDate(parseISO(cd)) + ' 記下' : '';
  }
  function buildMemoUi() {
    if (memoUi) return memoUi;
    buildUi();
    var ov = document.createElement('div');
    ov.id = 'lz-memo-ov';
    ov.innerHTML = '<div id="lz-memo-box" role="dialog" aria-label="新增備忘錄">' +
      '<div class="mm-head"><b>＋ 備忘錄 <span class="mm-mode-pill" id="mm-mode-pill">⏰ 提醒</span></b><a href="' + MEMO_PAGE + '">打開備忘錄頁</a><button type="button" class="mm-x" id="mm-x" title="關閉">關閉</button></div>' +
      '<div class="mm-body">' +
      '<div class="mm-seg" id="mm-seg"><button type="button" data-k="memo">⏰ 提醒</button><button type="button" data-k="task">📋 工作清單</button><button type="button" data-k="idea">💡 靈感</button></div>' +
      '<textarea id="mm-text" placeholder=""></textarea>' +
      '<div class="mm-row mm-k-task"><label class="mm-chk"><input type="checkbox" id="mm-today"> 今天要做</label><span class="mm-lbl">截止日</span><input type="date" id="mm-deadline"><span class="mm-hint">選填</span></div>' +
      '<div class="mm-row mm-k-memo"><span class="mm-lbl">哪天</span>' +
      '<button type="button" class="mm-chip" data-d="0">今天</button><button type="button" class="mm-chip" data-d="1">明天</button>' +
      '<button type="button" class="mm-chip" data-d="2">後天</button><button type="button" class="mm-chip" data-d="mon">下週一</button>' +
      '<input type="date" id="mm-date"></div>' +
      '<div class="mm-row mm-k-memo"><span class="mm-lbl">幾點</span><input type="time" id="mm-time"><span class="mm-hint">不填＝當天一開系統就提醒</span></div>' +
      '<div class="mm-row mm-k-idea"><span class="mm-hint">只記下來，不會跳提醒；之後可在備忘錄頁「轉成工作」。</span></div>' +
      '<div class="mm-row mm-k-must"><label class="mm-chk mm-must"><input type="checkbox" id="mm-must"> 必辦</label><span class="mm-hint" id="mm-must-hint">當天導覽列閃爍，按「已完成」才消失</span></div>' +
      '</div>' +
      '<div class="mm-foot"><span class="mm-msg" id="mm-msg"></span><span class="mm-hint mm-key">Ctrl＋Enter 儲存</span><button type="button" class="mm-btn primary" id="mm-save">儲存</button></div>' +
      '<div class="mm-list-wrap"><div class="mm-list-head"><span id="mm-list-title"></span><a href="' + MEMO_PAGE + '" id="mm-list-count">全部看 →</a></div><div id="mm-list"><div class="mm-empty">讀取中…</div></div></div>' +
      '</div>';
    document.body.appendChild(ov);
    var dateEl = ov.querySelector('#mm-date');
    var kind = 'memo';
    function markChips() {
      ov.querySelectorAll('.mm-chip').forEach(function (b) {
        var v = b.getAttribute('data-d');
        var ds = v === 'mon' ? toISO(nextMonday()) : toISO(addDays(today0(), parseInt(v, 10)));
        b.classList.toggle('on', ds === dateEl.value);
      });
    }
    ov.querySelectorAll('.mm-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-d');
        dateEl.value = v === 'mon' ? toISO(nextMonday()) : toISO(addDays(today0(), parseInt(v, 10)));
        markChips();
      });
    });
    dateEl.addEventListener('change', markChips);
    var PH = { memo: '例如：印聖誕餐會交通資訊給長輩', task: '例如：寄志工個資同意書、核銷前期工作', idea: '突然想到的點子，先記下來…' };
    function setKind(k) {
      kind = (k === 'task' || k === 'idea') ? k : 'memo';
      try { localStorage.setItem(MEMO_KIND_KEY, kind); } catch (e) {}
      ov.querySelectorAll('#mm-seg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === kind); });
      ov.querySelectorAll('.mm-k-task').forEach(function (r) { r.style.display = kind === 'task' ? 'flex' : 'none'; });
      ov.querySelectorAll('.mm-k-memo').forEach(function (r) { r.style.display = kind === 'memo' ? 'flex' : 'none'; });
      ov.querySelectorAll('.mm-k-idea').forEach(function (r) { r.style.display = kind === 'idea' ? 'flex' : 'none'; });
      ov.querySelectorAll('.mm-k-must').forEach(function (r) { r.style.display = kind === 'idea' ? 'none' : 'flex'; });
      ov.querySelector('#mm-text').placeholder = PH[kind];
      ov.querySelector('#lz-memo-box').setAttribute('data-kind', kind);
      var pill = ov.querySelector('#mm-mode-pill');
      if (pill) pill.textContent = KIND_ICON[kind];
      var mh = ov.querySelector('#mm-must-hint');
      if (mh) mh.textContent = MUST_HINT[kind] || '';
      if (cache) drawList();
    }
    ov.querySelectorAll('#mm-seg button').forEach(function (b) {
      b.addEventListener('click', function () { setKind(b.getAttribute('data-k')); ov.querySelector('#mm-text').focus(); });
    });

    // 下方清單：只列目前分頁（到期提醒／工作清單／靈感）的未完成項目；剛存好的那筆排最上面並標「已存到雲端」
    var cache = null, savedId = '';
    var KIND_ICON = { memo: '⏰ 提醒', task: '📋 工作清單', idea: '💡 靈感' };
    var KIND_NAME = { memo: '提醒', task: '工作清單', idea: '靈感' };
    var MUST_HINT = {
      memo: '指定日期當天（若有設時間則到點時）導覽列閃爍，按「已完成」才消失',
      task: '截止日當天起（未設截止日則勾「今天要做」當天）導覽列閃爍，按「已完成」才消失',
      idea: ''
    };
    var EMPTY = { memo: '沒有未完成的提醒', task: '工作清單是空的', idea: '還沒有靈感' };
    function sortKind(list) {
      var td = toISO(today0());
      if (kind === 'memo') return list.sort(sortMemos);
      if (kind === 'task') return list.sort(function (a, b) {
        return ((b.plan === td) - (a.plan === td)) || String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')) ||
          String(b.created).localeCompare(String(a.created));
      });
      return list.sort(function (a, b) { return String(b.created).localeCompare(String(a.created)); });
    }
    function drawList() {
      var box = ov.querySelector('#mm-list');
      var all = cache || [];
      var cnt = { memo: 0, task: 0, idea: 0 };
      all.forEach(function (m) { cnt[m.kind] = (cnt[m.kind] || 0) + 1; });
      ov.querySelectorAll('#mm-seg button').forEach(function (b) {
        var k = b.getAttribute('data-k');
        b.innerHTML = KIND_ICON[k] + '<span class="mm-n">' + cnt[k] + '</span>';
      });
      var mine = sortKind(all.filter(function (m) { return m.kind === kind; }));
      var i = mine.findIndex(function (m) { return m.id === savedId; });
      if (i > 0) mine.unshift(mine.splice(i, 1)[0]);
      ov.querySelector('#mm-list-title').textContent = KIND_NAME[kind] + '（' + mine.length + '）';
      if (!mine.length) { box.innerHTML = '<div class="mm-empty">' + EMPTY[kind] + '</div>'; return; }
      box.innerHTML = '';
      mine.forEach(function (m) {
        var row = document.createElement('label');
        row.className = 'mm-item k-' + m.kind + (m.id === savedId ? ' new' : '');
        row.innerHTML = '<input type="checkbox" title="完成">' +
          '<span class="mm-txt">' + (m.must ? '<b class="mm-musttag">必辦</b>' : '') + esc(m.text) + '<small>' + esc(memoSubText(m)) + '</small>' +
          (m.id === savedId ? '<span class="mm-saved">✓ 已存到雲端</span>' : '') + '</span>';
        row.querySelector('input').addEventListener('change', async function (ev) {
          ev.target.disabled = true;
          var r = await setMemoDone(m, true);
          if (!r.ok) { ev.target.disabled = false; ev.target.checked = false; alert('儲存失敗：' + r.error); return; }
          row.classList.add('gone');
          setTimeout(function () { renderList(); refresh(false); }, 350);
        });
        box.appendChild(row);
      });
    }
    var listSeq = 0;
    async function renderList() {
      var my = ++listSeq;
      var all = await listMemos();   // 每次都重新從雲端讀
      if (my !== listSeq) return all;
      cache = all;
      drawList();
      return all;
    }

    function close() { ov.classList.remove('open'); }
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelector('#mm-x').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('open')) close(); });
    ov.querySelector('#mm-text').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ov.querySelector('#mm-save').click(); }
    });
    ov.querySelector('#mm-save').addEventListener('click', async function () {
      var btn = this, msg = ov.querySelector('#mm-msg');
      var text = ov.querySelector('#mm-text').value.trim();
      if (!text) { msg.className = 'mm-msg err'; msg.textContent = '請先輸入內容'; ov.querySelector('#mm-text').focus(); return; }
      btn.disabled = true; msg.className = 'mm-msg'; msg.textContent = '儲存中…';
      var must = kind !== 'idea' && ov.querySelector('#mm-must').checked;
      var r = kind === 'task'
        ? await addMemo({ text: text, kind: 'task', deadline: ov.querySelector('#mm-deadline').value, must: must,
            plan: ov.querySelector('#mm-today').checked ? toISO(today0()) : '', order: Date.now() / 1e6 })
        : kind === 'idea'
          ? await addMemo({ text: text, kind: 'idea' })
          : await addMemo({ text: text, kind: 'memo', date: dateEl.value || toISO(today0()), time: ov.querySelector('#mm-time').value, must: must });
      if (!r.ok) { btn.disabled = false; msg.className = 'mm-msg err'; msg.textContent = '儲存失敗：' + r.error; return; }
      // 存完重新從雲端讀一次，讀得到這筆才算儲存成功
      msg.textContent = '確認中…';
      savedId = r.memo.id;
      var back = await renderList();
      btn.disabled = false;
      if (!back.some(function (m) { return m.id === savedId; })) {
        msg.className = 'mm-msg err'; msg.textContent = '雲端讀不到剛存的這筆，請重新整理後確認';
        return;
      }
      msg.className = 'mm-msg ok';
      msg.textContent = '✓ 已儲存' + (kind === 'task' ? (r.memo.plan ? '，排在今天' : '到工作清單')
        : kind === 'idea' ? '到靈感' : '，' + shortDate(parseISO(r.memo.date)) + (r.memo.time ? ' ' + r.memo.time : '') + ' 會提醒');
      ov.querySelector('#mm-text').value = '';
      ov.querySelector('#mm-must').checked = false;
      ov.querySelector('#mm-today').checked = false;
      ov.querySelector('#mm-text').focus();
      refresh(false);
    });
    memoUi = { ov: ov, markChips: markChips, setKind: setKind, renderList: renderList, clearNew: function () { savedId = ''; } };
    return memoUi;
  }
  function openMemo(preset) {
    var u = buildMemoUi();
    var last = 'memo';
    try { last = localStorage.getItem(MEMO_KIND_KEY) || 'memo'; } catch (e) {}
    u.ov.querySelector('#mm-text').value = (preset && preset.text) || '';
    u.ov.querySelector('#mm-date').value = (preset && preset.date) || toISO(addDays(today0(), 1));
    u.ov.querySelector('#mm-time').value = (preset && preset.time) || '';
    u.ov.querySelector('#mm-msg').textContent = '';
    u.ov.querySelector('#mm-today').checked = false;
    u.ov.querySelector('#mm-must').checked = !!(preset && preset.must);
    u.ov.querySelector('#mm-deadline').value = '';
    u.setKind((preset && preset.kind) || last);
    u.markChips();
    u.clearNew();
    u.ov.querySelector('#mm-list').innerHTML = '<div class="mm-empty">讀取中…</div>';
    u.renderList();
    u.ov.classList.add('open');
    setTimeout(function () { u.ov.querySelector('#mm-text').focus(); }, 50);
  }

  /* ---------- 手機通知列快速記錄（memo-sw.js） ---------- */
  // 每台手機各自開啟；開啟後通知列會常駐一則「記靈感／記待辦」，被滑掉的話下次開系統會自動補回
  var QN_KEY = 'lz_quick_notif_v1', QN_TAG = 'lz-quick-memo', QN_SCOPE = './memo-quick/';
  function qnSupported() { return ('serviceWorker' in navigator) && ('Notification' in window) && window.isSecureContext; }
  function qnEnabled() { try { return localStorage.getItem(QN_KEY) === '1'; } catch (e) { return false; } }
  async function qnRegistration() {
    var reg = await navigator.serviceWorker.register('memo-sw.js', { scope: QN_SCOPE });
    if (reg.active) return reg;
    var w = reg.installing || reg.waiting;
    await new Promise(function (res) {
      if (!w) return res();
      w.addEventListener('statechange', function () { if (w.state === 'activated') res(); });
      setTimeout(res, 4000);
    });
    return reg;
  }
  async function showQuickNotif() {
    var reg = await qnRegistration();
    await reg.showNotification('老庄據點・快速記錄', {
      body: '按「記靈感」或「記待辦」直接輸入', tag: QN_TAG, renotify: false, silent: true, requireInteraction: true,
      icon: 'app-icon-192.png', badge: 'app-icon-192.png',
      actions: [{ action: 'idea', title: '記靈感' }, { action: 'task', title: '記待辦' }]
    });
  }
  async function enableQuickNotif() {
    if (!qnSupported()) return { ok: false, error: '這個瀏覽器不支援通知（iPhone 要先「加入主畫面」，從主畫面圖示打開才能用）' };
    var p = await Notification.requestPermission();
    if (p !== 'granted') return { ok: false, error: '沒有允許通知。請到手機的瀏覽器設定，把本網站的「通知」改成允許' };
    try { localStorage.setItem(QN_KEY, '1'); } catch (e) {}
    try { await showQuickNotif(); } catch (e) { return { ok: false, error: '找不到 memo-sw.js，請確認已上傳到網站：' + e.message }; }
    return { ok: true };
  }
  async function disableQuickNotif() {
    try { localStorage.removeItem(QN_KEY); } catch (e) {}
    try {
      var reg = await navigator.serviceWorker.getRegistration(QN_SCOPE);
      if (reg) (await reg.getNotifications({ tag: QN_TAG })).forEach(function (n) { n.close(); });
    } catch (e) {}
    return { ok: true };
  }
  async function ensureQuickNotif() {
    if (!qnEnabled() || !qnSupported() || Notification.permission !== 'granted') return;
    try {
      var reg = await navigator.serviceWorker.getRegistration(QN_SCOPE);
      if (reg && (await reg.getNotifications({ tag: QN_TAG })).length) return;
      await showQuickNotif();
    } catch (e) {}
  }
  function quickNotifStatus() {
    return { supported: qnSupported(), enabled: qnEnabled(), permission: ('Notification' in window) ? Notification.permission : 'unsupported' };
  }
  function addFab() {
    // 導覽列已有「＋ 備忘」按鈕時，不再顯示右下角的浮動按鈕
    if (document.getElementById('lz-memo-btn')) return;
    if (document.getElementById('lz-memo-fab') || document.body.getAttribute('data-lz-memo-fab') === 'off') return;
    buildUi();
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'lz-memo-fab'; b.textContent = '＋ 備忘';
    b.title = '隨手記下要做的事，到時候會跳出提醒（手機也能用）';
    b.addEventListener('click', function () { openMemo(); });
    document.body.appendChild(b);
  }

  var lastCfg = null;
  async function refresh(keepOpen) {
    if (state.loading) return;
    state.loading = true;
    try {
      var r = await collect();
      state.items = r.items; lastCfg = r.cfg;
      applyVisible();
      buildUi();
      updateBadge();
      if (keepOpen) renderPanel();
    } finally { state.loading = false; }
    return state.visible.length;
  }

  function popupMode() { return (lastCfg && lastCfg.settings && lastCfg.settings.popup) || 'daily'; }
  async function start() {
    await refresh(false);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) checkPauseWakeup();
    });
    window.addEventListener('focus', function () { checkPauseWakeup(); });
    window.addEventListener('storage', function (e) {
      if (e.key !== PAUSE_KEY) return;
      schedulePauseWakeup();
      updatePinAlert();
      if (panelIsOpen()) renderPauseBar();
    });
    // 每 5 分鐘檢查一次：新加的備忘（例如用手機記的）或設定時間到了，就跳出
    setInterval(async function () {
      if (document.hidden) return;
      await refresh(panelIsOpen() && !document.querySelector('#lz-remind-box .rm-move'));   // 正在選日期時不重畫
      if (activePause()) { schedulePauseWakeup(); return; }
      var wasExpired = pauseExpired();
      if (wasExpired) { clearPause(); updatePinAlert(); }
      var un = unseenDueMemos();
      // 電腦整夜沒關、網頁一直開著：換到新的一天時，照「每天第一次」再跳出一次
      var td1 = toISO(today0()), lastPop = null;
      try { lastPop = localStorage.getItem(POPUP_KEY); } catch (e) {}
      var newDay = lastPop !== td1 && state.visible.length > 0;
      if ((wasExpired || un.length || newDay) && state.visible.length > 0 && popupMode() !== 'off') {
        try { localStorage.setItem(POPUP_KEY, td1); } catch (e) {}
        markMemosSeen(un); openPanel();
      }
    }, 5 * 60 * 1000);
    var mode = popupMode();
    var pausedNow = activePause();
    var wasExpired = !pausedNow && pauseExpired();
    if (wasExpired) { clearPause(); updatePinAlert(); }
    if (pausedNow) {
      schedulePauseWakeup();
      return;
    }
    if (state.visible.length === 0 || mode === 'off') return;
    var td = toISO(today0());
    var last = null;
    try { last = localStorage.getItem(POPUP_KEY); } catch (e) {}
    var un = unseenDueMemos();
    var pinned = state.visible.some(function (x) { return x.pinned; });   // 延緩課程出席率還沒確認：每次開頁面都跳出
    if (wasExpired || mode === 'every' || last !== td || un.length || pinned) {
      try { localStorage.setItem(POPUP_KEY, td); } catch (e) {}
      markMemosSeen(state.visible.filter(function (x) { return x.memoId && x.memoDue; }));
      openPanel();
    }
  }

  var readyResolve;
  var ready = new Promise(function (res) { readyResolve = res; });

  window.LZ_REMIND = {
    version: '20270102a',
    ready: ready,
    defaults: DEFAULT_SETTINGS,
    monthlyDefaults: MONTHLY_DEFAULTS,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    getStatuses: getStatuses,
    markDone: markDone,
    occurrences: occurrences,
    collect: collect,
    forecast: forecast,
    cycleText: cycleText,
    refresh: function () {
      var P = parentRemind();
      if (P) { try { return P.refresh(); } catch (e) {} }
      return refresh(true);
    },
    open: openPanel,
    close: closePanel,
    pause: setPause,
    clearPause: clearPause,
    activePause: activePause,
    listMemos: listMemos,
    addMemo: addMemo,
    saveMemo: saveMemo,
    setMemoDone: setMemoDone,
    removeMemo: removeMemo,
    memoIsDue: memoIsDue,
    openMemo: openMemo,
    enableQuickNotif: enableQuickNotif,
    disableQuickNotif: disableQuickNotif,
    quickNotifStatus: quickNotifStatus,
    ensureQuickNotif: ensureQuickNotif
  };
  window.dispatchEvent(new Event('lz-remind-ready'));
  readyResolve(window.LZ_REMIND);

  function boot() {
    if (IN_FRAME) return;   // 分頁裡只提供功能，不重複跳提醒
    if (document.body.getAttribute('data-lz-nav') === 'off') return;
    addFab();
    start();
    ensureQuickNotif();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
