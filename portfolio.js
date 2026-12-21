function portfolio11(raw,price,ef,work){
 if(![price,ef,work].every(x=>Number.isFinite(x)&&x>0))throw Error('Supply positive fuel price, fuel intensity and engine work.');
 const ids=Object.keys(components),rows=new Map();
 let all=0;
 for(const line of raw.trim().split(/\r?\n/)){
  const fields=csvCells(line);
  if(fields.length!==5||fields.some(x=>!x))throw Error('Use five fields on each line. Include all combinations and the NONE reference.');
  const [name,f,c,g,status]=fields,keys=name.toUpperCase()==='NONE'?[]:name.toUpperCase().split('+').map(x=>x.trim());
  if(keys.some(k=>!ids.includes(k))||new Set(keys).size!==keys.length)throw Error('Use each component code once per combination.');
  const mask=keys.reduce((m,k)=>m|(1<<ids.indexOf(k)),0);
  if(rows.has(mask)||![f,c,g].every(v=>Number.isFinite(+v)&&+v>=0)||!['yes','no','unknown'].includes(status.toLowerCase())||!mask&&(+c||+g))throw Error('Check duplicate combinations, nonnegative totals and eligibility. NONE has zero incremental burdens.');
  rows.set(mask,{name,fuel:+f,cost:+c,ghg:+g,status:status.toLowerCase()});all|=mask
 }
 const bits=ids.map((_,j)=>1<<j).filter(x=>x&all),n=bits.length;
 if(n<2||rows.size!==2**n||!rows.has(0))throw Error('Enter all combinations for two to four components, including NONE. Expected '+2**n+' rows.');
 const reference=rows.get(0).fuel;
 const outcomes=[...rows.values()].map(x=>{const litres=reference-x.fuel;return {...x,litres,carbon:litres*ef-x.ghg,money:litres*price-x.cost}});
 const allowed=outcomes.filter(x=>x.status==='yes'&&x.money>=-1e-8&&x.carbon>=-1e-8);
 const best=Math.max(...allowed.map(x=>x.carbon));
 const factorial=[1,1,2,6,24],contributions=bits.map(bit=>{
  let value=0;
  for(const [mask,row] of rows){
   if(mask&bit)continue;
   const k=bits.filter(x=>x&mask).length;
   value+=(row.fuel-rows.get(mask|bit).fuel)*factorial[k]*factorial[n-k-1]/factorial[n];
  }
  return {part:ids[Math.log2(bit)],value,isolated:reference-rows.get(bit).fuel}
 });
 const total=reference-rows.get(all).fuel,naive=contributions.reduce((s,x)=>s+x.isolated,0);
 if(![total,naive,...outcomes.flatMap(x=>[x.money,x.carbon])].every(Number.isFinite)||Math.abs(contributions.reduce((s,x)=>s+x.value,0)-total)>1e-7*Math.max(1,Math.abs(total)))throw Error('Check input scale and allocation balance.');
 return {outcomes,contributions,naive,total,interaction:total-naive,leaders:allowed.filter(x=>Math.abs(x.carbon-best)<1e-8).map(x=>x.name)}
}
function initPortfolio11(){
 const root=el('multi11');
 root.innerHTML='<h3>Engine portfolio · 2–4 components</h3><p>Enter whole-engine fuel totals for equal work and duty. List every subset of DPF, CAC, EGR or SCR, including NONE. Use joint totals including shared downtime and transport. A single + joins component codes.</p><div class="grid"><label>Engine work (kWh)<input id="work11" type="number" step="any"></label><label>Fuel (€/L)<input id="price11" type="number" step="any"></label><label>Fuel (kg CO₂e/L)<input id="ef11" type="number" step="any"></label></div><label>Routes, duty and evidence<input id="evidence11"></label><label>Components, fuel L, total €, total kg CO₂e, eligible (yes / no / unknown)<textarea id="data11" rows="9" placeholder="NONE,350,0,0,yes"></textarea></label><div class="actions"><button id="sample11">Load three-component example</button><button id="compare11" class="primary">Compare portfolios</button></div><div id="output11"></div>';
 const out=el('output11');root.addEventListener('input',()=>out.replaceChildren());
 el('sample11').onclick=()=>{
  el('work11').value=1000;el('price11').value=1.5;el('ef11').value=3.24;el('evidence11').value='Synthetic demonstration';
  el('data11').value='NONE,350,0,0,yes\nDPF,320,25,12,yes\nCAC,330,20,10,yes\nEGR,340,15,8,unknown\nDPF+CAC,310,42,19,yes\nDPF+EGR,314,35,18,yes\nCAC+EGR,324,31,16,yes\nDPF+CAC+EGR,305,53,25,yes';
  el('compare11').click()
 };
 el('compare11').onclick=()=>{
  out.replaceChildren();
  try{
   const price=pilotNumber('price11'),ef=pilotNumber('ef11'),work=pilotNumber('work11'),source=el('evidence11').value.trim(),r=portfolio11(el('data11').value,price,ef,work);
   textBlock(out,'h3',source?'Scenario leader · '+(r.leaders.join(' / ')||'No eligible dual benefit'):'Conditional only · add routes and evidence');
   textBlock(out,'p','Full package · '+fmt(r.total)+' L saved. Sum of isolated savings · '+fmt(r.naive)+' L. Interaction · '+fmt(r.interaction)+' L.');
   pilotTable(out,['Component','Isolated L','Shapley share (L)'],r.contributions.map(x=>[x.part,fmt(x.isolated),fmt(x.value)]));
   pilotTable(out,['Portfolio','Eligible','Litres saved','Net kg CO₂e saved','Net € saved'],r.outcomes.map(x=>[x.name,x.status,fmt(x.litres),fmt(x.carbon),fmt(x.money)]));
   textBlock(out,'p','Shapley shares average the marginal fuel saving across every order for the full package. All supplied counterfactuals contribute. Only yes rows can lead on GHG at economic break-even. Standalone screening uses entered period totals, with no automatic transfer to Life planning.');
   textBlock(out,'button','Export portfolio').onclick=()=>downloadJSON({schema:'rex-portfolio-v11',source,work,price,ef,...r},'REX-portfolio-v11.json')
  }catch(e){out.textContent=e.message}
 }
}
