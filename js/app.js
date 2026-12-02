/* Black · app: login, casas, permissões, importação e usuários (Supabase, schema "paineis") */
(function(){
const C = window.BLACK_CONFIG || {};
const $ = id => document.getElementById(id);
const nf0 = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
const brl = v => v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BASE = location.origin + location.pathname;
const APP = C.APP_NOME || 'Gestão Bar';
document.querySelectorAll('.app-nome').forEach(e => e.textContent = APP); document.title = APP;

function toast(msg, ms){ const t=$('toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('on'), ms||3200); }

if(!C.SUPABASE_URL || /SEU-PROJETO/.test(C.SUPABASE_URL) || !window.supabase){
  document.body.innerHTML = '<div class="estado"><div><div class="spin parado"></div><h2>Falta configurar</h2><p>Preencha o arquivo <b>config.js</b> com o endereço e a chave pública do Supabase.</p></div></div>';
  return;
}
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { db:{schema:'paineis'}, auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true} });
window.__sb = sb;

const S = { user:null, perfil:null, casas:[], papel:{}, casa:null, aba:'gerencial', completo:false, payload:null };
const ehSuper = () => !!(S.perfil && S.perfil.superadmin);
const ehAdmin = id => ehSuper() || S.papel[id] === 'admin';

// ---------------- tema ----------------
$('btnTema').onclick = () => {
  const r=document.documentElement, escuro = r.dataset.theme ? r.dataset.theme==='dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = escuro ? 'light' : 'dark';
  try{ localStorage.setItem('black-tema', r.dataset.theme); }catch(e){}
  if(window.__showTab && ['gerencial','geral','analises'].includes(S.aba)) window.__showTab(S.aba);
  else if(window.__gerRender && S.aba==='gerencial') window.__gerRender();
  dispatchEvent(new Event('resize'));
};

// ---------------- login ----------------
const lMsg = (t, tipo) => { const m=$('lMsg'); m.textContent=t||''; m.className='lg-msg'+(tipo?' '+tipo:''); };
const traduz = e => {
  const m = (e && (e.message||e.error_description||String(e))) || 'Erro desconhecido';
  if(/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if(/Email not confirmed/i.test(m)) return 'Confirme o e-mail pelo link que enviamos antes de entrar.';
  if(/rate limit|too many|security purposes/i.test(m)) return 'Limite de envios atingido. Espere alguns minutos e tente de novo.';
  if(/Signups not allowed|not found|User not found/i.test(m)) return 'Este e-mail não tem acesso. Peça um convite ao administrador.';
  if(/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 8 caracteres.';
  if(/fetch|network/i.test(m)) return 'Sem conexão com o Supabase. Confira a SUPABASE_URL no config.js e a internet.';
  if(/Invalid API key|apikey|JWT/i.test(m)) return 'A chave do config.js foi recusada. Use a chave anon public (aba Legacy API Keys).';
  return m;
};
$('lVer').onclick = () => { const i=$('lSenha'); const v=i.type==='password'; i.type=v?'text':'password'; $('lVer').setAttribute('aria-pressed', String(v)); $('lVer').setAttribute('aria-label', v?'Ocultar senha':'Mostrar senha'); };
$('fLogin').addEventListener('submit', async e => {
  e.preventDefault();
  const email=$('lEmail').value.trim(), senha=$('lSenha').value;
  if(!email || !senha){ lMsg('Preencha e-mail e senha.', 'err'); return; }
  $('lEntrar').disabled=true; lMsg('Entrando…');
  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
  $('lEntrar').disabled=false;
  if(error){ lMsg(traduz(error), 'err'); console.warn('login', error); return; }
  lMsg('');
  entrar(data.user);
});
$('lLink').onclick = async () => {
  const email=$('lEmail').value.trim(); if(!email){ lMsg('Digite o seu e-mail primeiro.', 'err'); $('lEmail').focus(); return; }
  lMsg('Enviando…');
  const { error } = await sb.auth.signInWithOtp({ email, options:{ shouldCreateUser:false, emailRedirectTo: BASE } });
  lMsg(error ? traduz(error) : `Enviamos um link de acesso para ${email}. Abra o e-mail neste aparelho.`, error?'err':'ok');
};
$('lEsqueci').onclick = async () => {
  const email=$('lEmail').value.trim(); if(!email){ lMsg('Digite o seu e-mail primeiro.', 'err'); $('lEmail').focus(); return; }
  lMsg('Enviando…');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: BASE });
  lMsg(error ? traduz(error) : `Se o e-mail tiver acesso, chega um link para criar uma nova senha em ${email}.`, error?'err':'ok');
};
// Sair: apaga a sessão do aparelho mesmo se o servidor não responder (no celular o signOut global às vezes falha e a sessão ficava)
document.querySelectorAll('[data-sair]').forEach(b => b.onclick = async () => {
  b.disabled = true;
  try{ await Promise.race([ sb.auth.signOut({ scope:'local' }), new Promise(r => setTimeout(r, 2500)) ]); }catch(e){}
  try{ Object.keys(localStorage).filter(k => k.startsWith('sb-') || k === 'black-casa').forEach(k => localStorage.removeItem(k)); }catch(e){}
  try{ sessionStorage.clear(); }catch(e){}
  location.replace(BASE);
});

function mostrarLogin(){
  $('app').hidden=true; $('semAcesso').hidden=true; $('login').hidden=false; document.body.classList.add('no-scroll');
  if(window.vitrine) window.vitrine.retomar();
  setTimeout(()=>$('lEmail').focus(), 400);
}

// ---------------- senha ----------------
function abrirSenha(recuperacao){
  $('mSenhaT').textContent = recuperacao ? 'Crie uma nova senha' : 'Crie sua senha';
  $('sMsg').textContent=''; $('sNova').value=''; $('sConf').value='';
  $('mSenha').hidden=false; setTimeout(()=>$('sNova').focus(), 50);
}
$('sDepois').onclick = () => { $('mSenha').hidden=true; try{ sessionStorage.setItem('black-senha-depois','1'); }catch(e){} };
$('fSenha').addEventListener('submit', async e => {
  e.preventDefault();
  const a=$('sNova').value, b=$('sConf').value;
  if(a.length<8){ $('sMsg').textContent='A senha precisa ter pelo menos 8 caracteres.'; return; }
  if(a!==b){ $('sMsg').textContent='As duas senhas estão diferentes.'; return; }
  const { error } = await sb.auth.updateUser({ password:a, data:{ senha_definida:true } });
  if(error){ $('sMsg').textContent=traduz(error); return; }
  $('mSenha').hidden=true; toast('Senha salva. Da próxima vez, entre com e-mail e senha.');
});
$('btnSenha').onclick = () => { $('userPop').hidden=true; abrirSenha(false); };

// ---------------- menus ----------------
function pop(btn, el){
  btn.onclick = e => { e.stopPropagation(); const abrir = el.hidden; document.querySelectorAll('.pop').forEach(p=>p.hidden=true); el.hidden = !abrir; btn.setAttribute('aria-expanded', String(abrir)); };
}
pop($('btnUser'), $('userPop')); pop($('casaSel'), $('casaPop'));
document.addEventListener('click', e => { if(!e.target.closest('.pop')) document.querySelectorAll('.pop').forEach(p=>p.hidden=true); });
document.addEventListener('keydown', e => { if(e.key==='Escape') document.querySelectorAll('.pop').forEach(p=>p.hidden=true); });

// ---------------- entrada ----------------
async function entrar(user){
  S.user = user;
  $('login').classList.add('lg-sai');
  setTimeout(()=>{ $('login').hidden=true; $('login').classList.remove('lg-sai'); document.body.classList.remove('no-scroll'); if(window.vitrine) window.vitrine.parar(); }, 700);
  await sb.rpc('garantir_perfil');
  const [pf, cs, ac] = await Promise.all([
    sb.from('perfis').select('*').eq('user_id', user.id).maybeSingle(),
    sb.from('casas').select('id,slug,nome').order('id'),
    sb.from('acessos').select('casa_id,papel').eq('user_id', user.id),
  ]);
  if(cs.error){
    const m = (cs.error.message||'') + ' ' + (cs.error.code||'');
    $('semAcessoTxt').innerHTML = /PGRST106|schema must be one of|Invalid schema/i.test(m)
      ? 'O login funcionou, mas o banco não está liberado para o site. No Supabase, vá em <b>Project Settings → Data API → Exposed schemas</b>, adicione <b>paineis</b> e salve.'
      : /permission denied/i.test(m)
      ? 'O login funcionou, mas faltam permissões no banco. Rode de novo os scripts 01 a 04 no SQL Editor.'
      : /JWT|apikey|API key/i.test(m)
      ? 'O login funcionou, mas a chave do <b>config.js</b> foi recusada. Use a chave <b>anon public</b> da aba Legacy API Keys.'
      : 'O banco respondeu com erro: ' + esc(cs.error.message || m);
  } else if(!(cs.data||[]).length){
    $('semAcessoTxt').innerHTML = `Login feito como <b>${esc(user.email)}</b>, mas nenhuma casa está liberada para esta conta. Se você é o dono do painel, rode no SQL Editor a última instrução do <b>04_app.sql</b> com este e-mail para virar superadmin.`;
  }
  S.perfil = pf.data || { email:user.email, nome:(user.email||'').split('@')[0], superadmin:false };
  S.casas = cs.data || [];
  S.papel = {}; (ac.data||[]).forEach(a => S.papel[a.casa_id] = a.papel);
  const nome = S.perfil.nome || user.email;
  $('uNome').textContent = nome; $('uEmail').textContent = user.email;
  $('btnUser').textContent = (nome.match(/\b\w/g)||['?']).slice(0,2).join('').toUpperCase();

  if(!S.casas.length){ $('semAcesso').hidden=false; $('app').hidden=true; return; }
  let slug = null; try{ slug = localStorage.getItem('black-casa'); }catch(e){}
  S.casa = S.casas.find(c=>c.slug===slug) || S.casas[0];
  montarCasas();
  $('app').hidden=false; $('app').classList.add('mostra-anim');
  const senhaOk = user.user_metadata && user.user_metadata.senha_definida;
  const veioDeLink = /type=(magiclink|invite|signup)/.test(location.hash) || /type=(magiclink|invite|signup)/.test(location.search);
  if(!senhaOk && veioDeLink && !sessionStorage.getItem('black-senha-depois')) abrirSenha(false);
  if(location.hash.includes('access_token')) history.replaceState(null,'',BASE);
  await carregarCasa();
}

function montarCasas(){
  const mono = n => esc((n||'?').trim()[0].toUpperCase());
  $('casaNome').textContent = S.casa.nome; $('casaMono').textContent = (S.casa.nome||'?').trim()[0].toUpperCase();
  $('casaSel').disabled = S.casas.length < 2;
  $('casaPop').innerHTML = S.casas.map(c => `<button type="button" data-slug="${esc(c.slug)}" aria-current="${c.id===S.casa.id}"><span class="mono">${mono(c.nome)}</span>${esc(c.nome)}</button>`).join('');
  $('casaPop').querySelectorAll('button').forEach(b => b.onclick = () => {
    try{ localStorage.setItem('black-casa', b.dataset.slug); localStorage.setItem('black-aba', S.aba); }catch(e){}
    location.reload();
  });
}

function abasVisiveis(){
  const v = ['gerencial'];
  if(S.completo){ v.push('geral','analises'); }
  if(S.casas.some(c=>ehAdmin(c.id))) v.push('importar');
  if(ehSuper()) v.push('usuarios');
  return v;
}
function montarAbas(){
  const v = abasVisiveis();
  document.querySelectorAll('#atabs .atab, #bnav button').forEach(b => { b.hidden = !v.includes(b.dataset.v); b.onclick = () => mostrarAba(b.dataset.v); });
}
function mostrarAba(a){
  const v = abasVisiveis(); if(!v.includes(a)) a = 'gerencial';
  // dados mudaram (importação ou categorias): recarrega o painel da casa importada
  if(['gerencial','geral','analises'].includes(a) && S.sujo){
    const c = S.casas.find(x=>x.id===S.sujo) || S.casa;
    try{ localStorage.setItem('black-casa', c.slug); localStorage.setItem('black-aba', a); }catch(e){}
    location.reload(); return;
  }
  S.aba = a; try{ localStorage.setItem('black-aba', a); }catch(e){}
  document.querySelectorAll('#atabs .atab, #bnav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v===a)));
  const painel = ['gerencial','geral','analises'].includes(a);
  const temDados = S.payload && S.payload.cube && S.payload.cube.length;
  $('paineis').hidden = !(painel && temDados);
  $('vazio').hidden = !(painel && !temDados && S.payload);
  $('tab-importar').hidden = a!=='importar';
  $('tab-usuarios').hidden = a!=='usuarios';
  if(painel && temDados){
    if(window.__showTab) window.__showTab(a);
    else { $('tab-ger').hidden = a!=='gerencial'; if(window.__gerRender) window.__gerRender(); }
  }
  if(a==='importar') abrirImportar();
  if(a==='usuarios') abrirUsuarios();
  scrollTo({top:0});
}
$('vazioImp').onclick = () => mostrarAba('importar');

async function carregarCasa(){
  $('carregando').hidden=false; $('paineis').hidden=true; $('vazio').hidden=true;
  $('carregandoTxt').textContent = S.casa.nome;
  const { data, error } = await sb.rpc('painel', { p_casa: S.casa.id });
  $('carregando').hidden=true;
  if(error){ S.payload = {cube:[]}; $('vazioTxt').textContent = 'Não foi possível carregar: ' + traduz(error); }
  else S.payload = data;
  const tem = S.payload.cube && S.payload.cube.length;
  if(tem){
    const M = window.montarDados(S.payload);
    window.__D = M.D; window.__D2 = M.D2; window.__GD = M.GD;
    const nomes = M.D.groups;
    S.completo = M.temHora && nomes.includes('Bar') && nomes.includes('Entrada') && M.anos.every(y=>y===2025||y===2026);
    if(S.completo) window.bootPainelCompleto();
    else { $('tab-geral').hidden = true; $('tab-ana').hidden = true; }
    window.bootGerencial();
    $('atualizado').textContent = `${nf0.format(M.dias)} noites no banco · atualizado ${new Date(S.payload.atualizado).toLocaleString('pt-BR')}`;
  } else {
    $('vazioTxt').textContent = ehAdmin(S.casa.id) ? `${S.casa.nome} ainda não tem vendas no banco. Importe o primeiro arquivo para ver os painéis.` : `${S.casa.nome} ainda não tem vendas no banco. Assim que o administrador importar, os painéis aparecem aqui.`;
    $('vazioImp').hidden = !ehAdmin(S.casa.id);
  }
  montarAbas();
  let aba = 'gerencial'; try{ aba = localStorage.getItem('black-aba') || 'gerencial'; }catch(e){}
  mostrarAba(aba);
}

// =====================================================================
// IMPORTAR
// =====================================================================
let IMP = null;
function abrirImportar(){
  const sel = $('impCasa'); const cs = S.casas.filter(c=>ehAdmin(c.id));
  sel.innerHTML = cs.map(c=>`<option value="${c.id}" ${c.id===S.casa.id?'selected':''}>${esc(c.nome)}</option>`).join('');
  sel.onchange = () => { listarSemCategoria(); listarHistorico(); };
  listarSemCategoria(); listarHistorico();
}
const drop = $('impDrop');
['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('on'); }));
['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('on'); }));
drop.addEventListener('drop', e => { const f=e.dataTransfer.files[0]; if(f) lerArquivo(f); });
$('impArq').onchange = e => { const f=e.target.files[0]; if(f) lerArquivo(f); e.target.value=''; };

const pad = n => String(n).padStart(2,'0');
function serialParaData(n){ const ms = Math.round((n - 25569) * 86400000); const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`; }
function serialParaHora(n){ let s = Math.round((n % 1) * 86400); if(s>=86400) s=86399; return `${pad(Math.floor(s/3600))}:${pad(Math.floor(s%3600/60))}:${pad(s%60)}`; }
function noite(dh, virada){ const d = new Date(dh.replace(' ','T')+'Z'); d.setUTCHours(d.getUTCHours() - (virada||6)); return d.toISOString().slice(0,10); }
const num = v => { if(v==null||v==='') return NaN; if(typeof v==='number') return v; const s=String(v).trim(); return +(/,\d{1,3}$/.test(s) ? s.replace(/\./g,'').replace(',','.') : s); };

async function lerArquivo(f){
  const prev = $('impPrev'); prev.hidden=false;
  prev.innerHTML = `<div class="aviso">Lendo <b>${esc(f.name)}</b>… arquivos grandes podem levar alguns segundos.</div>`;
  await new Promise(r=>setTimeout(r,30));
  try{
    if(!window.XLSX) throw new Error('O leitor de Excel ainda está carregando. Tente de novo em instantes.');
    const buf = await f.arrayBuffer();
    const wb = /\.csv$/i.test(f.name) ? XLSX.read(new TextDecoder('utf-8').decode(buf), {type:'string', raw:true}) : XLSX.read(buf, {type:'array', cellDates:false});
    let ws = wb.Sheets['Pág. 1'] || null;
    if(!ws){ let best=null, n=-1; wb.SheetNames.forEach(s=>{ const r=XLSX.utils.decode_range(wb.Sheets[s]['!ref']||'A1'); if(r.e.r>n){n=r.e.r; best=s;} }); ws = wb.Sheets[best]; }
    const rows = XLSX.utils.sheet_to_json(ws, {header:1, raw:true, defval:null, blankrows:false});
    IMP = interpretar(rows, f.name);
    mostrarPrevia();
  }catch(err){ prev.innerHTML = `<div class="aviso err">Não consegui ler o arquivo: ${esc(err.message||err)}</div>`; }
}

function interpretar(rows, nome){
  const virada = 6, out = [];
  let formato = null, invalidas = 0;
  const cab = (rows[0]||[]).map(x=>String(x||'').trim().toLowerCase());
  const reDH = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/;
  if(cab.includes('data_hora') && cab.includes('descricao')){
    formato = 'CSV preparado';
    const ix = k => cab.indexOf(k);
    for(const r of rows.slice(1)){
      const dh = r[ix('data_hora')] ? String(r[ix('data_hora')]).trim() : null;
      const dop = r[ix('data_operacional')] ? String(r[ix('data_operacional')]).trim() : null;
      const desc = String(r[ix('descricao')]||'').trim(); const vt = num(r[ix('valor_total')]);
      if(!desc || isNaN(vt) || (!dh && !dop)){ invalidas++; continue; }
      out.push({dh, dop: dh ? null : dop, n: dh ? noite(dh, virada) : dop, desc, q: num(r[ix('qtde')])||1, vu: num(r[ix('valor_unitario')]), vt});
    }
  } else if(rows.slice(0,40).some(r=>reDH.test(String(r[2]||'').trim()))){
    formato = 'Relatório do PDV (data e hora juntas)';
    for(const r of rows){
      const m = reDH.exec(String(r[2]||'').trim()); const desc = String(r[1]||'').trim(); const vt = num(r[7]);
      if(!m){ continue; } if(!desc || isNaN(vt)){ invalidas++; continue; }
      const dh = `${m[3]}-${m[2]}-${m[1]} ${m[4]}:${m[5]}:${m[6]||'00'}`;
      out.push({dh, dop:null, n:noite(dh, virada), desc, q:num(r[4])||1, vu:num(r[5]), vt});
    }
  } else if(rows.slice(0,40).some(r=>typeof r[2]==='number' && r[2]>40000 && r[2]<60000 && typeof r[11]==='number')){
    formato = 'Relatório do PDV (data e hora separadas)';
    for(const r of rows){
      if(!(typeof r[2]==='number' && r[2]>40000 && r[2]<60000)) continue;
      const desc = String(r[1]||'').trim(); const vt = num(r[11]);
      if(!desc || isNaN(vt)){ invalidas++; continue; }
      const temHora = typeof r[3]==='number';
      const dia = serialParaData(Math.floor(r[2]));
      const dh = temHora ? `${dia} ${serialParaHora(r[3])}` : null;
      out.push({dh, dop: temHora ? null : dia, n: temHora ? noite(dh, virada) : dia, desc, q:num(r[9])||1, vu:num(r[10]), vt});
    }
  } else {
    throw new Error('formato não reconhecido. Use o relatório de vendas por item do PDV ou o CSV preparado.');
  }
  if(!out.length) throw new Error('nenhuma venda encontrada no arquivo.');
  // período principal: meses com pelo menos 3% das linhas
  const porMes = {}; out.forEach(r=>{ const m=r.n.slice(0,7); porMes[m]=(porMes[m]||0)+1; });
  const principais = Object.keys(porMes).filter(m=>porMes[m] >= out.length*0.03).sort();
  const ok = out.filter(r=>principais.includes(r.n.slice(0,7)));
  const fora = out.length - ok.length;
  const datas = ok.map(r=>r.n).sort();
  return { nome, formato, linhas: ok, fora, invalidas, de: datas[0], ate: datas[datas.length-1], meses: principais,
           total: ok.reduce((s,r)=>s+r.vt,0) };
}

async function mostrarPrevia(){
  const p = IMP, casa = +$('impCasa').value;
  const nomes = [...new Set(p.linhas.map(r=>r.desc))];
  const { data: existentes } = await sb.from('produtos').select('nome').eq('casa_id', casa).in('nome', nomes.slice(0, 900));
  const ex = new Set((existentes||[]).map(r=>r.nome));
  const novos = nomes.length <= 900 ? nomes.filter(n=>!ex.has(n)) : null;
  const fmt = d => d.split('-').reverse().join('/');
  $('impPrev').innerHTML = `
    <div class="aviso ok">Formato reconhecido: <b>${esc(p.formato)}</b></div>
    <div class="resumo">
      <div><small>Vendas</small><b>${nf0.format(p.linhas.length)}</b></div>
      <div><small>Noites</small><b>${fmt(p.de)} a ${fmt(p.ate)}</b></div>
      <div><small>Valor total</small><b>${brl(p.total)}</b></div>
      <div><small>Produtos novos</small><b>${novos?nf0.format(novos.length):'—'}</b></div>
    </div>
    ${p.fora?`<div class="aviso">${nf0.format(p.fora)} vendas de outros meses (lançadas atrasadas) foram deixadas de fora para não mexer em meses já fechados.</div>`:''}
    ${p.invalidas?`<div class="aviso">${nf0.format(p.invalidas)} linhas sem produto ou sem valor foram ignoradas.</div>`:''}
    ${novos&&novos.length?`<div class="aviso">Produtos que ainda não existem e vão entrar como "Sem categoria": ${novos.slice(0,12).map(esc).join(', ')}${novos.length>12?` e mais ${novos.length-12}`:''}.</div>`:''}
    <div class="aviso err">As vendas de <b>${esc(S.casas.find(c=>c.id===casa)?.nome)}</b> no sistema <b>${esc($('impSistema').selectedOptions[0].text)}</b> entre ${fmt(p.de)} e ${fmt(p.ate)} que já estão no banco serão substituídas por este arquivo.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ouro" type="button" id="impGo">Importar ${nf0.format(p.linhas.length)} vendas</button><button class="btn" type="button" id="impCancel">Cancelar</button></div>
    <div id="impProg" hidden><div class="barra"><i id="impBar"></i></div><p class="sub" id="impTxt" style="margin:6px 0 0;color:var(--ink-3);font-size:12.5px"></p></div>`;
  $('impCancel').onclick = () => { IMP=null; $('impPrev').hidden=true; };
  $('impGo').onclick = importar;
}

function meses(de, ate){
  const r=[]; let [y,m]=de.split('-').map(Number); const [y2,m2]=ate.split('-').map(Number);
  while(y<y2 || (y===y2 && m<=m2)){ const ini=`${y}-${pad(m)}-01`, fim=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
    r.push([ini<de?de:ini, fim>ate?ate:fim]); m++; if(m>12){m=1;y++;} }
  return r;
}

async function importar(){
  const p = IMP, casa = +$('impCasa').value, sistema = $('impSistema').value;
  $('impGo').disabled = true; $('impCancel').disabled = true; $('impProg').hidden = false;
  const bar = $('impBar'), txt = $('impTxt');
  const sair = e => { e.preventDefault(); e.returnValue=''; }; addEventListener('beforeunload', sair);
  try{
    txt.textContent = 'Registrando a importação…';
    const { data: imp, error: e1 } = await sb.from('importacoes').insert({ casa_id:casa, tipo:'vendas', sistema, arquivo:p.nome, periodo_de:p.de, periodo_ate:p.ate, linhas:p.linhas.length, valor_total:Math.round(p.total*100)/100 }).select('id').single();
    if(e1) throw e1;
    const ms = meses(p.de, p.ate);
    for(const [a,b] of ms){ txt.textContent = `Limpando ${a.slice(0,7)} no banco…`; const { error } = await sb.rpc('limpar_periodo', { p_casa:casa, p_sistema:sistema, p_de:a, p_ate:b }); if(error) throw error; }
    const L = p.linhas, lote = 1000, total = L.length; let feitos = 0, i = 0;
    const tipo = r => r.vt < 0 ? 'estorno' : (r.vt === 0 ? 'cortesia' : 'venda');
    async function trabalhador(){
      while(i < total){
        const ini = i; i += lote;
        const pedaco = L.slice(ini, ini+lote).map(r => ({ casa_id:casa, sistema, importacao_id:imp.id, descricao:r.desc, data_hora:r.dh, data_operacional:r.dh?null:r.dop,
          qtde:r.q, valor_unitario:isNaN(r.vu)?null:r.vu, valor_total:r.vt, tipo:tipo(r) }));
        let tentativa = 0;
        for(;;){ const { error } = await sb.from('vendas_itens').insert(pedaco); if(!error) break; if(++tentativa>3) throw error; await new Promise(r=>setTimeout(r, 1500*tentativa)); }
        feitos += pedaco.length;
        bar.style.width = (feitos/total*85).toFixed(1)+'%';
        txt.textContent = `Gravando vendas: ${nf0.format(feitos)} de ${nf0.format(total)}. Não feche esta página.`;
      }
    }
    await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
    let k = 0;
    for(const [a,b] of ms){ txt.textContent = `Atualizando o painel: ${a.slice(0,7)}…`; const { error } = await sb.rpc('recalcular', { p_casa:casa, p_de:a, p_ate:b }); if(error) throw error; k++; bar.style.width = (85 + k/ms.length*15).toFixed(1)+'%'; }
    bar.style.width='100%';
    txt.innerHTML = `<b style="color:var(--good)">Pronto.</b> ${nf0.format(total)} vendas importadas. <button class="btn mini" type="button" id="impVer">Ver o painel</button>`;
    $('impVer').onclick = () => { try{ localStorage.setItem('black-casa', S.casas.find(c=>c.id===casa).slug); localStorage.setItem('black-aba','gerencial'); }catch(e){} location.reload(); };
    S.sujo = casa;
    toast('Importação concluída. Os painéis já mostram os dados novos.');
    listarSemCategoria(); listarHistorico();
  }catch(err){
    txt.innerHTML = `<span style="color:var(--bad)">Parou com erro: ${esc(traduz(err))}</span>. Pode importar o mesmo arquivo de novo: o período é limpo antes de gravar.`;
    $('impGo').disabled=false; $('impCancel').disabled=false;
  }finally{ removeEventListener('beforeunload', sair); }
}

async function listarSemCategoria(){
  const casa = +$('impCasa').value, box = $('impProd');
  const [{ data: sc }, { data: todas }] = await Promise.all([
    sb.from('produtos').select('id,nome').eq('casa_id', casa).eq('categoria','Sem categoria').order('nome').limit(300),
    sb.from('produtos').select('categoria').eq('casa_id', casa).neq('categoria','Sem categoria').limit(5000),
  ]);
  const cats = [...new Set((todas||[]).map(r=>r.categoria))].sort();
  if(!sc || !sc.length){ box.innerHTML = '<p class="sub" style="margin:0;color:var(--ink-3)">Nenhum produto sem categoria nesta casa.</p>'; return; }
  box.innerHTML = `<div class="scroll-x"><table class="tb"><thead><tr><th>Produto</th><th>Categoria</th><th>Entrada (conta cliente)</th><th>Couvert</th></tr></thead><tbody>${sc.map(p=>`
    <tr data-id="${p.id}"><td>${esc(p.nome)}</td><td><input class="sel" list="dlCats" placeholder="Escolha ou digite" aria-label="Categoria de ${esc(p.nome)}"></td>
    <td><label class="sw"><input type="checkbox" data-k="conta_cliente" aria-label="Conta como cliente"><span></span></label></td>
    <td><label class="sw"><input type="checkbox" data-k="eh_couvert" aria-label="É couvert"><span></span></label></td></tr>`).join('')}</tbody></table></div>
    <datalist id="dlCats">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
    <div><button class="btn pri" type="button" id="salvaCats">Salvar e recalcular o painel</button> <span class="sub" id="salvaTxt" style="color:var(--ink-3);font-size:12.5px"></span></div>`;
  $('salvaCats').onclick = async () => {
    const linhas = [...box.querySelectorAll('tr[data-id]')].map(tr=>({ id:+tr.dataset.id, categoria:tr.querySelector('input.sel').value.trim(),
      conta_cliente:tr.querySelector('[data-k=conta_cliente]').checked, eh_couvert:tr.querySelector('[data-k=eh_couvert]').checked })).filter(r=>r.categoria);
    if(!linhas.length){ $('salvaTxt').textContent='Preencha a categoria de pelo menos um produto.'; return; }
    $('salvaCats').disabled = true;
    for(const [k,r] of linhas.entries()){ $('salvaTxt').textContent=`Salvando ${k+1} de ${linhas.length}…`; const { error } = await sb.from('produtos').update({categoria:r.categoria, conta_cliente:r.conta_cliente, eh_couvert:r.eh_couvert}).eq('id', r.id); if(error){ $('salvaTxt').textContent=traduz(error); $('salvaCats').disabled=false; return; } }
    const [{ data: a }, { data: b }] = await Promise.all([
      sb.from('vendas_itens').select('data_operacional').eq('casa_id',casa).order('data_operacional',{ascending:true}).limit(1),
      sb.from('vendas_itens').select('data_operacional').eq('casa_id',casa).order('data_operacional',{ascending:false}).limit(1)]);
    if(a && a.length){ const ms = meses(a[0].data_operacional, b[0].data_operacional);
      for(const [k,[x,y]] of ms.entries()){ $('salvaTxt').textContent=`Recalculando ${x.slice(0,7)} (${k+1} de ${ms.length})…`; await sb.rpc('recalcular', { p_casa:casa, p_de:x, p_ate:y }); } }
    S.sujo = casa;
    toast('Categorias salvas e painel recalculado.'); listarSemCategoria();
  };
}
async function listarHistorico(){
  const casa = +$('impCasa').value;
  const { data } = await sb.from('importacoes').select('arquivo,sistema,periodo_de,periodo_ate,linhas,valor_total,importado_em').eq('casa_id',casa).order('importado_em',{ascending:false}).limit(10);
  const fmt = d => d ? d.split('-').reverse().join('/') : '—';
  $('impHist').innerHTML = data && data.length ? `<table class="tb"><thead><tr><th>Quando</th><th>Arquivo</th><th>Sistema</th><th>Noites</th><th style="text-align:right">Vendas</th><th style="text-align:right">Valor</th></tr></thead><tbody>${data.map(r=>`<tr><td>${new Date(r.importado_em).toLocaleString('pt-BR')}</td><td>${esc(r.arquivo)}</td><td>${esc(r.sistema)}</td><td>${fmt(r.periodo_de)} a ${fmt(r.periodo_ate)}</td><td style="text-align:right">${nf0.format(r.linhas||0)}</td><td style="text-align:right">${r.valor_total!=null?brl(+r.valor_total):'—'}</td></tr>`).join('')}</tbody></table>` : '<p class="sub" style="margin:0;color:var(--ink-3)">Nenhuma importação ainda.</p>';
}

// =====================================================================
// USUÁRIOS (superadmin)
// =====================================================================
const PAPEIS = [['','Sem acesso'],['leitura','Leitura'],['admin','Admin']];
const selPapel = (v, attrs) => `<select class="sel" ${attrs}>${PAPEIS.map(([k,l])=>`<option value="${k}" ${k===(v||'')?'selected':''}>${l}</option>`).join('')}</select>`;
async function abrirUsuarios(){
  $('cCasas').innerHTML = S.casas.map(c=>`<label>${esc(c.nome)}${selPapel('leitura', `data-casa="${c.id}"`)}</label>`).join('');
  const [{ data: pf, error }, { data: ac }, { data: cv }] = await Promise.all([
    sb.from('perfis').select('*').order('email'), sb.from('acessos').select('*'), sb.from('convites').select('*').order('email')]);
  if(error){ $('uLista').innerHTML = `<div class="aviso err">${esc(traduz(error))}</div>`; return; }
  const ini = s => (s||'?').split(/[\s@.]/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
  $('uLista').innerHTML = `<table class="tb"><thead><tr><th>Pessoa</th>${S.casas.map(c=>`<th>${esc(c.nome)}</th>`).join('')}<th>Superadmin</th><th></th></tr></thead><tbody>${(pf||[]).map(p=>`
    <tr data-u="${p.user_id}"><td><div class="pessoa"><span class="av">${esc(ini(p.nome||p.email))}</span><span><b>${esc(p.nome||p.email)}${p.user_id===S.user.id?' <span class="tag-s">você</span>':''}</b><small>${esc(p.email)}</small></span></div></td>
    ${S.casas.map(c=>{ if(p.superadmin) return `<td><span class="tag-s">Todas as casas</span></td>`; const a=(ac||[]).find(x=>x.user_id===p.user_id && x.casa_id===c.id); return `<td>${selPapel(a&&a.papel, `data-casa="${c.id}" aria-label="Acesso de ${esc(p.email)} a ${esc(c.nome)}"`)}</td>`; }).join('')}
    <td><label class="sw"><input type="checkbox" data-super ${p.superadmin?'checked':''} ${p.user_id===S.user.id?'disabled':''} aria-label="Superadmin"><span></span></label></td>
    <td>${p.user_id===S.user.id?'':`<button class="btn mini" type="button" data-link="${esc(p.email)}">Reenviar link</button>`}</td></tr>`).join('')}</tbody></table>`;
  $('uLista').querySelectorAll('tr[data-u]').forEach(tr => {
    const u = tr.dataset.u;
    tr.querySelectorAll('select[data-casa]').forEach(s => s.onchange = async () => {
      const casa = +s.dataset.casa;
      const r = s.value ? await sb.from('acessos').upsert({ user_id:u, casa_id:casa, papel:s.value }) : await sb.from('acessos').delete().eq('user_id',u).eq('casa_id',casa);
      toast(r.error ? traduz(r.error) : 'Acesso atualizado.');
    });
    const sw = tr.querySelector('[data-super]');
    sw.onchange = async () => { const { error } = await sb.from('perfis').update({ superadmin: sw.checked }).eq('user_id', u); toast(error ? traduz(error) : (sw.checked ? 'Agora é superadmin.' : 'Deixou de ser superadmin.')); abrirUsuarios(); };
  });
  $('cardConv').hidden = !(cv && cv.length);
  $('uConv').innerHTML = (cv&&cv.length) ? `<table class="tb"><thead><tr><th>E-mail</th><th>Casa</th><th>Acesso</th><th></th></tr></thead><tbody>${cv.map(c=>`<tr><td>${esc(c.email)}</td><td>${esc(S.casas.find(x=>x.id===c.casa_id)?.nome)}</td><td>${c.papel==='admin'?'Admin':'Leitura'}</td><td style="white-space:nowrap"><button class="btn mini" type="button" data-link="${esc(c.email)}">Reenviar link</button> <button class="btn mini" type="button" data-del="${esc(c.email)}|${c.casa_id}">Cancelar</button></td></tr>`).join('')}</tbody></table>` : '';
  document.querySelectorAll('#uLista [data-link], #uConv [data-link]').forEach(bt => bt.onclick = () => enviarLink(bt.dataset.link, bt));
  $('uConv').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const [e,c]=b.dataset.del.split('|'); await sb.from('convites').delete().eq('email',e).eq('casa_id',+c); abrirUsuarios(); });
}
async function enviarLink(email, bt){
  if(bt){ bt.disabled = true; bt.textContent = 'Enviando…'; }
  const { error } = await sb.auth.signInWithOtp({ email, options:{ shouldCreateUser:true, emailRedirectTo: BASE } });
  if(bt){ bt.disabled = false; bt.textContent = error ? 'Reenviar link' : 'Enviado'; }
  toast(error ? 'Não foi possível enviar: ' + traduz(error) : `Link de acesso enviado para ${email}. Se não chegar, veja o spam.`, 5000);
}
$('fConv').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('cEmail').value.trim().toLowerCase(), nome = $('cNome').value.trim();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast('Digite um e-mail válido.'); return; }
  const regras = [...$('cCasas').querySelectorAll('select')].map(s=>({casa:+s.dataset.casa, papel:s.value})).filter(r=>r.papel);
  if(!regras.length){ toast('Escolha o acesso a pelo menos uma casa.'); return; }
  const { data: ja } = await sb.from('perfis').select('user_id').eq('email', email).maybeSingle();
  if(ja){
    for(const r of regras) await sb.from('acessos').upsert({ user_id:ja.user_id, casa_id:r.casa, papel:r.papel });
    await enviarLink(email);
  } else {
    const { error } = await sb.from('convites').upsert(regras.map(r=>({ email, casa_id:r.casa, papel:r.papel })));
    if(error){ toast(traduz(error)); return; }
    const { error: e2 } = await sb.auth.signInWithOtp({ email, options:{ shouldCreateUser:true, emailRedirectTo: BASE, data:{ nome: nome || email.split('@')[0] } } });
    toast(e2 ? 'Convite salvo, mas o e-mail não saiu: ' + traduz(e2) : `Convite enviado para ${email}.`, 5000);
  }
  $('fConv').reset(); abrirUsuarios();
});

// ---------------- início ----------------
sb.auth.onAuthStateChange((ev, session) => {
  if(ev === 'PASSWORD_RECOVERY'){ setTimeout(()=>abrirSenha(true), 300); }
});
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if(session && session.user){ $('login').hidden = true; entrar(session.user); }
  else mostrarLogin();
})();
})();
