/*
 * 老庄社區照顧關懷據點 雲端系統：頁面清單（全站唯一的名稱／說明／顏色／分區來源）
 *
 * 要改標籤、說明、顏色、頁面歸屬或新增頁面，只要改這個檔案：
 *   首頁卡片、上方導覽列下拉選單、第二列快速切換列，都會自動跟著變。
 *
 * 一、colors  ：五個區塊的顏色（首頁區塊與快速切換列共用）
 * 二、pages   ：每一頁的檔名與說明
 *                file  = 真實檔名
 *                name  = 頁面名稱，一律等於檔名（不含 .html）；首頁卡片、導覽列、
 *                        頁面大標題、瀏覽器分頁都用這個名稱，請勿另取別名
 *                desc／badge = 首頁卡片說明與標籤
 * 三、sections：首頁區塊與分頁，決定首頁卡片排列，也決定導覽列下拉選單內容
 *                項目可寫頁面代號，或 { page: '代號', desc/badge: '此處專用文字' } 覆寫說明（名稱不可覆寫）
 *                navHide: true 的分頁不會出現在導覽列（只是首頁的篩選檢視）
 * 四、quick   ：第二列快速切換列的分組（from 指定來源區塊或分頁，名稱自動帶入）
 *     hub     ：注意事項.html 裡的分頁（pages 裡標 inHub: true 的頁面不放首頁，改放在這一頁）
 * 五、scripts ：共用程式檔（.js）清單：用途、哪些頁面用到、要改什麼功能時要一起給 Claude
 *                頁面若用到特定 .js，在 pages 裡加 js: ['檔名.js']，首頁「檔名對照表」會一起列出
 * 新增頁面或新增 .js 時，記得同時更新這裡，檔名對照表才會完整
 */
window.LZ_REGISTRY = {

  /* ===== 一、五個區塊的顏色與名稱 ===== */
  colors: {
    personnel: { main: '#5e8370', dark: '#3f5e4f', bg: '#eef4f0', border: '#d3e2d8', badgeBg: '#e3ede6', badgeText: '#3f5e4f', hotBg: '#eef4f0', hotBorder: '#b9d1c2', tint: '#fbfcfb' },
    admin: { main: '#a7804f', dark: '#7a5a33', bg: '#f8f2e8', border: '#eadcc6', badgeBg: '#f2e8d8', badgeText: '#7a5a33', hotBg: '#f8f2e8', hotBorder: '#dcc6a3', tint: '#fdfbf7' },
    course: { main: '#3b5f80', dark: '#284763', bg: '#edf2f7', border: '#d2dde8', badgeBg: '#e2eaf2', badgeText: '#284763', hotBg: '#edf2f7', hotBorder: '#b5c7d9', tint: '#fafbfd' },
    print: { main: '#7b6f98', dark: '#574d73', bg: '#f3f1f7', border: '#dcd7e8', badgeBg: '#e9e5f1', badgeText: '#574d73', hotBg: '#f3f1f7', hotBorder: '#c6bedb', tint: '#fbfafd' },
    reimburse: { main: '#b0646e', dark: '#86434d', bg: '#f9eff0', border: '#ecd4d7', badgeBg: '#f4e2e4', badgeText: '#86434d', hotBg: '#f9eff0', hotBorder: '#ddb3b9', tint: '#fdfafa' },
    system: { main: '#64707d', dark: '#454f5a', bg: '#f0f2f4', border: '#d6dbe0', badgeBg: '#e5e8eb', badgeText: '#454f5a', hotBg: '#f0f2f4', hotBorder: '#bcc4cc', tint: '#fafbfb' },
  },

  /* ===== 二、每一頁的名稱與說明 ===== */
  pages: {
    cases: { file: '個案資料管理.html', name: '個案資料管理', desc: '整合個案名冊查詢與單筆資料卡：支援即時搜尋、服務狀況快篩與異動紀錄、翻閱編輯及 Excel 匯入匯出。', badge: '名冊搜尋 ＋ 單筆翻閱 ＋ 服務狀況', hot: true },
    regularList: { file: '常來名單.html', name: '常來名單', desc: '設定哪些長輩是常來個案，打勾就自動存雲端。電話問安管理、延緩前測管理、常來名冊報表都用這一份名單。', badge: '打勾即存 ＋ 三頁共用', hot: true, js: ['regular-cases.js'] },
    lecturers: { file: '講師資料.html', name: '講師資料', desc: '維護授課講師基本資料、聯絡方式與服務狀態。', badge: '人事資料管理' },
    tempStaff: { file: '臨時人員資料.html', name: '臨時人員資料', desc: '維護廚房主廚與助手等臨時人員基本資料。', badge: '人事資料管理' },
    volunteers: { file: '志工資料管理.html', name: '志工資料管理', desc: '匯入志工基本資料 Excel 直接存入資料庫（不暫存），管理志工名冊與基礎／特殊訓練證書資訊。', badge: 'Excel 直存資料庫 ＋ 證書管理', hot: true },
    phoneCare: { file: '電話問安管理.html', name: '電話問安管理', desc: '篩選常來長輩一筆一筆登錄每月電訪（目標每月 20 位以上），一鍵匯出政府平台上傳 Excel 範本。', badge: '每月電訪 ＋ 政府範本匯出', hot: true },
    delayPretest: { file: '延緩前測管理.html', name: '延緩前測管理', desc: '管理每年 2–3 期延緩失能課程前測名單（ICOPE／SPPB／MNA），支援重複套用既有前測紀錄。', badge: '分期前測 ＋ 重複套用', hot: true },
    contacts: { file: '聯絡電話.html', name: '聯絡電話', desc: '政府各計畫承辦與非政府機關／其它聯絡電話總表、翻閱本與新增。', badge: '人事記錄' },
    dailyCheck: { inHub: true, file: '工作檢核.html', name: '工作檢核', desc: '每日、每週、每月、每年與週期工作的檢核表，工作事項可像 Excel 一樣直接輸入，勾「跳出提醒」到期前自動提醒。', badge: '工作檢核 ＋ 跳出提醒', hot: true, js: ['reminders.js'] },
    remindMgr: { inHub: true, file: '提醒管理.html', name: '提醒管理', desc: '所有提醒集中在一張表：接下來哪一天會跳出什麼、每種提醒的規則與提前天數、要到哪裡新增或修改。', badge: '提醒總表 ＋ 天數設定', hot: true, js: ['reminders.js'] },
    memo: { inHub: true, file: '備忘錄.html', name: '備忘錄', desc: '備忘、工作清單與靈感筆記：每天排今天要做的事，到了指定日期或時間會列入提醒；導覽列可隨時記一筆，手機可在通知列一按就記靈感。', badge: '備忘 ＋ 工作清單 ＋ 靈感', hot: true, js: ['reminders.js'] },
    lineNotice: { inHub: true, file: 'LINE通知.html', name: 'LINE通知', desc: '在手機把政府 LINE 群組的通知貼進來，自動找出期限，存成必辦提醒：從現在起閃爍到完成為止，可同時存到老庄與全人。', badge: '手機貼上 → 上班閃爍', hot: true, js: ['reminders.js'] },
    workNotes: { inHub: true, file: '工作注意事項.html', name: '工作注意事項', desc: '代班與請假、開關門與鑰匙、外出上課等據點日常要注意的事，依分類記錄並即時存雲端；可一鍵排進某天的必辦提醒，或複製給代班同事。', badge: '注意事項 ＋ 排進提醒', hot: true, js: ['reminders.js'] },
    notesHub: { file: '注意事項.html', name: '注意事項', desc: '工作檢核、備忘錄、工作注意事項、核銷注意事項集中在同一頁，用上方分頁切換；導覽列「提醒」按鈕也能直接查看所有要做的事。', badge: '隨手記 ＋ 提醒 ＋ 注意事項', hot: true, js: ['reminders.js'] },
    pettyCash: { file: '零用金管理中心.html', name: '零用金管理中心', desc: '記錄每日餐費收入、支出、現鈔硬幣盤點與月底結算列印。', badge: '每日記錄' },
    menu: { file: '每日菜單管理.html', name: '每日菜單管理', desc: '登錄每日供餐菜色與人數。食材收據要開多少改到「食材費收據管理」計算。', badge: '每日記錄' },
    docNo: { file: '公文編號記錄.html', name: '公文編號記錄', desc: '登錄與查詢各年度公文號、發文日期、使用文件與備註（雲端資料庫儲存）。', badge: '公文號查詢' },
    supplies: { file: '物品採購清單.html', name: '物品採購清單', desc: '記錄要買的文具、清潔與廚房用品，常購物品一鍵加入、依補貨週期提醒，並保留購買記錄與花費統計。', badge: '待購清單 ＋ 補貨提醒', js: ['reminders.js'] },
    repairs: { file: '設備報修記錄.html', name: '設備報修記錄', desc: '登記故障設備、追蹤聯絡廠商到修好的進度，統計各設備維修次數與費用，附報修流程建議。', badge: '報修追蹤 ＋ 維修履歷', js: ['reminders.js'] },
    property: { file: '財產設備.html', name: '財產設備', desc: '據點財產與物品清冊（編號、廠牌型號、購置日期、金額、預算來源、年限、保管人、狀態），列印財產標籤與年底核銷附件「財產清單」，並對照縣府設施設備單價標準。', badge: '財產清冊 ＋ 標籤列印', hot: true },
    calendar: { file: '年度課程安排行事曆.html', name: '年度課程安排行事曆', desc: '1-12 月跨月拖曳排課、各計畫排定日期總覽與一鍵複製。', badge: '課程安排', js: ['office-calendar.js', 'reminders.js'] },
    courseTheme: { file: '課程主題管理.html', name: '課程主題管理', desc: '同一批講師在關懷計畫與多元創新方案分開管理主題名稱候選與課程說明，自動標示往年用過與重複名稱，一鍵複製課程(活動)資訊表貼到 Word。', badge: '主題命名 ＋ 課程說明' },
    courseNotes: { file: '排課注意事項.html', name: '排課注意事項', desc: '手動記錄排課要注意的規則、講師與計畫限制、特殊日期與核銷文件提醒，依分類整理並即時存雲端，方便記憶與交接。', badge: '排課備忘 ＋ 交接' },
    courseSheet: { file: '課程活動表.html', name: '課程活動表', desc: '依年度／月份編排週一至週五課程活動表、講師與時間，支援資料庫儲存與列印。', badge: '課程安排' },
    lecturerFee: { file: '講師鐘點費記錄.html', name: '講師鐘點費記錄', desc: '講師鐘點費設定（薪資／核銷）、鐘點費計算、個人所得稅計算（講師／臨時人員）。', badge: '課程安排', hot: true, js: ['word-table.js'] },
    incomeTax: { file: '個人所得稅.html', name: '個人所得稅', desc: '彙整各年度講師長照分季與延緩 1–3 期核銷金額與累計上課堂數，自動連動來源資料並支援儲存至資料庫。', badge: '所得稅彙總＋雲端儲存', hot: true, js: ['word-table.js', 'temp-hours-auto.js'] },
    printSetup: { file: '報表套印設定.html', name: '報表套印總管', desc: '依首頁分類總覽各資料分頁已上傳的 Word／Excel 與標籤範本，可設預設範本、下載含變數範本修改、刪除或一鍵前往各分頁直接套印。', badge: '各頁範本總管', hot: true, js: ['print.js'] },
    printCase: { file: '個案基本資料表套印.html', name: '個案基本資料表套印', desc: '依個案資料批次套印 Word 檔、合併 1 份 PDF 檔或直接網頁 A4 列印。', badge: '人事報表套印', js: ['print.js'] },
    printHealth: { file: '健康管理表套印.html', name: '健康管理表套印', desc: '批次套印服務中長輩健康管理表單（自動排除暫停／結案，一人一頁合併 Word 檔）。', badge: '人事報表套印', js: ['print.js'] },
    printSignin: { file: '月報表套印中心.html', name: '月報表套印中心', desc: '設定上班日並一鍵套印 01 個案簽到表、02 專職出勤、03 志工值班、04 臨時人員、05 授課時數記錄表（Word / PDF / 直接列印）。', badge: '月報表與課程套印', js: ['print.js'] },
    oftenList: { file: '常來名冊報表.html', name: '常來名冊報表', desc: '依常來名單一鍵產生常來健促點名表、常來生日名單（依月份統計）與常來關懷名冊並直接列印。', badge: '常來名單 ＋ 多格式列印', hot: true, js: ['print.js'] },
    labelPrint: { file: '標籤套印.html', name: '標籤套印', desc: '郵寄標籤、核銷計畫封面、廚房通知與公告、資料夾側標、白板磁貼、提醒與簽名標籤：可網頁直接 A4 列印，也支援上傳自己的 Word 標籤範本（.docx），完全照原檔排版套印不跑版，隨時可自行修改。', badge: '標籤 ＋ 自訂 Word 範本', hot: true, js: ['print.js'] },
    reimburseFlow: { file: '核銷流程筆記.html', name: '核銷流程筆記', desc: '把核銷的步驟一步一步記下來，邊做邊改自動存雲端；每一步可加連結，點了就跳到要核對的分頁，並依季別勾選完成。', badge: '核銷步驟 ＋ 一鍵跳頁', hot: true, js: ['word-table.js'] },
    careApply: { file: '關懷計畫申請.html', name: '關懷計畫申請', desc: '依據點平台「據點設立獎助申請」的欄位順序，分「申請表」與「經費概算表」，每年一份：一鍵複製去年資料成新年度，每格下方對照去年內容，直接修改自動存雲端，再逐格複製貼到平台。', badge: '每年申請 ＋ 對照去年', hot: true, js: ['word-table.js'] },
    careQuarter: { file: '關懷每季核銷統計.html', name: '關懷每季核銷統計', desc: '自動產生關懷計畫《執行概況考核表》與《支出憑證明細表》，一鍵複製貼上 Word 核銷文件。', badge: '關懷核銷表格輸出', hot: true, js: ['print.js', 'care-calc.js'] },
    careAnnual: { file: '年度執行概況考核表.html', name: '年度執行概況考核表', desc: '已定稿期別用送件數字、其他月份自動先算好（藍字，還沒齊的用橘字），累計成全年度《執行概況考核表》，自動算繳回經費、國字大寫，一鍵複製貼上 Word 或直接列印。', badge: '年度累計考核表', hot: true, js: ['print.js', 'care-calc.js'] },
    ltcStats: { file: '長照講師核銷記錄.html', name: '長照講師核銷記錄', desc: '彙整長照食材費與講師鐘點費，產出《接受衛生福利部補助經費支出憑證明細表》一鍵複製貼上 Word。', badge: '長照憑證明細表', js: ['print.js'] },
    delayStats: { file: '延緩核銷統計.html', name: '延緩核銷統計', desc: '連動延緩講師費與材料費，產出《接受衛生福利部補助經費支出憑證明細表》一鍵複製貼上 Word。', badge: '延緩憑證明細表', js: ['print.js'] },
    ltcDelayFund: { file: '長照與延緩核銷統計.html', name: '長照與延緩核銷統計', desc: '跨期累計長照與延緩經費收支與餘額，一鍵複製貼上《補助經費收支明細表》。', badge: '收支明細表複製', variant: 'ltc' },
    careCheck: { file: '關懷核銷檢核表.html', name: '關懷核銷檢核表', desc: '包含關懷、長照、延緩、多元、伯公核銷送件排列順序勾選與專屬檢核表列印。', badge: '送件順序檢核列印' },
    careFood: { file: '關懷核銷食材費.html', name: '關懷核銷食材費', desc: '匯入 Gemini 技能產生的每月關懷核銷食材費收據，自動分張計算小計與月總計，並直接存入雲端資料庫。', badge: '關懷食材費匯入', hot: true },
    foodReceipts: { file: '食材費收據管理.html', name: '食材費收據管理', desc: '關懷、長照食材收據一起算還要補多少、複製給 Gemini 的採購估算指令、貼回來匯入，並分開檢視關懷與長照收據。', badge: '食材收據計算與匯入', js: ['food-planner.js'] },
    foodHistory: { file: '歷年每季食材費參考.html', name: '歷年每季食材費參考', desc: '關懷、長照每月與每季食材費，和前一年並排對照，自動算季合計、相差金額與每季平均。', badge: '兩年對照', js: ['word-table.js'] },
    bizExpense: { file: '每月業務費記錄.html', name: '每月業務費記錄', desc: '記錄每月業務費細項、多筆算式累加與國字大寫金額。', badge: '關懷核銷' },
    staffSalary: { file: '專職人員薪資記錄.html', name: '專職人員薪資記錄', desc: '記錄專職人員薪資、勞健保自付／雇主負擔與勞退。', badge: '關懷核銷' },
    tempHours: { file: '臨時人員時數記錄.html', name: '臨時人員時數記錄', desc: '記錄主廚與助手出勤天數、時數、單價與實領金額。', badge: '關懷核銷', js: ['temp-hours-auto.js', 'word-table.js'] },
    ltcSchedule: { file: '長照期程表.html', name: '長照期程表', desc: '每月月初統計巷弄長照站服務期程，自動產生當月健康促進與共餐上課日期（排除國定假日與颱風假，連動行事曆），支援一鍵複製貼上 Excel 並即時儲存至雲端資料庫。', badge: '長照・期程日期統計', variant: 'ltc' },
    ltcFood: { file: '長照核銷食材費.html', name: '長照核銷食材費', desc: '匯入 Gemini 技能產生的每月長照核銷食材費收據，自動分張計算小計與月總計（48,000 元上限警示），並直接存入雲端資料庫。', badge: '長照・食材費匯入', variant: 'ltc' },
    lecturerClaim: { file: '講師鐘點費核銷.html', name: '講師鐘點費核銷', desc: '統計長照（4季）與延緩（3期）各講師各季／各期核銷金額，連動「鐘點費-核銷」設定並存入資料庫。', badge: '長照・鐘點費核銷', variant: 'ltc' },
    ltcCheck: { file: '長照核銷檢核表.html', name: '長照核銷檢核表', desc: '依季別保存每月影本預留、政府送件排列順序勾選，並提供可編輯的食材費與講師費上限注意事項說明區。', badge: '長照・送件順序檢核＋雲端儲存', variant: 'ltc' },
    delayMaterial: { file: '延緩核銷材料費.html', name: '延緩核銷材料費', desc: '登錄或整批匯入延緩第 1–3 期各張材料費收據明細，直接存入雲端資料庫並自動連動至「延緩核銷統計」。', badge: '延緩・材料費登錄', variant: 'delay' },
    delayCheck: { file: '延緩核銷檢核表.html', name: '延緩核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序勾選、課前／課後即時檢核，並提供可編輯的核銷最低金額與重要注意事項說明區。', badge: '延緩・送件順序檢核＋雲端儲存', variant: 'delay' },
    multiBudget: { file: '多元經費預算表.html', name: '多元經費預算表', desc: '手動安排多元計畫各系列課程與講師費、材料費預算，整合「五、經費預算表」與「課程（活動）經費總表」，修改後自動存到雲端，可一鍵複製貼上 Word 及直接列印計畫書。', badge: '計畫書編列＋套表／直接列印', hot: true, js: ['word-table.js'] },
    multiCheck: { file: '多元核銷檢核表.html', name: '多元核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序與成果照片檢核，並提供可編輯的講師費上限與注意事項說明區。', badge: '多元・送件順序檢核＋雲端儲存', hot: true },
    bogongApply: { file: '伯公計畫申請.html', name: '伯公計畫申請', desc: '客委會伯公照護站細部執行計畫：封面、客家文化活動費與老幼同樂課程表，直接像表格輸入並存雲端；課程名稱決定後可用 AI 寫「課程內容(概述)」，一鍵下載 Word 或列印。內建 115 年度計畫為範本，每年可複製新增。', badge: '細部執行計畫 ＋ AI 寫概述', hot: true },
    bogongNotes: { file: '伯公注意事項.html', name: '伯公注意事項', desc: '客委會伯公照護站各年度計畫書重要訊息（客家文化、老幼同樂、核銷事項）與縣府承辦聯絡方式、Line 群組 QR code；像表格直接輸入、自動存雲端，可複製成新年度、一鍵列印。', badge: '年度重要訊息 ＋ 承辦聯絡', hot: true },
    bogongCheck: { file: '伯公核銷檢核表.html', name: '伯公核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序與成果照片檢核，並提供可編輯的核銷上限與注意事項說明區。', badge: '伯公・送件順序檢核＋雲端儲存', hot: true },
    outcomeReport: { file: '計畫成果報告.html', name: '計畫成果報告', desc: '關懷據點、多元創新方案、伯公計畫的年度成果報告：關懷每月記錄受益人數／人次，年底自動統計成附件3 表格可複製到 Word，AI 幫忙寫實際效益評估，照片依星期一到五課程各留 3 格；可列印、匯出 Word、複製前一年度。', badge: '年度成果報告 ＋ 照片', hot: true },
    periodStats: { file: '每月每季固定統計.html', name: '每月每季固定統計', desc: '每月／每季服務期程表（關懷訪視、電話問安、健康促進、共餐、延緩失能的日期與人數人次）；可匯入平台出席 Excel 自動計算，一鍵複製貼上或匯出 Excel。共餐數字會帶到米糧需求表。', badge: '期程表', hot: true },
    riceNeed: { file: '米糧需求表.html', name: '米糧需求表', desc: '每 3 個月向縣府申請白米的餐飲服務糧食救助需求表。選年度、季別就自動對應統計月份，自動算公斤數與包數，可下載縣府格式 Excel（含公式）。', badge: '每季送縣府', hot: true, js: ['word-table.js'] },
    planGuide: { file: '計畫核銷說明.html', name: '計畫核銷說明', desc: '整理關懷、長照、延緩、多元、伯公等各計畫的申請方式、核定金額、核銷送件份數、注意事項與承辦聯絡方式，可直接修改並存雲端，方便交接。', badge: '各計畫核銷說明＋交接', hot: true },
    reimburseNotes: { inHub: true, file: '核銷注意事項.html', name: '核銷注意事項', desc: '核銷時想到要注意的事先隨手記下，不分類；像 Excel 表格直接打字，停下來就自動存雲端，可複製貼到 Excel／Word，整理好後再分類。', badge: '核銷筆記 ＋ 自動儲存', hot: true },
    phoneView: { file: '手機顯示設定.html', name: '手機顯示設定', desc: '在電腦上勾選手機要看到哪些頁面；手機只能檢視，不會誤改資料。', badge: '手機精簡檢視', js: ['phone-view.js'] },
    sysSettings: { file: '系統設定.html', name: '系統設定', desc: '安裝 App（電腦／手機）、打包下載與資料庫備份等系統相關設定，集中在這一頁。', badge: '安裝 App ＋ 備份', hot: true },
    aiLog: { file: 'AI交接紀錄.html', name: 'AI交接紀錄', desc: 'Claude、Antigravity 等 AI 輪流修改本系統的進度表與交接鐵律，直接讀取 GitHub 上的交接檔，AI 每次收工更新後自動顯示最新版。', badge: '最新進度 ＋ 交接鐵律' },
    handover: { file: '交接打包.html', name: '交接打包', desc: '填寫交接單，一鍵把系統程式檔、全部雲端資料（JSON＋Excel 總表）與本機設定打包成 .zip 下載到本地端；可設定雲端每天自動快照與定時下載備份到這台電腦。', badge: '交接打包 ＋ 定時備份', hot: true },
  },

  /* ===== 三、首頁區塊與分頁（也是導覽列下拉選單的來源） ===== */
  sections: [
    {
      key: 'personnel', title: '一、人事資料', short: '人事資料', tag: 'Personnel',
      tabs: [
        { key: 'mgmt', title: '人事資料管理', items: [
          'cases',
          'regularList',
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
      key: 'admin', title: '二、行政類與每日記錄', short: '行政類與每日記錄', tag: 'Administration',
      tabs: [
        { key: 'main', title: '', items: [
          'notesHub',
          'pettyCash',
          'menu',
          'docNo',
          'supplies',
          'repairs',
          'property',
        ] },
      ]
    },
    {
      key: 'course', title: '三、課程安排', short: '課程安排', tag: 'Courses',
      tabs: [
        { key: 'main', title: '', items: [
          'calendar',
          'courseSheet',
          'courseTheme',
          'courseNotes',
          'lecturerFee',
          'incomeTax',
        ] },
      ]
    },
    {
      key: 'print', title: '四、報表套印', short: '報表套印', tag: 'Printing',
      tabs: [
        { key: 'all', title: '全部報表套印', items: [
          'printSetup',
          'printCase',
          'printHealth',
          'printSignin',
          'oftenList',
          'labelPrint',
        ] },
        { key: 'personnel', title: '人事', navHide: true, items: [
          { page: 'printCase', desc: '勾選或全選長輩，一鍵產生一人一頁 Word 檔、1 份合併 PDF 或直接網頁 A4 列印。', badge: 'Word / PDF / 直接列印', hot: true },
          { page: 'printHealth', desc: '自動篩選服務中長輩，批次套印原始 Word 公版健康登記表（一人一頁合併下載）。', badge: '原始 Word 批次套印', hot: true },
          { page: 'oftenList', desc: '一鍵產生常來健促點名表、常來生日名單（依月份統計）與常來關懷名冊列印。', badge: '名冊與點名表列印', hot: false },
          { page: 'phoneCare', desc: '依每月電訪登錄資料，一鍵匯出政府衛福部平台上傳專用 Excel 範本。', badge: '政府 Excel 範本匯出', hot: false },
          { page: 'volunteers', desc: '匯出與查詢志工名冊、基礎及特殊訓練證書編號資料。', badge: '志工名冊匯出', hot: false },
        ] },
        { key: 'admin', title: '行政記錄', navHide: true, items: [
          { page: 'printSetup', desc: '上傳各類行政與公文 Word／Excel 表格，對應資料庫欄位自動產生套印變數。', badge: 'Word / Excel 萬用套印' },
          { page: 'printSignin', desc: '依每月上班日自動套印 02 專職人員出勤紀錄表、03 志工值班簽到表、04 臨時人員簽到表。', badge: '行政出勤簽到套印' },
          { page: 'pettyCash', desc: '將每日餐費收支明細與現鈔硬幣盤點表合併為單頁 A4 並排列印。', badge: '單頁 A4 結算列印' },
          { page: 'dailyCheck', desc: '檢視與列印每日及每月固定行政工作檢核狀態。', badge: '行政檢核表', hot: false },
          { page: 'property', desc: '列印財產標籤（區間編號自動拆成一件一張）與年底核銷附件「財產清單」。', badge: '財產標籤 ＋ 財產清單' },
          { page: 'labelPrint', desc: '郵寄標籤、核銷計畫封面、廚房通知、資料夾側標、白板磁貼與提醒標籤直接列印。', badge: '各式標籤列印' },
        ] },
        { key: 'course', title: '課程', navHide: true, items: [
          { page: 'printSignin', desc: '依每月排課自動產生 01 個案課程出席簽到表（一堂一頁）與 05 授課時數記錄表（Word / PDF / 直接列印）。', badge: '01 簽到表 ＋ 05 授課時數', hot: true },
          { page: 'courseSheet', desc: '編排週一至週五課程活動表、講師與課程說明，一鍵直接列印長照核銷課程表。', badge: '核銷課程表列印', hot: true },
          { page: 'calendar', desc: '彙整各計畫排定上課日期與堂數，支援核銷專用一鍵複製。', badge: '排課日期總覽複製' },
          { page: 'delayPretest', desc: '依期別管理延緩失能課程前測名單（ICOPE／SPPB／MNA）與套用紀錄。', badge: '延緩前測報表', hot: false },
        ] },
        { key: 'reimburse', title: '核銷', navHide: true, items: [
          'careQuarter',
          'careAnnual',
          'ltcStats',
          'delayStats',
          'ltcDelayFund',
          'careCheck',
        ] },
      ]
    },
    {
      key: 'reimburse', title: '五、核銷管理', short: '核銷管理', tag: 'Reimbursement',
      tabs: [
        { key: 'guide', title: '計畫說明與成果報告', items: [
          'planGuide',
          'outcomeReport',
          'periodStats',
        ] },
        { key: 'care', title: '關懷核銷', items: [
          'reimburseFlow',
          'careApply',
          'careFood',
          'foodReceipts',
          'foodHistory',
          'bizExpense',
          'staffSalary',
          'tempHours',
          { page: 'careQuarter', desc: '自動彙整當季/區間業務費、專職薪資與雇主負擔；輸入核定補助與實際支出，自動計算自籌款及一鍵複製貼上核銷文件（執行概況考核表、支出明細表）；年度執行概況考核表會同步顯示。', badge: '每季統計' },
          'careAnnual',
          'riceNeed',
          { page: 'careCheck', desc: '依季別保存每月收據影本預留、政府送件排列順序勾選，並提供可編輯的業務費最低門檻與重要注意事項說明區。', badge: '送件順序檢核＋雲端儲存', hot: true },
        ] },
        { key: 'ltc_delay', title: '長照與延緩核銷', items: [
          { page: 'ltcDelayFund', desc: '登錄「長照核銷（業務費）」與「延緩核銷（預防及延緩失能服務）」，同年度自動跨期累計核銷金額、計算餘額，並一鍵複製「補助經費收支明細表」。', badge: '長照・共用累計統計' },
          'ltcSchedule',
          'ltcFood',
          'lecturerClaim',
          { page: 'ltcStats', desc: '手動輸入或帶入長照食材費與講師鐘點費，產出《接受衛生福利部補助經費支出憑證明細表》，支援一鍵複製貼上 Word 核銷文件。', badge: '長照・支出憑證明細表' },
          'ltcCheck',
          'delayMaterial',
          { page: 'delayStats', desc: '自動連動延緩講師鐘點費與「延緩核銷材料費」，產出《接受衛生福利部補助經費支出憑證明細表》，支援一鍵複製貼上 Word 核銷文件。', badge: '延緩・支出憑證明細表' },
          'delayCheck',
        ] },
        { key: 'multi', title: '多元核銷', items: [
          'multiBudget',
          'multiCheck',
        ] },
        { key: 'bogong', title: '伯公核銷', items: [
          'bogongApply',
          'bogongNotes',
          'bogongCheck',
        ] },
      ]
    },
    {
      // navMenu: false → 不在導覽列另開下拉選單，改由導覽列右側「系統設定」按鈕進入
      key: 'system', title: '六、系統設定', short: '系統設定', tag: 'System', navMenu: false,
      tabs: [
        { key: 'main', title: '', items: [
          'sysSettings',
          'phoneView',
          'handover',
          'aiLog',
        ] },
      ]
    },
  ],

  /* ===== 四、第二列「快速切換」分組 ===== */
  quick: [
    { key: 'personnel', title: '人事資料', from: ['personnel'] },
    { key: 'admin', title: '行政類與每日記錄', from: ['admin'] },
    { key: 'course', title: '課程安排', from: ['course'] },
    { key: 'print', title: '報表套印', from: ['print:all'] },
    { key: 'care', title: '關懷核銷', from: ['reimburse:care', 'reimburse:guide'] },
    { key: 'ltc', title: '長照與延緩核銷', from: ['reimburse:ltc_delay', 'reimburse:guide'] },
    { key: 'multi', title: '多元核銷', from: ['reimburse:multi', 'reimburse:guide'] },
    { key: 'bogong', title: '伯公核銷', from: ['reimburse:bogong', 'reimburse:guide'] },
    { key: 'system', title: '系統設定', from: ['system'] }
  ],

  /* ===== 四之一、注意事項.html 的分頁（也是導覽列「注意事項」選單內容） =====
   * key：網址 # 後面的代號（例如 注意事項.html#memo）　page：二、pages 裡的頁面代號 */
  hub: {
    file: '注意事項.html',
    tabs: [
      { key: 'check', page: 'dailyCheck' },
      { key: 'remind', page: 'remindMgr' },
      { key: 'memo', page: 'memo' },
      { key: 'line', page: 'lineNotice' },
      { key: 'work', page: 'workNotes' },
      { key: 'reimburse', page: 'reimburseNotes' }
    ]
  },

  /* ===== 五、共用程式檔（.js 與設定檔） =====
   * file：檔名　role：一句話用途　usedBy：哪些頁面用到　sendWhen：要改哪些功能時，請把這個檔一起給 Claude
   * 注意：config.js 內含資料庫金鑰，上傳 GitHub 時不要用別人的版本覆蓋 */
  scripts: [
    { file: 'pages.js', role: '全站頁面清單（本檔）', desc: '每一頁的名稱、說明、標籤、所在區塊與分頁、區塊顏色、快速切換分組，以及這份共用程式清單。', usedBy: 'index.html、nav.js', sendWhen: '新增／刪除頁面、改首頁卡片名稱說明或順序、改導覽列下拉選單或快速切換列的內容' },
    { file: 'nav.js', role: '共用導覽列', desc: '每頁上方的導覽列、快速切換列、「提醒」按鈕（不閃爍）、「必辦」常駐閃爍按鈕與「系統設定」按鈕、全站字級；放在注意事項.html 分頁裡時不顯示導覽列；會自動載入 reminders.js、text-mode.js、pwa.js、backup.js。', usedBy: '幾乎所有頁面', sendWhen: '改導覽列外觀或按鈕、全站字體大小、導覽列自動載入的功能' },
    { file: 'config.js', role: '資料庫連線與登入', desc: 'Supabase 網址與金鑰、通行密碼與登入檢查（沒登入轉到登入頁）。', usedBy: '所有頁面', sendWhen: '登入、連線出問題；內含金鑰，修改後只在自己電腦覆蓋' },
    { file: 'private-data.js', role: '私人預設資料', desc: '講師、臨時人員、承辦人的姓名與金額只存在雲端，各頁由這支程式讀取；雲端沒有時會請您上傳私人預設資料檔。', usedBy: '核銷、講師費、所得稅、課程主題等頁面' },
    { file: 'cloud-store.js', role: '雲端即時儲存', desc: '把各頁原本只存在瀏覽器的設定同步到雲端（daily_work_checklists，scope_type = local_sync），換電腦也看得到。', usedBy: '所有頁面（config.js 後載入）', sendWhen: '某頁的設定換電腦就不見、要把新的瀏覽器設定加入雲端同步' },
    { file: 'reminders.js', role: '提醒中心＋備忘錄', desc: '導覽列「提醒」按鈕（不閃爍）、「必辦」閃爍按鈕與快速記一筆：未指派講師、行事曆提醒、定期提醒、每月工作、物品採購、設備報修、延緩出席率與前後測、國定假日前告知長輩、必辦事項。', usedBy: 'nav.js 自動載入（提醒管理、工作檢核、備忘錄、工作注意事項、物品採購清單、設備報修記錄、行事曆會用到）', sendWhen: '提醒的內容、規則、跳出時機，或「＋ 備忘」視窗；改完要同步更新 nav.js 裡的版本號' },
    { file: 'text-mode.js', role: '文字模式', desc: '【已停用】導覽列不再顯示「文字模式」，nav.js 不載入；表格已改 Word 表格樣式可直接複製。', usedBy: 'nav.js 自動載入', sendWhen: '文字模式切換或複製出問題' },
    { file: 'print.js', role: '各分頁無跑版套印引擎', desc: '各分頁 Ragic 式「📄 套印」按鈕（多範本＋設預設＋一鍵複製變數＋合併一人一頁 Word＋自訂 Word 標籤套印），保留原檔字型與框線；範本存 print_templates。', usedBy: '報表套印設定、標籤套印、月報表套印中心、個案基本資料表套印、健康管理表套印、常來名冊報表、個案資料管理、講師／臨時人員／志工／聯絡電話、公文、課程活動表及各核銷頁', sendWhen: '套印按鈕、範本對應、Word／Excel 格式或標籤套印有問題' },
    { file: 'office-calendar.js', role: '政府辦公日曆', desc: '匯入行政院辦公日曆 CSV，判斷國定假日、補行上班與據點照常服務日。', usedBy: '年度課程安排行事曆', sendWhen: '假日判斷、匯入辦公日曆、填滿本月／全年跳過假日的規則' },
    { file: 'food-planner.js', role: '食材收據要開多少', desc: '關懷、長照食材費還要補多少的計算、Gemini 採購估算指令、經費計算過程。', usedBy: '食材費收據管理（完整）、關懷核銷食材費與長照核銷食材費（各一行）', sendWhen: '食材收據金額算錯、分配方式或 Gemini 指令要改' },
    { file: 'care-calc.js', role: '關懷核銷計算', desc: '核定補助金額（含年終獎金）、實際支出自動帶入與「還沒齊」的判斷，兩頁共用同一套算法。', usedBy: '關懷每季核銷統計、年度執行概況考核表', sendWhen: '核定金額、實際支出或待補提醒算錯' },
    { file: 'compare-window.js', role: '對照視窗', desc: '導覽列「對照」按鈕：像子母畫面一樣在旁邊開另一頁比對數字，可浮動、並排或移到其他程式上面。', usedBy: 'nav.js 自動載入（所有頁面，手機不顯示）', sendWhen: '對照視窗打不開、位置或大小不對、預設對照頁要改' },
    { file: 'word-table.js', role: 'Word 表格樣式', desc: '可輸入的表格平常只看到格線與文字，點格子才顯示藍框輸入；Enter 跳下一列。表格 class 加 word-table 即可套用。', usedBy: '個人所得稅、每月業務費記錄、專職人員薪資記錄、臨時人員時數記錄、講師鐘點費記錄、講師鐘點費核銷、米糧需求表、多元經費預算表、關懷計畫申請、核銷流程筆記、歷年每季食材費參考', sendWhen: '要把其他頁的輸入框改成 Word 表格樣式，或調整格子外觀' },
    { file: 'regular-cases.js', role: '常來名單', desc: '判斷與設定常來個案的共用程式，勾選後立刻存到個案資料（cases 的 is_regular、regular_tags）。', usedBy: '常來名單、電話問安管理、延緩前測管理', sendWhen: '常來名單勾了沒存、各頁常來名單對不起來' },
    { file: 'temp-hours-auto.js', role: '臨時人員天數自動更新', desc: '每天第一次打開系統時，把臨時人員當月天數依行事曆更新到今天並存到雲端；月份結束後補足到月底並定案；手動改過的不更動。', usedBy: 'nav.js 自動載入、臨時人員時數記錄、個人所得稅（實際與預估金額）', sendWhen: '臨時人員天數沒有自動更新或算錯' },
    { file: 'backup.js', role: '備份工具', desc: '交接打包頁的打包下載、Excel 備份、雲端快照；在交接打包頁勾「這台電腦負責定時備份」後，nav.js 也會自動載入它，定時把雲端資料下載到這台電腦。', usedBy: 'nav.js（只在負責備份的電腦）、交接打包', sendWhen: '打包或 Excel 備份少了資料表、資料表中文名稱不對、定時備份沒有執行、雲端快照有問題' },

    /* --- 以下 group: 'phone' 顯示在「手機 App」分頁 --- */
    { group: 'phone', file: 'manifest.json', role: 'App 設定檔', desc: 'App 名稱（老庄據點）、開啟頁、主題色與三個圖示檔名。手機「加入主畫面／安裝」時讀這個檔；沒有這個檔就無法安裝成 App。', usedBy: 'pwa.js 自動加到每一頁、sw.js 快取', sendWhen: '改 App 名稱、圖示或開啟後的第一頁' },
    { group: 'phone', file: 'phone-view.js', role: '手機精簡檢視', desc: '只在手機作用：只列出勾選的頁面、擋下修改、收起新增與刪除按鈕。和全人系統共用同一份。', usedBy: 'config.js 載入到每一頁、手機顯示設定', sendWhen: '手機顯示的頁面不對、手機上該能存的存不了' },
    { group: 'phone', file: 'pwa.js', role: '安裝成 App', desc: '自動替每頁加上 manifest.json 與 App 圖示、主題色等設定，註冊 sw.js；系統設定頁顯示「安裝 App」按鈕；用 App 開啟時頁面上多一個「返回」按鈕。', usedBy: 'nav.js 自動載入、系統設定', sendWhen: '安裝按鈕不見、裝好後沒有返回鍵、App 圖示或名稱不對（連 manifest.json、sw.js 一起給）' },
    { group: 'phone', file: 'sw.js', role: 'App 背景程式', desc: 'App 的快取：有網路時一律先抓最新版本，沒網路才用快取。檔內 VERSION 改個數字，所有手機就會清掉舊快取。', usedBy: 'pwa.js 註冊', sendWhen: '裝成 App 後一直看到舊版、離線打不開' },
    { group: 'phone', file: 'memo-sw.js', role: '通知列快速記錄', desc: '手機通知列常駐「記靈感／記待辦」按鈕，點了直接開備忘錄的快速輸入（備忘錄.html?quick=）。', usedBy: 'reminders.js 註冊', sendWhen: '手機通知列的快速記錄按鈕不見或點了沒反應（連 reminders.js 一起給）' },
    { group: 'phone', file: 'app-icon-192.png', role: 'App 圖示（小）', desc: '192×192 圓角圖示，Android 主畫面與網頁分頁圖示。', usedBy: 'manifest.json、pwa.js', sendWhen: '換圖示時四個 png 一起換' },
    { group: 'phone', file: 'app-icon-512.png', role: 'App 圖示（大）', desc: '512×512 圓角圖示，安裝畫面與啟動畫面。', usedBy: 'manifest.json', sendWhen: '換圖示時四個 png 一起換' },
    { group: 'phone', file: 'app-icon-maskable-512.png', role: 'App 圖示（可裁切）', desc: '512×512 滿版方形，字縮在中間，讓 Android 裁成圓形或水滴形時不會切到字。', usedBy: 'manifest.json', sendWhen: '換圖示時四個 png 一起換' },
    { group: 'phone', file: 'apple-touch-icon.png', role: 'iPhone 主畫面圖示', desc: '180×180 方形，iPhone「加入主畫面」用，iPhone 會自己切圓角。', usedBy: 'pwa.js', sendWhen: '換圖示時四個 png 一起換' }
  ]
};

/* ===== 以下是讀取上面清單的小工具（一般不用改） ===== */
(function (R) {
  'use strict';
  // 區塊 key → 首頁 CSS 類別
  R.sectionClass = { personnel: 'section-1', admin: 'section-2', course: 'section-3', print: 'section-print', reimburse: 'section-4', system: 'section-5' };

  // 把清單裡的一個項目（頁面代號或覆寫物件）整理成完整資料
  R.resolve = function (item) {
    var o = (typeof item === 'string') ? { page: item } : item;
    var p = R.pages[o.page];
    if (!p) return null;
    var name = String(p.file).replace(/\.html$/i, '');   // 名稱一律等於檔名
    return {
      key: o.page, file: p.file, name: name,
      short: name,
      desc: o.desc != null ? o.desc : p.desc,
      badge: o.badge != null ? o.badge : p.badge,
      hot: o.hot != null ? !!o.hot : !!p.hot,
      variant: o.variant || p.variant || '',
      homeHidden: !!p.homeHidden,
      js: p.js || []
    };
  };

  // 檔名對照表：每一頁在首頁哪個區塊／分頁
  R.fileIndex = function () {
    var out = [], seen = {};
    R.sections.forEach(function (s) {
      s.tabs.forEach(function (t) {
        if (t.navHide) return;
        t.items.forEach(function (it) {
          var r = R.resolve(it);
          if (!r || seen[r.file]) return;
          seen[r.file] = 1;
          out.push({ file: r.file, name: r.name, section: s.key, sectionName: s.short || s.title, tab: t.title || '', where: (s.short || s.title) + (t.title ? '／' + t.title : ''), desc: r.desc || '', js: r.js });
        });
      });
    });
    Object.keys(R.pages).forEach(function (k) {
      var r = R.resolve(k);
      if (!r || seen[r.file]) return;
      seen[r.file] = 1;
      if (R.pages[k].inHub) out.push({ file: r.file, name: r.name, section: 'admin', sectionName: '行政類與每日記錄', tab: '注意事項.html 的分頁', where: '行政類與每日記錄／注意事項.html 的分頁', desc: r.desc || '', js: r.js });
      else out.push({ file: r.file, name: r.name, section: '', sectionName: '未放在首頁', tab: '', where: '（未放在首頁）', desc: r.desc || '', js: r.js });
    });
    return out;
  };

  // 注意事項.html 的分頁清單：[{ key, file, name, url }]
  R.hubTabs = function () {
    var h = R.hub || { file: '注意事項.html', tabs: [] };
    return h.tabs.map(function (t) {
      var r = R.resolve(t.page);
      return r ? { key: t.key, file: r.file, name: r.name, desc: r.desc, url: h.file + '#' + t.key } : null;
    }).filter(Boolean);
  };

  R.section = function (key) {
    for (var i = 0; i < R.sections.length; i++) if (R.sections[i].key === key) return R.sections[i];
    return null;
  };

  // 上方導覽列下拉選單：每個區塊一個選單，每個（未隱藏的）分頁一欄
  R.navZones = function () {
    return R.sections.filter(function (s) { return s.navMenu !== false; }).map(function (s) {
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

  // 手機精簡檢視：只留下在「手機顯示設定.html」勾選的頁面
  if (window.LZ_PHONE) window.LZ_PHONE.filter(R);
})(window.LZ_REGISTRY);
