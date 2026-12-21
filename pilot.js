// DPF pilot: paired duty-matched observations. All sample rows are synthetic.
const pilotHeader=['machine_id','component_id','event_id','split','procedure','duty_id','matched','pre_work_kWh','pre_fuel_L','post_work_kWh','post_fuel_L','post_h','healthy_L_kWh','forecast_post_L_kWh','forecast_locked','source'];
const pilotSample=pilotHeader.join(',')+'\n'+[
 ['SYNTH-M1','SYNTH-DPF1','E1','calibration','Off-machine cleaning','cycle-A','yes',100,30,120,31.2,2,.25,.265,'yes','SYNTHETIC sample'],
 ['SYNTH-M2','SYNTH-DPF2','E2','validation','Off-machine cleaning','cycle-A','yes',100,32,120,32.4,2,.25,.28,'yes','SYNTHETIC sample'],
 ['SYNTH-M3','SYNTH-DPF3','E3','validation','Off-machine cleaning','cycle-A','no',100,30,120,30,2,.25,.255,'yes','SYNTHETIC unmatched']
].map(r=>r.join(',')).join('\n');
function parsePilotCSV(raw){
 const lines=raw.trim().split(/\r?\n/).filter(s=>s.trim());
 if(csvCells(lines.shift()?.trim().replace(/^\uFEFF/,'')||'').join(',')!==pilotHeader.join(','))throw Error('Use the exact CSV header from the provided template.');
 if(!lines.length||lines.length>10000)throw Error('Enter 1–10,000 paired observations.');
 const machineSplit=new Map(),componentSplit=new Map(),keys=new Set();
 return lines.map((line,i)=>{
  const cells=csvCells(line);if(cells.length!==pilotHeader.length)throw Error('Row '+(i+2)+': expected '+pilotHeader.length+' comma-separated fields; do not use embedded commas.');
  const [machine,component,event,split,procedure,duty,matched,preW,preL,postW,postL,postH,healthy,forecast,locked,source]=cells;
  if(![machine,component,event,procedure,duty,source].every(Boolean)||!['calibration','validation'].includes(split)||!['yes','no'].includes(matched)||!['yes','no'].includes(locked))throw Error('Row '+(i+2)+': check IDs, split, yes/no values and source.');
  const key=JSON.stringify([machine,component,event,duty]);if(keys.has(key))throw Error('Duplicate machine/component/event/duty row '+(i+2));keys.add(key);
  for(const [map,id] of [[machineSplit,machine],[componentSplit,component]]){if(map.has(id)&&map.get(id)!==split)throw Error('Calibration/validation leakage: '+id+' appears in both splits.');map.set(id,split)}
  const nums=[preW,preL,postW,postL,postH,healthy,forecast].map((s,j)=>s===''&&j>=5?null:s===''?NaN:Number(s));
  if(nums.some((v,j)=>v!==null&&(!Number.isFinite(v)||v<0||([0,2,4].includes(j)&&v<=0))))throw Error('Row '+(i+2)+': positive work and duration, nonnegative fuel and optional intensities required.');
  const [w0,l0,w1,l1,h,b,pred]=nums,before=l0/w0,after=l1/w1,workRate=w1/h;
  const observed=(before-after)*w1,preExcess=b===null?null:(before-b)*workRate,postExcess=b===null?null:(after-b)*workRate,recovery=b!==null&&before>b?(before-after)/(before-b):null;
  const error=pred===null?null:(pred-after)*w1;
  if([before,after,workRate,observed,preExcess,postExcess,recovery,error].some(v=>v!==null&&!Number.isFinite(v)))throw Error('Non-finite computed value at row '+(i+2));
  return {machine,component,event,split,procedure,duty,matched:matched==='yes',locked:locked==='yes',source,w0,l0,w1,l1,h,b,pred,before,after,workRate,observed,preExcess,postExcess,recovery,error};
 });
}
function pilotMetrics(rows){
 // Holdout observations with traceable precommitted forecast; grouped by machine, then mean across machines.
 const eligible=rows.filter(r=>r.matched&&r.locked&&r.split==='validation'&&r.pred!==null);
 const machines=new Map();for(const r of eligible){const group=machines.get(r.machine)||[];group.push(r);machines.set(r.machine,group)}
 const stats=[...machines.values()].map(group=>({mae:group.reduce((s,r)=>s+Math.abs(r.pred-r.after),0)/group.length,bias:group.reduce((s,r)=>s+r.pred-r.after,0)/group.length}));
 return {paired:rows.filter(r=>r.matched).length,heldOut:eligible.length,machines:stats.length,mae:stats.length?stats.reduce((s,v)=>s+v.mae,0)/stats.length:null,bias:stats.length?stats.reduce((s,v)=>s+v.bias,0)/stats.length:null};
}
// Same-work 2-factor counterfactual. Negative interaction means simple summation overstates savings.
function jointAssessment(v){
 const {fuel,burdens,costs,price,ef,work}=v;
 if(!Number.isFinite(work)||work<=0||!Number.isFinite(price)||price<0||!Number.isFinite(ef)||ef<0||fuel.length!==4||burdens.length!==3||costs.length!==3||[...fuel,...burdens,...costs].some(x=>!Number.isFinite(x)||x<0))throw Error('Enter equal positive engine work, all four fuel totals and all three cost/GHG inventories; no missing values.');
 const [f00,f10,f01,f11]=fuel,savings=[f00-f10,f00-f01,f00-f11];
 const interaction=savings[2]-savings[0]-savings[1],dpf=(savings[0]+f01-f11)/2,other=(savings[1]+f10-f11)/2;
 const results=savings.map((litres,i)=>({litres,carbon:litres*ef-burdens[i],money:litres*price-costs[i],intensity:fuel[i+1]/work}));
 if([interaction,dpf,other,...results.flatMap(r=>Object.values(r))].some(x=>!Number.isFinite(x)))throw Error('Non-finite joint result.');
 return {interaction,dpf,other,results,naive:savings[0]+savings[1],joint:savings[2]};
}
function pilotNumber(id){const x=el(id);return x.value.trim()===''?NaN:x.valueAsNumber}
function pilotTable(root,headers,rows){
 const wrap=document.createElement('div');wrap.className='scroll';const table=document.createElement('table'),h=table.insertRow();headers.forEach(x=>{const th=document.createElement('th');th.textContent=x;h.append(th)});
 for(const row of rows){const tr=table.insertRow();row.forEach(x=>tr.insertCell().textContent=x)}
 wrap.append(table);root.append(wrap);return table;
}
function pilotDownload(content,name,type){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function displayPilot(){
 const root=el('pilotResult');root.replaceChildren();el('pilotExport').disabled=true;
 try{
  const rows=parsePilotCSV(el('pilotCSV').value),metrics=pilotMetrics(rows),kind=el('pilotKind').value;
  const isExample=kind==='example'||rows.some(r=>r.machine.startsWith('SYNTH-')||r.source.toLowerCase().includes('synthetic'));
  if(!isExample&&!el('pilotProtocol').value.trim())throw Error('Provide the study protocol or data provenance before evaluating operator-supplied observations.');
  if(isExample)textBlock(root,'p','SYNTHETIC demonstration only — these results are not empirical evidence.');
  else textBlock(root,'p','User-supplied observations; comparability and forecast lock are operator attestations, not independently verified.');
  const f=(v,d=4)=>v===null?'Not available':new Intl.NumberFormat('en-GB',{maximumFractionDigits:d}).format(v);
  textBlock(root,'p',metrics.paired+' / '+rows.length+' comparable pairs · '+metrics.heldOut+' eligible holdout predictions across '+metrics.machines+' held-out machines.');
  if(metrics.mae!==null)textBlock(root,'p','Machine-weighted holdout MAE: '+f(metrics.mae)+' L/kWh · bias (forecast − observed): '+f(metrics.bias)+' L/kWh. '+(metrics.machines<2?'Single-machine check only; no generalisation claim.':'Report alongside machine count; repeated observations are not independent.'));else textBlock(root,'p','No eligible locked holdout predictions. Calibration observations cannot be used to claim predictive validation.');
  pilotTable(root,['Machine / event','Split','Before L/kWh','After L/kWh','Equivalent-work fuel difference (L)','Pre excess L/h','Post excess L/h','Observed recovery (%)','Forecast error (L)','Status'],rows.map(r=>[r.machine+' / '+r.event,r.split,f(r.before),f(r.after),r.matched?f(r.observed,2):'Unmatched',r.matched?f(r.preExcess):'Unmatched',r.matched?f(r.postExcess):'Unmatched',r.matched&&r.recovery!==null?f(r.recovery*100,2):'Not available',r.matched&&r.locked&&r.error!==null?f(r.error,2):'Not evaluated',!r.matched?'Unmatched':r.recovery!==null&&(r.recovery<0||r.recovery>1)?'Investigate recovery / reference':r.split==='validation'&&r.locked&&r.pred!==null?'Holdout pair':'Descriptive / calibration']));
  textBlock(root,'p','Recovery uses the healthy-reference excess, not total fuel consumption. Negative or >100% observed recovery is retained and flagged for investigation, not clipped. Equivalent work alone cannot establish causal attribution.');
  el('pilotChoose').replaceChildren(new Option('Select matched calibration observation',''));
  rows.forEach((r,i)=>{if(r.matched&&r.split==='calibration'&&r.preExcess>0&&r.recovery>=0&&r.recovery<=1)el('pilotChoose').add(new Option(r.machine+' · '+r.event+' · '+r.procedure,String(i)))});
  el('pilotApply').disabled=el('pilotChoose').options.length===1;
  el('pilotExport').disabled=false;
  el('pilotExport').onclick=()=>pilotDownload(JSON.stringify({schema:'rex-dpf-pilot-v1',dataKind:isExample?'synthetic':'operator-supplied',protocol:el('pilotProtocol').value,rows,metrics,created:new Date().toISOString()},null,2),'DPF-pilot-results.json','application/json');
  el('pilotApply').onclick=()=>{
   try{const id=el('pilotChoose').value;if(id==='')throw Error('Select one matched calibration observation.');const r=rows[Number(id)],action=components.DPF.rows.findIndex(row=>row[0].toLowerCase()===r.procedure.toLowerCase());if(action<1)throw Error('Procedure must match an existing DPF action. Use its exact name from the model.');
    if(active!=='DPF'){el('component').value='DPF';el('component').onchange()}
    // Transfer only a descriptive calibration datum. Preserve other action ranges; require edits if central conflicts.
    setup10();setup9();setup11();mark111('Pilot observation transferred. Verify local assumptions.');el("planAssume").checked=false;drawGates();el('integrity').selectedIndex=0;el('compliance').selectedIndex=0;el('machineRef').value=r.machine;el('choices').dataset.part='';el('forecastMode').value='constant';el('p1').value=r.preExcess;el('healthy').value=r.b*r.workRate;el('penSource').selectedIndex=isExample?0:1;el('assetId').value=r.component;el('penEvidence').value=(isExample?'SYNTHETIC ':'')+'Matched calibration observation '+r.event+'; work-normalised; '+r.source;
    const recovery=r.recovery*100,low=el('r'+action+'c2'),central=el('r'+action+'c3'),high=el('r'+action+'c4');
    // Keep an ordered range; do not narrow it to a single observation.
    if(recovery<low.valueAsNumber)low.value=recovery;if(recovery>high.valueAsNumber)high.value=recovery;central.value=recovery;
    el('ev'+action).value=(isExample?'Synthetic ':'')+'One matched calibration observation: '+r.event;
    el('cfg'+action+'source').value=isExample?'F · illustrative':'E · operator estimate';el('cfg'+action+'basis').value=r.source;
    el('planResult').textContent='';el('uncertaintyResult').textContent='';update();
    el('pilotMessage').textContent='Transferred pre-service excess and central recovery only. Recheck all assumptions and technical eligibility; this is not a validated restoration distribution.';
   }catch(e){el('pilotMessage').textContent=e.message}
  };
 }catch(e){root.textContent=e.message;el('pilotChoose').replaceChildren(new Option('No valid rows',''));el('pilotApply').disabled=true}
}
function displayJoint(){
 const root=el('jointResult');root.replaceChildren();el('jointExport').disabled=true;
 try{
  const v={work:pilotNumber('jointWork'),fuel:[0,1,2,3].map(i=>pilotNumber('jointFuel'+i)),burdens:[1,2,3].map(i=>pilotNumber('jointGHG'+i)),costs:[1,2,3].map(i=>pilotNumber('jointCost'+i)),price:pilotNumber('jointPrice'),ef:pilotNumber('jointEF')};
  const result=jointAssessment(v),other=el('jointOther').value,mode=el('jointMode').value,reviewed=el('jointMatched').checked&&el('jointEvidence').value.trim()&&mode!=='example';
  const names=['DPF only',other+' only','Both'];
  textBlock(root,'h3',mode==='example'?'Interaction accounting with example values':reviewed?'User-attested comparable counterfactuals':'Conditional scenario — comparability not confirmed');
  textBlock(root,'p','Naive addition: '+fmt(result.naive)+' L · joint prediction: '+fmt(result.joint)+' L · interaction: '+fmt(result.interaction)+' L. '+(result.interaction<0?'Adding isolated savings overstates joint savings.':result.interaction>0?'Joint benefit exceeds the sum of isolated savings.':'Additive in this entered case only.'));
  const prof=result.results.map((r,i)=>[names[i],fmt(r.litres),fmt(r.intensity),fmt(r.carbon),fmt(r.money),r.carbon>=0&&r.money>=0?'Nonnegative both':'Trade-off']);
  pilotTable(root,['Portfolio','Fuel saved (L)','Fuel intensity (L/kWh)','Net GHG saving (kg)','Net money saved (€)','Screening outcome'],prof);
  textBlock(root,'p','Interaction-aware attribution (average marginal contribution): DPF '+fmt(result.dpf)+' L; '+other+' '+fmt(result.other)+' L. Their sum equals the joint saving. These are an allocation of the scenario result, not independent causal measurements.');
  textBlock(root,'p','Portfolio analysis does not approve any intervention. Joint procedure cost and GHG are supplied independently to account for shared work; no automatic addition. The single-component lifetime optimiser remains separate.');
  el('jointExport').disabled=false;el('jointExport').onclick=()=>pilotDownload(JSON.stringify({schema:'rex-joint-pilot-v1',other,mode,reviewed:!!reviewed,evidence:el('jointEvidence').value,inputs:v,result},null,2),'DPF-interaction-scenario.json','application/json');
 }catch(e){root.textContent=e.message}
}
function initPilot(){
 el('pilotHeader').textContent=pilotHeader.join(',');
 el('pilotTemplate').onclick=()=>pilotDownload(pilotHeader.join(',')+'\n','DPF-validation-template.csv','text/csv');
 el('pilotSample').onclick=()=>{el('pilotKind').value='example';el('pilotCSV').value=pilotSample;el('pilotMessage').textContent='';displayPilot()};
 el('pilotRun').onclick=displayPilot;
 el('pilotFile').onchange=async()=>{try{const file=el('pilotFile').files[0];if(!file)return;if(file.size>5e6)throw Error('File exceeds 5 MB.');el('pilotCSV').value=await file.text();el('pilotKind').value='observed';displayPilot()}catch(e){el('pilotResult').textContent=e.message}finally{el('pilotFile').value=''}};
 el('jointSample').onclick=()=>{el('jointMode').value='example';el('jointMatched').checked=false;el('jointEvidence').value='Synthetic illustration';el('jointWork').value=1000;[350,320,330,310].forEach((v,i)=>el('jointFuel'+i).value=v);[12,10,19].forEach((v,i)=>el('jointGHG'+(i+1)).value=v);[25,20,42].forEach((v,i)=>el('jointCost'+(i+1)).value=v);el('jointPrice').value=1.5;el('jointEF').value=3.24;displayJoint()};
 el('jointRun').onclick=displayJoint;
 el('pilotSection').addEventListener('input',e=>{if(e.target.id==='pilotChoose')return;if(e.target.id.startsWith('pilot')&&e.target.id!=='pilotFile'){el('pilotResult').textContent='Inputs changed. Run validation again.';el('pilotApply').disabled=true;el('pilotExport').disabled=true;el('pilotMessage').textContent=''}if(e.target.id.startsWith('joint')){el('jointResult').textContent='Inputs changed. Recalculate.';el('jointExport').disabled=true}});
}
