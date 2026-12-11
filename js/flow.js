/* 공정 흐름: Lot·물류와 상관없이 115 Step을 처음부터 순서대로 재생한다.
   단면이 쌓이는 모습, 각 Step의 세부 단계 애니메이션, 장비 그룹 재방문 횟수를 함께 보여준다. */
(function (F) {
  const G = F.GROUPS, CATS = F.CATS, R = F.ROUTE;
  const $ = id => document.getElementById(id);
  const vis = () => F.page === 'learn' && !$('l-flow').hidden;

  const MODULES = [
    ['Fin (SADP)', 'clean0', 'Hard Mask 위에 a-Si Mandrel을 만들고 옆벽에 Spacer를 입힌 뒤 Mandrel을 빼면, 선이 두 배로 촘촘해진다(SADP). 그 Spacer를 마스크로 실리콘을 깊이 파서 Fin을 만든다.'],
    ['STI', 'liner', 'Fin 사이를 유동성 Oxide로 채우고 평평하게 Polish한 뒤, Oxide만 낮춰 Fin 윗부분을 드러낸다. 드러난 높이가 트랜지스터 채널의 폭이 된다.'],
    ['Well', 'nw_ph', 'NMOS 자리에는 붕소(P-well), PMOS 자리에는 인(N-well)을 넣고 Anneal로 활성화한다. PR이 반대쪽을 가린다.'],
    ['Dummy Gate', 'pg_clean', '나중에 금속으로 바꿀 Poly Gate를 만든다. Gate도 SADP로 촘촘하게 찍고, 끝부분은 EUV 한 번으로 자른다.'],
    ['S/D Epi', 'nsd_ph', 'Gate 양옆 Fin을 파내고 NMOS는 SiP, PMOS는 SiGe를 키운다. 격자 차이로 채널에 응력이 걸려 전하 이동이 빨라진다.'],
    ['Metal Gate (RMG)', 'cesl', '전체를 Oxide로 덮고 Polish해 Dummy Poly를 드러낸 뒤 빼낸다. 빈 자리에 HfO₂, 일함수 금속, 텅스텐을 채우고 위를 SiN Cap으로 덮는다.'],
    ['Contact (MOL)', 'ild1', 'EUV로 S/D와 Gate에 닿는 Contact를 뚫는다. SAC Cap 덕분에 조금 어긋나도 Gate와 붙지 않는다. 코발트·텅스텐으로 채운다.'],
    ['M1 (LELE)', 'imd1', '첫 배선은 너무 촘촘해 한 장의 마스크로 못 찍는다. 홀수·짝수 라인을 두 번 노광·Etch하고 구리로 채운다.'],
    ['Via1 · M2', 'imd2', 'EUV로 비아를 뚫고 그 위 Trench와 함께 구리로 한 번에 채운다(듀얼 다마신).'],
    ['Via2 · M3', 'imd3', '같은 방식으로 한 층을 더 쌓는다. 실제 칩은 이런 배선층이 10층 이상이다.'],
    ['Passivation · WAT', 'pass', '보호막을 덮고 패드를 연 뒤, 스크라이브 라인의 시험 소자로 전기 특성(WAT)을 재고 Fab Out한다.']
  ].map(([name, key, desc]) => ({ name, start: F.STEP_NO[key] - 1, desc }));
  MODULES.forEach((m, i) => (m.end = i + 1 < MODULES.length ? MODULES[i + 1].start : R.length));
  const modOf = i => MODULES.findIndex(m => i >= m.start && i < m.end);

  const FL = { i: 0, p: 0, play: true, dur: 4500, sub: false, last: 0, raf: 0, sub0: null, mode: '2d', v3: null };
  // 2D 단면 / 3D 구조 전환
  async function setMode(m) {
    FL.mode = m;
    $('fl-m2').classList.toggle('on', m === '2d'); $('fl-m3').classList.toggle('on', m === '3d');
    $('fl-xs').hidden = m === '3d'; $('fl-legend').hidden = m === '3d';
    $('fl-3d').hidden = m !== '3d'; $('fl-legend3').hidden = m !== '3d';
    if (m === '3d' && !FL.v3) {
      $('fl-3d').innerHTML = '<p class="f3-msg">3D 구조를 불러오는 중…</p>';
      try { await F.loadThree(); } catch (e) { $('fl-3d').innerHTML = '<p class="f3-msg">3D 라이브러리를 불러오지 못했습니다.</p>'; return; }
      $('fl-3d').innerHTML = '';
      FL.v3 = F.FinFET3D.make($('fl-3d'), $('fl-legend3'));
    }
    if (FL.v3) FL.v3.resize();
    if (m === '2d') xs.resize();
  }
  $('fl-m2').addEventListener('click', () => setMode('2d'));
  $('fl-m3').addEventListener('click', () => setMode('3d'));
  const xs = F.makeXs($('fl-xs'), $('fl-legend'));

  // 모듈 칩과 115칸 띠
  $('fl-mods').innerHTML = MODULES.map((m, k) => `<button data-k="${k}">${m.name}</button>`).join('');
  $('fl-strip').innerHTML = R.map((s, i) => `<i data-i="${i}" style="background:${G[s.group].color}" title="${s.no}. ${s.name} (${G[s.group].name})"></i>`).join('');
  $('fl-mods').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(MODULES[+b.dataset.k].start); });
  $('fl-strip').addEventListener('click', e => { const c = e.target.closest('i'); if (c) go(+c.dataset.i); });
  $('fl-play').addEventListener('click', () => { FL.play = !FL.play; $('fl-play').textContent = FL.play ? '❚❚ 멈춤' : '▶ 재생'; });
  $('fl-prev').addEventListener('click', () => go(FL.i - 1));
  $('fl-next').addEventListener('click', () => go(FL.i + 1));
  $('fl-first').addEventListener('click', () => go(0));
  $('fl-speed').addEventListener('change', e => (FL.dur = +e.target.value));
  $('fl-sub').addEventListener('change', e => { FL.sub = e.target.checked; });
  $('fl-detail').addEventListener('click', () => F.stepDetail.open(R[FL.i]));
  document.addEventListener('keydown', e => {
    if (!vis() || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') go(FL.i + 1);
    if (e.key === 'ArrowLeft') go(FL.i - 1);
    if (e.key === ' ') { e.preventDefault(); $('fl-play').click(); }
  });

  function go(i) {
    FL.i = Math.max(0, Math.min(R.length - 1, i));
    FL.p = 0;
    renderStep();
  }
  // 공정 배우기 페이지의 공정 흐름이 보일 때만 돈다
  function run() {
    if (FL.raf || !vis()) return;
    FL.last = performance.now();
    FL.raf = requestAnimationFrame(loop);
  }
  function onShow() {
    if (!vis()) return;
    xs.resize(); if (FL.v3) FL.v3.resize();
    if (!FL.inited) { FL.inited = true; setMode(FL.mode); go(FL.i); }
    run();
  }
  function onHide() { cancelAnimationFrame(FL.raf); FL.raf = 0; }
  function open(i, opt) {
    opt = opt || {};
    F.go('learn');
    FL.inited = true;
    xs.resize();
    setMode(opt.mode || FL.mode);
    if (opt.play !== undefined) { FL.play = opt.play; $('fl-play').textContent = FL.play ? '❚❚ 멈춤' : '▶ 재생'; }
    go(i || 0);
    run();
  }
  F.flow = { open, onShow, onHide };

  function renderStep() {
    const s = R[FL.i], g = G[s.group];
    const k = modOf(FL.i), m = MODULES[k];
    [...$('fl-mods').children].forEach((b, j) => b.classList.toggle('on', j === k));
    [...$('fl-strip').children].forEach((c, j) => { c.classList.toggle('on', j === FL.i); c.classList.toggle('done', j < FL.i); });
    $('fl-mod-desc').innerHTML = `<b>${m.name}</b> — ${m.desc}`;
    $('fl-no').textContent = `${s.no} / ${R.length}`;
    $('fl-name').textContent = s.name;
    $('fl-meta').innerHTML = `<span class="chip" style="background:${g.color}">${g.name}</span> 8대 분류: ${CATS[s.cat].name} · 실제 소요 약 ${s.real}`;
    $('fl-desc').textContent = s.detail || '';
    const sub = F.subSteps(s);
    FL.sub0 = sub;
    $('fl-subs').innerHTML = sub.list.map((x, j) => `<li data-j="${j}">${x.name}</li>`).join('');
    // 지금까지 방문 횟수
    const cnt = {};
    for (let j = 0; j <= FL.i; j++) cnt[R[j].group] = (cnt[R[j].group] || 0) + 1;
    const tot = {};
    R.forEach(r => (tot[r.group] = (tot[r.group] || 0) + 1));
    const order = ['PHO', 'EUV', 'ETC', 'CLN', 'CVD', 'MET', 'CMP', 'DIF', 'IMP', 'MEA'];
    $('fl-visits').innerHTML = order.map(gk => `<div class="${gk === s.group ? 'on' : ''}"><span>${G[gk].name}</span><b>${cnt[gk] || 0}</b><small>/ ${tot[gk]}</small><i style="width:${(cnt[gk] || 0) / tot[gk] * 100}%;background:${G[gk].color}"></i></div>`).join('');
    const nth = cnt[s.group];
    $('fl-reentry').textContent = nth > 1 ? `${G[s.group].name} 장비 그룹에 ${nth}번째로 다시 들어왔습니다.` : `${G[s.group].name} 장비 그룹에 처음 들어갑니다.`;
    $('fl-tools').textContent = `${(F.L.toolsByGroup[s.group] || []).map(t => t.id).join(', ')}`;
    // 띠에서 현재 칸이 보이게
    const cell = $('fl-strip').children[FL.i];
    if (cell && cell.scrollIntoView) cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function loop(now) {
    if (!vis()) { FL.raf = 0; return; }
    const dt = Math.min(100, now - FL.last); FL.last = now;
    const sub = FL.sub0;
    const stepDur = FL.sub ? Math.max(FL.dur, sub.list.length * 2400) : FL.dur;
    if (FL.play) {
      FL.p += dt / stepDur;
      if (FL.p >= 1) {
        if (FL.i < R.length - 1) go(FL.i + 1);
        else { FL.p = 1; FL.play = false; $('fl-play').textContent = '▶ 재생'; }
      }
    }
    const p = Math.min(0.999, FL.p);
    // 단면: 가상의 Lot 하나가 지금 이 Step을 처리 중인 것처럼 그린다
    const s = R[FL.i];
    const fake = { id: 'FLOW', route: R, idx: FL.i, xsNo: FL.i ? R[FL.i - 1].no : 0, state: 'PROC', tool: { phase: 'run', progress: p } };
    if (FL.mode === '3d' && FL.v3) { FL.v3.set(fake.xsNo, s.no, p); FL.v3.render(); }
    else xs.draw(fake, now);
    // 세부 단계
    const j = Math.max(0, sub.list.findIndex(x => p >= x.f0 && p < x.f1));
    const x = sub.list[j];
    if (FL._j !== j || FL._i !== FL.i) {
      FL._j = j; FL._i = FL.i;
      [...$('fl-subs').children].forEach((li, k) => li.classList.toggle('on', k === j));
      $('fl-subname').textContent = `${j + 1}. ${x.name}`;
      $('fl-subcond').textContent = [x.module, x.cond].filter(Boolean).join(' — ');
    }
    F.drawProcAnim($('fl-anim'), x.anim, Math.min(0.999, (p - x.f0) / (x.f1 - x.f0)), sub.tpl, s.key, false);
    $('fl-bar').style.width = (p * 100) + '%';
    FL.raf = requestAnimationFrame(loop);
  }
  window.addEventListener('resize', () => { if (vis()) { xs.resize(); if (FL.v3) FL.v3.resize(); } });
})(window.FAB);
