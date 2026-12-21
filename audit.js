// Fixed schedule, varying one assumption at a time.
function limitsFor(row,r,s,scenario){
 const c=config(row),n=r.events,need=Math.max(r.outlay/s[2],r.burden/s[3]);
 const run=(a,x)=>simulateFixed(a,r.index,s,scenario,s[0],x).litres;
 let recovery=null,slope=null;
 if(n<=500){
  if(run(row,1)>=need-1e-9){
   let lo=0,hi=1;
   for(let j=0;j<36;j++){const m=(lo+hi)/2;if(run(row,m)>=need)hi=m;else lo=m}
   recovery=hi*100;
  }
  if(c.mode==='linear'){
   const flat=row.slice();flat[10]={...c,slope:0};
   const v=run(flat),k=flat.slice();k[10]={...c,slope:1};
   if(v>=need&&v>run(k))slope=(v-need)/(v-run(k));
  }
 }
 return {need,recovery,slope,cost:r.litres*s[2]/n,ghg:r.litres*s[3]/n,downtime:c.downtimeRate>0?c.downtime+r.money/n/c.downtimeRate:null};
}
function reviewDecision(rows,s,actions,preferred){
 let root=el('decisionAudit'),badge=el('reviewStatus');
 if(!root){
  root=document.createElement('div');root.id='decisionAudit';el('resultsSection').prepend(root);
  badge=textBlock(el('winner').parentElement,'p','');badge.id='reviewStatus';
 }
 const prior=el('limitChoice')?.value;
 root.replaceChildren();
 const rec=recordMode(),options=rows.filter(r=>r.index),missing=[];
 if(!el('machineRef').value.trim()||!el('assetId').value.trim())missing.push('machine or part ID');
 if(!el('penSource').selectedIndex||!el('penEvidence').value.trim())missing.push('fuel evidence');
 if(options.some(r=>config(actions[r.index]).source===evidenceGrades[0]))missing.push('service evidence');
 if(rec&&actions.some((a,i)=>effectiveGate(i)==='More evidence needed'))missing.push('eligibility checks');
 badge.textContent=!rec?(rows.some(r=>r.extrapolated>1e-8)?'Forecast runs past service validity':''):missing.length?'Review needed · '+missing.join(', '):'Operator assessment';badge.hidden=!badge.textContent;
 textBlock(root,'h2','Fixed-policy decision');
 if(rows[0]?.reference)textBlock(root,'p','Savings relative to '+rows[0].reference+'.');
 textBlock(root,'p','Fuel source · '+el('penSource').value+(s.length?' · '+fmt(s[1])+' L/h initially':'')+'. The remaining-life plan compares mixed schedules separately.');
 textBlock(root,'p',!rows.length?el('description').textContent:!preferred.length?el('description').textContent:preferred.length===1&&!preferred[0]&&!rows[0].referenceIndex&&el('objective').value==='breakeven'?'Continued operation leads. No ranked intervention saves more GHG while covering its cost.':'Selected by '+el('objective').selectedOptions[0].textContent+' · '+preferred.map(i=>actions[i][0]).join(' / '));
 const details=document.createElement('details');details.className='fold';textBlock(details,'summary','Eligibility, evidence and risk');
 pilotTable(details,['Procedure','Ranking','Basis','Expected failure burden / event','Mass retained','Life added'],actions.map((a,i)=>{
  const c=config(a),r=rows.find(x=>x.index===i);
  const reason=rec?effectiveGate(i):'Excluded';
  return [a[0],r?preferred.includes(i)?'Selected':r.money<0&&r.carbon<0?'Cost and GHG increase':r.money<0?'Net cost':r.carbon<0?'GHG increase':'Alternative':a[1]==='Yes'?rows.length?'Check risk, irreducible fuel floor, service limits or coverage':'See review':reason, [rec?el('basis'+i).value:'',i?c.source:'',c.basis,a[9]].filter(Boolean).join(' · ')||'—',c.prob==null?'Omitted':'€'+fmt(c.prob*c.failureCost/100)+' · '+fmt(c.prob*c.failureGHG/100)+' kg CO₂e',c.retained==null?'—':fmt(100*c.retained/c.mass)+'%',c.extension==null?'—':fmt(c.extension)+' h'];
 }));
 textBlock(details,'p','Only eligible procedures enter the ranking. Excess fuel must exceed any positive irreducible floor at each service. Sensitivity curves hold the schedule fixed and can include hypothetical values outside this limit. Inspection mode requires service coverage for the full period. Material retention and added life are reported separately from GHG and cost.');
 root.append(details);
 for(const r of rows){
  if(r.extrapolated>1e-8)textBlock(root,'p',r.name+' · '+fmt(r.extrapolated)+' h extrapolated beyond validity.');
  if(r.life?.relativeTerminal??r.life?.terminal)textBlock(root,'p',r.name+' · €'+fmt(r.money-(r.life.relativeTerminal??r.life.terminal))+' NPV without residual value.');
  if(Math.abs(r.money)<0.5&&r.index)textBlock(root,'p',r.name+' · within €0.50 of break-even. Review input precision.');
 }
 if(recordMode()&&el('compliance').value==='Not acceptable')textBlock(root,'p','Failed acceptance check. No action may be recommended.');
 if(!rows.length)return;
 if(rows[0].referenceIndex){
  textBlock(root,'p','Use Payback to compare service trajectories. Absolute limits against untreated operation do not apply.');
 }
 if(options.length){
  for(const r of options){
   const a=actions[r.index],cfg=config(a);
   if(!r.referenceIndex&&a[2+el('scenario').selectedIndex]===0&&r.litres>0)textBlock(root,'p',r.name+' · zero initial recovery. Fuel savings depend on the assumed future trajectories. Check the untreated and serviced forecasts.');
   if(cfg.source===evidenceGrades[0]&&cfg.mode==='linear'&&a[2+el('scenario').selectedIndex]!==0)textBlock(root,'p',r.name+' · example growth '+fmt(cfg.slope*1000)+' L/h per 1,000 h. Check against follow-up observations.');
  }
 }
 if(options.length&&!rows[0].referenceIndex){
  const label=textBlock(root,'label','Break-even limits for'),select=document.createElement('select');select.id='limitChoice';label.append(select);
  options.forEach(r=>select.add(new Option(r.name,r.index)));
  select.value=String(options.find(r=>String(r.index)===prior)?.index??options.find(r=>preferred.includes(r.index))?.index??options.find(r=>r.index===2)?.index??options[0].index);
  const box=textBlock(root,'div','');
  select.onchange=()=>{
   box.replaceChildren();const r=options.find(x=>x.index===Number(select.value)),a=actions[r.index],c=config(a);if(r.life){pilotTable(box,['Discounted comparison','Limit or margin'],limits10(a,r,s));textBlock(box,'p','Negative margins show the required reduction per event. Each limit holds the schedule fixed.');return}const t=limitsFor(a,r,s,el('scenario').selectedIndex);
   const max=v=>v<0?'Unattainable':fmt(v);
   const data=[['Fuel saved (L)',fmt(r.litres),'≥ '+fmt(t.need)],['Recovery (%)',fmt(a[2+el('scenario').selectedIndex]*100),r.events>500?'Over 500 events':t.recovery===null?'Unattainable':'≥ '+fmt(t.recovery)],['Total €/event',fmt(r.outlay/r.events),t.cost<0?'Unattainable':'≤ '+max(t.cost)],['kg CO₂e/event',fmt(r.burden/r.events),t.ghg<0?'Unattainable':'≤ '+max(t.ghg)]];
   if(c.mode==='linear'&&r.events<=500)data.push(['Growth (L/h per 1000 h)',fmt(c.slope*1000),t.slope===null?'Unattainable':'≤ '+fmt(t.slope*1000)]);
   if(t.downtime!==null)data.push(['Downtime (h/event)',fmt(c.downtime),t.downtime<0?'Unattainable':'≤ '+max(t.downtime)]);
   pilotTable(box,['Measure','Current','Limit'],data);
   textBlock(box,'p','Fuel, recovery and growth limits cover both cost and GHG. Cost and downtime limits cover economics alone. The GHG limit covers emissions alone. Each assumes the same schedule and all other inputs fixed. Values rounded.');
  };select.onchange();
 }
 const btn=textBlock(root,'button','Save printable decision report');
 btn.onclick=()=>{
  const page=document.createElement('article');
  textBlock(page,'h1','RE-X · '+active+' · v'+(window.rex13?.version||'13'));
  textBlock(page,'p',new Date().toISOString()+' · '+el('machineRef').value+' / '+el('assetId').value+' · '+badge.textContent);
  textBlock(page,'h2',el('winner').textContent);textBlock(page,'p',el('description').textContent);
  textBlock(page,'p',s[0]+' h · '+s[1]+' L/h · €'+s[2]+'/L · '+s[3]+' kg CO₂e/L · '+el('scenario').value+' recovery · '+el('penSource').value+' · '+el('penEvidence').value);
  const copy=el('resultsSection').cloneNode(true);copy.querySelectorAll('details').forEach(x=>x.open=true);copy.querySelectorAll('button').forEach(x=>x.remove());copy.querySelector('select')?.replaceWith(el('limitChoice')?.selectedOptions[0].textContent||'');
  page.append(copy);if(active==='DPF'&&window.rex13?.reportNode){const life=window.rex13.reportNode();if(life)page.append(life)}textBlock(page,'h2','Input record');textBlock(page,'pre',JSON.stringify({settings:advancedDraft(),diagnostics:readDiagnostics(),forecast:s[4]||'constant',actions,columns:[...columns,'Configuration'],recoveryUnit:'fraction',objective:selectedObjective()},null,2));
  pilotDownload('<!doctype html><meta charset="utf-8"><title>RE-X assessment</title><style>body{font:14px system-ui;margin:4%;color:#163d40}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #ccc;padding:6px;text-align:left}pre,td{white-space:pre-wrap;overflow-wrap:anywhere}tr{break-inside:avoid}</style>'+page.outerHTML,'REX-'+active+'-v11.2.html','text/html');
 };
}
