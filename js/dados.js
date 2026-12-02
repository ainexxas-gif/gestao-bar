/* Converte o JSON da função paineis.painel() nos formatos que o painel usa.
   Entrada (payload):
     cube  [data, hora, categoria, valor, qtde]   hora -1 = sem horário
     prods [id, nome, categoria]
     pdia  [data, produto_id, valor, qtde]
     slots [data, slot, categoria, qtde, valor]   slot 0 = 12h00 … 35 = 5h30
     pblk  [produto_id, ano, dia_semana(1=seg), faixa, qtde, valor]
*/
(function(){
  const ORDEM = ['Bar','Cozinha','Narguile','Couvert','Sinuca','Diversos','Quebra'];
  const ENT = 'Entrada';

  function categorias(p){
    const nomes = (p.cats||[]).map(c=>c.nome).filter(n=>n!==ENT);
    const fixas = ORDEM.filter(n=>nomes.includes(n));
    const outras = nomes.filter(n=>!ORDEM.includes(n));
    return [...fixas, ...outras].slice(0,7);
  }

  window.montarDados = function(p){
    const dias = [...new Set(p.cube.map(r=>r[0]))].sort();
    const di = new Map(dias.map((d,i)=>[d,i]));
    const cats = categorias(p);
    const groups = [...cats, ENT];
    const gi = new Map(groups.map((g,i)=>[g,i]));
    const gIdx = c => gi.has(c) ? gi.get(c) : (c===ENT ? groups.length-1 : cats.length-1);

    // ---------- painel principal ----------
    const cube = p.cube.map(([d,h,c,v,q])=>[di.get(d), h, gIdx(c), +v, +q]);
    const prodIds = p.prods.map(r=>r[0]);
    const pi = new Map(prodIds.map((id,i)=>[id,i]));
    const products = p.prods.map(([id,nome,cat])=>[nome, gIdx(cat)]);
    const ehEntrada = new Set(p.prods.filter(r=>r[2]===ENT).map(r=>r[0]));
    const pdays = p.pdia.filter(r=>!ehEntrada.has(r[1])).map(([d,id,v,q])=>[pi.get(id), di.get(d), +v, +q]);
    const D = {days:dias, groups, cube, products, pdays};

    // ---------- análises ----------
    const slots = p.slots.map(([d,s,c,q,v])=>[di.get(d), s, gIdx(c), +q, +v]);
    const blkCats = new Set(['Bar','Cozinha','Narguile'].map(n=>gi.get(n)).filter(x=>x!=null));
    const pblk = p.pblk.filter(r=>pi.has(r[0]) && blkCats.has(products[pi.get(r[0])][1]))
      .map(([id,ano,dow,b,q,v])=>[pi.get(id), ano-2025, dow-1, b, +q, +v]);
    const D2 = {slots, pblk};

    // ---------- gerencial ----------
    const G = cats.filter(n=>n!=='Quebra');
    const ehCouvert = n => /couvert/i.test(n);
    const noites = new Map();
    for(const [d,h,c,v,q] of p.cube){
      let n = noites.get(d); if(!n){ n={rev:0,cli:0,covq:0,covr:0,early:0,items:0,g:G.map(()=>0)}; noites.set(d,n); }
      if(c===ENT){ n.cli+=+q; if(h>=6 && h<20) n.early+=+q; continue; }
      n.rev+=+v; n.items+=+q;
      if(ehCouvert(c)){ n.covq+=+q; n.covr+=+v; }
      const k=G.indexOf(c); if(k>=0) n.g[k]+=+v;
    }
    const nights = dias.map(d=>{ const n=noites.get(d); return [d, n.rev, n.cli, n.covq, n.covr, n.early, n.items, ...n.g]; });
    const tot = new Map(); for(const [d,id,v] of p.pdia) tot.set(id,(tot.get(id)||0)+(+v));
    const gp = p.prods.filter(([id,,cat])=>cat!==ENT && cat!=='Quebra' && !ehCouvert(cat) && (tot.get(id)||0)>3000);
    const gpi = new Map(gp.map((r,i)=>[r[0],i]));
    const pmAgg = new Map();
    for(const [d,id,v,q] of p.pdia){ if(!gpi.has(id)) continue; const k=gpi.get(id)+'|'+d.slice(0,7); const o=pmAgg.get(k)||[0,0]; o[0]+=+v; o[1]+=+q; pmAgg.set(k,o); }
    const pm = [...pmAgg].map(([k,[v,q]])=>{ const [i,ym]=k.split('|'); return [+i, ym, Math.round(v*100)/100, Math.round(q)]; });
    const GD = {G, nights, prods:gp.map(r=>[r[1],r[2]]), pm};

    const anos = [...new Set(dias.map(d=>+d.slice(0,4)))];
    return {D, D2, GD, temHora: p.slots.length>0, anos, dias:dias.length};
  };
})();
