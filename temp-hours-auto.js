/* =========================================================================
 * temp-hours-auto.js — 臨時人員天數自動更新（共用）
 * 由 nav.js 在每一頁自動載入：每台電腦每天第一次打開系統時，把「自動計算」的月份更新到今天並存到雲端，
 * 不必特地打開「臨時人員時數記錄」。臨時人員時數記錄.html 也用這裡的 workdays() 計算上班日數。
 *
 * 計算方式存在 daily_work_checklists：roc_year = 民國年、scope_type = 'temp_hours_mode'、
 *   scope_key = '月-職務'、task_key = 'days'、note = auto（當月自動）／fixed（月份結束已定案）／manual（手動，不更動）
 * 請假天數：scope_type = 'temp_hours_leave'、scope_key = '月-職務'、task_key = 'days'、note = 天數；天數＝行事曆上班日－請假。
 * 預估金額（payTable）：還沒結束的月份用「整月上班日－請假」計算，只顯示、不寫入 temp_staff_hours。
 * 人員排列順序：roc_year = 民國年、scope_type = 'temp_staff_order'、scope_key = 'order'、task_key = 'names'、note = 姓名陣列（JSON）；沒設定就自動排。
 * 每季輪班（temp_shift，在月報表套印中心設定）用來帶出未來月份的姓名。
 * 只更新天數；月份結束後補足到月底並改成 fixed。讀不到行事曆時不更動任何資料。
 * ========================================================================= */
(function () {
  'use strict';
  var MODE_SCOPE = 'temp_hours_mode', LEAVE_SCOPE = 'temp_hours_leave', SHIFT_SCOPE = 'temp_shift', ORDER_SCOPE = 'temp_staff_order', DAY_KEY = 'lz_temp_hours_auto_day', ROLES = ['主廚', '助手'];
  // 還沒填單價時的預設時薪＝當年最低工資（勞動部公告：115 年 196 元、116 年 1 月起 205 元）。以後調整時加一行，舊年度不要改
  var RATES = { 115: 196, 116: 205 };
  function defaultRate(y) { for (var i = y; i >= 115; i--) if (RATES[i]) return RATES[i]; return 196; }
  function p2(n) { return String(n).padStart(2, '0'); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }

  // 各月「截至今天」的上班日數；reliable = false 表示沒有行事曆資料，只是用週一到週五估算
  async function workdays(c, rocYear) {
    var ad = rocYear + 1911, t = todayIso(), map = { reliable: false }, m;
    for (m = 1; m <= 12; m++) map[m] = 0;
    var r = await c.from('work_calendar').select('work_date, month, is_workday').eq('roc_year', rocYear).eq('is_workday', true);
    if (!r.error && r.data && r.data.length) {
      r.data.forEach(function (x) { if (x.work_date <= t) map[x.month] = (map[x.month] || 0) + 1; });
      map.reliable = true;
      return map;
    }
    // 月行事曆整年沒有資料時，改用政府辦公日曆（扣掉國定假日）
    if (!r.error) {
      var o = await c.from('office_calendar').select('date, is_holiday').gte('date', ad + '-01-01').lte('date', ad + '-12-31');
      if (!o.error && o.data && o.data.length >= 365) {
        o.data.forEach(function (x) {
          var iso = String(x.date).slice(0, 10), a = iso.split('-').map(Number), w = new Date(a[0], a[1] - 1, a[2]).getDay();
          if (!x.is_holiday && w >= 1 && w <= 5 && iso <= t) map[a[1]]++;
        });
        map.reliable = true;
        return map;
      }
    }
    for (m = 1; m <= 12; m++) {
      var last = new Date(ad, m, 0).getDate();
      for (var d = 1; d <= last; d++) {
        if (ad + '-' + p2(m) + '-' + p2(d) > t) break;
        var wd = new Date(ad, m - 1, d).getDay();
        if (wd >= 1 && wd <= 5) map[m]++;
      }
    }
    return map;
  }

  // 各月「整月」上班日數：月行事曆有資料的月份用月行事曆，沒有的用政府辦公日曆，再沒有就以週一到週五粗估（rough）
  async function fullWorkdays(c, rocYear) {
    var ad = rocYear + 1911, map = { rough: {} }, has = {}, m;
    var q = await Promise.all([
      c.from('work_calendar').select('work_date, month, is_workday').eq('roc_year', rocYear).eq('is_workday', true),
      c.from('office_calendar').select('date, is_holiday').gte('date', ad + '-01-01').lte('date', ad + '-12-31')
    ]);
    for (m = 1; m <= 12; m++) map[m] = 0;
    if (!q[0].error) (q[0].data || []).forEach(function (x) { map[x.month] = (map[x.month] || 0) + 1; has[x.month] = true; });
    var office = !q[1].error && q[1].data && q[1].data.length >= 365 ? {} : null;
    if (office) q[1].data.forEach(function (x) { office[String(x.date).slice(0, 10)] = x.is_holiday; });
    for (m = 1; m <= 12; m++) {
      if (has[m]) continue;
      if (!office) map.rough[m] = true;
      for (var d = 1, last = new Date(ad, m, 0).getDate(); d <= last; d++) {
        var wd = new Date(ad, m - 1, d).getDay();
        if (wd >= 1 && wd <= 5 && !(office && office[ad + '-' + p2(m) + '-' + p2(d)])) map[m]++;
      }
    }
    return map;
  }

  // 每季輪班姓名：回傳 (年, 月, 職務) → 姓名；這一年沒設定就沿用最近一年同一季
  async function shiftLookup(c) {
    var map = {}, q = await c.from('daily_work_checklists').select('roc_year, scope_key, note').eq('scope_type', SHIFT_SCOPE);
    (q.data || []).forEach(function (x) { map[x.roc_year + '-' + x.scope_key] = x.note || ''; });
    return function (y, m, role) {
      for (var i = y; i > y - 10; i--) { var v = map[i + '-' + Math.ceil(m / 3) + '-' + role]; if (v !== undefined) return v; }
      return '';
    };
  }

  // 人員排列的依據：saved＝自己排的順序；assistant＝這一年主要當助手的人；first＝最早有金額的月份
  async function staffRank(c, y) {
    var q = await Promise.all([
      c.from('daily_work_checklists').select('note').eq('roc_year', y).eq('scope_type', ORDER_SCOPE),
      c.from('temp_staff_hours').select('month, role_label, staff_name, work_days').eq('roc_year', y),
      c.from('personal_income_tax_records').select('row_key, person_name, amount').eq('roc_year', y).eq('section_group', 'TEMP_STAFF'),
      shiftLookup(c)
    ]);
    var rank = { saved: [], assistant: {}, first: {} }, score = {}, start = { CARE_Q1: 1, CARE_Q2: 4, CARE_7_8: 7, CARE_9: 9, CARE_Q4: 10 };
    try { rank.saved = JSON.parse(q[0].data[0].note) || []; } catch (e) {}
    function seen(n, m) { if (!(rank.first[n] <= m)) rank.first[n] = m; }
    function vote(n, role) { if (n) score[n] = (score[n] || 0) + (role === '助手' ? 1 : -1); }
    var worked = {};
    (q[1].data || []).forEach(function (x) {
      var n = String(x.staff_name || '').trim();
      if (!n) return;
      worked[x.month + '-' + x.role_label] = true; vote(n, x.role_label);
      if (Number(x.work_days) > 0) seen(n, Number(x.month));
    });
    for (var m = 1; m <= 12; m++) ROLES.forEach(function (role) { if (!worked[m + '-' + role]) vote(q[3](y, m, role), role); });
    (q[2].data || []).forEach(function (x) { if (Number(x.amount) > 0 && start[x.row_key]) seen(String(x.person_name || '').trim(), start[x.row_key]); });
    Object.keys(score).forEach(function (n) { if (score[n] > 0) rank.assistant[n] = true; });
    return rank;
  }
  // 自己排過就照排的；其餘主廚在前、助手在後，各自依最早有金額的月份
  function sortStaff(names, rank) {
    if (!rank) return names;
    function key(n) {
      var i = rank.saved.indexOf(n);
      return i >= 0 ? i : 1000 + (rank.assistant[n] ? 100 : 0) + (rank.first[n] || 99);
    }
    return names.map(function (n, i) { return [key(n), i, n]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  async function saveStaffOrder(c, y, names) {
    var r = await c.from('daily_work_checklists').upsert([{ roc_year: y, scope_type: ORDER_SCOPE, scope_key: 'order', task_key: 'names',
      task_label: '臨時人員排列順序', is_done: names.length > 0, note: JSON.stringify(names), updated_at: new Date().toISOString() }],
      { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    if (r.error) throw r.error;
  }

  function monthDiff(y, m) { var n = new Date(); return (y * 12 + m) - ((n.getFullYear() - 1911) * 12 + n.getMonth() + 1); }
  // 這個月結束時預計的天數：已結束的月份＝實際；手動改過的照手動；其餘＝整月上班日－請假
  function forecastDays(y, m, mode, days, leave, full) {
    var diff = monthDiff(y, m);
    if (diff < 0 || mode === 'manual' || (diff > 0 && days > 0)) return days;
    return Math.max(days, (full[m] || 0) - leave, 0);
  }

  // 這一列顯示的是預估嗎：還沒到的月份，或當月還沒上完
  function isForecast(y, m, days, fDays) { var diff = monthDiff(y, m); return diff > 0 ? fDays > 0 : diff === 0 && fDays !== days; }

  // 全年每月、每個職務的金額：forecast＝畫面顯示的金額（isForecast 為真時是預估），pay＝截至今天的實際（個人所得稅頁用）
  async function payTable(c, y) {
    var q = await Promise.all([
      c.from('temp_staff_hours').select('*').eq('roc_year', y),
      c.from('daily_work_checklists').select('scope_type, scope_key, note').eq('roc_year', y).in('scope_type', [MODE_SCOPE, LEAVE_SCOPE]),
      fullWorkdays(c, y), shiftLookup(c)
    ]);
    if (q[0].error || q[1].error) throw (q[0].error || q[1].error);
    var modes = {}, leaves = {}, rows = {}, out = [];
    (q[1].data || []).forEach(function (x) { if (x.scope_type === MODE_SCOPE) modes[x.scope_key] = x.note; else leaves[x.scope_key] = Number(x.note) || 0; });
    (q[0].data || []).forEach(function (x) { rows[x.month + '-' + x.role_label] = x; });
    for (var m = 1; m <= 12; m++) ROLES.forEach(function (role) {
      var k = m + '-' + role, x = rows[k] || {}, days = Number(x.work_days) || 0, fDays = forecastDays(y, m, modes[k], days, leaves[k] || 0, q[2]), unit = (Number(x.hours_per_day) || 3) * (Number(x.hourly_rate) || defaultRate(y));
      out.push({ month: m, role: role, open: monthDiff(y, m) >= 0, pay: Math.round(days * unit),
        name: String(x.staff_name || '').trim() || (monthDiff(y, m) >= 0 ? q[3](y, m, role) : ''),
        forecast: Math.round(fDays * unit), isForecast: isForecast(y, m, days, fDays) });
    });
    return out;
  }

  // 更新所有「自動」的月份；上個月有使用自動記錄、這個月還沒有時，也會建立這個月
  async function refresh(c) {
    var now = new Date(), cy = now.getFullYear() - 1911, cm = now.getMonth() + 1, nowIdx = cy * 12 + cm;
    var q = await Promise.all([
      c.from('daily_work_checklists').select('roc_year, scope_key, note').eq('scope_type', MODE_SCOPE),
      c.from('temp_staff_hours').select('*').in('roc_year', [cy - 1, cy]),
      c.from('daily_work_checklists').select('roc_year, scope_key, note').eq('scope_type', LEAVE_SCOPE),
      shiftLookup(c)
    ]);
    if (q[0].error || q[1].error || q[2].error) return false;
    var leaves = {};
    (q[2].data || []).forEach(function (x) { leaves[x.roc_year + '-' + x.scope_key] = Number(x.note) || 0; });
    var modes = {}, rows = {}, cal = {}, hours = [], marks = [];
    (q[0].data || []).forEach(function (x) { modes[x.roc_year + '-' + x.scope_key] = x.note; });
    (q[1].data || []).forEach(function (x) { rows[x.roc_year + '-' + x.month + '-' + x.role_label] = x; });
    var usedLast = ROLES.some(function (role) { var i = nowIdx - 2; return modes[Math.floor(i / 12) + '-' + (i % 12 + 1) + '-' + role]; });

    for (var idx = nowIdx - 12; idx <= nowIdx; idx++) {
      var y = Math.floor((idx - 1) / 12), m = (idx - 1) % 12 + 1;
      for (var k = 0; k < ROLES.length; k++) {
        var role = ROLES[k], key = y + '-' + m + '-' + role, row = rows[key], mode = modes[key];
        var start = !mode && idx === nowIdx && usedLast && !(row && Number(row.work_days) > 0);
        if (mode !== 'auto' && !start) continue;
        if (!cal[y]) cal[y] = await workdays(c, y);
        if (!cal[y].reliable || !cal[y][m]) continue;
        var next = idx === nowIdx ? 'auto' : 'fixed', days = Math.max(cal[y][m] - (leaves[key] || 0), 0);
        if (row && Number(row.work_days) === days && mode === next) continue;
        hours.push({ roc_year: y, month: m, role_label: role, staff_name: (row && row.staff_name) || q[3](y, m, role) || '',
          work_days: days, hours_per_day: 3, hourly_rate: Number(row && row.hourly_rate) || defaultRate(y) });
        marks.push({ roc_year: y, scope_type: MODE_SCOPE, scope_key: m + '-' + role, task_key: 'days',
          task_label: '臨時人員天數計算方式', is_done: true, note: next, updated_at: new Date().toISOString() });
      }
    }
    if (!hours.length) return true;
    var a = await c.from('temp_staff_hours').upsert(hours, { onConflict: 'roc_year,month,role_label' });
    if (a.error) return false;
    var b = await c.from('daily_work_checklists').upsert(marks, { onConflict: 'roc_year,scope_type,scope_key,task_key' });
    return !b.error;
  }

  async function daily() {
    try {
      if (/臨時人員時數記錄|登入/.test(decodeURIComponent(location.pathname))) return;   // 該頁自己會算
      if (localStorage.getItem(DAY_KEY) === todayIso()) return;
      if (!window.supabase || typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON_KEY === 'undefined') return;
      var c = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
      });
      var s = await c.auth.getSession();
      if (!s || !s.data || !s.data.session) return;   // 還沒登入，下次再算
      if (await refresh(c)) localStorage.setItem(DAY_KEY, todayIso());
    } catch (e) {}
  }

  window.LZ_TEMP_HOURS = { defaultRate: defaultRate, workdays: workdays, fullWorkdays: fullWorkdays, shiftLookup: shiftLookup, forecastDays: forecastDays, isForecast: isForecast, payTable: payTable, staffRank: staffRank, sortStaff: sortStaff, saveStaffOrder: saveStaffOrder, refresh: refresh, daily: daily };
  if (document.readyState === 'complete') daily(); else window.addEventListener('load', daily);
})();
