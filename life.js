// Fixed-policy life-cycle comparison. All costs in real euros, operating hours mapped to years.
const impacts10=['Energy (MJ)','Water (m³)','Primary material (kg)','Waste (kg)','Acidification (mol H⁺ eq)','Particulates (kg PM2.5 eq)','Minerals (kg Sb eq)'];
const stages10=['Materials','Manufacturing','Return transport','Inspection','Treatment','Installation','Distribution','End of life'];
const fields10={labour:'Extra labour (€)',loss:'Extra production loss (€)',warranty:'Warranty credit (€)',core:'Core return (€)',terminal:'Residual value difference at horizon (€)',q:'Virtual age fraction after each repeat (0–1)',consequence:'Cost of first failure (€)',failureImpact:'GHG of first failure (kg CO₂e)'};
function draft10(){return Object.fromEntries([...el('life10').querySelectorAll('input,select,textarea')].map(x=>[x.id,x.type==='checkbox'?x.checked:x.value]))}
function setup10(saved={}){
 const root=el('life10');root.innerHTML='<h2>Life-cycle assessment</h2><label><input id="on10" type="checkbox"> Use discounted costs and life-cycle impacts in decisions</label><p class="sub">Compare service policies against continued operation over the same work period. Leave off for the original event comparison.</p><div id="body10"></div>';
 const body=el('body10');
 function input(g,id,title,value='',kind='number'){
  const l=textBlock(g,'label',title),x=document.createElement(kind==='area'?'textarea':'input');x.id=id;
  if(kind!=='area'){x.type=kind;x.step='any'}x.value=value;l.append(x);return x
 }
 const grid=t=>{const g=textBlock(t,'div','');g.className='grid';return g};
 const g=grid(body);
 input(g,'annual10','Operating hours / year');input(g,'discount10','Real discount rate (%/year)',0);input(g,'escalate10','Real diesel price change (%/year)',0);
 input(body,'source10','Study reference, geography, price year and impact method','','text');
 const note=textBlock(body,'details','');note.className='fold';textBlock(note,'summary','Boundary, timing and reliability assumptions');
 textBlock(note,'p','The existing event quote or inventory includes service at each start. Enter only additional labour and lost margin beyond existing downtime. Credits apply per event. Residual value is the difference from continued operation at the end of the period. Positive values are credits. Blank adjustments are omitted.');
 textBlock(note,'p','Fuel is valued on a common monthly grid independent of inspection dates. Service is paid at its start. GHG and other physical impacts are never discounted. The diesel factor must cover the selected fuel boundary. Avoid duplicate regeneration fuel or disposal credits.');
 textBlock(note,'p','For repeated services, enter post-service virtual age, scale and shape under Operator → Options, in Circularity. Set the repeat age fraction here. Zero renews, one retains all age. Missing repeat age gives unknown risk. The first interval starts at the entered post-service age. Direct period risk takes priority. Interim charts assume constant hazard for direct probabilities and apply the residual credit only at the final hour. Optional first-failure consequences use the same monthly discount grid as fuel. The service schedule remains fixed after failure.');
 textBlock(note,'p','To include avoided failures, enter costs and emissions for continued operation too. No entry means omitted. Use either per-event failure burdens in Engineering or first-failure consequences here for each procedure. Use comparable impact methods throughout.');
 const env=textBlock(body,'details','');env.className='fold';textBlock(env,'summary','Additional diesel impacts per litre');const fuel=grid(env);
 impacts10.forEach((v,j)=>input(fuel,'fuel10_'+j,v+' / L'));
 textBlock(env,'p','Leave unknown factors blank. Report a zero only when supported by the inventory.');
 components[active].rows.forEach(([name],i)=>{
  const d=textBlock(body,'details','');d.className='fold';textBlock(d,'summary',name);const prefix='v10_'+i+'_';
  if(i){
   const l=textBlock(d,'label','Service inventory per event'),sel=document.createElement('select');sel.id=prefix+'mode';l.append(sel);
   sel.add(new Option('Keep existing event quote or inventory','base'));sel.add(new Option('Replace event totals with stage inventory','stages'));
   const box=textBlock(d,'div','');box.id=prefix+'entry';
   textBlock(box,'p','One line per stage, no header. Enter stage, EUR, kg CO₂e, then optional MJ, m³ water, kg primary material, kg waste, mol H⁺ eq, kg PM2.5 eq, kg Sb eq. Leave missing factors blank. Industrial ranking requires all eight rows. Use a zero row for a documented zero burden.');
   textBlock(box,'p','Stage names · '+stages10.join(' / '));
   const area=input(box,prefix+'csv','Characterised impacts per service','','area');area.placeholder='Inspection,20,2\nTreatment,100,10';area.rows=5;
   const btn=textBlock(box,'button','Insert missing stage names');btn.onclick=()=>{const lines=area.value.trim().split(/\n/).filter(Boolean);for(const stage of stages10)if(!lines.some(l=>l.split(',')[0].trim()===stage))lines.push(stage+',,');area.value=lines.join('\n');area.dispatchEvent(new Event('input',{bubbles:true}))};
  }
  const group=grid(d);for(const [k,v] of Object.entries(fields10))if(i||['consequence','failureImpact'].includes(k))input(group,prefix+k,v);
 });
 for(const x of root.querySelectorAll('input,select,textarea'))if(Object.hasOwn(saved,x.id)){if(x.type==='checkbox')x.checked=saved[x.id]===true;else x.value=saved[x.id]}
 show10();
}
function show10(){
 el('body10').hidden=!el('on10').checked;
 components[active].rows.forEach((_,i)=>{if(i)el('v10_'+i+'_entry').hidden=el('v10_'+i+'_mode').value!=='stages'});
}
function parse10(raw){
 const seen=new Set(),rows=raw.trim().split(/\r?\n/).filter(l=>l.trim()).map(line=>{
  const [name,...a]=csvCells(line);
  if(!stages10.includes(name)||seen.has(name)||!a[0]||!a[1]||a.length>9||a.some(v=>v!==''&&(!Number.isFinite(Number(v))||Number(v)<0)))throw Error('Use each listed stage once with nonnegative cost and GHG. Check '+name+'.');
  seen.add(name);return {name,values:Array.from({length:9},(_,j)=>a[j]?Number(a[j]):null)}
 });
 if(!rows.length)throw Error('Supply stage totals or select the existing event quote.');
 const totals=Array.from({length:9},(_,j)=>rows.every(r=>r.values[j]!=null)?rows.reduce((n,r)=>n+r.values[j],0):null);
 return {rows,totals,missing:stages10.filter(k=>!seen.has(k))};
}
function read10(){
 show10();if(!el('on10').checked)return null;
 const num=(id,signed=false)=>{
  const x=el(id);if(!x||!x.value&&!x.validity.badInput)return null;
  if(!Number.isFinite(x.valueAsNumber)||!signed&&x.valueAsNumber<0)throw Error('Check '+x.parentElement.firstChild.textContent+' in Life cycle.');
  return x.valueAsNumber
 };
 const annual=num('annual10'),rate=num('discount10',true),growth=num('escalate10',true),source=el('source10').value.trim();
 if(!(annual>0&&annual<=8784&&rate!=null&&growth!=null&&rate>-100&&growth>-100))throw Error('Life cycle needs annual hours (up to 8784) and real rates above −100%.');
 if(recordMode()&&!source)throw Error('Document the Life cycle study reference before ranking.');
 const paths=components[active].rows.map(([name],i)=>{
  const pre='v10_'+i+'_',v={};for(const k in fields10)v[k]=num(pre+k,k==='terminal');
  if(v.q>1)throw Error(name+' · repeat virtual age fraction must be 0–1.');
  if((v.consequence==null)!==(v.failureImpact==null))throw Error(name+' · enter both first-failure consequences or leave both blank.');
  if(i&&el(pre+'mode').value==='stages'){try{v.inventory=parse10(el(pre+'csv').value)}catch(e){throw Error(name+' · '+e.message)}}
  return v
 });
 return {annual,rate:rate/100,growth:growth/100,source,paths,fuel:impacts10.map((_,j)=>num('fuel10_'+j))};
}
function lifeResult10(r,row,s,h=s[0]){
 const {life:L,policy:p}=s[5],i=r.index,a=L.paths[i],base=L.paths[0],pv=t=>(1+L.rate)**(-t/L.annual);
 const periods=i?r.segments:[{start:0,end:h}],ref=pathRisk111(p.paths[0],null,[{start:0,end:h}],s[0],L),current=pathRisk111(p.paths[i],a.q??s[5].rules?.[i]?.q,periods,s[0],L);
 for(const [x,b] of [[current,a],[ref,base]])if(b.consequence!=null&&x.risk==null)throw Error('Provide period risk or complete Weibull data for '+(b===base?'continued operation':row[0])+'.');
 if(!i){r.life={risk:ref.risk,reference:true};return r}
 const c=config(row),u=s[5],cf=u.costFactor??1,gf=u.ghgFactor??1;
 if(base.consequence!=null&&a.consequence==null&&c.prob==null)throw Error(row[0]+' · document the action failure burden before crediting avoided baseline failures.');
 if(a.consequence!=null&&c.prob!=null)throw Error(row[0]+' · remove duplicate per-event or first-failure risk costs.');
 let service=0,fuelPV=0,annuity=0;
 if(h/L.annual>200)throw Error('Check annual hours. Life-cycle period exceeds 200 years.');
 for(const {start,end,state} of periods){
  annuity+=pv(start);if(end===start)continue;
  for(const [l,b,,factor] of calendar111(start,end,s[0],L)){
   fuelPV+=(penaltyVolume(s,l,b)-stateVolume(state,s,l,b))*s[2]*factor;
  }
 }
 const adjustment=(a.labour+a.loss-a.warranty-a.core)*cf*annuity;
 service=r.outlay/r.events*annuity;
 const failure=(current.weight*a.consequence-ref.weight*base.consequence)*cf,terminal=h===s[0]?a.terminal*pv(h):0;
 const riskGHG=(current.risk*a.failureImpact-ref.risk*base.failureImpact)/100*gf;
 r.outlay=service+adjustment+failure-terminal;r.money=fuelPV-r.outlay;r.burden+=riskGHG;r.carbon=r.litres*s[3]-r.burden;
 const net=L.fuel.map((v,j)=>v==null||r.categories?.[j]==null?null:v*r.litres-r.categories[j]);
 if(![r.money,r.carbon,fuelPV,annuity,...net.filter(v=>v!=null)].every(Number.isFinite))throw Error('Life-cycle result exceeds numeric limits.');
 r.life={risk:current.risk,fuelPV,service,adjustment,failure,terminal,riskGHG,annuity,net,missing:a.inventory?.missing};delete r.segments;return r;
}
function fixed10(row,index,s,scenario,h=s[0],override,after=false){
 if(!s[5]?.life)return simulateFixed(row,index,s,scenario,h,override,after);
 const a=s[5].life.paths[index],inv=a.inventory;
 let action=row;
 if(inv){
  action=row.slice();action[7]=inv.totals[1];action[8]=inv.totals[0];action[10]={...config(row),inventoryMode:'total'};
 }
 const r=simulateFixed(action,index,s,scenario,h,override,false,true);
 if(!r.feasible&&(override==null||!r.events))return r;
 if(inv)r.categories=inv.totals.slice(2).map(v=>v==null?null:v*r.events);
 if(after&&index&&row[6]==='Yes'&&h<s[0]){
  const last=r.segments.at(-1),c=last.state.c;
  if(Math.abs(last.start+c.duration-h)<1e-8&&allowedAt(c,r.events,last.start,h)){
   r.segments.push({start:h,end:h});r.outlay+=c.burden.cost;r.burden+=c.burden.ghg;r.events++;
  }
 }
 return lifeResult10(r,row,s,h)
}
function render10(rows,s){
 const root=el('results10');root.replaceChildren();const l=s[5]?.life;
 if(!l||!rows.length)return;
 if(rows.some(r=>r.index&&(!r.life.missing||r.life.missing.length)))el('reviewStatus').textContent+=' · Check inventory coverage';
 textBlock(root,'h2','Life-cycle comparison');
 if(rows[0].referenceIndex)textBlock(root,'p','Decision savings relative to '+rows[0].reference+'. The cost ledger below shows each route against untreated operation for accounting only.');
 textBlock(root,'p',fmt(l.annual)+' h/year · '+fmt(l.rate*100)+'% real discount · '+fmt(l.growth*100)+'% annual fuel price change · '+(l.source||'Example boundary'));
 const opts=rows.filter(r=>r.index);
 const cell=v=>v==null?'—':fmt(v);
 pilotTable(root,['Path','Fuel PV (€)','Service PV (€)','Extras less credits (€)','Net failure cost PV (€)','Residual PV (€)','Net saving NPV (€)','Failure risk (%)'],rows.map(r=>[r.name,...['fuelPV','service','adjustment','failure','terminal'].map(k=>cell(r.life[k])),cell(r.raw?.money??r.money),cell(r.life.risk)]));
 textBlock(root,'p','Net saving = fuel + residual − service − extras − net failure cost. Negative entries in the cost columns are credits. Risk covers at least one failure. Blank consequences are omitted.');
 if(!opts.length)return;
 const d=textBlock(root,'details','');d.className='fold';d.open=true;textBlock(d,'summary','Net impact savings and inventory coverage');
 pilotTable(d,['Indicator',...opts.map(r=>r.name)],[['GHG saved (kg CO₂e)',...opts.map(r=>cell(r.carbon))],['Of which failure GHG avoided',...opts.map(r=>cell(-(r.life.relativeFailure??r.life.riskGHG)))],...impacts10.map((title,j)=>[title,...opts.map(r=>cell((r.life.relativeNet??r.life.net)[j]))])]);
 textBlock(d,'p','Positive values are avoided impacts relative to the decision reference. A dash indicates missing factors. Non-GHG results cover diesel and service inventories only. Unlisted stages may be missing. Review coverage before comparing.');
 for(const r of opts){
  const inv=l.paths[r.index].inventory;
  textBlock(d,'p',r.name+' · '+(!inv?'Existing quote or inventory. Stage coverage unverified.':inv.missing.length?'Unlisted stages · '+inv.missing.join(', '):'All eight stages listed.'));
  if(inv)pilotTable(d,['Per service','€','kg CO₂e'],inv.rows.map(x=>[x.name,fmt(x.values[0]),fmt(x.values[1])]));
 }
}
function limits10(a,r,s){
 const v=x=>impactAt(a,r.index,s,x,s[0]),pass=y=>y.money>=-1e-8&&y.carbon>=-1e-8;
 let pct='Unattainable';
 if(r.events>500)pct='Over 500 events';
 else if(pass(v(1))){let lo=0,hi=1;for(let j=0;j<32;j++){const m=(lo+hi)/2;if(pass(v(m)))hi=m;else lo=m}pct=fmt(100*hi)+'%'}
 return [['Minimum recovery for both limits',pct],['Additional cost margin per event (€)',fmt(r.money/r.life.annuity)],['Additional GHG margin per event (kg CO₂e)',fmt(r.carbon/r.events)]];
}
