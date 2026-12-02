/* =========================================================
 * 老庄據點 雲端系統｜選單與卡片唯一資料源
 * ---------------------------------------------------------
 * ★ 以後要改任何「名稱 / 描述 / badge / 順序 / 新增頁面」
 *   都只改這支檔案，首頁卡片、導覽列、快速切換列自動同步。
 * ========================================================= */
window.LZ_MENU = {
  personnel: {
    label: '人事資料',
    tabLabel: '翡翠綠專區',
    tabs: [
      { key: 'mgmt', label: '人事資料管理', cards: [
        { href: '個案資料管理.html', name: '個案資料管理', desc: '單頁翻閱、新增與編輯長輩基本資料及底部服務狀況記錄。', badge: '人事資料管理' },
        { href: '個案清單.html', name: '個案名冊查詢與服務狀況', desc: '查詢服務中／結案個案、篩選狀態與匯入匯出名冊。', badge: '人事資料管理' },
        { href: '講師資料.html', name: '講師資料管理', desc: '維護授課講師基本資料、聯絡方式與服務狀態。', badge: '人事資料管理' },
        { href: '臨時人員資料.html', name: '臨時人員資料管理', desc: '維護廚房主廚與助手等臨時人員基本資料。', badge: '人事資料管理' },
        { href: '志工資料管理.html', name: '志工資料管理', desc: '匯入志工基本資料 Excel 直接存入資料庫（不暫存），管理志工名冊與基礎／特殊訓練證書資訊。', badge: 'Excel 直存資料庫 ＋ 證書管理', highlight: true }
      ]},
      { key: 'records', label: '人事記錄', cards: [
        { href: '電話問安管理.html', name: '電話問安記錄', desc: '篩選常來長輩一筆一筆登錄每月電訪（目標每月 20 位以上），一鍵匯出政府平台上傳 Excel 範本。', badge: '每月電訪 ＋ 政府範本匯出', highlight: true },
        { href: '延緩前測管理.html', name: '延緩課程前測記錄', desc: '管理每年 2–3 期延緩失能課程前測名單（ICOPE／SPPB／MNA），支援重複套用既有前測紀錄。', badge: '分期前測 ＋ 重複套用', highlight: true },
        { href: '聯絡電話.html', name: '聯絡電話', desc: '政府各計畫承辦與非政府機關／其它聯絡電話總表、翻閱本與新增。', badge: '人事記錄' }
      ]}
    ],
    dropdownCols: [
      { title: '人事資料管理', tab: 'mgmt' },
      { title: '人事記錄', tab: 'records' }
    ],
    quickInclude: ['個案資料管理.html','個案清單.html','講師資料.html','臨時人員資料.html','志工資料管理.html','電話問安管理.html','延緩前測管理.html','聯絡電話.html']
  },

  admin: {
    label: '行政類與每日記錄',
    tabLabel: '琥珀橘專區',
    tabs: [
      { key: 'main', label: '行政類與每日記錄', cards: [
        { href: '每日工作檢核表.html', name: '每日工作檢核表', desc: '勾選每日與每月固定工作完成狀態，預防遺忘並同步存入雲端資料庫。', badge: '固定工作檢核 ＋ 雲端儲存', highlight: true },
        { href: '零用金管理中心.html', name: '零用金清點記錄', desc: '記錄每日餐費收入、支出、現鈔硬幣盤點與月底結算列印。', badge: '每日記錄' },
        { href: '每日菜單管理.html', name: '每日菜單管理', desc: '登錄每日供餐菜色與人數，組裝關懷／長照採購估算指令。', badge: '每日記錄' },
        { href: '公文編號記錄.html', name: '公文編號記錄', desc: '登錄與查詢各年度公文號、發文日期、使用文件與備註（雲端資料庫儲存）。', badge: '公文號查詢' }
      ]}
    ],
    quickInclude: ['每日工作檢核表.html','零用金管理中心.html','每日菜單管理.html','公文編號記錄.html']
  },

  course: {
    label: '課程安排',
    tabLabel: '靛紫藍專區',
    tabs: [
      { key: 'main', label: '課程安排', cards: [
        { href: '年度課程安排行事曆.html', name: '年度排課行事曆', desc: '1-12 月跨月拖曳排課、各計畫排定日期總覽與一鍵複製。', badge: '課程安排' },
        { href: '課程活動表.html', name: '課程活動表', desc: '依年度／月份編排週一至週五課程活動表、講師與時間，支援資料庫儲存與列印。', badge: '課程安排' },
        { href: '講師鐘點費記錄.html', name: '講師鐘點費計算', desc: '講師鐘點費設定（薪資／核銷）、鐘點費計算、個人所得稅計算（講師／臨時人員）。', badge: '課程安排', highlight: true },
        { href: '個人所得稅.html', name: '個人所得稅', desc: '彙整各年度講師長照分季與延緩 1–3 期核銷金額與累計上課堂數，自動連動來源資料並支援儲存至資料庫。', badge: '所得稅彙總＋雲端儲存', highlight: true }
      ]}
    ],
    quickInclude: ['年度課程安排行事曆.html','課程活動表.html','講師鐘點費記錄.html','個人所得稅.html']
  },

  print: {
    label: '報表套印',
    tabLabel: '天青藍專區',
    tabs: [
      { key: 'all', label: '全部報表套印', cards: [
        { href: '報表套印設定.html', name: '報表套印設定', desc: '上傳 Word／Excel 表格並對應資料庫欄位，自動加入套印變數；表格改版時重新上傳即可。', badge: '自訂 Word / Excel 套印', highlight: true },
        { href: '個案基本資料表套印.html', name: '個案基本資料表套印', desc: '依個案資料批次套印 Word 檔、合併 1 份 PDF 檔或直接網頁 A4 列印。', badge: '人事報表套印' },
        { href: '健康管理表套印.html', name: '長輩健康管理表套印', desc: '批次套印服務中長輩健康管理表單（自動排除暫停／結案，一人一頁合併 Word 檔）。', badge: '人事報表套印' },
        { href: '月報表套印中心.html', name: '簽到表套印', desc: '設定上班日並一鍵套印 01 個案簽到表、02 專職出勤、03 志工值班、04 臨時人員、05 授課時數記錄表。', badge: '月報表與課程套印' },
        { href: '常來名冊報表.html', name: '常來個案名冊與報表', desc: '管理常來據點名單，一鍵產生常來健促點名表、常來生日名單與常來關懷名冊並直接列印。', badge: '常來名單 ＋ 多格式列印', highlight: true }
      ]},
      { key: 'personnel', label: '人事', cards: [
        { href: '個案基本資料表套印.html', name: '個案基本資料表套印', desc: '勾選或全選長輩，一鍵產生一人一頁 Word 檔、1 份合併 PDF 或直接網頁 A4 列印。', badge: 'Word / PDF / 直接列印', highlight: true },
        { href: '健康管理表套印.html', name: '長輩健康管理表套印', desc: '自動篩選服務中長輩，批次套印原始 Word 公版健康登記表。', badge: '原始 Word 批次套印', highlight: true },
        { href: '常來名冊報表.html', name: '常來個案名冊與報表', desc: '一鍵產生常來健促點名表、常來生日名單與常來關懷名冊列印。', badge: '名冊與點名表列印' },
        { href: '電話問安管理.html', name: '電話問安政府範本匯出', desc: '依每月電訪登錄資料，一鍵匯出政府衛福部平台上傳專用 Excel 範本。', badge: '政府 Excel 範本匯出' },
        { href: '志工資料管理.html', name: '志工名冊與證書管理', desc: '匯出與查詢志工名冊、基礎及特殊訓練證書編號資料。', badge: '志工名冊匯出' }
      ]},
      { key: 'admin', label: '行政記錄', cards: [
        { href: '報表套印設定.html', name: '報表套印設定（自訂 Word / Excel）', desc: '上傳各類行政與公文 Word／Excel 表格，對應資料庫欄位自動產生套印變數。', badge: 'Word / Excel 萬用套印', highlight: true },
        { href: '月報表套印中心.html', name: '專職／志工／臨時人員簽到表套印', desc: '依每月上班日自動套印 02 專職人員出勤紀錄表、03 志工值班簽到表、04 臨時人員簽到表。', badge: '行政出勤簽到套印' },
        { href: '零用金管理中心.html', name: '零用金月底結算表列印', desc: '將每日餐費收支明細與現鈔硬幣盤點表合併為單頁 A4 並排列印。', badge: '單頁 A4 結算列印' },
        { href: '每日工作檢核表.html', name: '每日／每月工作檢核表', desc: '檢視與列印每日及每月固定行政工作檢核狀態。', badge: '行政檢核表' }
      ]},
      { key: 'course', label: '課程', cards: [
        { href: '月報表套印中心.html', name: '簽到表與授課時數記錄表套印', desc: '依每月排課自動產生 01 個案課程出席簽到表與 05 授課時數記錄表。', badge: '01 簽到表 ＋ 05 授課時數', highlight: true },
        { href: '課程活動表.html', name: '課程活動表直接列印', desc: '編排週一至週五課程活動表、講師與課程說明，一鍵直接列印長照核銷課程表。', badge: '核銷課程表列印', highlight: true },
        { href: '年度課程安排行事曆.html', name: '年度排課行事曆與日期總覽', desc: '彙整各計畫排定上課日期與堂數，支援核銷專用一鍵複製。', badge: '排課日期總覽複製' },
        { href: '延緩前測管理.html', name: '延緩課程前測記錄名單', desc: '依期別管理延緩失能課程前測名單與套用紀錄。', badge: '延緩前測報表' }
      ]},
      { key: 'reimburse', label: '核銷', cards: [
        { href: '關懷每季核銷統計.html', name: '關懷核銷統計表一鍵複製', desc: '自動產生關懷計畫《執行概況考核表》與《支出憑證明細表》，一鍵複製貼上 Word。', badge: '關懷核銷表格輸出', highlight: true },
        { href: '長照講師核銷記錄.html', name: '長照支出憑證明細表輸出', desc: '彙整長照食材費與講師鐘點費，產出《支出憑證明細表》一鍵複製貼上 Word。', badge: '長照憑證明細表' },
        { href: '延緩核銷統計.html', name: '延緩支出憑證明細表輸出', desc: '連動延緩講師費與材料費，產出《支出憑證明細表》一鍵複製貼上 Word。', badge: '延緩憑證明細表' },
        { href: '長照與延緩核銷統計.html', name: '長照與延緩補助經費收支明細表', desc: '跨期累計長照與延緩經費收支與餘額，一鍵複製貼上《補助經費收支明細表》。', badge: '收支明細表複製' },
        { href: '多元核銷記錄.html', name: '多元／伯公計畫核銷報表', desc: '前往多元核銷記錄或伯公核銷記錄匯出各項核銷明細報表。', badge: '多元／伯公核銷匯出' },
        { href: '關懷核銷檢核表.html', name: '各計畫送件檢核表列印', desc: '包含關懷、長照、延緩、多元、伯公核銷送件排列順序勾選與專屬檢核表列印。', badge: '送件順序檢核列印' }
      ]}
    ],
    quickInclude: ['年度課程安排行事曆.html','課程活動表.html','講師鐘點費記錄.html','個人所得稅.html','個案基本資料表套印.html','健康管理表套印.html','月報表套印中心.html','常來名冊報表.html','報表套印設定.html']
  },

  reimburse: {
    label: '核銷管理',
    tabLabel: '玫瑰酒紅專區',
    tabs: [
      { key: 'care', label: '關懷核銷', cards: [
        { href: '關懷核銷食材費.html', name: '關懷核銷食材費', desc: '匯入 Gemini 技能產生的每月關懷核銷食材費收據，自動分張計算小計與月總計，並直接存入雲端資料庫。', badge: '關懷食材費匯入', highlight: true },
        { href: '每月業務費記錄.html', name: '每月業務費', desc: '記錄每月業務費細項、多筆算式累加與國字大寫金額。', badge: '關懷核銷' },
        { href: '專職人員薪資記錄.html', name: '專職人員薪資記錄', desc: '記錄專職人員薪資、勞健保自付／雇主負擔與勞退。', badge: '關懷核銷' },
        { href: '臨時人員時數記錄.html', name: '臨時人員時數記錄', desc: '記錄主廚與助手出勤天數、時數、單價與實領金額。', badge: '關懷核銷' },
        { href: '關懷每季核銷統計.html', name: '關懷核銷統計', desc: '自動彙整當季/區間業務費、專職薪資與雇主負擔；輸入核定補助與實際支出，自動計算自籌款。', badge: '每季統計', highlight: true },
        { href: '關懷核銷檢核表.html', name: '關懷核銷檢核表', desc: '依季別保存每月收據影本預留、政府送件排列順序勾選。', badge: '送件順序檢核＋雲端儲存', highlight: true }
      ]},
      { key: 'ltc_delay', label: '長照與延緩核銷', cards: [
        { href: '長照與延緩核銷統計.html', name: '長照與延緩經費收支', desc: '登錄長照核銷與延緩核銷，同年度自動跨期累計核銷金額、計算餘額。', badge: '長照・共用累計統計', extra: 'ltc-card' },
        { href: '長照期程表.html', name: '長照期程表', desc: '每月月初統計巷弄長照站服務期程，自動產生當月健康促進與共餐上課日期。', badge: '長照・期程日期統計', extra: 'ltc-card' },
        { href: '長照核銷食材費.html', name: '長照核銷食材費', desc: '匯入每月長照核銷食材費收據，自動分張計算小計與月總計（48,000 元上限警示）。', badge: '長照・食材費匯入', extra: 'ltc-card' },
        { href: '講師鐘點費核銷.html', name: '講師鐘點費核銷', desc: '統計長照（4季）與延緩（3期）各講師各季／各期核銷金額。', badge: '長照・鐘點費核銷', extra: 'ltc-card' },
        { href: '長照講師核銷記錄.html', name: '長照核銷統計', desc: '產出《接受衛生福利部補助經費支出憑證明細表》，支援一鍵複製貼上 Word。', badge: '長照・支出憑證明細表', extra: 'ltc-card' },
        { href: '長照核銷檢核表.html', name: '長照核銷檢核表', desc: '依季別保存每月影本預留、政府送件排列順序勾選。', badge: '長照・送件順序檢核＋雲端儲存', extra: 'ltc-card' },
        { href: '延緩核銷材料費.html', name: '延緩核銷材料費', desc: '登錄或整批匯入延緩第 1–3 期各張材料費收據明細。', badge: '延緩・材料費登錄', extra: 'delay-card' },
        { href: '延緩核銷統計.html', name: '延緩核銷統計', desc: '自動連動延緩講師鐘點費與延緩核銷材料費，產出《支出憑證明細表》。', badge: '延緩・支出憑證明細表', extra: 'delay-card' },
        { href: '延緩核銷檢核表.html', name: '延緩核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序勾選、課前／課後即時檢核。', badge: '延緩・送件順序檢核＋雲端儲存', extra: 'delay-card' }
      ]},
      { key: 'multi', label: '多元核銷', cards: [
        { href: '多元經費預算表.html', name: '多元經費預算表', desc: '手動安排多元計畫各系列課程與講師費、材料費預算，支援雲端儲存、一鍵複製貼上 Word 及直接列印計畫書。', badge: '計畫書編列＋套表／直接列印', highlight: true },
        { href: '多元核銷記錄.html', name: '多元核銷記錄表單', desc: '登錄與管理多元計畫各項核銷明細、金額彙總與報表匯出。', badge: '多元核銷', highlight: true },
        { href: '多元核銷檢核表.html', name: '多元核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序與成果照片檢核。', badge: '多元・送件順序檢核＋雲端儲存', highlight: true }
      ]},
      { key: 'bogong', label: '伯公核銷', cards: [
        { href: '伯公核銷記錄.html', name: '伯公核銷記錄表單', desc: '登錄與管理伯公照護站各項核銷明細、金額彙總與報表匯出。', badge: '伯公核銷', highlight: true },
        { href: '伯公核銷檢核表.html', name: '伯公核銷檢核表', desc: '依期別保存事前影印預留、政府送件排列順序與成果照片檢核。', badge: '伯公・送件順序檢核＋雲端儲存', highlight: true }
      ]}
    ],
    quickGroups: [
      { key: 'care', label: '關懷核銷', tab: 'care' },
      { key: 'ltc', label: '長照與延緩核銷', tab: 'ltc_delay' },
      { key: 'other', label: '多元與伯公核銷', tabs: ['multi', 'bogong'] }
    ]
  }
};