/* IRON CLAN: planner layer
   Adds the Today and Plan screens, the muscle map and the one-line set logger.
   Planner data lives inside the app's own state (appState.planner), so it is saved,
   backed up, restored and undone together with workouts, sleep and nutrition.
   Loaded before the main script; ICPlanner.boot() is called from initApp(). */
window.ICPlanner = (function () {
'use strict';
/* ---------- 1. Your details: edit names and starter lists here ---------- */
const SAMPLE_DATA = false;                            // true fills a brand-new install with example entries
const COPY_KEY = 'ironclan_planner_v5', BEFORE_KEY = 'ironclan_before_v5';
const PLAN_TABS = ['Week','Tasks','Groceries','Self-care','Notebook','Rules','Money'];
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
const inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');

/* ---------- 3. Small helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let _n=0;const uid=()=>Date.now().toString(36)+(_n++).toString(36)+Math.random().toString(36).slice(2,5);
const sum=(a,f)=>a.reduce((t,x)=>t+(+f(x)||0),0), pct=(a,b)=>b?Math.round(a/b*100):0;
const byTime=(a,b)=>(a.time||'99').localeCompare(b.time||'99');
const col=c=>`--c:var(--${esc(c)})`;

/* ---------- 4. Sample data, dated around the day you first open the app ---------- */
const LABELS=['Office day','Client calls','Shoot day','Edit day','Build day','Home day','Rest day'];
/* full=true adds example entries; otherwise only your routine and lists */
function seed(full){
  const T=now(), hr=new Date().getHours()*60+new Date().getMinutes();
  const chance=(s,p)=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return((h^h>>>15)>>>0)%1000/1000<p};
  const L=(a,f)=>a.map((x,i)=>({id:uid(),...f(x,i)}));
  const s={v:1,sample:!!full,name:'',labels:[...LABELS],days:{},paid:{},timer:{mins:50,end:0,left:0}};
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
  s.pages=[{id:uid(),title:'Content ideas',date:T,html:'<h2>Short security explainers</h2><ul><li>What a SOC analyst does in the first hour</li><li>How to read a phishing email header</li><li>My home lab on one laptop</li></ul><p>Keep each one under 45 seconds.</p>',strokes:[]},{id:uid(),title:'Reel hooks to test',date:add(T,-2),html:'<ul><li>This alert looked harmless. It was not.</li><li>Three logs I check first</li><li>I built a mini SOC at home</li></ul>',strokes:[]}];
  const x=[[0,240,'Vegetables','Groceries'],[1,1100,'Weekly fuel','Fuel'],[2,860,'Dinner out','Fun'],[3,1480,'Weekly groceries','Groceries'],[5,199,'Music subscription','Bills & subscriptions'],[7,1299,'Cotton shirt','Clothes'],[9,1620,'Weekly groceries','Groceries'],[11,450,'Movie','Fun'],[13,1000,'Fuel top-up','Fuel'],[15,2500,'Card payment','Loans & cards'],[17,1390,'Weekly groceries','Groceries'],[20,350,'Haircut','Other'],[22,720,'Lunch with friends','Fun'],[24,1550,'Weekly groceries','Groceries'],[27,1000,'Fuel','Fuel']];
  s.expenses=[];for(const o of[0,30])x.forEach(a=>s.expenses.push({id:uid(),date:add(T,-a[0]-o),amount:a[1]+(o?60:0),note:a[2],cat:a[3]}));
  s.bills=L([['Rent','Rent',1,25000],['Electricity','Bills & subscriptions',5,2300],['Phone + Wi-Fi','Bills & subscriptions',10,1200],['Gym','Other',3,2000]],b=>({name:b[0],cat:b[1],day:b[2],amount:b[3]}));
  for(const m of[addM(T,-1),addM(T,0)]){const k=m.slice(0,7);s.paid[k]={};s.bills.forEach(b=>{const due=`${k}-${p2(b.day)}`;if(due<T&&!(k===T.slice(0,7)&&b.name==='Phone + Wi-Fi'))s.paid[k][b.id]={d:due,a:b.amount}})}
  const steps=s.routines.flatMap(r=>r.steps);
  for(let i=0;i<=35;i++){const k=add(T,-i),done={};
    [...s.schedule,...s.trackers,...steps].forEach(o=>{if(i?chance(k+o.text+o.time,.8):o.time?hr>=(+o.time.slice(0,2))*60+30&&o.text!=='Calls':chance(o.text,.55))done[o.id]=1});
    [...s.habits,...s.rules].forEach((o,j)=>{if(i?chance(k+o.text,.9)||i<3+j:chance(o.text+'z',.5))done[o.id]=1});
    s.days[k]={done,mood:MOODS[i%3===0?3:i%3===1?4:2],energy:3+i%3}}
  if(!full){for(const k of['tasks','meals','expenses','reminders','products'])s[k]=[];s.days={};s.paid={};s.lists=[{id:uid(),name:rel0(T),date:T,items:[]}];s.pages.forEach(p=>p.html='')}
  return s;
}
function rel0(k){return `${d3(k)}, ${md(k)}`}

/* ---------- State ---------- */
let S=null,pop=null,F={};                               // F keeps half-typed text across redraws
const ui={tab:'Week',date:now(),month:addM(now(),0),care:'Routine',money:'Month',pri:'None',ecat:'Groceries',rcat:'Mind',span:'Today',hist:'Personal bests',mus:null,list:null,page:null,tool:'Type',ink:null,all:false,flip:{}};

const dd=k=>S.days[k]||(S.days[k]={done:{}});
const isDone=(k,id)=>S.days[k]?.done[id]===1;
const DAILY=['schedule','trackers','habits','steps','rules'];
function arr(k){const[n,o]=k.split(':');return n==='steps'?(S.routines.find(r=>r.id===o)||{steps:[]}).steps:n==='items'?(S.lists.find(r=>r.id===o)||{items:[]}).items:S[n]}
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
const strip=()=>`<div class="strip">${week(ui.date).map((k,i)=>`<button class="day ${k===now()?'today':''} ${k===ui.date&&k!==now()?'sel':''}" data-a="day" data-d="${k}" aria-label="${full(k)}, ${stats(k).p}% done"><span class="soft">${d3(k)}</span>${ring(stats(k).p)}<b>${D(k).getDate()}</b><span class="lb">${esc(S.labels[i])}</span></button>`).join('')}</div>`;
const tIn=(id,v)=>{const[h,m]=(v||'').split(':');return`<span class="time"><input class="in" id="${id}" inputmode="numeric" placeholder="10:30" autocomplete="off" aria-label="Time" value="${v?`${h%12||12}:${m}`:''}"><select class="in" id="${id}_ap" aria-label="AM or PM"><option>AM</option><option ${+h>=12?'selected':''}>PM</option></select></span>`};
/* returns "HH:MM", "" when empty, or null when it is not a time */
function tRead(id){const s=$('#'+id).value.trim();if(!s)return'';const m=s.match(/^(\d{1,2})(?:[:. ]?(\d{2}))?$/);let h=m&&+m[1],n=m&&+(m[2]||0);if(!m||h>23||n>59){$('#'+id).classList.add('bad');$('#'+id).focus();return null}
  if(h<=12&&h>0)h=h%12+($(`#${id}_ap`).value==='PM'?12:0);return`${p2(h)}:${p2(n)}`}
const sdots=(id,ks)=>`<span class="sd">${ks.map(k=>`<i class="${isDone(k,id)?'on':''} ${k===now()?'now':''}"></i>`).join('')}</span>`;


/* ---------- Screens ---------- */
const V={};
const greet=()=>{const h=new Date().getHours();return h<12?'Good morning':h<17?'Good afternoon':'Good evening'};
const pc=p=>PRI.find(x=>x[0]===p)?.[1]||'stone';
const tmeta=x=>`${x.pri&&x.pri!=='None'?dot(pc(x.pri)):''}${tm(x.time)}`;
V.Tasks=()=>{
  const k=ui.date,T=now(),late=S.tasks.filter(x=>!x.done&&x.date<T).sort((a,b)=>a.date.localeCompare(b.date)),nx=S.tasks.filter(x=>x.date>T&&x.date<=add(T,7)).sort((a,b)=>a.date.localeCompare(b.date)||byTime(a,b)),L=on('tasks',k);
  const head=`<div class="bar">${nav('day',full(k),'h1')}${jump()}<span class="sp"></span>${plus('tasks',k,'Add a task','k')}</div>`;
  const hint=`<p class="hint">Tap a circle to tick. The dots button edits, moves, copies or deletes anything.</p>`;
  return head+`<div class="g g2"><section class="card"><div class="hd"><h2>${k===T?'Today’s agenda':day(k)+'’s agenda'}</h2><span class="sp"></span><span class="soft">${L.filter(x=>x.done).length} of ${L.length} done</span></div>
   <form data-f="task"><div class="frow"><input class="in" id="tk" placeholder="What needs doing?" aria-label="Task" autocomplete="off">${tIn('tkt')}</div>${pick('pri',PRI)}<button class="btn wide" style="margin:14px 0 10px">Add task</button></form>
   ${ul(L.map(x=>row('tasks',x,k,{meta:tmeta(x)})),'Nothing planned yet. Add a task above.')}</section>
   <div class="stackv"><section class="card"><div class="hd"><h2>Carried over</h2><span class="sp"></span>${late.length?'<button class="out" data-a="allToday">Move all to today</button>':''}</div>${ul(late.map(x=>`<li class="row">${ck('tasks',x)}<span class="t">${esc(x.text)}<br><span class="soft sm">${rel(x.date)}</span></span><button class="out" data-a="toToday" data-id="${x.id}">Today</button>${dots('tasks',x.id)}</li>`),'Nothing left behind.')}</section>
   <section class="card"><div class="hd"><h2>Next 7 days</h2></div>${ul(nx.map(x=>row('tasks',x,x.date,{meta:`${rel(x.date)}${x.time?' · '+tm(x.time):''}`})),'Nothing scheduled ahead.')}</section></div></div>`+hint;
};
V.Groceries=()=>{
  const L=S.lists.find(l=>l.id===ui.list)||S.lists[0],k=ui.date,g=l=>l.items.filter(x=>x.done).length;
  return`<div class="g side"><section class="card"><div class="hd"><h2>Lists</h2><span class="sp"></span><button class="ic" data-a="newList" aria-label="Start a new list">+</button></div><div class="tiles">${S.lists.map(l=>`<div class="tw"><button class="tile ${l===L?'on':''}" data-a="set" data-n="list" data-v="${l.id}">${esc(l.name)}<span class="soft sm">got ${g(l)}/${l.items.length}</span></button>${dots('lists',l.id)}</div>`).join('')||'<p class="empty">Start a list with +.</p>'}</div></section>
  <section class="card">${L?`<div class="hd"><h2>${esc(L.name)}</h2><span class="sp"></span><span class="soft">got ${g(L)}/${L.items.length}</span></div><form data-f="item" class="frow"><input class="in" id="gi" placeholder="Add item" aria-label="Add item" autocomplete="off"><input class="in" id="gq" placeholder="Qty" aria-label="Quantity" style="width:92px;flex:none" autocomplete="off"><button class="btn">Add</button></form>
   ${(st=>st.length?`<div class="pills" style="align-items:center;margin-bottom:8px"><span class="soft sm">Staples</span>${st.map(s=>`<button class="out" data-a="staple" data-v="${s}">+ ${s}</button>`).join('')}</div>`:'')(STAPLES.filter(s=>!L.items.some(i=>i.text.toLowerCase()===s.toLowerCase())))}${ul(L.items.map(x=>row('items:'+L.id,x,'',{meta:esc(x.qty)})),'Nothing on this list yet.')}`:'<p class="empty">No list yet. Tap + to start one.</p>'}</section></div>
  ${!SHOW_MEALS?'':`<section class="card"><div class="hd"><h2>Meals this week</h2><span class="soft sm">Vegetarian, high protein</span><span class="sp"></span><div class="bar">${nav('week',range(k))}${jump('This week')}<button class="out" data-a="copyWeek">Copy last week</button></div></div>
  <div class="meals">${week(k).map(d=>{const M=S.meals.filter(x=>x.date===d),card=x=>`<button class="meal" data-a="menu" data-k="meals" data-id="${x.id}"><small>${esc(x.slot)}</small>${esc(x.text)}</button>`;return`<div class="mc"><div class="dh ${d===now()?'now':''}"><b>${D(d).getDate()}</b><span class="soft">${d3(d)}</span></div>${SLOTS.map(s=>M.filter(x=>x.slot===s).map(card).join('')||`<button class="meal no" data-a="add" data-k="meals" data-d="${d}" data-v="${s}"><small>${s}</small>Tap to plan</button>`).join('')}${M.filter(x=>!SLOTS.includes(x.slot)).map(card).join('')}<button class="link" data-a="add" data-k="meals" data-d="${d}" data-v="Extra">+ Meal</button></div>`}).join('')}</div></section>`}`;
};
V['Self-care']=()=>{
  const k=ui.date,sw=`<div style="text-align:center">${seg('care',['Routine','Products'])}</div>`;
  if(ui.care==='Products')return sw+`<div class="bar"><h1>My products</h1><span class="sp"></span>${plus('products','','Add a product','k')}</div><div class="g g3">${S.products.map(p=>`<section class="card"><div class="hd" style="margin:0;flex-wrap:nowrap"><h2 style="flex:1">${esc(p.name)}</h2>${dots('products',p.id)}</div><p class="soft" style="margin-bottom:16px">${esc(p.routine)}</p><button class="out" data-a="status" data-id="${p.id}" aria-label="Change status, now ${p.status}">${dot({'In stock':'sage','Running low':'terracotta','To buy':'red'}[p.status])} ${p.status}</button></section>`).join('')||'<p class="empty">No products yet. Add what you own with +.</p>'}</div>`;
  return sw+`<div class="bar"><h1>${full(k)}</h1><span class="soft">${esc(S.labels[wd(k)])}</span><button class="out" data-a="rename">Rename day</button><span class="sp"></span>${nav('week',range(k))}${jump()}</div>${strip()}
  <div class="g g3">${S.routines.map(r=>`<section class="card"><div class="hd" style="flex-wrap:nowrap">${dot(r.color)}<h2>${esc(r.name)}</h2><span class="sp"></span><span class="soft">${r.steps.filter(x=>isDone(k,x.id)).length}/${r.steps.length}</span>${dots('routines',r.id)}</div>${pb(pct(r.steps.filter(x=>isDone(k,x.id)).length,r.steps.length),r.color)}${ul(r.steps.map(x=>row('steps:'+r.id,x,k,{meta:x.buy?'<span class="tag">To buy</span>':''})),'No steps yet.')}<button class="link" data-a="add" data-k="steps:${r.id}">+ Add step</button></section>`).join('')}<button class="card link" style="text-align:center" data-a="add" data-k="routines">+ Add routine</button></div>`;
};
const plain=h=>{const d=new DOMParser().parseFromString(String(h).replace(/<\/(p|div|li|h\d)>|<br>/g,' $&'),'text/html');return d.body.textContent.trim()};
V.Notebook=()=>{
  const P=S.pages.find(p=>p.id===ui.page)||S.pages[0];ui.page=P?.id;
  const b=(a,v,l,t)=>`<button data-a="${a}" data-v="${v}" title="${t||l}" aria-label="${t||l}" ${a==='tool'?`aria-pressed="${ui.tool===v}"`:''}>${l}</button>`;
  return`<div class="g side"><section class="card"><div class="hd"><h2>Pages</h2><span class="sp"></span><button class="ic" data-a="newPage" aria-label="New page">+</button></div><div class="tiles">${S.pages.map(p=>`<div class="tw"><button class="tile ${p===P?'on':''}" data-a="set" data-n="page" data-v="${p.id}"><span data-pt="${p.id}">${esc(p.title)||'Untitled'}</span><span class="soft sm">${rel(p.date)}</span><span class="soft sm" data-pv="${p.id}" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(plain(p.html).slice(0,60))||'Empty page'}</span></button>${dots('pages',p.id)}</div>`).join('')}</div></section>
  <div class="stackv">${P?`<section class="card tools">${['Type','Pencil','Marker','Eraser'].map(t=>b('tool',t,t)).join('')}<hr>${b('fmt','h1','H1','Large heading')}${b('fmt','h2','H2','Small heading')}${b('fmt','p','Aa','Normal text')}${b('cmd','bold','<b>B</b>','Bold')}${b('cmd','italic','<i>I</i>','Italic')}${b('cmd','underline','<u>U</u>','Underline')}${b('cmd','strikeThrough','<s>S</s>','Strike')}${b('cmd','insertUnorderedList','• List','Bulleted list')}${b('cmd','insertOrderedList','1. List','Numbered list')}<button data-a="colour" aria-label="Text or pen colour">${dot(ui.ink||'ink')}</button><hr>${b('undo','undo','↶','Undo')}${b('undo','redo','↷','Redo')}</section>
  <section class="card paper" id="paper"><input class="ptitle" id="pt" placeholder="Untitled" aria-label="Page title" value="${esc(P.title)}"><div id="ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Page text">${P.html}</div><canvas id="cv" class="${ui.tool==='Type'?'':'draw'}"></canvas></section>`:'<p class="empty">No pages yet. Tap + to start one.</p>'}</div></div>`;
};
V.Rules=()=>{
  const T=now();
  return`<div><div class="bar"><h1 style="font-size:34px;font-weight:600">My rules</h1></div><p class="soft">Tap to mark kept today.</p></div><div class="rules">${S.rules.map(r=>{const o=isDone(T,r.id),n=streak(r.id);return`<section class="card rule"><div class="bar"><span class="cat">${dot(RULECATS[r.cat]||'stone')}${esc(r.cat)}</span><span class="sp"></span>${dots('rules',r.id)}</div><h2>${esc(r.text)}</h2>${sdots(r.id,week(T))}<div class="bar"><button class="out" data-a="tick" data-k="rules" data-id="${r.id}" data-d="${T}" aria-pressed="${o}">${o?'✓ Kept today':'Kept today'}</button><span class="sp"></span><span class="soft">${n} day${n===1?'':'s'} in a row</span></div></section>`}).join('')}
  <section class="card rule"><h2 style="flex:none;font-size:19px">Add a rule</h2><form data-f="rule" class="stackv" style="gap:14px"><input class="in" id="ru" placeholder="Write it short" aria-label="Rule" autocomplete="off">${pick('rcat',Object.entries(RULECATS))}<div><button class="btn">Add</button></div></form></section></div>`;
};
V.Money=()=>{
  const wkv=ui.money==='Week',a=wkv?week(ui.date)[0]:ui.month,b=wkv?week(ui.date)[6]:add(addM(ui.month,1),-1),X=spent(a,b),tot=sum(X,x=>x.amount),m=(wkv?ui.date:ui.month).slice(0,7),pd=S.paid[m]||{};
  const by=Object.entries(CATS).map(([n,c])=>[n,sum(X.filter(x=>x.cat===n),x=>x.amount),c]).filter(x=>x[1]).sort((p,q)=>q[1]-p[1]);
  const E=S.expenses.filter(e=>e.date>=a&&e.date<=b).sort((p,q)=>q.date.localeCompare(p.date)),B=[...S.bills].sort((p,q)=>p.day-q.day),paid=sum(Object.entries(pd).filter(([id])=>S.bills.some(x=>x.id===id)),x=>x[1].a),left=sum(B.filter(x=>!pd[x.id]),x=>x.amount);
  const cur=wkv?a===week(now())[0]:ui.month===addM(now(),0);
  return`<div class="bar">${seg('money',['Month','Week'])}${wkv?nav('week',range(ui.date),'h1'):nav('month',mt(ui.month),'h1')}${jump(wkv?'This week':'This month')}</div>
  <section class="card mtop"><div><h2 class="soft">Spent ${cur?(wkv?'this week':'this month'):wkv?range(ui.date):'in '+mt(ui.month)}</h2><div class="big x">${inr(tot)}</div><p class="soft sm">Includes bills you have ticked as paid.</p></div>
  <div>${by.length?`<div class="stats">${by.slice(0,4).map(([n,v,c])=>`<div class="stat"><span class="soft sm">${dot(c)} ${esc(n)}</span><span class="big">${inr(v)}</span></div>`).join('')}</div>`:''}${stk(by)}<div class="lg" style="margin-top:12px">${by.map(([n,v,c])=>`<span>${dot(c)}${esc(n)} ${pct(v,tot)}%</span>`).join('')||'Nothing spent yet.'}</div></div></section>
  <div class="g g3"><section class="card"><div class="hd"><h2>Spending</h2></div><form data-f="expense"><div class="frow"><input class="in" id="xa" inputmode="decimal" placeholder="₹ Amount" aria-label="Amount" autocomplete="off"><input class="in" id="xd" type="date" aria-label="Date" value="${now()}"></div><div class="frow"><input class="in" id="xn" placeholder="What for (optional)" aria-label="What for" autocomplete="off"></div>${pick('ecat',Object.entries(CATS))}<button class="btn wide" style="margin:14px 0 10px">Add expense</button></form>
   ${ul((ui.allx?E:E.slice(0,7)).map(x=>`<li class="row">${dot(CATS[x.cat]||'stone')}<span class="t">${esc(x.note||x.cat)}<br><span class="soft sm">${rel(x.date)}</span></span><span>${inr(x.amount)}</span>${dots('expenses',x.id)}</li>`),'No expenses here yet.')}${E.length>7?`<button class="link" data-a="allx">${ui.allx?'Show fewer':`Show all ${E.length}`}</button>`:''}</section>
  <section class="card"><div class="hd"><h2>Monthly bills</h2><span class="sp"></span>${plus('bills','','Add a bill')}</div><div class="pair"><div><span class="soft sm">Paid</span><span class="big">${inr(paid)}</span></div><div><span class="soft sm">Left</span><span class="big">${inr(left)}</span></div></div>${ul(B.map(x=>`<li class="row ${pd[x.id]?'done':''}">${ck('bills',x,m,pd[x.id])}<span class="t">${esc(x.name)}<br><span class="soft sm">${dot(CATS[x.cat]||'stone')} Due ${md(due(x,m))}</span></span><span>${inr(x.amount)}</span>${dots('bills',x.id,m)}</li>`),'No bills yet.')}</section>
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
const GUESS=[[/grocer|vegetable|milk|fruit/i,'Groceries'],[/rent/i,'Rent'],[/petrol|fuel|diesel/i,'Fuel'],[/bill|recharge|subscription|wifi|wi-fi|electric/i,'Bills & subscriptions'],[/emi|loan|card/i,'Loans & cards'],[/shirt|shoe|cloth|jeans/i,'Clothes'],[/movie|lunch|dinner|snack|coffee|game|trip/i,'Fun']];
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
    else if(x.k==='expense')S.expenses.push({id:uid(),amount:x.amount,note:x.text,date:now(),cat:x.cat});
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
function waterCard(){
  const g=+appState.waterLogs[now()]||0,p=Math.min(100,g/WATER_GOAL*100);
  return`<section class="card a3 wc"><button class="glass" data-a="water" data-v="1" aria-label="Add a glass of water"><span class="fill" style="height:${Math.max(p?6:0,p*.9)}%"><i></i></span></button><div><span class="soft">Water</span><div class="big mid">${+(g*.25).toFixed(2)}<small> L</small></div><p class="soft sm">of ${WATER_GOAL*.25} L</p><div class="mini"><button class="ic" data-a="water" data-v="-1" aria-label="Remove a glass">−</button><button class="ic" data-a="water" data-v="1" aria-label="Add a glass">+</button></div></div></section>`;
}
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
const who=()=>S.name||String(appState.membership?.memberName||'').trim().split(/\s+/)[0].slice(0,40);
V.Today=()=>{
  const k=now(),s=stats(k),y=S.days[k]||{done:{}},T=k,G=(appState.vision?.goals||[]).filter(g=>!visionGoalStats(g).complete).slice(0,3),pts=computePointsProgress(),sl=appState.sleepLogs?.[T],next=[];
  for(let i=1;i<=7;i++){const d=add(T,i);dayItems(d).filter(x=>!x.wo).forEach(x=>next.push([d,x]))}
  return`<div class="first"><div class="greet"><p>${esc(S.labels[wd(k)])}${who()?' <button class="link" data-a="name" aria-label="Change your name">· Edit name</button>':''}</p><h1>${greet()}${who()?', '+esc(who()):''}</h1>${who()?'':'<button class="link addname" data-a="name">Add your name</button>'}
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
V.Week=()=>{const T=now();return`<div class="bar">${nav('week',range(ui.date),'h1')}${jump('This week')}</div><div class="wk board">${week(ui.date).map((d,i)=>`<section class="col ${d===T?'now':''}"><div class="dh"><span>${d3(d)}</span><b>${D(d).getDate()}</b><span class="sp"></span><button class="dots" data-a="add" data-k="tasks" data-d="${d}" aria-label="Add on ${d3(d)}">+</button></div><p class="soft sm">${esc(S.labels[i])}</p>${dayItems(d).map(x=>x.wo?`<button class="it wok ${x.done?'done':''}" ${x.day?`data-a="openDay" data-id="${x.day}"`:'disabled'}><span class="t">${esc(x.text)}</span><small>${x.sub}</small></button>`:`<div class="it ${x.done?'done':''}">${x.box}<span class="t">${esc(x.text)}${x.time?`<small>${tm(x.time)}</small>`:''}</span>${x.menu}</div>`).join('')}</section>`).join('')}</div><p class="hint">Tasks, calendar events, bills and your workout split in one week.</p>`};

/* ---------- Popovers and forms ---------- */
let anchor=null;
function openPop(el,html,menu){
  const r=(el&&el.isConnected?el:document.body).getBoundingClientRect();anchor=el;
  pop.className=menu?'pl menu':'pl';pop.innerHTML=html;pop.hidden=false;pop.style.left=pop.style.top='0';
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
  pages:['page',{title:'Title'}], rules:['rule',{text:'Rule',cat:['Category',Object.keys(RULECATS)]}],
  expenses:['expense',{amount:'Amount in ₹',note:'What for (optional)',date:'Date',cat:['Category',Object.keys(CATS)]}], bills:['bill',{name:'Name',amount:'Amount in ₹',day:'Due day of the month (1–31)',cat:['Category',Object.keys(CATS)]}]
};
const NUM={amount:1,min:1,day:1}, NEED={text:1,name:1,amount:1,date:1,day:1};
let form=null;
function openForm(el,k,x,{id,only,pre='',title}={}){
  const[label,fs]=FORM[k.split(':')[0]],keys=only||Object.keys(fs);form={k,id,x,keys};
  const f=keys.map(n=>{const d=fs[n],v=x[n]??'';
    if(Array.isArray(d)){let o=typeof d[1]==='function'?d[1]():d[1];if(v&&!o.includes(v))o=[v,...o];return`<label>${d[0]}<select class="in" id="f_${n}">${o.map(q=>`<option ${q===v?'selected':''} value="${esc(q)}">${esc(n==='color'?q[0].toUpperCase()+q.slice(1):q)}</option>`).join('')}</select></label>`}
    if(n==='time')return`<div class="fl">${d}<br>${tIn('f_time',v)}</div>`;
    if(n==='buy'||n==='done')return`<label style="display:flex;gap:10px;align-items:center;color:var(--ink);font-size:15px"><input type="checkbox" id="f_${n}" ${v?'checked':''} style="width:20px;height:20px;accent-color:var(--sage)">${d}</label>`;
    return`<label>${d}<input class="in" id="f_${n}" ${n==='date'?'type="date"':NUM[n]?'inputmode="decimal"':''} autocomplete="off" value="${esc(v)}"></label>`}).join('');
  openPop(el,`<h3>${title||(id?'Edit ':'Add ')+label}</h3>${pre}<form data-f="form">${f}<div class="act"><button type="button" class="out" data-a="close">Cancel</button><button class="btn">${id?'Save':'Add'}</button></div></form>`);
}
const num=s=>parseFloat(String(s).replace(/[₹,\s]/g,''));
const bad=id=>{const e=$('#'+id);e.classList.add('bad');e.focus()};
function submitForm(){
  const{k,id,x,keys}=form,o={};
  for(const n of keys){const e=$('#f_'+n);if(n==='time'){const t=tRead('f_time');if(t===null)return;o.time=t;continue}
    let v=e.type==='checkbox'?e.checked:e.value.trim();
    if(NUM[n]){v=num(v);if(!(v>0)||n==='day'&&v>31){if(n==='min'&&!e.value.trim())v=0;else return bad('f_'+n)}if(n==='day')v=Math.round(v)}
    if(NEED[n]&&!v)return bad('f_'+n);o[n]=v}
  if(id){const it=find(k,id);if(!it)return closePop();const old=it.name;Object.assign(it,o);
    if(k==='routines'&&o.name)S.products.forEach(p=>{if(p.routine===old)p.routine=o.name})}
  else arr(k).push({id:uid(),...(k==='routines'?{steps:[]}:{}),...x,...o});
  closePop();done();
}
const DATED=['tasks','meals','expenses'];
function blank(k,d,v){const T=now();return{schedule:{},tasks:{date:d||T,pri:'None'},meals:{date:d||T,slot:v||'Extra'},products:{routine:S.routines[0]?.name||'',status:'In stock'},rules:{cat:'Mind'},expenses:{date:T,cat:'Other'},bills:{cat:'Bills & subscriptions'},routines:{color:'blue'}}[k]||{}}
/* ---------- What each button does ---------- */
const A={
  tab(e,d){go(d.v)},
  name(e){openPop(e,`<h3>Your name</h3><form data-f="name"><label>Shown on the Today screen<input class="in" id="nm" maxlength="40" value="${esc(who())}" autocomplete="given-name"></label><div class="act"><button type="button" class="out" data-a="close">Cancel</button><button class="btn">Save</button></div></form>`)},
  mus(e,d){ui.mus=ui.mus===d.id?null:d.id;render()},
  view(e,d){switchMainView(d.v);scrollTo(0,0)},
  train(){const d=splitDay(now());if(d)appState.activeDayId=d.id;switchMainView('workout');renderDayTabs();scrollTo(0,0)},
  openDay(e,d){appState.activeDayId=d.id;switchMainView('workout');renderDayTabs();scrollTo(0,0)},
  checkin(){handleTodayClockCheckInAction();render()},
  rank(){openModal('pointsModal')},
  water(e,d){own=true;adjustWaterGlasses(+d.v);own=false;render()},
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
  set(e,d){ui[d.n]=d.v;if(d.n==='page')flush();if(d.n==='money'&&d.v==='Month')ui.month=addM(ui.date,0);render()},
  nav(e,d){const s=+d.s;if(d.u==='month')ui.month=addM(ui.month,s);else ui.date=add(ui.date,d.u==='week'?7*s:s);if(d.u==='month')ui.date=ui.month===addM(now(),0)?now():ui.month;render()},
  today(){ui.date=now();ui.month=addM(ui.date,0);render()},
  day(e,d){ui.date=d.d;render()},
  tick(e,{k,id,d}){const n=k.split(':')[0];let rem=null;
    if(DAILY.includes(n)){const o=dd(d).done;o[id]===1?delete o[id]:o[id]=1}
    else if(n==='bills'){const o=S.paid[d]||(S.paid[d]={});o[id]?delete o[id]:o[id]={d:now(),a:find(k,id).amount}}
    else if(n==='reminders'){const u=JSON.stringify(S);S.reminders=S.reminders.filter(x=>x.id!==id);rem=u}
    else{const x=find(k,id);x.done=!x.done}
    done();if(rem)toast('Reminder done',rem)},
  feel(e,d){const y=dd(ui.date);y[d.n]=String(y[d.n])===d.v?null:d.v;done()},
  add(e,{k,d,v}){openForm(e,k,blank(k,d,v))},
  menu(e,{k,id,d}){if(!find(k,id))return;const n=k.split(':')[0],x=find(k,id),q=`data-k="${k}" data-id="${id}" data-d="${d||''}"`,ord=!DATED.includes(n)&&n!=='schedule'&&n!=='bills';
    openPop(e,`<button data-a="edit" ${q}>Edit</button>${n==='steps'?`<button data-a="skip" ${q}>${S.days[d]?.done[id]===-1?'Unskip':'Skip this day'}</button>`:''}${ord?`<button data-a="shift" data-s="-1" ${q}>Move up</button><button data-a="shift" data-s="1" ${q}>Move down</button>`:`<button data-a="move" ${q}>Move</button>`}<button data-a="copy" ${q}>Copy</button><button data-a="del" ${q} style="color:var(--red)">Delete</button>`,true)},
  edit(e,{k,id}){const a=anchor;openForm(a,k,find(k,id),{id})},
  move(e,{k,id}){const n=k.split(':')[0];openForm(anchor,k,find(k,id),{id,only:[n==='schedule'?'time':n==='bills'?'day':'date'],title:'Move to'})},
  shift(e,{k,id,s}){const a=arr(k),i=a.findIndex(x=>x.id===id),j=i+ +s;if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];closePop();done()},
  copy(e,{k,id}){const a=arr(k),i=a.findIndex(x=>x.id===id),c=JSON.parse(JSON.stringify(a[i]));c.id=uid();if('done'in c)c.done=false;for(const l of['steps','items'])if(Array.isArray(c[l]))c[l].forEach(x=>x.id=uid());if(c.title)c.title+=' copy';if(['lists','routines'].includes(k))c.name+=' copy';a.splice(i+1,0,c);closePop();done();toast('Copied')},
  del(e,{k,id}){const u=JSON.stringify(S),a=arr(k);a.splice(a.findIndex(x=>x.id===id),1);closePop();done();toast('Deleted',u)},
  skip(e,{id,d}){const o=dd(d).done;o[id]===-1?delete o[id]:o[id]=-1;closePop();done()},
  close:closePop,
  toToday(e,d){find('tasks',d.id).date=now();done()},
  allToday(){const T=now(),u=JSON.stringify(S);S.tasks.forEach(x=>{if(!x.done&&x.date<T)x.date=T});done();toast('Moved to today',u)},
  newList(){const l={id:uid(),name:rel0(now()),date:now(),items:[]};S.lists.unshift(l);ui.list=l.id;done();$('#gi')?.focus()},
  staple(e,d){(S.lists.find(l=>l.id===ui.list)||S.lists[0]).items.push({id:uid(),text:d.v,qty:'',done:false});done()},
  copyWeek(){const u=JSON.stringify(S);let n=0;week(ui.date).forEach(k=>{const has=new Set(S.meals.filter(x=>x.date===k).map(x=>x.slot));S.meals.filter(x=>x.date===add(k,-7)&&!has.has(x.slot)).forEach(x=>{S.meals.push({...x,id:uid(),date:k});n++})});done();n?toast(`Copied ${n} meal${n>1?'s':''} into empty slots`,u):toast('Nothing to copy into empty slots')},
  status(e,d){const p=find('products',d.id);p.status=STATUS[(STATUS.indexOf(p.status)+1)%3];done()},
  rename(e){const i=wd(ui.date);openPop(e,`<h3>Rename ${day(ui.date)}</h3><form data-f="rename"><label>Label for every ${day(ui.date)}<input class="in" id="rn" value="${esc(S.labels[i])}" autocomplete="off"></label><div class="act"><button type="button" class="out" data-a="close">Cancel</button><button class="btn">Save</button></div></form>`)},
  newPage(){const p={id:uid(),title:'',date:now(),html:'',strokes:[]};S.pages.unshift(p);ui.page=p.id;ui.tool='Type';done();$('#pt')?.focus()},
  tool(e,d){ui.tool=d.v;document.querySelectorAll('[data-a=tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===d.v));$('#cv').classList.toggle('draw',d.v!=='Type')},
  fmt(e,d){typing();document.execCommand('formatBlock',false,d.v);keepText()},
  cmd(e,d){typing();document.execCommand(d.v);keepText()},
  undo(e,d){if(ui.tool==='Type'){$('#ed').focus();document.execCommand(d.v);keepText()}else{const P=page();if(d.v==='undo'){if(hist.length){redo.push(JSON.stringify(P.strokes));P.strokes=JSON.parse(hist.pop())}}else if(redo.length){hist.push(JSON.stringify(P.strokes));P.strokes=JSON.parse(redo.pop())}save();paint()}},
  colour(e){openPop(e,`<h3>Colour</h3><div class="pills">${['ink','sage','terracotta','rose','blue','plum','red'].map(c=>`<button class="out" data-a="ink" data-v="${c}">${dot(c)}${c==='ink'?'Default':c[0].toUpperCase()+c.slice(1)}</button>`).join('')}</div>`)},
  ink(e,d){ui.ink=d.v==='ink'?null:d.v;const b=$('[data-a=colour] .dot');if(b)b.style.cssText=col(ui.ink||'ink');closePop();
    if(ui.tool==='Type'){const r=range0;typing();if(r){const s=getSelection();s.removeAllRanges();s.addRange(r)}document.execCommand('styleWithCSS',false,true);document.execCommand('foreColor',false,css(d.v));document.execCommand('styleWithCSS',false,false);
      if(d.v==='ink')$('#ed').querySelectorAll('[style*=color]').forEach(x=>{if(getSelection().containsNode(x,true))x.style.color=''});keepText()}}
};
const SUB={
  form:submitForm,
  qa:quickAdd,
  name(){S.name=str($('#nm').value.trim(),40);closePop();done()},
  set(){const v=$('#sl').value.trim(),m=v.match(SETRE);if(!m){bad('sl');return toast('Write it like: bench 60 x 5')}const d=getActiveDay(),e=findEx(d,m[1]);if(!e){bad('sl');return toast(`No match for “${m[1]}” on ${d.shortLabel}`)}const u=snap(),msg=logSet(d,e,+m[2],+m[3]);$('#sl').value='';F={};render();toast(msg,back(u))},
  task(){const v=$('#tk').value.trim();if(!v)return bad('tk');const t=tRead('tkt');if(t===null)return;S.tasks.push({id:uid(),text:v,date:ui.date,time:t,pri:ui.pri,done:false});F={};ui.pri='None';done();$('#tk').focus()},
  item(){const v=$('#gi').value.trim();if(!v)return bad('gi');(S.lists.find(l=>l.id===ui.list)||S.lists[0]).items.push({id:uid(),text:v,qty:$('#gq').value.trim(),done:false});F={};done();$('#gi').focus()},
  rule(){const v=$('#ru').value.trim();if(!v)return bad('ru');S.rules.push({id:uid(),text:v,cat:ui.rcat});F={};done()},
  expense(){const a=num($('#xa').value);if(!(a>0))return bad('xa');if(!$('#xd').value)return bad('xd');S.expenses.push({id:uid(),amount:a,note:$('#xn').value.trim(),date:$('#xd').value,cat:ui.ecat});F={};done();toast(`Added ${inr(a)}`)},
  rename(){const v=$('#rn').value.trim();if(!v)return bad('rn');S.labels[wd(ui.date)]=v;closePop();done()}
};

/* ---------- Notebook ---------- */
const page=()=>S.pages.find(p=>p.id===ui.page);
const css=c=>getComputedStyle($('#planViewContainer')).getPropertyValue('--'+c).trim();
let hist=[],redo=[],hp=null,ro=null,range0=null;
document.addEventListener('selectionchange',()=>{const s=getSelection(),ed=$('#ed');if(ed&&s.rangeCount&&ed.contains(s.anchorNode))range0=s.getRangeAt(0).cloneRange()});
function typing(){if(ui.tool!=='Type')A.tool(null,{v:'Type'});$('#ed').focus()}
function keepText(){const P=page(),ed=$('#ed');if(!P||!ed)return;if(!ed.textContent.trim()&&!ed.querySelector('li,h1,h2'))ed.innerHTML==='<br>'&&(ed.innerHTML='');P.html=ed.innerHTML;P.date=now();const v=$(`[data-pv="${P.id}"]`);if(v)v.textContent=plain(P.html).slice(0,60)||'Empty page';saveSoon()}
function paint(){
  const c=$('#cv'),P=page();if(!c||!P)return;const w=c.clientWidth,h=c.clientHeight,r=devicePixelRatio||1;
  if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}
  const g=c.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);g.lineCap=g.lineJoin='round';
  for(const s of P.strokes){g.globalAlpha=s.t==='Marker'?.35:1;g.strokeStyle=css(s.c);g.lineWidth=s.t==='Marker'?18:2.4;g.beginPath();s.p.forEach(([x,y],i)=>i?g.lineTo(x*w,y*w):g.moveTo(x*w,y*w));if(s.p.length===1)g.lineTo(s.p[0][0]*w+.1,s.p[0][1]*w);g.stroke()}
  g.globalAlpha=1;
}
function setupPaper(){
  const c=$('#cv');ro?.disconnect();if(!c)return;if(hp!==ui.page){hist=[];redo=[];hp=ui.page}range0=null;
  c.style.width='100%';c.style.height='100%';ro=new ResizeObserver(paint);ro.observe(c);
  $('#ed').addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});
  $('#ed').addEventListener('drop',e=>e.preventDefault());
  let cur=null,down=false;const at=e=>{const b=c.getBoundingClientRect();return[+((e.clientX-b.left)/b.width).toFixed(4),+((e.clientY-b.top)/b.width).toFixed(4)]};
  const erase=([x,y])=>{const P=page(),R=14/c.clientWidth;P.strokes=P.strokes.filter(s=>!s.p.some(([a,b],i)=>{const[q,w]=s.p[i-1]||[a,b],dx=a-q,dy=b-w,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((x-q)*dx+(y-w)*dy)/l)):0;return Math.hypot(q+t*dx-x,w+t*dy-y)<R}));paint()};
  c.onpointerdown=e=>{if(e.button)return;c.setPointerCapture(e.pointerId);down=true;hist.push(JSON.stringify(page().strokes));if(hist.length>50)hist.shift();redo=[];
    if(ui.tool==='Eraser')erase(at(e));else{cur={t:ui.tool,c:ui.ink||(ui.tool==='Marker'?'terracotta':'ink'),p:[at(e)]};page().strokes.push(cur);paint()}};
  c.onpointermove=e=>{if(!down)return;for(const v of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e])ui.tool==='Eraser'?erase(at(v)):cur.p.push(at(v));if(cur)paint()};
  c.onpointerup=c.onpointercancel=()=>{if(!down)return;down=false;cur=null;page().date=now();save()};
}


/* ---------- Drawing ---------- */
let seq=0,drawn='';
const mount=()=>appState.activeView==='today'?$('#todayViewContainer'):appState.activeView==='plan'?$('#planViewContainer'):null;
function render(anim){
  S=appState.planner;const m=mount();bodyPanel();logger();
  for(const id of['todayViewContainer','planViewContainer']){const e=document.getElementById(id);if(e!==m&&e.firstChild){e.textContent='';drawn=''}}
  if(!m)return;
  const ae=document.activeElement,ds=ae?.dataset,foc=ae&&m.contains(ae)?(ae.id?'#'+ae.id:ds.a?`[data-a="${ds.a}"]`+['k','id','d','v','n'].filter(x=>ds[x]).map(x=>`[data-${x}="${CSS.escape(ds[x])}"]`).join(''):null):null;
  const SC='.strip,.meals,.wk,.s14,.subnav',sc=[...m.querySelectorAll(SC)].map(e=>e.scrollLeft),view=appState.activeView+ui.tab;
  m.innerHTML=appState.activeView==='today'?V.Today():`<nav class="subnav" aria-label="Plan sections">${PLAN_TABS.map(t=>`<button data-a="tab" data-v="${t}" ${ui.tab===t?'aria-current="page"':''}>${t}</button>`).join('')}</nav><div class="page">${V[ui.tab]()}</div>`;
  if(anim||view!==drawn){m.classList.remove('enter');void m.offsetWidth;m.classList.add('enter');
    for(const s of m.querySelectorAll('.strip,.meals,.wk')){const t=s.querySelector('.today')||s.querySelector('.now');if(t)s.scrollLeft=(t.closest('.mc,.col,.day')||t).offsetLeft-s.offsetLeft-8}
    const n=m.querySelector('.subnav'),c=n?.querySelector('[aria-current]');if(c)n.scrollLeft=c.offsetLeft-n.offsetWidth/2+c.offsetWidth/2}
  else{m.classList.remove('enter');m.querySelectorAll(SC).forEach((e,i)=>e.scrollLeft=sc[i]||0)}
  drawn=view;
  for(const[id,v]of Object.entries(F)){const e=document.getElementById(id);if(e)e.value=v}
  if(foc)try{m.querySelector(foc)?.focus({preventScroll:true})}catch{}
  if(appState.activeView==='plan'&&ui.tab==='Notebook')setupPaper();
}
function logger(){const e=document.getElementById('setLogger');if(!e||e.firstChild)return;e.innerHTML='<form data-f="set" class="qa slim"><input id="sl" placeholder="Type a set, like bench 60 x 5" aria-label="Type a set" autocomplete="off" enterkeyhint="done"><button class="btn">Log</button></form>'}
let own=false,queued=false;
function save(){own=true;appState.planner=S;saveState();own=false;keepCopy()}
/* a second copy of the planner: version 4 does not know this data and would drop it, so going back and forth stays safe */
function keepCopy(){safeStorageSet(COPY_KEY,JSON.stringify(appState.planner))}
/* the rest of the app saved something: refresh our screens unless someone is typing there */
function changed(){if(own||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;keepCopy();if(document.activeElement?.isContentEditable||document.activeElement?.id==='pt')return;render()})}
const done=()=>{save();render()};
const toast=(msg,undo)=>showToast(msg,typeof undo==='string'?()=>{S=appState.planner=JSON.parse(undo);done()}:undo||null);
let lateT=0;const saveSoon=()=>{clearTimeout(lateT);lateT=setTimeout(()=>{lateT=0;save()},350)};
const flush=()=>{if(lateT){clearTimeout(lateT);lateT=0;save()}};
function go(t){flush();ui.tab=t;F={};ui.date=now();ui.month=addM(ui.date,0);closePop();if(appState.activeView!=='plan')switchMainView('plan');else render(true)}

/* ---------- Checking data that comes from storage or a backup file ---------- */
const str=(v,n=200)=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,n);
const okD=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&key(D(v))===v, okT=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:'', pos=(v,m=1e9)=>Math.max(0,Math.min(m,+v||0)), one=(v,o,d)=>o.includes(v)?v:d;
function cleanHtml(h){
  const doc=new DOMParser().parseFromString(str(h,200000),'text/html'),OK=/^(h1|h2|p|div|br|ul|ol|li|b|strong|i|em|u|s|strike|span|font)$/,col=/^(#[0-9a-f]{3,8}|rgba?\([\d\s,.]+\))$/i;
  const walk=n=>{[...n.childNodes].forEach(c=>{if(c.nodeType===3)return;const t=c.nodeName.toLowerCase();if(c.nodeType!==1||/^(script|style|template|svg|math|iframe|object|noscript|title|textarea|select|xmp)$/.test(t)){c.remove();return}walk(c);
    if(!OK.test(t)){c.replaceWith(...c.childNodes);return}const color=(c.style?.color||c.getAttribute('color')||'').trim(),w=c.style?.fontWeight,fs=c.style?.fontStyle,td=c.style?.textDecorationLine||c.style?.textDecoration;[...c.attributes].forEach(a=>c.removeAttribute(a.name));
    if(col.test(color))c.style.color=color;if(/^(bold|[6-9]00)$/.test(w))c.style.fontWeight='600';if(fs==='italic')c.style.fontStyle='italic';if(/^(underline|line-through)$/.test(td))c.style.textDecoration=td})};
  walk(doc.body);return doc.body.innerHTML;
}
function sanitize(p){
  if(!p||typeof p!=='object'||Array.isArray(p))return seed(false);
  const used=new Set,id=x=>{let i=safeId(x&&x.id,'');if(!i||used.has(i))i=uid();used.add(i);return i};
  const L=(k,n,f)=>(Array.isArray(p[k])?p[k]:[]).slice(0,n).filter(x=>x&&typeof x==='object').map(x=>({id:id(x),...f(x)}));
  const sub=(a,n,f)=>(Array.isArray(a)?a:[]).slice(0,n).filter(x=>x&&typeof x==='object').map(x=>({id:id(x),...f(x)}));
  const T=now(),dt=v=>okD(v)?v:T,o={v:1,sample:!!p.sample,name:str(p.name,40)};
  o.labels=[0,1,2,3,4,5,6].map(i=>str(p.labels?.[i],30)||LABELS[i]);
  o.schedule=L('schedule',60,x=>({time:okT(x.time),text:str(x.text)}));
  for(const k of['trackers','habits','reminders'])o[k]=L(k,100,x=>({text:str(x.text)}));
  o.rules=L('rules',60,x=>({cat:one(x.cat,Object.keys(RULECATS),'Mind'),text:str(x.text)}));
  o.routines=L('routines',30,x=>({name:str(x.name,60),color:one(x.color,COLORS,'stone'),steps:sub(x.steps,40,s=>({text:str(s.text),buy:!!s.buy}))}));
  o.products=L('products',200,x=>({name:str(x.name,80),routine:str(x.routine,60),status:one(x.status,STATUS,STATUS[0])}));
  o.tasks=L('tasks',5000,x=>({text:str(x.text),date:dt(x.date),time:okT(x.time),pri:one(x.pri,PRI.map(q=>q[0]),'None'),done:!!x.done}));
  o.lists=L('lists',200,x=>({name:str(x.name,60),date:dt(x.date),items:sub(x.items,200,s=>({text:str(s.text,100),qty:str(s.qty,30),done:!!s.done}))}));
  o.meals=L('meals',4000,x=>({date:dt(x.date),slot:one(x.slot,[...SLOTS,'Extra'],'Extra'),text:str(x.text)}));
  o.expenses=L('expenses',10000,x=>({amount:pos(x.amount),note:str(x.note),date:dt(x.date),cat:one(x.cat,Object.keys(CATS),'Other')}));
  o.bills=L('bills',60,x=>({name:str(x.name,60),cat:one(x.cat,Object.keys(CATS),'Other'),day:Math.max(1,Math.min(31,Math.round(+x.day)||1)),amount:pos(x.amount)}));
  o.pages=L('pages',200,x=>({title:str(x.title,120),date:dt(x.date),html:cleanHtml(x.html),strokes:(Array.isArray(x.strokes)?x.strokes:[]).slice(0,2000).filter(s=>s&&Array.isArray(s.p)).map(s=>({t:one(s.t,['Pencil','Marker'],'Pencil'),c:one(s.c,['ink','red',...COLORS],'ink'),p:s.p.slice(0,5000).filter(Array.isArray).map(q=>[+q[0]||0,+q[1]||0])}))}));
  o.days={};for(const[k,d]of Object.entries(p.days||{}))if(okD(k)&&d&&typeof d==='object'){const n={done:{}};for(const[i,v]of Object.entries(d.done||{}))if(safeId(i,'')===i&&(v===1||v===-1))n.done[i]=v;if(MOODS.includes(d.mood))n.mood=d.mood;if(+d.energy>=1&&+d.energy<=5)n.energy=+d.energy;if(+d.focus>0)n.focus=pos(d.focus,1440);o.days[k]=n}
  o.paid={};for(const[m,b]of Object.entries(p.paid||{}))if(/^\d{4}-\d{2}$/.test(m)&&b&&typeof b==='object'){o.paid[m]={};for(const[i,v]of Object.entries(b))if(safeId(i,'')===i&&v&&okD(v.d))o.paid[m][i]={d:v.d,a:pos(v.a)}}
  o.timer={mins:one(+p.timer?.mins,[25,50,90],50),end:pos(p.timer?.end,9e15),left:pos(p.timer?.left,5400)};
  return o;
}
/* planner part of saved data or a backup; data without one keeps what this device already has */
function fromSaved(p){
  if(p&&typeof p==='object')return sanitize(p);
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
  const u=snap(),p=S;for(const k of['tasks','meals','expenses','reminders','products'])p[k]=[];p.days={};p.paid={};p.lists=[{id:uid(),name:rel0(now()),date:now(),items:[]}];p.pages.forEach(x=>{x.html='';x.strokes=[]});p.sample=false;
  Object.assign(appState,{attendance:{},exerciseHistory:{},sleepLogs:{},waterLogs:{},calendarEvents:{},vision:{v:1,goals:[]}});appState.days.forEach(d=>d.exercises.forEach(e=>e.sets.forEach(s=>s.done=false)));
  save();renderAll();toast('Ready for you',back(u));
}

/* ---------- Start: called once from initApp(), after saved data is loaded ---------- */
function boot(existing){
  const raw=safeStorageGet(STORAGE_KEY);if(existing&&raw&&!raw.includes('"planner":')&&!safeStorageGet(BEFORE_KEY))safeStorageSet(BEFORE_KEY,raw);   // untouched copy of the version 4 data
  if(!appState.planner){const demo=SAMPLE_DATA&&!existing;appState.planner=seed(demo);if(!existing){appState.setsWeekKey=getLocalMondayWeekKey();appState.activeView='today'}if(demo){demoIron();appState.tourCompleted=true}}
  S=appState.planner;lastKnownPointsLevel=computePointsProgress().current.level;setTimeout(save,0);   // keep new ids stable from the first visit
  pop=document.createElement('div');pop.id='plPop';pop.className='pl';pop.setAttribute('role','dialog');pop.hidden=true;document.body.append(pop);
  setInterval(tickFocus,500);
  setInterval(()=>{if(appState.activeView==='today'&&!document.hidden&&document.activeElement?.tagName!=='INPUT'&&pop.hidden)render()},60000);
  let seen=now();setInterval(()=>{const k=now();if(k!==seen){if(ui.date===seen)ui.date=k;if(ui.month===addM(seen,0))ui.month=addM(k,0);seen=k;if(document.activeElement?.tagName!=='INPUT'&&!document.activeElement?.isContentEditable)render()}},5000);
  addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  document.addEventListener('click',e=>{
    const el=e.target.closest('.pl [data-a]');
    if(!pop.hidden&&!pop.contains(e.target)){const same=el&&el===anchor;closePop();if(same||!el)return}
    if(el){S=appState.planner;A[el.dataset.a]?.(el,el.dataset)}
  });
  document.addEventListener('submit',e=>{const f=e.target.dataset.f;if(f&&e.target.closest('.pl')){e.preventDefault();S=appState.planner;SUB[f]?.()}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){const a=anchor;closePop();a?.isConnected&&a.focus()}});
  document.addEventListener('mousedown',e=>{if(e.target.closest('.pl .tools button'))e.preventDefault()});
  document.addEventListener('input',e=>{const t=e.target;if(!t.closest?.('.pl'))return;t.classList.remove('bad');
    if(t.id==='pt'){const P=page();P.title=t.value;P.date=now();$(`[data-pt="${P.id}"]`).textContent=t.value||'Untitled';saveSoon()}
    else if(t.id==='ed')keepText();
    else if(t.id&&!pop.contains(t)){F[t.id]=t.value;if(t.id==='qa'){ui.flip={};$('#qpv').innerHTML=preview()}}});
}
/* The rest timer sits in the Workout page and only docks above the tabs while it is counting */
function placeRest(){const b=document.getElementById('restTimerBar'),slot=document.getElementById('restSlot'),dock=document.getElementById('bottomChromeDock');if(!b||!slot)return;
  const live=restTimerState.running||restTimerState.secondsLeft<restTimerState.defaultSeconds;const to=live?dock:slot;if(b.parentElement!==to)live?dock.prepend(b):slot.append(b)}
return{version:5,fromSaved,boot,guideFigure,placeRest,render,changed,sanitize,merge,go,parseLine,_ui:ui};
})();
