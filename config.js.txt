// 全人關懷失智社區服務據點｜連線與登入設定（所有頁面共用，金鑰只在此檔修改）
// 使用方式：頁面先載入本檔與 supabase-js，再呼叫 requireLogin()
const SUPABASE_URL = 'https://suhgbmgiliivzbqzoitx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Ov_J6Kyd77FOIvE_yNTebg_ZFJXybcB';

let _sb = null;
function getClient() {
  if (!_sb) _sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return _sb;
}

// 登入閘門：已登入直接通過；未登入顯示登入框，成功後才繼續
async function requireLogin() {
  if (SUPABASE_URL.includes('請填入') || SUPABASE_ANON_KEY.includes('請填入')) {
    alert('請先在 config.js 填入 Supabase 的 Project URL 與 publishable key');
    return new Promise(() => {});
  }
  const c = getClient();
  const { data } = await c.auth.getSession();
  if (data.session) return data.session;
  return new Promise(resolve => {
    const inp = 'width:100%;padding:9px;margin-bottom:10px;border:1px solid #cbd5e1;border-radius:6px;font-size:1rem';
    const mask = document.createElement('div');
    mask.style.cssText = 'position:fixed;inset:0;background:#eef2f6;z-index:9999;display:flex;align-items:center;justify-content:center;font-family:"Microsoft JhengHei",sans-serif';
    mask.innerHTML = '<form style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:24px;width:min(340px,92vw)">'
      + '<h2 style="margin:0 0 14px;font-size:1.1rem;color:#2c5e4f">全人關懷失智社區服務據點</h2>'
      + '<input name="e" type="email" placeholder="登入帳號 (Email)" autocomplete="username" required style="' + inp + '">'
      + '<input name="p" type="password" placeholder="密碼" autocomplete="current-password" required style="' + inp + '">'
      + '<div style="color:#b3261e;font-size:.85rem;min-height:1.3em"></div>'
      + '<button style="width:100%;padding:10px;border:0;border-radius:6px;background:#2c5e4f;color:#fff;font-size:1rem;font-weight:bold;cursor:pointer">登入</button></form>';
    document.body.appendChild(mask);
    const form = mask.querySelector('form'), msg = mask.querySelector('div');
    form.onsubmit = async e => {
      e.preventDefault();
      msg.textContent = '登入中…';
      const r = await c.auth.signInWithPassword({ email: form.e.value.trim(), password: form.p.value });
      if (r.error) { msg.textContent = '帳號或密碼錯誤'; return; }
      mask.remove();
      resolve(r.data.session);
    };
  });
}

async function logout() {
  await getClient().auth.signOut();
  location.reload();
}
