const SUPABASE_URL = 'https://kqpfsdgazbttzaieyfio.supabase.co';
const SUPABASE_ANON_KEY ='sb_publishable_1n2gYJxchuOHcz0jIn_RWQ_42-DmtLp';
const STATION_PASSCODE = 'laozhuang2026';

// 自動同步記憶登入狀態，同一台電腦輸入一次即可通行所有頁面
if (localStorage.getItem('care_auth') === 'true') {
  sessionStorage.setItem('care_auth', 'true');
} else if (sessionStorage.getItem('care_auth') === 'true') {
  localStorage.setItem('care_auth', 'true');
}

// ===== 登入檢查：沒登入就轉到「登入.html」（登入頁與分享檢視頁除外） =====
(function () {
  var page = decodeURIComponent(location.pathname.split('/').pop() || '') || 'index.html';
  var PUBLIC_PAGES = ['登入.html', '分享檢視.html'];
  if (PUBLIC_PAGES.indexOf(page) !== -1) return;
  try {
    var ref = new URL(SUPABASE_URL).hostname.split('.')[0];
    var saved = JSON.parse(localStorage.getItem('sb-' + ref + '-auth-token') || 'null');
    if (saved && saved.refresh_token) return;
  } catch (e) {}
  location.replace('登入.html?next=' + encodeURIComponent(page + location.search + location.hash));
})();

// 手機精簡檢視：要在其他程式之前載入（見 phone-view.js）
if (document.readyState === 'loading') document.write('<script src="phone-view.js"><\/script>');
