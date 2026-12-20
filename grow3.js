/* ===== גרסה 3 · בינה עסקית: תפוסה, שימור, צמיחה, יועצת, יעדים, סימולטור וסקירות =====
   הכול מחושב מהנתונים שבאפליקציה לפי חוקים וחישובים גלויים. אין כאן מודל AI ואין הערכות שלא מבוססות על נתון. */
'use strict';
Object.assign(UI, { gSeg:'advisor', gMonth: todayKey().slice(0,7), clF:'all', sim:{appts:0,courses:0,svc:'',pct:0,ret:0} });

/* ================= זמינות ותפוסה ================= */
function workDayWindows(dk){
  const d = parseKey(dk), W = S.work && S.work.days[d.getDay()];
  if(!W || !W.on) return [];
  const ov = S.overrides[dk];
  if(ov && isNoWork(ov)) return [];
  if(!ov && typeof hebInfo==='function'){ const hi=hebInfo(dk); if(hi && hi.chag) return []; }
  let wins = [[t2m(W.start), t2m(W.end)]];
  if(ov && ov.workEnd) wins = [[wins[0][0], Math.min(wins[0][1], t2m(ov.workEnd))]];
  (W.breaks||[]).forEach(b=>{ wins = subtractWin(wins, [t2m(b.s), t2m(b.e)]); });
  return wins.filter(([a,b])=>b-a>0);
}
function subtractWin(wins, [bs,be]){ const out=[]; wins.forEach(([s,e])=>{ if(be<=s||bs>=e){ out.push([s,e]); return; } if(bs>s) out.push([s,bs]); if(be<e) out.push([be,e]); }); return out; }
function busyIntervals(dk, withGap){
  const g = withGap ? (+S.work.gap||0) : 0, L = [];
  (S.appts||[]).forEach(a=>{ if(a.date===dk && (a.status==='booked'||a.status==='done')) L.push([t2m(a.start), t2m(a.end)+g]); });
  (S.courses||[]).forEach(c=>{ if(c.status==='cancelled') return; (c.sessions||[]).forEach(s=>{ if(s.date===dk) L.push([t2m(s.start), t2m(s.end)+g]); }); });
  const wk = S.weeks[wkey(parseKey(dk))], day = parseKey(dk).getDay();
  if(wk) wk.forEach(t=>{ if(t.day!==day || isSlot(t) || t.fromType || (t.tplId && !t.edited)) return; L.push([t2m(t.start), t2m(t.end)]); });
  return L;
}
function freeWin(dk, fromNow){
  let wins = workDayWindows(dk);
  busyIntervals(dk, true).forEach(b=>{ wins = subtractWin(wins, b); });
  if(fromNow!==false && dk===todayKey()){ const n = Math.ceil(nowMin()/5)*5; wins = wins.map(([s,e])=>[Math.max(s,n),e]).filter(([s,e])=>e>s); }
  if(dk<todayKey()) return [];
  return wins;
}
function slotStarts(wins, dur){ const g=+S.work.gap||0, out=[]; wins.forEach(([s,e])=>{ let t=s; while(t+dur<=e){ out.push(t); t+=dur+g; } }); return out; }
function capMin(dk){ return sum(workDayWindows(dk), w=>w[1]-w[0]); }
function bookedMin(dk){
  const wins = workDayWindows(dk); if(!wins.length) return 0;
  const ov = (a,b)=>Math.max(0, Math.min(a[1],b[1])-Math.max(a[0],b[0]));
  return Math.min(capMin(dk), sum(busyIntervals(dk,false).filter((x,i,arr)=>true), b=>sum(wins, w=>ov(w,b))));
}
function typicalDur(){
  const from = dkey(addDays(today(),-120));
  const L = (S.appts||[]).filter(a=>a.date>=from && a.status!=='cancelled').map(apMin).filter(m=>m>=20);
  return L.length>=5 ? Math.round(median(L)/5)*5 : 70;
}
function priceStats(){
  const from = dkey(addDays(today(),-150));
  const P = (S.appts||[]).filter(a=>a.date>=from && a.status==='done' && apPrice(a)!=null).map(apPrice);
  if(P.length>=5) return {n:P.length, avg:sum(P)/P.length, lo:quant(P,.25), hi:quant(P,.75), src:'actual'};
  const M = svcMain().filter(p=>p.cat!=='אחר');
  const lows = M.map(p=>+p.price||0).filter(Boolean), highs = M.map(p=>+(p.priceMax||p.price)||0).filter(Boolean);
  if(!lows.length) return {n:0, avg:0, lo:0, hi:0, src:'none'};
  const lo = Math.min(...lows), hi = median(highs);
  return {n:0, avg:(lo+hi)/2, lo, hi, src:'list'};
}
function daysIn(from, to){ const out=[]; let d=parseKey(from); const e=parseKey(to); while(d<=e && out.length<400){ out.push(dkey(d)); d=addDays(d,1); } return out; }
function capacityRange(from, to){
  const dur = typicalDur(); let cap=0, booked=0, slots=0, workDays=0; const days=[];
  daysIn(from,to).forEach(dk=>{ const c=capMin(dk); if(!c) return; workDays++; cap+=c; booked+=bookedMin(dk);
    const st = slotStarts(freeWin(dk,true), dur); slots += st.length; if(st.length) days.push({dk, slots:st}); });
  return {cap, booked, occ: cap?Math.round(booked*100/cap):0, slots, workDays, days, dur};
}
function workDaysLeft(to){
  const tk = todayKey(); let n=0;
  daysIn(tk,to).forEach(dk=>{ const w=workDayWindows(dk); if(!w.length) return; if(dk===tk && nowMin() >= w[w.length-1][1]) return; n++; });
  return n;
}

/* ================= כסף ופעילות בתקופה ================= */
function incomeKind(x){
  const k = x.link && x.link.kind;
  if(k==='appt' || k==='client') return 'treat';
  if(k==='course' || k==='student') return 'course';
  if(x.cat==='טיפולים') return 'treat';
  if(x.cat==='קורסים' || x.cat==='מקדמות קורס') return 'course';
  return 'other';
}
function periodStats(from, to){
  const tk = todayKey();
  const M = S.money.filter(x=>x.date>=from && x.date<=to && (x.wallet||'biz')==='biz' && isPaid(x));
  const IN = M.filter(x=>x.type==='in'), OUT = M.filter(x=>x.type==='out');
  const inc = sum(IN,x=>x.amount), exp = sum(OUT,x=>x.amount);
  const incTreat = sum(IN.filter(x=>incomeKind(x)==='treat'),x=>x.amount), incCourse = sum(IN.filter(x=>incomeKind(x)==='course'),x=>x.amount);
  const A = (S.appts||[]).filter(a=>a.date>=from && a.date<=to);
  const done = A.filter(a=>a.status==='done');
  const legacy = S.money.filter(x=>x.type==='in' && x.link && x.link.kind==='client' && x.date>=from && x.date<=to);
  const visitsSet = new Set(done.map(a=>a.clientId+'@'+a.date).concat(legacy.map(x=>x.link.id+'@'+x.date)));
  const clients = new Set([...visitsSet].map(k=>k.split('@')[0]));
  let newC = 0; clients.forEach(id=>{ const c=clientById(id); if(!c) return; const v=clientVisits(c); if(v.length && v[0].date>=from && v[0].date<=to) newC++; });
  const hours = sum(done, apMin)/60;
  const apIncome = sum(IN.filter(x=>x.link && x.link.kind==='appt'), x=>x.amount);
  const priced = done.filter(a=>apPrice(a)!=null);
  const cap = capacityPast(from, to);
  const byService = {}, byMethod = {}, byExp = {};
  IN.forEach(x=>{ byMethod[x.method||'לא צוין'] = (byMethod[x.method||'לא צוין']||0) + +x.amount;
    if(incomeKind(x)!=='treat') return; const a = x.link && x.link.kind==='appt' ? apById(x.link.id) : null;
    const k = a ? (a.service||'טיפול') : 'טיפולים (רישום ידני)'; byService[k]=(byService[k]||0)+ +x.amount; });
  OUT.forEach(x=>{ byExp[x.cat||'אחר']=(byExp[x.cat||'אחר']||0)+ +x.amount; });
  const coursesSold = (S.courses||[]).filter(c=>{ if(!c.student || c.status==='cancelled') return false; const p=S.money.filter(x=>x.link && (x.link.kind==='course'||x.link.kind==='student') && x.link.id===c.id && x.type==='in' && isPaid(x)).map(x=>x.date).sort(); return p.length && p[0]>=from && p[0]<=to; }).length;
  const leads = (typeof C!=='undefined' && C.leads) ? C.leads.filter(l=>{ const d=String(l.created_at||'').slice(0,10); return d>=from && d<=to; }) : null;
  return { from, to, inc, exp, net:inc-exp, incTreat, incCourse, incOther:inc-incTreat-incCourse,
    treatments: done.length + legacy.length, apptDone: done.length, clients: clients.size, newClients:newC, returning: Math.max(0,clients.size-newC),
    cancels: A.filter(a=>a.status==='cancelled').length, noshows: A.filter(a=>a.status==='noshow').length, apptsAll: A.length,
    hours, perHour: hours>=1 ? apIncome/hours : null, avgTreat: priced.length ? sum(priced,apPrice)/priced.length : (done.length+legacy.length ? incTreat/(done.length+legacy.length) : null),
    occ: cap.occ, capH: cap.cap/60, bookedH: cap.booked/60, byService, byMethod, byExp, coursesSold,
    leads: leads ? leads.length : null, leadsWon: leads ? leads.filter(l=>['deposit','registered'].includes(l.status)).length : null,
    posted: (S.content||[]).filter(c=>c.status==='pub' && c.date && c.date>=from && c.date<=to).length };
}
function capacityPast(from, to){ let cap=0, booked=0; daysIn(from,to).forEach(dk=>{ const c=capMin(dk); if(!c) return; cap+=c; booked+=bookedMin(dk); }); return {cap, booked, occ:cap?Math.round(booked*100/cap):0}; }
function expectedIn(from, to){
  const tk = todayKey(); let lo=0, hi=0, n=0; const s = from>tk?from:tk;
  (S.appts||[]).forEach(a=>{ if(a.status!=='booked' || a.date<s || a.date>to) return; const [x,y]=apRange(a); lo+=x; hi+=y; n++; });
  let course = 0; (S.courses||[]).forEach(c=>{ const b=courseBalance(c); if(!b) return; if(c.sessions.some(z=>z.date>=s && z.date<=to)) course+=b; });
  return {lo:lo+course, hi:hi+course, appts:n, apLo:lo, apHi:hi, course};
}
function debtsList(){
  const tk = todayKey(), out=[];
  S.money.filter(x=>x.type==='in' && !isPaid(x) && (x.wallet||'biz')==='biz' && x.date<=tk).forEach(x=>{
    const a = x.link && x.link.kind==='appt' ? apById(x.link.id) : null;
    out.push({kind:a?'appt':'tx', id:a?a.id:x.id, name:a?a.name:(x.note||x.cat), sub:a?`${a.service} · ${dm(a.date)}`:dm(x.date), amount:+x.amount, phone:a?a.phone:''}); });
  (S.courses||[]).forEach(c=>{ const b=courseBalance(c); if(!b) return; const next=courseNextSession(c); if(next && next.date>dkey(addDays(today(),7))) return;
    out.push({kind:'course', id:c.id, name:c.student, sub:`יתרת קורס · ${c.type}${next?' · מפגש '+dm(next.date):''}`, amount:b, phone:c.phone}); });
  return out;
}
function monthRange(ym){ const [y,m]=ym.split('-').map(Number); return [`${ym}-01`, dkey(new Date(y,m,0))]; }
function shiftYm(ym, n){ const [y,m]=ym.split('-').map(Number); const d=new Date(y,m-1+n,1); return dkey(d).slice(0,7); }
const ymLabel = ym => parseKey(ym+'-01').toLocaleDateString('he-IL',{month:'long',year:'numeric'});
const ymShort = ym => parseKey(ym+'-01').toLocaleDateString('he-IL',{month:'short'});
function periodBounds(period, ref){
  const d = parseKey(ref||todayKey()), y=d.getFullYear(), m=d.getMonth();
  if(period==='year') return [`${y}-01-01`,`${y}-12-31`,`שנת ${y}`];
  if(period==='quarter'){ const q=Math.floor(m/3); return [dkey(new Date(y,q*3,1)), dkey(new Date(y,q*3+3,0)), `רבעון ${q+1} · ${y}`]; }
  return [dkey(new Date(y,m,1)), dkey(new Date(y,m+1,0)), d.toLocaleDateString('he-IL',{month:'long',year:'numeric'})];
}

/* ================= לקוחות ושימור ================= */
const CL_ST = {booked:['יש תור קבוע','st-b'], active:['פעילה','st-a'], soon:['מתקרבת למועד','st-s'], late:['באיחור','st-l'], risk:['בסיכון לעזיבה','st-r'], lost:['לא פעילה','st-x'], none:['עוד בלי ביקור','st-n']};
function clientIv(c, v){
  if(v.length>=3){ const g=[]; for(let i=1;i<v.length;i++) g.push(daysBetween(v[i-1].date, v[i].date)); const m=median(g.filter(x=>x>=7)); if(m) return Math.round(m); }
  const last = v[v.length-1], a = last && last.ap ? apById(last.ap) : null, p = a && svcById(a.serviceId);
  return (p && +p.interval) || +S.bizCfg.defaultInterval || 21;
}
function clientInfo(c){
  const v = clientVisits(c), next = clientNext(c), tk = todayKey();
  if(!v.length) return {c, v, state: next?'booked':'none', next};
  const last = v[v.length-1].date, iv = clientIv(c,v), days = daysBetween(last, tk), due = dkey(addDays(parseKey(last), iv));
  let state = days < iv-5 ? 'active' : days <= iv ? 'soon' : days <= iv*1.6 ? 'late' : days <= iv*3 ? 'risk' : 'lost';
  if(next) state = 'booked';
  return {c, v, last, iv, days, due, state, next};
}
function retentionStats(){
  const tk = todayKey(), all = (S.clients||[]).map(clientInfo);
  const visits = sum(all, x=>x.v.length);
  const months = [...Array(6)].map((_,i)=>shiftYm(tk.slice(0,7), i-5)).map(ym=>{ const [f,t]=monthRange(ym); let u=0,nw=0,ret=0;
    all.forEach(x=>{ const inM = x.v.filter(z=>z.date>=f && z.date<=t); if(!inM.length) return; u++; if(x.v[0].date>=f) nw++; else ret++; }); return {ym,u,nw,ret}; });
  const d90 = dkey(addDays(today(),-90)), d180 = dkey(addDays(today(),-180)), d365 = dkey(addDays(today(),-365));
  const prevWin = all.filter(x=>x.v.some(z=>z.date>=d180 && z.date<d90));
  const kept = prevWin.filter(x=>x.v.some(z=>z.date>=d90) || x.next);
  const newOnes = all.filter(x=>x.v.length && x.v[0].date>=d365 && daysBetween(x.v[0].date,tk) >= (x.iv||21)+7);
  const rebooked = newOnes.filter(x=>x.v.length>=2 || x.next);
  let comebacks = 0; const gaps = [];
  all.forEach(x=>{ for(let i=1;i<x.v.length;i++){ const g=daysBetween(x.v[i-1].date,x.v[i].date); if(x.v[i].date>=d365) gaps.push(g); if(x.v[i].date>=d90 && g>Math.max(45,(x.iv||21)*2)) comebacks++; } });
  const A90 = (S.appts||[]).filter(a=>a.date>=d90 && a.date<=tk);
  const rev12 = all.map(x=>({c:x.c, rev:clientRevenue(x.c), visits:x.v.length})).filter(x=>x.rev>0).sort((a,b)=>b.rev-a.rev);
  const uniq12 = all.filter(x=>x.v.some(z=>z.date>=d365)).length;
  const revTotal12 = sum(S.money.filter(x=>x.type==='in' && isPaid(x) && x.date>=d365 && incomeKind(x)==='treat'), x=>x.amount);
  const cnt = s => all.filter(x=>x.state===s).length;
  return { all, visits, enough: visits>=8, months,
    active: cnt('booked')+cnt('active')+cnt('soon')+cnt('late'), booked:cnt('booked'), soon:cnt('soon'), late:cnt('late'), risk:cnt('risk'), lost:cnt('lost'),
    retention: prevWin.length>=3 ? pct(kept.length, prevWin.length) : null, retBase: prevWin.length,
    rebook: newOnes.length>=3 ? pct(rebooked.length, newOnes.length) : null, rebookBase: newOnes.length,
    comebacks, avgGap: gaps.length>=3 ? Math.round(sum(gaps)/gaps.length) : null,
    avgRev: uniq12 ? revTotal12/uniq12 : null, top: rev12.slice(0,8),
    cancelRate: A90.length>=5 ? pct(A90.filter(a=>a.status==='cancelled').length, A90.length) : null,
    noshowRate: A90.length>=5 ? pct(A90.filter(a=>a.status==='noshow').length, A90.length) : null, a90: A90.length };
}

/* ================= הודעות מוכנות ================= */
function nextSlots(days, limit){
  const dur = typicalDur(), out=[];
  for(let i=0;i<days && out.length<limit;i++){ const dk=dkey(addDays(today(),i)); slotStarts(freeWin(dk,true),dur).forEach(m=>{ if(out.length<limit) out.push({dk, t:m2t(m)}); }); }
  return out;
}
function storyText(days){
  const L = days.filter(d=>d.slots.length).slice(0,6);
  if(!L.length) return '';
  return `התפנו לי כמה תורים 💅\n\n${L.map(d=>`${fmtDay(d.dk)} · ${d.slots.slice(0,4).map(m2t).join(', ')}`).join('\n')}\n\nלקביעת תור שלחי לי הודעה 🤍`;
}
function winbackText(x){
  const weeks = Math.max(1, Math.round((x.days||0)/7)), sl = nextSlots(10,3);
  const last = x.v[x.v.length-1]; const svc = last && last.service && !last.legacy ? ` (${last.service})` : '';
  return `היי ${firstName(x.c.n)} 🤍 מה שלומך? עברו כבר ${weeks} שבועות מהטיפול האחרון שלך${svc}.` +
    (sl.length ? ` יש לי מקום ${sl.map(s=>`ב${fmtDay(s.dk)} ב-${s.t}`).join(', ')}. רוצה שאשריין לך?` : ' רוצה שנקבע תור לימים הקרובים?');
}

/* ================= יעדים ================= */
const GK = {income:['הכנסות','₪'], profit:['רווח (הכנסות פחות הוצאות)','₪'], newClients:['לקוחות חדשות',''], retention:['שימור לקוחות','%'], courses:['מכירת קורסים',''], occupancy:['תפוסת יומן','%']};
const GP = {month:'חודשי', quarter:'רבעוני', year:'שנתי'};
function goalEval(g){
  const [from,to,label] = periodBounds(g.period), st = periodStats(from,to), tk=todayKey();
  const exp = expectedIn(from,to), ps = priceStats(), capR = capacityRange(tk, to), wl = workDaysLeft(to);
  const o = {g, label, from, to, target:+g.target||0, ps, exp, capR, wl, st};
  if(g.kind==='income' || g.kind==='profit'){
    o.cur = g.kind==='income' ? st.inc : st.net;
    o.missing = Math.max(0, o.target - o.cur);
    o.afterBooked = Math.max(0, o.missing - exp.lo);
    o.perDay = wl ? o.afterBooked/wl : null;
    o.slotsNeeded = ps.avg ? Math.ceil(o.afterBooked/ps.avg) : null;
    o.capValue = [capR.slots*ps.lo, capR.slots*ps.hi];
    o.feasible = o.afterBooked<=0 ? true : (o.slotsNeeded!=null ? o.slotsNeeded<=capR.slots : null);
  } else if(g.kind==='newClients'){ o.cur = st.newClients; o.missing=Math.max(0,o.target-o.cur); }
  else if(g.kind==='courses'){ o.cur = st.coursesSold; o.missing=Math.max(0,o.target-o.cur); o.open = (S.courses||[]).filter(c=>courseState(c)==='open' && c.date>=tk && c.date<=to).length; }
  else if(g.kind==='retention'){ const r=retentionStats(); o.cur = r.retention; o.missing = o.cur==null?null:Math.max(0,o.target-o.cur); o.r=r; }
  else if(g.kind==='occupancy'){ const c=capacityPast(from,to); o.cur=c.occ; o.missing=Math.max(0,o.target-o.cur); o.slotsNeeded = Math.ceil(Math.max(0,(o.target/100*c.cap - c.booked))/typicalDur()); }
  o.pct = o.cur==null ? null : (o.target ? Math.min(100, Math.round(o.cur*100/o.target)) : 0);
  o.reached = o.cur!=null && o.cur >= o.target && o.target>0;
  return o;
}
function nextGoalSuggestion(g, o){
  const lad = (g.ladder||[]).map(Number).filter(x=>x>+g.target).sort((a,b)=>a-b);
  if(lad.length) return {target:lad[0], why:'היעד הבא בסולם שהגדרת'};
  if(g.kind==='income' || g.kind==='profit'){
    const t = Math.ceil(Math.max(+g.target*1.1, o.cur*1.05)/500)*500;
    const mCap = monthlyCapacityValue();
    return {target:t, why: mCap ? (t<=mCap.hi ? `עלייה של כ-10%, בתוך הקיבולת של שעות העבודה שהגדרת (עד כ-${ils(mCap.hi)} בחודש מטיפולים)` : `שימי לב: זה מעל מה ששעות העבודה הנוכחיות מאפשרות מטיפולים (כ-${ils(mCap.hi)}), ולכן ידרוש העלאת מחיר או קורסים`) : 'עלייה של כ-10% מהיעד הנוכחי'};
  }
  if(g.kind==='retention' || g.kind==='occupancy') return {target:Math.min(95, +g.target+5), why:'שיפור של 5 נקודות אחוז'};
  return {target:+g.target+1, why:'צעד אחד מעל היעד הנוכחי'};
}
function monthlyCapacityValue(){
  const [f,t] = monthRange(todayKey().slice(0,7)); let cap=0; daysIn(f,t).forEach(dk=>{ cap+=capMin(dk); });
  const ps = priceStats(), n = Math.floor(cap/(typicalDur()+(+S.work.gap||0)));
  return ps.avg ? {n, lo:n*ps.lo, hi:n*ps.hi} : null;
}

/* ================= היועצת: תובנות מבוססות נתונים ================= */
function insights(){
  const out = [], tk = todayKey(), ym = tk.slice(0,7), dom = parseKey(tk).getDate();
  const [mf,mt] = monthRange(ym), prevYm = shiftYm(ym,-1), [pf] = monthRange(prevYm);
  const pt = dkey(new Date(+prevYm.slice(0,4), +prevYm.slice(5)-1, Math.min(dom, new Date(+prevYm.slice(0,4), +prevYm.slice(5), 0).getDate())));
  const cur = periodStats(mf, tk), prev = periodStats(pf, pt), ps = priceStats();
  const add = (o)=>out.push(Object.assign({impact:0, urgency:1}, o));
  // 1. יעד חודשי
  const g = (S.bgoals||[]).find(x=>x.kind==='income' && x.period==='month');
  if(g){ const o = goalEval(g);
    if(o.reached) add({id:'goalHit', icon:'🎯', title:'הגעת ליעד החודשי', text:`התקבלו ${ils(o.cur)} מתוך יעד של ${ils(o.target)}.`, action:'אפשר לקבוע יעד המשך ריאלי.', btn:['פתיחת היעדים','data-x="goGoals"'], impact:0, urgency:2});
    else if(o.feasible===false) add({id:'goalOff', icon:'📉', title:'בקצב הנוכחי היעד החודשי לא צפוי להתממש', text:`חסרים ${ils(o.missing)}; מהתורים שכבר נקבעו צפויים עוד ${ils(o.exp.lo)}. נשארו ${o.capR.slots} תורים פנויים בשעות העבודה שהגדרת, ונדרשים כ-${o.slotsNeeded}.`, action:'למלא קודם את החלונות הפנויים, ולשקול קורס נוסף או עדכון מחיר בשירות המבוקש – בלי להוסיף שעות.', btn:['לסימולטור','data-x="gSeg" data-v="sim"'], impact:o.afterBooked, urgency:3});
    else if(o.missing>0 && o.target){ const p=o.pct; add({id:'goalNear', icon:'🎯', title: p>=80?'את מתקרבת ליעד החודשי':'מעקב יעד חודשי', text:`התקבלו ${ils(o.cur)} (${p}%). אחרי התורים שנקבעו חסרים עוד ${ils(o.afterBooked)}${o.wl?` – בערך ${ils(o.perDay)} לכל אחד מ-${o.wl} ימי העבודה שנותרו`:''}.`, action: o.slotsNeeded? `למלא עוד ${o.slotsNeeded} תורים מתוך ${o.capR.slots} הפנויים החודש.`:'להמשיך באותו קצב.', btn:['ליעדים','data-x="goGoals"'], impact:o.afterBooked*0.5, urgency:2}); }
  }
  // 2. טיפולים שהסתיימו ועדיין לא שולמו
  const debts = debtsList(), dSum = sum(debts,x=>x.amount);
  const apDebt = debts.filter(x=>x.kind==='appt'), coDebt = debts.filter(x=>x.kind==='course');
  if(apDebt.length) add({id:'debt', icon:'💸', title:`${plural(apDebt.length,'טיפול אחד הסתיים',`טיפולים הסתיימו`)} ועדיין לא ${apDebt.length===1?'שולם במלואו':'שולמו במלואם'}`, text:`סה״כ ${ils(sum(apDebt,x=>x.amount))} פתוחים: ${apDebt.slice(0,3).map(x=>x.name).join(', ')}${apDebt.length>3?'…':''}.`, action:'לשלוח תזכורת עדינה או לרשום תשלום שכבר התקבל.', btn:['לחובות','data-x="goDebts"'], impact:sum(apDebt,x=>x.amount), urgency:3});
  if(coDebt.length) add({id:'cdebt', icon:'🎓', title:`${coDebt.length === 1 ? 'תלמידה צריכה' : coDebt.length+' תלמידות צריכות'} להשלים יתרת תשלום`, text:`${coDebt.map(x=>`${x.name} · ${ils(x.amount)}`).slice(0,3).join(' · ')}.`, action:'לבקש את היתרה לפני המפגש, כמו שמקובל בתהליך ההרשמה שלך.', btn:['לקורסים','data-x="goSeg" data-v="course"'], impact:sum(coDebt,x=>x.amount), urgency:3});
  // 3. תורים שעברו ולא נסגרו
  const open = (S.appts||[]).filter(a=>a.status==='booked' && (a.date<tk || (a.date===tk && t2m(a.end)<=nowMin())));
  if(open.length) add({id:'unclosed', icon:'🧾', title:`${plural(open.length,'תור אחד הסתיים ולא נסגר','תורים הסתיימו ולא נסגרו')}`, text:open.slice(0,3).map(a=>`${a.name} · ${dm(a.date)}`).join(' · '), action:'לסמן "סיום טיפול וקבלת תשלום" כדי שההכנסות והיעדים יתעדכנו.', btn:['לסגירה',`data-x="apCheckout" data-v="${open[0].id}"`], impact:sum(open,a=>apRange(a)[0]), urgency:3});
  // 4. חלונות פנויים בשבוע הקרוב
  const cr = capacityRange(tk, dkey(addDays(today(),6)));
  if(cr.slots>0 && ps.avg) add({id:'free', icon:'🗓', title:`יש ${plural(cr.slots,'תור פנוי אחד','תורים פנויים')} בשבוע הקרוב`, text:`בתוך שעות העבודה שכבר הגדרת. מילוי שלהם שווה בערך ${ilsR(cr.slots*ps.lo, cr.slots*ps.hi)}${ps.src==='list'?' (לפי המחירון)':' (לפי המחירים בפועל)'}.`, action:'לפרסם סטורי עם השעות הפנויות, ולפנות ללקוחות שמתקרבות למועד הטיפול.', btn:['הכנת סטורי','data-x="story"'], impact:cr.slots*ps.lo, urgency:2});
  // 5. לקוחות להחזרה
  const R = retentionStats(); const back = R.all.filter(x=>['soon','late','risk'].includes(x.state));
  if(back.length) add({id:'winback', icon:'💌', title:`${plural(back.length,'לקוחה אחת שכדאי ליצור איתה קשר','לקוחות שכדאי ליצור איתן קשר')}`, text:`${R.late+R.risk} עברו את המועד הצפוי לטיפול הבא, ${R.soon} מתקרבות אליו.`, action:'לשלוח הודעה אישית עם מועדים פנויים אמיתיים.', btn:['ללקוחות להחזרה','data-x="goWinback"'], impact:back.length*(ps.lo||0)*0.5, urgency:2});
  // 6. הוצאות מול הכנסות (תקופות מקבילות)
  if(prev.inc>0 && prev.exp>0 && cur.exp>0){ const ci=(cur.inc-prev.inc)/prev.inc, ce=(cur.exp-prev.exp)/prev.exp;
    if(ce>0.1 && ce>ci+0.05){ const top=Object.entries(cur.byExp).sort((a,b)=>b[1]-a[1])[0];
      add({id:'exp', icon:'🧮', title: ci>0?'ההכנסות עלו, אבל ההוצאות עלו בשיעור גבוה יותר':'ההוצאות עלו יותר מההכנסות', text:`הכנסות ${ci>=0?'+':''}${Math.round(ci*100)}%, הוצאות +${Math.round(ce*100)}% לעומת אותם ימים בחודש שעבר.${top?` ההוצאה הגדולה: ${top[0]} (${ils(top[1])}).`:''}`, action:'לבדוק אם ההוצאה הזו חד-פעמית או שאפשר לצמצם אותה.', btn:['לכספים','data-x="goSeg" data-v="money"'], impact:cur.exp-prev.exp, urgency:1}); } }
  // 7. יותר לקוחות, פחות לשעה
  if(cur.perHour && prev.perHour && cur.clients>prev.clients && cur.perHour < prev.perHour*0.93)
    add({id:'perHour', icon:'⏱', title:'יש לך יותר לקוחות, אבל ההכנסה לשעת עבודה ירדה', text:`${ils(cur.perHour)} לשעה החודש לעומת ${ils(prev.perHour)} בחודש שעבר.`, action:'לבדוק אילו טיפולים ארוכים ביחס למחירם, ולתעדף את הטיפולים המשתלמים בשעות המבוקשות.', btn:['לצמיחה','data-x="gSeg" data-v="growth"'], impact:(prev.perHour-cur.perHour)*cur.hours, urgency:1});
  // 8. ירידה בלקוחות חוזרות
  const mo = R.months; if(R.enough && mo.length>=2){ const a=mo[mo.length-2], b=mo[mo.length-1]; if(dom>=20 && a.ret>=4 && b.ret < a.ret*0.75)
    add({id:'ret', icon:'🔁', title:'מספר הלקוחות החוזרות ירד', text:`${b.ret} החודש לעומת ${a.ret} בחודש הקודם.`, action:'לקבוע לכל לקוחה את התור הבא כבר בסיום הטיפול.', btn:['לשימור','data-x="gSeg" data-v="ret"'], impact:(a.ret-b.ret)*(ps.avg||0), urgency:2}); }
  // 9. הטיפול המשתלם ביותר לשעה
  const svcRate = svcMain().filter(p=>+p.minutes>=20 && +p.price).map(p=>({p, rate:((+p.price+(+(p.priceMax||p.price)))/2-(+p.cost||0))/(+p.minutes/60)})).sort((a,b)=>b.rate-a.rate);
  if(svcRate.length>=3){ const hi=svcRate[0], lo=svcRate[svcRate.length-1]; if(hi.rate > lo.rate*1.3)
    add({id:'mix', icon:'💎', title:`"${hi.p.name}" מכניס לך הכי הרבה לשעת עבודה`, text:`בערך ${ils(hi.rate)} לשעה, לעומת ${ils(lo.rate)} ב"${lo.p.name}" (לפי המחירון${svcRate.some(x=>+x.p.cost)?' פחות עלות חומרים':''}).`, action:'לקדם בתוכן ובסטורי את הטיפול המשתלם, ולבדוק את המחיר או המשך של הטיפול הפחות משתלם.', btn:['למחירון','data-x="goSeg" data-v="prices"'], impact:0, urgency:0}); }
  // 10. לידים לקורסים בלי הודעת המשך
  if(typeof C!=='undefined' && C.leads && C.leads.length){ const lim = Date.now()-2*864e5;
    const L = C.leads.filter(l=>/קורס|סדנ/.test(l.interest_title||'') && ['new','contacted'].includes(l.status) && !l.followup_on && new Date(l.updated_at||l.created_at).getTime()<lim);
    if(L.length) add({id:'leads', icon:'📞', title:`${plural(L.length,'ליד אחד לקורס עדיין לא קיבל','לידים לקורסים עדיין לא קיבלו')} הודעת המשך`, text:L.slice(0,3).map(l=>l.name).join(', '), action:'לשלוח הודעת המשך ולקבוע תאריך מעקב.', btn:['ללידים','data-x="goSeg" data-v="leads"'], impact:L.length*((S.courseTypes||[]).find(t=>+t.price)||{price:0}).price*0.2, urgency:2}); }
  // 11. ביטולים ואי-הגעה
  if(R.cancelRate!=null && (R.cancelRate+R.noshowRate)>=12) add({id:'cancel', icon:'⚠', title:'שיעור ביטולים ואי-הגעה גבוה', text:`${R.cancelRate}% ביטולים ו-${R.noshowRate}% אי-הגעה ב-90 הימים האחרונים.`, action:'תזכורת בוואטסאפ יום לפני כל תור, ולשקול מדיניות ביטול ברורה.', btn:['תזכורות למחר','data-x="remindTomorrow"'], impact:0, urgency:1});
  // 12. תפוסה גבוהה מאוד → שקילת מחיר
  const occ = capacityPast(dkey(addDays(today(),-28)), tk).occ;
  if(occ>=85) add({id:'price', icon:'📈', title:'היומן שלך כמעט מלא', text:`תפוסה של ${occ}% בארבעת השבועות האחרונים.`, action:'יומן מלא הוא סימן שאפשר לשקול העלאת מחיר – הדרך להרוויח יותר בלי לעבוד יותר. אפשר לבדוק את ההשפעה בסימולטור.', btn:['לסימולטור','data-x="gSeg" data-v="sim"'], impact:0, urgency:1});
  // 13. משימה עסקית חשובה פתוחה
  const bt = (S.bizTasks||[]).filter(t=>!t.done);
  if(bt.length) add({id:'tasks', icon:'✅', title:`${plural(bt.length,'משימה עסקית אחת פתוחה','משימות עסקיות פתוחות')}`, text:bt.slice(0,2).map(t=>t.n).join(' · '), action:'לשבץ אותן בבלוק המנכ״לית של יום ראשון.', btn:['למשימות','data-x="goSeg" data-v="ceo"'], impact:0, urgency:0});
  return out.map(x=>Object.assign(x,{score:(x.impact||0)/100 + x.urgency*12})).sort((a,b)=>b.score-a.score);
}
function topActions(){
  return insights().filter(x=>x.urgency>0 || x.impact>0).slice(0,3).map((x,i)=>({...x, why: i===0 ? (x.impact? `ההשפעה הכספית הגדולה ביותר כרגע (כ-${ils(x.impact)})` : 'הדחוף ביותר כרגע') : x.impact ? `השפעה משוערת של כ-${ils(x.impact)}` : 'חשוב לשמירה על הסדר והתזרים'}));
}

/* ================= סקירות אוטומטיות ================= */
function reviewSnapshotWeek(ws){
  const we = dkey(addDays(parseKey(ws),6)), prevWs = dkey(addDays(parseKey(ws),-7)), prevWe = dkey(addDays(parseKey(ws),-1));
  const cr = capacityRange(ws<todayKey()?todayKey():ws, we), ps = priceStats(), exp = expectedIn(ws, we), past = capacityPast(ws, we), prevC = capacityPast(prevWs, prevWe);
  const booked = (S.appts||[]).filter(a=>a.date>=ws && a.date<=we && a.status!=='cancelled').length;
  const prevBooked = (S.appts||[]).filter(a=>a.date>=prevWs && a.date<=prevWe && a.status!=='cancelled').length;
  const prevSt = periodStats(prevWs, prevWe);
  const R = retentionStats(); const back = R.all.filter(x=>['soon','late','risk'].includes(x.state)).slice(0,5).map(x=>({id:x.c.id, n:x.c.n, state:x.state}));
  const cancelled = (S.appts||[]).filter(a=>a.date>=ws && a.date<=we && a.status==='cancelled' && a.date>=todayKey()).length;
  const freeH = Math.round(sum(cr.days, d=>d.slots.length)*cr.dur/60*10)/10;
  return { ws, we, booked, prevBooked, slots:cr.slots, freeH, occ:past.occ, prevOcc:prevC.occ, expLo:exp.lo, expHi:exp.hi,
    potLo:cr.slots*ps.lo, potHi:cr.slots*ps.hi, psSrc:ps.src, prevInc:prevSt.inc, days:cr.days.map(d=>({dk:d.dk, slots:d.slots})),
    story: storyText(cr.days), back, cancelled, actions: topActions().map(a=>({title:a.title, action:a.action, why:a.why})) };
}
function reviewSnapshotWeekEnd(ws){
  const we = dkey(addDays(parseKey(ws),6)), pws = dkey(addDays(parseKey(ws),-7)), pwe = dkey(addDays(parseKey(ws),-1));
  const st = periodStats(ws, we), pst = periodStats(pws, pwe);
  return { ws, we, st:pickStats(st), pst:pickStats(pst), actions: topActions().map(a=>({title:a.title, action:a.action, why:a.why})) };
}
function pickStats(st){ return {inc:st.inc, exp:st.exp, net:st.net, treatments:st.treatments, clients:st.clients, newClients:st.newClients, cancels:st.cancels, noshows:st.noshows, occ:st.occ, perHour:st.perHour, avgTreat:st.avgTreat, incCourse:st.incCourse, incTreat:st.incTreat, coursesSold:st.coursesSold}; }
function reviewSnapshotMonthStart(ym){
  const g = (S.bgoals||[]).find(x=>x.kind==='income' && x.period==='month');
  const [f,t] = monthRange(ym), cr = capacityRange(f>todayKey()?f:todayKey(), t), ps = priceStats(), exp = expectedIn(f,t);
  const o = g ? goalEval(g) : null;
  return { ym, target:o?o.target:0, cur:o?o.cur:0, afterBooked:o?o.afterBooked:0, perDay:o?o.perDay:null, slotsNeeded:o?o.slotsNeeded:null, wl:workDaysLeft(t), slots:cr.slots, expLo:exp.lo, expHi:exp.hi, potLo:cr.slots*ps.lo, potHi:cr.slots*ps.hi, feasible:o?o.feasible:null,
    actions: topActions().map(a=>({title:a.title, action:a.action, why:a.why})) };
}
function reviewSnapshotMonthEnd(ym){
  const [f,t] = monthRange(ym), [pf,pt] = monthRange(shiftYm(ym,-1));
  const st = pickStats(periodStats(f,t)), pst = pickStats(periodStats(pf,pt));
  const rows = [['inc','הכנסות'],['net','יתרת תזרים'],['treatments','טיפולים'],['clients','לקוחות'],['newClients','לקוחות חדשות'],['occ','תפוסת יומן'],['perHour','הכנסה לשעה']];
  const good=[], bad=[];
  rows.forEach(([k,n])=>{ const a=st[k], b=pst[k]; if(a==null||b==null||!b) return; const ch=(a-b)/Math.abs(b); if(ch>=0.05) good.push(`${n}: עלייה של ${Math.round(ch*100)}%`); if(ch<=-0.05) bad.push(`${n}: ירידה של ${Math.round(-ch*100)}%`); });
  if(st.noshows+st.cancels > pst.noshows+pst.cancels) bad.push(`ביטולים ואי-הגעה: ${st.cancels+st.noshows} לעומת ${pst.cancels+pst.noshows}`);
  return { ym, st, pst, good, bad, actions: topActions().map(a=>({title:a.title, action:a.action, why:a.why})) };
}
function hasActivity(from,to){ return (S.appts||[]).some(a=>a.date>=from && a.date<=to) || S.money.some(x=>x.date>=from && x.date<=to && (x.wallet||'biz')==='biz'); }
function ensureReviews(){
  const tk = todayKey(), d = today(), ws = wkey(d), ym = tk.slice(0,7), made = [];
  const has = key => S.reviews.some(r=>r.key===key);
  const mk = (kind,key,title,data)=>{ const r={id:uid(),kind,key,title,created:new Date().toISOString(),seen:false,data}; S.reviews.unshift(r); made.push(r); };
  const pym = shiftYm(ym,-1), [pf,pt] = monthRange(pym);
  if(!has('me:'+pym) && hasActivity(pf,pt) && S.schemaSince && S.schemaSince<=pt) mk('monthEnd','me:'+pym,`דוח עסקי · ${ymLabel(pym)}`, reviewSnapshotMonthEnd(pym));
  if(!has('ms:'+ym)) mk('monthStart','ms:'+ym,`תוכנית לחודש ${ymLabel(ym)}`, reviewSnapshotMonthStart(ym));
  if(!has('ws:'+ws)) mk('weekStart','ws:'+ws,`תוכנית לשבוע ${dm(ws)}–${dm(dkey(addDays(parseKey(ws),6)))}`, reviewSnapshotWeek(ws));
  const endTime = (d.getDay()===4 && d.getHours()>=15) || d.getDay()>=5;
  if(endTime && !has('we:'+ws) && hasActivity(ws, tk)) mk('weekEnd','we:'+ws,`סיכום השבוע ${dm(ws)}–${dm(dkey(addDays(parseKey(ws),6)))}`, reviewSnapshotWeekEnd(ws));
  if(S.reviews.length>80) S.reviews = S.reviews.slice(0,80);
  if(made.length) save();
  return made;
}
function afterBoot(){
  if(!S.schemaSince) { S.schemaSince = todayKey(); save(); }
  const made = ensureReviews();
  const r = made.find(x=>!x.seen);
  if(r && UI.tab==='today' && !$('#ov')) setTimeout(()=>{ if(!$('#ov')) reviewSheet(r.id); }, 700);
  else if(made.length) render();
}

/* ================= תצוגות ================= */
const chg = (a,b,inv) => { if(a==null||b==null||!b) return '<span class="muted tiny">—</span>'; const c=Math.round((a-b)*100/Math.abs(b)); if(!c) return '<span class="muted tiny">ללא שינוי</span>'; const up=c>0; return `<span class="chg ${(up!==!!inv)?'up':'dn'}">${up?'▲':'▼'} ${Math.abs(c)}%</span>`; };
const vbars = (rows, fmt) => { const mx=Math.max(1,...rows.map(r=>Math.max(r[1],r[2]||0))); return `<div class="chart" style="grid-template-columns:repeat(${rows.length},minmax(0,1fr))">${rows.map(([l,a,b])=>`<div class="cc"><div class="cb"><i style="height:${a*100/mx}%" title="${fmt?fmt(a):a}"></i>${b!=null?`<i class="o" style="height:${b*100/mx}%"></i>`:''}</div><span>${esc(l)}</span></div>`).join('')}</div>`; };
function rGrowth(){
  const segs=[['advisor','היועצת'],['week','השבוע'],['ret','שימור'],['growth','צמיחה'],['sim','סימולטור'],['reviews','סקירות']];
  if(!segs.some(s=>s[0]===UI.gSeg)) UI.gSeg='advisor';
  const body = {advisor:gAdvisor, week:gWeek, ret:gRetention, growth:gGrowth, sim:gSim, reviews:gReviews}[UI.gSeg]();
  return `<div class="seg sm">${segs.map(([k,n])=>`<button class="${UI.gSeg===k?'on':''}" data-x="gSeg" data-v="${k}">${n}</button>`).join('')}</div>` + body;
}
function insightCard(x, i){
  return `<div class="ins"><div class="ins-h"><span class="ins-i">${x.icon}</span><b>${esc(x.title)}</b></div><div class="ins-t">${esc(x.text)}</div><div class="ins-a"><span>מה לעשות:</span> ${esc(x.action)}</div>${x.why?`<div class="ins-w">למה דווקא זה: ${esc(x.why)}</div>`:''}${x.btn?`<button class="pill big" ${x.btn[1]}>${esc(x.btn[0])}</button>`:''}</div>`;
}
function gAdvisor(){
  const top = topActions(), all = insights(), rest = all.filter(x=>!top.some(t=>t.id===x.id));
  const unseen = (S.reviews||[]).filter(r=>!r.seen);
  return `${unseen.length?`<div class="banner">יש ${unseen.length===1?'סקירה חדשה':unseen.length+' סקירות חדשות'}: ${unseen.slice(0,2).map(r=>`<button class="linkbtn" data-x="review" data-v="${r.id}">${esc(r.title)}</button>`).join(' · ')}</div>`:''}
  <div class="card compact"><h3>3 הפעולות החשובות השבוע</h3>${top.length?top.map(insightCard).join(''):'<div class="empty">אין כרגע פעולה דחופה. העסק מסודר 🤍</div>'}</div>
  ${rest.length?`<div class="card compact"><h3>תובנות נוספות <small>${rest.length}</small></h3>${rest.map(insightCard).join('')}</div>`:''}
  <div class="muted tiny" style="margin:4px 2px 0">כל תובנה מבוססת על הנתונים באפליקציה – תורים, תשלומים, הוצאות ושעות העבודה שהגדרת – ומתעדכנת אוטומטית. ההמלצות נשארות בתוך שעות העבודה שלך.</div>`;
}
function gWeek(){
  const ws = UI.gWs || wkey(today()); const r = reviewSnapshotWeek(ws), isCur = ws===wkey(today());
  return `<div class="cal-top"><button class="iconbtn" data-x="gWs" data-v="-7">${ICONS.prev}</button><div class="cal-title serif">${dm(r.ws)} – ${dm(r.we)}</div><button class="iconbtn" data-x="gWs" data-v="7">${ICONS.next}</button></div>
  ${weekPlanHTML(r, isCur)}`;
}
function weekPlanHTML(r, live){
  const tot = [r.expLo+r.potLo, r.expHi+r.potHi];
  return `<div class="card compact"><div class="kpi">
    <div><b>${r.booked}</b><span>תורים שנקבעו ${r.prevBooked?chg(r.booked,r.prevBooked):''}</span></div>
    <div><b>${r.slots}</b><span>תורים פנויים לשיבוץ</span></div>
    <div><b>${r.freeH} שע׳</b><span>שעות עבודה פנויות</span></div>
    <div><b>${r.occ}%</b><span>תפוסת היומן ${r.prevOcc?chg(r.occ,r.prevOcc):''}</span></div>
    <div><b>${ilsR(r.expLo,r.expHi)}</b><span>צפוי מהתורים הקיימים</span></div>
    <div><b>${r.slots?ilsR(r.potLo,r.potHi):'—'}</b><span>פוטנציאל נוסף (תרחיש)</span></div></div>
    <div class="muted tiny" style="margin-top:8px">פוטנציאל השבוע: ${ilsR(tot[0],tot[1])}. ${r.psSrc==='actual'?'הטווח מחושב לפי המחירים שגבית בפועל':'הטווח מחושב לפי המחירון'}, כי עוד לא ידוע איזה טיפול ייקבע בכל חלון. בשבוע הקודם נכנסו ${ils(r.prevInc)}.</div></div>
  ${r.days.length?`<div class="card compact"><h3>חלונות פנויים</h3>${r.days.map(d=>`<div class="li"><div class="tx">${fmtDay(d.dk)}<div class="muted tiny">${d.slots.map(m2t).join(' · ')}</div></div>${live?`<button class="pill" data-x="apNewAt" data-d="${d.dk}" data-s="${m2t(d.slots[0])}">+ תור</button>`:''}</div>`).join('')}</div>`:'<div class="card compact"><div class="empty">אין חלונות פנויים בשעות העבודה השבוע</div></div>'}
  ${r.story?`<div class="card compact"><h3>נוסח לסטורי <small>לפי השעות הפנויות בפועל</small></h3><div class="msgbox">${esc(r.story)}</div><button class="btn ghost" data-x="copy" data-v="${esc(r.story)}">העתקה</button></div>`:''}
  ${r.back&&r.back.length?`<div class="card compact"><h3>לקוחות שכדאי לפנות אליהן</h3>${r.back.map(b=>`<div class="li"><div class="tx">${esc(b.n)}</div><span class="stt ${CL_ST[b.state][1]}">${CL_ST[b.state][0]}</span></div>`).join('')}<button class="btn ghost" data-x="goWinback">להכנת הודעות</button></div>`:''}
  ${r.cancelled?`<div class="muted tiny">${r.cancelled===1?'התפנה השבוע תור אחד':'התפנו השבוע '+r.cancelled+' תורים'} בעקבות ביטולים – כדאי לפרסם את השעות האלה.</div>`:''}
  ${r.actions&&r.actions.length?`<div class="card compact"><h3>3 הפעולות החשובות</h3>${r.actions.map((a,i)=>`<div class="ins"><div class="ins-h"><span class="ins-i">${i+1}</span><b>${esc(a.title)}</b></div><div class="ins-a">${esc(a.action)}</div><div class="ins-w">למה: ${esc(a.why)}</div></div>`).join('')}</div>`:''}`;
}
function gRetention(){
  const R = retentionStats(), f = UI.clF||'back';
  const kpi = (v,l,suf='') => `<div><b>${v==null?'—':v+suf}</b><span>${l}</span></div>`;
  const back = R.all.filter(x=>['soon','late','risk'].includes(x.state)).sort((a,b)=>({risk:0,late:1,soon:2}[a.state]-{risk:0,late:1,soon:2}[b.state]) || (b.days-a.days));
  return `${!R.enough?`<div class="banner">עוד אין מספיק היסטוריית ביקורים כדי לחשב את כל המדדים בצורה אמינה (${R.visits} ביקורים רשומים). המדדים יתמלאו ככל שתסגרי טיפולים דרך היומן. מדד בלי מספיק נתונים מסומן ב-—.</div>`:''}
  <div class="card compact"><div class="kpi">${kpi(R.active,'לקוחות פעילות')}${kpi(R.retention,'שימור לקוחות','%')}${kpi(R.rebook,'חדשות שחזרו לטיפול נוסף','%')}${kpi(R.late+R.risk,'לא חזרו במועד הצפוי')}${kpi(R.comebacks,'חזרו אחרי היעדרות (90 יום)')}${kpi(R.avgGap,'ימים בממוצע בין ביקורים')}${kpi(R.avgRev!=null?ils(R.avgRev):null,'הכנסה ממוצעת ללקוחה בשנה')}${kpi(R.cancelRate==null?null:R.cancelRate+'% · '+R.noshowRate,'ביטולים · אי-הגעה','%')}</div>
  <div class="muted tiny" style="margin-top:8px">שימור = מתוך הלקוחות שביקרו לפני 3–6 חודשים, כמה ביקרו שוב ב-3 החודשים האחרונים${R.retBase?` (${R.retBase} לקוחות בבסיס)`:''}. לקוחה לא נחשבת שעזבה רק כי לא הגיעה החודש – הסטטוס נקבע לפי המרווח הרגיל שלה בין טיפולים.</div></div>
  <div class="card compact"><h3>לקוחות בכל חודש <small>חדשות · חוזרות</small></h3>${vbars(R.months.map(m=>[ymShort(m.ym), m.nw, m.ret]))}<div class="legend"><span><i style="background:var(--base-d)"></i>חדשות</span><span><i style="background:#E3CFC6"></i>חוזרות</span></div></div>
  <div class="card compact" id="winback"><h3>לקוחות שכדאי להחזיר <small>${back.length}</small></h3>
   ${back.map(x=>`<div class="wb"><div class="wb-h"><b>${esc(x.c.n)}</b><span class="stt ${CL_ST[x.state][1]}">${CL_ST[x.state][0]}</span></div>
     <div class="muted tiny">ביקור אחרון ${dm(x.last)} · לפני ${x.days} ימים · בדרך כלל כל ${x.iv} ימים${x.c.contacted?` · נשלחה הודעה ${dm(x.c.contacted)}`:''}</div>
     <div class="tiny" style="margin:4px 0 6px">${x.state==='soon'?'מתקרבת למועד – זה הזמן להציע תור לפני שתקבע במקום אחר.':x.state==='late'?'עברה את המועד הרגיל שלה – הודעה אישית עם מועדים פנויים.':'נעדרת הרבה מעבר למרווח הרגיל – הודעה חמה, בלי לחץ.'}</div>
     ${x.c.p?`<button class="pill big" data-x="wbSend" data-v="${x.c.id}">הודעה בוואטסאפ</button>`:'<span class="muted tiny">אין מספר טלפון</span>'}<button class="pill big" data-x="clOpen" data-v="${x.c.id}">כרטיס</button></div>`).join('')||'<div class="empty">אין כרגע לקוחות שצריך להחזיר 🤍</div>'}</div>
  ${R.top.length?`<div class="card compact"><h3>סך ההכנסות לפי לקוחה</h3>${R.top.map(x=>`<div class="li" data-x="clOpen" data-v="${x.c.id}" style="cursor:pointer"><div class="tx">${esc(x.c.n)}<div class="muted tiny">${x.visits} ביקורים</div></div><b>${ils(x.rev)}</b></div>`).join('')}</div>`:''}
  <div class="card compact"><h3>מרווח צפוי בין טיפולים</h3><div class="muted tiny" style="margin-bottom:8px">לכל שירות במחירון יש מרווח (ימים). ללקוחה עם 3 ביקורים ומעלה המערכת משתמשת במרווח האישי שלה.</div>
   ${svcMain().map(p=>`<div class="li"><div class="tx tiny">${esc(p.name)}</div><input class="inp" type="number" data-x="ivSet" data-v="${p.id}" value="${p.interval||''}" placeholder="${S.bizCfg.defaultInterval}" style="flex:0 0 80px;margin:0"><span class="muted tiny">ימים</span></div>`).join('')}</div>`;
}
function gGrowth(){
  const ym = UI.gMonth, tk = todayKey(), isCur = ym===tk.slice(0,7), [f,t0] = monthRange(ym), t = isCur ? tk : t0;
  const dom = parseKey(t).getDate(), pym = shiftYm(ym,-1), [pf,pt0] = monthRange(pym), pdim = parseKey(pt0).getDate();
  const pt = isCur ? dkey(new Date(+pym.slice(0,4), +pym.slice(5)-1, Math.min(dom,pdim))) : pt0;
  const st = periodStats(f,t), pst = periodStats(pf,pt), exp = isCur ? expectedIn(tk,t0) : null;
  const yst = periodStats(`${+ym.slice(0,4)-1}${f.slice(4)}`, `${+ym.slice(0,4)-1}${t.slice(4)}`);
  const ser = [...Array(6)].map((_,i)=>shiftYm(ym,i-5)).map(m=>{ const [a,b]=monthRange(m); return [m, periodStats(a, m===tk.slice(0,7)?tk:b)]; });
  const row = (lbl, a, b, fmt, inv, note) => `<div class="krow"><div class="tx">${lbl}${note?`<div class="muted tiny">${note}</div>`:''}</div><b>${a==null?'—':fmt(a)}</b>${chg(a,b,inv)}</div>`;
  const money = v=>ils(v), num = v=>Math.round(v*10)/10, per = v=>v+'%';
  const prof = st.inc ? Math.round(st.net*100/st.inc) : null, pprof = pst.inc ? Math.round(pst.net*100/pst.inc) : null;
  const svc = Object.entries(st.byService).sort((a,b)=>b[1]-a[1]);
  const rate = svcMain().filter(p=>+p.minutes>=20 && +p.price).map(p=>{ const avgP=(+p.price+(+(p.priceMax||p.price)))/2; return [p.name, (avgP-(+p.cost||0))/(+p.minutes/60), !!+p.cost]; }).sort((a,b)=>b[1]-a[1]);
  const hasYear = yst.inc>0 || yst.treatments>0;
  return `<div class="cal-top"><button class="iconbtn" data-x="gMonth" data-v="-1">${ICONS.prev}</button><div class="cal-title serif">${ymLabel(ym)}</div><button class="iconbtn" data-x="gMonth" data-v="1" ${isCur?'disabled style="opacity:.3"':''}>${ICONS.next}</button></div>
  <div class="banner">${isCur?`ההשוואה היא ל-${dom} הימים הראשונים של ${ymLabel(pym)}, כדי שחודש שעוד לא נגמר לא יושווה לחודש מלא.`:`השוואה ל${ymLabel(pym)} המלא.`}</div>
  <div class="card compact">
    ${row('הכנסות', st.inc, pst.inc, money, false, `טיפולים ${ils(st.incTreat)} · קורסים ${ils(st.incCourse)}${st.incOther?' · אחר '+ils(st.incOther):''}`)}
    ${row('הוצאות', st.exp, pst.exp, money, true)}
    ${row('יתרת תזרים', st.net, pst.net, money, false, 'מה שנכנס בפועל פחות מה ששולם בפועל')}
    ${row('רווחיות משוערת', prof, pprof, per, false, 'כמה אחוז מההכנסות נשארו אחרי ההוצאות שהוזנו')}
    ${row('טיפולים', st.treatments, pst.treatments, num)}
    ${row('לקוחות', st.clients, pst.clients, num, false, `${st.newClients} חדשות · ${st.returning} חוזרות`)}
    ${row('הכנסה ממוצעת לטיפול', st.avgTreat, pst.avgTreat, money)}
    ${row('הכנסה לשעת עבודה', st.perHour, pst.perHour, money, false, st.perHour==null?'מחושב מטיפולים שנסגרו ביומן, לפי משך התור':'הכנסה מטיפולים חלקי שעות הטיפול בפועל')}
    ${row('תפוסת היומן', st.occ, pst.occ, per, false, `${num(st.bookedH)} מתוך ${num(st.capH)} שעות עבודה מוגדרות`)}
    ${row('ביטולים ואי-הגעה', st.cancels+st.noshows, pst.cancels+pst.noshows, num, true)}
    ${row('קורסים שנמכרו', st.coursesSold, pst.coursesSold, num)}
    ${st.leads!=null?row('המרת לידים', st.leads?pct(st.leadsWon,st.leads):null, pst.leads?pct(pst.leadsWon,pst.leads):null, per, false, `${st.leadsWon} מתוך ${st.leads} פניות נרשמו או שילמו מקדמה`):`<div class="krow"><div class="tx">המרת לידים<div class="muted tiny">אין נתונים – הלידים מגיעים מהאתר אחרי החיבור שלו</div></div><b>—</b></div>`}
    ${row('תכנים שפורסמו', st.posted, pst.posted, num)}
  </div>
  ${isCur&&exp?`<div class="card compact"><h3>תחזית לסוף החודש <small>בנפרד מהנתונים בפועל</small></h3><div class="kpi"><div><b>${ils(st.inc)}</b><span>התקבל עד היום</span></div><div><b>${ilsR(exp.lo,exp.hi)}</b><span>צפוי מתורים וקורסים שנקבעו</span></div></div>
    <div class="muted tiny" style="margin-top:8px">אם כל התורים שנקבעו יתקיימו וישולמו: ${ilsR(st.inc+exp.lo, st.inc+exp.hi)} בסוף החודש.</div></div>`:''}
  <div class="card compact"><h3>6 חודשים <small>הכנסות · הוצאות</small></h3>${vbars(ser.map(([m,s])=>[ymShort(m), s.inc, s.exp]), ils)}<div class="legend"><span><i style="background:var(--base-d)"></i>הכנסות</span><span><i style="background:#E3CFC6"></i>הוצאות</span></div></div>
  <div class="card compact"><h3>טיפולים בכל חודש</h3>${vbars(ser.map(([m,s])=>[ymShort(m), s.treatments]))}</div>
  ${hasYear?`<div class="card compact"><h3>לעומת ${ymLabel(`${+ym.slice(0,4)-1}${ym.slice(4)}`)}</h3>${row('הכנסות', st.inc, yst.inc, money)}${row('טיפולים', st.treatments, yst.treatments, num)}${row('לקוחות', st.clients, yst.clients, num)}</div>`:''}
  <div class="card compact"><h3>השירותים המכניסים ביותר</h3>${svc.length?bars(svc.slice(0,6), svc[0][1]):'<div class="empty">יופיע אחרי סגירת טיפולים עם תשלום</div>'}</div>
  <div class="card compact"><h3>השירותים המשתלמים ביותר לשעה</h3>${rate.length?rate.slice(0,6).map(([n,v,c])=>`<div class="li"><div class="tx tiny">${esc(n)}</div><b>${ils(v)}</b></div>`).join('')+`<div class="muted tiny" style="margin-top:6px">לפי המחירון ומשך הטיפול${rate.some(r=>r[2])?', פחות עלות חומרים כשהוזנה':'. כדי לחשב רווח אמיתי, הזיני עלות חומרים במחירון'}.</div>`:'<div class="empty">הזיני משך טיפול במחירון</div>'}</div>
  <div class="card compact"><h3>קורסים מול טיפולים</h3>${st.inc?`<div class="bar" style="height:12px"><i style="width:${pct(st.incCourse,st.inc)}%"></i></div><div class="muted tiny" style="margin-top:6px">${pct(st.incCourse,st.inc)}% מההכנסות מקורסים · ${pct(st.incTreat,st.inc)}% מטיפולים</div>`:'<div class="empty">אין עדיין הכנסות בחודש הזה</div>'}</div>`;
}
function gSim(){
  const s = UI.sim, ps = priceStats(), tk = todayKey();
  const months = [1,2,3].map(i=>shiftYm(tk.slice(0,7),-i)).map(m=>{ const [a,b]=monthRange(m); return periodStats(a,b); }).filter(x=>x.inc>0);
  const base = months.length ? sum(months,x=>x.inc)/months.length : null;
  const svcs = svcMain();
  if(!s.svc && svcs[0]) s.svc = svcs[0].id;
  return `<div class="banner">הסימולטור מראה מה יקרה להכנסה החודשית בכל תרחיש, ובודק אם הוא נכנס לשעות העבודה שכבר הגדרת. ${base!=null?`הבסיס: ממוצע ${months.length} החודשים האחרונים (${ils(base)}).`:'עוד אין חודש מלא עם הכנסות, ולכן מוצג רק השינוי.'}</div>
  <div class="card compact">
    <label class="f">עוד תורים בחודש: <b id="sv1">${s.appts}</b></label><input type="range" min="0" max="30" value="${s.appts}" data-sim="appts" class="rng">
    <label class="f">עוד קורסים בחודש: <b id="sv2">${s.courses}</b></label><input type="range" min="0" max="5" value="${s.courses}" data-sim="courses" class="rng">
    <label class="f">העלאת מחיר לשירות</label><select class="inp" data-sim="svc">${svcs.map(p=>`<option value="${p.id}" ${s.svc===p.id?'selected':''}>${esc(p.name)} · ${svcPriceTxt(p)}</option>`).join('')}</select>
    <label class="f">שינוי מחיר: <b id="sv3">${s.pct}%</b></label><input type="range" min="0" max="30" step="5" value="${s.pct}" data-sim="pct" class="rng">
    <label class="f">שיפור בהחזרת לקוחות: <b id="sv4">${s.ret}%</b></label><input type="range" min="0" max="50" step="5" value="${s.ret}" data-sim="ret" class="rng">
  </div>
  <div id="simOut">${simOut(base, ps)}</div>`;
}
function simOut(base, ps){
  const s = UI.sim, tk = todayKey();
  const cap30 = capacityRange(tk, dkey(addDays(today(),29)));
  const avgT = ps.avg || 0;
  const coursePrices = (S.courseTypes||[]).map(t=>+t.price).filter(Boolean), avgC = coursePrices.length ? sum(coursePrices)/coursePrices.length : 0;
  const p = svcById(s.svc), from90 = dkey(addDays(today(),-90));
  const cnt = p ? (S.appts||[]).filter(a=>a.serviceId===p.id && a.status==='done' && a.date>=from90).length/3 : 0;
  const R = retentionStats(), lost = R.late + R.risk;
  const parts = [
    ['עוד '+s.appts+' תורים', s.appts*avgT, s.appts ? (s.appts<=cap30.slots ? `בתוך שעות העבודה – יש ${cap30.slots} תורים פנויים ב-30 הימים הקרובים` : `חורג מהשעות שהגדרת: פנויים רק ${cap30.slots} תורים ב-30 יום`) : '', s.appts<=cap30.slots],
    ['עוד '+s.courses+' קורסים', s.courses*avgC, s.courses ? (avgC ? 'קורס דורש יום הדרכה – כדאי לשבץ אותו ביום שכבר מוקדש לקורסים' : 'הזיני מחיר לסוגי הקורסים כדי לחשב') : '', true],
    ['מחיר +'+s.pct+'%', p ? cnt*(+p.price)*s.pct/100 : 0, s.pct && p ? (cnt ? `לפי ${Math.round(cnt*10)/10} טיפולים בחודש בממוצע בשירות הזה, בלי תוספת שעות` : 'עוד אין טיפולים רשומים בשירות הזה, ולכן אין בסיס לחישוב') : '', true],
    ['החזרת לקוחות +'+s.ret+'%', lost*s.ret/100*avgT, s.ret ? `${lost} לקוחות עברו את המועד הצפוי. אם ${Math.round(lost*s.ret/100)} מהן יחזרו – באותן שעות עבודה` : '', true]
  ];
  const add = sum(parts, x=>x[1]);
  const inHours = parts.every(x=>x[3]);
  return `<div class="card compact"><div class="kpi"><div><b>+${ils(add)}</b><span>תוספת בחודש</span></div><div><b>${base!=null?ils(base+add):'—'}</b><span>הכנסה חודשית בתרחיש</span></div></div>
    ${parts.filter(x=>x[2]).map(x=>`<div class="li"><div class="tx">${esc(x[0])}<div class="muted tiny">${esc(x[2])}</div></div><b>+${ils(x[1])}</b></div>`).join('')}
    <div class="${inHours?'okbox':'warnbox'}" style="margin-top:10px">${inHours?'✓ התרחיש הזה אפשרי בלי להגדיל את שעות העבודה שלך.':'⚠ התרחיש דורש יותר שעות ממה שהגדרת. הדרכים להגדיל הכנסה בלי שעות נוספות: מחיר, תמהיל טיפולים, קורסים ושימור לקוחות.'}</div>
    <div class="muted tiny" style="margin-top:8px">מחיר ממוצע לתור: ${ils(avgT)} (${ps.src==='actual'?'לפי מה שגבית בפועל':'לפי המחירון'}).</div></div>`;
}
function gReviews(){
  const L = S.reviews||[];
  return `<div class="muted tiny" style="margin:-4px 2px 10px">סקירות נוצרות אוטומטית מהנתונים: תוכנית בתחילת שבוע, סיכום בסוף שבוע (חמישי אחה״צ), תוכנית בתחילת חודש ודוח מלא אחרי סוף החודש.</div>
  <div class="btns" style="margin-bottom:10px"><button class="btn ghost" data-x="reviewNow" data-v="weekStart">סקירה שבועית עכשיו</button><button class="btn ghost" data-x="reviewNow" data-v="monthStart">תוכנית חודשית עכשיו</button></div>
  ${L.map(r=>`<div class="li" data-x="review" data-v="${r.id}" style="cursor:pointer"><div class="tx">${r.seen?'':'● '}${esc(r.title)}<div class="muted tiny">${new Date(r.created).toLocaleDateString('he-IL')}</div></div><span class="muted">‹</span></div>`).join('')||'<div class="empty">עוד אין סקירות</div>'}`;
}
function reviewSheet(id){
  const r = (S.reviews||[]).find(x=>x.id===id); if(!r) return;
  if(!r.seen){ r.seen=true; save(); }
  const d = r.data; let body='';
  const acts = a => a&&a.length ? `<div class="card compact"><h3>3 הפעולות החשובות</h3>${a.map((x,i)=>`<div class="ins"><div class="ins-h"><span class="ins-i">${i+1}</span><b>${esc(x.title)}</b></div><div class="ins-a">${esc(x.action)}</div><div class="ins-w">למה: ${esc(x.why)}</div></div>`).join('')}</div>` : '';
  const cmp = (st,pst) => `<div class="card compact">${[['הכנסות','inc',ils],['הוצאות','exp',ils,1],['יתרת תזרים','net',ils],['טיפולים','treatments',x=>x],['לקוחות','clients',x=>x],['לקוחות חדשות','newClients',x=>x],['ביטולים','cancels',x=>x,1],['אי-הגעה','noshows',x=>x,1],['תפוסת יומן','occ',x=>x+'%'],['הכנסה לשעה','perHour',x=>ils(x)]].map(([n,k,f,inv])=>`<div class="krow"><div class="tx">${n}</div><b>${st[k]==null?'—':f(st[k])}</b>${chg(st[k],pst[k],inv)}</div>`).join('')}</div>`;
  if(r.kind==='weekStart') body = weekPlanHTML(d, d.ws===wkey(today()));
  if(r.kind==='weekEnd') body = `<div class="muted tiny" style="margin-bottom:8px">לעומת השבוע הקודם</div>${cmp(d.st,d.pst)}${acts(d.actions)}`;
  if(r.kind==='monthStart') body = `<div class="card compact"><div class="kpi"><div><b>${d.target?ils(d.target):'—'}</b><span>יעד הכנסה</span></div><div><b>${d.wl}</b><span>ימי עבודה שנותרו</span></div><div><b>${ilsR(d.expLo,d.expHi)}</b><span>כבר צפוי מתורים</span></div><div><b>${d.slots}</b><span>תורים פנויים לשיבוץ</span></div></div>
    ${d.target?`<div class="muted tiny" style="margin-top:8px">${d.afterBooked>0?`כדי להגיע ליעד צריך עוד ${ils(d.afterBooked)}${d.perDay?` – כ-${ils(d.perDay)} ליום עבודה`:''}${d.slotsNeeded?`, בערך ${d.slotsNeeded} תורים נוספים`:''}. ${d.feasible===false?'זה יותר מהחלונות הפנויים – כדאי לשלב קורס או עדכון מחיר.':'זה אפשרי בתוך שעות העבודה שהגדרת.'}`:'התורים שכבר נקבעו מכסים את היעד 🤍'}</div>`:'<div class="muted tiny" style="margin-top:8px">עוד לא הוגדר יעד הכנסה חודשי. אפשר להגדיר בעסק ← יעדים.</div>'}</div>${acts(d.actions)}`;
  if(r.kind==='monthEnd') body = `<div class="muted tiny" style="margin-bottom:8px">לעומת ${ymLabel(shiftYm(d.ym,-1))}</div>${cmp(d.st,d.pst)}
    ${d.good.length?`<div class="card compact"><h3>הצלחות</h3>${d.good.map(x=>`<div class="li"><div class="tx">✓ ${esc(x)}</div></div>`).join('')}</div>`:''}
    ${d.bad.length?`<div class="card compact"><h3>נקודות לשיפור</h3>${d.bad.map(x=>`<div class="li"><div class="tx">${esc(x)}</div></div>`).join('')}</div>`:''}
    <div class="sec-t">המלצות לחודש הבא</div>${acts(d.actions)}`;
  openSheet(`<h2 class="serif">${esc(r.title)}</h2>${body}<button class="btn ghost" data-a="close">סגירה</button>`);
}

/* ================= יעדים חכמים ================= */
function goalsSmart(){
  const G = S.bgoals||[];
  return G.map(g=>{ const o = goalEval(g), u = GK[g.kind][1], fmt = v => v==null?'—':(u==='₪'?ils(v):u==='%'?v+'%':v);
    let detail = '';
    if(g.kind==='income' || g.kind==='profit') detail = `<div class="kpi" style="margin-top:10px"><div><b>${fmt(o.cur)}</b><span>${g.kind==='income'?'התקבל בפועל':'רווח עד היום'}</span></div><div><b>${fmt(o.missing)}</b><span>חסר ליעד</span></div><div><b>${ilsR(o.exp.lo,o.exp.hi)}</b><span>צפוי מתורים שנקבעו</span></div><div><b>${o.wl}</b><span>ימי עבודה שנותרו</span></div><div><b>${o.perDay!=null&&o.afterBooked>0?ils(o.perDay):'—'}</b><span>נדרש ליום עבודה</span></div><div><b>${o.capR.slots}</b><span>תורים פנויים לשיבוץ</span></div></div>
      <div class="${o.feasible===false?'warnbox':'okbox'}" style="margin-top:10px">${o.reached?'הגעת ליעד 🎉':o.afterBooked<=0?'התורים שנקבעו מכסים את היעד – נשאר רק לקיים ולגבות.':o.feasible===false?`כדי להגיע ליעד צריך כ-${o.slotsNeeded} תורים נוספים, ויש ${o.capR.slots} פנויים בשעות שהגדרת. אפשר לסגור את הפער עם קורס, עדכון מחיר או מכירת שירות משתלם יותר – בלי להוסיף שעות.`:o.slotsNeeded!=null?`אפשרי: כ-${o.slotsNeeded} תורים נוספים מתוך ${o.capR.slots} הפנויים.`:'הזיני מחירים במחירון כדי לחשב.'}</div>`;
    else if(g.kind==='occupancy') detail = `<div class="muted tiny" style="margin-top:8px">${o.reached?'הגעת ליעד 🎉':`עוד כ-${o.slotsNeeded} תורים כדי להגיע ל-${o.target}%.`}</div>`;
    else if(g.kind==='courses') detail = `<div class="muted tiny" style="margin-top:8px">${o.open?`יש ${o.open} מועדי קורס פנויים שאפשר למכור.`:'אין כרגע מועדי קורס פנויים – אפשר לפתוח מועדים בלשונית קורסים.'}</div>`;
    else if(g.kind==='retention') detail = `<div class="muted tiny" style="margin-top:8px">${o.cur==null?'עוד אין מספיק נתונים לחישוב שימור.':`${o.r.late+o.r.risk} לקוחות לא חזרו במועד – החזרה שלהן מקדמת את היעד.`}</div>`;
    const nx = o.reached ? nextGoalSuggestion(g,o) : null;
    return `<div class="card compact"><h3>${GK[g.kind][0]} · ${GP[g.period]} <small>${esc(o.label)}</small></h3>
      <div style="display:flex;justify-content:space-between;font-size:14px"><span>${fmt(o.cur)} מתוך ${fmt(o.target)}</span><span class="muted">${o.pct==null?'—':o.pct+'%'}</span></div><div class="bar"><i style="width:${o.pct||0}%"></i></div>
      ${detail}
      ${nx?`<div class="banner" style="margin:10px 0 0">יעד המשך מוצע: <b style="font-weight:500">${fmt(nx.target)}</b><div class="muted tiny">${esc(nx.why)}</div><div class="btns"><button class="btn" data-x="gNext" data-v="${g.id}" data-t="${nx.target}">אישור</button><button class="btn ghost" data-x="bgEdit" data-v="${g.id}">שינוי</button></div></div>`:''}
      <button class="linkbtn" data-x="bgEdit" data-v="${g.id}">עריכה</button></div>`; }).join('') +
    `<button class="btn" data-x="bgEdit" data-v="">+ יעד עסקי</button>`;
}
function bgSheet(id){
  const g = (S.bgoals||[]).find(x=>x.id===id) || {id:'',kind:'income',period:'month',target:'',ladder:[]};
  editing = {bg:g.id};
  openSheet(`<h2 class="serif">${g.id?'עריכת יעד':'יעד עסקי חדש'}</h2>
  <div class="row"><div><label class="f">סוג</label><select class="inp" id="bgK">${Object.entries(GK).map(([k,[n]])=>`<option value="${k}" ${g.kind===k?'selected':''}>${n}</option>`).join('')}</select></div>
  <div><label class="f">תקופה</label><select class="inp" id="bgP">${Object.entries(GP).map(([k,n])=>`<option value="${k}" ${g.period===k?'selected':''}>${n}</option>`).join('')}</select></div></div>
  <label class="f">יעד (₪, מספר או אחוז)</label><input class="inp" type="number" inputmode="decimal" id="bgT" value="${g.target}">
  <label class="f">סולם יעדים להמשך (לא חובה, מופרד בפסיקים)</label><input class="inp" id="bgL" value="${esc((g.ladder||[]).join(', '))}" placeholder="למשל: 18000, 20000">
  <button class="btn" data-x="bgSave">שמירה</button>${g.id?'<button class="btn danger" data-x="bgDel">מחיקה</button>':''}`);
}

/* ================= אירועים ================= */
document.addEventListener('click', e=>{
  const el = e.target.closest('[data-x]'); if(!el) return;
  const x = el.dataset.x, v = el.dataset.v;
  switch(x){
    case 'gSeg': closeSheet(); UI.tab='biz'; UI.bizSeg='growth'; UI.gSeg=v; break;
    case 'gWs': UI.gWs = dkey(addDays(parseKey(UI.gWs||wkey(today())), +v)); break;
    case 'gMonth': { const n=shiftYm(UI.gMonth,+v); if(n>todayKey().slice(0,7)) return; UI.gMonth=n; break; }
    case 'goGoals': closeSheet(); UI.tab='biz'; UI.bizSeg='goals'; break;
    case 'goSeg': closeSheet(); UI.tab='biz'; UI.bizSeg=v; break;
    case 'goWinback': closeSheet(); UI.tab='biz'; UI.bizSeg='growth'; UI.gSeg='ret'; render(); setTimeout(()=>{ const w=$('#winback'); w&&w.scrollIntoView({behavior:'smooth'}); },60); return;
    case 'goDebts': closeSheet(); UI.tab='biz'; UI.bizSeg='money'; UI.finSeg='dash'; UI.finWallet='biz'; render(); setTimeout(()=>{ const w=$('#debts'); w&&w.scrollIntoView({behavior:'smooth'}); },60); return;
    case 'story': { const r=reviewSnapshotWeek(wkey(today())); const sl = nextSlots(7,12); const days={}; sl.forEach(s=>{ (days[s.dk]=days[s.dk]||[]).push(t2m(s.t)); });
      const txt = storyText(Object.entries(days).map(([dk,slots])=>({dk,slots}))) || ''; void r;
      openSheet(`<h2 class="serif">נוסח לסטורי</h2>${txt?`<div class="msgbox">${esc(txt)}</div><button class="btn" data-x="copy" data-v="${esc(txt)}">העתקה</button>`:'<div class="empty">אין חלונות פנויים בשבוע הקרוב</div>'}<button class="btn ghost" data-a="close">סגירה</button>`); return; }
    case 'copy': { const t=el.dataset.v; (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('הועתק 🤍')).catch(()=>fallbackCopy(t)); return; }
    case 'wbSend': { const c=clientById(v); const info=clientInfo(c); const msg=winbackText(info); c.contacted=todayKey(); save();
      window.open(`https://wa.me/${waNum(c.p)}?text=${encodeURIComponent(msg)}`,'_blank'); render(); return; }
    case 'remindTomorrow': { const tm=dkey(addDays(today(),1)); const L=S.appts.filter(a=>a.date===tm && a.status==='booked' && a.phone);
      openSheet(`<h2 class="serif">תזכורות למחר</h2>${L.map(a=>{ const msg=`היי ${firstName(a.name)} 🤍 מזכירה שיש לך תור מחר בשעה ${a.start}. מחכה לך!`; return `<div class="li"><div class="tx">${esc(a.name)}<div class="muted tiny">${a.start} · ${esc(a.service)}</div></div><a class="pill big" href="https://wa.me/${waNum(a.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">שליחה</a></div>`; }).join('')||'<div class="empty">אין תורים מחר עם מספר טלפון</div>'}`); return; }
    case 'review': reviewSheet(v); return;
    case 'reviewNow': { const ws=wkey(today()), ym=todayKey().slice(0,7);
      const r = v==='weekStart' ? {id:uid(),kind:'weekStart',key:'manual:'+uid(),title:`סקירה שבועית · ${dm(todayKey())}`,created:new Date().toISOString(),seen:false,data:reviewSnapshotWeek(ws)} : {id:uid(),kind:'monthStart',key:'manual:'+uid(),title:`תוכנית חודשית · ${dm(todayKey())}`,created:new Date().toISOString(),seen:false,data:reviewSnapshotMonthStart(ym)};
      S.reviews.unshift(r); save(); reviewSheet(r.id); return; }
    case 'bgEdit': bgSheet(v); return;
    case 'bgSave': { const t=parseFloat($('#bgT').value); if(!(t>0)){ toast('הזיני יעד'); return; }
      const data = {kind:$('#bgK').value, period:$('#bgP').value, target:t, ladder:$('#bgL').value.split(/[,\s]+/).map(Number).filter(n=>n>0)};
      if(editing.bg) Object.assign(S.bgoals.find(g=>g.id===editing.bg), data); else S.bgoals.push({id:uid(),...data});
      if(data.kind==='income' && data.period==='month') S.finGoal.biz = t;
      save(); closeSheet(); break; }
    case 'bgDel': ask('למחוק את היעד?','מחיקה',()=>{ S.bgoals=S.bgoals.filter(g=>g.id!==editing.bg); save(); }); return;
    case 'gNext': { const g=S.bgoals.find(z=>z.id===v); g.target=+el.dataset.t; if(g.kind==='income'&&g.period==='month') S.finGoal.biz=g.target; save(); toast('היעד עודכן'); break; }
    default: return;
  }
  render();
});
document.addEventListener('input', e=>{
  const el=e.target;
  if(el.dataset && el.dataset.sim){ const k=el.dataset.sim; UI.sim[k] = k==='svc'?el.value:+el.value;
    const m={appts:'sv1',courses:'sv2',pct:'sv3',ret:'sv4'}; if(m[k]) $('#'+m[k]).textContent = UI.sim[k]+(k==='pct'||k==='ret'?'%':'');
    const tk=todayKey(); const months=[1,2,3].map(i=>shiftYm(tk.slice(0,7),-i)).map(m=>{ const [a,b]=monthRange(m); return periodStats(a,b); }).filter(x=>x.inc>0);
    $('#simOut').innerHTML = simOut(months.length?sum(months,x=>x.inc)/months.length:null, priceStats()); }
});
document.addEventListener('change', e=>{
  const el=e.target;
  if(el.dataset && el.dataset.x==='ivSet'){ const p=svcById(el.dataset.v); if(p){ p.interval = +el.value||null; save(); toast('נשמר'); } }
  if(el.dataset && el.dataset.sim==='svc'){ UI.sim.svc=el.value; }
});
