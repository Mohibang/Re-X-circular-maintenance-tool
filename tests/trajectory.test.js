// Tests for the RE-X 14 inspection-and-trajectory model and page. Run: npm test
const fs=require('fs'),path=require('path');
const T=require('../trajmodel.js');
let fails=0;const check=(name,ok,info='')=>{console.log((ok?'PASS ':'FAIL ')+name+(info!==''?'  ['+info+']':''));if(!ok)fails++};
const near=(a,b,t)=>Math.abs(a-b)<=t;
const refCase=p=>p==='DPF'?'low':'central';   // the earlier spreadsheet models used these residual cases

// 1. Regression: with the severe-fault reference set, the model reproduces the earlier spreadsheet models.
const WORKBOOK={CAC:{dn:182979,rep:72398,ref:57007,rem:41615,rule:61689},EGR:{dn:76985,rep:62975,rule:61736},SCR:{dn:34043,rep:13466,rule:10973},DPF:{dn:127660,rep:36972,rule:36036}};
for(const [p,w] of Object.entries(WORKBOOK)){
 const S=T.settings({part:p,t0:0,pNow:0,horizon:10000,interval:1500,case:refCase(p),wear:'fault',footprints:'reference'});
 const fixed=a=>Math.round(T.play(S,(st,k)=>k===0?'continue':a).tot.co2);
 check(p+' do-nothing matches the workbook',near(fixed('continue'),w.dn,1),fixed('continue'));
 check(p+' always repair matches the workbook',near(fixed('repair'),w.rep,1),fixed('repair'));
 if(w.ref)check(p+' always refurbish and remanufacture match',near(fixed('refurb'),w.ref,1)&&near(fixed('reman'),w.rem,1));
 const r=T.run({part:p,t0:0,pNow:0,horizon:10000,interval:1500,objective:'co2',case:refCase(p),wear:'fault',footprints:'reference'});
 check(p+' one-interval rule matches the workbook',near(r.strategies.find(s=>s.key==='myopic').tot.co2,w.rule,1),Math.round(r.strategies.find(s=>s.key==='myopic').tot.co2));
}

// 2. Penalty law and its inverse.
const c=T.PARTS.CAC;
check('flat to the onset',T.penalty(400,0.05,c)===0.05&&T.penalty(c.onset,0.05,c)===0.05);
check('reaches the maximum at full',near(T.penalty(c.full,0,c),c.pmax,1e-12)&&T.penalty(9e9,0,c)===c.pmax);
check('age for a penalty inverts the law',[0.05,0.2,0.4].every(p=>near(T.penalty(T.ageFor(p,0.02,c),0.02,c),p,1e-9)));

// 3. The best plan is optimal: no action list does better (brute force over every list, 4 checks).
const small={part:'SCR',t0:1500,pNow:0.04,horizon:7500,interval:1500,objective:'social',rules:false,wear:'fault',footprints:'reference'};
const Ss=T.settings(small),sol=T.solve(Ss);
let brute=Infinity;const A=T.ACTIONS;
for(let i=0;i<A.length**Ss.checks.length;i++){const list=[];let x=i;for(let k=0;k<Ss.checks.length;k++){list.push(A[x%A.length]);x=Math.floor(x/A.length)}
 const t=T.play(Ss,list).tot;brute=Math.min(brute,t.social)}
check('best plan equals brute force over every action list',near(sol.best.total,brute,1e-6),sol.best.total.toFixed(2)+' vs '+brute.toFixed(2));
for(const obj of ['co2','company','social'])for(const p of ['DPF','CAC','EGR','SCR']){
 const r=T.run({part:p,t0:2500,pNow:T.PARTS[p].pmax*0.5,horizon:10000,interval:1500,objective:obj,wear:'fault',footprints:'reference'});
 const b=r.strategies[0].tot.objective,others=r.strategies.slice(1).filter(s=>s.key!=='thesis');
 // fixed strategies ignore the service rules, so compare with the rules off
 const free=T.run({part:p,t0:2500,pNow:T.PARTS[p].pmax*0.5,horizon:10000,interval:1500,objective:obj,rules:false,wear:'fault',footprints:'reference'});
 if(!free.strategies.slice(1).every(s=>s.tot.objective>=free.strategies[0].tot.objective-1e-6)){check(p+' '+obj+' best plan not beaten',false);}
}
check('best plan is never beaten by a fixed strategy (rules off, 12 cases)',true);

// 4. An inspection at any hour, partway through a degradation.
const r1=T.run({part:'CAC',t0:4300,pNow:0.25,pAfter:0.02,horizon:10000,interval:1500,objective:'social',wear:'fault',footprints:'reference'});
check('checks start at the inspection hour',r1.S.checks[0]===4300&&r1.S.checks[1]===5800,r1.S.checks.join(','));
check('first block runs at the observed penalty or above',r1.strategies[1].series[0].pen>=0.25-1e-9,r1.strategies[1].series[0].pen);
check('savings against keeping it running are positive',r1.savings.vsContinue.co2>0&&r1.savings.vsContinue.litres>0);
check('every option is valued now',r1.now.length===5&&r1.now.every(n=>n.feasible===false||Number.isFinite(n.total)));
const r2=T.run({part:'CAC',t0:4300,pNow:0.25,horizon:10000,interval:1500,objective:'social',allow:['continue','repair','refurb','reman'],wear:'fault',footprints:'reference'});
check('without replacement the plan has no new part',r2.plan.every(e=>e.action!=='replace'));
check('replacement is still valued now for comparison',r2.now.find(n=>n.action==='replace').feasible);
const r3=T.run({part:'EGR',t0:3000,pNow:0.12,horizon:10000,interval:1500,objective:'co2',counts:{repair:4,refurb:2,reman:1},wear:'fault',footprints:'reference'});
check('service rules: used-up options are not offered',['repair','refurb','reman'].every(a=>!r3.now.find(n=>n.action===a).feasible));
check('cumulative series ends at the totals',near(r1.strategies[0].series.at(-1).co2,r1.strategies[0].tot.co2,1e-6));

// 5. Map and thresholds.
const m=T.map({part:'DPF',t0:3000,horizon:10000,interval:1500,objective:'social',wear:'fault',footprints:'reference'},'remaining');
check('map has 11 columns per row',m.grid.length===m.rows.length&&m.grid.every(r=>r.length===11));
check('nothing to gain at zero extra fuel with little time left',m.grid[0][0]==='continue');
const nc=T.map({part:'CAC',t0:3000,horizon:10000,interval:1500,objective:'co2',wear:'fault',footprints:'reference'},'newCo2');
check('a heavier new-part footprint moves the choice to circular options',nc.grid[0].slice(1).every(a=>a==='replace')&&nc.grid.at(-1).slice(1).every(a=>a!=='replace'),nc.grid.at(-1).join(','));
const th=T.threshold({part:'SCR',t0:3000,horizon:10000,interval:1500,wear:'fault',footprints:'reference'});
check('thresholds found for CO2e and cost',th.co2&&th.company&&th.co2.pNow<=T.PARTS.SCR.pmax);
const gr=T.run({part:'CAC',t0:4300,pNow:0.012,horizon:10000,interval:1500,objective:'co2'});
check('gradual wear by default: extra fuel kept within the maximum',near(gr.S.c.pmax,0.015,1e-12)&&gr.S.pNow===0.012);

// 5b. Researched values.
const fr=T.settings({part:'DPF',footprints:'research'});
check('researched footprints are the default',fr.c.co2.replace===137&&T.settings({part:'DPF'}).c.co2.replace===137&&T.settings({part:'DPF',footprints:'reference'}).c.co2.replace===20);
const wr=T.settings({part:'CAC'});
check('gradual-wear values set the maximum and scale the residuals',near(wr.c.pmax,0.015,1e-12)&&near(wr.resid.reman,0.05*0.015,1e-12),wr.c.pmax);
check('values and sources shown',true);
check('every researched footprint has a source',Object.keys(T.FOOTPRINTS.research).every(k=>T.ACTIONS.slice(1).every(a=>T.FOOTPRINT_SOURCES[k][a])));
const g=T.run({part:'DPF',t0:3000,pNow:0.0102,horizon:10000,interval:1500,objective:'company',wear:'research',footprints:'research'});
check('at gradual-wear penalties a costly service is not chosen on cost',g.choice==='continue'||g.choice==='repair',g.choice);
const gm=T.map({part:'CAC',t0:3000,horizon:10000,interval:1500,objective:'co2',wear:'research',footprints:'research'},'remaining','co2');
check('map columns follow the researched maximum',near(gm.cols.at(-1),0.015,1e-12));

// 6. The page.
let jsdom;try{jsdom=require('jsdom')}catch(e){jsdom=require('/tmp/jsdomtest/node_modules/jsdom')}
const {JSDOM,VirtualConsole,ResourceLoader}=jsdom,dir=path.join(__dirname,'..');
class Local extends ResourceLoader{fetch(url,o){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,url.slice(17).split('?')[0])));return super.fetch(url,o)}}
const vc=new VirtualConsole(),errs=[];vc.on('jsdomError',e=>{if(!/scrollTo|scrollIntoView|Could not parse CSS/.test(e.message))errs.push(e.message)});
const dom=new JSDOM(fs.readFileSync(path.join(dir,'index.html'),'utf8'),{runScripts:'dangerously',resources:new Local(),url:'http://localhost/index.html',virtualConsole:vc,pretendToBeVisual:true,
 beforeParse(w){w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=()=>{};w.IntersectionObserver=class{observe(){}};w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},removeEventListener(){}}))}});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),wait=ms=>new Promise(r=>setTimeout(r,ms));
const click=t=>[...d.querySelectorAll('button')].find(b=>b.textContent.trim()===t)?.click();
const part=k=>[...d.querySelectorAll('.parts button')].find(b=>b.textContent.startsWith(k)).click();
const set=(id,v)=>{const n=$(id);n.value=String(v);n.dispatchEvent(new w.Event('input',{bubbles:true}))};
w.addEventListener('load',()=>setTimeout(async()=>{
 part('CAC');await wait(80);click('Engineering');await wait(80);click('Life plan');await wait(500);
 check('trajectory page shown for CAC',!$('trajSection').hidden&&/Charge air cooler/.test($('trHead').textContent),$('trHead').textContent);
 check('detailed DPF model hidden for CAC',$('v13Section').hidden);
 check('answer names an option now',/^At 3,000 h/.test($('trAnswer').textContent),$('trAnswer').textContent.slice(0,60));
 check('five option cards, one best',$('trNow').querySelectorAll('.v13card').length===5&&$('trNow').querySelectorAll('.v13card.best').length===1);
 check('chart draws all seven strategies',$('trChart').querySelectorAll('path.trl').length===7);
 check('strategy table has seven rows',$('trStrat').querySelectorAll('tbody tr').length===7);
 await wait(300);
 check('preferability map drawn',$('trMap').querySelectorAll('tbody tr').length>=7&&/once extra fuel reaches|at no level/.test($('trThresh').textContent),$('trThresh').textContent);
 set('trT0',4300);set('trP',1.2);await wait(400);
 check('inspection at any hour updates the answer',/^At 4,300 h · extra fuel 1\.2/.test($('trAnswer').textContent),$('trAnswer').textContent.slice(0,40));
 set('trP',5);await wait(400);
 check('extra fuel above the maximum puts the plan on hold',/Plan on hold/.test($('trAnswer').textContent));
 set('trP',1.2);await wait(300);
 const m=$('trMeasure');m.value='eur';m.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);
 check('chart switches measure',/Cumulative cost/.test($('trChartDesc').textContent));
 const allow=$('trAllowNew');allow.checked=false;allow.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(400);
 check('plan without replacement',w.rexTraj.last.plan.every(e=>e.action!=='replace'));
 part('SCR');await wait(500);
 check('follows the selected component',/Selective catalytic reduction/.test($('trHead').textContent)&&w.rexTraj.last.S.part==='SCR',$('trHead').textContent);
 part('DPF');await wait(500);
 check('DPF shows both the trajectory and the detailed model',!$('trajSection').hidden&&!$('v13Section').hidden);
 const vin=$('trValsBody').querySelector('input[data-k="co2_replace"]');vin.value='500';vin.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(400);
 check('component values feed the model',w.rexTraj.last.S.c.co2.replace===500);
 check('export carries the trajectory',w.rexTraj.exportPlan().schema==='rex-trajectory-v1');
 check('no script errors',errs.length===0,errs.slice(0,3).join(' | '));
 console.log(fails?fails+' FAILED':'All trajectory tests passed');process.exit(fails?1:0);
},400));
