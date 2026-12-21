/* =========================================================================
 * temp-hours-auto.js — 臨時人員天數自動更新（共用）
 * 由 nav.js 在每一頁自動載入：每台電腦每天第一次打開系統時，把「自動計算」的月份更新到今天並存到雲端，
 * 不必特地打開「臨時人員時數記錄」。臨時人員時數記錄.html 也用這裡的 workdays() 計算上班日數。
 *
 * 計算方式存在 daily_work_checklists：roc_year = 民國年、scope_type = 'temp_hours_mode'、
 *   scope_key = '月-職務'、task_key = 'days'、note = auto（當月自動）／fixed（月份結束已定案）／manual（手動，不更動）
 * 只更新天數；月份結束後補足到月底並改成 fixed。讀不到行事曆時不更動任何資料。
 * ========================================================================= */
(function () {
  'use strict';
  var MODE_SCOPE = 'temp_hours_mode', DAY_KEY = 'lz_temp_hours_auto_day', ROLES = ['主廚', '助手'];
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

  // 更新所有「自動」的月份；上個月有使用自動記錄、這個月還沒有時，也會建立這個月
  async function refresh(c) {
    var now = new Date(), cy = now.getFullYear() - 1911, cm = now.getMonth() + 1, nowIdx = cy * 12 + cm;
    var q = await Promise.all([
      c.from('daily_work_checklists').select('roc_year, scope_key, note').eq('scope_type', MODE_SCOPE),
      c.from('temp_staff_hours').select('*').in('roc_year', [cy - 1, cy])
    ]);
    if (q[0].error || q[1].error) return false;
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
        var next = idx === nowIdx ? 'auto' : 'fixed';
        if (row && Number(row.work_days) === cal[y][m] && mode === next) continue;
        hours.push({ roc_year: y, month: m, role_label: role, staff_name: (row && row.staff_name) || '',
          work_days: cal[y][m], hours_per_day: 3, hourly_rate: Number(row && row.hourly_rate) || 196 });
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

  window.LZ_TEMP_HOURS = { workdays: workdays, refresh: refresh, daily: daily };
  if (document.readyState === 'complete') daily(); else window.addEventListener('load', daily);
})();
