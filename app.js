const el=id=>document.getElementById(id),fmt=n=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(n);
let active='DPF';
const drafts=new Map();
const labels=['Comparison period (h)','Component excess diesel (L/h)','Diesel price (€/L)','Diesel GHG (kg CO₂e/L)'];
el('controls').innerHTML=labels.map((v,i)=>'<label>'+v+'<input id="p'+i+'" type="number" step="any" min="0"></label>').join('')+'<label>Restoration case<select id="scenario"><option>Low</option><option>Central</option><option>High</option></select></label>';
const columns=['Action','Eligible','Low (%)','Central (%)','High (%)','Effect (h)','Repeat','kg CO₂e/event','€/event','Evidence / source'];
el('edithead').innerHTML=columns.map(x=>'<th>'+x+'</th>').join('');
function readShared(){
 guard111();
 const shared=initial.map((_,i)=>el('p'+i).valueAsNumber);
 for(const id of ['nextService','retirement']){
  const input=el(id);if(input.validity.badInput || (input.value!=='' && !(input.valueAsNumber>0)))throw Error('Use positive hours for service and retirement markers, or leave them blank.');
 }
 if(el('retirement').value!=='')shared[0]=Math.min(shared[0],el('retirement').valueAsNumber);
 const s=readPenalty(shared);s[5]={strict:recordMode(),policy:read9(),life:read10(),rules:read11(components[active].rows,true)};
 s[5].policy.referenceHours=s[0];
 if(recordMode()){
  s[5].referenceIndex=el('reference112').selectedIndex;
  s[5].referenceName=components[active].rows[s[5].referenceIndex]?.[0];
  s[5].rules.forEach((v,i)=>{if(/^replace/i.test(components[active].rows[i][0])&&v.keep>0)throw Error('Set retained original material to zero for a full replacement.')});
 }
 s[5].rules.forEach((r,i)=>{
  const q=s[5].life?.paths[i]?.q;
  if(q!=null&&r.q!=null&&q!==r.q)throw Error(components[active].rows[i][0]+' · conflicting age fractions in Impacts and the remaining-life plan.');
 });
 if(recordMode()&&el('penSource').selectedIndex===2)validateSnapshot({schema:'rex-component-v1',machineId:el('machineRef').value,componentId:el('assetId').value,component:active,observedAt:el('observedAt').value,twinVersion:el('twinVersion').value,dutyAttribution:el('attribution').value,units:{hours:'h',excessFuel:'L/h'},periodHours:s[0],currentExcessLh:s[1],forecast:s[4]||[[0,s[1]],[s[0],s[1]]]},el('freshHours').valueAsNumber);
 return s;
}
function displayComponent(){
 const profile=components[active],draft=drafts.get(active);
 const shared=draft?.shared??profile.shared, actions=draft?.actions??profile.rows;
 shared.forEach((v,i)=>el('p'+i).value=Number.isFinite(v)?v:'');
 el('scenario').selectedIndex=draft?.scenario??1;
 const settings={penSource:'Illustrative scenario',faultMode:'',healthy:'',currentPct:'',maxLow:'',maxHigh:'',penEvidence:'',forecastMode:'constant',forecastCSV:'',objective:'breakeven',carbonPrice:'100',planStep:'250',measurementSource:''};
 penaltyFields.forEach(id=>el(id).value=draft?.penalty?.[id]??settings[id]);
 setup11(draft?.advanced?.planning);setup10(draft?.advanced?.life);setup9(draft?.advanced?.circular);drawDiagnostics(draft);drawGates();restoreAdvanced(draft?.advanced);drawConfigs(actions,shared);el('planAssume').checked=false;el('planResult').textContent='';
 for(const id of ['nextService','retirement'])el(id).value=draft?.[id]??'';
 el('guidance').textContent=profile.guide;
 el('editor').innerHTML=actions.map((row,i)=>'<tr><td>'+row[0]+'</td>'+row.slice(1,9).map((v,j)=>{
 if(i===0&&j>0)return '<td>—</td>';
 let attr=' id="r'+i+'c'+(j+1)+'" aria-label="'+row[0]+' '+columns[j+1]+'"';
 return '<td>'+([0,5].includes(j)?'<input type="checkbox"'+attr+(v==='Yes'?' checked':'')+'>':'<input type="number" step="any" min="0"'+attr+' value="'+(Number.isFinite(v)?(j>=1&&j<=3?Number((v*100).toFixed(9)):v):'')+'">')+'</td>';
 }).join('')+(i===0?'<td>—</td>':'<td><input type="text" id="ev'+i+'" aria-label="'+row[0]+' evidence source" placeholder="OEM / workshop / twin"></td>')+'</tr>').join('');
 actions.forEach((row,i)=>{if(i)el('ev'+i).value=row[9]??''});update(true);
 if(draft?.candidate && [...el('candidate').options].some(o=>o.value===draft.candidate))el('candidate').value=draft.candidate;
 if(draft?.comparator && [...el('comparator').options].some(o=>o.value===draft.comparator))el('comparator').value=draft.comparator;
 if(draft)update();
}
function getActions(){return components[active].rows.map((row,i)=>[...row.map((v,j)=>{if(j===0||i===0&&j>1)return v;let a=el('r'+i+'c'+j);if(j===1||j===6)return a.checked?'Yes':'No';return a.valueAsNumber/(j>=2&&j<=4?100:1)}),i?el('ev'+i).value:'',i?readConfig(i):null])}
function update(resetChoices=false){
 notice111();applyEvidence();let shared=[],rows=[],actions=getActions(),scenario=el('scenario').selectedIndex;el('robust').textContent='';el('conditionalResults').replaceChildren();el('inventoryResults').replaceChildren();el('forecastStatus').textContent='';el('penaltyChart').innerHTML='';el('carbonPriceLabel').hidden=el('objective').value!=='weighted';
 window.rexError=null;
 try{shared=readShared();if(!Number.isFinite(shared[1]))throw Error('Enter excess diesel attributable to this '+active+' in L/h to calculate savings.');rows=evaluate(actions,shared,scenario);
 const [objective,carbonPrice]=selectedObjective();
 const score=r=>scoreFor(objective,carbonPrice,r);
 const top=recordMode()&&rows.length===1?[]:leaders(rows,objective,carbonPrice);
 el('objectiveTitle').textContent=(recordMode()?'Inspection scenario · ':'Exploring · ')+(objectives9.includes(objective)?el('objective').selectedOptions[0].textContent:objective==='money'?'Highest net financial saving':objective==='weighted'?'Highest combined value':objective==='breakeven'?'GHG saving subject to economic break-even':'Highest net GHG saving');
 el('winner').textContent=recordMode()&&el('compliance').value==='Not acceptable'?'Compliance failed':top.length?top.every(r=>!r.index)&&objective==='breakeven'?'Continue operation':top.map(r=>r.name).join(' / '):rows.length?(objectives9.includes(objective)?'No confirmed choice':'No dual-benefit option found'):'No confirmed feasible option';
 el('description').textContent=recordMode()&&el('compliance').value==='Not acceptable'?'All options are excluded. Review the acceptance finding before reassessment.':top.length?top.map(r=>r.name+': '+fmt(r.carbon)+' kg CO₂e saved · €'+fmt(Math.abs(r.money))+(r.money<0?' net cost':' net saving')).join(' | ')+' over '+fmt(shared[0])+' operating hours.':rows.length?'Check break-even and the required scores and sources for all competing paths in Circularity.':'Check inspection evidence, service coverage and any risk limit. Conditional scenarios are excluded.';
 if(recordMode()&&el('compliance').value!=='Not acceptable'){
  if(!rows.length){
   el('winner').textContent='Decision withheld';
   el('description').textContent='In Inspection, verify the reference ('+shared[5].referenceName+') or choose an accepted alternative. Check coverage, risk and evidence.';
  }else{
   el('description').textContent+=' Relative to '+shared[5].referenceName+'. For technical review only.';
   if(rows.length===1){el('winner').textContent='Reference only';el('description').textContent=shared[5].referenceName+' is the only qualifying route. No comparative benefit established.'}
  }
 }
 el('robust').textContent=(rows.length?'GHG sensitivity: '+robustness(rows,actions,shared):'');
 if(recordMode())renderConditional(actions,shared,scenario);if(!shared[5].life)renderInventory(rows,actions);
 let scale=Math.max(1,...rows.map(r=>Math.abs(r.carbon)));
 el('results').innerHTML=[...rows].sort((a,b)=>score(b)-score(a)).map(r=>'<tr class="'+(top.includes(r)?'best':'')+'"><td>'+r.name+'</td><td>'+r.events+'</td><td>'+fmt(r.litres)+'</td><td>'+fmt(r.carbon)+'<div class="bar '+(r.carbon<0?'neg':'')+'" style="width:'+100*Math.abs(r.carbon)/scale+'%"></div></td><td>'+fmt(r.money)+'</td><td>'+(pareto(r,rows)?'Efficient alternative':'Dominated')+'</td></tr>').join('');
 }catch(e){rows=[];window.rexError=e.message;el('forecastStatus').textContent=e.message;el('winner').textContent='Review inputs';el('description').textContent=e.message;el('results').innerHTML=''}
 window.drawChoices?.(rows,shared,actions);
 const choices=!recordMode()&&rows.length&&rows.every(r=>r.index!==0)?[...rows,{index:0,name:'Continued operation (hypothetical reference)',litres:0,carbon:0,money:0,burden:0,outlay:0}]:rows;
 for(const [id,def] of [['candidate',2],['comparator',active==='DPF'?4:1]]){
  const pool=id==='comparator'?choices:rows,select=el(id),old=Number(select.value);
  select.replaceChildren(...pool.map(r=>new Option(r.name,String(r.index))));
  const wanted=resetChoices?def:old;
  if(id==='comparator'&&pool.length>1&&wanted===Number(el('candidate').value)&&!el('comparator').matches(':focus'))select.value=pool.find(r=>r.index!==wanted).index;
  else if(pool.some(r=>r.index===wanted))select.value=wanted;
  else if(id==='comparator'&&pool.length>1)select.value=pool.find(r=>r.index!==Number(el('candidate').value)).index;
 }
 let a=rows.find(r=>r.index===Number(el('candidate').value)),b=choices.find(r=>r.index===Number(el('comparator').value));
 el('delta').textContent=!a||!b||a===b?'Choose two different eligible actions.':'At the main restoration case, candidate minus comparator: '+fmt(a.litres-b.litres)+' L saved, '+fmt(a.carbon-b.carbon)+' kg CO₂e saved and €'+fmt(a.money-b.money)+' saved. Additional litres needed for parity: '+fmt((a.burden-b.burden)/shared[3])+' L for GHG and '+fmt((a.outlay-b.outlay)/shared[2])+' L for cost. A negative threshold means the candidate can save fewer litres and still break even.';
 if(shared[5]?.life&&a&&b&&a!==b)el('delta').textContent='Candidate advantage · €'+fmt(a.money-b.money)+' NPV · '+fmt(a.carbon-b.carbon)+' kg CO₂e. Interim direct risk assumes constant hazard. Terminal value applies only at the end.';
 renderAnalysis(choices,shared,actions,scenario);
}
const demoEligibility=new Map();
document.addEventListener('input',event=>{
 if(event.target.closest('#decisionAudit'))return;
 dependency111(event.target.id);
 if(event.target.closest('#planSection')){
  el('planResult').replaceChildren();
  if(event.target.id!=='planAssume')el('planAssume').checked=false;
  if(event.target.id!=='match11'&&event.target.closest('#planner11'))el('match11').checked=false;
  if(event.target.id.startsWith('rule11_')){const i=event.target.id.match(/^rule11_(\d+)/)?.[1];if(i)el('reviewed'+i).checked=false;el('uncertaintyResult').replaceChildren();update()}
  return
 }
 if(event.target.id==='component'||event.target.closest('#caseSection')||event.target.closest('#pilotSection'))return;
 if(['forecastFile','importTwin'].includes(event.target.id))return;
 el('planAssume').checked=false;el('match11').checked=false;el('planResult').replaceChildren();el('uncertaintyResult').replaceChildren();
 if(event.target.closest('#life10')){show10();if(el('reviewed1'))components[active].rows.forEach((_,i)=>{if(i)el('reviewed'+i).checked=false})}
 const change=event.target.id.match(/^(?:cfg|r|ev|proof112_|gate|basis|path|v10_)([0-9]+)/);
 if(recordMode()&&/^(p[0-3]|retirement|penEvidence|duty112|reviewer112|compliance|complianceBasis|reference112|penSource|forecastCSV|forecastMode|currentPct|healthy|attribution|measurementSource|twinVersion|observedAt)$/.test(event.target.id)){
  components[active].rows.forEach((_,i)=>{if(i)el('reviewed'+i).checked=false})
 }
 if(change&&el('reviewed'+change[1]))el('reviewed'+change[1]).checked=false;
 if(['finding','machineRef','assetId'].includes(event.target.id)){
   drawGates();el('compliance').selectedIndex=0;el('complianceBasis').value='';el('integrity').selectedIndex=0;
 }
 if(event.target.id==='currentPct'){
  let healthy=el('healthy').valueAsNumber,pct=el('currentPct').valueAsNumber;
  if(!(healthy>0&&pct>=0)){el('p1').value='';update();el('forecastStatus').textContent='Enter a positive healthy rate and a nonnegative percentage.';return;}
  el('p1').value=healthy*pct/100;
 }
 el('planResult').textContent='';el('uncertaintyResult').textContent='';el('mcConsentLabel').hidden=el('uncMethod').value!=='mc';
 if(event.target.id==='caseMode'){
   if(recordMode())demoEligibility.set(active,getActions().map(r=>r[1]==='Yes'));
   else (demoEligibility.get(active)||components[active].rows.map(r=>r[1]==='Yes')).forEach((v,i)=>el('r'+i+'c1').checked=v);
 }
 update();
});
el('component').onchange=()=>{
 drafts.set(active,{shared:initial.map((_,i)=>el('p'+i).valueAsNumber),diagnostics:readDiagnostics(),penalty:Object.fromEntries(penaltyFields.map(id=>[id,el(id).value])),actions:getActions(),nextService:el('nextService').value,retirement:el('retirement').value,scenario:el('scenario').selectedIndex,advanced:advancedDraft(),candidate:el('candidate').value,comparator:el('comparator').value});
 active=el('component').value;displayComponent();
};
el('reset').onclick=()=>{
 if(el('choices'))el('choices').dataset.part='';pending111.delete(active);reviews111.delete(active);drafts.delete(active);{el('caseMode').value='demo';el('integrity').selectedIndex=0;demoEligibility.delete(active);drawGates();fields(el('inspectionFields'),inspectionFields)}
 pairKey='';displayComponent()
};
el('runPlan').onclick=runPlanning;
el('sampleProfile').onclick=()=>{dependency111('forecastCSV');el('match11').checked=false;el('planAssume').checked=false;el('penSource').value='Illustrative scenario';el('forecastCSV').value='hour,excess_L_h\n0,0.5\n250,0.65\n500,0.8';el('planResult').textContent='';el('uncertaintyResult').textContent='';update()};
el('forecastFile').onchange=async()=>{const file=el('forecastFile').files[0];if(file){el('match11').checked=false;el('planAssume').checked=false;el('forecastCSV').value=await file.text();dependency111('forecastCSV');el('forecastFile').value='';el('uncertaintyResult').textContent='';el('planResult').textContent='';update()}};
initCases();
initExtensions();
initPilot();
initPortfolio11();
displayComponent();

function renderConditional(actions,shared,scenario){
 const root=el('conditionalResults'),pending=actions.map((r,i)=>({r,i})).filter(({i})=>effectiveGate(i)==='More evidence needed');
 if(!pending.length)return;
 textBlock(root,'h3','Conditional options — evidence missing');
 textBlock(root,'p','Hypothetical values against untreated operation only. These options do not enter the decision or plan. An untreated forecast does not authorise operation.');
 const table=document.createElement('table'),h=table.insertRow();for(const x of ['Action','Diesel saved (L)','GHG saved (kg CO₂e)','Money saved (€)','Assessment']){const th=document.createElement('th');th.textContent=x;h.append(th)}
 for(const {r,i} of pending){const tr=table.insertRow();let cells=[r[0],'—','—','—','Needs evidence'];try{const result=fixed10(r,i,shared,scenario);cells=!result.feasible?[r[0],'—','—','—','Check service limits or coverage']:[r[0],fmt(result.litres),fmt(result.carbon),fmt(result.money),result.feasible?'Hypothetical; not approved':'Unverified'] }catch(e){cells[4]=e.message}cells.forEach(x=>tr.insertCell().textContent=x)}
 root.append(table);
}

function renderInventory(rows,actions){
 const root=el('inventoryResults');if(!rows.some(r=>r.categories))return;
 textBlock(root,'h3','Intervention impact inventory (gross, not net)');
 textBlock(root,'p','Optional indicators apply to intervention events only; missing factors are marked unknown. They are not combined with operational GHG savings or used for ranking.');
 const table=document.createElement('table'),h=table.insertRow();for(const x of ['Action','Event GHG (kg)','Event cost (€)','Energy (MJ)','Water (m³)','Primary material (kg)','Waste (kg)','Acidification (mol H⁺ eq)']){const th=document.createElement('th');th.textContent=x;h.append(th)}
 for(const r of rows.filter(x=>x.index)){const tr=table.insertRow();[r.name,fmt(r.burden),fmt(r.outlay),...(r.categories||Array(5).fill(null)).map(v=>v===null?'Unknown':fmt(v))].forEach(v=>tr.insertCell().textContent=v)}
 const scroll=document.createElement('div');scroll.className='scroll';scroll.append(table);root.append(scroll);
}
