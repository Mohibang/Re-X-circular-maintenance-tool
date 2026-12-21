// Each search node describes one operating interval. Its parent is retained for replay.
function grid11(h,step,custom){
 if(!custom?.trim()){
  if(!Number.isFinite(step)||step<1||Math.ceil(h/step)>120)throw Error('Use a positive step of at least one hour and up to 120 intervals.');
  return [...Array.from({length:Math.ceil(h/step)},(_,i)=>i*step),h]
 }
 const times=custom.split(/[,;\n]/).map(Number);
 if(times.length>119||times.some((x,i)=>!Number.isFinite(x)||x<=0||x>=h||i&&x<=times[i-1]))throw Error('Enter increasing inspection hours strictly between now and retirement. Omit hour zero and the end.');
 return [0,...times,h]
}
function path11(last){
 const nodes=[];for(let n=last;n?.prev;n=n.prev)nodes.push(n);
 return nodes.reverse()
}
function optimiseSequence(actions,shared,scenario,step,objective,carbonPrice,limit=1200,opt={}){
 validShared(shared);
 const h=shared[0],grid=grid11(h,step,opt.times),u=shared[5]||{},p=u.policy,L=u.life,canWait=actions[0][1]==='Yes',strict=u.strict||!canWait;
 if(L&&h/L.annual>200)throw Error('Life-cycle horizon exceeds 200 years. Check annual hours.');
 // Replay the nominated service on the identical planning grid, including all constraints.
 let benchmark=null;
 if(u.referenceIndex!=null&&!opt.referenceReplay){
  const j=u.referenceIndex;
  if(actions[j]?.[1]!=='Yes')throw Error('Choose an eligible decision reference in Inspection.');
  const duration=j?prepareAction(actions[j],shared).duration:Infinity;
  let next=0;
  const force=grid.slice(0,-1).map(t=>{
   if(!j||t+1e-8<next)return 0;
   if(Math.abs(t-next)>1e-8)throw Error('Include each reference service expiry on the inspection grid.');
   next=t+duration;return j
  });
  benchmark=optimiseSequence(actions,shared,scenario,step,objective,carbonPrice,limit,{...opt,force,referenceReplay:true});
  if(!benchmark?.intervals)throw Error('The decision reference fails this grid, coverage, evidence or risk limit. Select a feasible reference.');
 }
 const pv=t=>L?(1+L.rate)**(-t/L.annual):1,dual=['breakeven','integrated','reliable','circular'].includes(objective);
 const needRisk=objective==='reliable'||p?.riskCap!=null||!!L?.paths.some((x,i)=>x.consequence!=null&&(!i||actions[i][1]==='Yes'));
 const needCircle=['integrated','circular'].includes(objective);
 const available=actions.flatMap((r,i)=>{
  if(!i||r[1]!=='Yes')return [];
  const a=L?.paths[i],v=a?.inventory?.totals,row=r.slice();
  if(v){row[7]=v[1];row[8]=v[0];row[10]={...config(r),inventoryMode:'total'}}
  const c=prepareAction(row,shared);
  if(a?.consequence!=null&&c.prob!=null)throw Error(r[0]+' · remove duplicate failure charges.');
  if(L?.paths[0].consequence!=null&&a.consequence==null&&c.prob==null)throw Error(r[0]+' · document the failure burden before crediting baseline failures.');
  return [{i,row,c,cost:c.burden.cost+(a?a.labour+a.loss-a.warranty-a.core:0),ghg:c.burden.ghg,extra:v?v.slice(2):c.burden.categories}]
 });
 const pair=opt.pair;
 if(pair){
  if((u.strict||needRisk)&&!(pair.jointRisk!=null&&pair.jointRisk>=0&&pair.jointRisk<=100&&pair.partnerEvidence))throw Error('Joint work needs partner evidence and whole-schedule risk.');
  const primary=available.find(a=>a.i===pair.i);
  if(!primary)throw Error('The primary procedure for the joint visit must be eligible.');
  if(pair.duration>Math.min(h,primary.c.duration))throw Error('Joint forecast exceeds primary validity or assessment duration.');
  if(primary.cost+pair.cost<0||primary.ghg+pair.ghg<0)throw Error('Combined visit totals cannot be negative.');
 }
 const baseline=p?.paths[0],baseLoss=exposure111(baseline,baseline?.age,0,h,[[0,h,1]]).prob;
 if(L?.paths[0].consequence!=null&&baseLoss==null)throw Error('Enter continued-operation risk to calculate avoided failures.');
 const initial={state:null,i:0,counts:actions.map(()=>0),last:actions.map(()=>null),carbon:0,money:0,litres:0,n:0,age:baseline?.age,survive:1,mass:100,life:p?.baseLife,paired:false,lock:0,evidence:!!(p?.context&&baseline?.ref),impacts:Array(7).fill(0)};
 let states=[initial],truncated=false,expanded=0,baseSurvival=1,missingRisk=false,missingCircle=false;
 const variants=[null,...available];if(pair)variants.push({...available.find(a=>a.i===pair.i),joint:true});
 for(let k=0;k<grid.length-1;k++){
  const t=grid[k],end=grid[k+1],dt=end-t,base=penaltyVolume(shared,t,end),next=[],lastStep=end===h;
  const cells=calendar111(t,end,h,L);
  const refExp=exposure111(baseline,baseline?.age==null?null:baseline.age+t,t,h,cells);
  const refProb=baseSurvival*(refExp.prob??0),refWeight=baseSurvival*refExp.weight;
  baseSurvival-=refProb;
  const factors=cells.map(([l,b,,factor])=>[l,b,penaltyVolume(shared,l,b),shared[2]*factor]);
  for(const s of states)for(const a of variants){
   if(opt.force&&opt.force[k]!==((a?.joint?-1:1)*(a?.i||0)))continue;
   let {state,i,counts,last,age,mass,life,paired,lock,evidence,impacts}=s;
   const pre=stateRate(state,shared,t);
   if(a){
    i=a.i;const rule=opt.rules?.[i]||u.rules?.[i]||{};
    if(t<lock||a.joint&&(paired||t+pair.duration>h+1e-8)||counts[i]>0&&a.row[6]!=='Yes'||!allowedAt(a.c,counts[i],last[i],t))continue;
    if(counts[i]&&t-last[i]<a.c.duration-1e-8&&!(rule.early&&a.c.gap>0&&rule.min>0&&rule.factor!=null&&rule.factor<100&&rule.floor!=null))continue;
    if(pre<(rule.min??0)||rule.from!=null&&t<rule.from||rule.until!=null&&t>rule.until||rule.exclude?.includes(t))continue;
    const recovery=a.row[2+scenario]*((rule.factor??100)/100)**counts[i];
    const floor=rule.floor??0;
    if(floor>0&&a.c.mode==='legacy')throw Error('Use a linear or curve trajectory for an irreducible fuel rate.');
    if(blockedByFloor(pre,floor))continue;
    state=launchState(a.row,a.c,shared,scenario,t,s.state,recovery*(pre>0?Math.max(0,1-floor/pre):1));
    if(a.joint){paired=true;lock=t+pair.duration}
    counts=counts.slice();counts[i]++;last=last.slice();last[i]=t;
    const q=L?.paths[i].q??rule.q;
    age=age111(s.age,q,s.n>0,p?.paths[i]);
    life=p?.paths[i].life;
    // Absolute retained mass describes one service only. Later visits require a retention factor.
    const measured=p?.paths[i].massEnd;
    mass=/^replace/i.test(a.row[0])||mass===0?0:
      rule.keep!=null&&mass!=null?mass*rule.keep/100:
      s.n===0&&measured!=null&&p.original>0?100*measured/p.original:null;
    evidence=(s.n||t>0?s.evidence:!!p?.context)&&!!p?.paths[i].ref;
    impacts=s.impacts.map((v,j)=>v==null||a.extra?.[j]==null?null:v+a.extra[j]);
   }
   if(!state&&!canWait||state&&strict&&state.start+state.c.duration<end-1e-8)continue;
   if(opt.max!=null&&peak111(state,shared,t,end)>opt.max)continue;
   if(opt.enforceLife&&(life==null||life<dt))continue;
   const exposure=exposure111(p?.paths[i],age,t,h,cells),prob=exposure.prob;
   const survive=s.survive==null||prob==null?null:s.survive*(1-prob);
   let risk=survive==null?null:100*(1-survive);
   if(paired&&lastStep&&pair.jointRisk!=null){
    if(needRisk&&risk==null){missingRisk=true;continue}
    if(risk!=null&&pair.jointRisk+1e-8<risk)continue;
    risk=pair.jointRisk
   }
   if(needRisk&&risk==null){missingRisk=true;continue}
   if(outsideRiskLimit(risk,p?.riskCap))continue;
   const inc=(s.survive??0)*(prob??0),own=L?.paths[i],ref=L?.paths[0];
   const failure=(s.survive??0)*exposure.weight*(own?.consequence??0)-refWeight*(ref?.consequence??0),failGHG=inc*(own?.failureImpact??0)-refProb*(ref?.failureImpact??0);
   let fuel=0,litres=0,partnerL=0;
   for(const [l,b,v,unit] of factors){
    const extra=paired?Math.max(0,Math.min(lock,b)-l)*pair.increment:0;
    const saved=v-stateVolume(state,shared,l,b)+extra;
    fuel+=saved*unit;litres+=saved;partnerL+=extra;
   }
   if(paired&&t<lock){
    const until=Math.min(lock,end);
    if(penaltyVolume(shared,t,until)-stateVolume(state,shared,t,until)+partnerL>pair.ceiling*(until-t)+1e-8)continue;
   }
   const cost=(a?.cost??0)+(a?.joint?pair.cost:0),ghg=(a?.ghg??0)+(a?.joint?pair.ghg:0);
   const residual=lastStep&&i?(own?.terminal??0)*pv(h):0;
   const baseStep=benchmark?.intervals[k],prior=benchmark?.intervals[k-1];
   const diff=key=>baseStep?baseStep[key]-(prior?.[key]??0):0;
   const money=s.money+fuel-cost*pv(t)-failure+residual-diff('money');
   const carbon=s.carbon+litres*shared[3]-ghg-failGHG-diff('carbon');
   litres-=diff('litres');
   if(!Number.isFinite(money+carbon))throw Error('Non-finite lifetime result. Check forecast and discount inputs.');
   if(life!=null)life=Math.max(0,life-dt);
   if(age!=null)age+=dt;
   const index=score111(p,mass,p?.paths[i].functionPct,life);
   const candidate={prev:s,t,end,state,i,counts,last,age,mass,life,survive,lock,paired,evidence,impacts,n:s.n+Number(!!a),litres:s.litres+litres,carbon,money,metrics:{risk,index,evidence},policy:p,action:a?.i||0,joint:!!a?.joint,partnerL,costPV:cost*pv(t)-(baseStep?.costPV??0),fuelPV:fuel-(baseStep?.fuelPV??0),failPV:failure-(baseStep?.failPV??0),terminal:residual-(baseStep?.terminal??0)};
   expanded++;
   if(lastStep){
    if(needRisk&&(risk==null||u.strict&&!evidence)){missingRisk=true;continue}
    if(!opt.referenceReplay&&needCircle&&money>=-1e-8&&carbon>=-1e-8&&(index==null||u.strict&&!evidence)){missingCircle=true;continue}
   }
   next.push(candidate)
  }
  if(missingCircle)throw Error('Incomplete circularity evidence. Check retained fractions, function, remaining life and sources for all competing routes.');
  if(!next.length)return truncated?{noBreakEven:true,truncated,empty:true}:null;
  if(!lastStep&&next.length>limit){
   truncated=true;
   const sets=[r=>scoreFor(objective,carbonPrice,r),r=>r.money,r=>r.carbon,r=>-r.n];
   if(needRisk)sets.push(r=>r.survive??-1);
   if(needCircle)sets.push(r=>r.metrics.index??-1);
   const sorted=sets.map(fn=>next.slice().sort((x,y)=>fn(y)-fn(x))),keep=new Set();
   for(let j=0;keep.size<limit;j++)for(const order of sorted)if(keep.size<limit)keep.add(order[j]);
   states=[...keep]
  }else states=next
 }
 const winners=opt.force?states:leaders(states,objective,carbonPrice);
 if(!winners.length)return {noBreakEven:true,truncated};
 const best=winners.sort((a,b)=>a.n-b.n||b.money-a.money)[0],nodes=path11(best);
 const events=nodes.filter(x=>x.action).map(x=>({hour:x.t,name:actions[x.i][0]+(x.joint?' + '+pair.name:''),effect:x.state.c.duration,residual:stateRate(x.state,shared,x.t),recovery:x.state.recovery,costPV:x.costPV}));
 const summary=x=>({litres:x.litres,carbon:x.carbon,money:x.money,risk:x.metrics.risk,index:x.metrics.index,visits:x.n});
 const alternatives=[];
 for(const fn of [x=>x.carbon,x=>x.money,x=>-x.n]){
  const pool=states.filter(x=>!dual||x.money>=-1e-8&&x.carbon>=-1e-8);
  const x=pool.reduce((a,b)=>!a||fn(b)>fn(a)?b:a,null);
  if(x&&x!==best&&!alternatives.includes(x))alternatives.push(x)
 }
 return {...summary(best),reference:benchmark?u.referenceName:null,referenceSchedule:benchmark?.schedule,missingRisk,events,truncated,expanded,exploredFinal:states.length,ties:winners.length,grid,alternatives:alternatives.map(x=>({...summary(x),route:path11(x).filter(y=>y.action).map(y=>y.t+' h '+actions[y.i][0]+(y.joint?' + '+pair.name:'')).join(' → ')||'Continue'})),schedule:nodes.map(x=>x.joint?-x.action:x.action),intervals:nodes.map(x=>({start:x.t,end:x.end,action:x.action?actions[x.i][0]+(x.joint?' + '+pair.name:''):'Wait',litres:x.litres,carbon:x.carbon,money:x.money,risk:x.metrics.risk,extrapolated:x.state?Math.max(0,x.end-Math.max(x.t,x.state.start+x.state.c.duration)):0,life:x.life,mass:x.mass,fuelPV:x.fuelPV,costPV:x.costPV,failPV:x.failPV,terminal:x.terminal,partnerL:x.partnerL})),netImpacts:L?L.fuel.map((v,j)=>v==null||best.impacts[j]==null||best.paired?null:benchmark&&benchmark.netImpacts?.[j]==null?null:v*(best.litres+(benchmark?.litres??0))-best.impacts[j]-(benchmark?.netImpacts?.[j]??0)):null}
}
