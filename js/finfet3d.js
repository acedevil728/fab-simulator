/* FinFET 3D 구조: 완료된 Step에 따라 Fin·Gate·Epi·Contact·배선이 쌓인다.
   축: X = Fin 방향, Z = Fin 사이 방향, Y = 높이. 치수는 개념도 비율이다. */
(function (F) {
  const K = k => F.STEP_NO[k];
  const INF = 1e9;
  const COL = {
    si: '#AEB8C2', sin: '#7FA9B3', ox: '#E6E0CC', asi: '#C9B37E', poly: '#C47F4E', hk: '#2E8B57', wf: '#A0785A', w: '#69778A',
    co: '#4F6A9A', cu: '#CF7A3C', epn: '#6F8FD6', epp: '#D48AA8', nw: '#9FB4E0', pw: '#E3AFC3', pr: '#E3AA14', lowk: '#BFD8B5', pas: '#B5C3CC'
  };
  const NAMES = { si: '실리콘', sin: '질화막', ox: 'Oxide', asi: 'a-Si Mandrel', poly: 'Dummy Poly', hk: 'HfO₂', wf: '일함수 금속', w: '텅스텐', co: '코발트 Contact', cu: '구리 배선', epn: 'SiP Epi', epp: 'SiGe Epi', pr: 'PR', lowk: 'low-k', pas: '보호막' };

  // 기하
  const FZ = [-33, -11, 11, 33], FW = 7;
  const HALVES = [[-98, -4], [4, 98]];
  const GX = [-62, -30, 30, 62], GW = 10, SPW = 3;
  const SDN = [[-96, -70], [-54, -38], [-22, -6]], SDP = [[6, 22], [38, 54], [70, 96]];
  const SD = [...SDN, ...SDP];
  const TC = SD.map(([a, b]) => (a + b) / 2);
  const M1Z = [-42, -30, -18, -6, 6, 18, 30, 42];

  function make(container, legendEl) {
    const THREE = window.THREE;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F7F9FA');
    const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.1;
    controls.autoRotate = true; controls.autoRotateSpeed = 0.6;
    camera.position.set(215, 185, 275); controls.target.set(0, 30, 0); controls.update();
    renderer.domElement.addEventListener('pointerdown', () => (controls.autoRotate = false));
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaab4be, 0.9));
    const d = new THREE.DirectionalLight(0xffffff, 0.55); d.position.set(150, 300, 120); scene.add(d);

    const feats = [];
    // 사각 상자 [x0,x1] [y0,y1] [z0,z1]
    function B(x0, x1, y0, y1, z0, z1) { return { x0, x1, y0, y1, z0, z1 }; }
    function feat(col, from, to, boxes, opt) {
      opt = opt || {};
      const m = new THREE.MeshLambertMaterial({ color: COL[col], transparent: true, opacity: opt.op || 1, depthWrite: !(opt.op < 1) });
      const meshes = boxes.map(b => {
        let geo;
        if (b.hex) { geo = new THREE.CylinderGeometry(b.r, b.r, b.x1 - b.x0, 4); }
        else geo = new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
        const mesh = new THREE.Mesh(geo, m);
        if (b.hex) { mesh.rotation.z = Math.PI / 2; mesh.position.set((b.x0 + b.x1) / 2, b.cy, b.cz); mesh.scale.set(1, 1, 0.8); }
        else mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
        if (!(opt.op < 1)) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 })));
        scene.add(mesh);
        return mesh;
      });
      feats.push({ col, from: typeof from === 'number' ? from : K(from), to: typeof to === 'number' ? to : K(to), meshes, mat: m, op: opt.op || 1 });
    }
    const allFins = (y0, y1, xs) => FZ.flatMap(z => (xs || HALVES).map(([a, b]) => B(a, b, y0, y1, z - FW / 2, z + FW / 2)));
    const gates = (y0, y1, pad) => GX.map(x => B(x - GW / 2 - (pad || 0), x + GW / 2 + (pad || 0), y0, y1, -48, 48));

    // 기판 (Well 전후 색)
    feat('si', 0, 'nw_imp', [B(-100, 100, -30, 0, -56, 56)]);
    feat('pw', 'nw_imp', INF, [B(-100, 0, -30, 0, -56, 56)]);
    feat('nw', 'nw_imp', INF, [B(0, 100, -30, 0, -56, 56)]);
    // Fin 이전: 실리콘 판
    feat('si', 0, 'fin_etch', [B(-100, 100, 0, 22, -56, 56)]);
    feat('ox', 'padox', 'fin_etch', [B(-100, 100, 22, 23, -56, 56)]);
    feat('sin', 'hm', 'fincut_etch', [B(-100, 100, 23, 27, -56, 56)]);
    feat('sin', 'fincut_etch', 'fin_etch', [B(-100, -4, 23, 27, -56, 56), B(4, 100, 23, 27, -56, 56)]);
    feat('asi', 'mand', 'fin_metch', [B(-100, 100, 27, 37, -56, 56)]);
    feat('asi', 'fin_metch', 'fin_pull', [-22, 22].map(z => B(-100, 100, 27, 37, z - 7.5, z + 7.5)));
    feat('ox', 'fin_sp', 'fin_spetch', [B(-100, 100, 37, 39, -56, 56), ...FZ.map(z => B(-100, 100, 27, 37, z - FW / 2, z + FW / 2))]);
    feat('ox', 'fin_spetch', 'fincut_etch', FZ.map(z => B(-100, 100, 27, 37, z - FW / 2, z + FW / 2)));
    feat('ox', 'fincut_etch', 'fin_etch', allFins(27, 37));
    // Fin (Gate 아래 부분 + S/D 부분: S/D는 Recess되면 낮아진다)
    feat('si', 'fin_etch', INF, FZ.flatMap(z => [[-98, -96], ...GX.map(x => [x - GW / 2 - SPW - 2, x + GW / 2 + SPW + 2]), [-6, -4], [4, 6], [96, 98]].map(([a, b]) => B(a, b, 0, 22, z - FW / 2, z + FW / 2))));
    feat('si', 'fin_etch', 'n_rec', allFins(0, 22, SDN));
    feat('si', 'n_rec', INF, allFins(0, 15, SDN));
    feat('si', 'fin_etch', 'p_rec', allFins(0, 22, SDP));
    feat('si', 'p_rec', INF, allFins(0, 15, SDP));
    feat('sin', 'fin_etch', 'fin_rev', allFins(22, 27));
    // STI
    feat('ox', 'sti_fill', 'sti_cmp', [B(-100, 100, 0, 40, -56, 56)], { op: 0.55 });
    feat('ox', 'sti_cmp', 'fin_rev', [B(-100, 100, 0, 27, -56, 56)], { op: 0.55 });
    feat('ox', 'fin_rev', INF, [B(-100, 100, 0, 12, -56, 56)], { op: 0.75 });
    // Dummy Gate
    feat('poly', 'dpoly', 'g_etch', [B(-100, 100, 12, 44, -56, 56)], { op: 0.85 });
    feat('sin', 'ghm', 'g_etch', [B(-100, 100, 44, 48, -56, 56)]);
    feat('asi', 'g_metch', 'g_spetch', [B(-57, -35, 48, 56, -56, 56), B(35, 57, 48, 56, -56, 56)]);
    feat('ox', 'g_sp', 'g_spetch', [B(-100, 100, 56, 57, -56, 56), ...GX.map(x => B(x - GW / 2, x + GW / 2, 48, 56, -56, 56))], { op: 0.8 });
    feat('ox', 'g_spetch', 'g_etch', GX.map(x => B(x - GW / 2, x + GW / 2, 48, 56, -56, 56)));
    feat('poly', 'g_etch', 'dp_rm', gates(12, 44));
    feat('sin', 'g_etch', 'ild0_cmp', gates(44, 48));
    feat('sin', 'gsp_etch', INF, GX.flatMap(x => [B(x - GW / 2 - SPW, x - GW / 2, 12, 44, -48, 48), B(x + GW / 2, x + GW / 2 + SPW, 12, 44, -48, 48)]));
    // S/D Epi (다이아몬드 단면)
    const epi = (ranges) => FZ.flatMap(z => ranges.map(([a, b]) => ({ hex: true, x0: a, x1: b, r: 9.5, cy: 20, cz: z })));
    feat('epn', 'n_epi', INF, epi(SDN));
    feat('epp', 'p_epi', INF, epi(SDP));
    // 층간 절연막
    feat('ox', 'ild0', 'ild0_cmp', [B(-100, 100, 12, 52, -56, 56)], { op: 0.16 });
    feat('ox', 'ild0_cmp', INF, [B(-100, 100, 12, 44, -56, 56)], { op: 0.16 });
    // RMG
    feat('hk', 'hk', INF, gates(12, 38, 0.6), { op: 0.55 });
    feat('wf', 'wfm', 'mg', gates(13, 38, 0));
    feat('w', 'mg', 'g_rec', gates(13, 44, -0.5));
    feat('w', 'g_rec', INF, gates(13, 38, -0.5));
    feat('sin', 'sac', INF, gates(38, 44, 0.6));
    feat('ox', 'ild1', INF, [B(-100, 100, 44, 52, -56, 56)], { op: 0.16 });
    // Contact
    feat('co', 'tc_fill', INF, TC.map(x => B(x - 4, x + 4, 26, 52, -44, 44)));
    feat('w', 'gc_fill', INF, [-30, 30].map(x => B(x - 2.5, x + 2.5, 38, 52, -3, 3)));
    // 배선
    feat('lowk', 'imd1', INF, [B(-100, 100, 52, 60, -56, 56)], { op: 0.18 });
    feat('cu', 'm1_ecp', INF, M1Z.map(z => B(-98, 98, 52.5, 59.5, z - 3, z + 3)));
    feat('lowk', 'imd2', INF, [B(-100, 100, 60, 72, -56, 56)], { op: 0.18 });
    feat('cu', 'm2_ecp', INF, [...[-70, -20, 30, 80].map(x => B(x - 4, x + 4, 66, 72, -50, 50)), ...[[-70, -30], [-20, 6], [30, -6], [80, 30]].map(([x, z]) => B(x - 2.5, x + 2.5, 60, 66, z - 2.5, z + 2.5))]);
    feat('lowk', 'imd3', INF, [B(-100, 100, 72, 84, -56, 56)], { op: 0.18 });
    feat('cu', 'm3_ecp', INF, [...[-24, 24].map(z => B(-98, 98, 78, 84, z - 5, z + 5)), ...[[-20, -24], [80, 24]].map(([x, z]) => B(x - 2.5, x + 2.5, 72, 78, z - 2.5, z + 2.5))]);
    feat('pas', 'pass', INF, [B(-100, 100, 84, 92, -56, 56)], { op: 0.35 });

    // PR: Photo Step ~ Strip Step 동안 맨 위에 반투명 판
    const PRS = [['fin_ph', 'fin_metch', 37], ['fincut_ph', 's2', 39], ['nw_ph', 's3', 27], ['pw_ph', 's4', 27], ['g_ph', 'g_metch', 48], ['gcut_ph', 'gcut_etch', 48],
      ['nsd_ph', 'n_pre', 48], ['psd_ph', 'p_pre', 48], ['wfm_ph', 's6', 44], ['tc_ph', 's7', 52], ['gc_ph', 'gc_fill', 52], ['m1a_ph', 's8', 60], ['m1b_ph', 's9', 60],
      ['v1_ph', 'm2_ph', 72], ['m2_ph', 's10', 72], ['v2_ph', 'm3_ph', 84], ['m3_ph', 's11', 84], ['pad_ph', 'pad_etch', 92]];
    PRS.forEach(([a, b, y]) => feat('pr', a, b, [B(-100, 100, y, y + 4, -56, 56)], { op: 0.35 }));

    let lastKey = '';
    function set(done, procNo, prog) {
      const used = new Set();
      feats.forEach(f => {
        let a = 0;
        if (done >= f.from && done < f.to) a = 1;
        if (procNo && procNo === f.from && done < f.from) a = prog;
        if (procNo && procNo === f.to && done >= f.from) a = 1 - prog;
        const vis = a > 0.02;
        f.meshes.forEach(m => (m.visible = vis));
        if (vis) {
          f.mat.opacity = f.op * a;
          f.mat.transparent = f.op < 1 || a < 1;
          used.add(f.col);
        }
      });
      if (legendEl) {
        const key = [...used].join(',');
        if (key !== lastKey) {
          lastKey = key;
          legendEl.innerHTML = [...used].filter(c => NAMES[c]).map(c => `<span><i style="background:${COL[c]}"></i>${NAMES[c]}</span>`).join('');
        }
      }
    }
    function resize() {
      const r = container.getBoundingClientRect();
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height));
      camera.aspect = Math.max(1, r.width) / Math.max(1, r.height);
      camera.updateProjectionMatrix();
    }
    function render() { controls.update(); renderer.render(scene, camera); }
    return { set, resize, render, controls };
  }
  F.FinFET3D = { make };
})(window.FAB);
