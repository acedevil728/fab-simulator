/* 화면 패널, 컨트롤, 메인 루프 */
(function (F) {
  const S = F.S, L = F.L, G = F.GROUPS, CATS = F.CATS;
  const $ = id => document.getElementById(id);
  let speed = 2, paused = false, page = 'fab';
  F.page = 'fab';

  // ---------- 선택 ----------
  F.selected = null;
  F.select = function (id, follow) {
    F.selected = id;
    F.focusTool = null;
    stepsKey = '';
    updateLot(true);
    if (follow) F.followLot(true, true);
    else F.renderFab.syncFollowBtn();
  };
  function pickDefault() {
    const cands = S.lots.filter(l => l.state !== 'SHIP' && l.idx > 15 && l.idx < 40);
    const l = cands.find(x => x.state === 'MOVE') || cands[0] || S.lots[0];
    F.select(l.id);
  }

  // ---------- 메뉴(페이지) ----------
  // 시뮬레이션은 어느 페이지에서든 계속 돈다. Fab 페이지가 아니면 평면도를 오른쪽 아래 작은 창으로 옮긴다.
  const PAGES = ['fab', 'lot', 'amhs', 'eq', 'mes', 'ana', 'learn', 'out'];
  const fromHash = () => { const h = location.hash.slice(1); return PAGES.includes(h) ? h : 'fab'; };
  const relayout = () => requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  let savedCam = null, pipMin = localStorage.getItem('fab.pipMin') === '1';
  function placeFloor(home) {
    const fl = $('floor');
    if (home) {
      if (fl.parentNode !== $('pg-fab')) {
        $('pg-fab').appendChild(fl);
        if (savedCam) { F.R.camT.z = savedCam.z; if (!F.R.follow) { F.R.camT.x = savedCam.x; F.R.camT.y = savedCam.y; } savedCam = null; }
      }
      $('pip').hidden = true;
      document.body.classList.remove('pip-on');
    } else {
      if (fl.parentNode !== $('pip-slot')) { savedCam = { ...F.R.camT }; $('pip-slot').appendChild(fl); $('tip').hidden = true; }
      $('pip').hidden = false;
      document.body.classList.toggle('pip-on', !pipMin);
    }
  }
  function show(p, force) {
    if (p === page && !force) return;
    const prev = page;
    page = p; F.page = p;
    PAGES.forEach(k => ($('pg-' + k).hidden = k !== p));
    document.querySelectorAll('.rail a').forEach(a => {
      const on = a.dataset.p === p;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    placeFloor(p === 'fab');
    if (prev === 'learn') F.flow.onHide();
    if (p === 'lot') { stepsKey = ''; updateLot(true); }
    if (p === 'mes') { F.charts.renderCimDetail(true); renderLog(true); F.charts.drawControl(F.lotById(F.selected)); }
    if (p === 'eq') renderEq();
    if (p === 'amhs') F.amhs.render();
    if (p === 'ana') F.dash.render();
    if (p === 'out') renderShip();
    relayout();
    if (p === 'learn') requestAnimationFrame(() => F.flow.onShow());
  }
  function go(p) {
    if (!PAGES.includes(p)) p = 'fab';
    if (location.hash !== '#' + p) history.pushState(null, '', location.pathname + location.search + '#' + p);
    show(p);
  }
  F.go = go;
  document.querySelectorAll('.rail a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.dataset.p); }));
  window.addEventListener('popstate', () => show(fromHash()));
  window.addEventListener('hashchange', () => show(fromHash()));
  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
  // 실시간 미리보기
  function setPipMin(m) {
    pipMin = m; localStorage.setItem('fab.pipMin', m ? '1' : '0');
    $('pip').classList.toggle('min', m);
    document.body.classList.toggle('pip-on', !m && page !== 'fab');
    $('pip-min').textContent = m ? '+' : '–';
    $('pip-min').setAttribute('aria-label', m ? '미리보기 펼치기' : '미리보기 접기');
    relayout();
  }
  setPipMin(pipMin);
  $('pip-hit').addEventListener('click', () => go('fab'));
  $('pip-min').addEventListener('click', () => setPipMin(!pipMin));
  // 알림
  let toastTimer = 0;
  F.toast = function (html, acts) {
    const el = $('toast');
    acts = (acts || []).filter(Boolean);
    el.innerHTML = `<span>${html}</span>` + acts.map((a, i) => `<button data-i="${i}">${a[0]}</button>`).join('') + '<button class="x" aria-label="알림 닫기">✕</button>';
    el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { el.hidden = true; if (b.dataset.i !== undefined) acts[+b.dataset.i][1](); }));
    el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 8000);
  };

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
  F.setPaused = setPaused; F.setSpeed = setSpeed; F.isPaused = () => paused;
  $('steps').addEventListener('click', e => {
    const li = e.target.closest('li'); const l = F.lotById(F.selected);
    if (li && l) F.stepDetail.open(l.route[+li.dataset.i], l);
  });
  const openStepD = () => {
    const l = F.lotById(F.selected); if (!l) return;
    F.stepDetail.open(F.curStep(l) || l.route[l.route.length - 1], l);
  };
  $('btn-stepd').addEventListener('click', openStepD);
  $('lc-detail').addEventListener('click', openStepD);
  $('lot-sub').addEventListener('click', e => { const r = e.target.closest('.rel'); if (r && F.lotById(r.dataset.l)) F.select(r.dataset.l, true); });
  $('btn-play').addEventListener('click', () => setPaused(!paused));
  document.querySelectorAll('.speed button').forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));
  $('speed-sel').addEventListener('change', e => setSpeed(+e.target.value));
  $('btn-release').addEventListener('click', () => { const l = F.releaseLot(); if (l) F.select(l.id, true); });
  $('btn-oht').addEventListener('click', () => {
    const v = F.failVehicle();
    if (!v) return;
    F.followLot(false);
    F.R.camT.x = F.L.pointOn(v.edge, v.pos).x; F.R.camT.y = F.L.pointOn(v.edge, v.pos).y;
    F.R.camT.z = Math.max(F.R.camT.z, F.R.zMax * 0.3);
    if (page === 'amhs') F.amhs.render();
    F.toast(`<b>${v.id} 고장</b> — 구간 E${v.edge}을 막고 다른 OHT는 돌아갑니다`, [page !== 'amhs' && ['물류에서 보기', () => go('amhs')], page !== 'fab' && ['평면도에서 보기', () => go('fab')]]);
  });
  $('btn-tour').addEventListener('click', () => F.tour.start());
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => $(b.dataset.act === 'oht' ? 'btn-oht' : 'btn-alarm').click()));
  $('btn-xs3d').addEventListener('click', () => {
    const l = F.lotById(F.selected);
    const i = l ? Math.min(F.routeOf(l).length - 1, l.xsNo) : 0;
    F.flow.open(i, { mode: '3d', play: false, tech: l && !l.monitor ? l.tech : undefined });
  });
  $('btn-alarm').addEventListener('click', () => {
    const t = F.forceDown();
    if (!t) return;
    if (t.cur) F.select(t.cur.id, page === 'fab');
    F.focusTool = t;
    flashTool = t.id;
    if (page === 'eq') renderEq();
    F.toast(`<b>${t.id} 센서 이상</b> — FDC가 트레이스를 감시합니다. 한계를 넘으면 Interlock으로 멈춥니다`, [page !== 'mes' && ['FDC 차트 보기', () => go('mes')], page !== 'eq' && ['장비에서 보기', () => go('eq')]]);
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
    F.log('MES', `${l.id} 우선순위 변경 → ${l.prio === 'hot' ? 'Hot Lot (Dispatch·반송 우선)' : '일반'}`, l, 'warn');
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
  $('lc-prev').addEventListener('click', () => cycleLot(-1));
  $('lc-next').addEventListener('click', () => cycleLot(1));
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '8') { go(PAGES[+e.key - 1]); return; }
    if (page === 'learn') return; // 공정 흐름이 ←/→/스페이스를 쓴다
    if (e.key === ' ') { e.preventDefault(); $('btn-play').click(); }
    if (e.key === ']') cycleLot(1);
    if (e.key === '[') cycleLot(-1);
    if (page !== 'fab') return;
    if (e.key === '+' || e.key === '=') F.zoom.in();
    if (e.key === '-') F.zoom.out();
    if (e.key === '0') F.zoom.fit();
    if (e.key === 'f' || e.key === 'F') F.zoom.follow();
  });

  // ---------- Lot 패널 ----------
  const STATE_TEXT = {
    WAIT: l => `<b>Stocker 대기</b> ${l.loc && l.loc.stk ? l.loc.stk.id : ''} — 다음 Step 장비의 Port가 비기를 기다리는 중`,
    MOVE: l => {
      const j = l.job;
      if (!j) return '<b>반송 대기</b>';
      const dest = j.to.kind === 'tool' ? `${j.to.owner.id} Load Port` : j.to.owner.id;
      if (j.state === 'queued') return `<b>반송 명령 대기</b> ${j.id} — 빈 OHT 배정을 기다리는 중 → ${dest}`;
      if (j.state === 'assigned') return `<b>OHT ${j.veh.id} 픽업하러 오는 중</b> — ${j.from.id}에서 집어 ${dest}로`;
      if (j.state === 'pickup') return `<b>${j.veh.id} 호이스트로 집는 중</b> — E84 언로드 핸드오프`;
      if (j.veh && j.veh.hoist) return `<b>${j.veh.id} 내려놓는 중</b> — E84 로드 핸드오프 @ ${dest}`;
      return `<b>OHT ${j.veh ? j.veh.id : ''} 운반 중</b> → ${dest}${j.why ? ' (' + j.why + ')' : ''}`;
    },
    VERIFY: l => `<b>캐리어 확인</b> ${l.loc.port.owner.id} — ID 판독·슬롯맵 확인 (E87)`,
    QUEUE: l => `<b>Load Port 대기</b> ${l.loc.port.owner.id} — 앞 Lot 처리가 끝나기를 기다리는 중`,
    PROC: l => `<b>처리 중</b> ${l.tool ? l.tool.id : ''} — ${l.tool && l.tool.phase === 'run' ? Math.round(l.tool.progress * 100) + '%, Wafer ' + Math.min(l.wafers, Math.floor(l.tool.progress * l.wafers) + 1) + '/' + l.wafers : 'TrackIn·Recipe 다운로드'}`,
    DONEP: l => `<b>처리 완료</b> — 반송 대기`,
    BATCH: l => `<b>Batch 대기</b> ${l.loc.tool.id} 내부 버퍼 — 같은 Step Lot을 모으는 중 (${l.loc.tool.buffer.length}/${F.CFG.batchMax} Lot, 최대 ${F.CFG.batchMaxWait}s)`,
    UNLOAD: l => `<b>Batch 처리 완료</b> ${l.loc.tool.id} — 빈 Load Port로 언로드 대기`,
    HOLD: l => `<b>Hold</b> — ${l.hold ? l.hold.reason : ''}`,
    SHIP: l => `<b>Fab Out 완료</b> — 후공정(EDS·패키징)으로 출하`
  };
  const STATE_SHORT = { WAIT: '대기', MOVE: '반송', VERIFY: '확인', QUEUE: 'Port 대기', PROC: '처리 중', DONEP: '완료', HOLD: 'Hold', SHIP: '출하' };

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
    $('lot-id').innerHTML = `${l.id}${l.prio === 'hot' ? '<span class="badge hot">Hot Lot</span>' : ''}${l.hold ? '<span class="badge hold">Hold</span>' : ''}`;
    const rel = l.parent ? ` · Mother Lot <span class="rel" data-l="${l.parent}">${l.parent}</span>` : l.children && l.children.length ? ` · Child Lot ${l.children.map(c => `<span class="rel" data-l="${c}">${c}</span>`).join(' ')}` : '';
    const techChip = l.monitor ? '' : `<span class="tech-chip" style="background:${F.TECHS[l.tech].color}">${F.TECHS[l.tech].name}</span> `;
    const subHtml = `${techChip}${l.monitor ? 'PM 인증 모니터 Lot' : l.product} · ${l.carrier} · Wafer ${l.wafers}장${rel}`;
    if ($('lot-sub').dataset.h !== subHtml) { $('lot-sub').innerHTML = subHtml; $('lot-sub').dataset.h = subHtml; }
    const stHtml = (STATE_TEXT[l.state] || (() => l.state))(l);
    $('lot-state').innerHTML = stHtml;
    $('lc-id').innerHTML = `${l.id}${l.prio === 'hot' ? '<span class="badge hot">Hot Lot</span>' : ''}${l.hold ? '<span class="badge hold">Hold</span>' : ''}`;
    $('lc-step').textContent = `${l.monitor ? '모니터' : F.TECHS[l.tech].short} · ` + (st ? `${l.idx + 1}/${l.route.length} · ${st.name}` : '모든 Step 완료');
    $('lc-state').innerHTML = stHtml;
    $('btn-hot').classList.toggle('active', l.prio === 'hot');
    $('btn-hot').textContent = l.prio === 'hot' ? 'Hot Lot 해제' : 'Hot Lot 지정';
    $('btn-hold').classList.toggle('active', !!l.hold);
    $('btn-hold').textContent = l.hold ? 'Hold 해제' : 'Hold';
    const photoDone = l.trace.filter(t => t.group === 'PHO').length;
    const photoTotal = l.route.filter(s => s.group === 'PHO').length;
    const facts = [
      ['Step', st ? `${l.idx + 1} / ${l.route.length}` : '완료'],
      ['8대 분류', st ? CATS[st.cat].name : '—'],
      ['Photo 방문', `${photoDone} / ${photoTotal}`],
      ['Fab 체류', fmtT((l.endT || S.t) - l.startT)]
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

    // Step 리스트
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
      const base = l.monitor ? l.route.length : F.routeOf(l).length;
      $('steps-cap').textContent = `${l.monitor ? '' : F.TECHS[l.tech].name + ' · '}${l.route.length} Step${l.route.length > base ? ` (Rework로 ${l.route.length - base} Step 추가)` : ''} · 실제 소요 ${st ? st.real : '—'}`;
    }
    if (st) {
      $('xs-cap').textContent = `${l.xsNo}번 Step까지 완료 · ${l.state === 'PROC' ? '처리 중: ' : '다음: '}${st.name} — ${st.detail || CATS[st.cat].name}`;
    } else $('xs-cap').textContent = '모든 Step 완료 — 보호막과 패드 오픈까지 끝난 단면';
    $('trace-cap').textContent = `${l.id}: 지금까지 장비 ${l.trace.length}회 방문 · 점 색 = 장비 그룹, 주황 = Rework·Re-clean`;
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
    } else cap.textContent = '이 Lot이 OHT와 Load Port 사이를 오갈 때 신호가 켜집니다';
  }

  // ---------- 로그 ----------
  const SRC_LABEL = { MES: '생산실행', 'MES→MCS': '생산실행→MCS' };
  const srcName = s => SRC_LABEL[s] || s;
  const SRCS = ['MES', 'RTD', 'RMS', 'EAP', 'FDC', 'SPC', 'R2R', 'VM', 'APC', 'PMS', 'YMS', 'ENG', 'MES→MCS', 'MCS', 'MCS→OCS', 'OHT'];
  const SRC_COL = { MES: '#1E2A36', RTD: '#1F4FD8', RMS: '#9A6A2A', EAP: '#6B4FA0', FDC: '#C0392B', SPC: '#D62839', R2R: '#1E7F86', VM: '#2F7FC1', APC: '#3F7D3A', PMS: '#B4583E', YMS: '#B23A6E', ENG: '#E26A1B', 'MES→MCS': '#56606B', 'MCS→OCS': '#56606B', MCS: '#56606B', OHT: '#5D6A77' };
  const srcOff = new Set();
  $('log-srcs').innerHTML = SRCS.map(s => `<button data-s="${s}" style="color:${SRC_COL[s]}">${srcName(s)}</button>`).join('');
  $('log-srcs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const s = b.dataset.s;
    srcOff.has(s) ? srcOff.delete(s) : srcOff.add(s);
    b.classList.toggle('off', srcOff.has(s));
    renderLog(true);
  });
  $('log-only').addEventListener('change', () => renderLog(true));
  $('log').addEventListener('click', e => { const a = e.target.closest('.lot'); if (a && F.lotById(a.textContent)) { F.select(a.textContent, true); go('lot'); } });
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
    $('log').innerHTML = items.map(e => `<li class="${e.lvl}"><span class="t">${fmtT(e.t)}</span><span class="s" style="color:${SRC_COL[e.src] || '#333'}">${srcName(e.src)}</span><span class="m">${e.lot ? `<span class="lot">${e.lot}</span> ` : ''}${esc(e.text)}</span></li>`).join('');
  }
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  // ---------- 장비 ----------
  let flashTool = null;
  F.showTool = function (t) { flashTool = t.id; F.focusTool = t; };
  const E10 = [['PRD', 'prd', '생산'], ['SBY', 'sby', '대기'], ['ENG', 'eng', '인증'], ['SDT', 'sdt', 'PM'], ['UDT', 'udt', '고장']];
  function renderEq() {
    const waiting = {};
    S.lots.forEach(l => { if (l.state === 'WAIT' && l.loc && l.loc.type === 'stk') { const s = F.curStep(l); if (s) waiting[s.group] = (waiting[s.group] || 0) + 1; } });
    $('eq-sum').innerHTML = E10.map(([k, c, n]) => `<span><i class="lamp ${c}"></i>${n} ${k}<b>${L.tools.filter(t => t.state === k).length}</b></span>`).join('');
    F.dash.renderEquip();
    let html = '';
    Object.keys(G).forEach(g => {
      const tools = L.toolsByGroup[g];
      html += `<div class="eq-group"><h4>${G[g].name}<span>${G[g].desc} · Stocker 대기 ${waiting[g] || 0} Lot</span></h4>`;
      tools.forEach(t => {
        const u = t.prdTime / Math.max(1, t.upTime);
        const lamp = { PRD: 'prd', SBY: 'sby', ENG: 'eng', SDT: 'sdt', UDT: 'udt' }[t.state];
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

  // ---------- Fab Out ----------
  let shipLen = -1;
  function renderShip() {
    shipLen = S.done.length;
    const n = S.done.length;
    $('ship-count').textContent = n; $('ship-count').classList.toggle('zero', !n);
    const ys = S.done.filter(l => l.predYield).map(l => l.predYield);
    const ct = S.done.map(l => (l.endT || S.t) - l.startT);
    const avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
    $('out-kpi').innerHTML = [
      ['Fab Out', n + ' Lot', F.TECH_ORDER.map(t => `${F.TECHS[t].short} ${S.done.filter(l => l.tech === t).length}`).join(' · ')],
      ['예측 Yield', ys.length ? (avg(ys) * 100).toFixed(1) + '%' : '—', 'YMS: WAT·Metrology·Defect 이력 기반'],
      ['평균 Fab 체류', n ? fmtT(avg(ct)) : '—', '투입 → Fab Out (시뮬 시간)'],
      ['평균 Rework', n ? avg(S.done.map(l => l.reworks)).toFixed(1) + '회' : '—', `장비 방문 평균 ${n ? Math.round(avg(S.done.map(l => l.trace.length))) : '—'}회`]
    ].map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}</dd><small>${c}</small></div>`).join('');
    $('ship').innerHTML = n ? [...S.done].reverse().map(l => `<li data-l="${l.id}"><div class="sh-top"><b>${l.id} <span class="tech-chip" style="background:${F.TECHS[l.tech].color}">${F.TECHS[l.tech].short}</span></b><span class="sh-y">${l.predYield ? (l.predYield * 100).toFixed(1) + '%' : ''}</span></div><span class="hint">${l.product} · ${l.carrier} · Wafer ${l.wafers}장</span><dl><div><dt>Fab 체류</dt><dd>${fmtT((l.endT || S.t) - l.startT)}</dd></div><div><dt>장비 방문</dt><dd>${l.trace.length}회</dd></div><div><dt>Rework</dt><dd>${l.reworks}회</dd></div></dl><button class="mini">EDS → 패키징 → 칩 보기</button></li>`).join('')
      : '<li class="empty"><span class="hint">아직 Fab Out된 Lot이 없습니다. 마지막 Step 근처의 Lot이 곧 나옵니다. 위쪽 64× 속도로 빨리 감을 수 있습니다.</span></li>';
  }
  $('ship').addEventListener('click', e => { const li = e.target.closest('li[data-l]'); if (li) F.backend.open(S.done.find(l => l.id === li.dataset.l)); });
  F.on((type, data) => {
    if (type === 'fabout') {
      $('ship-count').textContent = S.done.length; $('ship-count').classList.remove('zero');
      if (page === 'out') renderShip();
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
    const floorOn = page === 'fab' || !pipMin;
    if (floorOn) { if (F.view3d && F.view3d.active) F.view3d.render(now); else F.renderFab.draw(now); }
    const lot = F.lotById(F.selected);
    if (page === 'lot') { F.xs.draw(lot, now); F.trace.draw(lot, now); drawE84(now); }
    if (page === 'mes') F.charts.drawCim(now);
    acc += dt;
    if (acc > 0.25) {
      acc = 0;
      updateKpis();
      updateLot(false);
      $('pip-t').textContent = fmtT(S.t);
      if (page === 'mes') { renderLog(false); F.charts.renderCimDetail(false); F.charts.drawControl(lot); }
      if (page === 'ana') F.dash.render();
      if (page === 'eq') renderEq();
      if (page === 'amhs') F.amhs.render();
      if (page === 'out' && shipLen !== S.done.length) renderShip();
    }
    requestAnimationFrame(frame);
  }

  function start() {
    show(fromHash(), true);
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
    else if (v === 'flow') { F.flow.open(+(q.get('i') || 60), { mode: q.get('m') || '2d', play: false, tech: q.get('tech') || undefined }); }
    else if (v === 'dash' || v === 'ana') { go('ana'); if (q.get('tab')) document.querySelector(`#pg-ana .dtabs button[data-d="${q.get('tab')}"]`).click(); }
    else if (v === 'detail') { const T = F.TECHS[q.get('tech') || 'finfet']; const st = T.route[T.no[q.get('k') || 'g_ph'] - 1]; F.stepDetail.open(st); }
    else if (v === 'ctl' || v === 'cim') go('mes');
    else if (v === 'ship') go('out');
    else if (PAGES.includes(v)) go(v);
    if (q.get('pause')) setPaused(true);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
  window.addEventListener('resize', resizeAll);
})(window.FAB);
