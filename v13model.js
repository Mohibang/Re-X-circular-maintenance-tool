// RE-X 13 life-policy model for the diesel particulate filter.
// Wear: non-homogeneous gamma process on ash load x (1 = OEM ash service limit).
// Restoration: arithmetic reduction of degradation (ARD1) with a diminishing factor per repeat.
// Decision: finite-horizon backward induction over inspection epochs.
// Pure functions: runs in the browser (window.rex13) and in Node (module.exports).
(function(root){
'use strict';

// ---------- numerics ----------
function gammaln(z){
 const c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
 if(z<0.5)return Math.log(Math.PI/Math.sin(Math.PI*z))-gammaln(1-z);
 z-=1;let x=c[0];for(let i=1;i<9;i++)x+=c[i]/(z+i);const t=z+7.5;
 return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
}
// Regularised lower incomplete gamma P(a,x).
function gammaP(a,x){
 if(x<=0)return 0;
 const lg=-x+a*Math.log(x)-gammaln(a);
 if(x<a+1){let ap=a,sum=1/a,del=sum;for(let n=0;n<1000;n++){ap++;del*=x/ap;sum+=del;if(Math.abs(del)<Math.abs(sum)*1e-15)break}return Math.min(1,sum*Math.exp(lg))}
 let b=x+1-a,c=1e300,d=1/b,h=d;
 for(let i=1;i<1000;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-300)d=1e-300;c=b+an/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<1e-15)break}
 return Math.max(0,1-Math.exp(lg)*h);
}
function gammaCdf(x,shape,scale){return x<=0?0:gammaP(shape,x/scale)}
function gammaQuantile(p,shape,scale){
 let lo=0,hi=shape*scale*(1+12/Math.sqrt(shape))+12*scale;
 while(gammaCdf(hi,shape,scale)<p)hi*=2;
 for(let i=0;i<90;i++){const m=(lo+hi)/2;if(gammaCdf(m,shape,scale)<p)lo=m;else hi=m}
 return (lo+hi)/2;
}
function rng(seed){let a=seed>>>0||1;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function normal(r){let u=0,v=0;while(!u)u=r();while(!v)v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}

// ---------- parameters, with provenance ----------
// grade: A measured/regulation on matching engines, B other engine class or conflicting measured,
// C modelled/analogue/OEM claim, D assumption, U your decision setting (not sampled).
const PARAMS=[
 // context
 ['context','fuelRate','Engine fuel use, healthy',15.45,'L/h','A',[12.9,16.5],'Thesis basis: 120 kW × 0.52 load × 208 g/kWh. Finnish harvester and forwarder fleets 12.9–16.5 L/h (Pesonen et al. 2026).'],
 ['context','fuelPrice','Diesel price',1.20,'€/L','U',null,'Your price.'],
 ['context','co2PerL','Diesel CO₂e factor',3.24,'kg CO₂e/L','U',null,'Well-to-wheel, thesis basis. Enter 2.68 for tailpipe only. A scope choice, so it is not varied in the uncertainty test.'],
 ['context','carbonPrice','Carbon value',122,'€/t CO₂e','U',[73,230],'EU Handbook on External Costs of Transport 2019 central €100/t (€2016) × Finnish HICP 1.215 to €2025. Range 73–230.'],
 ['context','noxPrice','NOx damage cost',4.25,'€/kg','U',[4.25,21.5],'Handbook 2019, Finland outside cities, €2025. EU27 central 21.5 (Environmental Prices Handbook 2024).'],
 ['context','noxGph','Engine NOx, healthy',25,'g/h','A',[20,30],'Stage V limit 0.4 g/kWh at 62.4 kW average load.'],
 ['context','prodValue','Value of one machine hour',100,'€/h','U',[50,150],'What one hour of lost output costs you. Used for downtime and power derates.'],
 ['context','annualHours','Engine hours per year',1900,'h/yr','B',[1500,2000],'Finnish harvesters and forwarders about 1,800–2,000 h/yr (Pesonen et al. 2026).'],
 ['context','discount','Discount rate, real',3,'%/yr','U',[2,4],'EU Better Regulation Toolbox 2025, Tool #64.'],
 ['context','epochH','Inspection interval',1500,'h','U',null,'Thesis interval.'],
 ['context','horizonH','Hours to plan',10000,'h','U',null,'Thesis horizon.'],
 ['context','terminalWeight','Weight on condition at the end',0.5,'×','D',[0,1],'Share of the cost to restore the filter at the end of the plan that is counted. 0 ignores it; 1 counts it fully.'],
 // wear
 ['wear','serviceLimitH','Ash service interval',4500,'h','A',[3000,8000],'Deere 3,000–8,000 h below 130 kW, Kubota 3,000 h, Cummins 5,000 h, EPA minimum 3,000/4,500 h.'],
 ['wear','b','Wear growth with engine age',1.1,'exponent','D',[1,1.25],'Above 1 means ash builds faster as the engine ages and burns more oil. Assumption.'],
 ['wear','cv','Spread of ash build-up per interval',0.3,'CV','D',[0.15,0.5],'Coefficient of variation of one interval’s ash increment. Assumption.'],
 ['wear','oilAsh','Oil sulfated ash',1.0,'% SA','U',[0.4,1.0],'Ash rate scales with oil ash. Low-ash oil (0.4%) cut ash load 56% on a Cummins ISB6.7 (Chevron Delo, SAE 2019-01-0732).'],
 ['wear','oilUse','Oil consumption',1.0,'× nominal','U',[0.5,3],'Ash rate scales with oil burned.'],
 // penalty
 ['penalty','dpAshMax','Ash pressure-drop rise at the limit',7,'kPa','C',[5,10],'Cross-checked against FPInnovations SAE 2023-01-0376 and Tracy (MIT 2021).'],
 ['penalty','slope','Fuel per kPa of backpressure',0.11,'%/kPa','B',[0.09,0.25],'Δfuel ≈ ΔP/BMEP (Tracy 2021, Eq. 1.23) at about 0.9 MPa duty BMEP; 0.25 at light load.'],
 ['penalty','deepShare','Share of the rise from early deep-bed ash',0.4,'fraction','B',[0.3,0.5],'Deep-bed filtration raises ΔP fast in the first few g/L (Bahr; Monahan).'],
 ['penalty','onset','Deep-bed ash scale',0.125,'× limit','B',[0.1,0.25],'About 5 g/L of 40 g/L.'],
 ['penalty','regenShare','Fuel used by regeneration, clean filter',1.5,'% of fuel','C',[0.5,3],'Forestry exhaust at 200–250 °C sits below the ~330 °C passive balance point (Sala et al. 2022; Emberger et al. 2023). Line-haul 0.15–0.5%, bus/coach 0.6–1.8%.'],
 ['penalty','regenMult','Regeneration frequency at the limit',1.6,'× clean','B',[1.6,2.0],'Ash raises regeneration frequency 1.6–2× (Sappok & Wong 2010).'],
 // limits
 ['limits','level1','Ash warning and first derate',100,'% of limit','C',[90,110],'Engine computer ash index; first derate step at Level 1 (Yanmar ladder).'],
 ['limits','level2','Ash severe derate',125,'% of limit','C',[115,135],'Second derate step; the plan never chooses to keep running at or above it.'],
 ['limits','power1','Power at first derate',85,'% of rated','C',[80,90],'Yanmar Tier 4F: Level 1 → 85%.'],
 ['limits','power2','Power at severe derate',50,'% of rated','C',[40,60],'Yanmar Tier 4F: Level 2 → 50%.'],
 // faults
 ['faults','faultP','Soot fault chance per 1,500 h, clean filter',2,'%','D',[0.5,10],'Failed or interrupted regeneration needing a recovery regeneration. Assumption.'],
 ['faults','faultK','Rise in fault chance at the ash limit',2,'× per unit ash','D',[1,3],'Assumption: a loaded filter regenerates more often and fails more.'],
 ['faults','faultPenalty','Extra fuel while blocked',30,'%','B',[10,30],'Blocked DPF, +30% fuel (Huang et al. 2019, binary fault).'],
 ['faults','faultHours','Hours run before the fault is fixed',20,'h','D',[5,50],'Assumption.'],
 ['faults','faultCost','Recovery regeneration service',400,'€','D',[200,800],'Assumption.'],
 ['faults','faultDown','Downtime for a fault',4,'h','D',[2,8],'Assumption.'],
 ['faults','faultNOx','Extra NO while blocked',8.44,'× healthy','B',[2,8.44],'Blocked DPF raised NO by 844% (Huang et al. 2019).'],
 ['faults','sinterStep','Ash that a fault bakes in for good',5,'% of limit','D',[0,10],'Recovery regenerations above 800–900 °C sinter ash so cleaning cannot remove it. Size assumed.'],
 // actions
 ['repair','repairRho','Air-pulse clean: ash removed',55,'%','D',[40,70],'Air cleaning removed over 55% of deposits in 10 min (SAE 2006-01-3256).'],
 ['repair','repairCost','Air-pulse clean: price',300,'€','D',[200,450],'Assumption.'],
 ['repair','repairCo2','Air-pulse clean: footprint',3,'kg CO₂e','C',[1,8],'Lower end of cleaning-service range.'],
 ['repair','repairDown','Air-pulse clean: downtime',2,'h','D',[1,8],'Assumption.'],
 ['refurb','refurbRho','Thermal clean: ash removed',85,'%','B',[70,96],'Up to 96% deposit removal (FPInnovations); ΔP recovers more than ash (Fox 2020).'],
 ['refurb','refurbCost','Thermal clean: price',680,'€','C',[540,800],'Filtermaster truck price list.'],
 ['refurb','refurbCo2','Thermal clean: footprint',8.3,'kg CO₂e','B',[3,15],'Remanufactured DPF incl. wash, dry, test, transport (Yoshimura et al. 2024).'],
 ['refurb','refurbDown','Thermal clean: downtime',4,'h','D',[2,24],'With an exchange unit. Up to 24 h without one.'],
 ['cleaning','delta','Effect kept on each repeat clean',0.9,'×','D',[0.8,1],'Each repeat clean removes this share of what the one before removed. Assumption.'],
 ['cleaning','maxCleans','Cleanings before the filter is retired',3,'count','C',[2,3],'Filters can be cleaned only a few times (MIT; MECA).'],
 ['cleaning','cleanableR','Highest baked-in ash still worth cleaning',60,'% of limit','D',[40,80],'Assumption.'],
 ['reman','remanAvail','Remanufactured exchange unit available',1,'yes/no','U',null,'Exchange pool or reman supplier.'],
 ['reman','remanCost','Reman unit: price',1925,'€','C',[1240,2340],'About 70% of new (45–85%).'],
 ['reman','remanCo2','Reman unit: footprint',10.1,'kg CO₂e','C',[5,20],'8.3 kg per unit × 1.22 cores per good unit (Yoshimura 2024; Chalmers/Volvo 2026).'],
 ['reman','remanDown','Reman unit: downtime',3,'h','D',[2,8],'Swap.'],
 ['replace','newCost','New filter: price',2750,'€','C',[2500,3000],'Vendor range.'],
 ['replace','newCo2','New filter hardware: footprint',126,'kg CO₂e','B',[100,250],'Yoshimura et al. 2024, ~10 kg construction-machinery DPF.'],
 ['replace','pgm','Platinum-group metal in the filter',0.63,'g','C',[0.6,4.5],'Euro VI baseline loading 0.097 g/L × 1.4× displacement (ICCT 2021); Shao 2025 up to ~4 g.'],
 ['replace','primaryShare','Share of that metal newly mined',50,'%','D',[0,100],'IPA LCA-3: primary Pt 36.8, Pd 28.1 kg CO₂e/g; recycled about 0.49.'],
 ['replace','newDown','New filter: downtime',3,'h','D',[2,8],'Swap.'],
 ['replace','includeDoc','Replacement includes the DOC',0,'yes/no','U',null,'Adds 4.4 g PGM (3.5 Pt + 0.9 Pd), up to 154 kg CO₂e if all newly mined.']
];
// Hard limits: values outside these break the model, whatever the evidence says.
const PCT=['regenShare','faultP','faultPenalty','sinterStep','repairRho','refurbRho','primaryShare','discount'];
const LIMITS=Object.assign(Object.fromEntries(PCT.map(k=>[k,[0,100]])),{
 fuelRate:[0.1,200],fuelPrice:[0,20],carbonPrice:[0,2000],noxPrice:[0,500],noxGph:[0,1000],prodValue:[0,5000],annualHours:[100,8760],discount:[0,20],
 epochH:[50,20000],horizonH:[100,60000],terminalWeight:[0,1],serviceLimitH:[100,50000],b:[0.5,2],cv:[0.05,2],oilAsh:[0,3],oilUse:[0,10],
 dpAshMax:[0,50],slope:[0,2],deepShare:[0,1],onset:[0.01,1],regenShare:[0,20],regenMult:[1,5],
 level1:[50,150],level2:[55,160],power1:[1,100],power2:[1,100],faultK:[0,20],faultHours:[0,500],faultCost:[0,20000],faultDown:[0,200],faultNOx:[0,50],sinterStep:[0,50],
 repairCost:[0,20000],repairCo2:[0,1000],repairDown:[0,200],refurbCost:[0,20000],refurbCo2:[0,1000],refurbDown:[0,200],delta:[0,1],maxCleans:[0,3],cleanableR:[0,80],
 remanCost:[0,50000],remanCo2:[0,5000],remanDown:[0,200],newCost:[0,50000],newCo2:[0,10000],pgm:[0,50],newDown:[0,200],remanAvail:[0,1],includeDoc:[0,1]});
const INTEGER=['maxCleans'];
// Problems with a parameter set, each {key, message}; empty when it can run.
function problems(P){
 const out=[];
 for(const [,key,label,,unit] of PARAMS){
  const v=P[key];if(v===undefined)continue;const [lo,hi]=LIMITS[key]||[0,Infinity];
  if(!Number.isFinite(v))out.push({key,message:label+': enter a number'});
  else if(v<lo||v>hi)out.push({key,message:label+': use '+lo+' to '+hi+(unit==='%'||unit.startsWith('% ')?'%':['count','yes/no','fraction','×','exponent','CV'].includes(unit)?'':' '+unit)+(key==='maxCleans'?' (this version tracks up to 3 cleanings)':'')});
  else if(INTEGER.includes(key)&&Math.round(v)!==v)out.push({key,message:label+': use a whole number'});
 }
 if(Number.isFinite(P.level1)&&Number.isFinite(P.level2)&&P.level2<=P.level1)out.push({key:'level2',message:'Severe derate must be above the warning level'});
 if(P.horizonH/P.epochH>40)out.push({key:'horizonH',message:'Hours to plan ÷ inspection interval must be 40 or fewer'});
 return out;
}
function clampParams(P){
 const Q=Object.assign({},P);
 for(const k in LIMITS)if(Number.isFinite(Q[k])){const [lo,hi]=LIMITS[k];Q[k]=Math.min(hi,Math.max(lo,Q[k]));if(INTEGER.includes(k))Q[k]=Math.round(Q[k])}
 if(Q.level2<=Q.level1)Q.level2=Math.min(160,Q.level1+5);
 return Q;
}
const INFO=Object.fromEntries(PARAMS.map(([group,key,label,value,unit,grade,range,source])=>[key,{group,key,label,value,unit,grade,range,source}]));
function defaults(){return Object.fromEntries(PARAMS.map(p=>[p[1],p[3]]))}

const ACTIONS=['continue','repair','refurb','reman','replace'];
const ACTION_LABEL={continue:'Keep running',repair:'Air-pulse clean',refurb:'Thermal clean',reman:'Remanufactured unit',replace:'New filter'};
const DX=0.05,NX=33,NR=17,NM=4,NS=NX*NR*NM; // x 0–160% of limit; baked-in ash 0–80%; cleanings 0–3
const XS=Array.from({length:NX},(_,i)=>i*DX);
const idx=(i,r,m)=>(m*NR+r)*NX+i;
function decode(s){const i=s%NX,q=(s-i)/NX,r=q%NR,m=(q-r)/NR;return{i,r,m,x:i*DX,R:r*DX}}

// Extra fuel from ash, % of engine fuel.
function penalty(x,P){
 const w=P.deepShare,x0=P.onset;
 return P.slope*P.dpAshMax*(w*(1-Math.exp(-x/x0))+(1-w)*x)+P.regenShare*(P.regenMult-1)*x;
}
function pgmFactor(share){return share*34.64+(1-share)*0.49} // kg CO2e per g, cDPF Pt:Pd 3:1
function actionImpact(a,P){
 const prod=P.prodValue;
 if(a==='continue')return{cost:0,down:0,co2:0};
 if(a==='repair')return{cost:P.repairCost,down:P.repairDown,co2:P.repairCo2};
 if(a==='refurb')return{cost:P.refurbCost,down:P.refurbDown,co2:P.refurbCo2};
 if(a==='reman')return{cost:P.remanCost,down:P.remanDown,co2:P.remanCo2};
 const s=P.primaryShare/100;
 const co2=P.newCo2+P.pgm*pgmFactor(s)+(P.includeDoc?4.4*(s*35.04+(1-s)*0.49):0);
 return{cost:P.newCost,down:P.newDown,co2};
}
function feasible(a,st,P,first,flags){
 if(first&&flags.cracked&&(a==='continue'||a==='repair'||a==='refurb'))return false;
 if(a==='continue')return st.x<P.level2/100-1e-9;
 if(a==='repair'||a==='refurb')return st.m<Math.round(P.maxCleans)&&st.R<P.cleanableR/100-1e-9;
 if(a==='reman')return !!P.remanAvail;
 return true;
}
// Post-action states as grid weights.
function post(a,st,P){
 let x=st.x,R=st.R,m=st.m;
 if(a==='repair'||a==='refurb'){
  const rho=(a==='repair'?P.repairRho:P.refurbRho)/100,e=rho*Math.pow(P.delta,m);
  x=R+(1-e)*(x-R);R=x;m=Math.min(NM-1,m+1);
 }else if(a==='reman'){x=0.02;R=0;m=0}
 else if(a==='replace'){x=0;R=0;m=0}
 const r=Math.max(0,Math.min(NR-1,Math.round(R/DX)));
 return spread(Math.max(x,r*DX),r,m);
}
function spread(x,r,m){
 const f=Math.min(NX-1,Math.max(0,x/DX)),i0=Math.floor(f),w=f-i0;
 if(i0>=NX-1||w<1e-9)return[[idx(Math.min(i0,NX-1),r,m),1]];
 return[[idx(i0,r,m),1-w],[idx(i0+1,r,m),w]];
}

// Epoch timing.
function epochs(P,engineNow){
 const out=[];let t=engineNow,left=P.horizonH;
 while(left>1e-6){const L=Math.min(P.epochH,left);out.push({t,L});t+=L;left-=L}
 return out;
}
function scalar(v,P,mode){
 if(mode==='co2')return v.co2;
 if(mode==='company')return v.eur;
 return v.eur+v.co2/1000*P.carbonPrice+v.nox*P.noxPrice;
}
// Wear kernel for one epoch: transition from each post-action ash bin, and expected costs.
const J=40,K=10;
function kernel(ep,P){
 const rate=(P.oilAsh/1.0)*P.oilUse,S=P.serviceLimitH;
 const mu=rate*(Math.pow(ep.t+ep.L,P.b)-Math.pow(ep.t,P.b))/Math.pow(S,P.b);
 const shape=1/(P.cv*P.cv),scale=mu*P.cv*P.cv;
 const inc=Array.from({length:J},(_,j)=>mu>0?gammaQuantile((j+0.5)/J,shape,scale):0);
 const T=[],wear=[],l1=P.level1/100,l2=P.level2/100;
 const fuelEpoch=P.fuelRate*ep.L;
 const faultFuel=P.faultPenalty/100*P.fuelRate*P.faultHours;
 const faultNOx=P.faultNOx*P.noxGph*P.faultHours/1000;
 for(let i=0;i<NX;i++){
  const x=XS[i],row=new Float64Array(NX);let pen=0,h1=0,h2=0,xb=0;
  for(let j=0;j<J;j++){
   const d=inc[j];
   for(let k=0;k<K;k++){const xx=x+d*(k+0.5)/K;pen+=penalty(xx,P);xb+=xx;if(xx>=l1)h1++;if(xx>=l2)h2++}
   const f=Math.min(NX-1,(x+d)/DX),a=Math.floor(f),w=f-a;
   row[a]+=(1-w)/J;if(a+1<NX)row[a+1]+=w/J;else row[a]+=w/J;
  }
  const n=J*K;pen/=n;xb/=n;h1=h1/n*ep.L;h2=h2/n*ep.L;
  const hz=Math.min(0.95,P.faultP/100*(ep.L/1500)*(1+P.faultK*xb));
  const extra=pen/100*fuelEpoch;
  const derate=P.prodValue*((1-P.power1/100)*(h1-h2)+(1-P.power2/100)*h2);
  const fuelL=extra+hz*faultFuel;
  const fuelEur=fuelL*P.fuelPrice,outEur=derate+hz*P.faultDown*P.prodValue,svcEur=hz*P.faultCost;
  wear.push({pen,h1,hz,fuelL,co2:fuelL*P.co2PerL,nox:hz*faultNOx,eur:fuelEur+outEur+svcEur,
   parts:{fuel:fuelEur,services:svcEur,output:outEur},faults:hz});
  T.push(row);
 }
 return{T,wear,mu,ep};
}
function build(P,engineNow){
 const eps=epochs(P,engineNow);
 return{P,eps,K:eps.map(ep=>kernel(ep,P)),beta:eps.map(ep=>Math.pow(1+P.discount/100,-ep.L/P.annualHours))};
}
const sinterSteps=P=>Math.max(0,Math.round(P.sinterStep/100/DX));
// Expected next value from a post-action state.
function nextValue(k,s,V,P){
 const {i,r,m}=decode(s),row=k.T[i],hz=k.wear[i].hz,sn=sinterSteps(P),r2=Math.min(NR-1,r+sn);
 let v=0;
 for(let j=0;j<NX;j++){const p=row[j];if(!p)continue;v+=p*((1-hz)*V[idx(j,r,m)]+hz*V[idx(Math.max(j,r2),r2,m)])}
 return v;
}
function actionScalar(a,P,mode){const im=actionImpact(a,P);return scalar({eur:im.cost+im.down*P.prodValue,co2:im.co2,nox:0},P,mode)}
function terminal(P,mode){
 const V=new Float64Array(NS);
 for(let s=0;s<NS;s++){
  const st=decode(s);let best=Infinity;
  for(const a of ['repair','refurb','reman','replace'])if(feasible(a,st,P,false,{}))best=Math.min(best,actionScalar(a,P,mode));
  V[s]=P.terminalWeight*Math.min(1,st.x/(P.level1/100))*best;
 }
 return V;
}
// Backward induction.
function solve(model,mode,flags={}){
 const {P,K:ks,beta}=model,N=ks.length,disc=mode!=='co2';
 const V=new Array(N+1),pol=new Array(N),PD=new Array(N);
 V[N]=terminal(P,mode);
 const act=Object.fromEntries(ACTIONS.map(a=>[a,actionScalar(a,P,mode)]));
 for(let n=N-1;n>=0;n--){
  const k=ks[n],b=disc?beta[n]:1,pd=new Float64Array(NS);
  for(let s=0;s<NS;s++){const {i}=decode(s);pd[s]=scalar(k.wear[i],P,mode)+b*nextValue(k,s,V[n+1],P)}
  PD[n]=pd;
  const v=new Float64Array(NS),pl=new Int8Array(NS);
  for(let s=0;s<NS;s++){
   const st=decode(s);let best=Infinity,ba=-1;
   for(let a=0;a<ACTIONS.length;a++){
    if(!feasible(ACTIONS[a],st,P,n===0,flags))continue;
    let q=act[ACTIONS[a]];for(const [t,w] of post(ACTIONS[a],st,P))q+=w*pd[t];
    if(q<best-1e-9){best=q;ba=a}
   }
   v[s]=best;pl[s]=ba;
  }
  V[n]=v;pol[n]=pl;
 }
 return{V,pol,PD,mode};
}
function startDist(state){
 const d=new Float64Array(NS),r=Math.max(0,Math.min(NR-1,Math.round(state.R/DX))),m=Math.max(0,Math.min(NM-1,state.m|0));
 for(const [s,w] of spread(Math.max(state.x,r*DX),r,m))d[s]+=w;
 return d;
}
// The value of each action now, then following the best plan.
function nowOptions(model,sol,state,flags={}){
 const {P}=model,pd=sol.PD[0],st0=startDist(state),out=[];
 for(const a of ACTIONS){
  let q=0,ok=true;
  for(let s=0;s<NS;s++){if(!st0[s])continue;const st=decode(s);if(!feasible(a,st,P,true,flags)){ok=false;break}
   let v=actionScalar(a,P,sol.mode);for(const [t,w] of post(a,st,P))v+=w*pd[t];q+=st0[s]*v}
  out.push({action:a,label:ACTION_LABEL[a],feasible:ok,total:ok?q:null});
 }
 return out;
}

// ---------- strategies ----------
function rulePolicy(name,model,mode,flags={}){
 const {P,K:ks}=model;
 return (n,s)=>{
  const st=decode(s),ok=a=>feasible(a,st,P,n===0,flags);
  const restore=()=>ok('refurb')?'refurb':ok('reman')?'reman':'replace';
  if(name==='runToLimit')return ok('continue')?'continue':restore();
  if(name==='oem'){const ahead=st.x+ks[n].mu;return ahead>=P.level1/100&&n<ks.length?restore():ok('continue')?'continue':restore()}
  if(name==='alwaysReman')return ok('reman')?'reman':'replace';
  if(name==='myopic'){ // thesis rule: event CO2e + next-interval extra CO2e, no replacement, no economics
   let best=Infinity,ba='continue';
   for(const a of ['continue','repair','refurb','reman']){if(!ok(a))continue;let q=actionImpact(a,P).co2;for(const [t,w] of post(a,st,P))q+=w*ks[n].wear[decode(t).i].co2;if(q<best-1e-9){best=q;ba=a}}
   return ok(ba)?ba:'replace';
  }
  return 'continue';
 };
}
function tablePolicy(sol){return (n,s)=>ACTIONS[sol.pol[n][s]]}
// Exact forward propagation of the state distribution under a policy.
function evaluate(model,policy,state,mode,Vterm){
 const {P,K:ks,beta,eps}=model,N=ks.length,disc=mode!=='co2';
 let dist=startDist(state),df=1;
 const tot={objective:0,eur:0,npv:0,co2:0,fuelL:0,nox:0,derateH:0,faults:0,counts:Object.fromEntries(ACTIONS.map(a=>[a,0])),parts:{fuel:0,services:0,output:0,carbon:0,nox:0,end:0}};
 const path=[];
 for(let n=0;n<N;n++){
  const k=ks[n],postD=new Float64Array(NS),probs=Object.fromEntries(ACTIONS.map(a=>[a,0]));
  let xPre=0;
  for(let s=0;s<NS;s++){
   const p=dist[s];if(p<1e-12)continue;const st=decode(s),a=policy(n,s);xPre+=p*st.x;
   const im=actionImpact(a,P),v={eur:im.cost+im.down*P.prodValue,co2:im.co2,nox:0,parts:{fuel:0,services:im.cost,output:im.down*P.prodValue}};
   add(tot,v,p,df,P,mode);probs[a]+=p;if(a!=='continue')tot.counts[a]+=p;
   for(const [t,w] of post(a,st,P))postD[t]+=p*w;
  }
  const next=new Float64Array(NS),sn=sinterSteps(P);let pen=0,xPost=0;
  for(let s=0;s<NS;s++){
   const q=postD[s];if(q<1e-12)continue;const {i,r,m}=decode(s),wv=k.wear[i];
   add(tot,wv,q,df,P,mode);tot.derateH+=q*wv.h1;tot.faults+=q*wv.faults;pen+=q*wv.pen;xPost+=q*XS[i];
   const row=k.T[i],r2=Math.min(NR-1,r+sn);
   for(let j=0;j<NX;j++){const pr=row[j];if(!pr)continue;next[idx(j,r,m)]+=q*pr*(1-wv.hz);next[idx(Math.max(j,r2),r2,m)]+=q*pr*wv.hz}
  }
  path.push({t:eps[n].t,L:eps[n].L,xPre,xPost,pen,probs});
  dist=next;if(disc)df*=beta[n];
 }
 let term=0;for(let s=0;s<NS;s++)if(dist[s])term+=dist[s]*Vterm[s];
 tot.objective+=df*term;tot.terminal=df*term;tot.parts.end=df*term;
 let xEnd=0;for(let s=0;s<NS;s++)xEnd+=dist[s]*decode(s).x;
 return{tot,path,xEnd};
}
function add(tot,v,p,df,P,mode){
 tot.objective+=p*df*scalar(v,P,mode);
 const dm=mode==='co2'?1:df,pt=tot.parts;pt.fuel+=p*dm*v.parts.fuel;pt.services+=p*dm*v.parts.services;pt.output+=p*dm*v.parts.output;pt.carbon+=p*dm*v.co2/1000*P.carbonPrice;pt.nox+=p*dm*v.nox*P.noxPrice;tot.eur+=p*v.eur;tot.npv+=p*df*v.eur;tot.co2+=p*v.co2;tot.nox+=p*v.nox;if(v.fuelL)tot.fuelL+=p*v.fuelL;
}
const STRATEGIES=[
 ['optimal','Best plan'],
 ['oem','Clean before the ash limit'],
 ['runToLimit','Run to the derate limit'],
 ['myopic','One-interval CO₂e rule (thesis-style)'],
 ['alwaysReman','Remanufacture at every inspection']
];
/**
 * Plan a filter over the horizon.
 * @param {object} Pin  parameter overrides (keys of PARAMS); missing keys take the research defaults
 * @param {{x:number,R:number,m:number,engineNow:number}} state  ash load and baked-in ash (fractions of the ash limit), cleanings so far, engine hours now
 * @param {'social'|'company'|'co2'} mode  what the plan minimises
 * @param {{cracked?:boolean}} flags  restrictions on the first decision
 * @returns {{P,model,sol,strategies:Array,now:Array}}  strategies[0] is the best plan
 */
function run(Pin={},state={x:0,R:0,m:0,engineNow:0},mode='social',flags={}){
 const P=clampParams(Object.assign(defaults(),Pin));
 const model=build(P,state.engineNow||0),sol=solve(model,mode,flags),Vt=sol.V[model.K.length];
 const res={P,model,sol,mode,state,flags,strategies:[]};
 for(const [key,label] of STRATEGIES){
  const pol=key==='optimal'?tablePolicy(sol):rulePolicy(key,model,mode,flags);
  res.strategies.push(Object.assign({key,label},evaluate(model,pol,state,mode,Vt)));
 }
 res.now=nowOptions(model,sol,state,flags);
 return res;
}
// Policy map: action at each ash level and epoch, for a given cleaning count and baked-in ash.
function policyMap(res,m,r){
 const {sol,model}=res;
 return model.K.map((k,n)=>XS.map((x,i)=>{if(i<r)return null;const a=sol.pol[n][idx(i,r,m)];return a<0?null:ACTIONS[a]}));
}

// ---------- uncertainty ----------
function triangular(u,a,c,b){if(b<=a)return a;const f=(c-a)/(b-a);return u<f?a+Math.sqrt(u*(b-a)*(c-a)):b-Math.sqrt((1-u)*(b-a)*(b-c))}
function sample(P,r){
 const Q=Object.assign({},P);
 for(const [,key,,,,grade,range] of PARAMS){
  if(grade==='U'||grade==='A'&&!range)continue;
  const v=P[key];let x=v;
  const [rlo,rhi]=range||[-Infinity,Infinity];
  if(grade==='A'||grade==='B'){ // triangular around the value, cut to the evidence range (one-sided at an edge, never a spike)
   const w=grade==='A'?0.1:0.3,lo=Math.max(rlo,v*(1-w)),hi=Math.min(rhi,v*(1+w));x=triangular(r(),lo,Math.min(hi,Math.max(lo,v)),hi);
  }else if(grade==='C'){ // lognormal ×/÷1.6, redrawn until inside the range
   let tries=0;do{x=v*Math.exp(Math.log(1.6)*normal(r))}while((x<rlo||x>rhi)&&++tries<60);
   if(x<rlo||x>rhi)x=rlo+r()*(rhi-rlo);
  }else if(grade==='D'&&range){x=rlo>0?Math.exp(Math.log(rlo)+r()*(Math.log(rhi)-Math.log(rlo))):rlo+r()*(rhi-rlo)}
  Q[key]=key==='maxCleans'?Math.round(x):x;
 }
 if(Q.level2<=Q.level1+5)Q.level2=Q.level1+5;
 return Q;
}
// Paired Monte Carlo: the best plan is fixed from the central values and re-evaluated, not re-optimised.
// Step-wise so a page can run it in slices: runner.step(n) does n draws; runner.result() summarises.
const SAMPLED=PARAMS.filter(p=>p[5]!=='U'&&!(p[5]==='A'&&!p[6])).map(p=>p[1]);
function uncertaintyRunner(res,draws=200,seed=13){
 const r=rng(seed),{P,state,mode,flags,sol}=res,keys=STRATEGIES.map(s=>s[0]);
 const vals=Object.fromEntries(keys.map(k=>[k,[]])),best=Object.fromEntries(keys.map(k=>[k,0])),samples=[],lost=[];
 let done=0;
 return{
  get done(){return done},draws,
  step(n=1){
   for(const end=Math.min(draws,done+n);done<end;done++){
    const Q=sample(P,r),model=build(Q,state.engineNow||0),Vt=terminal(Q,mode),row={};
    for(const k of keys){const pol=k==='optimal'?tablePolicy(sol):rulePolicy(k,model,mode,flags);row[k]=evaluate(model,pol,state,mode,Vt).tot.objective;vals[k].push(row[k])}
    let bk=keys[0];for(const k of keys)if(row[k]<row[bk]-1e-9)bk=k;best[bk]++;
    samples.push(Q);lost.push(bk!=='optimal');
   }
   return done>=draws;
  },
  result(){
   const n=Math.max(1,done),q=(a,p)=>{if(!a.length)return NaN;const s=[...a].sort((x,y)=>x-y),h=(s.length-1)*p,lo=Math.floor(h);return s[lo]+(s[Math.min(s.length-1,lo+1)]-s[lo])*(h-lo)};
   const beat=vals.optimal.filter((v,i)=>v<=vals.runToLimit[i]+1e-9).length/n;
   // Which values differ most between the draws the best plan lost and the ones it won (standardised mean difference).
   const drivers=[],nl=lost.filter(Boolean).length;
   if(nl>0&&nl<done)for(const k of SAMPLED){
    const xs=samples.map(Q=>Q[k]),m=xs.reduce((a,b)=>a+b,0)/xs.length,sd=Math.sqrt(xs.reduce((a,b)=>a+(b-m)*(b-m),0)/xs.length);
    if(!(sd>1e-12))continue;let ml=0,mw=0;xs.forEach((x,i)=>{if(lost[i])ml+=x;else mw+=x});ml/=nl;mw/=done-nl;
    drivers.push({key:k,label:INFO[k].label,effect:(ml-mw)/sd,direction:ml>mw?'higher':'lower'});
   }
   drivers.sort((a,b)=>Math.abs(b.effect)-Math.abs(a.effect));
   return{draws:done,beatRunToLimit:beat,lostDraws:nl,drivers:drivers.slice(0,3).filter(d=>Math.abs(d.effect)>=0.3),
    rows:keys.map(k=>({key:k,label:STRATEGIES.find(s=>s[0]===k)[1],p10:q(vals[k],0.1),p50:q(vals[k],0.5),p90:q(vals[k],0.9),probBest:best[k]/n}))};
  }
 };
}
function uncertainty(res,draws=200,seed=13){const u=uncertaintyRunner(res,draws,seed);u.step(draws);return u.result()}

const api={version:'13.1.0',PARAMS,INFO,LIMITS,problems,clampParams,uncertaintyRunner,triangular,defaults,ACTIONS,ACTION_LABEL,STRATEGIES,XS,DX,NX,NR,NM,idx,decode,penalty,actionImpact,feasible,post,epochs,kernel,build,solve,evaluate,rulePolicy,tablePolicy,run,policyMap,uncertainty,sample,gammaCdf,gammaQuantile,gammaP,rng,scalar};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(root)root.rex13=api;
})(typeof window!=='undefined'?window:null);
