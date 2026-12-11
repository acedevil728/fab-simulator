/* CIM 구성도(메시지 흐름) + FDC · R2R · SPC 차트 */
(function (F) {
  const S = F.S, L = F.L;
  const FONT = '"IBM Plex Sans KR", "Malgun Gothic", sans-serif';
  const TOOL_COLORS = ['#1F4FD8', '#2EA05A', '#B23A6E', '#C98F00', '#1E7F86', '#6B4FA0', '#B4583E', '#56606B'];

  function fitCanvas(c, h) {
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(10, r.width), H = h || Math.max(10, r.height);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    return { x, W, H };
  }

  // ================= CIM 구성도 =================
  const NODES = {
    YMS: { x: 0.14, y: 0.07, name: 'YMS', ko: 'Yield 관리', desc: 'WAT·Metrology·Defect 이력을 묶어 Lot의 Yield를 예측합니다.' },
    MES: { x: 0.5, y: 0.07, name: '생산실행', ko: 'Lot 이력·Route', desc: 'MES의 중심 모듈입니다. Lot 이력과 Route, TrackIn/TrackOut, Hold, Rework·Split 같은 Step 삽입을 관리합니다. MES는 이 모듈 하나가 아니라 이 구성도의 RTD·RMS·APC·SPC·FDC·PMS·YMS 등을 묶은 이름입니다.', big: true },
    ENG: { x: 0.86, y: 0.07, name: 'OCAP', ko: '엔지니어 판정', desc: 'SPC·FDC 이상 시 Hold된 Lot을 Rework, Scrap, 진행 중 하나로 판정합니다.' },
    RTD: { x: 0.12, y: 0.27, name: 'RTD', ko: 'Dispatching', desc: '빈 Load Port에 어떤 Lot을 넣을지, Lot을 어느 장비로 보낼지 점수로 정합니다. FDC 경고·PM 임박 장비는 피합니다.' },
    RMS: { x: 0.37, y: 0.27, name: 'RMS', ko: 'Recipe 관리', desc: '승인된 Recipe 버전과 체크섬을 확인하고, R2R이 정한 파라미터를 덮어써 장비에 내려보냅니다.' },
    SPC: { x: 0.63, y: 0.27, name: 'SPC', ko: '통계 공정 관리', desc: '측정값을 관리도에 찍고 관리한계 이탈(OOC)과 WECO 규칙 위반을 판정합니다.' },
    PMS: { x: 0.88, y: 0.27, name: 'PMS', ko: 'PM 관리', desc: '장비별 처리 Wafer 수를 세어 예방 정비 시점을 잡습니다.' },
    R2R: { x: 0.25, y: 0.5, name: 'R2R', ko: '런투런 제어', desc: 'EWMA로 장비 오프셋을 추정해 Lot마다 노광량·Etch 시간·Polish 시간을 보정합니다. 앞 공정 값으로 피드포워드도 합니다.' },
    VM: { x: 0.52, y: 0.5, name: 'VM', ko: 'Virtual Metrology', desc: 'FDC 센서 요약값으로 두께·깊이·CD를 예측해 실측 없이 R2R에 넘깁니다. 예측이 관리선 근처면 실측을 요청합니다.' },
    APC: { x: 0.385, y: 0.415, name: 'APC', ko: '', desc: 'R2R과 VM, 동적 샘플링(측정할 Lot 고르기)을 묶은 공정 제어 프레임워크입니다.', frame: true },
    FDC: { x: 0.84, y: 0.5, name: 'FDC', ko: '이상 감지·분류', desc: '장비 센서 트레이스를 Wafer마다 요약해 경고·알람 한계를 보고, 이상 원인을 분류해 Interlock을 겁니다.' },
    MCS: { x: 0.14, y: 0.72, name: 'MCS', ko: '반송 관리', desc: '출발지·목적지 반송 명령과 Stocker 입출고를 관리합니다.' },
    EAP: { x: 0.56, y: 0.72, name: 'EAP', ko: '장비 자동화', desc: 'SECS/GEM으로 장비와 통신합니다: 캐리어 확인, 잡 생성, 이벤트·트레이스 수집, 정지 명령.' },
    OCS: { x: 0.14, y: 0.92, name: 'OCS', ko: 'OHT 제어', desc: 'OHT를 배정하고 주행·합류를 제어합니다. Port에서는 E84 핸드오프를 합니다.' },
    EQ: { x: 0.56, y: 0.92, name: 'EQP', ko: '장비 50대', desc: '공정 장비. Load Port, Chamber, 센서.' }
  };
  const EDGES = [['MES', 'YMS'], ['MES', 'ENG'], ['MES', 'RTD'], ['MES', 'RMS'], ['MES', 'SPC'], ['MES', 'PMS'], ['MES', 'APC'], ['MES', 'MCS'], ['MES', 'EAP'],
    ['RMS', 'EAP'], ['R2R', 'RMS'], ['VM', 'R2R'], ['FDC', 'VM'], ['FDC', 'EAP'], ['FDC', 'MES'], ['SPC', 'ENG'], ['SPC', 'R2R'], ['PMS', 'EAP'],
    ['MCS', 'OCS'], ['EAP', 'EQ'], ['OCS', 'EQ']];
  const PULSE = {
    MES: [], RTD: [['RTD', 'MES']], RMS: [['MES', 'RMS'], ['RMS', 'EAP']], EAP: [['EQ', 'EAP'], ['EAP', 'MES']],
    FDC: [['EAP', 'FDC'], ['FDC', 'MES']], SPC: [['MES', 'SPC']], R2R: [['R2R', 'RMS']], VM: [['FDC', 'VM'], ['VM', 'R2R']],
    APC: [['APC', 'MES']], PMS: [['PMS', 'MES'], ['PMS', 'EAP']], YMS: [['MES', 'YMS']], ENG: [['ENG', 'MES']],
    'MES→MCS': [['MES', 'MCS']], MCS: [], 'MCS→OCS': [['MCS', 'OCS']], OHT: [['OCS', 'EQ']]
  };
  const SRC_NODE = { 'MES→MCS': 'MCS', 'MCS→OCS': 'OCS', OHT: 'OCS' };
  F.CIM_SRC_NODE = SRC_NODE;
  const pulses = [];
  const glow = {}, count = {};
  let sel = 'MES';
  let lastNow = performance.now();
  F.on((type, e) => {
    if (type !== 'log') return;
    const n = SRC_NODE[e.src] || e.src;
    glow[n] = 1; count[n] = (count[n] || 0) + 1;
    (PULSE[e.src] || []).forEach(([a, b]) => { if (pulses.length < 80) pulses.push({ a, b, t: 0, alarm: e.lvl === 'alarm' }); });
  });

  const cim = document.getElementById('cim');
  function nodePos(n, W, H) { const d = NODES[n]; return { x: d.x * W, y: 18 + d.y * (H - 40) }; }
  function drawCim(now) {
    if (!cim || cim.offsetParent === null) return;
    const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    const { x: c, W, H } = fitCanvas(cim);
    // APC 프레임
    const a = nodePos('R2R', W, H), b = nodePos('VM', W, H);
    c.strokeStyle = '#B9C3CC'; c.setLineDash([4, 3]); c.lineWidth = 1;
    F.rr(c, a.x - 40, a.y - 34, b.x - a.x + 80, 62, 8); c.stroke(); c.setLineDash([]);
    c.fillStyle = (glow.APC || 0) > 0.05 ? '#1E7F86' : '#5D6A77';
    c.font = `600 11px ${FONT}`; c.fillText('APC', a.x - 34, a.y - 22);
    // 선
    EDGES.forEach(([p, q]) => {
      const A = nodePos(p, W, H), B = nodePos(q, W, H);
      c.strokeStyle = '#D5DCE2'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
    });
    // 펄스
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.t += dt * 1.6;
      if (p.t >= 1) { pulses.splice(i, 1); continue; }
      const A = nodePos(p.a, W, H), B = nodePos(p.b, W, H);
      const x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
      c.fillStyle = p.alarm ? '#E03131' : '#1F4FD8';
      c.beginPath(); c.arc(x, y, 3.2, 0, Math.PI * 2); c.fill();
    }
    // 노드
    Object.keys(NODES).forEach(n => {
      const d = NODES[n]; if (d.frame) return;
      const p = nodePos(n, W, H);
      c.font = `500 9.5px ${FONT}`;
      const w = Math.max(d.big ? 92 : 70, c.measureText(d.ko).width + 12), h = 34;
      const g = glow[n] || 0;
      glow[n] = Math.max(0, g - dt * 1.4);
      c.fillStyle = n === sel ? '#EAF0FD' : '#FFFFFF';
      c.strokeStyle = g > 0.05 ? `rgba(31,79,216,${0.35 + g * 0.65})` : '#B7C1CA';
      c.lineWidth = n === sel ? 2 : 1 + g * 1.5;
      F.rr(c, p.x - w / 2, p.y - h / 2, w, h, 6); c.fill(); c.stroke();
      c.fillStyle = '#1E2A36'; c.textAlign = 'center';
      c.font = `700 ${d.big ? 13 : 12}px ${FONT}`; c.fillText(d.name, p.x, p.y - 2);
      c.font = `500 9.5px ${FONT}`; c.fillStyle = '#5D6A77'; c.fillText(d.ko, p.x, p.y + 11);
      c.textAlign = 'left';
      if (count[n]) { c.font = `500 9px ${FONT}`; c.fillStyle = '#8C98A4'; c.fillText(count[n], p.x + w / 2 - 2, p.y - h / 2 - 3); }
    });
  }
  function cimHit(ev) {
    const r = cim.getBoundingClientRect();
    const mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let best = null;
    Object.keys(NODES).forEach(n => {
      const d = NODES[n], p = nodePos(n, r.width, r.height);
      const w = d.frame ? 60 : d.big ? 92 : 70;
      if (Math.abs(mx - p.x) < w / 2 && Math.abs(my - p.y) < 17) best = n;
    });
    return best;
  }
  if (cim) {
    cim.addEventListener('click', ev => { const n = cimHit(ev); if (n) { sel = n; renderCimDetail(true); } });
    cim.addEventListener('mousemove', ev => { cim.style.cursor = cimHit(ev) ? 'pointer' : 'default'; });
  }
  let detailKey = '';
  function renderCimDetail(force) {
    const box = document.getElementById('cim-detail');
    if (!box) return;
    const srcs = Object.keys(PULSE).filter(s => (SRC_NODE[s] || s) === sel);
    const items = [];
    for (let i = S.log.length - 1; i >= 0 && items.length < 8; i--) if (srcs.includes(S.log[i].src)) items.push(S.log[i]);
    const key = sel + ':' + (items[0] ? items[0].t : 0);
    if (!force && key === detailKey) return;
    detailKey = key;
    const d = NODES[sel];
    const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    box.innerHTML = `<h4>${d.name} <span>${d.ko}</span></h4><p>${d.desc}</p>` +
      (items.length ? `<ol>${items.map(e => `<li class="${e.lvl}"><span class="t">${fmtT(e.t)}</span>${e.lot ? `<b>${e.lot}</b> ` : ''}${esc(e.text)}</li>`).join('')}</ol>` : '<p class="hint">아직 이 모듈의 메시지가 없습니다.</p>');
  }
  const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // ================= FDC =================
  function fdcTool(lot) {
    if (F.focusTool) return F.focusTool;
    if (lot && lot.state === 'PROC' && lot.tool) return lot.tool;
    if (lot && lot.trace.length) return L.toolById[lot.trace[lot.trace.length - 1].tool];
    return L.tools[0];
  }
  function drawFdc(lot) {
    const cv = document.getElementById('c-fdc');
    if (!cv || cv.offsetParent === null) return;
    const t = fdcTool(lot);
    const sd = F.SENSORS[t.group], base = F.CIM.SENSOR_BASE[t.group];
    const f = t.fdc;
    const { x: c, W, H } = fitCanvas(cv);
    const cap = document.getElementById('fdc-cap');
    const status = t.state === 'UDT' ? 'Interlock · 수리 중' : f.warned ? '경고 — 추세 감시' : f.fault && f.fault.level > 0.6 ? '변동 증가' : '정상';
    cap.textContent = `${t.id} ${sd.name} (${sd.unit}) · ${f.lot || '—'} Wafer ${Math.max(0, f.wIdx + 1)} · ${status}`;
    const tw = W * 0.58, sx = tw + 18, sw = W - sx - 6;
    const lo = Math.min(base, sd.nom - sd.tol * 2.2), hi = Math.max(base, sd.nom + sd.tol * 2.2);
    const py = v => 8 + (1 - (v - lo) / (hi - lo)) * (H - 26);
    const px = p => 34 + p * (tw - 40);
    // 축
    c.font = `500 9.5px ${FONT}`; c.fillStyle = '#8C98A4';
    c.fillText('트레이스 (Wafer 1장)', 34, H - 4);
    c.fillText('Wafer별 평균', sx, H - 4);
    // 한계 밴드 (안정 구간에서만)
    const band = (k, col) => {
      c.fillStyle = col;
      c.fillRect(px(0.25), py(sd.nom + sd.tol * k), px(0.8) - px(0.25), py(sd.nom - sd.tol * k) - py(sd.nom + sd.tol * k));
    };
    band(1.6, 'rgba(224,49,49,.07)'); band(1, 'rgba(46,160,90,.10)');
    c.fillStyle = '#8C98A4';
    c.textAlign = 'right';
    c.fillText(fmtN(sd.nom + sd.tol * 1.6), 30, py(sd.nom + sd.tol * 1.6) + 3);
    c.fillText(fmtN(sd.nom - sd.tol * 1.6), 30, py(sd.nom - sd.tol * 1.6) + 3);
    c.textAlign = 'left';
    const line = (tr, col, w) => {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      tr.forEach((e, i) => { const X = px(e.p), Y = py(e.v); i ? c.lineTo(X, Y) : c.moveTo(X, Y); });
      c.stroke();
    };
    f.prev.forEach(tr => line(tr, 'rgba(120,135,150,.35)', 1));
    const last = f.sum[f.sum.length - 1];
    const curCol = last && last.lvl === 'alarm' ? '#E03131' : f.warned ? '#D08A00' : '#1F4FD8';
    if (f.trace.length) line(f.trace, curCol, 1.6);
    // 요약 추세
    const pts = f.sum.slice(-40);
    const sy = v => 8 + (1 - (v - (sd.nom - sd.tol * 2.2)) / (sd.tol * 4.4)) * (H - 26);
    c.strokeStyle = '#E8ECEF'; c.strokeRect(sx, 8, sw, H - 26);
    [[1.6, '#F0A3A3'], [1, '#9FD4B1']].forEach(([k, col]) => {
      c.strokeStyle = col; c.setLineDash([3, 3]);
      [1, -1].forEach(sg => { const Y = sy(sd.nom + sg * k * sd.tol); c.beginPath(); c.moveTo(sx, Y); c.lineTo(sx + sw, Y); c.stroke(); });
      c.setLineDash([]);
    });
    pts.forEach((e, i) => {
      const X = sx + 4 + (i / 39) * (sw - 8), Y = Math.max(8, Math.min(H - 18, sy(e.v)));
      c.fillStyle = e.lvl === 'alarm' ? '#E03131' : e.lvl === 'warn' ? '#E3AE00' : e.lot === (lot && lot.id) ? '#1F4FD8' : '#7E8C99';
      c.beginPath(); c.arc(X, Y, 2.4, 0, Math.PI * 2); c.fill();
    });
  }
  const fmtN = v => Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);

  // ================= R2R =================
  function autoCtl(lot) {
    if (!lot) return 'G-CD';
    const st = F.curStep(lot);
    if (st && st.ctl && lot.state === 'PROC') return st.ctl;
    if (lot.lastCtl) return lot.lastCtl;
    const nx = lot.route.slice(lot.idx).find(s => s.ctl);
    return nx ? nx.ctl : 'G-CD';
  }
  function drawR2R(lot, id) {
    const cv = document.getElementById('c-r2r');
    if (!cv || cv.offsetParent === null) return;
    const d = F.CTL[id], hist = F.CIM.ctl[id].hist.slice(-36);
    const { x: c, W, H } = fitCanvas(cv);
    const top = 6, h1 = (H - 30) * 0.66, h2 = (H - 30) * 0.34, left = 40, pw = W - left - 8;
    const lo = d.target - d.spec * 1.8, hi = d.target + d.spec * 1.8;
    const yy = v => top + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * h1;
    const xx = i => left + 6 + (i / 35) * (pw - 12);
    c.fillStyle = 'rgba(46,160,90,.08)'; c.fillRect(left, yy(d.target + d.spec), pw, yy(d.target - d.spec) - yy(d.target + d.spec));
    c.strokeStyle = '#E03131'; c.setLineDash([4, 3]); c.lineWidth = 1;
    [d.target + d.spec, d.target - d.spec].forEach(v => { c.beginPath(); c.moveTo(left, yy(v)); c.lineTo(left + pw, yy(v)); c.stroke(); });
    c.setLineDash([]); c.strokeStyle = '#1E2A36'; c.beginPath(); c.moveTo(left, yy(d.target)); c.lineTo(left + pw, yy(d.target)); c.stroke();
    c.font = `500 9.5px ${FONT}`; c.fillStyle = '#5D6A77'; c.textAlign = 'right';
    c.fillText(fmtN(d.target), left - 4, yy(d.target) + 3);
    c.fillText(fmtN(d.target + d.spec), left - 4, yy(d.target + d.spec) + 3);
    c.fillText(fmtN(d.target - d.spec), left - 4, yy(d.target - d.spec) + 3);
    c.textAlign = 'left';
    const tools = [...new Set(hist.map(e => e.tool))];
    hist.forEach((e, i) => {
      const col = TOOL_COLORS[tools.indexOf(e.tool) % TOOL_COLORS.length];
      const X = xx(i), Y = yy(e.y);
      c.beginPath(); c.arc(X, Y, e.lot === (lot && lot.id) ? 4.2 : 3, 0, Math.PI * 2);
      if (e.unseen) { c.strokeStyle = '#B7C1CA'; c.setLineDash([1.5, 1.5]); c.lineWidth = 1; c.stroke(); c.setLineDash([]); }
      else if (e.ooc) { c.fillStyle = '#E03131'; c.fill(); }
      else if (e.vm) { c.strokeStyle = col; c.lineWidth = 1.4; c.stroke(); }
      else { c.fillStyle = col; c.fill(); }
      if (e.lot === (lot && lot.id)) { c.strokeStyle = '#1E2A36'; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, 6, 0, Math.PI * 2); c.stroke(); }
    });
    // 조작 변수
    const y0 = top + h1 + 12;
    const us = hist.map(e => e.u);
    const ulo = Math.min(d.u0 - 0.2, ...us), uhi = Math.max(d.u0 + 0.2, ...us);
    const uy = u => y0 + (1 - (u - ulo) / (uhi - ulo || 1)) * h2;
    c.strokeStyle = '#E8ECEF'; c.strokeRect(left, y0, pw, h2);
    c.strokeStyle = '#6B4FA0'; c.lineWidth = 1.4; c.beginPath();
    hist.forEach((e, i) => { const X = xx(i), Y = uy(e.u); if (!i) c.moveTo(X, Y); else { c.lineTo(X, uy(hist[i - 1].u)); c.lineTo(X, Y); } });
    c.stroke();
    c.fillStyle = '#6B4FA0'; c.font = `500 9.5px ${FONT}`;
    c.fillText(`${d.knob} (${d.ku})`, left + 4, y0 + 10);
    c.textAlign = 'right'; c.fillStyle = '#5D6A77';
    c.fillText(fmtN(uhi), left - 4, y0 + 8); c.fillText(fmtN(ulo), left - 4, y0 + h2);
    c.textAlign = 'left';
    // 범례
    c.font = `500 9.5px ${FONT}`;
    let lx = left;
    tools.slice(0, 6).forEach((tid, i) => {
      c.fillStyle = TOOL_COLORS[i % TOOL_COLORS.length]; c.beginPath(); c.arc(lx + 4, H - 6, 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#5D6A77'; c.fillText(tid, lx + 10, H - 3); lx += 58;
    });
    const est = F.CIM.ctl[id].est;
    const cap = document.getElementById('r2r-cap');
    cap.textContent = `${d.out}(${d.ou}) — 채운 점 = 실측, 빈 점 = VM 예측, 빨강 = OOC. ${d.ff ? `피드포워드: ${F.CTL[d.ff.from].out}. ` : ''}장비별 오프셋 추정 ${Object.keys(est).map(k => `${k} ${(est[k] - d.cNom >= 0 ? '+' : '')}${(est[k] - d.cNom).toFixed(2)}`).join(', ') || '없음'}`;
  }

  // ================= SPC =================
  function autoSpc(lot) {
    if (!lot) return 'G-CD';
    const nx = lot.route.slice(lot.idx).find(s => s.measures);
    return nx ? nx.measures : 'WAT-VTH';
  }
  function drawSpc(lot, id) {
    const cv = document.getElementById('c-spc');
    if (!cv || cv.offsetParent === null) return;
    const def = F.CTL[id] || F.SPCDEF[id];
    const pts = (F.CIM.spc[id] ? F.CIM.spc[id].pts : []).slice(-40);
    const { x: c, W, H } = fitCanvas(cv);
    let cl, ucl, lcl;
    if (def.type === 'c') { cl = def.target; ucl = def.ucl; lcl = 0; }
    else { cl = def.target; ucl = def.target + def.spec; lcl = def.target - def.spec; }
    const span = ucl - lcl;
    const lo = def.type === 'c' ? 0 : lcl - span * 0.35, hi = ucl + span * 0.35;
    const left = 44, pw = W - left - 8, top = 6, ph = H - 22;
    const yy = v => top + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * ph;
    const xx = i => left + 6 + (i / 39) * (pw - 12);
    if (def.type !== 'c') {
      c.fillStyle = 'rgba(46,160,90,.07)'; c.fillRect(left, yy(cl + span / 6), pw, yy(cl - span / 6) - yy(cl + span / 6));
      c.fillStyle = 'rgba(227,174,0,.07)';
      c.fillRect(left, yy(ucl), pw, yy(cl + span / 3) - yy(ucl)); c.fillRect(left, yy(cl - span / 3), pw, yy(lcl) - yy(cl - span / 3));
    }
    [[ucl, 'UCL', '#E03131'], [cl, 'CL', '#1E2A36'], [lcl, 'LCL', '#E03131']].forEach(([v, n, col]) => {
      c.strokeStyle = col; c.setLineDash(n === 'CL' ? [] : [4, 3]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(left, yy(v)); c.lineTo(left + pw, yy(v)); c.stroke(); c.setLineDash([]);
      c.fillStyle = col; c.font = `500 9.5px ${FONT}`; c.textAlign = 'right';
      c.fillText(`${n} ${fmtN(v)}`, left - 3, yy(v) + 3); c.textAlign = 'left';
    });
    c.strokeStyle = '#9AA6B1'; c.lineWidth = 1; c.beginPath();
    pts.forEach((e, i) => { const X = xx(i), Y = yy(e.v); i ? c.lineTo(X, Y) : c.moveTo(X, Y); });
    c.stroke();
    pts.forEach((e, i) => {
      c.fillStyle = e.ooc ? '#E03131' : e.lot === (lot && lot.id) ? '#1F4FD8' : '#44596C';
      c.beginPath(); c.arc(xx(i), yy(e.v), e.lot === (lot && lot.id) ? 4 : 2.8, 0, Math.PI * 2); c.fill();
    });
    const n = pts.length, ooc = pts.filter(e => e.ooc).length;
    let cpk = '';
    if (def.type !== 'c' && n > 4) {
      const m = pts.reduce((a, e) => a + e.v, 0) / n;
      const sd = Math.sqrt(pts.reduce((a, e) => a + (e.v - m) ** 2, 0) / (n - 1)) || 1e-9;
      cpk = ` · Cpk ${Math.min(ucl - m, m - lcl) / (3 * sd) > 0 ? (Math.min(ucl - m, m - lcl) / (3 * sd)).toFixed(2) : '0'}`;
    }
    document.getElementById('spc-cap').textContent = `${def.name} ${def.out}(${def.ou}) — 최근 ${n}점, OOC ${ooc}${cpk}${def.type === 'c' ? ' · c-차트' : ' · 녹색 ±1σ, 노랑 2σ~3σ'}`;
  }

  // ================= 선택 상자 =================
  function fillSelect(el, ids, names) {
    el.innerHTML = `<option value="auto">선택 Lot 기준 자동</option>` + ids.map(id => `<option value="${id}">${names(id)}</option>`).join('');
  }
  const selR = document.getElementById('sel-r2r'), selS = document.getElementById('sel-spc');
  if (selR) fillSelect(selR, Object.keys(F.CTL), id => `${F.CTL[id].name} (${F.CTL[id].meas === 'VM' ? 'VM' : '실측'})`);
  if (selS) fillSelect(selS, [...Object.keys(F.CTL), 'DEFECT', 'WAT-VTH'], id => (F.CTL[id] || F.SPCDEF[id]).name);

  F.charts = {
    drawCim, renderCimDetail,
    drawControl(lot) {
      drawFdc(lot);
      const r = selR.value === 'auto' ? autoCtl(lot) : selR.value;
      drawR2R(lot, r);
      const s = selS.value === 'auto' ? autoSpc(lot) : selS.value;
      drawSpc(lot, s);
      document.getElementById('r2r-name').textContent = F.CTL[r].name;
      document.getElementById('spc-name').textContent = (F.CTL[s] || F.SPCDEF[s]).name;
    }
  };
})(window.FAB);
