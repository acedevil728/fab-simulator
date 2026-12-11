/* CIM 모듈: RMS · R2R · VM · APC(샘플링) · SPC · FDC · PMS · YMS
   sim.js가 TrackIn / Wafer 처리 / 공정 종료 / Metrology 시점에 이 모듈들을 부른다. */
(function (F) {
  const S = F.S, L = F.L, log = F.log;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const expRnd = m => -Math.log(1 - Math.random()) * m;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const f2 = (x, d) => (x >= 0 ? '+' : '') + x.toFixed(d === undefined ? 2 : d);
  const fx = (x, d) => x.toFixed(d === undefined ? 2 : d);

  const C = { ctl: {}, spc: {}, recipes: {}, faultMean: 12000, hwFailMean: 9000 };
  F.CIM = C;
  const BASE = { DIF: 700, CLN: 62, PHO: 0, EUV: 0, ETC: 0, IMP: 0, SRT: -20, CVD: 0.3, MET: 0, CMP: 1.5, MEA: 1 };
  const FL = F.FLAGS;

  Object.keys(F.CTL).forEach(id => {
    const d = F.CTL[id];
    d.cNom = d.target - d.b * d.u0;
    C.ctl[id] = { est: {}, hist: [] };
  });
  const digits = d => (d.sigma < 0.2 ? 2 : d.sigma < 1 ? 2 : 1);

  // ---------- 장비 초기화 ----------
  L.tools.forEach(t => {
    t.cTrue = {}; t.justPM = {};
    t.fdc = { trace: [], prev: [], sum: [], fault: null, warned: false, wIdx: -1, lot: null };
    t.pmLimit = Math.round(F.PM_WAFERS[t.group] * rnd(0.85, 1.15));
    t.wafersPM = Math.round(t.pmLimit * rnd(0, 0.75));
    t.pmWarned = false;
    t.nextFail = expRnd(C.hwFailMean) + 30;
    t.nextPm = Infinity;
    t.nextFault = t.group === 'SRT' ? Infinity : expRnd(C.faultMean) + 15;
  });
  function cTrue(t, id) {
    const d = F.CTL[id];
    if (t.cTrue[id] === undefined) t.cTrue[id] = d.cNom + gauss() * 1.5 * d.sigma;
    return t.cTrue[id];
  }

  // ---------- RMS + R2R : TrackIn ----------
  C.trackIn = function (t, lot, st) {
    const ppid = `${t.group}-${(st.key || st.cat).toUpperCase()}${st.rework ? '-RW' : ''}`.replace(/[^A-Z0-9_-]/g, '');
    if (!C.recipes[ppid]) C.recipes[ppid] = { ver: 3 + Math.floor(Math.random() * 14) };
    const ver = C.recipes[ppid].ver;
    lot.ppid = ppid;
    let delay = 0;
    if (Math.random() < 0.02) {
      log('RMS', `${t.id} Recipe 바디 불일치 (S7F25 업로드 비교, 체크섬 다름) → 골든 Recipe ${ppid} v${ver} 재다운로드 S7F23`, lot, 'warn');
      delay = 0.8;
    } else {
      log('RMS', `PPID ${ppid} v${ver} 승인본 확인 · ${t.id} 장비 Recipe와 체크섬 일치`, lot);
    }
    if (st.ctl && !FL.r2r) {
      const d = F.CTL[st.ctl];
      lot.run = { id: st.ctl, u: d.u0, est: d.cNom, ff: 0, tool: t.id };
      log('R2R', `${d.name}: R2R 꺼짐 — 고정 Recipe ${d.knob} ${d.u0} ${d.ku}`, lot);
      log('EAP', `${t.id} S2F41 PP-SELECT ${ppid} → HCACK 0`, lot);
    } else if (st.ctl) {
      const r = r2rSet(t, lot, st.ctl);
      log('RMS', `Recipe 파라미터 오버라이드 ${F.CTL[st.ctl].knob}=${fx(r.u, 2)} ${F.CTL[st.ctl].ku} (R2R 지시) → EAP S2F41 PP-SELECT`, lot);
    } else {
      log('EAP', `${t.id} S2F41 PP-SELECT ${ppid} → HCACK 0`, lot);
    }
    t.fdc.wIdx = -1; t.fdc.trace = []; t.fdc.lot = lot.id;
    return delay;
  };

  function r2rSet(t, lot, id) {
    const d = F.CTL[id], c = C.ctl[id];
    let est = c.est[t.id];
    const fresh = est === undefined;
    if (fresh) est = d.cNom;
    let ff = 0, ffNote = '';
    if (d.ff) {
      const v = lot.vals[d.ff.from];
      if (v) {
        const x = v.meas !== undefined ? v.meas : v.vm !== undefined ? v.vm : v.y;
        ff = d.ff.k * (x - d.ff.nom);
        ffNote = ` · 피드포워드: 앞 공정 ${F.CTL[d.ff.from].out} ${fx(x, 1)} → ${f2(ff, 2)}`;
      }
    }
    let u = (d.target - est - ff) / d.b;
    u = Math.max(d.u0 - d.urange, Math.min(d.u0 + d.urange, u));
    lot.run = { id, u, est, ff, tool: t.id };
    log('R2R', `${d.name} @${t.id}: 장비 오프셋 추정 ${f2(est - d.cNom, digits(d))}${fresh ? ' (첫 컨텍스트, 기본값)' : ''}${ffNote} → ${d.knob} ${fx(u, 2)} ${d.ku}`, lot);
    return lot.run;
  }

  function r2rUpdate(id, toolId, lot, y, isVm) {
    if (!FL.r2r) return;
    const d = F.CTL[id], c = C.ctl[id], v = lot.vals[id];
    const t = L.toolById[toolId];
    const lam = t && t.justPM[id] ? 0.7 : 0.35;
    const obs = y - d.b * v.u - (v.ff || 0);
    const old = c.est[toolId] !== undefined ? c.est[toolId] : d.cNom;
    const nw = lam * obs + (1 - lam) * old;
    c.est[toolId] = nw;
    if (t) t.justPM[id] = false;
    log('R2R', `${d.name} ${isVm ? 'VM' : '실측'} ${fx(y, digits(d))}${d.ou} (목표 ${d.target}) → EWMA λ=${lam} 오프셋 ${f2(old - d.cNom, digits(d))} → ${f2(nw - d.cNom, digits(d))} (${toolId})`, lot);
  }
  function histPush(id, e) { const h = C.ctl[id].hist; h.push(e); if (h.length > 60) h.shift(); }

  // ---------- 공정 종료: PMS · 공정 결과 · VM ----------
  C.processEnd = function (t, lot, st) {
    const out = {};
    // PMS: 사용량 카운터
    t.wafersPM += lot.wafers;
    if (t.wafersPM >= t.pmLimit && !t.pendingDown) {
      t.pendingDown = 'SDT';
      log('PMS', `${t.id} PM 도래 ${t.wafersPM}/${t.pmLimit}장 → 현재 Lot 후 PM 예약 (생산실행에 장비 상태 변경 통보)`, null, 'warn');
    } else if (t.wafersPM >= t.pmLimit * 0.9 && !t.pmWarned) {
      t.pmWarned = true;
      log('PMS', `${t.id} PM 임박 ${Math.round(t.wafersPM / t.pmLimit * 100)}% — RTD에 우선순위 하향 요청`, null);
    }
    if (!st.ctl) return out;
    const id = st.ctl, d = F.CTL[id];
    const run = lot.run && lot.run.id === id ? lot.run : { u: d.u0, est: d.cNom, ff: 0, tool: t.id };
    let ffTrue = 0;
    if (d.ff && lot.vals[d.ff.from]) ffTrue = d.ff.k * (lot.vals[d.ff.from].y - d.ff.nom);
    const faultShift = t.fdc.fault ? t.fdc.fault.level * t.fdc.fault.sign * d.sigma * 1.5 : 0;
    const y = cTrue(t, id) + d.b * run.u + ffTrue + gauss() * d.sigma + faultShift;
    // 장비 상태는 계속 변한다: 드리프트 + 가끔 계단형 시프트
    t.cTrue[id] += gauss() * d.drift;
    if (Math.random() < d.exc) t.cTrue[id] += (Math.random() < 0.5 ? -1 : 1) * rnd(3.5, 5) * d.sigma;
    lot.vals[id] = { y, u: run.u, tool: t.id, est: run.est, ff: run.ff };
    lot.lastCtl = id;
    const entry = { t: S.t, lot: lot.id, tool: t.id, u: run.u, y, vm: d.meas === 'VM', ooc: false };
    if (d.meas === 'VM' && !FL.vm) {
      entry.unseen = true;
      log('APC', `${d.out}: VM 꺼짐 — 결과를 알 수 없어 R2R 피드백 없음`, lot);
    } else if (d.meas === 'VM') {
      const yv = y + gauss() * 0.3 * d.sigma;
      lot.vals[id].vm = yv;
      entry.y = yv;
      const r2 = 0.86 + Math.random() * 0.1;
      log('VM', `${t.id} FDC 요약 변수 ${3 + Math.floor(Math.random() * 6)}개 → ${d.out} 예측 ${fx(yv, digits(d))}${d.ou} (모델 R² ${r2.toFixed(2)})`, lot);
      r2rUpdate(id, t.id, lot, yv, true);
      if (Math.abs(yv - d.target) > d.spec * 0.85) {
        log('APC', `VM 경보: ${d.out} ${fx(yv, digits(d))}${d.ou}가 관리선 근처 → 실측 Metrology Step 추가 지시`, lot, 'warn');
        out.insert = {
          group: 'MEA', name: `추가 실측: ${d.out}`, detail: 'VM 경보로 APC가 실측을 지시', cat: 'meas', real: '20분',
          rework: true, no: null, measures: id, extra: true
        };
      }
    } else {
      log('APC', `${d.out} 실측 대기 — 다음 Metrology 결과로 R2R 피드백 예정`, lot);
    }
    histPush(id, entry);
    lot.lastEntry = entry;
    return out;
  };

  // ---------- APC 동적 샘플링 ----------
  C.skip = function (lot, st) {
    if (!st.sample || st.sampled) return st.sampled === 'skip';
    if (!FL.sampling) { st.sampled = 'measure'; return false; }
    const id = st.measures;
    const recent = (C.spc[id] ? C.spc[id].pts.slice(-6) : []).some(p => p.ooc);
    const v = F.CTL[id] && lot.vals[id];
    const pmTool = v && L.toolById[v.tool] && L.toolById[v.tool].justPM[id];
    let why = '';
    if (lot.prio === 'hot') why = '';
    if (recent) why = '최근 OOC 이력';
    else if (pmTool) why = 'PM 직후 장비';
    else if (Math.random() < st.sample) why = `${Math.round(st.sample * 100)}% 샘플링 대상`;
    if (why) {
      st.sampled = 'measure';
      log('APC', `${st.name}: Metrology 수행 (${why})`, lot);
      return false;
    }
    st.sampled = 'skip';
    log('APC', `${st.name}: 샘플링 제외 — 최근 결과 안정, Metrology 생략`, lot);
    log('MES', `${st.name} 스킵 처리 → 다음 Step으로 이동`, lot);
    return true;
  };

  // ---------- SPC ----------
  function spcAdd(id, e) {
    const s = C.spc[id] || (C.spc[id] = { pts: [] });
    s.pts.push(e);
    if (s.pts.length > 60) s.pts.shift();
    return s;
  }
  function poisson(l) { let k = 0, p = 1; const L0 = Math.exp(-l); do { k++; p *= Math.random(); } while (p > L0); return k - 1; }

  C.measure = function (tm, lot, st) {
    const id = st.measures;
    if (F.CTL[id]) {
      const d = F.CTL[id], v = lot.vals[id];
      if (!v) return null;
      const m = v.y + gauss() * 0.1 * d.sigma;
      v.meas = m;
      const ooc = Math.abs(m - d.target) > d.spec;
      const s = spcAdd(id, { t: S.t, v: m, lot: lot.id, tool: v.tool, mtool: tm.id, ooc });
      const dg = digits(d);
      log('SPC', `${d.name} ${d.out} ${fx(m, dg)}${d.ou} · 관리한계 ${fx(d.target - d.spec, dg)}~${fx(d.target + d.spec, dg)} → ${ooc ? 'OOC (이탈)' : '정상'}`, lot, ooc ? 'alarm' : 'info');
      weco(id, s, d.target, d.spec, lot);
      if (v.vm !== undefined) log('VM', `실측 ${fx(m, dg)} vs 예측 ${fx(v.vm, dg)} → 오차 ${f2(v.vm - m, dg)}, 모델 바이어스 갱신`, lot);
      if (!ooc) r2rUpdate(id, v.tool, lot, m, false);
      else log('R2R', `OOC 데이터는 컨트롤러 갱신에서 제외 (${v.tool})`, lot, 'warn');
      const h = C.ctl[id].hist.slice().reverse().find(e => e.lot === lot.id);
      if (h) { h.y = m; h.vm = false; h.ooc = ooc; }
      if (ooc && !st.rwTo) return { ooc, reason: `${d.out} OOC ${fx(m, dg)}${d.ou} (실측)`, note: `${d.out} 편차 확인 — 후속 공정 R2R 피드포워드로 보정하고 진행` };
      if (!ooc) return { ooc };
      // Wafer별 측정: 이탈 정도가 작으면 일부 Wafer만 이탈 → Split Rework
      const n = lot.wafers;
      const big = Math.abs(m - d.target) > d.spec * 1.6;
      const k = big ? Math.ceil(n * rnd(0.55, 0.9)) : Math.max(1, Math.min(n - 1, Math.round(rnd(2, 8))));
      const split = !big && n >= 6 && k <= n * 0.4;
      log('SPC', `Wafer별 결과: ${n}장 중 ${k}장 이탈 (${pickSlots(n, k)}) → ${split ? 'Split Rework 후보' : 'Lot 전체 Rework 후보'}`, lot, 'warn');
      return { ooc, k, split, reason: `${d.name} ${d.out} ${fx(m, dg)}${d.ou} 관리한계 이탈` };
    }
    if (id === 'DEFECT') {
      const sd = F.SPCDEF.DEFECT;
      let n = poisson(sd.target) + Math.round((lot.excursion || 0) * 40);
      if (Math.random() < 0.07) n += 12 + Math.floor(Math.random() * 14);
      const ooc = n > sd.ucl;
      lot.defects = n;
      spcAdd(id, { t: S.t, v: n, lot: lot.id, tool: tm.id, ooc });
      log('SPC', `Defect 수 c-차트 ${n}개/Wafer (UCL ${sd.ucl}) → ${ooc ? 'OOC' : '정상'}`, lot, ooc ? 'alarm' : 'info');
      return { ooc, reason: `Defect 수 ${n}개 — UCL ${sd.ucl} 초과` };
    }
    if (id === 'WAT-VTH') {
      const sd = F.SPCDEF['WAT-VTH'];
      const ecd = lot.vals['G-ECD'] ? lot.vals['G-ECD'].y : 18;
      const hk = lot.vals['HK'] ? lot.vals['HK'].y : 1.8;
      const vth = sd.target + 0.006 * (ecd - 18) + 0.15 * (hk - 1.8) + gauss() * 0.003;
      const ooc = Math.abs(vth - sd.target) > sd.spec;
      lot.vth = vth;
      spcAdd(id, { t: S.t, v: vth, lot: lot.id, tool: tm.id, ooc });
      log('SPC', `WAT Vth ${vth.toFixed(3)}V (Gate 길이 ${ecd.toFixed(1)}nm, HfO₂ ${hk.toFixed(2)}nm 영향) → ${ooc ? 'OOC' : '정상'}`, lot, ooc ? 'alarm' : 'info');
      // YMS: Yield 예측 — 모든 제어 변수의 목표 이탈, Defect, FDC 미검출 이상, Rework를 반영
      let y = 0.95;
      Object.keys(F.CTL).forEach(k => {
        const v = lot.vals[k]; if (!v) return;
        const x = v.meas !== undefined ? v.meas : v.y;
        y -= 0.03 * Math.max(0, Math.abs(x - F.CTL[k].target) / F.CTL[k].spec - 0.5);
      });
      y -= 0.002 * (lot.defects || 6) + 0.004 * lot.reworks + 0.25 * Math.abs(vth - sd.target) + 0.5 * (lot.excursion || 0);
      lot.predYield = Math.max(0.6, Math.min(0.97, y));
      log('YMS', `WAT·Metrology 이력 결합 → 예측 EDS Yield ${(lot.predYield * 100).toFixed(1)}% (Rework ${lot.reworks}회, Defect ${lot.defects || '미측정'})`, lot);
      return { ooc, reason: `WAT Vth ${vth.toFixed(3)}V 규격 이탈`, note: 'Vth 편차 — 속도 등급 하향 조건으로 출하 진행' };
    }
    return null;
  };

  function pickSlots(n, k) {
    const a = [];
    while (a.length < Math.min(k, 6)) { const x = 1 + Math.floor(Math.random() * n); if (!a.includes(x)) a.push(x); }
    return '슬롯 ' + a.sort((x, y) => x - y).join(',') + (k > 6 ? '…' : '');
  }
  function weco(id, s, target, spec, lot) {
    const p = s.pts.slice(-3);
    if (p.length < 3) return;
    const z = 2 / 3 * spec;
    const hi = p.filter(e => e.v - target > z).length, lo = p.filter(e => target - e.v > z).length;
    if ((hi >= 2 || lo >= 2) && !p[2].ooc) log('SPC', `WECO 규칙 2 (3점 중 2점이 2σ 밖) — 공정 엔지니어 알림`, lot, 'warn');
  }

  // ---------- FDC ----------
  function shape(ph) {
    if (ph < 0.15) return ph / 0.15;
    if (ph > 0.88) return Math.max(0, (1 - ph) / 0.12);
    return 1;
  }
  C.waferTick = function (t, lot) {
    const f = t.fdc, sd = F.SENSORS[t.group];
    // Defect 발생 (조용히 시작해서 점점 커진다)
    if (!f.fault && S.t >= t.nextFault) {
      f.fault = { level: 0.1, rate: rnd(0.07, 0.16), cls: pick(F.FAULTS[t.group]), sign: Math.random() < 0.5 ? -1 : 1 };
      t.nextFault = Infinity;
    }
    const n = lot.wafers;
    const pos = Math.min(n - 1e-6, t.progress * n);
    const i = Math.floor(pos), ph = pos - i;
    let res = null;
    if (i !== f.wIdx) {
      if (f.wIdx >= 0 && f.trace.length) res = finishWafer(t, lot);
      f.trace = []; f.wIdx = i;
      if (f.fault) f.fault.level += f.fault.rate;
    }
    const base = BASE[t.group];
    const sh = shape(ph);
    const fault = f.fault ? f.fault.level * f.fault.sign * sd.tol * sh : 0;
    const v = base + (sd.nom - base) * sh + fault + gauss() * sd.noise * (0.4 + sh);
    f.trace.push({ p: ph, v });
    return res;
  };
  function finishWafer(t, lot) {
    const f = t.fdc, sd = F.SENSORS[t.group];
    const pl = f.trace.filter(e => e.p > 0.25 && e.p < 0.8);
    if (!pl.length) return null;
    const m = pl.reduce((a, e) => a + e.v, 0) / pl.length;
    const dev = Math.abs(m - sd.nom) / sd.tol;
    const lvl = dev > 1.6 ? 'alarm' : dev > 1 ? 'warn' : 'ok';
    f.sum.push({ v: m, lot: lot.id, w: f.wIdx + 1, lvl: FL.fdc ? lvl : 'off' });
    if (!FL.fdc) {
      // FDC가 없으면 이상이 감지되지 않고 Wafer가 그대로 흘러간다
      if (dev > 1) lot.excursion = (lot.excursion || 0) + 0.004 * dev;
      if (f.sum.length > 90) f.sum.shift();
      f.prev.unshift(f.trace); if (f.prev.length > 5) f.prev.pop();
      return null;
    }
    if (f.sum.length > 90) f.sum.shift();
    f.prev.unshift(f.trace);
    if (f.prev.length > 5) f.prev.pop();
    if (lvl === 'alarm') {
      return { alarm: true, v: m, cls: f.fault ? f.fault.cls : '원인 미상', w: f.wIdx + 1 };
    }
    if (lvl === 'warn' && !f.warned) {
      f.warned = true;
      f.warnW = f.wIdx + 1;
      log('FDC', `${t.id} ${sd.name} Wafer ${f.wIdx + 1} 평균 ${m.toFixed(2)}${sd.unit} — 경고 한계(${(sd.nom - sd.tol).toFixed(2)}~${(sd.nom + sd.tol).toFixed(2)}) 초과, 추세 감시`, lot, 'warn');
    }
    return null;
  }
  C.injectFault = function (t) {
    t.fdc.fault = { level: 0.3, rate: rnd(0.12, 0.15), cls: pick(F.FAULTS[t.group]), sign: Math.random() < 0.5 ? -1 : 1 };
    log('EAP', `${t.id} 센서 이상 징후 발생 (사용자 주입) — FDC가 트레이스를 감시 중`, t.cur, 'warn');
  };

  C.repairDone = function (t) {
    if (t.fdc.fault) log('FDC', `${t.id} 수리 후 트레이스 정상 복귀 확인 (${t.fdc.fault.cls} 해소)`, null);
    t.fdc.fault = null; t.fdc.warned = false;
    t.nextFault = S.t + expRnd(C.faultMean);
    t.nextFail = S.t + expRnd(C.hwFailMean);
  };
  C.pmDone = function (t) {
    t.wafersPM = 0; t.pmWarned = false;
    t.pmLimit = Math.round(F.PM_WAFERS[t.group] * rnd(0.85, 1.15));
    t.fdc.fault = null; t.fdc.warned = false;
    t.nextFault = S.t + expRnd(C.faultMean);
    const ids = Object.keys(t.cTrue);
    ids.forEach(id => { t.cTrue[id] += gauss() * 2 * F.CTL[id].sigma; t.justPM[id] = true; });
    log('PMS', `${t.id} PM 완료 — 소모품 교체, 카운터 리셋, 시즈닝 통과`, null);
    if (ids.length) log('APC', `${t.id} PM 후 첫 Lot: ${ids.map(i => F.CTL[i].name).join(', ')} R2R 가중치 λ 0.35 → 0.7 (빠른 재학습)`, null);
  };

  C.SENSOR_BASE = BASE;

  // ---------- 가동 전 이력 (차트가 처음부터 비어 있지 않도록) ----------
  (function warmup() {
    Object.keys(F.CTL).forEach(id => {
      const d = F.CTL[id];
      const step = F.ALL_STEPS.find(s => s.ctl === id);
      const tools = L.toolsByGroup[step.group];
      const meas = F.ALL_STEPS.find(s => s.measures === id);
      for (let k = 0; k < 24; k++) {
        const t = pick(tools);
        const est = C.ctl[id].est[t.id] !== undefined ? C.ctl[id].est[t.id] : d.cNom;
        const ff = d.ff ? gauss() * F.CTL[d.ff.from].sigma : 0;
        let u = (d.target - est - ff) / d.b;
        u = Math.max(d.u0 - d.urange, Math.min(d.u0 + d.urange, u));
        const y = cTrue(t, id) + d.b * u + ff + gauss() * d.sigma;
        t.cTrue[id] += gauss() * d.drift;
        const vm = d.meas === 'VM';
        const yo = vm ? y + gauss() * 0.3 * d.sigma : y;
        const ooc = !vm && Math.abs(yo - d.target) > d.spec;
        if (!ooc) C.ctl[id].est[t.id] = 0.35 * (yo - d.b * u - ff) + 0.65 * est;
        const tt = -400 + k * 16;
        C.ctl[id].hist.push({ t: tt, lot: 'A23' + String(10 + k).padStart(2, '0'), tool: t.id, u, y: yo, vm, ooc });
        if (meas) spcAdd(id, { t: tt, v: yo, lot: 'A23' + String(10 + k).padStart(2, '0'), tool: t.id, ooc });
      }
    });
    for (let k = 0; k < 24; k++) {
      const n = poisson(F.SPCDEF.DEFECT.target);
      spcAdd('DEFECT', { t: -400 + k * 16, v: n, lot: 'A23' + (10 + k), tool: 'MEA-0' + (1 + k % 3), ooc: n > F.SPCDEF.DEFECT.ucl });
      const v = F.SPCDEF['WAT-VTH'].target + gauss() * 0.006;
      spcAdd('WAT-VTH', { t: -400 + k * 16, v, lot: 'A23' + (10 + k), tool: 'MEA-0' + (1 + k % 3), ooc: false });
    }
  })();
})(window.FAB);
