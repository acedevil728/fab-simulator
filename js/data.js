/* 공정 데이터: 장비 그룹, 8대 공정 분류, FinFET 라우트(EUV·멀티 패터닝 포함), 공정 제어 정의 */
window.FAB = window.FAB || {};

(function (F) {
  // 실험 실행기(runner.html)가 넘겨주는 설정
  const OV = F.OVERRIDE || {};
  F.FLAGS = Object.assign({ r2r: true, fdc: true, vm: true, sampling: true, lookahead: true }, OV.flags || {});

  // 장비 그룹 (= 베이에 모아 둔 같은 종류의 장비)
  F.GROUPS = {
    DIF: { sub: '퍼니스·RTA', name: '확산·열처리', short: 'DIFF', tool: 'FUR', color: '#B4583E', floor: '#F3E4DE', time: 20, desc: '퍼니스(산화·어닐)·RTA' },
    CLN: { sub: '습식 배스·애셔', name: '세정·스트립', short: 'CLEAN', tool: 'CLN', color: '#2F7FC1', floor: '#E0ECF6', time: 8, desc: '습식 세정·애셔(PR 제거)' },
    PHO: { sub: '옐로룸', name: '포토', short: 'PHOTO', tool: 'LTH', color: '#C98F00', floor: '#FBEFC2', time: 14, desc: '트랙 + ArF 액침 스캐너' },
    EUV: { sub: 'EUV 스캐너', name: 'EUV 포토', short: 'EUV', tool: 'EUV', color: '#4338CA', floor: '#FBEFC2', time: 20, desc: 'EUV 스캐너 + 트랙 (병목)' },
    ETC: { sub: '플라즈마 챔버', name: '식각', short: 'ETCH', tool: 'ETC', color: '#6B4FA0', floor: '#E9E3F3', time: 11, desc: '플라즈마 건식 식각' },
    IMP: { sub: '빔라인·소터', name: '이온주입', short: 'IMPLANT', tool: 'IMP', color: '#B23A6E', floor: '#F5E1EA', time: 9, desc: '이온주입기' },
    SRT: { sub: '웨이퍼 소터', name: '소터', short: 'SORT', tool: 'SRT', color: '#64748B', floor: '#F5E1EA', time: 4, desc: '랏 분할·병합' },
    CVD: { sub: 'CVD·ALD·에피', name: '박막 증착', short: 'THIN FILM', tool: 'CVD', color: '#1E7F86', floor: '#DCEEEF', time: 11, desc: 'CVD·ALD·에피' },
    MET: { sub: 'PVD·도금', name: '금속', short: 'METAL', tool: 'MET', color: '#9A6A2A', floor: '#F1E8DA', time: 10, desc: 'PVD·ALD 금속·Cu 도금' },
    CMP: { sub: '연마 패드', name: 'CMP', short: 'CMP', tool: 'CMP', color: '#3F7D3A', floor: '#E2EEDF', time: 12, desc: '화학적 기계 연마' },
    MEA: { sub: 'CD-SEM·검사', name: '계측·검사', short: 'METRO', tool: 'MEA', color: '#56606B', floor: '#E6E8EB', time: 6, desc: 'CD-SEM·오버레이·결함 검사' }
  };

  // 8대 공정 분류 (스텝 칩 색)
  F.CATS = {
    ox: { name: '산화', color: '#B4583E' },
    photo: { name: '포토', color: '#C98F00' },
    etch: { name: '식각', color: '#6B4FA0' },
    dep: { name: '증착·이온주입', color: '#1E7F86' },
    metal: { name: '금속배선', color: '#9A6A2A' },
    clean: { name: '세정', color: '#2F7FC1', extra: true },
    cmp: { name: 'CMP', color: '#3F7D3A', extra: true },
    meas: { name: '계측', color: '#56606B', extra: true },
    sort: { name: '소터', color: '#64748B', extra: true }
  };

  // [키, 그룹, 이름, 상세, 8대 분류, 실제 소요(참고), 옵션]
  const STRIP = (k) => [k, 'CLN', 'PR 스트립·세정', '애싱 + 습식 세정', 'clean', '40분'];
  const R = [
    // ---- 핀 형성 (SADP) ----
    ['clean0', 'CLN', '초기 세정', 'RCA SC1/SC2로 유기물·금속 오염 제거', 'clean', '40분'],
    ['padox', 'DIF', '패드 산화', '얇은 SiO₂ — 하드마스크 응력 완충', 'ox', '3시간'],
    ['hm', 'CVD', '하드마스크 SiN 증착', '핀 식각용 하드마스크', 'dep', '1시간'],
    ['mand', 'CVD', '맨드릴 a-Si 증착', 'SADP의 심지(맨드릴)가 될 막', 'dep', '1시간'],
    ['fin_ph', 'PHO', '핀 맨드릴 포토', 'ArF 액침 — 맨드릴 라인 패턴 (SADP 1단계)', 'photo', '1.5시간'],
    ['fin_cd', 'MEA', '맨드릴 CD 계측', 'CD-SEM — 불합격 시 리워크/분할', 'meas', '20분', { rwTo: 'fin_ph' }],
    ['fin_metch', 'ETC', '맨드릴 식각', 'a-Si 맨드릴 형성', 'etch', '40분'],
    STRIP('s1'),
    ['fin_sp', 'CVD', '스페이서 ALD 증착', '맨드릴 옆벽에 균일한 산화막 — 피치를 절반으로', 'dep', '1시간'],
    ['fin_spetch', 'ETC', '스페이서 식각', '윗면·바닥 제거, 옆벽만 남김', 'etch', '40분'],
    ['fin_pull', 'ETC', '맨드릴 제거', '스페이서만 남아 핀 패턴 2배 밀도', 'etch', '30분'],
    ['fincut_ph', 'PHO', '핀 컷 포토', '필요 없는 핀 제거 영역 정의', 'photo', '1시간'],
    ['fincut_etch', 'ETC', '핀 컷 식각', '', 'etch', '40분'],
    STRIP('s2'),
    ['fin_etch', 'ETC', '핀 식각', '실리콘을 깎아 높은 핀 형성', 'etch', '1시간'],
    ['fin_clean', 'CLN', '핀 세정', '식각 폴리머 제거', 'clean', '30분'],
    // ---- STI ----
    ['liner', 'DIF', '라이너 산화', '핀 표면 계면 형성', 'ox', '2시간'],
    ['sti_fill', 'CVD', '유동성 CVD 갭필', '좁은 핀 사이를 산화막으로 채움 (FCVD)', 'dep', '1시간'],
    ['sti_anneal', 'DIF', '갭필 어닐', '산화막 치밀화', 'ox', '4시간'],
    ['sti_cmp', 'CMP', 'STI CMP', '하드마스크에서 멈추는 연마', 'cmp', '1시간'],
    ['fin_rev', 'ETC', '핀 노출 리세스', '산화막을 낮춰 핀 윗부분을 드러냄', 'etch', '30분'],
    // ---- 웰 ----
    ['nw_ph', 'PHO', 'N-well 포토', 'PMOS 영역만 열기 (KrF)', 'photo', '1시간'],
    ['nw_imp', 'IMP', 'N-well 주입', '인(P)', 'dep', '40분'],
    STRIP('s3'),
    ['pw_ph', 'PHO', 'P-well 포토', 'NMOS 영역만 열기', 'photo', '1시간'],
    ['pw_imp', 'IMP', 'P-well 주입', '붕소(B)', 'dep', '40분'],
    STRIP('s4'),
    ['well_ann', 'DIF', '웰 어닐', '도펀트 활성화·결함 회복', 'ox', '1시간'],
    // ---- 더미 게이트 (SADP + EUV 컷) ----
    ['pg_clean', 'CLN', '더미 게이트 전 세정', 'Q-time 시작', 'clean', '40분', { qStart: true }],
    ['dox', 'DIF', '더미 게이트 산화', '세정 후 제한 시간 내 투입', 'ox', '2시간', { qLimit: 140 }],
    ['dpoly', 'DIF', '더미 폴리 증착', '나중에 제거될 희생 게이트', 'dep', '4시간'],
    ['ghm', 'CVD', '게이트 하드마스크', '', 'dep', '1시간'],
    ['g_ph', 'PHO', '게이트 맨드릴 포토', 'ArF 액침 SADP — 가장 엄격한 크리티컬 레이어', 'photo', '1.5시간'],
    ['g_cd', 'MEA', '게이트 CD-SEM', '맨드릴 CD 측정', 'meas', '30분', { rwTo: 'g_ph' }],
    ['g_metch', 'ETC', '게이트 맨드릴 식각', '', 'etch', '40분'],
    ['g_sp', 'CVD', '게이트 SADP 스페이서', '', 'dep', '1시간'],
    ['g_spetch', 'ETC', '스페이서 식각·맨드릴 제거', '', 'etch', '40분'],
    ['gcut_ph', 'EUV', '게이트 컷 포토 (EUV)', 'EUV 단일 노광으로 게이트 끝 자르기', 'photo', '1.5시간'],
    ['gcut_etch', 'ETC', '게이트 컷 식각', '', 'etch', '40분'],
    ['g_etch', 'ETC', '더미 게이트 식각', '폴리를 핀 위로 감싸는 라인으로', 'etch', '50분'],
    STRIP('s5'),
    ['gsp', 'CVD', '게이트 스페이서 ALD', 'low-k SiOCN 스페이서', 'dep', '1시간'],
    ['gsp_etch', 'ETC', '게이트 스페이서 식각', '', 'etch', '40분'],
    // ---- 소스/드레인 에피 ----
    ['nsd_ph', 'PHO', 'NMOS S/D 포토', 'NMOS 핀만 열기', 'photo', '1시간'],
    ['n_rec', 'ETC', 'NMOS 핀 리세스', 'S/D 자리 실리콘 파내기', 'etch', '30분'],
    ['n_pre', 'CLN', '에피 전 세정', 'Q-time 시작', 'clean', '30분', { qStart: true }],
    ['n_epi', 'CVD', 'SiP 에피 성장', 'NMOS S/D — 인장 응력', 'dep', '1.5시간', { qLimit: 120 }],
    ['psd_ph', 'PHO', 'PMOS S/D 포토', 'PMOS 핀만 열기', 'photo', '1시간'],
    ['p_rec', 'ETC', 'PMOS 핀 리세스', '', 'etch', '30분'],
    ['p_pre', 'CLN', '에피 전 세정', 'Q-time 시작', 'clean', '30분', { qStart: true }],
    ['p_epi', 'CVD', 'SiGe 에피 성장', 'PMOS S/D — 압축 응력', 'dep', '1.5시간', { qLimit: 120 }],
    ['sd_ann', 'DIF', 'S/D 활성화 어닐', '스파이크·레이저 어닐', 'dep', '20분'],
    ['cesl', 'CVD', 'CESL 증착', '컨택 식각 정지막 SiN', 'dep', '40분'],
    ['ild0', 'CVD', 'ILD0 증착', '게이트 사이를 채우는 산화막', 'dep', '1시간'],
    ['ild0_cmp', 'CMP', 'ILD0 CMP', '더미 게이트 윗면 노출', 'cmp', '1시간'],
    // ---- 리플레이스먼트 메탈 게이트 (RMG) ----
    ['dp_rm', 'ETC', '더미 폴리 제거', '게이트 자리에 빈 홈', 'etch', '40분'],
    ['dox_rm', 'CLN', '더미 산화막 제거', 'Q-time 시작 — 계면 오염 전에 high-k', 'clean', '30분', { qStart: true }],
    ['hk', 'CVD', '하이-k HfO₂ ALD', '계면 산화막 + HfO₂', 'dep', '1시간', { qLimit: 110 }],
    ['wfm', 'MET', '일함수 금속 증착', 'TiN/TiAl ALD — 문턱전압 결정', 'metal', '1시간'],
    ['wfm_ph', 'PHO', '일함수 분리 포토', 'NMOS/PMOS 일함수 금속 나누기', 'photo', '1시간'],
    ['wfm_etch', 'ETC', '일함수 금속 식각', '', 'etch', '30분'],
    STRIP('s6'),
    ['mg', 'MET', '게이트 금속 W 충전', '', 'metal', '1시간'],
    ['mg_cmp', 'CMP', '메탈 게이트 CMP', '게이트 높이 결정', 'cmp', '1시간'],
    ['g_rec', 'ETC', '게이트 리세스', 'SAC 캡 자리 만들기', 'etch', '30분'],
    ['sac', 'CVD', 'SAC 캡 SiN 증착', '자기정렬 컨택용 캡', 'dep', '40분'],
    ['sac_cmp', 'CMP', 'SAC CMP', '', 'cmp', '40분'],
    // ---- MOL 컨택 (EUV) ----
    ['ild1', 'CVD', 'ILD1 증착', '', 'dep', '1시간'],
    ['tc_ph', 'EUV', '트렌치 컨택 포토 (EUV)', 'S/D에 닿는 컨택 — EUV 단일 노광', 'photo', '1.5시간'],
    ['tc_ovl', 'MEA', '컨택 오버레이 계측', '게이트와 정렬 확인', 'meas', '20분', { rwTo: 'tc_ph' }],
    ['tc_etch', 'ETC', '트렌치 컨택 식각', 'SAC 캡 덕분에 게이트와 단락 없이 자기정렬', 'etch', '50분'],
    STRIP('s7'),
    ['tc_bar', 'MET', 'Ti/TiN 배리어', '실리사이드 + 배리어', 'metal', '40분'],
    ['tc_fill', 'MET', '코발트 컨택 충전', 'Co CVD', 'metal', '1시간'],
    ['tc_cmp', 'CMP', '컨택 CMP', '', 'cmp', '40분'],
    ['gc_ph', 'EUV', '게이트 컨택 포토 (EUV)', '', 'photo', '1.5시간'],
    ['gc_etch', 'ETC', '게이트 컨택 식각', 'SAC 캡 관통', 'etch', '40분'],
    ['gc_fill', 'MET', '게이트 컨택 W 충전', '', 'metal', '40분'],
    ['gc_cmp', 'CMP', '게이트 컨택 CMP', '', 'cmp', '40분'],
    // ---- M1 (LELE 더블 패터닝) ----
    ['imd1', 'CVD', 'IMD1 low-k 증착', '', 'dep', '1시간'],
    ['m1a_ph', 'PHO', 'M1 포토 A', 'LELE 1차 노광 — 홀수 번째 라인', 'photo', '1.5시간'],
    ['m1a_etch', 'ETC', 'M1 식각 A', '', 'etch', '40분'],
    STRIP('s8'),
    ['m1b_ph', 'PHO', 'M1 포토 B', 'LELE 2차 노광 — 짝수 번째 라인 (A와 정렬 필수)', 'photo', '1.5시간'],
    ['m1_ovl', 'MEA', 'M1 A-B 오버레이 계측', '두 노광 사이 정렬', 'meas', '20분', { rwTo: 'm1b_ph' }],
    ['m1b_etch', 'ETC', 'M1 식각 B', '', 'etch', '40분'],
    STRIP('s9'),
    ['m1_bar', 'MET', 'M1 배리어·시드', 'TaN/Ta + Cu 시드', 'metal', '40분'],
    ['m1_ecp', 'MET', 'M1 Cu 도금', '', 'metal', '1시간'],
    ['m1_cmp', 'CMP', 'M1 Cu CMP', 'Q-time 시작 — Cu 산화 전 캡', 'cmp', '1시간', { qStart: true }],
    // ---- V1/M2 ----
    ['imd2', 'CVD', 'SiCN 캡 + IMD2', '', 'dep', '1시간', { qLimit: 130 }],
    ['v1_ph', 'EUV', 'Via1 포토 (EUV)', '', 'photo', '1.5시간'],
    ['v1_ovl', 'MEA', 'Via1 오버레이 계측', '샘플링 계측', 'meas', '20분', { rwTo: 'v1_ph', sample: 0.5 }],
    ['v1_etch', 'ETC', 'Via1 식각', '', 'etch', '40분'],
    ['m2_ph', 'PHO', 'M2 트렌치 포토', '', 'photo', '1.5시간'],
    ['m2_etch', 'ETC', 'M2 트렌치 식각', '듀얼 다마신', 'etch', '50분'],
    STRIP('s10'),
    ['m2_bar', 'MET', 'M2 배리어·시드', '', 'metal', '40분'],
    ['m2_ecp', 'MET', 'M2 Cu 도금', '', 'metal', '1시간'],
    ['m2_cmp', 'CMP', 'M2 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['defect', 'MEA', '결함 검사', '광학 결함 검사 — 샘플링', 'meas', '40분', { scrap: true, sample: 0.5 }],
    // ---- V2/M3 ----
    ['imd3', 'CVD', 'SiCN 캡 + IMD3', '', 'dep', '1시간', { qLimit: 160 }],
    ['v2_ph', 'PHO', 'Via2 포토', '', 'photo', '1.5시간'],
    ['v2_etch', 'ETC', 'Via2 식각', '', 'etch', '40분'],
    ['m3_ph', 'PHO', 'M3 트렌치 포토', '', 'photo', '1.5시간'],
    ['m3_etch', 'ETC', 'M3 트렌치 식각', '', 'etch', '50분'],
    STRIP('s11'),
    ['m3_bar', 'MET', 'M3 배리어·시드', '', 'metal', '40분'],
    ['m3_ecp', 'MET', 'M3 Cu 도금', '', 'metal', '1시간'],
    ['m3_cmp', 'CMP', 'M3 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['pass', 'CVD', '보호막 증착', 'SiN/산화막 패시베이션', 'dep', '1시간', { qLimit: 150 }],
    ['pad_ph', 'PHO', '패드 오픈 포토', '', 'photo', '1시간'],
    ['pad_etch', 'ETC', '패드 식각', '', 'etch', '40분'],
    ['final_clean', 'CLN', '최종 세정', '', 'clean', '30분'],
    ['wat', 'MEA', 'WAT 전기 특성 측정', '스크라이브 라인 테스트 패턴 — 팹 아웃 판정', 'meas', '2시간']
  ];

  F.ROUTE = R.map((r, i) => ({
    no: i + 1, key: r[0], group: r[1], name: r[2], detail: r[3], cat: r[4], real: r[5], ...(r[6] || {})
  }));
  F.STEP_NO = {};
  F.ROUTE.forEach(s => (F.STEP_NO[s.key] = s.no));

  // ---------- 공정 제어(APC) 정의 ----------
  // R2R 컨트롤러: 출력 y = c(장비별 숨은 오프셋, 드리프트) + b·u(조작 변수) + 피드포워드 + 잡음
  // meas: 'MEA' = 다음 계측 스텝에서 실측, 'VM' = 공정 직후 가상 계측으로 추정
  F.CTL = {
    'FIN-CD': { name: '핀 맨드릴 CD', knob: '노광량', ku: 'mJ/cm²', u0: 30, b: -1.1, target: 32, out: '맨드릴 CD', ou: 'nm', sigma: 0.4, drift: 0.2, spec: 1.6, meas: 'MEA', urange: 4, exc: 0.05 },
    'FIN-H': { name: '핀 식각 깊이', knob: '식각 시간', ku: 's', u0: 68, b: 1.6, target: 110, out: '핀 깊이', ou: 'nm', sigma: 1.2, drift: 0.6, spec: 5, meas: 'VM', urange: 10, exc: 0.03 },
    'STI-THK': { name: 'FCVD 갭필 두께', knob: '증착 시간', ku: 's', u0: 60, b: 6, target: 400, out: '산화막 두께', ou: 'nm', sigma: 3, drift: 1.5, spec: 14, meas: 'VM', urange: 10, exc: 0.03 },
    'STI-CMP': { name: 'STI CMP 잔막', knob: '연마 시간', ku: 's', u0: 80, b: -2.5, target: 150, out: '연마 후 두께', ou: 'nm', sigma: 2.5, drift: 1.2, spec: 11, meas: 'VM', urange: 20, exc: 0.03, ff: { from: 'STI-THK', k: 1, nom: 400 } },
    'FIN-REV': { name: '핀 노출 높이', knob: '리세스 시간', ku: 's', u0: 40, b: 1.2, target: 48, out: '노출 핀 높이', ou: 'nm', sigma: 0.6, drift: 0.3, spec: 2.5, meas: 'VM', urange: 8, exc: 0.03, ff: { from: 'STI-CMP', k: -0.3, nom: 150 } },
    'G-CD': { name: '게이트 맨드릴 CD', knob: '노광량', ku: 'mJ/cm²', u0: 29, b: -1.2, target: 40, out: '맨드릴 CD', ou: 'nm', sigma: 0.4, drift: 0.2, spec: 1.6, meas: 'MEA', urange: 4, exc: 0.05 },
    'G-ECD': { name: '게이트 길이 (식각)', knob: '오버에치 시간', ku: 's', u0: 16, b: -0.25, target: 18, out: '게이트 길이 Lg', ou: 'nm', sigma: 0.3, drift: 0.12, spec: 1.2, meas: 'VM', urange: 8, exc: 0.03, ff: { from: 'G-CD', k: 0.5, nom: 40 } },
    'HK': { name: '하이-k 두께', knob: 'ALD 사이클', ku: '회', u0: 20, b: 0.09, target: 1.8, out: 'HfO₂ 두께', ou: 'nm', sigma: 0.03, drift: 0.015, spec: 0.13, meas: 'VM', urange: 4, exc: 0.03 },
    'MG-CMP': { name: '메탈 게이트 높이', knob: '연마 시간', ku: 's', u0: 50, b: -0.8, target: 40, out: '게이트 높이', ou: 'nm', sigma: 0.8, drift: 0.4, spec: 3.5, meas: 'VM', urange: 12, exc: 0.03 },
    'CT-OVL': { name: '컨택 오버레이 (EUV)', knob: '정렬 보정', ku: 'nm', u0: 0, b: -1, target: 0, out: '오버레이 X', ou: 'nm', sigma: 0.9, drift: 0.45, spec: 3.5, meas: 'MEA', urange: 15, exc: 0.05 },
    'M1-OVL': { name: 'M1 LELE 오버레이', knob: 'B 노광 정렬 보정', ku: 'nm', u0: 0, b: -1, target: 0, out: 'A-B 오버레이', ou: 'nm', sigma: 1.0, drift: 0.5, spec: 4, meas: 'MEA', urange: 15, exc: 0.05 },
    'CU-CMP': { name: 'M1 Cu CMP', knob: '오버폴리시', ku: 's', u0: 25, b: -0.6, target: 60, out: 'Cu 두께', ou: 'nm', sigma: 1.0, drift: 0.5, spec: 4.5, meas: 'VM', urange: 10, exc: 0.03 },
    'V1-OVL': { name: 'Via1 오버레이 (EUV)', knob: '정렬 보정', ku: 'nm', u0: 0, b: -1, target: 0, out: '오버레이 X', ou: 'nm', sigma: 1.0, drift: 0.5, spec: 4, meas: 'MEA', urange: 15, exc: 0.05 }
  };
  // 계측 전용 (SPC만)
  F.SPCDEF = {
    'DEFECT': { name: '결함 수', out: '결함 수', ou: '개/웨이퍼', target: 6, ucl: 16, lcl: 0, type: 'c' },
    'WAT-VTH': { name: 'NMOS Vth (WAT)', out: 'Vth', ou: 'V', target: 0.30, spec: 0.02, type: 'wat' }
  };
  const CTL_STEPS = { fin_ph: 'FIN-CD', fin_etch: 'FIN-H', sti_fill: 'STI-THK', sti_cmp: 'STI-CMP', fin_rev: 'FIN-REV', g_ph: 'G-CD', g_etch: 'G-ECD', hk: 'HK', mg_cmp: 'MG-CMP', tc_ph: 'CT-OVL', m1b_ph: 'M1-OVL', m1_cmp: 'CU-CMP', v1_ph: 'V1-OVL' };
  const MEAS_STEPS = { fin_cd: 'FIN-CD', g_cd: 'G-CD', tc_ovl: 'CT-OVL', m1_ovl: 'M1-OVL', v1_ovl: 'V1-OVL', defect: 'DEFECT', wat: 'WAT-VTH' };
  F.ROUTE.forEach(s => { if (CTL_STEPS[s.key]) s.ctl = CTL_STEPS[s.key]; if (MEAS_STEPS[s.key]) s.measures = MEAS_STEPS[s.key]; });
  // 배치 퍼니스에서 여러 랏을 한 번에 처리하는 스텝
  ['padox', 'sti_anneal', 'dox', 'dpoly'].forEach(k => (F.ROUTE[F.STEP_NO[k] - 1].batch = true));
  // 스캐너 지정: 오버레이 정합을 위해 앞 레이어를 찍은 스캐너로만 보낸다
  const DEDICATE = { g_ph: 'fin_ph', m1b_ph: 'm1a_ph', tc_ph: 'gcut_ph', gc_ph: 'tc_ph', v1_ph: 'tc_ph' };
  Object.keys(DEDICATE).forEach(k => (F.ROUTE[F.STEP_NO[k] - 1].dedicate = DEDICATE[k]));

  // FDC 센서 (그룹별 대표 변수) — tol: 경고 한계 폭, 알람은 1.6배
  F.SENSORS = {
    DIF: { name: '히터 존3 온도', unit: '°C', nom: 950, tol: 3, noise: 0.6 },
    CLN: { name: '약액 온도', unit: '°C', nom: 65, tol: 1.2, noise: 0.25 },
    PHO: { name: '레벨링 포커스 오차', unit: 'nm', nom: 0, tol: 18, noise: 4 },
    EUV: { name: '광원 도즈 안정도', unit: '%', nom: 0, tol: 0.8, noise: 0.15 },
    ETC: { name: 'RF 반사 전력', unit: 'W', nom: 12, tol: 6, noise: 1.2 },
    IMP: { name: '빔 전류', unit: 'mA', nom: 5, tol: 0.35, noise: 0.07 },
    SRT: { name: '그리퍼 진공압', unit: 'kPa', nom: -80, tol: 4, noise: 0.8 },
    CVD: { name: '챔버 압력', unit: 'Torr', nom: 2.0, tol: 0.12, noise: 0.025 },
    MET: { name: '타깃 DC 전압', unit: 'V', nom: 520, tol: 14, noise: 3 },
    CMP: { name: '헤드 모터 전류', unit: 'A', nom: 8, tol: 0.6, noise: 0.12 },
    MEA: { name: '스테이지 진동', unit: 'nm', nom: 2, tol: 1.5, noise: 0.3 }
  };
  F.FAULTS = {
    DIF: ['히터 존 편차', '열전대 열화'], CLN: ['약액 농도 저하', '필터 차압 상승'],
    PHO: ['레벨링 센서 오염', '렌즈 가열 보정 이탈'], EUV: ['콜렉터 미러 오염', '주석 액적 발생기 불안정'],
    ETC: ['RF 매칭 네트워크 이상', '챔버 압력 헌팅', '후면 He 누설'],
    IMP: ['빔 전류 불안정', '플러드건 이상'], SRT: ['그리퍼 진공 누설', '매핑 센서 오류'], CVD: ['샤워헤드 막힘', 'MFC 유량 드리프트'],
    MET: ['타깃 수명 말기', '도금액 첨가제 고갈'], CMP: ['패드 글레이징', '슬러리 유량 저하'], MEA: ['스테이지 진동', '광원 세기 저하']
  };
  // PM 주기 (웨이퍼 수)
  F.PM_WAFERS = { DIF: 2700, CLN: 2100, PHO: 2400, EUV: 1800, ETC: 1500, IMP: 2100, SRT: 9000, CVD: 1650, MET: 1800, CMP: 1350, MEA: 3600 };

  F.PRODUCTS = ['LGC-5A', 'LGC-5A', 'LGC-5B', 'AP-5X', 'LGC-5A'];
})(window.FAB);
