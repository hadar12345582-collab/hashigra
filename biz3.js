/* ===== גרסה 3 · מסכי העסק, הכספים, הלקוחות, הקורסים, המחירון, מסך הבית וההגדרות ===== */
'use strict';
Object.assign(UI, { coF:'active', prF:'' });

/* ================= מסך העסק ================= */
function rBiz(){
  const segs=[['ceo','סקירה'],['clients','לקוחות'],['course','קורסים'],['money','כספים'],['growth','הצמיחה שלי'],['goals','יעדים'],['prices','מחירון'],['leads','לידים'],['stock','מלאי']];
  if(UI.bizSeg==='reports') UI.bizSeg='growth';
  if(!segs.some(s=>s[0]===UI.bizSeg)) UI.bizSeg='ceo';
  if(UI.bizSeg==='money') UI.finWallet = UI.finWallet==='home' ? 'biz' : UI.finWallet;
  const body = {ceo:bOverview, leads:()=>typeof rLeads==='function'?rLeads(true):'', money:rFin, course:bCourses3, clients:bClients3, prices:bPrices3, stock:bStock, goals:bGoals3, growth:rGrowth}[UI.bizSeg];
  return header('העסק שלי','לנהל אותו – לא רק לעבוד בו') + segbar(segs,'bizSeg') + body();
}
function todayBiz(){
  const tk = todayKey(), L = (S.appts||[]).filter(a=>a.date===tk && a.status!=='cancelled');
  const exp = L.filter(a=>a.status!=='noshow'), r = exp.map(apRange);
  const recToday = sum(S.money.filter(x=>x.type==='in' && isPaid(x) && x.date===tk && (x.wallet||'biz')==='biz'), x=>x.amount);
  const [mf] = monthRange(tk.slice(0,7));
  const recMonth = sum(S.money.filter(x=>x.type==='in' && isPaid(x) && x.date>=mf && x.date<=tk && (x.wallet||'biz')==='biz'), x=>x.amount);
  const debts = debtsList();
  return { booked:L.length, done:L.filter(a=>a.status==='done').length, expLo:sum(r,x=>x[0]), expHi:sum(r,x=>x[1]), recToday, recMonth, owed:sum(debts,x=>x.amount), debts, list:L };
}
function bizTodayCard(full){
  const b = todayBiz();
  return `<div class="card compact"><h3>העסק היום <small><button class="linkbtn" data-x="goSeg" data-v="money">לכספים ←</button></small></h3>
   <div class="kpi">
    <div><b>${b.booked}</b><span>לקוחות קבועות להיום</span></div>
    <div><b>${b.done}</b><span>סיימתי לטפל</span></div>
    <div><b>${ilsR(b.expLo,b.expHi)}</b><span>הכנסה צפויה היום</span></div>
    <div><b>${ils(b.recToday)}</b><span>התקבל היום</span></div>
    <div><b>${ils(b.recMonth)}</b><span>התקבל החודש</span></div>
    <div class="tap" data-x="goDebts"><b ${b.owed?'style="color:#9A5B45"':''}>${ils(b.owed)}</b><span>תשלומים שטרם התקבלו</span></div></div>
   ${full && b.list.length?`<div class="sec-t">התורים של היום</div>${b.list.map(a=>taskRow({_ap:a.id, day:parseKey(a.date).getDay()}, wkey(today()))).join('')}`:''}
   <div class="qbtns"><button data-x="apNew">+ תור</button><button data-x="expNew">+ הוצאה</button></div></div>`;
}
function bOverview(){
  const top = topActions().slice(0,3);
  const k = wkey(today()), dn = S.ceoDone[k]||[];
  return bizTodayCard(true) +
  `<div class="card compact"><h3>מה הכי חשוב עכשיו <small><button class="linkbtn" data-x="gSeg" data-v="advisor">הצמיחה שלי ←</button></small></h3>${top.length?top.map(insightCard).join(''):'<div class="empty">אין כרגע משהו דחוף 🤍</div>'}</div>
  <div class="card compact"><h3>בלוק המנכ״לית · יום ראשון <small>${dn.length}/${S.ceoItems.length}</small></h3>
  ${S.ceoItems.map((n,i)=>`<div class="li ${dn.includes(i)?'done':''}"><button class="chk ${dn.includes(i)?'on':''}" data-a="ceo" data-v="${i}"></button><div class="tx">${esc(n)}</div></div>`).join('')}</div>
  <div class="card compact"><h3>משימות עסקיות</h3>
  ${S.bizTasks.map(t=>`<div class="li ${t.done?'done':''}"><button class="chk ${t.done?'on':''}" data-a="bizTog" data-id="${t.id}"></button><div class="tx">${esc(t.n)}</div><button class="del" data-a="bizDel" data-id="${t.id}">×</button></div>`).join('')||'<div class="empty">אין משימות פתוחות</div>'}
  <div class="addrow"><input class="inp" id="bizIn" placeholder="משימה עסקית חדשה"><button data-a="bizAdd">+</button></div></div>`;
}

/* ================= לקוחות ================= */
function bClients3(){
  const q = (UI.clQ||'').trim(), f = UI.clF||'all', nq = normPhone(q);
  const all = (S.clients||[]).map(clientInfo);
  const cnt = s => all.filter(x=>s.includes(x.state)).length;
  const F = {all:['כולן',()=>true], back:['להחזרה',x=>['soon','late','risk'].includes(x.state)], booked:['עם תור',x=>x.state==='booked'], new:['חדשות',x=>x.v.length===1 || (x.c.created && x.c.created>=dkey(addDays(today(),-30)))], lost:['לא פעילות',x=>x.state==='lost']};
  const L = all.filter(x=>F[f][1](x)).filter(x=>!q || x.c.n.includes(q) || (nq.length>=3 && normPhone(x.c.p).includes(nq)))
    .sort((a,b)=>(b.last||b.c.created||'').localeCompare(a.last||a.c.created||''));
  return `<div class="kpi" style="margin-bottom:12px"><div><b>${all.length}</b><span>לקוחות במאגר</span></div><div class="tap" data-x="clF" data-v="back"><b>${cnt(['soon','late','risk'])}</b><span>כדאי להחזיר</span></div></div>
  <input class="inp" id="clQ" placeholder="חיפוש לפי שם או טלפון" value="${esc(q)}">
  <div class="seg sm" style="margin-top:-6px">${Object.entries(F).map(([k,[n]])=>`<button class="${f===k?'on':''}" data-x="clF" data-v="${k}">${n}</button>`).join('')}</div>
  <button class="btn" data-b="clEdit" data-v="">+ לקוחה חדשה</button>
  <div class="card compact" style="margin-top:10px">${L.map(x=>`<div class="li" data-x="clOpen" data-v="${x.c.id}" style="cursor:pointer"><div class="tx">${esc(x.c.n)}<div class="muted tiny">${x.last?'טיפול אחרון '+dm(x.last):'עוד בלי ביקור'}${x.next?' · תור '+dm(x.next.date):''} · ${ils(clientRevenue(x.c))}</div></div><span class="stt ${CL_ST[x.state][1]}">${CL_ST[x.state][0]}</span></div>`).join('')||'<div class="empty">לא נמצאו לקוחות</div>'}</div>`;
}
function clientCard3(id){
  const c = clientById(id); if(!c) return; editing = {client:id};
  const info = clientInfo(c), aps = clientAppts(id), tk = todayKey();
  const future = aps.filter(a=>a.date>=tk && a.status==='booked').reverse();
  const past = aps.filter(a=>a.status!=='booked' || a.date<tk);
  const legacy = info.v.filter(v=>v.legacy);
  const pays = S.money.filter(x=>x.type==='in' && x.link && ((x.link.kind==='client'&&x.link.id===id) || (x.link.kind==='appt' && (apById(x.link.id)||{}).clientId===id))).sort((a,b)=>b.date.localeCompare(a.date));
  openSheet(`<h2 class="serif" style="margin-bottom:6px">${esc(c.n)}</h2>
  <div class="chips">${c.p?`<a class="pill big" href="tel:${esc(c.p)}">${esc(c.p)}</a><a class="pill big" href="https://wa.me/${waNum(c.p)}" target="_blank" rel="noopener">וואטסאפ</a>`:''}<span class="stt ${CL_ST[info.state][1]}">${CL_ST[info.state][0]}</span><button class="pill big" data-b="clEdit" data-v="${id}">עריכת פרטים</button></div>
  <div class="kpi"><div><b>${info.v.length}</b><span>ביקורים</span></div><div><b>${ils(clientRevenue(c))}</b><span>סך ההכנסות</span></div><div><b>${info.last?dmy(info.last):'—'}</b><span>טיפול אחרון</span></div><div><b>${info.iv?`כל ${info.iv} ימים`:'—'}</b><span>מרווח רגיל</span></div></div>
  ${c.bday?`<div class="muted tiny" style="margin-top:8px">יום הולדת: ${dm(c.bday)}</div>`:''}
  <div class="btns" style="margin-top:12px"><button class="btn" data-x="clBook" data-v="${id}">+ תור</button>${c.p&&['soon','late','risk','lost'].includes(info.state)?`<button class="btn ghost" data-x="wbSend" data-v="${id}">הודעת החזרה</button>`:'<span></span>'}</div>
  <div class="sec-t">הערות מקצועיות</div>
  <textarea class="inp" id="clPro" placeholder="גוון אהוב, צורה, אורך, רגישויות, מה עבד…">${esc([c.pref,c.note].filter(Boolean).join(c.pref&&c.note?'\n':''))}</textarea>
  <button class="btn ghost" data-x="clProSave" style="margin-top:-6px">שמירת ההערות</button>
  <div class="sec-t">תורים עתידיים</div>
  ${future.map(a=>`<div class="li" data-x="apOpen" data-v="${a.id}" style="cursor:pointer"><div class="tx">${fmtDay(a.date)} · ${a.start}<div class="muted tiny">${esc(a.service)}</div></div><span class="muted">${apPrice(a)!=null?ils(apPrice(a)):a.priceMin?ilsR(a.priceMin,a.priceMax):''}</span></div>`).join('')||'<div class="empty" style="padding:6px">אין תורים עתידיים</div>'}
  <div class="sec-t">היסטוריית טיפולים</div>
  ${past.map(a=>`<div class="li" data-x="apOpen" data-v="${a.id}" style="cursor:pointer"><div class="tx">${dmy(a.date)} · ${esc(a.service)}<div class="muted tiny">${AST[a.status]}${a.status==='done'?` · שולם ${ils(apPaid(a.id))}${apOwed(a.id)?' · יתרה '+ils(apOwed(a.id)):''}`:''}</div></div><b>${apPrice(a)!=null?ils(apPrice(a)):'—'}</b></div>`).join('')}
  ${legacy.map(v=>`<div class="li"><div class="tx">${dmy(v.date)} · ${esc(v.service)}</div><b>${v.amount?ils(v.amount):'—'}</b></div>`).join('')}
  ${!past.length&&!legacy.length?'<div class="empty" style="padding:6px">עוד אין טיפולים</div>':''}
  <div class="sec-t">היסטוריית תשלומים</div>
  ${pays.map(x=>`<div class="li"><div class="tx">${dmy(x.date)}${x.method?' · '+esc(x.method):''}<div class="muted tiny">${isPaid(x)?'התקבל':'טרם התקבל'}</div></div><b>${ils(x.amount)}</b></div>`).join('')||'<div class="empty" style="padding:6px">עוד אין תשלומים</div>'}`);
}

/* ================= קורסים פרטניים ================= */
function bCourses3(){
  const all = (S.courses||[]).map(c=>({c, st:courseState(c)}));
  const tk = todayKey(), ym = tk.slice(0,7), [mf,mt] = monthRange(ym);
  const F = {active:['פעילים',x=>['registered','active'].includes(x.st)], open:['מועדים פנויים',x=>x.st==='open'||x.st==='planning'], done:['הסתיימו',x=>x.st==='done'], cancelled:['בוטלו',x=>x.st==='cancelled']};
  const L = all.filter(F[UI.coF][1]).sort((a,b)=>(a.c.date||'9').localeCompare(b.c.date||'9'));
  const recv = sum(S.money.filter(x=>x.type==='in' && isPaid(x) && incomeKind(x)==='course' && x.date>=mf && x.date<=tk), x=>x.amount);
  const bal = sum(all.filter(x=>x.st!=='cancelled'), x=>courseBalance(x.c));
  const openM = all.filter(x=>x.st==='open' && x.c.date>=tk && x.c.date<=mt).length;
  return `<div class="kpi" style="margin-bottom:12px"><div><b>${all.filter(x=>['registered','active'].includes(x.st)).length}</b><span>קורסים פעילים</span></div><div><b>${ils(recv)}</b><span>התקבל מקורסים החודש</span></div><div><b>${ils(bal)}</b><span>יתרות לתשלום</span></div><div class="tap" data-x="coF" data-v="open"><b>${openM}</b><span>מועדים פנויים החודש</span></div></div>
  <div class="seg sm">${Object.entries(F).map(([k,[n]])=>`<button class="${UI.coF===k?'on':''}" data-x="coF" data-v="${k}">${n} · ${all.filter(F[k][1]).length}</button>`).join('')}</div>
  ${L.map(({c,st})=>{ const paid=coursePaid(c), price=coursePrice(c), next=courseNextSession(c);
    return `<div class="card compact" data-x="coOpen" data-v="${c.id}" style="cursor:pointer"><h3>${esc(c.type)} <small><span class="stt">${CST[st]}</span></small></h3>
     <div class="muted tiny">${c.student?esc(c.student)+' · ':''}${c.sessions.length} מפגשים${next?' · הבא '+fmtDay(next.date)+' '+next.start:c.date?' · '+dmy(c.date):''}</div>
     ${c.student?`<div class="bar"><i style="width:${price?Math.min(100,paid*100/price):0}%"></i></div><div class="muted tiny" style="margin-top:6px">שולם ${ils(paid)} מתוך ${ils(price)}${courseBalance(c)?' · יתרה '+ils(courseBalance(c)):' · שולם במלואו'}</div>`:''}
     ${c.student?`<div class="muted tiny">ערכה ${c.kit?'✓':'—'} · חוברת ${c.booklet?'✓':'—'} · תעודה ${c.cert?'✓':'—'}</div>`:''}</div>`; }).join('')||'<div class="empty">אין קורסים כאן</div>'}
  <button class="btn" data-x="coNew">+ קורס חדש</button>
  <div class="btns"><button class="btn ghost" data-x="coSlots">פתיחת מועדים פנויים</button><button class="btn ghost" data-x="coTypes">סוגי קורסים</button></div>`;
}
function courseSheet3(id){
  const c0 = courseById(id) || newCourse({id:''});
  const c = JSON.parse(JSON.stringify(c0)); editing = {course3:c, isNew:!c0.id};
  const types = S.courseTypes||[];
  const paid = c0.id ? coursePaid(c0) : 0;
  const pays = c0.id ? S.money.filter(x=>x.link && (x.link.kind==='course'||x.link.kind==='student') && x.link.id===c0.id && x.type==='in').sort((a,b)=>a.date.localeCompare(b.date)) : [];
  openSheet(`<h2 class="serif">${c0.id?esc(c.type):'קורס חדש'}</h2>
  ${c0.id?`<div class="kpi" style="margin-bottom:12px"><div><b>${ils(coursePrice(c0))}</b><span>מחיר הקורס</span></div><div><b>${ils(paid)}</b><span>שולם</span></div><div><b ${courseBalance(c0)?'style="color:#9A5B45"':''}>${ils(courseBalance(c0))}</b><span>יתרה לתשלום</span></div><div><b>${CST[courseState(c0)]}</b><span>סטטוס</span></div></div>`:''}
  <label class="f">סוג הקורס</label><select class="inp" id="coTy">${types.map(t=>`<option value="${t.id}" ${c.typeId===t.id||(!c.typeId&&c.type===t.name)?'selected':''}>${esc(t.name)}</option>`).join('')}<option value="custom" ${c.type&&!types.some(t=>t.name===c.type)?'selected':''}>אחר…</option></select>
  <div id="coTyC" ${c.type&&!types.some(t=>t.name===c.type)?'':'hidden'}><input class="inp" id="coTyN" value="${esc(c.type)}" placeholder="שם הקורס"></div>
  <div class="row"><div><label class="f">שם התלמידה</label><input class="inp" id="coSt" value="${esc(c.student)}" placeholder="ריק = מועד פנוי"></div><div><label class="f">טלפון</label><input class="inp" id="coPh" type="tel" value="${esc(c.phone)}"></div></div>
  <div class="row"><div><label class="f">מחיר מחירון</label><input class="inp" id="coLp" type="number" value="${c.listPrice||''}"></div><div><label class="f">מחיר מותאם לתלמידה</label><input class="inp" id="coPr" type="number" value="${c.price||''}" placeholder="אם שונה"></div><div><label class="f">מקדמה</label><input class="inp" id="coDp" type="number" value="${c.deposit||''}"></div></div>
  <div class="sec-t">מפגשים</div>
  <div id="coSes"></div>
  <div class="row"><div><label class="f">מספר מפגשים</label><input class="inp" id="coN" type="number" min="1" max="20" value="${Math.max(1,c.sessions.length||1)}"></div><div><label class="f">משך מפגש (דק׳)</label><input class="inp" id="coMin" type="number" value="${c.sessions[0]?t2m(c.sessions[0].end)-t2m(c.sessions[0].start):((types.find(t=>t.id===c.typeId)||types[0]||{}).minutes||360)}"></div></div>
  <div class="muted tiny" style="margin:-6px 2px 12px">כל מפגש מופיע ביומן אוטומטית. אפשר לשנות כל מפגש בנפרד.</div>
  <label class="f">סטטוס</label><select class="inp" id="coSs">${[['planning','בתכנון'],['registered','נרשמה'],['done','הסתיים'],['cancelled','בוטל']].map(([k,n])=>`<option value="${k}" ${c.status===k||(k==='registered'&&['active','open'].includes(c.status)&&c.student)?'selected':''}>${n}</option>`).join('')}</select>
  <div class="sec-t">מסירה לתלמידה</div>
  <div class="chips">${[['kit','ערכה'],['booklet','חוברת'],['cert','תעודה']].map(([k,n])=>`<button type="button" data-x="coFlag" data-v="${k}" class="${c[k]?'on':''}" style="--cat:var(--white)">${c[k]?'✓ ':''}${n} נמסרה</button>`).join('')}</div>
  <label class="f">הערות</label><textarea class="inp" id="coNo">${esc(c.notes||'')}</textarea>
  <button class="btn" data-x="coSave">שמירה</button>
  ${c0.id && c.student?`<div class="sec-t">תשלומים</div>${pays.map(x=>`<div class="li"><div class="tx">${dmy(x.date)} · ${esc(x.method||'')}<div class="muted tiny">${esc(x.cat)}${isPaid(x)?'':' · צפוי'}</div></div><b>${ils(x.amount)}</b></div>`).join('')||'<div class="empty" style="padding:6px">עוד לא התקבל תשלום</div>'}
    <button class="btn ghost" data-x="coPay" data-v="${c0.id}">+ רישום תשלום</button>
    ${c.phone&&courseBalance(c0)?`<button class="btn ghost" data-x="coRemind" data-v="${c0.id}">בקשת יתרה בוואטסאפ</button>`:''}`:''}
  ${c0.id && c.student?`<div class="sec-t">התקדמות התלמידה</div>${(c.progress||[]).map(p=>`<div class="li"><div class="tx">${esc(p.text)}<div class="muted tiny">${dmy(p.date)}</div></div></div>`).join('')||''}
    <div class="addrow"><input class="inp" id="coPgN" placeholder="מה עבדנו היום, מה לחזק…"><button data-x="coPg">+</button></div>`:''}
  ${c0.id?`<div class="sec-t">הכנות</div>${(c.check||[]).map(x=>`<div class="li ${x.done?'done':''}"><button class="chk ${x.done?'on':''}" data-x="coCk" data-v="${x.id}"></button><div class="tx">${esc(x.n)}</div></div>`).join('')}
    <button class="btn danger" data-x="coDel" data-v="${c0.id}">מחיקת הקורס</button>`:''}`);
  coSesDraw();
  $('#coTy').onchange = ()=>{ const v=$('#coTy').value; $('#coTyC').hidden = v!=='custom'; const t=types.find(x=>x.id===v); if(t){ if(!$('#coLp').value && t.price) $('#coLp').value=t.price; if(t.sessions && c.sessions.length<=1){ $('#coN').value=t.sessions; } if(t.minutes) $('#coMin').value=t.minutes; coSesSync(); } };
  $('#coN').onchange = coSesSync; $('#coMin').onchange = coSesSync;
}
function coSesSync(){
  const c = editing.course3, n = Math.max(1, Math.min(20, +$('#coN').value||1)), mins = +$('#coMin').value||360;
  coSesRead();
  while(c.sessions.length<n){ const last=c.sessions[c.sessions.length-1]; const d = last && last.date ? dkey(addDays(parseKey(last.date),7)) : ''; c.sessions.push({id:uid(), date:d, start:last?last.start:'09:00', end:''}); }
  c.sessions.length = n;
  c.sessions.forEach(s=>{ s.end = m2t(Math.min(23*60+45, t2m(s.start||'09:00')+mins)); });
  coSesDraw(true);
}
function coSesRead(){ const c=editing.course3; document.querySelectorAll('[data-ses]').forEach(el=>{ const s=c.sessions[+el.dataset.ses]; if(s) s[el.dataset.f]=el.value; }); }
function coSesRow(s,i){ return `<div class="planrow" data-sesrow="${i}"><span class="tiny muted" style="flex:0 0 22px">${i+1}</span><input class="inp" type="date" data-ses="${i}" data-f="date" value="${s.date||''}"><input class="inp" type="time" data-ses="${i}" data-f="start" value="${s.start||'09:00'}"><input class="inp" type="time" data-ses="${i}" data-f="end" value="${s.end||''}"></div>`; }
function coSesDraw(inPlace){
  const c = editing.course3, box = $('#coSes'); if(!c.sessions.length) c.sessions.push({id:uid(), date:'', start:'09:00', end:'15:00'});
  if(!inPlace){ box.innerHTML = c.sessions.map(coSesRow).join(''); return; }
  // עדכון במקום: שורות קיימות לא מוחלפות, כדי ששדה שהמשתמשת נוגעת בו לא ייעלם
  [...box.querySelectorAll('[data-sesrow]')].forEach(r=>{ if(+r.dataset.sesrow >= c.sessions.length) r.remove(); });
  c.sessions.forEach((s,i)=>{ const r = box.querySelector(`[data-sesrow="${i}"]`);
    if(!r){ box.insertAdjacentHTML('beforeend', coSesRow(s,i)); return; }
    const e = r.querySelector('[data-f=end]'); if(e && document.activeElement!==e) e.value = s.end; });
}
function coursePaySheet(id){
  const c = courseById(id); if(!c) return; const bal = courseBalance(c), paid = coursePaid(c);
  editing = {coPay:id, lines:[{method:S.bizCfg.lastMethod||'ביט', amount: paid ? bal : (+c.deposit||bal||'')}]};
  openSheet(`<h2 class="serif">תשלום · ${esc(c.student)}</h2><div class="muted" style="margin:-8px 0 14px">${esc(c.type)} · יתרה ${ils(bal)}</div>
  <label class="f">סוג התשלום</label><select class="inp" id="cpK"><option value="מקדמות קורס" ${paid?'':'selected'}>מקדמה</option><option value="קורסים" ${paid?'selected':''}>תשלום / יתרה</option></select>
  <div id="payL"></div><label class="f">תאריך</label><input class="inp" type="date" id="cpD2" value="${todayKey()}">
  <button class="btn" data-x="coPayOk">רישום</button>`);
  payRedraw();
}
function courseSlotsSheet(){
  const types = S.courseTypes||[];
  editing = {slots:[{date:'',start:'09:00'}]};
  openSheet(`<h2 class="serif">פתיחת מועדים פנויים</h2><div class="muted tiny" style="margin-bottom:10px">כל מועד נכנס ליומן כ"מועד פנוי", ואפשר לשייך אליו תלמידה בהמשך.</div>
  <label class="f">סוג הקורס</label><select class="inp" id="slTy">${types.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>
  <div id="slL"></div><button type="button" class="linkbtn" data-x="slAdd">+ מועד נוסף</button>
  <button class="btn" data-x="slOk">פתיחת המועדים</button>`);
  slDraw();
}
function slDraw(){ $('#slL').innerHTML = editing.slots.map((s,i)=>`<div class="row"><input class="inp" type="date" data-sl="${i}" data-f="date" value="${s.date}"><input class="inp" type="time" data-sl="${i}" data-f="start" value="${s.start}" style="flex:0 0 110px"></div>`).join('');
  $('#slL').oninput = e=>{ const i=e.target.dataset.sl; if(i!=null) editing.slots[+i][e.target.dataset.f]=e.target.value; }; }
function courseTypesSheet(){
  openSheet(`<h2 class="serif">סוגי קורסים</h2><div class="muted tiny" style="margin-bottom:10px">מחיר, מספר מפגשים ומשך ברירת מחדל לכל קורס. אפשר לשנות לכל תלמידה בנפרד.</div>
  ${(S.courseTypes||[]).map((t,i)=>`<div class="card compact"><input class="inp" data-ct="${i}" data-f="name" value="${esc(t.name)}">
    <div class="row"><div><label class="f">מחיר</label><input class="inp" type="number" data-ct="${i}" data-f="price" value="${t.price||''}"></div><div><label class="f">מפגשים</label><input class="inp" type="number" data-ct="${i}" data-f="sessions" value="${t.sessions||1}"></div><div><label class="f">דק׳ למפגש</label><input class="inp" type="number" data-ct="${i}" data-f="minutes" value="${t.minutes||''}"></div></div>
    <button class="linkbtn" data-x="ctDel" data-v="${i}">הסרה</button></div>`).join('')}
  <button class="btn ghost" data-x="ctAdd">+ סוג קורס</button><button class="btn" data-x="ctSave">שמירה</button>`);
}

/* ================= מחירון ================= */
function bPrices3(){
  const L = S.priceList||[];
  return `<div class="banner">המחירון קובע את מחיר ברירת המחדל ואת משך הטיפול בקביעת תור. שינוי במחירון לא משנה תורים שכבר נקבעו או שולמו. בשירות עם טווח מחירים בוחרים מחיר בכל תור.</div>
  ${SVC_CATS.map(g=>{ const G=L.filter(p=>(p.cat||'ידיים')===g); return G.length?`<div class="sec-t">${g}</div><div class="card compact">${G.map(p=>`<div class="li ${p.active===false?'off':''}" data-x="prEdit3" data-v="${p.id}" style="cursor:pointer"><div class="tx">${esc(p.name)}<div class="muted tiny">${p.minutes?p.minutes+' דק׳':''}${p.interval?' · חוזרת כל '+p.interval+' ימים':''}${+p.cost?' · חומרים '+ils(p.cost):''}${p.active===false?' · מושבת':''}</div></div><b>${svcPriceTxt(p)}</b></div>`).join('')}</div>`:''; }).join('')}
  <button class="btn" data-x="prEdit3" data-v="">+ שירות חדש</button>`;
}
function priceSheet3(id){
  const p = svcById(id) || {id:'',name:'',cat:'ידיים',price:'',priceMax:'',minutes:'',cost:'',interval:'',addon:false,active:true};
  editing = {price3:p.id};
  openSheet(`<h2 class="serif">${p.id?'עריכת שירות':'שירות חדש'}</h2>
  <label class="f">שם השירות</label><input class="inp" id="p3N" value="${esc(p.name)}">
  <div class="row"><div><label class="f">קטגוריה</label><select class="inp" id="p3C">${SVC_CATS.map(c=>`<option ${p.cat===c?'selected':''}>${c}</option>`).join('')}</select></div><div><label class="f">משך (דק׳)</label><input class="inp" type="number" id="p3M" value="${p.minutes||''}"></div></div>
  <div class="row"><div><label class="f">מחיר (או מחיר מינימום)</label><input class="inp" type="number" id="p3P" value="${p.price||''}"></div><div><label class="f">מחיר מקסימום (לטווח)</label><input class="inp" type="number" id="p3X" value="${p.priceMax||''}" placeholder="אם יש טווח"></div></div>
  <div class="row"><div><label class="f">עלות חומרים</label><input class="inp" type="number" id="p3K" value="${p.cost||''}"></div><div><label class="f">חוזרת כל (ימים)</label><input class="inp" type="number" id="p3I" value="${p.interval||''}" placeholder="למשל 21"></div></div>
  <div class="switch">תוספת לטיפול (ולא טיפול עצמאי)<button class="tg ${p.addon?'on':''}" id="p3A" data-a="tg"></button></div>
  <div class="switch">פעיל בקביעת תורים<button class="tg ${p.active!==false?'on':''}" id="p3On" data-a="tg"></button></div>
  <button class="btn" data-x="prSave3">שמירה</button>${p.id?'<button class="btn danger" data-x="prDel3">מחיקה</button>':''}`);
}

/* ================= יעדים ================= */
function bGoals3(){
  return `<div class="sec-t" style="margin-top:0">יעדים עסקיים חכמים</div>${goalsSmart()}
  <div class="sec-t">יעדים נוספים (מעקב ידני)</div>${goalsView('biz')}`;
}

/* ================= כספים ================= */
(function(){
  const old = window.finDash;
  window.finDash = function(){
    if(UI.finWallet!=='biz') return old();
    const [from,to,label] = periodRange(UI.finPeriod, UI.finRef), st = periodStats(from,to), exp = expectedIn(from,to), debts = debtsList();
    const per = `<div class="seg" style="margin-top:-6px">${[['day','יום'],['week','שבוע'],['month','חודש'],['year','שנה']].map(([k,n])=>`<button class="${UI.finPeriod===k?'on':''}" data-f="period" data-v="${k}">${n}</button>`).join('')}</div>
     <div class="cal-top"><button class="iconbtn" data-f="move" data-v="-1">${ICONS.prev}</button><div class="cal-title serif">${esc(label)}</div><button class="iconbtn" data-f="move" data-v="1">${ICONS.next}</button></div>`;
    const svc = Object.entries(st.byService).sort((a,b)=>b[1]-a[1]), mth = Object.entries(st.byMethod).sort((a,b)=>b[1]-a[1]), ex = Object.entries(st.byExp).sort((a,b)=>b[1]-a[1]);
    let chart='';
    if(UI.finPeriod==='year' || UI.finPeriod==='month'){ const y=+UI.finRef.slice(0,4); const ms=[...Array(12)].map((_,i)=>{ const s=sumRange(`${y}-${pad(i+1)}-01`,`${y}-${pad(i+1)}-31`,'biz'); return [String(i+1),s.inc,s.out]; });
      chart = `<div class="card compact"><h3>${y} לפי חודשים <small>הכנסות · הוצאות</small></h3>${vbars(ms, ils)}</div>`; }
    return per + `<div class="card compact"><h3>בפועל</h3><div class="kpi">
        <div><b>${ils(st.inc)}</b><span>הכנסות שהתקבלו</span></div><div><b>${ils(st.exp)}</b><span>הוצאות ששולמו</span></div>
        <div><b ${st.net<0?'style="color:#9A5B45"':''}>${ils(st.net)}</b><span>יתרת תזרים עסקית</span></div><div><b>${st.inc?pct(st.net,st.inc)+'%':'—'}</b><span>נשאר מכל שקל</span></div></div>
        <div class="muted tiny" style="margin-top:8px">מטיפולים ${ils(st.incTreat)} · מקורסים ותלמידות ${ils(st.incCourse)}${st.incOther?' · אחר '+ils(st.incOther):''}. יתרת תזרים = מה שנכנס בפועל פחות מה ששולם בפועל.</div></div>
      <div class="card compact"><h3>צפוי <small>בנפרד מההכנסות בפועל</small></h3><div class="kpi"><div><b>${ilsR(exp.apLo,exp.apHi)}</b><span>מ-${exp.appts} תורים עתידיים</span></div><div><b>${ils(exp.course)}</b><span>יתרות קורסים</span></div></div></div>
      <div class="card compact" id="debts"><h3>חובות ותשלומים שטרם התקבלו <small>${ils(sum(debts,x=>x.amount))}</small></h3>
        ${debts.map(d=>`<div class="li"><div class="tx">${esc(d.name)}<div class="muted tiny">${esc(d.sub)}</div></div><b>${ils(d.amount)}</b>${d.kind==='appt'?`<button class="pill" data-x="apCollect" data-v="${d.id}">התקבל</button>`:d.kind==='course'?`<button class="pill" data-x="coPay" data-v="${d.id}">התקבל</button>`:`<button class="pill" data-f="markPaid" data-v="${d.id}">התקבל</button>`}</div>`).join('')||'<div class="empty" style="padding:6px">אין חובות פתוחים 🤍</div>'}</div>
      ${chart}
      ${svc.length?`<div class="card compact"><h3>הכנסות לפי סוג טיפול</h3>${bars(svc, svc[0][1])}</div>`:''}
      ${mth.length?`<div class="card compact"><h3>הכנסות לפי אמצעי תשלום</h3>${bars(mth, mth[0][1])}</div>`:''}
      ${ex.length?`<div class="card compact"><h3>הוצאות לפי קטגוריה</h3>${bars(ex, ex[0][1])}</div>`:''}
      <div class="btns"><button class="btn" data-x="expNew">+ הוצאה</button><button class="btn ghost" data-f="new">+ הכנסה אחרת</button></div>
      <div class="btns"><button class="btn ghost" data-x="goGoals">יעד חודשי</button><button class="btn ghost" data-f="csv">ייצוא לאקסל (CSV)</button></div>`;
  };
})();
function finRow(x){
  const a = x.link && x.link.kind==='appt' ? apById(x.link.id) : null;
  const lbl = a ? `💅 ${a.name}` : linkLabel(x.link);
  return `<div class="li" data-x="txEdit" data-v="${x.id}" style="cursor:pointer"><span class="pill" style="${x.type==='in'?'':'background:#F3DDD9'};${isPaid(x)?'':'opacity:.6;border:1px dashed var(--base-d)'}">${x.type==='in'?'+':'−'}${ils(x.amount)}</span>
   <div class="tx">${esc(x.note||x.cat||'')}<div class="muted tiny">${dmy(x.date)} · ${esc(x.cat||'')}${x.supplier?' · '+esc(x.supplier):''}${x.method?' · '+esc(x.method):''}${isPaid(x)?'':' · צפוי'}${lbl?' · '+esc(lbl):''}${x.receipt?' · 🧾':''}</div></div>
   ${isPaid(x)?'':`<button class="pill" ${a?`data-x="apCollect" data-v="${a.id}"`:`data-f="markPaid" data-v="${x.id}"`}>התקבל</button>`}</div>`;
}
function expSheet(id){
  const x = S.money.find(m=>m.id===id) || {id:'', type:'out', date:todayKey(), amount:'', cat:'חומרים', supplier:'', method:'', wallet:'biz', status:'paid', note:'', receipt:''};
  editing = {exp:x.id, receipt:x.receipt||'', newImg:null};
  openSheet(`<h2 class="serif">${x.id?'עריכת הוצאה':'הוצאה חדשה'}</h2>
  <div class="row"><div><label class="f">סכום</label><input class="inp" type="number" inputmode="decimal" id="eA" value="${x.amount}"></div><div><label class="f">תאריך</label><input class="inp" type="date" id="eD" value="${x.date}"></div></div>
  <div class="row"><div><label class="f">קטגוריה</label><select class="inp" id="eC">${FIN_CATS.biz.out.map(c=>`<option ${x.cat===c?'selected':''}>${c}</option>`).join('')}</select></div><div><label class="f">אמצעי תשלום</label><select class="inp" id="eM"><option value="">—</option>${METHODS.map(m=>`<option ${x.method===m?'selected':''}>${m}</option>`).join('')}</select></div></div>
  <label class="f">ספק</label><input class="inp" id="eS" list="eSL" value="${esc(x.supplier||'')}" placeholder="שם הספק"><datalist id="eSL">${[...new Set((S.suppliers||[]).map(s=>s.name).concat(S.money.map(m=>m.supplier).filter(Boolean)))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <label class="f">פירוט</label><input class="inp" id="eN" value="${esc(x.note||'')}">
  <div class="row"><div><label class="f">שייך ל</label><select class="inp" id="eW"><option value="biz" ${x.wallet!=='home'?'selected':''}>עסק</option><option value="home" ${x.wallet==='home'?'selected':''}>בית</option></select></div></div>
  <div class="switch">שולם בפועל<button class="tg ${isPaid(x)?'on':''}" id="eP" data-a="tg"></button></div>
  <label class="f">צילום קבלה</label>
  <div id="eR" class="rcpt">${x.receipt?'<div class="muted tiny">טוענת…</div>':''}</div>
  <label class="btn ghost" style="text-align:center;cursor:pointer;margin-bottom:12px">📷 ${x.receipt?'החלפת צילום':'צילום / בחירת קבלה'}<input type="file" accept="image/*" id="eF" hidden></label>
  <div class="muted tiny" style="margin:-4px 2px 12px">הקבלות נשמרות במכשיר בלבד ונכללות בגיבוי המלא. את הפרטים מזינים ידנית – אין כאן זיהוי אוטומטי, כדי שלא ייכנסו מספרים שגויים.</div>
  <button class="btn" data-x="expSave">שמירה</button>${x.id?'<button class="btn danger" data-x="expDel">מחיקה</button>':''}`);
  if(x.receipt) rGet(x.receipt).then(d=>{ const b=$('#eR'); if(b && d) b.innerHTML=`<img src="${d}" alt="קבלה" data-x="rView">`; else if(b) b.innerHTML='<div class="muted tiny">הצילום לא נמצא במכשיר הזה</div>'; });
  $('#eF').onchange = async ()=>{ const f=$('#eF').files[0]; if(!f) return; try{ const d=await compressImage(f); editing.newImg=d; $('#eR').innerHTML=`<img src="${d}" alt="קבלה">`; }catch(e){ toast('לא הצלחתי לקרוא את התמונה'); } };
}

/* ================= מסך הבית ================= */
function rDash(){
  const d = today(), tk = dkey(d), k = wkey(d);
  const L = tasksOn(tk), pr = progressOf(L), nm = nowMin();
  const cur = L.find(t=>!isSlot(t) && t2m(t.start)<=nm && t2m(t.end)>nm), next = L.find(t=>!isSlot(t) && t2m(t.start)>nm);
  const hour = d.getHours(), greet = hour<12?'בוקר טוב':hour<17?'צהריים טובים':hour<21?'ערב טוב':'לילה טוב';
  const hi = hebInfo(tk), hd = hebDate(tk);
  const inbox = inboxItems();
  const sub = d.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'}) + (hd?` · ${hd}`:'') + (hi.names.length?` · ${hi.names.join(' · ')}`:'') + (hi.candles?` · נרות ${hi.candles}`:'');
  const right = `<div style="display:flex;gap:8px"><button class="iconbtn" data-h="inbox" aria-label="מחכה לטיפול" style="position:relative">${ICONS.bell}${inbox.length?`<i class="bdg2">${inbox.length}</i>`:''}</button><button class="iconbtn" data-a="settings" aria-label="הגדרות">${ICONS.gear}</button></div>`;
  const nowCard = t => { if(t._ap){ const a=apById(t._ap); return `<div class="lbl">${t===cur?'עכשיו':'הבא בתור'}</div><div class="t serif">${esc(a.name)} · ${esc(a.service)}</div><div class="tm">${tr(a.start,a.end)}${a.status==='booked'&&t===cur?` · <button class="nowbtn" data-x="apCheckout" data-v="${a.id}">סיום ותשלום</button>`:''}</div>`; }
    return `<div class="lbl">${t===cur?'עכשיו':'הבא בתור'}</div><div class="t serif">${esc(t.title)}</div><div class="tm">${tr(t.start,t.end)}${t===cur&&next?` · אחר כך ${next.start}: ${esc(next.title)}`:''}</div>`; };
  const C_ = {
    now: () => (cur||next) ? `<div class="card now compact">${nowCard(cur||next)}</div>` : '',
    energy: () => typeof energyCard==='function' ? energyCard() : '',
    progress: () => `<div class="card compact"><div class="hero" style="gap:14px">${ring(pr.pct)}<div><div class="msg">${kindMsg(pr.pct,pr.total)}</div><div class="muted tiny" style="margin-top:4px">${pr.done} מתוך ${pr.total} משימות</div></div></div></div>`,
    inbox: () => inbox.length ? `<div class="card compact"><h3>מחכה לטיפול <small>${inbox.length}</small></h3>${inbox.slice(0,4).map(inboxRow).join('')}${inbox.length>4?`<button class="linkbtn" data-h="inbox">עוד ${inbox.length-4} ←</button>`:''}</div>` : '',
    top3: () => { const st=L.filter(t=>t.star); return `<div class="card compact"><h3>שלוש החשובות <small>${st.length}/3</small></h3>${st.length?st.map(t=>taskRow(t,k)).join(''):'<div class="empty" style="padding:6px">סמני ☆ ליד משימה בלוח הזמנים</div>'}</div>`; },
    clients: () => bizTodayCard(false),
    advisor: () => { const top=topActions()[0]; const un=(S.reviews||[]).filter(r=>!r.seen);
      if(!top && !un.length) return '';
      return `<div class="card compact"><h3>היועצת העסקית <small><button class="linkbtn" data-x="gSeg" data-v="advisor">הכול ←</button></small></h3>
        ${un.slice(0,2).map(r=>`<div class="li"><span style="width:22px;flex:none">📋</span><div class="tx">${esc(r.title)}<div class="muted tiny">סקירה חדשה</div></div><button class="pill" data-x="review" data-v="${r.id}">פתיחה</button></div>`).join('')}
        ${top?`<div class="ins" style="border:0;padding-bottom:0"><div class="ins-h"><span class="ins-i">${top.icon}</span><b>${esc(top.title)}</b></div><div class="ins-a">${esc(top.action)}</div>${top.btn?`<button class="pill big" ${top.btn[1]}>${esc(top.btn[0])}</button>`:''}</div>`:''}</div>`; },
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
(function(){
  const old = window.inboxItems;
  window.inboxItems = function(){
    const apLed = new Set(S.money.filter(x=>x.link && x.link.kind==='appt').map(x=>x.id));
    const base = old().filter(it=>!/data-id="(ap|cs):/.test(it.act||'') && !(/data-f="edit" data-v="([^"]+)"/.test(it.act||'') && apLed.has(RegExp.$1)));
    const tk = todayKey(), nm = nowMin(), out = [];
    (S.appts||[]).filter(a=>a.status==='booked' && (a.date<tk || (a.date===tk && t2m(a.end)<=nm))).forEach(a=>out.push({ico:'💅',txt:`${a.name} סיימה טיפול – לסגור ולקבל תשלום`,sub:`${dm(a.date)} · ${a.service}`,act:`data-x="apCheckout" data-v="${a.id}"`,btn:'סיום'}));
    debtsList().forEach(d=>out.push({ico:d.kind==='course'?'🎓':'💸',txt:d.kind==='course'?`${d.name} צריכה להשלים יתרה`:`${d.name} עדיין לא שילמה`,sub:`${ils(d.amount)} · ${d.sub}`,act:d.kind==='appt'?`data-x="apCollect" data-v="${d.id}"`:d.kind==='course'?`data-x="coOpen" data-v="${d.id}"`:`data-f="edit" data-v="${d.id}"`,btn:'לטיפול'}));
    [tk, dkey(addDays(today(),1))].forEach((dk,i)=>{ const L=tasksOn(dk), cl=clashIds(L); if(cl.size) out.push({ico:'⚠',txt:`${i?'מחר':'היום'} יש חפיפה ביומן`,sub:L.filter(t=>cl.has(t.id)).slice(0,2).map(t=>t.title).join(' · '),act:`data-k="openDay" data-v="${dk}"`,btn:'בדיקה'});
      const sl = slotStarts(freeWin(dk,true), typicalDur()); if(sl.length) out.push({ico:'🗓',txt:`${i?'מחר':'היום'} יש ${sl.length===1?'חלון פנוי':sl.length+' חלונות פנויים'} לתור`,sub:sl.slice(0,4).map(m2t).join(' · '),act:`data-x="apNewAt" data-d="${dk}" data-s="${m2t(sl[0])}"`,btn:'+ תור'}); });
    const g = (S.bgoals||[]).find(x=>x.kind==='income' && x.period==='month');
    if(g){ const o=goalEval(g); if(!o.reached && o.feasible===false) out.push({ico:'🎯',txt:`פער של ${ils(o.afterBooked)} מהיעד החודשי`,sub:'בקצב הנוכחי היעד לא צפוי להתממש',act:'data-x="goGoals"',btn:'פתיחה'}); }
    return out.concat(base);
  };
})();

/* ================= הוספה מהירה והגדרות ================= */
function quickAdd(){
  openSheet(`<h2 class="serif">מה להוסיף?</h2>
  <div class="qa">
    <button data-x="apNew"><span>💅</span>תור ללקוחה</button>
    <button data-h="qaTask"><span>🗓</span>משימה ביומן</button>
    <button data-x="expNew"><span>🧾</span>הוצאה</button>
    <button data-h="qaMoney"><span>₪</span>הכנסה אחרת</button>
    <button data-x="coNew"><span>🎓</span>קורס</button>
    <button data-h="qaIdea"><span>🎬</span>רעיון לתוכן</button>
    <button data-h="qaShop"><span>🛒</span>לרשימת הקניות</button>
    <button data-x="undo"><span>↶</span>ביטול פעולה</button>
  </div>`);
}
function settingsSheet(){
  const st = Store.status==='cloud' ? 'מסונכרן ✓ נשמר באחסון הפרטי שלך ובמכשיר' : Store.status==='connecting' ? 'מתחבר…' : 'נשמר במכשיר הזה';
  const has = k => { try{ return !!localStorage.getItem(k); }catch(e){ return false; } };
  openSheet(`<h2 class="serif">הגדרות</h2>
  <div class="card"><h3>שמירה וגיבוי</h3><div class="muted tiny" style="margin-bottom:8px">${st}.${S.lastBackup?' גיבוי אחרון: '+dmy(S.lastBackup):' עוד לא נשמר גיבוי.'}</div>
    <button class="btn" data-x="bkFull">שמירת קובץ גיבוי מלא (כולל קבלות)</button>
    <button class="btn ghost" data-h="bkCopy">העתקת גיבוי כטקסט (בלי קבלות)</button>
    <button class="btn ghost" data-h="bkPaste">ייבוא / שחזור מגיבוי</button>
    ${has('hashigra-backup-v2')?'<button class="btn ghost" data-h="bkV2">שחזור לגרסה שלפני השדרוג הנוכחי</button>':''}
    ${has('hashigra-backup-v1')?'<button class="btn ghost" data-h="bkV1">שחזור לגרסה הראשונה</button>':''}
    ${has('hashigra-device-copy')?'<button class="btn ghost" data-h="bkDev">שחזור הנתונים הישנים של המכשיר הזה</button>':''}
    <div class="muted tiny" style="margin-top:6px">הנתונים שלך נשמרים רק במכשיר ובגיבוי שלך. קבצי האפליקציה ב-GitHub לא מכילים שום פרט של לקוחה או מידע כספי.</div></div>
  <div class="card"><h3>העסק</h3>
    <button class="btn ghost" data-x="workSheet">שעות עבודה, הפסקות וימים</button>
    <button class="btn ghost" data-x="goSeg" data-v="prices">מחירון ומשכי טיפולים</button>
    <button class="btn ghost" data-x="coTypes">סוגי קורסים</button>
    <label class="f" style="margin-top:10px">מרווח ברירת מחדל בין טיפולים (ימים)</label><input class="inp" type="number" id="defIv" value="${S.bizCfg.defaultInterval}" style="margin:0"></div>
  <div class="card"><h3>השגרה</h3>
    <button class="btn ghost" data-k="routine">עריכת השגרה הקבועה</button>
    <button class="btn ghost" data-k="dtManage">עריכת סוגי הימים</button>
    <div class="btns"><button class="btn ${S.phase==='630'?'':'ghost'}" data-a="phase" data-v="630">קימה 6:30</button><button class="btn ${S.phase==='6'?'':'ghost'}" data-a="phase" data-v="6">קימה 6:00</button></div></div>
  <div class="card"><h3>מסך הבית</h3><button class="btn ghost" data-h="cards">התאמת הכרטיסים</button></div>
  <div class="card"><h3>השם שלך (לברכה במסך הבית)</h3><input class="inp" id="nmIn" value="${esc(S.settings2.name||'')}" style="margin:0"></div>
  <div class="card"><h3>תאריך לידה משוער</h3><input class="inp" type="date" id="dueIn" value="${S.due||''}" style="margin:0"></div>
  <div class="card"><h3>יומן הטלפון</h3><button class="btn ghost" data-a="addAllCal">ייצוא השגרה הקבועה</button></div>
  <div class="card"><h3>גרסה</h3><div class="muted tiny" style="margin-bottom:8px">גרסה ${APP_VERSION}. האפליקציה בודקת עדכונים בכל פתיחה, ומתעדכנת לבד כשמועלית גרסה חדשה ל-GitHub.</div><button class="btn ghost" data-x="checkUpd">בדיקת עדכונים עכשיו</button></div>
  <button class="btn ghost" data-a="close">סגירה</button>`);
  setTimeout(()=>{ const d=$('#dueIn'); if(d) d.onchange=()=>{ S.due=d.value; save(); }; const nm=$('#nmIn'); if(nm) nm.onchange=()=>{ S.settings2.name=nm.value.trim(); save(); render(); };
    const iv=$('#defIv'); if(iv) iv.onchange=()=>{ S.bizCfg.defaultInterval=Math.max(7,+iv.value||21); save(); }; },0);
}
function workSheet(){
  openSheet(`<h2 class="serif">שעות עבודה</h2><div class="muted tiny" style="margin-bottom:10px">השעות שבהן אפשר לקבוע תורים. מהן מחושבים החלונות הפנויים, התפוסה, הפוטנציאל וההמלצות – כך שהמערכת לא תציע לך לעבוד יותר ממה שהחלטת.</div>
  ${[0,1,2,3,4,5,6].map(d=>{ const w=S.work.days[d]; return `<div class="card compact"><div class="switch" style="margin-bottom:${w.on?'10px':'0'}">${DAYS[d]}<button class="tg ${w.on?'on':''}" data-x="wkOn" data-v="${d}"></button></div>
    ${w.on?`<div class="row"><div><label class="f">מ-</label><input class="inp" type="time" data-wk="${d}" data-f="start" value="${w.start}"></div><div><label class="f">עד</label><input class="inp" type="time" data-wk="${d}" data-f="end" value="${w.end}"></div></div>
    ${w.breaks.map((b,i)=>`<div class="row"><div><label class="f">הפסקה מ-</label><input class="inp" type="time" data-wk="${d}" data-b="${i}" data-f="s" value="${b.s}"></div><div><label class="f">עד</label><input class="inp" type="time" data-wk="${d}" data-b="${i}" data-f="e" value="${b.e}"></div><button class="del" data-x="wkBrDel" data-v="${d}" data-i="${i}" style="align-self:center;flex:0 0 30px">×</button></div>`).join('')}
    <button class="linkbtn" data-x="wkBr" data-v="${d}">+ הפסקה</button>`:''}</div>`; }).join('')}
  <label class="f">מרווח בין תורים (דקות)</label><input class="inp" type="number" id="wkGap" value="${S.work.gap}">
  <button class="btn" data-a="close">סיום</button>`);
  const ov=$('#ov'); ov.addEventListener('change', e=>{ const el=e.target; if(el.dataset.wk!=null){ const w=S.work.days[+el.dataset.wk]; if(el.dataset.b!=null) w.breaks[+el.dataset.b][el.dataset.f]=el.value; else w[el.dataset.f]=el.value; save(); }
    if(el.id==='wkGap'){ S.work.gap=Math.max(0,+el.value||0); save(); } });
}

/* ================= אירועים ================= */
document.addEventListener('click', async e=>{
  const el = e.target.closest('[data-x]'); if(!el) return;
  const x = el.dataset.x, v = el.dataset.v;
  switch(x){
    case 'clF': UI.clF=v; if(UI.tab!=='biz'||UI.bizSeg!=='clients'){ UI.tab='biz'; UI.bizSeg='clients'; } break;
    case 'clOpen': clientCard3(v); return;
    case 'clBook': { const c=clientById(v); closeSheet(); apNew(); Object.assign(editing.ap,{clientId:c.id,name:c.n,phone:c.p||''}); editing.mode='picked'; apWhoDraw(); return; }
    case 'clProSave': { const c=clientById(editing.client); c.pref=''; c.note=$('#clPro').value.trim(); save(); toast('ההערות נשמרו'); return; }
    case 'coF': UI.coF=v; if(UI.tab!=='biz'||UI.bizSeg!=='course'){ UI.tab='biz'; UI.bizSeg='course'; } break;
    case 'coOpen': courseSheet3(v); return;
    case 'coNew': closeSheet(); courseSheet3(''); return;
    case 'coFlag': { const c=editing.course3; c[v]=!c[v]; el.classList.toggle('on'); el.textContent=(c[v]?'✓ ':'')+{kit:'ערכה',booklet:'חוברת',cert:'תעודה'}[v]+' נמסרה'; return; }
    case 'coSave': { const c=editing.course3; coSesRead();
      const tv=$('#coTy').value, t=(S.courseTypes||[]).find(z=>z.id===tv);
      c.type = tv==='custom' ? ($('#coTyN').value.trim()||'קורס') : (t?t.name:c.type); c.typeId = t?t.id:'';
      c.student=$('#coSt').value.trim(); c.phone=$('#coPh').value.trim(); c.listPrice=+$('#coLp').value||''; c.price=+$('#coPr').value||''; c.deposit=+$('#coDp').value||''; c.notes=$('#coNo').value.trim();
      c.status=$('#coSs').value; if(!c.student && c.status==='registered') c.status='planning';
      if(c.sessions.some(s=>s.date && parseKey(s.date).getDay()===6)){ toast('מפגש שנופל בשבת – כדאי לבחור יום אחר'); return; }
      if(c.sessions.some(s=>s.date && t2m(s.end)<=t2m(s.start))){ toast('שעת סיום של מפגש לפני ההתחלה'); return; }
      if(c.student) c.clientId = ensureClient(c.student, c.phone, c.clientId);
      courseSync(c);
      if(editing.isNew){ c.id=uid(); S.courses.push(c); } else { pushUndo('עריכת קורס'); const i=S.courses.findIndex(z=>z.id===c.id); S.courses[i]=c; }
      save(); closeSheet(); render(); toast('הקורס נשמר'+(c.sessions.length?' והמפגשים ביומן':'')); return; }
    case 'coPay': coursePaySheet(v); return;
    case 'coPayOk': { const c=courseById(editing.coPay); const lines=editing.lines.filter(l=>+l.amount>0); if(!lines.length){ toast('הזיני סכום'); return; }
      pushUndo('תשלום קורס'); const cat=$('#cpK').value, dt=$('#cpD2').value||todayKey();
      lines.forEach(l=>S.money.push({id:uid(), date:dt, type:'in', amount:+l.amount, cat, method:l.method, wallet:'biz', status:'paid', note:`${c.student} · ${c.type}`, link:{kind:'course',id:c.id}}));
      S.bizCfg.lastMethod=lines[0].method;
      save(); closeSheet(); render(); toastUndo(`נרשם תשלום · יתרה ${ils(courseBalance(c))}`); return; }
    case 'coRemind': { const c=courseById(v); const msg=`היי ${firstName(c.student)} 🤍 לקראת הקורס${courseNextSession(c)?' ב'+fmtDay(courseNextSession(c).date):''} – נשארה יתרה של ${ils(courseBalance(c))}. אפשר להעביר בביט, בהעברה בנקאית או במזומן. תודה!`; window.open(`https://wa.me/${waNum(c.phone)}?text=${encodeURIComponent(msg)}`,'_blank'); return; }
    case 'coPg': { const c=courseById(editing.course3.id), n=$('#coPgN').value.trim(); if(!n) return; c.progress=c.progress||[]; c.progress.push({id:uid(),date:todayKey(),text:n}); save(); courseSheet3(c.id); return; }
    case 'coCk': { const c=courseById(editing.course3.id); const it=c.check.find(z=>z.id===v); it.done=!it.done; save(); courseSheet3(c.id); return; }
    case 'coDel': ask('למחוק את הקורס? המפגשים יוסרו מהיומן, והתשלומים שנרשמו יישארו בכספים.','מחיקה',()=>{ pushUndo('מחיקת קורס'); S.courses=S.courses.filter(c=>c.id!==v); save(); toastUndo('הקורס נמחק'); }); return;
    case 'coSlots': courseSlotsSheet(); return;
    case 'slAdd': { const last=editing.slots[editing.slots.length-1]; editing.slots.push({date:last&&last.date?dkey(addDays(parseKey(last.date),7)):'', start:last?last.start:'09:00'}); slDraw(); return; }
    case 'slOk': { const t=(S.courseTypes||[]).find(z=>z.id===$('#slTy').value); const L=editing.slots.filter(s=>s.date); if(!L.length){ toast('בחרי לפחות תאריך אחד'); return; }
      if(L.some(s=>parseKey(s.date).getDay()===6)){ toast('יש מועד בשבת'); return; }
      const mins=(t&&+t.minutes)||360; pushUndo('פתיחת מועדים');
      L.forEach(s=>S.courses.push(newCourse({type:t?t.name:'קורס', typeId:t?t.id:'', listPrice:t?+t.price||'':'', status:'open', sessions:[{id:uid(), date:s.date, start:s.start, end:m2t(Math.min(23*60+45,t2m(s.start)+mins))}]})));
      save(); closeSheet(); UI.coF='open'; render(); toastUndo(`נפתחו ${L.length} מועדים פנויים ביומן`); return; }
    case 'coTypes': courseTypesSheet(); return;
    case 'ctAdd': ctRead(); S.courseTypes.push({id:uid(),name:'קורס חדש',price:'',sessions:1,minutes:360}); save(); courseTypesSheet(); return;
    case 'ctDel': ctRead(); S.courseTypes.splice(+v,1); save(); courseTypesSheet(); return;
    case 'ctSave': ctRead(); save(); closeSheet(); toast('נשמר'); break;
    case 'prEdit3': priceSheet3(v); return;
    case 'prSave3': { const n=$('#p3N').value.trim(); if(!n){ toast('כתבי שם'); return; } const mx=+$('#p3X').value||0, pr=+$('#p3P').value||0;
      if(mx && mx<pr){ toast('מחיר המקסימום נמוך מהמינימום'); return; }
      const data={name:n, cat:$('#p3C').value, minutes:+$('#p3M').value||0, price:pr, priceMax:mx>pr?mx:undefined, cost:+$('#p3K').value||0, interval:+$('#p3I').value||null, addon:$('#p3A').classList.contains('on'), active:$('#p3On').classList.contains('on')};
      if(editing.price3){ const p=svcById(editing.price3); Object.assign(p,data); if(!data.priceMax) delete p.priceMax; } else S.priceList.push({id:uid(),...data});
      save(); closeSheet(); toast('המחירון עודכן'); break; }
    case 'prDel3': { const p=svcById(editing.price3); const used=S.appts.some(a=>a.serviceId===p.id);
      ask(used?'השירות מופיע בתורים קיימים. מומלץ להשבית במקום למחוק. למחוק בכל זאת? התורים הקיימים יישארו עם השם והמחיר שלהם.':'למחוק את השירות מהמחירון?','מחיקה',()=>{ S.priceList=S.priceList.filter(z=>z.id!==p.id); save(); }); return; }
    case 'txEdit': { const m=S.money.find(z=>z.id===v); if(!m) return; if(m.type==='out' && (m.wallet||'biz')==='biz') expSheet(v); else txSheet(v); return; }
    case 'expNew': closeSheet(); expSheet(''); return;
    case 'expSave': { const a=parseFloat($('#eA').value); if(!(a>0)){ toast('הזיני סכום'); return; }
      const data={type:'out', amount:a, date:$('#eD').value||todayKey(), cat:$('#eC').value, method:$('#eM').value, supplier:$('#eS').value.trim(), note:$('#eN').value.trim(), wallet:$('#eW').value, status:$('#eP').classList.contains('on')?'paid':'expected'};
      let rec = editing.receipt;
      if(editing.newImg){ const rid = rec || uid(); try{ await rPut(rid, editing.newImg); rec = rid; }catch(err){ toast('לא הצלחתי לשמור את הצילום במכשיר'); } }
      data.receipt = rec||'';
      if(data.supplier && !(S.suppliers||[]).some(s=>s.name===data.supplier)) S.suppliers.push({id:uid(),name:data.supplier,phone:''});
      if(editing.exp) Object.assign(S.money.find(m=>m.id===editing.exp), data); else S.money.push({id:uid(), link:null, ...data});
      save(); closeSheet(); render(); toast('ההוצאה נשמרה'); return; }
    case 'expDel': { const id=editing.exp, m=S.money.find(z=>z.id===id); ask('למחוק את ההוצאה?','מחיקה',()=>{ pushUndo('מחיקת הוצאה'); S.money=S.money.filter(z=>z.id!==id); if(m&&m.receipt && !S.money.some(z=>z.receipt===m.receipt)) rDel(m.receipt); save(); }); return; }
    case 'rView': { const src=el.getAttribute('src'); const w=window.open(); if(w){ w.document.write(`<img src="${src}" style="max-width:100%">`); } return; }
    case 'bkFull': { const txt=await fullBackupText(); const ok=await saveFile(`gibui-hashigra-${todayKey()}.json`, txt, 'application/json'); if(ok){ S.lastBackup=todayKey(); save(); toast('הגיבוי נשמר'); } return; }
    case 'workSheet': workSheet(); return;
    case 'wkOn': { const w=S.work.days[+v]; w.on=!w.on; save(); workSheet(); return; }
    case 'wkBr': { S.work.days[+v].breaks.push({s:'12:00',e:'12:30'}); save(); workSheet(); return; }
    case 'wkBrDel': { S.work.days[+v].breaks.splice(+el.dataset.i,1); save(); workSheet(); return; }
    case 'checkUpd': { toast('בודקת עדכונים…'); try{ const r=await navigator.serviceWorker.getRegistration(); if(r){ await r.update(); } }catch(err){} setTimeout(()=>location.reload(), 900); return; }
    default: return;
  }
  render();
});
function clientCard(id){ return clientCard3(id); }
function ctRead(){ document.querySelectorAll('[data-ct]').forEach(el=>{ const t=S.courseTypes[+el.dataset.ct]; if(!t) return; const f=el.dataset.f; t[f] = f==='name' ? el.value.trim()||t.name : (+el.value||''); }); }
document.addEventListener('click', e=>{
  const el = e.target.closest('[data-h="bkV2"]'); if(!el) return;
  const t = localStorage.getItem('hashigra-backup-v2'); if(t) restoreFrom(t);
});
document.addEventListener('input', e=>{ if(e.target.id==='clQ' && UI.bizSeg==='clients'){ /* מטופל ב-biz2.js */ } });
