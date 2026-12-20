/* ===== שמירה וסנכרון =====
   1. תמיד נשמר במכשיר (localStorage) – פתיחה מיידית גם בלי רשת.
   2. כשהאפליקציה פתוחה מתוך Claude ומחוברת – נשמר גם באחסון הפרטי שלך (data/users/<id>),
      ומסונכרן בין האייפון לאייפד. אף אחד אחר לא יכול לקרוא אותו. */
'use strict';
const PARTS = {
  core:   ['v','phase','due','phaseDismiss','lastBackup','homeCards','settings2','overrides','dayTypes','syncedOnce'],
  tpl:    ['templates'],
  habits: ['habits','habitLog'],
  home:   ['shopping','menu','rooms','cleanDone','laundry'],
  biz:    ['ceoItems','ceoDone','bizTasks','courses','clients','goals'],
  money:  ['money','recurring','finGoal','recDone'],
  biz2:   ['priceList','inventory','suppliers'],
  content:['content','campaigns'],
  home2:  ['recipes','pantry','partnerTasks','menuR','habitVal']
};
const Store = { db:null, col:null, wcol:null, status:'local', last:{}, lastW:{}, dirty:new Set(), dirtyW:new Set(), timer:null, busy:false, firstSync:false, note:'' };

function partData(p){ const o={}; PARTS[p].forEach(k=>{ if(S[k]!==undefined) o[k]=S[k]; }); return o; }
function storeSchedule(){
  if(!Store.col) return;
  clearTimeout(Store.timer);
  Store.timer = setTimeout(storeFlush, 900);
}
async function storeFlush(){
  if(!Store.col || Store.busy) { if(Store.col) storeSchedule(); return; }
  Store.busy = true;
  try{
    for(const p of Object.keys(PARTS)){
      const j = JSON.stringify(partData(p));
      if(j !== Store.last[p]){ Store.dirty.add(p); await Store.col.doc(p).set(JSON.parse(j)); Store.last[p]=j; Store.dirty.delete(p); }
    }
    for(const k of Object.keys(S.weeks||{})){
      const j = JSON.stringify({tasks:S.weeks[k]});
      if(j !== Store.lastW[k]){ Store.dirtyW.add(k); await Store.wcol.doc(k).set(JSON.parse(j)); Store.lastW[k]=j; Store.dirtyW.delete(k); }
    }
    Store.status='cloud'; Store.note='';
  }catch(e){
    Store.note = e && e.code==='quota_exceeded' ? 'האחסון בענן מלא. הנתונים נשמרים במכשיר.' : 'לא הצלחתי לשמור בענן כרגע. הנתונים נשמרים במכשיר וינסו שוב.';
    setTimeout(storeSchedule, 15000);
  }
  Store.busy = false;
}

async function storeInit(){
  if(!window.claude || !window.claude.use) return;
  let db=null, user=null;
  try{ [db,user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); }catch(e){ return; }
  if(!db || !user) return;
  let uid=null; try{ uid = await user.id(); }catch(e){}
  if(!uid) return;
  const base = 'data/users/'+uid;
  const col = db.collection(base);
  const wcol = db.doc(base+'/planner').collection('weeks');
  Store.db = db; Store.status='connecting';
  let gotParts=false, gotWeeks=false, partsSnap=null, weeksSnap=null;
  const tryFirst = () => { if(gotParts && gotWeeks && !Store.firstSync) firstSync(col, wcol, partsSnap, weeksSnap); };
  col.onSnapshot(snap => {
    if(!snap.metadata.fromCache && !gotParts){ gotParts=true; partsSnap=snap; tryFirst(); return; }
    if(Store.firstSync) applyRemoteParts(snap);
  }, () => { Store.status='local'; });
  wcol.onSnapshot(snap => {
    if(!snap.metadata.fromCache && !gotWeeks){ gotWeeks=true; weeksSnap=snap; tryFirst(); return; }
    if(Store.firstSync) applyRemoteWeeks(snap);
  }, () => {});
  setTimeout(()=>{ if(!Store.firstSync && Store.status==='connecting'){ Store.status='local'; Store.note='אין חיבור לאחסון בענן כרגע. הכול נשמר במכשיר.'; } }, 12000);
}

function firstSync(col, wcol, ps, ws){
  Store.firstSync = true;
  const remote = {}; ps.docs.forEach(d=>{ remote[d.id]=d.data(); });
  if(!remote.core){
    // ענן ריק: מעלים את מה שיש במכשיר
    Store.col=col; Store.wcol=wcol; S.syncedOnce=true; save(); storeFlush(); return;
  }
  // ענן מלא: אם במכשיר הזה יש נתונים שמעולם לא סונכרנו – שומרים להם עותק לפני ההחלפה
  if(!S.syncedOnce && Object.keys(S.weeks||{}).length){
    try{ localStorage.setItem('hashigra-device-copy', JSON.stringify(S)); }catch(e){}
    Store.note = 'נמצאו במכשיר הזה נתונים ישנים. שמרתי מהם עותק בהגדרות ← גיבוי.';
  }
  Object.values(remote).forEach(d=>Object.assign(S, JSON.parse(JSON.stringify(d))));
  S.weeks = {};
  ws.docs.forEach(d=>{ const t=d.data(); if(t && Array.isArray(t.tasks)) S.weeks[d.id]=JSON.parse(JSON.stringify(t.tasks)); });
  migrate(); S.syncedOnce = true;
  Object.keys(PARTS).forEach(p=>Store.last[p]=JSON.stringify(partData(p)));
  Object.keys(S.weeks).forEach(k=>Store.lastW[k]=JSON.stringify({tasks:S.weeks[k]}));
  Store.col=col; Store.wcol=wcol; Store.status='cloud';
  try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){}
  storeSchedule();
  if(!document.getElementById('ov')) render();
}
function applyRemoteParts(snap){
  let changed=false;
  snap.docChanges().forEach(ch=>{
    if(ch.type==='removed' || ch.doc.metadata.hasPendingWrites) return;
    const p = ch.doc.id; if(!PARTS[p] || Store.dirty.has(p)) return;
    const d = ch.doc.data(); const j = JSON.stringify(d);
    if(j === Store.last[p]) return;
    Object.assign(S, JSON.parse(j)); Store.last[p]=JSON.stringify(partData(p)); changed=true;
  });
  if(changed){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} if(!document.getElementById('ov') && !isTyping()) render(); }
}
function applyRemoteWeeks(snap){
  let changed=false;
  snap.docChanges().forEach(ch=>{
    if(ch.type==='removed' || ch.doc.metadata.hasPendingWrites) return;
    const k = ch.doc.id; if(Store.dirtyW.has(k)) return;
    const d = ch.doc.data(); if(!d || !Array.isArray(d.tasks)) return;
    const j = JSON.stringify({tasks:d.tasks}); if(j===Store.lastW[k]) return;
    S.weeks[k] = JSON.parse(JSON.stringify(d.tasks)); Store.lastW[k]=j; changed=true;
  });
  if(changed){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} if(!document.getElementById('ov') && !isTyping()) render(); }
}
const isTyping = () => document.activeElement && document.activeElement.matches('input,textarea,select');
