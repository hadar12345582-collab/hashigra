/* ===== גרסה 3 · תורים, סיום טיפול ותשלום, התנהגות היומן וסוגי ימים ===== */
'use strict';

/* ---------- רכיב שורות תשלום (פיצול בין אמצעי תשלום) ---------- */
function payRowsHTML(lines){
  return lines.map((l,i)=>`<div class="payrow"><select class="inp" data-pl="m" data-i="${i}">${PAY_METHODS.map(m=>`<option ${l.method===m?'selected':''}>${m}</option>`).join('')}</select>
    <input class="inp" type="number" inputmode="decimal" data-pl="a" data-i="${i}" value="${l.amount===''||l.amount==null?'':l.amount}" placeholder="סכום">
    ${lines.length>1?`<button type="button" class="del" data-x="plDel" data-v="${i}" aria-label="הסרה">×</button>`:''}</div>`).join('') +
    `<button type="button" class="linkbtn" data-x="plAdd">+ פיצול לאמצעי תשלום נוסף</button>`;
}
function payBind(onChange){
  const box = $('#payL'); if(!box) return;
  box.oninput = box.onchange = e=>{ const el=e.target, i=+el.dataset.i; if(!editing.lines[i]) return;
    if(el.dataset.pl==='m') editing.lines[i].method=el.value; if(el.dataset.pl==='a') editing.lines[i].amount=el.value===''?'':+el.value; onChange&&onChange(); };
}
function payRedraw(onChange){ const box=$('#payL'); if(box){ box.innerHTML=payRowsHTML(editing.lines); payBind(onChange); } onChange&&onChange(); }

/* ---------- טופס תור ---------- */
function apNew(dk, start, end){
  dk = dk || (UI.tab==='week' ? UI.calDate : todayKey());
  let st = start!=null ? start : 9*60;
  if(start==null && dk===todayKey()){ const n=nowMin(); st = Math.max(9*60, Math.ceil(n/5)*5); }
  const svc = svcMain()[0];
  const a = {id:'', date:dk, start:m2t(st), end:m2t(end!=null?end:st+((svc&&+svc.minutes)||70)), clientId:'', name:'', phone:'', serviceId:svc?svc.id:'', service:'', addons:[], custom:false, price:null, priceMin:null, priceMax:null, priceEdited:false, note:'', status:'booked'};
  if(svc){ a.service=svc.name; if(isRange(svc)){ a.priceMin=+svc.price; a.priceMax=+svc.priceMax; } else a.price=+svc.price; }
  apSheet(a, true);
}
function apSheet(a0, isNew, opts){
  const a = JSON.parse(JSON.stringify(a0));
  editing = {ap:a, isNew, mode: a.clientId||a.name ? 'picked' : 'search', clashOk:false, endEdited:!isNew};
  const c = a.clientId ? clientById(a.clientId) : null;
  const paid = isNew?0:apPaid(a.id), owed = isNew?0:apOwed(a.id);
  const opt = p => `<option value="${p.id}" ${a.serviceId===p.id?'selected':''}>${svcPriceTxt(p)} · ${esc(p.name)}</option>`;
  const groups = SVC_CATS.map(g=>{ const L=svcMain().filter(p=>(p.cat||'ידיים')===g); return L.length?`<optgroup label="${g}">${L.map(opt).join('')}</optgroup>`:''; }).join('');
  openSheet(`<h2 class="serif">${isNew?'תור חדש':'פרטי התור'}</h2>
  ${!isNew?`<div class="chips" style="margin-top:-6px">${Object.entries(AST).map(([k,n])=>`<button type="button" data-x="apSt" data-v="${k}" class="${a.status===k?'on':''}" style="--cat:var(--white)">${n}</button>`).join('')}</div>`:''}
  ${!isNew && a.status==='done'?`<div class="banner" style="margin-bottom:12px">שולם ${ils(paid)}${owed?` · <b style="font-weight:500">יתרה פתוחה ${ils(owed)}</b>`:''}${apLedger(a.id).filter(x=>isPaid(x)&&x.method).length?' · '+esc([...new Set(apLedger(a.id).filter(x=>isPaid(x)).map(x=>x.method).filter(Boolean))].join(', ')):''}
    <div class="btns">${owed?`<button class="btn" data-x="apCollect" data-v="${a.id}">קבלת יתרה</button>`:''}<button class="btn ghost" data-x="apCheckout" data-v="${a.id}">עריכת התשלום</button></div></div>`:''}
  <label class="f">לקוחה</label>
  <div id="apWho"></div>
  <label class="f">טיפול</label>
  <select class="inp" id="apSv"><option value="">בחירה מהמחירון…</option>${groups}<option value="custom" ${a.custom?'selected':''}>טיפול מותאם אישית</option></select>
  <div id="apCu" ${a.custom?'':'hidden'}><input class="inp" id="apCuN" placeholder="שם הטיפול" value="${a.custom?esc(a.service):''}"></div>
  ${svcAddons().length?`<label class="f">תוספות</label><div class="chips" id="apAd">${svcAddons().map(p=>`<button type="button" data-x="apAddon" data-v="${p.id}" class="${(a.addons||[]).some(x=>x.id===p.id)?'on':''}" style="--cat:var(--white)">${esc(p.name.split(',')[0])} · ${svcPriceTxt(p)}</button>`).join('')}</div><div id="apAdP"></div>`:''}
  <div class="row"><div><label class="f">תאריך</label><input class="inp" type="date" id="apD" value="${a.date}"></div></div>
  <div class="row"><div><label class="f">התחלה</label><input class="inp" type="time" id="apS" value="${a.start}" step="300"></div><div><label class="f">סיום</label><input class="inp" type="time" id="apE" value="${a.end}" step="300"></div></div>
  <label class="f">מחיר לתור הזה</label>
  <input class="inp" type="number" inputmode="decimal" id="apP" value="${apPrice(a)!=null?apPrice(a):''}" placeholder="₪" style="margin-bottom:6px">
  <div class="muted tiny" id="apPh" style="margin:0 2px 14px"></div>
  <label class="f">הערות</label><textarea class="inp" id="apN" placeholder="גוון, אורך, בקשות מיוחדות…">${esc(a.note||'')}</textarea>
  <div id="apClash"></div>
  <button class="btn" data-x="apSave">${isNew?'קביעת התור':'שמירה'}</button>
  ${!isNew?`${a.status==='booked'?`<button class="btn" style="background:var(--base-d)" data-x="apCheckout" data-v="${a.id}">סיום טיפול וקבלת תשלום</button>`:''}
    <div class="btns">${a.phone?`<button class="btn ghost" data-x="apWa" data-v="${a.id}">תזכורת בוואטסאפ</button>`:''}${a.clientId?`<button class="btn ghost" data-x="clOpen" data-v="${a.clientId}">כרטיס הלקוחה</button>`:''}</div>
    <button class="btn danger" data-x="apDel" data-v="${a.id}">מחיקת התור</button>`:''}`);
  apWhoDraw(); apAddonDraw(); apPriceHint();
  const sv=$('#apSv'); sv.onchange=()=>apSvc(sv.value);
  $('#apS').onchange=()=>{ if(!editing.endEdited) apAutoEnd(); apClashDraw(); };
  $('#apE').onchange=()=>{ editing.endEdited=true; apClashDraw(); };
  $('#apD').onchange=()=>apClashDraw();
  $('#apP').oninput=()=>{ editing.ap.priceEdited = $('#apP').value!==''; apPriceHint(); };
  if(!isNew) apClashDraw();
}
function apWhoDraw(){
  const a = editing.ap, box = $('#apWho'); if(!box) return;
  if(editing.mode==='picked' && (a.clientId || a.name)){
    const c = a.clientId ? clientById(a.clientId) : null;
    box.innerHTML = `<div class="pick"><div class="tx"><b>${esc(c?c.n:a.name)}</b><div class="muted tiny">${esc((c&&c.p)||a.phone||'בלי טלפון')}${c?` · ${clientVisits(c).length} ביקורים`:' · לקוחה חדשה'}</div></div><button type="button" class="pill" data-x="apWhoClear">החלפה</button></div>`;
    return;
  }
  if(editing.mode==='new'){
    box.innerHTML = `<input class="inp" id="apNm" placeholder="שם הלקוחה" value="${esc(a.name||'')}"><input class="inp" id="apPh2" type="tel" placeholder="טלפון (לא חובה)" value="${esc(a.phone||'')}">
      <button type="button" class="linkbtn" data-x="apWhoSearch" style="margin:-8px 0 10px">חיפוש לקוחה קיימת</button>`;
    $('#apNm').oninput=e=>{ a.name=e.target.value; }; $('#apPh2').oninput=e=>{ a.phone=e.target.value; };
    return;
  }
  box.innerHTML = `<input class="inp" id="apQ" placeholder="חיפוש לפי שם או טלפון" autocomplete="off" style="margin-bottom:6px"><div id="apRes" class="res"></div>
    <button type="button" class="btn ghost" data-x="apWhoNew" style="margin:4px 0 14px">+ לקוחה חדשה</button>`;
  const q=$('#apQ'); q.oninput=()=>apResDraw(q.value); apResDraw('');
}
function apResDraw(q){
  q = (q||'').trim(); const nq = normPhone(q);
  const L = S.clients.filter(c=>!q || c.n.includes(q) || (nq.length>=3 && normPhone(c.p).includes(nq)))
    .sort((a,b)=>(clientLast(b)||'').localeCompare(clientLast(a)||'')).slice(0,6);
  $('#apRes').innerHTML = L.map(c=>`<button type="button" class="li" data-x="apPick" data-v="${c.id}" style="width:100%;text-align:right"><div class="tx">${esc(c.n)}<div class="muted tiny">${esc(c.p||'')}${clientLast(c)?' · אחרון '+dm(clientLast(c)):''}</div></div><span class="muted">בחירה</span></button>`).join('') ||
    `<div class="muted tiny" style="padding:4px 2px 8px">${q?'לא נמצאה לקוחה בשם הזה':'עוד אין לקוחות במאגר'}</div>`;
}
function apSvc(v){
  const a = editing.ap;
  if(v==='custom'){ a.custom=true; a.serviceId=''; $('#apCu').hidden=false; a.service=$('#apCuN').value.trim(); }
  else { a.custom=false; $('#apCu').hidden=true; const p=svcById(v); a.serviceId=v; a.service=p?p.name:'';
    if(p && !editing.endEdited && +p.minutes) apAutoEnd(); }
  apRecalc();
}
function apAutoEnd(){
  const a = editing.ap, p = svcById(a.serviceId); const st=t2m($('#apS').value||a.start);
  const dur = ((p&&+p.minutes)||apMin(a)||70) + sum(a.addons||[], x=>(svcById(x.id)||{}).minutes||0);
  $('#apE').value = m2t(Math.min(23*60+45, st+dur));
}
function apAddonDraw(){
  const box=$('#apAdP'); if(!box) return; const a=editing.ap;
  box.innerHTML = (a.addons||[]).map((x,i)=>{ const p=svcById(x.id); return `<div class="payrow"><div class="tx tiny" style="flex:1">${esc(p?p.name:x.name)}</div><input class="inp" type="number" inputmode="decimal" data-ad="${i}" value="${x.price===''||x.price==null?'':x.price}" placeholder="${p?svcPriceTxt(p):'₪'}" style="flex:0 0 110px"></div>`; }).join('');
  box.oninput = e=>{ const i=e.target.dataset.ad; if(i==null) return; a.addons[+i].price = e.target.value===''?'':+e.target.value; apRecalc(); };
}
function apRecalc(){
  const a = editing.ap; const p = svcById(a.serviceId);
  let min = 0, max = 0, unknown = false;
  if(p){ min += +p.price||0; max += isRange(p)? +p.priceMax : (+p.price||0); if(isRange(p)) unknown=true; }
  (a.addons||[]).forEach(x=>{ const q=svcById(x.id); if(x.price!==''&&x.price!=null){ min+= +x.price; max+= +x.price; } else if(q){ min+= +q.price||0; max+= isRange(q)?+q.priceMax:(+q.price||0); if(isRange(q)) unknown=true; } });
  if(!a.priceEdited){
    if(!unknown && (p || (a.addons||[]).length)){ $('#apP').value = min; }
    else $('#apP').value = '';
  }
  a.priceMin = min; a.priceMax = max; editing.unknown = unknown;
  apPriceHint();
}
function apPriceHint(){
  const a=editing.ap, h=$('#apPh'); if(!h) return; const p=svcById(a.serviceId);
  const v=$('#apP').value;
  if(a.custom) h.textContent = 'טיפול מותאם אישית – הזיני מחיר.';
  else if(editing.unknown && v==='') h.innerHTML = `טווח במחירון: ${ilsR(a.priceMin,a.priceMax)}. בחרי מחיר לתור הזה, או השאירי ריק ולקבוע בסיום הטיפול.`;
  else if(p) h.textContent = `מחירון: ${svcPriceTxt(p)}${(a.addons||[]).length?' + תוספות':''}. שינוי המחיר כאן חל רק על התור הזה.`;
  else h.textContent = '';
}
function apReadForm(){
  const a = editing.ap;
  a.date = $('#apD').value; a.start = $('#apS').value; a.end = $('#apE').value; a.note = $('#apN').value.trim();
  if(a.custom) a.service = ($('#apCuN').value||'').trim();
  const v = $('#apP').value; a.price = v===''? null : +v;
  if(editing.mode==='new'){ a.name = ($('#apNm')||{}).value?.trim()||a.name; a.phone = ($('#apPh2')||{}).value?.trim()||a.phone; }
  return a;
}
function apClashDraw(){
  const box=$('#apClash'); if(!box) return; const d=$('#apD').value, s=$('#apS').value, e=$('#apE').value;
  if(!d||!s||!e){ box.innerHTML=''; return; }
  const L = clashesFor(d, s, e, editing.ap.id?'ap:'+editing.ap.id:'');
  const wd = workDayWindows(d), inWork = wd.some(([ws,we])=>t2m(s)>=ws && t2m(e)<=we);
  box.innerHTML = (L.length?`<div class="warnbox">⚠ חופף ל: ${L.map(x=>esc(x.title)+' ('+trT(x.start,x.end)+')').join(' · ')}</div>`:'') +
    (!inWork && parseKey(d).getDay()!==6 ? `<div class="muted tiny" style="margin:-4px 2px 12px">התור מחוץ לשעות העבודה שהגדרת (${wd.length?wd.map(([x,y])=>trT(m2t(x),m2t(y))).join(', '):'יום ללא שעות עבודה'}).</div>`:'');
}
function apSave(){
  const a = apReadForm();
  if(editing.mode==='search' || (!a.clientId && !String(a.name||'').trim())){ toast('בחרי לקוחה או הוסיפי לקוחה חדשה'); return; }
  if(!a.date || !a.start || !a.end){ toast('חסרים תאריך או שעה'); return; }
  if(t2m(a.end) <= t2m(a.start)){ toast('שעת הסיום לפני שעת ההתחלה'); return; }
  if(parseKey(a.date).getDay()===6){ toast('שבת היא יום מנוחה 🤍'); return; }
  if(!a.service){ toast(a.custom?'כתבי את שם הטיפול':'בחרי טיפול'); return; }
  const L = clashesFor(a.date, a.start, a.end, a.id?'ap:'+a.id:'');
  if(L.length && !editing.clashOk){ editing.clashOk=true; apClashDraw(); $('#apClash').insertAdjacentHTML('beforeend','<div class="muted tiny" style="margin:-6px 2px 10px">לחיצה נוספת תשמור בכל זאת.</div>'); return; }
  if(editing.isNew){ a.id = uid(); a.created = todayKey(); }
  else pushUndo('עריכת תור');
  a.clientId = ensureClient(a.clientId ? clientById(a.clientId).n : a.name, a.phone, a.clientId);
  const c = clientById(a.clientId); a.name = c.n; if(!a.phone) a.phone = c.p||'';
  if(editing.isNew) S.appts.push(a);
  else { const i=S.appts.findIndex(x=>x.id===a.id); const prev=S.appts[i]; S.appts[i]=a;
    if(prev.status==='done' && apPrice(prev)!==apPrice(a) && apPrice(a)!=null){ const paid=apPaid(a.id); apSetLedger(a, apLedger(a.id).filter(x=>isPaid(x)).map(x=>({method:x.method,amount:+x.amount})), (apLedger(a.id).find(isPaid)||{}).date); void paid; }
    else apLedger(a.id).forEach(x=>{ x.note = (isPaid(x)?'':'יתרה · ')+apTitle(a); }); }
  save(); closeSheet(); UI.calDate = a.date; render();
  toast(editing.isNew ? `נקבע תור ל${firstName(a.name)} · ${fmtDay(a.date)} ${a.start}` : 'התור עודכן');
}

/* ---------- סיום טיפול וקבלת תשלום ---------- */
function apCheckout(id){
  const a = apById(id); if(!a) return;
  const prevPaid = apLedger(id).filter(isPaid);
  const price = apPrice(a);
  const lines = prevPaid.length ? prevPaid.map(x=>({method:x.method||S.bizCfg.lastMethod, amount:+x.amount})) : [{method:S.bizCfg.lastMethod||'מזומן', amount:price!=null?price:''}];
  const mode = prevPaid.length ? (apOwed(id)?'part':'full') : 'full';
  editing = {co:id, lines, mode};
  const payDate = (prevPaid[0]||{}).date || (a.date<=todayKey()?a.date:todayKey());
  openSheet(`<h2 class="serif">סיום טיפול וקבלת תשלום</h2>
  <div class="muted" style="margin:-8px 0 14px">${esc(a.name)} · ${esc(a.service)} · ${fmtDay(a.date)} ${a.start}</div>
  <label class="f">המחיר הסופי של הטיפול</label>
  <input class="inp" type="number" inputmode="decimal" id="coP" value="${price!=null?price:''}" placeholder="${a.priceMin?ilsR(a.priceMin,a.priceMax):'₪'}">
  <label class="f">התשלום</label>
  <div class="chips" id="coM">${[['full','שולם במלואו'],['part','תשלום חלקי'],['none','טרם שולם']].map(([k,n])=>`<button type="button" data-x="coMode" data-v="${k}" class="${mode===k?'on':''}" style="--cat:var(--white)">${n}</button>`).join('')}</div>
  <div id="payL"></div>
  <label class="f">תאריך התשלום</label><input class="inp" type="date" id="coD" value="${payDate}">
  <div class="sumbox" id="coSum"></div>
  <button class="btn" data-x="coOk">אישור וסגירת הטיפול</button><button class="btn ghost" data-a="close">ביטול</button>`);
  coRedraw();
  $('#coP').oninput = ()=>{ if(editing.mode==='full' && editing.lines.length===1){ editing.lines[0].amount = $('#coP').value===''?'':+$('#coP').value; payRedraw(coSumDraw); } else coSumDraw(); };
}
function coRedraw(){
  const box=$('#payL'); if(!box) return;
  if(editing.mode==='none'){ box.innerHTML='<div class="muted tiny" style="margin:-6px 2px 14px">הטיפול יסומן כהושלם, והסכום יופיע ב"תשלומים שטרם התקבלו".</div>'; coSumDraw(); return; }
  payRedraw(coSumDraw);
}
function coSumDraw(){
  const p = +$('#coP').value||0, got = editing.mode==='none'?0:sum(editing.lines,l=>l.amount);
  const el=$('#coSum'); if(!el) return;
  el.innerHTML = `<div><span>מחיר</span><b>${ils(p)}</b></div><div><span>שולם עכשיו</span><b>${ils(got)}</b></div><div><span>יתרה</span><b ${p-got>0?'style="color:#9A5B45"':''}>${ils(Math.max(0,p-got))}</b></div>`;
}
function coOk(){
  const a = apById(editing.co); const v=$('#coP').value;
  if(v===''){ toast('הזיני את המחיר הסופי'); return; }
  const price=+v, lines = editing.mode==='none' ? [] : editing.lines.filter(l=>+l.amount>0);
  const got = sum(lines,l=>l.amount);
  if(editing.mode!=='none' && !lines.length){ toast('הזיני את הסכום ששולם'); return; }
  if(got > price + 0.001){ toast('הסכום ששולם גבוה מהמחיר. עדכני את המחיר הסופי'); return; }
  pushUndo('סגירת טיפול');
  a.price = price; a.status='done'; a.doneAt = new Date().toISOString();
  const r = apSetLedger(a, lines, $('#coD').value || todayKey());
  apTouchClient(a); save(); closeSheet(); render();
  toastUndo(`הטיפול נסגר · נרשמו ${ils(r.paid)}${r.rest>0?` · יתרה ${ils(r.rest)}`:''}`);
}
function apCollectSheet(id){
  const a=apById(id); if(!a) return; const owed=apOwed(id);
  editing = {col:id, lines:[{method:S.bizCfg.lastMethod||'מזומן', amount:owed}]};
  openSheet(`<h2 class="serif">קבלת יתרה</h2><div class="muted" style="margin:-8px 0 14px">${esc(apTitle(a))} · יתרה ${ils(owed)}</div>
  <div id="payL"></div><label class="f">תאריך</label><input class="inp" type="date" id="cpD" value="${todayKey()}">
  <button class="btn" data-x="colOk">רישום התשלום</button>`);
  payRedraw();
}

/* ---------- תצוגות ביומן ---------- */
function taskRow(t,k,opts={}){
  const dk = k ? dateKeyOf(k,t.day) : todayKey();
  if(t._ap){ const a=apById(t._ap); if(!a) return ''; const owed=apOwed(a.id);
    return `<div class="task ap ${a.status!=='booked'?'done':''} ${opts.now?'isnow':''}" style="${catStyle('work')}">
      <div class="apdot ${a.status}"></div>
      <div class="body" data-x="apOpen" data-v="${a.id}"><div class="title">${esc(a.name)}</div><div class="meta">${tr(a.start,a.end)} · ${esc(a.service)}${apPrice(a)!=null?' · '+ils(apPrice(a)):a.priceMin?' · '+ilsR(a.priceMin,a.priceMax):''}${a.status!=='booked'?' · '+AST[a.status]:''}</div></div>
      ${a.status==='booked'?`<button class="pill big" data-x="apCheckout" data-v="${a.id}">סיום ותשלום</button>`:owed?`<button class="pill big" data-x="apCollect" data-v="${a.id}">יתרה ${ils(owed)}</button>`:'<span class="okmark">✓</span>'}
    </div>`; }
  if(t._cs){ return `<div class="task ${t.done?'done':''}" style="${catStyle('course')}"><div class="body" data-x="coOpen" data-v="${t._cs}"><div class="title">${esc(t.title)}</div><div class="meta">${tr(t.start,t.end)}</div></div></div>`; }
  if(isSlot(t)){ return `<div class="task slotrow"><div class="body" data-x="apNewAt" data-d="${dk}" data-s="${t.start}" data-e="${t.end}"><div class="title">חלון פנוי לתור</div><div class="meta">${tr(t.start,t.end)}</div></div><button class="pill big" data-x="apNewAt" data-d="${dk}" data-s="${t.start}" data-e="${t.end}">+ תור</button></div>`; }
  const isNow = opts.now;
  return `<div class="task ${t.done?'done':''} ${isNow?'isnow':''}" style="${catStyle(t.cat)}">
    <button class="chk ${t.done?'on':''}" data-a="toggle" data-w="${k}" data-id="${t.id}" aria-label="סימון"></button>
    <div class="body" data-a="edit" data-w="${k}" data-id="${t.id}">
      <div class="title">${esc(t.title)}</div>
      <div class="meta">${tr(t.start,t.end)} · ${CATS[t.cat]?.n||''}${t.tplId?' · קבועה':''}</div>
    </div>
    <button class="star ${t.star?'on':''}" data-a="star" data-w="${k}" data-id="${t.id}" aria-label="חשוב">${ICONS.star}</button>
  </div>`;
}
function timeGrid(dates){
  const v = UI.calView, hh = v==='day'?58:v==='3'?50:42, tk = dkey(today());
  const cols = dates.length;
  let head = `<div class="tg-h" style="grid-template-columns:38px repeat(${cols},minmax(0,1fr))"><div></div>`;
  dates.forEach(dk=>{ const d=dOf(dk), hi=hebInfo(dk), ov=S.overrides[dk], typ=ov&&S.dayTypes.find(x=>x.id===ov.type);
    head += `<button class="tg-d ${dk===tk?'today':''} ${hi.chag?'chag':''}" data-k="openDay" data-v="${dk}"><span>${DSHORT[d.getDay()]} <small>${esc(hebDate(dk,true))}</small></span><b>${d.getDate()}</b>${cols>1&&(hi.names.length||typ)?`<i>${esc(typ?(typ.icon||'•'):hi.names[0].slice(0,10))}</i>`:''}</button>`; });
  head += '</div>'; if(cols===1) head='';
  let times=''; for(let h=CH0; h<CH1; h++) times += `<div style="height:${hh}px">${h}:00</div>`;
  let body = '';
  dates.forEach(dk=>{
    const items = tasksOn(dk).map(t=>({...t})); const cl = clashIds(items); layout(items);
    let lines=''; for(let h=0; h<CH1-CH0; h++) lines += `<div class="hl" style="top:${h*hh}px"></div>`;
    const evs = items.map(t=>{
      const s=Math.max(t2m(t.start),CH0*60), e=Math.min(Math.max(t2m(t.end),t2m(t.start)+15),CH1*60); if(e<=s) return '';
      const top=(s-CH0*60)/60*hh, h=Math.max(18,(e-s)/60*hh-2), w=100/t._n, tall=h>=34, pos=`top:${top}px;height:${h}px;right:calc(${t._lane*w}% + 1px);width:calc(${w}% - 3px)`;
      if(isSlot(t)) return `<div class="ev2 slot" data-k="noop" data-x="apNewAt" data-d="${dk}" data-s="${t.start}" data-e="${t.end}" style="${pos}"><b>חלון פנוי</b>${tall?`<span>${tr(t.start,t.end)}</span>`:''}</div>`;
      let label = `<b>${esc(t.title)}</b>${tall?`<span>${tr(t.start,t.end)}</span>`:''}`;
      if(t._ap){ const a=apById(t._ap); label = `<b>${esc(a.name)}</b>${tall?`<span>${esc(a.service)}</span>`:''}${h>=50?`<span>${tr(a.start,a.end)}${a.status!=='booked'?' · '+AST[a.status]:''}</span>`:''}`; }
      return `<div class="ev2 ${t.done?'done':''} ${t._ap?'ap':''} ${t._noshow?'noshow':''} ${cl.has(t.id)?'clash':''}" data-ev="${t.id}" data-dk="${dk}" style="${catStyle(t.cat)};${pos}">${label}${h>=26?'<i class="rs" data-rz="1" aria-label="שינוי משך"></i>':''}</div>`;
    }).join('');
    let nowl=''; if(dk===tk){ const n=new Date(), m=n.getHours()*60+n.getMinutes(); if(m>=CH0*60&&m<CH1*60) nowl=`<div class="nowline" style="top:${(m-CH0*60)/60*hh}px"></div>`; }
    body += `<div class="tg-col ${dOf(dk).getDay()===6?'sat':''}" data-col="${dk}" style="height:${(CH1-CH0)*hh}px">${lines}${evs}${nowl}</div>`;
  });
  return `<div class="tgrid" style="--hh:${hh}px">${head}<div class="tg-b" id="tgb" data-hh="${hh}" style="grid-template-columns:38px repeat(${cols},minmax(0,1fr))"><div class="tg-t">${times}</div>${body}</div></div>
  <div class="muted tiny" style="margin-top:8px">הקשה – פרטים · לחיצה ארוכה וגרירה – הזזה · לחיצה ארוכה על הפס התחתון – שינוי משך · הקשה על שטח ריק – תור או משימה</div>`;
}
function dayList(dk){
  const L = tasksOn(dk), cl = clashIds(L), k = wkOf(dk), sel = UI.sel;
  const bar = sel.size ? `<div class="selbar"><span>${sel.size} נבחרו</span><button data-k="selDup">שכפול</button><button data-k="selMove">העברה</button><button data-k="selDel">מחיקה</button><button data-k="selClear">ביטול</button></div>`
    : `<div class="muted tiny" style="margin:2px 2px 8px">לבחירה מרובה של משימות: הקשה על הריבוע שמימין</div>`;
  return bar + (L.length ? L.map(t=>{
    if(t._ap || t._cs || isSlot(t)) return taskRow(t,k);
    return `<div class="task ${t.done?'done':''} ${cl.has(t.id)?'clashrow':''}" style="${catStyle(t.cat)}">
    <button class="selc ${sel.has(t.id)?'on':''}" data-k="selTog" data-v="${t.id}" aria-label="בחירה"></button>
    <div class="body" data-a="edit" data-w="${k}" data-id="${t.id}"><div class="title">${esc(t.title)}</div><div class="meta">${tr(t.start,t.end)} · ${CATS[t.cat]?.n||''}${cl.has(t.id)?' · חופף':''}</div></div>
    <button class="chk ${t.done?'on':''}" data-a="toggle" data-w="${k}" data-id="${t.id}" aria-label="בוצע"></button></div>`; }).join('') : '<div class="empty">אין משימות ביום הזה</div>');
}
(function(){
  const db = window.dayBar;
  window.dayBar = function(dk){
    const L = (S.appts||[]).filter(a=>a.date===dk && a.status!=='cancelled');
    const extra = `<div class="daytools"><button class="pill big" data-x="apNew" data-v="${dk}">+ תור</button><button class="pill big" data-k="dayType" data-v="${dk}">שינוי סוג היום</button>${UNDO.length?`<button class="pill big" data-x="undo">↶ ביטול פעולה</button>`:''}
      ${L.length?`<span class="muted tiny">${L.length} תורים · ${L.filter(a=>a.status==='done').length} הושלמו</span>`:''}</div>`;
    return db(dk) + extra;
  };
  const rc = window.rCal;
  window.rCal = function(){ const h = rc(); return UI.calView!=='day' && UNDO.length ? h.replace('<div class="seg">', `<div class="undo-row"><button class="pill big" data-x="undo">↶ ביטול הפעולה האחרונה</button></div><div class="seg">`) : h; };
  const nt = window.newTask;
  window.newTask = function(dk, start){
    if(start==null) return nt(dk, start);
    const day = parseKey(dk).getDay();
    openSheet(`<h2 class="serif">${fmtDay(dk)} · ${m2t(start)}</h2><div class="qa">
      ${day!==6?`<button data-x="apNewAt" data-d="${dk}" data-s="${m2t(start)}"><span>💅</span>תור ללקוחה</button>`:''}
      <button data-x="taskAt" data-d="${dk}" data-s="${start}"><span>🗓</span>משימה</button></div>`);
  };
  window.dragStart = function(){};   // מנגנון הגרירה הישן מנוטרל – במקומו מנגנון עם לחיצה ארוכה ואישור
})();

/* ---------- גרירה בטוחה: לחיצה ארוכה, תצוגה מקדימה וחלון אישור ---------- */
const D3 = {timer:null, st:null, active:false, mode:'', el:null, kind:'', ref:null, dk:'', s0:0, dur:0, hh:50, ns:0, ne:0, ndk:'', moved:false, md:null, just:0};
function d3Start(x, y, el, mode){
  const id = el.dataset.ev; if(!id) return;
  let start, end;
  if(id.startsWith('ap:')){ const a=apById(id.slice(3)); if(!a) return; D3.kind='ap'; D3.ref=a; start=a.start; end=a.end; }
  else if(id.startsWith('cs:')){ const [,cid,sid]=id.split(':'); const c=courseById(cid), s=c&&c.sessions.find(z=>z.id===sid); if(!s) return; D3.kind='cs'; D3.ref={c,s}; start=s.start; end=s.end; }
  else { const f=findTask(id); if(!f) return; D3.kind='task'; D3.ref=f; start=f.t.start; end=f.t.end; }
  const grid = document.getElementById('tgb'); if(!grid) return;
  Object.assign(D3,{active:true, el, mode, dk:el.dataset.dk, s0:t2m(start), dur:Math.max(15,t2m(end)-t2m(start)), hh:+grid.dataset.hh, moved:false, ns:t2m(start), ne:t2m(end), ndk:el.dataset.dk, sy:y});
  el.classList.add('dragging'); if(navigator.vibrate) navigator.vibrate(12);
  d3Label();
}
function d3Move(x, y){
  if(!D3.active) return;
  const dm_ = Math.round(((y-D3.sy)/D3.hh*60)/15)*15;
  if(D3.mode==='resize'){ D3.ns=D3.s0; D3.ne=Math.min(CH1*60, Math.max(D3.s0+15, D3.s0+D3.dur+dm_)); D3.el.style.height=Math.max(18,(D3.ne-D3.s0)/60*D3.hh-2)+'px'; }
  else {
    D3.ns=Math.max(CH0*60, Math.min(CH1*60-D3.dur, D3.s0+dm_)); D3.ne=D3.ns+D3.dur;
    const col = document.elementsFromPoint(x,y).find(n=>n.dataset && n.dataset.col);
    if(col && col.dataset.col!==D3.ndk){ D3.ndk=col.dataset.col; col.appendChild(D3.el); D3.el.style.right='1px'; D3.el.style.width='calc(100% - 3px)'; }
    D3.el.style.top=((D3.ns-CH0*60)/60*D3.hh)+'px';
  }
  D3.moved = D3.ns!==D3.s0 || D3.ne!==D3.s0+D3.dur || D3.ndk!==D3.dk;
  d3Label();
}
function d3Label(){ let b=D3.el.querySelector('.dl'); if(!b){ b=document.createElement('div'); b.className='dl'; D3.el.appendChild(b); } b.textContent=trT(m2t(D3.ns),m2t(D3.ne)); }
function d3End(){
  if(!D3.active) return; D3.active=false; D3.just=Date.now(); DR.justDragged=Date.now();
  if(!D3.moved){ render(); return; }
  const title = D3.kind==='ap' ? apTitle(D3.ref) : D3.kind==='cs' ? 'קורס · '+D3.ref.c.type : D3.ref.t.title;
  const from = `${fmtDay(D3.dk)} · ${trT(m2t(D3.s0),m2t(D3.s0+D3.dur))}`, to = `${fmtDay(D3.ndk)} · ${trT(m2t(D3.ns),m2t(D3.ne))}`;
  const selfId = D3.kind==='ap'?'ap:'+D3.ref.id : D3.kind==='cs'?'cs:'+D3.ref.c.id+':'+D3.ref.s.id : D3.ref.t.id;
  const cl = clashesFor(D3.ndk, m2t(D3.ns), m2t(D3.ne), selfId);
  editing = {drag:{kind:D3.kind, ref:D3.ref, ndk:D3.ndk, ns:D3.ns, ne:D3.ne, mode:D3.mode}};
  openSheet(`<h2 class="serif">${D3.mode==='resize'?'לשנות את משך הפעילות?':'להעביר את הפעילות?'}</h2>
    <div class="card compact"><b style="font-weight:500">${esc(title)}</b>
      <div class="mvrow"><span class="muted tiny">שעה מקורית</span><div>${from}</div></div>
      <div class="mvrow"><span class="muted tiny">שעה חדשה</span><div><b style="font-weight:500">${to}</b></div></div></div>
    ${cl.length?`<div class="warnbox">⚠ חופף ל: ${cl.map(x=>esc(x.title)+' ('+trT(x.start,x.end)+')').join(' · ')}</div>`:''}
    ${D3.kind==='ap' && D3.ref.phone?'<div class="muted tiny" style="margin:-4px 2px 10px">אחרי האישור אפשר לשלוח ללקוחה עדכון בוואטסאפ.</div>':''}
    <button class="btn" data-x="dragOk">אישור</button><button class="btn ghost" data-x="dragNo">ביטול</button>`);
  const ov=$('#ov'); if(ov) ov.addEventListener('click', e=>{ if(e.target===ov) render(); });
}
function dragApply(){
  const g = editing.drag; if(!g) return;
  const day = parseKey(g.ndk).getDay(), st=m2t(g.ns), en=m2t(g.ne);
  if(day===6 && (g.kind!=='task' || ['work','business','content','course'].includes(g.ref.t.cat))){ toast('שבת היא יום מנוחה – לא הועבר'); closeSheet(); render(); return; }
  pushUndo(g.mode==='resize'?'שינוי משך':'הזזה ביומן');
  if(g.kind==='ap'){ const a=g.ref; a.date=g.ndk; a.start=st; a.end=en; }
  else if(g.kind==='cs'){ g.ref.s.date=g.ndk; g.ref.s.start=st; g.ref.s.end=en; courseSync(g.ref.c); }
  else moveTask(g.ref.t, g.ref.wk, g.ndk, st, en);
  save(); closeSheet(); render();
  if(g.kind==='ap' && g.ref.phone && g.mode!=='resize') apMovedMsg(g.ref);
  else toastUndo(g.mode==='resize' ? `משך עודכן: ${trT(st,en)}` : `הועבר ל${fmtDay(g.ndk)} ${st}`);
}
function apMovedMsg(a){
  const msg = `היי ${firstName(a.name)} 🤍 עדכון לגבי התור שלך: ${fmtDay(a.date)} בשעה ${a.start}. מתאים לך?`;
  openSheet(`<h2 class="serif">התור הועבר ✓</h2><div class="muted" style="margin:-8px 0 12px">${esc(a.name)} · ${fmtDay(a.date)} ${a.start}</div>
    <label class="f">לעדכן את ${esc(firstName(a.name))}?</label><div class="msgbox">${esc(msg)}</div>
    <a class="btn" href="https://wa.me/${waNum(a.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" data-a="close">שליחה בוואטסאפ</a>
    <div class="btns"><button class="btn ghost" data-a="close">לא עכשיו</button><button class="btn ghost" data-x="undo">ביטול ההעברה</button></div>`);
}
(function bindDrag3(){
  document.addEventListener('touchstart', e=>{
    const ev = e.target.closest('.ev2'); if(!ev || !ev.dataset.ev || e.touches.length>1) return;
    const p = e.touches[0]; D3.st = {x:p.clientX, y:p.clientY, el:ev, rz:!!e.target.closest('[data-rz]')};
    clearTimeout(D3.timer); D3.timer = setTimeout(()=>{ D3.timer=null; if(D3.st) d3Start(D3.st.x, D3.st.y, D3.st.el, D3.st.rz?'resize':'move'); }, 500);
  }, {passive:true});
  document.addEventListener('touchmove', e=>{
    const p = e.touches[0];
    if(D3.active){ e.preventDefault(); d3Move(p.clientX, p.clientY); return; }
    if(D3.timer && D3.st && (Math.abs(p.clientX-D3.st.x)>6 || Math.abs(p.clientY-D3.st.y)>6)){ clearTimeout(D3.timer); D3.timer=null; D3.st=null; }
  }, {passive:false});
  const endT = ()=>{ if(D3.timer){ clearTimeout(D3.timer); D3.timer=null; } D3.st=null; if(D3.active) d3End(); };
  document.addEventListener('touchend', endT); document.addEventListener('touchcancel', endT);
  document.addEventListener('contextmenu', e=>{ if(e.target.closest('.ev2')) e.preventDefault(); });
  document.addEventListener('mousedown', e=>{ const ev=e.target.closest('.ev2'); if(!ev || !ev.dataset.ev || e.button!==0) return; D3.md={x:e.clientX,y:e.clientY,el:ev,rz:!!e.target.closest('[data-rz]')}; });
  document.addEventListener('mousemove', e=>{ const m=D3.md; if(!m) return; if(!D3.active && (Math.abs(e.clientX-m.x)>6||Math.abs(e.clientY-m.y)>6)) d3Start(m.x,m.y,m.el,m.rz?'resize':'move'); if(D3.active){ e.preventDefault(); d3Move(e.clientX,e.clientY); } });
  document.addEventListener('mouseup', ()=>{ D3.md=null; if(D3.active) d3End(); });
})();

/* ---------- שינוי סוג יום: אשף בשלושה שלבים ---------- */
const DT_KEEP = { off:['personal','agam','food','home','health','couple','rest','shabbat'], family:['personal','agam','food','couple','rest','shabbat','health','home'], sick:['agam','rest'],
  course:['personal','agam','food','home','rest','health','couple','shabbat'], erev:['personal','agam','food','shabbat','rest','home'], chag:['agam','food','shabbat','rest','couple'] };
const DT_NOWORK = ['off','sick','family','erev','chag'];
function ensureDayTypes3(){
  const sh = S.dayTypes.find(x=>x.id==='short'); if(sh && sh.builtin && sh.name==='יום מקוצר') sh.name='יום עבודה חלקי';
  if(!S.dayTypes.some(x=>x.id==='course')) S.dayTypes.splice(2,0,{id:'course',name:'יום קורס',icon:'🎓',builtin:true,tasks:[]});
  if(!S.dayTypes.some(x=>x.id==='family')) S.dayTypes.splice(3,0,{id:'family',name:'יום משפחתי',icon:'👨‍👩‍👧',builtin:true,tasks:[{title:'זמן משפחתי',cat:'agam',start:'09:30',end:'12:30',note:''}]});
}
function isNoWork(ov){ if(!ov) return false; if(ov.noWork!=null) return !!ov.noWork; return DT_NOWORK.includes(ov.type); }
function dtKeepDefault(typ, t, workEnd){
  if(!t.tplId || t.edited) return true;
  if(typ.id==='short') return !(['work','business','content'].includes(t.cat) && t2m(t.end) > t2m(workEnd||'11:30'));
  if(typ.id==='event') return true;
  const k = DT_KEEP[typ.id]; if(k) return k.includes(t.cat);
  return !['work','business','content','course'].includes(t.cat);
}
function dayTypeSheet(dk){
  ensureDayTypes3();
  const ov = S.overrides[dk];
  editing = {dt:{dk, to:'', typeId: ov?ov.type:'', step:1, workEnd:(ov&&ov.workEnd)||'11:30', keep:null, ap:{}, plan:null, ev:{n:'',s:'19:00',e:'23:00'}}};
  dtDraw();
}
function dtDayTasks(dk){ return tasksOn(dk).filter(t=>!t._ap && !t._cs); }
function dtAppts(w){ const end = w.to && w.to>w.dk ? w.to : w.dk; return S.appts.filter(a=>a.date>=w.dk && a.date<=end && a.status==='booked').sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)); }
function dtSessions(w){ const end = w.to && w.to>w.dk ? w.to : w.dk, out=[]; S.courses.forEach(c=>{ if(c.status==='cancelled') return; c.sessions.forEach(s=>{ if(s.date>=w.dk && s.date<=end) out.push({c,s}); }); }); return out; }
function dtDraw(){
  const w = editing.dt, d = dOf(w.dk), ov = S.overrides[w.dk], typ = S.dayTypes.find(x=>x.id===w.typeId);
  const stepper = `<div class="steps">${['סוג היום','מה נשאר','לוח הזמנים'].map((n,i)=>`<span class="${w.step===i+1?'on':''}">${i+1}. ${n}</span>`).join('')}</div>`;
  let body = '';
  if(w.step===1){
    body = `<div class="chips" id="dtC">${S.dayTypes.map(t=>`<button type="button" data-x="dtPick" data-v="${t.id}" style="--cat:var(--white)" class="${w.typeId===t.id?'on':''}">${esc((t.icon||'')+' '+t.name)}</button>`).join('')}</div>
    ${typ&&typ.id==='short'?`<label class="f">עד איזו שעה עובדים היום?</label><input class="inp" type="time" id="dtWe" value="${w.workEnd}">`:''}
    ${typ&&typ.askEvent?`<label class="f">שם האירוע</label><input class="inp" id="dtEvN" value="${esc(w.ev.n)}" placeholder="למשל: חתונה"><div class="row"><div><label class="f">התחלה</label><input class="inp" type="time" id="dtEvS" value="${w.ev.s}"></div><div><label class="f">סיום</label><input class="inp" type="time" id="dtEvE" value="${w.ev.e}"></div></div>`:''}
    <label class="f">עד תאריך (לכמה ימים ברצף – לא חובה)</label><input class="inp" type="date" id="dtTo" min="${w.dk}" value="${w.to}">
    <button class="btn" data-x="dtNext">המשך</button>
    ${ov?`<button class="btn ghost" data-k="dtRestore" data-v="${w.dk}">חזרה לשגרה הרגילה</button>`:''}
    <div class="btns"><button class="btn ghost" data-k="dtSaveAs" data-v="${w.dk}">שמירת היום כתבנית</button><button class="btn ghost" data-k="dtManage">עריכת סוגי הימים</button></div>`;
  }
  if(w.step===2){
    const L = dtDayTasks(w.dk); if(!w.keep) w.keep = new Set(L.filter(t=>dtKeepDefault(typ,t,w.workEnd)).map(t=>t.id));
    const aps = dtAppts(w), ses = dtSessions(w);
    body = `<div class="muted tiny" style="margin-bottom:8px">סמני את מה שנשאר ביום הזה. כל השאר יוסר מהיום הזה בלבד – השגרה הקבועה של שאר הימים לא משתנה.</div>
    <div class="card compact" style="max-height:40vh;overflow:auto">${L.map(t=>`<label class="li" style="cursor:pointer"><input type="checkbox" class="cbx" data-x="dtKeep" value="${t.id}" ${w.keep.has(t.id)?'checked':''}><div class="tx">${esc(isSlot(t)?'חלון לתור':t.title)}<div class="muted tiny">${tr(t.start,t.end)} · ${CATS[t.cat]?.n||''}</div></div></label>`).join('')||'<div class="empty">אין משימות ביום הזה</div>'}</div>
    <div class="btns" style="margin:-4px 0 10px"><button class="btn ghost" data-x="dtAll" data-v="1">סימון הכול</button><button class="btn ghost" data-x="dtAll" data-v="0">ניקוי הכול</button></div>
    ${aps.length||ses.length?`<div class="sec-t">תורים של לקוחות ותלמידות – לא ישתנו בלי אישור שלך</div>
      ${aps.map(a=>{ const x=w.ap[a.id]||(w.ap[a.id]={act:'keep',date:a.date,start:a.start}); return `<div class="card compact apact"><b style="font-weight:500">${esc(a.name)}</b><div class="muted tiny">${fmtDay(a.date)} · ${tr(a.start,a.end)} · ${esc(a.service)}</div>
        <div class="chips" style="margin:8px 0 0">${[['keep','להשאיר'],['move','להעביר'],['cancel','לבטל']].map(([k,n])=>`<button type="button" data-x="dtAp" data-v="${a.id}" data-act="${k}" class="${x.act===k?'on':''}" style="--cat:var(--white)">${n}</button>`).join('')}</div>
        ${x.act==='move'?`<div class="row" style="margin-top:10px"><input class="inp" type="date" data-x="dtApD" data-v="${a.id}" value="${x.date}"><input class="inp" type="time" data-x="dtApS" data-v="${a.id}" value="${x.start}"></div>`:''}</div>`; }).join('')}
      ${ses.map(({c,s})=>{ const key='s:'+s.id, x=w.ap[key]||(w.ap[key]={act:'keep',date:s.date,start:s.start}); return `<div class="card compact apact"><b style="font-weight:500">קורס · ${esc(c.type)}${c.student?' · '+esc(c.student):''}</b><div class="muted tiny">${fmtDay(s.date)} · ${tr(s.start,s.end)}</div>
        <div class="chips" style="margin:8px 0 0">${[['keep','להשאיר'],['move','להעביר']].map(([k,n])=>`<button type="button" data-x="dtAp" data-v="${key}" data-act="${k}" class="${x.act===k?'on':''}" style="--cat:var(--white)">${n}</button>`).join('')}</div>
        ${x.act==='move'?`<div class="row" style="margin-top:10px"><input class="inp" type="date" data-x="dtApD" data-v="${key}" value="${x.date}"><input class="inp" type="time" data-x="dtApS" data-v="${key}" value="${x.start}"></div>`:''}</div>`; }).join('')}`:''}
    <div class="btns"><button class="btn ghost" data-x="dtBack">חזרה</button><button class="btn" data-x="dtNext">המשך</button></div>`;
  }
  if(w.step===3){
    if(!w.plan) w.plan = dtProposal(w, typ);
    body = `<div class="muted tiny" style="margin-bottom:8px">זה לוח הזמנים המוצע. אפשר לשנות שעות, להוריד פעילות או להוסיף.</div>
    <div id="dtPlan">${dtPlanHTML(w)}</div>
    <div class="row" style="margin-top:6px"><input class="inp" id="dtNewT" placeholder="פעילות נוספת"><input class="inp" type="time" id="dtNewS" value="10:00" style="flex:0 0 96px"><input class="inp" type="time" id="dtNewE" value="11:00" style="flex:0 0 96px"></div>
    <button class="btn ghost" data-x="dtAdd" style="margin-top:-6px">+ הוספה</button>
    <div class="btns"><button class="btn ghost" data-x="dtBack">חזרה</button><button class="btn" data-x="dtApply">אישור והחלה</button></div>`;
  }
  openSheet(`<h2 class="serif">שינוי סוג היום · ${DAYS[d.getDay()]} ${fmtDM(d)}</h2>${stepper}${body}`);
  const we=$('#dtWe'); if(we) we.onchange=()=>{ w.workEnd=we.value; };
  const to=$('#dtTo'); if(to) to.onchange=()=>{ w.to=to.value; };
  ['dtEvN','dtEvS','dtEvE'].forEach(id=>{ const el=$('#'+id); if(el) el.oninput=()=>{ w.ev={n:$('#dtEvN').value,s:$('#dtEvS').value,e:$('#dtEvE').value}; }; });
  const plan=$('#dtPlan'); if(plan) plan.oninput = plan.onchange = e=>{ const i=e.target.dataset.pi; if(i==null) return; const p=w.plan[+i];
    if(e.target.dataset.f==='on') p.on=e.target.checked; else p[e.target.dataset.f]=e.target.value; };
}
function dtProposal(w, typ){
  const L = dtDayTasks(w.dk).filter(t=>w.keep.has(t.id));
  const plan = L.map(t=>({src:t.id, title:isSlot(t)?'חלון לתור':t.title, cat:t.cat, start:t.start, end:t.end, on:true}));
  let add = typ.askEvent ? (w.ev.n?[{title:w.ev.n,cat:'personal',start:w.ev.s,end:w.ev.e}]:[]) : (typ.tasks||[]);
  if(typ.id==='short') add = add.filter(x=>t2m(x.start)>=t2m(w.workEnd));
  add.forEach(x=>{ if(!plan.some(p=>overlap(p,x))) plan.push({src:'', title:x.title, cat:x.cat, start:x.start, end:x.end, on:true}); });
  return plan.sort((a,b)=>t2m(a.start)-t2m(b.start));
}
function dtPlanHTML(w){
  return w.plan.map((p,i)=>`<div class="planrow" style="${catStyle(p.cat)}"><input type="checkbox" class="cbx" data-pi="${i}" data-f="on" ${p.on?'checked':''}>
    <input class="inp plt" data-pi="${i}" data-f="title" value="${esc(p.title)}"><input class="inp" type="time" data-pi="${i}" data-f="start" value="${p.start}"><input class="inp" type="time" data-pi="${i}" data-f="end" value="${p.end}"></div>`).join('') || '<div class="empty">היום ריק. אפשר להוסיף פעילות.</div>';
}
function dtApply(){
  const w = editing.dt, typ = S.dayTypes.find(x=>x.id===w.typeId); if(!typ) return;
  const bad = w.plan.find(p=>p.on && t2m(p.end)<t2m(p.start)); if(bad){ toast(`שעת הסיום לפני ההתחלה: ${bad.title}`); return; }
  pushUndo('שינוי סוג יום');
  const end = w.to && w.to>w.dk ? w.to : w.dk; let d = dOf(w.dk), n = 0;
  const noWork = DT_NOWORK.includes(typ.id) || (!typ.builtin && !w.plan.some(p=>p.on && ['work','course'].includes(p.cat)));
  while(dkey(d)<=end && n<62){
    const dk = dkey(d); restoreDay(dk, true);
    const k = wkOf(dk), W = getWeek(k), day = d.getDay();
    const dayL = W.filter(t=>t.day===day);
    let keepIds, plan;
    if(dk===w.dk){ keepIds = new Set(w.plan.filter(p=>p.on && p.src).map(p=>p.src));
      // משימה קיימת שהשעה או השם שלה שונו – נוספת כעותק, והמקור מוסר מהיום הזה
      w.plan.forEach(p=>{ if(p.src){ const t=dayL.find(x=>x.id===p.src); if(t && (t.start!==p.start||t.end!==p.end||(t.title!==p.title && !isSlot(t)))){ keepIds.delete(p.src); p.src=''; } } });
      plan = w.plan.filter(p=>p.on && !p.src); }
    else { keepIds = new Set(dayL.filter(t=>dtKeepDefault(typ,t,w.workEnd)).map(t=>t.id)); const tmp={dk, keep:keepIds, ev:w.ev, workEnd:w.workEnd}; plan = dtProposal(tmp,typ).filter(p=>!p.src); }
    const removed = dayL.filter(t=>!keepIds.has(t.id));
    S.weeks[k] = W.filter(t=>!(t.day===day && !keepIds.has(t.id)));
    const add = day===6 ? [] : plan.map(p=>Object.assign({id:uid(), title:p.title==='חלון לתור'?'לקוחה 1':p.title, cat:p.cat, start:p.start, end:p.end, note:'', day, done:false, star:false, fromType:typ.id}, p.title==='חלון לתור'?{tplId:'slot'}:{}));
    S.weeks[k].push(...add);
    S.overrides[dk] = {type:typ.id, removed, added:add.map(x=>x.id), workEnd: typ.id==='short'?w.workEnd:'', noWork};
    d = addDays(d,1); n++;
  }
  const notify = [];
  Object.entries(w.ap).forEach(([id,x])=>{
    if(x.act==='keep') return;
    if(id.startsWith('s:')){ const sid=id.slice(2); S.courses.forEach(c=>c.sessions.forEach(s=>{ if(s.id===sid && x.act==='move'){ const dur=t2m(s.end)-t2m(s.start); s.date=x.date; s.start=x.start; s.end=m2t(t2m(x.start)+dur); courseSync(c); if(c.phone) notify.push({name:c.student, phone:c.phone, txt:`המפגש בקורס עבר ל${fmtDay(s.date)} בשעה ${s.start}`}); } })); return; }
    const a = apById(id); if(!a) return;
    if(x.act==='cancel'){ a.status='cancelled'; a.cancelReason=typ.name; if(a.phone) notify.push({name:a.name, phone:a.phone, txt:`נאלצתי לבטל את התור של ${fmtDay(a.date)} בשעה ${a.start}. אשמח לקבוע לך מועד חדש`}); }
    if(x.act==='move'){ const dur=apMin(a); a.date=x.date; a.start=x.start; a.end=m2t(t2m(x.start)+dur); if(a.phone) notify.push({name:a.name, phone:a.phone, txt:`התור שלך עבר ל${fmtDay(a.date)} בשעה ${a.start}. מתאים לך?`}); }
  });
  save(); render();
  if(notify.length){
    openSheet(`<h2 class="serif">היום עודכן ✓</h2><div class="muted tiny" style="margin-bottom:10px">כדאי לעדכן את הלקוחות שהתור שלהן השתנה:</div>
      ${notify.map(p=>{ const msg=`היי ${firstName(p.name)} 🤍 ${p.txt}`; return `<div class="card compact"><b style="font-weight:500">${esc(p.name)}</b><div class="muted tiny" style="margin:4px 0 8px">${esc(msg)}</div><a class="btn ghost" href="https://wa.me/${waNum(p.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">שליחה בוואטסאפ</a></div>`; }).join('')}
      <button class="btn" data-a="close">סיום</button>`);
  } else { closeSheet(); toastUndo(n>1?`הוחל על ${n} ימים`:'סדר היום עודכן'); }
}

/* ---------- אירועים ---------- */
document.addEventListener('click', e=>{
  // הקשה על תור או מפגש בלוח השעות
  const ev = e.target.closest('.ev2[data-ev]');
  if(ev && !e.target.closest('[data-x]')){ if(Date.now()-D3.just<450) return; const id=ev.dataset.ev;
    if(id.startsWith('ap:')){ const a=apById(id.slice(3)); if(a) apSheet(a,false); return; }
    if(id.startsWith('cs:')){ const cid=id.split(':')[1]; if(typeof courseSheet3==='function') courseSheet3(cid); return; } }
  const el = e.target.closest('[data-x]'); if(!el) return;
  const x = el.dataset.x, v = el.dataset.v;
  switch(x){
    case 'undo': undoLast(); return;
    case 'apNew': closeSheet(); apNew(v||null); return;
    case 'apNewAt': closeSheet(); apNew(el.dataset.d, t2m(el.dataset.s)); return;
    case 'taskAt': closeSheet(); UI.calDate=el.dataset.d; (function(){ const st=+el.dataset.s; taskSheet(wkOf(el.dataset.d),{id:uid(),title:'',cat:'errands',day:dOf(el.dataset.d).getDay(),start:m2t(st),end:m2t(Math.min(st+30,23*60+45)),note:'',_dk:el.dataset.d},true); })(); return;
    case 'apOpen': { const a=apById(v); if(a) apSheet(a,false); return; }
    case 'apWhoClear': editing.ap.clientId=''; editing.ap.name=''; editing.ap.phone=''; editing.mode='search'; apWhoDraw(); return;
    case 'apWhoNew': editing.mode='new'; editing.ap.clientId=''; apWhoDraw(); setTimeout(()=>{ const n=$('#apNm'); n&&n.focus(); },30); return;
    case 'apWhoSearch': editing.mode='search'; apWhoDraw(); return;
    case 'apPick': { const c=clientById(v); if(!c) return; Object.assign(editing.ap,{clientId:c.id,name:c.n,phone:c.p||''}); editing.mode='picked'; apWhoDraw();
      const last = clientAppts(c.id).find(a=>a.status==='done'); if(last && editing.isNew && last.serviceId && svcById(last.serviceId)){ $('#apSv').value=last.serviceId; apSvc(last.serviceId); } return; }
    case 'apAddon': { const a=editing.ap; a.addons=a.addons||[]; const i=a.addons.findIndex(z=>z.id===v);
      if(i>=0) a.addons.splice(i,1); else { const p=svcById(v); a.addons.push({id:v, name:p.name, price:isRange(p)?'':+p.price}); }
      el.classList.toggle('on'); apAddonDraw(); apRecalc(); return; }
    case 'apSave': apSave(); return;
    case 'apSt': { const a=apById(editing.ap.id); if(!a) return;
      if(v==='done'){ apCheckout(a.id); return; }
      const go = ()=>{ pushUndo('שינוי סטטוס תור'); if(a.status==='done') apClearLedger(a.id); a.status=v; save(); closeSheet(); render(); toastUndo('הסטטוס עודכן: '+AST[v]); };
      if(a.status==='done' && apLedger(a.id).length) ask(`התשלומים שנרשמו לתור הזה יימחקו מהכספים. לשנות ל"${AST[v]}"?`,'כן, לשנות',go);
      else if(v==='cancelled' || v==='noshow') ask(v==='cancelled'?'לבטל את התור?':'לסמן שהלקוחה לא הגיעה?','אישור',go);
      else go();
      return; }
    case 'apCheckout': apCheckout(v); return;
    case 'apCollect': apCollectSheet(v); return;
    case 'plAdd': { const left = editing.co ? Math.max(0,(+$('#coP').value||0)-sum(editing.lines,l=>l.amount)) : ''; editing.lines.push({method:'ביט', amount:left||''}); if(editing.co && editing.mode==='full') editing.mode='part'; document.querySelectorAll('#coM button').forEach(b=>b.classList.toggle('on',b.dataset.v===editing.mode)); payRedraw(editing.co?coSumDraw:null); return; }
    case 'plDel': editing.lines.splice(+v,1); payRedraw(editing.co?coSumDraw:null); return;
    case 'coMode': { editing.mode=v; document.querySelectorAll('#coM button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); const p=$('#coP').value===''?'':+$('#coP').value;
      if(v==='full') editing.lines=[{method:(editing.lines[0]||{}).method||S.bizCfg.lastMethod||'מזומן', amount:p}];
      if(v==='part' && editing.lines.length===1 && editing.lines[0].amount===p) editing.lines[0].amount='';
      coRedraw(); return; }
    case 'coOk': coOk(); return;
    case 'colOk': { const a=apById(editing.col); const lines=editing.lines.filter(l=>+l.amount>0); if(!lines.length){ toast('הזיני סכום'); return; }
      if(sum(lines,l=>l.amount) > apOwed(a.id)+0.001){ toast('הסכום גבוה מהיתרה'); return; }
      pushUndo('קבלת יתרה'); const rest=apCollect(a, lines, $('#cpD').value); save(); closeSheet(); render(); toastUndo(rest>0?`נרשם · נשארה יתרה ${ils(rest)}`:'היתרה שולמה ✓'); return; }
    case 'apWa': { const a=apById(v); const msg=`היי ${firstName(a.name)} 🤍 מזכירה שיש לך תור ${a.date===todayKey()?'היום':a.date===dkey(addDays(today(),1))?'מחר':fmtDay(a.date)} בשעה ${a.start}. מחכה לך!`; window.open(`https://wa.me/${waNum(a.phone)}?text=${encodeURIComponent(msg)}`,'_blank'); return; }
    case 'apDel': { const a=apById(v); ask(`למחוק את התור של ${a.name}?${apLedger(v).length?' גם התשלומים שלו יימחקו מהכספים.':''}`,'מחיקה',()=>{ pushUndo('מחיקת תור'); apClearLedger(v); S.appts=S.appts.filter(z=>z.id!==v); save(); toastUndo('התור נמחק'); }); return; }
    case 'dragOk': dragApply(); return;
    case 'dragNo': closeSheet(); render(); return;
    case 'dtPick': editing.dt.typeId=v; editing.dt.keep=null; editing.dt.plan=null; dtDraw(); return;
    case 'dtNext': { const w=editing.dt; if(!w.typeId){ toast('בחרי סוג יום'); return; } const typ=S.dayTypes.find(t=>t.id===w.typeId);
      if(w.step===1 && typ.askEvent && !w.ev.n.trim()){ toast('כתבי את שם האירוע'); return; }
      if(w.step===1){ w.keep=null; } if(w.step===2){ w.plan=null; } w.step=Math.min(3,w.step+1); dtDraw(); return; }
    case 'dtBack': editing.dt.step=Math.max(1,editing.dt.step-1); dtDraw(); return;
    case 'dtKeep': { const s=editing.dt.keep; el.checked ? s.add(el.value) : s.delete(el.value); return; }
    case 'dtAll': { const w=editing.dt; w.keep = v==='1' ? new Set(dtDayTasks(w.dk).map(t=>t.id)) : new Set(); dtDraw(); return; }
    case 'dtAp': { const w=editing.dt; w.ap[v].act=el.dataset.act; dtDraw(); return; }
    case 'dtAdd': { const w=editing.dt, t=$('#dtNewT').value.trim(); if(!t){ toast('כתבי שם לפעילות'); return; } w.plan.push({src:'',title:t,cat:'personal',start:$('#dtNewS').value,end:$('#dtNewE').value,on:true}); w.plan.sort((a,b)=>t2m(a.start)-t2m(b.start)); dtDraw(); return; }
    case 'dtApply': dtApply(); return;
    default: return;
  }
});
document.addEventListener('change', e=>{
  const el=e.target; if(!editing || !editing.dt) return;
  if(el.dataset.x==='dtApD'){ editing.dt.ap[el.dataset.v].date=el.value; }
  if(el.dataset.x==='dtApS'){ editing.dt.ap[el.dataset.v].start=el.value; }
});
