/* ===== עסק ו-CRM (שלב 3): לקוחות, קורסים ותלמידות, מחירון, מלאי, דוחות ===== */
'use strict';
const PRICE_SEED = [
  ['לק ג׳ל חלק כולל מבנה אנטומי (קצרות)',160,70],['מילוי / חיזוק בג׳ל בנייה',180,80],['בנייה חדשה בטיפס הפוך',375,120],['מילוי בטיפס הפוך',220,90],
  ['מבנה אנטומי על עבודה לא שלי',180,80],['מילוי בג׳ל על עבודה לא שלי',200,90],['השלמת ציפורן שבורה',10,5],['קישוט',20,0],
  ['לק ג׳ל ברגליים',150,60],['פדיקור יבש',150,60],['פדיקור + לק ג׳ל ברגליים',280,90]];
const ST_LBL = {registered:'נרשמה',deposit:'שילמה מקדמה',paid:'שילמה הכול',cancelled:'ביטלה'};
function bizMigrate(){
  S.priceList = S.priceList || PRICE_SEED.map(([name,price,minutes])=>({id:uid(),name,price,minutes,cost:0}));
  S.inventory = S.inventory || [];
  S.suppliers = S.suppliers || [];
  (S.courses||[]).forEach(c=>{ c.students=c.students||[]; c.models=c.models||[]; c.price = c.price===''||c.price==null ? (/פדיקור/.test(c.n)?1600:'') : c.price; });
  (S.clients||[]).forEach(c=>{ c.pref=c.pref||''; c.bday=c.bday||''; });
}
const paidFor = (kind,id) => S.money.filter(x=>x.link && x.link.kind===kind && x.link.id===id && x.type==='in' && isPaid(x)).reduce((a,x)=>a+ +x.amount,0);

function rBiz(){
  const segs=[['ceo','מנכ״לית'],['leads','לידים'],['money','כספים'],['course','קורסים'],['clients','לקוחות'],['prices','מחירון'],['stock','מלאי'],['reports','דוחות'],['goals','יעדים']];
  const body={ceo:bCeo,leads:()=>typeof rLeads==='function'?rLeads(true):'',money:rFin,course:bCourse2,clients:bClients2,prices:bPrices,stock:bStock,reports:bReports,goals:()=>goalsView('biz')}[UI.bizSeg] || bCeo;
  return header('העסק שלי','לנהל אותו – לא רק לעבוד בו') + segbar(segs,'bizSeg') + body();
}

/* ---------- קורסים ---------- */
function bCourse2(){
  return (S.courses||[]).map(c=>{
    const act = c.students.filter(s=>s.status!=='cancelled'), seats=+c.seats||0;
    const due = act.reduce((a,s)=>a+(+s.total||+c.price||0),0), paid = act.reduce((a,s)=>a+paidFor('student',s.id),0);
    const dn = c.check.filter(x=>x.done).length;
    return `<div class="card compact"><h3>${esc(c.n)} <small>${c.date?c.date.split('-').reverse().join('.'):'בלי תאריך'}</small></h3>
      <div class="stat"><div><b>${act.length}/${seats||'—'}</b><span>תלמידות</span></div><div><b>${ils(paid)}</b><span>שולם</span></div><div><b>${ils(Math.max(0,due-paid))}</b><span>יתרה</span></div></div>
      <div class="muted tiny" style="margin-top:8px">הכנות ${dn}/${c.check.length} · מודליסטיות ${c.models.length}</div>
      <button class="btn ghost" data-b="course" data-v="${c.id}">ניהול המחזור</button></div>`; }).join('') +
    `<button class="btn" data-b="courseNew">+ מחזור / קורס חדש</button>`;
}
function courseSheet(id){
  const c = S.courses.find(x=>x.id===id); if(!c) return; editing={course:id};
  const dn = c.check.filter(x=>x.done).length;
  openSheet(`<h2 class="serif">${esc(c.n)}</h2>
  <div class="row"><div><label class="f">תאריך</label><input class="inp" type="date" id="coD" value="${c.date||''}"></div><div><label class="f">מקומות</label><input class="inp" type="number" id="coS" value="${c.seats||''}"></div><div><label class="f">מחיר</label><input class="inp" type="number" id="coP" value="${c.price||''}"></div></div>
  <div class="btns" style="margin-top:0"><button class="btn ghost" data-b="coSave">שמירת פרטים</button><button class="btn ghost" data-b="coCal">שיבוץ ביומן</button></div>
  <div class="sec-t">תלמידות (${c.students.filter(s=>s.status!=='cancelled').length})</div>
  ${c.students.map(s=>{ const pd=paidFor('student',s.id), tot=+s.total||+c.price||0; return `<div class="card compact" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-weight:500">${esc(s.name)}</b><span class="pill">${ST_LBL[s.status]||''}</span></div>
     <div class="muted tiny">${esc(s.phone||'')} · שולם ${ils(pd)} מתוך ${ils(tot)}${tot-pd>0?` · יתרה ${ils(tot-pd)}`:''}</div>
     <div class="chips" style="margin:8px 0 0"><button style="--cat:#E3ECE0" data-b="stPay" data-v="${s.id}">+ תשלום</button>${s.phone?`<button style="--cat:var(--white)" data-b="stWa" data-v="${s.id}">וואטסאפ</button>`:''}<button style="--cat:var(--white)" data-b="stEdit" data-v="${s.id}">עריכה</button></div></div>`; }).join('')||'<div class="empty">עוד אין תלמידות</div>'}
  <button class="btn ghost" data-b="stEdit" data-v="">+ תלמידה</button>
  <div class="sec-t">מודליסטיות (${c.models.length})</div>
  ${c.models.map((m,i)=>`<div class="li"><div class="tx">${esc(m.name)}<div class="muted tiny">${esc(m.phone||'')}${m.note?' · '+esc(m.note):''}</div></div>${m.phone?`<a class="pill" href="https://wa.me/${waNum(m.phone)}" target="_blank" rel="noopener">וואטסאפ</a>`:''}<button class="del" data-b="mdDel" data-v="${i}">×</button></div>`).join('')}
  <div class="row"><input class="inp" id="mdN" placeholder="שם"><input class="inp" id="mdP" type="tel" placeholder="טלפון"></div><button class="btn ghost" data-b="mdAdd">+ מודליסטית</button>
  <div class="sec-t">הכנות (${dn}/${c.check.length})</div>
  ${c.check.map(x=>`<div class="li ${x.done?'done':''}"><button class="chk ${x.done?'on':''}" data-b="ckTog" data-v="${x.id}"></button><div class="tx">${esc(x.n)}</div></div>`).join('')}
  <div class="addrow"><input class="inp" id="ckN" placeholder="הכנה נוספת"><button data-b="ckAdd">+</button></div>
  <button class="btn danger" data-b="coDel">מחיקת המחזור</button>`);
}
function studentSheet(sid){
  const c = S.courses.find(x=>x.id===editing.course); const s = c.students.find(x=>x.id===sid) || {id:'',name:'',phone:'',total:'',status:'registered',note:''};
  editing.student = s.id;
  openSheet(`<h2 class="serif">${s.id?'עריכת תלמידה':'תלמידה חדשה'}</h2>
  <label class="f">שם</label><input class="inp" id="sN" value="${esc(s.name)}"><label class="f">טלפון</label><input class="inp" id="sP" type="tel" value="${esc(s.phone)}">
  <div class="row"><div><label class="f">מחיר לתלמידה</label><input class="inp" id="sT" type="number" value="${s.total||c.price||''}"></div><div><label class="f">סטטוס</label><select class="inp" id="sS">${Object.entries(ST_LBL).map(([k,n])=>`<option value="${k}" ${s.status===k?'selected':''}>${n}</option>`).join('')}</select></div></div>
  <label class="f">הערות</label><input class="inp" id="sR" value="${esc(s.note||'')}">
  <button class="btn" data-b="stSave">שמירה</button>${s.id?'<button class="btn danger" data-b="stDel">הסרה</button>':''}<button class="btn ghost" data-b="course" data-v="${c.id}">חזרה למחזור</button>`);
}

/* ---------- לקוחות ---------- */
function bClients2(){
  const q = (UI.clQ||'').trim();
  const L = S.clients.filter(c=>!q || (c.n+' '+(c.p||'')).includes(q)).sort((a,b)=>(b.last||'').localeCompare(a.last||''));
  return `<input class="inp" id="clQ" placeholder="חיפוש לקוחה" value="${esc(q)}">
  <button class="btn" data-b="clEdit" data-v="">+ לקוחה חדשה</button>
  <div class="card compact" style="margin-top:10px">${L.map(c=>`<div class="li" data-b="clCard" data-v="${c.id}" style="cursor:pointer"><div class="tx">${esc(c.n)}<div class="muted tiny">${c.last?'ביקור אחרון '+c.last.split('-').reverse().join('.'):'עוד אין ביקורים'} · ${ils(paidFor('client',c.id))} סה״כ</div></div><span class="muted">‹</span></div>`).join('')||'<div class="empty">עוד אין לקוחות</div>'}</div>`;
}
function clientCard(id){
  const c = S.clients.find(x=>x.id===id); if(!c) return; editing={client:id};
  const tx = S.money.filter(x=>x.link && x.link.kind==='client' && x.link.id===id).sort((a,b)=>b.date.localeCompare(a.date));
  openSheet(`<h2 class="serif">${esc(c.n)}</h2>
  <div class="chips">${c.p?`<a class="pill big" href="tel:${esc(c.p)}">${esc(c.p)}</a><a class="pill big" href="https://wa.me/${waNum(c.p)}" target="_blank" rel="noopener">וואטסאפ</a>`:''}<button class="pill big" data-b="clEdit" data-v="${id}">עריכה</button></div>
  ${c.pref||c.note?`<div class="card compact">${c.pref?`<div><b style="font-weight:500">העדפות:</b> ${esc(c.pref)}</div>`:''}${c.note?`<div class="muted" style="margin-top:4px">${esc(c.note)}</div>`:''}</div>`:''}
  <div class="stat"><div><b>${tx.filter(x=>x.type==='in').length}</b><span>ביקורים ששולמו</span></div><div><b>${ils(paidFor('client',id))}</b><span>סה״כ</span></div><div><b>${c.last?c.last.split('-').reverse().slice(0,2).join('.'):'—'}</b><span>ביקור אחרון</span></div></div>
  <button class="btn" data-b="clPay" data-v="${id}">רישום טיפול ותשלום</button>
  <div class="sec-t">היסטוריית טיפולים</div>${tx.map(finRow).join('')||'<div class="empty">עוד אין טיפולים רשומים</div>'}`);
}
function clientEdit(id){
  const c = S.clients.find(x=>x.id===id) || {id:'',n:'',p:'',note:'',pref:'',bday:''}; editing={clientEdit:c.id};
  openSheet(`<h2 class="serif">${c.id?'עריכת לקוחה':'לקוחה חדשה'}</h2>
  <label class="f">שם</label><input class="inp" id="cN2" value="${esc(c.n)}"><label class="f">טלפון</label><input class="inp" id="cP2" type="tel" value="${esc(c.p||'')}">
  <label class="f">העדפות (גוון, אורך, צורה)</label><input class="inp" id="cF2" value="${esc(c.pref||'')}">
  <label class="f">יום הולדת</label><input class="inp" id="cB2" type="date" value="${c.bday||''}">
  <label class="f">הערות</label><textarea class="inp" id="cR2">${esc(c.note||'')}</textarea>
  <button class="btn" data-b="clSave">שמירה</button>${c.id?'<button class="btn danger" data-b="clDel">מחיקת הלקוחה</button>':''}`);
}

/* ---------- מחירון ---------- */
function bPrices(){
  return `<div class="banner">מחירון פנימי: מחיר, משך ועלות חומרים לכל טיפול, לחישוב רווחיות. המחירון באתר מתעדכן בנפרד, מלשונית לידים ← תוכן האתר.</div>
  <div class="card compact">${S.priceList.map(p=>`<div class="li" data-b="prEdit" data-v="${p.id}" style="cursor:pointer"><div class="tx">${esc(p.name)}<div class="muted tiny">${p.minutes?p.minutes+' דק׳ · ':''}חומרים ${ils(p.cost||0)} · רווח ${ils((+p.price||0)-(+p.cost||0))}</div></div><b>${ils(p.price||0)}</b></div>`).join('')}</div>
  <button class="btn" data-b="prEdit" data-v="">+ טיפול למחירון</button>`;
}
function priceSheet(id){
  const p = S.priceList.find(x=>x.id===id) || {id:'',name:'',price:'',minutes:'',cost:''}; editing={price:p.id};
  openSheet(`<h2 class="serif">${p.id?'עריכת טיפול':'טיפול חדש'}</h2>
  <label class="f">שם</label><input class="inp" id="pN" value="${esc(p.name)}">
  <div class="row"><div><label class="f">מחיר</label><input class="inp" id="pP" type="number" value="${p.price}"></div><div><label class="f">משך (דק׳)</label><input class="inp" id="pM" type="number" value="${p.minutes}"></div><div><label class="f">עלות חומרים</label><input class="inp" id="pC" type="number" value="${p.cost}"></div></div>
  <button class="btn" data-b="prSave">שמירה</button>${p.id?'<button class="btn danger" data-b="prDel">מחיקה</button>':''}`);
}

/* ---------- מלאי וספקים ---------- */
function lowStock(){ return (S.inventory||[]).filter(i=>+i.qty <= +i.min); }
function bStock(){
  const low = lowStock();
  return `${low.length?`<div class="card compact"><h3>רשימת הזמנה <small>${low.length}</small></h3>${low.map(i=>`<div class="li"><div class="tx">${esc(i.name)}<div class="muted tiny">נשארו ${i.qty} ${esc(i.unit||'')} · ${esc((S.suppliers.find(s=>s.id===i.supplier)||{}).name||'בלי ספק')}</div></div></div>`).join('')}
     <button class="btn" data-b="order">שליחת הזמנה לספקים בוואטסאפ</button></div>`:''}
  <div class="card compact"><h3>מלאי</h3>${(S.inventory||[]).map(i=>`<div class="li"><div class="tx" data-b="inEdit" data-v="${i.id}" style="cursor:pointer">${esc(i.name)}<div class="muted tiny">מינימום ${i.min} ${esc(i.unit||'')}</div></div>
     <button class="pill" data-b="inQ" data-v="${i.id}" data-d="-1">−</button><b style="min-width:30px;text-align:center;${+i.qty<=+i.min?'color:#9A5B45':''}">${i.qty}</b><button class="pill" data-b="inQ" data-v="${i.id}" data-d="1">+</button></div>`).join('')||'<div class="empty">עוד אין פריטים במלאי</div>'}
   <button class="btn ghost" data-b="inEdit" data-v="">+ פריט</button></div>
  <div class="card compact"><h3>ספקים</h3>${S.suppliers.map(s=>`<div class="li"><div class="tx">${esc(s.name)}<div class="muted tiny">${esc(s.phone||'')}</div></div><button class="del" data-b="suDel" data-v="${s.id}">×</button></div>`).join('')}
   <div class="row"><input class="inp" id="suN" placeholder="שם הספק"><input class="inp" id="suP" type="tel" placeholder="טלפון"></div><button class="btn ghost" data-b="suAdd">+ ספק</button></div>`;
}
function invSheet(id){
  const i = S.inventory.find(x=>x.id===id) || {id:'',name:'',qty:0,min:1,unit:'יח׳',supplier:''}; editing={inv:i.id};
  openSheet(`<h2 class="serif">${i.id?'עריכת פריט':'פריט חדש'}</h2>
  <label class="f">שם</label><input class="inp" id="iN" value="${esc(i.name)}" placeholder="למשל: בייס, טופ, כובעוני מנדרל">
  <div class="row"><div><label class="f">כמות</label><input class="inp" id="iQ" type="number" value="${i.qty}"></div><div><label class="f">מינימום להזמנה</label><input class="inp" id="iM" type="number" value="${i.min}"></div><div><label class="f">יחידה</label><input class="inp" id="iU" value="${esc(i.unit||'')}"></div></div>
  <label class="f">ספק</label><select class="inp" id="iS"><option value="">—</option>${S.suppliers.map(s=>`<option value="${s.id}" ${i.supplier===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
  <button class="btn" data-b="inSave">שמירה</button>${i.id?'<button class="btn danger" data-b="inDel">מחיקה</button>':''}`);
}

/* ---------- דוחות ---------- */
function bReports(){
  const ym = dkey(today()).slice(0,7), y = ym.slice(0,4), m = monthMoney(ym,'biz');
  const tr = S.money.filter(x=>x.date.startsWith(ym) && x.cat==='טיפולים' && x.type==='in' && isPaid(x));
  const yIn = sumRange(`${y}-01-01`,`${y}-12-31`,'biz');
  const studs = (S.courses||[]).reduce((a,c)=>a+c.students.filter(s=>s.status!=='cancelled').length,0);
  const L = (typeof C!=='undefined' && C.leads) ? C.leads : [];
  const won = L.filter(l=>['deposit','registered'].includes(l.status)).length;
  const posted = (S.content||[]).filter(c=>c.status==='pub' && c.date && c.date.startsWith(ym)).length;
  return `<div class="card compact"><h3>${today().toLocaleDateString('he-IL',{month:'long'})} · עסק</h3><div class="stat"><div><b>${ils(m.inc)}</b><span>הכנסות</span></div><div><b>${ils(m.inc-m.out)}</b><span>רווח</span></div><div><b>${tr.length}</b><span>טיפולים רשומים</span></div></div>
   <div class="stat" style="margin-top:8px"><div><b>${tr.length?ils(tr.reduce((a,x)=>a+ +x.amount,0)/tr.length):'—'}</b><span>ממוצע לטיפול</span></div><div><b>${posted}</b><span>תכנים פורסמו</span></div><div><b>${ils(m.expIn)}</b><span>צפוי להיכנס</span></div></div></div>
  <div class="card compact"><h3>${y} עד היום</h3><div class="stat"><div><b>${ils(yIn.inc)}</b><span>הכנסות</span></div><div><b>${studs}</b><span>תלמידות</span></div><div><b>${L.length?Math.round(won*100/L.length)+'%':'—'}</b><span>המרת לידים</span></div></div>
   <div class="muted tiny" style="margin-top:8px">${L.length?`${L.length} פניות מהאתר, ${won} שילמו מקדמה או נרשמו.`:'נתוני הלידים יופיעו אחרי חיבור האתר.'}</div></div>`;
}

/* ---------- אירועים ---------- */
document.addEventListener('input', e=>{ if(e.target.id==='clQ'){ UI.clQ=e.target.value; const p=e.target.selectionStart; render(); const n=$('#clQ'); if(n){ n.focus(); n.setSelectionRange(p,p); } } });
document.addEventListener('click', e=>{
  const el = e.target.closest('[data-b]'); if(!el) return;
  const b = el.dataset.b, v = el.dataset.v;
  const course = () => S.courses.find(x=>x.id===editing.course);
  switch(b){
    case 'course': courseSheet(v); return;
    case 'courseNew': ask('שם הקורס או המחזור','יצירה',n=>{ if(!n) return; const c={id:uid(),n,date:'',seats:4,reg:0,price:'',students:[],models:[],check:['קביעת תאריך ומספר מקומות','פרסום בסטורי ובפוסט','הודעה למתעניינות','הזמנת חומרים','הכנת חוברת ותעודות','תיאום מודליסטיות','הכנת עמדות'].map(n=>({id:uid(),n,done:false}))}; S.courses.push(c); save(); setTimeout(()=>courseSheet(c.id),50); },'למשל: קורס פדיקור – פברואר'); return;
    case 'coSave': { const c=course(); c.date=$('#coD').value; c.seats=+$('#coS').value||0; c.price=+$('#coP').value||''; save(); toast('נשמר'); render(); courseSheet(c.id); return; }
    case 'coCal': { const c=course(); const d=$('#coD').value||c.date; if(!d){ toast('קודם בחרי תאריך'); return; } c.date=d;
      const W=getWeek(wkey(parseKey(d))), day=parseKey(d).getDay(); if(day===6){ toast('שבת היא יום מנוחה 🤍'); return; }
      if(!W.some(t=>t.link && t.link.id===c.id)) W.push({id:uid(),title:`קורס: ${c.n}`,cat:'course',day,start:'09:00',end:'15:00',note:'',done:false,star:true,edited:true,link:{kind:'course',id:c.id}});
      save(); toast('נוסף ליומן ב-'+d.split('-').reverse().join('.')); return; }
    case 'coDel': ask('למחוק את המחזור? תשלומים שנרשמו יישארו בכספים.','מחיקה',()=>{ S.courses=S.courses.filter(x=>x.id!==editing.course); save(); }); return;
    case 'stEdit': studentSheet(v); return;
    case 'stSave': { const c=course(), n=$('#sN').value.trim(); if(!n){ toast('כתבי שם'); return; }
      const data={name:n,phone:$('#sP').value.trim(),total:+$('#sT').value||0,status:$('#sS').value,note:$('#sR').value.trim()};
      if(editing.student) Object.assign(c.students.find(s=>s.id===editing.student),data); else c.students.push({id:uid(),...data});
      c.reg = c.students.filter(s=>s.status!=='cancelled').length; save(); render(); courseSheet(c.id); return; }
    case 'stDel': ask('להסיר את התלמידה מהמחזור?','הסרה',()=>{ const c=course(); c.students=c.students.filter(s=>s.id!==editing.student); c.reg=c.students.length; save(); }); return;
    case 'stPay': { const c=course(), s=c.students.find(x=>x.id===v); const pd=paidFor('student',s.id);
      txSheet('',{type:'in',wallet:'biz',cat:pd?'קורסים':'מקדמות קורס',amount:pd?Math.max(0,(+s.total||+c.price||0)-pd)||'':500,note:`${s.name} · ${c.n}`,link:{kind:'student',id:s.id}}); return; }
    case 'stWa': { const c=course(), s=c.students.find(x=>x.id===v); window.open(`https://wa.me/${waNum(s.phone)}`,'_blank'); return; }
    case 'mdAdd': { const n=$('#mdN').value.trim(); if(!n) return; course().models.push({name:n,phone:$('#mdP').value.trim(),note:''}); save(); courseSheet(editing.course); return; }
    case 'mdDel': course().models.splice(+v,1); save(); courseSheet(editing.course); return;
    case 'ckTog': { const x=course().check.find(y=>y.id===v); x.done=!x.done; save(); courseSheet(editing.course); render(); return; }
    case 'ckAdd': { const n=$('#ckN').value.trim(); if(!n) return; course().check.push({id:uid(),n,done:false}); save(); courseSheet(editing.course); return; }
    case 'clCard': clientCard(v); return;
    case 'clEdit': clientEdit(v); return;
    case 'clSave': { const n=$('#cN2').value.trim(); if(!n){ toast('כתבי שם'); return; } const data={n,p:$('#cP2').value.trim(),pref:$('#cF2').value.trim(),bday:$('#cB2').value,note:$('#cR2').value.trim()};
      let id=editing.clientEdit; if(id) Object.assign(S.clients.find(c=>c.id===id),data); else { id=uid(); S.clients.unshift({id,last:'',...data}); } save(); render(); clientCard(id); return; }
    case 'clDel': ask('למחוק את הלקוחה? התשלומים שלה יישארו בכספים.','מחיקה',()=>{ S.clients=S.clients.filter(c=>c.id!==editing.clientEdit); save(); }); return;
    case 'clPay': { const c=S.clients.find(x=>x.id===v); c.last=dkey(today()); save(); txSheet('',{type:'in',wallet:'biz',cat:'טיפולים',amount:+S.settings2.avgPrice||'',note:c.n,link:{kind:'client',id:c.id}}); return; }
    case 'prEdit': priceSheet(v); return;
    case 'prSave': { const n=$('#pN').value.trim(); if(!n){ toast('כתבי שם'); return; } const data={name:n,price:+$('#pP').value||0,minutes:+$('#pM').value||0,cost:+$('#pC').value||0};
      if(editing.price) Object.assign(S.priceList.find(p=>p.id===editing.price),data); else S.priceList.push({id:uid(),...data}); save(); closeSheet(); break; }
    case 'prDel': ask('למחוק מהמחירון?','מחיקה',()=>{ S.priceList=S.priceList.filter(p=>p.id!==editing.price); save(); }); return;
    case 'inEdit': invSheet(v); return;
    case 'inSave': { const n=$('#iN').value.trim(); if(!n){ toast('כתבי שם'); return; } const data={name:n,qty:+$('#iQ').value||0,min:+$('#iM').value||0,unit:$('#iU').value.trim(),supplier:$('#iS').value};
      if(editing.inv) Object.assign(S.inventory.find(i=>i.id===editing.inv),data); else S.inventory.push({id:uid(),...data}); save(); closeSheet(); break; }
    case 'inDel': ask('למחוק את הפריט?','מחיקה',()=>{ S.inventory=S.inventory.filter(i=>i.id!==editing.inv); save(); }); return;
    case 'inQ': { const i=S.inventory.find(x=>x.id===v); i.qty=Math.max(0,(+i.qty||0)+ +el.dataset.d); save(); break; }
    case 'suAdd': { const n=$('#suN').value.trim(); if(!n) return; S.suppliers.push({id:uid(),name:n,phone:$('#suP').value.trim()}); save(); break; }
    case 'suDel': S.suppliers=S.suppliers.filter(s=>s.id!==v); save(); break;
    case 'order': { const low=lowStock(); const by={}; low.forEach(i=>{ (by[i.supplier||'']=by[i.supplier||'']||[]).push(i); });
      openSheet(`<h2 class="serif">הזמנה לספקים</h2>${Object.entries(by).map(([sid,items])=>{ const s=S.suppliers.find(x=>x.id===sid); const msg=`היי${s?' '+s.name:''}, אשמח להזמין:\n`+items.map(i=>`• ${i.name}`).join('\n')+'\nתודה'+(S.settings2.name?', '+S.settings2.name:'');
        return `<div class="card compact"><h3>${esc(s?s.name:'בלי ספק')}</h3><div class="muted tiny" style="white-space:pre-wrap">${esc(msg)}</div>${s&&s.phone?`<a class="btn" href="https://wa.me/${waNum(s.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">שליחה בוואטסאפ</a>`:''}</div>`; }).join('')}`); return; }
    default: return;
  }
  render();
});
