(() => {

const root=document.querySelector('.bench');
const D=window.MLRECORDS, $b=id=>root.querySelector('#b-'+id);
const labels={whole:'Whole word',first:'First four',last:'Last four',odd:'Odd positions',even:'Even positions',hidden:'Rule hidden',shown:'Rule shown'};
const notebookRows=new Set([1,3,2,4,756,757,758,1185,1187,'pilot-whole','pilot-first','pilot-last']);
const anyDeletionFits=(w,clue)=>[w.slice(2),w.slice(0,2)+w.slice(4),w.slice(0,4)].includes(clue);
const deletionNames={delete_first:'Delete first two',delete_middle:'Delete middle two',delete_last:'Delete last two'};
const armLists=[['whole','first','last'],['hidden','shown'],['whole','first','last'],['whole','odd','even']];
const option=(v,s)=>new Option(s,v), upper=x=>x.toUpperCase(), fmt=x=>(100*x).toFixed(2)+'%';
let bank,groups,means,selection,columns,active,checkpoint,sw;
function menus(){const study=Number($b('study').value),rows=D.rows.filter(r=>r[2]===study),prev=$b('model').value;
 const sel=$b('target');sel.replaceChildren(...Array.from(new Set(rows.map(r=>r[4]))).map(x=>option(x,upper(x))));
 const models=$b('model');models.replaceChildren(...(study===0?[option('-1','Kev 0.8B · Q8')]:[option('all','All 47 checkpoints · mean'),...D.models.map((x,i)=>option(i,x))]));
 if(study!==0&&prev&&prev!=='-1')models.value=prev; $b('all').checked=false; draw(true);
}
function draw(reset){sw=Number($b('study').value);const target=$b('target').value,m=$b('model').value;checkpoint=m==='all'?'all':Number(m);
 active=D.rows.filter(r=>r[2]===sw&&r[4]===target&&(checkpoint==='all'||r[3]===checkpoint));
 if(!active.length)return; columns=armLists[sw];bank=D.bank[active[0][7]];
 groups=columns.map(a=>active.filter(r=>r[5]===a));means=groups.map(g=>bank.map((w,i)=>g.reduce((s,r)=>s+D.vectors[r[1]][i],0)/g.length));
 if(reset||!selection||!bank.includes(selection.w))selection={w:target,c:1};
 $b('word').textContent=upper(target);$b('read').innerHTML=groups.map((g,i)=>{const hits=g.filter(r=>{const v=D.vectors[r[1]];return bank[v.indexOf(Math.max(...v))]===target}).length;return '<div><p class="b-tag">'+labels[columns[i]]+(sw===1&&columns[i]==='shown'?' · '+deletionNames[g[0][9]]:'')+'</p><strong>'+upper(g[0][6])+'</strong><small>'+hits+'/'+g.length+' exact</small></div>'}).join('');
 $b('sub').textContent=checkpoint==='all'?'Each cell averages one probability per checkpoint (47 replies per column).':'One recorded response per column. Each column sums to 100% before rounding.';
 $b('candidate').replaceChildren(...bank.map(w=>option(w,upper(w))));
 $b('all-label').textContent='Show all '+bank.length+' candidates';
 $b('provenance').textContent=sw===0?'Pilot source: kev-known-halves-icvxnwvl.zip, three native decisions.':checkpoint==='all'?'Source: scored panel (results.json). Each checkpoint contributes once per column.':'Scheduled rows '+active.map(r=>r[0]+(r[0]!==r[1]?' (source '+r[1]+')':'')).join(', ')+'. Checkpoint SHA-256 '+D.digests[checkpoint]+'.';
 const ids=bank.map((_,i)=>i);ids.sort((a,b)=>Math.max(...means.map(v=>v[b]))-Math.max(...means.map(v=>v[a]))||a-b);
 const visible=$b('all').checked?ids:ids.slice(0,8);if(!visible.includes(bank.indexOf(target)))visible.push(bank.indexOf(target));if(!visible.includes(bank.indexOf(selection.w)))visible.push(bank.indexOf(selection.w));
 const header='<thead><tr><th scope="col">Candidate</th>'+columns.map(c=>'<th scope="col">'+labels[c]+'</th>').join('')+'</tr></thead>';
 $b('matrix').innerHTML=header+'<tbody>'+visible.map(i=>'<tr data-target="'+(bank[i]===target)+'"><th scope="row">'+(bank[i]===target?'<span class="symbol" aria-label="Target">◆</span>':'')+upper(bank[i])+'</th>'+means.map((v,c)=>{const val=v[i];return '<td><button type="button" class="b-cell" data-i="'+i+'" data-c="'+c+'" aria-label="'+upper(bank[i])+', '+labels[columns[c]]+', '+fmt(val)+'" style="--level:'+(4+val*52).toFixed(2)+'%">'+fmt(val)+'</button></td>'}).join('')+'</tr>').join('')+'</tbody>';
 inspect(selection.w,selection.c);

}
function inspect(w,c){selection={w,c};const idx=bank.indexOf(w),val=means[c][idx],g=groups[c],sample=g[0],fit=sample[8].map(k=>w[k-1]).join('')===sample[6],rank=1+means[c].filter(p=>p>val).length;
 updateComparison(w,c);
 const detail=(a,b)=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>';
 $b('inside').innerHTML='<h3>'+upper(w)+'</h3><p>'+labels[columns[c]]+' · '+upper(sample[6])+'</p><div class="b-value">'+fmt(val)+'</div><p>'+(checkpoint==='all'?'Mean probability':'Recorded probability')+'</p><dl>'+detail('Rank by probability',rank+' / '+bank.length)+(sw===1?detail('Actual host rule',deletionNames[sample[9]]):'')+detail('Fits actual host rule?',fit?'Yes':'No')+(sample[5]==='hidden'?detail('Fits any rule C knew?',anyDeletionFits(w,sample[6])?'Yes':'No'):'')+detail('Denominator',g.length+' '+(g.length===1?'reply':'replies'))+detail('Probability (0–1)',val.toPrecision(6))+'</dl>';
 const hidden=sample[5]==='hidden';
 const compatibility=(fit?'Fits':'Fails')+' actual rule'+(hidden?' · '+(anyDeletionFits(w,sample[6])?'fits a possible rule':'fits no possible rule'):'');
 $b('peek').innerHTML='<span>'+upper(w)+' · '+labels[columns[c]]+'<small>'+compatibility+'</small></span><span><strong>'+fmt(val)+'</strong><small>Rank '+rank+'/'+bank.length+' · n='+g.length+'</small></span>';
 const single=g.length===1, id=sample[0], hasReceipt=single&&notebookRows.has(id);
 $b('refs').textContent=single?(sw===0?'Pilot '+sample[5]+' decision':'Scheduled row '+id+(id!==sample[1]?' · native source '+sample[1]:'')):'47 contributing checkpoint rows';
 $b('receipt').href=hasReceipt?'methods.html?row='+encodeURIComponent(id)+'#receipt':'methods.html#receipt';
 $b('receipt').textContent=hasReceipt?'Inspect this recorded reply':'Browse notebook examples';
 $b('export').textContent=single?'Save this scored row (JSON)':'Save 47 contributing rows (JSON)';
 for(const b of $b('matrix').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.i===idx&&+b.dataset.c===c));
}

function chartNumber(value){
 if(value===0)return '0';
 if(value<0.0001)return '<0.0001';
 if(value<0.01)return Number(value.toPrecision(2)).toString();
 return value.toFixed(2);
}
function signedChange(delta){
 if(delta===0)return '0.00 pp';
 return (delta>0?'+':'−')+chartNumber(Math.abs(delta)*100)+' pp';
}
function chartLimit(peak){
 if($b('scale').value==='full'||peak<=0)return 1;
 const power=10**Math.floor(Math.log10(peak));
 const step=[1,2,3,4,5,6,8,10].find(x=>power*x>=peak) || 10;
 return Math.min(1,power*step);
}
function updateComparison(w,c){
 const index=bank.indexOf(w), values=means.map(v=>v[index]), max=chartLimit(Math.max(...values));
 $b('candidate').value=w;
 $b('measure').textContent=(checkpoint==='all'?'Mean of 47 checkpoints':'One saved reply per clue')+' · probability assigned to '+upper(w);
 const ticks=$b('ticks');ticks.replaceChildren();
 for(const fraction of [0,.5,1]){
   const tick=document.createElement('span');
   if(fraction===.5)tick.className='b-mid';
   const pct=max*100*fraction;
   tick.textContent=(pct<.01&&pct>0?chartNumber(pct):Number(pct.toPrecision(4)))+'%';
   ticks.append(tick);
 }
 const tracks=$b('tracks');
 if(tracks.childElementCount!==columns.length){
    tracks.replaceChildren(...columns.map((arm,i)=>{
       const line=document.createElement('button');line.type='button';line.className='b-trackrow';line.dataset.arm=String(i);
       const label=document.createElement('span');label.className='b-tracklabel';
       const track=document.createElement('span');track.className='b-track';track.ariaHidden='true';
       const bar=document.createElement('i');bar.className='b-fill';track.append(bar);
       const number=document.createElement('strong');number.className='b-tracknum';
       const delta=document.createElement('span');delta.className='b-trackdelta';
       line.append(label,track,number,delta);return line;
    }));
 }
 for(const [i,row] of [...tracks.children].entries()){
   const current=values[i], difference=signedChange(current-values[0]), prob=chartNumber(current*100)+'%';
   row.dataset.ref=String(i===0);row.setAttribute('aria-pressed',String(i===c));
   row.querySelector('.b-tracklabel').textContent=labels[columns[i]];
   row.querySelector('.b-fill').style.setProperty('--b-pct',100*current/max+'%');
   row.querySelector('.b-tracknum').textContent=prob;
   row.querySelector('.b-trackdelta').textContent=i===0?'Reference':difference;
   row.setAttribute('aria-label',labels[columns[i]]+', '+upper(w)+', '+prob+', '+(i===0?'reference':difference+' versus '+labels[columns[0]]));
 }
 $b('changenote').textContent='¹ Change in percentage points from '+labels[columns[0]].toLowerCase()+'. Every bar uses the same scale.';
}
$b('candidate').onchange=()=>{selection.w=$b('candidate').value;draw(false);rememberView()};
$b('scale').onchange=()=>{updateComparison(selection.w,selection.c);rememberView()};
$b('tracks').addEventListener('click',event=>{
 const button=event.target.closest('button[data-arm]');if(!button)return;
 inspect(selection.w,Number(button.dataset.arm));rememberView();
});
function rememberView(){
 const page=new URL(location.href), query=page.searchParams, group=groups[selection.c];
 for(const key of ['row','study','target','view','word','full','order','scale'])query.delete(key);
 page.hash='bench';
 if(group.length===1)query.set('row',String(group[0][0]));
 else {query.set('study',String(sw));query.set('target',group[0][4]);query.set('view',columns[selection.c]);}
 query.set('word',selection.w);
 if($b('all').checked)query.set('full','1');
 if($b('scale').value==='fit')query.set('scale','fit');
 if(page.href!==location.href){try{history.replaceState(history.state,'',page)}catch{}}
}
for(const ev of ['click','focusin'])$b('matrix').addEventListener(ev,e=>{
 const b=e.target.closest('button[data-i]');if(!b)return;
 const w=bank[+b.dataset.i],c=+b.dataset.c;

 if(selection.w!==w||selection.c!==c)inspect(w,c);
 rememberView();
});

$b('export').onclick=()=>{
 const {w,c}=selection, sourceRows=groups[c];
 const data={run:sw===0?'icvxnwvl':D.run,study:sw,view:columns[c],target:sourceRows[0][4],selected_candidate:w,ordered_menu:bank,rows:sourceRows.map(r=>({row:r[0],source_row:r[1],checkpoint:sw===0?'Kev 0.8B Q8':D.models[r[3]],canonical_sha256:sw===0?undefined:D.digests[r[3]],clue:r[6],positions_retained:r[8],probabilities:D.vectors[r[1]]}))};
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})); link.href=url;link.download=data.run+'-'+data.target+'-'+data.view+'-'+(sourceRows.length===1?sourceRows[0][0]:'47')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$b('study').onchange=()=>{menus();rememberView()};
$b('target').onchange=()=>{selection.w=$b('target').value;draw(false);rememberView()};
for(const id of ['model','all'])$b(id).onchange=()=>{draw(false);rememberView()};

function renderRealMatches(){
 const rule=$b('real-rule').value;
 const realRows=D.rows.filter(r=>r[2]===1&&r[6]==='real');
 // Hidden REAL served two targets with one identical reply per checkpoint.
 const hiddenRows=[...new Map(realRows.filter(r=>r[5]==='hidden').map(r=>[r[1],r])).values()];
 const shownRows=realRows.filter(r=>r[5]==='shown'&&r[9]==='delete_'+rule);
 const menu=D.bank[hiddenRows[0][7]];
 const removed={first:0,middle:2,last:4};
 const fits=(word,pos)=>word.slice(0,pos)+word.slice(pos+2)==='real';
 const mean=(rows,i)=>rows.reduce((sum,r)=>sum+D.vectors[r[1]][i],0)/rows.length;
 const matches=menu.map((word,i)=>({word,i})).filter(({word})=>rule==='hidden'?Object.values(removed).some(pos=>fits(word,pos)):fits(word,removed[rule]));
 matches.sort((a,b)=>mean(hiddenRows,b.i)-mean(hiddenRows,a.i));
 $b('real-shown').hidden=!shownRows.length;
 function probabilityCell(value){
   const cell=document.createElement('td'), text=document.createElement('span'), track=document.createElement('span'), fill=document.createElement('i');
   text.textContent=fmt(value);track.className='b-mini-track';track.ariaHidden='true';
   fill.style.width=(100*value)+'%';track.append(fill);cell.append(text,track);return cell;
 }
 const trs=matches.map(({word,i})=>{
   const tr=document.createElement('tr'), label=document.createElement('th');label.scope='row';label.textContent=upper(word);
   tr.append(label,probabilityCell(mean(hiddenRows,i)));if(shownRows.length)tr.append(probabilityCell(mean(shownRows,i)));return tr;
 });
 $b('real-values').replaceChildren(...trs);
 $b('real-note').textContent=rule==='first'?'Only UNREAL fits. The first-pair rule was never shown for REAL. Its hidden-rule probability is the mean across 47 checkpoints.':'Mean probability across 47 checkpoints, on the full 32-word menu. Bars span 0–100%.';
}
$b('real-rule').addEventListener('change',renderRealMatches);
renderRealMatches();

const initialQuery=new URLSearchParams(location.search),linkedId=initialQuery.get('row');
const linkedRow=D.rows.find(r=>String(r[0])===linkedId);
if(linkedRow)$b('study').value=String(linkedRow[2]);
else if(['1','2','3'].includes(initialQuery.get('study')))$b('study').value=initialQuery.get('study');
menus();
if(linkedRow){
 $b('target').value=linkedRow[4]; $b('model').value=String(linkedRow[3]); draw(true);
 const vector=D.vectors[linkedRow[1]];
 selection={w:bank[vector.indexOf(Math.max(...vector))],c:columns.indexOf(linkedRow[5])};
}else if(initialQuery.has('target')){
 const target=initialQuery.get('target');
 if([...$b('target').options].some(opt=>opt.value===target))$b('target').value=target;
 draw(true);
 const idx=columns.indexOf(initialQuery.get('view'));if(idx>=0)selection.c=idx;
}
if(initialQuery.get('scale')==='fit')$b('scale').value='fit';
if(bank.includes(initialQuery.get('word')))selection.w=initialQuery.get('word');
if(initialQuery.get('full')==='1')$b('all').checked=true;
draw(false);

})();
