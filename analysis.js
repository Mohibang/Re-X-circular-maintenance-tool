let pairKey='';
function curveChart(title,unit,axisLabel,end,lines,markers){
 const numbers=lines.flatMap(line=>line.points.map(p=>p[1])),lo=Math.min(0,...numbers),hi=Math.max(0,...numbers);
 const x=t=>62+315*t/end, y=v=>112-83*(v-lo)/(hi-lo||1);
 const good=markers.filter(m=>Number.isFinite(m.at)&&m.at>=0&&m.at<=end);
 const paths=lines.map((l,i)=>'<polyline class="'+(i?'s2':'s1')+'" fill="none" stroke="'+(i?'#ad582e':'#167364')+'" stroke-width="2.6" '+(i?'stroke-dasharray="6 3"':'')+' points="'+l.points.map(([t,v])=>x(t).toFixed(2)+','+y(v).toFixed(2)).join(' ')+'"/>').join('');
 const svg='<svg class="chart" role="img" aria-label="'+title+'" viewBox="0 0 405 146"><path class="ax" d="M62 23V114H378" fill="none" stroke="#79918e"/><line x1="62" x2="377" y1="'+y(0)+'" y2="'+y(0)+'" class="zero" stroke="#adc1bd"/>'+good.map(m=>'<line x1="'+x(m.at)+'" x2="'+x(m.at)+'" y1="23" y2="114" class="mk" stroke="#a2aaa8" stroke-dasharray="2 3"/>').join('')+paths+'<g class="tk" font-size="12" fill="#365958"><text x="58" y="29" text-anchor="end">'+fmt(hi)+'</text><text x="58" y="113" text-anchor="end">'+fmt(lo)+'</text><text x="62" y="133">0</text><text x="377" y="133" text-anchor="end">'+fmt(end)+' '+axisLabel+'</text></g></svg>';
 return '<figure><figcaption>'+title+' ('+unit+')</figcaption>'+svg+'<div class="chartdesc">Solid teal: '+lines[0].name+'. Dashed amber: '+lines[1].name+'. '+good.map(m=>m.name+' '+fmt(m.at)+axisLabel).join(' · ')+'</div></figure>';
}
function thresholdText(result){
 if(result.value===null)return result.always?'Any recovery':'Unattainable';
 if(result.value<=0)return '0% required';
 if(result.value>1+1e-10)return 'Unattainable (0–100%)';
 return fmt(result.value*100)+'%';
}
function renderAnalysis(rows,shared,actions,scenario){
 const a=rows.find(q=>q.index===Number(el('candidate').value)),b=rows.find(q=>q.index===Number(el('comparator').value));
 const panel=el('analysis');panel.hidden=!a||!b||a===b;
 if(panel.hidden){pairKey='';return}
 const ar=actions[a.index],br=actions[b.index],h=shared[0];
 const key=[active,a.index,b.index,scenario,ar[2+scenario],br[2+scenario]].join('/');
 if(pairKey!==key){
  el('aRecovery').value=ar[2+scenario]*100;el('bRecovery').value=br[2+scenario]*100;pairKey=key;
 }
 el('aRecovery').disabled=!a.index;el('bRecovery').disabled=!b.index;
 const ra=Number(el('aRecovery').value)/100,rb=Number(el('bRecovery').value)/100;
 el('aLabel').textContent=fmt(ra*100)+'%';el('bLabel').textContent=fmt(rb*100)+'%';
 const A=impactAt(ar,a.index,shared,ra,h),B=impactAt(br,b.index,shared,rb,h);
 const tracked=simulateFixed(ar,a.index,shared,1,h,ra,false,true);const points=[];
 if(a.index){for(const seg of tracked.segments){for(let j=0;j<=30;j++){const t=seg.start+(seg.end-seg.start)*j/30;points.push([t,stateRate(seg.state,shared,t)])}}}else points.push(...Array.from({length:101},(_,i)=>[h*i/100,rateAt(shared,h*i/100)]));
 el('postChart').innerHTML=points.length?curveChart('Baseline and candidate excess fuel','L/h',' h',h,[{name:'No service',points:Array.from({length:101},(_,i)=>[h*i/100,rateAt(shared,h*i/100)])},{name:a.name,points}],[{name:'Initial validity',at:a.index?ar[5]:NaN}]):'';
 // Recovery parity is computed with the same state-dependent model as the ranking.
 function threshold(key,target){
  const at=r=>impactAt(ar,a.index,shared,r,h)[key];
  if(at(0)>=target-1e-8)return {value:0};
  if(at(1)<target-1e-8)return {value:Infinity};
  let lo=0,hi=1;for(let i=0;i<34;i++){const m=(lo+hi)/2;if(at(m)>=target)hi=m;else lo=m}return {value:hi};
 }
 const ri=shared[5]?.referenceIndex||0,referenceRow=actions[ri];
 const baseAt=(t,after=false)=>ri?impactAt(referenceRow,ri,shared,referenceRow[scenario+2],t,after):{money:0,carbon:0};
 const refName=ri?referenceRow[0]:'continued operation',target=baseAt(h);
 const env=threshold('carbon',B.carbon),cost=threshold('money',B.money);
 const metrics=[['GHG parity vs '+refName,threshold('carbon',target.carbon)],['Cost parity vs '+refName,threshold('money',target.money)],['GHG parity vs comparator',env],['Cost parity vs comparator',cost]];
 el('thresholds').innerHTML=metrics.map(([label,value])=>'<p class="metric">'+label+'<strong>'+thresholdText(value)+'</strong></p>').join('');
 const near=env.value!==null&&env.value>=ar[2]&&env.value<=ar[4]&&a.index;
 el('switchNote').textContent='Net savings use '+refName+' at the main recovery estimate. '+(near?'The climate preference depends on candidate recovery within its entered range. ':'')+(!A.feasible||!B.feasible?'Hypothetical only. Service constraints fail at these settings. ':'')+'Candidate minus comparator at the slider settings: '+fmt(A.carbon-B.carbon)+' kg CO₂e saved and €'+fmt(A.money-B.money)+' saved.';
 el('recoveryCharts').innerHTML=['carbon','money'].map((k,i)=>curveChart('Net savings by candidate recovery',i?'€':'kg CO₂e','%',100,[
 {name:a.name,points:Array.from({length:31},(_,i)=>[100*i/30,impactAt(ar,a.index,shared,i/30,h)[k]-target[k]])},
 {name:b.name,points:[[0,B[k]-target[k]],[100,B[k]-target[k]]]}],[{name:'Parity',at:(i?cost:env).value*100},{name:'Selected',at:ra*100}])).join('');
 function payback(key){
  // Earliest crossing during the initial intervention validity. Discontinuous repeats do not create a false crossing.
  const end=a.index?Math.min(h,ar[5]):h,at=t=>impactAt(ar,a.index,shared,ra,t)[key]-baseAt(t)[key];
  if(at(0)>=0)return 0;let previous=0;
  for(let i=1;i<=200;i++){const t=end*i/200;if(at(t)>=0){let l=previous,u=t;for(let j=0;j<25;j++){const m=(l+u)/2;if(at(m)>=0)u=m;else l=m}return u}previous=t;}
  return null;
 }
 const pCarbon=payback('carbon'),pCost=payback('money'),timing=t=>t===null?'not found within initial validity':fmt(t)+' h';
 el('paybackText').textContent=a.name+' vs '+refName+' at '+fmt(ra*100)+'% recovery. Approximate first GHG break-even: '+timing(pCarbon)+'. Financial break-even: '+timing(pCost)+'. Repeated event burdens may later reverse savings.';
 function timeSeries(row,index,recovery,k){
  const times=[0,h];for(let i=1;i<100;i++)times.push(h*i/100);if(index&&row[5]<h)times.push(row[5]);
  if(index&&row[6]==='Yes'){const cycles=Math.ceil(h/row[5]);for(let n=1;n<Math.min(cycles,150);n++)times.push(n*row[5]);if(cycles>150)for(let n=1;n<100;n++)times.push(h*n/100);}
  if(ri&&referenceRow[6]==='Yes')for(let j=1;j<150&&j*referenceRow[5]<h;j++)times.push(j*referenceRow[5]);
 const points=[];for(const t of [...new Set(times)].sort((a,b)=>a-b)){points.push([t,impactAt(row,index,shared,recovery,t)[k]-baseAt(t)[k]]);if(t>0&&t<h&&[index,ri].some(j=>j&&actions[j][6]==='Yes'&&Math.abs(t/actions[j][5]-Math.round(t/actions[j][5]))<1e-8))points.push([t,impactAt(row,index,shared,recovery,t,true)[k]-baseAt(t,true)[k]])}return points;
 }
 const markers=[{name:'Next service',at:el('nextService').valueAsNumber},{name:'Retirement',at:el('retirement').valueAsNumber},{name:'Candidate effect ends',at:a.index?ar[5]:NaN}];
 el('timeCharts').innerHTML=['carbon','money'].map((k,i)=>curveChart('Cumulative net savings',i?'€':'kg CO₂e',' h',h,[{name:a.name,points:timeSeries(ar,a.index,ra,k)},{name:b.name,points:timeSeries(br,b.index,rb,k)}],[...markers,{name:'First payback',at:(i?pCost:pCarbon)??NaN}])).join('');
}
function robustness(rows,actions,shared){
 if(rows.length<2)return 'Only one eligible action is available.';
 const best=rows.reduce((a,b)=>a.carbon>=b.carbon?a:b);
 const low=impactAt(actions[best.index],best.index,shared,actions[best.index][2],shared[0]).carbon;
 const alternatives=rows.filter(r=>r!==best);
 const upper=Math.max(...alternatives.map(r=>impactAt(actions[r.index],r.index,shared,actions[r.index][4],shared[0]).carbon));
 const next=alternatives.reduce((a,b)=>a.carbon>=b.carbon?a:b);
 return (low>upper?'The GHG lead holds across all entered recovery ranges.':'The entered recovery ranges allow a tie or a different GHG leader.')+' Current lead over '+next.name+': '+fmt(best.carbon-next.carbon)+' kg CO₂e. Other inputs held fixed. This checks GHG only, not financial break-even.';
}
