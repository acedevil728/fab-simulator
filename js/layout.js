/* Fab 평면 배치: OHT 레일 그래프, 베이, 장비, Load Port, Stocker */
(function (F) {
  const W = 1600, H = 920;
  const SPINE_TOP = 420, SPINE_BOT = 500, X0 = 70, X1 = 1530;
  const BAY_W = 292;
  const TOP_RAIL = 60, BOT_RAIL = 860;

  const L = {
    W, H, SPINE_TOP, SPINE_BOT, X0, X1,
    nodes: [], edges: [], edgeMap: {},
    bays: [], tools: [], ports: [], stockers: [],
    toolById: {}, portById: {}
  };

  function node(x, y) {
    const key = x + ',' + y;
    if (L._nk && L._nk[key] !== undefined) return L._nk[key];
    L._nk = L._nk || {};
    const id = L.nodes.length;
    L.nodes.push({ id, x, y, ins: [], outs: [] });
    L._nk[key] = id;
    return id;
  }
  function edge(a, b, kind) {
    const A = L.nodes[a], B = L.nodes[b];
    const len = Math.hypot(B.x - A.x, B.y - A.y);
    const id = L.edges.length;
    const e = { id, from: a, to: b, len, kind, dx: (B.x - A.x) / len, dy: (B.y - A.y) / len };
    L.edges.push(e);
    A.outs.push(id);
    B.ins.push(id);
    L.edgeMap[a + '>' + b] = id;
    return id;
  }
  function chain(ids, kind) {
    for (let i = 0; i < ids.length - 1; i++) edge(ids[i], ids[i + 1], kind);
  }

  // 베이 배치 (위 5개, 아래 5개)
  // [주 그룹, 장비 수, {같은 베이에 섞이는 그룹: 대수}]
  const OV = F.OVERRIDE || {};
  const nEuv = Math.max(1, Math.min(4, OV.euv || 2));
  const TOP_BAYS = [['DIF', 6], ['CLN', 6], ['PHO', 4], ['PHO', 4, { EUV: nEuv }], ['ETC', 8]];
  const BOT_BAYS = [['IMP', 4, { SRT: 2 }], ['CVD', 7], ['MET', 4], ['CMP', 4], ['MEA', 3]];
  const CROSS_DOWN = [360, 800, 1240]; // 위 차선 → 아래 차선 숏컷
  const CROSS_UP = [610, 1000];    // 아래 차선 → 위 차선 숏컷

  // 스파인 위 차선 (동쪽 방향)
  const topXs = new Set([X0, X1]);
  const botXs = new Set([X0, X1]);
  for (let i = 0; i < 5; i++) {
    const bx = X0 + i * BAY_W;
    topXs.add(bx + 96); topXs.add(bx + 196);
    botXs.add(bx + 96); botXs.add(bx + 196);
  }
  CROSS_DOWN.forEach(x => { topXs.add(x); botXs.add(x); });
  CROSS_UP.forEach(x => { topXs.add(x); botXs.add(x); });

  const topLane = [...topXs].sort((a, b) => a - b).map(x => node(x, SPINE_TOP));
  const botLane = [...botXs].sort((a, b) => b - a).map(x => node(x, SPINE_BOT));
  chain(topLane, 'spine');
  const eastEnd = edge(node(X1, SPINE_TOP), node(X1, SPINE_BOT), 'spine');
  chain(botLane, 'spine');
  const westEnd = edge(node(X0, SPINE_BOT), node(X0, SPINE_TOP), 'spine');
  CROSS_DOWN.forEach(x => edge(node(x, SPINE_TOP), node(x, SPINE_BOT), 'cross'));
  CROSS_UP.forEach(x => edge(node(x, SPINE_BOT), node(x, SPINE_TOP), 'cross'));

  // Port 생성
  function addPort(id, edgeId, offset, owner, kind) {
    const e = L.edges[edgeId], A = L.nodes[e.from];
    const p = {
      id, edge: edgeId, offset,
      x: A.x + e.dx * offset, y: A.y + e.dy * offset,
      owner, kind, lot: null, reserved: null, state: 'empty'
    };
    L.ports.push(p);
    L.portById[id] = p;
    return p;
  }

  const groupCount = {};
  function makeBay(i, top, group, nTools, extra) {
    const bx = X0 + i * BAY_W;
    const exG = extra ? Object.keys(extra)[0] : null, exN = extra ? extra[exG] : 0;
    const bay = { id: (top ? 'T' : 'B') + (i + 1), group, extra: exG, groups: exG ? [group, exG] : [group], top, x: bx, w: BAY_W, tools: [] };
    let upLane, downLane, crossEdge;
    if (top) {
      const D = node(bx + 96, SPINE_TOP), A = node(bx + 96, TOP_RAIL), B = node(bx + 196, TOP_RAIL), M = node(bx + 196, SPINE_TOP);
      upLane = edge(D, A, 'bay'); crossEdge = edge(A, B, 'bay'); downLane = edge(B, M, 'bay');
      bay.y = 30; bay.h = SPINE_TOP - 30 - 6;
    } else {
      const D = node(bx + 196, SPINE_BOT), A = node(bx + 196, BOT_RAIL), B = node(bx + 96, BOT_RAIL), M = node(bx + 96, SPINE_BOT);
      downLane = edge(D, A, 'bay'); crossEdge = edge(A, B, 'bay'); upLane = edge(B, M, 'bay');
      bay.y = SPINE_BOT + 6; bay.h = H - 30 - SPINE_BOT - 6;
    }
    // 장비 슬롯
    for (let k = 0; k < nTools; k++) {
      const tg = k >= nTools - exN ? exG : group;
      groupCount[tg] = (groupCount[tg] || 0) + 1;
      const g = F.GROUPS[tg];
      const id = g.tool + '-' + String(groupCount[tg]).padStart(2, '0');
      const left = k % 2 === 0;
      const slot = Math.floor(k / 2);
      const ty = top ? 92 + slot * 80 : 512 + slot * 80;
      const tool = {
        id, group: tg, bay: bay.id, x: left ? bx + 8 : bx + 212, y: ty, w: 72, h: 66, left,
        ports: [], state: 'SBY', cur: null, phase: null, phaseT: 0, progress: 0,
        downUntil: 0, pendingDown: null, prdTime: 0, upTime: 0, moves: 0, nextFail: 0
      };
      // Port: 레일 바로 아래
      const laneX = left ? bx + 96 : bx + 196;
      for (let p = 0; p < 2; p++) {
        const py = ty + 18 + p * 30;
        let eId, off;
        if (top) {
          if (left) { eId = upLane; off = SPINE_TOP - py; } else { eId = downLane; off = py - TOP_RAIL; }
        } else {
          if (left) { eId = upLane; off = BOT_RAIL - py; } else { eId = downLane; off = py - SPINE_BOT; }
        }
        const port = addPort(id + '-LP' + (p + 1), eId, off, tool, 'tool');
        port.laneX = laneX;
        tool.ports.push(port);
      }
      bay.tools.push(tool);
      L.tools.push(tool);
      L.toolById[id] = tool;
    }
    // 베이 Stocker (가운데)
    const sy = top ? 92 : 512;
    const stk = {
      id: 'STK-' + bay.id, bay: bay.id, group, groups: bay.groups, x: bx + 112, y: sy, w: 68, h: 306,
      lots: [], ports: [], kind: 'bay', cap: 42, top
    };
    [30, 70].forEach((off, n) => {
      const p = addPort(stk.id + '-P' + (n + 1), crossEdge, off, stk, 'stk');
      stk.ports.push(p);
    });
    L.stockers.push(stk);
    bay.stocker = stk;
    L.bays.push(bay);
  }

  TOP_BAYS.forEach(([g, n, ex], i) => makeBay(i, true, g, n, ex));
  BOT_BAYS.forEach(([g, n, ex], i) => makeBay(i, false, g, n, ex));

  // 투입/출하 Stocker
  const startStk = { id: 'STK-START', bay: null, group: null, x: 8, y: 330, w: 50, h: 260, lots: [], ports: [], kind: 'start', label: '투입·빈 FOUP', cap: 22 };
  startStk.ports.push(addPort('START-P1', westEnd, 40, startStk, 'stk'));
  const outStk = { id: 'STK-FABOUT', bay: null, group: null, x: 1542, y: 330, w: 50, h: 260, lots: [], ports: [], kind: 'out', label: 'Fab Out', cap: 22 };
  outStk.ports.push(addPort('OUT-P1', eastEnd, 40, outStk, 'stk'));
  L.stockers.push(startStk, outStk);
  L.startStk = startStk;
  L.outStk = outStk;

  // 노드 간 최단 거리 (Floyd–Warshall). 막힌 구간을 빼고 다시 계산할 수 있다.
  const N = L.nodes.length;
  L.blocked = new Set();
  function floyd(blocked) {
    const dist = Array.from({ length: N }, () => new Float64Array(N).fill(Infinity));
    const nxt = Array.from({ length: N }, () => new Int32Array(N).fill(-1));
    for (let i = 0; i < N; i++) { dist[i][i] = 0; nxt[i][i] = i; }
    L.edges.forEach(e => {
      if (blocked && blocked.has(e.id)) return;
      // 베이 안 레일은 저속 구간이라 시간 가중치를 조금 더 준다
      const w = e.len * (e.kind === 'bay' ? 1.15 : 1);
      if (w < dist[e.from][e.to]) { dist[e.from][e.to] = w; nxt[e.from][e.to] = e.to; }
    });
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const dik = dist[i][k]; if (dik === Infinity) continue;
      const di = dist[i], dk = dist[k];
      for (let j = 0; j < N; j++) {
        const d = dik + dk[j];
        if (d < di[j]) { di[j] = d; nxt[i][j] = nxt[i][k]; }
      }
    }
    return { dist, nxt };
  }
  const base = floyd(null);
  let cur = base;
  L.dist = base.dist;
  L.recompute = function () { cur = L.blocked.size ? floyd(L.blocked) : base; };

  function build(m, fromEdge, toEdge) {
    const a = L.edges[fromEdge].to, b = L.edges[toEdge].from;
    if (m.dist[a][b] === Infinity) return null;
    const path = [fromEdge];
    let u = a;
    while (u !== b) {
      const v = m.nxt[u][b];
      path.push(L.edgeMap[u + '>' + v]);
      u = v;
    }
    path.push(toEdge);
    return path;
  }
  // 경로: (edge, pos) → (edge, pos), 반환: edge id 배열. 막힌 구간 우회가 불가능하면 원래 경로(막힌 곳 뒤에서 대기)
  L.route = function (fromEdge, fromPos, toEdge, toPos) {
    if (fromEdge === toEdge && toPos >= fromPos - 0.01) return [fromEdge];
    return build(cur, fromEdge, toEdge) || build(base, fromEdge, toEdge);
  };
  L.routeDist = function (fromEdge, fromPos, toEdge, toPos) {
    if (fromEdge === toEdge && toPos >= fromPos - 0.01) return toPos - fromPos;
    const a = L.edges[fromEdge].to, b = L.edges[toEdge].from;
    const d = cur.dist[a][b] < Infinity ? cur.dist[a][b] : base.dist[a][b] + 5000;
    return (L.edges[fromEdge].len - fromPos) + d + toPos;
  };
  L.pointOn = function (edgeId, s) {
    const e = L.edges[edgeId], A = L.nodes[e.from];
    return { x: A.x + e.dx * s, y: A.y + e.dy * s };
  };

  // 순환(유휴) 경로: 스파인을 계속 돈다
  L.nextCruiseEdge = function (edgeId) {
    const n = L.nodes[L.edges[edgeId].to];
    const spine = n.outs.find(id => L.edges[id].kind === 'spine' && !L.blocked.has(id)) ?? n.outs.find(id => !L.blocked.has(id));
    return spine !== undefined ? spine : n.outs[0];
  };

  L.toolsByGroup = {};
  L.tools.forEach(t => (L.toolsByGroup[t.group] = L.toolsByGroup[t.group] || []).push(t));
  L.stockersByGroup = {};
  L.stockers.filter(s => s.kind === 'bay').forEach(s => s.groups.forEach(g => (L.stockersByGroup[g] = L.stockersByGroup[g] || []).push(s)));
  // Stocker Crane과 선반 번호
  L.stockers.forEach(s => {
    s.slots = new Array(s.cap).fill(null);
    s.crane = { x: s.x + s.w / 2, y: s.kind === 'bay' ? (s.top ? s.y + 6 : s.y + s.h - 6) : s.y + 130, task: null, queue: [], carry: null };
  });

  F.L = L;
})(window.FAB);
