/* 首頁卡片動態渲染（讀 window.LZ_MENU） */
(function () {
  'use strict';
  if (!window.LZ_MENU) return;

  var ZONE_CLASS = { personnel:'section-1', admin:'section-2', course:'section-3', print:'section-print', reimburse:'section-4' };
  var HEAD = { personnel:'一、人事資料', admin:'二、行政類與每日記錄', course:'三、課程安排', print:'四、報表套印', reimburse:'五、核銷管理' };

  function el(tag, cls, text) { var n=document.createElement(tag); if(cls)n.className=cls; if(text!=null)n.textContent=text; return n; }

  function buildCard(c) {
    var cls='module-card'; if(c.highlight)cls+=' highlight-fee'; if(c.extra)cls+=' '+c.extra;
    var a=el('a',cls); a.href=c.href; if(c.desc)a.title=c.desc;
    var w=el('div'); w.appendChild(el('div','module-name',c.name)); if(c.desc)w.appendChild(el('div','module-desc',c.desc)); a.appendChild(w);
    if(c.badge){ var bcls='module-badge'; if(c.highlight)bcls+=' fee-badge'; a.appendChild(el('span',bcls,c.badge)); }
    return a;
  }
  function buildGrid(cards){ var g=el('div','card-grid'); (cards||[]).forEach(function(c){g.appendChild(buildCard(c));}); return g; }

  function buildTabs(zoneKey, zone) {
    var frag=document.createDocumentFragment(); var tabs=zone.tabs||[];
    if(tabs.length<=1){ frag.appendChild(buildGrid(tabs[0]?tabs[0].cards:[])); return frag; }
    var tabBtnCls={personnel:'personnel-tab-btn',print:'print-tab-btn',reimburse:'reimburse-tab-btn'}[zoneKey]||'print-tab-btn';
    var panelCls={personnel:'personnel-panel',print:'print-panel',reimburse:'reimburse-panel'}[zoneKey]||'print-panel';
    var bar=el('div', zoneKey+'-tabs');
    tabs.forEach(function(t,i){
      var b=el('button', tabBtnCls+(i===0?' active':''), t.label); b.type='button';
      b.addEventListener('click', function(){
        var sec=b.closest('.section-block');
        sec.querySelectorAll('.'+tabBtnCls).forEach(function(x){x.classList.remove('active');});
        sec.querySelectorAll('.'+panelCls).forEach(function(x){x.classList.remove('active');});
        b.classList.add('active');
        var tgt=sec.querySelector('#tab-'+zoneKey+'-'+t.key); if(tgt)tgt.classList.add('active');
      });
      bar.appendChild(b);
    });
    frag.appendChild(bar);
    tabs.forEach(function(t,i){
      var p=el('div', panelCls+(i===0?' active':'')); p.id='tab-'+zoneKey+'-'+t.key;
      p.appendChild(buildGrid(t.cards)); frag.appendChild(p);
    });
    return frag;
  }

  function buildSection(k, z) {
    var s=el('div','section-block '+(ZONE_CLASS[k]||'')); s.id='sec-'+k;
    var h=el('h2','section-title'); h.appendChild(el('span','',HEAD[k]||z.label)); h.appendChild(el('span','section-tag',z.tabLabel||'')); s.appendChild(h);
    s.appendChild(buildTabs(k,z)); return s;
  }

  function render(){
    var host=document.getElementById('lz-home-sections'); if(!host)return;
    host.textContent='';
    ['personnel','admin','course','print','reimburse'].forEach(function(k){ if(window.LZ_MENU[k]) host.appendChild(buildSection(k,window.LZ_MENU[k])); });
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', render); else render();
})();