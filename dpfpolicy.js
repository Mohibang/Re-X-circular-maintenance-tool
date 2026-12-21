// Life policy page for the DPF: plans the filter over the remaining hours with dpfmodel.js.
(()=>{
const M=window.rex13;if(!M)return;
const $=id=>document.getElementById(id),root=$('v13Section');if(!root)return;
const nf=(n,d=0)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:d,minimumFractionDigits:d}).format(n);
const eur=n=>(n<0?'−€':'€')+nf(Math.abs(n));
const I=(n,c)=>window.rexIcons?window.rexIcons.icon(n,c):'';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const GRADE={A:'measured on matching engines, or set in regulation',B:'measured on another engine class, or sources conflict',C:'modelled, analogue or manufacturer claim',D:'an assumption with no data behind it',U:'your own setting'};
const MODES=[['social','Total cost, including carbon and NOx (€)'],['company','Company cost only (€)'],['co2','CO₂e only (kg)']];
const SHORT={continue:'Keep',repair:'Air',refurb:'Thermal',reman:'Reman',replace:'New'};
const PARTS=[['fuel','Extra fuel'],['services','Services and parts'],['output','Lost output'],['carbon','Carbon'],['nox','NOx'],['end','Condition at the end']];
const QUICK=['fuelPrice','carbonPrice','prodValue','oilAsh','horizonH','epochH'];
const FROM_SETUP={fuelPrice:'p2',co2PerL:'p3'};
const GROUPS=[['context','Engine and prices'],['wear','Ash build-up'],['penalty','Extra fuel from ash'],['limits','Engine computer limits'],['faults','Soot faults'],['repair','Air-pulse clean'],['refurb','Thermal clean'],['cleaning','Repeat cleaning'],['reman','Remanufactured exchange unit'],['replace','New filter']];
const yesNo=k=>M.INFO[k].unit==='yes/no';
const field=k=>{const p=M.INFO[k],id='v13_'+k,[lo,hi]=M.LIMITS[k]||[0,''],g=p.grade==='U'?'E':p.grade;
 if(yesNo(k))return'<label class="v13check"><input type="checkbox" id="'+id+'"'+(p.value?' checked':'')+'> '+esc(p.label)+'</label>';
 const sync=FROM_SETUP[k]?' <small class="v13sync" id="'+id+'_s">From Setup</small>':'';
 return'<label for="'+id+'">'+esc(p.label)+' <span class="grade g'+g+'" aria-hidden="true" title="Evidence: '+esc(GRADE[p.grade])+'">'+(p.grade==='U'?'you':p.grade)+'</span>'+sync+'</label>'+
  '<span class="v13inp"><input type="number" step="any" min="'+lo+'" max="'+hi+'" id="'+id+'" value="'+p.value+'" aria-describedby="'+id+'_u '+id+'_g"><small id="'+id+'_u">'+esc(p.unit)+'</small><span class="v13sr" id="'+id+'_g">Evidence grade '+(p.grade==='U'?'your setting':p.grade+': '+esc(GRADE[p.grade]))+'</span></span>'};

root.innerHTML='<h2>Detailed DPF life policy · ash model</h2>'+
 '<p class="sub">What to do at each inspection over the hours you plan, given ash load, cleanings so far, prices and engine limits. Keeping running follows the same ash build-up as every other choice, so savings are measured against a filter that keeps loading.</p>'+
 '<p id="v13Other" class="notice" hidden>Life policy covers the diesel particulate filter in this version. Charge air cooler, EGR and SCR follow. Choose DPF to plan a filter.</p>'+
 '<div id="v13Body"><section class="v13answer" id="v13Answer" aria-labelledby="v13AnsHead"></section><p class="v13sr" role="status" id="v13Status"></p><div class="v13in">'+
 '<fieldset><legend>Filter now</legend><div class="grid">'+
 '<label>Engine hours now<input type="number" id="v13_now" min="0" step="any" value="0"></label>'+
 '<label>Ash load now<input type="number" id="v13_x" min="0" max="160" step="any" value="0" aria-describedby="v13_xh"><small id="v13_xh">% of the ash limit · SPN 3720, or hours since the last clean ÷ ash interval</small></label>'+
 '<label>Cleanings so far<select id="v13_m"><option>0</option><option>1</option><option>2</option><option>3</option></select></label>'+
 '<label>Ash left after the last clean<input type="number" id="v13_R" min="0" max="80" step="5" value="0" aria-describedby="v13_Rh"><small id="v13_Rh">% of the ash limit</small></label>'+
 '</div><div id="v13Gauge" class="v13gauge"></div><p class="v13note" id="v13Raised" hidden></p><label class="v13check"><input type="checkbox" id="v13_crack"> Cracked, melted or failed a pressure test (only an exchange or new filter is possible now)</label></fieldset>'+
 '<fieldset><legend>Decide on</legend><select id="v13_mode" aria-label="Decide on">'+MODES.map(([v,l])=>'<option value="'+v+'">'+esc(l)+'</option>').join('')+'</select><div class="grid v13quick">'+QUICK.map(k=>'<div>'+field(k)+'</div>').join('')+'</div></fieldset>'+
 '<div id="v13Errors" class="v13errors" hidden></div>'+
 '<details class="fold" id="v13All"><summary>All model values and their evidence</summary><p class="sub">Grades: A measured on matching engines or set in regulation · B another engine class or conflicting sources · C modelled, analogue or manufacturer claim · D assumption · you: your own setting.</p>'+
 GROUPS.map(([g,t])=>'<h3>'+esc(t)+'</h3><div class="v13rows">'+M.PARAMS.filter(p=>p[0]===g&&!QUICK.includes(p[1])).map(p=>'<div class="v13row"><div>'+field(p[1])+'</div><p class="v13src">'+esc(p[7])+'</p></div>').join('')+'</div>').join('')+
 '<div class="actions"><button type="button" id="v13Reset">Restore research defaults</button></div></details>'+
 '</div><div class="v13out">'+
 '<h3 id="v13NowH">Choice now</h3><div id="v13Now" class="v13cards" role="list" aria-labelledby="v13NowH"></div>'+
 '<h3 id="v13StratH">Strategies over the plan</h3><div class="scroll"><table id="v13Strat" aria-labelledby="v13StratH"></table></div>'+
 '<h3 id="v13PartsH">What each total is made of</h3><p class="sub" id="v13PartsSub"></p><div class="scroll"><table id="v13Parts" aria-labelledby="v13PartsH"></table></div><p class="sub" id="v13Avoid"></p>'+
 '<figure class="v13fig"><figcaption>Expected extra fuel from ash, by interval</figcaption><div id="v13Chart"></div><p class="chartdesc" id="v13ChartDesc"></p></figure>'+
 '<h3 id="v13MapH">Plan by ash load</h3><p class="sub">The best action at each inspection (columns, engine hours) for each ash load (rows). Change the filter history to see how the plan shifts.</p>'+
 '<div class="grid v13mapctl"><label>Map: cleanings so far<select id="v13_mapM"><option>0</option><option>1</option><option>2</option><option>3</option></select></label><label>Map: ash left after the last clean<select id="v13_mapR">'+[0,5,10,15,20,30,40,50,60].map(v=>'<option value="'+v+'">'+v+'%</option>').join('')+'</select></label></div>'+
 '<div class="scroll"><table id="v13Map" class="v13map" aria-labelledby="v13MapH"></table></div><p class="v13legend" id="v13Legend"></p>'+
 '<h3>Uncertainty</h3><p class="sub">Draws every graded value within its evidence range (A ±10%, B ±30%, C ×/÷1.6, D across its range) and re-runs each strategy on the same draws. The best plan stays fixed from the central values.</p>'+
 '<div class="actions"><button type="button" class="primary" id="v13UncBtn">Test uncertainty · 200 draws</button><span id="v13UncStatus" role="status"></span></div><div class="scroll"><table id="v13Unc" aria-label="Uncertainty by strategy"></table></div><p class="sub" id="v13UncNote"></p>'+
 '<details class="fold"><summary>How the life policy works</summary>'+
 '<p>Ash load is the state: 100% is the manufacturer’s ash cleaning limit. Ash builds up over each interval as a gamma process whose rate grows with engine age and scales with oil ash and oil burned. Extra fuel comes from backpressure (fuel ≈ ΔP ÷ BMEP, with a fast early deep-bed rise) plus more frequent regeneration: about 1.7% at the limit.</p>'+
 '<p>A clean removes a share of the ash added since the last clean; the rest stays for good, and each repeat clean removes a little less (up to three cleanings). A remanufactured or new filter starts again. Soot faults happen at random, more often on a loaded filter; they cost extra fuel, NOx, a recovery regeneration and downtime, and bake some ash in. At the warning level the engine cuts power to 85%, at the severe level to 50%; the plan never keeps running at the severe level. Lost output is valued at your machine-hour value.</p>'+
 '<p>The best plan is found by backward induction over every inspection, so a choice now accounts for what it makes possible later. Each strategy is evaluated on the same model by propagating the full probability of ash states, not by sampling. The end of the plan counts part of the cost to restore whatever ash is left. PM2.5 is not counted: a working filter holds PM at the Stage V limit whatever its ash load, and a cracked one can only be exchanged or replaced.</p>'+
 '<p>Not yet in this version: charge air cooler, EGR and SCR; value of an extra inspection; a cost-versus-CO₂e trade-off curve; US derate rules; links between components.</p></details>'+
 '</div></div>';

const keys=M.PARAMS.map(p=>p[1]);
let last=null,timer=0,runId=0,ready=false;
function read(){
 const P={};for(const k of keys){const n=$('v13_'+k);if(!n)continue;P[k]=yesNo(k)?(n.checked?1:0):parseFloat(n.value)}
 return P;
}
function showErrors(list){
 for(const k of keys){const n=$('v13_'+k);if(n&&!yesNo(k)){n.classList.remove('invalid');n.removeAttribute('aria-invalid');n.setAttribute('aria-describedby','v13_'+k+'_u v13_'+k+'_g')}}
 const box=$('v13Errors');box.hidden=!list.length;box.replaceChildren();
 if(!list.length)return;
 const h=document.createElement('p');h.id='v13ErrHead';h.textContent='Fix these values to see the plan:';box.append(h);
 list.forEach(e=>{const n=$('v13_'+e.key);const b=document.createElement('button');b.type='button';b.className='v13fix';b.id='v13Err_'+e.key;b.textContent=e.message;
  b.onclick=()=>{if(n&&n.closest('#v13All'))$('v13All').open=true;n?.focus()};box.append(b);
  if(n){n.classList.add('invalid');n.setAttribute('aria-invalid','true');n.setAttribute('aria-describedby','v13_'+e.key+'_u v13_'+e.key+'_g v13Err_'+e.key)}});
}
// Ash load against the engine limits, with the ash that cleaning can no longer remove.
function gauge(P){
 const box=$('v13Gauge');if(!box)return;
 const st=state(),num=(k)=>Number.isFinite(P[k])?P[k]:M.INFO[k].value;
 const l1=num('level1'),l2=num('level2'),maxC=Math.round(num('maxCleans')),x=st.x*100,R=st.R*100,cracked=$('v13_crack').checked;
 const top=Math.max(l2*1.12,x*1.05,130),W=Math.max(300,Math.round(box.clientWidth||600)),small=W<520,H=small?104:86,pl=10,pr=10,y=30,h=18,X=v=>pl+Math.min(v,top)/top*(W-pl-pr);
 const zone=x>=l2?'bad':x>=l1?'warn':x>=0.8*l1?'near':'ok';
 // labels sit to the left of the first limit and to the right of the severe one, so they never overlap
 const tick=(v,label,anchor,row=0)=>'<line class="gt" x1="'+X(v)+'" x2="'+X(v)+'" y1="'+(y-6)+'" y2="'+(y+h+6)+'"/><text class="gl" x="'+(X(v)+(anchor==='end'?-4:anchor==='start'?4:0))+'" y="'+(y+h+22+row*18)+'" text-anchor="'+anchor+'">'+esc(label)+'</text>';
 const fits=X(l2)+104<W;
 const same=Math.abs(l1-100)<0.5;
 let svg='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" class="v13gsvg" role="img" aria-label="Ash load '+nf(x)+'% of the ash limit; '+nf(R)+'% left after the last clean; '+(same?'warning and first derate at 100%':'ash limit 100%, first derate '+nf(l1)+'%')+'; severe derate '+nf(l2)+'%.">'+
  '<rect class="gtrack" x="'+pl+'" y="'+y+'" width="'+(W-pl-pr)+'" height="'+h+'" rx="9"/>'+
  '<rect class="gzone" x="'+X(l1)+'" y="'+y+'" width="'+(X(top)-X(l1))+'" height="'+h+'"/>'+
  '<rect class="gzone2" x="'+X(l2)+'" y="'+y+'" width="'+(X(top)-X(l2))+'" height="'+h+'"/>'+
  (x>0?'<rect class="gfill g-'+zone+'" x="'+pl+'" y="'+y+'" width="'+(X(x)-pl)+'" height="'+h+'" rx="9"/>':'')+
  (R>0?'<rect class="gbaked" x="'+pl+'" y="'+y+'" width="'+(X(R)-pl)+'" height="'+h+'" rx="9"/>':'')+
  '<circle class="gdot g-'+zone+'" cx="'+X(x)+'" cy="'+(y+h/2)+'" r="9"/>'+
  '<text class="gv" x="'+Math.min(Math.max(X(x),40),W-40)+'" y="'+(y-10)+'" text-anchor="middle">Now '+nf(x)+'%</text>'+
  (same?tick(100,'Ash limit · first derate','end'):tick(Math.min(100,l1),Math.min(100,l1)===100?'Ash limit':'First derate','end')+tick(Math.max(100,l1),Math.max(100,l1)===l1?'First derate':'Ash limit','start',1))+
  tick(l2,'Severe derate',fits?'start':'end',fits?0:1)+'</svg>';
 const dots=Array.from({length:Math.max(maxC,0)},(_,i)=>'<i class="'+(i<st.m?'on':'')+'"></i>').join('');
 box.innerHTML=svg+'<div class="v13gmeta"><span class="v13dots" aria-label="'+st.m+' of '+maxC+' cleanings used">'+dots+'</span><span>Cleanings '+st.m+' of '+maxC+'</span>'+
  (R>0?'<span><i class="v13kbaked" aria-hidden="true"></i>Ash cleaning can no longer remove: '+nf(R)+'%</span>':'')+
  (cracked?'<span class="v13gwarn">Filter damaged: exchange or new only</span>':'')+'</div>';
}
function state(){
 const v=id=>parseFloat($(id).value),R=Math.min(0.8,Math.max(0,(v('v13_R')||0)/100));let x=Math.min(1.6,Math.max(0,(v('v13_x')||0)/100));
 const raised=R>x;if(raised)x=R;
 return{engineNow:Math.max(0,v('v13_now')||0),x,m:+$('v13_m').value,R,raised};
}
function part(){const c=$('component');return c&&c.value?c.value:(typeof active!=='undefined'?active:'DPF')}
function compute(){
 ready=true;runId++;
 const isDpf=part()==='DPF';
 $('v13Other').hidden=isDpf;$('v13Body').hidden=!isDpf;root.hidden=!isDpf;if(!isDpf)return; // other parts: the trajectory page above covers them
 const P=read(),bad=M.problems(P);showErrors(bad);gauge(P);
 $('v13Unc').innerHTML='';$('v13UncNote').textContent='';$('v13UncStatus').textContent='';$('v13UncBtn').disabled=!!bad.length;
 if(bad.length){$('v13Answer').innerHTML='<p class="v13kicker">Plan on hold</p><strong id="v13AnsHead">Check '+(bad.length===1?'one value':bad.length+' values')+'</strong><p>The list under the inputs links to each one.</p>';$('v13Status').textContent='Plan on hold: '+bad.length+' value'+(bad.length===1?'':'s')+' to fix.';last=null;return}
 const st=state();
 $('v13Raised').hidden=!st.raised;$('v13Raised').textContent=st.raised?'Ash load now raised to '+nf(st.x*100)+'%, the ash left after the last clean.':'';
 const mode=$('v13_mode').value;
 last=M.run(P,st,mode,{cracked:$('v13_crack').checked});
 window.rex13.last=last;
 render(last);
}
const unit=mode=>mode==='co2'?' (kg CO₂e)':'';
const val=(n,mode)=>mode==='co2'?nf(n)+' kg':eur(n);
function planText(res){
 const steps=[];
 res.strategies[0].path.forEach((e,n)=>{if(!n)return;const [a,pr]=Object.entries(e.probs).sort((x,y)=>y[1]-x[1])[0];const svc=Object.entries(e.probs).filter(([k])=>k!=='continue').reduce((s,[,v])=>s+v,0);
  if(a!=='continue'&&pr>=0.4)steps.push(M.ACTION_LABEL[a].toLowerCase()+' at '+nf(e.t)+' h');
  else if(svc>=0.4)steps.push('a service at '+nf(e.t)+' h')});
 return steps;
}
// The best plan as a row of inspections, each with its most likely action.
function timeline(res){
 const path=res.strategies[0].path;
 return '<ol class="v13tl" aria-hidden="true">'+path.map((e,n)=>{const [a,pr]=Object.entries(e.probs).sort((x,y)=>y[1]-x[1])[0];
  return '<li class="a-'+a+(n?'':' now')+'"><span class="v13tlh">'+(n?nf(e.t)+' h':'Now')+'</span>'+I(a)+'<span class="v13tla">'+SHORT[a]+'</span>'+(n&&pr<0.95?'<span class="v13tlp">'+nf(pr*100)+'%</span>':'')+'</li>'}).join('')+'</ol>';
}
// The part that explains most of a gap between two strategies.
function driver(a,b){
 const d=PARTS.map(([k,l])=>({k,l,v:b.tot.parts[k]-a.tot.parts[k]})),gap=d.reduce((s,x)=>s+x.v,0),top=d.reduce((m,x)=>x.v>m.v?x:m,d[0]);
 return gap>0&&top.v>0.5*gap?top:null;
}
function render(res){
 const {mode,P}=res,S=res.strategies,best=S[0],by=k=>S.find(s=>s.key===k);
 const now=res.now.filter(o=>o.feasible).sort((a,b)=>a.total-b.total),choice=now[0],second=now[1];
 const steps=planText(res),oem=by('oem'),run=by('runToLimit');
 let gapRun=val(run.tot.objective-best.tot.objective,mode)+' against running to the derate limit';
 if(mode!=='co2'){const dr=driver(best,run);if(dr&&dr.k==='output')gapRun+=', mostly in lost output at '+eur(P.prodValue)+' per machine hour';else if(dr)gapRun+=', mostly in '+dr.l.toLowerCase()}
 $('v13Answer').innerHTML='<p class="v13kicker">Now</p><strong id="v13AnsHead">'+esc(choice.label)+'</strong>'+
  timeline(res)+'<p class="v13sr">'+(steps.length?'Then, most likely: '+esc(steps.join(', '))+'.':'Then keep running to the end of the plan.')+'</p>'+
  '<p>Over '+nf(P.horizonH)+' h the best plan '+(mode==='co2'?'emits '+nf(best.tot.objective)+' kg CO₂e':'costs '+eur(best.tot.objective)+(mode==='social'?' including carbon and NOx, discounted':', discounted'))+'. '+
  (second?esc(choice.label)+' now beats '+esc(second.label.toLowerCase())+' now by '+val(second.total-choice.total,mode)+'. ':'')+
  'It saves '+val(oem.tot.objective-best.tot.objective,mode)+' against cleaning before the ash limit and '+esc(gapRun)+'.</p>';
 $('v13Status').textContent='Now: '+choice.label+'. Best plan '+val(best.tot.objective,mode)+'.';
 $('v13Now').innerHTML=res.now.map(o=>'<div role="listitem" class="v13card a-'+o.action+(o===choice?' best':'')+(o.feasible?'':' off')+'">'+I(o.action)+'<span class="v13cn">'+esc(o.label)+'</span>'+
  (o.feasible?'<strong>'+val(o.total,mode)+'</strong><span class="v13cd">'+(o===choice?'Best now':'+'+val(o.total-choice.total,mode))+'</span>':'<span class="v13cd">Not possible now</span>')+
  '<span class="v13sr">'+(o.feasible?'Expected total over the plan'+unit(mode):'')+'</span></div>').join('');
 const bestKey=S.reduce((b,s)=>s.tot.objective<b.tot.objective-1e-9?s:b,S[0]).key;
 const acts=t=>Object.entries(t.counts).filter(([,v])=>v>0.05).map(([a,v])=>nf(v,1)+' '+SHORT[a].toLowerCase()).join(', ')||'none';
 $('v13Strat').innerHTML='<thead><tr><th scope="col">Strategy</th><th scope="col">'+(mode==='co2'?'CO₂e (decision)':'Total, discounted')+'</th><th scope="col">Company cost</th><th scope="col">CO₂e</th><th scope="col">Extra fuel</th><th scope="col">Derate hours</th><th scope="col">Services (expected)</th></tr></thead><tbody>'+
  S.map(s=>'<tr'+(s.key===bestKey?' class="best"':'')+'><td>'+esc(s.label)+'</td><td>'+val(s.tot.objective,mode)+'</td><td>'+eur(s.tot.eur)+'</td><td>'+nf(s.tot.co2/1000,2)+' t</td><td>'+nf(s.tot.fuelL)+' L</td><td>'+nf(s.tot.derateH)+'</td><td>'+esc(acts(s.tot))+'</td></tr>').join('')+'</tbody>';
 $('v13PartsSub').textContent=(mode==='co2'?'In euros at your prices, for comparison (the plan itself minimises kg CO₂e).':'Discounted euros. In the total, carbon and NOx count only when deciding on total cost.')+' Lost output is downtime and derate hours at '+eur(P.prodValue)+' per machine hour.';
 $('v13Parts').innerHTML='<thead><tr><th scope="col">Strategy</th>'+PARTS.map(([,l])=>'<th scope="col">'+l+'</th>').join('')+'</tr></thead><tbody>'+
  S.map(s=>'<tr'+(s.key===bestKey?' class="best"':'')+'><td>'+esc(s.label)+'</td>'+PARTS.map(([k])=>'<td>'+eur(s.tot.parts[k])+'</td>').join('')+'</tr>').join('')+'</tbody>';
 $('v13Avoid').textContent='Against running to the derate limit, the best plan avoids '+nf(run.tot.fuelL-best.tot.fuelL)+' L of fuel, '+nf((run.tot.co2-best.tot.co2)/1000,2)+' t CO₂e and '+nf(run.tot.derateH-best.tot.derateH)+' derate hours. CO₂e includes fuel and the footprint of every service and part.';
 chart(res);map(res);
}
function chart(res){
 const box=$('v13Chart'),W=Math.max(320,Math.round(box.clientWidth||1000)),small=W<560,H=small?256:316,pl=small?44:56,pr=14,pt=14,pb=50;
 const S=res.strategies,ser=[['optimal','s1'],['oem','s2'],['runToLimit','s3']].map(([k,c])=>({k,c,s:S.find(x=>x.key===k)}));
 const tEnd=res.model.eps.reduce((a,e)=>Math.max(a,e.t+e.L),0),t0=res.model.eps[0].t;
 const ymax=Math.max(0.5,...ser.flatMap(x=>x.s.path.map(p=>p.pen)))*1.1;
 const X=t=>pl+(t-t0)/(tEnd-t0)*(W-pl-pr),Y=v=>H-pb-v/ymax*(H-pt-pb);
 let g='';for(let i=0;i<=4;i++){const v=ymax*i/4;g+='<line class="mk" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text class="tk" x="'+(pl-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+nf(v,1)+'%</text>'}
 const every=small?2:1;res.model.eps.forEach((e,i)=>{if(i%every===0&&X(tEnd)-X(e.t)>60)g+='<text class="tk" x="'+X(e.t)+'" y="'+(H-pb+16)+'" text-anchor="'+(i?'middle':'start')+'">'+nf(e.t)+'</text>'});
 g+='<text class="tk" x="'+X(tEnd)+'" y="'+(H-pb+16)+'" text-anchor="end">'+nf(tEnd)+'</text><text class="tk" x="'+((pl+W-pr)/2)+'" y="'+(H-4)+'" text-anchor="middle">Engine hours</text>';
 const lines=ser.map(x=>{let d='';x.s.path.forEach((p,i)=>{d+=(i?'L':'M')+X(p.t).toFixed(1)+' '+Y(p.pen).toFixed(1)+'L'+X(p.t+p.L).toFixed(1)+' '+Y(p.pen).toFixed(1)});return'<path class="'+x.c+'" fill="none" stroke-width="2.5" d="'+d+'"/>'}).join('');
 box.innerHTML='<svg class="chart" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-labelledby="v13ChartDesc">'+g+'<line class="ax" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+(H-pb)+'" y2="'+(H-pb)+'"/>'+lines+'</svg>'+
  '<p class="v13keys">'+ser.map(x=>'<span><i class="k'+x.c+'" aria-hidden="true"></i>'+esc(x.s.label)+'</span>').join('')+'</p>';
 $('v13ChartDesc').textContent='Average extra fuel from ash in each interval, as a share of engine fuel. Best plan: '+ser[0].s.path.map(p=>nf(p.pen,2)+'%').join(', ')+'. Running to the derate limit: '+ser[2].s.path.map(p=>nf(p.pen,2)+'%').join(', ')+'.';
}
function map(res){
 const m=+$('v13_mapM').value,r=Math.round(+$('v13_mapR').value/5),grid=M.policyMap(res,m,r),eps=res.model.eps;
 const rows=[];for(let i=0;i<=30;i+=2)rows.push(i);
 $('v13Map').innerHTML='<thead><tr><th scope="col">Ash load</th>'+eps.map(e=>'<th scope="col">'+nf(e.t)+' h</th>').join('')+'</tr></thead><tbody>'+
  rows.map(i=>'<tr><th scope="row">'+nf(i*5)+'%</th>'+eps.map((e,n)=>{const a=grid[n][i];return a?'<td class="a-'+a+'" title="'+esc(M.ACTION_LABEL[a])+'">'+SHORT[a]+'</td>':'<td class="a-none">·</td>'}).join('')+'</tr>').join('')+'</tbody>';
 $('v13Legend').innerHTML=M.ACTIONS.map(a=>'<span><i class="a-'+a+'" aria-hidden="true"></i>'+SHORT[a]+' = '+esc(M.ACTION_LABEL[a])+'</span>').join('')+'<span><i class="a-none" aria-hidden="true"></i>· = below the ash already baked in</span>';
}
function uncertainty(){
 if(!last)return;
 const token=++runId,btn=$('v13UncBtn'),status=$('v13UncStatus'),mode=last.mode,runner=M.uncertaintyRunner(last,200,13);btn.disabled=true;
 const step=()=>{
  if(token!==runId){btn.disabled=false;return} // inputs changed: drop this run
  const finished=runner.step(10);status.textContent=runner.done+' of '+runner.draws;
  if(!finished)return setTimeout(step,0);
  const u=runner.result();
  $('v13Unc').innerHTML='<thead><tr><th scope="col">Strategy</th><th scope="col">Low (P10)</th><th scope="col">Median</th><th scope="col">High (P90)</th><th scope="col">Lowest in</th></tr></thead><tbody>'+u.rows.map(x=>'<tr><td>'+esc(x.label)+'</td><td>'+val(x.p10,mode)+'</td><td>'+val(x.p50,mode)+'</td><td>'+val(x.p90,mode)+'</td><td>'+nf(x.probBest*100)+'% of draws</td></tr>').join('')+'</tbody>';
  const opt=u.rows.find(x=>x.key==='optimal');
  let note='The best plan beat running to the derate limit in '+nf(u.beatRunToLimit*100)+'% of draws and was the lowest of all strategies in '+nf(opt.probBest*100)+'%.';
  if(u.lostDraws&&u.drivers.length)note+=' In the '+u.lostDraws+' draws where another strategy was lower, the values that differed most were: '+u.drivers.map(d=>d.direction+' '+d.label.charAt(0).toLowerCase()+d.label.slice(1)).join('; ')+'.';
  $('v13UncNote').textContent=note;
  status.textContent='Done · '+runner.draws+' draws';btn.disabled=false;window.rex13.lastUnc=u;
 };
 step();
}
function schedule(){clearTimeout(timer);runId++;timer=setTimeout(compute,150)}
root.addEventListener('input',e=>{if(e.target.closest('.v13mapctl'))return;const k=e.target.id?.slice(4);if(FROM_SETUP[k]){e.target.dataset.dirty='1';$(e.target.id+'_s').hidden=true}schedule()});
root.addEventListener('change',e=>{if(e.target.closest('.v13mapctl')){if(last)map(last);return}schedule()});
$('v13UncBtn').onclick=uncertainty;
// Diesel price and CO2e factor follow Setup until you change them here.
function fromSetup(){
 for(const [k,src] of Object.entries(FROM_SETUP)){const n=$('v13_'+k),v=parseFloat($(src)?.value),tag=$('v13_'+k+'_s');
  if(!n||n.dataset.dirty){if(tag)tag.hidden=true;continue}
  if(Number.isFinite(v)&&v>0){n.value=v;if(tag)tag.hidden=false}else if(tag)tag.hidden=true}
}
$('v13Reset').onclick=()=>{for(const k of keys){const n=$('v13_'+k);if(!n)continue;delete n.dataset.dirty;if(yesNo(k))n.checked=!!M.INFO[k].value;else n.value=M.INFO[k].value}fromSetup();compute()};
// For the decision report and the digital-twin export.
function exportPlan(){
 if(!last)return null;const b=last.strategies[0],now=last.now.filter(o=>o.feasible).sort((a,c)=>a.total-c.total)[0];
 return{schema:'rex-life-policy-v1',model:M.version,mode:last.mode,state:last.state,decision:now.action,plan:b.path.map(p=>({engineHours:p.t,actions:p.probs})),
  strategies:last.strategies.map(s=>({key:s.key,label:s.label,objective:s.tot.objective,companyEur:s.tot.eur,co2Kg:s.tot.co2,extraFuelL:s.tot.fuelL,derateH:s.tot.derateH,parts:s.tot.parts})),
  parameters:last.P};
}
function reportNode(){
 if(!last)return null;const n=document.createElement('section');
 n.innerHTML='<h2>Life policy</h2>'+$('v13Answer').innerHTML.replace(/ id="[^"]*"/g,'')+'<h3>Strategies</h3>'+$('v13Strat').outerHTML.replace(/ id="[^"]*"/g,'')+'<h3>What each total is made of</h3>'+$('v13Parts').outerHTML.replace(/ id="[^"]*"/g,'');
 return n;
}
Object.assign(window.rex13,{refresh:()=>{fromSetup();compute()},compute,exportPlan,reportNode,ready:()=>ready});
// Twin export: add the plan when there is one.
window.rexLifePolicyExport=doc=>{const p=part()==='DPF'?exportPlan():null;if(p&&doc)doc.lifePolicy=p;return doc};
})();
