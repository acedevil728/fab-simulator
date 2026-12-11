/* Fab 평면도 렌더링 (캔버스) */
(function (F) {
  const L = F.L, S = F.S, G = F.GROUPS;
  const canvas = document.getElementById('fab');
  const ctx = canvas.getContext('2d');
  const R = { scale: 1, ox: 0, oy: 0, dpr: 1, hover: null, fit: 1, w: 1, h: 1,
    cam: { x: 800, y: 460, z: 1 }, camT: { x: 800, y: 460, z: 1 }, zMax: 6, follow: false, lastNow: 0 };
  F.R = R;

  const COL = {
    floor: '#E4E9ED', bay: '#F1F4F6', rail: '#8E9BA8', railBay: '#A5B0BB', ink: '#1E2A36', muted: '#5D6A77',
    tool: '#FFFFFF', foup: '#44596C', hot: '#D62839', hold: '#E26A1B', sel: '#1F4FD8',
    PRD: '#2EA05A', SBY: '#E3AE00', SDT: '#2F6FE0', UDT: '#E03131', ENG: '#8E59C9', veh: '#FBFCFD', mon: '#0F9D8A'
  };
  F.COL = COL;
  const FONT = '"IBM Plex Sans KR", "Malgun Gothic", sans-serif';

  function resize() {
    const r = canvas.getBoundingClientRect();
    R.dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(r.width * R.dpr));
    canvas.height = Math.max(1, Math.round(r.height * R.dpr));
    R.w = r.width; R.h = r.height;
    const pad = 10;
    R.fit = Math.min((r.width - pad * 2) / L.W, (r.height - pad * 2) / L.H);
    // 최대 확대: 화면의 짧은 변에 약 130 유닛(= FOUP 10여 개 폭)이 보이는 정도
    R.zMax = Math.max(2, (Math.min(r.width, r.height) / 130) / R.fit);
    // 좁은 화면에서는 처음에 조금 확대해서 시작 (전체 보기 버튼으로 되돌림)
    if (!R._sized) { R._sized = true; if (r.width < 700) { R.cam.z = R.camT.z = Math.min(R.zMax, 1.9); R.cam.x = R.camT.x = 560; R.cam.y = R.camT.y = 460; } }
    applyCam();
    buildMini();
  }
  function applyCam() {
    R.scale = R.fit * R.cam.z;
    R.ox = R.w / 2 - R.cam.x * R.scale;
    R.oy = R.h / 2 - R.cam.y * R.scale;
  }
  // 카메라가 Fab 밖으로 너무 나가지 않게
  function clampCam(c) {
    c.z = Math.max(1, Math.min(R.zMax, c.z));
    const s = R.fit * c.z;
    const hw = R.w / 2 / s, hh = R.h / 2 / s;
    c.x = hw * 2 >= L.W ? L.W / 2 : Math.max(hw, Math.min(L.W - hw, c.x));
    c.y = hh * 2 >= L.H ? L.H / 2 : Math.max(hh, Math.min(L.H - hh, c.y));
    return c;
  }
  function viewRect() {
    return { x0: -R.ox / R.scale, y0: -R.oy / R.scale, x1: (R.w - R.ox) / R.scale, y1: (R.h - R.oy) / R.scale };
  }
  const inView = (v, x, y, w, h) => x + w >= v.x0 && x <= v.x1 && y + h >= v.y0 && y <= v.y1;

  function setT(c) {
    c.setTransform(R.dpr * R.scale, 0, 0, R.dpr * R.scale, R.dpr * R.ox, R.dpr * R.oy);
  }

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  F.rr = rr;

  // 고정 요소 (매 프레임 현재 카메라로 그림)
  function drawStatic(c, v, mini) {
    const lab = mini ? 1 : Math.max(0.45, 1 / Math.sqrt(R.cam.z));

    // 클린룸 외곽
    c.fillStyle = '#EEF2F4';
    rr(c, 0, 0, L.W, L.H, 10); c.fill();
    c.strokeStyle = '#C9D1D8'; c.lineWidth = 1.2; c.stroke();

    // 베이 바닥
    L.bays.forEach(b => {
      const g = G[b.group];
      c.fillStyle = g.floor;
      rr(c, b.x + 2, b.y, b.w - 4, b.h, 6); c.fill();
      if (b.group === 'PHO') { // 옐로룸
        c.strokeStyle = '#E2B93A'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.stroke(); c.setLineDash([]);
      }
      // 베이 이름
      c.fillStyle = g.color;
      c.font = `700 ${15 * lab}px ${FONT}`;
      c.textBaseline = 'middle';
      const ly = b.top ? b.y + 14 : b.y + b.h - 14;
      const phoN = b.group === 'PHO' ? (L.bays.filter(x => x.group === 'PHO').indexOf(b) + 1) : '';
      c.fillText(g.name + (phoN ? ' ' + phoN : '') + (b.extra ? ' + ' + G[b.extra].name : ''), b.x + 10, ly);
      c.font = `500 ${10.5 * lab}px ${FONT}`;
      c.fillStyle = COL.muted;
      c.textAlign = 'right';
      if (!b.extra) c.fillText(g.sub, b.x + b.w - 10, ly);
      c.textAlign = 'left';
    });

    // 스파인 바닥 표시
    c.fillStyle = '#E8EDF0';
    c.fillRect(L.X0 - 8, L.SPINE_TOP - 8, L.X1 - L.X0 + 16, L.SPINE_BOT - L.SPINE_TOP + 16);
    c.fillStyle = COL.muted;
    c.font = `500 11px ${FONT}`;
    c.textAlign = 'center';
    c.fillText('인터베이 스파인 (OHT 단방향 루프)', (L.X0 + L.X1) / 2, (L.SPINE_TOP + L.SPINE_BOT) / 2 + 1);
    c.textAlign = 'left';

    // 장비
    L.tools.forEach(t => {
      if (v && !inView(v, t.x, t.y, t.w, t.h)) return;
      const g = G[t.group];
      c.fillStyle = COL.tool;
      rr(c, t.x, t.y, t.w, t.h, 3); c.fill();
      c.strokeStyle = '#B7C1CA'; c.lineWidth = 1; c.stroke();
      // 그룹 색 띠 (레일 반대쪽)
      c.fillStyle = g.color;
      const sx = t.left ? t.x : t.x + t.w - 5;
      rr(c, sx, t.y, 5, t.h, 2); c.fill();
      drawGlyph(c, t);
      c.fillStyle = COL.ink;
      c.font = `600 ${mini || R.scale < 1.3 ? 10 : 13 / R.scale}px ${FONT}`;
      c.fillText(t.id, t.left ? t.x + 9 : t.x + 5, t.y + (R.scale > 3.2 && !mini ? 7 : 11));
    });

    // Stocker
    L.stockers.forEach(s => {
      if (v && !inView(v, s.x, s.y, s.w, s.h)) return;
      c.fillStyle = '#FFFFFF';
      rr(c, s.x, s.y, s.w, s.h, 4); c.fill();
      c.strokeStyle = '#9AA6B1'; c.lineWidth = 1; c.stroke();
      c.strokeStyle = '#E1E6EA'; c.lineWidth = 0.8;
      const cols = s.kind === 'bay' ? 3 : 2, rows = s.kind === 'bay' ? 14 : 11;
      for (let i = 0; i < cols * rows; i++) {
        const p = F.stockerSlot(s, i);
        c.strokeRect(p.x - 6, p.y - 6, 12, 12);
      }
      c.fillStyle = COL.muted;
      c.font = `600 9.5px ${FONT}`;
      c.textAlign = 'center';
      if (s.kind === 'bay') c.fillText('Stocker', s.x + s.w / 2, s.y + s.h - 9);
      else {
        c.fillStyle = COL.ink; c.font = `700 11px ${FONT}`;
        c.fillText(s.label, s.x + s.w / 2, s.y + 14);
      }
      c.textAlign = 'left';
    });

    // 레일
    L.edges.forEach(e => {
      const A = L.nodes[e.from], B = L.nodes[e.to];
      c.strokeStyle = e.kind === 'bay' ? COL.railBay : COL.rail;
      c.lineWidth = e.kind === 'bay' ? 3 : 4;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
      c.strokeStyle = '#F4F6F8'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
      // 방향 표시
      if (e.len > 70) {
        const n = Math.floor(e.len / 120) || 1;
        for (let k = 1; k <= n; k++) {
          const s = (e.len * k) / (n + 1);
          const px = A.x + e.dx * s, py = A.y + e.dy * s;
          c.fillStyle = e.kind === 'bay' ? '#93A0AC' : '#7C8996';
          c.beginPath();
          c.moveTo(px + e.dx * 5, py + e.dy * 5);
          c.lineTo(px - e.dx * 3 - e.dy * 4, py - e.dy * 3 + e.dx * 4);
          c.lineTo(px - e.dx * 3 + e.dy * 4, py - e.dy * 3 - e.dx * 4);
          c.closePath(); c.fill();
        }
      }
    });

    // Load Port
    L.ports.forEach(p => {
      if (v && !inView(v, p.x - 8, p.y - 8, 16, 16)) return;
      c.fillStyle = '#FFFFFF';
      c.strokeStyle = '#7F8C98';
      c.lineWidth = 1;
      c.fillRect(p.x - 7, p.y - 7, 14, 14);
      c.strokeRect(p.x - 7, p.y - 7, 14, 14);
      if (R.scale > 2.4 && !mini) {
        c.fillStyle = COL.muted; c.font = `500 3.4px ${FONT}`;
        c.fillText(p.id.split('-').pop(), p.x + 8, p.y + 6);
      }
    });
  }

  // 미니맵용 축소 정적 이미지
  let miniImg = null;
  const mini = document.getElementById('minimap');
  const mctx = mini ? mini.getContext('2d') : null;
  function buildMini() {
    if (!mini) return;
    // 미니맵은 숨겨진 상태에서도 만들어지므로 CSS 크기(210×122)를 직접 쓴다
    const dpr = window.devicePixelRatio || 1;
    mini.width = Math.round(210 * dpr); mini.height = Math.round(122 * dpr);
    miniImg = document.createElement('canvas');
    miniImg.width = mini.width; miniImg.height = mini.height;
    const c = miniImg.getContext('2d');
    const ms = Math.min(mini.width / L.W, mini.height / L.H);
    c.fillStyle = COL.floor; c.fillRect(0, 0, mini.width, mini.height);
    c.setTransform(ms, 0, 0, ms, (mini.width - L.W * ms) / 2, (mini.height - L.H * ms) / 2);
    drawStatic(c, null, true);
    mini._s = ms; mini._ox = (mini.width - L.W * ms) / 2; mini._oy = (mini.height - L.H * ms) / 2; mini._dpr = dpr;
  }
  function drawMini() {
    if (!mini || !miniImg) return;
    const show = R.cam.z > 1.05;
    mini.parentElement.classList.toggle('on', show);
    if (!show) return;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.drawImage(miniImg, 0, 0);
    mctx.setTransform(mini._s, 0, 0, mini._s, mini._ox, mini._oy);
    S.vehicles.forEach(v => {
      const p = L.pointOn(v.edge, v.pos);
      mctx.fillStyle = v.carrying ? '#44596C' : '#9AA6B1';
      mctx.fillRect(p.x - 8, p.y - 8, 16, 16);
    });
    const sl = F.selected && F.lotById(F.selected);
    const lp = sl && F.lotPos(sl);
    if (lp) { mctx.fillStyle = COL.sel; mctx.beginPath(); mctx.arc(lp.x, lp.y, 16, 0, Math.PI * 2); mctx.fill(); }
    const v = viewRect();
    mctx.strokeStyle = COL.sel; mctx.lineWidth = 2 / mini._s * mini._dpr;
    mctx.strokeRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  }
  if (mini) {
    const jump = ev => {
      const r = mini.getBoundingClientRect();
      const k = mini.width / Math.max(1, r.width);
      const x = ((ev.clientX - r.left) * k - mini._ox) / mini._s;
      const y = ((ev.clientY - r.top) * k - mini._oy) / mini._s;
      R.follow = false; syncFollowBtn();
      R.camT.x = x; R.camT.y = y; clampCam(R.camT);
    };
    let md = false;
    mini.addEventListener('mousedown', e => { md = true; jump(e); e.preventDefault(); });
    window.addEventListener('mousemove', e => { if (md) jump(e); });
    window.addEventListener('mouseup', () => { md = false; });
  }

  // 장비 종류별 간단한 평면 기호
  function drawGlyph(c, t) {
    const cx = t.left ? t.x + 40 : t.x + 32, cy = t.y + 38;
    c.strokeStyle = '#C3CBD3'; c.fillStyle = '#EEF1F4'; c.lineWidth = 1;
    switch (t.group) {
      case 'DIF': // 세로 튜브 2개
        [-9, 9].forEach(dx => { c.beginPath(); c.arc(cx + dx, cy, 8, 0, Math.PI * 2); c.fill(); c.stroke(); });
        break;
      case 'PHO': // Track + Scanner
        c.fillRect(cx - 24, cy - 14, 20, 28); c.strokeRect(cx - 24, cy - 14, 20, 28);
        c.fillRect(cx, cy - 16, 24, 32); c.strokeRect(cx, cy - 16, 24, 32);
        c.beginPath(); c.arc(cx + 12, cy, 7, 0, Math.PI * 2); c.stroke();
        break;
      case 'ETC': case 'CVD': case 'MET': // 클러스터 툴: 트랜스퍼 Chamber + 프로세스 Chamber
        c.beginPath(); c.arc(cx, cy, 9, 0, Math.PI * 2); c.fill(); c.stroke();
        for (let k = 0; k < 4; k++) {
          const a = -Math.PI / 2 + k * Math.PI / 2 + Math.PI / 4;
          c.beginPath(); c.arc(cx + Math.cos(a) * 17, cy + Math.sin(a) * 15, 7, 0, Math.PI * 2); c.fill(); c.stroke();
        }
        break;
      case 'CMP': // Polish 패드
        [-11, 11].forEach(dx => { c.beginPath(); c.arc(cx + dx, cy, 10, 0, Math.PI * 2); c.fill(); c.stroke(); });
        break;
      case 'CLN': // 습식 배스
        for (let k = 0; k < 4; k++) { c.fillRect(cx - 22 + k * 11, cy - 12, 9, 24); c.strokeRect(cx - 22 + k * 11, cy - 12, 9, 24); }
        break;
      case 'IMP': // 빔라인
        c.beginPath(); c.moveTo(cx - 22, cy + 8); c.lineTo(cx, cy + 8); c.lineTo(cx + 14, cy - 8); c.stroke();
        c.beginPath(); c.arc(cx + 16, cy - 10, 7, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillRect(cx - 28, cy + 2, 10, 12); c.strokeRect(cx - 28, cy + 2, 10, 12);
        break;
      case 'MEA':
        c.fillRect(cx - 14, cy - 12, 28, 24); c.strokeRect(cx - 14, cy - 12, 28, 24);
        c.beginPath(); c.arc(cx, cy, 6, 0, Math.PI * 2); c.stroke();
        break;
    }
  }

  function lotColor(lot) {
    if (lot.empty) return '#FFFFFF';
    if (lot.monitor) return COL.mon;
    if (lot.hold) return COL.hold;
    if (lot.prio === 'hot') return COL.hot;
    return COL.foup;
  }
  F.lotColor = lotColor;

  function drawFoup(c, x, y, lot, s, label) {
    s = s || 1;
    const w = 11 * s;
    c.fillStyle = lotColor(lot);
    rr(c, x - w / 2, y - w / 2, w, w, 2 * s); c.fill();
    if (lot.empty) {
      c.strokeStyle = '#7F8C98'; c.lineWidth = 0.9; c.setLineDash([1.5, 1.2]); c.stroke(); c.setLineDash([]);
      if (R.scale > 2.6) { c.fillStyle = COL.muted; c.font = `500 3px ${FONT}`; c.textAlign = 'center'; c.fillText('빈', x, y + 1); c.textAlign = 'left'; }
      return;
    }
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.fillRect(x - w / 2 + 2 * s, y - w / 2 + 2 * s, w - 4 * s, 2 * s);
    if (R.scale > 2.6) {
      // 확대 시: FOUP 앞면의 Wafer 슬롯
      c.fillStyle = 'rgba(255,255,255,.5)';
      const n = Math.min(lot.wafers, 25);
      for (let i = 0; i < n; i += 2) c.fillRect(x - w / 2 + 2 * s, y - w / 2 + (4 + i * 0.25) * s, w - 4 * s, 0.35 * s);
    }
    if (label !== false && R.scale > 1.5) {
      c.fillStyle = lot.id === F.selected ? COL.sel : COL.ink;
      c.font = `600 ${R.scale > 2.6 ? 3.6 : 5}px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(lot.id, x, y + w / 2 + (R.scale > 2.6 ? 4 : 5.5));
      c.textAlign = 'left';
    }
    if (lot.id === F.selected) {
      c.strokeStyle = COL.sel; c.lineWidth = 2.2;
      rr(c, x - w / 2 - 3, y - w / 2 - 3, w + 6, w + 6, 3); c.stroke();
    }
  }

  function syncFollowBtn() {
    const b = document.getElementById('z-follow');
    if (b) { b.classList.toggle('on', R.follow); b.setAttribute('aria-pressed', R.follow); }
  }
  F.followLot = function (on, zoomIn) {
    R.follow = on;
    if (on && zoomIn) R.camT.z = Math.max(R.camT.z, R.zMax * 0.5);
    syncFollowBtn();
  };

  function updateCam(now) {
    const dt = Math.min(0.1, (now - (R.lastNow || now)) / 1000);
    R.lastNow = now;
    if (R.follow) {
      const l = F.selected && F.lotById(F.selected);
      const p = l && l.state !== 'SHIP' && F.lotPos(l);
      if (p) { R.camT.x = p.x; R.camT.y = p.y; }
    }
    clampCam(R.camT);
    const k = 1 - Math.exp(-dt * 7);
    // 확대율은 로그 공간에서 보간
    const lz = Math.log(R.cam.z) + (Math.log(R.camT.z) - Math.log(R.cam.z)) * k;
    R.cam.z = Math.exp(lz);
    R.cam.x += (R.camT.x - R.cam.x) * k;
    R.cam.y += (R.camT.y - R.cam.y) * k;
    clampCam(R.cam);
    applyCam();
    const zl = document.getElementById('z-level');
    if (zl) zl.textContent = Math.round(R.cam.z * 100) + '%';
  }

  function draw(now) {
    updateCam(now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COL.floor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setT(ctx);
    const vr = viewRect();
    drawStatic(ctx, vr, false);
    const selLot = F.selected ? F.lotById(F.selected) : null;

    // 선택 Lot의 다음 장비 그룹 강조
    if (selLot && selLot.state !== 'SHIP') {
      const st = F.curStep(selLot);
      if (st) {
        ctx.strokeStyle = 'rgba(31,79,216,.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 3]);
        L.toolsByGroup[st.group].forEach(t => { rr(ctx, t.x - 3, t.y - 3, t.w + 6, t.h + 6, 4); ctx.stroke(); });
        ctx.setLineDash([]);
      }
    }

    // 장비 상태
    L.tools.forEach(t => {
      if (R.scale > 3 && inView(vr, t.x, t.y, t.w, t.h)) drawInterior(t, now);
      const lampX = t.left ? t.x + t.w - 9 : t.x + t.w - 13;
      // 시그널 타워 (3단)
      const lit = t.state === 'UDT' ? 0 : t.state === 'SBY' ? 1 : t.state === 'PRD' ? 2 : 3;
      ['UDT', 'SBY', 'PRD'].forEach((k, i) => {
        ctx.fillStyle = lit === i ? COL[k] : '#DCE1E6';
        ctx.beginPath(); ctx.arc(lampX, t.y + 9 + i * 7, 2.8, 0, Math.PI * 2); ctx.fill();
      });
      if (t.state === 'SDT') {
        ctx.fillStyle = COL.SDT;
        ctx.beginPath(); ctx.arc(lampX, t.y + 30, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      if (t.state === 'UDT' || t.state === 'SDT') {
        ctx.fillStyle = t.state === 'UDT' ? 'rgba(224,49,49,.13)' : 'rgba(47,111,224,.12)';
        rr(ctx, t.x, t.y, t.w, t.h, 3); ctx.fill();
        ctx.fillStyle = COL[t.state];
        ctx.font = `700 10px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(t.state === 'UDT' ? '고장' : 'PM', t.x + t.w / 2, t.y + t.h - 8);
        ctx.textAlign = 'left';
      }
      if (t.state === 'ENG') {
        ctx.fillStyle = 'rgba(142,89,201,.12)'; rr(ctx, t.x, t.y, t.w, t.h, 3); ctx.fill();
        ctx.fillStyle = COL.ENG; ctx.beginPath(); ctx.arc(lampX, t.y + 30, 2.8, 0, Math.PI * 2); ctx.fill();
        if (!t.cur) { ctx.font = `700 9px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('PM 인증', t.x + t.w / 2, t.y + t.h - 8); ctx.textAlign = 'left'; }
      }
      if (t.pendingDown && t.state === 'PRD') {
        ctx.strokeStyle = COL.UDT; ctx.lineWidth = 1.5; ctx.setLineDash([3, 2]);
        rr(ctx, t.x, t.y, t.w, t.h, 3); ctx.stroke(); ctx.setLineDash([]);
      }
      // 진행률
      if (t.cur) {
        const bx = t.left ? t.x + 8 : t.x + 3, bw = t.w - 11;
        ctx.fillStyle = '#E3E8EC'; ctx.fillRect(bx, t.y + t.h - 7, bw, 4);
        ctx.fillStyle = COL.PRD; ctx.fillRect(bx, t.y + t.h - 7, bw * (t.phase === 'run' ? t.progress : 0.02), 4);
        if (R.scale <= 3) {
          // Wafer 한 장이 Chamber 안에서 도는 표시
          const cx = t.left ? t.x + 40 : t.x + 32, cy = t.y + 38;
          const a = now / 400;
          ctx.fillStyle = t.cur.id === F.selected ? COL.sel : '#7E8C99';
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, 3.2, 0, Math.PI * 2); ctx.fill();
        }
        if (R.scale <= 3) {
          ctx.fillStyle = COL.ink;
          ctx.font = `500 9px ${FONT}`;
          ctx.fillText(t.cur.id, t.left ? t.x + 9 : t.x + 5, t.y + t.h - 11);
        } else {
          ctx.fillStyle = COL.ink; ctx.font = `600 3.4px ${FONT}`;
          const st = F.curStep(t.cur);
          ctx.fillText(`${t.cur.id} · ${st ? st.name : ''}`, t.left ? t.x + 9 : t.x + 5, t.y + 11.5);
        }
        if (R.scale > 2.2 && R.scale <= 3) {
          const st = F.curStep(t.cur);
          const tx = t.left ? t.x + 9 : t.x + 5;
          ctx.font = `500 4px ${FONT}`; ctx.fillStyle = COL.muted;
          ctx.fillText(st ? st.name.slice(0, 14) : '', tx, t.y + 17);
          ctx.fillText(t.phase === 'run' ? `Wafer ${Math.min(t.cur.wafers, Math.floor(t.progress * t.cur.wafers) + 1)}/${t.cur.wafers}` : 'TrackIn·Recipe', tx, t.y + 22);
          if (t.cur.ppid) ctx.fillText(t.cur.ppid, tx, t.y + 27);
        }
      }
      if (t.fdc && (t.fdc.warned || t.fdc.fault && t.fdc.fault.level > 0.8) && t.state === 'PRD') {
        // FDC 경고 표시
        const ix = t.left ? t.x + t.w - 20 : t.x + t.w - 24, iy = t.y + 4;
        ctx.fillStyle = '#E3AE00';
        ctx.beginPath(); ctx.moveTo(ix, iy + 9); ctx.lineTo(ix + 5, iy); ctx.lineTo(ix + 10, iy + 9); ctx.closePath(); ctx.fill();
        ctx.fillStyle = COL.ink; ctx.font = `700 7px ${FONT}`; ctx.fillText('!', ix + 4, iy + 8);
      }
      if (R.scale > 2.2 && t.state !== 'PRD') {
        ctx.font = `500 4px ${FONT}`; ctx.fillStyle = COL.muted;
        ctx.fillText(`PM ${Math.round(t.wafersPM / t.pmLimit * 100)}%`, t.left ? t.x + 9 : t.x + 5, t.y + 17);
      }
    });

    // Stocker 안 FOUP
    L.stockers.forEach(s => {
      if (!inView(vr, s.x - 20, s.y - 20, s.w + 40, s.h + 40)) return;
      let over = 0;
      s.lots.forEach(lot => {
        if (lot.stkVis === 'crane') return;
        if (lot.stkVis !== 'port' && lot.slot >= s.cap) { over++; return; }
        const p = F.lotPos(lot);
        drawFoup(ctx, p.x, p.y, lot, 0.9, R.scale > 2.6);
      });
      if (over) { ctx.fillStyle = COL.ink; ctx.font = `600 9px ${FONT}`; ctx.fillText('+' + over, s.x + 4, s.y + s.h - 20); }
      // Crane (수평 갠트리 + 캐리지)
      const cr = s.crane;
      ctx.strokeStyle = 'rgba(78,91,103,.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(s.x + 2, cr.y); ctx.lineTo(s.x + s.w - 2, cr.y); ctx.stroke();
      ctx.fillStyle = cr.task ? '#4E5B67' : '#9AA6B1';
      ctx.fillRect(cr.x - 7, cr.y - 3, 14, 6);
      if (cr.carry) drawFoup(ctx, cr.x, cr.y, cr.carry, 0.9, false);
    });

    // Batch Furnace 내부 버퍼의 FOUP, Photo 장비의 Reticle
    L.tools.forEach(t => {
      if (!inView(vr, t.x, t.y, t.w, t.h)) return;
      if (t.batchCap) {
        [...t.buffer, ...(t.batch || []), ...t.outQ].forEach(l => { const p = F.lotPos(l); drawFoup(ctx, p.x, p.y, l, 0.75, false); });
        if (R.scale > 1.2) { ctx.fillStyle = COL.muted; ctx.font = `600 ${R.scale > 3 ? 3.4 : 6}px ${FONT}`; ctx.fillText(`Batch ${t.buffer.length + (t.batch ? t.batch.length : 0)}/${F.CFG.batchMax}`, t.left ? t.x + 9 : t.x + 5, t.y + t.h - (R.scale > 3 ? 3 : 14)); }
      } else if (t.group === 'DIF' && R.scale > 1.2 && R.scale <= 3) {
        ctx.fillStyle = COL.muted; ctx.font = `600 6px ${FONT}`; ctx.fillText('RTA', t.left ? t.x + 9 : t.x + 5, t.y + 20);
      }
      if (t.reticles && R.scale > 1.6 && R.scale <= 3) {
        t.reticles.forEach((k, i) => {
          const rx = (t.left ? t.x + 9 : t.x + 5) + i * 13, ry = t.y + t.h - 21;
          ctx.fillStyle = k === t.reticle ? '#4338CA' : '#B7BFE8';
          ctx.fillRect(rx, ry, 11, 4);
        });
      }
    });

    // Port 위 FOUP / 예약 표시
    L.ports.forEach(p => {
      if (p.reserved && !p.lot) {
        ctx.strokeStyle = p.reserved === F.selected ? COL.sel : '#9AA6B1';
        ctx.lineWidth = 1.3; ctx.setLineDash([2, 2]);
        ctx.strokeRect(p.x - 5.5, p.y - 5.5, 11, 11); ctx.setLineDash([]);
      }
      if (p.lot) drawFoup(ctx, p.x, p.y, p.lot, 0.9);
    });

    // 선택 Lot 경로
    if (selLot && selLot.loc && selLot.loc.type === 'veh') {
      const v = selLot.loc.veh;
      if (v.path && v.path.length) {
        ctx.strokeStyle = 'rgba(31,79,216,.8)'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -now / 40;
        ctx.beginPath();
        let p = L.pointOn(v.edge, v.pos);
        ctx.moveTo(p.x, p.y);
        v.path.forEach((eid, k) => {
          const e = L.edges[eid];
          if (k === v.path.length - 1 && v.job) {
            const tp = v.state === 'toDst' ? v.job.to : v.job.from;
            ctx.lineTo(tp.x, tp.y);
          } else { const B = L.nodes[e.to]; ctx.lineTo(B.x, B.y); }
        });
        ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
    }
    if (selLot && selLot.dest && selLot.state === 'MOVE') {
      const d = selLot.dest;
      const pulse = 10 + Math.sin(now / 200) * 2;
      ctx.strokeStyle = COL.sel; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(d.x, d.y, pulse, 0, Math.PI * 2); ctx.stroke();
    }

    // 고장으로 막힌 구간
    L.blocked.forEach(id => {
      const e = L.edges[id], A = L.nodes[e.from], B = L.nodes[e.to];
      ctx.strokeStyle = 'rgba(224,49,49,.55)'; ctx.lineWidth = 7; ctx.setLineDash([8, 5]);
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]);
    });
    // 비히클
    S.vehicles.forEach(v => {
      const p = L.pointOn(v.edge, v.pos);
      const e = L.edges[v.edge];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(e.dy, e.dx));
      const sel = (v.carrying && v.carrying.id === F.selected) || (v.job && v.job.lot.id === F.selected);
      ctx.fillStyle = v.failed ? '#FDE2E2' : COL.veh;
      ctx.strokeStyle = v.failed ? COL.UDT : sel ? COL.sel : '#4E5B67';
      ctx.lineWidth = sel || v.failed ? 2 : 1.2;
      rr(ctx, -12, -7, 24, 14, 3); ctx.fill(); ctx.stroke();
      // 진행 방향 앞쪽 표시
      ctx.fillStyle = v.state === 'idle' ? '#B5BFC8' : '#4E5B67';
      ctx.fillRect(8, -5, 3, 10);
      ctx.restore();
      if (v.hoist) {
        const h = v.hoist;
        const f = h.t / h.dur; // 0→1: 내려갔다 올라옴
        const depth = f < 0.5 ? f * 2 : (1 - f) * 2;
        ctx.strokeStyle = 'rgba(78,91,103,.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8 + depth * 6, 0, Math.PI * 2); ctx.stroke();
        const carrying = (h.kind === 'unload' && h.done) || (h.kind === 'load' && !h.done);
        if (carrying && h.port) drawFoup(ctx, p.x, p.y, v.job.lot, 1 - depth * 0.3);
      } else if (v.carrying) {
        drawFoup(ctx, p.x, p.y, v.carrying, 1);
      }
      ctx.fillStyle = v.failed ? COL.UDT : '#4E5B67';
      ctx.font = `${v.failed ? 700 : 500} ${R.scale > 2.2 ? 5 : 8}px ${FONT}`;
      ctx.fillText(v.failed ? v.id + ' 고장' : v.waitCrane ? v.id + ' Crane 대기' : v.id, p.x + 9, p.y - 9);
      if (R.scale > 2.2 && v.job) {
        ctx.font = `500 3.6px ${FONT}`;
        ctx.fillText(`${v.job.id} → ${v.job.to.id}`, p.x + 9, p.y - 4.5);
      }
    });
    drawMini();

    // 합류 잠금 (존 컨트롤)
    L.nodes.forEach(n => {
      if (n.lock) {
        ctx.fillStyle = 'rgba(227,174,0,.85)';
        ctx.beginPath(); ctx.arc(n.x, n.y, 3, 0, Math.PI * 2); ctx.fill();
      }
    });

    // 선택 Lot 위치 펄스
    if (selLot) {
      const p = F.lotPos(selLot);
      if (p && selLot.state !== 'SHIP') {
        const r = 16 + ((now / 30) % 18);
        ctx.strokeStyle = `rgba(31,79,216,${0.6 - (r - 16) / 36})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // 호버
    if (R.hover && R.hover.kind === 'tool') {
      const t = R.hover.ref;
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5;
      rr(ctx, t.x - 1, t.y - 1, t.w + 2, t.h + 2, 4); ctx.stroke();
    }
  }

  // ---------- 장비 내부 (확대 시) ----------
  // 장비 사각형 안을 레일 쪽(u=0) → 안쪽(u=1), 위(v=0) → 아래(v=1) 좌표로 쓴다
  const STATIONS = {
    cluster: { list: [['LL', 0.2, 0.32], ['LL', 0.2, 0.68], ['A', 0.5, 0.13], ['B', 0.84, 0.3], ['C', 0.84, 0.7], ['D', 0.5, 0.87]], tm: [0.5, 0.5] },
    PHO: [['코터', 0.24, 0.14], ['베이크', 0.24, 0.38], ['노광', 0.72, 0.5], ['PEB', 0.24, 0.62], ['현상', 0.24, 0.86]],
    CMP: [['P1', 0.36, 0.26], ['P2', 0.78, 0.26], ['P3', 0.78, 0.74], ['Clean', 0.36, 0.74]],
    CLN: [['SC1', 0.55, 0.13], ['린스', 0.55, 0.38], ['HF', 0.55, 0.62], ['건조', 0.55, 0.87]]
  };
  function drawInterior(t, now) {
    const x0 = t.left ? t.x + 7 : t.x + 2, x1 = t.left ? t.x + t.w - 2 : t.x + t.w - 7;
    const y0 = t.y + 13, y1 = t.y + t.h - 2;
    const efemW = 9;
    const P = (u, v) => ({ x: t.left ? x1 - efemW - u * (x1 - x0 - efemW) : x0 + efemW + u * (x1 - x0 - efemW), y: y0 + 5 + v * (y1 - y0 - 10) });
    // 바탕
    ctx.fillStyle = '#F7F9FA'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // EFEM (레일 쪽 띠)
    const ex = t.left ? x1 - efemW : x0;
    ctx.fillStyle = '#E6EBEF'; ctx.fillRect(ex, y0, efemW, y1 - y0);
    ctx.fillStyle = COL.muted; ctx.font = `500 2.6px ${FONT}`;
    ctx.save(); ctx.translate(ex + efemW / 2 + 1, y0 + (y1 - y0) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('EFEM', 0, 0); ctx.restore();
    ctx.textAlign = 'left';
    const g = t.group, gcol = G[g].color;
    const lot = t.cur;
    const sel = lot && lot.id === F.selected;
    const wafCol = sel ? COL.sel : '#6E7C89';
    const station = (label, u, v, w, h, active) => {
      const p = P(u, v);
      ctx.fillStyle = active ? hexA(gcol, 0.28) : '#FFFFFF';
      ctx.strokeStyle = '#AEB8C2'; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.rect(p.x - w / 2, p.y - h / 2, w, h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COL.muted; ctx.font = `500 2.6px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y + h / 2 + 2.6); ctx.textAlign = 'left';
      return p;
    };
    const wafer = (p, hl) => { ctx.fillStyle = hl ? '#E3AE00' : wafCol; ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 0.4; ctx.stroke(); };
    const lerp = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
    const portP = lot && lot.loc && lot.loc.type === 'port' ? { x: t.left ? ex + efemW - 1 : ex + 1, y: lot.loc.port.y } : P(-0.05, 0.5);
    const robot = { x: ex + efemW / 2, y: portP.y };
    const n = lot ? lot.wafers : 0;
    const run = lot && t.phase === 'run';
    let info = '';

    if (g === 'ETC' || g === 'CVD' || g === 'MET') {
      const S0 = STATIONS.cluster;
      const tm = P(S0.tm[0], S0.tm[1]);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#AEB8C2'; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.arc(tm.x, tm.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COL.muted; ctx.font = `500 2.4px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('TM', tm.x, tm.y + 1); ctx.textAlign = 'left';
      const nch = 4;
      const chP = [];
      const busy = [false, false, false, false];
      const pos = run ? t.progress * (n + nch - 1) : -1;
      for (let j = 0; run && j < n; j++) { const u = pos - j; if (u >= 0.3 && u < nch - 0.3) busy[j % nch] = true; }
      S0.list.forEach(([lab, u, v], i) => {
        const isCh = i >= 2;
        const p = station(isCh ? 'Chamber ' + lab : 'Load Lock', u, v, isCh ? 12 : 7, isCh ? 10 : 6, isCh && busy[i - 2]);
        if (isCh) chP.push(p);
      });
      const ll = [P(0.2, 0.32), P(0.2, 0.68)];
      for (let j = 0; run && j < n; j++) {
        const u = pos - j;
        if (u < 0 || u > nch) continue;
        const ch = chP[j % nch], l = ll[j % 2];
        let p;
        if (u < 0.15) p = lerp(portP, l, u / 0.15);
        else if (u < 0.3) p = lerp(l, ch, (u - 0.15) / 0.15);
        else if (u < nch - 0.3) p = ch;
        else if (u < nch - 0.15) p = lerp(ch, l, (u - nch + 0.3) / 0.15);
        else p = lerp(l, portP, (u - nch + 0.15) / 0.15);
        wafer(p, false);
        if (u < 0.15 || u > nch - 0.15) robot.y = p.y;
      }
      if (run) info = `Wafer ${Math.min(n, Math.floor(pos) + 1)}/${n} 투입 · Chamber 4개 병렬`;
    } else if (g === 'PHO' || g === 'EUV' || g === 'CMP' || g === 'CLN') {
      const list = STATIONS[g === 'EUV' ? 'PHO' : g];
      const S1 = list.length;
      const pos = run ? t.progress * (n + S1) : -1;
      const pts = list.map(([lab, u, v], i) => {
        const big = (g === 'PHO' || g === 'EUV') && i === 2;
        const label = big ? (g === 'EUV' ? 'EUV Scanner' : 'ArF Scanner') : lab;
        let act = false;
        for (let j = 0; run && j < n; j++) { const uu = pos - j - 0.5; if (uu >= i && uu < i + 0.8) act = true; }
        if (g === 'CMP') {
          const p = P(u, v);
          ctx.fillStyle = act ? hexA(gcol, 0.3) : '#FFFFFF'; ctx.strokeStyle = '#AEB8C2'; ctx.lineWidth = 0.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (act) { const a = now / 150; ctx.strokeStyle = gcol; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 6); ctx.stroke(); }
          ctx.fillStyle = COL.muted; ctx.font = `500 2.6px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(label, p.x, p.y + 9); ctx.textAlign = 'left';
          return p;
        }
        return station(label, u, v, big ? 18 : g === 'CLN' ? 16 : 9, big ? 20 : 6, act);
      });
      for (let j = 0; run && j < n; j++) {
        const uu = pos - j;
        if (uu < 0 || uu > S1 + 0.5) continue;
        let p;
        if (uu < 0.5) p = lerp(portP, pts[0], uu / 0.5);
        else if (uu >= S1 + 0.0) p = lerp(pts[S1 - 1], portP, Math.min(1, (uu - S1) / 0.5));
        else {
          const k = Math.floor(uu - 0.5), f = (uu - 0.5) - k;
          p = f < 0.8 || k + 1 >= S1 ? pts[Math.min(k, S1 - 1)] : lerp(pts[k], pts[k + 1], (f - 0.8) / 0.2);
        }
        wafer(p, (g === 'PHO' || g === 'EUV') && Math.floor(uu - 0.5) === 2);
        if (uu < 0.5 || uu > S1) robot.y = p.y;
      }
      if (run) info = `Wafer ${Math.min(n, Math.max(1, Math.floor(pos)))}/${n} · ${g === 'CMP' ? 'Polish 3단 + Clean' : g === 'CLN' ? '배스 4조' : 'Track ↔ Scanner 인라인'}`;
    } else if (g === 'DIF') {
      const tube = P(0.55, 0.5);
      const hot = run && t.progress > 0.2 && t.progress < 0.85;
      ctx.fillStyle = hot ? 'rgba(180,88,62,.35)' : '#FFFFFF'; ctx.strokeStyle = '#AEB8C2'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.rect(tube.x - 9, tube.y - 24, 18, 48); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COL.muted; ctx.font = `500 2.6px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('Furnace 튜브 (보트)', tube.x, tube.y + 27.5); ctx.textAlign = 'left';
      if (run) {
        const nb = t.batch ? t.batch.reduce((a, l) => a + l.wafers, 0) : n;
        const loaded = t.progress < 0.2 ? Math.floor(t.progress / 0.2 * nb) : t.progress > 0.85 ? Math.ceil((1 - (t.progress - 0.85) / 0.15) * nb) : nb;
        ctx.fillStyle = wafCol;
        const gap = 42 / Math.max(25, nb);
        for (let k = 0; k < loaded; k++) ctx.fillRect(tube.x - 6, tube.y + 21 - k * gap, 12, Math.min(0.9, gap * 0.6));
        info = t.progress < 0.2 ? `보트 장입 ${loaded}/${nb}장${t.batch ? ` (${t.batch.length} Lot Batch)` : ''}` : t.progress > 0.85 ? `보트 하강·언로드` : `${t.batch ? t.batch.length + ' Lot ' : ''} Batch 열처리 중 (${Math.round((t.progress - 0.2) / 0.65 * 100)}%)`;
      } else if (t.batchCap) info = t.buffer.length ? `Batch 대기 ${t.buffer.length}/${F.CFG.batchMax} Lot` : 'Batch Furnace — 비어 있음';
    } else if (g === 'IMP' || g === 'MEA') {
      const plat = station(g === 'IMP' ? '플래튼' : '스테이지', 0.6, 0.5, 18, 18, run);
      if (g === 'IMP') {
        const src = P(0.95, 0.1);
        ctx.strokeStyle = 'rgba(178,58,110,.7)'; ctx.lineWidth = 1.2;
        if (run) { const sw = Math.sin(now / 90) * 7; ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.lineTo(plat.x + sw, plat.y); ctx.stroke(); }
        ctx.fillStyle = COL.muted; ctx.font = `500 2.6px ${FONT}`; ctx.fillText('이온 소스', src.x - 6, src.y - 1.5);
      }
      if (run) {
        const pos = t.progress * (n + 1);
        const j = Math.min(n - 1, Math.floor(pos)), f = pos - j;
        const p = f < 0.15 ? lerp(portP, plat, f / 0.15) : f > 0.85 ? lerp(plat, portP, (f - 0.85) / 0.15) : plat;
        wafer(p, false);
        if (g === 'MEA' && f >= 0.15 && f <= 0.85) { ctx.fillStyle = COL.sel; ctx.beginPath(); ctx.arc(plat.x + Math.cos(now / 120) * 5, plat.y + Math.sin(now / 170) * 5, 0.9, 0, Math.PI * 2); ctx.fill(); }
        robot.y = p.y;
        info = `Wafer ${j + 1}/${n}`;
      }
    } else if (g === 'SRT') {
      const sj = t.sortJob;
      ctx.fillStyle = COL.muted; ctx.font = `500 3px ${FONT}`;
      const p = P(0.5, 0.5);
      ctx.textAlign = 'center'; ctx.fillText('Sorter: 슬롯 단위 Wafer 이동', p.x, p.y - 6); ctx.textAlign = 'left';
      if (run && sj) {
        const k = sj.type === 'split' ? (lot.splitK || 1) : lot.wafers;
        const moved = Math.floor(t.progress * k);
        const a = sj.A, b = sj.B;
        const f = (t.progress * k) % 1;
        const from = { x: robot.x, y: a.y }, to = { x: robot.x, y: b.y };
        const wp = lerp(from, to, f < 0.5 ? f * 2 : 2 - f * 2);
        wafer(wp, false);
        robot.y = wp.y;
        info = `${moved}/${k}장 이동 → ${sj.type === 'split' ? '새 FOUP' : 'Mother Lot FOUP'}`;
      }
    }
    // EFEM 로봇
    ctx.fillStyle = '#4E5B67'; ctx.fillRect(robot.x - 2.5, robot.y - 2, 5, 4);
    if (info) {
      ctx.fillStyle = COL.ink; ctx.font = `600 3.2px ${FONT}`;
      const ix = t.left ? x0 + 1 : x0 + efemW + 1;
      ctx.fillText(info, ix, y0 + 3.4);
    }
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // 화면 좌표 → 월드 좌표
  function toWorld(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left - R.ox) / R.scale, y: (ev.clientY - r.top - R.oy) / R.scale, sx: ev.clientX - r.left, sy: ev.clientY - r.top };
  }
  function hit(w) {
    // 비히클
    for (const v of S.vehicles) {
      const p = L.pointOn(v.edge, v.pos);
      if (Math.hypot(p.x - w.x, p.y - w.y) < 13) return { kind: 'veh', ref: v };
    }
    for (const p of L.ports) if (p.lot && !p.lot.empty && Math.abs(p.x - w.x) < 9 && Math.abs(p.y - w.y) < 9) return { kind: 'lot', ref: p.lot };
    for (const s of L.stockers) {
      for (const c of s.lots) {
        if (c.empty) continue;
        const q = F.lotPos(c);
        if (q && Math.abs(q.x - w.x) < 8 && Math.abs(q.y - w.y) < 8) return { kind: 'lot', ref: c };
      }
    }
    for (const t of L.tools) for (const l of [...t.buffer, ...(t.batch || []), ...t.outQ]) { const q = F.lotPos(l); if (Math.abs(q.x - w.x) < 6 && Math.abs(q.y - w.y) < 6) return { kind: 'lot', ref: l }; }
    for (const t of L.tools) if (w.x >= t.x && w.x <= t.x + t.w && w.y >= t.y && w.y <= t.y + t.h) return { kind: 'tool', ref: t };
    for (const s of L.stockers) if (w.x >= s.x && w.x <= s.x + s.w && w.y >= s.y && w.y <= s.y + s.h) return { kind: 'stk', ref: s };
    return null;
  }

  const tip = document.getElementById('tip');
  const STATE_KO = { SBY: '대기', PRD: '생산 중', SDT: 'PM(계획 정지)', UDT: '고장(비계획 정지)', ENG: 'PM 후 인증(엔지니어링)' };
  F.STATE_KO = STATE_KO;
  canvas.addEventListener('mousemove', ev => {
    const w = toWorld(ev);
    const h = hit(w);
    R.hover = h;
    canvas.style.cursor = h ? 'pointer' : 'default';
    if (!h) { tip.hidden = true; return; }
    let text = '';
    if (h.kind === 'tool') {
      const t = h.ref, g = G[t.group];
      const q = t.ports.map(p => p.lot ? p.lot.id : p.reserved ? '예약:' + p.reserved : '빈 Port').join(' / ');
      text = `${t.id}  ${g.name}\nE10 ${t.state} — ${STATE_KO[t.state]}${t.pendingDown ? ' (정지 예정)' : ''}\n` +
        (t.cur ? `처리 중 ${t.cur.id} · ${F.curStep(t.cur).name} ${(t.progress * 100).toFixed(0)}%\n` : '') +
        `Load Port ${q}\n` +
        (t.batchCap ? `Batch Furnace — 내부 버퍼 ${t.buffer.map(l => l.id).join(', ') || '없음'}${t.batch ? ` · 처리 중 ${t.batch.length} Lot` : ''}\n` : t.group === 'DIF' ? '낱장 RTA\n' : '') +
        (t.reticles ? `Reticle ${t.reticles.map(k => (k === t.reticle ? '●' : '') + F.retName(k)).join(' ') || '없음'}\n` : '') +
        `가동률 ${(t.prdTime / Math.max(1, t.upTime) * 100).toFixed(0)}% · 처리 ${t.moves} Lot\n클릭: 공정 상세`;
    } else if (h.kind === 'lot') {
      const l = h.ref, st = F.curStep(l);
      text = `${l.id} ${l.product}${l.tech && !l.monitor ? ' (' + F.TECHS[l.tech].name + ')' : ''}${l.prio === 'hot' ? ' · Hot Lot' : ''}${l.hold ? ' · Hold' : ''}\n${st ? `다음 ${l.idx + 1}/${l.route.length} ${st.name}` : 'Fab Out'}\n클릭하면 추적합니다`;
    } else if (h.kind === 'veh') {
      const v = h.ref;
      const ko = { idle: '빈 차 순환', toSrc: '픽업하러 이동', toDst: '운반 중', };
      text = `${v.id} OHT\n${v.hoist ? (v.hoist.kind === 'unload' ? 'E84 언로드 · 호이스트' : 'E84 로드 · 호이스트') : ko[v.state]}` +
        (v.job ? `\n${v.job.id} ${v.job.lot.id}: ${v.job.from.id} → ${v.job.to.id}` : '') + `\n주행 ${(v.odo / 10).toFixed(0)}m`;
    } else if (h.kind === 'stk') {
      const s = h.ref;
      text = `${s.id}\n보관 ${s.lots.length}개` + (s.lots.length ? '\n' + s.lots.slice(0, 8).map(l => l.id + (l.hold ? '(H)' : '')).join(' ') : '');
    }
    tip.textContent = text;
    tip.hidden = false;
    const r = canvas.getBoundingClientRect();
    const x = Math.min(w.sx + 14, r.width - 290), y = Math.min(w.sy + 14, r.height - 110);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });
  canvas.addEventListener('mouseleave', () => { tip.hidden = true; R.hover = null; });
  // ---------- 확대 / 이동 ----------
  function zoomAt(factor, sx, sy) {
    const nz = Math.max(1, Math.min(R.zMax, R.camT.z * factor));
    if (R.follow || sx === undefined) { R.camT.z = nz; return; }
    // 커서 아래 지점이 고정되도록
    const wx = (sx - R.ox) / R.scale, wy = (sy - R.oy) / R.scale;
    const ns = R.fit * nz;
    R.camT.x = wx - (sx - R.w / 2) / ns;
    R.camT.y = wy - (sy - R.h / 2) / ns;
    R.camT.z = nz;
    R.cam.x = R.camT.x; R.cam.y = R.camT.y; R.cam.z = nz;
    clampCam(R.camT); clampCam(R.cam);
  }
  F.zoom = {
    in: () => zoomAt(1.6), out: () => zoomAt(1 / 1.6),
    fit: () => { R.follow = false; syncFollowBtn(); R.camT = { x: L.W / 2, y: L.H / 2, z: 1 }; },
    follow: () => { if (F.selected) F.followLot(!R.follow, true); }
  };
  canvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    const r = canvas.getBoundingClientRect();
    zoomAt(Math.exp(-ev.deltaY * 0.0018), ev.clientX - r.left, ev.clientY - r.top);
  }, { passive: false });
  let drag = null;
  canvas.addEventListener('mousedown', ev => {
    drag = { x: ev.clientX, y: ev.clientY, cx: R.camT.x, cy: R.camT.y, moved: false };
  });
  window.addEventListener('mousemove', ev => {
    if (!drag) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
      if (R.follow) { R.follow = false; syncFollowBtn(); }
      canvas.classList.add('grabbing');
    }
    if (drag.moved) {
      R.camT.x = drag.cx - dx / R.scale; R.camT.y = drag.cy - dy / R.scale;
      clampCam(R.camT);
      R.cam.x = R.camT.x; R.cam.y = R.camT.y;
    }
  });
  window.addEventListener('mouseup', () => {
    if (drag && drag.moved) setTimeout(() => (drag = null), 0); else drag = null;
    canvas.classList.remove('grabbing');
  });
  canvas.addEventListener('dblclick', ev => {
    const h = hit(toWorld(ev));
    const lot = h && (h.kind === 'lot' ? h.ref : h.kind === 'veh' ? (h.ref.carrying || (h.ref.job && h.ref.job.lot)) : h.kind === 'tool' ? h.ref.cur : null);
    if (lot) { F.select(lot.id, true); R.camT.z = R.zMax; }
    else { const r = canvas.getBoundingClientRect(); zoomAt(2, ev.clientX - r.left, ev.clientY - r.top); }
  });
  // 터치: 한 손가락 이동, 두 손가락 확대
  let touch = null;
  canvas.addEventListener('touchstart', ev => {
    const t = [...ev.touches].map(x => ({ x: x.clientX, y: x.clientY }));
    touch = { t, cx: R.camT.x, cy: R.camT.y, z: R.camT.z };
  }, { passive: true });
  canvas.addEventListener('touchmove', ev => {
    if (!touch) return;
    ev.preventDefault();
    const t = [...ev.touches].map(x => ({ x: x.clientX, y: x.clientY }));
    R.follow = false; syncFollowBtn();
    if (t.length === 1 && touch.t.length === 1) {
      R.camT.x = touch.cx - (t[0].x - touch.t[0].x) / R.scale; R.camT.y = touch.cy - (t[0].y - touch.t[0].y) / R.scale;
    } else if (t.length === 2 && touch.t.length === 2) {
      const d0 = Math.hypot(touch.t[0].x - touch.t[1].x, touch.t[0].y - touch.t[1].y);
      const d1 = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y);
      R.camT.z = Math.max(1, Math.min(R.zMax, touch.z * d1 / d0));
    }
    clampCam(R.camT);
  }, { passive: false });
  canvas.addEventListener('touchend', () => { touch = null; });

  canvas.addEventListener('click', ev => {
    if (drag && drag.moved) return;
    const h = hit(toWorld(ev));
    if (!h) return;
    if (h.kind === 'lot') F.select(h.ref.id, true);
    else if (h.kind === 'veh') { const l = h.ref.carrying || (h.ref.job && h.ref.job.lot); if (l) F.select(l.id, true); }
    else if (h.kind === 'tool') { if (h.ref.cur) F.select(h.ref.cur.id, false); F.focusTool = h.ref; F.stepDetail.openTool(h.ref); }
  });

  window.addEventListener('resize', resize);
  F.renderFab = { resize, draw, syncFollowBtn };
})(window.FAB);
