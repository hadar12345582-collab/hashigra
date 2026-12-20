/* ===== הפעלה ===== */
'use strict';
load();
render();
$('#fab').addEventListener('click', quickAdd);
initDownloads();
storeInit();
if(location.hash==='#leads'){ UI.tab='biz'; UI.bizSeg='leads'; render(); }
if(typeof crmRefresh==='function') crmRefresh();
setInterval(()=>{ if(UI.tab==='today' && !$('#ov') && !isTyping()) render(); }, 60000);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && !$('#ov') && !isTyping()) render(); });
if('serviceWorker' in navigator && location.protocol==='https:' && !/claude|anthropic/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(()=>{});
if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
