/* Mesa de sinuca em 3D na tela de login (Three.js r128).
   Clique na mesa para dar a tacada na bola branca. Sem WebGL, fica o fundo em CSS. */
(function(){
  const cv = document.getElementById('mesa3d');
  if(!cv || !window.THREE) return;
  const THREE = window.THREE;
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, powerPreference: 'high-performance'}); }
  catch(e){ cv.remove(); return; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060506);
  scene.fog = new THREE.Fog(0x060506, 38, 75);

  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 200);

  // ---------- reflexos: ambiente simples com "luminárias" ----------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x050405);
  const painel = (w, h, x, y, z, cor, int) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(cor).multiplyScalar(int), side: THREE.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  painel(10, 2.2, 0, 12, 0, 0xffe2b0, 3.2);
  painel(3, 14, -14, 5, -4, 0xffffff, 0.6);
  painel(3, 14, 14, 5, 4, 0xc98500, 0.9);
  painel(20, 3, 0, 3, -16, 0x332211, 1);
  const envTex = pmrem.fromScene(env, 0.02).texture;
  scene.environment = envTex;

  // ---------- luz ----------
  scene.add(new THREE.HemisphereLight(0x8a7a66, 0x0a0806, 0.55));
  const lamp = new THREE.SpotLight(0xffe2b8, 3.2, 70, Math.PI / 3.6, 0.6, 1.1);
  lamp.position.set(0, 22, 2); lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 4;
  scene.add(lamp, lamp.target);
  const rim = new THREE.DirectionalLight(0xc98500, 0.45); rim.position.set(14, 6, -10); scene.add(rim);

  // ---------- mesa ----------
  const W = 30, H = 15, R = 0.62;   // mesa 2:1, bola em escala
  const feltCanvas = document.createElement('canvas'); feltCanvas.width = feltCanvas.height = 512;
  { const g = feltCanvas.getContext('2d'); g.fillStyle = '#0b3a2c'; g.fillRect(0, 0, 512, 512);
    const id = g.getImageData(0, 0, 512, 512); for(let i = 0; i < id.data.length; i += 4){ const n = (Math.random() - .5) * 14; id.data[i] += n; id.data[i+1] += n; id.data[i+2] += n; } g.putImageData(id, 0, 0); }
  const feltTex = new THREE.CanvasTexture(feltCanvas); feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping; feltTex.repeat.set(6, 3); feltTex.encoding = THREE.sRGBEncoding;
  const felt = new THREE.Mesh(new THREE.PlaneGeometry(W + 2, H + 2), new THREE.MeshStandardMaterial({map: feltTex, roughness: 0.96, metalness: 0}));
  felt.rotation.x = -Math.PI / 2; felt.receiveShadow = true; scene.add(felt);

  const madeira = new THREE.MeshPhysicalMaterial({color: 0x120c08, roughness: 0.35, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.3});
  const tabelaMat = new THREE.MeshStandardMaterial({color: 0x0a3326, roughness: 0.9});
  const borda = (w, d, x, z) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), tabelaMat); t.position.set(x, 0.45, z); t.castShadow = t.receiveShadow = true; scene.add(t);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w + (d < w ? 2.4 : 0), 1.1, d + (w < d ? 2.4 : 0)), madeira);
    m.position.set(x + Math.sign(x) * 1.2, 0.55, z + Math.sign(z) * 1.2); m.castShadow = m.receiveShadow = true; scene.add(m);
  };
  borda(W + 2, 1, 0, -(H / 2 + 0.5)); borda(W + 2, 1, 0, H / 2 + 0.5);
  borda(1, H + 2, -(W / 2 + 0.5), 0); borda(1, H + 2, W / 2 + 0.5, 0);
  // diamantes dourados no trilho
  const ouro = new THREE.MeshPhysicalMaterial({color: 0xd9a040, metalness: 1, roughness: 0.25});
  for(let i = 1; i < 8; i++){ for(const z of [-(H / 2 + 1.75), H / 2 + 1.75]){ const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), ouro); d.scale.y = 0.3; d.position.set(-W / 2 + i * W / 8, 1.12, z); scene.add(d); } }
  // caçapas
  const buraco = new THREE.MeshBasicMaterial({color: 0x000000});
  for(const [x, z] of [[-W/2, -H/2], [0, -H/2 - .2], [W/2, -H/2], [-W/2, H/2], [0, H/2 + .2], [W/2, H/2]]){ const c = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), buraco); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.012, z); scene.add(c); }
  // chão
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({color: 0x050405, roughness: 1})); chao.rotation.x = -Math.PI / 2; chao.position.y = -3; chao.receiveShadow = true; scene.add(chao);

  // ---------- bolas ----------
  function texturaBola(cor, numero, listrada){
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = listrada ? '#f3efe6' : cor; g.fillRect(0, 0, 1024, 512);
    if(listrada){ g.fillStyle = cor; g.fillRect(0, 150, 1024, 212); }
    if(numero !== null){
      for(const cx of [256, 768]){
        g.fillStyle = '#f3efe6'; g.beginPath(); g.ellipse(cx, 256, 92, 120, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111'; g.font = '700 150px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(numero), cx, 262);
      }
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  const geo = new THREE.SphereGeometry(R, 64, 48);
  const bolas = [];
  function bola(cor, numero, listrada, x, z, escala){
    const mat = new THREE.MeshPhysicalMaterial({map: texturaBola(cor, numero, listrada), roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25});
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    const r = R * (escala || 1); m.scale.setScalar(escala || 1);
    m.position.set(x, r, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    scene.add(m);
    const b = {m, r, vx: 0, vz: 0, q: new THREE.Quaternion().copy(m.quaternion), fora: false};
    bolas.push(b); return b;
  }
  const branca = bola('#f3efe6', null, false, -9, 1.5);
  // triângulo
  const cores = [['#e8b400',1,false],['#1f4fb5',2,false],['#c0281f',3,false],['#5a2a8a',4,false],['#e06a12',5,false],['#167a3c',6,false],['#7a1f1f',7,false],
                 ['#e8b400',9,true],['#1f4fb5',10,true],['#c0281f',11,true],['#5a2a8a',12,true],['#e06a12',13,true],['#167a3c',14,true]];
  const pos = []; for(let col = 0; col < 5; col++) for(let row = 0; row <= col; row++) pos.push([5 + col * R * 1.75, (row - col / 2) * R * 2.02]);
  const oito = 4; // centro do triângulo
  let k = 0;
  pos.forEach((p, i) => {
    if(i === oito){ bola('#0b0b0c', 8, false, p[0], p[1]); return; }
    const c = cores[k++ % cores.length]; bola(c[0], c[1], c[2], p[0], p[1]);
  });
  const bolaOito = bolas[1 + oito];

  // ---------- física simples ----------
  const atrito = 0.987, eix = new THREE.Vector3(), qd = new THREE.Quaternion();
  function passo(dt){
    for(const b of bolas){
      if(b.fora) continue;
      b.m.position.x += b.vx * dt; b.m.position.z += b.vz * dt;
      const lx = W / 2 - b.r, lz = H / 2 - b.r;
      if(b.m.position.x < -lx){ b.m.position.x = -lx; b.vx = Math.abs(b.vx) * 0.82; }
      if(b.m.position.x >  lx){ b.m.position.x =  lx; b.vx = -Math.abs(b.vx) * 0.82; }
      if(b.m.position.z < -lz){ b.m.position.z = -lz; b.vz = Math.abs(b.vz) * 0.82; }
      if(b.m.position.z >  lz){ b.m.position.z =  lz; b.vz = -Math.abs(b.vz) * 0.82; }
      const v = Math.hypot(b.vx, b.vz);
      if(v > 0.001){ eix.set(b.vz, 0, -b.vx).normalize(); qd.setFromAxisAngle(eix, v * dt / b.r); b.m.quaternion.premultiply(qd); }
      const f = Math.pow(atrito, dt * 60); b.vx *= f; b.vz *= f; if(v < 0.02){ b.vx = b.vz = 0; }
    }
    for(let i = 0; i < bolas.length; i++) for(let j = i + 1; j < bolas.length; j++){
      const a = bolas[i], b = bolas[j]; if(a.fora || b.fora) continue;
      const dx = b.m.position.x - a.m.position.x, dz = b.m.position.z - a.m.position.z, d = Math.hypot(dx, dz), min = a.r + b.r;
      if(d > 0 && d < min){
        const nx = dx / d, nz = dz / d, sob = (min - d) / 2;
        a.m.position.x -= nx * sob; a.m.position.z -= nz * sob; b.m.position.x += nx * sob; b.m.position.z += nz * sob;
        const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if(rv < 0){ const imp = -rv * 0.96; a.vx -= imp * nx; a.vz -= imp * nz; b.vx += imp * nx; b.vz += imp * nz; }
      }
    }
  }

  // ---------- câmera e tacada ----------
  let alvoCam = {x: 0, y: 0};
  function enquadrar(){
    const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
    const estreito = w / h < 1;
    cam.fov = estreito ? 52 : 34; cam.updateProjectionMatrix();
  }
  addEventListener('resize', enquadrar); enquadrar();

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -R), hit = new THREE.Vector3();
  function tacar(px, pz, forca){
    if(branca.fora) return;
    const dx = px - branca.m.position.x, dz = pz - branca.m.position.z, d = Math.hypot(dx, dz) || 1;
    const f = forca || Math.min(38, 14 + d * 1.6);
    branca.vx = dx / d * f; branca.vz = dz / d * f; ultimoToque = performance.now();
  }
  let ultimoToque = performance.now();
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); alvoCam.x = ((e.clientX - r.left) / r.width - .5); alvoCam.y = ((e.clientY - r.top) / r.height - .5); });
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, cam); if(ray.ray.intersectPlane(plano, hit)) tacar(hit.x, hit.z);
  });

  function arrumar(){
    branca.m.position.set(-9, R, 1.5); branca.vx = branca.vz = 0;
    bolas.slice(1).forEach((b, i) => { b.m.position.set(pos[i][0], R, pos[i][1]); b.vx = b.vz = 0; });
  }

  // ---------- laço ----------
  let ant = performance.now(), ativo = true, t0 = performance.now(), primeira = true;
  let lw = 0, lh = 0;
  function quadro(agora){
    if(!ativo) return;
    if(!cv.clientWidth){ requestAnimationFrame(quadro); return; }
    if(cv.clientWidth !== lw || cv.clientHeight !== lh){ lw = cv.clientWidth; lh = cv.clientHeight; enquadrar(); }
    const dt = Math.min(0.033, (agora - ant) / 1000); ant = agora;
    const sub = 4; for(let s = 0; s < sub; s++) passo(dt / sub);
    const t = (agora - t0) / 1000;
    const estreito = cv.clientWidth / cv.clientHeight < 1;
    const raio = estreito ? 36 : 33;
    const ang = 0.55 + Math.sin(t * 0.07) * 0.06 + alvoCam.x * 0.25;
    cam.position.set(Math.sin(ang) * raio * 0.5 + (estreito ? 0 : -6), (estreito ? 24 : 21) + alvoCam.y * -3, Math.cos(ang) * raio + 2);
    cam.lookAt(estreito ? 0 : -1.5, 0, estreito ? 3 : 1);
    lamp.intensity = 2.5 + Math.sin(t * 1.3) * 0.04;
    renderer.render(scene, cam);
    // tacadas automáticas quando ninguém mexe
    if(!reduz){
      const parado = bolas.every(b => Math.hypot(b.vx, b.vz) < 0.05);
      if(primeira && t > 1.2){ primeira = false; tacar(6, 0, 34); }
      else if(parado && agora - ultimoToque > 7000){
        const alvo = bolas[1 + Math.floor(Math.random() * (bolas.length - 1))];
        if(Math.random() < .25) arrumar(); else tacar(alvo.m.position.x, alvo.m.position.z, 20 + Math.random() * 14);
      }
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);
  document.addEventListener('visibilitychange', () => { if(document.hidden){ ativo = false; } else if(!ativo && !cv.closest('[hidden]')){ ativo = true; ant = performance.now(); requestAnimationFrame(quadro); } });

  window.mesa3d = {
    parar(){ ativo = false; },
    retomar(){ if(!ativo){ ativo = true; ant = performance.now(); enquadrar(); requestAnimationFrame(quadro); } },
    tacadaFinal(){ tacar(bolaOito ? bolaOito.m.position.x : 6, bolaOito ? bolaOito.m.position.z : 0, 40); },
  };
})();
