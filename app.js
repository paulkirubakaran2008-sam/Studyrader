'use strict';
const KEY='studyradar.v1';
let S=load(),tab='today',edit=null,adding=false,planDay=null;
const $=s=>document.querySelector(s);
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const today=()=>iso(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
const fmt=s=>new Date(s+'T00:00:00').toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));return d&&d.subjects?d:{subjects:[],hours:3,sessions:[]}}catch{return{subjects:[],hours:3,sessions:[]}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{toast('Storage is full or blocked. Export a backup.')}}
function toast(m,undo){$('#tmsg').textContent=m;const u=$('#tundo');u.hidden=!undo;u.onclick=()=>{undo();$('#toast').classList.remove('on')};$('#toast').classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>$('#toast').classList.remove('on'),undo?5000:2600)}

/* ---------- planner engine ---------- */
const round15=m=>Math.max(30,Math.round(m/15)*15);
const studyMins=(u,s)=>round15(30+(6-u.conf)*s.diff*10);
function generate(){
  const t=today(),cap=Math.max(1,S.hours)*60,load={};
  const kept=S.sessions.filter(x=>x.done);
  const add=(date,sub,unit,type,mins)=>{S.sessions.push({id:uid(),date,sub:sub.id,unit:unit.id,type,mins,done:false});load[date]=(load[date]||0)+mins};
  S.sessions=kept;
  const live=S.subjects.filter(s=>diff(t,s.exam)>=0);
  const free=(date,mins)=>(load[date]||0)+mins<=cap;
  const place=(from,to,mins)=>{let best=null;
    for(let d=from;d<=to;d++){const day=addDays(t,d);if(free(day,mins))return day;if(!best||(load[day]||0)<(load[best]||0))best=day}
    return best||addDays(t,Math.max(0,to))};
  const jobs=[];
  live.forEach(s=>s.units.forEach(u=>jobs.push({s,u,w:(6-u.conf)*s.diff})));
  jobs.sort((a,b)=>diff(t,a.s.exam)-diff(t,b.s.exam)||b.w-a.w);
  jobs.forEach(({s,u})=>{
    const left=diff(t,s.exam),lastStudy=Math.max(0,left-3);
    const ds=kept.find(x=>x.unit===u.id&&x.type==='study');
    let sd=ds?ds.date:null;
    if(!ds){sd=place(0,lastStudy,studyMins(u,s));add(sd,s,u,'study',studyMins(u,s))}
    const base=diff(t,sd);
    [['r1',2,30],['r2',6,30],['final',left-1,20]].forEach(([k,off,m])=>{
      if(kept.some(x=>x.unit===u.id&&x.type===k))return;
      if(k!=='final'&&base+off>=left)return;
      const target=k==='final'?Math.max(0,left-1):Math.max(0,base+off);
      add(place(target,Math.max(target,left-1),m),s,u,k,m);
    });
  });
  S.sessions.sort((a,b)=>a.date.localeCompare(b.date));
  save();
  return Object.values(load).filter(v=>v>cap).length;
}
const subj=id=>S.subjects.find(s=>s.id===id);
const unitOf=x=>(subj(x.sub)?.units.find(u=>u.id===x.unit))||{name:'(removed)'};
const label=t=>({study:'Study',r1:'Revise',r2:'Revise again',final:'Final pass'}[t]);
const progress=s=>{const xs=S.sessions.filter(x=>x.sub===s.id),tot=xs.reduce((a,x)=>a+x.mins,0);return tot?Math.round(xs.filter(x=>x.done).reduce((a,x)=>a+x.mins,0)/tot*100):0};
function streak(){const days=new Set(S.sessions.filter(x=>x.done&&x.doneOn).map(x=>x.doneOn));let d=today(),n=0;if(!days.has(d))d=addDays(d,-1);while(days.has(d)){n++;d=addDays(d,-1)}return n}

/* ---------- views ---------- */
function sessRow(x,showSub=true){
  const s=subj(x.sub);if(!s)return'';
  const late=!x.done&&x.date<today();
  return`<label class="sess ${x.done?'done':''}"><input type="checkbox" data-done="${x.id}" ${x.done?'checked':''}><span class="box"></span>
  <span class="grow"><span class="t"><b>${esc(unitOf(x).name)}</b></span><br><span class="mute">${esc(s.name)} · ${x.mins} min${late?' · '+fmt(x.date):''}</span></span>
  ${late?'<span class="tag late">Missed</span>':''}<span class="tag ${x.type==='study'?'':'rev'}">${label(x.type)}</span></label>`;
}
function ring(pct){const r=44,c=2*Math.PI*r;return`<div class="ring"><svg width="104" height="104" viewBox="0 0 104 104"><circle cx="52" cy="52" r="${r}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="9"/><circle cx="52" cy="52" r="${r}" fill="none" stroke="#5eead4" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-pct/100)}"/></svg><b>${pct}%</b></div>`}
function onboarding(){return`<div class="card empty"><h2>Plan your exams in under a minute</h2><p>Add a subject, paste its units, and StudyRadar schedules your study and revision around your exam dates.</p>
<div class="row" style="justify-content:center"><button class="btn pri" data-add>Add my first subject</button><button class="btn ghost" data-demo>Try with sample data</button></div></div>`}
function viewToday(){
  if(!S.subjects.length)return onboarding();
  const t=today(),todo=S.sessions.filter(x=>x.date===t),late=S.sessions.filter(x=>!x.done&&x.date<t);
  const mins=todo.reduce((a,x)=>a+x.mins,0),dn=todo.filter(x=>x.done).reduce((a,x)=>a+x.mins,0),pct=mins?Math.round(dn/mins*100):(late.length?0:100);
  const next=S.subjects.filter(s=>diff(t,s.exam)>=0).sort((a,b)=>a.exam.localeCompare(b.exam))[0];
  const nd=next?diff(t,next.exam):0,st=streak();
  const msg=!mins?'Nothing scheduled':dn===mins?'All done today':`${mins-dn} min left today`;
  return`<div class="card hero">${ring(pct)}<div><h2>${msg}</h2>
  ${next?`<div class="mute">${esc(next.name)} ${nd===0?'is today':'in '+nd+' day'+(nd>1?'s':'')}</div>`:'<div class="mute">No upcoming exams</div>'}
  ${st?`<span class="chip">${st}-day streak</span>`:''}<span class="chip">${S.subjects.length} subject${S.subjects.length>1?'s':''}</span></div></div>
  ${late.length?`<div class="card banner row sp"><span><b>${late.length} missed</b> session${late.length>1?'s':''}. Fit them back in?</span><button class="btn pri sm" data-replan>Replan</button></div>`:''}
  <div class="card">${todo.length?todo.map(x=>sessRow(x)).join(''):`<p class="mute" style="margin:0">Free day. Get ahead from the Plan tab or rest up.</p>`}</div>`;
}
function viewPlan(){
  if(!S.subjects.length)return onboarding();
  const t=today(),days=[...new Set(S.sessions.map(x=>x.date))].sort();
  if(!days.includes(t))days.unshift(t);
  if(!planDay||!days.includes(planDay))planDay=t;
  const dl=d=>S.sessions.filter(x=>x.date===d),m=d=>dl(d).reduce((a,x)=>a+x.mins,0);
  const strip=days.map(d=>{const dt=new Date(d+'T00:00:00');return`<button class="day ${m(d)>S.hours*60?'over':''}" data-day="${d}" aria-pressed="${d===planDay}"><small>${dt.toLocaleDateString(undefined,{weekday:'short'})}</small><b>${dt.getDate()}</b><i style="opacity:${m(d)?1:.2}"></i></button>`}).join('');
  const xs=dl(planDay),tot=m(planDay);
  return`<div class="row sp" style="margin-bottom:10px"><div class="step"><button data-h="-0.5" aria-label="Fewer hours">−</button><div><b>${S.hours} h</b><div class="mute">per day</div></div><button data-h="0.5" aria-label="More hours">+</button></div>
  <div class="row"><button class="btn sm" data-replan>Rebuild</button><button class="btn sm" data-ics>Add to calendar</button></div></div>
  <div class="strip" id="strip">${strip}</div>
  <div class="card"><div class="row sp" style="margin-bottom:6px"><h3>${fmt(planDay)}${planDay===t?' · today':''}</h3><span class="tag ${tot>S.hours*60?'late':''}">${tot} min${tot>S.hours*60?' · overloaded':''}</span></div>
  ${xs.length?xs.map(x=>sessRow(x)).join(''):'<p class="mute" style="margin:0">Nothing planned.</p>'}</div>`;
}
function form(){
  const e=edit;
  return`<form class="card" id="sf"><h2 style="margin-bottom:12px">${e?'Edit subject':'New subject'}</h2><div style="display:grid;gap:12px">
  <label class="f">Subject<input id="sn" required maxlength="60" placeholder="e.g. Data Structures" value="${esc(e?.name||'')}" autocomplete="off"></label>
  <label class="f">Exam date<input id="se" type="date" required min="${today()}" value="${e?.exam||''}"></label>
  <div class="f">How hard is it?<div class="seg">${[[1,'Easy'],[2,'Medium'],[3,'Hard']].map(([n,l])=>`<label><input type="radio" name="sd" value="${n}" ${(e?.diff||2)==n?'checked':''}><span>${l}</span></label>`).join('')}</div></div>
  <label class="f">Units or topics (one per line)<textarea id="su" required placeholder="Arrays&#10;Linked lists&#10;Trees&#10;Graphs">${esc(e?e.units.map(u=>u.name).join('\n'):'')}</textarea></label>
  <div class="row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn pri grow">${e?'Save changes':'Add and build plan'}</button></div></div></form>`;
}
function viewSubjects(){
  if(adding||edit||!S.subjects.length)return(S.subjects.length?'':onboardingHint())+form();
  return`<div class="row sp" style="margin-bottom:12px"><h2>Subjects</h2><button class="btn pri sm" data-add>Add subject</button></div>`+
  S.subjects.map(s=>{const d=diff(today(),s.exam);return`<div class="card"><div class="row sp"><div><h3>${esc(s.name)}</h3><div class="mute">${fmt(s.exam)} · ${d<0?'finished':d===0?'today':d+' days left'}</div></div><div class="row"><button class="btn sm" data-edit="${s.id}">Edit</button><button class="btn sm del" data-del="${s.id}">Delete</button></div></div>
  <div class="bar" style="margin:12px 0 4px"><i style="width:${progress(s)}%"></i></div><div class="mute">${progress(s)}% done · tap a unit to set how confident you feel</div>
  <div class="chips">${s.units.map(u=>`<button class="uc" data-c="${u.conf}" data-uc="${s.id}|${u.id}">${esc(u.name)} · ${u.conf}/5</button>`).join('')}</div></div>`}).join('')+
  `<div class="row" style="justify-content:center;margin-top:8px"><button class="btn ghost sm" data-export>Export backup</button><label class="btn ghost sm" style="display:inline-flex;align-items:center;cursor:pointer">Import backup<input type="file" accept="application/json" id="imp" hidden></label></div>`;
}
const onboardingHint=()=>`<div class="mute" style="margin:4px 0 12px">Paste your units, pick the exam date, and the plan builds itself. <button class="btn ghost sm" data-demo>Or load sample data</button></div>`;
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  $('#view').innerHTML=tab==='today'?viewToday():tab==='plan'?viewPlan():viewSubjects();
}

/* ---------- actions ---------- */
function download(name,type,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function ics(){
  if(!S.sessions.some(x=>!x.done))return toast('Nothing to export yet.');
  const st=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
  const ev=S.sessions.filter(x=>!x.done&&subj(x.sub)).map(x=>`BEGIN:VEVENT\r\nUID:${x.id}@studyradar\r\nDTSTAMP:${st}\r\nDTSTART;VALUE=DATE:${x.date.replace(/-/g,'')}\r\nDTEND;VALUE=DATE:${addDays(x.date,1).replace(/-/g,'')}\r\nSUMMARY:${label(x.type)}: ${unitOf(x).name.replace(/[,;\n]/g,' ')} (${x.mins} min)\r\nEND:VEVENT`).join('\r\n');
  download('studyradar.ics','text/calendar',`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//StudyRadar//EN\r\n${ev}\r\nEND:VCALENDAR`);
}
function rebuild(msg){const o=generate();render();toast(o?`${msg||'Plan updated'}. ${o} day(s) overloaded: add hours or move an exam.`:(msg||'Plan updated'))}
function demo(){
  const t=today(),mk=(n,d,df,us)=>({id:uid(),name:n,exam:addDays(t,d),diff:df,units:us.map((u,i)=>({id:uid(),name:u,conf:[2,3,4,3,2][i%5]}))});
  S.subjects=[mk('Data Structures',6,3,['Arrays','Linked lists','Trees','Graphs','Hashing']),mk('Python Programming',10,2,['Functions','OOP','File handling','Modules']),mk('Engineering Maths',14,3,['Matrices','Calculus','Probability','Series'])];
  S.sessions=[];tab='today';adding=false;edit=null;rebuild('Sample plan ready');
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tab],[data-add],[data-demo],[data-replan],[data-ics],[data-edit],[data-del],[data-cancel],[data-export],[data-day],[data-h],[data-uc]');if(!t)return;
  const d=t.dataset;
  if(d.tab){tab=d.tab;adding=false;edit=null;render();scrollTo(0,0)}
  else if('add'in d){tab='subjects';adding=true;render();scrollTo(0,0);setTimeout(()=>$('#sn')?.focus(),50)}
  else if('demo'in d)demo();
  else if('replan'in d)rebuild('Plan rebuilt');
  else if('ics'in d)ics();
  else if(d.edit){edit=subj(d.edit);render();scrollTo(0,0)}
  else if(d.del){const s=subj(d.del),bs=[S.subjects,S.sessions];S.subjects=S.subjects.filter(x=>x.id!==s.id);S.sessions=S.sessions.filter(x=>x.sub!==s.id);save();render();toast(`Deleted ${s.name}`,()=>{S.subjects=bs[0];S.sessions=bs[1];save();render()})}
  else if('cancel'in d){edit=null;adding=false;render()}
  else if('export'in d)download('studyradar-backup.json','application/json',JSON.stringify(S,null,2));
  else if(d.day){planDay=d.day;const x=$('#strip').scrollLeft;render();$('#strip').scrollLeft=x}
  else if(d.h){S.hours=Math.min(16,Math.max(1,S.hours+parseFloat(d.h)));rebuild(`${S.hours} h a day`)}
  else if(d.uc){const[sid,uid_]=d.uc.split('|'),u=subj(sid).units.find(x=>x.id===uid_);u.conf=u.conf%5+1;save();render()}
});
let ucTimer;document.addEventListener('click',e=>{if(e.target.closest('[data-uc]')){clearTimeout(ucTimer);ucTimer=setTimeout(()=>{generate();toast('Plan adjusted to your confidence')},900)}});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset.done){const x=S.sessions.find(s=>s.id===el.dataset.done);if(!x)return;x.done=el.checked;x.doneOn=el.checked?today():undefined;save();const id=x.id;render();
    toast(x.done?'Nice. Session done':'Marked not done',()=>{const y=S.sessions.find(s=>s.id===id);y.done=!y.done;y.doneOn=y.done?today():undefined;save();render()})}
  if(el.id==='imp'){const f=el.files[0];if(!f)return;f.text().then(t=>{try{const d=JSON.parse(t);if(!Array.isArray(d.subjects)||!Array.isArray(d.sessions))throw 0;S=d;save();render();toast('Backup imported')}catch{toast('That file is not a StudyRadar backup')}})}
});
document.addEventListener('submit',e=>{
  if(e.target.id!=='sf')return;e.preventDefault();
  const prev=new Map((edit?.units||[]).map(u=>[u.name.toLowerCase(),u]));
  const units=[...new Set($('#su').value.split('\n').map(x=>x.trim()).filter(Boolean))].slice(0,60).map(n=>({id:prev.get(n.toLowerCase())?.id||uid(),name:n,conf:prev.get(n.toLowerCase())?.conf||3}));
  if(!units.length)return toast('Add at least one unit');
  const rec={id:edit?.id||uid(),name:$('#sn').value.trim(),exam:$('#se').value,diff:+document.querySelector('[name=sd]:checked').value,units};
  if(edit){S.subjects=S.subjects.map(s=>s.id===edit.id?rec:s);S.sessions=S.sessions.filter(x=>x.sub!==rec.id||(x.done&&units.some(u=>u.id===x.unit)))}else S.subjects.push(rec);
  edit=null;adding=false;tab='today';rebuild('Subject saved and plan built');
});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('/sw.js').catch(()=>{});
if(S.subjects.length&&S.sessions.some(x=>!x.done&&x.date<today())===false&&!S.sessions.length)generate();
render();
