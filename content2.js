/* ===== תוכן (שלב 4): Kanban, כרטיס תוכן מלא, קמפיינים, ביצועים, שילוב ביומן ===== */
'use strict';
const PLATFORMS = ['אינסטגרם','טיקטוק','סטטוס וואטסאפ','פייסבוק'];
const GOALS = ['חשיפה','לקוחות לטיפולים','תלמידות לקורס','אמון ומקצועיות','מבצע'];
const STEP = {shoot:['shootDate','צילום','14:30','14:45'], edit:['editDate','עריכה','19:30','20:15'], pub:['date','פרסום','20:30','20:40']};
UI.conSeg = 'board';
function contentMigrate(){ S.campaigns = S.campaigns || []; (S.content||[]).forEach(c=>{ c.perf = c.perf || {}; }); }

function rContent(){
  const segs=[['board','לוח'],['week','השבוע'],['month','חודשי'],['ideas','רעיונות'],['camp','קמפיינים'],['perf','ביצועים']];
  if(!segs.some(s=>s[0]===UI.conSeg)) UI.conSeg='board';
  const body={board:cBoard,week:cWeek,month:cMonth,ideas:cIdeas,camp:cCamps,perf:cPerf}[UI.conSeg]();
  return header('ניהול תוכן','3 רילסים בשבוע שמחזיקים > רילס ביום שנשבר') + segbar(segs,'conSeg') + body;
}
function cBoard(){
  return `<div class="kb">${STATUSES.map(([k,n],i)=>{ const L=S.content.filter(c=>c.status===k && (k!=='pub' || (c.date||'')>=dkey(addDays(today(),-30))));
    return `<div class="kbc"><div class="kbh"><span class="status ${STATUSES[i][2]}">${n}</span><small>${L.length}</small></div>
    ${L.map(c=>`<div class="kbi"><div data-a="cEdit" data-id="${c.id}" style="cursor:pointer"><b>${esc(c.t)}</b><div class="muted tiny">${esc(c.type)}${c.date?' · '+c.date.split('-').reverse().slice(0,2).join('.'):''}${c.goal?' · '+esc(c.goal):''}</div></div>
      <div class="kbm">${i>0?`<button data-n="mv" data-v="${c.id}" data-d="-1" aria-label="שלב קודם">›</button>`:'<span></span>'}${i<STATUSES.length-1?`<button data-n="mv" data-v="${c.id}" data-d="1" aria-label="שלב הבא">‹</button>`:''}</div></div>`).join('')}
    ${k==='idea'?`<button class="linkbtn" data-n="new">+ רעיון</button>`:''}</div>`; }).join('')}</div>`;
}
function cCamps(){
  return S.campaigns.map(k=>{ const L=S.content.filter(c=>c.campaign===k.id); const leads=L.reduce((a,c)=>a+(+((c.perf||{}).leads)||0),0);
    return `<div class="card compact" data-n="campEdit" data-v="${k.id}" style="cursor:pointer"><h3>${esc(k.name)} <small>${k.from?k.from.split('-').reverse().slice(0,2).join('.'):''}${k.to?' – '+k.to.split('-').reverse().slice(0,2).join('.'):''}</small></h3>
    <div class="muted tiny">${esc(k.goal||'')} · ${L.length} תכנים · ${L.filter(c=>c.status==='pub').length} פורסמו${leads?' · '+leads+' פניות':''}</div></div>`; }).join('') +
    `<button class="btn" data-n="campEdit" data-v="">+ קמפיין / מבצע</button>`;
}
function cPerf(){
  const P = S.content.filter(c=>c.status==='pub').map(c=>({c,p:c.perf||{}}));
  const sum = k => P.reduce((a,x)=>a+(+x.p[k]||0),0);
  const top = P.filter(x=>+x.p.views).sort((a,b)=>(+b.p.views)-(+a.p.views)).slice(0,8);
  const byPillar = {}; P.forEach(x=>{ const k=x.c.p||'אחר'; byPillar[k]=byPillar[k]||[0,0]; byPillar[k][0]++; byPillar[k][1]+=(+x.p.views||0); });
  return `<div class="card compact"><div class="stat"><div><b>${P.length}</b><span>פורסמו</span></div><div><b>${sum('views').toLocaleString('he-IL')}</b><span>צפיות</span></div><div><b>${sum('leads')}</b><span>פניות</span></div></div>
   <div class="stat" style="margin-top:8px"><div><b>${sum('saves')}</b><span>שמירות</span></div><div><b>${sum('shares')}</b><span>שיתופים</span></div><div><b>${sum('likes')}</b><span>לייקים</span></div></div>
   <div class="muted tiny" style="margin-top:8px">את המספרים מעתיקים מהתובנות באינסטגרם לכרטיס התוכן. שיתופים ושמירות הם מה שמביא חשיפה.</div></div>
  ${top.length?`<div class="card compact"><h3>הכי נצפים</h3>${top.map(x=>`<div class="li" data-a="cEdit" data-id="${x.c.id}" style="cursor:pointer"><div class="tx">${esc(x.c.t)}<div class="muted tiny">${esc(x.c.p||'')}</div></div><b>${(+x.p.views).toLocaleString('he-IL')}</b></div>`).join('')}</div>`:''}
  ${Object.keys(byPillar).length?`<div class="card compact"><h3>צפיות ממוצעות לפי סוג תוכן</h3>${Object.entries(byPillar).map(([k,[n,v]])=>[k,Math.round(v/n)]).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="li"><div class="tx">${esc(k)}</div><b>${v.toLocaleString('he-IL')}</b></div>`).join('')}</div>`:''}`;
}

/* כרטיס תוכן מלא */
function conSheet(c, isNew){
  editing = {con:c, isNew};
  const f = (id,lbl,val,ph,ta) => `<label class="f">${lbl}</label>${ta?`<textarea class="inp" id="${id}" placeholder="${ph||''}">${esc(val||'')}</textarea>`:`<input class="inp" id="${id}" value="${esc(val||'')}" placeholder="${ph||''}">`}`;
  const p = c.perf||{};
  openSheet(`<h2 class="serif">${isNew?'תוכן חדש':'כרטיס תוכן'}</h2>
  ${f('cT','כותרת / רעיון',c.t)}
  <div class="row"><div><label class="f">סוג</label><select class="inp" id="cTy">${CTYPES.map(x=>`<option ${c.type===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label class="f">סטטוס</label><select class="inp" id="cS">${STATUSES.map(s=>`<option value="${s[0]}" ${c.status===s[0]?'selected':''}>${s[1]}</option>`).join('')}</select></div></div>
  <div class="row"><div><label class="f">פלטפורמה</label><select class="inp" id="cPl">${PLATFORMS.map(x=>`<option ${c.platform===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label class="f">מטרה</label><select class="inp" id="cG">${GOALS.map(x=>`<option ${c.goal===x?'selected':''}>${x}</option>`).join('')}</select></div></div>
  <div class="row"><div><label class="f">עמוד תוכן</label><select class="inp" id="cP">${PILLARS.map(x=>`<option ${c.p===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label class="f">קמפיין</label><select class="inp" id="cK"><option value="">—</option>${S.campaigns.map(k=>`<option value="${k.id}" ${c.campaign===k.id?'selected':''}>${esc(k.name)}</option>`).join('')}</select></div></div>
  ${f('cH','הוק (3 השניות הראשונות)',c.hook,'מה יגרום לעצור את הגלילה?')}
  ${f('cSc','תסריט',c.script,'',true)}
  ${f('cSh','שוטים לצלם',c.shots,'למשל: תקריב ידיים, טיים-לפס, לפני/אחרי',true)}
  ${f('cCa','כיתוב',c.caption,'',true)}
  ${f('cCt','הנעה לפעולה',c.cta,'למשל: לפרטים על הקורס – קישור בביו')}
  <div class="sec-t">תאריכים (נכנסים ליומן אוטומטית)</div>
  <div class="row"><div><label class="f">צילום</label><input class="inp" type="date" id="cDs" value="${c.shootDate||''}"></div><div><label class="f">עריכה</label><input class="inp" type="date" id="cDe" value="${c.editDate||''}"></div><div><label class="f">פרסום</label><input class="inp" type="date" id="cD" value="${c.date||''}"></div></div>
  <div class="sec-t">ביצועים (אחרי הפרסום)</div>
  <div class="row"><input class="inp" id="pV" type="number" placeholder="צפיות" value="${p.views||''}"><input class="inp" id="pL" type="number" placeholder="לייקים" value="${p.likes||''}"><input class="inp" id="pSv" type="number" placeholder="שמירות" value="${p.saves||''}"></div>
  <div class="row"><input class="inp" id="pSh" type="number" placeholder="שיתופים" value="${p.shares||''}"><input class="inp" id="pLd" type="number" placeholder="פניות" value="${p.leads||''}"></div>
  <button class="btn" data-n="save">שמירה</button>${isNew?'':'<button class="btn danger" data-n="del">מחיקה</button>'}`);
}
/* תאריכי צילום / עריכה / פרסום → משימות ביומן (בלי כפילויות) */
function syncContentTasks(c){
  Object.entries(STEP).forEach(([step,[field,label,s,e]])=>{
    const dk = c[field];
    let found=null; for(const k of Object.keys(S.weeks)){ const t=S.weeks[k].find(x=>x.link && x.link.kind==='content' && x.link.id===c.id && x.link.step===step); if(t){ found={k,t}; break; } }
    const want = dk && !(step==='pub' && c.status==='pub' && found && found.t.done) && parseKey(dk).getDay()!==6;
    if(!want){ if(found && !found.t.done) S.weeks[found.k]=S.weeks[found.k].filter(x=>x!==found.t); return; }
    const title = `${label}: ${c.t}`;
    if(found){ found.t.title=title; if(dateKeyOf(found.k,found.t.day)!==dk) moveTask(found.t, found.k, dk); }
    else getWeek(wkey(parseKey(dk))).push({id:uid(),title,cat:'content',day:parseKey(dk).getDay(),start:s,end:e,note:c.hook||'',done:false,star:false,edited:true,link:{kind:'content',id:c.id,step}});
  });
}
function campSheet(id){
  const k = S.campaigns.find(x=>x.id===id) || {id:'',name:'',from:'',to:'',goal:'',note:''}; editing={camp:k.id};
  openSheet(`<h2 class="serif">${k.id?'עריכת קמפיין':'קמפיין חדש'}</h2>
  <label class="f">שם</label><input class="inp" id="kN" value="${esc(k.name)}" placeholder="למשל: השקת קורס פדיקור">
  <div class="row"><div><label class="f">מתאריך</label><input class="inp" type="date" id="kF" value="${k.from}"></div><div><label class="f">עד תאריך</label><input class="inp" type="date" id="kT" value="${k.to}"></div></div>
  <label class="f">מטרה</label><input class="inp" id="kG" value="${esc(k.goal)}" placeholder="למשל: 4 תלמידות למחזור">
  <label class="f">הערות</label><textarea class="inp" id="kR">${esc(k.note)}</textarea>
  <button class="btn" data-n="campSave">שמירה</button>${k.id?'<button class="btn danger" data-n="campDel">מחיקה</button>':''}`);
}
document.addEventListener('click', e=>{
  const el = e.target.closest('[data-n]'); if(!el) return;
  const n = el.dataset.n, v = el.dataset.v;
  switch(n){
    case 'new': conSheet({id:uid(),t:'',p:PILLARS[0],type:'רילס',date:'',status:'idea',note:'',platform:'אינסטגרם',goal:GOALS[0],perf:{}},true); return;
    case 'mv': { const c=S.content.find(x=>x.id===v); const i=STATUSES.findIndex(s=>s[0]===c.status); c.status=STATUSES[Math.max(0,Math.min(STATUSES.length-1,i+ +el.dataset.d))][0]; syncContentTasks(c); save(); break; }
    case 'save': { const c=editing.con, g=id=>$('#'+id).value;
      Object.assign(c,{t:g('cT').trim()||'תוכן',type:g('cTy'),status:g('cS'),platform:g('cPl'),goal:g('cG'),p:g('cP'),campaign:g('cK'),hook:g('cH').trim(),script:g('cSc').trim(),shots:g('cSh').trim(),caption:g('cCa').trim(),cta:g('cCt').trim(),shootDate:g('cDs'),editDate:g('cDe'),date:g('cD'),
        perf:{views:+g('pV')||0,likes:+g('pL')||0,saves:+g('pSv')||0,shares:+g('pSh')||0,leads:+g('pLd')||0}});
      if(editing.isNew) S.content.push(c); syncContentTasks(c); save(); closeSheet(); toast('נשמר'+(c.shootDate||c.editDate||c.date?' ונכנס ליומן':'')); break; }
    case 'del': ask('למחוק את התוכן? גם המשימות שלו ביומן יימחקו.','מחיקה',()=>{ const c=editing.con; c.shootDate=c.editDate=c.date=''; syncContentTasks(c); S.content=S.content.filter(x=>x.id!==c.id); save(); }); return;
    case 'campEdit': campSheet(v); return;
    case 'campSave': { const name=$('#kN').value.trim(); if(!name){ toast('כתבי שם'); return; } const data={name,from:$('#kF').value,to:$('#kT').value,goal:$('#kG').value.trim(),note:$('#kR').value.trim()};
      if(editing.camp) Object.assign(S.campaigns.find(k=>k.id===editing.camp),data); else S.campaigns.push({id:uid(),...data}); save(); closeSheet(); break; }
    case 'campDel': ask('למחוק את הקמפיין? התכנים יישארו.','מחיקה',()=>{ S.campaigns=S.campaigns.filter(k=>k.id!==editing.camp); S.content.forEach(c=>{ if(c.campaign===editing.camp) c.campaign=''; }); save(); }); return;
    default: return;
  }
  render();
});
