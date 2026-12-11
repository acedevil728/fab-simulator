/* Wafer 단면: 공정 기술마다 따로 정의한다.
   FinFET — Fin 방향 단면(NMOS 2 Gate + PMOS 2 Gate)과 Gate 방향 단면(Fin 4개)
   GAA    — 나노시트 방향 단면(Si/SiGe 적층, Inner Spacer, 시트를 감싸는 Gate)과 Gate 방향 단면(시트 3장 × 2)
   Planar — 채널 방향 단면(NMOS·PMOS 1개씩, LDD·Spacer·실리사이드)과 Gate 폭 방향 단면
   각 층은 [재료, 생기는 Step, 사라지는 Step, 사각형들]이고 그리는 순서 = 뒤 → 앞이다. */
(function (F) {
  const W = 1000, H = 430;
  const BG = '#FBFCFD';
  const INF = 1e9;

  const M = {
    si: { c: '#AEB8C2', n: '실리콘' },
    sige: { c: '#C9A3C2', n: 'SiGe (희생층)' },
    ox: { c: '#E6E0CC', n: 'Oxide' },
    sin: { c: '#7FA9B3', n: '질화막 SiN' },
    asi: { c: '#C9B37E', n: 'a-Si Mandrel' },
    poly: { c: '#C47F4E', n: 'Poly' },
    pr: { c: 'rgba(227,170,20,.72)', n: 'PR', solid: '#E3AA14' },
    nw: { c: 'rgba(78,124,208,.20)', n: 'N-well', solid: '#B9CBEF' },
    pw: { c: 'rgba(210,88,138,.18)', n: 'P-well', solid: '#F0C3D5' },
    nldd: { c: 'rgba(60,100,210,.30)', n: 'NLDD (As)', solid: '#A9BDEA' },
    pldd: { c: 'rgba(200,70,140,.28)', n: 'PLDD (BF₂)', solid: '#EDB5CE' },
    ndop: { c: 'rgba(60,100,210,.55)', n: 'N+ S/D (As)', solid: '#7D98DD' },
    pdop: { c: 'rgba(200,70,140,.50)', n: 'P+ S/D (B)', solid: '#DA8DB1' },
    epn: { c: '#6F8FD6', n: 'SiP Epi (NMOS S/D)' },
    epp: { c: '#D48AA8', n: 'SiGe Epi (PMOS S/D)' },
    hk: { c: '#2E8B57', n: 'HfO₂ high-k' },
    sion: { c: '#5FA67A', n: 'SiON Gate Oxide' },
    wfp: { c: '#A0785A', n: 'TiN 일함수' },
    wfn: { c: '#7C6CB0', n: 'TiAl 일함수' },
    w: { c: '#69778A', n: '텅스텐' },
    nisi: { c: '#4A4038', n: 'NiSi 실리사이드' },
    nipt: { c: '#8F8A86', n: 'NiPt (미반응)' },
    co: { c: '#4F6A9A', n: '코발트 Contact' },
    tin: { c: '#9C8A6A', n: 'Barrier' },
    lowk: { c: '#D9E7D3', n: 'low-k' },
    sicn: { c: '#5E8F96', n: 'SiCN Cap' },
    cu: { c: '#CF7A3C', n: '구리' },
    pas: { c: '#C3CED6', n: '보호막' },
    void: { c: BG, n: null }
  };

  const span = (arr, y, h) => arr.map(([a, b]) => [a, y, b - a, h]);
  const at = (xs, w, y, h) => xs.map(x => [x - w / 2, y, w, h]);
  const lines = (cs, w, y, h) => cs.map(x => [x - w / 2, y, w, h]);

  // ================= FinFET / GAA 공통 기하 (Gate 4개) =================
  const CUT = [[0, 40], [480, 520], [960, 1000]];
  const FINS = [[40, 480], [520, 960]];
  const GX = [150, 310, 630, 790], GW = 36;
  const GATES = GX.map(x => [x, x + GW]);
  const SDN = [[40, 138], [198, 298], [358, 480]], SDP = [[520, 618], [678, 778], [838, 960]];
  const SDC = [...SDN, ...SDP].map(([a, b]) => (a + b) / 2);
  const M1 = [89, 248, 328, 419, 569, 648, 728, 899];
  const M1A = M1.filter((_, i) => i % 2 === 0), M1B = M1.filter((_, i) => i % 2 === 1);
  const GC = [328, 648];
  const V1 = [89, 248, 728], M2 = [[60, 120], [220, 760]];
  const V2 = [90, 490], M3 = [[60, 180], [430, 570]];
  const sideL = GX.map(x => [x - 12, 218, 12, 82]), sideR = GX.map(x => [x + GW, 218, 12, 82]);

  // 공통: 층간 절연막, RMG 윗부분, Contact, M2·M3 (FinFET과 GAA가 같은 높이를 쓴다)
  const BEOL_BACK = [
    ['ox', 'ild0', 'ild0_cmp', [[0, 200, 1000, 100]]],
    ['ox', 'ild0_cmp', INF, [[0, 218, 1000, 82]]],
    ['ox', 'ild0', INF, span(CUT, 300, 52)],
    ['ox', 'ild1', INF, [[0, 190, 1000, 28]]],
    ['lowk', 'imd1', INF, [[0, 160, 1000, 30]]],
    ['lowk', 'imd2', INF, [[0, 110, 1000, 47]]],
    ['sicn', 'imd2', INF, [[0, 157, 1000, 3]]],
    ['lowk', 'imd3', INF, [[0, 60, 1000, 47]]],
    ['sicn', 'imd3', INF, [[0, 107, 1000, 3]]],
    ['pas', 'pass', INF, [[0, 30, 1000, 30]]]
  ];
  const DUMMY_GATE = [
    ['ox', 'dox', 'g_etch', span(FINS, 296, 4)],
    ['ox', 'g_etch', 'dox_rm', span(GATES, 296, 4)],
    ['poly', 'dpoly', 'g_etch', [[0, 230, 1000, 66], ...span(CUT, 296, 56)]],
    ['poly', 'g_etch', 'dp_rm', span(GATES, 230, 66)],
    ['sin', 'ghm', 'g_etch', [[0, 218, 1000, 12]]],
    ['sin', 'g_etch', 'ild0_cmp', span(GATES, 218, 12)],
    ['sin', 'gsp', 'gsp_etch', [[0, 286, 1000, 10], ...GX.map(x => [x - 12, 206, GW + 24, 90])]],
    ['sin', 'gsp_etch', INF, [...sideL, ...sideR]]
  ];
  const GATE_TOP = [
    ['w', 'mg', INF, GX.map(x => [x + 7, 218, GW - 14, 73])],
    ['w', 'mg', 'mg_cmp', [[0, 206, 1000, 12]]],
    ['void', 'g_rec', 'sac', span(GATES, 218, 18)],
    ['sin', 'sac', INF, span(GATES, 218, 18)],
    ['sin', 'sac', 'sac_cmp', [[0, 206, 1000, 12]]],
    ['void', 'tc_etch', 'tc_bar', at(SDC, 50, 190, 92)],
    ['tin', 'tc_bar', INF, at(SDC, 50, 190, 92)],
    ['co', 'tc_fill', INF, at(SDC, 44, 190, 89)],
    ['co', 'tc_fill', 'tc_cmp', [[0, 180, 1000, 10]]],
    ['void', 'gc_etch', 'gc_fill', at(GC, 20, 190, 46)],
    ['w', 'gc_fill', INF, at(GC, 20, 190, 46)],
    ['w', 'gc_fill', 'gc_cmp', [[0, 180, 1000, 10]]]
  ];
  const UPPER = [
    ['void', 'v1_etch', 'm2_bar', at(V1, 20, 135, 25)],
    ['void', 'm2_etch', 'm2_bar', span(M2, 110, 25)],
    ['tin', 'm2_bar', INF, [...at(V1, 20, 135, 25), ...span(M2, 110, 25)]],
    ['tin', 'm2_bar', 'm2_cmp', [[0, 107, 1000, 3]]],
    ['cu', 'm2_ecp', INF, [...at(V1, 14, 135, 22), ...M2.map(([a, b]) => [a + 3, 110, b - a - 6, 25])]],
    ['cu', 'm2_ecp', 'm2_cmp', [[0, 95, 1000, 12]]],
    ['void', 'v2_etch', 'm3_bar', at(V2, 20, 85, 25)],
    ['void', 'm3_etch', 'm3_bar', span(M3, 60, 25)],
    ['tin', 'm3_bar', INF, [...at(V2, 20, 85, 25), ...span(M3, 60, 25)]],
    ['tin', 'm3_bar', 'm3_cmp', [[0, 57, 1000, 3]]],
    ['cu', 'm3_ecp', INF, [...at(V2, 14, 85, 22), ...M3.map(([a, b]) => [a + 3, 60, b - a - 6, 25])]],
    ['cu', 'm3_ecp', 'm3_cmp', [[0, 45, 1000, 12]]],
    ['void', 'pad_etch', INF, [[455, 30, 90, 30]]]
  ];
  const UPPER_PR = [
    ['v1_ph', 'm2_ph', 92, 18, V1.map(x => [x - 10, x + 10]), true],
    ['m2_ph', 's10', 92, 18, M2],
    ['v2_ph', 'm3_ph', 42, 18, V2.map(x => [x - 10, x + 10])],
    ['m3_ph', 's11', 42, 18, M3],
    ['pad_ph', 'pad_etch', 12, 18, [[455, 545]]]
  ];
  const FIN_TOP = done => ge => {
    if (ge('pass')) return 30; if (ge('imd3')) return 60; if (ge('imd2')) return 110; if (ge('imd1')) return 160;
    if (ge('ild1')) return 190; if (ge('ild0')) return 200; if (ge('ghm')) return 218; if (ge('dpoly')) return 230;
    if (ge('sti_fill')) return 240; if (ge('mand')) return 252; return 280;
  };

  // ================= FinFET =================
  const epi = ([a, b]) => ({ poly: [[a, 336], [b, 336], [b, 294], [b - 14, 280], [a + 14, 280], [a, 294]] });
  const FINFET = {
    labels: ['NMOS Fin (SiP S/D)', 'PMOS Fin (SiGe S/D)'],
    inset: 'Gate 방향 단면 (Fin 4개)',
    RAW: [
      ...BEOL_BACK,
      ['si', 0, INF, [[0, 300, 1000, 130]]],
      ['nw', 'nw_imp', INF, [[500, 300, 500, 110]]],
      ['pw', 'pw_imp', INF, [[0, 300, 500, 110]]],
      ['void', 'fin_etch', 'sti_fill', span(CUT, 300, 110)],
      ['ox', 'sti_fill', 'sti_cmp', [[0, 240, 1000, 40]]],
      ['ox', 'sti_fill', 'fin_rev', span(CUT, 280, 130)],
      ['ox', 'fin_rev', INF, span(CUT, 352, 58)],
      ['ox', 'padox', 'fincut_etch', [[0, 296, 1000, 4]]],
      ['ox', 'fincut_etch', 'fin_rev', span(FINS, 296, 4)],
      ['sin', 'hm', 'fincut_etch', [[0, 280, 1000, 16]]],
      ['sin', 'fincut_etch', 'fin_rev', span(FINS, 280, 16)],
      ['asi', 'mand', 'fin_metch', [[0, 252, 1000, 28]]],
      ['ox', 'fin_sp', 'fin_spetch', [[0, 268, 1000, 12]]],
      ['ox', 'fin_spetch', 'fincut_etch', [[0, 262, 1000, 18]]],
      ['ox', 'fincut_etch', 'fin_etch', span(FINS, 262, 18)],
      ...DUMMY_GATE,
      ['asi', 'g_metch', 'g_spetch', [[186, 200, 124, 18], [666, 200, 124, 18]]],
      ['ox', 'g_sp', 'g_spetch', [[0, 214, 1000, 4], ...span(GATES, 200, 18)]],
      ['ox', 'g_spetch', 'g_etch', span(GATES, 200, 18)],
      ['void', 'n_rec', 'n_epi', span(SDN, 296, 40)],
      ['void', 'p_rec', 'p_epi', span(SDP, 296, 40)],
      ['epn', 'n_epi', INF, SDN.map(epi)],
      ['epp', 'p_epi', INF, SDP.map(epi)],
      ['sin', 'cesl', INF, [...span(SDN, 276, 4), ...span(SDP, 276, 4), ...span(CUT, 348, 4)]],
      ['void', 'dp_rm', 'hk', span(GATES, 218, 78)],
      ['void', 'dox_rm', 'hk', span(GATES, 296, 4)],
      ['hk', 'hk', INF, [...span(GATES, 297, 3), ...GX.map(x => [x, 218, 3, 82]), ...GX.map(x => [x + GW - 3, 218, 3, 82])]],
      ['wfp', 'wfm', INF, [...GX.map(x => [x + 3, 291, GW - 6, 6]), ...GX.map(x => [x + 3, 218, 4, 76]), ...GX.map(x => [x + GW - 7, 218, 4, 76])]],
      ['wfn', 'wfm_etch', INF, [...GX.slice(0, 2).map(x => [x + 3, 291, GW - 6, 6]), ...GX.slice(0, 2).map(x => [x + 3, 218, 4, 76]), ...GX.slice(0, 2).map(x => [x + GW - 7, 218, 4, 76])]],
      ...GATE_TOP,
      ['void', 'm1a_etch', 'm1_bar', lines(M1A, 44, 160, 30)],
      ['void', 'm1b_etch', 'm1_bar', lines(M1B, 44, 160, 30)],
      ['tin', 'm1_bar', INF, lines(M1, 44, 160, 30)],
      ['tin', 'm1_bar', 'm1_cmp', [[0, 157, 1000, 3]]],
      ['cu', 'm1_ecp', INF, lines(M1, 38, 160, 27)],
      ['cu', 'm1_ecp', 'm1_cmp', [[0, 145, 1000, 12]]],
      ...UPPER
    ],
    PRR: [
      ['fin_ph', 'fin_metch', 234, 18, []],
      ['fincut_ph', 's2', 234, 18, CUT],
      ['nw_ph', 's3', 262, 18, [[500, 1000]]],
      ['pw_ph', 's4', 262, 18, [[0, 500]]],
      ['g_ph', 'g_metch', 182, 18, [[0, 186], [310, 666], [790, 1000]]],
      ['gcut_ph', 'gcut_etch', 182, 18, [[480, 520]], true],
      ['nsd_ph', 'n_pre', 190, 40, [[0, 500]]],
      ['psd_ph', 'p_pre', 190, 40, [[500, 1000]]],
      ['wfm_ph', 's6', 196, 22, [[0, 500]]],
      ['tc_ph', 's7', 172, 18, SDC.map(x => [x - 25, x + 25]), true],
      ['gc_ph', 'gc_fill', 172, 18, GC.map(x => [x - 10, x + 10]), true],
      ['m1a_ph', 's8', 142, 18, M1A.map(x => [x - 22, x + 22])],
      ['m1b_ph', 's9', 142, 18, M1B.map(x => [x - 22, x + 22])],
      ...UPPER_PR
    ],
    IMP: { nw_imp: [[500, 1000]], pw_imp: [[0, 500]] },
    IN: (() => {
      const MAN = [[52, 90], [192, 230]];
      const FX = [[40, 52], [90, 102], [180, 192], [230, 242]];
      return [
        ['si', 0, 'fin_etch', [[0, 60, 300, 140]]],
        ['si', 'fin_etch', INF, [[0, 150, 300, 50]]],
        ['ox', 'padox', 'fin_etch', [[0, 56, 300, 4]]],
        ['sin', 'hm', 'fin_etch', [[0, 46, 300, 10]]],
        ['asi', 'mand', 'fin_metch', [[0, 30, 300, 16]]],
        ['asi', 'fin_metch', 'fin_pull', span(MAN, 30, 16)],
        ['ox', 'fin_sp', 'fin_spetch', [[0, 26, 300, 4], ...FX.map(([a, b]) => [a, 26, b - a, 20])]],
        ['ox', 'fin_spetch', 'fin_etch', span(FX, 30, 16)],
        ['ox', 'sti_fill', 'sti_cmp', [[0, 30, 300, 120]]],
        ['ox', 'sti_cmp', 'fin_rev', [[0, 46, 300, 104]]],
        ['ox', 'fin_rev', INF, [[0, 108, 300, 42]]],
        ['poly', 'dpoly', 'dp_rm', [[0, 20, 300, 88]]],
        ['w', 'mg', INF, [[0, 36, 300, 72]]],
        ['w', 'mg', 'g_rec', [[0, 20, 300, 16]]],
        ['sin', 'sac', INF, [[0, 20, 300, 16]]],
        ['wfn', 'wfm', INF, FX.map(([a, b]) => [a - 6, 54, b - a + 12, 60])],
        ['hk', 'hk', INF, FX.map(([a, b]) => [a - 3, 57, b - a + 6, 56])],
        ['sin', 'fin_etch', 'fin_rev', span(FX, 46, 10)],
        ['si', 'fin_etch', INF, span(FX, 60, 90)],
        ['w', 'gc_fill', INF, [[140, 0, 20, 20]]]
      ];
    })(),
    PRI: [['fin_ph', 'fin_metch', 14, 16, [[0, 52], [90, 192], [230, 300]]]],
    top: FIN_TOP
  };

  // ================= GAA 나노시트 =================
  // 적층: y 300~348, 위에서부터 Si / SiGe 를 8씩 세 쌍. 아래 실리콘은 348부터.
  const SI_Y = [300, 316, 332], SG_Y = [308, 324, 340];
  const STACK = [...FINS];
  // Gate+Spacer 아래에 남는 적층 구간, 그중 Gate 바로 아래
  const UNDER = GX.map(x => [x - 12, x + GW + 12]);
  const NOTCH = GX.flatMap(x => SG_Y.flatMap(y => [[x - 12, y, 6, 8], [x + GW + 6, y, 6, 8]]));
  const GAP = GX.flatMap(x => SG_Y.map(y => [x - 6, y, GW + 12, 8]));
  const epiG = ([a, b]) => ({ poly: [[a, 348], [b, 348], [b, 290], [b - 14, 276], [a + 14, 276], [a, 290]] });
  const GAA = {
    labels: ['NMOS 나노시트 (SiP S/D)', 'PMOS 나노시트 (SiGe S/D)'],
    inset: 'Gate 방향 단면 (나노시트 3장 × 2)',
    RAW: [
      ...BEOL_BACK,
      ['si', 0, INF, [[0, 300, 1000, 130]]],
      ['si', 'sl_epi', INF, []],
      ['nw', 'nw_imp', INF, [[500, 348, 500, 62]]],
      ['pw', 'pw_imp', INF, [[0, 348, 500, 62]]],
      // 적층 (S/D 자리는 sd_rec에서, Gate 자리 SiGe는 ch_rel에서 사라진다)
      ['sige', 'sl_epi', 'fin_etch', SG_Y.map(y => [0, y, 1000, 8])],
      ['sige', 'fin_etch', 'sd_rec', SG_Y.flatMap(y => span(STACK, y, 8))],
      ['sige', 'sd_rec', 'is_rec', SG_Y.flatMap(y => span(UNDER, y, 8))],
      ['sige', 'is_rec', 'ch_rel', SG_Y.flatMap(y => GX.map(x => [x - 6, y, GW + 12, 8]))],
      ['void', 'fin_etch', 'sti_fill', span(CUT, 300, 110)],
      ['ox', 'sti_fill', 'sti_cmp', [[0, 240, 1000, 40]]],
      ['ox', 'sti_fill', 'fin_rev', span(CUT, 280, 130)],
      ['ox', 'fin_rev', INF, span(CUT, 352, 58)],
      ['sin', 'hm', 'fin_etch', [[0, 284, 1000, 16]]],
      ['sin', 'fin_etch', 'fin_rev', span(FINS, 284, 16)],
      ['asi', 'mand', 'fin_metch', [[0, 256, 1000, 28]]],
      ['ox', 'fin_sp', 'fin_spetch', [[0, 272, 1000, 12]]],
      ['ox', 'fin_spetch', 'fin_etch', [[0, 266, 1000, 18]]],
      ...DUMMY_GATE,
      // S/D 자리 적층 제거 → Inner Spacer → Epi
      ['void', 'sd_rec', 'n_epi', span(SDN.map(([a, b]) => [a === 40 ? 40 : a, b]), 296, 52)],
      ['void', 'sd_rec', 'p_epi', span(SDP, 296, 52)],
      ['void', 'is_rec', 'is_dep', NOTCH],
      ['sin', 'is_dep', 'is_etch', [...span(SDN, 344, 4), ...span(SDP, 344, 4), ...GX.flatMap(x => [[x - 16, 296, 4, 52], [x + GW + 12, 296, 4, 52]])]],
      ['sin', 'is_dep', INF, NOTCH],
      ['epn', 'n_epi', INF, SDN.map(epiG)],
      ['epp', 'p_epi', INF, SDP.map(epiG)],
      ['sin', 'cesl', INF, [...span(SDN, 272, 4), ...span(SDP, 272, 4), ...span(CUT, 348, 4)]],
      // RMG: 더미 제거 → 채널 해방(SiGe 제거) → high-k·일함수 금속이 시트 사이까지
      ['void', 'dp_rm', 'hk', span(GATES, 218, 78)],
      ['void', 'dox_rm', 'hk', span(GATES, 296, 4)],
      ['void', 'ch_rel', 'hk', GAP],
      ['hk', 'hk', INF, [...span(GATES, 297, 3), ...GX.map(x => [x, 218, 3, 82]), ...GX.map(x => [x + GW - 3, 218, 3, 82]), ...GAP]],
      ['wfp', 'wfm', INF, [...GX.map(x => [x + 3, 291, GW - 6, 6]), ...GX.map(x => [x + 3, 218, 4, 76]), ...GX.map(x => [x + GW - 7, 218, 4, 76]), ...GAP.map(([x, y, w, h]) => [x + 1, y + 1.5, w - 2, h - 3])]],
      ['wfn', 'wfm_etch', INF, [...GX.slice(0, 2).map(x => [x + 3, 291, GW - 6, 6]), ...GX.slice(0, 2).map(x => [x + 3, 218, 4, 76]), ...GX.slice(0, 2).map(x => [x + GW - 7, 218, 4, 76]), ...GAP.filter(([x]) => x < 500).map(([x, y, w, h]) => [x + 1, y + 1.5, w - 2, h - 3])]],
      // Si 시트 (맨 앞에 그려야 금속에 가리지 않는다)
      ['si', 'sl_epi', 'fin_etch', SI_Y.map(y => [0, y, 1000, 8])],
      ['si', 'fin_etch', 'sd_rec', SI_Y.flatMap(y => span(STACK, y, 8))],
      ['si', 'sd_rec', INF, SI_Y.flatMap(y => span(UNDER, y, 8))],
      ...GATE_TOP,
      ['void', 'm1_etch', 'm1_bar', lines(M1, 44, 160, 30)],
      ['tin', 'm1_bar', INF, lines(M1, 44, 160, 30)],
      ['tin', 'm1_bar', 'm1_cmp', [[0, 157, 1000, 3]]],
      ['cu', 'm1_ecp', INF, lines(M1, 38, 160, 27)],
      ['cu', 'm1_ecp', 'm1_cmp', [[0, 145, 1000, 12]]],
      ...UPPER
    ],
    PRR: [
      ['fin_ph', 'fin_metch', 238, 18, []],
      ['nw_ph', 's2', 282, 18, [[500, 1000]]],
      ['pw_ph', 's3', 282, 18, [[0, 500]]],
      ['g_ph', 'g_etch', 200, 18, [[0, 150], [186, 310], [346, 630], [666, 790], [826, 1000]], true],
      ['nsd_ph', 's5', 190, 40, [[0, 500]]],
      ['psd_ph', 's6', 190, 40, [[500, 1000]]],
      ['wfm_ph', 's7', 196, 22, [[0, 500]]],
      ['tc_ph', 's8', 172, 18, SDC.map(x => [x - 25, x + 25]), true],
      ['gc_ph', 'gc_fill', 172, 18, GC.map(x => [x - 10, x + 10]), true],
      ['m1_ph', 's9', 142, 18, M1.map(x => [x - 22, x + 22]), true],
      ...UPPER_PR
    ],
    IMP: { nw_imp: [[500, 1000]], pw_imp: [[0, 500]] },
    IN: (() => {
      const SX = [[55, 115], [185, 245]];
      const RS = [60, 76, 92], RG = [68, 84, 100];
      return [
        ['si', 0, INF, [[0, 108, 300, 92]]],
        ['sige', 'sl_epi', 'fin_etch', RG.map(y => [0, y, 300, 8])],
        ['sige', 'fin_etch', 'ch_rel', RG.flatMap(y => span(SX, y, 8))],
        ['void', 'fin_etch', 'sti_fill', [[0, 60, 55, 88], [115, 60, 70, 88], [245, 60, 55, 88]]],
        ['sin', 'hm', 'fin_etch', [[0, 50, 300, 10]]],
        ['sin', 'fin_etch', 'fin_rev', span(SX, 50, 10)],
        ['ox', 'sti_fill', 'sti_cmp', [[0, 30, 300, 118]]],
        ['ox', 'sti_cmp', 'fin_rev', [[0, 50, 300, 98]]],
        ['ox', 'fin_rev', INF, [[0, 108, 300, 40]]],
        ['si', 'fin_etch', INF, span(SX, 108, 40)],
        ['poly', 'dpoly', 'dp_rm', [[0, 20, 300, 88]]],
        ['w', 'mg', INF, [[0, 36, 300, 72]]],
        ['w', 'mg', 'g_rec', [[0, 20, 300, 16]]],
        ['sin', 'sac', INF, [[0, 20, 300, 16]]],
        ['wfn', 'wfm', INF, [[0, 52, 300, 56]]],
        ['hk', 'hk', INF, RS.flatMap(y => SX.map(([a, b]) => [a - 3, y - 3, b - a + 6, 14]))],
        ['si', 'sl_epi', 'fin_etch', RS.map(y => [0, y, 300, 8])],
        ['si', 'fin_etch', INF, RS.flatMap(y => span(SX, y, 8))],
        ['void', 'gcut_etch', 'gcut_fill', [[144, 20, 12, 88]]],
        ['sin', 'gcut_fill', INF, [[144, 20, 12, 88]]],
        ['w', 'gc_fill', INF, [[60, 0, 20, 20]]]
      ];
    })(),
    PRI: [['fin_ph', 'fin_metch', 18, 16, [[0, 55], [115, 185], [245, 300]]], ['gcut_ph', 'gcut_etch', 4, 16, [[144, 156]], true]],
    top: done => ge => {
      if (ge('pass')) return 30; if (ge('imd3')) return 60; if (ge('imd2')) return 110; if (ge('imd1')) return 160;
      if (ge('ild1')) return 190; if (ge('ild0')) return 200; if (ge('ghm')) return 218; if (ge('dpoly')) return 230;
      if (ge('sti_fill')) return 240; if (ge('mand')) return 256; return 284;
    }
  };

  // ================= 28nm 평면 CMOS =================
  const PCUT = [[0, 60], [470, 530], [940, 1000]];
  const ACT = [[60, 470], [530, 940]];
  const PG = [[225, 275], [725, 775]];
  const PSDN = [[60, 213], [287, 470]], PSDP = [[530, 713], [787, 940]];
  const PSDC = [136, 378, 621, 863];
  const PV1 = [136, 863], PM2 = [[90, 460], [540, 910]];
  const PLANAR = {
    labels: ['NMOS (N+ S/D)', 'PMOS (P+ S/D)'],
    inset: 'Gate 폭 방향 단면 (Active 1개)',
    RAW: [
      ['ox', 'ild0', 'ild0_cmp', [[0, 200, 1000, 96]]],
      ['ox', 'ild0_cmp', INF, [[0, 220, 1000, 76]]],
      ['lowk', 'imd1', INF, [[0, 190, 1000, 30]]],
      ['lowk', 'imd2', INF, [[0, 140, 1000, 47]]],
      ['sicn', 'imd2', INF, [[0, 187, 1000, 3]]],
      ['pas', 'pass', INF, [[0, 110, 1000, 30]]],
      ['si', 0, INF, [[0, 300, 1000, 130]]],
      ['pw', 'pw_imp', INF, [[0, 300, 500, 110]]],
      ['nw', 'nw_imp', INF, [[500, 300, 500, 110]]],
      ['nldd', 'nldd_imp', INF, span([[60, 225], [275, 470]], 300, 9)],
      ['pldd', 'pldd_imp', INF, span([[530, 725], [775, 940]], 300, 9)],
      ['ndop', 'nsd_imp', INF, span(PSDN, 300, 30)],
      ['pdop', 'psd_imp', INF, span(PSDP, 300, 30)],
      // STI
      ['void', 'sti_etch', 'sti_fill', span(PCUT, 300, 80)],
      ['ox', 'sti_fill', 'sti_cmp', [[0, 250, 1000, 34], ...span(PCUT, 284, 96)]],
      ['ox', 'sti_cmp', 'hm_rm', span(PCUT, 284, 96)],
      ['ox', 'hm_rm', INF, span(PCUT, 294, 86)],
      ['ox', 'padox', 'sti_etch', [[0, 296, 1000, 4]]],
      ['ox', 'sti_etch', 'hm_rm', span(ACT, 296, 4)],
      ['sin', 'hm', 'sti_etch', [[0, 284, 1000, 12]]],
      ['sin', 'sti_etch', 'hm_rm', span(ACT, 284, 12)],
      // Gate: SiON + Poly
      ['sion', 'gox', 'g_etch', span(ACT, 297, 3)],
      ['sion', 'g_etch', INF, span(PG, 297, 3)],
      ['poly', 'poly', 'g_etch', [[0, 240, 1000, 57]]],
      ['poly', 'g_etch', INF, span(PG, 240, 57)],
      // Spacer
      ['sin', 'sp_dep', 'sp_etch', [[0, 288, 1000, 9], ...PG.map(([a, b]) => [a - 12, 230, b - a + 24, 67])]],
      ['sin', 'sp_etch', INF, PG.flatMap(([a, b]) => [[a - 12, 246, 12, 51], [b, 246, 12, 51]])],
      // 실리사이드
      ['nipt', 'sal_dep', 'sal_strip', [[0, 290, 1000, 6], ...PG.map(([a, b]) => [a - 14, 232, b - a + 28, 8])]],
      ['nisi', 'sal_ann', INF, [...span([...PSDN, ...PSDP], 296, 5), ...span(PG, 236, 5)]],
      ['sin', 'cesl', INF, [...span([...PSDN, ...PSDP], 290, 6), ...PG.map(([a, b]) => [a - 16, 228, b - a + 32, 8])]],
      // Contact (W)
      ['void', 'ct_etch', 'ct_bar', at(PSDC, 30, 220, 76)],
      ['tin', 'ct_bar', INF, at(PSDC, 30, 220, 76)],
      ['w', 'ct_fill', INF, at(PSDC, 24, 220, 74)],
      ['w', 'ct_fill', 'ct_cmp', [[0, 212, 1000, 8]]],
      // M1 (단일 노광), V1/M2
      ['void', 'm1_etch', 'm1_bar', lines(PSDC, 60, 190, 30)],
      ['tin', 'm1_bar', INF, lines(PSDC, 60, 190, 30)],
      ['tin', 'm1_bar', 'm1_cmp', [[0, 187, 1000, 3]]],
      ['cu', 'm1_ecp', INF, lines(PSDC, 54, 190, 27)],
      ['cu', 'm1_ecp', 'm1_cmp', [[0, 175, 1000, 12]]],
      ['void', 'v1_etch', 'm2_bar', at(PV1, 20, 165, 22)],
      ['void', 'm2_etch', 'm2_bar', span(PM2, 140, 25)],
      ['tin', 'm2_bar', INF, [...at(PV1, 20, 165, 22), ...span(PM2, 140, 25)]],
      ['tin', 'm2_bar', 'm2_cmp', [[0, 137, 1000, 3]]],
      ['cu', 'm2_ecp', INF, [...at(PV1, 14, 165, 20), ...PM2.map(([a, b]) => [a + 3, 140, b - a - 6, 23])]],
      ['cu', 'm2_ecp', 'm2_cmp', [[0, 125, 1000, 12]]],
      ['void', 'pad_etch', INF, [[455, 110, 90, 30]]]
    ],
    PRR: [
      ['sti_ph', 'sti_etch', 266, 18, PCUT],
      ['nw_ph', 's2', 278, 18, [[500, 1000]]],
      ['pw_ph', 's3', 278, 18, [[0, 500]]],
      ['g_ph', 'g_etch', 222, 18, [[0, 225], [275, 725], [775, 1000]]],
      ['nldd_ph', 's5', 214, 26, [[0, 500]]],
      ['pldd_ph', 's6', 214, 26, [[500, 1000]]],
      ['nsd_ph', 's7', 210, 30, [[0, 500]]],
      ['psd_ph', 's8', 210, 30, [[500, 1000]]],
      ['ct_ph', 'ct_etch', 202, 18, PSDC.map(x => [x - 15, x + 15])],
      ['m1_ph', 'm1_etch', 172, 18, PSDC.map(x => [x - 30, x + 30])],
      ['v1_ph', 'v1_etch', 122, 18, PV1.map(x => [x - 10, x + 10])],
      ['m2_ph', 'm2_etch', 122, 18, PM2],
      ['pad_ph', 'pad_etch', 92, 18, [[455, 545]]]
    ],
    IMP: { nw_imp: [[500, 1000]], pw_imp: [[0, 500]], nldd_imp: [[0, 500]], pldd_imp: [[500, 1000]], nsd_imp: [[0, 500]], psd_imp: [[500, 1000]] },
    IN: [
      ['si', 0, INF, [[0, 60, 300, 140]]],
      ['pw', 'pw_imp', INF, [[0, 60, 300, 100]]],
      ['void', 'sti_etch', 'sti_fill', [[0, 60, 40, 80], [260, 60, 40, 80]]],
      ['ox', 'sti_fill', 'sti_cmp', [[0, 30, 300, 26], [0, 56, 40, 84], [260, 56, 40, 84]]],
      ['ox', 'sti_cmp', INF, [[0, 54, 40, 86], [260, 54, 40, 86]]],
      ['ox', 'padox', 'hm_rm', [[40, 56, 220, 4]]],
      ['sin', 'hm', 'hm_rm', [[40, 44, 220, 12]]],
      ['sion', 'gox', INF, [[40, 57, 220, 3]]],
      ['poly', 'poly', INF, [[0, 20, 300, 37]]],
      ['nisi', 'sal_ann', INF, [[0, 15, 300, 5]]],
      ['sin', 'cesl', INF, [[0, 9, 300, 6]]],
      ['w', 'ct_fill', INF, [[20, 0, 18, 9]]]
    ],
    PRI: [['sti_ph', 'sti_etch', 26, 18, [[0, 40], [260, 300]]], ['g_ph', 'g_etch', 2, 18, []]],
    top: done => ge => {
      if (ge('pass')) return 110; if (ge('imd2')) return 140; if (ge('imd1')) return 190; if (ge('ild0_cmp')) return 220;
      if (ge('ild0')) return 200; if (ge('poly')) return 240; if (ge('hm') && !ge('hm_rm')) return 284; return 296;
    }
  };

  // 단계 이름 → 그 공정 기술의 Step 번호로 바꿔 둔다
  function compile(tech, def) {
    const no = F.TECHS[tech].no;
    const K = k => {
      if (typeof k === 'number') return k;
      if (!no[k]) throw new Error(`xsection ${tech}: 알 수 없는 Step ${k}`);
      return no[k];
    };
    const ge = done => k => done >= K(k);
    return {
      labels: def.labels, inset: def.inset, IMP: def.IMP,
      FE: def.RAW.map(([m, a, b, r]) => ({ m, from: K(a), to: K(b), r })),
      PR: def.PRR.map(([a, b, y, h, open, euv]) => ({ from: K(a), to: K(b), y, h, open, euv })),
      IN: def.IN.map(([m, a, b, r]) => ({ m, from: K(a), to: K(b), r })),
      PRI: def.PRI.map(([a, b, y, h, open]) => ({ from: K(a), to: K(b), y, h, open })),
      top: done => def.top(done)(ge(done))
    };
  }
  const SPECS = { finfet: compile('finfet', FINFET), gaa: compile('gaa', GAA), planar: compile('planar', PLANAR) };
  F.XS_SPECS = SPECS;

  const IW = 300, IH = 200;
  const Y_BOT = 415;
  // 캔버스마다 따로 그릴 수 있게 (메인 단면, 공정 흐름 화면)
  function makeXs(canvas, lgEl) {
    const ctx = canvas.getContext('2d');
    let view = { yTop: 200 };
    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, r.width * dpr); canvas.height = Math.max(1, r.height * dpr);
      view = { dpr, w: r.width, h: r.height, yTop: view.yTop || 200, lot: view.lot };
    }

    function alphaOf(f, done, procNo, prog) {
      let a = 0;
      if (done >= f.from && done < f.to) a = 1;
      if (procNo && procNo === f.from && done < f.from) a = prog;
      if (procNo && procNo === f.to && done >= f.from) a = 1 - prog;
      return a;
    }
    function paintRect(c, m, r) {
      c.fillStyle = M[m].c;
      if (r.poly) {
        c.beginPath(); r.poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
      } else c.fillRect(r[0], r[1], r[2], r[3]);
    }
    function paintPR(c, p, a, patterned, width) {
      c.globalAlpha = a;
      c.fillStyle = M.pr.c;
      if (!patterned || !p.open.length) c.fillRect(0, p.y, width, p.h);
      else {
        let x = 0;
        [...p.open].sort((u, v) => u[0] - v[0]).forEach(([a0, b0]) => { if (a0 > x) c.fillRect(x, p.y, a0 - x, p.h); x = Math.max(x, b0); });
        if (x < width) c.fillRect(x, p.y, width - x, p.h);
      }
    }

    function draw(lot, now) {
      const v = view;
      ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, v.w, v.h);
      if (!lot) return;
      const tech = F.techOf(lot), sp = SPECS[tech];
      const done = lot.xsNo;
      const st = F.curStep(lot);
      const procNo = lot.state === 'PROC' && st && st.no ? st.no : null;
      const tool = lot.state === 'PROC' ? lot.tool : null;
      const prog = tool && tool.phase === 'run' ? tool.progress : 0;
      const used = new Set();

      const target = Math.min(235, sp.top(done) - 52);
      if (v.lot !== lot.id + tech) { v.yTop = target; v.lot = lot.id + tech; }
      v.yTop += (target - v.yTop) * 0.08;
      // 캔버스가 세로로 길면 Gate 방향 단면을 아래에 둔다
      const stack = v.h > v.w * 0.55;
      const insetW = stack ? Math.min(v.w * 0.6, 340) : Math.min(v.w * 0.3, 230);
      const mainW = stack ? v.w : v.w - insetW - 16;
      const mainH = stack ? v.h * 0.6 : v.h;
      const s = Math.min((mainW - 16) / W, (mainH - 30) / (Y_BOT - v.yTop));
      const ox = 10, oy = 4 - v.yTop * s;
      ctx.setTransform(v.dpr * s, 0, 0, v.dpr * s, v.dpr * ox, v.dpr * oy);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, v.yTop, W, Y_BOT - v.yTop); ctx.clip();
      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

      sp.FE.forEach(f => {
        const a = alphaOf(f, done, procNo, prog);
        if (a <= 0) return;
        ctx.globalAlpha = a;
        f.r.forEach(r => paintRect(ctx, f.m, r));
        if (M[f.m].n && f.r.length) used.add(f.m);
      });
      ctx.globalAlpha = 1;
      sp.PR.forEach(p => {
        let a = 0, patterned = true;
        if (done >= p.from && done < p.to) a = 1;
        if (procNo === p.from && done < p.from) { a = Math.min(1, prog * 2.5); patterned = prog > 0.75; }
        if (procNo === p.to && done >= p.from) a = 1 - prog;
        if (a <= 0) return;
        paintPR(ctx, p, a, patterned, W);
        used.add('pr');
        if (procNo === p.from && prog > 0.45 && prog < 0.78) {
          ctx.globalAlpha = 0.5 * Math.sin((prog - 0.45) / 0.33 * Math.PI);
          ctx.fillStyle = p.euv ? '#C026D3' : '#7B5CE6';
          p.open.forEach(([a0, b0]) => ctx.fillRect(a0, 0, b0 - a0, p.y + p.h));
        }
        ctx.globalAlpha = 1;
      });
      effects(sp, st, tool, done, now);
      ctx.restore();
      ctx.fillStyle = '#5D6A77';
      ctx.font = '600 15px "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sp.labels[0], 260, Y_BOT + 16); ctx.fillText(sp.labels[1], 740, Y_BOT + 16);
      ctx.textAlign = 'left';

      // Gate 방향 단면
      const ix = stack ? 10 : v.w - insetW - 6, iy = stack ? mainH + 8 : 6, ih = stack ? Math.min(v.h - mainH - 14, insetW * IH / IW + 18) : Math.min(v.h - 34, insetW * IH / IW + 18);
      ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#D2D9DF'; ctx.lineWidth = 1;
      ctx.fillRect(ix, iy, insetW, ih); ctx.strokeRect(ix + 0.5, iy + 0.5, insetW - 1, ih - 1);
      ctx.fillStyle = '#5D6A77'; ctx.font = '500 10.5px "IBM Plex Sans KR", sans-serif';
      ctx.fillText(sp.inset, ix + 6, iy + 13);
      const is = Math.min((insetW - 12) / IW, (ih - 22) / IH);
      ctx.setTransform(v.dpr * is, 0, 0, v.dpr * is, v.dpr * (ix + 6), v.dpr * (iy + 18));
      ctx.fillStyle = BG; ctx.fillRect(0, 0, IW, IH);
      sp.IN.forEach(f => {
        const a = alphaOf(f, done, procNo, prog);
        if (a <= 0) return;
        ctx.globalAlpha = a;
        f.r.forEach(r => paintRect(ctx, f.m, r));
        if (M[f.m].n) used.add(f.m);
      });
      sp.PRI.forEach(p => {
        let a = 0;
        if (done >= p.from && done < p.to) a = 1;
        if (procNo === p.from && done < p.from) a = prog;
        if (a > 0) paintPR(ctx, p, a, true, IW);
      });
      ctx.globalAlpha = 1;

      const lg = lgEl;
      const key = [...used].join(',');
      if (lg.dataset.k !== key) {
        lg.dataset.k = key;
        lg.innerHTML = [...used].map(k => `<span><i style="background:${M[k].solid || M[k].c}"></i>${M[k].n}</span>`).join('');
      }
    }

    function effects(sp, st, tool, done, now) {
      if (!(tool && tool.phase === 'run' && st)) return;
      const g = st.group, t = now / 1000;
      if (g === 'IMP') {
        const opens = sp.IMP[st.raw] || [[0, W]];
        ctx.fillStyle = 'rgba(178,58,110,.8)';
        for (let i = 0; i < 60; i++) {
          const seed = (i * 97) % 1000;
          const [a0, b0] = opens[i % opens.length];
          ctx.fillRect(a0 + ((seed * 7.3) % (b0 - a0)), ((t * 260 + seed * 3) % 300), 2, 8);
        }
      } else if (g === 'ETC') {
        ctx.fillStyle = `rgba(107,79,160,${0.18 + 0.08 * Math.sin(t * 8)})`;
        ctx.fillRect(0, 0, W, 40);
        ctx.fillStyle = 'rgba(107,79,160,.6)';
        for (let i = 0; i < 40; i++) ctx.fillRect((i * 131 + t * 40) % W, 20 + ((t * 200 + i * 53) % 160), 2, 6);
      } else if (g === 'CVD' || g === 'MET' || g === 'DIF') {
        ctx.fillStyle = g === 'MET' ? 'rgba(154,106,42,.55)' : g === 'DIF' ? 'rgba(180,88,62,.25)' : 'rgba(30,127,134,.45)';
        if (g === 'DIF') ctx.fillRect(0, 0, W, H);
        else for (let i = 0; i < 50; i++) { ctx.beginPath(); ctx.arc((i * 211) % W, ((t * 120 + i * 37) % 200), 2.5, 0, Math.PI * 2); ctx.fill(); }
      } else if (g === 'CMP') {
        const y = sp.top(done) - 10;
        ctx.fillStyle = 'rgba(63,125,58,.35)'; ctx.fillRect(0, y - 14, W, 14);
        ctx.fillStyle = 'rgba(63,125,58,.7)';
        for (let x = -40; x < W; x += 40) ctx.fillRect(x + (t * 300) % 40, y - 14, 18, 3);
      } else if (g === 'CLN') {
        ctx.fillStyle = 'rgba(47,127,193,.16)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(47,127,193,.5)';
        for (let i = 0; i < 30; i++) { ctx.beginPath(); ctx.arc((i * 173 + Math.sin(t + i) * 20) % W, ((t * 90 + i * 41) % 220), 3, 0, Math.PI * 2); ctx.fill(); }
      } else if (g === 'MEA') {
        const x = (Math.sin(t * 1.6) * 0.5 + 0.5) * W;
        ctx.strokeStyle = 'rgba(31,79,216,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, sp.top(done)); ctx.stroke();
      }
    }

    return { resize, draw, canvas };
  }

  F.makeXs = makeXs;
  F.xs = makeXs(document.getElementById('xsec'), document.getElementById('xs-legend'));
  window.addEventListener('resize', F.xs.resize);
})(window.FAB);
