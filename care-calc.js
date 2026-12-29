/* =========================================================================
 * care-calc.js — 關懷核銷計算（關懷每季核銷統計、年度執行概況考核表共用）
 * 核定補助：讀「關懷每季核銷統計 → 核定金額設定區」（儲存名稱 lz_care_approved_cfg_年度，由 cloud-store.js 同步），
 *           要放在 cloud-store.js 後面。
 * 實際支出：由每月業務費、臨時人員時數、專職薪資記錄自動帶入。
 * 還沒登錄齊的項目會列在 pending（待補），畫面用橘色提醒；不自行推估實際支出。
 * 個資：專職人員薪資金額只存雲端，不可寫在這裡。
 * ========================================================================= */
(function () {
  'use strict';
  const DEFAULT_CFG = {
    biz_county: 34200,      // 縣府1級業務費（年度）
    biz_ncfa: 145800,       // 社家署1級業務費（年度）
    meal_annual: 120000,    // 餐飲加值費（年度）
    meal_town: 2000,        // 鎮公所每月補貼
    tier_annual: 300000,    // 第2級/第3級據點加值費（年度）
    ft_salary: null,        // 專職人員月薪：只存雲端，不可把金額寫在這裡
    ft_burden: null,        // 雇主每月勞健保等負擔：只存雲端，不可把金額寫在這裡
    ft_bonus_months: 1.5,   // 年終獎金月數（僅計入含12月之期別）
    ft_bonus_served: 12,    // 當年度實際做滿的月數（年終按 ÷12 比例計算，整年在職＝12）
    equip_curr: 0,          // 設備費-經常門（不分月，直接代入）
    equip_cap: 0            // 設備費-資本門（不分月，直接代入）
  };
  const EXPENSE_FIELDS = ['food_fee', 'gas_fee', 'internet_fee', 'phone_fee', 'electricity_fee', 'water_fee', 'temp_labor_fee'];
  const cfgKey = y => `lz_care_approved_cfg_${y}`;
  const n0 = v => Number(v || 0);
  const fmt = n => Math.round(n0(n)).toLocaleString('en-US');

  function readSaved(y) {
    try { return JSON.parse(localStorage.getItem(cfgKey(y)) || 'null'); } catch (e) { return null; }
  }

  // 本年度還沒填月薪／勞健保負擔時，沿用雲端裡最近一個年度填過的數字（先找以前，再找以後）
  function loadCfg(year) {
    const cfg = { ...DEFAULT_CFG, ...(readSaved(year) || {}) };
    const keys = ['ft_salary', 'ft_burden'];
    for (let d = 1; d <= 10; d++) {
      for (const y of [year - d, year + d]) {
        if (keys.every(k => cfg[k] != null)) return cfg;
        const o = readSaved(y);
        if (o) keys.forEach(k => { if (cfg[k] == null && o[k] != null) cfg[k] = Number(o[k]); });
      }
    }
    return cfg;
  }

  function staffPayMissing(cfg) { return !(Number(cfg.ft_salary) > 0) || cfg.ft_burden == null; }

  // 年終獎金＝月薪 × 年終月數 × 實際做滿月數 ÷ 12
  function yearEndBonus(cfg) {
    return Math.round(Number(cfg.ft_salary) * Number(cfg.ft_bonus_months) * Number(cfg.ft_bonus_served) / 12);
  }

  // 單月金額、年終加計（月份含 12 月才加）、這些月份的核定補助合計；設備費不分月，直接帶全額
  function approved(cfg, months, key) {
    let monthly = null, bonus = 0;
    if (key === 'biz') monthly = (Number(cfg.biz_county) + Number(cfg.biz_ncfa)) / 12;
    else if (key === 'meal_bonus') monthly = Number(cfg.meal_annual) / 12 + Number(cfg.meal_town);
    else if (key === 'tier_bonus') monthly = Number(cfg.tier_annual) / 12;
    else if (key === 'fulltime') {
      monthly = Number(cfg.ft_salary) + Number(cfg.ft_burden);
      if (months.includes(12)) bonus = yearEndBonus(cfg);
    } else return { monthly: null, bonus: 0, total: Math.round(n0(cfg[key])) };
    return { monthly, bonus, total: Math.round(monthly * months.length) + bonus };
  }

  // data = { exp: monthly_business_expenses, temp: temp_staff_hours, pay: fulltime_payroll_records }
  function monthExpense(data, m) {
    const found = data.exp.find(r => Number(r.month) === Number(m) && (r.program_type === '關懷' || !r.program_type)) || {};
    // 若 temp_staff_hours 有該月記錄，計算臨時酬勞費並與 found.temp_labor_fee 取有效值
    const calcTemp = data.temp.filter(t => Number(t.month) === Number(m))
      .reduce((s, t) => s + Math.round(Number(t.work_days || 0) * Number(t.hours_per_day || 3) * Number(t.hourly_rate || 196)), 0);
    const obj = {};
    EXPENSE_FIELDS.forEach(f => { obj[f] = n0(found[f]); });
    if (calcTemp > 0) obj.temp_labor_fee = calcTemp;
    obj.total = EXPENSE_FIELDS.reduce((s, f) => s + obj[f], 0);
    return obj;
  }

  function payGross(p) {
    return Number(p.gross_salary) > 0 ? Number(p.gross_salary) : (n0(p.net_salary) + n0(p.labor_self) + n0(p.health_self));
  }
  function monthFulltime(data, m) {
    return data.pay.filter(p => Number(p.month) === Number(m))
      .reduce((s, p) => s + payGross(p) + n0(p.labor_employer) + n0(p.health_employer) + n0(p.pension_employer), 0);
  }

  // 自動帶入的實際支出與待補項目
  // 規則：業務費＋食材費（全部記錄）都算在「1.業務費」；超過核定才能全額領「2.餐飲加值費」「3.據點加值費」
  function autoActuals(cfg, months, data, manualBiz) {
    const app = k => approved(cfg, months, k).total;
    const biz = months.reduce((s, m) => s + monthExpense(data, m).total, 0);
    const ft = months.reduce((s, m) => s + monthFulltime(data, m), 0);
    const bizUsed = manualBiz != null ? manualBiz : biz;
    const reached = bizUsed > 0 && bizUsed > app('biz');
    const actual = {
      biz, meal_bonus: reached ? app('meal_bonus') : 0, tier_bonus: reached ? app('tier_bonus') : 0,
      fulltime: ft, equip_curr: 0, equip_cap: 0
    };
    const pending = {};
    const mTxt = a => a.join('、') + '月';
    const noBiz = months.filter(m => monthExpense(data, m).total === 0);
    const noFood = months.filter(m => !noBiz.includes(m) && monthExpense(data, m).food_fee === 0);
    const bizMsg = [];
    if (noBiz.length) bizMsg.push(`${mTxt(noBiz)}業務費未登錄`);
    if (noFood.length) bizMsg.push(`${mTxt(noFood)}食材費未登錄`);
    if (!bizMsg.length && !reached) bizMsg.push(`還差 ${fmt(app('biz') - biz + 1)} 元才超過核定`);
    if (bizMsg.length) pending.biz = bizMsg.join('，');
    if (!reached) pending.meal_bonus = pending.tier_bonus = '業務費超過核定後自動帶入';
    const ftMsg = [];
    const noPay = months.filter(m => monthFulltime(data, m) === 0);
    if (noPay.length) ftMsg.push(`${mTxt(noPay)}薪資未登錄`);
    // 薪資記錄沒有年終欄位：12 月薪資沒有高於月薪，就表示年終還沒算進實支
    if (months.includes(12) && !staffPayMissing(cfg) && yearEndBonus(cfg) > 0) {
      const dec = data.pay.filter(p => Number(p.month) === 12).reduce((s, p) => s + payGross(p), 0);
      if (dec <= Number(cfg.ft_salary)) ftMsg.push(`年終獎金 ${fmt(yearEndBonus(cfg))} 元未列入`);
    }
    if (ftMsg.length) pending.fulltime = ftMsg.join('，');
    ['equip_curr', 'equip_cap'].forEach(k => { if (app(k) > 0) pending[k] = '實際支出未輸入'; });
    return { actual, pending };
  }

  // 組出一期的完整數字；savedItems 裡標記 manual 的實際支出以手動輸入為準
  function livePeriod(cfg, months, data, savedItems) {
    const mb = (savedItems || []).find(i => i.key === 'biz' && i.manual);
    const auto = autoActuals(cfg, months, data, mb ? n0(mb.actualTotal) : null);
    const items = Object.keys(auto.actual).map(key => {
      const s = (savedItems || []).find(i => i.key === key);
      const manual = !!(s && s.manual);
      const app = approved(cfg, months, key).total;
      const tot = manual ? n0(s.actualTotal) : auto.actual[key];
      return { key, approved: app, actualTotal: tot, subsidy: Math.min(app, tot), self: Math.max(0, tot - app), manual, pending: manual ? '' : (auto.pending[key] || '') };
    });
    return items;
  }

  async function fetchYear(client, year) {
    const [e, p, t] = await Promise.all(['monthly_business_expenses', 'fulltime_payroll_records', 'temp_staff_hours']
      .map(tb => client.from(tb).select('*').eq('roc_year', year)));
    const bad = e.error || p.error || t.error;
    if (bad) throw bad;
    return { exp: e.data || [], pay: p.data || [], temp: t.data || [] };
  }

  window.LZCare = { DEFAULT_CFG, cfgKey, loadCfg, staffPayMissing, yearEndBonus, approved, monthExpense, monthFulltime, livePeriod, fetchYear };
})();
