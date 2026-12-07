// ---- sixth tab: the maths benchmarks, and lists of open maths problems placed on the same ECI scale ----
// Data: data/math_open.json (MO), built by scripts/math_open.py. A benchmark's logistic in ECI is read as the cumulative
// distribution of its items' difficulty; for a list of open problems the same curve is fitted to the dates AIs resolved them.
// Spliced into scripts/page_template.html by build_page.py.
let mY='linear';
const M_SHOW=['binder','fm_open','erdos'];   // collections drawn on the first chart (the rest are in the range chart and the table)
const mSig=z=>1/(1+Math.exp(-z)),mLogit=p=>Math.log(p/(1-p)),mEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const mShort=n=>n.replace('FrontierMath-','FrontierMath ').replace('-Private','').replace('-v2',' v2').replace('Tiers-1-3','Tiers 1–3').replace('Tier-4','Tier 4').replace('-2025-02-28',' (Feb 2025)').replace('-2025-07-01',' (Jul 2025)').replace(' 2024-2025','');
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

 // ---------- chart 1: share solved against ECI ----------
 const X0=85,X1=224,ty=p=>mY==='logodds'?mLogit(Math.min(0.995,Math.max(0.005,p))):p;
 const xs=[];for(let x=X0;x<=X1;x+=0.5)xs.push(x);
 const tr=[],ann=[];
 Bm.forEach((b,i)=>{const pts=(raw.get(b.name)||{p:[]}).p.filter(p=>RAW.models[p[0]][3]!=null);
  tr.push({x:pts.map(p=>RAW.models[p[0]][3]),y:pts.map(p=>ty(p[1])),type:'scatter',mode:'markers',marker:{size:5,color:CB,opacity:0.22},
   customdata:pts.map(p=>[mEsc(RAW.models[p[0]][0]),pc(p[1]),mShort(b.name)]),hovertemplate:'<b>%{customdata[0]}</b><br>%{customdata[2]}: %{customdata[1]}<br>ECI %{x:.1f}<extra></extra>'});
  tr.push({x:xs,y:xs.map(x=>ty(mSig(b.a*(x-b.d)))),type:'scatter',mode:'lines',line:{color:CB,width:1.6},hoverinfo:'skip'});
  // direct label on the curve, at a height that steps down from the easiest benchmark to the hardest
  const p=narrow?null:Math.max(0.12,0.93-i*0.115);
  if(p)ann.push({x:b.d+mLogit(p)/b.a,y:ty(p),xref:'x',yref:'y',text:mShort(b.name),showarrow:false,xanchor:'right',xshift:-5,font:{size:11,color:ink},bgcolor:css('--labelbg'),borderpad:1})});
 Op.filter(c=>M_SHOW.includes(c.key)).forEach((c,i)=>{
  tr.push({x:xs,y:xs.map(x=>ty(mSig(c.a*(x-c.d)))),type:'scatter',mode:'lines',line:{color:CO,width:1.6,dash:'dash'},hoverinfo:'skip'});
  tr.push({x:c.pts.map(p=>p[0]),y:c.pts.map(p=>ty(p[1])),type:'scatter',mode:'lines+markers',line:{color:CO,width:2,shape:'hv'},marker:{size:8,color:CO,line:{color:bg,width:1.5}},
   customdata:c.pts.map(p=>[mEsc(c.name),pc(p[1]),Math.round(p[1]*c.n),c.n,p[2]]),hovertemplate:'<b>%{customdata[0]}</b><br>%{customdata[1]} resolved by AI (%{customdata[2]} of %{customdata[3]}) by %{customdata[4]}<br>public frontier then: ECI %{x:.1f}<extra></extra>'});
  const p=narrow?null:[0.62,0.86,0.74][i%3];
  if(p)ann.push({x:c.d+mLogit(p)/c.a,y:ty(p),xref:'x',yref:'y',text:c.name.replace(/,? (all|to) .*$/,'').replace(' (Epoch)',''),showarrow:false,xanchor:'left',xshift:6,font:{size:11,color:ink},bgcolor:css('--labelbg'),borderpad:1})});
 const yr=mY==='logodds'?[ty(0.005),ty(0.995)]:[-0.02,1.02],tv=mY==='logodds'?[0.01,0.05,0.2,0.5,0.8,0.95,0.99]:[0,0.25,0.5,0.75,1];
 ann.push({x:top,y:1,xref:'x',yref:'paper',text:'frontier, '+snapMon+' ('+f1(top)+')',showarrow:false,xanchor:'right',yanchor:'bottom',xshift:-3,font:{size:11,color:mut}});
 Plotly.react('mcurve',tr,{paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font,margin:{l:narrow?42:54,r:12,t:22,b:42},height:narrow?380:500,hovermode:'closest',dragmode:narrow?false:'zoom',showlegend:false,annotations:ann,hoverlabel:{font:{family:font.family,size:12}},
  shapes:[{type:'line',x0:top,x1:top,y0:0,y1:1,yref:'paper',line:{color:mut,width:1,dash:'dot'}}],
  xaxis:{range:[X0,X1],gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:narrow,title:{text:'ECI',font:{color:mut,size:12}}},
  yaxis:{range:yr,tickvals:tv.map(ty),ticktext:tv.map(v=>Math.round(100*v)+'%'),gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:narrow,title:narrow?undefined:{text:'Share of items solved',font:{color:mut,size:12}}}},cfg);
 el('mkey').innerHTML='<span><i style="border-top-color:'+CB+'"></i>maths benchmark: Epoch’s fitted curve, with each model’s score</span>'
  +'<span><i style="border-top-color:'+CO+'"></i>open problems: share resolved by AI so far, against the public frontier’s ECI at the time</span>'
  +'<span><i style="border-top:2px dashed '+CO+'"></i>the same curve fitted to them (an extrapolation above the frontier)</span>';

 // ---------- chart 2: where the difficulty sits ----------
 const Q9=Math.log(9),Q3=Math.log(3);
 const rows=[...Bm.map(b=>({k:'b',name:mShort(b.name),mean:b.d,a:b.a,sd:b.sd,sub:b.n+' models scored'})),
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
 Bm.forEach(b=>{h+='<tr>'+sw(CB)+'<td>'+mEsc(mShort(b.name))+'</td><td>—</td><td>'+pc(b.best)+'</td><td>'+f1(b.d)+'</td><td>'+f1(b.sd)+'</td><td>'+(b.sd/ms).toFixed(2)+'</td><td>'+yrs(b.sd)+'</td><td>'+(b.early?f1(b.early.sd)+' <span style="color:'+mut+'">(all data: '+f1(b.refit.sd)+')</span>':'—')+'</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>'});
 Op.forEach(c=>{h+='<tr title="'+mEsc(c.note).replace(/"/g,'&quot;')+'">'+sw(CO)+'<td>'+mEsc(c.name)+'</td><td>'+c.n+'</td><td>'+pc(c.solved/c.n)+' ('+c.solved+') by '+c.end+'</td><td>'+f1(c.mean)+iv(c.mean_ci)+'</td><td>'+f1(c.sd)+iv(c.sd_ci)+'</td><td>'+(c.sd/ms).toFixed(2)+'</td><td>'+yrs(c.sd)+'</td><td>—</td><td>'+f1(c.fam.normal.sd)+'</td><td>'+f1(c.fam.loglog.sd)+'</td><td>'+f1(c.lead['3'].sd)+'</td><td>'+f1(c.lead['6'].sd)+'</td></tr>'});
 Sh.forEach(c=>{h+='<tr>'+sw(CO)+'<td>'+mEsc(c.name)+'</td><td>'+c.n+'</td><td>'+c.solved+' of '+c.n+' by '+c.end+' <span style="color:'+mut+'">('+c.expected+' expected)<sup>4</sup></span></td><td>'+(c.bound?'above ':'')+f1(c.mean)+'</td><td>borrowed</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>'});
 el('mtable').innerHTML=h+'</tbody>';

 // ---------- summary and notes ----------
 const by=k=>Op.find(c=>c.key===k),bi=by('binder'),er=by('erdos'),fm=by('fm_open'),lo=Math.min(...Bm.map(b=>b.sd)),hi=Math.max(...Bm.map(b=>b.sd));
 const bLo=Bm.find(b=>b.sd===lo),bHi=Bm.find(b=>b.sd===hi),rr=c=>(c.sd/ms).toFixed(1)+'× ('+(c.sd_ci[0]/ms).toFixed(1)+'–'+(c.sd_ci[1]/ms).toFixed(1)+')';
 el('msum').innerHTML='On the ECI scale, open maths problems look <b>about as spread out in difficulty as a typical maths benchmark</b>, and centred a little above today’s frontier. '
  +'The fitted spread (standard deviation) is '+f1(bi.sd)+' ECI points for '+bi.n+' named open problems from Damon Binder’s list, '+f1(er.sd)+' for '+er.n+' Erdős problems and '+f1(fm.sd)+' for Epoch’s '+fm.n+' FrontierMath Open Problems, '
  +'against a median of '+f1(ms)+' across the '+Bm.length+' maths benchmarks in ECI (from '+f1(lo)+' for '+mShort(bLo.name)+' to '+f1(hi)+' for '+mShort(bHi.name)+'). As ratios to that median: '+rr(bi)+', '+rr(er)+' and '+rr(fm)+', with 90% intervals. '
  +'Mean difficulty comes out at ECI '+f1(er.mean)+' to '+f1(bi.mean)+', where the frontier is '+f1(top)+'. These numbers rest on the bottom '+pc(Math.max(bi.solved/bi.n,er.solved/er.n))+' of each list, the part resolved so far, and on strong assumptions set out below the table; other reasonable choices move the spread between about '
  +f1(Math.min(...[bi,er,fm].flatMap(c=>[c.lead['3'].sd,c.lead['6'].sd,c.fam.normal.sd])))+' and '+f1(Math.max(...[bi,er,fm].flatMap(c=>[c.fam.loglog.sd,c.lead['3'].sd,c.lead['6'].sd])))+' points.';
 const E=S.early_ratio_all;
 el('mnotes').innerHTML='<p><b>How to read it.</b> ECI gives each benchmark the curve score = sigmoid(slope × (ECI − difficulty)). If an item is solved once a model’s ECI passes the item’s own difficulty, that curve is the cumulative distribution of item difficulty within the benchmark: a logistic with mean equal to Epoch’s difficulty and standard deviation π ÷ (√3 × slope). A steep benchmark has items of similar difficulty; a shallow one, such as GSM8K, spans a wide range. '
  +'If single items are themselves solved only with some probability, the true spread of item difficulty is smaller than this, for benchmarks and open problems alike.</p>'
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
  +'Benchmarks: Epoch’s published difficulty and slope. The International Mathematical Olympiad is not an ECI benchmark; OTIS Mock AIME (competition problems) and ProofBench (proofs) are the nearest. Hover a row of the table for what its collection counts. Built by <code>scripts/open_problems_data.py</code> and <code>scripts/math_open.py</code>.</p>';
}
document.querySelectorAll('[data-my]').forEach(b=>b.onclick=()=>{mY=b.dataset.my;syncTabs();build();saveHash()});
