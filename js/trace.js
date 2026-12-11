/* 재진입 경로 차트: x = 방문 순서, y = 장비 그룹 */
(function (F) {
  const G = F.GROUPS, CATS = F.CATS;
  const canvas = document.getElementById('trace');
  const ctx = canvas.getContext('2d');
  const ROWS = ['CLN', 'DIF', 'PHO', 'EUV', 'MEA', 'ETC', 'IMP', 'SRT', 'CVD', 'MET', 'CMP'];
  let v = {};

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, r.width * dpr); canvas.height = Math.max(1, r.height * dpr);
    v = { w: r.width, h: r.height, dpr };
  }

  function draw(lot, now) {
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, v.w, v.h);
    if (!lot) return;
    const left = 86, right = 14, top = 10, bottom = 22;
    const pw = v.w - left - right, ph = v.h - top - bottom;
    const rowH = ph / ROWS.length;
    const rowY = g => top + rowH * (ROWS.indexOf(g) + 0.5);

    // 행 라벨
    ctx.font = '500 10.5px "IBM Plex Sans KR", sans-serif';
    ctx.textBaseline = 'middle';
    ROWS.forEach((g, i) => {
      const y = rowY(g);
      if (i % 2 === 0) { ctx.fillStyle = '#F6F8F9'; ctx.fillRect(left, y - rowH / 2, pw, rowH); }
      ctx.fillStyle = G[g].color;
      ctx.fillRect(left - 10, y - 4, 5, 8);
      ctx.fillStyle = '#3A4754';
      ctx.textAlign = 'right';
      ctx.fillText(G[g].name, left - 14, y);
    });
    ctx.textAlign = 'left';

    // 점: 지나온 방문 + 남은 Route
    const past = lot.trace.map(t => ({ g: t.group, rw: t.rework, name: t.name }));
    const curIdx = past.length - (lot.state === 'PROC' ? 1 : 0);
    const future = lot.route.slice(lot.idx + (lot.state === 'PROC' ? 1 : 0)).map(s => ({ g: s.group, rw: !!s.rework, name: s.name, future: true }));
    const pts = [...past, ...future];
    const n = Math.max(pts.length, F.routeOf(lot).length);
    const xOf = i => left + 6 + (i / (n - 1)) * (pw - 12);
    lastPts = { xOf, past, n: pts.length };

    // x 눈금
    ctx.fillStyle = '#8C98A4';
    ctx.font = '500 10.5px "IBM Plex Sans KR", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < n; i += 10) ctx.fillText(String(i + 1), xOf(i), v.h - 9);
    ctx.textAlign = 'left';

    // 선
    const drawSeg = (a, b, color, dash, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = a; i <= b && i < pts.length; i++) {
        const x = xOf(i), y = rowY(pts[i].g);
        if (i === a) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    drawSeg(Math.max(0, curIdx - 1), pts.length - 1, '#C9D1D8', [3, 3], 1.2);
    drawSeg(0, Math.max(0, curIdx - (lot.state === 'PROC' ? 0 : 1)), '#1E2A36', [], 1.4);

    pts.forEach((p, i) => {
      const x = xOf(i), y = rowY(p.g);
      if (p.future) {
        ctx.fillStyle = p.rw ? 'rgba(226,106,27,.5)' : '#C9D1D8';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      } else {
        ctx.fillStyle = p.rw ? '#E26A1B' : G[p.g].color;
        ctx.beginPath(); ctx.arc(x, y, p.rw ? 3.6 : 2.8, 0, Math.PI * 2); ctx.fill();
      }
    });
    // 현재 위치
    const ci = Math.min(curIdx, pts.length - 1);
    if (ci >= 0 && lot.state !== 'SHIP') {
      const x = xOf(ci), y = rowY(pts[ci].g);
      const r = 5 + (Math.sin(now / 220) + 1) * 2;
      ctx.strokeStyle = '#1F4FD8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.textBaseline = 'alphabetic';
  }

  // 점을 누르면 그 Step의 공정 상세
  let lastPts = null;
  canvas.addEventListener('click', ev => {
    const lot = F.lotById(F.selected);
    if (!lot || !lastPts) return;
    const r = canvas.getBoundingClientRect();
    const mx = ev.clientX - r.left;
    const { xOf, past, n } = lastPts;
    let best = -1, bd = 1e9;
    for (let i = 0; i < n; i++) { const d = Math.abs(xOf(i) - mx); if (d < bd) { bd = d; best = i; } }
    if (best < 0 || bd > 8) return;
    let step;
    if (best < past.length) {
      const tr = lot.trace[best];
      const R = F.routeOf(lot);
      step = (tr.no && R[tr.no - 1]) || lot.route.find(s => s.name === tr.name) || R.find(s => s.group === tr.group);
    } else step = lot.route[lot.idx + (lot.state === 'PROC' ? 1 : 0) + (best - past.length)];
    if (step) F.stepDetail.open(step, lot);
  });
  canvas.addEventListener('mousemove', ev => { canvas.style.cursor = lastPts ? 'pointer' : 'default'; });
  window.addEventListener('resize', resize);
  F.trace = { resize, draw };
})(window.FAB);
