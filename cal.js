/* ===== יומן 2.0 =====
   תצוגות יום / 3 ימים / שבוע / חודש, גרירה ושינוי משך, התנגשויות, סוגי ימים, תאריך עברי וחגים. */
'use strict';
const CH0 = 6, CH1 = 23;
Object.assign(UI, { calView: window.innerWidth >= 700 ? 'week' : 'day', calDate: dkey(today()), calList:false, sel:new Set() });

/* ---------- תאריכים ---------- */
const dOf = dk => parseKey(dk);
const wkOf = dk => wkey(dOf(dk));
function tasksOn(dk){ const d=dOf(dk); return getWeek(wkey(d)).filter(t=>t.day===d.getDay()).sort((a,b)=>t2m(a.start)-t2m(b.start)); }
function previewOn(dk){ // בלי ליצור שבוע חדש (לתצוגת חודש)
  const d=dOf(dk), k=wkey(d);
  const src = S.weeks[k] || S.templates;
  return src.filter(t=>t.day===d.getDay());
}
function findTask(id){ for(const k of Object.keys(S.weeks)){ const t=S.weeks[k].find(x=>x.id===id); if(t) return {wk:k,t}; } return null; }
function dateKeyOf(wk,day){ return dkey(addDays(parseKey(wk),day)); }
const fmtDM = d => `${d.getDate()}.${d.getMonth()+1}`;

/* ---------- עברי וחגים (ספריית hebcal, נטענת ברקע) ---------- */
const HEB = { lib:null, years:{}, loading:false };
function loadHebcal(){
  if(HEB.lib || HEB.loading || HEB.tried || S.settings2.hebrew===false) return;
  HEB.loading = true; HEB.tried = true;
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@hebcal/core@6.17.1/dist/bundle.min.js';
  s.onload = () => { HEB.lib = window.hebcal || null; HEB.loading=false; if(HEB.lib && !document.getElementById('ov') && !isTyping()) render(); };
  s.onerror = () => { HEB.loading=false; };
  document.head.appendChild(s);
}
const noNiqqud = s => String(s||'').replace(/[\u0591-\u05C7]/g,'');
function hebYear(y){
  if(!HEB.lib) return {};
  if(HEB.years[y]) return HEB.years[y];
  const map = {};
  try{
    const {HebrewCalendar, Location, flags} = HEB.lib;
    const loc = new Location(31.8014, 34.6435, true, 'Asia/Jerusalem', 'Ashdod', 'IL');
    const evs = HebrewCalendar.calendar({start:new Date(y,0,1), end:new Date(y,11,31), il:true, candlelighting:true, location:loc, locale:'he', sedrot:false, omer:false});
    evs.forEach(e=>{
      const k = dkey(e.getDate().greg()); const f = e.getFlags();
      const it = (map[k] = map[k] || {names:[], chag:false, erev:false, candles:'', havdalah:''});
      if(f & flags.LIGHT_CANDLES || f & flags.LIGHT_CANDLES_TZEIS){ if(e.eventTime) it.candles = e.eventTime.toTimeString().slice(0,5); return; }
      if(f & flags.CHANUKAH_CANDLES) { return; }
      if(e.desc==='Havdalah'){ if(e.eventTime) it.havdalah = e.eventTime.toTimeString().slice(0,5); return; }
      if(e.eventTime) return;
      if(f & flags.DAF_YOMI || f & flags.PARSHA_HASHAVUA || f & flags.MOLAD || f & flags.SHABBAT_MEVARCHIM) return;
      it.names.push(noNiqqud(e.render('he')).replace(/^ערב /,'ערב '));
      if(f & flags.CHAG) it.chag = true;
      if(f & flags.EREV) it.erev = true;
    });
  }catch(e){}
  return (HEB.years[y] = map);
}
function hebInfo(dk){ const d=dOf(dk); return (hebYear(d.getFullYear())[dk]) || {names:[],chag:false,erev:false,candles:'',havdalah:''}; }
function hebDate(dk, short){
  const d = dOf(dk);
  try{
    if(HEB.lib){ const h = new HEB.lib.HDate(d); const g = noNiqqud(h.renderGematriya(true)); return short ? g.split(' ')[0] : g.replace(/\s[^\s]+$/, ''); }
    const s = new Intl.DateTimeFormat('he-u-ca-hebrew',{day:'numeric',month:'long'}).format(d);
    return short ? s.split(' ')[0] : s;
  }catch(e){ return ''; }
}

/* ---------- התנגשויות ופריסה ---------- */
const overlap = (a,b) => t2m(a.start) < t2m(b.end) && t2m(b.start) < t2m(a.end);
function clashIds(list){
  const ids = new Set(), L = list.filter(t=>t.cat!=='rest' && t2m(t.end)>t2m(t.start));
  for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++) if(overlap(L[i],L[j])){ ids.add(L[i].id); ids.add(L[j].id); }
  return ids;
}
function layout(items){
  const lanes=[]; items.forEach(t=>{ let i=0; while(lanes[i]!==undefined && lanes[i] > t2m(t.start)) i++; lanes[i]=t2m(t.end); t._lane=i; });
  items.forEach(t=>{ const g=items.filter(o=>overlap(o,t)); t._n = Math.max(1, ...g.map(o=>o._lane+1)); });
}

/* ---------- מסך היומן ---------- */
function rCal(){
  loadHebcal();
  const d = dOf(UI.calDate), v = UI.calView;
  let title, dates=[];
  if(v==='day'){ dates=[UI.calDate]; title = `${DAYS[d.getDay()]} ${fmtDM(d)}`; }
  else if(v==='3'){ dates=[0,1,2].map(i=>dkey(addDays(d,i))); title = `${fmtDM(d)} – ${fmtDM(addDays(d,2))}`; }
  else if(v==='week'){ const ws=weekStart(d); dates=[0,1,2,3,4,5,6].map(i=>dkey(addDays(ws,i))); title = `${fmtDM(ws)} – ${fmtDM(addDays(ws,6))}`; }
  else { title = d.toLocaleDateString('he-IL',{month:'long',year:'numeric'}); }
  const isToday = dates.includes(dkey(today())) || (v==='month' && d.getMonth()===today().getMonth() && d.getFullYear()===today().getFullYear());
  const nav = `<div class="cal-top">
    <button class="iconbtn" data-k="calMove" data-v="-1" aria-label="הקודם">${ICONS.prev}</button>
    <div class="cal-title"><div class="serif">${esc(title)}</div><div class="muted tiny">${v==='day'?esc(hebDate(UI.calDate)):''}${isToday?'':` <button class="linkbtn" data-k="calToday">להיום</button>`}</div></div>
    <button class="iconbtn" data-k="calMove" data-v="1" aria-label="הבא">${ICONS.next}</button></div>`;
  const views = `<div class="seg">${[['day','יום'],['3','3 ימים'],['week','שבוע'],['month','חודש']].map(([k,n])=>`<button class="${v===k?'on':''}" data-k="calView" data-v="${k}">${n}</button>`).join('')}<button data-k="calMenu">${ICONS.more}</button></div>`;
  let body;
  if(v==='month') body = monthView(d);
  else if(v==='day' && UI.calList) body = dayBar(UI.calDate) + dayList(UI.calDate);
  else body = (v==='day'? dayBar(UI.calDate) : '') + timeGrid(dates);
  return header('יומן','') + nav + views + body;
}

function dayBar(dk){
  const ov = S.overrides[dk], typ = ov && S.dayTypes.find(x=>x.id===ov.type);
  const hi = hebInfo(dk), list = tasksOn(dk), cl = clashIds(list), pr = progressOf(list);
  const sugg = !ov && (hi.chag || hi.erev) ? `<div class="banner" style="margin:8px 0 0">${esc(hi.names.join(' · '))}. להחליף את סדר היום?<button class="btn" style="margin-top:8px;padding:10px" data-k="dayType" data-v="${dk}">בחירת סוג יום</button></div>` : '';
  return `<div class="card daybar">
    <div class="row" style="align-items:center;gap:8px">
      <button class="pill big" data-k="dayType" data-v="${dk}">${typ?esc((typ.icon||'')+' '+typ.name):'שגרה רגילה'} ▾</button>
      <button class="pill big" data-k="calList">${UI.calList?'לוח שעות':'רשימה'}</button>
      <span class="muted tiny" style="flex:none">${pr.done}/${pr.total}</span>
    </div>
    ${hi.names.length||hi.candles?`<div class="tiny" style="margin-top:8px">${esc(hi.names.join(' · '))}${hi.candles?` · הדלקת נרות ${hi.candles}`:''}${hi.havdalah?` · הבדלה ${hi.havdalah}`:''}</div>`:''}
    ${cl.size?`<div class="clashnote">⚠ ${cl.size} משימות חופפות ביום הזה</div>`:''}
  </div>${sugg}`;
}

function timeGrid(dates){
  const v = UI.calView, hh = v==='day'?58:v==='3'?50:42, tk = dkey(today());
  const cols = dates.length;
  let head = `<div class="tg-h" style="grid-template-columns:38px repeat(${cols},minmax(0,1fr))"><div></div>`;
  dates.forEach(dk=>{ const d=dOf(dk), hi=hebInfo(dk), ov=S.overrides[dk], typ=ov&&S.dayTypes.find(x=>x.id===ov.type);
    head += `<button class="tg-d ${dk===tk?'today':''} ${hi.chag?'chag':''}" data-k="openDay" data-v="${dk}"><span>${DSHORT[d.getDay()]} <small>${esc(hebDate(dk,true))}</small></span><b>${d.getDate()}</b>${cols>1&&(hi.names.length||typ)?`<i>${esc(typ?(typ.icon||'•'):hi.names[0].slice(0,10))}</i>`:''}</button>`; });
  head += '</div>';
  if(cols===1) head='';
  let times=''; for(let h=CH0; h<CH1; h++) times += `<div style="height:${hh}px">${h}:00</div>`;
  let body = '';
  dates.forEach(dk=>{
    const items = tasksOn(dk).map(t=>({...t})); const cl = clashIds(items); layout(items);
    let lines=''; for(let h=0; h<CH1-CH0; h++) lines += `<div class="hl" style="top:${h*hh}px"></div>`;
    const evs = items.map(t=>{
      const s=Math.max(t2m(t.start),CH0*60), e=Math.min(Math.max(t2m(t.end),t2m(t.start)+15),CH1*60); if(e<=s) return '';
      const top=(s-CH0*60)/60*hh, h=Math.max(18,(e-s)/60*hh-2), w=100/t._n, tall=h>=34;
      return `<div class="ev2 ${t.done?'done':''} ${cl.has(t.id)?'clash':''}" data-ev="${t.id}" data-dk="${dk}" style="${catStyle(t.cat)};top:${top}px;height:${h}px;right:calc(${t._lane*w}% + 1px);width:calc(${w}% - 3px)">
        <b>${esc(t.title)}</b>${tall?`<span>${tr(t.start,t.end)}</span>`:''}${h>=26?'<i class="rs" data-rs="1" aria-label="שינוי משך"></i>':''}</div>`;
    }).join('');
    let nowl=''; if(dk===tk){ const n=new Date(), m=n.getHours()*60+n.getMinutes(); if(m>=CH0*60&&m<CH1*60) nowl=`<div class="nowline" style="top:${(m-CH0*60)/60*hh}px"></div>`; }
    body += `<div class="tg-col ${dOf(dk).getDay()===6?'sat':''}" data-col="${dk}" style="height:${(CH1-CH0)*hh}px">${lines}${evs}${nowl}</div>`;
  });
  return `<div class="tgrid" style="--hh:${hh}px">${head}<div class="tg-b" id="tgb" data-hh="${hh}" style="grid-template-columns:38px repeat(${cols},minmax(0,1fr))"><div class="tg-t">${times}</div>${body}</div></div>
  <div class="muted tiny" style="margin-top:8px">הקשה – עריכה · לחיצה ארוכה וגרירה – העברה · גרירת הפס התחתון – שינוי משך · הקשה על שטח ריק – משימה חדשה</div>`;
}

function dayList(dk){
  const L = tasksOn(dk), cl = clashIds(L), k = wkOf(dk), sel = UI.sel;
  const bar = sel.size ? `<div class="selbar"><span>${sel.size} נבחרו</span><button data-k="selDup">שכפול</button><button data-k="selMove">העברה</button><button data-k="selDel">מחיקה</button><button data-k="selClear">ביטול</button></div>`
    : `<div class="muted tiny" style="margin:2px 2px 8px">לבחירה מרובה: הקשה על העיגול שמימין</div>`;
  return bar + (L.length ? L.map(t=>`<div class="task ${t.done?'done':''} ${cl.has(t.id)?'clashrow':''}" style="${catStyle(t.cat)}">
    <button class="selc ${sel.has(t.id)?'on':''}" data-k="selTog" data-v="${t.id}" aria-label="בחירה"></button>
    <div class="body" data-a="edit" data-w="${k}" data-id="${t.id}"><div class="title">${esc(t.title)}</div><div class="meta">${tr(t.start,t.end)} · ${CATS[t.cat]?.n||''}${cl.has(t.id)?' · חופף':''}</div></div>
    <button class="chk ${t.done?'on':''}" data-a="toggle" data-w="${k}" data-id="${t.id}" aria-label="בוצע"></button></div>`).join('') : '<div class="empty">אין משימות ביום הזה</div>');
}

function monthView(d){
  const m0 = new Date(d.getFullYear(), d.getMonth(), 1), start = weekStart(m0), tk = dkey(today());
  const dim = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate(), rows = Math.ceil((m0.getDay()+dim)/7);
  let cells = '';
  for(let i=0;i<rows*7;i++){
    const day = addDays(start,i), dk = dkey(day), inM = day.getMonth()===d.getMonth();
    const hi = hebInfo(dk), ov = S.overrides[dk], typ = ov && S.dayTypes.find(x=>x.id===ov.type);
    const L = previewOn(dk).filter(t=>t.cat!=='rest');
    const cats = [...new Set(L.map(t=>t.cat))].slice(0,4);
    cells += `<button class="mc ${inM?'':'out'} ${dk===tk?'today':''} ${hi.chag?'chag':''}" data-k="openDay" data-v="${dk}">
      <span class="mn">${day.getDate()}</span><span class="mh">${esc(hebDate(dk,true))}</span>
      ${typ?`<span class="mt">${esc((typ.icon||'')+' '+typ.name)}</span>`:hi.names.length?`<span class="mt">${esc(hi.names[0])}</span>`:''}
      <span class="md">${cats.map(c=>`<i style="background:${CATS[c].d}"></i>`).join('')}</span></button>`;
  }
  return `<div class="mgrid">${DSHORT.map(x=>`<div class="mhd">${x}</div>`).join('')}${cells}</div>
  <div class="legend">${Object.values(CATS).filter(c=>c.n!=='מנוחה').map(c=>`<span><i style="background:${c.d}"></i>${c.n}</span>`).join('')}</div>`;
}

/* ---------- עריכת משימה (מבוססת תאריך) ---------- */
function taskSheet(w,t,isNew){
  const dk = isNew ? (t._dk || dkey(today())) : dateKeyOf(w,t.day);
  editing = {w,id:t.id,isNew,cat:t.cat,dk};
  openSheet(`<h2 class="serif">${isNew?'משימה חדשה':'עריכת משימה'}</h2>
  <label class="f">מה עושים?</label><input class="inp" id="fT" value="${esc(t.title)}" placeholder="למשל: צילום רילס">
  <label class="f">קטגוריה</label><div class="chips" id="fC">${Object.entries(CATS).map(([k,c])=>`<button data-a="pickCat" data-v="${k}" class="${t.cat===k?'on':''}" style="--cat:${c.c}">${c.n}</button>`).join('')}</div>
  <div class="row"><div><label class="f">תאריך</label><input class="inp" type="date" id="fDt" value="${dk}"></div></div>
  <div class="row"><div><label class="f">התחלה</label><input class="inp" type="time" id="fS" value="${t.start}" step="300"></div><div><label class="f">סיום</label><input class="inp" type="time" id="fE" value="${t.end}" step="300"></div></div>
  <label class="f">הערה</label><textarea class="inp" id="fN">${esc(t.note||'')}</textarea>
  <div class="switch">${isNew?'משימה קבועה – חוזרת כל שבוע':(t.tplId?'לעדכן גם בשגרה הקבועה':'להפוך למשימה קבועה')}<button class="tg" id="fR" data-a="tg"></button></div>
  <button class="btn" data-k="saveTask">שמירה</button>
  ${isNew?'':`<div class="btns"><button class="btn ghost" data-k="dupTask">שכפול</button><button class="btn ghost" data-k="tomorrow">העברה למחר</button></div>
  <div class="btns"><button class="btn ghost" data-k="icsTask">ליומן הטלפון</button><button class="btn danger" style="margin:0" data-k="delTask">מחיקה</button></div>`}`);
}
function newTask(dk, start){
  dk = dk || (UI.tab==='week' ? UI.calDate : dkey(today()));
  const n = new Date(); let st = start!=null ? start : Math.min(22*60, Math.ceil((n.getHours()*60+n.getMinutes())/15)*15);
  if(start==null && dk!==dkey(today())) st = 10*60;
  taskSheet(wkOf(dk),{id:uid(),title:'',cat:'errands',day:dOf(dk).getDay(),start:m2t(st),end:m2t(Math.min(st+30,23*60+45)),note:'',_dk:dk},true);
}
function moveTask(t, fromWk, toDk, start, end){
  const toWk = wkOf(toDk), day = dOf(toDk).getDay();
  if(toWk !== fromWk){ S.weeks[fromWk] = getWeek(fromWk).filter(x=>x.id!==t.id); getWeek(toWk).push(t); }
  t.day = day; if(start) t.start = start; if(end) t.end = end; t.edited = true;
}
function clashWarn(dk, id){
  const L = tasksOn(dk), t = L.find(x=>x.id===id); if(!t || t.cat==='rest') return;
  const o = L.find(x=>x.id!==id && x.cat!=='rest' && overlap(x,t));
  if(o) toast(`שימי לב: חופף ל"${o.title}" (${trT(o.start,o.end)})`);
}
function saveTask2(){
  const title = $('#fT').value.trim(); if(!title){ toast('כתבי שם למשימה'); return; }
  const cat = editing.cat, dk = $('#fDt').value || editing.dk, start=$('#fS').value, end=$('#fE').value||start, note=$('#fN').value.trim();
  const rec = $('#fR').classList.contains('on'), day = dOf(dk).getDay();
  if(t2m(end)<t2m(start)){ toast('שעת הסיום לפני שעת ההתחלה'); return; }
  if(day===6 && ['work','business','content','course'].includes(cat)){ toast('שבת היא יום מנוחה – כדאי לשבץ ביום אחר 🤍'); return; }
  const data = {title,cat,start,end,note};
  let id = editing.id;
  if(editing.isNew){
    const inst = {id,...data,day,done:false,star:false};
    if(rec){ const tp={id:uid(),...data,day}; S.templates.push(tp); inst.tplId=tp.id; tplPropagate(tp); }
    getWeek(wkOf(dk)).push(inst);
  } else {
    const f = findTask(id); if(!f) return; const t = f.t;
    Object.assign(t, data); moveTask(t, f.wk, dk);
    if(rec){
      if(t.tplId){ const tp=S.templates.find(x=>x.id===t.tplId); if(tp){ Object.assign(tp,data,{day}); tplUpdateFuture(tp); } t.edited=false; }
      else { const tp={id:uid(),...data,day}; S.templates.push(tp); t.tplId=tp.id; tplPropagate(tp); }
    }
  }
  save(); closeSheet(); render(); toast('נשמר'); clashWarn(dk,id);
}

/* ---------- שגרה קבועה: עדכון קדימה בלבד ---------- */
function futureWeeks(){ const cur = wkey(today()); return Object.keys(S.weeks).filter(k=>k>=cur); }
const isFutureDate = (k,day) => dateKeyOf(k,day) >= dkey(today());
function tplPropagate(tp){ futureWeeks().forEach(k=>{ if(isFutureDate(k,tp.day) && !S.weeks[k].some(t=>t.tplId===tp.id) && !S.overrides[dateKeyOf(k,tp.day)]) S.weeks[k].push({...tp,id:uid(),tplId:tp.id,done:false,star:false}); }); }
function tplUpdateFuture(tp){ futureWeeks().forEach(k=>S.weeks[k].forEach(t=>{ if(t.tplId===tp.id && !t.edited && !t.done && isFutureDate(k,t.day)) Object.assign(t,{title:tp.title,cat:tp.cat,day:tp.day,start:tp.start,end:tp.end,note:tp.note||''}); })); }
function tplRemoveFuture(id){ futureWeeks().forEach(k=>{ S.weeks[k] = S.weeks[k].filter(t=>!(t.tplId===id && !t.done && isFutureDate(k,t.day))); }); }

/* ---------- סוגי ימים ---------- */
function defaultDayTypes(){
  const tp = d => S.templates.filter(t=>t.day===d && t.tag!=='morning').concat(S.templates.filter(t=>t.day===d && t.tag==='morning'))
    .map(t=>({title:t.title,cat:t.cat,start:t.start,end:t.end,note:t.note||''})).sort((a,b)=>t2m(a.start)-t2m(b.start));
  const sun = tp(0);
  return [
    {id:'short', name:'יום מקוצר', icon:'🕛', builtin:true, tasks: sun.filter(t=>(t2m(t.end)<=11*60+30 && t.cat!=='rest') || t2m(t.start)>=15*60+15).concat([
      {title:'הודעות וסידור העמדה',cat:'business',start:'11:30',end:'12:00',note:''},{title:'ארוחה ומנוחה',cat:'rest',start:'12:00',end:'12:30',note:''},{title:'זמן פנוי / סידורים',cat:'errands',start:'12:30',end:'15:15',note:''}])},
    {id:'off', name:'יום חופש', icon:'🌿', builtin:true, tasks: sun.filter(t=>!['work','business','content'].includes(t.cat)).concat([
      {title:'זמן לעצמי',cat:'personal',start:'09:00',end:'11:30',note:''},{title:'זמן פנוי',cat:'rest',start:'12:00',end:'15:00',note:''}])},
    {id:'sick', name:'יום מחלה', icon:'🤒', builtin:true, tasks:[
      {title:'בוקר עם הילדה',cat:'agam',start:'07:00',end:'07:45',note:''},{title:'פיזור לגן',cat:'agam',start:'07:45',end:'08:25',note:''},
      {title:'מנוחה – ביטול או העברת לקוחות',cat:'rest',start:'08:30',end:'15:00',note:'לעדכן לקוחות ב-Dibs'},{title:'איסוף מהגן',cat:'agam',start:'15:15',end:'15:55',note:''},
      {title:'ארוחת ערב',cat:'agam',start:'17:30',end:'18:00',note:''},{title:'השכבה (אבא)',cat:'agam',start:'18:00',end:'19:00',note:''},{title:'מנוחה ושינה מוקדמת',cat:'rest',start:'19:00',end:'21:30',note:''}]},
    {id:'event', name:'אירוע מיוחד', icon:'✨', builtin:true, askEvent:true, tasks:[]},
    {id:'erev', name:'ערב חג', icon:'🍷', builtin:true, tasks: tp(5)},
    {id:'chag', name:'חג', icon:'🕯', builtin:true, tasks: tp(6).filter(t=>t.cat!=='personal').map(t=>t.cat==='shabbat'?{...t,title:'חג שמח: מנוחה, משפחה וזמן ביחד'}:t)}
  ];
}
function dayTypeSheet(dk){
  const ov = S.overrides[dk], L = tasksOn(dk), d = dOf(dk);
  openSheet(`<h2 class="serif">סוג היום · ${DAYS[d.getDay()]} ${fmtDM(d)}</h2>
  <div class="chips" id="dtC">${S.dayTypes.map(t=>`<button data-k="dtPick" data-v="${t.id}" style="--cat:var(--white)" class="${ov&&ov.type===t.id?'on':''}">${esc((t.icon||'')+' '+t.name)}</button>`).join('')}</div>
  <div id="dtEv" hidden><label class="f">שם האירוע</label><input class="inp" id="dtEvN" placeholder="למשל: חתונה"><div class="row"><div><label class="f">התחלה</label><input class="inp" type="time" id="dtEvS" value="19:00"></div><div><label class="f">סיום</label><input class="inp" type="time" id="dtEvE" value="23:00"></div></div></div>
  <label class="f">עד תאריך (לטווח של כמה ימים – לא חובה)</label><input class="inp" type="date" id="dtTo" min="${dk}">
  <label class="f">אילו משימות לשמור ביום הזה?</label>
  <div class="card" style="padding:4px 12px;max-height:34vh;overflow:auto">${L.map(t=>`<label class="li" style="cursor:pointer"><input type="checkbox" class="dtKeep" value="${t.id}" ${!t.tplId?'checked':''} style="width:20px;height:20px;accent-color:var(--ink)"><div class="tx">${esc(t.title)}<div class="muted tiny">${tr(t.start,t.end)}${t.tplId?' · שגרה':' · חד-פעמית'}</div></div></label>`).join('')||'<div class="empty">אין משימות</div>'}</div>
  <div class="muted tiny" style="margin-bottom:8px">בטווח של כמה ימים נשמרות אוטומטית רק המשימות החד-פעמיות. השגרה הקבועה עצמה לא משתנה.</div>
  <button class="btn" data-k="dtApply" data-v="${dk}">החלה</button>
  ${ov?`<button class="btn ghost" data-k="dtRestore" data-v="${dk}">חזרה לשגרה הרגילה</button>`:''}
  <div class="btns"><button class="btn ghost" data-k="dtSaveAs" data-v="${dk}">שמירת היום כתבנית</button><button class="btn ghost" data-k="dtManage">עריכת סוגי הימים</button></div>`);
  editing = {dtType: ov ? ov.type : null};
}
function applyDayType(typeId, from, to, keepIds, extra){
  const typ = S.dayTypes.find(x=>x.id===typeId); if(!typ) return 0;
  let n=0, d=dOf(from); const end = to && to>from ? to : from;
  while(dkey(d) <= end && n < 62){
    const dk = dkey(d); restoreDay(dk, true);
    const W = getWeek(wkOf(dk)), day = d.getDay();
    const dayL = W.filter(t=>t.day===day);
    const keep = new Set(typ.askEvent ? dayL.map(t=>t.id) : (keepIds && dk===from ? keepIds : dayL.filter(t=>!t.tplId).map(t=>t.id)));
    const removed = dayL.filter(t=>!keep.has(t.id));
    S.weeks[wkOf(dk)] = W.filter(t=>!(t.day===day && !keep.has(t.id)));
    const add = (typ.askEvent && extra ? [extra] : typ.tasks).map(x=>({...x,id:uid(),day,done:false,star:false,fromType:typeId}));
    if(!(day===6 && typ.tasks.some(x=>['work','business'].includes(x.cat)))) S.weeks[wkOf(dk)].push(...add);
    S.overrides[dk] = {type:typeId, removed, added:add.map(x=>x.id)};
    d = addDays(d,1); n++;
  }
  save(); return n;
}
function restoreDay(dk, silent){
  const ov = S.overrides[dk]; if(!ov) return;
  const k = wkOf(dk), W = getWeek(k), add = new Set(ov.added||[]);
  S.weeks[k] = W.filter(t=>!add.has(t.id)).concat(ov.removed||[]);
  delete S.overrides[dk];
  if(!silent){ save(); }
}
function dayTypesManage(){
  openSheet(`<h2 class="serif">סוגי ימים</h2>
  <div class="muted tiny" style="margin-bottom:10px">כל סוג יום הוא סדר יום מוכן שאפשר להחיל על תאריך או על טווח תאריכים, ולחזור ממנו לשגרה בלחיצה.</div>
  ${S.dayTypes.map(t=>`<div class="card" style="padding:12px 15px;margin-bottom:8px" data-k="dtEdit" data-v="${t.id}"><b style="font-weight:500">${esc((t.icon||'')+' '+t.name)}</b><div class="muted tiny">${t.askEvent?'מוסיף אירוע לשגרה הקיימת':t.tasks.length+' משימות'}</div></div>`).join('')}
  <button class="btn ghost" data-k="dtNew">+ סוג יום חדש</button>`);
}
function dtEditSheet(id){
  const t = S.dayTypes.find(x=>x.id===id); if(!t) return;
  editing = {dtEdit:id};
  openSheet(`<h2 class="serif">${esc((t.icon||'')+' '+t.name)}</h2>
  <div class="row"><div style="flex:0 0 70px"><label class="f">סמל</label><input class="inp" id="dtI" value="${esc(t.icon||'')}"></div><div><label class="f">שם</label><input class="inp" id="dtN" value="${esc(t.name)}"></div></div>
  ${t.askEvent?'<div class="muted tiny">סוג זה מוסיף אירוע אחד לסדר היום הקיים.</div>':
  `${t.tasks.slice().sort((a,b)=>t2m(a.start)-t2m(b.start)).map((x,i)=>`<div class="li"><span class="tiny muted" style="width:76px">${tr(x.start,x.end)}</span><div class="tx">${esc(x.title)}</div><button class="del" data-k="dtTaskDel" data-v="${t.tasks.indexOf(x)}">×</button></div>`).join('')}
  <div class="sec-t">הוספת משימה</div>
  <input class="inp" id="dtTT" placeholder="שם המשימה">
  <div class="row"><div><input class="inp" type="time" id="dtTS" value="09:00"></div><div><input class="inp" type="time" id="dtTE" value="10:00"></div><div><select class="inp" id="dtTC">${Object.entries(CATS).map(([k,c])=>`<option value="${k}">${c.n}</option>`).join('')}</select></div></div>
  <button class="btn ghost" data-k="dtTaskAdd">הוספה</button>`}
  <button class="btn" data-k="dtSaveMeta">שמירה</button>
  ${t.builtin?'':`<button class="btn danger" data-k="dtDelete">מחיקת סוג היום</button>`}`);
}

/* ---------- עורך השגרה הקבועה ---------- */
let rDay = 0;
function routineSheet(day){
  if(day!=null) rDay = day;
  const L = S.templates.filter(t=>t.day===rDay).sort((a,b)=>t2m(a.start)-t2m(b.start));
  openSheet(`<h2 class="serif">השגרה הקבועה</h2>
  <div class="muted tiny" style="margin-bottom:8px">שינוי כאן מתעדכן בכל הימים מהיום והלאה. ימים שכבר עברו ומשימות שערכת ידנית לא משתנים.</div>
  <div class="days">${DSHORT.map((x,i)=>`<button class="${i===rDay?'on':''}" data-k="rtDay" data-v="${i}"><b>${x}</b></button>`).join('')}</div>
  ${L.map(t=>`<div class="task" style="${catStyle(t.cat)};margin-bottom:5px"><div class="body" data-k="rtEdit" data-v="${t.id}"><div class="title">${esc(t.title)}</div><div class="meta">${tr(t.start,t.end)} · ${CATS[t.cat]?.n||''}</div></div></div>`).join('')||'<div class="empty">אין משימות קבועות ביום הזה</div>'}
  <button class="btn ghost" data-k="rtEdit" data-v="">+ משימה קבועה ביום ${DAYS[rDay]}</button>`);
}
function rtEditSheet(id){
  const t = S.templates.find(x=>x.id===id) || {id:'',title:'',cat:'personal',day:rDay,start:'09:00',end:'09:30',note:''};
  editing = {rt:t.id, cat:t.cat};
  openSheet(`<h2 class="serif">${t.id?'עריכת משימה קבועה':'משימה קבועה חדשה'}</h2>
  <label class="f">שם</label><input class="inp" id="rtT" value="${esc(t.title)}">
  <label class="f">קטגוריה</label><div class="chips" id="fC">${Object.entries(CATS).map(([k,c])=>`<button data-a="pickCat" data-v="${k}" class="${t.cat===k?'on':''}" style="--cat:${c.c}">${c.n}</button>`).join('')}</div>
  <label class="f">יום</label><select class="inp" id="rtD">${DAYS.map((n,i)=>`<option value="${i}" ${t.day===i?'selected':''}>${n}</option>`).join('')}</select>
  <div class="row"><div><label class="f">התחלה</label><input class="inp" type="time" id="rtS" value="${t.start}"></div><div><label class="f">סיום</label><input class="inp" type="time" id="rtE" value="${t.end}"></div></div>
  <button class="btn" data-k="rtSave">שמירה</button>${t.id?'<button class="btn danger" data-k="rtDel">מחיקה מהשגרה</button>':''}`);
}

/* ---------- גרירה ושינוי משך (מגע ועכבר) ---------- */
const DR = { t:null, active:false, el:null, sx:0, sy:0, mode:'', task:null, wk:'', dk:'', s0:0, dur:0, hh:50, moved:false, justDragged:0, ns:0, ne:0, ndk:'' };
function dragStart(x, y, el, mode){
  const f = findTask(el.dataset.ev); if(!f) return;
  const grid = document.getElementById('tgb');
  Object.assign(DR,{active:true, el, mode, task:f.t, wk:f.wk, dk:el.dataset.dk, sx:x, sy:y, s0:t2m(f.t.start), dur:Math.max(15,t2m(f.t.end)-t2m(f.t.start)), hh:+grid.dataset.hh, moved:false, ns:t2m(f.t.start), ne:t2m(f.t.end), ndk:el.dataset.dk});
  el.classList.add('dragging'); if(navigator.vibrate) navigator.vibrate(8);
  showDragLabel();
}
function dragMove(x, y){
  if(!DR.active) return;
  const dm = Math.round(((y-DR.sy)/DR.hh*60)/15)*15;
  if(DR.mode==='resize'){
    DR.ne = Math.min(CH1*60, Math.max(DR.s0+15, DR.s0+DR.dur+dm)); DR.ns = DR.s0;
    DR.el.style.height = Math.max(18,(DR.ne-DR.s0)/60*DR.hh-2)+'px';
  } else {
    DR.ns = Math.max(0, Math.min(24*60-DR.dur, DR.s0+dm)); DR.ne = DR.ns+DR.dur;
    const col = document.elementsFromPoint(x,y).find(n=>n.dataset && n.dataset.col);
    if(col && col.dataset.col !== DR.ndk){ DR.ndk = col.dataset.col; col.appendChild(DR.el); DR.el.style.right='1px'; DR.el.style.width='calc(100% - 3px)'; }
    DR.el.style.top = ((Math.max(DR.ns,CH0*60)-CH0*60)/60*DR.hh)+'px';
  }
  DR.moved = DR.moved || dm!==0 || DR.ndk!==DR.dk;
  showDragLabel();
}
function showDragLabel(){ let b=DR.el.querySelector('.dl'); if(!b){ b=document.createElement('div'); b.className='dl'; DR.el.appendChild(b); } b.textContent = trT(m2t(DR.ns),m2t(DR.ne)); }
function dragEnd(){
  if(!DR.active) return; DR.active=false; DR.justDragged = Date.now();
  if(DR.moved){
    const t = DR.task;
    if(dOf(DR.ndk).getDay()===6 && ['work','business','content','course'].includes(t.cat)){ toast('שבת היא יום מנוחה – המשימה לא הועברה'); render(); return; }
    moveTask(t, DR.wk, DR.ndk, m2t(DR.ns), m2t(DR.ne)); save(); render();
    toast(DR.mode==='resize' ? `משך עודכן: ${trT(m2t(DR.ns),m2t(DR.ne))}` : `הועבר ל${DAYS[dOf(DR.ndk).getDay()]} ${m2t(DR.ns)}`); clashWarn(DR.ndk, t.id);
  } else render();
}
(function bindDrag(){
  let timer=null, start=null;
  document.addEventListener('touchstart', e=>{
    const ev = e.target.closest('.ev2'); if(!ev || e.touches.length>1) return;
    const p = e.touches[0]; start = {x:p.clientX, y:p.clientY, el:ev};
    if(e.target.closest('[data-rs]')){ e.preventDefault(); dragStart(p.clientX,p.clientY,ev,'resize'); return; }
    timer = setTimeout(()=>{ timer=null; dragStart(start.x,start.y,ev,'move'); }, 380);
  }, {passive:false});
  document.addEventListener('touchmove', e=>{
    const p = e.touches[0];
    if(DR.active){ e.preventDefault(); dragMove(p.clientX,p.clientY); return; }
    if(timer && start && (Math.abs(p.clientX-start.x)>8 || Math.abs(p.clientY-start.y)>8)){ clearTimeout(timer); timer=null; }
  }, {passive:false});
  const endT = ()=>{ if(timer){ clearTimeout(timer); timer=null; } if(DR.active) dragEnd(); };
  document.addEventListener('touchend', endT); document.addEventListener('touchcancel', endT);
  // עכבר (אייפד עם עכבר / מחשב)
  let md=null;
  document.addEventListener('mousedown', e=>{ const ev=e.target.closest('.ev2'); if(!ev) return; md={x:e.clientX,y:e.clientY,el:ev,rs:!!e.target.closest('[data-rs]')}; if(md.rs){ e.preventDefault(); dragStart(e.clientX,e.clientY,ev,'resize'); } });
  document.addEventListener('mousemove', e=>{ if(!md) return; if(!DR.active && (Math.abs(e.clientX-md.x)>6||Math.abs(e.clientY-md.y)>6)) dragStart(md.x,md.y,md.el,'move'); if(DR.active){ e.preventDefault(); dragMove(e.clientX,e.clientY); } });
  document.addEventListener('mouseup', ()=>{ md=null; if(DR.active) dragEnd(); });
})();

/* ---------- אירועים ---------- */
document.addEventListener('click', e=>{
  // הקשה על בלוק / שטח ריק בלוח השעות
  const ev = e.target.closest('.ev2');
  if(ev){ if(Date.now()-DR.justDragged<400) return; const f=findTask(ev.dataset.ev); if(f) taskSheet(f.wk,f.t,false); return; }
  const col = e.target.closest('.tg-col');
  if(col && !e.target.closest('[data-k]')){ const r=col.getBoundingClientRect(), hh=+document.getElementById('tgb').dataset.hh; const m=Math.round(((e.clientY-r.top)/hh*60 + CH0*60)/15)*15; newTask(col.dataset.col, Math.min(m,23*60)); return; }
  const el = e.target.closest('[data-k]'); if(!el) return;
  const k = el.dataset.k, v = el.dataset.v;
  switch(k){
    case 'calView': UI.calView=v; UI.sel.clear(); break;
    case 'calMove': { const d=dOf(UI.calDate), n=+v; UI.calDate = dkey(UI.calView==='month'? new Date(d.getFullYear(),d.getMonth()+n,1) : addDays(d, n*(UI.calView==='day'?1:UI.calView==='3'?3:7))); UI.sel.clear(); break; }
    case 'calToday': UI.calDate=dkey(today()); break;
    case 'openDay': UI.calDate=v; UI.calView='day'; UI.tab='week'; break;
    case 'calList': UI.calList=!UI.calList; UI.sel.clear(); break;
    case 'calMenu': openSheet(`<h2 class="serif">פעולות ביומן</h2>
      <button class="btn" data-k="dayType" data-v="${UI.calDate}">סוג יום לתאריך / טווח</button>
      <button class="btn ghost" data-k="routine">עריכת השגרה הקבועה</button>
      <button class="btn ghost" data-k="dtManage">עריכת סוגי הימים</button>
      <button class="btn ghost" data-a="dupPrev">שכפול השבוע הקודם לשבוע של ${fmtDM(weekStart(dOf(UI.calDate)))}</button>
      <button class="btn ghost" data-a="weekCal">ייצוא השבוע ליומן הטלפון</button>
      <button class="btn ghost" data-a="close">סגירה</button>`); UI.wk = wkOf(UI.calDate); return;
    case 'saveTask': saveTask2(); return;
    case 'dupTask': { const f=findTask(editing.id); if(!f) return; const c={...f.t,id:uid(),tplId:undefined,done:false,star:false,edited:true}; getWeek(f.wk).push(c); save(); closeSheet(); render(); toast('שוכפל'); return; }
    case 'tomorrow': { const f=findTask(editing.id); if(!f) return; const dk=dkey(addDays(dOf(dateKeyOf(f.wk,f.t.day)),1)); moveTask(f.t,f.wk,dk); f.t.done=false; save(); closeSheet(); render(); toast('הועבר למחר'); return; }
    case 'icsTask': { const f=findTask(editing.id); if(!f) return; const dk=dateKeyOf(f.wk,f.t.day); downloadICS([{s:icsDate(dk,f.t.start),e:icsDate(dk,f.t.end),t:f.t.title,n:f.t.note}]); return; }
    case 'delTask': { const f=findTask(editing.id); if(!f) return;
      if(f.t.tplId){ editing.tplId=f.t.tplId; editing.w=f.wk; openSheet(`<h2 class="serif">מחיקת משימה קבועה</h2><p class="muted">"${esc(f.t.title)}" חוזרת כל שבוע. מה למחוק?</p><button class="btn" data-a="delOnly">רק מהיום הזה</button><button class="btn ghost" data-k="delTplAll">מהשגרה הקבועה, מהיום והלאה</button><button class="btn ghost" data-a="close">ביטול</button>`); return; }
      S.weeks[f.wk]=S.weeks[f.wk].filter(x=>x.id!==f.t.id); save(); closeSheet(); render(); toast('נמחק'); return; }
    case 'delTplAll': { const id=editing.tplId; S.templates=S.templates.filter(x=>x.id!==id); tplRemoveFuture(id); S.weeks[editing.w]=S.weeks[editing.w].filter(x=>x.id!==editing.id); save(); closeSheet(); render(); toast('נמחק מהשגרה'); return; }
    case 'selTog': UI.sel.has(v)?UI.sel.delete(v):UI.sel.add(v); break;
    case 'selClear': UI.sel.clear(); break;
    case 'selDel': ask(`למחוק ${UI.sel.size} משימות מהיום הזה? השגרה הקבועה לא משתנה.`,'מחיקה',()=>{ [...UI.sel].forEach(id=>{ const f=findTask(id); if(f) S.weeks[f.wk]=S.weeks[f.wk].filter(x=>x.id!==id); }); UI.sel.clear(); save(); }); return;
    case 'selDup': case 'selMove': editing={selAct:k}; openSheet(`<h2 class="serif">${k==='selDup'?'שכפול':'העברה'} של ${UI.sel.size} משימות</h2><label class="f">לתאריך</label><input class="inp" type="date" id="selTo" value="${dkey(addDays(dOf(UI.calDate),1))}"><button class="btn" data-k="selGo">${k==='selDup'?'שכפול':'העברה'}</button>`); return;
    case 'selGo': { const to=$('#selTo').value; if(!to) return; if(dOf(to).getDay()===6){ toast('שבת היא יום מנוחה 🤍'); return; }
      [...UI.sel].forEach(id=>{ const f=findTask(id); if(!f) return; if(editing.selAct==='selDup'){ const c={...f.t,id:uid(),tplId:undefined,done:false,star:false,edited:true}; getWeek(wkOf(to)).push(c); c.day=dOf(to).getDay(); } else moveTask(f.t,f.wk,to); });
      UI.sel.clear(); save(); closeSheet(); toast('בוצע'); break; }
    case 'dayType': dayTypeSheet(v); return;
    case 'dtPick': { editing.dtType=v; document.querySelectorAll('#dtC button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); const ty=S.dayTypes.find(x=>x.id===v); $('#dtEv').hidden=!(ty&&ty.askEvent); return; }
    case 'dtApply': { const typ=editing.dtType; if(!typ){ toast('בחרי סוג יום'); return; } const ty2=S.dayTypes.find(x=>x.id===typ);
      let extra=null; if(ty2.askEvent){ const n=$('#dtEvN').value.trim(); if(!n){ toast('כתבי את שם האירוע'); return; } extra={title:n,cat:'personal',start:$('#dtEvS').value,end:$('#dtEvE').value,note:''}; }
      const keep=[...document.querySelectorAll('.dtKeep:checked')].map(x=>x.value);
      const n=applyDayType(typ, v, $('#dtTo').value, keep, extra); closeSheet(); render(); toast(n>1?`הוחל על ${n} ימים`:'סדר היום עודכן'); return; }
    case 'dtRestore': restoreDay(v); closeSheet(); render(); toast('חזרנו לשגרה הרגילה'); return;
    case 'dtSaveAs': ask('שם לתבנית היום החדשה','שמירה',name=>{ if(!name) return; S.dayTypes.push({id:'c'+uid(),name,icon:'⭐',tasks:tasksOn(v).map(t=>({title:t.title,cat:t.cat,start:t.start,end:t.end,note:t.note||''}))}); save(); toast('נשמר כסוג יום'); },'למשל: יום צילומים'); return;
    case 'dtManage': dayTypesManage(); return;
    case 'dtNew': ask('שם לסוג היום החדש','יצירה',name=>{ if(!name) return; const id='c'+uid(); S.dayTypes.push({id,name,icon:'⭐',tasks:[]}); save(); setTimeout(()=>dtEditSheet(id),50); },'למשל: יום צילומים'); return;
    case 'dtEdit': dtEditSheet(v); return;
    case 'dtTaskDel': { const t=S.dayTypes.find(x=>x.id===editing.dtEdit); t.tasks.splice(+v,1); save(); dtEditSheet(t.id); return; }
    case 'dtTaskAdd': { const t=S.dayTypes.find(x=>x.id===editing.dtEdit); const title=$('#dtTT').value.trim(); if(!title){ toast('כתבי שם'); return; } t.tasks.push({title,cat:$('#dtTC').value,start:$('#dtTS').value,end:$('#dtTE').value,note:''}); save(); dtEditSheet(t.id); return; }
    case 'dtSaveMeta': { const t=S.dayTypes.find(x=>x.id===editing.dtEdit); t.name=$('#dtN').value.trim()||t.name; t.icon=$('#dtI').value.trim(); save(); dayTypesManage(); toast('נשמר'); return; }
    case 'dtDelete': ask('למחוק את סוג היום? ימים שכבר הוחל עליהם לא ישתנו.','מחיקה',()=>{ S.dayTypes=S.dayTypes.filter(x=>x.id!==editing.dtEdit); save(); }); return;
    case 'routine': routineSheet(); return;
    case 'rtDay': routineSheet(+v); return;
    case 'rtEdit': rtEditSheet(v); return;
    case 'rtSave': { const title=$('#rtT').value.trim(); if(!title){ toast('כתבי שם'); return; } const data={title,cat:editing.cat,day:+$('#rtD').value,start:$('#rtS').value,end:$('#rtE').value};
      if(t2m(data.end)<t2m(data.start)){ toast('שעת הסיום לפני ההתחלה'); return; }
      if(data.day===6 && ['work','business','content','course'].includes(data.cat)){ toast('שבת היא יום מנוחה 🤍'); return; }
      if(editing.rt){ const tp=S.templates.find(x=>x.id===editing.rt); const oldDay=tp.day; Object.assign(tp,data); if(oldDay!==tp.day){ tplRemoveFuture(tp.id); tplPropagate(tp); } else tplUpdateFuture(tp); }
      else { const tp={id:uid(),...data,note:''}; S.templates.push(tp); tplPropagate(tp); }
      save(); routineSheet(data.day); toast('השגרה עודכנה מהיום והלאה'); return; }
    case 'rtDel': ask('למחוק מהשגרה הקבועה? המשימה תוסר מהיום והלאה.','מחיקה',()=>{ S.templates=S.templates.filter(x=>x.id!==editing.rt); tplRemoveFuture(editing.rt); save(); setTimeout(()=>routineSheet(),50); }); return;
    default: return;
  }
  render();
});
