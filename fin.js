/* ===== כספים (שלב 2) =====
   כל שקל נרשם פעם אחת: תנועה אחת עם ארנק (עסק/בית), סטטוס (התקבל / צפוי) וקישור (תלמידה, קורס, לקוחה, טיפול). */
'use strict';
const FIN_CATS = {
  biz:{in:['טיפולים','קורסים','מקדמות קורס','מוצרים','אחר'], out:['חומרים','ציוד','שיווק ופרסום','הנהלת חשבונות','ביטוח','אחר']},
  home:{in:['משכורת בן הזוג','קצבאות','אחר'], out:['מזון וסופר','חשבונות ומשק בית','ילדים','רכב ודלק','בריאות','בגדים','בילויים','אחר']}
};
const METHODS = ['מזומן','ביט','העברה בנקאית','אשראי','צ׳ק'];
Object.assign(UI, { finWallet:'biz', finPeriod:'month', finRef:dkey(today()), finSeg:'dash' });

function finMigrate(){
  S.money = (S.money||[]).map(x=>({wallet:'biz', status:'paid', cat:x.type==='in'?'טיפולים':'אחר', method:'', link:null, ...x}));
  S.recurring = S.recurring || [];
  S.finGoal = S.finGoal || {biz:12000, home:0};
  S.recDone = S.recDone || {};
}
const isPaid = x => x.status !== 'expected';
function monthMoney(ym, wallet){
  const L = S.money.filter(x=>x.date.startsWith(ym) && (!wallet || (x.wallet||'biz')===wallet));
  const P = L.filter(isPaid);
  return {inc:P.filter(x=>x.type==='in').reduce((a,x)=>a+ +x.amount,0), out:P.filter(x=>x.type==='out').reduce((a,x)=>a+ +x.amount,0),
    expIn:L.filter(x=>!isPaid(x)&&x.type==='in').reduce((a,x)=>a+ +x.amount,0), expOut:L.filter(x=>!isPaid(x)&&x.type==='out').reduce((a,x)=>a+ +x.amount,0), list:L};
}
/* הוצאות קבועות: יוצרות תנועה "צפויה" פעם בחודש */
function ensureRecurring(){
  const ym = dkey(today()).slice(0,7); let added=false;
  S.recurring.forEach(r=>{ const key=r.id+'@'+ym; if(S.recDone[key]) return;
    const day = Math.min(28, Math.max(1, +r.day||1));
    S.money.push({id:uid(), date:`${ym}-${pad(day)}`, type:r.type||'out', amount:+r.amount, cat:r.cat, method:r.method||'', wallet:r.wallet, status:'expected', note:r.title, link:{kind:'rec',id:r.id}});
    S.recDone[key]=true; added=true; });
  if(added) save();
}
function periodRange(p, ref){
  const d = parseKey(ref);
  if(p==='day') return [ref, ref, d.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'})];
  if(p==='week'){ const s=weekStart(d); return [dkey(s), dkey(addDays(s,6)), `${fmtShort(s)} – ${fmtShort(addDays(s,6))}`]; }
  if(p==='year') return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`, String(d.getFullYear())];
  const e = new Date(d.getFullYear(), d.getMonth()+1, 0);
  return [dkey(new Date(d.getFullYear(), d.getMonth(), 1)), dkey(e), d.toLocaleDateString('he-IL',{month:'long',year:'numeric'})];
}
function sumRange(from, to, wallet){
  const L = S.money.filter(x=>x.date>=from && x.date<=to && (wallet==='all' || (x.wallet||'biz')===wallet));
  const s = (f)=>L.filter(f).reduce((a,x)=>a+ +x.amount,0);
  return {L, inc:s(x=>x.type==='in'&&isPaid(x)), out:s(x=>x.type==='out'&&isPaid(x)), expIn:s(x=>x.type==='in'&&!isPaid(x)), expOut:s(x=>x.type==='out'&&!isPaid(x))};
}
const bars = (rows, max) => rows.map(([k,v,extra])=>`<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-size:13.5px"><span>${esc(k)}</span><span class="muted">${ils(v)}${extra||''}</span></div><div class="bar"><i style="width:${max?Math.min(100,v*100/max):0}%"></i></div></div>`).join('');
const linkLabel = l => { if(!l) return ''; if(l.kind==='student'){ for(const c of S.courses){ const st=(c.students||[]).find(s=>s.id===l.id); if(st) return `🎓 ${st.name} · ${c.n}`; } }
  if(l.kind==='course'){ const c=S.courses.find(x=>x.id===l.id); return c?`🎓 ${c.n}`:''; }
  if(l.kind==='client'){ const c=S.clients.find(x=>x.id===l.id); return c?`👤 ${c.n}`:''; }
  if(l.kind==='rec') return '🔁 קבועה'; return ''; };

/* ---------- מסך הכספים ---------- */
function rFin(){
  ensureRecurring();
  const segs=[['dash','סיכום'],['list','תנועות'],['rec','קבועות'],['profit','רווחיות']];
  const w = UI.finWallet;
  const top = `<div class="seg">${[['biz','עסק'],['home','בית'],['all','הכול']].map(([k,n])=>`<button class="${w===k?'on':''}" data-f="wallet" data-v="${k}">${n}</button>`).join('')}<span style="width:8px"></span>${segs.map(([k,n])=>`<button class="${UI.finSeg===k?'on':''}" data-f="seg" data-v="${k}">${n}</button>`).join('')}</div>`;
  return top + ({dash:finDash,list:finList,rec:finRec,profit:finProfit}[UI.finSeg])();
}
function finDash(){
  const w = UI.finWallet, [from,to,label] = periodRange(UI.finPeriod, UI.finRef), r = sumRange(from,to,w);
  const per = `<div class="seg" style="margin-top:-6px">${[['day','יום'],['week','שבוע'],['month','חודש'],['year','שנה']].map(([k,n])=>`<button class="${UI.finPeriod===k?'on':''}" data-f="period" data-v="${k}">${n}</button>`).join('')}</div>
   <div class="cal-top"><button class="iconbtn" data-f="move" data-v="-1">${ICONS.prev}</button><div class="cal-title serif">${esc(label)}</div><button class="iconbtn" data-f="move" data-v="1">${ICONS.next}</button></div>`;
  // השוואה לתקופה קודמת
  const prevRef = UI.finPeriod==='year'? `${+UI.finRef.slice(0,4)-1}${UI.finRef.slice(4)}` : UI.finPeriod==='month' ? dkey(new Date(parseKey(UI.finRef).getFullYear(), parseKey(UI.finRef).getMonth()-1, 1)) : dkey(addDays(parseKey(UI.finRef), UI.finPeriod==='week'?-7:-1));
  const [pf,pt] = periodRange(UI.finPeriod, prevRef), pr = sumRange(pf,pt,w);
  const diff = pr.inc ? Math.round((r.inc-pr.inc)*100/pr.inc) : null;
  const goal = w==='all' ? 0 : (+S.finGoal[w]||0) * (UI.finPeriod==='year'?12:UI.finPeriod==='month'?1:0);
  // לפי קטגוריה
  const byCat = t => { const m={}; r.L.filter(x=>x.type===t&&isPaid(x)).forEach(x=>{ m[x.cat||'אחר']=(m[x.cat||'אחר']||0)+ +x.amount; }); return Object.entries(m).sort((a,b)=>b[1]-a[1]); };
  const ic = byCat('in'), oc = byCat('out');
  // גרף חודשי לשנה
  let chart='';
  if(UI.finPeriod==='year' || UI.finPeriod==='month'){
    const y = +UI.finRef.slice(0,4), months=[...Array(12)].map((_,i)=>{ const s=sumRange(`${y}-${pad(i+1)}-01`,`${y}-${pad(i+1)}-31`,w); return [i,s.inc,s.out]; });
    const mx = Math.max(1,...months.map(m=>Math.max(m[1],m[2])));
    chart = `<div class="card compact"><h3>${y} לפי חודשים <small>הכנסות · הוצאות</small></h3><div class="chart">${months.map(([i,a,b])=>`<div class="cc"><div class="cb"><i style="height:${a*100/mx}%"></i><i class="o" style="height:${b*100/mx}%"></i></div><span>${i+1}</span></div>`).join('')}</div></div>`;
  }
  return per + `<div class="card compact"><div class="stat">
     <div><b>${ils(r.inc)}</b><span>התקבל</span></div><div><b>${ils(r.out)}</b><span>הוצאות</span></div><div><b>${ils(r.inc-r.out)}</b><span>נשאר</span></div></div>
     <div class="stat" style="margin-top:8px"><div><b>${ils(r.expIn)}</b><span>צפוי להיכנס</span></div><div><b>${ils(r.expOut)}</b><span>צפוי לצאת</span></div><div><b>${ils(r.inc+r.expIn-r.out-r.expOut)}</b><span>תחזית</span></div></div>
     ${diff!=null?`<div class="muted tiny" style="margin-top:8px">${diff>=0?'▲':'▼'} ${Math.abs(diff)}% בהכנסות לעומת התקופה הקודמת</div>`:''}
     ${goal?`<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;font-size:13.5px"><span>יעד הכנסה</span><span class="muted">${ils(r.inc)} / ${ils(goal)}</span></div><div class="bar"><i style="width:${Math.min(100,r.inc*100/goal)}%"></i></div></div>`:''}
   </div>` + chart +
   (ic.length?`<div class="card compact"><h3>הכנסות לפי קטגוריה</h3>${bars(ic, ic[0][1])}</div>`:'') +
   (oc.length?`<div class="card compact"><h3>הוצאות לפי קטגוריה</h3>${bars(oc, oc[0][1])}</div>`:'') +
   `<div class="btns"><button class="btn" data-f="new">+ תנועה</button><button class="btn ghost" data-f="goal">יעד חודשי</button></div>
    <button class="btn ghost" data-f="csv">ייצוא לאקסל (CSV)</button>`;
}
function finRow(x){
  return `<div class="li" data-f="edit" data-v="${x.id}" style="cursor:pointer"><span class="pill" style="${x.type==='in'?'':'background:#F3DDD9'};${isPaid(x)?'':'opacity:.6;border:1px dashed var(--base-d)'}">${x.type==='in'?'+':'−'}${ils(x.amount)}</span>
   <div class="tx">${esc(x.note||x.cat||'')}<div class="muted tiny">${x.date.split('-').reverse().join('.')} · ${esc(x.cat||'')}${x.method?' · '+esc(x.method):''}${isPaid(x)?'':' · צפוי'}${x.link?' · '+esc(linkLabel(x.link)):''}</div></div>
   ${isPaid(x)?'':`<button class="pill" data-f="markPaid" data-v="${x.id}">התקבל</button>`}</div>`;
}
function finList(){
  const [from,to,label] = periodRange('month', UI.finRef), r = sumRange(from,to,UI.finWallet);
  const L = r.L.slice().sort((a,b)=>b.date.localeCompare(a.date));
  const overdue = S.money.filter(x=>!isPaid(x) && x.type==='in' && x.date<dkey(today()) && (UI.finWallet==='all'||x.wallet===UI.finWallet));
  return `<div class="cal-top"><button class="iconbtn" data-f="mmove" data-v="-1">${ICONS.prev}</button><div class="cal-title serif">${esc(label)}</div><button class="iconbtn" data-f="mmove" data-v="1">${ICONS.next}</button></div>
  ${overdue.length?`<div class="card compact"><h3>תשלומים שעבר מועדם <small>${ils(overdue.reduce((a,x)=>a+ +x.amount,0))}</small></h3>${overdue.map(finRow).join('')}</div>`:''}
  <button class="btn" data-f="new">+ תנועה חדשה</button>
  <div class="card compact" style="margin-top:10px">${L.map(finRow).join('')||'<div class="empty">אין תנועות בחודש הזה</div>'}</div>`;
}
function finRec(){
  return `<div class="banner">הוצאות והכנסות שחוזרות כל חודש (שכירות, הנהלת חשבונות, מנויים). בתחילת כל חודש הן נכנסות אוטומטית כ"צפויות", ומסמנים "התקבל / שולם".</div>
  ${S.recurring.map(r=>`<div class="li" data-f="recEdit" data-v="${r.id}" style="cursor:pointer"><span class="pill">${ils(r.amount)}</span><div class="tx">${esc(r.title)}<div class="muted tiny">כל ${r.day} בחודש · ${r.wallet==='home'?'בית':'עסק'} · ${esc(r.cat)}</div></div></div>`).join('')||'<div class="empty">עוד אין תנועות קבועות</div>'}
  <button class="btn" data-f="recEdit" data-v="">+ תנועה קבועה</button>`;
}
function finProfit(){
  const y = UI.finRef.slice(0,4);
  const rows = (S.courses||[]).map(c=>{
    const ids = new Set([c.id, ...(c.students||[]).map(s=>s.id)]);
    const L = S.money.filter(x=>x.link && ids.has(x.link.id) && x.date.startsWith(y));
    const inc = L.filter(x=>x.type==='in'&&isPaid(x)).reduce((a,x)=>a+ +x.amount,0), out = L.filter(x=>x.type==='out'&&isPaid(x)).reduce((a,x)=>a+ +x.amount,0);
    return [c.n, inc, out];
  }).filter(r=>r[1]||r[2]);
  const pl = (S.priceList||[]).filter(p=>p.price);
  return `<div class="card compact"><h3>רווחיות לפי קורס · ${y}</h3>${rows.length?rows.map(([n,i,o])=>`<div class="li"><div class="tx">${esc(n)}<div class="muted tiny">הכנסות ${ils(i)} · הוצאות ${ils(o)}</div></div><b>${ils(i-o)}</b></div>`).join(''):'<div class="muted tiny">כשמקשרים תשלומי תלמידות והוצאות לקורס, הרווח שלו מחושב כאן אוטומטית.</div>'}</div>
  <div class="card compact"><h3>רווחיות לפי טיפול</h3><div class="muted tiny" style="margin-bottom:6px">מחיר פחות עלות חומרים לטיפול. את העלות מעדכנים במחירון (עסק ← מחירון).</div>
   ${pl.map(p=>{ const prof=(+p.price||0)-(+p.cost||0), hr=p.minutes?prof/(p.minutes/60):0; return `<div class="li"><div class="tx">${esc(p.name)}<div class="muted tiny">${ils(p.price)} − חומרים ${ils(p.cost||0)}${hr?` · ${ils(hr)} לשעה`:''}</div></div><b>${ils(prof)}</b></div>`; }).join('')||'<div class="empty">המחירון ריק</div>'}</div>`;
}

/* ---------- טפסים ---------- */
function txSheet(id, preset){
  const x = S.money.find(m=>m.id===id) || {id:'', date:dkey(today()), type:'in', amount:'', cat:'', method:'', wallet:UI.finWallet==='all'?'biz':UI.finWallet, status:'paid', note:'', link:null, ...(preset||{})};
  editing = {tx:x.id, link:x.link};
  const cats = t => FIN_CATS[x.wallet||'biz'][t];
  openSheet(`<h2 class="serif">${x.id?'עריכת תנועה':'תנועה חדשה'}</h2>
  <div class="row"><input class="inp" id="tA" type="number" inputmode="decimal" placeholder="סכום" value="${x.amount}"><select class="inp" id="tT" data-f="retype"><option value="in" ${x.type==='in'?'selected':''}>הכנסה</option><option value="out" ${x.type==='out'?'selected':''}>הוצאה</option></select></div>
  <div class="row"><div><label class="f">תאריך</label><input class="inp" type="date" id="tD" value="${x.date}"></div><div><label class="f">שייך ל</label><select class="inp" id="tW"><option value="biz" ${x.wallet!=='home'?'selected':''}>עסק</option><option value="home" ${x.wallet==='home'?'selected':''}>בית</option></select></div></div>
  <div class="row"><div><label class="f">קטגוריה</label><select class="inp" id="tC">${[...new Set([...FIN_CATS.biz.in,...FIN_CATS.biz.out,...FIN_CATS.home.in,...FIN_CATS.home.out])].map(c=>`<option ${x.cat===c?'selected':''}>${c}</option>`).join('')}</select></div>
  <div><label class="f">אמצעי תשלום</label><select class="inp" id="tM"><option value="">—</option>${METHODS.map(m=>`<option ${x.method===m?'selected':''}>${m}</option>`).join('')}</select></div></div>
  <label class="f">פירוט</label><input class="inp" id="tN" value="${esc(x.note||'')}">
  <div class="switch">התקבל / שולם בפועל<button class="tg ${isPaid(x)?'on':''}" id="tP" data-a="tg"></button></div>
  ${x.link?`<div class="muted tiny" style="margin-bottom:10px">מקושר: ${esc(linkLabel(x.link))}</div>`:''}
  <button class="btn" data-f="txSave">שמירה</button>${x.id?'<button class="btn danger" data-f="txDel">מחיקה</button>':''}`);
  void cats;
}
function recSheet(id){
  const r = S.recurring.find(x=>x.id===id) || {id:'', title:'', amount:'', day:1, wallet:'biz', cat:'הנהלת חשבונות', type:'out', method:''};
  editing = {rec:r.id};
  openSheet(`<h2 class="serif">${r.id?'עריכת תנועה קבועה':'תנועה קבועה חדשה'}</h2>
  <label class="f">שם</label><input class="inp" id="rT" value="${esc(r.title)}" placeholder="למשל: רואת חשבון">
  <div class="row"><div><label class="f">סכום</label><input class="inp" id="rA" type="number" value="${r.amount}"></div><div><label class="f">יום בחודש</label><input class="inp" id="rD" type="number" min="1" max="28" value="${r.day}"></div></div>
  <div class="row"><div><label class="f">סוג</label><select class="inp" id="rY"><option value="out" ${r.type!=='in'?'selected':''}>הוצאה</option><option value="in" ${r.type==='in'?'selected':''}>הכנסה</option></select></div><div><label class="f">שייך ל</label><select class="inp" id="rW"><option value="biz" ${r.wallet!=='home'?'selected':''}>עסק</option><option value="home" ${r.wallet==='home'?'selected':''}>בית</option></select></div></div>
  <label class="f">קטגוריה</label><select class="inp" id="rC">${[...new Set([...FIN_CATS.biz.out,...FIN_CATS.home.out,...FIN_CATS.biz.in,...FIN_CATS.home.in])].map(c=>`<option ${r.cat===c?'selected':''}>${c}</option>`).join('')}</select>
  <button class="btn" data-f="recSave">שמירה</button>${r.id?'<button class="btn danger" data-f="recDel">מחיקה</button>':''}`);
}
function finCsv(){
  const cols=[['date','תאריך'],['type','סוג'],['amount','סכום'],['wallet','שייך ל'],['cat','קטגוריה'],['method','אמצעי תשלום'],['status','סטטוס'],['note','פירוט']];
  const q = v => '"'+String(v??'').replace(/"/g,'""')+'"';
  const val = (x,k) => k==='type'?(x.type==='in'?'הכנסה':'הוצאה'):k==='wallet'?(x.wallet==='home'?'בית':'עסק'):k==='status'?(isPaid(x)?'התקבל':'צפוי'):x[k];
  const L = S.money.filter(x=>UI.finWallet==='all'||x.wallet===UI.finWallet).sort((a,b)=>a.date.localeCompare(b.date));
  const txt = '\uFEFF'+cols.map(c=>q(c[1])).join(',')+'\n'+L.map(x=>cols.map(([k])=>q(val(x,k))).join(',')).join('\n');
  saveFile(`ksafim-${dkey(today())}.csv`, txt, 'text/csv').then(ok=>{ if(!ok) navigator.clipboard && navigator.clipboard.writeText(txt).then(()=>toast('הטבלה הועתקה')); });
}

document.addEventListener('click', e=>{
  const el = e.target.closest('[data-f]'); if(!el || el.tagName==='SELECT') return;
  const f = el.dataset.f, v = el.dataset.v;
  switch(f){
    case 'wallet': UI.finWallet=v; break;
    case 'seg': UI.finSeg=v; break;
    case 'period': UI.finPeriod=v; break;
    case 'move': { const d=parseKey(UI.finRef), n=+v; UI.finRef = dkey(UI.finPeriod==='year'? new Date(d.getFullYear()+n,d.getMonth(),1) : UI.finPeriod==='month'? new Date(d.getFullYear(),d.getMonth()+n,1) : addDays(d, n*(UI.finPeriod==='week'?7:1))); break; }
    case 'mmove': { const d=parseKey(UI.finRef); UI.finRef=dkey(new Date(d.getFullYear(),d.getMonth()+ +v,1)); break; }
    case 'new': txSheet(''); return;
    case 'edit': txSheet(v); return;
    case 'markPaid': { const x=S.money.find(m=>m.id===v); x.status='paid'; save(); toast('סומן כהתקבל'); break; }
    case 'txSave': { const a=parseFloat($('#tA').value); if(!a){ toast('הזיני סכום'); return; }
      const data={amount:a,type:$('#tT').value,date:$('#tD').value||dkey(today()),wallet:$('#tW').value,cat:$('#tC').value,method:$('#tM').value,note:$('#tN').value.trim(),status:$('#tP').classList.contains('on')?'paid':'expected'};
      if(editing.tx){ Object.assign(S.money.find(m=>m.id===editing.tx), data); } else S.money.push({id:uid(),link:editing.link||null,...data});
      save(); closeSheet(); toast('נשמר'); break; }
    case 'txDel': ask('למחוק את התנועה?','מחיקה',()=>{ S.money=S.money.filter(m=>m.id!==editing.tx); save(); }); return;
    case 'goal': ask(`יעד הכנסה חודשי (${UI.finWallet==='home'?'בית':'עסק'}) בשקלים`,'שמירה',n=>{ const x=parseFloat(n); if(x>=0){ S.finGoal[UI.finWallet==='home'?'home':'biz']=x; save(); } },String(S.finGoal[UI.finWallet==='home'?'home':'biz']||'')); return;
    case 'recEdit': recSheet(v); return;
    case 'recSave': { const t=$('#rT').value.trim(), a=parseFloat($('#rA').value); if(!t||!a){ toast('חסר שם או סכום'); return; }
      const data={title:t,amount:a,day:+$('#rD').value||1,type:$('#rY').value,wallet:$('#rW').value,cat:$('#rC').value};
      if(editing.rec) Object.assign(S.recurring.find(r=>r.id===editing.rec), data); else S.recurring.push({id:uid(),...data});
      save(); closeSheet(); toast('נשמר'); break; }
    case 'recDel': ask('למחוק את התנועה הקבועה? תנועות שכבר נרשמו יישארו.','מחיקה',()=>{ S.recurring=S.recurring.filter(r=>r.id!==editing.rec); save(); }); return;
    case 'csv': finCsv(); return;
    default: return;
  }
  render();
});
