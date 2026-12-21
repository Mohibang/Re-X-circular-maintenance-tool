// Component-level scenario engine. Operating time is measured in hours of equivalent service.
const defaultActionConfig=()=>({prob:null,failureCost:null,failureGHG:null,mass:null,retained:null,extension:null,expiry:null,mode:'legacy',slope:0,curve:'',source:'F · illustrative',basis:'',prior:0,max:null,since:null,gap:0,inventoryMode:'total',inventory:'',downtime:0,downtimeRate:0});
function config(row){return {...defaultActionConfig(),...(row[10]||{})}}
function validShared(shared){
 if(shared[5]?.policy?.referenceHours!=null&&shared[5].policy.referenceHours!==shared[0])throw Error('Reconfirm period-dependent inputs for the new horizon.');
 if(shared.slice(0,4).some(v=>!Number.isFinite(v))||shared[0]<=0||shared[1]<0||shared[2]<=0||shared[3]<=0)throw Error('Use finite positive hours, price and emissions factor, and nonnegative excess fuel.');
}
function parseInventory(raw){
 if(!raw.trim())throw Error('Add inventory rows or use the aggregate event totals.');
 return raw.trim().split(/\r?\n/).filter(x=>x.trim()).map((line,i)=>{
  const cells=csvCells(line);if((cells.length<5||cells.length>10)||!cells[0]||!cells[1]||cells.slice(2,5).some(x=>!x))throw Error('Inventory row '+(i+1)+': use flow,unit,quantity,kgCO2e/unit,EUR/unit.');
  const [qty,ghg,cost]=cells.slice(2).map(Number);if([qty,ghg,cost].some(v=>!Number.isFinite(v)||v<0))throw Error('Inventory quantities and factors must be nonnegative and finite.');
  const extra=cells.slice(5).map(x=>x===''?null:Number(x));if(extra.some(v=>v!==null&&(!Number.isFinite(v)||v<0)))throw Error('Optional impact factors must be nonnegative and finite.');return {flow:cells[0],unit:cells[1],qty,ghg,cost,extra};
 });
}
function eventBurden(row,shared){
 const c=config(row),u=shared[5]||{};
 let ghg=row[7],cost=row[8],categories=null;
 if(c.inventoryMode==='inventory'){
  const items=parseInventory(c.inventory);ghg=items.reduce((s,x)=>s+x.qty*x.ghg,0);cost=items.reduce((s,x)=>s+x.qty*x.cost,0);categories=Array.from({length:5},(_,i)=>items.every(x=>Number.isFinite(x.extra[i]))?items.reduce((s,x)=>s+x.qty*x.extra[i],0):null);
 }
 const risk=[c.prob,c.failureCost,c.failureGHG];
 if(risk.some(x=>x!==null)&&(risk.some(x=>!Number.isFinite(x)||x<0)||c.prob>100))throw Error(row[0]+' — enter all three failure inputs or leave all blank. Probability is 0–100%.');
 if([c.mass,c.retained,c.extension,c.expiry].some(x=>x!==null&&(!Number.isFinite(x)||x<0))||c.mass===0||c.retained!==null&&(c.mass===null||c.retained>c.mass))throw Error(row[0]+' — check material mass, life extension and service window.');
 cost+=c.downtime*c.downtimeRate+c.prob*c.failureCost/100;
 ghg+=c.prob*c.failureGHG/100;
 return {ghg:ghg*(u.ghgFactor??1),cost:cost*(u.costFactor??1),categories};
}
function prepareAction(row,shared){
 const c=config(row);if(row[0]==='Continue operation')return c;
 if(row.slice(2,6).concat(row.slice(7,9)).some(v=>!Number.isFinite(v))||row[2]<0||row[4]>1||row[2]>row[3]||row[3]>row[4]||row[5]<=0||row[7]<0||row[8]<0)throw Error('Check recovery, duration and event totals for '+row[0]+'.');
 if([c.slope,c.prior,c.gap,c.downtime,c.downtimeRate].some(v=>!Number.isFinite(v)||v<0)||!Number.isInteger(c.prior)||c.max!==null&&(!Number.isInteger(c.max)||c.max<0)||c.since!==null&&(!Number.isFinite(c.since)||c.since<0))throw Error('Check advanced inputs for '+row[0]+'.');
 if(c.gap>0&&c.prior>0&&c.since===null)throw Error('Enter hours since last '+row[0]+' to apply the minimum interval.');
 const duration=row[5]*(shared[5]?.durationFactor??1);
 const curve=c.mode==='curve'?parseForecast(c.curve,row[5]):null;
 if(curve&&(curve[0][1]!==0||curve.some((p,i)=>i&&p[1]<curve[i-1][1])))throw Error(row[0]+': post-service growth curve must start at zero and be nondecreasing.');
 const b=eventBurden(row,shared);
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(b.ghg)||!Number.isFinite(b.cost))throw Error('Non-finite action input.');
 return {...c,duration,curve,burden:b};
}
function allowedAt(c,count,last,t){
 return (c.expiry==null||t<=c.expiry)&&(c.max===null||c.prior+count<c.max)&& (last!==null?t-last>=c.gap-1e-8:c.prior===0||c.gap===0||c.since+t>=c.gap-1e-8);
}
function initialState(){return null}
function postGrowth(c,s){const f=c.growthFactor??1;return f*(c.mode==='curve'?rateAt([c.duration,0,0,0,c.curve],s):c.slope*s)}
function rawStateRate(state,shared,t){
 if(!state)return rateAt(shared,t);
 const {start,pre,recovery,c}=state,age=t-start;
 if(c.mode==='legacy')return age<c.duration-1e-9?rateAt(shared,t)*(1-recovery):rateAt(shared,t);
 return pre*(1-recovery)+postGrowth(c,age); // Extrapolate the last slope, explicitly outside the validity horizon.
}
function stateRate(state,shared,t){return Math.max(0,rawStateRate(state,shared,t))}
function launchState(row,c,shared,scenario,t,previous,override){
 return {start:t,pre:stateRate(previous,shared,t),recovery:override??row[2+scenario],c:{...c,growthFactor:shared[5]?.growthFactor??1}};
}
function positiveIntegral(y,z,dt){
 if(y>=0&&z>=0)return (y+z)*dt/2;
 if(y<=0&&z<=0)return 0;
 return dt*(y>0?y*y/(y-z):z*z/(z-y))/2;
}
function stateVolume(state,shared,a,b){
 if(b<=a)return 0;if(!state)return penaltyVolume(shared,a,b);
 const {start,c,recovery}=state,expiry=start+c.duration;
 if(c.mode==='legacy')return penaltyVolume(shared,a,b)-recovery*penaltyVolume(shared,a,Math.min(b,expiry));
 const knots=[a,b,expiry,...(c.curve||[]).map(p=>p[0]+start)].filter(t=>t>=a&&t<=b).sort((a,b)=>a-b);
 let v=0;for(let i=1;i<knots.length;i++)v+=positiveIntegral(rawStateRate(state,shared,knots[i-1]),rawStateRate(state,shared,knots[i]),knots[i]-knots[i-1]);return v;
}
// Positive configured floors are eligibility limits. Zero keeps non-fuel interventions available.
function blockedByFloor(rate,floor){return floor>0&&rate<=floor}
function simulateFixed(row,index,shared,scenario,h=shared[0],override,afterEvent=false,track=false){
 if(!index)return {name:row[0],index,events:0,litres:0,carbon:0,money:0,burden:0,outlay:0,feasible:shared[5]?.mayContinue!==false};
 const c=prepareAction(row,shared),mayContinue=shared[5]?.mayContinue!==false;
 if(row[6]==='Yes'&&Math.ceil(h/c.duration)>10000&&c.max===null)throw Error('More than 10,000 repeated events; shorten the horizon or specify an intervention cap.');
 const rule=shared[5]?.rules?.[index]||{};let extrapolated=0;
 let state=null,events=0,burden=0,outlay=0,litres=0,last=null,t=0,feasible=true,segments=[];
 while(t<h-1e-9||events===0||afterEvent&&Math.abs(t-h)<1e-9){
  const wants=events===0||row[6]==='Yes';
  if(wants&&allowedAt(c,events,last,t)){
   const pre=stateRate(state,shared,t),floor=rule.floor??0;
   if(floor>0&&c.mode==='legacy')throw Error('Use a linear or curve trajectory for an irreducible fuel rate.');
   // Finish hypothetical slider calculations, but never rank a blocked schedule.
   if(blockedByFloor(pre,floor))feasible=false;
   const recovery=(override??row[2+scenario])*((rule.factor??100)/100)**events*(pre>0?Math.max(0,1-floor/pre):1);
   state=launchState(row,c,shared,scenario,t,state,recovery);events++;last=t;burden+=c.burden.ghg;outlay+=c.burden.cost;
  }else if(events===0){feasible=false;break}
  const expiry=state.start+c.duration;
  const end=row[6]==='Yes'&&wants&&allowedAt(c,events,last,expiry)&&expiry>t+1e-9?Math.min(h,expiry):h;
  if((!mayContinue||shared[5]?.strict)&&expiry<end-1e-8)feasible=false;
  extrapolated+=Math.max(0,end-expiry);
  if(track)segments.push({start:t,end,state});
  litres+=penaltyVolume(shared,t,end)-stateVolume(state,shared,t,end);
  if(end>=h-1e-9){
   if(afterEvent&&row[6]==='Yes'&&Math.abs(expiry-h)<1e-8&&allowedAt(c,events,last,h)){events++;burden+=c.burden.ghg;outlay+=c.burden.cost;}
   break;
  }
  if(end<=t+1e-9||events>10000){feasible=false;break}t=end;
 }
 // If operation cannot continue, the service must cover the entire assessment.
 const carbon=litres*shared[3]-burden,money=litres*shared[2]-outlay;
 if([litres,carbon,money].some(v=>!Number.isFinite(v)))throw Error('Outcome exceeds numeric range.');
 return {name:row[0],index,events,extrapolated,lastStart:last,litres,carbon,money,burden,outlay,feasible,categories:c.burden.categories?.map(v=>v===null?null:v*events)??null,segments:track?segments:undefined};
}
function evaluate(actions,shared,scenario){
 validShared(shared);const s=shared.slice();s[5]={...shared[5],mayContinue:actions[0][1]==='Yes'};
 const results=actions.flatMap((r,i)=>{
  if(r[1]!=='Yes')return [];
  const result=s[5].life?fixed10(r,i,s,scenario):simulateFixed(r,i,s,scenario,s[0],undefined,false,!!s[5].policy);
  const p=s[5].policy;
  if(p&&result.feasible){
   const rule=s[5].rules?.[i]||{};
   result.metrics=metric9(p,i,s[0],result.events,result.lastStart??0,rule.keep,r[0]);
   result.metrics.risk=result.life?result.life.risk:pathRisk111(p.paths[i],rule.q,i?result.segments:[{start:0,end:s[0]}],s[0],null).risk;
   delete result.segments;
   result.policy={strict:p.strict,tolerance:p.tolerance};
   if(p.riskCap!=null&&(outsideRiskLimit(result.metrics.risk,p.riskCap)||p.strict&&!result.metrics.evidence))return [];
  }
  return result.feasible?[result]:[];
 });
 const idx=s[5].referenceIndex;
 if(idx==null)return results;
 const ref=results.find(r=>r.index===idx);
 if(!ref)return [];
 return results.map(r=>{
  const relative={...r,reference:ref.name,referenceIndex:idx,litres:r.litres-ref.litres,carbon:r.carbon-ref.carbon,money:r.money-ref.money};
  if(idx){
   relative.raw={money:r.money,carbon:r.carbon,litres:r.litres};
   relative.referenceTotals={money:ref.money,carbon:ref.carbon,litres:ref.litres};
   if(r.life?.net)relative.life={...r.life,relativeNet:r.life.net.map((v,j)=>v==null||ref.life.net[j]==null?null:v-ref.life.net[j]),relativeFailure:r.life.riskGHG-ref.life.riskGHG,relativeTerminal:r.life.terminal-ref.life.terminal};
  }
  return relative
 });
}
function impactAt(row,index,shared,recovery,hour,afterEvent=false){return shared[5]?.life?fixed10(row,index,shared,1,hour,recovery,afterEvent):simulateFixed(row,index,shared,1,hour,recovery,afterEvent)}
function parity(target,burden,capacity){if(capacity===0)return {value:null,always:-burden>=target};return {value:(target+burden)/capacity}}
function firstPayback(fixed,rate,coverage){return fixed===0?0:rate>0&&fixed/rate<=coverage?fixed/rate:null}
function leaders(rows,objective,carbonPrice){
 if(['integrated','circular','reliable'].includes(objective))return choose9(rows,objective);
 const pool=objective==='breakeven'?rows.filter(r=>r.money>=-1e-8&&r.carbon>=-1e-8):rows;
 if(!pool.length)return [];
 const max=Math.max(...pool.map(r=>scoreFor(objective,carbonPrice,r)));
 return pool.filter(r=>Math.abs(scoreFor(objective,carbonPrice,r)-max)<1e-8);
}

// Financial months are anchored to the assessment, independent of service dates.
function calendar111(start,end,h,L){
 if(!L)return [[start,end,1,1]];
 if(!(L.annual>0)||h/L.annual>200)throw Error('Check annual hours and the 200-year numerical limit.');
 const width=L.annual/12,rows=[];
 for(let j=Math.floor(start/width);j*width<end;j++){
  const a=j*width,b=Math.min(h,(j+1)*width),l=Math.max(a,start),r=Math.min(b,end);
  if(r<=l)continue;
  const years=(a+b)/(2*L.annual),pv=(1+L.rate)**(-years);
  rows.push([l,r,pv,pv*(1+L.growth)**years])
 }
 return rows
}
// Shared absolute tolerance in percentage points for floating-point survival products.
function outsideRiskLimit(risk,cap){
 return cap!=null&&(!Number.isFinite(risk)||risk>cap+1e-10)
}
function age111(prior,reset,repeat,x){
 if(!repeat)return x?.age??null;
 return prior==null||reset==null?null:prior*reset
}
function exposure111(x,age,start,h,cells){
 if(!x||x.riskPct==null&&!(age!=null&&x.scale>0&&x.shape>0))return {prob:null,weight:0};
 let survival=1,weight=0;
 for(const [l,r,pv] of cells){
  if(r<=l)continue;
  const dh=x.riskPct!=null?-Math.log1p(-x.riskPct/100)*(r-l)/h:
   ((age+(r-start))/x.scale)**x.shape-((age+(l-start))/x.scale)**x.shape;
  if(!Number.isFinite(dh)&&x.riskPct!==100)throw Error('Check reliability inputs.');
  const failed=survival*(-Math.expm1(-dh));weight+=failed*pv;survival-=failed;
 }
 return {prob:1-survival,weight}
}
function pathRisk111(x,q,periods,h,L){
 let age=null,survival=1,weight=0;
 for(const [j,{start,end}] of periods.entries()){
  if(end<=start)continue;
  age=age111(age,q,j>0,x);
  const a=exposure111(x,age,start,h,calendar111(start,end,h,L));
  if(a.prob==null)return {risk:null,weight:0};
  weight+=survival*a.weight;survival*=1-a.prob;
  if(age!=null)age+=end-start
 }
 return {risk:100*(1-survival),weight}
}
function score111(p,mass,fn,life){
 const scores=[mass,fn,p?.lifeRef>0&&life!=null?Math.min(100,100*life/p.lifeRef):null];
 const w=[p?.wm,p?.wf,p?.wl],den=w.reduce((x,v)=>x+v,0);
 return den>0&&w.every((v,j)=>v!=null&&(!v||scores[j]!=null))?scores.reduce((z,v,j)=>z+v*w[j],0)/den:null
}
function peak111(state,s,t,end){
 const sample=[t,end];
 if(!state||state.c.mode==='legacy'){
  for(const [x] of s[4]||[])if(x>t&&x<end)sample.push(x);
  if(state){const expiry=state.start+state.c.duration;if(expiry>t&&expiry<end)sample.push(expiry)}
 }
 return Math.max(...sample.map(x=>stateRate(state,s,x)))
}
