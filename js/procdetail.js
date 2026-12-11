/* 공정 상세: Step을 누르면 장비 안에서 일어나는 세부 단계, 대표 조건, 미니 애니메이션, 제어 정보, 실시간 진행을 보여준다.
   조건 값은 교과서·공개 문헌 수준의 대표값이며 실제 양산 Recipe가 아니다. */
(function (F) {
  const S = F.S, L = F.L, G = F.GROUPS, CATS = F.CATS;
  const $ = id => document.getElementById(id);
  const FONT = '"IBM Plex Sans KR", "Malgun Gothic", sans-serif';

  // 세부 단계: [이름, 장비 모듈, 대표 조건, 설명, 애니메이션, 시간 비중]
  const X = (name, module, cond, desc, anim, w) => ({ name, module, cond, desc: desc || '', anim, w: w || 1 });

  // ---------------- 템플릿 ----------------
  const T = {};
  T.photo = p => {
    const euv = p.litho === 'EUV', krf = p.litho === 'KrF';
    const a = [];
    if (euv) {
      a.push(X('하부막 코팅', 'Track 코터', '유기 하부막 약 10nm, 베이크 200°C 내외', 'PR 접착을 돕고, 노광 때 생기는 이차전자를 흡수한다.', 'coatThin'));
      a.push(X('EUV PR 코팅', 'Track 코터', `${p.resist || '화학증폭형 또는 금속산화물 레지스트'}, 두께 ${p.thk || '25~40nm'}`, 'EUV 패턴은 매우 가늘어 PR이 두꺼우면 무너진다. 그래서 막이 얇다.', 'coat'));
    } else {
      a.push(X('HMDS 프라임', 'Track 어드히전 유닛', 'HMDS 증기, 90~110°C, 30~60초', '표면을 소수성으로 바꿔 PR이 잘 붙게 한다.', 'vapor', 0.7));
      if (!krf) a.push(X('반사방지막(BARC) 코팅', 'Track 코터', '스핀 1500~2500rpm, 약 80nm, 베이크 200°C', '아래 막에서 반사된 빛이 정재파를 만들어 패턴 옆면이 울퉁불퉁해지는 것을 막는다.', 'coatThin'));
      a.push(X('PR 스핀 코팅', 'Track 코터', `${p.resist || (krf ? 'KrF 레지스트' : 'ArF 화학증폭 레지스트')}, 두께 ${p.thk || (krf ? '0.5~1µm' : '80~100nm')}`, 'Wafer 가운데 떨어뜨린 감광액을 고속 회전으로 얇고 균일하게 편다.', 'coat'));
    }
    a.push(X('소프트 베이크', 'Track 핫플레이트', '90~110°C, 60초', '용매를 날려 막을 굳힌다.', 'bake', 0.8));
    if (euv) a.push(X('진공 Load Lock 진입', 'Scanner Load Lock', '대기압 → 고진공', 'EUV 빛은 공기에 흡수되므로 Wafer 스테이지와 광학계 전체가 진공 안에 있다.', 'pump', 0.8));
    a.push(X('정렬·레벨링', 'Scanner Wafer 스테이지', '얼라인 마크 측정, Wafer 높이 맵', '앞 Layer와 위치를 맞추고 초점 면을 잡는다. R2R 정렬 보정값이 여기 들어간다.', 'align'));
    if (euv) a.push(X('EUV 노광 (Step & Scan)', '반사 광학계·반사형 Reticle', `13.5nm, NA 0.33, 도즈 약 ${p.dose || 40} mJ/cm²`, '주석 액적에 레이저를 쏘아 만든 플라즈마의 빛을 다층 거울로 모아 반사형 Reticle의 패턴을 1/4로 줄여 찍는다. 한 번의 노광으로 멀티 패터닝 여러 단계를 대신한다.', 'expose', 2.2));
    else if (krf) a.push(X('노광 (Step & Scan)', 'Scanner 투영 렌즈', `248nm KrF, NA 약 0.8, 도즈 약 ${p.dose || 25} mJ/cm²`, '크고 덜 정밀한 Layer(Well·주입 마스크 등)는 값싼 KrF로 찍는다.', 'expose', 1.8));
    else a.push(X('노광 (Step & Scan)', 'Scanner 투영 렌즈 + 액침 후드', `193nm ArF 액침(렌즈와 Wafer 사이 물), NA 1.35, 도즈 약 ${p.dose || 30} mJ/cm²`, 'Reticle 패턴을 1/4로 줄여 샷 단위로 찍는다. 물의 굴절률 덕분에 더 작은 패턴을 만든다. R2R이 노광량을 조정한다.', 'expose', 2));
    a.push(X('노광 후 베이크 (PEB)', 'Track 핫플레이트', '100~120°C, 60초', '노광으로 생긴 산이 퍼지며 반응해 노광된 곳과 안 된 곳의 차이가 커진다.', 'bake', 0.8));
    a.push(X('현상', 'Track 디벨로퍼', 'TMAH 2.38%, 퍼들 30~60초', '노광된 부분(포지티브 톤)이 녹아 패턴이 드러난다.', 'develop'));
    a.push(X('린스·스핀 건조', 'Track 디벨로퍼', 'DI 린스 후 고속 회전 건조', '', 'rinse', 0.6));
    a.push(X('Track 내 검사', 'Track 매크로 검사 유닛', '광학 매크로 검사', '코팅·현상 불량을 바로 걸러낸 뒤 FOUP으로 돌려보낸다.', 'measure', 0.5));
    return a;
  };
  T.etch = p => [
    X('Load Lock 배기', '클러스터 툴 Load Lock', '대기압 → 약 10⁻³ Torr', '', 'pump', 0.5),
    X('Chamber 이송·정전척 고정', '트랜스퍼 로봇 → 정전척(ESC)', '정전척 전압 인가, Wafer 뒷면 He 냉각 약 10 Torr', 'Wafer 온도를 고르게 잡는다. FDC가 He 압력·누설을 감시한다.', 'move', 0.5),
    X('가스 안정화', '공정 Chamber', `${p.gas}, ${p.pressure || '5~30 mTorr'}`, '유량과 압력을 목표값에 맞춘다.', 'gas', 0.5),
    X('플라즈마 점화', '소스·바이어스 RF', '소스 RF로 플라즈마 밀도, 바이어스 RF로 이온 에너지 조절', '이온과 라디칼이 생긴다. 반사 전력이 크면 RF 매칭 이상이다(FDC 감시 항목).', 'plasma', 0.5),
    X('메인 Etch', '공정 Chamber', `${p.film}${p.iso ? ' — 등방성' : ' — 이방성(수직)'}`, p.desc || '이온이 위에서 아래로 때리고 라디칼이 반응해, 마스크가 없는 곳만 깎인다.', p.iso ? 'isoetch' : 'etch', 2.2),
    X('종료점 검출', '광학 발광 분광(OES)', p.endpoint || '아래 막이 드러날 때 특정 파장 세기 변화', '깎던 막이 다 없어지면 플라즈마 빛의 색이 바뀐다. 이 신호로 메인 Etch를 끝낸다.', 'endpoint', 0.6),
    X('오버에치', '공정 Chamber', `${p.stop || '아래 막'}에 대해 높은 선택비 조건`, 'Wafer 어디서나 잔막이 남지 않도록 조금 더 깎는다. R2R이 이 시간을 Lot마다 조정한다.', 'etch2', 0.8),
    X('퍼지·정전척 해제', '공정 Chamber', 'N₂ 퍼지, 정전척 전압 해제', '', 'purge', 0.4),
    X('대기압 복귀', 'Load Lock', '벤트 후 FOUP으로', '', 'move', 0.4)
  ];
  T.strip = () => [
    X('Ashing', '다운스트림 플라즈마 Asher', 'O₂ (+N₂/H₂) 플라즈마, 200~280°C', '산소 라디칼이 PR(탄화수소)을 태워 CO₂·H₂O로 날린다.', 'ash', 1.5),
    X('폴리머 제거', '습식 스테이션', '희석 유기/불소계 약액 또는 SPM(H₂SO₄+H₂O₂) 120°C', 'Etch 때 옆벽에 붙은 폴리머와 남은 PR 찌꺼기를 녹인다.', 'wet'),
    X('SC1 Clean', '습식 스테이션', 'NH₄OH : H₂O₂ : H₂O = 1:1:5~50, 25~65°C', '파티클과 유기물을 들어낸다.', 'wet'),
    X('DI 린스', '린스 배스', '초순수 오버플로', '', 'rinse', 0.6),
    X('건조', 'IPA·마랑고니 건조', 'IPA 증기', '물자국(워터마크) 없이 말린다.', 'dry', 0.6)
  ];
  T.clean = p => (p.kind === 'rca' ? [
    X('SC1 (APM)', '습식 배스 1', 'NH₄OH : H₂O₂ : H₂O = 1:1:5, 65~75°C, 10분', '표면을 살짝 Oxidation·Etch하며 파티클과 유기물을 들어낸다.', 'wet'),
    X('DI 린스', '린스 배스', '초순수 오버플로', '', 'rinse', 0.6),
    X('SC2 (HPM)', '습식 배스 2', 'HCl : H₂O₂ : H₂O = 1:1:6, 65~75°C', '금속 오염(Fe, Cu 등)을 녹여낸다.', 'wet'),
    X('DI 린스', '린스 배스', '', '', 'rinse', 0.6),
    X('희석 HF', '습식 배스 3', 'HF : H₂O = 1:100, 수십 초', 'Native Oxide를 벗겨 깨끗한 실리콘 면을 만든다.', 'wet', 0.7),
    X('건조', 'IPA 건조', '', '', 'dry', 0.6)
  ] : p.kind === 'pre' ? [
    X('희석 HF', '싱글 Wafer Clean기', 'HF : H₂O = 1:100~1:500', p.desc || 'Native Oxide와 오염을 벗긴다. 이 순간부터 다음 공정까지 Q-time이 흐른다.', 'wet'),
    X('SC1 저온', '싱글 Wafer Clean기', '희석 APM, 상온', '파티클 제거', 'wet', 0.7),
    X('DI 린스', '싱글 Wafer Clean기', '', '', 'rinse', 0.5),
    X('스핀 건조', '싱글 Wafer Clean기', 'N₂ 블로우 + 고속 회전', '', 'dry', 0.5),
    X('Q-time 시작', '생산실행', `다음 공정까지 제한 시간`, '표면이 공기에 닿아 있는 동안 Native Oxide가 다시 자라므로, 제한 시간 안에 다음 장비에 넣어야 한다.', 'clock', 0.4)
  ] : p.kind === 'hf' ? [
    X('희석 HF Etch', '싱글 Wafer Clean기', p.cond || 'HF : H₂O = 1:100', p.desc || '', 'wet', 1.2),
    X('DI 린스', '', '', '', 'rinse', 0.5),
    X('스핀 건조', '', '', '', 'dry', 0.5)
  ] : p.kind === 'final' ? [
    X('브러시 스크러빙', '스크러버', 'PVA 브러시 + 희석 NH₄OH', '패드 오픈 후 남은 파티클 제거', 'brush'),
    X('메가소닉 린스', '스크러버', 'MHz 초음파 + DI', '', 'rinse', 0.7),
    X('스핀 건조', '스크러버', '', '', 'dry', 0.6)
  ] : [
    X('희석 HF', '습식 스테이션', 'HF 1:100', 'Etch 후 Oxide·폴리머 제거', 'wet'),
    X('SC1', '습식 스테이션', '희석 APM', '파티클 제거', 'wet'),
    X('DI 린스', '', '', '', 'rinse', 0.6),
    X('건조', 'IPA 건조', '', '', 'dry', 0.6)
  ]);
  T.furnace = p => [
    X('보트 장입', 'Furnace 로딩 영역', 'N₂ 분위기, 한 Batch 100~150장', 'Wafer를 석영 보트에 층층이 싣는다. 이 Fab의 Batch Furnace는 최대 4 Lot(100장)을 함께 싣는다.', 'load'),
    X('보트 상승·승온', '수직 Furnace 히터', `분당 5~10°C로 ${p.temp || '목표 온도'}까지`, '갑자기 데우면 Wafer가 휘거나 Defect가 생긴다.', 'heat'),
    X('온도 안정화', '5존 히터', '존별 ±0.5°C', 'FDC가 히터 존 온도를 감시한다.', 'heat', 0.6),
    X(p.proc || '공정', '석영 튜브', p.cond, p.desc || '', p.anim || 'furnace', 3),
    X('냉각', 'Furnace', '분당 3~5°C로 하강', '', 'cool'),
    X('보트 하강·언로드', 'Furnace 로딩 영역', 'N₂ 퍼지', '', 'load', 0.7)
  ];
  T.rta = p => [
    X('Wafer 로드', 'RTA Chamber', 'N₂ 분위기', '한 장씩 처리하는 램프 가열 장비', 'move', 0.5),
    X('예열', '할로겐 램프', '수백 °C에서 대기', '', 'heat', 0.6),
    X('급속 승온', '할로겐 램프 어레이', '초당 100~250°C', '도펀트가 퍼지기 전에 빨리 데운다.', 'heat'),
    X(p.proc || '스파이크 Anneal', '램프 + 고온계', p.cond || '1000~1050°C, 정점에서 1초 미만', p.desc || '도펀트를 결정 격자 자리로 넣어 전기적으로 활성화하고, 주입 손상을 회복한다.', 'anneal', 1.6),
    X('급속 냉각', 'RTA Chamber', '램프 끔, 가스 냉각', '', 'cool'),
    X('언로드', '', '', '', 'move', 0.5)
  ];
  T.cvd = p => [
    X('Load Lock·Chamber 이송', '클러스터 툴', '진공 이송', '', 'move', 0.5),
    X('가열·안정화', '서셉터 히터', p.temp || '300~400°C', '', 'heat', 0.6),
    X('전구체 유입', '샤워헤드', p.gas, '가스가 샤워헤드 구멍으로 고르게 퍼진다. 막히면 두께가 불균일해진다(FDC 항목).', 'gas', 0.7),
    X(p.proc || 'Dep', p.plasma ? 'RF 플라즈마 (PECVD)' : '열 CVD', p.cond || '', p.desc || '', 'dep', 2),
    ...(p.post ? [X(p.post[0], p.post[1], p.post[2], p.post[3], 'anneal', 1)] : []),
    X('퍼지·언로드', '공정 Chamber', 'N₂ 퍼지', '', 'purge', 0.5),
    X('Chamber Clean (주기적)', '원격 플라즈마', 'NF₃ 원격 플라즈마, n장마다', 'Chamber 벽에 쌓인 막을 주기적으로 지운다. PMS가 횟수를 센다.', 'plasma', 0.4)
  ];
  T.ald = p => [
    X('로드·가열', 'ALD Chamber', p.temp || '250~350°C', '', 'heat', 0.6),
    X(p.pre || '표면 준비', '', p.preCond || '', p.preDesc || '', 'gas', 0.5),
    X('전구체 펄스', '고속 밸브', p.prec, '표면의 반응 자리에 전구체 분자가 한 층만 붙는다(자기 제한 반응).', 'pulseA', 0.8),
    X('퍼지', '', 'N₂/Ar', '붙지 않은 전구체를 쓸어낸다.', 'purge', 0.5),
    X('반응 가스 펄스', '고속 밸브', p.react, '붙은 층과 반응해 원하는 막 한 층(약 0.1nm)이 된다.', 'pulseB', 0.8),
    X('퍼지', '', '', '', 'purge', 0.5),
    X('사이클 반복', 'ALD 시퀀서', `${p.cycles || '수십~수백'} 사이클 → ${p.thk}`, p.desc || '사이클 수로 두께를 원자층 단위로 정한다. R2R이 사이클 수를 조정할 수 있다.', 'ald', 2),
    X('언로드', '', '', '', 'move', 0.4)
  ];
  T.epi = p => [
    X('수소 프리베이크', 'Epi Chamber (램프 가열)', 'H₂, 750~850°C', 'Clean 뒤 다시 생긴 Native Oxide를 날린다. Q-time을 넘기면 이 단계로 충분히 지울 수 없다.', 'heat'),
    X('선택적 Epi 성장', 'Epi Chamber', `${p.gas}, ${p.temp}`, p.desc, 'epi', 2.4),
    X('Etch-성장 반복', 'Epi Chamber', 'HCl 주입', 'Oxide·질화막 위에 생긴 핵은 HCl로 지우고, 실리콘 위에서만 자라게 한다.', 'gas', 0.8),
    X('Cap층', 'Epi Chamber', p.cap || '얇은 Si Cap', '나중 실리사이드·Contact를 위한 표면층', 'dep', 0.6),
    X('냉각·언로드', '', '', '', 'cool', 0.5)
  ];
  T.implant = p => [
    X('진공 로드', '엔드 스테이션 Load Lock', '고진공', '', 'pump', 0.6),
    X('이온 생성', '이온 소스 (아크 Chamber)', `${p.gas} 가스 이온화`, '', 'plasma', 0.6),
    X('질량 분석', '분석 자석', `${p.ion}만 통과`, '원하는 이온만 휘어져 슬릿을 통과한다.', 'beam', 0.6),
    X('가속', '가속 칼럼', p.energy, '에너지가 클수록 깊이 들어간다.', 'beam', 0.6),
    X('도즈 측정·빔 튜닝', '패러데이 컵', '빔 전류 측정', 'FDC가 빔 전류 안정도를 감시한다.', 'measure', 0.5),
    X('스캔 주입', '플래튼 + 빔 스캔', `도즈 ${p.dose}, 틸트·트위스트 조정`, 'PR이 덮인 곳은 막히고 열린 곳에만 이온이 박힌다. 채널링을 피하려 Wafer를 조금 기울인다.', 'implant', 2.2),
    X('전하 중화', '플러드 건', '저에너지 전자 공급', 'Wafer가 대전돼 절연막이 깨지는 것을 막는다.', 'gas', 0.4),
    X('언로드', '', '', '', 'move', 0.4)
  ];
  T.pvd = p => [
    X('디개스', '디개스 Chamber', '250~350°C', '표면의 수분·가스를 날린다.', 'heat', 0.6),
    X('프리클린', '프리클린 Chamber', 'Ar 플라즈마 스퍼터', '비아 바닥의 Oxide를 벗겨 접촉 저항을 낮춘다.', 'plasma', 0.6),
    X(p.b[0], 'PVD Chamber', p.b[1], p.b[2], 'sputter', 1.5),
    ...(p.s ? [X(p.s[0], 'PVD Chamber', p.s[1], p.s[2], 'sputter', 1.2)] : []),
    X('냉각·언로드', '냉각 Chamber', '', '', 'cool', 0.5)
  ];
  T.mcvd = p => [
    X('로드·가열', '금속 CVD Chamber', p.temp, '', 'heat', 0.6),
    X(p.nuc[0], '금속 CVD Chamber', p.nuc[1], p.nuc[2], 'dep', 0.8),
    X(p.bulk[0], '금속 CVD Chamber', p.bulk[1], p.bulk[2], 'fill', 2),
    ...(p.post ? [X(p.post[0], 'Anneal Chamber', p.post[1], p.post[2], 'anneal', 1)] : []),
    X('퍼지·언로드', '', '', '', 'purge', 0.4)
  ];
  T.ecp = () => [
    X('프리웨팅', 'Plating 장비 프리웨트 Chamber', '진공 상태에서 DI 적심', '좁은 홈 안의 기포를 없앤다.', 'rinse', 0.6),
    X('Plating 시작', 'Plating 셀', 'CuSO₄ Plating액 + 첨가제(가속제·억제제·평탄제), Wafer 음극', 'Seed층 위로 구리가 붙기 시작한다. Plating액 첨가제 농도는 주기적으로 분석·보충한다.', 'plate', 0.8),
    X('바텀업 충전', 'Plating 셀', '수 mA/cm²', '가속제가 홈 바닥에 몰려 바닥부터 빠르게 채운다. 이게 안 되면 홈 가운데 빈 곳(보이드)이 생긴다.', 'plate', 2),
    X('과Plating', 'Plating 셀', '고전류', 'CMP로 깎을 여유 두께를 더 올린다.', 'plate', 0.8),
    X('린스·스핀 건조', '스핀 린스 드라이', '', '', 'dry', 0.5),
    X('Anneal', 'Anneal Chamber', '150~250°C, 수 분', '구리 결정립을 키워 저항을 낮추고 CMP 전에 막을 안정시킨다.', 'anneal', 0.8)
  ];
  T.cmp = p => [
    X('Wafer 로드·척킹', 'CMP Polish 헤드', '진공 척, 리테이너 링', 'Wafer를 뒤집어 패드에 누른다.', 'move', 0.5),
    X('1차 Polish (벌크)', '플래튼 1', p.s1, '튀어나온 막을 빠르게 깎는다. 헤드 압력·회전수·슬러리 유량이 핵심 변수다(FDC 항목).', 'polish', 1.8),
    X('종료점 검출', '광학·모터 전류', p.ep || '막이 바뀌는 순간의 반사율·마찰 변화', '', 'endpoint', 0.5),
    X('2차 Polish', '플래튼 2', p.s2, p.d2 || '정지막까지 고르게 깎는다. R2R이 Polish 시간을 보정한다.', 'polish', 1.2),
    X('버핑', '플래튼 3', '연한 패드 + 저압', '스크래치와 잔여물을 줄인다.', 'polish2', 0.6),
    X('브러시 Clean', 'PVA 브러시 모듈', '희석 NH₄OH 또는 유기산 Clean액', '슬러리 입자를 씻어낸다.', 'brush', 0.8),
    X('건조·두께 측정', '스핀 건조 + 인라인 Metrology', '광학 막두께 측정', '측정값이 VM·R2R로 넘어간다.', 'measure', 0.6)
  ];
  T.metro = p => {
    if (p.kind === 'overlay') return [
      X('Wafer 로드·정렬', 'Overlay Metrology Tool 스테이지', '노치 정렬, 좌표 맞추기', '', 'move', 0.5),
      X('측정 위치 이동', '스테이지', 'Wafer당 10~20개 샷의 Metrology 마크', '', 'move', 0.6),
      X('마크 측정', '광학 (이미지 기반 IBO 또는 회절 기반 DBO)', '현재 층 마크와 아래 층 마크의 중심 차이', '두 층이 얼마나 어긋났는지(nm)를 잰다.', 'overlay', 2),
      X('보정 모델 계산', 'Metrology 소프트웨어', '평행 이동·회전·배율 성분 분리', '이 값이 R2R로 넘어가 다음 Lot의 정렬 보정이 된다.', 'measure', 0.8),
      X('결과 업로드', 'EAP → 생산실행·SPC', '관리도 판정', '관리한계를 벗어나면 Rework(전체 또는 Split)', 'upload', 0.6)
    ];
    if (p.kind === 'defect') return [
      X('Wafer 로드', '광학 Defect 검사기', '', '', 'move', 0.4),
      X('전면 스캔', '암시야 레이저 산란 또는 명시야 광학', 'Wafer 전체 스캔', '파티클·스크래치·패턴 Defect가 빛을 산란시킨다.', 'scan', 2),
      X('Defect 맵 생성', '검사기', '좌표·크기·신호 세기', '', 'map', 0.8),
      X('리뷰 SEM 샘플링', '리뷰 SEM', '일부 Defect를 확대 촬영', 'Defect 종류(파티클·잔여물·브리지 등)를 분류한다.', 'measure', 1),
      X('결과 업로드', '생산실행·SPC·YMS', 'Defect 수 c-차트', '', 'upload', 0.5)
    ];
    if (p.kind === 'wat') return [
      X('Wafer 로드·정렬', '파라메트릭 테스터 프로버', '', '', 'move', 0.4),
      X('프로브 카드 접촉', '프로브 카드', '스크라이브 라인의 테스트 패턴 패드', '칩 사이 절단될 자리에 만든 시험용 소자에 바늘을 댄다.', 'probe', 0.8),
      X('트랜지스터 측정', '파라메트릭 테스터', 'Vth, Idsat, Ioff, Gate 누설', 'Gate 길이와 high-k 두께가 Vth를 좌우한다.', 'measure', 1.5),
      X('배선·Contact 측정', '파라메트릭 테스터', 'Contact 저항, 비아 체인, 배선 저항·누설', '', 'measure', 1.2),
      X('판정·업로드', '생산실행·YMS', '규격 판정, Yield 예측', '', 'upload', 0.6)
    ];
    if (p.kind === 'qual') return [
      X('모니터 Wafer 로드', 'Metrology Tool', '', 'PM 직후 장비로 처리한 시험 Wafer', 'move', 0.5),
      X('막두께·균일도 측정', '광학 막두께 측정', '49점', '', 'measure', 1.2),
      X('파티클 측정', '파티클 카운터', '추가된 파티클 수', '', 'scan', 1.2),
      X('인증 판정', 'PMS·생산실행', '기준 통과 시 E10 ENG → SBY', '', 'upload', 0.6)
    ];
    return [
      X('Wafer 로드·정렬', 'CD-SEM 스테이지', '진공 로드, 패턴 인식으로 위치 맞춤', '', 'move', 0.5),
      X('측정 위치 이동', '스테이지', 'Wafer당 9~17개 사이트', '', 'move', 0.6),
      X('전자빔 스캔', 'CD-SEM 전자 광학계', '저에너지(수백 eV) 전자빔', 'PR이 상하지 않도록 낮은 에너지로 찍는다.', 'scan', 1.5),
      X('선폭 계산', '이미지 처리', '패턴 가장자리 검출 → CD(nm)', '', 'measure', 1),
      X('결과 업로드', 'EAP → 생산실행·SPC', '관리도 판정, R2R 피드백', '관리한계를 벗어나면 Hold → Rework 또는 Split', 'upload', 0.6)
    ];
  };
  T.sorter = p => [
    X('두 FOUP 도킹', 'Sorter Load Port 2개', '원 FOUP과 대상 FOUP', '', 'move', 0.5),
    X('슬롯 맵핑', '맵핑 센서', '양쪽 FOUP의 슬롯 상태 확인', '어느 슬롯에 Wafer가 있는지 다시 확인한다(E87).', 'measure', 0.7),
    X(p.merge ? 'Wafer 되돌리기' : 'Wafer 옮기기', '진공 그리퍼 로봇', p.merge ? 'Child Lot Wafer → Mother Lot FOUP의 원래 슬롯' : '이탈 Wafer만 → 빈 FOUP', p.merge ? 'Rework를 마친 Wafer를 원래 자리로 돌려 하나의 Lot으로 합친다.' : '나머지 Wafer는 그대로 둔다.', 'sort', 2),
    X('슬롯 검증·이력 갱신', 'EAP → 생산실행', 'E90 기판 위치 갱신', p.merge ? 'Child Lot은 사라지고 이력이 Mother Lot에 합쳐진다.' : '생산실행이 Child Lot 번호를 만들고 Wafer 이력을 나눈다.', 'upload', 0.7)
  ];

  // ---------------- Step → 템플릿 매핑 ----------------
  const ETCH = {
    mand: { film: 'a-Si Mandrel', gas: 'HBr / Cl₂ / O₂', stop: 'SiN Hard Mask', endpoint: 'Si 관련 발광선 변화' },
    spacer: { film: 'SiO₂ Spacer 윗면·바닥', gas: 'CF₄ / CHF₃ / Ar', stop: 'a-Si·SiN', desc: '평평한 곳의 막만 깎고 옆벽 막은 남긴다 — Spacer가 새 패턴이 된다.' },
    ox: { film: 'Oxide', gas: 'C₄F₆ / C₄F₈ / Ar / O₂', stop: 'SiN·Si' }
  };
  const MAP = {
    clean0: ['clean', { kind: 'rca' }],
    padox: ['furnace', { temp: '850~900°C', proc: 'Dry Oxidation', cond: 'O₂, 850~900°C, 수십 분 → SiO₂ 약 5nm', desc: '실리콘 표면이 산소와 반응해 Oxide가 자란다. Hard Mask 응력을 완충한다.', anim: 'oxide' }],
    hm: ['cvd', { gas: 'SiH₄ + NH₃ (+N₂)', temp: '400°C', plasma: true, proc: 'SiN Dep (PECVD)', cond: '약 30nm', desc: 'Fin Etch와 CMP 정지막으로 쓰는 Hard Mask' }],
    mand: ['cvd', { gas: 'SiH₄ (+He)', temp: '400~450°C', plasma: true, proc: 'a-Si Dep (PECVD)', cond: '약 60nm', desc: 'SADP의 심지(Mandrel)가 될 비정질 실리콘' }],
    fin_ph: ['photo', { litho: 'ArF', dose: 30 }],
    fin_cd: ['metro', { kind: 'cd' }],
    fin_metch: ['etch', ETCH.mand],
    fin_sp: ['ald', { temp: '~300°C', prec: 'BTBAS (아미노실란)', react: 'O₃ 또는 O₂ 플라즈마', thk: '약 20nm SiO₂', cycles: '약 150', desc: 'Mandrel 윗면·옆벽·바닥을 같은 두께로 덮는다. 이 두께가 곧 Fin 폭이 된다.' }],
    fin_spetch: ['etch', ETCH.spacer],
    fin_pull: ['etch', { film: 'a-Si Mandrel 선택 제거', gas: 'Cl₂ / HBr (또는 습식 TMAH)', iso: true, stop: 'SiO₂ Spacer', desc: 'Mandrel만 빼내면 Spacer 두 줄이 남아 라인 수가 2배가 된다.' }],
    fincut_ph: ['photo', { litho: 'ArF', dose: 28 }],
    fincut_etch: ['etch', { film: '필요 없는 Fin 마스크 (SiO₂·SiN)', gas: 'CF₄ / CHF₃ / O₂', stop: 'Si' }],
    fin_etch: ['etch', { film: 'Si Fin (깊이 약 110nm)', gas: 'HBr / Cl₂ / O₂ (+측벽 보호 폴리머)', pressure: '10~20 mTorr', stop: '시간 제어', endpoint: '시간 + 간섭계 깊이 모니터', desc: 'Hard Mask 아래만 남기고 실리콘을 깊이 판다. R2R이 Etch 시간으로 깊이를 맞춘다.' }],
    fin_clean: ['clean', {}],
    liner: ['rta', { proc: '라이너 Oxidation (ISSG)', cond: 'H₂ + O₂ 현장 스팀, 약 1000°C → 2nm', desc: 'Fin 표면에 얇고 치밀한 계면 Oxide를 만든다.' }],
    sti_fill: ['cvd', { gas: 'TSA(트리실릴아민) + NH₃, O₂ 원격 플라즈마', temp: '100°C 이하', proc: '유동성 CVD (FCVD)', cond: '액체처럼 흘러 좁은 Fin 사이를 빈틈없이 채움', desc: 'Fin 사이가 좁고 깊어 일반 CVD로는 빈 곳이 생긴다.', post: ['오존 경화', 'UV/오존 큐어', '300°C 내외 O₃', '막을 Oxide로 바꾼다.'] }],
    sti_anneal: ['furnace', { temp: '~1000°C', proc: '치밀화 Anneal', cond: '스팀 → N₂, 900~1050°C', desc: '유동성 Oxide를 단단한 SiO₂로 만든다.', anim: 'furnace' }],
    sti_cmp: ['cmp', { s1: '세리아(CeO₂) 슬러리, 2~4 psi', s2: '고선택비 세리아 슬러리', ep: 'SiN이 드러날 때 마찰 변화', d2: 'SiN Hard Mask에서 멈춘다.' }],
    fin_rev: ['etch', { film: 'Oxide Recess (Fin 노출)', gas: 'NF₃ + NH₃ 원격 플라즈마 (건식 화학 Etch)', iso: true, stop: 'Si Fin', desc: 'Oxide만 균일하게 낮춰 Fin 윗부분 약 48nm를 드러낸다. 이 높이가 트랜지스터 채널 폭이 된다.' }],
    nw_ph: ['photo', { litho: 'KrF', dose: 25 }],
    nw_imp: ['implant', { gas: 'PH₃', ion: 'P⁺ (인)', energy: '수십~100 keV', dose: '약 1×10¹³ /cm²' }],
    pw_ph: ['photo', { litho: 'KrF', dose: 25 }],
    pw_imp: ['implant', { gas: 'BF₃', ion: 'B⁺ (붕소)', energy: '수십 keV', dose: '약 1×10¹³ /cm²' }],
    well_ann: ['rta', { proc: 'Well 활성화 Anneal', cond: '1000°C 내외, 수 초' }],
    pg_clean: ['clean', { kind: 'pre' }],
    dox: ['furnace', { temp: '800°C', proc: 'Dummy Gate Oxidation', cond: '건식 O₂, 약 2nm', anim: 'oxide' }],
    dpoly: ['furnace', { temp: '620°C', proc: '폴리실리콘 Dep (LPCVD)', cond: 'SiH₄, 약 0.2 Torr, 약 70nm', desc: '나중에 금속 Gate로 바뀔 희생 Gate 재료', anim: 'depF' }],
    ghm: ['cvd', { gas: 'SiH₄ + NH₃', temp: '400°C', plasma: true, proc: 'SiN Hard Mask Dep', cond: '약 30nm' }],
    g_ph: ['photo', { litho: 'ArF', dose: 29 }],
    g_cd: ['metro', { kind: 'cd' }],
    g_metch: ['etch', ETCH.mand],
    g_sp: ['ald', { temp: '~300°C', prec: 'BTBAS', react: 'O₃', thk: '약 18nm (Gate 길이를 정함)', cycles: '약 140' }],
    g_spetch: ['etch', ETCH.spacer],
    gcut_ph: ['photo', { litho: 'EUV', dose: 40 }],
    gcut_etch: ['etch', { film: 'Gate 끝 Hard Mask·Poly', gas: 'HBr / CF₄ / O₂', stop: 'STI Oxide' }],
    g_etch: ['etch', { film: 'Dummy Poly Gate', gas: 'HBr / O₂ (+Cl₂)', stop: 'Dummy Gate Oxide', endpoint: 'Poly → Oxide 전환 시 발광 변화', desc: 'Fin을 위·양옆으로 감싸는 Gate 라인을 남긴다. R2R이 오버에치 시간으로 Gate 길이를 맞춘다(앞 Photo CD를 피드포워드).' }],
    gsp: ['ald', { temp: '~400°C', prec: '실리콘 전구체 + 탄소 소스', react: 'O₂/NH₃ 플라즈마', thk: '약 8nm SiOCN (저유전 Spacer)', cycles: '약 80' }],
    gsp_etch: ['etch', { film: 'Gate Spacer 윗면', gas: 'CH₃F / O₂ / Ar', stop: 'Si Fin' }],
    nsd_ph: ['photo', { litho: 'ArF', dose: 26 }],
    n_rec: ['etch', { film: 'NMOS S/D 자리 Si Recess (약 40nm)', gas: 'HBr / Cl₂', stop: '시간 제어' }],
    n_pre: ['clean', { kind: 'pre' }],
    n_epi: ['epi', { gas: 'SiH₂Cl₂ 또는 SiH₄ + PH₃', temp: '600~700°C', desc: '파낸 자리에 인을 많이 넣은 실리콘(SiP)을 키운다. 채널에 인장 응력을 줘 전자 이동도를 높인다.' }],
    psd_ph: ['photo', { litho: 'ArF', dose: 26 }],
    p_rec: ['etch', { film: 'PMOS S/D 자리 Si Recess', gas: 'HBr / Cl₂', stop: '시간 제어' }],
    p_pre: ['clean', { kind: 'pre' }],
    p_epi: ['epi', { gas: 'SiH₂Cl₂ + GeH₄ + B₂H₆', temp: '600~700°C', desc: '게르마늄 40~50%가 섞인 SiGe를 키운다. 격자가 커서 채널에 압축 응력을 주고 정공 이동도를 높인다. 다이아몬드 모양 면이 생긴다.', cap: 'Si Cap + 붕소 고농도' }],
    sd_ann: ['rta', { proc: '스파이크 + 레이저 Anneal', cond: '스파이크 1000~1050°C, 이어서 레이저 밀리초 Anneal', desc: '도펀트를 활성화하되 Diffusion은 최소로 막는다.' }],
    cesl: ['cvd', { gas: 'SiH₄ + NH₃', temp: '400°C', plasma: true, proc: 'CESL SiN Dep', cond: '약 10nm', desc: 'Contact Etch 정지막' }],
    ild0: ['cvd', { gas: 'TEOS + O₃ (HARP) 또는 FCVD', temp: '400~540°C', proc: 'ILD0 Oxide Dep', cond: 'Gate 사이 틈을 채움' }],
    ild0_cmp: ['cmp', { s1: '실리카 슬러리', s2: '고선택비 슬러리', ep: 'Dummy Poly 윗면이 드러날 때', d2: 'Gate Hard Mask까지 깎아 Dummy Poly 윗면을 연다.' }],
    dp_rm: ['etch', { film: 'Dummy Poly 제거', gas: 'NH₄OH·TMAH 습식 또는 HBr 건식', iso: true, stop: 'Dummy Oxide·Spacer', desc: 'Gate 자리에 빈 홈만 남긴다 — 리플레이스먼트 Metal Gate의 시작.' }],
    dox_rm: ['clean', { kind: 'hf', cond: '희석 HF', desc: 'Dummy Oxide를 벗긴다. 곧바로 high-k를 올려야 하므로 Q-time이 걸린다.' }],
    hk: ['ald', { temp: '~300°C', pre: '계면 Oxide 형성', preCond: '화학 Oxidation(오존수) 약 0.6nm', preDesc: '실리콘과 high-k 사이 계면을 좋게 한다.', prec: 'HfCl₄', react: 'H₂O', thk: '약 1.8nm HfO₂', cycles: '약 20', desc: 'SiO₂보다 유전율이 커서 두껍게 만들어도 같은 정전용량을 낸다 → Gate 누설이 준다. 두께가 Vth를 바꾸므로 R2R이 사이클 수를 조정한다.' }],
    wfm: ['ald', { temp: '~400°C', prec: 'TiCl₄', react: 'NH₃', thk: 'TiN 수 nm (+ NMOS용 TiAl)', cycles: '수십', desc: '일함수 금속의 종류와 두께가 NMOS·PMOS의 문턱전압을 정한다.' }],
    wfm_ph: ['photo', { litho: 'ArF', dose: 26 }],
    wfm_etch: ['etch', { film: 'NMOS 영역 TiN 선택 제거', gas: 'SC1 습식 또는 건식', iso: true, stop: 'HfO₂' }],
    mg: ['mcvd', { temp: '300~400°C', nuc: ['핵생성층', 'WF₆ + B₂H₆ 또는 SiH₄', '얇은 W 씨앗층'], bulk: ['벌크 W 충전', 'WF₆ + H₂, 400°C 내외', 'Gate 홈을 텅스텐으로 채운다.'] }],
    mg_cmp: ['cmp', { s1: '과산화수소 기반 W 슬러리', s2: 'Barrier 슬러리', d2: 'Gate 높이를 맞춘다. R2R이 Polish 시간을 보정한다.' }],
    g_rec: ['etch', { film: 'Gate 금속 윗부분 Recess', gas: 'Cl₂ / BCl₃ 계열', stop: '시간 제어', desc: 'SAC Cap이 들어갈 자리를 판다.' }],
    sac: ['cvd', { gas: 'SiH₄ + NH₃', temp: '400°C', plasma: true, proc: 'SAC Cap SiN Dep', cond: '홈을 채움', desc: 'Gate 위를 질화막으로 덮어, 나중 Contact가 조금 어긋나도 Gate와 붙지 않게 한다(자기정렬 Contact).' }],
    sac_cmp: ['cmp', { s1: 'SiN 슬러리', s2: 'Oxide 정지 슬러리' }],
    ild1: ['cvd', { gas: 'TEOS + O₂', temp: '400°C', plasma: true, proc: 'ILD1 Oxide Dep', cond: '약 30nm' }],
    tc_ph: ['photo', { litho: 'EUV', dose: 45 }],
    tc_ovl: ['metro', { kind: 'overlay' }],
    tc_etch: ['etch', { film: 'S/D Trench Contact (Oxide)', gas: 'C₄F₆ / Ar / O₂', stop: 'SiN SAC Cap·CESL', desc: 'Oxide만 깎고 SiN은 거의 안 깎는 조건이라, Gate 위 Cap이 Contact를 Gate에서 떼어 놓는다.' }],
    tc_bar: ['pvd', { b: ['Ti Dep', 'Ti PVD 수 nm', 'Epi 표면과 반응해 실리사이드를 만든다.'], s: ['TiN Barrier', 'TiN CVD/ALD', '코발트 Diffusion 방지'] }],
    tc_fill: ['mcvd', { temp: '150~400°C', nuc: ['Co 라이너', 'Co CVD 얇게', ''], bulk: ['Co 충전', 'Co CVD 또는 Plating', '좁은 Contact에서는 W보다 저항이 낮다.'], post: ['리플로우 Anneal', '수소 분위기 400°C 내외', '코발트가 흘러 빈 곳을 메운다.'] }],
    tc_cmp: ['cmp', { s1: 'Co 슬러리', s2: 'Barrier 슬러리' }],
    gc_ph: ['photo', { litho: 'EUV', dose: 42 }],
    gc_etch: ['etch', { film: 'Gate Contact (ILD1 + SAC SiN)', gas: 'CH₂F₂ / CF₄ / O₂', stop: 'Gate 금속' }],
    gc_fill: ['mcvd', { temp: '400°C', nuc: ['핵생성층', 'WF₆ + B₂H₆', ''], bulk: ['W 충전', 'WF₆ + H₂', ''] }],
    gc_cmp: ['cmp', { s1: 'W 슬러리', s2: '버핑 슬러리' }],
    imd1: ['cvd', { gas: 'DEMS + O₂ (+포로젠)', temp: '300°C', plasma: true, proc: 'low-k SiCOH Dep', cond: '유전율 약 2.5~3.0', desc: '배선 사이 정전용량을 줄여 신호 지연을 줄인다.', post: ['UV 경화', 'UV 램프 Chamber', '400°C 내외 UV', '포로젠을 날려 기공을 만들고 막을 단단하게 한다.'] }],
    m1a_ph: ['photo', { litho: 'ArF', dose: 30 }],
    m1a_etch: ['etch', { film: 'low-k M1 Trench (A 패턴)', gas: 'C₄F₈ / N₂ / Ar (저손상)', stop: 'SiCN Etch 정지막' }],
    m1b_ph: ['photo', { litho: 'ArF', dose: 30 }],
    m1_ovl: ['metro', { kind: 'overlay' }],
    m1b_etch: ['etch', { film: 'low-k M1 Trench (B 패턴)', gas: 'C₄F₈ / N₂ / Ar', stop: 'SiCN' }],
    m1_bar: ['pvd', { b: ['TaN/Ta Barrier', 'PVD, 수 nm', '구리가 절연막으로 퍼지는 것을 막는다.'], s: ['Cu Seed', 'Cu PVD, 수십 nm', 'Plating이 시작될 전극층'] }],
    m1_ecp: ['ecp', {}],
    m1_cmp: ['cmp', { s1: 'Cu 벌크 슬러리', s2: 'Barrier(TaN/Ta) 슬러리', ep: 'Cu가 사라지고 Barrier가 드러날 때', d2: 'Barrier를 걷어내고 디싱을 줄인다. 끝나는 순간부터 Cu Oxidation Q-time.' }],
    imd2: ['cvd', { gas: '4MS/NH₃ (SiCN) → DEMS (low-k)', temp: '350°C', plasma: true, proc: 'SiCN Cap + low-k Dep', cond: 'Cap 약 10nm + low-k', desc: '구리 윗면을 덮어 Diffusion·전자이동을 막는다.' }],
    v1_ph: ['photo', { litho: 'EUV', dose: 44 }],
    v1_ovl: ['metro', { kind: 'overlay' }],
    v1_etch: ['etch', { film: 'low-k Via1', gas: 'C₄F₈ / N₂ / Ar', stop: 'SiCN Cap' }],
    m2_ph: ['photo', { litho: 'ArF', dose: 30 }],
    m2_etch: ['etch', { film: 'low-k M2 Trench (듀얼 다마신)', gas: 'C₄F₈ / N₂ / Ar', stop: '시간 제어' }],
    m2_bar: ['pvd', { b: ['TaN/Ta Barrier', 'PVD', ''], s: ['Cu Seed', 'Cu PVD', ''] }],
    m2_ecp: ['ecp', {}],
    m2_cmp: ['cmp', { s1: 'Cu 벌크 슬러리', s2: 'Barrier 슬러리' }],
    defect: ['metro', { kind: 'defect' }],
    imd3: ['cvd', { gas: '4MS/NH₃ → DEMS', temp: '350°C', plasma: true, proc: 'SiCN Cap + low-k Dep', cond: '' }],
    v2_ph: ['photo', { litho: 'ArF', dose: 30 }],
    v2_etch: ['etch', { film: 'low-k Via2', gas: 'C₄F₈ / N₂ / Ar', stop: 'SiCN' }],
    m3_ph: ['photo', { litho: 'ArF', dose: 30 }],
    m3_etch: ['etch', { film: 'low-k M3 Trench', gas: 'C₄F₈ / N₂ / Ar', stop: '시간 제어' }],
    m3_bar: ['pvd', { b: ['TaN/Ta Barrier', 'PVD', ''], s: ['Cu Seed', 'Cu PVD', ''] }],
    m3_ecp: ['ecp', {}],
    m3_cmp: ['cmp', { s1: 'Cu 벌크 슬러리', s2: 'Barrier 슬러리' }],
    pass: ['cvd', { gas: 'SiH₄ + NH₃ / TEOS', temp: '400°C', plasma: true, proc: '보호막 Dep (SiN/SiO₂)', cond: '수백 nm', desc: '수분·이온·긁힘으로부터 칩을 지킨다.' }],
    pad_ph: ['photo', { litho: 'KrF', dose: 22 }],
    pad_etch: ['etch', { film: '패드 위 보호막', gas: 'CF₄ / CHF₃ / O₂', stop: '최상층 금속' }],
    final_clean: ['clean', { kind: 'final' }],
    wat: ['metro', { kind: 'wat' }],
    // 끼어드는 Step
    rw_strip: ['strip', {}],
    reclean: ['clean', { kind: 'pre' }],
    split: ['sorter', {}],
    merge: ['sorter', { merge: true }],
    qual: ['metro', { kind: 'qual' }],
    qual_meas: ['metro', { kind: 'qual' }]
  };
  for (let i = 1; i <= 11; i++) MAP['s' + i] = ['strip', {}];
  // GAA·Planar에만 있는 Step (같은 이름에 같은 장비 그룹이면 위의 FinFET 정의를 그대로 쓴다)
  const KR = { litho: 'KrF', dose: 25 }, AR = { litho: 'ArF', dose: 30 };
  Object.assign(MAP, {
    'gaa.sl_pre': ['clean', { kind: 'hf', cond: 'HF : H₂O = 1:100', desc: 'Native Oxide를 벗겨야 Epi가 아래 결정을 그대로 이어 자란다. 이 순간부터 Q-time이 흐른다.' }],
    'gaa.sl_epi': ['epi', { gas: 'SiH₄ ↔ SiH₄ + GeH₄ 번갈아 (Ge 25~30%)', temp: '600~650°C', desc: 'SiGe 8nm와 Si 6~8nm를 세 쌍 번갈아 키운다. 온도가 높으면 Ge가 퍼져 층 경계가 흐려진다.', cap: '맨 위는 Si 층' }],
    'gaa.sl_meas': ['metro', { kind: 'cd' }],
    'gaa.liner': ['ald', { temp: '~300°C', prec: 'BTBAS', react: 'O₃', thk: '약 2nm SiO₂', cycles: '약 20', desc: '고온 산화 대신 저온 ALD로 보호막을 입힌다 — Si/SiGe 층이 섞이지 않게.' }],
    'gaa.fin_etch': ['etch', { film: 'Si/SiGe 적층 + 아래 Si (깊이 약 110nm)', gas: 'HBr / Cl₂ / O₂', stop: '시간 제어', desc: '적층 여섯 층과 아래 실리콘을 한 번에 수직으로 판다. SiGe가 옆으로 더 깎이지 않게 조건을 맞춘다.' }],
    'gaa.dox': ['furnace', { temp: '~400°C', proc: 'Dummy Oxide Dep (저온)', cond: '얇은 SiO₂ 약 2nm', anim: 'depF' }],
    'gaa.sd_rec': ['etch', { film: 'S/D 자리의 적층 전체', gas: 'HBr / Cl₂', stop: '시간 제어', desc: 'Gate와 Spacer 아래만 남기고 적층을 바닥까지 판다. 시트 끝이 드러난다.' }],
    'gaa.is_rec': ['etch', { film: 'SiGe 측면 Recess (약 6nm)', gas: 'HCl 기상 또는 CF₄/O₂ 원격 플라즈마', iso: true, stop: 'Si (높은 선택비)', desc: 'Si는 그대로 두고 SiGe만 옆으로 깎는다. R2R이 Recess 시간으로 깊이를 맞춘다 — 너무 깊으면 Gate가 짧아지고, 얕으면 Gate와 S/D 사이 용량이 커진다.' }],
    'gaa.is_dep': ['ald', { temp: '~400°C', prec: '실리콘 전구체', react: 'NH₃ 플라즈마', thk: '약 6nm SiN', cycles: '약 60', desc: '옆으로 파인 좁은 틈까지 빈틈없이 채운다.' }],
    'gaa.is_etch': ['etch', { film: 'Inner Spacer 막 (틈 바깥)', gas: '원격 플라즈마 (등방성)', iso: true, stop: 'Si 시트 끝', desc: '틈 안의 막만 남기고 걷어 낸다. 남은 SiN이 나중에 Gate 금속과 S/D를 갈라 놓는다.' }],
    'gaa.ch_rel': ['etch', { film: 'Gate 자리의 SiGe 희생층', gas: 'HCl 기상 또는 과산화 계열 습식', iso: true, stop: 'Si 시트·Inner Spacer', desc: 'SiGe만 녹여 Si 시트를 공중에 띄운다(Channel Release). 시트가 서로 달라붙지 않게 건조 조건이 중요하다.' }],
    'gaa.gcut_ph': ['photo', { litho: 'EUV', dose: 46 }],
    'gaa.gcut_etch': ['etch', { film: '금속 Gate (W·일함수 금속)', gas: 'Cl₂ / BCl₃', stop: 'STI Oxide', desc: '완성된 금속 Gate를 셀 경계에서 자른다(Cut Metal Gate).' }],
    'gaa.gcut_fill': ['cvd', { gas: 'SiH₄ + NH₃', temp: '400°C', plasma: true, proc: 'SiN Dep', cond: '잘린 틈을 절연막으로 채움' }],
    'gaa.m1_ph': ['photo', { litho: 'EUV', dose: 48 }],
    'gaa.m1_ovl': ['metro', { kind: 'overlay' }],
    'gaa.m1_etch': ['etch', { film: 'low-k M1 Trench', gas: 'C₄F₈ / N₂ / Ar (저손상)', stop: 'SiCN Etch 정지막' }],
    'planar.hm': ['furnace', { temp: '780°C', proc: 'SiN Dep (LPCVD)', cond: 'SiH₂Cl₂ + NH₃, 약 100nm', desc: 'STI Etch와 CMP의 정지막', anim: 'depF' }],
    'planar.sti_ph': ['photo', { litho: 'ArF', dose: 28 }],
    'planar.sti_cd': ['metro', { kind: 'cd' }],
    'planar.sti_etch': ['etch', { film: 'Si STI Trench (깊이 약 300nm)', gas: 'HBr / Cl₂ / O₂', stop: '시간 제어', desc: 'Active 밖을 파서 소자끼리 전기적으로 떼어 놓는다.' }],
    'planar.liner': ['furnace', { temp: '1000°C', proc: 'Liner Oxidation', cond: '건식 O₂, 약 10nm', desc: 'Trench 모서리를 둥글게 해 전계가 몰리지 않게 한다.', anim: 'oxide' }],
    'planar.sti_fill': ['cvd', { gas: 'SiH₄ + O₂ (HDP)', temp: '400°C', plasma: true, proc: 'HDP Oxide Dep', cond: 'Dep과 스퍼터를 동시에', desc: '고밀도 플라즈마가 쌓으면서 입구를 깎아 Trench를 빈틈없이 채운다.' }],
    'planar.hm_rm': ['clean', { kind: 'hf', cond: 'H₃PO₄ 160°C', desc: '뜨거운 인산이 SiN만 녹인다.' }],
    'planar.gox': ['furnace', { temp: '800°C', proc: 'Gate Oxidation + 플라즈마 질화', cond: 'O₂ → N₂ 플라즈마, 약 1.5nm SiON', desc: '질소를 넣어 얇아도 누설과 붕소 침투를 막는다.', anim: 'oxide' }],
    'planar.poly': ['furnace', { temp: '620°C', proc: 'Poly Dep (LPCVD)', cond: 'SiH₄, 약 80nm', desc: '이 Poly가 끝까지 Gate로 남는다.', anim: 'depF' }],
    'planar.g_ph': ['photo', { litho: 'ArF', dose: 31 }],
    'planar.g_etch': ['etch', { film: 'Poly Gate', gas: 'HBr / Cl₂ / O₂', stop: 'SiON (선택비 매우 높게)', endpoint: 'Poly → Oxide 전환 시 발광 변화', desc: '1.5nm 산화막을 뚫지 않고 멈춰야 한다.' }],
    'planar.nldd_ph': ['photo', KR], 'planar.pldd_ph': ['photo', KR], 'planar.nsd_ph': ['photo', KR], 'planar.psd_ph': ['photo', KR],
    'planar.nldd_imp': ['implant', { gas: 'AsH₃', ion: 'As⁺ (비소)', energy: '1~3 keV', dose: '약 1×10¹⁵ /cm²' }],
    'planar.pldd_imp': ['implant', { gas: 'BF₃', ion: 'BF₂⁺', energy: '1~3 keV', dose: '약 1×10¹⁵ /cm²' }],
    'planar.sp_dep': ['cvd', { gas: 'TEOS / SiH₂Cl₂ + NH₃', temp: '~600°C', proc: 'Oxide/SiN Spacer Dep', cond: '약 30nm' }],
    'planar.sp_etch': ['etch', { film: 'Spacer 막 윗면·바닥', gas: 'CF₄ / CHF₃ / Ar', stop: 'Si·Poly', desc: '평평한 곳만 깎여 Gate 옆벽에 Spacer가 남는다.' }],
    'planar.nsd_imp': ['implant', { gas: 'AsH₃', ion: 'As⁺ (비소)', energy: '10~20 keV', dose: '약 3×10¹⁵ /cm²' }],
    'planar.psd_imp': ['implant', { gas: 'BF₃', ion: 'B⁺ (붕소)', energy: '수 keV', dose: '약 3×10¹⁵ /cm²' }],
    'planar.sd_ann': ['rta', { proc: 'Spike Anneal', cond: '1050°C, 정점에서 1초 미만', desc: '도펀트를 활성화하되 옆으로 퍼지는 것은 최소로.' }],
    'planar.sal_pre': ['clean', { kind: 'hf', cond: '희석 HF', desc: 'Native Oxide가 남으면 실리사이드가 고르게 생기지 않는다. Q-time 시작.' }],
    'planar.sal_dep': ['pvd', { b: ['NiPt Dep', 'NiPt PVD 약 10nm', 'Pt가 NiSi를 열에 안정하게 한다.'] }],
    'planar.sal_ann': ['rta', { proc: '실리사이드 Anneal', cond: '약 300°C → 450°C 2단계', desc: 'Ni가 Si와 닿은 곳에서만 NiSi가 된다.' }],
    'planar.sal_strip': ['clean', { kind: 'hf', cond: 'SPM 계열 약액', desc: '반응하지 않은 금속만 녹여 낸다 — 마스크 없이 정렬되는 Salicide.' }],
    'planar.ct_ph': ['photo', AR],
    'planar.ct_ovl': ['metro', { kind: 'overlay' }],
    'planar.ct_etch': ['etch', { film: 'Contact (ILD Oxide → CESL)', gas: 'C₄F₆ / Ar / O₂', stop: 'CESL → 실리사이드', desc: 'CESL에서 한 번 멈춘 뒤 얇게 뚫어 실리사이드를 상하지 않게 한다.' }],
    'planar.ct_bar': ['pvd', { b: ['Ti Dep', 'Ti PVD 수 nm', '접촉 저항을 낮춘다.'], s: ['TiN Barrier', 'TiN CVD', 'WF₆가 아래로 스며들지 않게'] }],
    'planar.ct_fill': ['mcvd', { temp: '400°C', nuc: ['핵생성층', 'WF₆ + SiH₄', '얇은 W 씨앗층'], bulk: ['벌크 W 충전', 'WF₆ + H₂', 'Contact 구멍을 텅스텐으로 채운다.'] }],
    'planar.ct_cmp': ['cmp', { s1: 'W 슬러리', s2: 'Barrier 슬러리' }],
    'planar.m1_ph': ['photo', AR],
    'planar.m1_etch': ['etch', { film: 'low-k M1 Trench', gas: 'C₄F₈ / N₂ / Ar', stop: 'SiCN' }]
  });
  // FinFET Step 중 이름(raw)과 장비 그룹이 같은 것
  const sameFin = st => { if (!st.raw || st.tech === 'finfet') return null; const f = F.ROUTE.find(r => r.raw === st.raw); return f && f.group === st.group ? MAP[st.raw] : null; };
  const GROUP_DEFAULT = {
    DIF: ['furnace', { proc: '열처리', cond: '모니터 조건' }], CLN: ['clean', {}], PHO: ['photo', { litho: 'ArF' }], EUV: ['photo', { litho: 'EUV' }],
    ETC: ['etch', { film: '모니터 막', gas: '표준 가스' }], IMP: ['implant', { gas: 'BF₃', ion: 'B⁺', energy: '표준', dose: '표준' }], SRT: ['sorter', {}],
    CVD: ['cvd', { gas: '표준 전구체', proc: '모니터 막 Dep' }], MET: ['pvd', { b: ['모니터 막 Dep', 'PVD', ''] }], CMP: ['cmp', { s1: '표준 슬러리', s2: '표준 슬러리' }], MEA: ['metro', { kind: 'cd' }]
  };
  const TPL_NAME = { photo: 'Photo (Track + Scanner)', etch: '플라즈마 Etch (클러스터 툴)', strip: 'PR 제거·Clean', clean: 'Wet Clean', furnace: 'Batch Furnace', rta: '급속 열처리 (RTA)', cvd: 'CVD', ald: 'ALD (원자층 Dep)', epi: '선택적 Epi 성장', implant: 'Implant', pvd: 'PVD (스퍼터)', mcvd: '금속 CVD', ecp: '구리 전해Plating', cmp: 'CMP', metro: 'Metrology·검사', sorter: 'Wafer Sorter' };

  function subSteps(st) {
    let m = MAP[st.key] || sameFin(st);
    if (st.measures && !m) m = ['metro', { kind: /OVL/.test(st.measures) ? 'overlay' : st.measures === 'DEFECT' ? 'defect' : st.measures === 'WAT-VTH' ? 'wat' : 'cd' }];
    if (st.qualFor && !st.pin) m = MAP.qual_meas;
    if (!m) m = GROUP_DEFAULT[st.group];
    const [tpl, p] = m;
    const list = T[tpl](p || {});
    const tot = list.reduce((a, s) => a + s.w, 0);
    let acc = 0;
    list.forEach(s => { s.f0 = acc / tot; acc += s.w; s.f1 = acc / tot; });
    return { tpl, list, batch: tpl === 'furnace' || tpl === 'sorter' };
  }
  F.subSteps = subSteps;

  // ---------------- 미니 애니메이션 ----------------
  const OPEN = [[70, 110], [170, 210], [270, 310]];
  const COLORS = { si: '#AEB8C2', film: '#C9D6DC', pr: '#E3AA14', ox: '#E6E0CC', metal: '#CF7A3C', w: '#69778A', plasma: '#8E59C9' };
  function filmColor(tpl, key) {
    if (/cu|ecp|m\d_bar/.test(key || '')) return COLORS.metal;
    if (tpl === 'mcvd' || tpl === 'pvd') return COLORS.w;
    return COLORS.film;
  }
  function drawAnim(cv, anim, t, tpl, key, live) {
    const cx = cv.getContext('2d');
    const r = cv.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = r.width, H = r.height;
    cx.setTransform(dpr * W / 380, 0, 0, dpr * H / 180, 0, 0);
    cx.clearRect(0, 0, 380, 180);
    cx.fillStyle = '#FBFCFD'; cx.fillRect(0, 0, 380, 180);
    const e = x => x * x * (3 - 2 * x);
    const base = 140;
    const fc = filmColor(tpl, key);
    // 공통: 기판 + 막
    const layer = (y, h, col, x0, x1) => { cx.fillStyle = col; cx.fillRect(x0 || 20, y, (x1 || 360) - (x0 || 20), h); };
    const substrate = () => layer(base, 30, COLORS.si);
    const film = (h) => layer(base - h, h, fc);
    const resist = (patterned, h) => {
      cx.fillStyle = COLORS.pr;
      if (!patterned) cx.fillRect(20, base - 20 - (h || 14), 340, h || 14);
      else { let x = 20; OPEN.forEach(([a, b]) => { cx.fillRect(x, base - 20 - (h || 14), a - x, h || 14); x = b; }); cx.fillRect(x, base - 20 - (h || 14), 360 - x, h || 14); }
    };
    const label = (s, x, y, col) => { cx.fillStyle = col || '#5D6A77'; cx.font = `500 10px ${FONT}`; cx.fillText(s, x, y); };
    const dots = (n, col, fn) => { cx.fillStyle = col; for (let i = 0; i < n; i++) { const [x, y, rr] = fn(i); cx.beginPath(); cx.arc(x, y, rr || 2, 0, Math.PI * 2); cx.fill(); } };
    substrate();
    switch (anim) {
      case 'vapor': film(20); dots(30, 'rgba(47,127,193,.6)', i => [30 + (i * 53) % 320, 20 + ((t * 120 + i * 37) % 95), 2]); label('HMDS 증기', 24, 16); break;
      case 'coatThin': case 'coat': {
        film(20);
        const h = (anim === 'coat' ? 14 : 5) * e(Math.min(1, t * 1.4));
        cx.fillStyle = anim === 'coat' ? COLORS.pr : '#7A8FA0';
        cx.fillRect(20, base - 20 - h, 340, h);
        cx.strokeStyle = '#5D6A77'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(190, 40, 16, t * 12, t * 12 + 4.5); cx.stroke();
        label('스핀', 212, 44); dots(1, anim === 'coat' ? COLORS.pr : '#7A8FA0', () => [190, 60 + t * 50, 4]);
        break;
      }
      case 'bake': case 'heat': case 'anneal': {
        film(20); if (tpl === 'photo') resist(false);
        const glow = anim === 'anneal' ? 0.55 : 0.35;
        cx.fillStyle = `rgba(224,106,27,${glow * (0.6 + 0.4 * Math.sin(t * 12))})`; cx.fillRect(20, base + 30, 340, 8);
        cx.fillStyle = '#E3E8EC'; cx.fillRect(330, 20, 10, 80); cx.fillStyle = '#E26A1B'; const lv = anim === 'heat' ? e(t) : 0.8; cx.fillRect(330, 20 + 80 * (1 - lv), 10, 80 * lv);
        label(anim === 'heat' ? '승온' : anim === 'anneal' ? '고온 유지' : '핫플레이트', 24, 16); break;
      }
      case 'cool': film(20); cx.fillStyle = '#E3E8EC'; cx.fillRect(330, 20, 10, 80); cx.fillStyle = '#2F7FC1'; cx.fillRect(330, 20 + 80 * e(t), 10, 80 * (1 - e(t))); label('냉각', 24, 16); break;
      case 'align': {
        film(20); resist(false);
        const d = 40 * (1 - e(Math.min(1, t * 1.3)));
        cx.strokeStyle = '#1F4FD8'; cx.lineWidth = 1.5;
        [[100, 60], [280, 60]].forEach(([x, y]) => { cx.strokeRect(x - 8 + d, y - 8, 16, 16); cx.beginPath(); cx.moveTo(x - 12, y); cx.lineTo(x + 12, y); cx.moveTo(x, y - 12); cx.lineTo(x, y + 12); cx.stroke(); });
        label('얼라인 마크 맞추기', 24, 16); break;
      }
      case 'expose': {
        film(20); resist(false);
        cx.fillStyle = '#3A4754'; let x = 20; OPEN.forEach(([a, b]) => { cx.fillRect(x, 40, a - x, 6); x = b; }); cx.fillRect(x, 40, 360 - x, 6);
        label('Reticle (1/4 축소 투영)', 24, 34);
        const sweep = 20 + 340 * t;
        cx.fillStyle = 'rgba(123,92,230,.35)';
        OPEN.forEach(([a, b]) => { if (a < sweep) cx.fillRect(a, 46, Math.min(b, sweep) - a, base - 20 - 46); });
        cx.fillStyle = 'rgba(123,92,230,.5)';
        OPEN.forEach(([a, b]) => { if (a < sweep) cx.fillRect(a, base - 34, Math.min(b, sweep) - a, 14); });
        break;
      }
      case 'develop': {
        film(20);
        cx.fillStyle = COLORS.pr; let x = 20;
        OPEN.forEach(([a, b]) => { cx.fillRect(x, base - 34, a - x, 14); x = b; }); cx.fillRect(x, base - 34, 360 - x, 14);
        cx.fillStyle = `rgba(227,170,20,${1 - e(t)})`; OPEN.forEach(([a, b]) => cx.fillRect(a, base - 34, b - a, 14));
        cx.fillStyle = 'rgba(47,127,193,.18)'; cx.fillRect(20, base - 50, 340, 16); label('현상액 퍼들', 24, 16); break;
      }
      case 'rinse': case 'wet': case 'dry': {
        film(20); if (tpl === 'photo') resist(true);
        if (anim !== 'dry') { cx.fillStyle = anim === 'wet' ? 'rgba(47,127,193,.25)' : 'rgba(47,127,193,.15)'; cx.fillRect(20, base - 60, 340, 40); }
        dots(anim === 'dry' ? 10 : 24, anim === 'dry' ? 'rgba(150,160,170,.7)' : 'rgba(47,127,193,.7)', i => [30 + (i * 47 + t * (anim === 'dry' ? 400 : 60)) % 330, 30 + ((t * 90 + i * 29) % 70), 2.5]);
        label(anim === 'wet' ? '약액' : anim === 'dry' ? '건조' : 'DI 린스', 24, 16); break;
      }
      case 'measure': case 'scan': case 'overlay': case 'map': case 'upload': case 'probe': {
        film(20); if (tpl === 'photo' || tpl === 'metro') resist(true);
        if (anim === 'upload') {
          cx.fillStyle = '#1F4FD8'; for (let i = 0; i < 4; i++) { const y = 120 - ((t * 120 + i * 30) % 100); cx.fillRect(186, y, 8, 8); }
          label('EAP → 생산실행·SPC·R2R', 200, 30, '#1F4FD8');
        } else if (anim === 'probe') {
          cx.strokeStyle = '#3A4754'; cx.lineWidth = 1.5; const dn = 10 * Math.min(1, t * 3);
          for (let i = 0; i < 6; i++) { cx.beginPath(); cx.moveTo(110 + i * 30, 30); cx.lineTo(120 + i * 30, base - 34 + dn); cx.stroke(); }
          label('프로브 카드', 24, 16);
        } else if (anim === 'map') {
          cx.fillStyle = '#E9EDF0'; cx.beginPath(); cx.arc(190, 70, 50, 0, Math.PI * 2); cx.fill();
          dots(Math.floor(t * 14), '#E03131', i => [160 + (i * 37) % 60, 40 + (i * 23) % 60, 2.5]);
        } else {
          const x = 20 + 340 * (anim === 'overlay' ? 0.5 + 0.3 * Math.sin(t * 6) : t);
          cx.strokeStyle = anim === 'scan' ? 'rgba(224,49,49,.7)' : 'rgba(31,79,216,.8)'; cx.lineWidth = 2;
          cx.beginPath(); cx.moveTo(x, 20); cx.lineTo(x, base - 20); cx.stroke();
          if (anim === 'overlay') { cx.strokeStyle = '#1F4FD8'; cx.strokeRect(170, 50, 40, 40); cx.strokeStyle = '#E26A1B'; cx.strokeRect(176 + 3 * Math.sin(t * 6), 56, 28, 28); label('층간 마크 차이', 216, 74); }
        }
        break;
      }
      case 'pump': case 'move': case 'purge': case 'load': {
        film(20);
        if (anim === 'pump') { dots(20, 'rgba(93,106,119,.6)', i => [40 + (i * 61) % 300, 30 + ((i * 17 + t * 200) % 90), 2]); cx.strokeStyle = '#5D6A77'; cx.lineWidth = 2; cx.beginPath(); cx.arc(330, 50, 16, Math.PI, Math.PI * 2); cx.stroke(); const a = Math.PI + Math.PI * (1 - e(t)); cx.beginPath(); cx.moveTo(330, 50); cx.lineTo(330 + Math.cos(a) * 14, 50 + Math.sin(a) * 14); cx.stroke(); label('압력 ↓', 312, 74); }
        else if (anim === 'purge') { dots(24, 'rgba(150,160,170,.6)', i => [20 + ((t * 300 + i * 41) % 340), 30 + (i * 13) % 90, 2]); label('N₂ 퍼지', 24, 16); }
        else { cx.fillStyle = '#5D6A77'; cx.fillRect(40 + 260 * e(t), 60, 40, 6); label(anim === 'load' ? '보트 장입' : 'Wafer 이송', 24, 16); }
        break;
      }
      case 'gas': case 'pulseA': case 'pulseB': {
        film(20);
        const col = anim === 'pulseB' ? 'rgba(46,160,90,.75)' : anim === 'pulseA' ? 'rgba(178,58,110,.75)' : 'rgba(30,127,134,.6)';
        cx.fillStyle = '#C3CBD3'; cx.fillRect(40, 24, 300, 8); label('샤워헤드', 24, 16);
        dots(36, col, i => [44 + (i * 8.3) % 296, 34 + ((t * 140 + i * 11) % (base - 60)), 2.2]);
        if (anim !== 'gas') { cx.fillStyle = col; for (let x = 20; x < 360; x += 8) cx.fillRect(x, base - 22, 6, 2 * e(t)); }
        break;
      }
      case 'plasma': case 'ash': {
        film(20); if (anim === 'ash') { cx.fillStyle = `rgba(227,170,20,${1 - e(t)})`; cx.fillRect(20, base - 34, 340, 14); }
        const g = 0.25 + 0.15 * Math.sin(t * 20);
        const grd = cx.createLinearGradient(0, 30, 0, base - 20); grd.addColorStop(0, `rgba(142,89,201,${g})`); grd.addColorStop(1, 'rgba(142,89,201,0)');
        cx.fillStyle = grd; cx.fillRect(20, 30, 340, base - 50); label(anim === 'ash' ? 'O₂ 플라즈마 Ashing' : '플라즈마', 24, 16);
        break;
      }
      case 'etch': case 'etch2': case 'isoetch': {
        film(40);
        cx.fillStyle = COLORS.pr; let x = 20;
        OPEN.forEach(([a, b]) => { cx.fillRect(x, base - 54, a - x, 14); x = b; }); cx.fillRect(x, base - 54, 360 - x, 14);
        const depth = 40 * (anim === 'etch2' ? 1 : e(Math.min(1, t * 1.2)));
        cx.fillStyle = '#FBFCFD';
        OPEN.forEach(([a, b]) => {
          if (anim === 'isoetch') { cx.beginPath(); cx.ellipse((a + b) / 2, base - 40, (b - a) / 2 + depth * 0.5, depth, 0, 0, Math.PI); cx.fill(); }
          else cx.fillRect(a, base - 40, b - a, depth);
        });
        cx.fillStyle = `rgba(142,89,201,${0.15 + 0.1 * Math.sin(t * 18)})`; cx.fillRect(20, 20, 340, base - 74);
        dots(18, 'rgba(142,89,201,.8)', i => { const [a, b] = OPEN[i % 3]; return [a + ((i * 13) % (b - a)), 24 + ((t * 300 + i * 31) % (base - 64)), 1.8]; });
        label(anim === 'etch2' ? '오버에치' : '이온 ↓ + 라디칼', 24, 16); break;
      }
      case 'endpoint': {
        film(20);
        cx.strokeStyle = '#E8ECEF'; cx.strokeRect(60, 24, 260, 90);
        cx.strokeStyle = '#8E59C9'; cx.lineWidth = 2; cx.beginPath();
        for (let i = 0; i <= 100; i++) { const xx = 60 + i * 2.6, f = i / 100; const y = f < Math.min(t, 0.65) ? 50 : f < t ? 90 : null; if (y === null) break; i ? cx.lineTo(xx, y + Math.sin(i) * 1.5) : cx.moveTo(xx, y); }
        cx.stroke(); label('발광 세기 (특정 파장)', 64, 20); if (t > 0.65) label('← 종료점', 232, 86, '#8E59C9');
        break;
      }
      case 'dep': case 'depF': case 'oxide': case 'epi': case 'sputter': case 'fill': {
        film(20);
        const h = 18 * e(Math.min(1, t * 1.2));
        if (anim === 'epi') {
          cx.fillStyle = key === 'p_epi' ? '#D48AA8' : '#6F8FD6';
          OPEN.forEach(([a, b]) => { cx.beginPath(); cx.moveTo(a, base - 20); cx.lineTo(b, base - 20); cx.lineTo(b - 6, base - 20 - h * 1.2); cx.lineTo((a + b) / 2, base - 26 - h * 1.5); cx.lineTo(a + 6, base - 20 - h * 1.2); cx.closePath(); cx.fill(); });
          label('실리콘 위에서만 성장', 24, 16);
        } else if (anim === 'fill') {
          cx.fillStyle = '#FBFCFD'; OPEN.forEach(([a, b]) => cx.fillRect(a, base - 20, b - a, 20));
          cx.fillStyle = fc; OPEN.forEach(([a, b]) => cx.fillRect(a, base - 20 * e(Math.min(1, t * 1.3)), b - a, 20 * e(Math.min(1, t * 1.3))));
          cx.fillRect(20, base - 20 - 6 * Math.max(0, t - 0.7) / 0.3, 340, 6 * Math.max(0, t - 0.7) / 0.3);
          label('홈 채우기', 24, 16);
        } else {
          cx.fillStyle = anim === 'oxide' ? COLORS.ox : anim === 'depF' ? '#C47F4E' : anim === 'sputter' ? fc : '#9FC3CC';
          cx.fillRect(20, base - 20 - h, 340, h);
          dots(24, 'rgba(30,127,134,.55)', i => [24 + (i * 14) % 336, 26 + ((t * 120 + i * 9) % (base - 50 - h)), 2]);
          label(anim === 'sputter' ? '타깃에서 튀어나온 원자' : anim === 'oxide' ? 'O₂ → SiO₂' : 'Dep', 24, 16);
        }
        break;
      }
      case 'ald': {
        film(20);
        const n = Math.floor(t * 12);
        for (let k = 0; k < n; k++) { cx.fillStyle = k % 2 ? '#7FB4A0' : '#9FC8B6'; cx.fillRect(20, base - 22 - k * 1.6, 340, 1.6); }
        label(`사이클 ${n}`, 24, 16); break;
      }
      case 'implant': {
        film(20); resist(true);
        cx.fillStyle = `rgba(178,58,110,${0.15 + 0.35 * e(t)})`; OPEN.forEach(([a, b]) => cx.fillRect(a, base - 20, b - a, 30));
        dots(30, 'rgba(178,58,110,.85)', i => { const [a, b] = OPEN[i % 3]; return [a + (i * 7) % (b - a), 20 + ((t * 280 + i * 23) % (base - 40)), 1.8]; });
        label('이온 빔', 24, 16); break;
      }
      case 'beam': {
        film(20);
        cx.strokeStyle = 'rgba(178,58,110,.8)'; cx.lineWidth = 3;
        cx.beginPath(); cx.moveTo(30, 40); cx.quadraticCurveTo(190, 40 - 30 * Math.sin(t * 3), 350, 60); cx.stroke();
        label('질량 분석 → 가속', 24, 16); break;
      }
      case 'polish': case 'polish2': {
        const h = 20 + 12 * (1 - e(t)) * (anim === 'polish' ? 1 : 0.1);
        film(h);
        cx.fillStyle = '#3F7D3A'; cx.fillRect(20, base - h - 14, 340, 10);
        cx.fillStyle = 'rgba(255,255,255,.4)'; for (let x = 20 + (t * 600) % 30; x < 360; x += 30) cx.fillRect(x, base - h - 14, 12, 10);
        dots(20, 'rgba(200,200,200,.9)', i => [24 + (i * 17 + t * 200) % 336, base - h - 3, 1.5]);
        label(anim === 'polish' ? 'Polish 패드 + 슬러리' : '버핑', 24, 16); break;
      }
      case 'brush': {
        film(20);
        [120, 260].forEach(x => { cx.strokeStyle = '#B7C1CA'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, 70, 22, 0, Math.PI * 2); cx.stroke(); for (let k = 0; k < 8; k++) { const a = t * 10 + k * Math.PI / 4; cx.beginPath(); cx.moveTo(x, 70); cx.lineTo(x + Math.cos(a) * 22, 70 + Math.sin(a) * 22); cx.stroke(); } });
        label('PVA 브러시', 24, 16); break;
      }
      case 'plate': {
        film(20);
        cx.fillStyle = '#FBFCFD'; OPEN.forEach(([a, b]) => cx.fillRect(a, base - 20, b - a, 20));
        const f = e(Math.min(1, t * 1.2));
        cx.fillStyle = COLORS.metal;
        OPEN.forEach(([a, b]) => cx.fillRect(a, base - 20 * f, b - a, 20 * f));
        if (t > 0.6) cx.fillRect(20, base - 20 - 8 * (t - 0.6) / 0.4, 340, 8 * (t - 0.6) / 0.4);
        cx.fillStyle = 'rgba(47,127,193,.15)'; cx.fillRect(20, 30, 340, base - 70);
        label('Cu²⁺ + 2e⁻ → Cu (바닥부터)', 24, 16); break;
      }
      case 'furnace': {
        cx.clearRect(0, 0, 380, 180); cx.fillStyle = '#FBFCFD'; cx.fillRect(0, 0, 380, 180);
        cx.fillStyle = `rgba(180,88,62,${0.25 + 0.1 * Math.sin(t * 10)})`; cx.fillRect(150, 20, 80, 150);
        cx.strokeStyle = '#B4583E'; cx.strokeRect(150, 20, 80, 150);
        cx.fillStyle = '#6E7C89'; for (let k = 0; k < 20; k++) cx.fillRect(160, 30 + k * 7, 60, 2);
        label('석영 튜브 + 보트', 240, 40); break;
      }
      case 'clock': {
        film(20);
        cx.strokeStyle = '#E26A1B'; cx.lineWidth = 2; cx.beginPath(); cx.arc(190, 70, 30, 0, Math.PI * 2); cx.stroke();
        const a = -Math.PI / 2 + t * Math.PI * 2; cx.beginPath(); cx.moveTo(190, 70); cx.lineTo(190 + Math.cos(a) * 24, 70 + Math.sin(a) * 24); cx.stroke();
        label('Q-time 시작', 232, 74, '#E26A1B'); break;
      }
      case 'sort': {
        cx.clearRect(0, 0, 380, 180); cx.fillStyle = '#FBFCFD'; cx.fillRect(0, 0, 380, 180);
        [[60, 'FOUP A'], [260, 'FOUP B']].forEach(([x, n]) => { cx.strokeStyle = '#5D6A77'; cx.strokeRect(x, 30, 60, 120); label(n, x + 10, 24); for (let k = 0; k < 12; k++) { cx.fillStyle = '#E3E8EC'; cx.fillRect(x + 6, 36 + k * 9, 48, 3); } });
        const ph = t * 4 % 1, k = Math.floor(t * 4) * 2 + 1;
        cx.fillStyle = '#1F4FD8'; cx.fillRect(66 + 200 * e(ph), 36 + k * 9, 48, 3);
        break;
      }
      default: film(20);
    }
    if (live) { cx.fillStyle = '#1F4FD8'; cx.font = `600 10px ${FONT}`; cx.fillText('● 실제 진행 위치', 270, 172); }
  }
  F.drawProcAnim = drawAnim;
  F.TPL_NAME = TPL_NAME;

  // ---------------- 창 ----------------
  const dlg = $('dlg-step');
  const D = { step: null, list: [], tpl: '', i: 0, play: true, follow: false, dur: 4500, t0: performance.now(), raf: 0, lotId: null, tool: null, pausedByMe: false };

  function setStep(step) {
    D.step = step;
    const s = subSteps(step);
    D.list = s.list; D.tpl = s.tpl; D.batch = s.batch; D.i = 0; D.t0 = performance.now();
    render();
  }
  function show() {
    if (!dlg.open) {
      dlg.showModal();
      if ($('sd-pause').checked && !F.isPaused()) { F.setPaused(true); D.pausedByMe = true; }
    }
    cancelAnimationFrame(D.raf);
    D.raf = requestAnimationFrame(loop);
  }
  function open(step, lot) {
    if (!step) return;
    D.lotId = lot ? lot.id : null;
    D.tool = null;
    setStep(step);
    show();
  }
  // 장비를 눌렀을 때: Lot이 없어도 이 장비가 맡는 공정을 고를 수 있다
  function openTool(tool) {
    D.tool = tool;
    D.lotId = tool.cur ? tool.cur.id : null;
    const cur = tool.cur && F.curStep(tool.cur);
    const list = F.ALL_STEPS.filter(s => s.group === tool.group);
    setStep(cur || list[0] || F.ROUTE[0]);
    show();
  }
  F.stepDetail = { open, openTool, close: () => dlg.close() };
  dlg.addEventListener('close', () => {
    cancelAnimationFrame(D.raf);
    if (D.pausedByMe) { F.setPaused(false); D.pausedByMe = false; }
  });
  $('sd-pause').addEventListener('change', e => {
    if (e.target.checked && !F.isPaused()) { F.setPaused(true); D.pausedByMe = true; }
    if (!e.target.checked && D.pausedByMe) { F.setPaused(false); D.pausedByMe = false; }
  });
  $('sd-speed').addEventListener('change', e => { D.dur = +e.target.value; D.t0 = performance.now(); });
  $('sd-pick').addEventListener('change', e => { const st = F.ALL_STEPS[+e.target.value]; if (st) setStep(st); });
  $('sd-close').addEventListener('click', () => dlg.close());
  $('sd-play').addEventListener('click', () => { D.play = !D.play; $('sd-play').textContent = D.play ? '❚❚' : '▶'; D.t0 = performance.now(); });
  $('sd-follow').addEventListener('change', e => (D.follow = e.target.checked));
  $('sd-follow').checked = false;
  $('sd-steps').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; D.i = +li.dataset.i; D.t0 = performance.now(); D.play = false; $('sd-play').textContent = '▶'; renderSub(); });
  const routeOf = () => { const l = D.lotId && F.lotById(D.lotId); return l ? l.route : F.routeOf(D.step.tech || 'finfet'); };
  function nav(d) {
    const r = routeOf();
    let i = r.indexOf(D.step);
    if (i < 0) i = r.findIndex(s => s.key === D.step.key && !!s.rework === !!D.step.rework);
    const n = r[Math.max(0, Math.min(r.length - 1, i + d))];
    if (n && n !== D.step) setStep(n);
  }
  $('sd-prev').addEventListener('click', () => nav(-1));
  $('sd-next').addEventListener('click', () => nav(1));
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') nav(1); if (e.key === 'ArrowLeft') nav(-1); });

  function render() {
    const s = D.step, g = G[s.group];
    $('sd-title').textContent = `${s.no ? s.no + '. ' : ''}${s.name}`;
    const T = F.TECHS[s.tech || 'finfet'];
    $('sd-sub').innerHTML = `<span class="tech-chip" style="background:${T.color}">${T.name}</span> <span class="chip" style="background:${g.color}">${g.name}</span> ${TPL_NAME[D.tpl] || ''} · 8대 분류: ${CATS[s.cat] ? CATS[s.cat].name : '—'} · 실제 소요 약 ${s.real || '—'}${s.rework ? ' · <b class="rwk">끼어든 Step</b>' : ''}`;
    $('sd-detail').textContent = s.detail || '';
    $('sd-steps').innerHTML = D.list.map((x, i) => `<li data-i="${i}"><b>${x.name}</b><small>${x.module || ''}</small></li>`).join('');
    // 같은 장비 그룹이 맡는 Step 고르기
    const grpSteps = F.ALL_STEPS.map((r, i) => [r, i]).filter(([r]) => r.group === s.group);
    $('sd-pick').innerHTML = F.TECH_ORDER.map(t => `<optgroup label="${F.TECHS[t].name}">` + grpSteps.filter(([r]) => r.tech === t).map(([r, i]) => `<option value="${i}" ${r.key === s.key && !s.rework ? 'selected' : ''}>${r.no}. ${r.name}</option>`).join('') + '</optgroup>').join('') + (s.rework || !s.no ? `<option selected>${s.name}</option>` : '');
    $('sd-pick-cap').textContent = `${G[s.group].name} 장비가 맡는 Step: ${F.TECH_ORDER.map(t => `${F.TECHS[t].short} ${grpSteps.filter(([r]) => r.tech === t).length}`).join(' · ')}`;
    $('sd-info').innerHTML = (D.tool ? toolHtml(D.tool) : '') + infoHtml(s);
    renderSub();
  }
  function renderSub(liveIdx) {
    const x = D.list[D.i];
    [...$('sd-steps').children].forEach((li, i) => { li.classList.toggle('on', i === D.i); li.classList.toggle('live', i === liveIdx); });
    $('sd-pos').textContent = `${D.i + 1} / ${D.list.length}`;
    $('sd-name').textContent = x.name;
    $('sd-cond').innerHTML = `<div><dt>장비 모듈</dt><dd>${x.module || '—'}</dd></div><div><dt>대표 조건</dt><dd>${x.cond || '—'}</dd></div>`;
    $('sd-desc').textContent = x.desc || '';
  }

  function toolHtml(t) {
    const ko = F.STATE_KO || {};
    const cur = t.cur ? `${t.cur.id} · ${F.curStep(t.cur).name} · ${t.phase === 'run' ? `Wafer ${Math.min(t.cur.wafers, Math.floor(t.progress * t.cur.wafers) + 1)}/${t.cur.wafers}` : 'TrackIn'}` : '없음';
    const ports = t.ports.map(p => `${p.id.split('-').pop()}: ${p.lot ? (p.lot.empty ? '빈 FOUP' : p.lot.id) : p.reserved ? '예약 ' + p.reserved : '비어 있음'}`).join(' / ');
    const fdc = t.fdc ? (t.fdc.warned ? '경고 — 추세 감시 중' : t.fdc.fault && t.fdc.fault.level > 0.6 ? '변동 증가' : '정상') : '—';
    return `<div class="sd-tool"><h4>${t.id}</h4><dl>
      <div><dt>E10 상태</dt><dd>${t.state} — ${ko[t.state] || ''}${t.pendingDown ? ' (정지 예정)' : ''}</dd></div>
      <div><dt>처리 중</dt><dd>${cur}</dd></div>
      <div><dt>Load Port</dt><dd>${ports}</dd></div>
      <div><dt>PM 카운터</dt><dd>${t.wafersPM}/${t.pmLimit}장 (${Math.round(t.wafersPM / t.pmLimit * 100)}%)</dd></div>
      <div><dt>FDC</dt><dd>${fdc}</dd></div>
      ${t.reticle ? `<div><dt>장착 Reticle</dt><dd>${F.retName(t.reticle)}</dd></div>` : ''}
      <div><dt>가동률</dt><dd>${Math.round(t.prdTime / Math.max(1, t.upTime) * 100)}% · 처리 ${t.moves} Lot</dd></div>
    </dl></div>`;
  }
  function infoHtml(s) {
    const rows = [];
    const tools = L.toolsByGroup[s.group] || [];
    rows.push(['장비 그룹', `${G[s.group].name} ${tools.length}대 (${tools.map(t => t.id).join(', ')})`]);
    rows.push(['Recipe (PPID)', `${s.group}-${(s.key || s.cat).toUpperCase()}${s.rework ? '-RW' : ''} — RMS가 TrackIn 때 버전·체크섬 확인`]);
    if (s.ctl) {
      const d = F.CTL[s.ctl], est = F.CIM.ctl[s.ctl].est;
      rows.push(['R2R 조작 변수', `${d.knob} (기본 ${d.u0} ${d.ku}) → ${d.out} 목표 ${d.target} ${d.ou}, 관리한계 ±${d.spec}`]);
      rows.push(['R2R 피드백', d.meas === 'VM' ? '공정 직후 VM 예측값으로 갱신' : '다음 Metrology Step의 실측값으로 갱신']);
      if (d.ff) rows.push(['피드포워드', `앞 공정 ${F.CTL[d.ff.from].out} 값을 반영`]);
      const ks = Object.keys(est);
      if (ks.length) rows.push(['장비별 오프셋 추정', ks.map(k => `${k} ${(est[k] - d.cNom >= 0 ? '+' : '')}${(est[k] - d.cNom).toFixed(2)}`).join(', ')]);
    }
    const sd = F.SENSORS[s.group];
    rows.push(['FDC 감시 센서', `${sd.name} (${sd.unit}) — 경고 ±${sd.tol}, 알람 ±${(sd.tol * 1.6).toFixed(2)}`]);
    if (s.measures) {
      const d = F.CTL[s.measures] || F.SPCDEF[s.measures];
      rows.push(['Metrology·SPC', `${d.name} ${d.out} (${d.ou})${s.rwTo ? ' — 이탈 시 Rework 또는 Split' : s.scrap ? ' — 이탈 시 Defect 리뷰·Scrap 판정' : ''}${s.sample ? ` · 샘플링 ${Math.round(s.sample * 100)}%` : ''}`]);
    }
    if (s.qStart) rows.push(['Q-time', '이 Step이 끝나면 다음 공정까지 제한 시간 시작']);
    if (s.qLimit) rows.push(['Q-time', `앞 Step 종료 후 ${s.qLimit}초(시뮬) 안에 투입해야 함 — 넘기면 Re-clean`]);
    if (s.pin) rows.push(['지정 장비', `${s.pin}만 처리 (PM 인증)`]);
    return `<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div id="sd-live"></div>`;
  }

  // 지금 이 Step을 처리 중인 Lot
  function liveLots() {
    const s = D.step;
    return S.lots.filter(l => F.isWip(l) || l.monitor).map(l => {
      const c = F.curStep(l);
      if (!c || (c !== s && !(c.key === s.key && !!c.rework === !!s.rework))) return null;
      return l;
    }).filter(Boolean);
  }
  function liveSub(l) {
    const t = l.tool;
    if (!t || t.phase !== 'run') return { idx: 0, w: 0, txt: 'TrackIn·Recipe 다운로드' };
    let f, w = 0;
    if (D.batch) f = t.progress;
    else { const pos = t.progress * l.wafers; w = Math.min(l.wafers, Math.floor(pos) + 1); f = pos - Math.floor(pos); }
    const idx = Math.max(0, D.list.findIndex(x => f >= x.f0 && f < x.f1));
    return { idx, w, f };
  }
  let liveAcc = 0;
  function loop(now) {
    if (!dlg.open) return;
    const lots = liveLots();
    const proc = lots.filter(l => l.state === 'PROC');
    let liveIdx = null, livePhase = null;
    if (proc.length) {
      const ls = liveSub(proc[0]);
      liveIdx = ls.idx;
      if (D.follow && ls.f !== undefined) { const x = D.list[ls.idx]; livePhase = (ls.f - x.f0) / (x.f1 - x.f0); }
    }
    if (D.follow && liveIdx !== null) {
      if (D.i !== liveIdx) { D.i = liveIdx; renderSub(liveIdx); }
    } else if (D.play && now - D.t0 > D.dur) {
      D.i = (D.i + 1) % D.list.length; D.t0 = now; renderSub(liveIdx);
    }
    if (liveIdx !== D._liveShown) {
      D._liveShown = liveIdx;
      [...$('sd-steps').children].forEach((li, i) => li.classList.toggle('live', i === liveIdx));
    }
    const t = livePhase !== null ? Math.max(0, Math.min(0.999, livePhase)) : Math.min(0.999, (now - D.t0) / D.dur);
    drawAnim($('sd-anim'), D.list[D.i].anim, t, D.tpl, D.step.key, livePhase !== null);
    liveAcc += 1;
    if (liveAcc % 15 === 0) {
      const box = $('sd-live');
      if (box) {
        const wait = lots.filter(l => l.state !== 'PROC');
        if (D.tool) { const tb = box.parentElement.querySelector('.sd-tool'); if (tb) tb.outerHTML = toolHtml(D.tool); }
        box.innerHTML = `<h4>지금 이 Step (Fab 전체)</h4>` + (proc.length ? proc.map(l => { const ls = liveSub(l); return `<p><b>${l.id}</b> @ ${l.tool ? l.tool.id : ''} — ${D.batch ? 'Batch' : `Wafer ${ls.w}/${l.wafers}`} · ${D.list[ls.idx].name}</p>`; }).join('') + `<p class="hint">왼쪽 목록의 "진행 중" 표시가 첫 Lot의 실제 위치입니다.${F.isPaused() ? ' Fab이 일시정지 중입니다.' : ''}</p>` : '<p class="hint">지금 이 Step을 처리 중인 Lot은 없습니다. 기본 흐름을 자동 재생합니다.</p>') +
          (wait.length ? `<p class="hint">대기·반송 중: ${wait.map(l => l.id).join(', ')}</p>` : '');
      }
    }
    D.raf = requestAnimationFrame(loop);
  }
  F.stepDetail.debug = (i, t) => { D.i = i; renderSub(); drawAnim($('sd-anim'), D.list[i].anim, t, D.tpl, D.step.key, false); };
})(window.FAB);
