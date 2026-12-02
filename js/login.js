/* Login: celular em 3D que acompanha o mouse e alterna as telas do painel */
(function(){
  const fone = document.getElementById('lgFone'), palco = document.getElementById('lgPalco');
  if(!fone) return;
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // mapa de calor ilustrativo (7 dias × 11 horas)
  const heat = document.getElementById('lgHeat');
  const forca = [.12,.15,.22,.35,.5,.62,.7,.66,.5,.3,.14];
  const dia = [.35,.3,.4,.55,.9,1,.6];
  let h = '';
  dia.forEach(d => forca.forEach(f => { const v = Math.min(1, d * f * 1.25 + (Math.sin(d * 9 + f * 7) * .05)); h += `<i style="background:color-mix(in srgb, #d9a040 ${Math.round(8 + v * 92)}%, #1a1714)"></i>`; }));
  heat.innerHTML = h;
  // barras ilustrativas (12 meses, 2 projetados)
  const b = document.getElementById('lgBarras');
  const alt = [62,57,60,61,66,67,63,61,65,72,74,88];
  b.innerHTML = alt.map((v,i) => `<i class="${i>=10?'p':'o'}" style="height:${v}%"></i>`).join('');

  // troca de telas
  const telas = [...fone.querySelectorAll('.tl')], pts = [...document.querySelectorAll('#lgPts i')], nav = [...fone.querySelectorAll('.tl-nav i')];
  let atual = 0, timer = null;
  function ir(i){ atual = (i + telas.length) % telas.length; telas.forEach((t,k)=>t.classList.toggle('on', k===atual)); pts.forEach((p,k)=>p.classList.toggle('on', k===atual)); nav.forEach((p,k)=>p.classList.toggle('on', k===atual)); }
  function rodar(){ clearInterval(timer); if(!reduz) timer = setInterval(()=>ir(atual+1), 4200); }

  // inclinação com o mouse
  let alvoX = 8, alvoY = -20, rx = 8, ry = -20, raf = null, ativo = true;
  addEventListener('pointermove', e => { if(!ativo) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; alvoY = -20 + x * 16; alvoX = 8 - y * 10; });
  function quadro(){ if(!ativo) return; rx += (alvoX - rx) * .06; ry += (alvoY - ry) * .06; fone.style.setProperty('--rx', rx.toFixed(2)+'deg'); fone.style.setProperty('--ry', ry.toFixed(2)+'deg'); raf = requestAnimationFrame(quadro); }
  if(!reduz){ fone.style.transition = 'none'; setTimeout(()=>{ raf = requestAnimationFrame(quadro); }, 1500); }
  rodar();

  window.vitrine = {
    parar(){ ativo = false; clearInterval(timer); cancelAnimationFrame(raf); },
    retomar(){ if(ativo && timer) return; ativo = true; rodar(); if(!reduz) raf = requestAnimationFrame(quadro); },
  };
  document.addEventListener('visibilitychange', () => { if(document.hidden) clearInterval(timer); else if(ativo) rodar(); });
})();
