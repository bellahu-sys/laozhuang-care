/*
 * 老庄社區照顧關懷據點 雲端系統：頁面清單（全站唯一的名稱／說明／顏色／分區來源）
 *
 * 要改標籤、說明、顏色、頁面歸屬或新增頁面，只要改這個檔案：
 *   首頁卡片、上方導覽列下拉選單、第二列快速切換列，都會自動跟著變。
 *
 * 一、colors  ：五個區塊的顏色（首頁區塊與快速切換列共用）
 * 二、pages   ：每一頁的檔名與名稱
 *                name  = 完整名稱（首頁卡片標題）
 *                short = 簡短名稱（導覽列與快速切換列用；沒寫就用 name）
 *                desc／badge = 首頁卡片說明與標籤
 * 三、sections：首頁區塊與分頁，決定首頁卡片排列，也決定導覽列下拉選單內容
 *                項目可寫頁面代號，或 { page: '代號', name/desc/badge: '此處專用文字' } 覆寫
 *                navHide: true 的分頁不會出現在導覽列（只是首頁的篩選檢視）
 * 四、quick   ：第二列快速切換列的分組（from 指定來源區塊或分頁，名稱自動帶入）
 */
window.LZ_REGISTRY = {

  /* ===== 一、五個區塊的顏色與名稱 ===== */
  colors: {
    personnel: { main: '#0f766e', dark: '#115e59', bg: '#f0fdfa', border: '#99f6e4', badgeBg: '#ccfbf1', badgeText: '#0f766e', hotBg: '#f0fdfa', hotBorder: '#5eead4', tint: '#fafffe' },
    admin: { main: '#b45309', dark: '#92400e', bg: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeText: '#92400e', hotBg: '#fffbeb', hotBorder: '#fcd34d', tint: '#fffefa' },
    course: { main: '#4338ca', dark: '#3730a3', bg: '#eef2ff', border: '#c7d2fe', badgeBg: '#e0e7ff', badgeText: '#3730a3', hotBg: '#eef2ff', hotBorder: '#a5b4fc', tint: '#fcfdff' },
    print: { main: '#0284c7', dark: '#0369a1', bg: '#f0f9ff', border: '#bae6fd', badgeBg: '#e0f2fe', badgeText: '#0369a1', hotBg: '#f0f9ff', hotBorder: '#7dd3fc', tint: '#fafeff' },
    reimburse: { main: '#be123c', dark: '#9f1239', bg: '#fff1f2', border: '#fecdd3', badgeBg: '#ffe4e6', badgeText: '#9f1239', hotBg: '#fff1f2', hotBorder: '#fda4af', tint: '#fffcfd' },
  },

  /* ===== 二、每一頁的名稱與說明 ===== */
  pages: {
    cases: { file: '個案資料管理.html', name: '個案資料管理', desc: '單頁翻閱、新增與編輯長輩基本資料及底部服務狀況記錄。', badge: '人事資料管理' },
    caseList: { file: '個案清單.html', name: '個案名冊查詢與服務狀況', short: '個案名冊查詢', desc: '查詢服務中／結案個案、篩選狀態與匯入匯出名冊。', badge: '人事資料管理' },
    lecturers: { file: '講師資料.html', name: '講師資料管理', short: '講師資料', desc: '維護授課講師基本資料、聯絡方式與服務狀態。', badge: '人事資料管理' },
    tempStaff: { file: '臨時人員資料.html', name: '臨時人員資料管理', short: '臨時人員資料', desc: '維護廚房主廚與助手等臨時人員基本資料。', badge: '人事資料管理' },
    volunteers: { file: '志工資料管理.html', name: '志工資料管理', short: '志工資料', desc: '匯入志工基本資料 Excel 直接存入資料庫（不暫存），管理志工名冊與基礎／特殊訓練證書資訊。', badge: 'Excel 直存資料庫 ＋ 證書管理', hot: true },
    phoneCare: { file: '電話問安管理.html', name: '電話問安記錄', desc: '篩選常來長輩一筆一筆登錄每月電訪（目標每月 20 位以上），一鍵匯出政府平台上傳 Excel 範本。', badge: '每月電訪 ＋ 政府範本匯出', hot: true },
    delayPretest: { file: '延緩前測管理.html', name: '延緩課程前測記錄', short: '延緩課程前測', desc: '管理每年 2–3 期延緩失能課程前測名單（ICOPE／SPPB／MNA），支援重複套用既有前測紀錄。', badge: '分期前測 ＋ 重複套用', hot: true },
    contacts: { file: '聯絡電話.html', name: '聯絡電話', desc: '政府各計畫承辦與非政府機關／其它聯絡電話總表、翻閱本與新增。', badge: '人事記錄' },
    dailyCheck: { file: '每日工作檢核表.html', name: '每日工作檢核表', desc: '勾選每日與每月固定工作完成狀態，預防遺忘並同步存入雲端資料庫。', badge: '固定工作檢核 ＋ 雲端儲存', hot: true },
    pettyCash: { file: '零用金管理中心.html', name: '零用金清點記錄', desc: '記錄每日餐費收入、支出、現鈔硬幣盤點與月底結算列印。', badge: '每日記錄' },
    menu: { file: '每日菜單管理.html', name: '每日菜單管理', desc: '登錄每日供餐菜色與人數，組裝關懷／長照採購估算指令。', badge: '每日記錄' },
    docNo: { file: '公文編號記錄.html', name: '公文編號記錄', desc: '登錄與查詢各年度公文號、發文日期、使用文件與備註（雲端資料庫儲存）。', badge: '公文號查詢' },
    calendar: { file: '年度課程安排行事曆.html', name: '年度排課行事曆', desc: '1-12 月跨月拖曳排課、各計畫排定日期總覽與一鍵複製。', badge: '課程安排' },
    courseSheet: { file: '課程活動表.html', name: '課程活動表', desc: '依年度／月份編排週一至週五課程活動表、講師與時間，支援資料庫儲存與列印。', badge: '課程安排' },
    lecturerFee: { file: '講師鐘點費記錄.html', name: '講師鐘點費計算', desc: '講師鐘點費設定（薪資／核銷）、鐘點費計算、個人所得稅計算（講師／臨時人員）。', badge: '課程安排', hot: true },
    monthlyLecturerFee: { file: '每月講師費記錄.html', name: '每月講師費記錄', desc: '記錄每月各講師鐘點費。', badge: '課程安排' },
    incomeTax: { file: '個人所得稅.html', name: '個人所得稅', desc: '彙整各年度講師長照分季與延緩 1–3 期核銷金額與累計上課堂數，自動連動來源資料並支援儲存至資料庫。', badge: '所得稅彙總＋雲端儲存', hot: true },
    printSetup: { file: '報表套印設定.html', name: '報表套印設定', desc: '上傳 Word／Excel 表格並對應資料庫欄位，自動加入套印變數；表格改版時重新上傳即可，依首頁分類分區管理。', badge: '自訂 Word / Excel 套印', hot: true },
    printCase: { file: '個案基本資料表套印.html', name: '個案基本資料表套印', desc: '依個案資料批次套印 Word 檔、合併 1 份 PDF 檔或直接網頁 A4 列印。', badge: '人事報表套印' },
    printHealth: { file: '健康管理表套印.html', name: '長輩健康管理表套印', desc: '批次套印服務中長輩健康管理表單（自動排除暫停／結案，一人一頁合併 Word 檔）。', badge: '人事報表套印' },
    printSignin: { file: '月報表套印中心.html', name: '簽到表套印', desc: '設定上班日並一鍵套印 01 個案簽到表、02 專職出勤、03 志工值班、04 臨時人員、05 授課時數記錄表（Word / PDF / 直接列印）。', badge: '月報表與課程套印' },
    oftenList: { file: '常來名冊報表.html', name: '常來個案名冊與報表', desc: '管理常來據點名單，一鍵產生常來健促點名表、常來生日名單（依月份統計）與常來關懷名冊並直接列印。', badge: '常來名單 ＋ 多格式列印', hot: true },
    careQuarter: { file: '關懷每季核銷統計.html', name: '關懷核銷統計表一鍵複製', short: '4. 關懷核銷統計', desc: '自動產生關懷計畫《執行概況考核表》與《支出憑證明細表》，一鍵複製貼上 Word 核銷文件。', badge: '關懷核銷表格輸出', hot: true },
    ltcStats: { file: '長照講師核銷記錄.html', name: '長照支出憑證明細表輸出', desc: '彙整長照食材費與講師鐘點費，產出《接受衛生福利部補助經費支出憑證明細表》一鍵複製貼上 Word。', badge: '長照憑證明細表' },
    delayStats: { file: '延緩核銷統計.html', name: '延緩支出憑證明細表輸出', desc: '連動延緩講師費與材料費，產出《接受衛生福利部補助經費支出憑證明細表》一鍵複製貼上 Word。', badge: '延緩憑證明細表' },
    ltcDelayFund: { file: '長照與延緩核銷統計.html', name: '長照與延緩補助經費收支明細表', desc: '跨期累計長照與延緩經費收支與餘額，一鍵複製貼上《補助經費收支明細表》。', badge: '收支明細表複製', variant: 'ltc' },
    multiRec: { file: '多元核銷記錄.html', name: '多元／伯公計畫核銷報表', short: '多元核銷記錄', desc: '前往多元核銷記錄或伯公核銷記錄匯出各項核銷明細報表。', badge: '多元／伯公核銷匯出' },
    careCheck: { file: '關懷核銷檢核表.html', name: '各計畫送件檢核表列印', desc: '包含關懷、長照、延緩、多元、伯公核銷送件排列順序勾選與專屬檢核表列印。', badge: '送件順序檢核列印' },
    careFood: { file: '關懷核銷食材費.html', name: '關懷核銷食材費', desc: '匯入 Gemini 技能產生的每月關懷核銷食材費收據，自動分張計算小計與月總計，並直接存入雲端資料庫。', badge: '關懷食材費匯入', hot: true },
    foodReceipts: { file: '食材費收據管理.html', name: '關懷與長照食材費收據管理', short: '食材費收據管理', desc: '匯入 Gemini 技能產生的每月食材費收據明細，依收據日期分張歸納、計算小計與月總計，並分開檢視關懷與長照食材費。', badge: '食材費收據歸納' },
    bizExpense: { file: '每月業務費記錄.html', name: '每月業務費', short: '1. 每月業務費', desc: '記錄每月業務費細項、多筆算式累加與國字大寫金額。', badge: '關懷核銷' },
    staffSalary: { file: '專職人員薪資記錄.html', name: '專職人員薪資記錄', short: '2. 專職人員薪資記錄', desc: '記錄專職人員薪資、勞健保自付／雇主負擔與勞退。', badge: '關懷核銷' },
    tempHours: { file: '臨時人員時數記錄.html', name: '臨時人員時數記錄', short: '3. 臨時人員時數記錄', desc: '記錄主廚與助手出勤天數、時數、單價與實領金額。', badge: '關懷核銷' },
    ltcSchedule: { file: '長照期程表.html', name: '長照期程表', desc: '每月月初統計巷弄長照站服務期程，自動產生當月健康促進與共餐上課日期（排除國定假日與颱風假，連動行事曆），支援一鍵複製貼上 Excel 並即時儲存至雲端資料庫。', badge: '長照・期程日期統計', variant: 'ltc' },
    ltcFood: { file: '長照核銷食材費.html', name: '長照核銷食材費', desc: '匯入 Gemini 技能產生的每月長照核銷食材費收據，自動分張計算小計與月總計（48,000 元上限警示），並直接存入雲端資料庫。', badge: '長照・食材費匯入', variant: 'ltc' },
    lecturerClaim: { file: '講師鐘點費核銷.html', name: '講師鐘點費核銷', desc: '統計長照（4季）與延緩（3期）各講師各季／各期核銷金額，連動「鐘點費-核銷」設定並存入資料庫。', badge: '長照・鐘點費核銷', variant: 'ltc' },
    ltcCheck: { file: '長照核銷檢核表.html', name: '長照核銷檢核表', desc: '依季別保存每月影本預留、政府送件排列順序勾選，並提供可編輯的食材費與講師費上限注意事項說明區。', badge: '長照・送件順序檢核＋雲端儲存', variant: 'ltc' },
    delayMaterial: { file: '延緩核銷材料費.html', name: '延緩核銷材料費', desc: '登錄或整批匯入延緩第 1–3 期各張材料費收據明細，直接存入雲端資料庫並自動連動至「延緩核銷統計」。', badge: '延緩・材料費登錄', variant: 'delay' },
    delayCheck: { file: '延緩核銷檢核表.html', name: '延緩核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序勾選、課前／課後即時檢核，並提供可編輯的核銷最低金額與重要注意事項說明區。', badge: '延緩・送件順序檢核＋雲端儲存', variant: 'delay' },
    multiBudget: { file: '多元經費預算表.html', name: '多元經費預算表', desc: '手動安排多元計畫各系列課程與講師費、材料費預算，整合「五、經費預算表」與「課程（活動）經費總表」，支援雲端儲存、一鍵複製貼上 Word 及直接列印計畫書。', badge: '計畫書編列＋套表／直接列印', hot: true },
    multiCheck: { file: '多元核銷檢核表.html', name: '多元核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序與成果照片檢核，並提供可編輯的講師費上限與注意事項說明區。', badge: '多元・送件順序檢核＋雲端儲存', hot: true },
    bogongRec: { file: '伯公核銷記錄.html', name: '伯公核銷記錄表單', short: '伯公核銷記錄', desc: '登錄與管理伯公照護站各項核銷明細、金額彙總與報表匯出。', badge: '伯公核銷', hot: true },
    bogongCheck: { file: '伯公核銷檢核表.html', name: '伯公核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序與成果照片檢核，並提供可編輯的核銷上限與注意事項說明區。', badge: '伯公・送件順序檢核＋雲端儲存', hot: true },
    dbTemp: { file: '資料庫臨時記錄.html', name: '資料庫臨時記錄', homeHidden: true },
  },

  /* ===== 三、首頁區塊與分頁（也是導覽列下拉選單的來源） ===== */
  sections: [
    {
      key: 'personnel', title: '一、人事資料', short: '人事資料', tag: '翡翠綠專區',
      tabs: [
        { key: 'mgmt', title: '人事資料管理', items: [
          'cases',
          'caseList',
          'lecturers',
          'tempStaff',
          'volunteers',
        ] },
        { key: 'records', title: '人事記錄', items: [
          'phoneCare',
          'delayPretest',
          'contacts',
        ] },
      ]
    },
    {
      key: 'admin', title: '二、行政類與每日記錄', short: '行政類與每日記錄', tag: '琥珀橘專區',
      tabs: [
        { key: 'main', title: '', items: [
          'dailyCheck',
          'pettyCash',
          'menu',
          'docNo',
          'dbTemp',
        ] },
      ]
    },
    {
      key: 'course', title: '三、課程安排', short: '課程安排', tag: '靛紫藍專區',
      tabs: [
        { key: 'main', title: '', items: [
          'calendar',
          'courseSheet',
          'lecturerFee',
          'monthlyLecturerFee',
          'incomeTax',
        ] },
      ]
    },
    {
      key: 'print', title: '四、報表套印', short: '報表套印', tag: '天青藍專區',
      tabs: [
        { key: 'all', title: '全部報表套印', items: [
          'printSetup',
          'printCase',
          'printHealth',
          'printSignin',
          'oftenList',
        ] },
        { key: 'personnel', title: '人事', navHide: true, items: [
          { page: 'printCase', desc: '勾選或全選長輩，一鍵產生一人一頁 Word 檔、1 份合併 PDF 或直接網頁 A4 列印。', badge: 'Word / PDF / 直接列印', hot: true },
          { page: 'printHealth', desc: '自動篩選服務中長輩，批次套印原始 Word 公版健康登記表（一人一頁合併下載）。', badge: '原始 Word 批次套印', hot: true },
          { page: 'oftenList', desc: '一鍵產生常來健促點名表、常來生日名單（依月份統計）與常來關懷名冊列印。', badge: '名冊與點名表列印', hot: false },
          { page: 'phoneCare', name: '電話問安政府範本匯出', desc: '依每月電訪登錄資料，一鍵匯出政府衛福部平台上傳專用 Excel 範本。', badge: '政府 Excel 範本匯出', hot: false },
          { page: 'volunteers', name: '志工名冊與證書管理', desc: '匯出與查詢志工名冊、基礎及特殊訓練證書編號資料。', badge: '志工名冊匯出', hot: false },
        ] },
        { key: 'admin', title: '行政記錄', navHide: true, items: [
          { page: 'printSetup', name: '報表套印設定（自訂 Word / Excel）', desc: '上傳各類行政與公文 Word／Excel 表格，對應資料庫欄位自動產生套印變數。', badge: 'Word / Excel 萬用套印' },
          { page: 'printSignin', name: '專職／志工／臨時人員簽到表套印', desc: '依每月上班日自動套印 02 專職人員出勤紀錄表、03 志工值班簽到表、04 臨時人員簽到表。', badge: '行政出勤簽到套印' },
          { page: 'pettyCash', name: '零用金月底結算表列印', desc: '將每日餐費收支明細與現鈔硬幣盤點表合併為單頁 A4 並排列印。', badge: '單頁 A4 結算列印' },
          { page: 'dailyCheck', name: '每日／每月工作檢核表', desc: '檢視與列印每日及每月固定行政工作檢核狀態。', badge: '行政檢核表', hot: false },
        ] },
        { key: 'course', title: '課程', navHide: true, items: [
          { page: 'printSignin', name: '簽到表與授課時數記錄表套印', desc: '依每月排課自動產生 01 個案課程出席簽到表（一堂一頁）與 05 授課時數記錄表（Word / PDF / 直接列印）。', badge: '01 簽到表 ＋ 05 授課時數', hot: true },
          { page: 'courseSheet', name: '課程活動表直接列印', desc: '編排週一至週五課程活動表、講師與課程說明，一鍵直接列印長照核銷課程表。', badge: '核銷課程表列印', hot: true },
          { page: 'calendar', name: '年度排課行事曆與日期總覽', desc: '彙整各計畫排定上課日期與堂數，支援核銷專用一鍵複製。', badge: '排課日期總覽複製' },
          { page: 'delayPretest', name: '延緩課程前測記錄名單', desc: '依期別管理延緩失能課程前測名單（ICOPE／SPPB／MNA）與套用紀錄。', badge: '延緩前測報表', hot: false },
        ] },
        { key: 'reimburse', title: '核銷', navHide: true, items: [
          'careQuarter',
          'ltcStats',
          'delayStats',
          'ltcDelayFund',
          'multiRec',
          'careCheck',
        ] },
      ]
    },
    {
      key: 'reimburse', title: '五、核銷管理', short: '核銷管理', tag: '玫瑰酒紅專區',
      tabs: [
        { key: 'care', title: '關懷核銷', items: [
          'careFood',
          'foodReceipts',
          'bizExpense',
          'staffSalary',
          'tempHours',
          { page: 'careQuarter', name: '關懷核銷統計', desc: '自動彙整當季/區間業務費、專職薪資與雇主負擔；輸入核定補助與實際支出，自動計算自籌款及一鍵複製貼上核銷文件（執行概況考核表、支出明細表）。', badge: '每季統計' },
          { page: 'careCheck', name: '關懷核銷檢核表', desc: '依季別保存每月收據影本預留、政府送件排列順序勾選，並提供可編輯的業務費最低門檻與重要注意事項說明區。', badge: '送件順序檢核＋雲端儲存', hot: true },
        ] },
        { key: 'ltc_delay', title: '長照與延緩核銷', items: [
          { page: 'ltcDelayFund', name: '長照與延緩經費收支', desc: '登錄「長照核銷（業務費）」與「延緩核銷（預防及延緩失能服務）」，同年度自動跨期累計核銷金額、計算餘額，並一鍵複製「補助經費收支明細表」。', badge: '長照・共用累計統計' },
          'ltcSchedule',
          'ltcFood',
          'lecturerClaim',
          { page: 'ltcStats', name: '長照核銷統計', desc: '手動輸入或帶入長照食材費與講師鐘點費，產出《接受衛生福利部補助經費支出憑證明細表》，支援一鍵複製貼上 Word 核銷文件。', badge: '長照・支出憑證明細表' },
          'ltcCheck',
          'delayMaterial',
          { page: 'delayStats', name: '延緩核銷統計', desc: '自動連動延緩講師鐘點費與「延緩核銷材料費」，產出《接受衛生福利部補助經費支出憑證明細表》，支援一鍵複製貼上 Word 核銷文件。', badge: '延緩・支出憑證明細表' },
          'delayCheck',
        ] },
        { key: 'multi', title: '多元核銷', items: [
          'multiBudget',
          { page: 'multiRec', name: '多元核銷記錄表單', desc: '登錄與管理多元計畫各項核銷明細、金額彙總與報表匯出。', badge: '多元核銷', hot: true },
          'multiCheck',
        ] },
        { key: 'bogong', title: '伯公核銷', items: [
          'bogongRec',
          'bogongCheck',
        ] },
      ]
    },
  ],

  /* ===== 四、第二列「快速切換」分組 ===== */
  quick: [
    { key: 'personnel', title: '人事資料', from: ['personnel'] },
    { key: 'admin', title: '行政類與每日記錄', from: ['admin'] },
    { key: 'course', title: '課程安排與報表套印', from: ['course', 'print:all'] },
    { key: 'care', title: '關懷核銷', from: ['reimburse:care'] },
    { key: 'ltc', title: '長照與延緩核銷', from: ['reimburse:ltc_delay'] },
    { key: 'multi', title: '多元核銷', from: ['reimburse:multi'] },
    { key: 'bogong', title: '伯公核銷', from: ['reimburse:bogong'] }
  ]
};

/* ===== 以下是讀取上面清單的小工具（一般不用改） ===== */
(function (R) {
  'use strict';
  // 區塊 key → 首頁 CSS 類別
  R.sectionClass = { personnel: 'section-1', admin: 'section-2', course: 'section-3', print: 'section-print', reimburse: 'section-4' };

  // 把清單裡的一個項目（頁面代號或覆寫物件）整理成完整資料
  R.resolve = function (item) {
    var o = (typeof item === 'string') ? { page: item } : item;
    var p = R.pages[o.page];
    if (!p) return null;
    var name = o.name || p.name;
    return {
      key: o.page, file: p.file, name: name,
      short: o.short || p.short || o.name || p.name,   // 導覽列／快速切換列用的簡短名稱
      desc: o.desc != null ? o.desc : p.desc,
      badge: o.badge != null ? o.badge : p.badge,
      hot: o.hot != null ? !!o.hot : !!p.hot,
      variant: o.variant || p.variant || '',
      homeHidden: !!p.homeHidden
    };
  };

  R.section = function (key) {
    for (var i = 0; i < R.sections.length; i++) if (R.sections[i].key === key) return R.sections[i];
    return null;
  };

  // 上方導覽列下拉選單：每個區塊一個選單，每個（未隱藏的）分頁一欄
  R.navZones = function () {
    return R.sections.map(function (s) {
      return {
        key: s.key, label: s.short || s.title, color: R.colors[s.key],
        cols: s.tabs.filter(function (t) { return !t.navHide; }).map(function (t) {
          return { title: t.title, items: t.items.map(R.resolve).filter(Boolean) };
        })
      };
    });
  };

  // 第二列快速切換：依 quick 設定組成；每個項目帶著來源區塊（顏色用）
  R.quickGroups = function () {
    return R.quick.map(function (g) {
      var items = [], seen = {}, secs = [];
      g.from.forEach(function (f) {
        var parts = String(f).split(':'), s = R.section(parts[0]);
        if (!s) return;
        if (secs.indexOf(s.key) < 0) secs.push(s.key);
        s.tabs.forEach(function (t) {
          if (parts[1] ? t.key !== parts[1] : t.navHide) return;
          t.items.forEach(function (it) {
            var r = R.resolve(it);
            if (!r || seen[r.file]) return;
            seen[r.file] = 1; r.section = s.key; items.push(r);
          });
        });
      });
      return { key: g.key, label: g.title, sections: secs, color: R.colors[secs[0]], items: items };
    });
  };
})(window.LZ_REGISTRY);
