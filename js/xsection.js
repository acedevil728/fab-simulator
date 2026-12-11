/* Wafer 단면 (FinFET): Fin 방향 단면(NMOS 2Gate + PMOS 2Gate)과 Gate 방향 단면(Fin 4개) */
(function (F) {
  const W = 1000, H = 430;
  const BG = '#FBFCFD';
  const K = k => F.STEP_NO[k];
  const INF = 1e9;

  const M = {
    si: { c: '#AEB8C2', n: '실리콘 Fin' },
    ox: { c: '#E6E0CC', n: 'Oxide' },
    sin: { c: '#7FA9B3', n: '질화막 SiN' },
    asi: { c: '#C9B37E', n: 'a-Si Mandrel' },
    poly: { c: '#C47F4E', n: 'Dummy Poly' },
    pr: { c: 'rgba(227,170,20,.72)', n: 'PR', solid: '#E3AA14' },
    nw: { c: 'rgba(78,124,208,.20)', n: 'N-well', solid: '#B9CBEF' },
    pw: { c: 'rgba(210,88,138,.18)', n: 'P-well', solid: '#F0C3D5' },
    epn: { c: '#6F8FD6', n: 'SiP Epi (NMOS S/D)' },
    epp: { c: '#D48AA8', n: 'SiGe Epi (PMOS S/D)' },
    hk: { c: '#2E8B57', n: 'HfO₂ high-k' },
    wfp: { c: '#A0785A', n: 'TiN 일함수' },
    wfn: { c: '#7C6CB0', n: 'TiAl 일함수' },
    w: { c: '#69778A', n: '텅스텐' },
    co: { c: '#4F6A9A', n: '코발트 Contact' },
    tin: { c: '#9C8A6A', n: 'Barrier' },
    lowk: { c: '#D9E7D3', n: 'low-k' },
    sicn: { c: '#5E8F96', n: 'SiCN Cap' },
    cu: { c: '#CF7A3C', n: '구리' },
    pas: { c: '#C3CED6', n: '보호막' },
    void: { c: BG, n: null }
  };

  // ---- Fin 방향 단면 기하 ----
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
  const span = (arr, y, h) => arr.map(([a, b]) => [a, y, b - a, h]);
  const at = (xs, w, y, h) => xs.map(x => [x - w / 2, y, w, h]);
  const epi = ([a, b]) => ({ poly: [[a, 336], [b, 336], [b, 294], [b - 14, 280], [a + 14, 280], [a, 294]] });
  const sideL = GX.map(x => [x - 12, 218, 12, 82]), sideR = GX.map(x => [x + GW, 218, 12, 82]);
  const lines = (cs, w, y, h) => cs.map(x => [x - w / 2, y, w, h]);

  // [재료, 생기는 Step, 사라지는 Step, 사각형들] — 그리는 순서 = 뒤 → 앞
  const RAW = [
    // 층간 절연막 (뒤)
    ['ox', 'ild0', 'ild0_cmp', [[0, 200, 1000, 100]]],
    ['ox', 'ild0_cmp', INF, [[0, 218, 1000, 82]]],
    ['ox', 'ild0', INF, span(CUT, 300, 52)],
    ['ox', 'ild1', INF, [[0, 190, 1000, 28]]],
    ['lowk', 'imd1', INF, [[0, 160, 1000, 30]]],
    ['lowk', 'imd2', INF, [[0, 110, 1000, 47]]],
    ['sicn', 'imd2', INF, [[0, 157, 1000, 3]]],
    ['lowk', 'imd3', INF, [[0, 60, 1000, 47]]],
    ['sicn', 'imd3', INF, [[0, 107, 1000, 3]]],
    ['pas', 'pass', INF, [[0, 30, 1000, 30]]],
    // 기판 + Well
    ['si', 0, INF, [[0, 300, 1000, 130]]],
    ['nw', 'nw_imp', INF, [[500, 300, 500, 110]]],
    ['pw', 'pw_imp', INF, [[0, 300, 500, 110]]],
    // Fin 컷 / STI
    ['void', 'fin_etch', 'sti_fill', span(CUT, 300, 110)],
    ['ox', 'sti_fill', 'sti_cmp', [[0, 240, 1000, 40]]],
    ['ox', 'sti_fill', 'fin_rev', span(CUT, 280, 130)],
    ['ox', 'fin_rev', INF, span(CUT, 352, 58)],
    // 패드 / Hard Mask / Mandrel / SADP Spacer
    ['ox', 'padox', 'fincut_etch', [[0, 296, 1000, 4]]],
    ['ox', 'fincut_etch', 'fin_rev', span(FINS, 296, 4)],
    ['sin', 'hm', 'fincut_etch', [[0, 280, 1000, 16]]],
    ['sin', 'fincut_etch', 'fin_rev', span(FINS, 280, 16)],
    ['asi', 'mand', 'fin_metch', [[0, 252, 1000, 28]]],
    ['ox', 'fin_sp', 'fin_spetch', [[0, 268, 1000, 12]]],
    ['ox', 'fin_spetch', 'fincut_etch', [[0, 262, 1000, 18]]],
    ['ox', 'fincut_etch', 'fin_etch', span(FINS, 262, 18)],
    // Dummy Gate
    ['ox', 'dox', 'g_etch', span(FINS, 296, 4)],
    ['ox', 'g_etch', 'dox_rm', span(GATES, 296, 4)],
    ['poly', 'dpoly', 'g_etch', [[0, 230, 1000, 66], ...span(CUT, 296, 56)]],
    ['poly', 'g_etch', 'dp_rm', span(GATES, 230, 66)],
    ['sin', 'ghm', 'g_etch', [[0, 218, 1000, 12]]],
    ['sin', 'g_etch', 'ild0_cmp', span(GATES, 218, 12)],
    ['asi', 'g_metch', 'g_spetch', [[186, 200, 124, 18], [666, 200, 124, 18]]],
    ['ox', 'g_sp', 'g_spetch', [[0, 214, 1000, 4], ...span(GATES, 200, 18)]],
    ['ox', 'g_spetch', 'g_etch', span(GATES, 200, 18)],
    // Gate Spacer
    ['sin', 'gsp', 'gsp_etch', [[0, 286, 1000, 10], ...GX.map(x => [x - 12, 206, GW + 24, 90])]],
    ['sin', 'gsp_etch', INF, [...sideL, ...sideR]],
    // S/D Recess + Epi
    ['void', 'n_rec', 'n_epi', span(SDN, 296, 40)],
    ['void', 'p_rec', 'p_epi', span(SDP, 296, 40)],
    ['epn', 'n_epi', INF, SDN.map(epi)],
    ['epp', 'p_epi', INF, SDP.map(epi)],
    ['sin', 'cesl', INF, [...span(SDN, 276, 4), ...span(SDP, 276, 4), ...span(CUT, 348, 4)]],
    // RMG
    ['void', 'dp_rm', 'hk', span(GATES, 218, 78)],
    ['void', 'dox_rm', 'hk', span(GATES, 296, 4)],
    ['hk', 'hk', INF, [...span(GATES, 297, 3), ...GX.map(x => [x, 218, 3, 82]), ...GX.map(x => [x + GW - 3, 218, 3, 82])]],
    ['wfp', 'wfm', INF, [...GX.map(x => [x + 3, 291, GW - 6, 6]), ...GX.map(x => [x + 3, 218, 4, 76]), ...GX.map(x => [x + GW - 7, 218, 4, 76])]],
    ['wfn', 'wfm_etch', INF, [...GX.slice(0, 2).map(x => [x + 3, 291, GW - 6, 6]), ...GX.slice(0, 2).map(x => [x + 3, 218, 4, 76]), ...GX.slice(0, 2).map(x => [x + GW - 7, 218, 4, 76])]],
    ['w', 'mg', INF, GX.map(x => [x + 7, 218, GW - 14, 73])],
    ['w', 'mg', 'mg_cmp', [[0, 206, 1000, 12]]],
    ['void', 'g_rec', 'sac', span(GATES, 218, 18)],
    ['sin', 'sac', INF, span(GATES, 218, 18)],
    ['sin', 'sac', 'sac_cmp', [[0, 206, 1000, 12]]],
    // Trench Contact (Co)
    ['void', 'tc_etch', 'tc_bar', at(SDC, 50, 190, 92)],
    ['tin', 'tc_bar', INF, at(SDC, 50, 190, 92)],
    ['co', 'tc_fill', INF, at(SDC, 44, 190, 89)],
    ['co', 'tc_fill', 'tc_cmp', [[0, 180, 1000, 10]]],
    // Gate Contact (W)
    ['void', 'gc_etch', 'gc_fill', at(GC, 20, 190, 46)],
    ['w', 'gc_fill', INF, at(GC, 20, 190, 46)],
    ['w', 'gc_fill', 'gc_cmp', [[0, 180, 1000, 10]]],
    // M1 LELE
    ['void', 'm1a_etch', 'm1_bar', lines(M1A, 44, 160, 30)],
    ['void', 'm1b_etch', 'm1_bar', lines(M1B, 44, 160, 30)],
    ['tin', 'm1_bar', INF, lines(M1, 44, 160, 30)],
    ['tin', 'm1_bar', 'm1_cmp', [[0, 157, 1000, 3]]],
    ['cu', 'm1_ecp', INF, lines(M1, 38, 160, 27)],
    ['cu', 'm1_ecp', 'm1_cmp', [[0, 145, 1000, 12]]],
    // V1 / M2
    ['void', 'v1_etch', 'm2_bar', at(V1, 20, 135, 25)],
    ['void', 'm2_etch', 'm2_bar', span(M2, 110, 25)],
    ['tin', 'm2_bar', INF, [...at(V1, 20, 135, 25), ...span(M2, 110, 25)]],
    ['tin', 'm2_bar', 'm2_cmp', [[0, 107, 1000, 3]]],
    ['cu', 'm2_ecp', INF, [...at(V1, 14, 135, 22), ...M2.map(([a, b]) => [a + 3, 110, b - a - 6, 25])]],
    ['cu', 'm2_ecp', 'm2_cmp', [[0, 95, 1000, 12]]],
    // V2 / M3
    ['void', 'v2_etch', 'm3_bar', at(V2, 20, 85, 25)],
    ['void', 'm3_etch', 'm3_bar', span(M3, 60, 25)],
    ['tin', 'm3_bar', INF, [...at(V2, 20, 85, 25), ...span(M3, 60, 25)]],
    ['tin', 'm3_bar', 'm3_cmp', [[0, 57, 1000, 3]]],
    ['cu', 'm3_ecp', INF, [...at(V2, 14, 85, 22), ...M3.map(([a, b]) => [a + 3, 60, b - a - 6, 25])]],
    ['cu', 'm3_ecp', 'm3_cmp', [[0, 45, 1000, 12]]],
    ['void', 'pad_etch', INF, [[455, 30, 90, 30]]]
  ];
  const num = k => (typeof k === 'number' ? k : K(k));
  const FE = RAW.map(([m, a, b, r]) => ({ m, from: num(a), to: num(b), r }));

  // PR: (생기는 Step, 사라지는 Step, y, h, 열린 구간, EUV 여부)
  const PRR = [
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
    ['v1_ph', 'm2_ph', 92, 18, V1.map(x => [x - 10, x + 10]), true],
    ['m2_ph', 's10', 92, 18, M2],
    ['v2_ph', 'm3_ph', 42, 18, V2.map(x => [x - 10, x + 10])],
    ['m3_ph', 's11', 42, 18, M3],
    ['pad_ph', 'pad_etch', 12, 18, [[455, 545]]]
  ];
  const PR = PRR.map(([a, b, y, h, open, euv]) => ({ from: K(a), to: K(b), y, h, open, euv }));
  const IMP_OPEN = { nw_imp: [[500, 1000]], pw_imp: [[0, 500]] };

  // ---- Gate 방향 단면 (작은 창) ----
  const IW = 300, IH = 200;
  const MAN = [[52, 90], [192, 230]];
  const FIN_X = [[40, 52], [90, 102], [180, 192], [230, 242]];
  const IN = [
    ['si', 0, 'fin_etch', [[0, 60, 300, 140]]],
    ['si', 'fin_etch', INF, [[0, 150, 300, 50]]],
    ['ox', 'padox', 'fin_etch', [[0, 56, 300, 4]]],
    ['sin', 'hm', 'fin_etch', [[0, 46, 300, 10]]],
    ['asi', 'mand', 'fin_metch', [[0, 30, 300, 16]]],
    ['asi', 'fin_metch', 'fin_pull', span(MAN, 30, 16)],
    ['ox', 'fin_sp', 'fin_spetch', [[0, 26, 300, 4], ...FIN_X.map(([a, b]) => [a, 26, b - a, 20])]],
    ['ox', 'fin_spetch', 'fin_etch', span(FIN_X, 30, 16)],
    ['ox', 'sti_fill', 'sti_cmp', [[0, 30, 300, 120]]],
    ['ox', 'sti_cmp', 'fin_rev', [[0, 46, 300, 104]]],
    ['ox', 'fin_rev', INF, [[0, 108, 300, 42]]],
    ['poly', 'dpoly', 'dp_rm', [[0, 20, 300, 88]]],
    ['w', 'mg', INF, [[0, 36, 300, 72]]],
    ['w', 'mg', 'g_rec', [[0, 20, 300, 16]]],
    ['sin', 'sac', INF, [[0, 20, 300, 16]]],
    ['wfn', 'wfm', INF, FIN_X.map(([a, b]) => [a - 6, 54, b - a + 12, 60])],
    ['hk', 'hk', INF, FIN_X.map(([a, b]) => [a - 3, 57, b - a + 6, 56])],
    ['sin', 'fin_etch', 'fin_rev', span(FIN_X, 46, 10)],
    ['si', 'fin_etch', INF, span(FIN_X, 60, 90)],
    ['w', 'gc_fill', INF, [[140, 0, 20, 20]]]
  ].map(([m, a, b, r]) => ({ m, from: num(a), to: num(b), r }));
  const PRI = [['fin_ph', 'fin_metch', 14, 16, [[0, 52], [90, 192], [230, 300]]]].map(([a, b, y, h, open]) => ({ from: K(a), to: K(b), y, h, open }));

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
    const done = lot.xsNo;
    const st = F.curStep(lot);
    const procNo = lot.state === 'PROC' && st && st.no ? st.no : null;
    const tool = lot.state === 'PROC' ? lot.tool : null;
    const prog = tool && tool.phase === 'run' ? tool.progress : 0;
    const used = new Set();

    const target = Math.min(235, topSurface(done) - 52);
    if (v.lot !== lot.id) { v.yTop = target; v.lot = lot.id; }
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

    FE.forEach(f => {
      const a = alphaOf(f, done, procNo, prog);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      f.r.forEach(r => paintRect(ctx, f.m, r));
      if (M[f.m].n) used.add(f.m);
    });
    ctx.globalAlpha = 1;
    PR.forEach(p => {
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
    effects(st, tool, done, now);
    ctx.restore();
    ctx.fillStyle = '#5D6A77';
    ctx.font = '600 15px "IBM Plex Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NMOS Fin (SiP S/D)', 260, Y_BOT + 16); ctx.fillText('PMOS Fin (SiGe S/D)', 740, Y_BOT + 16);
    ctx.textAlign = 'left';

    // Gate 방향 단면
    const ix = stack ? 10 : v.w - insetW - 6, iy = stack ? mainH + 8 : 6, ih = stack ? Math.min(v.h - mainH - 14, insetW * IH / IW + 18) : Math.min(v.h - 34, insetW * IH / IW + 18);
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#D2D9DF'; ctx.lineWidth = 1;
    ctx.fillRect(ix, iy, insetW, ih); ctx.strokeRect(ix + 0.5, iy + 0.5, insetW - 1, ih - 1);
    ctx.fillStyle = '#5D6A77'; ctx.font = '500 10.5px "IBM Plex Sans KR", sans-serif';
    ctx.fillText('Gate 방향 단면 (Fin 4개)', ix + 6, iy + 13);
    const is = Math.min((insetW - 12) / IW, (ih - 22) / IH);
    ctx.setTransform(v.dpr * is, 0, 0, v.dpr * is, v.dpr * (ix + 6), v.dpr * (iy + 18));
    ctx.fillStyle = BG; ctx.fillRect(0, 0, IW, IH);
    IN.forEach(f => {
      const a = alphaOf(f, done, procNo, prog);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      f.r.forEach(r => paintRect(ctx, f.m, r));
      if (M[f.m].n) used.add(f.m);
    });
    PRI.forEach(p => {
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

  function effects(st, tool, done, now) {
    if (!(tool && tool.phase === 'run' && st)) return;
    const g = st.group, t = now / 1000;
    if (g === 'IMP') {
      const opens = IMP_OPEN[st.key] || [[0, W]];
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
      const y = topSurface(done) - 10;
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
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, topSurface(done)); ctx.stroke();
    }
  }

  return { resize, draw, canvas };
  }

  function topSurface(done) {
    const ge = k => done >= K(k);
    if (ge('pass')) return 30; if (ge('imd3')) return 60; if (ge('imd2')) return 110; if (ge('imd1')) return 160;
    if (ge('ild1')) return 190; if (ge('ild0')) return 200; if (ge('ghm')) return 218; if (ge('dpoly')) return 230;
    if (ge('sti_fill')) return 240; if (ge('mand')) return 252; return 280;
  }

  F.makeXs = makeXs;
  F.xs = makeXs(document.getElementById('xsec'), document.getElementById('xs-legend'));
  window.addEventListener('resize', F.xs.resize);
})(window.FAB);
