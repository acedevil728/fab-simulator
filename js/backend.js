/* Fab Out 이후: EDS → 백그라인딩 → 다이싱 → 플립칩 → 몰딩·볼 → 최종 테스트 → 칩 */
(function (F) {
  const dlg = document.getElementById('dlg-back');
  const canvas = document.getElementById('back');
  const ctx = canvas.getContext('2d');
  const VW = 900, VH = 470;
  const FONT = '"IBM Plex Sans KR", "Malgun Gothic", sans-serif';

  const STAGES = [
    { name: 'EDS Probe Test', sub: '칩마다 전기 검사', dur: 9, cap: '프로브 카드의 바늘이 각 다이의 패드에 닿아 전원과 신호를 넣습니다. 누설 전류, 기능, 속도를 판정해 빈(bin)으로 나누고 Wafer 맵을 MES에 올립니다. 메모리라면 여기서 여분 셀로 레이저 리페어를 합니다.' },
    { name: 'Back Grinding', sub: 'Wafer 뒷면 Polish', dur: 5, cap: '보호 테이프를 앞면에 붙이고 뒷면을 갈아 775µm Wafer를 패키지에 맞는 두께로 얇게 만듭니다.' },
    { name: 'Dicing', sub: '칩 단위로 절단', dur: 6, cap: 'Wafer를 링 프레임의 다이싱 테이프에 붙인 뒤 블레이드(또는 레이저)로 스크라이브 라인을 따라 자릅니다. EDS 불량 다이는 맵 정보로 건너뜁니다.' },
    { name: 'Flip Chip Bonding', sub: '범프를 기판에 접합', dur: 6, cap: '양품 다이만 집어 뒤집은 뒤 솔더 범프를 패키지 기판 패드에 맞춰 올리고 리플로우로 접합합니다.' },
    { name: 'Underfill·Molding·Ball Attach', sub: '보호하고 외부 단자 형성', dur: 7, cap: '범프 사이를 언더필로 채워 응력을 흡수하고, 몰드 컴파운드로 덮은 뒤 기판 아래에 솔더볼(BGA)을 붙입니다. 레이저로 제품명과 Lot 번호를 마킹합니다.' },
    { name: 'Burn-in·Final Test', sub: '패키지 단위 선별', dur: 6, cap: '고온·고전압으로 초기 불량을 걸러내는 번인 후, 테스트 핸들러가 패키지를 소켓에 꽂아 최종 전기 검사와 속도 등급을 매깁니다.' },
    { name: 'Finished Chip', sub: '출하', dur: 1e9, cap: '' }
  ];

  let lot = null, stage = 0, st = 0, data = null, running = false, last = 0;

  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let x = seed || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; }; }

  function makeData(l) {
    const r = rng(hash(l.id));
    const R = 190, dw = 22, dh = 18;
    const dies = [];
    for (let y = -R; y < R; y += dh) for (let x = -R; x < R; x += dw) {
      const cs = [[x, y], [x + dw, y], [x, y + dh], [x + dw, y + dh]];
      if (cs.every(([a, b]) => Math.hypot(a, b) < R - 4)) dies.push({ x, y, bin: 1 });
    }
    // 불량 패턴: 가장자리 링 + 클러스터 + 랜덤
    const cx = (r() - 0.5) * 200, cy = (r() - 0.5) * 200;
    const qual = 1 - Math.min(0.08, l.reworks * 0.02);
    dies.forEach(d => {
      const mx = d.x + dw / 2, my = d.y + dh / 2;
      const rr = Math.hypot(mx, my) / R;
      const p = r();
      if (rr > 0.86 && p < 0.32) d.bin = 7;
      else if (Math.hypot(mx - cx, my - cy) < 38 && p < 0.55) d.bin = 4;
      else if (p > (0.955 - Math.max(0, 0.94 - (l.predYield || 0.94))) * qual) d.bin = r() < 0.5 ? 2 : 3;
    });
    // 서펜타인 순서
    const rows = {};
    dies.forEach(d => (rows[d.y] = rows[d.y] || []).push(d));
    const order = [];
    Object.keys(rows).map(Number).sort((a, b) => a - b).forEach((y, i) => {
      const row = rows[y].sort((a, b) => a.x - b.x);
      if (i % 2) row.reverse();
      order.push(...row);
    });
    const good = dies.filter(d => d.bin === 1).length;
    const edsYield = good / dies.length;
    const wafers = l.wafers;
    const goodDies = Math.round(good * wafers * (0.985 + r() * 0.01));
    const pkgGood = Math.round(goodDies * (0.986 + r() * 0.008));
    const ftGood = Math.round(pkgGood * (0.965 + r() * 0.02));
    const date = new Date();
    const ww = String(Math.ceil(((date - new Date(date.getFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0');
    return { dies: order, R, dw, dh, good, edsYield, wafers, goodDies, pkgGood, ftGood, dateCode: String(date.getFullYear()).slice(2) + ww, speedA: 0.62 + r() * 0.1 };
  }

  const BIN = { 1: ['#3E9A5C', '양품'], 2: ['#E3AE00', '누설 전류'], 3: ['#E26A1B', '속도 미달'], 4: ['#D62839', '기능 불량'], 7: ['#9AA6B1', '가장자리'] };

  function open(l) {
    lot = l;
    data = makeData(l);
    stage = 0; st = 0;
    document.getElementById('back-title').textContent = `${l.id} 후공정`;
    const tat = l.endT - l.startT;
    document.getElementById('back-sub').textContent =
      `${l.product} (${F.TECHS[l.tech || 'finfet'].name}) · Wafer ${l.wafers}장 · Fab 안에서 장비 ${l.trace.length}회 방문 · Rework ${l.reworks}회 · 시뮬 TAT ${Math.floor(tat / 60)}분 ${Math.floor(tat % 60)}초`;
    renderSteps();
    if (!dlg.open) dlg.showModal();
    resize();
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }
  F.openBackend = open;

  function renderSteps() {
    const ol = document.getElementById('back-steps');
    ol.innerHTML = STAGES.map((s, i) => `<li class="${i === stage ? 'on' : i < stage ? 'done' : ''}" data-i="${i}">${s.name}<small>${s.sub}</small></li>`).join('');
    document.getElementById('back-cap').textContent = STAGES[stage].cap;
  }
  document.getElementById('back-steps').addEventListener('click', e => {
    const li = e.target.closest('li'); if (!li) return;
    stage = +li.dataset.i; st = 0; renderSteps();
  });
  document.getElementById('back-skip').addEventListener('click', () => { if (stage < STAGES.length - 1) { stage++; st = 0; renderSteps(); } });
  document.getElementById('back-replay').addEventListener('click', () => { stage = 0; st = 0; renderSteps(); });
  document.getElementById('back-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { running = false; });

  let view = {};
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, r.width * dpr); canvas.height = Math.max(1, r.height * dpr);
    const s = Math.min(r.width / VW, r.height / VH);
    view = { dpr, s, ox: (r.width - VW * s) / 2, oy: (r.height - VH * s) / 2, w: r.width, h: r.height };
  }
  window.addEventListener('resize', () => { if (dlg.open) resize(); });

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    st += dt;
    if (st >= STAGES[stage].dur && stage < STAGES.length - 1) { stage++; st = 0; renderSteps(); }
    draw(now);
    requestAnimationFrame(loop);
  }

  function T(size, weight, color) { ctx.font = `${weight || 500} ${size}px ${FONT}`; ctx.fillStyle = color || '#1E2A36'; }
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

  function draw(now) {
    const v = view;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, v.w, v.h);
    ctx.setTransform(v.dpr * v.s, 0, 0, v.dpr * v.s, v.dpr * v.ox, v.dpr * v.oy);
    const p = Math.min(1, st / STAGES[stage].dur);
    [eds, grind, dice, flip, mold, finalTest, chip][stage](p, now);
  }

  function waferMap(cx, cy, opts) {
    const d = data;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#E9EDF0';
    ctx.beginPath(); ctx.arc(0, 0, d.R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#B7C1CA'; ctx.lineWidth = 1.5; ctx.stroke();
    // 노치
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, d.R, 6, 0, Math.PI * 2); ctx.fill();
    const tested = opts.tested === undefined ? d.dies.length : opts.tested;
    d.dies.forEach((die, i) => {
      if (opts.removed && die.bin === 1 && opts.removed(die)) return;
      const t = i < tested;
      ctx.fillStyle = t ? BIN[die.bin][0] : '#D6DCE1';
      if (opts.mono) ctx.fillStyle = die.bin === 1 ? '#8E99A4' : '#C9D0D6';
      ctx.fillRect(die.x + 1, die.y + 1, d.dw - 2, d.dh - 2);
      if (opts.xBad && die.bin !== 1) {
        ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(die.x + 5, die.y + 4); ctx.lineTo(die.x + d.dw - 5, die.y + d.dh - 4);
        ctx.moveTo(die.x + d.dw - 5, die.y + 4); ctx.lineTo(die.x + 5, die.y + d.dh - 4); ctx.stroke();
      }
    });
    ctx.restore();
  }

  function eds(p) {
    const d = data;
    const tested = Math.floor(ease(p * 1.08) * d.dies.length);
    waferMap(240, 235, { tested });
    // 프로브 카드
    const cur = d.dies[Math.min(tested, d.dies.length - 1)];
    if (tested < d.dies.length) {
      const x = 240 + cur.x, y = 235 + cur.y;
      ctx.strokeStyle = '#1F4FD8'; ctx.lineWidth = 2.5;
      ctx.strokeRect(x - 2, y - 2, d.dw + 4, d.dh + 4);
      ctx.fillStyle = 'rgba(31,79,216,.12)';
      ctx.fillRect(x - 30, y - 34, d.dw + 60, 26);
      ctx.strokeStyle = 'rgba(31,79,216,.6)'; ctx.lineWidth = 1;
      for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x - 20 + k * 12, y - 8); ctx.lineTo(x + 3 + k * 3, y + 4); ctx.stroke(); }
    }
    // 통계
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 7: 0 };
    d.dies.slice(0, tested).forEach(x => counts[x.bin]++);
    T(13, 600); ctx.fillText('Wafer #1 맵', 480, 70);
    T(12, 400, '#5D6A77'); ctx.fillText(`다이 ${d.dies.length}개 중 ${tested}개 검사`, 480, 92);
    T(40, 700); ctx.fillText(tested ? (counts[1] / tested * 100).toFixed(1) + '%' : '—', 480, 148);
    T(12, 400, '#5D6A77'); ctx.fillText('EDS Yield', 480, 168);
    let y = 205;
    Object.keys(BIN).forEach(b => {
      ctx.fillStyle = BIN[b][0]; ctx.fillRect(480, y - 10, 12, 12);
      T(13, 500); ctx.fillText(`빈 ${b}  ${BIN[b][1]}`, 500, y);
      ctx.textAlign = 'right'; ctx.fillText(String(counts[b]), 680, y); ctx.textAlign = 'left';
      y += 24;
    });
    T(12, 400, '#5D6A77');
    ctx.fillText(`Lot 전체 ${d.wafers}장 × ${d.dies.length} 다이 = ${d.wafers * d.dies.length} 다이를 같은 방식으로 검사`, 480, y + 16);
  }

  function grind(p, now) {
    const th = 120 - ease(p) * 104;
    const x0 = 160, w = 580, y0 = 300;
    // 테이프 + Wafer (뒤집힌 상태)
    ctx.fillStyle = '#9DB7C6'; ctx.fillRect(x0, y0, w, 8);
    ctx.fillStyle = '#AEB8C2'; ctx.fillRect(x0, y0 - th, w, th);
    ctx.fillStyle = '#5E6B78'; ctx.fillRect(x0, y0 - 6, w, 6);
    // Polish 휠
    const wx = x0 + 60 + ((Math.sin(now / 600) + 1) / 2) * (w - 120);
    ctx.fillStyle = '#6B7685';
    ctx.fillRect(wx - 70, y0 - th - 36, 140, 30);
    ctx.fillStyle = '#4D5866';
    for (let k = 0; k < 8; k++) ctx.fillRect(wx - 68 + ((k * 18 + now / 8) % 136), y0 - th - 10, 8, 4);
    ctx.fillStyle = '#C9D1D8'; ctx.fillRect(wx - 6, y0 - th - 90, 12, 54);
    T(14, 600); ctx.fillText(`두께 ${Math.round(775 - ease(p) * 675)} µm`, x0, 120);
    T(12, 400, '#5D6A77');
    ctx.fillText('위: Polish 휠  ·  회색: 실리콘(뒷면)  ·  짙은 층: 회로가 있는 앞면  ·  아래: 보호 테이프', x0, 360);
  }

  function dice(p) {
    const d = data;
    // 링 프레임 + 테이프
    ctx.fillStyle = '#EEF3F6'; ctx.beginPath(); ctx.arc(330, 235, 222, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8E9BA8'; ctx.lineWidth = 8; ctx.stroke();
    waferMap(330, 235, { xBad: true });
    // 절단선
    const xs = [], ys = [];
    d.dies.forEach(die => { xs.push(die.x); ys.push(die.y); });
    const ux = [...new Set(xs)].sort((a, b) => a - b), uy = [...new Set(ys)].sort((a, b) => a - b);
    const lines = [...uy.map(y => ({ h: true, v: y })), ...ux.map(x => ({ h: false, v: x }))];
    const n = Math.floor(ease(p * 1.1) * lines.length);
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
    lines.slice(0, n).forEach(l => {
      ctx.beginPath();
      if (l.h) { ctx.moveTo(330 - d.R, 235 + l.v); ctx.lineTo(330 + d.R, 235 + l.v); }
      else { ctx.moveTo(330 + l.v, 235 - d.R); ctx.lineTo(330 + l.v, 235 + d.R); }
      ctx.stroke();
    });
    if (n < lines.length) {
      const l = lines[n];
      const bx = l.h ? 330 - d.R + (p * 7 % 1) * 2 * d.R : 330 + l.v, by = l.h ? 235 + l.v : 235 - d.R + (p * 7 % 1) * 2 * d.R;
      ctx.fillStyle = '#1F4FD8'; ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
    }
    T(13, 600); ctx.fillText('블레이드 다이싱', 600, 90);
    T(12, 400, '#5D6A77');
    ctx.fillText(`절단선 ${Math.min(n, lines.length)} / ${lines.length}`, 600, 112);
    ctx.fillText(`양품 다이 ${d.good}개 (X 표시는 EDS 불량)`, 600, 134);
  }

  function dieSide(x, y, w, flipped, angle) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0);
    ctx.fillStyle = '#7C8896'; ctx.fillRect(-w / 2, -12, w, 24);
    ctx.fillStyle = '#3F4370'; ctx.fillRect(-w / 2, flipped ? 8 : -12, w, 4);
    ctx.fillStyle = '#B9BEC6';
    for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.arc(-w / 2 + 12 + k * (w - 24) / 8, flipped ? 15 : -15, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function substrate(x, y, w) {
    ctx.fillStyle = '#2F6E4E'; ctx.fillRect(x, y, w, 26);
    ctx.fillStyle = '#C9A44A';
    for (let k = 0; k < 9; k++) ctx.fillRect(x + w / 2 - 110 + 12 + k * 24.5 - 5, y - 2, 10, 3);
    ctx.fillStyle = '#245A40';
    for (let k = 0; k < 14; k++) ctx.fillRect(x + 10 + k * (w - 20) / 14, y + 6, 3, 14);
  }

  function zoomed(fn) {
    ctx.save(); ctx.translate(560, 250); ctx.scale(1.45, 1.45); ctx.translate(-640, -300); fn(); ctx.restore();
  }

  function flip(p) {
    zoomed(() => flipDraw(p));
    T(12, 400, '#5D6A77');
    ctx.fillText('왼쪽 위: 다이싱 테이프의 양품 다이  ·  아래: 패키지 기판', 60, 440);
  }
  function flipDraw(p) {
    // 테이프 위 다이들
    ctx.fillStyle = '#9DB7C6'; ctx.fillRect(300, 170, 300, 6);
    for (let k = 0; k < 5; k++) if (k !== 2 || p < 0.15) { ctx.fillStyle = '#7C8896'; ctx.fillRect(310 + k * 58, 148, 50, 22); }
    substrate(470, 330, 340);
    const a = ease((p - 0.15) / 0.55);
    const sx = 310 + 2 * 58 + 25, sy = 159, tx = 640, ty = 303;
    const x = sx + (tx - sx) * a, y = sy + (ty - sy) * a - Math.sin(a * Math.PI) * 60;
    const w = 50 + a * 170;
    dieSide(x, y, w, true, (1 - a) * Math.PI);
    if (p > 0.75) {
      ctx.fillStyle = `rgba(226,106,27,${0.35 * Math.sin((p - 0.75) / 0.25 * Math.PI)})`;
      ctx.fillRect(520, 280, 240, 50);
      T(12, 600, '#B05212'); ctx.fillText('리플로우 약 250℃', 580, 270);
    }
  }

  function pkgSide(p, stageMold) {
    const x = 470, y = 330, w = 340;
    substrate(x, y, w);
    dieSide(640, 303, 220, true, 0);
    // 언더필
    const u = stageMold ? ease(p / 0.3) : 1;
    ctx.fillStyle = 'rgba(120,150,170,.85)';
    ctx.fillRect(530, 315, 220 * u, 15);
    // 몰딩
    const m = stageMold ? ease((p - 0.35) / 0.3) : 1;
    if (m > 0) { ctx.globalAlpha = m * 0.82; ctx.fillStyle = '#2B3036'; ctx.fillRect(x + 6, 270, w - 12, 60); ctx.globalAlpha = 1; }
    // 볼
    const b = stageMold ? ease((p - 0.7) / 0.25) : 1;
    ctx.fillStyle = '#B9BEC6';
    for (let k = 0; k < 14; k++) {
      if (k / 14 > b) break;
      ctx.beginPath(); ctx.arc(x + 18 + k * (w - 36) / 13, y + 34, 8, 0, Math.PI * 2); ctx.fill();
    }
    return { u, m, b };
  }

  function mold(p) {
    let s;
    zoomed(() => { s = pkgSide(p, true); });
    T(13, 600);
    ctx.fillText(s.b > 0 ? '솔더볼 부착' : s.m > 0 ? '몰드 컴파운드' : '언더필 주입', 80, 120);
    T(12, 400, '#5D6A77');
    ctx.fillText('단면: 몰드(검정) / 다이(회색) / 범프 / 기판(초록) / 솔더볼', 80, 144);
    // 레이저 마킹 미리보기
    if (p > 0.9) {
      T(12, 600, '#1F4FD8'); ctx.fillText('레이저 마킹 →', 80, 300);
    }
  }

  function finalTest(p, now) {
    zoomed(() => {
      pkgSide(1, false);
      // 테스트 핸들러가 소켓에 누름
      ctx.strokeStyle = '#56636F'; ctx.lineWidth = 2;
      const py = 230 + Math.max(0, Math.sin(now / 300)) * 34;
      ctx.strokeRect(560, py - 30, 160, 26);
      ctx.fillStyle = '#C9D1D8'; ctx.fillRect(630, 140, 20, py - 170);
    });
    const d = data;
    const tested = Math.floor(ease(p) * d.pkgGood);
    const good = Math.floor(tested * (d.ftGood / d.pkgGood));
    T(13, 600); ctx.fillText('최종 테스트', 80, 110);
    T(32, 700); ctx.fillText(good.toLocaleString(), 80, 160);
    T(12, 400, '#5D6A77');
    ctx.fillText(`합격 / 검사 ${tested.toLocaleString()}개`, 80, 182);
    ctx.fillText(`번인 125℃ · 기능 · 속도 등급`, 80, 204);
    const a = Math.floor(good * d.speedA), b = good - a;
    T(12, 500); ctx.fillText(`등급 A (고속) ${a.toLocaleString()}`, 80, 236); ctx.fillText(`등급 B ${b.toLocaleString()}`, 80, 256);
  }

  function chip(p, now) {
    const d = data;
    // 다이 평면도
    const x0 = 60, y0 = 70, s = 230;
    ctx.fillStyle = '#5B6573'; ctx.fillRect(x0, y0, s, s);
    const blocks = [
      [8, 8, 100, 100, '#7E5E9E', 'CPU 0'], [114, 8, 100, 100, '#7E5E9E', 'CPU 1'],
      [8, 114, 100, 54, '#3F7D9A', 'SRAM'], [114, 114, 100, 54, '#3F7D9A', 'SRAM'],
      [8, 174, 140, 48, '#9A6A2A', 'GPU'], [154, 174, 60, 48, '#3F7D3A', 'PHY']
    ];
    blocks.forEach(([bx, by, bw, bh, c, n]) => {
      ctx.fillStyle = c; ctx.fillRect(x0 + bx, y0 + by, bw, bh);
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.6;
      for (let k = 6; k < bw; k += 6) { ctx.beginPath(); ctx.moveTo(x0 + bx + k, y0 + by); ctx.lineTo(x0 + bx + k, y0 + by + bh); ctx.stroke(); }
      T(11, 600, '#FFFFFF'); ctx.fillText(n, x0 + bx + 6, y0 + by + 16);
    });
    ctx.fillStyle = 'rgba(205,210,216,.8)';
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { ctx.beginPath(); ctx.arc(x0 + 12 + i * 18.8, y0 + 12 + j * 18.8, 2, 0, Math.PI * 2); ctx.fill(); }
    T(12, 400, '#5D6A77'); ctx.fillText('다이 평면 (범프 위치 점선)', x0, y0 + s + 22);

    // 패키지 (등각)
    const cx = 560, cy = 210;
    const iso = (x, y, z) => [cx + (x - y) * 0.86, cy + (x + y) * 0.5 - z];
    const poly = (pts, fill) => { ctx.beginPath(); pts.forEach((q, i) => { const [a, b] = iso(...q); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    const S = 120, h = 14, hs = 10;
    poly([[-S, -S, 0], [S, -S, 0], [S, S, 0], [-S, S, 0]], '#245A40');
    poly([[-S, S, 0], [S, S, 0], [S, S, -hs], [-S, S, -hs]], '#1D4733');
    poly([[S, -S, 0], [S, S, 0], [S, S, -hs], [S, -S, -hs]], '#2A6448');
    const M = 92;
    poly([[-M, M, 0], [M, M, 0], [M, M, h], [-M, M, h]], '#1F2328');
    poly([[M, -M, 0], [M, M, 0], [M, M, h], [M, -M, h]], '#2A2F35');
    poly([[-M, -M, h], [M, -M, h], [M, M, h], [-M, M, h]], '#353B42');
    // 마킹
    ctx.save();
    const [mx, my] = iso(0, 0, h);
    ctx.translate(mx, my);
    ctx.transform(0.86, 0.5, -0.86, 0.5, 0, 0);
    ctx.fillStyle = 'rgba(226,232,238,.85)';
    ctx.font = `700 22px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(lot.product, 0, -14);
    ctx.font = `500 15px ${FONT}`;
    ctx.fillText(`${lot.id}  ${d.dateCode}`, 0, 10);
    ctx.fillText('FAB SIM', 0, 32);
    ctx.textAlign = 'left';
    ctx.beginPath(); ctx.arc(-72, -66, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 광택
    const g = (Math.sin(now / 900) + 1) / 2;
    ctx.globalAlpha = 0.12; poly([[-M + g * 120, -M, h], [-M + g * 120 + 30, -M, h], [-M + g * 120 + 30, M, h], [-M + g * 120, M, h]], '#FFFFFF'); ctx.globalAlpha = 1;

    // 요약
    const rows = [
      ['투입 Wafer', `${d.wafers}장`],
      ['Wafer당 다이', `${d.dies.length}개`],
      ['EDS Yield', `${(d.edsYield * 100).toFixed(1)}%`],
      ['패키지 투입', `${d.goodDies.toLocaleString()}개`],
      ['최종 양품', `${d.ftGood.toLocaleString()}개`],
      ['Fab 안 장비 방문', `${lot.trace.length}회 (Rework ${lot.reworks})`]
    ];
    rows.forEach(([k, val], i) => {
      const x = 380 + (i % 3) * 170, y = 390 + Math.floor(i / 3) * 40;
      T(11.5, 400, '#5D6A77'); ctx.fillText(k, x, y);
      T(16, 700); ctx.fillText(val, x, y + 20);
    });
  }

  // 디버그: 특정 단계·진행률로 한 프레임 그리기
  function debugDraw(stg, prog) { stage = stg; st = prog * Math.min(STAGES[stg].dur, 10); renderSteps(); draw(performance.now()); }
  F.backend = { open, debugDraw };
})(window.FAB);
