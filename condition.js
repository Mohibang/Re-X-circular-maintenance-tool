// Condition-based fuel penalty (RE-X 11.3)
// Turns a component's degradation level into an estimated excess diesel rate:
//   penalty (% of healthy fuel) = maximum penalty x curve(degradation)
// The result is written into the existing trajectory forecast (forecastMode/forecastCSV),
// so the decision model, payback, uncertainty and life planning run unchanged.
(function(){
const $=id=>document.getElementById(id);
const fields=['condOn','condBasis','condPct','condDp','condDpClean','condDpLimit','condPreset','condMax','condCurve','condK','condOnset','condGrowth','condPoints'];
const AUTO='Condition-based estimate';

// Maximum penalty at full degradation, % of healthy fuel use. Sources and grades follow the
// tool's evidence scale (A individual measurement ... F illustrative).
const presets={
 DPF:[
  {name:'Ash backpressure, modern heavy-duty engine model (Zhang et al. 2018)',max:0.42,grade:'D · comparable literature',ref:'Zhang et al. 2018, Applied Energy 229, doi:10.1016/j.apenergy.2018.08.071; modelled, 0.02–0.42% over filter life'},
  {name:'Used vs cleaned DPF, highway truck test (Bonsi et al. 2023)',max:1.43,grade:'D · comparable literature',ref:'Bonsi et al. 2023, SAE 2023-01-0376; measured 0.65–1.43% at 105 km/h'},
  {name:'Older ash backpressure estimate (DieselNet)',max:3,grade:'D · comparable literature',ref:'DieselNet, DPF ash (dieselnet.com/tech/dpf_ash.php); 2–3%, conflicts with Zhang et al. 2018'},
  {name:'Whole DPF including regeneration fuel (DieselNet)',max:7,grade:'D · comparable literature',ref:'DieselNet, DPF ash; 4.5–7% for the DPF overall'},
  {name:'Severe simulated blockage, 16 t Euro VI truck (Huang et al. 2019)',max:30,grade:'D · comparable literature',ref:'Huang et al. 2019, Energy Conversion and Management, doi:10.1016/j.enconman.2019.01.076; fault scenario, not normal ash loading'}
 ]
};
// Each component is assessed with its own measurable indicator (v12).
const indicators={
 DPF:{name:'Pressure drop',unit:'kPa',clean:'Clean-filter pressure drop',limit:'Service-limit pressure drop',hint:'Read at a reference exhaust flow after regeneration.'},
 CAC:{name:'Charge-air pressure loss',unit:'kPa',clean:'As-new pressure loss',limit:'Service-limit pressure loss',hint:'Pressure test or intake-to-outlet loss at comparable engine load.'},
 EGR:{name:'EGR flow shortfall vs commanded',unit:'%',clean:'As-new shortfall',limit:'Service-limit shortfall',hint:'Commanded minus measured EGR flow, as % of commanded, at comparable load.'},
 SCR:{name:'Reductant dosing deviation',unit:'%',clean:'As-new deviation',limit:'Service-limit deviation',hint:'Commanded minus measured dosing, as % of commanded. Diesel effects are uncertain; check NOₓ separately.'}
};
const own={name:'Own value',max:null,grade:'E · operator estimate',ref:'User-entered maximum penalty'};
const caution={
 DPF:'For normal ash loading, published penalties are small (0.02–1.43%), so fuel alone rarely justifies a DPF service. Regeneration frequency, forced regenerations and derate risk are not included in this estimate. Pressure drop depends on soot and exhaust flow as well as ash: compare readings at a reference flow after regeneration. Backpressure can fall while ash remains (Fox et al. 2020).',
 CAC:'No published degradation-to-fuel curve was found for charge-air coolers in heavy-duty trucks. Treat the maximum and curve as your own estimate (grade E), or use the break-even limits in Decision.',
 EGR:'EGR cooler fouling cuts heat transfer by about 20–30% and then levels off (Hoard et al. 2008), but no measured fuel curve was found. Treat the maximum and curve as your own estimate (grade E).',
 SCR:'SCR faults mainly affect NOₓ and reductant use, not diesel. No degradation-to-fuel curve was found. Treat the maximum and curve as your own estimate (grade E) and check emissions separately.'
};
const saved=new Map();
const comp=()=>typeof active==='string'?active:'DPF';
const num=id=>{const v=$(id).valueAsNumber;return Number.isFinite(v)?v:NaN};
const round=v=>Number(v.toPrecision(10));
const show=(id,on)=>{const n=$(id);if(n)n.hidden=!on};

function listFor(c){return [...(presets[c]||[]),own]}
function fillPresets(c){
 const sel=$('condPreset');sel.replaceChildren();
 listFor(c).forEach((p,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=p.name+(p.max===null?'':' · '+p.max+'%');sel.append(o)});
}
function preset(){return listFor(comp())[Number($('condPreset').value)||0]}
function layout(){
 const on=$('condOn').checked,c=comp(),dp=$('condBasis').value==='dp',curve=$('condCurve').value,ind=indicators[c]||indicators.DPF;
 $('condBody').hidden=!on;
 $('condBasis').options[1].textContent=ind.name+' ('+ind.unit+')';
 const labels=document.querySelectorAll('#condPanel .condDp');
 [['Measured '+ind.name.charAt(0).toLowerCase()+ind.name.slice(1)],[ind.clean],[ind.limit]].forEach(([t],i)=>{const l=labels[i];if(l&&l.firstChild&&l.firstChild.nodeType===3)l.firstChild.textContent=t+' ('+ind.unit+')'});
 const hint=$('condIndHint');if(hint)hint.textContent=dp?ind.hint:'';
 document.querySelectorAll('#condPanel .condDp').forEach(n=>n.hidden=!dp);
 show('condPctLabel',!dp);show('condKLabel',curve==='exponential');show('condOnsetLabel',curve==='threshold');
 show('condPointsLabel',curve==='points');show('condPresetLabel',curve!=='points');show('condMaxLabel',curve!=='points');
 $('condCaution').textContent=caution[c]||'';
}
function parsePoints(){
 const rows=$('condPoints').value.trim().split(/\r?\n/).filter(s=>s.trim());
 const pts=rows.map((line,i)=>{const c=csvCells(line);const d=Number(c[0]),p=Number(c[1]);
  if(c.length!==2||!c[0]||!c[1]||!Number.isFinite(d)||!Number.isFinite(p)||d<0||d>100||p<0)throw Error('Custom point '+(i+1)+' is invalid. Use degradation % (0–100), penalty % (≥ 0).');return [d/100,p]});
 if(pts.length<2||pts.some((p,i)=>i&&p[0]<=pts[i-1][0]))throw Error('Enter at least two custom points with increasing degradation.');
 return pts;
}
// Penalty in % of healthy fuel at degradation d (0–1)
function penaltyAt(d,cfg){
 d=Math.min(1,Math.max(0,d));
 if(cfg.curve==='points'){const p=cfg.points;if(d<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(d<=p[i][0]){const [a,y]=p[i-1],[b,z]=p[i];return y+(z-y)*(d-a)/(b-a)}return p[p.length-1][1]}
 let f=d;
 if(cfg.curve==='quadratic')f=d*d;
 else if(cfg.curve==='exponential')f=(Math.exp(cfg.k*d)-1)/(Math.exp(cfg.k)-1);
 else if(cfg.curve==='threshold')f=d<cfg.onset?0:(cfg.onset>=1?1:(d-cfg.onset)/(1-cfg.onset));
 return cfg.max*f;
}
function readConfig(){
 const c=comp(),curve=$('condCurve').value,cfg={curve,notes:[]};
 if($('condBasis').value==='dp'){
  const ind=indicators[c]||indicators.DPF,u=' '+ind.unit,lower=ind.name.charAt(0).toLowerCase()+ind.name.slice(1);
  const dp=num('condDp'),clean=num('condDpClean'),limit=num('condDpLimit');
  if(!(dp>=0&&clean>=0&&limit>clean))throw Error('Enter the measured, '+ind.clean.toLowerCase()+' and '+ind.limit.toLowerCase()+' (limit above as-new).');
  cfg.d=(dp-clean)/(limit-clean);cfg.basis=lower+' '+round(dp)+u+' (as new '+round(clean)+', limit '+round(limit)+u+')';
 }else{
  const pct=num('condPct');if(!(pct>=0))throw Error('Enter the degradation level (%) from inspection or the digital twin.');
  cfg.d=pct/100;cfg.basis='degradation '+round(pct)+'%';
 }
 if(cfg.d>1){cfg.notes.push('Degradation is past the service limit; the curve is held at its maximum.');}
 if(cfg.d<0){cfg.notes.push('Reading is below the clean reference; penalty set to zero.');}
 cfg.d=Math.min(1,Math.max(0,cfg.d));
 if(curve==='points'){cfg.points=parsePoints();cfg.source={name:'Custom points',grade:'E · operator estimate',ref:'User-entered degradation-to-penalty points'}}
 else{
  cfg.max=num('condMax');if(!(cfg.max>=0))throw Error('Enter the maximum penalty at full degradation (% of healthy fuel), or pick a source.');
  const p=preset();cfg.source=(p.max!==null&&Math.abs(p.max-cfg.max)<1e-12)?p:own;
 }
 cfg.k=num('condK');if(curve==='exponential'&&!(cfg.k>0))throw Error('Curve steepness k must be above zero.');
 cfg.onset=num('condOnset')/100;if(curve==='threshold'&&!(cfg.onset>=0&&cfg.onset<=1))throw Error('Onset must be between 0 and 100%.');
 const g=num('condGrowth');cfg.growth=Number.isFinite(g)?g:0;if(cfg.growth<0)throw Error('Degradation growth cannot be negative.');
 return cfg;
}
const curveNames={linear:'linear',quadratic:'slow start (quadratic)',exponential:'accelerating (exponential)',threshold:'onset then linear',points:'custom points'};
function hint(text){const h=$('condHint');if(h)h.textContent=text}
function compute(){
 layout();
 if(!$('condOn').checked){hint('');return}
 const out=$('condResult');
 try{
  const cfg=readConfig(),healthy=num('healthy');
  if(!(healthy>0))throw Error('Enter the healthy diesel rate (L/h) above. The penalty is a share of it.');
  let period=num('p0');if(!(period>0))period=500;
  const n=cfg.growth>0?100:1,pts=[];
  for(let i=0;i<=n;i++){const t=period*i/n,d=cfg.d+cfg.growth/100*t/100;pts.push([round(t),round(healthy*penaltyAt(d,cfg)/100)])}
  const pct0=penaltyAt(cfg.d,cfg),rate0=pts[0][1];
  $('forecastMode').value='trajectory';
  $('forecastCSV').value='hour,excess_L_h\n'+pts.map(p=>p.join(',')).join('\n');
  $('p1').value=rate0;
  const curveGrade=cfg.curve==='points'?cfg.source.grade:'F · example value';
  const evidence=AUTO+' · '+comp()+' · '+cfg.basis+' · '+(cfg.curve==='points'?'custom points':'max '+round(cfg.max)+'% ('+cfg.source.ref+'; '+cfg.source.grade+')')+' · curve '+curveNames[cfg.curve]+' ('+curveGrade+')'+(cfg.growth?' · growth '+round(cfg.growth)+'%/100 h':'');
  const ev=$('penEvidence');if(!ev.value.trim()||ev.value.startsWith(AUTO))ev.value=evidence;
  if(window.condition113)window.condition113.last={maxGrade:cfg.source.grade,curveGrade,pct:pct0,basis:cfg.basis};
  const end=pts[pts.length-1][1]/healthy*100;
  out.textContent=cfg.basis.charAt(0).toUpperCase()+cfg.basis.slice(1)+' → estimated penalty '+fmt(pct0)+'% of healthy fuel = '+fmt(rate0)+' L/h at '+fmt(healthy)+' L/h. '+
   (cfg.curve==='points'?'Custom points, grade '+cfg.source.grade+'. ':'Maximum '+fmt(cfg.max)+'% from '+cfg.source.name+', grade '+cfg.source.grade+'. Curve shape '+curveNames[cfg.curve]+' is an assumption (grade F) until calibrated with before/after observations. ')+
   (cfg.growth?'Without service, degradation grows '+fmt(cfg.growth)+'% per 100 h and the penalty reaches '+fmt(end)+'% after '+fmt(period)+' h. ':'Penalty held constant over '+fmt(period)+' h. ')+cfg.notes.join(' ');
  hint(' Extra fuel estimated from condition: '+fmt(pct0)+'% of healthy fuel ('+cfg.basis+').');
  const curve=Array.from({length:101},(_,i)=>[i,penaltyAt(i/100,cfg)]);
  $('condChart').innerHTML=curveChart('Estimated penalty by degradation','% of healthy fuel','% degradation',100,[{name:'Penalty curve',points:curve},{name:'Current estimate',points:[[cfg.d*100,0],[cfg.d*100,pct0]]}],[{name:'Current degradation',at:cfg.d*100}]);
 }catch(e){
  out.textContent=e.message;$('condChart').replaceChildren();hint(' Condition-based estimate incomplete: see Engineering → Fuel & wear.');
 }
}
function turnOff(){
 if(window.condition113)window.condition113.last=null;
 $('forecastMode').value='constant';
 const ev=$('penEvidence');if(ev.value.startsWith(AUTO))ev.value='';
 $('condResult').textContent='';$('condChart').replaceChildren();hint('');
}
function defaults(){
 $('condOn').checked=false;$('condBasis').value='pct';$('condCurve').value='linear';$('condK').value='3';$('condOnset').value='50';
 ['condPct','condDp','condDpClean','condDpLimit','condGrowth','condPoints'].forEach(id=>$(id).value='');
 fillPresets(comp());$('condPreset').value='0';const p=preset();$('condMax').value=p.max===null?'':p.max;
}
function save(c){saved.set(c,Object.fromEntries(fields.map(id=>[id,id==='condOn'?$(id).checked:$(id).value])))}
function restore(c){
 defaults();const s=saved.get(c);if(!s)return layout();
 fields.forEach(id=>{if(id==='condOn')$(id).checked=s[id];else if(id!=='condPreset')$(id).value=s[id]});
 $('condPreset').value=s.condPreset;layout();
}
// Capture phase: runs before app.js recalculates, so the model sees the new forecast.
document.addEventListener('input',e=>{
 const id=e.target.id;
 if(id==='condOn'){if($('condOn').checked)compute();else{turnOff();layout()}return}
 if(id==='condPreset'){const p=preset();if(p.max!==null)$('condMax').value=p.max;compute();return}
 if(fields.includes(id)||id==='healthy'||id==='p0'){if($('condOn').checked)compute();else layout();return}
 if((id==='forecastMode'||id==='forecastCSV'||id==='forecastFile'||id==='p1'||id==='currentPct')&&$('condOn').checked){$('condOn').checked=false;turnOff();layout()}
},true);
const change=el('component').onchange;
el('component').onchange=()=>{save(comp());change();restore(comp())};
const reset=el('reset').onclick;
el('reset').onclick=()=>{saved.delete(comp());reset();defaults();layout()};
// Twin imports and pilot transfers write their own forecast: switch the estimate off first.
const release=()=>{if($('condOn').checked){$('condOn').checked=false;turnOff();layout()}};
document.addEventListener('click',e=>{if(e.target.id==='pilotApply')release()},true);
document.addEventListener('change',e=>{if(e.target.id==='importTwin')release()},true);
window.condition113={penaltyAt,compute,presets};
defaults();layout();
})();
