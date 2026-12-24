// Meter-aware drum engine injected by the app loader.
// The existing groove names remain familiar; their rhythm is rebuilt for the active meter.
function drumBar(c,out,t,s,b){
 const ps=splitParts(drumParts(s)),tot=ps.reduce((a,p)=>a+p.bars,0);
 if(b<0||!tot)return[];if(s.quick)b%=tot;
 let at=0,j=0;for(;j<ps.length&&b>=at+ps[j].bars;j++)at+=ps[j].bars;
 const p=ps[j];if(!p?.dr)return[];
 const i=b-at,id=p.dr,six=15/s.bpm,N=Math.round(s.num*16/s.den),
 meter4=s.num===4&&s.den===4,compound=s.den===8&&s.num%3===0,
 three=s.num===3&&s.den===4,fiveEight=s.num===5&&s.den===8,
 back=three?[4,8]:compound?[6]:fiveEight?[6]:[4,12],
 half=compound?[6]:three?[8]:fiveEight?[6]:[8],out_=[];
 const put=(k,x,v=1)=>{if(x>=0&&x<N)out_.push(...hit(c,out,k,t+x*six,v))};
 const every=(k,step,v)=>{for(let x=0;x<N;x+=step)put(k,x,x%4?v*.7:v)};
 const pulse=compound?6:s.den===8?2:4;
 if(G[id]&&!(id==='toms'&&N!==16)){
  if(!i&&['open','bell','sync','double'].includes(id))put('crash',0);
  const patterns=G[id][1];
  for(const[k,r]of Object.entries(patterns)){
   if(!meter4&&(k==='kick'||k==='snare'))continue;
   for(let x=0;x<N;x++){
    const ix=meter4?(i*16+x)%r.length:Math.floor(x*r.length/N);
    const h=r[ix];if(h!=='.')put(k,x,h==='X'?1:h==='x'?.75:.45);
   }
  }
  if(!meter4){
   const hasKick=!!patterns.kick,hasSnare=!!patterns.snare,hasRim=!!patterns.rim;
   const active=!['pulse','keep','ballad','slow','wide'].includes(id);
   if(hasKick){put('kick',0,1);if(active){const second=three?8:compound?6:fiveEight?6:(N>8?8:-1);put('kick',second,.75)}}
   const accents=three?[4,8]:compound?[6]:fiveEight?[6]:back;
   if(hasSnare)accents.forEach(x=>put('snare',x,.75));
   if(hasRim)accents.forEach(x=>put('rim',x,.75));
  }
 }
 else if(id==='swell'){if(i===p.bars-1)put('swell',Math.max(0,N-3/six),1);else if(!i)put('crash',0,.5)}
 else if(id==='kick'){for(let x=0;x<N;x+=pulse)put('kick',x,.6)}
 else if(id==='rim'){put('kick',0,.7);if(N>8)put('kick',meter4?10:compound||fiveEight?6:8,.5);back.forEach(x=>put('rim',x));every('hat',2,.8)}
 else if(id==='half'){put('kick',0);if(N>8)put('kick',meter4?14:compound||fiveEight?6:8,.6);half.forEach(x=>put('snare',x));every('hat',2,.8)}
 else if(id==='toms'){every('tom',2,.7);for(let x=0;x<N;x+=pulse)put('kick',x,.7)}
 else if(id==='build'){const q=(i+1)/p.bars,step=q<=.5?4:q<1?2:1;for(let x=0;x<N;x+=step)put('snare',x,.3+.7*(i+x/N)/p.bars);for(let x=0;x<N;x+=pulse)put('kick',x,.7)}
 else{
  const big=id==='big';if(!i)put('crash',0);back.forEach(x=>put('snare',x));
  if(big){for(let x=0;x<N;x+=pulse){put('kick',x);put('crash',x,.3)}}
  else{put('kick',0);if(compound||fiveEight)put('kick',6,.7);else if(three)put('kick',8,.7);else{put('kick',6,.7);put('kick',8,.9)}every('ride',2,1)}
 }
 const nx=ps[j+1]||(s.quick&&ps[0]);
 if(p.last&&i===p.bars-1&&nx?.dr&&nx.dr!=='swell'&&!['swell','kick','build'].includes(id)&&!PERC[id]&&N>=8){
  put('tomhi',N-4,.7);put('tomhi',N-3,.8);put('tom',N-2,.9);put('tom',N-1);
 }
 return out_;
}
// Offer all familiar groove styles for every meter; the engine adapts their rhythm.
function beatPick(r,label,s,name,value,bars,fn){
 const q=el('select',{ariaLabel:'Drum beat for '+name},el('label',{textContent:label},r));
 el('option',{value:'',textContent:'No drums'},q);
 const sug=suggest(name);
 for(const[title,ids]of[
  ['Suggested for '+s.num+'/'+s.den,sug],
  ['Drum grooves',Object.keys(BEATS).filter(k=>!sug.includes(k)&&!isTom(k)&&!PERC[k])],
  ['Tom grooves',Object.keys(BEATS).filter(k=>!sug.includes(k)&&isTom(k))],
  ['Percussion',Object.keys(PERC).filter(k=>!sug.includes(k))]
 ]){
  const g=el('optgroup',{label:title},q);
  for(const k of ids)el('option',{value:k,textContent:BEATS[k],selected:value===k},g);
 }
 q.onchange=()=>fn(q.value);
 btn('▶',r,async()=>{
  await init();await ac.resume();await kitReady;
  if(!q.value)return show('Pick a beat first.');
  hush();const n=Math.min(4,Math.max(1,bars)),one={...s,quick:false,parts:[{name,bars:n,dr:q.value}]};
  for(let b=0;b<n;b++)liveDrums(one,b,ac.currentTime+.1+b*barLen(s));
 },'s');
}
// Make automatic selection explicit and explain that users do not need theory knowledge.
function drumCard(s){
 if(!s.quick){
  if(!s.parts.length)return;
  const c=el('div',{},$('main'));
  btn('Auto-select grooves',row(c),()=>{
   s.parts.forEach((p,i)=>p.dr||setBeat(s,p,i,suggest(p.name)[0]));
   save();draw();
  },'link');
  el('small',{textContent:'Grooves automatically adapt to '+s.num+'/'+s.den+'. Choose a style; the app handles the rhythm.'},c);
  if(hasDrums(s))drumVolume(c);return;
 }
 const d=el('details',{open:drumOpen},el('div',{className:'card'},$('main')));
 d.ontoggle=()=>drumOpen=d.open;
 el('summary',{textContent:'Drums (optional)'+(hasDrums(s)?', on':'')},d);
 el('small',{textContent:'Grooves automatically adapt to '+s.num+'/'+s.den+'. Choose a style; the app handles the rhythm.'},d);
 const ps=s.dp=s.dp||[],done=()=>{save();draw()};
 ps.forEach((p,i)=>{
  const r=row(d);pick('Section '+(i+1),r,NAMES.map(n=>[n,n]),p.name,v=>{p.name=v;done()});
  field('Bars',r,p.bars,v=>{p.bars=num(v,1,128,4);p.activeBar=Math.min(Number(p.activeBar)||0,p.bars-1);done()},'number');
  btn('✕',r,()=>{ps.splice(i,1);done()},'s');
  btn('+ Add bar',row(d),()=>{if(p.bars<128){p.bars++;done()}},'link');
  drumRow(s,p,i,d);
 });
 btn('+ Add section',row(d),()=>{const n=ps.length?'Chorus':'Verse';ps.push({name:n,bars:8,dr:suggest(n)[0]});done()});
 if(hasDrums(s)){
  btn('Save drum reference (MP3)',row(d),()=>exportSong({...s,n:'Drum reference',parts:ps},'ref','mp3'));
  drumVolume(d);eqCard(d);
 }
}

/* Compact range-based drum editor: assign one groove to one or more bars at once. */
function drumRow(s,p,i,c){
 const getBars=()=>Array.from({length:p.bars},(_,k)=>{
  const x=(p.cuts||[]).filter(x=>x.bar<=k+1).sort((a,b)=>a.bar-b.bar).at(-1);
  return x?x.dr:p.dr||'';
 });
 const summary=()=>{
  const bars=getBars(),groups=[];
  for(let k=0;k<bars.length;k++){
   const dr=bars[k]||'';
   const last=groups[groups.length-1];
   if(last&&last.dr===dr)last.end=k+1;
   else groups.push({start:k+1,end:k+1,dr});
  }
  return groups.map(g=>{
   const range=g.start===g.end?String(g.start):g.start+'–'+g.end;
   const label=g.dr?(BEATS[g.dr]||PERC[g.dr]||g.dr):'No drums';
   return range+': '+label;
  }).join('   ·   ');
 };
 const summaryRow=row(c);
 el('small',{textContent:'Current arrangement: '+summary()},summaryRow);
 const rangeRow=row(c);
 field('Bars to assign (e.g. 1-2, 4)',rangeRow,p.rangeText||('1-'+Math.min(2,p.bars)),v=>{p.rangeText=v;save()},'text');
 const grooveRow=row(c);
 beatPick(grooveRow,'Drum groove',s,p.name,p.pendingGroove!==undefined?p.pendingGroove:(p.dr||''),1,v=>{p.pendingGroove=v;save();draw()});
 btn('Apply groove to bars',row(c),()=>{
  const raw=String(p.rangeText||('1-'+Math.min(2,p.bars)));
  const chosen=new Set();
  let valid=true;
  for(const token of raw.split(',')){
   const m=token.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
   if(!m){valid=false;break;}
   const a=Number(m[1]),b=Number(m[2]||m[1]);
   if(a<1||b<a||b>p.bars){valid=false;break;}
   for(let n=a;n<=b;n++)chosen.add(n-1);
  }
  if(!valid||!chosen.size){show('Enter valid bar numbers, e.g. 1-2, 4. This section has '+p.bars+' bars.');return;}
  const bars=getBars(),groove=p.pendingGroove||'';
  chosen.forEach(k=>bars[k]=groove);
  p.dr=bars[0];
  p.cuts=bars.flatMap((dr,k)=>k&&dr!==bars[k-1]?[{bar:k+1,dr}]:[]);
  p.pendingGroove=groove;
  syncLive(s,p,i);save();draw();
 },'');
 btn('▶ Preview section',row(c),async()=>{
  await init();await ac.resume();await kitReady;hush();
  const one={...s,quick:false,parts:[p]},start=ac.currentTime+.1;
  for(let b=0;b<p.bars;b++)liveDrums(one,b,start+b*barLen(s));
 },'link');
}
