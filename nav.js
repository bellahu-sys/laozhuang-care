/* 老庄據點共用導覽列：全部標籤來自 menu-data.js */
(function () {
  'use strict';
  if (window.__lzNavLoaded) return; window.__lzNavLoaded = true;
  try { if (typeof STATION_PASSCODE!=='undefined' && sessionStorage.getItem('care_auth')!=='true' && localStorage.getItem('care_auth')!=='true') return; } catch(e){}
  if (!window.LZ_MENU) { console.warn('[nav.js] 缺少 menu-data.js'); return; }

  var MENU=window.LZ_MENU, ORDER=['personnel','admin','course','print','reimburse'];
  function store(k,v){try{sessionStorage.setItem(k,v);}catch(e){}}
  function load(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
  function currentFile(){var p=location.pathname.split('/').pop()||'index.html';try{p=decodeURIComponent(p);}catch(e){}return p;}
  var CUR=currentFile(), IS_HOME=(CUR==='index.html'||CUR==='');
  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}

  function pageMap(k){var m={};(MENU[k].tabs||[]).forEach(function(t){(t.cards||[]).forEach(function(c){if(!m[c.href])m[c.href]=c.name;});});return m;}
  function zonesOf(file){return ORDER.filter(function(k){return pageMap(k)[file]!==undefined;});}

  function buildQuickGroups(){
    var gs=[];
    ['personnel','admin','course','print'].forEach(function(k){
      var z=MENU[k], m=pageMap(k), items=[];
      (z.quickInclude||[]).forEach(function(h){if(m[h])items.push([h,m[h]]);});
      gs.push({key:k,label:z.label+'快速切換',zones:[k],items:items});
    });
    var rz=MENU.reimburse;
    if(rz&&rz.quickGroups){
      rz.quickGroups.forEach(function(qg){
        var tks=qg.tabs||[qg.tab], items=[];
        tks.forEach(function(tk){
          var t=(rz.tabs||[]).filter(function(x){return x.key===tk;})[0];
          if(t)t.cards.forEach(function(c){if(!items.some(function(it){return it[0]===c.href;}))items.push([c.href,c.name]);});
        });
        gs.push({key:qg.key,label:qg.label+'快速切換',zones:['reimburse'],items:items});
      });
    }
    return gs;
  }
  var QG=buildQuickGroups();

  var lastZone=load('lz_nav_zone'), activeZone=null;
  (function(){var zs=zonesOf(CUR);if(!zs.length)return;if(lastZone&&zs.indexOf(lastZone)>=0)activeZone=lastZone;else activeZone=zs[0];})();

  var viewGroup=null;
  QG.forEach(function(g){ if(g.items.some(function(it){return it[0]===CUR;})) viewGroup=g; });
  if(!viewGroup&&!IS_HOME){var lg=load('lz_nav_group');QG.forEach(function(g){if(g.key===lg)viewGroup=g;});}
  if(viewGroup) store('lz_nav_group',viewGroup.key);

  var CSS=[
    'html{scroll-padding-top:calc(var(--lz-nav-h,90px) + 12px)}',
    '#lz-nav,#lz-nav *{box-sizing:border-box;font-family:"Microsoft JhengHei",sans-serif}',
    '#lz-nav{position:sticky;top:0;z-index:800;box-shadow:0 2px 6px rgba(0,0,0,.15)}',
    '#lz-nav .lz-top{background:#2c5e4f;color:#fff;padding:8px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}',
    '#lz-nav .lz-brand{font-weight:bold;font-size:1.1rem;color:#fff;text-decoration:none}',
    '#lz-nav .lz-menu{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
    '#lz-nav .lz-item{position:relative}',
    '#lz-nav .lz-btn{color:#fff;text-decoration:none;padding:6px 13px;border-radius:5px;font-size:.93rem;background:rgba(255,255,255,.12);border:none;cursor:pointer;font-weight:bold;display:inline-block;line-height:1.4}',
    '#lz-nav .lz-btn:hover,#lz-nav .lz-item.open>.lz-btn,#lz-nav .lz-btn.active{background:rgba(255,255,255,.28)}',
    '#lz-nav .lz-dd{display:none;position:absolute;top:100%;left:0;background:#fff;border-radius:6px;box-shadow:0 8px 20px rgba(0,0,0,.2);border:1px solid #cbd5e1;padding:6px 0;z-index:810;align-items:flex-start}',
    '#lz-nav .lz-item.open>.lz-dd{display:flex}',
    '@media (hover:hover){#lz-nav .lz-item:hover>.lz-dd{display:flex}}',
    '#lz-nav .lz-item.right>.lz-dd{left:auto;right:0}',
    '#lz-nav .lz-col{min-width:210px;padding:0 0 2px 0}',
    '#lz-nav .lz-col+.lz-col{border-left:1px solid #e2e8f0}',
    '#lz-nav .lz-title{font-size:.78rem;color:#64748b;padding:5px 15px 3px;font-weight:bold;background:#f8fafc}',
    '#lz-nav .lz-dd a{display:block;padding:8px 15px;color:#1e293b;text-decoration:none;font-size:.92rem;border-bottom:1px solid #f1f5f9;white-space:nowrap}',
    '#lz-nav .lz-dd a:hover{background:#f0fdfa;color:#2c5e4f;font-weight:bold}',
    '#lz-nav .lz-dd a.cur{color:#2c5e4f;font-weight:bold;background:#ecfdf5}',
    '#lz-nav .lz-quick{background:#f1f5f9;border-bottom:1px solid #cbd5e1;padding:6px 20px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '#lz-nav .lz-sel{width:auto;flex:none;border:1px solid #94a3b8;border-radius:5px;background:#fff;color:#2c5e4f;font-weight:bold;font-size:.88rem;padding:4px 8px;cursor:pointer;max-width:100%}',
    '#lz-nav .lz-pill{text-decoration:none;font-size:.86rem;font-weight:bold;padding:4px 11px;border-radius:999px;border:1px solid #cbd5e1;background:#fff;color:#1e293b}',
    '#lz-nav .lz-pill:hover{background:#ecfdf5;border-color:#2c5e4f;color:#2c5e4f}',
    '#lz-nav .lz-pill.cur{background:#2c5e4f;border-color:#2c5e4f;color:#fff}',
    '@media (max-width:760px){#lz-nav .lz-item{position:static}#lz-nav .lz-dd{position:fixed;left:8px;right:8px;top:auto;flex-direction:column;max-height:70vh;overflow:auto}#lz-nav .lz-col+.lz-col{border-left:none;border-top:1px solid #e2e8f0}#lz-nav .lz-dd a{white-space:normal}}',
    '@media print{#lz-nav{display:none!important}}'
  ].join('\n');

  function build(){
    if(!document.body||document.body.getAttribute('data-lz-nav')==='off')return;
    if(document.getElementById('lz-nav'))return;
    var st=el('style'); st.id='lz-nav-style'; st.textContent=CSS; document.head.appendChild(st);

    var root=el('div'); root.id='lz-nav';
    var top=el('div','lz-top');
    var brand=el('a','lz-brand','老庄社區照顧關懷據點 ｜ 雲端系統'); brand.href='index.html'; top.appendChild(brand);

    var menu=el('div','lz-menu');
    var home=el('div','lz-item'); var hb=el('a','lz-btn'+(IS_HOME?' active':''),'系統首頁'); hb.href='index.html'; home.appendChild(hb); menu.appendChild(home);

    ORDER.forEach(function(k,idx){
      var z=MENU[k];
      var item=el('div','lz-item'+(idx>=ORDER.length-2?' right':''));
      var btn=el('button','lz-btn'+(k===activeZone?' active':''),z.label+' ▾'); btn.type='button'; item.appendChild(