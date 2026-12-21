// Regression and feature tests for RE-X 12. Run: npm install && npm test
const fs=require('fs'),path=require('path');
let jsdom;try{jsdom=require('jsdom')}catch(e){jsdom=require('/tmp/jsdomtest/node_modules/jsdom')}
const {JSDOM,VirtualConsole,ResourceLoader}=jsdom;
const dir=path.join(__dirname,'..');
class Local extends ResourceLoader{fetch(url,o){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,url.slice(17).split('?')[0])));return super.fetch(url,o)}}
const vc=new VirtualConsole(),errs=[];vc.on('jsdomError',e=>{if(!/scrollTo|scrollIntoView|Could not parse CSS/.test(e.message))errs.push(e.message)});
const dom=new JSDOM(fs.readFileSync(path.join(dir,'index.html'),'utf8'),{runScripts:'dangerously',resources:new Local(),url:'http://localhost/index.html',virtualConsole:vc,pretendToBeVisual:true,
 beforeParse(w){w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=()=>{};w.IntersectionObserver=class{observe(){}}}});
const w=dom.window,d=w.document,$=id=>d.getElementById(id);
let fails=0;const check=(name,ok,info='')=>{console.log((ok?'PASS ':'FAIL ')+name+(info?'  ['+info+']':''));if(!ok)fails++};
const set=(id,v)=>{const n=$(id);if(n.type==='checkbox')n.checked=v;else n.value=v;n.dispatchEvent(new w.Event('input',{bubbles:true}))};
const rows=()=>[...d.querySelectorAll('#results tr')].map(r=>[...r.children].slice(0,5).map(c=>c.firstChild?c.firstChild.textContent:c.textContent));
const row=name=>rows().find(r=>r[0]===name);
const seg=(id,v)=>d.querySelector('#'+id+' button[data-value="'+v+'"]').click();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
w.addEventListener('load',()=>setTimeout(async()=>{
 // 1. Regression: v11.2 default numbers unchanged
 check('v11 refurbishment GHG 237.4',row('Refurbishment')?.[3]==='237.4',row('Refurbishment')?.join('|'));
 check('v11 cleaning money -97.5',row('Off-machine cleaning')?.[4]==='-97.5');
 check('v11 replacement fuel 207.81',row('Replacement')?.[2]==='207.81');
 // 2. Headline explains itself, with a consistent break-even
 await wait(300);
 check('headline says keep running',$('winner').textContent==='Keep running for now');
 check('headline gives reason',/No option pays back over 500 operating hours\. Refurbishment saves the most CO₂ \(237\.4 kg\)/.test($('description').textContent),$('description').textContent.slice(0,140));
 const t=w.rex12.threshold(4,'money');
 const at=r=>{const s=w.eval('lastShared')||null;return r};
 check('break-even mentioned',/pays back once the extra fuel reaches about/.test($('description').textContent));
 set('p1',String(t*1.001));await wait(50);
 check('at break-even +0.1% refurbishment money ≥ 0',Number(row('Refurbishment')?.[4].replace(/,/g,''))>=0,row('Refurbishment')?.[4]);
 set('p1',String(t*0.99));
 check('just below break-even money < 0',Number(row('Refurbishment')?.[4].replace(/,/g,''))<0,row('Refurbishment')?.[4]);
 set('p1','0.5');
 // 3. Trade-off map, badges, evidence line
 check('trade-off map in Decision',!!d.querySelector('#tradeMap svg.map'));
 check('map has 6 points',d.querySelectorAll('#tradeMap g.pt').length===6);
 check('evidence badges on bars',d.querySelectorAll('#bars .grade').length===6);
 $('measure').value='map';$('measure').dispatchEvent(new w.Event('input',{bubbles:true}));
 check('aside map option draws a map',!!d.querySelector('#bars svg.map'));
 $('measure').value='carbon';$('measure').dispatchEvent(new w.Event('input',{bubbles:true}));
 // 4. Kilometre units reproduce the hours result
 seg('unitSeg','km');
 check('km mode shows km fields',!$('kmDist').closest('label').hidden&&$('p0').closest('label').hidden);
 set('kmSpeed','80');set('kmDist','40000');set('kmFuel','0.625');
 check('40,000 km at 80 km/h = 500 h',+$('p0').value===500);
 check('0.625 L/100 km at 80 km/h = 0.5 L/h',Math.abs(+$('p1').value-0.5)<1e-12);
 check('km result identical',row('Refurbishment')?.[3]==='237.4');
 check('headline in km',/40,000 km/.test($('description').textContent),$('description').textContent.slice(0,90));
 // 5. Condition mode from the segment, with truck healthy use
 seg('modeSeg','condition');
 check('condition panel visible in Setup',!$('condPanel').hidden&&$('condOn').checked);
 set('kmHealthy','30');set('condPct','60');$('condPreset').value='1';set('condPreset','1');
 check('healthy 30 L/100 km → 24 L/h',Math.abs(+$('healthy').value-24)<1e-9);
 check('p1 = 24 × 1.43% × 0.6',Math.abs(+$('p1').value-24*0.0143*0.6)<1e-9,$('p1').value);
 check('evidence shows grade D and F',/fuel penalty D curve F/.test(d.querySelector('.evidenceLine').textContent.replace(/\s+/g,' ')),d.querySelector('.evidenceLine').textContent);
 // 6. Component-specific indicator
 $('component').value='EGR';$('component').onchange();seg('modeSeg','condition');
 set('condBasis','dp');
 check('EGR indicator label',/EGR flow shortfall/.test($('condBasis').options[1].textContent),$('condBasis').options[1].textContent);
 $('component').value='DPF';$('component').onchange();
 // 7. Unknown mode: thresholds per option
 seg('unitSeg','hours');seg('modeSeg','unknown');await wait(600);
 check('unknown headline',$('winner').textContent==='Extra fuel unknown');
 check('unknown lists thresholds',d.querySelectorAll('#bars .beRow').length===5,d.querySelectorAll('#bars .beRow').length);
 check('unknown names lowest pay-back point',/Lowest pay-back point/.test($('description').textContent),$('description').textContent.slice(0,120));
 seg('modeSeg','measured');
 check('measured restores fuel input',+$('p1').value>0,$('p1').value);
 // 8. EU-format CSV forecast
 set('p1','0.5');$('forecastMode').value='trajectory';set('forecastCSV','hour;excess_L_h\n0;0,5\n500;0,5');
 check('semicolon/decimal-comma CSV accepted',!/Invalid|needs/.test($('forecastStatus').textContent)&&row('Refurbishment')?.[3]==='237.4',$('forecastStatus').textContent.slice(0,80));
 $('forecastMode').value='constant';set('p1','0.5');
 // 9. Quick circularity writes the full fields
 set('q_original','40');const q=$('q_path5massEnd');q.value='80';q.dispatchEvent(new w.Event('input',{bubbles:true}));
 check('quick circularity: 80% of 40 kg = 32 kg',+$('path5massEnd').value===32,$('path5massEnd').value);
 check('original mass copied',$('original').value==='40');
 // 10. Inline errors
 set('p1','');
 check('inline error on empty fuel',!!$('p1').parentElement.querySelector('.v12err')&&$('p1').classList.contains('invalid'));
 set('p1','0.5');
 check('error cleared',!$('p1').classList.contains('invalid'));
 // 11. Snapshot, reset with undo, restore
 set('p1','0.7');const snap=w.rex12.snapshot();
 $('reset').onclick();
 check('reset restores defaults',$('p1').value==='0.5');
 check('undo offered',/reset to the example defaults/.test(d.querySelector('.v12notice').textContent));
 w.rex12.restore(snap);
 check('restore brings back 0.7',$('p1').value==='0.7');
 set('p1','0.5');
 // 12. Examples
 const ex=[...d.querySelectorAll('.examples button')].find(b=>/severe blockage/.test(b.textContent));ex.click();await wait(300);
 check('severe blockage example recommends a service',!/Keep running|Continue operation|Review inputs/.test($('winner').textContent),$('winner').textContent+' · '+$('description').textContent.slice(0,160));
 // 13. Dark theme follows the viewer
 d.documentElement.dataset.theme='dark';await wait(20);
 check('dark theme class',d.documentElement.classList.contains('dark'));
 delete d.documentElement.dataset.theme;await wait(20);
 // 14. Glossary help
 const info=d.querySelector('.info');info.click();
 check('help button reveals definition',info.nextElementSibling&&!info.nextElementSibling.hidden);
 // 15. v12.1 · Unknown mode follows the scenario (stale break-even fix)
 $('reset').onclick();await wait(50);
 seg('modeSeg','unknown');await wait(300);
 const sc=$('scenario'),pick=re=>{sc.selectedIndex=[...sc.options].findIndex(o=>re.test(o.text));sc.dispatchEvent(new w.Event('input',{bubbles:true}));sc.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const lowest=()=>Math.min(...[1,2,3,4,5].map(i=>w.rex12.threshold(i,'money')).filter(v=>v!==null));
 const centralText=$('description').textContent;
 pick(/high/i);await wait(300);
 const highLow=lowest(),highText=$('description').textContent,shown=Number((highText.match(/exceeds ([\d.]+) L\/h/)||[])[1]);
 check('Unknown headline changes with the scenario',highText!==centralText,centralText+' → '+highText);
 check('Unknown headline matches a fresh calculation',Math.abs(shown-highLow)<0.006,shown+' vs '+highLow.toFixed(3));
 pick(/central/i);await wait(300);
 check('back to Central restores the Central figure',$('description').textContent===centralText);
 // 16. v12.1 · result sections say they assume zero extra fuel
 check('Unknown mode flag on the page',d.documentElement.classList.contains('unknownMode'));
 check('results section marked as zero-fuel',!!$('results').closest('section.box.zeroFuel'));
 check('uncertainty section marked as zero-fuel',!!$('uncertaintyResult').closest('section.box.zeroFuel'));
 const css=fs.readFileSync(path.join(dir,'operator.css'),'utf8');
 check('zero-fuel note text defined',/unknownMode section\.box\.zeroFuel::before\{content:"Extra fuel unknown: this section assumes zero extra fuel/.test(css));
 seg('modeSeg','measured');await wait(300);
 check('flag removed outside Unknown mode',!d.documentElement.classList.contains('unknownMode'));
 // 17. v12.1 · chart lines use theme tokens
 const pl=d.querySelectorAll('svg.chart polyline');
 check('chart series carry theme classes',pl.length>0&&[...pl].every(p=>/\bs[12]\b/.test(p.getAttribute('class'))),pl.length+' lines');
 check('dark series colours defined',/html\.dark\{--series-1:#5dcaa5;--series-2:#f0a26b/.test(css));
 // 18. v12.1 · "Review inputs" names the field and its step
 const decision=[...d.querySelectorAll('.steps button')].find(b=>/Decision$/.test(b.textContent));decision.click();await wait(50);
 set('p2','-1');await wait(250);
 const fix=d.querySelector('.fixList');
 check('error headline from another step',$('winner').textContent==='Review inputs');
 check('fields to fix listed under the headline',fix&&!fix.hidden&&/Diesel price/.test(fix.textContent)&&/Machine & part/.test(fix.textContent),fix&&fix.textContent);
 check('error linked to its field',$('p2').getAttribute('aria-describedby')==='p2Err'&&!!$('p2Err'));
 fix.querySelector('button').click();await wait(50);
 check('fix link opens Setup and focuses the field',!$('p2').closest('[hidden]')&&d.activeElement===$('p2'));
 set('p2','1.5');await wait(250);
 check('fix list clears when fixed',d.querySelector('.fixList').hidden&&!$('p2').hasAttribute('aria-describedby'));
 // 19. v12.1 · hint buttons found by id, not by label
 check('condition hint button hidden by id',$('conditionHint')&&$('conditionHint').hidden);
 // 20. v12.2 · no disclaimer lines in the interface
 [...d.querySelectorAll('.examples button')][0].click();await wait(300);
 const pageText=d.body.textContent;
 check('no disclaimer wording',!/not validated|illustrative examples|Example only|remain illustrative|Explore illustrative|Research comparison only/.test(pageText));
 check('evidence grades kept',/F · illustrative/.test(fs.readFileSync(path.join(dir,'model.js'),'utf8')));
 check('no script errors',errs.length===0,errs.slice(0,3).join(' / '));
 console.log(fails?fails+' test(s) failed':'All tests passed');process.exit(fails?1:0);
},1200));
