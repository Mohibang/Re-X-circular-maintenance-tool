const penaltyFields=['penSource','faultMode','healthy','currentPct','maxLow','maxHigh','penEvidence','forecastMode','forecastCSV','objective','carbonPrice','planStep','measurementSource'];
const componentDiagnostics={
 DPF:[['DPF pressure drop','kPa'],['Reference exhaust flow','kg/h'],['Estimated soot loading','g'],['Estimated ash loading','g'],['Hours since last regeneration','h']],
 CAC:[['Charge-air pressure drop','kPa'],['Estimated leakage','%'],['Inlet air temperature','°C'],['Outlet air temperature','°C']],
 EGR:[['Commanded EGR flow','kg/h'],['Measured EGR flow','kg/h'],['Cooler inlet temperature','°C'],['Cooler outlet temperature','°C']],
 SCR:[['Inlet NOₓ','ppm'],['Outlet NOₓ','ppm'],['Commanded reductant dosing','L/h'],['Measured reductant dosing','L/h'],['Exhaust temperature','°C']]
};
function drawDiagnostics(draft){
 const container=el('diagnosticFields');container.replaceChildren();
 componentDiagnostics[active].forEach(([name,unit],i)=>{
  const label=document.createElement('label');label.textContent=name+' ('+unit+')';
  const input=document.createElement('input');input.type='number';input.step='any';input.id='diag'+i;
  input.value=draft?.diagnostics?.[name+' ('+unit+')']??'';label.append(input);container.append(label);
 });
}
function readDiagnostics(){return Object.fromEntries(componentDiagnostics[active].map(([name,unit],i)=>[name+' ('+unit+')',el('diag'+i).value]));}
const exampleFault={DPF:'Blockage, sensor faults and normal ash loading need separate evidence.',CAC:'Distinguish leakage, surface fouling and loss of cooling.',EGR:'Some faults reduce diesel use. Negative excess is outside this model. Check emissions separately.',SCR:'NOx conversion cannot establish extra fuel use. Distinguish catalyst and dosing faults.'};
function parseForecast(raw,h){
 const rows=raw.trim().split(/\r?\n/).filter(s=>s.trim());
 if(/^hour[,;\t]excess_l_h$/.test(rows[0]?.trim().toLowerCase().replace(/ /g,'')))rows.shift();
 const points=rows.map((line,i)=>{
  const cells=csvCells(line),[t,v]=cells.map(Number);
  if(v<0)throw Error('Negative excess or growth is outside model scope. Check duty and the direction of the fuel difference.');
  if(cells.length!==2||cells.some(s=>!s)||!Number.isFinite(t)||!Number.isFinite(v)||t<0||v<0)throw Error('Invalid forecast row '+(i+1)+' ("'+line.trim().slice(0,40)+'"). Use hours, excess L/h separated by a comma, semicolon or tab.');
  return [t,v];
 });
 if(points.length<2||points[0][0]!==0||points.some((p,i)=>i>0&&p[0]<=points[i-1][0])||points[points.length-1][0]<h)throw Error('Forecast needs increasing hours, starting at 0 and covering the assessment period.');
 if(points.length>20000)throw Error('Use up to 20000 forecast points.');
 return points;
}
function readPenalty(shared){
 if(!(shared[0]>0&&Number.isFinite(shared[0])))throw Error('Use a positive assessment period.');
 const pointMode=el('forecastMode').value==='trajectory';
 el('trajectory').hidden=!pointMode;el('p1').readOnly=pointMode;el('currentPct').readOnly=pointMode;
 if(pointMode){
  const points=parseForecast(el('forecastCSV').value,shared[0]);
  shared[1]=points[0][1];el('p1').value=shared[1];shared.push(points);
 }
 if(shared[1]<0)throw Error('Outside model scope. A negative fuel difference cannot be treated as a fuel penalty. Assess emissions and technical compliance separately.');
 if(!Number.isFinite(shared[1])||shared[1]<0)throw Error('Enter nonnegative excess diesel attributable to this '+active+' in L/h, or provide a trajectory.');
 const healthy=el('healthy').valueAsNumber,low=el('maxLow').valueAsNumber,high=el('maxHigh').valueAsNumber;
 const hasHealthy=healthy>0, pct=hasHealthy?shared[1]/healthy*100:NaN;
 if(Number.isFinite(pct))el('currentPct').value=Number(pct.toFixed(7));else if(!hasHealthy)el('currentPct').value='';
 const notes=[exampleFault[active]+' Use applicable fault and duty evidence. Reference bounds are advisory.'];
 if(Number.isFinite(low)||Number.isFinite(high)){
  if(!(low>=0&&high>=low))notes.push('Enter both maximum reference bounds in ascending order.');
  else if(!hasHealthy)notes.push('Enter healthy diesel rate to compare the penalty forecast with this reference range.');
  else {
   const maxRate=pointMode?Math.max(shared[1],...shared[4].filter(p=>p[0]<=shared[0]).map(p=>p[1]),rateAt(shared,shared[0])):shared[1];
   const peak=maxRate/healthy*100;
   notes.push('Peak forecast penalty '+fmt(peak)+'% of healthy fuel use. '+(peak>high?'Above the entered maximum reference range; review applicability and attribution.':'Within the entered upper reference bound.'));
  }
  if(!el('penEvidence').value.trim())notes.push('Add evidence and duty conditions for the maximum range.');
 }
 el('maxNote').textContent=notes.join(' ');
 el('forecastStatus').textContent='Projected extra diesel without intervention: '+fmt(penaltyVolume(shared,0,shared[0]))+' L over '+fmt(shared[0])+' h. '+(pointMode?'Trajectory integrated from entered points.':'Constant-rate scenario.');
 const points=Array.from({length:101},(_,i)=>{const t=shared[0]*i/100;return [t,rateAt(shared,t)]});
 // Include all actual knots within the plotted horizon when the series is small.
 if(pointMode&&shared[4].length<500)points.push(...shared[4].filter(p=>p[0]<shared[0]));
 points.sort((a,b)=>a[0]-b[0]);const upper=hasHealthy&&high>=low&&low>=0?healthy*high/100:null;
 el('penaltyChart').innerHTML=curveChart('Projected excess diesel','L/h',' h',shared[0],[{name:'Forecast',points},{name:upper===null?'Current penalty reference':'Entered maximum upper reference',points:[[0,upper??shared[1]],[shared[0],upper??shared[1]]]}],[]);
 return shared;
}
const profileCache=new WeakMap();
function segmentAt(points,t){let lo=0,hi=points.length-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(points[mid][0]<=t)lo=mid;else hi=mid;}return lo;}
function rateAt(shared,t){
 const points=shared[4];if(!points)return shared[1];
 const i=segmentAt(points,t),[a,y]=points[i],[b,z]=points[i+1];return y+(z-y)*(t-a)/(b-a);
}
function cumulativePenalty(shared,t){
 if(!shared[4])return shared[1]*t;
 const points=shared[4];
 if(!profileCache.has(points)){
  let prefix=[0];for(let i=1;i<points.length;i++){const [a,y]=points[i-1],[b,z]=points[i];prefix.push(prefix[i-1]+(y+z)*(b-a)/2);}profileCache.set(points,prefix);
 }
 const i=segmentAt(points,t),[a,y]=points[i];return profileCache.get(points)[i]+(y+rateAt(shared,t))*(t-a)/2;
}
function penaltyVolume(shared,start,end){return end<=start?0:cumulativePenalty(shared,end)-cumulativePenalty(shared,start);}
function forecastPayback(fixed,conversion,shared,coverage){
 if(fixed===0)return 0;
 if(conversion<=0||conversion*penaltyVolume(shared,0,coverage)<fixed)return null;
 let lo=0,hi=coverage;for(let i=0;i<35;i++){let mid=(lo+hi)/2;if(conversion*penaltyVolume(shared,0,mid)>=fixed)hi=mid;else lo=mid;}
 return hi;
}
function scoreFor(objective,price,outcome){return objective==='money'?outcome.money:objective==='weighted'?outcome.money+outcome.carbon*price/1000:outcome.carbon}
function selectedObjective(){const objective=el('objective').value,price=el('carbonPrice').valueAsNumber;if(objective==='weighted'&&!(price>=0&&Number.isFinite(price)))throw Error('Enter a nonnegative carbon valuation.');return [objective,price]}
function pareto(row,rows){return !rows.some(r=>r.money>=row.money&&r.carbon>=row.carbon&&(r.money>row.money||r.carbon>row.carbon))}
