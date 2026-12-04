// ---- fifth tab: cost, tokens and steps of benchmark runs over model release date ----
// Data: data/cost_time.json (CT), built by scripts/cost_time.py from the cost, token and step columns that 16 benchmark
// files in Epoch's benchmark_data.zip report. Spliced into scripts/page_template.html by build_page.py.
let cM='cost',cLab='';
const CIX={cost:5,tok:6,steps:7},CNAME={cost:'cost',tok:'tokens',steps:'steps or time'};
const cFmt=(v,m)=>(m==='cost'?'$':'')+(v>=1e9?(v/1e9).toFixed(2)+'B':v>=1e6?(v/1e6).toFixed(2)+'M':v>=1e4?(v/1e3).toFixed(0)+'k':v>=100?v.toFixed(0):v>=1?String(+v.toFixed(2)):String(+v.toPrecision(2)));
// least-squares line of log10(y) on time in years: f is the factor y multiplies by each year
function cTrend(ds,ys){const n=ds.length;if(n<2)return null;const t=ds.map(yearOf),ly=ys.map(Math.log10),mx=t.reduce((a,b)=>a+b)/n,my=ly.reduce((a,b)=>a+b)/n;
 let sxy=0,sxx=0;t.forEach((v,i)=>{sxy+=(v-mx)*(ly[i]-my);sxx+=(v-mx)**2});if(!(sxx>0))return null;const b=sxy/sxx;
 return{b,a:my-b*mx,f:10**b,span:Math.max(...t)-Math.min(...t),at:d=>10**(my+b*(yearOf(d)-mx))}}
const cMon=d=>['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+d.slice(5,7)-1]+' '+d.slice(0,4);
const cTimes=f=>'×'+(f>=10?f.toFixed(0):f.toFixed(1));
// models that set a new ECI record (published ECI, all labs; one model per release date, the highest)
function cRecords(){const day=new Map();M.forEach(o=>{if(o.shown&&Number.isFinite(o.pub)&&(!day.has(o.d)||day.get(o.d).pub<o.pub))day.set(o.d,o)});
 let best=-1e9;return[...day.values()].sort((a,b)=>a.d<b.d?-1:1).filter(o=>o.pub>best&&(best=o.pub,true))}
function buildCost(){
 if(!CT||!CT.benches){document.getElementById('cplot').textContent='No cost data has been built yet (scripts/cost_time.py).';return}
 const ink=css('--ink'),mut=css('--muted'),grid=css('--grid'),acc=css('--accent'),bg=css('--bg'),line=css('--line');
 const font={family:'Public Sans, system-ui, sans-serif',color:ink,size:12},cfg={responsive:true,displaylogo:false,modeBarButtonsToRemove:['lasso2d','select2d','autoScale2d']};
 const W=document.getElementById('ctab').clientWidth||document.documentElement.clientWidth-32,narrow=W<600;
 const byName=new Map(M.map(o=>[o.m,o])),eciOf=g=>{const o=g&&byName.get(g);return o&&Number.isFinite(o.pub)?o.pub:null};
 document.getElementById('lede').textContent='';
 document.getElementById('cidxwrap').hidden=cM!=='cost';
 // ---- one cost number per model, against release date ----
 if(cM==='cost'){
  const IM=CT.index.models,ci=new Map(IM.map(r=>[r[0],r])),rec=cRecords().filter(o=>ci.has(o.m));
  const tAll=cTrend(rec.map(o=>o.d),rec.map(o=>ci.get(o.m)[3])),r25=rec.filter(o=>o.d>='2025-01-01'),t25=cTrend(r25.map(o=>o.d),r25.map(o=>ci.get(o.m)[3]));
  const hi=r=>!cLab||r[1]===cLab,tr=[];
  [1,0].forEach(multi=>{const v=IM.filter(r=>(r[4]>1)==!!multi);
   tr.push({x:v.map(r=>r[2]),y:v.map(r=>r[3]),type:'scatter',mode:'markers',name:multi?'Model, costs on 2 or more benchmarks':'Model, cost on 1 benchmark',
    marker:{size:v.map(r=>cLab&&hi(r)?8:6),symbol:multi?'circle':'circle-open',color:v.map(r=>cLab&&hi(r)?acc:mut),opacity:v.map(r=>cLab?(hi(r)?0.95:0.18):0.5),line:{width:multi?0:1.2}},
    customdata:v.map(r=>[r[0].replace(/</g,''),r[1],r[2],cFmt(r[3],'cost'),r[4],eciOf(r[0])!=null?'<br>ECI '+eciOf(r[0]).toFixed(1):'']),
    hovertemplate:'<b>%{customdata[0]}</b> (%{customdata[1]})<br>released %{customdata[2]}<br>cost index %{customdata[3]} per task, from %{customdata[4]} benchmark(s)%{customdata[5]}<extra></extra>'})});
  if(tAll){const x0=rec[0].d,x1=RAW.snapshot;tr.push({x:[x0,x1],y:[tAll.at(x0),tAll.at(x1)],type:'scatter',mode:'lines',name:'Trend of record-setters ('+cTimes(tAll.f)+' a year)',line:{color:acc,width:1.6,dash:'dash'},hoverinfo:'skip'})}
  tr.push({x:rec.map(o=>o.d),y:rec.map(o=>ci.get(o.m)[3]),type:'scatter',mode:'lines+markers',name:'Models that set a new ECI record',line:{color:ink,width:2},marker:{size:8,color:ink,line:{color:bg,width:1.5}},
   customdata:rec.map(o=>[o.m.replace(/</g,''),o.l,o.d,cFmt(ci.get(o.m)[3],'cost'),ci.get(o.m)[4],o.pub.toFixed(1)]),
   hovertemplate:'<b>%{customdata[0]}</b> (%{customdata[1]})<br>released %{customdata[2]}, ECI %{customdata[5]}<br>cost index %{customdata[3]} per task, from %{customdata[4]} benchmark(s)<extra></extra>'});
  // direct labels on record-setters, thinned so neighbours in time do not collide
  const ann=[];let last=-Infinity;const gap=(narrow?420:95)*DAY;
  rec.slice().reverse().forEach(o=>{const t=+new Date(o.d);if(Math.abs(last-t)<gap)return;last=t;
   ann.push({x:o.d,y:Math.log10(ci.get(o.m)[3]),xref:'x',yref:'y',text:o.m.replace(/</g,''),showarrow:false,xanchor:'right',yanchor:'bottom',xshift:-4,yshift:5,font:{size:11,color:ink},bgcolor:css('--labelbg'),borderpad:1})});
  Plotly.react('cidx',tr,{paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font,margin:{l:narrow?46:62,r:12,t:10,b:30},height:narrow?340:440,hovermode:'closest',dragmode:narrow?false:'zoom',annotations:ann,showlegend:false,hoverlabel:{font:{family:font.family,size:12}},
   xaxis:{type:'date',range:[RAW.start,new Date(+new Date(RAW.snapshot)+30*DAY).toISOString().slice(0,10)],gridcolor:grid,zeroline:false,tickfont:{color:mut},fixedrange:narrow},
   yaxis:{type:'log',gridcolor:grid,zeroline:false,tickfont:{color:mut},tickprefix:'$',dtick:1,fixedrange:narrow,title:narrow?undefined:{text:'Cost index: ≈ $ per task on a typical benchmark',font:{color:mut,size:12}}}},cfg);
  document.getElementById('ckey0').innerHTML='<span><i style="border-top-color:'+ink+'"></i>models that set a new ECI record</span><span><i style="border-top:2px dashed '+acc+'"></i>their trend'+(tAll?' ('+cTimes(tAll.f)+' a year)':'')+'</span>'
   +'<span><i style="border-top:0;width:9px;height:9px;border-radius:50%;background:'+mut+';opacity:.6"></i>other models, costs on 2 or more benchmarks</span><span><i style="border:1.2px solid '+mut+';width:9px;height:9px;border-radius:50%"></i>cost on 1 benchmark</span>';
  const a=rec[0],z=rec[rec.length-1];
  document.getElementById('csum').textContent=rec.length<3||!tAll?'':'Models at the ECI frontier have become more expensive to run on benchmarks. Among the '+rec.length+' models that set a new ECI record and have a reported cost, the fitted trend multiplies by '
   +cTimes(tAll.f).slice(1)+' a year'+(t25?' ('+cTimes(t25.f).slice(1)+' since 2025)':'')+': from about '+cFmt(+tAll.at(a.d).toPrecision(2),'cost')+' a task in '+cMon(a.d)+' to about '+cFmt(+tAll.at(z.d).toPrecision(2),'cost')+' in '+cMon(z.d)
   +'. Individual models scatter widely around it. The index is one number per model, fitted from '+CT.index.pairs+' reported costs on '+CT.index.benchmarks.length+' benchmarks; a typical reported cost is within a factor of '+CT.index.resid_factor+' of what it predicts.';
 }
 // ---- one panel per benchmark: every run that reports the measure ----
 const k=CIX[cM],P=CT.benches.map(b=>{const runs=b.runs.filter(r=>r[k]!=null);
  // runs that set a new best score on this benchmark, in order of release (ties on a date: the higher score)
  let best=-Infinity;const top=[];runs.forEach((r,i)=>{if(r[4]!=null&&r[4]>best){if(top.length&&runs[top[top.length-1]][3]===r[3])top.pop();best=r[4];top.push(i)}});
  const tr=top.length>=5?cTrend(top.map(i=>runs[i][3]),top.map(i=>runs[i][k])):null;
  return{b,runs,top,tr:tr&&tr.span>=1?tr:null}}).filter(o=>o.runs.length).sort((u,v)=>v.runs.length-u.runs.length);
 const C=W>=1000?4:W>=760?3:W>=480?2:1,R=Math.ceil(P.length/C),PH=narrow?200:225,mt=40,mb=30,ml=narrow?40:48,mr=10,hg=narrow?40:52,vg=58,H=R*PH+mt+mb;
 const Wp=W-ml-mr,Hp=H-mt-mb,pw=(Wp-(C-1)*hg)/C,ph=(Hp-(R-1)*vg)/R,tr=[];
 const layout={paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font:Object.assign({},font,{size:10}),margin:{l:ml,r:mr,t:mt,b:mb},height:H,showlegend:false,hovermode:'closest',dragmode:narrow?false:'zoom',annotations:[],hoverlabel:{font:{family:font.family,size:12}}};
 P.forEach((o,j)=>{const c=j%C,r=Math.floor(j/C),s=j?j+1:'',xa='x'+s,ya='y'+s,x0=(c*(pw+hg))/Wp,y1=1-(r*(ph+vg))/Hp;
  const lv=o.runs.map(q=>Math.log10(q[k])),dec=Math.max(...lv)-Math.min(...lv),ts=o.runs.map(q=>+new Date(q[3])),t0=Math.min(...ts),t1=Math.max(...ts),pad=Math.max(25*DAY,(t1-t0)*0.07);
  layout['xaxis'+s]={domain:[x0,x0+pw/Wp],anchor:ya,type:'date',range:[new Date(t0-pad).toISOString().slice(0,10),new Date(t1+pad).toISOString().slice(0,10)],gridcolor:grid,zeroline:false,showline:true,linecolor:line,tickfont:{size:9,color:mut},nticks:4,fixedrange:narrow};
  layout['yaxis'+s]={domain:[y1-ph/Hp,y1],anchor:xa,type:'log',gridcolor:grid,zeroline:false,showline:true,linecolor:line,tickfont:{size:9,color:mut},dtick:dec>=1.2?1:'D2',tickprefix:cM==='cost'?'$':'',fixedrange:narrow};
  layout.annotations.push({xref:'paper',yref:'paper',x:x0,y:y1,xanchor:'left',yanchor:'bottom',yshift:3,showarrow:false,align:'left',
   text:'<b>'+o.b.name.replace(/</g,'&lt;')+'</b><br><span style="color:'+mut+'">'+o.b.cols[cM].replace(/</g,'&lt;')+' · '+o.runs.length+' runs'+(o.tr?' · record runs '+cTimes(o.tr.f)+' a year':'')+'</span>',font:{size:narrow?9.5:10.5,color:ink},
   hovertext:o.b.name+(o.b.in_eci?' (in ECI)':' (not in ECI)')+'<br>y: the file’s “'+o.b.cols[cM]+'” column; score: its “'+o.b.score+'” column'+(o.tr?'<br>Runs that set a new best score: '+CNAME[cM]+' multiplies by '+o.tr.f.toFixed(2)+' a year ('+o.top.length+' runs over '+o.tr.span.toFixed(1)+' years)':'')});
  const cd=q=>[q[0].replace(/</g,''),q[2],q[3],cFmt(q[k],cM),q[4]!=null?String(+q[4].toPrecision(4)):'n/a',eciOf(q[1])!=null?'<br>model’s ECI '+eciOf(q[1]).toFixed(1):''];
  const ht='<b>%{customdata[0]}</b> (%{customdata[1]})<br>released %{customdata[2]}<br>'+o.b.cols[cM].replace(/%/g,'%%')+': %{customdata[3]}<br>'+o.b.score.replace(/%/g,'%%')+': %{customdata[4]}%{customdata[5]}<extra></extra>';
  const hi=q=>!cLab||q[2]===cLab;
  tr.push({x:o.runs.map(q=>q[3]),y:o.runs.map(q=>q[k]),xaxis:xa,yaxis:ya,type:'scatter',mode:'markers',name:o.b.name,marker:{size:o.runs.map(q=>cLab&&hi(q)?7:5),color:o.runs.map(q=>cLab&&hi(q)?acc:mut),opacity:o.runs.map(q=>cLab?(hi(q)?0.95:0.15):0.45)},customdata:o.runs.map(cd),hovertemplate:ht});
  const tp=o.top.map(i=>o.runs[i]);
  tr.push({x:tp.map(q=>q[3]),y:tp.map(q=>q[k]),xaxis:xa,yaxis:ya,type:'scatter',mode:'lines+markers',name:o.b.name+', best score so far',line:{color:ink,width:1.6},marker:{size:6.5,color:ink,line:{color:bg,width:1}},customdata:tp.map(cd),hovertemplate:ht.replace('<extra></extra>','<br><i>best score so far on this benchmark</i><extra></extra>')})});
 Plotly.react('cplot',tr,layout,cfg);
 document.getElementById('ckey').innerHTML='<span><i style="border-top:0;width:9px;height:9px;border-radius:50%;background:'+mut+';opacity:.55"></i>one run: a model at one harness or reasoning setting</span><span><i style="border-top-color:'+ink+'"></i>runs that set a new best score on that benchmark</span>';
 document.getElementById('cph').textContent=cM==='cost'?'What each benchmark run cost':cM==='tok'?'Tokens used by each benchmark run':'Steps or time taken by each benchmark run';
 document.getElementById('cnotes').innerHTML='<p><b>What is plotted.</b> Every run in Epoch’s benchmark files that reports a '+(cM==='cost'?'dollar cost':cM==='tok'?'token count':'step count or duration')+', against the release date of its model. Each y-axis is the file’s own column, named under the panel title, so units differ between panels: per task, per run, or for the whole benchmark. All axes are logarithmic. The dark line joins the runs that set a new best score on that benchmark among runs reporting the measure; “record runs ×N a year” is a least-squares trend through them, shown when there are five or more spanning a year. With so few runs these trends are rough, and early record runs were often cheap models, which steepens them.</p>'
  +(cM!=='cost'?'':'<p><b>Cost index.</b> Costs differ by orders of magnitude between benchmarks, so the top chart fits log<sub>10</sub>(cost) = model effect + benchmark effect by least squares, using each model’s best-scoring version on each benchmark, and plots 10<sup>model effect</sup>: roughly, dollars per task on a typical benchmark. R² is '+CT.index.r2+'. A model with a cost on one benchmark (hollow) can be off by a factor of two or more. ECI and the record-setting models come from the dashboard’s '+RAW.snapshot+' snapshot.</p>')
  +'<p><b>Caveats.</b> '+(cM==='cost'?'A cost is what that benchmark’s runner paid: list price × tokens used, with their harness and reasoning setting, at prices on the day. It is not a price per token, and later price cuts are not applied. Many of the newest rows have a score but no cost yet, and several benchmarks stopped reporting costs partway (ARC-AGI in July 2026), so the right-hand edge is thin. ':cM==='tok'?'Token columns mix total and output-only counts, and only ALE-Bench reports them for more than a year. ':'Step and time columns depend on each benchmark’s harness and step budget. ')
  +'Rising '+CNAME[cM]+' at the frontier is partly a choice: labs and benchmark runners now use higher reasoning settings and longer agent runs. The same score usually becomes cheaper over time, which these charts do not show.</p>'
  +'<p>Source: Epoch AI, benchmark_data.zip (CC BY 4.0), retrieved '+CT.retrieved+'. '+CT.benches.reduce((n,b)=>n+b.runs.length,0)+' runs on '+CT.benches.length+' benchmarks. Built by scripts/cost_time.py.</p>';
}
document.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>{cM=b.dataset.cm;syncTabs();build();saveHash()});
{const s=document.getElementById('clab');if(CT&&CT.benches){const n=new Map();CT.benches.forEach(b=>b.runs.forEach(r=>n.set(r[2],(n.get(r[2])||0)+1)));
 [...n].filter(([l,c])=>c>=10&&l!=='Other').sort((a,b)=>b[1]-a[1]).forEach(([l])=>{const o=document.createElement('option');o.value=o.textContent=l;s.appendChild(o)})}
 s.onchange=()=>{cLab=s.value;build()}}
