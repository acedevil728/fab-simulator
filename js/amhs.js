/* 물류(AMHS) 페이지: 반송 명령, OHT, Stocker와 Crane, Sorter와 빈 FOUP */
(function (F) {
  const S = F.S, L = F.L, G = F.GROUPS;
  const $ = id => document.getElementById(id);
  const page = $('pg-amhs');
  const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const sec = t => (t < 100 ? t.toFixed(0) + '초' : fmtT(t));
  const JST = { queued: '배정 대기', assigned: '픽업하러 감', pickup: '집는 중', carry: '운반 중' };
  const lotLink = l => (l.empty ? `<span class="hint">빈 FOUP ${l.carrier}</span>` : `<span class="lk" data-l="${l.id}">${l.id}</span>`);
  const avg = (a, k) => (a.length ? a.reduce((s, x) => s + x[k], 0) / a.length : null);

  // 화면을 다시 그리는 순간에 누른 클릭이 사라지지 않게, 누르고 있는 동안은 다시 그리지 않는다
  let pressed = false;
  page.addEventListener('pointerdown', () => (pressed = true));
  window.addEventListener('pointerup', () => setTimeout(() => (pressed = false), 60));

  function vehText(v) {
    if (v.failed) return ['fail', `고장 · ${Math.max(0, v.failed - S.t).toFixed(0)}초 뒤 복구`];
    const j = v.job;
    if (v.hoist) return ['busy', `${v.hoist.kind === 'load' ? '내려놓는 중' : '집는 중'} @ ${v.hoist.port.id}`];
    if (v.waitCrane) return ['go', `Crane 기다림 @ ${j ? j.from.id : ''}`];
    if (v.state === 'toSrc' && j) return ['go', `픽업하러 → ${j.from.id}`];
    if (v.state === 'toDst' && j) return ['busy', `${j.lot.empty ? '빈 FOUP' : j.lot.id} → ${j.to.id}`];
    return ['', '빈 차 · 순회'];
  }

  function render() {
    if (F.page !== 'amhs' || pressed) return;
    const veh = S.vehicles;
    const failed = veh.filter(v => v.failed).length;
    const busy = veh.filter(v => !v.failed && v.state !== 'idle').length;
    const active = S.jobs.filter(j => j.state !== 'done');
    const queued = active.filter(j => j.state === 'queued').length;
    const recent = (S.xfer || []).slice(-60);
    const util = veh.reduce((a, v) => a + v.busyTime, 0) / Math.max(1, S.t * veh.length);
    const stks = L.stockers;
    const inStk = stks.reduce((a, s) => a + s.lots.length, 0), cap = stks.reduce((a, s) => a + s.cap, 0);
    const wait = avg(recent, 'wait'), tot = avg(recent, 'total');
    const cards = [
      ['OHT 작업 중', `${busy} / ${veh.length}`, failed ? `고장 ${failed}대` : '고장 없음'],
      ['반송 명령', `${active.length}건`, `OHT 배정 대기 ${queued}건`],
      ['배정 대기 시간', wait === null ? '—' : sec(wait), '명령 생성 → OHT 배정 (최근 60건)'],
      ['반송 시간', tot === null ? '—' : sec(tot), '명령 생성 → 내려놓기 완료'],
      ['OHT 가동', Math.round(util * 100) + '%', '작업 중 시간 비율'],
      ['Stocker 점유', `${Math.round(inStk / cap * 100)}%`, `${inStk} / ${cap} 칸`],
      ['빈 FOUP', `${S.empties.length}개`, `부족 ${S.stats.noFoup}회`],
      ['막힌 구간', `${L.blocked.size}곳`, `OHT 고장 누적 ${S.stats.ohtFails}회`]
    ];
    $('am-kpi').innerHTML = cards.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}</dd><small>${c}</small></div>`).join('');

    // 반송 명령
    const order = { carry: 0, pickup: 1, assigned: 2, queued: 3 };
    const jobs = [...active].sort((a, b) => order[a.state] - order[b.state] || a.created - b.created);
    $('am-jobs-cap').textContent = `진행 중 ${active.length}건 · 빨간 줄 = Hot Lot 우선`;
    $('am-jobs').innerHTML = `<table class="tbl"><thead><tr><th>명령</th><th>Lot</th><th>출발 → 도착</th><th>상태</th><th>OHT</th><th>경과</th></tr></thead><tbody>` +
      jobs.slice(0, 40).map(j => `<tr class="${j.prio >= 90 ? 'hot' : ''}"><td>${j.id}</td><td>${lotLink(j.lot)}</td><td>${j.from.id} → ${j.to.id}${j.why ? ` <span class="hint">${j.why}</span>` : ''}</td><td><span class="jst ${j.state}">${JST[j.state] || j.state}</span></td><td>${j.veh ? j.veh.id : '—'}</td><td class="num">${sec(S.t - j.created)}</td></tr>`).join('') +
      `</tbody></table>${jobs.length > 40 ? `<p class="hint">그 밖에 ${jobs.length - 40}건</p>` : ''}${jobs.length ? '' : '<p class="hint">지금 진행 중인 반송이 없습니다.</p>'}`;

    // OHT
    const n = { idle: 0, go: 0, busy: 0, fail: 0 };
    $('am-veh').innerHTML = '<div class="vgrid">' + veh.map(v => {
      const [cls, txt] = vehText(v);
      n[cls || 'idle']++;
      return `<div class="vt ${cls}" data-v="${v.id}" title="누르면 평면도에서 이 OHT를 봅니다"><b>${v.id}</b> <span class="hint">${(v.odo / 10 / 1000).toFixed(2)}km</span><small>${txt}</small></div>`;
    }).join('') + '</div>';
    $('am-veh-cap').textContent = `빈 차 ${n.idle} · 픽업하러 ${n.go} · 운반·이송 ${n.busy} · 고장 ${n.fail}`;

    // Stocker와 Crane
    $('am-stk').innerHTML = stks.map(s => {
      const f = s.lots.length / s.cap, cr = s.crane;
      const name = s.kind === 'bay' ? s.groups.map(g => G[g].name).join('·') : s.label;
      const holds = s.lots.filter(l => l.hold).length, empties = s.lots.filter(l => l.empty).length;
      const task = cr.task ? (cr.task.kind === 'in' ? '입고 중' : '출고 중') : '대기';
      return `<div class="sk"><b>${s.id}</b><div class="occ"><i class="${f > 0.8 ? 'hi' : ''}" style="width:${Math.min(100, f * 100)}%"></i></div><span>${s.lots.length}/${s.cap}</span>` +
        `<small>${name} · Crane ${task}${cr.queue.length ? `, 대기 작업 ${cr.queue.length}` : ''}${holds ? ` · Hold ${holds} Lot` : ''}${empties ? ` · 빈 FOUP ${empties}` : ''}</small></div>`;
    }).join('');

    // Sorter와 빈 FOUP
    const srt = L.toolsByGroup.SRT || [];
    const eStk = S.empties.filter(e => e.loc && e.loc.type === 'stk').length;
    $('am-srt').innerHTML = srt.map(t => {
      const sj = t.sortJob;
      const job = sj ? `${sj.type === 'split' ? 'Split' : 'Merge'}: ${lotLink(sj.lot)} ↔ ${sj.partner.empty ? '빈 FOUP ' + sj.partner.carrier : lotLink(sj.partner)}${t.cur ? ` · ${Math.round((t.progress || 0) * 100)}%` : ' · FOUP 도착 기다림'}` : '대기';
      return `<div class="sk"><b>${t.id}</b><span>${t.state}</span><span></span><small>${job}</small></div>`;
    }).join('') +
      `<h4 class="am-sub">빈 FOUP</h4><p class="hint">Stocker 보관 ${eStk}개 · 반송·Clean 중 ${S.empties.length - eStk}개. 투입, Lot Split, 모니터 Wafer에 빈 FOUP이 필요합니다. Fab Out된 FOUP은 Clean 후 돌아옵니다.</p>` +
      `<p class="hint">지금까지 Split ${S.stats.splits}회 · Merge ${S.stats.merges}회 · 빈 FOUP 부족 ${S.stats.noFoup}회</p>`;
  }

  page.addEventListener('click', e => {
    const a = e.target.closest('.lk');
    if (a && F.lotById(a.dataset.l)) { F.select(a.dataset.l, true); F.go('lot'); return; }
    const t = e.target.closest('.vt');
    if (t) {
      const v = S.vehicles.find(x => x.id === t.dataset.v); if (!v) return;
      const l = v.carrying && !v.carrying.empty ? v.carrying : v.job && !v.job.lot.empty ? v.job.lot : null;
      F.go('fab');
      if (l) F.select(l.id, true);
      else { F.followLot(false); const p = L.pointOn(v.edge, v.pos); F.R.camT.x = p.x; F.R.camT.y = p.y; F.R.camT.z = Math.max(F.R.camT.z, F.R.zMax * 0.45); }
    }
  });

  F.amhs = { render };
})(window.FAB);
