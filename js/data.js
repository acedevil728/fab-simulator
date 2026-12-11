/* 공정 데이터: 장비 그룹, 8대 공정 분류, FinFET Route(EUV·멀티 패터닝 포함), 공정 제어 정의 */
window.FAB = window.FAB || {};

(function (F) {
  // 실험 실행기(runner.html)가 넘겨주는 설정
  const OV = F.OVERRIDE || {};
  F.FLAGS = Object.assign({ r2r: true, fdc: true, vm: true, sampling: true, lookahead: true }, OV.flags || {});

  // 장비 그룹 (= 베이에 모아 둔 같은 종류의 장비)
  F.GROUPS = {
    DIF: { sub: 'Furnace·RTA', name: 'Diffusion', short: 'DIFF', tool: 'FUR', color: '#B4583E', floor: '#F3E4DE', time: 20, desc: 'Furnace(Oxidation·Anneal)·RTA' },
    CLN: { sub: 'Wet Bath·Asher', name: 'Clean', short: 'CLEAN', tool: 'CLN', color: '#2F7FC1', floor: '#E0ECF6', time: 8, desc: 'Wet Clean·Asher(PR Strip)' },
    PHO: { sub: 'Yellow Room', name: 'Photo', short: 'PHOTO', tool: 'LTH', color: '#C98F00', floor: '#FBEFC2', time: 14, desc: 'Track + ArF Immersion Scanner' },
    EUV: { sub: 'EUV Scanner', name: 'EUV Photo', short: 'EUV', tool: 'EUV', color: '#4338CA', floor: '#FBEFC2', time: 20, desc: 'EUV Scanner + Track (병목)' },
    ETC: { sub: 'Plasma Chamber', name: 'Etch', short: 'ETCH', tool: 'ETC', color: '#6B4FA0', floor: '#E9E3F3', time: 11, desc: 'Plasma Dry Etch' },
    IMP: { sub: 'Beamline', name: 'Implant', short: 'IMPLANT', tool: 'IMP', color: '#B23A6E', floor: '#F5E1EA', time: 9, desc: 'Ion Implanter' },
    SRT: { sub: 'Wafer Sorter', name: 'Sorter', short: 'SORT', tool: 'SRT', color: '#64748B', floor: '#F5E1EA', time: 4, desc: 'Lot Split·Merge' },
    CVD: { sub: 'CVD·ALD·Epi', name: 'Deposition', short: 'THIN FILM', tool: 'CVD', color: '#1E7F86', floor: '#DCEEEF', time: 11, desc: 'CVD·ALD·Epi' },
    MET: { sub: 'PVD·Plating', name: 'Metal', short: 'METAL', tool: 'MET', color: '#9A6A2A', floor: '#F1E8DA', time: 10, desc: 'PVD·ALD Metal·Cu Plating' },
    CMP: { sub: 'Polish Pad', name: 'CMP', short: 'CMP', tool: 'CMP', color: '#3F7D3A', floor: '#E2EEDF', time: 12, desc: 'Chemical Mechanical Polishing' },
    MEA: { sub: 'CD-SEM·Inspection', name: 'Metrology', short: 'METRO', tool: 'MEA', color: '#56606B', floor: '#E6E8EB', time: 6, desc: 'CD-SEM·Overlay·Defect Inspection' }
  };

  // 8대 공정 분류 (Step 칩 색)
  F.CATS = {
    ox: { name: 'Oxidation', color: '#B4583E' },
    photo: { name: 'Photo', color: '#C98F00' },
    etch: { name: 'Etch', color: '#6B4FA0' },
    dep: { name: 'Deposition·Implant', color: '#1E7F86' },
    metal: { name: 'Metallization', color: '#9A6A2A' },
    clean: { name: 'Clean', color: '#2F7FC1', extra: true },
    cmp: { name: 'CMP', color: '#3F7D3A', extra: true },
    meas: { name: 'Metrology', color: '#56606B', extra: true },
    sort: { name: 'Sorter', color: '#64748B', extra: true }
  };

  // [키, 그룹, 이름, 상세, 8대 분류, 실제 소요(참고), 옵션]
  const STRIP = (k) => [k, 'CLN', 'PR Strip·Clean', 'Ashing + Wet Clean', 'clean', '40분'];
  const R = [
    // ---- Fin 형성 (SADP) ----
    ['clean0', 'CLN', 'Initial Clean', 'RCA SC1/SC2로 유기물·금속 오염 제거', 'clean', '40분'],
    ['padox', 'DIF', 'Pad Oxidation', '얇은 SiO₂ — Hard Mask 응력 완충', 'ox', '3시간'],
    ['hm', 'CVD', 'Hard Mask SiN Dep', 'Fin Etch용 Hard Mask', 'dep', '1시간'],
    ['mand', 'CVD', 'Mandrel a-Si Dep', 'SADP의 심지(Mandrel)가 될 막', 'dep', '1시간'],
    ['fin_ph', 'PHO', 'Fin Mandrel Photo', 'ArF 액침 — Mandrel 라인 패턴 (SADP 1단계)', 'photo', '1.5시간'],
    ['fin_cd', 'MEA', 'Mandrel CD Measure', 'CD-SEM — 불합격 시 Rework/Split', 'meas', '20분', { rwTo: 'fin_ph' }],
    ['fin_metch', 'ETC', 'Mandrel Etch', 'a-Si Mandrel 형성', 'etch', '40분'],
    STRIP('s1'),
    ['fin_sp', 'CVD', 'Spacer ALD Dep', 'Mandrel 옆벽에 균일한 Oxide — 피치를 절반으로', 'dep', '1시간'],
    ['fin_spetch', 'ETC', 'Spacer Etch', '윗면·바닥 제거, 옆벽만 남김', 'etch', '40분'],
    ['fin_pull', 'ETC', 'Mandrel Pull', 'Spacer만 남아 Fin 패턴 2배 밀도', 'etch', '30분'],
    ['fincut_ph', 'PHO', 'Fin Cut Photo', '필요 없는 Fin 제거 영역 정의', 'photo', '1시간'],
    ['fincut_etch', 'ETC', 'Fin Cut Etch', '', 'etch', '40분'],
    STRIP('s2'),
    ['fin_etch', 'ETC', 'Fin Etch', '실리콘을 깎아 높은 Fin 형성', 'etch', '1시간'],
    ['fin_clean', 'CLN', 'Fin Clean', 'Etch 폴리머 제거', 'clean', '30분'],
    // ---- STI ----
    ['liner', 'DIF', 'Liner Oxidation', 'Fin 표면 계면 형성', 'ox', '2시간'],
    ['sti_fill', 'CVD', 'FCVD Gap Fill', '좁은 Fin 사이를 Oxide로 채움 (FCVD)', 'dep', '1시간'],
    ['sti_anneal', 'DIF', 'Gap Fill Anneal', 'Oxide 치밀화', 'ox', '4시간'],
    ['sti_cmp', 'CMP', 'STI CMP', 'Hard Mask에서 멈추는 Polish', 'cmp', '1시간'],
    ['fin_rev', 'ETC', 'Fin Reveal Recess', 'Oxide를 낮춰 Fin 윗부분을 드러냄', 'etch', '30분'],
    // ---- Well ----
    ['nw_ph', 'PHO', 'N-well Photo', 'PMOS 영역만 열기 (KrF)', 'photo', '1시간'],
    ['nw_imp', 'IMP', 'N-well Implant', '인(P)', 'dep', '40분'],
    STRIP('s3'),
    ['pw_ph', 'PHO', 'P-well Photo', 'NMOS 영역만 열기', 'photo', '1시간'],
    ['pw_imp', 'IMP', 'P-well Implant', '붕소(B)', 'dep', '40분'],
    STRIP('s4'),
    ['well_ann', 'DIF', 'Well Anneal', '도펀트 활성화·Defect 회복', 'ox', '1시간'],
    // ---- Dummy Gate (SADP + EUV 컷) ----
    ['pg_clean', 'CLN', 'Pre-Gate Clean', 'Q-time 시작', 'clean', '40분', { qStart: true }],
    ['dox', 'DIF', 'Dummy Gate Oxidation', 'Clean 후 제한 시간 내 투입', 'ox', '2시간', { qLimit: 140 }],
    ['dpoly', 'DIF', 'Dummy Poly Dep', '나중에 제거될 희생 Gate', 'dep', '4시간'],
    ['ghm', 'CVD', 'Gate Hard Mask Dep', '', 'dep', '1시간'],
    ['g_ph', 'PHO', 'Gate Mandrel Photo', 'ArF 액침 SADP — 가장 엄격한 크리티컬 Layer', 'photo', '1.5시간'],
    ['g_cd', 'MEA', 'Gate CD-SEM', 'Mandrel CD 측정', 'meas', '30분', { rwTo: 'g_ph' }],
    ['g_metch', 'ETC', 'Gate Mandrel Etch', '', 'etch', '40분'],
    ['g_sp', 'CVD', 'Gate SADP Spacer', '', 'dep', '1시간'],
    ['g_spetch', 'ETC', 'Spacer Etch·Mandrel Pull', '', 'etch', '40분'],
    ['gcut_ph', 'EUV', 'Gate Cut Photo (EUV)', 'EUV 단일 노광으로 Gate 끝 자르기', 'photo', '1.5시간'],
    ['gcut_etch', 'ETC', 'Gate Cut Etch', '', 'etch', '40분'],
    ['g_etch', 'ETC', 'Dummy Gate Etch', 'Poly를 Fin 위로 감싸는 라인으로', 'etch', '50분'],
    STRIP('s5'),
    ['gsp', 'CVD', 'Gate Spacer ALD', 'low-k SiOCN Spacer', 'dep', '1시간'],
    ['gsp_etch', 'ETC', 'Gate Spacer Etch', '', 'etch', '40분'],
    // ---- 소스/드레인 Epi ----
    ['nsd_ph', 'PHO', 'NMOS S/D Photo', 'NMOS Fin만 열기', 'photo', '1시간'],
    ['n_rec', 'ETC', 'NMOS Fin Recess', 'S/D 자리 실리콘 파내기', 'etch', '30분'],
    ['n_pre', 'CLN', 'Pre-Epi Clean', 'Q-time 시작', 'clean', '30분', { qStart: true }],
    ['n_epi', 'CVD', 'SiP Epi Growth', 'NMOS S/D — 인장 응력', 'dep', '1.5시간', { qLimit: 120 }],
    ['psd_ph', 'PHO', 'PMOS S/D Photo', 'PMOS Fin만 열기', 'photo', '1시간'],
    ['p_rec', 'ETC', 'PMOS Fin Recess', '', 'etch', '30분'],
    ['p_pre', 'CLN', 'Pre-Epi Clean', 'Q-time 시작', 'clean', '30분', { qStart: true }],
    ['p_epi', 'CVD', 'SiGe Epi Growth', 'PMOS S/D — 압축 응력', 'dep', '1.5시간', { qLimit: 120 }],
    ['sd_ann', 'DIF', 'S/D Activation Anneal', '스파이크·레이저 Anneal', 'dep', '20분'],
    ['cesl', 'CVD', 'CESL Dep', 'Contact Etch 정지막 SiN', 'dep', '40분'],
    ['ild0', 'CVD', 'ILD0 Dep', 'Gate 사이를 채우는 Oxide', 'dep', '1시간'],
    ['ild0_cmp', 'CMP', 'ILD0 CMP', 'Dummy Gate 윗면 노출', 'cmp', '1시간'],
    // ---- 리플레이스먼트 Metal Gate (RMG) ----
    ['dp_rm', 'ETC', 'Dummy Poly Removal', 'Gate 자리에 빈 홈', 'etch', '40분'],
    ['dox_rm', 'CLN', 'Dummy Oxide Removal', 'Q-time 시작 — 계면 오염 전에 high-k', 'clean', '30분', { qStart: true }],
    ['hk', 'CVD', 'High-k HfO₂ ALD', '계면 Oxide + HfO₂', 'dep', '1시간', { qLimit: 110 }],
    ['wfm', 'MET', 'Work Function Metal Dep', 'TiN/TiAl ALD — 문턱전압 결정', 'metal', '1시간'],
    ['wfm_ph', 'PHO', 'WFM Patterning Photo', 'NMOS/PMOS 일함수 금속 나누기', 'photo', '1시간'],
    ['wfm_etch', 'ETC', 'WFM Etch', '', 'etch', '30분'],
    STRIP('s6'),
    ['mg', 'MET', 'Gate Metal W Fill', '', 'metal', '1시간'],
    ['mg_cmp', 'CMP', 'Metal Gate CMP', 'Gate 높이 결정', 'cmp', '1시간'],
    ['g_rec', 'ETC', 'Gate Recess', 'SAC Cap 자리 만들기', 'etch', '30분'],
    ['sac', 'CVD', 'SAC Cap SiN Dep', '자기정렬 Contact용 Cap', 'dep', '40분'],
    ['sac_cmp', 'CMP', 'SAC CMP', '', 'cmp', '40분'],
    // ---- MOL Contact (EUV) ----
    ['ild1', 'CVD', 'ILD1 Dep', '', 'dep', '1시간'],
    ['tc_ph', 'EUV', 'Trench Contact Photo (EUV)', 'S/D에 닿는 Contact — EUV 단일 노광', 'photo', '1.5시간'],
    ['tc_ovl', 'MEA', 'Contact Overlay Measure', 'Gate와 정렬 확인', 'meas', '20분', { rwTo: 'tc_ph' }],
    ['tc_etch', 'ETC', 'Trench Contact Etch', 'SAC Cap 덕분에 Gate와 단락 없이 자기정렬', 'etch', '50분'],
    STRIP('s7'),
    ['tc_bar', 'MET', 'Ti/TiN Barrier', '실리사이드 + Barrier', 'metal', '40분'],
    ['tc_fill', 'MET', 'Cobalt Contact Fill', 'Co CVD', 'metal', '1시간'],
    ['tc_cmp', 'CMP', 'Contact CMP', '', 'cmp', '40분'],
    ['gc_ph', 'EUV', 'Gate Contact Photo (EUV)', '', 'photo', '1.5시간'],
    ['gc_etch', 'ETC', 'Gate Contact Etch', 'SAC Cap 관통', 'etch', '40분'],
    ['gc_fill', 'MET', 'Gate Contact W Fill', '', 'metal', '40분'],
    ['gc_cmp', 'CMP', 'Gate Contact CMP', '', 'cmp', '40분'],
    // ---- M1 (LELE 더블 패터닝) ----
    ['imd1', 'CVD', 'IMD1 Low-k Dep', '', 'dep', '1시간'],
    ['m1a_ph', 'PHO', 'M1 Photo A', 'LELE 1차 노광 — 홀수 번째 라인', 'photo', '1.5시간'],
    ['m1a_etch', 'ETC', 'M1 Etch A', '', 'etch', '40분'],
    STRIP('s8'),
    ['m1b_ph', 'PHO', 'M1 Photo B', 'LELE 2차 노광 — 짝수 번째 라인 (A와 정렬 필수)', 'photo', '1.5시간'],
    ['m1_ovl', 'MEA', 'M1 A-B Overlay Measure', '두 노광 사이 정렬', 'meas', '20분', { rwTo: 'm1b_ph' }],
    ['m1b_etch', 'ETC', 'M1 Etch B', '', 'etch', '40분'],
    STRIP('s9'),
    ['m1_bar', 'MET', 'M1 Barrier·Seed', 'TaN/Ta + Cu Seed', 'metal', '40분'],
    ['m1_ecp', 'MET', 'M1 Cu Plating', '', 'metal', '1시간'],
    ['m1_cmp', 'CMP', 'M1 Cu CMP', 'Q-time 시작 — Cu Oxidation 전 Cap', 'cmp', '1시간', { qStart: true }],
    // ---- V1/M2 ----
    ['imd2', 'CVD', 'SiCN Cap + IMD2', '', 'dep', '1시간', { qLimit: 130 }],
    ['v1_ph', 'EUV', 'Via1 Photo (EUV)', '', 'photo', '1.5시간'],
    ['v1_ovl', 'MEA', 'Via1 Overlay Measure', '샘플링 Metrology', 'meas', '20분', { rwTo: 'v1_ph', sample: 0.5 }],
    ['v1_etch', 'ETC', 'Via1 Etch', '', 'etch', '40분'],
    ['m2_ph', 'PHO', 'M2 Trench Photo', '', 'photo', '1.5시간'],
    ['m2_etch', 'ETC', 'M2 Trench Etch', '듀얼 다마신', 'etch', '50분'],
    STRIP('s10'),
    ['m2_bar', 'MET', 'M2 Barrier·Seed', '', 'metal', '40분'],
    ['m2_ecp', 'MET', 'M2 Cu Plating', '', 'metal', '1시간'],
    ['m2_cmp', 'CMP', 'M2 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['defect', 'MEA', 'Defect Inspection', '광학 Defect 검사 — 샘플링', 'meas', '40분', { scrap: true, sample: 0.5 }],
    // ---- V2/M3 ----
    ['imd3', 'CVD', 'SiCN Cap + IMD3', '', 'dep', '1시간', { qLimit: 160 }],
    ['v2_ph', 'PHO', 'Via2 Photo', '', 'photo', '1.5시간'],
    ['v2_etch', 'ETC', 'Via2 Etch', '', 'etch', '40분'],
    ['m3_ph', 'PHO', 'M3 Trench Photo', '', 'photo', '1.5시간'],
    ['m3_etch', 'ETC', 'M3 Trench Etch', '', 'etch', '50분'],
    STRIP('s11'),
    ['m3_bar', 'MET', 'M3 Barrier·Seed', '', 'metal', '40분'],
    ['m3_ecp', 'MET', 'M3 Cu Plating', '', 'metal', '1시간'],
    ['m3_cmp', 'CMP', 'M3 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['pass', 'CVD', 'Passivation Dep', 'SiN/Oxide 패시베이션', 'dep', '1시간', { qLimit: 150 }],
    ['pad_ph', 'PHO', 'Pad Open Photo', '', 'photo', '1시간'],
    ['pad_etch', 'ETC', 'Pad Etch', '', 'etch', '40분'],
    ['final_clean', 'CLN', 'Final Clean', '', 'clean', '30분'],
    ['wat', 'MEA', 'WAT', '스크라이브 라인 테스트 패턴 — Fab Out 판정', 'meas', '2시간']
  ];


  // ---- GAA 나노시트 3nm: Si/SiGe 적층 → 시트 패터닝 → Inner Spacer → 채널 해방 → 시트를 감싸는 HKMG ----
  const RG = [
    ['clean0', 'CLN', 'Initial Clean', 'RCA SC1/SC2로 유기물·금속 오염 제거', 'clean', '40분'],
    ['sl_pre', 'CLN', 'Pre-Epi Clean', 'HF로 Native Oxide 제거 — Q-time 시작', 'clean', '30분', { qStart: true }],
    ['sl_epi', 'CVD', 'Si/SiGe Superlattice Epi', 'SiGe와 Si를 3쌍 번갈아 키운다 — Si가 채널, SiGe는 나중에 빼낼 희생층', 'dep', '4시간', { qLimit: 120 }],
    ['sl_meas', 'MEA', 'Superlattice Thickness Measure', 'X선 회절로 층 두께·Ge 농도 확인', 'meas', '30분'],
    ['hm', 'CVD', 'Hard Mask SiN Dep', '시트 Etch용 Hard Mask', 'dep', '1시간'],
    ['mand', 'CVD', 'Mandrel a-Si Dep', 'SADP의 심지(Mandrel)', 'dep', '1시간'],
    ['fin_ph', 'PHO', 'Sheet Mandrel Photo', 'ArF 액침 — 나노시트 폭을 정하는 라인 (SADP 1단계)', 'photo', '1.5시간'],
    ['fin_cd', 'MEA', 'Mandrel CD Measure', 'CD-SEM — 불합격 시 Rework/Split', 'meas', '20분', { rwTo: 'fin_ph' }],
    ['fin_metch', 'ETC', 'Mandrel Etch', 'a-Si Mandrel 형성', 'etch', '40분'],
    STRIP('s1'),
    ['fin_sp', 'CVD', 'Spacer ALD Dep', 'Mandrel 옆벽 Spacer — 피치를 절반으로', 'dep', '1시간'],
    ['fin_spetch', 'ETC', 'Spacer Etch', '윗면·바닥 제거, 옆벽만 남김', 'etch', '40분'],
    ['fin_pull', 'ETC', 'Mandrel Pull', 'Spacer만 남아 시트 패턴 2배 밀도', 'etch', '30분'],
    ['fin_etch', 'ETC', 'Nanosheet Stack Etch', 'Si/SiGe 적층과 아래 실리콘을 한 번에 깎아 시트 기둥을 만든다', 'etch', '1시간'],
    ['fin_clean', 'CLN', 'Stack Clean', 'Etch 폴리머 제거', 'clean', '30분'],
    ['liner', 'CVD', 'Liner ALD Dep', '저온 ALD — 고온 산화는 Si/SiGe를 섞어 버린다', 'dep', '1시간'],
    ['sti_fill', 'CVD', 'FCVD Gap Fill', '시트 기둥 사이를 Oxide로 채움', 'dep', '1시간'],
    ['sti_anneal', 'DIF', 'Gap Fill Anneal', '저온 치밀화 (Ge 확산 억제)', 'ox', '4시간'],
    ['sti_cmp', 'CMP', 'STI CMP', 'Hard Mask에서 멈추는 Polish', 'cmp', '1시간'],
    ['fin_rev', 'ETC', 'Stack Reveal Recess', 'Oxide를 낮춰 적층 전체를 드러냄', 'etch', '30분'],
    ['nw_ph', 'PHO', 'N-well Photo', 'PMOS 영역만 열기 (KrF)', 'photo', '1시간'],
    ['nw_imp', 'IMP', 'N-well Implant', '인(P)', 'dep', '40분'],
    STRIP('s2'),
    ['pw_ph', 'PHO', 'P-well Photo', 'NMOS 영역만 열기', 'photo', '1시간'],
    ['pw_imp', 'IMP', 'P-well Implant', '붕소(B)', 'dep', '40분'],
    STRIP('s3'),
    ['well_ann', 'DIF', 'Well Anneal', '짧은 레이저 Anneal — 적층이 섞이지 않게', 'ox', '1시간'],
    ['pg_clean', 'CLN', 'Pre-Gate Clean', 'Q-time 시작', 'clean', '40분', { qStart: true }],
    ['dox', 'DIF', 'Dummy Gate Oxide Dep', '세정 후 제한 시간 내 투입', 'ox', '2시간', { qLimit: 140 }],
    ['dpoly', 'DIF', 'Dummy Poly Dep', '나중에 제거될 희생 Gate', 'dep', '4시간'],
    ['ghm', 'CVD', 'Gate Hard Mask Dep', '', 'dep', '1시간'],
    ['g_ph', 'EUV', 'Gate Photo (EUV)', 'EUV 단일 노광으로 Gate 라인 — SADP 없이 한 번에', 'photo', '1.5시간'],
    ['g_cd', 'MEA', 'Gate CD-SEM', 'Gate CD 측정', 'meas', '30분', { rwTo: 'g_ph' }],
    ['g_etch', 'ETC', 'Dummy Gate Etch', 'Poly를 시트 기둥 위로 감싸는 라인으로', 'etch', '50분'],
    STRIP('s4'),
    ['gsp', 'CVD', 'Gate Spacer ALD', 'low-k SiOCN Spacer', 'dep', '1시간'],
    ['gsp_etch', 'ETC', 'Gate Spacer Etch', '', 'etch', '40분'],
    ['sd_rec', 'ETC', 'S/D Stack Recess', 'Gate 양옆 적층을 바닥까지 파낸다', 'etch', '40분'],
    ['is_rec', 'ETC', 'SiGe Lateral Recess', 'SiGe만 옆으로 조금 깎아 Inner Spacer 자리를 만든다 (등방성)', 'etch', '30분'],
    ['is_dep', 'CVD', 'Inner Spacer ALD', 'SiN 계열 막으로 파인 자리를 채움', 'dep', '1시간'],
    ['is_etch', 'ETC', 'Inner Spacer Etch-back', '옆으로 파인 자리에만 Spacer를 남김 — Gate와 S/D 사이 절연', 'etch', '30분'],
    ['nsd_ph', 'PHO', 'NMOS S/D Photo', 'NMOS 쪽만 열기', 'photo', '1시간'],
    STRIP('s5'),
    ['n_pre', 'CLN', 'Pre-Epi Clean', 'Q-time 시작', 'clean', '30분', { qStart: true }],
    ['n_epi', 'CVD', 'SiP Epi Growth', '드러난 Si 시트 끝에서 자라 하나로 합쳐짐', 'dep', '1.5시간', { qLimit: 120 }],
    ['psd_ph', 'PHO', 'PMOS S/D Photo', 'PMOS 쪽만 열기', 'photo', '1시간'],
    STRIP('s6'),
    ['p_pre', 'CLN', 'Pre-Epi Clean', 'Q-time 시작', 'clean', '30분', { qStart: true }],
    ['p_epi', 'CVD', 'SiGe:B Epi Growth', 'PMOS S/D — 압축 응력', 'dep', '1.5시간', { qLimit: 120 }],
    ['sd_ann', 'DIF', 'S/D Activation Anneal', '밀리초 레이저 Anneal', 'dep', '20분'],
    ['cesl', 'CVD', 'CESL Dep', 'Contact Etch 정지막 SiN', 'dep', '40분'],
    ['ild0', 'CVD', 'ILD0 Dep', 'Gate 사이를 채우는 Oxide', 'dep', '1시간'],
    ['ild0_cmp', 'CMP', 'ILD0 CMP', 'Dummy Gate 윗면 노출', 'cmp', '1시간'],
    ['dp_rm', 'ETC', 'Dummy Poly Removal', 'Gate 자리에 빈 홈', 'etch', '40분'],
    ['dox_rm', 'CLN', 'Dummy Oxide Removal', '', 'clean', '30분'],
    ['ch_rel', 'ETC', 'Channel Release (SiGe Removal)', 'Gate 자리의 SiGe만 선택적으로 빼내 Si 시트를 공중에 띄운다 — Q-time 시작', 'etch', '40분', { qStart: true }],
    ['hk', 'CVD', 'High-k HfO₂ ALD', '떠 있는 시트를 위·아래·옆 모두 감싼다', 'dep', '1시간', { qLimit: 110 }],
    ['wfm', 'MET', 'Work Function Metal Dep', '시트 사이 좁은 틈까지 ALD로 채움', 'metal', '1시간'],
    ['wfm_ph', 'PHO', 'WFM Patterning Photo', 'NMOS/PMOS 일함수 금속 나누기', 'photo', '1시간'],
    ['wfm_etch', 'ETC', 'WFM Etch', '', 'etch', '30분'],
    STRIP('s7'),
    ['mg', 'MET', 'Gate Metal W Fill', '', 'metal', '1시간'],
    ['mg_cmp', 'CMP', 'Metal Gate CMP', 'Gate 높이 결정', 'cmp', '1시간'],
    ['g_rec', 'ETC', 'Gate Recess', 'SAC Cap 자리 만들기', 'etch', '30분'],
    ['sac', 'CVD', 'SAC Cap SiN Dep', '자기정렬 Contact용 Cap', 'dep', '40분'],
    ['sac_cmp', 'CMP', 'SAC CMP', '', 'cmp', '40분'],
    ['gcut_ph', 'EUV', 'Metal Gate Cut Photo (EUV)', 'RMG 뒤에 Gate를 자르는 CMG 방식', 'photo', '1.5시간'],
    ['gcut_etch', 'ETC', 'Metal Gate Cut Etch', '', 'etch', '40분'],
    ['gcut_fill', 'CVD', 'Gate Cut SiN Fill', '잘린 틈을 절연막으로 채움', 'dep', '40분'],
    ['ild1', 'CVD', 'ILD1 Dep', '', 'dep', '1시간'],
    ['tc_ph', 'EUV', 'Trench Contact Photo (EUV)', 'S/D에 닿는 Contact — EUV 단일 노광', 'photo', '1.5시간'],
    ['tc_ovl', 'MEA', 'Contact Overlay Measure', 'Gate와 정렬 확인', 'meas', '20분', { rwTo: 'tc_ph' }],
    ['tc_etch', 'ETC', 'Trench Contact Etch', 'SAC Cap 덕분에 Gate와 단락 없이 자기정렬', 'etch', '50분'],
    STRIP('s8'),
    ['tc_bar', 'MET', 'Ti/TiN Barrier', '실리사이드 + Barrier', 'metal', '40분'],
    ['tc_fill', 'MET', 'Cobalt Contact Fill', 'Co CVD', 'metal', '1시간'],
    ['tc_cmp', 'CMP', 'Contact CMP', '', 'cmp', '40분'],
    ['gc_ph', 'EUV', 'Gate Contact Photo (EUV)', '', 'photo', '1.5시간'],
    ['gc_etch', 'ETC', 'Gate Contact Etch', 'SAC Cap 관통', 'etch', '40분'],
    ['gc_fill', 'MET', 'Gate Contact W Fill', '', 'metal', '40분'],
    ['gc_cmp', 'CMP', 'Gate Contact CMP', '', 'cmp', '40분'],
    ['imd1', 'CVD', 'IMD1 Low-k Dep', '', 'dep', '1시간'],
    ['m1_ph', 'EUV', 'M1 Photo (EUV)', 'EUV 단일 노광 — LELE 두 번이 한 번으로 줄어든다', 'photo', '1.5시간'],
    ['m1_ovl', 'MEA', 'M1 Overlay Measure', 'Contact와 정렬 확인', 'meas', '20분', { rwTo: 'm1_ph' }],
    ['m1_etch', 'ETC', 'M1 Trench Etch', '', 'etch', '40분'],
    STRIP('s9'),
    ['m1_bar', 'MET', 'M1 Barrier·Seed', 'TaN/Ta + Cu Seed', 'metal', '40분'],
    ['m1_ecp', 'MET', 'M1 Cu Plating', '', 'metal', '1시간'],
    ['m1_cmp', 'CMP', 'M1 Cu CMP', 'Q-time 시작 — Cu Oxidation 전 Cap', 'cmp', '1시간', { qStart: true }],
    ['imd2', 'CVD', 'SiCN Cap + IMD2', '', 'dep', '1시간', { qLimit: 130 }],
    ['v1_ph', 'EUV', 'Via1 Photo (EUV)', '', 'photo', '1.5시간'],
    ['v1_etch', 'ETC', 'Via1 Etch', '', 'etch', '40분'],
    ['m2_ph', 'EUV', 'M2 Trench Photo (EUV)', '', 'photo', '1.5시간'],
    ['m2_etch', 'ETC', 'M2 Trench Etch', '듀얼 다마신', 'etch', '50분'],
    STRIP('s10'),
    ['m2_bar', 'MET', 'M2 Barrier·Seed', '', 'metal', '40분'],
    ['m2_ecp', 'MET', 'M2 Cu Plating', '', 'metal', '1시간'],
    ['m2_cmp', 'CMP', 'M2 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['defect', 'MEA', 'Defect Inspection', '광학 Defect 검사 — 샘플링', 'meas', '40분', { scrap: true, sample: 0.5 }],
    ['imd3', 'CVD', 'SiCN Cap + IMD3', '', 'dep', '1시간', { qLimit: 160 }],
    ['v2_ph', 'PHO', 'Via2 Photo', '', 'photo', '1.5시간'],
    ['v2_etch', 'ETC', 'Via2 Etch', '', 'etch', '40분'],
    ['m3_ph', 'PHO', 'M3 Trench Photo', '', 'photo', '1.5시간'],
    ['m3_etch', 'ETC', 'M3 Trench Etch', '', 'etch', '50분'],
    STRIP('s11'),
    ['m3_bar', 'MET', 'M3 Barrier·Seed', '', 'metal', '40분'],
    ['m3_ecp', 'MET', 'M3 Cu Plating', '', 'metal', '1시간'],
    ['m3_cmp', 'CMP', 'M3 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['pass', 'CVD', 'Passivation Dep', 'SiN/Oxide 패시베이션', 'dep', '1시간', { qLimit: 150 }],
    ['pad_ph', 'PHO', 'Pad Open Photo', '', 'photo', '1시간'],
    ['pad_etch', 'ETC', 'Pad Etch', '', 'etch', '40분'],
    ['final_clean', 'CLN', 'Final Clean', '', 'clean', '30분'],
    ['wat', 'MEA', 'WAT', '스크라이브 라인 테스트 패턴 — Fab Out 판정', 'meas', '2시간']
  ];

  // ---- 28nm 평면 CMOS (Poly/SiON): 짧고 단순한 Route, Photo는 모두 ArF·KrF, EUV 없음 ----
  const RP = [
    ['clean0', 'CLN', 'Initial Clean', 'RCA SC1/SC2', 'clean', '40분'],
    ['padox', 'DIF', 'Pad Oxidation', '얇은 SiO₂ — 질화막 응력 완충', 'ox', '3시간'],
    ['hm', 'DIF', 'Pad Nitride Dep (LPCVD)', 'STI Etch·CMP 정지막', 'dep', '4시간'],
    ['sti_ph', 'PHO', 'STI Photo', 'Active 영역 정의 (ArF 건식)', 'photo', '1시간'],
    ['sti_cd', 'MEA', 'STI CD Measure', 'CD-SEM', 'meas', '20분', { rwTo: 'sti_ph' }],
    ['sti_etch', 'ETC', 'STI Etch', '실리콘에 약 300nm 깊이 Trench', 'etch', '1시간'],
    STRIP('s1'),
    ['liner', 'DIF', 'Liner Oxidation', 'Trench 모서리를 둥글게', 'ox', '2시간'],
    ['sti_fill', 'CVD', 'HDP Oxide Gap Fill', '고밀도 플라즈마 CVD로 Trench를 채움', 'dep', '1시간'],
    ['sti_cmp', 'CMP', 'STI CMP', 'Pad Nitride에서 멈추는 Polish', 'cmp', '1시간'],
    ['hm_rm', 'CLN', 'Pad Nitride Strip', '뜨거운 인산(H₃PO₄)으로 SiN 제거', 'clean', '1시간'],
    ['nw_ph', 'PHO', 'N-well Photo', 'PMOS 영역만 열기 (KrF)', 'photo', '1시간'],
    ['nw_imp', 'IMP', 'N-well Implant', '인(P) + Vt 조정 주입', 'dep', '40분'],
    STRIP('s2'),
    ['pw_ph', 'PHO', 'P-well Photo', 'NMOS 영역만 열기 (KrF)', 'photo', '1시간'],
    ['pw_imp', 'IMP', 'P-well Implant', '붕소(B) + Vt 조정 주입', 'dep', '40분'],
    STRIP('s3'),
    ['well_ann', 'DIF', 'Well Anneal', '도펀트 활성화', 'ox', '1시간'],
    ['pg_clean', 'CLN', 'Pre-Gate Clean', 'Q-time 시작', 'clean', '40분', { qStart: true }],
    ['gox', 'DIF', 'Gate Oxidation (SiON)', '약 1.5nm 산화 + 플라즈마 질화', 'ox', '2시간', { qLimit: 140 }],
    ['poly', 'DIF', 'Gate Poly Dep', 'LPCVD 폴리실리콘 — 이 Poly가 그대로 Gate가 된다', 'dep', '4시간'],
    ['g_ph', 'PHO', 'Gate Photo', 'ArF 액침 — 가장 엄격한 Layer (Gate 길이 약 30nm)', 'photo', '1.5시간'],
    ['g_cd', 'MEA', 'Gate CD-SEM', 'Gate CD 측정', 'meas', '30분', { rwTo: 'g_ph' }],
    ['g_etch', 'ETC', 'Gate Poly Etch', 'Gate Oxide에서 멈추는 Poly Etch', 'etch', '50분'],
    STRIP('s4'),
    ['nldd_ph', 'PHO', 'NLDD Photo', 'NMOS만 열기 (KrF)', 'photo', '1시간'],
    ['nldd_imp', 'IMP', 'NLDD Implant', '비소(As) 저에너지 — 얕은 S/D 연장부', 'dep', '40분'],
    STRIP('s5'),
    ['pldd_ph', 'PHO', 'PLDD Photo', 'PMOS만 열기 (KrF)', 'photo', '1시간'],
    ['pldd_imp', 'IMP', 'PLDD Implant', 'BF₂ 저에너지', 'dep', '40분'],
    STRIP('s6'),
    ['sp_dep', 'CVD', 'Spacer Dep', 'Oxide/SiN 이중 Spacer', 'dep', '1시간'],
    ['sp_etch', 'ETC', 'Spacer Etch', '옆벽만 남김 — 깊은 S/D를 Gate에서 떼어 놓는다', 'etch', '40분'],
    ['nsd_ph', 'PHO', 'N+ S/D Photo', 'NMOS만 열기 (KrF)', 'photo', '1시간'],
    ['nsd_imp', 'IMP', 'N+ S/D Implant', '비소(As) 고농도', 'dep', '40분'],
    STRIP('s7'),
    ['psd_ph', 'PHO', 'P+ S/D Photo', 'PMOS만 열기 (KrF)', 'photo', '1시간'],
    ['psd_imp', 'IMP', 'P+ S/D Implant', '붕소(B) 고농도', 'dep', '40분'],
    STRIP('s8'),
    ['sd_ann', 'DIF', 'S/D Spike Anneal', '1050°C 내외, 1초 미만', 'dep', '20분'],
    ['sal_pre', 'CLN', 'Pre-Silicide Clean', 'Native Oxide 제거 — Q-time 시작', 'clean', '30분', { qStart: true }],
    ['sal_dep', 'MET', 'NiPt Dep', '실리사이드용 금속 스퍼터', 'metal', '40분', { qLimit: 120 }],
    ['sal_ann', 'DIF', 'Silicide Anneal', 'Si와 반응한 곳만 NiSi가 된다 (자기정렬)', 'ox', '20분'],
    ['sal_strip', 'CLN', 'Unreacted Metal Strip', '반응하지 않은 금속만 녹여 냄', 'clean', '30분'],
    ['cesl', 'CVD', 'CESL Dep', '응력 SiN — 채널에 변형을 준다', 'dep', '40분'],
    ['ild0', 'CVD', 'ILD0 Dep', 'BPSG/HARP Oxide', 'dep', '1시간'],
    ['ild0_cmp', 'CMP', 'ILD0 CMP', '평탄화', 'cmp', '1시간'],
    ['ct_ph', 'PHO', 'Contact Photo', 'S/D와 Gate에 닿는 구멍', 'photo', '1.5시간'],
    ['ct_ovl', 'MEA', 'Contact Overlay Measure', 'Gate와 정렬 확인', 'meas', '20분', { rwTo: 'ct_ph' }],
    ['ct_etch', 'ETC', 'Contact Etch', 'CESL에서 한 번 멈췄다 뚫음', 'etch', '50분'],
    STRIP('s9'),
    ['ct_bar', 'MET', 'Ti/TiN Barrier', '', 'metal', '40분'],
    ['ct_fill', 'MET', 'W Contact Fill', 'WF₆ CVD', 'metal', '1시간'],
    ['ct_cmp', 'CMP', 'W CMP', '', 'cmp', '40분'],
    ['imd1', 'CVD', 'IMD1 Low-k Dep', '', 'dep', '1시간'],
    ['m1_ph', 'PHO', 'M1 Photo', 'ArF 액침 단일 노광 — 28nm는 아직 한 번에 찍힌다', 'photo', '1.5시간'],
    ['m1_etch', 'ETC', 'M1 Trench Etch', '', 'etch', '40분'],
    STRIP('s10'),
    ['m1_bar', 'MET', 'M1 Barrier·Seed', 'TaN/Ta + Cu Seed', 'metal', '40분'],
    ['m1_ecp', 'MET', 'M1 Cu Plating', '', 'metal', '1시간'],
    ['m1_cmp', 'CMP', 'M1 Cu CMP', 'Q-time 시작', 'cmp', '1시간', { qStart: true }],
    ['imd2', 'CVD', 'SiCN Cap + IMD2', '', 'dep', '1시간', { qLimit: 130 }],
    ['v1_ph', 'PHO', 'Via1 Photo', '', 'photo', '1.5시간'],
    ['v1_etch', 'ETC', 'Via1 Etch', '', 'etch', '40분'],
    ['m2_ph', 'PHO', 'M2 Trench Photo', '', 'photo', '1.5시간'],
    ['m2_etch', 'ETC', 'M2 Trench Etch', '듀얼 다마신', 'etch', '50분'],
    STRIP('s11'),
    ['m2_bar', 'MET', 'M2 Barrier·Seed', '', 'metal', '40분'],
    ['m2_ecp', 'MET', 'M2 Cu Plating', '', 'metal', '1시간'],
    ['m2_cmp', 'CMP', 'M2 Cu CMP', '', 'cmp', '1시간'],
    ['defect', 'MEA', 'Defect Inspection', '광학 Defect 검사 — 샘플링', 'meas', '40분', { scrap: true, sample: 0.5 }],
    ['pass', 'CVD', 'Passivation Dep', 'SiN/Oxide 패시베이션', 'dep', '1시간'],
    ['pad_ph', 'PHO', 'Pad Open Photo', '', 'photo', '1시간'],
    ['pad_etch', 'ETC', 'Pad Etch', '', 'etch', '40분'],
    ['final_clean', 'CLN', 'Final Clean', '', 'clean', '30분'],
    ['wat', 'MEA', 'WAT', '스크라이브 라인 테스트 패턴 — Fab Out 판정', 'meas', '2시간']
  ];

  // ---- 공정 기술(Route) 목록: Lot마다 제품에 따라 하나를 따른다 ----
  function build(tech, rows) {
    const g = k => (tech === 'finfet' ? k : tech + '.' + k);
    const route = rows.map((r, i) => {
      const o = r[6] || {};
      return { no: i + 1, tech, raw: r[0], key: g(r[0]), group: r[1], name: r[2], detail: r[3], cat: r[4], real: r[5], ...o, ...(o.rwTo ? { rwTo: g(o.rwTo) } : {}) };
    });
    const no = {}; route.forEach(s => (no[s.raw] = s.no));
    return { route, no, g };
  }
  F.TECHS = {
    finfet: { name: 'FinFET 5nm', short: 'FinFET', color: '#2F6FB0', desc: 'Fin을 Gate가 세 면에서 감싼다. SADP·LELE 멀티 패터닝과 EUV 4장.', ...build('finfet', R) },
    gaa: { name: 'GAA 3nm', short: 'GAA', color: '#8A3FA0', desc: '나노시트 3장을 Gate가 네 면 모두 감싼다. Inner Spacer와 채널 해방, EUV 7장.', ...build('gaa', RG) },
    planar: { name: 'Planar 28nm', short: 'Planar', color: '#5E7F3A', desc: '평평한 채널 위에 Poly/SiON Gate. LDD·Spacer·실리사이드, EUV 없이 ArF·KrF만.', ...build('planar', RP) }
  };
  F.TECH_ORDER = ['finfet', 'gaa', 'planar'];
  F.ROUTE = F.TECHS.finfet.route;
  F.STEP_NO = F.TECHS.finfet.no;
  F.ALL_STEPS = F.TECH_ORDER.flatMap(t => F.TECHS[t].route);
  F.techOf = x => (typeof x === 'string' ? x : (x && x.tech) || (x && x.route && x.route[0] && x.route[0].tech) || 'finfet');
  F.routeOf = x => F.TECHS[F.techOf(x)].route;
  // Reticle 이름: 노드를 앞에 붙인다 (5N-G_PH, 3N-G_PH, 28-G_PH)
  F.retName = k => 'R-' + (k.startsWith('gaa.') ? '3N-' + k.slice(4) : k.startsWith('planar.') ? '28-' + k.slice(7) : '5N-' + k).toUpperCase();

  // ---------- 공정 제어(APC) 정의 ----------
  // R2R 컨트롤러: 출력 y = c(장비별 숨은 오프셋, 드리프트) + b·u(조작 변수) + 피드포워드 + 잡음
  // meas: 'MEA' = 다음 Metrology Step에서 실측, 'VM' = 공정 직후 Virtual Metrology로 추정
  F.CTL = {
    'FIN-CD': { name: 'Fin Mandrel CD', knob: '노광량', ku: 'mJ/cm²', u0: 30, b: -1.1, target: 32, out: 'Mandrel CD', ou: 'nm', sigma: 0.4, drift: 0.2, spec: 1.6, meas: 'MEA', urange: 4, exc: 0.05 },
    'FIN-H': { name: 'Fin Etch 깊이', knob: 'Etch 시간', ku: 's', u0: 68, b: 1.6, target: 110, out: 'Fin 깊이', ou: 'nm', sigma: 1.2, drift: 0.6, spec: 5, meas: 'VM', urange: 10, exc: 0.03 },
    'STI-THK': { name: 'FCVD 갭필 두께', knob: 'Dep 시간', ku: 's', u0: 60, b: 6, target: 400, out: 'Oxide 두께', ou: 'nm', sigma: 3, drift: 1.5, spec: 14, meas: 'VM', urange: 10, exc: 0.03 },
    'STI-CMP': { name: 'STI CMP 잔막', knob: 'Polish 시간', ku: 's', u0: 80, b: -2.5, target: 150, out: 'Polish 후 두께', ou: 'nm', sigma: 2.5, drift: 1.2, spec: 11, meas: 'VM', urange: 20, exc: 0.03, ff: { from: 'STI-THK', k: 1, nom: 400 } },
    'FIN-REV': { name: 'Fin 노출 높이', knob: 'Recess 시간', ku: 's', u0: 40, b: 1.2, target: 48, out: '노출 Fin 높이', ou: 'nm', sigma: 0.6, drift: 0.3, spec: 2.5, meas: 'VM', urange: 8, exc: 0.03, ff: { from: 'STI-CMP', k: -0.3, nom: 150 } },
    'G-CD': { name: 'Gate Mandrel CD', knob: '노광량', ku: 'mJ/cm²', u0: 29, b: -1.2, target: 40, out: 'Mandrel CD', ou: 'nm', sigma: 0.4, drift: 0.2, spec: 1.6, meas: 'MEA', urange: 4, exc: 0.05 },
    'G-ECD': { name: 'Gate 길이 (Etch)', knob: '오버에치 시간', ku: 's', u0: 16, b: -0.25, target: 18, out: 'Gate 길이 Lg', ou: 'nm', sigma: 0.3, drift: 0.12, spec: 1.2, meas: 'VM', urange: 8, exc: 0.03, ff: { from: 'G-CD', k: 0.5, nom: 40 } },
    'HK': { name: '하이-k 두께', knob: 'ALD 사이클', ku: '회', u0: 20, b: 0.09, target: 1.8, out: 'HfO₂ 두께', ou: 'nm', sigma: 0.03, drift: 0.015, spec: 0.13, meas: 'VM', urange: 4, exc: 0.03 },
    'MG-CMP': { name: 'Metal Gate 높이', knob: 'Polish 시간', ku: 's', u0: 50, b: -0.8, target: 40, out: 'Gate 높이', ou: 'nm', sigma: 0.8, drift: 0.4, spec: 3.5, meas: 'VM', urange: 12, exc: 0.03 },
    'CT-OVL': { name: 'Contact Overlay (EUV)', knob: '정렬 보정', ku: 'nm', u0: 0, b: -1, target: 0, out: 'Overlay X', ou: 'nm', sigma: 0.9, drift: 0.45, spec: 3.5, meas: 'MEA', urange: 15, exc: 0.05 },
    'M1-OVL': { name: 'M1 LELE Overlay', knob: 'B 노광 정렬 보정', ku: 'nm', u0: 0, b: -1, target: 0, out: 'A-B Overlay', ou: 'nm', sigma: 1.0, drift: 0.5, spec: 4, meas: 'MEA', urange: 15, exc: 0.05 },
    'CU-CMP': { name: 'M1 Cu CMP', knob: '오버폴리시', ku: 's', u0: 25, b: -0.6, target: 60, out: 'Cu 두께', ou: 'nm', sigma: 1.0, drift: 0.5, spec: 4.5, meas: 'VM', urange: 10, exc: 0.03 },
    'V1-OVL': { name: 'Via1 Overlay (EUV)', knob: '정렬 보정', ku: 'nm', u0: 0, b: -1, target: 0, out: 'Overlay X', ou: 'nm', sigma: 1.0, drift: 0.5, spec: 4, meas: 'MEA', urange: 15, exc: 0.05 }
  };
  // Metrology 전용 (SPC만)
  Object.assign(F.CTL, {
    'GAA-GCD': { name: 'GAA Gate CD (EUV)', knob: 'EUV 도즈', ku: 'mJ/cm²', u0: 42, b: -0.9, target: 16, out: 'Gate CD', ou: 'nm', sigma: 0.35, drift: 0.18, spec: 1.4, meas: 'MEA', urange: 4, exc: 0.05 },
    'GAA-ISR': { name: 'Inner Spacer Recess 깊이', knob: 'Recess 시간', ku: 's', u0: 30, b: 0.2, target: 6, out: 'SiGe Recess 깊이', ou: 'nm', sigma: 0.25, drift: 0.12, spec: 1.0, meas: 'VM', urange: 8, exc: 0.03 },
    'P28-GCD': { name: '28nm Gate CD', knob: '노광량', ku: 'mJ/cm²', u0: 31, b: -1.3, target: 30, out: 'Gate CD', ou: 'nm', sigma: 0.5, drift: 0.25, spec: 2.0, meas: 'MEA', urange: 4, exc: 0.05 }
  });
  F.SPCDEF = {
    'DEFECT': { name: 'Defect 수', out: 'Defect 수', ou: '개/Wafer', target: 6, ucl: 16, lcl: 0, type: 'c' },
    'WAT-VTH': { name: 'NMOS Vth (WAT)', out: 'Vth', ou: 'V', target: 0.30, spec: 0.02, type: 'wat' }
  };
  // 공정 기술별: R2R 대상 Step, 계측 Step, Batch Step, Scanner 지정
  // R2R 컨트롤러는 공정 기술마다 따로 둔다 (실제로도 제품·Layer별 thread로 나눈다)
  const PER_TECH = {
    finfet: {
      ctl: { fin_ph: 'FIN-CD', fin_etch: 'FIN-H', sti_fill: 'STI-THK', sti_cmp: 'STI-CMP', fin_rev: 'FIN-REV', g_ph: 'G-CD', g_etch: 'G-ECD', hk: 'HK', mg_cmp: 'MG-CMP', tc_ph: 'CT-OVL', m1b_ph: 'M1-OVL', m1_cmp: 'CU-CMP', v1_ph: 'V1-OVL' },
      meas: { fin_cd: 'FIN-CD', g_cd: 'G-CD', tc_ovl: 'CT-OVL', m1_ovl: 'M1-OVL', v1_ovl: 'V1-OVL', defect: 'DEFECT', wat: 'WAT-VTH' },
      batch: ['padox', 'sti_anneal', 'dox', 'dpoly'],
      dedicate: { g_ph: 'fin_ph', m1b_ph: 'm1a_ph', tc_ph: 'gcut_ph', gc_ph: 'tc_ph', v1_ph: 'tc_ph' }
    },
    gaa: {
      ctl: { g_ph: 'GAA-GCD', is_rec: 'GAA-ISR' },
      meas: { g_cd: 'GAA-GCD', defect: 'DEFECT', wat: 'WAT-VTH' },
      batch: ['sti_anneal', 'dox', 'dpoly'],
      dedicate: { tc_ph: 'g_ph', gc_ph: 'tc_ph', m1_ph: 'tc_ph', v1_ph: 'm1_ph' }
    },
    planar: {
      ctl: { g_ph: 'P28-GCD' },
      meas: { g_cd: 'P28-GCD', defect: 'DEFECT', wat: 'WAT-VTH' },
      batch: ['padox', 'hm', 'gox', 'poly'],
      dedicate: { ct_ph: 'g_ph', m1_ph: 'ct_ph' }
    }
  };
  F.TECH_ORDER.forEach(t => {
    const T = F.TECHS[t], P = PER_TECH[t];
    T.route.forEach(s => {
      if (P.ctl[s.raw]) s.ctl = P.ctl[s.raw];
      if (P.meas[s.raw]) s.measures = P.meas[s.raw];
      if (P.batch.includes(s.raw)) s.batch = true;
      if (P.dedicate[s.raw]) s.dedicate = T.g(P.dedicate[s.raw]);
    });
  });

  // FDC 센서 (그룹별 대표 변수) — tol: 경고 한계 폭, 알람은 1.6배
  F.SENSORS = {
    DIF: { name: '히터 존3 온도', unit: '°C', nom: 950, tol: 3, noise: 0.6 },
    CLN: { name: '약액 온도', unit: '°C', nom: 65, tol: 1.2, noise: 0.25 },
    PHO: { name: '레벨링 포커스 오차', unit: 'nm', nom: 0, tol: 18, noise: 4 },
    EUV: { name: '광원 도즈 안정도', unit: '%', nom: 0, tol: 0.8, noise: 0.15 },
    ETC: { name: 'RF 반사 전력', unit: 'W', nom: 12, tol: 6, noise: 1.2 },
    IMP: { name: '빔 전류', unit: 'mA', nom: 5, tol: 0.35, noise: 0.07 },
    SRT: { name: '그리퍼 진공압', unit: 'kPa', nom: -80, tol: 4, noise: 0.8 },
    CVD: { name: 'Chamber 압력', unit: 'Torr', nom: 2.0, tol: 0.12, noise: 0.025 },
    MET: { name: '타깃 DC 전압', unit: 'V', nom: 520, tol: 14, noise: 3 },
    CMP: { name: '헤드 모터 전류', unit: 'A', nom: 8, tol: 0.6, noise: 0.12 },
    MEA: { name: '스테이지 진동', unit: 'nm', nom: 2, tol: 1.5, noise: 0.3 }
  };
  F.FAULTS = {
    DIF: ['히터 존 편차', '열전대 열화'], CLN: ['약액 농도 저하', '필터 차압 상승'],
    PHO: ['레벨링 센서 오염', '렌즈 가열 보정 이탈'], EUV: ['콜렉터 미러 오염', '주석 액적 발생기 불안정'],
    ETC: ['RF 매칭 네트워크 이상', 'Chamber 압력 헌팅', '후면 He 누설'],
    IMP: ['빔 전류 불안정', '플러드건 이상'], SRT: ['그리퍼 진공 누설', '매핑 센서 오류'], CVD: ['샤워헤드 막힘', 'MFC 유량 드리프트'],
    MET: ['타깃 수명 말기', 'Plating액 첨가제 고갈'], CMP: ['패드 글레이징', '슬러리 유량 저하'], MEA: ['스테이지 진동', '광원 세기 저하']
  };
  // PM 주기 (Wafer 수)
  F.PM_WAFERS = { DIF: 2700, CLN: 2100, PHO: 2400, EUV: 1800, ETC: 1500, IMP: 2100, SRT: 9000, CVD: 1650, MET: 1800, CMP: 1350, MEA: 3600 };

  // 제품 → 공정 기술. w = 투입 비중
  F.PRODUCT_LIST = [
    { name: 'LGC-5A', tech: 'finfet', w: 3 }, { name: 'AP-5X', tech: 'finfet', w: 2 },
    { name: 'AP-3G', tech: 'gaa', w: 2 }, { name: 'HPC-3G', tech: 'gaa', w: 1 },
    { name: 'PMIC-28', tech: 'planar', w: 2 }, { name: 'DDI-28', tech: 'planar', w: 1 }
  ];
  F.PRODUCTS = F.PRODUCT_LIST.flatMap(p => Array(p.w).fill(p.name));
  F.productTech = name => (F.PRODUCT_LIST.find(p => p.name === name) || { tech: 'finfet' }).tech;
})(window.FAB);
