/* ===== CRM ללידים · "השגרה שלי" =====
   מתחבר ל-Supabase של האתר. השגרה האישית נשארת במכשיר בלבד; רק לידים ותוכן האתר מגיעים מהשרת. */
'use strict';
const CRM_KEY = 'hashigra-crm-v1';
const LSTAT = [['new','חדשה'],['contacted','נוצר קשר'],['talking','בשיחה'],['deposit','שילמה מקדמה'],['registered','נרשמה'],['lost','לא רלוונטי']];
const LTYPE = {info:'מתעניינת',question:'שאלה',waitlist:'רשימת המתנה'};
const IST = [['published','מפורסם'],['soon','בקרוב'],['hidden','מוסתר']];
const C = { cfg:{url:'',key:'',email:'',session:null,vapidPub:'',vapidPriv:'',pushOn:false,lastSeen:''},
  leads:[], events:{}, templates:[], items:[], promos:[], faqs:[], settings:[], loadedAt:0, loading:false, err:'' };
const CUI = { seg:'leads', filter:'open', q:'' };

function crmLoad(){ try{ Object.assign(C.cfg, JSON.parse(localStorage.getItem(CRM_KEY)||'{}')); }catch(e){} }
function crmSave(){ try{ localStorage.setItem(CRM_KEY, JSON.stringify(C.cfg)); }catch(e){} }
const crmReady = () => !!(C.cfg.url && C.cfg.key);
const crmIn = () => !!(C.cfg.session && C.cfg.session.access_token);
const base = () => C.cfg.url.replace(/\/$/,'');

/* ---------- שרת ---------- */
async function authReq(grant, body){
  const r = await fetch(`${base()}/auth/v1/token?grant_type=${grant}`,{method:'POST',headers:{apikey:C.cfg.key,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error_description||j.msg||j.error||'ההתחברות נכשלה');
  C.cfg.session = {access_token:j.access_token, refresh_token:j.refresh_token, exp:Date.now()+(j.expires_in||3600)*1000-60000};
  crmSave();
}
async function token(){
  if(!crmIn()) throw new Error('auth');
  if(Date.now() > C.cfg.session.exp){
    try{ await authReq('refresh_token',{refresh_token:C.cfg.session.refresh_token}); }
    catch(e){ C.cfg.session=null; crmSave(); throw new Error('auth'); }
  }
  return C.cfg.session.access_token;
}
async function db(path, opts={}){
  const t = await token();
  const r = await fetch(`${base()}/rest/v1/${path}`,{...opts,headers:{apikey:C.cfg.key,Authorization:'Bearer '+t,'Content-Type':'application/json',Prefer:'return=representation',...(opts.headers||{})}});
  if(r.status===401){ C.cfg.session=null; crmSave(); throw new Error('auth'); }
  const txt = await r.text(); let j=null; try{ j = txt?JSON.parse(txt):null; }catch(e){}
  if(!r.ok) throw new Error((j&&j.message)||('שגיאה '+r.status));
  return j;
}
const enc = encodeURIComponent;
async function crmRefresh(force){
  if(!crmReady()||!crmIn()||C.loading) return;
  if(!force && Date.now()-C.loadedAt < 30000) return;
  C.loading=true;
  try{
    const [leads, templates, items, promos, faqs, settings] = await Promise.all([
      db('leads?select=*&order=created_at.desc&limit=500'), db('templates?select=*&order=sort'),
      db('items?select=*&order=sort'), db('promos?select=*&order=sort'), db('faqs?select=*&order=sort'), db('settings?select=*&order=key')]);
    Object.assign(C,{leads,templates,items,promos,faqs,settings,loadedAt:Date.now(),err:''});
    try{ localStorage.setItem('hashigra-crm-new', String(leads.filter(l=>l.status==='new').length)); }catch(e){}
    if(navigator.setAppBadge){ const n=leads.filter(l=>l.status==='new').length; n?navigator.setAppBadge(n).catch(()=>{}):navigator.clearAppBadge().catch(()=>{}); }
  }catch(e){ C.err = e.message==='auth' ? '' : e.message; }
  C.loading=false;
  if(UI.tab==='biz' && UI.bizSeg==='leads' && !document.getElementById('ov')) render();
  else if(UI.tab==='today') render();
}
async function loadEvents(id){ C.events[id] = await db(`lead_events?select=*&lead_id=eq.${enc(id)}&order=created_at.desc`); }

/* ---------- עזרים ---------- */
const sLabel = s => (LSTAT.find(x=>x[0]===s)||LSTAT[0])[1];
const waPhone = p => { let n=String(p||'').replace(/\D/g,''); if(n.startsWith('0')) n='972'+n.slice(1); return n; };
const ago = iso => { const m=Math.round((Date.now()-new Date(iso))/60000); if(m<60) return m<=1?'עכשיו':`לפני ${m} דק׳`; const h=Math.round(m/60); if(h<24) return `לפני ${h} שע׳`; const d=Math.round(h/24); return d===1?'אתמול':`לפני ${d} ימים`; };
const fmtD = iso => { const d=new Date(iso); return `${d.getDate()}.${d.getMonth()+1}.${String(d.getFullYear()).slice(2)}`; };
const fillT = (t,l) => t.replace(/\{שם\}/g,(l.name||'').split(' ')[0]).replace(/\{עניין\}/g,l.interest_title||'מה שביקשת');
const openLeadsCount = () => { try{ return +localStorage.getItem('hashigra-crm-new')||0; }catch(e){ return 0; } };

/* ---------- מסך ראשי ---------- */
function rLeads(embedded){
  const hd = (t,sub) => embedded ? (sub?`<div class="muted tiny" style="margin:-6px 2px 10px">${sub}</div>`:'') : header(t,sub);
  if(!crmReady()||!crmIn()) return hd('לידים','ניהול פניות מהאתר. מתחבר לאתר אחרי ההקמה שלו.') + crmConnectView();
  crmRefresh();
  const segs=[['leads','לידים'],['templates','תבניות'],['stats','נתונים'],['site','תוכן האתר'],['cset','הגדרות']];
  const body = {leads:vLeads,templates:vTemplates,stats:vStats,site:vSite,cset:vCset}[CUI.seg]();
  return hd('לידים', C.loading?'מתעדכן…':(C.loadedAt?'עודכן '+ago(new Date(C.loadedAt).toISOString()):'')) +
    `<div class="seg">${segs.map(([k,n])=>`<button class="${CUI.seg===k?'on':''}" data-c="seg" data-v="${k}">${n}</button>`).join('')}</div>` +
    (C.err?`<div class="banner">לא הצלחתי לעדכן: ${esc(C.err)}</div>`:'') + body;
}
function crmConnectView(){
  if(!crmReady()) return `<div class="card"><h3>חיבור למסד הנתונים של האתר</h3>
    <div class="muted tiny" style="margin-bottom:10px">את שני הערכים מעתיקים מ-Supabase ← Project Settings ← API.</div>
    <label class="f">Project URL</label><input class="inp" id="cUrl" placeholder="https://xxxx.supabase.co" value="${esc(C.cfg.url)}" autocapitalize="off">
    <label class="f">anon public key</label><input class="inp" id="cKey" placeholder="eyJ…" value="${esc(C.cfg.key)}" autocapitalize="off">
    <button class="btn" data-c="saveConn">שמירה</button></div>`;
  return `<div class="card"><h3>כניסה לניהול הלידים</h3>
    <label class="f">אימייל</label><input class="inp" id="cEmail" type="email" autocomplete="username" value="${esc(C.cfg.email)}" autocapitalize="off">
    <label class="f">סיסמה</label><input class="inp" id="cPass" type="password" autocomplete="current-password">
    <button class="btn" data-c="login">כניסה</button>
    <button class="btn ghost" data-c="resetConn">שינוי פרטי חיבור</button></div>`;
}

function vLeads(){
  const filters=[['open','פתוחות'],['new','חדשות'],['followup','למעקב'],['won','נרשמו'],['all','הכול']];
  const today = dkey(new Date());
  let L = C.leads;
  if(CUI.filter==='open') L=L.filter(l=>!['registered','lost'].includes(l.status));
  if(CUI.filter==='new') L=L.filter(l=>l.status==='new');
  if(CUI.filter==='followup') L=L.filter(l=>l.followup_on && l.followup_on<=today && !['registered','lost'].includes(l.status));
  if(CUI.filter==='won') L=L.filter(l=>['deposit','registered'].includes(l.status));
  if(CUI.q){ const q=CUI.q.trim(); L=L.filter(l=>[l.name,l.phone,l.instagram,l.interest_title,l.message].join(' ').includes(q)); }
  return `<div class="seg" style="margin-top:-6px">${filters.map(([k,n])=>`<button class="${CUI.filter===k?'on':''}" data-c="filter" data-v="${k}">${n}</button>`).join('')}</div>
  <input class="inp" id="cQ" placeholder="חיפוש לפי שם, טלפון או קורס" value="${esc(CUI.q)}">
  ${L.length? L.map(l=>`<div class="card" style="padding:13px 15px;margin-bottom:9px;${l.status==='new'?'border-color:var(--base-d)':''}" data-c="open" data-id="${l.id}">
     <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b style="font-weight:500">${esc(l.name)}</b><span class="pill" style="${l.status==='new'?'background:var(--ink);color:#fff':''}">${sLabel(l.status)}</span></div>
     <div class="muted tiny" style="margin-top:3px">${esc(LTYPE[l.type]||'')}${l.interest_title?' · '+esc(l.interest_title):''} · ${ago(l.created_at)}${l.source?' · '+esc(l.source):''}</div>
     ${l.followup_on?`<div class="tiny" style="margin-top:3px">מעקב: ${l.followup_on.split('-').reverse().join('.')}</div>`:''}</div>`).join('')
   : `<div class="empty">${C.loadedAt?'אין פניות כאן כרגע':'טוענת…'}</div>`}`;
}

function leadSheet(id){
  const l = C.leads.find(x=>x.id===id); if(!l) return;
  const ev = C.events[id];
  openSheet(`<h2 class="serif" style="margin-bottom:4px">${esc(l.name)}</h2>
  <div class="muted tiny">${esc(LTYPE[l.type]||'')} · ${fmtD(l.created_at)} · מקור: ${esc(l.source||'אתר')}</div>
  <div class="card" style="margin-top:14px">
    <div class="li"><div class="tx">טלפון</div><a class="pill" href="tel:${esc(l.phone)}">${esc(l.phone)}</a></div>
    ${l.instagram?`<div class="li"><div class="tx">אינסטגרם</div><a class="pill" href="https://instagram.com/${esc(l.instagram)}" target="_blank" rel="noopener">@${esc(l.instagram)}</a></div>`:''}
    <div class="li"><div class="tx">מתעניינת ב</div><span class="tiny">${esc(l.interest_title||'כללי')}</span></div>
    ${l.message?`<div style="padding:10px 2px;font-size:14.5px;white-space:pre-wrap">${esc(l.message)}</div>`:''}
  </div>
  <label class="f">סטטוס</label>
  <div class="chips">${LSTAT.map(([k,n])=>`<button data-c="status" data-id="${l.id}" data-v="${k}" class="${l.status===k?'on':''}" style="--cat:var(--white)">${n}</button>`).join('')}</div>
  <label class="f">מענה בוואטסאפ</label>
  <div class="chips">${C.templates.map(t=>`<button data-c="wa" data-id="${l.id}" data-t="${t.id}" style="--cat:#E3ECE0">${esc(t.title)}</button>`).join('')}<button data-c="wa" data-id="${l.id}" data-t="" style="--cat:var(--white)">הודעה ריקה</button></div>
  <label class="f">תזכורת מעקב (נכנסת גם ליומן)</label>
  <div class="row"><input class="inp" type="date" id="cFu" value="${l.followup_on||''}"><button class="btn" style="margin:0;height:48px" data-c="followup" data-id="${l.id}">קביעה</button></div>
  <label class="f">הערה חדשה</label>
  <div class="addrow" style="margin-top:0"><input class="inp" id="cNote" placeholder="מה סיכמנו?"><button data-c="note" data-id="${l.id}">+</button></div>
  <div class="sec-t">היסטוריה</div>
  <div class="card" style="padding:6px 14px">${ev? (ev.length? ev.map(e=>`<div class="li"><div class="tx">${esc(e.body)}<div class="muted tiny">${fmtD(e.created_at)} · ${new Date(e.created_at).toTimeString().slice(0,5)}</div></div></div>`).join('') : '<div class="empty">עוד אין היסטוריה</div>') : '<div class="empty">טוענת…</div>'}
    <div class="li"><div class="tx muted tiny">הפנייה התקבלה · ${fmtD(l.created_at)}</div></div></div>
  <button class="btn danger" data-c="delLead" data-id="${l.id}">מחיקת הפנייה (לבקשת הלקוחה)</button>`);
  if(!ev) loadEvents(id).then(()=>{ if(document.getElementById('ov')) leadSheet(id); }).catch(()=>{});
}
async function addEvent(id, kind, body){
  const [e] = await db('lead_events',{method:'POST',body:JSON.stringify({lead_id:id,kind,body})});
  (C.events[id]=C.events[id]||[]).unshift(e);
}
async function patchLead(id, data){
  const [l] = await db(`leads?id=eq.${enc(id)}`,{method:'PATCH',body:JSON.stringify({...data,updated_at:new Date().toISOString()})});
  const i = C.leads.findIndex(x=>x.id===id); if(i>=0) C.leads[i]=l;
}

/* ---------- תבניות ---------- */
function vTemplates(){
  return `<div class="banner">אפשר להשתמש ב-{שם} וב-{עניין}, והם יוחלפו אוטומטית בשם המתעניינת ובקורס או בטיפול שבחרה.</div>` +
  C.templates.map(t=>`<div class="card" data-c="tEdit" data-id="${t.id}"><h3>${esc(t.title)}</h3><div class="muted tiny" style="white-space:pre-wrap">${esc(t.body)}</div></div>`).join('') +
  `<button class="btn" data-c="tEdit" data-id="">+ תבנית חדשה</button>`;
}
function tSheet(id){
  const t = C.templates.find(x=>x.id===id) || {id:'',title:'',body:''};
  openSheet(`<h2 class="serif">${t.id?'עריכת תבנית':'תבנית חדשה'}</h2>
  <label class="f">שם התבנית</label><input class="inp" id="tTi" value="${esc(t.title)}">
  <label class="f">נוסח ההודעה</label><textarea class="inp" id="tBo" style="min-height:140px">${esc(t.body)}</textarea>
  <button class="btn" data-c="tSave" data-id="${t.id}">שמירה</button>${t.id?`<button class="btn danger" data-c="tDel" data-id="${t.id}">מחיקה</button>`:''}`);
}

/* ---------- נתונים ---------- */
function vStats(){
  const L = C.leads, d30 = Date.now()-30*864e5;
  const last = L.filter(l=>new Date(l.created_at)>d30);
  const won = L.filter(l=>['deposit','registered'].includes(l.status)).length;
  const conv = L.length? Math.round(won*100/L.length):0;
  const group = (arr,f) => { const m={}; arr.forEach(x=>{ const k=f(x)||'—'; m[k]=(m[k]||0)+1; }); return Object.entries(m).sort((a,b)=>b[1]-a[1]); };
  const bars = (rows,tot) => rows.slice(0,8).map(([k,n])=>`<div style="margin:9px 0"><div style="display:flex;justify-content:space-between;font-size:14px"><span>${esc(k)}</span><span class="muted">${n}</span></div><div class="bar"><i style="width:${tot?n*100/tot:0}%"></i></div></div>`).join('') || '<div class="empty">אין עדיין נתונים</div>';
  return `<div class="card"><div class="stat"><div><b>${last.length}</b><span>פניות ב-30 יום</span></div><div><b>${L.filter(l=>l.status==='new').length}</b><span>ממתינות למענה</span></div><div><b>${conv}%</b><span>המרה</span></div></div>
   <div class="muted tiny" style="margin-top:8px">המרה = פניות ששילמו מקדמה או נרשמו, מתוך כל הפניות (${won} מתוך ${L.length}).</div></div>
  <div class="card"><h3>מה הכי מבוקש</h3>${bars(group(L,l=>l.interest_title||'כללי'),L.length)}</div>
  <div class="card"><h3>מאיפה הגיעו</h3>${bars(group(L,l=>l.source),L.length)}</div>
  <div class="card"><h3>לפי שלב</h3>${bars(LSTAT.map(([k,n])=>[n,L.filter(l=>l.status===k).length]).filter(x=>x[1]),L.length)}</div>
  <div class="card"><h3>רשימות המתנה</h3>${bars(group(L.filter(l=>l.type==='waitlist'),l=>l.interest_title),L.filter(l=>l.type==='waitlist').length)}</div>`;
}

/* ---------- תוכן האתר ---------- */
function vSite(){
  const sec = (t,arr) => `<div class="sec-t">${t}</div>` + arr;
  return `<div class="banner">כל שינוי כאן מתעדכן באתר מיד, בלי לגעת בקוד.</div>` +
  sec('מבצעים', C.promos.map(p=>`<div class="card" style="padding:12px 15px;margin-bottom:8px" data-c="pEdit" data-id="${p.id}"><b style="font-weight:500">${esc(p.title)}</b> <span class="pill">${p.active?'פעיל':'כבוי'}</span></div>`).join('') + `<button class="btn ghost" data-c="pEdit" data-id="">+ מבצע חדש</button>`) +
  sec('טיפולים וקורסים', C.items.map(i=>`<div class="card" style="padding:12px 15px;margin-bottom:8px" data-c="iEdit" data-id="${i.id}"><div style="display:flex;justify-content:space-between;gap:8px"><span>${esc(i.title)}</span><span class="muted">${esc(i.price_text||'')}</span></div><div class="muted tiny">${i.kind==='course'?'קורס':'טיפול · '+esc(i.section)} · ${(IST.find(x=>x[0]===i.status)||IST[0])[1]}</div></div>`).join('') + `<button class="btn ghost" data-c="iEdit" data-id="">+ טיפול או קורס חדש</button>`) +
  sec('שאלות נפוצות', C.faqs.map(f=>`<div class="card" style="padding:12px 15px;margin-bottom:8px" data-c="fEdit" data-id="${f.id}">${esc(f.q)}<div class="muted tiny">${f.item_slug?'בדף: '+esc((C.items.find(i=>i.slug===f.item_slug)||{}).title||f.item_slug):'כללי'}${f.published?'':' · מוסתר'}</div></div>`).join('') + `<button class="btn ghost" data-c="fEdit" data-id="">+ שאלה חדשה</button>`) +
  sec('פרטים כלליים', `<div class="card">${C.settings.map(s=>`<label class="f">${esc(s.label||s.key)}</label><input class="inp" data-c="setting" data-k="${esc(s.key)}" value="${esc(s.value)}">`).join('')}<div class="muted tiny">נשמר אוטומטית ביציאה מהשדה.</div></div>`);
}
function iSheet(id){
  const i = C.items.find(x=>x.id===id) || {id:'',slug:'',kind:'treatment',section:'ידיים',audience:[],title:'',subtitle:'',price_text:'',duration_text:'',description:'',bullets:[],image:'',page_url:'',auto_reply:'',search_terms:'',status:'published',sort:(C.items.length+1)*10};
  openSheet(`<h2 class="serif">${i.id?'עריכה':'פריט חדש'}</h2>
  <label class="f">שם</label><input class="inp" id="iTi" value="${esc(i.title)}">
  <div class="row"><div><label class="f">סוג</label><select class="inp" id="iKi"><option value="treatment" ${i.kind==='treatment'?'selected':''}>טיפול</option><option value="course" ${i.kind==='course'?'selected':''}>קורס</option></select></div>
  <div><label class="f">סטטוס</label><select class="inp" id="iSt">${IST.map(([k,n])=>`<option value="${k}" ${i.status===k?'selected':''}>${n}</option>`).join('')}</select></div></div>
  <div class="row"><div><label class="f">קטגוריה (ידיים / רגליים / תוספות / קורסים)</label><input class="inp" id="iSe" value="${esc(i.section)}"></div>
  <div><label class="f">קהל (לקורסים)</label><select class="inp" id="iAu"><option value="" ${!(i.audience||[]).length?'selected':''}>—</option><option value="מתחילות" ${String(i.audience)==='מתחילות'?'selected':''}>למתחילות</option><option value="מקצועיות" ${String(i.audience)==='מקצועיות'?'selected':''}>למקצועיות</option><option value="מתחילות,מקצועיות" ${String(i.audience)==='מתחילות,מקצועיות'?'selected':''}>לשתיהן</option></select></div></div>
  <label class="f">שורת משנה</label><input class="inp" id="iSu" value="${esc(i.subtitle)}">
  <div class="row"><div><label class="f">מחיר</label><input class="inp" id="iPr" value="${esc(i.price_text)}" placeholder="160 ₪"></div><div><label class="f">משך</label><input class="inp" id="iDu" value="${esc(i.duration_text)}"></div></div>
  <label class="f">תיאור</label><textarea class="inp" id="iDe">${esc(i.description)}</textarea>
  <label class="f">מה כלול (שורה לכל סעיף)</label><textarea class="inp" id="iBu">${esc((i.bullets||[]).join('\n'))}</textarea>
  <label class="f">תשובה אוטומטית אחרי השארת פרטים</label><textarea class="inp" id="iAr">${esc(i.auto_reply)}</textarea>
  <div class="row"><div><label class="f">תמונה (שם קובץ באתר)</label><input class="inp" id="iIm" value="${esc(i.image)}" autocapitalize="off"></div><div><label class="f">דף מכירה (שם קובץ)</label><input class="inp" id="iPu" value="${esc(i.page_url)}" autocapitalize="off"></div></div>
  <label class="f">מילות חיפוש נוספות</label><input class="inp" id="iSr" value="${esc(i.search_terms)}">
  <label class="f">סדר תצוגה</label><input class="inp" id="iSo" type="number" value="${i.sort||0}">
  <button class="btn" data-c="iSave" data-id="${i.id}">שמירה</button>${i.id?`<button class="btn danger" data-c="iDel" data-id="${i.id}">מחיקה</button>`:''}`);
}
function pSheet(id){
  const p = C.promos.find(x=>x.id===id) || {id:'',title:'',body:'',item_slug:'',active:true,ends_on:null,sort:10};
  openSheet(`<h2 class="serif">${p.id?'עריכת מבצע':'מבצע חדש'}</h2>
  <label class="f">כותרת</label><input class="inp" id="pTi" value="${esc(p.title)}">
  <label class="f">פירוט</label><input class="inp" id="pBo" value="${esc(p.body)}">
  <label class="f">קישור לפריט</label><select class="inp" id="pIt"><option value="">—</option>${C.items.map(i=>`<option value="${esc(i.slug)}" ${p.item_slug===i.slug?'selected':''}>${esc(i.title)}</option>`).join('')}</select>
  <label class="f">בתוקף עד (לא חובה)</label><input class="inp" type="date" id="pEn" value="${p.ends_on||''}">
  <div class="switch">מבצע פעיל באתר<button class="tg ${p.active?'on':''}" id="pAc" data-a="tg"></button></div>
  <button class="btn" data-c="pSave" data-id="${p.id}">שמירה</button>${p.id?`<button class="btn danger" data-c="pDel" data-id="${p.id}">מחיקה</button>`:''}`);
}
function fSheet(id){
  const f = C.faqs.find(x=>x.id===id) || {id:'',q:'',a:'',item_slug:'',published:true,sort:(C.faqs.length+1)*10};
  openSheet(`<h2 class="serif">${f.id?'עריכת שאלה':'שאלה חדשה'}</h2>
  <label class="f">שאלה</label><input class="inp" id="fQ" value="${esc(f.q)}">
  <label class="f">תשובה</label><textarea class="inp" id="fA" style="min-height:110px">${esc(f.a)}</textarea>
  <label class="f">להציג</label><select class="inp" id="fIt"><option value="">בשאלות הכלליות</option>${C.items.map(i=>`<option value="${esc(i.slug)}" ${f.item_slug===i.slug?'selected':''}>בדף: ${esc(i.title)}</option>`).join('')}</select>
  <div class="switch">מפורסמת באתר<button class="tg ${f.published?'on':''}" id="fPb" data-a="tg"></button></div>
  <button class="btn" data-c="fSave" data-id="${f.id}">שמירה</button>${f.id?`<button class="btn danger" data-c="fDel" data-id="${f.id}">מחיקה</button>`:''}`);
}
const slugify = t => (t||'').trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,40) + '-' + Math.random().toString(36).slice(2,6);

/* ---------- הגדרות: התראות וגיבוי ---------- */
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function vCset(){
  const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  return `<div class="card"><h3>התראות על פניות חדשות</h3>
   ${!pushSupported||!isStandalone()?`<div class="muted tiny">התראות עובדות רק כשהאפליקציה פתוחה ממסך הבית של האייפון (iOS 16.4 ומעלה).</div>`:
   `<div class="muted tiny" style="margin-bottom:8px">${C.cfg.pushOn?'ההתראות פעילות במכשיר הזה ✓':'עוד לא הופעלו במכשיר הזה.'}</div>
    ${C.cfg.vapidPub?'':`<button class="btn ghost" data-c="genKeys">שלב 1: יצירת מפתחות התראה</button>`}
    ${C.cfg.vapidPub?`<div class="muted tiny">שלב 2: את שני המפתחות מדביקים ב-Supabase ← Edge Functions ← Secrets (פעם אחת בלבד):</div>
    <div class="li"><div class="tx tiny">VAPID_PUBLIC_KEY</div><button class="pill" data-c="copy" data-v="pub">העתקה</button></div>
    <div class="li"><div class="tx tiny">VAPID_PRIVATE_KEY</div><button class="pill" data-c="copy" data-v="priv">העתקה</button></div>
    <button class="btn" data-c="pushOn">שלב 3: הפעלת התראות במכשיר הזה</button>`:''}`}
  </div>
  <div class="card"><h3>גיבוי הלידים</h3><div class="muted tiny" style="margin-bottom:6px">בתוכנית החינמית אין גיבוי יומי. כדאי לייצא פעם בחודש.</div><button class="btn ghost" data-c="csv">ייצוא לקובץ CSV</button></div>
  <div class="card"><h3>חשבון</h3><div class="muted tiny">${esc(C.cfg.email)}</div><button class="btn danger" data-c="logout">יציאה</button></div>`;
}
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ub64 = s => { s=s.replace(/-/g,'+').replace(/_/g,'/'); s+= '='.repeat((4-s.length%4)%4); return Uint8Array.from(atob(s),c=>c.charCodeAt(0)); };
async function genKeys(){
  const kp = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  C.cfg.vapidPub = b64u(await crypto.subtle.exportKey('raw',kp.publicKey));
  C.cfg.vapidPriv = (await crypto.subtle.exportKey('jwk',kp.privateKey)).d;
  crmSave();
}
async function pushOn(){
  const perm = await Notification.requestPermission();
  if(perm!=='granted'){ toast('ההתראות לא אושרו. אפשר לאשר בהגדרות האייפון'); return; }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if(!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:ub64(C.cfg.vapidPub)});
  const j = sub.toJSON();
  await db('push_subscriptions',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({endpoint:j.endpoint,sub:j})});
  C.cfg.pushOn = true; crmSave(); toast('ההתראות הופעלו 🤍');
}
function csv(){
  const cols=['created_at','name','phone','instagram','type','interest_title','status','source','followup_on','message'];
  const q = v => '"'+String(v??'').replace(/"/g,'""')+'"';
  const txt = '\uFEFF'+cols.join(',')+'\n'+C.leads.map(l=>cols.map(c=>q(l[c])).join(',')).join('\n');
  const f = new File([txt],`leads-${dkey(new Date())}.csv`,{type:'text/csv'});
  if(navigator.canShare && navigator.canShare({files:[f]})) navigator.share({files:[f]}).catch(()=>{});
  else { const a=document.createElement('a'); a.href=URL.createObjectURL(f); a.download=f.name; a.click(); }
}

/* ---------- מעקב ← יומן אישי ---------- */
function addFollowupTask(l, dateStr){
  const d = parseKey(dateStr), k = wkey(d), day = d.getDay();
  const W = getWeek(k);
  const title = `מעקב ליד: ${l.name}${l.interest_title?' · '+l.interest_title:''}`;
  if(W.some(t=>t.leadId===l.id && t.day===day)) return;
  const slot = day===6 ? ['20:00','20:15'] : ['14:30','14:45'];
  W.push({id:uid(),title,cat:'business',day,start:slot[0],end:slot[1],note:'טלפון: '+l.phone,done:false,star:false,leadId:l.id});
  save();
}

/* ---------- אירועים ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-c]'); if(!el) return;
  const a = el.dataset.c, id = el.dataset.id, v = el.dataset.v;
  try{
    switch(a){
      case 'seg': CUI.seg=v; break;
      case 'filter': CUI.filter=v; break;
      case 'saveConn': { const u=document.getElementById('cUrl').value.trim(), k=document.getElementById('cKey').value.trim();
        if(!/^https:\/\/.+/.test(u)||k.length<20){ toast('בדקי את שני הערכים'); return; } C.cfg.url=u; C.cfg.key=k; crmSave(); break; }
      case 'resetConn': C.cfg.url=''; C.cfg.key=''; C.cfg.session=null; crmSave(); break;
      case 'login': { const em=document.getElementById('cEmail').value.trim(), pw=document.getElementById('cPass').value;
        if(!em||!pw){ toast('הזיני אימייל וסיסמה'); return; }
        el.disabled=true; await authReq('password',{email:em,password:pw}); C.cfg.email=em; crmSave(); toast('מחוברת 🤍'); await crmRefresh(true); break; }
      case 'logout': C.cfg.session=null; crmSave(); C.leads=[]; C.loadedAt=0; break;
      case 'open': leadSheet(id); return;
      case 'status': { await patchLead(id,{status:v}); await addEvent(id,'status','סטטוס: '+sLabel(v)); leadSheet(id); render(); return; }
      case 'wa': { const l=C.leads.find(x=>x.id===id), t=C.templates.find(x=>x.id===el.dataset.t);
        const msg = t? fillT(t.body,l) : '';
        window.open(`https://wa.me/${waPhone(l.phone)}${msg?'?text='+enc(msg):''}`,'_blank');
        await addEvent(id,'whatsapp','וואטסאפ: '+(t?t.title:'הודעה'));
        if(l.status==='new'){ await patchLead(id,{status:'contacted'}); }
        leadSheet(id); render(); return; }
      case 'followup': { const d=document.getElementById('cFu').value; if(!d){ toast('בחרי תאריך'); return; }
        await patchLead(id,{followup_on:d}); const l=C.leads.find(x=>x.id===id); addFollowupTask(l,d);
        await addEvent(id,'followup','מעקב נקבע ל-'+d.split('-').reverse().join('.')); toast('נוסף ליומן שלך'); leadSheet(id); return; }
      case 'note': { const n=document.getElementById('cNote').value.trim(); if(!n) return; await addEvent(id,'note',n); leadSheet(id); return; }
      case 'delLead': ask('למחוק את הפנייה וכל ההיסטוריה שלה? אי אפשר לשחזר.','מחיקה',async()=>{ await db(`leads?id=eq.${enc(id)}`,{method:'DELETE'}); C.leads=C.leads.filter(x=>x.id!==id); toast('נמחק'); render(); }); return;
      case 'tEdit': tSheet(id); return;
      case 'tSave': { const body={title:document.getElementById('tTi').value.trim()||'תבנית',body:document.getElementById('tBo').value.trim()};
        if(id) await db(`templates?id=eq.${enc(id)}`,{method:'PATCH',body:JSON.stringify(body)}); else await db('templates',{method:'POST',body:JSON.stringify({...body,sort:(C.templates.length+1)*10})});
        closeSheet(); await crmRefresh(true); return; }
      case 'tDel': await db(`templates?id=eq.${enc(id)}`,{method:'DELETE'}); closeSheet(); await crmRefresh(true); return;
      case 'iEdit': iSheet(id); return;
      case 'iSave': { const g=x=>document.getElementById(x).value; const au=g('iAu');
        const body={title:g('iTi').trim(),kind:g('iKi'),status:g('iSt'),section:g('iSe').trim(),audience:au?au.split(','):[],subtitle:g('iSu').trim(),price_text:g('iPr').trim(),duration_text:g('iDu').trim(),description:g('iDe').trim(),bullets:g('iBu').split('\n').map(s=>s.trim()).filter(Boolean),auto_reply:g('iAr').trim(),image:g('iIm').trim(),page_url:g('iPu').trim(),search_terms:g('iSr').trim(),sort:+g('iSo')||0,updated_at:new Date().toISOString()};
        if(!body.title){ toast('חסר שם'); return; }
        if(id) await db(`items?id=eq.${enc(id)}`,{method:'PATCH',body:JSON.stringify(body)}); else await db('items',{method:'POST',body:JSON.stringify({...body,slug:slugify(body.title)})});
        closeSheet(); toast('נשמר ומתעדכן באתר'); await crmRefresh(true); return; }
      case 'iDel': ask('למחוק את הפריט מהאתר? (אפשר גם רק להסתיר אותו)','מחיקה',async()=>{ await db(`items?id=eq.${enc(id)}`,{method:'DELETE'}); await crmRefresh(true); }); return;
      case 'pEdit': pSheet(id); return;
      case 'pSave': { const g=x=>document.getElementById(x).value; const body={title:g('pTi').trim()||'מבצע',body:g('pBo').trim(),item_slug:g('pIt'),ends_on:g('pEn')||null,active:document.getElementById('pAc').classList.contains('on')};
        if(id) await db(`promos?id=eq.${enc(id)}`,{method:'PATCH',body:JSON.stringify(body)}); else await db('promos',{method:'POST',body:JSON.stringify(body)});
        closeSheet(); toast('נשמר'); await crmRefresh(true); return; }
      case 'pDel': await db(`promos?id=eq.${enc(id)}`,{method:'DELETE'}); closeSheet(); await crmRefresh(true); return;
      case 'fEdit': fSheet(id); return;
      case 'fSave': { const g=x=>document.getElementById(x).value; const body={q:g('fQ').trim(),a:g('fA').trim(),item_slug:g('fIt'),published:document.getElementById('fPb').classList.contains('on')};
        if(!body.q||!body.a){ toast('חסרה שאלה או תשובה'); return; }
        if(id) await db(`faqs?id=eq.${enc(id)}`,{method:'PATCH',body:JSON.stringify(body)}); else await db('faqs',{method:'POST',body:JSON.stringify({...body,sort:(C.faqs.length+1)*10})});
        closeSheet(); toast('נשמר'); await crmRefresh(true); return; }
      case 'fDel': await db(`faqs?id=eq.${enc(id)}`,{method:'DELETE'}); closeSheet(); await crmRefresh(true); return;
      case 'genKeys': await genKeys(); break;
      case 'copy': { const t = v==='pub'?C.cfg.vapidPub:C.cfg.vapidPriv; try{ await navigator.clipboard.writeText(t); toast('הועתק'); }catch(_){ prompt('העתיקי:',t); } return; }
      case 'pushOn': await pushOn(); break;
      case 'csv': csv(); return;
      default: return;
    }
  }catch(err){
    if(err.message==='auth'){ toast('צריך להתחבר מחדש'); render(); return; }
    toast('שגיאה: '+err.message); el.disabled=false; return;
  }
  render();
});
document.addEventListener('change', async e => {
  const el = e.target;
  if(el.dataset && el.dataset.c==='setting'){ try{ await db(`settings?key=eq.${enc(el.dataset.k)}`,{method:'PATCH',body:JSON.stringify({value:el.value})}); toast('נשמר'); }catch(err){ toast('שגיאה: '+err.message); } }
});
document.addEventListener('input', e => { if(e.target.id==='cQ'){ CUI.q=e.target.value; const p=e.target.selectionStart; render(); const n=document.getElementById('cQ'); if(n){ n.focus(); n.setSelectionRange(p,p); } } });
setInterval(()=>{ if(UI.tab==='biz' && UI.bizSeg==='leads' && crmIn() && !document.getElementById('ov')) crmRefresh(); }, 60000);
crmLoad();
