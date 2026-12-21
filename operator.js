// RE-X 12: operator flow, explanations, trade-off map, evidence badges, units, saving.
// Loaded last. Uses the existing model (evaluate, pareto, config) without changing it.
(function(){
const $=id=>document.getElementById(id);
const make=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const STORE='rex-v12-session',SCHEMA='rex-case-v12';
let mode='measured',unit='hours',lastRows=[],lastShared=[],lastActions=[],lastActive='',beTimer=0,beCache={key:'',data:null},heroState='none';
const touched=new Set();

// ---------- theme: follows the viewer's data-theme, else the system setting
function theme(){const t=document.documentElement.dataset.theme,dark=t?t==='dark':!!window.matchMedia?.('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',dark)}
theme();try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme)}catch(e){}
new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

function set(id,v){const n=$(id);if(!n)return;if(n.type==='checkbox')n.checked=!!v;else n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}))}
const num=id=>{const n=$(id);return n&&n.value!==''?Number(n.value):NaN};
const speed=()=>{const v=num('kmSpeed');return v>0?v:80};

// ---------- Setup: "How do you know the extra fuel?" and units
const conditions=$('controls').closest('.box'),controls=$('controls');
function segment(id,title,options,pick){
 const wrap=make('div','seg');wrap.id=id;
 const head=make('p','segTitle',title);const row=make('div','segRow');row.setAttribute('role','radiogroup');row.setAttribute('aria-label',title);
 options.forEach(([value,label,sub])=>{const b=make('button','');b.type='button';b.dataset.value=value;b.setAttribute('role','radio');
  b.append(make('strong','',label),make('span','',sub));b.onclick=()=>pick(value);row.append(b)});
 wrap.append(head,row);return wrap
}
const modeSeg=segment('modeSeg','How do you know the extra fuel this part causes?',[
 ['measured','Measured','Test, fuel log or twin'],
 ['condition','From condition','Estimate from the part'],
 ['unknown','Unknown','Show what each option needs']],m=>{applyMode(m);update()});
const unitSeg=segment('unitSeg','Units',[['hours','Hours · L/h','Off-road machines'],['km','Kilometres · L/100 km','Trucks']],u=>{applyUnit(u);update()});
conditions.querySelector('h2').after(modeSeg,unitSeg);

// truck inputs: written into the model's hours and L/h fields
const kmGrid=make('div','grid kmGrid');kmGrid.id='kmGrid';
[['kmDist','Distance to assess (km)'],['kmSpeed','Average speed (km/h)'],['kmFuel','Extra fuel from this part (L/100 km)']].forEach(([id,label])=>{
 const l=make('label','',label),i=make('input');i.type='number';i.min='0';i.step='any';i.id=id;l.append(i);kmGrid.append(l)});
controls.after(kmGrid);

// condition estimate moves into Setup; the healthy fuel rate goes with it
const condPanel=$('condPanel');kmGrid.after(condPanel);
const condBody=$('condBody'),healthyLabel=$('healthy').closest('label');
const kmHealthyLabel=make('label','',''),kmHealthy=make('input');kmHealthyLabel.textContent='Healthy fuel use (L/100 km)';kmHealthy.type='number';kmHealthy.min='0';kmHealthy.step='any';kmHealthy.id='kmHealthy';kmHealthyLabel.append(kmHealthy);
const hGrid=make('div','grid');hGrid.append(healthyLabel,kmHealthyLabel);condBody.prepend(hGrid);
healthyLabel.firstChild.textContent='Healthy diesel rate (L/h)';
condPanel.querySelector('h3').textContent='Condition of the part';
$('condOn').closest('label').hidden=true;
const estimateBtn=$('conditionHint');if(estimateBtn)estimateBtn.hidden=true;
const forecastBtn=$('forecastHint');

function pressed(seg,value){seg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.value===value)))}
function show(){
 const km=unit==='km';
 $('p0').closest('label').hidden=km;$('kmDist').closest('label').hidden=!km;$('kmSpeed').closest('label').hidden=!km;
 $('p1').closest('label').hidden=km||mode!=='measured';$('kmFuel').closest('label').hidden=!km||mode!=='measured';
 kmGrid.hidden=!km;condPanel.hidden=mode!=='condition';healthyLabel.hidden=km;kmHealthyLabel.hidden=!km;
 if(forecastBtn)forecastBtn.hidden=mode!=='measured';
 pressed(modeSeg,mode);pressed(unitSeg,unit);
 document.documentElement.classList.toggle('unknownMode',mode==='unknown');
}
// sections calculated from the extra fuel: in Unknown mode they assume zero (see operator.css .zeroFuel)
['results','postChart','timeCharts','uncertaintyResult','planResult','results10','jointResult','delta'].forEach(id=>{const b=$(id)?.closest('section.box');if(b)b.classList.add('zeroFuel')});
function applyMode(m){
 if(m===mode&&!(m==='condition'&&!$('condOn').checked))return show();
 const prev=mode;mode=m;
 if(prev==='unknown'&&m!=='unknown'&&$('p1').dataset.before!==undefined){$('p1').value=$('p1').dataset.before;delete $('p1').dataset.before}
 if(m==='condition'){toKmHealthy();if(!$('condOn').checked)set('condOn',true)}
 else if($('condOn').checked)set('condOn',false);
 if(m==='unknown'){if($('p1').dataset.before===undefined)$('p1').dataset.before=$('p1').value;$('forecastMode').value='constant';$('p1').value='0'}
 show();
}
function toKmHealthy(){if(unit==='km'&&num('healthy')>0&&!(num('kmHealthy')>0))$('kmHealthy').value=round(num('healthy')/speed()*100)}
const round=v=>Number(Number(v).toPrecision(8));
function applyUnit(u){
 unit=u;
 if(u==='km'){
  if(!(num('kmSpeed')>0))$('kmSpeed').value=80;
  const s=speed();if(num('p0')>0)$('kmDist').value=round(num('p0')*s);
  if(num('p1')>=0&&mode==='measured')$('kmFuel').value=round(num('p1')/s*100);
  if(num('healthy')>0)$('kmHealthy').value=round(num('healthy')/s*100);
 }
 show();
}
function kmToModel(){
 if(unit!=='km')return;const s=speed();
 if(num('kmDist')>0)$('p0').value=round(num('kmDist')/s);
 if(mode==='measured'&&num('kmFuel')>=0)$('p1').value=round(num('kmFuel')*s/100);
 if(num('kmHealthy')>0)$('healthy').value=round(num('kmHealthy')*s/100);
}
// capture phase: convert before condition.js and app.js recalculate
document.addEventListener('input',e=>{
 const id=e.target.id;if(id)touched.add(id);
 if(['kmDist','kmSpeed','kmFuel','kmHealthy'].includes(id)){kmToModel();if($('condOn').checked)window.condition113?.compute()}
},true);

// ---------- break-even: smallest extra fuel at which an option covers its cost (or CO₂)
function rowAt(rate,index){
 const s=lastShared.slice();
 if(lastShared[4]&&lastShared[1]>0){const k=rate/lastShared[1];s[4]=lastShared[4].map(([t,v])=>[t,v*k])}else s[4]=undefined;
 s[1]=rate;return evaluate(lastActions,s,$('scenario').selectedIndex).find(r=>r.index===index)
}
function threshold(index,key){
 const at=r=>{const row=rowAt(r,index);return row?row[key]:NaN};
 if(at(0)>=0)return 0;
 let hi=Math.max(0.5,(lastShared[1]||0)*2),v=at(hi);
 while(!(v>=0)&&hi<400){hi*=3;v=at(hi)}
 if(!(v>=0))return null;
 let lo=0;for(let i=0;i<28;i++){const mid=(lo+hi)/2;if(at(mid)>=0)hi=mid;else lo=mid}
 return hi
}
function rateText(r){
 if(r===null)return 'not reachable';
 const healthy=num('healthy'),pct=healthy>0?' ('+fmt(r/healthy*100)+'% of healthy use)':'';
 return (unit==='km'?fmt(r/speed()*100)+' L/100 km':fmt(r)+' L/h')+pct
}
function period(h){return unit==='km'?fmt(h*speed())+' km ('+fmt(h)+' h at '+fmt(speed())+' km/h)':fmt(h)+' operating hours'}

// ---------- evidence grades
const penaltyNames=['F','E','B','D'];
function penaltyGrade(){
 if(mode==='unknown')return null;
 if(mode==='condition'){const l=window.condition113?.last;return l?{max:l.maxGrade[0],curve:l.curveGrade[0]}:null}
 return {max:penaltyNames[$('penSource').selectedIndex]||'F'}
}
const worse=(...g)=>g.filter(Boolean).sort().pop();
function grade(index){
 const p=penaltyGrade(),a=index?(config(lastActions[index]||[]).source||'F')[0]:null;
 return worse(p?.max,p?.curve,a)||'F'
}
const gradeText={A:'individual measurement',B:'validated twin or test',C:'OEM documentation',D:'comparable literature',E:'operator estimate',F:'example value'};
function chip(g,title){const c=make('span','grade g'+g,g);c.title='Evidence grade '+g+': '+gradeText[g]+(title?'. '+title:'');c.setAttribute('aria-label',c.title);return c}

// ---------- hero: say why, and what would change the answer
const evidenceLine=make('p','evidenceLine');$('description').after(evidenceLine);
// the model chose continued operation (same rule as app.js, read from state rather than from the headline text)
function continueChosen(rows){
 try{
  const [objective,price]=selectedObjective();if(objective!=='breakeven')return false;
  if(recordMode()&&(el('compliance').value==='Not acceptable'||rows.length<=1))return false;
  const top=leaders(rows,objective,price);return top.length>0&&top.every(r=>!r.index)
 }catch(e){return false}
}
function hero(){
 const w=$('winner'),d=$('description'),rows=lastRows,h=lastShared[0];
 evidenceLine.replaceChildren();
 delete d.dataset.best;
 heroState=window.rexError?'error':!rows.length||!Number.isFinite(h)?'none':mode==='unknown'?'unknown':'choose';
 if(heroState==='error'||heroState==='none')return;
 if(mode==='unknown'){w.textContent='Extra fuel unknown';d.textContent='Working out how much extra fuel each option needs to pay back…';return}
 if(unit==='km')d.textContent=d.textContent.replace(/over ([\d,.]+) operating hours/,()=>'over '+period(h));
 const p=penaltyGrade();
 if(p){evidenceLine.append('Evidence · fuel penalty ',chip(p.max,'Maximum or measured penalty'));if(p.curve)evidenceLine.append(' curve ',chip(p.curve,'Shape of the degradation curve'));
  const ag=[...new Set(rows.filter(r=>r.index).map(r=>(config(lastActions[r.index]).source||'F')[0]))].sort();if(ag.length)evidenceLine.append(' · interventions ',...ag.map(g=>chip(g)))}
 if(continueChosen(rows)){heroState='keep';
  const best=rows.filter(r=>r.index).sort((a,b)=>b.carbon-a.carbon)[0];
  if(best&&best.carbon>0){w.textContent='Keep running for now';d.textContent='No option pays back over '+period(h)+'. '+best.name+' saves the most CO₂ ('+fmt(best.carbon)+' kg) but costs €'+fmt(-best.money)+' net.';d.dataset.best=best.index}
  else if(best){const close=rows.filter(r=>r.index).sort((a,b)=>b.money-a.money)[0];w.textContent='Keep running for now';d.textContent='No option saves money or CO₂ over '+period(h)+'. The closest is '+close.name+' (€'+fmt(-close.money)+' net cost).';d.dataset.best=close.index}
 }
}

// ---------- trade-off map: money saved (x) against CO₂ saved (y)
const SVGNS='http://www.w3.org/2000/svg';
function svg(tag,attrs,text){const n=document.createElementNS(SVGNS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);if(text!=null)n.textContent=text;return n}
function mapSVG(rows,preferred,W,H){
 const pts=rows.some(r=>r.index===0)?rows:[...rows,{index:0,name:'Continue operation',money:0,carbon:0}];
 const xs=pts.map(r=>r.money),ys=pts.map(r=>r.carbon);
 let x0=Math.min(0,...xs),x1=Math.max(0,...xs),y0=Math.min(0,...ys),y1=Math.max(0,...ys);
 const px=(x1-x0)*0.12||1,py=(y1-y0)*0.15||1;x0-=px;x1+=px;y0-=py;y1+=py;
 const L=54,R=W-14,T=16,B=H-40,X=v=>L+(v-x0)/(x1-x0)*(R-L),Y=v=>B-(v-y0)/(y1-y0)*(B-T);
 const s=svg('svg',{viewBox:'0 0 '+W+' '+H,class:'map',role:'img'});
 s.append(svg('title',{},'Trade-off map'),svg('desc',{},'Money saved against CO₂ saved for each option, compared with continued operation. Options on the efficient frontier are filled; dominated options are grey.'));
 s.append(svg('rect',{x:X(0),y:T,width:Math.max(0,R-X(0)),height:Math.max(0,Y(0)-T),class:'win'}));
 s.append(svg('line',{x1:L,x2:R,y1:Y(0),y2:Y(0),class:'axis'}),svg('line',{x1:X(0),x2:X(0),y1:T,y2:B,class:'axis'}));
 const zones=[[X(0),T,R,Y(0),'Saves money and CO₂','end'],[L,T,X(0),Y(0),'Saves CO₂, costs money','start'],[L,Y(0),X(0),B,'Costs money and CO₂','start'],[X(0),Y(0),R,B,'Saves money, adds CO₂','end']];
 zones.forEach(([a,b,c,d2,label,anchor])=>{if(c-a>170&&d2-b>34){const top=b<Y(0)-1;s.append(svg('text',{x:anchor==='end'?c-6:a+6,y:top?b+15:d2-8,'text-anchor':anchor,class:'zone'+(label.startsWith('Costs')?' bad':'')},label))}});
 const money=el('on10').checked?'NPV €':'€';
 s.append(svg('text',{x:(L+R)/2,y:H-8,'text-anchor':'middle',class:'lab'},'Money saved ('+money+') →'));
 s.append(svg('text',{x:14,y:(T+B)/2,'text-anchor':'middle',class:'lab',transform:'rotate(-90 14 '+(T+B)/2+')'},'CO₂ saved (kg) →'));
 s.append(svg('text',{x:L,y:B+16,class:'tick'},fmt(Math.round(x0))),svg('text',{x:R,y:B+16,'text-anchor':'end',class:'tick'},fmt(Math.round(x1))));
 s.append(svg('text',{x:L-6,y:T+10,'text-anchor':'end',class:'tick'},fmt(Math.round(y1))),svg('text',{x:L-6,y:B,'text-anchor':'end',class:'tick'},fmt(Math.round(y0))));
 const front=pts.filter(r=>pareto(r,pts)).sort((a,b)=>a.money-b.money);
 if(front.length>1)s.append(svg('polyline',{points:front.map(r=>X(r.money)+','+Y(r.carbon)).join(' '),class:'frontier'}));
 const used=[];
 pts.forEach(r=>{
  const cx=X(r.money),cy=Y(r.carbon),eff=pareto(r,pts),g=svg('g',{class:eff?'pt eff':'pt dom'});
  g.append(svg('title',{},r.name+': €'+fmt(r.money)+' · '+fmt(r.carbon)+' kg CO₂e'+(eff?' · efficient':' · beaten on cost and CO₂')));
  if(preferred.includes(r.index))g.append(svg('circle',{cx,cy,r:10,class:'ring'}));
  g.append(svg('circle',{cx,cy,r:eff?6.5:5.5}));
  let ty=cy-10;while(used.some(u=>Math.abs(u[0]-cx)<90&&Math.abs(u[1]-ty)<13))ty+=26;used.push([cx,ty]);
  const right=cx>W*0.62;g.append(svg('text',{x:right?cx-9:cx+9,y:ty+4,'text-anchor':right?'end':'start',class:'name'},r.name));
  s.append(g)
 });
 return s
}
window.drawMap=(root,rows,preferred)=>{root.replaceChildren(mapSVG(rows,preferred,440,300),make('p','mapKey','Filled: efficient options. Grey: beaten on both cost and CO₂ by another option. Ring: the model\'s choice.'))};
const mapBox=make('div','tradeMap');mapBox.id='tradeMap';
const resultsH2=[...$('resultsSection').querySelectorAll('h2')].find(h=>/Results over/.test(h.textContent));
if(resultsH2)resultsH2.before(mapBox);
function tradeMap(preferred){
 mapBox.replaceChildren();if(!lastRows.length||mode==='unknown')return;
 mapBox.append(make('h2','','Cost and CO₂ trade-off'),mapSVG(lastRows,preferred,720,360),make('p','mapKey','Filled: efficient options. Grey: beaten on both cost and CO₂ by another option. Ring: the model\'s choice.'))
}

// ---------- unknown penalty and "what would change it": computed after typing settles
// everything evaluate() depends on: a change in any of these must recompute the pay-back points
function beKey(){try{return JSON.stringify([mode,active,unit,$('scenario').selectedIndex,lastShared,lastActions])}catch(e){return 'nocache'+Math.random()}}
function scheduleBreakEven(){
 clearTimeout(beTimer);
 beTimer=setTimeout(()=>{
  try{
   if(!lastRows.length||!lastShared.length)return;
   const key=beKey();
   if(mode==='unknown'){
    const data=beCache.key===key?beCache.data:lastRows.filter(r=>r.index).map(r=>({index:r.index,name:r.name,money:threshold(r.index,'money'),carbon:threshold(r.index,'carbon')}));
    beCache={key,data};renderUnknown(data);
   }else{
    const d=$('description'),i=Number(d.dataset.best);
    if(heroState==='keep'&&i){const t=threshold(i,'money');d.textContent+=' It pays back once the extra fuel reaches about '+rateText(t)+'.'}
   }
  }catch(e){console.error(e)}
 },140);
}
function renderUnknown(data){
 const ok=data.filter(r=>r.money!==null).sort((a,b)=>a.money-b.money);
 $('winner').textContent='Extra fuel unknown';
 $('description').textContent=ok.length?'Lowest pay-back point: '+ok[0].name+' covers its cost once the extra fuel exceeds '+rateText(ok[0].money)+'. Below that, keep running.':'No option covers its cost at any realistic extra fuel. Keep running.';
 if(el('measure').value!=='map'){
  $('legend').textContent='Extra fuel each option needs to pay back';
  const root=$('bars');root.replaceChildren();
  const max=Math.max(...ok.map(r=>r.money),1e-9);
  data.slice().sort((a,b)=>(a.money??Infinity)-(b.money??Infinity)).forEach(r=>{
   const row=make('div','barrow beRow'),line=make('div','line');line.append(document.createTextNode(r.name),make('strong','',r.money===null?'never':rateText(r.money).replace(/ \(.*/,'')));
   const track=make('div','track'),fill=make('i');fill.style.left='0%';fill.style.width=(r.money===null?100:r.money/max*100)+'%';if(r.money===null)fill.className='loss';track.append(fill);
   row.append(line,track,make('small','',r.carbon===null?'Never saves CO₂':'Saves CO₂ above '+rateText(r.carbon)));root.append(row)});
  $('inspect').replaceChildren();
 }else $('legend').textContent='Map shown at zero extra fuel. Choose another measure to see the pay-back points.';
}

// ---------- badges on the comparison bars
window.afterDraw=()=>{
 if(mode==='unknown'){if(beCache.data&&beCache.key===beKey())renderUnknown(beCache.data);return}
 document.querySelectorAll('#bars .barrow').forEach(b=>{
  if(b.querySelector('.grade'))return;
  const name=b.querySelector('.line')?.firstChild?.textContent?.replace(' ✓','');
  const r=lastRows.find(x=>x.name===name);if(!r)return;const line=b.querySelector('.line'),label=make('span','nameCell');label.append(line.firstChild,' ',chip(grade(r.index),'Weakest input behind this result'));line.prepend(label);
 });
};

// ---------- quick circularity (Operator step 4)
function quickCirc(){
 const root=$('quickCircBody');root.replaceChildren();
 const g=make('div','grid');
 [['original','Original dry mass of the part (kg)'],['lifeRef','Remaining life of a new part (h)'],['baseLife','Remaining life before service (h)']].forEach(([id,label])=>{
  const l=make('label','',label),i=make('input');i.type='number';i.min='0';i.step='any';i.id='q_'+id;i.value=$(id).value;
  i.oninput=e=>{e.stopPropagation();$(id).value=i.value;if(id==='original')syncMass();$(id).dispatchEvent(new Event('input',{bubbles:true}))};l.append(i);g.append(l)});
 root.append(g);
 const wrap=make('div','scroll'),t=make('table','qtable');
 t.innerHTML='<thead><tr><th>Option</th><th>Original material kept (%)</th><th>Function vs new (%)</th><th>Life after service (h)</th></tr></thead>';
 const body=make('tbody');
 components[active].rows.forEach((row,i)=>{
  const tr=make('tr');tr.append(make('td','',row[0]));
  [['massPct','path'+i+'massEnd',i===0?'100':/^replace/i.test(row[0])?'0':''],['functionPct','path'+i+'functionPct',''],['life','path'+i+'life','']].forEach(([k,id,ph])=>{
   const td=make('td'),inp=make('input');inp.type='number';inp.min='0';inp.step='any';inp.id='q_'+id;inp.setAttribute('aria-label',row[0]+' · '+k);if(ph)inp.placeholder='e.g. '+ph;
   const orig=num('original');inp.value=k==='massPct'?($(id).value!==''&&orig>0?round(Number($(id).value)/orig*100):''):$(id).value;
   inp.oninput=e=>{e.stopPropagation();if(k==='massPct'){inp.dataset.pct=inp.value;const o=num('original');$(id).value=o>0&&inp.value!==''?round(Number(inp.value)/100*o):''}else $(id).value=inp.value;$(id).dispatchEvent(new Event('input',{bubbles:true}))};
   td.append(inp);tr.append(td)});
  body.append(tr)});
 t.append(body);wrap.append(t);root.append(wrap,make('p','sub','Material kept is a share of the original dry mass. The circularity score appears in Decision once mass, function and life are filled for an option.'));
}
function syncMass(){const o=num('original');document.querySelectorAll('#quickCircBody input[id$="massEnd"]').forEach(inp=>{const id=inp.id.slice(2);if(inp.value!=='')$(id).value=o>0?round(Number(inp.value)/100*o):''})}

// ---------- inline errors next to the field
let failures=[];
// fields that don't apply in the current mode or unit are skipped; fields on another step are still marked and listed
function mark(id,msg){
 const n=$(id);if(!n||n.closest('label[hidden],#kmGrid[hidden],#condPanel[hidden]'))return;
 n.classList.add('invalid');n.setAttribute('aria-invalid','true');
 const e=make('small','v12err',msg);e.id=id+'Err';n.after(e);n.setAttribute('aria-describedby',e.id);
 const f=n.closest('details');if(f)f.open=true;
 failures.push({id,msg,name:fieldName(n)})
}
function fieldName(n){const l=n.closest('label');const t=l?(l.firstChild?.nodeType===3?l.firstChild.textContent:l.textContent):n.getAttribute('aria-label')||n.id;return t.trim().replace(/\s*\?$/,'')}
// which workspace page and step show a field (globals from workspace.js)
function whereIs(n){
 const ws=window.rexWorkspace;if(!ws||!n)return null;
 for(let w=0;w<ws.views.length;w++)for(let k=0;k<ws.views[w].length;k++)if(ws.views[w][k].some(s=>s&&s.contains(n)))return {w,k,label:(w?ws.pages[w][0]+' → ':'')+ws.pages[w][1][k]};
 return null
}
function goTo(id){
 const n=$(id),p=whereIs(n);if(p)window.rexWorkspace.go(p.w,p.k);
 let d=n.closest('details');while(d){d.open=true;d=d.parentElement.closest('details')}
 n.scrollIntoView({block:'center'});n.focus()
}
function fixList(){
 fixBox.replaceChildren();fixBox.hidden=!(heroState==='error'&&failures.length);if(fixBox.hidden)return;
 fixBox.append(make('span','',failures.length===1?'Field to fix: ':'Fields to fix: '));
 failures.forEach(f=>{const p=whereIs($(f.id)),b=make('button','',f.name+(p?' ('+p.label+')':''));b.type='button';b.title=f.msg;b.onclick=()=>goTo(f.id);fixBox.append(b,' ')})
}
const fixBox=make('p','fixList');fixBox.hidden=true;$('description').after(fixBox);
function validate(){
 document.querySelectorAll('.v12err').forEach(e=>e.remove());document.querySelectorAll('.invalid').forEach(n=>{n.classList.remove('invalid');n.removeAttribute('aria-invalid');n.removeAttribute('aria-describedby')});
 const failing=heroState==='error',want=id=>failing||touched.has(id);failures=[];
 const checks=[];
 if(unit==='hours'){checks.push(['p0',v=>v>0,'Enter the hours to assess (more than 0).']);if(mode==='measured')checks.push(['p1',v=>v>=0,'Enter the extra fuel in L/h (0 if none).'])}
 else{checks.push(['kmDist',v=>v>0,'Enter the distance to assess.'],['kmSpeed',v=>v>0,'Enter the average speed.']);if(mode==='measured')checks.push(['kmFuel',v=>v>=0,'Enter the extra fuel in L/100 km (0 if none).'])}
 checks.push(['p2',v=>v>=0,'Enter the diesel price.'],['p3',v=>v>=0,'Enter the diesel GHG factor.']);
 if(mode==='condition'){
  checks.push(unit==='km'?['kmHealthy',v=>v>0,'Needed to turn the % penalty into litres.']:['healthy',v=>v>0,'Needed to turn the % penalty into litres.']);
  if($('condBasis').value==='pct')checks.push(['condPct',v=>v>=0,'Enter the degradation level (0 = as new, 100 = service limit).']);
  else checks.push(['condDp',v=>v>=0,'Enter the measured value.'],['condDpLimit',v=>v>num('condDpClean'),'The limit must be above the as-new value.']);
 }
 checks.forEach(([id,test,msg])=>{if(want(id)&&!test(num(id)))mark(id,msg)});
 fixList();
}

// ---------- plain-language help on key labels
const glossary=[
 ['Hours to assess','The period compared. A longer period gives interventions more time to pay back.'],
 ['Distance to assess','The distance compared. A longer distance gives interventions more time to pay back.'],
 ['Recovery estimate','Recovery is the share of the extra fuel an intervention removes while it works. Low, Central and High use the three estimates per option.'],
 ['Validity','How long the intervention\'s effect is assumed to last before the penalty grows again.'],
 ['Degradation level','0% = as new, 100% = the service limit for this part.'],
 ['Maximum penalty at full degradation','Extra fuel, as % of healthy use, when the part reaches its service limit. Pick a published source or enter your own.'],
 ['Curve shape','How the penalty grows between as new and the service limit. An assumption until calibrated with before/after data.'],
 ['Break-even limits for','The value each input would need for this option to cover its cost (and CO₂), all else unchanged.'],
 ['Original material kept','Share of the original part\'s dry mass still in service after the option: 100% for continued operation, 0% for replacement.']
];
function help(){
 document.querySelectorAll('label,th').forEach(n=>{
  if(n.dataset.help)return;const t=n.firstChild?.nodeType===3?n.firstChild.textContent.trim():n.textContent.trim();
  const g=glossary.find(([k])=>t.startsWith(k));if(!g)return;n.dataset.help='1';
  const b=make('button','info','?');b.type='button';b.setAttribute('aria-label','What is '+g[0]+'?');b.setAttribute('aria-expanded','false');
  const d=make('span','def',g[1]);d.hidden=true;
  b.onclick=e=>{e.preventDefault();e.stopPropagation();d.hidden=!d.hidden;b.setAttribute('aria-expanded',String(!d.hidden))};
  if(n.tagName==='TH'){n.append(' ',b,d)}else{n.firstChild.after(' ',b,d)}
 })
}

// ---------- examples
const examples=[
 ['Truck DPF · normal ash',{component:'DPF',unit:'km',mode:'condition',kmSpeed:80,kmDist:80000,kmHealthy:30,condBasis:'pct',condPct:60,condPreset:'1',condCurve:'linear',condGrowth:''}],
 ['Truck DPF · severe blockage',{component:'DPF',unit:'km',mode:'condition',kmSpeed:80,kmDist:40000,kmHealthy:30,condBasis:'pct',condPct:80,condPreset:'4',condCurve:'linear',condGrowth:''}],
 ['Off-road DPF · measured',{component:'DPF',unit:'hours',mode:'measured',p0:1500,p1:0.5}],
 ['Truck · extra fuel unknown',{component:'DPF',unit:'km',mode:'unknown',kmSpeed:80,kmDist:100000}]
];
const exBox=make('div','examples');exBox.append(make('span','sub','Try an example: '));
examples.forEach(([name,ex])=>{const b=make('button','',name);b.type='button';b.onclick=()=>applyExample(ex,name);exBox.append(b)});
$('component').closest('.box').append(exBox);
function applyExample(ex,name){
 if(active!==ex.component){el('component').value=ex.component;el('component').onchange()}
 applyMode('measured');reset();quickCirc();applyUnit(ex.unit);
 for(const id of ['kmSpeed','kmDist','kmHealthy','p0','p1','healthy'])$(id).value=ex[id]!==undefined?ex[id]:(['healthy','kmHealthy'].includes(id)?'':$(id).value);
 kmToModel();applyMode(ex.mode);
 for(const id of ['condBasis','condPreset','condCurve','condGrowth','condPct'])if(ex[id]!==undefined)set(id,ex[id]);
 if(ex.mode==='condition')window.condition113?.compute();
 touched.clear();update();notice(name+' loaded.');
}

// ---------- notices, saving, restoring, undo
const note=make('section','box v12notice');note.hidden=true;note.setAttribute('role','status');document.querySelector('.layout').before(note);
let noteTimer=0;
function notice(text,actions=[]){clearTimeout(noteTimer);if(!actions.length)noteTimer=setTimeout(()=>note.hidden=true,7000);note.replaceChildren(make('p','',text));const row=make('div','actions');actions.forEach(([l,f,primary])=>{const b=make('button',primary?'primary':'',l);b.type='button';b.onclick=()=>{note.hidden=true;f()};row.append(b)});const x=make('button','','Dismiss');x.type='button';x.onclick=()=>note.hidden=true;row.append(x);note.append(row);note.hidden=false}
function snapshot(){
 const values={};
 document.querySelectorAll('input[id],select[id],textarea[id]').forEach(n=>{if(n.type==='file'||n.id.startsWith('q_'))return;values[n.id]=n.type==='checkbox'||n.type==='radio'?n.checked:n.value});
 return {schema:SCHEMA,savedAt:new Date().toISOString(),active,mode,unit,values}
}
function restore(s){
 if(!s||s.schema!==SCHEMA)throw Error('This file is not a RE-X 12 case.');
 if(components[s.active]&&active!==s.active){el('component').value=s.active;el('component').onchange()}
 for(const [id,v] of Object.entries(s.values||{})){const n=$(id);if(!n||n.type==='file')continue;if(n.type==='checkbox'||n.type==='radio')n.checked=!!v;else if(n.tagName!=='SELECT'||[...n.options].some(o=>o.value===v))n.value=v}
 unit=s.unit==='km'?'km':'hours';mode=['measured','condition','unknown'].includes(s.mode)?s.mode:'measured';
 if($('condOn').checked)window.condition113?.compute();
 show();quickCirc();touched.clear();update();
}
let saveTimer=0;
const persist=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(STORE,JSON.stringify(snapshot()))}catch(e){}},700)};
document.addEventListener('input',persist);document.addEventListener('change',persist);
const tools=$('tools'),saveBtn=make('button','','Save case'),openBtn=make('button','','Open case'),file=make('input');
file.type='file';file.accept='.json,application/json';file.hidden=true;file.id='v12file';
saveBtn.type=openBtn.type='button';
saveBtn.onclick=()=>{try{const a=make('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));a.download='REX-case-'+active+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();notice('Case file saved to your downloads. Open it later with Open case.')}catch(e){notice('This page cannot download files here. Your work is still kept in this browser.')}};
openBtn.onclick=()=>file.click();
file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;try{restore(JSON.parse(await f.text()));notice('Case "'+f.name+'" opened.')}catch(e){notice('Could not open "'+f.name+'": '+e.message)}};
tools.prepend(saveBtn,openBtn);tools.append(file);
const reset=el('reset').onclick;
el('reset').onclick=()=>{const before=snapshot();reset();applyMode('measured');applyUnit('hours');quickCirc();update();notice(active+' reset to the example defaults.',[['Undo',()=>restore(before),true]])};

// ---------- phone: keep the answer in sight
const sticky=make('button','stickyBar');sticky.type='button';sticky.onclick=()=>$('winner').scrollIntoView({block:'center'});document.body.append(sticky);
let heroVisible=false;try{new IntersectionObserver(e=>{heroVisible=e[0].isIntersecting;sticky.classList.toggle('away',heroVisible)}).observe($('winner'))}catch(e){}
function stickyText(){sticky.replaceChildren(make('strong','',$('winner').textContent),make('span','',$('description').textContent.split('. ')[0]))}

// ---------- after every recalculation
const draw0=window.drawChoices;
window.drawChoices=(rows,shared,actions)=>{
 lastRows=rows;lastShared=shared||[];lastActions=actions||[];
 draw0(rows,shared,actions);
 try{
  if(mode==='condition'&&!$('condOn').checked){mode='measured'}
  if(active!==lastActive){lastActive=active;quickCirc()}
  show();hero();
  let preferred=[];try{preferred=rows.length?leaders(rows,...selectedObjective()).map(r=>r.index):[]}catch(e){}
  tradeMap(preferred);window.afterDraw();validate();help();stickyText();scheduleBreakEven();
 }catch(e){console.error(e)}
};

// ---------- start: offer to continue a saved session
show();quickCirc();
let saved=null;try{saved=JSON.parse(localStorage.getItem(STORE)||'null')}catch(e){}
update();
if(saved&&saved.schema===SCHEMA){
 const when=new Date(saved.savedAt);
 notice('Continue where you left off? Saved '+when.toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})+' · '+saved.active+'.',[['Restore',()=>{try{restore(saved)}catch(e){notice(e.message)}},true],['Start fresh',()=>{try{localStorage.removeItem(STORE)}catch(e){}}]]);
}
window.rex12={snapshot,restore,applyMode,applyUnit,threshold,get mode(){return mode},get unit(){return unit}};
})();
