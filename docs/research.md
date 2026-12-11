# 반도체 팹 시뮬레이터 — 조사 노트

이 문서는 시뮬레이터(`index.html`)가 무엇을, 어떤 근거로 표현하는지 정리한 것이다.
교과서·표준·논문·특허에서 확인한 내용과, 시뮬레이션을 위해 단순화한 부분을 구분해 적었다.

---

## 1. "8대 공정"과 실제 웨이퍼 흐름의 차이

국내에서 흔히 쓰는 8대 공정 분류는 다음 순서다.

| # | 공정 | 하는 일 |
|---|------|---------|
| 1 | 웨이퍼 제조 | 잉곳 성장 → 슬라이싱 → 연마 |
| 2 | 산화 | 실리콘 표면에 SiO₂ 절연막 성장 (건식/습식 열산화) |
| 3 | 포토 | 감광액 도포 → 노광 → 현상으로 회로 패턴 전사 |
| 4 | 식각 | 패턴 이외 영역의 막을 제거 (건식 플라즈마 / 습식) |
| 5 | 증착·이온주입 | 박막 형성(CVD/ALD/PVD), 불순물 주입으로 전기적 특성 부여 |
| 6 | 금속배선 | 소자를 금속선으로 연결 (W 플러그, Cu 다마신) |
| 7 | EDS | 웨이퍼 상태에서 칩별 전기 검사 · 수선 · 불량 마킹 |
| 8 | 패키징 | 절단 → 접착 → 연결(와이어/플립칩) → 몰딩 → 최종 검사 |

**중요한 점:** 이 순서는 "공정의 종류"를 설명하는 분류일 뿐, 웨이퍼가 한 번씩 통과하는 순서가 아니다.
실제 웨이퍼는 2~6번 공정 묶음을 레이어마다 반복한다. 이를 **재진입 흐름(re-entrant flow)** 이라고 한다.

- 한 웨이퍼는 포토 공정을 레이어마다 반복하며, 로직 공정에서는 수십 회에 이른다 (20~30회 수준이라는 자료가 많다).
- 한 특허 자료는 다층 금속 CMOS 한 장이 포토 10~30회, 식각·연마 10~20회, 이온주입 5~10회를 거친다고 추정한다.
- 즉 같은 포토 장비 그룹, 같은 세정 장비 그룹에 같은 웨이퍼가 수십 번 다시 들어온다. 이 때문에 팹은 "라인(line)"이 아니라
  장비 그룹별로 모아 둔 **잡샵(job shop)형 베이 구조**를 쓴다.
- 세정(Clean), CMP(평탄화), 계측·검사(Metrology)는 8대 공정 분류에 따로 들어가지 않지만 실제 방문 횟수는 매우 많다.

## 2. 시뮬레이터에 넣은 공정 라우트

한 Fab에서 세 공정 기술을 함께 돌린다. 실제 로직 Fab도 여러 세대 제품을 같은 장비로 섞어 만든다.

| 공정 기술 | Step | 이 시뮬레이터에서 넣은 특징 |
|---|---|---|
| FinFET 5nm | 115 | 아래 2.1 |
| GAA 3nm (나노시트) | 113 | Si/SiGe 3쌍 Superlattice Epi(저온) → 시트 SADP·적층 Etch → 저온 라이너·Anneal → Gate EUV 단일 노광 → S/D 적층 Recess → SiGe 측면 Recess·Inner Spacer ALD·Etch-back → Epi → Dummy 제거 → SiGe 선택 제거(채널 해방) → 시트를 감싸는 HfO₂·일함수 금속 → 금속 Gate 자르기(CMG, EUV) → Contact·M1·Via1·M2 EUV. EUV 7장 |
| Planar 28nm (Poly/SiON) | 76 | Pad Oxide·LPCVD Nitride → STI Etch·HDP Fill·CMP·인산 Strip → Well → SiON Gate(플라즈마 질화)·Poly → LDD 주입 → Spacer → N+/P+ S/D 주입·Spike Anneal → NiPt Dep·실리사이드 Anneal·미반응 금속 Strip → CESL·ILD·W Contact → Cu 2층. Photo는 ArF·KrF만 |

GAA 순서는 공개 발표·리뷰 논문의 일반적인 나노시트 흐름(Superlattice → Inner Spacer → Channel Release → RMG)을 따랐고, 28nm는 Gate-First Poly/SiON 저전력 공정(LP 계열)의 교과서 흐름을 따랐다. 두 Route 모두 대표 Step만 남겼다.

### 2.1 FinFET (115 스텝)

처음 버전은 교과서형 플래너 CMOS(85스텝)였고, 지금은 FinFET 흐름으로 바꿨다.
핀과 게이트는 SADP(맨드릴 옆벽 스페이서로 피치를 절반으로), M1은 LELE(두 번 노광·두 번 식각),
컨택·게이트 컨택·게이트 컷·Via1은 EUV 단일 노광이다. 게이트는 더미 폴리를 나중에 HfO₂ + 일함수 금속 + W로 바꾸는
리플레이스먼트 메탈 게이트(RMG)이고, S/D는 핀을 파낸 뒤 NMOS SiP·PMOS SiGe 에피로 채운다.

| 구간 | 대표 흐름 |
|------|-----------|
| 핀 (SADP) | 하드마스크·a-Si 맨드릴 → 맨드릴 포토 → CD 계측 → 맨드릴 식각 → 스페이서 ALD → 스페이서 식각 → 맨드릴 제거 → 핀 컷 포토·식각 → 핀 식각 |
| STI | 라이너 산화 → 유동성 CVD 갭필 → 어닐 → CMP → 산화막 리세스(핀 노출) |
| 웰 | (포토 → 주입 → 스트립) × 2 → 어닐 |
| 더미 게이트 | 세정 **[Q-time]** → 더미 산화·폴리 → SADP 게이트 패턴 → **EUV 게이트 컷** → 게이트 식각 → 스페이서 |
| S/D 에피 | (포토 → 핀 리세스 → 세정 **[Q-time]** → SiP/SiGe 에피) × 2 → 활성화 어닐 → CESL → ILD0 → CMP |
| RMG | 더미 폴리 제거 → 산화막 제거 **[Q-time]** → HfO₂ ALD → 일함수 금속 → N/P 분리 포토·식각 → W 충전 → CMP → 리세스 → SAC 캡 |
| MOL | ILD1 → **EUV 트렌치 컨택** → 오버레이 → 식각 → Ti/TiN → Co 충전 → CMP → **EUV 게이트 컨택** → W |
| M1 (LELE) | low-k → 포토 A → 식각 A → 스트립 → 포토 B → A-B 오버레이 → 식각 B → 배리어/시드 → Cu 도금 → CMP **[Q-time]** |
| V1/M2, V2/M3 | 캡+IMD → (**EUV** Via1 / ArF Via2) → 트렌치 → Cu 듀얼 다마신 → CMP → 결함 검사(샘플링) |
| 마무리 | 보호막 → 패드 오픈 → 최종 세정 → WAT |

장비 그룹별 방문(라우트 기준): 식각 25, 박막 18, 세정 18, ArF 포토 14, 금속 11, CMP 9, 계측 7, 확산 7, EUV 4, 이온주입 2.
포토 계열만 18번 — 레이어 수가 늘수록 재진입이 많아진다.

참고: SADP·SAQP는 스페이서를 하드마스크로 써서 한 번의 노광으로 피치를 절반·4분의 1로 줄이는 방식이고,
LELE는 패턴을 두 장의 마스크로 나눠 두 번 노광·식각하므로 두 노광 사이 오버레이가 핵심 관리 항목이 된다.
EUV(13.5nm)는 이런 멀티 패터닝 단계를 단일 노광으로 줄이지만 장비 대수가 적고 처리 속도가 느려 병목이 되기 쉽다.

## 3. 팹 물류 — AMHS (Automated Material Handling System)

### 운반 단위
- **FOUP** (Front Opening Unified Pod): 300mm 웨이퍼 25장을 담는 밀폐 캐리어. 한 FOUP = 한 랏(lot)인 경우가 일반적.
- FOUP는 RFID 태그로 식별되며, 장비 로드포트에서 ID를 읽어 MES와 대조한다.

### 레이아웃
- 300mm 팹은 중앙 통로(인터베이, **스파인**)에 베이들이 빗살처럼 붙은 **spine layout** 이 일반적이다.
- 베이 안(인트라베이)과 베이 사이(인터베이)를 각각의 OHT 루프로 연결하며, 최근 팹은 하나의 통합 레일망으로 직접 연결한다.
- 레일은 대부분 **단방향**이고, 우회를 줄이기 위해 스파인의 위/아래 차선을 잇는 **숏컷(크로스오버)** 을 둔다.
- 합류 지점에서는 **존 컨트롤**: 한 번에 한 대만 진입하도록 잠근다. 비히클이 멈췄다 다시 출발하는 지연의 주원인이다.

### 비히클(OHT)
- 천장 레일을 달리다가 로드포트 바로 위에서 멈추고, 호이스트(벨트)를 내려 FOUP를 집거나 놓는다.
- 참고 수치(한 국내 팹 데이터셋): 직선 5.0 m/s, 곡선 1.0 m/s, 가속 2.0 m/s², 감속 3.5 m/s².
- 앞차와 거리를 유지하며(충돌 방지 센서), 경로는 최단 "시간" 경로를 쓴다 — 최단 거리가 항상 가장 빠르지는 않다.

### 버퍼
- **스토커**: 다수의 FOUP를 보관하는 자동 창고. 장비가 비어 있지 않을 때 랏을 대기시킨다.
- 레일 아래/옆 선반(STB, UTB)도 쓰이며, 시뮬레이터에서는 각 베이 가운데의 "베이 스토커"로 단순화했다.

## 4. 제어 계층 — 누가 무엇을 결정하는가

```
MES  ── 랏의 다음 스텝, 레시피, 홀드, 이력 (무엇을 어디서)
 └ RTD ── 디스패칭 룰로 어떤 장비/어떤 랏을 먼저 (우선순위)
 └ MCS ── 반송 명령 관리 (출발지 → 목적지, 경로/버퍼)
     └ OCS/OHT 컨트롤러 ── 비히클 배정, 주행, 합류 제어
 └ EAP/장비 ── SECS/GEM 통신, 로드포트, 공정 진행
```

한 특허의 설명을 요약하면: MES가 캐리어의 목적지를 결정 → MCS에 반송 요청 → MCS가 실시간 디스패치(RTD) 결과로
상세 경로를 계산 → 반송 관리자가 단계별 실행.

### 한 스텝이 끝나고 다음 장비로 가기까지 (시뮬레이터가 재현하는 순서)
1. 장비: 마지막 웨이퍼 완료 → `S6F11 ProcessJobComplete` 이벤트
2. MES: **TrackOut**, 측정 데이터(EDC) 수집 → **SPC** 판정 (관리한계 이탈 시 **Hold**)
3. MES/RTD: 다음 스텝의 장비 그룹에서 후보 장비를 평가 (E10 상태, 대기열, 레시피 자격) → 로드포트 예약
   - 빈 포트가 없으면 목적지 베이 **스토커로 보내 대기**
4. MES → MCS: 반송 명령 (캐리어 ID, 출발 포트, 목적 포트, 우선순위)
5. MCS → OCS: 가장 가까운 빈 비히클 배정
6. OHT: 출발 포트로 주행 → **E84 핸드오프**(언로드) → 목적 포트로 주행 → **E84 핸드오프**(로드)
7. 장비: 캐리어 ID 판독 → `S3F17 ProceedWithCarrier`(E87, ID 확인) → 슬롯맵 확인 → 다시 `S3F17`
8. MES: **TrackIn**, 레시피(PPID) 지정 → Process Job 생성(E40, `S16F11`) → Control Job 생성(E94, `S14F9`) → 시작
9. 장비: 웨이퍼 단위로 진행·추적(E90) → 다시 1번

### SEMI 표준 정리
| 표준 | 내용 |
|------|------|
| E84 | 비히클(능동)과 로드포트(수동) 사이 병렬 I/O 핸드오프. **호스트(MES)는 이 핸드셰이크에 관여하지 않는다.** |
| E87 | 캐리어 관리(CMS): 캐리어-포트 연결, ID·슬롯맵 확인. E40/E84/E90/E94를 하위로 묶는다. |
| E40 | Process Job 관리 |
| E94 | Control Job 관리 |
| E90 | 기판(웨이퍼) 추적 |
| E10 | 장비 상태 정의와 가동률 측정 |

### E84 핸드오프 시퀀스 (로드 기준)
에뮬레이터 기록 기준의 일반적인 순서:

1. 비히클 `CS_0` + `VALID` ON (어느 포트에서 할지 선택)
2. 장비 `L_REQ` ON (로드 요청; 언로드라면 `U_REQ`)
3. 비히클 `TR_REQ` ON
4. 장비 `READY` ON
5. 비히클 `BUSY` ON → 호이스트 하강, 캐리어 배치
6. 장비가 캐리어 감지 → `L_REQ` OFF
7. 비히클 `BUSY` OFF → `TR_REQ` OFF → `COMPT` ON
8. 장비 `READY` OFF
9. 비히클 `COMPT`, `VALID`, `CS_0` OFF
- `HO_AVBL`(핸드오프 가능), `ES`(비상정지)는 장비 쪽에서 계속 유지되는 신호.

### E10 장비 상태 (시그널 타워 색으로 표시)
| 상태 | 뜻 | 시뮬레이터 표시 |
|------|----|------------------|
| PRD Productive | 생산 중 | 초록 |
| SBY Standby | 가동 가능, 대기 | 노랑 |
| ENG Engineering | 엔지니어링 | (미사용) |
| SDT Scheduled down | 계획 정비(PM) | 파랑 |
| UDT Unscheduled down | 고장 | 빨강 |
| NST Non-scheduled | 비가동 계획 | (미사용) |

## 5. MES가 랏을 통제하는 장치들

- **Q-time (대기 시간 제약)**: 특정 두 스텝 사이 허용 대기 시간. 예: 게이트 전 세정 → 게이트 산화(자연 산화막 성장),
  Cu CMP → 캡 증착(Cu 부식). 디스패치에서 마감이 임박한 랏을 앞으로 당기고, 초과하면 홀드 후 재세정 등을 지시한다.
- **SPC 홀드**: 계측값이 관리 한계를 벗어나면(OOC) 자동 홀드 → 엔지니어 판정 → 리워크/진행/스크랩.
- **리워크**: 포토 계측 불합격 시 감광막을 벗기고(스트립) 포토를 다시 한다 — 같은 장비 그룹으로 "되돌아가는" 대표적인 흐름.
- **핫랏**: 긴급 랏. 디스패치 순위와 반송 우선순위가 모두 올라간다.
- **장비 다운 시 재라우팅**: 예약된 장비가 고장 나면 MES가 같은 그룹의 다른 장비나 스토커로 목적지를 바꾼다.
- **레시피 관리**: 랏·스텝마다 정해진 레시피를 확인하고 내려보낸다.

## 5-1. MES 주변 CIM 시스템 (시뮬레이터에 구현한 것)

실제 팹에서 "MES"라고 부르는 영역은 여러 시스템으로 나뉘어 있고, MES는 그 중심에서 랏 이력과 상태를 쥐고 있다.

| 시스템 | 하는 일 | 시뮬레이터에서 일어나는 일 |
|--------|---------|---------------------------|
| **MES** | 랏 라우트·이력, TrackIn/TrackOut, 홀드, 스텝 삽입 | 모든 이벤트의 중심. OCAP 판정 결과로 리워크·재측정·재세정 스텝을 라우트에 삽입 |
| **RTD** | 디스패칭 규칙으로 랏↔장비 매칭 | 대기열·거리·E10 상태 + FDC 경고·PM 임박 장비 회피, 핫랏·Q-time 우선 |
| **RMS** | 레시피 승인본·버전·체크섬 관리, 다운로드 | TrackIn마다 PPID 버전 확인, 가끔 체크섬 불일치 → 골든 레시피 재다운로드(S7F23). R2R 값으로 파라미터 오버라이드 |
| **APC** | 공정 제어 프레임워크 | R2R·VM 묶음 + 동적 샘플링(일부 계측 스텝을 건너뛸지 결정, 최근 OOC·PM 직후면 강제 측정) |
| **R2R** | 런투런 제어 | 11개 컨트롤러. EWMA(λ=0.35, PM 직후 0.7)로 장비별 오프셋 추정 → 노광량·정렬 보정·식각/증착/연마 시간 계산. 게이트 식각 CD는 포토 CD로, STI CMP는 HDP 두께로 피드포워드 |
| **VM** | 가상 계측 | 측정하지 않는 공정 결과를 FDC 요약값으로 예측해 R2R에 공급. 예측이 관리선 근처면 APC가 실측 스텝 추가 |
| **SPC** | 관리도, OOC 판정 | 실측값을 X 관리도(±3σ 관리한계)·c-차트(결함 수)에 기록, WECO 규칙 2 경고, Cpk 계산 |
| **FDC** | 장비 센서 트레이스 감시·분류·인터락 | 웨이퍼마다 트레이스를 요약해 경고/알람 판정. 알람이면 S2F41 STOP → 장비 UDT, 랏 홀드 → 영향 웨이퍼 스크랩 후 다른 장비에서 재처리 |
| **PMS** | 예방 정비 관리 | 처리 웨이퍼 수 카운터로 PM 시점 결정. PM 뒤에는 장비 오프셋이 바뀌어 R2R이 재학습 |
| **YMS** | 수율 관리 | WAT Vth(게이트 CD·산화막 두께에서 계산)·오버레이·결함·리워크 이력으로 수율 예측 → 후공정 EDS 맵에 반영 |
| **EAP** | 장비 자동화 (SECS/GEM) | 캐리어 ID·슬롯맵 확인, PJ/CJ 생성, 이벤트·트레이스 수집, 정지 명령 |
| **MCS / OCS** | 반송·OHT 제어 | 반송 명령, 스토커, OHT 배정·주행·합류 제어 |

데이터 흐름의 고리:
`FDC 트레이스 → VM 예측 → R2R 보정 → RMS 파라미터 → EAP 다운로드 → 장비 처리 → 계측 → SPC → (OOC) MES 홀드 → OCAP 판정 → 라우트 변경`

근거: R2R/EWMA는 리소그래피·식각·CMP에 널리 쓰이며 오버레이·CD를 장비 입력으로 보정한다
([ISA Transactions 2018 R2R 서베이](https://mechatronics.ucmerced.edu/sites/mechatronics.ucmerced.edu/files/page/documents/as7542603293900801556841084981_content_1.pdf),
[SPIE 5044 리소그래피 APC](https://spiedigitallibrary.org/conference-proceedings-of-spie/5044),
[오버레이 R2R 특허 US 6405096](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6405096),
[피드포워드 오버레이 특허 US 6897075](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6897075),
[CD를 외란으로 쓰는 오버레이 R2R US 6535774](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6535774)).
FDC는 장비 센서 트레이스를 구간별 요약 통계로 감시하고 이상 시 알림·장비 정지를 한다
([트레이스 이상 검출·분류 US 11609812](https://patents.google.com/patent/US11609812B2/en),
[실시간 FDC 특허 US 7640070](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7640070),
[BISTel eFDC 데이터시트](https://origin-www.synopsys.com/content/dam/synopsys/silicon/datasheets/bistel-efdc.pdf),
[장비 트레이스로 고장 모드 예측 US 11640328](https://patents.google.com/patent/US11640328)).
설비 단위의 AEC는 사실상 FDC와 같고, 공정 제어 문헌은 VM·가상 WAT를 함께 다룬다
([NTU 공정 제어 리뷰](https://scholars.lib.ntu.edu.tw/bitstreams/0fd23a9c-864a-4178-b29b-7fddce93e094/download)).
S7F는 SECS-II의 공정 프로그램(레시피) 스트림이다(SEMI E5/E30).

시뮬레이터 모델의 단순화: 장비 오프셋·드리프트·계단형 시프트는 컨트롤러마다 한 개의 숨은 변수로 두었고,
VM은 "참값 + 작은 오차"로 근사했다. FDC 센서는 그룹당 대표 변수 1개다.

## 6. 팹 아웃 이후 — EDS와 패키징

1. **WAT**(팹 안): 스크라이브 라인의 테스트 패턴으로 공정 파라미터 측정.
2. **EDS/웨이퍼 소트**: 프로브 카드가 패드에 닿아 칩마다 전기 검사 → 빈(bin) 분류 → 웨이퍼 맵. (메모리는 레이저 리페어 포함)
3. **백그라인딩**: 웨이퍼 뒷면을 갈아 두께를 줄임.
4. **다이싱**: 블레이드/레이저로 칩 분리 (테이프·링에 마운트한 상태).
5. **다이 어태치 + 연결**: 와이어 본딩(열초음파) 또는 플립칩 범프 리플로우.
6. **언더필/몰딩**, **솔더볼 부착**(BGA), **마킹**.
7. **번인 + 최종 테스트**: 패키지 단위로 양품 선별·등급 분류.

## 6-1. 물류·생산 관리 추가 요소 (시뮬레이터 구현)

| 요소 | 실제 | 시뮬레이터 |
|------|------|-----------|
| 랏 분할·병합 | 일부 웨이퍼만 불량이면 소터로 새 캐리어에 옮겨 자 랏을 만들고, 처리 후 다시 합친다 | 계측 OOC 때 웨이퍼별 이탈 수가 적으면 분할 → 자 랏만 리워크 → 소터에서 병합. 모 랏은 병합 대기 |
| 빈 FOUP 관리 | 빈 캐리어 재고는 투입·분할·소팅의 제약. 출하 FOUP은 세정 후 재사용 | 빈 FOUP 14개로 시작, 투입·분할·모니터가 소비, 팹 아웃 30초 뒤 세정 반납, 부족하면 투입 보류 |
| 웨이퍼 소터 | 슬롯 단위 웨이퍼 이동 장비 | 두 로드포트(원 FOUP·대상 FOUP)를 동시에 예약해 분할·병합 수행 |
| PM 후 인증 | PM 뒤 모니터(테스트) 웨이퍼로 막두께·파티클 등을 확인한 뒤 생산 재투입 | PM 완료 → E10 ENG → 모니터 랏(웨이퍼 2장) 처리 + 계측 → 통과 시 SBY, 실패 시 재조정 후 재인증 |
| OHT 고장 | 차량 정지 시 해당 구간이 막히고 컨트롤러가 다른 차량 경로를 다시 짠다 | 고장 구간을 그래프에서 빼고 최단 경로 재계산, 막힌 구간 뒤 차량은 대기, 빈 차 배정은 다른 OHT로 넘김 |
| 스토커 크레인 | 스토커 내부 크레인이 선반↔입출고 포트 이동, 처리량 제약 | 스토커마다 크레인 1대, 입고·출고 작업 큐, 출고 중이면 OHT가 포트 위에서 대기 |
| 병목 선행 스케줄 | 병목 장비 앞 WIP를 유지해 굶지 않게 하고, 포토는 레티클 교체를 줄이도록 묶어 처리 | EUV·포토 앞 대기+반송+도착 예정 WIP가 목표보다 적으면 상류 디스패치에서 해당 랏 우선, 같은 레티클 랏 우선, 레티클 교체 시 셋업 시간 |
| 배치 퍼니스 | 퍼니스는 100~150장(4~6랏)을 한 번에 처리한다. 배치를 채울지 지금 돌릴지가 대표적인 디스패칭 판단 | 확산 베이 3대를 배치 퍼니스(최대 4랏)로. 가득 참·Q-time 임박·최대 대기 90s·더 올 랏 없음 중 하나면 시작. 1~3 스텝 앞 랏의 도착 예정 시간으로 '더 올 랏'을 판단 |
| 레티클 | 레이어마다 마스크(레티클)가 필요하고 보통 한두 장뿐이라 스캐너 사이에서 공유·반송된다 | 레이어마다 한 장. 레티클 스토커·스캐너 내부 슬롯(4개) 사이를 5~7s에 반송, 다른 스캐너가 쓰는 중이면 대기. RTD가 레티클이 있는 스캐너를 선호 |
| 스캐너 지정 | 장비마다 렌즈·스테이지 왜곡이 달라 중요한 층은 앞 층을 찍은 스캐너에 맞춘다(dedication, matching) | 게이트→핀, M1 B→M1 A, 컨택→게이트 컷, 게이트 컨택·Via1→컨택. 지정 장비가 서 있으면 지정 해제 후 매칭 보정 |
| OEE·E10·리틀의 법칙 | OEE = 가동 × 성능 × 품질, 사이클 타임 = WIP ÷ 처리량 | 대시보드에서 그룹별 OEE, E10 상태 비율, 스텝별 WIP 분포, X-factor 추정 |

## 6-2. 공정 상세 화면의 세부 단계

스텝마다 장비 안에서 일어나는 순서를 16가지 템플릿(포토 ArF/KrF/EUV, 플라즈마 식각, 애싱·스트립, 습식 세정, 배치 퍼니스, RTA, CVD, ALD, 선택적 에피, 이온주입, PVD, 금속 CVD, Cu 전해도금, CMP, 계측, 소터)으로 나누고 스텝별 조건을 넣었다.
조건은 교과서·공개 문헌에 흔히 나오는 대표 범위(예: TMAH 2.38% 현상, SC1 NH₄OH:H₂O₂:H₂O 1:1:5, ArF 액침 NA 1.35, EUV 13.5nm NA 0.33, HfCl₄/H₂O ALD)이며, 실제 양산 레시피는 공개되지 않아 장비·공정마다 다르다.
세부 단계의 시간 비중은 화면 표시용이다.

## 7. 시뮬레이션을 위한 단순화 (정직하게 밝혀 둘 것)

- **시간 압축**: 실제 스텝 처리 시간은 수십 분~수 시간, 전체 TAT는 1~3개월이다. 화면에서는 처리 시간을 수십 초로 압축했다.
  반송 속도는 실제 비율에 가깝게 두었으므로, 화면에서 반송이 공정만큼 오래 걸려 보이는 것은 압축 때문이다.
- 배치 퍼니스는 최대 4랏으로 두었다. WIP가 46랏이라 같은 스텝 랏이 동시에 모이기 어려워 평균 배치는 1랏 남짓이다(실제 팹은 스텝당 WIP가 훨씬 많다).
- 포토는 트랙(코터/디벨로퍼)과 스캐너가 인라인으로 붙은 한 대의 장비로 표현했다.
- 세 라우트 모두 실제 양산 흐름(수백~천 스텝)에서 대표 스텝만 남긴 것이다. 제품 비율은 FinFET 5 : GAA 3 : Planar 3으로 고정했다. 할로·LDD 주입, 다수의 세정·계측, M4 이상 배선은 생략했다.
- 단면도는 개념도다. 치수 비율은 실제와 다르고, 핀 방향 단면에 핀 4개짜리 게이트 방향 단면을 작게 곁들였다.
- STB/UTB(레일 아래·옆 선반)는 베이 스토커로 합쳤다.
- 장비 내부의 웨이퍼 흐름(로드락 → 트랜스퍼 챔버 → 챔버 4개 병렬, 트랙 모듈 순서 등)은 장비 종류별 대표 구조를 단순화한 것이다.
- 웨이퍼별 계측 이탈 수, PM 인증 통과율, OHT·장비 고장 빈도는 시연을 위해 정한 값이다.

## 참고 자료

- 재진입 흐름과 포토 반복: [FabTime 뉴스레터 13.03](https://inficon.com/media/11359/download/FabTimeNewsletter13.03.pdf),
  [Scheduling system and method (US 7426419)](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7426419),
  [On Scheduling a Photolithography Process Containing Cluster Tools](https://arxiv.org/pdf/1708.09488),
  [리워크 관련 특허 US 6248602](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6248602)
- CMOS 공정 흐름: [Fundamentals of Modern VLSI Devices, Appendix 1](https://www.globalspec.com/reference/62441/203279/appendix-1-cmos-process-flow),
  [UNM ECE520 lecture 7](https://www.unm.edu/%7Epzarkesh/ECE520/lectures/lecture7.pdf),
  [UW EE528 Chapter 2](https://dunham.ece.uw.edu/ee528/notes/Chapter2.pdf),
  [KTH Lecture 12](https://www.kth.se/social/upload/511e6cb2f2765425172489fb/Lecture%2012.pdf)
- AMHS/MES/MCS: [US 7024275 AMHS 제어](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7024275),
  [US 8483866 오버헤드 버퍼](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8483866),
  [US 7356378 비히클 경로 선택](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7356378),
  [NYCU OHT 논문](https://ir.lib.nycu.edu.tw/bitstream/11536/13630/1/000228883000006.pdf),
  [WSC 2022 AMHS 논문](https://informs-sim.org/wsc22papers/339.pdf),
  [Purdue: Orthogonal Spatial Material Flow (300mm)](https://docs.lib.purdue.edu/dissertations/AAI9952192)
- SEMI 표준: [SEMI E84](https://store-us.semi.org/products/e08400-semi-e84-specification-for-enhanced-carrier-handoff-parallel-i-o-interface),
  [SEMI E87](https://store-us.semi.org/products/e08700-semi-e87-specification-for-carrier-management-cms),
  [E87 소개 (PDF Solutions)](https://www.pdf.com/standards/semi-e87-specification-for-carrier-management-cms/),
  [Kontron: SEMI E84](https://kontron-ais.com/en/resources/semi-standards/semi-e84),
  [E84 에뮬레이터 매뉴얼(신호 타이밍)](https://manualedistruzioni.it/gci/computer-hardware/e84/user-manual/t077),
  [OPC: SEMI E10 해석 예](https://reference.opcfoundation.org/specs/OPC-40001-1/c-3),
  [INFICON: Tool availability](https://www.inficon.com/en/news/what-do-we-mean-when-we-refer-to-tool-availability)
- MES·Q-time·홀드: [Critical Manufacturing: Advanced MES Capabilities](https://www.criticalmanufacturing.com/wp-content/uploads/2024/09/Advanced-MES-Capabilities-for-Semiconductor.pdf),
  [Q-time 스케줄링 특허 US 12451381](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12451381),
  [Springer 2024 Q-time 논문](https://link.springer.com/article/10.1007/s10845-024-02472-6),
  [FabTime 뉴스레터 6.06 (홀드)](https://inficon.com/media/11290/download/FabTimeNewsletter6.06.pdf),
  [SEMI 블로그: bottleneck 스케줄링](https://www.semi.org/en/blogs/where-fab-cycle-time-really-goes-scheduling-around-the-bottleneck-tools-in-high-mix-wafer-fabs)
- 랏 분할·병합, 소터, 빈 캐리어: SEMI E87(캐리어 관리)·E90(기판 추적)의 슬롯맵·기판 이동 개념, [SEMI E87](https://store-us.semi.org/products/e08700-semi-e87-specification-for-carrier-management-cms)
- 후공정: [TI/National 패키지 공정 문서](https://ti.com/lit/pdf/SNOA286),
  [Die attach & wire bond 결함 검출 서베이](https://arxiv.org/pdf/2206.07481)
- 8대 공정 분류(국내): [윈스펙: 반도체 8대 공정 정리](https://winspec.co.kr/community/freeboard/131503197)
