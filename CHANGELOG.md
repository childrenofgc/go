# 출발! 탐험대! (광릉내 재림교회 어린이부) 배포용(upload) 업데이트 기록 (CHANGELOG)

본 프로젝트는 **시맨틱 버저닝(Semantic Versioning · `Major.Minor.Patch`)** 규칙을 따릅니다.

## 🔢 버전 관리 기준

| 자리 | 명칭 | 올리는 기준 (게임 적용 예시) |
|---|---|---|
| `1.0.0` | **Major (주 버전)** | 새로운 에피소드 추가, 게임 시스템·UI 전면 개편 |
| `1.2.0` | **Minor (부 버전)** | 성우 음성 업데이트, 새 퀘스트·미니게임 추가, 스테이지/캐릭터 전면 개편 |
| `1.2.3` | **Patch (수 버전)** | 오디오·카메라·UI 미세 보정, 용어 정비, 버그 수정 및 폴리싱 |

> **버전 업데이트 시 동기화 체크리스트**
> 1. `index.html`: `window.GAME_VERSION`, `window.GAME_BUILD_DATE`, 16개 `<script src="...?v=X.Y.Z">` (`game_catalog.js`·`ep1_noah_hidden.js`·`ep2_exodus_hidden.js`·`ep3_david_hidden.js`·`ep4_mp_village.js` 포함), `verifyScriptBuildConsistency()`의 `EXPECTED`
> 2. 전체 16개 JS 파일 상단: `window.__GAME_BUILD_VERSIONS__.<key> = 'X.Y.Z';`
> 3. `admin.html`: `<script src="game_catalog.js?v=X.Y.Z">`, `ADMIN_GAME_VERSION` 및 버전 배지 (`#admin-version-badge`, `#admin-login-version-badge`)
> 4. `index.html` 내 `#changelog-modal` 및 본 `CHANGELOG.md` 릴리즈 노트 추가

---

## 🚀 최신 업데이트 (v1.0.0 ~ v1.4.0)

### [v1.4.0] - 2026-12-28 (`Minor`)
- **🌿 EP2 숨겨진 스테이지 갈대밭 풍성화 · 카메라 가림 반투명 · 액션 안내 UX · 이집트 신왕국 헤어 개편 (`ep2_exodus_hidden.js`, `index.html`, `admin.html`)**:
  - **3단 레이어 풍성한 갈대·파피루스 수풀 & 드로우콜 최적화 (`mergeNonIndexedGeometries`, `createTallReedCluster`)**: 저층 수풀 덩어리(3개)·활처럼 휘는 넓은 잎(18장)·짙은/밝은 줄기(20가닥)·부들(10개)·파피루스 우산형 깃털 이삭(7개)을 4개 재질 버킷으로 정점 병합해 시각 밀도를 2.5배 이상 높이면서 드로우콜을 약 75% 절감했습니다.
  - **카메라-미리암 시선 가림 반투명 (`updatePart1ReedOcclusionFade`)**: 동쪽 강변 은신 갈대 39곳을 대상으로 카메라-미리암 3D 선분 원통 교차 및 근접 감싸기 투과(opacity `0.25~0.36`)를 적용하고, 컷신 중 자동 복원합니다.
  - **방안 A 행동 안내 UX (3중 동시 인지)**: 갈대상자와 물길 장애물 강둑에 지형 경사 밀착형 맥동 발판 링·하향 화살표 마커(`createPart1ActionSpotMarker`), 직접 선택 가능한 동적 월드 라벨(`setWorldLabelActionState`), 하단 중앙 플로팅 액션 배너(`#exodus-action-banner`) 및 진입 차임음(1회)을 추가하고 `overlay-modal-open` 숨김 규칙을 연동했습니다.
  - **두상 밀착형 이집트 가발/두건 쉘(`getEgyptianHeadwearCapGeo`) & 역할별 다양화**: 구형 캡으로 인한 이마 중앙 뭉침·관자놀이 관통을 해소(5종 16×6 오픈-페이스 쉘)하고, 공주(삼분 땋은 가발+우라에우스/연꽃+귀걸이), 시녀 2인(사다리꼴 단발+연꽃 / 층진 땋은 중단발+뒤 리본), 왕궁 서기관(2단 이중 가발), 타조 깃털 시종 2인(삭발+금청록 리본 / 짧은 누비안 곱슬 가발), 정원 관리인(삭발+세마포 매듭), 바로 왕(부채꼴 네메스+우라에우스+이중관), 경비병(카트 전사 두건), 히브리 백성, 왕자 모세(2단 가발+디아뎀)를 다양하게 개편했습니다.

### [v1.3.6] - 2026-12-27 (`Patch`)
- **🌊 EP1 숨겨진·EP2 숨겨진(미리암)·EP3 스테이지 2(복셀) 물 진입·보행 효과음 및 시각 효과 추가 (`ep1_noah_hidden.js`, `ep2_exodus_hidden.js`, `ep3_david_base.js`, `ep3_david_st1_2.js`, `ep3_david_st3_end.js`, `index.html`, `admin.html`)**:
  - **EP1 숨겨진 스테이지 마을 개울·홍수 수면 (`ep1_noah_hidden.js`)**: EP3 숨겨진 스테이지와 동일한 Web Audio `water_splash`/`water_step` 합성, 팔면체(`OctahedronGeometry`) 물방울·동심원 파문 링(`RingGeometry`)·감속(`×0.84`, 깊은 홍수 `×0.68` 우선 유지)을 추가하고 `getNoahPlayerWaterSurfaceY()`로 목재 다리 3개 위 보행 및 점프 상공 발동을 배제했습니다.
  - **EP2 숨겨진 스테이지 파트 1 미리암 나일강 (`ep2_exodus_hidden.js`)**: 기존 강가 범위(`P1_BOUNDS.minX = -1.4`)를 유지하며 동일한 물소리·물방울·동심원 파문·감속(`×0.84`, 웅크리기 `×0.82` 곱연산 결합)을 적용하고, 공주 대리석 계단 배제·경비병 발각 리셋·파트 전환 및 종료 시 리소스 정리를 연동했습니다.
  - **EP3 스테이지 2 엘라 시냇물 복셀 전용 효과 (`ep3_david_base.js`, `ep3_david_st1_2.js`, `ep3_david_st3_end.js`)**: 타임어택·바위 회피 밸런스 보존을 위해 감속 없이(`×1.0`) 공유 `BoxGeometry` 기반 정육면체 물방울·수면 픽셀 거품·4변 사각형 픽셀 파문 프레임·복셀 감성 물소리를 추가하고, 물맷돌 채집 시 물튀김 보너스 연출 및 조준창/컷신 전환 중 물리 갱신·정리를 적용했습니다.

### [v1.3.5] - 2026-12-27 (`Patch`)
- **🕯️ EP3 숨겨진 스테이지 부하 헤어캡 이마 관통 보정 · `idx=3`/`idx=8` 개편 (`ep3_david_hidden.js`, `index.html`, `admin.html`)**:
  - **오픈-페이스 캡 16×6 정밀 비관통 보정 (`getCompanionOpenFaceCapGeo`)**: 오각형 두상(`getHeroBoyHeadGeo`) 정면 좌우 이마 코너가 얇은 숏컷 캡 위로 뚫고 나오던 현상을 `cols=16, rows=6`, `cornerBulge`, `browLift`, `zOff` 전방 보정으로 해소했습니다(4종 캡 전수 정점·중점 검사 기준 `clips=0`).
  - **청년 부하(`idx=3`) & 서쪽 후방 부하(`idx=8`) 개편**: `idx=3`은 비관통 `hair_parted` 캡 위에 풍성한 옆넘김 숏컷(`swept_short`)을 구성하고, `idx=8`은 모래빛 케피예 두건(`keffiyeh_clean`)으로 변경했습니다. 아울러 `cord`/`band`/`wrapped_turban`/`bandana_tied` 반지름을 보정된 캡 외곽에 맞췄습니다.

### [v1.3.4] - 2026-12-27 (`Patch`)
- **🕯️ EP3 숨겨진 스테이지 다윗 부하 11명 헤어 자연화 · 6종 스타일/4종 수염 개성화 (`ep3_david_hidden.js`, `index.html`, `admin.html`)**:
  - **이마 양쪽 '도깨비 뿔' 뭉침 완전 제거**: 단독 배치되던 `wispL`/`wispR`(`getHeroBangChunkGeo`) 뿔 조각을 전면 삭제하고, `getCompanionOpenFaceCapGeo(variant)` 4종(`hair_parted`/`hair_clean`/`hair_short`/`keffiyeh`)과 `addCompanionSideburns(hairGrp, colorHex, mode)`(`full`/`short`/`slim`)로 교체해 이마 돌출과 관통을 원천 차단했습니다.
  - **6종 헤어/두건 + 4종 수염 + 11인 개성 프리셋 (`COMPANION_APPEARANCE_PRESETS`)**: 전방 6명(`idx=0..5`)이 서로 다른 6가지 실루엣(`parted_wave`, `keffiyeh_clean`, `curly_headband`, `short_crop`, `wrapped_turban`, `bandana_tied`)을 착용하도록 구성하고, 수염 4종(`none`, `short_trim`, `square_full`, `mustache_goatee`)과 다양한 머리색·피부톤·광야 흙빛 의상 배색을 부여했습니다.

### [v1.3.3] - 2026-12-27 (`Patch`)
- **🕯️ EP3 숨겨진 스테이지 부하 헤어 개선 · 모바일 가로화면 동적 비겹침 UI · 옷자르기 사울 시야 확보 (`ep3_david_hidden.js`, `index.html`, `admin.html`)**:
  - **부하 오픈-페이스 케피예 두건 (`getCompanionOpenFaceHoodGeo`)**: 이마 중앙 머리카락 뭉침 3개와 잘못 회전된 `browRoll`·닫힌 구형 `hood`를 제거하고, 이마·눈썹을 완전 개방한 이중 폐곡면 두건·구레나룻·양쪽 관자놀이 옆머리로 교체했습니다.
  - **모바일 가로화면 동적 비겹침 레이아웃 (`syncDavidHiddenResponsiveLayout`)**: 토스트 알림(최상단 중앙 안전 슬롯), 잠입/정지 배너(하단 중앙 `#cam-bottom-bar` 상단 슬롯), 좌측 `#david-hidden-hud`를 실제 바운딩박스 기준으로 동적 배치하고, `#david-crouch-btn` 반응형 CSS 8곳을 동기화했습니다.
  - **옷깃 자르기·선택지·엔딩 카드 시야 개선**: 어두운 풀스크린 백드롭을 제거하고, 가로모드 옷자르기 창을 우측 하단 컴팩트 도크(좌측 58% 사울·다윗 개방)로 배치하며 3D 카메라 `lookAt`을 연동했습니다. 선택지 가로모드 2열 슬림화 및 엔딩 카드 초소형 가로 잘림 방지(`max-height`+스크롤)도 함께 반영했습니다.

### [v1.3.2] - 2026-12-27 (`Patch`)
- **🤝 이름 입력 화면 '친구와 함께하기' 명칭 변경 및 어린이 친화 안내 문구 통일 (`index.html`, `ep4_multiplayer.js`, `admin.html`)**:
  - **오프닝 우측 버튼 개편**: 유치·유년반 어린이에게 낯선 `🌐 멀티 플레이` 표현과 지구본 아이콘을 **`🤝 친구와 함께하기`**로 변경하고, 버튼 툴팁도 `에피소드 4 완료 시 친구와 함께하기 열림`으로 정비했습니다.
  - **연동 안내 문구 및 입장 모달 통일**: 버튼 클릭 시 에피소드 4 미완료 잠금 안내(`#opening-input-warn`)·토스트 문구와 입장 모달 상단 배지(`🤝 에피소드 4 친구와 함께하기`)·제목(`친구와 함께 마을 입장하기`)에서 `멀티플레이` 표현을 제거해 일관된 어린이 친화 용어로 맞췄습니다.
  - **전 모듈 캐시 갱신 동기화**: 모바일 브라우저에서 갱신된 스크립트가 즉시 반영되도록 `index.html`, `admin.html`, `CHANGELOG.md` 및 16개 JS 모듈 버전을 `v1.3.2`로 일괄 동기화했습니다.

### [v1.3.1] - 2026-12-27 (`Patch`)
- **🕯️ 에피소드 3 숨겨진 스테이지 기립 원거리 전방 발각 & 체크포인트 1→2→3 엄격 순차 진행·경고창 (`ep3_david_hidden.js`, `index.html`, `admin.html`)**:
  - **몸을 숙이지 않으면 원거리 전방 발각**: 기립 상태(`!hs.crouching`)에서는 낮은 엄폐 바위로 가려지지 않고(천장 석순 기둥만 차폐), 병사가 다윗 쪽을 향할 때(`±66°`, 최대 `50m`, 근접 `2.4m`) 즉시 발각 게이지와 전용 경고 배너가 뜨도록 강화했습니다.
  - **거점 1 확보 전 리스폰 보정**: 거점 1 저장 전에 들키면 동굴 입구(`DAVID_START_POS`)로 복귀해 거점 1부터 정식으로 도전합니다.
  - **체크포인트 1→2→3 엄격 순차 진행 & 경고 모달**: `ci === savedIdxNow + 1`일 때만 숙임 저장을 허용하고, 선행 거점을 건너뛰어 다음 거점이나 최종 은신처(`DEEP_HIDEOUT_POS`)에 진입하면 저장·진행을 차단한 채 경고 모달(`openDavidHiddenDialog`)과 필수 거점 비콘을 안내합니다.

### [v1.3.0] - 2026-12-27 (`Minor`)
- **🛶 에피소드 1 숨겨진 스테이지 「노아의 마지막 경고」 가족 캐릭터 전면 개편 · 방주 단계별 물리 동기화 · 헤어스타일 개선 (`ep1_noah_hidden.js`)**:
  - **노아의 가족 7명 전용 소프트 로우 폴리곤 캐릭터 전면 개편**: 기존 에피소드 4 제자(`peter`/`james`/`john`) 및 마을 여성 프리셋 재사용을 제거하고, 고대 노아 시대 메소포타미아 장인 가족 콘셉트의 전용 빌더(`NOAH_FAMILY_SPECS`, `createNoahFamilyArtisanArm`, `createNoahFamilyLeg`, `createNoahFamilyHead`, `createNoahFamilyMemberMesh`)로 아내·셈·함·야벳·세 며느리 7명 전원을 새로 구현했습니다. (`applyMiracleNpcLimbAnimation`, `rGrip`/`torsoPivot` 도구 부착 호환 유지)
  - **방주 건설 단계 연동 동적 물리·비계·사다리 및 미완성 공간 허공 보행 이중 차단**: 정적 플랫폼 등록 방식을 `arkPhysicsRefs` + `syncArkBuildPhysics()` 동적 제어로 개편해 보이는 단계 구조물과 보행 가능 영역을 1:1 동기화했습니다. 비계와 사다리를 `arkScaffoldMidGroup`(2/6부터 해금) · `arkScaffoldTopGroup`(4/6부터 해금)으로 분리하고, 4단계(`stage4`) 2층 선실 앞 모서리↔측면 보조 난간을 추가했으며, `updateNoahHiddenStageFrame()` 런타임 가드(3단계 내부 홀 점프 예외 포함)로 미완성 2·3층 빈 공간 진입 및 허공 보행을 원천 차단했습니다.
  - **노아 및 가족 7명 오픈-페이스(Open-Face) 헤어캡·두건 전면 개선**: 닫힌 구형 `IcosahedronGeometry` 캡이 정면 이마 중앙 피부를 뚫고 돌출되던 현상을 전용 오픈-페이스 셸 빌더(`getNoahOpenFaceHairCapGeo` 4종: `male_clean`/`male_parted`/`female_parted`/`female_kerchief`)와 `addNoahMaleSideburns()`로 교체해 근본 해소했습니다. 막내아들 야벳의 이마 중앙 원뿔 돌기를 제거해 자연스러운 청년 숏컷으로 바꾸고, 노아와 가족 전원의 머리띠·앞머리·두건을 헤어라인에 맞춰 자연스럽게 정렬했습니다.

### [v1.2.0] - 2026-12-27 (`Minor`)
- **🕯️ 에피소드 3 숨겨진 스테이지 「다윗 — 동굴 속의 선택」 정식 이식 및 전용 리마스터 BGM 3곡 탑재 (`ep3_david_hidden.js`, `assets/music/david_hidden_01~03.mp3/.ogg`, `core.js`, `index.html`, `admin.html`)**:
  - **사무엘상 24장 전 구간 체험**: 엔게디 광야 배경 내레이션 2슬라이드 → 입구 관찰(사울 군대 36명·군기 4개·2단 폭포·오아시스) → 병사 탐색 피신(`stealth_move`) → 사울 왕 착석 대기(`freeze_saul_enter`) → 사울 등 뒤 접근 및 옷깃 자르기(`cut_robe`, PC 키보드/모바일 점선 스와이프·경고/실패 이월 차단) → 절제와 용서의 선택 → 동굴 밖 전망 바위 결백 선포(`escape_cave`) → 성구 3종(삼상 24:6·11·17) 엔딩 카드 및 자유 탐험.
  - **순차 강조 체크포인트 빛기둥 & 상승 스파클**: 은신 거점 1→2→3(`8.2m`)과 최종 깊은 은신처(`9.2m`)에 볼류메트릭 이중 빛기둥·부유 크리스탈·회전 헤일로·확장 파동 링·상승 스파클(26개)을 장착해 진행 순서대로 점등·전환하며, 완료 거점은 낮은 에메랄드 잔광으로 축소하고 단계 종료 시 모든 비콘과 HTML 배지를 완전히 정리합니다.
  - **다윗 부하 11명 바위 밀착 은신·실체 충돌·의복 리깅**: 횃불 없는 자연 동굴 깊은 은신처에 부하 11명 전원이 바위 뒤에 바짝 붙어 웅크리며, 골반·2단 치마자락 리깅과 속튜닉 재질·어깨 숄·둥근 천 허리띠로 피부 노출과 원통 느낌을 해소하고, 인물·군기 통과 방지 충돌 솔버(`resolveDavidHumanCollisions`)를 적용했습니다.
  - **전용 리마스터 배경음악 3곡 탑재**: EP3 다윗 하프 테마 변주 BGM(`david_hidden_01_cave_stealth`, `david_hidden_02_choice_tension`, `david_hidden_03_engedi_peace`, MP3/OGG 총 6파일)과 디바이스별 포맷 자동 분기·크로스페이드·Web Audio 폴백을 연동했습니다.
  - **월드맵 해금 강조 & 관리자 연동**: `core.js`의 `updateWorldMapEpisodePinsUI()` 분기 순서를 정비해 EP3 숨겨진 스테이지 해금 시 보라·황금 발광(`.map-pin-hidden-ready`)과 `EP 3 · 🕯️숨겨진 열림!` 배지가 항상 일관되게 표시되도록 하고, `admin.html`에 `david_hidden` 필터·`✨ 숨겨진` 직행 버튼·프로필 `✨ 숨겨진 완주` 체크박스를 연동했습니다.

### [v1.1.0] - 2026-12-24 (`Minor`)
- **✨ 숨겨진 스테이지 해금 안내 3단계 시스템 (`core.js`, `index.html`)**:
  - 에피소드 1~4 완주 직후(인증서 닫기 · 오픈월드 복귀 · 모험의 증표 닫기)에 `"에피소드 1~4 완주를 축하해요! 월드맵의 ✨ 숨겨진 스테이지가 열렸어요!"` 축하 팝업(`#hidden-stage-unlock-modal`)을 표시합니다.
  - 월드맵(`#screen-map`)에서 플레이 가능한 미클리어 숨겨진 스테이지가 있는 에피소드 핀을 보라·황금 반짝임 효과(`.map-pin-hidden-ready`)와 `숨겨진 열림!` 배지, 상단 안내 문구(`#world-map-subtitle`)로 강조합니다(클리어 후 `🏅완주 ✨` 전환).
  - 계정별 `localStorage`(`bible_seen_hidden_unlock_v1_<player>`)를 통해 기존 EP4 완주자도 월드맵 진입 및 클라우드 동기화 완료 시 신규 해금 스테이지 안내를 1회 받습니다(향후 EP3·EP4 숨겨진 스테이지 추가 시 자동 확장).
- **🔥 에피소드 2 숨겨진 스테이지 모바일 UX · 애니메이션 · 수풀 개선 (`core.js`, `ep2_exodus_hidden.js`)**:
  - `core.js`에 `onAfterCharacterAnim` 후처리 훅을 도입해 EP4의 `__ep4Skip*` 처리 순서를 보존하면서 파트 1 미리암 숙이기와 파트 2 밤 도망 모세 웅크림이 `ep4CharacterAnimator`에 덮어써지지 않고 정상 작동하도록 수정했습니다(`#exodus-crouch-btn` 터치 `z-index` 보강 및 모달 가드 추가).
  - 모세 그림자극(`#exodus-shadow-cutscene`)의 고정 `aspect-video`와 `960×540` 고정 크기를 제거하고, `100dvh` + `safe-area-inset` Flex 레이아웃과 DPR 대응 `computeShadowStageViewport()` 풀블리드 배경/비율별 안전 프레이밍으로 모바일 세로·가로·태블릿·PC 전 비율에서 잘림을 해소했습니다.
  - 수풀 은신 게이지(`#exodus-bush-timer`)를 중앙 하단에서 좌측 상단 `#exodus-hidden-hud` 내부로 도킹하고 중복 상태 배지를 자동 숨겨 모바일에서 캐릭터를 가리지 않도록 개선했습니다.
  - 은신 수풀을 5개 → 7개 다면체 잎 덩어리로 확대(`r = 2.80`, 바닥 링 `2.45~2.85`), 벽돌 더미 인접 수풀 2곳(`p2_b6`, `p2_b7`)을 `±15.2, 11.5`로 조정하고, 모세가 숨는 동안만 해당 수풀을 반투명(`opacity: 0.56`) 처리해 시인성을 보강했습니다.
- **🎮 에피소드 4 모션·연출 보완 & 관리자 숨겨진 스테이지 관리 확장 (`ep4_miracle_assets.js`, `ep4_miracle_stages.js`, `ep4_miracle_world.js`, `ep4_miracle_base.js`, `admin.html`)**:
  - 온라인 멀티플레이 마을 양 돌보기(`pet_sheep`) 누락 모션 분기 2곳(`updateDiscipleSmoothPose`, `CharacterAnimator.update`)을 보완했습니다.
  - 스테이지 4 승천 구름(`footCloudPuffs`, `surroundingClouds`)을 무광 `MeshPhongMaterial`로 통일하고, 오픈월드 NPC 캡슐 이름표(`updateWorldLabelPos`) 7곳의 머리 위 여백 인자 및 바위 상단 발판(`addLowPolyRock`) 범위를 보정했습니다.
  - `admin.html`에 에피소드 2 `✨ 숨겨진` 직행 버튼, 로그 필터(`noah_hidden`, `exodus_hidden`), 프로필 `✨` 배지 및 `hiddenCleared` 편집·병합 기능을 반영했습니다.

### [v1.0.0] - 2026-12-24 (`정식 출시`)
- **🔥 에피소드 2 숨겨진 스테이지 「모세, 부르심을 받다」 및 전용 BGM 5곡 이식 (`ep2_exodus_hidden.js`, `core.js`, `index.html`, `assets/music/exodus_hidden_*.mp3/.ogg`)**:
  - PART 1(나일강·갈대상자·미리암 은신/숙이기 버튼·공주 발견 컷신), PART 2(이집트 왕궁·2층 발코니·1/2층 외벽 벽화 분리·솔리드 그림자극·밤 탈출 기둥/수풀 엄폐·경비병 17명 시야 차폐), PART 3(미디안 광야 40년·양 인도·불타는 떨기나무·신발 벗기 엔딩) 전 구간을 `v1.0.0`에 통합했습니다.
  - 에피소드 2 메인 멜로디(`EXODUS_EPIC_MELODY`) 기반 상황별 변주 배경음악 5곡(나일강 자장가·왕궁 낮·야간 추격·미디안 광야·불타는 떨기나무, MP3/OGG 총 10파일)과 크로스페이드·음성 덕킹·거리 페이드아웃·Web Audio 자동 폴백을 연동했습니다.
- **🎮 에피소드 4 미션 · 미니게임 6종 전면 개편 및 편의성·연출 이식 (`core.js`, `ep4_miracle_assets.js`, `ep4_miracle_base.js`, `ep4_miracle_stages.js`, `ep4_miracle_world.js`, `ep4_mp_village.js`)**:
  - **반석 위의 집(`par_builder`)**: 서쪽 갈릴리 바닷가 언덕 반석과 해변 모래 터로 무대를 옮기고, 4단계 도구 건축(망치질 → 톱질 → 못질 → 미장)·단계별 빛기둥 화음 효과음·깊은 암석 기단 평탄화·바다 쪽 정면 주택·양쪽 집이 모두 보이는 강풍 폭풍 컷신·미션 완료 후 반석 집과 모래 집 잔해 영구 보존(충돌체 포함)을 적용했습니다.
  - **호산나 예루살렘 입성(`ev_palm`)**: 나귀 위에 앉아 계신 예수님 자세와 다리 가림 정비를 적용하고, 박자에 맞춰 앞으로 나아가는 리듬 진행 방식(미스 시 초기화 없음)·종려가지/겉옷 길 연출·콤보 배지를 반영했습니다.
  - **섬김의 다락방(`ev_washfeet`)**: 두 손 수건 이동, 허리 아마포 수건 띠, 발을 향해 물줄기를 붓는 토기 물주전자, 아담한 청동 대야, 두 사람 투샷 카메라, 끊김 없는 단일 긴 수건 문지르기, 신발 벗은 맨발 제자 표현, 의자·대야 간격 및 입장/퇴장 보행을 적용했습니다.
  - **선한 사마리아인(`ev_samaritan`)**: 길가에 누운 환자와 3단계 응급 처치(상처 닦기 → 기름 바르기 → 붕대 감기) 3D 액션, 팔로 등을 감싸 부축해 여관 병상까지 걷는 보행(조이스틱·키를 밀고 놓으며 속도 조절, 과속 시 `"빠르게 걸으면 환자가 힘들어해요!"` 휴식 안내), 여관 4벽 실내 판정 및 병상 안착 전환을 적용했습니다.
  - **열 명의 나병환자(`ev_lepers`)**: 고침 받은 열 사람 가운데 하나님께 감사하러 돌아온 사마리아인을 찾아 예수님께 동행하는 감사 컷신 미션을 적용했습니다.
  - **어린이들을 축복하시는 예수님(`ev_children`)**: 탁 트인 나무 주변에 전 레벨 유치 난이도 기준(12명 2겹)으로 통일된 제자들이 둘러서 순찰하고, 제자 반경 진입 시 부드럽게 밀려나는 패널티와 예수님께 도착했을 때 머리 쓰다듬기 축복 컷신 후 말씀이 이어지도록 개편했습니다.
  - **기타 개선**: 가나 혼인잔치(`ev_cana`) 난이도별 수량 조정 및 다중 운반 안내, 메인 스테이지 1 그물 붙잡기 체크포인트 재도전·유지 피로 완화, 메인 스테이지 3 넘어짐 PC 키보드 기상 보정, 배포용 아마포 천막 안내 문구 정비를 반영했습니다.
- **📜 에피소드 4 탐험수첩 「말씀」 10종 가시성·지역 힌트 & 승천 말씀 자동 보정 반영 (`game_catalog.js`, `ep4_miracle_base.js`, `ep4_miracle_world.js`, `ep4_miracle_stages.js`)**:
  - 여리고 여관 앞 `[비유 체험] 선한 사마리아인`(`ev_samaritan`, `wd_luke1037`)의 미완료 발밑 빛 색상이 완료 색상(`0x10b981`)과 같았던 문제를 로즈 레드(`0xf43f5e`)로 분리해 미완료 상태를 명확히 구분할 수 있도록 수정했습니다.
  - 승천 엔딩(`miracleAscensionSeen`) 이후에도 `wd_matt2820`이 수첩에 누락되지 않도록 `backfillMiracleLegacyNotebookMissions()`와 승천 재진입 구간에서 자동 보정합니다.
  - 탐험수첩 미발견 말씀 카드 10종에 각 지역(`region`) 및 발견 힌트(`hint`)를 추가했으며, 배회형 `🟣말씀` NPC 3인은 오픈월드 시인성을 위해 기존 형태를 유지했습니다.
- **👣 에피소드 4 「모험의 증표 > 예수님의 발자취」 7단계 확장 & 신규 인게임 3D 카드 2종 이식 (`game_catalog.js`, `core.js`, `admin.html`)**:
  - 누적 10개와 전체 완료(21개) 사이에 **5단계 「🧺 사랑의 섬김이」(누적 14개 · 나눔의 바구니 · 로즈 코랄 `SRV-`)** 및 **6단계 「🕯️ 소망의 등불지기」(누적 18개 · 소망의 등불 · 청록 틸 `LMP-`)**를 신설하고, 기존 「👑 부활의 기쁜 증인」(`fp_5`)을 7단계로 승격해 기존 저장 기록을 무손실 보존합니다.
  - 인게임 3D 모델 디오라마 앞면, 상단 우측 2D 메달리온, 모험의 증표 하단 안내 문구(`3·5·7·10·14·18개 및 전체 완료`), 관리자 1~7단계 표시 및 Apps Script 템플릿 순서를 일괄 동기화했습니다.
- **🎺 월드맵 신규 오케스트라 모험 BGM · 기적(`miracle01`) MP3 변환 · 노아 히든 스테이지 OGG 변환 & 디바이스별 OGG/MP3 자동 분기 이식 (`core.js`, `ep4_miracle_base.js`, `ep4_miracle_stages.js`, `ep4_multiplayer.js`, `ep1_noah_hidden.js`, `assets/music/`)**:
  - 반 선택·월드맵 화면에 4/4박자 128 BPM 오케스트라 행진곡 **「출발! 약속의 대륙으로!」**(`worldmap_bgm.ogg` / `worldmap_bgm.mp3`, 127.5초 무이음새 루프 · 0.9초 페이드인 · 제스처 언락 · 음소거/탭 전환 정지·재개 · Web Audio 자동 폴백)를 적용했습니다.
  - 노아 히든 스테이지 배경음 3종(`noah_hidden_01_sunny`, `noah_hidden_02_solemn`, `noah_hidden_03_rain_peace`)의 `.ogg`(44.1kHz Stereo, libvorbis `-q:a 5`)를 탑재하고, `ep1_noah_hidden.js`에 2단계 포맷 폴백(`.ogg ↔ .mp3` → Web Audio) 및 월드맵 BGM 중복 정지 훅을 연동했습니다.
  - 공용 `window.pickOptimalBgmSources()` 분기 유틸리티를 이식해 안드로이드(`window.Android` WebView 포함)·PC에서는 저용량·무이음새 `.ogg`를, iPhone/iPad·Safari에서는 `.mp3`를 우선 로드하도록 월드맵·기적 오픈월드(`miracle01.ogg` / `.mp3`)·노아 히든 스테이지(`noah_hidden_01~03`) 모두에 적용했습니다.
- **✨ 에피소드 1 숨겨진 스테이지 「노아 — 마지막 경고」 이식 반영 (`ep1_noah_hidden.js`, `assets/music/noah_hidden_01~03.mp3`, `core.js`, `ep4_miracle_base.js`, `ep4_miracle_assets.js`, `index.html`, `admin.html`)**:
  - 개발 폴더(`DEV`)의 노아 숨겨진 스테이지 오픈월드(방주 건설·가족 공동 건축·마을 전파·동물 7쌍 탑승·홍수 비 연출·엔딩 카드·전용 MP3 배경음 3종·사다리 한손 망치질·그림자/깜박임 안정화) 및 관리자 `✨ 숨겨진` 직행 버튼을 `v1.0.0` 배포 폴더에 통합했습니다.
  - **화자별 소프트 애니멀리즈 + 1:1 동기화 타이핑 적용**: 공용 `MiracleAnimaleseTyper`와 `NOAH_HIDDEN_ANIMALESE_PROFILES`(9종)를 이식해 숨겨진 스테이지 전 대사와 엔딩 모달(`#noah-hidden-ending-msg`)을 화자별 포먼트 애니멀리즈 + 글자 타이핑(터치 즉시 완성)으로 통일했습니다(EP4 성우/TTS 대화창 비간섭).
  - **4단계 문구 정비 & 전 구간 HUD 게이지 바 1:1 연동**: `4단계 · 방주로 돌아가기` / `4단계 · 노아와 이야기 나누기` 문구 정비 및 1단계 재료 수집(`0/6→6/6`)·매 망치질(18타)·4단계 방주 복귀(`0%→100%`·`방주 도착`)·5단계 가족 탑승(`탑승 선택`)까지 왼쪽 게이지 바와 카운터를 실시간 연동했습니다.
- **🎉 출발! 성경 탐험대! v1.0.0 정식 출시 & 관리자 서버 인증 보안 강화 (`admin.html`, `index.html`, 전체 14개 JS 모듈)**:
  - **관리자 비밀번호 은닉 및 서버 측 세션 토큰 인증 전환**: `admin.html`과 문서 내 평문 비밀번호를 완전히 제거하고 Google Apps Script(`Code.gs`) 스크립트 속성(`ADMIN_PASSWORD`) 기반 서버 검증 + 6시간 유효 임시 세션 토큰(`CacheService`) + 5회 실패 5분 잠금(브루트포스 방어) + `doGet` 무단 전체 조회 차단을 적용했습니다.
  - **공식 버전 `v1.0.0` 일괄 동기화**: `index.html`, `admin.html`, 전체 14개 JS 모듈 및 버전 정보 팝업을 `v1.0.0` 정식 출시 버전으로 통일했습니다.

---

## 📦 이전 개발 이력 (v4.3.0 ~ v5.4.0)

### [v5.4.0] - 2026-12-04 (`Minor`)
- **EP4 온라인 어린이·클럽 캐릭터 수확 작업 바구니 체형 피팅 (`ep4_miracle_assets.js`, `ep4_multiplayer.js`)**:
  - `HARVEST_SLING_FIT_PROFILES` (`default`, `pathfinder_v2`, `adventurer_v2`, `club_v1`, `child`) 및 `resolveHarvestSlingFitProfileKey()`를 추가해 캐릭터 체형별로 어깨끈 앵커와 고리버들 바구니 위치·비율·기울기를 맞춤 피팅했습니다.
  - `MiracleMultiplayer`에서 `_localHarvestBagPreset` 추적 및 원격 플레이어 `safePreset` 전달을 통해 캐릭터 전환 시에도 바구니가 즉시 재장착되도록 개선했습니다.
- **EP4 밀밭 돌 골라내기 & 1세기 이스라엘 가시 식물 3종 근접 제거 업데이트 (`ep4_miracle_assets.js`, `ep4_miracle_world.js`, `ep4_mp_village.js`, `ep4_multiplayer.js`, `admin.html`)**:
  - 온라인 농사 1단계 돌 골라내기 6개(`FARM_ROCK_POINTS` + `rockMask` 비트마스크)와 2단계 가시덤불 3종(`createIsraelThornyFloraMesh`: `가시넝쿨`·`가시버넷`·`들엉겅퀴`, 6개 `vineMask`)을 실제 위치 가까이 이동해 1개씩 제거하도록 개편했습니다.
  - 바닥 유도 링(`_farmRockTargets` / `_farmVineTargets`), CRDT OR-병합, 관리자(`admin.html`) `rockMask`/`vineMask` 초기화 및 싱글플레이(씨 뿌리는 자의 비유) 가시덤불 에셋 통일을 반영했습니다.
- **공동 건물 포도주 항아리 & 꾸미기 상점 2.5D/SVG 그림 업데이트 (`ep4_miracle_base.js`, `ep4_mp_village.js`)**:
  - `_getLiquidSurfaceMat` 및 `createBuildingAmphoraProp(..., opts)` (`WINE_JAR_OPTS`)를 도입해 시장 진열대·완공/미완공 상점·공방·잔치집 대야/금잔/항아리에 포도주 수면과 광택 링을 추가했습니다.
  - 마을살림 공방 및 마을 일지의 `decor_feast_courtyard` 6·7단계(`idx === 5`, `idx === 6`) 2.5D 미리보기 모델과 SVG 아이콘 그림을 포도주 표현에 맞춰 업데이트했습니다.
- **야곱의 우물 물레·두레박 4단계 물 긷기 애니메이션 (`ep4_miracle_assets.js`, `ep4_miracle_world.js`, `ep4_multiplayer.js`, `ep4_mp_village.js`)**:
  - `window.buildMiracleJacobWellRig()`를 분리해 물레 피벗·신축 밧줄·물 차오르는 두레박·수면 파문 링을 구성하고 `updateWellDrawAnimation()` 4단계 물 긷기 연출을 구현했습니다.
  - 플레이어·원격 친구 전용 `draw_water` 전신 포즈 및 멀티플레이 `drawingWater` 상태 동기화를 추가했습니다.

### [v5.3.2] - 2026-12-04 (`Patch`)
- **EP4 온라인 가로모드 낚시 UI 캐릭터 가림 해결 (`index.html`, `ep4_mp_village.js`)**:
  - 가로모드(`@media (orientation: landscape)`)에서 낚시 조작 패널(`#mp-fishing-ui`)을 좌측 하단 슬림 도크로 이동하고, 모바일 가로 화면(`max-height: 540px`)에서 게이지·버튼 여백과 보조 문구를 컴팩트하게 압축했습니다.
  - `updateFishingFrame()`의 가로모드 카메라 구도를 보정해 캐릭터가 화면 우측 상~중앙에, 찌가 좌측~중앙 수면에 배치되도록 해 낚시 창과의 겹침을 완전히 제거했습니다.
- **EP4 온라인 밭 물주기 전용 모션 · 물항아리 소품 & 물줄기 연출 (`ep4_miracle_assets.js`, `ep4_multiplayer.js`, `ep4_mp_village.js`)**:
  - 1세기형 테라코타 물항아리/물주전자 3D 소품(`createMpWateringJarProp`) 및 전용 전신 물주기 모션(`water_farm`)을 추가했습니다.
  - `farm_plot` 물주기 단계(`step === 3`, 1/3·2/3·3/3 전부)에서 `playerChopAnimTimer`(도끼/곡괭이 농기구)를 호출하지 않도록 차단하고, 물항아리를 기울여 파란 물방울 포물선 파티클을 밭 고랑에 뿌리며 멀티플레이 원격(`wateringFarm`)까지 동기화했습니다.

### [v5.3.1] - 2026-12-04 (`Patch`)
- **겨자씨 미션(`par_mustard`) 초기 성장 버그 수정 및 재시작 전까지 영구 유지 (`ep4_miracle_world.js`)**:
  - 저장 키를 플레이어별(`ep4_mustard_planted_v2_<explorerName>`)로 분리하고 `!hasMustardDone`일 때는 나무 생성·복원을 차단해 처음 시작 시 이미 성장해 있던 문제를 해결했습니다.
  - 미션 완료 후에는 스테이지 이동·재접속 후에도 계속 유지되며, `🔄 미션 다시하기`로 재시작할 때만 초기화(`status: 'cleared'`)됩니다.
- **스테이지 2 (`main2_loaves`) 전 레벨 12바구니 통일 (`ep4_miracle_stages.js`)**:
  - 유치반 포함 모든 레벨에서 남은 조각 `12바구니`를 수거하도록 변경했습니다.
- **스테이지 1 (`main1_galilee`) 깊은 바다 항해 목적지 빛기둥 강화 (`ep4_miracle_stages.js`)**:
  - `sail_to_deep` 목적지 비콘에 안개 영향을 받지 않는(`fog: false`) `95m` 고대비 황금 이중 빛기둥(`#fef9c3`/`#facc15`) 및 상승 빛 입자 8개를 적용했습니다.
- **스테이지 3 (`main3_cross`) `[내가 들기]` 안내 MP3 연동 확인 (`ep4_miracle_stages.js`, `assets/voice/ep4_st3_carry_01.mp3`)**:
  - `[내가 들기]` 선택 대화창이 `ep4_st3_carry_01.mp3` 재생 엔진과 정상 연동됨을 검증했습니다.

### [v5.3.0] - 2026-12-04 (`Minor`)
- **관리자(Admin) 온라인 마을(방) 진행상황 · 마을 일지 통합 관리 시스템 도입 (`admin.html`, `ep4_mp_village.js`)**:
  - **🌐 온라인 마을 대시보드 & 4탭 상세 관리 (`admin.html`)**: Firebase Realtime DB(`/mp_rooms`)와 연동하여 모든 온라인 마을의 실시간 접속자·마을 일지(11종)·공동 건축(5종)·공방 꾸미기·보너스 달란트·성전/도르가 헌금·농사·별점·참여 대원/가방·소식을 조회·수정·초기화·삭제하고 CSV로 내보낼 수 있습니다.
  - **🪙 보너스 달란트 · 📢 선생님 공지 · CRDT 강제 동기화 (`ep4_mp_village.js`)**: `meta.adminBonusTalents` 지원, 감소·취소 수정 시 `epoch + 1` 강제 동기화(접속 중 대원 가방 자원 보존 포함), 마을 게시판 선생님 공지 등록을 적용했습니다.

### [v5.2.3] - 2026-12-04 (`Patch`)
- **전 에피소드 우측 점프 버튼 인체공학 재배치·대형화 및 투명 확장 히트박스 적용 (`index.html`)**:
  - **🦘 엄지 스윗스팟 재배치 & 크기 확대**: 가로모드·태블릿·PC에서 우측 점프 버튼(`#jump-action-btn`)을 구석(`8~16px`)에서 안쪽·위쪽(`right: 20~44px`, `bottom: 20~40px` + `safe-area` 여유)으로 끌어올리고 크기를 `64~84px`(모바일 세로 `60~68px`, 터치 면적 +64~68%)로 확대했습니다.
  - **🎯 투명 확장 히트박스 · 세로모드 균형 · `safe-area` 보정**: 시각 방해 없이 터치 성공률을 높이는 확장 히트박스(`::after`)와 눌림 발광 피드백(`:active`)을 추가하고, 액션 버튼 간격(`gap`) 확대·세로모드 카메라 바 중앙 보정(`calc(50% + 10px)`)·좌측 조이스틱 `safe-area` 하한 보정을 적용했습니다.

### [v5.2.2] - 2026-12-04 (`Patch`)
- **EP4 온라인 패스파인더 · 어드벤처러 캐릭터 명칭·설명 정비 및 씩씩한 패스파인더 대원 벨트·진한 파랑 상의 고도화 (`ep4_multiplayer.js`, `ep4_miracle_assets.js`, `admin.html`, `index.html`)**:
  - **캐릭터 이름·설명 정비**: `든든한 패스파인더 대원` / `씩씩한 패스파인더 대원`(`파란 반팔 · 카고 반바지`) / `용감한 어드벤처러 대원` / `명랑한 어드벤처러 대원`(`노란 반팔 · 데님 반바지`)으로 명칭과 설명을 변경하고 `admin.html` 선택창도 동기화했습니다.
  - **씩씩한 패스파인더 대원 상의 색상·벨트 조형 보완**: `CLUB_V2_PALETTES.pathfinder_v2` 상의를 기존 패스파인더 대원과 동일한 진한 파랑(`#2563eb` / `#1d4ed8`)으로 변경하고, 티셔츠 밑단을 벨트 상단(`y = 0.924`) 위로 올린 뒤 12각 허리 윤곽에 밀착하는 360° 입체 가죽 벨트(`getClubV2BeltGeo`)·카키 벨트 고리 5개·사각 은색 버클 프레임을 적용했습니다.

### [v5.2.1] - 2026-12-03 (`Patch`)
- **EP4 온라인 좌측 HUD「마을 일지」표기·진행도 연동 수정 (`ep4_miracle_base.js`)**:
  - `updateMiracleNotebookHudBadge()`가 존재하지 않던 `getJournalProgressSummary` 대신 실제 발자취 메서드(`getUnlockedFootprintCount` / `getTotalActiveFootprints`)를 연동하고 2줄 라벨(`.book-title-lines`)을 `마을 일지` + `n/11`로 표시하도록 수정했으며, 탭 지정 열기(`openMiracleNotebookModal`)도 일치시켰습니다.
- **EP4 온라인 「마을 일지」 전체 26종 일러스트 2.5D 아이소메트릭 스튜디오 고도화 (`ep4_mp_village.js`, `index.html`)**:
  - `_renderShop25DSnapshot`에 비율별 렌더 타겟/캔버스 캐시(`_shop25DBuffers`: 기본 `576×456→320×253`, 성전 `640×384→320×192`, 파노라마 배너 `780×268→520×178`)를 도입하고 `_buildJournalPreviewModel(key)` · `getJournalIllustration(key)`를 구현했습니다.
  - 성전·도르가·마을 축복 파노라마 배너·공동 건물 5종·꾸미기 4종·채집 활동 3종은 8각 디오라마 기단과 자연광 조명으로, 가방/소식 초소형 아이콘 7종은 기단 없는 타이트 2.5D PNG 캐시로 렌더링하며(WebGL 불가 시 2D SVG 자동 폴백), 자동 쪽 나누기와 모바일 무스크롤 레이아웃을 유지했습니다.

### [v5.2.0] - 2026-12-03 (`Minor`)
- **EP4 온라인 「마을살림 공방」 · 「🌾 곡물 가게」 실제 3D 에셋 2.5D 아이소메트릭 스튜디오 고도화 (`ep4_mp_village.js`, `index.html`)**:
  - 기존 2D SVG 일러스트 대신 공유 Three.js WebGL `renderer`와 `THREE.WebGLRenderTarget`(`576×456`) + `OrthographicCamera`를 사용해 실제 로우 폴리 3D 모델(꽃길 화분·은혜의 거목/돌벤치/천막·잔치집 8단계/이웃 초청·실내 가구·밀단/씨앗 자루/보물상자)을 8각 디오라마 기단과 버텍스 밀착 프레이밍, 자연광 스튜디오 조명으로 `320×253` 고해상도 PNG로 캐시 렌더링합니다 (`_renderShop25DSnapshot`, `_buildShopPreviewModel`, `_buildGrainPreviewModel`, `getShopItemArtHtml`, `getGrainShopArtHtml`).
  - WebGL 또는 `renderer`를 사용할 수 없는 환경에서는 기존 2D SVG(`getShopItemSvg`, `getGrainShopSvg`)로 자동 폴백되며, 데스크톱·모바일 가로/세로 모든 화면 비율에 맞춰 무스크롤로 자동 크기 조정되고 소형 정사각형 아이콘에서는 상단 칩 겹침을 방지했습니다.
- **월드맵 첫 시작 에피소드 바로 시작 (`core.js`)**:
  - `shouldSkipEpisodeStageSelectModal(epKey)`를 추가하여 클리어·완주 기록이 없는 첫 시작 에피소드를 선택하면 스테이지 선택창(`#episode-stage-select-modal`)을 생략하고 바로 `1`스테이지부터 시작하도록 개선했습니다.

### [v5.1.1] - 2026-12-03 (`Patch`)
- **헤롯 성전·전체 맵 계단/개체 빠짐 방지 물리·충돌 보강, 사다리 등반 복구 및 상점거리 아치 상단 점프 보행 개방**:
  - **🧱 헤롯 성전 & 전체 맵 계단/개체 빠짐 원천 차단**: 성전 전면 망루 3기·성소·열주·화로 받침대 등 누락 충돌체 19종 및 실내 가구·여리고 여관·반석 부지·골고다 십자가 충돌을 보강하고, 전 계단 하부에 `wallOnly` 솔리드 코어와 저프레임 낙하 수직 스윕 착지를 적용해 계단 및 개체 내부로 빠지는 현상을 해결했습니다.
  - **🪜 사다리 등반 복구 & 🏛️ 상점거리 아치 상단 보행 개방**: 상점·가옥 사다리 등반 루프를 복구하고, 북·남 석조 아치 상단 보행 플랫폼(중앙 하부 거리 통행 개방 유지)을 추가해 2층 다락 지붕에서 점프로 아치 위에 올라 횡단할 수 있습니다.

### [v5.1.0] - 2026-12-03 (`Minor`)
- **EP4 온라인 마을살림 공방 · 곡물 가게 상점 UI 개편 및 SVG 프레임 클리핑 적용 (`ep4_mp_village.js`, `index.html`)**:
  - **마을살림 공방 그림 카드 4탭 상점화**: 무스크롤 그림 카드 그리드·페이지 넘김(◀/▶·점 표시·터치 스와이프)·우측 상세 패널·커스텀 SVG 상품 일러스트 UI로 개편했습니다(상시 낮 구성 4탭: `테라코타 꽃길`, `은혜의 거목`, `잔치집 증축` 8단계+`이웃 초청하기`, `실내 가구`).
  - **곡물 가게 전용 모달 분리**: `🌾 곡물 가게`에 `mp-grain-shop-modal`을 신설해 수확한 황금 밀단 납품과 밀 씨앗 구입/무료 지원을 한 화면에서 처리하도록 개선하고, `updateHarvestButtonUI`/`performContextAction`과 연동했습니다.
  - **SVG `<clipPath>` 프레임 클리핑 일괄 적용**: 상품 일러스트·마을 일지 프레임형 SVG(`temple`, `dorcas`, `village_celebration`, `fishing`, `farm`, `pasture`)의 하단 모서리가 둥근 테두리 밖으로 삐져나오지 않도록 고유 ID 클리핑을 적용했습니다.
- **EP4 온라인 접속 UX · 신규 대원 2종 · 네비게이터 일치화 · 계단 충돌 보정 (`ep4_multiplayer.js`, `ep4_miracle_assets.js`, `ep4_mp_village.js`, `admin.html`, `index.html`)**:
  - **온라인 마을 접속 UX 개편**: 기본 방 이름을 `광릉내 어린이`로 변경하고 최근 접속 마을 자동 입력, 플레이어별 방문 마을 로컬·Firebase(`mp_user_rooms`) 동기화, 「기존 마을 들어가기」 실시간 접속 인원 표시, 모바일 가로모드 컴팩트 레이아웃을 반영했습니다.
  - **신규 「패스파인더 (NEW)」 · 「어드벤처러 (NEW)」 대원 2종 추가 (총 15종)**: 소프트 로우폴리 클레이 조형과 오른쪽 어깨 클럽 심볼 패치, 대기실 3스튜디오 조명을 적용했습니다.
  - **네비게이터 클릭 빛기둥 목표 일치화 & 계단 충돌 보정**: 상단 미니 네비게이터 클릭 시 실제 목표 건물·밭·채집 위치에 정확히 빛기둥이 솟도록 통일하고(`locateFocusedSite` / `locateDirectPosition`), 반석 위의 집·4대 상점·헤롯 성전 계단 발판/난간 오르내림 충돌 판정을 다듬었습니다.
- **튜토리얼 보강 · 가변형 액션 버튼 · 그래픽 절전/싱글 상자/엔딩 스킵 (`core.js`, `ep4_miracle_base.js`, `ep4_miracle_world.js`, `ep4_miracle_stages.js`, `index.html`)**:
  - **화면 안내(튜토리얼) 확장**: 전 에피소드(EP1~4) 튜토리얼에 `⚙️ 그래픽·절전` 안내를 추가하고, EP4 온라인 마을에서는 `📖 마을 일지` 소개 및 `🧭 방향 내비게이터` 터치 위치 표시(빛기둥) 안내를 추가했으며 `openMenu` 좌측 안내 방향을 보정했습니다.
  - **전 기기 가변형 액션·점프 버튼 & 시점 드래그 통과**: `#action-zone` 버튼들을 CSS `clamp()`/`min(dvh, vw)` 반응형으로 축소하고 여백 영역 `pointer-events-none`/버튼 `pointer-events-auto`를 적용했습니다.
  - **렌더 성능 & EP4 싱글 보완**: 3D 캔버스 `GamePerfManager.shouldRenderFrame` / idle UI FPS 제한·반광 가드를 적용하고, EP4 싱글 보물상자 3개·재입장 반석 집 복원·엔딩 영상 재시청 시 건너뛰기 허용을 이식했습니다.

### [v5.0.0] - 2026-12-02 (`Major`)
- **EP4 온라인 협동 마을 풀 시스템 이식 — 상시 낮 버전 (`ep4_mp_village.js`, `ep4_multiplayer.js`, `ep4_miracle_assets.js`, `ep4_miracle_base.js`, `ep4_miracle_world.js`, `core.js`, `index.html`)**:
  - **밤 변화 및 야간 전용 요소 전면 제외**: `MiracleDayNight` 주기, 야간 손 등불(`_attachNightOilLampToCharacter`), 따뜻한 마을 화로(`decor_braziers`) 및 잔치집 9단계 화로, 밤 원형 돌담 양 우리·저물녘 목자 이동·잠든 양젖 제한·밤 양털 3타 느린 깎기, 밤바다 대어 보너스 낚시(2배 입질/2~3마리), 밤 시세 변동은 제외하고 상시 낮 기준으로 쾌적하게 동작하도록 구성했습니다.
  - **협동 건축 · 경제 · 생활 콘텐츠 이식**: 2층 반석 위의 집 계단·실내 가구 6종, 1세기 석조 상점 4종(우유·생선·곡물·옷), 마을살림 공방, 갈릴리 선착장 타이밍 낚시 미니게임, 야곱의 우물 연동 5단계 농사, 언덕 양떼 목장 & 흩어진 양떼 모으기 깜짝 이벤트(실시간 10분 제한 · 30~45분 쿨타임), 30단계 헤롯 성전 협동 건축, 도르가 사랑 나눔(900 달란트 · 30분 주기 재개방), 잔치집 앞마당 8단계 증축(계단 옆 벽·물항아리 마감) 및 이웃 초청(15분 유지), 외곽 NPC 상점 거리 방문 AI, 수확물 크로스 바구니(`createHarvestSlingBagProp`)를 모두 연동했습니다.
  - **고도화된 [마을 일지] & Firebase 클라우드 동기화 (`ep4_mp_village.js`, `index.html`)**: 4탭(오늘의 협동 · 마을 발자취 · 나의 섬김 · 실시간 소식) 전체화면 글래스 수첩 모달과 중앙 게시판, 모바일 가로모드 가변 슬림 레이아웃(`mp-jn-mobile-land`) + 실측 기반 자동 쪽 나누기, 말씀 카드 팝업, CRDT 방 기여/뉴스/농장/건축 상태 및 개인 인벤토리 Firebase Realtime DB 클라우드 저장·Pull-Before-Push 동기화를 적용했습니다.
  - **버전 동기화 (13개 전 모듈 `v5.0.0`)**: 신규 `ep4_mp_village.js` 모듈을 포함한 전체 13개 JS 파일과 `index.html`, `admin.html`, `CHANGELOG.md`를 `v5.0.0`으로 일괄 업그레이드했습니다.

### [v4.9.0] - 2026-12-02 (`Minor`)
- **예루살렘 헤롯 성전 복합 단지 고증 리뉴얼 (`ep4_miracle_assets.js`, `ep4_miracle_world.js`)**:
  - procedural 마름돌·대리석·옹벽 텍스처(10종 `getHerod*` / `addHerod*` / `mergeTexturedHerodStoneGroup` 빌더)를 도입해 남부 외곽 성문·사방 망대·안뜰 마름돌 성벽·니카노르 문루·문 없는 3단 계단식 순백색 대리석 성소 포털과 4대 코린트 기둥을 정교하게 고도화했습니다.
- **싱글 오픈월드 1세기 석조 상점 건물 4종 이식 · 사다리 등반 & 가버나움 골목 간격 확장 (`ep4_miracle_assets.js`, `ep4_miracle_world.js`, `core.js`)**:
  - 기존 길가 노점 4곳을 1세기 석조·마름돌 2층 상점 건물(`window.createFirstCenturyStoneShopBuilding`: `shop_milk`, `shop_fish`, `shop_grain`, `shop_cloth`)로 교체하고, 2층 다락 사다리 등반(`updateEp4LadderClimbing` 및 `CharacterAnimator` `climb` 모션)을 싱글 오픈월드에서도 사용할 수 있게 적용했습니다.
  - 가버나움 생선 가게(`shop_fish`: `(14.2, -44.2)`)와 중풍병자 좌측 가옥(`H8`: `(11.0, -56.5)`) 사이 골목 간격을 넓히고 중풍병자 소문 NPC 위치를 `(7.5, -44.0)`으로 조정했습니다.
- **1세기 성전 나팔형 청동 헌금함(Shofar Treasury Box) 이식 (`ep4_miracle_assets.js`, `ep4_miracle_world.js`)**:
  - `window.createTempleOfferingBoxMesh`를 이식해 두 렙돈 과부(`ev_widow`) 이벤트에서 석조 기단·참나무 함·청동 자물쇠·나팔형 투입구가 적용된 성전 헌금함과 동전 낙하 좌표를 연동했습니다.
- **그래픽 &amp; 절전 성능 설정 UI/엔진 이식 (`index.html`, `core.js`, `ep4_miracle_assets.js`)**:
  - 상단 HUD 성능 버튼(`#hud-perf-btn`)과 성능 설정 모달(`#graphics-perf-modal`), `GamePerfManager`(최고 화질·균형 모드·절전 모드·초절전 모드 4종 프리셋 + 동적 FPS/해상도/그림자 제어 + `setupMiracleDynamicSunAndShadows()` 연동)을 이식했습니다.
- **가나 혼인잔치 하인 NPC 남성 프리셋 변경 (`ep4_miracle_world.js`)**:
  - `ev_cana` NPC 프리셋을 `woman`에서 남성 `disciple`로 변경했습니다.

### [v4.8.0] - 2026-12-02 (`Minor`)
- **EP4 스테이지 3 십자가 운반·무릎 꿇고 넘어짐 전신 모션 복원 (`core.js`, `ep4_miracle_assets.js`, `ep4_miracle_stages.js`)**:
  - 스테이지 3 십자가 들어 올리기(`pickup_cross`) 및 운반·넘어짐(`carry`) 구간에서 `window.__ep4SkipFullPoseAnimThisFrame = true`를 설정하고 `CharacterAnimator.update()`의 `state.skipFullPose` 가드로 다리·허리·머리·망토 덮어쓰기를 차단해, 앞으로 허리를 숙이며 무릎을 꿇고 넘어지는 전신 연출을 100% 복원했습니다.
- **싱글 및 온라인 각 미션 통합 성우 음성 코드 이식 (`ep4_miracle_base.js`, `core.js`, `ep4_miracle_world.js`, `ep4_multiplayer.js`)**:
  - `EP4_VOICE_CONFIG` (`'auto'` 모드), `resolveEp4VoiceUrl`, `playEp4Voice` 통합 음성 엔진(MP3 우선 재생 + 한국어 TTS 자동 폴백 + 재생 토큰 무효화)을 이식했습니다.
  - 싱글 오픈월드 진입(`ep4_ow_intro_01`·`post_01`·`free_01`), 스테이지 잠금(`ep4_stage_locked_01`), 사건·비유·부활 미션(`_01`·`_02`·`_03`·실패 2종), 소문·말씀 NPC(15종), 삭개오/중풍병자 컷신(`ev_zacchaeus_cut01~03`·`ev_paralytic_cut01`), 온라인 마을 입장(`mp_welcome_01`) 및 반석 위의 집 완공(`mp_rock_house_01`)에 음성 키를 연결했습니다.
- **월드맵 이전 에피소드 클리어 순차 해금 & EP4 완주 시 숨겨진 스테이지 동기화 (`core.js`, `ep4_miracle_base.js`, `ep3_david_st3_end.js`)**:
  - `EPISODE_MASTER_ADMIN_LOCK` 4개 에피소드를 모두 열어두고 `isEpisodeClearedForUnlock()`을 도입해 EP1→EP2→EP3→EP4가 이전 에피소드 클리어 시 자동 해금되도록 조정했습니다.
  - `isMiracleAllStagesUnlocked()`를 EP4 실제 완주(`completed`·`certIssued`·`miracleAscensionSeen`) 기준으로 정비해 EP4 완주 시 각 에피소드 선택창 하단 `✨ 숨겨진 스테이지` 버튼이 동일하게 표시되도록 동기화했습니다.
- **EP4 중풍병자 미션 지붕 표기 통일 & 중복 DOM 정리 (`ep4_miracle_world.js`, `ep4_miracle_base.js`)**:
  - 옥상 망치질 버튼·3D 지점 라벨의 `1번 지붕` / `2번 지붕` 표기를 `지붕`으로 통일하고, `ep4_miracle_base.js` 내 중복 삽입된 `#miracle-paralytic-hammer-wrap` HTML 블록 37개를 제거했습니다.

### [v4.7.0] - 2026-12-01 (`Minor`)
- **EP4 스테이지 3(십자가의 길) 리깅·지형 접지 및 연출 고도화 (`ep4_miracle_stages.js`, `ep4_miracle_assets.js`)**:
  - 예수님 가시면류관 모델(`createJesusCrownOfThornsGroup`) 및 영웅 튜닉 하단 연장·`stanceRoot` 관절 구조를 추가했습니다.
  - 골고다 언덕 지형 삼각형 표면 샘플러(`createStage3TerrainSurfaceSampler`), 경사면 발·무릎 지면 밀착 보정(`applyStage3GroundClearance`, `resetStage3PlayerRig`), 십자가 운반·넘어짐 자세 보간(`applyStage3CrossCarryPose`)과 단계별 유도/라벨 시인성을 개선했습니다.
- **가버나움 중풍병자 미션 개편 & 성우 음성 연동 (`ep4_miracle_assets.js`, `ep4_miracle_base.js`, `ep4_miracle_world.js`, `assets/voice/ev_paralytic_cut01.mp3`)**:
  - 전용 중풍병자 캐릭터(`'paralytic'`), 갈대 직조 들것(`createParalyticStretcherMesh`), 눕고 일어서는 자세(`setParalyticLyingPose`), 목수 망치 소품(`createLowPolyWoodHammerMesh`)을 이식했습니다.
  - 옥상 도착 시 2군데 지붕 뜯기 지점과 점프 버튼 옆 수동 망치질 버튼(`#miracle-paralytic-hammer-wrap`) 및 `Space`/`E`/`F` 키보드 연동을 구현하고, 4단계 실내 치유 컷신과 예수님 용서 선포 음성(`ev_paralytic_cut01.mp3`)을 추가했습니다.
  - 미션 완료 후 뚫린 지붕 구멍이 재입장·새로고침 이후에도 영구 개방 상태로 유지되도록 반영했습니다.
- **에피소드별 버전 이력 정비 (`index.html`, `CHANGELOG.md`)**:
  - 초기 개발 순서에 맞춰 에피소드 1(노아의 방주 `v1.0.0`), 에피소드 2(출애굽 `v2.0.0`), 에피소드 3(다윗 `v3.0.0`), 에피소드 4(예수님 `v4.0.0 ~ v4.7.0`)으로 버전 체계를 정돈했습니다.

### [v4.6.0] - 2026-11-28 (`Minor`)
- **EP4 온라인 멀티플레이 3D 캐릭터 선택창 캐러셀 개편 & 13종 확장 (`ep4_multiplayer.js`, `index.html`, `admin.html`)**:
  - **좌우 스와이프 3D 선택 캐러셀**: 수집 카드첩과 동일한 가로 터치 스와이프·마우스 드래그·화살표·도트 캐러셀(`#mp-char-track`)을 도입하고, 실제 인게임 3D 모델 기반 초상화와 카드별 **앞모습/뒷모습(`↻ 뒷모습`/`↻ 앞모습`)** 전환, 차분한 자연광 3점 조명 균형(총합 `1.48`)을 적용했습니다.
  - **베드로 · 야고보 · 요한 추가 (10종 → 13종) & 의상 색상 일치**: 멀티플레이 캐릭터 목록과 `admin.html` 드롭다운에 `peter`·`james`·`john`을 추가하고, `disciple_1~2`(`갈릴리 목자`)·`female_0~2`·`child_0~1`의 명칭·설명·팔레트를 실제 3D 의상 색상과 일치시켰습니다.
- **비정형 소프트 로우폴리 발 · 전신 다관절 및 모션 고도화 (`ep4_miracle_assets.js`, `ep4_miracle_base.js`, `ep4_miracle_stages.js`, `core.js`)**:
  - **비정형 소프트 로우폴리 발 통일**: 패스파인더·어드벤처러 대원(`createClubKidLeg`)과 일반 NPC의 각진 박스 발을 5단 경사 로프팅 소프트 로우폴리 운동화·단화로 전면 교체했습니다.
  - **전신 다관절 리깅 & 24채널 모션 고도화**: `kneePivot`·`anklePivot`·`elbowPivot`·`wristPivot`·`torsoPivot`·보조 피벗을 통일하고, `CharacterAnimator`·`applyMiracleNpcLimbAnimation`·원격 아바타·감정표현 제스처·선회 뱅킹·2단 도끼질을 연동했습니다(스테이지 1 노 젓기 2-Bone IK 호환 유지).
- **EP4 스테이지 3(십자가의 길) 오픈월드 마커 · 점프 · 말풍선 시인성 개선 (`ep4_miracle_world.js`, `ep4_miracle_stages.js`, `core.js`)**:
  - **스테이지 3 마커 평지 이동 & 지형 밀착 링**: 골고다 경사면(`-36, 68`) 위 여인·로마 군인 표시 원을 입구 평지(`-20, 68`)로 옮겨 들뜸(`0.974m`)을 해소하고, 오픈월드 스팟 바닥 원형 링이 지형 고도에 밀착되도록 개선했습니다.
  - **십자가 운반 중 점프 차단 & 예수님 캡슐 상향**: 십자가 운반 구간에서 점프를 잠그고(`window.isPlayerJumpLocked`), `jesusLabel` 캡슐을 예수님 얼굴·십자가 위쪽으로 높여 시인성을 개선했습니다.

### [v4.5.4] - 2026-11-27 (`Patch`)
- **EP4 스테이지 1 가로모드 슬림 대화창 (`index.html`, `ep4_miracle_stages.js`)**:
  - `@media (orientation: landscape) and (max-height: 540px)`에서 `#ms1-cinema-panel`을 하단 밀착 1단 가로 자막 바(`flex-row`, 반투명)로 슬림화해 바다·어선 시야 확보를 극대화하고, 조작 패널 및 `#miracle-dialog-overlay:not(.is-quiz-overlay)` 일반 대화창 높이를 축소했습니다.
- **EP4 스테이지 1 두 배 만선(물고기 가득) 연출 강화 (`ep4_miracle_stages.js`)**:
  - `populateBoatFishPile`에 선체 곡선 맞춤 다면체 물고기 더미 베이스와 다층 3D 물고기 군락(베드로 배 **96마리**·야고보/요한 배 **68마리**), 파닥임·튀어오름 애니메이션(`animateBoatFishPile`)을 구현해 갑판 빈 틈 없이 넘치도록 채웠습니다.
  - `coop_haul_tap` → `boats_full_celebration` 전환 직후 `2.6초` 연타 오터치 방지 가드(`fullBoatMinViewSec` / `fullBoatReadyToAdvance`)와 배 침강 연출, 높은 3/4 카메라 스윕을 적용하고, 자동 스킵 없이 `[🏖️ 갈릴리 해변으로 ▶]` 버튼을 직접 눌러 해변으로 이동하도록 개선했습니다.
- **EP4 스테이지 1 클리어 후 조이스틱 복원 (`ep4_miracle_stages.js`, `ep4_miracle_world.js`, `core.js`)**:
  - 기존 `proceedNextStage` 및 `returnToMiracleOpenWorld`에 누락되어 있던 `setInGameHudControlsVisible(true)`와 `syncOverlayModalBodyClass()`를 복구하고, `buildMiracleOpenWorld` 내부에서 `miracleActiveMiniState = {}` 초기화 및 오픈월드 복귀 시 조이스틱·카메라·점프 버튼 자동 복원을 보장했습니다.

### [v4.5.3] - 2026-11-27 (`Patch`)
- **EP2 스테이지 1 미션 안내문 개편**: 출애굽 스테이지 1 시작·HUD·미션 안내 버튼 문구를 `"🪵 모세가 백성들을 데리고 이집트를 탈출했어요. 나무를 구해서 다리를 짓고 서둘러 홍해바다 앞으로 가세요."`로 변경했습니다.
- **EP1 스테이지 3 미션안내 카운트(`0/7쌍`) 동기화 버그 수정**: `syncStageHudCounter()` 공용 헬퍼를 추가해 동물 구출 및 등반 진행률 변화가 상단 HUD뿐 아니라 `MiracleGuideUI.activeStageInfo.badge`와 열린 미션안내 말풍선에도 실시간 반영되도록 수정했습니다.
- **EP3 스테이지 2 골리앗 갑옷 깜빡임 해결**: 겹쳐 있던 갑옷·투구·견갑·벨트·치마·방패·경갑 9개소의 동일 평면(Z-Fighting)을 계단형 이격 배치로 분리하고, 비늘 텍스처 밉맵(`LinearMipmapLinearFilter`) 및 갑옷 파츠 자체 그림자 차단(`receiveShadow = false`)을 적용했습니다.

### [v4.5.2] - 2026-11-27 (`Patch`)
- **EP4 스테이지 3 시작 NPC 정비**: 골고다로 가는 길(`x=-36, z=68`) 시작 NPC를 예루살렘 여인(`female_1`)으로 변경하고 바로 옆에 로마 군인(`companionSoldier`)을 동반 배치했습니다.
- **승천 스테이지 감람산 언덕 개편**: 사방이 내려다보이는 감람산 3D 언덕(`+12.6m`, 220×220)으로 재구성하고, 언덕 아래쪽 기슭·골짜기에 유대 가옥 16채·예루살렘 성전 원경과 나무 약 68그루를 배치했습니다.
- **숨겨진 스테이지 버튼 & 업데이트 UI 정비**: EP4까지 완주한 탐험대원에게 각 에피소드 스테이지 선택창 하단 `✨ 숨겨진 스테이지`(준비 중) 버튼을 표시하고, 게임 화면 업데이트 기록 팝업에서 시맨틱 버저닝 안내를 삭제했습니다.

### [v4.5.1] - 2026-11-27 (`Patch`)
- **에피소드 4 캐릭터·동물 에셋 구문 오류 핫픽스**
  - `ep4_miracle_assets.js` 내 `createLowPolyPersonMesh` 중복 선언(`SyntaxError`)을 제거하고 `hero`·`zacchaeus`·`peter`/`james`/`john` 턴어라운드 분기를 복구해, 에피소드 4에서 캐릭터가 단순 도형으로 나오거나 EP1~3 동물이 출력되던 문제를 완전히 수정했습니다.
- **곡선 어선 선체 업그레이드 & 노-손 2-Bone IK 1:1 동기화 (스테이지 1)**
  - 주간 어선과 동업자 어선을 13구간 연속 로프트 곡선 선체(`buildCurvedLowPolyBoatHull`)와 연속 베벨 뱃전 테두리·테이퍼드 고물 단상으로 재구성했습니다(소프트 로우폴리).
  - 팔 빌더 5종(`gripPoint`)과 노 손잡이 3D 앵커(`gripL`, `gripR`)를 2-Bone Arm IK(`applyRowingOarHandIK`)로 연결해 플레이어·베드로·야고보·요한의 양손이 노와 정확히 함께 움직이도록 동기화했습니다.
- **스테이지 1 표현 정비**
  - 스테이지 1 항해 UI·HUD 및 업데이트 기록에서 `'1세기'` 표현을 `'어선'`으로 정비했습니다.

### [v4.5.0] - 2026-11-27 (`Minor`)
- **성경 탐험 픽셀 월드맵 디자인 개편 (에피소드 3 · 4)**
  - **에피소드 3(다윗과 골리앗)**: 비스토리형 분홍 돔 궁전 및 EP3 뒤편 피라미드·스핑크스를 제거하고, 3개 망루와 성가퀴·아치 대문·펄럭이는 깃발이 있는 **고대 사암 석조 요새(다윗의 성)** 및 **베들레헴 작은 양 떼·유대 가옥**으로 교체했습니다.
  - **에피소드 4(예수님의 기적)**: 유목민 천막 3개를 제거하고 **흰 석조·황금 지붕의 예루살렘 성전**, **갈릴리 호수·어선**, **구불구불한 요단강**, **갈릴리·유대 마을 가옥**과 **올리브 숲**을 배치했습니다.
  - **에피소드 2(출애굽과 시내산)**: 이집트 피라미드를 EP2 좌측 모래사막으로 정돈하고, 홍해 건너편에 불타는 작은 시내산을 배치했습니다.
- **탐험수첩 · 예수님의 발자취 · 에피소드 통합 시트 저장 & 관리자 조회/수정**
  - 기존 로그 시트(`Sheet1`) 외에 통합 마스터 탭(`PlayerProgress`, 1인 1행)을 도입해 에피소드 진행·인증서(EP1~4), 탐험수첩(36종), 완료 미션(21종), 예수님의 발자취 카드(5단계)를 기기 간 합집합 병합·자동 복원합니다.
  - `admin.html`에 **플레이어 탐험기록 조회·수정** 대시보드와 3개 탭 상세 편집 모달(에피소드·인증서 / 발자취·미션 / 탐험수첩), CSV 내보내기, 완성본 Google Apps Script 원클릭 복사 가이드를 추가했습니다.
  - 관리자 수정 시 `adminOverrideRev` 버전이 올라가 다음 접속 시 아이 기기에 관리자 수정/회수 내역이 우선 반영됩니다.
  - `ep4_miracle_base.js` 탐험수첩 카테고리 탭 개수가 DB 항목 수에 맞춰 동적 표기되도록 보정하고, `admin.html` Apps Script 가이드의 관리자 비밀번호 설정을 정정했습니다.
- **공용 카탈로그(`game_catalog.js`) 기반 관리자·Apps Script 자동 확장 (하이브리드 안전형)**
  - 에피소드·예수님의 발자취 카드·EP4 미션·탐험수첩 정의를 공용 `game_catalog.js`로 분리해, 추후 카드(예: `fp_6`, `fp_7`)나 미션·수첩 항목 추가 시 게임(`core.js`, `ep4_miracle_base.js`)과 관리자(`admin.html`)에 자동 동기화됩니다.
  - `game_catalog.js` 로드 실패 또는 캐시 버전 불일치 시에도 `admin.html`이 내장 기본 목록 + 경고 배너로 안전하게 동작하며, 미등록 확장 ID(에피소드·발자취·미션·수첩)는 편집 화면에 자동 표시되고 저장 시 유실 없이 보존됩니다.
  - Google Apps Script(`Code.gs`)의 `buildSummaries_`, `mergeProfilesUnion_`가 `collectOrderedKeys_`로 에피소드·발자취 키를 동적 처리해 카드·에피소드 확장 시 Apps Script 재배포가 필요 없습니다.

### [v4.4.0] - 2026-11-27 (`Minor`)
- **에피소드 4 스테이지 1 전면 개편 ("깊은 곳으로!")**
  - 기존 갈릴리 풍랑 스테이지 1을 삭제하고, **어선 4노·방향타 항해 → 먼 깊은 바다 그물 투척 → 1차 그물 유지 연타 → 야고보·요한 동업자 배 합류 협동 끌어올리기 → 갈릴리 해변 부르심 5줄 내레이션 → 마가복음 1장 17절 말씀 퀴즈** 14단계 체험으로 전면 개편했습니다.
  - 주간 스테이지 1 전용 성우 음성 MP3 12종(`assets/voice/ep4_st1_*.mp3`) 우선 재생(TTS 자동 폴백) 및 HUD 중복 TTS 억제를 연동하고, 창/모달 닫기 시 음성 즉시 정지(`stopAllEp4VoiceAudio`)를 적용했습니다.
  - 840×840 확장 바다, 완만한 곡선 해안선, 평탄한 갈릴리 마을/수림대(48채 가옥·180그루) 차폐, 어선 돛 리깅·6분절 동적 곡선 그물 밧줄, 갈릴리 해변 발 빠짐 수정, 유치·유년·소년반 난이도 차등, 스테이지 1 노란 3D 화살표 완전 제거를 반영했습니다.
- **신규 캐릭터 및 플레이어 발/신발끈 리뉴얼**
  - 예수님 5면 턴어라운드 및 베드로(`peter`)·야고보(`james`)·요한(`john`) 소프트 로우폴리 다관절 캐릭터를 도입하고 전면·후면 주름 대각선 숄을 구현했습니다.
  - 플레이어 캐릭터 발(`getHeroFootGeo`)을 앞부분이 경사진 5단 다면체로 조형하고 샌들 밑창·앞/중간 아치끈·T자 연결끈·황동 버클·발목 교차끈을 선명하게 보정했습니다.
- **전체 에피소드(EP1~EP4) 공통 3D 가이드 화살표 개편**
  - 뒤에서 정방향으로 볼 때 노란 사각형으로 보이던 무음영 4각뿔 화살표를 **카메라 경사 보정 3D 2톤 입체 쉐브론 화살표**(주황 외곽 림 + 골드 코어 + 전방 펄스)로 업그레이드했습니다(소년반·EP4 스테이지 1·멀티플레이 미표시 보호 유지).
- **시맨틱 버저닝 & 업데이트 기록 UI**
  - 오프닝 화면 하단 좌측 `v4.4.0` 버튼·업데이트 기록 팝업, 관리자 페이지(`admin.html`) 버전 배지, 11개 전체 스크립트 시맨틱 버전 검증 및 본 `CHANGELOG.md`를 도입했습니다.

### [v4.3.1] (`Patch`) — 안정화·용어 정비 및 UI/UX 최종 보정 *(구 v44)*
- 에피소드 4 내 용어를 '세례'에서 '침례'로 통일하고, '모험의 증표' 예수님의 발자취 카드 색상명 표기 제거 및 TTS 이모티콘 발화 억제를 적용했습니다.
- 삭개오 돌무화과나무 열매 수관·가지 밀착 보정, 에피소드 2 스테이지 2 `내려봄(topdown)` 카메라 초기화, 월드맵 → EP4 직접 진입 시 캐릭터 출력 오류, 가로모드 낚시, 중풍병자 2인 들것 표현, 인증카드 스크롤 문제를 수정했습니다.

### [v4.3.0] (`Minor`) — 모바일 LOD/카메라 최적화 & 겨자씨 비유 미니게임 개편
- **겨자씨 비유(`par_mustard`) 개편**: 겨자씨 탐색 → 흙밭 파종 → 물 항아리 찾아 붓기 → 5분 실시간 목질 관목 성장·개화·작은 새 3마리 영구 복원 미니게임을 구현했습니다.
- **모바일 프레임·카메라 최적화**: 원거리 건물·나무·NPC 단계별 디테일(LOD)과 가로·세로 화면비 맞춤 카메라 및 벽/천장 레이캐스트 시점 보정을 적용했습니다.

---

## 🌟 주요 기능 업데이트 (v4.0.0 ~ v4.2.0)

### [v4.2.0] (`Minor`) — 온라인 멀티플레이 고도화 및 초보자 튜토리얼
- 패스파인더·어드벤처러 대원 캐릭터 추가, 협동 대형 '반석 위의 집' 건축(나무 20·돌 20 채집), 실시간 접속 인원·감정표현·소년반 내비게이터를 구현했습니다.
- 에피소드 4 오프닝 영상·탑뷰 조망 연출, 엔딩 후 오픈월드 복귀/엔딩 세상 둘러보기, 최초 접속 플레이어 화살표 튜토리얼을 추가했습니다.

### [v4.1.0] (`Minor`) — 성경 사건·비유 미니게임 12종, 수집 도감 & 성우 음성 연동
- 부활 후 예수님과 아침식사(낚시·굽기), 씨뿌리기(밭 개간·성장) 및 10종의 사건·비유 미션(어린양·삭개오·중풍병자·선한 사마리아인·가나 잔치집·수가성 여인·돌아온 1명·다락방·호산나·두 렙돈)을 구현했습니다.
- '모험의 증표' 3D 플립 인증카드, 탐험수첩 36종 및 남성 성우 오프닝·엔딩/스테이지 MP3 음성·1분 루프 BGM을 연동했습니다.

### [v4.0.0] (`Major`) — 에피소드 4 (예수님 오픈월드) & 멀티플레이 출시
- 1세기 이스라엘 자유 탐험형 오픈월드와 4대 메인 스테이지를 출시하고, 에피소드 4 완주 시 해금되는 온라인 멀티플레이 및 소프트 로우 폴리곤 스타일을 도입했습니다.

---

## 📖 초기 에피소드 출시 이력 (v1.0.0 ~ v3.0.0)

### [v3.0.0] (`Major`) — 에피소드 3 (다윗) 출시 및 기록·해금·타임어택 구축
- 에피소드 3(양 떼 돌보기·골리앗 물맷돌 결투·예루살렘 성읍 건설·왕좌 엔딩), 구글 시트 개인 기록 저장·순차 해금, 타임어택 난이도를 도입했습니다.

### [v2.0.0] (`Major`) — 에피소드 2 (출애굽 / 엑소더스) 출시
- 광야 다리 건설, 홍해 추격전, 시내산 수직 파쿠르 등반 등 출애굽 에피소드를 추가했습니다.

### [v1.0.0] (`Major`) — 정식 출시 (에피소드 1 노아의 방주)
- 초기 에피소드 1 노아의 방주(동물 7쌍 모으기, 흔들리는 방주 미로 탐험, 아라랏산 무지개 엔딩)와 3D 웹 게임 기본 엔진을 정식 출시했습니다.
