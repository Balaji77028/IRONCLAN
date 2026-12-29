/* IRON CLAN: planner layer
   Adds the Today and Plan screens, the muscle map and the one-line set logger.
   Planner data lives inside the app's own state (appState.planner), so it is saved,
   backed up, restored and undone together with workouts, sleep and nutrition.
   Loaded before the main script; ICPlanner.boot() is called from initApp(). */
window.ICPlanner = (function () {
'use strict';
/* ---------- 1. Your details: edit names and starter lists here ---------- */
const SAMPLE_DATA = false;                            // true fills a brand-new install with example entries
const COPY_KEY = 'ironclan_planner_v6', BEFORE_KEY = 'ironclan_before_v6';
const PLAN_TABS = ['Week','Tasks','Groceries','Checklist','Self-care','Rules','Money'];
const ACC_TYPES = {Cash:'sage',Bank:'blue','UPI / wallet':'plum','Credit card':'rose'};
const COLORS = ['sage','terracotta','rose','blue','plum','sand','teal','stone'];
const PRI = [['High','red'],['Medium','terracotta'],['Low','blue'],['None','stone']];
const SLOTS = ['Breakfast','Lunch','Snack','Dinner'];
const STAPLES = ['Oats','Eggs','Tofu','Fruit','Curd'];
const RULECATS = {Mind:'plum',Body:'sage',Money:'terracotta',Work:'blue',Phone:'rose'};
const CATS = {Groceries:'sage',Rent:'plum',Fuel:'terracotta','Bills & subscriptions':'blue','Loans & cards':'rose',Clothes:'sand',Fun:'teal',Other:'stone'};
const STATUS = ['In stock','Running low','To buy'];
const MOODS = ['Heavy','Low','Okay','Good','Bright'];
const WATER_GOAL = 10;                                 // glasses of 250 ml, the same scale the Nutrition tab uses
/* Which muscles each view of the figure shows (drawn in muscles.js) */
const FIG = window.IC_MUSCLES;
const BODY = {front:Object.keys(FIG.front.parts).filter(Boolean),back:Object.keys(FIG.back.parts).filter(Boolean)};
const SHOW_MEALS = false;                              // Nutrition already plans meals; set to true to bring back "Meals this week" in Plan

/* ---------- 2. Dates (always from the device clock) ---------- */
const DN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const p2=n=>String(n).padStart(2,'0');
const key=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const D=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const now=()=>key(new Date());
const add=(k,n)=>{const d=D(k);d.setDate(d.getDate()+n);return key(d)};
const addM=(k,n)=>{const d=D(k);return key(new Date(d.getFullYear(),d.getMonth()+n,1))};
const wd=k=>(D(k).getDay()+6)%7;                       // Monday = 0
const week=k=>{const m=add(k,-wd(k));return[0,1,2,3,4,5,6].map(i=>add(m,i))};
const dim=k=>{const d=D(k);return new Date(d.getFullYear(),d.getMonth()+1,0).getDate()};
const day=k=>DN[D(k).getDay()], d3=k=>day(k).slice(0,3), md=k=>`${MN[D(k).getMonth()].slice(0,3)} ${D(k).getDate()}`;
const full=k=>`${day(k)}, ${MN[D(k).getMonth()]} ${D(k).getDate()}`, mt=k=>`${MN[D(k).getMonth()]} ${D(k).getFullYear()}`;
const range=k=>{const w=week(k);return`${md(w[0])} – ${md(w[6])}`};
const rel=k=>{const n=Math.round((D(k)-D(now()))/864e5);return n===0?'Today':n===1?'Tomorrow':n===-1?'Yesterday':`${d3(k)}, ${md(k)}`};
const tm=t=>{if(!t)return'';let[h,m]=t.split(':').map(Number);return`${h%12||12}:${p2(m)} ${h<12?'am':'pm'}`};
const dur=m=>m>=60?`${Math.floor(m/60)}h${m%60?` ${m%60}m`:''}`:`${m}m`;
const inr=n=>{const v=Math.round(Math.abs(n)*100)/100;return(n<0&&v?'−':'')+'₹'+v.toLocaleString('en-IN',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2})};

/* ---------- 3. Small helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let _n=0;const uid=()=>Date.now().toString(36)+(_n++).toString(36)+Math.random().toString(36).slice(2,5);
const sum=(a,f)=>a.reduce((t,x)=>t+(+f(x)||0),0), pct=(a,b)=>b?Math.round(a/b*100):0;
const byTime=(a,b)=>(a.time||'99').localeCompare(b.time||'99');
const col=c=>`--c:var(--${esc(c)})`;

/* ---------- 4. Sample data, dated around the day you first open the app ---------- */
const OLD_LABELS=['Office day','Client calls','Shoot day','Edit day','Build day','Home day','Rest day'];   // example day names from earlier versions, no longer shown
/* full=true adds example entries; otherwise only your routine and lists */
function seed(full){
  const T=now(), hr=new Date().getHours()*60+new Date().getMinutes();
  const chance=(s,p)=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return((h^h>>>15)>>>0)%1000/1000<p};
  const L=(a,f)=>a.map((x,i)=>({id:uid(),...f(x,i)}));
  const s={v:1,sample:!!full,name:'',labels:['','','','','','',''],ownLabels:true,days:{},paid:{},timer:{mins:50,end:0,left:0}};
  s.schedule=L([['06:00','Wake up, water, no phone'],['06:15','Yoga + pranayama'],['07:00','Skincare'],['08:30','Gym'],['10:00','Deep work'],['13:00','Lunch'],['14:00','Calls'],['20:00','Dinner'],['22:30','Read + sleep']],x=>({time:x[0],text:x[1]}));
  s.trackers=L(['Meditation','Magnesium','Vitamin D','Read 10 pages'],x=>({text:x}));
  s.habits=L(['Up at 6:00','Sunlight 20 min','No sugar','Phone away by 10 pm'],x=>({text:x}));
  s.reminders=L(['Book the CSA exam slot','Renew library card','Back up home lab VMs'],x=>({text:x}));
  s.rules=L([['Mind','No phone for the first hour'],['Body','Never skip twice'],['Money','Save first, spend after'],['Work','Ship one thing every day'],['Body','Sleep by 11']],x=>({cat:x[0],text:x[1]}));
  s.routines=L([['Morning skin','terracotta',['Cleanser','Vitamin C serum','Moisturiser','Sunscreen']],['Night skin','plum',['Cleanser','Toner','Eye cream','Night cream']],['Hair','sage',['Scalp oil','Shampoo','Conditioner']]],x=>({name:x[0],color:x[1],steps:L(x[2],t=>({text:t,buy:t==='Sunscreen'||t==='Toner'}))}));
  s.products=L([['Gentle cleanser','Morning skin',0],['Vitamin C serum','Morning skin',0],['Light moisturiser','Morning skin',0],['Sunscreen SPF 50','Morning skin',1],['Rose toner','Night skin',2],['Eye cream','Night skin',0],['Night cream','Night skin',0],['Coconut scalp oil','Hair',0],['Mild shampoo','Hair',1],['Conditioner','Hair',0]],x=>({name:x[0],routine:x[1],status:STATUS[x[2]]}));
  const t=(n,text,time,pri,done)=>({id:uid(),text,date:add(T,n),time:time||'',pri:pri||'None',done:!!done});
  s.tasks=[t(0,'Tailor resume for a SOC Analyst L1 role','10:00','High',1),t(0,'Splunk lab: hunt failed-login bursts','11:30','High',1),t(0,'CSA revision: incident response','14:30','Medium'),t(0,'Write up Wazuh alert triage notes','17:00','Low'),t(0,'Follow up on two applications','','None',1),
    t(-2,'Refresh LinkedIn headline','','Medium'),t(-4,'Document the Shuffle playbook','16:00','Low'),
    t(1,'Practise 10 interview questions','10:00','High'),t(1,'Send weekly application batch','15:00','Medium'),t(2,'Map lab alerts to MITRE ATT&CK','11:00','Medium'),t(3,'Sentinel KQL practice set','10:30','High'),t(5,'Publish a home lab write-up','','Low'),t(6,'Plan next week’s applications','18:00','None')];
  const past=['Review Sentinel alert rules','Apply to three SOC roles','Phishing email analysis lab','Active Directory hardening notes','CSA mock test','Tidy Splunk dashboards','Threat hunting reading'];
  for(let i=1;i<=20;i++){s.tasks.push(t(-i,past[i%7],'10:00','Medium',1));if(i%2)s.tasks.push(t(-i,past[(i+3)%7],'15:00','Low',1))}
  const it=(text,qty,done)=>({id:uid(),text,qty,done:!!done});
  s.lists=[{id:uid(),name:rel0(T),date:T,items:[it('Oats','1 kg',1),it('Tofu','400 g',1),it('Curd','1 L'),it('Fruit','2 kg'),it('Paneer','500 g'),it('Spinach','2 bunches',1),it('Rajma','500 g')]},{id:uid(),name:rel0(add(T,-7)),date:add(T,-7),items:[it('Eggs','12',1),it('Brown rice','2 kg',1),it('Almonds','250 g',1),it('Milk','2 L',1)]}];
  const M=[['Oats with nuts and curd','Moong chilla','Masala oats','Poha with peanuts','Besan chilla','Paneer paratha','Idli and sambar'],['Dal, rice and salad','Rajma and brown rice','Chole and roti','Tofu stir-fry and rice','Paneer bhurji and roti','Curd rice and sprouts','Sambar rice and beans'],['Roasted chana','Fruit and almonds','Sprout chaat','Buttermilk','Peanut chikki','Makhana','Banana and curd'],['Paneer tikka and salad','Soya curry and roti','Palak tofu and roti','Khichdi and curd','Mixed dal and roti','Vegetable pulao','Light soup and toast']];
  s.meals=[];const W=week(T);
  for(let w=-1;w<=0;w++)W.forEach((k,i)=>SLOTS.forEach((sl,j)=>{if(w<0||!((i>4&&j!==1)||(i===4&&j===2)))s.meals.push({id:uid(),date:add(k,7*w),slot:sl,text:M[j][(i+(w<0?2:0))%7]})}));
  s.pages=[];
  s.checks=L([['Gym bag',['Water bottle','Towel','Training shoes','Headphones']],['Content ideas',full?['What a SOC analyst does in the first hour','How to read a phishing email header','My home lab on one laptop']:[]]],x=>({name:x[0],items:L(x[1],(t,i)=>({text:t,done:full&&i===0}))}));
  s.accounts=full?L([['Cash','Cash',4000],['Savings','Bank',62000]],x=>({name:x[0],type:x[1],opening:x[2]})):[];s.moves=[];s.lastAcc='';
  const x=[[0,240,'Vegetables','Groceries'],[1,1100,'Weekly fuel','Fuel'],[2,860,'Dinner out','Fun'],[3,1480,'Weekly groceries','Groceries'],[5,199,'Music subscription','Bills & subscriptions'],[7,1299,'Cotton shirt','Clothes'],[9,1620,'Weekly groceries','Groceries'],[11,450,'Movie','Fun'],[13,1000,'Fuel top-up','Fuel'],[15,2500,'Card payment','Loans & cards'],[17,1390,'Weekly groceries','Groceries'],[20,350,'Haircut','Other'],[22,720,'Lunch with friends','Fun'],[24,1550,'Weekly groceries','Groceries'],[27,1000,'Fuel','Fuel']];
  s.expenses=[];for(const o of[0,30])x.forEach(a=>s.expenses.push({id:uid(),date:add(T,-a[0]-o),amount:a[1]+(o?60:0),note:a[2],cat:a[3]}));
  s.bills=L([['Rent','Rent',1,25000],['Electricity','Bills & subscriptions',5,2300],['Phone + Wi-Fi','Bills & subscriptions',10,1200],['Gym','Other',3,2000]],b=>({name:b[0],cat:b[1],day:b[2],amount:b[3]}));
  for(const m of[addM(T,-1),addM(T,0)]){const k=m.slice(0,7);s.paid[k]={};s.bills.forEach(b=>{const due=`${k}-${p2(b.day)}`;if(due<T&&!(k===T.slice(0,7)&&b.name==='Phone + Wi-Fi'))s.paid[k][b.id]={d:due,a:b.amount}})}
  const steps=s.routines.flatMap(r=>r.steps);
  for(let i=0;i<=35;i++){const k=add(T,-i),done={};
    [...s.schedule,...s.trackers,...steps].forEach(o=>{if(i?chance(k+o.text+o.time,.8):o.time?hr>=(+o.time.slice(0,2))*60+30&&o.text!=='Calls':chance(o.text,.55))done[o.id]=1});
    [...s.habits,...s.rules].forEach((o,j)=>{if(i?chance(k+o.text,.9)||i<3+j:chance(o.text+'z',.5))done[o.id]=1});
    s.days[k]={done,mood:MOODS[i%3===0?3:i%3===1?4:2],energy:3+i%3}}
  if(!full){for(const k of['tasks','meals','expenses','reminders','products'])s[k]=[];s.days={};s.paid={};s.lists=[{id:uid(),name:rel0(T),date:T,items:[]}]}
  return s;
}
function rel0(k){return `${d3(k)}, ${md(k)}`}

/* ---------- State ---------- */
let S=null,pop=null,F={};                               // F keeps half-typed text across redraws
const ui={tab:'Week',date:now(),month:addM(now(),0),care:'Routine',money:'Month',pri:'None',ecat:'Groceries',rcat:'Mind',span:'Today',hist:'Personal bests',mus:null,list:null,all:false,allx:false,open:{},flip:{}};

const dd=k=>S.days[k]||(S.days[k]={done:{}});
const isDone=(k,id)=>S.days[k]?.done[id]===1;
const DAILY=['schedule','trackers','habits','steps','rules'];
function arr(k){const[n,o]=k.split(':');return n==='steps'?(S.routines.find(r=>r.id===o)||{steps:[]}).steps:n==='items'?(S.lists.find(r=>r.id===o)||{items:[]}).items:n==='citems'?(S.checks.find(r=>r.id===o)||{items:[]}).items:S[n]}
const find=(k,id)=>arr(k).find(x=>x.id===id);
const on=(n,k)=>S[n].filter(x=>x.date===k).sort(byTime);
const steps=()=>S.routines.flatMap(r=>r.steps);
function stats(k){
  const c=l=>[l.filter(x=>isDone(k,x.id)).length,l.length],t=on('tasks',k),tr=c(S.trackers),wo=[t.filter(x=>x.done).length,t.length],sc=c(S.schedule),ca=c(steps()),all=[tr,wo,ca,sc];
  if(k===now()){const d=splitDay(k),l=d?setsOf(d):[];all.push([sum(l,x=>x.n),sum(l,x=>x.all)])}
  return{tr,wo,ca,sc,p:pct(sum(all,x=>x[0]),sum(all,x=>x[1]))};
}
function streak(id){let k=now(),n=0;if(!isDone(k,id))k=add(k,-1);while(isDone(k,id)){n++;k=add(k,-1)}return n}
/* A paid bill counts as spending on the day it was paid (or due, if paid in another month) */
function spent(a,b){
  const out=S.expenses.filter(e=>e.date>=a&&e.date<=b).map(e=>({cat:e.cat,amount:e.amount}));
  for(const[m,o]of Object.entries(S.paid))for(const[id,p]of Object.entries(o)){const bl=S.bills.find(x=>x.id===id);if(bl){const d=p.d.startsWith(m)?p.d:due(bl,m);if(d>=a&&d<=b)out.push({cat:bl.cat,amount:p.a})}}
  return out;
}
/* Balance = starting balance + money moved in - money moved out - spending and paid bills on that account */
const acc=id=>S.accounts.find(a=>a.id===id);
function bal(id){let v=+acc(id)?.opening||0;S.moves.forEach(m=>{if(m.to===id)v+=m.amount;if(m.from===id)v-=m.amount});S.expenses.forEach(e=>{if(e.acc===id)v-=e.amount});for(const o of Object.values(S.paid))for(const x of Object.values(o))if(x.acc===id)v-=x.a;return Math.round(v*100)/100}
const due=(b,m)=>`${m}-${p2(Math.min(b.day,dim(m+'-01')))}`;

const TICK='<svg viewBox="0 0 14 14"><path d="M2.5 7.5 5.8 10.6 11.5 4"/></svg>',CROSS='<svg viewBox="0 0 14 14"><path d="M4 4l6 6M10 4l-6 6"/></svg>';
const ck=(k,x,d,o,skip)=>`<button class="ck ${o?'on':skip?'skip':''}" data-a="tick" data-k="${k}" data-id="${x.id}" data-d="${d||''}" aria-pressed="${!!o}" aria-label="${esc(x.text||x.name||x.type)}">${skip&&!o?CROSS:TICK}</button>`;
const dots=(k,id,d)=>`<button class="dots" data-a="menu" data-k="${k}" data-id="${id}" data-d="${d||''}" aria-label="Edit, move, copy or delete">···</button>`;
function row(k,x,d,{pre='',meta='',done}={}){
  const day=DAILY.includes(k.split(':')[0]),o=done??(day?isDone(d,x.id):x.done);
  const skip=k.startsWith('steps')&&!o&&(S.days[d]?.done[x.id]===-1||d<now());
  return`<li class="row ${o?'done':''}">${pre}${ck(k,x,d,o,skip)}<span class="t">${esc(x.text||x.name||x.type)}</span>${meta?`<span class="meta">${meta}</span>`:''}${dots(k,x.id,d)}</li>`;
}
const ul=(a,none)=>a.length?`<ul>${a.join('')}</ul>`:`<p class="empty">${none}</p>`;
const ring=(p,s=40)=>{const r=s/2-3,c=2*Math.PI*r;return`<svg class="ring" width="${s}" height="${s}" aria-hidden="true"><circle class="r0" cx="${s/2}" cy="${s/2}" r="${r}"/>${p?`<circle class="r1" cx="${s/2}" cy="${s/2}" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p/100)}" transform="rotate(-90 ${s/2} ${s/2})"/>`:''}</svg>`};
const pb=(p,c)=>`<div class="pb"><i style="width:${p}%;${c?col(c):''}"></i></div>`;
const dot=c=>`<i class="dot" style="${col(c)}"></i>`;
const seg=(n,o)=>`<div class="seg">${o.map(v=>`<button data-a="set" data-n="${n}" data-v="${v}" aria-pressed="${ui[n]===v}">${v}</button>`).join('')}</div>`;
const pick=(n,o)=>`<div class="pills">${o.map(([v,c])=>`<button type="button" class="out" data-a="set" data-n="${n}" data-v="${esc(v)}" aria-pressed="${ui[n]===v}">${dot(c)}${esc(v)}</button>`).join('')}</div>`;
const nav=(u,label,h='span')=>`<span class="nv"><button class="ic" data-a="nav" data-u="${u}" data-s="-1" aria-label="Previous ${u}">‹</button><${h}>${label}</${h}><button class="ic" data-a="nav" data-u="${u}" data-s="1" aria-label="Next ${u}">›</button></span>`;
const jump=(l='Today')=>`<button class="out" data-a="today">${l}</button>`;
const plus=(k,d='',l='Add',c='')=>`<button class="ic ${c}" data-a="add" data-k="${k}" data-d="${d}" aria-label="${l}">+</button>`;
const stk=o=>{const t=sum(o,x=>x[1]);return t?`<div class="stk">${o.map(([,v,c])=>v?`<i style="flex:${v};${col(c)}"></i>`:'').join('')}</div>`:'<div class="stk none"></div>'};
/* the 7 days of the chosen week; under each day either dots (how much is planned) or a progress bar */
const wstrip=mode=>`<div class="wst">${week(ui.date).map(k=>{const n=mode==='care'?0:dayItems(k).length,p=mode==='care'?pct(...stats(k).ca):0;return`<button class="${k===now()?'now':''} ${k===ui.date?'sel':''}" data-a="day" data-d="${k}" aria-pressed="${k===ui.date}" aria-label="${full(k)}, ${mode==='care'?p+'% done':n+' planned'}"><span>${d3(k)}</span><b>${D(k).getDate()}</b>${mode==='care'?pb(p):`<i>${'<u></u>'.repeat(Math.min(4,n))}</i>`}</button>`}).join('')}</div>`;
const narrow=()=>matchMedia('(max-width:1000px)').matches;
const roundAdd=l=>`<button class="ic k" aria-label="${l}">+</button>`;
const tIn=(id,v)=>{const[h,m]=(v||'').split(':');return`<span class="time"><input class="in" id="${id}" inputmode="numeric" placeholder="10:30" autocomplete="off" aria-label="Time" value="${v?`${h%12||12}:${m}`:''}"><select class="in" id="${id}_ap" aria-label="AM or PM"><option>AM</option><option ${+h>=12?'selected':''}>PM</option></select></span>`};
/* returns "HH:MM", "" when empty, or null when it is not a time */
function tRead(id){const s=$('#'+id).value.trim();if(!s)return'';const m=s.match(/^(\d{1,2})(?:[:. ]?(\d{2}))?$/);let h=m&&+m[1],n=m&&+(m[2]||0);if(!m||h>23||n>59){$('#'+id).classList.add('bad');$('#'+id).focus();return null}
  if(h<=12&&h>0)h=h%12+($(`#${id}_ap`).value==='PM'?12:0);return`${p2(h)}:${p2(n)}`}
const sdots=(id,ks)=>`<span class="sd">${ks.map(k=>`<i class="${isDone(k,id)?'on':''} ${k===now()?'now':''}"></i>`).join('')}</span>`;


/* ---------- Screens ---------- */
const V={};
/* the name comes from the Gym Pass */
const who=()=>(String(appState.membership?.memberName||'').trim()||S.name||'').split(/\s+/)[0].slice(0,24);
const greet=()=>{const h=new Date().getHours();return h<5||h>=21?'Good night':h<12?'Good morning':h<17?'Good afternoon':'Good evening'};
const pc=p=>PRI.find(x=>x[0]===p)?.[1]||'stone';
const tmeta=x=>`${x.pri&&x.pri!=='None'?dot(pc(x.pri)):''}${tm(x.time)}`;
V.Tasks=()=>{
  const k=ui.date,T=now(),late=S.tasks.filter(x=>!x.done&&x.date<T).sort((a,b)=>a.date.localeCompare(b.date)),nx=S.tasks.filter(x=>x.date>T&&x.date<=add(T,7)&&x.date!==k).sort((a,b)=>a.date.localeCompare(b.date)||byTime(a,b)),L=on('tasks',k),n=L.filter(x=>x.done).length;
  return`<div class="bar">${nav('week',range(k),'h1')}${jump()}</div>${wstrip()}
  <div class="g ${late.length||nx.length?'g2':''}"><section class="card"><div class="hd"><h2>${k===T?'Today':full(k)}</h2><span class="sp"></span><span class="soft">${n} of ${L.length} done</span></div>
   <form data-f="task" class="comp"><div class="frow"><input class="in" id="tk" placeholder="Add a task" aria-label="Task" autocomplete="off" enterkeyhint="done">${roundAdd('Add task')}</div><div class="scrollx">${tIn('tkt')}${pick('pri',PRI)}</div></form>
   ${L.length?pb(pct(n,L.length)):''}${ul(L.map(x=>row('tasks',x,k,{meta:tmeta(x)})),'Nothing here yet. Type a task above and tap +.')}</section>
   ${late.length||nx.length?`<div class="stackv">${late.length?`<section class="card"><div class="hd"><h2>Overdue</h2><span class="count">${late.length}</span><span class="sp"></span><button class="out" data-a="allToday">Move all to today</button></div>${ul(late.map(x=>`<li class="row">${ck('tasks',x)}<span class="t">${esc(x.text)}<br><span class="soft sm">${rel(x.date)}</span></span><button class="out" data-a="toToday" data-id="${x.id}">Today</button>${dots('tasks',x.id)}</li>`),'')}</section>`:''}
   ${nx.length?`<section class="card"><div class="hd"><h2>Next 7 days</h2></div>${ul(nx.map(x=>row('tasks',x,x.date,{meta:`${rel(x.date)}${x.time?' · '+tm(x.time):''}`})),'')}</section>`:''}</div>`:''}</div>`;
};
V.Groceries=()=>{
  const L=S.lists.find(l=>l.id===ui.list)||S.lists[0],k=ui.date,g=l=>l.items.filter(x=>x.done).length;
  const n=L?g(L):0;
  return`<div class="scrollx chiprow">${S.lists.map(l=>`<button class="lchip" data-a="set" data-n="list" data-v="${l.id}" aria-pressed="${l===L}">${esc(l.name)}<small>${g(l)}/${l.items.length}</small></button>`).join('')}<button class="lchip new" data-a="newList">+ New list</button></div>
  ${L?`<section class="card"><div class="hd"><h2>${esc(L.name)}</h2><span class="sp"></span><span class="soft">got ${n} of ${L.items.length}</span>${dots('lists',L.id)}</div><form data-f="item" class="frow"><input class="in" id="gi" placeholder="Add an item" aria-label="Add an item" autocomplete="off" enterkeyhint="done"><input class="in" id="gq" placeholder="Qty" aria-label="Quantity" style="width:78px;flex:none" autocomplete="off" enterkeyhint="done">${roundAdd('Add item')}</form>
   ${(st=>st.length?`<div class="scrollx pills">${st.map(s=>`<button class="out" data-a="staple" data-v="${s}">+ ${s}</button>`).join('')}</div>`:'')(STAPLES.filter(s=>!L.items.some(i=>i.text.toLowerCase()===s.toLowerCase())))}${L.items.length?pb(pct(n,L.items.length)):''}${ul([...L.items].sort((a,b)=>a.done-b.done).map(x=>row('items:'+L.id,x,'',{meta:esc(x.qty)})),'Nothing on this list yet.')}</section>`:'<p class="empty">No list yet. Tap “New list” to start one.</p>'}
  ${!SHOW_MEALS?'':`<section class="card"><div class="hd"><h2>Meals this week</h2><span class="soft sm">Vegetarian, high protein</span><span class="sp"></span><div class="bar">${nav('week',range(k))}${jump('This week')}<button class="out" data-a="copyWeek">Copy last week</button></div></div>
  <div class="meals">${week(k).map(d=>{const M=S.meals.filter(x=>x.date===d),card=x=>`<button class="meal" data-a="menu" data-k="meals" data-id="${x.id}"><small>${esc(x.slot)}</small>${esc(x.text)}</button>`;return`<div class="mc"><div class="dh ${d===now()?'now':''}"><b>${D(d).getDate()}</b><span class="soft">${d3(d)}</span></div>${SLOTS.map(s=>M.filter(x=>x.slot===s).map(card).join('')||`<button class="meal no" data-a="add" data-k="meals" data-d="${d}" data-v="${s}"><small>${s}</small>Tap to plan</button>`).join('')}${M.filter(x=>!SLOTS.includes(x.slot)).map(card).join('')}<button class="link" data-a="add" data-k="meals" data-d="${d}" data-v="Extra">+ Meal</button></div>`}).join('')}</div></section>`}`;
};
V['Self-care']=()=>{
  const k=ui.date,pr=ui.care==='Products',top=`<div class="bar">${seg('care',['Routine','Products'])}<span class="sp"></span>${pr?plus('products','','Add a product','k'):plus('routines','','Add a routine','k')}</div>`;
  if(pr)return top+(S.products.length?`<section class="card"><ul>${S.products.map(p=>`<li class="row"><span class="t">${esc(p.name)}<br><span class="soft sm">${esc(p.routine)}</span></span><button class="out" data-a="status" data-id="${p.id}" aria-label="Change status, now ${p.status}">${dot({'In stock':'sage','Running low':'terracotta','To buy':'red'}[p.status])} ${p.status}</button>${dots('products',p.id)}</li>`).join('')}</ul></section>`:'<p class="empty">No products yet. Add what you own with +.</p>');
  return top+`<div class="bar">${nav('week',range(k),'h1')}${jump()}</div>${wstrip('care')}<div class="bar daycap"><span>${full(k)}</span><span class="soft">${esc(S.labels[wd(k)])}</span><button class="link" data-a="rename">${S.labels[wd(k)]?'Rename day':'Name this day'}</button></div>
  <div class="g g3">${S.routines.map(r=>{const n=r.steps.filter(x=>isDone(k,x.id)).length;return`<section class="card"><div class="hd" style="flex-wrap:nowrap">${dot(r.color)}<h2>${esc(r.name)}</h2><span class="sp"></span><span class="soft">${n}/${r.steps.length}</span>${dots('routines',r.id)}</div>${pb(pct(n,r.steps.length),r.color)}${ul(r.steps.map(x=>row('steps:'+r.id,x,k,{meta:x.buy?'<span class="tag">To buy</span>':''})),'No steps yet.')}<button class="link" data-a="add" data-k="steps:${r.id}">+ Add step</button></section>`}).join('')}</div>`;
};
/* notes from version 5 become checklists: one line, one item */
function linesOf(h){const d=new DOMParser().parseFromString(String(h).replace(/<\/?(p|div|li|h\d)\b[^>]*>|<br\s*\/?>/gi,'\n'),'text/html');return d.body.textContent.split('\n').map(x=>x.trim()).filter(Boolean).flatMap(x=>x.match(/.{1,200}(?:\s|$)|.{1,200}/g)).map(x=>x.trim()).filter(Boolean).slice(0,200)}
V.Checklist=()=>`<form data-f="check" class="frow newck"><input class="in" id="cn" placeholder="New checklist, like Trip packing" aria-label="New checklist" autocomplete="off" enterkeyhint="done">${roundAdd('Create checklist')}</form>
  ${S.checks.length?`<div class="g g3">${S.checks.map(c=>{const n=c.items.filter(x=>x.done).length,k='citems:'+c.id,T=c.items.filter(x=>!x.done),O=c.items.filter(x=>x.done),op=ui.open[c.id];return`<section class="card ckl"><div class="hd" style="flex-wrap:nowrap"><h2>${esc(c.name)}</h2><span class="sp"></span><span class="soft">${n}/${c.items.length}</span>${dots('checks',c.id)}</div>${pb(pct(n,c.items.length))}
   ${T.length?`<ul>${T.map(x=>row(k,x)).join('')}</ul>`:c.items.length?'<p class="empty">All done.</p>':'<p class="empty">Add the first item below.</p>'}
   ${O.length?`<button class="link" data-a="ckopen" data-id="${c.id}" aria-expanded="${!!op}">${op?'Hide':'Show'} ${O.length} done</button>${op?`<ul>${O.map(x=>row(k,x)).join('')}</ul>`:''}`:''}
   <form data-f="citem" data-id="${c.id}" class="frow addline"><input class="in" id="ci_${c.id}" placeholder="Add an item" aria-label="Add an item to ${esc(c.name)}" autocomplete="off" enterkeyhint="done">${roundAdd('Add item')}</form></section>`}).join('')}</div>`:'<p class="empty">No checklists yet. Name one above to start.</p>'}`;
V.Rules=()=>{
  const T=now(),n=S.rules.filter(r=>isDone(T,r.id)).length;
  return`<section class="card"><div class="hd"><h2>My rules</h2><span class="sp"></span><span class="soft">${n} of ${S.rules.length} kept today</span></div>${S.rules.length?pb(pct(n,S.rules.length)):''}<ul class="rl">${S.rules.map(r=>{const o=isDone(T,r.id),m=streak(r.id);return`<li class="row rrow">${ck('rules',r,T,o)}<span class="t">${esc(r.text)}<span class="rsub"><span class="cat">${dot(RULECATS[r.cat]||'stone')}${esc(r.cat)}</span>${sdots(r.id,week(T))}<span class="soft sm">${m} day${m===1?'':'s'}</span></span></span>${dots('rules',r.id)}</li>`}).join('')||'<li class="empty">Add your first rule below.</li>'}</ul>
  <form data-f="rule" class="comp"><div class="frow"><input class="in" id="ru" placeholder="Add a rule" aria-label="Rule" autocomplete="off" enterkeyhint="done">${roundAdd('Add rule')}</div><div class="scrollx">${pick('rcat',Object.entries(RULECATS))}</div></form></section>`;
};
const accOpts=v=>[['','No account'],...S.accounts.map(a=>[a.id,a.name])].map(([i,n])=>`<option value="${i}" ${i===(v||'')?'selected':''}>${esc(n)}</option>`).join('');
V.Money=()=>{
  const wkv=ui.money==='Week',a=wkv?week(ui.date)[0]:ui.month,b=wkv?week(ui.date)[6]:add(addM(ui.month,1),-1),X=spent(a,b),tot=sum(X,x=>x.amount),m=(wkv?ui.date:ui.month).slice(0,7),pd=S.paid[m]||{};
  const by=Object.entries(CATS).map(([n,c])=>[n,sum(X.filter(x=>x.cat===n),x=>x.amount),c]).filter(x=>x[1]).sort((p,q)=>q[1]-p[1]);
  const E=S.expenses.filter(e=>e.date>=a&&e.date<=b).sort((p,q)=>q.date.localeCompare(p.date)),B=[...S.bills].sort((p,q)=>p.day-q.day),paid=sum(Object.entries(pd).filter(([id])=>S.bills.some(x=>x.id===id)),x=>x[1].a),left=sum(B.filter(x=>!pd[x.id]),x=>x.amount);
  const cur=wkv?a===week(now())[0]:ui.month===addM(now(),0);
  const M=S.moves.filter(x=>x.date>=a&&x.date<=b).sort((p,q)=>q.date.localeCompare(p.date)),an=id=>acc(id)?.name,IO=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 ${d?'15V3m-4 4 4-4 4 4':'3v12m-4-4 4 4 4-4'}M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>`;
  return`<div class="bar">${seg('money',['Month','Week'])}<span class="sp"></span><button class="out io" data-a="csvIn">${IO(0)}Import</button><button class="out io" data-a="csvOut">${IO(1)}Export</button></div>
  <div class="bar">${wkv?nav('week',range(ui.date),'h1'):nav('month',mt(ui.month),'h1')}${jump(wkv?'This week':'This month')}</div>
  <section class="card mtop"><div><h2 class="soft">Spent ${cur?(wkv?'this week':'this month'):wkv?range(ui.date):'in '+mt(ui.month)}</h2><div class="big x">${inr(tot)}</div><p class="soft sm">Includes bills you have ticked as paid.</p></div>
  <div>${stk(by)}<div class="lg" style="margin-top:12px">${by.map(([n,v,c])=>`<span>${dot(c)}${esc(n)} ${pct(v,tot)}%</span>`).join('')||'Nothing spent yet.'}</div></div></section>
  <section class="card"><div class="hd"><h2>Accounts</h2><span class="sp"></span>${S.accounts.length?`<span class="soft">Total ${inr(sum(S.accounts,x=>bal(x.id)))}</span>`:''}</div>
   <div class="scrollx accs">${S.accounts.map(x=>{const v=bal(x.id);return`<button class="acc" style="${col(ACC_TYPES[x.type]||'stone')}" data-a="menu" data-k="accounts" data-id="${x.id}"><span>${esc(x.name)}</span><small>${esc(x.type)}</small><b class="${v<0?'neg':''}">${inr(v)}</b></button>`}).join('')}<button class="acc new" data-a="add" data-k="accounts">+ Add account</button></div>
   ${S.accounts.length?`<div class="bar" style="margin-top:12px"><button class="out" data-a="moveMoney">Move or add money</button></div>`:'<p class="soft sm" style="margin-top:10px">Add cash, a bank, a wallet or a card to see what is left in each.</p>'}
   ${M.length?`<ul style="margin-top:8px">${M.slice(0,ui.allx?99:3).map(x=>`<li class="row"><span class="t">${esc(x.note||(x.from&&x.to?'Transfer':x.to?'Money added':'Money taken out'))}<br><span class="soft sm">${esc([an(x.from),an(x.to)].filter(Boolean).join(' → '))} · ${rel(x.date)}</span></span><span>${inr(x.amount)}</span>${dots('moves',x.id)}</li>`).join('')}</ul>`:''}</section>
  <div class="g g3"><section class="card"><div class="hd"><h2>Spending</h2></div><form data-f="expense" class="comp"><div class="frow"><input class="in amt" id="xa" inputmode="decimal" placeholder="₹ Amount" aria-label="Amount" autocomplete="off"><input class="in" id="xd" type="date" aria-label="Date" value="${now()}"></div><div class="frow"><input class="in" id="xn" placeholder="What for (optional)" aria-label="What for" autocomplete="off">${S.accounts.length?`<select class="in" id="xacc" aria-label="Account">${accOpts(S.lastAcc)}</select>`:''}</div><div class="scrollx">${pick('ecat',Object.entries(CATS))}</div><button class="btn wide">Add expense</button></form>
   ${ul((ui.allx?E:E.slice(0,7)).map(x=>`<li class="row">${dot(CATS[x.cat]||'stone')}<span class="t">${esc(x.note||x.cat)}<br><span class="soft sm">${rel(x.date)}${an(x.acc)?' · '+esc(an(x.acc)):''}</span></span><span>${inr(x.amount)}</span>${dots('expenses',x.id)}</li>`),'No expenses here yet.')}${E.length>7?`<button class="link" data-a="allx">${ui.allx?'Show fewer':`Show all ${E.length}`}</button>`:''}</section>
  <section class="card"><div class="hd"><h2>Monthly bills</h2><span class="sp"></span>${plus('bills','','Add a bill')}</div><div class="pair"><div><span class="soft sm">Paid</span><span class="big">${inr(paid)}</span></div><div><span class="soft sm">Left</span><span class="big">${inr(left)}</span></div></div>${ul(B.map(x=>`<li class="row ${pd[x.id]?'done':''}">${ck('bills',x,m,pd[x.id])}<span class="t">${esc(x.name)}<br><span class="soft sm">${dot(CATS[x.cat]||'stone')} Due ${md(due(x,m))}${an(x.acc)?' · '+esc(an(x.acc)):''}</span></span><span>${inr(x.amount)}</span>${dots('bills',x.id,m)}</li>`),'No bills yet.')}</section>
  <section class="card"><div class="hd"><h2>Where it went</h2></div>${by.map(([n,v,c])=>`<div class="wb"><div><span>${esc(n)}</span><span>${inr(v)}</span></div>${pb(by[0][1]?v/by[0][1]*100:0,c)}</div>`).join('')||'<p class="empty">Add an expense to see this.</p>'}</section></div>`;
};


/* ---------- Muscle map ---------- */
const MNAME={chest:'Chest',shoulders:'Shoulders',triceps:'Triceps',biceps:'Biceps',forearms:'Forearms',traps:'Traps',back:'Back',lower:'Lower back',abs:'Abs',obliques:'Obliques',quads:'Quads',adductors:'Inner thighs',hamstrings:'Hamstrings',glutes:'Glutes',calves:'Calves'};
/* text from an exercise's "muscle" label (and name) -> [main muscles, helpers] */
function musclesOf(muscle,name){
  const m=String(muscle).toLowerCase(),n=String(name||'').toLowerCase(),a=new Set,h=new Set,t=(r,...g)=>{if(r.test(m))g.forEach(x=>a.add(x))};
  t(/chest|pec/,'chest');t(/delt|shoulder/,'shoulders');t(/tricep/,'triceps');t(/bicep|brachi/,'biceps');t(/forearm|grip/,'forearms');t(/trap/,'traps');t(/back|lat(s|\b)/,'back');t(/lower back|erector/,'lower');
  t(/posterior/,'hamstrings','glutes','lower');t(/quad/,'quads');t(/glute/,'glutes');t(/hamstring/,'hamstrings');t(/calf|calves/,'calves');t(/core|abs/,'abs');t(/oblique/,'obliques');t(/adductor/,'adductors');t(/conditioning|cardio|full body/,'quads','calves');t(/^legs?$/,'quads','hamstrings','glutes');
  if(a.has('chest')&&!/fly|cross/.test(n))h.add('shoulders').add('triceps');if(a.has('shoulders')&&/press/.test(n))h.add('triceps').add('traps');if(a.has('back'))h.add('biceps').add('forearms');
  if(/squat|leg press|lunge/.test(n))h.add('glutes').add('adductors');if(/deadlift/.test(n))h.add('glutes').add('lower').add('traps');if(a.has('biceps'))h.add('forearms');if(a.has('abs'))h.add('obliques');
  a.forEach(x=>h.delete(x));return[[...a],[...h]];
}
/* sum sets per muscle from a list of {name,muscle,n}; helpers glow at half strength and are not counted */
function tally(list){const main={},help={};list.forEach(x=>{if(!x.n)return;const[a,h]=musclesOf(x.muscle,x.name);a.forEach(g=>main[g]=(main[g]||0)+x.n);h.forEach(g=>help[g]=(help[g]||0)+x.n)});return{main,help}}
/* Flat muscle figure: grey = resting, soft = helping, bright = worked. tap=true lets each muscle be chosen. */
function body(view,t,top,tap){
  const f=FIG[view],all=Object.values(f.parts).flat().map(d=>`<path d="${d}"/>`).join(''),parts=Object.entries(f.parts).sort((a,b)=>!!on(a[0])-!!on(b[0]));
  function on(g){return t.main[g]?2:t.help[g]?1:0}
  return`<svg class="figure" viewBox="${f.box}" aria-hidden="true"><g class="skin">${all}</g>${parts.map(([g,ds])=>`<g class="m${on(g)}${g?'':' rest'}${tap&&g&&ui.mus===g?' pick':''}" ${tap&&g?`data-a="mus" data-id="${g}"`:''} ${t.main[g]?`style="--lv:${(.55+.45*Math.min(1,t.main[g]/top)).toFixed(2)}"`:''}>${ds.map(d=>`<path d="${d}"/>`).join('')}</g>`).join('')}</svg>`;
}
const LEGEND='<div class="lg figlg"><span><i class="dot" style="background:var(--ok)"></i>Worked</span><span><i class="dot" style="background:var(--help)"></i>Helping</span></div>';
/* which exercises in the weekly split train a muscle */
function trainedBy(g){const o=new Map;appState.days.forEach(d=>d.exercises.forEach(e=>{const[a,h]=musclesOf(e.muscle,e.name);if(a.includes(g)||h.includes(g)){const k=o.get(e.name)||{main:a.includes(g),days:[]};if(!k.days.includes(d.shortLabel))k.days.push(d.shortLabel);o.set(e.name,k)}}));return[...o].sort((a,b)=>b[1].main-a[1].main)}
function musInfo(t){const g=ui.mus;if(!g)return'<p class="cap soft">Tap a muscle to see what trains it.</p>';const L=trainedBy(g);
  return`<div class="musbox"><div class="bar"><h3>${MNAME[g]}</h3><span class="sp"></span><span class="soft sm">${t.main[g]?`${t.main[g]} set${t.main[g]===1?'':'s'}`:t.help[g]?'Helping only':'Not worked'}</span></div>${L.length?L.slice(0,5).map(([n,x])=>`<p class="sm">${esc(n)} <span class="soft">${x.days.map(d=>d[0]+d.slice(1).toLowerCase()).join(', ')}${x.main?'':' · helps'}</span></p>`).join(''):'<p class="sm soft">Nothing in your weekly split trains this yet.</p>'}</div>`}
/* small figure inside the Form Guide sheet */
function guideFigure(ex){const el=document.getElementById('instrMuscles');if(!el)return;const t=tally([{name:ex.name,muscle:ex.muscle,n:1}]),nm=o=>Object.keys(o).map(g=>MNAME[g]).join(', ');
  el.innerHTML=Object.keys(t.main).length?`<div class="pairfig small">${body('front',t,1)}${body('back',t,1)}</div><p class="cap"><b>${nm(t.main)}</b>${Object.keys(t.help).length?`<br><span class="soft">Also helps: ${nm(t.help).toLowerCase()}</span>`:''}</p>`:''}
const splitDay=k=>appState.days.find(d=>d.id==='day-'+DN[D(k).getDay()].slice(0,3).toLowerCase());
const isRest=d=>!d||!d.exercises.length;
const setsOf=d=>d.exercises.map(e=>({name:e.name,muscle:e.muscle,n:e.sets.filter(s=>s.done).length,all:e.sets.length}));
function logs(from,to){                                 // sets done between two dates, from check-in records; today comes from the live list
  const T=now(),out=[];for(let k=from;k<=to;k=add(k,1)){if(k===T){const d=splitDay(T);if(d)out.push(...setsOf(d))}else (appState.attendance[k]?.exerciseLog||[]).forEach(x=>out.push({name:x.name,muscle:x.muscle,n:+x.setsDone||0}))}return out}
function weekLift(k){const w=week(k);let v=0;for(const h of Object.values(appState.exerciseHistory||{}))for(const e of h)if(e.dateStr>=w[0]&&e.dateStr<=w[6])v+=+e.volume||0;return v}
const title2=d=>{const[a,...b]=String(d.title).split(/\s+[—–-]\s+/);return[a,b.join(', ')]};

function bodyPanel(){                                    // lives in the Workout screen's left column
  const el=document.getElementById('bodyPanel');if(!el)return;
  const T=now(),n={Today:0,'7 days':6,'30 days':29}[ui.span],t=tally(logs(add(T,-n),T)),top=Math.max(3,...Object.values(t.main)),e=Object.entries(t.main).sort((a,b)=>b[1]-a[1]);
  const W=week(T),plan=W.filter(k=>!isRest(splitDay(k))),dn=W.filter(k=>appState.attendance[k]?.status==='attended'&&+appState.attendance[k].setsCompleted>0).length;
  const pb=Object.entries(appState.exerciseHistory||{}).map(([n,h])=>[n,h.reduce((b,x)=>+x.topWeight>=+b.topWeight?x:b,h[0])]).filter(x=>x[1]).sort((a,b)=>b[1].dateStr.localeCompare(a[1].dateStr)).slice(0,6);
  const hs=Object.entries(appState.attendance||{}).filter(x=>x[1].status==='attended').sort((a,b)=>b[0].localeCompare(a[0])).slice(0,6);
  el.innerHTML=`<section class="card bodycard"><div class="hd"><h2>Muscles worked</h2><span class="sp"></span>${seg('span',['Today','7 days','30 days'])}</div><div class="pairfig" role="img" aria-label="Muscle map. ${e.map(x=>MNAME[x[0]]+' '+x[1]+' sets').join(', ')||'No sets yet'}">${body('front',t,top,true)}${body('back',t,top,true)}</div>${LEGEND}
   ${e.length?`<div class="pills muspills">${e.map(([g,c])=>`<button class="out" data-a="mus" data-id="${g}" aria-pressed="${ui.mus===g}">${MNAME[g]} <span class="soft">${c}</span></button>`).join('')}</div>`:`<p class="cap">${ui.span==='Today'?'Muscles light up as you tick sets':'No sets logged in this period'}</p>`}${musInfo(t)}</section>
   <section class="card"><p class="soft sm" style="margin-bottom:12px">This week: ${dn} of ${plan.length} workouts, ${weekLift(T).toLocaleString('en-IN')} kg lifted</p>${seg('hist',['Personal bests','History'])}<ul style="margin-top:8px">${ui.hist==='History'?hs.map(([k,a])=>`<li class="row"><span class="t">${esc(title2({title:a.splitTitle||'Workout'})[0])}</span><span class="meta">${a.setsCompleted||0} sets · ${rel(k)}</span></li>`).join('')||'<li class="empty">Check in to start your history.</li>':pb.map(([n,x])=>`<li class="row"><span class="t" style="text-transform:capitalize">${esc(n)}</span><span class="meta">${+x.topWeight?+x.topWeight+' kg × '+ +x.topReps:+x.topReps+(/plank|hold/.test(n)?' sec':' reps')} · ${md(x.dateStr)}</span></li>`).join('')||'<li class="empty">Tick a set to record your first best.</li>'}</ul></section>`;
}
/* "bench 60 x 5" -> next open set of the matching exercise */
const ALIAS={ohp:'overhead press',rdl:'romanian deadlift',dl:'deadlift',bench:'bench press',squats:'squat',curls:'curl',pulldown:'lat pulldown',pullups:'pull-ups'};
const SETRE=/^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:kgs?)?\s*[x×*]\s*(\d+)(?:\s*reps?)?$/i;
function findEx(day,q){
  q=q.toLowerCase().trim();const w=(ALIAS[q]||q).split(/[\s-]+/).filter(Boolean);let best=null,sc=0;
  day.exercises.forEach(e=>{const n=e.name.toLowerCase(),s=w.filter(x=>n.includes(x.replace(/s$/,''))).length/w.length-(e.sets.every(z=>z.done)?.1:0);if(s>sc){sc=s;best=e}});return sc>=.5?best:null}
function logSet(day,ex,kg,reps){                         // returns the message to show
  if(appState.activeDayId!==day.id)appState.activeDayId=day.id;
  let i=ex.sets.findIndex(s=>!s.done);if(i<0){ex.sets.push({weight:kg,reps,done:false,type:'working'});i=ex.sets.length-1}
  ex.sets[i].weight=kg;ex.sets[i].reps=reps;toggleSetDone(ex.id,i);
  return`${getExerciseOverloadMeta(ex).isPR?'New best: ':'Logged '}${ex.name} ${kg?kg+' kg × ':''}${reps}`;
}
const snap=()=>JSON.stringify(appState);
function back(u){return()=>{appState=migrateAppState(JSON.parse(u));S=appState.planner;saveState('Undone');renderAll()}}

/* ---------- One-line quick add ---------- */
const GUESS=[[/grocer|vegetable|milk|fruit|bigbasket|blinkit|zepto|dmart/i,'Groceries'],[/rent/i,'Rent'],[/petrol|fuel|diesel/i,'Fuel'],[/bill|recharge|airtel|jio|subscription|wifi|wi-fi|electric/i,'Bills & subscriptions'],[/emi|loan|card/i,'Loans & cards'],[/shirt|shoe|cloth|jeans/i,'Clothes'],[/swiggy|zomato|movie|lunch|dinner|snack|coffee|game|trip/i,'Fun']];
function parseLine(str){
  const T=now(),out=[],day=splitDay(T);
  str.split(/\s*(?:,|;|\n|\s+and then\s+|\s+then\s+)\s*/i).map(s=>s.trim()).filter(Boolean).slice(0,12).forEach((p,i)=>{
    let m;const money=(a,n)=>{const v=num(a);if(v>0)out.push({k:'expense',text:cap(n.trim())||'Expense',amount:v,cat:(GUESS.find(g=>g[0].test(n))||[0,'Other'])[1]});return v>0};
    if((m=p.match(/^(?:drink|drank|had|log)?\s*(\d{1,2})\s*glass(?:es)?(?:\s+of)?(?:\s+water)?$/i)))return out.push({k:'water',n:+m[1],text:`${m[1]} glass${m[1]==1?'':'es'} of water`});
    if((m=p.match(/^(?:spent|paid)?\s*(?:₹|rs\.?|inr)\s*([\d,.]+)\s*(?:for|on)?\s*(.*)$/i)||p.match(/^(?:spent|paid)\s+([\d,.]+)\s*(?:rs|rupees|inr)?\s*(?:for|on)?\s*(.*)$/i))&&money(m[1],m[2]))return;
    if((m=p.match(/^(.+?)\s*(?:₹|\brs\.?\s*)([\d,.]+)$/i))&&money(m[2],m[1]))return;
    if((m=p.match(SETRE))&&day){const e=findEx(day,m[1]);if(e)return out.push({k:'set',ex:e.id,kg:+m[2],reps:+m[3],text:`${e.name} ${+m[2]} kg × ${m[3]}`})}
    if((m=p.match(/^buy\s+(.+)$/i))&&!/\b(at|on|today|tomorrow)\b/i.test(m[1]))return out.push({k:'item',text:cap(m[1])});
    let s=' '+p+' ',date=T,time='',sure=true,rem=false;
    s=s.replace(/^\s*remind me to\s/i,()=>{rem=true;return' '});
    s=s.replace(/\s(?:on\s+|next\s+)?(today|tonight|tomorrow|tmrw|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)(?=\s)/i,(z,w)=>{w=w.toLowerCase();if(w==='tonight')time='20:00';else if(w==='tomorrow'||w==='tmrw')date=add(T,1);else if(w!=='today'){const n=['sun','mon','tue','wed','thu','fri','sat'].indexOf(w.slice(0,3));date=add(T,((n-D(T).getDay()+6)%7)+1)}return''});
    s=s.replace(/\s(?:at|@)\s*noon(?=\s)/i,()=>{time='12:00';return''});
    s=s.replace(/\s(?:(?:at|@)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?|(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)|(\d{1,2}):(\d{2}))(?=\s)/i,(z,a,b,c,d,e,f,g,h)=>{let H=+(a??d??g),N=+(b??e??h??0);const ap=(c||f||'').toLowerCase();if(H>23||N>59)return z;
      if(ap)H=H%12+(ap==='pm'?12:0);else if(H<=12&&H>0){sure=false;const c0=new Date(),nowM=c0.getHours()*60+c0.getMinutes();H=H%12;if(H<6||date===T&&H*60+N<=nowM)H+=12}if(ui.flip[i])H=(H+12)%24;time=`${p2(H)}:${p2(N)}`;return''});
    const text=cap(s.trim().replace(/\s+/g,' '));if(!text)return;
    out.push(rem&&!time&&date===T?{k:'reminder',text}:{k:'task',text,date,time,sure,i});
  });return out;
}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const KIND={expense:x=>`${inr(x.amount)} · ${esc(x.cat)}`,item:()=>'Groceries',water:()=>'Water',set:()=>'Workout set',reminder:()=>'Reminder',task:x=>rel(x.date)};
const preview=()=>{const L=parseLine(F.qa||'');return L.map(x=>`<div class="pv"><span>${esc(x.text)}</span><span class="tagx">${KIND[x.k](x)}</span>${x.k==='task'&&x.time?`<button type="button" class="tagx" data-a="flip" data-v="${x.i}" title="Switch am and pm">${tm(x.time)}${x.sure?'':', tap to change'}</button>`:''}</div>`).join('')};
function quickAdd(){
  const L=parseLine(F.qa||'');if(!L.length)return bad('qa');const u=snap();let msg='',wt=0;
  L.forEach(x=>{
    if(x.k==='task')S.tasks.push({id:uid(),text:x.text,date:x.date,time:x.time,pri:'None',done:false});
    else if(x.k==='reminder')S.reminders.push({id:uid(),text:x.text});
    else if(x.k==='expense')S.expenses.push({id:uid(),amount:x.amount,note:x.text,date:now(),cat:x.cat,acc:S.lastAcc});
    else if(x.k==='item'){if(!S.lists.length)S.lists.push({id:uid(),name:rel0(now()),date:now(),items:[]});S.lists[0].items.push({id:uid(),text:x.text,qty:'',done:false})}
    else if(x.k==='water')wt+=x.n;
    else if(x.k==='set'){const d=splitDay(now()),e=d.exercises.find(z=>z.id===x.ex);if(e)msg=logSet(d,e,x.kg,x.reps)}
  });
  if(wt)appState.waterLogs[now()]=Math.min(20,(+appState.waterLogs[now()]||0)+wt);
  F={};ui.flip={};done();toast(L.length===1&&msg?msg:`Added ${L.length} thing${L.length===1?'':'s'}`,back(u));$('#qa')?.focus();
}

/* ---------- Today ---------- */
/* everything with a place in the day: routine, tasks, calendar events, bills due and the workout */
function dayItems(k,routine){
  const L=S.tasks.filter(x=>x.date===k).map(x=>({time:x.time,text:x.text,done:x.done,box:ck('tasks',x,k,x.done),menu:dots('tasks',x.id,k)}));
  if(routine)S.schedule.forEach(x=>L.push({time:x.time,text:x.text,done:isDone(k,x.id),box:ck('schedule',x,k,isDone(k,x.id)),menu:dots('schedule',x.id,k)}));
  calEventsFor(k).forEach(e=>L.push({time:e.time,text:e.title,ev:1,box:'<i class="evd"></i>',menu:`<button class="dots" data-a="event" data-id="${e.id}" data-d="${k}" aria-label="Edit event">···</button>`}));
  S.bills.filter(b=>due(b,k.slice(0,7))===k).forEach(b=>{const m=k.slice(0,7),p=S.paid[m]?.[b.id];L.push({time:'',text:`${b.name} due, ${inr(b.amount)}`,done:!!p,box:ck('bills',b,m,p),menu:''})});
  if(!routine){const d=splitDay(k),a=appState.attendance[k];if(!isRest(d)&&(k>=week(now())[0]&&k<=week(now())[6])){const n=d.exercises.reduce((t,e)=>t+e.sets.length,0),c=d.exercises.reduce((t,e)=>t+e.sets.filter(s=>s.done).length,0);L.push({time:'',wo:1,text:title2(d)[0],sub:`${c} of ${n} sets`,done:n&&c===n,day:d.id,box:'',menu:''})}else if(a?.status==='attended')L.push({time:'',wo:1,text:title2({title:a.splitTitle||'Workout'})[0],sub:`${a.setsCompleted||0} sets`,done:true,box:'',menu:''})}
  return L.sort(byTime);
}
const li=x=>`<li class="row ${x.done?'done':''}">${x.box}<span class="t">${esc(x.text)}</span>${x.time?`<span class="meta">${tm(x.time)}</span>`:''}${x.menu}</li>`;
function todayCard(){
  const T=now(),d=new Date(),c=`${p2(d.getHours())}:${p2(d.getMinutes())}`,L=dayItems(T,true),can=L.filter(x=>!x.ev),at=L.findIndex(x=>!x.time||x.time>c),cut=at<0?L.length:at;
  let a=0,b=L.length;if(!ui.all&&L.length>5){a=Math.max(0,Math.min(cut-2,L.length-5));b=a+5}
  const line=`<li class="nowline"><span>Now</span><i></i><span>${tm(c)}</span></li>`;
  return`<section class="card a1"><div class="hd"><h2>Today</h2><span class="sp"></span><span class="soft sm">${can.filter(x=>x.done).length} of ${can.length} done</span></div><ul class="tight">${L.slice(a,b).map((x,i)=>(a+i===cut?line:'')+li(x)).join('')}${cut>=b&&b===L.length?line:''}</ul>${L.length>5?`<button class="link" data-a="allx">${ui.all?'Show less':`${L.length-5} more`}</button>`:''}</section>`;
}
function woCard(){
  const T=now(),d=splitDay(T),a=appState.attendance[T];
  if(isRest(d))return`<section class="card a2 wo"><div class="fig1">${body('front',{main:{},help:{}},1)}</div><div class="wt"><span class="soft">Workout</span><h3>Rest day</h3><p class="soft sm">Muscles grow while you rest.</p><button class="btn go" data-a="train">See the week</button></div></section>`;
  const L=setsOf(d),n=sum(L,x=>x.all),c=sum(L,x=>x.n),t=tally(L.map(x=>({...x,n:x.all}))),top=Math.max(...Object.values(t.main),3),[h,s]=title2(d);
  const back=sum(BODY.back,g=>t.main[g]||0)>sum(BODY.front,g=>t.main[g]||0)*1.15;
  return`<section class="card a2 wo"><div class="fig1">${body(back?'back':'front',t,top)}</div><div class="wt"><span class="soft">Workout</span><h3>${esc(h)}</h3><p class="soft sm">${esc(s)}</p><p class="sm">${c?`${c} of ${n} sets`:`${n} sets`}</p><button class="btn go" data-a="train">${c===0?'Start':c<n?'Continue':'Review'}</button>${a?.status==='attended'?`<span class="soft sm">${a.checkOutTime?'Checked out '+esc(a.checkOutTime):a.checkInTime?'Checked in '+esc(a.checkInTime):''}</span>`:'<button class="link" data-a="checkin">Check in</button>'}</div></section>`;
}
/* one water card for Home and Nutrition: same number, same buttons */
function waterCard(wide){
  const g=+appState.waterLogs[now()]||0,p=Math.min(100,g/WATER_GOAL*100);
  return`<section class="card a3 wc ${wide?'wcw':''}"><button class="glass" data-a="water" data-v="1" aria-label="Add a glass of water"><span class="fill" style="height:${Math.max(p?6:0,p*.9)}%"><i></i></span></button><div><span class="soft">Water</span><div class="big mid">${+(g*.25).toFixed(2)}<small> L</small></div><p class="soft sm">of ${WATER_GOAL*.25} L${wide?` · ${g} of ${WATER_GOAL} glasses`:''}</p><div class="mini"><button class="ic" data-a="water" data-v="-1" aria-label="Remove a glass">−</button><button class="ic" data-a="water" data-v="1" aria-label="Add a glass">+</button></div></div></section>`;
}
let poured=-1;
function pour(){                                          // the water rises or falls to its new level instead of jumping
  const e=$('#dietViewContainer:not(.hidden) .glass .fill')||$('#todayViewContainer .glass .fill');if(!e)return;
  const to=parseFloat(e.style.height)||0,from=poured;poured=to;
  if(from>=0&&from!==to&&e.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches)e.animate([{height:from+'%'},{height:to+'%'}],{duration:700,easing:'cubic-bezier(.2,.8,.2,1)'});
}
function dietWater(){const e=$('#dietWater');if(!e||!S)return;const a=document.activeElement,l=e.contains(a)?a.getAttribute('aria-label'):'';e.innerHTML=waterCard(true);if(l)e.querySelector(`[aria-label="${l}"]`)?.focus({preventScroll:true});if(appState.activeView==='diet')pour()}
const habitCard=()=>{const T=now(),l7=[6,5,4,3,2,1,0].map(i=>add(T,-i));return`<section class="card a4"><div class="hd"><h2>Habits</h2><span class="sp"></span><span class="soft sm">${S.habits.filter(x=>isDone(T,x.id)).length} of ${S.habits.length}</span>${plus('habits',T,'Add a habit')}</div>${ul(S.habits.map(x=>row('habits',x,T,{meta:`${sdots(x.id,l7)} ${streak(x.id)}d`})),'Add a habit to build.')}</section>`};
/* focus timer: keeps running across screens and reloads because only the end time is stored */
const fz=()=>S.timer||(S.timer={mins:50,end:0,left:0});
const fleft=()=>{const t=fz();return t.end?Math.max(0,Math.round((t.end-Date.now())/1000)):t.left||t.mins*60};
const mmss=s=>`${Math.floor(s/60)}:${p2(s%60)}`;
const RC=2*Math.PI*52;
const focusCard=()=>{const t=fz(),l=fleft();return`<section class="card a5 fc"><button class="fring" data-a="focus" aria-label="${t.end?'Pause':'Start'} focus timer"><svg viewBox="0 0 120 120"><circle class="r0" cx="60" cy="60" r="52"/><circle class="r1" id="fr1" cx="60" cy="60" r="52" transform="rotate(-90 60 60)" stroke-dasharray="${RC}" stroke-dashoffset="${RC*(1-l/(t.mins*60))}"/></svg><span><b id="ftx">${mmss(l)}</b><small>${t.end?'Pause':t.left?'Resume':'Focus'}</small></span></button><div class="opts">${[25,50,90].map(m=>`<button class="out" data-a="fmin" data-v="${m}" aria-pressed="${t.mins===m}">${m}</button>`).join('')}</div><p class="soft sm">${S.days[now()]?.focus||0} min today</p></section>`};
function tickFocus(){
  if(!S)return;const t=fz();if(!t.end)return;const l=fleft();
  if(l<=0){t.end=0;t.left=0;const d=dd(now());d.focus=(d.focus||0)+t.mins;save();try{playRestCompleteChime()}catch{}toast(`Focus done: ${t.mins} minutes`);if(appState.activeView==='today')render();return}
  const x=document.getElementById('ftx');if(x){x.textContent=mmss(l);document.getElementById('fr1').setAttribute('stroke-dashoffset',RC*(1-l/(t.mins*60)))}
}
const strip14=()=>`<div class="s14">${Array.from({length:14},(_,i)=>{const k=add(now(),i),n=dayItems(k).length,f=D(k).getDate()===1;return`<button class="${i?'':'now'}" data-a="toWeek" data-d="${k}" aria-label="${full(k)}, ${n} planned"><span>${i?d3(k)+(f?', '+md(k).slice(0,3):''):'Today'}</span><b>${D(k).getDate()}</b><i>${'<u></u>'.repeat(Math.min(5,n))}</i></button>`}).join('')}</div>`;
V.Today=()=>{
  const k=now(),s=stats(k),y=S.days[k]||{done:{}},T=k,G=(appState.vision?.goals||[]).filter(g=>!visionGoalStats(g).complete).slice(0,3),pts=computePointsProgress(),sl=appState.sleepLogs?.[T],next=[];
  for(let i=1;i<=7;i++){const d=add(T,i);dayItems(d).filter(x=>!x.wo).forEach(x=>next.push([d,x]))}
  return`<div class="first"><div class="greet"><h1>${greet()}${who()?', '+esc(who()):''}</h1>${who()?'':'<button class="link addname" data-a="name">Add your name</button>'}
   <form data-f="qa" class="qa"><input id="qa" placeholder="Type your day in one line" aria-label="Type your day in one line" autocomplete="off" enterkeyhint="done"><button class="btn">Add</button></form><div id="qpv" aria-live="polite">${preview()}</div><p class="eg">Try: gym at 7, call Sam tomorrow, ₹200 lunch, 2 glasses</p></div>
   <div class="deck">${todayCard()}${woCard()}${waterCard()}${habitCard()}${focusCard()}</div>${strip14()}</div>
  ${S.sample?`<div class="note"><span>This is sample data, so you can see the app full.</span><button data-a="fresh">Start fresh</button><button data-a="keep">Keep it</button></div>`:''}
  <div class="g g4"><button class="card tap" data-a="view" data-v="vision"><span class="soft sm">Day done</span><span class="big mid">${s.p}%</span>${pb(s.p)}</button><button class="card tap" data-a="view" data-v="calendar"><span class="soft sm">Gym streak</span><span class="big mid">${esc(document.getElementById('headerStreakPill')?.textContent||'0d')}</span><span class="soft sm">Open calendar</span></button><button class="card tap" data-a="view" data-v="sleep"><span class="soft sm">Last sleep</span><span class="big mid">${sl&&+sl.hours?Math.floor(sl.hours)+'h '+p2(Math.round(sl.hours%1*60))+'m':'Not logged'}</span><span class="soft sm">${sl&&+sl.hours?'of 8 hours':'Log it now'}</span></button><button class="card tap" data-a="rank"><span class="soft sm">Rank</span><span class="big mid">Level ${pts.current.level}</span><span class="soft sm">See points</span></button></div>
  <div class="g g3"><section class="card"><div class="hd"><h2>Trackers</h2><span class="sp"></span>${plus('trackers',k,'Add a tracker')}</div>${ul(S.trackers.map(x=>row('trackers',x,k)),'Add something to track.')}
    <div class="lab">Mood</div><div class="opts">${MOODS.map(m=>`<button class="out" data-a="feel" data-n="mood" data-v="${m}" aria-pressed="${y.mood===m}">${m}</button>`).join('')}</div>
    <div class="lab">Energy</div><div class="opts">${[1,2,3,4,5].map(m=>`<button class="out" data-a="feel" data-n="energy" data-v="${m}" aria-pressed="${+y.energy===m}">${m}</button>`).join('')}</div></section>
   <div class="stackv"><section class="card"><div class="hd"><h2>Reminders</h2><span class="sp"></span>${plus('reminders','','Add a reminder')}</div>${ul(S.reminders.map(x=>row('reminders',x)),'All clear.')}</section>
   <section class="card"><div class="hd"><h2>Goals</h2><span class="sp"></span><button class="link" data-a="view" data-v="vision">Open →</button></div>${G.map(g=>{const q=visionGoalStats(g);return`<div class="wb"><div><span>${esc(g.title)}</span><span class="soft">${q.pct}%</span></div>${pb(q.pct,'teal')}</div>`}).join('')||'<p class="empty">Set a goal in Vision and track it here.</p>'}</section></div>
   <section class="card"><div class="hd"><h2>Coming up</h2><span class="sp"></span><button class="ic" data-a="newEvent" data-d="${T}" aria-label="Add an event">+</button></div>${ul(next.slice(0,8).map(([d,x])=>`<li class="row ${x.done?'done':''}">${x.box}<span class="t">${esc(x.text)}</span><span class="meta">${rel(d)}${x.time?' · '+tm(x.time):''}</span></li>`),'Nothing in the next 7 days')}</section></div>`;
};
const wrow=x=>x.wo?`<li class="row ${x.done?'done':''}"><i class="wdot"></i><button class="t" ${x.day?`data-a="openDay" data-id="${x.day}"`:'disabled'}>${esc(x.text)}<br><span class="soft sm">Workout, ${x.sub}</span></button></li>`:li(x);
V.Week=()=>{
  const T=now(),W=week(ui.date),k=ui.date,late=S.tasks.filter(x=>!x.done&&x.date<T).length,tt=on('tasks',T),sp=sum(spent(W[0],W[6]),x=>x.amount);
  const head=`<div class="bar">${nav('week',range(k),'h1')}${jump('This week')}</div><div class="sum"><button data-a="tab" data-v="Tasks"><b>${tt.filter(x=>x.done).length}/${tt.length}</b><span>Tasks today</span></button><button data-a="tab" data-v="Tasks" class="${late?'warn':''}"><b>${late}</b><span>Overdue</span></button><button data-a="tab" data-v="Money"><b>${inr(sp)}</b><span>Week spend</span></button></div>`;
  if(narrow()){
    const L=dayItems(k),rest=W.filter(d=>d!==k&&d>=(W.includes(T)?T:W[0]));
    return head+wstrip()+`<section class="card"><div class="hd"><h2>${k===T?'Today':full(k)}</h2><span class="soft sm">${esc(S.labels[wd(k)])}</span><span class="sp"></span>${plus('tasks',k,'Add a task','k')}</div>${ul(L.map(wrow),'Nothing planned. Tap + to add something.')}</section>
    ${rest.length?`<section class="card rest"><div class="hd"><h2>Rest of the week</h2></div>${rest.map(d=>{const M=dayItems(d);return`<div class="rday"><button data-a="day" data-d="${d}" aria-label="Open ${full(d)}"><span>${d3(d)}</span><b>${D(d).getDate()}</b></button><div>${M.length?M.map(x=>`<p class="${x.done?'done':''}">${x.time?`<span>${tm(x.time)}</span>`:''}${esc(x.text)}</p>`).join(''):'<p class="soft">Free</p>'}</div></div>`}).join('')}</section>`:''}`;
  }
  return head+`<div class="wk board">${W.map((d,i)=>`<section class="col ${d===T?'now':''}"><div class="dh"><span>${d3(d)}</span><b>${D(d).getDate()}</b><span class="sp"></span><button class="dots" data-a="add" data-k="tasks" data-d="${d}" aria-label="Add on ${d3(d)}">+</button></div>${S.labels[i]?`<p class="soft sm">${esc(S.labels[i])}</p>`:''}${dayItems(d).map(x=>x.wo?`<button class="it wok ${x.done?'done':''}" ${x.day?`data-a="openDay" data-id="${x.day}"`:'disabled'}><span class="t">${esc(x.text)}</span><small>${x.sub}</small></button>`:`<div class="it ${x.done?'done':''}">${x.box}<span class="t">${esc(x.text)}${x.time?`<small>${tm(x.time)}</small>`:''}</span>${x.menu}</div>`).join('')}</section>`).join('')}</div>`;
};

/* ---------- Popovers and forms ---------- */
let anchor=null;
function openPop(el,html,menu){
  const r=(el&&el.isConnected?el:document.body).getBoundingClientRect();anchor=el;
  pop.className=menu?'pl menu':'pl';pop.innerHTML=html;pop.scrollTop=0;pop.hidden=false;pop.style.left=pop.style.top='0';
  const w=pop.offsetWidth,h=pop.offsetHeight,W=document.documentElement.clientWidth,H=innerHeight;
  pop.style.left=Math.max(12,Math.min(r.right-w,W-w-12))+'px';
  pop.style.top=Math.max(12,r.bottom+8+h>H?(r.top-h-8>12?r.top-h-8:H-h-12):r.bottom+8)+'px';
  pop.querySelector(menu?'button':'.in')?.focus({preventScroll:true});
}
function closePop(){pop.hidden=true;pop.innerHTML='';anchor=null}
const names=o=>o.map(x=>x.name);
/* The fields each kind of item has */
const FORM={
  schedule:['schedule item',{text:'Name',time:'Time'}], trackers:['tracker',{text:'Name'}], habits:['habit',{text:'Name'}], reminders:['reminder',{text:'Remind me to'}],
  tasks:['task',{text:'Task',date:'Date',time:'Time',pri:['Priority',PRI.map(x=>x[0])]}],
  lists:['list',{name:'Name'}], items:['item',{text:'Item',qty:'Quantity'}], meals:['meal',{text:'Meal',date:'Date',slot:['Slot',[...SLOTS,'Extra']]}],
  routines:['routine',{name:'Name',color:['Colour',COLORS]}], steps:['step',{text:'Step',buy:'To buy'}], products:['product',{name:'Name',routine:['Routine',()=>names(S.routines)],status:['Status',STATUS]}],
  checks:['checklist',{name:'Name'}], citems:['item',{text:'Item'}], accounts:['account',{name:'Name',type:['Type',Object.keys(ACC_TYPES)],bal:'Balance now in ₹ (start with - if you owe it)'}],
  moves:['money move',{from:['From',()=>[['','Outside (adding money)'],...S.accounts.map(a=>[a.id,a.name])]],to:['To',()=>[['','Outside (taking money out)'],...S.accounts.map(a=>[a.id,a.name])]],amount:'Amount in ₹',date:'Date',note:'Note (optional)'}],
  rules:['rule',{text:'Rule',cat:['Category',Object.keys(RULECATS)]}],
  expenses:['expense',{amount:'Amount in ₹',note:'What for (optional)',date:'Date',cat:['Category',Object.keys(CATS)],acc:['Account',()=>ACCL()]}], bills:['bill',{name:'Name',amount:'Amount in ₹',day:'Due day of the month (1–31)',cat:['Category',Object.keys(CATS)],acc:['Pay from',()=>ACCL()]}]
};
const ACCL=()=>[['','No account'],...S.accounts.map(a=>[a.id,a.name])];
const NUM={amount:1,min:1,day:1}, NEED={text:1,name:1,amount:1,date:1,day:1};
let form=null;
function openForm(el,k,x,{id,only,pre='',title}={}){
  const[label,fs]=FORM[k.split(':')[0]],keys=(only||Object.keys(fs)).filter(n=>n!=='acc'||S.accounts.length);form={k,id,x,keys};
  const f=keys.map(n=>{const d=fs[n],v=x[n]??'';
    if(Array.isArray(d)){let o=typeof d[1]==='function'?d[1]():d[1];o=o.map(q=>Array.isArray(q)?q:[q,n==='color'?q[0].toUpperCase()+q.slice(1):q]);if(v&&!o.some(q=>q[0]===v))o=[[v,v],...o];return`<label>${d[0]}<select class="in" id="f_${n}">${o.map(q=>`<option ${q[0]===v?'selected':''} value="${esc(q[0])}">${esc(q[1])}</option>`).join('')}</select></label>`}
    if(n==='time')return`<div class="fl">${d}<br>${tIn('f_time',v)}</div>`;
    if(n==='buy'||n==='done')return`<label style="display:flex;gap:10px;align-items:center;color:var(--ink);font-size:15px"><input type="checkbox" id="f_${n}" ${v?'checked':''} style="width:20px;height:20px;accent-color:var(--sage)">${d}</label>`;
    return`<label>${d}<input class="in" id="f_${n}" ${n==='date'?'type="date"':n==='bal'?'inputmode="text"':NUM[n]?'inputmode="decimal"':''} autocomplete="off" value="${esc(v)}"></label>`}).join('');
  openPop(el,`<h3>${title||(id?'Edit ':'Add ')+label}</h3>${pre}<form data-f="form">${f}<div class="act"><button type="button" class="out" data-a="close">Cancel</button><button class="btn">${id?'Save':'Add'}</button></div></form>`);
}
const num=s=>parseFloat(String(s).replace(/[₹,\s]/g,''));
const bad=id=>{const e=$('#'+id);e.classList.add('bad');e.focus()};
function submitForm(){
  const{k,id,x,keys}=form,o={};
  for(const n of keys){const e=$('#f_'+n);if(n==='time'){const t=tRead('f_time');if(t===null)return;o.time=t;continue}
    let v=e.type==='checkbox'?e.checked:e.value.trim();
    if(n==='bal'){v=v?num(v.replace(/[−–]/g,'-')):0;if(!Number.isFinite(v))return bad('f_bal')}
    if(NUM[n]){v=num(v);if(!(v>0)||n==='day'&&v>31){if(n==='min'&&!e.value.trim())v=0;else return bad('f_'+n)}if(n==='day')v=Math.round(v)}
    if(NEED[n]&&!v)return bad('f_'+n);o[n]=v}
  if(k==='moves'&&(o.from??x.from)===(o.to??x.to))return bad('f_to');
  if(k==='accounts'){o.opening=id?acc(id).opening+(o.bal-bal(id)):o.bal;delete o.bal}
  if(id){const it=find(k,id);if(!it)return closePop();const old=it.name;Object.assign(it,o);
    if(k==='routines'&&o.name)S.products.forEach(p=>{if(p.routine===old)p.routine=o.name})}
  else arr(k).push({id:uid(),...(k==='routines'?{steps:[]}:k==='checks'?{items:[]}:{}),...x,...o});
  closePop();done();
}
const DATED=['tasks','meals','expenses','moves'];
function blank(k,d,v){const T=now();return{schedule:{},tasks:{date:d||T,pri:'None'},meals:{date:d||T,slot:v||'Extra'},products:{routine:S.routines[0]?.name||'',status:'In stock'},rules:{cat:'Mind'},expenses:{date:T,cat:'Other',acc:S.lastAcc},accounts:{type:S.accounts.length?'Bank':'Cash',bal:''},moves:{date:T,from:'',to:S.accounts[0]?.id||''},bills:{cat:'Bills & subscriptions'},routines:{color:'blue'}}[k]||{}}
/* ---------- What each button does ---------- */
const A={
  tab(e,d){go(d.v);scrollTo(0,0)},
  ckopen(e,d){ui.open[d.id]=!ui.open[d.id];render()},
  ckreset(e,d){const u=JSON.stringify(S);find('checks',d.id).items.forEach(x=>x.done=false);closePop();done();toast('Ready to use again',u)},
  ckclear(e,d){const u=JSON.stringify(S),c=find('checks',d.id);c.items=c.items.filter(x=>!x.done);closePop();done();toast('Done items removed',u)},
  moveMoney(e){openForm(e,'moves',blank('moves'),{title:'Move or add money'})},
  csvOut(e){csvOutBox(e)},csvSave(){csvSave()},csvCopy(){csvCopy()},csvIn(e){csvInBox(e)},csvRead(){csvPaste()},csvGo(){csvGo()},
  mus(e,d){ui.mus=ui.mus===d.id?null:d.id;render()},
  view(e,d){switchMainView(d.v);scrollTo(0,0)},
  train(){const d=splitDay(now());if(d)appState.activeDayId=d.id;switchMainView('workout');renderDayTabs();scrollTo(0,0)},
  openDay(e,d){appState.activeDayId=d.id;switchMainView('workout');renderDayTabs();scrollTo(0,0)},
  checkin(){handleTodayClockCheckInAction();render()},
  rank(){openModal('pointsModal')},
  water(e,d){own=true;adjustWaterGlasses(+d.v);own=false;keepCopy();if(appState.activeView==='diet')return;render();pour()},
  focus(){const t=fz();if(t.end){t.left=fleft();t.end=0}else{t.end=Date.now()+fleft()*1000;t.left=0}done()},
  fmin(e,d){const t=fz();t.mins=+d.v;t.end=0;t.left=0;done()},
  toWeek(e,d){go('Week');ui.date=d.d;render(true);scrollTo(0,0)},
  flip(e,d){ui.flip[d.v]=!ui.flip[d.v];$('#qpv').innerHTML=preview()},
  allx(){if(appState.activeView==='today')ui.all=!ui.all;else ui.allx=!ui.allx;render()},
  event(e,d){calendarState.selectedDateStr=d.d;openCalendarEventForm(d.id)},
  newEvent(e,d){calendarState.selectedDateStr=d.d;openCalendarEventForm()},
  fresh(e){openPop(e,`<h3>Start fresh?</h3><p class="soft" style="margin-bottom:14px">This clears the sample workouts, sleep, water, goals, events, tasks, meals, spending, products, reminders, notes and ticks, along with anything you added to them. Your workout split, schedule, trackers, habits, routines, rules and bills stay.</p><div class="act"><button class="out" data-a="close">Cancel</button><button class="btn" data-a="freshYes">Start fresh</button></div>`)},
  freshYes(){closePop();startFresh()},
  keep(){S.sample=false;done()},
  set(e,d){ui[d.n]=d.v;if(d.n==='money'&&d.v==='Month')ui.month=addM(ui.date,0);render()},
  nav(e,d){const s=+d.s;if(d.u==='month')ui.month=addM(ui.month,s);else ui.date=add(ui.date,d.u==='week'?7*s:s);if(d.u==='month')ui.date=ui.month===addM(now(),0)?now():ui.month;render()},
  today(){ui.date=now();ui.month=addM(ui.date,0);render()},
  day(e,d){ui.date=d.d;render()},
  tick(e,{k,id,d}){const n=k.split(':')[0];let rem=null;
    if(DAILY.includes(n)){const o=dd(d).done;o[id]===1?delete o[id]:o[id]=1}
    else if(n==='bills'){const o=S.paid[d]||(S.paid[d]={});o[id]?delete o[id]:o[id]={d:now(),a:find(k,id).amount,acc:find(k,id).acc||''}}
    else if(n==='reminders'){const u=JSON.stringify(S);S.reminders=S.reminders.filter(x=>x.id!==id);rem=u}
    else{const x=find(k,id);x.done=!x.done}
    done();if(rem)toast('Reminder done',rem)},
  feel(e,d){const y=dd(ui.date);y[d.n]=String(y[d.n])===d.v?null:d.v;done()},
  add(e,{k,d,v}){openForm(e,k,blank(k,d,v))},
  menu(e,{k,id,d}){if(!find(k,id))return;const n=k.split(':')[0],x=find(k,id),q=`data-k="${k}" data-id="${id}" data-d="${d||''}"`,ord=!DATED.includes(n)&&n!=='schedule'&&n!=='bills';
    openPop(e,`<button data-a="edit" ${q}>${n==='accounts'?'Edit or set balance':'Edit'}</button>${n==='checks'&&x.items.some(i=>i.done)?`<button data-a="ckreset" ${q}>Untick all</button><button data-a="ckclear" ${q}>Remove done items</button>`:''}${n==='steps'?`<button data-a="skip" ${q}>${S.days[d]?.done[id]===-1?'Unskip':'Skip this day'}</button>`:''}${ord?`<button data-a="shift" data-s="-1" ${q}>Move up</button><button data-a="shift" data-s="1" ${q}>Move down</button>`:`<button data-a="move" ${q}>Move</button>`}${n==='accounts'?'':`<button data-a="copy" ${q}>Copy</button>`}<button data-a="del" ${q} style="color:var(--red)">Delete</button>`,true)},
  edit(e,{k,id}){const a=anchor,x=find(k,id);openForm(a,k,k==='accounts'?{...x,bal:bal(id)}:x,{id})},
  move(e,{k,id}){const n=k.split(':')[0];openForm(anchor,k,find(k,id),{id,only:[n==='schedule'?'time':n==='bills'?'day':'date'],title:'Move to'})},
  shift(e,{k,id,s}){const a=arr(k),i=a.findIndex(x=>x.id===id),j=i+ +s;if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];closePop();done()},
  copy(e,{k,id}){const a=arr(k),i=a.findIndex(x=>x.id===id),c=JSON.parse(JSON.stringify(a[i]));c.id=uid();if('done'in c)c.done=false;for(const l of['steps','items'])if(Array.isArray(c[l]))c[l].forEach(x=>{x.id=uid();if('done'in x)x.done=false});if(c.title)c.title+=' copy';if(['lists','routines','checks'].includes(k))c.name+=' copy';a.splice(i+1,0,c);closePop();done();toast('Copied')},
  del(e,{k,id}){const u=JSON.stringify(S),a=arr(k);a.splice(a.findIndex(x=>x.id===id),1);if(k==='accounts')dropAcc(id);closePop();done();toast('Deleted',u)},
  skip(e,{id,d}){const o=dd(d).done;o[id]===-1?delete o[id]:o[id]=-1;closePop();done()},
  close:closePop,
  toToday(e,d){find('tasks',d.id).date=now();done()},
  allToday(){const T=now(),u=JSON.stringify(S);S.tasks.forEach(x=>{if(!x.done&&x.date<T)x.date=T});done();toast('Moved to today',u)},
  newList(){const l={id:uid(),name:rel0(now()),date:now(),items:[]};S.lists.unshift(l);ui.list=l.id;done();$('#gi')?.focus()},
  staple(e,d){(S.lists.find(l=>l.id===ui.list)||S.lists[0]).items.push({id:uid(),text:d.v,qty:'',done:false});done()},
  copyWeek(){const u=JSON.stringify(S);let n=0;week(ui.date).forEach(k=>{const has=new Set(S.meals.filter(x=>x.date===k).map(x=>x.slot));S.meals.filter(x=>x.date===add(k,-7)&&!has.has(x.slot)).forEach(x=>{S.meals.push({...x,id:uid(),date:k});n++})});done();n?toast(`Copied ${n} meal${n>1?'s':''} into empty slots`,u):toast('Nothing to copy into empty slots')},
  status(e,d){const p=find('products',d.id);p.status=STATUS[(STATUS.indexOf(p.status)+1)%3];done()},
  name(){openWelcome()},
  rename(e){const i=wd(ui.date);openPop(e,`<h3>Name for ${day(ui.date)}s</h3><form data-f="rename"><label>For example, Leg day. Leave it empty for no name.<input class="in" id="rn" value="${esc(S.labels[i])}" autocomplete="off"></label><div class="act"><button type="button" class="out" data-a="close">Cancel</button><button class="btn">Save</button></div></form>`)}
};
function dropAcc(id){[...S.expenses,...S.bills,...Object.values(S.paid).flatMap(o=>Object.values(o))].forEach(x=>{if(x.acc===id)x.acc=''});S.moves.forEach(m=>{if(m.from===id)m.from='';if(m.to===id)m.to=''});S.moves=S.moves.filter(m=>m.from||m.to);if(S.lastAcc===id)S.lastAcc=''}
const SUB={
  form:submitForm,
  check(){const v=$('#cn').value.trim();if(!v)return bad('cn');const c={id:uid(),name:v.slice(0,60),items:[]};S.checks.unshift(c);F={};done();$('#ci_'+c.id)?.focus()},
  citem(f){const id=f.dataset.id,e=$('#ci_'+id),v=e.value.trim();if(!v)return bad('ci_'+id);find('checks',id).items.push({id:uid(),text:v.slice(0,200),done:false});delete F['ci_'+id];e.value='';done();$('#ci_'+id)?.focus({preventScroll:true})},
  qa:quickAdd,
  set(){const v=$('#sl').value.trim(),m=v.match(SETRE);if(!m){bad('sl');return toast('Write it like: bench 60 x 5')}const d=getActiveDay(),e=findEx(d,m[1]);if(!e){bad('sl');return toast(`No match for “${m[1]}” on ${d.shortLabel}`)}const u=snap(),msg=logSet(d,e,+m[2],+m[3]);$('#sl').value='';F={};render();toast(msg,back(u))},
  task(){const v=$('#tk').value.trim();if(!v)return bad('tk');const t=tRead('tkt');if(t===null)return;S.tasks.push({id:uid(),text:v,date:ui.date,time:t,pri:ui.pri,done:false});F={};ui.pri='None';done();$('#tk').focus()},
  item(){const v=$('#gi').value.trim();if(!v)return bad('gi');(S.lists.find(l=>l.id===ui.list)||S.lists[0]).items.push({id:uid(),text:v,qty:$('#gq').value.trim(),done:false});F={};done();$('#gi').focus()},
  rule(){const v=$('#ru').value.trim();if(!v)return bad('ru');S.rules.push({id:uid(),text:v,cat:ui.rcat});F={};done()},
  expense(){const a=num($('#xa').value);if(!(a>0))return bad('xa');if(!$('#xd').value)return bad('xd');S.expenses.push({id:uid(),amount:a,note:$('#xn').value.trim(),date:$('#xd').value,cat:ui.ecat,acc:S.lastAcc=$('#xacc')?.value||''});F={};done();toast(`Added ${inr(a)}`)},
  rename(){const v=$('#rn').value.trim();S.labels[wd(ui.date)]=v;closePop();done()}
};

/* ---------- Money: CSV export and import ----------
   Export columns: Date, Type, Description, Category, Account, To account, Amount
   Import reads that format, and also most bank or app statements (it looks for date, description and amount or debit columns). */
const CSVH=['Date','Type','Description','Category','Account','To account','Amount'];
const csvCell=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t)&&!/^-?\d+(\.\d+)?$/.test(t))t="'"+t;return/[",\n\r;]/.test(t)||t.startsWith("'")?`"${t.replace(/"/g,'""')}"`:t};   // the leading ' stops spreadsheets from running text as a formula
function moneyCsv(a,b,full){
  const n=id=>acc(id)?.name||'',R=[],inn=d=>d>=a&&d<=b;
  S.expenses.forEach(e=>{if(inn(e.date))R.push([e.date,'Expense',e.note,e.cat,n(e.acc),'',e.amount])});
  for(const[m,o]of Object.entries(S.paid))for(const[id,p]of Object.entries(o)){const bl=S.bills.find(x=>x.id===id);if(!bl)continue;const d=p.d.startsWith(m)?p.d:due(bl,m);if(inn(d))R.push([d,'Bill',bl.name,bl.cat,n(p.acc),'',p.a])}
  S.moves.forEach(m=>{if(inn(m.date))R.push([m.date,m.from&&m.to?'Transfer':m.to?'Money added':'Money taken out',m.note,'',n(m.from||m.to),m.from&&m.to?n(m.to):'',m.amount])});
  R.sort((p,q)=>p[0].localeCompare(q[0]));
  if(full)R.unshift(...S.accounts.map(x=>['','Account',x.type,'',x.name,'',x.opening]));
  return{rows:R.length,text:[CSVH,...R].map(r=>r.map(csvCell).join(',')).join('\r\n')};
}
let csvOutText=null;
function csvRange(v){const y=now().slice(0,4),wkv=ui.money==='Week';if(v==='all')return['0000-01-01','9999-12-31',true,'all'];if(v==='year')return[y+'-01-01',y+'-12-31',false,y];const a=wkv?week(ui.date)[0]:ui.month,b=wkv?week(ui.date)[6]:add(addM(ui.month,1),-1);return[a,b,false,wkv?a:a.slice(0,7)]}
function csvOutBox(e){openPop(e,`<h3>Export money</h3><label>What to include<select class="in" id="cx"><option value="view">${ui.money==='Week'?range(ui.date):mt(ui.month)}</option><option value="year">This year</option><option value="all" selected>Everything, with accounts</option></select></label><p class="soft sm" style="margin-bottom:14px">A CSV file opens in Excel or Google Sheets. You can import it back here later.</p><div class="act"><button class="out" data-a="csvCopy">Copy text</button><button class="btn" data-a="csvSave">Download CSV</button></div>`)}
const csvMake=()=>{const[a,b,f,n]=csvRange($('#cx').value);return{...moneyCsv(a,b,f),name:`ironclan-money-${n}.csv`}};
function csvSave(){const c=csvMake();if(!c.rows)return toast('Nothing to export for that period');const u=URL.createObjectURL(new Blob(['\ufeff'+c.text],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download=c.name;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);closePop();toast(`Exported ${c.rows} rows`)}
function csvCopy(){const c=csvMake();navigator.clipboard.writeText(c.text).then(()=>{closePop();toast(`Copied ${c.rows} rows`)},()=>toast('Copy was blocked. Use Download instead'))}

function csvParse(t){
  t=t.replace(/^\ufeff/,'');const m=t.match(/^sep=(.)\r?\n/i);if(m)t=t.slice(m[0].length);
  const head=t.split(/\r?\n/).filter(x=>x.trim()).slice(0,20).join('\n'),sep=m?m[1]:[',',';','\t','|'].map(c=>[c,head.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const R=[];let r=[],c='',q=false;
  for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c.trim()){q=true;c=''}else if(x===sep){r.push(c);c=''}else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;r.push(c);R.push(r);r=[];c=''}else c+=x}
  if(c||r.length){r.push(c);R.push(r)}
  return R.map(r=>r.map(x=>x.trim().replace(/^'(?=[=+\-@])/,''))).filter(r=>r.some(Boolean));
}
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function csvDate(v,mdy){
  v=String(v).trim().replace(/[T ]\d{1,2}:\d{2}.*$/,'');let m,y,mo,d;
  if(m=v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))[,y,mo,d]=m;
  else if(m=v.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2}|\d{4})$/))[,d,mo,y]=mdy?[0,m[2],m[1],m[3]]:m;
  else if((m=v.match(/^(\d{1,2})[-/. ]*([a-z]{3,9})[-/., ]*(\d{2}|\d{4})$/i))&&MON.includes(m[2].slice(0,3).toLowerCase())){d=m[1];mo=MON.indexOf(m[2].slice(0,3).toLowerCase())+1;y=m[3]}
  else if((m=v.match(/^([a-z]{3,9})[-/. ]*(\d{1,2})[-/., ]+(\d{2}|\d{4})$/i))&&MON.includes(m[1].slice(0,3).toLowerCase())){d=m[2];mo=MON.indexOf(m[1].slice(0,3).toLowerCase())+1;y=m[3]}
  else return'';
  const k=`${String(y).length===2?'20'+y:y}-${p2(+mo)}-${p2(+d)}`;return okD(k)?k:'';
}
function csvNum(v){let t=String(v??'').replace(/[−–]/g,'-').replace(/₹|rs\.?|inr|\s/gi,'');if(/^\(?[+-]?[\d.]+,\d{2}\)?$/.test(t))t=t.replace(/\./g,'').replace(',','.');t=t.replace(/,/g,'');if(!t)return NaN;let g=1;if(/^\(.*\)$/.test(t)){g=-1;t=t.slice(1,-1)}if(/dr\.?$/i.test(t)){g=-1;t=t.replace(/dr\.?$/i,'')}t=t.replace(/cr\.?$/i,'');return/^[+-]?\d*\.?\d+$/.test(t)||/^[+-]?\d+\.$/.test(t)?g*parseFloat(t):NaN}
/* text -> {own, items:[{t:'out'|'in'|'move'|'bill'|'acct', date, note, cat, acc, to, amount}], bad, mdy, both} */
function readCsv(text,mdy){
  const R=csvParse(text).slice(0,6000),low=r=>r.map(x=>x.toLowerCase()),hit=(h,re,not)=>h.findIndex(x=>re.test(x)&&!(not&&not.test(x)));
  const isH=r=>{const h=low(r);return hit(h,/\bdate\b|^date|^day$/)>=0&&hit(h,/amount|amt|debit|withdraw|spent|paid out|price|cost/)>=0};
  const hi=R.slice(0,40).findIndex(isH),out={own:false,items:[],bad:0,mdy:false,both:false,known:false};let C;
  if(hi>=0){const h=low(R[hi]);out.known=true;C={date:hit(h,/\bdate\b|^date|^day$/,/value date|due/),debit:hit(h,/debit|withdraw|paid out|spent/),credit:hit(h,/credit|deposit|paid in/,/card/),amount:hit(h,/amount|\bamt\b|price|cost/,/debit|withdraw|credit|deposit|balance/),note:hit(h,/descri|narration|particular|detail|merchant|payee|remark|^note|title|what|^name|^item/),cat:hit(h,/categor/),acc:hit(h,/^(from )?account( name)?$|paid from|wallet/),to:hit(h,/^to account|^to$/),type:hit(h,/^type$|dr ?\/ ?cr|cr ?\/ ?dr|transaction type/)};
    if(C.date<0)C.date=hit(h,/date/);out.own=CSVH.every(x=>h.includes(x.toLowerCase()))}
  else{const r=R.find(r=>r.some(x=>csvDate(x)||csvDate(x,true))&&r.some(x=>Number.isFinite(csvNum(x))));if(!r)return out;const d=r.findIndex(x=>csvDate(x)||csvDate(x,true)),n=r.map((x,i)=>i!==d&&Number.isFinite(csvNum(x))?i:-1).filter(i=>i>=0);C={date:d,amount:n[n.length-1],note:r.map((x,i)=>[i===d||n.includes(i)?-1:x.length,i]).sort((a,b)=>b[0]-a[0])[0][1],debit:-1,credit:-1,cat:-1,acc:-1,to:-1,type:-1};out.known=true}
  const B=R.slice(hi+1),g=(r,k)=>C[k]>=0?r[C[k]]??'':'';
  const P=B.map(r=>String(g(r,'date')).match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ]\d{2,4}/)).filter(Boolean),big1=P.some(m=>+m[1]>12),big2=P.some(m=>+m[2]>12);
  out.both=P.length>0&&!big1&&!big2;out.mdy=mdy??(big2&&!big1);
  const signs=B.map(r=>csvNum(g(r,'amount'))),neg=C.debit<0&&signs.some(x=>x<0),plusN=signs.some(x=>x>0);
  B.forEach((r,i)=>{
    const ty=g(r,'type').toLowerCase(),note=str(g(r,'note')),a=str(g(r,'acc'),40);
    if(out.own&&ty==='account'){const v=csvNum(g(r,'amount'));if(a)out.items.push({t:'acct',acc:a,kind:note,amount:Number.isFinite(v)?v:0});return}
    const date=csvDate(g(r,'date'),out.mdy);let v=NaN,t='out';
    if(C.debit>=0||C.credit>=0){const o=Math.abs(csvNum(g(r,'debit'))),n=Math.abs(csvNum(g(r,'credit')));if(o>0)v=o;else if(n>0){v=n;t='in'}else if(C.amount>=0)v=Math.abs(csvNum(g(r,'amount')))}
    else{v=signs[i];if(ty&&/^(cr|credit|income|deposit|money added|received)/.test(ty))t='in';else if(!ty&&neg&&plusN&&v>0)t='in';v=Math.abs(v)}
    if(/^transfer$/.test(ty)&&out.own)t='move';else if(ty==='bill'&&out.own)t='bill';else if(ty==='money taken out'&&out.own)t='takeout';
    if(!date||!(v>0)){if(r.filter(Boolean).length>1&&!/total|balance|^[*\-=_ ]+$/i.test(r.join(' ')))out.bad++;return}
    const c=g(r,'cat').toLowerCase(),cat=Object.keys(CATS).find(x=>x.toLowerCase()===c)||(GUESS.find(x=>x[0].test(c+' '+note))||[0,'Other'])[1];
    out.items.push({t,date,note,cat,acc:a,to:str(g(r,'to'),40),amount:Math.round(v*100)/100});
  });
  return out;
}
let csvPlan=null,csvSheets=null;
/* Excel sheets go through the same reader as CSV. The sheet with the most money rows opens first */
function sheetShow(list,name){
  const q=x=>/[",\n\r]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;
  csvSheets=list.map(s=>{const text='sep=,\n'+s.rows.map(r=>r.map(x=>q(String(x).replace(/\s*[\r\n]+\s*/g,' '))).join(',')).join('\n');return{name:s.name,text,n:readCsv(text).items.length}}).filter(s=>s.n);
  if(!csvSheets.length)return csvFail('No rows with a date and an amount were found. The file needs those two columns.');
  const top=csvSheets.reduce((a,b)=>b.n>a.n?b:a);csvShow(top.text,name);
}
function csvInBox(e){csvPlan=null;openPop(e,`<h3>Import money</h3><p class="soft sm" style="margin-bottom:12px">Choose an Excel or CSV file: one you exported here, or a statement from your bank or another app. It is read on this device only, and you see a preview before anything is added.</p><label class="btn wide filebtn">Choose Excel or CSV file<input type="file" id="cf" accept=".xlsx,.xls,.csv,.txt,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel,text/plain"></label><details><summary>Or paste the rows</summary><textarea class="in" id="ct" rows="5" placeholder="Date,Description,Amount" aria-label="CSV text"></textarea><div class="act" style="margin-top:8px"><button class="btn" data-a="csvRead">Preview</button></div></details>`);
  $('#cf').addEventListener('change',async ev=>{const f=ev.target.files[0];if(!f)return;if(f.size>5e6)return csvFail('That file is over 5 MB. Export a shorter period and try again.');
    try{const b=new Uint8Array(await f.arrayBuffer());if(b[0]===0x25&&b[1]===0x50)return csvFail('That is a PDF. Download the statement as Excel or CSV instead.');
      csvSheets=null;if(ICExcel.kind(b))return sheetShow(await ICExcel.read(b),f.name);
      let t;if(b[0]===0xff&&b[1]===0xfe)t=new TextDecoder('utf-16le').decode(b);else if(b[0]===0xfe&&b[1]===0xff)t=new TextDecoder('utf-16be').decode(b);else try{t=new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{t=new TextDecoder('windows-1252').decode(b)}
      ICExcel.isMarkup(t)?sheetShow(ICExcel.markup(t),f.name):csvShow(t,f.name)}catch(x){csvFail(x?.plain?x.message:'That file could not be read. Try downloading it again.')}})}
const csvFail=m=>{let e=$('#cerr');if(!e){e=document.createElement('p');e.id='cerr';e.className='cerr';e.setAttribute('role','alert');pop.append(e)}e.textContent=m};
const csvPaste=()=>{const t=$('#ct').value;csvSheets=null;t.trim()?csvShow(t,'Pasted rows'):bad('ct')};
const sig=(d,a,n)=>`${d}|${(+a).toFixed(2)}|${String(n||'').trim().toLowerCase()}`;
/* rows already saved are skipped, but two equal rows inside one file both count */
function csvFresh(items){
  const have=new Map,inc=k=>have.set(k,(have.get(k)||0)+1);S.expenses.forEach(e=>inc('out|'+sig(e.date,e.amount,e.note)));S.moves.forEach(m=>inc('mv|'+sig(m.date,m.amount,m.note)));
  for(const[m,o]of Object.entries(S.paid))for(const[id,p]of Object.entries(o)){const b=S.bills.find(x=>x.id===id);if(b)inc('out|'+sig(p.d.startsWith(m)?p.d:due(b,m),p.a,b.name))}
  let dup=0;const out=items.filter(x=>{if(x.t==='acct')return true;const k=(x.t==='out'||x.t==='bill'?'out|':'mv|')+sig(x.date,x.amount,x.note),n=have.get(k)||0;if(n){have.set(k,n-1);dup++;return false}return true});return{out,dup};
}
function csvShow(text,name,mdy){
  const r=readCsv(text,mdy);if(!r.known||!r.items.length)return csvFail('No rows with a date and an amount were found. The file needs those two columns.');
  const{out,dup}=csvFresh(r.items),n=t=>out.filter(x=>t.includes(x.t)).length,sp=n(['out','bill']),inn=n(['in']),mv=n(['move','takeout']),ac=out.filter(x=>x.t==='acct'&&!S.accounts.some(a=>a.name.toLowerCase()===x.acc.toLowerCase())).length,hasA=out.some(x=>x.acc),dts=out.filter(x=>x.date).map(x=>x.date).sort(),keep=!r.own&&(S.accounts.length||hasA);
  csvPlan={text,name,r,out};const plural=(c,w)=>`${c} ${w}${c===1?'':'s'}`;
  pop.innerHTML=`<h3>${esc(name)}</h3><p style="margin-bottom:4px"><b>${[sp&&plural(sp,'expense'),inn&&plural(inn,'money-in row'),mv&&plural(mv,'transfer'),ac&&plural(ac,'new account')].filter(Boolean).join(', ')||'Nothing new'}</b></p><p class="soft sm" style="margin-bottom:12px">${dts.length?`${md(dts[0])} ${dts[0].slice(0,4)} to ${md(dts[dts.length-1])} ${dts[dts.length-1].slice(0,4)}. `:''}${dup?`${dup} already here, skipped. `:''}${r.bad?`${plural(r.bad,'row')} could not be read. `:''}</p>
   <ul class="cprev">${out.filter(x=>x.date).slice(0,4).map(x=>`<li class="row"><span class="t">${esc(x.note||x.cat)}<br><span class="soft sm">${md(x.date)} · ${x.t==='in'?'Money in':x.t==='out'||x.t==='bill'?esc(x.cat):'Transfer'}</span></span><span>${inr(x.amount)}</span></li>`).join('')}</ul>
   ${csvSheets?.length>1?`<label>Sheet<select class="in" id="cs">${csvSheets.map((x,i)=>`<option value="${i}" ${x.text===text?'selected':''}>${esc(x.name)} (${x.n} rows)</option>`).join('')}</select></label>`:''}
   ${r.both?`<label>Dates in this file are<select class="in" id="cm"><option value="0" ${r.mdy?'':'selected'}>Day first (29/12/2026)</option><option value="1" ${r.mdy?'selected':''}>Month first (12/29/2026)</option></select></label>`:''}
   ${!hasA&&S.accounts.length?`<label>Which account is this?<select class="in" id="ca">${accOpts('')}</select></label>`:''}
   ${keep?`<label class="chk"><input type="checkbox" id="ck" checked>Keep today’s account balances as they are</label>`:''}
   ${inn&&!hasA?`<p class="soft sm" style="margin-bottom:12px">Money-in rows are added only if you choose an account.</p>`:''}
   <div class="act"><button class="out" data-a="close">Cancel</button><button class="btn" data-a="csvGo" ${out.length?'':'disabled'}>Import</button></div>`;
  if(!narrow())pop.style.top=Math.max(12,Math.min(parseFloat(pop.style.top)||12,innerHeight-pop.offsetHeight-12))+'px';
  $('#cs')?.addEventListener('change',e=>csvShow(csvSheets[+e.target.value].text,name));
  $('#cm')?.addEventListener('change',e=>csvShow(text,name,e.target.value==='1'));
}
function csvGo(){
  if(!csvPlan)return;const u=JSON.stringify(S),{out}=csvPlan,pickA=$('#ca')?.value||'',keep=$('#ck')?.checked,before=new Map(S.accounts.map(a=>[a.id,bal(a.id)]));let n=0,skip=0;
  const get=(name,kind,open)=>{if(!name)return pickA;let a=S.accounts.find(x=>x.name.toLowerCase()===name.toLowerCase());if(!a){a={id:uid(),name,type:one(kind,Object.keys(ACC_TYPES),'Bank'),opening:+open||0};S.accounts.push(a)}return a.id};
  out.filter(x=>x.t==='acct').forEach(x=>{const c=S.accounts.length;get(x.acc,x.kind,x.amount);if(S.accounts.length>c)n++});
  out.forEach(x=>{if(x.t==='acct')return;const a=get(x.acc);
    if(x.t==='bill'){const b=S.bills.find(b=>b.name.toLowerCase()===x.note.toLowerCase()),m=x.date.slice(0,7);if(b&&!S.paid[m]?.[b.id]){(S.paid[m]||(S.paid[m]={}))[b.id]={d:x.date,a:x.amount,acc:a};n++;return}}
    if(x.t==='out'||x.t==='bill')S.expenses.push({id:uid(),amount:x.amount,note:x.note,date:x.date,cat:x.cat,acc:a});
    else{const to=x.t==='move'?get(x.to):x.t==='in'?a:'',from=x.t==='in'?'':a;if(from===to){skip++;return}S.moves.push({id:uid(),from,to,amount:x.amount,date:x.date,note:x.note})}n++});
  if(keep)S.accounts.forEach(a=>{a.opening+=(before.get(a.id)??0)-bal(a.id)});
  const last=out.filter(x=>x.date).map(x=>x.date).sort().pop();if(last){ui.month=addM(last,0);ui.date=last}
  csvPlan=null;closePop();done();toast(`Imported ${n} row${n===1?'':'s'}${skip?`, ${skip} money-in skipped`:''}`,u);
}

/* ---------- Drawing ---------- */
const TABI={Week:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',Tasks:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',Groceries:'<path d="M3 4h2l2.500 11h10L20 8H6.200"/><circle cx="9" cy="19.500" r="1.300"/><circle cx="16.500" cy="19.500" r="1.300"/>',Checklist:'<path d="m3.500 6 1.500 1.500L8 4.500M3.500 13l1.500 1.500 3-3M3.500 20l1.500 1.500 3-3M12 6h9M12 13h9M12 20h9"/>','Self-care':'<path d="M12 20s-8-4.800-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.200 12 20 12 20z"/>',Rules:'<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',Money:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>'};
let drawn='',bodyT=0;
const mount=()=>appState.activeView==='today'?$('#todayViewContainer'):appState.activeView==='plan'?$('#planViewContainer'):null;
function render(anim){
  S=appState.planner;const m=mount();if(appState.activeView==='workout'){logger();clearTimeout(bodyT);const p=document.getElementById('bodyPanel');if(anim&&p?.firstChild)bodyT=setTimeout(bodyPanel,520);else bodyPanel()}   // on a tab change refresh the muscle map after the opening animation
  for(const id of['todayViewContainer','planViewContainer']){const e=document.getElementById(id);if(e!==m&&e.firstChild){e.textContent='';drawn=''}}
  if(appState.activeView==='diet')dietWater();
  if(!m)return;
  const ae=document.activeElement,ds=ae?.dataset,foc=ae&&m.contains(ae)?(ae.id?'#'+ae.id:ds.a?`[data-a="${ds.a}"]`+['k','id','d','v','n'].filter(x=>ds[x]).map(x=>`[data-${x}="${CSS.escape(ds[x])}"]`).join(''):null):null;
  const SC='.meals,.wk,.s14,.scrollx,.subnav',sc=[...m.querySelectorAll(SC)].map(e=>e.scrollLeft),view=appState.activeView+ui.tab;
  m.innerHTML=appState.activeView==='today'?V.Today():`<nav class="subnav" aria-label="Plan sections">${PLAN_TABS.map(t=>`<button data-a="tab" data-v="${t}" ${ui.tab===t?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${TABI[t]}</svg><span>${t}</span></button>`).join('')}</nav><div class="page">${V[ui.tab]()}</div>`;
  if(anim||view!==drawn){m.classList.remove('enter');void m.offsetWidth;m.classList.add('enter');
    for(const s of m.querySelectorAll('.meals,.wk')){const t=s.querySelector('.today')||s.querySelector('.now');if(t)s.scrollLeft=(t.closest('.mc,.col,.day')||t).offsetLeft-s.offsetLeft-8}
    const n=m.querySelector('.subnav'),c=n?.querySelector('[aria-current]');if(c)n.scrollLeft=c.offsetLeft-n.offsetWidth/2+c.offsetWidth/2}
  else{m.classList.remove('enter');m.querySelectorAll(SC).forEach((e,i)=>e.scrollLeft=sc[i]||0)}
  drawn=view;
  for(const[id,v]of Object.entries(F)){const e=document.getElementById(id);if(e)e.value=v}
  if(foc)try{m.querySelector(foc)?.focus({preventScroll:true})}catch{}
}
function logger(){const e=document.getElementById('setLogger');if(!e||e.firstChild)return;e.innerHTML='<form data-f="set" class="qa slim"><input id="sl" placeholder="Type a set, like bench 60 x 5" aria-label="Type a set" autocomplete="off" enterkeyhint="done"><button class="btn">Log</button></form>'}
let own=false,queued=false;
function save(){own=true;appState.planner=S;saveState();own=false;keepCopy()}
/* a second copy of the planner: version 4 does not know this data and would drop it, so going back and forth stays safe */
function keepCopy(){safeStorageSet(COPY_KEY,JSON.stringify(appState.planner))}
/* the rest of the app saved something: refresh our screens unless someone is typing there */
function changed(){if(own||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;keepCopy();render()})}
const done=()=>{save();render()};
const toast=(msg,undo)=>showToast(msg,typeof undo==='string'?()=>{S=appState.planner=JSON.parse(undo);done()}:undo||null);
function go(t){ui.tab=t;F={};ui.date=now();ui.month=addM(ui.date,0);closePop();if(appState.activeView!=='plan')switchMainView('plan');else render(true)}

/* Typing on a phone. Some browsers, and pages opened inside another app, never say that the keyboard is open.
   So nothing here waits for that: boxes open at the top, and a field low on the page is moved up when it is tapped. */
const TYPES=/^(text|search|number|tel|email|url|password|)$/;
const typed=e=>!!e&&!e.readOnly&&!e.disabled&&(e.tagName==='TEXTAREA'||e.isContentEditable||(e.tagName==='INPUT'&&TYPES.test(e.getAttribute('type')||'')));
function fitKeyboard(){
  const v=window.visualViewport,r=document.documentElement,b=document.body,touch=matchMedia('(pointer:coarse)');
  let W=innerWidth,H=innerHeight,told=false,t1,t2;
  const box=()=>{                                   // the part of the screen that is surely free
    if(innerWidth!==W){W=innerWidth;H=innerHeight;told=false}H=Math.max(H,innerHeight);
    const hv=v&&v.scale<1.05?v.height:innerHeight,shrunk=H-Math.min(innerHeight,hv)>120,on=touch.matches&&typed(document.activeElement);
    if(shrunk)told=true;
    const up=shrunk||(on&&!told);                   // told: this phone does report its keyboard, so trust it
    return{up,top:shrunk&&v?Math.max(0,Math.round(v.offsetTop)):0,h:Math.round(shrunk?Math.min(innerHeight,hv):up?H*.5:innerHeight)};
  };
  const fit=()=>{const x=box();r.style.setProperty('--vt',x.top+'px');r.style.setProperty('--vh',x.h+'px');b.classList.toggle('kb',x.up);return x};
  const show=()=>{
    const e=document.activeElement;if(!touch.matches||!typed(e))return;
    const x=fit(),q=e.getBoundingClientRect(),s=e.closest('.ios-sheet,#plPop');
    if(s){const c=s.getBoundingClientRect(),lo=Math.min(c.bottom,x.top+x.h);if(q.bottom>lo-14||q.top<c.top+10)s.scrollTop+=q.top-c.top-Math.max(20,(lo-c.top)/3)}
    else if(q.bottom>x.top+x.h-70||q.top<x.top+8)window.scrollBy(0,q.top-x.top-x.h*.3);
  };
  const soon=()=>{clearTimeout(t1);clearTimeout(t2);t1=setTimeout(show,60);t2=setTimeout(show,420)};
  document.addEventListener('focusin',e=>{if(typed(e.target)){fit();soon()}});
  document.addEventListener('focusout',()=>setTimeout(()=>{if(!typed(document.activeElement))fit()},180));
  const moved=()=>{fit();if(typed(document.activeElement))soon()};
  if(v){v.addEventListener('resize',moved);v.addEventListener('scroll',fit)}addEventListener('resize',moved);fit();
}

/* ---------- Checking data that comes from storage or a backup file ---------- */
const str=(v,n=200)=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,n);
const okD=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&key(D(v))===v, okT=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:'', pos=(v,m=1e9)=>Math.max(0,Math.min(m,+v||0)), one=(v,o,d)=>o.includes(v)?v:d;
function sanitize(p){
  if(!p||typeof p!=='object'||Array.isArray(p))return seed(false);
  const used=new Set,id=x=>{let i=safeId(x&&x.id,'');if(!i||used.has(i))i=uid();used.add(i);return i};
  const L=(k,n,f)=>(Array.isArray(p[k])?p[k]:[]).slice(0,n).filter(x=>x&&typeof x==='object').map(x=>({id:id(x),...f(x)}));
  const sub=(a,n,f)=>(Array.isArray(a)?a:[]).slice(0,n).filter(x=>x&&typeof x==='object').map(x=>({id:id(x),...f(x)}));
  const T=now(),dt=v=>okD(v)?v:T,o={v:1,sample:!!p.sample,name:str(p.name,40)};
  o.labels=[0,1,2,3,4,5,6].map(i=>{const l=str(p.labels?.[i],30)||'';return!p.ownLabels&&l===OLD_LABELS[i]?'':l});o.ownLabels=true;
  o.schedule=L('schedule',60,x=>({time:okT(x.time),text:str(x.text)}));
  for(const k of['trackers','habits','reminders'])o[k]=L(k,100,x=>({text:str(x.text)}));
  o.rules=L('rules',60,x=>({cat:one(x.cat,Object.keys(RULECATS),'Mind'),text:str(x.text)}));
  o.routines=L('routines',30,x=>({name:str(x.name,60),color:one(x.color,COLORS,'stone'),steps:sub(x.steps,40,s=>({text:str(s.text),buy:!!s.buy}))}));
  o.products=L('products',200,x=>({name:str(x.name,80),routine:str(x.routine,60),status:one(x.status,STATUS,STATUS[0])}));
  o.tasks=L('tasks',5000,x=>({text:str(x.text),date:dt(x.date),time:okT(x.time),pri:one(x.pri,PRI.map(q=>q[0]),'None'),done:!!x.done}));
  o.lists=L('lists',200,x=>({name:str(x.name,60),date:dt(x.date),items:sub(x.items,200,s=>({text:str(s.text,100),qty:str(s.qty,30),done:!!s.done}))}));
  o.meals=L('meals',4000,x=>({date:dt(x.date),slot:one(x.slot,[...SLOTS,'Extra'],'Extra'),text:str(x.text)}));
  o.expenses=L('expenses',10000,x=>({amount:pos(x.amount),note:str(x.note),date:dt(x.date),cat:one(x.cat,Object.keys(CATS),'Other'),acc:safeId(x.acc,'')}));
  o.bills=L('bills',60,x=>({name:str(x.name,60),cat:one(x.cat,Object.keys(CATS),'Other'),day:Math.max(1,Math.min(31,Math.round(+x.day)||1)),amount:pos(x.amount),acc:safeId(x.acc,'')}));
  o.pages=(Array.isArray(p.pages)?p.pages:[]).slice(0,200).filter(x=>x&&typeof x==='object');   // version 5 notes: kept untouched for going back, never drawn
  const item=x=>({text:str(x.text),done:!!x.done});
  if(Array.isArray(p.checks))o.checks=L('checks',200,x=>({name:str(x.name,60)||'Checklist',items:sub(x.items,300,item)}));
  else{o.checks=o.pages.map(x=>({id:uid(),name:str(x.title,60)||'Notes',items:linesOf(str(x.html,200000)).map(t=>({id:uid(),text:str(t),done:false}))})).filter(x=>x.items.length);if(!o.checks.length)o.checks=seed(false).checks}
  o.accounts=L('accounts',40,x=>({name:str(x.name,40)||'Account',type:one(x.type,Object.keys(ACC_TYPES),'Bank'),opening:Math.max(-1e9,Math.min(1e9,+x.opening||0))}));
  const ids=new Set(o.accounts.map(x=>x.id)),ac=v=>ids.has(v)?v:'';[...o.expenses,...o.bills].forEach(x=>x.acc=ac(x.acc));o.lastAcc=ac(p.lastAcc);
  o.moves=L('moves',5000,x=>({from:ac(x.from),to:ac(x.to),amount:pos(x.amount),date:dt(x.date),note:str(x.note)})).filter(x=>x.from!==x.to&&x.amount);
  o.days={};for(const[k,d]of Object.entries(p.days||{}))if(okD(k)&&d&&typeof d==='object'){const n={done:{}};for(const[i,v]of Object.entries(d.done||{}))if(safeId(i,'')===i&&(v===1||v===-1))n.done[i]=v;if(MOODS.includes(d.mood))n.mood=d.mood;if(+d.energy>=1&&+d.energy<=5)n.energy=+d.energy;if(+d.focus>0)n.focus=pos(d.focus,1440);o.days[k]=n}
  o.paid={};for(const[m,b]of Object.entries(p.paid||{}))if(/^\d{4}-\d{2}$/.test(m)&&b&&typeof b==='object'){o.paid[m]={};for(const[i,v]of Object.entries(b))if(safeId(i,'')===i&&v&&okD(v.d))o.paid[m][i]={d:v.d,a:pos(v.a),acc:ac(v.acc)}}
  o.timer={mins:one(+p.timer?.mins,[25,50,90],50),end:pos(p.timer?.end,9e15),left:pos(p.timer?.left,5400)};
  return o;
}
/* planner part of saved data or a backup; data without one keeps what this device already has */
function fromSaved(p){
  if(p&&typeof p==='object'&&!Array.isArray(p)){
    if(!p.checks){let c=appState.planner;if(!c)try{c=JSON.parse(safeStorageGet(COPY_KEY))}catch{}      // saved by version 5: put checklists and accounts back
      if(c?.checks){const e=new Map((c.expenses||[]).map(x=>[x.id,x.acc])),b=new Map((c.bills||[]).map(x=>[x.id,x.acc])),pd={};for(const[m,o]of Object.entries(p.paid||{})){pd[m]={};for(const[i,v]of Object.entries(o||{}))pd[m][i]={...v,acc:c.paid?.[m]?.[i]?.acc}}
        p={...p,checks:c.checks,accounts:c.accounts,moves:c.moves,lastAcc:c.lastAcc,expenses:(p.expenses||[]).map(x=>({...x,acc:e.get(x.id)})),bills:(p.bills||[]).map(x=>({...x,acc:b.get(x.id)})),paid:pd}}}
    return sanitize(p)}
  if(appState.planner)return sanitize(appState.planner);
  try{return sanitize(JSON.parse(safeStorageGet(COPY_KEY)))}catch{return seed(false)}
}
/* "Merge" when restoring a backup: keep what is here, add what is missing */
function merge(a,b){
  const o=JSON.parse(JSON.stringify(a));if(!b)return o;
  for(const k of Object.keys(o))if(Array.isArray(o[k])&&k!=='labels'){const ids=new Set(o[k].map(x=>x.id)),nm=new Set(o[k].map(x=>JSON.stringify([x.text||x.name||x.title||x.note,x.date,x.time,x.amount,x.slot])));b[k].forEach(x=>{if(!ids.has(x.id)&&!nm.has(JSON.stringify([x.text||x.name||x.title||x.note,x.date,x.time,x.amount,x.slot])))o[k].push(x)})}
  for(const[k,d]of Object.entries(b.days)){const t=o.days[k];o.days[k]=t?{...d,...t,done:{...d.done,...t.done}}:d}
  for(const[m,x]of Object.entries(b.paid))o.paid[m]={...x,...o.paid[m]};
  return sanitize(o);
}

/* ---------- Sample history for the workout side, so the muscle map and bests have something to show ---------- */
function demoIron(){
  const T=now(),c0=new Date().getHours();
  for(let i=24;i>=1;i--){const k=add(T,-i),d=splitDay(k);if(isRest(d)||i%9===5)continue;const f=1-Math.floor(i/7)*.05;
    appState.attendance[k]={status:'attended',checkInTime:'08:30 AM',checkOutTime:'09:35 AM',setsCompleted:sum(d.exercises,e=>e.sets.length),splitTitle:d.title,notes:'',exerciseLog:d.exercises.map(e=>({name:e.name,muscle:e.muscle,setsDone:e.sets.length,totalSets:e.sets.length,maxWeight:Math.round(e.sets[0].weight*f*2)/2}))};
    if(k>=week(T)[0])d.exercises.forEach(e=>e.sets.forEach(q=>q.done=true));
    d.exercises.forEach(e=>{const n=e.name.toLowerCase(),w=Math.round(e.sets[0].weight*f*2)/2,r=+e.sets[0].reps;(appState.exerciseHistory[n]||(appState.exerciseHistory[n]=[])).push({dateStr:k,topWeight:w,topReps:r,volume:Math.round(w*r*e.sets.length)})})}
  const d=splitDay(T);if(!isRest(d)&&c0>=9){d.exercises.slice(0,2).forEach((e,j)=>e.sets.forEach((s,q)=>{if(j===0||q<1)s.done=true}));appState.attendance[T]={status:'attended',checkInTime:'08:30 AM',checkOutTime:'',setsCompleted:0,splitTitle:d.title,notes:'',exerciseLog:[]};appState.attendance[T].exerciseLog=buildExerciseLogSnapshot(d).exerciseLog;appState.attendance[T].setsCompleted=buildExerciseLogSnapshot(d).doneSets}
  for(let i=0;i<14;i++){const h=[7.5,7,8,6.5,7.75,8.25,7.25][i%7];appState.sleepLogs[add(T,-i)]={sleptTime:'10:45 PM',wakeTime:'06:15 AM',diffMins:h*60,hours:h,goal:8};appState.waterLogs[add(T,-i)]=i?7+i%4:Math.min(6,Math.max(1,Math.floor(c0/3)))}
  const e=(n,title,time)=>{const k=add(T,n);(appState.calendarEvents[k]||(appState.calendarEvents[k]=[])).push({id:uid(),title,time,note:''})};
  e(2,'Mock SOC interview','16:00');e(5,'CTF practice night','19:00');e(-3,'Dinner with family','20:00');for(let w=0;w<6;w++)e(7*w+((7-wd(T))%7),'Team meeting','10:00');
  appState.calendarEvents=sanitizeCalendarEvents(appState.calendarEvents);
  const s=(text,times,n)=>({id:uid(),text,pts:10,times,done:n});
  appState.vision=sanitizeVision({goals:[{id:uid(),title:'Land a SOC Analyst role',why:'Start my blue-team career',due:'',steps:[s('Finish CSA certification',1,0),s('Apply to 50 roles',50,18),s('Write up 5 lab projects',5,3)]},{id:uid(),title:'Bench 60 kg',why:'',due:'',steps:[s('Reach 45 kg',1,1),s('Reach 52.5 kg',1,0),s('Reach 60 kg',1,0)]}]});
}
function startFresh(){
  const u=snap(),p=S;for(const k of['tasks','meals','expenses','reminders','products','moves','pages'])p[k]=[];p.checks.forEach(c=>c.items.forEach(x=>x.done=false));p.days={};p.paid={};p.lists=[{id:uid(),name:rel0(now()),date:now(),items:[]}];p.sample=false;
  Object.assign(appState,{attendance:{},exerciseHistory:{},sleepLogs:{},sleepingSince:'',waterLogs:{},calendarEvents:{},vision:{v:1,goals:[]}});appState.days.forEach(d=>d.exercises.forEach(e=>e.sets.forEach(s=>s.done=false)));
  save();renderAll();toast('Ready for you',back(u));
}

/* ---------- Start: called once from initApp(), after saved data is loaded ---------- */
function boot(existing){
  const raw=safeStorageGet(STORAGE_KEY);if(existing&&raw&&!raw.includes('"checks":')&&!safeStorageGet(BEFORE_KEY))safeStorageSet(BEFORE_KEY,raw);   // untouched copy of the data from before this version
  if(!appState.planner){const demo=SAMPLE_DATA&&!existing;appState.planner=seed(demo);if(!existing){appState.setsWeekKey=getLocalMondayWeekKey();appState.activeView='today'}if(demo){demoIron();appState.tourCompleted=true}}
  S=appState.planner;lastKnownPointsLevel=computePointsProgress().current.level;setTimeout(save,0);   // keep new ids stable from the first visit
  pop=document.createElement('div');pop.id='plPop';pop.className='pl';pop.setAttribute('role','dialog');pop.hidden=true;document.body.append(pop);
  setInterval(tickFocus,500);
  setInterval(()=>{if(appState.activeView==='today'&&!document.hidden&&document.activeElement?.tagName!=='INPUT'&&pop.hidden)render()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&appState.activeView==='today'&&document.activeElement?.tagName!=='INPUT'&&pop.hidden)render()});   // greeting and times are right as soon as the app is reopened
  let seen=now();setInterval(()=>{const k=now();if(k!==seen){if(ui.date===seen)ui.date=k;if(ui.month===addM(seen,0))ui.month=addM(k,0);seen=k;if(document.activeElement?.tagName!=='INPUT')render()}},5000);
  setTimeout(()=>{if(!document.getElementById('bodyPanel')?.firstChild){bodyPanel();logger()}},1200);   // ready before Workout is first opened
  fitKeyboard();matchMedia('(max-width:1000px)').addEventListener('change',()=>render());
  document.addEventListener('click',e=>{
    const el=e.target.closest('.pl [data-a]');
    if(!pop.hidden&&!pop.contains(e.target)){const same=el&&el===anchor;closePop();if(same||!el)return}
    if(el){S=appState.planner;A[el.dataset.a]?.(el,el.dataset)}
  });
  document.addEventListener('submit',e=>{const f=e.target.dataset.f;if(f&&e.target.closest('.pl')){e.preventDefault();S=appState.planner;SUB[f]?.(e.target)}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){const a=anchor;closePop();a?.isConnected&&a.focus()}});
  document.addEventListener('input',e=>{const t=e.target;if(!t.closest?.('.pl'))return;t.classList.remove('bad');
    if(t.id&&!pop.contains(t)){F[t.id]=t.value;if(t.id==='qa'){ui.flip={};$('#qpv').innerHTML=preview()}}});
}
/* The rest timer sits in the Workout page and only docks above the tabs while it is counting */
function placeRest(){const b=document.getElementById('restTimerBar'),slot=document.getElementById('restSlot'),dock=document.getElementById('bottomChromeDock');if(!b||!slot)return;
  const live=restTimerState.running||restTimerState.secondsLeft<restTimerState.defaultSeconds;const to=live?dock:slot;if(b.parentElement!==to)live?dock.prepend(b):slot.append(b)}
return{version:6,readCsv,moneyCsv,bal,fromSaved,boot,guideFigure,placeRest,render,dietWater,changed,sanitize,merge,go,parseLine,_ui:ui};
})();
