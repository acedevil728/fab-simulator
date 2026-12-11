/* 소자 3D 구조: 완료된 Step에 따라 층이 쌓이고 깎인다. 공정 기술마다 모델이 따로 있다.
   FinFET — Fin을 Gate가 세 면에서 감싼다
   GAA    — 나노시트 3장을 Gate가 네 면 모두 감싼다 (Inner Spacer, 채널 해방)
   Planar — 평평한 채널 위의 Poly/SiON Gate, LDD·S/D 주입, 실리사이드
   축: X = 채널(전류) 방향, Z = 채널 폭 방향, Y = 높이. 치수는 개념도 비율이다. */
(function (F) {
  const INF = 1e9;
  const COL = {
    si: '#AEB8C2', sige: '#C9A3C2', sin: '#7FA9B3', ox: '#E6E0CC', asi: '#C9B37E', poly: '#C47F4E', hk: '#2E8B57', sion: '#5FA67A', wf: '#A0785A', w: '#69778A',
    co: '#4F6A9A', cu: '#CF7A3C', epn: '#6F8FD6', epp: '#D48AA8', nw: '#9FB4E0', pw: '#E3AFC3', pr: '#E3AA14', lowk: '#BFD8B5', pas: '#B5C3CC',
    nisi: '#4A4038', ndop: '#7D98DD', pdop: '#DA8DB1'
  };
  const NAMES = {
    si: '실리콘', sige: 'SiGe (희생층)', sin: '질화막', ox: 'Oxide', asi: 'a-Si Mandrel', poly: 'Poly', hk: 'HfO₂', sion: 'SiON', wf: '일함수 금속', w: '텅스텐',
    co: '코발트 Contact', cu: '구리 배선', epn: 'SiP Epi', epp: 'SiGe Epi', pr: 'PR', lowk: 'low-k', pas: '보호막', nisi: 'NiSi', ndop: 'N+ S/D', pdop: 'P+ S/D'
  };
  const B = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });

  // 배선(M1~M3)과 보호막: 바닥 높이 y0부터 쌓는다. lele = M1을 두 번 나눠 찍는지
  function beol(feat, y0, opt) {
    const M1Z = [-42, -30, -18, -6, 6, 18, 30, 42];
    feat('lowk', 'imd1', INF, [B(-100, 100, y0, y0 + 8, -56, 56)], { op: 0.18 });
    feat('cu', 'm1_ecp', INF, M1Z.map(z => B(-98, 98, y0 + 0.5, y0 + 7.5, z - 3, z + 3)));
    feat('lowk', 'imd2', INF, [B(-100, 100, y0 + 8, y0 + 20, -56, 56)], { op: 0.18 });
    feat('cu', 'm2_ecp', INF, [...[-70, -20, 30, 80].map(x => B(x - 4, x + 4, y0 + 14, y0 + 20, -50, 50)), ...[[-70, -30], [-20, 6], [30, -6], [80, 30]].map(([x, z]) => B(x - 2.5, x + 2.5, y0 + 8, y0 + 14, z - 2.5, z + 2.5))]);
    if (!opt.noM3) {
      feat('lowk', 'imd3', INF, [B(-100, 100, y0 + 20, y0 + 32, -56, 56)], { op: 0.18 });
      feat('cu', 'm3_ecp', INF, [...[-24, 24].map(z => B(-98, 98, y0 + 26, y0 + 32, z - 5, z + 5)), ...[[-20, -24], [80, 24]].map(([x, z]) => B(x - 2.5, x + 2.5, y0 + 20, y0 + 26, z - 2.5, z + 2.5))]);
    }
    const top = y0 + (opt.noM3 ? 20 : 32);
    feat('pas', 'pass', INF, [B(-100, 100, top, top + 8, -56, 56)], { op: 0.35 });
    return top;
  }

  // ================= FinFET =================
  function buildFinfet(feat) {
    const FZ = [-33, -11, 11, 33], FW = 7;
    const HALVES = [[-98, -4], [4, 98]];
    const GX = [-62, -30, 30, 62], GW = 10, SPW = 3;
    const SDN = [[-96, -70], [-54, -38], [-22, -6]], SDP = [[6, 22], [38, 54], [70, 96]];
    const TC = [...SDN, ...SDP].map(([a, b]) => (a + b) / 2);
    const allFins = (y0, y1, xs) => FZ.flatMap(z => (xs || HALVES).map(([a, b]) => B(a, b, y0, y1, z - FW / 2, z + FW / 2)));
    const gates = (y0, y1, pad) => GX.map(x => B(x - GW / 2 - (pad || 0), x + GW / 2 + (pad || 0), y0, y1, -48, 48));
    feat('si', 0, 'nw_imp', [B(-100, 100, -30, 0, -56, 56)]);
    feat('pw', 'nw_imp', INF, [B(-100, 0, -30, 0, -56, 56)]);
    feat('nw', 'nw_imp', INF, [B(0, 100, -30, 0, -56, 56)]);
    feat('si', 0, 'fin_etch', [B(-100, 100, 0, 22, -56, 56)]);
    feat('ox', 'padox', 'fin_etch', [B(-100, 100, 22, 23, -56, 56)]);
    feat('sin', 'hm', 'fincut_etch', [B(-100, 100, 23, 27, -56, 56)]);
    feat('sin', 'fincut_etch', 'fin_etch', [B(-100, -4, 23, 27, -56, 56), B(4, 100, 23, 27, -56, 56)]);
    feat('asi', 'mand', 'fin_metch', [B(-100, 100, 27, 37, -56, 56)]);
    feat('asi', 'fin_metch', 'fin_pull', [-22, 22].map(z => B(-100, 100, 27, 37, z - 7.5, z + 7.5)));
    feat('ox', 'fin_sp', 'fin_spetch', [B(-100, 100, 37, 39, -56, 56), ...FZ.map(z => B(-100, 100, 27, 37, z - FW / 2, z + FW / 2))]);
    feat('ox', 'fin_spetch', 'fincut_etch', FZ.map(z => B(-100, 100, 27, 37, z - FW / 2, z + FW / 2)));
    feat('ox', 'fincut_etch', 'fin_etch', allFins(27, 37));
    feat('si', 'fin_etch', INF, FZ.flatMap(z => [[-98, -96], ...GX.map(x => [x - GW / 2 - SPW - 2, x + GW / 2 + SPW + 2]), [-6, -4], [4, 6], [96, 98]].map(([a, b]) => B(a, b, 0, 22, z - FW / 2, z + FW / 2))));
    feat('si', 'fin_etch', 'n_rec', allFins(0, 22, SDN));
    feat('si', 'n_rec', INF, allFins(0, 15, SDN));
    feat('si', 'fin_etch', 'p_rec', allFins(0, 22, SDP));
    feat('si', 'p_rec', INF, allFins(0, 15, SDP));
    feat('sin', 'fin_etch', 'fin_rev', allFins(22, 27));
    feat('ox', 'sti_fill', 'sti_cmp', [B(-100, 100, 0, 40, -56, 56)], { op: 0.55 });
    feat('ox', 'sti_cmp', 'fin_rev', [B(-100, 100, 0, 27, -56, 56)], { op: 0.55 });
    feat('ox', 'fin_rev', INF, [B(-100, 100, 0, 12, -56, 56)], { op: 0.75 });
    feat('poly', 'dpoly', 'g_etch', [B(-100, 100, 12, 44, -56, 56)], { op: 0.85 });
    feat('sin', 'ghm', 'g_etch', [B(-100, 100, 44, 48, -56, 56)]);
    feat('asi', 'g_metch', 'g_spetch', [B(-57, -35, 48, 56, -56, 56), B(35, 57, 48, 56, -56, 56)]);
    feat('ox', 'g_sp', 'g_spetch', [B(-100, 100, 56, 57, -56, 56), ...GX.map(x => B(x - GW / 2, x + GW / 2, 48, 56, -56, 56))], { op: 0.8 });
    feat('ox', 'g_spetch', 'g_etch', GX.map(x => B(x - GW / 2, x + GW / 2, 48, 56, -56, 56)));
    feat('poly', 'g_etch', 'dp_rm', gates(12, 44));
    feat('sin', 'g_etch', 'ild0_cmp', gates(44, 48));
    feat('sin', 'gsp_etch', INF, GX.flatMap(x => [B(x - GW / 2 - SPW, x - GW / 2, 12, 44, -48, 48), B(x + GW / 2, x + GW / 2 + SPW, 12, 44, -48, 48)]));
    const epi = (ranges) => FZ.flatMap(z => ranges.map(([a, b]) => ({ hex: true, x0: a, x1: b, r: 9.5, cy: 20, cz: z })));
    feat('epn', 'n_epi', INF, epi(SDN));
    feat('epp', 'p_epi', INF, epi(SDP));
    feat('ox', 'ild0', 'ild0_cmp', [B(-100, 100, 12, 52, -56, 56)], { op: 0.16 });
    feat('ox', 'ild0_cmp', INF, [B(-100, 100, 12, 44, -56, 56)], { op: 0.16 });
    feat('hk', 'hk', INF, gates(12, 38, 0.6), { op: 0.55 });
    feat('wf', 'wfm', 'mg', gates(13, 38, 0));
    feat('w', 'mg', 'g_rec', gates(13, 44, -0.5));
    feat('w', 'g_rec', INF, gates(13, 38, -0.5));
    feat('sin', 'sac', INF, gates(38, 44, 0.6));
    feat('ox', 'ild1', INF, [B(-100, 100, 44, 52, -56, 56)], { op: 0.16 });
    feat('co', 'tc_fill', INF, TC.map(x => B(x - 4, x + 4, 26, 52, -44, 44)));
    feat('w', 'gc_fill', INF, [-30, 30].map(x => B(x - 2.5, x + 2.5, 38, 52, -3, 3)));
    beol(feat, 52, {});
    return {
      PR: [['fin_ph', 'fin_metch', 37], ['fincut_ph', 's2', 39], ['nw_ph', 's3', 27], ['pw_ph', 's4', 27], ['g_ph', 'g_metch', 48], ['gcut_ph', 'gcut_etch', 48],
        ['nsd_ph', 'n_pre', 48], ['psd_ph', 'p_pre', 48], ['wfm_ph', 's6', 44], ['tc_ph', 's7', 52], ['gc_ph', 'gc_fill', 52], ['m1a_ph', 's8', 60], ['m1b_ph', 's9', 60],
        ['v1_ph', 'm2_ph', 72], ['m2_ph', 's10', 72], ['v2_ph', 'm3_ph', 84], ['m3_ph', 's11', 84], ['pad_ph', 'pad_etch', 92]],
      cam: [215, 185, 275], target: [0, 30, 0]
    };
  }

  // ================= GAA 나노시트 =================
  function buildGaa(feat) {
    const SZ = [-22, 22], SW = 18;                 // 시트 기둥 두 개 (폭 18)
    const SI = [[4, 8], [12, 16], [20, 24]], SG = [[0, 4], [8, 12], [16, 20]];
    const GX = [-62, -30, 30, 62], GW = 10, SPW = 3;
    const SDN = [[-96, -70], [-54, -38], [-22, -6]], SDP = [[6, 22], [38, 54], [70, 96]];
    const TC = [...SDN, ...SDP].map(([a, b]) => (a + b) / 2);
    const UNDER = GX.map(x => [x - GW / 2 - SPW, x + GW / 2 + SPW]);
    const rows = (ys, xs, pad) => SZ.flatMap(z => ys.flatMap(([y0, y1]) => xs.map(([a, b]) => B(a, b, y0, y1, z - SW / 2 - (pad || 0), z + SW / 2 + (pad || 0)))));
    const FULL = [[-98, 98]];
    const gates = (y0, y1, pad) => GX.map(x => B(x - GW / 2 - (pad || 0), x + GW / 2 + (pad || 0), y0, y1, -48, 48));
    feat('si', 0, 'nw_imp', [B(-100, 100, -30, -8, -56, 56)]);
    feat('pw', 'nw_imp', INF, [B(-100, 0, -30, -8, -56, 56)]);
    feat('nw', 'nw_imp', INF, [B(0, 100, -30, -8, -56, 56)]);
    feat('si', 0, 'fin_etch', [B(-100, 100, -8, 0, -56, 56)]);
    feat('si', 'fin_etch', INF, SZ.map(z => B(-98, 98, -8, 0, z - SW / 2, z + SW / 2)));
    // 적층
    feat('sige', 'sl_epi', 'fin_etch', SG.map(([a, b]) => B(-100, 100, a, b, -56, 56)));
    feat('si', 'sl_epi', 'fin_etch', SI.map(([a, b]) => B(-100, 100, a, b, -56, 56)));
    feat('sige', 'fin_etch', 'sd_rec', rows(SG, FULL));
    feat('si', 'fin_etch', 'sd_rec', rows(SI, FULL));
    feat('sige', 'sd_rec', 'is_rec', rows(SG, UNDER));
    feat('sige', 'is_rec', 'ch_rel', rows(SG, GX.map(x => [x - GW / 2, x + GW / 2])));
    feat('si', 'sd_rec', INF, rows(SI, UNDER));
    feat('sin', 'hm', 'fin_etch', [B(-100, 100, 24, 28, -56, 56)]);
    feat('sin', 'fin_etch', 'fin_rev', SZ.map(z => B(-98, 98, 24, 28, z - SW / 2, z + SW / 2)));
    feat('asi', 'mand', 'fin_metch', [B(-100, 100, 28, 38, -56, 56)]);
    feat('asi', 'fin_metch', 'fin_pull', [0].map(z => B(-100, 100, 28, 38, z - 13, z + 13)));
    feat('ox', 'fin_sp', 'fin_spetch', [B(-100, 100, 38, 40, -56, 56)], { op: 0.8 });
    feat('ox', 'fin_spetch', 'fin_etch', SZ.map(z => B(-100, 100, 28, 38, z - SW / 2, z + SW / 2)));
    // STI
    feat('ox', 'sti_fill', 'sti_cmp', [B(-100, 100, -8, 40, -56, 56)], { op: 0.5 });
    feat('ox', 'sti_cmp', 'fin_rev', [B(-100, 100, -8, 28, -56, 56)], { op: 0.5 });
    feat('ox', 'fin_rev', INF, [B(-100, 100, -8, 0, -56, 56)], { op: 0.75 });
    // Dummy Gate
    feat('poly', 'dpoly', 'g_etch', [B(-100, 100, 0, 46, -56, 56)], { op: 0.8 });
    feat('sin', 'ghm', 'g_etch', [B(-100, 100, 46, 50, -56, 56)]);
    feat('poly', 'g_etch', 'dp_rm', gates(0, 46), { op: 0.85 });
    feat('sin', 'g_etch', 'ild0_cmp', gates(46, 50));
    feat('sin', 'gsp_etch', INF, GX.flatMap(x => [B(x - GW / 2 - SPW, x - GW / 2, 24, 46, -48, 48), B(x + GW / 2, x + GW / 2 + SPW, 24, 46, -48, 48)]));
    // Inner Spacer: Gate Spacer 아래 SiGe 자리
    feat('sin', 'is_dep', INF, SZ.flatMap(z => SG.flatMap(([y0, y1]) => GX.flatMap(x => [B(x - GW / 2 - SPW, x - GW / 2, y0, y1, z - SW / 2, z + SW / 2), B(x + GW / 2, x + GW / 2 + SPW, y0, y1, z - SW / 2, z + SW / 2)]))));
    // S/D Epi
    const epi = (ranges) => SZ.flatMap(z => ranges.map(([a, b]) => ({ hex: true, x0: a, x1: b, r: 15, cy: 12, cz: z })));
    feat('epn', 'n_epi', INF, epi(SDN));
    feat('epp', 'p_epi', INF, epi(SDP));
    feat('ox', 'ild0', 'ild0_cmp', [B(-100, 100, 0, 54, -56, 56)], { op: 0.14 });
    feat('ox', 'ild0_cmp', INF, [B(-100, 100, 0, 46, -56, 56)], { op: 0.14 });
    // RMG: 시트 사이까지 high-k와 금속이 들어간다 (반투명으로 시트가 보이게)
    feat('hk', 'hk', INF, [...gates(0, 40, 0.6), ...SZ.flatMap(z => SI.flatMap(([y0, y1]) => GX.map(x => B(x - GW / 2, x + GW / 2, y0 - 0.8, y1 + 0.8, z - SW / 2 - 0.8, z + SW / 2 + 0.8))))], { op: 0.4 });
    feat('wf', 'wfm', 'mg', gates(0.5, 40, 0), { op: 0.45 });
    feat('w', 'mg', 'g_rec', gates(0.5, 46, -0.5), { op: 0.5 });
    feat('w', 'g_rec', INF, gates(0.5, 40, -0.5), { op: 0.5 });
    feat('sin', 'sac', INF, gates(40, 46, 0.6));
    feat('sin', 'gcut_fill', INF, [B(-66, -26, 0, 46, -2, 2), B(26, 66, 0, 46, -2, 2)]);
    feat('ox', 'ild1', INF, [B(-100, 100, 46, 54, -56, 56)], { op: 0.14 });
    feat('co', 'tc_fill', INF, TC.map(x => B(x - 4, x + 4, 22, 54, -44, 44)));
    feat('w', 'gc_fill', INF, [-30, 30].map(x => B(x - 2.5, x + 2.5, 40, 54, -36, -30)));
    beol(feat, 54, {});
    return {
      PR: [['fin_ph', 'fin_metch', 38], ['nw_ph', 's2', 28], ['pw_ph', 's3', 28], ['g_ph', 'g_etch', 50], ['nsd_ph', 's5', 50], ['psd_ph', 's6', 50], ['wfm_ph', 's7', 46],
        ['gcut_ph', 'gcut_etch', 46], ['tc_ph', 's8', 54], ['gc_ph', 'gc_fill', 54], ['m1_ph', 's9', 62], ['v1_ph', 'v1_etch', 74], ['m2_ph', 's10', 74], ['v2_ph', 'v2_etch', 86], ['m3_ph', 's11', 86], ['pad_ph', 'pad_etch', 94]],
      cam: [190, 150, 240], target: [0, 18, 0]
    };
  }

  // ================= 28nm 평면 =================
  function buildPlanar(feat) {
    const PG = [-50, 50], GW = 14, SPW = 5;
    const ACTZ = [-34, 34];
    const SDN = [[-96, -57 - SPW], [-43 + SPW, -6]], SDP = [[6, 43 - SPW], [57 + SPW, 96]];
    const TC = [-80, -22, 22, 80];
    const act = (y0, y1, xs) => (xs || [[-98, -4], [4, 98]]).map(([a, b]) => B(a, b, y0, y1, ACTZ[0], ACTZ[1]));
    const gates = (y0, y1, pad) => PG.map(x => B(x - GW / 2 - (pad || 0), x + GW / 2 + (pad || 0), y0, y1, -50, 50));
    feat('si', 0, 'nw_imp', [B(-100, 100, -30, 0, -56, 56)]);
    feat('pw', 'nw_imp', INF, [B(-100, 0, -30, 0, -56, 56)]);
    feat('nw', 'nw_imp', INF, [B(0, 100, -30, 0, -56, 56)]);
    // STI: Active 바깥을 Oxide로 채운다
    const STI = [B(-100, 100, -16, 0.4, -56, ACTZ[0]), B(-100, 100, -16, 0.4, ACTZ[1], 56), B(-4, 4, -16, 0.4, ACTZ[0], ACTZ[1]), B(-100, -98, -16, 0.4, ACTZ[0], ACTZ[1]), B(98, 100, -16, 0.4, ACTZ[0], ACTZ[1])];
    feat('ox', 'sti_fill', INF, STI, { op: 0.85 });
    feat('ox', 'padox', 'hm_rm', [B(-100, 100, 0, 0.8, -56, 56)]);
    feat('sin', 'hm', 'sti_etch', [B(-100, 100, 0.8, 4, -56, 56)]);
    feat('sin', 'sti_etch', 'hm_rm', act(0.8, 4));
    feat('ox', 'sti_fill', 'sti_cmp', [B(-100, 100, 0, 10, -56, 56)], { op: 0.5 });
    // 주입: 실리콘 표면 바로 아래를 물들인다
    feat('ndop', 'nldd_imp', INF, act(-3, 0.25, [[-98, -57], [-43, -4]]), { op: 0.45 });
    feat('pdop', 'pldd_imp', INF, act(-3, 0.25, [[4, 43], [57, 98]]), { op: 0.45 });
    feat('ndop', 'nsd_imp', INF, act(-8, 0.3, SDN), { op: 0.85 });
    feat('pdop', 'psd_imp', INF, act(-8, 0.3, SDP), { op: 0.85 });
    // Gate
    feat('sion', 'gox', 'g_etch', act(0, 0.8), {});
    feat('sion', 'g_etch', INF, PG.map(x => B(x - GW / 2, x + GW / 2, 0, 0.8, ACTZ[0], ACTZ[1])));
    feat('poly', 'poly', 'g_etch', [B(-100, 100, 0.8, 18, -56, 56)], { op: 0.85 });
    feat('poly', 'g_etch', INF, gates(0.8, 18));
    feat('sin', 'sp_dep', 'sp_etch', [B(-100, 100, 0.4, 3, -56, 56), ...gates(0.8, 20, SPW)], { op: 0.55 });
    feat('sin', 'sp_etch', INF, PG.flatMap(x => [B(x - GW / 2 - SPW, x - GW / 2, 0.8, 16, -50, 50), B(x + GW / 2, x + GW / 2 + SPW, 0.8, 16, -50, 50)]));
    feat('nisi', 'sal_ann', INF, [...act(0.3, 1.2, [...SDN, ...SDP]), ...gates(18, 19.2)]);
    feat('sin', 'cesl', INF, [B(-100, 100, 1.2, 2.4, -56, 56), ...gates(19.2, 21, SPW + 1)], { op: 0.35 });
    feat('ox', 'ild0', 'ild0_cmp', [B(-100, 100, 2.4, 34, -56, 56)], { op: 0.14 });
    feat('ox', 'ild0_cmp', INF, [B(-100, 100, 2.4, 28, -56, 56)], { op: 0.14 });
    feat('w', 'ct_fill', INF, TC.map(x => B(x - 3, x + 3, 1.2, 28, -20, 20)));
    const top = beol(feat, 28, { noM3: true });
    return {
      PR: [['sti_ph', 'sti_etch', 4], ['nw_ph', 's2', 4], ['pw_ph', 's3', 4], ['g_ph', 'g_etch', 18], ['nldd_ph', 's5', 18], ['pldd_ph', 's6', 18], ['nsd_ph', 's7', 20],
        ['psd_ph', 's8', 20], ['ct_ph', 'ct_etch', 28], ['m1_ph', 'm1_etch', 36], ['v1_ph', 'v1_etch', 48], ['m2_ph', 'm2_etch', 48], ['pad_ph', 'pad_etch', top + 8]],
      cam: [200, 150, 250], target: [0, 10, 0]
    };
  }
  const BUILD = { finfet: buildFinfet, gaa: buildGaa, planar: buildPlanar };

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
    renderer.domElement.addEventListener('pointerdown', () => (controls.autoRotate = false));
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaab4be, 0.9));
    const d = new THREE.DirectionalLight(0xffffff, 0.55); d.position.set(150, 300, 120); scene.add(d);

    const models = {};
    let cur = null, lastKey = '';
    function buildModel(tech) {
      const group = new THREE.Group();
      const feats = [];
      const no = F.TECHS[tech].no;
      const K = k => { if (typeof k === 'number') return k; if (!no[k]) throw new Error(`device3d ${tech}: 알 수 없는 Step ${k}`); return no[k]; };
      function feat(col, from, to, boxes, opt) {
        opt = opt || {};
        const op = opt.op === undefined ? 1 : opt.op;
        const m = new THREE.MeshLambertMaterial({ color: COL[col], transparent: true, opacity: op, depthWrite: !(op < 1) });
        const meshes = boxes.map(b => {
          let geo;
          if (b.hex) geo = new THREE.CylinderGeometry(b.r, b.r, b.x1 - b.x0, 4);
          else geo = new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
          const mesh = new THREE.Mesh(geo, m);
          if (b.hex) { mesh.rotation.z = Math.PI / 2; mesh.position.set((b.x0 + b.x1) / 2, b.cy, b.cz); mesh.scale.set(1, 1, 0.8); }
          else mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
          if (!(op < 1)) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 })));
          group.add(mesh);
          return mesh;
        });
        if (op > 0) feats.push({ col, from: K(from), to: K(to), meshes, mat: m, op });
      }
      const info = BUILD[tech](feat);
      info.PR.forEach(([a, b, y]) => feat('pr', a, b, [B(-100, 100, y, y + 4, -56, 56)], { op: 0.35 }));
      group.visible = false;
      scene.add(group);
      return { group, feats, cam: info.cam, target: info.target };
    }
    function setTech(tech) {
      if (cur && cur.tech === tech) return;
      if (cur) cur.model.group.visible = false;
      const model = models[tech] || (models[tech] = buildModel(tech));
      model.group.visible = true;
      cur = { tech, model };
      camera.position.set(...model.cam); controls.target.set(...model.target); controls.update();
      lastKey = '';
    }
    setTech('finfet');

    function set(done, procNo, prog) {
      const used = new Set();
      cur.model.feats.forEach(f => {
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
    return { set, setTech, resize, render, controls };
  }
  F.Device3D = { make };
  F.FinFET3D = F.Device3D;
})(window.FAB);
