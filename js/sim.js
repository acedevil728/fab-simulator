/* 시뮬레이션 엔진: MES · RTD(병목 선행 스케줄) · MCS(Stocker Crane) · OCS/OHT(고장 우회) · 장비(E10) · Sorter · 빈 FOUP */
(function (F) {
  const L = F.L, G = F.GROUPS;
  const OV = F.OVERRIDE || {};

  const CFG = {
    vehicles: OV.vehicles || 36,
    vmaxSpine: 80, vmaxBay: 45, vCurve: 16, acc: 32, dec: 60,
    vehLen: 22, safeGap: 30, lookahead: 170, lockDist: 46,
    hoistDur: 2.6, verifyDur: 1.4, trackInDur: 0.8, setupDur: 2.5,
    releaseEvery: 18, wipMax: OV.wipMax || 46, wipInit: 38, empties: 14,
    procScale: 4.5, ohtFailMean: 14000, craneSpeed: 320,
    batchMax: 4, batchMaxWait: 90, batchQGuard: 35, retMove: 5, retSlots: 4
  };
  F.CFG = CFG;

  const S = {
    t: 0, lots: [], vehicles: [], jobs: [], log: [], done: [], empties: [], returns: [],
    lotSeq: 1, jobSeq: 1000, monSeq: 1, moves: 0, nextRelease: 8, dispatchAcc: 0, schedAcc: 0, seriesAcc: 0,
    listeners: [], series: [],
    stats: { batches: 0, batchLots: 0, retMoves: 0, retWaits: 0, dedicated: 0, ooc: 0, reworks: 0, splits: 0, merges: 0, scrapped: 0, qviol: 0, fdcAlarms: 0, ohtFails: 0, setups: 0, quals: 0, qualFails: 0, skipped: 0, noFoup: 0 },
    sched: { feed: {}, plan: {}, info: {} }
  };
  F.S = S;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const expRnd = mean => -Math.log(1 - Math.random()) * mean;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const PHOTO = { PHO: 1, EUV: 1 };

  // ---------- 로그 ----------
  function log(src, text, lot, lvl) {
    const e = { t: S.t, src, text, lot: lot ? lot.id : null, lvl: lvl || 'info' };
    S.log.push(e);
    S.listeners.forEach(fn => fn('log', e));
    if (S.log.length > 1200) S.log.splice(0, S.log.length - 900);
  }
  function emit(type, data) { S.listeners.forEach(fn => fn(type, data)); }
  F.log = log;
  F.on = fn => S.listeners.push(fn);

  // ---------- Lot / 빈 FOUP ----------
  let carrierSeq = 3000;
  const nextCarrier = () => 'FP' + String((carrierSeq += 7)).padStart(5, '0');
  function newLot(idx, prio, carrier, product) {
    const n = S.lotSeq++;
    product = product || pick(F.PRODUCTS);
    const tech = F.productTech(product);
    const lot = {
      id: 'A' + (2400 + n), carrier: carrier || nextCarrier(), product, tech,
      prio: prio || 'normal', wafers: 25,
      route: F.routeOf(tech).map(s => ({ ...s })), idx: idx || 0,
      state: 'WAIT', loc: null, hold: null, qStart: null, trace: [], xsNo: 0,
      startT: S.t, waitSince: S.t, arriveT: 0, job: null, tool: null,
      procStart: 0, procDur: 0, verifyUntil: 0, reworks: 0, vals: {}, predYield: null,
      children: [], excursion: 0
    };
    lot.xsNo = idx ? lot.route[idx - 1].no : 0;
    return lot;
  }
  function newEmpty(carrier) {
    return { id: carrier, carrier, empty: true, state: 'EMPTY', wafers: 0, prio: 'normal', hold: null, loc: null, job: null, route: [], idx: 0, trace: [] };
  }
  F.lotById = id => S.lots.find(l => l.id === id);
  const curStep = lot => lot.route[lot.idx];
  const isWip = l => l.state !== 'SHIP' && l.state !== 'MERGED' && !l.monitor;
  F.isWip = isWip;

  // ---------- Stocker (선반 + Crane) ----------
  function freeSlot(stk) {
    for (let i = 0; i < stk.cap; i++) if (!stk.slots[i]) return i;
    return stk.cap + stk.lots.length; // 넘치면 표시 밖
  }
  function portEntry(stk, port) {
    if (stk.kind === 'bay') return { x: Math.max(stk.x + 10, Math.min(stk.x + stk.w - 10, port.x)), y: stk.top ? stk.y + 8 : stk.y + stk.h - 8 };
    return { x: stk.x + stk.w - 10, y: port.y };
  }
  function putInStocker(c, stk, port) {
    c.loc = { type: 'stk', stk };
    if (!stk.lots.includes(c)) stk.lots.push(c);
    c.slot = freeSlot(stk);
    if (c.slot < stk.cap) stk.slots[c.slot] = c;
    c.waitSince = S.t;
    if (port) { // Crane으로 입고
      c.stkVis = 'port'; c.stkReady = false; c.entry = portEntry(stk, port);
      stk.crane.queue.push({ kind: 'in', c, port });
    } else { c.stkVis = 'slot'; c.stkReady = false; }
  }
  function removeFromStocker(c) {
    if (c.loc && c.loc.type === 'stk') {
      const stk = c.loc.stk;
      const a = stk.lots, i = a.indexOf(c);
      if (i >= 0) a.splice(i, 1);
      if (c.slot < stk.cap && stk.slots[c.slot] === c) stk.slots[c.slot] = null;
      stk.crane.queue = stk.crane.queue.filter(t => t.c !== c);
      if (stk.crane.task && stk.crane.task.c === c) { stk.crane.task = null; stk.crane.carry = null; }
    }
    c.stkVis = null;
  }
  function craneOut(c, port) {
    const stk = c.loc.stk;
    c.stkReady = false;
    c.entry = portEntry(stk, port);
    // 이미 입고 대기 중이면 바로 Port에서 내보낸다
    const pend = stk.crane.queue.find(t => t.c === c && t.kind === 'in');
    if (pend) { stk.crane.queue = stk.crane.queue.filter(t => t !== pend); c.stkReady = true; c.stkVis = 'port'; return; }
    stk.crane.queue.push({ kind: 'out', c, port });
  }
  function craneTick(stk, dt) {
    const cr = stk.crane;
    if (!cr.task) {
      if (!cr.queue.length) return;
      const tk = cr.queue.shift();
      const slotP = F.stockerSlot(stk, tk.c.slot);
      tk.src = tk.kind === 'in' ? tk.c.entry : slotP;
      tk.dst = tk.kind === 'in' ? slotP : tk.c.entry;
      tk.phase = 'go'; tk.t = 0;
      cr.task = tk;
    }
    const tk = cr.task;
    const moveTo = (p) => {
      const dx = p.x - cr.x, dy = p.y - cr.y, d = Math.hypot(dx, dy);
      const step = CFG.craneSpeed * dt;
      if (d <= step) { cr.x = p.x; cr.y = p.y; return true; }
      cr.x += dx / d * step; cr.y += dy / d * step; return false;
    };
    if (tk.phase === 'go') { if (moveTo(tk.src)) { tk.phase = 'grab'; tk.t = 0; } }
    else if (tk.phase === 'grab') { tk.t += dt; if (tk.t > 0.25) { tk.phase = 'carry'; cr.carry = tk.c; tk.c.stkVis = 'crane'; } }
    else if (tk.phase === 'carry') { if (moveTo(tk.dst)) { tk.phase = 'drop'; tk.t = 0; } }
    else if (tk.phase === 'drop') {
      tk.t += dt;
      if (tk.t > 0.25) {
        cr.carry = null;
        if (tk.kind === 'in') { tk.c.stkVis = 'slot'; }
        else { tk.c.stkVis = 'port'; tk.c.stkReady = true; }
        cr.task = null;
      }
    }
  }

  // Lot의 현재 좌표 (거리 계산용)
  function lotEdgePos(lot) {
    const loc = lot.loc;
    if (!loc) return null;
    if (loc.type === 'port') return { edge: loc.port.edge, pos: loc.port.offset };
    if (loc.type === 'stk') return { edge: loc.stk.ports[0].edge, pos: loc.stk.ports[0].offset };
    if (loc.type === 'veh') return { edge: loc.veh.edge, pos: loc.veh.pos };
    if (loc.type === 'tool') return { edge: loc.tool.ports[0].edge, pos: loc.tool.ports[0].offset };
  }

  // ---------- 장비 가용성 ----------
  const toolUp = t => (t.state === 'SBY' || t.state === 'PRD') && !t.pendingDown && !t.qualMode;
  const portFree = p => !p.lot && !p.reserved;
  function toolLoad(t) {
    let n = t.cur ? 1 : 0;
    t.ports.forEach(p => { if (p.lot || p.reserved) n++; });
    return n;
  }

  // ---------- Reticle · Scanner 지정 · Batch ----------
  S.reticles = {};
  F.ALL_STEPS.filter(s => PHOTO[s.group]).forEach(s => (S.reticles[s.key] = { key: s.key, tech: s.tech, loc: 'LIB', moves: 0 }));
  L.tools.forEach(t => { if (PHOTO[t.group]) t.reticles = []; t.buffer = []; t.outQ = []; });
  // Diffusion 베이: 앞 3대는 Batch Furnace, 뒤 3대는 낱장 RTA
  (L.toolsByGroup.DIF || []).forEach((t, i) => (t.batchCap = i < 3));
  const retNeeded = st => st && PHOTO[st.group] && S.reticles[st.key];
  function reticleState(t, key) {
    const r = S.reticles[key];
    if (!r) return { ok: true, delay: 0 };
    if (r.loc === t.id) return { ok: true, delay: 0, here: true };
    if (r.loc === 'LIB') return { ok: true, delay: CFG.retMove, from: 'Reticle Stocker' };
    const o = L.toolById[r.loc];
    if (o && o.cur && curStep(o.cur) && curStep(o.cur).key === key) return { ok: false, busyAt: o.id };
    return { ok: true, delay: CFG.retMove + 2, from: r.loc };
  }
  function takeReticle(t, key, lot) {
    const r = S.reticles[key];
    if (!r || r.loc === t.id) return;
    if (r.loc !== 'LIB') { const o = L.toolById[r.loc]; o.reticles = o.reticles.filter(k => k !== key); if (o.reticle === key) o.reticle = null; }
    r.loc = t.id; r.moves++; S.stats.retMoves++;
    t.reticles.push(key);
    while (t.reticles.length > CFG.retSlots) {
      const old = t.reticles.find(k => k !== key && k !== t.reticle) || t.reticles[0];
      t.reticles = t.reticles.filter(k => k !== old);
      S.reticles[old].loc = 'LIB';
      log('EAP', `${t.id} 내부 Reticle 슬롯이 가득 참 → ${F.retName(old)} Reticle Stocker로 반납`, lot);
    }
  }
  // Scanner 지정: 이 Step을 처리할 수 있는 장비만
  function dedicatedTool(lot, st) {
    if (!st || !st.dedicate || !lot.scanner || !lot.scanner[st.dedicate]) return null;
    const t = L.toolById[lot.scanner[st.dedicate]];
    if (!t || t.state === 'UDT' || t.state === 'SDT') return null; // 지정 장비가 서 있으면 지정 해제(매칭 보정)
    return t;
  }
  const allowedOn = (lot, t) => { const d = dedicatedTool(lot, curStep(lot)); return !d || d === t; };
  const batchTool = t => !!t.batchCap;
  F.batchTool = batchTool;
  const batchUsed = t => t.buffer.length + (t.batch ? t.batch.length : 0) + t.outQ.length + t.ports.filter(p => p.lot || p.reserved).length;

  // RTD: 다음 Step을 처리할 장비·Port 고르기
  function pickToolPort(group, lot, exclude) {
    const st = curStep(lot);
    const ded = dedicatedTool(lot, st);
    let tools = st && st.pin ? [L.toolById[st.pin]] : ded ? [ded] : (L.toolsByGroup[group] || []);
    if (group === 'DIF' && st && !st.pin) tools = tools.filter(t => !!st.batch === !!t.batchCap);
    const from = lotEdgePos(lot);
    let best = null, bestScore = Infinity;
    const considered = [];
    tools.forEach(t => {
      if (t === exclude) return;
      const free = t.ports.find(portFree);
      considered.push(t);
      const ok = st && st.pin ? (t.qualMode && !t.pendingDown && (t.state === 'ENG')) : toolUp(t);
      if (!ok || !free) return;
      const d = from ? L.routeDist(from.edge, from.pos, free.edge, free.offset) : 0;
      let score = toolLoad(t) * 400 + d * 0.5 + (t.state === 'SBY' ? 0 : 60) + (t.fdc && t.fdc.warned ? 500 : 0) + (t.pmWarned ? 150 : 0);
      if (PHOTO[group] && F.FLAGS.lookahead && st && retNeeded(st)) {
        const rs = reticleState(t, st.key);
        if (!rs.here) score += 120;
        if (!rs.ok) score += 300;
      }
      if (st && st.batch && batchTool(t)) {
        if (batchUsed(t) >= CFG.batchMax + 1) return;
        // 같은 Step Lot이 모이고 있는 Furnace로 보낸다 (내부 버퍼·Port·예약 포함)
        const sameKey = l => l && curStep(l) && curStep(l).key === st.key;
        const gathering = t.buffer.filter(sameKey).length + t.ports.filter(p => sameKey(p.lot) || (p.reserved && sameKey(F.lotById(p.reserved)))).length;
        score -= 350 * gathering;
      }
      if (score < bestScore) { bestScore = score; best = { tool: t, port: free }; }
    });
    return { best, considered };
  }
  function nearestStocker(group, lot) {
    const list = L.stockersByGroup[group];
    const from = lotEdgePos(lot);
    if (!from) return list[0];
    let best = list[0], bd = Infinity;
    list.forEach(s => {
      const d = L.routeDist(from.edge, from.pos, s.ports[0].edge, s.ports[0].offset);
      if (d < bd) { bd = d; best = s; }
    });
    return best;
  }

  // Dispatch 점수: 높을수록 먼저
  function lotScore(lot, tool) {
    let s = (S.t - lot.waitSince);
    if (lot.prio === 'hot') s += 1000;
    const st = curStep(lot);
    if (st && st.qLimit && lot.qStart !== null) {
      const remain = st.qLimit - (S.t - lot.qStart);
      s += 600 * Math.max(0, 1 - remain / st.qLimit);
    }
    if (F.FLAGS.lookahead) {
      // 병목 공급: 1~2 Step 뒤에 굶고 있는 병목이 있으면 우선
      for (let k = 1; k <= 2; k++) {
        const nx = lot.route[lot.idx + k];
        if (nx && S.sched.feed[nx.group]) { s += k === 1 ? 260 : 140; break; }
      }
      if (tool && st && retNeeded(st)) {
        if (tool.reticle === st.key) s += 200; // 같은 Reticle → Setup 없음
        else if (tool.reticles && tool.reticles.includes(st.key)) s += 120;
        const rs = reticleState(tool, st.key);
        if (!rs.ok) s -= 250;
      }
    }
    return s;
  }
  F.lotScore = lotScore;

  // ---------- MCS 반송 명령 ----------
  function stockerPortFor(stk) {
    if (stk.ports.length === 1) return stk.ports[0];
    const busy = p => S.jobs.filter(j => j.state !== 'done' && (j.from === p || j.to === p)).length;
    return busy(stk.ports[0]) <= busy(stk.ports[1]) ? stk.ports[0] : stk.ports[1];
  }

  function createJob(lot, fromPort, toPort, why) {
    const job = {
      id: 'TR' + (S.jobSeq++), lot, from: fromPort, to: toPort,
      prio: lot.prio === 'hot' ? 90 : lot.empty ? 30 : 50, state: 'queued', veh: null, created: S.t, why
    };
    S.jobs.push(job);
    lot.job = job;
    if (!lot.empty) lot.state = 'MOVE';
    lot.dest = toPort;
    if (fromPort.kind === 'stk' && lot.loc && lot.loc.type === 'stk') craneOut(lot, fromPort);
    log('MES→MCS', `반송 명령 ${job.id} · ${lot.empty ? '빈 FOUP ' : ''}${lot.carrier} ${fromPort.id} → ${toPort.id} · 우선순위 ${job.prio}${why ? ' · ' + why : ''}`, lot);
    return job;
  }

  // Lot을 다음 목적지로 보낸다 (현재 Port/Stocker에서)
  function dispatchLot(lot, fromPort, exclude) {
    let st = curStep(lot);
    while (st && st.sample && !lot.hold && F.CIM && F.CIM.skip(lot, st)) { lot.idx++; S.stats.skipped++; st = curStep(lot); }
    if (!st) {
      if (lot.monitor) return createJob(lot, fromPort, L.startStk.ports[0], '모니터 Wafer 반납');
      return createJob(lot, fromPort, L.outStk.ports[0], 'Fab Out');
    }
    if (lot.state === 'HOLD' || lot.hold) {
      const stk = nearestStocker(st.group, lot);
      return createJob(lot, fromPort, stockerPortFor(stk), 'Hold Lot 보관');
    }
    if (st.group === 'SRT') {
      if (dispatchSort(lot, fromPort)) return;
      const stk = nearestStocker('SRT', lot);
      return createJob(lot, fromPort, stockerPortFor(stk), 'Sorter 대기');
    }
    const { best, considered } = pickToolPort(st.group, lot, exclude);
    const cand = considered.map(t => `${t.id}(${t.state}${t.pendingDown ? '*' : ''},q${toolLoad(t)}${t.fdc && t.fdc.warned ? ',FDC경고' : ''}${t.pmWarned ? ',PM임박' : ''})`).join(' ');
    if (best) {
      best.port.reserved = lot.id;
      log('RTD', `${st.name} → 후보 ${cand} → ${best.tool.id} ${best.port.id.split('-').pop()} 선택`, lot);
      return createJob(lot, fromPort, best.port, '장비 직행');
    }
    const stk = nearestStocker(st.group, lot);
    log('RTD', `${st.name} → 후보 ${cand} → 빈 Port 없음, ${stk.id} 대기`, lot);
    return createJob(lot, fromPort, stockerPortFor(stk), 'Stocker 대기');
  }

  // ---------- Sorter: Lot Split·Merge ----------
  function freeEmpty() {
    return S.empties.find(e => e.loc && e.loc.type === 'stk' && e.loc.stk === L.startStk && !e.job && e.stkVis !== 'crane');
  }
  function dispatchSort(lot, fromPort) {
    const st = curStep(lot);
    let partner;
    if (st.sort === 'split') {
      partner = freeEmpty();
      if (!partner) { if (!lot._noFoupLog) { log('MCS', `빈 FOUP 없음 — Split 대기`, lot, 'warn'); lot._noFoupLog = true; S.stats.noFoup++; } return false; }
    } else {
      partner = F.lotById(lot.parent);
      if (!partner || partner.state !== 'HOLD' || !partner.loc || partner.loc.type !== 'stk' || partner.job) return false;
    }
    const tools = (L.toolsByGroup.SRT || []).filter(t => toolUp(t) && !t.sortJob && t.ports.every(portFree));
    if (!tools.length) return false;
    const t = tools[0];
    const [A, B] = t.ports;
    A.reserved = lot.id; B.reserved = partner.id;
    t.sortJob = { type: st.sort, lot, partner, A, B };
    log('RTD', `${st.name}: ${t.id} 두 Port 예약 — ${lot.id} → ${A.id.split('-').pop()}, ${partner.empty ? '빈 FOUP ' + partner.carrier : 'Mother Lot ' + partner.id} → ${B.id.split('-').pop()}`, lot);
    lot._noFoupLog = false;
    createJob(lot, fromPort, A, st.sort === 'split' ? 'Split' : 'Merge');
    if (partner.empty) createJob(partner, L.startStk.ports[0], B, 'Split용 빈 FOUP');
    else {
      partner.route.splice(partner.idx, 0, { ...st, name: 'Lot Merge (Sorter)', key: 'merge' });
      createJob(partner, stockerPortFor(partner.loc.stk), B, 'Merge');
    }
    return true;
  }

  function sorterTick(t, dt) {
    const sj = t.sortJob;
    if (!sj) { if (t.state === 'PRD') t.state = 'SBY'; return; }
    if (!t.cur) {
      const docked = c => c.loc && c.loc.type === 'port' && c.loc.port.owner === t && (c.state === 'QUEUE' || c.state === 'EMPTY' || (c.empty && c.state !== 'MOVE'));
      if (docked(sj.lot) && docked(sj.partner)) {
        t.cur = sj.lot; t.state = 'PRD'; t.phase = 'run'; t.progress = 0;
        sj.lot.state = 'PROC'; sj.lot.tool = t;
        if (!sj.partner.empty) { sj.partner.state = 'PROC'; sj.partner.tool = t; }
        sj.lot.procStart = S.t;
        sj.lot.procDur = G.SRT.time * CFG.procScale * rnd(0.9, 1.1);
        t.phaseT = S.t + sj.lot.procDur;
        const st = curStep(sj.lot);
        [sj.lot, sj.partner].forEach(c => { if (!c.empty) c.trace.push({ group: 'SRT', tool: t.id, name: st.name, no: null, rework: true, t: S.t }); });
        log('EAP', `${t.id} Sorter 잡 시작 (E87 슬롯맵 확인) — ${sj.type === 'split' ? `${sj.lot.id}의 이탈 Wafer ${sj.lot.splitK}장 → ${sj.partner.carrier}` : `${sj.lot.id} Wafer ${sj.lot.wafers}장 → Mother Lot ${sj.partner.id}`}`, sj.lot);
      }
      return;
    }
    t.progress = Math.min(1, (S.t - sj.lot.procStart) / sj.lot.procDur);
    if (S.t >= t.phaseT) finishSort(t);
  }

  function finishSort(t) {
    const sj = t.sortJob, lot = sj.lot;
    t.cur = null; t.phase = null; t.progress = 0; t.moves++; t.sortJob = null; t.state = 'SBY';
    S.moves++;
    if (sj.type === 'split') {
      const empty = sj.partner;
      const k = lot.splitK;
      const n = (lot.childSeq = (lot.childSeq || 0) + 1);
      const child = Object.assign(newLot(0, lot.prio, empty.carrier), {
        id: lot.id + '.' + n, product: lot.product, tech: lot.tech, wafers: k, startT: lot.startT,
        route: lot.route.map(s => ({ ...s })), idx: lot.idx + 1, xsNo: lot.xsNo,
        trace: lot.trace.slice(), vals: JSON.parse(JSON.stringify(lot.vals)), qStart: null, parent: lot.id, reworks: lot.reworks
      });
      S.lotSeq--; // newLot이 증가시킨 번호 되돌림
      const rw = lot.route.find(s => s.key === lot.splitRw && !s.rework);
      const ins = [
        { ...F.routeOf(lot).find(s => s.raw === 's1'), key: 'rw_strip', name: 'Rework PR Strip', detail: '이탈 Wafer의 PR 제거', rework: true, no: null },
        { ...rw, name: rw.name + ' (Rework)', rework: true, no: null },
        { ...lot.splitMeas, name: lot.splitMeas.name.replace(/ \(재측정\)$/, '') + ' (재측정)', rework: true, no: null, sample: null, sampled: null },
        { key: 'merge', group: 'SRT', name: 'Lot Merge (Sorter)', detail: 'Mother Lot FOUP으로 Wafer를 되돌림', cat: 'sort', real: '20분', rework: true, no: null, sort: 'merge' }
      ];
      child.route.splice(child.idx, 0, ...ins);
      child.reworks++;
      // 빈 FOUP → Child Lot 캐리어
      S.empties = S.empties.filter(e => e !== empty);
      const pB = sj.B;
      pB.lot = child; pB.reserved = null;
      child.loc = { type: 'port', port: pB };
      child.state = 'DONEP';
      S.lots.push(child);
      lot.children.push(child.id);
      lot.wafers -= k;
      lot.idx++;
      lot.state = 'HOLD';
      lot.hold = { reason: `Child Lot ${child.id} Merge 대기`, until: Infinity, disp: 'merge', since: S.t };
      S.stats.splits++;
      log('MES', `Lot Split 완료: ${lot.id} (${lot.wafers}장) / Child Lot ${child.id} (${k}장, ${child.carrier}) — Child Lot만 Rework, Mother Lot은 Merge 대기`, lot, 'warn');
      emit('split', { lot, child });
      dispatchLot(lot, sj.A);
      dispatchLot(child, pB);
    } else {
      const parent = sj.partner;
      parent.wafers += lot.wafers;
      parent.hold = null;
      parent.idx++;
      parent.children = parent.children.filter(c => c !== lot.id);
      Object.keys(lot.vals).forEach(k => { if (!parent.vals[k] || lot.vals[k].meas !== undefined) parent.vals[k] = lot.vals[k]; });
      parent.reworks = Math.max(parent.reworks, lot.reworks);
      lot.state = 'MERGED';
      lot.mergedInto = parent.id;
      S.mergedTo = S.mergedTo || {};
      S.mergedTo[lot.id] = parent.id;
      S.lots = S.lots.filter(l => l !== lot);
      S.stats.merges++;
      // Child Lot FOUP은 빈 FOUP이 된다
      const e = newEmpty(lot.carrier);
      sj.A.lot = e; sj.A.reserved = null;
      e.loc = { type: 'port', port: sj.A };
      S.empties.push(e);
      sj.B.lot = parent; sj.B.reserved = null;
      log('MES', `Lot Merge 완료: ${lot.id} → ${parent.id} (${parent.wafers}장) · 빈 FOUP ${lot.carrier} 반납`, parent, 'good');
      emit('merge', { lot: parent, child: lot });
      createJob(e, sj.A, L.startStk.ports[0], '빈 FOUP 반납');
      parent.state = 'DONEP';
      dispatchLot(parent, sj.B);
    }
  }

  // ---------- 스케줄러: 병목(EUV·Photo) 앞 WIP 선행 관리 ----------
  function schedTick() {
    ['EUV', 'PHO'].forEach(g => {
      const tools = L.toolsByGroup[g] || [];
      const up = tools.filter(t => toolUp(t));
      const queue = S.lots.filter(l => isWip(l) && curStep(l) && curStep(l).group === g && (l.state === 'WAIT' || l.state === 'QUEUE' || l.state === 'VERIFY'));
      const inbound = S.lots.filter(l => isWip(l) && curStep(l) && curStep(l).group === g && l.state === 'MOVE');
      const upcoming = S.lots.filter(l => isWip(l) && l.route[l.idx + 1] && l.route[l.idx + 1].group === g && (l.state === 'PROC' || l.state === 'QUEUE' || l.state === 'WAIT'));
      const target = Math.max(2, up.length * 2);
      const have = queue.length + inbound.length;
      const feed = F.FLAGS.lookahead && have < target;
      if (feed !== !!S.sched.feed[g]) {
        log('RTD', feed ? `${G[g].name} 앞 WIP ${have} Lot < 목표 ${target} Lot → 상류 장비에서 ${G[g].name}로 갈 Lot 우선 (병목 공급 모드)` : `${G[g].name} 앞 WIP ${have} Lot 회복 → 병목 공급 모드 해제`, null, feed ? 'warn' : 'info');
      }
      S.sched.feed[g] = feed;
      tools.forEach(t => { if (t.state === 'SBY' && !t.qualMode && !t.ports.some(p => p.lot || p.reserved)) t.starve = (t.starve || 0) + 2; });
      // 화면용 계획 (가까운 미래의 작업 순서)
      const avail = {};
      tools.forEach(t => { avail[t.id] = { t: t.cur ? Math.max(0, t.phaseT - S.t) : 0, ret: t.reticle }; });
      const procT = G[g].time * CFG.procScale;
      const cands = [
        ...queue.map(l => ({ l, eta: 0 })),
        ...inbound.map(l => ({ l, eta: 20 })),
        ...upcoming.map(l => ({ l, eta: (l.state === 'PROC' && l.tool ? Math.max(0, l.tool.phaseT - S.t) : 25) + 30, next: true }))
      ].sort((a, b) => a.eta - b.eta || lotScore(b.l) - lotScore(a.l));
      const plan = {};
      tools.forEach(t => (plan[t.id] = []));
      cands.slice(0, tools.length * 5).forEach(c => {
        const key = c.next ? c.l.route[c.l.idx + 1].key : curStep(c.l).key;
        let bt = null, bs = Infinity;
        up.forEach(t => {
          const a = avail[t.id];
          const sc = Math.max(a.t, c.eta) + (F.FLAGS.lookahead && a.ret !== key ? CFG.setupDur * 4 : 0);
          if (sc < bs) { bs = sc; bt = t; }
        });
        if (!bt) return;
        const a = avail[bt.id];
        const start = Math.max(a.t, c.eta);
        const setup = a.ret !== key ? CFG.setupDur : 0;
        plan[bt.id].push({ lot: c.l.id, hot: c.l.prio === 'hot', start, setup, dur: procT, key, eta: c.eta, upcoming: !!c.next });
        a.t = start + setup + procT; a.ret = key;
      });
      Object.assign(S.sched.plan, plan);
      S.sched.info[g] = { queue: queue.length, inbound: inbound.length, upcoming: upcoming.length, target, feed };
    });
  }

  // Stocker에 대기 중인 Lot을 빈 장비로 (주기적으로)
  function rtdTick() {
    const waiting = S.lots.filter(l => l.state === 'WAIT' && l.loc && l.loc.type === 'stk' && !l.hold && !l.job);
    const byGroup = {};
    waiting.forEach(l => {
      let st = curStep(l);
      while (st && st.sample && F.CIM.skip(l, st)) { l.idx++; S.stats.skipped++; st = curStep(l); }
      if (!st) {
        createJob(l, stockerPortFor(l.loc.stk), l.monitor ? L.startStk.ports[0] : L.outStk.ports[0], l.monitor ? '모니터 Wafer 반납' : 'Fab Out');
        return;
      }
      if (st.group === 'SRT') { dispatchSort(l, stockerPortFor(l.loc.stk)); return; }
      (byGroup[st.group] = byGroup[st.group] || []).push(l);
    });
    Object.keys(byGroup).forEach(g => {
      const list = byGroup[g];
      // PM 인증용 모니터 Lot은 지정 장비로 먼저
      for (let i = list.length - 1; i >= 0; i--) {
        const lot = list[i], st = curStep(lot);
        if (!st.pin) continue;
        list.splice(i, 1);
        const { best } = pickToolPort(g, lot);
        if (!best) continue;
        best.port.reserved = lot.id;
        log('RTD', `모니터 Lot ${lot.id} → 인증 대상 ${best.tool.id} ${best.port.id.split('-').pop()}`, lot);
        createJob(lot, stockerPortFor(lot.loc.stk), best.port, 'PM 인증');
      }
      if (PHOTO[g] && F.FLAGS.lookahead) {
        // 장비 기준: 빈 Port마다 그 장비에 가장 맞는 Lot (같은 Reticle 선호)
        const tools = (L.toolsByGroup[g] || []).filter(t => toolUp(t) && t.ports.some(portFree));
        tools.forEach(t => {
          const cand = list.filter(l => allowedOn(l, t));
          if (!cand.length) return;
          cand.sort((a, b) => lotScore(b, t) - lotScore(a, t));
          const lot = cand[0];
          list.splice(list.indexOf(lot), 1);
          const port = t.ports.find(portFree);
          port.reserved = lot.id;
          const st = curStep(lot);
          const ded = dedicatedTool(lot, st);
          if (ded) S.stats.dedicated++;
          log('RTD', `${t.id} 빈 Port ← ${lot.id} 선택 (점수 ${lotScore(lot, t).toFixed(0)}${t.reticle === st.key ? ', 같은 Reticle — Setup 없음' : t.reticles.includes(st.key) ? ', Reticle 장비 안에 있음' : ''}${ded ? `, Scanner 지정(${st.dedicate} 때와 같은 장비)` : ''}${lot.prio === 'hot' ? ', Hot Lot' : ''})`, lot);
          createJob(lot, stockerPortFor(lot.loc.stk), port, 'Stocker → 장비');
        });
        return;
      }
      list.sort((a, b) => lotScore(b) - lotScore(a));
      for (const lot of list) {
        const { best } = pickToolPort(g, lot);
        if (!best) {
          if (curStep(lot).pin) continue;
          break;
        }
        best.port.reserved = lot.id;
        const st = curStep(lot);
        const extra = [];
        if (lot.prio === 'hot') extra.push('Hot Lot');
        if (st.qLimit && lot.qStart !== null) extra.push(`Q-time 잔여 ${Math.max(0, st.qLimit - (S.t - lot.qStart)).toFixed(0)}s`);
        if (F.FLAGS.lookahead && [1, 2].some(k => lot.route[lot.idx + k] && S.sched.feed[lot.route[lot.idx + k].group])) extra.push('병목 공급');
        log('RTD', `${g} 빈 Port ${best.port.id} ← 대기 ${list.length} Lot 중 ${lot.id} 선택 (점수 ${lotScore(lot).toFixed(0)}${extra.length ? ', ' + extra.join(', ') : ''})`, lot);
        createJob(lot, stockerPortFor(lot.loc.stk), best.port, 'Stocker → 장비');
      }
    });

    // Hold 해제 (엔지니어 판정)
    S.lots.forEach(l => {
      if (l.hold && l.hold.disp !== 'merge' && l.hold.until <= S.t && l.loc && l.loc.type === 'stk' && l.state === 'HOLD' && !l.job) releaseHold(l);
    });

    // 출하된 FOUP Clean 후 반납
    S.returns = S.returns.filter(r => {
      if (r.t > S.t) return true;
      const e = newEmpty(r.carrier);
      S.empties.push(e);
      putInStocker(e, L.startStk, null);
      log('MCS', `FOUP ${r.carrier} Clean 완료 → 빈 FOUP Stocker 반납 (빈 FOUP ${S.empties.length}개)`, null);
      return false;
    });

    // 신규 투입
    if (S.t >= S.nextRelease) {
      S.nextRelease = S.t + CFG.releaseEvery * rnd(0.8, 1.2);
      const wip = S.lots.filter(isWip).length;
      if (wip < CFG.wipMax) releaseLot();
    }
  }

  function releaseLot(prio, product) {
    const e = freeEmpty();
    if (!e) {
      log('MES', `빈 FOUP 부족 — Lot 투입 보류 (반납 대기 ${S.returns.length}개)`, null, 'warn');
      S.stats.noFoup++;
      return null;
    }
    const slot = e.slot;
    removeFromStocker(e);
    S.empties = S.empties.filter(x => x !== e);
    const lot = newLot(0, prio, e.carrier, product);
    S.lots.push(lot);
    putInStocker(lot, L.startStk, null);
    if (slot < L.startStk.cap && !L.startStk.slots[slot]) { L.startStk.slots[lot.slot] = null; lot.slot = slot; L.startStk.slots[slot] = lot; }
    log('MES', `Lot 투입 ${lot.id} (${lot.product}, Wafer 25장, 빈 FOUP ${lot.carrier}에 장입)${prio === 'hot' ? ' · Hot Lot' : ''} · ${F.TECHS[lot.tech].name} Route ${lot.route.length} Step`, lot);
    emit('release', lot);
    return lot;
  }
  F.releaseLot = releaseLot;

  // ---------- Hold ----------
  function holdLot(lot, reason, dur, disp) {
    lot.hold = { reason, until: S.t + dur, disp, since: S.t };
    log('MES', `HOLD ${lot.id} · ${reason}`, lot, 'warn');
    emit('hold', lot);
  }
  function releaseHold(lot) {
    const h = lot.hold;
    lot.hold = null;
    if (h.disp === 'rework') {
      const rw = lot.route.find(s => s.key === h.rwTo && !s.rework);
      const meas = { ...h.measStep, no: null, name: h.measStep.name.replace(/ \(재측정\)$/, '') + ' (재측정)', rework: true, sample: null, sampled: null };
      const ins = [
        { ...F.routeOf(lot).find(s => s.raw === 's1'), key: 'rw_strip', name: 'Rework PR Strip', detail: '불합격 패턴의 PR 제거', rework: true, no: null },
        { ...rw, name: rw.name + ' (Rework)', rework: true, no: null },
        meas
      ];
      lot.route.splice(lot.idx, 0, ...ins);
      lot.reworks++;
      S.stats.reworks++;
      log('ENG', `판정: Lot 전체 Rework — ${ins.map(s => s.name).join(' → ')} 삽입 후 진행`, lot, 'warn');
    } else if (h.disp === 'split') {
      lot.splitK = h.k; lot.splitRw = h.rwTo; lot.splitMeas = h.measStep;
      lot.route.splice(lot.idx, 0, { key: 'split', group: 'SRT', name: 'Lot Split (Sorter)', detail: `이탈 Wafer ${h.k}장을 새 FOUP으로`, cat: 'sort', real: '20분', rework: true, no: null, sort: 'split' });
      S.stats.reworks++;
      log('ENG', `판정: 이탈 Wafer ${h.k}장만 Split해 Rework, 나머지 ${lot.wafers - h.k}장은 Merge 대기 (Sorter → 빈 FOUP)`, lot, 'warn');
    } else if (h.disp === 'reclean') {
      const st = curStep(lot);
      const ins = { key: 'reclean', group: 'CLN', name: 'Re-clean (Q-time 초과)', detail: 'Native Oxide·오염 제거 후 재투입', cat: 'clean', real: '40분', rework: true, no: null, qStart: true };
      lot.route.splice(lot.idx, 0, ins);
      log('ENG', `판정: Re-clean 후 ${st.name} 재투입`, lot, 'warn');
    } else if (h.disp === 'scrap') {
      const n = Math.min(lot.wafers - 1, Math.random() < 0.5 ? 1 : 2);
      lot.wafers -= n; S.stats.scrapped += n;
      log('ENG', `판정: Wafer ${n}장 Scrap, 나머지 ${lot.wafers}장 진행`, lot, 'warn');
    } else if (h.disp === 'fdc') {
      const n = Math.min(lot.wafers - 1, h.affected || 1);
      lot.wafers -= n; S.stats.scrapped += n;
      log('ENG', `판정: FDC 영향 Wafer ${n}장 Scrap, 나머지 ${lot.wafers}장은 같은 Step을 다른 장비에서 재처리`, lot, 'warn');
    } else {
      log('ENG', h.note ? `판정: ${h.note}` : `Hold 해제 — 진행`, lot);
    }
    lot.state = 'WAIT';
    lot.waitSince = S.t;
    emit('release-hold', lot);
  }
  F.manualHold = function (lot) {
    if (lot.hold) { if (lot.hold.disp !== 'merge') lot.hold.until = S.t; return; }
    holdLot(lot, '엔지니어 수동 Hold', 1e9, 'none');
    if (lot.state === 'WAIT') lot.state = 'HOLD';
  };

  // ---------- 장비 ----------
  function toolTick(t, dt) {
    t.st = t.st || { PRD: 0, SBY: 0, ENG: 0, SDT: 0, UDT: 0 };
    t.st[t.state] = (t.st[t.state] || 0) + dt;
    if (t.state === 'PRD') t.prdTime += dt;
    t.upTime += dt;
    if (t.state === 'UDT' || t.state === 'SDT') {
      if (S.t >= t.downUntil) {
        log('EAP', `${t.id} ${t.state === 'UDT' ? '수리 완료' : t.requal ? '재조정 완료' : 'PM 완료'} (E10 상태 보고 S6F11)`, null);
        if (t.state === 'UDT') { F.CIM.repairDone(t); t.state = 'SBY'; }
        else {
          if (!t.requal) F.CIM.pmDone(t);
          t.requal = false;
          startQual(t);
        }
      }
      return;
    }
    // 고장 예정
    if (!t.pendingDown && !t.qualMode) {
      if (S.t >= t.nextFail) { t.pendingDown = 'UDT'; t.downReason = pick(['로봇 핸드오프 에러 ALID 2104', 'Load Port 도어 센서 이상 ALID 3301', '진공 펌프 트립 ALID 5012']); }
    }
    // Load Port: 캐리어 확인
    t.ports.forEach(p => {
      const c = p.lot;
      if (c && c.state === 'VERIFY' && S.t >= c.verifyUntil) {
        c.state = c.empty ? 'EMPTY' : 'QUEUE';
        log('EAP', `${t.id} S3F17 ProceedWithCarrier(슬롯맵 ${c.wafers}/25 확인)${c.empty ? ' — 빈 FOUP' : ' — 대기열'}`, c);
      }
    });
    if (t.group === 'SRT') { sorterTick(t, dt); return; }
    // Batch 장비: 처리 끝난 FOUP을 빈 Load Port로 내보낸다
    while (t.outQ.length) {
      const p = t.ports.find(portFree);
      if (!p) break;
      const lot = t.outQ.shift();
      p.lot = lot; lot.loc = { type: 'port', port: p };
      log('EAP', `${t.id} Batch 언로드 → ${p.id.split('-').pop()}로 ${lot.id} FOUP 반출`, lot);
      if (lot._reject) { lot._reject = false; lot.state = 'HOLD'; dispatchLot(lot, p); }
      else finishProcess(t, lot, true);
    }
    // Batch 장비: 도킹된 Batch Step FOUP을 내부 버퍼로 반입
    if (batchTool(t)) t.ports.forEach(p => {
      const c = p.lot;
      if (c && !c.empty && c.state === 'QUEUE' && !c.hold && curStep(c) && curStep(c).batch) {
        p.lot = null;
        c.loc = { type: 'tool', tool: t };
        c.state = 'BATCH'; c.batchSince = S.t;
        t.buffer.push(c);
        const same = t.buffer.filter(b => curStep(b).key === curStep(c).key).length;
        log('EAP', `${t.id} ${c.id} FOUP을 장비 내부 버퍼로 반입 — ${curStep(c).name} Batch ${same}/${CFG.batchMax} Lot`, c);
      }
    });
    if (t.cur) {
      const lot = t.cur;
      if (t.phase === 'trackin' && S.t >= t.phaseT) {
        t.phase = 'run';
        lot.procStart = S.t;
        const st = curStep(lot);
        lot.procDur = t.batch ? G[t.group].time * CFG.procScale * rnd(1.25, 1.4) : G[t.group].time * CFG.procScale * rnd(0.85, 1.15) * (lot.wafers / 25 * 0.4 + 0.6);
        t.phaseT = S.t + lot.procDur;
        t.ideal = (t.ideal || 0) + G[t.group].time * CFG.procScale * (lot.wafers / 25 * 0.4 + 0.6);
        log('EAP', `${t.id} S6F11 PJ ${lot.id}-${lot.idx + 1} 시작 · Recipe ${lot.ppid || st.key} · FDC 트레이스 수집 시작`, lot);
        emit('process', { lot, tool: t });
      } else if (t.phase === 'run') {
        t.progress = Math.min(1, (S.t - lot.procStart) / lot.procDur);
        const fd = F.CIM.waferTick(t, lot);
        if (fd && fd.alarm) { abortProcess(t, lot, fd); return; }
        if (S.t >= t.phaseT) { if (t.batch) finishBatch(t); else finishProcess(t, lot); }
      }
    } else if (t.pendingDown) {
      goDown(t);
    } else if (batchTool(t) && t.buffer.length && batchDecision(t)) {
      // Batch 시작됨
    } else {
      t.ports.forEach(p => {
        if (p.lot && !p.lot.empty && p.lot.state === 'QUEUE' && p.lot.hold) {
          log('MES', `${p.lot.id} Hold 상태 — 장비 투입 대신 Stocker로`, p.lot, 'warn');
          dispatchLot(p.lot, p);
        }
      });
      const q = t.ports.filter(p => p.lot && !p.lot.empty && p.lot.state === 'QUEUE').map(p => p.lot)
        .sort((a, b) => (b.prio === 'hot') - (a.prio === 'hot') || a.arriveT - b.arriveT);
      // Photo: Reticle이 다른 Scanner에서 쓰이는 중이면 다음 Lot
      let pickLot = null;
      for (const l of q) {
        const st = curStep(l);
        if (PHOTO[t.group] && retNeeded(st) && !l.monitor) {
          const rs = reticleState(t, st.key);
          if (!rs.ok) {
            if (l._retWait !== rs.busyAt) { l._retWait = rs.busyAt; S.stats.retWaits++; log('EAP', `${t.id} ${l.id}: Reticle ${F.retName(st.key)}가 ${rs.busyAt}에서 사용 중 — 끝날 때까지 대기`, l, 'warn'); }
            continue;
          }
        }
        pickLot = l; break;
      }
      if (pickLot) startProcess(t, pickLot);
      else if (t.state === 'PRD') t.state = t.qualMode ? 'ENG' : 'SBY';
    }
  }

  function startProcess(t, lot) {
    const st = curStep(lot);
    if (st.qLimit && lot.qStart !== null && S.t - lot.qStart > st.qLimit) {
      const over = (S.t - lot.qStart).toFixed(0);
      log('MES', `TrackIn 거부: Q-time 초과 (${over}s > ${st.qLimit}s) · ${st.name}`, lot, 'alarm');
      S.stats.qviol++;
      holdLot(lot, `Q-time 초과 ${over}s / 한계 ${st.qLimit}s`, rnd(8, 12), 'reclean');
      lot.qStart = null;
      lot.state = 'HOLD';
      dispatchLot(lot, lot.loc.port);
      return;
    }
    t.cur = lot;
    t.state = t.qualMode ? 'ENG' : 'PRD';
    t.phase = 'trackin';
    t.phaseT = S.t + CFG.trackInDur;
    t.progress = 0;
    lot.state = 'PROC';
    lot.tool = t;
    lot.trace.push({ group: t.group, tool: t.id, name: st.name, no: st.no, rework: !!st.rework, t: S.t });
    log('MES', `TrackIn ${lot.id} @ ${t.id} · ${st.no ? st.no + '/' + F.routeOf(lot).length : '추가'} ${st.name} · S16F11 PRJobCreate, S14F9 CJ 생성`, lot);
    if (PHOTO[t.group] && retNeeded(st) && !lot.monitor) {
      const rs = reticleState(t, st.key);
      if (!rs.here) {
        t.phaseT += rs.delay;
        log('MCS', `Reticle ${F.retName(st.key)} 반송: ${rs.from} → ${t.id} (${rs.delay}s, Reticle 포드)`, lot);
        takeReticle(t, st.key, lot);
      }
      lot.scanner = lot.scanner || {};
      lot.scanner[st.key] = t.id;
      if (st.dedicate) {
        const want = lot.scanner[st.dedicate];
        log('MES', want === t.id ? `Scanner 지정 충족: ${st.dedicate} 때와 같은 ${t.id} — Overlay 정합 유지` : `Scanner 지정 해제: ${want || '기록 없음'} 사용 불가 → ${t.id}에서 매칭 보정 적용`, lot, want === t.id ? 'info' : 'warn');
      }
    }
    if (PHOTO[t.group]) {
      if (t.reticle !== st.key) {
        t.phaseT += CFG.setupDur;
        S.stats.setups++;
        t.setups = (t.setups || 0) + 1;
        log('EAP', `${t.id} Reticle 교체 ${t.reticle ? F.retName(t.reticle) : '(없음)'} → ${F.retName(st.key)} (Setup ${CFG.setupDur}s)`, lot);
        t.reticle = st.key;
      } else if (!lot.monitor) {
        log('EAP', `${t.id} Reticle ${F.retName(st.key)} 그대로 사용 — Setup 없음`, lot);
      }
    }
    t.phaseT += F.CIM.trackIn(t, lot, st);
    emit('trackin', { lot, tool: t });
  }

  // Batch 구성 판단: 지금 돌릴지, 더 모을지
  function batchDecision(t) {
    if (t.cur || t.outQ.length || !toolUp(t)) return false;
    const groups = {};
    t.buffer.forEach(l => (groups[curStep(l).key] = groups[curStep(l).key] || []).push(l));
    let best = null, why = '';
    Object.keys(groups).forEach(key => {
      const lots = groups[key];
      const oldest = Math.max(...lots.map(l => S.t - l.batchSince));
      const qRisk = lots.some(l => { const st = curStep(l); return st.qLimit && l.qStart !== null && st.qLimit - (S.t - l.qStart) < CFG.batchQGuard; });
      const hot = lots.some(l => l.prio === 'hot');
      // 이 Batch에 합류할 Lot이 오고 있나
      // 최대 대기 안에 도착할 것으로 보이는 Lot (1~3 Step 앞에 있는 Lot까지 도착 예정 시간으로 본다)
      const left = CFG.batchMaxWait - oldest + 15;
      const coming = S.lots.filter(l => {
        if (!isWip(l) || t.buffer.includes(l) || l.hold) return false;
        for (let k = 0; k <= 2; k++) {
          const st = l.route[l.idx + k];
          if (st && st.key === key) {
            const eta = k * 75 + (k === 0 ? (l.state === 'MOVE' ? 15 : 25) : (l.state === 'PROC' && l.tool ? Math.max(0, l.tool.phaseT - S.t) : 40));
            return eta < left;
          }
        }
        return false;
      }).length;
      let go = '', wait = '';
      if (lots.length >= CFG.batchMax) go = `Batch 가득 참 ${lots.length}/${CFG.batchMax} Lot`;
      else if (qRisk) go = `Q-time 임박 Lot이 있어 ${lots.length} Lot으로 즉시 시작`;
      else if (oldest > CFG.batchMaxWait) go = `최대 대기 ${CFG.batchMaxWait}s 초과 → ${lots.length} Lot으로 시작`;
      else if (hot && oldest > 10) go = `Hot Lot 포함 → ${lots.length} Lot으로 시작`;
      else if (!coming) go = `더 올 Lot 없음 → ${lots.length} Lot으로 시작`;
      else wait = `${G[t.group].name} ${t.id}: ${curStep(lots[0]).name} Batch ${lots.length}/${CFG.batchMax} Lot — ${coming} Lot 도착 예정, 최대 ${Math.max(0, CFG.batchMaxWait - oldest).toFixed(0)}s 더 대기`;
      if (go && (!best || lots.length > best.length || qRisk)) { best = lots; why = go; }
      if (wait && t._batchMsg !== key + lots.length + coming) { t._batchMsg = key + lots.length + coming; log('RTD', wait, lots[0]); }
    });
    if (!best) return false;
    startBatch(t, best, why);
    return true;
  }
  function startBatch(t, lots, why) {
    const st = curStep(lots[0]);
    const ok = [];
    lots.forEach(l => {
      t.buffer = t.buffer.filter(b => b !== l);
      const s2 = curStep(l);
      if (s2.qLimit && l.qStart !== null && S.t - l.qStart > s2.qLimit) {
        const over = (S.t - l.qStart).toFixed(0);
        S.stats.qviol++;
        log('MES', `Batch 투입 제외: ${l.id} Q-time 초과 (${over}s > ${s2.qLimit}s)`, l, 'alarm');
        holdLot(l, `Q-time 초과 ${over}s / 한계 ${s2.qLimit}s`, rnd(8, 12), 'reclean');
        l.qStart = null; l._reject = true; l.state = 'HOLD';
        t.outQ.push(l);
      } else ok.push(l);
    });
    if (!ok.length) return;
    S.stats.batches++; S.stats.batchLots += ok.length;
    t.batch = ok;
    t.cur = ok[0];
    t.state = 'PRD'; t.phase = 'trackin'; t.phaseT = S.t + CFG.trackInDur; t.progress = 0;
    ok.forEach(l => {
      l.state = 'PROC'; l.tool = t;
      l.trace.push({ group: t.group, tool: t.id, name: st.name, no: st.no, rework: !!st.rework, t: S.t });
    });
    log('RTD', `${t.id} Batch 시작: ${why} — ${ok.map(l => l.id).join(', ')} (Wafer ${ok.reduce((a, l) => a + l.wafers, 0)}장)`, ok[0], 'good');
    log('MES', `TrackIn Batch ${ok.length} Lot @ ${t.id} · ${st.no}/${F.routeOf(ok[0]).length} ${st.name} · S16F11 PRJobCreate ×${ok.length}, S14F9 CJ 1개`, ok[0]);
    t.phaseT += F.CIM.trackIn(t, ok[0], st);
    ok.forEach(l => emit('trackin', { lot: l, tool: t }));
  }
  function finishBatch(t) {
    const lots = t.batch;
    t.batch = null; t.cur = null; t.phase = null; t.progress = 0; t.state = 'SBY';
    log('EAP', `${t.id} Batch 처리 완료 — ${lots.length} Lot 순서대로 언로드`, lots[0]);
    lots.forEach(l => { l.state = 'UNLOAD'; t.outQ.push(l); });
  }

  function abortProcess(t, lot, r) {
    const sd = F.SENSORS[t.group];
    const n = lot.wafers;
    S.stats.fdcAlarms++;
    log('FDC', `ALARM ${t.id} ${sd.name} Wafer ${r.w} 평균 ${r.v.toFixed(2)}${sd.unit} (알람 한계 ${(sd.nom - sd.tol * 1.6).toFixed(2)}~${(sd.nom + sd.tol * 1.6).toFixed(2)}) → 분류: ${r.cls}`, lot, 'alarm');
    log('EAP', `${t.id} S2F41 STOP (FDC Interlock) → S6F11 ProcessJobAborted · Wafer ${r.w}/${n}에서 중단`, lot, 'alarm');
    const affected = Math.max(1, Math.min(3, r.w - (t.fdc.warnW || r.w) + 1));
    t.badW = (t.badW || 0) + affected;
    t.cur = null; t.phase = null; t.progress = 0;
    lot.tool = null;
    if (t.batch) {
      // Batch 전체 중단: 모든 Lot Hold 후 언로드
      t.batch.forEach(l => {
        l.tool = null;
        holdLot(l, `FDC Interlock — ${r.cls}, Batch 처리 중단`, rnd(9, 13), 'fdc');
        l.hold.affected = 1; l.state = 'HOLD'; l._reject = true;
        t.outQ.push(l);
      });
      t.batch = null;
    } else {
      holdLot(lot, `FDC Interlock — ${r.cls}, Wafer ${r.w}/${n}에서 처리 중단`, rnd(9, 13), 'fdc');
      lot.hold.affected = affected;
      lot.state = 'HOLD';
      dispatchLot(lot, lot.loc.port);
    }
    t.pendingDown = 'UDT';
    t.downReason = `FDC Interlock: ${r.cls}`;
    goDown(t);
    emit('fdc-alarm', { lot, tool: t });
  }

  function finishProcess(t, lot, batched) {
    const st = curStep(lot);
    if (!batched) { t.cur = null; t.phase = null; t.progress = 0; }
    t.moves++;
    if (!lot.monitor) S.moves++;
    lot.state = 'DONEP';
    lot.tool = null;
    if (st.no) lot.xsNo = Math.max(lot.xsNo, st.no);
    if (st.qStart) lot.qStart = S.t;
    if (st.qLimit) lot.qStart = null;
    t.wafersDone = (t.wafersDone || 0) + lot.wafers;
    log('EAP', `${t.id} S6F11 ProcessJobComplete · Wafer ${lot.wafers}장 (E90 추적 완료)`, lot);
    log('MES', `TrackOut ${lot.id} · ${st.name} 완료 · EDC 수집`, lot);
    const pe = F.CIM.processEnd(t, lot, st) || {};
    lot.idx++;
    if (pe.insert) lot.route.splice(lot.idx, 0, pe.insert);

    // PM 인증 Metrology
    if (st.qualFor) {
      const qt = L.toolById[st.qualFor];
      const pass = Math.random() < 0.86;
      S.stats.quals++;
      if (pass) {
        qt.qualMode = false;
        if (qt.state === 'ENG') qt.state = 'SBY';
        log('PMS', `${qt.id} PM 인증 통과 (모니터 Wafer 막두께·파티클 정상) → E10 ENG → SBY, 생산 투입`, lot, 'good');
      } else {
        S.stats.qualFails++;
        qt.requal = true;
        qt.state = 'SDT'; qt.qualMode = false;
        qt.downUntil = S.t + rnd(10, 14);
        log('PMS', `${qt.id} PM 인증 실패 (파티클 수 기준 초과) → 재조정 후 재인증`, lot, 'alarm');
      }
      emit('qual', { tool: qt, pass });
    }
    // SPC 판정 → OCAP(Hold·판정)
    if (st.measures && !lot.monitor) {
      const m = F.CIM.measure(t, lot, st);
      if (m && m.ooc) {
        S.stats.ooc++;
        const pv = lot.vals[st.measures], pt = pv && L.toolById[pv.tool];
        (pt || t).badW = ((pt || t).badW || 0) + (m.k || lot.wafers);
        if (st.rwTo) {
          if (m.split) {
            holdLot(lot, `${m.reason} — Wafer별 판정: ${m.k}장 이탈 (OCAP)`, rnd(8, 12), 'split');
            Object.assign(lot.hold, { k: m.k, rwTo: st.rwTo, measStep: st });
          } else {
            holdLot(lot, `${m.reason} — Rework 판정 대기 (OCAP)`, rnd(8, 13), 'rework');
            lot.hold.rwTo = st.rwTo;
            lot.hold.measStep = st;
          }
        } else if (st.scrap) {
          holdLot(lot, `${m.reason} — Defect 리뷰 대기 (OCAP)`, rnd(7, 11), 'scrap');
        } else {
          holdLot(lot, `${m.reason} — 엔지니어 판정 대기`, rnd(7, 10), 'none');
          lot.hold.note = m.note;
        }
        lot.state = 'HOLD';
      }
    }
    dispatchLot(lot, lot.loc.port);
    emit('trackout', { lot, tool: t });
  }

  // ---------- PM 후 인증 (모니터 Wafer) ----------
  function startQual(t) {
    if (t.group === 'SRT') { t.state = 'SBY'; return; }
    const e = freeEmpty();
    if (!e) {
      log('PMS', `${t.id} 모니터용 FOUP 없음 — 인증 생략하고 생산 투입`, null, 'warn');
      t.state = 'SBY'; return;
    }
    removeFromStocker(e);
    S.empties = S.empties.filter(x => x !== e);
    t.qualMode = true;
    t.state = 'ENG';
    const id = 'MON' + String(S.monSeq++).padStart(3, '0');
    const route = t.group === 'MEA'
      ? [{ key: 'qual', group: 'MEA', name: `PM 인증 Metrology (${t.id})`, detail: '표준 Wafer로 장비 자체 검증', cat: 'meas', real: '30분', pin: t.id, qualFor: t.id, no: null }]
      : [
        { key: 'qual_run', group: t.group, name: `PM 인증 처리 (${t.id})`, detail: '모니터 Wafer로 공정 결과 확인', cat: G[t.group] ? 'meas' : 'meas', real: '1시간', pin: t.id, no: null },
        { key: 'qual_meas', group: 'MEA', name: 'PM Qual Measure', detail: '막두께·파티클 측정', cat: 'meas', real: '30분', qualFor: t.id, no: null }
      ];
    const mon = {
      id, carrier: e.carrier, product: '모니터', prio: 'hot', wafers: 2, monitor: true, route, idx: 0,
      state: 'WAIT', loc: null, hold: null, qStart: null, trace: [], xsNo: 0, startT: S.t, waitSince: S.t - 500,
      job: null, tool: null, reworks: 0, vals: {}, children: [], excursion: 0
    };
    S.lots.push(mon);
    putInStocker(mon, L.startStk, null);
    log('PMS', `${t.id} PM 후 인증 시작 → E10 ENG, 모니터 Lot ${id} (Wafer 2장) 투입`, mon, 'warn');
    emit('qual-start', { tool: t, lot: mon });
  }

  function goDown(t) {
    const kind = t.pendingDown;
    t.pendingDown = null;
    t.state = kind;
    const dur = kind === 'UDT' ? rnd(18, 36) : rnd(20, 30);
    t.downUntil = S.t + dur;
    log('EAP', kind === 'UDT' ? `${t.id} ${t.downReason || '알람 발생'} → UDT (비계획 정지, 예상 ${dur.toFixed(0)}s)` : `${t.id} 예방 정비 시작 → SDT (PM, ${dur.toFixed(0)}s)`, null, kind === 'UDT' ? 'alarm' : 'warn');
    t.downReason = null;
    t.ports.forEach(p => {
      if (p.lot && !p.lot.empty && (p.lot.state === 'QUEUE' || p.lot.state === 'VERIFY')) {
        const lot = p.lot;
        log('MES', `${t.id} 정지 → ${lot.id} 다른 장비로 재Dispatch`, lot, 'warn');
        dispatchLot(lot, p, t);
      }
      if (p.reserved) {
        const job = S.jobs.find(j => j.to === p && j.state !== 'done');
        if (job) redirectJob(job, t);
      }
    });
    emit('down', t);
  }
  F.forceDown = function (t) {
    if (!t) {
      const ups = L.tools.filter(x => x.state !== 'UDT' && x.state !== 'SDT' && !x.pendingDown && x.group !== 'SRT' && !x.qualMode);
      const run = ups.filter(x => x.state === 'PRD' && x.cur && x.phase === 'run' && x.progress < 0.35 && !x.fdc.fault);
      t = run.length ? pick(run) : ups.sort((a, b) => (b.state === 'PRD') - (a.state === 'PRD') || Math.random() - 0.5)[0];
    }
    if (!t) return null;
    if (t.state === 'PRD' && t.cur) F.CIM.injectFault(t);
    else { t.pendingDown = 'UDT'; t.downReason = 'Interlock 알람 ALID 1001'; }
    return t;
  };

  function redirectJob(job, badTool) {
    const lot = job.lot;
    const old = job.to;
    old.reserved = null;
    const st = curStep(lot);
    let to;
    if (lot.empty || !st || st.group === 'SRT' || st.pin) {
      to = lot.empty ? L.startStk.ports[0] : stockerPortFor(nearestStocker(st ? st.group : 'MEA', lot));
      if (badTool && badTool.sortJob) { badTool.sortJob.A.reserved = null; badTool.sortJob.B.reserved = null; badTool.sortJob = null; }
    } else {
      const { best } = pickToolPort(st.group, lot, badTool);
      if (best) { best.port.reserved = lot.id; to = best.port; }
      else to = stockerPortFor(nearestStocker(st.group, lot));
    }
    job.to = to;
    lot.dest = to;
    log('MCS', `${job.id} 목적지 변경 ${old.id} → ${to.id} (장비 정지)`, lot, 'warn');
    const v = job.veh;
    if (v && v.state === 'toDst') v.path = L.route(v.edge, v.pos, to.edge, to.offset);
  }

  // ---------- OHT ----------
  function initVehicles() {
    const spineEdges = L.edges.filter(e => e.kind === 'spine');
    const total = spineEdges.reduce((s, e) => s + e.len, 0);
    for (let i = 0; i < CFG.vehicles; i++) {
      let d = (i / CFG.vehicles) * total, k = 0;
      while (d > spineEdges[k].len) { d -= spineEdges[k].len; k++; }
      S.vehicles.push({
        id: 'V' + String(i + 1).padStart(2, '0'), edge: spineEdges[k].id, pos: d, v: 0,
        state: 'idle', job: null, path: [spineEdges[k].id], carrying: null, hoist: null,
        locks: [], odo: 0, busyTime: 0, failed: null, nextFail: expRnd(CFG.ohtFailMean) + 60, waitCrane: false
      });
    }
  }

  function ensureCruisePath(v) {
    while (v.path.length < 5) v.path.push(L.nextCruiseEdge(v.path[v.path.length - 1]));
  }

  function mcsTick() {
    const queued = S.jobs.filter(j => j.state === 'queued').sort((a, b) => b.prio - a.prio || a.created - b.created);
    for (const job of queued) {
      const idle = S.vehicles.filter(v => v.state === 'idle' && !v.failed);
      if (!idle.length) break;
      let best = null, bd = Infinity;
      idle.forEach(v => {
        const d = L.routeDist(v.edge, v.pos, job.from.edge, job.from.offset);
        if (d < bd) { bd = d; best = v; }
      });
      job.state = 'assigned';
      job.assignT = S.t;
      job.veh = best;
      best.job = job;
      best.state = 'toSrc';
      best.path = L.route(best.edge, best.pos, job.from.edge, job.from.offset);
      log('MCS→OCS', `${job.id} → ${best.id} 배정 (거리 ${(bd / 10).toFixed(0)}m)`, job.lot);
    }
    S.jobs = S.jobs.filter(j => j.state !== 'done' || S.t - j.doneT < 2);
  }

  // OHT 고장 → 구간 차단 → 우회
  function failVehicle(v, reason) {
    if (v.failed || v.hoist) return false;
    v.failed = S.t + rnd(15, 25);
    v.v = 0;
    S.stats.ohtFails++;
    v.locks.forEach(id => { const n = L.nodes[id]; if (n.lock === v.id) n.lock = null; });
    v.locks = [];
    L.nodes.forEach(n => { if (n.q) n.q = n.q.filter(x => x !== v.id); });
    L.blocked.add(v.edge);
    L.recompute();
    log('OCS', `${v.id} ${reason || pick(['주행 모터 과전류', '벨트 장력 센서 이상', '바코드 위치 인식 실패'])} — 정지, 구간 E${v.edge} 차단 (예상 복구 ${(v.failed - S.t).toFixed(0)}s)`, v.carrying || (v.job && v.job.lot), 'alarm');
    if (v.job && v.state === 'toSrc') {
      const job = v.job;
      job.state = 'queued'; job.veh = null;
      v.job = null; v.state = 'idle'; v.waitCrane = false;
      log('MCS', `${job.id} 다른 OHT로 재배정 요청 (${v.id} 고장)`, job.lot, 'warn');
    }
    let n = 0;
    S.vehicles.forEach(u => {
      if (u === v || u.failed || u.hoist) return;
      if (!u.path.slice(1).includes(v.edge)) return;
      if (u.state === 'toSrc' || u.state === 'toDst') {
        const p = u.state === 'toSrc' ? u.job.from : u.job.to;
        const np = L.route(u.edge, u.pos, p.edge, p.offset);
        if (np && !np.slice(1).includes(v.edge)) { u.path = np; n++; }
      } else { u.path = [u.edge]; n++; }
    });
    log('OCS', `차단 구간을 피해 OHT ${n}대 경로 재계산 (막힌 구간 뒤에 있는 차량은 대기)`, null, 'warn');
    emit('oht-fail', v);
    return true;
  }
  F.failVehicle = function (v) {
    if (!v) {
      const c = S.vehicles.filter(x => !x.failed && !x.hoist && x.state !== 'idle' && L.edges[x.edge].kind !== 'bay');
      v = c.length ? pick(c) : pick(S.vehicles.filter(x => !x.failed && !x.hoist));
    }
    return v && failVehicle(v, '주행 모터 과전류 (사용자 주입)') ? v : null;
  };
  function recoverVehicle(v) {
    v.failed = null;
    v.nextFail = S.t + expRnd(CFG.ohtFailMean);
    if (!S.vehicles.some(u => u !== v && u.failed && u.edge === v.edge)) L.blocked.delete(v.edge);
    L.recompute();
    log('OCS', `${v.id} 복구 완료 — 구간 E${v.edge} 개방`, v.carrying || (v.job && v.job.lot), 'good');
  }

  // 경로 앞쪽 차량까지의 간격
  function gapAhead(v) {
    let min = Infinity;
    let acc = -v.pos;
    for (let k = 0; k < v.path.length && acc < CFG.lookahead; k++) {
      const eid = v.path[k];
      for (const u of S.vehicles) {
        if (u === v || u.edge !== eid) continue;
        if (k === 0 && u.pos <= v.pos) continue;
        const g = acc + u.pos;
        if (g < min) min = g;
      }
      acc += L.edges[eid].len;
    }
    return min;
  }

  function vehTick(v, dt) {
    if (v.failed) {
      v.v = 0;
      if (S.t >= v.failed) recoverVehicle(v);
      return;
    }
    if (!v.hoist && S.t >= v.nextFail && L.edges[v.edge].kind !== 'bay') { failVehicle(v); return; }
    if (v.state !== 'idle') v.busyTime += dt;
    if (v.hoist) { hoistTick(v, dt); return; }
    if (v.waitCrane) {
      if (v.job.lot.stkReady) { v.waitCrane = false; startUnload(v); }
      return;
    }
    if (v.state === 'idle') ensureCruisePath(v);

    const e = L.edges[v.edge];
    const vmax = e.kind === 'bay' ? CFG.vmaxBay : CFG.vmaxSpine;
    let target = Infinity;
    if (v.state === 'toSrc' || v.state === 'toDst') {
      const port = v.state === 'toSrc' ? v.job.from : v.job.to;
      target = 0;
      for (let k = 0; k < v.path.length - 1; k++) target += L.edges[v.path[k]].len;
      target += port.offset - v.pos;
    }
    let desired = Math.min(vmax, Math.sqrt(2 * CFG.dec * Math.max(0, target)));
    const gap = gapAhead(v);
    let acc = e.len - v.pos;
    for (let k = 0; k < v.path.length - 1 && acc < CFG.lookahead; k++) {
      if (acc > target) break;
      const a = L.edges[v.path[k]], b = L.edges[v.path[k + 1]];
      const node = L.nodes[a.to];
      if (Math.abs(a.dx - b.dx) + Math.abs(a.dy - b.dy) > 0.1) {
        desired = Math.min(desired, Math.sqrt(CFG.vCurve * CFG.vCurve + 2 * CFG.dec * Math.max(0, acc - 4)));
      }
      if (node.ins.length > 1 && acc < CFG.lockDist) {
        // 앞차가 먼저 이 합류점을 지나야 하므로, 맨 앞 차량만 잠금을 요청한다
        if (gap < acc) break;
        if (!node.lock && (!node.q || !node.q.length || node.q[0] === v.id)) {
          node.lock = v.id; v.locks.push(node.id);
          if (node.q && node.q[0] === v.id) node.q.shift();
        } else if (node.lock !== v.id) {
          node.q = node.q || [];
          if (!node.q.includes(v.id)) node.q.push(v.id);
          desired = Math.min(desired, Math.sqrt(2 * CFG.dec * Math.max(0, acc - 12)));
          break;
        }
      }
      acc += b.len;
    }
    if (gap < Infinity) desired = Math.min(desired, Math.sqrt(2 * CFG.dec * Math.max(0, gap - CFG.safeGap)));
    if (v.v < desired) v.v = Math.min(desired, v.v + CFG.acc * dt);
    else v.v = desired;

    let move = v.v * dt;
    if (move > target) move = Math.max(0, target);
    v.pos += move;
    v.odo += move;
    while (v.pos >= L.edges[v.edge].len - 1e-6 && v.path.length > 1) {
      v.pos -= L.edges[v.edge].len;
      v.path.shift();
      v.edge = v.path[0];
    }
    if (v.locks.length) {
      const ce = L.edges[v.edge];
      v.locks = v.locks.filter(id => {
        const passed = (ce.from === id && v.pos > CFG.vehLen + 4) || (ce.from !== id && ce.to !== id);
        if (passed) { const n = L.nodes[id]; if (n.lock === v.id) n.lock = null; }
        return !passed;
      });
    }
    if ((v.state === 'toSrc' || v.state === 'toDst') && target - move <= 0.05) arrive(v);
  }

  function startUnload(v) {
    const job = v.job;
    v.hoist = { kind: 'unload', t: 0, dur: CFG.hoistDur, port: job.from, done: false };
    job.state = 'pickup';
    log('OHT', `${v.id} @ ${job.from.id} 도착 · E84 언로드 (CS_0·VALID → U_REQ → TR_REQ → READY → BUSY)`, job.lot);
    emit('hoist', { veh: v, lot: job.lot, kind: 'unload' });
  }
  function arrive(v) {
    const job = v.job;
    v.v = 0;
    if (v.state === 'toSrc') {
      if (job.from.kind === 'stk' && job.lot.loc && job.lot.loc.type === 'stk' && !job.lot.stkReady) {
        v.waitCrane = true;
        return;
      }
      startUnload(v);
    } else {
      const p = job.to;
      if (p.kind === 'tool' && !toolUp(p.owner) && !(p.owner.qualMode && job.lot.monitor) && p.owner.group !== 'SRT') {
        redirectJob(job, p.owner);
        return;
      }
      if (p.kind === 'tool' && p.owner.group === 'SRT' && (p.owner.state === 'UDT' || p.owner.state === 'SDT')) {
        redirectJob(job, p.owner);
        return;
      }
      v.hoist = { kind: 'load', t: 0, dur: CFG.hoistDur, port: p, done: false };
      log('OHT', `${v.id} @ ${p.id} 도착 · E84 로드 (CS_0·VALID → L_REQ → TR_REQ → READY → BUSY)`, job.lot);
      emit('hoist', { veh: v, lot: job.lot, kind: 'load' });
    }
  }

  function hoistTick(v, dt) {
    const h = v.hoist, job = v.job, lot = job.lot;
    h.t += dt;
    if (!h.done && h.t >= h.dur * 0.5) {
      h.done = true;
      if (h.kind === 'unload') {
        const p = h.port;
        if (p.kind === 'tool') { p.lot = null; p.state = 'empty'; }
        else removeFromStocker(lot);
        lot.loc = { type: 'veh', veh: v };
        v.carrying = lot;
      } else {
        const p = h.port;
        v.carrying = null;
        if (p.kind === 'tool') {
          p.lot = lot; p.reserved = null;
          lot.loc = { type: 'port', port: p };
          lot.state = 'VERIFY';
          lot.verifyUntil = S.t + CFG.verifyDur;
          lot.arriveT = S.t;
          log('EAP', `${p.owner.id} 캐리어 ID 판독 ${lot.carrier} → S6F11 CarrierIDRead → 생산실행 확인 → S3F17 ProceedWithCarrier`, lot);
        } else {
          const stk = p.owner;
          if (lot.monitor) {
            // 모니터 Wafer 반납 → 빈 FOUP으로
            S.lots = S.lots.filter(l => l !== lot);
            const e = newEmpty(lot.carrier);
            S.empties.push(e);
            putInStocker(e, stk, p);
            log('MCS', `모니터 Lot ${lot.id} 반납 — FOUP ${lot.carrier} 빈 FOUP으로 재사용`, null);
          } else if (lot.empty) {
            lot.state = 'EMPTY';
            if (!S.empties.includes(lot)) S.empties.push(lot);
            putInStocker(lot, stk, p);
          } else {
            putInStocker(lot, stk, p);
            if (stk.kind === 'out') {
              lot.state = 'SHIP';
              lot.endT = S.t;
              S.done.push(lot);
              S.returns.push({ t: S.t + 30, carrier: lot.carrier });
              log('MES', `Fab Out ${lot.id} · Wafer ${lot.wafers}장 · Rework ${lot.reworks}회 · ${lot.trace.length}회 장비 방문 (FOUP은 출하 후 Clean해 재사용)`, lot, 'good');
              emit('fabout', lot);
              const shipped = stk.lots.filter(x => x.state === 'SHIP');
              if (shipped.length > 12) removeFromStocker(shipped[0]);
            } else {
              lot.state = lot.hold ? 'HOLD' : 'WAIT';
              log('MCS', `${stk.id} 입고 ${lot.carrier} → Crane이 선반 ${lot.slot + 1}번에 보관 (보관 ${stk.lots.length}개)`, lot);
            }
          }
        }
      }
    }
    if (h.t >= h.dur) {
      v.hoist = null;
      if (h.kind === 'unload') {
        v.state = 'toDst';
        job.state = 'carry';
        v.path = L.route(v.edge, v.pos, job.to.edge, job.to.offset);
        if (job.to.kind === 'tool' && !toolUp(job.to.owner) && !(job.to.owner.qualMode && lot.monitor) && job.to.owner.group !== 'SRT') redirectJob(job, job.to.owner);
      } else {
        job.state = 'done';
        job.doneT = S.t;
        (S.xfer || (S.xfer = [])).push({ wait: (job.assignT || job.created) - job.created, total: S.t - job.created, t: S.t });
        if (S.xfer.length > 200) S.xfer.shift();
        lot.job = null;
        v.job = null;
        v.state = 'idle';
        v.path = [v.edge];
      }
    }
  }

  // ---------- 통계 ----------
  F.kpis = function () {
    const done = S.done.filter(l => !l.monitor);
    const tat = done.length ? done.reduce((a, l) => a + (l.endT - l.startT), 0) / done.length : 0;
    const yields = done.filter(l => l.predYield).map(l => l.predYield);
    const tools = L.tools;
    const sum = k => tools.reduce((a, t) => a + ((t.st && t.st[k]) || 0), 0);
    const tot = Math.max(1, sum('PRD') + sum('SBY') + sum('ENG') + sum('SDT') + sum('UDT'));
    const bott = (L.toolsByGroup.EUV || []);
    const bu = bott.reduce((a, t) => a + ((t.st && t.st.PRD) || 0), 0) / Math.max(1, bott.reduce((a, t) => a + t.upTime, 0));
    return {
      t: S.t, wip: S.lots.filter(isWip).length, moves: S.moves, out: done.length, tat,
      yield: yields.length ? yields.reduce((a, b) => a + b, 0) / yields.length : null,
      toolUtil: sum('PRD') / tot, euvUtil: bu,
      ohtUtil: S.vehicles.reduce((a, v) => a + v.busyTime, 0) / Math.max(1, S.t * S.vehicles.length),
      ...S.stats
    };
  };

  function sample() {
    const k = F.kpis();
    S.series.push({ t: S.t, wip: k.wip, moves: S.moves, out: k.out, oht: S.vehicles.filter(v => v.state !== 'idle').length / S.vehicles.length, prd: L.tools.filter(t => t.state === 'PRD').length / L.tools.length });
    if (S.series.length > 240) S.series.shift();
  }

  // ---------- 초기화 ----------
  function seed() {
    initVehicles();
    for (let i = 0; i < CFG.empties; i++) {
      const e = newEmpty(nextCarrier());
      S.empties.push(e);
      putInStocker(e, L.startStk, null);
    }
    const n = CFG.wipInit;
    // 처음 WIP: 제품을 고르게 섞고, 각 Lot을 자기 Route 위에 고르게 펼친다
    const mix = ['LGC-5A', 'AP-3G', 'LGC-5A', 'PMIC-28', 'AP-5X', 'HPC-3G', 'LGC-5A', 'DDI-28'];
    for (let i = 0; i < n; i++) {
      const product = mix[i % mix.length], len = F.routeOf(F.productTech(product)).length;
      let idx = Math.round(1 + (i / (n - 1)) * (len - 3));
      if (i === n - 1) idx = len - 2;
      const lot = newLot(idx, i === 7 || i === 21 ? 'hot' : 'normal', null, product);
      lot.startT = -idx * 9 - rnd(0, 20);
      for (let k = 0; k < idx; k++) {
        const s = lot.route[k];
        lot.trace.push({ group: s.group, tool: pick(L.toolsByGroup[s.group]).id, name: s.name, no: s.no, rework: false, t: lot.startT + k * 9 });
      }
      S.lots.push(lot);
      const st = curStep(lot);
      putInStocker(lot, pick(L.stockersByGroup[st.group]), null);
      lot.waitSince = -rnd(0, 10);
      if (lot.route[idx - 1].qStart) lot.qStart = -rnd(0, 10);
    }
    log('MES', `Fab 가동 · WIP ${n} Lot · 장비 ${L.tools.length}대 · OHT ${CFG.vehicles}대 · 빈 FOUP ${CFG.empties}개 · 제품 ${F.TECH_ORDER.map(t => F.TECHS[t].name + ' ' + F.TECHS[t].route.length + ' Step').join(' / ')}`, null, 'good');
  }

  // ---------- 메인 Step ----------
  F.step = function (dt) {
    const sub = 0.04;
    let left = dt;
    while (left > 1e-6) {
      const h = Math.min(sub, left);
      left -= h;
      S.t += h;
      S.dispatchAcc += h; S.schedAcc += h; S.seriesAcc += h;
      if (S.dispatchAcc >= 0.25) { S.dispatchAcc = 0; rtdTick(); mcsTick(); }
      if (S.schedAcc >= 2) { S.schedAcc = 0; schedTick(); }
      if (S.seriesAcc >= 15) { S.seriesAcc = 0; sample(); }
      L.stockers.forEach(s => craneTick(s, h));
      L.tools.forEach(t => toolTick(t, h));
      S.vehicles.forEach(v => vehTick(v, h));
    }
  };

  F.lotPos = function (lot) {
    const loc = lot.loc;
    if (!loc) return null;
    if (loc.type === 'tool') {
      const t = loc.tool, all = [...t.buffer, ...(t.batch || []), ...t.outQ];
      const i = Math.max(0, all.indexOf(lot));
      return { x: t.left ? t.x + 16 + (i % 3) * 14 : t.x + 22 + (i % 3) * 14, y: t.y + 24 + Math.floor(i / 3) * 14 };
    }
    if (loc.type === 'port') return { x: loc.port.x, y: loc.port.y };
    if (loc.type === 'veh') return L.pointOn(loc.veh.edge, loc.veh.pos);
    if (loc.type === 'stk') {
      const s = loc.stk;
      if (lot.stkVis === 'crane') return { x: s.crane.x, y: s.crane.y };
      if (lot.stkVis === 'port' && lot.entry) return lot.entry;
      return F.stockerSlot(s, lot.slot || 0);
    }
  };
  F.stockerSlot = function (s, i) {
    if (s.kind === 'bay') {
      const col = i % 3, row = Math.floor(i / 3);
      return { x: s.x + 14 + col * 20, y: s.y + 20 + row * 20 };
    }
    const col = i % 2, row = Math.floor(i / 2);
    return { x: s.x + 15 + col * 20, y: s.y + 36 + row * 20 };
  };

  F.toolUp = toolUp;
  F.curStep = curStep;
  seed();
})(window.FAB);
