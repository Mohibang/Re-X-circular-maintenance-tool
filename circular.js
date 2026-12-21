// Inputs describe the whole assessed path, including repeats. Blank means unknown.
const findings={
 DPF:['Soot accumulation','Ash accumulation','Mixed soot and ash','Substrate cracked','Thermal damage','Other documented finding'],
 CAC:['Air leakage','Surface fouling','Internal restriction','Other documented finding'],
 EGR:['Valve sticking','Cooler fouling','Actuator fault','Other documented finding'],
 SCR:['Dosing fault','Catalyst deterioration','Contamination','Other documented finding']
};
const common9={conditionPct:'Physical degradation (%) · record only',conditionHours:'Component hours · record only',baseLife:'Remaining life before service (h)',original:'Original dry mass (kg)',virginRef:'New route virgin input (kg)',wasteRef:'New route final waste (kg)',energyRef:'New route manufacturing energy (MJ)',newValue:'Equivalent new value (€)',tolerance:'GHG tolerance (kg CO₂e)',riskCap:'Maximum failure risk (%)',wm:'Weight · mass',wf:'Weight · function',wl:'Weight · life',lifeRef:'New remaining life (h)'};
const fields9={functionPct:'Technical function vs new (%)',life:'Remaining life after service (h)',massEnd:'Original dry mass kept after one service (kg)',virgin:'Virgin inputs (kg)',secondary:'Reused inputs (kg)',recycled:'Recycled inputs (kg)',waste:'Final waste (kg)',recovered:'Output recovered (kg)',critical:'Critical material kept (kg)',reusePct:'Original subcomponents reused (%)',value:'Residual functional value (€)',cycles:'Further restoration cycles',energy:'Manufacturing energy (MJ)',riskPct:'Failure risk over period (%)',age:'Virtual age after service (h)',scale:'Weibull scale (h)',shape:'Weibull shape'};
function nineKeys(){
 return ['finding','findingRef','context9',...Object.keys(common9),...components[active].rows.flatMap((_,i)=>[...Object.keys(fields9),'ref'].map(k=>'path'+i+k))];
}
function nineDraft(){return Object.fromEntries(nineKeys().map(k=>[k,el(k).value]))}
function setup9(data={}){
 const select=el('finding');select.replaceChildren(...['Unknown','Sensor or attribution unresolved',...findings[active]].map(x=>new Option(x,x)));
 const root=el('paths');root.replaceChildren();
 function grid(parent,defs,prefix=''){
  const group=textBlock(parent,'div','');group.className='grid';
  for(const [k,v] of Object.entries(defs)){
   const l=textBlock(group,'label',v),input=document.createElement('input');input.type=k==='ref'?'text':'number';input.min='0';input.step='any';input.id=prefix+k;l.append(input)
  }
 }
 grid(root,common9);
 components[active].rows.forEach(([name],i)=>{
  const d=textBlock(root,'details','');d.className='fold';textBlock(d,'summary',name);grid(d,{ref:'Evidence / duty reference',...fields9},'path'+i)
 });
 for(const k of nineKeys())el(k).value=data[k]??({finding:'Unknown',tolerance:0,wm:1,wf:1,wl:1}[k]??'');
}
// Screening by the named finding only. Other mechanisms need a separate assessment.
function mismatch112(part,f,i){
 if(!i)return '';
 const name=components[part].rows[i][0];
 if(part==='SCR'){
  if(f==='Dosing fault'&&/catalyst/i.test(name))return 'Check dosing hardware separately from the catalyst';
  if(f==='Catalyst deterioration'&&!/catalyst/i.test(name))return 'Dosing work does not establish catalyst restoration';
 }
 if(part==='CAC'&&((f==='Air leakage'&&i===1)||(f==='Surface fouling'&&i===2)||(f==='Internal restriction'&&[1,2].includes(i))))return 'Match the cooler procedure to the diagnosed defect';
 if(part==='EGR'&&((f==='Cooler fouling'&&!/cooler/i.test(name))||(f==='Valve sticking'&&[2,3,7].includes(i))||(f==='Actuator fault'&&[1,2,7].includes(i))))return 'Match EGR valve, actuator or cooler work to the diagnosis';
 if(part==='DPF'&&f==='Mixed soot and ash'&&i===1)return 'Regeneration alone leaves ash unresolved. Assess soot separately';
 return ''
}
function gate9(i){
 const f=el('finding').value;
 if(!f||el('finding').selectedIndex<2||!el('findingRef').value.trim())return 'Confirm diagnosis and source';
 if(active==='DPF'){
  if(['Substrate cracked','Thermal damage'].includes(f)&&[0,1,2].includes(i))return 'Damage requires specialist review';
  if(i===1&&f==='Ash accumulation')return 'Regeneration alone cannot remove ash';
 }
 const conflict=mismatch112(active,f,i);if(conflict)return conflict;
 if(!el('machineRef').value.trim()||!el('assetId').value.trim())return 'Identify machine and part';
 if(el('penSource').selectedIndex<1||!el('penEvidence').value.trim()||/^synthetic\b/i.test(el('penEvidence').value.trim()))return 'Supply component fuel evidence';
 if(i&&el('on10').checked&&el('v10_'+i+'_mode').value==='stages'){
  try{if(parse10(el('v10_'+i+'_csv').value).missing.length)return 'Complete all eight inventory stages in Life cycle'}catch{return 'Check stage inventory in Life cycle'}
 }
 if(!el('duty112').value.trim()||!el('reviewer112').value.trim())return 'Record equivalent duty, untreated trend, fuel basis and technical review';
 if(i){
  const cfg=readConfig(i);
  if(!cfg.source||cfg.source===evidenceGrades[0]||!cfg.basis.trim()||/^(imported unverified|synthetic)\b/i.test(cfg.basis.trim()))return 'Verify the forecast grade and source in Engineering → Fuel & wear';
  if(!el('proof112_'+i).value.trim())return 'Document the quote, recovery and growth evidence for this service';
  if(!el('reviewed'+i).checked)return 'Confirm forecast and event review below';
 }

 return '';
}
function number9(x,label){
 if(x==null||x==='')return null;
 const n=Number(x);if(!Number.isFinite(n)||n<0||(/Pct$|riskCap/.test(label)&&n>100))throw Error('Check '+label+' in Circularity.');
 return n;
}
function read9(){
 if(nineKeys().some(k=>el(k).validity?.badInput))throw Error('Complete the invalid number in Circularity before ranking.');
 const data=nineDraft(),p={};
 for(const k in common9)p[k]=number9(data[k],k);
 if([p.original,p.lifeRef,p.newValue].includes(0))throw Error('Use positive reference mass, life and value.');
 p.paths=components[active].rows.map((a,i)=>{
  const x={ref:data['path'+i+'ref'].trim()};for(const k in fields9)x[k]=number9(data['path'+i+k],k);
  if((x.critical!=null&&p.original!=null&&x.critical>p.original)||(/^replace/i.test(a[0])&&(x.massEnd>0||x.critical>0)))throw Error(a[0]+' · check original material retained. Full replacement retains no original core.');
  if(x.massEnd!=null&&p.original!=null&&x.massEnd>p.original||x.critical!=null&&x.massEnd!=null&&x.critical>x.massEnd||x.cycles!==null&&!Number.isInteger(x.cycles))throw Error(a[0]+' · check retained mass and cycle count.');
  if(x.riskPct===null&&[x.scale,x.shape,x.age].some(z=>z!==null)&&!(x.scale>0&&x.shape>0&&x.age!==null))throw Error(a[0]+' · complete all three Weibull fields or leave them blank.');
  return x;
 });
 p.strict=recordMode();p.context=data.context9.trim();return p;
}
function metric9(p,i,h,events=1,lastStart=0,keep=null,name=''){
 const x=p.paths[i],diff=(a,b)=>a==null||b==null?null:a-b,ratio=(a,b)=>a==null||!(b>0)?null:100*a/b;
 const life=i?x.life:p.baseLife;
 const mass=!i?100:/^replace/i.test(name)?0:keep!=null?100*(keep/100)**events:events===1?ratio(x.massEnd,p.original):null;
 const remaining=life==null?null:Math.max(0,life-h+lastStart);
 const immediate=score111(p,mass,x.functionPct,life),index=score111(p,mass,x.functionPct,remaining);
 const risk=events>1&&x.riskPct==null?null:pathRisk111(x,null,[{start:0,end:h}],h,null).risk;
 const circular=x.secondary==null||x.recycled==null?null:x.secondary+x.recycled;
 return {mass,immediate,remaining,index,risk:Number.isFinite(risk)?risk:null,evidence:!!(p.context&&x.ref),functionPct:x.functionPct,extension:diff(life,p.baseLife),virgin:diff(p.virginRef,x.virgin),inputs:ratio(circular,x.virgin==null?null:circular+x.virgin),waste:diff(p.wasteRef,x.waste),recovery:ratio(x.recovered,x.waste==null?null:x.recovered+x.waste),reuse:x.reusePct,critical:x.critical,value:ratio(x.value,p.newValue),cycles:x.cycles,energy:diff(p.energyRef,x.energy)};
}
function choose9(rows,obj){
 const p=rows[0]?.policy;if(!p)return [];
 let pool=rows.filter(r=>r.money>=-1e-8&&r.carbon>=-1e-8);
 if(obj==='integrated'){
  const best=Math.max(...pool.map(r=>r.carbon));
  pool=pool.filter(r=>r.carbon>=best-(p.tolerance??0)-1e-8)
 }
 const key=obj==='reliable'?'risk':'index';
 if(pool.some(r=>r.metrics[key]==null||p.strict&&!r.metrics.evidence))return [];
 const sign=key==='risk'?-1:1,peak=Math.max(...pool.map(r=>sign*r.metrics[key]));
 return pool.filter(r=>Math.abs(sign*r.metrics[key]-peak)<1e-8)
}
const objectives9=['integrated','circular','reliable'];
function panel9(rows,actions,s){
 const panel=el('review9');panel.replaceChildren();
 const pending=recordMode()?actions.map((a,i)=>effectiveGate(i)==='More evidence needed'&&gate9(i)?a[0]+' · '+gate9(i):'').filter(Boolean):[];
 if(pending.length)textBlock(panel,'p',pending.join(' • '));
 const p=s[5]?.policy;if(!p)return;
 const d=textBlock(panel,'details','');d.className='fold';d.open=objectives9.includes(el('objective').value)||p.riskCap!=null;textBlock(d,'summary','Circularity and reliability · '+fmt(s[0])+' h');
 textBlock(d,'p','Project score only. Weights for original mass, function and remaining life are '+[p.wm,p.wf,p.wl].join(' / ')+'. Review each indicator separately. This score does not establish ISO conformity or overall environmental benefit.');
 if(rows.length>1&&['integrated','circular'].includes(el('objective').value)){
  const obj=el('objective').value,main=choose9(rows,obj).map(x=>x.index).join(',');
  const changed=[],unknown=[];
  if(main)for(const [key,name] of [['wm','mass'],['wf','function'],['wl','life']]){
   const w={...p,[key]:0};if(!p[key]||!(w.wm+w.wf+w.wl))continue;
   const check=rows.map(r=>({...r,metrics:{...r.metrics,index:score111(w,r.metrics.mass,r.metrics.functionPct,r.metrics.remaining)}}));
   const alt=choose9(check,obj).map(r=>r.index).join(',');
   if(!alt)unknown.push(name);else if(alt!==main)changed.push(name)
  }
  if(changed.length)textBlock(d,'p','The preferred set changes when omitting the weight for '+changed.join(' or ')+'. Review priorities before acting.');
  if(unknown.length)textBlock(d,'p','Insufficient scores to test removal of '+unknown.join(', ')+'.');
 }
 const list=actions.flatMap((a,i)=>a[1]==='Yes'?[{name:a[0],...(rows.find(r=>r.index===i)?.metrics||{}),rank:rows.some(r=>r.index===i)?'Included':'Excluded'}]:[]);
 if(!list.length){textBlock(d,'p','No eligible paths to compare.');return}
 const defs={index:'Terminal score / 100',immediate:'Before final interval / 100',remaining:'Life at end (h)',risk:'Failure risk (%)',mass:'Original mass retained (%)',functionPct:'Function (%)',extension:'Added life (h)',virgin:'Virgin input avoided (kg)',inputs:'Circular inputs (%)',waste:'Final waste avoided (kg)',recovery:'Output recovered (%)',reuse:'Parts reused (%)',critical:'Critical material retained (kg)',value:'Functional value (%)',cycles:'Remaining cycles',energy:'Manufacturing energy avoided (MJ)'};
 for(const x of list){
  const line=textBlock(d,'div',x.name+' · '+x.rank+' · '+(x.index==null?'Score incomplete':fmt(x.index)+'/100')+(x.evidence?'':' · Check evidence'));
  if(x.index!=null){const bar=document.createElement('meter');bar.min=0;bar.max=100;bar.value=x.index;bar.setAttribute('aria-label',x.name+' circularity');line.append(bar)}
 }
 pilotTable(d,['Indicator',...list.map(x=>x.name)],Object.entries(defs).map(([k,v])=>[v,...list.map(x=>x[k]==null?'—':fmt(x[k]))]));
 textBlock(d,'p','A dash means unknown or undefined. Avoided flows use the new route as reference. Only eligible paths with service coverage enter the decision. A risk limit also excludes unknown or excessive risk.');
}
function recovery9(before,after){
 if(!(Number.isFinite(before)&&before>0&&after>=0&&after<=before))throw Error('Use positive pre-service excess and a post-service value between zero and the pre-service rate. Review worsening outcomes separately.');
 return 100*(before-after)/before;
}
function matched9(i,parent){
 const d=textBlock(parent,'details','');d.className='fold';textBlock(d,'summary','Calculate recovery from matched observations');
 const grid=textBlock(d,'div','');grid.className='grid';
 const inputs=['Before · excess L/h','After · excess L/h','Matched duty and source'].map((name,j)=>{
  const label=textBlock(grid,'label',name),x=document.createElement('input');x.type=j===2?'text':'number';x.step='any';label.append(x);return x
 });
 const button=textBlock(d,'button','Set central recovery'),status=textBlock(d,'p','');
 button.onclick=()=>{
  try{
   const [b,a,ref]=inputs,v=recovery9(b.valueAsNumber,a.valueAsNumber);
   if(!ref.value.trim())throw Error('Document matched conditions and data source first.');
   const id='r'+i+'c';
   el(id+3).value=v;el(id+2).value=Math.min(v,el(id+2).valueAsNumber);el(id+4).value=Math.max(v,el(id+4).valueAsNumber);
   el('ev'+i).value=ref.value+' · '+b.value+' → '+a.value+' excess L/h';
   el('cfg'+i+'source').selectedIndex=1;el('cfg'+i+'basis').value=el('ev'+i).value;
   el(id+3).dispatchEvent(new Event('input',{bubbles:true}));
   status.textContent=fmt(v)+'% central recovery. Check bounds, growth, duration and event totals.';
  }catch(e){status.textContent=e.message}
 };
}
