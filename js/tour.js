/* Lot 한 개의 일생 투어: 새 Lot 하나를 투입해 따라가며, 장면이 바뀔 때마다 멈추고 설명한다 */
(function (F) {
  const S = F.S;
  const $ = id => document.getElementById(id);
  const card = $('tour');
  let T = null; // { lotId, seen:Set, auto, fast, timer }

  const lot = () => T && (F.lotById(T.lotId) || (S.mergedTo && F.lotById(S.mergedTo[T.lotId])) || S.done.find(l => l.id === T.lotId));
  const grp = l => { const st = F.curStep(l); return st ? st.group : null; };
  const photoVisits = l => l.trace.filter(t => t.group === 'PHO' || t.group === 'EUV').length;

  // 장면: [키, 조건, 제목, 본문, 옵션]
  const SCENES = [
    ['start', l => true, 'Lot 투입',
      l => `빈 FOUP Stocker에서 FOUP 하나를 꺼내 300mm Wafer 25장을 담고 Lot <b>${l.id}</b>를 만들었습니다. 제품 ${l.product}는 ${F.TECHS[l.tech].name} 공정이라 ${F.routeOf(l).length}개 Step을 거쳐야 칩이 됩니다. 같은 Fab에서 GAA 3nm와 Planar 28nm Lot도 함께 돌며 장비를 나눠 씁니다. Hot Lot으로 지정해 Dispatch와 반송에서 앞자리를 받습니다.`, { page: 'fab', zoom: 0.45 }],
    ['dispatch', l => l.job, '생산실행 → RTD → MCS',
      l => `생산실행이 첫 Step(${(F.curStep(l) || {}).name || ''})을 확인하고, RTD가 그 장비 그룹에서 빈 Load Port를 골랐습니다. MCS는 "Stocker → 장비 Port" 반송 명령을 만들었습니다. 지금 보이는 구성도에서 메시지가 점으로 오가고, 오른쪽 로그에 기록됩니다.`, { page: 'mes' }],
    ['crane', l => l.stkVis === 'crane' || (l.job && l.job.veh && l.job.veh.waitCrane), 'Stocker Crane',
      () => `Stocker 안의 Crane이 선반에서 FOUP을 꺼내 출고 Port로 옮깁니다. OHT는 Crane이 다 옮길 때까지 Port 위에서 기다립니다.`, { page: 'fab', zoom: 0.8 }],
    ['assign', l => l.job && l.job.state === 'assigned', 'OHT 배정',
      l => `OCS가 가장 가까운 빈 OHT <b>${l.job.veh.id}</b>를 배정했습니다. 파란 점선이 그 차량이 갈 경로입니다. 레일은 한 방향으로만 달리고, 합류점(노란 점)에서는 한 대씩 지나갑니다.`, { page: 'fab', zoom: 0.5 }],
    ['unload', l => l.job && l.job.veh && l.job.veh.hoist && l.job.veh.hoist.kind === 'unload', 'E84 핸드오프 — 집기',
      () => `OHT가 Port 바로 위에 멈추고, Load Port와 E84 신호(CS_0, VALID, U_REQ, TR_REQ, READY, BUSY, COMPT)를 순서대로 주고받으며 호이스트를 내립니다. 이 화면의 E84 타이밍도에서 신호가 켜지고 꺼집니다. 오른쪽 아래 작은 창에서 호이스트가 내려가는 모습도 보입니다.`, { page: 'lot', zoom: 0.9 }],
    ['carry', l => l.loc && l.loc.type === 'veh' && l.job && l.job.state === 'carry', '운반',
      l => `FOUP을 싣고 ${l.job.to.id}로 갑니다. 앞차와 간격을 유지하고 곡선에서는 감속합니다. 고장 난 OHT가 있으면 그 구간을 막고 다른 차량은 돌아갑니다.`, { page: 'fab', zoom: 0.5 }],
    ['verify', l => l.state === 'VERIFY', '장비 도착 — 캐리어 확인',
      l => `FOUP이 Load Port에 놓였습니다. 장비가 RFID로 캐리어 ID를 읽고 슬롯맵(어느 슬롯에 Wafer가 있는지)을 확인해 생산실행에 보고합니다 (E87).`, { page: 'fab', zoom: 0.9 }],
    ['trackin', l => l.state === 'PROC' && l.tool && l.tool.phase === 'trackin', 'TrackIn — Recipe와 R2R',
      l => `생산실행 TrackIn. RMS가 승인된 Recipe 버전과 체크섬을 확인하고, 제어 대상 Step이면 R2R이 장비 오프셋을 반영해 Recipe 값을 고쳐 내려보냅니다. 장비에는 Process Job(E40)·Control Job(E94)이 만들어집니다.`, { page: 'mes' }],
    ['process', l => l.state === 'PROC' && l.tool && l.tool.phase === 'run' && l.tool.progress > 0.15, '장비 안: Wafer 한 장씩',
      l => `${l.tool.id} 안을 크게 보고 있습니다. EFEM 로봇이 FOUP에서 Wafer를 한 장씩 꺼내 ${l.tool.group === 'ETC' || l.tool.group === 'CVD' || l.tool.group === 'MET' ? 'Load Lock → 트랜스퍼 Chamber → 공정 Chamber' : '각 처리 모듈'}로 보냅니다. FDC는 Wafer마다 센서 트레이스를 요약해 이상을 감시합니다 (MES·제어 메뉴의 FDC 차트).`, { page: 'fab', zoom: 1 }],
    ['trackout', l => l.trace.length >= 1 && l.state !== 'PROC' && l.idx >= 1, 'TrackOut — 다음 장비로',
      l => `처리가 끝나면 TrackOut과 함께 데이터가 수집되고, 같은 흐름(Dispatch → 반송 → TrackIn)이 다음 Step 장비로 반복됩니다. 이 화면의 <b>재진입 경로</b> 차트에 점이 하나씩 찍힙니다.`, { page: 'lot', zoom: 0.45 }],
    ['photo', l => l.state === 'PROC' && l.tool && (l.tool.group === 'PHO' || l.tool.group === 'EUV') && l.tool.phase === 'run', 'Photo — 패턴 새기기',
      l => `${l.tool.group === 'EUV' ? 'EUV Scanner' : 'ArF 액침 Scanner'}에서 PR을 바르고(코터) 노광한 뒤 현상합니다. Reticle이 바뀌면 Setup 시간이 듭니다. Lot 추적 메뉴의 단면에서 PR에 패턴이 생기는 것을 볼 수 있습니다. Fin Mandrel처럼 SADP Layer는 Spacer로 피치를 절반으로 줄입니다.`, { page: 'fab', zoom: 1 }],
    ['measure', l => l.trace.some(t => t.group === 'MEA') && l.state !== 'PROC', 'Metrology — SPC와 R2R 피드백',
      () => `측정값이 SPC 관리도에 찍히고, 정상이면 R2R이 그 값으로 장비 오프셋 추정을 고칩니다. 관리한계를 벗어나면 생산실행이 Hold하고 엔지니어가 판정합니다(OCAP). 이 화면의 SPC 관리도에서 볼 수 있습니다.`, { page: 'mes' }],
    ['reentry', l => photoVisits(l) >= 2, '재진입 — 같은 베이로 다시',
      l => `이 Lot이 Photo 장비 그룹으로 <b>${photoVisits(l)}번째</b> 돌아왔습니다. 8대 공정은 순서가 아니라 종류이고, 실제 Lot은 Layer마다 Photo → Etch → Dep → CMP → Clean을 반복합니다. 재진입 경로 차트의 지그재그가 그 흔적입니다.`, { page: 'lot', zoom: 0.35 }],
    ['fast', l => photoVisits(l) >= 2, '빨리 감기',
      () => `여기부터는 같은 흐름이 Layer마다 반복됩니다. 32배속으로 빨리 감고, Hold·Split·Q-time·Fab Out 같은 특별한 장면에서만 멈춥니다.`, { fast: true }],
    ['qtime', l => l.qStart !== null && T.fast, 'Q-time 시계',
      l => `방금 끝난 Step에서 Q-time이 시작됐습니다. 다음 공정(${(F.curStep(l) || {}).name || ''})에 정해진 시간 안에 들어가야 합니다. RTD는 마감이 가까운 Lot을 앞으로 당기고, 넘기면 Re-clean을 거쳐야 합니다. Lot 정보에 남은 시간 막대가 보입니다.`, { page: 'lot', key: true }],
    ['hold', l => !!l.hold && l.hold.disp !== 'merge', 'Hold',
      l => `생산실행이 이 Lot을 Hold했습니다: ${l.hold.reason}. Hold된 Lot은 Stocker로 가서 엔지니어 판정을 기다립니다. 오른쪽 로그에 판정 과정이 남습니다.`, { page: 'mes', key: true }],
    ['split', l => (l.children && l.children.length) || l.parent, 'Lot Split',
      l => `이탈한 Wafer만 Sorter에서 새 FOUP으로 옮겨 Child Lot을 만들었습니다. Child Lot만 Rework하고, Mother Lot은 Stocker에서 기다렸다가 다시 Sorter에서 합칩니다.`, { page: 'lot', key: true }],
    ['fab', l => l.state === 'SHIP', 'Fab Out',
      l => `${F.routeOf(l).length}개 Step과 장비 ${l.trace.length}번 방문을 마치고 Fab Out Stocker에 들어왔습니다. FOUP은 Clean 후 빈 FOUP으로 돌아갑니다. 이제 EDS와 패키징을 거쳐 칩이 됩니다.`, { page: 'ship', key: true, end: true }]
  ];

  function start() {
    stop(true);
    let l = F.releaseLot('hot', 'LGC-5A');
    if (!l) l = S.lots.filter(F.isWip).sort((a, b) => a.idx - b.idx)[0];
    T = { lotId: l.id, seen: new Set(), fast: false, shown: null };
    l.prio = 'hot';
    F.go('fab');
    F.select(l.id, true);
    F.setSpeed(2);
    T.timer = setInterval(tick, 150);
    tick();
  }
  function stop(silent) {
    if (!T) return;
    clearInterval(T.timer);
    T = null;
    card.hidden = true;
    F.setPaused(false);
    if (!silent) F.setSpeed(2);
  }
  function tick() {
    if (!T || T.shown) return;
    const l = lot();
    if (!l) { stop(); return; }
    if (F.selected !== l.id && S.mergedTo && S.mergedTo[T.lotId]) { T.lotId = l.id; }
    if (F.selected !== l.id) F.select(l.id, true);
    for (const sc of SCENES) {
      const [key, cond, title, body, opt] = sc;
      if (T.seen.has(key)) continue;
      if (T.fast && !opt.key && !opt.fast) { if (cond(l)) T.seen.add(key); continue; }
      if (!cond(l)) continue;
      T.seen.add(key);
      show(sc, l);
      break;
    }
  }
  function show([key, , title, body, opt], l) {
    T.shown = key;
    if (opt.fast) { T.fast = true; }
    F.setPaused(true);
    if (opt.page === 'ship') F.go('out');
    else if (opt.page) F.go(opt.page);
    if (opt.zoom) { F.R.camT.z = Math.max(1, F.R.zMax * opt.zoom); F.followLot(true, false); }
    const n = SCENES.findIndex(s => s[0] === key) + 1;
    card.innerHTML = `<div class="tour-n">장면 ${n} / ${SCENES.length}</div><h3>${title}</h3><p>${body(l)}</p>
      <div class="tour-btns">${opt.end ? `<button class="ctl text" id="tour-back">후공정·최종 칩 보기</button>` : `<button class="ctl text primary" id="tour-go">${opt.fast ? '빨리 감기 시작' : '계속'}</button>`}
      <button class="ctl text" id="tour-stop">투어 끝내기</button></div>`;
    card.hidden = false;
    const go = $('tour-go');
    if (go) { go.focus(); go.addEventListener('click', resume); }
    const bk = $('tour-back');
    if (bk) bk.addEventListener('click', () => { const x = lot(); stop(); F.backend.open(x); });
    $('tour-stop').addEventListener('click', () => stop());
  }
  function resume() {
    if (!T) return;
    card.hidden = true;
    // 처음 한 사이클은 천천히, 그 뒤 다음 장면까지는 빠르게
    if (T.shown === 'fast' || T.fast) F.setSpeed(32);
    else if (['trackout', 'photo', 'measure'].includes(T.shown)) F.setSpeed(8);
    else F.setSpeed(2);
    T.shown = null;
    F.setPaused(false);
  }
  F.tour = { start, stop, tick, active: () => !!T };
})(window.FAB);
