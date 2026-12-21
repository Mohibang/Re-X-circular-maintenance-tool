// Inspection-and-trajectory model for every component (DPF, CAC, EGR, SCR).
// Extra fuel grows with hours since the last restoration, each Re-X option leaves a residual
// penalty and carries a service footprint, a price and downtime. An inspection can happen at
// any engine hour; the plan after it is optimised over every later check, and replacement is
// one of the options. Defaults are gradual-wear values and researched footprints; the
// severe-fault reference set is kept for stress tests (wear:'fault', footprints:'reference').
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.rexTraj=api})(typeof self!=='undefined'?self:this,function(){
'use strict';
const VERSION='14.1.0';
const ACTIONS=['continue','repair','refurb','reman','replace'];
const LABEL={continue:'Keep running',repair:'Repair',refurb:'Refurbish',reman:'Remanufacture',replace:'Replace with new'};
const SHORT={continue:'Keep',repair:'Repair',refurb:'Refurb',reman:'Reman',replace:'New'};

// Machine and fuel: 120 kW Stage V forestry machine at 52% load (about 15.5 L/h).
const MACHINE={kW:120,load:0.52,bsfc:208,density:0.84,co2PerL:3.24,block:250};

// Per component, severe-fault reference set. Penalty = share of the healthy fuel use; maxima follow
// the fault cases of Huang et al. 2019. Costs and downtime are editable settings.
const PARTS={
 DPF:{name:'Diesel particulate filter',pmax:0.30,onset:500,full:2500,
  resid:{repair:[0.0375,0.075,0.1125],refurb:[0.0225,0.045,0.0675],reman:[0.0075,0.015,0.0225]},
  co2:{repair:2,refurb:4,reman:6,replace:20},cost:{repair:300,refurb:680,reman:1925,replace:2750},down:{repair:2,refurb:4,reman:3,replace:3},
  rules:{repair:{cap:99,gap:0,trigger:0},refurb:{cap:1,gap:1500,trigger:0.35},reman:{cap:2,gap:3000,trigger:0.6}},
  names:{repair:'Air-pulse clean',refurb:'Thermal clean',reman:'Remanufactured unit',replace:'New filter'}},
 CAC:{name:'Charge air cooler',pmax:0.43,onset:500,full:2500,
  resid:{repair:[0.05375,0.1075,0.16125],refurb:[0.03225,0.0645,0.09675],reman:[0.01075,0.0215,0.03225]},
  co2:{repair:13.515,refurb:27.03,reman:40.545,replace:135.15},cost:{repair:250,refurb:600,reman:1100,replace:1800},down:{repair:3,refurb:6,reman:4,replace:4},
  rules:{repair:{cap:99,gap:0,trigger:0},refurb:{cap:2,gap:3000,trigger:0.35},reman:{cap:1,gap:3000,trigger:0.6}},
  names:{repair:'Clean and pressure test',refurb:'Repair core and tanks',reman:'Remanufactured cooler',replace:'New cooler'}},
 EGR:{name:'Exhaust gas recirculation',pmax:0.16,onset:275,full:500,
  resid:{repair:[0.02,0.04,0.06],refurb:[0.012,0.024,0.036],reman:[0.004,0.008,0.012]},
  co2:{repair:1.24,refurb:2.48,reman:5.332,replace:12.4},cost:{repair:200,refurb:450,reman:900,replace:1500},down:{repair:3,refurb:5,reman:4,replace:4},
  rules:{repair:{cap:4,gap:0,trigger:0},refurb:{cap:2,gap:3000,trigger:0.4},reman:{cap:1,gap:3000,trigger:0.75,from:4500}},
  names:{repair:'Clean cooler and valve',refurb:'Refurbish cooler',reman:'Remanufactured cooler',replace:'New cooler'}},
 SCR:{name:'Selective catalytic reduction',pmax:0.08,onset:500,full:2500,
  resid:{repair:[0.01,0.02,0.03],refurb:[0.006,0.012,0.018],reman:[0.002,0.004,0.006]},
  co2:{repair:2.02,refurb:4.05,reman:6.07,replace:20.235},cost:{repair:250,refurb:900,reman:2000,replace:3500},down:{repair:2,refurb:6,reman:4,replace:4},
  rules:{repair:{cap:99,gap:0,trigger:0},refurb:{cap:3,gap:1500,trigger:0.35},reman:{cap:2,gap:3000,trigger:0.6}},
  names:{repair:'Clean deposits, desulfate',refurb:'Refurbish catalyst',reman:'Remanufactured catalyst',replace:'New catalyst'}}
};
const CASES=['low','central','high'];
// Service and part footprints, kg CO2e per event. 'research' (default) = literature values
// (grades: B reviewed LCA, C modelled or vendor, D assumption); 'reference' = the set in PARTS.
const FOOTPRINTS={
 reference:Object.fromEntries(Object.entries(PARTS).map(([k,p])=>[k,Object.assign({},p.co2)])),
 research:{
  DPF:{repair:3,refurb:8.3,reman:10.1,replace:137},
  CAC:{repair:9.5,refurb:19,reman:28.5,replace:95},
  EGR:{repair:1.24,refurb:2.48,reman:4.3,replace:10.1},
  SCR:{repair:3,refurb:17,reman:33,replace:167}}
};
// Wear: 'research' (default) = gradual-wear values from the RE-X research reports;
// 'fault' = the severe-fault set in PARTS. Residuals are shares of the maximum
// left after each service [good, typical, poor].
const WEAR={
 research:{
  DPF:{pmax:0.017,onset:250,full:4500,res:{repair:[0.3,0.45,0.6],refurb:[0.04,0.15,0.3],reman:[0.025,0.05,0.075]},
   src:'B · ~1.7% at the 4,500 h ash limit (0.7–6%; Cummins ISB6.7 ash ageing, Tracy 2021); air-pulse removes ~55% of ash, thermal ~85% (SAE 2006-01-3256; FPInnovations)'},
  CAC:{pmax:0.015,onset:500,full:4500,res:{repair:[0.1,0.3,0.7],refurb:[0.075,0.15,0.225],reman:[0.025,0.05,0.075]},
   src:'C · ~0.75% per 0.1 loss of effectiveness, ≈0.20 loss at the IMT derate (Caterpillar E539); a flush restores ~70% (0.3–0.9, assumption)'},
  EGR:{pmax:0.01,onset:0,full:250,res:{repair:[0.125,0.25,0.375],refurb:[0.075,0.15,0.225],reman:[0.025,0.05,0.075]},
   src:'D · ~1% at the fouling plateau (0.5–2%); coolers reach the plateau within 5–80 h (Sobh 2011; ORNL), so a clean re-fouls within the first block'},
  SCR:{pmax:0.003,onset:1000,full:8000,res:{repair:[0.5,0.7,0.9],refurb:[0.3,0.55,0.8],reman:[0.1,0.4,0.7]},
   src:'B · aged catalyst with dosing working costs 0–0.5% fuel (mechanism; Deka et al., ORNL/Cummins); EU durability anchor 8,000 h; desulfation restores ~30%, re-coating ~60%'}}
};
const FOOTPRINT_SOURCES={
 DPF:{repair:'C · lower end of the cleaning-service range (DPF life policy page)',refurb:'B · cleaned DPF incl. wash, dry, test and transport (Yoshimura et al. 2024)',reman:'C · 8.3 kg × 1.22 cores per good unit (Yoshimura 2024; Chalmers/Volvo 2026)',replace:'B/C · 126 kg hardware (Yoshimura 2024) + 0.63 g PGM, half newly mined (ICCT 2021; IPA LCA-3)'},
 CAC:{repair:'D · 10% of new (cleaning and pressure test)',refurb:'D · 20% of new (core and tank repair)',reman:'D · 30% of new (remanufactured exchange)',replace:'C · 9.0 kg aluminium at the EU use mix (10.1 kg CO₂e/kg) + 0.5 kg steel, rolling included (European Aluminium EPR 2024)'},
 EGR:{repair:'D · about 12% of a new valve (cleaning)',refurb:'D · about 25% of a new valve (cooler refurbishment)',reman:'B · remanufactured EGR valve, reviewed LCA (BORG Automotive / Linköping, α 0.43)',replace:'B · new EGR valve, same study (ecoinvent 3.8)'},
 SCR:{repair:'D · cleaning, as for a DPF clean',refurb:'D · about 10% of new',reman:'C · about 20% of new (Cat Reman: 65–87% lower GHG)',replace:'D · ~12.6 kg CO₂e/kg (Yoshimura 2024) × 12.5 kg catalyst + 0.25 g ASC platinum, newly mined (ICCT 2021; IPA LCA-3)'}
};

// Penalty at hours `age` since the last restoration that left `R` (flat to the onset,
// then a straight rise to the maximum at `full` hours).
function penalty(age,R,c){
 if(c.full-c.onset<=0)return c.pmax;
 if(age<=c.onset)return R;
 return Math.min(c.pmax,R+(c.pmax-R)*(age-c.onset)/(c.full-c.onset));
}
// Hours since restoration that give the observed penalty p (inverse of the law above).
function ageFor(p,R,c){
 if(p<=R+1e-12)return 0;
 if(c.pmax-R<=1e-12)return c.full;
 return c.onset+(Math.min(p,c.pmax)-R)/(c.pmax-R)*(c.full-c.onset);
}

function settings(o){
 const part=PARTS[o.part]?o.part:'DPF',base=JSON.parse(JSON.stringify(PARTS[part]));
 const fp=o.footprints||'research';if(FOOTPRINTS[fp])base.co2=Object.assign({},FOOTPRINTS[fp][part]);
 if((o.wear||'research')==='research'){const wv=WEAR.research[part];base.pmax=wv.pmax;base.onset=wv.onset;base.full=wv.full;for(const a in wv.res)base.resid[a]=wv.res[a].map(f=>f*wv.pmax)}
 const c=Object.assign(base,o.component||{});
 const m=Object.assign({},MACHINE,o.machine||{});
 const caseIx=Math.max(0,CASES.indexOf(o.case||'central'));
 const resid={continue:null,replace:0};for(const a of ['repair','refurb','reman'])resid[a]=Array.isArray(c.resid[a])?c.resid[a][caseIx]:c.resid[a];
 const fuelPerH=m.kW*m.load*m.bsfc/1000/m.density;             // healthy fuel, L/h
 const P={fuelPrice:o.fuelPrice??1.5,carbonPrice:o.carbonPrice??122,prodValue:o.prodValue??100};
 const t0=Math.max(0,+o.t0||0),interval=Math.max(m.block,Math.round((+o.interval||1500)/m.block)*m.block);
 const horizon=Math.max(t0+m.block,+o.horizon||10000);
 const pNow=Math.max(0,Math.min(c.pmax,+o.pNow||0)),R0=Math.max(0,Math.min(c.pmax,+(o.pAfter||0)));
 const blocks=[];for(let t=t0;t<horizon-1e-9;t+=m.block)blocks.push({t,L:Math.min(m.block,horizon-t)});
 const checks=[];for(let t=t0;t<horizon-1e-9;t+=interval)checks.push(t);
 return{part,c,m,resid,fuelPerH,P,t0,interval,horizon,pNow,R0,blocks,checks,objective:o.objective||'social',rules:o.rules!==false,allowed:new Set(o.allow||ACTIONS),
  start:{R:Math.min(R0,pNow),last:t0-ageFor(pNow,Math.min(R0,pNow),c),n:{repair:+(o.counts?.repair||0),refurb:+(o.counts?.refurb||0),reman:+(o.counts?.reman||0)},
   at:{repair:-1e9,refurb:t0-(o.sinceRefurb??t0),reman:t0-(o.sinceReman??t0)}}};   // default: the part was fitted at engine hour 0
}

const scalar=(v,S)=>S.objective==='co2'?v.co2:S.objective==='company'?v.eur:v.eur+v.co2*S.P.carbonPrice/1000;
const zero=()=>({co2:0,co2Fuel:0,co2Svc:0,eur:0,fuelEur:0,svcEur:0,downEur:0,litres:0});
const add=(a,b)=>{for(const k in b)a[k]=(a[k]||0)+b[k];return a};

function feasible(a,st,t,S){
 if(a==='continue')return true;
 if(S.allowed&&!S.allowed.has(a)&&!S.forced)return false;
 if(a==='replace'||!S.rules)return true;
 const r=S.c.rules[a];if(!r)return true;
 const p=penalty(t-st.last,st.R,S.c);
 return st.n[a]<r.cap&&(t-st.at[a])>=r.gap&&p>=r.trigger*S.c.pmax-1e-12&&t>=(r.from||0);
}
function apply(a,st,t,S){
 if(a==='continue')return{st,imp:zero()};
 const n=a==='replace'?{repair:0,refurb:0,reman:0}:Object.assign({},st.n),at=a==='replace'?{repair:-1e9,refurb:-1e9,reman:-1e9}:Object.assign({},st.at);
 if(a!=='replace'){n[a]++;at[a]=t}
 const eur=S.c.cost[a]+S.c.down[a]*S.P.prodValue;
 return{st:{R:S.resid[a],last:t,n,at},imp:{co2:S.c.co2[a],co2Fuel:0,co2Svc:S.c.co2[a],eur,fuelEur:0,svcEur:S.c.cost[a],downEur:S.c.down[a]*S.P.prodValue,litres:0}};
}
// One block of running: extra fuel at the penalty in the middle of the block (midpoint convention).
function runBlock(st,b,S){
 const pen=penalty(b.t+b.L/2-st.last,st.R,S.c),litres=S.fuelPerH*b.L*pen,co2=litres*S.m.co2PerL,fuelEur=litres*S.P.fuelPrice;
 return{pen,v:{co2,co2Fuel:co2,co2Svc:0,eur:fuelEur,fuelEur,svcEur:0,downEur:0,litres}};
}
function segment(st,k,S){
 const t1=k+1<S.checks.length?S.checks[k+1]:S.horizon,v=zero();
 for(const b of S.blocks)if(b.t>=S.checks[k]-1e-9&&b.t<t1-1e-9)add(v,runBlock(st,b,S).v);
 return v;
}
const key=(k,st)=>k+'|'+st.R.toFixed(6)+'|'+st.last+'|'+st.n.repair+','+st.n.refurb+','+st.n.reman+'|'+st.at.refurb+'|'+st.at.reman+'|'+st.at.repair;

// Best plan over every later check (exact backward recursion with memo on the state).
function solve(S){
 const memo=new Map();
 function V(k,st){
  if(k>=S.checks.length)return{val:0,acts:[]};
  const id=key(k,st);if(memo.has(id))return memo.get(id);
  let best=null;
  for(const a of ACTIONS){if(!feasible(a,st,S.checks[k],S))continue;
   const {st:s2,imp}=apply(a,st,S.checks[k],S),seg=segment(s2,k,S),rest=V(k+1,s2),val=scalar(imp,S)+scalar(seg,S)+rest.val;
   if(!best||val<best.val-1e-9)best={val,acts:[a,...rest.acts]}}
  memo.set(id,best);return best;
 }
 // every option is valued now (replacement too, for comparison); the plan after it keeps to the allowed options
 const now=ACTIONS.map(a=>{S.forced=true;const can=feasible(a,S.start,S.checks[0],S);S.forced=false;if(!can)return{action:a,feasible:false};
  const {st:s2,imp}=apply(a,S.start,S.checks[0],S),seg=segment(s2,0,S),rest=V(1,s2);
  return{action:a,feasible:true,total:scalar(imp,S)+scalar(seg,S)+rest.val,acts:[a,...rest.acts]}});
 const ok=now.filter(o=>o.feasible&&S.allowed.has(o.action)).sort((x,y)=>x.total-y.total);
 return{now,best:ok[0]};
}
// Play a list of actions (one per check) or a rule through every block; cumulative series for charts.
function play(S,policy){
 let st=S.start;const tot=zero(),series=[],acts=[];let k=-1;const counts={repair:0,refurb:0,reman:0,replace:0};
 for(const b of S.blocks){
  const ci=S.checks.findIndex(t=>Math.abs(t-b.t)<1e-9);
  if(ci>=0){k=ci;let a=typeof policy==='function'?policy(st,ci):policy[ci]||'continue';if(!feasible(a,st,b.t,S)&&policy.strict)a='continue';
   const r=apply(a,st,b.t,S);st=r.st;add(tot,r.imp);acts.push({t:b.t,action:a});if(a!=='continue')counts[a]++}
  const rb=runBlock(st,b,S);add(tot,rb.v);
  series.push({t:b.t+b.L,pen:rb.pen,co2:tot.co2,eur:tot.eur,litres:tot.litres,social:tot.eur+tot.co2*S.P.carbonPrice/1000});
 }
 tot.social=tot.eur+tot.co2*S.P.carbonPrice/1000;tot.objective=scalar(tot,S);
 return{tot,series,acts,counts};
}
// The one-interval rule: at each check, the feasible circular option with the lowest CO2e over the
// next interval only. A benchmark for what planning over every later check adds.
function myopic(S){
 return (st,k)=>{let best=null;for(const a of ['continue','repair','refurb','reman']){if(!feasible(a,st,S.checks[k],S))continue;const r=apply(a,st,S.checks[k],S),v=r.imp.co2+segment(r.st,k,S).co2;if(!best||v<best.v-1e-9)best={a,v}}return best.a};
}

function run(o){
 const S=settings(o),sol=solve(S),always=a=>(st,k)=>a;
 const list=[
  ['best','Best plan',sol.best.acts],
  ['continue','Keep running (do nothing)',always('continue')],
  ['repair','Always repair',always('repair')],
  ['refurb','Always refurbish',always('refurb')],
  ['reman','Always remanufacture',always('reman')],
  ['replace','Always replace',always('replace')],
  ['myopic','One-interval CO₂e rule',myopic(S)]];
 const strategies=list.map(([key,label,p])=>Object.assign({key,label},play(S,p)));
 const replaceNow=play(S,sol.now.find(n=>n.action==='replace').acts);
 const best=strategies[0],cont=strategies[1],first=sol.best.acts[0];
 // Payback of the action taken now: hours until the fuel it saves covers its footprint and its cost.
 let payCo2=null,payEur=null;
 if(first!=='continue'){
  const once=play(S,[first]);
  for(let i=0;i<once.series.length;i++){const s=once.series[i],c=cont.series[i];
   if(payCo2===null&&c.co2-s.co2>=0)payCo2=s.t-S.t0;
   if(payEur===null&&c.eur-s.eur>=0)payEur=s.t-S.t0}
 }
 return{version:VERSION,S,now:sol.now.map(n=>({action:n.action,label:LABEL[n.action],name:n.action==='continue'?LABEL.continue:S.c.names[n.action],feasible:n.feasible,total:n.total,acts:n.acts})),
  choice:first,plan:sol.best.acts.map((a,i)=>({t:S.checks[i],action:a})),strategies,replaceNow,
  savings:{vsContinue:{co2:cont.tot.co2-best.tot.co2,eur:cont.tot.eur-best.tot.eur,litres:cont.tot.litres-best.tot.litres},
   vsReplace:{co2:replaceNow.tot.co2-best.tot.co2,eur:replaceNow.tot.eur-best.tot.eur,litres:replaceNow.tot.litres-best.tot.litres}},
  payback:{co2:payCo2,eur:payEur},baseline:{fuelPerH:S.fuelPerH,litres:S.fuelPerH*(S.horizon-S.t0)}};
}

// Which option is best now, for a grid of extra fuel now (columns) and a second condition (rows).
// rows: 'remaining' hours left in the plan, 'restoration' residual multiplier, 'prodValue' €/machine hour,
// 'newCo2' footprint of a new part as a multiple of its current value.
function map(o,rowsKind,objective){
 const c=PARTS[o.part]||PARTS.DPF,pmax=(o.component&&o.component.pmax)||settings(Object.assign({},o,{component:undefined})).c.pmax;
 const cols=[];for(let i=0;i<=10;i++)cols.push(pmax*i/10);
 const rowDefs={remaining:[500,1000,1500,3000,4500,6000,8000,10000],restoration:[0,0.25,0.5,0.75,1,1.5,2,3],prodValue:[0,25,50,100,150,250,400],newCo2:[1,2,5,10,25,50,100]}[rowsKind]||[];
 const grid=rowDefs.map(r=>cols.map(p=>{
  const q=Object.assign({},o,{pNow:p,pAfter:0,objective:objective||o.objective,counts:{repair:0,refurb:0,reman:0},sinceRefurb:1e9,sinceReman:1e9});
  if(rowsKind==='remaining'){q.horizon=(+o.t0||0)+r}
  if(rowsKind==='prodValue')q.prodValue=r;
  if(rowsKind==='restoration'){const base=JSON.parse(JSON.stringify((o.component&&o.component.resid)||c.resid));for(const a in base)base[a]=base[a].map(v=>Math.min(pmax,v*r));q.component=Object.assign({},o.component||{},{resid:base})}
  if(rowsKind==='newCo2'){const co2=Object.assign({},(FOOTPRINTS[o.footprints||'research']||{})[o.part]||c.co2,(o.component&&o.component.co2)||{});co2.replace*=r;q.component=Object.assign({},o.component||{},{co2})}
  const S=settings(q);return solve(S).best.acts[0];
 }));
 return{cols,rows:rowDefs,grid,rowsKind};
}
// Lowest extra fuel now at which acting beats keeping running, for CO2e and for cost.
function threshold(o){
 const pmax=(o.component&&o.component.pmax)||settings(Object.assign({},o,{component:undefined})).c.pmax,out={};
 for(const obj of ['co2','company']){out[obj]=null;
  for(let i=0;i<=40;i++){const p=pmax*i/40,S=settings(Object.assign({},o,{pNow:p,objective:obj})),a=solve(S).best.acts[0];if(a!=='continue'){out[obj]={pNow:p,action:a};break}}}
 return out;
}

return{VERSION,ACTIONS,LABEL,SHORT,MACHINE,PARTS,CASES,FOOTPRINTS,FOOTPRINT_SOURCES,WEAR,penalty,ageFor,settings,solve,play,run,map,threshold};
});
