'use strict';
/* ================== constants ================== */
const CATS = {
  personal:{n:'אישי וטיפוח',c:'#F1E4DA',d:'#C9A88F'},
  agam:{n:'ילדים ומשפחה',c:'#F6E3E0',d:'#D3A49B'},
  work:{n:'לקוחות',c:'#EADFD5',d:'#A89B90'},
  business:{n:'ניהול העסק',c:'#E6E0EE',d:'#9D90B5'},
  course:{n:'קורסים',c:'#E0E8F0',d:'#8EA4BC'},
  content:{n:'תוכן ושיווק',c:'#F2E3EC',d:'#C392AE'},
  home:{n:'בית וניקיון',c:'#E3ECE0',d:'#93AE8B'},
  food:{n:'בישול ותפריט',c:'#F4ECD9',d:'#C9AC6E'},
  health:{n:'אימון ותנועה',c:'#DDEBE8',d:'#86B0A8'},
  couple:{n:'זוגיות',c:'#F1DEDC',d:'#C48F8A'},
  shabbat:{n:'שבת',c:'#EFE7D3',d:'#B9A46F'},
  rest:{n:'מנוחה',c:'#F3F0EC',d:'#C5BBB2'},
  errands:{n:'סידורים ותורים',c:'#E9E4DC',d:'#A7998A'}
};
const DAYS = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
const DSHORT = ['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','ש׳'];
const STATUSES = [['idea','רעיון','st-idea'],['shoot','לצילום','st-shoot'],['edit','לעריכה','st-edit'],['ready','מוכן','st-ready'],['pub','פורסם','st-pub']];
const CTYPES = ['רילס','פוסט','סטורי','קרוסלה'];
const PILLARS = ['תוצאה / לפני ואחרי','תהליך','טיפ מקצועי','מאחורי הקלעים','אישי','קורס והדרכה'];
const ROOMS_DAY = {0:'מטבח',1:'סלון',2:'חדרי רחצה',3:'חדרי שינה',4:'חדר עבודה וכללי'};
const KEY = 'hashigra-data-v1';
const H0 = 6, H1 = 23; // week grid hours

/* ================== helpers ================== */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2,9) + Date.now().toString(36).slice(-3);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y,m-1,d); };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const weekStart = d => { const x = new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()-x.getDay()); return x; };
const wkey = d => dkey(weekStart(d));
const t2m = t => { const [h,m] = (t||'0:0').split(':').map(Number); return h*60+m; };
const m2t = m => `${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;
const today = () => new Date();
const fmtShort = d => `${d.getDate()}.${d.getMonth()+1}`;
const tr = (a,b) => `<span dir="ltr" class="tm2">${a}–${b}</span>`;
const trT = (a,b) => `\u2066${a}–${b}\u2069`;
const ils = n => '₪' + Math.round(n).toLocaleString('he-IL');

/* ================== default routine ================== */
function T(day,start,end,title,cat,extra={}){ return Object.assign({id:uid(),day,start,end,title,cat,note:''},extra); }
function morningTemplates(phase){
  const out=[];
  for(let d=0; d<=4; d++){
    if(phase==='6'){
      out.push(T(d,'06:00','06:15','קימה בנחת, מים ומשהו קטן לאכול','personal',{tag:'morning'}));
      out.push(T(d,'06:15','06:35','תפילה','personal',{tag:'morning'}));
      out.push(T(d,'06:35','07:00','התארגנות וזמן לעצמי','personal',{tag:'morning'}));
    } else {
      out.push(T(d,'06:30','06:45','קימה בנחת, מים ומשהו קטן לאכול','personal',{tag:'morning'}));
      out.push(T(d,'06:45','07:00','תפילה','personal',{tag:'morning'}));
    }
  }
  return out;
}
function defaultTemplates(){
  const t = morningTemplates('630');
  const evening = {
    0:['19:30','20:30','עריכת רילס','content'],
    1:['19:30','20:30','פילאטיס / הליכה','health'],
    2:['19:30','21:00','ערב זוגי בבית 🤍','couple'],
    3:['19:30','20:30','פילאטיס / הליכה','health'],
    4:['19:30','20:30','עריכת רילס / סיום בישולי שבת','content']
  };
  for(let d=0; d<=4; d++){
    t.push(T(d,'07:00','07:45','בוקר עם הילדה: החלפה, הלבשה וארוחה','agam'));
    t.push(T(d,'07:45','08:25','פיזור לגן','agam'));
    t.push(T(d,'08:25','08:45','איפוס בוקר: מטבח, מיטות, סלון','home'));
    t.push(T(d,'08:45','09:00','הכנת העמדה ושתייה','work'));
    t.push(T(d,'09:00','10:10','לקוחה 1','work'));
    t.push(T(d,'10:20','11:30','לקוחה 2','work'));
    t.push(T(d,'11:30','12:00','ארוחה ומנוחה (מוגן)','rest'));
    t.push(T(d,'12:00','13:10','לקוחה 3','work'));
    if(d===0) t.push(T(d,'13:20','14:30','בלוק מנכ״לית: כספים, יעדים, תורים פנויים','business',{note:'אם יש ביקוש – אפשר לפתוח ללקוחה רביעית'}));
    else t.push(T(d,'13:20','14:30','לקוחה 4','work'));
    t.push(T(d,'14:30','15:15','הודעות, תורים, הוצאות וסידור העמדה','business'));
    t.push(T(d,'15:15','15:55','איסוף מהגן','agam'));
    t.push(T(d,'15:55','16:30','ארוחת ארבע ומנוחה עם הילדה','agam'));
    t.push(T(d,'16:30','16:45','החדר של היום: '+ROOMS_DAY[d],'home'));
    t.push(T(d,'16:45','17:30','זמן איכות עם הילדה','agam'));
    t.push(T(d,'17:30','18:00','ארוחת ערב משפחתית','agam'));
    if(d===0||d===2||d===4) t.push(T(d,'18:00','19:00', d===4?'בישול (ושבת, כשבבית) · אבא מקלח ומשכיב':'בישול · אבא מקלח ומשכיב','food'));
    else t.push(T(d,'18:00','19:00','מקלחת והשכבה של הילדה','agam'));
    t.push(T(d,'19:00','19:15','איפוס ערב: כיור, תיק גן, בגדים למחר','home'));
    const e = evening[d]; t.push(T(d,e[0],e[1],e[2],e[3]));
    t.push(T(d, d===2?'21:00':'20:30','21:30','מנוחה, טיפוח וקיפול כביסה','rest'));
    t.push(T(d,'21:30','22:00','מסכים כבויים והכנה לשינה','rest'));
  }
  t.push(T(5,'07:00','07:45','קימה ובוקר עם הילדה','agam'));
  t.push(T(5,'08:00','11:00','בוקר שישי: השלמות לשבת / הליכה עם הילדה','shabbat'));
  t.push(T(5,'11:15','11:55','איסוף מהגן (אם בגן)','agam'));
  t.push(T(5,'12:00','12:30','ארוחת צהריים','agam'));
  t.push(T(5,'12:30','14:00','מנוחה','rest'));
  t.push(T(5,'14:00','15:15','אריזת תיק לשבת / סידור אחרון ומקלחות','shabbat'));
  t.push(T(5,'15:30','16:00','הדלקת נרות (לפי השעה השבועית)','shabbat'));
  t.push(T(6,'08:00','17:00','שבת שלום: מנוחה, משפחה וזמן ביחד','shabbat'));
  t.push(T(6,'19:30','19:50','תכנון שבועי והזמנת קניות במשלוח','personal'));
  return t;
}
function defaultState(){
  return {
    v:1, phase:'630', due:'', templates:defaultTemplates(), weeks:{},
    habits:[{id:uid(),n:'תפילה'},{id:uid(),n:'8 כוסות מים'},{id:uid(),n:'ויטמינים'},{id:uid(),n:'תנועה / הליכה'},{id:uid(),n:'10 דקות לעצמי'},{id:uid(),n:'במיטה עד 22:00'}],
    habitLog:{},
    shopping:[{id:uid(),n:'חלב',done:false,staple:true},{id:uid(),n:'ביצים',done:false,staple:true},{id:uid(),n:'לחם',done:false,staple:true},{id:uid(),n:'פירות וירקות',done:false,staple:true}],
    menu:{},
    rooms:[
      {id:uid(),n:'מטבח',day:0,tasks:['ניגוב משטחים וחזיתות','ניקוי מקרר','כיריים ותנור','שטיפת רצפה']},
      {id:uid(),n:'סלון',day:1,tasks:['אבק','ספות וכריות','סידור צעצועים','שטיפת רצפה']},
      {id:uid(),n:'חדרי רחצה',day:2,tasks:['כיור ומראה','אסלה','מקלחת','החלפת מגבות']},
      {id:uid(),n:'חדרי שינה',day:3,tasks:['החלפת מצעים','אבק','סידור בגדים','שטיפת רצפה']},
      {id:uid(),n:'חדר עבודה וכללי',day:4,tasks:['חיטוי העמדה','בדיקת מלאי חומרים','הוצאת פחים','שטיפה כללית קלה']}
    ].map(r=>({...r,tasks:r.tasks.map(n=>({id:uid(),n}))})),
    cleanDone:{}, laundry:{},
    ceoItems:['עדכון הכנסות והוצאות של השבוע','העלאת קבלות וחשבוניות','בדיקת יומן ופרסום תורים פנויים בסטורי','תכנון 3 רילסים לשבוע','מעקב פניות ותלמידות לקורס','הזמנת חומרים לפי מלאי','בדיקת היעד החודשי'],
    ceoDone:{},
    bizTasks:[{id:uid(),n:'לקבוע תאריך פתיחה ומספר מקומות לקורס של ינואר',done:false},{id:uid(),n:'לעדכן מחירון חדש (160 ₪ / 180 ₪ ארוכות) באפליקציית התורים',done:false}],
    courses:[{id:uid(),n:'קורס ינואר',date:'',seats:4,reg:0,price:'',check:['קביעת תאריך ומספר מקומות','פוסט ופרסום בסטורי','הודעה לבנות שהתעניינו בעבר','פרסום בסטטוס וואטסאפ','הזמנת חומרים','הכנת חוברת ותעודות','הכנת עמדות לתלמידות'].map(n=>({id:uid(),n,done:false}))}],
    clients:[], money:[],
    goals:[
      {id:uid(),area:'biz',n:'מחיר לק ג׳ל 200 ₪ – והלקוחות נשארות',cur:160,target:200,unit:'₪'},
      {id:uid(),area:'biz',n:'תלמידות בקורסים עד יוני',cur:0,target:12,unit:'תלמידות'},
      {id:uid(),area:'biz',n:'רילסים שפורסמו החודש',cur:0,target:12,unit:'רילסים'},
      {id:uid(),area:'me',n:'אימונים בשבוע',cur:0,target:2,unit:'אימונים'},
      {id:uid(),area:'me',n:'ערבים זוגיים בחודש',cur:0,target:4,unit:'ערבים'}
    ],
    content: seedContent()
  };
}
function seedContent(){
  const ideas = [
    ['לפני ואחרי: מניקור לק ג׳ל בגוון ניוד','תוצאה / לפני ואחרי'],
    ['טיים-לפס של בנייה מלאה','תהליך'],
    ['3 טעויות שהורסות את הלק ג׳ל בבית','טיפ מקצועי'],
    ['איך שומרים על הלק ג׳ל 4 שבועות','טיפ מקצועי'],
    ['בוקר שלי לפני הלקוחה הראשונה','מאחורי הקלעים'],
    ['סידור והכנת העמדה – ASMR','מאחורי הקלעים'],
    ['הגוונים הכי מוזמנים החודש','תוצאה / לפני ואחרי'],
    ['למה בחרתי להיות מדריכה','אישי'],
    ['מה לומדים בקורס – סרטון הצצה','קורס והדרכה'],
    ['טעות נפוצה של מתחילות בהכנת ציפורן','קורס והדרכה'],
    ['השאלה שהכי שואלים אותי','טיפ מקצועי'],
    ['ציפורניים ארוכות – תהליך מלא','תהליך']
  ];
  return ideas.map(([t,p])=>({id:uid(),t,p,type:'רילס',date:'',status:'idea',note:''}));
}

/* ================== state ================== */
let S;
function load(){
  let raw=null;
  try{ raw = localStorage.getItem(KEY); S = raw ? JSON.parse(raw) : null; }catch(e){ S=null; }
  if(!S || !S.templates){ S = defaultState(); migrate(); save(); return; }
  if((S.v||1) < 2){ try{ localStorage.setItem('hashigra-backup-v1', raw); }catch(e){} }  // עותק לפני השדרוג
  migrate(); save();
}
const DEFAULT_CARDS = ['now','energy','inbox','progress','top3','clients','free','home','habits','timeline'];
function migrate(){
  const d = defaultState();
  ['habits','habitLog','shopping','menu','rooms','cleanDone','laundry','ceoItems','ceoDone','bizTasks','courses','clients','money','goals','content','weeks','templates'].forEach(k=>{ if(S[k]==null) S[k]=d[k]; });
  S.overrides = S.overrides || {};
  S.settings2 = Object.assign({avgPrice:165, hebrew:true, name:''}, S.settings2||{});
  const cards = Array.isArray(S.homeCards) ? S.homeCards.filter(c=>DEFAULT_CARDS.includes(c.id)) : [];
  DEFAULT_CARDS.forEach(id=>{ if(!cards.some(c=>c.id===id)) cards.push({id,on:true}); });
  S.homeCards = cards;
  if(!Array.isArray(S.dayTypes) || !S.dayTypes.length) S.dayTypes = defaultDayTypes();
  [typeof finMigrate==='function'&&finMigrate, typeof bizMigrate==='function'&&bizMigrate, typeof contentMigrate==='function'&&contentMigrate, typeof lifeMigrate==='function'&&lifeMigrate].forEach(f=>f&&f());
  S.v = 2;
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){ toast('השמירה במכשיר נכשלה – כדאי לגבות'); }
  if(typeof storeSchedule==='function') storeSchedule();
}
function getWeek(k){
  if(!S.weeks[k]){
    S.weeks[k] = S.templates.map(t=>({...t,id:uid(),tplId:t.id,done:false,star:false}));
    save();
  }
  return S.weeks[k];
}
function dayTasks(k,day){ return getWeek(k).filter(t=>t.day===day).sort((a,b)=>t2m(a.start)-t2m(b.start)); }

/* ================== UI state ================== */
const UI = { tab:'today', wk: wkey(today()), day: today().getDay(), view:'week', homeSeg:'clean', bizSeg:'ceo', conSeg:'week', meSeg:'habits', lifeSeg:'clean', month: dkey(new Date(today().getFullYear(),today().getMonth(),1)) };

const ICONS = {
  today:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  week:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  home:'<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/></svg>',
  biz:'<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
  content:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".8"/></svg>',
  leads:'<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>',
  life:'<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-9-9.2C1.7 8.4 4 5 7.4 5c2 0 3.5 1.1 4.6 2.6C13.1 6.1 14.6 5 16.6 5 20 5 22.3 8.4 21 11.8 19 16.6 12 21 12 21z"/></svg>',
  bell:'<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  me:'<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-9-9.2C1.7 8.4 4 5 7.4 5c2 0 3.5 1.1 4.6 2.6C13.1 6.1 14.6 5 16.6 5 20 5 22.3 8.4 21 11.8 19 16.6 12 21 12 21z"/></svg>',
  gear:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
  prev:'<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  next:'<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  more:'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>'
};
const TABS = [['today','בית'],['week','יומן'],['biz','עסק'],['content','תוכן'],['life','חיים']];

/* ================== render core ================== */
function render(){
  const nl = (typeof openLeadsCount==='function' && typeof crmIn==='function' && crmIn()) ? openLeadsCount() : 0;
  $('#nav').innerHTML = TABS.map(([k,n])=>`<button data-a="tab" data-v="${k}" class="${UI.tab===k?'on':''}">${ICONS[k]}<span>${n}</span>${k==='biz'&&nl?`<i class="bdg">${nl}</i>`:''}</button>`).join('');
  const f = {today:rDash,week:rCal,biz:rBiz,content:rContent,life:rLife}[UI.tab] || rDash;
  $('#app').innerHTML = f();
}
function header(title,sub,right=''){
  return `<div class="top"><div><h1 class="serif">${title}</h1>${sub?`<div class="sub">${sub}</div>`:''}</div>${right}</div>`;
}
function catStyle(c){ const x=CATS[c]||CATS.rest; return `--cat:${x.c};--dot:${x.d}`; }

function taskRow(t,k,opts={}){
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
function progressOf(list){
  const act = list.filter(t=>t.cat!=='rest');
  const done = act.filter(t=>t.done).length;
  return {done,total:act.length,pct:act.length?Math.round(done*100/act.length):0};
}
function ring(p){
  const r=40,c=2*Math.PI*r;
  return `<div class="ring"><svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="${r}" stroke="#F1EBE4" stroke-width="7" fill="none"/><circle cx="46" cy="46" r="${r}" stroke="#A89B90" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p/100)}"/></svg><div class="pct serif">${p}%</div></div>`;
}
function kindMsg(p,total){
  if(!total) return 'יום פנוי. מגיע לך 🤍';
  if(p===0) return 'יום חדש. צעד אחד בכל פעם, ואין צורך להספיק הכול.';
  if(p<40) return 'התחלה טובה. כל וי הוא ניצחון קטן.';
  if(p<75) return 'את בתנופה יפה. זכרי לאכול ולשתות.';
  if(p<100) return 'כמעט שם. מה שלא הספקת – עובר למחר, וזה בסדר.';
  return 'יום מושלם. עכשיו – מנוחה אמיתית. 🤍';
}

/* ================== TODAY ================== */
function phaseBanner(){
  const w = pregWeek();
  if(S.phase==='630' && w>=14 && !S.phaseDismiss){
    return `<div class="banner">הגעת לשבוע ${w} 🌿 האנרגיה בדרך כלל חוזרת בשלב הזה. רוצה לעבור לקימה ב-6:00, עם חצי שעה של זמן לעצמך בבוקר?
      <div class="btns"><button class="btn" data-a="phase" data-v="6">כן, נעבור</button><button class="btn ghost" data-a="phaseLater">עוד לא</button></div></div>`;
  }
  return '';
}
function pregWeek(){
  if(!S.due) return 0;
  const days = (parseKey(S.due) - parseKey(dkey(today())))/864e5;
  return Math.max(0, Math.floor(40 - days/7));
}

/* ================== WEEK ================== */

/* ================== HOME ================== */
function rHome(){
  const segs = [['clean','ניקיון'],['menu','תפריט'],['shop','קניות'],['laundry','כביסה']];
  const body = {clean:hClean,menu:hMenu,shop:hShop,laundry:hLaundry}[UI.homeSeg]();
  return header('ניהול הבית','קצת בכל יום, כדי שלא יצטבר') + segbar(segs,'homeSeg') + body;
}
function segbar(segs,key){ return `<div class="seg">${segs.map(([k,n])=>`<button class="${UI[key]===k?'on':''}" data-a="seg" data-k="${key}" data-v="${k}">${n}</button>`).join('')}</div>`; }
function hClean(){
  const k = wkey(today()), done = S.cleanDone[k]||[];
  const tday = today().getDay();
  const all = S.rooms.reduce((a,r)=>a+r.tasks.length,0), dn = S.rooms.reduce((a,r)=>a+r.tasks.filter(t=>done.includes(t.id)).length,0);
  return `<div class="card"><h3>הניקיון השבוע <small>${dn}/${all}</small></h3><div class="bar"><i style="width:${all?dn*100/all:0}%"></i></div><div class="muted tiny" style="margin-top:8px">15 דקות ביום, חדר אחד ביום. מתאפס בכל יום ראשון.</div></div>` +
  S.rooms.map(r=>`<div class="card" style="${r.day===tday?'border-color:var(--base-d)':''}"><h3>${esc(r.n)} <small>${r.day!=null?'יום '+DAYS[r.day]:''}${r.day===tday?' · היום':''}</small></h3>
    ${r.tasks.map(t=>`<div class="li ${done.includes(t.id)?'done':''}"><button class="chk ${done.includes(t.id)?'on':''}" data-a="clean" data-id="${t.id}"></button><div class="tx">${esc(t.n)}</div><button class="del" data-a="delRoomTask" data-r="${r.id}" data-id="${t.id}">×</button></div>`).join('')}
    <div class="addrow"><input class="inp" placeholder="משימה חדשה בחדר" id="rt-${r.id}"><button data-a="addRoomTask" data-r="${r.id}">+</button></div></div>`).join('');
}
function hMenu(){
  const k = wkey(today()); const m = S.menu[k]||{};
  const cookDays=[0,2,4];
  return `<div class="card"><h3>תפריט השבוע <small>בישול: א׳ · ג׳ · ה׳</small></h3>
  ${[0,1,2,3,4,5,6].map(d=>`<label class="f">${DAYS[d]} ${cookDays.includes(d)?'· יום בישול 🍲':d===6?'· שבת':''}</label><input class="inp" data-a="menu" data-d="${d}" value="${esc(m[d]||'')}" placeholder="${cookDays.includes(d)?'מה מבשלים היום?':d===5||d===6?'שבת / אצל המשפחה':'מה שנשאר מאתמול'}">`).join('')}
  <div class="btns"><button class="btn ghost" data-a="menuCopy">העתקה מהשבוע הקודם</button><button class="btn ghost" data-a="menuClear">ניקוי</button></div></div>
  <div class="banner">טיפ: כשמבשלים כמות כפולה בימי הבישול, יש ארוחה מוכנה גם ליום שאחרי.</div>`;
}
function hShop(){
  const items = S.shopping;
  const open = items.filter(i=>!i.done), dn = items.filter(i=>i.done);
  return `<div class="card"><h3>רשימת קניות <small>${open.length} פריטים</small></h3>
  <div class="addrow" style="margin:0 0 6px"><input class="inp" id="shopIn" placeholder="מה צריך לקנות?"><button data-a="shopAdd">+</button></div>
  ${open.map(i=>shopRow(i)).join('')||'<div class="empty">הרשימה ריקה</div>'}
  ${dn.length?`<div class="sec-t">בסל (${dn.length})</div>`+dn.map(i=>shopRow(i)).join(''):''}
  <div class="btns"><button class="btn" data-a="shopCopy">העתקה למשלוח</button><button class="btn ghost" data-a="shopClear">ניקוי מה שנקנה</button></div>
  <div class="muted tiny" style="margin-top:10px">☆ = מוצר קבוע: אחרי ניקוי הוא חוזר לרשימה באופן אוטומטי.</div></div>`;
}
function shopRow(i){ return `<div class="li ${i.done?'done':''}"><button class="chk ${i.done?'on':''}" data-a="shopTog" data-id="${i.id}"></button><div class="tx">${esc(i.n)}</div><button class="star ${i.staple?'on':''}" data-a="shopStaple" data-id="${i.id}">${ICONS.star}</button><button class="del" data-a="shopDel" data-id="${i.id}">×</button></div>`; }
function hLaundry(){
  const k = wkey(today()), L = S.laundry[k]||{};
  const ws = parseKey(k);
  return `<div class="card"><h3>כביסה השבוע</h3><div class="muted tiny" style="margin-bottom:10px">מכונה: בן הזוג · קיפול והחזרה: 10 דקות בערב, מול הטלוויזיה</div>
  <div class="hg" style="grid-template-columns:1fr repeat(7,30px)"><div></div>${DSHORT.map(x=>`<div class="hd">${x}</div>`).join('')}
  <div class="nm">מכונה</div>${[0,1,2,3,4,5,6].map(d=>`<button class="dot ${L[d+'w']?'on':''}" data-a="laundry" data-v="${d}w"></button>`).join('')}
  <div class="nm">קיפול</div>${[0,1,2,3,4,5,6].map(d=>`<button class="dot ${L[d+'f']?'on':''}" data-a="laundry" data-v="${d}f"></button>`).join('')}
  </div></div>`;
}

/* ================== BUSINESS ================== */
function rBiz(){
  const segs=[['ceo','מנכ״לית'],['leads','לידים'],['money','כספים'],['course','קורסים'],['clients','לקוחות'],['goals','יעדים']];
  const body={ceo:bCeo,leads:()=>typeof rLeads==='function'?rLeads(true):'',money:bMoney,course:bCourse,clients:bClients,goals:()=>goalsView('biz')}[UI.bizSeg]();
  return header('העסק שלי','לנהל אותו – לא רק לעבוד בו') + segbar(segs,'bizSeg') + body;
}
function bCeo(){
  const k = wkey(today()), dn = S.ceoDone[k]||[];
  const m = monthMoney(dkey(today()).slice(0,7));
  return `<div class="card"><h3>בלוק המנכ״לית · יום ראשון <small>${dn.length}/${S.ceoItems.length}</small></h3>
  ${S.ceoItems.map((n,i)=>`<div class="li ${dn.includes(i)?'done':''}"><button class="chk ${dn.includes(i)?'on':''}" data-a="ceo" data-v="${i}"></button><div class="tx">${esc(n)}</div></div>`).join('')}</div>
  <div class="card"><h3>החודש בקצרה</h3><div class="stat"><div><b>${ils(m.inc)}</b><span>הכנסות</span></div><div><b>${ils(m.out)}</b><span>הוצאות</span></div><div><b>${ils(m.inc-m.out)}</b><span>נשאר</span></div></div></div>
  <div class="card"><h3>משימות עסקיות</h3>
  ${S.bizTasks.map(t=>`<div class="li ${t.done?'done':''}"><button class="chk ${t.done?'on':''}" data-a="bizTog" data-id="${t.id}"></button><div class="tx">${esc(t.n)}</div><button class="del" data-a="bizDel" data-id="${t.id}">×</button></div>`).join('')||'<div class="empty">אין משימות פתוחות</div>'}
  <div class="addrow"><input class="inp" id="bizIn" placeholder="משימה עסקית חדשה"><button data-a="bizAdd">+</button></div></div>`;
}
function monthMoney(ym){
  const L = S.money.filter(x=>x.date.startsWith(ym));
  return {inc:L.filter(x=>x.type==='in').reduce((a,x)=>a+ +x.amount,0), out:L.filter(x=>x.type==='out').reduce((a,x)=>a+ +x.amount,0), list:L};
}
function bMoney(){
  const ym = dkey(today()).slice(0,7);
  const m = monthMoney(ym);
  return `<div class="card"><h3>${today().toLocaleDateString('he-IL',{month:'long',year:'numeric'})}</h3><div class="stat"><div><b>${ils(m.inc)}</b><span>הכנסות</span></div><div><b>${ils(m.out)}</b><span>הוצאות</span></div><div><b>${ils(m.inc-m.out)}</b><span>נשאר</span></div></div></div>
  <div class="card"><h3>רישום מהיר</h3>
   <div class="row"><input class="inp" id="mAmt" type="number" inputmode="decimal" placeholder="סכום"><select class="inp" id="mType"><option value="in">הכנסה</option><option value="out">הוצאה</option></select></div>
   <input class="inp" id="mNote" placeholder="פירוט (לקוחה, חומרים, קורס…)">
   <button class="btn" data-a="moneyAdd">הוספה</button></div>
  <div class="card"><h3>תנועות החודש</h3>${m.list.slice().reverse().map(x=>`<div class="li"><span class="pill" style="${x.type==='in'?'':'background:#F3DDD9'}">${x.type==='in'?'+':'−'}${ils(x.amount)}</span><div class="tx">${esc(x.note||'')}<div class="muted tiny">${x.date.split('-').reverse().join('.')}</div></div><button class="del" data-a="moneyDel" data-id="${x.id}">×</button></div>`).join('')||'<div class="empty">עוד אין תנועות החודש</div>'}</div>`;
}
function bCourse(){
  return S.courses.map(c=>{
    const dn=c.check.filter(x=>x.done).length;
    return `<div class="card"><h3>${esc(c.n)} <small>${c.reg}/${c.seats} רשומות</small></h3>
    <div class="bar"><i style="width:${c.seats?Math.min(100,c.reg*100/c.seats):0}%"></i></div>
    <div class="row" style="margin-top:12px"><div><label class="f">תאריך</label><input class="inp" type="date" data-a="cField" data-id="${c.id}" data-f="date" value="${c.date}"></div><div><label class="f">מחיר</label><input class="inp" inputmode="numeric" data-a="cField" data-id="${c.id}" data-f="price" value="${esc(c.price)}" placeholder="₪"></div></div>
    <div class="row"><div><label class="f">מקומות</label><input class="inp" type="number" data-a="cField" data-id="${c.id}" data-f="seats" value="${c.seats}"></div><div><label class="f">נרשמו</label><div class="row" style="gap:6px"><button class="btn ghost" style="margin:0" data-a="cReg" data-id="${c.id}" data-v="-1">−</button><button class="btn ghost" style="margin:0" data-a="cReg" data-id="${c.id}" data-v="1">+</button></div></div></div>
    <div class="sec-t" style="margin-top:4px">הכנות (${dn}/${c.check.length})</div>
    ${c.check.map(x=>`<div class="li ${x.done?'done':''}"><button class="chk ${x.done?'on':''}" data-a="cCheck" data-id="${c.id}" data-x="${x.id}"></button><div class="tx">${esc(x.n)}</div></div>`).join('')}
    ${c.date?`<button class="btn ghost" data-a="cCal" data-id="${c.id}">הוספה ליומן הטלפון</button>`:''}
    <button class="btn danger" data-a="cDel" data-id="${c.id}">מחיקת הקורס</button></div>`;
  }).join('') + `<button class="btn" data-a="cAdd">+ קורס חדש</button>`;
}
function bClients(){
  return `<div class="card"><h3>לקוחה חדשה</h3><input class="inp" id="clN" placeholder="שם"><input class="inp" id="clP" type="tel" placeholder="טלפון"><input class="inp" id="clNote" placeholder="הערות (גוון אהוב, אורך, רגישויות…)"><button class="btn" data-a="clAdd">שמירה</button></div>
  <div class="card"><h3>הלקוחות שלי <small>${S.clients.length}</small></h3>${S.clients.map(c=>`<div class="li"><div class="tx">${esc(c.n)}<div class="muted tiny">${esc(c.p||'')}${c.note?' · '+esc(c.note):''}${c.last?' · ביקור אחרון '+c.last.split('-').reverse().join('.'):''}</div></div>${c.p?`<a class="pill" href="https://wa.me/${waNum(c.p)}" target="_blank" rel="noopener">וואטסאפ</a>`:''}<button class="pill" data-a="clVisit" data-id="${c.id}">ביקור היום</button><button class="del" data-a="clDel" data-id="${c.id}">×</button></div>`).join('')||'<div class="empty">עוד לא נוספו לקוחות</div>'}</div>`;
}
function waNum(p){ let n=String(p).replace(/\D/g,''); if(n.startsWith('0')) n='972'+n.slice(1); return n; }
function goalsView(area){
  const G = S.goals.filter(g=>g.area===area);
  return G.map(g=>{ const p = g.target? Math.min(100,Math.round(g.cur*100/g.target)):0;
    return `<div class="card"><h3>${esc(g.n)} <small>${g.cur} / ${g.target} ${esc(g.unit||'')}</small></h3><div class="bar"><i style="width:${p}%"></i></div>
    <div class="row" style="margin-top:10px;gap:6px"><button class="btn ghost" style="margin:0;padding:9px" data-a="gStep" data-id="${g.id}" data-v="-1">−</button><button class="btn ghost" style="margin:0;padding:9px" data-a="gStep" data-id="${g.id}" data-v="1">+</button><button class="btn ghost" style="margin:0;padding:9px" data-a="gEdit" data-id="${g.id}">עריכה</button></div></div>`; }).join('') +
    `<button class="btn" data-a="gAdd" data-v="${area}">+ יעד חדש</button>`;
}

/* ================== CONTENT ================== */
function rContent(){
  const segs=[['week','השבוע'],['month','חודשי'],['ideas','בנק רעיונות']];
  const body={week:cWeek,month:cMonth,ideas:cIdeas}[UI.conSeg]();
  return header('ניהול תוכן','3 רילסים בשבוע שמחזיקים > רילס ביום שנשבר') + segbar(segs,'conSeg') + body;
}
function stChip(c){ const s=STATUSES.find(x=>x[0]===c.status)||STATUSES[0]; return `<button class="status ${s[2]}" data-a="cStat" data-id="${c.id}">${s[1]}</button>`; }
function conRow(c){ return `<div class="li"><div class="tx" data-a="cEdit" data-id="${c.id}">${esc(c.t)}<div class="muted tiny">${c.type} · ${c.p}${c.date?' · '+c.date.split('-').reverse().slice(0,2).join('.'):''}</div></div>${stChip(c)}</div>`; }
function cWeek(){
  const ws = weekStart(today());
  const inWeek = S.content.filter(c=>c.date && c.date>=dkey(ws) && c.date<=dkey(addDays(ws,6)));
  const reels = inWeek.filter(c=>c.type==='רילס'), pub = reels.filter(c=>c.status==='pub').length;
  return `<div class="card"><h3>יעד השבוע: 3 רילסים <small>${pub}/3 פורסמו</small></h3><div class="bar"><i style="width:${Math.min(100,pub*100/3)}%"></i></div>
  <div class="muted tiny" style="margin-top:8px">צילום: חצובה ליד העמדה · עריכה: ראשון וחמישי בערב · הוק חזק ב-3 השניות הראשונות</div></div>` +
  [0,1,2,3,4,5].map(d=>{ const dk=dkey(addDays(ws,d)); const L=inWeek.filter(c=>c.date===dk);
    return `<div class="card" style="padding:12px 16px"><h3 style="margin-bottom:${L.length?'4px':'0'}">${DAYS[d]} <small>${fmtShort(addDays(ws,d))} <button class="pill" data-a="cNew" data-v="${dk}">+ הוספה</button></small></h3>${L.map(conRow).join('')}</div>`; }).join('');
}
function cMonth(){
  const m0 = parseKey(UI.month), ym = UI.month.slice(0,7);
  const L = S.content.filter(c=>c.date && c.date.startsWith(ym)).sort((a,b)=>a.date.localeCompare(b.date));
  const cnt = s=>L.filter(c=>c.status===s).length;
  return `<div class="wk-nav"><button class="iconbtn" data-a="mMove" data-v="-1">${ICONS.prev}</button><div class="lbl serif" style="font-size:18px">${m0.toLocaleDateString('he-IL',{month:'long',year:'numeric'})}</div><button class="iconbtn" data-a="mMove" data-v="1">${ICONS.next}</button></div>
  <div class="card"><div class="stat"><div><b>${L.length}</b><span>מתוכננים</span></div><div><b>${cnt('shoot')+cnt('edit')}</b><span>בעבודה</span></div><div><b>${cnt('pub')}</b><span>פורסמו</span></div></div></div>
  <div class="card"><h3>לוח התוכן <small><button class="pill" data-a="cNew" data-v="${UI.month}">+ הוספה</button></small></h3>${L.map(conRow).join('')||'<div class="empty">עוד לא שובץ תוכן החודש. אפשר לשבץ מבנק הרעיונות.</div>'}</div>`;
}
function cIdeas(){
  const L = S.content.filter(c=>!c.date);
  return `<div class="card"><h3>בנק רעיונות <small>${L.length}</small></h3>
  <div class="addrow" style="margin:0 0 6px"><input class="inp" id="ideaIn" placeholder="רעיון חדש לתוכן"><button data-a="ideaAdd">+</button></div>
  ${L.map(c=>`<div class="li"><div class="tx" data-a="cEdit" data-id="${c.id}">${esc(c.t)}<div class="muted tiny">${c.p}</div></div><button class="pill" data-a="cEdit" data-id="${c.id}">שיבוץ</button></div>`).join('')||'<div class="empty">אין רעיונות כרגע</div>'}</div>
  <div class="banner">מה עובד באינסטגרם היום: זמן צפייה ושליחות בפרטי שוקלים יותר מלייקים. רילס קצר, הוק בשלוש השניות הראשונות, ותוכן ששווה לשלוח לחברה.</div>`;
}

/* ================== ME ================== */
function rMe(){
  const segs=[['habits','הרגלים'],['goals','מטרות אישיות']];
  const w = pregWeek();
  const top = w? `<div class="card" style="background:var(--beige);border:0"><div class="hero" style="gap:14px"><div class="serif" style="font-size:34px">${w}</div><div><div>שבוע ${w} 🤍</div><div class="muted tiny">מנוחה ואוכל הם חלק מהתוכנית, לא בונוס.</div></div></div></div>`:'';
  return header('הזמן שלי','') + top + segbar(segs,'meSeg') + (UI.meSeg==='habits'?mHabits():goalsView('me'));
}
function mHabits(){
  const ws = weekStart(today()), tk=dkey(today());
  let g = `<div class="hg"><div></div>${DSHORT.map(x=>`<div class="hd">${x}</div>`).join('')}`;
  let tot=0, on=0;
  S.habits.forEach(h=>{
    g += `<div class="nm">${esc(h.n)}</div>`;
    for(let d=0; d<7; d++){ const dk=dkey(addDays(ws,d)); const v=(S.habitLog[dk]||[]).includes(h.id); if(dk<=tk){tot++; if(v)on++;} g += `<button class="dot ${v?'on':''} ${dk===tk?'tdy':''}" data-a="habit" data-d="${dk}" data-id="${h.id}"></button>`; }
  });
  g += '</div>';
  return `<div class="card"><h3>השבוע <small>${tot?Math.round(on*100/tot):0}% עקביות</small></h3>${g}</div>
  <div class="card"><h3>ההרגלים שלי</h3>${S.habits.map(h=>`<div class="li"><div class="tx">${esc(h.n)}</div><button class="del" data-a="habDel" data-id="${h.id}">×</button></div>`).join('')}
  <div class="addrow"><input class="inp" id="habIn" placeholder="הרגל חדש"><button data-a="habAdd">+</button></div></div>`;
}

/* ================== sheets ================== */
function openSheet(html){ closeSheet(); const ov=document.createElement('div'); ov.className='ov'; ov.id='ov'; ov.innerHTML=`<div class="sheet"><div class="grab"></div>${html}</div>`; ov.addEventListener('click',e=>{ if(e.target===ov) closeSheet(); }); document.body.appendChild(ov); }
function closeSheet(){ const o=$('#ov'); if(o) o.remove(); }
function toast(m){ const t=document.createElement('div'); t.className='toast'; t.textContent=m; document.body.appendChild(t); setTimeout(()=>t.remove(),2200); }

let pendingAsk=null;
function ask(msg,ok,fn,withInput){
  pendingAsk={fn,withInput};
  openSheet(`<h2 class="serif">${esc(msg)}</h2>${withInput?`<input class="inp" id="askIn" placeholder="${esc(withInput)}">`:''}<button class="btn" data-a="askOk">${esc(ok)}</button><button class="btn ghost" data-a="close">ביטול</button>`);
  if(withInput) setTimeout(()=>{ const i=$('#askIn'); i&&i.focus(); },50);
}
let editing = null; // {w,id,new}

/* calendar export */
function icsDate(dateKey,time){ return dateKey.replace(/-/g,'')+'T'+time.replace(':','')+'00'; }

/* backup */
function importData(){
  const i=document.createElement('input'); i.type='file'; i.accept='application/json,.json';
  i.onchange=()=>{ const f=i.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(r.result); if(!d.templates) throw 0; ask('לשחזר מהגיבוי? הנתונים הנוכחיים יוחלפו.','כן, לשחזר',()=>{ S=d; save(); toast('השחזור הושלם'); }); }catch(e){ toast('הקובץ לא תקין'); } }; r.readAsText(f); };
  i.click();
}
function applyPhase(p){
  S.phase=p; S.phaseDismiss=true;
  S.templates = S.templates.filter(t=>t.tag!=='morning').concat(morningTemplates(p));
  const cur = wkey(today());
  Object.keys(S.weeks).forEach(k=>{ if(k>=cur){ S.weeks[k] = S.weeks[k].filter(t=>t.tag!=='morning').concat(S.templates.filter(t=>t.tag==='morning').map(t=>({...t,id:uid(),tplId:t.id,done:false,star:false}))); } });
  save(); closeSheet(); render(); toast(p==='6'?'עברנו לקימה ב-6:00 🌿':'קימה ב-6:30');
}

/* ================== events ================== */
document.addEventListener('click', e=>{
  const el = e.target.closest('[data-a]'); if(!el) return;
  const a = el.dataset.a, v = el.dataset.v, id = el.dataset.id;
  const W = el.dataset.w ? getWeek(el.dataset.w) : null;
  const find = () => W.find(x=>x.id===id);
  switch(a){
    case 'tab': UI.tab=v; window.scrollTo(0,0); break;
    case 'toggle': { const t=find(); t.done=!t.done; save(); if(t.done) navigator.vibrate&&navigator.vibrate(10); break; }
    case 'star': { const t=find(); if(!t.star && W.filter(x=>x.day===t.day&&x.star).length>=3){ toast('עד 3 משימות חשובות ביום – זה מה שעושה אותן חשובות'); return; } t.star=!t.star; save(); break; }
    case 'edit': { const t=find(); if(t) taskSheet(el.dataset.w,t,false); return; }
    case 'pickCat': editing.cat=v; document.querySelectorAll('#fC button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); return;
    case 'tg': el.classList.toggle('on'); return;
    case 'delOnly': S.weeks[editing.w]=getWeek(editing.w).filter(x=>x.id!==editing.id); save(); closeSheet(); toast('נמחק מהשבוע'); break;
    case 'delAll': { const tid=editing.tplId; S.templates=S.templates.filter(x=>x.id!==tid); Object.keys(S.weeks).forEach(k=>{ if(k>=editing.w) S.weeks[k]=S.weeks[k].filter(x=>x.tplId!==tid); }); save(); closeSheet(); toast('נמחק מהשגרה הקבועה'); break; }
    case 'close': closeSheet(); return;
    case 'askOk': { const p=pendingAsk; const val=p&&p.withInput?($('#askIn').value||'').trim():undefined; closeSheet(); pendingAsk=null; if(p) p.fn(val); render(); return; }
    case 'settings': settingsSheet(); return;
    case 'export': exportData(); return;
    case 'import': importData(); return;
    case 'phase': applyPhase(v); return;
    case 'phaseLater': S.phaseDismiss=true; save(); break;
    case 'resetTpl': ask('לאפס לשגרה המקורית שאישרת? השבועות הבאים יתעדכנו.','כן, לאפס',()=>{ S.templates=defaultTemplates(); S.phase='630'; const cur=wkey(today()); Object.keys(S.weeks).forEach(k=>{ if(k>cur) delete S.weeks[k]; }); save(); toast('השגרה אופסה'); }); return;
    case 'addAllCal': { const ws=weekStart(today()); downloadICS(S.templates.filter(t=>t.cat!=='rest').map(t=>{ const dk=dkey(addDays(ws,t.day)); return {s:icsDate(dk,t.start),e:icsDate(dk,t.end),t:t.title,rr:true}; })); return; }
    case 'habit': { const L=S.habitLog[el.dataset.d]=S.habitLog[el.dataset.d]||[]; const i=L.indexOf(id); i>=0?L.splice(i,1):L.push(id); save(); break; }
    case 'habAdd': { const n=$('#habIn').value.trim(); if(!n) return; S.habits.push({id:uid(),n}); save(); break; }
    case 'habDel': ask('למחוק את ההרגל?','מחיקה',()=>{ S.habits=S.habits.filter(h=>h.id!==id); save(); }); return;
    // week
    case 'dupPrev': { const pk=dkey(addDays(parseKey(UI.wk),-7)); if(!S.weeks[pk]){ toast('אין נתונים לשבוע הקודם'); return; } const wk=UI.wk; ask('השבוע הזה יוחלף בהעתק של השבוע הקודם. להמשיך?','כן, לשכפל',()=>{ S.weeks[wk]=S.weeks[pk].map(t=>({...t,id:uid(),done:false})); save(); toast('השבוע שוכפל'); }); return; }
    case 'resetWeek': { const wk=UI.wk; ask('לאפס את השבוע לפי השגרה הקבועה? שינויים חד-פעמיים יימחקו.','כן, לאפס',()=>{ delete S.weeks[wk]; getWeek(wk); toast('השבוע אופס'); }); return; }
    case 'weekCal': { const ws=parseKey(UI.wk); downloadICS(getWeek(UI.wk).filter(t=>t.cat!=='rest').map(t=>{ const dk=dkey(addDays(ws,t.day)); return {s:icsDate(dk,t.start),e:icsDate(dk,t.end),t:t.title,n:t.note}; })); return; }
    case 'seg': UI[el.dataset.k]=v; break;
    // home
    case 'clean': { const k=wkey(today()); const L=S.cleanDone[k]=S.cleanDone[k]||[]; const i=L.indexOf(id); i>=0?L.splice(i,1):L.push(id); save(); break; }
    case 'addRoomTask': { const inp=$('#rt-'+el.dataset.r); const n=inp.value.trim(); if(!n) return; S.rooms.find(r=>r.id===el.dataset.r).tasks.push({id:uid(),n}); save(); break; }
    case 'delRoomTask': { const r=S.rooms.find(r=>r.id===el.dataset.r); r.tasks=r.tasks.filter(t=>t.id!==id); save(); break; }
    case 'menuCopy': { const k=wkey(today()), pk=dkey(addDays(parseKey(k),-7)); if(!S.menu[pk]){ toast('אין תפריט בשבוע הקודם'); return; } S.menu[k]={...S.menu[pk]}; save(); break; }
    case 'menuClear': ask('לנקות את התפריט של השבוע?','ניקוי',()=>{ delete S.menu[wkey(today())]; save(); }); return;
    case 'shopAdd': { const n=$('#shopIn').value.trim(); if(!n) return; n.split(/[,\n]/).map(s=>s.trim()).filter(Boolean).forEach(x=>S.shopping.unshift({id:uid(),n:x,done:false})); save(); render(); $('#shopIn').focus(); return; }
    case 'shopTog': { const i=S.shopping.find(x=>x.id===id); i.done=!i.done; save(); break; }
    case 'shopStaple': { const i=S.shopping.find(x=>x.id===id); i.staple=!i.staple; save(); break; }
    case 'shopDel': S.shopping=S.shopping.filter(x=>x.id!==id); save(); break;
    case 'shopClear': S.shopping=S.shopping.filter(x=>!x.done||x.staple).map(x=>({...x,done:false})); save(); toast('הרשימה מוכנה לפעם הבאה'); break;
    case 'shopCopy': { const txt=S.shopping.filter(x=>!x.done).map(x=>'• '+x.n).join('\n'); copyText(txt); return; }
    case 'laundry': { const k=wkey(today()); const L=S.laundry[k]=S.laundry[k]||{}; L[v]=!L[v]; save(); break; }
    // biz
    case 'ceo': { const k=wkey(today()); const L=S.ceoDone[k]=S.ceoDone[k]||[]; const i=L.indexOf(+v); i>=0?L.splice(i,1):L.push(+v); save(); break; }
    case 'bizAdd': { const n=$('#bizIn').value.trim(); if(!n) return; S.bizTasks.push({id:uid(),n,done:false}); save(); break; }
    case 'bizTog': { const t=S.bizTasks.find(x=>x.id===id); t.done=!t.done; save(); break; }
    case 'bizDel': S.bizTasks=S.bizTasks.filter(x=>x.id!==id); save(); break;
    case 'moneyAdd': { const amt=parseFloat($('#mAmt').value); if(!amt){ toast('הזיני סכום'); return; } S.money.push({id:uid(),date:dkey(today()),type:$('#mType').value,amount:amt,note:$('#mNote').value.trim()}); save(); toast('נרשם'); break; }
    case 'moneyDel': ask('למחוק את התנועה?','מחיקה',()=>{ S.money=S.money.filter(x=>x.id!==id); save(); }); return;
    case 'cReg': { const c=S.courses.find(x=>x.id===id); c.reg=Math.max(0,c.reg+ +v); save(); break; }
    case 'cCheck': { const c=S.courses.find(x=>x.id===id); const x=c.check.find(y=>y.id===el.dataset.x); x.done=!x.done; save(); break; }
    case 'cAdd': ask('קורס חדש','יצירה',(n)=>{ if(!n) return; S.courses.push({id:uid(),n,date:'',seats:4,reg:0,price:'',check:['קביעת תאריך ומספר מקומות','פוסט ופרסום בסטורי','הודעה לבנות שהתעניינו בעבר','פרסום בסטטוס וואטסאפ','הזמנת חומרים','הכנת חוברת ותעודות','הכנת עמדות לתלמידות'].map(n=>({id:uid(),n,done:false}))}); save(); },'שם הקורס'); return;
    case 'cDel': ask('למחוק את הקורס?','מחיקה',()=>{ S.courses=S.courses.filter(x=>x.id!==id); save(); }); return;
    case 'cCal': { const c=S.courses.find(x=>x.id===id); downloadICS([{s:icsDate(c.date,'09:00'),e:icsDate(c.date,'15:00'),t:c.n}]); return; }
    case 'clAdd': { const n=$('#clN').value.trim(); if(!n){ toast('הזיני שם'); return; } S.clients.unshift({id:uid(),n,p:$('#clP').value.trim(),note:$('#clNote').value.trim(),last:''}); save(); break; }
    case 'clVisit': { const c=S.clients.find(x=>x.id===id); c.last=dkey(today()); save(); toast('עודכן'); break; }
    case 'clDel': ask('למחוק את הלקוחה?','מחיקה',()=>{ S.clients=S.clients.filter(x=>x.id!==id); save(); }); return;
    case 'gStep': { const g=S.goals.find(x=>x.id===id); g.cur=Math.max(0,+g.cur+ +v*(g.unit==='₪'?5:1)); save(); break; }
    case 'gAdd': goalSheet({id:uid(),area:v,n:'',cur:0,target:10,unit:''},true); return;
    case 'gEdit': goalSheet(S.goals.find(x=>x.id===id),false); return;
    case 'gSave': { const g=editing.goal; g.n=$('#gN').value.trim()||'יעד'; g.cur=+$('#gC').value||0; g.target=+$('#gT').value||1; g.unit=$('#gU').value.trim(); if(editing.isNew) S.goals.push(g); save(); closeSheet(); break; }
    case 'gDel': S.goals=S.goals.filter(x=>x.id!==editing.goal.id); save(); closeSheet(); break;
    // content
    case 'cStat': { const c=S.content.find(x=>x.id===id); const i=STATUSES.findIndex(s=>s[0]===c.status); c.status=STATUSES[(i+1)%STATUSES.length][0]; save(); break; }
    case 'cNew': conSheet({id:uid(),t:'',p:PILLARS[0],type:'רילס',date:v.length===10?v:'',status:'idea',note:''},true); return;
    case 'cEdit': conSheet(S.content.find(x=>x.id===id),false); return;
    case 'conSave': { const c=editing.con; c.t=$('#cT').value.trim()||'תוכן'; c.type=$('#cTy').value; c.p=$('#cP').value; c.date=$('#cD').value; c.status=$('#cS').value; c.note=$('#cN').value; if(editing.isNew) S.content.push(c); save(); closeSheet(); break; }
    case 'conDel': S.content=S.content.filter(x=>x.id!==editing.con.id); save(); closeSheet(); break;
    case 'ideaAdd': { const n=$('#ideaIn').value.trim(); if(!n) return; S.content.unshift({id:uid(),t:n,p:'טיפ מקצועי',type:'רילס',date:'',status:'idea',note:''}); save(); break; }
    case 'mMove': { const d=parseKey(UI.month); UI.month=dkey(new Date(d.getFullYear(),d.getMonth()+ +v,1)); break; }
    default: return;
  }
  render();
});
document.addEventListener('change', e=>{
  const el=e.target;
  if(el.dataset.a==='menu'){ const k=wkey(today()); (S.menu[k]=S.menu[k]||{})[el.dataset.d]=el.value; save(); }
  if(el.dataset.a==='cField'){ const c=S.courses.find(x=>x.id===el.dataset.id); c[el.dataset.f]= el.dataset.f==='seats'? +el.value : el.value; save(); render(); }
});
document.addEventListener('keydown', e=>{
  if(e.key!=='Enter') return;
  const map={shopIn:'shopAdd',bizIn:'bizAdd',habIn:'habAdd',ideaIn:'ideaAdd'};
  const a = map[e.target.id] || (e.target.id.startsWith('rt-')?'addRoomTask':null);
  if(a){ e.preventDefault(); const b=e.target.parentElement.querySelector('button'); b && b.click(); }
});
function goalSheet(g,isNew){
  editing={goal:{...g},isNew}; if(!isNew) editing.goal=g;
  openSheet(`<h2 class="serif">${isNew?'יעד חדש':'עריכת יעד'}</h2>
  <label class="f">היעד</label><input class="inp" id="gN" value="${esc(g.n)}">
  <div class="row"><div><label class="f">מצב נוכחי</label><input class="inp" id="gC" type="number" value="${g.cur}"></div><div><label class="f">יעד</label><input class="inp" id="gT" type="number" value="${g.target}"></div></div>
  <label class="f">יחידה</label><input class="inp" id="gU" value="${esc(g.unit)}" placeholder="₪, לקוחות, אימונים…">
  <button class="btn" data-a="gSave">שמירה</button>${isNew?'':'<button class="btn danger" data-a="gDel">מחיקה</button>'}`);
}
function conSheet(c,isNew){
  editing={con:isNew?c:c,isNew};
  openSheet(`<h2 class="serif">${isNew?'תוכן חדש':'עריכת תוכן'}</h2>
  <label class="f">כותרת / רעיון</label><input class="inp" id="cT" value="${esc(c.t)}">
  <div class="row"><div><label class="f">סוג</label><select class="inp" id="cTy">${CTYPES.map(x=>`<option ${c.type===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label class="f">סטטוס</label><select class="inp" id="cS">${STATUSES.map(s=>`<option value="${s[0]}" ${c.status===s[0]?'selected':''}>${s[1]}</option>`).join('')}</select></div></div>
  <label class="f">עמוד תוכן</label><select class="inp" id="cP">${PILLARS.map(x=>`<option ${c.p===x?'selected':''}>${x}</option>`).join('')}</select>
  <label class="f">תאריך פרסום (ריק = בנק רעיונות)</label><input class="inp" type="date" id="cD" value="${c.date}">
  <label class="f">הוק / תסריט / הערות</label><textarea class="inp" id="cN" placeholder="מה נאמר ב-3 השניות הראשונות?">${esc(c.note||'')}</textarea>
  <button class="btn" data-a="conSave">שמירה</button>${isNew?'':'<button class="btn danger" data-a="conDel">מחיקה</button>'}`);
}
function copyText(txt){
  if(navigator.clipboard){ navigator.clipboard.writeText(txt).then(()=>toast('הרשימה הועתקה – אפשר להדביק באתר המשלוחים')).catch(()=>fallbackCopy(txt)); } else fallbackCopy(txt);
}
function fallbackCopy(txt){ const t=document.createElement('textarea'); t.value=txt; document.body.appendChild(t); t.select(); try{document.execCommand('copy'); toast('הועתק');}catch(e){} t.remove(); }

