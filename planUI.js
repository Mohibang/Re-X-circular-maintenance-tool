function draft11(){return Object.fromEntries([...el('planner11').querySelectorAll('input,textarea,select')].map(x=>[x.id,x.type==='checkbox'?x.checked:x.value]))}
function setup11(saved={}){
 const root=el('planner11');
 root.innerHTML='<div class="grid"><label>Inspection hours from now (optional)<input id="dates11" placeholder="125, 400, 900"></label><label>Maximum forecast excess (L/h)<input type="number" step="any" min="0" id="max11"></label></div><p class="sub">A list overrides the regular step. Now and the assessment end are automatic. The final hour has no service. The model checks the interval ends and all supplied piecewise-linear knots. This is a forecast screen only.</p><label><input id="rul11" type="checkbox"> Require remaining life through each interval</label>';
 const rules=textBlock(root,'details','');rules.className='fold';textBlock(rules,'summary','Service windows, recovery and retention');
 textBlock(rules,'p','A minimum excess triggers eligibility. Each planned repeat multiplies the preceding recovery by the factor below. Retention is the percentage of surviving original material kept at this visit. Enter zero for complete replacement. For a single visit, blank retention uses the original mass kept in Circularity if documented. Repeated visits need a percentage for each procedure. A full replacement retains zero original material. Floor, repeat factor, age fraction and retention also apply to fixed comparisons. Other timing rules are planner only. Early repeats require evidence here, a positive minimum gap in Degradation & inventory, a floor, a trigger above that floor and a repeat factor below 100%.');
 const grid=(parent,items)=>{
  const g=textBlock(parent,'div','');g.className='grid';for(const [id,title,kind='number',value=''] of items){const l=textBlock(g,'label',title),x=document.createElement('input');x.id=id;x.type=kind;x.step='any';x.value=value;l.append(x)}
 };
 components[active].rows.forEach(([name],i)=>{
  if(!i)return;
  const d=textBlock(rules,'details','');d.className='fold';textBlock(d,'summary',name);
  grid(d,[['min','Minimum excess (L/h)'],['from','Earliest start (h)'],['until','Last start (h)'],['exclude','Unavailable hours, comma-separated','text'],['floor','Irreducible excess (L/h)'],['early','Evidence for an early repeat (optional)','text'],['factor','Repeat recovery factor (%)','number','100'],['keep','Original material kept per visit (%)'],['q','Age fraction after subsequent visits (0–1)']].map(([key,...args])=>['rule11_'+i+key,...args]))
 });
 const joint=textBlock(root,'details','');joint.className='fold';textBlock(joint,'summary','Combined maintenance visit');
 const l=textBlock(joint,'label','');l.innerHTML='<input type="checkbox" id="pair11"> Compare a single combined visit with standalone schedules';
 textBlock(joint,'p','Use matched engine-level predictions for one nominated primary service and partner work. Enter the joint package less the primary service alone, including shared downtime and transport. The model tests eligible dates and prevents another service during the joint effect. Only fuel, cost and GHG include the partner. Circularity describes the primary component. For inspection, risk limits or reliability ranking, supply a joint period risk valid for all tested dates and evidence for the partner. The final risk includes both components. The primary risk supplies a lower bound. Include expected partner costs and GHG in the increments.');
 const select=textBlock(joint,'label','Primary service'),picker=document.createElement('select');picker.id='primary11';components[active].rows.forEach(([n],i)=>{if(i)picker.add(new Option(n,i))});select.append(picker);
 grid(joint,[['partner11','Other component and service','text'],['duration11','Joint effect (h)'],['solo11','Engine with primary only (L/h)'],['both11','Engine with both (L/h)'],['ceiling11','Total avoidable engine excess (L/h)'],['extraCost11','Extra cost at visit (€)'],['extraGHG11','Extra GHG (kg CO₂e)'],['riskJoint111','Joint period risk of either failure (%)'],['proofJoint111','Partner acceptance and risk reference','text'],['ref11','Matched forecast and eligibility reference','text']]);
 const confirm=textBlock(joint,'label','');confirm.innerHTML='<input id="match11" type="checkbox"> Both procedures are feasible and the incremental forecast applies at every candidate date and recovery case.';
 const note=textBlock(root,'details','');note.className='fold';textBlock(note,'summary','Planning assumptions and limits');
 textBlock(note,'p','Use hours relative to this inspection. The planner starts with current eligibility and history. Reassess after each actual inspection with updated measurements and prior counts. A wait keeps the previous service state. Inspection mode requires uninterrupted forecast coverage. Example mode may extrapolate.');
 textBlock(note,'p','Under Circularity, enter post-service function and life for each procedure. Function holds until another action. Life counts down, then resets from the next procedure. The score uses terminal remaining life, surviving original mass and function. Fixed-path mass totals are not reused. All intervention caps apply over the assessment.');
 textBlock(note,'p','Direct period risk implies constant hazard. Otherwise use Weibull scale, shape and post-service age. A subsequent service requires an age fraction or a direct period risk to quantify risk. Missing evidence stays unknown. The same fraction applies to fixed and mixed schedules. Only first-failure consequences are charged in addition to mutually exclusive event risk. Schedules do not change automatically after failure.');
 textBlock(note,'p','Life cycle discounts fuel in intervals of up to a month, failure charges on the same monthly grid and each service at its start. The last procedure supplies any terminal residual credit, once. Enter a value applicable at retirement. Recheck it for different service dates. A combined visit adds a constant incremental fuel saving during its effect. Use the Research workspace to assess non-additive combinations.');
 for(const [k,v] of Object.entries(saved)){const x=el(k);if(x&&root.contains(x)&&k!=='match11'){if(x.type==='checkbox')x.checked=!!v;else x.value=v}}
}
function read11(actions,rulesOnly=false){
 const val=(id,max=Infinity,negative=false)=>{
  const x=el(id);if(!x.value&&!x.validity.badInput)return null;
  const v=x.valueAsNumber;if(!Number.isFinite(v)||v>max||!negative&&v<0)throw Error('Check '+x.parentElement.firstChild.textContent+'.');return v
 };
 const rules=actions.map((a,i)=>{
  if(!i)return {};
  const k='rule11_'+i,raw=el(k+'exclude').value.trim(),exclude=raw?raw.split(',').map(v=>v.trim()?Number(v):NaN):[],from=val(k+'from'),until=val(k+'until');
  if(exclude.some(x=>!Number.isFinite(x)||x<0)||from!=null&&until!=null&&until<from)throw Error(a[0]+' · check service window and unavailable hours.');
  const early=el(k+'early').value.trim(),floor=val(k+'floor'),factor=val(k+'factor',100),min=val(k+'min');
  if(early&&!(floor!=null&&factor!=null&&factor<100&&min>floor&&el('cfg'+i+'gap').valueAsNumber>0))throw Error(a[0]+' · early repeats require a positive gap, floor, threshold above floor and factor below 100%.');
  return {early,floor,exclude,from,until,min:val(k+'min'),q:val(k+'q',1),keep:val(k+'keep',100),factor:val(k+'factor',100)}
 });
 if(rulesOnly)return rules;
 const options={times:el('dates11').value,max:val('max11'),rules,enforceLife:el('rul11').checked};
 if(el('pair11').checked){
  const pair={jointRisk:val('riskJoint111',100),partnerEvidence:el('proofJoint111').value.trim(),name:el('partner11').value.trim(),i:Number(el('primary11').value),duration:val('duration11'),solo:val('solo11'),both:val('both11'),ceiling:val('ceiling11'),cost:val('extraCost11',Infinity,true),ghg:val('extraGHG11',Infinity,true),source:el('ref11').value.trim()};
  if(!el('match11').checked||!pair.name||!pair.source||!pair.duration||Object.entries(pair).some(([k,v])=>k!=='jointRisk'&&v==null))throw Error('Complete the combined visit and confirm comparability.');
  pair.increment=pair.solo-pair.both;options.pair=pair
 }
 return options
}
function runPlanning(){
 const root=el('planResult');root.replaceChildren();
 try{
  if(!el('planAssume').checked)throw Error('Confirm the future eligibility assumptions first.');
  applyEvidence();const shared=readShared(),actions=getActions(),scenario=el('scenario').selectedIndex,[objective,price]=selectedObjective(),step=el('planStep').valueAsNumber,opt=read11(actions);
  const solve=(j,force)=>optimiseSequence(actions,shared,j,step,objective,price,1200,{...opt,force});
  const result=solve(scenario);
  if(!result&&(shared[5].policy.riskCap!=null||objective==='reliable'))throw Error('No qualifying schedule. Check period risk, the risk limit, repeat-age evidence and service coverage.');
  if(!result||result.empty)throw Error((result?.truncated?'Bounded search found no remaining schedule.':'No feasible schedule on these dates.')+' Check service validity, eligibility, timing, remaining life and risk limits.');
  if(result.noBreakEven)throw Error('No plan reached both break-even limits '+(result.truncated?'in the bounded search.':'on this grid.'));
  const r=result,cell=x=>x==null?'Unknown':fmt(x),unit=shared[5].life?'NPV (€)':'Net (€)';
  textBlock(root,'h3',recordMode()&&r.exploredFinal===1&&!r.truncated?'Only feasible schedule · no comparison':r.truncated?'Best plan found · bounded search':'Best plan on the inspection grid');
  textBlock(root,'p',active+' · '+el('objective').selectedOptions[0].textContent+' · '+fmt(shared[0])+' h · '+r.visits+(r.visits===1?' visit':' visits'));
  const metrics=textBlock(root,'div','');metrics.className='metrics';
  for(const [k,v] of [['Fuel saved (L)',r.litres],['GHG saved (kg CO₂e)',r.carbon],[unit,r.money]])textBlock(textBlock(metrics,'div',k),'strong',fmt(v));
  if(Math.abs(r.money)<0.5&&r.visits)textBlock(root,'p','Within €0.50 of break-even. Check estimates before acting.');
  if(r.missingRisk)textBlock(root,'p','Routes with unresolved risk were excluded. Review repeat-age fractions and period evidence.');
  if(opt.pair)textBlock(root,'p',r.schedule.some(x=>x<0)?'Combined visit selected · '+fmt(r.intervals.reduce((s,x)=>s+x.partnerL,0))+' L incremental saving. Other impact categories need a joint inventory.':'No combined visit selected. Check validity, available dates and the engine excess limit.');
  if(r.intervals.some(x=>x.extrapolated))textBlock(root,'p','Example extrapolation beyond validated service duration · '+fmt(r.intervals.reduce((s,x)=>s+x.extrapolated,0))+' h.');
  if(r.intervals.some(x=>x.terminal))textBlock(root,'p','NPV without terminal credit · €'+fmt(r.money-r.intervals.at(-1).terminal));
  if(r.reference)textBlock(root,'p','Savings and interval ledger relative to '+r.reference+'. Risk, mass and remaining life describe the plan itself.');
  textBlock(root,'p','First decision · '+(r.events[0]?.hour===0?r.events[0].name:'Continue to '+fmt(r.grid[1])+' h and reassess')+'. Period failure probability (%) · '+cell(r.risk)+' · Terminal project score / 100 · '+cell(r.index));
  const line=textBlock(root,'div','');line.className='timeline';
  r.events.forEach((e,j)=>{const entry=textBlock(line,'div',fmt(e.hour)+' h · '+e.name+' · '+fmt(100*e.recovery)+'% recovery · '+fmt(e.residual)+' L/h after service');const bar=textBlock(entry,'div','');bar.style.marginLeft=100*e.hour/shared[0]+'%';bar.style.width=100*Math.min(e.effect,(r.events[j+1]?.hour??shared[0])-e.hour)/shared[0]+'%'});
  if(!r.events.length)textBlock(root,'p','No service scheduled in the assessment period.');
  const series=k=>[[0,0],...r.intervals.map(x=>[x.end,x[k]])];
  const graphs=textBlock(root,'div','');graphs.className='cols charts';
  graphs.innerHTML=['money','carbon'].map((k,j)=>curveChart('Cumulative savings at inspections',j?'kg CO₂e':unit,' h',shared[0],[{name:'Plan',points:series(k)},{name:'Break-even',points:[[0,0],[shared[0],0]]}],[])).join('');
  textBlock(root,'p','These scenarios replay one schedule. They do not measure the probability of optimality.');
  const tests=['Low','Central','High'].map((name,j)=>{
   try{const x=j===scenario?r:solve(j,r.schedule);return x?[name,fmt(x.litres),fmt(x.carbon),fmt(x.money),x.money>=-1e-8&&x.carbon>=-1e-8?'Both met':'Shortfall']:[name,'—','—','—','Infeasible']}catch(e){return [name,'—','—','—',e.message]}
  });
  textBlock(root,'h3','Same schedule under different recovery estimates');pilotTable(root,['Recovery','Litres','kg CO₂e',unit,'Break-even'],tests);
  const d=textBlock(root,'details','');d.className='fold';textBlock(d,'summary','Interval ledger and alternatives');
  pilotTable(d,['Start (h)','Decision','End (h)','Fuel value (€)','Service Δ (€)','Failure Δ (€)','Residual Δ (€)','Risk (%)','Life left (h)','Mass left (%)','Joint Δ (L)'],r.intervals.map(x=>[x.start,x.action,x.end,...[x.fuelPV,x.costPV,x.failPV,x.terminal,x.risk,x.life,x.mass,x.partnerL].map(cell)]));
  if(r.alternatives.length)pilotTable(d,['Other retained schedules','kg CO₂e',unit,'Risk (%)'],r.alternatives.map(x=>[x.route,fmt(x.carbon),fmt(x.money),cell(x.risk)]));
  if(r.netImpacts)pilotTable(d,['Net impact savings','Value'],impacts10.map((n,j)=>[n,cell(r.netImpacts[j])]));
  textBlock(root,'p',fmt(r.expanded)+' interval transitions · '+fmt(r.exploredFinal)+' final schedules · '+fmt(r.ties)+' leading. Tie order favours fewer visits, then higher net savings. '+(r.truncated?'Up to 1200 intermediate paths retained. Global optimality is unproven.':'All feasible sequences on this grid were enumerated.')+' Recheck eligibility at the next inspection.');
  const output={mode:recordMode()?'inspection':'illustrative',fuelSource:el('penSource').value,fuelEvidence:el('penEvidence').value,schema:'rex-plan-v11.2',generatedAt:new Date().toISOString(),component:active,scenario,objective,price,shared,actions,opt,result,tests,assessment:advancedDraft(),observations:readDiagnostics()};
  textBlock(root,'button','Export plan and assumptions').onclick=()=>downloadJSON(output,'REX-'+output.component+'-plan-v11.json')
 }catch(e){root.textContent=e.message}
}
