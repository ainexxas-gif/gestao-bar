/* Painel do Black (Visão geral 2025 × 2026, Análises e Gerencial).
   Mesmo código do painel em HTML, agora alimentado pelo Supabase:
   window.__D, window.__D2 e window.__GD são montados por js/dados.js. */
window.bootPainelCompleto = function(){

(function(){
const D = window.__D;
const MES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESL = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const WD = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const WDL = ['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
const GN = D.groups; // last = Entrada
const NG = GN.length - 1;
const GC = ['var(--c0)','var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)'];
const HRS = [15,16,17,18,19,20,21,22,23,0,1,2,3,4];
const HSLOT = {}; HRS.forEach((h,i)=>HSLOT[h]=i);

// Day meta
const DM = D.days.map(s=>{const [y,m,d]=s.split('-').map(Number);const dt=new Date(y,m-1,d);return {y:y-2025,m:m-1,d,w:(dt.getDay()+6)%7,s,dt};});
const first = DM[0].dt, last = DM[DM.length-1].dt;
const fmtD = d=>d.toLocaleDateString('pt-BR');
(document.getElementById('range')||{}).textContent = `${fmtD(first)} a ${fmtD(last)} · ${DM.length} noites com venda`;

// Formatters
const nf0 = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
const nf1 = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1});
const brl = v=>'R$ '+nf0.format(Math.round(v));
const brl2 = v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const brlK = v=>{const a=Math.abs(v); if(a>=1e6) return 'R$ '+nf1.format(v/1e6).replace(',0','')+' mi'; if(a>=1e4) return 'R$ '+nf0.format(v/1e3)+' mil'; if(a>=1e3) return 'R$ '+nf1.format(v/1e3)+' mil'; return 'R$ '+nf0.format(v);};
const pct = v=>(v>0?'+':'')+nf1.format(v*100)+'%';
const yoy = (a,b)=> b>0 ? a/b-1 : null;
function pill(v){ if(v==null||!isFinite(v)) return '<span class="pill flat">—</span>'; const c=Math.abs(v)<0.005?'flat':(v>0?'up':'down'); const ar=c==='up'?'▲':c==='down'?'▼':'•'; return `<span class="pill ${c}">${ar} ${pct(v).replace('+','')}</span>`; }

// State
const M26 = [...new Set(DM.filter(x=>x.y===1).map(x=>x.m))].sort((a,b)=>a-b);
const DEF = ()=>({months:new Set(M26), wds:new Set([0,1,2,3,4,5,6]), groups:new Set([0,1,2,3,4,5,6]), turno:'all'});
let S = DEF();
let UI = {mMetric:'rev', hMetric:'rev', hYear:1, calYear:1, pSort:'rev', pDir:-1, pShow:20, q:''};
try{const sv=JSON.parse(localStorage.getItem('black-ui')||'null'); if(sv) Object.assign(UI,{mMetric:sv.mMetric||'rev',hMetric:sv.hMetric||'rev'});}catch(e){}
const saveUI=()=>{try{localStorage.setItem('black-ui',JSON.stringify({mMetric:UI.mMetric,hMetric:UI.hMetric}))}catch(e){}};

const hourOk = h => S.turno==='all' ? true : (h<0 ? false : (S.turno==='open' ? (h>=6 && h<20) : (h>=20 || h<6)));

// Tooltip
const tip = document.getElementById('tip');
function showTip(e, html){ tip.innerHTML=html; tip.classList.add('on'); moveTip(e); }
function moveTip(e){ const pad=14, r=tip.getBoundingClientRect(); let x=e.clientX+pad, y=e.clientY+pad; if(x+r.width>innerWidth-8) x=e.clientX-r.width-pad; if(y+r.height>innerHeight-8) y=e.clientY-r.height-pad; tip.style.left=Math.max(8,x)+'px'; tip.style.top=Math.max(8,y)+'px'; }
function hideTip(){ tip.classList.remove('on'); }
function bindTip(el, fn){ el.addEventListener('pointermove',e=>{const h=fn(e); if(h) showTip(e,h); else hideTip();}); el.addEventListener('pointerleave',hideTip); }
const CS=getComputedStyle(document.documentElement); const rv=s=>s.replace(/var\((--[\w-]+)\)/g,(_,n)=>CS.getPropertyValue(n).trim()||'#888');
const tr=(k,v,c)=>`<div class="tr"><span>${c?`<i style="background:${c}"></i>`:''}${k}</span><b>${v}</b></div>`;

// ---------- Compute ----------
function compute(){
  const z12=()=>[new Float64Array(12),new Float64Array(12)];
  const R = {rev:z12(), cli:z12(), items:z12(), nightsM:z12(),
    grp: Array.from({length:NG},()=>z12()),
    heatR:[0,1].map(()=>WD.map(()=>new Float64Array(HRS.length))), heatC:[0,1].map(()=>WD.map(()=>new Float64Array(HRS.length))),
    hourC:[new Float64Array(24),new Float64Array(24)],
    wdRev:[new Float64Array(7),new Float64Array(7)], wdCli:[new Float64Array(7),new Float64Array(7)], wdN:[new Float64Array(7),new Float64Array(7)],
    turnoC:[[0,0],[0,0]],
    dayRev:new Float64Array(DM.length), dayCli:new Float64Array(DM.length), dayRevAll:new Float64Array(DM.length)};
  const dOk = DM.map(x=>S.months.has(x.m)&&S.wds.has(x.w));
  DM.forEach((x,i)=>{ if(dOk[i]){ R.nightsM[x.y][x.m]++; R.wdN[x.y][x.w]++; } });
  const cube=D.cube;
  for(let k=0;k<cube.length;k++){
    const r=cube[k], di=r[0], h=r[1], g=r[2], t=r[3], q=r[4], x=DM[di];
    const tok = hourOk(h);
    if(g===NG){ // Entrada = clientes
      if(tok) R.dayCli[di]+=q;
      if(!dOk[di]) continue;
      if(h>=0){ R.turnoC[x.y][(h>=6&&h<20)?0:1]+=q; }
      if(!tok) continue;
      R.cli[x.y][x.m]+=q; R.wdCli[x.y][x.w]+=q;
      if(h>=0){ R.hourC[x.y][h]+=q; const s=HSLOT[h]; if(s!=null) R.heatC[x.y][x.w][s]+=q; }
      continue;
    }
    if(tok && S.groups.has(g)) R.dayRev[di]+=t;
    if(!dOk[di] || !tok) continue;
    R.grp[g][x.y][x.m]+=t;
    if(!S.groups.has(g)) continue;
    R.rev[x.y][x.m]+=t; R.items[x.y][x.m]+=q; R.wdRev[x.y][x.w]+=t;
    if(h>=0){ const s=HSLOT[h]; if(s!=null) R.heatR[x.y][x.w][s]+=t; }
  }
  // comparable months: months selected where 2026 has nights
  R.cmpM = []; for(const m of S.months){ if(R.nightsM[1][m]>0) R.cmpM.push(m); }
  R.cmpM.sort((a,b)=>a-b);
  const sumM=(arr,ms)=>ms.reduce((s,m)=>s+arr[m],0);
  R.tot = {};
  for(const key of ['rev','cli','items','nightsM']){ R.tot[key]=[sumM(R[key][0],R.cmpM), sumM(R[key][1],R.cmpM)]; }
  R.tot.ticket = R.tot.rev.map((v,i)=>R.tot.cli[i]?v/R.tot.cli[i]:0);
  R.tot.perNight = R.tot.rev.map((v,i)=>R.tot.nightsM[i]?v/R.tot.nightsM[i]:0);
  R.dOk = dOk;
  return R;
}

// ---------- Filters UI ----------
function chip(label, pressed, onClick, dot, mini){ const b=document.createElement('button'); b.type='button'; b.className='chip'+(mini?' mini':''); b.setAttribute('aria-pressed',pressed?'true':'false'); b.innerHTML=(dot?`<span class="dot" style="background:${dot}"></span>`:'')+label; b.onclick=onClick; return b; }
function seg(el, opts, cur, onPick){ el.innerHTML=''; opts.forEach(([v,l])=>{const b=document.createElement('button'); b.type='button'; b.textContent=l; b.setAttribute('aria-pressed',v===cur?'true':'false'); b.onclick=()=>onPick(v); el.appendChild(b);}); }
function toggleSet(set, v, all){ // click: if all selected -> isolate; else toggle; never empty
  if(set.size===all){ set.clear(); set.add(v); }
  else if(set.has(v)){ set.delete(v); if(set.size===0){ for(let i=0;i<all;i++) set.add(i);} }
  else set.add(v);
}
function renderFilters(){
  const fm=document.getElementById('f-months'); fm.innerHTML='';
  MES.forEach((m,i)=>fm.appendChild(chip(m,S.months.has(i),()=>{ if(S.months.has(i)&&S.months.size>1) S.months.delete(i); else S.months.add(i); update();},null,true)));
  const fw=document.getElementById('f-wds'); fw.innerHTML='';
  WD.forEach((w,i)=>fw.appendChild(chip(w,S.wds.has(i),()=>{toggleSet(S.wds,i,7);update();},null,true)));
  seg(document.getElementById('f-turno'),[['all','Todos'],['open','Abertura'],['close','Fechamento']],S.turno,v=>{S.turno=v;update();});
  const fg=document.getElementById('f-groups'); fg.innerHTML='';
  GN.slice(0,NG).forEach((g,i)=>fg.appendChild(chip(g,S.groups.has(i),()=>{toggleSet(S.groups,i,NG);update();},GC[i],true)));
}
document.getElementById('reset').onclick=()=>{S=DEF();update();};

// ---------- KPIs ----------
function spark(a25,a26,ms){
  const W=200,H=34, n=ms.length; if(n<2) return '';
  const all=[...ms.map(m=>a25[m]),...ms.map(m=>a26[m])]; const mx=Math.max(...all)||1, mn=Math.min(...all);
  const lo=mn*0.9, sx=i=>4+i*(W-8)/(n-1), sy=v=>H-3-(v-lo)/(mx-lo||1)*(H-8);
  const line=a=>ms.map((m,i)=>`${i?'L':'M'}${sx(i).toFixed(1)},${sy(a[m]).toFixed(1)}`).join('');
  const area=line(a26)+`L${sx(n-1)},${H}L${sx(0)},${H}Z`;
  const lx=sx(n-1), ly=sy(a26[ms[n-1]]);
  return rv(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${area}" fill="var(--y26)" opacity=".12"/><path d="${line(a25)}" fill="none" stroke="var(--y25)" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="${line(a26)}" fill="none" stroke="var(--y26)" stroke-width="2" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="2.5" fill="var(--y26)"/></svg>`);
}
function renderKPIs(R){
  const T=R.tot, ms=R.cmpM;
  const tk=[0,1].map(y=>MES.map((_,m)=>R.cli[y][m]?R.rev[y][m]/R.cli[y][m]:0));
  const pn=[0,1].map(y=>MES.map((_,m)=>R.nightsM[y][m]?R.rev[y][m]/R.nightsM[y][m]:0));
  const K=[
    {l:'Faturamento',v:brlK(T.rev[1]),p:T.rev[0],c:brlK(T.rev[0]),d:yoy(T.rev[1],T.rev[0]),s:spark(R.rev[0],R.rev[1],ms),hero:1},
    {l:'Clientes',v:nf0.format(T.cli[1]),c:nf0.format(T.cli[0]),d:yoy(T.cli[1],T.cli[0]),s:spark(R.cli[0],R.cli[1],ms)},
    {l:'Ticket médio',v:brl2(T.ticket[1]).replace(/\s/,' '),c:brl2(T.ticket[0]),d:yoy(T.ticket[1],T.ticket[0]),s:spark(tk[0],tk[1],ms)},
    {l:'Média por noite',v:brlK(T.perNight[1]),c:brlK(T.perNight[0]),d:yoy(T.perNight[1],T.perNight[0]),s:spark(pn[0],pn[1],ms)},
    {l:'Itens vendidos',v:nf0.format(T.items[1]),c:nf0.format(T.items[0]),d:yoy(T.items[1],T.items[0]),s:spark(R.items[0],R.items[1],ms)},
  ];
  const per = ms.length? (ms.length===1?MESL[ms[0]]:`${MES[ms[0]]}–${MES[ms[ms.length-1]]}`) : 'sem meses de 2026';
  document.getElementById('kpis').innerHTML = K.map(k=>`<div class="kpi${k.hero?' hero':''}"><div class="lbl">${k.l} · 2026</div><div class="val">${k.v}</div><div class="cmp">${pill(k.d)}<span>2025: ${k.c}</span></div>${k.s}</div>`).join('');
  document.getElementById('kpis').setAttribute('aria-label',`Indicadores de 2026 comparados com 2025, período ${per}`);
}

// ---------- Reading strip ----------
function renderReads(R){
  const ms=R.cmpM, out=[];
  // best month 2026
  if(ms.length){
    let bm=ms[0]; ms.forEach(m=>{ if(R.rev[1][m]>R.rev[1][bm]) bm=m; });
    const g=ms.map(m=>({m,d:yoy(R.rev[1][m],R.rev[0][m])})).filter(x=>x.d!=null);
    const up=g.filter(x=>x.d>0).length;
    out.push({k:'Ritmo do ano',v:`<b>${up} de ${g.length}</b> meses de 2026 faturaram mais que em 2025. Melhor mês: <b>${MESL[bm]}</b> (${brlK(R.rev[1][bm])}).`});
  }
  // weekday concentration
  const wr=R.wdRev[1], tot=wr.reduce((a,b)=>a+b,0);
  if(tot>0){ const idx=[...wr.keys()].sort((a,b)=>wr[b]-wr[a]); const top2=idx.slice(0,2); const sh=(wr[top2[0]]+wr[top2[1]])/tot;
    const avg=idx.map(i=>({i,v:R.wdN[1][i]?wr[i]/R.wdN[1][i]:0})).sort((a,b)=>b.v-a.v);
    out.push({k:'Dias que pagam a conta',v:`<b>${WDL[top2[0]]} e ${WDL[top2[1]]}</b> somam ${nf0.format(sh*100)}% do faturamento de 2026. Noite mais forte em média: <b>${WDL[avg[0].i]}</b> (${brlK(avg[0].v)}).`}); }
  // peak arrival hour
  const hc=R.hourC[1]; let ph=-1,pv=0; hc.forEach((v,h)=>{if(v>pv){pv=v;ph=h;}});
  const ct=R.turnoC[1], cts=ct[0]+ct[1], ct0=R.turnoC[0], cts0=ct0[0]+ct0[1];
  if(ph>=0) out.push({k:'Hora de pico',v:`Mais clientes chegam às <b>${String(ph).padStart(2,'0')}h</b>. Abertura (até 19h59) trouxe <b>${nf0.format(cts?ct[0]/cts*100:0)}%</b> dos clientes em 2026, contra ${nf0.format(cts0?ct0[0]/cts0*100:0)}% em 2025.`});
  // category movers
  const gm=GN.slice(0,NG).map((n,g)=>{const a=ms.reduce((s,m)=>s+R.grp[g][1][m],0), b=ms.reduce((s,m)=>s+R.grp[g][0][m],0); return {n,g,a,b,d:a-b,p:yoy(a,b)};}).filter(x=>x.b>1000&&S.groups.has(x.g));
  if(gm.length){ gm.sort((a,b)=>b.p-a.p); const best=gm[0], worst=gm[gm.length-1];
    out.push({k:'Categorias',v:`Maior alta: <b>${best.n}</b> (${pct(best.p)}). ${worst!==best?`Maior queda: <b>${worst.n}</b> (${pct(worst.p)}).`:''}`}); }
  document.getElementById('reads').innerHTML = out.map(o=>`<div class="read"><div class="k">${o.k}</div><div class="v">${o.v}</div></div>`).join('');
}

// ---------- Month chart ----------
function niceMax(v){ if(v<=0) return 1; const p=Math.pow(10,Math.floor(Math.log10(v))); const f=v/p; const n=f<=1?1:f<=1.5?1.5:f<=2?2:f<=2.5?2.5:f<=3?3:f<=4?4:f<=5?5:f<=6?6:f<=8?8:10; return n*p; }
function renderMonth(R){
  seg(document.getElementById('m-metric'),[['rev','Faturamento'],['cli','Clientes'],['tk','Ticket médio'],['pn','Média/noite']],UI.mMetric,v=>{UI.mMetric=v;saveUI();renderMonth(R);});
  const M=UI.mMetric;
  const val=(y,m)=> M==='rev'?R.rev[y][m] : M==='cli'?R.cli[y][m] : M==='tk'?(R.cli[y][m]?R.rev[y][m]/R.cli[y][m]:0) : (R.nightsM[y][m]?R.rev[y][m]/R.nightsM[y][m]:0);
  const fmt = M==='cli'? (v=>nf0.format(v)) : M==='tk'? (v=>'R$ '+nf0.format(v)) : brlK;
  const fmtFull = M==='cli'? (v=>nf0.format(v)) : brl2;
  const el=document.getElementById('c-month'); const W=Math.max(640,el.clientWidth||1000), H=300, ml=58, mr=8, mt=30, mb=28;
  let mx=0; for(let m=0;m<12;m++) for(let y=0;y<2;y++) mx=Math.max(mx,val(y,m));
  mx=niceMax(mx*1.05); const iw=W-ml-mr, ih=H-mt-mb, bw=iw/12, sy=v=>mt+ih-(v/mx)*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras mês a mês">`;
  for(let i=0;i<=4;i++){ const v=mx*i/4, y=sy(v); s+=`<line class="gridl" x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}"/><text x="${ml-8}" y="${y+4}" text-anchor="end" fill="var(--ink-3)" font-size="11">${fmt(v)}</text>`; }
  const gap=2, pw=Math.min(26,(bw-16)/2);
  for(let m=0;m<12;m++){
    const cx=ml+bw*m+bw/2, on=S.months.has(m); const op=on?1:.25;
    for(let y=0;y<2;y++){ const v=val(y,m); if(v<=0) continue; const x= y===0? cx-pw-gap/2 : cx+gap/2; const top=sy(v), h=mt+ih-top; const r=Math.min(4,h);
      s+=`<path d="M${x},${mt+ih}V${top+r}Q${x},${top} ${x+r},${top}H${x+pw-r}Q${x+pw},${top} ${x+pw},${top+r}V${mt+ih}Z" fill="${y?'var(--y26)':'var(--y25)'}" opacity="${op}"/>`; }
    const d=yoy(val(1,m),val(0,m));
    if(d!=null && val(1,m)>0){ const ty=sy(Math.max(val(0,m),val(1,m)))-9; s+=`<text class="lbl-yoy" x="${cx}" y="${ty}" text-anchor="middle" fill="${d>=0?'var(--good)':'var(--bad)'}" opacity="${op}">${pct(d)}</text>`; }
    s+=`<text x="${cx}" y="${H-8}" text-anchor="middle" fill="${on?'var(--ink-2)':'var(--ink-3)'}" font-size="11.5">${MES[m]}</text>`;
    s+=`<rect class="hit" data-m="${m}" x="${ml+bw*m}" y="${mt}" width="${bw}" height="${ih}"/>`;
  }
  s+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ih}" y2="${mt+ih}" stroke="var(--line-2)"/></svg>`;
  el.innerHTML=rv(s);
  bindTip(el.querySelector('svg'),e=>{ const m=e.target.dataset&&e.target.dataset.m; if(m==null) return null; const mi=+m, a=val(0,mi), b=val(1,mi), d=yoy(b,a);
    return `<div class="tt">${MESL[mi]}</div>${tr('2025',fmtFull(a),'var(--y25)')}${tr('2026',b?fmtFull(b):'sem dados','var(--y26)')}${d!=null&&b?tr('Evolução',pct(d)):''}${tr('Noites 2025 / 2026',`${R.nightsM[0][mi]} / ${R.nightsM[1][mi]}`)}`; });
}

// ---------- Categories ----------
function renderCats(R){
  const ms=R.cmpM; const rows=GN.slice(0,NG).map((n,g)=>({n,g,a:ms.reduce((s,m)=>s+R.grp[g][1][m],0),b:ms.reduce((s,m)=>s+R.grp[g][0][m],0)}));
  const tot=rows.filter(r=>S.groups.has(r.g)).reduce((s,r)=>s+r.a,0)||1; const mx=Math.max(...rows.map(r=>Math.max(r.a,r.b)))||1;
  const el=document.getElementById('cats');
  el.innerHTML=rows.map(r=>{const on=S.groups.has(r.g); return `<button type="button" class="cat${on?'':' off'}" data-g="${r.g}" aria-pressed="${on}">
    <span class="nm"><i style="background:${GC[r.g]}"></i>${r.n}</span>
    <span class="bar"><span class="b26" style="width:${(r.a/mx*100).toFixed(2)}%;background:${GC[r.g]}"></span><span class="b25" style="left:calc(${(r.b/mx*100).toFixed(2)}% - 1px)"></span></span>
    <span class="vv">${brlK(r.a)}<small>${on?nf1.format(r.a/tot*100)+'% do total':'fora do filtro'}</small></span>
    <span class="pp">${pill(yoy(r.a,r.b))}</span></button>`;}).join('');
  el.querySelectorAll('.cat').forEach(b=>{ const g=+b.dataset.g; b.onclick=()=>{ if(S.groups.size===1&&S.groups.has(g)){S.groups=new Set([0,1,2,3,4,5,6]);} else {S.groups=new Set([g]);} update(); };
    bindTip(b,()=>{const r=rows[g]; return `<div class="tt">${r.n}</div>${tr('2025',brl2(r.b),'var(--y25)')}${tr('2026',brl2(r.a),GC[g])}${tr('Diferença',(r.a-r.b>=0?'+':'')+brl(r.a-r.b))}`;}); });
}

// ---------- Evolution matrix ----------
function divColor(d){ if(d==null) return 'transparent'; const c=Math.max(-1,Math.min(1,d/0.4)); const col=c>=0?'var(--good)':'var(--bad)'; const p=Math.round(Math.pow(Math.abs(c),0.75)*62); return `color-mix(in srgb, ${col} ${p}%, var(--mid))`; }
function renderMatrix(R){
  const rows=GN.slice(0,NG).map((n,g)=>({n,g,c:GC[g],a:R.grp[g][1],b:R.grp[g][0]})).filter(r=>S.groups.has(r.g));
  rows.push({n:'Total',tot:1,a:R.rev[1],b:R.rev[0]});
  const ms=[...S.months].sort((a,b)=>a-b);
  let h=`<thead><tr><th></th>${ms.map(m=>`<th>${MES[m]}</th>`).join('')}<th>período</th></tr></thead><tbody>`;
  rows.forEach((r,ri)=>{
    h+=`<tr class="${r.tot?'tot':''}"><th class="rh">${r.c?`<span class="tag"><i style="background:${r.c}"></i></span> `:''}${r.n}</th>`;
    ms.forEach(m=>{ const has=R.nightsM[1][m]>0; const d=has?yoy(r.a[m],r.b[m]):null;
      h+= has&&d!=null ? `<td data-r="${ri}" data-m="${m}" style="background:${divColor(d)}">${pct(d)}</td>` : `<td class="na" data-r="${ri}" data-m="${m}">—</td>`; });
    const A=R.cmpM.reduce((s,m)=>s+r.a[m],0), B=R.cmpM.reduce((s,m)=>s+r.b[m],0), d=yoy(A,B);
    h+=`<td data-r="${ri}" data-m="p" style="background:${divColor(d)}">${d==null?'—':pct(d)}</td></tr>`;
  });
  const el=document.getElementById('mx'); el.innerHTML=h+'</tbody>';
  bindTip(el,e=>{ const td=e.target.closest('td'); if(!td) return null; const r=rows[+td.dataset.r]; const m=td.dataset.m;
    let A,B,t; if(m==='p'){ A=R.cmpM.reduce((s,x)=>s+r.a[x],0); B=R.cmpM.reduce((s,x)=>s+r.b[x],0); t=`${r.n} · período`; } else { A=r.a[+m]; B=r.b[+m]; t=`${r.n} · ${MESL[+m]}`; }
    return `<div class="tt">${t}</div>${tr('2025',brl2(B),'var(--y25)')}${tr('2026',R.nightsM[1][m]===0?'sem dados':brl2(A),'var(--y26)')}`; });
}

// ---------- Heatmap ----------
function ambRamp(t){ // sequential, one hue: dark surface -> bright amber
  const p=Math.round(6+Math.pow(t,0.85)*94); return `color-mix(in srgb, var(--accent) ${p}%, var(--surface-2))`; }
function renderHeat(R){
  seg(document.getElementById('h-metric'),[['rev','Faturamento'],['cli','Chegadas']],UI.hMetric,v=>{UI.hMetric=v;saveUI();renderHeat(R);});
  seg(document.getElementById('h-year'),[[0,'2025'],[1,'2026']],UI.hYear,v=>{UI.hYear=v;renderHeat(R);});
  const y=UI.hYear, src=UI.hMetric==='rev'?R.heatR[y]:R.heatC[y];
  const V=WD.map((_,w)=>Array.from(src[w],v=>R.wdN[y][w]?v/R.wdN[y][w]:0));
  let mx=0; V.forEach(r=>r.forEach(v=>mx=Math.max(mx,v)));
  const el=document.getElementById('heat'); el.style.gridTemplateColumns=`40px repeat(${HRS.length},minmax(30px,1fr))`;
  let h='<div></div>'+HRS.map(x=>`<div class="hh">${String(x).padStart(2,'0')}h</div>`).join('');
  WD.forEach((w,wi)=>{ const on=S.wds.has(wi); h+=`<div class="hl" style="${on?'':'opacity:.35'}">${w}</div>`;
    HRS.forEach((x,si)=>{ const v=V[wi][si]; const okH=hourOk(x); h+=`<div class="hc" data-w="${wi}" data-s="${si}" style="background:${v>0?ambRamp(v/mx):'var(--surface-2)'};${on&&okH?'':'opacity:.22'}"></div>`; }); });
  el.innerHTML=h;
  document.getElementById('ramp').style.background=`linear-gradient(90deg, ${ambRamp(0)}, ${ambRamp(.5)}, ${ambRamp(1)})`;
  document.getElementById('ramp-max').textContent = 'máx. '+(UI.hMetric==='rev'?brlK(mx):nf0.format(mx)+' clientes')+' por noite';
  bindTip(el,e=>{ const c=e.target.closest('.hc'); if(!c) return null; const w=+c.dataset.w, si=+c.dataset.s, v=V[w][si], hr=HRS[si];
    const tot=src[w][si]; return `<div class="tt">${WDL[w]} · ${String(hr).padStart(2,'0')}h–${String((hr+1)%24).padStart(2,'0')}h · ${2025+y}</div>${tr(UI.hMetric==='rev'?'Média por noite':'Chegadas por noite',UI.hMetric==='rev'?brl2(v):nf1.format(v))}${tr('Total no período',UI.hMetric==='rev'?brl(tot):nf0.format(tot))}${tr('Noites',R.wdN[y][w])}`; });
}

// ---------- Arrival curve ----------
function renderArr(R){
  const el=document.getElementById('c-arr'); const W=Math.max(320,el.clientWidth||400), H=210, ml=34, mr=10, mt=12, mb=24;
  const HH=[15,16,17,18,19,20,21,22,23,0,1,2,3];
  const nights=[0,1].map(y=>R.wdN[y].reduce((a,b)=>a+b,0)||1);
  const V=[0,1].map(y=>HH.map(h=>R.hourC[y][h]/nights[y]));
  let mx=niceMax(Math.max(...V[0],...V[1])*1.08); const iw=W-ml-mr, ih=H-mt-mb, sx=i=>ml+i*iw/(HH.length-1), sy=v=>mt+ih-v/mx*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva de chegada de clientes por hora">`;
  for(let i=0;i<=3;i++){const v=mx*i/3,y=sy(v); s+=`<line class="gridl" x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}"/><text x="${ml-6}" y="${y+4}" text-anchor="end" fill="var(--ink-3)" font-size="10.5">${nf0.format(v)}</text>`;}
  const ix20=HH.indexOf(20); s+=`<rect x="${ml}" y="${mt}" width="${sx(ix20)-ml}" height="${ih}" fill="var(--ink)" opacity=".03"/><text x="${ml+6}" y="${mt+12}" fill="var(--ink-3)" font-size="10" letter-spacing=".08em">ABERTURA</text><text x="${sx(ix20)+6}" y="${mt+12}" fill="var(--ink-3)" font-size="10" letter-spacing=".08em">FECHAMENTO</text>`;
  HH.forEach((h,i)=>{ if(i%2===0) s+=`<text x="${sx(i)}" y="${H-6}" text-anchor="middle" fill="var(--ink-3)" font-size="10.5">${String(h).padStart(2,'0')}h</text>`; });
  [0,1].forEach(y=>{ const d=V[y].map((v,i)=>`${i?'L':'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(''); if(y) s+=`<path d="${d}L${sx(HH.length-1)},${mt+ih}L${ml},${mt+ih}Z" fill="var(--y26)" opacity=".10"/>`; s+=`<path d="${d}" fill="none" stroke="${y?'var(--y26)':'var(--y25)'}" stroke-width="2" stroke-linejoin="round"/>`; });
  s+=`<line id="xh" x1="0" x2="0" y1="${mt}" y2="${mt+ih}" stroke="var(--ink-3)" stroke-dasharray="3 3" opacity="0"/>`;
  s+=`<circle id="d25" r="4" fill="var(--y25)" stroke="var(--surface)" stroke-width="2" opacity="0"/><circle id="d26" r="4" fill="var(--y26)" stroke="var(--surface)" stroke-width="2" opacity="0"/>`;
  s+=`<rect class="hit" x="${ml}" y="${mt}" width="${iw}" height="${ih}" style="fill:transparent"/></svg>`;
  el.innerHTML=rv(s);
  const svg=el.querySelector('svg'), xh=svg.querySelector('#xh'), d25=svg.querySelector('#d25'), d26=svg.querySelector('#d26');
  svg.addEventListener('pointermove',e=>{ const r=svg.getBoundingClientRect(); const x=(e.clientX-r.left)*W/r.width; const i=Math.max(0,Math.min(HH.length-1,Math.round((x-ml)/(iw/(HH.length-1)))));
    const X=sx(i); xh.setAttribute('x1',X); xh.setAttribute('x2',X); xh.setAttribute('opacity',1);
    d25.setAttribute('cx',X); d25.setAttribute('cy',sy(V[0][i])); d25.setAttribute('opacity',1); d26.setAttribute('cx',X); d26.setAttribute('cy',sy(V[1][i])); d26.setAttribute('opacity',1);
    showTip(e,`<div class="tt">${String(HH[i]).padStart(2,'0')}h – ${String((HH[i]+1)%24).padStart(2,'0')}h</div>${tr('2025',nf1.format(V[0][i])+' /noite','var(--y25)')}${tr('2026',nf1.format(V[1][i])+' /noite','var(--y26)')}`); });
  svg.addEventListener('pointerleave',()=>{hideTip(); [xh,d25,d26].forEach(n=>n.setAttribute('opacity',0));});
  const c=R.turnoC; const t26=c[1][0]+c[1][1], t25=c[0][0]+c[0][1];
  document.getElementById('turno').innerHTML=[['Abertura',c[1][0],c[0][0]],['Fechamento',c[1][1],c[0][1]],['Total',t26,t25]].map(([l,a,b])=>`<div><small>${l}</small><b>${nf0.format(a)}</b><span>${pill(yoy(a,b))} 2025: ${nf0.format(b)}</span></div>`).join('');
}

// ---------- Weekday ----------
function renderWd(R){
  const el=document.getElementById('c-wd'); const W=Math.max(340,el.clientWidth||500), H=250, ml=58, mr=8, mt=26, mb=40;
  const V=[0,1].map(y=>WD.map((_,w)=>R.wdN[y][w]?R.wdRev[y][w]/R.wdN[y][w]:0));
  const C=[0,1].map(y=>WD.map((_,w)=>R.wdN[y][w]?R.wdCli[y][w]/R.wdN[y][w]:0));
  const mx=niceMax(Math.max(...V[0],...V[1])*1.08); const iw=W-ml-mr, ih=H-mt-mb, bw=iw/7, sy=v=>mt+ih-v/mx*ih, pw=Math.min(24,(bw-14)/2);
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento médio por dia da semana">`;
  for(let i=0;i<=4;i++){const v=mx*i/4,y=sy(v); s+=`<line class="gridl" x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}"/><text x="${ml-8}" y="${y+4}" text-anchor="end" fill="var(--ink-3)" font-size="11">${brlK(v)}</text>`;}
  WD.forEach((w,wi)=>{ const cx=ml+bw*wi+bw/2, op=S.wds.has(wi)?1:.25;
    [0,1].forEach(y=>{ const v=V[y][wi]; if(v<=0) return; const x=y?cx+1:cx-pw-1, top=sy(v), r=Math.min(4,mt+ih-top);
      s+=`<path d="M${x},${mt+ih}V${top+r}Q${x},${top} ${x+r},${top}H${x+pw-r}Q${x+pw},${top} ${x+pw},${top+r}V${mt+ih}Z" fill="${y?'var(--y26)':'var(--y25)'}" opacity="${op}"/>`; });
    const d=yoy(V[1][wi],V[0][wi]); if(d!=null&&V[1][wi]>0) s+=`<text class="lbl-yoy" x="${cx}" y="${sy(Math.max(V[0][wi],V[1][wi]))-8}" text-anchor="middle" fill="${d>=0?'var(--good)':'var(--bad)'}" opacity="${op}">${pct(d)}</text>`;
    s+=`<text x="${cx}" y="${H-22}" text-anchor="middle" fill="var(--ink-2)" font-size="11.5">${w}</text><text x="${cx}" y="${H-8}" text-anchor="middle" fill="var(--ink-3)" font-size="10">${nf0.format(C[1][wi])} cli.</text>`;
    s+=`<rect class="hit" data-w="${wi}" x="${ml+bw*wi}" y="${mt}" width="${bw}" height="${ih}"/>`; });
  s+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ih}" y2="${mt+ih}" stroke="var(--line-2)"/></svg>`;
  el.innerHTML=rv(s);
  bindTip(el.querySelector('svg'),e=>{ const w=e.target.dataset&&e.target.dataset.w; if(w==null) return null; const i=+w;
    return `<div class="tt">${WDL[i]}</div>${tr('2025 · média/noite',brl2(V[0][i]),'var(--y25)')}${tr('2026 · média/noite',brl2(V[1][i]),'var(--y26)')}${tr('Clientes/noite 2025 · 2026',`${nf0.format(C[0][i])} · ${nf0.format(C[1][i])}`)}${tr('Noites 2025 · 2026',`${R.wdN[0][i]} · ${R.wdN[1][i]}`)}`; });
}

// ---------- Calendar ----------
function renderCal(R){
  seg(document.getElementById('cal-year'),[[0,'2025'],[1,'2026']],UI.calYear,v=>{UI.calYear=v;renderCal(R);});
  const y=UI.calYear, Y=2025+y; const idx={}; DM.forEach((x,i)=>{ if(x.y===y) idx[x.s]=i; });
  const vals=Object.values(idx).map(i=>R.dayRev[i]).filter(v=>v>0).sort((a,b)=>a-b); const q95=vals[Math.floor(vals.length*.97)]||1;
  const start=new Date(Y,0,1), end=new Date(Y,11,31); const off=(start.getDay()+6)%7;
  document.getElementById('calwd').innerHTML='<div></div>'+WD.map((w,i)=>`<div>${i%2===0?w:''}</div>`).join('');
  let h=''; let d=new Date(start); d.setDate(d.getDate()-off); let lastM=-1;
  while(d<=end){
    // month label cell for this week
    let lab=''; for(let k=0;k<7;k++){ const t=new Date(d); t.setDate(d.getDate()+k); if(t.getFullYear()===Y && t.getDate()===1){ lab=MES[t.getMonth()]; } }
    if(d.getFullYear()===Y && d.getDate()<=7 && d.getMonth()!==lastM && !lab){ }
    h+=`<div class="cm">${lab}</div>`;
    for(let k=0;k<7;k++){ const t=new Date(d); t.setDate(d.getDate()+k); const s=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
      if(t.getFullYear()!==Y){ h+=`<div class="cd out"></div>`; continue; }
      const i=idx[s]; if(i==null){ h+=`<div class="cd" style="background:var(--surface-2);opacity:.5" data-s="${s}"></div>`; continue; }
      const v=R.dayRev[i]; const dim=!R.dOk[i];
      h+=`<div class="cd${dim?' dim':''}" data-i="${i}" style="background:${v>0?ambRamp(Math.min(1,v/q95)):'var(--surface-2)'}"></div>`; }
    d.setDate(d.getDate()+7);
  }
  const el=document.getElementById('cal'); el.innerHTML=h;
  bindTip(el,e=>{ const c=e.target.closest('.cd'); if(!c) return null; if(c.dataset.s) { const [a,b,cc]=c.dataset.s.split('-'); return `<div class="tt">${cc}/${b}/${a}</div><div class="tr"><span>${new Date(+a,+b-1,+cc)>last?'ainda não aconteceu':'sem vendas'}</span></div>`; } if(c.dataset.i==null) return null; const i=+c.dataset.i, x=DM[i];
    return `<div class="tt">${WDL[x.w]}, ${fmtD(x.dt)}</div>${tr('Faturamento',brl2(R.dayRev[i]))}${tr('Clientes',nf0.format(R.dayCli[i]))}${tr('Ticket',R.dayCli[i]?brl2(R.dayRev[i]/R.dayCli[i]):'—')}`; });
  // Top nights for the year (respect filters)
  const list=Object.values(idx).filter(i=>R.dOk[i]).sort((a,b)=>R.dayRev[b]-R.dayRev[a]).slice(0,8);
  document.getElementById('tops').innerHTML='<div class="tops">'+list.slice(0,4).map((i,k)=>topRow(R,i,k)).join('')+'</div><div class="tops">'+list.slice(4,8).map((i,k)=>topRow(R,i,k+4)).join('')+'</div>';
}
function topRow(R,i,k){ const x=DM[i]; return `<div class="top"><span class="rk">${k+1}</span><span class="dt">${fmtD(x.dt)}<small>${WDL[x.w]}</small></span><span class="rv">${brl(R.dayRev[i])}<small>${nf0.format(R.dayCli[i])} clientes</small></span></div>`; }

// ---------- Products ----------
function renderProducts(R){
  const P=D.products, n=P.length; const a=new Float64Array(n), b=new Float64Array(n), qa=new Float64Array(n), qb=new Float64Array(n);
  const cm=new Set(R.cmpM);
  for(const r of D.pdays){ const pi=r[0], x=DM[r[1]]; if(!R.dOk[r[1]]) continue; if(!S.groups.has(P[pi][1])) continue; if(!cm.has(x.m)) continue; if(x.y){a[pi]+=r[2];qa[pi]+=r[3];} else {b[pi]+=r[2];qb[pi]+=r[3];} }
  let rows=[]; let tot=0; for(let i=0;i<n;i++){ if(a[i]||b[i]){ rows.push({i,n:P[i][0],g:P[i][1],a:a[i],b:b[i],qa:qa[i],qb:qb[i],d:yoy(a[i],b[i]),pm:qa[i]?a[i]/qa[i]:0}); tot+=a[i]; } }
  rows.sort((x,y)=>y.a-x.a); rows.forEach((r,k)=>r.rk=k+1);
  const q=UI.q.trim().toLowerCase(); if(q) rows=rows.filter(r=>r.n.toLowerCase().includes(q));
  const key={rev:'a',qty:'qa',var:'d',prev:'b',pm:'pm'}[UI.pSort]; rows.sort((x,y)=>{ const A=x[key]??-Infinity, B=y[key]??-Infinity; return UI.pDir*(A-B); });
  const mxA=Math.max(...rows.map(r=>r.a),1);
  const th=(k,l)=>`<th><button type="button" data-k="${k}" aria-pressed="${UI.pSort===k}">${l}${UI.pSort===k?(UI.pDir<0?' ↓':' ↑'):''}</button></th>`;
  let h=`<thead><tr><th class="l">#</th><th class="l">Produto</th><th class="l">Categoria</th>${th('qty','Qtd 2026')}${th('pm','Preço médio')}${th('rev','Faturamento 2026')}${th('prev','2025')}${th('var','Variação')}</tr></thead><tbody>`;
  const vis=rows.slice(0,UI.pShow);
  h+=vis.map(r=>`<tr><td class="rk l">${r.rk}</td><td class="nm l">${r.n}</td><td class="l"><span class="tag"><i style="background:${GC[r.g]}"></i>${GN[r.g]}</span></td><td>${nf0.format(r.qa)}</td><td>${r.pm?brl2(r.pm):'—'}</td><td><span class="sharebar" style="width:${Math.max(2,r.a/mxA*70).toFixed(0)}px"></span>${brl(r.a)}</td><td style="color:var(--ink-2)">${brl(r.b)}</td><td>${r.a===0?'<span class="pill down">saiu</span>':r.b===0?'<span class="pill up">novo</span>':pill(r.d)}</td></tr>`).join('');
  if(!vis.length) h+=`<tr><td colspan="8" class="l" style="color:var(--ink-3);padding:18px 10px">Nenhum produto encontrado para “${UI.q}”.</td></tr>`;
  const el=document.getElementById('ptable'); el.innerHTML=h+'</tbody>';
  el.querySelectorAll('th button').forEach(b=>b.onclick=()=>{ const k=b.dataset.k; if(UI.pSort===k) UI.pDir*=-1; else {UI.pSort=k; UI.pDir=-1;} renderProducts(R); });
  const more=document.getElementById('pmore'); more.hidden = rows.length<=UI.pShow && UI.pShow<=20;
  more.textContent = rows.length>UI.pShow ? `Mostrar mais (${rows.length-UI.pShow} restantes)` : 'Mostrar menos';
  more.onclick=()=>{ UI.pShow = rows.length>UI.pShow ? UI.pShow+30 : 20; renderProducts(R); };
}
document.getElementById('psearch').addEventListener('input',e=>{UI.q=e.target.value; UI.pShow=20; renderProducts(CUR);});

// ---------- Update ----------
let CUR=null;
function update(){
  CUR=compute(); renderFilters(); renderKPIs(CUR); renderReads(CUR); renderMonth(CUR); renderCats(CUR); renderMatrix(CUR); renderHeat(CUR); renderArr(CUR); renderWd(CUR); renderCal(CUR); renderProducts(CUR);
}
update();
// ================= ABA ANÁLISES =================
const D2 = window.__D2;
const GI = {}; GN.forEach((g,i)=>GI[g]=i);
const G_BAR=GI['Bar'], G_COZ=GI['Cozinha'], G_NAR=GI['Narguile'], G_SIN=GI['Sinuca'], G_COV=GI['Couvert'], G_ENT=GI['Entrada'];
const WG = w => w<=3?0:(w<=5?1:2);
const WGN = ['Seg a Qui','Sex e Sáb','Domingo'];
const WGC = ['var(--c1)','var(--c0)','var(--c2)'];
const slotLbl = s => { const h=(12+Math.floor(s/2))%24; return String(h).padStart(2,'0')+'h'+(s%2?'30':'00'); };
const SL0=8, SL1=33; // 16h00 .. 04h30
const SLOTS=[]; for(let s=SL0;s<=SL1;s++) SLOTS.push(s);
const BLK=['Até 20h','20h–22h','22h–00h','00h–02h','Depois das 2h'];

// night base table (from main cube)
const NB = DM.map(()=>({cli:0,early:0,cov:0,covRev:0,rev:0,late:[0,0,0]}));
for(const r of D.cube){ const n=NB[r[0]], h=r[1], g=r[2];
  if(g===G_ENT){ n.cli+=r[4]; if(h>=6&&h<20) n.early+=r[4]; continue; }
  n.rev+=r[3];
  if(g===G_COV){ n.cov+=r[4]; n.covRev+=r[3]; }
  if(h===2) n.late[0]+=r[3]; else if(h===3) n.late[1]+=r[3]; else if(h>=4&&h<6) n.late[2]+=r[3];
}

let A = {y:'all', wds:new Set([0,1,2,3,4,5,6]), cat:G_BAR, hm:'q'};
const aPass = i => (A.y==='all'||DM[i].y===A.y) && A.wds.has(DM[i].w);

function renderAFilters(){
  seg(document.getElementById('a-year'),[['all','2025 + 2026'],[0,'2025'],[1,'2026']],A.y,v=>{A.y=v;updateA();});
  const fw=document.getElementById('a-wds'); fw.innerHTML='';
  WD.forEach((w,i)=>fw.appendChild(chip(w,A.wds.has(i),()=>{toggleSet(A.wds,i,7);updateA();},null,true)));
}

function computeA(){
  const nights=[]; DM.forEach((x,i)=>{ if(aPass(i) && NB[i].cli>0) nights.push(i); });
  // slot cube aggregated per weekday x slot for each group
  const S2 = {}; [G_BAR,G_COZ,G_NAR,G_SIN,G_COV,G_ENT].forEach(g=>{ S2[g]={q:WD.map(()=>new Float64Array(36)),t:WD.map(()=>new Float64Array(36))}; });
  for(const r of D2.slots){ const i=r[0]; if(!aPass(i)) continue; const o=S2[r[2]]; if(!o) continue; const w=DM[i].w; if(r[1]<36){ o.q[w][r[1]]+=r[3]; o.t[w][r[1]]+=r[4]; } }
  const nW=new Float64Array(7); nights.forEach(i=>nW[DM[i].w]++);
  return {nights,S2,nW,N:nights.length};
}

// ---------- helpers ----------
const sumW = (arr, s) => arr.reduce((a,row)=>a+row[s],0);
function axisY(s, ml, W, mr, sy, mx, n, fmt){ let o=''; for(let k=0;k<=n;k++){ const v=mx*k/n, y=sy(v); o+=`<line class="gridl" x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}"/><text x="${ml-8}" y="${y+4}" text-anchor="end" fill="var(--ink-3)" font-size="11">${fmt(v)}</text>`; } return o; }

// ---------- 1. Scatter clientes x couvert ----------
function renderCovScatter(C){
  const el=document.getElementById('a-scatter'); const W=Math.max(520,el.clientWidth||700), H=330, ml=48, mr=14, mt=14, mb=36;
  const pts=C.nights.map(i=>({i,x:NB[i].cli,y:NB[i].cov,g:WG(DM[i].w)}));
  const mxX=niceMax(Math.max(...pts.map(p=>p.x),10)*1.03), mxY=niceMax(Math.max(...pts.map(p=>p.y),10)*1.05);
  const iw=W-ml-mr, ih=H-mt-mb, sx=v=>ml+v/mxX*iw, sy=v=>mt+ih-v/mxY*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Clientes por noite versus couverts cobrados">`;
  s+=axisY(s,ml,W,mr,sy,mxY,4,v=>nf0.format(v));
  for(let k=0;k<=5;k++){ const v=mxX*k/5; s+=`<text x="${sx(v)}" y="${H-18}" text-anchor="middle" fill="var(--ink-3)" font-size="11">${nf0.format(v)}</text>`; }
  s+=`<text x="${ml+iw/2}" y="${H-2}" text-anchor="middle" fill="var(--ink-3)" font-size="11">clientes na noite →</text>`;
  [0.25,0.5,0.75,1].forEach(r=>{ const x2=Math.min(mxX, mxY/r), y2=r*x2; s+=`<line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(x2)}" y2="${sy(y2)}" stroke="var(--line-2)" stroke-dasharray="4 4"/><text x="${sx(x2)-4}" y="${sy(y2)+(r===1?12:-5)}" text-anchor="end" fill="var(--ink-3)" font-size="10.5">${r*100}% pagam</text>`; });
  pts.forEach(p=>{ s+=`<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="4" fill="${WGC[p.g]}" fill-opacity=".75" stroke="var(--surface)" stroke-width="1.5" data-i="${p.i}"/>`; });
  s+='</svg>';
  el.innerHTML=rv(s);
  document.getElementById('a-scatter-lg').innerHTML=WGN.map((n,k)=>`<span><i style="background:${WGC[k]}"></i>${n}</span>`).join('');
  bindTip(el.querySelector('svg'),e=>{ const i=e.target.dataset&&e.target.dataset.i; if(i==null) return null; const n=NB[+i], x=DM[+i];
    return `<div class="tt">${WDL[x.w]}, ${fmtD(x.dt)}</div>${tr('Clientes',nf0.format(n.cli))}${tr('Couverts cobrados',nf0.format(n.cov))}${tr('Pagaram couvert',nf0.format(n.cli?n.cov/n.cli*100:0)+'%')}${tr('Chegaram antes das 20h',nf0.format(n.cli?n.early/n.cli*100:0)+'%')}`; });
}

// ---------- 2. Couvert rate by early-arrival share ----------
const EB=[[0,.05,'até 5%'],[.05,.10,'5–10%'],[.10,.20,'10–20%'],[.20,.35,'20–35%'],[.35,1.01,'mais de 35%']];
function earlyBuckets(C){ return EB.map(([a,b,l])=>{ let cli=0,cov=0,n=0; C.nights.forEach(i=>{const x=NB[i], sh=x.early/x.cli; if(sh>=a&&sh<b){cli+=x.cli;cov+=x.cov;n++;}}); return {l,rate:cli?cov/cli:0,n,cli}; }); }
function renderEarly(C){
  const B=earlyBuckets(C);
  const el=document.getElementById('a-early'); const W=Math.max(320,el.clientWidth||420), H=250, ml=12, mr=12, mt=26, mb=46;
  const iw=W-ml-mr, ih=H-mt-mb, bw=iw/B.length, pw=Math.min(54,bw-18), sy=v=>mt+ih-v*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Taxa de couvert por proporção de clientes que chegam antes das 20h">`;
  [0.25,0.5,0.75].forEach(v=>{ s+=`<line class="gridl" x1="${ml}" x2="${W-mr}" y1="${sy(v)}" y2="${sy(v)}"/>`; });
  B.forEach((b,k)=>{ const cx=ml+bw*k+bw/2, x=cx-pw/2, top=sy(b.rate), r=Math.min(4,mt+ih-top);
    if(b.n) s+=`<path d="M${x},${mt+ih}V${top+r}Q${x},${top} ${x+r},${top}H${x+pw-r}Q${x+pw},${top} ${x+pw},${top+r}V${mt+ih}Z" fill="var(--c3)"/>`;
    s+=`<text x="${cx}" y="${top-8}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="600">${b.n?nf0.format(b.rate*100)+'%':'—'}</text>`;
    s+=`<text x="${cx}" y="${H-28}" text-anchor="middle" fill="var(--ink-2)" font-size="11.5">${b.l}</text><text x="${cx}" y="${H-13}" text-anchor="middle" fill="var(--ink-3)" font-size="10">${b.n} noites</text>`;
    s+=`<rect class="hit" data-k="${k}" x="${ml+bw*k}" y="${mt}" width="${bw}" height="${ih}"/>`; });
  s+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ih}" y2="${mt+ih}" stroke="var(--line-2)"/></svg>`;
  el.innerHTML=rv(s);
  bindTip(el.querySelector('svg'),e=>{ const k=e.target.dataset&&e.target.dataset.k; if(k==null) return null; const b=B[+k]; return `<div class="tt">${b.l} chegou antes das 20h</div>${tr('Pagaram couvert',nf1.format(b.rate*100)+'%')}${tr('Noites',b.n)}${tr('Clientes somados',nf0.format(b.cli))}`; });
  return B;
}

// ---------- 3. Arrivals x couvert curve ----------
function renderFlow(C){
  const el=document.getElementById('a-flow'); const W=Math.max(520,el.clientWidth||700), H=260, ml=40, mr=14, mt=16, mb=28;
  const N=C.N||1;
  const E=SLOTS.map(s=>sumW(C.S2[G_ENT].q,s)/N), V=SLOTS.map(s=>sumW(C.S2[G_COV].q,s)/N);
  const mx=niceMax(Math.max(...E,...V,1)*1.1); const iw=W-ml-mr, ih=H-mt-mb, sx=k=>ml+k*iw/(SLOTS.length-1), sy=v=>mt+ih-v/mx*ih;
  const vmax=Math.max(...V); let fk=V.findIndex(v=>v>=vmax*0.05); if(fk<0) fk=0;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Chegadas e cobranças de couvert a cada 30 minutos">`;
  s+=`<rect x="${ml}" y="${mt}" width="${sx(fk)-ml}" height="${ih}" fill="var(--ink)" opacity=".035"/><text x="${ml+8}" y="${mt+14}" fill="var(--ink-3)" font-size="10" letter-spacing=".08em">QUEM SAI AQUI NÃO PAGA COUVERT</text>`;
  s+=axisY(s,ml,W,mr,sy,mx,3,v=>nf0.format(v));
  SLOTS.forEach((sl,k)=>{ if(sl%4===0) s+=`<text x="${sx(k)}" y="${H-8}" text-anchor="middle" fill="var(--ink-3)" font-size="10.5">${slotLbl(sl).slice(0,3)}</text>`; });
  const line=(a,c)=>`<path d="${a.map((v,k)=>`${k?'L':'M'}${sx(k).toFixed(1)},${sy(v).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
  s+=`<path d="${E.map((v,k)=>`${k?'L':'M'}${sx(k).toFixed(1)},${sy(v).toFixed(1)}`).join('')}L${sx(SLOTS.length-1)},${mt+ih}L${ml},${mt+ih}Z" fill="var(--c1)" opacity=".08"/>`;
  s+=line(E,'var(--c1)')+line(V,'var(--c3)');
  const pe=E.indexOf(Math.max(...E)), pv=V.indexOf(Math.max(...V));
  s+=`<text x="${sx(pe)}" y="${sy(E[pe])-8}" text-anchor="middle" fill="var(--ink-2)" font-size="11">chegadas</text><text x="${sx(pv)}" y="${sy(V[pv])-8}" text-anchor="middle" fill="var(--ink-2)" font-size="11">couvert cobrado</text>`;
  s+=`<line id="fxh" x1="0" x2="0" y1="${mt}" y2="${mt+ih}" stroke="var(--ink-3)" stroke-dasharray="3 3" opacity="0"/><rect class="hit" x="${ml}" y="${mt}" width="${iw}" height="${ih}" style="fill:transparent"/></svg>`;
  el.innerHTML=rv(s);
  const svg=el.querySelector('svg'), xh=svg.querySelector('#fxh');
  svg.addEventListener('pointermove',e=>{ const r=svg.getBoundingClientRect(); const x=(e.clientX-r.left)*W/r.width; const k=Math.max(0,Math.min(SLOTS.length-1,Math.round((x-ml)/(iw/(SLOTS.length-1))))); xh.setAttribute('x1',sx(k)); xh.setAttribute('x2',sx(k)); xh.setAttribute('opacity',1);
    showTip(e,`<div class="tt">${slotLbl(SLOTS[k])} – ${slotLbl(SLOTS[k]+1)}</div>${tr('Chegadas por noite',nf1.format(E[k]),'var(--c1)')}${tr('Couverts por noite',nf1.format(V[k]),'var(--c3)')}`); });
  svg.addEventListener('pointerleave',()=>{hideTip(); xh.setAttribute('opacity',0);});
  return {first:SLOTS[fk]};
}

// ---------- 4. Couvert gap ----------
function renderGap(C){
  let bc=0,bv=0; C.nights.forEach(i=>{const x=NB[i]; if(x.early/x.cli<0.10){bc+=x.cli;bv+=x.cov;}});
  const bench=bc?bv/bc:0; let cr=0,cq=0; C.nights.forEach(i=>{cr+=NB[i].covRev;cq+=NB[i].cov;}); const price=cq?cr/cq:15;
  const gaps=C.nights.map(i=>{const x=NB[i]; const g=Math.max(0,bench*x.cli-x.cov); return {i,g,v:g*price};});
  const tot=gaps.reduce((a,b)=>a+b.v,0), totQ=gaps.reduce((a,b)=>a+b.g,0);
  const byWg=[0,0,0]; gaps.forEach(g=>byWg[WG(DM[g.i].w)]+=g.v);
  const top=[...gaps].sort((a,b)=>b.v-a.v).slice(0,6);
  document.getElementById('a-gap').innerHTML=`
    <div class="gapnum"><small>Couvert não cobrado (estimativa)</small><b>${brlK(tot)}</b><span>${nf0.format(totQ)} couverts a ${brl2(price)} em média, comparando cada noite com a taxa das noites em que quase todo mundo chega depois das 20h (${nf0.format(bench*100)}% pagam).</span></div>
    <div class="gapsplit">${WGN.map((n,k)=>`<div><i style="background:${WGC[k]}"></i>${n}<b>${brlK(byWg[k])}</b><span>${tot?nf0.format(byWg[k]/tot*100):0}%</span></div>`).join('')}</div>
    <div class="tops">${top.map((g,k)=>{const x=NB[g.i], d=DM[g.i]; return `<div class="top"><span class="rk">${k+1}</span><span class="dt">${fmtD(d.dt)} · ${WDL[d.w]}<small>${nf0.format(x.cli)} clientes, ${nf0.format(x.cov)} couverts · ${nf0.format(x.early/x.cli*100)}% chegou antes das 20h</small></span><span class="rv">${brl(g.v)}<small>não cobrado</small></span></div>`;}).join('')}</div>`;
  return {tot,bench,byWg};
}

// ---------- 5. Pressure heatmap ----------
const CATS=[[G_BAR,'Bar'],[G_COZ,'Cozinha'],[G_NAR,'Narguile'],[G_SIN,'Sinuca']];
const catColor = g => GC[g];
function renderPress(C){
  seg(document.getElementById('a-cat'),CATS.map(([g,n])=>[g,n]),A.cat,v=>{A.cat=v;renderPress(C);renderBlocks(C);});
  seg(document.getElementById('a-hm'),[['q','Itens'],['t','Faturamento']],A.hm,v=>{A.hm=v;renderPress(C);});
  const src=C.S2[A.cat][A.hm];
  const V=WD.map((_,w)=>SLOTS.map(s=>C.nW[w]?src[w][s]/C.nW[w]:0));
  let mx=0,pw=0,ps=0; V.forEach((r,w)=>r.forEach((v,k)=>{ if(v>mx){mx=v;pw=w;ps=k;} }));
  const col=catColor(A.cat);
  const ramp=t=>`color-mix(in srgb, ${col} ${Math.round(6+Math.pow(t,0.85)*94)}%, var(--surface-2))`;
  const el=document.getElementById('a-heat'); el.style.gridTemplateColumns=`40px repeat(${SLOTS.length},minmax(22px,1fr))`;
  let h='<div></div>'+SLOTS.map(s=>`<div class="hh">${s%2===0?slotLbl(s).slice(0,3):''}</div>`).join('');
  WD.forEach((w,wi)=>{ const on=A.wds.has(wi); h+=`<div class="hl" style="${on?'':'opacity:.35'}">${w}</div>`;
    SLOTS.forEach((s,k)=>{ const v=V[wi][k]; const pk=(wi===pw&&k===ps); h+=`<div class="hc${pk?' pk':''}" data-w="${wi}" data-k="${k}" style="background:${v>0&&mx?ramp(v/mx):'var(--surface-2)'};${on?'':'opacity:.2'}"></div>`; }); });
  el.innerHTML=h;
  document.getElementById('a-ramp').style.background=`linear-gradient(90deg, ${ramp(0)}, ${ramp(.5)}, ${ramp(1)})`;
  const fmtv=v=>A.hm==='t'?brl(v):nf1.format(v)+' itens';
  document.getElementById('a-ramp-max').textContent='máx. '+fmtv(mx)+' em 30 min, por noite';
  const nm=GN[A.cat];
  // per-weekday peak list
  const peaks=WD.map((_,w)=>{ let m=0,k=0; V[w].forEach((v,j)=>{if(v>m){m=v;k=j;}}); return {w,m,k}; }).filter(p=>A.wds.has(p.w)&&p.m>0);
  document.getElementById('a-peaks').innerHTML=peaks.map(p=>`<div><small>${WD[p.w]}</small><b>${slotLbl(SLOTS[p.k])}</b><span>${fmtv(p.m)}</span></div>`).join('');
  document.getElementById('a-press-h').textContent = nm==='Bar' ? 'Pressão no bar' : nm==='Cozinha' ? 'Pressão na cozinha' : nm==='Narguile' ? 'Pressão no narguile' : 'Uso da sinuca';
  bindTip(el,e=>{ const c=e.target.closest('.hc'); if(!c) return null; const w=+c.dataset.w, k=+c.dataset.k, v=V[w][k]; const a=SLOTS[k];
    const tq=C.nW[w]?C.S2[A.cat].q[w][a]/C.nW[w]:0, tt=C.nW[w]?C.S2[A.cat].t[w][a]/C.nW[w]:0;
    return `<div class="tt">${nm} · ${WDL[w]} · ${slotLbl(a)}–${slotLbl(a+1)}</div>${tr('Itens por noite',nf1.format(tq))}${tr('Faturamento por noite',brl2(tt))}${tr('Ritmo',tq>0?'1 item a cada '+(tq>=1?nf0.format(1800/tq)+' s':nf0.format(30/tq)+' min'):'—')}${tr('Noites na média',C.nW[w])}`; });
  return {mx,pw,ps:SLOTS[ps]};
}

// ---------- 6. Top products per block ----------
function renderBlocks(C){
  const el=document.getElementById('a-blocks');
  if(A.cat===G_SIN){ el.innerHTML=`<p class="note">A sinuca é vendida por hora de mesa, sem produtos diferentes por faixa.</p>`; return; }
  const agg=BLK.map(()=>new Map()); const nn=C.N||1;
  for(const r of D2.pblk){ const [p,y,w,b,q,t]=r; if(D.products[p][1]!==A.cat) continue; if(A.y!=='all'&&y!==A.y) continue; if(!A.wds.has(w)) continue; const m=agg[b]; const o=m.get(p)||{q:0,t:0}; o.q+=q; o.t+=t; m.set(p,o); }
  el.innerHTML=BLK.map((bl,b)=>{ const arr=[...agg[b].entries()].sort((x,y)=>y[1].q-x[1].q); const tq=arr.reduce((a,x)=>a+x[1].q,0); const top=arr.slice(0,6); const mq=top[0]?top[0][1].q:1;
    return `<div class="blk"><div class="blk-h"><b>${bl}</b><span>${nf0.format(tq/nn)} itens/noite</span></div>${top.map(([p,o])=>`<div class="blk-r"><span class="blk-n" title="${D.products[p][0]}">${D.products[p][0]}</span><span class="blk-v">${nf1.format(o.q/nn)}</span><span class="blk-b"><span style="width:${(o.q/mq*100).toFixed(0)}%;background:${catColor(A.cat)}"></span></span></div>`).join('')||'<p class="note">Sem vendas</p>'}</div>`; }).join('');
}

// ---------- 7. Category share curve ----------
function renderShape(C){
  const el=document.getElementById('a-shape'); const W=Math.max(520,el.clientWidth||700), H=260, ml=40, mr=14, mt=16, mb=28;
  const series=CATS.map(([g,n])=>{ const raw=SLOTS.map(s=>sumW(C.S2[g].q,s)); const t=raw.reduce((a,b)=>a+b,0)||1; return {g,n,v:raw.map(x=>x/t),raw,t}; });
  const mx=niceMax(Math.max(...series.flatMap(s=>s.v))*1.1); const iw=W-ml-mr, ih=H-mt-mb, sx=k=>ml+k*iw/(SLOTS.length-1), sy=v=>mt+ih-v/mx*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Distribuição das vendas de cada categoria ao longo da noite">`;
  s+=axisY(s,ml,W,mr,sy,mx,3,v=>nf0.format(v*100)+'%');
  SLOTS.forEach((sl,k)=>{ if(sl%4===0) s+=`<text x="${sx(k)}" y="${H-8}" text-anchor="middle" fill="var(--ink-3)" font-size="10.5">${slotLbl(sl).slice(0,3)}</text>`; });
  series.forEach(se=>{ s+=`<path d="${se.v.map((v,k)=>`${k?'L':'M'}${sx(k).toFixed(1)},${sy(v).toFixed(1)}`).join('')}" fill="none" stroke="${catColor(se.g)}" stroke-width="2" stroke-linejoin="round"/>`;
    const pk=se.v.indexOf(Math.max(...se.v)); s+=`<circle cx="${sx(pk)}" cy="${sy(se.v[pk])}" r="4" fill="${catColor(se.g)}" stroke="var(--surface)" stroke-width="2"/>`; });
  s+=`<line id="sxh" x1="0" x2="0" y1="${mt}" y2="${mt+ih}" stroke="var(--ink-3)" stroke-dasharray="3 3" opacity="0"/><rect class="hit" x="${ml}" y="${mt}" width="${iw}" height="${ih}" style="fill:transparent"/></svg>`;
  el.innerHTML=rv(s);
  const svg=el.querySelector('svg'), xh=svg.querySelector('#sxh');
  svg.addEventListener('pointermove',e=>{ const r=svg.getBoundingClientRect(); const x=(e.clientX-r.left)*W/r.width; const k=Math.max(0,Math.min(SLOTS.length-1,Math.round((x-ml)/(iw/(SLOTS.length-1))))); xh.setAttribute('x1',sx(k)); xh.setAttribute('x2',sx(k)); xh.setAttribute('opacity',1);
    showTip(e,`<div class="tt">${slotLbl(SLOTS[k])} – ${slotLbl(SLOTS[k]+1)}</div>`+series.map(se=>tr(se.n,nf1.format(se.v[k]*100)+'% das vendas',catColor(se.g))).join('')); });
  svg.addEventListener('pointerleave',()=>{hideTip(); xh.setAttribute('opacity',0);});
  // table
  const stats=series.map(se=>{ const pk=se.v.indexOf(Math.max(...se.v)); let c=0,half=0; for(let k=0;k<se.v.length;k++){ c+=se.v[k]; if(c>=0.5){half=k;break;} } const after1=SLOTS.reduce((a,sl,k)=>a+(sl>=26?se.v[k]:0),0); return {...se,pk:SLOTS[pk],half:SLOTS[half]+1,after1}; });
  document.getElementById('a-shape-lg').innerHTML=series.map(se=>`<span><i style="background:${catColor(se.g)}"></i>${se.n}</span>`).join('');
  document.getElementById('a-shape-t').innerHTML=`<thead><tr><th class="l">Categoria</th><th>Pico</th><th>Metade vendida até</th><th>Vendido depois da 1h</th></tr></thead><tbody>`+stats.map(st=>`<tr><td class="l"><span class="tag"><i style="background:${catColor(st.g)}"></i>${st.n}</span></td><td>${slotLbl(st.pk)}</td><td>${slotLbl(st.half)}</td><td>${nf0.format(st.after1*100)}%</td></tr>`).join('')+'</tbody>';
  return stats;
}

// ---------- 8. Crowd x ticket ----------
function renderCrowd(C){
  const el=document.getElementById('a-crowd'); const W=Math.max(320,el.clientWidth||460), H=280, ml=52, mr=12, mt=14, mb=36;
  const pts=C.nights.map(i=>({i,x:NB[i].cli,y:NB[i].rev/NB[i].cli,g:WG(DM[i].w)})).filter(p=>p.x>=20);
  const ys=pts.map(p=>p.y).sort((a,b)=>a-b); const yHi=ys[Math.floor(ys.length*.99)]||100, yLo=ys[Math.floor(ys.length*.01)]||0;
  const mxX=niceMax(Math.max(...pts.map(p=>p.x),10)*1.03); const mnY=Math.floor(yLo/10)*10, mxY=Math.ceil(yHi/10)*10;
  const iw=W-ml-mr, ih=H-mt-mb, sx=v=>ml+v/mxX*iw, sy=v=>mt+ih-(Math.max(mnY,Math.min(mxY,v))-mnY)/(mxY-mnY||1)*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Clientes por noite versus ticket médio">`;
  for(let k=0;k<=4;k++){ const v=mnY+(mxY-mnY)*k/4, y=sy(v); s+=`<line class="gridl" x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}"/><text x="${ml-8}" y="${y+4}" text-anchor="end" fill="var(--ink-3)" font-size="11">R$ ${nf0.format(v)}</text>`; }
  for(let k=0;k<=4;k++){ const v=mxX*k/4; s+=`<text x="${sx(v)}" y="${H-18}" text-anchor="middle" fill="var(--ink-3)" font-size="11">${nf0.format(v)}</text>`; }
  s+=`<text x="${ml+iw/2}" y="${H-2}" text-anchor="middle" fill="var(--ink-3)" font-size="11">clientes na noite →</text>`;
  pts.forEach(p=>{ s+=`<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="3.5" fill="${WGC[p.g]}" fill-opacity=".6" stroke="var(--surface)" stroke-width="1" data-i="${p.i}"/>`; });
  // bucket medians
  const sorted=[...pts].sort((a,b)=>a.x-b.x); const nb=6, bk=[]; for(let k=0;k<nb;k++){ const sl=sorted.slice(Math.floor(k*sorted.length/nb),Math.floor((k+1)*sorted.length/nb)); if(!sl.length) continue; const yy=sl.map(p=>p.y).sort((a,b)=>a-b); const xx=sl.map(p=>p.x).sort((a,b)=>a-b); bk.push({x:xx[Math.floor(xx.length/2)],y:yy[Math.floor(yy.length/2)]}); }
  s+=`<path d="${bk.map((b,k)=>`${k?'L':'M'}${sx(b.x).toFixed(1)},${sy(b.y).toFixed(1)}`).join('')}" fill="none" stroke="var(--ink)" stroke-width="2"/>`+bk.map(b=>`<circle cx="${sx(b.x)}" cy="${sy(b.y)}" r="4" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>`).join('');
  s+='</svg>'; el.innerHTML=rv(s);
  bindTip(el.querySelector('svg'),e=>{ const i=e.target.dataset&&e.target.dataset.i; if(i==null) return null; const n=NB[+i], x=DM[+i]; return `<div class="tt">${WDL[x.w]}, ${fmtD(x.dt)}</div>${tr('Clientes',nf0.format(n.cli))}${tr('Ticket médio',brl2(n.rev/n.cli))}${tr('Faturamento',brl(n.rev))}`; });
  const lo=bk[0], hi=bk[bk.length-1];
  document.getElementById('a-crowd-t').innerHTML = lo&&hi ? `Nas noites mais vazias (cerca de ${nf0.format(lo.x)} clientes) o ticket mediano é <b>${brl2(lo.y)}</b>. Nas mais cheias (cerca de ${nf0.format(hi.x)}), <b>${brl2(hi.y)}</b>. ${Math.abs(hi.y/lo.y-1)<0.05?'Lotação não derruba o consumo por pessoa: o atendimento está dando conta do pico.':(hi.y<lo.y?'O ticket cai quando a casa enche, sinal de gargalo no atendimento.':'O ticket sobe quando a casa enche.')}` : '';
}

// ---------- 9. Late night ----------
function renderLate(C){
  const W2=WD.map((_,w)=>{ let a=[0,0,0],n=0,tot=0; C.nights.forEach(i=>{ if(DM[i].w!==w) return; n++; tot+=NB[i].rev; for(let k=0;k<3;k++) a[k]+=NB[i].late[k]; }); return {w,n,a:a.map(v=>n?v/n:0),tot:n?tot/n:0}; }).filter(x=>x.n>0);
  const mx=niceMax(Math.max(...W2.map(x=>x.a[0]+x.a[1]+x.a[2]),1));
  const LC=['color-mix(in srgb, var(--accent) 95%, var(--surface))','color-mix(in srgb, var(--accent) 60%, var(--surface))','color-mix(in srgb, var(--accent) 30%, var(--surface))'];
  const LN=['02h–03h','03h–04h','depois das 4h'];
  document.getElementById('a-late-lg').innerHTML=LN.map((n,k)=>`<span><i style="background:${LC[k]}"></i>${n}</span>`).join('');
  const el=document.getElementById('a-late');
  el.innerHTML=W2.map(x=>{ const s=x.a[0]+x.a[1]+x.a[2]; return `<div class="lrow" data-w="${x.w}"><span class="lw">${WD[x.w]}</span><span class="lbar">${x.a.map((v,k)=>v>0?`<span style="width:${(v/mx*100).toFixed(2)}%;background:${LC[k]}"></span>`:'').join('')}</span><span class="lv">${brl(s)}<small>${x.tot?nf1.format(s/x.tot*100):0}% da noite</small></span></div>`; }).join('');
  el.querySelectorAll('.lrow').forEach(r=>bindTip(r,()=>{ const x=W2.find(z=>z.w===+r.dataset.w); return `<div class="tt">${WDL[x.w]} · média por noite</div>`+x.a.map((v,k)=>tr(LN[k],brl2(v),LC[k])).join('')+tr('Noite inteira',brl(x.tot)); }));
  return W2;
}

// ---------- Reads ----------
function renderAReads(C,B,flow,gap,pr,shape,late){
  const out=[];
  const lowE=B.slice(0,3).reduce((a,b)=>({c:a.c+b.cli,v:a.v+b.rate*b.cli}),{c:0,v:0}), hiE=B.slice(3).reduce((a,b)=>({c:a.c+b.cli,v:a.v+b.rate*b.cli}),{c:0,v:0});
  if(lowE.c&&hiE.c) out.push({k:'Couvert',v:`Quando mais de 20% chega antes das 20h, só <b>${nf0.format(hiE.v/hiE.c*100)}%</b> pagam couvert. Nas outras noites, <b>${nf0.format(lowE.v/lowE.c*100)}%</b>. A cobrança começa por volta das <b>${slotLbl(flow.first)}</b>.`});
  out.push({k:'Couvert não cobrado',v:`Estimativa de <b>${brlK(gap.tot)}</b> no período filtrado. ${WGN[gap.byWg.indexOf(Math.max(...gap.byWg))]} concentra a maior parte.`});
  const bar=shape.find(s=>s.g===G_BAR), coz=shape.find(s=>s.g===G_COZ);
  if(bar&&coz) out.push({k:'Bar × cozinha',v:`A cozinha tem pico às <b>${slotLbl(coz.pk)}</b> e o bar às <b>${slotLbl(bar.pk)}</b>. Metade da comida já saiu até ${slotLbl(coz.half)}.`});
  const wk=late.filter(x=>x.w<=3), fs=late.filter(x=>x.w===4||x.w===5);
  const avg=a=>a.length?a.reduce((s,x)=>s+x.a[1]+x.a[2],0)/a.length:0;
  out.push({k:'Depois das 3h',v:`Seg a qui faturam em média <b>${brl(avg(wk))}</b> por noite depois das 3h. Sex e sáb, <b>${brl(avg(fs))}</b>.`});
  document.getElementById('a-reads').innerHTML=out.map(o=>`<div class="read"><div class="k">${o.k}</div><div class="v">${o.v}</div></div>`).join('');
}

let CA=null;
function updateA(){
  CA=computeA(); renderAFilters();
  document.getElementById('a-n').textContent=`${CA.N} noites no filtro`;
  renderCovScatter(CA); const B=renderEarly(CA); const flow=renderFlow(CA); const gap=renderGap(CA);
  const pr=renderPress(CA); renderBlocks(CA); const shape=renderShape(CA); renderCrowd(CA); const late=renderLate(CA);
  renderAReads(CA,B,flow,gap,pr,shape,late);
}

// ---------- Tabs ----------
let aReady=false;
let gReady=false;
function showTab(t){
  const ana=t==='analises', ger=t==='gerencial', geral=t==='geral';
  document.getElementById('tab-geral').hidden=!geral; document.getElementById('tab-ana').hidden=!ana; document.getElementById('tab-ger').hidden=!ger;
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===t?'true':'false'));
  if(ana && !aReady){ aReady=true; updateA(); }
  if(geral) update();
  if(ger && window.__gerRender) window.__gerRender();
  
}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>showTab(b.dataset.t));
addEventListener('resize',()=>{ if(aReady&&!document.getElementById('tab-ana').hidden){ clearTimeout(window.__ra); window.__ra=setTimeout(()=>{renderCovScatter(CA);renderEarly(CA);renderFlow(CA);renderShape(CA);renderCrowd(CA);},150);} });
window.__showTab=showTab;

let rt; addEventListener('resize',()=>{clearTimeout(rt); rt=setTimeout(()=>{renderMonth(CUR);renderArr(CUR);renderWd(CUR);},150);});
})();

};
window.bootGerencial = function(){

// ================= ABA GERENCIAL =================
(function(){
const D=window.__GD;
const G=D.G;
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const WD=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'], WDL=['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
const nf0=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}), nf1=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
const brl=v=>(v<0?'−':'')+'R$ '+nf0.format(Math.abs(Math.round(v)));
const brl2=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const brlK=v=>{const a=Math.abs(v),s=v<0?'−':''; return a>=1e6?s+'R$ '+nf1.format(a/1e6).replace(',0','')+' mi':a>=1e4?s+'R$ '+nf0.format(a/1e3)+' mil':a>=1e3?s+'R$ '+nf1.format(a/1e3)+' mil':s+'R$ '+nf0.format(a);};
const sg=v=>(v>0?'+':v<0?'−':'')+nf1.format(Math.abs(v)*100)+'%';
const yoy=(a,b)=>b>0?a/b-1:null;
const pill=v=>{ if(v==null||!isFinite(v)) return '<span class="pill flat">—</span>'; const c=Math.abs(v)<0.005?'flat':v>0?'up':'down'; return `<span class="pill ${c}">${c==='up'?'▲':c==='down'?'▼':'•'} ${nf1.format(Math.abs(v)*100)}%</span>`; };
const ppill=v=>{ if(v==null||!isFinite(v)) return '<span class="pill flat">—</span>'; const c=Math.abs(v)<0.005?'flat':v>0?'up':'down'; return `<span class="pill ${c}">${c==='up'?'▲':c==='down'?'▼':'•'} ${nf1.format(Math.abs(v)*100)} p.p.</span>`;};
const cv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const tip=document.getElementById('tip');
function showTip(e,h){tip.innerHTML=h;tip.classList.add('on');const r=tip.getBoundingClientRect();let x=e.clientX+14,y=e.clientY+14;if(x+r.width>innerWidth-8)x=e.clientX-r.width-14;if(y+r.height>innerHeight-8)y=e.clientY-r.height-14;tip.style.left=Math.max(8,x)+'px';tip.style.top=Math.max(8,y)+'px';}
const hideTip=()=>tip.classList.remove('on');
const tr=(k,v)=>`<div class="tr"><span>${k}</span><b>${v}</b></div>`;
const cap=s=>s[0].toUpperCase()+s.slice(1);

// ---------- nights ----------
const N=D.nights.map(r=>{const [y,m,d]=r[0].split('-').map(Number); const dt=new Date(y,m-1,d); return {s:r[0],y,m:m-1,d,dt,w:(dt.getDay()+6)%7,rev:r[1],cli:r[2],covq:r[3],covr:r[4],early:r[5],items:r[6],g:r.slice(7)};});
const K=(y,m)=>y*12+m;
const byM={}; N.forEach(n=>{(byM[K(n.y,n.m)]=byM[K(n.y,n.m)]||[]).push(n);});
const has=(y,m)=>!!byM[K(y,m)];
const agg=list=>{const o={rev:0,cli:0,covq:0,covr:0,items:0,n:0,g:G.map(()=>0),wd:[0,0,0,0,0,0,0],wdRev:[0,0,0,0,0,0,0],wdCli:[0,0,0,0,0,0,0]}; list.forEach(x=>{o.n++;o.rev+=x.rev;o.cli+=x.cli;o.covq+=x.covq;o.covr+=x.covr;o.items+=x.items;x.g.forEach((v,i)=>o.g[i]+=v);o.wd[x.w]++;o.wdRev[x.w]+=x.rev;o.wdCli[x.w]+=x.cli;}); return o;};
const nightsOf=(y,ms)=>ms.flatMap(m=>byM[K(y,m)]||[]);
const last=N[N.length-1];
const YEARS=[...new Set(N.map(n=>n.y))];
const monthsOf=y=>MES.map((_,m)=>m).filter(m=>has(y,m));

let COVB; {let bc=0,bq=0; N.forEach(n=>{ if(n.cli>0&&n.early/n.cli<0.10){bc+=n.cli;bq+=n.covq;} }); COVB=bc?bq/bc:0.74;}
const EXP=new Map(); {const byW=[[],[],[],[],[],[],[]]; N.forEach(n=>byW[n.w].push(n)); byW.forEach(arr=>arr.forEach((n,i)=>{ if(i<4) return; const prev=arr.slice(Math.max(0,i-8),i).map(x=>x.rev).sort((a,b)=>a-b); EXP.set(n.s,prev[Math.floor(prev.length/2)]); }));}
const PM={}; D.pm.forEach(([p,ym,t,q])=>{ (PM[ym]=PM[ym]||{})[p]=(PM[ym]&&PM[ym][p]?PM[ym][p]:0)+t; });
const ymS=(y,m)=>`${y}-${String(m+1).padStart(2,'0')}`;

let GY=last.y, GP='all';

function period(){
  const ms = GP==='all' ? monthsOf(GY) : [GP];
  const lbl = GP==='all' ? (ms.length===12?`${GY}`:`${MES[ms[0]]}–${MES[ms[ms.length-1]]}/${String(GY).slice(2)}`) : `${MES[GP]}/${String(GY).slice(2)}`;
  const nameL = GP==='all' ? (ms.length===12?`o ano de ${GY}`:`${GY} até ${MESL[ms[ms.length-1]]}`) : `${MESL[GP]} de ${GY}`;
  // base: same months last year, else previous month
  let base=null;
  if(ms.every(m=>has(GY-1,m))) base={kind:'ly',pairs:ms.map(m=>[[GY,m],[GY-1,m]]),lbl: GP==='all'?(ms.length===12?`${GY-1}`:`${MES[ms[0]]}–${MES[ms[ms.length-1]]}/${String(GY-1).slice(2)}`):`${MES[GP]}/${String(GY-1).slice(2)}`};
  else if(GP!=='all'){ const py=GP?GY:GY-1, pm=GP?GP-1:11; if(has(py,pm)) base={kind:'pm',pairs:[[[GY,GP],[py,pm]]],lbl:`${MES[pm]}/${String(py).slice(2)}`}; }
  let prev=null; if(GP!=='all'){ const py=GP?GY:GY-1, pm=GP?GP-1:11; if(has(py,pm)) prev={y:py,m:pm,lbl:`${MES[pm]}/${String(py).slice(2)}`}; }
  return {ms,lbl,nameL,base,prev};
}

function decompose(A,B){
  const avgR=B.wdRev.map((v,w)=>B.wd[w]?v/B.wd[w]:(B.n?B.rev/B.n:0)), avgC=B.wdCli.map((v,w)=>B.wd[w]?v/B.wd[w]:(B.n?B.cli/B.n:0));
  const E=A.wd.reduce((s,n,w)=>s+n*avgR[w],0), CE=A.wd.reduce((s,n,w)=>s+n*avgC[w],0), TE=CE?E/CE:0;
  return {cal:E-B.rev, pub:(A.cli-CE)*TE, tkt:A.rev-A.cli*TE, E};
}

function filters(){
  const sy=document.getElementById('g-year'); sy.innerHTML='';
  YEARS.forEach(y=>{const b=document.createElement('button'); b.type='button'; b.textContent=y; b.setAttribute('aria-pressed',y===GY?'true':'false'); b.onclick=()=>{GY=y; GP='all'; render();}; sy.appendChild(b);});
  const sp=document.getElementById('g-per'); sp.innerHTML='';
  const mk=(v,l)=>{const b=document.createElement('button'); b.type='button'; b.className='chip mini'; b.textContent=l; b.setAttribute('aria-pressed',v===GP?'true':'false'); b.onclick=()=>{GP=v; render();}; sp.appendChild(b);};
  mk('all','Ano todo'); monthsOf(GY).forEach(m=>mk(m,MES[m]));
}

function render(){
  filters();
  const P=period(), A=agg(nightsOf(GY,P.ms));
  const B=P.base?agg(P.base.pairs.map(p=>byM[K(p[1][0],p[1][1])]||[]).flat()):null;
  const PV=P.prev?agg(byM[K(P.prev.y,P.prev.m)]):null;
  const partial = GY===last.y && GP==='all' && P.ms.length<12;
  document.getElementById('g-note').textContent=`${A.n} noites abertas${partial?` · dados até ${String(last.d).padStart(2,'0')}/${String(last.m+1).padStart(2,'0')}`:''}`;
  const tk=x=>x&&x.cli?x.rev/x.cli:0, pn=x=>x&&x.n?x.rev/x.n:0, cr=x=>x&&x.cli?x.covq/x.cli:0;
  let dc=null; if(P.base){ dc={cal:0,pub:0,tkt:0,E:0}; P.base.pairs.forEach(([a,b])=>{ const r=decompose(agg(byM[K(a[0],a[1])]),agg(byM[K(b[0],b[1])])); dc.cal+=r.cal; dc.pub+=r.pub; dc.tkt+=r.tkt; dc.E+=r.E; }); }

  // money
  const ns=nightsOf(GY,P.ms);
  const covLost=ns.map(n=>({n,v:Math.max(0,COVB*n.cli-n.covq)*(n.covq?n.covr/n.covq:15)})).filter(x=>x.v>0);
  const covTot=covLost.reduce((s,x)=>s+x.v,0); const covByW=[0,0,0,0,0,0,0]; covLost.forEach(x=>covByW[x.n.w]+=x.v); const covW=covByW.indexOf(Math.max(...covByW));
  const weak=ns.map(n=>({n,e:EXP.get(n.s)})).filter(x=>x.e&&x.n.rev<0.85*x.e).map(x=>({...x,v:x.e-x.n.rev})).sort((a,b)=>b.v-a.v);
  const weakTot=weak.reduce((s,x)=>s+x.v,0);
  let drops=[], dropTot=0;
  if(P.base){ const pa={},pb={}; P.base.pairs.forEach(([a,b])=>{ Object.entries(PM[ymS(a[0],a[1])]||{}).forEach(([p,t])=>pa[p]=(pa[p]||0)+t); Object.entries(PM[ymS(b[0],b[1])]||{}).forEach(([p,t])=>pb[p]=(pb[p]||0)+t); });
    drops=Object.keys(pb).map(p=>({p:+p,v:pb[p]-(pa[p]||0),b:pb[p]})).filter(x=>x.v>0&&x.b>=2000*P.ms.length).sort((a,b)=>b.v-a.v).slice(0,5); dropTot=drops.reduce((s,x)=>s+x.v,0); }
  const pName=p=>D.prods[p][0].toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
  const MONEY=[
    {t:'Couvert não cobrado',v:covTot,d:`Clientes que saíram antes do horário de cobrança. Comparado com as noites em que quase todo mundo chega depois das 20h, quando ${nf0.format(COVB*100)}% pagam couvert.`,
      list:WD.map((w,i)=>[cap(WDL[i]),covByW[i]]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([a,b])=>[a,brl(b)]),
      todo:`<b>Ação:</b> antecipar a cobrança do couvert ou cobrar na entrada ${covW===6?'no domingo à tarde':'nas noites de '+WDL[covW]}.`},
    {t:'Noites abaixo do normal',v:weakTot,d:`${weak.length} noite${weak.length===1?'':'s'} venderam menos de 85% do normal para aquele dia da semana (mediana das 8 semanas anteriores).`,
      list:weak.slice(0,4).map(x=>[`${WD[x.n.w]} ${String(x.n.d).padStart(2,'0')}/${String(x.n.m+1).padStart(2,'0')} · vendeu ${brlK(x.n.rev)}`,'−'+brl(x.v)]),
      todo:`<b>Ação:</b> cruzar com a agenda de atrações, clima e eventos da cidade nessas datas.`},
    {t:'Produtos que perderam venda',v:dropTot,d:P.base?`Os 5 itens que mais caíram contra ${P.base.lbl}. Parte pode ter migrado para outros produtos.`:`Sem período anterior na base para comparar.`,
      list:drops.map(x=>[pName(x.p),'−'+brl(x.v)]),
      todo:`<b>Ação:</b> checar ruptura de estoque, troca de preço ou saída do cardápio desses itens.`},
  ].sort((a,b)=>b.v-a.v);
  const moneyTot=MONEY.reduce((s,x)=>s+x.v,0);

  // headline + bullets
  const dRev=B?yoy(A.rev,B.rev):null;
  let head=`${cap(P.nameL)} ${GP==='all'&&partial?'acumula':'vendeu'} <em>${brlK(A.rev)}</em>`;
  if(B){ const effs=[['o calendário',dc.cal],['o público',dc.pub],['o ticket',dc.tkt]].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
    head+=`, ${sg(dRev)} sobre ${P.base.lbl}. Quem mais pesou foi ${effs[0][0]} (${effs[0][1]>=0?'+':'−'}${brlK(Math.abs(effs[0][1]))}).`; }
  else head+=` em ${A.n} noites, com ticket médio de ${brl2(tk(A))}.`;
  document.getElementById('g-head').innerHTML=head;
  const bl=[];
  if(B){ const sat=A.wd[4]+A.wd[5], satB=B.wd[4]+B.wd[5];
    bl.push([dc.cal>=0?'ok':'wa',`<b>Calendário ${dc.cal>=0?'ajudou':'atrapalhou'}:</b> ${sat} noites de sexta e sábado, contra ${satB} em ${P.base.lbl}. Efeito de ${dc.cal>=0?'+':'−'}${brlK(Math.abs(dc.cal))}.`]);
    bl.push([tk(A)>=tk(B)?'ok':'al',`<b>Ticket ${tk(A)>=tk(B)?'subiu':'caiu'} ${nf1.format(Math.abs(yoy(tk(A),tk(B)))*100)}%</b> para ${brl2(tk(A))} por cliente.`]);
    bl.push([A.cli>=B.cli?'ok':'al',`<b>Público ${A.cli>=B.cli?'cresceu':'caiu'} ${nf1.format(Math.abs(yoy(A.cli,B.cli))*100)}%</b>: ${nf0.format(A.cli)} clientes, ${nf0.format(A.n?A.cli/A.n:0)} por noite.`]);
  } else {
    let best=null; P.ms.forEach(m=>{const x=agg(byM[K(GY,m)]); if(!best||x.rev>best.rev) best={m,rev:x.rev};});
    const wr=[0,1,2,3,4,5,6].map(w=>A.wd[w]?A.wdRev[w]/A.wd[w]:0); const bw=wr.indexOf(Math.max(...wr));
    if(P.ms.length>1) bl.push(['ok',`<b>Melhor mês:</b> ${MESL[best.m]}, com ${brlK(best.rev)}.`]);
    bl.push(['ok',`<b>Noite mais forte:</b> ${WDL[bw]}, com média de ${brlK(wr[bw])} por noite.`]);
    bl.push(['wa',`<b>${nf0.format(A.cli)} clientes</b>, ${nf0.format(A.n?A.cli/A.n:0)} por noite em média.`]);
  }
  bl.push(['wa',`<b>${brlK(moneyTot)} na mesa</b> no período, a maior parte em ${MONEY[0].t.toLowerCase()}.`]);
  document.getElementById('g-bul').innerHTML=bl.map(([c,t])=>`<li><span class="ic ${c}">${c==='ok'?'✓':c==='al'?'!':'•'}</span><span>${t}</span></li>`).join('');

  // scoreboard
  document.getElementById('g-sb-sub').textContent = `${P.lbl}${P.base?` contra ${P.base.lbl}`:''}${PV&&P.base&&P.base.kind==='ly'?` e contra ${P.prev.lbl}`:''}`;
  const KP=[
    {l:'Venda',v:brlK(A.rev),f:x=>x.rev},
    {l:'Clientes',v:nf0.format(A.cli),f:x=>x.cli},
    {l:'Ticket médio',v:brl2(tk(A)),f:tk},
    {l:'Venda por noite',v:brlK(pn(A)),f:pn},
    {l:'Pagaram couvert',v:nf0.format(cr(A)*100)+'%',f:cr,pp:1},
  ];
  const cmp=(k,X)=>k.pp?ppill(k.f(A)-k.f(X)):pill(yoy(k.f(A),k.f(X)));
  document.getElementById('g-kpis').innerHTML=KP.map(k=>{ const d=B?(k.pp?k.f(A)-k.f(B):yoy(k.f(A),k.f(B))):null; const st=d==null?'ink-3':d>0.005?'good':d<-0.005?'bad':'ink-3';
    let rows=''; if(B) rows+=`${cmp(k,B)}<span>vs ${P.base.lbl}</span>`; if(PV&&!(P.base&&P.base.kind==='pm')) rows+=`${cmp(k,PV)}<span>vs ${P.prev.lbl}</span>`; if(!rows) rows=`<span class="pill flat">—</span><span>sem período anterior na base</span>`;
    return `<div class="kpi"><div class="lbl"><span>${k.l}</span><span class="dot" style="background:var(--${st})"></span></div><div class="val">${k.v}</div><div class="cmp">${rows}</div></div>`; }).join('');

  // why
  const why=document.getElementById('g-why');
  document.getElementById('g-why-e').hidden=!!B; why.querySelectorAll('.gw').forEach(x=>x.hidden=!B);
  if(!B){ document.getElementById('g-why-sub').textContent=''; document.getElementById('g-why-msg').textContent=`A base começa em janeiro de 2025, então não há período anterior para comparar ${P.nameL}. Escolha um mês de 2025 a partir de fevereiro, ou o ano de 2026.`; }
  else {
    document.getElementById('g-why-sub').textContent=`${P.base.lbl} → ${P.lbl}`;
    document.getElementById('g-wf-h').textContent=`De ${P.base.lbl} até ${P.lbl}`;
    drawWF(B.rev,dc,A.rev,P.base.lbl,P.lbl);
    document.getElementById('g-wf-t').innerHTML=`Se ${P.lbl} tivesse vendido igual a ${P.base.lbl} em cada dia da semana, só o calendário levaria a venda para <b>${brlK(dc.E)}</b>. A partir daí, o público ${dc.pub>=0?'somou':'tirou'} <b>${brlK(Math.abs(dc.pub))}</b> e o ticket ${dc.tkt>=0?'somou':'tirou'} <b>${brlK(Math.abs(dc.tkt))}</b>.`;
    document.getElementById('g-cal').innerHTML=`<thead><tr><th></th>${WD.map(w=>`<th>${w}</th>`).join('')}<th>Total</th></tr></thead><tbody>
      <tr><td>${P.base.lbl}</td>${B.wd.map(v=>`<td>${v}</td>`).join('')}<td>${B.n}</td></tr>
      <tr><td><b>${P.lbl}</b></td>${A.wd.map((v,i)=>`<td class="${v>B.wd[i]?'hi':''}">${v}</td>`).join('')}<td><b>${A.n}</b></td></tr></tbody>`;
    drawCat(A,B,P);
  }

  // money
  document.getElementById('g-money-sub').textContent=`estimativas para ${P.nameL}, da maior para a menor`;
  document.getElementById('g-money-total').innerHTML=`<b>${brlK(moneyTot)}</b><span>que poderiam ter entrado (${nf1.format(moneyTot/A.rev*100)}% da venda do período)</span>`;
  document.getElementById('g-money').innerHTML=MONEY.map((x,i)=>`<article class="mc"><span class="rk">${i+1} de 3</span><h4>${x.t}</h4><div class="amt">${brlK(x.v)}<small>no período</small></div><p>${x.d}</p><ul>${x.list.map(([a,b])=>`<li><span>${a}</span><b>${b}</b></li>`).join('')||'<li><span>Nada relevante no período</span><b></b></li>'}</ul><div class="do">${x.todo}</div></article>`).join('');
  projections();
}

function drawWF(R0,dc,R1,l0,l1){
  const st=[{k:l0,v:R0,t:1},{k:'Calendário',v:dc.cal},{k:'Público',v:dc.pub},{k:'Ticket',v:dc.tkt},{k:l1,v:R1,t:1}];
  const el=document.getElementById('g-wf'); const W=Math.max(460,el.clientWidth||600), H=290, ml=8, mr=8, mt=26, mb=30;
  let lo=Infinity,hi=0,run=0; st.forEach(s=>{ if(s.t){run=s.v;} else {lo=Math.min(lo,run,run+s.v);run+=s.v;} hi=Math.max(hi,run,s.t?s.v:0); });
  lo=Math.min(lo,R0,R1); const base=Math.max(0,lo-(hi-lo)*0.9); const top=hi+(hi-lo)*0.12;
  const iw=W-ml-mr, ih=H-mt-mb, bw=iw/st.length, pw=Math.min(70,bw*0.6), sy=v=>mt+ih-(v-base)/(top-base||1)*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cascata da variação de venda">`; run=0;
  st.forEach((x,i)=>{ let a,b,col; if(x.t){a=base;b=x.v;run=x.v;col=i?'--y26':'--y25';} else {a=run;b=run+x.v;run=b;col=x.v>=0?'--good':'--bad';}
    const X=ml+bw*i+(bw-pw)/2, Y=sy(Math.max(a,b)), h=Math.max(2,Math.abs(sy(a)-sy(b)));
    s+=`<rect x="${X}" y="${Y}" width="${pw}" height="${h}" rx="3" fill="${cv(col)}"/>`;
    if(i<st.length-1) s+=`<line x1="${X+pw}" x2="${ml+bw*(i+1)+(bw-pw)/2}" y1="${sy(run)}" y2="${sy(run)}" stroke="${cv('--line-2')}" stroke-dasharray="3 3"/>`;
    s+=`<text x="${X+pw/2}" y="${Y-8}" text-anchor="middle" font-size="12" font-weight="600" fill="${cv(x.t?'--ink':(x.v>=0?'--good':'--bad'))}">${x.t?brlK(x.v):(x.v>=0?'+':'−')+brlK(Math.abs(x.v)).replace('R$ ','')}</text>`;
    s+=`<text x="${X+pw/2}" y="${H-8}" text-anchor="middle" font-size="12" fill="${cv(x.t?'--ink':'--ink-2')}" font-weight="${x.t?600:400}">${x.k}</text>`; });
  s+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ih}" y2="${mt+ih}" stroke="${cv('--line-2')}"/></svg>`;
  el.innerHTML=s;
}
function drawCat(A,B,P){
  const rows=G.map((g,i)=>({g,d:A.g[i]-B.g[i],a:A.g[i],b:B.g[i]})).sort((x,y)=>y.d-x.d);
  const mx=Math.max(...rows.map(r=>Math.abs(r.d)),1);
  const el=document.getElementById('g-cat'); const W=Math.max(300,el.clientWidth||420), rh=26, H=rows.length*rh+6, lw=78, rw=70, iw=W-lw-rw, cx=lw+iw/2;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Diferença de venda por área">`;
  s+=`<line x1="${cx}" x2="${cx}" y1="0" y2="${H}" stroke="${cv('--line-2')}"/>`;
  rows.forEach((r,i)=>{ const y=i*rh+4, w=Math.abs(r.d)/mx*(iw/2-4), x=r.d>=0?cx:cx-w;
    s+=`<text x="0" y="${y+15}" font-size="12" fill="${cv('--ink')}">${r.g}</text><rect x="${x}" y="${y+4}" width="${Math.max(1,w)}" height="${rh-10}" rx="3" fill="${cv(r.d>=0?'--good':'--bad')}" data-i="${i}"/>`;
    s+=`<text x="${W}" y="${y+15}" text-anchor="end" font-size="11.5" fill="${cv(r.d>=0?'--good':'--bad')}">${r.d>=0?'+':'−'}${brlK(Math.abs(r.d)).replace('R$ ','')}</text>`; });
  s+='</svg>'; el.innerHTML=s;
  const svg=el.querySelector('svg'); svg.onpointermove=e=>{const i=e.target.dataset.i; if(i==null){hideTip();return;} const r=rows[+i]; showTip(e,`<div class="tt">${r.g}</div>${tr(P.base.lbl,brl(r.b))}${tr(P.lbl,brl(r.a))}${tr('Variação',r.b?sg(r.a/r.b-1):'—')}`);}; svg.onpointerleave=hideTip;
}

function projections(){
  const y=last.y; const real=MES.map((_,m)=>agg(byM[K(y,m)]||[])), prev=MES.map((_,m)=>agg(byM[K(y-1,m)]||[]));
  const lf=last.m;
  const ytdA=real.slice(0,lf+1).reduce((s,x)=>s+x.rev,0), ytdB=prev.slice(0,lf+1).reduce((s,x)=>s+x.rev,0);
  const g3A=real.slice(lf-2,lf+1).reduce((s,x)=>s+x.rev,0), g3B=prev.slice(lf-2,lf+1).reduce((s,x)=>s+x.rev,0);
  const gY=ytdA/ytdB-1, g3=g3A/g3B-1, gLo=Math.min(gY,g3), gHi=Math.max(gY,g3), gMid=(gLo+gHi)/2;
  function projMonth(m,g){ const B=prev[m]; const avg=B.wdRev.map((v,w)=>B.wd[w]?v/B.wd[w]:B.rev/B.n); let s=0; const days=new Date(y,m+1,0).getDate(); for(let d=1;d<=days;d++){ s+=avg[(new Date(y,m,d).getDay()+6)%7]; } return s*(B.n/days)*(1+g); }
  const fut=[]; for(let m=lf+1;m<12;m++) fut.push({m,base:projMonth(m,gMid),lo:projMonth(m,gLo),hi:projMonth(m,gHi)});
  const yrB=prev.reduce((s,x)=>s+x.rev,0), yrBase=ytdA+fut.reduce((s,x)=>s+x.base,0), yrLo=ytdA+fut.reduce((s,x)=>s+x.lo,0), yrHi=ytdA+fut.reduce((s,x)=>s+x.hi,0);
  document.getElementById('g-proj-sub').textContent=`com base nas vendas até ${String(last.d).padStart(2,'0')}/${String(last.m+1).padStart(2,'0')}/${y}`;
  document.getElementById('g-proj').innerHTML=fut.slice(0,2).map(f=>`<div class="pc"><small>${MESL[f.m]} ${y}</small><b>${brlK(f.base)}</b><span>faixa de ${brlK(f.lo)} a ${brlK(f.hi)}</span><span>${MES[f.m]}/${String(y-1).slice(2)} vendeu ${brlK(prev[f.m].rev)}</span></div>`).join('')+
    `<div class="pc"><small>Ano de ${y}</small><b>${brlK(yrBase)}</b><span>faixa de ${brlK(yrLo)} a ${brlK(yrHi)}</span><span>${sg(yrBase/yrB-1)} sobre os ${brlK(yrB)} de ${y-1}</span></div>`;
  document.getElementById('g-proj-t').innerHTML=`<b>Como calculei:</b> para cada noite que falta, uso a venda média daquele dia da semana no mesmo mês de ${y-1} e aplico o crescimento de ${y}. O cenário otimista usa o crescimento do ano (${sg(gHi)}), o conservador usa o dos últimos 3 meses (${sg(gLo)}) e o número principal fica no meio (${sg(gMid)}). Natal e réveillon entram pelo histórico de dezembro de ${y-1}.`;
  const el=document.getElementById('g-pchart'); const W=Math.max(700,el.clientWidth||1000), H=280, ml=76, mr=10, mt=22, mb=28;
  const vals=[...prev.map(x=>x.rev),...real.map(x=>x.rev),...fut.map(x=>x.hi)]; const mx=Math.ceil(Math.max(...vals)*1.1/100000)*100000;
  const iw=W-ml-mr, ih=H-mt-mb, bw=iw/12, pw=Math.min(28,(bw-14)/2), sy=v=>mt+ih-v/mx*ih;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Venda mensal e projeção">`;
  for(let v=0;v<=mx+1;v+=mx/4){ s+=`<line x1="${ml}" x2="${W-mr}" y1="${sy(v)}" y2="${sy(v)}" stroke="${cv('--line')}"/><text x="${ml-8}" y="${sy(v)+4}" text-anchor="end" font-size="11" fill="${cv('--ink-3')}">${brlK(v)}</text>`; }
  const bar=(x,v,fill,extra='')=>{const t=sy(v),r=Math.min(4,mt+ih-t); return `<path d="M${x},${mt+ih}V${t+r}Q${x},${t} ${x+r},${t}H${x+pw-r}Q${x+pw},${t} ${x+pw},${t+r}V${mt+ih}Z" fill="${fill}" ${extra}/>`;};
  const y26=cv('--y26');
  for(let m=0;m<12;m++){ const cx=ml+bw*m+bw/2, f=fut.find(x=>x.m===m), sel=(GY===y&&(GP==='all'?real[m].n>0:GP===m))||(GY===y-1&&(GP==='all'||GP===m));
    s+=bar(cx-pw-1,prev[m].rev,cv('--y25'));
    if(f){ s+=bar(cx+1,f.base,`color-mix(in srgb, ${y26} 30%, transparent)`,`stroke="${y26}" stroke-dasharray="4 3"`); const xx=cx+1+pw/2; s+=`<line x1="${xx}" x2="${xx}" y1="${sy(f.lo)}" y2="${sy(f.hi)}" stroke="${cv('--ink-3')}" stroke-width="2"/><line x1="${xx-5}" x2="${xx+5}" y1="${sy(f.lo)}" y2="${sy(f.lo)}" stroke="${cv('--ink-3')}" stroke-width="2"/><line x1="${xx-5}" x2="${xx+5}" y1="${sy(f.hi)}" y2="${sy(f.hi)}" stroke="${cv('--ink-3')}" stroke-width="2"/>`; }
    else if(real[m].n) s+=bar(cx+1,real[m].rev,y26);
    s+=`<text x="${cx}" y="${H-8}" text-anchor="middle" font-size="11.5" fill="${cv(sel&&GP!=='all'?'--ink':'--ink-2')}" font-weight="${sel&&GP!=='all'?700:400}">${MES[m]}</text><rect x="${ml+bw*m}" y="${mt}" width="${bw}" height="${ih}" fill="transparent" data-m="${m}"/>`; }
  s+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ih}" y2="${mt+ih}" stroke="${cv('--line-2')}"/></svg>`;
  el.innerHTML=s; const svg=el.querySelector('svg');
  svg.onpointermove=e=>{const mm=e.target.dataset.m; if(mm==null){hideTip();return;} const m=+mm, f=fut.find(x=>x.m===m);
    showTip(e,`<div class="tt">${MESL[m]}</div>${tr(String(y-1),brl(prev[m].rev))}${f?tr(y+' projetado',brl(f.base))+tr('Faixa',brlK(f.lo)+' a '+brlK(f.hi)):tr(String(y),real[m].n?brl(real[m].rev):'—')}${!f&&real[m].n&&prev[m].rev?tr('Variação',sg(real[m].rev/prev[m].rev-1)):''}`);};
  svg.onpointerleave=hideTip;
}

window.__gerRender=render;
render();
})();


};
