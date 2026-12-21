// Tests for the RE-X 13 DPF life policy. Run: npm test
const fs=require('fs'),path=require('path');
const M=require('../dpfmodel.js');
let fails=0;const check=(name,ok,info='')=>{console.log((ok?'PASS ':'FAIL ')+name+(info!==''?'  ['+info+']':''));if(!ok)fails++};
const near=(a,b,t)=>Math.abs(a-b)<=t;

// 1. Numerics
check('gamma CDF matches the exponential case',near(M.gammaCdf(1,1,1),1-Math.exp(-1),1e-10),M.gammaCdf(1,1,1));
check('gamma CDF large shape near the mean',near(M.gammaCdf(11.111*0.09,11.111,0.09),0.54,0.02),M.gammaCdf(1,11.111,0.09).toFixed(3));
const qx=M.gammaQuantile(0.8,4,2);check('gamma quantile inverts the CDF',near(M.gammaCdf(qx,4,2),0.8,1e-8),qx.toFixed(4));

// 2. Calibration and penalty
const P=M.defaults(),B=M.build(P,0);
check('7 inspections over 10,000 h, the last 1,000 h',B.eps.length===7&&B.eps[6].L===1000,B.eps.map(e=>e.L).join(','));
check('mean ash reaches the limit at the ash service interval',near(B.K[0].mu+B.K[1].mu+B.K[2].mu,1,1e-9),(B.K[0].mu+B.K[1].mu+B.K[2].mu).toFixed(4));
check('ash builds faster as the engine ages',B.K[5].mu>B.K[0].mu);
check('extra fuel at the ash limit is about 1.7%',near(M.penalty(1,P),1.67,0.01),M.penalty(1,P).toFixed(3));
check('extra fuel is zero for a new filter',M.penalty(0,P)===0);
check('transition rows sum to one',B.K.every(k=>k.T.every(r=>near(r.reduce((a,b)=>a+b,0),1,1e-9))));

// 3. Optimality: the best plan is never beaten by a rule on the same model
const modes=['social','company','co2'];
for(const mode of modes){
 const r=M.run({}, {x:0,R:0,m:0,engineNow:0},mode),o=r.strategies[0].tot.objective;
 check('best plan ≤ every rule ('+mode+')',r.strategies.every(s=>o<=s.tot.objective+1e-6),r.strategies.map(s=>s.tot.objective.toFixed(0)).join(' / '));
 const best=Math.min(...r.now.filter(x=>x.feasible).map(x=>x.total));
 check('best choice now equals the plan value ('+mode+')',near(best,o,1e-6*Math.max(1,o)),best.toFixed(2)+' vs '+o.toFixed(2));
}
const rr=M.rng(7);let okDraws=0;
for(let d=0;d<15;d++){const Q=M.sample(P,rr),st={x:rr()*1.1,R:0,m:Math.floor(rr()*3),engineNow:Math.round(rr()*4000)};const r=M.run(Q,st,'social');if(r.strategies.every(s=>r.strategies[0].tot.objective<=s.tot.objective+1e-6))okDraws++}
check('best plan ≤ every rule on 15 random inputs and starting states',okDraws===15,okDraws+'/15');

// 4. Probability is conserved and limits respected
const base=M.run();
check('state probability sums to one at every inspection',base.strategies.every(s=>s.path.every(p=>near(Object.values(p.probs).reduce((a,b)=>a+b,0),1,1e-9))));
let viol=0;
for(let n=0;n<base.model.K.length;n++)for(let s=0;s<M.NX*M.NR*M.NM;s++){const st=M.decode(s),a=M.ACTIONS[base.sol.pol[n][s]];if(a==='continue'&&st.x>=P.level2/100-1e-9)viol++;if((a==='repair'||a==='refurb')&&st.m>=P.maxCleans)viol++}
check('never keeps running at the severe derate level, never cleans past the limit',viol===0,viol);
check('the best plan avoids most derate hours',base.strategies[0].tot.derateH<0.1*base.strategies.find(s=>s.key==='runToLimit').tot.derateH);
const cr=M.run({}, {x:0.6,R:0,m:0,engineNow:0},'social',{cracked:true});
check('a cracked filter can only be exchanged or replaced now',cr.now.filter(o=>o.feasible).every(o=>o.action==='reman'||o.action==='replace'));
const noReman=M.run({remanAvail:0});
check('without an exchange pool the plan never remanufactures',noReman.strategies[0].tot.counts.reman<1e-9);

// 5. Behaviour the research predicts
const co2=M.run({}, undefined,'co2'),svc=t=>Object.entries(t.counts).reduce((a,[k,v])=>a+(k==='continue'?0:v),0);
check('CO₂e-only decisions restore at nearly every inspection',svc(co2.strategies[0].tot)>=5,svc(co2.strategies[0].tot).toFixed(2));
check('CO₂e-only best plan matches the thesis one-interval rule',near(co2.strategies[0].tot.objective,co2.strategies.find(s=>s.key==='myopic').tot.objective,0.02*co2.strategies[0].tot.objective));
const cheap=M.run({fuelPrice:0,prodValue:0,faultCost:0},undefined,'company'),dear=M.run({fuelPrice:3},undefined,'company');
check('free fuel and no derate cost: fewer services than at €1.20/L',svc(cheap.strategies[0].tot)<=svc(base.strategies[0].tot)+1e-9,svc(cheap.strategies[0].tot).toFixed(2)+' vs '+svc(base.strategies[0].tot).toFixed(2));
check('dear fuel: at least as many services',svc(dear.strategies[0].tot)>=svc(M.run({},undefined,'company').strategies[0].tot)-1e-9);
const lowAsh=M.run({oilAsh:0.4});
check('low-ash oil cuts services and extra fuel',svc(lowAsh.strategies[0].tot)<svc(base.strategies[0].tot)&&lowAsh.strategies[0].tot.fuelL<base.strategies[0].tot.fuelL,svc(lowAsh.strategies[0].tot).toFixed(2));
const doc=M.actionImpact('replace',Object.assign(M.defaults(),{includeDoc:1,primaryShare:100}));
check('new filter with DOC, all newly mined metal: about 126 + 22 + 154 kg',near(doc.co2,126+0.63*34.64+4.4*35.04,0.01),doc.co2.toFixed(1));

// 6. Uncertainty
const u1=M.uncertainty(base,40,5),u2=M.uncertainty(base,40,5);
check('uncertainty is reproducible for a seed',JSON.stringify(u1)===JSON.stringify(u2));
check('best plan beats running to the limit in most draws',u1.beatRunToLimit>=0.9,u1.beatRunToLimit);
check('quantiles ordered',u1.rows.every(r=>r.p10<=r.p50&&r.p50<=r.p90));

// 6b. v13.1 fixes in the model
const rr2=M.rng(3),Pd=M.defaults();let edge={refurbRho:0,faultPenalty:0,regenMult:0,serviceLimitH:0},co2v=0;
for(let i=0;i<2000;i++){const Q=M.sample(Pd,rr2);for(const k in edge){const [lo,hi]=M.INFO[k].range;if(Q[k]===lo||Q[k]===hi)edge[k]++}if(Q.co2PerL!==Pd.co2PerL)co2v++}
check('uncertainty draws never pile up on a range edge',Object.values(edge).every(v=>v<20),JSON.stringify(edge));
check('the CO₂e factor is a scope choice, not varied',co2v===0);
const pr=M.problems(Object.assign(M.defaults(),{maxCleans:5,refurbRho:150,level1:120,level2:110}));
check('limits catch too many cleanings, recovery over 100% and swapped derate levels',['maxCleans','refurbRho','level2'].every(k=>pr.some(e=>e.key===k)),pr.map(e=>e.key).join(','));
const capped=M.run({maxCleans:5});let over=0;
for(let n=0;n<capped.model.K.length;n++)for(let s2=0;s2<M.NX*M.NR*M.NM;s2++){const st=M.decode(s2);if(st.m>=3&&['repair','refurb'].includes(M.ACTIONS[capped.sol.pol[n][s2]]))over++}
check('the model itself never cleans past three, even if asked',over===0,over);
check('cost parts add up to each total',base.strategies.every(x=>{const p=x.tot.parts;return near(p.fuel+p.services+p.output+p.carbon+p.nox+p.end,x.tot.objective,1e-6*Math.max(1,x.tot.objective))}));
const ur=M.uncertaintyRunner(base,60,9);ur.step(25);const mid=ur.done;ur.step(100);
check('uncertainty runs in steps',mid===25&&ur.done===60);
const ures=ur.result();
check('reasons for losing draws are computed, not stated',ures.lostDraws===0||Array.isArray(ures.drivers),JSON.stringify(ures.drivers.map(d=>d.key)));
check('fault chance is labelled per 1,500 h',/per 1,500 h/.test(M.INFO.faultP.label));

// 7. Styles: chart series keep their colours in the dark theme
const css13=fs.readFileSync(path.join(__dirname,'..','lifeplan.css'),'utf8');
check('dark theme keeps chart series colours',/html\.dark #v13Section svg\.chart path\.s1\{stroke:var\(--series-1\)\}/.test(css13));
check('no illustrative wording shown in labels',['operator.js','extensions.js','audit.js','life.js','pilot.js'].every(f=>{const t=fs.readFileSync(path.join(__dirname,'..',f),'utf8');return !/'[^']*[Ii]llustrative (example|growth|boundary|interaction|slope)[^']*'/.test(t)}));
check('no illustrative wording in the interface',!/[Ii]llustrative scenario ·|'Illustrative scenario'\)/.test(fs.readFileSync(path.join(__dirname,'..','workspace.js'),'utf8')+fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8').replace("penSource:'Illustrative scenario'","")));

// 8. The page
let jsdom;try{jsdom=require('jsdom')}catch(e){jsdom=require('/tmp/jsdomtest/node_modules/jsdom')}
const {JSDOM,VirtualConsole,ResourceLoader}=jsdom,dir=path.join(__dirname,'..');
class Local extends ResourceLoader{fetch(url,o){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,url.slice(17).split('?')[0])));return super.fetch(url,o)}}
const vc=new VirtualConsole(),errs=[];vc.on('jsdomError',e=>{if(!/scrollTo|scrollIntoView|Could not parse CSS/.test(e.message))errs.push(e.message)});
const dom=new JSDOM(fs.readFileSync(path.join(dir,'index.html'),'utf8'),{runScripts:'dangerously',resources:new Local(),url:'http://localhost/index.html',virtualConsole:vc,pretendToBeVisual:true,
 beforeParse(w){w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=()=>{};w.IntersectionObserver=class{observe(){}};w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},removeEventListener(){}}))}});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),wait=ms=>new Promise(r=>setTimeout(r,ms));
const click=t=>[...d.querySelectorAll('button')].find(b=>b.textContent.trim()===t)?.click();
w.addEventListener('load',()=>setTimeout(async()=>{
 check('brand says RE-X',/^RE-X$/.test(d.querySelector('.brand').textContent.trim()));
 click('Engineering');await wait(50);click('Life plan');await wait(400);
 check('life policy page shown',!$('v13Section').hidden);
 check('answer names an action now',/^NowKeep running|^Now(Air-pulse clean|Thermal clean|Remanufactured unit|New filter)/.test($('v13Answer').textContent),$('v13Answer').textContent.slice(0,40));
 check('five strategies listed',$('v13Strat').querySelectorAll('tbody tr').length===5);
 check('best strategy highlighted',$('v13Strat').querySelector('tr.best td').textContent==='Best plan');
 check('policy map has 16 ash rows and 7 inspections',$('v13Map').querySelectorAll('tbody tr').length===16&&$('v13Map').querySelectorAll('thead th').length===8);
 check('chart drawn with three series',$('v13Chart').querySelectorAll('path').length===3);
 const nums=[...d.querySelectorAll('#v13Section input[type=number]')].filter(n=>n.id.startsWith('v13_')&&M.INFO[n.id.slice(4)]);
 check('every model value shows an evidence grade',nums.every(n=>d.querySelector('label[for="'+n.id+'"] .grade')));
 check('grades are read out as words, not as a letter in the name',nums.every(n=>d.querySelector('label[for="'+n.id+'"] .grade').getAttribute('aria-hidden')==='true'&&/Evidence grade/.test($(n.id+'_g').textContent)&&n.getAttribute('aria-describedby').includes(n.id+'_g')));
 check('only a short status line is live, not the tables',!d.querySelector('#v13Section [aria-live]')&&$('v13Status').getAttribute('role')==='status'&&/^Now: /.test($('v13Status').textContent),$('v13Status').textContent);
 check('cost breakdown table with six parts',$('v13Parts').querySelectorAll('thead th').length===7&&$('v13Parts').querySelectorAll('tbody tr').length===5);
 check('headline names the driver of the gap to running to the limit',/mostly in lost output at €100 per machine hour/.test($('v13Answer').textContent));
 check('chart drawn at its real width',$('v13Chart').querySelector('svg').getAttribute('width')!==null);
 check('report and export include the plan',!!w.rex13.reportNode()&&w.rex13.exportPlan().strategies.length===5&&w.rexLifePolicyExport({}).lifePolicy?.schema==='rex-life-policy-v1');
 const before=$('v13Answer').textContent;
 const x=$('v13_x');x.value='110';x.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 check('high ash now changes the answer',$('v13Answer').textContent!==before&&!/^NowKeep running/.test($('v13Answer').textContent),$('v13Answer').textContent.slice(0,40));
 const fp=$('v13_fuelPrice');fp.value='-1';fp.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 check('invalid price is flagged and linked',fp.classList.contains('invalid')&&fp.getAttribute('aria-invalid')==='true'&&/Check one value/.test($('v13Answer').textContent)&&!$('v13Errors').hidden&&fp.getAttribute('aria-describedby').includes('v13Err_fuelPrice'));
 const mc=$('v13_maxCleans');mc.value='5';mc.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 check('too many cleanings is refused with the reason',/up to 3 cleanings/.test($('v13Errors').textContent));
 $('v13Err_maxCleans').click();check('the fix link opens the values and focuses the field',$('v13All').open&&d.activeElement===mc);
 mc.value='3';mc.dispatchEvent(new w.Event('input',{bubbles:true}));
 fp.value='1.2';fp.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 $('v13_mapM').value='3';$('v13_mapM').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);
 check('after three cleanings the map never cleans again',![...$('v13Map').querySelectorAll('td')].some(td=>/^(Air|Thermal)$/.test(td.textContent)));
 $('v13_mode').value='co2';$('v13_mode').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(400);
 check('CO₂e mode reports kilograms',/kg/.test($('v13Strat').querySelector('tbody tr td:nth-child(2)').textContent));
 $('v13_mode').value='social';$('v13_mode').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(400);
 // a run started before an input change must not write its results
 $('v13UncBtn').click();await wait(30);x.value='105';x.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(2500);
 check('a stale uncertainty run is dropped',$('v13Unc').querySelectorAll('tbody tr').length===0&&!/Done/.test($('v13UncStatus').textContent),$('v13UncStatus').textContent);
 // diesel price follows Setup until changed here
 $('v13Reset').click();await wait(300);
 const p2=$('p2'),fp2=$('v13_fuelPrice');p2.value='1.75';p2.dispatchEvent(new w.Event('input',{bubbles:true}));w.rex13.refresh();await wait(50);
 check('diesel price follows Setup',fp2.value==='1.75'&&!$('v13_fuelPrice_s').hidden);
 fp2.value='1.5';fp2.dispatchEvent(new w.Event('input',{bubbles:true}));p2.value='1.9';w.rex13.refresh();await wait(300);
 check('a price typed here is kept on the next visit',fp2.value==='1.5'&&$('v13_fuelPrice_s').hidden);
 x.value='10';x.dispatchEvent(new w.Event('input',{bubbles:true}));const bR=$('v13_R');bR.value='30';bR.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 check('baked-in ash above ash now is explained',!$('v13Raised').hidden&&/raised to/.test($('v13Raised').textContent));
 bR.value='0';bR.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 $('v13UncBtn').click();for(let i=0;i<100&&!/Done/.test($('v13UncStatus').textContent);i++)await wait(100);
 check('uncertainty note states only computed findings',!/far from the central case/.test($('v13UncNote').textContent)&&/beat running to the derate limit/.test($('v13UncNote').textContent),$('v13UncNote').textContent.slice(0,120));
 check('uncertainty table filled',$('v13Unc').querySelectorAll('tbody tr').length===5,$('v13UncStatus').textContent);
 // other component
 const cards=[...d.querySelectorAll('.parts button')];cards[1].click();await wait(200);
 click('Engineering');await wait(50);click('Life plan');await wait(300);
 check('other components show the coverage note',!$('v13Other').hidden&&$('v13Body').hidden);
 cards[0].click();await wait(200);
 // 13.2 · fewer tabs and visuals
 const tabs=()=>[...d.querySelectorAll('.steps button')].map(b=>b.textContent.replace(/^\d/,'').trim());
 click('Operator');await wait(50);const op=tabs();click('Engineering');await wait(50);const en=tabs();click('Research');await wait(50);const re=tabs();
 check('nine tabs in all',op.length+en.length+re.length===9,[op,en,re].join(' / '));
 check('engineering tabs merged',en.join('|')==='Life plan|Fuel & wear|Cost & risk|Impacts',en.join('|'));
 click('Methods');await wait(50);const rm=d.querySelector('.roadmap');
 check('roadmap shown under Methods',rm&&!rm.hidden&&rm.querySelectorAll('.roadcard').length===4&&rm.querySelectorAll('tbody tr').length===4);
 click('Engineering');await wait(50);click('Life plan');await wait(300);
 check('option cards, one best',$('v13Now').querySelectorAll('.v13card').length===5&&$('v13Now').querySelectorAll('.v13card.best').length===1);
 check('plan timeline, one step per inspection',$('v13Answer').querySelectorAll('.v13tl li').length===w.rex13.last.strategies[0].path.length);
 check('condition gauge drawn with limits',!!$('v13Gauge').querySelector('svg[role=img]')&&/Severe derate/.test($('v13Gauge').textContent));
 $('v13_m').value='2';$('v13_m').dispatchEvent(new w.Event('input',{bubbles:true}));$('v13_m').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(400);
 check('gauge shows cleanings used',$('v13Gauge').querySelectorAll('.v13dots i.on').length===2,$('v13Gauge').textContent);
 $('v13_m').value='0';$('v13_m').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(300);
 const tucked=[...d.querySelectorAll('p.sub[data-tucked]')];
 check('long help waits behind a button',tucked.length>3&&tucked.every(p=>p.hidden&&d.querySelector('[aria-controls="'+p.id+'"]')),tucked.filter(p=>!p.hidden||!d.querySelector('[aria-controls="'+p.id+'"]')).map(p=>p.id+(p.hidden?'':' shown')+': '+p.textContent.slice(0,60)).join(' | '));
 check('part cards carry icons',d.querySelectorAll('.parts button svg.rexicon').length===4);
 check('no script errors',errs.length===0,errs.slice(0,3).join(' | '));
 console.log(fails?fails+' FAILED':'All DPF tests passed');process.exit(fails?1:0);
},300));
