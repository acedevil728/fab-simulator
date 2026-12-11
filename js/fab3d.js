/* Fab 평면도 3D 보기 (Three.js r147, 3D를 처음 켤 때만 불러온다)
   좌표: 2D 평면 (x, y) → 3D (X = x - 800, Z = y - 460), Y = 높이. 1 단위 = 0.1m */
(function (F) {
  const S = F.S, L = F.L, G = F.GROUPS;
  const $ = id => document.getElementById(id);
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
  const OX = L.W / 2, OZ = L.H / 2;
  const RAIL = 46, PORT_H = 9, FS = 11;
  const TOOL_H = { DIF: 40, CLN: 24, PHO: 30, EUV: 36, ETC: 26, IMP: 28, SRT: 18, CVD: 26, MET: 26, CMP: 22, MEA: 20 };
  const STK_H = 42, LEVELS = [7, 17, 27, 37];
  const V = { active: false, built: false, loading: false };
  F.view3d = V;

  function load(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  // 저장소에 넣은 Three.js(vendor/three)를 먼저 쓰고, 없으면 CDN
  let threePromise = null;
  F.loadThree = function () {
    if (window.THREE && window.THREE.OrbitControls) return Promise.resolve(window.THREE);
    if (threePromise) return threePromise;
    threePromise = (async () => {
      if (!window.THREE) { try { await load('vendor/three/three.min.js'); } catch (e) { await load(CDN + 'build/three.min.js'); } }
      if (!window.THREE.OrbitControls) { try { await load('vendor/three/OrbitControls.js'); } catch (e) { await load(CDN + 'examples/js/controls/OrbitControls.js'); } }
      return window.THREE;
    })();
    threePromise.catch(() => (threePromise = null));
    return threePromise;
  };

  let THREE, scene, camera, renderer, controls, ray, mouse;
  const box = $('fab3d');
  const pick = [];
  let toolObjs = {}, vehObjs = [], foupPool = [], selRing, craneObjs = [], blockObjs = [];
  const mats = {};

  V.enable = async function () {
    if (V.loading) return;
    if (!V.built) {
      V.loading = true;
      box.hidden = false;
      box.innerHTML = '<p class="f3-msg">3D 라이브러리를 불러오는 중…</p>';
      try {
        await F.loadThree();
      } catch (e) {
        box.innerHTML = '<p class="f3-msg">3D 라이브러리(Three.js)를 불러오지 못했습니다. vendor/three 폴더가 있는지 확인하세요. 2D 보기는 그대로 쓸 수 있습니다.</p>';
        V.loading = false;
        setTimeout(() => { V.disable(); }, 2500);
        return;
      }
      THREE = window.THREE;
      box.innerHTML = '';
      build();
      V.built = true; V.loading = false;
    }
    V.active = true;
    box.hidden = false;
    document.querySelector('.floor').classList.add('is3d');
    resize();
    syncBtn();
  };
  V.disable = function () {
    V.active = false;
    box.hidden = true;
    document.querySelector('.floor').classList.remove('is3d');
    syncBtn();
  };
  V.toggle = () => (V.active ? V.disable() : V.enable());
  function syncBtn() {
    const b = $('z-3d');
    if (b) { b.textContent = V.active ? '2D 보기' : '3D 보기'; b.classList.toggle('on', V.active); }
    const h = document.querySelector('.zoomhint');
    if (h) h.textContent = V.active ? '왼쪽 드래그: 회전 · 오른쪽 드래그: 이동 · 휠: 확대 · 장비 클릭: 가까이 가서 내부 보기 → 한 번 더: 공정 상세 · FOUP 클릭: 따라가기' : '휠: 확대·축소 · 드래그: 이동 · 더블클릭: Lot으로 최대 확대 (장비 내부가 보입니다)';
  }

  const P = (x, y, z) => new THREE.Vector3(x - OX, y, z - OZ);
  function mat(color, opt) {
    const k = color + JSON.stringify(opt || {});
    if (!mats[k]) mats[k] = new THREE.MeshLambertMaterial(Object.assign({ color }, opt || {}));
    return mats[k];
  }
  function boxMesh(w, h, d, m) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); }
  function edges(mesh, color) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: color || 0x9aa6b1 }));
    mesh.add(e);
    return mesh;
  }
  function label(text, color, scale, bg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 20, 512, 88); }
    g.fillStyle = color || '#1E2A36';
    g.font = '700 64px "IBM Plex Sans KR", "Malgun Gothic", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(scale || 80, (scale || 80) / 4, 1);
    return sp;
  }

  // ---------- 정적 장면 ----------
  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8EDF0');
    scene.fog = new THREE.Fog('#E8EDF0', 2200, 4200);
    camera = new THREE.PerspectiveCamera(42, 1, 2, 8000);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    box.appendChild(renderer.domElement);
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.12;
    controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 30; controls.maxDistance = 2800;
    controls.screenSpacePanning = false;
    V.fit();

    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c2cc, 0.85));
    const sun = new THREE.DirectionalLight(0xffffff, 0.55); sun.position.set(-600, 1200, 500); scene.add(sun);

    // 바닥 (액세스 플로어 타일)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.W + 60, L.H + 60), mat('#DCE2E7'));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const grid = new THREE.GridHelper(1660, 83, 0xc6ced5, 0xd0d7dd); grid.position.y = 0.05; scene.add(grid);
    // 베이 바닥
    L.bays.forEach(b => {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(b.w - 4, b.h), mat(G[b.group].floor, { transparent: true, opacity: 0.85 }));
      pl.rotation.x = -Math.PI / 2;
      pl.position.copy(P(b.x + b.w / 2, 0.2, b.y + b.h / 2));
      scene.add(pl);
      const phoN = b.group === 'PHO' ? (L.bays.filter(x => x.group === 'PHO').indexOf(b) + 1) : '';
      const lb = label(G[b.group].name + (phoN ? ' ' + phoN : '') + (b.extra ? ' + ' + G[b.extra].name : ''), G[b.group].color, 120);
      lb.position.copy(P(b.x + b.w / 2, 78, b.top ? b.y + 20 : b.y + b.h - 20));
      scene.add(lb);
    });

    // 장비
    L.tools.forEach(t => {
      const h = TOOL_H[t.group] || 26;
      const body = edges(boxMesh(t.w, h, t.h, mat('#FFFFFF')), 0xaeb8c2);
      body.position.copy(P(t.x + t.w / 2, h / 2, t.y + t.h / 2));
      body.userData = { kind: 'tool', ref: t };
      scene.add(body); pick.push(body);
      const stripe = boxMesh(5, h + 0.4, t.h + 0.4, mat(G[t.group].color));
      stripe.position.copy(P(t.left ? t.x + 2.5 : t.x + t.w - 2.5, h / 2, t.y + t.h / 2));
      scene.add(stripe);
      // 위판 (장비 종류 표시)
      const top = boxMesh(t.w - 14, 1, t.h - 14, mat(G[t.group].floor));
      top.position.copy(P(t.x + t.w / 2, h + 0.6, t.y + t.h / 2));
      scene.add(top);
      // 시그널 타워
      const lx = t.left ? t.x + t.w - 9 : t.x + t.w - 13;
      const pole = boxMesh(1.4, 8, 1.4, mat('#8C98A4')); pole.position.copy(P(lx, h + 4, t.y + 9)); scene.add(pole);
      const lamps = ['#E03131', '#E3AE00', '#2EA05A', '#2F6FE0'].map((c, i) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3, 12), new THREE.MeshLambertMaterial({ color: '#D5DBE0', emissive: '#000000' }));
        m.position.copy(P(lx, h + 9 + (3 - i) * 3.2, t.y + 9));
        m.userData.on = c;
        scene.add(m);
        return m;
      });
      // 진행 막대
      const bar = boxMesh(t.w - 16, 1.2, 3, mat('#2EA05A'));
      bar.position.copy(P(t.x + t.w / 2, h + 1.6, t.y + t.h - 8));
      bar.visible = false;
      scene.add(bar);
      const name = label(t.id, '#1E2A36', 20);
      name.position.copy(P(t.x + t.w / 2, h + 12, t.y + t.h / 2));
      scene.add(name);
      toolObjs[t.id] = { body, lamps, bar, h, top, name, stripe, state: null };
    });
    // Load Port (바닥에 놓인 받침대, 천장 레일 바로 아래)
    L.ports.filter(p => p.kind === 'tool').forEach(p => {
      const lp = edges(boxMesh(14, PORT_H, 14, mat('#F2F4F6')), 0x9aa6b1);
      lp.position.copy(P(p.x, PORT_H / 2, p.y));
      scene.add(lp);
    });
    // Stocker
    L.stockers.forEach(s => {
      const st = edges(boxMesh(s.w, STK_H, s.h, new THREE.MeshLambertMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.22, depthWrite: false })), 0x7f8c98);
      st.position.copy(P(s.x + s.w / 2, STK_H / 2, s.y + s.h / 2));
      scene.add(st);
      LEVELS.forEach(y => {
        const sh = boxMesh(s.w - 4, 0.8, s.h - 4, mat('#C9D1D8', { transparent: true, opacity: 0.6 }));
        sh.position.copy(P(s.x + s.w / 2, y - 6, s.y + s.h / 2)); scene.add(sh);
      });
      const mast = boxMesh(3, STK_H, 3, mat('#5D6A77'));
      const car = boxMesh(14, 3, 8, mat('#4E5B67'));
      scene.add(mast); scene.add(car);
      craneObjs.push({ s, mast, car });
      const lb = label(s.kind === 'bay' ? 'Stocker' : s.label, '#3A4754', 26);
      lb.position.copy(P(s.x + s.w / 2, STK_H + 10, s.y + s.h / 2));
      scene.add(lb);
    });
    // 천장 레일 + 행거
    L.edges.forEach(e => {
      const A = L.nodes[e.from], B = L.nodes[e.to];
      const r = boxMesh(e.len + 3, 2, 3.4, mat(e.kind === 'bay' ? '#A5B0BB' : '#8E9BA8'));
      r.position.copy(P((A.x + B.x) / 2, RAIL, (A.y + B.y) / 2));
      r.rotation.y = -Math.atan2(e.dy, e.dx);
      scene.add(r);
      for (let s = 30; s < e.len; s += 110) {
        const hg = boxMesh(0.8, 14, 0.8, mat('#B7C1CA'));
        hg.position.copy(P(A.x + e.dx * s, RAIL + 8, A.y + e.dy * s));
        scene.add(hg);
      }
    });

    // OHT 비히클
    S.vehicles.forEach(v => {
      const g = new THREE.Group();
      const bodyM = new THREE.MeshLambertMaterial({ color: '#F7F9FA', emissive: '#000000' });
      const body = edges(boxMesh(22, 10, 14, bodyM), 0x4e5b67);
      body.position.y = -6;
      const head = boxMesh(3, 8, 10, mat('#4E5B67')); head.position.set(10, -6, 0);
      const grip = boxMesh(12, 1.5, 12, mat('#6E7C89')); grip.position.y = -11.5;
      g.add(body, head, grip);
      g.userData = { kind: 'veh', ref: v };
      body.userData = g.userData;
      scene.add(g); pick.push(body);
      const belt = boxMesh(0.8, 1, 0.8, mat('#3A4754')); belt.visible = false; scene.add(belt);
      vehObjs.push({ v, g, bodyM, grip, belt });
    });
    selRing = new THREE.Mesh(new THREE.TorusGeometry(11, 1.2, 8, 32), new THREE.MeshBasicMaterial({ color: '#1F4FD8' }));
    selRing.rotation.x = Math.PI / 2; selRing.visible = false; scene.add(selRing);

    ray = new THREE.Raycaster(); mouse = new THREE.Vector2();
    bindEvents();
  }

  // ---------- FOUP 풀 ----------
  const FOUP_COL = { normal: '#44596C', hot: '#D62839', hold: '#E26A1B', mon: '#0F9D8A', empty: '#FFFFFF' };
  function foupMesh(i) {
    if (!foupPool[i]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(FS, FS, FS), new THREE.MeshLambertMaterial({ color: FOUP_COL.normal, emissive: '#000000' }));
      const door = boxMesh(FS * 0.8, FS * 0.7, 0.6, mat('#DCE2E7')); door.position.set(0, -0.5, FS / 2 + 0.3);
      m.add(door);
      scene.add(m); foupPool[i] = m; pick.push(m);
    }
    return foupPool[i];
  }
  function colorOf(c) { return c.empty ? FOUP_COL.empty : c.monitor ? FOUP_COL.mon : c.hold ? FOUP_COL.hold : c.prio === 'hot' ? FOUP_COL.hot : FOUP_COL.normal; }
  function slot3d(s, c) {
    if (c.stkVis === 'port' && c.entry) return P(c.entry.x, LEVELS[0], c.entry.y);
    const i = c.slot || 0;
    if (s.kind === 'bay') {
      const col = i % 3, lev = Math.floor(i / 3) % 4, row = Math.floor(i / 12);
      return P(s.x + 14 + col * 20, LEVELS[lev], s.y + 40 + row * 72);
    }
    const col = i % 2, lev = Math.floor(i / 2) % 4, row = Math.floor(i / 8);
    return P(s.x + 15 + col * 20, LEVELS[lev], s.y + 40 + row * 70);
  }
  F.lotPos3d = function (lot) {
    if (!lot || !lot.loc) return null;
    if (lot.loc.type === 'veh') { const p = L.pointOn(lot.loc.veh.edge, lot.loc.veh.pos); return P(p.x, RAIL - 18, p.y); }
    if (lot.loc.type === 'port') return P(lot.loc.port.x, PORT_H + FS / 2, lot.loc.port.y);
    if (lot.loc.type === 'stk') return slot3d(lot.loc.stk, lot);
    return null;
  };

  // ---------- 장비 내부 (카메라가 가까이 가면 외벽이 투명해지고 안이 보인다) ----------
  const OPEN_DIST = 330, MAX_OPEN = 6;
  const interiors = {};
  const glassMats = {};
  function glassMat(state) {
    const c = BODY_COL[state] || '#FFFFFF';
    if (!glassMats[c]) glassMats[c] = new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.1, depthWrite: false });
    return glassMats[c];
  }
  function frame(t) {
    const efemW = 10;
    const x0 = t.left ? t.x + 6 : t.x + 1, x1 = t.left ? t.x + t.w - 1 : t.x + t.w - 6;
    const y0 = t.y + 3, y1 = t.y + t.h - 3;
    const pt = (u, v) => ({ x: t.left ? x1 - efemW - u * (x1 - x0 - efemW) : x0 + efemW + u * (x1 - x0 - efemW), y: y0 + 5 + v * (y1 - y0 - 10) });
    return { pt, ex: t.left ? x1 - efemW / 2 : x0 + efemW / 2, x0, x1, y0, y1, efemW };
  }
  const LAY = {
    cluster: { ll: [[0.12, 0.3], [0.12, 0.7]], tm: [0.47, 0.5], ch: [[0.47, 0.08], [0.86, 0.27], [0.86, 0.73], [0.47, 0.92]] },
    PHO: [['코터', 0.16, 0.1], ['베이크', 0.16, 0.36], ['Scanner', 0.66, 0.5], ['PEB', 0.16, 0.64], ['현상', 0.16, 0.9]],
    CMP: [['P1', 0.34, 0.25], ['P2', 0.8, 0.25], ['P3', 0.8, 0.75], ['Clean', 0.34, 0.75]],
    CLN: [['SC1', 0.55, 0.1], ['린스', 0.55, 0.37], ['HF', 0.55, 0.63], ['건조', 0.55, 0.9]]
  };
  const V3 = (p, y) => P(p.x, y, p.y);
  function translucent(color, op) { return new THREE.MeshLambertMaterial({ color, transparent: true, opacity: op, depthWrite: false }); }

  function buildInterior(t) {
    const g = new THREE.Group();
    const fr = frame(t), gc = G[t.group].color;
    const I = { g, fr, kind: t.group, wafers: [], st: [], glow: [] };
    const add = (m, x, y, z) => { m.position.copy(P(x, y, z)); g.add(m); return m; };
    add(boxMesh(t.w - 2, 0.8, t.h - 2, mat('#E3E8EC')), t.x + t.w / 2, 0.5, t.y + t.h / 2);
    add(edges(boxMesh(fr.efemW, 16, fr.y1 - fr.y0, translucent('#DCE3E9', 0.45)), 0x9aa6b1), fr.ex, 8, (fr.y0 + fr.y1) / 2);
    I.robot = add(boxMesh(6, 5, 6, mat('#4E5B67')), fr.ex, 9, (fr.y0 + fr.y1) / 2);
    const lbl = (txt, p, y) => { const l = label(txt, '#3A4754', 9); l.position.copy(V3(p, y)); g.add(l); };
    if (t.group === 'ETC' || t.group === 'CVD' || t.group === 'MET') {
      I.kind = 'cluster';
      I.ll = LAY.cluster.ll.map(([u, v]) => { const p = fr.pt(u, v); add(edges(boxMesh(8, 7, 9, translucent('#C9D1D8', 0.6)), 0x8c98a4), p.x, 4, p.y); return p; });
      I.tm = fr.pt(...LAY.cluster.tm);
      add(edges(new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 8, 20), translucent('#D5DCE2', 0.55)), 0x8c98a4), I.tm.x, 4, I.tm.y);
      I.arm = add(boxMesh(13, 1.4, 2.2, mat('#5D6A77')), I.tm.x, 9, I.tm.y);
      lbl('TM', I.tm, 15);
      I.ch = LAY.cluster.ch.map(([u, v], k) => {
        const p = fr.pt(u, v);
        const m = new THREE.MeshLambertMaterial({ color: G[t.group].floor, transparent: true, opacity: 0.32, emissive: gc, emissiveIntensity: 0, depthWrite: false });
        add(edges(new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 13, 22), m), 0x8c98a4), p.x, 6.5, p.y);
        I.glow.push(m);
        lbl('Chamber ' + 'ABCD'[k], p, 18);
        return p;
      });
    } else if (t.group === 'PHO' || t.group === 'EUV' || t.group === 'CMP' || t.group === 'CLN') {
      I.kind = 'line';
      const list = LAY[t.group === 'EUV' ? 'PHO' : t.group];
      I.st = list.map(([name, u, v], k) => {
        const p = fr.pt(u, v);
        const photo = t.group === 'PHO' || t.group === 'EUV';
        let m, y = 7;
        if (photo && k === 2) {
          const hh = t.group === 'EUV' ? 30 : 24;
          m = new THREE.MeshLambertMaterial({ color: t.group === 'EUV' ? '#C9C6F2' : '#F3E3B2', transparent: true, opacity: 0.5, emissive: gc, emissiveIntensity: 0, depthWrite: false });
          add(edges(boxMesh(22, hh, 26, m), 0x8c98a4), p.x, hh / 2, p.y);
          lbl(t.group === 'EUV' ? 'EUV Scanner' : 'ArF Scanner', p, hh + 5); y = 10;
        } else if (t.group === 'CMP' && k < 3) {
          m = new THREE.MeshLambertMaterial({ color: '#8FBF88', emissive: gc, emissiveIntensity: 0 });
          add(new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 3, 24), m), p.x, 2, p.y);
          const head = add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 3, 16), mat('#5D6A77')), p.x, 5.5, p.y);
          I.heads = I.heads || []; I.heads.push(head);
          lbl(name, p, 12); y = 4.2;
        } else if (t.group === 'CLN' && k < 3) {
          add(edges(boxMesh(20, 7, 9, translucent('#E3E8EC', 0.5)), 0x8c98a4), p.x, 3.5, p.y);
          m = new THREE.MeshLambertMaterial({ color: '#7FB6E3', transparent: true, opacity: 0.65, emissive: '#2F7FC1', emissiveIntensity: 0, depthWrite: false });
          add(boxMesh(19, 5, 8, m), p.x, 3, p.y);
          lbl(name, p, 12); y = 3;
        } else {
          m = new THREE.MeshLambertMaterial({ color: '#F3F5F7', transparent: true, opacity: 0.8, emissive: gc, emissiveIntensity: 0, depthWrite: false });
          add(edges(boxMesh(10, 6, 8, m), 0x8c98a4), p.x, 3, p.y);
          lbl(name, p, 10); y = 6.4;
        }
        I.glow.push(m);
        return { p, y };
      });
    } else if (t.group === 'DIF') {
      I.kind = 'furnace';
      I.tube = fr.pt(0.55, 0.5);
      I.tubeMat = new THREE.MeshLambertMaterial({ color: '#F1D6C8', transparent: true, opacity: 0.35, emissive: '#E06A2E', emissiveIntensity: 0, depthWrite: false });
      add(edges(new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 34, 24, 1, true), I.tubeMat), 0xb4583e), I.tube.x, 19, I.tube.y);
      lbl('석영 튜브', I.tube, 40);
      I.boat = [];
      for (let k = 0; k < 25; k++) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.35, 18), mat('#6E7C89'));
        w.position.copy(P(I.tube.x, 4 + k * 1.2, I.tube.y)); w.visible = false; g.add(w); I.boat.push(w);
      }
    } else if (t.group === 'IMP' || t.group === 'MEA') {
      I.kind = t.group === 'IMP' ? 'implant' : 'metro';
      I.plat = fr.pt(0.6, 0.5);
      add(edges(boxMesh(18, 4, 18, translucent('#D5DCE2', 0.8)), 0x8c98a4), I.plat.x, 2, I.plat.y);
      if (t.group === 'IMP') {
        const src = fr.pt(0.95, 0.1);
        add(edges(boxMesh(9, 9, 9, mat('#B23A6E')), 0x6b2747), src.x, 5, src.y);
        lbl('이온 소스', src, 14);
        const len = Math.hypot(src.x - I.plat.x, src.y - I.plat.y);
        const beamM = new THREE.MeshBasicMaterial({ color: '#E05599', transparent: true, opacity: 0 });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, len, 8), beamM);
        beam.position.copy(P((src.x + I.plat.x) / 2, 8, (src.y + I.plat.y) / 2));
        beam.rotation.z = Math.PI / 2; beam.rotation.y = -Math.atan2(I.plat.y - src.y, I.plat.x - src.x);
        g.add(beam); I.beamM = beamM;
      } else {
        add(new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.5, 18, 16), mat('#8C98A4')), I.plat.x, 18, I.plat.y);
        lbl('전자 광학 칼럼', I.plat, 30);
        const beamM = new THREE.MeshBasicMaterial({ color: '#1F4FD8', transparent: true, opacity: 0 });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 6, 6), beamM);
        beam.position.copy(P(I.plat.x, 7, I.plat.y)); g.add(beam); I.beamM = beamM;
      }
    } else {
      I.kind = 'sorter';
      lbl('Sorter 로봇', fr.pt(0.4, 0.5), 14);
    }
    for (let k = 0; k < 8; k++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.7, 20), new THREE.MeshLambertMaterial({ color: '#6E7C89', emissive: '#000000' }));
      w.visible = false; g.add(w); I.wafers.push(w);
    }
    I.info = label('', '#1E2A36', 24, 'rgba(255,255,255,.85)');
    I.info.position.copy(P(t.x + t.w / 2, (TOOL_H[t.group] || 26) + 20, t.y + t.h / 2));
    g.add(I.info); I.infoText = '';
    scene.add(g);
    return I;
  }
  function setInfo(I, text) {
    if (I.infoText === text) return;
    I.infoText = text;
    const c = I.info.material.map.image, gx = c.getContext('2d');
    gx.clearRect(0, 0, c.width, c.height);
    if (text) {
      gx.fillStyle = 'rgba(255,255,255,.88)'; gx.fillRect(0, 22, 512, 84);
      gx.fillStyle = '#1E2A36'; gx.font = '600 40px "IBM Plex Sans KR", "Malgun Gothic", sans-serif';
      gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.fillText(text, 256, 66);
    }
    I.info.material.map.needsUpdate = true;
  }

  const lerp3 = (a, b, f) => a.clone().lerp(b, Math.max(0, Math.min(1, f)));
  function updateInterior(t, I, now) {
    const lot = t.cur, run = lot && t.phase === 'run';
    const n = lot ? lot.wafers : 0;
    const sel = lot && lot.id === F.selected;
    let wi = 0;
    const wafer = (pos) => { const w = I.wafers[wi++]; if (!w) return; w.visible = true; w.position.copy(pos); w.material.color.set(sel ? '#1F4FD8' : '#3E4C5A'); w.material.emissive.set(sel ? '#1F4FD8' : '#000000'); w.material.emissiveIntensity = sel ? 0.4 : 0; };
    I.wafers.forEach(w => (w.visible = false));
    I.glow.forEach(m => (m.emissiveIntensity = 0));
    const port = lot && lot.loc && lot.loc.type === 'port' ? lot.loc.port : t.ports[0];
    const portP = P(port.x, PORT_H + 4, port.y);
    const efemAt = (z) => P(I.fr.ex, 9, z);
    let robotZ = null, info = '';
    if (I.kind === 'cluster') {
      const nch = 4, pos = run ? t.progress * (n + nch - 1) : -1;
      const tm = V3(I.tm, 9);
      let armTo = null;
      for (let j = 0; run && j < n; j++) {
        const u = pos - j; if (u < 0 || u > nch) continue;
        const k = j % nch, ch = V3(I.ch[k], 7.5), ll = V3(I.ll[j % 2], 8);
        let p;
        if (u < 0.15) { const f = u / 0.15; p = f < 0.5 ? lerp3(portP, efemAt(port.y), f * 2) : lerp3(efemAt(port.y), ll, f * 2 - 1); robotZ = p.z; }
        else if (u < 0.3) { const f = (u - 0.15) / 0.15; p = f < 0.5 ? lerp3(ll, tm, f * 2) : lerp3(tm, ch, f * 2 - 1); armTo = I.ch[k]; }
        else if (u < nch - 0.3) { p = ch; I.glow[k].emissiveIntensity = 0.45 + 0.15 * Math.sin(now / 150); }
        else if (u < nch - 0.15) { const f = (u - nch + 0.3) / 0.15; p = f < 0.5 ? lerp3(ch, tm, f * 2) : lerp3(tm, ll, f * 2 - 1); armTo = I.ch[k]; }
        else { const f = (u - nch + 0.15) / 0.15; p = f < 0.5 ? lerp3(ll, efemAt(port.y), f * 2) : lerp3(efemAt(port.y), portP, f * 2 - 1); robotZ = p.z; }
        wafer(p);
      }
      if (armTo) I.arm.rotation.y = -Math.atan2(armTo.y - I.tm.y, armTo.x - I.tm.x);
      else I.arm.rotation.y += 0.01;
      if (run) info = `Wafer ${Math.min(n, Math.floor(pos) + 1)}/${n} · Chamber 4개 병렬`;
    } else if (I.kind === 'line') {
      const S1 = I.st.length, pos = run ? t.progress * (n + S1) : -1;
      const pts = I.st.map(s => V3(s.p, s.y));
      for (let j = 0; run && j < n; j++) {
        const uu = pos - j; if (uu < 0 || uu > S1 + 0.5) continue;
        let p;
        if (uu < 0.5) { p = lerp3(portP, pts[0], uu / 0.5); robotZ = p.z; }
        else if (uu >= S1) { p = lerp3(pts[S1 - 1], portP, (uu - S1) / 0.5); robotZ = p.z; }
        else {
          const k = Math.floor(uu - 0.5), f = (uu - 0.5) - k;
          p = f < 0.8 || k + 1 >= S1 ? pts[Math.min(k, S1 - 1)] : lerp3(pts[k], pts[k + 1], (f - 0.8) / 0.2);
          if (f < 0.8) I.glow[Math.min(k, S1 - 1)].emissiveIntensity = 0.35;
        }
        wafer(p);
      }
      if (I.heads) I.heads.forEach((h, k) => { h.position.x = P(I.st[k].p.x + Math.sin(now / 300 + k) * 3, 0, 0).x; });
      if (run) info = `Wafer ${Math.min(n, Math.max(1, Math.floor(pos)))}/${n}`;
    } else if (I.kind === 'furnace') {
      const hot = run && t.progress > 0.2 && t.progress < 0.85;
      I.tubeMat.emissiveIntensity = hot ? 0.35 + 0.1 * Math.sin(now / 400) : 0;
      const nb = t.batch ? t.batch.reduce((a, l) => a + l.wafers, 0) : n;
      const loaded = !run ? 0 : t.progress < 0.2 ? Math.floor(t.progress / 0.2 * nb) : t.progress > 0.85 ? Math.ceil((1 - (t.progress - 0.85) / 0.15) * nb) : nb;
      const shown = Math.round(loaded / Math.max(25, nb) * 25);
      I.boat.forEach((w, k) => { w.visible = k < shown; w.material = sel ? mat('#1F4FD8') : mat('#6E7C89'); });
      if (run) info = t.progress < 0.2 ? `보트 장입 ${loaded}/${nb}장${t.batch ? ` · ${t.batch.length} Lot Batch` : ''}` : t.progress > 0.85 ? '보트 언로드' : `${t.batch ? t.batch.length + ' Lot Batch ' : ''}열처리 ${Math.round((t.progress - 0.2) / 0.65 * 100)}%`;
      else if (t.batchCap) info = t.buffer.length ? `Batch 대기 ${t.buffer.length}/${F.CFG.batchMax} Lot` : 'Batch Furnace';
    } else if (I.kind === 'implant' || I.kind === 'metro') {
      const plat = V3(I.plat, 4.4);
      if (I.beamM) I.beamM.opacity = 0;
      if (run) {
        const pos = t.progress * (n + 1), j = Math.min(n - 1, Math.floor(pos)), f = pos - j;
        const p = f < 0.15 ? lerp3(portP, plat, f / 0.15) : f > 0.85 ? lerp3(plat, portP, (f - 0.85) / 0.15) : plat;
        wafer(p);
        if (f >= 0.15 && f <= 0.85 && I.beamM) I.beamM.opacity = 0.5 + 0.3 * Math.sin(now / 80);
        if (f < 0.15 || f > 0.85) robotZ = p.z;
        info = `Wafer ${j + 1}/${n}`;
      }
    } else if (I.kind === 'sorter') {
      const sj = t.sortJob;
      if (run && sj) {
        const k = sj.type === 'split' ? (lot.splitK || 1) : lot.wafers;
        const f = (t.progress * k) % 1;
        const a = P(sj.A.x, PORT_H + 4, sj.A.y), b = P(sj.B.x, PORT_H + 4, sj.B.y);
        const p = f < 0.5 ? lerp3(a, b, f * 2) : lerp3(b, a, (f - 0.5) * 2);
        wafer(p); robotZ = p.z;
        info = `${Math.floor(t.progress * k)}/${k}장 이동`;
      }
    }
    if (robotZ !== null) I.robot.position.z = robotZ;
    setInfo(I, info ? `${t.id} · ${info}` : `${t.id} · ${t.state === 'SBY' ? '대기' : F.STATE_KO ? F.STATE_KO[t.state] : t.state}`);
  }

  function updateOpenTools(now) {
    const cam = camera.position;
    const near = [];
    L.tools.forEach(t => {
      const c = P(t.x + t.w / 2, 12, t.y + t.h / 2);
      const d = cam.distanceTo(c);
      if (d < OPEN_DIST) near.push([d, t]);
    });
    near.sort((a, b) => a[0] - b[0]);
    const open = new Set(near.slice(0, MAX_OPEN).map(x => x[1].id));
    L.tools.forEach(t => {
      const o = toolObjs[t.id];
      const isOpen = open.has(t.id);
      o.body.material = isOpen ? glassMat(t.state) : mat(BODY_COL[t.state] || '#FFFFFF');
      o.top.visible = !isOpen;
      o.name.visible = !isOpen;
      o.stripe.visible = !isOpen;
      if (isOpen) o.bar.visible = false;
      let I = interiors[t.id];
      if (isOpen && !I) I = interiors[t.id] = buildInterior(t);
      if (I) { I.g.visible = isOpen; if (isOpen) updateInterior(t, I, now); }
    });
    V.openCount = open.size; V.openSet = open;
  }

  // ---------- 매 프레임 ----------
  const LAMP_OF = { UDT: 0, SBY: 1, PRD: 2, SDT: 3, ENG: 3 };
  const BODY_COL = { UDT: '#F8D7D7', SDT: '#DCE6FA', ENG: '#EADFF5' };
  let lastFollow = null;
  V.render = function (now) {
    if (!V.built || !V.active) return;
    // 장비 상태
    L.tools.forEach(t => {
      const o = toolObjs[t.id];
      if (o.state !== t.state) {
        o.state = t.state;
        o.body.material = mat(BODY_COL[t.state] || '#FFFFFF');
        o.lamps.forEach((m, i) => {
          const on = LAMP_OF[t.state] === i;
          m.material.color.set(on ? m.userData.on : '#D5DBE0');
          m.material.emissive.set(on ? m.userData.on : '#000000');
          m.material.emissiveIntensity = on ? 0.6 : 0;
        });
        if (t.state === 'ENG') { o.lamps[3].material.color.set('#8E59C9'); o.lamps[3].material.emissive.set('#8E59C9'); }
      }
      o.bar.visible = !!t.cur && t.phase === 'run';
      if (o.bar.visible) { o.bar.scale.x = Math.max(0.02, t.progress); }
    });
    updateOpenTools(now);
    // Crane
    craneObjs.forEach(({ s, mast, car }) => {
      const cr = s.crane;
      mast.position.copy(P(cr.x, STK_H / 2, cr.y));
      let y = LEVELS[1];
      if (cr.task && cr.task.c) { const tgt = slot3d(s, cr.task.c); y = cr.task.phase === 'carry' || cr.task.phase === 'drop' ? (cr.task.kind === 'in' ? tgt.y : LEVELS[0]) : (cr.task.kind === 'in' ? LEVELS[0] : tgt.y); }
      car.position.copy(P(cr.x, y - 4, cr.y));
    });
    // OHT
    const sel = F.selected && F.lotById(F.selected);
    vehObjs.forEach(o => {
      const v = o.v, p = L.pointOn(v.edge, v.pos), e = L.edges[v.edge];
      o.g.position.copy(P(p.x, RAIL - 2, p.y));
      o.g.rotation.y = -Math.atan2(e.dy, e.dx);
      const isSel = sel && ((v.carrying && v.carrying.id === sel.id) || (v.job && v.job.lot.id === sel.id));
      o.bodyM.color.set(v.failed ? '#F8C9C9' : '#F7F9FA');
      o.bodyM.emissive.set(isSel ? '#1F4FD8' : v.failed ? '#E03131' : '#000000');
      o.bodyM.emissiveIntensity = isSel ? 0.35 : v.failed ? 0.25 : 0;
      o.belt.visible = false;
      o.grip.position.y = -11.5;
    });
    // FOUP 배치
    let n = 0;
    const place = (c, pos) => {
      const m = foupMesh(n++);
      m.visible = true;
      m.position.copy(pos);
      m.material.color.set(colorOf(c));
      const s = c.id === F.selected;
      m.material.emissive.set(s ? '#1F4FD8' : '#000000');
      m.material.emissiveIntensity = s ? 0.35 : 0;
      m.material.transparent = !!c.empty; m.material.opacity = c.empty ? 0.55 : 1;
      m.userData = { kind: c.empty ? 'empty' : 'lot', ref: c };
      return m;
    };
    const hoisting = new Set();
    vehObjs.forEach(o => {
      const v = o.v, h = v.hoist;
      const p = L.pointOn(v.edge, v.pos), e = L.edges[v.edge];
      if (h) {
        const f = h.t / h.dur, depth = f < 0.5 ? f * 2 : (1 - f) * 2;
        const top = RAIL - 13, bottom = PORT_H + FS;
        const gy = top - (top - bottom) * depth;
        o.grip.position.y = (gy - (RAIL - 2)) ;
        o.belt.visible = true;
        o.belt.position.copy(P(p.x, (RAIL - 12 + gy) / 2, p.y));
        o.belt.scale.y = Math.max(0.1, RAIL - 12 - gy);
        const carrying = (h.kind === 'unload' && h.done) || (h.kind === 'load' && !h.done);
        if (carrying && v.job) { place(v.job.lot, P(p.x, gy - FS / 2, p.y)); hoisting.add(v.job.lot); }
      } else if (v.carrying) {
        const m = place(v.carrying, P(p.x, RAIL - 18, p.y));
        m.rotation.y = -Math.atan2(e.dy, e.dx);
      }
    });
    L.ports.forEach(pt => { if (pt.lot && !hoisting.has(pt.lot)) place(pt.lot, P(pt.x, PORT_H + FS / 2, pt.y)); });
    // Batch Furnace 내부 버퍼
    L.tools.forEach(t => { if (t.batchCap) [...t.buffer, ...(t.batch || []), ...t.outQ].forEach(l => { const q = F.lotPos(l); place(l, P(q.x, 6, q.y)); }); });
    L.stockers.forEach(s => s.lots.forEach(c => {
      if (hoisting.has(c)) return;
      if (c.stkVis === 'crane') place(c, P(s.crane.x, 0, s.crane.y).setY(craneObjs.find(o => o.s === s).car.position.y - 6));
      else if (c.slot < s.cap || c.stkVis === 'port') place(c, slot3d(s, c));
    }));
    for (let i = n; i < foupPool.length; i++) foupPool[i].visible = false;
    foupPool.forEach((m, i) => { if (i < n && !(m.userData.ref && m.userData.ref.loc && m.userData.ref.loc.type === 'veh')) m.rotation.y = 0; });

    // 막힌 구간
    blockObjs.forEach(b => (b.visible = false));
    let bi = 0;
    L.blocked.forEach(id => {
      const e = L.edges[id], A = L.nodes[e.from], B = L.nodes[e.to];
      if (!blockObjs[bi]) { blockObjs[bi] = boxMesh(1, 3, 6, new THREE.MeshBasicMaterial({ color: '#E03131', transparent: true, opacity: 0.6 })); scene.add(blockObjs[bi]); }
      const b = blockObjs[bi++];
      b.visible = true; b.scale.x = e.len + 3;
      b.position.copy(P((A.x + B.x) / 2, RAIL + 0.5, (A.y + B.y) / 2));
      b.rotation.y = -Math.atan2(e.dy, e.dx);
    });

    // 선택 Lot 표시 + 따라가기
    const sp = sel && sel.state !== 'SHIP' ? currentPos(sel, hoisting) : null;
    selRing.visible = !!sp;
    if (sp) { selRing.position.copy(sp); selRing.scale.setScalar(1 + 0.15 * Math.sin(now / 200)); }
    if (F.R.follow && sp) {
      const d = sp.clone().sub(controls.target).multiplyScalar(0.12);
      controls.target.add(d); camera.position.add(d);
    }
    controls.update();
    renderer.render(scene, camera);
  };
  function currentPos(lot, hoisting) {
    const m = foupPool.find(x => x.visible && x.userData.ref === lot);
    return m ? m.position.clone() : F.lotPos3d(lot);
  }

  // ---------- 카메라 ----------
  V.fit = function () {
    camera.position.set(-260, 1050, 1000);
    controls.target.set(0, 0, 40);
    controls.update();
  };
  // 2D 좌표 지점을 비스듬히 내려다보기
  V.lookAt = function (x, y, dist, height) {
    const tgt = P(x, height || 20, y);
    controls.target.copy(tgt);
    camera.position.copy(tgt.clone().add(new THREE.Vector3(dist * 0.55, dist * 0.55, dist * 0.65)));
    controls.update();
  };
  V.zoom = function (k) {
    const off = camera.position.clone().sub(controls.target).multiplyScalar(1 / k);
    if (off.length() < 30 || off.length() > 2800) return;
    camera.position.copy(controls.target.clone().add(off));
  };
  V.focusLot = function () {
    const l = F.selected && F.lotById(F.selected);
    const p = l && F.lotPos3d(l);
    if (!p) return;
    const off = camera.position.clone().sub(controls.target);
    if (off.length() > 380) off.setLength(260);
    controls.target.copy(p);
    camera.position.copy(p.clone().add(off));
  };
  function resize() {
    if (!renderer) return;
    const r = box.getBoundingClientRect();
    renderer.setSize(Math.max(1, r.width), Math.max(1, r.height));
    camera.aspect = Math.max(1, r.width) / Math.max(1, r.height);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', () => { if (V.active) resize(); });

  // ---------- 클릭 · 툴팁 ----------
  function hitAt(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(mouse, camera);
    const hits = ray.intersectObjects(pick.filter(o => o.visible), false);
    for (const h of hits) { const u = h.object.userData; if (u && u.kind && u.kind !== 'empty') return u; }
    return null;
  }
  function bindEvents() {
    const el = renderer.domElement;
    let down = null;
    el.addEventListener('pointerdown', ev => { down = { x: ev.clientX, y: ev.clientY }; });
    el.addEventListener('pointerup', ev => {
      if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 5) { down = null; return; }
      down = null;
      const u = hitAt(ev);
      if (!u) return;
      if (u.kind === 'lot') { F.select(u.ref.id, true); V.focusLot(); }
      else if (u.kind === 'veh') { const l = u.ref.carrying || (u.ref.job && u.ref.job.lot); if (l && !l.empty) { F.select(l.id, true); V.focusLot(); } }
      else if (u.kind === 'tool') {
        // 멀리서 누르면 가까이 날아가 내부를 보여주고, 내부가 보이는 상태에서 누르면 공정 상세
        if (!V.openSet || !V.openSet.has(u.ref.id)) { F.R.follow = false; F.renderFab.syncFollowBtn(); V.lookAt(u.ref.x + u.ref.w / 2, u.ref.y + u.ref.h / 2, 120, 8); }
        else { if (u.ref.cur) F.select(u.ref.cur.id, false); F.focusTool = u.ref; F.stepDetail.openTool(u.ref); }
      }
    });
    el.addEventListener('pointerdown', () => { if (F.R.follow) { F.R.follow = false; F.renderFab.syncFollowBtn(); } }, { capture: true });
    const tip = $('tip');
    let lastMove = 0;
    el.addEventListener('pointermove', ev => {
      const t = performance.now(); if (t - lastMove < 60) return; lastMove = t;
      const u = hitAt(ev);
      el.style.cursor = u ? 'pointer' : 'grab';
      if (!u) { tip.hidden = true; return; }
      let text = '';
      if (u.kind === 'tool') { const x = u.ref; text = `${x.id}  ${G[x.group].name}\nE10 ${x.state} — ${(F.STATE_KO || {})[x.state] || ''}${x.cur ? `\n처리 중 ${x.cur.id} · ${F.curStep(x.cur).name}` : ''}\n${V.openSet && V.openSet.has(x.id) ? '클릭: 공정 상세' : '클릭: 가까이 가서 내부 보기'}`; }
      else if (u.kind === 'lot') { const l = u.ref, st = F.curStep(l); text = `${l.id}${l.prio === 'hot' ? ' · Hot Lot' : ''}${l.hold ? ' · Hold' : ''}\n${st ? `다음 ${l.idx + 1}/${l.route.length} ${st.name}` : 'Fab Out'}\n클릭: 따라가기`; }
      else if (u.kind === 'veh') { const v = u.ref; text = `${v.id} OHT${v.failed ? ' — 고장' : ''}\n${v.job ? `${v.job.lot.id}: ${v.job.from.id} → ${v.job.to.id}` : '빈 차'}`; }
      tip.textContent = text; tip.hidden = false;
      const r = box.getBoundingClientRect();
      tip.style.left = Math.min(ev.clientX - r.left + 14, r.width - 290) + 'px';
      tip.style.top = Math.min(ev.clientY - r.top + 14, r.height - 100) + 'px';
    });
    el.addEventListener('pointerleave', () => { tip.hidden = true; });
  }
})(window.FAB);
