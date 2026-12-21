/* =========================================================================
 * office-calendar.js — 政府辦公日曆（共用模組）
 * 資料來源：行政院人事行政總處「中華民國政府行政機關辦公日曆表」
 *           政府資料開放平臺 https://data.gov.tw/dataset/14718（一般 CSV 版）
 * 放置位置：和 config.js 同一層；頁面載入順序：
 *   <script src="config.js"></script>
 *   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 *   <script src="office-calendar.js"></script>
 *
 * 本檔不寫死任何假日，全部從資料庫 office_calendar 讀取。
 * 讀取時只抓兩種日子：
 *   1. 平日放假（星期一～五、is_holiday = true）→ holiday(日期)
 *   2. 週末補行上班（星期六、日、is_holiday = false）→ makeup(日期)
 *
 * 對外提供（window.OfficeCal）：
 *   load()                  讀取資料庫（回傳 Promise；失敗會 reject，並記在 OfficeCal.error）
 *   holiday(日期)           平日放假 → { date, weekday, note }；不是 → null
 *   makeup(日期)            週末補行上班 → { date, weekday, note }；不是 → null
 *   hasYear(年)             該年是否已匯入（可傳西元 2026 或民國 115）
 *   missingYears(起, 終)    起訖範圍內尚未匯入的年份（西元年陣列；可傳日期或年）
 *   mountBar(元素, 設定)    掛上「已匯入年份＋匯入按鈕＋下載連結」工具列
 *   另有：isOpenOverride(日期)、setStationOpen(日期, 是否照常服務)、
 *         isServiceDay(日期)、closedReason(日期)、importedYears()、toIso(日期)
 *
 * 「照常服務」設定（假日或補行上班日據點照常開）存在 daily_work_checklists
 *   scope_type = 'office_day_override'、scope_key = 日期、task_key = 'open'
 * ========================================================================= */
(function (global) {
  'use strict';

  const DATASET_URL = 'https://data.gov.tw/dataset/14718';
  const OVERRIDE_SCOPE = 'office_day_override';
  const OPERATOR_KEY = 'lz_operator_name';
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

  const state = {
    loaded: false,
    loadingPromise: null,
    error: '',
    overrideError: '',
    years: new Map(),     // 西元年 → office_calendar_years 資料列
    holidays: new Map(),  // 'YYYY-MM-DD' → { date, weekday, note }（平日放假）
    makeups: new Map(),   // 'YYYY-MM-DD' → { date, weekday, note }（週末補行上班）
    opens: new Map()      // 'YYYY-MM-DD' → { by, at }（改成照常服務）
  };

  // ---------- 連線 ----------
  let client = null;
  function db() {
    if (client) return client;
    if (typeof getClient === 'function') {
      client = getClient();
    } else if (global.supabase && typeof SUPABASE_URL !== 'undefined' && typeof SUPABASE_ANON_KEY !== 'undefined') {
      client = global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    if (!client) throw new Error('找不到 getClient()，請確認 config.js 與 supabase-js 已在 office-calendar.js 之前載入');
    return client;
  }

  // ---------- 小工具 ----------
  function p2(n) { return String(n).padStart(2, '0'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function toIso(d) {
    if (d instanceof Date) return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    const s = String(d == null ? '' : d).trim();
    let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
    m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    return '';
  }
  function toAdYear(v) {
    if (v instanceof Date) return v.getFullYear();
    const s = String(v == null ? '' : v).trim();
    if (/^\d{1,4}$/.test(s)) { const n = parseInt(s, 10); return n < 1911 ? n + 1911 : n; }
    const iso = toIso(s);
    return iso ? parseInt(iso.slice(0, 4), 10) : NaN;
  }
  function weekdayOf(iso) {
    const p = iso.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).getDay();
  }
  function mdw(iso) {
    const p = iso.split('-').map(Number);
    return `${p[1]}/${p[2]}（${WEEK[weekdayOf(iso)]}）`;
  }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function emit(name, detail) {
    try { global.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {}
  }
  function getOperator() {
    try { return (localStorage.getItem(OPERATOR_KEY) || '').trim(); } catch (e) { return ''; }
  }
  function setOperator(name) {
    try { localStorage.setItem(OPERATOR_KEY, String(name || '').trim()); } catch (e) {}
  }

  // ---------- 讀取 ----------
  function load(force) {
    if (state.loadingPromise && !force) return state.loadingPromise;
    const p = (async () => {
      try {
        const c = db();
        const [yr, sp] = await Promise.all([
          c.from('office_calendar_years').select('*').order('year', { ascending: true }),
          c.from('office_calendar')
            .select('date,weekday,is_holiday,note')
            .or('and(is_holiday.eq.true,weekday.gte.1,weekday.lte.5),and(is_holiday.eq.false,weekday.in.(0,6))')
            .order('date', { ascending: true })
            .limit(10000)
        ]);
        if (yr.error) throw new Error('office_calendar_years：' + yr.error.message);
        if (sp.error) throw new Error('office_calendar：' + sp.error.message);

        const years = new Map();
        (yr.data || []).forEach(r => years.set(Number(r.year), r));
        const holidays = new Map();
        const makeups = new Map();
        (sp.data || []).forEach(r => {
          const iso = toIso(r.date);
          const item = { date: iso, weekday: Number(r.weekday), note: r.note || '' };
          if (r.is_holiday) holidays.set(iso, item); else makeups.set(iso, item);
        });

        // 照常服務設定（失敗另外顯示紅字，不影響假日資料）
        const opens = new Map();
        let overrideError = '';
        try {
          const ov = await c.from('daily_work_checklists')
            .select('scope_key,note').eq('scope_type', OVERRIDE_SCOPE).eq('is_done', true);
          if (ov.error) throw new Error(ov.error.message);
          (ov.data || []).forEach(r => {
            let info = {};
            try { info = JSON.parse(r.note || '{}'); } catch (e) {}
            opens.set(toIso(r.scope_key), info);
          });
        } catch (e) {
          overrideError = '「照常服務」設定讀取失敗：' + (e.message || e) + '（假日一律先當成據點不開）';
        }

        state.years = years;
        state.holidays = holidays;
        state.makeups = makeups;
        state.opens = opens;
        state.overrideError = overrideError;
        state.error = '';
        state.loaded = true;
        emit('office-calendar-loaded', { ok: true });
        return api;
      } catch (e) {
        state.error = '辦公日曆讀取失敗：' + (e.message || e) + '。假日與上班日目前都無法判斷，請重新整理頁面。';
        state.loaded = false;
        state.years = new Map();
        state.holidays = new Map();
        state.makeups = new Map();
        state.opens = new Map();
        emit('office-calendar-loaded', { ok: false, error: state.error });
        throw new Error(state.error);
      } finally {
        if (state.loadingPromise === p) state.loadingPromise = null;
      }
    })();
    state.loadingPromise = p;
    return p;
  }

  // ---------- 查詢 ----------
  function holiday(d) { return state.holidays.get(toIso(d)) || null; }
  function makeup(d) { return state.makeups.get(toIso(d)) || null; }
  function hasYear(y) { return state.years.has(toAdYear(y)); }
  function importedYears() { return [...state.years.keys()].sort((a, b) => a - b); }
  function yearInfo(y) { return state.years.get(toAdYear(y)) || null; }
  function missingYears(from, to) {
    const a = toAdYear(from);
    const b = (to === undefined || to === null || to === '') ? a : toAdYear(to);
    if (!a || !b || isNaN(a) || isNaN(b)) return [];
    const out = [];
    for (let y = Math.min(a, b); y <= Math.max(a, b); y++) if (!state.years.has(y)) out.push(y);
    return out;
  }
  function isOpenOverride(d) { return state.opens.has(toIso(d)); }

  // 據點是否開：平日放假、週末補行上班 → 預設不開（可改照常服務）；一般週末 → 不開；其他 → 開
  // 讀取失敗時回傳 null（無法判斷）
  function isServiceDay(d) {
    if (state.error || !state.loaded) return null;
    const iso = toIso(d);
    if (!iso) return null;
    if (state.holidays.has(iso)) return state.opens.has(iso);
    const wd = weekdayOf(iso);
    if (wd === 0 || wd === 6) return state.makeups.has(iso) ? state.opens.has(iso) : false;
    return true;
  }

  // 排課撞到「據點不開」的特殊日子時，回傳說明文字；否則回傳 ''
  function closedReason(d) {
    const iso = toIso(d);
    if (!iso || state.opens.has(iso)) return '';
    const h = state.holidays.get(iso);
    if (h) return `國定假日「${h.note || '放假'}」，據點不開`;
    const m = state.makeups.get(iso);
    if (m) return `星期${WEEK[m.weekday]}補行上班，據點預設不開`;
    return '';
  }

  async function setStationOpen(d, open, by) {
    const iso = toIso(d);
    if (!iso) throw new Error('日期格式不正確');
    const c = db();
    if (open) {
      const now = new Date().toISOString();
      const h = state.holidays.get(iso), m = state.makeups.get(iso);
      const info = { by: (by || getOperator() || ''), at: now, kind: h ? 'holiday' : (m ? 'makeup' : 'other'), note: (h || m || {}).note || '' };
      const { error } = await c.from('daily_work_checklists').upsert([{
        roc_year: parseInt(iso.slice(0, 4), 10) - 1911,
        scope_type: OVERRIDE_SCOPE,
        scope_key: iso,
        task_key: 'open',
        task_label: ('照常服務 ' + iso + ' ' + (info.note || '')).trim().slice(0, 200),
        is_done: true,
        note: JSON.stringify(info),
        updated_at: now
      }], { onConflict: 'roc_year,scope_type,scope_key,task_key' });
      if (error) throw new Error(error.message);
      state.opens.set(iso, info);
    } else {
      const { error } = await c.from('daily_work_checklists').delete()
        .eq('scope_type', OVERRIDE_SCOPE).eq('scope_key', iso);
      if (error) throw new Error(error.message);
      state.opens.delete(iso);
    }
    emit('office-calendar-changed', { date: iso, open: !!open });
  }

  // ---------- CSV 解析 ----------
  function decodeBuffer(buf, enc) {
    if (enc === 'utf-8') return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, '');
    return new TextDecoder('big5').decode(buf).replace(/^﻿/, '');
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { f += '"'; i++; } else q = false;
        } else f += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (ch !== '\r') f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  }

  function cell(v) { return String(v == null ? '' : v).replace(/^﻿/, '').replace(/\s+/g, '').trim(); }

  function findHeader(rows) {
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      if (rows[i].some(c => cell(c) === '西元日期')) return i;
    }
    return -1;
  }

  function analyzeCsv(buf) {
    // 先試 UTF-8；不是合法 UTF-8 或找不到表頭就改用 Big5
    let text = null, encoding = '', rows = null, hIdx = -1;
    try {
      text = decodeBuffer(buf, 'utf-8');
      rows = parseCsv(text);
      hIdx = findHeader(rows);
      encoding = 'UTF-8';
    } catch (e) { hIdx = -1; }
    if (hIdx < 0) {
      try {
        const t2 = decodeBuffer(buf, 'big5');
        const r2 = parseCsv(t2);
        const h2 = findHeader(r2);
        if (h2 >= 0) { text = t2; rows = r2; hIdx = h2; encoding = 'Big5'; }
      } catch (e) {}
    }
    if (hIdx < 0) {
      throw new Error('找不到「西元日期」欄位，已拒絕匯入。\n\n請到政府資料開放平臺下載「一般 CSV」版本的辦公日曆表，不要用「Google行事曆專用」版本。\n' + DATASET_URL);
    }

    const head = rows[hIdx].map(cell);
    const iDate = head.indexOf('西元日期');
    const iHol = head.indexOf('是否放假');
    const iNote = head.indexOf('備註');
    if (iHol < 0) throw new Error('找不到「是否放假」欄位，已拒絕匯入。請確認下載的是一般 CSV 版本。');

    const byYear = new Map();
    const errs = [];
    for (let r = hIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const raw = cell(row[iDate]);
      if (!raw) continue;
      const m = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
      if (!m) { errs.push(`第 ${r + 1} 列：日期格式不對「${raw}」`); continue; }
      const y = +m[1], mo = +m[2], d = +m[3];
      const dt = new Date(y, mo - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) { errs.push(`第 ${r + 1} 列：沒有這一天「${raw}」`); continue; }
      const hv = cell(row[iHol]);
      if (hv !== '0' && hv !== '2') { errs.push(`第 ${r + 1} 列（${raw}）：「是否放假」應為 0 或 2，檔案裡是「${hv}」`); continue; }
      const iso = `${m[1]}-${m[2]}-${m[3]}`;
      if (!byYear.has(y)) byYear.set(y, new Map());
      const ym = byYear.get(y);
      if (ym.has(iso)) { errs.push(`第 ${r + 1} 列：日期重複 ${iso}`); continue; }
      ym.set(iso, {
        date: iso,
        weekday: dt.getDay(),
        is_holiday: hv === '2',
        note: iNote >= 0 ? String(row[iNote] == null ? '' : row[iNote]).trim() : ''
      });
    }
    if (errs.length) {
      throw new Error('檔案內容有問題，已拒絕匯入：\n' + errs.slice(0, 8).join('\n') + (errs.length > 8 ? `\n…共 ${errs.length} 處` : ''));
    }
    if (!byYear.size) throw new Error('檔案裡沒有任何日期資料，已拒絕匯入。');

    const years = [];
    [...byYear.keys()].sort((a, b) => a - b).forEach(y => {
      const list = [...byYear.get(y).values()].sort((a, b) => a.date.localeCompare(b.date));
      const expected = isLeap(y) ? 366 : 365;
      if (list.length !== expected) {
        throw new Error(`${y - 1911} 年（${y}）檔案裡只有 ${list.length} 天，應該是 ${expected} 天：檔案不完整，已拒絕匯入。\n請重新下載完整的年度辦公日曆表。`);
      }
      years.push({
        year: y,
        rows: list,
        days: list.length,
        workdays: list.filter(x => !x.is_holiday).length,
        weekdayHolidays: list.filter(x => x.is_holiday && x.weekday >= 1 && x.weekday <= 5),
        weekendMakeups: list.filter(x => !x.is_holiday && (x.weekday === 0 || x.weekday === 6))
      });
    });
    return { encoding, years };
  }

  // ---------- 樣式 ----------
  function injectCss() {
    if (document.getElementById('oc-style')) return;
    const st = document.createElement('style');
    st.id = 'oc-style';
    st.textContent = `
      .oc-bar { margin: 0 0 8px 0; font-size: 0.84rem; }
      .oc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .oc-status { font-weight: bold; color: #166534; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 999px; padding: 3px 10px; }
      .oc-status.oc-none { color: #b91c1c; background: #fef2f2; border-color: #fecaca; }
      .oc-status.oc-wait { color: #475569; background: #f1f5f9; border-color: #cbd5e1; }
      .oc-op { display: inline-flex; align-items: center; gap: 4px; font-weight: bold; color: #475569; }
      .oc-op input { width: 110px; padding: 4px 7px; border: 1px solid #cbd5e1; border-radius: 5px; font-size: 0.84rem; }
      .oc-op input.oc-need { border-color: #dc2626; box-shadow: 0 0 0 2px #fecaca; }
      .oc-btn { padding: 5px 11px; border: 1px solid #2c5e4f; background: #2c5e4f; color: #fff; border-radius: 6px; font-weight: bold; font-size: 0.82rem; cursor: pointer; }
      .oc-btn:hover { background: #1e4237; }
      .oc-btn:disabled { opacity: 0.6; cursor: wait; }
      .oc-link { color: #2563eb; font-weight: bold; font-size: 0.8rem; }
      .oc-msgs:empty { display: none; }
      .oc-msgs { margin-top: 6px; display: flex; flex-direction: column; gap: 4px; }
      .oc-err { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 5px 10px; font-weight: bold; white-space: pre-line; }
      .oc-ok { color: #166534; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 5px 10px; font-weight: bold; }
      .oc-overlay { position: fixed; inset: 0; z-index: 10050; background: rgba(15,23,42,0.5); display: flex; align-items: center; justify-content: center; padding: 16px; }
      .oc-card { background: #fff; border-radius: 12px; width: min(760px, 100%); max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(0,0,0,0.35); font-family: "Microsoft JhengHei", sans-serif; color: #1e293b; }
      .oc-head { padding: 14px 18px; border-bottom: 1px solid #e2e8f0; font-weight: bold; font-size: 1.05rem; color: #2c5e4f; }
      .oc-sub { font-size: 0.82rem; font-weight: normal; color: #475569; margin-top: 4px; }
      .oc-body { padding: 12px 18px; overflow-y: auto; flex: 1; }
      .oc-year { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; }
      .oc-year-title { font-weight: bold; font-size: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
      .oc-over { color: #fff; background: #dc2626; border-radius: 4px; padding: 1px 7px; font-size: 0.78rem; }
      .oc-new { color: #166534; background: #dcfce7; border-radius: 4px; padding: 1px 7px; font-size: 0.78rem; }
      .oc-sec { font-size: 0.86rem; font-weight: bold; margin: 8px 0 4px 0; }
      .oc-sec.red { color: #b91c1c; }
      .oc-sec.blue { color: #1d4ed8; }
      .oc-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 3px 10px; font-size: 0.85rem; }
      .oc-list div { padding: 2px 6px; border-radius: 4px; }
      .oc-list.red div { background: #fef2f2; }
      .oc-list.blue div { background: #eff6ff; }
      .oc-list b { display: inline-block; min-width: 72px; }
      .oc-none-txt { font-size: 0.84rem; color: #64748b; }
      .oc-foot { padding: 12px 18px; border-top: 1px solid #e2e8f0; display: flex; gap: 8px; justify-content: flex-end; align-items: center; }
      .oc-foot .oc-hint { margin-right: auto; font-size: 0.8rem; color: #64748b; }
      .oc-cancel { padding: 7px 14px; border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 6px; font-weight: bold; cursor: pointer; }
      @media print { .oc-bar, .oc-overlay { display: none !important; } }
    `;
    document.head.appendChild(st);
  }

  // ---------- 匯入前確認視窗 ----------
  function confirmImport(parsed, fileName, operator) {
    injectCss();
    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.className = 'oc-overlay';
      const yearsHtml = parsed.years.map(y => {
        const old = state.years.get(y.year);
        const oldTxt = old
          ? `<span class="oc-over">已匯入過，會覆蓋</span><span class="oc-sub">上次：${esc(String(old.imported_at || '').slice(0, 10))}${old.updated_by ? ' 由 ' + esc(old.updated_by) : ''} 匯入${old.file_name ? '（' + esc(old.file_name) + '）' : ''}</span>`
          : '<span class="oc-new">新年度</span>';
        const hol = y.weekdayHolidays.length
          ? `<div class="oc-list red">${y.weekdayHolidays.map(x => `<div><b>${mdw(x.date)}</b>${esc(x.note || '（無備註）')}</div>`).join('')}</div>`
          : '<div class="oc-none-txt">無</div>';
        const mk = y.weekendMakeups.length
          ? `<div class="oc-list blue">${y.weekendMakeups.map(x => `<div><b>${mdw(x.date)}</b>${esc(x.note || '補行上班')}</div>`).join('')}</div>`
          : '<div class="oc-none-txt">無</div>';
        return `
          <div class="oc-year">
            <div class="oc-year-title">${y.year - 1911} 年（${y.year}）<span class="oc-sub">共 ${y.days} 天、上班 ${y.workdays} 天</span>${oldTxt}</div>
            <div class="oc-sec red">平日放假（星期一～五放假，共 ${y.weekdayHolidays.length} 天）</div>${hol}
            <div class="oc-sec blue">補行上班（星期六、日上班，共 ${y.weekendMakeups.length} 天）</div>${mk}
          </div>`;
      }).join('');
      ov.innerHTML = `
        <div class="oc-card" role="dialog" aria-modal="true">
          <div class="oc-head">匯入前確認：請對照人事行政總處辦公日曆表
            <div class="oc-sub">檔案：${esc(fileName)}（${esc(parsed.encoding)}）　操作人員：${esc(operator)}</div>
          </div>
          <div class="oc-body">${yearsHtml}</div>
          <div class="oc-foot">
            <span class="oc-hint">日期都對了再按確定；按了才會寫入資料庫。</span>
            <button type="button" class="oc-cancel" data-act="no">取消</button>
            <button type="button" class="oc-btn" data-act="yes">確定寫入資料庫</button>
          </div>
        </div>`;
      const done = (v) => { ov.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
      ov.addEventListener('click', e => {
        if (e.target === ov) return done(false);
        const act = e.target.closest('[data-act]');
        if (act) done(act.dataset.act === 'yes');
      });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(ov);
    });
  }

  // ---------- 寫入資料庫 ----------
  async function writeYears(parsed, fileName, operator) {
    const c = db();
    for (const y of parsed.years) {
      const now = new Date().toISOString();
      const rows = y.rows.map(x => ({
        date: x.date,
        weekday: x.weekday,
        is_holiday: x.is_holiday,
        note: x.note || null,
        updated_by: operator,
        updated_at: now
      }));
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await c.from('office_calendar').upsert(rows.slice(i, i + 200), { onConflict: 'date' });
        if (error) throw new Error(`${y.year - 1911} 年日期寫入失敗：${error.message}`);
      }
      // 年份資料最後才寫：日期全部寫完才算「已匯入」
      const { error: e2 } = await c.from('office_calendar_years').upsert([{
        year: y.year,
        days: y.days,
        workdays: y.workdays,
        file_name: fileName,
        updated_by: operator,
        imported_at: now
      }], { onConflict: 'year' });
      if (e2) throw new Error(`${y.year - 1911} 年年度資料寫入失敗：${e2.message}`);
    }
  }

  // ---------- 工具列 ----------
  function mountBar(el, opts) {
    opts = opts || {};
    if (typeof el === 'string') el = document.getElementById(el) || document.querySelector(el);
    if (!el) throw new Error('mountBar：找不到要放工具列的元素');
    injectCss();
    el.classList.add('oc-bar');
    el.innerHTML = `
      <div class="oc-row">
        <span class="oc-status oc-wait" data-r="status">辦公日曆讀取中…</span>
        <label class="oc-op">操作人員 <input type="text" data-r="op" placeholder="必填" autocomplete="off"></label>
        <button type="button" class="oc-btn" data-r="btn">匯入辦公日曆 CSV</button>
        <input type="file" accept=".csv,text/csv" data-r="file" style="display:none;">
        <a class="oc-link" href="${DATASET_URL}" target="_blank" rel="noopener" title="下載「一般 CSV」版，不要下載「Google行事曆專用」版">下載辦公日曆表（政府資料開放平臺）</a>
      </div>
      <div class="oc-msgs" data-r="msgs"></div>`;
    const $ = (k) => el.querySelector(`[data-r="${k}"]`);
    const opInput = $('op'), btn = $('btn'), fileInput = $('file');
    opInput.value = getOperator();
    let flash = null; // { type: 'ok' | 'err', text }

    opInput.addEventListener('input', () => {
      setOperator(opInput.value);
      if (opInput.value.trim()) opInput.classList.remove('oc-need');
    });

    btn.addEventListener('click', () => {
      const name = opInput.value.trim();
      if (!name) {
        opInput.classList.add('oc-need');
        flash = { type: 'err', text: '請先填寫「操作人員」姓名，才能匯入辦公日曆。' };
        refresh();
        opInput.focus();
        return;
      }
      setOperator(name);
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const operator = opInput.value.trim();
      if (!operator) { opInput.classList.add('oc-need'); return; }
      flash = null;
      let parsed;
      try {
        parsed = analyzeCsv(await file.arrayBuffer());
      } catch (e) {
        flash = { type: 'err', text: e.message || String(e) };
        refresh();
        alert(flash.text);
        return;
      }
      if (!(await confirmImport(parsed, file.name, operator))) {
        flash = { type: 'err', text: '已取消匯入，資料庫沒有變更。' };
        refresh();
        return;
      }
      btn.disabled = true;
      btn.textContent = '寫入中…';
      try {
        await writeYears(parsed, file.name, operator);
        const label = parsed.years.map(y => (y.year - 1911) + ' 年').join('、');
        try { await load(true); } catch (e) {}
        flash = { type: 'ok', text: `已匯入 ${label} 辦公日曆（操作人員：${operator}）` };
        emit('office-calendar-changed', { imported: parsed.years.map(y => y.year) });
        if (typeof opts.onImported === 'function') { try { opts.onImported(parsed.years.map(y => y.year)); } catch (e) {} }
      } catch (e) {
        flash = { type: 'err', text: '匯入失敗：' + (e.message || e) + '\n請重新匯入一次；在成功之前，該年度不會標示為已匯入。' };
        try { await load(true); } catch (e2) {}
        alert(flash.text);
      } finally {
        btn.disabled = false;
        btn.textContent = '匯入辦公日曆 CSV';
        refresh();
      }
    });

    function refresh() {
      const st = $('status');
      const msgs = [];
      if (state.error) {
        st.className = 'oc-status oc-none';
        st.textContent = '辦公日曆讀取失敗';
        msgs.push(`<div class="oc-err">${esc(state.error)}</div>`);
      } else if (!state.loaded) {
        st.className = 'oc-status oc-wait';
        st.textContent = '辦公日曆讀取中…';
      } else {
        const ys = importedYears();
        if (ys.length) {
          st.className = 'oc-status';
          st.textContent = '已匯入辦公日曆：' + ys.map(y => (y - 1911) + ' 年').join('、');
          st.title = ys.map(y => {
            const r = state.years.get(y);
            return `${y - 1911} 年：${String(r.imported_at || '').slice(0, 10)}${r.updated_by ? ' 由 ' + r.updated_by : ''} 匯入${r.file_name ? '（' + r.file_name + '）' : ''}`;
          }).join('\n');
        } else {
          st.className = 'oc-status oc-none';
          st.textContent = '尚未匯入任何年度的辦公日曆';
          st.title = '';
        }
        if (state.overrideError) msgs.push(`<div class="oc-err">${esc(state.overrideError)}</div>`);
        if (typeof opts.range === 'function') {
          let rg = null;
          try { rg = opts.range(); } catch (e) {}
          if (rg) {
            const miss = Array.isArray(rg) ? missingYears(rg[0], rg[1]) : missingYears(rg, rg);
            miss.forEach(y => msgs.push(`<div class="oc-err">${y - 1911} 年辦公日曆尚未匯入，天數不可信</div>`));
          }
        }
      }
      if (flash) msgs.push(`<div class="${flash.type === 'ok' ? 'oc-ok' : 'oc-err'}">${esc(flash.text)}</div>`);
      $('msgs').innerHTML = msgs.join('');
    }

    global.addEventListener('office-calendar-loaded', refresh);
    global.addEventListener('office-calendar-changed', refresh);
    refresh();
    if (!state.loaded && !state.loadingPromise && !state.error) load().catch(() => {});
    return { el, refresh };
  }

  const api = {
    load, holiday, makeup, hasYear, missingYears, mountBar,
    isOpenOverride, setStationOpen, isServiceDay, closedReason,
    importedYears, yearInfo, toIso,
    get loaded() { return state.loaded; },
    get error() { return state.error; },
    get overrideError() { return state.overrideError; },
    DATASET_URL
  };
  global.OfficeCal = api;
})(window);
