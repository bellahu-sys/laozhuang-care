/* =========================================================================
 * regular-cases.js — 常來名單（共用）
 * 常來名單只有一份，存在 cases 的 is_regular 與 regular_tags；設定頁是「常來名單.html」。
 *   LZRegular.is(個案)                        → 是不是常來
 *   LZRegular.set(連線, 個案, true/false)     → 設為常來／取消，立刻存雲端（回傳錯誤文字，成功為空字串）
 *   LZRegular.setTag(連線, 個案, 標記, 開關)  → 名冊上的標記（常來健促、常來關懷）
 *   LZRegular.watch(取連線, 取名單, 重畫)     → 從別的分頁切回來時，自動更新常來標記
 * ========================================================================= */
(function () {
  'use strict';
  var ALL = ['常來健促', '常來生日', '常來關懷'];
  function tags(c) { return Array.isArray(c.regular_tags) ? c.regular_tags : []; }
  function is(c) { return c.is_regular === true || tags(c).length > 0; }
  // 舊資料可能只有「常來」沒有標記，點名表一向會列入
  function hasTag(c, t) { return tags(c).indexOf(t) >= 0 || (t === '常來健促' && c.is_regular === true && !tags(c).length); }

  async function save(client, c, next) {
    try {
      var r = await client.from('cases').update({ is_regular: next.length > 0, regular_tags: next }).eq('id', c.id).select('id');
      if (r.error) return r.error.message;
      if (!r.data || !r.data.length) return '雲端沒有更新到這位長輩，請重新登入後再試';
      c.is_regular = next.length > 0;
      c.regular_tags = next;
      return '';
    } catch (e) { return e.message || String(e); }
  }
  function set(client, c, on) { return save(client, c, on ? ALL.slice() : []); }
  function setTag(client, c, tag, on) {
    var cur = ALL.filter(function (t) { return t === tag ? on : hasTag(c, t); });
    if (!cur.length) cur = ['常來生日'];   // 只取消名冊標記，人還是常來
    return save(client, c, cur);
  }
  function watch(getClient, getCases, render) {
    document.addEventListener('visibilitychange', async function () {
      var client = getClient();
      if (document.visibilityState !== 'visible' || !client || !getCases().length) return;
      var r = await client.from('cases').select('id,is_regular,regular_tags');
      if (r.error || !r.data) return;
      var m = {};
      r.data.forEach(function (x) { m[x.id] = x; });
      getCases().forEach(function (c) { var x = m[c.id]; if (x) { c.is_regular = x.is_regular; c.regular_tags = x.regular_tags; } });
      render();
    });
  }
  window.LZRegular = { is: is, hasTag: hasTag, set: set, setTag: setTag, watch: watch };
})();
