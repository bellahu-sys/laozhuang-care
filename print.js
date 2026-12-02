/*
 * 老庄社區照顧關懷據點 雲端系統：共用「表格套印」模組
 *
 * 用法一（最簡單，不用寫程式）：在頁面的表格上加兩個屬性
 *     <table data-print="care-detail" data-print-title="關懷支出憑證明細表"> ... </table>
 *   同一頁有幾個表格，就各加一組不同的 data-print 代號。表格上方會自動出現「套印」按鈕。
 *   變數就是表格「表頭文字」，例如 {{r.金額}}。
 *
 * 用法二（資料不在畫面表格上時）：在頁面程式裡呼叫
 *     LZ_PRINT.table({ key:'代號', title:'名稱', mount:'#放按鈕的位置',
 *        fields:[{col:'amount', label:'金額'}, ...],      // 每筆明細的欄位
 *        recordFields:[{col:'month', label:'月份'}],       // 表頭／單筆欄位（選填）
 *        getRows:()=>[{amount:100,...}, ...],              // 明細資料（選填）
 *        getRecord:()=>({month:'11'}) });                  // 單筆資料（選填）
 *
 * 範本變數長相（上傳後系統自動加進 Word／Excel，也可以自己手改）：
 *   {{r.欄位}}      明細列：這一列所在的整列，會依資料筆數自動往下複製
 *   {{欄位}}        單筆資料欄位（getRecord）
 *   {{total.欄位}}  某欄加總          {{count}}  明細筆數
 *   {{sys.today_roc_cn}}  今天（民國年月日）
 *   加 |thousands 變千分位，|roc_cn / |roc_slash 變民國日期，例如 {{r.金額|thousands}}
 *
 * 範本存在資料庫 print_templates（category = 'page_table'，name = 代號）；每個代號只留最新一份。
 */
(function () {
  'use strict';
  if (window.LZ_PRINT) return;

  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const S_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const XML_NS = 'http://www.w3.org/XML/1998/namespace';
  const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  /* ======================= 一、Word／Excel 讀寫引擎（沿用報表套印設定頁） ======================= */
function parseXml(str) { return new DOMParser().parseFromString(str, 'application/xml'); }
function serializeXml(doc) {
  const s = new XMLSerializer().serializeToString(doc);
  return /^\s*<\?xml/.test(s) ? s : XML_DECL + s;
}
function kids(el, name) { return Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.localName === name); }

// ---------- docx ----------
function wText(el) { return Array.from(el.getElementsByTagNameNS(W_NS, 't')).map(t => t.textContent).join(''); }
function wFirstRPr(p) {
  const r = Array.from(p.getElementsByTagNameNS(W_NS, 'r'))[0];
  return r ? (kids(r, 'rPr')[0] || null) : null;
}
function wInsideTc(p) { let n = p.parentNode; while (n && n.nodeType === 1) { if (n.localName === 'tc') return n; n = n.parentNode; } return null; }
function wCellFirstP(tc) {
  let p = kids(tc, 'p')[0];
  if (!p) { p = tc.ownerDocument.createElementNS(W_NS, 'w:p'); tc.appendChild(p); }
  return p;
}
function wMkRun(doc, text, rPr) {
  const r = doc.createElementNS(W_NS, 'w:r');
  if (rPr) r.appendChild(rPr.cloneNode(true));
  const t = doc.createElementNS(W_NS, 'w:t');
  t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
  t.textContent = text;
  r.appendChild(t);
  return r;
}
function wSetParagraphText(p, text) {
  const doc = p.ownerDocument;
  const runs = Array.from(p.childNodes).filter(n => n.nodeType === 1 && n.localName === 'r');
  let first = runs.find(r => r.getElementsByTagNameNS(W_NS, 't').length > 0);
  if (!first) { first = wMkRun(doc, '', null); p.appendChild(first); }
  runs.forEach(r => { if (r !== first) Array.from(r.getElementsByTagNameNS(W_NS, 't')).forEach(t => { t.textContent = ''; }); });
  Array.from(first.childNodes).forEach(n => { if (n.nodeType === 1 && (n.localName === 't' || n.localName === 'br')) first.removeChild(n); });
  String(text).split('\n').forEach((part, i) => {
    if (i > 0) first.appendChild(doc.createElementNS(W_NS, 'w:br'));
    const t = doc.createElementNS(W_NS, 'w:t');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.textContent = part;
    first.appendChild(t);
  });
}
function wTokenContext(p, tc, txt, idx) {
  if (tc) {
    const prev = tc.previousSibling && tc.previousSibling.nodeType === 1 ? tc.previousSibling : null;
    let cur = prev; while (cur && cur.nodeType !== 1) cur = cur.previousSibling;
    const t = cur ? wText(cur).trim() : '';
    if (t) return t;
  }
  return txt.slice(0, idx).replace(/[：:\s]+$/, '').trim();
}
const TOKEN_RE = /\{\{([^{}]+)\}\}/g;
function looksLikeLabel(t) {
  if (!t || t.length > 40) return false;
  if (/^[\d\s.,\-/:：()（）]+$/.test(t)) return false;
  return true;
}
function analyzeDocxDoc(doc) {
  const items = [];
  let seq = 0;
  const paras = Array.from(doc.getElementsByTagNameNS(W_NS, 'p'));
  paras.forEach((p, pi) => {
    const txt = wText(p);
    const tc = wInsideTc(p);
    let m, occ = 0;
    const re = new RegExp(TOKEN_RE.source, 'g');
    while ((m = re.exec(txt))) {
      items.push({ id: 'i' + (seq++), type: 'token', pIdx: pi, occ: occ++, token: m[1].trim(), label: wTokenContext(p, tc, txt, m.index), loc: '已有變數' });
    }
    if (!/\{\{/.test(txt)) {
      const bi = txt.search(/[_＿]{2,}/);
      if (bi > 0) {
        const label = txt.slice(0, bi).replace(/[：:\s]+$/, '').trim();
        if (looksLikeLabel(label)) items.push({ id: 'i' + (seq++), type: 'slot', kind: 'blank', kinds: ['blank', 'append'], pIdx: pi, label, loc: '文字後面的底線' });
      } else if (!tc && /[：:]\s*$/.test(txt) && looksLikeLabel(txt.trim().replace(/[：:]\s*$/, ''))) {
        items.push({ id: 'i' + (seq++), type: 'slot', kind: 'append', kinds: ['append'], pIdx: pi, label: txt.trim(), loc: '段落' });
      }
    }
  });
  const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
  tbls.forEach((tbl, ti) => {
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
        items.push({ id: 'i' + (seq++), type: 'slot', kind: kinds[0], kinds, tIdx: ti, rIdx: ri, cIdx: ci, label: txt, loc: `表格${ti + 1}・第${ri + 1}列` });
      });
    });
  });
  return items;
}
function makeToken(field, fmt) { return `{{${field}${fmt && fmt !== 'raw' ? '|' + fmt : ''}}}`; }
function applyDocxDoc(doc, items) {
  const paras = Array.from(doc.getElementsByTagNameNS(W_NS, 'p'));
  const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
  const tokenItems = items.filter(i => i.type === 'token').sort((a, b) => a.pIdx - b.pIdx || b.occ - a.occ);
  items.filter(i => i.type === 'slot' && i.field).forEach(it => {
    const tok = makeToken(it.field, it.fmt);
    if (it.kind === 'blank') {
      const p = paras[it.pIdx]; wSetParagraphText(p, wText(p).replace(/[_＿]{2,}/, tok));
    } else if (it.pIdx !== undefined && it.tIdx === undefined) {
      const p = paras[it.pIdx]; p.appendChild(wMkRun(doc, tok, wFirstRPr(p)));
    } else {
      const rows = kids(tbls[it.tIdx], 'tr');
      const cells = kids(rows[it.rIdx], 'tc');
      const labelTc = cells[it.cIdx];
      const rPr = wFirstRPr(wCellFirstP(labelTc));
      if (it.kind === 'right' && cells[it.cIdx + 1]) wCellFirstP(cells[it.cIdx + 1]).appendChild(wMkRun(doc, tok, rPr));
      else if (it.kind === 'below' && rows[it.rIdx + 1] && kids(rows[it.rIdx + 1], 'tc')[it.cIdx]) wCellFirstP(kids(rows[it.rIdx + 1], 'tc')[it.cIdx]).appendChild(wMkRun(doc, tok, rPr));
      else { const ps = kids(labelTc, 'p'); const lp = ps[ps.length - 1] || wCellFirstP(labelTc); lp.appendChild(wMkRun(doc, tok, rPr)); }
    }
  });
  tokenItems.forEach(it => {
    const p = paras[it.pIdx];
    const newTok = it.field ? makeToken(it.field, it.fmt) : '';
    let n = -1;
    const text = wText(p).replace(new RegExp(TOKEN_RE.source, 'g'), m => { n++; return n === it.occ ? newTok : m; });
    wSetParagraphText(p, text);
  });
}

// ---------- xlsx ----------
function colNum(letters) { let n = 0; for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }
function colLetter(n) { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
function parseRef(ref) { const m = /^([A-Z]+)(\d+)$/.exec(ref); return m ? { c: colNum(m[1]), r: parseInt(m[2], 10) } : null; }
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
  const sheets = Array.from(wb.getElementsByTagName('sheet')).map(s => ({ name: s.getAttribute('name'), path: relMap[s.getAttribute('r:id')] })).filter(s => s.path && zip.file(s.path));
  const ss = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    Array.from(parseXml(await ssFile.async('string')).getElementsByTagNameNS(S_NS, 'si')).forEach(si => {
      ss.push(Array.from(si.getElementsByTagNameNS(S_NS, 't')).map(t => t.textContent).join(''));
    });
  }
  return { sheets, ss };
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
  if (sd) kids(sd, 'row').forEach(row => kids(row, 'c').forEach(c => { const p = parseRef(c.getAttribute('r')); if (p) map.set(`${p.r},${p.c}`, c); }));
  return map;
}
function xMerges(doc) {
  return Array.from(doc.getElementsByTagNameNS(S_NS, 'mergeCell')).map(m => {
    const [a, b] = (m.getAttribute('ref') || '').split(':');
    const p1 = parseRef(a), p2 = parseRef(b || a);
    return p1 && p2 ? { r1: p1.r, c1: p1.c, r2: p2.r, c2: p2.c } : null;
  }).filter(Boolean);
}
function xSetCell(doc, ref, text) {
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
    const after = kids(row, 'c').find(c => { const q = parseRef(c.getAttribute('r')); return q && q.c > p.c; });
    if (after) row.insertBefore(cell, after); else row.appendChild(cell);
  }
  while (cell.firstChild) cell.removeChild(cell.firstChild);
  cell.setAttribute('t', 'inlineStr');
  const is = doc.createElementNS(S_NS, 'is');
  const t = doc.createElementNS(S_NS, 't');
  t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
  t.textContent = text;
  is.appendChild(t);
  cell.appendChild(is);
}
function analyzeXlsxSheet(doc, ss, sheetIdx, sheetName) {
  const items = [];
  let seq = 0;
  const grid = xGrid(doc);
  const merges = xMerges(doc);
  const cells = Array.from(grid.values()).sort((a, b) => { const p = parseRef(a.getAttribute('r')), q = parseRef(b.getAttribute('r')); return p.r - q.r || p.c - q.c; });
  cells.forEach(c => {
    const ref = c.getAttribute('r');
    const p = parseRef(ref);
    const txt = xCellText(c, ss);
    if (!txt) return;
    if (c.getAttribute('t') && c.getAttribute('t') !== 's' && c.getAttribute('t') !== 'inlineStr' && c.getAttribute('t') !== 'str') return;
    const loc = `${sheetName}!${ref}`;
    let m, occ = 0;
    const re = new RegExp(TOKEN_RE.source, 'g');
    let hadToken = false;
    while ((m = re.exec(txt))) {
      hadToken = true;
      let label = '';
      const left = grid.get(`${p.r},${p.c - 1}`);
      if (left) label = xCellText(left, ss).trim();
      items.push({ id: `s${sheetIdx}_${seq++}`, type: 'token', sheet: sheetIdx, ref, occ: occ++, token: m[1].trim(), label, loc: `${loc}｜已有變數` });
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
    items.push({ id: `s${sheetIdx}_${seq++}`, type: 'slot', kind: kinds[0], kinds, sheet: sheetIdx, ref, rightRef, belowRef, label: txt.trim(), loc });
  });
  return items;
}
function applyXlsxSheet(doc, ss, items) {
  items.filter(i => i.type === 'slot' && i.field).forEach(it => {
    const tok = makeToken(it.field, it.fmt);
    if (it.kind === 'right') xSetCell(doc, it.rightRef, tok);
    else if (it.kind === 'below') xSetCell(doc, it.belowRef, tok);
    else { const c = xGrid(doc).get(`${parseRef(it.ref).r},${parseRef(it.ref).c}`); xSetCell(doc, it.ref, (c ? xCellText(c, ss) : it.label) + tok); }
  });
  items.filter(i => i.type === 'token').sort((a, b) => a.ref.localeCompare(b.ref) || b.occ - a.occ).forEach(it => {
    const p = parseRef(it.ref);
    const c = xGrid(doc).get(`${p.r},${p.c}`);
    if (!c) return;
    const newTok = it.field ? makeToken(it.field, it.fmt) : '';
    let n = -1;
    const text = xCellText(c, ss).replace(new RegExp(TOKEN_RE.source, 'g'), m => { n++; return n === it.occ ? newTok : m; });
    xSetCell(doc, it.ref, text);
  });
}

// ---------- 分析／套用／填入 ----------
function detectType(name) { return /\.xlsx$/i.test(name) ? 'xlsx' : /\.docx$/i.test(name) ? 'docx' : ''; }
async function analyzeBytes(bytes, type) {
  const zip = await JSZip.loadAsync(bytes);
  let items = [];
  if (type === 'docx') {
    const f = zip.file('word/document.xml');
    if (!f) throw new Error('這不是有效的 Word（.docx）檔案');
    items = analyzeDocxDoc(parseXml(await f.async('string')));
  } else {
    if (!zip.file('xl/workbook.xml')) throw new Error('這不是有效的 Excel（.xlsx）檔案');
    const model = await xlsxModel(zip);
    for (let i = 0; i < model.sheets.length; i++) {
      const doc = parseXml(await zip.file(model.sheets[i].path).async('string'));
      items = items.concat(analyzeXlsxSheet(doc, model.ss, i, model.sheets[i].name));
    }
  }
  return items;
}
async function buildTemplateBase64(bytes, type, items) {
  const zip = await JSZip.loadAsync(bytes);
  if (type === 'docx') {
    const path = 'word/document.xml';
    const doc = parseXml(await zip.file(path).async('string'));
    applyDocxDoc(doc, items);
    zip.file(path, serializeXml(doc));
  } else {
    const model = await xlsxModel(zip);
    for (let i = 0; i < model.sheets.length; i++) {
      const sub = items.filter(it => it.sheet === i);
      if (!sub.length) continue;
      const doc = parseXml(await zip.file(model.sheets[i].path).async('string'));
      applyXlsxSheet(doc, model.ss, sub);
      zip.file(model.sheets[i].path, serializeXml(doc));
    }
  }
  return zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
}

function fmtDateParts(v) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(v));
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
function formatValue(v, fmt) {
  if (v === null || v === undefined) return '';
  let s = (typeof v === 'object') ? JSON.stringify(v) : String(v);
  if (fmt === 'roc_slash' || fmt === 'roc_cn' || fmt === 'roc_year') {
    const d = fmtDateParts(s);
    if (!d) return s;
    if (fmt === 'roc_year') return String(d.y - 1911);
    if (fmt === 'roc_slash') return `${d.y - 1911}/${String(d.m).padStart(2, '0')}/${String(d.d).padStart(2, '0')}`;
    return `${d.y - 1911}年${d.m}月${d.d}日`;
  }
  if (fmt === 'thousands') { const n = Number(s); return Number.isFinite(n) ? n.toLocaleString('en-US') : s; }
  return s;
}
function sysValue(col) {
  const n = new Date();
  const y = n.getFullYear(), m = n.getMonth() + 1, d = n.getDate();
  const p2 = x => String(x).padStart(2, '0');
  return ({
    today_roc_cn: `${y - 1911}年${m}月${d}日`, today_roc_slash: `${y - 1911}/${p2(m)}/${p2(d)}`,
    roc_year: String(y - 1911), month: String(m), day: String(d), today_ad: `${y}-${p2(m)}-${p2(d)}`
  })[col] ?? '';
}
function b64ToBytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function downloadBlob(data, name, mime) {
  const blob = new Blob([data], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function mimeOf(type) { return type === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'; }
function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 60) || '檔案'; }
  /* ======================= 二、本模組新增：欄位比對、明細列複製、填入 ======================= */
  const TPL_TABLE = 'print_templates';
  const CAT = 'page_table';
  const LOCAL_PREFIX = 'laozhuang_print_pt_';
  const MARK_ROW = '{{r.';

  const SYS_FIELDS = [
    { col: 'sys.today_roc_cn', label: '今天日期（民國年月日）', aliases: ['日期', '製表日期', '填表日期', '列印日期', '今天日期'] },
    { col: 'sys.today_roc_slash', label: '今天日期（民國斜線）', aliases: [] },
    { col: 'sys.roc_year', label: '今年（民國）', aliases: ['年度', '民國年'] },
    { col: 'sys.month', label: '本月', aliases: ['月份'] }
  ];

  function norm(s) { return String(s == null ? '' : s).replace(/[：:\s　（）()・·、，,.\-_/]/g, '').toLowerCase(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  function score(label, f) {
    const a = norm(label);
    if (!a) return 0;
    let best = 0;
    [f.label].concat(f.aliases || []).map(norm).filter(Boolean).forEach(b => {
      if (a === b) best = Math.max(best, 1);
      else if (Math.min(a.length, b.length) >= 2 && (a.includes(b) || b.includes(a))) {
        const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
        if (ratio >= 0.5) best = Math.max(best, 0.5 + 0.4 * ratio);       // 越接近越優先；完全相同為 1
      }
    });
    return best;
  }
  function bestField(label, fields) {
    let best = null, bs = 0;
    fields.forEach(f => { const s = score(label, f); if (s > bs) { bs = s; best = f; } });
    return bs >= 0.7 ? best : null;
  }
  function defaultFmt(label, sample) {
    if (/日期/.test(label) && /^\d{4}-\d{1,2}-\d{1,2}/.test(String(sample || ''))) return 'roc_slash';
    if (/金額|費|合計|小計|總計|元$|薪|款|補助|自籌/.test(label)) return 'thousands';
    return 'raw';
  }
  function num(v) { const n = Number(String(v == null ? '' : v).replace(/[,，\s元$]/g, '')); return Number.isFinite(n) && String(v).trim() !== '' ? n : null; }

  /* ---------- 取得頁面資料（定義 → 目前的欄位與資料） ---------- */
  const defs = {};            // key → 定義
  function cleanHead(t) { return String(t || '').replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, ''); }
  function domTableData(el) {
    const hrows = el.tHead ? Array.from(el.tHead.rows) : (el.rows.length ? [el.rows[0]] : []);
    const grid = [];
    hrows.forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      Array.from(tr.cells).forEach(cell => {
        while (grid[r][c]) c++;
        for (let i = 0; i < cell.rowSpan; i++) for (let j = 0; j < cell.colSpan; j++) { grid[r + i] = grid[r + i] || []; grid[r + i][c + j] = { text: cleanHead(cell.textContent), skip: cell.classList.contains('no-print') }; }
        c += cell.colSpan;
      });
    });
    const ncols = Math.max(0, ...grid.map(g => g.length));
    const fields = [], seen = {};
    for (let c = 0; c < ncols; c++) {
      let leaf = '', parent = '', skip = false;
      for (let r = grid.length - 1; r >= 0; r--) if (grid[r][c] && grid[r][c].text) { leaf = grid[r][c].text; skip = grid[r][c].skip; break; }
      for (let r = 0; r < grid.length; r++) if (grid[r][c] && grid[r][c].text) { parent = grid[r][c].text; break; }
      if (!leaf || skip || leaf === '操作') continue;
      let label = leaf;
      if (seen[label]) label = (parent !== leaf ? parent : '') + leaf + (parent === leaf ? seen[label] + 1 : '');
      seen[leaf] = (seen[leaf] || 0) + 1;
      fields.push({ col: label, label, aliases: label !== leaf ? [leaf] : [], idx: c });
    }
    const bodyRows = el.tBodies.length ? Array.from(el.tBodies).flatMap(t => Array.from(t.rows)) : Array.from(el.rows).slice(hrows.length);
    const rows = [];
    bodyRows.forEach(tr => {
      if (tr.hidden || tr.style.display === 'none') return;
      const tds = Array.from(tr.cells);
      if (tds.length < ncols || tds.some(td => td.colSpan > 1)) return;      // 合計列、說明列不算明細
      const o = {};
      fields.forEach(f => {
        const td = tds[f.idx];
        const inp = td && td.querySelector('input,select,textarea');
        o[f.col] = (inp ? (inp.tagName === 'SELECT' ? (inp.options[inp.selectedIndex] || {}).text : inp.value) : (td ? td.textContent : '')).replace(/\s+/g, ' ').trim();
      });
      if (Object.values(o).every(v => v === '')) return;
      rows.push(o);
    });
    return { fields, rows, recordFields: [], record: null };
  }
  function currentData(key) {
    const d = defs[key];
    if (d.el) { const r = domTableData(d.el); return Object.assign(r, { title: d.title }); }
    let rows = [], record = null;
    try { rows = d.getRows ? (d.getRows() || []) : []; } catch (e) { rows = []; }
    try { record = d.getRecord ? d.getRecord() : null; } catch (e) { record = null; }
    return { fields: d.fields || [], rows, recordFields: d.recordFields || [], record, title: d.title };
  }

  /* ---------- 資料庫／本機儲存 ---------- */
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
  async function loadTpl(key) {
    const c = getClient();
    if (c) {
      try {
        const { data, error } = await c.from(TPL_TABLE).select('*').eq('category', CAT).eq('name', key).order('updated_at', { ascending: false }).limit(1);
        if (!error) return (data && data[0]) || null;
      } catch (e) {}
    }
    try { return JSON.parse(localStorage.getItem(LOCAL_PREFIX + key) || 'null'); } catch (e) { return null; }
  }
  async function saveTpl(key, rec) {
    const c = getClient();
    if (c) {
      try {
        const old = await c.from(TPL_TABLE).select('id').eq('category', CAT).eq('name', key);
        const { error } = await c.from(TPL_TABLE).insert([rec]);
        if (error) throw error;
        const ids = ((old && old.data) || []).map(r => r.id);
        for (const id of ids) await c.from(TPL_TABLE).delete().eq('id', id);   // 只留最新一份
        try { localStorage.removeItem(LOCAL_PREFIX + key); } catch (e) {}
        return 'cloud';
      } catch (e) { console.warn('套印範本雲端儲存失敗，改存本機', e); }
    }
    try { localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(rec)); return 'local'; }
    catch (e) { throw new Error('儲存失敗：找不到 print_templates 資料表，且瀏覽器空間不足'); }
  }
  async function deleteTpl(key) {
    const c = getClient();
    if (c) { try { await c.from(TPL_TABLE).delete().eq('category', CAT).eq('name', key); } catch (e) {} }
    try { localStorage.removeItem(LOCAL_PREFIX + key); } catch (e) {}
  }

  /* ---------- 提示 ---------- */
  let toastEl = null, toastT = null;
  function toast(msg, err) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'lzp-toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.toggle('err', !!err); toastEl.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, err ? 8000 : 3500);
  }
  function ensureJSZip() {
    if (window.JSZip) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
      s.onload = res; s.onerror = () => rej(new Error('無法載入 JSZip，請檢查網路'));
      document.head.appendChild(s);
    });
  }

  /* ---------- 分析上傳的範本：找出「明細表頭」與「單筆欄位」 ---------- */
  // 回傳 { repeats:[{loc, ..., cols:[{ci, label, field}]}], slots:[...analyze items...] }
  function headerMatches(texts, fields) {
    const m = [];
    texts.forEach((t, ci) => { const f = t ? bestField(t, fields) : null; if (f) m.push({ ci, label: t, field: f.col }); });
    return m;
  }
  function docxGrid(tbl) {
    const g = [];
    kids(tbl, 'tr').forEach(tr => {
      const arr = []; let c = 0;
      kids(tr, 'tc').forEach((tc, ci) => {
        const pr = kids(tc, 'tcPr')[0];
        const gs = pr && kids(pr, 'gridSpan')[0];
        const span = gs ? (parseInt(gs.getAttribute('w:val') || gs.getAttributeNS(W_NS, 'val'), 10) || 1) : 1;
        const vm = pr && kids(pr, 'vMerge')[0];
        const cont = !!vm && (vm.getAttribute('w:val') || vm.getAttributeNS(W_NS, 'val')) !== 'restart';
        for (let i = 0; i < span; i++) arr[c + i] = { tc, ci, start: i === 0, cont, text: cont ? null : wText(tc).trim() };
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
  function pickHeader(rowsTexts, fields) {
    // rowsTexts：每一列的文字陣列；回傳比對最多的那一列
    let best = null;
    rowsTexts.forEach((texts, ri) => {
      const m = headerMatches(texts.map(cleanHead), fields);
      const nonEmpty = texts.filter(Boolean).length;
      if (m.length >= 2 && m.length >= Math.ceil(nonEmpty / 2) && (!best || m.length > best.m.length)) best = { ri, m };
    });
    return best;
  }
  async function analyzeTemplate(bytes, type, data) {
    await ensureJSZip();
    const zip = await JSZip.loadAsync(bytes);
    const rowFields = data.fields;
    const slotFields = data.recordFields.concat(SYS_FIELDS, rowFields.map(f => ({ col: 'total.' + f.col, label: /^(合計|總計|小計)/.test(f.label) ? f.label : '合計' + f.label, aliases: /^(合計|總計|小計)/.test(f.label) ? ['總計', '小計'] : ['總計' + f.label, '小計' + f.label] })), [{ col: 'count', label: '筆數', aliases: ['共計筆數', '張數', '共幾筆'] }]);
    const out = { type, repeats: [], slots: [], slotFields, rowFields };
    const sample = (data.rows[0] || {});
    const isHeaderLabel = lab => !!bestField(cleanHead(lab), rowFields);
    if (type === 'docx') {
      const doc = parseXml(await zip.file('word/document.xml').async('string'));
      const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
      if (wText(doc.documentElement).includes(MARK_ROW)) out.already = true;
      const hdrAt = {};
      tbls.forEach((tbl, ti) => {
        const g = docxGrid(tbl);
        const texts = g.map(arr => arr.map(c => (c && c.start ? c.text : '')));
        const best = pickHeader(texts, rowFields);
        if (!best) return;
        const ri = best.ri;
        hdrAt[ti] = ri;
        out.repeats.push({
          id: 'rp' + out.repeats.length, tIdx: ti, rIdx: ri, loc: `表格${ti + 1}（表頭在第${ri + 1}列）`,
          cols: best.m.map(x => ({ gc: x.ci, label: cleanHead(x.label), field: x.field, fmt: defaultFmt(x.label, sample[x.field]) }))
        });
      });
      analyzeDocxDoc(doc).filter(i => i.type === 'slot').forEach(i => {
        if (i.tIdx !== undefined && hdrAt[i.tIdx] !== undefined && i.rIdx <= hdrAt[i.tIdx] + 1 && isHeaderLabel(i.label)) return;
        const f = bestField(i.label, slotFields);
        i.field = f ? f.col : '';
        i.fmt = f ? defaultFmt(f.label, '') : 'raw';
        out.slots.push(i);
      });
    } else {
      const model = await xlsxModel(zip);
      for (let si = 0; si < model.sheets.length; si++) {
        const doc = parseXml(await zip.file(model.sheets[si].path).async('string'));
        const grid = xGrid(doc), merges = xMerges(doc);
        let maxR = 0, maxC = 0;
        grid.forEach(c => { const p = parseRef(c.getAttribute('r')); maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c); });
        const textAt = (r, c) => {
          const cell = grid.get(r + ',' + c);
          const t = cell ? xCellText(cell, model.ss).trim() : '';
          if (t) return t;
          const mg = merges.find(x => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2 && (x.r1 < r) && x.c1 === c);
          if (mg) { const o = grid.get(mg.r1 + ',' + mg.c1); return o ? xCellText(o, model.ss).trim() : ''; }
          return '';
        };
        const texts = [[]];
        for (let r = 1; r <= maxR; r++) { const row = []; for (let c = 1; c <= maxC; c++) row.push(textAt(r, c)); texts.push(row); }
        const best = pickHeader(texts, rowFields);
        let hdr = null;
        if (best) {
          hdr = { id: 'rp' + out.repeats.length, sheet: si, row: best.ri, loc: `${model.sheets[si].name}（表頭在第${best.ri}列）`,
            cols: best.m.map(x => ({ ci: x.ci, label: cleanHead(x.label), field: x.field, fmt: defaultFmt(x.label, sample[x.field]) })) };
          out.repeats.push(hdr);
        }
        analyzeXlsxSheet(doc, model.ss, si, model.sheets[si].name).filter(i => i.type === 'slot').forEach(i => {
          const p = parseRef(i.ref);
          if (hdr && p.r >= hdr.row - 1 && p.r <= hdr.row + 1 && isHeaderLabel(i.label)) return;
          const f = bestField(i.label, slotFields);
          i.field = f ? f.col : '';
          i.fmt = f ? defaultFmt(f.label, '') : 'raw';
          out.slots.push(i);
        });
      }
    }
    return out;
  }

  /* ---------- 依確認後的對應，把變數寫進範本 ---------- */
  function tokenOf(field, fmt, prefix) { return `{{${prefix || ''}${field}${fmt && fmt !== 'raw' ? '|' + fmt : ''}}}`; }
  async function buildTemplate(bytes, type, analysis) {
    await ensureJSZip();
    const zip = await JSZip.loadAsync(bytes);
    if (type === 'docx') {
      const path = 'word/document.xml';
      const doc = parseXml(await zip.file(path).async('string'));
      applyDocxDoc(doc, analysis.slots);
      const tbls = Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'));
      analysis.repeats.forEach(rp => {
        const cols = rp.cols.filter(c => c.field);
        if (!cols.length) return;
        const g = docxGrid(tbls[rp.tIdx]);
        const trs = kids(tbls[rp.tIdx], 'tr');
        if (!g[rp.rIdx + 1]) { const cp = trs[rp.rIdx].cloneNode(true); trs[rp.rIdx].parentNode.insertBefore(cp, trs[rp.rIdx].nextSibling); const g2 = docxGrid(tbls[rp.tIdx]); g[rp.rIdx + 1] = g2[rp.rIdx + 1]; }
        const dataRow = g[rp.rIdx + 1], hdrRow = g[rp.rIdx];
        const done = new Set();
        dataRow.forEach(cell => { if (cell && cell.start && !done.has(cell.tc)) { done.add(cell.tc); wSetParagraphText(wCellFirstP(cell.tc), ''); } });
        cols.forEach(c => {
          const cell = dataRow[c.gc];
          if (!cell) return;
          const p = wCellFirstP(cell.tc);
          wSetParagraphText(p, tokenOf(c.field, c.fmt, 'r.'));
          const hc = hdrRow[c.gc];
          const alignSrc = hc ? kids(wCellFirstP(hc.tc), 'pPr')[0] : null;
          if (alignSrc && !kids(p, 'pPr')[0]) p.insertBefore(alignSrc.cloneNode(true), p.firstChild);
        });
      });
      zip.file(path, serializeXml(doc));
    } else {
      const model = await xlsxModel(zip);
      for (let si = 0; si < model.sheets.length; si++) {
        const slots = analysis.slots.filter(it => it.sheet === si);
        const reps = analysis.repeats.filter(r => r.sheet === si);
        if (!slots.length && !reps.length) continue;
        const doc = parseXml(await zip.file(model.sheets[si].path).async('string'));
        applyXlsxSheet(doc, model.ss, slots);
        reps.forEach(rp => rp.cols.filter(c => c.field).forEach(c => {
          const ref = colLetter(c.ci + 1) + (rp.row + 1);
          const g = xGrid(doc).get((rp.row + 1) + ',' + (c.ci + 1));
          xSetCell(doc, ref, tokenOf(c.field, c.fmt, 'r.'));
        }));
        zip.file(model.sheets[si].path, serializeXml(doc));
      }
    }
    return zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
  }

  /* ---------- 填入資料 ---------- */
  function resolve(tok, ctx) {
    const [pathRaw, fmtRaw] = tok.split('|');
    const path = pathRaw.trim(), fmt = (fmtRaw || 'raw').trim();
    const lookup = (obj, col) => {
      if (!obj) return '';
      let v = obj[col];
      if (v === undefined) { const k = Object.keys(obj).find(x => norm(x) === norm(col)); v = k ? obj[k] : ''; }
      return v;
    };
    if (path.startsWith('sys.')) return formatValue(sysValue(path.slice(4)), fmt);
    if (path === 'count') return String(ctx.rows.length);
    if (path.startsWith('total.')) {
      const col = path.slice(6);
      const t = ctx.rows.reduce((s, r) => s + (num(lookup(r, col)) || 0), 0);
      return formatValue(String(Math.round(t * 100) / 100), fmt);
    }
    if (path.startsWith('r.')) return formatValue(lookup(ctx.row, path.slice(2)), fmt);
    return formatValue(lookup(ctx.rec, path), fmt);
  }
  const TOK = /\{\{([^{}]+)\}\}/g;
  function subText(text, ctx) { return text.replace(TOK, (m, t) => resolve(t, ctx)); }
  function wTrHasRow(tr) { return wText(tr).includes(MARK_ROW); }

  async function fillTemplate(base64, type, data) {
    await ensureJSZip();
    const zip = await JSZip.loadAsync(base64, { base64: true });
    const base = { rec: data.record || {}, rows: data.rows, row: null };
    if (type === 'docx') {
      const parts = Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
      for (const path of parts) {
        const doc = parseXml(await zip.file(path).async('string'));
        Array.from(doc.getElementsByTagNameNS(W_NS, 'tr')).filter(wTrHasRow).forEach(tr => {
          const parent = tr.parentNode;
          data.rows.forEach(row => {
            const copy = tr.cloneNode(true);
            const ctx = Object.assign({}, base, { row });
            Array.from(copy.getElementsByTagNameNS(W_NS, 'p')).forEach(p => { const t = wText(p); if (t.includes('{{')) wSetParagraphText(p, subText(t, ctx)); });
            parent.insertBefore(copy, tr);
          });
          parent.removeChild(tr);
        });
        Array.from(doc.getElementsByTagNameNS(W_NS, 'p')).forEach(p => { const t = wText(p); if (t.includes('{{')) wSetParagraphText(p, subText(t, base)); });
        zip.file(path, serializeXml(doc));
      }
    } else {
      const model = await xlsxModel(zip);
      for (const sh of model.sheets) {
        const doc = parseXml(await zip.file(sh.path).async('string'));
        expandXlsxRows(doc, model.ss, data.rows, base);
        xGrid(doc).forEach(c => {
          const t = xCellText(c, model.ss);
          if (t.includes('{{')) writeXCell(doc, c.getAttribute('r'), t, base);
        });
        zip.file(sh.path, serializeXml(doc));
      }
    }
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }
  // 儲存格：整格只有一個變數且結果是數字，就寫成數字（Excel 可再加總）
  function writeXCell(doc, ref, text, ctx) {
    const one = /^\{\{([^{}]+)\}\}$/.exec(text.trim());
    if (one) {
      const raw = resolve(one[1].replace(/\|thousands$/, ''), ctx);
      const n = num(raw);
      if (n !== null && !/^0\d/.test(String(raw).trim()) && /^[-\d.,\s]+$/.test(String(raw))) {
        xSetCell(doc, ref, '');
        const cell = xGrid(doc).get(`${parseRef(ref).r},${parseRef(ref).c}`);
        while (cell.firstChild) cell.removeChild(cell.firstChild);
        cell.removeAttribute('t');
        const v = doc.createElementNS(S_NS, 'v'); v.textContent = String(n); cell.appendChild(v);
        return;
      }
    }
    xSetCell(doc, ref, subText(text, ctx));
  }
  function expandXlsxRows(doc, ss, rows, base) {
    const sd = doc.getElementsByTagNameNS(S_NS, 'sheetData')[0];
    if (!sd) return;
    const rowEls = () => kids(sd, 'row');
    const repRows = rowEls().filter(r => kids(r, 'c').some(c => xCellText(c, ss).includes(MARK_ROW))).map(r => parseInt(r.getAttribute('r'), 10)).sort((a, b) => b - a);
    const merges = Array.from(doc.getElementsByTagNameNS(S_NS, 'mergeCell'));
    const shiftRef = (ref, d) => { const p = parseRef(ref); return colLetter(p.c) + (p.r + d); };
    repRows.forEach(R => {
      const n = rows.length, delta = n - 1;
      const tpl = rowEls().find(r => parseInt(r.getAttribute('r'), 10) === R);
      if (!tpl) return;
      // 下面的列往下（上）移
      rowEls().filter(r => parseInt(r.getAttribute('r'), 10) > R).forEach(r => {
        const nr = parseInt(r.getAttribute('r'), 10) + delta;
        r.setAttribute('r', String(nr));
        kids(r, 'c').forEach(c => c.setAttribute('r', shiftRef(c.getAttribute('r'), delta)));
      });
      merges.forEach(m => {
        const [a, b] = (m.getAttribute('ref') || '').split(':');
        const pa = parseRef(a), pb = parseRef(b || a);
        if (pa.r > R) m.setAttribute('ref', shiftRef(a, delta) + (b ? ':' + shiftRef(b, delta) : ''));
        else if (pa.r === R && pb.r === R) {   // 只在這一列的合併儲存格，每一列都要有
          for (let i = 1; i < n; i++) {
            const nm = m.cloneNode(true);
            nm.setAttribute('ref', shiftRef(a, i) + ':' + shiftRef(b || a, i));
            m.parentNode.appendChild(nm);
          }
        }
      });
      // 公式裡的範圍跟著延伸（例如 =SUM(D4:D4) 變成 =SUM(D4:D12)）
      if (n > 0) {
        const adj = (rr) => (rr > R ? rr + delta : rr);
        rowEls().forEach(r => { if (r === tpl) return; kids(r, 'c').forEach(c => kids(c, 'f').forEach(f => {
          f.textContent = f.textContent
            .replace(/(\$?[A-Z]{1,3}\$?)(\d+):(\$?[A-Z]{1,3}\$?)(\d+)/g, (m, c1, r1, c2, r2) => c1 + (+r1 > R ? +r1 + delta : r1) + ':' + c2 + (+r2 >= R ? +r2 + delta : r2))
            .replace(/(^|[^A-Z$\d:])(\$?[A-Z]{1,3}\$?)(\d+)(?![\d:(])/g, (m, pre, c1, r1) => pre + c1 + adj(+r1));
        })); });
      }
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
  }

  /* ======================= 三、畫面：按鈕、選單、確認視窗 ======================= */
  const CSS = `
.lzp-wrap{display:inline-block;position:relative;margin:4px 0;vertical-align:middle}
.lzp-btn{border:1px solid #0284c7;background:#fff;color:#0369a1;border-radius:6px;padding:4px 12px;font-size:.85rem;font-weight:bold;cursor:pointer;font-family:inherit}
.lzp-btn:hover{background:#f0f9ff}
.lzp-btn.has{background:#0284c7;color:#fff}
.lzp-menu{display:none;position:absolute;top:100%;left:0;z-index:850;min-width:220px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,.2);padding:6px 0}
.lzp-wrap.open .lzp-menu{display:block}
.lzp-menu .lzp-info{padding:5px 14px;font-size:.78rem;color:#64748b;border-bottom:1px solid #f1f5f9}
.lzp-menu button{display:block;width:100%;text-align:left;border:none;background:none;padding:8px 14px;font-size:.9rem;cursor:pointer;font-family:inherit;color:#1e293b}
.lzp-menu button:hover{background:#f0f9ff}
.lzp-menu button.danger{color:#dc2626}
.lzp-mask{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:2500;display:flex;align-items:center;justify-content:center;padding:14px}
.lzp-modal{background:#fff;border-radius:10px;max-width:760px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.35);font-family:"Microsoft JhengHei",sans-serif;color:#1e293b}
.lzp-modal h3{margin:0;padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:1.05rem}
.lzp-body{padding:12px 18px;overflow:auto;font-size:.9rem}
.lzp-foot{padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.lzp-foot button{padding:7px 18px;border-radius:6px;border:1px solid #94a3b8;background:#fff;cursor:pointer;font-weight:bold;font-family:inherit}
.lzp-foot button.pri{background:#0284c7;border-color:#0284c7;color:#fff}
.lzp-sec{font-weight:bold;margin:12px 0 6px;color:#0369a1}
.lzp-tbl{width:100%;border-collapse:collapse}
.lzp-tbl td{border-bottom:1px solid #f1f5f9;padding:5px 6px;vertical-align:middle}
.lzp-tbl td:first-child{width:46%}
.lzp-tbl select{width:100%;padding:4px;font-family:inherit}
.lzp-note{background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;padding:8px 10px;font-size:.84rem;color:#075985;margin-bottom:8px}
.lzp-warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e}
.lzp-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:3000;background:#0369a1;color:#fff;padding:10px 18px;border-radius:8px;font-weight:bold;font-size:.9rem;box-shadow:0 6px 20px rgba(0,0,0,.3);display:none;max-width:90vw}
.lzp-toast.err{background:#dc2626}
@media print{.lzp-wrap,.lzp-mask,.lzp-toast{display:none!important}}`;

  function injectCss() {
    if (document.getElementById('lzp-css')) return;
    const s = document.createElement('style'); s.id = 'lzp-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function h(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function fmtTime(s) { try { const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; } catch (e) { return ''; } }
  function optionsHtml(fields, sel, noneText) {
    return `<option value="">${noneText || '（不填）'}</option>` + fields.map(f => `<option value="${esc(f.col)}"${f.col === sel ? ' selected' : ''}>${esc(f.label)}</option>`).join('');
  }

  function mountButton(key) {
    const d = defs[key];
    if (d.btn) return;
    const wrap = h('span', 'lzp-wrap');
    const btn = h('button', 'lzp-btn', '套印'); btn.type = 'button';
    const menu = h('div', 'lzp-menu');
    wrap.appendChild(btn); wrap.appendChild(menu);
    d.btn = btn; d.wrap = wrap;
    if (d.el) d.el.parentNode.insertBefore(wrap, d.el);
    else {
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
      wrap.classList.add('open');
    });
    loadTpl(key).then(t => { d.tpl = t; btn.classList.toggle('has', !!t); btn.title = t ? '已有套印範本：' + t.file_name : '尚未上傳套印範本'; });
  }
  function closeMenus() { document.querySelectorAll('.lzp-wrap.open').forEach(w => w.classList.remove('open')); }
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.lzp-wrap')) closeMenus(); });

  async function renderMenu(key, menu) {
    const d = defs[key];
    d.tpl = await loadTpl(key);
    d.btn.classList.toggle('has', !!d.tpl);
    menu.innerHTML = '';
    const add = (text, fn, cls) => { const b = h('button', cls || '', esc(text)); b.type = 'button'; b.onclick = () => { closeMenus(); fn(); }; menu.appendChild(b); };
    if (d.tpl) {
      menu.appendChild(h('div', 'lzp-info', `目前範本：${esc(d.tpl.file_name)}<br>更新：${esc(fmtTime(d.tpl.updated_at))}`));
      add('套印（下載 ' + (d.tpl.file_type === 'xlsx' ? 'Excel' : 'Word') + '）', () => doPrint(key));
      add('上傳新版範本（取代目前這份）', () => pickFile(key));
      add('下載目前範本檔', () => downloadMaster(key));
      add('刪除範本', async () => { if (confirm('確定刪除這個表格的套印範本？')) { await deleteTpl(key); d.tpl = null; d.btn.classList.remove('has'); toast('已刪除範本'); } }, 'danger');
    } else {
      menu.appendChild(h('div', 'lzp-info', `「${esc(d.title)}」還沒有套印範本`));
      add('上傳 Word／Excel 範本', () => pickFile(key));
    }
  }
  function pickFile(key) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.docx,.xlsx';
    inp.onchange = () => { if (inp.files[0]) onFile(key, inp.files[0]); };
    inp.click();
  }

  async function onFile(key, file) {
    const d = defs[key];
    const type = detectType(file.name);
    if (!type) { toast('只支援 .docx、.xlsx（舊版 .doc、.xls 請先另存成新格式）', true); return; }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const data = currentData(key);
      if (!data.fields.length) { toast('這個表格目前讀不到欄位，請先讓表格顯示出來再上傳', true); return; }
      const an = await analyzeTemplate(bytes, type, data);
      showWizard(key, file.name, type, bytes, an, data);
    } catch (e) { console.error(e); toast('讀取檔案失敗：' + (e.message || e), true); }
  }

  function showWizard(key, fileName, type, bytes, an, data) {
    const d = defs[key];
    const mask = h('div', 'lzp-mask');
    const modal = h('div', 'lzp-modal');
    mask.appendChild(modal);
    const matchedN = an.repeats.reduce((s, r) => s + r.cols.length, 0) + an.slots.filter(s => s.field).length;
    let body = `<div class="lzp-note">檔案：<b>${esc(fileName)}</b>（${type === 'xlsx' ? 'Excel' : 'Word'}）。系統已自動比對「${esc(d.title)}」的欄位，共對上 <b>${matchedN}</b> 處，請檢查後按「儲存為預設範本」。</div>`;
    if (an.already) body += `<div class="lzp-note lzp-warn">這份檔案裡已經有 {{r.…}} 變數，會原樣保留；下面只處理還沒有變數的欄位。</div>`;
    an.repeats.forEach((rp, i) => {
      body += `<div class="lzp-sec">明細表：${esc(rp.loc)}　<span style="font-weight:normal;color:#64748b">表頭下方那一列會依資料筆數自動往下複製</span></div><table class="lzp-tbl">`;
      rp.cols.forEach((c, j) => { body += `<tr><td>表頭「${esc(c.label)}」下面填入</td><td><select data-rp="${i}" data-c="${j}">${optionsHtml(an.rowFields, c.field)}</select></td></tr>`; });
      body += '</table>';
    });
    if (an.slots.length) {
      body += `<div class="lzp-sec">單一欄位（姓名、日期、合計等）</div><table class="lzp-tbl">`;
      an.slots.forEach((s, i) => { body += `<tr><td>「${esc(s.label)}」<span style="color:#94a3b8;font-size:.78rem">${esc(s.loc)}</span></td><td><select data-sl="${i}">${optionsHtml(an.slotFields, s.field)}</select></td></tr>`; });
      body += '</table>';
    }
    if (!an.repeats.length && !an.slots.length) body += `<div class="lzp-note lzp-warn">這份檔案裡沒找到可以對應的文字。請確認文件裡有和表格表頭相同的字（例如「${esc((data.fields[0] || {}).label || '品名')}」），或在文件中直接輸入 {{r.${esc((data.fields[0] || {}).col || '欄位')}}} 這種變數。仍可儲存。</div>`;
    body += `<div class="lzp-note" style="margin-top:12px">可用欄位：${data.fields.map(f => esc(f.label)).join('、')}</div>`;
    modal.innerHTML = `<h3>套印範本：${esc(d.title)}</h3><div class="lzp-body">${body}</div><div class="lzp-foot"><button type="button" data-x="cancel">取消</button><button type="button" class="pri" data-x="save">儲存為預設範本</button></div>`;
    document.body.appendChild(mask);
    modal.querySelectorAll('select[data-rp]').forEach(s => s.onchange = () => { an.repeats[+s.dataset.rp].cols[+s.dataset.c].field = s.value; });
    modal.querySelectorAll('select[data-sl]').forEach(s => s.onchange = () => {
      const it = an.slots[+s.dataset.sl]; it.field = s.value;
      const f = an.slotFields.find(x => x.col === s.value); it.fmt = f ? defaultFmt(f.label, '') : 'raw';
    });
    const close = () => mask.remove();
    modal.querySelector('[data-x=cancel]').onclick = close;
    mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
    modal.querySelector('[data-x=save]').onclick = async () => {
      try {
        const b64 = await buildTemplate(bytes, type, an);
        const rec = {
          id: uuid(), category: CAT, name: key, file_name: fileName, file_type: type, file_base64: b64,
          data_source: { key, title: d.title, fields: data.fields.map(f => ({ col: f.col, label: f.label })) },
          mappings: an.repeats.map(r => ({ loc: r.loc, cols: r.cols.map(c => c.label + '→' + c.field) })).concat(an.slots.filter(s => s.field).map(s => ({ label: s.label, field: s.field }))),
          sort_order: 0, updated_at: new Date().toISOString()
        };
        const where = await saveTpl(key, rec);
        d.tpl = rec; d.btn.classList.add('has');
        close();
        toast(where === 'cloud' ? '已儲存，這份就是「' + d.title + '」的預設套印範本' : '已暫存在這台電腦（雲端找不到 print_templates 資料表）');
      } catch (e) { toast(e.message || String(e), true); }
    };
    const esch = e => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esch); } };
    document.addEventListener('keydown', esch);
  }

  async function doPrint(key) {
    const d = defs[key];
    try {
      const tpl = d.tpl || await loadTpl(key);
      if (!tpl) { toast('還沒有範本，請先上傳', true); return; }
      const data = currentData(key);
      if (!data.rows.length && !data.record) toast('目前畫面沒有資料，仍會輸出空白範本');
      const out = await fillTemplate(tpl.file_base64, tpl.file_type, data);
      const n = new Date(), stamp = `${n.getFullYear() - 1911}${String(n.getMonth() + 1).padStart(2, '0')}${String(n.getDate()).padStart(2, '0')}`;
      downloadBlob(out, `${safeName(d.title)}_${stamp}.${tpl.file_type}`, mimeOf(tpl.file_type));
      toast('已產生套印檔');
    } catch (e) { console.error(e); toast('套印失敗：' + (e.message || e), true); }
  }
  function downloadMaster(key) {
    const d = defs[key];
    if (!d.tpl) return;
    downloadBlob(b64ToBytes(d.tpl.file_base64), d.tpl.file_name, mimeOf(d.tpl.file_type));
  }

  /* ======================= 四、對外介面 ======================= */
  function register(cfg) {
    if (!cfg || !cfg.key) return;
    injectCss();
    defs[cfg.key] = Object.assign({ title: cfg.key }, defs[cfg.key] || {}, cfg);
    mountButton(cfg.key);
  }
  function scan() {
    document.querySelectorAll('[data-print]').forEach(el => {
      const key = el.getAttribute('data-print');
      if (!key || (defs[key] && defs[key].el === el)) return;
      register({ key, title: el.getAttribute('data-print-title') || key, el });
    });
  }
  function boot() {
    if (document.body && document.body.getAttribute('data-lz-print') === 'off') return;
    injectCss(); scan();
    setTimeout(scan, 1200); setTimeout(scan, 3500);
    if (window.MutationObserver) {
      let t = null;
      new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 400); }).observe(document.body, { childList: true, subtree: true });
    }
  }
  window.LZ_PRINT = { table: register, scan, _fill: fillTemplate, _analyze: analyzeTemplate, _build: buildTemplate, _data: currentData };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
