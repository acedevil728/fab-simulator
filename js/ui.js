/* 화면 패널, 컨트롤, 메인 루프 */
(function (F) {
  const S = F.S, L = F.L, G = F.GROUPS, CATS = F.CATS;
  const $ = id => document.getElementById(id);
  let speed = 2, paused = false, tab = 'lot';

  // ---------- 선택 ----------
  F.selected = null;
  F.select = function (id, follow) {
    F.selected = id;
    F.focusTool = null;
    stepsKey = '';
    if (tab === 'eq' || tab === 'ship') setTab('lot');
    updateLot(true);
    if (follow) F.followLot(true, true);
    else F.renderFab.syncFollowBtn();
  };
  function pickDefault() {
    const cands = S.lots.filter(l => l.state !== 'SHIP' && l.idx > 15 && l.idx < 40);
    const l = cands.find(x => x.state === 'MOVE') || cands[0] || S.lots[0];
    F.select(l.id);
  }

  // ---------- 탭 ----------
  function setTab(t) {
    tab = t;
    document.querySelectorAll('.tabs button').forEach(b => {
      b.classList.toggle('on', b.dataset.tab === t);
      b.setAttribute('aria-selected', b.dataset.tab === t);
    });
    ['lot', 'cim', 'ctl', 'log', 'eq', 'ship'].forEach(k => ($('pane-' + k).hidden = k !== t));
    if (t === 'cim') F.charts.renderCimDetail(true);
    if (t === 'log') renderLog(true);
    if (t === 'eq') renderEq();
    if (t === 'ship') renderShip();
  }
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

  // ---------- 컨트롤 ----------
  function setPaused(p) {
    paused = p;
    $('btn-play').textContent = paused ? '▶' : '❚❚';
    $('btn-play').setAttribute('aria-label', paused ? '재생' : '일시정지');
  }
  function setSpeed(v) {
    speed = v;
    document.querySelectorAll('.speed button').forEach(x => x.classList.toggle('on', +x.dataset.speed === v));
    const sel = document.getElementById('speed-sel'); if (sel) sel.value = String(v);
  }
  F.setPaused = setPaused; F.setSpeed = setSpeed; F.setTab = setTab; F.isPaused = () => paused;
  $('steps').addEventListener('click', e => {
    const li = e.target.closest('li'); const l = F.lotById(F.selected);
    if (li && l) F.stepDetail.open(l.route[+li.dataset.i], l);
  });
  $('btn-stepd').addEventListener('click', () => {
    const l = F.lotById(F.selected); if (!l) return;
    F.stepDetail.open(F.curStep(l) || l.route[l.route.length - 1], l);
  });
  $('lot-sub').addEventListener('click', e => { const r = e.target.closest('.rel'); if (r && F.lotById(r.dataset.l)) F.select(r.dataset.l, true); });
  $('btn-play').addEventListener('click', () => setPaused(!paused));
  document.querySelectorAll('.speed button').forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));
  $('speed-sel').addEventListener('change', e => setSpeed(+e.target.value));
  $('btn-release').addEventListener('click', () => { const l = F.releaseLot(); if (l) F.select(l.id, true); });
  $('btn-oht').addEventListener('click', () => {
    const v = F.failVehicle();
    if (!v) return;
    F.R.camT.x = F.L.pointOn(v.edge, v.pos).x; F.R.camT.y = F.L.pointOn(v.edge, v.pos).y;
    F.R.camT.z = Math.max(F.R.camT.z, F.R.zMax * 0.3);
    F.followLot(false); setTab('log');
  });
  $('btn-dash').addEventListener('click', () => F.dash.open());
  $('btn-tour').addEventListener('click', () => F.tour.start());
  $('btn-flow').addEventListener('click', () => F.flow.open(0));
  $('btn-xs3d').addEventListener('click', () => {
    const l = F.lotById(F.selected);
    const i = l ? Math.min(F.ROUTE.length - 1, l.xsNo) : 0;
    F.flow.open(i, { mode: '3d', play: false });
  });
  $('btn-alarm').addEventListener('click', () => {
    const t = F.forceDown();
    if (!t) return;
    if (t.cur) F.select(t.cur.id, true);
    F.focusTool = t;
    setTab(t.cur ? 'ctl' : 'log');
  });
  const v3 = () => F.view3d && F.view3d.active;
  $('z-in').addEventListener('click', () => (v3() ? F.view3d.zoom(1.5) : F.zoom.in()));
  $('z-out').addEventListener('click', () => (v3() ? F.view3d.zoom(1 / 1.5) : F.zoom.out()));
  $('z-fit').addEventListener('click', () => { if (v3()) { F.R.follow = false; F.renderFab.syncFollowBtn(); F.view3d.fit(); } else F.zoom.fit(); });
  $('z-follow').addEventListener('click', () => { F.zoom.follow(); if (v3() && F.R.follow) F.view3d.focusLot(); });
  $('z-3d').addEventListener('click', () => F.view3d.toggle());
  $('sel-r2r').addEventListener('change', () => F.charts.drawControl(F.lotById(F.selected)));
  $('sel-spc').addEventListener('change', () => F.charts.drawControl(F.lotById(F.selected)));
  $('btn-help').addEventListener('click', () => $('dlg-help').showModal());
  $('help-close').addEventListener('click', () => $('dlg-help').close());
  $('btn-hot').addEventListener('click', () => {
    const l = F.lotById(F.selected); if (!l || l.state === 'SHIP') return;
    l.prio = l.prio === 'hot' ? 'normal' : 'hot';
    F.log('MES', `${l.id} 우선순위 변경 → ${l.prio === 'hot' ? '핫랏 (디스패치·반송 우선)' : '일반'}`, l, 'warn');
    if (l.job && l.job.state === 'queued') l.job.prio = l.prio === 'hot' ? 90 : 50;
    updateLot(true);
  });
  $('btn-hold').addEventListener('click', () => {
    const l = F.lotById(F.selected); if (!l || l.state === 'SHIP') return;
    F.manualHold(l);
    updateLot(true);
  });
  function cycleLot(d) {
    const act = S.lots.filter(l => l.state !== 'SHIP');
    const i = act.findIndex(l => l.id === F.selected);
    const n = act[(i + d + act.length) % act.length];
    if (n) F.select(n.id, true);
  }
  $('btn-prev').addEventListener('click', () => cycleLot(-1));
  $('btn-next').addEventListener('click', () => cycleLot(1));
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || document.querySelector('dialog[open]')) return;
    if (e.key === ' ') { e.preventDefault(); $('btn-play').click(); }
    if (e.key === ']') cycleLot(1);
    if (e.key === '[') cycleLot(-1);
    if (e.key === '+' || e.key === '=') F.zoom.in();
    if (e.key === '-') F.zoom.out();
    if (e.key === '0') F.zoom.fit();
    if (e.key === 'f' || e.key === 'F') F.zoom.follow();
  });

  // ---------- 랏 패널 ----------
  const STATE_TEXT = {
    WAIT: l => `<b>스토커 대기</b> ${l.loc && l.loc.stk ? l.loc.stk.id : ''} — 다음 스텝 장비의 포트가 비기를 기다리는 중`,
    MOVE: l => {
      const j = l.job;
      if (!j) return '<b>반송 대기</b>';
      const dest = j.to.kind === 'tool' ? `${j.to.owner.id} 로드포트` : j.to.owner.id;
      if (j.state === 'queued') return `<b>반송 명령 대기</b> ${j.id} — 빈 OHT 배정을 기다리는 중 → ${dest}`;
      if (j.state === 'assigned') return `<b>OHT ${j.veh.id} 픽업하러 오는 중</b> — ${j.from.id}에서 집어 ${dest}로`;
      if (j.state === 'pickup') return `<b>${j.veh.id} 호이스트로 집는 중</b> — E84 언로드 핸드오프`;
      if (j.veh && j.veh.hoist) return `<b>${j.veh.id} 내려놓는 중</b> — E84 로드 핸드오프 @ ${dest}`;
      return `<b>OHT ${j.veh ? j.veh.id : ''} 운반 중</b> → ${dest}${j.why ? ' (' + j.why + ')' : ''}`;
    },
    VERIFY: l => `<b>캐리어 확인</b> ${l.loc.port.owner.id} — ID 판독·슬롯맵 확인 (E87)`,
    QUEUE: l => `<b>로드포트 대기</b> ${l.loc.port.owner.id} — 앞 랏 처리가 끝나기를 기다리는 중`,
    PROC: l => `<b>처리 중</b> ${l.tool ? l.tool.id : ''} — ${l.tool && l.tool.phase === 'run' ? Math.round(l.tool.progress * 100) + '%, 웨이퍼 ' + Math.min(l.wafers, Math.floor(l.tool.progress * l.wafers) + 1) + '/' + l.wafers : 'TrackIn·레시피 다운로드'}`,
    DONEP: l => `<b>처리 완료</b> — 반송 대기`,
    BATCH: l => `<b>배치 대기</b> ${l.loc.tool.id} 내부 버퍼 — 같은 스텝 랏을 모으는 중 (${l.loc.tool.buffer.length}/${F.CFG.batchMax}랏, 최대 ${F.CFG.batchMaxWait}s)`,
    UNLOAD: l => `<b>배치 처리 완료</b> ${l.loc.tool.id} — 빈 로드포트로 언로드 대기`,
    HOLD: l => `<b>홀드</b> — ${l.hold ? l.hold.reason : ''}`,
    SHIP: l => `<b>팹 아웃 완료</b> — 후공정(EDS·패키징)으로 출하`
  };
  const STATE_SHORT = { WAIT: '대기', MOVE: '반송', VERIFY: '확인', QUEUE: '포트 대기', PROC: '처리 중', DONEP: '완료', HOLD: '홀드', SHIP: '출하' };

  function fmtT(t) {
    t = Math.max(0, t);
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  let stepsKey = '';
  function updateLot(force) {
    const l = F.lotById(F.selected);
    if (!l) return;
    const st = F.curStep(l);
    $('lot-id').innerHTML = `${l.id}${l.prio === 'hot' ? '<span class="badge hot">핫랏</span>' : ''}${l.hold ? '<span class="badge hold">홀드</span>' : ''}`;
    const rel = l.parent ? ` · 모 랏 <span class="rel" data-l="${l.parent}">${l.parent}</span>` : l.children && l.children.length ? ` · 자 랏 ${l.children.map(c => `<span class="rel" data-l="${c}">${c}</span>`).join(' ')}` : '';
    const subHtml = `${l.monitor ? 'PM 인증 모니터 랏' : l.product} · ${l.carrier} · 웨이퍼 ${l.wafers}장${rel}`;
    if ($('lot-sub').dataset.h !== subHtml) { $('lot-sub').innerHTML = subHtml; $('lot-sub').dataset.h = subHtml; }
    $('lot-state').innerHTML = (STATE_TEXT[l.state] || (() => l.state))(l);
    $('btn-hot').classList.toggle('active', l.prio === 'hot');
    $('btn-hot').textContent = l.prio === 'hot' ? '핫랏 해제' : '핫랏 지정';
    $('btn-hold').classList.toggle('active', !!l.hold);
    $('btn-hold').textContent = l.hold ? '홀드 해제' : '홀드';
    const photoDone = l.trace.filter(t => t.group === 'PHO').length;
    const photoTotal = l.route.filter(s => s.group === 'PHO').length;
    const facts = [
      ['스텝', st ? `${l.idx + 1} / ${l.route.length}` : '완료'],
      ['8대 분류', st ? CATS[st.cat].name : '—'],
      ['포토 방문', `${photoDone} / ${photoTotal}`],
      ['팹 체류', fmtT((l.endT || S.t) - l.startT)]
    ];
    $('lot-facts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

    // Q-time
    const qb = $('qbar');
    if (st && st.qLimit && l.qStart !== null && l.state !== 'SHIP') {
      const used = S.t - l.qStart, f = Math.min(1, used / st.qLimit);
      qb.hidden = false;
      qb.querySelector('span').style.width = (f * 100) + '%';
      qb.querySelector('span').style.background = f > 0.8 ? '#F2B9A0' : '#F3D7C4';
      qb.querySelector('em').textContent = `Q-time: ${st.name}까지 ${Math.max(0, st.qLimit - used).toFixed(0)}초 남음 (한계 ${st.qLimit}초)`;
    } else qb.hidden = true;

    // 스텝 리스트
    const key = l.id + ':' + l.route.length + ':' + l.idx + ':' + l.state;
    if (force || key !== stepsKey) {
      stepsKey = key;
      const ol = $('steps');
      ol.innerHTML = l.route.map((s, i) => {
        const cls = [i < l.idx ? 'done' : '', i === l.idx ? 'cur' : '', s.rework ? 'rw' : ''].join(' ');
        return `<li class="${cls}" data-i="${i}"><span class="n">${i + 1}</span><span class="c" style="background:${CATS[s.cat].color}"></span><span class="nm" title="${s.detail || ''}">${s.name}</span><span class="g">${G[s.group].name}</span></li>`;
      }).join('');
      const cur = ol.children[Math.min(l.idx, l.route.length - 1)];
      if (cur) ol.scrollTop = Math.max(0, cur.offsetTop - ol.offsetTop - 80);
      $('steps-cap').textContent = `${l.route.length}스텝${l.route.length > F.ROUTE.length ? ` (리워크로 ${l.route.length - F.ROUTE.length}스텝 추가)` : ''} · 실제 소요 ${st ? st.real : '—'}`;
    }
    if (st) {
      $('xs-cap').textContent = `${l.xsNo}번 스텝까지 완료 · ${l.state === 'PROC' ? '처리 중: ' : '다음: '}${st.name} — ${st.detail || CATS[st.cat].name}`;
    } else $('xs-cap').textContent = '모든 스텝 완료 — 보호막과 패드 오픈까지 끝난 단면';
    $('trace-cap').textContent = `${l.id}: 지금까지 장비 ${l.trace.length}회 방문 · 점 색 = 장비 그룹, 주황 = 리워크·재세정`;
  }

  // ---------- E84 타이밍 ----------
  const e84 = $('e84');
  const ectx = e84.getContext('2d');
  // [이름, 주체, on 시점, off 시점] (호이스트 진행률 0~1 기준)
  const SIG = [
    ['CS_0', 'OHT', 0.02, 0.97], ['VALID', 'OHT', 0.04, 0.96], ['L_REQ', 'EQ', 0.1, 0.55],
    ['U_REQ', 'EQ', 0.1, 0.55], ['TR_REQ', 'OHT', 0.16, 0.8], ['READY', 'EQ', 0.22, 0.9],
    ['BUSY', 'OHT', 0.28, 0.74], ['COMPT', 'OHT', 0.84, 0.95]
  ];
  let lastHand = null;
  function drawE84(now) {
    const r = e84.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (e84.width !== Math.round(r.width * dpr)) { e84.width = Math.round(r.width * dpr); e84.height = Math.round(128 * dpr); }
    const W = r.width, H = 128;
    ectx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ectx.clearRect(0, 0, W, H);
    const l = F.lotById(F.selected);
    let hand = null;
    if (l && l.job && l.job.veh && l.job.veh.hoist) {
      const h = l.job.veh.hoist;
      hand = { kind: h.kind, f: h.t / h.dur, port: h.port.id, veh: l.job.veh.id };
      lastHand = { ...hand, f: 1 };
    } else hand = lastHand;
    const cap = $('e84-cap');
    const left = 58, rowH = 14.5, top = 6, pw = W - left - 8;
    ectx.font = '500 10.5px "IBM Plex Mono", Consolas, monospace';
    ectx.textBaseline = 'middle';
    SIG.forEach((s, i) => {
      const y = top + i * rowH + rowH / 2;
      const isLoad = hand ? hand.kind === 'load' : true;
      const unused = (s[0] === 'L_REQ' && !isLoad) || (s[0] === 'U_REQ' && isLoad);
      ectx.fillStyle = unused ? '#C3CAD1' : s[1] === 'OHT' ? '#1E2A36' : '#6B4FA0';
      ectx.fillText(s[0], 2, y);
      ectx.strokeStyle = unused ? '#E1E6EA' : s[1] === 'OHT' ? '#44596C' : '#6B4FA0';
      ectx.lineWidth = 1.4;
      ectx.beginPath();
      const hi = y - 4, lo = y + 4;
      const x1 = left + s[2] * pw, x2 = left + s[3] * pw;
      if (unused || !hand) { ectx.moveTo(left, lo); ectx.lineTo(left + pw, lo); }
      else {
        ectx.moveTo(left, lo); ectx.lineTo(x1, lo); ectx.lineTo(x1, hi); ectx.lineTo(x2, hi); ectx.lineTo(x2, lo); ectx.lineTo(left + pw, lo);
      }
      ectx.stroke();
      if (hand && !unused && hand.f > s[2] && hand.f < s[3]) {
        ectx.fillStyle = s[1] === 'OHT' ? 'rgba(46,160,90,.9)' : 'rgba(107,79,160,.9)';
        ectx.beginPath(); ectx.arc(left - 8, y, 3.5, 0, Math.PI * 2); ectx.fill();
      }
    });
    if (hand) {
      const x = left + Math.min(1, hand.f) * pw;
      ectx.strokeStyle = '#1F4FD8'; ectx.lineWidth = 1.5;
      ectx.beginPath(); ectx.moveTo(x, 2); ectx.lineTo(x, H - 2); ectx.stroke();
      const live = l && l.job && l.job.veh && l.job.veh.hoist;
      cap.textContent = `${live ? '진행 중' : '마지막'}: ${hand.veh} ${hand.kind === 'load' ? '로드' : '언로드'} @ ${hand.port} · 검정=OHT, 보라=장비`;
    } else cap.textContent = '이 랏이 OHT와 로드포트 사이를 오갈 때 신호가 켜집니다';
  }

  // ---------- 로그 ----------
  const SRCS = ['MES', 'RTD', 'RMS', 'EAP', 'FDC', 'SPC', 'R2R', 'VM', 'APC', 'PMS', 'YMS', 'ENG', 'MES→MCS', 'MCS', 'MCS→OCS', 'OHT'];
  const SRC_COL = { MES: '#1E2A36', RTD: '#1F4FD8', RMS: '#9A6A2A', EAP: '#6B4FA0', FDC: '#C0392B', SPC: '#D62839', R2R: '#1E7F86', VM: '#2F7FC1', APC: '#3F7D3A', PMS: '#B4583E', YMS: '#B23A6E', ENG: '#E26A1B', 'MES→MCS': '#56606B', 'MCS→OCS': '#56606B', MCS: '#56606B', OHT: '#5D6A77' };
  const srcOff = new Set();
  $('log-srcs').innerHTML = SRCS.map(s => `<button data-s="${s}" style="color:${SRC_COL[s]}">${s}</button>`).join('');
  $('log-srcs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const s = b.dataset.s;
    srcOff.has(s) ? srcOff.delete(s) : srcOff.add(s);
    b.classList.toggle('off', srcOff.has(s));
    renderLog(true);
  });
  $('log-only').addEventListener('change', () => renderLog(true));
  $('log').addEventListener('click', e => { const a = e.target.closest('.lot'); if (a) F.select(a.textContent, true); });
  let logLen = 0, logSel = null;
  function renderLog(force) {
    if (!force && S.log.length === logLen && logSel === F.selected) return;
    logLen = S.log.length; logSel = F.selected;
    const only = $('log-only').checked;
    const items = [];
    for (let i = S.log.length - 1; i >= 0 && items.length < 160; i--) {
      const e = S.log[i];
      if (srcOff.has(e.src)) continue;
      if (only && e.lot !== F.selected) continue;
      items.push(e);
    }
    $('log').innerHTML = items.map(e => `<li class="${e.lvl}"><span class="t">${fmtT(e.t)}</span><span class="s" style="color:${SRC_COL[e.src] || '#333'}">${e.src}</span><span class="m">${e.lot ? `<span class="lot">${e.lot}</span> ` : ''}${esc(e.text)}</span></li>`).join('');
  }
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  // ---------- 장비 ----------
  let flashTool = null;
  F.showTool = function (t) { flashTool = t.id; F.focusTool = t; if (!t.cur && tab !== 'ctl') setTab('eq'); };
  function renderEq() {
    const busy = S.vehicles.filter(v => v.state !== 'idle').length;
    const waiting = {};
    S.lots.forEach(l => { if (l.state === 'WAIT' && l.loc && l.loc.type === 'stk') { const s = F.curStep(l); if (s) waiting[s.group] = (waiting[s.group] || 0) + 1; } });
    const queued = S.jobs.filter(j => j.state === 'queued').length;
    let html = `<div class="eq-oht">OHT ${S.vehicles.length}대 중 ${busy}대 작업 중 · 배정 대기 반송 명령 ${queued}건 · 합류 잠금 ${L.nodes.filter(n => n.lock).length}곳</div>`;
    Object.keys(G).forEach(g => {
      const tools = L.toolsByGroup[g];
      html += `<div class="eq-group"><h4>${G[g].name}<span>${G[g].desc} · 스토커 대기 ${waiting[g] || 0}랏</span></h4>`;
      tools.forEach(t => {
        const u = t.prdTime / Math.max(1, t.upTime);
        const lamp = { PRD: 'prd', SBY: 'sby', SDT: 'sdt', UDT: 'udt' }[t.state];
        const lot = t.cur ? t.cur.id : t.ports.map(p => p.lot ? p.lot.id : '').filter(Boolean).join(' ') || '—';
        const fd = t.fdc.warned ? '<span class="fdcw" title="FDC 경고">!</span> ' : '';
        html += `<div class="eq-row ${flashTool === t.id ? 'flash' : ''}" data-t="${t.id}" title="누르면 이 장비의 공정 상세를 엽니다"><span class="lamp ${lamp}"></span><b>${t.id}</b><span class="st">${t.state}${t.pendingDown ? '*' : ''}</span><span>${fd}${lot}</span><span class="pm" title="PM 카운터">PM ${Math.round(t.wafersPM / t.pmLimit * 100)}%</span><span class="ut">${Math.round(u * 100)}%</span></div>`;
      });
      html += '</div>';
    });
    $('eq').innerHTML = html;
  }
  $('eq').addEventListener('click', e => {
    const r = e.target.closest('.eq-row'); if (!r) return;
    const t = L.toolById[r.dataset.t];
    flashTool = t.id;
    if (t.cur) F.select(t.cur.id, true);
    F.focusTool = t;
    F.stepDetail.openTool(t);
  });

  // ---------- 팹 아웃 ----------
  let shipLen = -1;
  function renderShip() {
    shipLen = S.done.length;
    $('ship-count').textContent = S.done.length;
    $('ship').innerHTML = S.done.length ? [...S.done].reverse().map(l => `<li><b>${l.id}</b><button class="mini" data-l="${l.id}">후공정 보기</button><span>${l.product} · 웨이퍼 ${l.wafers}장 · 방문 ${l.trace.length}회 · 리워크 ${l.reworks}회</span></li>`).join('')
      : '<li><span>아직 팹 아웃된 랏이 없습니다. 마지막 스텝 근처의 랏이 곧 나옵니다.</span></li>';
  }
  $('ship').addEventListener('click', e => { const b = e.target.closest('button'); if (b) F.backend.open(F.lotById(b.dataset.l)); });
  F.on((type, data) => {
    if (type === 'fabout') {
      $('ship-count').textContent = S.done.length;
      if (tab === 'ship') renderShip();
      if (data.id === F.selected) updateLot(true);
    }
  });

  // ---------- KPI ----------
  function updateKpis() {
    $('k-time').textContent = fmtT(S.t);
    $('k-wip').textContent = S.lots.filter(F.isWip).length;
    $('k-moves').textContent = S.moves;
    $('k-out').textContent = S.done.length;
    const vb = S.vehicles.reduce((a, v) => a + v.busyTime, 0) / Math.max(1, S.t * S.vehicles.length);
    $('k-oht').textContent = Math.round(vb * 100) + '%';
    const tu = L.tools.reduce((a, t) => a + t.prdTime, 0) / Math.max(1, L.tools.reduce((a, t) => a + t.upTime, 0));
    $('k-tool').textContent = Math.round(tu * 100) + '%';
  }

  // ---------- 루프 ----------
  function resizeAll() {
    F.renderFab.resize(); F.xs.resize(); F.trace.resize();
  }
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused && !document.querySelector('dialog[open]:not(.live)')) F.step(dt * speed);
    if (F.selected && !F.lotById(F.selected) && S.mergedTo && S.mergedTo[F.selected]) F.select(S.mergedTo[F.selected], F.R.follow);
    if (F.view3d && F.view3d.active) F.view3d.render(now); else F.renderFab.draw(now);
    const lot = F.lotById(F.selected);
    F.xs.draw(lot, now);
    F.trace.draw(lot, now);
    drawE84(now);
    if (tab === 'cim') F.charts.drawCim(now);
    acc += dt;
    if (acc > 0.25) {
      acc = 0;
      updateKpis();
      updateLot(false);
      if (tab === 'log') renderLog(false);
      if (tab === 'cim') F.charts.renderCimDetail(false);
      if (tab === 'ctl') F.charts.drawControl(lot);
      if (document.getElementById('dlg-dash').open) F.dash.render();
      if (tab === 'eq') renderEq();
      if (tab === 'ship' && shipLen !== S.done.length) renderShip();
    }
    requestAnimationFrame(frame);
  }

  function start() {
    resizeAll();
    pickDefault();
    renderShip();
    requestAnimationFrame(frame);
    shot();
  }

  // ?shot=… : 특정 장면으로 바로 열기 (README 화면 캡처·링크 공유용)
  async function shot() {
    const q = new URLSearchParams(location.search), v = q.get('shot');
    if (!v) return;
    const ff = +(q.get('t') || 400);
    for (let k = 0; k < ff * 2; k++) F.step(0.5);
    const busy = g => F.L.tools.find(t => t.group === g && t.cur && t.phase === 'run' && t.progress > 0.2 && t.progress < 0.7);
    const until = g => { let t = busy(g), n = 0; while (!t && n++ < 4000) { F.step(0.05); t = busy(g); } return t; };
    if (v === 'zoom') { const t = until('ETC'); F.select(t.cur.id, true); F.R.camT.z = F.R.zMax * 0.95; }
    else if (v === 'follow') { const l = F.S.lots.find(x => x.state === 'MOVE' && x.loc && x.loc.type === 'veh'); if (l) { F.select(l.id, true); F.R.camT.z = F.R.zMax * 0.5; } }
    else if (v === '3d') { await F.view3d.enable(); F.view3d.fit(); }
    else if (v === '3dtool') { const t = until(q.get('g') || 'ETC'); await F.view3d.enable(); F.view3d.lookAt(t.x + t.w / 2, t.y + t.h / 2, +(q.get('d') || 170), 6); }
    else if (v === 'flow') { F.flow.open(+(q.get('i') || 60), { mode: q.get('m') || '2d', play: false }); }
    else if (v === 'dash') { F.dash.open(); if (q.get('tab')) document.querySelector(`.dtabs button[data-d="${q.get('tab')}"]`).click(); }
    else if (v === 'detail') { const st = F.ROUTE[F.STEP_NO[q.get('k') || 'g_ph'] - 1]; F.stepDetail.open(st); }
    else if (v === 'ctl') { setTab('ctl'); }
    else if (v === 'cim') { setTab('cim'); }
    if (q.get('pause')) setPaused(true);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
  window.addEventListener('resize', resizeAll);
})(window.FAB);
