/* ===== בית ומשפחה (שלב 5) ואישי (שלב 6) =====
   נתוני בריאות והריון נשמרים רק במכשיר הזה ולא עולים לענן. */
'use strict';
const HKEY = 'hashigra-health-v1';
const FREQ = {w:['שבועי',7],'2w':['דו-שבועי',14],m:['חודשי',30]};
Object.assign(UI, { lifeGroup:'home' });
let H = { days:{}, appts:[] };
try{ Object.assign(H, JSON.parse(localStorage.getItem(HKEY)||'{}')); }catch(e){}
const saveH = () => { try{ localStorage.setItem(HKEY, JSON.stringify(H)); }catch(e){ toast('לא הצלחתי לשמור במכשיר'); } };

function lifeMigrate(){
  S.recipes = S.recipes || [];
  S.pantry = S.pantry || [];
  S.partnerTasks = S.partnerTasks || [];
  S.habitVal = S.habitVal || {};
  S.habits.forEach(h=>{ if(h.target==null && /כוסות מים/.test(h.n)){ h.target=8; h.unit='כוסות'; } });
  S.rooms.forEach(r=>r.tasks.forEach(t=>{ t.freq = t.freq || 'w'; }));
}

function rLife(){
  const groups=[['home','הבית והמשפחה'],['me','אני']];
  const segsH=[['clean','ניקיון'],['menu','תפריט'],['recipes','מתכונים'],['shop','קניות'],['pantry','מלאי בבית'],['laundry','כביסה'],['partner','בן הזוג'],['hmoney','הוצאות']];
  const segsM=[['habits','הרגלים'],['health','בריאות והריון'],['goals','מטרות']];
  const segs = UI.lifeGroup==='me' ? segsM : segsH;
  if(!segs.some(s=>s[0]===UI.lifeSeg)) UI.lifeSeg = segs[0][0];
  const body = {clean:hClean2,menu:hMenu2,recipes:hRecipes,shop:hShop,pantry:hPantry,laundry:hLaundry,partner:hPartner,hmoney:()=>{ UI.finWallet='home'; return rFin(); },habits:mHabits2,health:mHealth,goals:()=>goalsView('me')}[UI.lifeSeg]();
  return header('חיים','הבית, המשפחה ואני') +
    `<div class="seg">${groups.map(([k,n])=>`<button class="${UI.lifeGroup===k?'on':''}" data-l="group" data-v="${k}">${n}</button>`).join('')}</div>` + segbar(segs,'lifeSeg') + body;
}

/* ---------- ניקיון לפי תדירות ---------- */
function cleanDue(t){ if(t.freq==='w') return null; const last=t.last?parseKey(t.last):null; const days=FREQ[t.freq][1]; if(!last) return 0; return Math.round(days-(parseKey(dkey(today()))-last)/864e5); }
function hClean2(){
  const k = wkey(today()), done = S.cleanDone[k]||[], tday = today().getDay();
  const wk = S.rooms.flatMap(r=>r.tasks.filter(t=>t.freq==='w')), dn = wk.filter(t=>done.includes(t.id)).length;
  const dueSoon = S.rooms.flatMap(r=>r.tasks.filter(t=>t.freq!=='w' && cleanDue(t)<=0).map(t=>({r,t})));
  return `<div class="card compact"><h3>הניקיון השבוע <small>${dn}/${wk.length}</small></h3><div class="bar"><i style="width:${wk.length?dn*100/wk.length:0}%"></i></div>
    <div class="muted tiny" style="margin-top:8px">15 דקות ביום, חדר אחד ביום. משימות שבועיות מתאפסות בכל יום ראשון.</div></div>
  ${dueSoon.length?`<div class="card compact"><h3>הגיע הזמן <small>${dueSoon.length}</small></h3>${dueSoon.map(({r,t})=>`<div class="li"><button class="chk" data-l="cleanF" data-v="${t.id}"></button><div class="tx">${esc(t.n)}<div class="muted tiny">${esc(r.n)} · ${FREQ[t.freq][0]}${t.last?' · אחרון '+t.last.split('-').reverse().slice(0,2).join('.'):''}</div></div></div>`).join('')}</div>`:''}
  ${S.rooms.map(r=>`<div class="card compact" style="${r.day===tday?'border-color:var(--base-d)':''}"><h3>${esc(r.n)} <small>${r.day!=null?'יום '+DAYS[r.day]:''}${r.day===tday?' · היום':''}</small></h3>
    ${r.tasks.map(t=>{ const isW=t.freq==='w', on=isW?done.includes(t.id):(cleanDue(t)>0);
      return `<div class="li ${on&&isW?'done':''}"><button class="chk ${on?'on':''}" ${isW?`data-a="clean" data-id="${t.id}"`:`data-l="cleanF" data-v="${t.id}"`}></button><div class="tx">${esc(t.n)}${isW?'':`<div class="muted tiny">${FREQ[t.freq][0]} · ${cleanDue(t)>0?'בעוד '+cleanDue(t)+' ימים':'הגיע הזמן'}</div>`}</div><button class="del" data-a="delRoomTask" data-r="${r.id}" data-id="${t.id}">×</button></div>`; }).join('')}
    <div class="addrow"><input class="inp" placeholder="משימה חדשה בחדר" id="rt-${r.id}"><select class="inp" id="rf-${r.id}" style="flex:0 0 96px">${Object.entries(FREQ).map(([k,[n]])=>`<option value="${k}">${n}</option>`).join('')}</select><button data-l="addRT" data-v="${r.id}">+</button></div></div>`).join('')}`;
}

/* ---------- תפריט, מתכונים וקניות ---------- */
function hMenu2(){
  const k = wkey(today()), m = S.menu[k]||{}, mr = (S.menuR||{})[k]||{};
  const cookDays=[0,2,4];
  return `<div class="card compact"><h3>תפריט השבוע <small>בישול: א׳ · ג׳ · ה׳</small></h3>
  ${[0,1,2,3,4,5,6].map(d=>`<label class="f">${DAYS[d]} ${cookDays.includes(d)?'· יום בישול 🍲':d===6?'· שבת':''}</label>
    <div class="row" style="gap:6px"><select class="inp" data-l="menuR" data-d="${d}" style="flex:0 0 42%"><option value="">מתכון…</option>${S.recipes.map(r=>`<option value="${r.id}" ${mr[d]===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select>
    <input class="inp" data-a="menu" data-d="${d}" value="${esc(m[d]||'')}" placeholder="${cookDays.includes(d)?'מה מבשלים?':'שאריות / בחוץ'}"></div>`).join('')}
  <button class="btn" data-l="menuShop">הוספת המצרכים לרשימת הקניות</button>
  <div class="btns"><button class="btn ghost" data-a="menuCopy">העתקה מהשבוע הקודם</button><button class="btn ghost" data-a="menuClear">ניקוי</button></div></div>`;
}
function hRecipes(){
  return S.recipes.map(r=>`<div class="card compact" data-l="recEdit" data-v="${r.id}" style="cursor:pointer"><h3>${esc(r.name)} <small>${r.ingredients.length} מצרכים</small></h3>${r.tags?`<div class="muted tiny">${esc(r.tags)}</div>`:''}</div>`).join('')||'<div class="empty">עוד אין מתכונים. מתכון שנשמר כאן נבחר בתפריט, והמצרכים שלו עוברים לקניות בלחיצה.</div>' +
    `<button class="btn" data-l="recEdit" data-v="">+ מתכון</button>`;
}
function recipeSheet(id){
  const r = S.recipes.find(x=>x.id===id) || {id:'',name:'',ingredients:[],tags:'',note:''}; editing={recipe:r.id};
  openSheet(`<h2 class="serif">${r.id?'עריכת מתכון':'מתכון חדש'}</h2>
  <label class="f">שם</label><input class="inp" id="reN" value="${esc(r.name)}" placeholder="למשל: עוף בתנור עם תפוחי אדמה">
  <label class="f">מצרכים (שורה לכל מצרך)</label><textarea class="inp" id="reI" style="min-height:130px">${esc(r.ingredients.join('\n'))}</textarea>
  <label class="f">תגיות</label><input class="inp" id="reT" value="${esc(r.tags)}" placeholder="למשל: מהיר, לשבת, הילדים אוהבים">
  <label class="f">הוראות / הערות</label><textarea class="inp" id="reO">${esc(r.note||'')}</textarea>
  <button class="btn" data-l="recSave">שמירה</button>${r.id?'<button class="btn danger" data-l="recDel">מחיקה</button>':''}`);
}
function addToShop(names){
  let n=0; const have = new Set(S.shopping.filter(i=>!i.done).map(i=>i.n.trim()));
  names.map(x=>x.trim()).filter(Boolean).forEach(x=>{ if(!have.has(x)){ S.shopping.unshift({id:uid(),n:x,done:false}); have.add(x); n++; } });
  save(); return n;
}
function hPantry(){
  return `<div class="banner">מוצרים שתמיד צריך בבית. כשמשהו נגמר, לחיצה אחת מוסיפה אותו לרשימת הקניות.</div>
  <div class="card compact">${S.pantry.map(p=>`<div class="li"><div class="tx">${esc(p.n)}</div><button class="pill ${p.out?'onp':''}" data-l="pOut" data-v="${p.id}">${p.out?'נגמר ✓':'נגמר'}</button><button class="del" data-l="pDel" data-v="${p.id}">×</button></div>`).join('')||'<div class="empty">הרשימה ריקה</div>'}
  <div class="addrow"><input class="inp" id="pIn" placeholder="מוצר (למשל: חיתולים, מגבונים)"><button data-l="pAdd">+</button></div></div>`;
}

/* ---------- בן הזוג ---------- */
function hPartner(){
  const open = S.partnerTasks.filter(t=>!t.done), dn = S.partnerTasks.filter(t=>t.done).slice(-5);
  return `<div class="banner">משימות שהעברת לבן הזוג. כפתור השליחה פותח וואטסאפ עם הרשימה, ואת רק לוחצת שליחה.</div>
  <div class="card compact">${open.map(t=>`<div class="li"><button class="chk" data-l="ptTog" data-v="${t.id}"></button><div class="tx">${esc(t.n)}${t.date?`<div class="muted tiny">עד ${t.date.split('-').reverse().slice(0,2).join('.')}</div>`:''}</div><button class="del" data-l="ptDel" data-v="${t.id}">×</button></div>`).join('')||'<div class="empty">אין משימות פתוחות</div>'}
  <div class="addrow"><input class="inp" id="ptIn" placeholder="למשל: לתלות כביסה, לקנות חלב"><input class="inp" type="date" id="ptD" style="flex:0 0 130px"><button data-l="ptAdd">+</button></div>
  ${open.length?`<button class="btn" data-l="ptSend">שליחת הרשימה בוואטסאפ</button>`:''}</div>
  ${dn.length?`<div class="sec-t">בוצעו לאחרונה</div><div class="card compact">${dn.map(t=>`<div class="li done"><div class="tx">${esc(t.n)}</div></div>`).join('')}</div>`:''}
  <label class="f">הטלפון שלו (לשליחה ישירה, לא חובה)</label><input class="inp" id="ptPh" type="tel" value="${esc(S.settings2.partnerPhone||'')}">`;
}

/* ---------- הרגלים כמותיים ---------- */
function hv(dk,id){ return +(((S.habitVal||{})[dk]||{})[id]||0); }
function habitDone(dk,h){ return h.target ? hv(dk,h.id) >= +h.target : (S.habitLog[dk]||[]).includes(h.id); }
function mHabits2(){
  const ws = weekStart(today()), tk = dkey(today());
  let tot=0, on=0;
  const rows = S.habits.map(h=>{
    let cells=''; for(let d=0; d<7; d++){ const dk=dkey(addDays(ws,d)), v=habitDone(dk,h); if(dk<=tk){tot++; if(v)on++;}
      cells += h.target ? `<div class="dot q ${v?'on':''} ${dk===tk?'tdy':''}">${hv(dk,h.id)||''}</div>` : `<button class="dot ${v?'on':''} ${dk===tk?'tdy':''}" data-a="habit" data-d="${dk}" data-id="${h.id}"></button>`; }
    return `<div class="nm">${esc(h.n)}${h.target?`<div class="hq"><button class="pill" data-l="hq" data-v="${h.id}" data-d="-1">−</button><b>${hv(tk,h.id)}/${h.target}</b><button class="pill" data-l="hq" data-v="${h.id}" data-d="1">+</button></div>`:''}</div>${cells}`;
  }).join('');
  return `<div class="card compact"><h3>השבוע <small>${tot?Math.round(on*100/tot):0}% עקביות</small></h3><div class="hg"><div></div>${DSHORT.map(x=>`<div class="hd">${x}</div>`).join('')}${rows}</div></div>
  <div class="card compact"><h3>ההרגלים שלי</h3>${S.habits.map(h=>`<div class="li"><div class="tx">${esc(h.n)}<div class="muted tiny">${h.target?`יעד יומי: ${h.target} ${esc(h.unit||'')}`:'כן / לא'}</div></div><button class="pill" data-l="hTarget" data-v="${h.id}">יעד</button><button class="del" data-a="habDel" data-id="${h.id}">×</button></div>`).join('')}
  <div class="addrow"><input class="inp" id="habIn" placeholder="הרגל חדש"><button data-a="habAdd">+</button></div></div>`;
}

/* ---------- בריאות והריון (במכשיר בלבד) ---------- */
function hDay(dk){ return H.days[dk] || (H.days[dk]={}); }
function mHealth(){
  const tk = dkey(today()), d = H.days[tk]||{}, w = pregWeek();
  const daysLeft = S.due ? Math.round((parseKey(S.due)-parseKey(tk))/864e5) : null;
  const tri = w ? (w<14?'ראשון':w<28?'שני':'שלישי') : '';
  const scale = (key,lbl,icons) => `<div class="li"><div class="tx">${lbl}</div>${[1,2,3,4,5].map(n=>`<button class="pill ${+d[key]===n?'onp':''}" data-l="hs" data-k="${key}" data-v="${n}">${icons?icons[n-1]:n}</button>`).join('')}</div>`;
  const last7 = [...Array(7)].map((_,i)=>dkey(addDays(today(),-6+i)));
  const appts = H.appts.filter(a=>a.date>=tk).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return `<div class="banner">🔒 כל מה שבמסך הזה נשמר רק במכשיר הזה, ולא עולה לענן ולא מסתנכרן. כדאי לכלול אותו בגיבוי.</div>
  ${w?`<div class="card compact"><div class="hero" style="gap:14px"><div class="serif" style="font-size:34px">${w}</div><div><div>שבוע ${w} · שליש ${tri}</div><div class="muted tiny">${daysLeft!=null?`${daysLeft} ימים לתאריך המשוער`:''}</div></div></div></div>`:''}
  <div class="card compact"><h3>היום</h3>
    ${scale('energy','אנרגיה',['😴','😕','🙂','😊','⚡'])}${scale('mood','מצב רוח',['☁️','🌥','⛅','🌤','☀️'])}
    <div class="li"><div class="tx">שינה (שעות)</div><input class="inp" type="number" step="0.5" style="flex:0 0 90px;margin:0" data-l="hn" data-k="sleep" value="${d.sleep||''}"></div>
    <div class="li"><div class="tx">צעדים</div><input class="inp" type="number" style="flex:0 0 110px;margin:0" data-l="hn" data-k="steps" value="${d.steps||''}"></div>
    <div class="li"><div class="tx">אימון / הליכה (דקות)</div><input class="inp" type="number" style="flex:0 0 90px;margin:0" data-l="hn" data-k="workout" value="${d.workout||''}"></div>
    <div class="muted tiny" style="margin-top:6px">אפליקציה מהדפדפן לא יכולה לקרוא צעדים מאפליקציית הבריאות של האייפון, ולכן מזינים אותם ידנית.</div></div>
  <div class="card compact"><h3>7 הימים האחרונים</h3><div class="hg" style="grid-template-columns:1fr repeat(7,30px)"><div></div>${last7.map(x=>`<div class="hd">${DSHORT[parseKey(x).getDay()]}</div>`).join('')}
    ${[['energy','אנרגיה'],['mood','מצב רוח'],['sleep','שינה']].map(([k,n])=>`<div class="nm">${n}</div>${last7.map(x=>`<div class="dot q ${(H.days[x]||{})[k]?'on':''}">${(H.days[x]||{})[k]||''}</div>`).join('')}`).join('')}</div></div>
  <div class="card compact"><h3>תורים ובדיקות</h3>${appts.map(a=>`<div class="li"><div class="tx">${esc(a.title)}<div class="muted tiny">${a.date.split('-').reverse().join('.')}${a.time?' · '+a.time:''}</div></div><button class="pill" data-l="apIcs" data-v="${a.id}">ליומן הטלפון</button><button class="del" data-l="apDel" data-v="${a.id}">×</button></div>`).join('')||'<div class="empty">אין תורים קרובים</div>'}
    <input class="inp" id="apT" placeholder="מה התור?"><div class="row"><input class="inp" type="date" id="apD"><input class="inp" type="time" id="apH"></div><button class="btn ghost" data-l="apAdd">+ תור</button>
    <div class="muted tiny">ביומן האפליקציה התור מופיע רק כ"תור אישי", בלי הפרטים.</div></div>`;
}
/* עומס לפי אנרגיה: ביום עייף, הצעה להזיז משימות לא הכרחיות למחר */
const SOFT = ['home','content','health','errands','food'];
function lightCandidates(){ const tk=dkey(today()), nm=nowMin(); return tasksOn(tk).filter(t=>!t.done && !t.star && SOFT.includes(t.cat) && t2m(t.start)>=nm); }
function energyCard(){
  const tk = dkey(today()), e = +(H.days[tk]||{}).energy||0;
  if(!e) return `<div class="card compact"><h3>איך האנרגיה היום?</h3><div class="li">${[1,2,3,4,5].map((n,i)=>`<button class="pill" data-l="hs" data-k="energy" data-v="${n}">${['😴','😕','🙂','😊','⚡'][i]}</button>`).join('')}</div><div class="muted tiny">נשמר רק במכשיר הזה.</div></div>`;
  const c = lightCandidates();
  if(e<=2 && c.length) return `<div class="card compact" style="background:var(--beige);border:0"><h3>יום של אנרגיה נמוכה 🤍</h3><div class="muted tiny" style="margin-bottom:8px">אפשר להעביר למחר ${c.length} משימות שאינן הכרחיות (${c.slice(0,3).map(t=>esc(t.title)).join(', ')}${c.length>3?'…':''}). לקוחות, ילדים ומשימות מסומנות בכוכב נשארות.</div><button class="btn" data-l="lighten">להקל על היום</button></div>`;
  return '';
}
function extraInbox(){
  const out=[], tk=dkey(today());
  lowStock().forEach(i=>out.push({ico:'📦',txt:`חסר במלאי: ${i.name}`,sub:`נשארו ${i.qty}`,act:'data-l="goStock"',btn:'הזמנה'}));
  S.money.filter(x=>!isPaid(x) && x.type==='in' && x.date<tk).forEach(x=>out.push({ico:'💸',txt:`תשלום שלא התקבל: ${ils(x.amount)}`,sub:x.note||'',act:`data-f="edit" data-v="${x.id}"`,btn:'פתיחה'}));
  S.money.filter(x=>!isPaid(x) && x.type==='out' && x.date<=tk).forEach(x=>out.push({ico:'🧾',txt:`לתשלום: ${x.note||x.cat} ${ils(x.amount)}`,sub:'הוצאה קבועה',act:`data-f="markPaid" data-v="${x.id}"`,btn:'שולם'}));
  H.appts.filter(a=>a.date>=tk && (parseKey(a.date)-parseKey(tk))/864e5<=3).forEach(a=>out.push({ico:'🩺',txt:`תור: ${a.title}`,sub:a.date.split('-').reverse().join('.')+(a.time?' · '+a.time:''),act:'data-l="goHealth"',btn:'פתיחה'}));
  S.rooms.flatMap(r=>r.tasks).filter(t=>t.freq!=='w' && cleanDue(t)<=0).slice(0,2).forEach(t=>out.push({ico:'🧽',txt:`ניקיון: ${t.n}`,sub:FREQ[t.freq][0],act:`data-l="cleanF" data-v="${t.id}"`,btn:'בוצע'}));
  return out;
}

/* ---------- אירועים ---------- */
document.addEventListener('change', e=>{
  const el=e.target;
  if(el.dataset.l==='menuR'){ const k=wkey(today()); S.menuR=S.menuR||{}; (S.menuR[k]=S.menuR[k]||{})[el.dataset.d]=el.value; const r=S.recipes.find(x=>x.id===el.value); if(r){ (S.menu[k]=S.menu[k]||{})[el.dataset.d]=r.name; } save(); render(); }
  if(el.dataset.l==='hn'){ hDay(dkey(today()))[el.dataset.k]=el.value?+el.value:''; saveH(); }
  if(el.id==='ptPh'){ S.settings2.partnerPhone=el.value.trim(); save(); }
});
document.addEventListener('click', e=>{
  const el = e.target.closest('[data-l]'); if(!el || el.tagName==='SELECT' || el.tagName==='INPUT') return;
  const l = el.dataset.l, v = el.dataset.v;
  switch(l){
    case 'group': UI.lifeGroup=v; UI.lifeSeg = v==='me'?'habits':'clean'; break;
    case 'cleanF': { const t=S.rooms.flatMap(r=>r.tasks).find(x=>x.id===v); t.last = cleanDue(t)>0 ? '' : dkey(today()); save(); break; }
    case 'addRT': { const n=$('#rt-'+v).value.trim(); if(!n) return; S.rooms.find(r=>r.id===v).tasks.push({id:uid(),n,freq:$('#rf-'+v).value}); save(); break; }
    case 'menuShop': { const k=wkey(today()), mr=(S.menuR||{})[k]||{}; const ing=Object.values(mr).map(id=>S.recipes.find(r=>r.id===id)).filter(Boolean).flatMap(r=>r.ingredients);
      if(!ing.length){ toast('בחרי מתכונים לימים בתפריט'); return; } const n=addToShop(ing); toast(n?`נוספו ${n} מצרכים לקניות`:'כל המצרכים כבר ברשימה'); return; }
    case 'recEdit': recipeSheet(v); return;
    case 'recSave': { const name=$('#reN').value.trim(); if(!name){ toast('כתבי שם'); return; } const data={name,ingredients:$('#reI').value.split('\n').map(s=>s.trim()).filter(Boolean),tags:$('#reT').value.trim(),note:$('#reO').value.trim()};
      if(editing.recipe) Object.assign(S.recipes.find(r=>r.id===editing.recipe),data); else S.recipes.push({id:uid(),...data}); save(); closeSheet(); break; }
    case 'recDel': ask('למחוק את המתכון?','מחיקה',()=>{ S.recipes=S.recipes.filter(r=>r.id!==editing.recipe); save(); }); return;
    case 'pAdd': { const n=$('#pIn').value.trim(); if(!n) return; S.pantry.push({id:uid(),n,out:false}); save(); break; }
    case 'pDel': S.pantry=S.pantry.filter(p=>p.id!==v); save(); break;
    case 'pOut': { const p=S.pantry.find(x=>x.id===v); p.out=!p.out; if(p.out){ addToShop([p.n]); toast('נוסף לקניות'); } save(); break; }
    case 'ptAdd': { const n=$('#ptIn').value.trim(); if(!n) return; S.partnerTasks.push({id:uid(),n,date:$('#ptD').value,done:false}); save(); break; }
    case 'ptTog': { const t=S.partnerTasks.find(x=>x.id===v); t.done=!t.done; save(); break; }
    case 'ptDel': S.partnerTasks=S.partnerTasks.filter(x=>x.id!==v); save(); break;
    case 'ptSend': { const open=S.partnerTasks.filter(t=>!t.done); const msg='היי 🤍 מה שנשאר לנו:\n'+open.map(t=>`• ${t.n}${t.date?' (עד '+t.date.split('-').reverse().slice(0,2).join('.')+')':''}`).join('\n');
      const ph=S.settings2.partnerPhone; window.open(`https://wa.me/${ph?waNum(ph):''}?text=${encodeURIComponent(msg)}`,'_blank'); return; }
    case 'hq': { const tk=dkey(today()); S.habitVal[tk]=S.habitVal[tk]||{}; S.habitVal[tk][v]=Math.max(0,hv(tk,v)+ +el.dataset.d); save(); break; }
    case 'hTarget': { const h=S.habits.find(x=>x.id===v); ask(`יעד יומי ל"${h.n}" (מספר, או ריק להרגל של כן/לא)`,'שמירה',n=>{ const x=parseFloat(n); if(x>0){ h.target=x; h.unit=h.unit||''; } else { delete h.target; } save(); },h.target?String(h.target):''); return; }
    case 'hs': hDay(dkey(today()))[el.dataset.k]=+v; saveH(); break;
    case 'apAdd': { const t=$('#apT').value.trim(), d=$('#apD').value; if(!t||!d){ toast('חסר מה התור או תאריך'); return; } const a={id:uid(),title:t,date:d,time:$('#apH').value}; H.appts.push(a); saveH();
      if(a.time && parseKey(d).getDay()!==6){ const s=a.time, e2=m2t(Math.min(t2m(s)+60,23*60+45)); getWeek(wkey(parseKey(d))).push({id:uid(),title:'תור אישי',cat:'errands',day:parseKey(d).getDay(),start:s,end:e2,note:'',done:false,star:false,edited:true,link:{kind:'appt',id:a.id}}); save(); }
      toast('נוסף'); break; }
    case 'apDel': { H.appts=H.appts.filter(a=>a.id!==v); saveH(); Object.keys(S.weeks).forEach(k=>{ S.weeks[k]=S.weeks[k].filter(t=>!(t.link&&t.link.kind==='appt'&&t.link.id===v)); }); save(); break; }
    case 'apIcs': { const a=H.appts.find(x=>x.id===v); const s=a.time||'09:00'; downloadICS([{s:icsDate(a.date,s),e:icsDate(a.date,m2t(t2m(s)+60)),t:a.title}]); return; }
    case 'lighten': { const tm=dkey(addDays(today(),1)); const c=lightCandidates(); c.forEach(t=>{ const f=findTask(t.id); if(f) moveTask(f.t,f.wk,tm); }); save(); toast(`${c.length} משימות עברו למחר. מגיע לך יום רך 🤍`); break; }
    case 'goStock': closeSheet(); UI.tab='biz'; UI.bizSeg='stock'; break;
    case 'goHealth': closeSheet(); UI.tab='life'; UI.lifeGroup='me'; UI.lifeSeg='health'; break;
    default: return;
  }
  render();
});
