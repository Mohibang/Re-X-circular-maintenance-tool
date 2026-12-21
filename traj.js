// RE-X 14: "Inspection and trajectory" page for every component, on trajmodel.js.
// An inspection can happen at any engine hour; the page shows the best Re-X option now,
// the plan after it, and how cumulative CO2e, cost and extra fuel run for each strategy.
(()=>{
const T=window.rexTraj;if(!T)return;
const $=id=>document.getElementById(id),root=$('trajSection');if(!root)return;
const nf=(n,d=0)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:d,minimumFractionDigits:d}).format(n);
const eur=n=>(n<0?'−€':'€')+nf(Math.abs(n));
const kg=n=>Math.abs(n)>=10000?nf(n/1000,1)+' t':nf(n)+' kg';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const I=a=>window.rexIcons?window.rexIcons.icon(a):'';
const SHORT=T.SHORT,FROM_SETUP={fuelPrice:'p2',co2PerL:'p3'};
const SERIES=[['best','tr-best'],['continue','tr-cont'],['repair','tr-rep'],['refurb','tr-ref'],['reman','tr-rem'],['replace','tr-new'],['thesis','tr-th']];
const MEASURES=[['co2','Cumulative incremental CO₂e','kg CO₂e'],['eur','Cumulative cost','€'],['litres','Cumulative extra fuel','L'],['pen','Extra fuel in each block','% of normal fuel']];
const ROWS=[['remaining','Hours left in the plan'],['restoration','Residual after a service (× the value set)'],['newCo2','Footprint of a new part (× the value set)'],['prodValue','Value of one machine hour (€)']];
const SRC={DPF:'Thesis model, DPF_CBM workbook (DPF_INPUTS). Prices from the DPF life policy page.',CAC:'Thesis model, CAC_CBM workbook (CAC_INPUTS).',EGR:'Thesis model, EGR_CBM workbook (EGR_INPUTS).',SCR:'Thesis model, SCR_CBM workbook (SCR_INPUTS).'};
const part=()=>{const c=$('component');return c&&T.PARTS[c.value]?c.value:'DPF'};
const over={};            // your changes to component values, per component
const KEEP=['trT0','trP','trR','trNrep','trNref','trNrem','trSref','trSrem'],held={};   // inputs at the check, per component
let last=null,timer=0,shown='',shownSet='';

const fld=(id,label,unit,val,extra='')=>'<label for="'+id+'">'+label+'<span class="v13inp"><input type="number" step="any" id="'+id+'" value="'+val+'"'+extra+'>'+(unit?'<small>'+unit+'</small>':'')+'</span></label>';
root.innerHTML='<h2 id="trHead"><span id="trHeadT">Inspection and trajectory</span></h2>'+
 '<p class="sub">Whenever a part is checked, at a planned service, after an interval or at any other time, it has degraded since its last restoration. This page finds the best Re-X option at that check and the best plan after it, counting the extra fuel each option avoids against its own service footprint and cost, and shows how each strategy builds up CO₂e, cost and extra fuel over the hours left.</p>'+
 '<section class="v13answer" id="trAnswer" aria-labelledby="trAnsHead"></section><p class="v13sr" role="status" id="trStatus"></p>'+
 '<div class="trin"><fieldset><legend>At this check</legend><div class="grid">'+
  fld('trT0','Engine hours now','h',3000,' min="0"')+fld('trP','Extra fuel now','% of normal fuel',20,' min="0"')+
  fld('trR','Extra fuel right after the last service','% of normal fuel',0,' min="0"')+
 '</div><div id="trGauge" class="v13gauge"></div>'+
 '<details class="fold" id="trHist"><summary>Service history (for the service rules)</summary><div class="grid">'+
  fld('trNrep','Repairs so far','',0,' min="0" step="1"')+fld('trNref','Refurbishments so far','',0,' min="0" step="1"')+fld('trNrem','Remanufactures so far','',0,' min="0" step="1"')+
  fld('trSref','Hours since the last refurbishment (or since new)','h','',' min="0" placeholder="since new"')+fld('trSrem','Hours since the last remanufacture (or since new)','h','',' min="0" placeholder="since new"')+
 '</div></details></fieldset>'+
 '<fieldset><legend>Plan</legend><div class="grid">'+
  fld('trH','Plan to engine hour','h',10000,' min="0"')+fld('trI','Next checks every','h',1500,' min="250" step="250"')+
  '<label for="trObj">Decide on<select id="trObj"><option value="social">Total cost, including carbon (€)</option><option value="company">Company cost only (€)</option><option value="co2">CO₂e only (kg)</option></select></label>'+
  '<label for="trSet">Values<select id="trSet"><option value="thesis|thesis">Thesis workbooks</option><option value="thesis|research" selected>Thesis wear, researched footprints</option><option value="research|research">Research update: gradual wear and footprints</option></select></label>'+
  '<label for="trCase">Restoration quality<select id="trCase"><option value="low">Good (low residual)</option><option value="central" selected>Typical</option><option value="high">Poor (high residual)</option></select></label>'+
  fld('trFuel','Diesel price','€/L',1.5,' min="0"').replace('</label>',' <small class="v13sync" id="trFuel_s">From Setup</small></label>')+
  fld('trCarbon','Carbon value','€/t CO₂e',122,' min="0"')+fld('trProd','Value of one machine hour','€/h',100,' min="0"')+
 '</div><label class="v13check"><input type="checkbox" id="trAllowNew" checked> Replacement with a new part can be part of the plan</label>'+
 '<label class="v13check"><input type="checkbox" id="trRules" checked> Apply the service rules (limits on how often each option can be used)</label></fieldset>'+
 '<details class="fold" id="trVals"><summary>Component values and sources</summary><div id="trValsBody"></div><div class="actions"><button type="button" id="trReset">Restore thesis values</button></div></details></div>'+
 '<div class="trout"><h3 id="trNowH">Choice now</h3><div id="trNow" class="v13cards" role="list" aria-labelledby="trNowH"></div>'+
 '<figure class="v13fig"><figcaption><span id="trChartH">Trajectory</span><select id="trMeasure" aria-label="Chart measure">'+MEASURES.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></figcaption><div id="trChart"></div><p class="chartdesc v13sr" id="trChartDesc"></p></figure>'+
 '<h3 id="trStratH">Strategies over the plan</h3><div class="scroll"><table id="trStrat" aria-labelledby="trStratH"></table></div>'+
 '<h3 id="trMapH">When does a circular option win?</h3><p class="sub">The best option at this check for each level of extra fuel now (columns) and a second condition (rows), with everything else as set above. A part checked earlier or later in its degradation, a better or poorer service, a heavier new-part footprint or a dearer machine hour each move the line between keeping it running, a circular option and a new part.</p>'+
 '<div class="grid v13mapctl"><label for="trRows">Rows<select id="trRows">'+ROWS.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label><label for="trMapObj">Decide on<select id="trMapObj"><option value="">As in the plan</option><option value="co2">CO₂e only</option><option value="company">Company cost only</option><option value="social">Total cost with carbon</option></select></label></div>'+
 '<div class="scroll"><table id="trMap" class="v13map" aria-labelledby="trMapH"></table></div><p class="v13legend" id="trLegend"></p><p id="trThresh" class="trthresh"></p>'+
 '<details class="fold"><summary>How the trajectory works</summary>'+
 '<p>Values: the thesis workbooks use maximum penalties from severe faults (a disconnected hose, a blocked filter), which make almost any service pay back within a block. The research update uses gradual-wear values from the RE-X research reports, at which money and the residual left by each service decide more. Footprints for new parts come from published LCAs where they exist.</p><p>Extra fuel is a share of the machine’s normal fuel use (120 kW at 52% load and 208 g/kWh: about 15.5 L/h). After a restoration it stays at the residual the service leaves, then from the onset hour it rises in a straight line to the maximum (thesis law). The extra fuel you enter now sets how far along that line the part is.</p>'+
 '<p>The plan is valued in blocks of 250 h. At this check and at every later check the options are keep running, repair, refurbish, remanufacture or replace. Each costs its price, its downtime at your machine-hour value and its service footprint, and leaves its residual. The best plan is found over every later check at once, so a choice now accounts for what it makes possible later. The one-interval rule is the thesis method: at each check, the option with the lowest CO₂e over the next interval only.</p>'+
 '<p>The fixed strategies use one option at every check without the service rules, as in the thesis. CO₂e is well-to-wheel diesel (3.24 kg/L) plus each service footprint. Costs are not discounted, so the cumulative curves add up directly.</p></details></div>';

// ---------- component values
const VAL=[['pmax','Maximum extra fuel','% of normal fuel',100],['onset','Extra fuel starts rising after','h',1],['full','Maximum reached after','h',1]];
const OPTS=['repair','refurb','reman','replace'];
const preset=()=>{const [wear,footprints]=($('trSet')?.value||'thesis|research').split('|');return{wear,footprints}};
const okey=p=>p+'|'+$('trSet').value;
function compOf(p){const base=JSON.parse(JSON.stringify(T.settings(Object.assign({part:p},preset())).c)),o=over[okey(p)]||{};
 for(const k of ['pmax','onset','full'])if(o[k]!=null)base[k]=o[k];
 for(const g of ['co2','cost','down'])for(const a of OPTS)if(o[g+'_'+a]!=null)base[g][a]=o[g+'_'+a];
 for(const a of ['repair','refurb','reman']){for(let i=0;i<3;i++)if(o['r_'+a+i]!=null)base.resid[a][i]=o['r_'+a+i];
  for(const r of ['cap','gap','trigger'])if(o['rule_'+a+'_'+r]!=null)base.rules[a][r]=o['rule_'+a+'_'+r]}
 return base}
function valsHtml(p){
 const c=compOf(p),n=c.names,LAB={r:'Residual',co2:'Footprint',cost:'Price',down:'Downtime',rule:'Rule'},inp=(k,v,step,lab)=>'<input type="number" step="'+(step||'any')+'" min="0" data-k="'+k+'" value="'+(+v.toPrecision(3))+'" aria-label="'+esc(lab||k)+'">';
 const ps=preset(),wearSrc=ps.wear==='research'?'Wear: '+T.WEAR.research[p].src+'.':'Wear: '+SRC[p]+' The maximum follows the severe-fault cases of Huang et al. 2019 used in the thesis.',fpSrc=ps.footprints==='research'?'<ul class="trsrc">'+OPTS.map(a=>'<li><strong>'+esc(n[a])+'</strong>: '+esc(T.FOOTPRINT_SOURCES[p][a])+'</li>').join('')+'</ul>':'<p class="v13src">Footprints: thesis workbooks.</p>';
 return '<p class="v13src">'+esc(wearSrc)+' Penalties are a share of normal fuel use. Prices and downtime are your settings.</p>'+
  '<div class="grid">'+VAL.map(([k,l,u,f])=>'<label>'+l+'<span class="v13inp">'+inp(k,c[k]*f,null,l)+'<small>'+u+'</small></span></label>').join('')+'</div>'+
  '<div class="scroll"><table class="trvals"><thead><tr><th scope="col">Option</th><th scope="col">Residual: good / typical / poor (% of normal fuel)</th><th scope="col">Footprint (kg CO₂e)</th><th scope="col">Price (€)</th><th scope="col">Downtime (h)</th><th scope="col">Rule: at most / min. hours apart / only above (% of max)</th></tr></thead><tbody>'+
  OPTS.map(a=>{const L=x=>n[a]+': '+x;return '<tr><th scope="row">'+I(a)+' '+esc(n[a])+'</th><td class="trtrip">'+(a==='replace'?'0':[0,1,2].map(i=>inp('r_'+a+i,c.resid[a][i]*100,null,L('residual, '+['good','typical','poor'][i]+' (%)'))).join(''))+'</td><td>'+inp('co2_'+a,c.co2[a],null,L('footprint (kg CO₂e)'))+'</td><td>'+inp('cost_'+a,c.cost[a],null,L('price (€)'))+'</td><td>'+inp('down_'+a,c.down[a],null,L('downtime (h)'))+'</td>'+
   '<td class="trtrip">'+(a==='replace'?'none':inp('rule_'+a+'_cap',Math.min(c.rules[a].cap,99),'1',L('at most this many times'))+inp('rule_'+a+'_gap',c.rules[a].gap,'250',L('minimum hours apart'))+inp('rule_'+a+'_trigger',c.rules[a].trigger*100,null,L('only above this share of the maximum (%)')))+'</td></tr>'}).join('')+
  '</tbody></table></div><h4 class="trsrch">Footprint sources</h4>'+fpSrc;
}
function readVal(e){
 const k=e.target.dataset.k;if(!k)return false;const p=part(),v=parseFloat(e.target.value);if(!Number.isFinite(v)||v<0)return true;
 const K=okey(p);over[K]=over[K]||{};let x=v;if(k==='pmax'||k.startsWith('r_')||k.endsWith('_trigger'))x=v/100;over[K][k]=x;return true;
}

// ---------- inputs
const num=(id,d)=>{const v=parseFloat($(id).value);return Number.isFinite(v)?v:d};
function opts(){
 const p=part(),c=compOf(p),t0=Math.max(0,num('trT0',0)),allow=['continue','repair','refurb','reman'];if($('trAllowNew').checked)allow.push('replace');
 const sref=$('trSref').value===''?undefined:num('trSref'),srem=$('trSrem').value===''?undefined:num('trSrem');
 return{part:p,component:{pmax:c.pmax,onset:c.onset,full:c.full,resid:c.resid,co2:c.co2,cost:c.cost,down:c.down,rules:c.rules},
  t0,pNow:Math.max(0,num('trP',0))/100,pAfter:Math.max(0,num('trR',0))/100,horizon:Math.max(t0+250,num('trH',10000)),interval:Math.max(250,num('trI',1500)),
  objective:$('trObj').value,case:$('trCase').value,...preset(),rules:$('trRules').checked,allow,fuelPrice:num('trFuel',1.5),carbonPrice:num('trCarbon',122),prodValue:num('trProd',100),
  counts:{repair:num('trNrep',0),refurb:num('trNref',0),reman:num('trNrem',0)},sinceRefurb:sref,sinceReman:srem,machine:{co2PerL:parseFloat($('p3')?.value)||3.24}};
}
function problems(o,c){
 const out=[];
 if(c.full<=c.onset)out.push('Maximum reached after must be later than the onset.');
 if(o.pNow>c.pmax+1e-9)out.push('Extra fuel now is above this part’s maximum of '+nf(c.pmax*100,1)+'%.');
 if(o.pAfter>o.pNow+1e-9)out.push('Extra fuel right after the last service is above the extra fuel now; it is used as the current value.');
 if(o.horizon<=o.t0)out.push('Plan to engine hour must be after engine hours now.');
 return out;
}

// ---------- drawing
function gauge(o,c){
 const box=$('trGauge'),W=Math.max(300,Math.round(box.clientWidth||600)),H=78,pl=10,pr=10,y=28,h=16,top=c.pmax*100,X=v=>pl+Math.min(Math.max(v,0),top)/top*(W-pl-pr);
 const p=Math.min(o.pNow,c.pmax)*100,R=Math.min(o.pAfter,o.pNow)*100,trig=o.rules?[['refurb',c.rules.refurb.trigger*top],['reman',c.rules.reman.trigger*top]].filter(([,v])=>v>0&&v<top):[];
 const zone=p>=0.6*top?'bad':p>=0.35*top?'warn':p>=0.15*top?'near':'ok';
 let s='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" class="v13gsvg" role="img" aria-label="Extra fuel now '+nf(p,1)+'% of normal fuel, of a maximum '+nf(top,1)+'%.">'+
  '<rect class="gtrack" x="'+pl+'" y="'+y+'" width="'+(W-pl-pr)+'" height="'+h+'" rx="8"/>'+(p>0?'<rect class="gfill g-'+zone+'" x="'+pl+'" y="'+y+'" width="'+(X(p)-pl)+'" height="'+h+'" rx="8"/>':'')+
  (R>0?'<rect class="gbaked" x="'+pl+'" y="'+y+'" width="'+(X(R)-pl)+'" height="'+h+'" rx="8"/>':'')+
  trig.map(([a,v],i)=>'<line class="gt" x1="'+X(v)+'" x2="'+X(v)+'" y1="'+(y-5)+'" y2="'+(y+h+5)+'"/><text class="gl" x="'+(X(v)+(i?4:-4))+'" y="'+(y+h+19)+'" text-anchor="'+(i?'start':'end')+'">'+(a==='refurb'?'Refurbish allowed':'Remanufacture allowed')+' →</text>').join('')+
  '<circle class="gdot g-'+zone+'" cx="'+X(p)+'" cy="'+(y+h/2)+'" r="8"/><text class="gv" x="'+Math.min(Math.max(X(p),46),W-46)+'" y="'+(y-9)+'" text-anchor="middle">Now '+nf(p,1)+'%</text>'+
  '<text class="gl" x="'+(W-pr)+'" y="'+(y-9)+'" text-anchor="end">Max '+nf(top,1)+'%</text></svg>';
 box.innerHTML=s;
}
function timeline(res){
 return '<ol class="v13tl" aria-hidden="true">'+res.plan.map((e,n)=>'<li class="a-'+e.action+(n?'':' now')+'"><span class="v13tlh">'+(n?nf(e.t)+' h':'Now')+'</span>'+I(e.action)+'<span class="v13tla">'+SHORT[e.action]+'</span></li>').join('')+'</ol>';
}
function render(res,o){
 const S=res.S,c=S.c,obj=o.objective,best=res.strategies[0],cont=res.strategies[1],choice=res.now.find(n=>n.action===res.choice);
 const ok=res.now.filter(n=>n.feasible).sort((a,b)=>a.total-b.total),valFmt=v=>obj==='co2'?kg(v):eur(v);
 const sv=res.savings,left=S.horizon-S.t0,acts=res.plan.filter((e,i)=>i&&e.action!=='continue').map(e=>(e.action==='replace'?'new part':SHORT[e.action].toLowerCase())+' at '+nf(e.t)+' h');
 const pay=res.choice!=='continue'?' It pays back its footprint in '+(res.payback.co2==null?'more than the plan':nf(res.payback.co2)+' h')+' and its cost in '+(res.payback.eur==null?'more than the hours left':nf(res.payback.eur)+' h')+'.':'';
 const vsNew=res.choice==='replace'?'':' Against fitting a new part now, the plan '+(sv.vsReplace.co2>=0?'saves '+kg(sv.vsReplace.co2):'emits '+kg(-sv.vsReplace.co2)+' more')+' and '+(sv.vsReplace.eur>=0?'saves '+eur(sv.vsReplace.eur):'costs '+eur(-sv.vsReplace.eur)+' more')+'.';
 $('trAnswer').innerHTML='<p class="v13kicker">At '+nf(S.t0)+' h · extra fuel '+nf(S.pNow*100,1)+'% of normal</p><strong id="trAnsHead">'+esc(choice.name)+'</strong>'+timeline(res)+
  '<p class="v13sr">'+(acts.length?'Then: '+esc(acts.join(', '))+'.':'Then keep running to the end of the plan.')+'</p>'+
  '<p>Over the '+nf(left)+' h left, against keeping it running the best plan saves '+kg(sv.vsContinue.co2)+' CO₂e, '+nf(sv.vsContinue.litres)+' L of diesel and '+(sv.vsContinue.eur>=0?eur(sv.vsContinue.eur):'costs '+eur(-sv.vsContinue.eur)+' more')+'.'+vsNew+pay+'</p>';
 $('trStatus').textContent='At '+nf(S.t0)+' h: '+choice.name+'. Saves '+kg(sv.vsContinue.co2)+' CO₂e against keeping it running.';
 $('trNow').innerHTML=res.now.map(n=>'<div role="listitem" class="v13card a-'+n.action+(n.action===res.choice?' best':'')+(n.feasible&&(n.action!=='replace'||o.allow.includes('replace'))?'':' off')+'">'+I(n.action)+'<span class="v13cn">'+esc(n.name)+'</span>'+
  (n.feasible?'<strong>'+valFmt(n.total)+'</strong><span class="v13cd">'+(n.action===res.choice?'Best now':'+'+valFmt(n.total-choice.total))+'</span>':'<span class="v13cd">Not allowed now by the service rules</span>')+'<span class="v13sr">Total over the plan, this option now and the best plan after it</span></div>').join('');
 const cnt=s=>Object.entries(s.counts).filter(([,v])=>v).map(([a,v])=>v+' '+(a==='replace'?'new':SHORT[a].toLowerCase())).join(', ')||'none';
 $('trStrat').innerHTML='<thead><tr><th scope="col">Strategy</th><th scope="col">Incremental CO₂e</th><th scope="col">of which services</th><th scope="col">Extra fuel</th><th scope="col">Company cost</th><th scope="col">With carbon</th><th scope="col">Services</th></tr></thead><tbody>'+
  res.strategies.map(s=>'<tr'+(s.key==='best'?' class="best"':'')+'><td><i class="trk '+SERIES.find(x=>x[0]===s.key)[1]+'" aria-hidden="true"></i>'+esc(s.label)+'</td><td>'+kg(s.tot.co2)+'</td><td>'+nf(s.tot.co2Svc)+' kg</td><td>'+nf(s.tot.litres)+' L</td><td>'+eur(s.tot.eur)+'</td><td>'+eur(s.tot.social)+'</td><td>'+cnt(s)+'</td></tr>').join('')+'</tbody>';
 chart(res);
}
function chart(res){
 const box=$('trChart'),m=$('trMeasure').value,[,title,unit]=MEASURES.find(x=>x[0]===m),W=Math.max(320,Math.round(box.clientWidth||1000)),small=W<560,H=small?280:360,pl=small?52:68,pr=14,pt=14,pb=50;
 const S=res.S,get=p=>m==='pen'?p.pen*100:p[m],all=res.strategies.flatMap(s=>s.series.map(get)),raw=Math.max(1e-9,...all),mag=Math.pow(10,Math.floor(Math.log10(raw/4))),stp=[1,2,2.5,5,10].map(f=>f*mag).find(s=>s*4>=raw)||10*mag,ymax=stp*4,t0=S.t0,tEnd=S.horizon;
 const X=t=>pl+(t-t0)/(tEnd-t0)*(W-pl-pr),Y=v=>H-pb-v/ymax*(H-pt-pb);
 const tick=v=>m==='pen'?nf(v,v<10?1:0)+'%':m==='eur'?(v>=10000?'€'+nf(v/1000,v%1000?1:0)+'k':'€'+nf(v)):v>=10000?nf(v/1000,v%1000?1:0)+'k':nf(v);
 let g='';for(let i=0;i<=4;i++){const v=ymax*i/4;g+='<line class="mk" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text class="tk" x="'+(pl-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+tick(v)+'</text>'}
 const step=Math.max(S.interval,Math.ceil((tEnd-t0)/(small?4:8)/S.interval)*S.interval);
 for(let t=t0;t<tEnd-1;t+=step){g+='<line class="mk trck" x1="'+X(t)+'" x2="'+X(t)+'" y1="'+pt+'" y2="'+(H-pb)+'"/>';if(X(tEnd)-X(t)>50)g+='<text class="tk" x="'+X(t)+'" y="'+(H-pb+16)+'" text-anchor="'+(t===t0?'start':'middle')+'">'+nf(t)+'</text>'}
 g+='<text class="tk" x="'+X(tEnd)+'" y="'+(H-pb+16)+'" text-anchor="end">'+nf(tEnd)+'</text><text class="tk" x="'+((pl+W-pr)/2)+'" y="'+(H-4)+'" text-anchor="middle">Engine hours · '+esc(unit)+'</text>';
 const order=['continue','repair','refurb','reman','replace','thesis','best'];
 const lines=order.map(k=>{const s=res.strategies.find(x=>x.key===k),cls=SERIES.find(x=>x[0]===k)[1];let d='M'+X(t0).toFixed(1)+' '+Y(m==='pen'?get(s.series[0]):0).toFixed(1);
  s.series.forEach((p,i)=>{const tStart=i?s.series[i-1].t:t0;d+=m==='pen'?'L'+X(tStart).toFixed(1)+' '+Y(get(p)).toFixed(1)+'L'+X(p.t).toFixed(1)+' '+Y(get(p)).toFixed(1):'L'+X(p.t).toFixed(1)+' '+Y(get(p)).toFixed(1)});
  return '<path class="trl '+cls+'" fill="none" d="'+d+'"/>'}).join('');
 box.innerHTML='<svg class="chart trchart" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-labelledby="trChartDesc">'+g+'<line class="ax" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+(H-pb)+'" y2="'+(H-pb)+'"/>'+lines+'</svg>'+
  '<p class="v13keys trkeys">'+SERIES.map(([k,cls])=>'<span><i class="trk '+cls+'" aria-hidden="true"></i>'+esc(res.strategies.find(x=>x.key===k).label)+'</span>').join('')+'</p>';
 $('trChartDesc').textContent=title+' from '+nf(t0)+' to '+nf(tEnd)+' h. At the end: '+res.strategies.map(s=>s.label+' '+tick(get(s.series[s.series.length-1]))).join('; ')+'.';
}
let mapTimer=0;
function drawMap(o){
 clearTimeout(mapTimer);mapTimer=setTimeout(()=>{
  const kind=$('trRows').value,obj=$('trMapObj').value||o.objective,m=T.map(o,kind,obj),c=compOf(o.part);
  const rowLab=r=>kind==='remaining'?nf(r)+' h':kind==='prodValue'?'€'+nf(r):'× '+nf(r,r<1?2:0);
  $('trMap').innerHTML='<thead><tr><th scope="col">'+esc(ROWS.find(x=>x[0]===kind)[1].replace(/ \(.*\)$/,''))+'</th>'+m.cols.map(p=>'<th scope="col">'+nf(p*100,1)+'%</th>').join('')+'</tr></thead><tbody>'+
   m.rows.map((r,i)=>'<tr><th scope="row">'+rowLab(r)+'</th>'+m.grid[i].map(a=>'<td class="a-'+a+'" title="'+esc(a==='continue'?'Keep running':c.names[a])+'">'+SHORT[a]+'</td>').join('')+'</tr>').join('')+'</tbody>';
  $('trLegend').innerHTML='<span>Columns: extra fuel now, % of normal fuel.</span>'+T.ACTIONS.map(a=>'<span><i class="a-'+a+'" aria-hidden="true"></i>'+SHORT[a]+' = '+esc(a==='continue'?'Keep running':c.names[a])+'</span>').join('');
  const th=T.threshold(Object.assign({},o));
  const say=(x,what)=>x?what+' once extra fuel reaches '+nf(x.pNow*100,1)+'% ('+(x.action==='replace'?'a new part':c.names[x.action].toLowerCase())+')':what+' at no level of extra fuel';
  $('trThresh').textContent='With these settings, acting now beats keeping the part running '+say(th.co2,'on CO₂e')+', and '+say(th.company,'on company cost')+'.';
 },120);
}

// ---------- compute
function compute(){
 const p=part(),c=compOf(p);
 if(shown!==p||shownSet!==$('trSet').value){shownSet=$('trSet').value;
  if(shown!==p){if(shown){held[shown]={};KEEP.forEach(id=>held[shown][id]=$(id).value)}
  const h=held[p];KEEP.forEach(id=>{if(h)$(id).value=h[id];else if(id==='trP')$(id).value=String(+(c.pmax*50).toFixed(2));else if(id==='trR')$(id).value='0'})}
  else if(num('trP',0)>c.pmax*100)$('trP').value=String(+(c.pmax*50).toFixed(2));
  shown=p;$('trValsBody').innerHTML=valsHtml(p);$('trHeadT').textContent='Inspection and trajectory · '+T.PARTS[p].name;$('trP').max=String(+(c.pmax*100).toFixed(4));$('trR').max=$('trP').max}
 const o=opts();gauge(o,c);
 const bad=problems(o,c),hard=bad.filter(b=>!/used as the current value/.test(b));
 if(hard.length){$('trAnswer').innerHTML='<p class="v13kicker">Plan on hold</p><strong id="trAnsHead">Check '+(hard.length===1?'one value':hard.length+' values')+'</strong><p>'+hard.map(esc).join(' ')+'</p>';$('trStatus').textContent='Plan on hold: '+hard.join(' ');last=null;window.rexTraj.last=null;return}
 last=T.run(o);window.rexTraj.last=last;render(last,o);drawMap(o);
}
function schedule(){clearTimeout(timer);timer=setTimeout(compute,120)}
root.addEventListener('input',e=>{if(e.target.closest('.v13mapctl')||e.target.id==='trMeasure')return;if(e.target.id==='trFuel'){e.target.dataset.dirty='1';$('trFuel_s').hidden=true}readVal(e);schedule()});
root.addEventListener('change',e=>{if(e.target.id==='trMeasure'){if(last)chart(last);return}if(e.target.closest('.v13mapctl')){if(last)drawMap(opts());return}schedule()});
$('trReset').onclick=()=>{delete over[okey(part())];shown='';compute()};
function fromSetup(){const n=$('trFuel'),v=parseFloat($('p2')?.value);if(n.dataset.dirty){$('trFuel_s').hidden=true;return}if(Number.isFinite(v)&&v>0){n.value=v;$('trFuel_s').hidden=false}else $('trFuel_s').hidden=true}
// Follow the selected component while the page is open.
function watch(){const prev=window.afterDraw;window.afterDraw=(...a)=>{prev?.(...a);if(!root.hidden&&shown&&shown!==part()){compute();window.rex13?.refresh?.()}}}
if(document.readyState==='complete')watch();else window.addEventListener('load',watch);
Object.assign(window.rexTraj,{refresh:()=>{fromSetup();compute()},compute,exportPlan:()=>last&&{schema:'rex-trajectory-v1',model:T.VERSION,component:last.S.part,engineHours:last.S.t0,extraFuelNow:last.S.pNow,decision:last.choice,plan:last.plan,
 strategies:last.strategies.map(s=>({key:s.key,label:s.label,co2Kg:s.tot.co2,serviceCo2Kg:s.tot.co2Svc,extraFuelL:s.tot.litres,companyEur:s.tot.eur,withCarbonEur:s.tot.social,counts:s.counts})),savings:last.savings,payback:last.payback}});
})();
