/*
 * 老庄社區照顧關懷據點 雲端系統：共用無跑版「Ragic 式分頁套印」核心引擎 (print.js)
 *
 * 支援三種套印場景：
 *   1. 資料分頁套印（LZ_PRINT.page）：例如個案資料、講師、志工、聯絡電話等
 *      - 支援「單筆表單套印」（勾選多筆可合併成 1 份一人一頁 Word，或個別打包 .zip）
 *      - 支援「多筆明細表套印」（將目前名單填入 Word／Excel 表格列，自動往下延展）
 *      - 同一分頁可儲存多份範本，並指定其中一份為「預設套印範本」
 *   2. 報表表格套印（data-print="..." 或 LZ_PRINT.table）：例如核銷統計、憑證明細、課程活動表
 *      - 表格上方自動出現「📄 套印」按鈕，支援多份範本與設為預設
 *   3. 自訂 Word 標籤範本套印（LZ_PRINT.fillDocxLabels）：供「標籤套印」頁使用
 *      - 完整保留原始 Word 檔的紙張、邊界、字型、框線與排版，不跑版、隨時可修改重傳
 *
 * 關鍵防跑版機制：
 *   - Word 段落：採字元位移精準原位替換，保留原段落每個區段的字型、字級、粗體與顏色
 *   - Word 表格：優先採用空白內容格自身字型，絕不把標題格的粗體／底色蓋到填入的文字上
 *   - Word 多筆合併：自動以零高度分頁符串接一人一頁，並重編圖形物件 ID 避免 Word 報錯
 *   - Excel 儲存格：寫入資料時保留原儲存格樣式（框線、字型、對齊、金額格式），展開列時自動更新列印範圍與清除舊計算鏈
 */
(function () {
  'use strict';
  if (window.LZ_PRINT && window.LZ_PRINT.__v2) return;

  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const S_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const XML_NS = 'http://www.w3.org/XML/1998/namespace';
  const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  const TPL_TABLE = 'print_templates';
  const CAT_PAGE = 'page_table';       // 沿用原本分類代號，舊範本無縫相容
  const CAT_LABEL = 'label_docx';      // 標籤套印專用 Word 範本
  const LOCAL_PREFIX = 'laozhuang_print_v2_';
  const LEGACY_LOCAL_PREFIX = 'laozhuang_print_pt_';
  const MARK_ROW = '{{r.';
  const TOKEN_RE = /\{\{([^{}]+)\}\}/g;

  const SYS_FIELDS = [
    { col: 'sys.today_roc_cn', label: '今天日期（民國年月日）', aliases: ['日期', '製表日期', '填表日期', '列印日期', '今天日期'] },
    { col: 'sys.today_roc_slash', label: '今天日期（民國斜線）', aliases: [] },
    { col: 'sys.today_ad', label: '今天日期（西元）', aliases: [] },
    { col: 'sys.roc_year', label: '今年（民國年）', aliases: ['年度', '民國年'] },
    { col: 'sys.month', label: '本月', aliases: ['月份'] },
    { col: 'sys.day', label: '今天幾號', aliases: [] }
  ];

  const FORMATS = [
    { v: 'raw', label: '原樣' },
    { v: 'roc_cn', label: '民國 115年1月5日' },
    { v: 'roc_slash', label: '民國 115/01/05' },
    { v: 'roc_year', label: '只取民國年' },
    { v: 'thousands', label: '千分位數字' }
  ];

  const KIND_LABEL = {
    right: '填在右側空白格',
    below: '填在下方空白格',
    append: '接在文字後面',
    blank: '取代底線'
  };

  /* ======================= 一、共用小工具 ======================= */
  function parseXml(str) { return new DOMParser().parseFromString(str, 'application/xml'); }
  function serializeXml(doc) {
    const s = new XMLSerializer().serializeToString(doc);
    return /^\s*<\?xml/.test(s) ? s : XML_DECL + s;
  }
  function kids(el, name) {
    return Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.localName === name);
  }
  function norm(s) {
    return String(s == null ? '' : s).replace(/[：:\s　（）()・·、，,.\-_/]/g, '').toLowerCase();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function detectType(name) {
    return /\.xlsx$/i.test(name) ? 'xlsx' : /\.docx$/i.test(name) ? 'docx' : '';
  }
  function mimeOf(type) {
    return type === 'xlsx'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  function safeName(s) {
    return String(s || '').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 60) || '檔案';
  }
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function downloadBlob(data, name, mime) {
    const blob = new Blob([data], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1800);
  }
  function fmtDateParts(v) {
    const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(String(v || '').trim());
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }
  function formatValue(v, fmt) {
    if (v === null || v === undefined) return '';
    let s = Array.isArray(v) ? v.join('、') : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    if (fmt === 'roc_slash' || fmt === 'roc_cn' || fmt === 'roc_year') {
      const d = fmtDateParts(s);
      if (!d) return s;
      if (fmt === 'roc_year') return String(d.y - 1911);
      if (fmt === 'roc_slash') return `${d.y - 1911}/${String(d.m).padStart(2, '0')}/${String(d.d).padStart(2, '0')}`;
      return `${d.y - 1911}年${d.m}月${d.d}日`;
    }
    if (fmt === 'thousands') {
      const n = Number(s.replace(/[,，\s]/g, ''));
      return (s.trim() !== '' && Number.isFinite(n)) ? n.toLocaleString('en-US') : s;
    }
    return s;
  }
  function sysValue(col) {
    const n = new Date();
    const y = n.getFullYear(), m = n.getMonth() + 1, d = n.getDate();
    const p2 = x => String(x).padStart(2, '0');
    return ({
      today_roc_cn: `${y - 1911}年${m}月${d}日`,
      today_roc_slash: `${y - 1911}/${p2(m)}/${p2(d)}`,
      roc_year: String(y - 1911),
      month: String(m),
      day: String(d),
      today_ad: `${y}-${p2(m)}-${p2(d)}`
    })[col] ?? '';
  }
  function num(v) {
    const s = String(v == null ? '' : v).replace(/[,，\s元$]/g, '');
    const n = Number(s);
    return Number.isFinite(n) && s !== '' ? n : null;
  }
  function ensureJSZip() {
    if (window.JSZip) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
      s.onload = res;
      s.onerror = () => rej(new Error('無法載入檔案處理元件，請檢查網路連線'));
      document.head.appendChild(s);
    });
  }

  /* ======================= 二、無跑版 Word (.docx) 引擎 ======================= */
  function wText(el) {
    return Array.from(el.getElementsByTagNameNS(W_NS, 't')).map(t => t.textContent).join('');
  }
  function wInFallback(node) {
    let n = node.parentNode;
    while (n && n.nodeType === 1) {
      if (n.localName === 'Fallback') return true;
      n = n.parentNode;
    }
    return false;
  }
  function wInsideTc(p) {
    let n = p.parentNode;
    while (n && n.nodeType === 1) {
      if (n.localName === 'tc') return n;
      if (n.localName === 'txbxContent') return null; // 文字方塊內不視為外層表格格
      n = n.parentNode;
    }
    return null;
  }
  function wFirstRPr(p) {
    if (!p) return null;
    const runs = Array.from(p.childNodes).filter(n => n.nodeType === 1 && n.localName === 'r');
    for (const r of runs) {
      const rp = kids(r, 'rPr')[0];
      if (rp) return rp;
    }
    const pPr = kids(p, 'pPr')[0];
    return pPr ? (kids(pPr, 'rPr')[0] || null) : null;
  }
  function wCleanContentRPr(rPr) {
    if (!rPr) return null;
    const copy = rPr.cloneNode(true);
    // 從標題格借字型時，移除粗體、底紋與反白字色，避免填入內容變粗或看不到
    Array.from(copy.childNodes).forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.localName === 'b' || n.localName === 'bCs' || n.localName === 'shd' || n.localName === 'highlight') {
        copy.removeChild(n);
      } else if (n.localName === 'color') {
        const val = (n.getAttribute('w:val') || n.getAttributeNS(W_NS, 'val') || '').toUpperCase();
        if (val === 'FFFFFF' || val === 'FFF') copy.removeChild(n);
      }
    });
    return copy.childNodes.length ? copy : null;
  }
  function wCellContentRPr(targetTc, labelTc) {
    const targetP = kids(targetTc, 'p')[0];
    const ownRPr = wFirstRPr(targetP);
    if (ownRPr) return ownRPr.cloneNode(true);
    if (labelTc) {
      const labelRPr = wFirstRPr(kids(labelTc, 'p')[0]);
      if (labelRPr) return wCleanContentRPr(labelRPr);
    }
    return null;
  }
  function wCellFirstP(tc) {
    let p = kids(tc, 'p')[0];
    if (!p) {
      p = tc.ownerDocument.createElementNS(W_NS, 'w:p');
      tc.appendChild(p);
    }
    return p;
  }
  function wMkRun(doc, text, rPr) {
    const r = doc.createElementNS(W_NS, 'w:r');
    if (rPr) r.appendChild(rPr.cloneNode(true));
    const parts = String(text).split('\n');
    parts.forEach((part, idx) => {
      if (idx > 0) r.appendChild(doc.createElementNS(W_NS, 'w:br'));
      const t = doc.createElementNS(W_NS, 'w:t');
      t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      t.textContent = part;
      r.appendChild(t);
    });
    return r;
  }
  function wSetTWithNewlines(tEl, value) {
    const str = String(value == null ? '' : value);
    if (!str.includes('\n')) {
      tEl.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      tEl.textContent = str;
      return;
    }
    const r = tEl.parentNode;
    const doc = tEl.ownerDocument;
    const parts = str.split('\n');
    tEl.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    tEl.textContent = parts[0];
    let after = tEl.nextSibling;
    for (let i = 1; i < parts.length; i++) {
      const br = doc.createElementNS(W_NS, 'w:br');
      const nt = doc.createElementNS(W_NS, 'w:t');
      nt.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      nt.textContent = parts[i];
      r.insertBefore(br, after);
      r.insertBefore(nt, after);
    }
  }
  // 核心防跑版：只在變數／底線所在的 <w:t> 原位替換，段落內其餘文字與樣式 100% 不動
  function wReplaceParagraphMatches(p, regex, replacer) {
    const tNodes = Array.from(p.getElementsByTagNameNS(W_NS, 't'));
    if (!tNodes.length) return false;
    let full = '';
    const spans = [];
    tNodes.forEach(t => {
      const txt = t.textContent || '';
      spans.push({ node: t, start: full.length, end: full.length + txt.length, text: txt });
      full += txt;
    });
    const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
    const matches = [];
    let m;
    while ((m = re.exec(full))) {
      matches.push({ start: m.index, end: m.index + m[0].length, match: m });
      if (m[0].length === 0) re.lastIndex++;
    }
    if (!matches.length) return false;

    // 從後往前替換，不影響前面的位移
    for (let mi = matches.length - 1; mi >= 0; mi--) {
      const { start, end, match } = matches[mi];
      const replacement = String(replacer(match, mi));
      // 找出與 [start, end) 重疊的所有 <w:t>
      const hit = spans.filter(sp => sp.end > start && sp.start < end);
      if (!hit.length) continue;
      if (hit.length === 1) {
        const sp = hit[0];
        const relStart = start - sp.start;
        const relEnd = end - sp.start;
        const nextText = sp.text.slice(0, relStart) + replacement + sp.text.slice(relEnd);
        sp.text = nextText;
        wSetTWithNewlines(sp.node, nextText);
      } else {
        const first = hit[0];
        const last = hit[hit.length - 1];
        const prefix = first.text.slice(0, start - first.start);
        const suffix = last.text.slice(end - last.start);
        first.text = prefix + replacement;
        wSetTWithNewlines(first.node, first.text);
        for (let k = 1; k < hit.length - 1; k++) {
          hit[k].text = '';
          hit[k].node.textContent = '';
        }
        last.text = suffix;
        last.node.textContent = suffix;
      }
    }
    return true;
  }
  function wSetCellTextPreserveStyle(tc, text, fallbackRPr) {
    const p = wCellFirstP(tc);
    const rPr = wFirstRPr(p) || fallbackRPr;
    // 移除多餘段落（只保留第一段維持格式）
    kids(tc, 'p').slice(1).forEach(extraP => tc.removeChild(extraP));
    const runs = Array.from(p.childNodes).filter(n => n.nodeType === 1 && n.localName === 'r');
    runs.forEach(r => p.removeChild(r));
    if (text !== '') p.appendChild(wMkRun(tc.ownerDocument, text, rPr));
  }

  function wTokenContext(p, tc, txt, idx) {
    if (tc) {
      let prev = tc.previousSibling;
      while (prev && prev.nodeType !== 1) prev = prev.previousSibling;
      const t = prev ? wText(prev).trim() : '';
      if (t && !t.includes('{{')) return t;
    }
    const before = txt.slice(0, idx).replace(/[：:\s]+$/, '').trim();
    return before || '';
  }
  function looksLikeLabel(t) {
    if (!t || t.length > 40) return false;
    if (/^[\d\s.,\-/:：()（）]+$/.test(t)) return false;
    return true;
  }

  function docxGrid(tbl) {
    const g = [];
    kids(tbl, 'tr').forEach(tr => {
      const arr = [];
      let c = 0;
      kids(tr, 'tc').forEach((tc, ci) => {
        const pr = kids(tc, 'tcPr')[0];
        const gs = pr && kids(pr, 'gridSpan')[0];
        const span = gs ? (parseInt(gs.getAttribute('w:val') || gs.getAttributeNS(W_NS, 'val'), 10) || 1) : 1;
        const vm = pr && kids(pr, 'vMerge')[0];
        const cont = !!vm && (vm.getAttribute('w:val') || vm.getAttributeNS(W_NS, 'val')) !== 'restart';
        for (let i = 0; i < span; i++) {
          arr[c + i] = { tc, ci, start: i === 0, cont, text: cont ? null : wText(tc).trim() };
        }
        c += span;
      });
      g.push(arr);
    });
    g.forEach((arr, ri) => arr.forEach((cell, c) => {
      if (cell && cell.cont && ri > 0 && g[ri - 1][c]) cell.text = g[ri - 1][c].text;
      if (cell && cell.text == null) cell.text = '';
    }));
    return g;
  }

  function analyzeDocxDoc(doc, partPath) {
    const items = [];
    let seq = 0;
    const paras = Array.from(doc.getElementsByTagNameNS(W_NS, 'p'));
    paras.forEach((p, pi) => {
      if (wInFallback(p)) return; // 避免同一個文字方塊重複出現兩次
      const txt = wText(p);
      const tc = wInsideTc(p);
      let m, occ = 0;
      const re = new RegExp(TOKEN_RE.source, 'g');
      while ((m = re.exec(txt))) {
        items.push({
          id: `${partPath}_i${seq++}`, type: 'token', part: partPath, pIdx: pi, occ: occ++,
          token: m[1].trim(), label: wTokenContext(p, tc, txt, m.index) || m[1].trim(), loc: '已有變數'
        });
      }
      if (!/\{\{/.test(txt)) {
        const bi = txt.search(/[_＿]{2,}/);
        if (bi > 0) {
          const label = txt.slice(0, bi).replace(/[：:\s]+$/, '').trim();
          if (looksLikeLabel(label)) {
            items.push({
              id: `${partPath}_i${seq++}`, type: 'slot', kind: 'blank', kinds: ['blank', 'append'],
              part: partPath, pIdx: pi, label, loc: '文字後面的底線'
            });
          }
        } else if (!tc && /[：:]\s*$/.test(txt) && looksLikeLabel(txt.trim().replace(/[：:]\s*$/, ''))) {
          items.push({
            id: `${partPath}_i${seq++}`, type: 'slot', kind: 'append', kinds: ['append'],
            part: partPath, pIdx: pi, label: txt.trim(), loc: '段落'
          });
        }
      }
    });
    const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
    tbls.forEach((tbl, ti) => {
      if (wInFallback(tbl)) return;
      const rows = kids(tbl, 'tr');
      rows.forEach((tr, ri) => {
        const cells = kids(tr, 'tc');
        cells.forEach((tc, ci) => {
          const txt = wText(tc).trim();
          if (!txt || /\{\{/.test(txt) || !looksLikeLabel(txt)) return;
          if (/[_＿]{2,}/.test(txt)) return;
          const kinds = [];
          const next = cells[ci + 1];
          if (next && wText(next).trim() === '') kinds.push('right');
          const nextRow = rows[ri + 1];
          const below = nextRow ? kids(nextRow, 'tc')[ci] : null;
          if (below && wText(below).trim() === '') kinds.push('below');
          if (/[：:]\s*$/.test(txt)) kinds.push('append');
          if (!kinds.length) return;
          items.push({
            id: `${partPath}_i${seq++}`, type: 'slot', kind: kinds[0], kinds,
            part: partPath, tIdx: ti, rIdx: ri, cIdx: ci, label: txt, loc: `表格${ti + 1}・第${ri + 1}列`
          });
        });
      });
    });
    return items;
  }

  function makeToken(field, fmt, prefix) {
    return `{{${prefix || ''}${field}${fmt && fmt !== 'raw' ? '|' + fmt : ''}}}`;
  }

  function applyDocxDoc(doc, items) {
    const paras = Array.from(doc.getElementsByTagNameNS(W_NS, 'p'));
    const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
    const tokenItems = items.filter(i => i.type === 'token').sort((a, b) => a.pIdx - b.pIdx || b.occ - a.occ);

    items.filter(i => i.type === 'slot' && i.field).forEach(it => {
      const tok = makeToken(it.field, it.fmt);
      if (it.kind === 'blank') {
        const p = paras[it.pIdx];
        if (p) {
          let replaced = false;
          wReplaceParagraphMatches(p, /[_＿]{2,}/g, (m) => {
            if (!replaced) { replaced = true; return tok; }
            return m[0];
          });
        }
      } else if (it.pIdx !== undefined && it.tIdx === undefined) {
        const p = paras[it.pIdx];
        if (p) p.appendChild(wMkRun(doc, tok, wCleanContentRPr(wFirstRPr(p))));
      } else {
        const tbl = tbls[it.tIdx];
        if (!tbl) return;
        const rows = kids(tbl, 'tr');
        const cells = rows[it.rIdx] ? kids(rows[it.rIdx], 'tc') : [];
        const labelTc = cells[it.cIdx];
        if (!labelTc) return;
        if (it.kind === 'right' && cells[it.cIdx + 1]) {
          const targetTc = cells[it.cIdx + 1];
          wCellFirstP(targetTc).appendChild(wMkRun(doc, tok, wCellContentRPr(targetTc, labelTc)));
        } else if (it.kind === 'below' && rows[it.rIdx + 1] && kids(rows[it.rIdx + 1], 'tc')[it.cIdx]) {
          const targetTc = kids(rows[it.rIdx + 1], 'tc')[it.cIdx];
          wCellFirstP(targetTc).appendChild(wMkRun(doc, tok, wCellContentRPr(targetTc, labelTc)));
        } else {
          const ps = kids(labelTc, 'p');
          const lp = ps[ps.length - 1] || wCellFirstP(labelTc);
          lp.appendChild(wMkRun(doc, tok, wCleanContentRPr(wFirstRPr(lp))));
        }
      }
    });

    tokenItems.forEach(it => {
      const p = paras[it.pIdx];
      if (!p) return;
      const newTok = it.field ? makeToken(it.field, it.fmt) : '';
      let n = -1;
      wReplaceParagraphMatches(p, TOKEN_RE, (m) => {
        n++;
        return n === it.occ ? newTok : m[0];
      });
    });
  }

  // 重新編排合併多頁後的圖形／文字方塊 ID，防止 Word 開啟時出現警告
  function wDedupeDrawingIds(doc) {
    let nextId = 100;
    const all = Array.from(doc.getElementsByTagName('*'));
    all.forEach(el => {
      if (el.localName === 'docPr' || el.localName === 'cNvPr') {
        if (el.hasAttribute('id')) {
          el.setAttribute('id', String(nextId++));
        }
      }
    });
  }

  /* ======================= 三、無跑版 Excel (.xlsx) 引擎 ======================= */
  function colNum(letters) {
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n;
  }
  function colLetter(n) {
    let s = '';
    while (n > 0) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }
  function parseRef(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(String(ref || ''));
    return m ? { c: colNum(m[1]), r: parseInt(m[2], 10) } : null;
  }
  async function xlsxModel(zip) {
    const wb = parseXml(await zip.file('xl/workbook.xml').async('string'));
    const relXml = zip.file('xl/_rels/workbook.xml.rels');
    const relMap = {};
    if (relXml) {
      Array.from(parseXml(await relXml.async('string')).getElementsByTagName('Relationship')).forEach(r => {
        let t = r.getAttribute('Target') || '';
        t = t.replace(/^\//, '').replace(/^xl\//, '');
        relMap[r.getAttribute('Id')] = 'xl/' + t;
      });
    }
    const sheets = Array.from(wb.getElementsByTagName('sheet')).map(s => ({
      name: s.getAttribute('name'),
      path: relMap[s.getAttribute('r:id')]
    })).filter(s => s.path && zip.file(s.path));
    const ss = [];
    const ssFile = zip.file('xl/sharedStrings.xml');
    if (ssFile) {
      Array.from(parseXml(await ssFile.async('string')).getElementsByTagNameNS(S_NS, 'si')).forEach(si => {
        ss.push(Array.from(si.getElementsByTagNameNS(S_NS, 't')).map(t => t.textContent).join(''));
      });
    }
    return { wb, sheets, ss };
  }
  function xCellText(c, ss) {
    const t = c.getAttribute('t');
    const v = kids(c, 'v')[0];
    if (t === 's') return v ? (ss[parseInt(v.textContent, 10)] || '') : '';
    if (t === 'inlineStr') return Array.from(c.getElementsByTagNameNS(S_NS, 't')).map(x => x.textContent).join('');
    return v ? v.textContent : '';
  }
  function xHasContent(c, ss) { return !!c && (xCellText(c, ss) !== '' || kids(c, 'f').length > 0); }
  function xGrid(doc) {
    const map = new Map();
    const sd = doc.getElementsByTagNameNS(S_NS, 'sheetData')[0];
    if (sd) {
      kids(sd, 'row').forEach(row => {
        kids(row, 'c').forEach(c => {
          const p = parseRef(c.getAttribute('r'));
          if (p) map.set(`${p.r},${p.c}`, c);
        });
      });
    }
    return map;
  }
  function xMerges(doc) {
    return Array.from(doc.getElementsByTagNameNS(S_NS, 'mergeCell')).map(m => {
      const [a, b] = (m.getAttribute('ref') || '').split(':');
      const p1 = parseRef(a), p2 = parseRef(b || a);
      return p1 && p2 ? { r1: p1.r, c1: p1.c, r2: p2.r, c2: p2.c } : null;
    }).filter(Boolean);
  }
  // 確保儲存格存在並 100% 保留原有樣式 s（若原本為空未建節點，盡力從鄰格或合併格繼承框線與對齊）
  function xEnsureCell(doc, ref) {
    const p = parseRef(ref);
    const sd = doc.getElementsByTagNameNS(S_NS, 'sheetData')[0];
    let row = kids(sd, 'row').find(r => parseInt(r.getAttribute('r'), 10) === p.r);
    if (!row) {
      row = doc.createElementNS(S_NS, 'row');
      row.setAttribute('r', String(p.r));
      const after = kids(sd, 'row').find(r => parseInt(r.getAttribute('r'), 10) > p.r);
      if (after) sd.insertBefore(row, after); else sd.appendChild(row);
    }
    let cell = kids(row, 'c').find(c => c.getAttribute('r') === ref);
    if (!cell) {
      cell = doc.createElementNS(S_NS, 'c');
      cell.setAttribute('r', ref);
      // 嘗試繼承同列相鄰或上一列同欄的樣式（保留框線／字型）
      const grid = xGrid(doc);
      const inherit = grid.get(`${p.r - 1},${p.c}`) || grid.get(`${p.r},${p.c - 1}`);
      if (inherit && inherit.hasAttribute('s')) {
        cell.setAttribute('s', inherit.getAttribute('s'));
      }
      const after = kids(row, 'c').find(c => { const q = parseRef(c.getAttribute('r')); return q && q.c > p.c; });
      if (after) row.insertBefore(cell, after); else row.appendChild(cell);
    }
    return cell;
  }
  function xSetCell(doc, ref, text) {
    const cell = xEnsureCell(doc, ref);
    // 絕對不動 cell 的 s（樣式）屬性！
    while (cell.firstChild) cell.removeChild(cell.firstChild);
    cell.setAttribute('t', 'inlineStr');
    const is = doc.createElementNS(S_NS, 'is');
    const t = doc.createElementNS(S_NS, 't');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.textContent = String(text == null ? '' : text);
    is.appendChild(t);
    cell.appendChild(is);
  }
  function xUpdateDimension(doc) {
    const sd = doc.getElementsByTagNameNS(S_NS, 'sheetData')[0];
    if (!sd) return;
    let minR = Infinity, minC = Infinity, maxR = 0, maxC = 0;
    kids(sd, 'row').forEach(r => {
      kids(r, 'c').forEach(c => {
        const p = parseRef(c.getAttribute('r'));
        if (!p) return;
        if (p.r < minR) minR = p.r;
        if (p.c < minC) minC = p.c;
        if (p.r > maxR) maxR = p.r;
        if (p.c > maxC) maxC = p.c;
      });
    });
    const dim = doc.getElementsByTagNameNS(S_NS, 'dimension')[0];
    if (dim && maxR > 0 && maxC > 0) {
      dim.setAttribute('ref', `${colLetter(minC)}${minR}:${colLetter(maxC)}${maxR}`);
    }
  }
  async function xCleanupCalcChain(zip) {
    if (!zip.file('xl/calcChain.xml')) return;
    zip.remove('xl/calcChain.xml');
    const ctFile = zip.file('[Content_Types].xml');
    if (ctFile) {
      const ctDoc = parseXml(await ctFile.async('string'));
      Array.from(ctDoc.getElementsByTagName('Override')).forEach(el => {
        if (/calcChain\.xml/i.test(el.getAttribute('PartName') || '')) el.parentNode.removeChild(el);
      });
      zip.file('[Content_Types].xml', serializeXml(ctDoc));
    }
    const relFile = zip.file('xl/_rels/workbook.xml.rels');
    if (relFile) {
      const relDoc = parseXml(await relFile.async('string'));
      Array.from(relDoc.getElementsByTagName('Relationship')).forEach(el => {
        if (/calcChain\.xml/i.test(el.getAttribute('Target') || '')) el.parentNode.removeChild(el);
      });
      zip.file('xl/_rels/workbook.xml.rels', serializeXml(relDoc));
    }
  }
  function xShiftPrintAreas(wbDoc, sheetName, expandedRow, delta) {
    if (!delta || !wbDoc) return;
    Array.from(wbDoc.getElementsByTagName('definedName')).forEach(dn => {
      if (dn.getAttribute('name') !== '_xlnm.Print_Area') return;
      const txt = dn.textContent || '';
      if (!txt.includes(sheetName)) return;
      dn.textContent = txt.replace(/(\$?[A-Z]{1,3}\$?)(\d+):(\$?[A-Z]{1,3}\$?)(\d+)/g, (m, c1, r1, c2, r2) => {
        const nr1 = +r1 > expandedRow ? +r1 + delta : +r1;
        const nr2 = +r2 >= expandedRow ? +r2 + delta : +r2;
        return `${c1}${nr1}:${c2}${nr2}`;
      });
    });
  }

  function analyzeXlsxSheet(doc, ss, sheetIdx, sheetName) {
    const items = [];
    let seq = 0;
    const grid = xGrid(doc);
    const merges = xMerges(doc);
    const cells = Array.from(grid.values()).sort((a, b) => {
      const p = parseRef(a.getAttribute('r')), q = parseRef(b.getAttribute('r'));
      return p.r - q.r || p.c - q.c;
    });
    cells.forEach(c => {
      const ref = c.getAttribute('r');
      const p = parseRef(ref);
      const txt = xCellText(c, ss);
      if (!txt) return;
      if (c.getAttribute('t') && c.getAttribute('t') !== 's' && c.getAttribute('t') !== 'inlineStr' && c.getAttribute('t') !== 'str') return;
      const loc = `${sheetName}!${ref}`;
      let m, occ = 0, hadToken = false;
      const re = new RegExp(TOKEN_RE.source, 'g');
      while ((m = re.exec(txt))) {
        hadToken = true;
        let label = '';
        const left = grid.get(`${p.r},${p.c - 1}`);
        if (left) label = xCellText(left, ss).trim();
        items.push({
          id: `s${sheetIdx}_${seq++}`, type: 'token', sheet: sheetIdx, ref, occ: occ++,
          token: m[1].trim(), label: label || m[1].trim(), loc: `${loc}｜已有變數`
        });
      }
      if (hadToken || !looksLikeLabel(txt.trim())) return;
      const mg = merges.find(x => x.r1 === p.r && x.c1 === p.c);
      const endC = mg ? mg.c2 : p.c, endR = mg ? mg.r2 : p.r;
      const kinds = [];
      const rightRef = `${colLetter(endC + 1)}${p.r}`;
      const belowRef = `${colLetter(p.c)}${endR + 1}`;
      if (!xHasContent(grid.get(`${p.r},${endC + 1}`), ss)) kinds.push('right');
      if (!xHasContent(grid.get(`${endR + 1},${p.c}`), ss)) kinds.push('below');
      if (/[：:]\s*$/.test(txt)) kinds.push('append');
      if (!kinds.length) return;
      items.push({
        id: `s${sheetIdx}_${seq++}`, type: 'slot', kind: kinds[0], kinds,
        sheet: sheetIdx, ref, rightRef, belowRef, label: txt.trim(), loc
      });
    });
    return items;
  }

  function applyXlsxSheet(doc, ss, items) {
    items.filter(i => i.type === 'slot' && i.field).forEach(it => {
      const tok = makeToken(it.field, it.fmt);
      if (it.kind === 'right') xSetCell(doc, it.rightRef, tok);
      else if (it.kind === 'below') xSetCell(doc, it.belowRef, tok);
      else {
        const p = parseRef(it.ref);
        const c = xGrid(doc).get(`${p.r},${p.c}`);
        xSetCell(doc, it.ref, (c ? xCellText(c, ss) : it.label) + tok);
      }
    });
    items.filter(i => i.type === 'token').sort((a, b) => a.ref.localeCompare(b.ref) || b.occ - a.occ).forEach(it => {
      const p = parseRef(it.ref);
      const c = xGrid(doc).get(`${p.r},${p.c}`);
      if (!c) return;
      const newTok = it.field ? makeToken(it.field, it.fmt) : '';
      let n = -1;
      const text = xCellText(c, ss).replace(new RegExp(TOKEN_RE.source, 'g'), m => {
        n++;
        return n === it.occ ? newTok : m;
      });
      xSetCell(doc, it.ref, text);
    });
    xUpdateDimension(doc);
  }

  /* ======================= 四、智慧欄位比對與分析 ======================= */
  function cleanHead(t) { return String(t || '').replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, ''); }
  function score(label, f) {
    const a = norm(label);
    if (!a) return 0;
    let best = 0;
    [f.label, f.col].concat(f.aliases || []).map(norm).filter(Boolean).forEach(b => {
      if (a === b) best = Math.max(best, 1);
      else if (Math.min(a.length, b.length) >= 2 && (a.includes(b) || b.includes(a))) {
        const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
        if (ratio >= 0.5) best = Math.max(best, 0.5 + 0.4 * ratio);
      }
    });
    return best;
  }
  function bestField(label, fields) {
    let best = null, bs = 0;
    fields.forEach(f => {
      const s = score(label, f);
      if (s > bs) { bs = s; best = f; }
    });
    return bs >= 0.7 ? best : null;
  }
  function defaultFmt(label, sample) {
    if (/日期|生日/.test(label) && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(String(sample || ''))) return 'roc_slash';
    if (/金額|費|合計|小計|總計|元$|薪|款|補助|自籌|單價|總價/.test(label)) return 'thousands';
    return 'raw';
  }
  function headerMatches(texts, fields) {
    const m = [];
    texts.forEach((t, ci) => {
      const f = t ? bestField(t, fields) : null;
      if (f) m.push({ ci, label: t, field: f.col });
    });
    return m;
  }
  function pickHeader(rowsTexts, fields) {
    let best = null;
    rowsTexts.forEach((texts, ri) => {
      const m = headerMatches(texts.map(cleanHead), fields);
      const nonEmpty = texts.filter(Boolean).length;
      if (m.length >= 2 && m.length >= Math.ceil(nonEmpty / 2) && (!best || m.length > best.m.length)) {
        best = { ri, m };
      }
    });
    return best;
  }

  async function analyzeTemplate(bytes, type, data) {
    await ensureJSZip();
    const zip = await JSZip.loadAsync(bytes);
    const rowFields = data.fields || [];
    const recFields = (data.recordFields && data.recordFields.length) ? data.recordFields : rowFields;
    const totalFields = data.mode === 'records'
      ? []
      : rowFields.map(f => ({
          col: 'total.' + f.col,
          label: /^(合計|總計|小計)/.test(f.label) ? f.label : '合計' + f.label,
          aliases: /^(合計|總計|小計)/.test(f.label) ? ['總計', '小計'] : ['總計' + f.label, '小計' + f.label]
        }));
    const slotFields = recFields.concat(SYS_FIELDS, totalFields, [{ col: 'count', label: '資料筆數', aliases: ['共計筆數', '張數', '共幾筆'] }]);

    const out = { type, repeats: [], slots: [], tokens: [], slotFields, rowFields, already: false, alreadyRow: false };
    const sample = (data.record || (data.rows && data.rows[0]) || {});
    const isHeaderLabel = lab => !!bestField(cleanHead(lab), rowFields);

    if (type === 'docx') {
      const parts = Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
      if (!zip.file('word/document.xml')) throw new Error('這不是有效的 Word（.docx）檔案');
      for (const partPath of parts) {
        const doc = parseXml(await zip.file(partPath).async('string'));
        const allTxt = wText(doc.documentElement);
        if (allTxt.includes(MARK_ROW)) out.alreadyRow = true;
        if (allTxt.includes('{{')) out.already = true;

        const hdrAt = {};
        if (partPath === 'word/document.xml') {
          const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
          tbls.forEach((tbl, ti) => {
            if (wInFallback(tbl)) return;
            const g = docxGrid(tbl);
            const texts = g.map(arr => arr.map(c => (c && c.start ? c.text : '')));
            const best = pickHeader(texts, rowFields);
            if (!best) return;
            // 若表頭列只有 2 欄且看起來是「名稱：｜空白」表單，不當明細表
            if (texts[best.ri].filter(Boolean).length <= 2 && data.mode === 'records') return;
            hdrAt[ti] = best.ri;
            out.repeats.push({
              id: 'rp' + out.repeats.length, tIdx: ti, rIdx: best.ri,
              loc: `表格${ti + 1}（表頭在第${best.ri + 1}列）`,
              enabled: data.mode !== 'records',
              cols: best.m.map(x => ({
                gc: x.ci, label: cleanHead(x.label), field: x.field,
                fmt: defaultFmt(x.label, sample[x.field])
              }))
            });
          });
        }
        analyzeDocxDoc(doc, partPath).forEach(i => {
          if (i.type === 'token') {
            const [pathRaw, fmtRaw] = i.token.split('|');
            const p = pathRaw.trim();
            i.field = p;
            i.fmt = (fmtRaw || 'raw').trim();
            out.tokens.push(i);
            return;
          }
          if (partPath === 'word/document.xml' && i.tIdx !== undefined && hdrAt[i.tIdx] !== undefined && i.rIdx <= hdrAt[i.tIdx] + 1 && isHeaderLabel(i.label)) return;
          const f = bestField(i.label, slotFields);
          i.field = f ? f.col : '';
          i.fmt = f ? defaultFmt(f.label, sample[f.col]) : 'raw';
          out.slots.push(i);
        });
      }
    } else {
      if (!zip.file('xl/workbook.xml')) throw new Error('這不是有效的 Excel（.xlsx）檔案');
      const model = await xlsxModel(zip);
      for (let si = 0; si < model.sheets.length; si++) {
        const doc = parseXml(await zip.file(model.sheets[si].path).async('string'));
        const grid = xGrid(doc), merges = xMerges(doc);
        let maxR = 0, maxC = 0;
        grid.forEach(c => {
          const p = parseRef(c.getAttribute('r'));
          if (p) { maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c); }
          const t = xCellText(c, model.ss);
          if (t.includes(MARK_ROW)) out.alreadyRow = true;
          if (t.includes('{{')) out.already = true;
        });
        const textAt = (r, c) => {
          const cell = grid.get(r + ',' + c);
          const t = cell ? xCellText(cell, model.ss).trim() : '';
          if (t) return t;
          const mg = merges.find(x => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2 && x.r1 < r && x.c1 === c);
          if (mg) {
            const o = grid.get(mg.r1 + ',' + mg.c1);
            return o ? xCellText(o, model.ss).trim() : '';
          }
          return '';
        };
        const texts = [[]];
        for (let r = 1; r <= maxR; r++) {
          const row = [];
          for (let c = 1; c <= maxC; c++) row.push(textAt(r, c));
          texts.push(row);
        }
        const best = pickHeader(texts, rowFields);
        let hdr = null;
        if (best) {
          hdr = {
            id: 'rp' + out.repeats.length, sheet: si, row: best.ri,
            loc: `${model.sheets[si].name}（表頭在第${best.ri}列）`,
            enabled: true,
            cols: best.m.map(x => ({
              ci: x.ci, label: cleanHead(x.label), field: x.field,
              fmt: defaultFmt(x.label, sample[x.field])
            }))
          };
          out.repeats.push(hdr);
        }
        analyzeXlsxSheet(doc, model.ss, si, model.sheets[si].name).forEach(i => {
          if (i.type === 'token') {
            const [pathRaw, fmtRaw] = i.token.split('|');
            i.field = pathRaw.trim();
            i.fmt = (fmtRaw || 'raw').trim();
            out.tokens.push(i);
            return;
          }
          const p = parseRef(i.ref);
          if (hdr && p.r >= hdr.row - 1 && p.r <= hdr.row + 1 && isHeaderLabel(i.label)) return;
          const f = bestField(i.label, slotFields);
          i.field = f ? f.col : '';
          i.fmt = f ? defaultFmt(f.label, sample[f.col]) : 'raw';
          out.slots.push(i);
        });
      }
    }
    return out;
  }

  async function buildTemplate(bytes, type, analysis) {
    await ensureJSZip();
    const zip = await JSZip.loadAsync(bytes);
    if (type === 'docx') {
      const byPart = {};
      (analysis.slots || []).concat(analysis.tokens || []).forEach(it => {
        const p = it.part || 'word/document.xml';
        if (!byPart[p]) byPart[p] = [];
        byPart[p].push(it);
      });
      const parts = new Set(Object.keys(byPart));
      if ((analysis.repeats || []).some(r => r.enabled !== false && r.cols.some(c => c.field))) {
        parts.add('word/document.xml');
      }
      for (const path of parts) {
        const f = zip.file(path);
        if (!f) continue;
        const doc = parseXml(await f.async('string'));
        if (byPart[path]) applyDocxDoc(doc, byPart[path]);
        if (path === 'word/document.xml') {
          const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
          (analysis.repeats || []).filter(rp => rp.enabled !== false).forEach(rp => {
            const cols = rp.cols.filter(c => c.field);
            if (!cols.length || !tbls[rp.tIdx]) return;
            const tbl = tbls[rp.tIdx];
            const g = docxGrid(tbl);
            const trs = kids(tbl, 'tr');
            if (!g[rp.rIdx + 1]) {
              const cp = trs[rp.rIdx].cloneNode(true);
              trs[rp.rIdx].parentNode.insertBefore(cp, trs[rp.rIdx].nextSibling);
              const g2 = docxGrid(tbl);
              g[rp.rIdx + 1] = g2[rp.rIdx + 1];
            }
            const dataRow = g[rp.rIdx + 1];
            const hdrRow = g[rp.rIdx];
            const done = new Set();
            dataRow.forEach(cell => {
              if (cell && cell.start && !done.has(cell.tc)) {
                done.add(cell.tc);
                wSetCellTextPreserveStyle(cell.tc, '', null);
              }
            });
            cols.forEach(c => {
              const cell = dataRow[c.gc];
              if (!cell) return;
              const hc = hdrRow[c.gc];
              const fallbackRPr = wCellContentRPr(cell.tc, hc ? hc.tc : null);
              wSetCellTextPreserveStyle(cell.tc, makeToken(c.field, c.fmt, 'r.'), fallbackRPr);
            });
          });
        }
        zip.file(path, serializeXml(doc));
      }
    } else {
      const model = await xlsxModel(zip);
      for (let si = 0; si < model.sheets.length; si++) {
        const slots = (analysis.slots || []).concat(analysis.tokens || []).filter(it => it.sheet === si);
        const reps = (analysis.repeats || []).filter(r => r.sheet === si && r.enabled !== false);
        if (!slots.length && !reps.length) continue;
        const doc = parseXml(await zip.file(model.sheets[si].path).async('string'));
        if (slots.length) applyXlsxSheet(doc, model.ss, slots);
        reps.forEach(rp => rp.cols.filter(c => c.field).forEach(c => {
          const ref = colLetter(c.ci + 1) + (rp.row + 1);
          xSetCell(doc, ref, makeToken(c.field, c.fmt, 'r.'));
        }));
        xUpdateDimension(doc);
        zip.file(model.sheets[si].path, serializeXml(doc));
      }
    }
    return zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
  }

  /* ======================= 五、套印填入（單份、明細、多筆合併一人一頁、標籤） ======================= */
  function resolve(tok, ctx) {
    const [pathRaw, fmtRaw] = tok.split('|');
    const path = pathRaw.trim();
    const fmt = (fmtRaw || 'raw').trim();
    const lookup = (obj, col) => {
      if (!obj) return '';
      if (obj[col] !== undefined) return obj[col];
      const nCol = norm(col);
      const k = Object.keys(obj).find(x => norm(x) === nCol);
      return k !== undefined ? obj[k] : '';
    };
    if (path.startsWith('sys.')) return formatValue(sysValue(path.slice(4)), fmt);
    if (path === 'count') return String((ctx.rows || []).length);
    if (path.startsWith('total.')) {
      const col = path.slice(6);
      const t = (ctx.rows || []).reduce((s, r) => s + (num(lookup(r, col)) || 0), 0);
      return formatValue(String(Math.round(t * 100) / 100), fmt);
    }
    if (path.startsWith('r.')) return formatValue(lookup(ctx.row, path.slice(2)), fmt);
    // 支援 table.col 或直接中文欄位名
    let val = lookup(ctx.rec, path);
    if (val === '' && path.includes('.')) {
      val = lookup(ctx.rec, path.split('.').slice(1).join('.'));
    }
    return formatValue(val, fmt);
  }
  function subText(text, ctx) {
    return String(text).replace(new RegExp(TOKEN_RE.source, 'g'), (m, t) => resolve(t, ctx));
  }
  function wTrHasRow(tr) { return wText(tr).includes(MARK_ROW); }

  function writeXCell(doc, ref, text, ctx) {
    const one = /^\{\{([^{}]+)\}\}$/.exec(text.trim());
    if (one) {
      const raw = resolve(one[1].replace(/\|thousands$/, ''), ctx);
      const n = num(raw);
      if (n !== null && !/^0\d/.test(String(raw).trim()) && /^[-\d.,\s]+$/.test(String(raw))) {
        const cell = xEnsureCell(doc, ref);
        while (cell.firstChild) cell.removeChild(cell.firstChild);
        cell.removeAttribute('t');
        const v = doc.createElementNS(S_NS, 'v');
        v.textContent = String(n);
        cell.appendChild(v);
        return;
      }
    }
    xSetCell(doc, ref, subText(text, ctx));
  }

  function expandXlsxRows(doc, ss, rows, base, wbDoc, sheetName) {
    const sd = doc.getElementsByTagNameNS(S_NS, 'sheetData')[0];
    if (!sd) return false;
    const rowEls = () => kids(sd, 'row');
    const repRows = rowEls()
      .filter(r => kids(r, 'c').some(c => xCellText(c, ss).includes(MARK_ROW)))
      .map(r => parseInt(r.getAttribute('r'), 10))
      .sort((a, b) => b - a);
    if (!repRows.length) return false;

    const merges = Array.from(doc.getElementsByTagNameNS(S_NS, 'mergeCell'));
    const shiftRef = (ref, d) => { const p = parseRef(ref); return colLetter(p.c) + (p.r + d); };

    repRows.forEach(R => {
      const n = rows.length;
      const delta = n - 1;
      const tpl = rowEls().find(r => parseInt(r.getAttribute('r'), 10) === R);
      if (!tpl) return;
      rowEls().filter(r => parseInt(r.getAttribute('r'), 10) > R).forEach(r => {
        const nr = parseInt(r.getAttribute('r'), 10) + delta;
        r.setAttribute('r', String(nr));
        kids(r, 'c').forEach(c => c.setAttribute('r', shiftRef(c.getAttribute('r'), delta)));
      });
      merges.forEach(m => {
        const [a, b] = (m.getAttribute('ref') || '').split(':');
        const pa = parseRef(a), pb = parseRef(b || a);
        if (pa.r > R) m.setAttribute('ref', shiftRef(a, delta) + (b ? ':' + shiftRef(b, delta) : ''));
        else if (pa.r === R && pb.r === R) {
          for (let i = 1; i < n; i++) {
            const nm = m.cloneNode(true);
            nm.setAttribute('ref', shiftRef(a, i) + ':' + shiftRef(b || a, i));
            m.parentNode.appendChild(nm);
          }
        }
      });
      if (n > 0) {
        const adj = rr => (rr > R ? rr + delta : rr);
        rowEls().forEach(r => {
          if (r === tpl) return;
          kids(r, 'c').forEach(c => kids(c, 'f').forEach(f => {
            f.textContent = f.textContent
              .replace(/(\$?[A-Z]{1,3}\$?)(\d+):(\$?[A-Z]{1,3}\$?)(\d+)/g, (m, c1, r1, c2, r2) =>
                c1 + (+r1 > R ? +r1 + delta : r1) + ':' + c2 + (+r2 >= R ? +r2 + delta : r2))
              .replace(/(^|[^A-Z$\d:])(\$?[A-Z]{1,3}\$?)(\d+)(?![\d:(])/g, (m, pre, c1, r1) =>
                pre + c1 + adj(+r1));
          }));
        });
      }
      xShiftPrintAreas(wbDoc, sheetName, R, delta);
      const anchor = tpl.nextSibling;
      sd.removeChild(tpl);
      for (let i = 0; i < n; i++) {
        const copy = tpl.cloneNode(true);
        copy.setAttribute('r', String(R + i));
        kids(copy, 'c').forEach(c => c.setAttribute('r', shiftRef(c.getAttribute('r'), i)));
        sd.insertBefore(copy, anchor);
        const ctx = Object.assign({}, base, { row: rows[i] });
        kids(copy, 'c').forEach(c => {
          const t = xCellText(c, ss);
          if (t.includes('{{')) writeXCell(doc, c.getAttribute('r'), t, ctx);
        });
      }
    });
    const mc = doc.getElementsByTagNameNS(S_NS, 'mergeCells')[0];
    if (mc) mc.setAttribute('count', String(mc.getElementsByTagNameNS(S_NS, 'mergeCell').length));
    xUpdateDimension(doc);
    return true;
  }

  async function fillTemplate(base64, type, data) {
    await ensureJSZip();
    const zip = await JSZip.loadAsync(base64, { base64: true });
    const base = { rec: data.record || {}, rows: data.rows || [], row: null };

    if (type === 'docx') {
      const parts = Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
      for (const path of parts) {
        const doc = parseXml(await zip.file(path).async('string'));
        Array.from(doc.getElementsByTagNameNS(W_NS, 'tr')).filter(wTrHasRow).forEach(tr => {
          const parent = tr.parentNode;
          (data.rows || []).forEach(row => {
            const copy = tr.cloneNode(true);
            const ctx = Object.assign({}, base, { row });
            Array.from(copy.getElementsByTagNameNS(W_NS, 'p')).forEach(p => {
              if (wText(p).includes('{{')) wReplaceParagraphMatches(p, TOKEN_RE, m => resolve(m[1], ctx));
            });
            parent.insertBefore(copy, tr);
          });
          parent.removeChild(tr);
        });
        Array.from(doc.getElementsByTagNameNS(W_NS, 'p')).forEach(p => {
          if (wText(p).includes('{{')) wReplaceParagraphMatches(p, TOKEN_RE, m => resolve(m[1], base));
        });
        zip.file(path, serializeXml(doc));
      }
    } else {
      const model = await xlsxModel(zip);
      let didExpand = false;
      for (const sh of model.sheets) {
        const doc = parseXml(await zip.file(sh.path).async('string'));
        if (expandXlsxRows(doc, model.ss, data.rows || [], base, model.wb, sh.name)) didExpand = true;
        xGrid(doc).forEach(c => {
          const t = xCellText(c, model.ss);
          if (t.includes('{{')) writeXCell(doc, c.getAttribute('r'), t, base);
        });
        xUpdateDimension(doc);
        zip.file(sh.path, serializeXml(doc));
      }
      if (didExpand) {
        zip.file('xl/workbook.xml', serializeXml(model.wb));
        await xCleanupCalcChain(zip);
      }
    }
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  // 多筆合併成「同一份 Word（一人一頁）」，100% 保留紙張邊界、字型與頁首頁尾
  async function fillDocxMerged(base64, records) {
    await ensureJSZip();
    if (!records || !records.length) throw new Error('沒有可套印的資料');
    if (records.length === 1) return fillTemplate(base64, 'docx', { record: records[0], rows: records });

    const zip = await JSZip.loadAsync(base64, { base64: true });
    const docXml = await zip.file('word/document.xml').async('string');
    const doc = parseXml(docXml);
    const body = doc.getElementsByTagNameNS(W_NS, 'body')[0];
    if (!body) throw new Error('無法讀取 Word 內容');

    const sectPr = kids(body, 'sectPr')[0] || null;
    const templateNodes = Array.from(body.childNodes).filter(n => n !== sectPr).map(n => n.cloneNode(true));
    // 清空 body（保留 sectPr）
    Array.from(body.childNodes).forEach(n => { if (n !== sectPr) body.removeChild(n); });

    const makePageBreakP = () => {
      const p = doc.createElementNS(W_NS, 'w:p');
      const pPr = doc.createElementNS(W_NS, 'w:pPr');
      const sp = doc.createElementNS(W_NS, 'w:spacing');
      sp.setAttributeNS(W_NS, 'w:before', '0');
      sp.setAttributeNS(W_NS, 'w:after', '0');
      sp.setAttributeNS(W_NS, 'w:line', '20');
      sp.setAttributeNS(W_NS, 'w:lineRule', 'exact');
      pPr.appendChild(sp);
      p.appendChild(pPr);
      const r = doc.createElementNS(W_NS, 'w:r');
      const br = doc.createElementNS(W_NS, 'w:br');
      br.setAttributeNS(W_NS, 'w:type', 'page');
      r.appendChild(br);
      p.appendChild(r);
      return p;
    };

    records.forEach((rec, idx) => {
      if (idx > 0) body.insertBefore(makePageBreakP(), sectPr);
      const ctx = { rec, rows: records, row: rec };
      templateNodes.forEach(tplNode => {
        const clone = tplNode.cloneNode(true);
        if (clone.nodeType === 1) {
          const ps = clone.localName === 'p' ? [clone] : Array.from(clone.getElementsByTagNameNS(W_NS, 'p'));
          ps.forEach(p => {
            if (wText(p).includes('{{')) wReplaceParagraphMatches(p, TOKEN_RE, m => resolve(m[1], ctx));
          });
        }
        body.insertBefore(clone, sectPr);
      });
    });

    wDedupeDrawingIds(doc);
    zip.file('word/document.xml', serializeXml(doc));

    // 頁首頁尾用第一筆資料與系統變數替換
    const hfParts = Object.keys(zip.files).filter(n => /^word\/(header|footer)\d*\.xml$/.test(n));
    const baseCtx = { rec: records[0], rows: records, row: records[0] };
    for (const path of hfParts) {
      const hfDoc = parseXml(await zip.file(path).async('string'));
      Array.from(hfDoc.getElementsByTagNameNS(W_NS, 'p')).forEach(p => {
        if (wText(p).includes('{{')) wReplaceParagraphMatches(p, TOKEN_RE, m => resolve(m[1], baseCtx));
      });
      zip.file(path, serializeXml(hfDoc));
    }

    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  // 一頁多格 Word 標籤範本套印（支援：每頁多格表格、單格自動複製到全表、多文字方塊、單頁信封／封面）
  async function fillDocxLabels(base64, labelItems, startAt) {
    await ensureJSZip();
    const skip = Math.max(0, (parseInt(startAt, 10) || 1) - 1);
    const cellsData = Array(skip).fill(null).concat(labelItems || []);
    if (!labelItems || !labelItems.length) throw new Error('沒有要套印的標籤內容');

    const zip = await JSZip.loadAsync(base64, { base64: true });
    const doc = parseXml(await zip.file('word/document.xml').async('string'));
    const body = doc.getElementsByTagNameNS(W_NS, 'body')[0];
    if (!body) throw new Error('無法讀取 Word 內容');

    // 先檢查是否為「一頁多格表格標籤」
    const tbls = Array.from(body.getElementsByTagNameNS(W_NS, 'tbl')).filter(t => !wInFallback(t));
    let labelTblIdx = -1;
    let slotMode = 'single_page'; // 'multi_cell' | 'repeat_first_cell' | 'indexed' | 'single_page'
    let slotsPerPage = 1;

    const fullText = wText(body);
    const idxMatches = [...fullText.matchAll(/\{\{(\d+)\.([^{}]+)\}\}/g)];
    if (idxMatches.length > 0) {
      slotMode = 'indexed';
      slotsPerPage = Math.max(...idxMatches.map(m => parseInt(m[1], 10)));
    } else {
      for (let ti = 0; ti < tbls.length; ti++) {
        const tcs = Array.from(tbls[ti].getElementsByTagNameNS(W_NS, 'tc'));
        const withTok = tcs.filter(tc => wText(tc).includes('{{'));
        if (withTok.length >= 2) {
          labelTblIdx = ti;
          slotMode = 'multi_cell';
          slotsPerPage = withTok.length;
          break;
        }
        if (withTok.length === 1 && tcs.length >= 2) {
          const emptyOthers = tcs.filter(tc => tc !== withTok[0] && wText(tc).trim() === '');
          if (emptyOthers.length >= 1 && emptyOthers.length === tcs.length - 1) {
            labelTblIdx = ti;
            slotMode = 'repeat_first_cell';
            slotsPerPage = tcs.length;
            break;
          }
        }
      }
    }

    if (slotMode === 'single_page') {
      return fillDocxMerged(base64, labelItems);
    }

    const sectPr = kids(body, 'sectPr')[0] || null;
    const templateNodes = Array.from(body.childNodes).filter(n => n !== sectPr).map(n => n.cloneNode(true));
    Array.from(body.childNodes).forEach(n => { if (n !== sectPr) body.removeChild(n); });

    const totalPages = Math.max(1, Math.ceil(cellsData.length / slotsPerPage));
    const makePageBreakP = () => {
      const p = doc.createElementNS(W_NS, 'w:p');
      const pPr = doc.createElementNS(W_NS, 'w:pPr');
      const sp = doc.createElementNS(W_NS, 'w:spacing');
      sp.setAttributeNS(W_NS, 'w:before', '0');
      sp.setAttributeNS(W_NS, 'w:after', '0');
      sp.setAttributeNS(W_NS, 'w:line', '20');
      sp.setAttributeNS(W_NS, 'w:lineRule', 'exact');
      pPr.appendChild(sp);
      p.appendChild(pPr);
      const r = doc.createElementNS(W_NS, 'w:r');
      const br = doc.createElementNS(W_NS, 'w:br');
      br.setAttributeNS(W_NS, 'w:type', 'page');
      r.appendChild(br);
      p.appendChild(r);
      return p;
    };

    const clearCellKeepEmptyP = (tc) => {
      const ps = kids(tc, 'p');
      ps.slice(1).forEach(p => tc.removeChild(p));
      const p = ps[0] || wCellFirstP(tc);
      Array.from(p.childNodes).forEach(n => { if (n.nodeType === 1 && n.localName !== 'pPr') p.removeChild(n); });
    };

    const fillCellWithItem = (tc, item) => {
      if (!item) { clearCellKeepEmptyP(tc); return; }
      const ctx = { rec: item, rows: labelItems, row: item };
      Array.from(tc.getElementsByTagNameNS(W_NS, 'p')).forEach(p => {
        if (wText(p).includes('{{')) wReplaceParagraphMatches(p, TOKEN_RE, m => resolve(m[1], ctx));
      });
    };

    for (let pg = 0; pg < totalPages; pg++) {
      if (pg > 0) body.insertBefore(makePageBreakP(), sectPr);
      const pageFrag = templateNodes.map(n => n.cloneNode(true));
      const slice = cellsData.slice(pg * slotsPerPage, (pg + 1) * slotsPerPage);

      if (slotMode === 'indexed') {
        pageFrag.forEach(node => {
          if (node.nodeType !== 1) return;
          const ps = node.localName === 'p' ? [node] : Array.from(node.getElementsByTagNameNS(W_NS, 'p'));
          ps.forEach(p => {
            if (!wText(p).includes('{{')) return;
            wReplaceParagraphMatches(p, TOKEN_RE, m => {
              const im = /^(\d+)\.(.+)$/.exec(m[1].trim());
              if (im) {
                const item = slice[parseInt(im[1], 10) - 1] || null;
                return item ? resolve(im[2], { rec: item, rows: labelItems, row: item }) : '';
              }
              const firstItem = slice.find(Boolean) || {};
              return resolve(m[1], { rec: firstItem, rows: labelItems, row: firstItem });
            });
          });
        });
      } else {
        // 找到這頁對應的標籤表格
        const pageTbls = [];
        pageFrag.forEach(node => {
          if (node.nodeType !== 1) return;
          if (node.localName === 'tbl' && !wInFallback(node)) pageTbls.push(node);
          else Array.from(node.getElementsByTagNameNS(W_NS, 'tbl')).filter(t => !wInFallback(t)).forEach(t => pageTbls.push(t));
        });
        const tbl = pageTbls[labelTblIdx];
        if (tbl) {
          const tcs = Array.from(tbl.getElementsByTagNameNS(W_NS, 'tc'));
          if (slotMode === 'multi_cell') {
            const slotTcs = tcs.filter(tc => wText(tc).includes('{{'));
            slotTcs.forEach((tc, si) => fillCellWithItem(tc, slice[si] || null));
          } else if (slotMode === 'repeat_first_cell') {
            const srcTc = tcs.find(tc => wText(tc).includes('{{'));
            const srcContent = srcTc ? Array.from(srcTc.childNodes).filter(n => !(n.nodeType === 1 && n.localName === 'tcPr')).map(n => n.cloneNode(true)) : [];
            tcs.forEach((tc, si) => {
              const item = slice[si] || null;
              if (!item) { clearCellKeepEmptyP(tc); return; }
              if (tc !== srcTc) {
                Array.from(tc.childNodes).forEach(n => { if (!(n.nodeType === 1 && n.localName === 'tcPr')) tc.removeChild(n); });
                srcContent.forEach(cn => tc.appendChild(cn.cloneNode(true)));
              }
              fillCellWithItem(tc, item);
            });
          }
        }
      }

      pageFrag.forEach(n => body.insertBefore(n, sectPr));
    }

    wDedupeDrawingIds(doc);
    zip.file('word/document.xml', serializeXml(doc));
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  /* ======================= 六、資料庫與本機多範本儲存 ======================= */
  let client = null;
  function getClient() {
    if (client) return client;
    try {
      if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON_KEY === 'undefined' || !SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
      if (!window.supabase || !window.supabase.createClient) return null;
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } catch (e) { client = null; }
    return client;
  }

  function tplDisplayTitle(t) {
    return (t.data_source && t.data_source.tpl_title) || (t.file_name ? t.file_name.replace(/\.[^.]+$/, '') : t.name) || '套印範本';
  }
  function tplIsDefault(t) { return !!(t && t.data_source && t.data_source.is_default); }

  function readLocalList(key) {
    try {
      const arr = JSON.parse(localStorage.getItem(LOCAL_PREFIX + key) || 'null');
      if (Array.isArray(arr)) return arr;
      const legacy = JSON.parse(localStorage.getItem(LEGACY_LOCAL_PREFIX + key) || 'null');
      return legacy ? [legacy] : [];
    } catch (e) { return []; }
  }
  function writeLocalList(key, list) {
    try { localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(list)); } catch (e) {}
  }

  async function loadTemplatesForKey(key, category) {
    const cat = category || CAT_PAGE;
    const c = getClient();
    if (c) {
      try {
        const { data, error } = await c.from(TPL_TABLE)
          .select('*').eq('category', cat).eq('name', key)
          .order('updated_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          return sortTemplates(data);
        }
      } catch (e) {}
    }
    return sortTemplates(readLocalList(cat + '_' + key));
  }

  function sortTemplates(list) {
    return (list || []).slice().sort((a, b) => {
      const da = tplIsDefault(a) ? 0 : 1;
      const db = tplIsDefault(b) ? 0 : 1;
      if (da !== db) return da - db;
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    });
  }

  async function saveTemplateRec(key, rec, makeDefault, category) {
    const cat = category || CAT_PAGE;
    rec.category = cat;
    rec.name = key;
    rec.data_source = Object.assign({}, rec.data_source || {}, { key, is_default: !!makeDefault });
    rec.updated_at = new Date().toISOString();

    const c = getClient();
    if (c) {
      try {
        if (makeDefault) {
          const { data: existing } = await c.from(TPL_TABLE).select('id, data_source').eq('category', cat).eq('name', key);
          for (const row of (existing || [])) {
            if (row.id !== rec.id && row.data_source && row.data_source.is_default) {
              const ds = Object.assign({}, row.data_source, { is_default: false });
              await c.from(TPL_TABLE).update({ data_source: ds }).eq('id', row.id);
            }
          }
        }
        const { error } = await c.from(TPL_TABLE).upsert([rec], { onConflict: 'id' });
        if (error) throw error;
        return 'cloud';
      } catch (e) { console.warn('雲端儲存範本失敗，改存本機', e); }
    }
    const list = readLocalList(cat + '_' + key).filter(x => x.id !== rec.id);
    if (makeDefault) list.forEach(x => { x.data_source = Object.assign({}, x.data_source || {}, { is_default: false }); });
    list.unshift(rec);
    writeLocalList(cat + '_' + key, list);
    return 'local';
  }

  async function setDefaultTemplate(key, id, category) {
    const cat = category || CAT_PAGE;
    const list = await loadTemplatesForKey(key, cat);
    const c = getClient();
    if (c) {
      try {
        for (const t of list) {
          const want = t.id === id;
          if (!!(t.data_source && t.data_source.is_default) !== want) {
            const ds = Object.assign({}, t.data_source || {}, { is_default: want });
            await c.from(TPL_TABLE).update({ data_source: ds }).eq('id', t.id);
          }
        }
        return 'cloud';
      } catch (e) {}
    }
    list.forEach(t => { t.data_source = Object.assign({}, t.data_source || {}, { is_default: t.id === id }); });
    writeLocalList(cat + '_' + key, list);
    return 'local';
  }

  async function deleteTemplateById(key, id, category) {
    const cat = category || CAT_PAGE;
    const c = getClient();
    if (c) {
      try { await c.from(TPL_TABLE).delete().eq('id', id); } catch (e) {}
    }
    const list = readLocalList(cat + '_' + key).filter(x => x.id !== id);
    writeLocalList(cat + '_' + key, list);
  }

  async function listAllCloudTemplates() {
    const c = getClient();
    if (c) {
      try {
        const { data, error } = await c.from(TPL_TABLE).select('*').order('updated_at', { ascending: false });
        if (!error && Array.isArray(data)) return data.filter(r => r.category !== '_labels');
      } catch (e) {}
    }
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LOCAL_PREFIX)) {
          const arr = JSON.parse(localStorage.getItem(k) || '[]');
          if (Array.isArray(arr)) out.push(...arr);
        }
      }
    } catch (e) {}
    return out;
  }

  /* ======================= 七、取得頁面資料 ======================= */
  const defs = {};
  function domTableData(el) {
    const hrows = el.tHead ? Array.from(el.tHead.rows) : (el.rows.length ? [el.rows[0]] : []);
    const grid = [];
    hrows.forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      Array.from(tr.cells).forEach(cell => {
        while (grid[r][c]) c++;
        for (let i = 0; i < cell.rowSpan; i++) {
          for (let j = 0; j < cell.colSpan; j++) {
            grid[r + i] = grid[r + i] || [];
            grid[r + i][c + j] = { text: cleanHead(cell.textContent), skip: cell.classList.contains('no-print') };
          }
        }
        c += cell.colSpan;
      });
    });
    const ncols = Math.max(0, ...grid.map(g => g.length));
    const fields = [], seen = {};
    for (let c = 0; c < ncols; c++) {
      let leaf = '', parent = '', skip = false;
      for (let r = grid.length - 1; r >= 0; r--) {
        if (grid[r][c] && grid[r][c].text) { leaf = grid[r][c].text; skip = grid[r][c].skip; break; }
      }
      for (let r = 0; r < grid.length; r++) {
        if (grid[r][c] && grid[r][c].text) { parent = grid[r][c].text; break; }
      }
      if (!leaf || skip || leaf === '操作' || leaf === '刪除') continue;
      let label = leaf;
      if (seen[label]) label = (parent !== leaf ? parent : '') + leaf + (parent === leaf ? seen[label] + 1 : '');
      seen[leaf] = (seen[leaf] || 0) + 1;
      fields.push({ col: label, label, aliases: label !== leaf ? [leaf] : [], idx: c });
    }
    const bodyRows = el.tBodies.length
      ? Array.from(el.tBodies).flatMap(t => Array.from(t.rows))
      : Array.from(el.rows).slice(hrows.length);
    const rows = [];
    bodyRows.forEach(tr => {
      if (tr.hidden || tr.style.display === 'none') return;
      const tds = Array.from(tr.cells);
      if (tds.length < ncols || tds.some(td => td.colSpan > 1)) return;
      const o = {};
      fields.forEach(f => {
        const td = tds[f.idx];
        const inp = td && td.querySelector('input,select,textarea');
        o[f.col] = (inp
          ? (inp.tagName === 'SELECT' ? (inp.options[inp.selectedIndex] || {}).text : inp.value)
          : (td ? td.textContent : '')
        ).replace(/\s+/g, ' ').trim();
      });
      if (Object.values(o).every(v => v === '')) return;
      rows.push(o);
    });
    return { fields, rows, recordFields: [], record: null, mode: 'table' };
  }

  function currentData(key) {
    const d = defs[key];
    if (d.el) {
      const r = domTableData(d.el);
      return Object.assign(r, { title: d.title, mode: d.mode || 'table' });
    }
    let rows = [], record = null;
    try { rows = d.getRows ? (d.getRows() || []) : []; } catch (e) { rows = []; }
    try { record = d.getRecord ? d.getRecord() : null; } catch (e) { record = null; }
    return {
      fields: d.fields || [],
      rows,
      recordFields: (d.recordFields && d.recordFields.length) ? d.recordFields : (d.fields || []),
      record,
      title: d.title,
      mode: d.mode || 'table'
    };
  }

  /* ======================= 八、Ragic 式介面：按鈕、多範本選單、上傳精靈、變數小幫手 ======================= */
  const CSS = `
.lzp-ff{border:1px dashed #94a3b8;border-radius:8px;padding:8px 11px;background:#f8fafc;margin-top:6px;font-size:.86rem;color:#334155;line-height:1.55}
.lzp-ff-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:5px}
.lzp-ff-btn{border:1px solid #94a3b8;background:#fff;color:#334155;border-radius:6px;padding:4px 10px;font-size:.83rem;cursor:pointer;font-family:inherit}
.lzp-ff-btn.main{border-color:#0284c7;background:#0284c7;color:#fff;font-weight:700}
.lzp-ff-btn:hover{filter:brightness(.95)}
.lzp-ff-hint{margin-top:4px;color:#64748b;font-size:.8rem}
.lzp-ff-msg{margin-top:4px;color:#166534;font-weight:700;font-size:.82rem}
#lzp-docx-print{position:fixed;left:-99999px;top:0;background:#fff}
#lzp-docx-print section.lzpdoc{box-shadow:none!important;margin:0!important}
#lzp-docx-print,#lzp-docx-print *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
@media print{
  body.lzp-docx-printing>*:not(#lzp-docx-print){display:none!important}
  body.lzp-docx-printing{background:#fff!important;margin:0!important;padding:0!important}
  body.lzp-docx-printing #lzp-docx-print{position:static!important;left:auto!important}
  body.lzp-docx-printing #lzp-docx-print section.lzpdoc{page-break-after:always;break-after:page;min-height:0!important;overflow:hidden}
  body.lzp-docx-printing #lzp-docx-print section.lzpdoc:last-of-type{page-break-after:auto;break-after:auto}
}
.lzp-wrap{display:inline-block;position:relative;margin:2px 0;vertical-align:middle}
.lzp-btn{display:inline-flex;align-items:center;gap:5px;border:1.5px solid #0284c7;background:#fff;color:#0369a1;border-radius:7px;padding:7px 13px;font-size:.9rem;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;transition:all .15s}
.lzp-btn:hover{background:#e0f2fe}
.lzp-btn.has{background:#0284c7;color:#fff}
.lzp-btn.has:hover{background:#0369a1}
.lzp-badge{background:rgba(255,255,255,.25);padding:0 6px;border-radius:999px;font-size:.76rem}
.lzp-menu{display:none;position:absolute;top:calc(100% + 4px);right:0;z-index:950;min-width:340px;max-width:410px;max-height:min(76vh,520px);overflow-y:auto;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 30px rgba(15,23,42,.2);padding:8px 0;text-align:left}
.lzp-menu.align-left{right:auto;left:0}
.lzp-wrap.open .lzp-menu{display:block}
.lzp-menu-hd{padding:6px 14px 8px;font-size:.82rem;color:#475569;border-bottom:1px solid #e2e8f0;font-weight:700}
.lzp-menu-item{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:9px 14px;border-bottom:1px solid #f1f5f9}
.lzp-menu-item:hover{background:#f8fafc}
.lzp-tpl-main{min-width:0;cursor:pointer}
.lzp-tpl-title{font-size:.92rem;font-weight:700;color:#0f172a;display:flex;align-items:center;gap:6px;flex-wrap:wrap;line-height:1.35}
.lzp-tpl-sub{font-size:.77rem;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lzp-star{display:inline-block;background:#fef3c7;color:#92400e;font-size:.7rem;padding:1px 6px;border-radius:999px;font-weight:700}
.lzp-mini-acts{display:flex;gap:5px;flex-wrap:wrap}
.lzp-mini-btn{border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:5px;padding:3px 9px;font-size:.76rem;font-weight:700;cursor:pointer;font-family:inherit}
.lzp-mini-btn:hover{border-color:#0284c7;color:#0369a1;background:#f0f9ff}
.lzp-mini-btn.pri{background:#0284c7;border-color:#0284c7;color:#fff}
.lzp-mini-btn.del:hover{border-color:#dc2626;color:#dc2626;background:#fef2f2}
.lzp-menu-act{display:block;width:100%;text-align:left;border:none;background:none;padding:9px 14px;font-size:.88rem;font-weight:700;cursor:pointer;font-family:inherit;color:#0369a1}
.lzp-menu-act:hover{background:#f0f9ff}
.lzp-menu-act.primary-run{background:#eef8ff;color:#0369a1;border-bottom:1px solid #bae6fd}
.lzp-menu-act.primary-run:hover{background:#dbeafe}
.lzp-mask{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2600;display:flex;align-items:center;justify-content:center;padding:14px}
.lzp-modal{background:#fff;border-radius:12px;max-width:860px;width:100%;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 16px 46px rgba(15,23,42,.35);font-family:"Microsoft JhengHei","PingFang TC",sans-serif;color:#1e293b}
.lzp-modal h3{margin:0;padding:14px 20px;border-bottom:2px solid #0284c7;font-size:1.1rem;color:#0369a1;display:flex;justify-content:space-between;align-items:center;gap:10px}
.lzp-body{padding:16px 20px;overflow:auto;font-size:.92rem;line-height:1.55}
.lzp-foot{padding:12px 20px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap}
.lzp-foot button{padding:8px 18px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-weight:700;font-size:.9rem;font-family:inherit;color:#334155}
.lzp-foot button:hover{background:#f1f5f9}
.lzp-foot button.pri{background:#0284c7;border-color:#0284c7;color:#fff}
.lzp-foot button.pri:hover{background:#0369a1}
.lzp-foot button.grn{background:#15803d;border-color:#15803d;color:#fff}
.lzp-sec{font-weight:700;margin:14px 0 6px;color:#0369a1;font-size:.96rem;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.lzp-tbl{width:100%;border-collapse:collapse;font-size:.88rem}
.lzp-tbl th{background:#f1f5f9;padding:7px 8px;text-align:left;border-bottom:1px solid #cbd5e1;white-space:nowrap}
.lzp-tbl td{border-bottom:1px solid #f1f5f9;padding:6px 8px;vertical-align:middle}
.lzp-tbl tr.hit td{background:#f0fdf4}
.lzp-tbl select,.lzp-tbl input[type=text]{width:100%;padding:5px 7px;border:1px solid #cbd5e1;border-radius:5px;font-family:inherit;font-size:.88rem}
.lzp-note{background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 12px;font-size:.86rem;color:#075985;margin-bottom:10px;line-height:1.6}
.lzp-warn{background:#fffbeb;border-color:#fde68a;color:#92400e}
.lzp-ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}
.lzp-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.lzp-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid #bae6fd;background:#fff;color:#0369a1;font-size:.83rem;font-weight:700;cursor:pointer;font-family:inherit}
.lzp-chip:hover{background:#0284c7;color:#fff;border-color:#0284c7}
.lzp-chip code{font-family:Consolas,monospace;font-size:.78rem;opacity:.85}
.lzp-row-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.lzp-row-grid label{display:flex;flex-direction:column;gap:4px;font-weight:700;font-size:.88rem;color:#334155}
.lzp-row-grid input{padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:.92rem;font-family:inherit}
.lzp-pick-list{max-height:42vh;overflow:auto;border:1px solid #cbd5e1;border-radius:8px;margin-top:8px}
.lzp-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:3200;background:#0f766e;color:#fff;padding:10px 20px;border-radius:9px;font-weight:700;font-size:.92rem;box-shadow:0 8px 24px rgba(15,23,42,.28);display:none;max-width:92vw}
.lzp-toast.err{background:#dc2626}
@media (max-width:680px){.lzp-row-grid{grid-template-columns:1fr}}
@media print{.lzp-wrap,.lzp-mask,.lzp-toast{display:none!important}}`;

  let toastEl = null, toastT = null;
  function toast(msg, err) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'lzp-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.toggle('err', !!err);
    toastEl.style.display = 'block';
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.style.display = 'none'; }, err ? 7500 : 3500);
  }
  function injectCss() {
    if (document.getElementById('lzp-css')) return;
    const s = document.createElement('style');
    s.id = 'lzp-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  function h(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function fmtTime(s) {
    try {
      const d = new Date(s);
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch (e) { return ''; }
  }
  function copyText(txt, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(msg || `已複製：${txt}`)).catch(() => fallbackCopy(txt, msg));
    } else {
      fallbackCopy(txt, msg);
    }
  }
  function fallbackCopy(txt, msg) {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(msg || `已複製：${txt}`); } catch (e) {}
    ta.remove();
  }

  function updateButtonBadge(d) {
    if (!d.btn) return;
    const list = d.tpls || [];
    d.btn.classList.toggle('has', list.length > 0);
    d.btn.innerHTML = list.length > 0
      ? `📄 套印 <span class="lzp-badge">${list.length}</span>`
      : '📄 套印';
    d.btn.title = list.length > 0
      ? `此頁已設定 ${list.length} 份套印範本（點此套印或管理）`
      : '上傳這頁專屬的 Word／Excel 範本並設為預設套印';
  }

  function mountButton(key) {
    const d = defs[key];
    if (d.btn) return;
    const wrap = h('span', 'lzp-wrap');
    const btn = h('button', 'lzp-btn', '📄 套印');
    btn.type = 'button';
    const menu = h('div', 'lzp-menu' + (d.align === 'left' ? ' align-left' : ''));
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    d.btn = btn;
    d.wrap = wrap;
    if (d.el) {
      d.el.parentNode.insertBefore(wrap, d.el);
      menu.classList.add('align-left');
    } else {
      const m = typeof d.mount === 'string' ? document.querySelector(d.mount) : d.mount;
      if (!m) return;
      m.appendChild(wrap);
    }
    btn.addEventListener('click', async ev => {
      ev.stopPropagation();
      const was = wrap.classList.contains('open');
      closeMenus();
      if (was) return;
      await renderMenu(key, menu);
      // 防止選單超出左邊界
      const rect = btn.getBoundingClientRect();
      if (rect.right < 320) menu.classList.add('align-left');
      wrap.classList.add('open');
    });
    loadTemplatesForKey(key).then(list => {
      d.tpls = list;
      updateButtonBadge(d);
    });
  }

  function closeMenus() { document.querySelectorAll('.lzp-wrap.open').forEach(w => w.classList.remove('open')); }
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.lzp-wrap')) closeMenus(); });

  async function renderMenu(key, menu) {
    const d = defs[key];
    d.tpls = await loadTemplatesForKey(key);
    updateButtonBadge(d);
    menu.innerHTML = '';
    menu.appendChild(h('div', 'lzp-menu-hd', `📄 ${esc(d.title)}｜套印範本`));

    const defTpl = d.tpls.find(tplIsDefault) || d.tpls[0] || null;
    if (defTpl) {
      const quick = h('button', 'lzp-menu-act primary-run', `⚡ 一鍵套印：${esc(tplDisplayTitle(defTpl))}（${defTpl.file_type === 'xlsx' ? 'Excel' : 'Word'}）`);
      quick.type = 'button';
      quick.onclick = () => { closeMenus(); openRunForTemplate(key, defTpl); };
      menu.appendChild(quick);
    }

    if (d.tpls.length) {
      d.tpls.forEach(t => {
        const isDef = t.id === (defTpl && defTpl.id);
        const row = h('div', 'lzp-menu-item');
        const main = h('div', 'lzp-tpl-main', `
          <div class="lzp-tpl-title">
            <span>${esc(tplDisplayTitle(t))}</span>
            ${isDef ? '<span class="lzp-star">預設</span>' : ''}
          </div>
          <div class="lzp-tpl-sub">${t.file_type === 'xlsx' ? 'Excel' : 'Word'}・${esc(t.file_name || '')}・${esc(fmtTime(t.updated_at))}</div>
        `);
        main.onclick = () => { closeMenus(); openRunForTemplate(key, t); };

        const acts = h('div', 'lzp-mini-acts');
        const bRun = h('button', 'lzp-mini-btn pri', '套印');
        bRun.type = 'button';
        bRun.onclick = (e) => { e.stopPropagation(); closeMenus(); openRunForTemplate(key, t); };
        acts.appendChild(bRun);

        if (!isDef) {
          const bDef = h('button', 'lzp-mini-btn', '設預設');
          bDef.type = 'button';
          bDef.onclick = async (e) => {
            e.stopPropagation();
            await setDefaultTemplate(key, t.id);
            await renderMenu(key, menu);
            toast(`已將「${tplDisplayTitle(t)}」設為預設套印範本`);
          };
          acts.appendChild(bDef);
        }

        const bDl = h('button', 'lzp-mini-btn', '下載原檔');
        bDl.type = 'button';
        bDl.title = '下載已插入變數的範本檔，可在 Word／Excel 微調排版後再重傳';
        bDl.onclick = (e) => {
          e.stopPropagation();
          closeMenus();
          downloadBlob(b64ToBytes(t.file_base64), t.file_name || `${safeName(tplDisplayTitle(t))}.${t.file_type}`, mimeOf(t.file_type));
        };
        acts.appendChild(bDl);

        const bUp = h('button', 'lzp-mini-btn', '換檔');
        bUp.type = 'button';
        bUp.title = '上傳修改後的新版 Word／Excel 取代這份範本';
        bUp.onclick = (e) => { e.stopPropagation(); closeMenus(); pickFile(key, t); };
        acts.appendChild(bUp);

        const bDel = h('button', 'lzp-mini-btn del', '刪');
        bDel.type = 'button';
        bDel.onclick = async (e) => {
          e.stopPropagation();
          if (!confirm(`確定刪除「${tplDisplayTitle(t)}」這份套印範本嗎？`)) return;
          await deleteTemplateById(key, t.id);
          await renderMenu(key, menu);
          toast('已刪除範本');
        };
        acts.appendChild(bDel);

        row.appendChild(main);
        row.appendChild(acts);
        menu.appendChild(row);
      });
    } else {
      menu.appendChild(h('div', 'lzp-menu-item', '<span style="font-size:.84rem;color:#64748b;">這頁還沒設定範本，點下方即可上傳 Word／Excel。</span>'));
    }

    // 頁面有提供「已放好變數的範本」時，可先下載，改好版面再上傳
    if (d.sampleUrl) {
      const bSample = h('button', 'lzp-menu-act', '⬇️ 下載範本（已放好變數）');
      bSample.type = 'button';
      bSample.title = '下載已放好變數的 Word 範本，可直接上傳使用，或先在 Word 調整版面再上傳';
      bSample.onclick = async () => {
        closeMenus();
        try {
          const res = await fetch(encodeURI(d.sampleUrl), { cache: 'no-cache' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const bytes = new Uint8Array(await res.arrayBuffer());
          downloadBlob(bytes, d.sampleName || d.sampleUrl.split('/').pop(), mimeOf(detectType(d.sampleUrl) || 'docx'));
        } catch (e) {
          toast('下載範本失敗：' + (e.message || e), true);
        }
      };
      menu.appendChild(bSample);
    }

    const bAdd = h('button', 'lzp-menu-act', '➕ 上傳 Word／Excel 新增套印範本');
    bAdd.type = 'button';
    bAdd.onclick = () => { closeMenus(); pickFile(key, null); };
    menu.appendChild(bAdd);

    if (!d.hideFieldsHelper) {
      const bHelper = h('button', 'lzp-menu-act', '🏷️ 查看本頁欄位變數（一鍵複製貼進文件）');
      bHelper.type = 'button';
      bHelper.onclick = () => { closeMenus(); openFieldsHelper(key); };
      menu.appendChild(bHelper);
    }
  }

  function pickFile(key, replaceTpl) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.docx,.xlsx';
    inp.onchange = () => { if (inp.files[0]) onFile(key, inp.files[0], replaceTpl); };
    inp.click();
  }

  async function onFile(key, file, replaceTpl) {
    const type = detectType(file.name);
    if (!type) {
      toast('目前支援新版 Word（.docx）與 Excel（.xlsx）；舊版 .doc／.xls 請先另存新檔再上傳', true);
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const data = currentData(key);
      if (!data.fields.length && !data.recordFields.length) {
        toast('這頁目前讀不到欄位，請先確認畫面有顯示資料表再上傳', true);
        return;
      }
      const an = await analyzeTemplate(bytes, type, data);
      showUploadWizard(key, file.name, type, bytes, an, data, replaceTpl);
    } catch (e) {
      console.error(e);
      toast('讀取檔案失敗：' + (e.message || e), true);
    }
  }

  function optionsHtml(fields, sel, noneText) {
    return `<option value="">${noneText || '（不填入，維持原樣）'}</option>` +
      fields.map(f => `<option value="${esc(f.col)}"${f.col === sel ? ' selected' : ''}>${esc(f.label)}</option>`).join('');
  }

  function showUploadWizard(key, fileName, type, bytes, an, data, replaceTpl) {
    const d = defs[key];
    const mask = h('div', 'lzp-mask');
    const modal = h('div', 'lzp-modal');
    mask.appendChild(modal);

    const sampleRec = data.record || (data.rows && data.rows[0]) || {};
    const defaultTitle = replaceTpl ? tplDisplayTitle(replaceTpl) : fileName.replace(/\.[^.]+$/, '');
    const matchedN = (an.repeats || []).filter(r => r.enabled !== false).reduce((s, r) => s + r.cols.filter(c => c.field).length, 0)
      + (an.slots || []).filter(s => s.field).length
      + (an.tokens || []).filter(t => t.field).length;

    let body = `
      <div class="lzp-note lzp-ok">
        檔案：<b>${esc(fileName)}</b>（${type === 'xlsx' ? 'Excel' : 'Word'}）｜已自動比對「${esc(d.title)}」欄位共 <b>${matchedN}</b> 處。<br>
        儲存時系統會<b>完整保留你原檔的字型、框線、欄寬與頁邊距</b>，只把選好的欄位變數插入對應位置。
      </div>
      <div class="lzp-row-grid">
        <label>這份套印範本的名稱
          <input type="text" id="lzpTplTitle" value="${esc(defaultTitle)}" placeholder="例如：個案基本資料表、核銷明細表">
        </label>
        <label style="justify-content:center;">
          <span style="display:inline-flex;align-items:center;gap:6px;margin-top:18px;cursor:pointer;">
            <input type="checkbox" id="lzpIsDef" ${(!d.tpls || !d.tpls.length || (replaceTpl && tplIsDefault(replaceTpl))) ? 'checked' : ''} style="width:17px;height:17px;">
            設為「${esc(d.title)}」的預設套印範本
          </span>
        </label>
      </div>
    `;

    if (an.tokens && an.tokens.length) {
      body += `<div class="lzp-sec">檔案內原本已放好的變數（會完整保留，也可在此修改對應）</div>
        <table class="lzp-tbl"><thead><tr><th>原本變數</th><th>對應欄位</th><th>日期／數字格式</th></tr></thead><tbody>`;
      an.tokens.forEach((tk, i) => {
        const allF = an.rowFields.map(f => ({ col: 'r.' + f.col, label: '明細列・' + f.label })).concat(an.slotFields);
        const hasOpt = allF.some(f => f.col === tk.field);
        const extra = hasOpt ? [] : [{ col: tk.field, label: `保留原變數（${tk.field}）` }];
        body += `<tr class="hit">
          <td><code>{{${esc(tk.token)}}}</code><div style="font-size:.76rem;color:#64748b">${esc(tk.loc)}</div></td>
          <td><select data-tk="${i}">${optionsHtml(extra.concat(allF), tk.field, '（移除此變數）')}</select></td>
          <td><select data-tkf="${i}">${FORMATS.map(f => `<option value="${f.v}"${f.v === tk.fmt ? ' selected' : ''}>${f.label}</option>`).join('')}</select></td>
        </tr>`;
      });
      body += '</tbody></table>';
    }

    if (an.repeats && an.repeats.length) {
      an.repeats.forEach((rp, i) => {
        body += `
          <div class="lzp-sec">
            <span>明細表格：${esc(rp.loc)}</span>
            <label style="font-size:.82rem;font-weight:normal;color:#334155;cursor:pointer;">
              <input type="checkbox" data-rpon="${i}" ${rp.enabled !== false ? 'checked' : ''}> 啟用明細列自動往下複製（適合清冊／核銷明細）
            </label>
          </div>
          <table class="lzp-tbl"><thead><tr><th>文件表頭</th><th>下方欄位自動填入</th><th>格式</th></tr></thead><tbody>`;
        rp.cols.forEach((c, j) => {
          body += `<tr class="${c.field ? 'hit' : ''}">
            <td>表頭「<b>${esc(c.label)}</b>」下方</td>
            <td><select data-rp="${i}" data-c="${j}">${optionsHtml(an.rowFields, c.field)}</select></td>
            <td><select data-rpf="${i}" data-c="${j}">${FORMATS.map(f => `<option value="${f.v}"${f.v === c.fmt ? ' selected' : ''}>${f.label}</option>`).join('')}</select></td>
          </tr>`;
        });
        body += '</tbody></table>';
      });
    }

    if (an.slots && an.slots.length) {
      body += `<div class="lzp-sec">單一欄位位置（姓名、日期、地址、合計等）</div>
        <table class="lzp-tbl"><thead><tr><th style="width:26%">文件中的文字</th><th style="width:34%">要填入的欄位</th><th style="width:20%">試填預覽</th><th style="width:20%">填入位置／格式</th></tr></thead><tbody>`;
      an.slots.forEach((s, i) => {
        const pv = s.field ? resolve(s.field + (s.fmt && s.fmt !== 'raw' ? '|' + s.fmt : ''), { rec: sampleRec, rows: data.rows || [], row: sampleRec }) : '';
        const kindSel = s.kinds && s.kinds.length > 1
          ? `<select data-slk="${i}" style="margin-bottom:4px;">${s.kinds.map(k => `<option value="${k}"${k === s.kind ? ' selected' : ''}>${KIND_LABEL[k]}</option>`).join('')}</select>`
          : '';
        body += `<tr class="${s.field ? 'hit' : ''}" id="lzp_sl_tr_${i}">
          <td><b>${esc(s.label)}</b><div style="font-size:.75rem;color:#64748b">${esc(s.loc)}</div></td>
          <td><select data-sl="${i}">${optionsHtml(an.slotFields, s.field)}</select></td>
          <td id="lzp_sl_pv_${i}" style="color:#0f766e;font-weight:700;font-size:.84rem;">${esc(String(pv).slice(0, 26))}</td>
          <td>${kindSel}<select data-slf="${i}">${FORMATS.map(f => `<option value="${f.v}"${f.v === s.fmt ? ' selected' : ''}>${f.label}</option>`).join('')}</select></td>
        </tr>`;
      });
      body += '</tbody></table>';
    }

    if (!an.repeats.length && !an.slots.length && !an.tokens.length) {
      body += `<div class="lzp-note lzp-warn">
        系統在這份檔案裡沒有自動找到空白填寫格或表頭。<br>
        建議做法：點下方 <b>「查看本頁欄位變數」</b> 一鍵複製像 <code>{{${esc((an.slotFields[0] || {}).col || '姓名')}}}</code> 這樣的變數，貼進你的 Word／Excel 指定位置後重新上傳，即可 100% 精準套印不跑版！
      </div>`;
    }

    modal.innerHTML = `
      <h3><span>📤 ${replaceTpl ? '更新' : '新增'}套印範本：${esc(d.title)}</span><button type="button" data-x="cancel" style="border:none;background:#e2e8f0;padding:4px 10px;border-radius:6px;cursor:pointer;font-weight:700;">✕</button></h3>
      <div class="lzp-body">${body}</div>
      <div class="lzp-foot">
        <button type="button" data-x="dlvars" title="先下載插好變數的範本到電腦，打開確認排版沒問題">⬇ 下載插好變數的範本</button>
        <button type="button" data-x="cancel">取消</button>
        <button type="button" class="pri" data-x="save">💾 儲存套印範本</button>
      </div>`;
    document.body.appendChild(mask);

    const refreshPreview = (i) => {
      const s = an.slots[i];
      const tr = modal.querySelector('#lzp_sl_tr_' + i);
      const pvEl = modal.querySelector('#lzp_sl_pv_' + i);
      if (tr) tr.classList.toggle('hit', !!s.field);
      if (pvEl) {
        const pv = s.field ? resolve(s.field + (s.fmt && s.fmt !== 'raw' ? '|' + s.fmt : ''), { rec: sampleRec, rows: data.rows || [], row: sampleRec }) : '';
        pvEl.textContent = String(pv).slice(0, 26);
      }
    };

    modal.querySelectorAll('select[data-tk]').forEach(s => s.onchange = () => { an.tokens[+s.dataset.tk].field = s.value; });
    modal.querySelectorAll('select[data-tkf]').forEach(s => s.onchange = () => { an.tokens[+s.dataset.tkf].fmt = s.value; });
    modal.querySelectorAll('input[data-rpon]').forEach(cb => cb.onchange = () => { an.repeats[+cb.dataset.rpon].enabled = cb.checked; });
    modal.querySelectorAll('select[data-rp]').forEach(s => s.onchange = () => { an.repeats[+s.dataset.rp].cols[+s.dataset.c].field = s.value; });
    modal.querySelectorAll('select[data-rpf]').forEach(s => s.onchange = () => { an.repeats[+s.dataset.rpf].cols[+s.dataset.c].fmt = s.value; });
    modal.querySelectorAll('select[data-sl]').forEach(s => s.onchange = () => {
      const idx = +s.dataset.sl;
      an.slots[idx].field = s.value;
      const f = an.slotFields.find(x => x.col === s.value);
      an.slots[idx].fmt = f ? defaultFmt(f.label, sampleRec[f.col]) : 'raw';
      const fs = modal.querySelector(`select[data-slf="${idx}"]`);
      if (fs) fs.value = an.slots[idx].fmt;
      refreshPreview(idx);
    });
    modal.querySelectorAll('select[data-slk]').forEach(s => s.onchange = () => { an.slots[+s.dataset.slk].kind = s.value; });
    modal.querySelectorAll('select[data-slf]').forEach(s => s.onchange = () => {
      const idx = +s.dataset.slf;
      an.slots[idx].fmt = s.value;
      refreshPreview(idx);
    });

    const close = () => mask.remove();
    modal.querySelectorAll('[data-x=cancel]').forEach(b => b.onclick = close);
    mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });

    modal.querySelector('[data-x=dlvars]').onclick = async () => {
      try {
        const b64 = await buildTemplate(bytes, type, an);
        const title = (modal.querySelector('#lzpTplTitle').value || defaultTitle).trim();
        downloadBlob(b64ToBytes(b64), `${safeName(title)}_含套印變數.${type}`, mimeOf(type));
        toast('已下載含變數範本，你可用 Word／Excel 確認或微調後再上傳');
      } catch (e) { toast('產生範本失敗：' + (e.message || e), true); }
    };

    modal.querySelector('[data-x=save]').onclick = async () => {
      const saveBtn = modal.querySelector('[data-x=save]');
      saveBtn.disabled = true;
      saveBtn.textContent = '儲存中...';
      try {
        const b64 = await buildTemplate(bytes, type, an);
        const tplTitle = (modal.querySelector('#lzpTplTitle').value || defaultTitle).trim() || defaultTitle;
        const isDef = modal.querySelector('#lzpIsDef').checked;
        const hasRowRepeat = an.alreadyRow || (an.repeats || []).some(r => r.enabled !== false && r.cols.some(c => c.field));
        const rec = {
          id: replaceTpl ? replaceTpl.id : uuid(),
          file_name: fileName,
          file_type: type,
          file_base64: b64,
          data_source: {
            key,
            title: d.title,
            page_file: d.pageFile || decodeURIComponent(location.pathname.split('/').pop() || ''),
            page_section: d.section || '',
            tpl_title: tplTitle,
            is_default: isDef,
            has_row_repeat: hasRowRepeat,
            mode: d.mode || 'table'
          },
          mappings: (an.repeats || []).filter(r => r.enabled !== false).map(r => ({ loc: r.loc, cols: r.cols.filter(c => c.field).map(c => c.label + '→' + c.field) }))
            .concat((an.slots || []).filter(s => s.field).map(s => ({ label: s.label, field: s.field })))
            .concat((an.tokens || []).filter(t => t.field).map(t => ({ label: t.label, field: t.field }))),
          sort_order: 0
        };
        const where = await saveTemplateRec(key, rec, isDef);
        d.tpls = await loadTemplatesForKey(key);
        updateButtonBadge(d);
        close();
        toast(where === 'cloud'
          ? `✅ 已儲存範本「${tplTitle}」${isDef ? '（已設為本頁預設）' : ''}`
          : `✅ 已暫存範本「${tplTitle}」於本機`);
      } catch (e) {
        toast('儲存失敗：' + (e.message || e), true);
        saveBtn.disabled = false;
        saveBtn.textContent = '💾 儲存套印範本';
      }
    };
  }

  // 本頁可用變數小幫手（一鍵複製貼進自己的 Word／Excel，保證 100% 照原檔排版）
  function openFieldsHelper(key) {
    const d = defs[key];
    const data = currentData(key);
    const mask = h('div', 'lzp-mask');
    const modal = h('div', 'lzp-modal');
    mask.appendChild(modal);

    const recFields = (data.recordFields && data.recordFields.length) ? data.recordFields : data.fields;
    const isRecords = data.mode === 'records';

    const chipBtn = (label, code) =>
      `<button type="button" class="lzp-chip" data-copy="${esc(code)}">${esc(label)} <code>${esc(code)}</code></button>`;

    let body = `
      <div class="lzp-note lzp-ok">
        <b>想要 100% 完全不跑版的最高技巧：</b><br>
        直接在你自己原本的 Word 或 Excel 裡，把下面想要的欄位代碼貼到想印出資料的位置，調好你要的字體大小與對齊後存檔，再點「上傳 Word／Excel 新增套印範本」即可！
      </div>`;

    if (recFields.length) {
      body += `<div class="lzp-sec">${isRecords ? '單筆資料欄位（點一下直接複製）' : '表頭／單筆欄位（點一下直接複製）'}</div>
        <div class="lzp-chips">${recFields.map(f => chipBtn(f.label, `{{${f.col}}}`)).join('')}</div>`;
    }
    if (data.fields.length) {
      body += `<div class="lzp-sec">多筆清冊／明細表格列用（貼在表格資料列，會自動依筆數往下複製）</div>
        <div class="lzp-chips">${data.fields.map(f => chipBtn(f.label, `{{r.${f.col}}}`)).join('')}</div>`;
    }
    body += `<div class="lzp-sec">系統日期與常用格式小提示</div>
      <div class="lzp-chips">
        ${SYS_FIELDS.map(f => chipBtn(f.label, `{{${f.col}}}`)).join('')}
        ${chipBtn('資料總筆數', '{{count}}')}
      </div>
      <div class="lzp-note" style="margin-top:12px;">
        ・日期想轉成民國年：在變數後面加 <code>|roc_cn</code>（變成 115年1月5日）或 <code>|roc_slash</code>（變成 115/01/05）<br>
        ・金額想加千分位逗號：在變數後面加 <code>|thousands</code>（變成 12,500）
      </div>`;

    modal.innerHTML = `
      <h3><span>🏷️ 「${esc(d.title)}」可用套印變數</span><button type="button" data-x="close" style="border:none;background:#e2e8f0;padding:4px 10px;border-radius:6px;cursor:pointer;font-weight:700;">✕</button></h3>
      <div class="lzp-body">${body}</div>
      <div class="lzp-foot"><button type="button" class="pri" data-x="close">關閉</button></div>`;
    document.body.appendChild(mask);

    modal.querySelectorAll('[data-copy]').forEach(btn => {
      btn.onclick = () => copyText(btn.getAttribute('data-copy'), `已複製變數 ${btn.getAttribute('data-copy')}，可直接貼到 Word／Excel`);
    });
    const close = () => mask.remove();
    modal.querySelectorAll('[data-x=close]').forEach(b => b.onclick = close);
    mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
  }

  // 執行套印（自動依頁面模式決定：直接下載明細表，或讓使用者勾選單筆／多筆合併一人一頁 Word）
  async function openRunForTemplate(key, tpl) {
    const d = defs[key];
    const data = currentData(key);
    const hasRowRepeat = !!(tpl.data_source && tpl.data_source.has_row_repeat);

    // 報表表格模式，或範本本身是清冊明細表：直接套印目前清單並下載
    if (data.mode !== 'records' || hasRowRepeat) {
      try {
        if (!data.rows.length && !data.record) toast('目前畫面沒有資料，仍會輸出空白範本');
        const out = await fillTemplate(tpl.file_base64, tpl.file_type, data);
        const n = new Date();
        const stamp = `${n.getFullYear() - 1911}${String(n.getMonth() + 1).padStart(2, '0')}${String(n.getDate()).padStart(2, '0')}`;
        const fname = `${safeName(tplDisplayTitle(tpl))}_${stamp}.${tpl.file_type}`;
        if (tpl.file_type === 'docx') { showOutputChoice(out, fname, tpl); return; }
        downloadBlob(out, fname, mimeOf(tpl.file_type));
        toast(`✅ 已套印並下載「${tplDisplayTitle(tpl)}」`);
      } catch (e) {
        console.error(e);
        toast('套印失敗：' + (e.message || e), true);
      }
      return;
    }

    // 資料分頁單筆／批次模式：彈出勾選視窗（支援直接印目前這筆、勾選多筆合併 1 份 Word 一人一頁）
    showRecordsRunModal(d, tpl, data);
  }

  // Word 套印完成後讓使用者選：照 Word 版面直接列印／下載 Word／另存 PDF
  function showOutputChoice(bytes, fname, tpl) {
    const mask = h('div', 'lzp-mask');
    const modal = h('div', 'lzp-modal');
    modal.style.maxWidth = '460px';
    mask.appendChild(modal);
    const btnCss = 'display:block;width:100%;margin:8px 0;padding:11px 14px;font-size:1rem;font-weight:700;border-radius:8px;cursor:pointer;font-family:inherit;';
    modal.innerHTML = `
      <h3><span>✅ 已套印好：${esc(tplDisplayTitle(tpl))}</span><button type="button" data-x="close" style="border:none;background:#e2e8f0;padding:4px 10px;border-radius:6px;cursor:pointer;font-weight:700;">✕</button></h3>
      <div class="lzp-body">
        <button type="button" data-out="print" style="${btnCss}border:none;background:#0284c7;color:#fff;">🖨️ 直接列印（照 Word 版面）</button>
        <button type="button" data-out="docx" style="${btnCss}border:1.5px solid #0284c7;background:#fff;color:#0369a1;">⬇️ 下載 Word 檔</button>
        <button type="button" data-out="pdf" style="${btnCss}border:1.5px solid #cbd5e1;background:#fff;color:#334155;">📄 另存 PDF</button>
      </div>`;
    document.body.appendChild(mask);
    const close = () => mask.remove();
    modal.querySelectorAll('[data-x=close]').forEach(b => b.onclick = close);
    mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
    const blob = new Blob([bytes], { type: mimeOf('docx') });
    modal.querySelectorAll('[data-out]').forEach(b => {
      b.onclick = async () => {
        const mode = b.getAttribute('data-out');
        close();
        try {
          if (mode === 'docx') {
            downloadBlob(bytes, fname, mimeOf('docx'));
            toast(`✅ 已下載「${fname}」`);
          } else {
            toast(mode === 'pdf' ? '正在產生 PDF…' : '正在準備列印…');
            await printDocx(blob, { mode, filename: fname.replace(/\.docx$/i, '.pdf') });
          }
        } catch (e) {
          console.error(e);
          toast((mode === 'docx' ? '下載' : mode === 'pdf' ? '另存 PDF' : '列印') + '失敗：' + (e.message || e), true);
        }
      };
    });
  }

  function showRecordsRunModal(d, tpl, data) {
    const rows = data.rows || [];
    const curRec = data.record || null;
    const cols = (d.pickerCols && d.pickerCols.length ? d.pickerCols : data.fields.slice(0, 5));
    const selected = new Set();
    if (curRec) {
      const idx = rows.findIndex(r => (r.id !== undefined && r.id === curRec.id) || r === curRec);
      if (idx >= 0) selected.add(idx);
    }

    const mask = h('div', 'lzp-mask');
    const modal = h('div', 'lzp-modal');
    mask.appendChild(modal);

    const curRecName = curRec ? (curRec.姓名 || curRec.name || curRec.據點編號 || curRec.編號 || '目前這一筆') : '';

    modal.innerHTML = `
      <h3><span>🖨️ 套印：${esc(tplDisplayTitle(tpl))}</span><button type="button" data-x="close" style="border:none;background:#e2e8f0;padding:4px 10px;border-radius:6px;cursor:pointer;font-weight:700;">✕</button></h3>
      <div class="lzp-body">
        ${curRec ? `<div class="lzp-note lzp-ok" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span>目前正開啟：<b>${esc(curRecName)}</b></span>
          <button type="button" class="lzp-mini-btn pri" id="lzpRunCurrentBtn" style="padding:6px 14px;font-size:.88rem;">⚡ 直接套印目前這一筆</button>
        </div>` : ''}
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="text" id="lzpPickSearch" placeholder="🔍 搜尋姓名、編號、電話..." style="flex:1;min-width:200px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-family:inherit;">
          <button type="button" class="lzp-mini-btn" id="lzpSelAll" style="padding:6px 10px;font-size:.84rem;">全選目前清單</button>
          <button type="button" class="lzp-mini-btn" id="lzpSelNone" style="padding:6px 10px;font-size:.84rem;">全不選</button>
          <span id="lzpPickCount" style="font-size:.85rem;color:#475569;font-weight:700;"></span>
        </div>
        <div class="lzp-pick-list">
          <table class="lzp-tbl">
            <thead><tr><th style="width:36px;">選</th>${cols.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
            <tbody id="lzpPickBody"></tbody>
          </table>
        </div>
        ${tpl.file_type === 'docx' ? `
        <div style="margin-top:12px;display:flex;gap:14px;flex-wrap:wrap;align-items:center;background:#f8fafc;padding:9px 12px;border-radius:8px;border:1px solid #e2e8f0;">
          <b>勾選多筆時的下載方式：</b>
          <label style="cursor:pointer;"><input type="radio" name="lzpMergeMode" value="merged" checked> 📘 合併成 1 份 Word 檔（一人一頁，直接一次列印）</label>
          <label style="cursor:pointer;"><input type="radio" name="lzpMergeMode" value="zip"> 📦 每筆各自存成獨立檔案（打包 .zip）</label>
        </div>` : `<div class="lzp-note" style="margin-top:10px;">Excel 單筆範本勾選多筆時，會為每筆各產生一份 Excel 並打包成 .zip 下載。</div>`}
      </div>
      <div class="lzp-foot">
        <button type="button" data-x="close">取消</button>
        <button type="button" class="pri" id="lzpRunBatchBtn">📥 產生並下載套印檔</button>
      </div>`;
    document.body.appendChild(mask);

    const filteredIdx = () => {
      const q = modal.querySelector('#lzpPickSearch').value.trim().toLowerCase();
      if (!q) return rows.map((_, i) => i);
      return rows.map((_, i) => i).filter(i =>
        Object.values(rows[i]).some(v => String(v == null ? '' : v).toLowerCase().includes(q))
      );
    };

    const renderList = () => {
      const idxs = filteredIdx();
      const tbody = modal.querySelector('#lzpPickBody');
      tbody.innerHTML = idxs.length ? idxs.map(i => {
        const r = rows[i];
        return `<tr class="${selected.has(i) ? 'hit' : ''}">
          <td><input type="checkbox" data-i="${i}" ${selected.has(i) ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;"></td>
          ${cols.map(c => `<td>${esc(formatValue(r[c.col], 'raw'))}</td>`).join('')}
        </tr>`;
      }).join('') : `<tr><td colspan="${cols.length + 1}" style="text-align:center;color:#64748b;padding:18px;">查無符合資料</td></tr>`;
      modal.querySelector('#lzpPickCount').textContent = `共 ${rows.length} 筆，已勾選 ${selected.size} 筆`;
      tbody.querySelectorAll('input[data-i]').forEach(cb => {
        cb.onchange = () => {
          const idx = +cb.dataset.i;
          if (cb.checked) selected.add(idx); else selected.delete(idx);
          renderList();
        };
      });
    };
    renderList();

    modal.querySelector('#lzpPickSearch').oninput = renderList;
    modal.querySelector('#lzpSelAll').onclick = () => { filteredIdx().forEach(i => selected.add(i)); renderList(); };
    modal.querySelector('#lzpSelNone').onclick = () => { filteredIdx().forEach(i => selected.delete(i)); renderList(); };

    const close = () => mask.remove();
    modal.querySelectorAll('[data-x=close]').forEach(b => b.onclick = close);
    mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });

    const recLabel = (rec) => {
      const v = rec.姓名 || rec.name || rec.名稱 || rec.據點編號 || rec.編號 || '';
      return safeName(v || '資料');
    };

    const runRecords = async (picks) => {
      if (!picks.length) { toast('請先勾選至少一筆資料', true); return; }
      const btn = modal.querySelector('#lzpRunBatchBtn');
      btn.disabled = true;
      btn.textContent = '產生套印檔中...';
      try {
        const ext = tpl.file_type;
        const n = new Date();
        const stamp = `${n.getFullYear() - 1911}${String(n.getMonth() + 1).padStart(2, '0')}${String(n.getDate()).padStart(2, '0')}`;
        if (picks.length === 1) {
          const out = await fillTemplate(tpl.file_base64, ext, { record: picks[0], rows: picks });
          downloadBlob(out, `${safeName(tplDisplayTitle(tpl))}_${recLabel(picks[0])}_${stamp}.${ext}`, mimeOf(ext));
        } else {
          const mergeRadio = modal.querySelector('input[name="lzpMergeMode"]:checked');
          const wantMerged = ext === 'docx' && (!mergeRadio || mergeRadio.value === 'merged');
          if (wantMerged) {
            const out = await fillDocxMerged(tpl.file_base64, picks);
            downloadBlob(out, `${safeName(tplDisplayTitle(tpl))}_合併${picks.length}份_${stamp}.docx`, mimeOf('docx'));
          } else {
            await ensureJSZip();
            const zip = new JSZip();
            const used = {};
            for (const rec of picks) {
              const out = await fillTemplate(tpl.file_base64, ext, { record: rec, rows: [rec] });
              let base = `${safeName(tplDisplayTitle(tpl))}_${recLabel(rec)}`;
              used[base] = (used[base] || 0) + 1;
              if (used[base] > 1) base += `_${used[base]}`;
              zip.file(`${base}.${ext}`, out);
            }
            const zbytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
            downloadBlob(zbytes, `${safeName(tplDisplayTitle(tpl))}_${picks.length}份_${stamp}.zip`, 'application/zip');
          }
        }
        close();
        toast(`✅ 已產生 ${picks.length} 筆套印檔並開始下載`);
      } catch (e) {
        console.error(e);
        toast('套印失敗：' + (e.message || e), true);
        btn.disabled = false;
        btn.textContent = '📥 產生並下載套印檔';
      }
    };

    const curBtn = modal.querySelector('#lzpRunCurrentBtn');
    if (curBtn && curRec) curBtn.onclick = () => runRecords([curRec]);
    modal.querySelector('#lzpRunBatchBtn').onclick = () => {
      const picks = [...selected].sort((a, b) => a - b).map(i => rows[i]);
      runRecords(picks);
    };
  }

  /* ======================= 九、對外介面與自動掃描 ======================= */
  function register(cfg) {
    if (!cfg || !cfg.key) return;
    injectCss();
    defs[cfg.key] = Object.assign({ title: cfg.key, mode: 'table' }, defs[cfg.key] || {}, cfg);
    mountButton(cfg.key);
  }
  function registerPage(cfg) {
    return register(Object.assign({ mode: 'records' }, cfg));
  }
  function scan() {
    document.querySelectorAll('table[data-print]').forEach(el => {
      const key = el.getAttribute('data-print');
      if (!key || (defs[key] && defs[key].el === el)) return;
      register({ key, title: el.getAttribute('data-print-title') || key, el });
    });
  }
  function boot() {
    if (document.body && document.body.getAttribute('data-lz-print') === 'off') return;
    injectCss();
    scan();
    setTimeout(scan, 1000);
    setTimeout(scan, 3000);
    if (window.MutationObserver) {
      let t = null;
      new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 400); })
        .observe(document.body, { childList: true, subtree: true });
    }
  }

  /* ======================= 九、固定公版表單（報表套印各分頁共用） =======================
   * 給「月報表套印中心、個案基本資料表套印、健康管理表套印」這類一頁有固定 Word 公版的分頁使用：
   *   LZ_PRINT.fixedForm({ key, title, defaultFile, mount, hint, check })
   *     - 在 mount 元素畫出「目前使用哪個範本＋上傳我的原始 Word 檔／下載目前範本／改回系統公版」
   *     - 上傳的檔案存雲端 print_templates（category = page_table、name = key），自動設為預設，換電腦也一樣
   *     - 報表套印總管會一起列出，可在那裡下載、刪除或切換預設
   *   LZ_PRINT.formBuffer(key)：取得目前預設範本（有上傳用上傳的，沒有就用網站上的系統公版）
   *   LZ_PRINT.printDocx(blob, { mode: 'print' | 'pdf', filename })：照 Word 原檔版面直接列印或另存 PDF
   */
  const fixedForms = {};
  function bytesToB64(u8) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }
  function loadScriptOnce(src, test) {
    if (test()) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => res();
      s.onerror = () => rej(new Error('無法載入列印元件，請檢查網路連線'));
      document.head.appendChild(s);
    });
  }
  async function fixedFormActive(key) {
    const list = await loadTemplatesForKey(key, CAT_PAGE);
    return list.find(tplIsDefault) || null;
  }
  async function formBuffer(key) {
    const f = fixedForms[key] || {};
    const tpl = await fixedFormActive(key);
    if (tpl && tpl.file_base64) return b64ToBytes(tpl.file_base64).buffer;
    if (f.defaultFile && location.protocol.startsWith('http')) {
      try {
        const res = await fetch(encodeURI(f.defaultFile) + '?v=' + Date.now(), { cache: 'no-store' });
        if (res.ok) return await res.arrayBuffer();
      } catch (e) {}
    }
    throw new Error(`還沒有「${f.title || key}」的 Word 範本，請先按「上傳我的原始 Word 檔」。`);
  }
  async function renderFixedForm(key) {
    const f = fixedForms[key];
    if (!f || !f.mountEl) return;
    const box = f.mountEl;
    box.classList.add('lzp-ff');
    box.innerHTML = '<span class="lzp-ff-status">讀取範本中…</span>';
    let tpl = null;
    try { tpl = await fixedFormActive(key); } catch (e) {}
    const status = tpl
      ? `目前使用：<b>您上傳的「${esc(tpl.file_name || f.title)}」</b>（${esc(fmtTime(tpl.updated_at))} 上傳，已設為預設）`
      : (f.defaultFile ? `目前使用：系統公版「${esc(f.defaultFile)}」` : '<b style="color:#b45309">尚未上傳範本</b>');
    box.innerHTML = `
      <div class="lzp-ff-status">${status}</div>
      <div class="lzp-ff-btns">
        <button type="button" class="lzp-ff-btn main" data-ff="up">上傳我的原始 Word 檔（設為預設）</button>
        <button type="button" class="lzp-ff-btn" data-ff="down">下載目前範本</button>
        ${tpl && f.defaultFile ? '<button type="button" class="lzp-ff-btn" data-ff="reset">改回系統公版</button>' : ''}
      </div>
      ${f.hint ? `<div class="lzp-ff-hint">${f.hint}</div>` : ''}
      ${f.lastMsg ? `<div class="lzp-ff-msg">${f.lastMsg}</div>` : ''}`;
    box.querySelector('[data-ff=up]').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.docx';
      inp.onchange = () => { if (inp.files && inp.files[0]) uploadFixedForm(key, inp.files[0]); };
      inp.click();
    };
    box.querySelector('[data-ff=down]').onclick = async () => {
      try {
        const buf = await formBuffer(key);
        downloadBlob(new Uint8Array(buf), (tpl && tpl.file_name) || f.defaultFile || (safeName(f.title) + '.docx'), mimeOf('docx'));
      } catch (e) { alert(e.message); }
    };
    const rb = box.querySelector('[data-ff=reset]');
    if (rb) rb.onclick = async () => {
      if (!confirm(`要改回系統公版「${f.defaultFile}」嗎？\n（您上傳的檔案不會刪除，之後可在「報表套印總管」再設回預設）`)) return;
      await setDefaultTemplate(key, '__none__', CAT_PAGE);
      f.lastMsg = '';
      toast('已改回系統公版');
      renderFixedForm(key);
      if (typeof f.onChange === 'function') f.onChange();
    };
  }
  async function uploadFixedForm(key, file) {
    const f = fixedForms[key];
    if (!/\.docx$/i.test(file.name)) { alert('請選擇 Word 的 .docx 檔（舊版 .doc 請先用 Word「另存新檔」成 .docx）'); return; }
    try {
      const buf = await file.arrayBuffer();
      let msg = '';
      if (typeof f.check === 'function') msg = (await f.check(buf)) || '';
      const rec = {
        id: uuid(),
        file_name: file.name,
        file_type: 'docx',
        file_base64: bytesToB64(new Uint8Array(buf)),
        data_source: {
          key,
          title: f.title,
          page_file: f.pageFile || decodeURIComponent(location.pathname.split('/').pop() || ''),
          page_section: 'print',
          tpl_title: f.title,
          fixed_form: true,
          mode: 'fixed'
        },
        mappings: [],
        sort_order: 0
      };
      const where = await saveTemplateRec(key, rec, true, CAT_PAGE);
      f.lastMsg = msg;
      toast(where === 'cloud' ? `已上傳並設為「${f.title}」預設範本` : '雲端暫時無法連線，已先存在這台電腦', where !== 'cloud');
      renderFixedForm(key);
      if (typeof f.onChange === 'function') f.onChange();
    } catch (e) {
      alert('上傳失敗：' + e.message);
    }
  }
  function fixedForm(cfg) {
    if (!cfg || !cfg.key) return;
    injectCss();
    const f = fixedForms[cfg.key] = Object.assign(fixedForms[cfg.key] || {}, cfg);
    f.mountEl = typeof cfg.mount === 'string' ? document.getElementById(cfg.mount) : cfg.mount;
    renderFixedForm(cfg.key);
    return { buffer: () => formBuffer(cfg.key), refresh: () => renderFixedForm(cfg.key) };
  }

  /* 多頁合併成一份 Word：不用「分頁符號段落」硬接，避免表格把最後一個空段落擠到下一頁而多出空白頁
   * pages：每一頁 <w:body> 裡的內容（不含 sectPr）。回傳接好的 body 內容。 */
  function joinDocxPages(pages) {
    const TAIL = /(<w:p(?:\s[^>]*)?\/>|<w:p(?:\s[^>]*)?>(?:(?!<w:p[\s>\/])[\s\S])*?<\/w:p>)\s*$/;
    const isEmptyP = x => !/<w:t[\s>]|<w:drawing|<w:pict|<w:object|<w:sectPr|<w:fldSimple|<w:instrText/.test(x);
    const tinyPPr = '<w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr>';
    const tinyBreak = '<w:p>' + tinyPPr + '<w:r><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr><w:br w:type="page"/></w:r></w:p>';
    const stripTail = body => {
      let b = String(body || '').replace(/\s+$/, '');
      for (let guard = 0; guard < 20; guard++) {
        const m = b.match(TAIL);
        if (!m || !isEmptyP(m[1])) break;
        b = b.slice(0, m.index).replace(/\s+$/, '');
      }
      return b;
    };
    let xml = '';
    pages.map(stripTail).forEach((b, i) => {
      // 換頁用一個高度幾乎為 0 的分頁段落（網頁列印元件也認得）
      if (i > 0) xml += tinyBreak;
      xml += b;
    });
    // Word 文件最後一定要有一個段落；表格結尾時補一個幾乎沒有高度的空段落
    if (!/<\/w:p>\s*$|<w:p(?:\s[^>]*)?\/>\s*$/.test(xml)) xml += '<w:p>' + tinyPPr + '</w:p>';
    return xml;
  }

  async function ensureDocxPreview() {
    await ensureJSZip();
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/docx-preview@0.3.7/dist/docx-preview.min.js',
      () => !!(window.docx && window.docx.renderAsync));
  }
  async function renderDocxPages(blob, container) {
    await ensureDocxPreview();
    container.innerHTML = '';
    await window.docx.renderAsync(blob, container, null, {
      className: 'lzpdoc', inWrapper: false, ignoreWidth: false, ignoreHeight: false,
      breakPages: true, ignoreLastRenderedPageBreak: true, renderHeaders: true, renderFooters: true,
      useBase64URL: true, experimental: true
    });
    return Array.from(container.querySelectorAll('section.lzpdoc'));
  }
  // 每一頁固定成 Word 的紙張大小；內容若因字型差異稍微超出，就整頁等比例縮小，避免多跑出空白頁
  function fitDocxPages(pages) {
    const toPt = v => {
      const n = parseFloat(v);
      if (!n) return 0;
      if (/pt$/.test(v)) return n;
      if (/px$/.test(v)) return n * 72 / 96;
      if (/mm$/.test(v)) return n * 72 / 25.4;
      if (/cm$/.test(v)) return n * 72 / 2.54;
      if (/in$/.test(v)) return n * 72;
      return n * 72 / 96;
    };
    const first = pages[0];
    const wPt = toPt(first.style.width) || first.offsetWidth * 72 / 96;
    const hPt = toPt(first.style.minHeight) || first.offsetHeight * 72 / 96;
    pages.forEach(sec => {
      sec.style.boxSizing = 'border-box';
      sec.style.width = wPt + 'pt';
      sec.style.minHeight = '0';
      sec.style.height = (hPt - 1) + 'pt';
      sec.style.overflow = 'hidden';
      const art = sec.querySelector(':scope > article') || sec;
      art.style.zoom = '';
      // 最後一個空段落（Word 表格後面必有的那一段）不算版面
      const avail = sec.clientHeight;
      const need = sec.scrollHeight;
      if (need > avail + 1 && art !== sec) {
        const cs = getComputedStyle(sec);
        const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        const other = need - pad - art.offsetHeight;
        const room = avail - pad - other;
        const z = Math.max(0.6, Math.min(1, room / art.offsetHeight));
        art.style.zoom = String(Math.floor(z * 1000) / 1000);
      }
    });
    return { wmm: wPt * 25.4 / 72, hmm: hPt * 25.4 / 72 };
  }

  async function printDocx(blob, opt) {
    const o = Object.assign({ mode: 'print', filename: '套印.pdf' }, opt || {});
    let host = document.getElementById('lzp-docx-print');
    if (!host) {
      host = document.createElement('div');
      host.id = 'lzp-docx-print';
      document.body.appendChild(host);
    }
    const pages = await renderDocxPages(blob, host);
    if (!pages.length) throw new Error('Word 檔內容是空的，無法列印');
    const size = fitDocxPages(pages);
    if (o.mode === 'pdf') {
      await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
        () => typeof window.html2pdf !== 'undefined');
      const wmm = size.wmm, hmm = size.hmm;
      // 一頁一頁轉成圖再放進 PDF（直接轉整個隱藏區塊會因為它在畫面外而變成空白）
      const opts = {
        margin: 0, filename: o.filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: [wmm, hmm], orientation: wmm > hmm ? 'landscape' : 'portrait' },
        pagebreak: { mode: [] }
      };
      pages.forEach(sec => { sec.style.boxShadow = 'none'; sec.style.margin = '0'; sec.style.background = '#fff'; });
      try {
        let worker = window.html2pdf().set(opts).from(pages[0]).toPdf();
        pages.slice(1).forEach(sec => {
          worker = worker.get('pdf').then(pdf => { pdf.addPage([wmm, hmm], wmm > hmm ? 'landscape' : 'portrait'); })
            .from(sec).toContainer().toCanvas().toPdf();
        });
        await worker.save();
      } finally {
        host.innerHTML = '';
      }
      return;
    }
    // 紙張大小照 Word 原檔（A4 直式／橫式都可以）
    const pw = size.wmm.toFixed(1), ph = size.hmm.toFixed(1);
    let ps = document.getElementById('lzp-docx-page');
    if (!ps) { ps = document.createElement('style'); ps.id = 'lzp-docx-page'; document.head.appendChild(ps); }
    ps.textContent = `@media print{@page{size:${pw}mm ${ph}mm;margin:0}}`;
    document.body.classList.add('lzp-docx-printing');
    const done = () => {
      document.body.classList.remove('lzp-docx-printing');
      ps.textContent = '';   // 印完清掉，避免頁面「直接列印」也變成無邊界
      host.innerHTML = '';
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 200);
  }

  window.LZ_PRINT = {
    __v2: true,
    table: register,
    page: registerPage,
    scan,
    // 共用引擎供「報表套印設定」與「標籤套印」直接呼叫
    analyzeTemplate,
    buildTemplate,
    fillTemplate,
    fillDocxMerged,
    fillDocxLabels,
    loadTemplatesForKey,
    saveTemplateRec,
    setDefaultTemplate,
    deleteTemplateById,
    listAllCloudTemplates,
    tplDisplayTitle,
    tplIsDefault,
    downloadBlob,
    b64ToBytes,
    mimeOf,
    safeName,
    detectType,
    copyText,
    toast,
    CAT_PAGE,
    CAT_LABEL,
    fixedForm,
    formBuffer,
    printDocx,
    renderDocxPages,
    joinDocxPages,
    _fill: fillTemplate,
    _analyze: analyzeTemplate,
    _build: buildTemplate,
    _data: currentData
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
