/* 랏 한 개의 일생 투어: 새 랏 하나를 투입해 따라가며, 장면이 바뀔 때마다 멈추고 설명한다 */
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
    ['start', l => true, '랏 투입',
      l => `빈 FOUP 스토커에서 FOUP 하나를 꺼내 300mm 웨이퍼 25장을 담고 랏 <b>${l.id}</b>를 만들었습니다. 이 랏은 ${F.ROUTE.length}개 스텝을 거쳐야 칩이 됩니다. 핫랏으로 지정해 디스패치와 반송에서 앞자리를 받습니다.`, { tab: 'lot', zoom: 0.45 }],
    ['dispatch', l => l.job, 'MES → RTD → MCS',
      l => `MES가 첫 스텝(${(F.curStep(l) || {}).name || ''})을 확인하고, RTD가 그 장비 그룹에서 빈 로드포트를 골랐습니다. MCS는 "스토커 → 장비 포트" 반송 명령을 만들었습니다. 오른쪽 <b>로그</b>와 <b>시스템</b> 탭에서 메시지가 오가는 것을 볼 수 있습니다.`, { tab: 'cim' }],
    ['crane', l => l.stkVis === 'crane' || (l.job && l.job.veh && l.job.veh.waitCrane), '스토커 크레인',
      () => `스토커 안의 크레인이 선반에서 FOUP을 꺼내 출고 포트로 옮깁니다. OHT는 크레인이 다 옮길 때까지 포트 위에서 기다립니다.`, { zoom: 0.8 }],
    ['assign', l => l.job && l.job.state === 'assigned', 'OHT 배정',
      l => `OCS가 가장 가까운 빈 OHT <b>${l.job.veh.id}</b>를 배정했습니다. 파란 점선이 그 차량이 갈 경로입니다. 레일은 한 방향으로만 달리고, 합류점(노란 점)에서는 한 대씩 지나갑니다.`, { tab: 'lot', zoom: 0.5 }],
    ['unload', l => l.job && l.job.veh && l.job.veh.hoist && l.job.veh.hoist.kind === 'unload', 'E84 핸드오프 — 집기',
      () => `OHT가 포트 바로 위에 멈추고, 로드포트와 E84 신호(CS_0, VALID, U_REQ, TR_REQ, READY, BUSY, COMPT)를 순서대로 주고받으며 호이스트를 내립니다. 랏 추적 탭의 타이밍도에서 신호가 켜지고 꺼집니다.`, { tab: 'lot', zoom: 0.9 }],
    ['carry', l => l.loc && l.loc.type === 'veh' && l.job && l.job.state === 'carry', '운반',
      l => `FOUP을 싣고 ${l.job.to.id}로 갑니다. 앞차와 간격을 유지하고 곡선에서는 감속합니다. 고장 난 OHT가 있으면 그 구간을 막고 다른 차량은 돌아갑니다.`, { zoom: 0.5 }],
    ['verify', l => l.state === 'VERIFY', '장비 도착 — 캐리어 확인',
      l => `FOUP이 로드포트에 놓였습니다. 장비가 RFID로 캐리어 ID를 읽고 슬롯맵(어느 슬롯에 웨이퍼가 있는지)을 확인해 MES에 보고합니다 (E87).`, { zoom: 0.9 }],
    ['trackin', l => l.state === 'PROC' && l.tool && l.tool.phase === 'trackin', 'TrackIn — 레시피와 R2R',
      l => `MES TrackIn. RMS가 승인된 레시피 버전과 체크섬을 확인하고, 제어 대상 스텝이면 R2R이 장비 오프셋을 반영해 레시피 값을 고쳐 내려보냅니다. 장비에는 Process Job(E40)·Control Job(E94)이 만들어집니다.`, { tab: 'cim' }],
    ['process', l => l.state === 'PROC' && l.tool && l.tool.phase === 'run' && l.tool.progress > 0.15, '장비 안: 웨이퍼 한 장씩',
      l => `${l.tool.id} 안을 크게 보고 있습니다. EFEM 로봇이 FOUP에서 웨이퍼를 한 장씩 꺼내 ${l.tool.group === 'ETC' || l.tool.group === 'CVD' || l.tool.group === 'MET' ? '로드락 → 트랜스퍼 챔버 → 공정 챔버' : '각 처리 모듈'}로 보냅니다. FDC는 웨이퍼마다 센서 트레이스를 요약해 이상을 감시합니다 (공정 제어 탭).`, { tab: 'ctl', zoom: 1 }],
    ['trackout', l => l.trace.length >= 1 && l.state !== 'PROC' && l.idx >= 1, 'TrackOut — 다음 장비로',
      l => `처리가 끝나면 TrackOut과 함께 데이터가 수집되고, 같은 흐름(디스패치 → 반송 → TrackIn)이 다음 스텝 장비로 반복됩니다. 아래 <b>재진입 경로</b> 차트에 점이 하나씩 찍힙니다.`, { tab: 'lot', zoom: 0.45 }],
    ['photo', l => l.state === 'PROC' && l.tool && (l.tool.group === 'PHO' || l.tool.group === 'EUV') && l.tool.phase === 'run', '포토 — 패턴 새기기',
      l => `${l.tool.group === 'EUV' ? 'EUV 스캐너' : 'ArF 액침 스캐너'}에서 감광막을 바르고(코터) 노광한 뒤 현상합니다. 레티클이 바뀌면 셋업 시간이 듭니다. 아래 단면에서 감광막에 패턴이 생기는 것을 볼 수 있습니다. 핀 맨드릴처럼 SADP 레이어는 스페이서로 피치를 절반으로 줄입니다.`, { tab: 'lot', zoom: 1 }],
    ['measure', l => l.trace.some(t => t.group === 'MEA') && l.state !== 'PROC', '계측 — SPC와 R2R 피드백',
      () => `계측값이 SPC 관리도에 찍히고, 정상이면 R2R이 그 값으로 장비 오프셋 추정을 고칩니다. 관리한계를 벗어나면 MES가 홀드하고 엔지니어가 판정합니다(OCAP).`, { tab: 'ctl' }],
    ['reentry', l => photoVisits(l) >= 2, '재진입 — 같은 베이로 다시',
      l => `이 랏이 포토 장비 그룹으로 <b>${photoVisits(l)}번째</b> 돌아왔습니다. 8대 공정은 순서가 아니라 종류이고, 실제 랏은 레이어마다 포토 → 식각 → 증착 → CMP → 세정을 반복합니다. 재진입 경로 차트의 지그재그가 그 흔적입니다.`, { tab: 'lot', zoom: 0.35 }],
    ['fast', l => photoVisits(l) >= 2, '빨리 감기',
      () => `여기부터는 같은 흐름이 레이어마다 반복됩니다. 32배속으로 빨리 감고, 홀드·분할·Q-time·팹 아웃 같은 특별한 장면에서만 멈춥니다.`, { fast: true }],
    ['qtime', l => l.qStart !== null && T.fast, 'Q-time 시계',
      l => `방금 끝난 스텝에서 Q-time이 시작됐습니다. 다음 공정(${(F.curStep(l) || {}).name || ''})에 정해진 시간 안에 들어가야 합니다. RTD는 마감이 가까운 랏을 앞으로 당기고, 넘기면 재세정을 거쳐야 합니다. 랏 추적 탭에 남은 시간 막대가 보입니다.`, { tab: 'lot', key: true }],
    ['hold', l => !!l.hold && l.hold.disp !== 'merge', '홀드',
      l => `MES가 이 랏을 홀드했습니다: ${l.hold.reason}. 홀드된 랏은 스토커로 가서 엔지니어 판정을 기다립니다.`, { tab: 'log', key: true }],
    ['split', l => (l.children && l.children.length) || l.parent, '랏 분할',
      l => `이탈한 웨이퍼만 소터에서 새 FOUP으로 옮겨 자 랏을 만들었습니다. 자 랏만 리워크하고, 모 랏은 스토커에서 기다렸다가 다시 소터에서 합칩니다.`, { tab: 'lot', key: true }],
    ['fab', l => l.state === 'SHIP', '팹 아웃',
      l => `${F.ROUTE.length}개 스텝과 장비 ${l.trace.length}번 방문을 마치고 팹 아웃 스토커에 들어왔습니다. FOUP은 세정 후 빈 FOUP으로 돌아갑니다. 이제 EDS와 패키징을 거쳐 칩이 됩니다.`, { tab: 'ship', key: true, end: true }]
  ];

  function start() {
    stop(true);
    let l = F.releaseLot('hot');
    if (!l) l = S.lots.filter(F.isWip).sort((a, b) => a.idx - b.idx)[0];
    T = { lotId: l.id, seen: new Set(), fast: false, shown: null };
    l.prio = 'hot';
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
    if (opt.tab) F.setTab(opt.tab);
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
