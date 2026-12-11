# Wafer가 Fab을 도는 방법 — 300mm 로직 Fab 시뮬레이터

한 Fab에서 **FinFET 5nm·GAA 3nm·Planar 28nm** 세 공정 기술의 제품을 함께 만듭니다. MES가 Lot을 제품별 Route(113~115 Step, 28nm는 76 Step)로 보내고, 천장의 OHT가 FOUP을 장비 사이로 옮기며, Lot이 같은 장비 그룹을 수십 번 다시 들르는 **재진입 흐름**을 브라우저에서 움직이는 화면으로 보여줍니다. Fab Out된 Lot은 EDS와 패키징을 거쳐 완성된 칩까지 볼 수 있습니다.

**바로 열기: https://acedevil728.github.io/fab-simulator/** — 설치 없이 브라우저에서 돌아가고, 휴대폰에서도 볼 수 있습니다.

![Fab 메뉴 — 왼쪽 메뉴, 베이 10개와 장비 50대의 평면도, 선택한 Lot 카드](docs/img/floor.png)

## 한눈에

- **8대 공정은 순서가 아니라 종류입니다.** 실제 Wafer는 Layer마다 Photo → Etch → Dep → CMP → Clean을 반복합니다. 이 시뮬레이터의 Lot 하나는 Photo 18번(ArF 14 + EUV 4), Etch 25번, Clean 18번을 들릅니다.
- **MES는 프로그램 하나가 아닙니다.** 생산실행(Lot 이력·Route·TrackIn/Out·Hold)을 중심으로 RTD(Dispatching)·RMS(Recipe)·APC(R2R·VM)·SPC·FDC·PMS·YMS가 MES를 이루고, EAP·MCS·OCS와 메시지를 주고받으며 Lot을 움직입니다.
- **물류와 생산 제약이 실제처럼 걸립니다.** OHT 합류 잠금과 고장 우회, Stocker Crane, 빈 FOUP 순환, Lot Split·Merge(Sorter), PM 후 인증, Batch Furnace, Reticle 한 장씩 공유, Scanner 지정, Q-time.

## 메뉴

기능을 8개 메뉴로 나눴습니다. 시뮬레이션은 어느 메뉴에 있든 계속 돌고, Fab 메뉴가 아닐 때는 오른쪽 아래 작은 창에 평면도가 실시간으로 보입니다(누르면 Fab으로, `–`로 접기). 휴대폰에서는 메뉴가 화면 아래 탭 막대로 내려갑니다. 키보드 `1`~`8`로도 옮겨 다닙니다.

공정명(Photo, Etch, Clean, Deposition, Diffusion, Implant, Metrology…)과 Step 이름, Lot·Wafer·Stocker·Load Port·Reticle·Scanner 같은 기본 용어는 영문으로 씁니다.

| 메뉴 | 내용 |
|---|---|
| **Fab** | 2D/3D 평면도와 선택한 Lot 카드 |
| **Lot 추적** | Lot 상태, Q-time, E84 타이밍도, 제품의 Route, Wafer 단면, 재진입 경로 |
| **물류** | 반송 명령, OHT 36대 상태, Stocker와 Crane, Sorter, 빈 FOUP, 배정 대기·반송 시간 |
| **장비** | 장비 그룹별 E10 상태·처리 중 Lot·PM 카운터·가동률, Batch Furnace, Reticle 위치 |
| **MES·제어** | CIM 구성도, FDC·R2R·SPC 차트, 시스템별 로그 |
| **분석** | WIP 분포·OEE·E10·추세, 병목 스케줄러, 설정 비교(A/B) 실험 |
| **공정 배우기** | FinFET·GAA·Planar Route 재생(2D 단면·3D 구조), Lot 일생 투어 |
| **Fab Out** | 완료된 Lot(예측 Yield·체류 시간·Rework), 누르면 EDS → 다이싱 → 패키징 → 최종 칩 |

## 세 가지 공정 기술

| 공정 기술 | 제품 | Route | 특징 |
|---|---|---|---|
| **FinFET 5nm** | LGC-5A, AP-5X | 115 Step | Fin을 Gate가 세 면에서 감싼다. Fin·Gate SADP, M1 LELE, EUV 4장 |
| **GAA 3nm** | AP-3G, HPC-3G | 113 Step | Si/SiGe 적층 → Inner Spacer → 채널 해방으로 나노시트 3장을 Gate가 네 면 감싼다. 금속 Gate 자르기(CMG), EUV 7장 |
| **Planar 28nm** | PMIC-28, DDI-28 | 76 Step | Poly/SiON Gate, LDD·Spacer, 이온주입 S/D, NiSi 실리사이드. EUV 없이 ArF·KrF |

세 제품이 같은 장비를 나눠 씁니다. FinFET과 GAA가 EUV Scanner를 두고 다투고, Planar는 KrF Photo와 Implant를 많이 씁니다. Reticle은 제품마다 따로 있고(`R-5N-…`, `R-3N-…`, `R-28-…`), R2R도 제품별로 학습합니다. 단면·3D 구조·공정 상세·재진입 경로는 Lot의 제품에 맞춰 바뀝니다.

| | |
|---|---|
| ![GAA 단면](docs/img/gaa.png) | ![Planar 3D](docs/img/planar.png) |
| **GAA 3nm** — 채널 해방 뒤 Gate 금속이 나노시트 사이까지 들어간 단면. 오른쪽 위는 Gate 방향 단면. | **Planar 28nm** — Poly Gate, Spacer, 실리사이드, LDD·S/D 주입을 3D로. |

## 화면

| | |
|---|---|
| ![Lot 추적](docs/img/lot.png) | ![물류](docs/img/amhs.png) |
| **Lot 추적** — 상태, E84 핸드오프, Route 옆에 단면과 재진입 경로를 크게 봅니다. 오른쪽 아래는 실시간 평면도 창. | **물류** — 진행 중인 반송 명령, OHT별 상태와 주행 거리, Stocker 점유와 Crane, Sorter 작업. |
| ![장비](docs/img/equip.png) | ![MES·제어](docs/img/mes.png) |
| **장비** — 그룹별 장비 상태와 PM 카운터, Batch Furnace 버퍼, Scanner별 Reticle. | **MES·제어** — CIM 구성도에서 메시지가 오가고, 옆에 FDC·R2R·SPC 차트와 로그. |
| ![3D Fab](docs/img/fab3d.png) | ![장비 내부 3D](docs/img/tool3d.png) |
| **3D 보기** — 천장 레일(약 4.6m)의 OHT가 벨트로 FOUP을 Load Port까지 내립니다. 장비 높이, 시그널 타워, 4단 Stocker와 Crane. | **장비 내부 3D** — 가까이 가면 외벽이 투명해지고 Load Lock·트랜스퍼 Chamber 로봇 팔·Chamber 4개 안의 Wafer가 보입니다. |
| ![장비 내부 2D](docs/img/interior2d.png) | ![공정 흐름 FinFET 3D](docs/img/flow3d.png) |
| **2D 최대 확대** — Lot을 따라가며 장비 안 Wafer 이동(EFEM → Load Lock → Chamber)과 OHT 반송 명령을 봅니다. | **공정 배우기 + FinFET 3D** — Lot 없이 Route를 재생하며 Fin·Gate·Epi·Contact·배선이 한 층씩 쌓이는 구조를 돌려 봅니다. |
| ![공정 상세](docs/img/detail.png) | ![대시보드](docs/img/dashboard.png) |
| **공정 상세** — Step 안의 세부 단계(Photo: HMDS → 코팅 → 베이크 → 정렬 → 노광 → PEB → 현상)와 대표 조건, R2R·FDC·SPC 정보. | **분석** — Step별 WIP 분포, 장비 그룹 OEE·E10 상태, 추세, 사건 집계. |
| ![병목 스케줄러](docs/img/scheduler.png) | ![휴대폰](docs/img/mobile.png) |
| **병목 스케줄러** — EUV·Photo 앞 WIP, 병목 공급 모드, 앞으로 4분의 예상 작업 순서와 Reticle Setup. | **휴대폰** — 메뉴는 아래 탭 막대, 평면도는 작은 창으로. |
| ![Fab Out](docs/img/fabout.png) | |
| **Fab Out** — 완료된 Lot 카드. 누르면 후공정과 최종 칩. | |

## 제어 흐름

```mermaid
flowchart LR
  EQ[장비 센서] -->|트레이스| FDC
  FDC -->|요약 변수| VM
  VM -->|예측값| R2R
  R2R -->|파라미터| RMS
  RMS -->|Recipe 다운로드| EAP
  EAP -->|SECS/GEM| EQ
  EQ -->|측정값| SPC
  SPC -->|이탈 시 Hold| EXE[생산실행]
  EXE -->|OCAP 판정| EXE
  EXE -->|다음 Step| RTD
  RTD -->|장비·Port| MCS
  MCS -->|반송 명령| OCS[OCS · OHT]
```

## 기능

**Fab 시뮬레이션**
- 베이 10개(Photo 2개는 옐로룸), 장비 50대(EUV 2대, Batch Furnace 3대, RTA 3대, Sorter 2대 포함), 단방향 OHT 레일과 숏컷, OHT 36대, 베이마다 Crane Stocker.
- 제품 구성: FinFET 5nm 5 · GAA 3nm 3 · Planar 28nm 3의 비율로 투입.
- FinFET Route 115 Step: Fin SADP → STI → Well → Dummy Gate(SADP + EUV 컷) → S/D Epi → 리플레이스먼트 Metal Gate → EUV Contact → M1 LELE → Via1/M2(EUV) → Via2/M3 → 보호막·패드 → WAT.
- MES 구성: 생산실행(Lot 이력·Route·TrackIn/Out·Hold), RTD, RMS, R2R(EWMA, 피드포워드), VM, APC 동적 샘플링, SPC(관리도·WECO), FDC(트레이스·Interlock), PMS(PM 카운터·인증), YMS(Yield 예측), EAP, MCS, OCS.
- 생산 제약
  - **Batch Furnace**: 같은 Step Lot을 최대 4 Lot 모아 한 번에 처리합니다. 가득 차거나, Q-time이 임박하거나, 최대 대기(90s)를 넘기거나, 더 올 Lot이 없으면 바로 시작합니다.
  - **Reticle**: Layer마다 한 장입니다. 다른 Scanner에 있으면 Reticle 포드로 옮기고, 그 Scanner가 쓰는 중이면 기다립니다. Scanner마다 내부 슬롯 4개.
  - **Scanner 지정**: Gate·M1 B·Contact·Gate Contact·Via1은 Overlay 정합을 위해 앞 Layer를 찍은 Scanner로만 갑니다. 그 장비가 서 있으면 지정을 풀고 매칭 보정을 적용합니다.
  - 그 밖에 Q-time, Lot Split·Merge, 빈 FOUP 순환, PM 후 모니터 Wafer 인증, OHT 고장 우회, 장비 고장·FDC Interlock.

**보는 방법**
- **2D 평면도**(Fab 메뉴): 휠로 확대·축소, 드래그 이동, Lot 클릭으로 따라가기, 더블클릭으로 최대 확대(장비 내부). 미니맵.
- **3D 보기**: 평면도 오른쪽 위 버튼. 왼쪽 드래그 회전, 오른쪽 드래그 이동. 장비를 누르면 가까이 날아가고, 한 번 더 누르면 공정 상세. 다른 메뉴로 가면 작은 창에서 3D로 계속 보입니다.
- **공정 흐름**(공정 배우기 메뉴): 공정 기술을 골라 Lot 없이 Route 재생. 단면 2D / 구조 3D 전환, 구간 건너뛰기, 속도 조절. Fab은 뒤에서 계속 돕니다.
- **공정 상세**: Route의 Step, 경로 차트의 점, 장비를 누르면 세부 단계·조건·애니메이션·제어 정보.
- **설정 비교 실험**(분석 메뉴): R2R·FDC·VM·샘플링·병목 스케줄을 켜고 끄거나 OHT 대수·WIP·EUV 대수를 바꿔 A/B 비교.
- **Lot 일생 투어**(공정 배우기 메뉴): 새 Lot 하나를 18개 장면으로 따라갑니다. 장면마다 그 장면을 가장 잘 보여주는 메뉴로 옮겨 가며 설명합니다.
- 위쪽 **장비 알람**·**OHT 고장** 버튼은 어느 메뉴에서든 사건을 일으키고, 알림에서 관련 메뉴로 바로 갈 수 있습니다.

단축키: `1`~`8` = 메뉴, 스페이스 = 일시정지, `[` `]` = 이전/다음 Lot. Fab 메뉴에서 `+` `-` = 확대·축소, `0` = 전체 보기, `F` = Lot 따라가기.

## 장면 바로 열기

메뉴는 주소의 `#` 뒤에 남습니다(`#lot`, `#amhs`, `#eq`, `#mes`, `#ana`, `#learn`, `#out`). 주소 뒤에 `?shot=`을 붙이면 시뮬레이션을 조금 진행한 뒤 그 장면으로 엽니다. 링크로 공유할 때 씁니다.

| 주소 | 장면 |
|---|---|
| `?shot=3d` | 3D Fab 전체 |
| `?shot=3dtool&g=ETC` | Etch 장비 내부 3D (`g`: PHO, EUV, CVD, CMP, DIF…) |
| `?shot=zoom` | 2D 최대 확대로 처리 중인 Lot 따라가기 |
| `?shot=flow&i=64&m=3d` | 공정 흐름 65번 Step, FinFET 3D (`&tech=gaa`, `&tech=planar`로 다른 공정 기술) |
| `?shot=detail&k=g_ph` | Gate Photo 공정 상세 |
| `?shot=dash&tab=sched` | 분석 메뉴의 병목 스케줄러 |
| `?shot=amhs` | 물류 메뉴 (`lot`, `eq`, `mes`, `ana`, `learn`, `out`도 같은 방식) |

`&t=900`으로 미리 진행할 시뮬 시간(초), `&pause=1`로 멈춘 상태를 정할 수 있습니다.

## 실행

GitHub Pages: https://acedevil728.github.io/fab-simulator/

내 컴퓨터에서는 `index.html`을 바로 열어도 됩니다. 대시보드의 A/B 실험은 숨은 iframe(`runner.html`)으로 돌아가므로, 브라우저가 로컬 파일끼리의 iframe을 막으면 로컬 서버로 여세요.

```powershell
python -m http.server 8765
```

3D 라이브러리 Three.js(r147)는 `vendor/three/`에 들어 있어 인터넷 없이도 3D가 됩니다. 이 폴더가 없으면 CDN에서 받습니다.

## 파일

| 파일 | 내용 |
|------|------|
| `js/data.js` | 장비 그룹, 8대 공정 분류, 제품과 세 Route(FinFET·GAA·Planar), 공정 제어·Batch·Scanner 지정 정의 |
| `js/layout.js` | 레일 그래프, 베이·장비·Port·Stocker 배치, 막힌 구간을 피하는 최단 경로 |
| `js/sim.js` | MES/RTD/MCS/OHT/장비 엔진, Sorter, Crane, Batch Furnace, Reticle, 스케줄러 |
| `js/cim.js` | RMS·R2R·VM·APC·SPC·FDC·PMS·YMS |
| `js/render-fab.js` | 2D 평면도, 확대·따라가기, 장비 내부, 미니맵 |
| `js/fab3d.js` | 3D Fab과 장비 내부 (Three.js) |
| `js/xsection.js` | 2D Wafer 단면 (공정 기술별 채널 방향 + Gate 방향) |
| `js/device3d.js` | 소자 구조 3D (FinFET·GAA 나노시트·Planar) |
| `js/flow.js` | 공정 흐름 (공정 기술을 골라 Lot 없이 Route 재생) |
| `js/procdetail.js` | 공정 상세 (세부 단계 템플릿 16종, 애니메이션) |
| `js/charts.js` | 시스템 구성도, FDC·R2R·SPC 차트 |
| `js/trace.js` | 재진입 경로 차트 |
| `js/dashboard.js` | 분석 메뉴 (현황·스케줄러·실험), Batch Furnace·Reticle 표 |
| `js/amhs.js` | 물류 메뉴 (반송 명령·OHT·Stocker·Sorter) |
| `js/tour.js` | Lot 일생 투어 |
| `js/backend.js` | 후공정과 최종 칩 |
| `js/ui.js` | 메뉴 전환과 실시간 작은 창, 패널, 컨트롤, 메인 루프, `?shot=` 장면 |
| `runner.html` | A/B 실험용 별도 시뮬레이션 실행기 |
| `vendor/three/` | Three.js r147 (MIT 라이선스, `LICENSE` 포함) |
| `docs/research.md` | 조사 노트, 출처, 단순화한 부분 |
| `docs/img/` | README 화면 캡처 |

## 단순화한 부분

공정 시간은 수십 초로 압축했고(실제 Step은 수십 분~수 시간, 전체 TAT는 1~3개월), Route는 실제 양산 흐름에서 대표 Step만 남긴 것입니다. 공정 조건은 교과서·공개 문헌 수준의 대표값이며, 단면과 3D 구조는 치수 비율이 실제와 다른 개념도입니다. WIP가 46 Lot 정도라 Batch Furnace의 평균 Batch는 1 Lot 남짓으로 작게 나옵니다. 근거와 단순화 목록은 [docs/research.md](docs/research.md)에 있습니다.
