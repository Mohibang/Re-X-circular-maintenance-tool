const recordMode=()=>el('caseMode').value==='record';
const casePrefix='heavy-rex-v3/';
function drawGates(){
 const ref=el('reference112');
 ref.replaceChildren(...components[active].rows.map(([name],i)=>new Option(name,String(i))));
 el('reviewer112').value='';el('duty112').value='';
 const gates=el('gates');gates.replaceChildren();
 components[active].rows.forEach((action,i)=>{
 const line=document.createElement('div');line.className='evidenceRow';
 const name=document.createElement('span');name.textContent=action[0];
 const sel=document.createElement('select');sel.id='gate'+i;sel.setAttribute('aria-label',action[0]+' evidence status');
 ['More evidence needed','Eligible','Ineligible'].forEach(v=>sel.add(new Option(v,v)));
 const reason=document.createElement('input');reason.id='basis'+i;reason.placeholder='Finding and criterion reference';reason.setAttribute('aria-label',action[0]+' decision basis');line.append(name,sel,reason);gates.append(line);
 if(i){const label=textBlock(gates,'label','');const checked=document.createElement('input');checked.type='checkbox';checked.id='reviewed'+i;label.append(checked,document.createTextNode(' I checked recovery, growth, validity, repeat limits, cost and GHG for '+action[0]));
 const evidence=textBlock(line,'label','Service record and trajectory basis');
 const proof=document.createElement('input');proof.id='proof112_'+i;proof.placeholder='Quote, before/after record and growth source';evidence.append(proof)}
 });
}
function effectiveGate(i){
 const status=el('gate'+i).value,reason=el('basis'+i).value.trim();
 if(active==='DPF'&&i===2&&el('integrity').selectedIndex===2)return 'Ineligible';
 if(status==='Ineligible')return 'Ineligible';
 if(el('compliance').value==='Not acceptable')return 'Ineligible';
 if(recordMode()&&gate9(i))return 'More evidence needed';
 if(!reason||status==='More evidence needed')return 'More evidence needed';
 if(active==='DPF'&&i===2&&el('integrity').selectedIndex===0)return 'More evidence needed';

 if(el('compliance').selectedIndex!==1||!el('complianceBasis').value.trim())return 'More evidence needed';
 return status;
}
function applyEvidence(){
 el('integrityLabel').hidden=active!=='DPF';el('evidence').hidden=!recordMode();
 const pending=[];
 el('reasons9').textContent=recordMode()&&el('compliance').value==='Not acceptable'?'Compliance failed. All procedures are excluded.':recordMode()?[...new Set(components[active].rows.map((_,i)=>effectiveGate(i)==='More evidence needed'?gate9(i):'').filter(Boolean))].join(' · '):'';
 components[active].rows.forEach((row,i)=>{
  const checkbox=el('r'+i+'c1');checkbox.disabled=recordMode();
  if(recordMode()){const gate=effectiveGate(i);checkbox.checked=gate==='Eligible';if(gate==='More evidence needed')pending.push(row[0]);
   const line=el('gate'+i).parentElement;
   let hint=line.querySelector('.gateHint');if(!hint){hint=textBlock(line,'small','');hint.className='gateHint'}
   hint.hidden=el('gate'+i).selectedIndex!==1;hint.textContent=gate==='More evidence needed'?(gate9(i)||'Check status, criterion and acceptance evidence.'):gate;}
 });
 el('gateMessage').textContent=el('compliance').value==='Not acceptable'?'':recordMode()?(pending.length?'Awaiting inspection evidence: '+pending.join(', ')+'. ':'No pending procedures. ')+(active==='DPF'&&el('integrity').selectedIndex===2?'Off-machine cleaning excluded by recorded integrity finding.':''):'';
}
const inspectionFields=[['machine','Machine ID'],['part','Component ID'],['inspected','Inspection date','date'],['meter','Operating hours at inspection','number'],['duty','Duty and load conditions'],['fault','Diagnosis and readings (with units)'],['history','Previous service and interventions'],['source','Source of component excess diesel estimate'],['recoverySource','Sources for recovery, duration and event inventories']];
function fields(container,defs){
 container.replaceChildren();defs.forEach(([id,title,type,items])=>{const label=document.createElement('label');label.textContent=title;const field=document.createElement(type==='select'?'select':'input');field.id=id;if(type==='select')items.forEach(v=>field.add(new Option(v,v)));else{field.type=type||'text';if(type==='number')field.step='any'}label.append(field);container.append(label);});
}
function stamp(){return new Date().toISOString()}
function required(id){let val=el(id).value.trim();if(!val)throw Error('Complete '+el(id).parentNode.firstChild.textContent+'.');return val}
function numeric(id,positive=false){const n=Number(required(id));if(!Number.isFinite(n)||(positive?n<=0:n<0))throw Error('Check '+el(id).parentNode.firstChild.textContent+'.');return n}
function entries(){try{return Object.keys(localStorage).filter(k=>k.startsWith(casePrefix)).map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>a.created.localeCompare(b.created))}catch(e){return []}}
function saveEntry(obj){try{localStorage.setItem(casePrefix+obj.id,JSON.stringify(obj))}catch(e){throw Error('This browser blocks saving case history here. Download the case as JSON instead.')}}
function safeAction(fn){try{fn()}catch(e){el('caseStatus').textContent=e.message||'Unable to save on this device.'}}
function readCase(){const id=el('caseList').value;const all=entries();return {prediction:all.find(x=>x.type==='prediction'&&x.id===id),events:all.filter(x=>x.parent===id)}}
function refreshCases(preferred){
 const all=entries().filter(x=>x.type==='prediction').reverse(),list=el('caseList'),prior=preferred||list.value;
 list.replaceChildren(new Option('Select a saved inspection',''));
 all.forEach(x=>list.add(new Option((x.component||'DPF')+' · '+x.inspection.part+' · '+x.inspection.inspected+' · '+x.inspection.machine+' · '+x.id.slice(0,6),x.id)));
 if(all.some(x=>x.id===prior))list.value=prior;showCase();
}
function textBlock(parent,tag,content){const item=document.createElement(tag);item.textContent=content;parent.append(item);return item}
function showCase(){
 const {prediction:p,events}=readCase(),root=el('caseView');root.replaceChildren();el('eventForm').hidden=!p;el('export').disabled=!p;
 if(!p)return;
 textBlock(root,'h3','Original prediction · '+p.inspection.part);
 textBlock(root,'p','Saved '+p.created+' · '+p.inspection.duty+' · '+p.inspection.fault+'. Highest forecast GHG saving: '+p.leaders.join(' / ')+'.');
 if(p.shared?.[5]?.referenceName)textBlock(root,'p','Decision reference · '+p.shared[5].referenceName+'. Follow-up measures change from pre-service duty separately.');
 if(p.objectiveLeaders)textBlock(root,'p','Selected objective · '+p.objective+' · Preferred · '+(p.objectiveLeaders.join(' / ')||'No comparative choice'));
 p.results.forEach(r=>textBlock(root,'div',r.name+' · '+fmt(r.litres)+' L · '+fmt(r.carbon)+' kg CO₂e · €'+fmt(r.money)+' net savings.'));
 events.forEach(e=>{const line=textBlock(root,'div','');line.className='historyentry';
 if(e.type==='Service')textBlock(line,'p',e.date+' · '+e.action+' at '+fmt(e.meter)+' h. €'+fmt(e.cost)+' and '+fmt(e.ghg)+' kg CO₂e. '+e.note);
 else{textBlock(line,'p',e.date+' · Follow-up after '+fmt(e.hours)+' h for '+e.action+'. '+e.note);
 textBlock(line,'p',e.comparable?('Estimated from duty-matched average fuel rates: '+fmt(e.observed)+' L saved. '+(e.predicted===null?'Original forecast unavailable for this comparison.':'Original forecast for the same hours: '+fmt(e.predicted)+' L. Difference: '+fmt(e.observed-e.predicted)+' L.')):'Duty comparability unconfirmed. Fuel difference recorded without an attributed saving.');if(e.comparable&&Number.isFinite(e.netGHG))textBlock(line,'p','After recorded service burden: '+fmt(e.netGHG)+' kg CO₂e and €'+fmt(e.netEUR)+' net savings. '+(e.comparison||''));}});
 buildEventForm();
}
function buildEventForm(){
 const {prediction:p,events}=readCase();if(!p)return;const service=el('entryType').value==='Service';
 const services=events.filter(e=>e.type==='Service');
 const common=[['eventDate','Date','date']];
 const definitions=service?[...common,['actualAction','Actual procedure','select',p.actions.map(r=>r[0])],['serviceMeter','Hours at service','number'],['actualCost','Total event cost (€)','number'],['actualGHG','Total event burden (kg CO₂e)','number'],['entryNote','Work performed and inventory source']]:
 [...common,['serviceID','Service record','select',[]],['followMeter','Hours at follow-up','number'],['beforeRate','Estimated average fuel rate without service (L/h)','number'],['afterRate','Observed average fuel rate during follow-up (L/h)','number'],['matched','Comparable duty and attributable difference?','select',['Unconfirmed','Confirmed']],['entryNote','Measurement source, duty, component condition and other changes']];
 fields(el('eventFields'),definitions);
 if(!service)services.forEach(s=>el('serviceID').add(new Option(s.date+' · '+s.action+' · '+s.meter+' h',s.id)));
}
function freezeCase(){
 if(!recordMode())throw Error('Select “Industrial inspection” and document eligibility before saving a prediction.');
 if(el('machine').value.trim()!==el('machineRef').value.trim()||el('part').value.trim()!==el('assetId').value.trim())throw Error('Match the machine and part IDs in Inspection and Case history.');
 const inspection=Object.fromEntries(inspectionFields.map(([id])=>[id,required(id)]));inspection.meter=numeric('meter');
 const shared=readShared(),actions=getActions(),scenario=el('scenario').selectedIndex;
 const results=evaluate(actions,shared,scenario);if(!results.length)throw Error('Select a documented, feasible comparison reference in Inspection.');
 const assessment=actions.map((r,i)=>({action:r[0],status:effectiveGate(i),basis:el('basis'+i).value.trim()}));
 const id=crypto.randomUUID(),maximum=Math.max(...results.map(x=>x.carbon));const [objective,carbonPrice]=selectedObjective();
 saveEntry({type:'prediction',id,created:stamp(),model:'Circular maintenance v11.2',objective,carbonPrice,objectiveLeaders:results.length===1?[]:leaders(results,objective,carbonPrice).map(x=>x.name),advanced:advancedDraft(),diagnostics:readDiagnostics(),penaltyInputs:Object.fromEntries(penaltyFields.map(id=>[id,el(id).value])),component:active,inspection,integrity:el('integrity').value,assessment,shared,requestedPeriod:el('p0').valueAsNumber,serviceMarker:el('nextService').valueAsNumber,retirement:el('retirement').valueAsNumber,scenario,actions,results,leaders:results.filter(x=>Math.abs(x.carbon-maximum)<1e-8).map(x=>x.name)});
 refreshCases(id);el('caseStatus').textContent='Prediction saved. Later entries are appended separately.';
}
function appendEvent(){
 const {prediction:p,events}=readCase();if(!p)throw Error('Select an inspection.');
 const date=required('eventDate'),type=el('entryType').value,note=required('entryNote');
 if(date<p.inspection.inspected)throw Error('The entry date precedes the inspection.');
 const e={id:crypto.randomUUID(),created:stamp(),parent:p.id,date,type,note};
 if(type==='Service'){Object.assign(e,{action:required('actualAction'),meter:numeric('serviceMeter'),cost:numeric('actualCost'),ghg:numeric('actualGHG')});if(e.meter<p.inspection.meter)throw Error('Service hours precede the inspection.');}
 else{
 const s=events.find(i=>i.type==='Service'&&i.id===required('serviceID'));if(!s)throw Error('Append a service entry first.');
 const meter=numeric('followMeter'),hours=meter-s.meter;if(hours<=0||date<s.date)throw Error('Follow-up must be after the selected service.');
 const before=numeric('beforeRate'),after=numeric('afterRate'),comparable=el('matched').value==='Confirmed';
 const idx=p.actions.findIndex(r=>r[0]===s.action),r=p.actions[idx];
 const intervening=events.some(i=>i.type==='Service'&&i.id!==s.id&&i.meter>=s.meter&&i.meter<meter);
 const predicted=r&&r[1]==='Yes'&&s.meter===p.inspection.meter&&hours<=p.shared[0]&&!intervening?impactAt(r,idx,p.shared,r[2+p.scenario],hours).litres:null;
 if(comparable&&!intervening){
  e.netGHG=(before-after)*hours*p.shared[3]-s.ghg;e.netEUR=(before-after)*hours*p.shared[2]-s.cost;
  if(predicted!==null&&!p.shared?.[5]?.referenceIndex){
   const competitors=p.actions.map((row,i)=>({row,i})).filter(x=>x.row[1]==='Yes'&&x.i!==idx&&p.results.some(r=>r.index===x.i));
   if(competitors.length){
    const c=competitors.map(x=>({name:x.row[0],...impactAt(x.row,x.i,p.shared,x.row[2+p.scenario],hours)})).sort((a,b)=>b.carbon-a.carbon)[0];
    e.comparison='At '+fmt(hours)+' h the serviced action’s estimated net GHG saving is '+fmt(Math.abs(e.netGHG-c.carbon))+' kg CO₂e '+(e.netGHG>=c.carbon?'above':'below')+' the original forecast for '+c.name+'. The alternative outcome is modelled.';
   }
  }
 }
 Object.assign(e,{action:s.action,service:s.id,meter,hours,before,after,comparable:comparable&&!intervening,observed:comparable&&!intervening?(before-after)*hours:null,predicted});}
 saveEntry(e);showCase();el('caseStatus').textContent='Entry appended to the saved prediction.';
}
function initCases(){
 drawGates();fields(el('inspectionFields'),inspectionFields);el('caseList').onchange=()=>safeAction(showCase);
 el('entryType').onchange=()=>safeAction(buildEventForm);el('freeze').onclick=()=>safeAction(freezeCase);el('append').onclick=()=>safeAction(appendEvent);
 el('export').onclick=()=>safeAction(()=>{const bundle=readCase();if(!bundle.prediction)return;const url=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='REX-case-'+bundle.prediction.id+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)});
 safeAction(refreshCases);
}
