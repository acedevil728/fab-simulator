/* 대시보드: 현황(WIP 분포·OEE·E10·추세) · 병목 스케줄러(간트) · 설정 비교 실험(A/B) */
(function (F) {
  const S = F.S, L = F.L, G = F.GROUPS;
  const $ = id => document.getElementById(id);
  const FONT = '"IBM Plex Sans KR", "Malgun Gothic", sans-serif';
  const dlg = $('dlg-dash');
  let tab = 'kpi';

  function fit(c, h) {
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(10, r.width), H = h || Math.max(10, r.height);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    return { x, W, H };
  }
  const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const pct = v => (v === null || v === undefined || isNaN(v)) ? '—' : Math.round(v * 100) + '%';

  document.querySelectorAll('.dtabs button').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.d;
    document.querySelectorAll('.dtabs button').forEach(x => x.classList.toggle('on', x === b));
    ['kpi', 'sched', 'exp'].forEach(k => ($('d-' + k).hidden = k !== tab));
    render();
  }));
  $('dash-close').addEventListener('click', () => dlg.close());

  // ---------- 현황 ----------
  const GROUP_ORDER = ['DIF', 'CLN', 'PHO', 'EUV', 'ETC', 'IMP', 'SRT', 'CVD', 'MET', 'CMP', 'MEA'];
  function groupStats() {
    const out = {};
    GROUP_ORDER.forEach(g => {
      const tools = L.toolsByGroup[g] || [];
      const st = { PRD: 0, SBY: 0, ENG: 0, SDT: 0, UDT: 0 };
      let ideal = 0, done = 0, bad = 0;
      tools.forEach(t => { Object.keys(st).forEach(k => (st[k] += (t.st && t.st[k]) || 0)); ideal += t.ideal || 0; done += t.wafersDone || 0; bad += t.badW || 0; });
      const tot = Object.values(st).reduce((a, b) => a + b, 0) || 1;
      const A = (st.PRD + st.SBY) / tot;
      const P = st.PRD > 0 ? Math.min(1, ideal / st.PRD) : null;
      const Q = done > 0 ? Math.max(0, 1 - bad / done) : null;
      const U = st.PRD / tot;
      out[g] = { st, tot, A, P, Q, U, oee: P !== null && Q !== null ? A * P * Q * U / Math.max(A, 1e-6) : null, n: tools.length };
    });
    return out;
  }
  function renderKpi() {
    const k = F.kpis();
    const tput = S.t > 60 ? S.moves / S.t : 0; // 무브/초
    const ctStep = tput > 0 ? k.wip / tput : 0; // 리틀의 법칙: 스텝당 사이클 타임
    const raw = F.ROUTE.reduce((a, s) => a + G[s.group].time * F.CFG.procScale, 0) / F.ROUTE.length;
    const xf = raw > 0 && ctStep > 0 ? ctStep / raw : null;
    const gs = groupStats();
    const allPRD = GROUP_ORDER.reduce((a, g) => a + gs[g].st.PRD, 0), allTot = GROUP_ORDER.reduce((a, g) => a + gs[g].tot, 0);
    const cards = [
      ['WIP', k.wip + '랏', '팹 안에 있는 랏 (모니터 제외)'],
      ['처리량', (tput * 1000).toFixed(0) + ' 무브', '시뮬 1000초당 스텝 완료'],
      ['스텝당 사이클', ctStep ? ctStep.toFixed(0) + '초' : '—', 'WIP ÷ 처리량 (리틀의 법칙)'],
      ['X-factor', xf ? xf.toFixed(1) : '—', '사이클 ÷ 순수 처리 시간'],
      ['예상 TAT', ctStep ? fmtT(ctStep * F.ROUTE.length) : '—', `${F.ROUTE.length}스텝 기준`],
      ['장비 가동', pct(allPRD / allTot), 'E10 PRD 비율'],
      ['OHT 가동', pct(k.ohtUtil), '작업 중 시간 비율'],
      ['팹 아웃', k.out + '랏', k.yield ? `예측 수율 평균 ${(k.yield * 100).toFixed(1)}%` : '']
    ];
    $('d-cards').innerHTML = cards.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}</dd><small>${c}</small></div>`).join('');
    drawWip(); drawOee(gs); drawE10(gs); drawTrend();
    const st = S.stats;
    const ev = [['SPC 이탈', st.ooc], ['리워크 판정', st.reworks], ['랏 분할 / 병합', `${st.splits} / ${st.merges}`], ['스크랩 웨이퍼', st.scrapped], ['Q-time 위반', st.qviol],
      ['FDC 인터락', st.fdcAlarms], ['OHT 고장', st.ohtFails], ['레티클 셋업', st.setups], ['PM 인증 (실패)', `${st.quals} (${st.qualFails})`], ['계측 생략(샘플링)', st.skipped], ['빈 FOUP 부족', st.noFoup], ['빈 FOUP 보유', S.empties.length],
      ['배치 (평균 랏)', `${st.batches} (${st.batches ? (st.batchLots / st.batches).toFixed(2) : '—'})`], ['레티클 반송', st.retMoves], ['레티클 대기', st.retWaits], ['스캐너 지정 디스패치', st.dedicated]];
    $('d-events').innerHTML = ev.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  }
  function drawWip() {
    const { x: c, W, H } = fit($('d-wip'));
    const n = F.ROUTE.length;
    const cnt = new Array(n).fill(0), hot = new Array(n).fill(0), hold = new Array(n).fill(0);
    S.lots.filter(F.isWip).forEach(l => {
      const st = F.curStep(l);
      const i = st && st.no ? st.no - 1 : Math.min(n - 1, l.xsNo);
      cnt[i]++; if (l.prio === 'hot') hot[i]++; if (l.hold) hold[i]++;
    });
    const max = Math.max(3, ...cnt);
    const left = 26, bw = (W - left - 6) / n, ph = H - 34;
    c.font = `500 10px ${FONT}`; c.fillStyle = '#8C98A4';
    for (let v = 0; v <= max; v += Math.ceil(max / 3)) { const y = 6 + ph - v / max * ph; c.fillText(v, 4, y + 3); c.strokeStyle = '#EEF1F3'; c.beginPath(); c.moveTo(left, y); c.lineTo(W - 6, y); c.stroke(); }
    F.ROUTE.forEach((s, i) => {
      const x = left + i * bw;
      c.fillStyle = '#F3F5F7'; c.fillRect(x + 0.5, 6, bw - 1, ph);
      if (!cnt[i]) return;
      const h = cnt[i] / max * ph;
      c.fillStyle = G[s.group].color; c.fillRect(x + 0.5, 6 + ph - h, bw - 1, h);
      if (hold[i]) { c.fillStyle = '#E26A1B'; c.fillRect(x + 0.5, 6 + ph - h, bw - 1, 3); }
    });
    // 구간 표시
    const seg = [['핀', 'clean0'], ['STI', 'liner'], ['웰', 'nw_ph'], ['더미 게이트', 'pg_clean'], ['S/D 에피', 'nsd_ph'], ['RMG', 'dp_rm'], ['컨택', 'ild1'], ['M1', 'imd1'], ['M2', 'imd2'], ['M3', 'imd3']];
    c.fillStyle = '#5D6A77'; c.font = `500 10.5px ${FONT}`;
    seg.forEach(([name, key]) => { const i = F.STEP_NO[key] - 1; const x = left + i * bw; c.fillRect(x, H - 26, 1, 8); c.fillText(name, x + 3, H - 17); });
    c.fillStyle = '#8C98A4'; c.fillText('스텝 →  (막대 색 = 다음 장비 그룹, 위 주황 = 홀드 포함)', left, H - 3);
  }
  function drawOee(gs) {
    const { x: c, W, H } = fit($('d-oee'));
    const rowH = (H - 20) / GROUP_ORDER.length, left = 74;
    c.font = `500 10.5px ${FONT}`;
    GROUP_ORDER.forEach((g, i) => {
      const y = 4 + i * rowH, s = gs[g];
      c.fillStyle = '#3A4754'; c.textAlign = 'right'; c.fillText(G[g].name, left - 6, y + rowH / 2 + 3); c.textAlign = 'left';
      const bw = (W - left - 200);
      c.fillStyle = '#EEF1F3'; c.fillRect(left, y + 3, bw, rowH - 6);
      const oee = s.U * (s.P || 0) * (s.Q === null ? 1 : s.Q);
      c.fillStyle = G[g].color; c.fillRect(left, y + 3, bw * oee, rowH - 6);
      c.fillStyle = '#1E2A36';
      c.fillText(`${pct(oee)}  A ${pct(s.A)} · P ${pct(s.P)} · Q ${pct(s.Q)}`, left + bw + 6, y + rowH / 2 + 3);
    });
    c.fillStyle = '#8C98A4'; c.fillText('OEE = 가동(PRD 비율) × 성능(이상 처리시간/실제) × 품질(양품 웨이퍼 비율)', left, H - 4);
  }
  const E10C = { PRD: '#2EA05A', SBY: '#E3AE00', ENG: '#8E59C9', SDT: '#2F6FE0', UDT: '#E03131' };
  function drawE10(gs) {
    const { x: c, W, H } = fit($('d-e10'));
    const rowH = (H - 20) / GROUP_ORDER.length, left = 74, bw = W - left - 8;
    c.font = `500 10.5px ${FONT}`;
    GROUP_ORDER.forEach((g, i) => {
      const y = 4 + i * rowH, s = gs[g];
      c.fillStyle = '#3A4754'; c.textAlign = 'right'; c.fillText(G[g].name, left - 6, y + rowH / 2 + 3); c.textAlign = 'left';
      let x = left;
      ['PRD', 'SBY', 'ENG', 'SDT', 'UDT'].forEach(k => { const w = bw * s.st[k] / s.tot; c.fillStyle = E10C[k]; c.fillRect(x, y + 3, w, rowH - 6); x += w; });
    });
    let x = left;
    ['PRD 생산', 'SBY 대기', 'ENG 인증', 'SDT PM', 'UDT 고장'].forEach((n, i) => { c.fillStyle = Object.values(E10C)[i]; c.fillRect(x, H - 11, 9, 9); c.fillStyle = '#5D6A77'; c.fillText(n, x + 12, H - 3); x += 70; });
  }
  function drawTrend() {
    const { x: c, W, H } = fit($('d-trend'));
    const s = S.series;
    if (s.length < 2) { c.fillStyle = '#8C98A4'; c.font = `500 12px ${FONT}`; c.fillText('15초마다 기록합니다. 잠시 뒤에 추세가 나타납니다.', 10, 20); return; }
    const panels = [
      ['WIP (랏)', p => p.wip, '#1E2A36'],
      ['처리량 (15초당 무브)', (p, i) => i ? p.moves - s[i - 1].moves : 0, '#1F4FD8'],
      ['OHT 작업 비율', p => p.oht, '#1E7F86'],
      ['장비 PRD 비율', p => p.prd, '#2EA05A']
    ];
    const pw = (W - 10) / panels.length;
    panels.forEach(([name, fn, col], k) => {
      const x0 = 5 + k * pw, vals = s.map(fn);
      const lo = Math.min(...vals), hi = Math.max(...vals) || 1;
      c.fillStyle = '#5D6A77'; c.font = `500 10.5px ${FONT}`; c.fillText(`${name}  ${typeof vals[vals.length - 1] === 'number' ? (vals[vals.length - 1] < 1.01 && hi <= 1 ? pct(vals[vals.length - 1]) : vals[vals.length - 1].toFixed(0)) : ''}`, x0 + 4, 12);
      c.strokeStyle = '#EEF1F3'; c.strokeRect(x0 + 2, 18, pw - 10, H - 24);
      c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath();
      vals.forEach((v, i) => { const X = x0 + 4 + i / (vals.length - 1) * (pw - 14), Y = 20 + (1 - (v - lo) / (hi - lo || 1)) * (H - 30); i ? c.lineTo(X, Y) : c.moveTo(X, Y); });
      c.stroke();
    });
  }

  // ---------- 병목 스케줄러 ----------
  function renderSched() {
    const info = S.sched.info;
    const line = g => { const i = info[g]; if (!i) return ''; return `<div class="sinfo ${i.feed ? 'feed' : ''}"><b>${G[g].name}</b> 대기 ${i.queue} · 반송 중 ${i.inbound} · 1스텝 뒤 도착 예정 ${i.upcoming} · 목표 버퍼 ${i.target}랏 → ${i.feed ? '<em>병목 공급 모드: 상류 장비가 이 그룹으로 갈 랏을 먼저 처리</em>' : '버퍼 충분'}</div>`; };
    $('d-schedinfo').innerHTML = line('EUV') + line('PHO') +
      `<div class="sinfo">레티클 셋업 ${S.stats.setups}회 · 장비별 굶은 시간: ${[...(L.toolsByGroup.EUV || []), ...(L.toolsByGroup.PHO || [])].map(t => `${t.id} ${Math.round(t.starve || 0)}s`).join(', ')}</div>`;
    $('flag-lookahead2').checked = F.FLAGS.lookahead;
    // 배치 퍼니스
    const furn = (L.toolsByGroup.DIF || []).filter(t => t.batchCap);
    $('d-batch').innerHTML = furn.map(t => `<div class="bt"><b>${t.id}</b> <span class="st">${t.state}</span> 처리 중: ${t.batch ? t.batch.map(l => l.id).join(', ') + ` (${t.batch.length}랏)` : '—'} · 버퍼: ${t.buffer.map(l => `${l.id}(${F.curStep(l).name}, ${Math.round(S.t - l.batchSince)}s)`).join(', ') || '비어 있음'}</div>`).join('') +
      `<p class="hint">배치 크기 최대 ${F.CFG.batchMax}랏, 최대 대기 ${F.CFG.batchMaxWait}s. 가득 차거나, Q-time이 임박하거나, 최대 대기를 넘기거나, 더 올 랏이 없으면 바로 시작합니다. 지금까지 ${S.stats.batches}배치, 평균 ${S.stats.batches ? (S.stats.batchLots / S.stats.batches).toFixed(2) : '—'}랏. 이 팹은 스텝 115개에 WIP가 46랏뿐이라 같은 스텝 랏이 동시에 모이기 어렵습니다 — 설정 비교 실험에서 WIP 상한을 올리면 배치가 커집니다.</p>`;
    // 레티클 위치
    const byLoc = {};
    Object.values(S.reticles).forEach(r => (byLoc[r.loc] = byLoc[r.loc] || []).push(r));
    const locs = ['LIB', ...[...(L.toolsByGroup.EUV || []), ...(L.toolsByGroup.PHO || [])].map(t => t.id)];
    $('d-ret').innerHTML = locs.map(loc => {
      const t = L.toolById[loc];
      const rs = (byLoc[loc] || []).map(r => `<span class="ret ${t && t.reticle === r.key ? 'on' : ''}" title="반송 ${r.moves}회">R-${r.key.toUpperCase()}</span>`).join('');
      return `<div class="rl"><b>${loc === 'LIB' ? '레티클 스토커' : loc}</b>${rs || '<span class="hint">비어 있음</span>'}</div>`;
    }).join('') + `<p class="hint">레티클은 한 장씩입니다. 다른 스캐너에 있으면 레티클 포드로 옮기고(5~7s), 그 스캐너가 지금 쓰는 중이면 끝날 때까지 기다립니다. 스캐너마다 내부 슬롯 ${F.CFG.retSlots}개. 진한 색이 스테이지에 올라간 레티클. 반송 ${S.stats.retMoves}회, 대기 ${S.stats.retWaits}회.</p>`;
    const { x: c, W, H } = fit($('d-gantt'));
    const tools = [...(L.toolsByGroup.EUV || []), ...(L.toolsByGroup.PHO || [])];
    const left = 70, horizon = 240, rowH = Math.min(34, (H - 30) / tools.length), sx = (W - left - 10) / horizon;
    c.font = `500 10.5px ${FONT}`;
    for (let s = 0; s <= horizon; s += 30) { const x = left + s * sx; c.strokeStyle = '#EEF1F3'; c.beginPath(); c.moveTo(x, 4); c.lineTo(x, H - 18); c.stroke(); c.fillStyle = '#8C98A4'; c.fillText(`+${s}s`, x - 8, H - 5); }
    tools.forEach((t, i) => {
      const y = 6 + i * rowH;
      c.fillStyle = G[t.group].color; c.fillRect(left - 64, y + 4, 4, rowH - 8);
      c.fillStyle = '#1E2A36'; c.fillText(t.id, left - 56, y + rowH / 2 + 1);
      c.fillStyle = '#8C98A4'; c.font = `500 9px ${FONT}`; c.fillText(t.reticle ? 'R-' + t.reticle.toUpperCase() : '', left - 56, y + rowH / 2 + 11); c.font = `500 10.5px ${FONT}`;
      if (!F.toolUp(t)) { c.fillStyle = t.state === 'ENG' ? 'rgba(142,89,201,.18)' : 'rgba(224,49,49,.12)'; c.fillRect(left, y + 3, Math.min(horizon, Math.max(0, (t.downUntil || S.t + 30) - S.t)) * sx, rowH - 6); c.fillStyle = '#E03131'; c.fillText(t.state, left + 4, y + rowH / 2 + 4); }
      if (t.cur) {
        const rem = Math.max(0, t.phaseT - S.t);
        c.fillStyle = '#2EA05A'; c.fillRect(left, y + 3, Math.min(horizon, rem) * sx, rowH - 6);
        c.fillStyle = '#FFFFFF'; c.fillText(t.cur.id, left + 3, y + rowH / 2 + 4);
      }
      (S.sched.plan[t.id] || []).forEach(p => {
        const x = left + p.start * sx;
        if (p.start > horizon) return;
        if (p.setup) { c.fillStyle = '#F3D7C4'; c.fillRect(x, y + 3, p.setup * sx, rowH - 6); }
        const w = Math.min(horizon - p.start - p.setup, p.dur) * sx;
        c.fillStyle = p.upcoming ? 'rgba(68,89,108,.35)' : p.hot ? '#F2A0A8' : '#B9C6D3';
        c.fillRect(x + p.setup * sx, y + 3, Math.max(0, w), rowH - 6);
        c.strokeStyle = '#FFFFFF'; c.strokeRect(x + p.setup * sx, y + 3, Math.max(0, w), rowH - 6);
        c.fillStyle = '#1E2A36'; if (w > 40) c.fillText(p.lot, x + p.setup * sx + 3, y + rowH / 2 + 4);
      });
    });
  }
  $('flag-lookahead2').addEventListener('change', e => setFlag('lookahead', e.target.checked));

  // ---------- 실험 ----------
  const FLAG_NAMES = { r2r: 'R2R 제어', fdc: 'FDC 감시', vm: '가상 계측(VM)', sampling: '동적 샘플링', lookahead: '병목 선행 스케줄' };
  function setFlag(k, v) {
    F.FLAGS[k] = v;
    F.log('MES', `제어 설정 변경: ${FLAG_NAMES[k]} ${v ? '켬' : '끔'}`, null, 'warn');
    syncFlags();
  }
  function syncFlags() {
    Object.keys(FLAG_NAMES).forEach(k => { const e = $('live-' + k); if (e) e.checked = F.FLAGS[k]; });
  }
  $('live-flags').innerHTML = Object.keys(FLAG_NAMES).map(k => `<label><input type="checkbox" id="live-${k}"> ${FLAG_NAMES[k]}</label>`).join('');
  Object.keys(FLAG_NAMES).forEach(k => $('live-' + k).addEventListener('change', e => setFlag(k, e.target.checked)));
  syncFlags();

  function cfgForm(id, preset) {
    return `<fieldset id="cfg-${id}"><legend>설정 ${id}</legend>` +
      Object.keys(FLAG_NAMES).map(k => `<label><input type="checkbox" data-f="${k}" ${preset.flags[k] ? 'checked' : ''}> ${FLAG_NAMES[k]}</label>`).join('') +
      `<label>OHT 대수 <select data-n="vehicles">${[24, 30, 36, 42].map(v => `<option ${v === preset.vehicles ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` +
      `<label>WIP 상한 <select data-n="wipMax">${[34, 46, 58].map(v => `<option ${v === preset.wipMax ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` +
      `<label>EUV 스캐너 <select data-n="euv">${[1, 2, 3].map(v => `<option ${v === preset.euv ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` +
      `<div class="prog"><i id="prog-${id}"></i></div></fieldset>`;
  }
  const base = { flags: { r2r: true, fdc: true, vm: true, sampling: true, lookahead: true }, vehicles: 36, wipMax: 46, euv: 2 };
  $('exp-forms').innerHTML = cfgForm('A', base) + cfgForm('B', { ...base, flags: { ...base.flags, r2r: false } });
  function readCfg(id) {
    const fs = $('cfg-' + id), flags = {};
    fs.querySelectorAll('[data-f]').forEach(e => (flags[e.dataset.f] = e.checked));
    const o = { flags };
    fs.querySelectorAll('[data-n]').forEach(e => (o[e.dataset.n] = +e.value));
    return o;
  }
  let running = false;
  const results = {};
  $('exp-run').addEventListener('click', () => {
    if (running) return;
    running = true;
    $('exp-run').disabled = true;
    $('exp-result').innerHTML = '<p class="hint">두 설정을 같은 난수 씨앗으로 따로 돌리는 중입니다. 보고 있는 팹은 그대로 진행됩니다.</p>';
    const dur = +$('exp-dur').value, seed = Math.floor(Math.random() * 1e9);
    ['A', 'B'].forEach(id => {
      results[id] = null;
      $('prog-' + id).style.width = '0%';
      const old = document.getElementById('runner-' + id); if (old) old.remove();
      const fr = document.createElement('iframe');
      fr.id = 'runner-' + id; fr.style.display = 'none';
      fr.src = 'runner.html#' + encodeURIComponent(JSON.stringify({ id, cfg: readCfg(id), dur, seed }));
      document.body.appendChild(fr);
    });
  });
  window.addEventListener('message', ev => {
    const d = ev.data; if (!d || !d.run) return;
    if (d.progress !== undefined) $('prog-' + d.run).style.width = Math.round(d.progress * 100) + '%';
    if (d.done) {
      results[d.run] = d.k;
      const fr = document.getElementById('runner-' + d.run); if (fr) fr.remove();
      if (results.A && results.B) { running = false; $('exp-run').disabled = false; showResults(); }
    }
  });
  function showResults() {
    const a = results.A, b = results.B;
    const rows = [
      ['무브 (스텝 완료)', 'moves', 1, true], ['팹 아웃 랏', 'out', 1, true], ['예측 수율 (출하 랏 평균)', 'yield', 100, true, '%'],
      ['SPC 이탈', 'ooc', 1, false], ['리워크 판정', 'reworks', 1, false], ['랏 분할', 'splits', 1, false], ['스크랩 웨이퍼', 'scrapped', 1, false],
      ['Q-time 위반', 'qviol', 1, false], ['FDC 인터락', 'fdcAlarms', 1, false], ['레티클 셋업', 'setups', 1, false], ['계측 생략', 'skipped', 1, null],
      ['EUV 가동률', 'euvUtil', 100, true, '%'], ['장비 가동률', 'toolUtil', 100, true, '%'], ['OHT 가동률', 'ohtUtil', 100, null, '%'], ['빈 FOUP 부족', 'noFoup', 1, false]
    ];
    const v = (k, s, x) => x[k] === null || x[k] === undefined ? '—' : (x[k] * s).toFixed(s === 100 ? 1 : 0);
    $('exp-result').innerHTML = `<table><thead><tr><th>지표</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>` +
      rows.map(([n, k, s, up, u]) => {
        const d = (b[k] === null || a[k] === null) ? null : (b[k] - a[k]) * s;
        const good = d === null || up === null || Math.abs(d) < 1e-9 ? '' : ((d > 0) === up ? 'good' : 'bad');
        return `<tr><td>${n}</td><td>${v(k, s, a)}${u || ''}</td><td>${v(k, s, b)}${u || ''}</td><td class="${good}">${d === null ? '—' : (d > 0 ? '+' : '') + d.toFixed(s === 100 ? 1 : 0)}${u || ''}</td></tr>`;
      }).join('') + `</tbody></table><p class="hint">같은 씨앗이라도 설정이 달라지면 사건 순서가 바뀌어 우연한 차이가 섞입니다. 실험 시간을 길게 할수록 차이가 믿을 만해집니다. 초록 = B가 나음, 빨강 = B가 나쁨.</p>`;
  }

  function render() {
    if (!dlg.open) return;
    if (tab === 'kpi') renderKpi();
    else if (tab === 'sched') renderSched();
  }
  F.dash = {
    open() { if (!dlg.open) dlg.showModal(); syncFlags(); render(); },
    render,
    setFlag
  };
})(window.FAB);
