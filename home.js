/* ===== מרכז שליטה, "חיים", הוספה מהירה, הגדרות וגיבוי ===== */
'use strict';
const CARD_NAMES = {now:'עכשיו והבא',energy:'אנרגיה ועומס',inbox:'מחכה לטיפול',progress:'התקדמות היום',top3:'שלוש החשובות',clients:'לקוחות והכנסות',free:'זמן פנוי',home:'הבית היום',habits:'הרגלים',timeline:'לוח הזמנים'};

/* ---------- נתונים מחושבים ---------- */
const nowMin = () => { const n=new Date(); return n.getHours()*60+n.getMinutes(); };
function inboxItems(){
  const tk = dkey(today()), nm = nowMin(), out = [];
  const L = tasksOn(tk);
  L.filter(t=>!t.done && !['rest','shabbat'].includes(t.cat) && t2m(t.end) <= nm && (t.star || !t.tplId)).forEach(t=>
    out.push({ico:'⏱',txt:`לא סומן: ${t.title}`,sub:trT(t.start,t.end),act:`data-a="toggle" data-w="${wkey(today())}" data-id="${t.id}"`,btn:'בוצע'}));
  if(typeof C!=='undefined' && C.leads && C.leads.length){
    const nw = C.leads.filter(l=>l.status==='new');
    if(nw.length) out.push({ico:'💬',txt: nw.length===1?`פנייה חדשה: ${nw[0].name}`:`${nw.length} פניות חדשות מהאתר`,sub:'לענות בהקדם',act:`data-h="leads"`,btn:'לטיפול'});
    C.leads.filter(l=>l.followup_on && l.followup_on<=tk && !['registered','lost'].includes(l.status)).forEach(l=>
      out.push({ico:'📞',txt:`לחזור ל${l.name}`,sub:l.interest_title||'מעקב ליד',act:`data-h="lead" data-v="${l.id}"`,btn:'פתיחה'}));
  }
  (S.content||[]).filter(c=>c.date && c.date<=tk && c.status!=='pub').forEach(c=>
    out.push({ico:'🎬',txt:`${c.date<tk?'באיחור':'לפרסם היום'}: ${c.t}`,sub:STATUSES.find(s=>s[0]===c.status)?.[1]||'',act:`data-a="cEdit" data-id="${c.id}"`,btn:'פתיחה'}));
  (S.courses||[]).forEach(c=>{ if(!c.date) return; const days=(parseKey(c.date)-parseKey(tk))/864e5; const open=c.check.filter(x=>!x.done).length;
    if(days>=0 && days<=14 && open) out.push({ico:'🎓',txt:`${c.n}: ${open} הכנות פתוחות`,sub:`בעוד ${Math.round(days)} ימים`,act:`data-h="course"`,btn:'פתיחה'}); });
  const tm = dkey(addDays(today(),1)), hi = typeof hebInfo==='function' ? hebInfo(tm) : null;
  if(hi && (hi.chag||hi.erev) && !S.overrides[tm]) out.push({ico:'🕯',txt:`מחר ${hi.names[0]}`,sub:'להחליף את סדר היום?',act:`data-k="dayType" data-v="${tm}"`,btn:'בחירה'});
  if(typeof extraInbox==='function') out.push(...extraInbox());
  return out;
}
function freeWindows(dk){
  const L = tasksOn(dk).filter(t=>t2m(t.end)>t2m(t.start)).map(t=>[t2m(t.start),t2m(t.end)]).sort((a,b)=>a[0]-b[0]);
  const from = dk===dkey(today()) ? Math.max(6*60+30, Math.ceil(nowMin()/5)*5) : 6*60+30, to = 22*60;
  const out=[]; let cur=from;
  L.forEach(([s,e])=>{ if(s>cur && s-cur>=20) out.push([cur,Math.min(s,to)]); cur=Math.max(cur,e); });
  if(to-cur>=20) out.push([cur,to]);
  return out.filter(([s,e])=>e>s);
}

/* ---------- מסך הבית ---------- */
function rDash(){
  const d = today(), tk = dkey(d), k = wkey(d);
  const L = tasksOn(tk), pr = progressOf(L), nm = nowMin();
  const cur = L.find(t=>t2m(t.start)<=nm && t2m(t.end)>nm), next = L.find(t=>t2m(t.start)>nm);
  const hour = d.getHours(), greet = hour<12?'בוקר טוב':hour<17?'צהריים טובים':hour<21?'ערב טוב':'לילה טוב';
  const hi = hebInfo(tk), hd = hebDate(tk);
  const inbox = inboxItems();
  const sub = d.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'}) + (hd?` · ${hd}`:'') + (hi.names.length?` · ${hi.names.join(' · ')}`:'') + (hi.candles?` · נרות ${hi.candles}`:'');
  const right = `<div style="display:flex;gap:8px"><button class="iconbtn" data-h="inbox" aria-label="מחכה לטיפול" style="position:relative">${ICONS.bell}${inbox.length?`<i class="bdg2">${inbox.length}</i>`:''}</button><button class="iconbtn" data-a="settings" aria-label="הגדרות">${ICONS.gear}</button></div>`;
  const C_ = {
    now: () => (cur||next) ? `<div class="card now compact"><div class="lbl">${cur?'עכשיו':'הבא בתור'}</div><div class="t serif">${esc((cur||next).title)}</div><div class="tm">${tr((cur||next).start,(cur||next).end)}${cur&&next?` · אחר כך ${next.start}: ${esc(next.title)}`:''}</div></div>` : '',
    energy: () => typeof energyCard==='function' ? energyCard() : '',
    progress: () => `<div class="card compact"><div class="hero" style="gap:14px">${ring(pr.pct)}<div><div class="msg">${kindMsg(pr.pct,pr.total)}</div><div class="muted tiny" style="margin-top:4px">${pr.done} מתוך ${pr.total} משימות</div></div></div></div>`,
    inbox: () => inbox.length ? `<div class="card compact"><h3>מחכה לטיפול <small>${inbox.length}</small></h3>${inbox.slice(0,3).map(inboxRow).join('')}${inbox.length>3?`<button class="linkbtn" data-h="inbox">עוד ${inbox.length-3} ←</button>`:''}</div>` : '',
    top3: () => { const st=L.filter(t=>t.star); return `<div class="card compact"><h3>שלוש החשובות <small>${st.length}/3</small></h3>${st.length?st.map(t=>taskRow(t,k)).join(''):'<div class="empty" style="padding:6px">סמני ☆ ליד משימה בלוח הזמנים</div>'}</div>`; },
    clients: () => { const cl=L.filter(t=>t.cat==='work' && /^לקוחה/.test(t.title)); const ym=tk.slice(0,7), mm=monthMoney(ym);
      return `<div class="card compact"><h3>לקוחות והכנסות</h3><div class="stat"><div><b>${cl.length}</b><span>לקוחות היום</span></div><div><b>${ils(cl.length*(+S.settings2.avgPrice||0))}</b><span>צפוי היום*</span></div><div><b>${ils(mm.inc)}</b><span>התקבל החודש</span></div></div>
      <div class="muted tiny" style="margin-top:6px">*הערכה לפי ${ils(S.settings2.avgPrice||0)} ללקוחה. התורים עצמם מנוהלים ב-Dibs.</div></div>`; },
    free: () => { const fw=freeWindows(tk); const tot=fw.reduce((a,[s,e])=>a+e-s,0);
      return `<div class="card compact"><h3>זמן פנוי היום <small>${tot?Math.floor(tot/60)+':'+pad(tot%60)+' שע׳':'אין'}</small></h3>${fw.slice(0,3).map(([s,e])=>`<div class="li"><div class="tx">${tr(m2t(s),m2t(e))}</div><button class="pill" data-k="openDay" data-v="${tk}">שיבוץ</button></div>`).join('')||'<div class="muted tiny">היום מלא. מנוחה ומרווחים כבר משובצים בו.</div>'}</div>`; },
    home: () => { const room=S.rooms.find(r=>r.day===d.getDay()); const done=S.cleanDone[k]||[]; const menu=(S.menu[k]||{})[d.getDay()]; const lw=(S.laundry[k]||{});
      return `<div class="card compact"><h3>הבית היום</h3>
      ${room?`<div class="li"><div class="tx">🧽 ${esc(room.n)}<div class="muted tiny">${room.tasks.filter(t=>done.includes(t.id)).length}/${room.tasks.length} משימות</div></div><button class="pill" data-h="clean">פתיחה</button></div>`:''}
      <div class="li"><div class="tx">🍲 ${menu?esc(menu):'<span class="muted">לא נקבע מה אוכלים</span>'}</div><button class="pill" data-h="menu">${menu?'תפריט':'קביעה'}</button></div>
      <div class="li"><div class="tx">🧺 כביסה</div><button class="pill ${lw[d.getDay()+'w']?'onp':''}" data-a="laundry" data-v="${d.getDay()}w">מכונה</button><button class="pill ${lw[d.getDay()+'f']?'onp':''}" data-a="laundry" data-v="${d.getDay()}f">קיפול</button></div></div>`; },
    habits: () => { const hl=S.habitLog[tk]||[]; return `<div class="card compact"><h3>הרגלים <small>${S.habits.filter(h=>habitDone(tk,h)).length}/${S.habits.length}</small></h3><div class="hab">${S.habits.map(h=>h.target?`<button class="${habitDone(tk,h)?'on':''}" data-l="hq" data-v="${h.id}" data-d="1">${esc(h.n)} ${hv(tk,h.id)}/${h.target} +</button>`:`<button class="${hl.includes(h.id)?'on':''}" data-a="habit" data-d="${tk}" data-id="${h.id}">${esc(h.n)}</button>`).join('')}</div></div>`; },
    timeline: () => { const up=L.filter(t=>t2m(t.end)>nm && t.cat!=='rest').slice(0,UI.dashAll?99:4);
      return `<div class="card compact"><h3>לוח הזמנים <small><button class="linkbtn" data-k="openDay" data-v="${tk}">ליומן ←</button></small></h3>${(UI.dashAll?L:up).map(t=>taskRow(t,k,{now:cur&&t.id===cur.id})).join('')||'<div class="empty" style="padding:6px">סיימת את היום 🤍</div>'}
      <button class="linkbtn" data-h="dashAll">${UI.dashAll?'הצגת הקרובות בלבד':'כל היום'}</button></div>`; }
  };
  const syncNote = Store.note ? `<div class="banner">${esc(Store.note)}</div>` : '';
  return header(`${greet}${S.settings2.name?', '+esc(S.settings2.name):''}`, esc(sub), right) + syncNote + phaseBanner() +
    S.homeCards.filter(c=>c.on).map(c=>C_[c.id]?C_[c.id]():'').join('') +
    `<button class="linkbtn" data-h="cards" style="display:block;margin:6px auto 0">התאמת הכרטיסים במסך</button>`;
}
function inboxRow(it){ return `<div class="li"><span style="width:22px;flex:none">${it.ico}</span><div class="tx">${esc(it.txt)}<div class="muted tiny">${esc(it.sub||'')}</div></div><button class="pill" ${it.act}>${it.btn}</button></div>`; }

/* ---------- חיים: בית ואישי ---------- */
function rLife(){
  const segs=[['clean','ניקיון'],['menu','תפריט'],['shop','קניות'],['laundry','כביסה'],['habits','הרגלים'],['goals','מטרות']];
  const w = pregWeek();
  const top = w? `<div class="card compact" style="background:var(--beige);border:0"><div class="hero" style="gap:14px"><div class="serif" style="font-size:30px">${w}</div><div><div>שבוע ${w} 🤍</div><div class="muted tiny">מנוחה ואוכל הם חלק מהתוכנית, לא בונוס.</div></div></div></div>`:'';
  const body = {clean:hClean,menu:hMenu,shop:hShop,laundry:hLaundry,habits:mHabits,goals:()=>goalsView('me')}[UI.lifeSeg]();
  return header('חיים','הבית, המשפחה ואני') + top + segbar(segs,'lifeSeg') + body;
}

/* ---------- הוספה מהירה ---------- */
function quickAdd(){
  openSheet(`<h2 class="serif">מה להוסיף?</h2>
  <div class="qa">
    <button data-h="qaTask"><span>🗓</span>משימה ביומן</button>
    <button data-h="qaMoney"><span>₪</span>הכנסה / הוצאה</button>
    <button data-h="qaIdea"><span>🎬</span>רעיון לתוכן</button>
    <button data-h="qaShop"><span>🛒</span>לרשימת הקניות</button>
  </div>`);
}
function moneySheet(){
  openSheet(`<h2 class="serif">הכנסה / הוצאה</h2>
  <div class="row"><input class="inp" id="qmA" type="number" inputmode="decimal" placeholder="סכום"><select class="inp" id="qmT"><option value="in">הכנסה</option><option value="out">הוצאה</option></select></div>
  <div class="row"><div><label class="f">תאריך</label><input class="inp" type="date" id="qmD" value="${dkey(today())}"></div><div><label class="f">שייך ל</label><select class="inp" id="qmW"><option value="biz">עסק</option><option value="home">בית</option></select></div></div>
  <input class="inp" id="qmN" placeholder="פירוט (לקוחה, חומרים, קניות…)">
  <button class="btn" data-h="qmSave">שמירה</button>`);
}

/* ---------- התאמת מסך הבית ---------- */
function cardsSheet(){
  openSheet(`<h2 class="serif">הכרטיסים במסך הבית</h2><div class="muted tiny" style="margin-bottom:8px">הפעלה, כיבוי וסדר.</div>
  ${S.homeCards.map((c,i)=>`<div class="li"><button class="tg ${c.on?'on':''}" data-h="cardTog" data-v="${c.id}"></button><div class="tx">${CARD_NAMES[c.id]}</div>
    <button class="pill" data-h="cardUp" data-v="${i}" ${i?'':'disabled'}>▲</button><button class="pill" data-h="cardDn" data-v="${i}" ${i<S.homeCards.length-1?'':'disabled'}>▼</button></div>`).join('')}
  <button class="btn ghost" data-a="close">סיום</button>`);
}

/* ---------- הגדרות וגיבוי ---------- */
function settingsSheet(){
  const st = Store.status==='cloud' ? 'מסונכרן ✓ נשמר באחסון הפרטי שלך ובמכשיר' : Store.status==='connecting' ? 'מתחבר…' : 'נשמר במכשיר הזה בלבד';
  const devCopy = (()=>{ try{ return !!localStorage.getItem('hashigra-device-copy'); }catch(e){ return false; } })();
  const v1Copy = (()=>{ try{ return !!localStorage.getItem('hashigra-backup-v1'); }catch(e){ return false; } })();
  openSheet(`<h2 class="serif">הגדרות</h2>
  <div class="card"><h3>שמירה וגיבוי</h3><div class="muted tiny" style="margin-bottom:8px">${st}.${S.lastBackup?' גיבוי אחרון: '+S.lastBackup.split('-').reverse().join('.'):''}</div>
    <button class="btn" data-h="bkCopy">העתקת גיבוי</button>
    <div class="muted tiny" style="margin:6px 2px 4px">מעתיק את כל הנתונים. הדביקי בהודעה לעצמך בוואטסאפ או בפתקים.</div>
    ${HAS_DL?'<button class="btn ghost" data-h="bkFile">שמירת קובץ גיבוי</button>':''}
    <button class="btn ghost" data-h="bkPaste">שחזור מגיבוי</button>
    ${v1Copy?'<button class="btn ghost" data-h="bkV1">שחזור לגרסה הקודמת (לפני השדרוג)</button>':''}
    ${devCopy?'<button class="btn ghost" data-h="bkDev">שחזור הנתונים הישנים של המכשיר הזה</button>':''}</div>
  <div class="card"><h3>השגרה</h3>
    <button class="btn ghost" data-k="routine">עריכת השגרה הקבועה</button>
    <button class="btn ghost" data-k="dtManage">עריכת סוגי הימים</button>
    <div class="btns"><button class="btn ${S.phase==='630'?'':'ghost'}" data-a="phase" data-v="630">קימה 6:30</button><button class="btn ${S.phase==='6'?'':'ghost'}" data-a="phase" data-v="6">קימה 6:00</button></div></div>
  <div class="card"><h3>מסך הבית</h3><button class="btn ghost" data-h="cards">התאמת הכרטיסים</button>
    <label class="f" style="margin-top:10px">מחיר ממוצע ללקוחה (להערכת הכנסה צפויה)</label><input class="inp" type="number" id="avgP" value="${+S.settings2.avgPrice||0}"></div>
  <div class="card"><h3>השם שלך (לברכה במסך הבית)</h3><input class="inp" id="nmIn" value="${esc(S.settings2.name||'')}" style="margin:0"></div>
  <div class="card"><h3>תאריך לידה משוער</h3><input class="inp" type="date" id="dueIn" value="${S.due||''}" style="margin:0"></div>
  <div class="card"><h3>יומן הטלפון</h3><button class="btn ghost" data-a="addAllCal">ייצוא השגרה הקבועה</button></div>
  <button class="btn ghost" data-a="close">סגירה</button>`);
  setTimeout(()=>{ const d=$('#dueIn'); if(d) d.onchange=()=>{ S.due=d.value; save(); }; const a=$('#avgP'); if(a) a.onchange=()=>{ S.settings2.avgPrice=+a.value||0; save(); }; const nm=$('#nmIn'); if(nm) nm.onchange=()=>{ S.settings2.name=nm.value.trim(); save(); render(); }; },0);
}
let HAS_DL = false, DL = null;
async function initDownloads(){ try{ DL = window.claude && window.claude.use ? await window.claude.use('downloads') : null; HAS_DL = !!DL; }catch(e){ HAS_DL=false; } }
async function saveFile(name, text, type){
  if(DL){ try{ await DL.save({filename:name, data:new Blob([text],{type})}); return true; }catch(e){ toast('השמירה בוטלה'); return false; } }
  try{ const f=new File([text],name,{type}); if(navigator.canShare && navigator.canShare({files:[f]})){ await navigator.share({files:[f]}); return true; } }catch(e){ if(e && e.name==='AbortError') return false; }
  try{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; document.body.appendChild(a); a.click(); a.remove(); return true; }catch(e){ return false; }
}
function backupText(){ return JSON.stringify(Object.assign({}, S, {_health: typeof H!=='undefined'?H:undefined})); }
function restoreFrom(txt){
  let d; try{ d = JSON.parse(txt); }catch(e){ toast('זה לא נראה כמו גיבוי תקין'); return; }
  const hh = d && d._health; if(d) delete d._health;
  if(!d || !d.templates || !d.weeks){ toast('זה לא נראה כמו גיבוי תקין'); return; }
  ask('לשחזר מהגיבוי? הנתונים הנוכחיים יוחלפו (עותק שלהם יישמר).','כן, לשחזר',()=>{
    try{ localStorage.setItem('hashigra-before-restore', JSON.stringify(S)); }catch(e){}
    S = d; migrate(); if(hh && typeof H!=='undefined'){ Object.assign(H,hh); saveH(); } save(); toast('השחזור הושלם');
  });
}
/* ייצוא ליומן הטלפון */
function downloadICS(events){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//hashigra//he','CALSCALE:GREGORIAN'];
  events.forEach(e=>{ lines.push('BEGIN:VEVENT','UID:'+uid()+'@hashigra','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+e.s,'DTEND:'+e.e,'SUMMARY:'+e.t.replace(/[,;]/g,' '));
    if(e.rr) lines.push('RRULE:FREQ=WEEKLY'); if(e.n) lines.push('DESCRIPTION:'+e.n.replace(/\n/g,' ').replace(/[,;]/g,' '));
    lines.push('BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:תזכורת','END:VALARM','END:VEVENT'); });
  lines.push('END:VCALENDAR');
  const ics = lines.join('\r\n');
  if(DL){ saveFile('hashigra.ics', ics, 'text/calendar'); return; }
  const a=document.createElement('a'); a.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(ics); a.download='event.ics'; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- אירועים ---------- */
document.addEventListener('click', async e=>{
  const el = e.target.closest('[data-h]'); if(!el) return;
  const h = el.dataset.h, v = el.dataset.v;
  switch(h){
    case 'inbox': { const it=inboxItems(); openSheet(`<h2 class="serif">מחכה לטיפול</h2>${it.length?it.map(inboxRow).join(''):'<div class="empty">אין כלום שמחכה. יום רגוע 🤍</div>'}`); return; }
    case 'leads': closeSheet(); UI.tab='biz'; UI.bizSeg='leads'; break;
    case 'lead': closeSheet(); UI.tab='biz'; UI.bizSeg='leads'; render(); if(typeof leadSheet==='function') leadSheet(v); return;
    case 'course': closeSheet(); UI.tab='biz'; UI.bizSeg='course'; break;
    case 'clean': UI.tab='life'; UI.lifeSeg='clean'; break;
    case 'menu': UI.tab='life'; UI.lifeSeg='menu'; break;
    case 'dashAll': UI.dashAll=!UI.dashAll; break;
    case 'cards': cardsSheet(); return;
    case 'cardTog': { const c=S.homeCards.find(x=>x.id===v); c.on=!c.on; save(); cardsSheet(); render(); return; }
    case 'cardUp': case 'cardDn': { const i=+v, j=h==='cardUp'?i-1:i+1; [S.homeCards[i],S.homeCards[j]]=[S.homeCards[j],S.homeCards[i]]; save(); cardsSheet(); render(); return; }
    case 'qaTask': closeSheet(); newTask(); return;
    case 'qaMoney': moneySheet(); return;
    case 'qmSave': { const a=parseFloat($('#qmA').value); if(!a){ toast('הזיני סכום'); return; }
      S.money.push({id:uid(),date:$('#qmD').value||dkey(today()),type:$('#qmT').value,amount:a,note:$('#qmN').value.trim(),wallet:$('#qmW').value}); save(); closeSheet(); toast('נרשם'); break; }
    case 'qaIdea': closeSheet(); conSheet({id:uid(),t:'',p:PILLARS[0],type:'רילס',date:'',status:'idea',note:''},true); return;
    case 'qaShop': ask('מה להוסיף לרשימת הקניות?','הוספה',n=>{ if(!n) return; n.split(/[,\n]/).map(x=>x.trim()).filter(Boolean).forEach(x=>S.shopping.unshift({id:uid(),n:x,done:false})); save(); toast('נוסף לרשימה'); },'למשל: חלב, לחם'); return;
    case 'bkCopy': { const txt=backupText(); try{ await navigator.clipboard.writeText(txt); S.lastBackup=dkey(today()); save(); toast('הגיבוי הועתק. הדביקי אותו בהודעה לעצמך'); }catch(err){ openSheet(`<h2 class="serif">העתקת גיבוי</h2><div class="muted tiny">סמני את כל הטקסט והעתיקי:</div><textarea class="inp" style="min-height:200px" readonly>${esc(txt)}</textarea>`); } return; }
    case 'bkFile': { const ok=await saveFile(`gibui-hashigra-${dkey(today())}.json`, backupText(), 'application/json'); if(ok){ S.lastBackup=dkey(today()); save(); toast('הגיבוי נשמר'); } return; }
    case 'bkPaste': openSheet(`<h2 class="serif">שחזור מגיבוי</h2><div class="muted tiny" style="margin-bottom:6px">הדביקי כאן את טקסט הגיבוי, או בחרי קובץ.</div><textarea class="inp" id="bkT" style="min-height:160px"></textarea><button class="btn" data-h="bkGo">שחזור</button><button class="btn ghost" data-a="import">בחירת קובץ גיבוי</button>`); return;
    case 'bkGo': { const t=$('#bkT').value.trim(); if(!t){ toast('הדביקי את הגיבוי'); return; } restoreFrom(t); return; }
    case 'bkV1': { const t=localStorage.getItem('hashigra-backup-v1'); if(t) restoreFrom(t); return; }
    case 'bkDev': { const t=localStorage.getItem('hashigra-device-copy'); if(t) restoreFrom(t); return; }
    default: return;
  }
  render();
});
