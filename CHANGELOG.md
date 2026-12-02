# 출발! 탐험대! (광릉내 재림교회 어린이부) 배포용(upload) 업데이트 기록 (CHANGELOG)

본 프로젝트는 **시맨틱 버저닝(Semantic Versioning · `Major.Minor.Patch`)** 규칙을 따릅니다.

## 🔢 버전 관리 기준

| 자리 | 명칭 | 올리는 기준 (게임 적용 예시) |
|---|---|---|
| `1.0.0` | **Major (주 버전)** | 새로운 에피소드 추가, 게임 시스템·UI 전면 개편 |
| `1.2.0` | **Minor (부 버전)** | 성우 음성 업데이트, 새 퀘스트·미니게임 추가, 스테이지/캐릭터 전면 개편 |
| `1.2.3` | **Patch (수 버전)** | 오디오·카메라·UI 미세 보정, 용어 정비, 버그 수정 및 폴리싱 |

> **버전 업데이트 시 동기화 체크리스트**
> 1. `index.html`: `window.GAME_VERSION`, `window.GAME_BUILD_DATE`, 12개 `<script src="...?v=X.Y.Z">` (`game_catalog.js` 포함), `verifyScriptBuildConsistency()`의 `EXPECTED`
> 2. 전체 12개 JS 파일 상단: `window.__GAME_BUILD_VERSIONS__.<key> = 'X.Y.Z';`
> 3. `admin.html`: `<script src="game_catalog.js?v=X.Y.Z">`, `ADMIN_GAME_VERSION` 및 버전 배지 (`#admin-version-badge`, `#admin-login-version-badge`)
> 4. `index.html` 내 `#changelog-modal` 및 본 `CHANGELOG.md` 릴리즈 노트 추가

---

## 🚀 최신 업데이트 (v4.3.0 ~ v4.9.0)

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
  - `ep4_miracle_base.js` 탐험수첩 카테고리 탭 개수가 DB 항목 수에 맞춰 동적 표기되도록 보정하고, `admin.html` Apps Script 가이드 비밀번호를 `'3412'`로 정정했습니다.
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
