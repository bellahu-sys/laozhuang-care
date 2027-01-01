/* =========================================================================
 * food-planner.js — 食材收據要開多少（關懷、長照一起計算，共用）
 * 原本在每日菜單管理.html，2026-12-21 移出。需要頁面有 #rocYearSelect、#monthSelect。
 *   食材費收據管理：LZ_FOOD.mount(元素, supabase 連線)   → 完整的重點表、Gemini 指令、經費計算
 *   關懷／長照核銷食材費：LZ_FOOD.mountLine(元素, 'care'／'ltc', supabase 連線) → 只有自己那一行
 *   年月改變時呼叫 LZ_FOOD.refresh()；匯入、清除收據後呼叫 LZ_FOOD.refresh(true)
 * 規則：關懷 業務費＋食材費要超過核定業務費；長照 講師鐘點費＋食材費要超過核定；以整季計算，每個月至少 1 張收據。
 * ========================================================================= */
(function () {
  'use strict';
  let client = null;
  function db() { return client; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  const CSS = `.fp{--card:#edf1f5;--card2:#f4f7fa;--line:#c9d3dd;--ink:#23303d;--sub:#5d6c7b;--accent:#3b5f80;--care-dark:#355a48;--care-soft:#d2e3d8;--care:#4f7d66;--ltc:#4b6a9b;--ltc-dark:#30496f;--ltc-soft:#cfdbeb;--ok:#2f7a52;--bad:#b04545;--warn:#a0652a;color:var(--ink)}
.fp input[type=number]{font-family:inherit;font-size:.95rem;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:6px;padding:.3rem .5rem}
.fp button{font-family:inherit;font-size:.92rem;cursor:pointer;border-radius:6px;border:1px solid var(--line);background:var(--card2);color:var(--ink);padding:.35rem .8rem}
.fp button:hover{filter:brightness(.96)}
.fp button.btn-pri{background:var(--accent);border-color:var(--accent);color:#f4f7fa;font-weight:bold}
.fp button.sm{font-size:.82rem;padding:.15rem .55rem}
.fp .hint{font-size:.85rem;color:var(--sub);line-height:1.55}
.fp #aiBtns{display:flex;gap:.5rem;flex-wrap:wrap}
.fp .ai{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin:0 0 .8rem}
.fp-line{border:1px solid #b98f3c;background:#faf1d4;border-radius:8px;padding:.6rem .9rem;margin-top:.8rem;font-size:1rem;line-height:1.6}
.fp-line b{font-size:1.2rem;color:#8c2f2f} .fp-line b.done{color:#2f7a52} .fp-line a{margin-left:.6rem;color:#1d4ed8}
.fp table.sum{width:100%;border-collapse:collapse;table-layout:fixed;background:var(--card2);border:1px solid #64748b}
.fp table.sum th,.fp table.sum td{border:1px solid #8a98a8;padding:.45rem .5rem;text-align:center;font-variant-numeric:tabular-nums}
.fp table.sum th{background:#dbe3ea;font-weight:normal;font-size:.92rem}
.fp table.sum td{font-size:1.1rem}
.fp table.sum small{display:block;font-size:.8rem;color:var(--sub);line-height:1.45;font-weight:normal}
.fp table.sum small.t-warn{color:#b3471d;font-weight:bold;font-size:.88rem}
.fp table.sum .plan{font-weight:bold;font-size:1.15rem}
.fp table.sum tr.care .plan{background:var(--care-soft);color:var(--care-dark)}
.fp table.sum tr.ltc .plan{background:var(--ltc-soft);color:var(--ltc-dark)}
.fp table.sum th.mon{background:#ead9a8;font-weight:bold;font-size:1.1rem;color:#5b3d10}
.fp table.sum td.mon{padding:.65rem .5rem;vertical-align:middle}
.fp table.sum td.mon small{font-size:.9rem;line-height:1.5}
.fp table.sum td.mon .st{display:block;font-size:1rem;font-weight:bold;line-height:1.3}
.fp table.sum td.mon .st:empty{display:none}
.fp table.sum td.mon input{font-size:1.35rem;line-height:1.3}
.fp table.sum td.mon input::placeholder{font-size:1.25rem;font-weight:bold;opacity:1}
.fp table.sum td.mon.done input::placeholder{color:var(--ok)}
.fp table.sum td.mon.need{background:#fbe3dc;box-shadow:inset 0 0 0 3px #b3402f}
.fp table.sum td.mon.need .st,.fp table.sum td.mon.need input,.fp table.sum td.mon.need input::placeholder{color:#a32a1c}
.fp table.sum td.mon.need input{font-size:1.9rem}
.fp table.sum td.mon input:focus::placeholder{color:transparent}
.fp table.sum td.say{text-align:left;font-size:.95rem;line-height:1.6;background:var(--card)}
.fp table.sum input{width:100%;border:none;background:transparent;text-align:center;font-size:1.2rem;font-weight:bold;padding:.1rem;border-radius:0;-moz-appearance:textfield;appearance:textfield}
.fp table.sum input::-webkit-inner-spin-button,.fp table.sum input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.fp table.sum input::placeholder{color:var(--ink);font-weight:normal;font-size:1.1rem}
.fp table.sum input:focus::placeholder{color:transparent}
.fp table.sum input:hover{background:#e3e9ef}
.fp table.sum input:focus{outline:2px solid var(--accent);background:#fff}
.fp table.sum td.mon.one{background:#faf1d4}
.fp table.sum td.mon.one .st{color:#8a5212;font-size:1.15rem;margin-bottom:.3rem}
.fp table.sum td.mon.one input{width:88%;max-width:9.5rem;background:#fff;border:1.5px solid #c59b48;border-radius:6px;padding:.25rem .4rem;margin:0 auto .2rem;font-size:1.3rem;color:#8a5212}
.fp table.sum td.mon.one input:hover{background:#fffdf7;border-color:#9e7424}
.fp table.sum td.mon.one input:focus{background:#fff;border-color:var(--accent)}
.fp table.sum td.mon.one input::placeholder{color:#9a8255;font-size:.95rem;font-weight:normal;opacity:1}
.fp table.sum td.mon.one input:focus::placeholder{color:transparent}
.fp table.sum td.mon.one small{color:#7a531a;font-size:.82rem}
.fp .t-ok{color:var(--ok)}
.fp .t-bad{color:var(--bad);font-weight:bold}
.fp .t-warn{color:var(--warn);font-weight:bold}
@media (max-width:760px){.fp .sumwrap{overflow-x:auto}.fp table.sum{min-width:760px}}
.fp details.how{margin-top:1rem;border:1px solid var(--line);border-radius:8px;background:var(--card2)}
.fp details.how>summary{cursor:pointer;padding:.6rem .9rem;font-weight:bold}
.fp details.how>summary small{font-weight:normal;color:var(--sub);margin-left:.5rem}
.fp .how-in{padding:.2rem .9rem .9rem}
.fp .how-in h3{font-size:1rem;margin:.9rem 0 .4rem;padding-left:.5rem;border-left:5px solid}
.fp .how-in h3.care{border-color:var(--care);color:var(--care-dark)}
.fp .how-in h3.ltc{border-color:var(--ltc);color:var(--ltc-dark)}
.fp .settings{display:flex;flex-wrap:wrap;gap:.6rem 1.4rem;align-items:center;font-size:.9rem;margin-bottom:.4rem}
.fp .settings input{width:7rem;text-align:right}
.fp table.calc{width:100%;border-collapse:collapse;font-size:.92rem;margin:.5rem 0}
.fp table.calc th,.fp table.calc td{border:1px solid #aab6c2;padding:.3rem .55rem;text-align:right;font-variant-numeric:tabular-nums}
.fp table.calc th{background:#dbe3ea;font-weight:normal}
.fp table.calc th:first-child,.fp table.calc td:first-child{text-align:left}
.fp table.calc tr.sumrow td{font-weight:bold;background:#e6ebf0}
.fp .steps{margin:.3rem 0 0;padding-left:1.4rem;font-size:.92rem;line-height:1.75}
.fp .notes{font-size:.85rem;color:#7a4e1f;line-height:1.6;margin-top:.4rem}`;
  const TPL = `<div class="ai"><b>複製給 Gemini 的採購估算指令：</b><span id="aiBtns"></span></div>
    <div class="sumwrap"><table class="sum" id="sumTable"></table></div>
    <div class="hint" style="margin-top:.4rem"><b>長照每個月都要超過單月核定；關懷看三個月合計。</b>每個月至少要有 1 張收據，點數字可以自己改。顯示「開 1 張就好」是整季已達標，但每個月至少要有 1 張收據；可直接在該格輸入這張要開多少元（5,000 元以內），留空則預設開約 4,000 元。<button class="sm" id="resetPlanBtn" style="display:none" onclick="LZ_FOOD.resetTargetsAndRecalc()">恢復建議金額</button></div>
    <div class="notes" id="budgetNotes"></div>

    <details class="how" open>
      <summary>經費如何計算<small>核定金額設定、每月明細、計算過程</small></summary>
      <div class="how-in">
        <h3 class="care">關懷：業務費＋食材費，要超過核定業務費</h3>
        <div class="settings">
          <label>年度核定 <input type="number" id="careAnnualInput" value="180000" step="10000" oninput="LZ_FOOD.onCareAnnualInput(this)"> 元</label>
          <label>÷ 12 ＝ 單月 <input type="number" id="careMonthlyApprovedInput" value="15000" step="1000" oninput="LZ_FOOD.onCareMonthlyInput(this)"> 元</label>
          <label>每月最多可超出 <input type="number" id="overAllowCareInput" value="1000" step="100" min="0" style="width:5rem" oninput="LZ_FOOD.resetTargetsAndRecalc()"> 元</label>
        </div>
        <div class="hint" id="careApprovedSrc"></div>
        <div class="hint" id="careBonusSrc"></div>
        <table class="calc" id="careCalc"></table>
        <ol class="steps" id="careSteps"></ol>

        <h3 class="ltc">長照：講師鐘點費＋食材費，要超過核定金額</h3>
        <div class="settings">
          <label>年度核定 <input type="number" id="ltcAnnualInput" value="480000" step="10000" oninput="LZ_FOOD.resetTargetsAndRecalc()"> 元</label>
          <label>÷ 12 ＝ 單月 <input type="number" id="ltcMonthlyInput" value="40000" step="1000" oninput="LZ_FOOD.onLtcMonthlyInput(this)"> 元</label>
          <label>每月最多可超出 <input type="number" id="overAllowLtcInput" value="1000" step="100" min="0" style="width:5rem" oninput="LZ_FOOD.resetTargetsAndRecalc()"> 元</label>
        </div>
        <table class="calc" id="ltcCalc"></table>
        <ol class="steps" id="ltcSteps"></ol>
      </div>
    </details>`;

  /* ================= 食材收據推估（計算規則與原版相同） ================= */
  const DEFAULT_CARE_CFG = { biz_county: 34200, biz_ncfa: 145800, meal_annual: 120000, meal_town: 2000, tier_annual: 300000 };
  let budgetBasis = { year: null, expenseRows: [], tempRows: [], lecturerRows: [], foodRows: [], warns: [] };
  let BUD = {};          // key: 月份數字或 'Q' → calcBudget 結果
  let targetDirty = {};
  let budgetSeq = 0;
  let CARE_BONUS = { meal: 12000, tier: 25000 };
  // 沒有設定欄位的頁面（關懷／長照各自的收據頁）用的預設值
  const DEFAULT_NUM = { ltcAnnualInput: 480000, overAllowCareInput: 1000, overAllowLtcInput: 1000 };
  let careMonthlyDefault = 15000;

  function fmt(n) { return Math.round(Number(n || 0)).toLocaleString('en-US'); }
  function getNum(id, def) {
    const el = document.getElementById(id);
    const v = el ? parseFloat(el.value) : NaN;
    if (!isNaN(v)) return v;
    return el ? def : (id === 'careMonthlyApprovedInput' ? careMonthlyDefault : DEFAULT_NUM[id] ?? def);
  }

  function readCareApprovedMonthly(rocYear) {
    let cfg = { ...DEFAULT_CARE_CFG };
    let found = false;
    try {
      const raw = localStorage.getItem(`lz_care_approved_cfg_${rocYear}`);
      if (raw) { cfg = { ...cfg, ...JSON.parse(raw) }; found = true; }
    } catch (e) {}
    const monthly = (Number(cfg.biz_county) + Number(cfg.biz_ncfa)) / 12;
    // 達標後可加領的「2.餐飲加值費」「3.第2/3級據點加值費」（單月）
    CARE_BONUS = {
      meal: Math.round(Number(cfg.meal_annual) / 12 + Number(cfg.meal_town)),
      tier: Math.round(Number(cfg.tier_annual) / 12)
    };
    return { monthly: Math.round(monthly), annual: Math.round(monthly * 12), found };
  }
  function showCareSrc(found) {
    setText('careBonusSrc', `達標加領（單月）：2.餐飲加值費 ${fmt(CARE_BONUS.meal)} 元、3.據點加值費 ${fmt(CARE_BONUS.tier)} 元（同樣帶入自「關懷每季核銷統計」核定設定）。`);
    document.getElementById('careApprovedSrc').textContent = found
      ? '年度核定：自動帶入「關懷每季核銷統計」的「1.業務費」（縣府1級＋社家署1級）。'
      : '年度核定：尚未讀到「關懷每季核銷統計」的核定設定，暫用預設值，可直接修改。';
  }
  // 關懷：改年度 → 單月 ÷ 12；改單月 → 年度 × 12（與長照相同）
  function onCareAnnualInput(el) {
    const v = parseFloat(el.value); if (isNaN(v)) return;
    document.getElementById('careMonthlyApprovedInput').value = Math.round(v / 12);
    resetTargetsAndRecalc();
  }
  function onCareMonthlyInput(el) {
    const v = parseFloat(el.value); if (isNaN(v)) return;
    document.getElementById('careAnnualInput').value = Math.round(v * 12);
    resetTargetsAndRecalc();
  }
  function reloadCareApproved() {
    const rocYear = parseInt(document.getElementById('rocYearSelect').value, 10);
    const r = readCareApprovedMonthly(rocYear);
    document.getElementById('careMonthlyApprovedInput').value = r.monthly;
    document.getElementById('careAnnualInput').value = r.monthly * 12;
    showCareSrc(r.found);
    resetTargetsAndRecalc();
  }

  async function loadBudgetBasis(rocYear) {
    const warns = [];
    const safe = async (query, label) => {
      try {
        const { data, error } = await query;
        if (error) { warns.push(`${label}讀取失敗：${error.message}`); return []; }
        return data || [];
      } catch (e) { warns.push(`${label}讀取失敗`); return []; }
    };
    // 食材收據明細筆數多，分批讀完（雲端一次最多回傳 1000 筆）
    const loadFood = async () => {
      let all = [];
      for (let from = 0; ; from += 1000) {
        const part = await safe(db().from('food_receipt_items').select('id, month, plan_type, total_price')
          .eq('roc_year', String(rocYear)).order('id', { ascending: true }).range(from, from + 999), '食材收據');
        all = all.concat(part);
        if (part.length < 1000) return all;
      }
    };
    const [expenseRows, tempRows, lecturerRows, foodRows] = await Promise.all([
      safe(db().from('monthly_business_expenses').select('*').eq('roc_year', rocYear), '每月業務費'),
      safe(db().from('temp_staff_hours').select('*').eq('roc_year', rocYear), '臨時人員時數'),
      safe(db().from('instructor_reimburse_claims').select('*').eq('roc_year', rocYear).eq('program_type', 'LTC'), '長照講師費'),
      loadFood()
    ]);
    budgetBasis = { year: rocYear, expenseRows, tempRows, lecturerRows, foodRows, warns };
  }

  // 已匯入的食材收據當月合計（plan：care 關懷／ltc 長照）
  function receiptFood(plan, m) {
    return Math.round(budgetBasis.foodRows
      .filter(r => r.plan_type === plan && Number(r.month) === Number(m))
      .reduce((s, r) => s + Number(r.total_price || 0), 0));
  }

  function getCareMonthExpense(m) {
    const found = budgetBasis.expenseRows.find(r => Number(r.month) === Number(m) && (r.program_type === '關懷' || !r.program_type)) || {};
    const mTemp = budgetBasis.tempRows.filter(t => Number(t.month) === Number(m));
    const calcTemp = mTemp.reduce((sum, t) => sum + Math.round(Number(t.work_days || 0) * Number(t.hours_per_day || 3) * Number(t.hourly_rate || 196)), 0);
    const tempFee = calcTemp > 0 ? calcTemp : Number(found.temp_labor_fee || 0);
    const utilities = Number(found.gas_fee || 0) + Number(found.internet_fee || 0) + Number(found.phone_fee || 0)
      + Number(found.electricity_fee || 0) + Number(found.water_fee || 0);
    return { nonFood: utilities + tempFee, utilities, tempFee, food: receiptFood('care', m) || Number(found.food_fee || 0) };
  }

  function getLecturerMonthFee(m) {
    return budgetBasis.lecturerRows
      .filter(r => String(r.col_key || '').replace(/講師$/, '').trim() === `${m}月`)
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  }

  function calcBudget(months, careMonthly, ltcAnnual, allowCare, allowLtc) {
    const n = months.length;
    let nonFood = 0, foodRec = 0, lecturer = 0, utilities = 0, tempFee = 0;
    const lecByMonth = [];
    months.forEach(m => {
      const c = getCareMonthExpense(m);
      nonFood += c.nonFood; foodRec += c.food; utilities += c.utilities; tempFee += c.tempFee;
      const l = getLecturerMonthFee(m);
      lecturer += l; lecByMonth.push({ month: m, fee: l });
    });
    const careApproved = Math.round(careMonthly * n);
    const ltcApproved = Math.round(ltcAnnual / 12 * n);
    const build = (need, allow) => {
      const span = Math.round(allow * n);
      if (need < 0) return { need, min: 0, max: 0, target: 0 };
      const min = need + 1;
      const max = need + Math.max(span, 1);
      const target = Math.min(max, Math.max(min, Math.round((min + max) / 2 / 10) * 10));
      return { need, min, max, target };
    };
    return { months, n, careApproved, nonFood, utilities, tempFee, foodRec, care: build(careApproved - nonFood, allowCare),
             ltcApproved, lecturer, lecByMonth, ltc: build(ltcApproved - lecturer, allowLtc),
             mealBonus: CARE_BONUS.meal * n, tierBonus: CARE_BONUS.tier * n };
  }

  function selMonth() { return parseInt(document.getElementById('monthSelect').value, 10); }
  function quarterMonths() { const q = Math.floor((selMonth() - 1) / 3) * 3 + 1; return [q, q + 1, q + 2]; }
  function colKeys() { return [...quarterMonths(), 'Q']; }
  function monthsOf(key) { return key === 'Q' ? quarterMonths() : [key]; }
  function computeFor(key) {
    return calcBudget(monthsOf(key), getNum('careMonthlyApprovedInput', 0), getNum('ltcAnnualInput', 0), getNum('overAllowCareInput', 0), getNum('overAllowLtcInput', 0));
  }
  function colLabel(key) { const q = quarterMonths(); return key === 'Q' ? `整季合計（${q[0]}–${q[2]}月）` : `${key} 月`; }
  function tid(kind, key) { return `${kind}T_${key}`; }

  /* ---------- 整季為準，分配到各月 ----------
     AMT[kind][月] = 該月食材收據總額（已開＋還要開）。核銷以整季為準。
     原則：每個月至少要有 1 張收據（已開過的月份算已經有了），其餘依各月缺口大小分配，不是平均分。 */
  let AMT = { care: {}, ltc: {} };
  const KINDS = ['care', 'ltc'];
  const PLAN = { care: { name: '關懷', used: '業務費' }, ltc: { name: '長照', used: '講師鐘點費' } };
  function regFood(kind, m) { return kind === 'care' ? getCareMonthExpense(m).food : receiptFood('ltc', m); }
  function regSum(kind) { return quarterMonths().reduce((s, m) => s + regFood(kind, m), 0); }
  function usedOf(kind, b) { return kind === 'care' ? b.nonFood : b.lecturer; }
  function approvedOf(kind, b) { return kind === 'care' ? b.careApproved : b.ltcApproved; }
  // 長照：每個月「講師鐘點費＋食材費」都要超過單月核定；關懷：三個月合計超過就好
  function ltcMonthOk(m, food) { return BUD[m].lecturer + (food ?? regFood('ltc', m)) > BUD[m].ltcApproved; }
  function isEnough(kind) {
    if (kind === 'ltc') return quarterMonths().every(m => ltcMonthOk(m));
    const l = BUD.Q[kind]; return l.need < 0 || regSum(kind) >= l.min;
  }
  function leftOf(kind, m) { return Math.max(0, Number(AMT[kind][m] || 0) - regFood(kind, m)); }
  function allocate(kind) {
    const ms = quarterMonths();
    ms.forEach(m => { AMT[kind][m] = regFood(kind, m); });
    if (isEnough(kind)) return;
    if (kind === 'ltc') {
      ms.forEach(m => { if (!ltcMonthOk(m)) AMT.ltc[m] = Math.max(regFood('ltc', m), BUD[m].ltc.target); });
      return;
    }
    const rem = BUD.Q[kind].target - regSum(kind);
    // 先依各月缺口（單月核定 − 已登錄費用 − 已開食材）比例分配
    let w = ms.map(m => Math.max(0, BUD[m][kind].need - regFood(kind, m)));
    if (w.every(x => x === 0)) w = ms.map(() => 1);
    const sum = arr => arr.reduce((x, y) => x + y, 0);
    let share = w.map(x => rem * x / sum(w));
    // 還沒有收據、又分不到金額的月份，至少留 1 張收據的金額，由其他月份勻出來
    const none = ms.map(m => regFood(kind, m) <= 0);
    const one = Math.min(ONE_RECEIPT, rem * 0.6 / Math.max(1, none.filter(Boolean).length));
    const lift = share.map((v, i) => none[i] && v < one);
    if (lift.some(Boolean) && !lift.every(Boolean)) {
      const others = sum(share.filter((v, i) => !lift[i])), rest = rem - one * lift.filter(Boolean).length;
      share = share.map((v, i) => lift[i] ? one : v * rest / others);
    }
    // 取整到 10 元，尾差放在金額最大的月份
    const amt = share.map(v => Math.round(v / 10) * 10);
    amt[share.indexOf(Math.max(...share))] += rem - sum(amt);
    amt.forEach((v, i) => { AMT[kind][ms[i]] += v; });
  }
  // 整季已達標、但還沒有收據也沒填金額的月份：建議開 1 張就好（未自訂金額時預設開約 4,000 元）
  const ONE_RECEIPT = 3500;
  const ONE_RECEIPT_DEFAULT = 4000;
  function isMonthEnough(kind, m) { return kind === 'ltc' ? ltcMonthOk(m) : isEnough(kind); }
  function oneReceiptMonths(kind, months) {
    return months.filter(m => isMonthEnough(kind, m) && regFood(kind, m) <= 0 && leftOf(kind, m) <= 0);
  }
  // 該月實際要開給 Gemini 的金額（開 1 張就好若未填金額，預設 4,000 元）
  function planAmt(kind, m) {
    const left = leftOf(kind, m);
    if (left > 0) return left;
    return oneReceiptMonths(kind, [m]).length ? ONE_RECEIPT_DEFAULT : 0;
  }
  function qSum(kind) { return quarterMonths().reduce((s, m) => s + Number(AMT[kind][m] || 0), 0); }

  // 一、重點表：累計多少 → 各月的食材費還要補多少（直接寫在月份格子裡）
  function buildSummary() {
    const ms = quarterMonths(), q = BUD.Q;
    const monthCell = (kind, m) => {
      const reg = regFood(kind, m);
      return `<td class="mon" id="${kind}C_${m}"><span class="st" id="${kind}S_${m}"></span><input type="number" step="100" min="0" id="${kind}A_${m}" title="可輸入要開的金額（元）" value="${leftOf(kind, m) || ''}" oninput="LZ_FOOD.onMonthInput('${kind}', ${m}, this)">${reg > 0 && kind === 'care' ? `<small>已開 ${fmt(reg)}</small>` : ''}<small id="${kind}M_${m}"></small></td>`;
    };
    const rows = KINDS.map(kind => `
      <tr class="${kind}">
        <td class="plan" rowspan="2">${PLAN[kind].name}</td>
        <td>${fmt(approvedOf(kind, q))}</td>
        <td>${fmt(usedOf(kind, q))}<small>${PLAN[kind].used}</small></td>
        <td>${fmt(regSum(kind))}</td>
        ${ms.map(m => monthCell(kind, m)).join('')}
      </tr>
      <tr><td class="say" colspan="6" id="${kind}Say"></td></tr>`).join('');
    document.getElementById('sumTable').innerHTML = `
      <colgroup><col style="width:8%"><col style="width:10%"><col style="width:11%"><col style="width:11%"><col style="width:20%"><col style="width:20%"><col style="width:20%"></colgroup>
      <thead>
        <tr><th rowspan="2">核銷計畫</th><th colspan="3">這一季累計到現在</th><th colspan="3" class="mon">各月食材費還要補多少</th></tr>
        <tr><th>核定金額</th><th>已登錄費用</th><th>食材費已開</th>${ms.map(m => `<th class="mon">${m} 月</th>`).join('')}</tr>
      </thead><tbody>${rows}</tbody>`;
    document.getElementById('aiBtns').innerHTML = colKeys().map(k =>
      `<button class="${k === 'Q' ? 'btn-pri' : ''}" onclick="LZ_FOOD.copyAIPrompt(${k === 'Q' ? "'Q'" : k})">${k === 'Q' ? '整季 3 個月' : k + ' 月'}</button>`).join('');
    setText('qTitle', `第 ${(ms[0] + 2) / 3} 季：${ms[0]}–${ms[2]} 月`);
  }

  // 二、計算區：每月明細＋計算過程
  function buildCalc() {
    const keys = colKeys();
    const head = `<tr><th>項目</th>${keys.map(k => `<th>${colLabel(k)}</th>`).join('')}</tr>`;
    const row = (label, fn, cls) => `<tr class="${cls || ''}"><td>${label}</td>${keys.map(k => `<td>${fmt(fn(k, BUD[k]))}</td>`).join('')}</tr>`;
    const food = kind => k => k === 'Q' ? regSum(kind) : regFood(kind, k);
    document.getElementById('careCalc').innerHTML = head
      + row('水電、瓦斯、網路、電話（每月業務費記錄）', (k, b) => b.utilities)
      + row('臨時人員酬勞（臨時人員時數記錄）', (k, b) => b.tempFee)
      + row('業務費小計', (k, b) => b.nonFood, 'sumrow')
      + row('食材費已開（關懷食材收據）', food('care'));
    document.getElementById('ltcCalc').innerHTML = head
      + row('講師鐘點費（講師鐘點費核銷）', (k, b) => b.lecturer, 'sumrow')
      + row('食材費已開（長照核銷食材費）', food('ltc'));
    const ltcSt = quarterMonths().map(m => {
      const b = BUD[m], reg = regFood('ltc', m), l = b.ltc;
      if (ltcMonthOk(m)) return `${m} 月：鐘點費 ${fmt(b.lecturer)}＋已開食材 ${fmt(reg)} ＝ ${fmt(b.lecturer + reg)}，已超過 ${fmt(b.ltcApproved)}，不用補`;
      return `${m} 月：${fmt(b.ltcApproved)} − 鐘點費 ${fmt(b.lecturer)}${reg ? ` − 已開 ${fmt(reg)}` : ''} ＝ 差 ${fmt(l.need - reg)}，食材要開 ${fmt(l.min - reg)}～${fmt(l.max - reg)}，建議 ${fmt(l.target - reg)}`;
    });
    document.getElementById('ltcSteps').innerHTML = [`長照每個月都要超過單月核定 ${fmt(BUD[quarterMonths()[0]].ltcApproved)} 元，所以每個月分開算`].concat(ltcSt).map(x => `<li>${x}</li>`).join('');
    ['care'].forEach(kind => {
      const b = BUD.Q, l = b[kind], reg = regSum(kind), ap = approvedOf(kind, b), us = usedOf(kind, b);
      const allow = getNum(kind === 'care' ? 'overAllowCareInput' : 'overAllowLtcInput', 0);
      const st = [`整季核定：${fmt(ap / b.n)} × ${b.n} 個月 ＝ ${fmt(ap)} 元`];
      if (l.need < 0) st.push(`${PLAN[kind].used} ${fmt(us)} 元，已經超過核定，食材費不用開`);
      else {
        st.push(`距離核定還差：${fmt(ap)} − ${PLAN[kind].used} ${fmt(us)} ＝ ${fmt(l.need)} 元，食材費至少要 ${fmt(l.min)} 元才算超過`);
        st.push(`最多可再超出 ${fmt(allow)} × ${b.n} 個月，所以整季食材費在 ${fmt(l.min)}～${fmt(l.max)} 元之間`);
        st.push(reg >= l.min ? `已開 ${fmt(reg)} 元，已經足夠，不用再開`
          : `取中間值 ${fmt(l.target)} − 已開 ${fmt(reg)} ＝ 還要補 ${fmt(l.target - reg)} 元，再依各月缺口分配，每個月至少 1 張`);
      }
      document.getElementById(`${kind}Steps`).innerHTML = st.map(x => `<li>${x}</li>`).join('');
    });
  }

  function recalcBudget() {
    const lm = document.getElementById('ltcMonthlyInput');
    if (lm && document.activeElement !== lm) lm.value = Math.round(getNum('ltcAnnualInput', 0) / 12);
    BUD = {};
    colKeys().forEach(k => BUD[k] = computeFor(k));
    AMT = { care: {}, ltc: {} };
    KINDS.forEach(allocate);
    buildSummary();
    buildCalc();
    updateBudgetWarnings();
  }
  function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }
  // 長照單月核定可直接輸入：改單月 → 年度自動 × 12；改年度 → 單月自動 ÷ 12
  function onLtcMonthlyInput(el) {
    const v = parseFloat(el.value);
    if (isNaN(v)) return;
    document.getElementById('ltcAnnualInput').value = Math.round(v * 12);
    resetTargetsAndRecalc();
  }
  function resetTargetsAndRecalc() { targetDirty = {}; recalcBudget(); }
  function onMonthInput(kind, m, el) {
    targetDirty.alloc = true;
    AMT[kind][m] = regFood(kind, m) + Math.max(0, Number(el.value || 0));
    updateBudgetWarnings();
  }
  function minReceipts(amount) { return amount > 0 ? Math.ceil(amount / 4999) : 0; }

  // 月份格子的提示：need 還要補（紅）、one 開 1 張就好（黃）、done 不用再開（綠）
  function monthState(kind, m) {
    const left = leftOf(kind, m), reg = regFood(kind, m);
    if (kind === 'ltc' && !ltcMonthOk(m, Number(AMT.ltc[m] || 0))) return { cls: 'need', st: left > 0 ? '還要補（元），金額不夠' : '還要補', ph: '0' };
    if (isMonthEnough(kind, m)) {
      if (reg <= 0) return { cls: 'one', st: '開 1 張就好', ph: `預設 ${fmt(ONE_RECEIPT_DEFAULT)}` };
      if (left > 0) return { cls: 'one', st: '自行加開（元）', ph: '' };
      return { cls: 'done', st: '', ph: '不用再開' };
    }
    if (left > 0) return { cls: 'need', st: '還要補（元）', ph: '' };
    return reg > 0 ? { cls: 'done', st: '', ph: '不用再開' } : { cls: 'need', st: '還沒有收據', ph: '0' };
  }
  function paintMonths(kind) {
    quarterMonths().forEach(m => {
      const td = document.getElementById(`${kind}C_${m}`); if (!td) return;
      const s = monthState(kind, m);
      td.className = `mon ${s.cls}`;
      setText(`${kind}S_${m}`, s.st);
      document.getElementById(`${kind}A_${m}`).placeholder = s.ph;
    });
  }

  // 更新月份格子的提示與說明文字（不重畫輸入格，打字時游標不會跳走）
  function updateBudgetWarnings() {
    const notes = [];
    const ms = quarterMonths(), q = BUD.Q;
    KINDS.forEach(kind => {
      const l = q[kind], reg = regSum(kind), total = qSum(kind), left = total - reg;
      const used = usedOf(kind, q), ap = approvedOf(kind, q), name = PLAN[kind].used;
      const bonus = q.mealBonus + q.tierBonus;
      const gain = kind === 'care' ? `，可全額加領餐飲＋據點加值費 ${fmt(bonus)} 元` : '';
      paintMonths(kind);
      const say = document.getElementById(`${kind}Say`);
      // 關懷每月說明：開 1 張就好或自行加開時提示金額與張數
      if (kind === 'care') ms.forEach(m => {
        const el = document.getElementById(`careM_${m}`); if (!el) return;
        const mLeft = leftOf('care', m), mReg = regFood('care', m);
        if (isEnough('care')) {
          if (mReg <= 0) {
            el.innerHTML = mLeft <= 0
              ? '點框自訂金額（5,000 以內）'
              : (mLeft >= 5000
                ? `<span class="t-warn">超過 4,999 元，會拆成 ${minReceipts(mLeft)} 張</span>`
                : `這張開約 ${fmt(mLeft)} 元`);
          } else if (mLeft > 0) {
            el.innerHTML = mLeft >= 5000
              ? `<span class="t-warn">再補開，會拆成 ${minReceipts(mLeft)} 張</span>`
              : `再補開約 ${fmt(mLeft)} 元`;
          } else {
            el.innerHTML = '';
          }
        } else {
          el.innerHTML = '';
        }
      });
      // 長照每月說明：鐘點費離單月核定差多少，開了之後有沒有超過
      const ltcAllow = Math.max(1, getNum('overAllowLtcInput', 0));   // 每月最多可超出
      if (kind === 'ltc') ms.forEach(m => {
        const el = document.getElementById(`ltcM_${m}`); if (!el) return;
        const ap = BUD[m].ltcApproved, lec = BUD[m].lecturer, food = Number(AMT.ltc[m] || 0), sum = lec + food;
        const reg = regFood('ltc', m), mLeft = leftOf('ltc', m);
        const head = ltcMonthOk(m) ? `鐘點費 ${fmt(lec)}＋已開 ${fmt(reg)}` : `${fmt(BUD[m].ltc.min - reg)}～${fmt(BUD[m].ltc.max - reg)} 都可以<br>鐘點費 ${fmt(lec)}${reg > 0 ? `＋已開 ${fmt(reg)}` : ''}`;
        const oneHint = ltcMonthOk(m) && reg <= 0
          ? `<br>${mLeft <= 0 ? '點框自訂金額（5,000 以內）' : (mLeft >= 5000 ? `<span class="t-warn">超過 4,999 元，會拆成 ${minReceipts(mLeft)} 張</span>` : `這張開約 ${fmt(mLeft)} 元`)}`
          : '';
        el.className = '';
        el.innerHTML = (sum > ap
          ? (sum - ap > ltcAllow
            ? `${head}<br><span class="t-bad">合計 ${fmt(sum)}<br>比核定多 ${fmt(sum - ap)}，超出太多</span>`
            : `${head}<br><span class="t-ok">${food > reg ? '補完合計' : '合計'} ${fmt(sum)}，超過</span>`)
          : `${head}<br><span class="t-warn">還差 ${fmt(ap - sum + 1)} 才超過</span>`) + oneHint;
      });
      if (kind === 'ltc') {
        const ap1 = BUD[ms[0]].ltcApproved;
        const per = ms.map(m => { const t = BUD[m].lecturer + Number(AMT.ltc[m] || 0); return `${m} 月 ${fmt(t)}${t > BUD[m].ltcApproved ? ' ✓' : ' ✗'}`; }).join('、');
        const low = ms.filter(m => !ltcMonthOk(m, Number(AMT.ltc[m] || 0)));
        say.innerHTML = (left > 0 ? `<b>三個月共要補 ${fmt(left)} 元。</b>` : '') + `每個月講師鐘點費＋食材費都要超過 ${fmt(ap1)}：${per}。`
          + (low.length ? ` <span class="t-bad">${low.map(m => m + ' 月').join('、')}還沒超過，長照會核銷不過。</span>` : ` <span class="t-ok">${left > 0 ? '補完後每個月都會超過。' : '每個月都超過了。'}</span>`)
          + ms.map(m => ({ m, d: BUD[m].lecturer + Number(AMT.ltc[m] || 0) - BUD[m].ltcApproved })).filter(x => x.d > ltcAllow)
            .map(x => ` <span class="t-bad">${x.m} 月比核定多 ${fmt(x.d)} 元，超過設定的 ${fmt(ltcAllow)} 元，請核對收據有沒有重複匯入或金額打錯。</span>`).join('');
        return;
      }
      if (isEnough(kind)) {
        const over = total - l.max;
        say.innerHTML = `<span class="t-ok">${name}${total > 0 ? '＋食材費' : ''}共 ${fmt(used + total)} 元，已超過核定${gain}。</span>`
          + (total > 0 && over > 0 ? ` <span class="t-warn">${l.need < 0 ? `${name}本身就已超過核定，食材費每個月有 1 張收據就好，不用多開。` : `食材費已比建議上限多開 ${fmt(over)} 元。`}</span>` : '');
        return;
      }
      const range = `（${fmt(l.min - reg)}～${fmt(l.max - reg)} 元都可以）`;
      if (total < l.min) say.innerHTML = `<span class="t-bad">目前三個月合計只補 ${fmt(left)} 元${range}，還差 ${fmt(l.min - total)} 元才超過核定${kind === 'care' ? `，領不到加值費 ${fmt(bonus)} 元` : ''}。</span>`;
      else if (total > l.max) say.innerHTML = `<span class="t-warn">目前三個月合計補 ${fmt(left)} 元${range}，比建議上限多 ${fmt(total - l.max)} 元。</span>`;
      else say.innerHTML = `<b>三個月共要補 ${fmt(left)} 元</b>${range}。補開後，${name}＋食材費共 ${fmt(used + total)} 元，<span class="t-ok">超過核定 ${fmt(used + total - ap)} 元${gain}。</span>`;
    });
    // 已有收據的月份再補開：匯入時若選「覆蓋」會洗掉原有收據
    KINDS.forEach(kind => {
      const again = ms.filter(m => regFood(kind, m) > 0 && leftOf(kind, m) > 0).map(m => m + '月');
      if (again.length) notes.push(`<b>${PLAN[kind].name} ${again.join('、')}已經有收據，補開的收據匯入時，匯入模式請選「附加」，不要選「覆蓋」，否則原有收據會被洗掉。</b>`);
    });
    document.getElementById('resetPlanBtn').style.display = targetDirty.alloc ? '' : 'none';

    const noExp = ms.filter(m => getCareMonthExpense(m).nonFood === 0).map(m => m + '月');
    const noLec = ms.filter(m => getLecturerMonthFee(m) === 0).map(m => m + '月');
    if (noExp.length) notes.push(`${noExp.join('、')} 尚未登錄關懷業務費，目前以 0 元計算，上面「還要補」的金額會偏高（請先到「每月業務費記錄」補登）。`);
    if (noLec.length) notes.push(`${noLec.join('、')} 尚未讀到長照講師費，目前以 0 元計算，上面「還要補」的金額會偏高（請先到「講師鐘點費核銷」按「儲存至資料庫」）。`);
    (budgetBasis.warns || []).forEach(w => notes.push(w));
    document.getElementById('budgetNotes').innerHTML = notes.join('<br>');
  }

  // force：重新讀雲端（匯入或清除收據之後）；同一季切換月份時不重算，避免手動改的金額不見
  let shownKey = '';
  async function refresh(force = false) {
    if (!db()) return;
    const seq = ++budgetSeq;
    const rocYear = parseInt(document.getElementById('rocYearSelect').value, 10);
    const key = `${rocYear}-${quarterMonths()[0]}`;
    if (!force && key === shownKey) return;
    if (force || budgetBasis.year !== rocYear) {
      await loadBudgetBasis(rocYear);
      if (seq !== budgetSeq) return;
      const r = readCareApprovedMonthly(rocYear);
      careMonthlyDefault = r.monthly;
      const inp = document.getElementById('careMonthlyApprovedInput');
      if (inp) { inp.value = r.monthly; document.getElementById('careAnnualInput').value = r.annual; showCareSrc(r.found); }
    }
    shownKey = key;
    targetDirty = {};
    if (lineEl) renderLine(); else recalcBudget();
  }

  /* ================= 關懷／長照各自的收據頁：只顯示自己那一行 ================= */
  let lineEl = null, lineKind = '';
  function renderLine() {
    BUD = {};
    colKeys().forEach(k => BUD[k] = computeFor(k));
    AMT = { care: {}, ltc: {} };
    allocate(lineKind);
    const ms = quarterMonths(), left = qSum(lineKind) - regSum(lineKind), one = oneReceiptMonths(lineKind, ms);
    const title = `第 ${(ms[0] + 2) / 3} 季（${ms[0]}–${ms[2]} 月）${PLAN[lineKind].name}食材費：`;
    const blank = ms.filter(m => usedOf(lineKind, BUD[m]) === 0);
    const failed = (budgetBasis.warns || []).length;
    lineEl.innerHTML = failed ? `${title}資料讀取失敗，無法計算，請重新整理`
      : title + (isEnough(lineKind)
        ? `<b class="done">不用再開</b>${one.length ? `，${one.join('、')} 月${one.length > 1 ? '各' : ''}開 1 張收據就好` : ''}`
        : `<b>還要補 ${fmt(left)} 元</b>（${ms.filter(m => leftOf(lineKind, m) > 0).map(m => `${m} 月 ${fmt(leftOf(lineKind, m))}`).join('、')}）`)
      + `，已開 ${fmt(regSum(lineKind))} 元。${blank.length && !isEnough(lineKind) ? `<br>${blank.join('、')} 月還沒登錄${PLAN[lineKind].used}，金額會偏高。` : ''}<a href="食材費收據管理.html">到 食材費收據管理 計算與匯入</a>`;
  }

  /* ================= 複製 AI 指令 ================= */
  async function copyAIPrompt(key) {
    const rocYear = parseInt(document.getElementById('rocYearSelect').value, 10);
    const adYear = rocYear + 1911;
    const ms0 = monthsOf(key);
    const care = ms0.reduce((s, m) => s + planAmt('care', m), 0);
    const ltc = ms0.reduce((s, m) => s + planAmt('ltc', m), 0);
    const periodTitle = key === 'Q' ? `${rocYear}年${ms0[0]}-${ms0[2]}月（整季3個月）` : `${rocYear}年${key}月`;
    if (care <= 0 && ltc <= 0) {
      alert(`${periodTitle} 關懷與長照食材收據均已足夠，不需要再開收據。\n若要自行加開，請先在上方月份格子輸入金額後再複製。`);
      return;
    }

    const b = computeFor(key);
    const ms = b.months;
    const startDate = `${adYear}-${pad2(ms[0])}-01`;
    const endDate = `${adYear}-${pad2(ms[ms.length - 1])}-${pad2(new Date(adYear, ms[ms.length - 1], 0).getDate())}`;

    const { data: rows, error } = await db().from('daily_menus').select('*')
      .gte('menu_date', startDate).lte('menu_date', endDate).order('menu_date', { ascending: true });
    if (error || !rows || rows.length === 0) { alert('選取期間內尚無菜單資料可匯出，請先登錄菜單！'); return; }

    const menuLines = rows.map(r => { const p = r.menu_date.split('-'); return `${parseInt(p[1], 10)}/${parseInt(p[2], 10)}\t${r.dishes}`; }).join('\n');

    // 已達核定但須開 1 張收據（或自行指定金額）的各月明細
    const formatEnoughMonth = (kind, m) => {
      const reg = regFood(kind, m), left = leftOf(kind, m), amt = planAmt(kind, m);
      if (amt <= 0) return `   ${m}月：已有收據（已開 ${fmt(reg)} 元），不用再開。`;
      const n = minReceipts(amt);
      if (left <= 0) {
        return `   ${m}月：請開 1 張收據，金額約 ${fmt(amt)} 元（可落在 3,500～4,900 元之間，須低於 5,000 元），收據日期請落在 ${m} 月並依當月菜單估算。`;
      }
      if (n === 1) {
        return `   ${m}月：請開 1 張收據，金額請盡量貼近 ${fmt(amt)} 元（已指定金額，須低於 5,000 元），收據日期請落在 ${m} 月並依當月菜單估算。`;
      }
      return `   ${m}月：請開約 ${fmt(amt)} 元（至少 ${n} 張，每張須低於 5,000 元），收據日期請落在 ${m} 月並依當月菜單估算。`;
    };

    const hasOnlyCare = care > 0 && ltc <= 0;
    const hasOnlyLtc = ltc > 0 && care <= 0;
    const noNeedLine = (no, kind) => {
      const name = PLAN[kind].name, other = PLAN[kind === 'care' ? 'ltc' : 'care'].name;
      const detail = ms0.map(m => `${m}月已開 ${fmt(regFood(kind, m))} 元`).join('、');
      return `${no}. ${name}食材收據：本期間不需開立${name}食材收據（${detail}；本次僅產出${other}核銷收據即可）。`;
    };

    const qRule = (no, kind, amount, basis) => {
      const name = PLAN[kind].name, lim = BUD.Q[kind];
      if (amount <= 0) return noNeedLine(no, kind);
      if (isEnough(kind)) {
        const needMonths = ms0.filter(m => planAmt(kind, m) > 0);
        const hasOne = needMonths.some(m => regFood(kind, m) <= 0);
        const reason = hasOne ? '因核銷規定每個月至少須有 1 張食材收據，請務必開立，不可因已達核定而跳過' : '已自行指定本次加開金額，請務必依指定金額開立';
        return `${no}. ${name}食材收據：本次必須開立收據（${reason}），合計約 ${fmt(amount)} 元，各月如下：\n${ms0.map(m => formatEnoughMonth(kind, m)).join('\n')}`;
      }
      const lo = lim.min - regSum(kind), hi = lim.max - regSum(kind);
      const strict = key === 'Q' && amount >= lo && amount <= hi;
      return `${no}. ${name}食材收據：本期間請開約 ${fmt(amount)} 元${strict ? `，三個月合計必須介於 ${fmt(lo)} ～ ${fmt(hi)} 元之間` : '（盡量貼近，不要超過太多）'}。${key === 'Q' ? `\n   每個月至少要有 1 張收據，各月約：${ms0.map(m => leftOf(kind, m) > 0 ? `${m}月 ${fmt(leftOf(kind, m))} 元` : `${m}月${regFood(kind, m) > 0 ? '已有收據，不用補' : ' 0 元'}`).join('、')}，收據日期請落在當月。` : ''}
   依據：${name}以整季核銷，${basis}${regSum(kind) > 0 ? `，整季已開食材收據 ${fmt(regSum(kind))} 元，只需補開差額` : ''}。`;
    };

    const careRule = qRule(1, 'care', care,
      `整季核定業務費 ${fmt(BUD.Q.careApproved)} 元，整季已登錄其他業務費（瓦斯、網路、電話、電費、水費、臨時酬勞）${fmt(BUD.Q.nonFood)} 元`);

    let ltcRule;
    if (ltc <= 0) {
      ltcRule = noNeedLine(2, 'ltc');
    } else {
      const ltcLines = ms0.map(m => {
        const bm = BUD[m], reg = regFood('ltc', m), l = bm.ltc;
        if (ltcMonthOk(m)) return formatEnoughMonth('ltc', m);
        return `   ${m}月：請開約 ${fmt(leftOf('ltc', m))} 元，必須介於 ${fmt(l.min - reg)} ～ ${fmt(l.max - reg)} 元之間（講師鐘點費 ${fmt(bm.lecturer)} 元${reg ? `、已開食材 ${fmt(reg)} 元` : ''}，還差 ${fmt(l.need - reg)} 元才到 ${fmt(bm.ltcApproved)} 元），收據日期要落在當月。`;
      }).join('\n');
      ltcRule = `2. 長照食材收據：每個月「講師鐘點費＋食材費」都必須超過單月核定 ${fmt(BUD[ms0[0]].ltcApproved)} 元（逐月檢查，不是三個月合計），各月如下：\n${ltcLines}`;
    }

    const cnt = kind => ms0.reduce((s, m) => s + minReceipts(planAmt(kind, m)), 0);
    const recCare = cnt('care'), recLtc = cnt('ltc');
    const hasCustomAmt = KINDS.some(kind => ms0.some(m => isMonthEnough(kind, m) && leftOf(kind, m) > 0));
    const perReceiptHint = hasCustomAmt
      ? '每張金額須低於 5,000 元，請貼近上方各月指定金額'
      : '每張金額須低於 5,000 元，建議每張約 3,500～4,900 元';
    const receiptRule = `3. 收據張數：本次至少需開立 ${recCare + recLtc} 張（關懷 ${recCare} 張、長照 ${recLtc} 張${recCare > 0 && recLtc > 0 ? '，兩類分開開立' : ''}），${perReceiptHint}，每張 4～7 個品名。`;

    const allocLine = hasOnlyCare
      ? `本期間需要開立的食材收據總計約 ${fmt(care)} 元（本次全部為關懷核銷約 ${fmt(care)} 元；長照核銷 0 元，本次不開長照收據）。`
      : hasOnlyLtc
        ? `本期間需要開立的食材收據總計約 ${fmt(ltc)} 元（本次全部為長照核銷約 ${fmt(ltc)} 元；關懷核銷 0 元，本次不開關懷收據）。`
        : `本期間需要開立的食材收據總計約 ${fmt(care + ltc)} 元，分配給關懷核銷及長照核銷的金額各約為 ${fmt(care)} 元及 ${fmt(ltc)} 元。`;

    const promptText = `請幫我估算【據點】${periodTitle}的食材採購清單（共 ${rows.length} 個供餐日，每日供餐約 ${rows[0].meal_count || 40} 人），請直接依下方金額與張數產出收據明細表。
${allocLine}

【核銷金額規則】請務必照下方金額與張數產出收據，不要因為核定金額已達標而跳過不開；請盡量貼近以下金額，不可超出太多：
${careRule}
${ltcRule}
${receiptRule}

以下是本據點 ${periodTitle} 的菜單：
${menuLines}`;

    const summaryParts = [];
    if (care > 0) summaryParts.push(`關懷約 ${fmt(care)} 元（${recCare} 張）`);
    if (ltc > 0) summaryParts.push(`長照約 ${fmt(ltc)} 元（${recLtc} 張）`);
    try {
      await navigator.clipboard.writeText(promptText);
      alert(`已複製「${periodTitle}菜單與預算指令」（共 ${rows.length} 天）！\n本次開立：${summaryParts.join('、')}。\n請到 Gemini 對話框按 Ctrl + V 貼上。`);
    } catch (e) {
      prompt('請按 Ctrl + C 複製以下指令貼給 Gemini：', promptText);
    }
  }

  function addCss() {
    if (document.getElementById('fp-css')) return;
    const st = document.createElement('style');
    st.id = 'fp-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  // 從別頁切回來時更新（在別頁改了鐘點費、業務費）；正在手動改金額時不動
  function watch() {
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !targetDirty.alloc) refresh(true); });
  }
  function mount(el, c) { client = c; addCss(); el.classList.add('fp'); el.innerHTML = TPL; watch(); return refresh(); }
  function mountLine(el, kind, c) { client = c; addCss(); lineEl = el; lineKind = kind; el.classList.add('fp-line'); el.textContent = '計算中…'; watch(); return refresh(); }

  window.LZ_FOOD = { mount, mountLine, refresh, resetTargetsAndRecalc, onLtcMonthlyInput, onCareAnnualInput, onCareMonthlyInput, reloadCareApproved, copyAIPrompt, onMonthInput };
})();
