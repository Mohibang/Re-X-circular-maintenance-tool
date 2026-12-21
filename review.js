// Context review is scoped to the current component draft. It never grants eligibility.
const pending111=new Map(),reviews111=new Map();
function pendingFor111(){return pending111.get(active)||[]}
function notice111(){
 const root=el('notice111');if(!root)return;
 const reasons=pendingFor111();root.hidden=!reasons.length;root.replaceChildren();if(!reasons.length)return;
 textBlock(root,'strong','Review changed assumptions');
 textBlock(root,'p',reasons.join(' · '));
 const period=Math.min(el('p0').valueAsNumber,el('retirement').valueAsNumber||Infinity);
 const rates=components[active].rows.flatMap(([n],i)=>{const v=el('path'+i+'riskPct')?.value;return v?[n+' '+v+'%']:[]});
 textBlock(root,'p','Recheck duty, service evidence, inventories and remaining life for '+fmt(period)+' h.'+(rates.length?' Direct period risks to verify · '+rates.join(' / ')+'. Edit in Circularity.':''));
 const b=textBlock(root,'button','I reviewed the values for this assessment');
 b.onclick=()=>{
  if(!Number.isFinite(period)||period<=0)return;
  reviews111.set(active,{confirmedAt:new Date().toISOString(),period,changes:reasons,rates});
  pending111.delete(active);notice111();update()
 };
}
function mark111(reason){
 pending111.set(active,[...new Set([...pendingFor111(),reason])]);
 reviews111.delete(active);el('planResult').replaceChildren();el('uncertaintyResult').replaceChildren();
 el('planAssume').checked=false;el('match11').checked=false;
 components[active].rows.forEach((_,i)=>{if(i)el('reviewed'+i).checked=false});
 notice111()
}
function guard111(){
 if(pendingFor111().length)throw Error('Review changed inputs above before calculating or saving a decision.')
}
function dependency111(id){
 if(!id)return;
 const categories=[
 [/^(p0|retirement)$/,'Operating period changed'],
 [/^(machineRef|assetId)$/,'Machine or component identity changed'],
 [/^(p1|penSource|healthy|currentPct|forecastCSV|forecastMode|attribution|measurementSource|faultMode|observedAt|twinVersion|context9)$/,'Duty, fuel source or forecast changed'],
 [/^(conditionPct|conditionHours|finding|findingRef|integrity|diag\d+|cfg\d+(prior|since|max|gap|expiry))$/,'Condition or service history changed'],
 [/^(r\d+c[56]|cfg\d+(mode|slope|curve))$/,'Service schedule or growth changed']
 ];
 const label=categories.find(([re])=>re.test(id))?.[1];if(!label)return;
 const entered=[...document.querySelectorAll('#paths input, #body10 input, #body10 textarea, #planner11 input')].some(x=>x.type!=='checkbox'&&x.value!==''&&!['wm','wf','wl','tolerance','discount10','escalate10'].includes(x.id)&&!x.id.endsWith('factor'));
 const external=el('penSource').selectedIndex===2||components[active].rows.some((_,i)=>i&&(el('ev'+i).value.trim()||el('cfg'+i+'basis').value.trim()||el('cfg'+i+'inventory').value.trim()||el('cfg'+i+'prob').value!==''));
 if(entered||external||pendingFor111().length||recordMode()&&components[active].rows.some((_,i)=>el('gate'+i)?.selectedIndex===1))mark111(label);
 if(recordMode()&&/^(conditionPct|conditionHours|diag\d+|findingRef|integrity|cfg\d+(prior|since)|attribution|faultMode)$/.test(id)){
  components[active].rows.forEach((_,i)=>{if(i)el('reviewed'+i).checked=false;el('gate'+i).selectedIndex=0});
  el('reviewer112').value='';el('compliance').selectedIndex=0;el('complianceBasis').value=''
 }
}
function importReview111(doc,forecasts){
 const names=components[active].rows.slice(1).map(a=>a[0]);
 const changes=forecasts.map(f=>{
  const i=f.index;
  return names[i-1]+' · central recovery '+el('r'+i+'c3').value+'% → '+fmt(f.recovery[1]*100)+'%, validity '+el('r'+i+'c5').value+' → '+fmt(f.validityHours)+' h'
 });
 return ['Twin '+doc.twinVersion+' · '+el('p0').value+' → '+doc.periodHours+' h, '+el('p1').value+' → '+doc.currentExcessLh+' L/h',...changes,'Local service estimates retained for '+(names.filter((_,i)=>!forecasts.some(f=>f.index===i+1)).join(', ')||'no omitted procedures')+'. Local event quotes and limits remain. Life cycle is off. Verify imported trajectories in Engineering and replace unverified references before inspection use.'].join(' / ')
}
