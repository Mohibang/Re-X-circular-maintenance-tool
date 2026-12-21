(()=>{
const main=document.querySelector('main'),box=id=>el(id).closest('.box')
const component=box('component'),hero=box('winner'),settings=box('objective'),conditions=box('controls'),fuel=box('penSource'),editor=box('editor'),twin=box('exportTwin'),analysis=box('candidate'),scope=main.querySelector('details.box:last-child'),pilot=el('pilotSection')
const reset=el('reset'),evidence=el('dpfEligibility'),advanced=el('advancedSection'),results=el('resultsSection')
const pages=[
 ['Operator',['Machine & part','Options','Decision']],
 ['Engineering',['Life plan','Fuel & wear','Cost & risk','Impacts']],
 ['Research',['Validation','Methods']]
]
// 13.2 · fewer tabs: each tab holds the sections of two earlier ones
const LIFE=0,DECISION=2,HISTORY=3,FUEL=1,COST=2,IMPACTS=3
const RESEARCH_GROUPS=[[0,1],[2,3]]
function make(tag,cls='',str=''){const n=document.createElement(tag);n.className=cls;n.innerHTML=str;return n}
const ico=(n,c)=>window.rexIcons?window.rexIcons.icon(n,c):''
function button(label,fn){const b=make('button');b.textContent=label;b.onclick=fn;return b}
const header=make('header','', '<div class="shell"><div class="brand"><i></i>RE-X</div><nav aria-label="Workspace"></nav><div id="tools"></div></div>')
main.before(header);header.querySelector('#tools').append(reset);reset.textContent='Reset component'
const heading=make('div','heading','<h1></h1><div id="context"></div>'),steps=make('nav','steps'),layout=make('div','layout'),stage=make('div','stage'),aside=make('aside'),footer=make('div','footer')
steps.setAttribute('aria-label','Workspace sections')
const live=make('section','box live','<div class="line"><h2>Compare options</h2><select id="measure" aria-label="Chart measure"><option value="carbon">GHG saved</option><option value="money">Money saved</option><option value="litres">Fuel saved</option><option value="map">Trade-off map</option></select></div><div id="legend"></div><div id="bars"></div><div id="inspect"></div>')
const history=el('caseSection'),historyButton=button('Case history',()=>go(0,HISTORY))
historyButton.className='history';header.querySelector('#tools').prepend(historyButton)
const title=['Maintenance check','Engineering analysis','Research & validation']
const cards=make('div','parts')
const partNames=['Diesel particulate filter','Charge air cooler','Exhaust gas recirculation','Selective catalytic reduction']
Object.keys(components).forEach((key,i)=>{const b=button(key,()=>{if(active!==key){el('component').value=key;el('component').onchange()}});b.insertAdjacentHTML('afterbegin',ico(key,'part'));b.append(make('span','',partNames[i]));cards.append(b)})
component.prepend(make('h2','','Engine component'),cards)
el('component').parentElement.hidden=true
function fold(node,label,items){
 const d=make('details','fold','<summary>'+label+'</summary>');node.append(d);d.append(...items);return d
}
fold(component,'Inspection guidance',[el('guidance')])
conditions.querySelector('h2').textContent='Operating conditions'
fold(conditions,'Service and retirement dates',[el('nextService').closest('.grid'),conditions.querySelector('small')])
conditions.querySelector('summary').textContent='Service and retirement hours'
settings.append(button('Life-cycle settings',()=>go(1,IMPACTS)))
const inputs=el('controls')
inputs.children[1].firstChild.textContent='Extra fuel from this part (L/h)'
inputs.children[0].firstChild.textContent='Hours to assess'
inputs.children[4].firstChild.textContent='Recovery estimate'
const source=el('penSource').parentElement
inputs.prepend(source)
const fuelNote=make('div','hint','Compare at the same load. ')
const forecastHint=button('Enter a forecast',()=>go(1,FUEL)),conditionHint=button('Estimate from condition',()=>{go(1,FUEL);const p=el('condPanel');if(p){p.scrollIntoView({block:'start'});el('condOn').focus()}});forecastHint.id='forecastHint';conditionHint.id='conditionHint'
fuelNote.append(forecastHint,' ',conditionHint,make('span','',''))
fuelNote.lastChild.id='condHint'
inputs.after(fuelNote)
const note=make('p','sub','Set the fuel source above. Add service evidence in Engineering → Fuel & wear before confirming reviews.')
el('caseMode').parentElement.after(note)
const editFuel=button('Document fuel evidence',()=>{go(1,FUEL);const fold=el('penEvidence').closest('details');if(fold)fold.open=true;el('penEvidence').focus()})
el('evidence').prepend(editFuel)
const choice=make('section','box','<h2>Intervention estimates</h2><p class="sub">Tick to compare. Open a row to edit.</p><div id="choices"></div>')
editor.querySelector('summary').textContent='All assumptions in a table'
function mirror(){
 const root=el('choices');root.replaceChildren()
 components[active].rows.forEach((row,i)=>{
 const d=make('details','procedure'),s=make('summary'),check=make('input');check.type='checkbox';check.setAttribute('aria-label','Include '+row[0])
 check.onchange=()=>{const a=el('r'+i+'c1');a.checked=check.checked;a.dispatchEvent(new Event('input',{bubbles:true}))}
 check.onclick=e=>e.stopPropagation();const ic=make('span','opticon',ico(window.rexIcons?.forOption(row[0])||''));s.append(check,ic,document.createTextNode(row[0]),make('small'));d.append(s)
 if(i){const grid=make('div','grid')
 ;['Low recovery (%)','Central recovery (%)','High recovery (%)','Validity (h)','Repeat on expiry','Event GHG (kg CO₂e)','Event cost (€)','Evidence'].forEach((name,j)=>{
 const id=j===7?'ev'+i:'r'+i+'c'+(j+2),label=make('label','',name),x=el(id).cloneNode();x.removeAttribute('id');x.dataset.link=id
 x.oninput=e=>{e.stopPropagation();const a=el(id);a.value=x.value;a.checked=x.checked;a.dispatchEvent(new Event('input',{bubbles:true}))}
 label.append(x);grid.append(label)
 });d.append(grid,button('Edit degradation and inventory',()=>{go(1,FUEL);const c=el('actionConfigs').children[i-1];c.open=true;c.scrollIntoView({block:'start'})}));matched9(i,d)
 }else d.append(make('p','sub','Continued operation has no service cost. Savings depend on the selected reference.'))
 root.append(d)
 })
}
function sync(){
 summaries()
 ;[...cards.children].forEach((b,i)=>b.setAttribute('aria-pressed',Object.keys(components)[i]===active))
 const root=el('choices')
 if(root.dataset.part!==active){root.dataset.part=active;mirror()}
 ;[...root.children].forEach((d,i)=>{
 const a=el('r'+i+'c1'),x=d.querySelector('input');x.disabled=a.disabled;x.checked=a.checked
 d.querySelector('small').textContent=recordMode()?effectiveGate(i):i?el('r'+i+'c3').value+'% recovery':'Baseline'
 d.querySelectorAll('[data-link]').forEach(x=>{const a=el(x.dataset.link);if(x!==document.activeElement)x.value=a.value;x.checked=a.checked})
 })
 el('context').textContent=active+(el('on10').checked?' / Life cycle · NPV':'')+'  /  '+(recordMode()?'Inspection record':'Exploring')
}
fold(advanced,'How the forecast works',[advanced.querySelector('p')])
fold(fuel,'Reference ranges and evidence',[fuel.querySelector('p'),el('maxNote')])
fold(el('uncSection'),'How to set ranges',[el('uncSection').querySelector('p')])
fold(twin,'About JSON exchange',[twin.querySelector('p')])
fold(analysis,'How to read the comparison',[el('analysis').querySelector('p')])
const research=[...pilot.querySelectorAll(':scope > details')]
pilot.querySelector('h2').hidden=true;pilot.querySelector(':scope > p').hidden=true
const twinFold=make('details','box twinfold','<summary>Digital twin or passport data</summary>');twin.classList.remove('box');twinFold.append(twin);const twinHead=twin.querySelector('h2');if(twinHead)twinHead.hidden=true
// 13.2 · what each component covers today and what comes next
const roadmap=make('section','box roadmap','<h2>Scope and roadmap</h2>'+
 '<div class="scroll"><table class="cover"><thead><tr><th scope="col">Component</th><th scope="col">Decision now</th><th scope="col">Plan over its life</th><th scope="col">Condition input</th><th scope="col">Learns from inspections</th></tr></thead><tbody>'+
 [['DPF','yes','yes','manual'],['CAC','yes','yes','manual'],['EGR','yes','yes','manual'],['SCR','yes','yes','manual']].map(([c,a,b,d])=>'<tr><th scope="row">'+ico(c,'part')+' '+c+'</th>'+[a,b,d,'next'].map(v=>'<td><span class="cv cv-'+v+'">'+({yes:'Yes',next:'Next',manual:'Typed in'}[v])+'</span></td>').join('')+'</tr>').join('')+
 '</tbody></table></div>'+
 '<div class="roadgrid">'+[
  ['DPF','Ash is entered by hand. Next: read it from backpressure at a reference flow, regeneration frequency, oil use and cleaning weight; update each filter\'s own ash rate after every inspection; add core deposit, exchange stock and lead time; truck (Euro VI) warning and derate rules.'],
  ['CAC','Fouling is gradual but most failures are sudden (header cracks, boost leaks). Has an inspection-and-trajectory plan with a straight-line wear law. Next: a sudden-failure risk next to fouling; condition from intake temperature, boost and ambient signals; washing, flushing, pressure test, re-core and replacement as options.'],
  ['EGR','Cooler fouling rises fast then levels off; a valve can stick; a coolant leak is a safety risk. Has an inspection-and-trajectory plan with a straight-line wear law. Next: a levelling-off wear model, the leak as a high-consequence risk, an engine-without-EGR switch, and its effect on DPF soot and SCR NOx.'],
  ['SCR','Driven by NOx compliance and inducement more than diesel. Has an inspection-and-trajectory plan with a straight-line wear law. Next: conversion efficiency from the NOx sensors, permanent ageing and poisoning kept apart from reversible sulphur and urea deposits, DEF cost, and the DOC–DPF–SCR unit as one exchange.']
 ].map(([c,t])=>'<div class="roadcard"><h3>'+ico(c,'part')+' '+c+'</h3><p>'+t+'</p></div>').join('')+'</div>'+
 '<h3>For every component</h3><ul class="roadlist">'+[
  ['Data link','Read condition from telematics (rFMS for trucks, ISO 15143-3 for off-road machines) and from a digital product passport or twin, with one data format per component.'],
  ['Fleet and workshop','Group services into planned stops, so a cleaning at the 2,000 h service costs little extra downtime; workshop capacity and exchange-unit stock.'],
  ['Calibration','Fit wear, restoration and downtime to a fleet\'s own maintenance and fuel records.'],
  ['One score','Bring the wider LCA impacts and circularity indicators into the life plan alongside cost, CO₂e and NOx.'],
  ['Daily use','Work orders and exports for maintenance systems, user accounts and shared fleet settings; today a case lives in one browser.']
 ].map(([h,t])=>'<li><strong>'+h+'</strong> '+t+'</li>').join('')+'</ul>')
const views=[[[component,conditions,evidence,twinFold],[choice,editor,el('quickCirc')],[results],[history]],[[el('trajSection'),el('v13Section'),el('planSection')],[fuel,advanced],[analysis,el('uncSection')],[el('life10'),el('circular9')]],[[pilot],[pilot,roadmap,scope]]]
const all=[...new Set(views.flat(2))]
const sensitivity=make('details','sensitivity','<summary>GHG sensitivity</summary>');sensitivity.append(el('robust'));hero.append(sensitivity)
const to=(k,id)=>()=>{go(1,k);if(id)el(id)?.scrollIntoView({block:'start'})}
const extra=make('div','extras');extra.append(button('View payback',to(COST)),button('Test uncertainty',to(COST,'uncSection')),button('Plan remaining life',to(LIFE,'planSection')),button('Plan the filter over its life',to(LIFE)));results.append(extra)
stage.append(...all,footer);aside.append(hero,live);layout.append(stage,aside);const notice=make('section','box');notice.id='notice111';notice.setAttribute('role','status');main.replaceChildren(heading,steps,notice,layout);notice111()
const settingsGroup=fold(conditions,'Decision settings',[settings])
settingsGroup.classList.add('settingsGroup')
const costs=make('div','grid')
costs.append(el('p2').parentElement,el('p3').parentElement)
const prices=fold(conditions,'Diesel price and emissions',[costs])
settingsGroup.before(prices)
const rules=fold(evidence,'How to document a case',[note])
el('caseMode').parentElement.after(rules)
const circ=el('circular9')
fold(circ,'Measurement guidance',[circ.querySelector('p')])
const chartInfo=fold(live,'Selected option details',[el('inspect')])
const detailed=button('Show details',()=>{
 const expand=detailed.getAttribute('aria-pressed')!=='true'
 detailed.setAttribute('aria-pressed',String(expand))
 detailed.textContent=expand?'Less detail':'Show details'
 ;[settingsGroup,prices,rules,chartInfo,sensitivity,circ.querySelector('.fold:last-child'),...component.querySelectorAll('.fold')].forEach(d=>{if(d)d.open=expand})
})
detailed.setAttribute('aria-pressed','false')
heading.append(detailed)
function summaries(){
 prices.querySelector('summary').textContent='Diesel  ·  €'+(el('p2').value||'—')+'/L  ·  '+(el('p3').value||'—')+' kg CO₂e/L'
 const obj=el('objective')
 settingsGroup.querySelector('summary').textContent='Goal  ·  '+(obj.value==='breakeven'?'Maximise GHG savings at break-even':obj.selectedOptions[0].textContent)
}
document.addEventListener('input',summaries)
let w=0,k=0
function go(work,step){
 w=work;k=step;detailed.hidden=!!w||k===HISTORY;main.classList.toggle("setup",!w&&!k)
 heading.querySelector('h1').textContent=k===HISTORY&&!w?'Case history':title[w]
 const nav=header.querySelector('nav');nav.replaceChildren(...pages.map(([name],i)=>{const b=button(name,()=>go(i,0));b.setAttribute('aria-pressed',i===w);return b}))
 steps.replaceChildren(...pages[w][1].map((name,i)=>{const b=button(name,()=>go(w,i));if(!w)b.prepend(make('b','',String(i+1)));if(i===k)b.setAttribute('aria-current','step');return b}))
 all.forEach(n=>n.hidden=!views[w][k].includes(n))
 research.forEach((n,i)=>{const g=w===2?RESEARCH_GROUPS[k]:[];n.hidden=!g.includes(i);n.open=g[0]===i})
 if(w===2&&k===1)scope.open=true
 layout.classList.toggle('wide',w===2||!w&&k===HISTORY||w===1&&[LIFE,COST].includes(k))
 aside.hidden=layout.classList.contains('wide')
 // draw charts once the layout has its final width
 if(w===1&&k===LIFE){window.rexTraj?.refresh?.();window.rex13?.refresh?.()}
 if(!w&&k===DECISION){stage.prepend(hero);layout.classList.add('wide');aside.hidden=true;hero.after(live)}else aside.append(hero,live)
 footer.replaceChildren()
 if(k>0)footer.append(button(!w&&k===HISTORY?'Return to assessment':'Back',()=>go(w,!w&&k===HISTORY?0:k-1)))
 if(k<pages[w][1].length-1||w||k===DECISION){
 const next=k<pages[w][1].length-1
 const b=button(next?(w?'Next · '+pages[w][1][k+1]:['Options →','Decision →'][k]):w?'Return to assessment':'Edit assessment',()=>next?go(w,k+1):go(0,0));b.className='primary';footer.append(b)}
 window.scrollTo(0,0)
}
let current=[],selected=-1,lastPart='',preferred=[]
function draw(){draw0();window.afterDraw?.()}
function draw0(){
 const key=el('measure').value,units={carbon:'kg CO₂e',money:el('on10').checked?'NPV €':'€',litres:'L'}
 if(key==='map'&&window.drawMap&&current.length){el('legend').textContent=(el('on10').checked?'NPV € ':'€ ')+'and kg CO₂e saved vs '+(current[0]?.reference||'continued operation');window.drawMap(el('bars'),current,preferred);el('inspect').replaceChildren();chartInfo.hidden=true;return}
 el('legend').textContent=!current.length?'Waiting for a qualifying comparison':units[key]+' vs '+(current[0]?.reference||'continued operation')+(preferred.length?' · ✓ Model choice':'')
 const data=current.slice().sort((a,b)=>b[key]-a[key]),root=el('bars');root.replaceChildren()
 chartInfo.hidden=!data.length;if(!data.length){root.textContent='No eligible results yet. Check inputs and inspection evidence.';el('inspect').replaceChildren();return}
 if(!data.some(r=>r.index===selected))selected=data[0].index
 const min=Math.min(0,...data.map(r=>r[key])),max=Math.max(0,...data.map(r=>r[key])),range=max-min||1,zero=-min/range*100
 data.forEach(r=>{
 const b=button('',()=>{selected=r.index;chartInfo.open=true;draw()});b.className='barrow';b.setAttribute('aria-pressed',selected===r.index)
 const line=make('div','line'),nm=make('span','barname',ico(window.rexIcons?.forOption(r.name)||''));nm.append(document.createTextNode(r.name+(preferred.includes(r.index)?' ✓':'')));line.append(nm,make('strong','',fmt(r[key])))
 const track=make('div','track'),fill=make('i',r[key]<0?'loss':'');fill.style.left=(zero+Math.min(0,r[key])/range*100)+'%';fill.style.width=Math.abs(r[key])/range*100+'%';track.append(fill);const tick=make('em');tick.style.left=zero+'%';track.append(tick);b.append(line,track);root.append(b)
 })
 const r=data.find(r=>r.index===selected)
 chartInfo.querySelector('summary').textContent=r.name+' · details';el('inspect').innerHTML='<h3>'+r.name+'</h3><div class="metrics">'+[['Fuel (L)',r.litres],['GHG (kg CO₂e)',r.carbon],['Net (€)',r.money]].map(([l,v])=>'<div>'+l+'<strong>'+fmt(v)+'</strong></div>').join('')+'</div><small>Negative savings mean additional cost or emissions.</small>'
}
el('measure').oninput=e=>{e.stopPropagation();draw()}
window.drawChoices=(rows,shared,actions)=>{current=rows;sync();const part=active+el('objective').value;if(part!==lastPart){selected=-1;lastPart=part;el('measure').value=el('objective').value==='money'?'money':'carbon'}preferred=[];try{preferred=recordMode()&&rows.length===1?[]:leaders(rows,...selectedObjective()).map(r=>r.index)}catch{}selected=preferred[0]??-1;draw();reviewDecision(rows,shared,actions,preferred);panel9(rows,actions,shared);render10(rows,shared)}
el("identity").append(el("assetId").parentElement)
// 13.2 · long explanations wait behind a small "?" button
function tuck(){
 stage.querySelectorAll('p.sub').forEach((p,i)=>{
  if(p.dataset.tucked||p.closest('.fold,details:not(.box)')||p.textContent.trim().length<110)return
  p.dataset.tucked='1';p.id=p.id||'tuck'+i;p.hidden=true
  const b=make('button','info','?');b.type='button';b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',p.id)
  const prev=p.previousElementSibling,head=prev&&/^H[23]$/.test(prev.tagName)?prev:null
  b.setAttribute('aria-label','About '+(head?head.textContent.trim():'this section'))
  b.onclick=()=>{p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden))}
  if(head)head.append(' ',b);else{b.textContent='About this';b.className='aboutbtn';p.before(b)}
 })
}
// after every script has set its headings (v12 renames some)
if(document.readyState==='complete')tuck();else window.addEventListener('load',tuck)
// 12.1 · let other scripts find and open the step that shows a field
window.rexWorkspace={go,views,pages,where:()=>({w,k})}
go(0,0);update()
})()
