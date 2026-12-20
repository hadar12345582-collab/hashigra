/* ===== גרסה 3 · ליבת הנתונים =====
   תורים, תשלומים, מחירון 2027, לקוחות, קורסים פרטניים, שעות עבודה, ביטול פעולה וקבלות.
   כל הנתונים נשמרים במכשיר (ובענן הפרטי כשפותחים דרך Claude). שום נתון אישי לא נמצא בקבצי הקוד. */
'use strict';
const APP_VERSION = '3.0.0';

/* ---------- הרחבת קבועים קיימים (בלי לשבור נתונים ישנים) ---------- */
METHODS.splice(0, METHODS.length, 'מזומן','ביט','פייבוקס','אשראי','העברה בנקאית','צ׳ק','אחר');
const PAY_METHODS = ['מזומן','ביט','פייבוקס','אשראי','העברה בנקאית','אחר'];
['שכירות ומשרד','השתלמויות'].forEach(c=>{ if(!FIN_CATS.biz.out.includes(c)) FIN_CATS.biz.out.splice(FIN_CATS.biz.out.length-1,0,c); });
PARTS.biz3 = ['appts','courseTypes','bgoals','reviews','work','schema3','prices2027','courses3','schemaSince','bizCfg'];
if(!DEFAULT_CARDS.includes('advisor')) DEFAULT_CARDS.push('advisor');
CARD_NAMES.clients = 'העסק היום';
CARD_NAMES.advisor = 'היועצת העסקית';

const AST = {booked:'נקבע', done:'הושלם', cancelled:'בוטל', noshow:'לא הגיעה'};
const CST = {open:'מועד פנוי', planning:'בתכנון', registered:'נרשמה', active:'בלמידה', done:'הסתיים', cancelled:'בוטל'};
const SVC_CATS = ['ידיים','תוספות','רגליים','אחר'];
const PRICE_2027 = [
  {name:'לק ג׳ל כולל מבנה אנטומי לציפורניים קצרות', old:'לק ג׳ל חלק כולל מבנה אנטומי (קצרות)', cat:'ידיים', price:160, minutes:70, interval:21},
  {name:'מילוי או חיזוק בג׳ל קשיח לציפורניים בינוניות וארוכות', old:'מילוי / חיזוק בג׳ל בנייה', cat:'ידיים', price:180, minutes:80, interval:21},
  {name:'בנייה חדשה ברוורס טיפס', old:'בנייה חדשה בטיפס הפוך', cat:'ידיים', price:350, priceMax:400, minutes:120, interval:21},
  {name:'מילוי רוורס טיפס', old:'מילוי בטיפס הפוך', cat:'ידיים', price:220, minutes:90, interval:21},
  {name:'מבנה אנטומי על עבודה שלא בוצעה אצלי', old:'מבנה אנטומי על עבודה לא שלי', cat:'ידיים', price:180, minutes:80, interval:21},
  {name:'מילוי בג׳ל קשיח על עבודה שלא בוצעה אצלי', old:'מילוי בג׳ל על עבודה לא שלי', cat:'ידיים', price:200, minutes:90, interval:21},
  {name:'תיקון ציפורן שבורה', old:'השלמת ציפורן שבורה', cat:'תוספות', price:10, minutes:5, addon:true},
  {name:'קישוטים, ציורים, מדבקות, אבקת פנינה ואומברה', old:'קישוט', cat:'תוספות', price:10, priceMax:30, minutes:0, addon:true},
  {name:'לק ג׳ל ברגליים', old:'לק ג׳ל ברגליים', cat:'רגליים', price:150, minutes:60, interval:28},
  {name:'פדיקור יבש לכף הרגל ללא לק', old:'פדיקור יבש', cat:'רגליים', price:150, minutes:60, interval:28},
  {name:'פדיקור ולק ג׳ל ברגליים', old:'פדיקור + לק ג׳ל ברגליים', cat:'רגליים', price:280, minutes:90, interval:28}
];
const COURSE_CHECK = ['תיאום מועדים עם התלמידה','הזמנת חומרים לערכה','הכנת חוברת','הכנת תעודה','הכנת העמדה'];

/* ---------- עזרים כלליים ---------- */
const dm = k => k ? k.split('-').reverse().slice(0,2).join('.') : '';
const dmy = k => k ? k.split('-').reverse().join('.') : '';
const sum = (arr,f=x=>x) => arr.reduce((a,x)=>a+(+f(x)||0),0);
const ilsR = (a,b) => (b && b!==a) ? `\u2066${ils(a)}–${ils(b).replace('₪','')}\u2069` : ils(a);
const plural = (n, one, many) => n===1 ? one : `${n} ${many}`;
const pct = (a,b) => b ? Math.round(a*100/b) : 0;
const normPhone = p => String(p||'').replace(/\D/g,'').replace(/^972/,'0');
const firstName = n => String(n||'').trim().split(/\s+/)[0] || '';
const daysBetween = (a,b) => Math.round((parseKey(b)-parseKey(a))/864e5);
const todayKey = () => dkey(today());
const dayName = dk => DAYS[parseKey(dk).getDay()];
const fmtDay = dk => `${dayName(dk)} ${dm(dk)}`;
const median = arr => { if(!arr.length) return 0; const a=arr.slice().sort((x,y)=>x-y), m=Math.floor(a.length/2); return a.length%2?a[m]:(a[m-1]+a[m])/2; };
const quant = (arr,q) => { if(!arr.length) return 0; const a=arr.slice().sort((x,y)=>x-y); return a[Math.min(a.length-1,Math.max(0,Math.round((a.length-1)*q)))]; };
const roundTo = (n,step) => Math.round(n/step)*step;
function isSlot(t){ return !!(t && t.tplId && t.cat==='work' && !t._ap && /^לקוחה\s*\d+\s*$/.test(String(t.title||'').trim())); }

/* ---------- ברירות מחדל ---------- */
function defaultWork(){
  const d = (on,start,end,br) => ({on,start,end,breaks:br?[{s:'11:30',e:'12:00'}]:[]});
  return { gap:10, days:{0:d(true,'09:00','13:10',true),1:d(true,'09:00','14:30',true),2:d(true,'09:00','14:30',true),3:d(true,'09:00','14:30',true),4:d(true,'09:00','14:30',true),5:d(false,'09:00','12:00',false),6:d(false,'09:00','12:00',false)} };
}
function defaultCourseTypes(){
  return [
    {id:uid(),name:'פדיקור ולק ג׳ל ברגליים',price:1600,sessions:1,minutes:360},
    {id:uid(),name:'מניקור ולק ג׳ל למתחילות',price:'',sessions:1,minutes:360},
    {id:uid(),name:'בניית רוורס טיפס',price:'',sessions:1,minutes:360},
    {id:uid(),name:'סדנת מניקור וג׳ל למקצועיות',price:'',sessions:1,minutes:360}
  ];
}
function newCourse(o){
  const c = Object.assign({id:uid(),v:3,type:'',typeId:'',student:'',phone:'',clientId:'',price:'',listPrice:'',deposit:'',sessions:[],status:'planning',notes:'',progress:[],kit:false,booklet:false,cert:false,check:COURSE_CHECK.map(n=>({id:uid(),n,done:false})),models:[],created:todayKey()}, o||{});
  courseSync(c); return c;
}
function courseSync(c){
  c.sessions = (c.sessions||[]).filter(s=>s && s.date).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  c.n = (c.type||'קורס') + (c.student ? ' · '+c.student : '');
  c.date = c.sessions.length ? c.sessions[0].date : '';
  c.students = []; c.seats = 1; c.reg = c.student && c.status!=='cancelled' ? 1 : 0;
  if(!c.check) c.check=[]; if(!c.models) c.models=[]; if(!c.progress) c.progress=[];
}

/* ---------- הגירה לגרסה 3 (פעם אחת, עם עותק גיבוי) ---------- */
function migrate3(){
  if(!S.schema3){
    try{ if(!localStorage.getItem('hashigra-backup-v2')) localStorage.setItem('hashigra-backup-v2', JSON.stringify(S)); }catch(e){}
  }
  S.appts = Array.isArray(S.appts) ? S.appts : [];
  S.reviews = Array.isArray(S.reviews) ? S.reviews : [];
  S.bgoals = Array.isArray(S.bgoals) ? S.bgoals : [];
  S.courseTypes = Array.isArray(S.courseTypes) && S.courseTypes.length ? S.courseTypes : defaultCourseTypes();
  S.work = S.work && S.work.days ? S.work : defaultWork();
  [0,1,2,3,4,5,6].forEach(d=>{ const w=S.work.days[d]=S.work.days[d]||{on:false,start:'09:00',end:'14:30',breaks:[]}; w.breaks=w.breaks||[]; });
  if(S.work.gap==null) S.work.gap=10;
  S.bizCfg = Object.assign({defaultInterval:21, lastMethod:'מזומן'}, S.bizCfg||{});
  // מחירון 2027 – מעדכן שמות ומחירים פעם אחת, שומר עלויות ומשכים שהוזנו
  S.priceList = S.priceList || [];
  if(!S.prices2027){
    PRICE_2027.forEach(n=>{
      const p = S.priceList.find(x=>x.name===n.old || x.name===n.name);
      if(p){ p.name=n.name; p.price=n.price; if(n.priceMax) p.priceMax=n.priceMax; else delete p.priceMax; p.cat=n.cat; p.addon=!!n.addon; if(!p.minutes && n.minutes) p.minutes=n.minutes; if(p.interval==null && n.interval) p.interval=n.interval; p.active=true; }
      else S.priceList.push({id:uid(),name:n.name,price:n.price,priceMax:n.priceMax,minutes:n.minutes,cost:0,cat:n.cat,addon:!!n.addon,active:true,interval:n.interval||null});
    });
    S.prices2027 = true;
  }
  S.priceList.forEach(p=>{ if(p.active==null) p.active=true; if(!p.cat) p.cat = /רגל|פדיקור/.test(p.name)?'רגליים':/קישוט|תיקון|ציפורן שבורה/.test(p.name)?'תוספות':'ידיים'; });
  // קורסים: מבנה קבוצתי ישן → קורס פרטני לכל תלמידה. תשלומים מקושרים עוברים לקורס החדש.
  if(!S.courses3){
    const out=[];
    (S.courses||[]).forEach(c=>{
      if(c.v===3){ out.push(c); return; }
      const ses = c.date ? [{id:uid(),date:c.date,start:'09:00',end:'15:00'}] : [];
      const studs = (c.students||[]).filter(Boolean);
      const base = {type:c.n||'קורס', listPrice:+c.price||'', check:c.check||[], models:c.models||[]};
      if(!studs.length){ out.push(newCourse(Object.assign({id:c.id, price:+c.price||'', sessions:ses, status: c.date?'open':'planning'}, base))); return; }
      studs.forEach((s,i)=>{
        const nc = newCourse(Object.assign({}, base, {id: i===0?c.id:uid(), student:s.name||'', phone:s.phone||'', price:+s.total||+c.price||'', notes:s.note||'', sessions:ses.map(x=>({...x,id:uid()})), status: s.status==='cancelled'?'cancelled':'registered', check:(c.check||[]).map(x=>({...x,id:uid()}))}));
        S.money.forEach(x=>{ if(x.link && x.link.kind==='student' && x.link.id===s.id) x.link={kind:'course',id:nc.id}; });
        out.push(nc);
      });
    });
    Object.keys(S.weeks||{}).forEach(k=>{ S.weeks[k] = S.weeks[k].filter(t=>!(t.link && t.link.kind==='course')); });
    S.courses = out; S.courses3 = true;
  }
  (S.courses||[]).forEach(c=>{ if(c.v!==3){ Object.assign(c,{v:3}); } courseSync(c); });
  (S.clients||[]).forEach(c=>{ c.pref=c.pref||''; c.note=c.note||''; if(!c.created) c.created=c.last||''; });
  // יעד הכנסה חודשי קיים → יעד חכם
  if(!S.bgoals.length && S.finGoal && +S.finGoal.biz) S.bgoals.push({id:uid(),kind:'income',period:'month',target:+S.finGoal.biz,ladder:[]});
  // כרטיס היועצת במסך הבית מופיע אחרי כרטיס העסק
  if(!S.schema3 && Array.isArray(S.homeCards)){
    const i = S.homeCards.findIndex(c=>c.id==='advisor'), j = S.homeCards.findIndex(c=>c.id==='clients');
    if(i>=0 && j>=0 && i!==j+1){ const [x]=S.homeCards.splice(i,1); S.homeCards.splice(S.homeCards.findIndex(c=>c.id==='clients')+1,0,x); }
  }
  if(typeof ensureDayTypes3==='function') ensureDayTypes3();
  S.schema3 = 3;
}
(function(){ const old = window.migrate; window.migrate = function(){ old(); migrate3(); }; })();

/* ---------- ביטול פעולה אחרונה ---------- */
const UNDO = [];
function pushUndo(label){ try{ UNDO.push({label, s:JSON.stringify(S)}); if(UNDO.length>10) UNDO.shift(); }catch(e){} }
function undoLast(){
  const u = UNDO.pop(); if(!u){ toast('אין פעולה לביטול'); return; }
  S = JSON.parse(u.s); save(); closeSheet(); render(); toast('בוטל: '+u.label);
}
function toastUndo(msg){
  document.querySelectorAll('.toast').forEach(t=>t.remove());
  const t=document.createElement('div'); t.className='toast tu';
  t.innerHTML = `<span>${esc(msg)}</span><button type="button" data-x="undo">ביטול</button>`;
  document.body.appendChild(t); setTimeout(()=>t.remove(), 6000);
}

/* ---------- מחירון ---------- */
const svcById = id => (S.priceList||[]).find(p=>p.id===id);
const svcMain = () => (S.priceList||[]).filter(p=>p.active!==false && !p.addon);
const svcAddons = () => (S.priceList||[]).filter(p=>p.active!==false && p.addon);
const isRange = p => p && p.priceMax && +p.priceMax > +p.price;
const svcPriceTxt = p => isRange(p) ? ilsR(+p.price,+p.priceMax) : ils(+p.price||0);

/* ---------- לקוחות ---------- */
const clientById = id => (S.clients||[]).find(c=>c.id===id);
function ensureClient(name, phone, id){
  if(id && clientById(id)){ const c=clientById(id); if(phone && !c.p) c.p=phone; return id; }
  const np = normPhone(phone);
  let c = np ? S.clients.find(x=>normPhone(x.p)===np) : null;
  if(!c) c = S.clients.find(x=>x.n.trim()===String(name).trim() && (!np || !x.p));
  if(c){ if(phone && !c.p) c.p=phone; return c.id; }
  const nc = {id:uid(), n:String(name).trim(), p:phone||'', note:'', pref:'', bday:'', last:'', created:todayKey()};
  S.clients.unshift(nc); return nc.id;
}
function clientAppts(id){ return S.appts.filter(a=>a.clientId===id).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)); }
function clientVisits(c){
  const m = {};
  S.appts.filter(a=>a.clientId===c.id && a.status==='done').forEach(a=>{ m[a.date] = {date:a.date, service:a.service, amount:apPrice(a)||0, ap:a.id}; });
  S.money.filter(x=>x.link && x.link.kind==='client' && x.link.id===c.id && x.type==='in').forEach(x=>{ if(!m[x.date]) m[x.date]={date:x.date, service:'טיפול (רישום קודם)', amount:+x.amount, legacy:true}; });
  if(c.last && !m[c.last] && c.last<=todayKey()) m[c.last] = {date:c.last, service:'ביקור (רישום קודם)', amount:0, legacy:true};
  return Object.values(m).sort((a,b)=>a.date.localeCompare(b.date));
}
function clientRevenue(c){
  return sum(S.money.filter(x=>x.type==='in' && isPaid(x) && x.link && ((x.link.kind==='client' && x.link.id===c.id) || (x.link.kind==='appt' && (apById(x.link.id)||{}).clientId===c.id))), x=>x.amount);
}
function clientLast(c){ const v=clientVisits(c); return v.length ? v[v.length-1].date : ''; }
function clientNext(c){ const tk=todayKey(); return S.appts.filter(a=>a.clientId===c.id && a.status==='booked' && a.date>=tk).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0]||null; }

/* ---------- תורים ---------- */
const apById = id => (S.appts||[]).find(a=>a.id===id);
function apPrice(a){ return a && a.price!=null && a.price!=='' ? +a.price : null; }
function apRange(a){ const p=apPrice(a); if(p!=null) return [p,p]; return [+a.priceMin||0, +a.priceMax||+a.priceMin||0]; }
function apTitle(a){ return (a.name||'לקוחה') + (a.service ? ' · '+a.service : ''); }
const apLedger = id => S.money.filter(x=>x.link && x.link.kind==='appt' && x.link.id===id);
const apPaid = id => sum(apLedger(id).filter(x=>x.type==='in' && isPaid(x)), x=>x.amount);
const apOwed = id => sum(apLedger(id).filter(x=>x.type==='in' && !isPaid(x)), x=>x.amount);
const apMin = a => Math.max(0, t2m(a.end)-t2m(a.start));
function apSetLedger(a, lines, payDate){
  S.money = S.money.filter(x=>!(x.link && x.link.kind==='appt' && x.link.id===a.id));
  const price = apPrice(a)||0, note = apTitle(a);
  let paid = 0;
  lines.filter(l=>+l.amount>0).forEach(l=>{ paid += +l.amount; S.money.push({id:uid(), date:payDate||a.date, type:'in', amount:+l.amount, cat:'טיפולים', method:l.method||'', wallet:'biz', status:'paid', note, link:{kind:'appt',id:a.id}}); });
  const rest = Math.round((price-paid)*100)/100;
  if(rest>0) S.money.push({id:uid(), date:a.date, type:'in', amount:rest, cat:'טיפולים', method:'', wallet:'biz', status:'expected', note:'יתרה · '+note, link:{kind:'appt',id:a.id}});
  if(lines[0] && lines[0].method) S.bizCfg.lastMethod = lines[0].method;
  return {paid, rest};
}
function apCollect(a, lines, payDate){
  const owed = apOwed(a.id), got = sum(lines, l=>l.amount);
  S.money = S.money.filter(x=>!(x.link && x.link.kind==='appt' && x.link.id===a.id && !isPaid(x)));
  lines.filter(l=>+l.amount>0).forEach(l=>S.money.push({id:uid(), date:payDate||todayKey(), type:'in', amount:+l.amount, cat:'טיפולים', method:l.method||'', wallet:'biz', status:'paid', note:'יתרה · '+apTitle(a), link:{kind:'appt',id:a.id}}));
  const rest = Math.round((owed-got)*100)/100;
  if(rest>0) S.money.push({id:uid(), date:a.date, type:'in', amount:rest, cat:'טיפולים', method:'', wallet:'biz', status:'expected', note:'יתרה · '+apTitle(a), link:{kind:'appt',id:a.id}});
  return rest;
}
function apClearLedger(id){ S.money = S.money.filter(x=>!(x.link && x.link.kind==='appt' && x.link.id===id)); }
function apTouchClient(a){ const c=clientById(a.clientId); if(c && a.status==='done' && (!c.last || a.date>c.last)) c.last=a.date; }

/* ---------- קורסים ---------- */
const courseById = id => (S.courses||[]).find(c=>c.id===id);
const coursePaid = c => sum(S.money.filter(x=>x.link && (x.link.kind==='course'||x.link.kind==='student') && x.link.id===c.id && x.type==='in' && isPaid(x)), x=>x.amount);
const coursePrice = c => +c.price || +c.listPrice || 0;
const courseBalance = c => c.status==='cancelled' || !c.student ? 0 : Math.max(0, coursePrice(c)-coursePaid(c));
function courseNextSession(c){ const tk=todayKey(); return (c.sessions||[]).find(s=>s.date>=tk)||null; }
function courseState(c){
  if(c.status==='cancelled') return 'cancelled';
  if(!c.student) return c.sessions.length ? 'open' : 'planning';
  if(c.status==='done') return 'done';
  const tk=todayKey(), past=c.sessions.filter(s=>s.date<tk).length;
  if(c.sessions.length && past===c.sessions.length) return 'done';
  return past ? 'active' : 'registered';
}

/* ---------- אירועים וירטואליים ביומן (תורים ומפגשי קורס) ---------- */
function virtualOn(dk){
  const day = parseKey(dk).getDay(), out = [];
  (S.appts||[]).forEach(a=>{ if(a.date!==dk || a.status==='cancelled') return;
    out.push({id:'ap:'+a.id, _ap:a.id, title:apTitle(a), cat:'work', day, start:a.start, end:a.end, done:a.status!=='booked', star:false, note:a.note||'', _noshow:a.status==='noshow'}); });
  (S.courses||[]).forEach(c=>{ if(c.status==='cancelled') return; (c.sessions||[]).forEach((s,i)=>{ if(s.date!==dk) return;
    out.push({id:'cs:'+c.id+':'+s.id, _cs:c.id, _sid:s.id, title:`קורס · ${c.type}${c.student?' · '+c.student:' · מועד פנוי'}${c.sessions.length>1?` (${i+1}/${c.sessions.length})`:''}`, cat:'course', day, start:s.start, end:s.end, done:!!s.done, star:false, note:''}); }); });
  return out;
}
(function(){
  const base = window.tasksOn;
  window.tasksOn = function(dk){
    const v = virtualOn(dk);
    const L = base(dk).filter(t=>!(isSlot(t) && v.some(x=>overlap(x,t))));
    return L.concat(v).sort((a,b)=>t2m(a.start)-t2m(b.start));
  };
  const pv = window.previewOn;
  window.previewOn = function(dk){ return pv(dk).filter(t=>!isSlot(t)).concat(virtualOn(dk).filter(t=>!t._noshow)); };
  const pr = window.progressOf;
  window.progressOf = function(list){ return pr(list.filter(t=>!isSlot(t) && !t._noshow)); };
  const cl = window.clashIds;
  window.clashIds = function(list){ return cl(list.filter(t=>!isSlot(t) && !t._noshow)); };
})();
function clashWarn(dk, id){
  const L = tasksOn(dk), t = L.find(x=>x.id===id); if(!t || t.cat==='rest') return;
  const o = L.find(x=>x.id!==id && x.cat!=='rest' && !isSlot(x) && !x._noshow && overlap(x,t));
  if(o) toast(`שימי לב: חופף ל"${o.title}" (${trT(o.start,o.end)})`);
}
function clashesFor(dk, start, end, selfId){
  const probe = {start, end};
  return tasksOn(dk).filter(x=>x.id!==selfId && x.cat!=='rest' && !isSlot(x) && !x._noshow && overlap(x,probe));
}

/* ---------- קבלות (נשמרות במכשיר, IndexedDB) ---------- */
const RDB = { db:null };
function rdb(){ return new Promise((res,rej)=>{ if(RDB.db) return res(RDB.db); if(!window.indexedDB) return rej(new Error('no idb'));
  const r = indexedDB.open('hashigra-files',1); r.onupgradeneeded=()=>r.result.createObjectStore('receipts'); r.onsuccess=()=>{ RDB.db=r.result; res(r.result); }; r.onerror=()=>rej(r.error); }); }
async function rPut(id, data){ const d=await rdb(); return new Promise((res,rej)=>{ const tx=d.transaction('receipts','readwrite'); tx.objectStore('receipts').put(data,id); tx.oncomplete=()=>res(true); tx.onerror=()=>rej(tx.error); }); }
async function rGet(id){ const d=await rdb(); return new Promise((res)=>{ const q=d.transaction('receipts').objectStore('receipts').get(id); q.onsuccess=()=>res(q.result||null); q.onerror=()=>res(null); }); }
async function rDel(id){ try{ const d=await rdb(); d.transaction('receipts','readwrite').objectStore('receipts').delete(id); }catch(e){} }
async function rAll(){ try{ const d=await rdb(); return await new Promise(res=>{ const out={}; const q=d.transaction('receipts').objectStore('receipts').openCursor(); q.onsuccess=()=>{ const c=q.result; if(c){ out[c.key]=c.value; c.continue(); } else res(out); }; q.onerror=()=>res(out); }); }catch(e){ return {}; } }
function compressImage(file){
  return new Promise((res,rej)=>{
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = ()=>{ const mx=1400, k=Math.min(1, mx/Math.max(img.width,img.height)); const c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg',0.72)); };
    img.onerror = ()=>{ URL.revokeObjectURL(url); rej(new Error('img')); };
    img.src = url;
  });
}

/* ---------- גיבוי מלא ושחזור (כולל קבלות) ---------- */
(function(){
  const old = window.restoreFrom;
  window.restoreFrom = function(txt){
    let d; try{ d = JSON.parse(txt); }catch(e){ return old(txt); }
    const rc = d && d._receipts; if(rc){ delete d._receipts; Object.entries(rc).forEach(([k,v])=>rPut(k,v).catch(()=>{})); }
    return old(JSON.stringify(d));
  };
})();
function importData(){
  const i=document.createElement('input'); i.type='file'; i.accept='application/json,.json,text/plain';
  i.onchange=()=>{ const f=i.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>restoreFrom(String(r.result||'')); r.readAsText(f); };
  i.click();
}
async function fullBackupText(){ const o = JSON.parse(backupText()); o._receipts = await rAll(); o._version = APP_VERSION; return JSON.stringify(o); }
