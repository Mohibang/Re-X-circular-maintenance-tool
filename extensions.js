// Configuration, uncertainty and versioned data exchange. No external connection is implied.
const evidenceGrades=['F · illustrative','E · operator estimate','D · comparable literature','C · OEM documentation','B · validated twin / test','A · individual measurement'];
const uncertaintyDefs=[['penalty','Penalty trajectory'],['growth','Post-intervention growth'],['duration','Validity duration'],['ghg','Intervention GHG'],['cost','Intervention cost'],['price','Diesel price'],['ef','Diesel GHG intensity']];
const extendedFields=['reference112','reviewer112','duty112','machineRef','freshHours','riskLink','assetId','observedAt','twinVersion','attribution','uncMethod','compliance','complianceBasis'];
function seedConfig(row,shared){
 const c=defaultActionConfig();c.mode='linear';c.slope=Number(((shared[1]||0)*row[3]/row[5]).toPrecision(5));return c;
}
function drawConfigs(actions,shared){
 const root=el('actionConfigs');root.replaceChildren();
 actions.forEach((row,i)=>{
  if(!i)return;
  const c=row[10]||seedConfig(row,shared),d=document.createElement('details');d.className='cfg';
  const summary=document.createElement('summary');summary.textContent=row[0];d.append(summary);
  const grid=document.createElement('div');grid.className='grid';d.append(grid);
  const defs=[['mode','Trajectory method','select',['linear','curve','legacy']],['slope','Growth (L/h per operating h)','number'],['source','Evidence grade','select',evidenceGrades],['basis','Evidence reference (required for verified grade)','text'],['prior','Prior interventions of this type','number'],['max','Maximum lifetime count (blank = unspecified)','number'],['since','Hours since last of this type (optional)','number'],['gap','Minimum interval (h)','number'],['inventoryMode','Event burden method','select',['total','inventory']],['downtime','Downtime per event (h)','number'],['downtimeRate','Downtime cost (€/h)','number'],['expiry','Latest permitted start (h from now)','number'],['prob','Failure risk per service (%)','number'],['failureCost','Additional cost if failed (€)','number'],['failureGHG','Additional GHG if failed (kg CO₂e)','number'],['mass','Original mass (kg)','number'],['retained','Original mass retained (kg)','number'],['extension','Life extension (h)','number']];
  defs.forEach(([key,label,type,opts])=>{const l=document.createElement('label');l.textContent=label;const input=document.createElement(type==='select'?'select':'input');input.id='cfg'+i+key;if(opts)opts.forEach(o=>input.add(new Option(o==='F · illustrative'?'F · example value':o,o)));else {input.type=type;if(type==='number'){input.min='0';input.step='any'}}input.value=c[key]??'';l.append(input);grid.append(l)});
  for(const [key,label,placeholder] of [['curve','Growth trajectory (CSV; hours,additional L/h)','0,0\n250,0.12\n500,0.25'],['inventory','Inventory CSV: flow,unit,quantity,kg CO₂e/unit,EUR/unit[,MJ/unit,water m³/unit,primary material kg/unit,waste kg/unit,acidification mol H⁺ eq/unit] (no header)','Electricity,kWh,10,0.2,0.15\nWater,L,20,0.001,0.003']]){
   const l=document.createElement('label');l.textContent=label;const input=document.createElement('textarea');input.id='cfg'+i+key;input.placeholder=placeholder;input.value=c[key]||'';l.append(input);d.append(l);
  }
  const note=document.createElement('p');note.className='sub';note.textContent='The example slope comes from the example residual recovery and duration; replace it with your follow-up observations. Inventory mode replaces aggregate event GHG and cost; enter transport, materials, process energy, labour and waste separately. Downtime cost is added in either mode.';d.append(note);const more=document.createElement('details');more.className='fold';more.innerHTML='<summary>Failure risk and circularity</summary><p>Enter all three risk fields together. Include only incremental consequences beyond the quoted service and fuel forecast. The model adds the probability-weighted burden once per event. Leave blank to omit risk. Mass and lifetime indicators are reported separately.</p>';const sub=document.createElement('div');sub.className='grid';more.append(sub);for(const field of [...grid.children].slice(-6))sub.append(field);grid.after(more);root.append(d);
 });
}
function readConfig(i){
 const c=defaultActionConfig();
 for(const key of Object.keys(c)){
  const input=el('cfg'+i+key);if(!input)continue;
  c[key]=input.type==='number'?(input.value===''&&!input.validity.badInput&&c[key]===null?null:input.valueAsNumber):input.value;
 }
 if(c.source!=='F · illustrative'&&!c.basis.trim())c.source='F · illustrative';
 return c;
}
function drawUncertainty(draft){
 const root=el('uncertaintyFields');root.replaceChildren();
 for(const [key,label] of uncertaintyDefs)for(const edge of ['low','high']){
  const l=document.createElement('label');l.textContent=label+' · '+edge+' ×';const x=document.createElement('input');x.type='number';x.min='0';x.step='0.01';x.id='u'+key+edge;x.value=draft?.['u'+key+edge]??'1';l.append(x);root.append(l);
 }
}
function uncertaintyInputs(){
 return Object.fromEntries(uncertaintyDefs.map(([key])=>{
  const low=el('u'+key+'low').valueAsNumber,high=el('u'+key+'high').valueAsNumber;
  if(!Number.isFinite(low)||!Number.isFinite(high)||low<0||low>1||high<1||(['price','ef','duration'].includes(key)&&low===0))throw Error('Use finite low ≤ 1 ≤ high multipliers; duration, price and GHG intensity must stay positive.');
  return [key,[low,1,high]];
 }));
}
function adjusted(shared,values){
 const s=shared.slice();s[1]*=values.penalty;s[2]*=values.price;s[3]*=values.ef;
 if(s[4])s[4]=s[4].map(([t,v])=>[t,v*values.penalty]);
 s[5]={...s[5],growthFactor:values.growth,durationFactor:values.duration,ghgFactor:values.ghg,costFactor:values.cost};return s;
}
function triangular(lo,mid,hi,u){if(lo===hi)return lo;const split=(mid-lo)/(hi-lo);return u<split?lo+Math.sqrt(u*(hi-lo)*(mid-lo)):hi-Math.sqrt((1-u)*(hi-lo)*(hi-mid))}
function uncertaintyAnalysis(actions,shared,ranges,objective,carbonPrice,mode,N=400,link='independent'){
 const keys=Object.keys(ranges),central=Object.fromEntries(keys.map(k=>[k,1])),runs=[];
 function measure(values,scenario,rows=actions,label=''){
  const results=evaluate(rows,adjusted(shared,values),scenario);
  runs.push({label,results,winners:shared[5]?.referenceIndex!=null&&results.length===1?[]:leaders(results,objective,carbonPrice).map(r=>r.index)});
 }
 measure(central,1,actions,'Central');
 if(mode==='mc'){
  let seed=87371;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let n=0;n<N;n++){
   const u=rand(),values=Object.fromEntries(keys.map(k=>[k,triangular(...ranges[k],link==='linked'&&k==='growth'?1-u:rand())]));
   const rows=actions.map((r,i)=>i?Object.assign(r.slice(),{3:triangular(r[2],r[3],r[4],link==='linked'?u:rand())}):r);
   measure(values,1,rows);
  }
 }else{
  measure(central,0,actions,'Low restoration');measure(central,2,actions,'High restoration');
  for(const k of keys)for(const bound of [0,2])measure({...central,[k]:ranges[k][bound]},1,actions,k+' '+(bound===0?'low':'high'));
  const pessimistic=Object.fromEntries(keys.map(k=>[k,ranges[k][['growth','cost','ghg'].includes(k)?2:0]]));
  const optimistic=Object.fromEntries(keys.map(k=>[k,ranges[k][['growth','cost','ghg'].includes(k)?0:2]]));
  measure(pessimistic,0,actions,'Joint stress scenario');measure(optimistic,2,actions,'Joint favourable scenario');
 }
 return runs;
}
function runUncertainty(){
 const root=el('uncertaintyResult');root.replaceChildren();
 try{
  applyEvidence();const shared=readShared(),actions=getActions(),ranges=uncertaintyInputs(),mode=el('uncMethod').value,[obj,cp]=selectedObjective();
  if(mode==='mc'&&!el('mcConsent').checked)throw Error('Confirm the assumed distributions first.');
  if(!evaluate(actions,shared,1).length)throw Error('No qualifying reference or route. Check the Inspection evidence and risk limit.');
  if(recordMode())textBlock(root,'p','Relative to '+shared[5].referenceName+'. Draws without a feasible reference have no winner.');
  const runs=uncertaintyAnalysis(actions,shared,ranges,obj,cp,mode,400,el('riskLink').value),samples=mode==='mc'?runs.slice(1):runs;
  textBlock(root,'p',mode==='mc'?'400 seeded samples under the selected triangular assumptions, not empirically calibrated probabilities.':'19 bounded scenarios (central, restoration bounds, one-at-a-time multipliers, joint stress/favourable). Multipliers of 1 mean no variation was supplied. Ranges are observed scenario outcomes, not full mathematical bounds.');
  if(recordMode())textBlock(root,'p',samples.filter(s=>!s.results.length).length+' of '+samples.length+' cases without a qualifying reference.');
  const table=document.createElement('table'),h=table.insertRow();for(const x of ['Action','Net GHG range (kg)','Net cost saving range (€)','Nonnegative GHG & cost','Feasible cases','Preferred or tied']){const th=document.createElement('th');th.textContent=x;h.append(th)} 
  actions.forEach((a,i)=>{
   if(a[1]!=='Yes')return;const rs=samples.flatMap(s=>s.results.filter(r=>r.index===i));if(!rs.length)return;
   const range=k=>fmt(Math.min(...rs.map(r=>r[k])))+' to '+fmt(Math.max(...rs.map(r=>r[k])));
   const count=rs.filter(r=>r.money>=-1e-8&&r.carbon>=-1e-8).length,win=samples.filter(r=>r.winners.includes(i)).length;
   const label=n=>mode==='mc'?fmt(n/samples.length*100)+'%':n+' / '+samples.length;
   const tr=table.insertRow();[a[0],range('carbon'),range('money'),label(count),label(rs.length),label(win)].forEach(v=>tr.insertCell().textContent=v);
  });root.append(table);
  if(mode==='bounds'){
   const baseline=runs[0].winners.find(i=>i>0)??runs[0].results.filter(r=>r.index>0).sort((a,b)=>b.carbon-a.carbon)[0]?.index;if(baseline!==undefined){
    const base=runs[0].results.find(r=>r.index===baseline);
    const effects=runs.slice(1).filter(r=>r.label!=='Joint stress scenario'&&r.label!=='Joint favourable scenario').map(run=>{const r=run.results.find(x=>x.index===baseline);return {label:run.label,ghg:r?Math.abs(r.carbon-base.carbon):Infinity,cost:r?Math.abs(r.money-base.money):Infinity}}).sort((a,b)=>b.ghg-a.ghg);
    textBlock(root,'p','Largest GHG sensitivity for central preferred intervention (or highest-GHG-saving intervention if no action breaks even): '+effects.slice(0,3).map(e=>e.label+' ('+(Number.isFinite(e.ghg)?fmt(e.ghg)+' kg':'infeasible')+')').join(' · '));
    const costs=effects.slice().sort((a,b)=>b.cost-a.cost);textBlock(root,'p','Largest cost sensitivity: '+costs.slice(0,3).map(e=>e.label+' ('+(Number.isFinite(e.cost)?'€'+fmt(e.cost):'infeasible')+')').join(' · '));
   }
  }
 }catch(e){root.textContent=e.message}
}
function advancedDraft(){
 return {contextReview:reviews111.get(active)??null,planning:draft11(),life:draft10(),circular:nineDraft(),...Object.fromEntries([...extendedFields,'mcConsent','caseMode','integrity',...uncertaintyDefs.flatMap(([k])=>['u'+k+'low','u'+k+'high']),...components[active].rows.flatMap((_,i)=>['gate'+i,'basis'+i,...(i?['reviewed'+i,'proof112_'+i]:[])])].map(id=>[id,el(id).type==='checkbox'?el(id).checked:el(id).value]))};
}
function restoreAdvanced(draft){
 drawUncertainty(draft);for(const id of extendedFields){const input=el(id);input.value=draft?.[id]??(id==='reference112'?'0':id==='freshHours'?'24':id==='riskLink'?'independent':id==='uncMethod'?'bounds':id==='compliance'?'Unverified':'')}
 el('mcConsent').checked=draft?.mcConsent??false;el('caseMode').value=draft?.caseMode??'demo';el('integrity').value=draft?.integrity??'Unassessed';
 components[active].rows.forEach((_,i)=>{if(i){el('proof112_'+i).value=draft?.['proof112_'+i]??'';el('reviewed'+i).checked=draft?.['reviewed'+i]??false};el('gate'+i).value=draft?.['gate'+i]??'More evidence needed';el('basis'+i).value=draft?.['basis'+i]??''});
 el('mcConsentLabel').hidden=el('uncMethod').value!=='mc';el('uncertaintyResult').textContent='';el('twinStatus').textContent='';
}
function downloadJSON(obj,name){const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function actionForecasts(actions){return actions.slice(1).map(r=>{const c=config(r);return {action:r[0],recovery:[r[2],r[3],r[4]],validityHours:r[5],method:c.mode,slopeLhPerHour:c.slope,growthCurve:c.mode==='curve'?parseForecast(c.curve,r[5]):null,evidence:c.basis,grade:c.source}})}
function snapshot(){const doc=snapshotCore();return window.rexLifePolicyExport?window.rexLifePolicyExport(doc):doc}
function snapshotCore(){
 const shared=readShared();validShared(shared);
 return {schema:'rex-component-v1',machineId:el('machineRef').value,component:active,componentId:el('assetId').value,observedAt:el('observedAt').value,twinVersion:el('twinVersion').value,dutyAttribution:el('attribution').value,units:{hours:'h',excessFuel:'L/h'},periodHours:shared[0],currentExcessLh:shared[1],forecast:(shared[4]||[[0,shared[1]],[shared[0],shared[1]]]),diagnostics:readDiagnostics(),source:el('penSource').value,actions:getActions(),actionForecasts:actionForecasts(getActions()),uncertainty:uncertaintyInputs(),assessment:advancedDraft(),exportedAt:new Date().toISOString()};
}
function validateSnapshot(doc,maxAge=24){
 if(!doc||['machineId','componentId','twinVersion','observedAt','dutyAttribution'].some(k=>typeof doc[k]!=='string'||!doc[k].trim()))throw Error('Provide machine and component IDs, twin version, observation time and duty attribution.');
 const age=(Date.now()-Date.parse(doc.observedAt))/3600000;
 if(!/(Z|[+-]\d{2}:\d{2})$/i.test(doc.observedAt)||!Number.isFinite(age)||age<0||!(maxAge>0)||age>maxAge)throw Error('Check timestamp, time zone and maximum age. Future or stale observations cannot be imported.');
 if(!doc||doc.schema!=='rex-component-v1'||!Object.hasOwn(components,doc.component)||doc.units?.hours!=='h'||doc.units?.excessFuel!=='L/h'||!Number.isFinite(doc.periodHours)||doc.periodHours<=0||!Number.isFinite(doc.currentExcessLh)||doc.currentExcessLh<0||!Array.isArray(doc.forecast))throw Error('Invalid schema, units, component or forecast.');
 const csv=doc.forecast.map(p=>Array.isArray(p)&&p.length===2?p.join(','):'invalid').join('\n'),points=parseForecast(csv,doc.periodHours);if(Math.abs(points[0][1]-doc.currentExcessLh)>1e-8)throw Error('Current excess and forecast hour zero disagree.');
 return csv;
}
function validateActionForecasts(doc){
 const incoming=doc.actionForecasts;if(incoming===undefined)return [];if(!Array.isArray(incoming)||incoming.length>components[doc.component].rows.length-1)throw Error('Invalid action forecast list.');
 const seen=new Set();return incoming.map(f=>{const index=components[doc.component].rows.findIndex(r=>r[0]===f?.action);if(index<=0||seen.has(index)||!Array.isArray(f.recovery)||f.recovery.length!==3||f.recovery.some(v=>!Number.isFinite(v)||v<0||v>1)||f.recovery[0]>f.recovery[1]||f.recovery[1]>f.recovery[2]||!Number.isFinite(f.validityHours)||f.validityHours<=0||!['legacy','linear','curve'].includes(f.method))throw Error('Invalid or unknown post-service forecast for '+String(f?.action));seen.add(index);
 let curve='';if(f.method==='curve'){if(!Array.isArray(f.growthCurve))throw Error('Growth curve required.');curve=f.growthCurve.map(p=>Array.isArray(p)&&p.length===2?p.join(','):'invalid').join('\n');const points=parseForecast(curve,f.validityHours);if(points[0][1]!==0||points.some((p,i)=>i&&p[1]<points[i-1][1]))throw Error('Growth curve must start from zero and be nondecreasing.');}if(f.method==='linear'&&(!Number.isFinite(f.slopeLhPerHour)||f.slopeLhPerHour<0))throw Error('Nonnegative growth slope required.');return {...f,index,curve}});
}
function initExtensions(){
 el('runUncertainty').onclick=runUncertainty;
 el('exportTwin').onclick=()=>{try{const doc=snapshot();if(el('penSource').selectedIndex===2)validateSnapshot(doc,el('freshHours').valueAsNumber);downloadJSON(doc,'REX-'+active+'-snapshot.json');el('twinStatus').textContent='Snapshot exported.'}catch(e){el('twinStatus').textContent=e.message}};
 el('importTwin').onchange=async()=>{try{
  const file=el('importTwin').files[0];if(!file)return;if(file.size>2e6)throw Error('Snapshot exceeds 2 MB.');const doc=JSON.parse(await file.text()),csv=validateSnapshot(doc,el('freshHours').valueAsNumber),forecasts=validateActionForecasts(doc);
  if(doc.component!==active)throw Error('Select the matching component type in Operator before importing.');
  for(const [key,id] of [['componentId','assetId'],['machineId','machineRef']])if(el(id).value.trim()&&doc[key].trim()!==el(id).value.trim())throw Error('Identity mismatch. Check the selected machine and part.');
  const changeLog=importReview111(doc,forecasts);setup11();el("planAssume").checked=false;const previous10=draft10();setup10({...previous10,on10:false});
  const incoming9=doc.assessment?.circular||{};
  const keep9=Object.fromEntries(['riskCap','tolerance','wm','wf','wl'].map(k=>[k,el(k).value]));
  setup9(Object.fromEntries(nineKeys().filter(k=>typeof incoming9[k]==='string'&&k!=='riskCap'&&k!=='tolerance'&&!['wm','wf','wl'].includes(k)).map(k=>[k,incoming9[k]])));
  for(const [k,v] of Object.entries(keep9))el(k).value=v;
  el('choices').dataset.part='';el('machineRef').value=doc.machineId;el('integrity').selectedIndex=0;el('faultMode').value='';el('penEvidence').value=doc.dutyAttribution;
  document.querySelectorAll('#diagnosticFields input').forEach(x=>x.value='');
  if(doc.component!==active){el('component').value=doc.component;el('component').onchange()}
  el('p0').value=doc.periodHours;el('retirement').value='';el('p1').value=doc.currentExcessLh;el('forecastMode').value='trajectory';el('forecastCSV').value=csv;
  el('penSource').value='Digital twin export';el('assetId').value=String(doc.componentId||'');el('observedAt').value=String(doc.observedAt||'');el('twinVersion').value=String(doc.twinVersion||'');el('attribution').value=String(doc.dutyAttribution||'');
  for(const [i,[name,unit]] of componentDiagnostics[active].entries()){const v=doc.diagnostics?.[name+' ('+unit+')'];if(v!==''&&Number.isFinite(Number(v)))el('diag'+i).value=Number(v)}
  // Import action predictions and observation fields only; never promote an external procedure to eligible.
  for(let i=1;i<components[active].rows.length;i++){el('ev'+i).value='';el('cfg'+i+'source').selectedIndex=0;el('cfg'+i+'basis').value=''}
  for(const f of forecasts){const i=f.index;f.recovery.forEach((v,j)=>el('r'+i+'c'+(j+2)).value=v*100);el('r'+i+'c5').value=f.validityHours;el('cfg'+i+'mode').value=f.method;el('cfg'+i+'slope').value=Number.isFinite(f.slopeLhPerHour)?f.slopeLhPerHour:0;el('cfg'+i+'curve').value=f.curve;el('cfg'+i+'source').selectedIndex=0;el('cfg'+i+'basis').value='Imported unverified forecast · '+String(doc.twinVersion||'version unspecified')+' · '+String(f.evidence||'');}
  if(doc.uncertainty){for(const [k] of uncertaintyDefs){const pair=doc.uncertainty[k];if(Array.isArray(pair)&&pair.length===3&&Number.isFinite(pair[0])&&Number.isFinite(pair[2])&&pair[0]>=0&&pair[0]<=1&&pair[2]>=1&&(!['duration','price','ef'].includes(k)||pair[0]>0)){el('u'+k+'low').value=pair[0];el('u'+k+'high').value=pair[2]}}}
  el('caseMode').value='record';el('compliance').value='Unverified';el('complianceBasis').value='';drawGates();el('planResult').textContent='';el('uncertaintyResult').textContent='';mark111(changeLog);update();el('twinStatus').textContent='Observations and supplied post-service forecasts imported as unverified. Review eligibility and local inventory. Life cycle is off until local cost and impact settings are reviewed.';
 }catch(e){el('twinStatus').textContent=e.message}finally{el('importTwin').value=''}};
}
