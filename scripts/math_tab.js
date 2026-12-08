// ---- sixth tab: the maths benchmarks, and lists of open maths problems placed on the same ECI scale ----
// Data: data/math_open.json (MO), built by scripts/math_open.py. A benchmark's logistic in ECI is read as the cumulative
// distribution of its items' difficulty; for a list of open problems the same curve is fitted to the dates AIs resolved them.
// Spliced into scripts/page_template.html by build_page.py.
let mY='linear',mX='eci',mG='both',mOld=false,mFit=null,mHi='',mOff=new Set(),mAggIdx=null,mAGN=null;   // mOff: sets left out of the aggregate chart (by name); mAggIdx: the same as indexes, read from the link; mAGN: the aggregate's set names in order
   // mFit: fitted curves on the first chart; null = shown against ECI, hidden against calendar time   // mHi: the one set highlighted on the first chart (click its name)
const M_OLD=['FrontierMath-2025-02-28-Private','FrontierMath-Tier-4-2025-07-01-Private'];   // replaced by the v2 sets in June 2026; no model scored on them since April 2026. Hidden on the first chart unless asked for
const M_SHOW=['binder','fm_open','erdos'];   // collections drawn on the first chart (the rest are in the range chart and the table)
const mSig=z=>1/(1+Math.exp(-z)),mLogit=p=>Math.log(p/(1-p)),mEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const mShort=n=>n.replace('FrontierMath-','FrontierMath ').replace('-Private','').replace('-v2',' v2').replace('Tiers-1-3','Tiers 1–3').replace('Tier-4','Tier 4').replace('-2025-02-28',' (Feb 2025)').replace('-2025-07-01',' (Jul 2025)').replace(' 2024-2025','').replace('Erdos','Erdős');
// a benchmark's scores as [{m: model row, s: score}]: from RAW, or carried in the row itself for FrontierMath Erdős, which is not in ECI
const mPts=(b,raw)=>b.p?b.p.map(p=>({m:[p[0]+(p[4]?' (ECI from the 8 Dec data)':''),null,p[1],p[2]],s:p[3]})):(raw.get(b.name)||{p:[]}).p.map(p=>({m:RAW.models[p[0]],s:p[1]}));
function buildMath(){
 const el=id=>document.getElementById(id);
 document.getElementById('lede').textContent='';
 if(!MO||!MO.bench){el('msum').textContent='No data has been built yet (scripts/math_open.py).';return}
 const ink=css('--ink'),mut=css('--muted'),grid=css('--grid'),bg=css('--bg'),line=css('--line'),dark=css('--bg').toLowerCase()==='#12151c';
 const CB=dark?'#4f86f0':'#1d64f2',CO=dark?'#e8713a':'#d9480f';   // benchmarks, open problems (validated as a pair in both modes)
 const font={family:'Public Sans, system-ui, sans-serif',color:ink,size:12},cfg={responsive:true,displaylogo:false,modeBarButtonsToRemove:['lasso2d','select2d','autoScale2d']};
 const W=el('mtab').clientWidth||document.documentElement.clientWidth-32,narrow=W<700;
 const Bm=MO.bench.filter(b=>b.area==='Math').sort((a,b)=>a.d-b.d),Op=MO.open,Sh=MO.short,S=MO.summary;
 const fr=MO.frontier,top=fr[fr.length-1][1],snapMon=cMon(MO.snapshot);
 const raw=new Map(RAW.b.map(b=>[b.name,b]));
 const f1=v=>v.toFixed(1),pc=v=>(100*v).toFixed(v<0.1?1:0)+'%';
 // frontier ECI on a date (step), and the date the frontier reached an ECI
 const eciAt=d=>{let v=null;fr.forEach(r=>{if(r[0]<=d)v=r[1]});return v};

 // ---------- chart 1: share solved, against ECI or against calendar time ----------
 // Thick steps: the most solved so far by any one model (benchmarks) or by any AI (open problems). Thin lines: the fitted curves.
 const isD=mX==='date',fitOn=mFit!=null?mFit:!isD,X0=85,X1=224,D0=RAW.start,D1='2028-01-01',ty=p=>mY==='logodds'?mLogit(Math.min(0.995,Math.max(0.005,p))):p;
 const iso=t=>new Date(t).toISOString().slice(0,10),snapT=+new Date(MO.snapshot);
 // the fitted curve as x,y arrays: against ECI directly; against time, at the public frontier's ECI on each date (a step), and past the data at MO.pace points a year
 const fitXY=(a,d)=>{if(!isD){const x=[];for(let v=X0;v<=X1;v+=0.5)x.push(v);return{x,y:x.map(v=>ty(mSig(a*(v-d)))),fx:[],fy:[]}}
  const x=[],y=[];fr.forEach((r,k)=>{if(r[0]<D0&&fr[k+1]&&fr[k+1][0]<=D0)return;const v=ty(mSig(a*(r[1]-d)));x.push(r[0]<D0?D0:r[0]);y.push(v);x.push(fr[k+1]?fr[k+1][0]:MO.snapshot);y.push(v)});
  const fx=[],fy=[];for(let t=snapT;t<=+new Date(D1);t+=14*DAY){fx.push(iso(t));fy.push(ty(mSig(a*(top+MO.pace*(t-snapT)/(365.25*DAY)-d))))}
  return{x,y,fx,fy}};
 const first=(X,Y,p)=>{const k=Y.findIndex(v=>v>=p);return k<0?X.length-1:k};
 // one colour per set: benchmarks run teal to violet from the easiest to the hardest, open problems are warm and carry a marker shape each
 const RB=dark?['#2bb5b5','#2aa3d6','#3d92ee','#4f86f0','#6f7bf0','#8a6fe6','#a064d6','#b85cc4','#d45a96']:['#0f9494','#0f86b8','#1877d6','#1d64f2','#3d50dd','#5a3fcf','#7733bd','#9128a6','#b0206e'];
 const RO=dark?['#e8713a','#d9a520','#c98a5a']:['#d9480f','#b07d00','#8f4a1c'],SYM=['circle','square','diamond'];
 const dim=n=>mHi&&mHi!==n,op=(n,v)=>dim(n)?0.1:v,chips=[];
 const tr=[],ann=[],lab=(x,y,text,right,col,n)=>ann.push({x,y,xref:'x',yref:'y',text:(mHi===n?'<b>':'')+text+(mHi===n?'</b>':''),showarrow:true,ax:right?-22:24,ay:right?-12:12,arrowhead:0,arrowwidth:1.5,arrowcolor:col,standoff:1,xanchor:right?'right':'left',opacity:dim(n)?0.25:1,font:{size:11,color:ink},bgcolor:css('--labelbg'),borderpad:1,captureevents:true,name:n});
 if(mG!=='open')Bm.forEach((b,i)=>{if(!mOld&&M_OLD.includes(b.name))return;const col=RB[Math.min(i,RB.length-1)],nm=mShort(b.name);chips.push([nm,col,0]);const pts=mPts(b,raw).filter(o=>o.m[3]!=null&&(!isD||o.m[2]>=D0)),xo=o=>isD?o.m[2]:o.m[3];
  tr.push({x:pts.map(xo),y:pts.map(o=>ty(o.s)),type:'scatter',mode:'markers',marker:{size:4.5,color:col,opacity:mHi===nm?0.55:dim(nm)?0.04:0.16},
   customdata:pts.map(o=>[mEsc(o.m[0]),pc(o.s),mShort(b.name),o.m[2],f1(o.m[3])]),hovertemplate:'<b>%{customdata[0]}</b><br>%{customdata[2]}: %{customdata[1]}<br>released %{customdata[3]}, ECI %{customdata[4]}<extra></extra>'});
  const f=fitXY(b.a,b.d);
  if(!isD&&fitOn)tr.push({x:f.x,y:f.y,type:'scatter',mode:'lines',line:{color:col,width:1},opacity:op(nm,0.6),hoverinfo:'skip'});
  // best score so far by any one model, in order of ECI or of release date
  const all=mPts(b,raw).filter(o=>o.m[3]!=null).sort((u,v)=>xo(u)<xo(v)?-1:xo(u)>xo(v)?1:u.s-v.s);
  let best=-1;const st=[];all.forEach(o=>{if(o.s>best){best=o.s;if(st.length&&xo(st[st.length-1])===xo(o))st.pop();st.push(o)}});
  if(isD)while(st.length>1&&st[1].m[2]<=D0)st.shift();
  const sx=st.map(o=>isD&&o.m[2]<D0?D0:xo(o)),sy=st.map(o=>o.s),cd=st.map(o=>[mEsc(o.m[0]),pc(o.s),mShort(b.name),o.m[2],f1(o.m[3])]);
  // the step ends at the last model scored on the benchmark, not at the frontier: several are no longer run
  const lastO=all[all.length-1],endX=xo(lastO),ended=isD?lastO.m[2]<'2026-09-01':lastO.m[3]<top-5;
  if(endX>sx[sx.length-1]){sx.push(endX);sy.push(best);cd.push(cd[cd.length-1])}
  tr.push({x:sx,y:sy.map(ty),type:'scatter',mode:'lines',line:{color:col,width:mHi===nm?3.6:2.4,shape:'hv'},opacity:op(nm,1),customdata:cd,
   hovertemplate:'<b>%{customdata[2]}</b>: best so far %{customdata[1]}<br>set by %{customdata[0]} (released %{customdata[3]}, ECI %{customdata[4]})<extra></extra>'});
  if(ended)tr.push({x:[endX],y:[ty(best)],type:'scatter',mode:'markers',marker:{size:9,symbol:'line-ns',color:col,line:{color:col,width:2.4}},opacity:op(nm,1),
   customdata:[[nm,mEsc(lastO.m[0]),lastO.m[2],f1(lastO.m[3])]],hovertemplate:'<b>%{customdata[0]}</b>: no scores after this<br>last model scored: %{customdata[1]} (released %{customdata[2]}, ECI %{customdata[3]})<extra></extra>'});
  if(!narrow){const p=Math.max(0.12,0.93-i*0.115),k=first(sx,sy,Math.min(p,best));lab(sx[k],ty(Math.min(p,sy[k])),nm,!(isD&&sx[k]===D0),col,nm)}});
 if(mG!=='bench')Op.filter(c=>M_SHOW.includes(c.key)).forEach((c,i)=>{const f=fitXY(c.a,c.d),col=RO[i%3],nm=c.name.replace(/,? (all|to) .*$/,'').replace(' (Epoch)','');chips.push([nm,col,1]);
  if(fitOn)tr.push({x:f.x,y:f.y,type:'scatter',mode:'lines',line:{color:col,width:1.4,dash:'dash'},opacity:op(nm,0.9),hoverinfo:'skip'});
  if(isD&&fitOn)tr.push({x:f.fx,y:f.fy,type:'scatter',mode:'lines',line:{color:col,width:1.4,dash:'dot'},opacity:op(nm,0.9),hoverinfo:'skip'});
  const P=isD?c.byday.map(r=>[r[0],r[1]/c.n,r[0],r[1]]):c.pts.map(p=>[p[0],p[1],p[2],Math.round(p[1]*c.n)]);
  const endX=isD?c.end:c.g_end,lastY=P[P.length-1][1],sx=P.map(p=>p[0]).concat([endX]),sy=P.map(p=>p[1]).concat([lastY]);
  if(isD){sx.unshift(D0);sy.unshift(0);P.unshift([D0,0,D0,0])}
  const cd=P.concat([P[P.length-1]]).map(p=>[mEsc(c.name),pc(p[1]),p[3],c.n,p[2]]);
  tr.push({x:sx,y:sy.map(ty),type:'scatter',mode:isD?'lines':'lines+markers',line:{color:col,width:mHi===nm?3.8:2.6,shape:'hv'},marker:{size:9,symbol:SYM[i%3],color:col,line:{color:bg,width:1.5}},opacity:op(nm,1),customdata:cd,
   hovertemplate:'<b>%{customdata[0]}</b><br>%{customdata[1]} resolved by at least one AI (%{customdata[2]} of %{customdata[3]}) by %{customdata[4]}'+(isD?'':'<br>public frontier then: ECI %{x:.1f}')+'<extra></extra>'});
  if(!narrow)lab(endX,ty(lastY),nm,false,col,nm)});
 const yr=mY==='logodds'?[ty(0.005),ty(0.995)]:[-0.02,1.02],tv=mY==='logodds'?[0.01,0.05,0.2,0.5,0.8,0.95,0.99]:[0,0.25,0.5,0.75,1];
 const vx=isD?MO.snapshot:top;
 ann.push({x:vx,y:1,xref:'x',yref:'paper',text:isD?'ECI data to '+snapMon:'frontier, '+snapMon+' ('+f1(top)+')',showarrow:false,xanchor:'right',yanchor:'bottom',xshift:-3,font:{size:11,color:mut}});
 Plotly.react('mcurve',tr,{paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font,margin:{l:narrow?42:54,r:12,t:22,b:42},height:narrow?380:520,hovermode:'closest',dragmode:narrow?false:'zoom',showlegend:false,annotations:ann,hoverlabel:{font:{family:font.family,size:12}},
  shapes:[{type:'line',x0:vx,x1:vx,y0:0,y1:1,yref:'paper',line:{color:mut,width:1,dash:'dot'}}],
  xaxis:isD?{type:'date',range:[D0,fitOn?D1:iso(snapT+(narrow?40:Math.max(330,Math.ceil(230*(snapT-+new Date(D0))/DAY/Math.max(200,W-66-230))))*DAY)],gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:narrow}:{range:[X0,X1],gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:narrow,title:{text:'ECI',font:{color:mut,size:12}}},
  yaxis:{range:yr,tickvals:tv.map(ty),ticktext:tv.map(v=>Math.round(100*v)+'%'),gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:narrow,title:narrow?undefined:{text:'Share of items solved',font:{color:mut,size:12}}}},cfg);
 el('mh1').textContent=isD?'Share solved over calendar time':'Share solved against ECI';
 const chip=([n,c,o])=>'<button type="button" data-mhi="'+mEsc(n).replace(/"/g,'&quot;')+'" aria-pressed="'+(mHi===n)+'" style="font:inherit;font-size:12.5px;cursor:pointer;border:1px solid '+(mHi===n?c:line)+';border-radius:12px;padding:1px 9px 1px 7px;background:'+css('--panel')+';color:'+ink+';opacity:'+(dim(n)?0.5:1)+(mHi===n?';font-weight:600':'')+'"><i style="border-top:3px solid '+c+';width:14px;margin-right:5px"></i>'+mEsc(n)+'</button>';
 const grpKey=(o,title,what)=>chips.some(c=>c[2]===o)?'<span style="flex-basis:100%"><b style="color:'+ink+'">'+title+'</b> '+what+'</span>'+chips.filter(c=>c[2]===o).map(chip).join('')+'<span style="flex-basis:100%;height:2px"></span>':'';
 el('mkey').innerHTML=grpKey(0,'Benchmarks.','Thick step: best score so far by any one model'+(isD?', by release date':', in order of ECI')+'. Dots: each model’s score.'+(isD||!fitOn?'':' Thin line: Epoch’s fitted curve (for FrontierMath Erdős, which is not in ECI, fitted here).')+' A step stops, with a bar, at the last model scored: GSM8K has no scores after Nov 2024, MATH level 5 after Oct 2025'+(mOld?', and the two older FrontierMath sets after Apr 2026, when the v2 sets replaced them.':'. The two FrontierMath sets replaced by v2 are hidden.'))
  +grpKey(1,'Real-world open problems.','Thick step: share resolved so far by at least one AI'+(isD?'':', against the public frontier’s ECI at the time')+'.'+(!fitOn?'':' Dashed: the curve fitted to them'+(isD?', at the frontier’s ECI on each date (dotted: if the frontier keeps rising '+MO.pace.toFixed(0)+' points a year).':' (an extrapolation above the frontier).')))
  +'<span>Click a name, here or on the chart, to highlight it; click again to clear.</span>';
 el('mkey').querySelectorAll('[data-mhi]').forEach(b=>b.onclick=()=>{mHi=mHi===b.dataset.mhi?'':b.dataset.mhi;buildMath()});
 {const g=el('mcurve');if(g.removeAllListeners)g.removeAllListeners('plotly_clickannotation');g.on('plotly_clickannotation',e=>{const n=e.annotation&&e.annotation.name;if(n){mHi=mHi===n?'':n;buildMath()}})}
 mDeclutter(el('mcurve'));

 // ---------- aggregate: one ECI-like capability from the chosen sets, over calendar time ----------
 // Each set's best score so far (benchmarks) or share resolved (open problems) is turned into the ECI its own curve implies,
 // d + logit(s)/a, and these are averaged with weights a², which is the ECI that best fits the sets' log-odds in least squares.
 // A set counts from its first score above zero until it saturates (98%) or stops being scored; scores are kept within 1–99%.
 {const AG=[];
  Bm.forEach((b,i)=>{const nm=mShort(b.name),all=mPts(b,raw).filter(o=>o.m[3]!=null&&o.m[2]).sort((u,v)=>u.m[2]<v.m[2]?-1:u.m[2]>v.m[2]?1:0);if(!all.length)return;
   let best=-1;const st=[];all.forEach(o=>{if(o.s>best){best=o.s;if(st.length&&st[st.length-1][0]===o.m[2])st.pop();st.push([o.m[2],o.s,o.m[0]])}});
   const last=all[all.length-1].m[2];AG.push({nm,k:0,col:RB[Math.min(i,RB.length-1)],d:b.d,a:b.a,st,end:last<'2026-09-01'?last:MO.snapshot})});
  Op.filter(c=>M_SHOW.includes(c.key)).forEach((c,i)=>AG.push({nm:c.name.replace(/,? (all|to) .*$/,'').replace(' (Epoch)',''),k:1,col:RO[i%3],d:c.d,a:c.a,st:c.byday.map(r=>[r[0],r[1]/c.n,r[1]+' of '+c.n]),end:c.end}));
  if(mAggIdx){mOff=new Set(mAggIdx.map(i=>AG[i]&&AG[i].nm).filter(Boolean));mAggIdx=null}
  mAGN=AG.map(g=>g.nm);
  const on=AG.filter(g=>!mOff.has(g.nm)),cl=v=>Math.min(0.99,Math.max(0.01,v));
  const valAt=(g,t)=>{if(t>g.end)return null;let v=null;for(const r of g.st){if(r[0]<=t)v=r;else break}return v&&v[1]>0&&v[1]<0.98?v:null};
  const days=[...new Set([D0,...AG.flatMap(g=>g.st.map(r=>r[0]).concat([g.end]).map(t=>t>=D0?t:D0)),MO.snapshot])].filter(t=>t<=MO.snapshot).sort();
  const t3=[],ax=[],ay=[],acd=[];
  days.forEach(t=>{let num=0,den=0;const parts=[];on.forEach(g=>{const v=valAt(g,t);if(!v)return;const z=mLogit(cl(v[1]));num+=g.a*(z+g.a*g.d);den+=g.a*g.a;parts.push([g.nm,g.d+z/g.a,g.a*g.a])});
   ax.push(t);ay.push(den?num/den:null);const W2=parts.reduce((q,p)=>q+p[2],0);
   acd.push([parts.length,parts.sort((p,q)=>q[2]-p[2]).map(p=>mEsc(p[0])+': '+f1(p[1])+' ('+Math.round(100*p[2]/W2)+'%)').join('<br>')])});
  // each set's own implied ECI, thin
  on.forEach(g=>{const x=[],y=[],cd=[];days.forEach(t=>{const v=valAt(g,t);x.push(t);y.push(v?g.d+mLogit(cl(v[1]))/g.a:null);cd.push(v?[pc(v[1]),v[0]]:['',''])});
   t3.push({x,y,type:'scatter',mode:'lines',line:{color:g.col,width:1.3,shape:'hv',dash:g.k?'dot':'solid'},opacity:0.55,connectgaps:false,customdata:cd,
    hovertemplate:'<b>'+mEsc(g.nm)+'</b>: implies ECI %{y:.1f}<br>from %{customdata[0]} (as of %{customdata[1]})<extra></extra>'})});
  t3.push({x:fr.map(r=>r[0]<D0?D0:r[0]).concat([MO.snapshot]),y:fr.map(r=>r[1]).concat([top]),type:'scatter',mode:'lines',line:{color:mut,width:1.6,dash:'dash',shape:'hv'},
   hovertemplate:'public ECI frontier: %{y:.1f}<extra></extra>'});
  t3.push({x:ax,y:ay,type:'scatter',mode:'lines',line:{color:ink,width:3,shape:'hv'},connectgaps:false,customdata:acd,
   hovertemplate:'<b>Aggregate: ECI %{y:.1f}</b> on %{x}<br>from %{customdata[0]} sets (implied ECI, weight):<br>%{customdata[1]}<extra></extra>'});
  const ys=ay.filter(v=>v!=null).concat(fr.filter(r=>r[0]>=D0).map(r=>r[1]));
  Plotly.react('magg',t3,{paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font,margin:{l:narrow?42:54,r:12,t:12,b:36},height:narrow?300:380,hovermode:'closest',dragmode:false,showlegend:false,hoverlabel:{font:{family:font.family,size:12}},
   xaxis:{type:'date',range:[D0,iso(snapT+30*DAY)],gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:true},
   yaxis:{range:[Math.min(...ys)-6,Math.max(...ys)+6],gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:true,title:narrow?undefined:{text:'ECI',font:{color:mut,size:12}}}},cfg);
  const ch=g=>'<button type="button" data-magg="'+mEsc(g.nm).replace(/"/g,'&quot;')+'" aria-pressed="'+!mOff.has(g.nm)+'" style="font:inherit;font-size:12.5px;cursor:pointer;border:1px solid '+(mOff.has(g.nm)?line:g.col)+';border-radius:12px;padding:1px 9px 1px 7px;background:'+css('--panel')+';color:'+ink+';opacity:'+(mOff.has(g.nm)?0.45:1)+(mOff.has(g.nm)?';text-decoration:line-through':'')+'"><i style="border-top:3px '+(g.k?'dotted':'solid')+' '+g.col+';width:14px;margin-right:5px"></i>'+mEsc(g.nm)+'</button>';
  const qb=(k,t)=>'<button type="button" data-maggset="'+k+'" style="font:inherit;font-size:12.5px;cursor:pointer;border:1px solid '+line+';border-radius:4px;padding:1px 8px;background:'+css('--panel')+';color:'+ink+'">'+t+'</button>';
  el('maggkey').innerHTML='<span style="flex-basis:100%"><b style="color:'+ink+'">Thick black step:</b> the aggregate, a weighted average of the ECI each chosen set implies through its own curve (weight: the curve’s slope squared, so it is the ECI that best fits the sets’ log-odds). <b style="color:'+ink+'">Thin lines:</b> each set’s implied ECI (dotted: open problems). <b style="color:'+ink+'">Dashed grey:</b> the public ECI frontier. A set counts from its first score above zero until it reaches 98% or stops being scored. Click a set to leave it out or put it back.</span>'
   +AG.map(ch).join('')+'<span style="flex-basis:100%;height:2px"></span>'+qb('all','All')+qb('bench','Benchmarks only')+qb('open','Open problems only')+qb('none','None');
  el('maggkey').querySelectorAll('[data-magg]').forEach(b=>b.onclick=()=>{const n=b.dataset.magg;mOff.has(n)?mOff.delete(n):mOff.add(n);buildMath();saveHash()});
  el('maggkey').querySelectorAll('[data-maggset]').forEach(b=>b.onclick=()=>{const k=b.dataset.maggset;mOff=new Set(AG.filter(g=>k==='none'||(k==='bench'&&g.k)||(k==='open'&&!g.k)).map(g=>g.nm));buildMath();saveHash()});}

 // ---------- chart 2: where the difficulty sits ----------
 const Q9=Math.log(9),Q3=Math.log(3);
 const rows=[...Bm.map(b=>({k:'b',name:mShort(b.name),mean:b.d,a:b.a,sd:b.sd,sub:b.extra?'not in ECI: curve fitted here to '+b.n+' models; best '+pc(b.best)+' of '+b.items:b.n+' models scored',ci:b.mean_ci})),
  ...Op.slice().sort((a,b)=>a.mean-b.mean).map(c=>({k:'o',name:c.name,mean:c.d,a:c.a,sd:c.sd,sub:c.solved+' of '+c.n+' resolved by AI',ci:c.mean_ci})),
  ...Sh.filter(h=>h.n>=4).map(h=>({k:'s',name:h.name,mean:h.mean,bound:h.bound,sub:h.solved+' of '+h.n+' resolved by AI by '+h.end}))];
 const yl=r=>narrow?r.name.replace('Named open problems (Binder)','Binder').replace(' by mentions','').replace(' (Epoch)','').replace(' (computational geometry)','').replace('FrontierMath Open Problems','FM Open Problems').replace(' (undercounted)','').replace(', to 30 Jun 2026','').replace(', checked results only',', checked'):r.name,ys=rows.map(yl),t2=[];
 const seg=(sel,q,w,op)=>{const x=[],y=[];rows.forEach((r,i)=>{if(!sel(r))return;x.push(r.mean-q/r.a,r.mean+q/r.a,null);y.push(ys[i],ys[i],null)});return{x,y,type:'scatter',mode:'lines',line:{color:sel===isB?CB:CO,width:w},opacity:op,hoverinfo:'skip'}};
 const isB=r=>r.k==='b',isO=r=>r.k==='o';
 t2.push(seg(isB,Q9,3,0.45),seg(isB,Q3,9,0.9),seg(isO,Q9,3,0.45),seg(isO,Q3,9,0.9));
 [['b',CB],['o',CO]].forEach(([k,col])=>{const v=rows.map((r,i)=>[r,i]).filter(([r])=>r.k===k);
  t2.push({x:v.map(([r])=>r.mean),y:v.map(([,i])=>ys[i]),type:'scatter',mode:'markers',marker:{size:9,color:bg,line:{color:col,width:2}},
   customdata:v.map(([r])=>[mEsc(r.name),f1(r.mean),f1(r.sd),f1(r.mean-Q9/r.a),f1(r.mean+Q9/r.a),r.sub,r.ci?'<br>90% interval for the mean: '+f1(r.ci[0])+' to '+f1(r.ci[1]):'']),
   hovertemplate:'<b>%{customdata[0]}</b><br>mean difficulty: ECI %{customdata[1]}, spread (sd) %{customdata[2]}<br>10% solved at %{customdata[3]}, 90% at %{customdata[4]}<br>%{customdata[5]}%{customdata[6]}<extra></extra>'})});
 {const v=rows.map((r,i)=>[r,i]).filter(([r])=>r.k==='s');
  t2.push({x:v.map(([r])=>r.mean),y:v.map(([,i])=>ys[i]),type:'scatter',mode:'markers',marker:{size:10,color:CO,symbol:v.map(([r])=>r.bound?'triangle-right-open':'diamond-open'),line:{width:2,color:CO}},
   customdata:v.map(([r])=>[mEsc(r.name),(r.bound?'above ':'')+f1(r.mean),r.sub]),hovertemplate:'<b>%{customdata[0]}</b><br>mean difficulty: ECI %{customdata[1]} (spread borrowed from a larger collection)<br>%{customdata[2]}<extra></extra>'})}
 // dates along the top: when the frontier stood at each ECI (past the snapshot, at the pace of the last two years)
 const a2=[],sh2=[{type:'line',x0:top,x1:top,y0:0,y1:1,yref:'paper',line:{color:mut,width:1,dash:'dot'}}];
 const snapY=yearOf(MO.snapshot);
 for(let y=2023;y<=2029;y++){const d=y+'-01-01',past=d<=MO.snapshot,e=past?eciAt(d):top+MO.pace*(y-snapY);if(e==null||e>214||(narrow&&y%2))continue;
  a2.push({x:e,y:1,xref:'x',yref:'paper',text:(past?'':'<i>')+(narrow?'’'+String(y).slice(2):'Jan '+y)+(past?'':'</i>'),showarrow:false,yanchor:'bottom',yshift:2,font:{size:11,color:mut}});
  sh2.push({type:'line',x0:e,x1:e,y0:1,y1:1.012,yref:'paper',line:{color:mut,width:1}})}
 let nb=Bm.length,no=Op.length;
 [[0,'Benchmarks'],[nb,'Real-world open problems: fitted mean and spread'],[nb+no,'Short lists of open problems: mean only']].forEach(([k,t],q)=>a2.push({x:q?0:1,xref:'paper',y:k-0.5,yref:'y',text:'<b>'+t+'</b>',showarrow:false,xanchor:q?'left':'right',xshift:q?6:-4,yanchor:'top',yshift:-2,font:{size:11,color:mut}}));
 [nb,nb+no].forEach(k=>sh2.push({type:'line',x0:0,x1:1,xref:'paper',y0:k-0.5,y1:k-0.5,line:{color:line,width:1}}));
 Plotly.react('mrange',t2,{paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font,margin:{l:narrow?176:340,r:14,t:30,b:42},height:rows.length*25+80,hovermode:'closest',dragmode:false,showlegend:false,annotations:a2,shapes:sh2,hoverlabel:{font:{family:font.family,size:12}},
  xaxis:{range:[55,215],dtick:narrow?40:20,gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:true,title:{text:'ECI at which items are solved',font:{color:mut,size:12}}},
  yaxis:{type:'category',categoryorder:'array',categoryarray:ys,autorange:'reversed',tickfont:{color:ink,size:narrow?10.5:12},gridcolor:'rgba(0,0,0,0)',fixedrange:true,automargin:false}},cfg);
 el('mkey2').innerHTML='<span><i style="border-top:3px solid '+CB+';opacity:.5"></i>10% to 90% of a benchmark’s items solved</span><span><i style="border-top:7px solid '+CB+'"></i>25% to 75%</span>'
  +'<span><i style="border:2px solid '+CB+';width:9px;height:9px;border-radius:50%"></i>mean difficulty (50% solved)</span><span><i style="border-top:7px solid '+CO+'"></i>the same for open problems, from the fitted curve</span>'
  +'<span>◇ short list: mean only</span><span>▷ nothing resolved yet: the mean is above this</span><span>dotted line: frontier, '+snapMon+'; dates on top show when the frontier stood there (in italics: if it keeps rising '+MO.pace.toFixed(0)+' points a year)</span>';

 // ---------- table ----------
 const ms=S.sd_math_median,iv=c=>c?' <span style="color:'+mut+'">('+f1(c[0])+'–'+f1(c[1])+')</span>':'';
 const yrs=sd=>(2*Q9/(Math.PI/Math.sqrt(3))*sd/MO.pace).toFixed(1);
 const sw=c=>'<td><span class="sw" style="border-top-color:'+c+'"></span></td>';
 let h='<thead><tr><th></th><th>Set</th><th>Items</th><th>Best score, or share resolved by AI</th><th>Mean difficulty (ECI)</th><th>Spread of difficulty (sd, ECI points)</th><th>Spread ÷ median maths benchmark</th><th>Years from 10% to 90% at '+MO.pace.toFixed(0)+' points a year</th>'
  +'<th>Spread if fitted early<sup>1</sup></th><th>Spread: normal curve</th><th>Spread: long upper tail<sup>2</sup></th><th>Spread: AI 3 months ahead<sup>3</sup></th><th>6 months ahead</th></tr></thead><tbody>';
 const grp=t=>'<tr><td colspan="13" style="text-align:left;font-weight:600;padding-top:12px">'+t+'</td></tr>';
 h+=grp('Benchmarks');
 Bm.forEach(b=>{h+='<tr'+(b.extra?' title="Not in ECI. Logistic fitted here to the scores of '+b.n+' models, with capability fixed at their published ECI; intervals from '+b.boot+' parametric bootstrap draws."':'')+'>'+sw(CB)+'<td>'+mEsc(mShort(b.name))+(b.extra?' <span style="color:'+mut+'">(not in ECI)</span>':'')+'</td><td>'+(b.items||'—')+'</td><td>'+pc(b.best)+'</td><td>'+f1(b.d)+iv(b.mean_ci)+'</td><td>'+f1(b.sd)+iv(b.sd_ci)+'</td><td>'+(b.sd/ms).toFixed(2)+'</td><td>'+yrs(b.sd)+'</td><td>'+(b.early?f1(b.early.sd)+' <span style="color:'+mut+'">(all data: '+f1(b.refit.sd)+')</span>':'—')+'</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>'});
 h+=grp('Real-world open problems');
 Op.forEach(c=>{h+='<tr title="'+mEsc(c.note).replace(/"/g,'&quot;')+'">'+sw(CO)+'<td>'+mEsc(c.name)+'</td><td>'+c.n+'</td><td>'+pc(c.solved/c.n)+' ('+c.solved+') by '+c.end+'</td><td>'+f1(c.mean)+iv(c.mean_ci)+'</td><td>'+f1(c.sd)+iv(c.sd_ci)+'</td><td>'+(c.sd/ms).toFixed(2)+'</td><td>'+yrs(c.sd)+'</td><td>—</td><td>'+f1(c.fam.normal.sd)+'</td><td>'+f1(c.fam.loglog.sd)+'</td><td>'+f1(c.lead['3'].sd)+'</td><td>'+f1(c.lead['6'].sd)+'</td></tr>'});
 h+=grp('Short lists of open problems (slope borrowed, mean only)');
 Sh.forEach(c=>{h+='<tr>'+sw(CO)+'<td>'+mEsc(c.name)+'</td><td>'+c.n+'</td><td>'+c.solved+' of '+c.n+' by '+c.end+' <span style="color:'+mut+'">('+c.expected+' expected)<sup>4</sup></span></td><td>'+(c.bound?'above ':'')+f1(c.mean)+'</td><td>borrowed</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>'});
 el('mtable').innerHTML=h+'</tbody>';

 // ---------- summary and notes ----------
 const by=k=>Op.find(c=>c.key===k),bi=by('binder'),er=by('erdos'),fm=by('fm_open'),BmE=Bm.filter(b=>!b.extra),fe=Bm.find(b=>b.extra),lo=Math.min(...BmE.map(b=>b.sd)),hi=Math.max(...BmE.map(b=>b.sd));
 const bLo=BmE.find(b=>b.sd===lo),bHi=BmE.find(b=>b.sd===hi),rr=c=>(c.sd/ms).toFixed(1)+'× ('+(c.sd_ci[0]/ms).toFixed(1)+'–'+(c.sd_ci[1]/ms).toFixed(1)+')';
 el('msum').innerHTML='On the ECI scale, open maths problems look <b>about as spread out in difficulty as a typical maths benchmark</b>, and centred a little above today’s frontier. '
  +'The fitted spread (standard deviation) is '+f1(bi.sd)+' ECI points for '+bi.n+' named open problems from Damon Binder’s list, '+f1(er.sd)+' for '+er.n+' Erdős problems and '+f1(fm.sd)+' for Epoch’s '+fm.n+' FrontierMath Open Problems, '
  +'against a median of '+f1(ms)+' across the '+BmE.length+' maths benchmarks in ECI (from '+f1(lo)+' for '+mShort(bLo.name)+' to '+f1(hi)+' for '+mShort(bHi.name)+'). As ratios to that median: '+rr(bi)+', '+rr(er)+' and '+rr(fm)+', with 90% intervals. '
  +'Mean difficulty comes out at ECI '+f1(er.mean)+' to '+f1(bi.mean)+', where the frontier is '+f1(top)+'. These numbers rest on the bottom '+pc(Math.max(bi.solved/bi.n,er.solved/er.n))+' of each list, the part resolved so far, and on strong assumptions set out below the table; other reasonable choices move the spread between about '
  +f1(Math.min(...[bi,er,fm].flatMap(c=>[c.lead['3'].sd,c.lead['6'].sd,c.fam.normal.sd])))+' and '+f1(Math.max(...[bi,er,fm].flatMap(c=>[c.fam.loglog.sd,c.lead['3'].sd,c.lead['6'].sd])))+' points.'
  +(fe?' <b>Epoch’s FrontierMath Erdős</b>, '+fe.items+' Erdős problems still open in August 2026 and scored like a benchmark (best so far '+pc(fe.best)+'), is not part of ECI; a logistic fitted here to its '+fe.n+' scored models puts its mean at ECI '+f1(fe.d)+' ('+f1(fe.mean_ci[0])+'–'+f1(fe.mean_ci[1])+') with a spread of '+f1(fe.sd)+' ('+f1(fe.sd_ci[0])+'–'+f1(fe.sd_ci[1])+'), within the range of the open-problem lists above but resting on at most '+Math.round(fe.best*fe.items)+' problems solved by any one model.':'');
 const E=S.early_ratio_all;
 el('mnotes').innerHTML='<p><b>How to read it.</b> ECI gives each benchmark the curve score = sigmoid(slope × (ECI − difficulty)). If an item is solved once a model’s ECI passes the item’s own difficulty, that curve is the cumulative distribution of item difficulty within the benchmark: a logistic with mean equal to Epoch’s difficulty and standard deviation π ÷ (√3 × slope). A steep benchmark has items of similar difficulty; a shallow one, such as GSM8K, spans a wide range. '
  +'If single items are themselves solved only with some probability, the true spread of item difficulty is smaller than this, for benchmarks and open problems alike.</p>'
  +'<p><b>Thick steps.</b> For a benchmark, the best score any one model has reached so far. Epoch publishes no per-item results, so the share of items solved by at least one model, which can only be higher, is not known. For open problems, the share resolved by at least one AI, which is the only thing recorded. Against calendar time, a model is placed at its release date and a resolution at its own date; the thin fitted curves are evaluated at the public frontier’s ECI on each date.</p>'
  +'<p><b>Open problems.</b> A list of open problems has no scores, only the date an AI resolved each problem. On each date the capability at work is taken to be the public frontier’s ECI (the highest published ECI of any model released by then). A problem resolved while the frontier stood at one level has a difficulty between the previous level and that one; a problem still open has a difficulty above the frontier at the end of the data. The same two-parameter logistic is fitted to those intervals by maximum likelihood. '
  +'Intervals are from '+bi.boot+' resamples of the problems, each with every model’s ECI redrawn from its published interval. Short lists have too few resolutions for a spread, so they borrow the slope of a larger collection (Binder’s; the Erdős collection for the prize problems) and only their mean is fitted.</p>'
  +'<p><b>Why the numbers are soft.</b> (a) Only the lower tail is observed. The spread is that of a logistic matched to the first '+pc(bi.solved/bi.n)+' or so; a curve with a long upper tail fits the same data with a larger spread (the “long upper tail” column). '
  +'(b) The capability that resolved a problem is not known. Most of Binder’s resolutions since September are credited to unreleased models, which were ahead of the public frontier. Assuming a lead of 3 or 6 months (the last two columns; past '+snapMon+' the frontier is extended at '+MO.pace.toFixed(1)+' points a year) changes the spread, in different directions for different lists. '
  +'(c) A resolution needs someone to try. Problems that were within reach earlier but resolved in a later batch (74 of Binder’s 137 are dated September 2026) make the curve look steeper, and unattempted problems count as too hard. (d) Benchmark scores are single runs at modest cost; open problems were resolved with as much effort as anyone chose to spend, up to thousands of agents. That mostly shifts the mean, so the comparison of spreads is safer than the comparison of means. '
  +'(e) Many of Binder’s resolutions are unverified claims; counting only accepted or machine-checked results gives the “checked results only” row.</p>'
  +'<p><sup>1</sup> A back-test of fitting a curve to a lower tail: each benchmark’s logistic refitted using only models released before its best score first passed '+pc(MO.early_cut)+', with capability fixed at today’s ECI. Across the '+E.n+' benchmarks (all areas) where this can be done, the early spread is '+E.median.toFixed(2)+' times the all-data spread at the median (quartiles '+E.q25.toFixed(2)+' and '+E.q75.toFixed(2)+'), so an early fit has been roughly right, and if anything a little too narrow. '
  +'<sup>2</sup> A Gumbel-shaped curve, exp(−exp(−z)), which approaches 100% slowly. <sup>3</sup> The capability at work on each date is the public frontier’s 3 (or 6) months later. <sup>4</sup> Resolutions expected by then if the list were as hard as the larger collection whose slope it borrows.</p>'
  +'<p><b>Sources.</b> Named open problems: Damon Binder, <a href="https://defensesindepth.bio/quantifying-the-mathocalypse/">Quantifying the mathocalypse</a> (2 Dec 2026), 970 problems ranked by mentions in zbMATH, of which 634 were open at the start of 2026 and not later resolved by people alone; the Millennium, Smale, Hilbert and Landau lists are subsets of it. '
  +'Erdős problems: Terence Tao’s <a href="https://github.com/teorth/erdosproblems">database</a> and its wiki of AI contributions (full solutions by AI, or by people with AI; frozen 30 Jun 2026; problems found already solved in the literature are left out). The site stopped tracking solved problems in October 2026, so the row to December undercounts. '
  +'FrontierMath Open Problems, Ben Green’s 100 problems, The Open Problems Project, Thurston’s questions and the top 10 Erdős problems: <a href="https://github.com/tecunningham/ai-discovery-data">ai-discovery-data</a>, with statuses read in August and September 2026 (Green’s list as of its December 2025 revision; the top 10 brought up to December from the other two sources). '
  +'FrontierMath Erdős: Epoch’s <a href="https://epoch.ai/latest/announcing-frontiermath-erdos">benchmark</a> of 68 Erdős problems open as of August 2026, chosen by Thomas Bloom and checked in Lean, from Epoch’s data download of 8 Dec 2026; two of its models (Gemini 4 Neon and Hydrogen) are newer than this page’s 18 Nov ECI snapshot and use their ECI from the 8 Dec data. '
  +'Benchmarks: Epoch’s published difficulty and slope. The International Mathematical Olympiad is not an ECI benchmark; OTIS Mock AIME (competition problems) and ProofBench (proofs) are the nearest. Hover a row of the table for what its collection counts. Built by <code>scripts/open_problems_data.py</code> and <code>scripts/math_open.py</code>.</p>';
}
// Move the set labels on the first chart so they stay readable. Each label is tried at offsets above and below its point, on
// either side and with longer leaders. A spot is ruled out if the label overlaps another label, leaves the plot, or its leader
// crosses another label's leader or box; among the rest, the one covering and crossing the fewest drawn lines, nearest its own spot, wins.
function mDeclutter(gd){
 const L=gd._fullLayout;if(!L||!L._size||!L.annotations)return;
 const S=L._size,xa=L.xaxis,ya=L.yaxis,cv=mDeclutter.cv||(mDeclutter.cv=document.createElement('canvas').getContext('2d'));
 cv.font='600 11px Public Sans, system-ui, sans-serif';
 const px=x=>S.l+xa.l2p(xa.d2l(x)),py=y=>S.t+ya.l2p(ya.d2l(y));
 // points along every drawn line (steps drawn as horizontal then vertical), every 2 px, in a grid of 4-px cells
 const G=new Map(),key=(x,y)=>(x>>2)*10000+(y>>2),add=(x,y)=>G.set(key(x,y),1);
 (gd._fullData||[]).forEach(t=>{if(!t.visible||!/lines/.test(t.mode||'')||!t.x)return;let x0=null,y0=null;
  const seg=(a,b,c,d)=>{const n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/2));for(let q=0;q<=n;q++)add(a+(c-a)*q/n,b+(d-b)*q/n)};
  for(let k=0;k<t.x.length;k++){if(t.x[k]==null||t.y[k]==null){x0=null;continue}const x1=px(t.x[k]),y1=py(t.y[k]);if(!isFinite(x1)||!isFinite(y1))continue;
   if(x0!=null){if(t.line&&t.line.shape==='hv'){seg(x0,y0,x1,y0);seg(x1,y0,x1,y1)}else seg(x0,y0,x1,y1)}
   x0=x1;y0=y1}});
 const inBox=b=>{let n=0;for(let x=b[0];x<b[2];x+=4)for(let y=b[1];y<b[3];y+=4)if(G.has(key(x,y)))n++;return n};
 // drawn lines a leader passes over, skipping the few px next to its own point
 const onLeader=(x0,y0,x1,y1)=>{const d=Math.hypot(x1-x0,y1-y0),n=Math.ceil(d/4);let c=0;for(let q=0;q<=n;q++){const f=q/n;if(f*d<6)continue;if(G.has(key(x0+(x1-x0)*f,y0+(y1-y0)*f)))c++}return c};
 const cross=(a,b)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));
  return o(a[0],a[1],b[0])!==o(a[0],a[1],b[1])&&o(b[0],b[1],a[0])!==o(b[0],b[1],a[1])};
 const segBox=(sg,b)=>{const[[x0,y0],[x1,y1]]=sg;for(let q=1;q<20;q++){const x=x0+(x1-x0)*q/20,y=y0+(y1-y0)*q/20;if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])return true}return false};
 const A=gd.layout.annotations.map(a=>Object.assign({},a)),boxes=[],legs=[],H=16,pad=2;
 const idx=A.map((a,i)=>i).filter(i=>A[i].name&&A[i].showarrow);
 idx.forEach(i=>{const a=A[i];a._X=px(a.x);a._Y=py(a.y);a._w=cv.measureText(a.text.replace(/<[^>]+>/g,'')).width+8});
 idx.sort((i,j)=>A[i]._Y-A[j]._Y);
 const box=(a,ax,ay,right)=>{const x0=right?a._X+ax-a._w:a._X+ax,y0=a._Y+ay-H/2;return[x0,y0,x0+a._w,y0+H]};
 const over=b=>boxes.some(q=>b[0]<q[2]+pad&&q[0]<b[2]+pad&&b[1]<q[3]+pad&&q[1]<b[3]+pad);
 const inside=b=>b[0]>=S.l&&b[2]<=S.l+S.w&&b[1]>=S.t&&b[3]<=S.t+S.h;
 idx.forEach(i=>{const a=A[i],right0=a.xanchor==='right',L0=Math.abs(a.ax);let best=null;
  for(let k=-16;k<=16;k++)for(const right of[right0,!right0])for(const len of[L0,L0+25,L0+55,L0+95]){
   const ax=right?-len:len,ay=a.ay+k*(H/2+1),b=box(a,ax,ay,right);if(over(b)||!inside(b))continue;
   const sg=[[a._X,a._Y],[a._X+ax,a._Y+ay]];if(legs.some(l=>cross(l,sg))||boxes.some(q=>segBox(sg,q))||legs.some(l=>segBox(l,b)))continue;
   const cost=inBox(b)*4+onLeader(a._X,a._Y,a._X+ax,a._Y+ay)*3+Math.abs(k)*0.5+(right!==right0?3:0)+(len-L0)/12;
   if(!best||cost<best.cost)best={ax,ay,right,b,sg,cost}}
  if(!best){const b=box(a,a.ax,a.ay,right0);best={ax:a.ax,ay:a.ay,right:right0,b,sg:[[a._X,a._Y],[a._X+a.ax,a._Y+a.ay]]}}
  a.ax=best.ax;a.ay=best.ay;a.xanchor=best.right?'right':'left';boxes.push(best.b);legs.push(best.sg)});
 A.forEach(a=>{delete a._X;delete a._Y;delete a._w});
 Plotly.relayout(gd,{annotations:A});
}
document.querySelectorAll('[data-my]').forEach(b=>b.onclick=()=>{mY=b.dataset.my;syncTabs();build();saveHash()});
document.querySelectorAll('[data-mx]').forEach(b=>b.onclick=()=>{mX=b.dataset.mx;mFit=null;syncTabs();build();saveHash()});
document.getElementById('mfit').onchange=e=>{mFit=e.target.checked;build();saveHash()};
document.getElementById('mold').onchange=e=>{mOld=e.target.checked;build();saveHash()};
document.querySelectorAll('[data-mg]').forEach(b=>b.onclick=()=>{mG=b.dataset.mg;syncTabs();build();saveHash()});
