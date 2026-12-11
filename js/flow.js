/* 공정 흐름: Lot·물류와 상관없이 115 Step을 처음부터 순서대로 재생한다.
   단면이 쌓이는 모습, 각 Step의 세부 단계 애니메이션, 장비 그룹 재방문 횟수를 함께 보여준다. */
(function (F) {
  const G = F.GROUPS, CATS = F.CATS;
  const $ = id => document.getElementById(id);
  const vis = () => F.page === 'learn' && !$('l-flow').hidden;

  // 공정 기술마다 구간을 나눈다: [이름, 시작 Step, 설명]
  const MODS = {
    finfet: [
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
    ],
    gaa: [
      ['Superlattice Epi', 'clean0', '실리콘 위에 SiGe와 Si를 8nm 안팎으로 세 쌍 번갈아 키운다. Si 층이 나중에 채널(나노시트)이 되고, SiGe 층은 자리만 잡아 두는 희생층이다.'],
      ['Sheet 패터닝 (SADP)', 'hm', 'FinFET의 Fin처럼 SADP로 라인을 만들고 적층 전체를 깊이 파서 시트 기둥을 세운다. 기둥 폭이 곧 나노시트 폭이다.'],
      ['STI', 'liner', '시트 기둥 사이를 Oxide로 채운다. 고온 공정은 Si와 SiGe를 섞어 버리므로 라이너와 Anneal을 낮은 온도로 한다.'],
      ['Well', 'nw_ph', 'NMOS·PMOS 자리에 Well을 만든다. Anneal은 짧은 레이저로 한다.'],
      ['Dummy Gate (EUV)', 'pg_clean', '희생 Poly Gate를 EUV 한 번으로 찍는다. FinFET은 SADP로 두 번 걸리던 일을 EUV 단일 노광이 대신한다.'],
      ['Inner Spacer', 'sd_rec', 'S/D 자리의 적층을 바닥까지 파낸 뒤, 드러난 SiGe만 옆으로 조금 더 깎고 그 자리를 SiN으로 메운다. 나중에 Gate 금속과 S/D 사이를 갈라 놓는 GAA만의 공정이다.'],
      ['S/D Epi', 'nsd_ph', '시트 끝마다 Epi가 자라 하나의 S/D로 합쳐진다.'],
      ['채널 해방 · RMG', 'cesl', 'Dummy Poly를 빼낸 뒤 Gate 자리의 SiGe를 선택적으로 녹여 Si 시트를 공중에 띄운다(Channel Release). HfO₂와 일함수 금속이 시트 위·아래·옆을 모두 감싸 Gate-All-Around가 된다.'],
      ['Gate Cut · Contact', 'gcut_ph', '금속 Gate를 EUV로 잘라 이웃 셀과 나누고(CMG), S/D·Gate Contact를 EUV로 뚫는다.'],
      ['M1 (EUV 단일 노광)', 'imd1', 'FinFET에서 LELE 두 번이던 M1을 EUV 한 번으로 찍는다.'],
      ['Via1 · M2 (EUV)', 'imd2', 'Via1과 M2도 EUV로 찍는다. 이 Route에서 EUV는 7번 들어간다.'],
      ['Via2 · M3', 'imd3', '위 배선은 ArF로 충분하다.'],
      ['Passivation · WAT', 'pass', '보호막, 패드, WAT 후 Fab Out.']
    ],
    planar: [
      ['STI', 'clean0', 'Pad Oxide·Nitride를 깔고 Active 영역 밖을 300nm쯤 파서 Oxide로 채운다. 평평한 Active 표면 그 자체가 채널이 된다.'],
      ['Well', 'nw_ph', 'KrF로 NMOS·PMOS 자리를 열어 Well과 Vt 조정 주입을 한다.'],
      ['Gate (Poly/SiON)', 'pg_clean', '1.5nm 남짓한 SiON 위에 Poly를 쌓고 ArF로 Gate를 찍는다. FinFET·GAA와 달리 이 Poly가 끝까지 Gate로 남는다(Gate-First).'],
      ['LDD · Spacer', 'nldd_ph', 'Gate 바로 옆에 얕고 옅은 LDD를 주입한 뒤 Spacer를 붙인다. Spacer가 깊은 S/D를 Gate에서 떼어 놓아 짧은 채널 효과를 줄인다.'],
      ['S/D Implant', 'nsd_ph', 'Epi 대신 이온주입으로 S/D를 만들고 Spike Anneal로 활성화한다.'],
      ['Silicide', 'sal_pre', 'NiPt를 덮고 열을 주면 Si와 닿은 S/D·Gate 위만 NiSi가 된다. 나머지 금속은 녹여 낸다(Salicide, 자기정렬).'],
      ['Contact', 'cesl', '응력 SiN과 ILD를 쌓고 ArF로 Contact를 뚫어 텅스텐으로 채운다.'],
      ['M1', 'imd1', '28nm의 M1은 ArF 한 번으로 찍힌다. 멀티 패터닝도 EUV도 없다.'],
      ['Via1 · M2', 'imd2', '듀얼 다마신 구리 배선 한 층을 더 쌓는다.'],
      ['Passivation · WAT', 'defect', '결함 검사, 보호막, 패드, WAT 후 Fab Out.']
    ]
  };
  let tech = 'finfet', R = F.ROUTE, MODULES = [];
  function buildModules() {
    const no = F.TECHS[tech].no;
    MODULES = MODS[tech].map(([name, key, desc]) => ({ name, start: no[key] - 1, desc }));
    MODULES.forEach((m, i) => (m.end = i + 1 < MODULES.length ? MODULES[i + 1].start : R.length));
  }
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
      FL.v3 = F.Device3D.make($('fl-3d'), $('fl-legend3'));
    }
    if (FL.v3) { FL.v3.setTech(tech); FL.v3.resize(); }
    if (m === '2d') xs.resize();
  }
  $('fl-m2').addEventListener('click', () => setMode('2d'));
  $('fl-m3').addEventListener('click', () => setMode('3d'));
  const xs = F.makeXs($('fl-xs'), $('fl-legend'));

  // 공정 기술 고르기, 구간 칩, Step 띠
  $('fl-tech').innerHTML = F.TECH_ORDER.map(t => `<button data-t="${t}"><b>${F.TECHS[t].name}</b><small>${F.TECHS[t].route.length} Step · ${F.TECHS[t].desc}</small></button>`).join('');
  $('fl-tech').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.t !== tech) { setTech(b.dataset.t); go(0); } });
  function setTech(t) {
    tech = t; R = F.routeOf(t);
    buildModules();
    [...$('fl-tech').children].forEach(b => b.classList.toggle('on', b.dataset.t === t));
    $('fl-mods').innerHTML = MODULES.map((m, k) => `<button data-k="${k}">${m.name}</button>`).join('');
    $('fl-strip').style.gridTemplateColumns = `repeat(${R.length}, 1fr)`;
    $('fl-strip').innerHTML = R.map((s, i) => `<i data-i="${i}" style="background:${G[s.group].color}" title="${s.no}. ${s.name} (${G[s.group].name})"></i>`).join('');
    if (FL.v3) FL.v3.setTech(t);
  }
  setTech('finfet');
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
    if (opt.tech && opt.tech !== tech) setTech(opt.tech);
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
    const order = ['PHO', 'EUV', 'ETC', 'CLN', 'CVD', 'MET', 'CMP', 'DIF', 'IMP', 'MEA'].filter(gk => tot[gk]);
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
    const fake = { id: 'FLOW', tech, route: R, idx: FL.i, xsNo: FL.i ? R[FL.i - 1].no : 0, state: 'PROC', tool: { phase: 'run', progress: p } };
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
