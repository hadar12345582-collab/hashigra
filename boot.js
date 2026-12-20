/* ===== הפעלה ===== */
'use strict';
load();
render();
$('#fab').addEventListener('click', quickAdd);
initDownloads();
storeInit();
if(location.hash==='#leads'){ UI.tab='biz'; UI.bizSeg='leads'; render(); }
if(typeof crmRefresh==='function') crmRefresh();
if(typeof afterBoot==='function') afterBoot();
setInterval(()=>{ if(UI.tab==='today' && !$('#ov') && !isTyping()) render(); }, 60000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) return;
  if(typeof ensureReviews==='function'){ const m=ensureReviews(); if(m.length && !$('#ov') && UI.tab==='today'){ reviewSheet(m[0].id); return; } }
  if(!$('#ov') && !isTyping()) render();
  if(window.__swReg) window.__swReg.update().catch(()=>{});
});
/* עדכון גרסה: בודקים בכל פתיחה. כשגרסה חדשה נכנסת – טוענים מחדש פעם אחת, רק כשאין חלון פתוח */
if('serviceWorker' in navigator && location.protocol==='https:' && !/claude|anthropic/.test(location.hostname)){
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).then(r=>{ window.__swReg=r; r.update().catch(()=>{}); }).catch(()=>{});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', ()=>{
    if(!hadCtrl || reloaded) return;
    const go = ()=>{ if(reloaded) return; reloaded=true; location.reload(); };
    if(!$('#ov') && !isTyping()) go(); else document.addEventListener('visibilitychange', ()=>{ if(document.hidden) go(); }, {once:true});
  });
}
if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
