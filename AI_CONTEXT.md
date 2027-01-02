# AI_CONTEXT.md：老庄據點雲端系統 多 AI 協作速查卡

苗栗縣卓蘭鎮老庄社區照顧關懷據點的雲端系統：一頁一個 `.html`，資料存在 Supabase，部署在 GitHub Pages，也可裝成手機 App（PWA）。

## 1. 不可違反的鐵則

1. **舊資料完全相容**：不可改名或刪除既有的 Supabase 資料表與欄位、`daily_work_checklists` 的 `scope_type`／`scope_key` 值、瀏覽器 localStorage 的儲存名稱。要加欄位只能「新增」，並讓程式在欄位不存在時也不會壞。
2. **純前端、零編譯、同層部署**：所有 `.html`、`.js` 放在根目錄同一層，不引入需要 npm／打包工具的套件；外部程式庫只用 CDN（jsdelivr、cdnjs、unpkg）。
3. **頁面清單只改 `pages.js`**：首頁卡片、導覽列下拉選單、快速切換列都從 `pages.js`（`window.LZ_REGISTRY`）產生。新增、刪除或改名頁面時改 `pages.js`，不必改 `nav.js`。頁面名稱一律等於檔名（不含 `.html`），不另取別名。新增共用 `.js` 時，同時補進 `pages.js` 的 `scripts` 清單。
4. **改 `reminders.js` 要更新版本號**：`nav.js` 裡的 `REMIND_SRC = 'reminders.js?v=…'` 要改新（目前 `20270102a`），否則手機與瀏覽器會沿用舊版。改了 `sw.js` 快取清單（`CORE`）內的核心檔，要把 `sw.js` 的 `VERSION` 改一個數字，手機 App 才會清掉舊快取。
5. **金鑰只放 `config.js`**：Supabase 網址與 publishable key 只在 `config.js`。絕對不可把 service_role key 或任何私密金鑰寫進任何檔案（這是公開儲存庫）。
5-1. **每張資料表都要開保護**：新增資料表時，頁面附的建表 SQL 一律寫 `ENABLE ROW LEVEL SECURITY` 加 `lz_admin_all` 規則（`TO authenticated USING (is_app_admin())`），**絕對不可寫 `DISABLE ROW LEVEL SECURITY` 或 `GRANT … TO anon`**，否則沒登入的人也能讀寫。
6. **個資不進儲存庫**：這是公開儲存庫，不可 commit 真實的長輩、講師、志工資料、匯出的 Excel 或備份檔。範例資料一律用假名。也不可寫成程式裡的內建名單、預設值或備用資料；完整規則見 `AGENTS.md` 最上方。
7. **語法防呆**：JS 字串內換行一律用 `\n`。改完做 JS 語法檢查（見第 6 節）。
8. **不編造資料**：核銷規定、經費金額、計畫條文、政府表單格式不可憑空捏造；不確定就問使用者。
9. **多 AI 輪流協作（Claude／Antigravity 等）**：同一時間只讓一個 AI 改。開工前先 `git pull`；改動放在新分支，完成後開 Pull Request 由使用者合併。**禁止 force push**，禁止用舊版整份覆蓋檔案。收工前一定要 commit＋push，並在 `老庄據點系統_共用改版指南.md` 補一列紀錄。

## 2. 共用檔案（改功能前先看這裡找對檔）

| 檔案 | 用途 |
|---|---|
| `config.js` | Supabase 連線、通行密碼、登入檢查（沒登入轉到 `登入.html`） |
| `cloud-store.js` | 把原本只存在瀏覽器的設定同步到雲端（`daily_work_checklists`，`scope_type = 'local_sync'`）；要加同步項目改它的清單 |
| `phone-view.js`、`手機顯示設定.html` | 手機精簡檢視：`config.js` 在每頁最前面載入，只在手機作用。只列出勾選的頁面、擋下對雲端的寫入、收起新增與刪除按鈕。設定存 `daily_work_checklists`（`scope_type = 'phone_view'`）。老庄、全人共用同一份，改一邊要同步另一邊。新增「按完成」類的提醒時，要把 scope_type 補進檔內的 `DONE`，否則手機按不了 |
| `private-data.js` | 真實姓名與金額的預設資料只存雲端，頁面用 `LZPrivate.get('代號')` 讀取（要放在 `cloud-store.js` 後面）；不可把內容寫回程式檔 |
| `pages.js` | 全站頁面清單、區塊顏色、快速切換分組、共用程式清單（`scripts`） |
| `nav.js` | 共用置頂導覽列與快速切換列；自動載入 reminders／text-mode／pwa／backup |
| `reminders.js` | 提醒中心、必辦事項、備忘（新增提醒種類時，`提醒管理.html` 的總表也要補一列） |
| `print.js` | 各頁「套印」引擎（範本存 `print_templates`） |
| `office-calendar.js` | 政府辦公日曆、國定假日判斷 |
| `food-planner.js` | 食材收據要開多少（關懷、長照一起算）與 Gemini 指令；食材費收據管理用完整版，關懷／長照核銷食材費各顯示一行 |
| `care-calc.js` | 關懷核銷計算：核定補助、實支自動帶入、待補判斷；關懷每季核銷統計與年度執行概況考核表共用，改算法只改這裡 |
| `compare-window.js` | 對照視窗（子母畫面）：nav.js 自動載入；頁面可呼叫 `LZ_COMPARE.open('檔名.html')`，並接 `lz-compare-changed` 事件重新讀取。改完要更新 `nav.js` 裡的版本號 |
| `word-table.js` | 可輸入表格的 Word 樣式：表格 class 加 `word-table`。使用者不喜歡一格一個輸入框，新做的輸入表格一律用這個 |
| `temp-hours-auto.js` | 臨時人員當月天數每天自動更新到今天（nav.js 自動載入） |
| `backup.js` | 交接打包、Excel 備份、雲端快照 |
| `pwa.js`、`sw.js`、`manifest.json`、`memo-sw.js` | 手機 App 安裝、快取、通知列快速記錄 |
| `home-render.js`、`menu-data.js` | 舊版首頁選單資料（`menu-data.js` 只剩 `home-render.js` 在用；新頁面一律用 `pages.js`） |

`pages.js` 的 `scripts` 區有每支 `.js` 的詳細說明與「要改什麼功能時要一起看」，以它為準。

## 3. 首頁區塊（來自 `pages.js` 的 `sections`）

一、人事資料　二、行政類與每日記錄　三、課程安排　四、報表套印　五、核銷管理（關懷／多元／伯公）　六、系統設定

## 4. 主要 Supabase 資料表（依使用次數）

`course_schedules`、`cases`、`instructors`、`case_service_status`、`daily_work_checklists`、`delay_reimburse_checklists`、`instructor_reimburse_claims`、`supply_requests`、`volunteers`、`repair_tickets`、`program_reimburse_checklists`、`phone_checkins`、`daily_menus` 等。找某頁用哪張表：在該頁搜尋 `from('`。

## 5. 已知的雜項檔（先不要動，要清理先問使用者）

- `TRIZ創意設計資料庫.html`：TRIZ 資料庫的舊副本，正式版在另一個儲存庫 `triz-idea-lab`，不要在這裡改它。
- `個案資料表..html`（兩個點）：與 `個案資料表.html` 重複的舊檔，沒有頁面連到它。
- `config.js.txt`：裡面是「全人關懷失智據點」的連線設定，不是本系統用的，不要拿來覆蓋 `config.js`。

## 6. 收工前檢查

1. JS 語法檢查：`.js` 檔用 `node --check 檔名.js`；`.html` 把 `<script>` 區塊抽出來檢查（不含 `src=` 的那些）。
2. 改過的 `.html` 確認 UTF-8、CRLF 換行、檔名沒變。
3. 有新增／改名頁面 → `pages.js` 已更新。有改 `reminders.js` → `nav.js` 的 `REMIND_SRC` 版本號已更新；有改核心檔 → `sw.js` 的 `VERSION` 已更新。
4. commit、push 到新分支、開 Pull Request，並在 `老庄據點系統_共用改版指南.md` 補一列。

> 網頁上的「AI交接紀錄.html」會直接讀取 GitHub 上的 `AGENTS.md`、`AI_CONTEXT.md` 與共用改版指南來顯示；改版紀錄表的欄位名稱請維持不變，新紀錄一律加在表格最後一列。
