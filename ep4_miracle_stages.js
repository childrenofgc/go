// =========================================================================
// [ep4_miracle_stages.js - 파트 1/2] 에피소드 4 : 메인 스테이지 1 · 2 · 3
// - 오픈월드 각 스테이지 시작 지점의 지형·해안선·마을 전경·외곽 낮은 언덕·태양 그림자를 그대로 이어받아 구성
// - 스테이지 3(십자가 사건): 넓어진 골고다 언덕 정상 고원과 세 십자가 등장 연출 적용
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep4_stages = '1.1.2';

// 스테이지 3: 십자가를 지고 힘겹게 오르시는 예수님 보행 속도(더 천천히) 및 플레이어 대신 짊어졌을 때의 보행 속도
const MIRACLE_STAGE3_JESUS_WALK_SPEED = 1.05;
const MIRACLE_STAGE3_CROSS_WALK_SPEED = 1.35;

// 스테이지 1 완만한 곡선 해안선 X 계산기 (중앙 선착장 x≈20에서 북/남 양쪽으로 갈수록 뒤쪽(+X)으로 부드럽게 만곡)
function getGalileeStage1ShoreX(wz) {
  const az = Math.abs(wz);
  const dz = Math.max(0, az - 42.0);
  return 20.0 + Math.sin(wz * 0.028) * 1.8 + 0.0024 * dz * dz;
}

// 스테이지 1 해안~평탄한 갈릴리 마을 들판 지형 고도 계산기 (비현실적 산 제거 + 완만한 해안 평지 연장)
function getGalileeStage1CoastHeight(wx, wz) {
  const smooth01 = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const shoreX = getGalileeStage1ShoreX(wz);
  const dShore = wx - shoreX;
  let rawH = 0;
  if (dShore < -1.0) rawH = -1.35 + (dShore + 1.0) * 0.08;
  else if (dShore < 4.5) rawH = -1.35 + smooth01(-1.0, 4.5, dShore) * 1.25;
  else if (dShore < 7.0) rawH = -0.10 + smooth01(4.5, 7.0, dShore) * 0.40;
  else if (dShore < 44.0) {
    // 완만한 갈릴리 해안 마을 평지 (dShore 7..44) — 가옥·야자수·시장 가판대가 반듯하게 안착
    const t1 = smooth01(7.0, 44.0, dShore);
    rawH = 0.30 + t1 * 1.25 + Math.sin(wx * 0.055) * Math.cos(wz * 0.048) * 0.14;
  } else {
    // 내륙 평탄 들판 연장 (산·급경사 완전 제거, 나무와 건물이 자연스럽게 시야 차폐)
    const t2 = smooth01(44.0, 140.0, dShore);
    rawH = 1.55 + t2 * 0.45 + Math.sin(wx * 0.045) * Math.cos(wz * 0.042) * 0.20;
  }
  // 남·북 최외곽 원경(±345~±415)에서는 해수면 아래로 부드럽게 잠겨 바다 중간 단절감 제거
  const edgeDip = smooth01(345.0, 415.0, Math.abs(wz));
  if (edgeDip > 0.001) {
    return rawH * (1.0 - edgeDip) + (-1.38) * edgeDip;
  }
  return rawH;
}

let miracleStageObjects = [];
let miracleStageCutscene = { active: false, timer: 0, stageNum: 0 };

// 스테이지 내부 머리 위 태그 근접 표시 기준 거리
const MIRACLE_STAGE_TAG_DIST = 11.5;

function getMiracleAscensionTerrainHeight(x, z) {
  // 감람산 승천 언덕 원시 지형(단상 아래 지형 메쉬 및 성전·기슭 건물 배치용)
  const dx = x;
  const dz = z + 4;
  const r = Math.hypot(dx / 1.05, dz / 1.0);
  const rCore = 19.0;
  const rFoot = 62.0;
  let hill = 0;
  if (r <= rCore) {
    const innerT = r / rCore;
    hill = 11.8 + (1.0 - innerT * innerT) * 0.85;
  } else if (r < rFoot) {
    const u = (r - rCore) / (rFoot - rCore);
    const s = 1.0 - (u * u * (3.0 - 2.0 * u));
    hill = 0.6 + s * 11.2;
  } else {
    hill = 0.6 + Math.sin(x * 0.055) * Math.cos(z * 0.055) * 0.45;
  }
  const westValleyDip = (x < -48) ? Math.max(-2.2, (x + 48) * 0.06) : 0;
  const microBump = Math.sin(x * 0.13) * Math.cos(z * 0.13) * 0.22;
  return Number((hill + westValleyDip + microBump).toFixed(3));
}
window.getMiracleAscensionTerrainHeight = getMiracleAscensionTerrainHeight;

// 스테이지별 지형 고도 계산기 (오픈월드 각 시작 지점의 경사와 높이를 그대로 반영)
window.getMiracleGroundHeight = function (x, z, st) {
  if (miracleSubMode === 'openworld') {
    return window.getMiracleOpenWorldGroundHeight(x, z);
  }
  if (miracleSubMode === 'main1_galilee') {
    const mini = (st && typeof st === 'object') ? st : ((typeof miracleActiveMiniState !== 'undefined') ? miracleActiveMiniState : null);
    if (mini && mini.beachSceneActive) {
      return getGalileeBeachCallingGroundHeight(x, z);
    }
    return getGalileeStage1CoastHeight(x, z);
  }
  if (miracleSubMode === 'main2_loaves') {
    // 동북쪽 외곽 오병이어 전망 언덕: 남쪽 마을 입구(z = 32, y = 0.5)에서 북쪽 언덕 정상(z = -26, y = 13.5)으로 완만하게 융기
    const hillT = Math.max(0, Math.min(1, (32 - z) / 62));
    const bump = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.38;
    return Number((0.4 + hillT * hillT * (3 - 2 * hillT) * 13.2 + hillT * bump).toFixed(3));
  }
  if (miracleSubMode === 'main3_cross') {
    // 남쪽 예루살렘 거리 및 1세기 이스라엘 광장(z >= -13)은 평지(y = 0),
    // 북쪽 골고다 언덕(정상 중심 (0, -52))은 동·서·남·북 사방으로 자연스럽게 경사가 내려가는 입체 3D 언덕!
    if (z >= -13) return 0;
    const dxNorm = Math.abs(x) / 36.0;
    const dzNorm = (z > -52) ? ((z - (-52)) / 39.0) : ((-52 - z) / 28.0);
    const dist = Math.hypot(dxNorm, dzNorm);
    if (dist >= 1.0) return 0;
    const rCore = 0.24;
    const u = Math.max(0, Math.min(1, (dist - rCore) / (1.0 - rCore)));
    const hillProfile = 1.0 - (u * u * (3 - 2 * u));
    const bump = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.28 * hillProfile;
    return Number(Math.max(0, hillProfile * 9.6 + bump).toFixed(3));
  }
  if (miracleSubMode === 'ascension') {
    const rawH = getMiracleAscensionTerrainHeight(x, z);
    const padDist = Math.hypot(x, z + 8);
    if (padDist <= 8.2) {
      const padTopY = getMiracleAscensionTerrainHeight(0, -8) + 0.295;
      const edgeBlend = (padDist <= 7.5) ? 1.0 : Math.max(0, 1.0 - (padDist - 7.5) / 0.7);
      return Number(Math.max(rawH, rawH + (padTopY - rawH) * edgeBlend).toFixed(3));
    }
    return rawH;
  }
  return 0;
};

// 월드맵 에피소드 4 선택 모달에서 2회차/해금 플레이어가 특정 메인 스테이지로 바로 진입하는 헬퍼
window.startMiracleDirectSubStage = function (subId) {
  if (typeof discardPausedGameSession === 'function') discardPausedGameSession(true);
  if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
  if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();
  if (window.MiracleGuideUI) {
    window.MiracleGuideUI.lastAutoKey = '';
    window.MiracleGuideUI.activeFieldInfo = null;
    window.MiracleGuideUI.suppressedDuringIntro = false;
  }
  currentEpisode = 'miracle';
  const stageMap = { main1_boat: 1, main1_galilee: 1, main2_loaves: 2, main3_cross: 3, main4_tomb: 4 };
  const stNum = stageMap[subId] || 1;
  currentStage = stNum;
  enteredFromMapStageSelect = true;
  enteredEndingDirectlyFromMap = false;
  currentRunCanIssueCert = true;
  certShownInCurrentRun = false;
  isPlaying = true;
  if (typeof isMenuBgmActive !== 'undefined') isMenuBgmActive = false;
  if (typeof window.stopMenuAdventureBgmAudio === 'function') window.stopMenuAdventureBgmAudio(true);
  isTimeAttackActive = false;
  const timerBox = document.getElementById('hud-timer-box');
  if (timerBox) { timerBox.classList.add('hidden'); timerBox.classList.remove('flex'); }
  if (typeof loadMiracleNotebookProgress === 'function') loadMiracleNotebookProgress();
  if (typeof window.setGlobalCameraViewMode === 'function') {
    window.setGlobalCameraViewMode('default');
  }
  if (typeof rebuildPlayerAppearance === 'function') {
    rebuildPlayerAppearance();
  }
  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
    const isEffSenior = (typeof isEffectiveSeniorMode === 'function')
      ? isEffectiveSeniorMode('miracle', currentMode)
      : (currentMode === 'senior' || currentMode === 'timeattack');
    const isStage1NoArrow = (subId === 'main1_galilee');
    guideArrowGroup.visible = !isEffSenior && !isStage1NoArrow;
  }
  if (typeof setInGameHudControlsVisible === 'function') {
    setInGameHudControlsVisible(stNum !== 2);
  } else {
    document.getElementById('hud-top').classList.remove('hidden');
    document.getElementById('joystick-zone').style.display = 'block';
    document.getElementById('cam-bottom-bar').style.display = 'flex';
    document.getElementById('action-zone').style.display = 'flex';
  }
  if (typeof syncHudMenuInfo === 'function') syncHudMenuInfo();
  if (typeof updateMiracleGuideButtonVisibility === 'function') updateMiracleGuideButtonVisibility();
  if (typeof stopMiracleOpenWorldOgg === 'function') stopMiracleOpenWorldOgg(false);
  miracleStageCutscene.active = false;
  miracleStageObjects = [];
  if (stNum === 1) buildMiracleMainStage1Galilee();
  else if (stNum === 2) buildMiracleMainStage2Loaves();
  else if (stNum === 3) buildMiracleMainStage3Cross();
  else if (stNum === 4) buildMiracleMainStage4Tomb();
  updateMiracleNotebookHudBadge();
  updateStageHUD();
  startStageBgm(stNum);
};

// -------------------------------------------------------------------------
// 1. 오픈월드 스팟 -> 본 스테이지 화면 전환 진입기 (중복 진입 방지 + 화이트페이드 안전 해제)
// -------------------------------------------------------------------------
let _isEnteringMiracleStage = false;

function enterMiracleMainStage(stageNum) {
  if (typeof miracleActiveFieldEvent !== 'undefined' && miracleActiveFieldEvent) {
    if (typeof showToast === 'function') showToast('⚠️ 진행 중인 미션을 먼저 완료한 뒤 스테이지에 입장할 수 있어요!');
    return;
  }
  if (_isEnteringMiracleStage) return;
  _isEnteringMiracleStage = true;

  if (typeof stopMiracleOpenWorldOgg === 'function') stopMiracleOpenWorldOgg(false);
  const s1Ui = document.getElementById('miracle-s1-ui');
  if (s1Ui) s1Ui.classList.add('hidden');
  const s2Ui = document.getElementById('miracle-s2-ui');
  if (s2Ui) s2Ui.classList.add('hidden');
  window.__ep4PlayerTwoHandCarry = false;
  if (typeof clearStage2LunchFromPlayerHands === 'function') clearStage2LunchFromPlayerHands();
  const wf = document.getElementById('white-fade');
  if (wf) wf.style.opacity = '0.92';
  playSfx('dove');

  setTimeout(() => {
    try {
      currentStage = stageNum;
      miracleStageCutscene.active = false;
      miracleStageObjects = [];

      // 에피소드 4 스테이지는 타임어택에서도 제한 시간 없이 소년반(senior)과 동일한 구성으로 진행!
      isTimeAttackActive = false;
      const timerBox = document.getElementById('hud-timer-box');
      if (timerBox) { timerBox.classList.add('hidden'); timerBox.classList.remove('flex'); }

      if (stageNum === 1) buildMiracleMainStage1Galilee();
      else if (stageNum === 2) buildMiracleMainStage2Loaves();
      else if (stageNum === 3 && typeof buildMiracleMainStage3Cross === 'function') buildMiracleMainStage3Cross();
      else if (stageNum === 4 && typeof buildMiracleMainStage4Tomb === 'function') buildMiracleMainStage4Tomb();

      updateMiracleNotebookHudBadge();
      updateStageHUD();
      startStageBgm(stageNum);
    } catch (err) {
      console.error('[EP4 enterMiracleMainStage Error]', err);
      if (typeof showToast === 'function') {
        showToast('⚠️ 화면을 불러오는 중 문제가 발생해 오픈월드로 복구합니다.');
      }
      if (typeof buildMiracleOpenWorld === 'function') {
        try { buildMiracleOpenWorld(true); } catch (e2) {}
      }
    } finally {
      setTimeout(() => {
        if (wf) wf.style.opacity = '0';
        _isEnteringMiracleStage = false;
      }, 240);
    }
  }, 360);
}

function resetMiracleBoatRockingTransform() {
  if (worldGroup) {
    worldGroup.rotation.set(0, 0, 0);
    worldGroup.position.set(0, 0, 0);
  }
  if (playerGroup) {
    playerGroup.rotation.x = 0;
    playerGroup.rotation.z = 0;
  }
}

// 스테이지 1 미니게임(주간 깊은 곳으로! & 야간 풍랑 균형 잡기) 진행 중 보행 이동 잠금 연동
const _prevIsPlayerMovementLockedForStages = window.isPlayerMovementLocked;
window.isPlayerMovementLocked = function () {
  let locked = false;
  if (typeof _prevIsPlayerMovementLockedForStages === 'function') {
    locked = _prevIsPlayerMovementLockedForStages();
  }
  if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') {
    return locked;
  }
  if (miracleSubMode === 'main1_galilee' && miracleActiveMiniState) {
    // 주간 스테이지 1은 배 항해(window.lastRawMoveInput 직접 사용) · 그물 · 컷신 전체에서 도보 이탈 방지
    return true;
  }
  if (miracleSubMode === 'main2_loaves' && miracleActiveMiniState) {
    if (miracleActiveMiniState.introFlyover && miracleActiveMiniState.introFlyover.active) return true;
    const ph2 = miracleActiveMiniState.phase;
    if (ph2 === 'prayer_cutscene' || ph2 === 'group_eating_cutscene' || ph2 === 'complete_showcase') return true;
  }
  if (miracleSubMode === 'ascension' && typeof miracleAscensionState !== 'undefined' && miracleAscensionState.active) {
    return true;
  }
  return locked;
};

// -------------------------------------------------------------------------
// 2. [메인 스테이지 1] 주간 "깊은 곳으로!" (제자 부르심) & 야간 전용 "갈릴리 밤 풍랑"
//    - 주간(main1_galilee): 예수님 말씀 → 베드로 대답 → 1세기 어선 노·방향타 항해(랜덤 깊은 바다)
//      → 그물 투척 → 물고기 몰려듦 → 연타 그물 잡기(쉬면 게임오버 / 유지 시 그물 팽창+배 기울기)
//      → 베드로가 야고보·요한 호출 → 작은 동업자 배 합류 & 레벨별 연타 협동 끌어올리기
//      → 두 배 만선 → 갈릴리 해변 부르심 → 제자들이 배와 그물을 두고 예수님을 따름(5줄 내레이션)
//      → 화이트 아웃 → 마가복음 1:17 성구 클리어!
// -------------------------------------------------------------------------
let _miracleS1KeyBound = false;

const MIRACLE_STAGE1_BEACH_NARRATION_LINES = [
  '베드로와 친구들은 놀라운 일을 경험했어요.',
  '예수님은 그들에게 새로운 일을 맡기셨어요.',
  '이제부터 사람들에게 하나님의 사랑을 전하는 사람이 되라고 하셨지요.',
  '그들은 배와 그물을 뒤로하고 예수님을 따라갔어요.',
  '예수님과 함께하는 새로운 여정이 시작되었어요!'
];

const MIRACLE_STAGE1_VOICE_FILES = {
  peter01: 'assets/voice/ep4_st1_peter01.mp3',
  peter02: 'assets/voice/ep4_st1_peter02.mp3',
  peter03: 'assets/voice/ep4_st1_peter03.mp3',
  peter04: 'assets/voice/ep4_st1_peter04.mp3',
  jesus01: 'assets/voice/ep4_st1_jesus01.mp3',
  jesus02: 'assets/voice/ep4_st1_jesus02.mp3',
  narration: [
    'assets/voice/ep4_st1_narration01.mp3',
    'assets/voice/ep4_st1_narration02.mp3',
    'assets/voice/ep4_st1_narration03.mp3',
    'assets/voice/ep4_st1_narration04.mp3',
    'assets/voice/ep4_st1_narration05.mp3'
  ],
  bible01: 'assets/voice/ep4_st1_bible01.mp3'
};

function getMiracleStage1CoopParams() {
  if (currentMode === 'kinder') {
    return {
      label: '🐣 유치반',
      holdThreshold: 0.38, holdTapGain: 0.16, holdDrain: 0.17, holdIdleMult: 1.15, swellDur: 4.0, holdGrace: 3.2,
      tapGain: 0.11, decayRate: 0.12, coopIdleMult: 1.15
    };
  }
  if (currentMode === 'senior' || currentMode === 'timeattack') {
    return {
      label: '🔥 소년반',
      holdThreshold: 0.50, holdTapGain: 0.095, holdDrain: 0.29, holdIdleMult: 1.30, swellDur: 5.5, holdGrace: 2.3,
      tapGain: 0.090, decayRate: 0.27, coopIdleMult: 1.30
    };
  }
  return {
    label: '🌱 유년반',
    holdThreshold: 0.45, holdTapGain: 0.12, holdDrain: 0.25, holdIdleMult: 1.24, swellDur: 4.8, holdGrace: 2.6,
    tapGain: 0.095, decayRate: 0.20, coopIdleMult: 1.24
  };
}

let _miracleS1TtsFallbackTimer = null;

function stopMiracleStage1TTS() {
  window.__ep4VoicePlayToken = (window.__ep4VoicePlayToken || 0) + 1;
  window.__ttsSpeakToken = (window.__ttsSpeakToken || 0) + 1;
  if (_miracleS1TtsFallbackTimer) {
    clearTimeout(_miracleS1TtsFallbackTimer);
    _miracleS1TtsFallbackTimer = null;
  }
  if (window.__activeNpcAudio) {
    try {
      window.__activeNpcAudio.onended = null;
      window.__activeNpcAudio.onerror = null;
    } catch (e) {}
  }
  if (typeof window.stopAllEp4VoiceAudio === 'function') {
    window.stopAllEp4VoiceAudio();
  } else {
    if (window.__activeUtterance) {
      try {
        window.__activeUtterance.onend = null;
        window.__activeUtterance.onerror = null;
      } catch (e) {}
      window.__activeUtterance = null;
    }
    if (typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }
}

function speakMiracleStage1Line(text, audioUrlOrOnEnd, maybeOnEnd) {
  let audioUrl = null;
  let onEnd = null;
  if (typeof audioUrlOrOnEnd === 'function') {
    onEnd = audioUrlOrOnEnd;
  } else {
    audioUrl = audioUrlOrOnEnd || null;
    onEnd = (typeof maybeOnEnd === 'function') ? maybeOnEnd : null;
  }

  stopMiracleStage1TTS();
  window.__ep4VoicePlayToken = (window.__ep4VoicePlayToken || 0) + 1;
  const myToken = window.__ep4VoicePlayToken;

  let settled = false;
  const finish = () => {
    if (settled || myToken !== window.__ep4VoicePlayToken) return;
    settled = true;
    if (onEnd) {
      try { onEnd(); } catch (e) {}
    }
  };

  if (audioUrl) {
    const aud = new Audio(audioUrl);
    aud.volume = window.EP4_VOICE_VOLUME ?? 0.75;
    window.__activeNpcAudio = aud;

    let fellBack = false;
    const fallbackToTts = (errOrEvent) => {
      if (settled || fellBack || myToken !== window.__ep4VoicePlayToken) return;
      const errName = errOrEvent && errOrEvent.name;
      fellBack = true;
      if (window.__activeNpcAudio === aud) {
        try {
          aud.onended = null;
          aud.onerror = null;
          aud.pause();
        } catch (e) {}
        window.__activeNpcAudio = null;
      }
      if (errName === 'AbortError') return;
      if (typeof speakText === 'function' && text) {
        speakText(text, { onEnd: finish });
      } else {
        _miracleS1TtsFallbackTimer = setTimeout(() => {
          _miracleS1TtsFallbackTimer = null;
          finish();
        }, 2200);
      }
    };

    aud.onended = () => {
      if (window.__activeNpcAudio === aud) window.__activeNpcAudio = null;
      if (myToken !== window.__ep4VoicePlayToken) return;
      finish();
    };
    aud.onerror = fallbackToTts;

    try {
      const playPromise = aud.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(fallbackToTts);
      }
    } catch (e) {
      fallbackToTts(e);
    }
    return;
  }

  if (typeof speakText === 'function' && text) {
    speakText(text, { onEnd: finish });
  } else if (onEnd) {
    _miracleS1TtsFallbackTimer = setTimeout(() => {
      _miracleS1TtsFallbackTimer = null;
      finish();
    }, 2200);
  }
}

function syncMiracleStage1HudControlsVisibility() {
  const joyEl = document.getElementById('joystick-zone');
  const actEl = document.getElementById('action-zone');
  const camEl = document.getElementById('cam-bottom-bar');
  const st = miracleActiveMiniState;
  if (!st) return;

  if (miracleSubMode === 'main1_galilee') {
    const isSailing = (st.phase === 'sail_to_deep');
    if (joyEl) joyEl.style.display = isSailing ? 'block' : 'none';
    if (actEl) actEl.style.display = 'none';
    if (camEl) camEl.style.display = 'none';
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) guideArrowGroup.visible = false;
    if (!isSailing && typeof window.updateMiracleMiniNavigatorUI === 'function') {
      window.updateMiracleMiniNavigatorUI({ visible: false });
    }

  }
}

function openMiracleStage1NetLostRetryModal() {
  isPlaying = false;
  isTimeAttackActive = false;
  if (miracleActiveMiniState) {
    miracleActiveMiniState._holdNetRetryCheckpoint = true;
    miracleActiveMiniState.isHoldingNetBtn = false;
  }
  stopMiracleStage1TTS();
  playSfx('wrong');
  const s1Ui = document.getElementById('miracle-s1-ui');
  if (s1Ui) s1Ui.classList.add('hidden');
  if (typeof window.updateMiracleMiniNavigatorUI === 'function') {
    window.updateMiracleMiniNavigatorUI({ visible: false });
  }
  const iconEl = document.getElementById('retry-modal-icon');
  const titleEl = document.getElementById('retry-modal-title');
  const descEl = document.getElementById('retry-modal-desc');
  if (iconEl) iconEl.textContent = '🕸️';
  if (titleEl) titleEl.textContent = '앗! 그물을 놓쳐버렸어요!';
  if (descEl) {
    descEl.innerHTML = '무거운 그물을 놓쳐버렸어요!<br/>바로 <b>[그물 붙잡기]</b> 순간부터 다시 도전해 볼까요?';
  }
  const rm = document.getElementById('retry-modal');
  if (rm) {
    rm.classList.remove('hidden');
    rm.classList.add('flex');
  }
  if (typeof syncOverlayModalBodyClass === 'function') syncOverlayModalBodyClass();
}

window.retryMiracleStage1HoldNetCheckpoint = function () {
  const st = miracleActiveMiniState;
  if (miracleSubMode !== 'main1_galilee' || !st || !st._holdNetRetryCheckpoint) return false;
  const params = getMiracleStage1CoopParams();
  st._holdNetRetryCheckpoint = false;
  st.phase = 'hold_net_tap';
  st.phaseTimer = 0;
  st.holdGauge = 0.22;
  st.holdArmed = false;
  st.holdGraceTimer = params.holdGrace;
  st.holdSustainProgress = 0;
  st.holdTapImpulse = 0;
  st.holdIdleSec = 0;
  st.isHoldingNetBtn = false;
  st.boatRollTilt = -0.10;
  if (st.tearingNetGroup) st.tearingNetGroup.visible = true;
  if (st.partnerBoatGroup) st.partnerBoatGroup.visible = false;
  const s1Ui = document.getElementById('miracle-s1-ui');
  if (s1Ui) s1Ui.classList.remove('hidden');
  syncMiracleStage1HudControlsVisibility();
  syncMiracleStage1UI();
  if (typeof updateStageHUD === 'function') updateStageHUD();
  return true;
};

function ensureMiracleStage1UI() {
  let root = document.getElementById('miracle-s1-ui');
  if (!root) {
    root = document.createElement('div');
    root.id = 'miracle-s1-ui';
    root.className = 'hidden fixed inset-x-0 bottom-3 sm:bottom-5 z-30 flex flex-col items-center pointer-events-none px-3 select-none';
    root.innerHTML = `
      <!-- 시네마틱 대사 / 내레이션 패널 (Steps 2, 3, 6, 8, 10, 11, 12) -->
      <div id="ms1-cinema-panel" class="hidden pointer-events-auto w-full max-w-xl bg-slate-950/86 backdrop-blur-md border-2 border-amber-300/85 rounded-2xl p-3.5 sm:p-4 shadow-2xl text-white">
        <div class="ms1-cinema-main min-w-0 flex-1">
          <div class="ms1-cinema-head flex items-center justify-between gap-2 mb-1.5">
            <span id="ms1-cinema-speaker" class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 font-jua text-xs sm:text-sm">✨ 예수님</span>
            <span id="ms1-cinema-step" class="text-[11px] sm:text-xs font-bold text-sky-200/90"></span>
          </div>
          <p id="ms1-cinema-text" class="font-jua text-sm sm:text-base md:text-lg leading-relaxed text-white whitespace-pre-line mb-2.5"></p>
        </div>
        <div id="ms1-cinema-btn-wrap" class="flex justify-end shrink-0">
          <button id="ms1-cinema-next-btn" type="button"
            class="mc-btn px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 active:scale-95 text-slate-950 font-jua text-sm sm:text-base shadow-lg border-2 border-yellow-100">
            다음 ▶
          </button>
        </div>
      </div>

      <!-- Step 4: 1세기 어선 깊은 바다 항해 안내 배너 -->
      <div id="ms1-sail-panel" class="hidden pointer-events-none w-full max-w-xs sm:max-w-sm bg-slate-900/80 backdrop-blur-md border-2 border-sky-300/80 rounded-2xl px-3.5 py-2 shadow-xl text-white text-center mb-1">
        <div id="ms1-sail-dist" class="font-jua text-sm sm:text-base text-amber-300">🧭 깊은 바다 목적지까지 50m</div>
        <div class="text-[11px] sm:text-xs text-sky-100/95 font-bold mt-0.5">🕹️ 조이스틱 · 방향키로 노를 저어 목적지까지 이동하세요!</div>
      </div>

      <!-- Step 5: 그물 던지기 게이지 패널 -->
      <div id="ms1-cast-panel" class="hidden pointer-events-auto w-full max-w-md bg-slate-900/85 backdrop-blur-md border-2 border-sky-400/80 rounded-2xl p-3 shadow-2xl text-white">
        <div class="flex items-center justify-between text-xs sm:text-sm font-bold mb-1.5">
          <span id="ms1-cast-title" class="text-sky-200">🎣 깊은 바다 물고기 떼에 그물 던지기</span>
          <span id="ms1-cast-hint" class="text-emerald-300">초록 구간에서 손을 떼세요!</span>
        </div>
        <div class="relative h-6 w-full rounded-full bg-slate-800 border border-slate-600 overflow-hidden mb-2.5">
          <div id="ms1-cast-sweet" class="absolute top-0 bottom-0 bg-emerald-400/75 border-x-2 border-emerald-200" style="left:40%;width:20%;"></div>
          <div id="ms1-cast-fill" class="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-sky-400 to-amber-300 opacity-75" style="width:0%;"></div>
          <div id="ms1-cast-needle" class="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_8px_#fff] rounded-full" style="left:0%;"></div>
        </div>
        <button id="ms1-cast-btn" type="button" style="touch-action:none;"
          class="mc-btn w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 active:scale-95 text-white font-jua text-base sm:text-lg shadow-lg border-2 border-sky-200">
          🎣 꾹 눌러 힘 모으기 → 놓아서 그물 던지기!
        </button>
      </div>

      <!-- Step 7: 그물 잡기 유지 연타 게임 (0% 시작 · 쉬면 게이지 감소 → 게임오버 / 수준별 기준선 이상 유지 시 그물 팽창+배 기울기) -->
      <div id="ms1-hold-panel" class="hidden pointer-events-auto w-full max-w-md bg-slate-900/90 backdrop-blur-md border-2 border-rose-400/90 rounded-2xl p-3 shadow-2xl text-white">
        <div class="flex items-center justify-between text-xs sm:text-sm font-bold mb-1 gap-1.5">
          <span id="ms1-hold-title" class="text-amber-200 truncate">✊ 지금 바로 빠르게 연타해 게이지를 채우세요!</span>
          <span id="ms1-hold-level" class="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/60 text-[11px] text-amber-200 shrink-0">🌱 유년반</span>
          <span id="ms1-hold-pct" class="text-amber-300 shrink-0">0%</span>
        </div>
        <div class="relative h-3.5 w-full rounded-full bg-slate-800 overflow-hidden mb-2 border border-slate-600">
          <div id="ms1-hold-bar" class="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-75" style="width:0%;"></div>
          <div id="ms1-hold-threshold-line" class="absolute top-0 bottom-0 left-[50%] w-0.5 bg-yellow-200/95 shadow-[0_0_6px_#fef08a] pointer-events-none" title="유지 기준선"></div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold mb-1">
          <span class="text-sky-200">🐟 그물이 점점 커지며 배가 기울고 있어요!</span>
          <span id="ms1-swell-pct" class="text-amber-300">0%</span>
        </div>
        <div class="h-2 w-full rounded-full bg-slate-800 overflow-hidden mb-2.5 border border-slate-700">
          <div id="ms1-swell-bar" class="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-100" style="width:0%;"></div>
        </div>
        <button id="ms1-hold-btn" type="button" style="touch-action:none;"
          class="mc-btn w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 active:scale-95 text-white font-jua text-base sm:text-lg shadow-lg border-2 border-yellow-200">
          ✊ 빠르게 연타해서 그물 붙잡기!
        </button>
      </div>

      <!-- Step 9: 야고보·요한의 배 합류 협동 끌어올리기 (유치-유년-소년 레벨 구분) -->
      <div id="ms1-coop-panel" class="hidden pointer-events-auto w-full max-w-md bg-slate-900/90 backdrop-blur-md border-2 border-emerald-400/90 rounded-2xl p-3 shadow-2xl text-white">
        <div class="flex items-center justify-between text-xs sm:text-sm font-bold mb-1 gap-1.5">
          <span class="text-emerald-200 truncate">⛵ 야고보·요한과 함께 그물 올리기!</span>
          <span id="ms1-coop-level" class="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/60 text-[11px] text-emerald-200 shrink-0">🌱 유년반</span>
          <span id="ms1-coop-pct" class="text-amber-300 shrink-0">0%</span>
        </div>
        <div class="h-3.5 w-full rounded-full bg-slate-800 overflow-hidden mb-1.5 border border-slate-600">
          <div id="ms1-coop-bar" class="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-300 transition-all duration-75" style="width:0%;"></div>
        </div>
        <div id="ms1-coop-hint" class="text-center text-[11px] sm:text-xs font-bold text-amber-200 mb-2">
          💪 두 배가 함께 당기고 있어요! 멈추지 말고 연타해서 끌어올리세요!
        </div>
        <button id="ms1-coop-btn" type="button" style="touch-action:none;"
          class="mc-btn w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 active:scale-95 text-slate-950 font-jua text-base sm:text-lg shadow-lg border-2 border-emerald-100">
          🕸️ 다 함께 연타로 그물 끌어올리기!
        </button>
      </div>

      <!-- [야간 전용] 풍랑 균형 잡기 패널 -->
      <div id="ms1-bal-panel" class="hidden pointer-events-auto w-full max-w-lg bg-slate-900/88 backdrop-blur-md border-2 border-amber-400/80 rounded-2xl p-3 shadow-2xl text-white">
        <div class="flex items-center justify-between text-xs sm:text-sm font-bold mb-1">
          <span class="text-amber-300">⛈️ 깊은 밤 풍랑 속 균형 잡기</span>
          <span id="ms1-bal-prog-txt" class="text-emerald-300">버티기 0%</span>
        </div>
        <div class="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden mb-2">
          <div id="ms1-bal-prog-bar" class="h-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-100" style="width:0%;"></div>
        </div>
        <div id="ms1-bal-warn" class="text-center font-jua text-xs sm:text-sm text-amber-200 mb-1.5">
          ⛵ 배가 기울면 반대쪽 버튼을 눌러 균형을 잡으세요!
        </div>
        <div class="relative h-6 w-full rounded-full bg-slate-800 border border-slate-600 overflow-hidden mb-2.5">
          <div class="absolute top-0 bottom-0 left-[32%] w-[36%] bg-emerald-500/35 border-x border-emerald-300/60"></div>
          <div class="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white/50"></div>
          <div id="ms1-bal-marker" class="absolute top-0.5 bottom-0.5 w-8 -ml-4 rounded-full bg-amber-300 text-slate-900 font-bold text-xs flex items-center justify-center shadow" style="left:50%;">⛵</div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button id="ms1-bal-left" type="button" style="touch-action:none;"
            class="mc-btn py-3.5 rounded-xl bg-sky-600 active:scale-95 text-white font-jua text-base sm:text-lg border-2 border-sky-300 shadow-lg">
            ◀ 왼쪽으로 중심!
          </button>
          <button id="ms1-bal-right" type="button" style="touch-action:none;"
            class="mc-btn py-3.5 rounded-xl bg-sky-600 active:scale-95 text-white font-jua text-base sm:text-lg border-2 border-sky-300 shadow-lg">
            오른쪽으로 중심! ▶
          </button>
        </div>
      </div>

      <!-- [야간 전용] 주무시는 예수님 깨우기 버튼 -->
      <div id="ms1-wake-panel" class="hidden pointer-events-auto w-full max-w-md bg-slate-900/88 backdrop-blur-md border-2 border-yellow-300 rounded-2xl p-3 shadow-2xl text-white text-center">
        <p class="font-jua text-sm text-yellow-200 mb-2">😴 어두운 밤 거센 풍랑 속에서도 예수님이 등불 아래 베개에 누워 주무시고 계세요!</p>
        <button id="ms1-wake-btn" type="button"
          class="mc-btn w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 font-jua text-base sm:text-lg shadow-lg border-2 border-yellow-100 animate-pulse">
          🙏 주무시는 예수님 깨우기! ("주여, 구원하소서!")
        </button>
      </div>
    `;
    document.body.appendChild(root);

    // 시네마틱 다음 버튼
    const cinemaNextBtn = root.querySelector('#ms1-cinema-next-btn');
    cinemaNextBtn.addEventListener('click', (e) => {
      if (e) e.preventDefault();
      if (typeof window.consumeMissionGuideBubbleIfBlocking === 'function' && window.consumeMissionGuideBubbleIfBlocking(260)) return;
      if (typeof window.advanceMiracleStage1Cinema === 'function') {
        window.advanceMiracleStage1Cinema();
      }
    });

    // Step 5 그물 던지기 버튼 포인터 이벤트
    const castBtn = root.querySelector('#ms1-cast-btn');
    const startCastCharge = (e) => {
      if (e) e.preventDefault();
      if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
      if (miracleSubMode !== 'main1_galilee' || !miracleActiveMiniState) return;
      const st = miracleActiveMiniState;
      if (st.phase !== 'cast_net' || st.netInFlight) return;
      st.isCharging = true;
      st.chargeVal = 0.02;
      st.chargeDir = 1;
      playSfx('step');
    };
    const releaseCastCharge = (e) => {
      if (e) e.preventDefault();
      if (miracleSubMode !== 'main1_galilee' || !miracleActiveMiniState) return;
      const st = miracleActiveMiniState;
      if (st.phase !== 'cast_net' || !st.isCharging) return;
      st.isCharging = false;
      launchGalileeFishingNet(st.chargeVal);
    };
    castBtn.addEventListener('pointerdown', startCastCharge);
    window.addEventListener('pointerup', releaseCastCharge);
    window.addEventListener('pointercancel', releaseCastCharge);

    // Step 7 그물 잡기 유지 연타 버튼
    const holdBtn = root.querySelector('#ms1-hold-btn');
    holdBtn.addEventListener('pointerdown', (e) => {
      if (e) e.preventDefault();
      if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
      if (miracleSubMode === 'main1_galilee' && miracleActiveMiniState && miracleActiveMiniState.phase === 'hold_net_tap') {
        miracleActiveMiniState.isHoldingNetBtn = true;
        if (typeof window.pulseGalileeHoldNet === 'function') window.pulseGalileeHoldNet();
      }
    });
    const endHoldNetBtn = () => {
      if (miracleActiveMiniState) miracleActiveMiniState.isHoldingNetBtn = false;
    };
    holdBtn.addEventListener('pointerup', endHoldNetBtn);
    holdBtn.addEventListener('pointercancel', endHoldNetBtn);
    holdBtn.addEventListener('pointerleave', endHoldNetBtn);

    // Step 9 두 배 협동 끌어올리기 연타 버튼
    const coopBtn = root.querySelector('#ms1-coop-btn');
    coopBtn.addEventListener('pointerdown', (e) => {
      if (e) e.preventDefault();
      if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
      if (miracleSubMode === 'main1_galilee' && miracleActiveMiniState && miracleActiveMiniState.phase === 'coop_haul_tap') {
        if (typeof window.pulseGalileeCoopHaul === 'function') window.pulseGalileeCoopHaul();
      }
    });

  }

  if (!_miracleS1KeyBound) {
    _miracleS1KeyBound = true;
    window.addEventListener('keydown', (e) => {
      if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') return;
      if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
      if (!miracleActiveMiniState || typeof isPlaying === 'undefined' || !isPlaying) return;
      const st = miracleActiveMiniState;

      if (miracleSubMode === 'main1_galilee') {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          if (
            st.phase === 'intro_jesus' ||
            st.phase === 'intro_peter' ||
            (st.phase === 'boats_full_celebration' && (st.fullBoatReadyToAdvance || (st.phaseTimer || 0) >= (st.fullBoatMinViewSec || 2.6))) ||
            st.phase === 'beach_calling' ||
            st.phase === 'beach_follow_narration'
          ) {
            e.preventDefault();
            if (typeof window.advanceMiracleStage1Cinema === 'function') window.advanceMiracleStage1Cinema();
            return;
          }
          if (st.phase === 'cast_net' && !st.netInFlight) {
            e.preventDefault();
            st.isCharging = true;
            st.chargeVal = 0.02;
            st.chargeDir = 1;
            return;
          }
          if (st.phase === 'hold_net_tap') {
            e.preventDefault();
            st.isHoldingNetBtn = true;
            if (typeof window.pulseGalileeHoldNet === 'function') window.pulseGalileeHoldNet();
            return;
          }
          if (st.phase === 'coop_haul_tap') {
            e.preventDefault();
            if (typeof window.pulseGalileeCoopHaul === 'function') window.pulseGalileeCoopHaul();
            return;
          }
        }

      }
    });
    window.addEventListener('keyup', (e) => {
      if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') return;
      if (!miracleActiveMiniState) return;
      const st = miracleActiveMiniState;
      if (miracleSubMode === 'main1_galilee' && st.phase === 'cast_net' && (e.code === 'Space' || e.code === 'Enter') && st.isCharging) {
        st.isCharging = false;
        launchGalileeFishingNet(st.chargeVal);
      }
      if (miracleSubMode === 'main1_galilee' && st.phase === 'hold_net_tap' && (e.code === 'Space' || e.code === 'Enter')) {
        st.isHoldingNetBtn = false;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') st.holdLeft = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') st.holdRight = false;
    });
  }

  return root;
}

function syncMiracleStage1UI() {
  const root = ensureMiracleStage1UI();
  const st = miracleActiveMiniState;
  const isDay = (miracleSubMode === 'main1_galilee');
  const isNight = false;
  if (!st || !isDay || st.phase === 'white_out') {
    root.classList.add('hidden');
    return;
  }
  root.classList.remove('hidden');

  const cinemaP = root.querySelector('#ms1-cinema-panel');
  const sailP   = root.querySelector('#ms1-sail-panel');
  const castP   = root.querySelector('#ms1-cast-panel');
  const holdP   = root.querySelector('#ms1-hold-panel');
  const coopP   = root.querySelector('#ms1-coop-panel');
  const balP    = root.querySelector('#ms1-bal-panel');
  const wakeP   = root.querySelector('#ms1-wake-panel');

  const isCinemaPhase = isDay && (
    st.phase === 'intro_jesus' ||
    st.phase === 'intro_peter' ||
    st.phase === 'fish_gathering' ||
    st.phase === 'call_partners' ||
    st.phase === 'boats_full_celebration' ||
    st.phase === 'beach_calling' ||
    st.phase === 'beach_follow_narration'
  );

  if (cinemaP) cinemaP.classList.toggle('hidden', !isCinemaPhase);
  if (sailP)   sailP.classList.toggle('hidden', !(isDay && st.phase === 'sail_to_deep'));
  if (castP)   castP.classList.toggle('hidden', !(isDay && st.phase === 'cast_net'));
  if (holdP)   holdP.classList.toggle('hidden', !(isDay && st.phase === 'hold_net_tap'));
  if (coopP)   coopP.classList.toggle('hidden', !(isDay && st.phase === 'coop_haul_tap'));
  if (balP)    balP.classList.toggle('hidden', !(isNight && st.phase === 'storm_balance'));
  if (wakeP)   wakeP.classList.toggle('hidden', !(isNight && st.phase === 'wake_jesus'));

  if (isCinemaPhase) {
    const spkEl = root.querySelector('#ms1-cinema-speaker');
    const stepEl = root.querySelector('#ms1-cinema-step');
    const txtEl = root.querySelector('#ms1-cinema-text');
    const btnWrap = root.querySelector('#ms1-cinema-btn-wrap');
    const nextBtn = root.querySelector('#ms1-cinema-next-btn');

    let speaker = '';
    let stepTag = '';
    let bodyText = '';
    let showBtn = true;
    let btnLabel = '다음 ▶';

    if (st.phase === 'intro_jesus') {
      speaker = '✨ 예수님';
      stepTag = '깊은 곳으로!';
      bodyText = '"깊은 데로 가서 그물을 내려 고기를 잡으세요."';
    } else if (st.phase === 'intro_peter') {
      speaker = '🎣 베드로';
      stepTag = '갈릴리 바다';
      bodyText = '"선생님, 우리가 밤새도록 일을 했지만 아무 것도 잡지 못했습니다. 그래도 해보죠 뭐."';
      btnLabel = '⛵ 깊은 바다로 노 젓기 ▶';
    } else if (st.phase === 'fish_gathering') {
      speaker = '🐟 놀라운 기적!';
      stepTag = '물고기 떼 몰려듦';
      bodyText = '그물을 내리자마자 셀 수 없이 많은 물고기가 그물 속으로 몰려들고 있어요!';
      showBtn = false;
    } else if (st.phase === 'call_partners') {
      speaker = '🎣 베드로';
      stepTag = '동업자 호출!';
      bodyText = '"야고보, 요한! 도와줘! 배가 뒤집힐 것 같아!"';
      showBtn = Boolean(st.partnerArrived);
      btnLabel = '🕸️ 함께 그물 끌어올리기 ▶';
    } else if (st.phase === 'boats_full_celebration') {
      speaker = '🐟 만선의 기적!';
      if (!st.fullBoatReadyToAdvance) {
        stepTag = '두 배에 가득 차는 중!';
        bodyText = '와아! 그물에서 쏟아진 물고기가 베드로의 배와 야고보·요한의 배에 가득 차오르고 있어요!';
        showBtn = false;
      } else {
        stepTag = '두 배 모두 만선!';
        bodyText = '우와! 두 배 모두 물고기가 넘치도록 가득 차서 배가 물에 잠길 지경이에요!';
        showBtn = true;
        btnLabel = '🏖️ 갈릴리 해변으로 ▶';
      }
    } else if (st.phase === 'beach_calling') {
      speaker = '✨ 예수님';
      stepTag = '갈릴리 해변';
      bodyText = '"나와 함께 갑시다. 이제 여러분은 사람을 낚는 어부가 될 것입니다."';
      btnLabel = '다음 ▶';
    } else if (st.phase === 'beach_follow_narration') {
      const idx = Math.max(0, Math.min(MIRACLE_STAGE1_BEACH_NARRATION_LINES.length - 1, st.narrationIdx || 0));
      speaker = '📖 내레이션';
      stepTag = `${idx + 1} / ${MIRACLE_STAGE1_BEACH_NARRATION_LINES.length}`;
      bodyText = MIRACLE_STAGE1_BEACH_NARRATION_LINES[idx];
      btnLabel = (idx >= MIRACLE_STAGE1_BEACH_NARRATION_LINES.length - 1) ? '✨ 여정 마치기 ▶' : '다음 ▶';
    }

    if (spkEl) spkEl.textContent = speaker;
    if (stepEl) stepEl.textContent = stepTag;
    if (txtEl) txtEl.textContent = bodyText;
    if (btnWrap) btnWrap.classList.toggle('hidden', !showBtn);
    if (nextBtn) nextBtn.textContent = btnLabel;
  } else if (isDay && st.phase === 'sail_to_deep') {
    const distEl = root.querySelector('#ms1-sail-dist');
    if (distEl && st.boatRootGroup && st.deepTargetPos) {
      const d = Math.max(0, Math.round(Math.hypot(
        st.deepTargetPos.x - st.boatRootGroup.position.x,
        st.deepTargetPos.z - st.boatRootGroup.position.z
      )));
      distEl.textContent = `🧭 깊은 바다 목적지까지 ${d}m`;
    }
  } else if (isDay && st.phase === 'cast_net') {
    const titleEl = root.querySelector('#ms1-cast-title');
    const sweetEl = root.querySelector('#ms1-cast-sweet');
    const fillEl  = root.querySelector('#ms1-cast-fill');
    const needleEl = root.querySelector('#ms1-cast-needle');
    if (titleEl) titleEl.textContent = '🎣 깊은 바다 물고기 떼에 그물 던지기';
    if (sweetEl) {
      const leftPct = Math.max(0, (st.targetRatio - st.sweetHalfWidth) * 100);
      const widthPct = Math.min(100 - leftPct, st.sweetHalfWidth * 200);
      sweetEl.style.left = `${leftPct.toFixed(1)}%`;
      sweetEl.style.width = `${widthPct.toFixed(1)}%`;
    }
    const pct = Math.min(100, Math.max(0, st.chargeVal * 100));
    if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
    if (needleEl) needleEl.style.left = `calc(${pct.toFixed(1)}% - 3px)`;
  } else if (isDay && st.phase === 'hold_net_tap') {
    const params = getMiracleStage1CoopParams();
    const thPct = Math.round((params.holdThreshold || 0.50) * 100);
    const gPct = Math.max(0, Math.min(100, Math.round((st.holdGauge || 0) * 100)));
    const sPct = Math.max(0, Math.min(100, Math.round((st.holdSustainProgress || 0) * 100)));
    const hTitle = root.querySelector('#ms1-hold-title');
    const hLvlEl = root.querySelector('#ms1-hold-level');
    const hThEl  = root.querySelector('#ms1-hold-threshold-line');
    const hPctEl = root.querySelector('#ms1-hold-pct');
    const hBarEl = root.querySelector('#ms1-hold-bar');
    const sPctEl = root.querySelector('#ms1-swell-pct');
    const sBarEl = root.querySelector('#ms1-swell-bar');
    if (hLvlEl) hLvlEl.textContent = params.label;
    if (hThEl) hThEl.style.left = `${thPct}%`;
    if (hPctEl) {
      hPctEl.textContent = `${gPct}%`;
      hPctEl.className = (st.holdArmed && gPct < Math.max(25, thPct - 18))
        ? 'text-rose-400 animate-pulse shrink-0'
        : (gPct < thPct ? 'text-amber-300 shrink-0' : 'text-emerald-300 shrink-0');
    }
    if (hTitle) {
      if (!st.holdArmed) {
        hTitle.textContent = `✊ 지금 바로 연타해 ${thPct}% 기준선 이상으로 끌어올리세요!`;
        hTitle.className = 'text-amber-200 animate-pulse truncate';
      } else if (gPct < Math.max(25, thPct - 18)) {
        hTitle.textContent = '🚨 위험! 쉬면 그물을 놓쳐 게임오버! 더 빠르게 연타!';
        hTitle.className = 'text-rose-300 animate-pulse truncate';
      } else if (gPct < thPct) {
        hTitle.textContent = `⚡ 조금만 더! 노란 기준선(${thPct}%) 위로 올려 유지하세요!`;
        hTitle.className = 'text-amber-200 truncate';
      } else {
        hTitle.textContent = '✊ 유지 성공! 그물이 커지며 배가 기울고 있어요!';
        hTitle.className = 'text-emerald-300 truncate';
      }
    }
    if (hBarEl) hBarEl.style.width = `${gPct}%`;
    if (sPctEl) sPctEl.textContent = `${sPct}%`;
    if (sBarEl) sBarEl.style.width = `${sPct}%`;
  } else if (isDay && st.phase === 'coop_haul_tap') {
    const cPct = Math.max(0, Math.min(100, Math.round((st.coopProgress || 0) * 100)));
    const params = getMiracleStage1CoopParams();
    const lvlEl = root.querySelector('#ms1-coop-level');
    const pctEl = root.querySelector('#ms1-coop-pct');
    const barEl = root.querySelector('#ms1-coop-bar');
    const hintEl = root.querySelector('#ms1-coop-hint');
    if (lvlEl) lvlEl.textContent = params.label;
    if (pctEl) pctEl.textContent = `${cPct}%`;
    if (barEl) barEl.style.width = `${cPct}%`;
    if (hintEl) {
      hintEl.textContent = cPct > 70
        ? '🎉 거의 다 올라왔어요! 마지막까지 힘차게 연타!'
        : '💪 야고보·요한의 배와 함께 당기고 있어요! 계속 연타하세요!';
    }
  } else if (isNight && st.phase === 'storm_balance') {
    const progPct = Math.min(100, Math.round((st.balanceProgress / st.balanceGoal) * 100));
    const progTxt = root.querySelector('#ms1-bal-prog-txt');
    const progBar = root.querySelector('#ms1-bal-prog-bar');
    const warnEl  = root.querySelector('#ms1-bal-warn');
    const marker  = root.querySelector('#ms1-bal-marker');
    const leftBtn = root.querySelector('#ms1-bal-left');
    const rightBtn = root.querySelector('#ms1-bal-right');

    if (progTxt) {
      progTxt.textContent = st.isDrainingGauge ? `⚠️ 게이지 감소 중! ${progPct}%` : `균형 버티기 ${progPct}%`;
      progTxt.className = st.isDrainingGauge ? 'text-rose-400 animate-pulse' : 'text-emerald-300';
    }
    if (progBar) {
      progBar.style.width = `${progPct}%`;
      progBar.className = st.isDrainingGauge
        ? 'h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-100'
        : 'h-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-100';
    }
    if (marker) {
      const mPct = 50 + st.boatTilt * 44;
      marker.style.left = `${mPct.toFixed(1)}%`;
      marker.style.transform = `rotate(${(st.boatTilt * 28).toFixed(1)}deg)`;
    }
    if (warnEl && leftBtn && rightBtn) {
      if (st.isDrainingGauge) {
        warnEl.textContent = st.boatTilt < 0
          ? '🚨 균형을 안 잡아 게이지가 깎이고 있어요! [오른쪽 버튼 ▶]을 누르세요!'
          : '🚨 균형을 안 잡아 게이지가 깎이고 있어요! [◀ 왼쪽 버튼]을 누르세요!';
        warnEl.className = 'text-center font-jua text-xs sm:text-sm text-rose-300 mb-1.5';
        if (st.boatTilt < 0) {
          rightBtn.className = 'mc-btn py-3.5 rounded-xl bg-rose-500 active:scale-95 text-white font-jua text-base sm:text-lg border-2 border-yellow-200 shadow-lg ring-2 ring-rose-300';
          leftBtn.className  = 'mc-btn py-3.5 rounded-xl bg-slate-700 active:scale-95 text-slate-200 font-jua text-base sm:text-lg border-2 border-slate-500';
        } else {
          leftBtn.className  = 'mc-btn py-3.5 rounded-xl bg-rose-500 active:scale-95 text-white font-jua text-base sm:text-lg border-2 border-yellow-200 shadow-lg ring-2 ring-rose-300';
          rightBtn.className = 'mc-btn py-3.5 rounded-xl bg-slate-700 active:scale-95 text-slate-200 font-jua text-base sm:text-lg border-2 border-slate-500';
        }
      } else if (st.boatTilt < -0.18) {
        warnEl.textContent = '⚠️ 왼쪽으로 기울었어요! [오른쪽 버튼 ▶]을 누르세요!';
        warnEl.className = 'text-center font-jua text-xs sm:text-sm text-amber-300 mb-1.5';
        rightBtn.className = 'mc-btn py-3.5 rounded-xl bg-amber-400 active:scale-95 text-slate-900 font-jua text-base sm:text-lg border-2 border-yellow-100 shadow-lg ring-2 ring-amber-300';
        leftBtn.className  = 'mc-btn py-3.5 rounded-xl bg-slate-700 active:scale-95 text-slate-200 font-jua text-base sm:text-lg border-2 border-slate-500';
      } else if (st.boatTilt > 0.18) {
        warnEl.textContent = '⚠️ 오른쪽으로 기울었어요! [◀ 왼쪽 버튼]을 누르세요!';
        warnEl.className = 'text-center font-jua text-xs sm:text-sm text-amber-300 mb-1.5';
        leftBtn.className  = 'mc-btn py-3.5 rounded-xl bg-amber-400 active:scale-95 text-slate-900 font-jua text-base sm:text-lg border-2 border-yellow-100 shadow-lg ring-2 ring-amber-300';
        rightBtn.className = 'mc-btn py-3.5 rounded-xl bg-slate-700 active:scale-95 text-slate-200 font-jua text-base sm:text-lg border-2 border-slate-500';
      } else {
        warnEl.textContent = '✨ 아주 좋아요! 지금처럼 배의 중심을 잘 잡고 있어요!';
        warnEl.className = 'text-center font-jua text-xs sm:text-sm text-emerald-300 mb-1.5';
        leftBtn.className  = 'mc-btn py-3.5 rounded-xl bg-sky-600 active:scale-95 text-white font-jua text-base sm:text-lg border-2 border-sky-300 shadow-lg';
        rightBtn.className = 'mc-btn py-3.5 rounded-xl bg-sky-600 active:scale-95 text-white font-jua text-base sm:text-lg border-2 border-sky-300 shadow-lg';
      }
    }
  }
}

function populateBoatFishPile(fishPileGroup, count, halfW, halfZ, opts = {}) {
  if (!fishPileGroup) return;
  while (fishPileGroup.children.length > 0) {
    fishPileGroup.remove(fishPileGroup.children[0]);
  }
  const fishCount = Math.max(12, count || 36);
  const hull = opts.hull || (fishPileGroup.userData && fishPileGroup.userData.shipHull) || null;
  const zOffset = (typeof opts.zOffset === 'number')
    ? opts.zOffset
    : ((fishPileGroup.userData && typeof fishPileGroup.userData.zOffset === 'number') ? fishPileGroup.userData.zOffset : 0);
  const minZ = (typeof opts.minZ === 'number') ? opts.minZ : -(halfZ || 4.8) * 0.96;
  const maxZ = (typeof opts.maxZ === 'number') ? opts.maxZ :  (halfZ || 4.8) * 0.96;
  const zMid = (minZ + maxZ) * 0.5;
  const zSpanHalf = Math.max(1.0, (maxZ - minZ) * 0.5);
  const defaultGunwale = (typeof opts.gunwaleY === 'number') ? opts.gunwaleY : 1.02;
  const moundH = (typeof opts.moundH === 'number') ? opts.moundH : 1.28;
  const animateTopCount = (typeof opts.animateTopCount === 'number') ? opts.animateTopCount : 22;
  const leapingCount = (typeof opts.leapingCount === 'number') ? opts.leapingCount : 0;
  const seed = (typeof opts.seed === 'number') ? opts.seed : 7;

  const getInnerHalfWAt = (localZ) => {
    if (hull && typeof hull.getInnerHalfW === 'function') {
      return Math.max(0.55, hull.getInnerHalfW(localZ + zOffset) - 0.14);
    }
    const zNorm = THREE.MathUtils.clamp((localZ - zMid) / zSpanHalf, -1, 1);
    return Math.max(0.55, (halfW || 2.8) * Math.sqrt(Math.max(0.10, 1.0 - zNorm * zNorm * 0.72)));
  };
  const getGunwaleAt = (localZ) => {
    if (hull && typeof hull.getGunwaleY === 'function') {
      return hull.getGunwaleY(localZ + zOffset) - 0.06;
    }
    return defaultGunwale;
  };

  // 1) 선체 내벽을 빈틈없이 꽉 메우는 다면체 물고기 더미 베이스 (갑판 바닥 노출 원천 차단)
  const moundCols = ['#64748b', '#0284c7', '#94a3b8', '#0ea5e9', '#cbd5e1', '#d97706'];
  const segCount = 6;
  const segStepZ = (maxZ - minZ) / segCount;
  for (let si = 0; si < segCount; si++) {
    const u = (si + 0.5) / segCount;
    const sz = THREE.MathUtils.lerp(minZ + segStepZ * 0.32, maxZ - segStepZ * 0.32, u);
    const wLim = getInnerHalfWAt(sz);
    const crownBoost = 0.74 + Math.sin(u * Math.PI) * 0.34;
    const rx = Math.max(0.6, wLim * 0.94);
    const ry = moundH * 0.50 * crownBoost;
    const rz = Math.max(0.75, segStepZ * 0.88);
    const moundGeo = new THREE.IcosahedronGeometry(1.0, 1);
    const moundMesh = createLowPolyMesh(moundGeo, moundCols[(si + seed) % moundCols.length], 0, ry * 0.62, sz, false);
    moundMesh.scale.set(rx, ry, rz);
    moundMesh.rotation.y = ((si % 2 === 0 ? 1 : -1) * 0.12);
    fishPileGroup.add(moundMesh);
  }

  // 2) 다층 3D 물고기 군락 (가장자리 뱃전 밀착 + 중앙 수북한 만선 왕관)
  const animFishes = [];
  for (let i = 0; i < fishCount; i++) {
    const u = (i + 0.5) / fishCount;
    const golden = i * 2.399963 + seed * 0.61;
    const isRimLayer = (i % 3 === 0);
    const zNoise = Math.sin(golden * 1.37) * 0.14;
    const zNorm = THREE.MathUtils.clamp((u * 2 - 1) * 0.94 + zNoise, -0.96, 0.96);
    const fz = zMid + zNorm * zSpanHalf;
    const wLim = getInnerHalfWAt(fz);
    const gunY = getGunwaleAt(fz);

    const radialFrac = isRimLayer
      ? (0.64 + ((i * 29 + seed) % 30) / 100)
      : Math.sqrt(0.06 + ((i * 43 + seed) % 72) / 100) * 0.82;
    const xSign = Math.cos(golden) >= 0 ? 1 : -1;
    const fxRaw = Math.cos(golden) * wLim * Math.min(0.92, radialFrac);
    const fx = THREE.MathUtils.clamp(fxRaw, -(wLim - 0.18), (wLim - 0.18)) || xSign * 0.15;

    const domeFactor = Math.max(0, 1.0 - (fx / Math.max(0.5, wLim)) * (fx / Math.max(0.5, wLim)) * 0.68)
      * (0.72 + Math.cos(zNorm * Math.PI * 0.48) * 0.28);
    const tierFrac = isRimLayer ? (0.45 + (i % 4) * 0.12) : (0.72 + (i % 5) * 0.11);
    const baseFy = isRimLayer
      ? (0.48 + (gunY - 0.48) * (0.58 + (i % 3) * 0.18))
      : Math.max(0.68, 0.52 + (moundH * 0.84) * domeFactor * tierFrac);

    const sc = isRimLayer ? (0.86 + (i % 3) * 0.11) : (0.94 + (i % 4) * 0.12);
    const fMesh = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, sc, i + seed)
      : createLowPolyMesh(new THREE.ConeGeometry(0.20, 0.68, 5), '#38bdf8', 0, 0, 0, false);

    const rotX = ((i % 5) - 2) * 0.18;
    const rotY = golden + (i % 3) * 0.65;
    const rotZ = (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 4) * 0.16);
    fMesh.position.set(fx, baseFy, fz);
    fMesh.rotation.set(rotX, rotY, rotZ);
    fishPileGroup.add(fMesh);

    if (!isRimLayer && animFishes.length < animateTopCount) {
      animFishes.push({
        mesh: fMesh,
        baseY: baseFy,
        baseRotX: rotX,
        baseRotZ: rotZ,
        phase: i * 0.85 + seed,
        hopAmp: 0.03 + (i % 3) * 0.025
      });
    }
  }

  // 3) 만선 축하용 공중 튀어오르는 물고기 연출
  const leapingFishes = [];
  for (let li = 0; li < leapingCount; li++) {
    const zBase = THREE.MathUtils.lerp(minZ * 0.58, maxZ * 0.52, (li + 0.5) / Math.max(1, leapingCount));
    const wLim = getInnerHalfWAt(zBase) * 0.58;
    const startX = ((li % 2 === 0) ? -1 : 1) * (0.25 + (li % 3) * 0.35) * wLim;
    const endX = -startX * 0.72;
    const startZ = zBase - 0.5;
    const endZ = zBase + 0.75;
    const fMesh = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, 1.05 + (li % 2) * 0.15, li * 2 + seed)
      : createLowPolyMesh(new THREE.ConeGeometry(0.22, 0.74, 5), '#38bdf8', 0, 0, 0, false);
    fMesh.visible = false;
    fishPileGroup.add(fMesh);
    leapingFishes.push({
      mesh: fMesh,
      startX,
      startZ,
      endX,
      endZ,
      baseY: moundH * 0.88,
      peakY: moundH + 0.95 + (li % 2) * 0.45,
      phase: (li / Math.max(1, leapingCount)) * 0.92,
      speed: 0.58 + (li % 3) * 0.11
    });
  }

  fishPileGroup.userData = fishPileGroup.userData || {};
  fishPileGroup.userData.fishCount = fishCount;
  fishPileGroup.userData.hasMoundBase = true;
  fishPileGroup.userData.maxFishY = moundH + 0.25;
  fishPileGroup.userData.animFishes = animFishes;
  fishPileGroup.userData.leapingFishes = leapingFishes;
  fishPileGroup.scale.set(1.0, 1.0, 1.0);
  fishPileGroup.visible = true;
}

function animateBoatFishPile(fishPileGroup, tSec, fillEase = 1.0) {
  if (!fishPileGroup) return;
  fishPileGroup.visible = true;
  const yScale = THREE.MathUtils.lerp(0.16, 1.0, THREE.MathUtils.clamp(fillEase, 0, 1));
  fishPileGroup.scale.set(1.0, yScale, 1.0);
  const ud = fishPileGroup.userData || {};
  if (Array.isArray(ud.animFishes)) {
    for (let i = 0; i < ud.animFishes.length; i++) {
      const af = ud.animFishes[i];
      if (!af || !af.mesh) continue;
      const w = tSec * 11.5 + af.phase;
      af.mesh.position.y = af.baseY + Math.max(0, Math.sin(w)) * af.hopAmp;
      af.mesh.rotation.z = af.baseRotZ + Math.sin(w * 1.35) * 0.22;
      if (af.mesh.userData && af.mesh.userData.tailPivot) {
        af.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 20 + af.phase) * 0.52;
      }
    }
  }
  if (Array.isArray(ud.leapingFishes)) {
    const showLeaps = fillEase > 0.38;
    for (let i = 0; i < ud.leapingFishes.length; i++) {
      const lf = ud.leapingFishes[i];
      if (!lf || !lf.mesh) continue;
      if (!showLeaps) {
        lf.mesh.visible = false;
        continue;
      }
      const cyc = (tSec * lf.speed + lf.phase) % 1.0;
      const inAir = cyc < 0.72;
      if (!inAir) {
        lf.mesh.visible = false;
        continue;
      }
      const u = cyc / 0.72;
      lf.mesh.visible = true;
      const lx = THREE.MathUtils.lerp(lf.startX, lf.endX, u);
      const lz = THREE.MathUtils.lerp(lf.startZ, lf.endZ, u);
      const arc = 4 * u * (1 - u);
      const ly = lf.baseY + arc * (lf.peakY - lf.baseY);
      lf.mesh.position.set(lx, ly, lz);
      const yaw = Math.atan2(lf.endX - lf.startX, lf.endZ - lf.startZ);
      const pitch = (u - 0.5) * 1.45;
      lf.mesh.rotation.set(pitch, yaw, Math.sin(u * Math.PI * 3) * 0.25);
      if (lf.mesh.userData && lf.mesh.userData.tailPivot) {
        lf.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 28 + lf.phase * 7) * 0.58;
      }
    }
  }
}

// 자연스러운 중력 처짐(catenary)을 가진 소프트 로우폴리 곡선 밧줄 생성기 (정적 배 리깅용)
function createCurvedRopeMesh(pStart, pEnd, sag = 0.22, radius = 0.036, segs = 9, color = '#d6b685') {
  const pts = [];
  const count = Math.max(4, segs);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = new THREE.Vector3().lerpVectors(pStart, pEnd, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, count * 2, radius, 5, false);
  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  nonIdx.computeVertexNormals();
  const mesh = new THREE.Mesh(nonIdx, matLowPoly(color));
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// 뱃전 나무 계류 말뚝(Cleat) + 감긴 밧줄 매듭 조형
function createBoatWoodenCleat(x, y, z, rotY = 0, woodCol = '#5c2d0c', ropeCol = '#d6b685') {
  const g = new THREE.Group();
  const base = createLowPolyMesh(new THREE.BoxGeometry(0.16, 0.14, 0.34), woodCol, 0, 0.04, 0, false);
  const horn = createLowPolyMesh(new THREE.BoxGeometry(0.14, 0.09, 0.56), woodCol, 0, 0.14, 0, false);
  const wrap = createLowPolyMesh(new THREE.TorusGeometry(0.11, 0.035, 5, 8), ropeCol, 0, 0.09, 0, false);
  wrap.rotation.x = Math.PI * 0.5;
  g.add(base, horn, wrap);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  return g;
}

// 실시간 동적 다분절 곡선 밧줄 생성기 (돛 시트 & 만선 그물 당기기 밧줄 공용, 0-할당 업데이트)
const _sharedDynamicRopeSegGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 5);
const _sharedDynamicRopeKnotGeo = new THREE.TorusGeometry(1.0, 0.42, 5, 8);
const _dynRopeUpAxis = new THREE.Vector3(0, 1, 0);
const _dynRopeTmpA = new THREE.Vector3();
const _dynRopeTmpB = new THREE.Vector3();
const _dynRopeMid  = new THREE.Vector3();
const _dynRopeDir  = new THREE.Vector3();

function createDynamicCurvedRope(segs, radius, mat, withEndKnots = true) {
  const grp = new THREE.Group();
  const segments = [];
  for (let i = 0; i < segs; i++) {
    const m = new THREE.Mesh(_sharedDynamicRopeSegGeo, mat);
    grp.add(m);
    segments.push(m);
  }
  let startKnot = null;
  let endKnot = null;
  if (withEndKnots) {
    startKnot = new THREE.Mesh(_sharedDynamicRopeKnotGeo, mat);
    startKnot.scale.setScalar(radius * 2.1);
    endKnot = new THREE.Mesh(_sharedDynamicRopeKnotGeo, mat);
    endKnot.scale.setScalar(radius * 2.4);
    grp.add(startKnot, endKnot);
  }
  grp.visible = false;
  return { group: grp, segments, startKnot, endKnot, radius, segs };
}

function updateDynamicCurvedRope(ropeObj, pStart, pEnd, sag = 0.25, radiusScale = 1.0, vibAmp = 0, nowMs = 0, phaseOff = 0) {
  if (!ropeObj || !ropeObj.group) return;
  ropeObj.group.visible = true;
  const n = ropeObj.segs;
  const rad = ropeObj.radius * radiusScale;

  if (ropeObj.startKnot) {
    ropeObj.startKnot.position.copy(pStart);
  }
  if (ropeObj.endKnot) {
    ropeObj.endKnot.position.copy(pEnd);
  }

  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    _dynRopeTmpA.lerpVectors(pStart, pEnd, t0);
    _dynRopeTmpB.lerpVectors(pStart, pEnd, t1);
    const s0 = Math.sin(t0 * Math.PI);
    const s1 = Math.sin(t1 * Math.PI);
    _dynRopeTmpA.y -= s0 * sag;
    _dynRopeTmpB.y -= s1 * sag;
    if (vibAmp > 0.0005) {
      const v0 = Math.sin(nowMs * 0.048 + t0 * 9.0 + phaseOff) * vibAmp * s0;
      const v1 = Math.sin(nowMs * 0.048 + t1 * 9.0 + phaseOff) * vibAmp * s1;
      _dynRopeTmpA.x += v0;
      _dynRopeTmpB.x += v1;
      _dynRopeTmpA.z += v0 * 0.65;
      _dynRopeTmpB.z += v1 * 0.65;
    }
    _dynRopeMid.addVectors(_dynRopeTmpA, _dynRopeTmpB).multiplyScalar(0.5);
    _dynRopeDir.subVectors(_dynRopeTmpB, _dynRopeTmpA);
    const segLen = Math.max(0.05, _dynRopeDir.length());
    const segMesh = ropeObj.segments[i];
    segMesh.position.copy(_dynRopeMid);
    segMesh.scale.set(rad, segLen * 1.04, rad);
    segMesh.quaternion.setFromUnitVectors(_dynRopeUpAxis, _dynRopeDir.normalize());
  }
}

function _boatMatDouble(hex) {
  return (typeof matLowPolyDouble === 'function') ? matLowPolyDouble(hex) : matLowPoly(hex);
}

// 부드러운 곡선 목선 선체 · 뱃전 테두리 · 갑판 · 늑골 빌더 (계단식 단차 제거, 소프트 로우 폴리곤 타입)
function buildCurvedLowPolyBoatHull(cfg) {
  const hullGrp = new THREE.Group();
  const halfLen = cfg.halfLen;
  const maxHalfW = cfg.maxHalfW;
  const wallThick = cfg.wallThick;
  const deckY = cfg.deckY !== undefined ? cfg.deckY : 0.02;
  const keelY = cfg.keelY;
  const midGunwaleY = cfg.midGunwaleY;
  const bowGunwaleY = cfg.bowGunwaleY;
  const sternGunwaleY = cfg.sternGunwaleY;

  const getHalfW = (z) => {
    const t = THREE.MathUtils.clamp(z / halfLen, -1, 1);
    const u = Math.abs(t);
    return maxHalfW * Math.pow(Math.max(0.001, 1 - Math.pow(u, 2.35)), 0.52);
  };
  const getInnerHalfW = (z) => Math.max(0.05, getHalfW(z) - wallThick);
  const getGunwaleY = (z) => {
    const t = THREE.MathUtils.clamp(z / halfLen, -1, 1);
    const u = Math.abs(t);
    return midGunwaleY + (t < 0 ? (bowGunwaleY - midGunwaleY) : (sternGunwaleY - midGunwaleY)) * Math.pow(u, 2.15);
  };
  const getKeelY = (z) => {
    const t = THREE.MathUtils.clamp(z / halfLen, -1, 1);
    const u = Math.abs(t);
    return keelY + Math.pow(u, 2.6) * (midGunwaleY * 0.52 - keelY);
  };
  const getRailPoint = (z, side) => {
    const sgn = side < 0 ? -1 : 1;
    const rX = (zs) => sgn * ((getHalfW(zs) + getInnerHalfW(zs)) * 0.5);
    const dz = 0.25;
    const dx = rX(z + dz) - rX(z - dz);
    return {
      x: rX(z),
      y: getGunwaleY(z) + 0.10,
      z,
      yaw: Math.atan2(dx, dz * 2)
    };
  };

  const pushTri = (arr, a, b, c) => arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const pushQuad = (arr, a, b, c, d) => { pushTri(arr, a, b, c); pushTri(arr, a, c, d); };
  const makeFacetedMesh = (verts, hex, castShadow = true) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, _boatMatDouble(hex));
    if (castShadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  };

  const tStations = [-1.0, -0.92, -0.82, -0.68, -0.50, -0.28, 0.0, 0.28, 0.50, 0.68, 0.82, 0.92, 1.0];
  const rings = tStations.map(t => {
    const z = t * halfLen;
    const w = getHalfW(z);
    const iw = getInnerHalfW(z);
    const ky = getKeelY(z);
    const gy = getGunwaleY(z);
    const cy = Math.min(deckY - 0.12, ky + (gy - ky) * 0.52);
    const by = ky + (cy - ky) * 0.42;
    const inBotY = Math.max(ky + 0.16, deckY - 0.04);
    return {
      z,
      keel: [0, ky, z],
      bilgeL: [-w * 0.66, by, z],
      bilgeR: [ w * 0.66, by, z],
      chineL: [-w * 0.92, cy, z],
      chineR: [ w * 0.92, cy, z],
      gunOutL: [-w, gy, z],
      gunOutR: [ w, gy, z],
      railOutTopL: [-(w + 0.07), gy + 0.06, z],
      railOutTopR: [ (w + 0.07), gy + 0.06, z],
      railCrownL: [-(w + iw) * 0.5, gy + 0.13, z],
      railCrownR: [ (w + iw) * 0.5, gy + 0.13, z],
      railInTopL: [-(iw - 0.06), gy + 0.06, z],
      railInTopR: [ (iw - 0.06), gy + 0.06, z],
      gunInL: [-iw, gy, z],
      gunInR: [ iw, gy, z],
      inBilgeL: [-iw * 0.88, inBotY, z],
      inBilgeR: [ iw * 0.88, inBotY, z]
    };
  });

  const lowerVerts = [];
  const upperVerts = [];
  const railVerts = [];

  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    // 하부 용골·선저 외판
    pushQuad(lowerVerts, r0.chineL, r0.bilgeL, r1.bilgeL, r1.chineL);
    pushQuad(lowerVerts, r0.bilgeL, r0.keel,   r1.keel,   r1.bilgeL);
    pushQuad(lowerVerts, r0.keel,   r0.bilgeR, r1.bilgeR, r1.keel);
    pushQuad(lowerVerts, r0.bilgeR, r0.chineR, r1.chineR, r1.bilgeR);

    // 상부 외벽 + 내측 선체 벽·선창 바닥
    pushQuad(upperVerts, r0.gunOutL, r0.chineL, r1.chineL, r1.gunOutL);
    pushQuad(upperVerts, r0.chineR, r0.gunOutR, r1.gunOutR, r1.chineR);
    pushQuad(upperVerts, r0.gunInL, r0.inBilgeL, r1.inBilgeL, r1.gunInL);
    pushQuad(upperVerts, r0.inBilgeL, r0.inBilgeR, r1.inBilgeR, r1.inBilgeL);
    pushQuad(upperVerts, r0.inBilgeR, r0.gunInR, r1.gunInR, r1.inBilgeR);

    // 연속 곡선 베벨 뱃전 테두리 (Gunwale Rim)
    pushQuad(railVerts, r0.gunOutL,     r0.railOutTopL, r1.railOutTopL, r1.gunOutL);
    pushQuad(railVerts, r0.railOutTopL, r0.railCrownL,  r1.railCrownL,  r1.railOutTopL);
    pushQuad(railVerts, r0.railCrownL,  r0.railInTopL,  r1.railInTopL,  r1.railCrownL);
    pushQuad(railVerts, r0.railInTopL,  r0.gunInL,      r1.gunInL,      r1.railInTopL);

    pushQuad(railVerts, r0.gunInR,      r0.railInTopR,  r1.railInTopR,  r1.gunInR);
    pushQuad(railVerts, r0.railInTopR,  r0.railCrownR,  r1.railCrownR,  r1.railInTopR);
    pushQuad(railVerts, r0.railCrownR,  r0.railOutTopR, r1.railOutTopR, r1.railCrownR);
    pushQuad(railVerts, r0.railOutTopR, r0.gunOutR,     r1.gunOutR,     r1.railOutTopR);
  }

  // 선수(r0)·선미(rLast) 끝단 깔끔한 곡선 마감 캡
  [rings[0], rings[rings.length - 1]].forEach(rc => {
    pushQuad(lowerVerts, rc.chineL, rc.bilgeL, rc.bilgeR, rc.chineR);
    pushTri(lowerVerts,  rc.bilgeL, rc.keel,   rc.bilgeR);
    pushQuad(upperVerts, rc.gunOutL, rc.chineL, rc.chineR, rc.gunOutR);
    pushQuad(railVerts,  rc.railOutTopL, rc.railCrownL, rc.railCrownR, rc.railOutTopR);
    pushQuad(railVerts,  rc.gunOutL, rc.railOutTopL, rc.railOutTopR, rc.gunOutR);
  });

  hullGrp.add(
    makeFacetedMesh(lowerVerts, cfg.cHullTrim, true),
    makeFacetedMesh(upperVerts, cfg.cHullOuter, true),
    makeFacetedMesh(railVerts,  cfg.cHullTrim, true)
  );

  // 곡선 윤곽에 맞춘 종방향 갑판 널빤지 2톤 스트립
  const plankCount = cfg.plankCount || 7;
  const lightVerts = [];
  const darkVerts = [];
  const plankStep = (maxHalfW * 2) / plankCount;
  const pTop = deckY + 0.025;
  const pBot = deckY - 0.075;
  for (let p = 0; p < plankCount; p++) {
    const sx0 = -maxHalfW + p * plankStep + 0.03;
    const sx1 = -maxHalfW + (p + 1) * plankStep - 0.03;
    const targetVerts = (p % 2 === 0) ? lightVerts : darkVerts;
    for (let i = 1; i < rings.length - 2; i++) {
      const z0 = rings[i].z;
      const z1 = rings[i + 1].z;
      const lim0 = getInnerHalfW(z0) * 0.96;
      const lim1 = getInnerHalfW(z1) * 0.96;
      const x0L = THREE.MathUtils.clamp(sx0, -lim0, lim0);
      const x0R = THREE.MathUtils.clamp(sx1, -lim0, lim0);
      const x1L = THREE.MathUtils.clamp(sx0, -lim1, lim1);
      const x1R = THREE.MathUtils.clamp(sx1, -lim1, lim1);
      if (x0R - x0L < 0.05 || x1R - x1L < 0.05) continue;
      pushQuad(targetVerts, [x0L, pTop, z0], [x1L, pTop, z1], [x1R, pTop, z1], [x0R, pTop, z0]);
      pushQuad(targetVerts, [x0L, pBot, z0], [x1L, pBot, z1], [x1L, pTop, z1], [x0L, pTop, z0]);
      pushQuad(targetVerts, [x0R, pTop, z0], [x1R, pTop, z1], [x1R, pBot, z1], [x0R, pBot, z0]);
    }
  }
  if (lightVerts.length) hullGrp.add(makeFacetedMesh(lightVerts, cfg.cDeckLight, false));
  if (darkVerts.length)  hullGrp.add(makeFacetedMesh(darkVerts,  cfg.cDeckDark, false));

  // 내벽 곡선을 따라 세운 목재 늑골(Ribs)
  const ribTs = [-0.68, -0.46, -0.24, 0.0, 0.24, 0.46, 0.68];
  const ribT = wallThick * 0.38;
  ribTs.forEach(rt => {
    const rz = rt * halfLen;
    const iw = getInnerHalfW(rz);
    const gy = getGunwaleY(rz);
    const h = gy - deckY;
    [-1, 1].forEach(side => {
      const xBot = side * iw * 0.84;
      const xTop = side * iw * 0.94;
      const ribMesh = createLowPolyMesh(
        new THREE.BoxGeometry(ribT, h, ribT * 1.15),
        cfg.cHullTrim,
        (xBot + xTop) * 0.5,
        deckY + h * 0.48,
        rz,
        false
      );
      ribMesh.rotation.z = -side * Math.atan2(iw * 0.10, Math.max(0.2, h));
      hullGrp.add(ribMesh);
    });
  });

  return { group: hullGrp, getHalfW, getInnerHalfW, getGunwaleY, getKeelY, getRailPoint };
}

function createPivotedGalileeOar(side, oarLen, shaftCol, bladeCol) {
  const pivot = new THREE.Group();
  const shaft = createLowPolyMesh(new THREE.CylinderGeometry(0.052, 0.068, oarLen, 6), shaftCol, 0, 0, 0, false);
  shaft.rotation.z = side * (Math.PI * 0.5);
  shaft.position.x = side * (oarLen * 0.24);
  const gripWrap = createLowPolyMesh(new THREE.CylinderGeometry(0.066, 0.062, Math.max(0.54, oarLen * 0.105), 6), '#5c2d0c', -side * (oarLen * 0.205), 0, 0, false);
  gripWrap.rotation.z = side * (Math.PI * 0.5);
  const oarLock = createLowPolyMesh(new THREE.TorusGeometry(0.11, 0.032, 5, 8), '#d6b685', 0, 0, 0, false);
  oarLock.rotation.y = Math.PI * 0.5;
  const blade = createLowPolyMesh(new THREE.BoxGeometry(1.22, 0.08, 0.38), bladeCol, side * (oarLen * 0.72), 0, 0, false);
  blade.rotation.x = 0.22;

  // 노 손잡이 실제 3D 파지 앵커 (양손 IK 1:1 추적용)
  const gripInboard = new THREE.Object3D();
  gripInboard.name = 'gripInboard';
  gripInboard.position.set(-side * (oarLen * 0.236), 0, 0);
  const gripOutboard = new THREE.Object3D();
  gripOutboard.name = 'gripOutboard';
  gripOutboard.position.set(-side * (oarLen * 0.176), 0, 0);

  pivot.add(shaft, gripWrap, oarLock, blade, gripInboard, gripOutboard);
  pivot.rotation.z = -side * 0.16;
  pivot.userData = {
    side,
    oarLen,
    gripInboard,
    gripOutboard,
    gripL: side < 0 ? gripOutboard : gripInboard,
    gripR: side < 0 ? gripInboard : gripOutboard
  };
  return pivot;
}

function buildDetailedPlayableGalileeShip() {
  const ship = new THREE.Group();
  const cHullOuter = '#7c4318';
  const cHullTrim  = '#5c2d0c';
  const cDeckLight = '#c27a34';
  const cDeckDark  = '#a66224';
  const cBench     = '#8a4a18';
  const cSail      = '#fef3c7';
  const cSailBand  = '#f3dfb0';
  const cRope      = '#d6b685';

  // 1) 부드러운 곡선 목선 선체 & 곡선 베벨 뱃전 테두리 & 갑판 널빤지
  const hull = buildCurvedLowPolyBoatHull({
    halfLen: 12.6,
    maxHalfW: 4.38,
    wallThick: 0.36,
    deckY: 0.02,
    keelY: -1.32,
    midGunwaleY: 1.04,
    bowGunwaleY: 1.88,
    sternGunwaleY: 1.82,
    plankCount: 7,
    cHullOuter,
    cHullTrim,
    cDeckLight,
    cDeckDark
  });
  ship.add(hull.group);

  // 2) 곡선 이물(선수) & 고물(선미) 장식 기둥 + 회전형 방향타(rudderPivot)
  const prowPost = createLowPolyMesh(new THREE.CylinderGeometry(0.18, 0.30, 2.7, 7), cHullTrim, 0, 1.98, -12.45);
  prowPost.rotation.x = -0.34;
  const prowCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.28, 0), '#eab308', 0, 3.22, -12.92, false);

  const sternPost = createLowPolyMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.6, 7), cHullTrim, 0, 1.92, 12.45);
  sternPost.rotation.x = 0.30;

  const rudderRail = hull.getRailPoint(9.8, 1);
  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(rudderRail.x - 0.08, rudderRail.y - 0.14, rudderRail.z);
  const rudderShaft = createLowPolyMesh(new THREE.CylinderGeometry(0.10, 0.12, 4.4, 6), cHullTrim, 0.25, -0.58, 0.75, false);
  rudderShaft.rotation.set(0.45, 0, -0.22);
  const rudderBlade = createLowPolyMesh(new THREE.BoxGeometry(0.14, 1.55, 0.76), cBench, 0.60, -1.92, 1.95, false);
  rudderBlade.rotation.set(0.45, 0, -0.22);
  const rudderTiller = createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 5), cBench, -0.45, 0.35, -0.25, false);
  rudderTiller.rotation.z = Math.PI * 0.44;
  rudderPivot.add(rudderShaft, rudderBlade, rudderTiller);
  ship.add(prowPost, prowCap, sternPost, rudderPivot);

  // 3) 곡선 선내 폭에 맞춘 가로 벤치 3개 + 고물(선미) 테이퍼드 단상 & 예수님 침상
  [-6.2, -0.55, 3.2].forEach(bz => {
    const bw = Math.max(1.8, hull.getInnerHalfW(bz) * 2 - 0.14);
    ship.add(createLowPolyMesh(new THREE.BoxGeometry(bw, 0.18, 0.76), cBench, 0, 0.56, bz, false));
  });

  const sdVerts = [];
  const sdZs = [6.7, 8.0, 9.3, 10.5];
  const pushSdTri = (a, b, c) => sdVerts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const pushSdQuad = (a, b, c, d) => { pushSdTri(a, b, c); pushSdTri(a, c, d); };
  for (let si = 0; si < sdZs.length - 1; si++) {
    const z0 = sdZs[si], z1 = sdZs[si + 1];
    const w0 = hull.getInnerHalfW(z0) * 0.95;
    const w1 = hull.getInnerHalfW(z1) * 0.95;
    pushSdQuad([-w0, 0.45, z0], [-w1, 0.45, z1], [w1, 0.45, z1], [w0, 0.45, z0]);
    pushSdQuad([-w0, 0.02, z0], [-w1, 0.02, z1], [-w1, 0.45, z1], [-w0, 0.45, z0]);
    pushSdQuad([ w0, 0.45, z0], [ w1, 0.45, z1], [ w1, 0.02, z1], [ w0, 0.02, z0]);
  }
  const fw0 = hull.getInnerHalfW(sdZs[0]) * 0.95;
  pushSdQuad([-fw0, 0.02, sdZs[0]], [-fw0, 0.45, sdZs[0]], [fw0, 0.45, sdZs[0]], [fw0, 0.02, sdZs[0]]);
  const sdGeo = new THREE.BufferGeometry();
  sdGeo.setAttribute('position', new THREE.Float32BufferAttribute(sdVerts, 3));
  sdGeo.computeVertexNormals();
  const sternDeck = new THREE.Mesh(sdGeo, _boatMatDouble(cBench));
  sternDeck.castShadow = true;
  sternDeck.receiveShadow = true;

  const sternRug  = createLowPolyMesh(new THREE.BoxGeometry(3.4, 0.08, 2.4), '#991b1b', 0, 0.49, 8.5, false);
  const pillow    = createLowPolyMesh(new THREE.IcosahedronGeometry(0.44, 0), '#dc2626', 0, 0.64, 9.65, false);
  pillow.scale.set(1.45, 0.52, 0.95);
  const pillowTrim = createLowPolyMesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), '#eab308', 0, 0.62, 9.25, false);
  ship.add(sternDeck, sternRug, pillow, pillowTrim);

  // 4) 돛대 + 대각선 활대 + 활차/매듭 + 곡면 부푼 돛 + 곡선 뱃전에 밀착된 리깅
  const mast = createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.34, 10.6, 8), cHullTrim, 0, 5.2, -3.4);
  const mastStep = createLowPolyMesh(new THREE.BoxGeometry(1.1, 0.42, 1.1), cHullOuter, 0, 0.22, -3.4, false);

  const mastCapRing = createLowPolyMesh(new THREE.TorusGeometry(0.27, 0.055, 5, 10), cRope, 0, 9.88, -3.4, false);
  mastCapRing.rotation.x = Math.PI * 0.5;
  const mastPulley = createLowPolyMesh(new THREE.BoxGeometry(0.38, 0.34, 0.28), cBench, 0, 10.05, -3.28, false);
  const mastParrel = createLowPolyMesh(new THREE.TorusGeometry(0.32, 0.065, 5, 10), cRope, 0, 8.62, -3.26, false);
  mastParrel.rotation.x = Math.PI * 0.5;

  const yardSlope = 0.14;
  const yard = createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.15, 8.6, 6), cHullTrim, 0, 8.6, -3.1);
  yard.rotation.z = Math.PI / 2 - yardSlope;

  const sailPivot = new THREE.Group();
  sailPivot.position.set(0, 8.55, -3.1);
  sailPivot.rotation.z = -yardSlope;

  const sailGeo = new THREE.PlaneGeometry(7.6, 5.4, 6, 5);
  const sPos = sailGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    const u = sx / 3.8;
    const v = sy / 2.7;
    const billow = Math.cos(u * Math.PI * 0.45) * Math.cos(v * Math.PI * 0.42) * 1.12;
    sPos.setZ(i, billow);
  }
  const sailNon = sailGeo.toNonIndexed();
  sailNon.computeVertexNormals();
  const sailMesh = new THREE.Mesh(sailNon, _boatMatDouble(cSail));
  sailMesh.position.set(0, -2.7, 0.22);
  sailMesh.castShadow = true;
  const sailBand1 = createLowPolyMesh(new THREE.BoxGeometry(7.2, 0.26, 0.14), cSailBand, 0, -1.6, 1.06, false);
  const sailBand2 = createLowPolyMesh(new THREE.BoxGeometry(7.0, 0.26, 0.14), cSailBand, 0, -3.8, 0.96, false);

  for (let ti = -3; ti <= 3; ti++) {
    const tieRing = createLowPolyMesh(new THREE.TorusGeometry(0.145, 0.036, 5, 8), cRope, ti * 1.18, 0.02, 0.06, false);
    tieRing.rotation.y = Math.PI * 0.5;
    sailPivot.add(tieRing);
  }
  const clewLocalL = new THREE.Vector3(-3.72, -5.32, 0.28);
  const clewLocalR = new THREE.Vector3( 3.72, -5.32, 0.28);
  const clewRingL = createLowPolyMesh(new THREE.TorusGeometry(0.12, 0.036, 5, 8), cRope, clewLocalL.x, clewLocalL.y, clewLocalL.z, false);
  const clewRingR = createLowPolyMesh(new THREE.TorusGeometry(0.12, 0.036, 5, 8), cRope, clewLocalR.x, clewLocalR.y, clewLocalR.z, false);
  sailPivot.add(sailMesh, sailBand1, sailBand2, clewRingL, clewRingR);

  // 곡선 뱃전 좌표에 정확히 밀착된 클리트 & 리깅
  const railL22 = hull.getRailPoint(-2.2, -1);
  const railR22 = hull.getRailPoint(-2.2,  1);
  const railL12 = hull.getRailPoint( 1.2, -1);
  const railR12 = hull.getRailPoint( 1.2,  1);
  const railL56 = hull.getRailPoint( 5.6, -1);
  const railR56 = hull.getRailPoint( 5.6,  1);
  const railRNet = hull.getRailPoint(-3.2, 1);

  const riggingGrp = new THREE.Group();
  const prowLash = createLowPolyMesh(new THREE.TorusGeometry(0.24, 0.052, 5, 8), cRope, 0, 2.52, -12.64, false);
  prowLash.rotation.x = Math.PI * 0.42;
  const sternLash = createLowPolyMesh(new THREE.TorusGeometry(0.23, 0.050, 5, 8), cRope, 0, 2.38, 12.58, false);
  sternLash.rotation.x = Math.PI * 0.58;
  riggingGrp.add(
    prowLash, sternLash,
    createBoatWoodenCleat(railL22.x,  railL22.y,  railL22.z,  railL22.yaw,  cHullTrim, cRope),
    createBoatWoodenCleat(railR22.x,  railR22.y,  railR22.z,  railR22.yaw,  cHullTrim, cRope),
    createBoatWoodenCleat(railL12.x,  railL12.y,  railL12.z,  railL12.yaw,  cHullTrim, cRope),
    createBoatWoodenCleat(railR12.x,  railR12.y,  railR12.z,  railR12.yaw,  cHullTrim, cRope),
    createBoatWoodenCleat(railL56.x,  railL56.y,  railL56.z,  railL56.yaw,  cHullTrim, cRope),
    createBoatWoodenCleat(railR56.x,  railR56.y,  railR56.z,  railR56.yaw,  cHullTrim, cRope),
    createBoatWoodenCleat(railRNet.x, railRNet.y, railRNet.z, railRNet.yaw, cHullTrim, cRope)
  );

  const yardTipL = new THREE.Vector3(-4.08, 8.6 + Math.sin(yardSlope) * 4.12, -3.1);
  const yardTipR = new THREE.Vector3( 4.08, 8.6 - Math.sin(yardSlope) * 4.12, -3.1);
  const cRopeDark = '#b89664';
  riggingGrp.add(
    createCurvedRopeMesh(new THREE.Vector3(0, 9.88, -3.4), new THREE.Vector3(0, 2.52, -12.64), 0.22, 0.042, 9, cRope),
    createCurvedRopeMesh(new THREE.Vector3(0, 9.85, -3.4), new THREE.Vector3(0, 2.38,  12.58), 0.34, 0.036, 10, cRopeDark),
    createCurvedRopeMesh(new THREE.Vector3(-0.22, 9.35, -3.4), new THREE.Vector3(railL22.x, railL22.y + 0.08, railL22.z), 0.10, 0.036, 8, cRopeDark),
    createCurvedRopeMesh(new THREE.Vector3( 0.22, 9.35, -3.4), new THREE.Vector3(railR22.x, railR22.y + 0.08, railR22.z), 0.10, 0.036, 8, cRopeDark),
    createCurvedRopeMesh(new THREE.Vector3(-0.22, 9.25, -3.4), new THREE.Vector3(railL12.x, railL12.y + 0.08, railL12.z), 0.12, 0.034, 8, cRopeDark),
    createCurvedRopeMesh(new THREE.Vector3( 0.22, 9.25, -3.4), new THREE.Vector3(railR12.x, railR12.y + 0.08, railR12.z), 0.12, 0.034, 8, cRopeDark),
    createCurvedRopeMesh(new THREE.Vector3(-0.16, 10.05, -3.28), yardTipL, 0.14, 0.030, 7, cRope),
    createCurvedRopeMesh(new THREE.Vector3( 0.16, 10.05, -3.28), yardTipR, 0.14, 0.030, 7, cRope),
    createCurvedRopeMesh(yardTipL, new THREE.Vector3(railL56.x, railL56.y + 0.08, railL56.z), 0.42, 0.028, 9, cRope),
    createCurvedRopeMesh(yardTipR, new THREE.Vector3(railR56.x, railR56.y + 0.08, railR56.z), 0.42, 0.028, 9, cRope),
    createLowPolyMesh(new THREE.TorusGeometry(0.14, 0.035, 5, 8), cRope, yardTipL.x, yardTipL.y, yardTipL.z, false),
    createLowPolyMesh(new THREE.TorusGeometry(0.14, 0.035, 5, 8), cRope, yardTipR.x, yardTipR.y, yardTipR.z, false)
  );

  const sailSheetMat = matLowPoly(cRope);
  const sailSheetL = createDynamicCurvedRope(6, 0.028, sailSheetMat, false);
  const sailSheetR = createDynamicCurvedRope(6, 0.028, sailSheetMat, false);
  riggingGrp.add(sailSheetL.group, sailSheetR.group);
  const sailSheets = [
    { rope: sailSheetL, clewLocal: clewLocalL, cleatLocal: new THREE.Vector3(railL12.x, railL12.y + 0.08, railL12.z) },
    { rope: sailSheetR, clewLocal: clewLocalR, cleatLocal: new THREE.Vector3(railR12.x, railR12.y + 0.08, railR12.z) }
  ];
  const syncShipSailSheets = () => {
    sailPivot.updateMatrix();
    const tmpClew = new THREE.Vector3();
    for (let si = 0; si < sailSheets.length; si++) {
      const sh = sailSheets[si];
      tmpClew.copy(sh.clewLocal).applyMatrix4(sailPivot.matrix);
      updateDynamicCurvedRope(sh.rope, tmpClew, sh.cleatLocal, 0.28, 1.0, 0, 0, si);
    }
  };
  syncShipSailSheets();

  // 피벗형 주노 1쌍 (곡선 뱃전 위 x ≈ ±4.19, z = +0.80 거치 → 안쪽 손잡이 x ≈ ±2.82, y ≈ 1.38)
  const oarPivots = { left: [], right: [] };
  [-1, 1].forEach(side => {
    const op = createPivotedGalileeOar(side, 6.4, '#a16207', '#c27a34');
    const oarRail = hull.getRailPoint(0.80, side);
    op.position.set(oarRail.x, oarRail.y + 0.02, oarRail.z);
    ship.add(op);
    if (side < 0) oarPivots.left.push({ pivot: op, phase: 0 });
    else oarPivots.right.push({ pivot: op, phase: 0.18 });
  });

  const netCoil = createLowPolyMesh(new THREE.CylinderGeometry(0.75, 0.92, 0.45, 8), '#d6c6a5', -2.3, 0.25, -5.2, false);
  const catchBasketGrp = new THREE.Group();
  catchBasketGrp.position.set(-2.4, 0.05, 4.4);
  catchBasketGrp.add(
    createLowPolyMesh(new THREE.CylinderGeometry(0.82, 0.64, 0.72, 9), '#a16207', 0, 0.36, 0),
    createLowPolyMesh(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 9), '#78350f', 0, 0.72, 0, false)
  );

  const fishPileGroup = new THREE.Group();
  fishPileGroup.position.set(0, 0.06, 0.2);
  fishPileGroup.userData.shipHull = hull;
  fishPileGroup.userData.zOffset = 0.2;
  fishPileGroup.visible = false;

  const lanternRail = hull.getRailPoint(10.6, -1);
  const lanternPole = createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 5), cHullTrim, lanternRail.x, lanternRail.y + 0.85, lanternRail.z, false);
  const lanternLampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
  const lanternLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lanternLampMat);
  lanternLamp.position.set(lanternRail.x, lanternRail.y + 1.98, lanternRail.z);
  const sternGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending
  });
  const sternGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), sternGlowMat);
  sternGlow.position.set(lanternRail.x, lanternRail.y + 1.98, lanternRail.z);
  sternGlow.visible = false;

  ship.add(
    mast, mastStep, mastCapRing, mastPulley, mastParrel, yard, sailPivot, riggingGrp,
    netCoil, catchBasketGrp, fishPileGroup, lanternPole, lanternLamp, sternGlow
  );
  return { ship, hull, sailPivot, syncShipSailSheets, catchBasketGrp, sternGlow, sternGlowMat, lanternLampMat, oarPivots, rudderPivot, fishPileGroup };
}

// 야고보·요한의 동업자 어선 (부드러운 곡선 소프트 로우폴리 선체)
function buildPartnerGalileeBoat(includeCrew = true) {
  const boat = new THREE.Group();
  const cHullOuter = '#8a4f22';
  const cHullTrim  = '#623310';
  const cDeckLight = '#cc8a43';
  const cDeckDark  = '#b06d2a';
  const cBench     = '#92521d';

  const hull = buildCurvedLowPolyBoatHull({
    halfLen: 9.2,
    maxHalfW: 3.22,
    wallThick: 0.28,
    deckY: 0.02,
    keelY: -1.04,
    midGunwaleY: 0.96,
    bowGunwaleY: 1.60,
    sternGunwaleY: 1.54,
    plankCount: 5,
    cHullOuter,
    cHullTrim,
    cDeckLight,
    cDeckDark
  });
  boat.add(hull.group);

  // 곡선 선수/선미 기둥
  const prowPost = createLowPolyMesh(new THREE.CylinderGeometry(0.14, 0.24, 2.2, 7), cHullTrim, 0, 1.62, -9.05);
  prowPost.rotation.x = -0.32;
  const sternPost = createLowPolyMesh(new THREE.CylinderGeometry(0.14, 0.22, 2.1, 7), cHullTrim, 0, 1.56, 9.05);
  sternPost.rotation.x = 0.28;

  // 접힌 돛과 마스트 + 곡선 뱃전 클리트·스테이
  const cRope = '#d6b685';
  const mast = createLowPolyMesh(new THREE.CylinderGeometry(0.16, 0.24, 6.2, 7), cHullTrim, 0, 3.0, -2.5);
  const furledSail = createLowPolyMesh(new THREE.CylinderGeometry(0.26, 0.28, 4.8, 7), '#f5e7c6', 0, 5.1, -2.3, false);
  furledSail.rotation.z = Math.PI * 0.5 - 0.08;
  const pRigGrp = new THREE.Group();
  [-1.7, -0.6, 0.6, 1.7].forEach(fx => {
    const fWrap = createLowPolyMesh(new THREE.TorusGeometry(0.28, 0.036, 5, 8), cRope, fx, 5.1 - fx * 0.08, -2.3, false);
    fWrap.rotation.y = Math.PI * 0.5;
    pRigGrp.add(fWrap);
  });
  const pRailL26 = hull.getRailPoint(-2.6, -1);
  const pRailL18 = hull.getRailPoint( 1.8, -1);
  const pRailR15 = hull.getRailPoint(-1.5,  1);
  pRigGrp.add(
    createBoatWoodenCleat(pRailL26.x, pRailL26.y, pRailL26.z, pRailL26.yaw, cHullTrim, cRope),
    createBoatWoodenCleat(pRailL18.x, pRailL18.y, pRailL18.z, pRailL18.yaw, cHullTrim, cRope),
    createBoatWoodenCleat(pRailR15.x, pRailR15.y, pRailR15.z, pRailR15.yaw, cHullTrim, cRope),
    createCurvedRopeMesh(new THREE.Vector3(0, 5.85, -2.5), new THREE.Vector3(0, 2.02, -9.15), 0.16, 0.030, 7, cRope),
    createCurvedRopeMesh(new THREE.Vector3(-0.14, 5.65, -2.5), new THREE.Vector3(pRailL26.x, pRailL26.y + 0.07, pRailL26.z), 0.09, 0.026, 6, '#b89664'),
    createCurvedRopeMesh(new THREE.Vector3( 0.14, 5.65, -2.5), new THREE.Vector3(pRailR15.x, pRailR15.y + 0.07, pRailR15.z), 0.09, 0.026, 6, '#b89664')
  );
  boat.add(pRigGrp);

  // 곡선 내벽에 맞춘 가로 벤치 & 그물
  [-4.2, 3.6].forEach(bz => {
    const bw = Math.max(1.4, hull.getInnerHalfW(bz) * 2 - 0.12);
    boat.add(createLowPolyMesh(new THREE.BoxGeometry(bw, 0.16, 0.62), cBench, 0, 0.48, bz, false));
  });
  const netCoil = createLowPolyMesh(new THREE.CylinderGeometry(0.58, 0.72, 0.38, 8), '#d6c6a5', 1.4, 0.22, 4.6, false);

  // 피벗형 방향타 + 곡선 뱃전 위 노 4자루
  const pRudderRail = hull.getRailPoint(7.2, 1);
  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(pRudderRail.x - 0.05, pRudderRail.y - 0.14, pRudderRail.z);
  const rShaft = createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.10, 3.4, 5), cHullTrim, 0.2, -0.45, 0.55, false);
  rShaft.rotation.set(0.45, 0, -0.22);
  const rBlade = createLowPolyMesh(new THREE.BoxGeometry(0.12, 1.2, 0.58), cBench, 0.45, -1.5, 1.45, false);
  rBlade.rotation.set(0.45, 0, -0.22);
  rudderPivot.add(rShaft, rBlade);

  const oarPivots = { left: [], right: [] };
  [-1, 1].forEach(side => {
    [-1.2, 2.2].forEach((oz, oi) => {
      const op = createPivotedGalileeOar(side, 4.6, '#a16207', '#cc8a43');
      const oRail = hull.getRailPoint(oz, side);
      op.position.set(oRail.x, oRail.y + 0.02, oRail.z);
      boat.add(op);
      if (side < 0) oarPivots.left.push({ pivot: op, phase: oi * 0.65 + 0.4 });
      else oarPivots.right.push({ pivot: op, phase: oi * 0.65 + 0.4 });
    });
  });

  const fishPileGroup = new THREE.Group();
  fishPileGroup.position.set(0, 0.05, 0.3);
  fishPileGroup.userData.shipHull = hull;
  fishPileGroup.userData.zOffset = 0.3;
  fishPileGroup.visible = false;

  boat.add(prowPost, sternPost, mast, furledSail, netCoil, rudderPivot, fishPileGroup);

  let jamesMesh = null;
  let johnMesh = null;
  if (includeCrew) {
    jamesMesh = createLowPolyPersonMesh('james', 1);
    jamesMesh.position.set(-2.06, 0.06, -1.46);
    jamesMesh.rotation.y = 0;
    johnMesh = createLowPolyPersonMesh('john', 2);
    johnMesh.position.set(-2.04, 0.06, 1.94);
    johnMesh.rotation.y = 0;
    boat.add(jamesMesh, johnMesh);
  }

  return { boat, hull, oarPivots, rudderPivot, fishPileGroup, jamesMesh, johnMesh };
}

function animateGalileeBoatOars(oarPivots, rudderPivot, now, dt, leftEffort, rightEffort, steerVal) {
  if (rudderPivot) {
    rudderPivot.rotation.y = THREE.MathUtils.lerp(rudderPivot.rotation.y, (steerVal || 0) * 0.52, Math.min(1, dt * 7.0));
  }
  const res = { leftPhase: 0, rightPhase: 0 };
  if (!oarPivots) return res;
  const t = now * 0.0052;
  const applySide = (arr, side, eff) => {
    const absEff = Math.min(1.2, Math.abs(eff));
    const dir = eff >= 0 ? 1 : -1;
    let firstPhase = 0;
    for (let i = 0; i < arr.length; i++) {
      const o = arr[i];
      if (!o || !o.pivot) continue;
      if (absEff > 0.06) {
        const cyc = t * (0.9 + absEff * 0.65) * dir + o.phase;
        if (i === 0) firstPhase = cyc;
        // 전진 추진 시 물갈퀴가 물속(-Y)에서 선미(+Z)로 쓸고 공중(+Y)에서 선수(-Z)로 복귀
        const sweepY = -side * Math.sin(cyc) * 0.18 * Math.min(1.05, absEff);
        const dipZ   = -side * (0.16 + Math.cos(cyc) * 0.12 * Math.min(1.05, absEff));
        o.pivot.rotation.y = THREE.MathUtils.lerp(o.pivot.rotation.y, sweepY, Math.min(1, dt * 10));
        o.pivot.rotation.z = THREE.MathUtils.lerp(o.pivot.rotation.z, dipZ, Math.min(1, dt * 10));
      } else {
        o.pivot.rotation.y = THREE.MathUtils.lerp(o.pivot.rotation.y, 0, Math.min(1, dt * 5));
        o.pivot.rotation.z = THREE.MathUtils.lerp(o.pivot.rotation.z, -side * 0.16, Math.min(1, dt * 5));
      }
    }
    return firstPhase;
  };
  res.leftPhase = applySide(oarPivots.left, -1, leftEffort);
  res.rightPhase = applySide(oarPivots.right, 1, rightEffort);
  return res;
}

// =========================================================================
// [노 젓기 2-Bone Arm IK] 캐릭터 손바닥(gripPoint)을 노 손잡이 3D 좌표에 1:1 고정
// =========================================================================
const _ikTmpTargetLoc = new THREE.Vector3();
const _ikTmpDiff      = new THREE.Vector3();
const _ikTmpU         = new THREE.Vector3();
const _ikTmpPole      = new THREE.Vector3();
const _ikTmpW         = new THREE.Vector3();
const _ikTmpElbow     = new THREE.Vector3();
const _ikTmpE1        = new THREE.Vector3();
const _ikTmpE2        = new THREE.Vector3();
const _ikTmpYArm      = new THREE.Vector3();
const _ikTmpZArm      = new THREE.Vector3();
const _ikTmpXArm      = new THREE.Vector3();
const _ikTmpMat4      = new THREE.Matrix4();
const _ikTmpGripLW    = new THREE.Vector3();
const _ikTmpGripRW    = new THREE.Vector3();
const _ikTmpMidLoc    = new THREE.Vector3();

function solveSingleArmTwoBoneIK(armGrp, isLeft, targetWorldPos) {
  if (!armGrp || !armGrp.parent || !targetWorldPos) return false;
  const upperPivot = (armGrp.children[0] && armGrp.children[0].isGroup) ? armGrp.children[0] : null;
  const elbowPivot = armGrp.getObjectByName('elbowPivot');
  if (!elbowPivot) return false;
  const wristPivot = elbowPivot.getObjectByName('wristPivot');

  if (!armGrp.userData) armGrp.userData = {};
  if (!armGrp.userData._ikBaseZ) {
    armGrp.userData._ikBaseZ = {
      upperZ: upperPivot ? upperPivot.rotation.z : 0,
      elbowZ: elbowPivot.rotation.z
    };
  }
  armGrp.userData._ikActive = true;
  if (upperPivot) upperPivot.rotation.z = 0;
  elbowPivot.rotation.z = 0;
  if (wristPivot) wristPivot.rotation.set(0, 0, 0);

  const L1 = Math.max(0.14, Math.abs(elbowPivot.position.y));
  const gripObj = elbowPivot.getObjectByName('gripPoint');
  let gripY = -0.33;
  let gripZ = 0.014;
  if (gripObj) {
    gripY = 0;
    gripZ = 0;
    let cur = gripObj;
    while (cur && cur !== elbowPivot) {
      gripY += cur.position ? cur.position.y : 0;
      gripZ += cur.position ? cur.position.z : 0;
      cur = cur.parent;
    }
  }
  const L2 = Math.max(0.16, Math.hypot(gripY, gripZ));
  const gripZAngle = Math.atan2(gripZ, Math.max(0.05, -gripY));

  armGrp.parent.updateMatrixWorld(true);
  _ikTmpTargetLoc.copy(targetWorldPos);
  armGrp.parent.worldToLocal(_ikTmpTargetLoc);

  _ikTmpDiff.subVectors(_ikTmpTargetLoc, armGrp.position);
  const rawDist = _ikTmpDiff.length();
  if (rawDist < 1e-5) return false;
  const minDist = Math.abs(L1 - L2) + 0.01;
  const maxDist = L1 + L2 - 0.002;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

  const cosA = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const alpha = Math.acos(cosA);
  const cosB = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
  const elbowBend = Math.PI - Math.acos(cosB);

  _ikTmpU.copy(_ikTmpDiff).multiplyScalar(1 / rawDist);
  // 자연스러운 팔꿈치 바깥·아래·뒤쪽 극벡터(Pole)
  _ikTmpPole.set(isLeft ? -0.36 : 0.36, -0.82, -0.44).normalize();
  _ikTmpW.copy(_ikTmpPole).addScaledVector(_ikTmpU, -_ikTmpPole.dot(_ikTmpU));
  if (_ikTmpW.lengthSq() < 1e-5) {
    _ikTmpW.set(isLeft ? -0.4 : 0.4, -0.9, 0).addScaledVector(_ikTmpU, -(_ikTmpPole.y * _ikTmpU.y));
  }
  _ikTmpW.normalize();

  _ikTmpElbow.copy(armGrp.position)
    .addScaledVector(_ikTmpU, L1 * Math.cos(alpha))
    .addScaledVector(_ikTmpW, L1 * Math.sin(alpha));

  _ikTmpE1.subVectors(_ikTmpElbow, armGrp.position).normalize();
  _ikTmpE2.subVectors(_ikTmpTargetLoc, _ikTmpElbow).normalize();

  _ikTmpYArm.copy(_ikTmpE1).negate();
  _ikTmpZArm.copy(_ikTmpE2).addScaledVector(_ikTmpE1, -_ikTmpE2.dot(_ikTmpE1));
  if (_ikTmpZArm.lengthSq() < 1e-6) {
    _ikTmpZArm.copy(_ikTmpW).negate();
  }
  _ikTmpZArm.normalize();
  _ikTmpXArm.crossVectors(_ikTmpYArm, _ikTmpZArm).normalize();
  _ikTmpZArm.crossVectors(_ikTmpXArm, _ikTmpYArm).normalize();

  _ikTmpMat4.makeBasis(_ikTmpXArm, _ikTmpYArm, _ikTmpZArm);
  armGrp.quaternion.setFromRotationMatrix(_ikTmpMat4);
  elbowPivot.rotation.set(-(elbowBend - gripZAngle), 0, 0);
  armGrp.updateMatrixWorld(true);
  return true;
}

function applyRowingOarHandIK(actorRoot, limbs, oarPivot, isPlayer, shipRoot) {
  if (!actorRoot || !limbs || !limbs.lArm || !limbs.rArm || !oarPivot || !oarPivot.userData) return;
  const gL = oarPivot.userData.gripL;
  const gR = oarPivot.userData.gripR;
  if (!gL || !gR) return;

  // 노 젓기 중에는 NPC가 원거리 LOD 실루엣으로 전환되어 팔 관절이 멈추지 않도록 고해상도 레벨 유지
  if (actorRoot.isLOD && Array.isArray(actorRoot.levels) && actorRoot.levels.length > 1) {
    if (actorRoot.userData._origLodDist === undefined) {
      actorRoot.userData._origLodDist = actorRoot.levels[1].distance;
    }
    actorRoot.levels[1].distance = 120;
    actorRoot.levels[0].object.visible = true;
    actorRoot.levels[1].object.visible = false;
  }

  oarPivot.updateMatrixWorld(true);
  gL.getWorldPosition(_ikTmpGripLW);
  gR.getWorldPosition(_ikTmpGripRW);

  if (shipRoot) {
    shipRoot.updateMatrixWorld(true);
    _ikTmpMidLoc.addVectors(_ikTmpGripLW, _ikTmpGripRW).multiplyScalar(0.5);
    shipRoot.worldToLocal(_ikTmpMidLoc);
    const actorLoc = shipRoot.worldToLocal(actorRoot.getWorldPosition(new THREE.Vector3()));
    const pitch = THREE.MathUtils.clamp((_ikTmpMidLoc.z - actorLoc.z - 0.34) * 0.62, -0.26, 0.34);
    if (isPlayer) {
      actorRoot.rotation.order = 'YXZ';
      actorRoot.rotation.x = pitch;
    } else if (actorRoot.userData && actorRoot.userData.bodyRoot) {
      actorRoot.userData.bodyRoot.rotation.x = pitch;
    }
  }

  if (actorRoot.userData && actorRoot.userData.torsoPivot) {
    actorRoot.userData.torsoPivot.rotation.set(0, 0, 0);
    actorRoot.userData.torsoPivot.position.y = 0.96;
  }

  actorRoot.updateMatrixWorld(true);
  solveSingleArmTwoBoneIK(limbs.lArm, true, _ikTmpGripLW);
  solveSingleArmTwoBoneIK(limbs.rArm, false, _ikTmpGripRW);
}

function resetActorRowingArmIK(actorRoot, limbs, isPlayer = false) {
  if (actorRoot && actorRoot.isLOD && actorRoot.userData && actorRoot.userData._origLodDist !== undefined) {
    if (Array.isArray(actorRoot.levels) && actorRoot.levels.length > 1) {
      actorRoot.levels[1].distance = actorRoot.userData._origLodDist;
    }
    delete actorRoot.userData._origLodDist;
  }
  if (isPlayer && actorRoot) {
    actorRoot.rotation.x = 0;
  } else if (actorRoot && actorRoot.userData && actorRoot.userData.bodyRoot) {
    actorRoot.userData.bodyRoot.rotation.x = 0;
  }
  if (actorRoot && actorRoot.userData && actorRoot.userData.torsoPivot) {
    actorRoot.userData.torsoPivot.rotation.set(0, 0, 0);
  }
  if (!limbs) return;
  [limbs.lArm, limbs.rArm].forEach(armGrp => {
    if (!armGrp) return;
    if (armGrp.userData && armGrp.userData._ikBaseZ) {
      const upperPivot = (armGrp.children[0] && armGrp.children[0].isGroup) ? armGrp.children[0] : null;
      const elbowPivot = armGrp.getObjectByName('elbowPivot');
      const wristPivot = elbowPivot ? elbowPivot.getObjectByName('wristPivot') : null;
      if (upperPivot) upperPivot.rotation.z = armGrp.userData._ikBaseZ.upperZ;
      if (elbowPivot) {
        elbowPivot.rotation.z = armGrp.userData._ikBaseZ.elbowZ;
        elbowPivot.rotation.x = 0;
      }
      if (wristPivot) wristPivot.rotation.set(0, 0, 0);
      armGrp.userData._ikActive = false;
    }
    armGrp.rotation.set(0, 0, 0);
  });
}

// 공통 갈릴리 바다 & 곡선 동쪽 해안 배경 생성기 (주간 & 야간 스테이지 1 공용)
function buildSharedGalileeSeaAndCoast(isNightStorm) {
  const seaFloor = (typeof createIrregularLowPolyWaterMesh === 'function')
    ? createIrregularLowPolyWaterMesh(840, 840, 64, 64, 17, { shoreRightEdgeX: 128, shallowBandW: 64, opacity: 0.86, isStorm: Boolean(isNightStorm) })
    : (() => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(840, 840, 48, 48), new THREE.MeshPhongMaterial({ color: 0x0284c7, flatShading: true, shininess: 0, specular: 0x000000 }));
        m.rotation.x = -Math.PI / 2;
        return m;
      })();
  seaFloor.position.set(-100, -1.15, 0);
  seaFloor.receiveShadow = true;
  seaFloor.renderOrder = -10;
  worldGroup.add(seaFloor);

  const shoreCenterX = 196;
  const s1ShoreHeight = (lx, lz) => getGalileeStage1CoastHeight(lx + shoreCenterX, lz);
  const cS1Sand   = new THREE.Color('#ebd8ae');
  const cS1Bank   = new THREE.Color('#cfa572');
  const cS1Meadow = new THREE.Color('#b6b968');
  const cS1Ochre  = new THREE.Color('#d8b674');
  const cS1Pasture = new THREE.Color('#8eb054');
  const shoreMesh = (typeof createCrispLowPolyFacetedTerrain === 'function')
    ? createCrispLowPolyFacetedTerrain(380, 840, 52, 76, s1ShoreHeight, (mx, my, mz, slopeFlat, hash2, outCol) => {
        const wx = mx + shoreCenterX;
        const dShore = wx - getGalileeStage1ShoreX(mz);
        const onPierRoad = (wx >= 25.0 && wx <= 48.0 && Math.abs(mz) < 3.4);
        if (dShore < 4.5) outCol.copy(cS1Sand);
        else if (dShore < 7.2 && !onPierRoad) outCol.copy(cS1Bank);
        else if (onPierRoad) outCol.copy(cS1Ochre);
        else if (dShore > 54.0) {
          const patch = hash2(Math.floor(mx * 0.12), Math.floor(mz * 0.12));
          outCol.copy(cS1Pasture).lerp(cS1Meadow, 0.25 + patch * 0.45);
        } else {
          const patch = hash2(Math.floor(mx * 0.14), Math.floor(mz * 0.14));
          outCol.copy(cS1Meadow).lerp(cS1Ochre, 0.28 + patch * 0.52);
        }
      }, 0.85)
    : new THREE.Mesh(new THREE.PlaneGeometry(380, 840, 40, 58), new THREE.MeshPhongMaterial({ color: '#9ec164', flatShading: true, shininess: 0, specular: 0x000000 }));
  shoreMesh.position.set(shoreCenterX, 0, 0);
  worldGroup.add(shoreMesh);

  const s1CoastGrp = new THREE.Group();
  for (let cz = -132; cz <= 132; cz += 6.0) {
    if (Math.abs(cz) < 4.2) continue;
    const ci = Math.round((cz + 132) / 6.0);
    const rx = getGalileeStage1ShoreX(cz) + 0.5 + (ci % 3) * 1.4;
    const ry = getGalileeStage1CoastHeight(rx, cz);
    const stMesh = createLowPolyMesh(new THREE.DodecahedronGeometry(0.55 + (ci % 3) * 0.22, 0), ci % 2 === 0 ? '#cbd5e1' : '#a8a29e', rx, ry + 0.18, cz, false);
    stMesh.scale.set(1.3, 0.58, 1.1);
    s1CoastGrp.add(stMesh);
    if (typeof createShorelineCattailCluster === 'function' && ci % 2 === 0) {
      const cat = createShorelineCattailCluster(0.95 + (ci % 3) * 0.12);
      cat.position.set(rx + 2.4, getGalileeStage1CoastHeight(rx + 2.4, cz), cz + 0.8);
      s1CoastGrp.add(cat);
    }
  }
  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(s1CoastGrp, { registerWall: false, castShadow: false });
  }
  worldGroup.add(s1CoastGrp);

  const s1Pier = (typeof createOrganicGalileePierGroup === 'function')
    ? createOrganicGalileePierGroup(12.8, 3.8, 73)
    : createLowPolyMesh(new THREE.BoxGeometry(12.5, 0.35, 3.8), '#92400e', 0, 0.25, 0);
  s1Pier.position.set(22, 0.0, 0);
  worldGroup.add(s1Pier);

  // 오픈월드 갈릴리 항구 마을 & 다층 건물·돌담·수림대 차폐 벨트 (비현실적 산 제거, 나무·건물로 가장자리 자연 차폐!)
  const coastStartIdx = worldGroup.children.length;
  const coastHouses = [
    // 중앙 1열 해안 마을 라인 (선착장 진입로 z ∈ [-6, +6] 비워두고 좌·우 형성)
    { x: 38, z: -42, v: 0, yaw: -1.48, sc: 0.96, m: 'plaster' },
    { x: 39, z: -29, v: 1, yaw: -1.57, sc: 0.98, m: 'stonebrick' },
    { x: 38, z: -16, v: 3, yaw: -1.52, sc: 0.96, m: 'stonebrick' },
    { x: 39, z:  12, v: 0, yaw: -1.62, sc: 0.96, m: 'plaster' },
    { x: 40, z:  25, v: 2, yaw: -1.55, sc: 0.95, m: 'stonebrick' },
    { x: 39, z:  38, v: 4, yaw: -1.45, sc: 0.95, m: 'plaster' },
    // 중앙 2열 엇갈림 마을 라인
    { x: 55, z: -36, v: 2, yaw: -1.57, sc: 1.00, m: 'stonebrick' },
    { x: 54, z: -22, v: 1, yaw: -1.52, sc: 1.02, m: 'plaster' },
    { x: 56, z:  -8, v: 3, yaw: -1.60, sc: 1.00, m: 'stonebrick' },
    { x: 55, z:   6, v: 2, yaw: -1.55, sc: 0.98, m: 'stonebrick' },
    { x: 56, z:  20, v: 1, yaw: -1.58, sc: 1.02, m: 'plaster' },
    { x: 57, z:  35, v: 0, yaw: -1.50, sc: 0.98, m: 'stonebrick' },
    // 중앙 3열 후면 지붕 실루엣 라인 (수평선 건물 차폐)
    { x: 74, z: -44, v: 3, yaw: -1.50, sc: 1.08, m: 'stonebrick' },
    { x: 73, z: -28, v: 4, yaw: -1.62, sc: 1.12, m: 'plaster' },
    { x: 75, z: -12, v: 1, yaw: -1.54, sc: 1.06, m: 'stonebrick' },
    { x: 74, z:   3, v: 3, yaw: -1.58, sc: 1.10, m: 'plaster' },
    { x: 75, z:  18, v: 2, yaw: -1.48, sc: 1.08, m: 'stonebrick' },
    { x: 74, z:  34, v: 4, yaw: -1.56, sc: 1.12, m: 'plaster' }
  ];
  // 북쪽(-Z)·남쪽(+Z) 완만한 곡선 해안선을 따라 2중으로 촘촘히 이어지는 외곽 어촌 가옥 30채 추가
  [
    // 북쪽 1열
    { z: -54,  dx: 20, v: 2, yawOff:  0.14, sc: 0.98, m: 'stonebrick' },
    { z: -68,  dx: 22, v: 0, yawOff:  0.20, sc: 0.98, m: 'plaster' },
    { z: -83,  dx: 23, v: 3, yawOff:  0.24, sc: 1.02, m: 'stonebrick' },
    { z: -99,  dx: 24, v: 1, yawOff:  0.28, sc: 1.00, m: 'plaster' },
    { z: -116, dx: 25, v: 4, yawOff:  0.32, sc: 1.04, m: 'stonebrick' },
    { z: -134, dx: 25, v: 0, yawOff:  0.36, sc: 1.02, m: 'plaster' },
    { z: -153, dx: 26, v: 2, yawOff:  0.40, sc: 1.05, m: 'stonebrick' },
    { z: -172, dx: 27, v: 3, yawOff:  0.44, sc: 1.04, m: 'plaster' },
    // 북쪽 2열 (1열 사이 틈새 차폐)
    { z: -61,  dx: 42, v: 1, yawOff:  0.16, sc: 1.06, m: 'stonebrick' },
    { z: -78,  dx: 45, v: 4, yawOff:  0.22, sc: 1.08, m: 'plaster' },
    { z: -96,  dx: 46, v: 2, yawOff:  0.26, sc: 1.10, m: 'stonebrick' },
    { z: -115, dx: 48, v: 3, yawOff:  0.30, sc: 1.08, m: 'plaster' },
    { z: -136, dx: 49, v: 1, yawOff:  0.34, sc: 1.12, m: 'stonebrick' },
    { z: -158, dx: 50, v: 0, yawOff:  0.38, sc: 1.10, m: 'plaster' },
    { z: -180, dx: 52, v: 2, yawOff:  0.42, sc: 1.08, m: 'stonebrick' },
    // 남쪽 1열
    { z:  54,  dx: 21, v: 1, yawOff: -0.14, sc: 0.98, m: 'plaster' },
    { z:  68,  dx: 22, v: 3, yawOff: -0.20, sc: 1.00, m: 'stonebrick' },
    { z:  83,  dx: 24, v: 0, yawOff: -0.24, sc: 0.98, m: 'plaster' },
    { z:  99,  dx: 25, v: 2, yawOff: -0.28, sc: 1.02, m: 'stonebrick' },
    { z:  116, dx: 25, v: 4, yawOff: -0.32, sc: 1.00, m: 'plaster' },
    { z:  134, dx: 26, v: 1, yawOff: -0.36, sc: 1.04, m: 'stonebrick' },
    { z:  153, dx: 26, v: 3, yawOff: -0.40, sc: 1.02, m: 'plaster' },
    { z:  172, dx: 27, v: 0, yawOff: -0.44, sc: 1.05, m: 'stonebrick' },
    // 남쪽 2열 (1열 사이 틈새 차폐)
    { z:  61,  dx: 42, v: 3, yawOff: -0.16, sc: 1.06, m: 'stonebrick' },
    { z:  78,  dx: 45, v: 0, yawOff: -0.22, sc: 1.08, m: 'plaster' },
    { z:  96,  dx: 46, v: 4, yawOff: -0.26, sc: 1.10, m: 'stonebrick' },
    { z:  115, dx: 48, v: 2, yawOff: -0.30, sc: 1.08, m: 'plaster' },
    { z:  136, dx: 49, v: 3, yawOff: -0.34, sc: 1.12, m: 'stonebrick' },
    { z:  158, dx: 50, v: 1, yawOff: -0.38, sc: 1.10, m: 'plaster' },
    { z:  180, dx: 52, v: 4, yawOff: -0.42, sc: 1.08, m: 'stonebrick' }
  ].forEach(fh => {
    const sx = getGalileeStage1ShoreX(fh.z);
    coastHouses.push({ x: sx + fh.dx, z: fh.z, v: fh.v, yaw: -Math.PI * 0.5 + fh.yawOff, sc: fh.sc, m: fh.m });
  });
  coastHouses.forEach(h => {
    addJudeanRoadsideBuilding(h.x, h.z, h.v, h.yaw, h.sc, false, h.m);
  });

  if (typeof createStandaloneMarketStall === 'function') {
    createStandaloneMarketStall(32.5, -8.2, -Math.PI * 0.45, 0, true, 401);
    createStandaloneMarketStall(32.8,  7.8, -Math.PI * 0.55, 2, true, 417);
  }
  if (typeof createOrganicStreetPropCluster === 'function') {
    createOrganicStreetPropCluster(31.5, -4.4,  0.3, 41);
    createOrganicStreetPropCluster(31.8,  4.4, -0.4, 52);
    createOrganicStreetPropCluster(45.5, -19.0, 0.2, 63);
    createOrganicStreetPropCluster(46.0,  15.5,-0.2, 74);
  }
  if (typeof createLowPolyWoodenCart === 'function') {
    createLowPolyWoodenCart(45.5, -2.5, 0.15);
  }

  // 야자수(28) · 올리브(56) · 측백(64) · 캐노피(32) — 산 대신 풍성한 다층 수림대로 해안·후면 가장자리 완벽 차폐!
  const allPalms = [
    [29, -38, 1.12], [30, -23, 1.15], [29, -11, 1.10], [31, 10, 1.12],
    [30,  22, 1.08], [31,  34, 1.14], [47, -30, 1.08], [48, 28, 1.06]
  ];
  [-202, -184, -166, -148, -130, -112, -94, -76, -58, -46, 46, 58, 76, 94, 112, 130, 148, 166, 184, 202].forEach((pz, pi) => {
    allPalms.push([getGalileeStage1ShoreX(pz) + 10.5 + (pi % 3) * 2.5, pz, 1.08 + (pi % 3) * 0.09]);
  });
  allPalms.forEach(([px, pz, sc]) => addLowPolyPalmTree(px, pz, sc, false));

  const allOlives = [
    [35, -48, 1.10], [46, -40, 1.14], [47, -23, 1.08], [46, -10, 1.12],
    [47,   5, 1.10], [48,  19, 1.14], [46,  33, 1.08], [36,  46, 1.12],
    [64, -30, 1.20], [66, -14, 1.18], [65,   2, 1.18], [66,  24, 1.20]
  ];
  for (let oi = 0; oi < 44; oi++) {
    const oz = (oi < 22) ? (-48 - oi * 8.2) : (48 + (oi - 22) * 8.2);
    const ox = getGalileeStage1ShoreX(oz) + 26 + (oi % 4) * 14;
    allOlives.push([ox, oz, 1.10 + (oi % 3) * 0.14]);
  }
  allOlives.forEach(([ox, oz, sc]) => {
    if (typeof addLowPolyOliveTree === 'function') addLowPolyOliveTree(ox, oz, sc, false);
  });

  const allCypresses = [
    [52, -46, 1.18], [64, -44, 1.28], [69, -22, 1.24], [71, -4, 1.30],
    [70,  14, 1.24], [68,  34, 1.26], [54,  46, 1.18], [74, -36, 1.32]
  ];
  // 2열·3열 후면 고밀도 측백 방풍 수림대 (z ∈ [-236, +236] 전체 스카이라인 차폐)
  for (let cyi = 0; cyi < 34; cyi++) {
    const cz = -236 + cyi * 14.3;
    const cx = getGalileeStage1ShoreX(cz) + 60 + (cyi % 3) * 14;
    allCypresses.push([cx, cz, 1.24 + (cyi % 4) * 0.12]);
  }
  for (let cy2 = 0; cy2 < 22; cy2++) {
    const cz = -224 + cy2 * 21.3;
    const cx = getGalileeStage1ShoreX(cz) + 86 + (cy2 % 3) * 15;
    allCypresses.push([cx, cz, 1.36 + (cy2 % 3) * 0.14]);
  }
  allCypresses.forEach(([cx, cz, sc]) => {
    if (typeof addLowPolyCypressPineTree === 'function') addLowPolyCypressPineTree(cx, cz, sc, false);
  });

  if (typeof addLowPolyCanopyTree === 'function') {
    const allCanopies = [
      [48, -14, 1.24], [63, -2, 1.32], [50, 16, 1.24],
      [82, -38, 1.42], [84, -18, 1.48], [83, 6, 1.45], [85, 26, 1.42], [82, 46, 1.38]
    ];
    for (let ki = 0; ki < 24; ki++) {
      const kz = (ki < 12) ? (-54 - ki * 14.5) : (54 + (ki - 12) * 14.5);
      const kx = getGalileeStage1ShoreX(kz) + 34 + (ki % 3) * 20;
      allCanopies.push([kx, kz, 1.28 + (ki % 3) * 0.14]);
    }
    allCanopies.forEach(([kx, kz, sc]) => addLowPolyCanopyTree(kx, kz, sc, false));
  }

  if (typeof addLowPolyCactusAndScrub === 'function') {
    [[31, -33], [33, -17], [34, 18], [32, 30], [45, -46], [49, -6], [49, 9], [61, -38], [62, 12], [60, 40]]
      .forEach(([sx, sz], idx) => addLowPolyCactusAndScrub(sx, sz, 0.92 + (idx % 3) * 0.14));
  }
  if (typeof addLowPolyRock === 'function') {
    [[34, -25, 1.3], [35, 15, 1.4], [46, -34, 1.5], [47, 23, 1.4], [61, -24, 1.7], [62, 8, 1.6], [60, -10, 1.5], [64, 30, 1.7]]
      .forEach(([rx, rz, rad], idx) => addLowPolyRock(rx, rz, rad, 0.72, idx % 2 === 0 ? '#94a3b8' : '#a8a29e', false));
  }
  if (typeof addLowPolyWildflowerCluster === 'function') {
    for (let fi = 0; fi < 26; fi++) {
      const fx = 29 + ((fi * 17) % 36);
      const fz = -48 + fi * 3.8;
      if (Math.abs(fz) < 3.6 && fx < 45) continue;
      addLowPolyWildflowerCluster(fx, fz, 0.95 + (fi % 3) * 0.15);
    }
  }

  if (typeof buildStageDryStoneTerraceWalls === 'function') {
    const wallPts1 = [], wallPts2 = [];
    for (let wz = -108; wz <= 108; wz += 24) {
      wallPts1.push([getGalileeStage1ShoreX(wz) + 30, wz]);
      wallPts2.push([getGalileeStage1ShoreX(wz) + 52, wz]);
    }
    buildStageDryStoneTerraceWalls(
      [
        { pts: wallPts1, courses: 3 },
        { pts: wallPts2, courses: 3 }
      ],
      (wx, wz) => getGalileeStage1CoastHeight(wx, wz),
      710
    );
  }

  const openSeaCoastNodes = worldGroup.children.slice(coastStartIdx);

  const skyClouds = [];
  [
    { x: -175, y: 30, z: -138, sc: 1.25, v: 'wide_bank',     ry:  0.18 },
    { x:  -85, y: 34, z: -148, sc: 1.30, v: 'long_ribbon',   ry: -0.16 },
    { x:   10, y: 31, z: -128, sc: 1.20, v: 'tower_cumulus', ry:  0.55 },
    { x: -210, y: 28, z:  -62, sc: 1.22, v: 'tower_cumulus', ry: -0.42 },
    { x: -128, y: 27, z:  -68, sc: 1.20, v: 'classic',       ry:  0.85 },
    { x:  -35, y: 33, z:  -58, sc: 1.35, v: 'wide_bank',     ry:  0.24 },
    { x:   48, y: 29, z:  -48, sc: 1.18, v: 'soft_puff',     ry: -1.20 },
    { x: -190, y: 32, z:   22, sc: 1.32, v: 'long_ribbon',   ry:  0.14 },
    { x: -100, y: 26, z:   18, sc: 1.15, v: 'soft_puff',     ry:  1.90 },
    { x:  -18, y: 28, z:   24, sc: 1.22, v: 'classic',       ry: -0.78 },
    { x:   62, y: 34, z:   32, sc: 1.26, v: 'wide_bank',     ry: -0.22 },
    { x: -155, y: 29, z:  104, sc: 1.25, v: 'wide_bank',     ry: -0.18 },
    { x:  -62, y: 31, z:   96, sc: 1.24, v: 'tower_cumulus', ry:  1.15 },
    { x:   25, y: 33, z:  108, sc: 1.30, v: 'long_ribbon',   ry:  0.28 }
  ].forEach(cfg => {
    const cl = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
    cl.position.set(cfg.x, cfg.y, cfg.z);
    cl.rotation.y = cfg.ry;
    if (isNightStorm) {
      cl.traverse(ch => {
        if (ch.isMesh && !ch.userData._isCloudDepthPrepass) ch.material = matLowPoly('#1e293b');
      });
      cl._cloudMats = null;
    }
    worldGroup.add(cl);
    skyClouds.push(cl);
  });

  const seaBirds = [];
  if (typeof window.createFlyingBirdMesh === 'function') {
    for (let b = 0; b < 6; b++) {
      const bm = window.createFlyingBirdMesh('#f8fafc', '#cbd5e1', 0.9 + (b % 2) * 0.2);
      worldGroup.add(bm);
      seaBirds.push({
        mesh: bm,
        rad: 26 + b * 8,
        baseY: 13 + (b % 3) * 3.5,
        angle: b * 1.15,
        speed: 0.26 + (b % 2) * 0.08,
        phase: b * 1.4
      });
    }
  }

  const waves = [];
  for (let i = 0; i < 84; i++) {
    const ang = (i / 84) * Math.PI * 2 + (i % 5) * 0.35;
    const dist = 18 + (i % 8) * 21.5;
    const wx = -95 + Math.cos(ang) * dist;
    const wz = Math.sin(ang) * dist;
    if (wx > 14 || wx < -250 || Math.abs(wz) > 175) continue;
    const waveMesh = createLowPolyMesh(new THREE.DodecahedronGeometry(1.55, 0), isNightStorm ? '#1d4ed8' : '#38bdf8', wx, -0.92, wz, false);
    waveMesh.scale.set(2.5, 0.34, 0.85);
    worldGroup.add(waveMesh);
    waves.push({ mesh: waveMesh, baseY: -0.92, phase: i * 0.65 });
  }

  return { seaFloor, shoreMesh, s1CoastGrp, openSeaCoastNodes, skyClouds, seaBirds, waves, s1Pier };
}

function pickNextGalileeFishSchoolTarget() {
  const st = miracleActiveMiniState;
  if (!st || !st.boatRootGroup) return;
  const ratio = 0.36 + Math.random() * 0.32;
  st.targetRatio = ratio;
  const sideSign = st.commandedSide || 1;
  const localX = sideSign * (7.8 + ratio * 7.4);
  const localZ = -0.8 + (Math.random() - 0.5) * 1.4;
  st.targetFishLocal.set(localX, -0.78, localZ);
  st.boatRootGroup.updateMatrixWorld(true);
  st.targetFishPos.copy(st.targetFishLocal);
  st.boatRootGroup.localToWorld(st.targetFishPos);
  st.targetFishPos.y = -0.78;

  if (st.fishSchoolGroup) {
    st.fishSchoolGroup.position.copy(st.targetFishPos);
    st.fishSchoolGroup.visible = true;
  }
  syncMiracleStage1UI();
}

function launchGalileeFishingNet(powerRatio) {
  const st = miracleActiveMiniState;
  if (!st || st.netInFlight || !st.boatRootGroup) return;
  st.netInFlight = true;
  st.netFlightT = 0;
  st.netPowerUsed = powerRatio;

  const sideSign = st.commandedSide || 1;
  const localLand = new THREE.Vector3(sideSign * (7.8 + powerRatio * 7.4), -0.82, st.targetFishLocal.z);
  st.boatRootGroup.updateMatrixWorld(true);
  st.netEndPos.copy(localLand);
  st.boatRootGroup.localToWorld(st.netEndPos);
  st.netEndPos.y = -0.82;

  st.netStartPos.set(playerPos.x, playerPos.y + 1.5, playerPos.z);
  if (st.flyingNetMesh) {
    st.flyingNetMesh.visible = true;
    st.flyingNetMesh.position.copy(st.netStartPos);
    st.flyingNetMesh.scale.set(0.45, 0.45, 0.45);
  }
  playerChopAnimTimer = 0.35;
  playSfx('jump');
}

// Step 11~12 갈릴리 바닷가 지형 고도 함수 (오픈월드 스테이지 1 시작지점 x=-82, z=-68의 해안 단면과 100% 동일!)
function getGalileeBeachCallingGroundHeight(wx, wz) {
  const smooth01 = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const shoreX = 20.0 + Math.sin((wz + 3.5) * 0.032) * 1.4;
  const dShore = wx - shoreX;
  let h = 0.25; // 오픈월드 갈릴리 해안 둑 위 평지·선착장 흙길과 동일한 기본 고도!
  if (dShore < 6.4) {
    if (dShore >= 4.2) {
      // 약 35cm 부드러운 해안 둑 단차 (-0.10 → +0.25)
      h = -0.10 + smooth01(4.2, 6.4, dShore) * 0.35;
    } else if (dShore >= -0.8) {
      // 완만하게 경사진 모래 물가 (-0.50 → -0.10)
      h = -0.50 + smooth01(-0.8, 4.2, dShore) * 0.40;
    } else {
      // 얕은 물속 모래 해저
      h = -0.50 + (dShore + 0.8) * 0.085;
    }
  } else if (dShore > 24.0) {
    // 멀리 동쪽 마을 뒤편 완만한 갈릴리 구릉 배경
    const hillT = smooth01(24.0, 74.0, dShore);
    h = 0.25 + hillT * 9.5 + Math.sin(wx * 0.08) * Math.cos(wz * 0.07) * 0.45 * hillT;
  }
  return h;
}

// Step 11~12용 갈릴리 바닷가 장면 생성 (오픈월드 스테이지 1 시작지점과 동일한 선착장·해안 둑·갈대·조약돌·두 만선 어선·어망)
function buildGalileeBeachCallingScene(st) {
  if (!st) return;
  if (st.beachSceneGroup && st.beachSceneGroup.parent) {
    st.beachSceneGroup.parent.remove(st.beachSceneGroup);
  }
  const grp = new THREE.Group();

  // 1) 오픈월드 스테이지 1 시작지점과 동일한 크리스프 로우폴리 갈릴리 해변 지형 & 긴 보행 해변길
  const centerX = 50.0;
  const centerZ = 18.0;
  const cDeepSeaBed   = new THREE.Color('#0369a1');
  const cShoreSand    = new THREE.Color('#e6d09c');
  const cCoastalEarth = new THREE.Color('#c9b372');
  const cWarmMeadow   = new THREE.Color('#b6b968');
  const cSunlitOchre  = new THREE.Color('#d8b674');
  const cDirtRoad     = new THREE.Color('#dfb984');
  const cHillOlive    = new THREE.Color('#6a9b43');

  const beachTerrain = (typeof createCrispLowPolyFacetedTerrain === 'function')
    ? createCrispLowPolyFacetedTerrain(
        112, 168, 40, 56,
        (lx, lz) => getGalileeBeachCallingGroundHeight(lx + centerX, lz + centerZ),
        (mx, my, mz, slopeFlat, hash2, outCol) => {
          const wx = mx + centerX;
          const wz = mz + centerZ;
          const shoreX = 20.0 + Math.sin((wz + 3.5) * 0.032) * 1.4;
          const dShore = wx - shoreX;
          const onPierTrail = (wx >= 25.0 && wx <= 36.5 && Math.abs(wz - (-3.5 + Math.sin(wx * 0.08) * 1.2)) < 3.1);
          const onBeachRoad = (wx >= 27.2 && wx <= 33.4 && wz >= -6.5 && wz <= 64.0);

          if (dShore < -4.0) {
            outCol.copy(cDeepSeaBed);
          } else if (dShore < -0.6) {
            const subT = Math.max(0, Math.min(1, (dShore + 4.0) / 3.4));
            outCol.copy(cDeepSeaBed).lerp(cShoreSand, 0.35 + subT * 0.45);
          } else if (dShore < 4.2 && !onPierTrail) {
            const sandT = Math.max(0, Math.min(1, (dShore + 0.6) / 4.8));
            outCol.copy(cShoreSand).lerp(cCoastalEarth, sandT * 0.22);
          } else if (dShore < 6.5 && !onPierTrail) {
            const bankT = Math.max(0, Math.min(1, (dShore - 4.2) / 2.3));
            outCol.copy(cCoastalEarth).lerp(cWarmMeadow, bankT * 0.45);
          } else if (onPierTrail || onBeachRoad) {
            outCol.copy(cDirtRoad);
          } else if (my > 2.8) {
            outCol.copy(cHillOlive);
          } else {
            const patch = hash2(Math.floor(wx * 0.14), Math.floor(wz * 0.14));
            outCol.copy(cWarmMeadow).lerp(cSunlitOchre, 0.24 + patch * 0.50);
          }
        },
        0.55
      )
    : new THREE.Mesh(new THREE.PlaneGeometry(112, 168, 24, 34), new THREE.MeshPhongMaterial({ color: '#b6b968', flatShading: true, shininess: 0, specular: 0x000000 }));
  beachTerrain.position.set(centerX, 0, centerZ);
  beachTerrain.receiveShadow = true;
  grp.add(beachTerrain);

  // 2) 오픈월드 스테이지 1 시작지점과 동일한 비정형 소프트 로우폴리 갈릴리 선착장 다리(부두)
  const beachPier = (typeof createOrganicGalileePierGroup === 'function')
    ? createOrganicGalileePierGroup(12.8, 3.8, 41)
    : createLowPolyMesh(new THREE.BoxGeometry(12.5, 0.35, 3.8), '#92400e', 0, 0.22, 0);
  beachPier.position.set(21.8, 0.0, -3.5);
  grp.add(beachPier);

  // 3) 오픈월드 스타일 해변 조약돌 & 부들(갈대) 수초 군락 (남쪽 해변길 +60까지 연장, 선착장 정면 제외)
  const coastProps = new THREE.Group();
  const coastStoneCols = ['#d6cfc2', '#cbd5e1', '#a8a29e', '#b8b0a4', '#94a3b8'];
  for (let z = -26; z <= 60; z += 4.4) {
    if (z > -6.5 && z < -0.5) continue; // 선착장 정면 비워둠
    const sX = 20.0 + Math.sin((z + 3.5) * 0.032) * 1.4;
    const idx = Math.abs(Math.round(z));
    const wetX = sX - 0.5 + (idx % 4) * 1.05;
    const wetY = getGalileeBeachCallingGroundHeight(wetX, z);
    const wetRad = 0.42 + (idx % 3) * 0.20;
    const wetStone = createLowPolyMesh(new THREE.DodecahedronGeometry(wetRad, 0), coastStoneCols[idx % coastStoneCols.length], wetX, wetY + wetRad * 0.26, z, false);
    wetStone.scale.set(1.32, 0.56, 1.12);
    wetStone.rotation.y = idx * 0.8;
    coastProps.add(wetStone);

    if (idx % 2 === 0 && typeof createShorelineCattailCluster === 'function') {
      const bankX = sX + 4.3 + (idx % 3) * 0.6;
      const bankY = getGalileeBeachCallingGroundHeight(bankX, z + 1.0);
      const cat = createShorelineCattailCluster(0.88 + (idx % 3) * 0.14);
      cat.position.set(bankX, bankY - 0.03, z + 1.0);
      cat.rotation.y = idx * 0.65;
      coastProps.add(cat);
    }
    if (idx % 3 === 1) {
      const dryX = sX + 2.4 + (idx % 2) * 1.1;
      const dryY = getGalileeBeachCallingGroundHeight(dryX, z - 1.1);
      const drySt = createLowPolyMesh(new THREE.DodecahedronGeometry(0.30 + (idx % 2) * 0.13, 0), coastStoneCols[(idx + 2) % coastStoneCols.length], dryX, dryY + 0.10, z - 1.1, false);
      drySt.scale.set(1.25, 0.52, 1.05);
      coastProps.add(drySt);
    }
  }
  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(coastProps, { registerWall: false, castShadow: false });
  }
  grp.add(coastProps);

  // 해안 길가 야자수 · 올리브나무 · 해변 뒤편 유대 마을 가옥 (지형 높이 정확히 반영)
  [[36.8, -11.5, 1.08], [37.4, 7.2, 1.04], [36.2, 20.5, 1.12], [36.8, 34.0, 1.10], [37.2, 47.5, 1.06], [36.5, 59.0, 1.12]].forEach(([px, pz, psc]) => {
    const py = getGalileeBeachCallingGroundHeight(px, pz);
    const pTrunk = createLowPolyMesh(new THREE.CylinderGeometry(0.18 * psc, 0.30 * psc, 5.2 * psc, 6), '#8b5a2b', px, py + 2.5 * psc, pz);
    pTrunk.rotation.z = 0.09;
    grp.add(pTrunk);
    for (let lf = 0; lf < 6; lf++) {
      const ang = (lf / 6) * Math.PI * 2;
      const frond = createLowPolyMesh(new THREE.ConeGeometry(0.55 * psc, 2.6 * psc, 4), '#5a8f3a', px + Math.cos(ang) * 1.1 * psc, py + 5.1 * psc, pz + Math.sin(ang) * 1.1 * psc, false);
      frond.rotation.z = -Math.cos(ang) * 1.15;
      frond.rotation.x =  Math.sin(ang) * 1.15;
      grp.add(frond);
    }
  });

  // 해변 길 동편 유대 가옥 & 올리브/측백나무·야생화 (긴 보행 씬 배경 풍부화)
  [
    [43.5, -14.0, 1, -Math.PI / 2, 0.94, 'stonebrick'],
    [43.5,   4.0, 0, -Math.PI / 2, 0.95, 'plaster'],
    [44.0,  22.0, 2, -Math.PI / 2, 0.96, 'stonebrick'],
    [43.5,  39.0, 3, -Math.PI / 2, 0.95, 'plaster'],
    [44.5,  55.0, 0, -Math.PI / 2, 0.96, 'stonebrick']
  ].forEach(([bx, bz, bv, byaw, bsc, bm]) => {
    addJudeanRoadsideBuilding(bx, bz, bv, byaw, bsc, false, bm);
  });
  [[40.5, -5.0, 1.06], [40.2, 13.5, 1.10], [40.5, 30.5, 1.08], [40.0, 47.0, 1.12]].forEach(([ox, oz, osc]) => {
    if (typeof addLowPolyOliveTree === 'function') addLowPolyOliveTree(ox, oz, osc, false);
  });
  if (typeof addLowPolyWildflowerCluster === 'function') {
    [[35.5, -6.5], [35.2, 2.5], [35.8, 12.0], [35.2, 27.0], [35.6, 41.5], [35.4, 54.0]].forEach(([fx, fz]) => {
      addLowPolyWildflowerCluster(fx, fz, 1.05);
    });
  }

  // 4) 선착장 좌·우 얕은 물가에 정박된 만선 어선 2척 (베드로의 배 + 야고보·요한의 조금 작은 배 — 배와 그물을 뒤로하고 떠나는 모습)
  const beachedMain = buildDetailedPlayableGalileeShip();
  beachedMain.ship.scale.setScalar(0.68);
  beachedMain.ship.position.set(16.6, -0.18, -10.8);
  beachedMain.ship.rotation.set(0.02, 0.45, 0.06);
  populateBoatFishPile(beachedMain.fishPileGroup, 76, 3.25, 6.2, {
    moundH: 1.32, gunwaleY: 1.04, minZ: -7.2, maxZ: 5.8, animateTopCount: 0, leapingCount: 0, seed: 11
  });
  grp.add(beachedMain.ship);

  const beachedPartner = buildPartnerGalileeBoat(false);
  beachedPartner.boat.scale.setScalar(0.68);
  beachedPartner.boat.position.set(17.4, -0.18, 3.6);
  beachedPartner.boat.rotation.set(-0.02, 0.72, 0.06);
  populateBoatFishPile(beachedPartner.fishPileGroup, 54, 2.45, 4.9, {
    moundH: 1.18, gunwaleY: 0.96, minZ: -5.6, maxZ: 5.2, animateTopCount: 0, leapingCount: 0, seed: 29
  });
  grp.add(beachedPartner.boat);

  // 5) 해변 캐릭터 배치: 모든 캐릭터 Y를 getGalileeBeachCallingGroundHeight + 0.012로 정확히 안착 (발 빠짐 0%!)
  const placeOnBeach = (mesh, bx, bz, rotY) => {
    const by = getGalileeBeachCallingGroundHeight(bx, bz) + 0.012;
    mesh.position.set(bx, by, bz);
    mesh.rotation.y = rotY;
    grp.add(mesh);
  };

  const bJesus = createLowPolyPersonMesh('jesus', 0);
  placeOnBeach(bJesus, 31.2, -1.8, -Math.PI * 0.5);

  const bPeter = createLowPolyPersonMesh('peter', 1);
  placeOnBeach(bPeter, 27.8, -3.2, Math.PI * 0.5);

  const bJames = createLowPolyPersonMesh('james', 2);
  placeOnBeach(bJames, 27.3, -1.8, Math.PI * 0.5);

  const bJohn = createLowPolyPersonMesh('john', 3);
  placeOnBeach(bJohn, 27.8, -0.3, Math.PI * 0.5);

  worldGroup.add(grp);

  st.beachSceneGroup = grp;
  st.beachJesusMesh = bJesus;
  st.beachPeterMesh = bPeter;
  st.beachJamesMesh = bJames;
  st.beachJohnMesh = bJohn;
}

let _s1BeachTransTimer = null;
let _s1BeachFadeTimer = null;
let _s1WhiteOutFadeTimer = null;

function transitionToGalileeBeachCalling(st) {
  if (!st || st._beachTransitioning) return;
  st._beachTransitioning = true;
  stopMiracleStage1TTS();
  const wf = document.getElementById('white-fade');
  if (wf) wf.style.opacity = '0.92';
  playSfx('dove');

  if (_s1BeachTransTimer) { clearTimeout(_s1BeachTransTimer); _s1BeachTransTimer = null; }
  if (st._beachTransitionTimer) { clearTimeout(st._beachTransitionTimer); st._beachTransitionTimer = null; }
  _s1BeachTransTimer = setTimeout(() => {
    _s1BeachTransTimer = null;
    if (st) st._beachTransitionTimer = null;
    try {
      if ((typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') || miracleSubMode !== 'main1_galilee' || !miracleActiveMiniState) return;
      const cur = miracleActiveMiniState;
      if (cur.boatRootGroup) cur.boatRootGroup.visible = false;
      if (cur.partnerBoatGroup) cur.partnerBoatGroup.visible = false;
      if (cur.deepTargetBeacon) cur.deepTargetBeacon.visible = false;
      if (cur.fishSchoolGroup) cur.fishSchoolGroup.visible = false;
      if (cur.flyingNetMesh) cur.flyingNetMesh.visible = false;
      if (cur.tearingNetGroup) cur.tearingNetGroup.visible = false;
      hideMiracleRopeBundle(cur.tearingNetRopes);
      hideMiracleRopeBundle(cur.partnerNetRopes);
      if (Array.isArray(cur.wakeRings)) cur.wakeRings.forEach(w => { if (w.mesh) w.mesh.visible = false; });
      // 항해 원경용 해안 지형/장식/부두/마을/수목을 모두 확실히 숨겨 해변 전용 지형과 겹침·발 빠짐 완벽 차단!
      if (cur.shoreMesh) cur.shoreMesh.visible = false;
      if (cur.s1CoastGrp) cur.s1CoastGrp.visible = false;
      if (cur.s1Pier) cur.s1Pier.visible = false;
      if (Array.isArray(cur.openSeaCoastNodes)) {
        cur.openSeaCoastNodes.forEach(node => { if (node) node.visible = false; });
      }
      // 수면 높이도 오픈월드(-0.40)와 동일하게 맞춤!
      if (cur.seaMesh) cur.seaMesh.position.y = -0.40;
      if (Array.isArray(colliders)) colliders.length = 0;
      if (Array.isArray(platforms)) platforms.length = 0;

      cur.beachSceneActive = true;
      buildGalileeBeachCallingScene(cur);

      // 해변 장면에서는 플레이어도 정확한 지형 고도 위에 배치
      const plX = 28.8, plZ = -5.4;
      const plY = getGalileeBeachCallingGroundHeight(plX, plZ) + 0.012;
      playerPos.set(plX, plY, plZ);
      lastGroundedY = plY;
      playerFacing = Math.PI * 0.35;
      if (playerGroup) {
        playerGroup.position.copy(playerPos);
        playerGroup.rotation.set(0, playerFacing, 0);
      }

      cur.phase = 'beach_calling';
      cur.phaseTimer = 0;
      cur._camSnapNext = true;
      cur._beachTransitioning = false;
      syncMiracleStage1HudControlsVisibility();
      syncMiracleStage1UI();
      updateStageHUD();
      speakMiracleStage1Line(
        '나와 함께 갑시다. 이제 여러분은 사람을 낚는 어부가 될 것입니다.',
        MIRACLE_STAGE1_VOICE_FILES.jesus02
      );
    } finally {
      if (_s1BeachFadeTimer) { clearTimeout(_s1BeachFadeTimer); _s1BeachFadeTimer = null; }
      _s1BeachFadeTimer = setTimeout(() => {
        _s1BeachFadeTimer = null;
        if (st) st._beachFadeTimer = null;
        if (wf) wf.style.opacity = '0';
      }, 220);
      if (st) st._beachFadeTimer = _s1BeachFadeTimer;
    }
  }, 360);
  st._beachTransitionTimer = _s1BeachTransTimer;
}

function advanceGalileeBeachNarrationLine(st, lineIdx) {
  if (!st || (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') || miracleSubMode !== 'main1_galilee' || st.phase !== 'beach_follow_narration') return;
  if (st._narrationAutoTimer) {
    clearTimeout(st._narrationAutoTimer);
    st._narrationAutoTimer = null;
  }
  if (lineIdx >= MIRACLE_STAGE1_BEACH_NARRATION_LINES.length) {
    // Step 13: 화이트 아웃 전환 시작!
    st.phase = 'white_out';
    st.phaseTimer = 0;
    st._whiteOutCompleted = false;
    stopMiracleStage1TTS();
    const s1Ui = document.getElementById('miracle-s1-ui');
    if (s1Ui) s1Ui.classList.add('hidden');
    playSfx('dove');
    return;
  }

  st.narrationIdx = lineIdx;
  st.narrationLineTimer = 0;
  syncMiracleStage1UI();
  updateStageHUD();

  const myToken = (st._narrationToken = (st._narrationToken || 0) + 1);
  const lineText = MIRACLE_STAGE1_BEACH_NARRATION_LINES[lineIdx];
  const lineAudioUrl = MIRACLE_STAGE1_VOICE_FILES.narration[lineIdx] || null;
  speakMiracleStage1Line(lineText, lineAudioUrl, () => {
    if ((typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') || miracleSubMode !== 'main1_galilee' || !miracleActiveMiniState) return;
    if (miracleActiveMiniState.phase !== 'beach_follow_narration' || miracleActiveMiniState._narrationToken !== myToken) return;
    st._narrationAutoTimer = setTimeout(() => {
      if ((typeof currentEpisode === 'undefined' || currentEpisode === 'miracle') && miracleSubMode === 'main1_galilee' && miracleActiveMiniState && miracleActiveMiniState.phase === 'beach_follow_narration' && miracleActiveMiniState._narrationToken === myToken) {
        advanceGalileeBeachNarrationLine(miracleActiveMiniState, lineIdx + 1);
      }
    }, 850);
  });
}

window.advanceMiracleStage1Cinema = function () {
  const st = miracleActiveMiniState;
  if (!st || miracleSubMode !== 'main1_galilee') return;
  const nowMs = performance.now();
  if (st._lastCinemaAdvanceAt && nowMs - st._lastCinemaAdvanceAt < 340) return;
  st._lastCinemaAdvanceAt = nowMs;

  if (st.phase === 'intro_jesus') {
    st.phase = 'intro_peter';
    st.phaseTimer = 0;
    playSfx('switch');
    syncMiracleStage1HudControlsVisibility();
    syncMiracleStage1UI();
    updateStageHUD();
    speakMiracleStage1Line(
      '선생님, 우리가 밤새도록 일을 했지만 아무 것도 잡지 못했습니다. 그래도 해보죠 뭐.',
      MIRACLE_STAGE1_VOICE_FILES.peter03
    );
  } else if (st.phase === 'intro_peter') {
    stopMiracleStage1TTS();
    st.phase = 'sail_to_deep';
    st.phaseTimer = 0;
    if (st.deepTargetBeacon) st.deepTargetBeacon.visible = true;
    playSfx('switch');
    syncMiracleStage1HudControlsVisibility();
    syncMiracleStage1UI();
    updateStageHUD();
    showToast('⛵ 조이스틱·방향키로 어선의 노를 저어 깊은 바다 목표 지점으로 항해하세요!');
  } else if (st.phase === 'call_partners' && st.partnerArrived) {
    stopMiracleStage1TTS();
    st.phase = 'coop_haul_tap';
    st.phaseTimer = 0;
    st.coopProgress = 0.06;
    st.coopTapImpulse = 0;
    st.lastCoopTapTime = performance.now();
    st.coopIdleSec = 0;
    if (st.partnerBoatGroup && st.tearingNetGroup) {
      updateMiracleRopeBundle(st.partnerNetRopes, st.partnerBoatGroup, st.netWorldPos, 2.08, 0.78, st, performance.now());
    }
    playSfx('rescue');
    syncMiracleStage1HudControlsVisibility();
    syncMiracleStage1UI();
    updateStageHUD();
  } else if (st.phase === 'boats_full_celebration') {
    if (!st.fullBoatReadyToAdvance && (st.phaseTimer || 0) < (st.fullBoatMinViewSec || 2.6)) return;
    transitionToGalileeBeachCalling(st);
  } else if (st.phase === 'beach_calling') {
    st.phase = 'beach_follow_narration';
    st.phaseTimer = 0;
    st.beachWalkDist = 0;
    window.__ep4ForcedWalkSpeed = 2.35;
    playSfx('switch');
    syncMiracleStage1HudControlsVisibility();
    advanceGalileeBeachNarrationLine(st, 0);
  } else if (st.phase === 'beach_follow_narration') {
    advanceGalileeBeachNarrationLine(st, (st.narrationIdx || 0) + 1);
  }
};

window.pulseGalileeHoldNet = function () {
  const st = miracleActiveMiniState;
  if (!st || miracleSubMode !== 'main1_galilee' || st.phase !== 'hold_net_tap') return;
  const nowMs = performance.now();
  if (st._lastHoldTapAt && nowMs - st._lastHoldTapAt < 35) return;
  st._lastHoldTapAt = nowMs;
  const params = getMiracleStage1CoopParams();
  st.holdGauge = Math.min(1.0, (st.holdGauge || 0) + params.holdTapGain);
  st.holdTapImpulse = 0.42;
  st.lastHoldTapTime = nowMs;
  st.holdIdleSec = 0;
  playSfx('step');
  syncMiracleStage1UI();
};

window.pulseGalileeCoopHaul = function () {
  const st = miracleActiveMiniState;
  if (!st || miracleSubMode !== 'main1_galilee' || st.phase !== 'coop_haul_tap') return;
  const nowMs = performance.now();
  if (st._lastCoopTapAt && nowMs - st._lastCoopTapAt < 35) return;
  st._lastCoopTapAt = nowMs;
  const params = getMiracleStage1CoopParams();
  st.coopProgress = Math.min(1.0, (st.coopProgress || 0) + params.tapGain);
  st.coopTapImpulse = 0.46;
  st.lastCoopTapTime = nowMs;
  st.coopIdleSec = 0;
  playSfx('step');
  syncMiracleStage1UI();
};


// =========================================================================
// 2-A. [주간 스테이지 1] "깊은 곳으로!" 빌드 & 프레임 업데이트
// =========================================================================
function buildMiracleMainStage1Galilee() {
  clearWorld();
  resetMiracleBoatRockingTransform();
  stopMiracleStage1TTS();
  miracleSubMode = 'main1_galilee';
  miracleStageObjects = [];
  if (typeof setupMiracleDynamicSunAndShadows === 'function') {
    setupMiracleDynamicSunAndShadows();
  }

  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.Fog(0x7dd3fc, 125, 365);

  const isKinder = (currentMode === 'kinder');
  const sweetHalfWidth = isKinder ? 0.165 : 0.125;
  const coopParams = getMiracleStage1CoopParams();

  // Step 4: 매 판마다 랜덤 스폰되는 훨씬 먼 깊은 바다 목적지 (시작점 (4, 0)에서 125~200m 거리)
  let deepX = -(118 + Math.random() * 56);
  let deepZ = (Math.random() - 0.5) * 190;
  if (Math.hypot(deepX - 4, deepZ) < 125) deepX = -132;

  miracleActiveMiniState = {
    phase: 'intro_jesus',
    phaseTimer: 0,
    commandedSide: 1,
    sweetHalfWidth,
    targetRatio: 0.50,
    chargeVal: 0,
    chargeDir: 1,
    isCharging: false,
    netInFlight: false,
    netFlightT: 0,
    netPowerUsed: 0,
    netStartPos: new THREE.Vector3(),
    netEndPos: new THREE.Vector3(),
    targetFishLocal: new THREE.Vector3(11.5, -0.78, -0.8),
    targetFishPos: new THREE.Vector3(),
    splashTimer: 0,
    // Step 4 항해 상태
    boatHeading: Math.PI * 0.5, // 선수(-Z)가 서쪽(-X) 깊은 바다를 향함
    boatSpeed: 0,
    boatSteer: 0,
    deepTargetPos: new THREE.Vector3(deepX, -0.75, deepZ),
    wakeSpawnTimer: 0,
    wakeRings: [],
    // Step 6~7 그물 팽창 + 연타 잡기 유지 상태 (0%부터 시작 + 공정한 시작 유예 가드)
    holdGauge: 0.0,
    holdArmed: false,
    holdGraceTimer: coopParams.holdGrace,
    holdSustainProgress: 0,
    holdTapImpulse: 0,
    lastHoldTapTime: performance.now(),
    holdIdleSec: 0,
    boatRollTilt: 0,
    netWorldPos: new THREE.Vector3(),
    // Step 8~9 동업자 배 호출 + 협동 끌어올리기 상태
    partnerArrived: false,
    partnerProgress: 0,
    partnerBoatStartLocal: new THREE.Vector3(24.0, 0, -18.0),
    partnerBoatEndLocal: new THREE.Vector3(12.2, 0, -0.8),
    partnerRollTilt: 0,
    coopProgress: 0,
    coopTapImpulse: 0,
    lastCoopTapTime: performance.now(),
    coopIdleSec: 0,
    // Step 11~13 갈릴리 해변 부르심 & 내레이션 & 화이트아웃
    narrationIdx: 0,
    narrationLineTimer: 0,
    beachWalkDist: 0,
    beachSceneActive: false,
    openSeaCoastNodes: [],
    _narrationToken: 0,
    _narrationAutoTimer: null,
    _whiteOutCompleted: false,
    _beachTransitioning: false,
    // 카메라 스무딩 상태
    _camPos: new THREE.Vector3(),
    _camLook: new THREE.Vector3(),
    _camInitialized: false,
    _camSnapNext: true,
    // 3D 참조 객체
    seaMesh: null,
    s1Pier: null,
    boatRootGroup: null,
    sailPivot: null,
    oarPivots: null,
    rudderPivot: null,
    fishPileGroup: null,
    partnerBoatGroup: null,
    partnerOarPivots: null,
    partnerRudderPivot: null,
    partnerFishPileGroup: null,
    jamesMesh: null,
    johnMesh: null,
    deepTargetBeacon: null,
    deepBeaconCoreMat: null,
    deepBeaconAuraMat: null,
    deepBeaconRingOuter: null,
    deepBeaconRingInner: null,
    deepBeaconMotes: [],
    beaconFishes: [],
    tearingNetGroup: null,
    tearingNetFishes: [],
    swarmFishes: [],
    tearingNetRopes: [],
    partnerNetRopes: [],
    tearingNetRopeMat: null,
    fishSchoolGroup: null,
    schoolFishes: [],
    ambientFishes: [],
    flyingNetMesh: null,
    splashRingMesh: null,
    jesusMesh: null,
    peterMesh: null,
    beachSceneGroup: null,
    beachJesusMesh: null,
    beachPeterMesh: null,
    beachJamesMesh: null,
    beachJohnMesh: null,
    waves: [],
    skyClouds: [],
    seaBirds: []
  };

  currentMapRectBounds = { minX: -260, maxX: 80, minZ: -200, maxZ: 200 };

  // 1) 갈릴리 바다 & 동쪽 해안
  const env = buildSharedGalileeSeaAndCoast(false);
  miracleActiveMiniState.seaMesh = env.seaFloor;
  miracleActiveMiniState.shoreMesh = env.shoreMesh;
  miracleActiveMiniState.s1CoastGrp = env.s1CoastGrp;
  miracleActiveMiniState.openSeaCoastNodes = env.openSeaCoastNodes || [];
  miracleActiveMiniState.skyClouds = env.skyClouds;
  miracleActiveMiniState.seaBirds = env.seaBirds;
  miracleActiveMiniState.waves = env.waves;
  if (Array.isArray(miracleActiveMiniState.waves)) {
    miracleActiveMiniState.waves.forEach((w) => {
      if (w && w.mesh && Math.hypot(w.mesh.position.x - deepX, w.mesh.position.z - deepZ) < 9.5) {
        w.mesh.visible = false;
      }
    });
  }
  miracleActiveMiniState.s1Pier = env.s1Pier;

  // 2) 베드로의 1세기 갈릴리 목선 조립 (해안 선착장 앞 (4, 0, 0)에서 서쪽 깊은 바다를 바라봄)
  const shipBuilt = buildDetailedPlayableGalileeShip();
  const { ship, sailPivot, syncShipSailSheets, oarPivots, rudderPivot, fishPileGroup } = shipBuilt;
  ship.position.set(4.0, 0, 0);
  ship.rotation.y = miracleActiveMiniState.boatHeading;
  worldGroup.add(ship);
  miracleActiveMiniState.boatRootGroup = ship;
  miracleActiveMiniState.sailPivot = sailPivot;
  miracleActiveMiniState.syncShipSailSheets = syncShipSailSheets;
  miracleActiveMiniState.oarPivots = oarPivots;
  miracleActiveMiniState.rudderPivot = rudderPivot;
  miracleActiveMiniState.fishPileGroup = fishPileGroup;

  // 선미 단상 위 예수님 + 선수 쪽 베드로 (신규 턴어라운드 'peter' 캐릭터!)
  const jesusMesh = createLowPolyPersonMesh('jesus', 0);
  jesusMesh.position.set(0, 0.48, 7.6);
  jesusMesh.rotation.y = Math.PI;
  ship.add(jesusMesh);
  miracleActiveMiniState.jesusMesh = jesusMesh;

  const peterMesh = createLowPolyPersonMesh('peter', 1);
  peterMesh.position.set(-1.25, 0.06, -4.40);
  peterMesh.rotation.y = 0.14; // 인트로 때 예수님(고물)을 바라봄
  ship.add(peterMesh);
  miracleActiveMiniState.peterMesh = peterMesh;

  // Step 4 랜덤 깊은 바다 목적지 비콘 (125~200m 원거리 해상에서도 안개에 묻히지 않는 95m 고대비 황금 이중 빛기둥 + 링 + 상승 빛 입자 + 14마리 물고기 떼)
  const beaconGrp = new THREE.Group();
  beaconGrp.position.copy(miracleActiveMiniState.deepTargetPos);
  const bRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(5.2, 7.0, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    })
  );
  bRingOuter.rotation.x = -Math.PI / 2;
  bRingOuter.position.y = 0.08;
  bRingOuter.renderOrder = 4;
  bRingOuter.frustumCulled = false;

  const bRingInner = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 3.6, 24),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    })
  );
  bRingInner.rotation.x = -Math.PI / 2;
  bRingInner.position.y = 0.11;
  bRingInner.renderOrder = 5;
  bRingInner.frustumCulled = false;

  const bBeamH = 95;
  const bBeamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const bBeamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.0, bBeamH, 14, 1, true),
    bBeamCoreMat
  );
  bBeamCore.position.y = bBeamH * 0.5 - 0.65;
  bBeamCore.renderOrder = 7;
  bBeamCore.frustumCulled = false;

  const bBeamAuraMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const bBeamOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 5.2, bBeamH, 16, 1, true),
    bBeamAuraMat
  );
  bBeamOuter.position.y = bBeamH * 0.5 - 0.65;
  bBeamOuter.renderOrder = 6;
  bBeamOuter.frustumCulled = false;

  beaconGrp.add(bRingOuter, bRingInner, bBeamCore, bBeamOuter);

  const moteGeo = new THREE.OctahedronGeometry(0.45, 0);
  for (let bm = 0; bm < 8; bm++) {
    const mMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.90,
      depthWrite: false,
      fog: false
    });
    const mMesh = new THREE.Mesh(moteGeo, mMat);
    mMesh.renderOrder = 8;
    mMesh.frustumCulled = false;
    beaconGrp.add(mMesh);
    miracleActiveMiniState.deepBeaconMotes.push({
      mesh: mMesh,
      mat: mMat,
      phase: bm / 8,
      angle: (bm / 8) * Math.PI * 2
    });
  }
  miracleActiveMiniState.deepBeaconCoreMat = bBeamCoreMat;
  miracleActiveMiniState.deepBeaconAuraMat = bBeamAuraMat;
  miracleActiveMiniState.deepBeaconRingOuter = bRingOuter;
  miracleActiveMiniState.deepBeaconRingInner = bRingInner;
  for (let bf = 0; bf < 14; bf++) {
    const fAng = (bf / 14) * Math.PI * 2;
    const rad = 1.6 + (bf % 3) * 1.1;
    const fMesh = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, 0.95 + (bf % 2) * 0.2, bf)
      : createLowPolyMesh(new THREE.ConeGeometry(0.26, 0.8, 5), '#38bdf8', 0, 0, 0, false);
    fMesh.position.set(Math.cos(fAng) * rad, 0.14 + (bf % 3) * 0.12, Math.sin(fAng) * rad);
    fMesh.rotation.y = fAng + Math.PI * 0.5;
    beaconGrp.add(fMesh);
    miracleActiveMiniState.beaconFishes.push({ mesh: fMesh, rad, angle: fAng, speed: 0.9 + (bf % 4) * 0.18, phase: bf * 0.7 });
  }
  beaconGrp.visible = false;
  worldGroup.add(beaconGrp);
  miracleActiveMiniState.deepTargetBeacon = beaconGrp;

  // Step 5 배 오른편 물고기 떼 타깃 + 날아가는 그물 + 물보라 링 (노란 3D 화살표 완전 제거)
  const fishSchoolGrp = new THREE.Group();
  const fRing = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.95, 22),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
  );
  fRing.rotation.x = -Math.PI / 2;
  fRing.position.y = 0.06;
  fRing.renderOrder = 4;
  const fInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.65, 18),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.80, depthWrite: false })
  );
  fInnerRing.rotation.x = -Math.PI / 2;
  fInnerRing.position.y = 0.08;
  fInnerRing.renderOrder = 5;
  fishSchoolGrp.add(fRing, fInnerRing);
  for (let k = 0; k < 12; k++) {
    const fAng = (k / 12) * Math.PI * 2;
    const rr = 1.05 + (k % 3) * 0.55;
    const fish = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, 0.92 + (k % 2) * 0.18, k)
      : createLowPolyMesh(new THREE.ConeGeometry(0.26, 0.82, 5), '#f97316', 0, 0, 0, false);
    fish.position.set(Math.cos(fAng) * rr, 0.22 + (k % 3) * 0.14, Math.sin(fAng) * rr);
    fish.rotation.y = fAng + Math.PI * 0.5;
    fishSchoolGrp.add(fish);
    miracleActiveMiniState.schoolFishes.push({ mesh: fish, phase: k * 0.85 });
  }
  fishSchoolGrp.visible = false;
  worldGroup.add(fishSchoolGrp);
  miracleActiveMiniState.fishSchoolGroup = fishSchoolGrp;

  // Step 6~9: 디테일 3D 만선 그물 (입구 조임 밧줄 테두리 + 코르크 부표 10개 + 4개 결속 매듭 고리 + 2중 그물망 + 24마리 물고기)
  const tearingNetGrp = new THREE.Group();
  const netOuterWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.66, 2),
    new THREE.MeshPhongMaterial({ color: 0xe7d3a7, wireframe: true, shininess: 0, specular: 0x000000 })
  );
  netOuterWire.scale.set(1.04, 1.06, 1.24);
  const netCoarseWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.70, 1),
    new THREE.MeshPhongMaterial({ color: 0xb99664, wireframe: true, shininess: 0, specular: 0x000000 })
  );
  netCoarseWire.scale.set(1.05, 1.08, 1.26);
  const netInnerBag = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.56, 1),
    new THREE.MeshPhongMaterial({ color: 0x0f766e, transparent: true, opacity: 0.44, flatShading: true, shininess: 0, specular: 0x000000 })
  );
  netInnerBag.scale.set(0.98, 1.02, 1.18);

  // 상단 조임 입구 링 + 코르크 부표 10개 + 밧줄 결속 매듭 고리 4개
  const netDrawRim = createLowPolyMesh(new THREE.TorusGeometry(1.16, 0.085, 6, 16), '#cfa972', 0, 0.96, 0, false);
  netDrawRim.rotation.x = Math.PI * 0.5;
  netDrawRim.scale.set(1.0, 1.15, 1.0);
  tearingNetGrp.add(netInnerBag, netOuterWire, netCoarseWire, netDrawRim);

  for (let cf = 0; cf < 10; cf++) {
    const ang = (cf / 10) * Math.PI * 2;
    const fx = Math.cos(ang) * 1.16;
    const fz = Math.sin(ang) * 1.33;
    const cork = createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.25, 6), '#c97b42', fx, 0.98, fz, false);
    cork.rotation.set(Math.PI * 0.5, 0, -ang);
    tearingNetGrp.add(cork);
  }
  [
    [-0.96, 0.98, -0.78],
    [-0.96, 0.98,  0.78],
    [ 0.96, 0.98, -0.78],
    [ 0.96, 0.98,  0.78]
  ].forEach(([bx, by, bz]) => {
    const bridleRing = createLowPolyMesh(new THREE.TorusGeometry(0.14, 0.042, 5, 10), '#b58c56', bx, by, bz, false);
    bridleRing.rotation.y = bx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    tearingNetGrp.add(bridleRing);
  });

  for (let tf = 0; tf < 24; tf++) {
    const fSc = 0.68 + (tf % 3) * 0.14;
    const fMesh = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, fSc, tf)
      : createLowPolyMesh(new THREE.ConeGeometry(0.22, 0.70, 5), '#f97316', 0, 0, 0, false);
    const phi = (tf / 24) * Math.PI * 2;
    const rr = 0.42 + (tf % 4) * 0.23;
    const bx = Math.cos(phi * 1.7) * rr * 0.80;
    const by = ((tf % 5) - 2) * 0.30;
    const bz = Math.sin(phi * 2.1) * rr * 0.98;
    fMesh.position.set(bx, by, bz);
    fMesh.rotation.set((tf % 3) * 0.35, phi, (tf % 2 === 0 ? 0.3 : -0.3));
    fMesh.visible = false;
    tearingNetGrp.add(fMesh);
    miracleActiveMiniState.tearingNetFishes.push({ mesh: fMesh, bx, by, bz, phase: tf * 0.95, appearAt: tf / 24 });
  }
  tearingNetGrp.visible = false;
  worldGroup.add(tearingNetGrp);
  miracleActiveMiniState.tearingNetGroup = tearingNetGrp;

  // Step 6: 사방에서 그물 속으로 몰려드는 16마리 물고기 연출
  for (let sf = 0; sf < 16; sf++) {
    const fMesh = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, 0.88 + (sf % 3) * 0.14, sf + 5)
      : createLowPolyMesh(new THREE.ConeGeometry(0.22, 0.7, 5), '#38bdf8', 0, 0, 0, false);
    fMesh.visible = false;
    worldGroup.add(fMesh);
    miracleActiveMiniState.swarmFishes.push({
      mesh: fMesh,
      startAngle: (sf / 16) * Math.PI * 2 + (sf % 3) * 0.25,
      startDist: 7.5 + (sf % 4) * 2.1,
      delay: (sf % 6) * 0.10,
      phase: sf * 0.8
    });
  }

  // 다분절 곡선 그물 밧줄 (베드로 배: 클리트 2줄 + 베드로/플레이어 양손→뱃전→그물고리 2줄)
  const tearingRopeMat = new THREE.MeshPhongMaterial({ color: 0xd6b88d, emissive: 0x000000, shininess: 0, specular: 0x000000 });
  miracleActiveMiniState.tearingNetRopeMat = tearingRopeMat;
  const mainRopeDefs = [
    { kind: 'cleat', localStart: new THREE.Vector3(3.98, 1.24, -3.2), netOff: new THREE.Vector3(-0.96, 0.98, -0.78) },
    { kind: 'cleat', localStart: new THREE.Vector3(4.10, 1.24,  1.2), netOff: new THREE.Vector3(-0.96, 0.98,  0.78) },
    { kind: 'crew',  crewKey: 'peter',  railLocal: new THREE.Vector3(4.02, 1.22, -2.5), netOff: new THREE.Vector3(-0.96, 0.98, -0.78) },
    { kind: 'crew',  crewKey: 'player', railLocal: new THREE.Vector3(4.04, 1.22, -0.4), netOff: new THREE.Vector3(-0.96, 0.98,  0.78) }
  ];
  miracleActiveMiniState.tearingNetRopes = mainRopeDefs.map(def => {
    const outer = createDynamicCurvedRope(6, 0.042, tearingRopeMat, true);
    worldGroup.add(outer.group);
    let inner = null;
    if (def.kind === 'crew') {
      inner = createDynamicCurvedRope(4, 0.036, tearingRopeMat, false);
      worldGroup.add(inner.group);
    }
    return { ...def, group: outer.group, outerRope: outer, innerRope: inner };
  });

  // 야고보·요한의 동업자 어선 (Step 8에서 등장!)
  const partnerBuilt = buildPartnerGalileeBoat(true);
  partnerBuilt.boat.visible = false;
  worldGroup.add(partnerBuilt.boat);
  miracleActiveMiniState.partnerBoatGroup = partnerBuilt.boat;
  miracleActiveMiniState.partnerOarPivots = partnerBuilt.oarPivots;
  miracleActiveMiniState.partnerRudderPivot = partnerBuilt.rudderPivot;
  miracleActiveMiniState.partnerFishPileGroup = partnerBuilt.fishPileGroup;
  miracleActiveMiniState.jamesMesh = partnerBuilt.jamesMesh;
  miracleActiveMiniState.johnMesh = partnerBuilt.johnMesh;

  const partnerRopeDefs = [
    { kind: 'cleat', localStart: new THREE.Vector3(-2.95, 1.04, -2.6), netOff: new THREE.Vector3(0.96, 0.98, -0.78) },
    { kind: 'cleat', localStart: new THREE.Vector3(-2.95, 1.04,  1.8), netOff: new THREE.Vector3(0.96, 0.98,  0.78) },
    { kind: 'crew',  crewKey: 'james', railLocal: new THREE.Vector3(-2.95, 1.04, -1.55), netOff: new THREE.Vector3(0.96, 0.98, -0.78) },
    { kind: 'crew',  crewKey: 'john',  railLocal: new THREE.Vector3(-2.95, 1.04,  1.35), netOff: new THREE.Vector3(0.96, 0.98,  0.78) }
  ];
  miracleActiveMiniState.partnerNetRopes = partnerRopeDefs.map(def => {
    const outer = createDynamicCurvedRope(6, 0.040, tearingRopeMat, true);
    worldGroup.add(outer.group);
    let inner = null;
    if (def.kind === 'crew') {
      inner = createDynamicCurvedRope(4, 0.034, tearingRopeMat, false);
      worldGroup.add(inner.group);
    }
    return { ...def, group: outer.group, outerRope: outer, innerRope: inner };
  });

  // 넓은 갈릴리 바다 전역 유영 물고기 22마리
  if (typeof createLowPolyFishMesh === 'function') {
    for (let af = 0; af < 22; af++) {
      const fMesh = createLowPolyFishMesh(null, 0.72 + (af % 4) * 0.16, af);
      const cx = -18 - (af % 6) * 28 + ((af * 7) % 14);
      const cz = -95 + ((af * 19) % 190);
      const ang = (af / 22) * Math.PI * 2;
      fMesh.position.set(cx + Math.cos(ang) * 4, -0.95, cz + Math.sin(ang) * 4);
      worldGroup.add(fMesh);
      miracleActiveMiniState.ambientFishes.push({
        mesh: fMesh, cx, cz, radX: 3.5 + (af % 3) * 1.4, radZ: 3.0 + (af % 4) * 1.2,
        baseY: -0.96 + (af % 3) * 0.08, angle: ang, speed: (0.45 + (af % 4) * 0.12) * (af % 2 === 0 ? 1 : -1), phase: af * 0.85
      });
    }
  }

  // 던지는 그물 & 물보라 링
  const netGrp = new THREE.Group();
  const netCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.85, 1.15, 8, 1, true),
    new THREE.MeshPhongMaterial({ color: 0xe7d3a7, wireframe: true, shininess: 0, specular: 0x000000 })
  );
  const netRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.09, 5, 12),
    new THREE.MeshPhongMaterial({ color: 0xb45309, flatShading: true, shininess: 0, specular: 0x000000 })
  );
  netRim.rotation.x = Math.PI / 2;
  netRim.position.y = -0.55;
  netGrp.add(netCone, netRim);
  netGrp.visible = false;
  worldGroup.add(netGrp);
  miracleActiveMiniState.flyingNetMesh = netGrp;

  const splashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.35, 18),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
  );
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.renderOrder = 5;
  splashRing.visible = false;
  worldGroup.add(splashRing);
  miracleActiveMiniState.splashRingMesh = splashRing;

  window.globalCameraViewMode = 'default';
  if (typeof window.syncGlobalCameraViewButtonUI === 'function') {
    window.syncGlobalCameraViewButtonUI('default');
  } else {
    const camLblEl = document.getElementById('global-camera-view-label');
    if (camLblEl) camLblEl.textContent = '기본';
  }

  ship.updateMatrixWorld(true);
  // 플레이어를 우현 뒤쪽(2.45, 2.15)에 배치해 Step 2 예수님 / Step 3 베드로 카메라 가림 원천 방지
  const startDeckPos = new THREE.Vector3(2.45, 0.06, 2.15);
  ship.localToWorld(startDeckPos);
  playerPos.copy(startDeckPos);
  lastGroundedY = startDeckPos.y;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = miracleActiveMiniState.boatHeading - 0.35;
  if (typeof rebuildPlayerAppearance === 'function') rebuildPlayerAppearance();
  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) guideArrowGroup.visible = false;

  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(0, performance.now());
  }
  syncMiracleStage1HudControlsVisibility();
  syncMiracleStage1UI();

  // Step 2 시작: 예수님 말씀 MP3 출력 (파일 미존재 시 TTS 폴백)
  setTimeout(() => {
    if (miracleSubMode === 'main1_galilee' && miracleActiveMiniState && miracleActiveMiniState.phase === 'intro_jesus') {
      speakMiracleStage1Line(
        '깊은 데로 가서 그물을 내려 고기를 잡으세요.',
        MIRACLE_STAGE1_VOICE_FILES.jesus01
      );
    }
  }, 420);
}

// 플레이어를 움직이는 배의 로컬 좌표에 정확히 동기화하는 헬퍼
function syncPlayerOntoShipDeck(st, localX, localY, localZ, localYawOffset, rollZ) {
  if (!st || !st.boatRootGroup) return;
  st.boatRootGroup.updateMatrixWorld(true);
  const wPos = new THREE.Vector3(localX, localY, localZ);
  st.boatRootGroup.localToWorld(wPos);
  playerPos.copy(wPos);
  lastGroundedY = wPos.y;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = st.boatHeading + localYawOffset;
  if (playerGroup) {
    playerGroup.position.copy(playerPos);
    playerGroup.rotation.order = 'YXZ';
    playerGroup.rotation.set(0, playerFacing, rollZ || 0);
  }
}

function updateMiracleRopeBundle(ropes, ownerBoat, netWorldPos, netScale, tension, st = null, nowMs = 0) {
  if (!Array.isArray(ropes) || !ownerBoat) return;
  ownerBoat.updateMatrixWorld(true);
  const startW = new THREE.Vector3();
  const railW  = new THREE.Vector3();
  const endW   = new THREE.Vector3();
  const outerSag = Math.max(0.05, (1.0 - tension) * 0.78 + 0.06);
  const innerSag = Math.max(0.03, (1.0 - tension) * 0.24 + 0.03);
  const vibAmp = tension > 0.55 ? (tension - 0.55) * 0.055 : 0;
  const radScale = 0.95 + tension * 0.18;

  // 그물의 월드 회전(netGroup 회전) 없이도 배 방향(ownerBoat heading)에 맞춰 그물 매듭 고리 좌표를 정확히 변환!
  const netMatRotY = ownerBoat.rotation.y || 0;
  const cosN = Math.cos(netMatRotY);
  const sinN = Math.sin(netMatRotY);

  for (let i = 0; i < ropes.length; i++) {
    const r = ropes[i];
    if (!r || !r.outerRope) continue;

    // 그물 상단 매듭 고리 월드 좌표 (netScale 반영)
    const ox = r.netOff.x * netScale;
    const oy = r.netOff.y * (netScale * 0.92);
    const oz = r.netOff.z * netScale;
    endW.set(
      netWorldPos.x + ox * cosN + oz * sinN,
      netWorldPos.y + oy,
      netWorldPos.z - ox * sinN + oz * cosN
    );

    if (r.kind === 'crew' && r.railLocal && r.innerRope) {
      railW.copy(r.railLocal);
      ownerBoat.localToWorld(railW);

      let handOk = false;
      if (r.crewKey === 'player') {
        const pf = (typeof playerFacing === 'number') ? playerFacing : 0;
        startW.set(playerPos.x + Math.sin(pf) * 0.44, playerPos.y + 1.06, playerPos.z + Math.cos(pf) * 0.44);
        handOk = true;
      } else if (st) {
        const actor = (r.crewKey === 'peter') ? st.peterMesh : ((r.crewKey === 'james') ? st.jamesMesh : st.johnMesh);
        if (actor && actor.parent) {
          actor.updateMatrixWorld(true);
          startW.set(0, 1.12, 0.44);
          actor.localToWorld(startW);
          handOk = true;
        }
      }

      if (handOk) {
        updateDynamicCurvedRope(r.innerRope, startW, railW, innerSag, radScale, vibAmp * 0.55, nowMs, i * 1.3);
      } else {
        r.innerRope.group.visible = false;
      }
      updateDynamicCurvedRope(r.outerRope, railW, endW, outerSag, radScale, vibAmp, nowMs, i * 1.7 + 0.5);
    } else if (r.localStart) {
      startW.copy(r.localStart);
      ownerBoat.localToWorld(startW);
      updateDynamicCurvedRope(r.outerRope, startW, endW, outerSag * 0.92, radScale, vibAmp, nowMs, i * 1.7);
    }
  }
}

function hideMiracleRopeBundle(ropes) {
  if (!Array.isArray(ropes)) return;
  for (let i = 0; i < ropes.length; i++) {
    const r = ropes[i];
    if (!r) continue;
    if (r.outerRope && r.outerRope.group) r.outerRope.group.visible = false;
    if (r.innerRope && r.innerRope.group) r.innerRope.group.visible = false;
  }
}

function updateMiracleMainStage1Frame(dt, now) {
  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(dt, now);
  }
  const st = miracleActiveMiniState;
  if (!st) return;

  // 스테이지 1 전 구간 플레이어 3D 안내 화살표 완전 숨김
  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
    guideArrowGroup.visible = false;
  }

  st.phaseTimer = (st.phaseTimer || 0) + dt;
  const tSec = now * 0.001;

  // 공통: 파도, 갈매기, 유영 물고기, 돛, 물보라 링
  if (st.waves) {
    st.waves.forEach(w => {
      w.mesh.position.y = w.baseY + Math.sin(now * 0.003 + w.phase) * 0.20;
    });
  }
  if (st.seaBirds) {
    const shipCx = (st.boatRootGroup && st.boatRootGroup.visible) ? st.boatRootGroup.position.x : 22;
    const shipCz = (st.boatRootGroup && st.boatRootGroup.visible) ? st.boatRootGroup.position.z : 0;
    st.seaBirds.forEach((b) => {
      if (!b || !b.mesh) return;
      b.mesh.visible = true;
      b.angle += dt * b.speed;
      b.mesh.position.set(shipCx + Math.cos(b.angle) * b.rad, b.baseY + Math.sin(tSec * 1.5 + b.phase) * 0.9, shipCz + Math.sin(b.angle) * b.rad);
      b.mesh.rotation.y = Math.atan2(-Math.sin(b.angle), Math.cos(b.angle));
      const fl = Math.sin(tSec * 9.5 + b.phase) * 0.55;
      if (b.mesh.userData && b.mesh.userData.wingL) {
        b.mesh.userData.wingL.rotation.z = fl;
        b.mesh.userData.wingR.rotation.z = -fl;
      }
    });
  }
  if (st.sailPivot) {
    st.sailPivot.rotation.x = 0.05 + Math.sin(now * 0.0032) * 0.045;
    if (typeof st.syncShipSailSheets === 'function') st.syncShipSailSheets();
  }
  if (Array.isArray(st.ambientFishes)) {
    st.ambientFishes.forEach((af) => {
      af.angle += dt * af.speed;
      const nx = af.cx + Math.cos(af.angle) * af.radX;
      const nz = af.cz + Math.sin(af.angle) * af.radZ;
      const vx = -Math.sin(af.angle) * af.radX * af.speed;
      const vz =  Math.cos(af.angle) * af.radZ * af.speed;
      af.mesh.position.set(nx, af.baseY + Math.sin(tSec * 2.4 + af.phase) * 0.08, nz);
      af.mesh.rotation.y = Math.atan2(vx, vz);
      if (af.mesh.userData && af.mesh.userData.tailPivot) {
        af.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 11.0 + af.phase) * 0.36;
      }
    });
  }
  if (st.splashTimer > 0 && st.splashRingMesh) {
    st.splashTimer -= dt;
    const sProg = 1.0 - Math.max(0, st.splashTimer / 0.55);
    const sc = 0.7 + sProg * 2.6;
    st.splashRingMesh.scale.set(sc, sc, 1);
    st.splashRingMesh.material.opacity = Math.max(0, 0.9 * (1 - sProg));
    if (st.splashTimer <= 0) st.splashRingMesh.visible = false;
  }
  // 물결 자국(항해 웨이크) 페이드
  if (Array.isArray(st.wakeRings) && st.wakeRings.length > 0) {
    for (let i = st.wakeRings.length - 1; i >= 0; i--) {
      const wr = st.wakeRings[i];
      wr.age += dt;
      const u = wr.age / wr.life;
      if (u >= 1.0) {
        if (wr.mesh && wr.mesh.parent) wr.mesh.parent.remove(wr.mesh);
        st.wakeRings.splice(i, 1);
      } else if (wr.mesh) {
        const sc = 0.8 + u * 2.4;
        wr.mesh.scale.set(sc, sc, 1);
        wr.mesh.material.opacity = (1.0 - u) * 0.55;
      }
    }
  }

  const ship = st.boatRootGroup;

  // Step 2~3: 예수님 말씀 & 베드로 대답 (플레이어는 우현 뒤쪽 2.45, 2.15에 배치해 카메라 시야 확보!)
  if (st.phase === 'intro_jesus' || st.phase === 'intro_peter') {
    if (ship) {
      ship.position.y = Math.sin(now * 0.0024) * 0.12;
      ship.rotation.z = Math.sin(now * 0.0020) * 0.025;
      ship.rotation.x = Math.cos(now * 0.0018) * 0.015;
    }
    animateGalileeBoatOars(st.oarPivots, st.rudderPivot, now, dt, 0, 0, 0);
    if (st.peterMesh) {
      st.peterMesh.position.set(-1.25, 0.06, -4.40);
      st.peterMesh.rotation.y = 0.14; // 고물(예수님) 방향
      if (typeof window.updateDiscipleSmoothPose === 'function') {
        window.updateDiscipleSmoothPose(st.peterMesh, dt, now, st.phase === 'intro_peter' ? 'talk' : 'idle');
      }
    }
    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, st.phase === 'intro_jesus' ? 'talk' : 'idle');
    }
    const plLookYaw = (st.phase === 'intro_jesus') ? -0.35 : (Math.PI + 0.42);
    syncPlayerOntoShipDeck(st, 2.45, 0.06, 2.15, plLookYaw, ship ? ship.rotation.z : 0);
    return;
  }

  // Step 4: 1세기 어선 노 젓기 & 방향타 조향으로 넓은 바다 먼 목적지 항해!
  if (st.phase === 'sail_to_deep') {
    const inp = window.lastRawMoveInput || { x: 0, z: 0, mag: 0 };
    const rawThrottle = -inp.z; // W/Up/조이스틱 위 = +1
    const rawSteer    = -inp.x; // A/Left/조이스틱 왼쪽 = +1 (좌선회)
    const hasSteer = Math.abs(rawSteer) > 0.14;
    const hasThrottle = Math.abs(rawThrottle) > 0.12;

    // 조이스틱을 좌우로만 밀어도 1세기 배가 자연스럽게 호를 그리며 전진하도록 보조 추진 부여
    let targetSpeed = 0;
    if (rawThrottle > 0.12) targetSpeed = rawThrottle * 18.5;
    else if (rawThrottle < -0.15) targetSpeed = rawThrottle * 7.5;
    else if (hasSteer) targetSpeed = 6.5;

    st.boatSpeed = THREE.MathUtils.lerp(st.boatSpeed, targetSpeed, Math.min(1, dt * 2.8));
    st.boatSteer = THREE.MathUtils.lerp(st.boatSteer, hasSteer ? rawSteer : 0, Math.min(1, dt * 5.0));

    const turnRate = (hasThrottle && rawThrottle < -0.15) ? -1.20 : 1.65;
    st.boatHeading += st.boatSteer * turnRate * dt;

    const fwdX = -Math.sin(st.boatHeading);
    const fwdZ = -Math.cos(st.boatHeading);
    if (ship) {
      ship.position.x = THREE.MathUtils.clamp(ship.position.x + fwdX * st.boatSpeed * dt, -220, 8);
      ship.position.z = THREE.MathUtils.clamp(ship.position.z + fwdZ * st.boatSpeed * dt, -160, 160);
      ship.rotation.y = st.boatHeading;
      ship.position.y = Math.sin(now * 0.0034) * 0.14;
      ship.rotation.z = THREE.MathUtils.lerp(ship.rotation.z, st.boatSteer * 0.08 + Math.sin(now * 0.0026) * 0.025, dt * 4.0);
      ship.rotation.x = THREE.MathUtils.lerp(ship.rotation.x, -Math.max(0, st.boatSpeed) * 0.0035, dt * 4.0);
    }

    // 1세기 방식 비대칭 노 젓기 + 선미 방향타 회전 (좌·우 노 위상 반환받아 베드로/플레이어 팔 동작과 1:1 동기화!)
    const baseRow = st.boatSpeed / 12.5;
    const leftEffort  = baseRow - st.boatSteer * 0.55;
    const rightEffort = baseRow + st.boatSteer * 0.55;
    const oarPhases = animateGalileeBoatOars(st.oarPivots, st.rudderPivot, now, dt, leftEffort, rightEffort, st.boatSteer);

    // 물결 자국 스폰
    if (ship && Math.abs(st.boatSpeed) > 2.2) {
      st.wakeSpawnTimer += dt;
      if (st.wakeSpawnTimer >= 0.24) {
        st.wakeSpawnTimer = 0;
        const wRing = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 1.85, 14),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.52, depthWrite: false })
        );
        wRing.rotation.x = -Math.PI / 2;
        wRing.renderOrder = 2;
        const sternW = new THREE.Vector3(0, -0.92, 11.2);
        ship.updateMatrixWorld(true);
        ship.localToWorld(sternW);
        wRing.position.set(sternW.x, -0.96, sternW.z);
        worldGroup.add(wRing);
        st.wakeRings.push({ mesh: wRing, age: 0, life: 1.35 });
      }
    }

    // 노-손 2-Bone IK 연동 (베드로: 좌현 노 (-2.86, 0.06, +0.46) · 플레이어: 우현 노 (+2.86, 0.06, +0.46) 파지!)
    const plScaleY = (playerGroup && playerGroup.scale) ? playerGroup.scale.y : 1.0;
    const plZOff = (plScaleY < 0.88) ? 0.54 : 0.46;
    if (st.peterMesh) {
      st.peterMesh.position.set(-2.86, 0.06, 0.46);
      st.peterMesh.rotation.y = 0; // 선미를 바라보며 양손으로 좌현 노 손잡이 파지
      if (st.oarPivots && st.oarPivots.left && st.oarPivots.left[0]) {
        applyRowingOarHandIK(st.peterMesh, st.peterMesh.userData, st.oarPivots.left[0].pivot, false, ship);
      }
    }
    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'idle');
    }
    syncPlayerOntoShipDeck(st, 2.86, 0.06, plZOff, 0, ship ? ship.rotation.z : 0);
    window.__ep4SkipArmAnimThisFrame = true;
    if (playerGroup && playerLimbs && st.oarPivots && st.oarPivots.right && st.oarPivots.right[0]) {
      applyRowingOarHandIK(playerGroup, playerLimbs, st.oarPivots.right[0].pivot, true, ship);
    }

    // 깊은 바다 비콘 & 나침반 화살표 업데이트
    if (st.deepTargetBeacon) {
      st.deepTargetBeacon.visible = true;
      st.deepTargetBeacon.rotation.y += dt * 0.45;
      if (st.deepBeaconCoreMat) st.deepBeaconCoreMat.opacity = 0.64 + Math.sin(tSec * 4.2) * 0.14;
      if (st.deepBeaconAuraMat) st.deepBeaconAuraMat.opacity = 0.30 + Math.sin(tSec * 3.1) * 0.08;
      if (st.deepBeaconRingOuter) {
        const rs = 1.0 + Math.sin(tSec * 3.5) * 0.08;
        st.deepBeaconRingOuter.scale.set(rs, rs, 1);
      }
      if (Array.isArray(st.deepBeaconMotes)) {
        st.deepBeaconMotes.forEach((m) => {
          const p = ((tSec * 0.32 + m.phase) % 1);
          const a = m.angle + tSec * 1.4;
          const rad = 2.6 + Math.sin(p * Math.PI) * 1.4;
          m.mesh.position.set(Math.cos(a) * rad, 1.0 + p * 43.0, Math.sin(a) * rad);
          m.mesh.rotation.y += dt * 3.2;
          m.mat.opacity = Math.sin(p * Math.PI) * 0.90;
        });
      }
      st.beaconFishes.forEach(bf => {
        bf.angle += dt * bf.speed;
        bf.mesh.position.set(Math.cos(bf.angle) * bf.rad, 0.16 + Math.sin(tSec * 3 + bf.phase) * 0.12, Math.sin(bf.angle) * bf.rad);
        bf.mesh.rotation.y = Math.atan2(-Math.sin(bf.angle), Math.cos(bf.angle));
        if (bf.mesh.userData && bf.mesh.userData.tailPivot) {
          bf.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 12 + bf.phase) * 0.4;
        }
      });
    }
    if (ship && st.deepTargetPos) {
      const dx = st.deepTargetPos.x - ship.position.x;
      const dz = st.deepTargetPos.z - ship.position.z;
      const dist = Math.hypot(dx, dz);
      if (typeof window.updateMiracleMiniNavigatorUI === 'function') {
        const worldAng = Math.atan2(-dx, -dz);
        const relDeg = ((st.boatHeading - worldAng) * 180) / Math.PI;
        window.updateMiracleMiniNavigatorUI({
          visible: true,
          deg: relDeg,
          label: '깊은 바다 목적지',
          distText: `${Math.max(0, Math.round(dist))}m`
        });
      }
      syncMiracleStage1UI();

      // 목적지 도착 판정! → Step 5 그물 던지기 전환
      if (dist < 11.8) {
        st.phase = 'cast_net';
        st.phaseTimer = 0;
        st.boatSpeed = 0;
        st.boatSteer = 0;
        if (st.peterMesh) resetActorRowingArmIK(st.peterMesh, st.peterMesh.userData, false);
        if (playerGroup && playerLimbs) resetActorRowingArmIK(playerGroup, playerLimbs, true);
        if (st.deepTargetBeacon) st.deepTargetBeacon.visible = false;
        if (typeof window.updateMiracleMiniNavigatorUI === 'function') {
          window.updateMiracleMiniNavigatorUI({ visible: false });
        }
        playSfx('rescue');
        showToast('✨ 깊은 바다에 도착했어요! 물속 물고기 떼에 그물을 던져보세요!');
        pickNextGalileeFishSchoolTarget();
        syncMiracleStage1HudControlsVisibility();
        syncMiracleStage1UI();
        updateStageHUD();
      }
    }
    return;
  }

  // Step 5: 물고기 떼에 그물 투척
  if (st.phase === 'cast_net') {
    if (ship) {
      ship.position.y = Math.sin(now * 0.0025) * 0.13;
      ship.rotation.z = THREE.MathUtils.lerp(ship.rotation.z, Math.sin(now * 0.002) * 0.03, dt * 4.0);
      ship.rotation.x = THREE.MathUtils.lerp(ship.rotation.x, 0, dt * 4.0);
    }
    animateGalileeBoatOars(st.oarPivots, st.rudderPivot, now, dt, 0, 0, 0);
    if (st.peterMesh) {
      st.peterMesh.position.set(2.35, 0.06, -3.1);
      st.peterMesh.rotation.y = Math.PI * 0.5;
      if (typeof window.updateDiscipleSmoothPose === 'function') window.updateDiscipleSmoothPose(st.peterMesh, dt, now, 'idle');
    }
    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'idle');
    }
    syncPlayerOntoShipDeck(st, 2.55, 0.06, -0.4, Math.PI * 0.5, ship ? ship.rotation.z : 0);

    if (st.fishSchoolGroup) {
      st.fishSchoolGroup.visible = true;
      st.fishSchoolGroup.rotation.y += dt * 1.4;
      st.fishSchoolGroup.position.y = -0.82 + Math.sin(now * 0.006) * 0.14;
      st.schoolFishes.forEach(sf => {
        if (sf.mesh && sf.mesh.userData && sf.mesh.userData.tailPivot) {
          sf.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 12.5 + sf.phase) * 0.42;
        }
      });
    }

    if (st.isCharging) {
      const chargeSpeed = (currentMode === 'kinder') ? 0.88 : 1.15;
      st.chargeVal += st.chargeDir * chargeSpeed * dt;
      if (st.chargeVal >= 1.0) { st.chargeVal = 1.0; st.chargeDir = -1; }
      else if (st.chargeVal <= 0.0) { st.chargeVal = 0.0; st.chargeDir = 1; }
      window.__ep4SkipArmAnimThisFrame = true;
      if (playerLimbs && playerLimbs.rArm && playerLimbs.lArm) {
        playerLimbs.rArm.rotation.x = -1.6 - st.chargeVal * 0.9;
        playerLimbs.lArm.rotation.x = -0.9 - st.chargeVal * 0.5;
      }
      syncMiracleStage1UI();
    }

    if (st.netInFlight && st.flyingNetMesh) {
      st.netFlightT += dt * 1.65;
      const u = Math.min(1.0, st.netFlightT);
      const nx = THREE.MathUtils.lerp(st.netStartPos.x, st.netEndPos.x, u);
      const nz = THREE.MathUtils.lerp(st.netStartPos.z, st.netEndPos.z, u);
      const ny = THREE.MathUtils.lerp(st.netStartPos.y, st.netEndPos.y, u) + Math.sin(u * Math.PI) * 5.2;
      st.flyingNetMesh.position.set(nx, ny, nz);
      st.flyingNetMesh.rotation.y += dt * 6.5;
      const spread = 0.45 + Math.sin(u * Math.PI * 0.75) * 0.85;
      st.flyingNetMesh.scale.set(spread, spread * 0.85, spread);

      if (u >= 1.0) {
        st.netInFlight = false;
        st.flyingNetMesh.visible = false;
        if (st.splashRingMesh) {
          st.splashRingMesh.position.set(st.netEndPos.x, -0.85, st.netEndPos.z);
          st.splashRingMesh.visible = true;
          st.splashTimer = 0.55;
        }
        const diff = st.netPowerUsed - st.targetRatio;
        if (Math.abs(diff) <= st.sweetHalfWidth) {
          playSfx('rescue');
          // Step 6: 그물 속 물고기가 점점 많아지는 연출 시작!
          st.phase = 'fish_gathering';
          st.phaseTimer = 0;
          if (st.fishSchoolGroup) st.fishSchoolGroup.visible = false;
          if (st.tearingNetGroup) st.tearingNetGroup.visible = true;
          syncMiracleStage1HudControlsVisibility();
          syncMiracleStage1UI();
          updateStageHUD();
        } else {
          playSfx('wrong');
          st.chargeVal = 0;
          showToast(diff < 0
            ? '💦 그물이 조금 짧게 떨어졌어요! 버튼을 조금 더 길게 눌러 던져보세요!'
            : '💦 그물이 너무 멀리 날아갔어요! 초록 구간에서 손을 떼보세요!');
          syncMiracleStage1UI();
        }
      }
    }
    return;
  }

  // Step 6: 그물 속으로 물고기가 점점 많아지며 그물이 부풀어 오르는 연출 (3.4초)
  if (st.phase === 'fish_gathering') {
    const u = Math.min(1.0, st.phaseTimer / 3.4);
    if (ship) {
      ship.position.y = Math.sin(now * 0.003) * 0.14;
      ship.rotation.z = THREE.MathUtils.lerp(0, -0.08, u) + Math.sin(now * 0.01) * 0.015;
      ship.updateMatrixWorld(true);
      st.netWorldPos.set(6.0, -0.58, -0.8);
      ship.localToWorld(st.netWorldPos);
      st.netWorldPos.y = -0.58;
    }
    const netSc = THREE.MathUtils.lerp(0.48, 1.18, u);
    if (st.tearingNetGroup) {
      st.tearingNetGroup.visible = true;
      st.tearingNetGroup.position.copy(st.netWorldPos);
      st.tearingNetGroup.scale.set(netSc, netSc * 0.92, netSc);
      st.tearingNetGroup.rotation.y = st.boatHeading;
    }
    // 24마리 그물 속 물고기 순차 등장!
    st.tearingNetFishes.forEach((fItem) => {
      const show = u >= fItem.appearAt * 0.85;
      fItem.mesh.visible = show;
      if (show) {
        fItem.mesh.position.set(
          fItem.bx + Math.sin(tSec * 12 + fItem.phase) * 0.07,
          fItem.by + Math.cos(tSec * 11 + fItem.phase) * 0.07,
          fItem.bz + Math.sin(tSec * 10 + fItem.phase) * 0.06
        );
        if (fItem.mesh.userData && fItem.mesh.userData.tailPivot) {
          fItem.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 20 + fItem.phase) * 0.48;
        }
      }
    });
    // 주변 16마리 물고기들이 나선형으로 그물 속으로 몰려듦!
    st.swarmFishes.forEach((sf) => {
      const localU = Math.max(0, Math.min(1, (u - sf.delay) / Math.max(0.25, 0.88 - sf.delay)));
      if (localU <= 0 || localU >= 0.98) {
        sf.mesh.visible = false;
      } else {
        sf.mesh.visible = true;
        const r = sf.startDist * (1.0 - localU);
        const a = sf.startAngle + localU * 2.4;
        const fx = st.netWorldPos.x + Math.cos(a) * r;
        const fz = st.netWorldPos.z + Math.sin(a) * r;
        sf.mesh.position.set(fx, -0.78 + Math.sin(localU * Math.PI) * 0.55, fz);
        sf.mesh.rotation.y = Math.atan2(st.netWorldPos.x - fx, st.netWorldPos.z - fz);
        if (sf.mesh.userData && sf.mesh.userData.tailPivot) {
          sf.mesh.userData.tailPivot.rotation.y = Math.sin(tSec * 22 + sf.phase) * 0.5;
        }
      }
    });
    updateMiracleRopeBundle(st.tearingNetRopes, ship, st.netWorldPos, netSc, 0.25 + u * 0.25, st, now);

    if (st.peterMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.peterMesh, dt, now, 'pull_net', { intensity: 0.4 + u * 0.4 });
    }
    syncPlayerOntoShipDeck(st, 2.55, 0.06, -0.4, Math.PI * 0.5, ship ? ship.rotation.z : 0);

    if (u >= 1.0) {
      st.swarmFishes.forEach(sf => { if (sf.mesh) sf.mesh.visible = false; });
      const holdParams = getMiracleStage1CoopParams();
      // Step 7: 그물 잡기 유지 연타 게임 시작! (0%에서 시작 · 시작 유예 후 쉬면 게이지 감소 → 게임오버)
      st.phase = 'hold_net_tap';
      st.phaseTimer = 0;
      st.holdGauge = 0.0;
      st.holdArmed = false;
      st.holdGraceTimer = holdParams.holdGrace;
      st.holdSustainProgress = 0;
      st.holdTapImpulse = 0;
      st.lastHoldTapTime = performance.now();
      st.holdIdleSec = 0;
      playSfx('thunder');
      syncMiracleStage1HudControlsVisibility();
      syncMiracleStage1UI();
      updateStageHUD();
      showToast('✊ 0%에서 시작해요! 지금 바로 빠르게 연타해서 그물을 붙잡고 있으세요!');
    }
    return;
  }

  // Step 7: 그물 잡기 유지 연타 (0% 시작 · 쉬면 게이지 감소 → 게임오버 / 55% 이상 유지 시 그물 팽창 + 배 기울기!)
  if (st.phase === 'hold_net_tap') {
    const params = getMiracleStage1CoopParams();
    st.holdGraceTimer = Math.max(0, (st.holdGraceTimer || 0) - dt);
    if (!st.holdArmed && (st.holdGauge >= 0.15 || st.holdGraceTimer <= 0)) {
      st.holdArmed = true;
    }
    st.holdTapImpulse = Math.max(0, (st.holdTapImpulse || 0) - dt * 2.2);
    st.holdIdleSec = (st.holdIdleSec || 0) + dt;
    const rawDrainMult = st.holdIdleSec > 0.28 ? (params.holdIdleMult || 1.30) : 1.0;
    const drainMult = st.isHoldingNetBtn ? (rawDrainMult * 0.58) : rawDrainMult;
    if (st.holdGauge > 0) {
      st.holdGauge = Math.max(0, st.holdGauge - params.holdDrain * drainMult * dt);
    }

    // 게이지가 0이 되면 게임오버! (단, 0% 시작 직후 초반 유예 동안은 즉시 종료 방지)
    if (st.holdArmed && st.holdGauge <= 0.001) {
      openMiracleStage1NetLostRetryModal();
      return;
    }

    // 수준별 기준선(유치 40% · 유년 50% · 소년 55%) 이상으로 유지할 때 그물이 커지고 배가 기울어짐
    if (st.holdGauge >= (params.holdThreshold || 0.50)) {
      st.holdSustainProgress = Math.min(1.0, st.holdSustainProgress + dt / params.swellDur);
    }

    const sProg = st.holdSustainProgress;
    const targetTilt = -(0.10 + sProg * 0.26); // 최대 -0.36 rad (약 -20.6도 급격히 우현 기울어짐!)
    st.boatRollTilt = THREE.MathUtils.lerp(st.boatRollTilt, targetTilt, Math.min(1, dt * 4.5));
    const vib = Math.sin(now * 0.036) * (0.012 + sProg * 0.022);

    if (ship) {
      ship.position.y = Math.sin(now * 0.005) * 0.16 - sProg * 0.24;
      ship.rotation.z = st.boatRollTilt + vib;
      ship.updateMatrixWorld(true);
      st.netWorldPos.set(6.2, -0.52 - sProg * 0.18, -0.8);
      ship.localToWorld(st.netWorldPos);
      st.netWorldPos.y = -0.52 - sProg * 0.14;
    }

    const netSc = 1.18 + sProg * 0.96 + Math.sin(now * 0.022) * 0.05;
    if (st.tearingNetGroup) {
      st.tearingNetGroup.visible = true;
      st.tearingNetGroup.position.copy(st.netWorldPos);
      st.tearingNetGroup.scale.set(netSc, netSc * 0.92, netSc);
    }
    st.tearingNetFishes.forEach(fItem => {
      fItem.mesh.visible = true;
      fItem.mesh.position.set(
        fItem.bx + Math.sin(tSec * 16 + fItem.phase) * 0.11,
        fItem.by + Math.cos(tSec * 14 + fItem.phase) * 0.10,
        fItem.bz + Math.sin(tSec * 13 + fItem.phase) * 0.08
      );
      fItem.mesh.rotation.z = Math.sin(tSec * 20 + fItem.phase) * 0.5;
    });
    if (st.tearingNetRopeMat) {
      st.tearingNetRopeMat.color.setHex(0xd6b88d).lerp(new THREE.Color(0xef4444), sProg);
      st.tearingNetRopeMat.emissive.setHex(sProg > 0.55 ? 0x7f1d1d : 0x000000);
    }
    updateMiracleRopeBundle(st.tearingNetRopes, ship, st.netWorldPos, netSc, 0.4 + sProg * 0.6, st, now);

    if (st.peterMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.peterMesh, dt, now, 'pull_net', { intensity: 0.7 + sProg * 0.6 + st.holdTapImpulse });
    }
    syncPlayerOntoShipDeck(st, 2.55, 0.06, -0.4, Math.PI * 0.5, ship ? ship.rotation.z : 0);
    window.__ep4SkipArmAnimThisFrame = true;
    if (playerLimbs && playerLimbs.lArm && playerLimbs.rArm) {
      const pullBob = Math.sin(now * 0.024) * 0.25 + st.holdTapImpulse * 0.85;
      playerLimbs.lArm.rotation.x = -1.35 - pullBob;
      playerLimbs.rArm.rotation.x = -1.35 - pullBob;
    }

    syncMiracleStage1UI();

    if (sProg >= 1.0) {
      // Step 8: 배가 뒤집힐 듯 기울자 베드로가 야고보·요한의 동업자 배에 소리침!
      st.phase = 'call_partners';
      st.phaseTimer = 0;
      st.partnerArrived = false;
      st.partnerProgress = 0;
      st._partnerShoutDone = false;
      st._partnerShoutEndedAt = -1;
      if (st.partnerBoatGroup) st.partnerBoatGroup.visible = true;
      playSfx('rescue');
      syncMiracleStage1HudControlsVisibility();
      syncMiracleStage1UI();
      updateStageHUD();
      speakMiracleStage1Line(
        '야고보, 요한! 도와줘! 배가 뒤집힐 것 같아!',
        MIRACLE_STAGE1_VOICE_FILES.peter04,
        () => {
          if (miracleActiveMiniState === st && st.phase === 'call_partners') {
            st._partnerShoutDone = true;
            st._partnerShoutEndedAt = st.phaseTimer || 0;
          }
        }
      );
    }
    return;
  }

  // Step 8: 베드로의 외침 + 야고보·요한의 조금 작은 배가 그물 반대편으로 접근!
  if (st.phase === 'call_partners') {
    const u = Math.min(1.0, st.phaseTimer / 3.6);
    const easeU = 1.0 - Math.pow(1.0 - u, 3);
    st.partnerProgress = easeU;

    if (ship) {
      ship.position.y = Math.sin(now * 0.004) * 0.14 - 0.24;
      ship.rotation.z = THREE.MathUtils.lerp(-0.36, -0.26, easeU) + Math.sin(now * 0.02) * 0.015;
      ship.updateMatrixWorld(true);
      st.netWorldPos.set(6.2, -0.62, -0.8);
      ship.localToWorld(st.netWorldPos);
      st.netWorldPos.y = -0.62;
    }

    const netSc = 2.12 + Math.sin(now * 0.02) * 0.05;
    if (st.tearingNetGroup) {
      st.tearingNetGroup.position.copy(st.netWorldPos);
      st.tearingNetGroup.scale.set(netSc, netSc * 0.92, netSc);
    }
    updateMiracleRopeBundle(st.tearingNetRopes, ship, st.netWorldPos, netSc, 0.9, st, now);

    // 동업자 배가 먼 곳에서 그물 반대편으로 노를 저어 접근!
    if (st.partnerBoatGroup && ship) {
      const localP = new THREE.Vector3().lerpVectors(st.partnerBoatStartLocal, st.partnerBoatEndLocal, easeU);
      const worldP = localP.clone();
      ship.localToWorld(worldP);
      st.partnerBoatGroup.position.set(worldP.x, Math.sin(now * 0.004 + 1.0) * 0.12, worldP.z);
      st.partnerBoatGroup.rotation.y = st.boatHeading + THREE.MathUtils.lerp(-0.65, 0.0, easeU);
      st.partnerBoatGroup.rotation.z = THREE.MathUtils.lerp(0, 0.14, easeU);
      const rowEff = u < 0.92 ? 0.95 : 0;
      animateGalileeBoatOars(st.partnerOarPivots, st.partnerRudderPivot, now, dt, rowEff, rowEff, 0);
      if (st.jamesMesh) {
        if (u < 0.85 && st.partnerOarPivots && st.partnerOarPivots.left && st.partnerOarPivots.left[0]) {
          st.jamesMesh.position.set(-2.06, 0.06, -1.46);
          st.jamesMesh.rotation.y = 0;
          applyRowingOarHandIK(st.jamesMesh, st.jamesMesh.userData, st.partnerOarPivots.left[0].pivot, false, st.partnerBoatGroup);
        } else {
          resetActorRowingArmIK(st.jamesMesh, st.jamesMesh.userData, false);
          st.jamesMesh.rotation.y = -Math.PI * 0.5;
          if (typeof window.updateDiscipleSmoothPose === 'function') {
            window.updateDiscipleSmoothPose(st.jamesMesh, dt, now, 'shout');
          }
        }
      }
      if (st.johnMesh) {
        if (u < 0.85 && st.partnerOarPivots && st.partnerOarPivots.left && st.partnerOarPivots.left[1]) {
          st.johnMesh.position.set(-2.04, 0.06, 1.94);
          st.johnMesh.rotation.y = 0;
          applyRowingOarHandIK(st.johnMesh, st.johnMesh.userData, st.partnerOarPivots.left[1].pivot, false, st.partnerBoatGroup);
        } else {
          resetActorRowingArmIK(st.johnMesh, st.johnMesh.userData, false);
          st.johnMesh.rotation.y = -Math.PI * 0.5;
          if (typeof window.updateDiscipleSmoothPose === 'function') {
            window.updateDiscipleSmoothPose(st.johnMesh, dt, now, 'shout');
          }
        }
      }
    }

    if (st.peterMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.peterMesh, dt, now, 'shout');
    }
    syncPlayerOntoShipDeck(st, 2.55, 0.06, -0.4, Math.PI * 0.5, ship ? ship.rotation.z : 0);

    if (u >= 1.0 && !st.partnerArrived) {
      st.partnerArrived = true;
      updateMiracleRopeBundle(st.partnerNetRopes, st.partnerBoatGroup, st.netWorldPos, netSc, 0.75, st, now);
      syncMiracleStage1UI();
    }
    // 도착 후 최소 4.4초 + 베드로 외침 MP3/TTS 완료(onEnd) 후 0.35초 여운을 기다렸다가 Step 9 돌입 (최대 9.0초 안전장치)
    const shoutReadyByDone = Boolean(
      st._partnerShoutDone &&
      st.phaseTimer >= Math.max(4.4, (st._partnerShoutEndedAt >= 0 ? st._partnerShoutEndedAt + 0.35 : 4.4))
    );
    if (shoutReadyByDone || st.phaseTimer >= 9.0) {
      window.advanceMiracleStage1Cinema();
    }
    return;
  }

  // Step 9: 두 배가 함께 그물 끌어올리기 (유치-유년-소년 레벨 구분 연타! 소년반은 1차 그물잡기와 동급 연속 줄다리기 저항!)
  if (st.phase === 'coop_haul_tap') {
    const params = getMiracleStage1CoopParams();
    st.coopTapImpulse = Math.max(0, (st.coopTapImpulse || 0) - dt * 2.2);
    st.coopIdleSec = (st.coopIdleSec || 0) + dt;
    const coopDrainMult = st.coopIdleSec > 0.28 ? (params.coopIdleMult || 1.32) : 1.0;
    if (st.coopProgress < 0.995 && st.coopProgress > 0.02) {
      st.coopProgress = Math.max(0.02, st.coopProgress - params.decayRate * coopDrainMult * dt);
    }

    const cp = st.coopProgress;
    if (ship) {
      ship.position.y = Math.sin(now * 0.004) * 0.14 - (0.24 * (1 - cp * 0.4));
      ship.rotation.z = THREE.MathUtils.lerp(-0.26, -0.08, cp) + Math.sin(now * 0.018) * 0.018;
      ship.updateMatrixWorld(true);
      st.netWorldPos.set(6.2, -0.65 + cp * 2.55, -0.8);
      ship.localToWorld(st.netWorldPos);
      st.netWorldPos.y = -0.65 + cp * 2.55;
    }
    if (st.partnerBoatGroup && ship) {
      const worldP = st.partnerBoatEndLocal.clone();
      ship.localToWorld(worldP);
      st.partnerBoatGroup.position.set(worldP.x, Math.sin(now * 0.004 + 0.8) * 0.13 - (0.16 * (1 - cp * 0.4)), worldP.z);
      st.partnerBoatGroup.rotation.y = st.boatHeading;
      st.partnerBoatGroup.rotation.z = THREE.MathUtils.lerp(0.20, 0.06, cp) - Math.sin(now * 0.018) * 0.016;
      animateGalileeBoatOars(st.partnerOarPivots, st.partnerRudderPivot, now, dt, 0, 0, 0);
    }

    const netSc = 2.08 - cp * 0.25 + Math.sin(now * 0.025) * 0.05;
    if (st.tearingNetGroup) {
      st.tearingNetGroup.position.copy(st.netWorldPos);
      st.tearingNetGroup.scale.set(netSc, netSc * 0.92, netSc);
    }
    st.tearingNetFishes.forEach(fItem => {
      fItem.mesh.position.set(
        fItem.bx + Math.sin(tSec * 16 + fItem.phase) * 0.10,
        fItem.by + Math.cos(tSec * 14 + fItem.phase) * 0.09,
        fItem.bz + Math.sin(tSec * 12 + fItem.phase) * 0.08
      );
      fItem.mesh.rotation.z = Math.sin(tSec * 22 + fItem.phase) * 0.48;
    });
    if (st.tearingNetRopeMat) {
      st.tearingNetRopeMat.color.setHex(0xf59e0b).lerp(new THREE.Color(0x22c55e), cp);
      st.tearingNetRopeMat.emissive.setHex(0x000000);
    }
    updateMiracleRopeBundle(st.tearingNetRopes, ship, st.netWorldPos, netSc, 0.8 + Math.min(0.2, st.coopTapImpulse * 0.35), st, now);
    updateMiracleRopeBundle(st.partnerNetRopes, st.partnerBoatGroup, st.netWorldPos, netSc, 0.8 + Math.min(0.2, st.coopTapImpulse * 0.35), st, now);

    // 4명(베드로·야고보·요한·플레이어) 모두 힘껏 협동 당기기 애니메이션!
    const pullInt = 0.85 + st.coopTapImpulse * 1.1;
    if (typeof window.updateDiscipleSmoothPose === 'function') {
      if (st.peterMesh) window.updateDiscipleSmoothPose(st.peterMesh, dt, now, 'pull_net', { intensity: pullInt });
      if (st.jamesMesh) window.updateDiscipleSmoothPose(st.jamesMesh, dt, now, 'pull_net', { intensity: pullInt });
      if (st.johnMesh)  window.updateDiscipleSmoothPose(st.johnMesh,  dt, now, 'pull_net', { intensity: pullInt });
    }
    syncPlayerOntoShipDeck(st, 2.55, 0.06, -0.4, Math.PI * 0.5, ship ? ship.rotation.z : 0);
    window.__ep4SkipArmAnimThisFrame = true;
    if (playerLimbs && playerLimbs.lArm && playerLimbs.rArm) {
      const pullBob = Math.sin(now * 0.024) * 0.28 + st.coopTapImpulse * 0.9;
      playerLimbs.lArm.rotation.x = -1.30 - pullBob;
      playerLimbs.rArm.rotation.x = -1.30 - pullBob;
    }

    syncMiracleStage1UI();

    if (cp >= 0.995) {
      // Step 10: 두 배 모두 물고기가 넘치도록 가득 참! (연타 오터치 방지 2.6초 가드 후 수동 전환 대기)
      st.phase = 'boats_full_celebration';
      st.phaseTimer = 0;
      st.fullBoatMinViewSec = 2.6;
      st.fullBoatReadyToAdvance = false;
      st._fullBoatRippleTimer = 0;
      st._lastCinemaAdvanceAt = performance.now();
      if (st.tearingNetGroup) st.tearingNetGroup.visible = false;
      hideMiracleRopeBundle(st.tearingNetRopes);
      hideMiracleRopeBundle(st.partnerNetRopes);

      populateBoatFishPile(st.fishPileGroup, 96, 3.25, 6.2, {
        moundH: 1.36, gunwaleY: 1.04, minZ: -7.2, maxZ: 5.8, animateTopCount: 28, leapingCount: 5, seed: 11
      });
      populateBoatFishPile(st.partnerFishPileGroup, 68, 2.45, 4.9, {
        moundH: 1.22, gunwaleY: 0.96, minZ: -5.6, maxZ: 5.2, animateTopCount: 22, leapingCount: 4, seed: 29
      });
      if (st.fishPileGroup) st.fishPileGroup.scale.set(1.0, 0.16, 1.0);
      if (st.partnerFishPileGroup) st.partnerFishPileGroup.scale.set(1.0, 0.16, 1.0);
      playSfx('clear');
      syncMiracleStage1HudControlsVisibility();
      syncMiracleStage1UI();
      updateStageHUD();
    }
    return;
  }

  // Step 10: 두 배 모두 물고기 만선 축하 연출 (물고기 차오름·배 가라앉음 + 수동 버튼으로 해변 전환)
  if (st.phase === 'boats_full_celebration') {
    const minViewSec = st.fullBoatMinViewSec || 2.6;
    const fillU = Math.min(1.0, st.phaseTimer / 2.2);
    const fillEase = 1.0 - Math.pow(1.0 - fillU, 3);
    animateBoatFishPile(st.fishPileGroup, tSec, fillEase);
    animateBoatFishPile(st.partnerFishPileGroup, tSec, fillEase);

    if (ship) {
      ship.position.y = THREE.MathUtils.lerp(-0.14, -0.54, fillEase) + Math.sin(now * 0.0028) * 0.08; // 만선 무게로 뱃전이 낮게 가라앉음
      ship.rotation.z = THREE.MathUtils.lerp(ship.rotation.z, Math.sin(now * 0.0022) * 0.032, dt * 3.0);
    }
    if (st.partnerBoatGroup && ship) {
      const worldP = st.partnerBoatEndLocal.clone();
      ship.updateMatrixWorld(true);
      ship.localToWorld(worldP);
      st.partnerBoatGroup.position.set(
        worldP.x,
        THREE.MathUtils.lerp(-0.12, -0.48, fillEase) + Math.sin(now * 0.0028 + 1.0) * 0.08,
        worldP.z
      );
      st.partnerBoatGroup.rotation.z = THREE.MathUtils.lerp(st.partnerBoatGroup.rotation.z, Math.sin(now * 0.0022 + 0.6) * 0.032, dt * 3.0);
    }
    if (st.phaseTimer < 3.0 && ship) {
      st._fullBoatRippleTimer = (st._fullBoatRippleTimer || 0) + dt;
      if (st._fullBoatRippleTimer >= 0.44) {
        st._fullBoatRippleTimer = 0;
        const spawnBoatRipple = (bx, bz, radStart) => {
          const rMesh = new THREE.Mesh(
            new THREE.RingGeometry(radStart, radStart + 0.75, 18),
            new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.56, depthWrite: false })
          );
          rMesh.rotation.x = -Math.PI / 2;
          rMesh.renderOrder = 2;
          rMesh.position.set(bx, -0.94, bz);
          worldGroup.add(rMesh);
          st.wakeRings.push({ mesh: rMesh, age: 0, life: 1.3 });
        };
        spawnBoatRipple(ship.position.x, ship.position.z, 3.6);
        if (st.partnerBoatGroup) {
          spawnBoatRipple(st.partnerBoatGroup.position.x, st.partnerBoatGroup.position.z, 2.8);
        }
      }
    }
    if (typeof window.updateDiscipleSmoothPose === 'function') {
      if (st.peterMesh) window.updateDiscipleSmoothPose(st.peterMesh, dt, now, 'celebrate');
      if (st.jamesMesh) window.updateDiscipleSmoothPose(st.jamesMesh, dt, now, 'celebrate');
      if (st.johnMesh)  window.updateDiscipleSmoothPose(st.johnMesh,  dt, now, 'celebrate');
      if (st.jesusMesh) window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'bless');
    }
    syncPlayerOntoShipDeck(st, 2.35, 0.06, -0.4, Math.PI * 0.35, ship ? ship.rotation.z : 0);
    window.__ep4SkipArmAnimThisFrame = true;
    if (playerLimbs && playerLimbs.lArm && playerLimbs.rArm) {
      playerLimbs.lArm.rotation.x = -2.35 + Math.sin(now * 0.012) * 0.22;
      playerLimbs.rArm.rotation.x = -2.35 - Math.sin(now * 0.012) * 0.22;
    }
    if (!st.fullBoatReadyToAdvance && st.phaseTimer >= minViewSec) {
      st.fullBoatReadyToAdvance = true;
      syncMiracleStage1UI();
    }
    return;
  }

  // Step 11: 갈릴리 해변에서 예수님의 제자 부르심
  if (st.phase === 'beach_calling') {
    if (typeof window.updateDiscipleSmoothPose === 'function') {
      if (st.beachJesusMesh) window.updateDiscipleSmoothPose(st.beachJesusMesh, dt, now, 'bless');
      if (st.beachPeterMesh) window.updateDiscipleSmoothPose(st.beachPeterMesh, dt, now, 'idle');
      if (st.beachJamesMesh) window.updateDiscipleSmoothPose(st.beachJamesMesh, dt, now, 'idle');
      if (st.beachJohnMesh)  window.updateDiscipleSmoothPose(st.beachJohnMesh,  dt, now, 'idle');
    }
    return;
  }

  // Step 12: 배와 그물을 뒤로하고 베드로·야고보·요한·플레이어가 예수님 뒤를 천천히 따라 걸어감 + 5줄 내레이션
  if (st.phase === 'beach_follow_narration') {
    st.narrationLineTimer = (st.narrationLineTimer || 0) + dt;
    st.beachWalkDist = Math.min(52.0, (st.beachWalkDist || 0) + dt * 0.78);
    const wd = st.beachWalkDist;

    // 예수님이 해변 길을 따라 남쪽(+Z)으로 천천히 걸어가시고 세 제자 및 플레이어가 내레이션이 끝날 때까지 계속 뒤따름
    const followT = Math.min(1.0, st.phaseTimer / 2.2);
    if (st.beachJesusMesh) {
      const jx = 30.8;
      const jz = -1.8 + wd;
      const jy = getGalileeBeachCallingGroundHeight(jx, jz) + 0.012;
      st.beachJesusMesh.position.set(jx, jy, jz);
      st.beachJesusMesh.rotation.y = lerpAngle(st.beachJesusMesh.rotation.y, 0, dt * 4.5);
      if (typeof window.updateDiscipleSmoothPose === 'function') {
        window.updateDiscipleSmoothPose(st.beachJesusMesh, dt, now, 'walk', { speed: 0.62 });
      }
    }
    const moveDisciple = (mesh, startX, targetX, startZ, targetZOff, spd) => {
      if (!mesh) return;
      const nx = THREE.MathUtils.lerp(startX, targetX, followT);
      const nz = startZ + Math.max(0, wd - 0.35) + targetZOff * followT;
      const ny = getGalileeBeachCallingGroundHeight(nx, nz) + 0.012;
      mesh.position.set(nx, ny, nz);
      mesh.rotation.y = lerpAngle(mesh.rotation.y, 0.05 * (targetX - nx), dt * 4.0);
      if (typeof window.updateDiscipleSmoothPose === 'function') {
        window.updateDiscipleSmoothPose(mesh, dt, now, 'walk', { speed: spd });
      }
    };
    moveDisciple(st.beachPeterMesh, 27.8, 30.5, -3.2, -0.7, 0.63);
    moveDisciple(st.beachJamesMesh, 27.3, 29.3, -1.8, -3.5, 0.60);
    moveDisciple(st.beachJohnMesh,  27.8, 31.6, -0.3, -5.2, 0.62);

    // 플레이어도 제자들 뒤에서 지형 높이에 맞춰 다리·팔을 저으며 함께 걸어감
    const plX = THREE.MathUtils.lerp(28.8, 30.5, followT);
    const plZ = -5.4 + Math.max(0, wd - 1.2);
    const plY = getGalileeBeachCallingGroundHeight(plX, plZ) + 0.012;
    playerPos.set(plX, plY, plZ);
    lastGroundedY = plY;
    playerFacing = lerpAngle(playerFacing, 0, dt * 4.0);
    window.__ep4ForcedWalkSpeed = (st.beachWalkDist < 51.8) ? 2.35 : 0;
    if (playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.y = playerFacing;
    }

    // MP3 재생 중이면 자연 종료(onended)를 우선 대기하고, 미재생/오류 환경에서만 안전 자동 진행!
    const activeNarAud = window.__activeNpcAudio;
    const isNarMp3Playing = Boolean(activeNarAud && !activeNarAud.paused && !activeNarAud.ended && activeNarAud.readyState >= 2);
    const safeMaxNarWait = isNarMp3Playing ? 18.0 : 5.8;
    if (st.narrationLineTimer >= safeMaxNarWait) {
      advanceGalileeBeachNarrationLine(st, (st.narrationIdx || 0) + 1);
    }
    return;
  }

  // Step 13~14: 화이트 전환(white_out) → 마가복음 1장 17절 클리어 모달!
  if (st.phase === 'white_out') {
    const u = Math.min(1.0, st.phaseTimer / 1.15);
    const wf = document.getElementById('white-fade');
    if (wf) wf.style.opacity = String(u.toFixed(3));
    if (st.phaseTimer >= 1.25 && !st._whiteOutCompleted) {
      st._whiteOutCompleted = true;
      miracleMainStagesCleared[1] = true;
      unlockMiracleNotebookEntry('mir_fish', true);
      saveMiracleNotebookProgress();
      if (typeof window.recordMiracleMissionCompleted === 'function') {
        window.recordMiracleMissionCompleted('main_1', { deferPopup: true });
      }
      openStageClearModal(1);
      if (_s1WhiteOutFadeTimer) { clearTimeout(_s1WhiteOutFadeTimer); _s1WhiteOutFadeTimer = null; }
      _s1WhiteOutFadeTimer = setTimeout(() => {
        _s1WhiteOutFadeTimer = null;
        if (st) st._whiteOutFadeTimer = null;
        if (wf) wf.style.opacity = '0';
      }, 280);
      st._whiteOutFadeTimer = _s1WhiteOutFadeTimer;
    }
  }
}


// =========================================================================
// 2-C. [스테이지 1 공용 카메라 컨트롤러] 주간 12페이즈 & 야간 풍랑 전용 시네마틱 카메라
// =========================================================================
window.applyMiracleStage1Camera = function (cam, aspect) {
  const st = miracleActiveMiniState;
  if (!st || !cam) return false;

  const isPortrait = aspect < 1.0;
  const distScale = isPortrait ? Math.min(1.52, 0.90 + 0.38 / aspect) : (aspect < 1.3 ? 1.08 : 1.0);

  if (miracleSubMode !== 'main1_galilee') return false;

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  let lerpAlpha = 0.085;
  const ship = st.boatRootGroup;

  const shipToWorld = (lx, ly, lz, out) => {
    if (!ship) return out.set(lx, ly, lz);
    ship.updateMatrixWorld(true);
    out.set(lx, ly, lz);
    return ship.localToWorld(out);
  };

  const ph = st.phase;
  if (ph === 'intro_jesus') {
    // 플레이어(2.45, 2.15)와 마스트(-3.4)가 전혀 가리지 않는 따뜻한 예수님 사선 클로즈업
    shipToWorld(-2.25 * distScale, 2.75, 2.55, desiredPos);
    shipToWorld(0.0, 1.72, 7.6, desiredLook);
    lerpAlpha = 0.09;
  } else if (ph === 'intro_peter') {
    // 좌현(-X) 개방 공간에서 베드로를 비춰 중앙 마스트(0, -3.4) 및 플레이어(+2.45, +2.15) 가림 원천 차단!
    const dExtra = Math.max(0, distScale - 1.0);
    shipToWorld(-2.35 - dExtra * 0.95, 2.16 + dExtra * 0.32, -1.45 + dExtra * 1.65, desiredPos);
    shipToWorld(-1.25, 1.48, -4.40, desiredLook);
    lerpAlpha = 0.09;
  } else if (ph === 'sail_to_deep') {
    // 1세기 어선 선미 뒤쪽 상공 추적 카메라 (노 젓기 + 선수 나침반 화살표 + 전방 깊은 바다 비콘 조망)
    shipToWorld(0, 11.2 * distScale, 18.8 * distScale, desiredPos);
    shipToWorld(0, 1.2, -11.5, desiredLook);
    lerpAlpha = 0.11;
  } else if (ph === 'cast_net') {
    shipToWorld(6.5 * distScale, 10.6 * distScale, 13.6 * distScale, desiredPos);
    if (st.targetFishPos && st.targetFishPos.lengthSq() > 0.01) {
      desiredLook.set(
        playerPos.x * 0.42 + st.targetFishPos.x * 0.58,
        0.2,
        playerPos.z * 0.52 + st.targetFishPos.z * 0.48
      );
    } else {
      shipToWorld(6.0, 0.2, -0.8, desiredLook);
    }
    lerpAlpha = 0.10;
  } else if (ph === 'fish_gathering') {
    shipToWorld(8.2 * distScale, 7.2 * distScale, 10.2 * distScale, desiredPos);
    desiredLook.copy(st.netWorldPos).add(new THREE.Vector3(0, 0.25, 0));
    lerpAlpha = 0.08;
  } else if (ph === 'hold_net_tap') {
    // 배의 기울기와 거대해지는 그물이 한눈에 보이는 드라마틱 측면 앵글
    shipToWorld(9.4 * distScale, 6.8 * distScale, 11.4 * distScale, desiredPos);
    shipToWorld(3.8, 0.5, -0.8, desiredLook);
    lerpAlpha = 0.09;
  } else if (ph === 'call_partners') {
    // 베드로의 배 + 다가오는 야고보·요한의 배를 함께 담는 와이드 투샷
    shipToWorld(7.8 * distScale, 9.6 * distScale, 17.8 * distScale, desiredPos);
    shipToWorld(6.8, 0.8, -2.5, desiredLook);
    lerpAlpha = 0.075;
  } else if (ph === 'coop_haul_tap') {
    // 두 배 사이 중앙의 거대 그물과 4명의 협동 당기기를 선명하게 담는 균형 앵글
    shipToWorld(6.4 * distScale, 9.2 * distScale, 15.6 * distScale, desiredPos);
    shipToWorld(6.2, 0.9, -0.8, desiredLook);
    lerpAlpha = 0.085;
  } else if (ph === 'boats_full_celebration') {
    const sweep = Math.sin(st.phaseTimer * 0.32) * 0.56;
    const zoomPull = THREE.MathUtils.lerp(0.86, 1.0, Math.min(1.0, st.phaseTimer / 2.4));
    shipToWorld(
      6.0 + Math.sin(sweep) * 12.6 * distScale * zoomPull,
      (11.4 + Math.cos(sweep) * 1.1) * distScale * zoomPull,
      -0.4 + Math.cos(sweep) * 14.4 * distScale * zoomPull,
      desiredPos
    );
    shipToWorld(6.0, 1.05, -0.4, desiredLook);
    lerpAlpha = 0.068;
  } else if (ph === 'beach_calling') {
    // 오픈월드 스타일 갈릴리 바닷가: 예수님·세 제자 + 뒤편 선착장·만선 두 배·갈대·바다가 함께 보이는 황금 구도!
    desiredPos.set(30.4 + 4.4 * distScale, 4.3 * distScale, -10.4 * distScale);
    desiredLook.set(27.8, 1.48, -1.8);
    lerpAlpha = 0.08;
  } else if (ph === 'beach_follow_narration') {
    // 예수님 뒤를 따르는 베드로·야고보·요한과 멀어져 가는 선착장·배·그물을 함께 담는 영화적 트래킹 샷!
    const jz = st.beachJesusMesh ? st.beachJesusMesh.position.z : -1.8;
    desiredPos.set(36.4 + 2.2 * distScale, 5.2 * distScale, jz - 9.2 * distScale);
    desiredLook.set(28.6, 1.50, jz - 1.4);
    lerpAlpha = 0.065;
  } else if (ph === 'white_out') {
    const jz = st.beachJesusMesh ? st.beachJesusMesh.position.z : 14;
    desiredPos.set(36.2, 6.2 + st.phaseTimer * 4.0, jz - 8.5);
    desiredLook.set(29.8, 2.2 + st.phaseTimer * 1.5, jz + 2.0);
    lerpAlpha = 0.06;
  }

  if (!st._camInitialized || st._camSnapNext) {
    st._camPos.copy(desiredPos);
    st._camLook.copy(desiredLook);
    st._camInitialized = true;
    st._camSnapNext = false;
  } else {
    st._camPos.lerp(desiredPos, lerpAlpha);
    st._camLook.lerp(desiredLook, lerpAlpha);
  }
  cam.position.copy(st._camPos);
  cam.lookAt(st._camLook);
  return true;
};


// -------------------------------------------------------------------------
// 3. [메인 스테이지 2] 오병이어 사건 (고도화: 두 손 운반 · 소년 동행 · 축사 기도/아멘 · 그룹 식사 컷신 · 12광주리 진열)
// -------------------------------------------------------------------------
const MIRACLE_STAGE2_EAT_GROUPS = [
  { cx:  6.8, cz: -13.5, rad: 2.35 }, // Group 0: 근접 컷신 대표 그룹 (우측 상단)
  { cx: -6.8, cz: -13.5, rad: 2.35 }, // Group 1: 좌측 상단
  { cx: 14.6, cz: -14.8, rad: 2.45 }, // Group 2: 우측 중간
  { cx: -14.6, cz: -14.8, rad: 2.45 }, // Group 3: 좌측 중간
  { cx:  7.6, cz:  -5.5, rad: 2.40 }, // Group 4: 우측 하단
  { cx: -7.6, cz:  -5.5, rad: 2.40 }  // Group 5: 좌측 하단
];

const MIRACLE_STAGE2_DISPLAY_SLOTS = [
  [-2.35, -22.8], [ 2.35, -22.8],
  [-3.35, -22.5], [ 3.35, -22.5],
  [-4.30, -22.1], [ 4.30, -22.1],
  [-2.55, -21.5], [ 2.55, -21.5],
  [-3.55, -21.2], [ 3.55, -21.2],
  [-4.50, -20.8], [ 4.50, -20.8]
];

let _miracleS2KeyBound = false;
let _miracleS2VoiceToken = 0;

const MIRACLE_STAGE2_VOICE_FILES = {
  boy01: 'assets/voice/ep4_st2_boy01.mp3',
  jesus01: 'assets/voice/ep4_st2_jesus01.mp3',
  narration01: 'assets/voice/ep4_st2_narration01.mp3',
  narration02: 'assets/voice/ep4_st2_narration02.mp3',
  narration03: 'assets/voice/ep4_st2_narration03.mp3',
  narration04: 'assets/voice/ep4_st2_narration04.mp3'
};

const MIRACLE_STAGE2_ANIMALESE_PROFILES = {
  boy:      { pitch: 1.32, bright: 3.4, vol: 0.048, wave: 'triangle', charMs: 36 },
  jesus:    { pitch: 0.80, bright: 2.3, vol: 0.046, wave: 'sine',     charMs: 44 },
  narrator: { pitch: 0.98, bright: 2.8, vol: 0.042, wave: 'triangle', charMs: 34 }
};

function setStage2FlatYaw(obj, targetX, targetZ) {
  if (!obj) return;
  const yaw = Math.atan2(targetX - obj.position.x, targetZ - obj.position.z);
  obj.rotation.set(0, yaw, 0);
}

const _s2Raycaster = new THREE.Raycaster();
const _s2RayOrigin = new THREE.Vector3();
const _s2RayDown = new THREE.Vector3(0, -1, 0);
const _s2BoyHandL = new THREE.Vector3();
const _s2BoyHandR = new THREE.Vector3();
const _s2BoyHandMid = new THREE.Vector3();

function sampleStage2SurfaceY(x, z, hillMesh) {
  const fallbackY = getMiracleGroundHeight(x, z, 2);
  if (!hillMesh) return fallbackY;
  try {
    _s2RayOrigin.set(x, fallbackY + 25, z);
    _s2Raycaster.set(_s2RayOrigin, _s2RayDown);
    const hits = _s2Raycaster.intersectObject(hillMesh, false);
    if (hits && hits.length > 0 && Number.isFinite(hits[0].point.y)) {
      return hits[0].point.y;
    }
  } catch (e) {}
  return fallbackY;
}

const _s2SlopeUp = new THREE.Vector3(0, 1, 0);
const _s2SlopeN = new THREE.Vector3();
const _s2SlopeQuat = new THREE.Quaternion();

function alignRingToStage2Slope(ringObj, x, z, hillMesh) {
  if (!ringObj) return;
  if (!hillMesh) {
    ringObj.rotation.set(0, 0, 0);
    return;
  }
  const eps = 0.65;
  const yL = sampleStage2SurfaceY(x - eps, z, hillMesh);
  const yR = sampleStage2SurfaceY(x + eps, z, hillMesh);
  const yB = sampleStage2SurfaceY(x, z - eps, hillMesh);
  const yF = sampleStage2SurfaceY(x, z + eps, hillMesh);
  _s2SlopeN.set(yL - yR, eps * 2, yB - yF).normalize();
  if (_s2SlopeN.y < 0.2) _s2SlopeN.set(0, 1, 0);
  _s2SlopeQuat.setFromUnitVectors(_s2SlopeUp, _s2SlopeN);
  ringObj.quaternion.copy(_s2SlopeQuat);
}

function stopMiracleStage2Voice() {
  _miracleS2VoiceToken += 1;
  if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') {
    window.MiracleAnimaleseTyper.stop();
  }
  if (typeof stopMiracleStage1TTS === 'function') {
    stopMiracleStage1TTS();
  }
}

function playMiracleStage2CinemaLine(txtEl, text, voiceKey, speakerKind) {
  stopMiracleStage2Voice();
  const myToken = _miracleS2VoiceToken;
  const safeText = String(text || '');
  const profile = MIRACLE_STAGE2_ANIMALESE_PROFILES[speakerKind] || MIRACLE_STAGE2_ANIMALESE_PROFILES.narrator;

  const startAnimalese = () => {
    if (myToken !== _miracleS2VoiceToken) return;
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.start === 'function' && txtEl) {
      window.MiracleAnimaleseTyper.start(txtEl, safeText, profile);
    } else if (txtEl) {
      txtEl.textContent = safeText;
    }
  };

  if (!safeText) {
    if (txtEl) txtEl.textContent = '';
    return;
  }

  const rawPath = voiceKey ? MIRACLE_STAGE2_VOICE_FILES[voiceKey] : null;
  const cfg = window.EP4_VOICE_CONFIG || {};
  const url = rawPath && (typeof window.resolveEp4VoiceUrl === 'function' ? window.resolveEp4VoiceUrl(rawPath) : rawPath);
  const isKnownMissing = Boolean(url && cfg.missingUrls && cfg.missingUrls.has(url));
  const allowedByMode = Boolean(url) && (cfg.mode !== 'manifest' || (cfg.readyKeys && cfg.readyKeys.has(rawPath)));

  if (!url || isKnownMissing || !allowedByMode) {
    startAnimalese();
    return;
  }

  let finishedOrFallback = false;
  const aud = new Audio(url);
  aud.volume = (typeof window.EP4_VOICE_VOLUME === 'number') ? window.EP4_VOICE_VOLUME : 0.75;
  window.__activeNpcAudio = aud;

  const fallbackToAnimalese = (errOrEvent, markMissing) => {
    if (finishedOrFallback || myToken !== _miracleS2VoiceToken) return;
    const errName = errOrEvent && errOrEvent.name;
    if (errName === 'AbortError') return;
    finishedOrFallback = true;
    try {
      aud.onended = null;
      aud.onerror = null;
      aud.pause();
    } catch (e) {}
    if (window.__activeNpcAudio === aud) window.__activeNpcAudio = null;
    if (markMissing && cfg.missingUrls && errName !== 'NotAllowedError') {
      cfg.missingUrls.add(url);
    }
    startAnimalese();
  };

  aud.onended = () => {
    if (finishedOrFallback) return;
    finishedOrFallback = true;
    if (window.__activeNpcAudio === aud) window.__activeNpcAudio = null;
  };
  aud.onerror = (ev) => {
    fallbackToAnimalese(ev, true);
  };

  if (txtEl) txtEl.textContent = safeText;
  try {
    const p = aud.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        const isPolicy = Boolean(err && (err.name === 'NotAllowedError' || err.name === 'AbortError'));
        fallbackToAnimalese(err, !isPolicy);
      });
    }
  } catch (e) {
    const isPolicy = Boolean(e && (e.name === 'NotAllowedError' || e.name === 'AbortError'));
    fallbackToAnimalese(e, !isPolicy);
  }
}

function createFiveLoavesTwoFishBasketMesh(scale = 1.0, opts = {}) {
  const grp = new THREE.Group();
  const s = scale || 1.0;

  // 직조 갈대 바구니 몸체 + 2줄 테두리 링 + 바닥
  const body = createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.26, 10), '#c27828', 0, 0.13, 0, true);
  const rimTop = createLowPolyMesh(new THREE.TorusGeometry(0.315, 0.036, 5, 12), '#9a5618', 0, 0.26, 0, false);
  rimTop.rotation.x = Math.PI * 0.5;
  const rimMid = createLowPolyMesh(new THREE.TorusGeometry(0.282, 0.022, 4, 12), '#d9933c', 0, 0.15, 0, false);
  rimMid.rotation.x = Math.PI * 0.5;
  const clothPad = createLowPolyMesh(new THREE.CylinderGeometry(0.295, 0.27, 0.05, 10), '#f5ebd6', 0, 0.235, 0, false);
  grp.add(body, rimTop, rimMid, clothPad);

  // 바구니 가장자리에 살짝 드리워진 아마포 보자기 자락 4장
  [[0, 0.30, 0], [0, -0.30, Math.PI], [0.30, 0, Math.PI * 0.5], [-0.30, 0, -Math.PI * 0.5]].forEach(([fx, fz, ry]) => {
    const flap = createLowPolyMesh(new THREE.BoxGeometry(0.20, 0.13, 0.03), '#f5ebd6', fx, 0.22, fz, false);
    flap.rotation.y = ry;
    flap.rotation.x = 0.28;
    grp.add(flap);
  });

  // 보리떡 5개 (황금빛 납작한 보리빵 5덩이를 또렷하게 3+2 배열!)
  const loafSpecs = [
    { x: -0.145, y: 0.285, z: -0.095, col: '#e09a3e', ry:  0.18 },
    { x:  0.000, y: 0.295, z: -0.105, col: '#d4892a', ry: -0.10 },
    { x:  0.145, y: 0.285, z: -0.092, col: '#eab056', ry:  0.25 },
    { x: -0.088, y: 0.302, z:  0.055, col: '#cc7e24', ry: -0.22 },
    { x:  0.088, y: 0.300, z:  0.058, col: '#e6a347', ry:  0.12 }
  ];
  loafSpecs.forEach((lf) => {
    const loaf = createLowPolyMesh(new THREE.DodecahedronGeometry(0.092, 0), lf.col, lf.x, lf.y, lf.z, false);
    loaf.scale.set(1.18, 0.48, 0.96);
    loaf.rotation.y = lf.ry;
    const score = createLowPolyMesh(new THREE.BoxGeometry(0.11, 0.016, 0.018), '#8f5014', lf.x, lf.y + 0.042, lf.z, false);
    score.rotation.y = lf.ry + 0.25;
    grp.add(loaf, score);
  });

  // 갈릴리 물고기 2마리 (떡 위쪽에 나란히 얹어 한눈에 5떡 2고기 식별!)
  const fishConfigs = [
    { x: -0.065, y: 0.355, z: 0.005, col: '#60a5fa', sc: 0.36, ry: 0.36, rz: -0.10 },
    { x:  0.065, y: 0.362, z: 0.060, col: '#38bdf8', sc: 0.34, ry: -0.28, rz: 0.08 }
  ];
  fishConfigs.forEach((fc) => {
    const fish = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(fc.col, fc.sc)
      : createLowPolyMesh(new THREE.ConeGeometry(0.055, 0.24, 5), fc.col, 0, 0, 0, false);
    fish.position.set(fc.x, fc.y, fc.z);
    fish.rotation.set(0.08, fc.ry, fc.rz);
    grp.add(fish);
  });

  if (opts.withGlow) {
    const glowGrp = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.50, 1),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    orb.position.set(0, 0.30, 0);
    glowGrp.add(orb);
    const sparkles = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.062, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffffff : 0xfde047, transparent: true, opacity: 0.90 })
      );
      glowGrp.add(sp);
      sparkles.push({ mesh: sp, ang: (i / 6) * Math.PI * 2 });
    }
    glowGrp.userData = { orb, sparkles };
    glowGrp.visible = false;
    grp.add(glowGrp);
    grp.userData.glowGroup = glowGrp;
  }

  grp.scale.set(s, s, s);
  return grp;
}

function createOverflowingLeftoverBasketMesh(scale = 1.0, opts = {}) {
  const grp = new THREE.Group();
  const s = scale || 1.0;

  const basket = createLowPolyMesh(new THREE.CylinderGeometry(0.46, 0.33, 0.44, 10), '#b86d22', 0, 0.22, 0, true);
  const rim = createLowPolyMesh(new THREE.TorusGeometry(0.455, 0.044, 5, 12), '#8f4f16', 0, 0.44, 0, false);
  rim.rotation.x = Math.PI * 0.5;
  const band = createLowPolyMesh(new THREE.TorusGeometry(0.395, 0.025, 4, 12), '#d9933c', 0, 0.26, 0, false);
  band.rotation.x = Math.PI * 0.5;
  grp.add(basket, rim, band);

  // 양옆 밧줄 손잡이 2개
  [-0.45, 0.45].forEach((hx, hi) => {
    const hdl = createLowPolyMesh(new THREE.TorusGeometry(0.09, 0.022, 4, 8, Math.PI), '#d6b685', hx, 0.44, 0, false);
    hdl.rotation.y = Math.PI * 0.5;
    hdl.rotation.x = hi === 0 ? -0.18 : 0.18;
    grp.add(hdl);
  });

  // 수북이 쌓인 보리떡 조각 & 둥근 빵 8덩이
  const breadCols = ['#eab056', '#d97706', '#fbbf24', '#c27828'];
  const loafOffsets = [
    [-0.18, 0.49, -0.14, 0.16], [0.16, 0.50, -0.13, 0.155],
    [-0.18, 0.50,  0.14, 0.155], [0.18, 0.49,  0.14, 0.15],
    [ 0.00, 0.54,  0.00, 0.18], [-0.05, 0.62, -0.06, 0.14],
    [ 0.10, 0.61,  0.06, 0.13], [ 0.00, 0.68,  0.00, 0.135]
  ];
  loafOffsets.forEach(([lx, ly, lz, rad], idx) => {
    const lf = createLowPolyMesh(new THREE.DodecahedronGeometry(rad, 0), breadCols[idx % breadCols.length], lx, ly, lz, false);
    lf.scale.set(1.16, 0.58, 0.96);
    lf.rotation.y = idx * 0.8;
    grp.add(lf);
  });

  // 위쪽에 얹힌 물고기 2마리
  [-0.12, 0.12].forEach((fx, fi) => {
    const fish = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(fi === 0 ? '#60a5fa' : '#38bdf8', 0.34)
      : createLowPolyMesh(new THREE.ConeGeometry(0.06, 0.24, 4), '#38bdf8', 0, 0, 0, false);
    fish.position.set(fx, 0.64 + fi * 0.04, fi === 0 ? 0.14 : -0.12);
    fish.rotation.set(0.18, fi === 0 ? 0.55 : -0.48, fi === 0 ? -0.15 : 0.15);
    grp.add(fish);
  });

  let ringMesh = null;
  if (opts.withRing !== false) {
    ringMesh = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.24, 22),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
    );
    outerRing.rotation.x = -Math.PI * 0.5;
    outerRing.position.y = 0.06;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.60, 0.78, 22),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    innerRing.rotation.x = -Math.PI * 0.5;
    innerRing.position.y = 0.07;
    ringMesh.add(outerRing, innerRing);
    grp.add(ringMesh);
    grp.userData.ringMesh = ringMesh;
  }

  grp.scale.set(s, s, s);
  return grp;
}

function createGroupFeastPlatterMesh(cx = 0, cz = 0, hillMesh = null) {
  const grp = new THREE.Group();
  const centerY = sampleStage2SurfaceY(cx, cz, hillMesh);
  const localY = (lx, lz) => sampleStage2SurfaceY(cx + lx, cz + lz, hillMesh) - centerY;
  const matLift = 0.09;
  const borderLift = matLift + 0.014;
  const skirtDrop = 0.16;
  const segs = 18;
  const rings = 5;
  const outerR = 1.56;
  const rimInnerR = 1.44;
  const rimOuterR = 1.60;

  // 경사 지형에 밀착되는 분할 직조 돗자리 상면 (CCW → +Y 법선)
  const matPos = [];
  const matUv = [];
  const matIdx = [];
  matPos.push(0, localY(0, 0) + matLift, 0);
  matUv.push(0.5, 0.5);
  for (let r = 1; r <= rings; r++) {
    const rad = (r / rings) * outerR;
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const lx = Math.cos(ang) * rad;
      const lz = Math.sin(ang) * rad;
      matPos.push(lx, localY(lx, lz) + matLift, lz);
      matUv.push(0.5 + lx / (outerR * 2), 0.5 + lz / (outerR * 2));
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < segs; i++) {
    matIdx.push(0, 1 + i + 1, 1 + i);
  }
  for (let r = 1; r < rings; r++) {
    const r0Start = 1 + (r - 1) * stride;
    const r1Start = 1 + r * stride;
    for (let i = 0; i < segs; i++) {
      const p00 = r0Start + i;
      const p01 = r0Start + i + 1;
      const p10 = r1Start + i;
      const p11 = r1Start + i + 1;
      matIdx.push(p00, p01, p10);
      matIdx.push(p01, p11, p10);
    }
  }
  const matGeo = new THREE.BufferGeometry();
  matGeo.setAttribute('position', new THREE.Float32BufferAttribute(matPos, 3));
  matGeo.setAttribute('uv', new THREE.Float32BufferAttribute(matUv, 2));
  matGeo.setIndex(matIdx);
  matGeo.computeVertexNormals();

  const matMaterial = (typeof getWovenStrawMatMaterial === 'function')
    ? getWovenStrawMatMaterial()
    : matLowPoly('#d6b87c');
  const picnicMat = new THREE.Mesh(matGeo, matMaterial);
  picnicMat.receiveShadow = true;
  grp.add(picnicMat);

  // 지형에 맞춘 테두리 리본 밴드 (CCW → +Y 법선)
  const rimPos = [];
  const rimIdx = [];
  for (let i = 0; i <= segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const ix = c * rimInnerR, iz = s * rimInnerR;
    const ox = c * rimOuterR, oz = s * rimOuterR;
    rimPos.push(ix, localY(ix, iz) + borderLift, iz);
    rimPos.push(ox, localY(ox, oz) + borderLift, oz);
  }
  for (let i = 0; i < segs; i++) {
    const p00 = i * 2;
    const p10 = i * 2 + 1;
    const p01 = (i + 1) * 2;
    const p11 = (i + 1) * 2 + 1;
    rimIdx.push(p00, p01, p10);
    rimIdx.push(p01, p11, p10);
  }
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
  rimGeo.setIndex(rimIdx);
  rimGeo.computeVertexNormals();
  const rimBand = new THREE.Mesh(rimGeo, matLowPoly('#c27828'));
  rimBand.receiveShadow = true;
  grp.add(rimBand);

  // 지형 아래로 파고들어 틈을 막는 바깥 스커트 (CCW → +R 바깥 법선)
  const skPos = [];
  const skIdx = [];
  for (let i = 0; i <= segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const ox = Math.cos(ang) * rimOuterR;
    const oz = Math.sin(ang) * rimOuterR;
    const gy = localY(ox, oz);
    skPos.push(ox, gy + borderLift, oz);
    skPos.push(ox, gy - skirtDrop, oz);
  }
  for (let i = 0; i < segs; i++) {
    const t0 = i * 2;
    const b0 = i * 2 + 1;
    const t1 = (i + 1) * 2;
    const b1 = (i + 1) * 2 + 1;
    skIdx.push(t0, t1, b0);
    skIdx.push(t1, b1, b0);
  }
  const skGeo = new THREE.BufferGeometry();
  skGeo.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
  skGeo.setIndex(skIdx);
  skGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skGeo, matLowPoly('#9a5618'));
  skirtMesh.receiveShadow = true;
  grp.add(skirtMesh);

  // 음식 요소(중앙 광주리·컵 속 물·보리빵)는 foodGroup으로 분리해 12바구니 수집 시 비움 처리
  const foodGroup = new THREE.Group();
  grp.add(foodGroup);
  grp.userData.foodGroup = foodGroup;

  // 소품들도 각각의 (x, z) 표면 높이에 개별 안착
  const centerBasket = createOverflowingLeftoverBasketMesh(0.86, { withRing: false });
  centerBasket.position.set(0, localY(0, 0) + matLift, 0);
  foodGroup.add(centerBasket);

  [[-0.78, 0.42], [0.76, -0.36]].forEach(([px, pz]) => {
    const baseY = localY(px, pz) + matLift;
    const cup = createLowPolyMesh(new THREE.CylinderGeometry(0.095, 0.068, 0.19, 7), '#b86232', px, baseY + 0.095, pz, false);
    const water = createLowPolyMesh(new THREE.CylinderGeometry(0.078, 0.078, 0.02, 7), '#38bdf8', px, baseY + 0.185, pz, false);
    grp.add(cup);
    foodGroup.add(water);
  });

  // 주변에 놓인 추가 보리빵 쟁반 (빈 쟁반은 유지, 빵만 foodGroup 소속)
  const tx = 0.62, tz = 0.54;
  const trayBaseY = localY(tx, tz) + matLift;
  const sideTray = createLowPolyMesh(new THREE.CylinderGeometry(0.36, 0.28, 0.06, 8), '#c28542', tx, trayBaseY + 0.03, tz, false);
  const sideLoaf1 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.11, 0), '#eab056', tx - 0.06, trayBaseY + 0.095, tz - 0.04, false);
  sideLoaf1.scale.set(1.15, 0.55, 0.95);
  const sideLoaf2 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.10, 0), '#d97706', tx + 0.06, trayBaseY + 0.095, tz + 0.04, false);
  sideLoaf2.scale.set(1.15, 0.55, 0.95);
  grp.add(sideTray);
  foodGroup.add(sideLoaf1, sideLoaf2);

  return grp;
}

function createHeavenlyBlessingBeamGroup() {
  const grp = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const outerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.7, 26, 16, 1, true), outerMat);
  outerShaft.position.y = 13;

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const innerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.10, 26, 12, 1, true), innerMat);
  innerShaft.position.y = 13;

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const groundHalo = new THREE.Mesh(new THREE.RingGeometry(0.85, 2.55, 28), haloMat);
  groundHalo.rotation.x = -Math.PI * 0.5;
  groundHalo.position.y = 0.09;

  grp.add(outerShaft, innerShaft, groundHalo);

  const particles = [];
  for (let i = 0; i < 24; i++) {
    const pMat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffffff : 0xfde047,
      transparent: true,
      opacity: 0
    });
    const pMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 + (i % 3) * 0.025, 0), pMat);
    grp.add(pMesh);
    particles.push({
      mesh: pMesh,
      mat: pMat,
      ang: (i / 24) * Math.PI * 2,
      rad: 0.65 + (i % 5) * 0.36,
      speed: 0.55 + (i % 4) * 0.20,
      phase: (i * 0.29) % 1.0
    });
  }

  grp.userData.update = (tSec, intensity) => {
    const k = Math.max(0, Math.min(1, intensity || 0));
    grp.visible = k > 0.01;
    if (!grp.visible) return;
    const pulse = 0.92 + Math.sin(tSec * 4.5) * 0.08;
    outerMat.opacity = k * 0.26 * pulse;
    innerMat.opacity = k * 0.34 * pulse;
    haloMat.opacity = k * 0.62 * pulse;
    outerShaft.scale.set(0.92 + k * 0.22 * pulse, 1, 0.92 + k * 0.22 * pulse);
    groundHalo.scale.setScalar(0.85 + k * 0.45 * pulse);

    particles.forEach((pt, idx) => {
      const cyc = (tSec * pt.speed * 0.65 + pt.phase) % 1.0;
      const a = pt.ang + tSec * (idx % 2 === 0 ? 1.1 : -0.85);
      const r = pt.rad * (0.85 + Math.sin(cyc * Math.PI) * 0.28) * (0.8 + k * 0.35);
      pt.mesh.position.set(Math.cos(a) * r, 0.25 + cyc * 9.5, Math.sin(a) * r);
      const sc = (0.4 + Math.sin(cyc * Math.PI) * 1.1) * (0.6 + k * 0.6);
      pt.mesh.scale.setScalar(sc);
      pt.mesh.rotation.y = tSec * 3.0 + idx;
      pt.mat.opacity = Math.sin(cyc * Math.PI) * k * 0.95;
    });
  };
  grp.visible = false;
  return grp;
}

function spawnStage2SparkleBurst(x, y, z, colorHex = 0xfde047, count = 12) {
  const st = miracleActiveMiniState;
  if (!st || !Array.isArray(st.fxParticles) || typeof worldGroup === 'undefined' || !worldGroup) return;
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: (i % 3 === 0) ? 0xffffff : colorHex,
      transparent: true,
      opacity: 0.96
    });
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.085 + (i % 3) * 0.02, 0), mat);
    m.position.set(x, y, z);
    worldGroup.add(m);
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const spd = 1.6 + Math.random() * 2.8;
    st.fxParticles.push({
      mesh: m,
      mat,
      vx: Math.cos(ang) * spd,
      vy: 2.2 + Math.random() * 3.0,
      vz: Math.sin(ang) * spd,
      age: 0,
      life: 0.65 + Math.random() * 0.45
    });
  }
}

function attachStage2LunchToPlayerHands() {
  window.__ep4PlayerTwoHandCarry = true;
  if (typeof carriedBlockGroup === 'undefined' || !carriedBlockGroup) return;
  carriedBlockGroup.visible = true;
  while (carriedBlockGroup.children.length > 0) {
    carriedBlockGroup.remove(carriedBlockGroup.children[0]);
  }
  const basket = createFiveLoavesTwoFishBasketMesh(0.94);
  basket.userData.isStage2LunchBasket = true;
  basket.position.set(0, -0.11, 0.82);
  carriedBlockGroup.add(basket);
}

function clearStage2LunchFromPlayerHands() {
  window.__ep4PlayerTwoHandCarry = false;
  if (typeof carriedBlockGroup === 'undefined' || !carriedBlockGroup) return;
  for (let i = carriedBlockGroup.children.length - 1; i >= 0; i--) {
    const ch = carriedBlockGroup.children[i];
    if (ch && ch.userData && ch.userData.isStage2LunchBasket) {
      carriedBlockGroup.remove(ch);
    }
  }
}

function ensureMiracleStage2UI() {
  let root = document.getElementById('miracle-s2-ui');
  if (!root) {
    root = document.createElement('div');
    root.id = 'miracle-s2-ui';
    root.style.zIndex = '42';
    root.className = 'hidden fixed inset-x-0 bottom-3 sm:bottom-5 flex flex-col items-center pointer-events-none px-3 select-none';
    root.innerHTML = `
      <div id="ms2-cinema-panel" class="pointer-events-auto w-full max-w-xl bg-slate-900/90 backdrop-blur-md border-2 border-amber-300 rounded-2xl p-3 sm:p-4 shadow-2xl text-white">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span id="ms2-speaker" class="font-jua text-sm sm:text-base text-yellow-300">✨ 예수님</span>
          <span id="ms2-step" class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-jua text-[11px] sm:text-xs">축사 기도</span>
        </div>
        <p id="ms2-text" class="text-xs sm:text-sm font-bold leading-relaxed text-amber-50 min-h-[2.4rem]"></p>
        <div id="ms2-btn-wrap" class="mt-2.5 flex flex-wrap justify-end gap-2">
          <button id="ms2-amen-btn" type="button"
            class="hidden mc-btn w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 font-jua text-sm sm:text-base shadow-lg border-2 border-white animate-pulse">
            🙏 예수님과 함께 "아멘!"
          </button>
          <button id="ms2-next-btn" type="button"
            class="hidden mc-btn px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-jua text-xs sm:text-sm shadow-lg border-2 border-emerald-200">
            다음 ▶
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    const amenBtn = root.querySelector('#ms2-amen-btn');
    if (amenBtn) {
      amenBtn.addEventListener('click', (e) => {
        if (e) e.preventDefault();
        if (typeof window.triggerMiracleStage2Amen === 'function') {
          window.triggerMiracleStage2Amen();
        }
      });
    }
    const nextBtn = root.querySelector('#ms2-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        if (e) e.preventDefault();
        if (typeof window.advanceMiracleStage2Cinema === 'function') {
          window.advanceMiracleStage2Cinema();
        }
      });
    }
  }

  if (!_miracleS2KeyBound) {
    _miracleS2KeyBound = true;
    window.addEventListener('keydown', (e) => {
      if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
      if (miracleSubMode !== 'main2_loaves' || !miracleActiveMiniState || !isPlaying) return;
      if ((e.code !== 'Space' && e.code !== 'Enter') || e.repeat) return;
      const st = miracleActiveMiniState;
      if (st.phase === 'prayer_cutscene' && st.prayerSubPhase === 'pray_wait_amen') {
        e.preventDefault();
        if (typeof window.triggerMiracleStage2Amen === 'function') window.triggerMiracleStage2Amen();
      } else {
        const nextBtn = document.getElementById('ms2-next-btn');
        if (nextBtn && !nextBtn.classList.contains('hidden')) {
          e.preventDefault();
          if (typeof window.advanceMiracleStage2Cinema === 'function') window.advanceMiracleStage2Cinema();
        }
      }
    });
  }
  return root;
}

function syncMiracleStage2UI() {
  const root = ensureMiracleStage2UI();
  const st = miracleActiveMiniState;
  const showUi = Boolean(
    miracleSubMode === 'main2_loaves' &&
    st &&
    (st.phase === 'prayer_cutscene' || st.phase === 'group_eating_cutscene' || st.phase === 'complete_showcase')
  );
  root.classList.toggle('hidden', !showUi);
  if (!showUi) {
    if (st) st._lastCinemaLineKey = '';
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') {
      window.MiracleAnimaleseTyper.stop();
    }
    return;
  }

  const spkEl = root.querySelector('#ms2-speaker');
  const stepEl = root.querySelector('#ms2-step');
  const txtEl = root.querySelector('#ms2-text');
  const amenBtn = root.querySelector('#ms2-amen-btn');
  const nextBtn = root.querySelector('#ms2-next-btn');

  let speaker = '✨ 예수님';
  let stepTag = '오병이어';
  let bodyText = '';
  let showAmen = false;
  let showNext = false;
  let nextLabel = '다음 ▶';
  let lineKey = '';
  let voiceKey = '';
  let speakerKind = 'narrator';

  if (st.phase === 'prayer_cutscene') {
    if (st.prayerSubPhase === 'offer') {
      speaker = '👦 도시락 소년과 친구';
      stepTag = '감사히 드림';
      bodyText = '"예수님, 제 보리떡 다섯 개와 물고기 두 마리 도시락이에요! 모두에게 나누어 주세요."';
      lineKey = 'prayer_offer';
      voiceKey = 'boy01';
      speakerKind = 'boy';
    } else if (st.prayerSubPhase === 'pray_wait_amen') {
      speaker = '✨ 예수님 (축사 기도)';
      stepTag = '함께 기도해요!';
      bodyText = '"하늘에 계신 하나님 아버지, 이 작은 보리떡과 물고기를 주시니 감사합니다. 축복하여 주소서!"';
      showAmen = true;
      lineKey = 'prayer_wait_amen';
      voiceKey = 'jesus01';
      speakerKind = 'jesus';
    } else {
      speaker = '🌟 놀라운 기적!';
      stepTag = '아멘! 기적의 시작';
      bodyText = '"아멘!" 작은 도시락의 보리떡과 물고기가 끝없이 불어나기 시작했어요!';
      showNext = (st.subTimer >= 1.8);
      nextLabel = '🍽️ 함께 나누어 먹는 모습 보기 ▶';
      lineKey = 'prayer_amen_miracle';
      voiceKey = 'narration01';
      speakerKind = 'narrator';
    }
  } else if (st.phase === 'group_eating_cutscene') {
    speaker = '📖 복음서 이야기';
    if ((st.eatingShot || 0) === 0) {
      stepTag = '떼를 지어 앉은 무리';
      bodyText = '제자들이 푸른 잔디 위에 떼를 지어 앉은 사람들에게 떡과 물고기를 아낌없이 나누어 주었어요!';
      lineKey = 'eating_shot_0';
      voiceKey = 'narration02';
      speakerKind = 'narrator';
    } else {
      stepTag = '모두 배불리 먹었어요!';
      bodyText = '와아! 오천 명이 넘는 모든 사람이 배불리 먹고도 음식이 넉넉하게 남았어요!';
      showNext = true;
      nextLabel = '🧺 남은 조각 12광주리 모으기 ▶';
      lineKey = 'eating_shot_1';
      voiceKey = 'narration03';
      speakerKind = 'narrator';
    }
  } else if (st.phase === 'complete_showcase') {
    speaker = '🎉 열두 광주리 완성!';
    stepTag = '12 / 12 진열 완료';
    bodyText = '모두가 배불리 먹고도 남은 조각 열두 광주리가 예수님 앞에 가득 쌓였어요! 할렐루야!';
    showNext = true;
    nextLabel = '✨ 기적 마무리하기 ▶';
    lineKey = 'complete_showcase';
    voiceKey = 'narration04';
    speakerKind = 'narrator';
  }

  if (spkEl) spkEl.textContent = speaker;
  if (stepEl) stepEl.textContent = stepTag;
  if (st._lastCinemaLineKey !== lineKey) {
    st._lastCinemaLineKey = lineKey;
    playMiracleStage2CinemaLine(txtEl, bodyText, voiceKey, speakerKind);
  }
  if (amenBtn) amenBtn.classList.toggle('hidden', !showAmen);
  if (nextBtn) {
    nextBtn.classList.toggle('hidden', !showNext);
    nextBtn.textContent = nextLabel;
  }
}

function finishMiracleStage2ToModal() {
  const st = miracleActiveMiniState;
  stopMiracleStage2Voice();
  if (st) {
    st._lastCinemaLineKey = '';
    st.cutsceneActive = false;
    if (st._s2Timer) { clearTimeout(st._s2Timer); st._s2Timer = null; }
    if (st._s2AutoTimer) { clearTimeout(st._s2AutoTimer); st._s2AutoTimer = null; }
  }
  const s2Ui = document.getElementById('miracle-s2-ui');
  if (s2Ui) s2Ui.classList.add('hidden');
  clearStage2LunchFromPlayerHands();

  miracleMainStagesCleared[2] = true;
  unlockMiracleNotebookEntry('mir_loaves', true);
  saveMiracleNotebookProgress();
  if (typeof window.recordMiracleMissionCompleted === 'function') {
    window.recordMiracleMissionCompleted('main_2', { deferPopup: true });
  }
  openStageClearModal(2);
}

window.triggerMiracleStage2Amen = function () {
  const st = miracleActiveMiniState;
  if (miracleSubMode !== 'main2_loaves' || !st || st.phase !== 'prayer_cutscene' || st.prayerSubPhase !== 'pray_wait_amen') return;
  st.prayerSubPhase = 'amen_miracle';
  st.subTimer = 0;
  playSfx('clear');

  if (st.jesusLunchBasket && st.jesusLunchBasket.userData && st.jesusLunchBasket.userData.glowGroup) {
    st.jesusLunchBasket.userData.glowGroup.visible = true;
  }
  const jY = getMiracleGroundHeight(0, -24, 2);
  spawnStage2SparkleBurst(0, jY + 2.35, -23.5, 0xfde047, 22);
  spawnStage2SparkleBurst(-1.2, jY + 1.4, -22.8, 0xffffff, 12);
  spawnStage2SparkleBurst( 1.2, jY + 1.4, -22.8, 0xffffff, 12);

  if (Array.isArray(st.miraclePreviewBaskets)) {
    st.miraclePreviewBaskets.forEach((mb, idx) => {
      mb.mesh.visible = true;
      mb.popTimer = 0.001 + idx * 0.08;
    });
  }

  syncMiracleStage2UI();
};

window.advanceMiracleStage2Cinema = function () {
  const st = miracleActiveMiniState;
  if (miracleSubMode !== 'main2_loaves' || !st) return;
  if (st.phase === 'prayer_cutscene' && st.prayerSubPhase === 'amen_miracle') {
    startMiracleStage2EatingCutscene();
  } else if (st.phase === 'group_eating_cutscene') {
    startMiracleStage2GatherBaskets();
  } else if (st.phase === 'complete_showcase') {
    finishMiracleStage2ToModal();
  }
};

function startMiracleStage2PrayerCutscene() {
  const st = miracleActiveMiniState;
  if (!st) return;
  stopMiracleStage2Voice();
  clearStage2LunchFromPlayerHands();

  st.phase = 'prayer_cutscene';
  st.prayerSubPhase = 'offer';
  st.phaseTimer = 0;
  st.subTimer = 0;
  st.cutsceneActive = true;
  st._camSnapNext = true;
  st._lastCinemaLineKey = '';

  if (st.jesusLabel) st.jesusLabel.style.opacity = '0';
  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) guideArrowGroup.visible = false;

  // 플레이어와 동행 소년을 예수님 앞 좌·우에 나란히 배치해 예수님을 공손히 바라보도록 연출
  const pX = -1.05, pZ = -21.2;
  const pY = sampleStage2SurfaceY(pX, pZ, st.hillMesh);
  playerPos.set(pX, pY, pZ);
  lastGroundedY = pY;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = Math.atan2(0 - pX, -24 - pZ);
  if (typeof playerGroup !== 'undefined' && playerGroup) {
    playerGroup.position.copy(playerPos);
    playerGroup.rotation.set(0, playerFacing, 0);
  }

  if (st.boyCompanion && st.boyCompanion.mesh) {
    const bX = 0.95, bZ = -21.35;
    const bY = sampleStage2SurfaceY(bX, bZ, st.hillMesh);
    st.boyCompanion.active = true;
    st.boyCompanion.mesh.visible = true;
    if (st.boyCompanion.basketGroup) st.boyCompanion.basketGroup.visible = false;
    st.boyCompanion.mesh.position.set(bX, bY, bZ);
    setStage2FlatYaw(st.boyCompanion.mesh, 0, -24);
  }

  if (st.jesusLunchBasket) {
    st.jesusLunchBasket.visible = true;
    if (st.jesusLunchBasket.userData && st.jesusLunchBasket.userData.glowGroup) {
      st.jesusLunchBasket.userData.glowGroup.visible = false;
    }
  }
  if (st.blessingBeam) {
    st.blessingBeam.visible = true;
  }

  syncMiracleStage2UI();
  if (typeof updateStageHUD === 'function') updateStageHUD();
  if (typeof updateMiracleNotebookHudBadge === 'function') updateMiracleNotebookHudBadge();
}

function arrangeStage2CrowdIntoEatingGroups() {
  const st = miracleActiveMiniState;
  if (!st) return;

  if (Array.isArray(st.feastPlatters)) {
    st.feastPlatters.forEach(fp => {
      if (fp) {
        fp.visible = true;
        if (fp.userData && fp.userData.foodGroup) fp.userData.foodGroup.visible = true;
      }
    });
  }

  // 기존 무리(crowdList) + 함정 어린이(decoy_child) 모두 6개 식사 그룹에 고루 둘러앉히기
  const seatTargets = [];
  if (Array.isArray(st.crowdList)) {
    st.crowdList.forEach(c => seatTargets.push(c));
  }
  miracleStageObjects.forEach(dc => {
    if (dc.kind === 'decoy_child' && dc.mesh) {
      if (dc.label) dc.label.style.opacity = '0';
      seatTargets.push({ mesh: dc.mesh, baseX: dc.pos.x, baseZ: dc.pos.z, phase: Math.random() * 6.28, _isDecoy: true });
    }
  });

  const groups = MIRACLE_STAGE2_EAT_GROUPS;
  const gCount = groups.length;
  const buckets = Array.from({ length: gCount }, () => []);
  seatTargets.forEach((c, idx) => {
    buckets[idx % gCount].push(c);
  });

  st.seatedCrowdList = [];
  buckets.forEach((members, gi) => {
    const g = groups[gi];
    const mCount = Math.max(1, members.length);
    members.forEach((c, mi) => {
      const ang = (mi / mCount) * Math.PI * 2 + gi * 0.35;
      const sx = g.cx + Math.cos(ang) * g.rad;
      const sz = g.cz + Math.sin(ang) * g.rad;
      const sy = sampleStage2SurfaceY(sx, sz, st.hillMesh);
      const seatY = sy - 0.34;

      c.mesh.visible = true;
      c.mesh.position.set(sx, seatY, sz);
      setStage2FlatYaw(c.mesh, g.cx, g.cz);

      const u = c.mesh.userData;
      if (u) {
        if (u.lLeg) u.lLeg.rotation.set(-1.35, 0.22, 0.16);
        if (u.rLeg) u.rLeg.rotation.set(-1.35, -0.22, -0.16);
        if (u.lKnee) u.lKnee.rotation.x = 1.38;
        if (u.rKnee) u.rKnee.rotation.x = 1.38;
        if (u.torsoPivot) u.torsoPivot.rotation.set(0.08, 0, 0);

        const handAnchor = u.rGrip || u.rWrist || u.rArm;
        if (handAnchor && !u._hasStage2FoodProp) {
          const piece = createLowPolyMesh(new THREE.DodecahedronGeometry(0.072, 0), (mi % 3 === 0) ? '#d97706' : '#eab056', 0, -0.04, 0.04, false);
          piece.scale.set(1.15, 0.65, 0.95);
          piece.userData.isStage2FoodProp = true;
          handAnchor.add(piece);
          u._hasStage2FoodProp = true;
          u._stage2FoodPropMesh = piece;
        } else if (u._stage2FoodPropMesh) {
          u._stage2FoodPropMesh.visible = true;
        }
      }
      c.seated = true;
      c.groupIdx = gi;
      c.seatY = seatY;
      st.seatedCrowdList.push(c);
    });
  });

  // 동행 소년도 그룹 0 옆 잔디에 기쁘게 둘러앉도록 배치 (제자 이동 경로와 겹치지 않도록 여유 확보)
  if (st.boyCompanion && st.boyCompanion.mesh) {
    const bx = 3.55, bz = -16.85;
    const by = sampleStage2SurfaceY(bx, bz, st.hillMesh);
    st.boyCompanion.mesh.visible = true;
    st.boyCompanion.mesh.position.set(bx, by - 0.26, bz);
    setStage2FlatYaw(st.boyCompanion.mesh, 6.8, -13.5);
    const bu = st.boyCompanion.boyMesh ? st.boyCompanion.boyMesh.userData : st.boyCompanion.mesh.userData;
    if (bu) {
      if (bu.lLeg) bu.lLeg.rotation.set(-1.35, 0.22, 0.16);
      if (bu.rLeg) bu.rLeg.rotation.set(-1.35, -0.22, -0.16);
      if (bu.lKnee) bu.lKnee.rotation.x = 1.38;
      if (bu.rKnee) bu.rKnee.rotation.x = 1.38;
    }
  }

  // 제자 2명 바구니 들고 그룹으로 이동 준비
  if (Array.isArray(st.hillDisciples)) {
    st.hillDisciples.forEach((d, di) => {
      const sx = di === 0 ? -2.3 : 2.3;
      const sz = -24.4;
      const sy = sampleStage2SurfaceY(sx, sz, st.hillMesh);
      d.mesh.position.set(sx, sy, sz);
      d.startX = sx; d.startZ = sz;
      d.targetX = di === 0 ? -4.8 : 4.8;
      d.targetZ = -15.2;
      if (d.carryBasket) d.carryBasket.visible = true;
    });
  }
}

function startMiracleStage2EatingCutscene() {
  const st = miracleActiveMiniState;
  if (!st) return;
  stopMiracleStage2Voice();

  st.phase = 'group_eating_cutscene';
  st.phaseTimer = 0;
  st.subTimer = 0;
  st.eatingShot = 0;
  st.cutsceneActive = true;
  st._camSnapNext = true;
  st._lastCinemaLineKey = '';

  if (st.jesusLunchBasket) st.jesusLunchBasket.visible = false;
  if (st.blessingBeam) st.blessingBeam.visible = false;
  if (Array.isArray(st.miraclePreviewBaskets)) {
    st.miraclePreviewBaskets.forEach(mb => { mb.mesh.visible = false; });
  }

  arrangeStage2CrowdIntoEatingGroups();
  playSfx('rescue');
  syncMiracleStage2UI();
  if (typeof updateStageHUD === 'function') updateStageHUD();
  if (typeof updateMiracleNotebookHudBadge === 'function') updateMiracleNotebookHudBadge();
}

function registerStage2GatherColliders(st) {
  if (!st || st._gatherCollidersRegistered) return;
  st._gatherCollidersRegistered = true;
  st.stage2CrowdColliders = [];
  if (typeof colliders === 'undefined' || !Array.isArray(colliders)) return;
  const addBox = (cx, cz, half) => {
    if (!Number.isFinite(cx) || !Number.isFinite(cz)) return;
    const box = { minX: cx - half, maxX: cx + half, minZ: cz - half, maxZ: cz + half };
    colliders.push(box);
    st.stage2CrowdColliders.push(box);
  };
  if (Array.isArray(st.seatedCrowdList)) {
    st.seatedCrowdList.forEach(c => {
      if (c && c.mesh) addBox(c.mesh.position.x, c.mesh.position.z, 0.56);
    });
  }
  MIRACLE_STAGE2_EAT_GROUPS.forEach(g => {
    addBox(g.cx, g.cz, 1.55);
  });
  if (st.boyCompanion && st.boyCompanion.mesh) {
    addBox(st.boyCompanion.mesh.position.x, st.boyCompanion.mesh.position.z, 0.52);
  }
  if (st.jesusMesh) {
    addBox(st.jesusMesh.position.x, st.jesusMesh.position.z, 0.65);
  }
  if (Array.isArray(st.hillDisciples)) {
    st.hillDisciples.forEach(d => {
      if (d && d.mesh) addBox(d.mesh.position.x, d.mesh.position.z, 0.58);
    });
  }
}

function startMiracleStage2GatherBaskets() {
  const st = miracleActiveMiniState;
  if (!st) return;
  stopMiracleStage2Voice();
  st._lastCinemaLineKey = '';

  st.phase = 'gather_baskets';
  st.phaseTimer = 0;
  st.subTimer = 0;
  st.cutsceneActive = false;

  const s2Ui = document.getElementById('miracle-s2-ui');
  if (s2Ui) s2Ui.classList.add('hidden');

  if (Array.isArray(st.feastPlatters)) {
    st.feastPlatters.forEach(fp => {
      if (fp && fp.userData && fp.userData.foodGroup) {
        fp.userData.foodGroup.visible = false;
      }
    });
  }
  if (Array.isArray(st.seatedCrowdList)) {
    st.seatedCrowdList.forEach(c => {
      const u = c && c.mesh && c.mesh.userData;
      if (u && u._stage2FoodPropMesh) {
        u._stage2FoodPropMesh.visible = false;
      }
    });
  }

  if (Array.isArray(st.hillDisciples)) {
    st.hillDisciples.forEach((d, di) => {
      const sx = di === 0 ? -2.3 : 2.3;
      const sz = -24.6;
      const sy = getMiracleGroundHeight(sx, sz, 2);
      d.mesh.position.set(sx, sy, sz);
      d.mesh.rotation.y = 0;
      if (d.carryBasket) d.carryBasket.visible = false;
    });
  }

  // 플레이어를 중앙 보행 통로에 깔끔하게 복귀시키고 포즈·카메라 복원
  const px = 0, pz = -10.5;
  const py = getMiracleGroundHeight(px, pz, 2);
  playerPos.set(px, py, pz);
  lastGroundedY = py;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = 0;
  cameraYaw = 0;
  cameraTargetYaw = 0;
  if (typeof playerLimbs !== 'undefined' && playerLimbs) {
    if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(0, 0, 0);
    if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(0, 0, 0);
    if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = 0;
    if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = 0;
    if (playerLimbs.head) playerLimbs.head.rotation.set(0, 0, 0);
  }
  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
    const isEffSenior = (typeof isEffectiveSeniorMode === 'function')
      ? isEffectiveSeniorMode('miracle', currentMode)
      : (currentMode === 'senior' || currentMode === 'timeattack');
    guideArrowGroup.visible = !isEffSenior;
  }
  if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();

  registerStage2GatherColliders(st);
  spawnTwelveLeftoverBaskets(st.reqBaskets);
  playSfx('switch');
  if (typeof updateStageHUD === 'function') updateStageHUD();
  if (typeof updateMiracleNotebookHudBadge === 'function') updateMiracleNotebookHudBadge();
  showToast('🧺 모두가 배불리 먹었어요! 각 그룹 옆에 남은 조각 12광주리를 모아 예수님 앞에 진열하세요!');
}

function startMiracleStage2CompleteShowcase() {
  const st = miracleActiveMiniState;
  if (!st) return;
  stopMiracleStage2Voice();
  st.phase = 'complete_showcase';
  st.phaseTimer = 0;
  st.cutsceneActive = true;
  st._camSnapNext = true;
  st._lastCinemaLineKey = '';

  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) guideArrowGroup.visible = false;
  if (st.displayLabel) st.displayLabel.style.opacity = '0';

  const jY = sampleStage2SurfaceY(0, -24, st.hillMesh);
  spawnStage2SparkleBurst(-3.2, jY + 1.0, -22.2, 0xfde047, 16);
  spawnStage2SparkleBurst( 3.2, jY + 1.0, -22.2, 0xfde047, 16);
  spawnStage2SparkleBurst( 0.0, jY + 2.2, -23.5, 0xffffff, 14);
  playSfx('clear');

  syncMiracleStage2UI();
  if (typeof updateStageHUD === 'function') updateStageHUD();
  if (typeof updateMiracleNotebookHudBadge === 'function') updateMiracleNotebookHudBadge();
}

window.applyMiracleStage2Camera = function (cam, aspect) {
  const st = miracleActiveMiniState;
  if (miracleSubMode !== 'main2_loaves' || !st || !st.cutsceneActive || !cam) return false;

  const isPortrait = aspect < 1.0;
  const distScale = isPortrait ? Math.min(1.38, 0.92 + 0.30 / aspect) : 1.0;
  const jY = getMiracleGroundHeight(0, -24, 2);
  const t = st.phaseTimer || 0;

  if (!st._s2CamPos) st._s2CamPos = new THREE.Vector3();
  if (!st._s2CamLook) st._s2CamLook = new THREE.Vector3();

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  let alpha = 0.08;

  if (st.phase === 'prayer_cutscene') {
    const isAmen = (st.prayerSubPhase === 'amen_miracle');
    const orb = Math.sin(t * 0.38) * 0.42;
    const rad = (isAmen ? 5.6 : 4.4) * distScale;
    const camH = isAmen ? 2.15 : 1.80;
    desiredPos.set(Math.sin(orb) * rad, jY + camH, -24 + Math.cos(orb) * rad);
    desiredLook.set(0, jY + (isAmen ? 2.05 : 1.65), -24);
    alpha = isAmen ? 0.065 : 0.085;
  } else if (st.phase === 'group_eating_cutscene') {
    if ((st.eatingShot || 0) === 0) {
      const g0 = MIRACLE_STAGE2_EAT_GROUPS[0];
      const g0Y = getMiracleGroundHeight(g0.cx, g0.cz, 2);
      desiredPos.set(
        g0.cx - 2.6 * distScale + Math.sin(t * 0.38) * 1.6,
        g0Y + 2.35 * distScale,
        g0.cz + 4.4 * distScale
      );
      desiredLook.set(g0.cx, g0Y + 0.72, g0.cz);
      alpha = 0.085;
    } else {
      const wt = Math.max(0, t - 3.8);
      desiredPos.set(
        Math.sin(wt * 0.24) * 8.5,
        jY + 7.2 * distScale,
        3.2 * distScale
      );
      desiredLook.set(0, jY - 2.4, -15.5);
      alpha = 0.045;
    }
  } else if (st.phase === 'complete_showcase') {
    desiredPos.set(
      Math.sin(t * 0.45) * 2.2,
      jY + 3.0 * distScale,
      -15.8 + (distScale - 1.0) * 3.0
    );
    desiredLook.set(0, jY + 1.15, -22.8);
    alpha = 0.08;
  } else {
    return false;
  }

  if (st._camSnapNext) {
    st._s2CamPos.copy(desiredPos);
    st._s2CamLook.copy(desiredLook);
    st._camSnapNext = false;
  } else {
    st._s2CamPos.lerp(desiredPos, alpha);
    st._s2CamLook.lerp(desiredLook, alpha);
  }
  cam.position.copy(st._s2CamPos);
  cam.lookAt(st._s2CamLook);
  return true;
};

function buildMiracleMainStage2Loaves() {
  clearWorld();
  resetMiracleBoatRockingTransform();
  miracleSubMode = 'main2_loaves';
  miracleStageObjects = [];

  if (typeof setupMiracleDynamicSunAndShadows === 'function') {
    setupMiracleDynamicSunAndShadows();
  }

  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.Fog(0xbae6fd, 90, 290);

  const reqBaskets = 12; // 모든 레벨(유치·유년·소년 등) 동일하게 12바구니 수거

  miracleActiveMiniState = {
    phase: 'find_boy',
    boyFound: false,
    basketsGathered: 0,
    reqBaskets,
    jesusPos: new THREE.Vector3(0, getMiracleGroundHeight(0, -24, 2), -24),
    jesusMesh: null,
    jesusLabel: null,
    hillDisciples: [],
    boyCompanion: null,
    jesusLunchBasket: null,
    blessingBeam: null,
    miraclePreviewBaskets: [],
    feastPlatters: [],
    displayedBaskets: [],
    displayLabel: null,
    fxParticles: [],
    crowdList: [],
    seatedCrowdList: [],
    stage2CrowdColliders: [],
    _gatherCollidersRegistered: false,
    hillMesh: null,
    _lastCinemaLineKey: '',
    cutsceneActive: false,
    prayerSubPhase: '',
    phaseTimer: 0,
    subTimer: 0,
    eatingShot: 0,
    _camSnapNext: false,
    introFlyover: { active: true, timer: 0, duration: 3.4 }
  };
  stopMiracleStage2Voice();
  clearStage2LunchFromPlayerHands();
  const s2UiInit = document.getElementById('miracle-s2-ui');
  if (s2UiInit) s2UiInit.classList.add('hidden');
  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);

  currentMapRectBounds = { minX: -32, maxX: 32, minZ: -38, maxZ: 34 };

  // 오픈월드와 동일한 크리스프 비인덱스 로우폴리 지형 + 언덕 돌담 + 비정형 벽돌 가옥 혼합 배치
  const s2HeightFn = (vx, vz) => {
    let vy = getMiracleGroundHeight(vx, vz, 2);
    if (vz > 34) vy = Math.max(-0.3, 0.4 - (vz - 34) * 0.03);
    return vy;
  };
  const cS2Meadow = new THREE.Color('#b6b968');
  const cS2Ochre  = new THREE.Color('#d8b674');
  const cS2Slope  = new THREE.Color('#cf9f60');
  const cS2Olive  = new THREE.Color('#8ea854');
  const cS2Top    = new THREE.Color('#7c9a45');
  const cS2Path   = new THREE.Color('#dfb984');
  const hillMesh = (typeof createCrispLowPolyFacetedTerrain === 'function')
    ? createCrispLowPolyFacetedTerrain(180, 180, 50, 50, s2HeightFn, (mx, my, mz, slopeFlat, hash2, outCol) => {
        const onTrail = Math.abs(mx - Math.sin(mz * 0.08) * 4.5) < 3.8 && mz > -24 && mz < 55;
        if (onTrail) {
          outCol.copy(cS2Path);
        } else if (my > 9.5) {
          outCol.copy(cS2Top);
        } else if (my > 2.5 && slopeFlat < 0.945) {
          outCol.copy(cS2Slope);
        } else if (my > 3.2) {
          outCol.copy(cS2Olive);
        } else {
          const patch = hash2(Math.floor(mx * 0.14), Math.floor(mz * 0.14));
          outCol.copy(cS2Meadow).lerp(cS2Ochre, 0.28 + patch * 0.54);
        }
      }, 0.78)
    : new THREE.Mesh(new THREE.PlaneGeometry(180, 180, 48, 48), new THREE.MeshLambertMaterial({ color: '#9ec164', flatShading: true }));
  worldGroup.add(hillMesh);
  hillMesh.updateMatrixWorld(true);
  miracleActiveMiniState.hillMesh = hillMesh;

  if (typeof buildStageDryStoneTerraceWalls === 'function') {
    buildStageDryStoneTerraceWalls(
      [
        { pts: [[-30, 18], [-22, 8], [-18, -4], [-22, -18]], courses: 3 },
        { pts: [[ 30, 18], [ 22, 8], [ 18, -4], [ 22, -18]], courses: 3 },
        { pts: [[-28, -28], [-14, -34], [14, -34], [28, -28]], courses: 2 }
      ],
      s2HeightFn,
      740
    );
  }

  const distantSea = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 260),
    new THREE.MeshLambertMaterial({ color: 0x0284c7, transparent: true, opacity: 0.86, flatShading: true })
  );
  distantSea.rotation.x = -Math.PI / 2;
  distantSea.position.set(-115, -0.35, 30);
  worldGroup.add(distantSea);

  // [스테이지 2 맵 가장자리 마을쪽 건물 채우기] 오픈월드 벳새다 인근 마을과 동일한 스타일의 회벽·비정형 벽돌 가옥·상점을 남쪽/하단 가장자리 전체에 밀집 배치!
  const villageVistaHouses = [
    // 출발 통로 좌·우 인접 마을 입구 상가 & 가옥 (z = 26~38)
    { x: -16.5, z: 33.5, v: 2, yaw:  0.32,         sc: 0.96, m: 'stonebrick' },
    { x:  16.5, z: 33.5, v: 2, yaw: -0.32,         sc: 0.96, m: 'plaster' },
    { x: -27.0, z: 31.5, v: 1, yaw:  0.48,         sc: 0.95, m: 'plaster' },
    { x:  27.0, z: 31.5, v: 3, yaw: -0.48,         sc: 0.95, m: 'stonebrick' },
    { x: -35.5, z: 24.5, v: 0, yaw:  Math.PI * 0.42, sc: 0.94, m: 'stonebrick' },
    { x:  35.5, z: 24.5, v: 1, yaw: -Math.PI * 0.42, sc: 0.94, m: 'plaster' },
    { x: -36.5, z: 13.5, v: 2, yaw:  Math.PI * 0.48, sc: 0.92, m: 'plaster' },
    { x:  36.5, z: 13.5, v: 4, yaw: -Math.PI * 0.48, sc: 0.92, m: 'stonebrick' },
    // 남쪽 마을 메인 외곽 열 (z = 42~56) — 빈틈없이 마을 전경 형성!
    { x: -39.0, z: 42.5, v: 1, yaw:  0.26,         sc: 0.95, m: 'plaster' },
    { x: -27.5, z: 44.0, v: 3, yaw:  0.18,         sc: 0.96, m: 'stonebrick' },
    { x: -14.5, z: 45.0, v: 0, yaw:  0.10,         sc: 0.96, m: 'plaster' },
    { x:  -1.5, z: 46.5, v: 2, yaw:  0.00,         sc: 0.98, m: 'stonebrick' },
    { x:  11.5, z: 45.0, v: 1, yaw: -0.12,         sc: 0.96, m: 'plaster' },
    { x:  24.5, z: 44.0, v: 2, yaw: -0.22,         sc: 0.95, m: 'stonebrick' },
    { x:  37.5, z: 42.0, v: 4, yaw: -0.30,         sc: 0.94, m: 'stonebrick' },
    // 남쪽 2열 배경 가옥 (깊이감 보강)
    { x: -34.0, z: 54.5, v: 0, yaw:  0.24,         sc: 0.94, m: 'stonebrick' },
    { x: -19.0, z: 55.5, v: 1, yaw:  0.08,         sc: 0.96, m: 'plaster' },
    { x:  -5.5, z: 56.5, v: 3, yaw: -0.05,         sc: 0.98, m: 'stonebrick' },
    { x:   9.5, z: 55.5, v: 0, yaw: -0.12,         sc: 0.95, m: 'plaster' },
    { x:  23.5, z: 54.5, v: 1, yaw: -0.22,         sc: 0.94, m: 'stonebrick' },
    { x:  36.0, z: 53.0, v: 2, yaw: -0.28,         sc: 0.92, m: 'plaster' }
  ];
  villageVistaHouses.forEach(vh => {
    addJudeanRoadsideBuilding(vh.x, vh.z, vh.v, vh.yaw, vh.sc, false, vh.m);
  });
  if (typeof createLowPolyWoodenCart === 'function') {
    createLowPolyWoodenCart(-10.5, 29.0, 0.35);
    createLowPolyWoodenCart( 10.8, 28.5, -0.42);
  }
  if (typeof createOrganicStreetPropCluster === 'function') {
    createOrganicStreetPropCluster(-11.8, 23.0, 0.25, 201);
    createOrganicStreetPropCluster( 11.8, 22.5, -0.30, 217);
  }

  if (typeof createBumpyLowPolyHillMesh === 'function') {
    for (let i = 0; i < 6; i++) {
      createBumpyLowPolyHillMesh(-40 + i * 18, -52 - (i % 2) * 5, 18, 6.8 + (i % 2) * 1.5, 16, '#7ca344', i + 10, true);
    }
    for (let i = 0; i < 5; i++) {
      createBumpyLowPolyHillMesh(48 + (i % 2) * 5, -36 + i * 18, 17, 6.5 + (i % 2) * 1.5, 17, '#84a955', i + 30, true);
    }
  }

  // [스테이지 2 예수님 뒤쪽(북쪽 능선 및 양옆 상단) 울창한 소프트 로우폴리 숲 채우기]
  const plantS2Tree = (tx, tz, kind, sc, col = true) => {
    if (kind === 'canopy' && typeof addLowPolyCanopyTree === 'function') addLowPolyCanopyTree(tx, tz, sc, col);
    else if (kind === 'cypress') addLowPolyCypressPineTree(tx, tz, sc, col);
    else addLowPolyOliveTree(tx, tz, sc, col);
  };
  // 1) 예수님 바로 뒤쪽 1열 아치형 수목 배경 (z = -29 ~ -36, x = -28 ~ +28)
  const behindJesusFrontRow = [
    [-26, -29, 'canopy',  1.28], [-20, -31, 'olive',   1.22], [-14, -32, 'cypress', 1.24],
    [ -8, -32, 'olive',   1.26], [ -2, -33, 'canopy',  1.32], [  4, -32, 'olive',   1.22],
    [ 10, -32, 'cypress', 1.24], [ 16, -31, 'olive',   1.25], [ 22, -30, 'canopy',  1.28],
    [ 28, -28, 'olive',   1.20]
  ];
  behindJesusFrontRow.forEach(([tx, tz, kind, sc]) => plantS2Tree(tx, tz, kind, sc, true));

  // 2) 예수님 뒤쪽 2·3열 깊은 숲 경계 (z = -37 ~ -49, x = -38 ~ +38)
  const behindJesusDeepForest = [
    [-36, -36, 'cypress', 1.32], [-30, -38, 'olive',   1.30], [-23, -39, 'canopy',  1.36],
    [-16, -40, 'olive',   1.28], [-10, -40, 'cypress', 1.34], [ -4, -41, 'olive',   1.32],
    [  2, -41, 'cypress', 1.30], [  8, -40, 'canopy',  1.38], [ 15, -40, 'olive',   1.30],
    [ 21, -39, 'cypress', 1.32], [ 28, -38, 'olive',   1.28], [ 35, -36, 'canopy',  1.35],
    [-32, -45, 'olive',   1.35], [-20, -46, 'cypress', 1.38], [-11, -47, 'canopy',  1.42],
    [  0, -47, 'olive',   1.38], [ 12, -47, 'cypress', 1.40], [ 24, -46, 'canopy',  1.38],
    [ 34, -44, 'olive',   1.34]
  ];
  behindJesusDeepForest.forEach(([tx, tz, kind, sc]) => plantS2Tree(tx, tz, kind, sc, false));

  // 3) 언덕 좌·우 측면 가장자리 숲 (z = -24 ~ +8)
  [
    [-25, 4], [25, 4], [-26, -6], [26, -6], [-26, -16], [26, -16],
    [-29, -22], [29, -22], [-34, -12], [34, -12], [-34, -2], [34, -2],
    [-35, -24], [35, -24], [-32, 6], [32, 6]
  ].forEach(([tx, tz], i) => {
    const kind = i % 4 === 0 ? 'canopy' : (i % 3 === 0 ? 'cypress' : 'olive');
    plantS2Tree(tx, tz, kind, 1.15 + (i % 3) * 0.12, Math.abs(tx) <= 30);
  });

  if (typeof addLowPolyWildflowerCluster === 'function') {
    [[-10, 18], [10, 16], [-12, 4], [12, 6], [-14, -10], [14, -8], [-8, -28], [8, -28]].forEach(([fx, fz]) => {
      addLowPolyWildflowerCluster(fx, fz, 1.0);
    });
  }
  if (typeof createLowPolyAnimalMesh === 'function') {
    const deer = createLowPolyAnimalMesh('deer', 0.95);
    deer.position.set(-15, getMiracleGroundHeight(-15, -4, 2), -4);
    deer.rotation.y = 0.8;
    worldGroup.add(deer);
  }

  addLowPolyRock(-12, 6, 1.5, 0.75, '#94a3b8', true);
  addLowPolyRock( 14, -4, 1.7, 0.80, '#8c8275', true);

  [
    { x: -42, y: 30, z: -28, sc: 1.15, v: 'classic',       ry:  0.40 },
    { x:  38, y: 33, z: -24, sc: 1.25, v: 'wide_bank',     ry: -0.25 },
    { x:  -8, y: 38, z: -68, sc: 1.30, v: 'long_ribbon',   ry:  0.16 },
    { x: -34, y: 27, z:  30, sc: 1.08, v: 'soft_puff',     ry:  1.45 },
    { x:  32, y: 31, z:  36, sc: 1.18, v: 'tower_cumulus', ry: -0.90 }
  ].forEach(cfg => {
    const cl = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
    cl.position.set(cfg.x, cfg.y, cfg.z);
    cl.rotation.y = cfg.ry;
    worldGroup.add(cl);
  });

  const jY = sampleStage2SurfaceY(0, -24, hillMesh);
  miracleActiveMiniState.jesusPos.set(0, jY, -24);
  const jesusMesh = createLowPolyPersonMesh('jesus', 0);
  jesusMesh.position.set(0, jY, -24);
  worldGroup.add(jesusMesh);
  miracleActiveMiniState.jesusMesh = jesusMesh;
  miracleActiveMiniState.jesusLabel = createWorldLabel('✨ 무리를 불쌍히 여기시는 예수님');
  miracleActiveMiniState.jesusLabel.style.opacity = '0';

  // 언덕 정상 예수님 양옆 제자 2명 (식사 컷신에서 떡 광주리를 들고 무리에게 나눠 주러 이동!)
  [[-2.3, -24.6], [2.3, -24.6]].forEach(([dx, dz], di) => {
    const dMesh = createLowPolyPersonMesh('disciple', 20 + di);
    const dy = sampleStage2SurfaceY(dx, dz, hillMesh);
    dMesh.position.set(dx, dy, dz);
    dMesh.rotation.y = 0;
    const carryBasket = createOverflowingLeftoverBasketMesh(0.72, { withRing: false });
    carryBasket.position.set(0, 0.92, 0.44);
    carryBasket.visible = false;
    dMesh.add(carryBasket);
    worldGroup.add(dMesh);
    miracleActiveMiniState.hillDisciples.push({
      mesh: dMesh,
      carryBasket,
      startX: dx,
      startZ: dz,
      targetX: di === 0 ? -4.8 : 4.8,
      targetZ: -15.2
    });
  });

  // 축사 컷신용 예수님 손 위의 오병이어 도시락 & 하늘 축복 빛기둥 & 미리 불어나는 광주리 4개
  const jesusLunchBasket = createFiveLoavesTwoFishBasketMesh(0.96, { withGlow: true });
  jesusLunchBasket.position.set(0, jY + 2.0, -23.6);
  jesusLunchBasket.visible = false;
  worldGroup.add(jesusLunchBasket);
  miracleActiveMiniState.jesusLunchBasket = jesusLunchBasket;

  const blessingBeam = createHeavenlyBlessingBeamGroup();
  blessingBeam.position.set(0, jY, -24);
  worldGroup.add(blessingBeam);
  miracleActiveMiniState.blessingBeam = blessingBeam;

  [[-1.65, -23.2], [1.65, -23.2], [-2.55, -22.8], [2.55, -22.8]].forEach(([bx, bz]) => {
    const mb = createOverflowingLeftoverBasketMesh(0.88, { withRing: false });
    mb.position.set(bx, sampleStage2SurfaceY(bx, bz, hillMesh), bz);
    mb.visible = false;
    mb.scale.set(0.01, 0.01, 0.01);
    worldGroup.add(mb);
    miracleActiveMiniState.miraclePreviewBaskets.push({ mesh: mb, popTimer: 0 });
  });

  // 식사 컷신용 6개 돗자리 & 공용 음식 광주리 (초기 숨김 → 그룹 식사 컷신에서 일제히 등장!)
  MIRACLE_STAGE2_EAT_GROUPS.forEach((g) => {
    const fp = createGroupFeastPlatterMesh(g.cx, g.cz, hillMesh);
    const gy = sampleStage2SurfaceY(g.cx, g.cz, hillMesh);
    fp.position.set(g.cx, gy, g.cz);
    fp.visible = false;
    worldGroup.add(fp);
    miracleActiveMiniState.feastPlatters.push(fp);
  });

  // 12광주리 수거 진열대 (예수님 앞 양옆 12슬롯, 수거할 때마다 1개씩 팡! 쌓여감)
  MIRACLE_STAGE2_DISPLAY_SLOTS.forEach(([sx, sz]) => {
    const db = createOverflowingLeftoverBasketMesh(0.90, { withRing: false });
    db.position.set(sx, sampleStage2SurfaceY(sx, sz, hillMesh), sz);
    db.visible = false;
    db.scale.set(0.01, 0.01, 0.01);
    worldGroup.add(db);
    miracleActiveMiniState.displayedBaskets.push({ mesh: db, popTimer: 0 });
  });
  const displayLbl = createWorldLabel('🧺 모은 광주리 진열 (0/12)');
  displayLbl.style.opacity = '0';
  miracleActiveMiniState.displayLabel = displayLbl;

  // 많은 인파(52명)가 언덕에 둘러앉아 말씀을 듣는 장관 연출 (중앙 보행 통로 확보)
  const crowdRows = [
    { count: 10, rad:  6.4 },
    { count: 13, rad: 10.2 },
    { count: 14, rad: 14.2 },
    { count: 15, rad: 18.2 }
  ];
  let crowdIdx = 0;
  crowdRows.forEach((row, rIdx) => {
    for (let i = 0; i < row.count; i++) {
      const frac = i / Math.max(1, row.count - 1);
      const ang = -0.14 * Math.PI + frac * (1.28 * Math.PI);
      const jitterR = ((crowdIdx * 7) % 5 - 2) * 0.42;
      const cx = Math.cos(ang) * (row.rad + jitterR);
      const cz = -22 + Math.sin(ang) * (row.rad + jitterR) * 0.86;
      // 예수님 앞 중앙 오르막 통로(폭 약 3m)는 비워 두어 쾌적하게 이동
      if (Math.abs(cx) < 1.9 && cz > -21 && cz < -4) { crowdIdx++; continue; }
      const cy = sampleStage2SurfaceY(cx, cz, hillMesh);
      const preset = (crowdIdx % 3 === 0) ? 'woman' : (crowdIdx % 7 === 0 ? 'disciple' : 'villager');
      const pMesh = createLowPolyPersonMesh(preset, crowdIdx);
      pMesh.position.set(cx, cy, cz);
      setStage2FlatYaw(pMesh, 0, -24);
      worldGroup.add(pMesh);
      miracleActiveMiniState.crowdList.push({ mesh: pMesh, baseX: cx, baseZ: cz, phase: crowdIdx * 0.65 });
      crowdIdx++;
    }
  });

  // [요청 반영] 많은 인파 영역 전체에서 매 플레이마다 도시락 소년 위치를 완전 랜덤 배치!
  let boyX = 9.5, boyZ = -13.0;
  for (let tries = 0; tries < 60; tries++) {
    const rAng = -0.08 * Math.PI + Math.random() * (1.16 * Math.PI);
    const rDist = 7.4 + Math.random() * 11.4;
    const cxCand = Math.cos(rAng) * rDist;
    const czCand = -22 + Math.sin(rAng) * rDist * 0.85;
    // 중앙 보행 통로(|x| < 2.4), 바위((-12,6), (14,-4)), 맵 외곽 제외
    if (Math.abs(cxCand) < 2.5 && czCand > -21 && czCand < -4) continue;
    if (Math.hypot(cxCand + 12, czCand - 6) < 3.4 || Math.hypot(cxCand - 14, czCand + 4) < 3.6) continue;
    if (Math.abs(cxCand) > 19.5 || czCand < -23.5 || czCand > -4.5) continue;
    boyX = Number(cxCand.toFixed(2));
    boyZ = Number(czCand.toFixed(2));
    break;
  }
  const boyY = sampleStage2SurfaceY(boyX, boyZ, hillMesh);
  const boyGrp = new THREE.Group();
  const boyMesh = createLowPolyPersonMesh('child', 7);
  const lunchBasketGrp = createFiveLoavesTwoFishBasketMesh(0.82);
  lunchBasketGrp.position.set(0, 0.70, 0.36);
  lunchBasketGrp.visible = false; // 탐색 중에는 숨김 유지 -> 발견 시 소년이 두 손으로 들어 표시!
  boyGrp.add(boyMesh, lunchBasketGrp);
  boyGrp.position.set(boyX, boyY, boyZ);
  setStage2FlatYaw(boyGrp, 0, -24);
  boyGrp.visible = true;
  worldGroup.add(boyGrp);

  miracleActiveMiniState.boyCompanion = {
    mesh: boyGrp,
    boyMesh,
    basketGroup: lunchBasketGrp,
    active: false
  };

  const boyLbl = createWorldLabel('🍱 보리떡 5개와 물고기 2마리 도시락이 여기 있어요!');
  boyLbl.style.opacity = '0';
  miracleStageObjects.push({
    kind: 'lunch_boy',
    mesh: boyGrp,
    boyMesh,
    basketGroup: lunchBasketGrp,
    pos: new THREE.Vector3(boyX, boyY + 0.5, boyZ),
    done: false,
    label: boyLbl
  });

  // [요청 반영] 도시락을 갖고 있지 않은 어린이 함정 모델 7명 (매번 인파 곳곳에 랜덤 배치, 소년과 겹침 방지)
  const decoyLines = [
    '👧 나는 도시락이 없어요!',
    '👦 저도 도시락을 안 가져왔어요!',
    '👧 배고파요~ 저는 도시락이 없어요!',
    '👦 어? 저는 빵도 물고기도 없는데요!',
    '👧 도시락을 가진 친구가 인파 어딘가에 있어요!',
    '👦 저는 빈손으로 왔어요! 도시락이 없어요!',
    '👧 저한테는 도시락이 없어요! 다른 친구를 찾아보세요!'
  ];
  const placedKids = [{ x: boyX, z: boyZ }];
  for (let idx = 0; idx < 7; idx++) {
    let fx = (idx % 2 === 0 ? -1 : 1) * (6.5 + idx * 1.4);
    let fz = -9.5 - idx * 1.4;
    for (let t = 0; t < 40; t++) {
      const a = -0.08 * Math.PI + Math.random() * (1.16 * Math.PI);
      const r = 7.0 + Math.random() * 11.8;
      const cx2 = Math.cos(a) * r;
      const cz2 = -22 + Math.sin(a) * r * 0.85;
      if (Math.abs(cx2) < 2.4 && cz2 > -21 && cz2 < -4) continue;
      if (Math.abs(cx2) > 19.5 || cz2 < -23.5 || cz2 > -4.5) continue;
      if (placedKids.some(pk => Math.hypot(pk.x - cx2, pk.z - cz2) < 3.6)) continue;
      fx = Number(cx2.toFixed(2));
      fz = Number(cz2.toFixed(2));
      break;
    }
    placedKids.push({ x: fx, z: fz });
    const dy = sampleStage2SurfaceY(fx, fz, hillMesh);
    const dMesh = createLowPolyPersonMesh('child', idx + 12);
    dMesh.position.set(fx, dy, fz);
    setStage2FlatYaw(dMesh, 0, -24);
    dMesh.visible = true;
    worldGroup.add(dMesh);

    const dLbl = createWorldLabel(decoyLines[idx % decoyLines.length]);
    dLbl.style.opacity = '0';
    miracleStageObjects.push({
      kind: 'decoy_child',
      mesh: dMesh,
      pos: new THREE.Vector3(fx, dy + 0.5, fz),
      msg: decoyLines[idx % decoyLines.length],
      lastToastAt: 0,
      label: dLbl
    });
  }

  // 스테이지 2 시작 시 기본 시점으로 고정 + 버드뷰로 언덕을 한 번 훑고 캐릭터 시점으로 내려옴!
  window.globalCameraViewMode = 'default';
  if (typeof window.syncGlobalCameraViewButtonUI === 'function') {
    window.syncGlobalCameraViewButtonUI('default');
  } else {
    const camLbl2 = document.getElementById('global-camera-view-label');
    if (camLbl2) camLbl2.textContent = '기본';
  }

  playerPos.set(0, getMiracleGroundHeight(0, 18, 2), 18);
  lastGroundedY = playerPos.y;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = Math.PI;
  cameraYaw = 0;
  cameraTargetYaw = 0;
  currentEpisode = 'miracle';
  if (typeof rebuildPlayerAppearance === 'function') rebuildPlayerAppearance();
  snapCameraToPlayer();

  showToast('🦅 벳새다 언덕에 모인 수많은 인파를 둘러본 뒤, 보리떡 5개와 물고기 2마리 도시락을 가진 소년을 찾아보세요!');
}

function spawnTwelveLeftoverBaskets(count) {
  const st = miracleActiveMiniState;
  const total = Math.max(1, count || 12);
  const groups = MIRACLE_STAGE2_EAT_GROUPS;
  for (let i = 0; i < total; i++) {
    const g = groups[i % groups.length];
    const pairIdx = Math.floor(i / groups.length);
    const baseOutAng = Math.atan2(g.cz - (-24), g.cx);
    const sideOffset = (pairIdx % 2 === 0 ? -0.78 : 0.78);
    const ang = baseOutAng + sideOffset;
    const rad = g.rad + 1.65;
    let bx = g.cx + Math.cos(ang) * rad;
    let bz = g.cz + Math.sin(ang) * rad;
    // 모든 식사 그룹·NPC 콜라이더·중앙 보행 통로·바위 회피 보정 (6패스)
    const npcAvoidPts = [[3.55, -16.85], [0, -24], [-2.3, -24.6], [2.3, -24.6]];
    for (let pass = 0; pass < 6; pass++) {
      for (let gi = 0; gi < groups.length; gi++) {
        const og = groups[gi];
        const dx = bx - og.cx;
        const dz = bz - og.cz;
        const d = Math.hypot(dx, dz);
        const minR = og.rad + 1.50;
        if (d < minR) {
          const nx = d > 0.01 ? dx / d : Math.cos(ang);
          const nz = d > 0.01 ? dz / d : Math.sin(ang);
          bx = og.cx + nx * minR;
          bz = og.cz + nz * minR;
        }
      }
      for (let ni = 0; ni < npcAvoidPts.length; ni++) {
        const [npx, npz] = npcAvoidPts[ni];
        const dx = bx - npx;
        const dz = bz - npz;
        const d = Math.hypot(dx, dz);
        if (d < 1.65) {
          const nx = d > 0.01 ? dx / d : 1;
          const nz = d > 0.01 ? dz / d : 0;
          bx = npx + nx * 1.65;
          bz = npz + nz * 1.65;
        }
      }
      if (Math.abs(bx) < 2.1 && bz > -22 && bz < -3) bx = (bx >= 0 ? 2.4 : -2.4);
      if (Math.hypot(bx + 12, bz - 6) < 2.8) { bx += 2.6; bz -= 1.4; }
      if (Math.hypot(bx - 14, bz + 4) < 3.0) { bx -= 2.6; bz -= 1.2; }
      bx = Math.max(-25.5, Math.min(25.5, bx));
      bz = Math.max(-29.0, Math.min(13.5, bz));
    }
    bx = Number(bx.toFixed(2));
    bz = Number(bz.toFixed(2));
    const by = sampleStage2SurfaceY(bx, bz, st && st.hillMesh);

    const bGrp = createOverflowingLeftoverBasketMesh(1.0, { withRing: true });
    bGrp.position.set(bx, by, bz);
    if (bGrp.userData && bGrp.userData.ringMesh) {
      alignRingToStage2Slope(bGrp.userData.ringMesh, bx, bz, st && st.hillMesh);
    }
    worldGroup.add(bGrp);

    const lbl = createWorldLabel(`🧺 남은 조각 광주리 (${i + 1}/${total})`);
    lbl.style.opacity = '0';
    miracleStageObjects.push({
      kind: 'leftover_basket',
      mesh: bGrp,
      baseY: by,
      bobPhase: i * 0.75,
      pos: new THREE.Vector3(bx, by + 0.5, bz),
      done: false,
      label: lbl
    });
  }
}

function updateMiracleMainStage2Frame(dt, now) {
  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(dt, now);
  }
  const st = miracleActiveMiniState;
  const tSec = now * 0.001;
  let nextGuidePos = null;

  // 임시 반짝이 파티클 업데이트
  if (Array.isArray(st.fxParticles) && st.fxParticles.length > 0) {
    for (let i = st.fxParticles.length - 1; i >= 0; i--) {
      const p = st.fxParticles[i];
      p.age += dt;
      if (p.age >= p.life) {
        if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh);
        if (p.mesh && p.mesh.geometry && typeof p.mesh.geometry.dispose === 'function') p.mesh.geometry.dispose();
        if (p.mat && typeof p.mat.dispose === 'function') p.mat.dispose();
        st.fxParticles.splice(i, 1);
        continue;
      }
      const u = p.age / p.life;
      p.vy -= 4.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 5.0;
      p.mesh.scale.setScalar(Math.max(0.05, 1.0 - u * 0.85));
      p.mat.opacity = Math.max(0, 1.0 - u);
    }
  }

  // 진열 광주리 & 기적 미리보기 광주리 팝인 애니메이션
  const tickPopList = (list) => {
    if (!Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || !item.popTimer || !item.mesh || !item.mesh.visible) continue;
      item.popTimer += dt;
      const u = Math.min(1, item.popTimer / 0.42);
      const easeOut = 1 - Math.pow(1 - u, 3);
      const bounce = u < 0.7 ? (easeOut * 1.16) : (1.16 - ((u - 0.7) / 0.3) * 0.16);
      const s = Math.max(0.05, bounce);
      item.mesh.scale.set(s, s, s);
      if (u >= 1) {
        item.mesh.scale.set(1, 1, 1);
        item.popTimer = 0;
      }
    }
  };
  tickPopList(st.miraclePreviewBaskets);
  tickPopList(st.displayedBaskets);

  // 시작 버드뷰 언덕 스윕 인트로 진행 (끝나면 자동으로 캐릭터 기본 시점으로 착륙!)
  if (st.introFlyover && st.introFlyover.active) {
    st.introFlyover.timer += dt;
    if (typeof applyCoreCameraByMode === 'function') applyCoreCameraByMode();
    if (st.introFlyover.timer >= (st.introFlyover.duration || 3.4)) {
      st.introFlyover.active = false;
      if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
      if (typeof updateStageHUD === 'function') updateStageHUD();
      if (typeof window.syncMiracleStageGuideFromHUD === 'function' && window.MiracleGuideUI && window.MiracleGuideUI.activeStageInfo && !window.MiracleGuideUI.isBubbleOpen) {
        const s = window.MiracleGuideUI.activeStageInfo;
        window.MiracleGuideUI.lastAutoKey = '';
        window.syncMiracleStageGuideFromHUD(s.title, s.text, s.badge);
      }
    }
  }

  // 무리 애니메이션 (서서 듣기 / 기도 경청 / 그룹별 착석 식사 / 기쁨의 환호)
  const isEatingCut = (st.phase === 'group_eating_cutscene');
  const isSeatedGather = (st.phase === 'gather_baskets' || st.phase === 'complete_showcase');
  if (isEatingCut || isSeatedGather) {
    const seatedArr = (Array.isArray(st.seatedCrowdList) && st.seatedCrowdList.length > 0) ? st.seatedCrowdList : st.crowdList;
    if (seatedArr) {
      seatedArr.forEach(c => {
        const u = c.mesh && c.mesh.userData;
        if (!u) return;
        if (isEatingCut) {
          // 떡을 손에 들고 입으로 가져가 먹으며 고개 끄덕이는 자연스러운 식사 모션
          const eatCycle = Math.sin(now * 0.0042 + c.phase * 1.4);
          const eatLift = Math.max(0, eatCycle);
          if (u.rArm) {
            u.rArm.rotation.x = -0.72 - eatLift * 0.78;
            u.rArm.rotation.z = -0.18 - eatLift * 0.14;
          }
          if (u.rElbow) u.rElbow.rotation.x = -0.58 - eatLift * 0.78;
          if (u.lArm) {
            u.lArm.rotation.x = -0.45 + Math.sin(now * 0.0028 + c.phase) * 0.22;
            u.lArm.rotation.z = 0.20;
          }
          if (u.lElbow) u.lElbow.rotation.x = -0.52;
          if (u.head) {
            u.head.rotation.x = 0.08 + eatLift * 0.16 + Math.sin(now * 0.011 + c.phase) * 0.06 * eatLift;
            u.head.rotation.y = Math.sin(now * 0.0020 + c.phase * 1.7) * 0.22;
          }
        } else {
          const cheer = Math.sin(now * 0.0048 + c.phase) * 0.26;
          if (u.lArm) u.lArm.rotation.x = -0.55 + cheer;
          if (u.rArm) u.rArm.rotation.x = -0.55 - cheer;
          if (u.lElbow) u.lElbow.rotation.x = -0.35;
          if (u.rElbow) u.rElbow.rotation.x = -0.35;
          if (u.head) {
            u.head.rotation.x = -0.05;
            u.head.rotation.y = Math.sin(now * 0.0018 + c.phase) * 0.18;
          }
        }
      });
    }
  } else if (st.crowdList) {
    const isPraying = (st.phase === 'prayer_cutscene' && st.prayerSubPhase === 'pray_wait_amen');
    const isAmenCheer = (st.phase === 'prayer_cutscene' && st.prayerSubPhase === 'amen_miracle');
    st.crowdList.forEach(c => {
      const u = c.mesh && c.mesh.userData;
      if (!u || !u.lArm || !u.rArm) return;
      if (isPraying) {
        u.lArm.rotation.x = -0.78;
        u.rArm.rotation.x = -0.78;
        if (u.head) u.head.rotation.x = 0.28;
      } else if (isAmenCheer) {
        const w = Math.sin(now * 0.008 + c.phase) * 0.22;
        u.lArm.rotation.x = -2.25 + w;
        u.rArm.rotation.x = -2.25 - w;
        if (u.head) u.head.rotation.x = -0.15;
      } else {
        const wave = Math.sin(now * 0.005 + c.phase) * 0.25;
        u.lArm.rotation.x = -0.35 + wave;
        u.rArm.rotation.x = -0.35 - wave;
        if (u.head) u.head.rotation.x = 0;
      }
    });
  }

  if (st.phase === 'find_boy') {
    const boyObj = miracleStageObjects.find(x => x.kind === 'lunch_boy');
    // 인파가 모인 언덕 중앙 방향으로만 안내(정확한 꼬마 위치는 직접 탐색!)
    const distToCrowdCenter = Math.hypot(playerPos.x - 0, playerPos.z - (-14));
    if (distToCrowdCenter > 13.0) {
      nextGuidePos = new THREE.Vector3(0, getMiracleGroundHeight(0, -14, 2), -14);
    }

    // 함정 역할: 도시락 없는 어린이들 근접 태그 및 말풍선 토스트
    miracleStageObjects.forEach(dc => {
      if (dc.kind !== 'decoy_child') return;
      const dd = Math.hypot(playerPos.x - dc.pos.x, playerPos.z - dc.pos.z);
      updateWorldLabelPos(dc.label, dc.pos, dd < 4.2);
      if (dd < 2.2 && (!dc.lastToastAt || now - dc.lastToastAt > 4200)) {
        dc.lastToastAt = now;
        playSfx('step');
        showToast(dc.msg);
      }
    });

    if (boyObj && !boyObj.done) {
      const d = Math.hypot(playerPos.x - boyObj.pos.x, playerPos.z - boyObj.pos.z);
      // 탐색 중에는 소년의 3D 도시락을 숨기고, 플레이어가 드는 순간(bring_to_jesus)부터 표시!
      if (boyObj.basketGroup) {
        boyObj.basketGroup.visible = false;
      }
      updateWorldLabelPos(boyObj.label, boyObj.pos, d < 4.2);

      if (d < 2.4) {
        boyObj.done = true;
        // 소년이 도시락을 두 손으로 들고 플레이어 곁을 따라 예수님 앞까지 함께 동행!
        if (boyObj.basketGroup) boyObj.basketGroup.visible = true;
        boyObj.label.style.opacity = '0';
        miracleStageObjects.forEach(dc => {
          if (dc.kind === 'decoy_child' && dc.label) dc.label.style.opacity = '0';
        });
        clearStage2LunchFromPlayerHands();
        if (st.boyCompanion) st.boyCompanion.active = true;
        st.phase = 'bring_to_jesus';
        playSfx('rescue');
        showToast('🍱 도시락을 가진 소년을 찾았어요! 도시락을 든 소년과 함께 언덕 위 예수님께 가세요!');
        if (st.jesusLabel) st.jesusLabel.innerHTML = '🍞 소년과 함께 예수님께 오병이어 도시락 드리기!';
        updateStageHUD();
      }
    }
  } else if (st.phase === 'bring_to_jesus') {
    nextGuidePos = st.jesusPos;
    const jd = Math.hypot(playerPos.x - st.jesusPos.x, playerPos.z - st.jesusPos.z);
    if (st.jesusLabel) updateWorldLabelPos(st.jesusLabel, st.jesusPos, jd < MIRACLE_STAGE_TAG_DIST);

    // 예수님께서 따뜻하게 환영하며 기다리시는 모션
    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'bless');
    }

    // 동행 소년이 플레이어 우측 뒤에서 부드럽게 따라 걸어옴!
    if (st.boyCompanion && st.boyCompanion.active && st.boyCompanion.mesh) {
      const bm = st.boyCompanion.mesh;
      const sideAng = playerFacing + Math.PI * 0.72;
      const tx = playerPos.x + Math.sin(sideAng) * 1.65;
      const tz = playerPos.z + Math.cos(sideAng) * 1.65;
      const dx = tx - bm.position.x;
      const dz = tz - bm.position.z;
      const dist = Math.hypot(dx, dz);
      let isMoving = false;
      let moveSpd = 0;
      bm.rotation.x = 0;
      bm.rotation.z = 0;
      if (dist > 0.35) {
        moveSpd = Math.min(8.2, Math.max(2.2, dist * 3.4));
        const step = Math.min(dist, moveSpd * dt);
        bm.position.x += (dx / dist) * step;
        bm.position.z += (dz / dist) * step;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - bm.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bm.rotation.y += diff * Math.min(1, dt * 9.0);
        isMoving = true;
      } else {
        const faceJesusYaw = Math.atan2(0 - bm.position.x, -24 - bm.position.z);
        let diff = faceJesusYaw - bm.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bm.rotation.y += diff * Math.min(1, dt * 5.0);
      }
      bm.position.y = sampleStage2SurfaceY(bm.position.x, bm.position.z, st.hillMesh);
      const carryBob = isMoving ? Math.sin(now * 0.011) * 0.04 : Math.sin(now * 0.0025) * 0.015;
      if (st.boyCompanion.boyMesh && typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(
          st.boyCompanion.boyMesh,
          {
            speed: moveSpd,
            isMoving,
            lArmX: -0.82 + carryBob,
            rArmX: -0.82 + carryBob,
            lArmZ: 0.22,
            rArmZ: -0.22,
            lElbowX: -0.68,
            rElbowX: -0.68,
            lWristX: 0.18,
            rWristX: 0.18
          },
          dt
        );
      }
      if (st.boyCompanion.basketGroup && st.boyCompanion.boyMesh) {
        st.boyCompanion.basketGroup.visible = true;
        bm.updateMatrixWorld(true);
        const bu = st.boyCompanion.boyMesh.userData;
        const lG = bu && (bu.lGrip || bu.lWrist);
        const rG = bu && (bu.rGrip || bu.rWrist);
        if (lG && rG) {
          lG.getWorldPosition(_s2BoyHandL);
          rG.getWorldPosition(_s2BoyHandR);
          _s2BoyHandMid.addVectors(_s2BoyHandL, _s2BoyHandR).multiplyScalar(0.5);
          bm.worldToLocal(_s2BoyHandMid);
          st.boyCompanion.basketGroup.position.set(_s2BoyHandMid.x, _s2BoyHandMid.y - 0.05, _s2BoyHandMid.z + 0.11);
        } else {
          st.boyCompanion.basketGroup.position.set(0, 0.70 + carryBob * 0.25, 0.38);
        }
      }
    }

    if (jd < 3.0) {
      startMiracleStage2PrayerCutscene();
      return;
    }
  } else if (st.phase === 'prayer_cutscene') {
    window.__ep4SkipArmAnimThisFrame = true;
    st.phaseTimer += dt;
    st.subTimer += dt;

    if (st.prayerSubPhase === 'offer' && st.subTimer >= 2.8) {
      st.prayerSubPhase = 'pray_wait_amen';
      st.subTimer = 0;
      syncMiracleStage2UI();
    } else if (st.prayerSubPhase === 'amen_miracle') {
      if (st.subTimer >= 1.8 && !st._amenNextShown) {
        st._amenNextShown = true;
        syncMiracleStage2UI();
      }
      if (st.subTimer >= 5.2) {
        st._amenNextShown = false;
        startMiracleStage2EatingCutscene();
        return;
      }
    }

    // 예수님 팔 & 고개 축사 기도 애니메이션
    const ju = st.jesusMesh && st.jesusMesh.userData;
    const isOffer = (st.prayerSubPhase === 'offer');
    const isWaitAmen = (st.prayerSubPhase === 'pray_wait_amen');
    const isAmen = (st.prayerSubPhase === 'amen_miracle');
    const targetArmX = isOffer ? -1.18 : (isWaitAmen ? -2.28 : -2.42 + Math.sin(tSec * 3.0) * 0.06);
    const targetElbowX = isOffer ? -0.46 : -0.26;
    const targetHeadX = isOffer ? 0.08 : -0.42;
    const targetTorsoP = isOffer ? 0.08 : -0.06;
    if (ju) {
      const k = Math.min(1, dt * 4.5);
      if (ju.lArm) {
        ju.lArm.rotation.x = THREE.MathUtils.lerp(ju.lArm.rotation.x, targetArmX, k);
        ju.lArm.rotation.z = THREE.MathUtils.lerp(ju.lArm.rotation.z, 0.22, k);
      }
      if (ju.rArm) {
        ju.rArm.rotation.x = THREE.MathUtils.lerp(ju.rArm.rotation.x, targetArmX, k);
        ju.rArm.rotation.z = THREE.MathUtils.lerp(ju.rArm.rotation.z, -0.22, k);
      }
      if (ju.lElbow) ju.lElbow.rotation.x = THREE.MathUtils.lerp(ju.lElbow.rotation.x, targetElbowX, k);
      if (ju.rElbow) ju.rElbow.rotation.x = THREE.MathUtils.lerp(ju.rElbow.rotation.x, targetElbowX, k);
      if (ju.head) {
        ju.head.rotation.x = THREE.MathUtils.lerp(ju.head.rotation.x, targetHeadX, k);
        ju.head.rotation.y = THREE.MathUtils.lerp(ju.head.rotation.y, 0, k);
      }
      if (ju.torsoPivot) {
        ju.torsoPivot.rotation.x = THREE.MathUtils.lerp(ju.torsoPivot.rotation.x, targetTorsoP, k);
      }
    }

    // 예수님 두 손 사이에 오병이어 도시락 바구니 밀착 배치 + 축복 글로우
    if (st.jesusLunchBasket && st.jesusMesh) {
      st.jesusMesh.updateMatrixWorld(true);
      const lGrip = ju && (ju.lGrip || ju.lWrist || ju.lArm);
      const rGrip = ju && (ju.rGrip || ju.rWrist || ju.rArm);
      if (lGrip && rGrip) {
        const pL = new THREE.Vector3();
        const pR = new THREE.Vector3();
        lGrip.getWorldPosition(pL);
        rGrip.getWorldPosition(pR);
        st.jesusLunchBasket.position.set(
          (pL.x + pR.x) * 0.5,
          (pL.y + pR.y) * 0.5 - 0.04,
          (pL.z + pR.z) * 0.5 + 0.08
        );
      } else {
        const jY = getMiracleGroundHeight(0, -24, 2);
        st.jesusLunchBasket.position.set(0, jY + (isOffer ? 1.38 : 2.32), -23.45);
      }
      const glowGrp = st.jesusLunchBasket.userData && st.jesusLunchBasket.userData.glowGroup;
      if (glowGrp && glowGrp.visible && glowGrp.userData) {
        const gp = 1.0 + Math.sin(tSec * 6.0) * 0.14;
        if (glowGrp.userData.orb) glowGrp.userData.orb.scale.setScalar(gp);
        if (Array.isArray(glowGrp.userData.sparkles)) {
          glowGrp.userData.sparkles.forEach((sp, si) => {
            const a = sp.ang + tSec * 2.4;
            sp.mesh.position.set(Math.cos(a) * 0.56, 0.34 + Math.sin(tSec * 4.0 + si) * 0.14, Math.sin(a) * 0.56);
            sp.mesh.rotation.y = tSec * 4.0 + si;
          });
        }
      }
    }

    // 하늘 황금 축복 빛기둥
    if (st.blessingBeam && st.blessingBeam.userData && typeof st.blessingBeam.userData.update === 'function') {
      const targetIntensity = isOffer ? 0.18 : (isWaitAmen ? 0.42 : 1.0);
      st._beamIntensity = THREE.MathUtils.lerp(st._beamIntensity || 0, targetIntensity, Math.min(1, dt * 3.2));
      st.blessingBeam.userData.update(tSec, st._beamIntensity);
    }

    // 플레이어 & 소년 경건한 기도/기쁨 포즈
    if (typeof playerLimbs !== 'undefined' && playerLimbs) {
      if (isAmen) {
        const wave = Math.sin(tSec * 7.5) * 0.22;
        if (playerLimbs.lArm) playerLimbs.lArm.rotation.x = -2.28 + wave;
        if (playerLimbs.rArm) playerLimbs.rArm.rotation.x = -2.28 - wave;
        if (playerLimbs.head) playerLimbs.head.rotation.x = -0.18;
      } else {
        if (playerLimbs.lArm) playerLimbs.lArm.rotation.x = -0.82;
        if (playerLimbs.rArm) playerLimbs.rArm.rotation.x = -0.82;
        if (playerLimbs.head) playerLimbs.head.rotation.x = isWaitAmen ? 0.22 : -0.10;
      }
    }
    if (st.boyCompanion && st.boyCompanion.boyMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.boyCompanion.boyMesh, dt, now, isAmen ? 'celebrate' : 'idle');
    }
  } else if (st.phase === 'group_eating_cutscene') {
    st.phaseTimer += dt;
    if ((st.eatingShot || 0) === 0 && st.phaseTimer >= 3.8) {
      st.eatingShot = 1;
      syncMiracleStage2UI();
    }

    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'bless');
    }

    // 제자 2명이 바구니를 들고 그룹 0·1 방향으로 나눠 주러 걸어감
    if (Array.isArray(st.hillDisciples)) {
      const walkU = Math.min(1, st.phaseTimer / 3.4);
      const smoothU = walkU * walkU * (3 - 2 * walkU);
      st.hillDisciples.forEach((d) => {
        const nx = d.startX + (d.targetX - d.startX) * smoothU;
        const nz = d.startZ + (d.targetZ - d.startZ) * smoothU;
        const ny = getMiracleGroundHeight(nx, nz, 2);
        d.mesh.position.set(nx, ny, nz);
        d.mesh.rotation.y = Math.atan2(d.targetX - d.startX, d.targetZ - d.startZ);
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(
            d.mesh,
            { speed: walkU < 0.98 ? 2.6 : 0, isMoving: walkU < 0.98, lArmX: -0.82, rArmX: -0.82, lElbowX: -0.62, rElbowX: -0.62 },
            dt
          );
        }
      });
    }

    // 기쁨의 황금 반짝이 간헐 분출
    if (!st._lastFeastSparkle || now - st._lastFeastSparkle > 850) {
      st._lastFeastSparkle = now;
      const g = MIRACLE_STAGE2_EAT_GROUPS[Math.floor(Math.random() * MIRACLE_STAGE2_EAT_GROUPS.length)];
      spawnStage2SparkleBurst(g.cx, getMiracleGroundHeight(g.cx, g.cz, 2) + 0.9, g.cz, 0xfde047, 5);
    }
  } else if (st.phase === 'gather_baskets') {
    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'bless');
    }
    if (st.displayLabel && st.basketsGathered > 0) {
      st.displayLabel.innerHTML = `🧺 모은 광주리 진열 (${st.basketsGathered}/${st.reqBaskets})`;
      updateWorldLabelPos(st.displayLabel, new THREE.Vector3(0, getMiracleGroundHeight(0, -22.2, 2) + 1.2, -22.2), true);
    }

    let closestDist = Infinity;
    miracleStageObjects.forEach(obj => {
      if (obj.kind !== 'leftover_basket' || obj.done) return;
      obj.mesh.position.y = obj.baseY + Math.sin(now * 0.0035 + (obj.bobPhase || 0)) * 0.05;
      if (obj.mesh.userData && obj.mesh.userData.ringMesh) {
        const rp = 0.95 + Math.sin(now * 0.0045 + (obj.bobPhase || 0)) * 0.08;
        obj.mesh.userData.ringMesh.scale.set(rp, 1, rp);
      }
      const d = Math.hypot(playerPos.x - obj.pos.x, playerPos.z - obj.pos.z);
      updateWorldLabelPos(obj.label, obj.pos, d < MIRACLE_STAGE_TAG_DIST);
      if (d < closestDist) {
        closestDist = d;
        nextGuidePos = obj.pos;
      }

      if (d < 2.3) {
        obj.done = true;
        obj.mesh.visible = false;
        obj.label.style.opacity = '0';
        const gatheredIdx = st.basketsGathered;
        st.basketsGathered++;
        playSfx('rescue');
        spawnStage2SparkleBurst(obj.pos.x, obj.pos.y + 0.35, obj.pos.z, 0x4ade80, 10);

        // 예수님 앞 12광주리 진열대에 1개씩 차곡차곡 팡! 나타나게 연출
        if (Array.isArray(st.displayedBaskets) && st.displayedBaskets[gatheredIdx]) {
          const slot = st.displayedBaskets[gatheredIdx];
          slot.mesh.visible = true;
          slot.popTimer = 0.001;
          spawnStage2SparkleBurst(slot.mesh.position.x, slot.mesh.position.y + 0.65, slot.mesh.position.z, 0xfde047, 8);
        }

        if (st.basketsGathered >= st.reqBaskets) {
          startMiracleStage2CompleteShowcase();
          return;
        } else {
          updateStageHUD();
          showToast(`🧺 남은 조각 광주리 수거 & 진열! (${st.basketsGathered}/${st.reqBaskets})`);
        }
      }
    });
  } else if (st.phase === 'complete_showcase') {
    window.__ep4SkipArmAnimThisFrame = true;
    st.phaseTimer += dt;
    if (st.jesusMesh && typeof window.updateDiscipleSmoothPose === 'function') {
      window.updateDiscipleSmoothPose(st.jesusMesh, dt, now, 'open_arms');
    }
    if (st.phaseTimer >= 3.6) {
      finishMiracleStage2ToModal();
      return;
    }
  }

  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
    const isEffSenior = (typeof isEffectiveSeniorMode === 'function')
      ? isEffectiveSeniorMode(currentEpisode, currentMode)
      : (currentMode === 'senior' || currentMode === 'timeattack');
    const dialogOpen = (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
    const introActive = Boolean(st.introFlyover && st.introFlyover.active);
    const cutsceneActive = Boolean(st.cutsceneActive);
    guideArrowGroup.visible = Boolean(nextGuidePos && !isEffSenior && !dialogOpen && !introActive && !cutsceneActive);
    if (guideArrowGroup.visible && nextGuidePos) {
      const baseFacing = (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing;
      guideArrowGroup.rotation.y = Math.atan2(nextGuidePos.x - playerPos.x, nextGuidePos.z - playerPos.z) - baseFacing;
    }
  }
}

// -------------------------------------------------------------------------
// [스테이지 공용] 리디자인 소프트 로우 폴리곤 비정형 예루살렘 성전 & 외곽 계단 성문 단지 빌더
// - 오픈월드 성전과 동일한 비정형 석조 매스 · 아치 성문 · 붉은 휘장 · 야긴/보아스 기둥 · 정점색 병합 적용
// -------------------------------------------------------------------------
function buildStageJerusalemTemple(cx = 0, cy = 0, cz = 54, scale = 1.0, rotY = 0, withOuterGate = true, gateDist = 16) {
  const cSandBase   = '#dfc79e';
  const cSandDark   = '#cfa972';
  const cCourtWall  = '#ebd6b0';
  const cWhiteWarm  = '#f7f4ec';
  const cWhiteShade = '#e8e0d2';
  const cGoldMain   = '#eab308';
  const cGoldBright = '#facc15';
  const cBronze     = '#92400e';
  const cCrimson    = '#991b1b';
  const cDarkVoid   = '#23170f';

  const rootGrp = new THREE.Group();
  const makeOrgBox = (target, w, h, d, col, x, y, z, seed, irr = 0.032, taper = 0.96, seg = 2) => {
    const geo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(w, h, d, seed, irr, taper, seg)
      : new THREE.BoxGeometry(w, h, d);
    const m = createLowPolyMesh(geo, col, x, y, z, true);
    target.add(m);
    return m;
  };

  // [A] 전면 외곽 비정형 망루 & 양측 계단 성문
  if (withOuterGate) {
    const outerGateGrp = new THREE.Group();
    [-4.0, 4.0].forEach((tx, idx) => {
      makeOrgBox(outerGateGrp, 2.55, 5.2, 2.55, cCourtWall, tx, 2.6, 0, 610 + idx, 0.038, 0.89, 2);
      makeOrgBox(outerGateGrp, 2.75, 0.44, 2.75, cSandDark, tx, 5.34, 0, 614 + idx, 0.04, 0.96, 1);
      [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]].forEach(([mx, mz], mi) => {
        makeOrgBox(outerGateGrp, 0.46, 0.50, 0.46, cCourtWall, tx + mx, 5.76, mz, 620 + idx * 4 + mi, 0.08, 0.86, 1);
      });
      outerGateGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.42, 1.05, 2.62), cDarkVoid, tx, 3.25, 0, false));
    });
    makeOrgBox(outerGateGrp, 6.0, 0.96, 1.90, cSandDark, 0, 4.55, 0, 630, 0.036, 0.96, 2);
    makeOrgBox(outerGateGrp, 3.3, 0.40, 2.02, cGoldMain, 0, 4.58, 0, 631, 0.04, 0.96, 1);
    [-2.65, 2.65].forEach((bx, bi) => {
      makeOrgBox(outerGateGrp, 0.68, 1.05, 0.68, cSandBase, bx, 0.52, -1.55, 634 + bi, 0.05, 0.92, 1);
      const br = createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.20, 0.36, 7), cBronze, bx, 1.22, -1.55, false);
      const fl = createLowPolyMesh(new THREE.DodecahedronGeometry(0.20, 0), '#fb923c', bx, 1.50, -1.55, false);
      fl.userData._emissiveGlow = true;
      outerGateGrp.add(br, fl);
    });
    [-7.4, 7.4].forEach((wx, idx) => {
      makeOrgBox(outerGateGrp, 4.5, 3.85, 1.65, cSandBase, wx, 1.92, 0, 640 + idx, 0.034, 0.94, 2);
    });
    [-10.2, 10.2].forEach((ox, idx) => {
      makeOrgBox(outerGateGrp, 2.40, 4.85, 2.40, cCourtWall, ox, 2.42, 0, 645 + idx, 0.038, 0.89, 2);
      makeOrgBox(outerGateGrp, 2.62, 0.42, 2.62, cSandDark, ox, 4.96, 0, 648 + idx, 0.04, 0.96, 1);
    });
    [-8.6, -7.4, -6.2, 6.2, 7.4, 8.6].forEach((bx, bi) => {
      makeOrgBox(outerGateGrp, 0.56, 0.54, 0.64, cSandDark, bx, 4.08, -0.45, 665 + bi, 0.08, 0.88, 1);
    });
    [-7.4, 7.4].forEach((sx, si) => {
      for (let s = 0; s < 4; s++) {
        const sh = 0.45 * (s + 1);
        const sd = 2.8 - s * 0.6;
        makeOrgBox(outerGateGrp, 3.6, sh, sd, s % 2 === 0 ? cSandDark : cSandBase, sx, sh * 0.5, -1.8 + s * 0.3, 675 + si * 4 + s, 0.035, 0.97, 1);
      }
    });
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(outerGateGrp, { registerWall: true, castShadow: true });
    }
    outerGateGrp.position.set(0, 0, -gateDist);
    rootGrp.add(outerGateGrp);
  }

  // [B] 비정형 사암 기단 & 4모서리 망루 성벽 & 순백색 성소 본관 (야긴·보아스 청동기둥 + 붉은 휘장)
  const templeGrp = new THREE.Group();
  makeOrgBox(templeGrp, 18.2, 1.25, 16.2, cSandBase, 0, 0.62, 0, 701, 0.028, 0.95, 2);
  makeOrgBox(templeGrp, 15.6, 0.56, 13.6, cSandDark, 0, 1.48, 0.1, 702, 0.025, 0.97, 2);
  for (let s = 0; s < 3; s++) {
    const sh = 0.40 * (s + 1);
    const sd = 2.6 - s * 0.68;
    makeOrgBox(templeGrp, 8.0 - s * 0.35, sh, sd, s % 2 === 0 ? cSandDark : cSandBase, 0, sh * 0.5, -8.5 + s * 0.34, 710 + s, 0.035, 0.97, 1);
  }

  const wH = 2.75, wT = 0.85;
  makeOrgBox(templeGrp, 5.5, wH, wT, cCourtWall, -4.7, 1.2 + wH * 0.5, -6.5, 720, 0.032, 0.94, 2);
  makeOrgBox(templeGrp, 5.5, wH, wT, cCourtWall,  4.7, 1.2 + wH * 0.5, -6.5, 721, 0.032, 0.94, 2);
  makeOrgBox(templeGrp, 4.4, 0.92, wT + 0.14, cSandDark, 0, 1.2 + wH - 0.35, -6.5, 722, 0.035, 0.95, 2);
  makeOrgBox(templeGrp, 15.2, wH, wT, cCourtWall, 0, 1.2 + wH * 0.5, 6.5, 723, 0.030, 0.94, 2);
  makeOrgBox(templeGrp, wT, wH, 13.0, cCourtWall, -7.3, 1.2 + wH * 0.5, 0, 724, 0.030, 0.94, 2);
  makeOrgBox(templeGrp, wT, wH, 13.0, cCourtWall,  7.3, 1.2 + wH * 0.5, 0, 725, 0.030, 0.94, 2);

  if (typeof createOrganicArchedEntranceGroup === 'function') {
    const outerArch = createOrganicArchedEntranceGroup(2.15, 2.35, cSandDark, cDarkVoid, cGoldMain, 728);
    outerArch.position.set(0, 1.22, -6.55);
    outerArch.rotation.y = Math.PI;
    templeGrp.add(outerArch);
  }

  [[-7.3, -6.5], [7.3, -6.5], [-7.3, 6.5], [7.3, 6.5]].forEach(([tx, tz], idx) => {
    makeOrgBox(templeGrp, 2.35, 4.1, 2.35, cCourtWall, tx, 1.2 + 2.05, tz, 750 + idx, 0.038, 0.88, 2);
    makeOrgBox(templeGrp, 2.55, 0.44, 2.55, cSandDark, tx, 1.2 + 4.18, tz, 755 + idx, 0.04, 0.96, 1);
  });

  makeOrgBox(templeGrp, 5.6, 3.6, 1.75, cCourtWall, 0, 1.65 + 1.80, -2.55, 780, 0.032, 0.94, 2);
  makeOrgBox(templeGrp, 6.1, 0.44, 2.05, cSandDark,  0, 1.65 + 3.72, -2.55, 781, 0.04, 0.96, 1);
  if (typeof createOrganicArchedEntranceGroup === 'function') {
    const innerArch = createOrganicArchedEntranceGroup(2.1, 2.55, cGoldMain, cDarkVoid, cBronze, 782);
    innerArch.position.set(0, 1.65, -3.40);
    innerArch.rotation.y = Math.PI;
    templeGrp.add(innerArch);
  }

  const sBaseY = 1.68, sH = 8.6;
  makeOrgBox(templeGrp, 11.0, sH, 3.0, cWhiteWarm, 0, sBaseY + sH * 0.5, 0.15, 800, 0.022, 0.96, 2);
  makeOrgBox(templeGrp,  9.6, sH, 6.0, cWhiteWarm, 0, sBaseY + sH * 0.5, 2.85, 801, 0.022, 0.96, 2);
  makeOrgBox(templeGrp,  4.5, 6.2, 0.50, cWhiteShade, 0, sBaseY + 3.1, -1.28, 810, 0.03, 0.97, 2);
  makeOrgBox(templeGrp,  4.8, 0.42, 0.62, cGoldMain,  0, sBaseY + 6.32, -1.32, 814, 0.04, 0.96, 1);
  templeGrp.add(
    createLowPolyMesh(new THREE.BoxGeometry(3.2, 5.3, 0.18), cDarkVoid, 0, sBaseY + 2.65, -1.42, false),
    createLowPolyMesh(createOrganicBoxGeo(1.75, 4.95, 0.18, 813, 0.03, 0.98, 2), cGoldMain, 0, sBaseY + 2.52, -1.52, true),
    createLowPolyMesh(createOrganicBoxGeo(0.76, 5.15, 0.24, 811, 0.08, 0.92, 2), cCrimson, -1.16, sBaseY + 2.62, -1.60, true),
    createLowPolyMesh(createOrganicBoxGeo(0.76, 5.15, 0.24, 812, 0.08, 0.92, 2), cCrimson,  1.16, sBaseY + 2.62, -1.60, true),
    createLowPolyMesh(createOrganicBoxGeo(3.25, 0.56, 0.26, 815, 0.06, 0.96, 2), cCrimson, 0, sBaseY + 5.12, -1.62, true)
  );
  [-2.45, 2.45].forEach(px => {
    templeGrp.add(
      createLowPolyMesh(new THREE.CylinderGeometry(0.46, 0.54, 0.55, 8), cSandDark, px, sBaseY + 0.28, -1.68, true),
      createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.38, 5.4, 8), cBronze, px, sBaseY + 3.2, -1.68, true),
      createLowPolyMesh(new THREE.CylinderGeometry(0.56, 0.34, 0.72, 8), cGoldBright, px, sBaseY + 6.15, -1.68, true)
    );
  });

  const pilH = sH - 1.4;
  [-4.5, -3.2, 3.2, 4.5].forEach((px, i) => {
    templeGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.34, pilH, 6), cWhiteShade, px, sBaseY + pilH * 0.5, -1.34, true));
    makeOrgBox(templeGrp, 0.78, 0.44, 0.52, cGoldMain, px, sBaseY + pilH + 0.16, -1.34, 820 + i, 0.06, 1.08, 1);
  });

  const topY = sBaseY + sH;
  makeOrgBox(templeGrp, 11.4, 0.58, 3.35, cGoldMain,   0, topY - 0.55, 0.15, 850, 0.03, 1.02, 2);
  makeOrgBox(templeGrp, 10.0, 0.58, 6.25, cGoldMain,   0, topY - 0.55, 2.85, 851, 0.03, 1.02, 2);
  makeOrgBox(templeGrp, 11.6, 0.48, 3.55, cWhiteShade, 0, topY + 0.06, 0.15, 852, 0.03, 1.01, 2);
  makeOrgBox(templeGrp, 10.2, 0.48, 6.45, cWhiteShade, 0, topY + 0.06, 2.85, 853, 0.03, 1.01, 2);
  makeOrgBox(templeGrp, 11.7, 0.34, 3.65, cGoldBright, 0, topY + 0.45, 0.15, 854, 0.03, 1.00, 1);
  makeOrgBox(templeGrp, 10.3, 0.34, 6.55, cGoldBright, 0, topY + 0.45, 2.85, 855, 0.03, 1.00, 1);

  const spikeGeo = new THREE.ConeGeometry(0.28, 0.80, 4);
  for (let i = -5; i <= 5; i++) {
    const sp = createLowPolyMesh(spikeGeo, cGoldBright, i * 1.02, topY + 0.98, -1.48, false);
    sp.rotation.y = Math.PI / 4;
    templeGrp.add(sp);
  }
  for (let i = -4; i <= 4; i++) {
    const sp = createLowPolyMesh(spikeGeo, cGoldBright, i * 1.08, topY + 0.98, 5.82, false);
    sp.rotation.y = Math.PI / 4;
    templeGrp.add(sp);
  }

  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(templeGrp, { registerWall: true, castShadow: true });
  }
  rootGrp.add(templeGrp);
  rootGrp.position.set(cx, cy, cz);
  rootGrp.rotation.y = rotY;
  rootGrp.scale.set(scale, scale, scale);
  worldGroup.add(rootGrp);

  if (Math.abs(rotY) < 0.05 && scale >= 0.9) {
    colliders.push(
      { minX: cx - 9.3 * scale, maxX: cx + 9.3 * scale, minZ: cz - 8.2 * scale, maxZ: cz + 8.3 * scale },
      { minX: cx - 4.2 * scale, maxX: cx + 4.2 * scale, minZ: cz - 10.0 * scale, maxZ: cz - 7.9 * scale }
    );
    if (withOuterGate) {
      const gz = cz - gateDist * scale;
      colliders.push(
        { minX: cx - 11.8 * scale, maxX: cx - 2.6 * scale, minZ: gz - 3.6 * scale, maxZ: gz + 1.8 * scale },
        { minX: cx + 2.6 * scale,  maxX: cx + 11.8 * scale, minZ: gz - 3.6 * scale, maxZ: gz + 1.8 * scale }
      );
    }
  }
  return rootGrp;
}

// -------------------------------------------------------------------------
// [공용 헬퍼] 얼굴·두건 관통 0% — 등에 지는 나무 십자가 모델 빌더
// - 수직 기둥과 가로 들보를 등 뒤(-Z <= -0.45)에 깔끔히 안착시키고 어깨 결속 로프 표현
// -------------------------------------------------------------------------
function createCarryableWoodenCross(scale = 1.0) {
  const crossGrp = new THREE.Group();
  const cWoodDark  = '#562b10';
  const cWoodGrain = '#6e3a18';
  const cRope      = '#ccb082';
  const mkOrg = (w, h, d, col, x, y, z, sd, irr = 0.09, taper = 0.92, seg = 2) => {
    const geo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(w, h, d, sd, irr, taper, seg)
      : new THREE.BoxGeometry(w, h, d);
    return createLowPolyMesh(geo, col, x, y, z, true);
  };

  // 비정형 손도끼 가공 세로 기둥 (등 뒤 z = -0.56 위치, 머리/후드 관통 0%)
  const vBeam = mkOrg(0.21, 2.74, 0.19, cWoodDark, 0, 1.44, -0.56, 401, 0.10, 0.91, 2);
  vBeam.rotation.x = 0.08;
  // 비정형 가로 들보 (끝단이 거칠게 다듬어진 통나무)
  const hBeam = mkOrg(2.08, 0.20, 0.18, cWoodGrain, 0, 1.98, -0.51, 402, 0.11, 0.94, 3);
  hBeam.rotation.z = 0.025;
  // 중앙 교차점 X자 결속 밧줄 & 나무 쐐기
  const knotA = mkOrg(0.32, 0.08, 0.25, cRope, 0, 1.98, -0.51, 403, 0.06, 0.96, 1);
  knotA.rotation.z = 0.78;
  const knotB = mkOrg(0.32, 0.08, 0.25, cRope, 0, 1.98, -0.51, 404, 0.06, 0.96, 1);
  knotB.rotation.z = -0.78;
  const strapL = createBranchSegmentMesh(new THREE.Vector3(-0.26, 1.92, -0.45), new THREE.Vector3(-0.24, 1.50, 0.04), 0.032, 0.032, cRope);
  const strapR = createBranchSegmentMesh(new THREE.Vector3( 0.26, 1.92, -0.45), new THREE.Vector3( 0.24, 1.50, 0.04), 0.032, 0.032, cRope);

  crossGrp.add(vBeam, hBeam, knotA, knotB, strapL, strapR);
  crossGrp.scale.set(scale, scale, scale);
  crossGrp.userData.crossStyle = 'organic_soft_lowpoly_v13';
  return crossGrp;
}

// -------------------------------------------------------------------------
// 4. [메인 스테이지 3] 십자가 사건: 예루살렘 남쪽 마을·성전 + 시야 차단 중앙 건물 너머 1세기 이스라엘 광장
//    + 로마 군인들과 함께 오르는 사방 경사 3D 골고다 언덕과 세 십자가
// -------------------------------------------------------------------------
function createStage3TerrainSurfaceSampler(meshes, fallbackFn, bounds = { minX: -30, maxX: 30, minZ: -64, maxZ: 38 }) {
  const tris = [];
  const cellSize = 4.0;
  const grid = new Map();
  const minX = bounds.minX;
  const maxX = bounds.maxX;
  const minZ = bounds.minZ;
  const maxZ = bounds.maxZ;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  const addTri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const tMinX = Math.min(ax, bx, cx);
    const tMaxX = Math.max(ax, bx, cx);
    const tMinZ = Math.min(az, bz, cz);
    const tMaxZ = Math.max(az, bz, cz);
    if (tMaxX < minX || tMinX > maxX || tMaxZ < minZ || tMinZ > maxZ) return;

    const denom = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(denom) < 1e-7) return;

    const idx = tris.length;
    tris.push({ ax, ay, az, bx, by, bz, cx, cy, cz, denom, tMinX, tMaxX, tMinZ, tMaxZ });

    const c0 = Math.floor(tMinX / cellSize);
    const c1 = Math.floor(tMaxX / cellSize);
    const r0 = Math.floor(tMinZ / cellSize);
    const r1 = Math.floor(tMaxZ / cellSize);
    for (let ix = c0; ix <= c1; ix++) {
      for (let iz = r0; iz <= r1; iz++) {
        const key = `${ix},${iz}`;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(idx);
      }
    }
  };

  (meshes || []).forEach(root => {
    if (!root || typeof root.traverse !== 'function') return;
    root.updateMatrixWorld(true);
    root.traverse(obj => {
      if (!obj || !obj.isMesh || !obj.geometry || !obj.geometry.attributes || !obj.geometry.attributes.position) return;
      const geo = obj.geometry;
      const pos = geo.attributes.position;
      const index = geo.index;
      const mw = obj.matrixWorld;
      const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
      for (let t = 0; t < triCount; t++) {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        vA.set(pos.getX(i0), pos.getY(i0), pos.getZ(i0)).applyMatrix4(mw);
        vB.set(pos.getX(i1), pos.getY(i1), pos.getZ(i1)).applyMatrix4(mw);
        vC.set(pos.getX(i2), pos.getY(i2), pos.getZ(i2)).applyMatrix4(mw);
        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        nrm.crossVectors(e1, e2);
        const len = nrm.length();
        if (len < 1e-6 || Math.abs(nrm.y) / len < 0.35) continue;
        addTri(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
      }
    });
  });

  const sampleY = (x, z) => {
    const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
    const bucket = grid.get(key);
    let bestY = -Infinity;
    if (bucket) {
      const eps = -1e-4;
      for (let i = 0; i < bucket.length; i++) {
        const t = tris[bucket[i]];
        if (x < t.tMinX - 1e-4 || x > t.tMaxX + 1e-4 || z < t.tMinZ - 1e-4 || z > t.tMaxZ + 1e-4) continue;
        const w1 = ((t.bz - t.cz) * (x - t.cx) + (t.cx - t.bx) * (z - t.cz)) / t.denom;
        if (w1 < eps) continue;
        const w2 = ((t.cz - t.az) * (x - t.cx) + (t.ax - t.cx) * (z - t.cz)) / t.denom;
        if (w2 < eps) continue;
        const w3 = 1 - w1 - w2;
        if (w3 < eps) continue;
        const y = w1 * t.ay + w2 * t.by + w3 * t.cy;
        if (y > bestY) bestY = y;
      }
    }
    if (bestY > -Infinity) return bestY;
    return typeof fallbackFn === 'function' ? fallbackFn(x, z) : 0;
  };

  const sampleSlopeAlong = (x, z, dirX, dirZ, span = 0.42) => {
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / dLen;
    const nz = dirZ / dLen;
    const yFront = sampleY(x + nx * span, z + nz * span);
    const yBack = sampleY(x - nx * span, z - nz * span);
    return Math.atan2(yFront - yBack, span * 2);
  };

  return { sampleY, sampleSlopeAlong, triangleCount: tris.length };
}

function buildMiracleMainStage3Cross() {
  clearWorld();
  resetMiracleBoatRockingTransform();
  miracleSubMode = 'main3_cross';
  miracleStageObjects = [];

  if (window.MiracleDayNight) {
    window.MiracleDayNight.clearNightLightSources();
    window.MiracleDayNight.stageControlled = false;
    window.MiracleDayNight.freezeForNightMission = false;
    window.MiracleDayNight.stormDarkness = 0;
  }
  if (typeof setupMiracleDynamicSunAndShadows === 'function') {
    setupMiracleDynamicSunAndShadows();
  }

  scene.background = new THREE.Color(0x94a3b8);
  scene.fog = new THREE.Fog(0x94a3b8, 60, 210);

  miracleActiveMiniState = {
    phase: 'find_jesus',
    cluesFound: 0,
    reqClues: 2,
    jesusMesh: null,
    jesusLabel: null,
    crossProp: null,
    playerCrossMesh: null,
    escortSoldiers: [],
    skyClouds: [],
    campfires: [],
    goalRing: null,
    goalPos: new THREE.Vector3(0, getMiracleGroundHeight(0, -50, 3), -50),
    goalLabel: null,
    summitCrossesGrp: null,
    terrainSampler: null,
    carryPose: {
      initialized: false,
      walkPhase: 0,
      moveBlend: 0,
      groundOffsetY: 0,
      prevX: 0,
      prevZ: 29.5,
      lLegX: 0, rLegX: 0, lKneeX: 0, rKneeX: 0, lAnkleX: 0, rAnkleX: 0,
      lArmX: 0, rArmX: 0, lArmZ: 0, rArmZ: 0, lElbowX: 0, rElbowX: 0, lWristX: 0, rWristX: 0,
      torsoPitch: 0, torsoYaw: 0, torsoRoll: 0, torsoBobY: 0,
      headX: 0, headY: 0, capeX: 0.04
    },
    stumbleCheckpoints: [-22.0, -32.5, -42.0],
    stumbleIdx: 0,
    stumbleState: 'none', // 'none' | 'falling' | 'down'
    stumbleFallAmt: 0,
    stumbleHoldTime: 0,
    standUpEffort: 0,
    stumbleTimer: 0,
    stumbleDusts: []
  };

  currentMapRectBounds = { minX: -27, maxX: 27, minZ: -62, maxZ: 35 };

  // 사방으로 경사가 자연스럽게 떨어지는 입체 3D 골고다 언덕 지형 메쉬 (z ∈ [-96, +96], x ∈ [-88, +88])
  const s3HeightFn = (vx, vz) => getMiracleGroundHeight(vx, vz, 3);
  const cS3Plaza    = new THREE.Color('#c7baa4');
  const cS3Road     = new THREE.Color('#dfb984');
  const cS3Meadow   = new THREE.Color('#9fb362');
  const cS3Ochre    = new THREE.Color('#ceb172');
  const cS3Slope    = new THREE.Color('#c99a5c');
  const cS3Golgotha = new THREE.Color('#9e907c');
  const roadMesh = (typeof createCrispLowPolyFacetedTerrain === 'function')
    ? createCrispLowPolyFacetedTerrain(176, 192, 54, 60, s3HeightFn, (mx, my, mz, slopeFlat, hash2, outCol) => {
        const onCenterRoad = Math.abs(mx) < 4.8 && mz <= -12 && mz > -51;
        if (mz >= -13.2 && mz <= 68 && Math.abs(mx) < 22) {
          outCol.copy(cS3Plaza);
        } else if (onCenterRoad) {
          outCol.copy(cS3Road);
        } else if (my > 0.35) {
          outCol.copy(slopeFlat < 0.945 ? cS3Slope : cS3Golgotha);
        } else {
          const patch = hash2(Math.floor(mx * 0.14), Math.floor(mz * 0.14));
          outCol.copy(cS3Meadow).lerp(cS3Ochre, 0.28 + patch * 0.50);
        }
      }, 0.62)
    : new THREE.Mesh(new THREE.PlaneGeometry(176, 192, 52, 58), new THREE.MeshPhongMaterial({ color: '#d6ccc2', flatShading: true, shininess: 0, specular: 0x000000 }));
  roadMesh.userData._isGroundSurface = true;
  worldGroup.add(roadMesh);

  // 남쪽 예루살렘 거리 + 중앙 차단 건물 뒤로 펼쳐지는 넓은 1세기 이스라엘 석조 광장(z ∈ [-12.5, +3.5]) 포장!
  if (typeof buildStageIrregularStonePavement === 'function') {
    buildStageIrregularStonePavement(
      [
        { minX: -16.8, maxX: 16.8, minZ: -12.6, maxZ:  3.6, stepX: 2.08, stepZ: 1.76 }, // 1세기 이스라엘 광장 전체 석재 포장
        { minX: -12.5, maxX: 12.5, minZ:   3.6, maxZ: 12.2, stepX: 2.05, stepZ: 1.74 }, // 중앙 건물 양옆 우회 골목길 포장
        { minX:  -8.2, maxX:  8.2, minZ:  12.2, maxZ: 36.8, stepX: 2.00, stepZ: 1.72 }  // 출발지 예루살렘 거리 포장
      ],
      s3HeightFn,
      910
    );
  }

  // 실제 렌더링된 지형 삼각형 + 광장 석재 포장을 2D 공간 격자에 색인하여 경사면 발·무릎 잠김 방지
  const s3SurfaceMeshes = (worldGroup && Array.isArray(worldGroup.children))
    ? worldGroup.children.filter(ch => ch && ch.userData && ch.userData._isGroundSurface)
    : [roadMesh];
  miracleActiveMiniState.terrainSampler = createStage3TerrainSurfaceSampler(s3SurfaceMeshes, s3HeightFn);

  // 1세기 이스라엘 광장 건축 디테일 (바닥 밀착 팔각 석조 테두리 + 동·서 열주(기둥) 회랑 + 석조 벤치·수반·항아리)
  const plazaDecorGrp = new THREE.Group();
  const mkPlazaBox = (w, h, d, sd) => (typeof createOrganicBoxGeo === 'function')
    ? createOrganicBoxGeo(w, h, d, sd, 0.05, 0.96, 1)
    : new THREE.BoxGeometry(w, h, d);
  // 광장 중앙 낮은 팔각 석재 테두리(걸어서 지나갈 수 있는 높이 0.06m)
  const plazaMedallion = createLowPolyMesh(new THREE.RingGeometry(4.2, 4.95, 8), '#b8a88d', 0, 0.055, -5.2, false);
  plazaMedallion.rotation.x = -Math.PI / 2;
  const plazaInnerRing = createLowPolyMesh(new THREE.RingGeometry(1.4, 1.85, 8), '#cbbba0', 0, 0.058, -5.2, false);
  plazaInnerRing.rotation.x = -Math.PI / 2;
  plazaDecorGrp.add(plazaMedallion, plazaInnerRing);

  // 광장 동·서 가장자리 1세기 석회암 열주(기둥 4쌍 + 상단 석조 인방보 + 사이사이 석조 벤치)
  [-1, 1].forEach((side, si) => {
    const colX = side * 14.6;
    const colZs = [-10.8, -7.2, -3.6, 0.0];
    colZs.forEach((cz, ci) => {
      const sd = 610 + si * 40 + ci * 7;
      const plinth = createLowPolyMesh(mkPlazaBox(1.08, 0.36, 1.08, sd), '#d2c2a8', colX, 0.18, cz, true);
      const shaft  = createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.37, 3.65, 8), '#e7dcc8', colX, 2.15, cz, true);
      const cap    = createLowPolyMesh(mkPlazaBox(1.02, 0.32, 1.02, sd + 1), '#d6c6ac', colX, 4.10, cz, true);
      plazaDecorGrp.add(plinth, shaft, cap);
    });
    // 기둥 상단 연속 석조 아키트레이브(인방보)
    const architrave = createLowPolyMesh(mkPlazaBox(1.12, 0.44, 12.2, 650 + si * 9), '#dccbb0', colX, 4.46, -5.4, true);
    plazaDecorGrp.add(architrave);
    // 열주 아래 석조 광장 벤치 2개
    [-9.0, -1.8].forEach((bz, bi) => {
      const bench = createLowPolyMesh(mkPlazaBox(0.76, 0.56, 2.35, 670 + si * 15 + bi * 5), '#cbb99e', colX - side * 0.82, 0.28, bz, true);
      plazaDecorGrp.add(bench);
    });
    colliders.push({
      minX: colX - 1.15,
      maxX: colX + 1.15,
      minZ: -11.5,
      maxZ: 0.8
    });
  });
  // 광장 서북쪽 모서리 1세기 석조 수반(물받이) & 동북쪽 테라코타 항아리 장식
  const basinBase = createLowPolyMesh(new THREE.CylinderGeometry(1.05, 1.24, 0.78, 8), '#cfc0a8', -11.2, 0.39, -10.0, true);
  const basinWater = createLowPolyMesh(new THREE.CylinderGeometry(0.84, 0.84, 0.08, 8), '#38bdf8', -11.2, 0.76, -10.0, false);
  plazaDecorGrp.add(basinBase, basinWater);
  colliders.push({ minX: -12.4, maxX: -10.0, minZ: -11.2, maxZ: -8.8 });

  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(plazaDecorGrp, { registerWall: true, castShadow: true });
  }
  worldGroup.add(plazaDecorGrp);

  // 사방 경사 3D 골고다 언덕 중턱 비정형 돌담 (점프 월담 가능!)
  if (typeof buildStageDryStoneTerraceWalls === 'function') {
    buildStageDryStoneTerraceWalls(
      [
        { pts: [[-19, -20], [-15, -31], [-14, -42], [-18, -51]], courses: 3 },
        { pts: [[ 19, -20], [ 15, -31], [ 14, -42], [ 18, -51]], courses: 3 }
      ],
      s3HeightFn,
      780
    );
  }

  // 북쪽 골고다 언덕 정상(z = -54): 시작 시 양쪽 십자가 2개만 세워져 있고, 가운데 자리는 빈 돌 받침만 대기!
  // -> 플레이어가 예수님의 십자가를 지고 언덕 정상에 올라오면 가운데 십자가가 장엄하게 세워짐!
  const summitCrossesGrp = new THREE.Group();
  let centerSummitCross = null;
  let centerCrossBeam = null;
  let centerCrossBasePos = null;
  [
    [ 0.0, -54.5, 1.42, 0.0],
    [-7.2, -53.0, 1.08,  0.18],
    [ 7.2, -53.0, 1.08, -0.18]
  ].forEach(([cx, cz, sc, rotY], idx) => {
    const cy = getMiracleGroundHeight(cx, cz, 3);
    if (idx === 0) {
      // 가운데 빈 자리 돌 받침 & 홈 (십자가를 들고 올라오면 이곳에 세워짐)
      const emptySocketGrp = new THREE.Group();
      const socketMound = createLowPolyMesh(new THREE.DodecahedronGeometry(1.12 * sc, 0), '#78716c', 0, 0.28 * sc, 0, true);
      socketMound.scale.set(1.25, 0.42, 1.25);
      const socketHole = createLowPolyMesh(new THREE.CylinderGeometry(0.32 * sc, 0.24 * sc, 0.16 * sc, 6), '#292524', 0, 0.46 * sc, 0, false);
      emptySocketGrp.add(socketMound, socketHole);
      emptySocketGrp.position.set(cx, cy - 0.10 * sc, cz);
      summitCrossesGrp.add(emptySocketGrp);

      // 도착 시 바닥에서 서서히 세워질 가운데 예수님의 십자가 (처음에는 숨김 + 뒤로 눕힌 상태)
      const cCross = (typeof createOrganicLowPolyCrossMesh === 'function')
        ? createOrganicLowPolyCrossMesh(sc, { seed: 420, withBase: false, withPlaque: true })
        : new THREE.Group();
      if (cCross.children.length === 0) {
        const vBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.20 * sc, 0.25 * sc, 5.5 * sc, 6), '#5c2d0c', 0, 2.75 * sc, 0, true);
        const hBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.16 * sc, 0.16 * sc, 3.3 * sc, 6), '#5c2d0c', 0, 4.0 * sc, 0, true);
        hBeam.rotation.z = Math.PI / 2;
        cCross.add(vBeam, hBeam);
      }
      cCross.position.set(cx, cy + 0.10 * sc, cz);
      cCross.rotation.set(-Math.PI * 0.46, rotY, 0);
      cCross.visible = false;
      summitCrossesGrp.add(cCross);
      centerSummitCross = cCross;
      centerCrossBasePos = new THREE.Vector3(cx, cy, cz);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      centerCrossBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.25, 22, 14, 1, true), beamMat);
      centerCrossBeam.position.set(cx, cy + 11.0, cz);
      centerCrossBeam.visible = false;
      summitCrossesGrp.add(centerCrossBeam);
      return;
    }
    const singleCross = (typeof createOrganicLowPolyCrossMesh === 'function')
      ? createOrganicLowPolyCrossMesh(sc, { seed: 420 + idx * 29, withBase: true, withPlaque: false })
      : new THREE.Group();
    if (singleCross.children.length === 0) {
      const rockBase = createLowPolyMesh(new THREE.DodecahedronGeometry(1.05 * sc, 0), '#78716c', 0, 0.35 * sc, 0, true);
      rockBase.scale.set(1.25, 0.55, 1.25);
      const vBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.20 * sc, 0.25 * sc, 5.5 * sc, 6), '#5c2d0c', 0, 2.75 * sc, 0, true);
      const hBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.16 * sc, 0.16 * sc, 3.3 * sc, 6), '#5c2d0c', 0, 4.0 * sc, 0, true);
      hBeam.rotation.z = Math.PI / 2;
      singleCross.add(rockBase, vBeam, hBeam);
    }
    singleCross.position.set(cx, cy - 0.10 * sc, cz);
    singleCross.rotation.y = rotY;
    summitCrossesGrp.add(singleCross);
  });
  worldGroup.add(summitCrossesGrp);
  miracleActiveMiniState.summitCrossesGrp = summitCrossesGrp;
  miracleActiveMiniState.centerSummitCross = centerSummitCross;
  miracleActiveMiniState.centerCrossBeam = centerCrossBeam;
  miracleActiveMiniState.centerCrossBasePos = centerCrossBasePos;

  // ✅ 출발지 바로 뒤편(z = 40 외곽 성문 ~ z = 56 성전 본관)에 예루살렘 성전 단지 배치!
  buildStageJerusalemTemple(0, 0, 56, 1.0, 0, true, 16);

  // [핵심 연출] 출발 거리(행인들)와 광장(예수님) 사이를 가로막는 2층 예루살렘 중앙 건물 배치!
  // -> 출발지/행인 쪽에서는 예수님이 바로 보이지 않고, 이 건물 좌·우 골목길을 돌아 광장으로 들어서면 예수님과 로마 군인들이 드러남!
  addLowPolyVillageHouse(0, 7.4, 10.6, 4.2, 6.4, '#e5b56d', '#c9954c', false, 1, 0, 'stonebrick');

  // [스테이지 3 출발지 아래쪽(남쪽) 가장자리 + 예루살렘 거리·광장 양옆 건물 채우기]
  // 오픈월드 예루살렘 성문·거리 입구와 동일한 석조·회벽·상점 가옥들로 빈틈없이 구성!
  const streetHouses = [
    // 1) 출발 거리 양옆 건물 (z = 29, 18) & 중앙 차단 건물 좌·우 넓직한 우회 골목 외벽 (z = 7) & 광장 좌·우 외벽 (z = -5.5)
    { x: -15.5, z: 29.0, v: 0, yaw:  Math.PI / 2, sc: 0.96, m: 'stonebrick' },
    { x:  15.5, z: 29.0, v: 2, yaw: -Math.PI / 2, sc: 0.96, m: 'plaster' },
    { x: -15.5, z: 18.0, v: 2, yaw:  Math.PI / 2, sc: 0.96, m: 'plaster' },
    { x:  15.5, z: 18.0, v: 1, yaw: -Math.PI / 2, sc: 0.96, m: 'stonebrick' },
    { x: -19.2, z:  7.0, v: 3, yaw:  Math.PI / 2, sc: 0.95, m: 'stonebrick' },
    { x:  19.2, z:  7.0, v: 2, yaw: -Math.PI / 2, sc: 0.95, m: 'plaster' },
    { x: -21.5, z: -5.5, v: 1, yaw:  Math.PI / 2, sc: 0.96, m: 'plaster' },
    { x:  21.5, z: -5.5, v: 3, yaw: -Math.PI / 2, sc: 0.96, m: 'stonebrick' },
    // 2) 아래쪽(남쪽 시작 부분) 맵 가장자리 빈틈없는 예루살렘 성문 좌·우 건물 열 (z = 36 ~ 47)
    { x: -18.0, z: 40.0, v: 2, yaw:  Math.PI,       sc: 0.96, m: 'stonebrick' },
    { x:  18.0, z: 40.0, v: 3, yaw:  Math.PI,       sc: 0.96, m: 'plaster' },
    { x: -28.0, z: 39.0, v: 1, yaw:  Math.PI * 0.72, sc: 0.96, m: 'plaster' },
    { x:  28.0, z: 39.0, v: 0, yaw: -Math.PI * 0.72, sc: 0.96, m: 'stonebrick' },
    { x: -37.0, z: 34.5, v: 4, yaw:  Math.PI * 0.58, sc: 0.94, m: 'stonebrick' },
    { x:  37.0, z: 34.5, v: 2, yaw: -Math.PI * 0.58, sc: 0.94, m: 'plaster' },
    { x: -25.0, z: 48.0, v: 3, yaw:  Math.PI * 0.90, sc: 0.95, m: 'stonebrick' },
    { x:  25.0, z: 48.0, v: 1, yaw: -Math.PI * 0.90, sc: 0.95, m: 'plaster' },
    // 3) 동·서 외곽 2열 예루살렘 가옥 (거리·광장 너머까지 도심 밀도 유지)
    { x: -27.5, z: 26.5, v: 1, yaw:  Math.PI / 2, sc: 0.94, m: 'plaster' },
    { x:  27.5, z: 26.5, v: 0, yaw: -Math.PI / 2, sc: 0.94, m: 'stonebrick' },
    { x: -27.5, z: 15.0, v: 0, yaw:  Math.PI / 2, sc: 0.94, m: 'stonebrick' },
    { x:  27.5, z: 15.0, v: 3, yaw: -Math.PI / 2, sc: 0.94, m: 'plaster' },
    { x: -30.5, z:  3.0, v: 4, yaw:  Math.PI / 2, sc: 0.94, m: 'plaster' },
    { x:  30.5, z:  3.0, v: 2, yaw: -Math.PI / 2, sc: 0.94, m: 'stonebrick' }
  ];
  streetHouses.forEach(sh => {
    addJudeanRoadsideBuilding(sh.x, sh.z, sh.v, sh.yaw, sh.sc, false, sh.m);
  });
  if (typeof createLowPolyWoodenCart === 'function') {
    createLowPolyWoodenCart(-10.2, 26.0, 0.25);
    createLowPolyWoodenCart( 10.4, 24.5, -0.30);
  }
  if (typeof createOrganicStreetPropCluster === 'function') {
    createOrganicStreetPropCluster(-10.5, 14.5,  0.35, 311);
    createOrganicStreetPropCluster( 11.0, -10.5, -0.40, 327);
  }

  // 원경 저지대 언덕들 (3D 골고다 언덕 사방 경사를 방해하지 않도록 충분히 먼 외곽에 배치)
  if (typeof createBumpyLowPolyHillMesh === 'function') {
    createBumpyLowPolyHillMesh(-58, -42, 20, 7.0, 20, '#7ca344', 5, true);
    createBumpyLowPolyHillMesh( 58, -42, 20, 7.0, 20, '#84a955', 6, true);
    createBumpyLowPolyHillMesh(-34, -92, 24, 8.0, 18, '#7ca344', 7, true);
    createBumpyLowPolyHillMesh( 34, -92, 24, 8.0, 18, '#84a955', 8, true);
  }

  [[-4.8, -22], [4.8, -28], [-4.5, -36], [4.6, -42], [-14.0, -26], [14.0, -34], [-15.5, -48], [15.5, -48]].forEach(([rx, rz], i) => {
    addLowPolyRock(rx, rz, 1.35, 0.72, i % 2 === 0 ? '#78716c' : '#94a3b8', true);
  });
  [[-22, -22], [22, -22], [-24, -36], [24, -36], [-22, -52], [22, -52], [-14, -68], [14, -68]].forEach(([tx, tz], i) => {
    if (i % 2 === 0) addLowPolyCypressPineTree(tx, tz, 1.15, true);
    else addLowPolyOliveTree(tx, tz, 1.15, true);
  });

  [
    { x: -36, y: 24, z: -26, sc: 1.15, v: 'classic',       ry:  0.35 },
    { x:  34, y: 27, z: -34, sc: 1.22, v: 'tower_cumulus', ry: -0.55 },
    { x:  -4, y: 34, z: -84, sc: 1.28, v: 'long_ribbon',   ry:  0.18 },
    { x:  18, y: 30, z:  28, sc: 1.20, v: 'wide_bank',     ry: -0.22 }
  ].forEach(cfg => {
    const cl = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
    cl.position.set(cfg.x, cfg.y, cfg.z);
    cl.rotation.y = cfg.ry;
    worldGroup.add(cl);
    miracleActiveMiniState.skyClouds.push(cl);
  });

  if (typeof window.createVillageCampfireProp === 'function') {
    const s3Nf = (window.MiracleDayNight && typeof window.MiracleDayNight.getNightFactor === 'function') ? window.MiracleDayNight.getNightFactor() : 0;
    [[-10.5, 22.0], [10.5, 22.0]].forEach(([fx, fz], idx) => {
      const cf = window.createVillageCampfireProp(1.0);
      const fy = getMiracleGroundHeight(fx, fz, 3);
      cf.group.position.set(fx, fy, fz);
      worldGroup.add(cf.group);
      cf.setLit(s3Nf > 0.15, performance.now(), idx * 1.5);
      miracleActiveMiniState.campfires.push(cf);
      if (window.MiracleDayNight && typeof window.MiracleDayNight.registerNightLightSource === 'function') {
        window.MiracleDayNight.registerNightLightSource({
          pos: new THREE.Vector3(fx, fy + 1.25, fz),
          yOffset: 0,
          color: 0xff9238,
          intensity: 3.4,
          distance: 18,
          phase: idx * 1.4,
          isActive: () => Boolean(miracleSubMode === 'main3_cross')
        });
      }
    });
  }

  // 단서 NPC 2명 (중앙 차단 건물 남쪽 거리 z = 22, 14.5에 배치)
  const clueSpecs = [
    { x: -5.4, z: 22.0, title: '😢 울고 있는 예루살렘 여인 (단서 1/2)', msg: '"로마 병사들이 예수님을 끌고 앞쪽 큰 건물 뒤 광장으로 지나갔어요! 옆길로 가보세요!"' },
    { x:  5.4, z: 14.5, title: '🗣️ 안타까워하는 시골 행인 (단서 2/2)', msg: '"바로 저 건물 뒤 광장에서 로마 군인들이 예수님과 함께 골고다 언덕으로 오르고 있어요! 건물 옆길로 돌아가 도와드리세요!"' }
  ];
  clueSpecs.forEach((cs, idx) => {
    const cy = getMiracleGroundHeight(cs.x, cs.z, 3);
    const grp = new THREE.Group();
    const npc = createLowPolyPersonMesh(idx === 0 ? 'woman' : 'villager', idx + 3);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    grp.add(npc, ring);
    grp.position.set(cs.x, cy, cs.z);
    worldGroup.add(grp);

    const lbl = createWorldLabel(cs.title);
    lbl.style.opacity = '0';
    miracleStageObjects.push({
      kind: 'cross_clue',
      mesh: grp,
      pos: new THREE.Vector3(cs.x, cy + 0.5, cs.z),
      msg: cs.msg,
      done: false,
      label: lbl
    });
  });

  // 중앙 건물 뒤 1세기 이스라엘 광장(z = -5.8)에서 십자가를 지고 골고다로 출발하는 예수님
  const jStartZ = -5.8;
  const jY = getMiracleGroundHeight(0, jStartZ, 3);
  const jGrp = new THREE.Group();
  const jesusBodyPivot = new THREE.Group();
  const jesusMesh = createLowPolyPersonMesh('jesus', 0);
  if (typeof window.createJesusCrownOfThornsGroup === 'function' && jesusMesh.userData && jesusMesh.userData.head) {
    const crown = window.createJesusCrownOfThornsGroup();
    jesusMesh.userData.head.add(crown);
    jesusMesh.userData.crownOfThorns = crown;
  }
  const crossMesh = createCarryableWoodenCross(1.0);
  jesusBodyPivot.add(jesusMesh, crossMesh);

  const jRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.0, 24),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
  );
  jRing.rotation.x = -Math.PI / 2;
  jRing.position.y = 0.08;
  jGrp.add(jesusBodyPivot, jRing);
  jGrp.position.set(0, jY, jStartZ);
  jGrp.rotation.y = Math.PI; // 골고다 언덕(-Z) 방향을 향해 힘겹게 걸어감
  jGrp.visible = false;
  worldGroup.add(jGrp);

  // 예수님 옆에서 함께 골고다 언덕을 오르는 로마 군인 3명 호송대!
  const soldierSpecs = [
    { offX: -2.4, offZ: -1.1, carryOffX: -2.8, carryOffZ: -1.1, variant: 0 },
    { offX:  2.4, offZ: -1.0, carryOffX:  3.1, carryOffZ: -0.9, variant: 1 },
    { offX:  1.5, offZ: -2.8, carryOffX:  1.7, carryOffZ: -2.7, variant: 2 }
  ];
  soldierSpecs.forEach((sp, si) => {
    const sMesh = (typeof window.createRomanSoldierMesh === 'function')
      ? window.createRomanSoldierMesh(sp.variant)
      : createLowPolyPersonMesh('villager', 40 + si);
    const sx = sp.offX;
    const sz = jStartZ + sp.offZ;
    sMesh.position.set(sx, getMiracleGroundHeight(sx, sz, 3), sz);
    sMesh.rotation.y = Math.PI;
    sMesh.visible = false;
    worldGroup.add(sMesh);
    miracleActiveMiniState.escortSoldiers.push({
      mesh: sMesh,
      offX: sp.offX,
      offZ: sp.offZ,
      carryOffX: sp.carryOffX,
      carryOffZ: sp.carryOffZ,
      phase: si * 1.15
    });
    if (window.MiracleDayNight && typeof window.MiracleDayNight.registerNightLightSource === 'function') {
      window.MiracleDayNight.registerNightLightSource({
        getPos: () => sMesh.position,
        yOffset: 1.9,
        color: 0xff943d,
        intensity: 2.6,
        distance: 13.5,
        phase: si * 1.2,
        isActive: () => Boolean(miracleSubMode === 'main3_cross' && sMesh && sMesh.visible)
      });
    }
  });

  miracleActiveMiniState.jesusMesh = jGrp;
  miracleActiveMiniState.jesusPersonMesh = jesusMesh;
  miracleActiveMiniState.jesusBodyPivot = jesusBodyPivot;
  miracleActiveMiniState.jesusRing = jRing;
  miracleActiveMiniState.crossProp = crossMesh;
  miracleActiveMiniState.carryPrompted = false;
  miracleActiveMiniState.carryPromptCooldown = 0;
  miracleActiveMiniState.jesusLabel = createWorldLabel('✝️ 힘겹게 십자가를 지고 가시는 예수님 (다가가서 [내가 들기])');
  miracleActiveMiniState.jesusLabel.style.opacity = '0';

  const gY = getMiracleGroundHeight(0, -50, 3);
  const gRing = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 3.1, 28),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
  );
  gRing.rotation.x = -Math.PI / 2;
  gRing.position.set(0, gY + 0.12, -50);
  gRing.visible = false;
  worldGroup.add(gRing);
  miracleActiveMiniState.goalRing = gRing;
  miracleActiveMiniState.goalLabel = createWorldLabel('⛰️ 골고다 언덕 정상 세 십자가 앞 목적지');
  miracleActiveMiniState.goalLabel.style.opacity = '0';

  // 스테이지 3은 항상 기본 시점 카메라로 고정 진행!
  window.globalCameraViewMode = 'default';
  if (typeof window.syncGlobalCameraViewButtonUI === 'function') {
    window.syncGlobalCameraViewButtonUI('default');
  } else {
    const camLbl3 = document.getElementById('global-camera-view-label');
    if (camLbl3) camLbl3.textContent = '기본';
  }

  playerPos.set(0, 0, 29.5);
  lastGroundedY = 0;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = Math.PI;
  cameraYaw = 0;
  cameraTargetYaw = 0;
  currentEpisode = 'miracle';
  if (typeof rebuildPlayerAppearance === 'function') rebuildPlayerAppearance();
  snapCameraToPlayer();

  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(0, performance.now());
  }
  if (typeof window.syncMiracleTimeHUD === 'function') {
    window.syncMiracleTimeHUD();
  }
}

function attachCrossToPlayerBack() {
  if (!carriedBlockGroup) return;
  while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
  // carriedBlockGroup은 torsoPivotContent 기준 (0, 1.22, -0.36)에 위치 -> 보정하여 허리 숙임 시에도 등·어깨에 자연 밀착!
  const crossGrp = createCarryableWoodenCross(0.96);
  crossGrp.userData.isCarriedCross = true;
  crossGrp.position.set(0, -1.24, 0.33);
  crossGrp.rotation.x = 0.04;
  carriedBlockGroup.add(crossGrp);
  if (typeof miracleActiveMiniState !== 'undefined' && miracleActiveMiniState) {
    miracleActiveMiniState.playerCrossMesh = crossGrp;
  }
}

// 스테이지 3에서 십자가를 들어 올리는 모션·세우기 연출 중 또는 무게에 넘어져 다시 일어날 때까지 이동 잠금 연동
const _ep4StagesOrigMoveLock = window.isPlayerMovementLocked;
window.isPlayerMovementLocked = function () {
  const prev = (typeof _ep4StagesOrigMoveLock === 'function') ? _ep4StagesOrigMoveLock() : false;
  const stage3Lock = (
    (typeof currentEpisode === 'undefined' || currentEpisode === 'miracle') &&
    miracleSubMode === 'main3_cross' &&
    miracleActiveMiniState &&
    (
      miracleActiveMiniState.phase === 'pickup_cross' ||
      miracleActiveMiniState.phase === 'raise_cross' ||
      (
        miracleActiveMiniState.phase === 'carry' &&
        (miracleActiveMiniState.stumbleState !== 'none' || miracleActiveMiniState.stumbleTimer > 0)
      )
    )
  );
  return prev || stage3Lock;
};

window.__EP4_STAGE3_JESUS_LABEL_EXTRA_Y__ = { carryingCross: 1.45, walking: 1.15 };

function getStage3JesusLabelAnchor(pos, carryingCross) {
  const extraY = carryingCross
    ? window.__EP4_STAGE3_JESUS_LABEL_EXTRA_Y__.carryingCross
    : window.__EP4_STAGE3_JESUS_LABEL_EXTRA_Y__.walking;
  return new THREE.Vector3(pos.x, pos.y + extraY, pos.z);
}

function syncMiracleStage3JumpBtnState(locked) {
  const btn = document.getElementById('jump-action-btn');
  if (!btn) return;
  if (locked) {
    btn.style.opacity = '0.38';
    btn.style.filter = 'grayscale(0.75)';
    btn.dataset.jumpLocked = '1';
  } else {
    btn.style.opacity = '';
    btn.style.filter = '';
    delete btn.dataset.jumpLocked;
  }
}
window.syncMiracleStage3JumpBtnState = syncMiracleStage3JumpBtnState;

if (!window.__ep4Stage3JumpLockInstalled) {
  window.__ep4Stage3JumpLockInstalled = true;
  const _ep4StagesOrigJumpLock = window.isPlayerJumpLocked;
  window.isPlayerJumpLocked = function () {
    if (typeof _ep4StagesOrigJumpLock === 'function' && _ep4StagesOrigJumpLock()) return true;
    if (
      typeof currentEpisode !== 'undefined' &&
      currentEpisode === 'miracle' &&
      typeof miracleSubMode !== 'undefined' &&
      miracleSubMode === 'main2_loaves' &&
      typeof miracleActiveMiniState !== 'undefined' &&
      miracleActiveMiniState &&
      (
        miracleActiveMiniState.cutsceneActive ||
        (miracleActiveMiniState.introFlyover && miracleActiveMiniState.introFlyover.active)
      )
    ) {
      return true;
    }
    if (
      typeof currentEpisode !== 'undefined' &&
      currentEpisode === 'miracle' &&
      typeof miracleSubMode !== 'undefined' &&
      miracleSubMode === 'main3_cross' &&
      typeof miracleActiveMiniState !== 'undefined' &&
      miracleActiveMiniState &&
      (
        miracleActiveMiniState.phase === 'pickup_cross' ||
        miracleActiveMiniState.phase === 'carry' ||
        miracleActiveMiniState.phase === 'raise_cross'
      )
    ) {
      return true;
    }
    return false;
  };
}

function openMiracleStage3CrossFailModal() {
  const st = miracleActiveMiniState;
  if (st) st.phase = 'failed';
  syncMiracleStage3JumpBtnState(false);
  isPlaying = false;
  isTimeAttackActive = false;
  if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
  if (typeof closeUiTutorial === 'function') closeUiTutorial(false);
  if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();
  if (typeof window.closeMiracleDialogOverlay === 'function') {
    window.closeMiracleDialogOverlay();
  } else {
    const ov = document.getElementById('miracle-dialog-overlay');
    if (ov) {
      ov.classList.add('hidden');
      ov.classList.remove('is-quiz-overlay');
    }
    const dlg = document.getElementById('miracle-dialog-modal');
    if (dlg) dlg.classList.add('hidden');
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
  }
  if (typeof miracleDialogState !== 'undefined' && miracleDialogState) {
    miracleDialogState.active = false;
  }
  playSfx('wrong');
  const iconEl = document.getElementById('retry-modal-icon');
  const titleEl = document.getElementById('retry-modal-title');
  const descEl = document.getElementById('retry-modal-desc');
  if (iconEl) iconEl.textContent = '✝️';
  if (titleEl) titleEl.textContent = '예수님께서 혼자 십자가를 지고 올라가셨어요...';
  if (descEl) {
    descEl.innerHTML = '내가 십자가를 대신 들지 않아 스테이지 3에 실패했어요.<br/>다시 도전해서 예수님께 다가가 <b>[내가 들기]</b>를 눌러 함께 올라가요!';
  }
  const rm = document.getElementById('retry-modal');
  if (rm) {
    rm.classList.remove('hidden');
    rm.classList.add('flex');
  }
  if (typeof syncOverlayModalBodyClass === 'function') syncOverlayModalBodyClass();
}

function acceptCarryJesusCross() {
  const st = miracleActiveMiniState;
  if (!st || st.phase !== 'find_jesus') return;
  // 예수님과 로마 군인들이 플레이어 위치로 되돌아가지 않고 그 자리에서 잠시 멈춰 대기!
  st.phase = 'approach_jesus';
  st.handoffPos = st.jesusMesh ? st.jesusMesh.position.clone() : new THREE.Vector3(0, 0, -5.8);
  if (Array.isArray(st.escortSoldiers)) {
    st.escortSoldiers.forEach(sol => {
      if (sol && sol.mesh) {
        sol.pausedX = sol.mesh.position.x;
        sol.pausedZ = sol.mesh.position.z;
      }
    });
  }
  if (st.jesusRing) {
    st.jesusRing.visible = true;
    if (st.jesusRing.material && st.jesusRing.material.color) {
      st.jesusRing.material.color.setHex(0xfacc15);
    }
  }
  if (st.jesusLabel) {
    st.jesusLabel.innerHTML = '✝️ 잠시 멈춰 기다리시는 예수님 (곁으로 다가가 십자가 들기)';
  }
  playSfx('switch');
  updateStageHUD();
}

function beginCrossPickupAnimation(st) {
  if (!st || st.phase !== 'approach_jesus') return;
  const jPos = st.jesusMesh ? st.jesusMesh.position.clone() : (st.handoffPos ? st.handoffPos.clone() : playerPos.clone());
  st.phase = 'pickup_cross';
  st.pickupTimer = 0;
  st.pickupDuration = 1.45;
  st.pickupStartSfxPlayed = false;
  st.pickupStartPlayerPos = playerPos.clone();
  st.pickupStartFacing = playerFacing;
  st.pickupTargetPlayerPos = new THREE.Vector3(jPos.x, getMiracleGroundHeight(jPos.x, jPos.z, 3), jPos.z);
  st.pickupStartJesusPos = jPos.clone();
  const nextJX = Math.max(-21, Math.min(21, jPos.x + 1.5));
  const nextJZ = jPos.z - 0.35;
  st.pickupTargetJesusPos = new THREE.Vector3(nextJX, getMiracleGroundHeight(nextJX, nextJZ, 3), nextJZ);
  window.__ep4SkipArmAnimThisFrame = true;
  window.__ep4SkipBodyScaleThisFrame = true;
  window.__ep4SkipFullPoseAnimThisFrame = true;
  if (st.carryPose) {
    st.carryPose.initialized = false;
    st.carryPose.walkPhase = 0;
    st.carryPose.moveBlend = 0;
    st.carryPose.prevX = playerPos.x;
    st.carryPose.prevZ = playerPos.z;
  }

  if (st.crossProp) st.crossProp.visible = false;
  if (st.handoffCrossProp && worldGroup) {
    worldGroup.remove(st.handoffCrossProp);
    st.handoffCrossProp = null;
  }
  const handoffCross = createCarryableWoodenCross(0.98);
  handoffCross.position.copy(jPos);
  handoffCross.rotation.y = Math.PI;
  worldGroup.add(handoffCross);
  st.handoffCrossProp = handoffCross;

  if (st.jesusLabel) st.jesusLabel.innerHTML = '✝️ 십자가를 넘겨주시는 예수님';
  updateStageHUD();
}

function completeCrossPickupToCarry(st) {
  if (!st || st.phase !== 'pickup_cross') return;
  if (st.handoffCrossProp && worldGroup) {
    worldGroup.remove(st.handoffCrossProp);
    st.handoffCrossProp = null;
  }
  if (st.pickupTargetPlayerPos) {
    playerPos.copy(st.pickupTargetPlayerPos);
    lastGroundedY = playerPos.y;
  }
  playerFacing = Math.PI;
  if (st.jesusMesh && st.pickupTargetJesusPos) {
    st.jesusMesh.position.copy(st.pickupTargetJesusPos);
    st.jesusMesh.rotation.y = Math.PI;
  }
  st.phase = 'carry';
  st.furthestCarryZ = playerPos.z;
  st.prevCarryPlayerZ = playerPos.z;
  st.wrongWayToastCd = 0;
  // 이미 지나친 넘어짐 체크포인트는 건너뛰고 앞으로 남은 오르막에서만 자연스럽게 넘어지도록 조정
  if (Array.isArray(st.stumbleCheckpoints)) {
    while (st.stumbleIdx < st.stumbleCheckpoints.length && playerPos.z <= st.stumbleCheckpoints[st.stumbleIdx] + 2.5) {
      st.stumbleIdx++;
    }
  }
  if (st.crossProp) st.crossProp.visible = false;
  if (st.jesusRing) st.jesusRing.visible = false;
  if (st.jesusBodyPivot) {
    st.jesusBodyPivot.rotation.x = 0;
    st.jesusBodyPivot.position.y = 0;
  }
  if (st.jesusLabel) st.jesusLabel.innerHTML = '✨ 함께 걸으시는 예수님';
  if (st.goalRing) st.goalRing.visible = true;
  attachCrossToPlayerBack();
  window.__ep4SkipArmAnimThisFrame = true;
  window.__ep4SkipBodyScaleThisFrame = true;
  window.__ep4SkipFullPoseAnimThisFrame = true;
  if (st.carryPose) {
    st.carryPose.prevX = playerPos.x;
    st.carryPose.prevZ = playerPos.z;
    st.carryPose.moveBlend = 0;
  }
  startStageBgm(3);
  playSfx('rescue');
  updateStageHUD();
}

const _s3ProbeTmp = (typeof THREE !== 'undefined') ? new THREE.Vector3() : null;

function resetStage3PlayerRig() {
  if (typeof playerGroup !== 'undefined' && playerGroup) {
    playerGroup.rotation.x = 0;
    playerGroup.rotation.z = 0;
    const bs = playerGroup.userData && playerGroup.userData.baseScale;
    if (bs) playerGroup.scale.copy(bs);
    else playerGroup.scale.set(1, 1, 1);
  }
  if (typeof playerLimbs !== 'undefined' && playerLimbs) {
    if (playerLimbs.stanceRoot) {
      playerLimbs.stanceRoot.position.set(0, 0, 0);
      playerLimbs.stanceRoot.rotation.set(0, 0, 0);
    }
    if (playerLimbs.torsoPivot) {
      playerLimbs.torsoPivot.rotation.set(0, 0, 0);
      playerLimbs.torsoPivot.position.y = 0.96;
    }
    if (playerLimbs.head) playerLimbs.head.rotation.set(0, 0, 0);
    if (playerLimbs.capePivot) playerLimbs.capePivot.rotation.x = 0.04;
    if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.set(0, 0, 0);
    if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.set(0, 0, 0);
    if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.set(0, 0, 0);
    if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.set(0, 0, 0);
    if (playerLimbs.lAnkle) playerLimbs.lAnkle.rotation.set(0, 0, 0);
    if (playerLimbs.rAnkle) playerLimbs.rAnkle.rotation.set(0, 0, 0);
    if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(0, 0, 0);
    if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(0, 0, 0);
    if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.set(0, 0, 0);
    if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(0, 0, 0);
    if (playerLimbs.lWrist) playerLimbs.lWrist.rotation.set(0, 0, 0);
    if (playerLimbs.rWrist) playerLimbs.rWrist.rotation.set(0, 0, 0);
  }
  if (typeof miracleActiveMiniState !== 'undefined' && miracleActiveMiniState) {
    miracleActiveMiniState.playerCrossMesh = null;
    if (miracleActiveMiniState.carryPose) {
      miracleActiveMiniState.carryPose.groundOffsetY = 0;
      miracleActiveMiniState.carryPose.initialized = false;
    }
  }
}

function applyStage3GroundClearance(st, dt, opts = {}) {
  if (!playerGroup || !playerLimbs || !_s3ProbeTmp) return;
  const sampler = st && st.terrainSampler;
  if (!sampler || typeof sampler.sampleY !== 'function') return;

  const limbs = playerLimbs;
  const rootNode = limbs.stanceRoot || playerGroup;
  const useStanceRoot = Boolean(limbs.stanceRoot);
  if (!useStanceRoot) return;

  const cp = st.carryPose || (st.carryPose = { groundOffsetY: 0 });
  const prevOffset = Number.isFinite(cp.groundOffsetY) ? cp.groundOffsetY : 0;

  playerGroup.position.copy(playerPos);
  playerGroup.rotation.set(0, playerFacing, 0);
  rootNode.position.y = 0;
  playerGroup.updateMatrixWorld(true);

  let minClearance = Infinity;
  const probe = (node, lx, ly, lz, margin) => {
    if (!node) return;
    _s3ProbeTmp.set(lx, ly, lz);
    node.localToWorld(_s3ProbeTmp);
    const groundY = sampler.sampleY(_s3ProbeTmp.x, _s3ProbeTmp.z);
    const c = _s3ProbeTmp.y - groundY - margin;
    if (c < minClearance) minClearance = c;
  };

  // 양발(뒤꿈치·앞코) + 양무릎 하단 접지/잠김 프로브
  probe(limbs.lAnkle, 0, -0.088, -0.065, 0.012);
  probe(limbs.lAnkle, 0, -0.088,  0.230, 0.012);
  probe(limbs.rAnkle, 0, -0.088, -0.065, 0.012);
  probe(limbs.rAnkle, 0, -0.088,  0.230, 0.012);
  probe(limbs.lKnee,  0, -0.064,  0.040, 0.012);
  probe(limbs.rKnee,  0, -0.064,  0.040, 0.012);

  if (opts.includeBodyAndCross) {
    // 앞쪽 짚는 양손 + 튜닉 앞자락 + 가슴 + 십자가 하단 끝점 잠김 방지
    probe(limbs.lGrip || limbs.lWrist, 0, -0.05, 0.01, 0.024);
    probe(limbs.rGrip || limbs.rWrist, 0, -0.05, 0.01, 0.024);
    probe(rootNode, 0, 0.44, 0.28, 0.022);
    probe(limbs.torsoPivot, 0, 0.42, 0.22, 0.022);
    if (st.playerCrossMesh) {
      probe(st.playerCrossMesh, 0, 0.08, -0.64, 0.024);
    }
  }

  if (!Number.isFinite(minClearance)) return;
  const scaleY = (playerGroup.scale && playerGroup.scale.y) ? playerGroup.scale.y : 1;
  let desiredOffset = -minClearance / scaleY;
  if (!opts.allowDrop) {
    desiredOffset = Math.max(0, desiredOffset);
  }
  desiredOffset = THREE.MathUtils.clamp(desiredOffset, -0.52, 0.45);

  const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
  // 관통 방지(상승 방향)는 즉시 반영, 하강 안착은 부드럽게 댐핑
  let nextOffset;
  if (desiredOffset >= prevOffset) {
    nextOffset = desiredOffset;
  } else {
    nextOffset = THREE.MathUtils.damp(prevOffset, desiredOffset, opts.dropDamp || 18, safeDt);
  }
  cp.groundOffsetY = nextOffset;
  rootNode.position.y = nextOffset;
}

function applyStage3CrossCarryPose(st, dt, fallAmt, isStumbling) {
  if (!playerGroup || !playerLimbs) return;
  const limbs = playerLimbs;
  const cp = st.carryPose || (st.carryPose = {});
  const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);

  playerGroup.rotation.x = 0;
  playerGroup.rotation.z = 0;
  const bs = (limbs.baseScale) || (playerGroup.userData && playerGroup.userData.baseScale);
  if (bs) playerGroup.scale.copy(bs);
  else playerGroup.scale.set(1, 1, 1);

  const sampler = st.terrainSampler;
  const fx = Math.sin(playerFacing);
  const fz = Math.cos(playerFacing);
  const slopeAngle = (sampler && typeof sampler.sampleSlopeAlong === 'function')
    ? sampler.sampleSlopeAlong(playerPos.x, playerPos.z, fx, fz, 0.42)
    : 0;

  const prevX = (typeof cp.prevX === 'number') ? cp.prevX : playerPos.x;
  const prevZ = (typeof cp.prevZ === 'number') ? cp.prevZ : playerPos.z;
  const movedDist = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ);
  cp.prevX = playerPos.x;
  cp.prevZ = playerPos.z;

  const instSpeed = (safeDt > 1e-4) ? (movedDist / safeDt) : 0;
  const isActivelyMoving = !isStumbling && instSpeed > 0.14;
  cp.moveBlend = THREE.MathUtils.damp(cp.moveBlend || 0, isActivelyMoving ? 1 : 0, isActivelyMoving ? 14 : 10, safeDt);
  if (isActivelyMoving) {
    cp.walkPhase = (cp.walkPhase || 0) + safeDt * Math.max(1.2, Math.min(2.4, instSpeed)) * 2.15;
  }

  const mb = cp.moveBlend || 0;
  const wp = cp.walkPhase || 0;
  const s = Math.sin(wp);
  const c = Math.cos(wp);

  // 1) 십자가 운반 기본 자세: 허리(torsoPivot)를 앞으로 깊게 숙이고 무릎을 살짝 굽혀 힘겹게 오름
  const slopeLean = THREE.MathUtils.clamp(slopeAngle * 0.45, 0, 0.14);
  const carryTorsoPitch = 0.56 + slopeLean + Math.abs(s) * 0.055 * mb;
  const carryTorsoYaw   = s * 0.045 * mb;
  const carryTorsoRoll  = c * 0.045 * mb;
  const carryTorsoBobY  = -Math.abs(s) * 0.015 * mb;
  const carryHeadX      = -0.24 + Math.abs(s) * 0.03 * mb;
  const carryHeadY      = -carryTorsoYaw * 0.6;
  const carryCapeX      = 0.18;

  const carryLArmX  = 2.58 + Math.sin(wp * 2) * 0.03 * mb;
  const carryRArmX  = 2.58 - Math.sin(wp * 2) * 0.03 * mb;
  const carryLArmZ  = -0.22;
  const carryRArmZ  =  0.22;
  const carryElbowX = -0.38;
  const carryWristX =  0.12;

  const baseHip = -0.14;
  const baseKnee = 0.28;
  const carryLLegX  = THREE.MathUtils.clamp(baseHip + s * 0.36 * mb, -0.50, 0.22);
  const carryRLegX  = THREE.MathUtils.clamp(baseHip - s * 0.36 * mb, -0.50, 0.22);
  const carryLKneeX = baseKnee + Math.max(0, Math.sin(wp + 0.65)) * 0.44 * mb;
  const carryRKneeX = baseKnee + Math.max(0, -Math.sin(wp + 0.65)) * 0.44 * mb;
  const slopeFootPitch = -THREE.MathUtils.clamp(slopeAngle, -0.32, 0.34);
  const carryLAnkleX = THREE.MathUtils.clamp(slopeFootPitch - (carryLLegX + carryLKneeX) * 0.82, -0.58, 0.45);
  const carryRAnkleX = THREE.MathUtils.clamp(slopeFootPitch - (carryRLegX + carryRKneeX) * 0.82, -0.58, 0.45);

  let tLLegX = carryLLegX, tRLegX = carryRLegX;
  let tLKneeX = carryLKneeX, tRKneeX = carryRKneeX;
  let tLAnkleX = carryLAnkleX, tRAnkleX = carryRAnkleX;
  let tLArmX = carryLArmX, tRArmX = carryRArmX;
  let tLArmZ = carryLArmZ, tRArmZ = carryRArmZ;
  let tLElbowX = carryElbowX, tRElbowX = carryElbowX;
  let tLWristX = carryWristX, tRWristX = carryWristX;
  let tTorsoPitch = carryTorsoPitch, tTorsoYaw = carryTorsoYaw, tTorsoRoll = carryTorsoRoll, tTorsoBobY = carryTorsoBobY;
  let tHeadX = carryHeadX, tHeadY = carryHeadY, tCapeX = carryCapeX;

  // 2) 넘어짐(앞으로 무릎 꿇고 쓰러질 듯한 자세): 스태거드 양무릎 꿇기 + 깊은 전방 숙임 + 전방 지면 지지 (의복 관통 0%)
  if (isStumbling) {
    const rawF = THREE.MathUtils.clamp(fallAmt, 0, 1);
    const f = rawF * rawF * (3 - 2 * rawF);
    const shudder = (st.stumbleState === 'down') ? Math.sin((st.stumbleHoldTime || 0) * 6.5) * 0.022 * f : 0;
    const midArcFlare = Math.sin(f * Math.PI) * 0.22;

    tLLegX   = THREE.MathUtils.lerp(carryLLegX, -0.34, f);
    tRLegX   = THREE.MathUtils.lerp(carryRLegX,  0.04, f);
    tLKneeX  = THREE.MathUtils.lerp(carryLKneeX, 1.68, f);
    tRKneeX  = THREE.MathUtils.lerp(carryRKneeX, 1.70, f);
    tLAnkleX = THREE.MathUtils.lerp(carryLAnkleX, 0.28, f);
    tRAnkleX = THREE.MathUtils.lerp(carryRAnkleX, 0.30, f);

    tTorsoPitch = THREE.MathUtils.lerp(carryTorsoPitch, 0.98 + THREE.MathUtils.clamp(slopeAngle * 0.25, 0, 0.08), f) + shudder;
    tTorsoRoll  = THREE.MathUtils.lerp(carryTorsoRoll, -0.07, f);
    tTorsoYaw   = THREE.MathUtils.lerp(carryTorsoYaw, 0.05, f);
    tTorsoBobY  = THREE.MathUtils.lerp(carryTorsoBobY, 0, f);
    tHeadX      = THREE.MathUtils.lerp(carryHeadX, 0.16, f);
    tHeadY      = THREE.MathUtils.lerp(carryHeadY, -0.04, f);
    tCapeX      = THREE.MathUtils.lerp(carryCapeX, 0.15, f);

    tLArmX   = THREE.MathUtils.lerp(carryLArmX, -0.92, f);
    tRArmX   = THREE.MathUtils.lerp(carryRArmX, -0.96, f);
    tLArmZ   = THREE.MathUtils.lerp(carryLArmZ, -0.15, f) - midArcFlare;
    tRArmZ   = THREE.MathUtils.lerp(carryRArmZ,  0.15, f) + midArcFlare;
    tLElbowX = THREE.MathUtils.lerp(carryElbowX, -0.22, f);
    tRElbowX = THREE.MathUtils.lerp(carryElbowX, -0.24, f);
    tLWristX = THREE.MathUtils.lerp(carryWristX, -0.45, f);
    tRWristX = THREE.MathUtils.lerp(carryWristX, -0.45, f);
  }

  const dampRate = isStumbling ? 24 : 18;
  if (!cp.initialized) {
    cp.initialized = true;
    cp.lLegX = tLLegX; cp.rLegX = tRLegX;
    cp.lKneeX = tLKneeX; cp.rKneeX = tRKneeX;
    cp.lAnkleX = tLAnkleX; cp.rAnkleX = tRAnkleX;
    cp.lArmX = tLArmX; cp.rArmX = tRArmX;
    cp.lArmZ = tLArmZ; cp.rArmZ = tRArmZ;
    cp.lElbowX = tLElbowX; cp.rElbowX = tRElbowX;
    cp.lWristX = tLWristX; cp.rWristX = tRWristX;
    cp.torsoPitch = tTorsoPitch; cp.torsoYaw = tTorsoYaw; cp.torsoRoll = tTorsoRoll; cp.torsoBobY = tTorsoBobY;
    cp.headX = tHeadX; cp.headY = tHeadY; cp.capeX = tCapeX;
  } else {
    cp.lLegX = THREE.MathUtils.damp(cp.lLegX, tLLegX, dampRate, safeDt);
    cp.rLegX = THREE.MathUtils.damp(cp.rLegX, tRLegX, dampRate, safeDt);
    cp.lKneeX = THREE.MathUtils.damp(cp.lKneeX, tLKneeX, dampRate, safeDt);
    cp.rKneeX = THREE.MathUtils.damp(cp.rKneeX, tRKneeX, dampRate, safeDt);
    cp.lAnkleX = THREE.MathUtils.damp(cp.lAnkleX, tLAnkleX, dampRate, safeDt);
    cp.rAnkleX = THREE.MathUtils.damp(cp.rAnkleX, tRAnkleX, dampRate, safeDt);
    cp.lArmX = THREE.MathUtils.damp(cp.lArmX, tLArmX, dampRate, safeDt);
    cp.rArmX = THREE.MathUtils.damp(cp.rArmX, tRArmX, dampRate, safeDt);
    cp.lArmZ = THREE.MathUtils.damp(cp.lArmZ, tLArmZ, dampRate, safeDt);
    cp.rArmZ = THREE.MathUtils.damp(cp.rArmZ, tRArmZ, dampRate, safeDt);
    cp.lElbowX = THREE.MathUtils.damp(cp.lElbowX, tLElbowX, dampRate, safeDt);
    cp.rElbowX = THREE.MathUtils.damp(cp.rElbowX, tRElbowX, dampRate, safeDt);
    cp.lWristX = THREE.MathUtils.damp(cp.lWristX, tLWristX, dampRate, safeDt);
    cp.rWristX = THREE.MathUtils.damp(cp.rWristX, tRWristX, dampRate, safeDt);
    cp.torsoPitch = THREE.MathUtils.damp(cp.torsoPitch, tTorsoPitch, dampRate, safeDt);
    cp.torsoYaw = THREE.MathUtils.damp(cp.torsoYaw, tTorsoYaw, dampRate, safeDt);
    cp.torsoRoll = THREE.MathUtils.damp(cp.torsoRoll, tTorsoRoll, dampRate, safeDt);
    cp.torsoBobY = THREE.MathUtils.damp(cp.torsoBobY, tTorsoBobY, dampRate, safeDt);
    cp.headX = THREE.MathUtils.damp(cp.headX, tHeadX, dampRate, safeDt);
    cp.headY = THREE.MathUtils.damp(cp.headY, tHeadY, dampRate, safeDt);
    cp.capeX = THREE.MathUtils.damp(cp.capeX, tCapeX, dampRate, safeDt);
  }

  if (limbs.lLeg) limbs.lLeg.rotation.x = cp.lLegX;
  if (limbs.rLeg) limbs.rLeg.rotation.x = cp.rLegX;
  if (limbs.lKnee) limbs.lKnee.rotation.x = cp.lKneeX;
  if (limbs.rKnee) limbs.rKnee.rotation.x = cp.rKneeX;
  if (limbs.lAnkle) limbs.lAnkle.rotation.x = cp.lAnkleX;
  if (limbs.rAnkle) limbs.rAnkle.rotation.x = cp.rAnkleX;
  if (limbs.lArm) { limbs.lArm.rotation.x = cp.lArmX; limbs.lArm.rotation.z = cp.lArmZ; }
  if (limbs.rArm) { limbs.rArm.rotation.x = cp.rArmX; limbs.rArm.rotation.z = cp.rArmZ; }
  if (limbs.lElbow) limbs.lElbow.rotation.x = cp.lElbowX;
  if (limbs.rElbow) limbs.rElbow.rotation.x = cp.rElbowX;
  if (limbs.lWrist) limbs.lWrist.rotation.x = cp.lWristX;
  if (limbs.rWrist) limbs.rWrist.rotation.x = cp.rWristX;
  if (limbs.torsoPivot) {
    limbs.torsoPivot.rotation.set(cp.torsoPitch, cp.torsoYaw, cp.torsoRoll);
    limbs.torsoPivot.position.y = 0.96 + cp.torsoBobY;
  }
  if (limbs.head) limbs.head.rotation.set(cp.headX, cp.headY, 0);
  if (limbs.capePivot) limbs.capePivot.rotation.x = cp.capeX;

  applyStage3GroundClearance(st, safeDt, { allowDrop: true, includeBodyAndCross: true, dropDamp: isStumbling ? 22 : 18 });
}

function updateMiracleMainStage3Frame(dt, now) {
  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(dt, now);
  }
  const st = miracleActiveMiniState;
  if (!st || st.phase === 'failed') {
    syncMiracleStage3JumpBtnState(false);
    return;
  }
  syncMiracleStage3JumpBtnState(Boolean(typeof window.isPlayerJumpLocked === 'function' && window.isPlayerJumpLocked()));
  if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
  let nextGuidePos = null;
  if (Array.isArray(st.campfires)) {
    const nf = (window.MiracleDayNight && typeof window.MiracleDayNight.getNightFactor === 'function') ? window.MiracleDayNight.getNightFactor() : 0;
    const isLit = nf > 0.15;
    for (let i = 0; i < st.campfires.length; i++) {
      if (st.campfires[i] && typeof st.campfires[i].setLit === 'function') {
        st.campfires[i].setLit(isLit, now, i * 1.5);
      }
    }
  }

  if (st.carryPromptCooldown > 0) st.carryPromptCooldown -= dt;

  // 넘어질 때 튀어 오른 먼지 파티클 업데이트
  if (Array.isArray(st.stumbleDusts) && st.stumbleDusts.length > 0) {
    for (let i = st.stumbleDusts.length - 1; i >= 0; i--) {
      const d = st.stumbleDusts[i];
      d.life -= dt;
      d.vy -= 6.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      const sc = Math.max(0.01, d.life / d.maxLife);
      d.mesh.scale.set(sc, sc, sc);
      if (d.life <= 0) {
        worldGroup.remove(d.mesh);
        st.stumbleDusts.splice(i, 1);
      }
    }
  }

  // 호송 로마 군인 보행 애니메이션 공용 헬퍼
  const animateEscortSoldier = (sol, targetX, targetZ, facingYaw, isMoving, lookAtPlayer = false) => {
    if (!sol || !sol.mesh) return;
    sol.mesh.visible = true;
    const prevX = sol.mesh.position.x;
    const prevZ = sol.mesh.position.z;
    sol.mesh.position.x = THREE.MathUtils.lerp(prevX, targetX, Math.min(1, dt * 4.2));
    sol.mesh.position.z = THREE.MathUtils.lerp(prevZ, targetZ, Math.min(1, dt * 4.2));
    sol.mesh.position.y = getMiracleGroundHeight(sol.mesh.position.x, sol.mesh.position.z, 3);
    if (lookAtPlayer) {
      sol.mesh.rotation.y = Math.atan2(playerPos.x - sol.mesh.position.x, playerPos.z - sol.mesh.position.z);
    } else {
      sol.mesh.rotation.y = facingYaw;
    }
    const moved = Math.hypot(sol.mesh.position.x - prevX, sol.mesh.position.z - prevZ);
    const u = sol.mesh.userData;
    if (u) {
      const swing = (isMoving && moved > 0.002) ? Math.sin(now * 0.0072 + sol.phase) * 0.42 : 0;
      if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = swing; u.rLeg.rotation.x = -swing; }
      if (u.lArm) u.lArm.rotation.x = -swing * 0.35;
      if (u.rArm) u.rArm.rotation.x = -0.35 + swing * 0.32;
    }
  };

  if (st.phase === 'find_jesus') {
    miracleStageObjects.forEach(obj => {
      if (obj.kind !== 'cross_clue' || obj.done) return;
      const d = Math.hypot(playerPos.x - obj.pos.x, playerPos.z - obj.pos.z);
      updateWorldLabelPos(obj.label, obj.pos, d < MIRACLE_STAGE_TAG_DIST);
      if (!nextGuidePos) nextGuidePos = obj.pos;

      if (d < 2.5) {
        obj.done = true;
        obj.label.style.opacity = '0';
        st.cluesFound++;
        playSfx('switch');

        if (st.cluesFound >= st.reqClues) {
          if (st.jesusMesh) st.jesusMesh.visible = true;
          if (Array.isArray(st.escortSoldiers)) {
            st.escortSoldiers.forEach(sol => { if (sol.mesh) sol.mesh.visible = true; });
          }
          updateStageHUD();
          showToast('✝️ 앞쪽 건물 뒤 광장에서 로마 군인들이 예수님과 함께 골고다로 올라가고 있어요! 돌아가서 [내가 들기]를 눌러 도와드리세요!');
        } else {
          updateStageHUD();
          showToast(obj.msg);
        }
      }
    });

    if (st.cluesFound >= st.reqClues && st.jesusMesh) {
      // 내가 들기를 하지 않으면 예수님과 로마 군인들이 천천히 골고다 정상까지 올라가며, 도착 시 스테이지 3 실패!
      const jPos = st.jesusMesh.position;
      const dialogOpen = (typeof miracleDialogState !== 'undefined' && miracleDialogState.active);
      if (!dialogOpen) {
        jPos.z -= dt * MIRACLE_STAGE3_JESUS_WALK_SPEED;
        jPos.y = getMiracleGroundHeight(jPos.x, jPos.z, 3);
      }
      const stepPhase = now * 0.0034;
      if (st.jesusBodyPivot) {
        st.jesusBodyPivot.rotation.x = 0.16 + Math.abs(Math.sin(stepPhase)) * 0.045;
        st.jesusBodyPivot.position.y = Math.abs(Math.sin(stepPhase)) * 0.05;
      }
      if (st.jesusPersonMesh && st.jesusPersonMesh.userData) {
        const ju = st.jesusPersonMesh.userData;
        const swing = dialogOpen ? 0 : Math.sin(stepPhase) * 0.38;
        if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = swing; ju.rLeg.rotation.x = -swing; }
        if (ju.lArm && ju.rArm) {
          ju.lArm.rotation.x = 2.42 + Math.sin(stepPhase * 2) * 0.04;
          ju.rArm.rotation.x = 2.42 - Math.sin(stepPhase * 2) * 0.04;
          ju.lArm.rotation.z =  0.22;
          ju.rArm.rotation.z = -0.22;
        }
      }

      // 예수님 옆에서 함께 골고다 언덕으로 오르는 로마 군인 3명 동기화 이동!
      if (Array.isArray(st.escortSoldiers)) {
        st.escortSoldiers.forEach(sol => {
          animateEscortSoldier(sol, jPos.x + sol.offX, jPos.z + sol.offZ, Math.PI, !dialogOpen, false);
        });
      }

      // 내가 들기를 하지 않아 예수님이 먼저 골고다 십자가 정상에 도착하면 실패 판정 + 재시도 모달!
      if (jPos.z <= -49.2) {
        if (st.jesusLabel) st.jesusLabel.style.opacity = '0';
        openMiracleStage3CrossFailModal();
        return;
      }

      nextGuidePos = st.jesusMesh.position;
      const jd = Math.hypot(playerPos.x - jPos.x, playerPos.z - jPos.z);
      updateWorldLabelPos(st.jesusLabel, getStage3JesusLabelAnchor(jPos, true), jd < MIRACLE_STAGE_TAG_DIST);

      if (jd < 3.1 && !dialogOpen && st.carryPromptCooldown <= 0) {
        st.carryPromptCooldown = 3.5;
        if (typeof openMiracleDialog === 'function') {
          openMiracleDialog({
            speaker: '십자가를 지신 예수님',
            category: 'story',
            text: '"예수님께서 무거운 십자가를 등에 지고 힘겹게 골고다 언덕으로 걸어가고 계세요! 구레네 시몬처럼 예수님 대신 내가 십자가를 들고 갈까요?"',
            voiceKey: 'ep4_st3_carry_01',
            showCancel: true,
            cancelText: '잠시 뒤에 들기',
            btnText: '✝️ 내가 들기 (십자가 대신 지기)',
            onConfirm: () => { acceptCarryJesusCross(); },
            onCancel: () => {
              st.carryPromptCooldown = 3.2;
              showToast('⚠️ 어서 도와드리지 않으면 예수님께서 혼자 정상까지 올라가시게 돼요!');
            }
          });
        } else {
          acceptCarryJesusCross();
        }
      }
    }
  } else if (st.phase === 'approach_jesus') {
    // [내가 들기 선택 후] 예수님과 로마 군인들은 현재 자리에서 잠시 멈춰 대기하고, 플레이어가 예수님 위치로 다가가면 십자가 드는 모션 시작!
    if (st.jesusMesh) {
      const jPos = st.jesusMesh.position;
      if (st.handoffPos) {
        jPos.x = st.handoffPos.x;
        jPos.z = st.handoffPos.z;
        jPos.y = getMiracleGroundHeight(jPos.x, jPos.z, 3);
      }
      if (st.jesusBodyPivot) {
        st.jesusBodyPivot.rotation.x = 0.14 + Math.sin(now * 0.004) * 0.025;
        st.jesusBodyPivot.position.y = 0;
      }
      if (st.jesusPersonMesh && st.jesusPersonMesh.userData) {
        const ju = st.jesusPersonMesh.userData;
        if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = 0; ju.rLeg.rotation.x = 0; }
        if (ju.lArm && ju.rArm) {
          ju.lArm.rotation.x = 2.42; ju.rArm.rotation.x = 2.42;
          ju.lArm.rotation.z = 0.22; ju.rArm.rotation.z = -0.22;
        }
      }
      if (st.jesusRing) {
        const pulse = 1.0 + Math.sin(now * 0.0065) * 0.09;
        st.jesusRing.scale.set(pulse, pulse, 1);
      }
      if (Array.isArray(st.escortSoldiers)) {
        st.escortSoldiers.forEach(sol => {
          const px = (typeof sol.pausedX === 'number') ? sol.pausedX : (jPos.x + sol.offX);
          const pz = (typeof sol.pausedZ === 'number') ? sol.pausedZ : (jPos.z + sol.offZ);
          animateEscortSoldier(sol, px, pz, Math.PI, false, true);
        });
      }
      nextGuidePos = jPos;
      updateWorldLabelPos(st.jesusLabel, getStage3JesusLabelAnchor(jPos, true), true);

      const distToJesus = Math.hypot(playerPos.x - jPos.x, playerPos.z - jPos.z);
      if (distToJesus < 1.85) {
        beginCrossPickupAnimation(st);
      }
    }
    } else if (st.phase === 'pickup_cross') {
    // [십자가 들어 올리는 모션] 예수님 자리로 다가온 플레이어가 허리를 앞으로 숙여 십자가를 넘겨받아 어깨에 메고, 예수님은 옆으로 비켜섬
    window.__ep4SkipArmAnimThisFrame = true;
    window.__ep4SkipBodyScaleThisFrame = true;
    window.__ep4SkipFullPoseAnimThisFrame = true;
    if (!st.pickupStartSfxPlayed) {
      st.pickupStartSfxPlayed = true;
      playSfx('build');
    }
    st.pickupTimer = (st.pickupTimer || 0) + dt;
    const dur = st.pickupDuration || 1.45;
    const p = Math.min(1, st.pickupTimer / dur);
    const sm = (t) => t * t * (3 - 2 * t);

    const pStart = st.pickupStartPlayerPos || playerPos;
    const pTarget = st.pickupTargetPlayerPos || playerPos;
    const jStart = st.pickupStartJesusPos || (st.jesusMesh ? st.jesusMesh.position : playerPos);
    const jTarget = st.pickupTargetJesusPos || jStart;

    if (playerGroup) {
      playerGroup.rotation.x = 0;
      playerGroup.rotation.z = 0;
      const bs = (playerLimbs && playerLimbs.baseScale) || (playerGroup.userData && playerGroup.userData.baseScale);
      if (bs) playerGroup.scale.copy(bs);
      else playerGroup.scale.set(1, 1, 1);
    }

    if (p < 0.42) {
      const t1 = sm(p / 0.42);
      playerPos.x = THREE.MathUtils.lerp(pStart.x, pTarget.x, t1);
      playerPos.z = THREE.MathUtils.lerp(pStart.z, pTarget.z, t1);
      playerPos.y = getMiracleGroundHeight(playerPos.x, playerPos.z, 3);
      lastGroundedY = playerPos.y;
      playerFacing = lerpAngle(st.pickupStartFacing || playerFacing, Math.PI, t1);

      if (playerGroup) {
        playerGroup.position.copy(playerPos);
        playerGroup.rotation.y = playerFacing;
      }
      if (playerLimbs) {
        if (playerLimbs.torsoPivot) {
          playerLimbs.torsoPivot.rotation.set(0.72 * t1, 0, 0);
          playerLimbs.torsoPivot.position.y = 0.96 - 0.02 * t1;
        }
        if (playerLimbs.head) playerLimbs.head.rotation.set(0.15 * t1, 0, 0);
        if (playerLimbs.capePivot) playerLimbs.capePivot.rotation.x = 0.16 * t1;
        if (playerLimbs.lLeg && playerLimbs.rLeg) {
          playerLimbs.lLeg.rotation.x = -0.22 * t1;
          playerLimbs.rLeg.rotation.x = -0.22 * t1;
        }
        if (playerLimbs.lKnee && playerLimbs.rKnee) {
          playerLimbs.lKnee.rotation.x = 0.44 * t1;
          playerLimbs.rKnee.rotation.x = 0.44 * t1;
        }
        if (playerLimbs.lAnkle && playerLimbs.rAnkle) {
          playerLimbs.lAnkle.rotation.x = -0.22 * t1;
          playerLimbs.rAnkle.rotation.x = -0.22 * t1;
        }
        if (playerLimbs.lArm && playerLimbs.rArm) {
          playerLimbs.lArm.rotation.x = -0.95 * t1;
          playerLimbs.rArm.rotation.x = -0.95 * t1;
          playerLimbs.lArm.rotation.z = -0.14 * t1;
          playerLimbs.rArm.rotation.z =  0.14 * t1;
        }
        if (playerLimbs.lElbow && playerLimbs.rElbow) {
          playerLimbs.lElbow.rotation.x = -0.35 * t1;
          playerLimbs.rElbow.rotation.x = -0.35 * t1;
        }
      }
      if (st.jesusMesh) {
        st.jesusMesh.position.x = THREE.MathUtils.lerp(jStart.x, jTarget.x, t1 * 0.45);
        st.jesusMesh.position.z = THREE.MathUtils.lerp(jStart.z, jTarget.z, t1 * 0.45);
        st.jesusMesh.position.y = getMiracleGroundHeight(st.jesusMesh.position.x, st.jesusMesh.position.z, 3);
        st.jesusMesh.rotation.y = Math.PI;
        if (st.jesusBodyPivot) {
          st.jesusBodyPivot.rotation.x = 0.16 * (1 - t1);
          st.jesusBodyPivot.position.y = 0;
        }
        if (st.jesusPersonMesh && st.jesusPersonMesh.userData) {
          const ju = st.jesusPersonMesh.userData;
          if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = 0; ju.rLeg.rotation.x = 0; }
          if (ju.lArm && ju.rArm) {
            ju.lArm.rotation.x = THREE.MathUtils.lerp(2.42, 0.85, t1);
            ju.rArm.rotation.x = THREE.MathUtils.lerp(2.42, 0.85, t1);
            ju.lArm.rotation.z =  0.22 * (1 - t1);
            ju.rArm.rotation.z = -0.22 * (1 - t1);
          }
        }
      }
      if (st.handoffCrossProp) {
        st.handoffCrossProp.position.set(
          THREE.MathUtils.lerp(jStart.x, pTarget.x, t1),
          THREE.MathUtils.lerp(jStart.y, pTarget.y - 0.18, t1),
          THREE.MathUtils.lerp(jStart.z, pTarget.z + 0.12, t1)
        );
        st.handoffCrossProp.rotation.set(-0.28 * t1, Math.PI, 0);
      }
    } else {
      const t2 = sm((p - 0.42) / 0.58);
      playerPos.copy(pTarget);
      lastGroundedY = playerPos.y;
      playerFacing = Math.PI;

      if (playerGroup) {
        playerGroup.position.copy(playerPos);
        playerGroup.rotation.y = playerFacing;
      }
      if (playerLimbs) {
        if (playerLimbs.torsoPivot) {
          playerLimbs.torsoPivot.rotation.set(THREE.MathUtils.lerp(0.72, 0.56, t2), 0, 0);
          playerLimbs.torsoPivot.position.y = 0.96 - 0.02 * (1 - t2);
        }
        if (playerLimbs.head) playerLimbs.head.rotation.set(THREE.MathUtils.lerp(0.15, -0.24, t2), 0, 0);
        if (playerLimbs.capePivot) playerLimbs.capePivot.rotation.x = THREE.MathUtils.lerp(0.16, 0.18, t2);
        if (playerLimbs.lLeg && playerLimbs.rLeg) {
          playerLimbs.lLeg.rotation.x = THREE.MathUtils.lerp(-0.22, -0.14, t2);
          playerLimbs.rLeg.rotation.x = THREE.MathUtils.lerp(-0.22, -0.14, t2);
        }
        if (playerLimbs.lKnee && playerLimbs.rKnee) {
          playerLimbs.lKnee.rotation.x = THREE.MathUtils.lerp(0.44, 0.28, t2);
          playerLimbs.rKnee.rotation.x = THREE.MathUtils.lerp(0.44, 0.28, t2);
        }
        if (playerLimbs.lAnkle && playerLimbs.rAnkle) {
          playerLimbs.lAnkle.rotation.x = THREE.MathUtils.lerp(-0.22, -0.12, t2);
          playerLimbs.rAnkle.rotation.x = THREE.MathUtils.lerp(-0.22, -0.12, t2);
        }
        if (playerLimbs.lArm && playerLimbs.rArm) {
          const swingArc = Math.sin(t2 * Math.PI) * 0.22;
          playerLimbs.lArm.rotation.x = THREE.MathUtils.lerp(-0.95, 2.58, t2);
          playerLimbs.rArm.rotation.x = THREE.MathUtils.lerp(-0.95, 2.58, t2);
          playerLimbs.lArm.rotation.z = THREE.MathUtils.lerp(-0.14, -0.22, t2) - swingArc;
          playerLimbs.rArm.rotation.z = THREE.MathUtils.lerp( 0.14,  0.22, t2) + swingArc;
        }
        if (playerLimbs.lElbow && playerLimbs.rElbow) {
          playerLimbs.lElbow.rotation.x = THREE.MathUtils.lerp(-0.35, -0.38, t2);
          playerLimbs.rElbow.rotation.x = THREE.MathUtils.lerp(-0.35, -0.38, t2);
        }
      }
      if (st.jesusMesh) {
        const jT = 0.45 + t2 * 0.55;
        st.jesusMesh.position.x = THREE.MathUtils.lerp(jStart.x, jTarget.x, jT);
        st.jesusMesh.position.z = THREE.MathUtils.lerp(jStart.z, jTarget.z, jT);
        st.jesusMesh.position.y = getMiracleGroundHeight(st.jesusMesh.position.x, st.jesusMesh.position.z, 3);
        st.jesusMesh.rotation.y = Math.PI;
        if (st.jesusBodyPivot) {
          st.jesusBodyPivot.rotation.x = 0;
          st.jesusBodyPivot.position.y = 0;
        }
        if (st.jesusPersonMesh && st.jesusPersonMesh.userData) {
          const ju = st.jesusPersonMesh.userData;
          if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = 0; ju.rLeg.rotation.x = 0; }
          if (ju.lArm && ju.rArm) {
            ju.lArm.rotation.x = 0.85 * (1 - t2);
            ju.rArm.rotation.x = 0.85 * (1 - t2);
            ju.lArm.rotation.z = 0;
            ju.rArm.rotation.z = 0;
          }
        }
      }
      if (st.handoffCrossProp) {
        const liftArc = Math.sin(t2 * Math.PI) * 0.34;
        st.handoffCrossProp.position.set(
          pTarget.x,
          THREE.MathUtils.lerp(pTarget.y - 0.18, pTarget.y, t2) + liftArc,
          THREE.MathUtils.lerp(pTarget.z + 0.12, pTarget.z, t2)
        );
        st.handoffCrossProp.rotation.set(-0.28 * (1 - t2), Math.PI, 0);
      }
    }

    applyStage3GroundClearance(st, dt, { allowDrop: true, includeBodyAndCross: false, dropDamp: 18 });

    // 호송 로마 군인들은 제자리에서 대기하며 출발 준비 (절대 뒤로 이동하지 않음!)
    if (Array.isArray(st.escortSoldiers)) {
      st.escortSoldiers.forEach(sol => {
        const px = (typeof sol.pausedX === 'number') ? sol.pausedX : sol.mesh.position.x;
        const pz = (typeof sol.pausedZ === 'number') ? sol.pausedZ : sol.mesh.position.z;
        animateEscortSoldier(sol, px, pz, Math.PI, false, false);
      });
    }
    if (st.jesusMesh) updateWorldLabelPos(st.jesusLabel, getStage3JesusLabelAnchor(st.jesusMesh.position, true), true);
    nextGuidePos = st.goalPos;

    if (p >= 1.0) {
      completeCrossPickupToCarry(st);
    }
  } else if (st.phase === 'carry') {
    window.__ep4SkipArmAnimThisFrame = true;
    window.__ep4SkipBodyScaleThisFrame = true;
    window.__ep4SkipFullPoseAnimThisFrame = true;
    nextGuidePos = st.goalPos;

    if (
      st.stumbleState === 'none' &&
      Array.isArray(st.stumbleCheckpoints) &&
      st.stumbleIdx < st.stumbleCheckpoints.length &&
      playerPos.z <= st.stumbleCheckpoints[st.stumbleIdx]
    ) {
      st.stumbleIdx++;
      st.stumbleState = 'falling';
      st.stumbleFallAmt = 0;
      st.stumbleHoldTime = 0;
      st.standUpEffort = 0;
      st.stumbleTimer = 1;
      playSfx('crumble');
      showToast('😣 무거운 십자가에 넘어졌어요! 방향키(조이스틱)를 움직여 다시 일어나세요!');
      for (let k = 0; k < 7; k++) {
        const ang = (k / 7) * Math.PI * 2;
        const dust = createLowPolyMesh(new THREE.DodecahedronGeometry(0.16, 0), '#d6c19c', playerPos.x + Math.cos(ang) * 0.4, playerPos.y + 0.18, playerPos.z + Math.sin(ang) * 0.4, false);
        worldGroup.add(dust);
        st.stumbleDusts.push({
          mesh: dust,
          vx: Math.cos(ang) * (1.5 + Math.random()),
          vy: 1.8 + Math.random() * 1.2,
          vz: Math.sin(ang) * (1.5 + Math.random()),
          life: 0.75,
          maxLife: 0.75
        });
      }
    }

    let fallAmt = 0;
    if (st.stumbleState !== 'none') {
      fallAmt = 1.0;

      if (st.stumbleState === 'falling') {
        st.stumbleFallAmt = Math.min(1.0, (st.stumbleFallAmt || 0) + dt / 0.44);
        fallAmt = st.stumbleFallAmt;
        if (st.stumbleFallAmt >= 1.0) {
          st.stumbleState = 'down';
          st.stumbleHoldTime = 0;
        }
      } else if (st.stumbleState === 'down') {
        st.stumbleHoldTime = (st.stumbleHoldTime || 0) + dt;
        const hasDirInput = Boolean(
          (window.lastRawMoveInput && window.lastRawMoveInput.mag > 0.20) ||
          (window.__rawHeldKeys && (
            window.__rawHeldKeys['Space'] ||
            window.__rawHeldKeys['ArrowUp'] || window.__rawHeldKeys['KeyW'] ||
            window.__rawHeldKeys['ArrowDown'] || window.__rawHeldKeys['KeyS'] ||
            window.__rawHeldKeys['ArrowLeft'] || window.__rawHeldKeys['KeyA'] ||
            window.__rawHeldKeys['ArrowRight'] || window.__rawHeldKeys['KeyD']
          )) ||
          (typeof keys !== 'undefined' && keys && (
            keys['ArrowUp'] || keys['ArrowDown'] || keys['ArrowLeft'] || keys['ArrowRight'] ||
            keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD']
          )) ||
          (typeof joyMove !== 'undefined' && joyMove && Math.hypot(joyMove.x || 0, joyMove.y || 0) > 0.20)
        );

        if (hasDirInput && st.stumbleHoldTime >= 0.25) {
          st.standUpEffort = Math.min(1.0, (st.standUpEffort || 0) + dt * 1.55);
        } else if (!hasDirInput) {
          st.standUpEffort = Math.max(0, (st.standUpEffort || 0) - dt * 0.65);
        }

        fallAmt = Math.max(0, 1.0 - (st.standUpEffort || 0));

        if ((st.standUpEffort || 0) >= 1.0) {
          st.stumbleState = 'none';
          st.stumbleFallAmt = 0;
          st.standUpEffort = 0;
          st.stumbleHoldTime = 0;
          st.stumbleTimer = 0;
          fallAmt = 0;
          playSfx('step');
          showToast('💪 힘내서 다시 일어났어요! 끝까지 골고다 정상으로 올라가요!');
        }
      }

      if (st.stumbleState !== 'none' && st.jesusPersonMesh && st.jesusPersonMesh.userData && st.jesusPersonMesh.userData.lArm) {
        st.jesusPersonMesh.userData.lArm.rotation.x = -1.1;
      }
    }

    applyStage3CrossCarryPose(st, dt, fallAmt, st.stumbleState !== 'none');

    const prevZCarry = (typeof st.prevCarryPlayerZ === 'number') ? st.prevCarryPlayerZ : playerPos.z;
    if (typeof st.furthestCarryZ !== 'number') st.furthestCarryZ = playerPos.z;
    if (playerPos.z < st.furthestCarryZ) st.furthestCarryZ = playerPos.z;
    const playerMovingBack = (playerPos.z > prevZCarry + 0.004);
    const playerBehindProgress = (playerPos.z > st.furthestCarryZ + 0.30);
    const isPlayerGoingWrongWay = (playerMovingBack || playerBehindProgress);
    st.prevCarryPlayerZ = playerPos.z;

    if (isPlayerGoingWrongWay) {
      st.wrongWayToastCd = (st.wrongWayToastCd || 0) - dt;
      if (st.wrongWayToastCd <= 0 && playerPos.z > st.furthestCarryZ + 1.6) {
        st.wrongWayToastCd = 5.5;
        showToast('⛰️ 반대 방향이에요! 예수님과 군인들이 기다리고 있는 골고다 언덕 정상으로 올라가요!');
      }
    }

    if (st.jesusMesh) {
      if (isPlayerGoingWrongWay) {
        // 플레이어가 반대로 걸어가면 예수님은 따라오지 않고 제자리에 서서 플레이어를 바라봄!
        const facePlayerAng = Math.atan2(playerPos.x - st.jesusMesh.position.x, playerPos.z - st.jesusMesh.position.z);
        st.jesusMesh.rotation.y = lerpAngle(st.jesusMesh.rotation.y, facePlayerAng, Math.min(1, dt * 6.5));
        st.jesusMesh.position.y = getMiracleGroundHeight(st.jesusMesh.position.x, st.jesusMesh.position.z, 3);
        if (st.jesusPersonMesh && st.jesusPersonMesh.userData) {
          const ju = st.jesusPersonMesh.userData;
          if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = 0; ju.rLeg.rotation.x = 0; }
          if (ju.lArm && ju.rArm) { ju.lArm.rotation.x = 0; ju.rArm.rotation.x = 0; ju.lArm.rotation.z = 0; ju.rArm.rotation.z = 0; }
        }
      } else {
        const targetJX = playerPos.x + 1.5;
        const targetJZ = Math.min(st.jesusMesh.position.z, playerPos.z - 0.6);
        const prevX = st.jesusMesh.position.x;
        const prevZ = st.jesusMesh.position.z;
        st.jesusMesh.position.x = THREE.MathUtils.lerp(st.jesusMesh.position.x, targetJX, dt * 4.5);
        st.jesusMesh.position.z = THREE.MathUtils.lerp(st.jesusMesh.position.z, targetJZ, dt * 4.5);
        st.jesusMesh.position.y = getMiracleGroundHeight(st.jesusMesh.position.x, st.jesusMesh.position.z, 3);
        st.jesusMesh.rotation.y = lerpAngle(st.jesusMesh.rotation.y, Math.PI, Math.min(1, dt * 6.5));

        // 옆에서 함께 걸어가는 예수님 보행 애니메이션
        const moved = Math.hypot(st.jesusMesh.position.x - prevX, st.jesusMesh.position.z - prevZ);
        if (st.jesusPersonMesh && st.jesusPersonMesh.userData && st.stumbleState === 'none') {
          const ju = st.jesusPersonMesh.userData;
          const jSwing = moved > 0.005 ? Math.sin(now * 0.011) * 0.48 : 0;
          if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = jSwing; ju.rLeg.rotation.x = -jSwing; }
          if (ju.lArm && ju.rArm) {
            ju.lArm.rotation.x = -jSwing * 0.5; ju.rArm.rotation.x = jSwing * 0.5;
            ju.lArm.rotation.z = 0; ju.rArm.rotation.z = 0;
          }
        }
      }
      updateWorldLabelPos(st.jesusLabel, getStage3JesusLabelAnchor(st.jesusMesh.position, false), true);
    }

    // 로마 군인 3명: 반대로 가면 따라오지 않고 제자리에 서서 플레이어를 바라봄! 정상으로 오를 때만 함께 행군!
    if (Array.isArray(st.escortSoldiers)) {
      const isStumbling = (st.stumbleState !== 'none');
      st.escortSoldiers.forEach(sol => {
        if (!sol || !sol.mesh) return;
        if (isPlayerGoingWrongWay) {
          animateEscortSoldier(sol, sol.mesh.position.x, sol.mesh.position.z, Math.PI, false, true);
        } else {
          const tx = Math.max(-22, Math.min(22, playerPos.x + sol.carryOffX));
          const tz = Math.min(sol.mesh.position.z, Math.max(-56, Math.min(28, playerPos.z + sol.carryOffZ)));
          animateEscortSoldier(sol, tx, tz, Math.PI, !isStumbling, isStumbling);
        }
      });
    }

    const gd = Math.hypot(playerPos.x - st.goalPos.x, playerPos.z - st.goalPos.z);
    if (st.goalLabel) updateWorldLabelPos(st.goalLabel, st.goalPos, gd < 14.0);

    if (gd < 3.6) {
      // [골고다 정상 도착] 가운데 빈 자리에 예수님의 십자가가 장엄하게 세워지는 연출 시작!
      st.phase = 'raise_cross';
      st.raiseTimer = 0;
      st.raiseDuration = 2.55;
      st.raiseStartSfxPlayed = false;
      st.raiseUprightSfxPlayed = false;
      st.stumbleState = 'none';
      st.stumbleTimer = 0;
      window.__ep4SkipArmAnimThisFrame = false;
      window.__ep4SkipBodyScaleThisFrame = false;
      window.__ep4SkipFullPoseAnimThisFrame = false;
      resetStage3PlayerRig();
      if (carriedBlockGroup) {
        while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
      }
      if (st.goalRing) st.goalRing.visible = false;
      if (st.goalLabel) st.goalLabel.style.opacity = '0';
      if (st.jesusLabel) st.jesusLabel.style.opacity = '0';
      if (st.centerSummitCross) {
        st.centerSummitCross.visible = true;
        st.centerSummitCross.rotation.x = -Math.PI * 0.46;
      }
      if (st.centerCrossBeam) {
        st.centerCrossBeam.visible = true;
        if (st.centerCrossBeam.material) st.centerCrossBeam.material.opacity = 0;
      }
      updateStageHUD();
      return;
    }
  } else if (st.phase === 'raise_cross') {
    // [골고다 가운데 십자가 세우기 연출] 눕혀진 가운데 십자가가 서서히 하늘을 향해 우뚝 세워짐!
    if (!st.raiseStartSfxPlayed) {
      st.raiseStartSfxPlayed = true;
      playSfx('build');
    }
    st.raiseTimer = (st.raiseTimer || 0) + dt;
    const t = st.raiseTimer;
    const liftDur = 1.60;
    const u = Math.min(1, t / liftDur);
    const ease = u * u * (3 - 2 * u);
    const cPos = st.centerCrossBasePos || new THREE.Vector3(0, getMiracleGroundHeight(0, -54.5, 3), -54.5);

    if (st.centerSummitCross) {
      st.centerSummitCross.visible = true;
      st.centerSummitCross.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.46, 0, ease);
    }
    if (st.centerCrossBeam && st.centerCrossBeam.material) {
      const beamT = Math.max(0, Math.min(1, (t - 0.85) / 1.15));
      st.centerCrossBeam.material.opacity = beamT * 0.26;
      st.centerCrossBeam.rotation.y += dt * 0.6;
    }

    // 플레이어·예수님·로마 군인 모두 세워지는 가운데 십자가를 숙연하게 바라봄
    playerFacing = lerpAngle(playerFacing, Math.atan2(cPos.x - playerPos.x, cPos.z - playerPos.z), Math.min(1, dt * 6.0));
    if (playerGroup) {
      playerGroup.rotation.y = playerFacing;
      playerGroup.rotation.x = 0;
      playerGroup.scale.set(1, 1, 1);
    }
    if (st.jesusMesh) {
      const jAng = Math.atan2(cPos.x - st.jesusMesh.position.x, cPos.z - st.jesusMesh.position.z);
      st.jesusMesh.rotation.y = lerpAngle(st.jesusMesh.rotation.y, jAng, Math.min(1, dt * 6.0));
      if (st.jesusPersonMesh && st.jesusPersonMesh.userData) {
        const ju = st.jesusPersonMesh.userData;
        if (ju.lLeg && ju.rLeg) { ju.lLeg.rotation.x = 0; ju.rLeg.rotation.x = 0; }
        if (ju.lArm && ju.rArm) { ju.lArm.rotation.x = 0; ju.rArm.rotation.x = 0; }
      }
    }
    if (Array.isArray(st.escortSoldiers)) {
      st.escortSoldiers.forEach(sol => {
        if (!sol || !sol.mesh) return;
        const sAng = Math.atan2(cPos.x - sol.mesh.position.x, cPos.z - sol.mesh.position.z);
        animateEscortSoldier(sol, sol.mesh.position.x, sol.mesh.position.z, sAng, false, false);
      });
    }

    if (t >= liftDur && !st.raiseUprightSfxPlayed) {
      st.raiseUprightSfxPlayed = true;
      playSfx('rescue');
      showToast('✝️ 골고다 언덕 가운데에 예수님의 십자가가 우뚝 세워졌어요.');
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        const dust = createLowPolyMesh(new THREE.DodecahedronGeometry(0.22, 0), '#e7d5b5', cPos.x + Math.cos(ang) * 0.9, cPos.y + 0.25, cPos.z + Math.sin(ang) * 0.9, false);
        worldGroup.add(dust);
        st.stumbleDusts.push({
          mesh: dust,
          vx: Math.cos(ang) * (1.8 + Math.random() * 1.2),
          vy: 2.2 + Math.random() * 1.4,
          vz: Math.sin(ang) * (1.8 + Math.random() * 1.2),
          life: 0.95,
          maxLife: 0.95
        });
      }
    }

    if (t >= (st.raiseDuration || 2.55)) {
      st.phase = 'golgotha_arrived';
      syncMiracleStage3JumpBtnState(false);
      miracleMainStagesCleared[3] = true;
      saveMiracleNotebookProgress();
      if (typeof window.recordMiracleMissionCompleted === 'function') {
        window.recordMiracleMissionCompleted('main_3', { deferPopup: true });
      }
      openStageClearModal(3);
      return;
    }
  }

  if (st.phase === 'find_jesus' || st.phase === 'approach_jesus' || st.phase === 'raise_cross') {
    applyStage3GroundClearance(st, dt, { allowDrop: isGrounded, includeBodyAndCross: false, dropDamp: 18 });
  }

  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
    const isEffSenior = (typeof isEffectiveSeniorMode === 'function')
      ? isEffectiveSeniorMode(currentEpisode, currentMode)
      : (currentMode === 'senior' || currentMode === 'timeattack');
    const dialogOpen = (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
    const introActive = Boolean(st.introFlyover && st.introFlyover.active);
    guideArrowGroup.visible = Boolean(nextGuidePos && !isEffSenior && !dialogOpen && !introActive);
    if (guideArrowGroup.visible && nextGuidePos) {
      const baseFacing = (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing;
      guideArrowGroup.rotation.y = Math.atan2(nextGuidePos.x - playerPos.x, nextGuidePos.z - playerPos.z) - baseFacing;
    }
  }
}
// =========================================================================
// [ep4_miracle_stages.js - 파트 2/2] 메인 스테이지 4(빈 무덤 마을 미로) · 감람산 승천/재림 엔딩 및 플러그인 등록
// - 스테이지 4 서쪽 원경에 넓어진 골고다 언덕과 세 십자가 연동
// - 외곽 닫힌 다면체 언덕 내부 진입 차단 및 스테이지 종료 후 오픈월드 안전 복귀 연동
// =========================================================================

// -------------------------------------------------------------------------
// 5. [메인 스테이지 4] 빈 무덤 찾기 (오픈월드 남부 예루살렘 마을 ~ 동산 무덤 지형 연동)
// -------------------------------------------------------------------------
function buildMiracleMainStage4Tomb() {
  clearWorld();
  resetMiracleBoatRockingTransform();
  miracleSubMode = 'main4_tomb';
  miracleStageObjects = [];

  if (typeof setupMiracleDynamicSunAndShadows === 'function') {
    setupMiracleDynamicSunAndShadows();
  }

  scene.background = new THREE.Color(0x64748b);
  scene.fog = new THREE.Fog(0x94a3b8, 48, 185);

  const isKinder = (currentMode === 'kinder');
  const reqClues = isKinder ? 2 : 3;

  miracleActiveMiniState = {
    phase: 'maze_clues', // 'maze_clues' | 'go_tomb' | 'angel_met'
    cluesFound: 0,
    reqClues,
    gateBlockerMesh: null,
    gateCollider: null,
    angelMesh: null,
    tombPos: new THREE.Vector3(0, 0.5, -38),
    tombLabel: null,
    houseRects: [],
    romanSoldiers: [],
    romanHintNpc: null,
    spottedCooldown: 0,
    spottedCount: 0
  };

  const halfW = 28, halfD = 48;
  currentMapRectBounds = { minX: -halfW + 1.5, maxX: halfW - 1.5, minZ: -halfD + 2.0, maxZ: halfD - 2.0 };

  // 1) 예루살렘 마을 바닥·북쪽 동산 정원·서쪽 골고다 언덕 (오픈월드와 동일한 크리스프 비인덱스 로우폴리 지형)
  const s4HeightFn = (vx, vz) => {
    const golDist = Math.hypot((vx - (-50)) / 24, (vz - (-10)) / 26);
    if (golDist < 1.0 && vx < -33.5) {
      const clampedD = Math.max(0, (golDist - 0.25) / 0.75);
      const gt = 1.0 - Math.min(1.0, clampedD);
      return gt * gt * (3 - 2 * gt) * 9.0;
    }
    return 0;
  };
  const cS4Village  = new THREE.Color('#dfb984');
  const cS4Ochre    = new THREE.Color('#d8b674');
  const cS4Garden   = new THREE.Color('#8ea854');
  const cS4Meadow   = new THREE.Color('#b6b968');
  const cS4Golgotha = new THREE.Color('#9e907c');
  const terrainMesh = (typeof createCrispLowPolyFacetedTerrain === 'function')
    ? createCrispLowPolyFacetedTerrain(150, 140, 44, 42, s4HeightFn, (mx, my, mz, slopeFlat, hash2, outCol) => {
        const golDist = Math.hypot((mx - (-50)) / 28, (mz - (-10)) / 28);
        if (golDist < 0.95 && mx < -30) {
          outCol.copy(cS4Golgotha);
        } else if (mz < -22) {
          const patch = hash2(Math.floor(mx * 0.16), Math.floor(mz * 0.16));
          outCol.copy(cS4Garden).lerp(cS4Meadow, 0.2 + patch * 0.45);
        } else {
          const patch = hash2(Math.floor(mx * 0.15), Math.floor(mz * 0.15));
          outCol.copy(cS4Village).lerp(cS4Ochre, patch * 0.55);
        }
      }, 0.65)
    : new THREE.Mesh(new THREE.PlaneGeometry(150, 140, 44, 40), new THREE.MeshLambertMaterial({ color: '#dfc49a', flatShading: true }));
  worldGroup.add(terrainMesh);

  // 마을 입구~동산 성문까지 비정형 큰벽돌 바닥 + 동산 가장자리 언덕 돌담
  if (typeof buildStageIrregularStonePavement === 'function') {
    buildStageIrregularStonePavement(
      [{ minX: -14, maxX: 14, minZ: -22, maxZ: 42, stepX: 2.35, stepZ: 2.05 }],
      s4HeightFn,
      960
    );
  }
  if (typeof buildStageDryStoneTerraceWalls === 'function') {
    buildStageDryStoneTerraceWalls(
      [
        { pts: [[-24, -28], [-18, -38], [-10, -44]], courses: 3 },
        { pts: [[ 24, -28], [ 18, -38], [ 10, -44]], courses: 3 }
      ],
      s4HeightFn,
      820
    );
  }

  // 서쪽 골고다 언덕 정상 고원 위의 비정형 세 십자가 원경 배치
  [[-50, -10, 1.32, 0.0], [-55, -8.5, 1.00, 0.2], [-45, -8.5, 1.00, -0.2]].forEach(([cx, cz, sc, ry], ci) => {
    const cy = 8.6;
    if (typeof createOrganicLowPolyCrossMesh === 'function') {
      const cMesh = createOrganicLowPolyCrossMesh(sc, { seed: 470 + ci * 23, withBase: true, withPlaque: ci === 0 });
      cMesh.position.set(cx, cy - 0.12 * sc, cz);
      cMesh.rotation.y = ry;
      worldGroup.add(cMesh);
    } else {
      const vBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.18 * sc, 0.22 * sc, 5.0 * sc, 6), '#5c2d0c', cx, cy + 2.5 * sc, cz);
      const hBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.15 * sc, 0.15 * sc, 3.0 * sc, 6), '#5c2d0c', cx, cy + 3.6 * sc, cz);
      hBeam.rotation.z = Math.PI / 2;
      worldGroup.add(vBeam, hBeam);
    }
  });

  // 주변 가장자리 닫힌 다면체 언덕 배치 (충돌 판정 활성화)
  if (typeof createBumpyLowPolyHillMesh === 'function') {
    createBumpyLowPolyHillMesh( 45, -25, 18, 7.0, 18, '#7ca344', 12, true);
    createBumpyLowPolyHillMesh( 46,  18, 18, 6.5, 18, '#84a955', 15, true);
    createBumpyLowPolyHillMesh(-22, -62, 22, 7.5, 16, '#7ca344', 18, true);
    createBumpyLowPolyHillMesh( 22, -62, 22, 7.5, 16, '#84a955', 21, true);
  }

  // [스테이지 4 리디자인] 오픈월드 스타일의 촘촘한 유대 마을 가옥 + 구불구불한 골목길 + 로마 병사 은신처 구성!
  // 외곽 좌·우 8채 + 골목길 내부 6채 = 총 14채로 자연스러운 시야 차단 골목길 형성
  const stage4Houses = [
    // 외곽 서/동 골목 경계 가옥 (8채)
    [-21.5,  26.0, 0,  Math.PI / 2, 0.84, 'stonebrick'],
    [-21.5,  13.0, 1,  Math.PI / 2, 0.84, 'plaster'],
    [-21.5,   0.0, 2,  Math.PI / 2, 0.84, 'stonebrick'],
    [-21.5, -13.0, 3,  Math.PI / 2, 0.84, 'plaster'],
    [ 21.5,  26.0, 1, -Math.PI / 2, 0.84, 'plaster'],
    [ 21.5,  13.0, 2, -Math.PI / 2, 0.84, 'stonebrick'],
    [ 21.5,   0.0, 3, -Math.PI / 2, 0.84, 'plaster'],
    [ 21.5, -13.0, 0, -Math.PI / 2, 0.84, 'stonebrick'],
    // 골목길을 촘촘히 구획하는 내부 마을 가옥 (6채 — 로마 병사 시야를 막아주는 은신처!)
    [ -9.5,  24.0, 1,  0.0,         0.78, 'stonebrick'],
    [  9.5,  24.0, 0,  Math.PI,     0.78, 'plaster'],
    [  0.0,  12.0, 2,  Math.PI / 2, 0.80, 'stonebrick'],
    [-10.0,   0.0, 4,  0.0,         0.78, 'plaster'],
    [ 10.0,   0.0, 1,  Math.PI,     0.78, 'stonebrick'],
    [  0.0, -12.0, 3, -Math.PI / 2, 0.80, 'plaster']
  ];
  stage4Houses.forEach(([hx, hz, v, yaw, sc, masonry]) => {
    const beforeCnt = Array.isArray(window.miracleBuildingBounds) ? window.miracleBuildingBounds.length : 0;
    addJudeanRoadsideBuilding(hx, hz, v, yaw, sc, false, masonry);
    // 로마 병사 시야선(Line-of-Sight) 차단 판정용 사각형 등록
    if (Array.isArray(window.miracleBuildingBounds) && window.miracleBuildingBounds.length > beforeCnt) {
      const b = window.miracleBuildingBounds[window.miracleBuildingBounds.length - 1];
      miracleActiveMiniState.houseRects.push({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ });
    } else {
      const hw = 3.2 * sc, hd = 2.8 * sc;
      miracleActiveMiniState.houseRects.push({ minX: hx - hw, maxX: hx + hw, minZ: hz - hd, maxZ: hz + hd });
    }
  });

  // [스테이지 4 맵 가장자리 외곽 봉쇄] 남쪽 예루살렘 성전 + 동·서·남 가장자리 집·상가 밀집 배치!
  buildStageJerusalemTemple(0, 0, 63, 0.96, 0, true, 15);
  const stage4PerimeterBuildings = [
    // 남쪽 광장 좌·우 상가(v=2,3 천막 상점) & 코너 가옥 (성전 외곽 성문 좌우를 빈틈없이 연결!)
    [-18.5,  45.5, 2,  Math.PI,       0.88, 'stonebrick'],
    [ 18.5,  45.5, 3,  Math.PI,       0.88, 'plaster'],
    [-27.5,  44.0, 1,  Math.PI * 0.7, 0.88, 'plaster'],
    [ 27.5,  44.0, 0, -Math.PI * 0.7, 0.88, 'stonebrick'],
    [-23.5,  36.5, 3,  Math.PI / 2,   0.86, 'plaster'],
    [ 23.5,  36.5, 2, -Math.PI / 2,   0.86, 'stonebrick'],
    // 서쪽 마을 외곽 경계 (x = -29.8 연속 집·상가 열)
    [-29.8,  30.5, 2,  Math.PI / 2,   0.88, 'stonebrick'],
    [-29.8,  19.0, 3,  Math.PI / 2,   0.88, 'plaster'],
    [-29.8,   7.5, 1,  Math.PI / 2,   0.88, 'stonebrick'],
    [-29.8,  -4.0, 2,  Math.PI / 2,   0.88, 'plaster'],
    [-29.8, -15.5, 4,  Math.PI / 2,   0.88, 'stonebrick'],
    // 동쪽 마을 외곽 경계 (x = +29.8 연속 집·상가 열)
    [ 29.8,  30.5, 3, -Math.PI / 2,   0.88, 'plaster'],
    [ 29.8,  19.0, 2, -Math.PI / 2,   0.88, 'stonebrick'],
    [ 29.8,   7.5, 0, -Math.PI / 2,   0.88, 'plaster'],
    [ 29.8,  -4.0, 3, -Math.PI / 2,   0.88, 'stonebrick'],
    [ 29.8, -15.5, 4, -Math.PI / 2,   0.88, 'plaster']
  ];
  stage4PerimeterBuildings.forEach(([hx, hz, v, yaw, sc, masonry]) => {
    addJudeanRoadsideBuilding(hx, hz, v, yaw, sc, false, masonry);
  });

  // 동산 입구 북쪽 성벽(좌·우) & 단서 수집 전까지 동산 입구를 막고 있는 나무 성문
  const addNorthGardenWall = (x, z, w, d, sd) => {
    const wGeo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(w, 3.8, d, sd, 0.03, 0.96, 2)
      : new THREE.BoxGeometry(w, 3.8, d);
    const wMesh = createLowPolyMesh(wGeo, '#ead7b7', x, 1.9, z);
    const topCap = createLowPolyMesh(new THREE.BoxGeometry(w + 0.24, 0.36, d + 0.24), '#c89654', x, 3.98, z, false);
    worldGroup.add(wMesh, topCap);
    wallMeshes.push(wMesh, topCap);
    colliders.push({ minX: x - w * 0.5 - 0.35, maxX: x + w * 0.5 + 0.35, minZ: z - d * 0.5 - 0.35, maxZ: z + d * 0.5 + 0.35 });
    miracleActiveMiniState.houseRects.push({ minX: x - w * 0.5, maxX: x + w * 0.5, minZ: z - d * 0.5, maxZ: z + d * 0.5 });
  };
  addNorthGardenWall(-16.5, -24, 23, 1.8, 17);
  addNorthGardenWall( 16.5, -24, 23, 1.8, 19);

  const gateBlocker = createLowPolyMesh(new THREE.BoxGeometry(10.2, 3.8, 1.1), '#78350f', 0, 1.9, -24);
  worldGroup.add(gateBlocker);
  wallMeshes.push(gateBlocker);
  const gateCol = { minX: -5.2, maxX: 5.2, minZ: -25.0, maxZ: -23.0 };
  colliders.push(gateCol);
  miracleActiveMiniState.gateBlockerMesh = gateBlocker;
  miracleActiveMiniState.gateCollider = gateCol;

  // [출발 전 힌트 NPC] 출발 광장 길가(2.8, 35.0)에서 로마 군인을 만나면 안 된다고 미리 알려주는 예루살렘 이웃!
  const hintGrp = new THREE.Group();
  const hintNpcMesh = createLowPolyPersonMesh('villager', 17);
  hintNpcMesh.rotation.y = -0.35;
  const hintRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.38, 20),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  hintRing.rotation.x = -Math.PI / 2;
  hintRing.position.y = 0.08;
  hintGrp.add(hintNpcMesh, hintRing);
  hintGrp.position.set(2.8, 0, 35.0);
  worldGroup.add(hintGrp);
  const hintLbl = createWorldLabel('💬 예루살렘 이웃 (출발 전 꼭 들어요! 로마 병사 주의)');
  hintLbl.style.opacity = '1';
  miracleActiveMiniState.romanHintNpc = {
    kind: 'roman_hint_npc',
    mesh: hintGrp,
    npcMesh: hintNpcMesh,
    pos: new THREE.Vector3(2.8, 0.5, 35.0),
    label: hintLbl,
    warned: false,
    lastWarnAt: 0,
    hintText: '🤫 "조심하세요! 로마 군인들이 골목길을 순찰하고 있어요! 로마 군인을 만나면 안 돼요 — 붉은 시야 불빛에 들키지 않도록 집 사이 골목 뒤로 숨어 빈 무덤으로 가세요!"'
  };

  // [순찰 로마 병사 배치] 골목길 교차로를 순찰하며 전방 시야 콘(Vision Cone)으로 감시! (집 뒤에 숨으면 시야 차단)
  const sightRange = isKinder ? 7.2 : 8.8;
  const sightHalfAngle = isKinder ? 0.48 : 0.56; // 약 27.5° ~ 32°
  const patrolRoutes = [
    { ax: -14.5, az:  18.0, bx:  14.5, bz:  18.0, spd: isKinder ? 2.5 : 3.2, startT: 0.20 },
    { ax:  14.5, az:   6.0, bx: -14.5, bz:   6.0, spd: isKinder ? 2.6 : 3.4, startT: 0.55 },
    { ax: -14.5, az:  -6.0, bx:  14.5, bz:  -6.0, spd: isKinder ? 2.5 : 3.3, startT: 0.78 }
  ];
  if (!isKinder) {
    patrolRoutes.push({ ax: 12.5, az: -18.0, bx: -12.5, bz: -18.0, spd: 3.4, startT: 0.35 });
  }
  const buildVisionConeGeo = (rad, halfAng, segs = 16) => {
    const verts = [];
    for (let s = 0; s < segs; s++) {
      const a0 = -halfAng + (s / segs) * (halfAng * 2);
      const a1 = -halfAng + ((s + 1) / segs) * (halfAng * 2);
      verts.push(0, 0, 0, Math.sin(a0) * rad, 0, Math.cos(a0) * rad, Math.sin(a1) * rad, 0, Math.cos(a1) * rad);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return g;
  };
  const buildVisionConeBorderGeo = (rad, halfAng, segs = 16, borderW = 0.16) => {
    const verts = [];
    const innerR = Math.max(0.2, rad - borderW);
    for (let s = 0; s < segs; s++) {
      const a0 = -halfAng + (s / segs) * (halfAng * 2);
      const a1 = -halfAng + ((s + 1) / segs) * (halfAng * 2);
      const ix0 = Math.sin(a0) * innerR, iz0 = Math.cos(a0) * innerR;
      const ox0 = Math.sin(a0) * rad,    oz0 = Math.cos(a0) * rad;
      const ix1 = Math.sin(a1) * innerR, iz1 = Math.cos(a1) * innerR;
      const ox1 = Math.sin(a1) * rad,    oz1 = Math.cos(a1) * rad;
      verts.push(ix0, 0, iz0, ox0, 0, oz0, ox1, 0, oz1);
      verts.push(ix0, 0, iz0, ox1, 0, oz1, ix1, 0, iz1);
    }
    const addRadialEdge = (ang, dirSign) => {
      const ex = Math.sin(ang) * rad;
      const ez = Math.cos(ang) * rad;
      const nx = Math.cos(ang) * borderW * dirSign;
      const nz = -Math.sin(ang) * borderW * dirSign;
      verts.push(0, 0, 0, ex, 0, ez, ex + nx, 0, ez + nz);
      verts.push(0, 0, 0, ex + nx, 0, ez + nz, nx, 0, nz);
    };
    addRadialEdge(-halfAng, 1);
    addRadialEdge(halfAng, -1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return g;
  };
  patrolRoutes.forEach((pr, idx) => {
    const sGrp = new THREE.Group();
    const sMesh = (typeof window.createRomanSoldierMesh === 'function')
      ? window.createRomanSoldierMesh(idx)
      : createLowPolyPersonMesh('villager', 40 + idx);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const visionCone = new THREE.Mesh(buildVisionConeGeo(sightRange, sightHalfAngle, 16), coneMat);
    visionCone.position.y = 0.13;
    visionCone.renderOrder = 3;

    const borderMat = new THREE.MeshBasicMaterial({
      color: 0xb91c1c,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const visionBorder = new THREE.Mesh(buildVisionConeBorderGeo(sightRange, sightHalfAngle, 16, 0.16), borderMat);
    visionBorder.position.y = 0.145;
    visionBorder.renderOrder = 4;

    sGrp.add(sMesh, visionCone, visionBorder);

    const sx = pr.ax + (pr.bx - pr.ax) * pr.startT;
    const sz = pr.az + (pr.bz - pr.az) * pr.startT;
    sGrp.position.set(sx, 0, sz);
    const initAng = Math.atan2(pr.bx - pr.ax, pr.bz - pr.az);
    sGrp.rotation.y = initAng;
    worldGroup.add(sGrp);

    const sLbl = createWorldLabel('🛡️ 로마 병사 (시야 주의!)');
    sLbl.style.opacity = '0';
    miracleActiveMiniState.romanSoldiers.push({
      mesh: sGrp,
      bodyMesh: sMesh,
      visionCone,
      coneMat,
      visionBorder,
      borderMat,
      label: sLbl,
      ax: pr.ax, az: pr.az,
      bx: pr.bx, bz: pr.bz,
      goingToB: true,
      speed: pr.spd,
      heading: initAng,
      sightRange,
      sightHalfAngle,
      pauseTimer: 0,
      phase: idx * 1.4
    });
  });

  // 2) 골목길 은신처 구석구석에서 무덤의 단서를 알려주는 NPC 3명 (무릎 높이 불규칙 빛의 원 적용)
  const clueNpcSpots = [
    { x: -15.5, z: 27.5, preset: 'woman',    title: '🏺 향품을 준비한 살로메',   msg: '"로마 병사 눈을 피해 잘 오셨어요! 새 돌무덤은 북쪽 성문 너머 감람나무 동산에 있어요!"' },
    { x:  15.5, z:  8.5, preset: 'woman',    title: '🌿 새벽에 길을 나선 요안나', msg: '"무덤 입구를 막았던 커다란 돌이 이미 굴러가 버렸대요! 집 뒤 골목으로 북쪽 동산에 가세요!"' },
    { x: -15.5, z: -6.5, preset: 'disciple', title: '🏃 달려가는 요한과 베드로',  msg: '"동산 문이 열렸어요! 무덤 안에 세마포만 놓여 있고 빛나는 천사가 앉아 있어요!"' }
  ];
  for (let i = 0; i < reqClues; i++) {
    const cs = clueNpcSpots[i];
    const grp = new THREE.Group();
    const npc = createLowPolyPersonMesh(cs.preset, i + 4);
    const aura = (typeof createIrregularKneeLightAura === 'function')
      ? createIrregularKneeLightAura(0x38bdf8, i + 10)
      : new THREE.Mesh(new THREE.RingGeometry(1.1, 1.6, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
    if (!aura.userData || !aura.userData.outerCrown) {
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.08;
    }
    grp.add(npc, aura);
    grp.position.set(cs.x, 0, cs.z);
    worldGroup.add(grp);

    const lbl = createWorldLabel(`${cs.title} (단서 ${i + 1}/${reqClues})`);
    lbl.style.opacity = '0';
    miracleStageObjects.push({
      kind: 'tomb_clue',
      mesh: grp,
      npcMesh: npc,
      kneeAura: aura,
      baseX: cs.x,
      baseZ: cs.z,
      pos: new THREE.Vector3(cs.x, 0.5, cs.z),
      msg: cs.msg,
      done: false,
      phase: i * 1.1,
      label: lbl
    });
  }

  // 3) 북쪽 끝 동산(z = -42)의 디테일 비정형 소프트 로우폴리 열린 무덤과 굴러간 비정형 돌문, 빛나는 천사
  let tombGroup;
  if (typeof createDetailedOrganicTombGroup === 'function') {
    tombGroup = createDetailedOrganicTombGroup({ scale: 1.15, openGlow: true, seed: 860 });
    tombGroup.position.set(0, -0.05, -42.2);
    worldGroup.add(tombGroup);
    if (Array.isArray(tombGroup.userData.wallRocks)) {
      wallMeshes.push(...tombGroup.userData.wallRocks);
    }
  } else {
    tombGroup = new THREE.Group();
    const tombBackRock = createLowPolyMesh(new THREE.DodecahedronGeometry(5.6, 0), '#8f9bb0', 0, 2.8, -49.2);
    tombGroup.add(tombBackRock);
    worldGroup.add(tombGroup);
    wallMeshes.push(tombBackRock);
  }
  miracleActiveMiniState.tombMeshGroup = tombGroup;
  // 무덤 본체·뒷절벽·좌우 가장자리 바위(leftFlank/rightFlank)·굴려진 돌문까지 빈틈없이 차단 (천사 -1.6,-39.2 및 입구 중앙은 개방 유지!)
  colliders.push(
    { minX: -10.3, maxX: 10.3, minZ: -52.5, maxZ: -41.0 }, // 무덤 본체 및 뒷절벽 바위 전체
    { minX: -10.4, maxX: -2.4, minZ: -41.6, maxZ: -39.2 }, // 서쪽 가장자리 바위(leftFlank)
    { minX:   2.0, maxX: 10.4, minZ: -41.6, maxZ: -39.1 }  // 동쪽 가장자리 바위(rightFlank) 및 굴려진 돌문
  );

  const angelMesh = createLowPolyPersonMesh('angel', 0);
  angelMesh.position.set(-1.6, 0.1, -39.2);
  worldGroup.add(angelMesh);

  const tombRing = new THREE.Mesh(
    new THREE.RingGeometry(1.8, 2.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
  );
  tombRing.rotation.x = -Math.PI / 2;
  tombRing.position.set(0, 0.15, -38.0);
  worldGroup.add(tombRing);

  miracleActiveMiniState.angelMesh = angelMesh;
  miracleActiveMiniState.tombPos.set(0, 0.5, -38.0);
  miracleActiveMiniState.tombLabel = createWorldLabel('🔒 동산의 빈 무덤 (단서를 모두 모으면 열려요!)');
  miracleActiveMiniState.tombLabel.style.opacity = '0';

  // [무덤 주변 동산 가장자리 수목 경계] 북·서·동 외곽을 울창한 나무 숲으로 빈틈없이 막아 고요한 동산 연출!
  let tombPerimeterTreeCount = 0;
  const plantTombBorderTree = (tx, tz, kindIdx, sc, withCol = true) => {
    if (kindIdx % 3 === 0 && typeof addLowPolyCanopyTree === 'function') {
      addLowPolyCanopyTree(tx, tz, sc, withCol);
    } else if (kindIdx % 3 === 1) {
      addLowPolyOliveTree(tx, tz, sc, withCol);
    } else {
      addLowPolyCypressPineTree(tx, tz, sc, withCol);
    }
    tombPerimeterTreeCount++;
  };

  // 서쪽·동쪽 동산 가장자리 이중 나무 벽 (z = -25 ~ -52)
  [-26.0, -30.5, -35.0, -39.5, -44.0, -48.5, -52.5].forEach((tz, i) => {
    plantTombBorderTree(-26.2 - (i % 2) * 1.4, tz, i,     1.22 + (i % 3) * 0.12, true);
    plantTombBorderTree(-30.6 - (i % 2) * 1.2, tz - 1.5, i + 1, 1.34 + (i % 2) * 0.14, false);
    plantTombBorderTree( 26.2 + (i % 2) * 1.4, tz, i + 2, 1.22 + (i % 3) * 0.12, true);
    plantTombBorderTree( 30.6 + (i % 2) * 1.2, tz - 1.5, i,     1.34 + (i % 2) * 0.14, false);
  });
  // 북쪽 무덤 뒤편 가장자리 숲 경계 (z = -48.5 ~ -54)
  [-22.5, -17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5, 22.5].forEach((tx, i) => {
    const zBack = (Math.abs(tx) < 11) ? -52.5 : -48.8;
    plantTombBorderTree(tx, zBack - (i % 2) * 1.8, i + 1, 1.28 + (i % 3) * 0.12, true);
  });
  // 동산 내부 정원 감싸는 조경 나무
  [[-19, -29], [19, -29], [-18, -37], [18, -37], [-14, -44], [14, -44], [-13, -31], [13, -31]].forEach(([tx, tz], i) => {
    plantTombBorderTree(tx, tz, i, 1.15, true);
  });
  miracleActiveMiniState.perimeterStats = {
    templeBuilt: true,
    perimeterBuildings: stage4PerimeterBuildings.length,
    tombPerimeterTrees: tombPerimeterTreeCount
  };

  if (typeof addLowPolyWildflowerCluster === 'function') {
    [[-8, -32], [8, -32], [-6, -38], [6, -38]].forEach(([fx, fz]) => {
      addLowPolyWildflowerCluster(fx, fz, 1.0);
    });
  }

  [
    { x: -36, y: 26, z: -42, sc: 1.15, v: 'classic',     ry:  0.48 },
    { x:  36, y: 30, z: -38, sc: 1.22, v: 'wide_bank',   ry: -0.20 },
    { x:  -6, y: 35, z:  14, sc: 1.25, v: 'long_ribbon', ry:  0.15 },
    { x:  32, y: 27, z:  24, sc: 1.05, v: 'soft_puff',   ry:  1.80 }
  ].forEach(cfg => {
    const cl = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
    cl.position.set(cfg.x, cfg.y, cfg.z);
    cl.rotation.y = cfg.ry;
    worldGroup.add(cl);
  });

  playerPos.set(0, 0, 40);
  lastGroundedY = 0;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = Math.PI;
  cameraYaw = 0;
  cameraTargetYaw = 0;
  currentEpisode = 'miracle';
  if (typeof rebuildPlayerAppearance === 'function') rebuildPlayerAppearance();
  snapCameraToPlayer();
}

function isStage4SightBlockedByHouses(x1, z1, x2, z2, houseRects) {
  if (!Array.isArray(houseRects) || houseRects.length === 0) return false;
  const steps = 8;
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const px = x1 + (x2 - x1) * t;
    const pz = z1 + (z2 - z1) * t;
    for (let i = 0; i < houseRects.length; i++) {
      const r = houseRects[i];
      if (px >= r.minX && px <= r.maxX && pz >= r.minZ && pz <= r.maxZ) return true;
    }
  }
  return false;
}
window.isStage4SightBlockedByHouses = isStage4SightBlockedByHouses;

function updateMiracleMainStage4Frame(dt, now) {
  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(dt, now);
  }
  const st = miracleActiveMiniState;
  let nextGuidePos = null;

  // 0) 출발 전 힌트 NPC (로마 군인을 만나면 안 된다는 사전 안내!)
  if (st.romanHintNpc && st.phase !== 'angel_met') {
    const hn = st.romanHintNpc;
    const hd = Math.hypot(playerPos.x - hn.pos.x, playerPos.z - hn.pos.z);
    updateWorldLabelPos(hn.label, hn.pos, hd < 13.0);
    if (hn.npcMesh && hn.npcMesh.userData) {
      const angToP = Math.atan2(playerPos.x - hn.pos.x, playerPos.z - hn.pos.z);
      hn.npcMesh.rotation.y = lerpAngle(hn.npcMesh.rotation.y, angToP, dt * 5.0);
      if (hn.npcMesh.userData.rArm) {
        hn.npcMesh.userData.rArm.rotation.x = -1.1 + Math.sin(now * 0.008) * 0.35;
      }
    }
    if (hd < 4.6 && (!hn.warned || now - hn.lastWarnAt > 8500)) {
      hn.warned = true;
      hn.lastWarnAt = now;
      if (hn.label) hn.label.innerHTML = '🤫 로마 병사의 붉은 시야를 피해 집 뒤로 숨어 이동하세요!';
      playSfx('switch');
      showToast(hn.hintText);
    }
  }

  // 1) 순찰 로마 병사 이동 & 전방 시야 콘 감지 (집 뒤에 숨으면 시야 완벽 차단!)
  if (st.spottedCooldown > 0) st.spottedCooldown -= dt;
  if (Array.isArray(st.romanSoldiers) && st.phase !== 'angel_met') {
    st.romanSoldiers.forEach((sol) => {
      const tx = sol.goingToB ? sol.bx : sol.ax;
      const tz = sol.goingToB ? sol.bz : sol.az;
      const dx = tx - sol.mesh.position.x;
      const dz = tz - sol.mesh.position.z;
      const dist = Math.hypot(dx, dz);

      if (sol.pauseTimer > 0) {
        sol.pauseTimer -= dt;
        const u = sol.bodyMesh && sol.bodyMesh.userData;
        if (u && u.lLeg && u.rLeg) { u.lLeg.rotation.x = 0; u.rLeg.rotation.x = 0; }
      } else if (dist < 0.45) {
        sol.goingToB = !sol.goingToB;
        sol.pauseTimer = 0.65;
      } else {
        const step = Math.min(dist, sol.speed * dt);
        sol.mesh.position.x += (dx / dist) * step;
        sol.mesh.position.z += (dz / dist) * step;
        const targetAng = Math.atan2(dx, dz);
        sol.heading = lerpAngle(sol.heading, targetAng, Math.min(1, dt * 8.0));
        sol.mesh.rotation.y = sol.heading;
        const u = sol.bodyMesh && sol.bodyMesh.userData;
        if (u && u.lLeg && u.rLeg) {
          const sw = Math.sin(now * 0.013 + sol.phase) * 0.52;
          u.lLeg.rotation.x = sw;
          u.rLeg.rotation.x = -sw;
          if (u.rArm) u.rArm.rotation.x = -0.35 - sw * 0.35;
        }
      }

      const pdx = playerPos.x - sol.mesh.position.x;
      const pdz = playerPos.z - sol.mesh.position.z;
      const pDist = Math.hypot(pdx, pdz);
      updateWorldLabelPos(sol.label, sol.mesh.position, pDist < 15.0);

      let spottedNow = false;
      if (pDist < sol.sightRange && playerPos.z < 33.5 && playerPos.z > -24.5) {
        const fwdX = Math.sin(sol.heading), fwdZ = Math.cos(sol.heading);
        const dot = (pdx * fwdX + pdz * fwdZ) / Math.max(0.001, pDist);
        const inCone = (pDist < 1.65) || (dot >= Math.cos(sol.sightHalfAngle));
        if (inCone && !isStage4SightBlockedByHouses(sol.mesh.position.x, sol.mesh.position.z, playerPos.x, playerPos.z, st.houseRects)) {
          spottedNow = true;
        }
      }

      if (sol.coneMat && sol.coneMat.color) {
        const pulse = Math.sin(now * 0.0055 + sol.phase) * 0.04;
        sol.coneMat.color.setHex(spottedNow ? 0xff1744 : 0xef4444);
        sol.coneMat.opacity = spottedNow ? 0.62 : (0.36 + pulse);
      }
      if (sol.borderMat && sol.borderMat.color) {
        sol.borderMat.color.setHex(spottedNow ? 0xfef2f2 : 0xb91c1c);
        sol.borderMat.opacity = spottedNow ? 0.98 : 0.88;
      }

      if (spottedNow && st.spottedCooldown <= 0) {
        st.spottedCooldown = 2.2;
        st.spottedCount = (st.spottedCount || 0) + 1;
        playSfx('wrong');
        const df = document.getElementById('damage-flash');
        if (df) {
          df.style.opacity = '0.55';
          setTimeout(() => { df.style.opacity = '0'; }, 260);
        }
        playerPos.set(0, 0, 40.0);
        lastGroundedY = 0;
        playerVelY = 0;
        if (playerGroup) playerGroup.position.copy(playerPos);
        if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        if (st.romanHintNpc) {
          st.romanHintNpc.warned = true;
          st.romanHintNpc.lastWarnAt = now;
        }
        showToast('🚨 로마 병사에게 들켰어요! 집 사이 골목길 뒤로 숨어서 병사의 시야를 피해 이동해 보세요!');
      }
    });
  }

  if (st.phase === 'maze_clues') {
    miracleStageObjects.forEach((obj, idx) => {
      if (obj.kind !== 'tomb_clue' || obj.done) return;

      if (obj.kneeAura && typeof updateIrregularKneeLightAura === 'function') {
        updateIrregularKneeLightAura(obj.kneeAura, now, idx);
      }

      const swayX = Math.sin(now * 0.003 + obj.phase) * 1.4;
      const prevX = obj.mesh.position.x;
      obj.mesh.position.x = obj.baseX + swayX;
      obj.pos.x = obj.mesh.position.x;

      if (obj.npcMesh && obj.npcMesh.userData) {
        const u = obj.npcMesh.userData;
        const dirSign = (obj.mesh.position.x >= prevX) ? 1 : -1;
        obj.npcMesh.rotation.y = lerpAngle(obj.npcMesh.rotation.y, dirSign * (Math.PI * 0.5), dt * 6.0);
        const w = Math.cos(now * 0.012 + obj.phase) * 0.48;
        if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = w; u.rLeg.rotation.x = -w; }
        if (u.lArm && u.rArm) { u.lArm.rotation.x = -w * 0.5; u.rArm.rotation.x = w * 0.5; }
      }

      const d = Math.hypot(playerPos.x - obj.pos.x, playerPos.z - obj.pos.z);
      updateWorldLabelPos(obj.label, obj.pos, d < MIRACLE_STAGE_TAG_DIST);
      if (!nextGuidePos) nextGuidePos = obj.pos;

      if (d < 2.5) {
        obj.done = true;
        obj.label.style.opacity = '0';
        st.cluesFound++;
        playSfx('rescue');

        if (st.cluesFound >= st.reqClues) {
          st.phase = 'go_tomb';
          if (st.gateBlockerMesh) st.gateBlockerMesh.visible = false;
          if (st.gateCollider) { st.gateCollider.minX = 9999; st.gateCollider.maxX = 9999; }
          if (st.tombLabel) st.tombLabel.innerHTML = '✨ 돌문이 굴러간 빈 무덤! (천사에게 가기)';
          scene.background = new THREE.Color(0x38bdf8);
          scene.fog = new THREE.Fog(0xbae6fd, 55, 200);
          updateStageHUD();
        } else {
          updateStageHUD();
          showToast(obj.msg);
        }
      }
    });
  } else if (st.phase === 'go_tomb') {
    nextGuidePos = st.tombPos;
    const td = Math.hypot(playerPos.x - st.tombPos.x, playerPos.z - st.tombPos.z);
    if (st.tombLabel) updateWorldLabelPos(st.tombLabel, st.tombPos, td < 12.5);

    if (td < 3.2) {
      st.phase = 'angel_met';
      isTimeAttackActive = false;
      if (st.tombLabel) st.tombLabel.style.opacity = '0';
      miracleMainStagesCleared[4] = true;
      miracleIsPostResurrection = true;
      unlockMiracleNotebookEntry('mir_resurrect', true);
      saveMiracleNotebookProgress();
      if (typeof window.recordMiracleMissionCompleted === 'function') {
        window.recordMiracleMissionCompleted('main_4', { deferPopup: true });
      }
      openStageClearModal(4);
      return;
    }
  }

  if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
    const isEffSenior = (typeof isEffectiveSeniorMode === 'function')
      ? isEffectiveSeniorMode(currentEpisode, currentMode)
      : (currentMode === 'senior' || currentMode === 'timeattack');
    const dialogOpen = (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
    const introActive = Boolean(st.introFlyover && st.introFlyover.active);
    guideArrowGroup.visible = Boolean(nextGuidePos && !isEffSenior && !dialogOpen && !introActive);
    if (guideArrowGroup.visible && nextGuidePos) {
      const baseFacing = (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing;
      guideArrowGroup.rotation.y = Math.atan2(nextGuidePos.x - playerPos.x, nextGuidePos.z - playerPos.z) - baseFacing;
    }
  }
}

// -------------------------------------------------------------------------
// 6. [최종 엔딩] 감람산 승천 언덕 (오픈월드 남동쪽 외곽 감람산 `x = 88, z = 74` 지형 연동)
// -------------------------------------------------------------------------
let miracleAscensionState = {
  active: false,
  timer: 0,
  jesusCloudGroup: null,
  spotObj: null,
  modalShown: false
};

function startMiracleAscensionEnding() {
  buildEndingWorld();
}

function buildMiracleEndingWorld() {
  clearWorld();
  resetMiracleBoatRockingTransform();
  ensureMiracleCustomUI();
  hideAllMiracleCustomUI();
  miracleSubMode = 'ascension';
  targetObject = null;

  const isPostAscension = Boolean(typeof miracleAscensionSeen !== 'undefined' && miracleAscensionSeen);

  if (typeof setupMiracleDynamicSunAndShadows === 'function') {
    setupMiracleDynamicSunAndShadows();
  }

  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.Fog(0xe0f2fe, 95, 290);
  currentMapRectBounds = { minX: -24, maxX: 24, minZ: -24, maxZ: 24 };

  // 감람산 3D 언덕 지형 (220x220 확장 · 정상 고원 y≈12m에서 사방 아래쪽 골짜기로 부드럽게 하강)
  const ascHeightFn = (vx, vz) => getMiracleAscensionTerrainHeight(vx, vz);
  const cAscTop    = new THREE.Color('#739441');
  const cAscOlive  = new THREE.Color('#8ea854');
  const cAscMeadow = new THREE.Color('#b6b968');
  const cAscOchre  = new THREE.Color('#d8b674');
  const cAscSlope  = new THREE.Color('#c79b5c');
  const mountMesh = (typeof createCrispLowPolyFacetedTerrain === 'function')
    ? createCrispLowPolyFacetedTerrain(220, 220, 56, 56, ascHeightFn, (mx, my, mz, slopeFlat, hash2, outCol) => {
        const patch = hash2(Math.floor(mx * 0.14), Math.floor(mz * 0.14));
        if (my > 10.6) {
          outCol.copy(cAscTop).lerp(cAscOlive, 0.20 + patch * 0.35);
        } else if (my > 3.2) {
          outCol.copy(slopeFlat < 0.96 ? cAscSlope : cAscOlive).lerp(cAscMeadow, patch * 0.35);
        } else {
          outCol.copy(mx < -44 ? cAscOchre : cAscMeadow).lerp(cAscOlive, 0.20 + patch * 0.40);
        }
      }, 0.72)
    : new THREE.Mesh(new THREE.PlaneGeometry(220, 220, 56, 56), new THREE.MeshLambertMaterial({ color: '#82a84d', flatShading: true }));
  worldGroup.add(mountMesh);

  if (typeof buildStageDryStoneTerraceWalls === 'function') {
    buildStageDryStoneTerraceWalls(
      [
        { pts: [[-20, -14], [-17, -4], [-19, 8], [-13, 18]], courses: 3 },
        { pts: [[ 20, -14], [ 17, -4], [ 19, 8], [ 13, 18]], courses: 3 },
        { pts: [[-15, -22], [0, -24], [15, -22]], courses: 2 }
      ],
      ascHeightFn,
      860
    );
  }

  const summitPadY = getMiracleAscensionTerrainHeight(0, -8);
  const summitPadTopY = summitPadY + 0.295;
  const summitPad = createLowPolyMesh(new THREE.CylinderGeometry(7.5, 8.5, 0.35, 16), '#f5e6c8', 0, summitPadY + 0.12, -8);
  worldGroup.add(summitPad);

  // 언덕 아래 기드론 골짜기 예루살렘 성전 원경
  if (typeof buildStageJerusalemTemple === 'function') {
    const templeGroundY = getMiracleAscensionTerrainHeight(-74, -10);
    buildStageJerusalemTemple(-74, templeGroundY - 0.55, -10, 0.92, Math.PI / 2, false);
  }

  // 언덕 아래쪽 사방 기슭·골짜기에 배치되는 유대 마을 가옥 16채 (경사 밀착 보정)
  const lowerHouseSpecs = [
    [-56, -24, 1,  Math.PI * 0.42, 0.96, 'stonebrick'],
    [-58,   8, 0,  Math.PI * 0.52, 0.98, 'plaster'],
    [-68,  24, 2,  Math.PI * 0.35, 1.04, 'stonebrick'],
    [-72, -32, 3,  Math.PI * 0.60, 1.02, 'plaster'],
    [-38, -62, 4,  0.25,           0.95, 'plaster'],
    [-14, -72, 1, -0.10,           1.05, 'stonebrick'],
    [ 18, -70, 2, -0.35,           1.00, 'plaster'],
    [ 44, -60, 0, -0.55,           0.94, 'stonebrick'],
    [ 58, -32, 3, -Math.PI * 0.45, 1.02, 'plaster'],
    [ 66,  -8, 1, -Math.PI * 0.50, 1.08, 'stonebrick'],
    [ 64,  18, 4, -Math.PI * 0.62, 0.98, 'plaster'],
    [ 78,   4, 0, -Math.PI * 0.55, 1.06, 'plaster'],
    [ 44,  54, 2,  Math.PI * 0.80, 1.00, 'stonebrick'],
    [ 16,  64, 1,  Math.PI * 0.95, 0.96, 'plaster'],
    [-18,  62, 3, -Math.PI * 0.90, 1.04, 'plaster'],
    [-48,  48, 4,  Math.PI * 0.68, 0.96, 'stonebrick']
  ];
  const lowerHouseCoords = [];
  lowerHouseSpecs.forEach(([hx, hz, variant, yaw, sc, style]) => {
    lowerHouseCoords.push([hx, hz]);
    const b = addJudeanRoadsideBuilding(hx, hz, variant, yaw, sc, false, style);
    if (b) {
      const rFootDist = Math.hypot(hx / 1.05, hz + 4);
      b.position.y -= (rFootDist < 62 ? 0.55 : 0.22);
    }
  });

  // 감람산 정상 가장자리 좌·우 프레이밍 나무 (중앙 -Z 승천 시야 개방 유지)
  if (typeof addLowPolyCanopyTree === 'function') {
    addLowPolyCanopyTree(-16.5, -11, 1.25, true);
    addLowPolyCanopyTree( 16.5, -11, 1.25, true);
  }
  [[-15, 7], [15, 7], [-18.5, -4], [18.5, -4], [-13, -18], [13, -18], [-21, 15], [21, 15]].forEach(([tx, tz], i) => {
    if (i % 3 === 0) addLowPolyCypressPineTree(tx, tz, 1.18, true);
    else addLowPolyOliveTree(tx, tz, 1.18 + (i % 2) * 0.14, true);
  });

  // 언덕 중턱 아래~하단 골짜기 전역 수림대 (올리브·측백·캐노피·야자수 약 68그루, 건물 주변 회피)
  const lowerTreeRings = [
    { r: 34, count: 20, offset: 0.12 },
    { r: 52, count: 24, offset: 0.27 },
    { r: 74, count: 24, offset: 0.08 }
  ];
  let ascTreeIdx = 0;
  lowerTreeRings.forEach(ring => {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + ring.offset;
      const rad = ring.r + (((ascTreeIdx * 17) % 9) - 4) * 1.4;
      const tx = Number((Math.cos(ang) * rad).toFixed(1));
      const tz = Number((-4 + Math.sin(ang) * rad).toFixed(1));
      ascTreeIdx++;
      if (Math.hypot(tx + 74, tz + 10) < 20) continue;
      if (lowerHouseCoords.some(([hx, hz]) => Math.hypot(tx - hx, tz - hz) < 8.8)) continue;
      const tScale = 1.05 + (ascTreeIdx % 4) * 0.16;
      const kindMod = ascTreeIdx % 11;
      if (kindMod === 0 && typeof addLowPolyPalmTree === 'function') {
        addLowPolyPalmTree(tx, tz, tScale * 1.05, false);
      } else if ((kindMod === 1 || kindMod === 5) && typeof addLowPolyCanopyTree === 'function') {
        addLowPolyCanopyTree(tx, tz, tScale, false);
      } else if (kindMod % 3 === 2) {
        addLowPolyCypressPineTree(tx, tz, tScale * 1.08, false);
      } else {
        addLowPolyOliveTree(tx, tz, tScale, false);
      }
    }
  });

  if (typeof addLowPolyWildflowerCluster === 'function') {
    [[-8, 4], [8, 4], [-10, -2], [10, -2], [-6, 12], [6, 12]].forEach(([fx, fz]) => {
      addLowPolyWildflowerCluster(fx, fz, 1.0);
    });
  }

  [
    { x: -38, y: summitPadY + 21, z: -30, sc: 1.24, v: 'wide_bank',     ry:  0.25 },
    { x:  38, y: summitPadY + 23, z: -28, sc: 1.18, v: 'tower_cumulus', ry: -0.50 },
    { x: -36, y: summitPadY + 19, z:  20, sc: 1.22, v: 'long_ribbon',   ry:  0.18 },
    { x:  34, y: summitPadY + 21, z:  22, sc: 1.12, v: 'classic',       ry: -1.15 }
  ].forEach(cfg => {
    const cl = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
    cl.position.set(cfg.x, cfg.y, cfg.z);
    cl.rotation.y = cfg.ry;
    worldGroup.add(cl);
  });

  const jesusBaseY = summitPadY + 0.30;
  let jesusCloudGroup = null;
  let jesusMesh = null;
  let footCloudGroup = null;
  let footCloudPuffs = [];
  let surroundingClouds = [];
  let angelL = null;
  let angelR = null;
  const ascensionDisciples = [];

  if (!isPostAscension) {
    // [최초 승천 전] 감람산 단상 위에 예수님 혼자 서 계심 (천사 없음 — 승천 후 두 천사가 하늘에서 내려옴!)
    jesusCloudGroup = new THREE.Group();
    jesusMesh = createLowPolyPersonMesh('jesus', 0);
    jesusMesh.position.set(0, 0, 0);
    jesusCloudGroup.add(jesusMesh);

    // [가로로 길게 펼쳐진 승천 구름] 예수님 발밑부터 전신을 포근히 덮으며 가로로 넓게 뻗어 나가는 다층 입체 구름!
    footCloudGroup = new THREE.Group();
    footCloudGroup.position.set(0, 0, 0);
    footCloudGroup.visible = false;
    const puffSpecs = [
      // 하단(발밑) 층: 가로로 넓고 완만하게 뻗은 구름 띠
      { x:  0.00, y: -0.14, z:  0.00, r: 1.08, sx: 2.35, sy: 0.50, sz: 1.38, col: 0xffffff, delay: 0.65, riseY: 0.24 },
      { x: -1.75, y: -0.18, z:  0.24, r: 0.96, sx: 2.35, sy: 0.48, sz: 1.24, col: 0xfef9c3, delay: 0.85, riseY: 0.26 },
      { x:  1.78, y: -0.16, z:  0.22, r: 0.98, sx: 2.40, sy: 0.48, sz: 1.24, col: 0xfef9c3, delay: 0.95, riseY: 0.26 },
      { x: -3.45, y: -0.22, z: -0.18, r: 0.92, sx: 2.55, sy: 0.44, sz: 1.18, col: 0xf1f5f9, delay: 1.25, riseY: 0.30 },
      { x:  3.50, y: -0.20, z: -0.15, r: 0.94, sx: 2.55, sy: 0.44, sz: 1.18, col: 0xffffff, delay: 1.35, riseY: 0.30 },
      { x: -1.05, y: -0.22, z: -0.88, r: 0.96, sx: 2.25, sy: 0.50, sz: 1.22, col: 0xf1f5f9, delay: 1.15, riseY: 0.25 },
      { x:  1.10, y: -0.20, z: -0.85, r: 0.94, sx: 2.25, sy: 0.50, sz: 1.22, col: 0xffffff, delay: 1.20, riseY: 0.25 },
      { x:  0.00, y: -0.24, z:  1.02, r: 0.98, sx: 2.65, sy: 0.44, sz: 1.22, col: 0xfef3c7, delay: 1.45, riseY: 0.28 },
      // 중단·상단(허리~전신 덮기) 층: 가로로 넓고 포근하게 예수님을 덮으며 하늘로 사라짐
      { x:  0.00, y:  0.68, z:  0.56, r: 1.06, sx: 2.50, sy: 0.64, sz: 1.30, col: 0xffffff, delay: 1.95, riseY: 0.58 },
      { x: -1.65, y:  0.76, z:  0.22, r: 1.02, sx: 2.45, sy: 0.60, sz: 1.24, col: 0xf8fafc, delay: 2.15, riseY: 0.62 },
      { x:  1.68, y:  0.78, z:  0.18, r: 1.02, sx: 2.50, sy: 0.58, sz: 1.24, col: 0xfef9c3, delay: 2.25, riseY: 0.62 },
      { x: -3.15, y:  0.58, z: -0.10, r: 0.96, sx: 2.65, sy: 0.54, sz: 1.18, col: 0xf1f5f9, delay: 2.40, riseY: 0.52 },
      { x:  3.18, y:  0.60, z: -0.08, r: 0.96, sx: 2.65, sy: 0.54, sz: 1.18, col: 0xffffff, delay: 2.45, riseY: 0.52 },
      { x:  0.00, y:  1.18, z: -0.42, r: 1.12, sx: 2.55, sy: 0.68, sz: 1.32, col: 0xf1f5f9, delay: 2.55, riseY: 0.68 },
      { x:  0.00, y:  1.50, z:  0.16, r: 1.16, sx: 2.65, sy: 0.72, sz: 1.36, col: 0xffffff, delay: 2.80, riseY: 0.64 },
      { x:  0.00, y: -0.46, z: -0.15, r: 1.35, sx: 2.85, sy: 0.46, sz: 1.44, col: 0xe0f2fe, delay: 1.65, riseY: 0.22 }
    ];
    puffSpecs.forEach((p, idx) => {
      const pMat = new THREE.MeshPhongMaterial({
        color: p.col,
        flatShading: true,
        shininess: 0,
        specular: 0x000000,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const pGeo = new THREE.IcosahedronGeometry(p.r, 0);
      pGeo.rotateX(idx * 0.25);
      pGeo.rotateY(idx * 0.65);
      const puff = new THREE.Mesh(pGeo, pMat);
      puff.position.set(p.x, p.y, p.z);
      puff.scale.set(0.01, 0.01, 0.01);
      puff.rotation.set(0, 0, 0);
      footCloudGroup.add(puff);
      footCloudPuffs.push({ mesh: puff, mat: pMat, spec: p, phase: idx * 0.85 });
    });
    jesusCloudGroup.add(footCloudGroup);

    jesusCloudGroup.position.set(0, jesusBaseY, -8.5);
    worldGroup.add(jesusCloudGroup);

    // [높이 올라가면서 주변 하늘까지 함께 덮는 주변 구름 띠] 가로로 긴 구름 10덩이가 사방에서 모여 하늘을 포근히 덮음!
    const surroundSpecs = [
      { bx: -9.5,  by: summitPadY +  8.8, bz: -11.5, dx:  3.2, dy: 1.6, sx: 3.4, sy: 0.60, sz: 1.65, col: 0xffffff, delay: 1.4 },
      { bx:  9.5,  by: summitPadY +  9.2, bz: -11.0, dx: -3.2, dy: 1.5, sx: 3.5, sy: 0.60, sz: 1.65, col: 0xfef9c3, delay: 1.5 },
      { bx: -14.5, by: summitPadY + 11.8, bz:  -6.5, dx:  4.5, dy: 2.0, sx: 3.9, sy: 0.64, sz: 1.85, col: 0xf8fafc, delay: 1.8 },
      { bx:  14.5, by: summitPadY + 12.2, bz:  -6.0, dx: -4.5, dy: 1.9, sx: 3.9, sy: 0.64, sz: 1.85, col: 0xffffff, delay: 1.9 },
      { bx:  0.0,  by: summitPadY + 13.8, bz: -17.5, dx:  0.0, dy: 2.2, sx: 4.7, sy: 0.70, sz: 2.00, col: 0xf1f5f9, delay: 2.1 },
      { bx: -7.5,  by: summitPadY + 14.5, bz: -14.5, dx:  2.4, dy: 2.1, sx: 3.7, sy: 0.66, sz: 1.75, col: 0xffffff, delay: 2.2 },
      { bx:  7.8,  by: summitPadY + 14.8, bz: -14.2, dx: -2.4, dy: 2.1, sx: 3.8, sy: 0.64, sz: 1.75, col: 0xfef3c7, delay: 2.3 },
      { bx: -12.0, by: summitPadY + 16.6, bz:  -9.5, dx:  4.2, dy: 1.8, sx: 4.2, sy: 0.68, sz: 1.95, col: 0xffffff, delay: 2.5 },
      { bx:  12.0, by: summitPadY + 16.8, bz:  -9.2, dx: -4.2, dy: 1.8, sx: 4.2, sy: 0.68, sz: 1.95, col: 0xf8fafc, delay: 2.6 },
      { bx:  0.0,  by: summitPadY + 17.8, bz:  -5.5, dx:  0.0, dy: 1.5, sx: 4.9, sy: 0.66, sz: 2.10, col: 0xffffff, delay: 2.8 }
    ];
    surroundSpecs.forEach((scSpec, sIdx) => {
      const bankGrp = new THREE.Group();
      const sMat = new THREE.MeshPhongMaterial({
        color: scSpec.col,
        flatShading: true,
        shininess: 0,
        specular: 0x000000,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const mainGeo = new THREE.IcosahedronGeometry(1.55, 0);
      mainGeo.rotateX(sIdx * 0.18);
      mainGeo.rotateY(sIdx * 0.52);
      const mainPuff = new THREE.Mesh(mainGeo, sMat);
      mainPuff.scale.set(scSpec.sx, scSpec.sy, scSpec.sz);
      const wingLGeo = new THREE.IcosahedronGeometry(1.18, 0);
      wingLGeo.rotateY(sIdx * 0.4 + 0.5);
      const wingL = new THREE.Mesh(wingLGeo, sMat);
      wingL.position.set(-scSpec.sx * 0.72, -0.18, 0.25);
      wingL.scale.set(scSpec.sx * 0.78, scSpec.sy * 0.82, scSpec.sz * 0.85);
      const wingRGeo = new THREE.IcosahedronGeometry(1.18, 0);
      wingRGeo.rotateY(sIdx * 0.4 + 1.1);
      const wingR = new THREE.Mesh(wingRGeo, sMat);
      wingR.position.set( scSpec.sx * 0.72, -0.16, -0.20);
      wingR.scale.set(scSpec.sx * 0.78, scSpec.sy * 0.82, scSpec.sz * 0.85);
      bankGrp.add(mainPuff, wingL, wingR);
      bankGrp.position.set(scSpec.bx, scSpec.by, scSpec.bz);
      bankGrp.visible = false;
      worldGroup.add(bankGrp);
      surroundingClouds.push({ group: bankGrp, mat: sMat, spec: scSpec, phase: sIdx * 0.9 });
    });

    // 두 천사는 예수님 승천이 끝난 뒤 하늘에서 내려오도록 처음에는 상공에 숨겨 대기!
    angelL = createLowPolyPersonMesh('angel', 1);
    angelL.position.set(-3.1, summitPadY + 20.0, -7.6);
    angelL.lookAt(0, summitPadY + 20.0, 4.0);
    angelL.visible = false;
    angelR = createLowPolyPersonMesh('angel', 2);
    angelR.position.set( 3.1, summitPadY + 20.0, -7.6);
    angelR.lookAt(0, summitPadY + 20.0, 4.0);
    angelR.visible = false;
    worldGroup.add(angelL, angelR);
  } else {
    // [승천 이후 상태] 예수님은 이미 하늘로 승천하신 뒤 — 단상 위 평온한 하늘빛 기둥과 높은 흰 구름만 남음!
    const skyBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.4, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    skyBeam.position.set(0, summitPadY + 17.2, -8.5);
    const highCloud = createLowPolyCloudGroup(1.28, false, 'wide_bank');
    highCloud.scale.set(1.18, 0.90, 1.0);
    highCloud.position.set(0, summitPadY + 21.0, -8.5);
    worldGroup.add(skyBeam, highCloud);
  }

  // 제자 11명 배치 — 뛰지 않고 제자리에 가만히 서서 하늘을 우러러보는 고요한 경외 자세!
  for (let i = 0; i < 11; i++) {
    const ang = (i / 10) * Math.PI - Math.PI;
    const dx = Math.cos(ang) * 6.5;
    const dz = -6 + Math.sin(ang) * 4.5;
    if (Math.abs(dx) < 2.2 && dz > -4) continue;
    const groundY = getMiracleGroundHeight(dx, dz, 4);
    const distFromPad = Math.hypot(dx, dz + 8);
    const baseY = (distFromPad <= 8.4) ? Math.max(groundY, summitPadY + 0.30) : groundY;
    const dMesh = createLowPolyPersonMesh('disciple', i);
    dMesh.position.set(dx, baseY, dz);
    dMesh.lookAt(0, baseY, -8.5);
    if (dMesh.userData && dMesh.userData.head) {
      dMesh.userData.head.rotation.x = isPostAscension ? -0.46 : 0.0;
    }
    worldGroup.add(dMesh);
    ascensionDisciples.push({ mesh: dMesh, baseY });
  }

  // 감람산 하늘에 평화롭게 선회하는 흰 비둘기 6마리
  window.miracleSkyBirds = [];
  if (typeof window.createFlyingBirdMesh === 'function') {
    for (let b = 0; b < 6; b++) {
      const dove = window.createFlyingBirdMesh('#ffffff', '#f1f5f9', 0.92);
      worldGroup.add(dove);
      window.miracleSkyBirds.push({
        mesh: dove,
        cx: 0,
        cz: -8,
        radX: 16 + (b % 3) * 6,
        radZ: 14 + (b % 2) * 5,
        baseY: summitPadY + 11 + (b % 3) * 3,
        angle: (b / 6) * Math.PI * 2,
        speed: 0.25 * (b % 2 === 0 ? 1 : -1),
        bobAmp: 0.8,
        flapSpeed: 9.0,
        phase: b * 1.1
      });
    }
  }

  const ringY = getMiracleGroundHeight(0, -5.0, 4);
  const ringTopY = Math.max(ringY, summitPadTopY) + 0.06;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.8, 2.5, 28),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, ringTopY, -5.0);
  ring.renderOrder = 2;
  worldGroup.add(ring);

  const canEarnNewClassCert = Boolean(
    isPostAscension &&
    typeof canShowCertificateForCurrentRun === 'function' &&
    canShowCertificateForCurrentRun() &&
    (typeof certShownInCurrentRun === 'undefined' || !certShownInCurrentRun)
  );
  const ascLbl = createWorldLabel(
    isPostAscension
      ? (canEarnNewClassCert
        ? '🏅 감람산 승천의 자리 (다가가면 새 반 완주 인증서를 받아요!)'
        : '☁️ 예수님 승천의 자리 (다가가면 이동 메뉴가 열려요!)')
      : '👑 감람산 승천 언덕 (예수님께 다가가 승천하는 모습 보기!)'
  );
  ascLbl.style.opacity = '0';

  const spotObj = {
    type: 'mount_olives_ascension',
    pos: new THREE.Vector3(0, ringTopY + 0.75, -5.0),
    jesusPos: isPostAscension ? null : new THREE.Vector3(0, jesusBaseY + 0.8, -8.5),
    spotRing: ring,
    label: ascLbl,
    triggered: false
  };

  miracleAscensionState = {
    active: false,
    timer: 0,
    baseY: jesusBaseY,
    summitPadY,
    jesusCloudGroup,
    jesusMesh,
    angelL,
    angelR,
    disciples: ascensionDisciples,
    footCloudGroup,
    footCloudPuffs,
    surroundingClouds,
    angelsStarted: false,
    camLookCurrent: new THREE.Vector3(0, jesusBaseY + 1.4, -8.5),
    spotObj,
    modalShown: isPostAscension
  };

  const startY = getMiracleGroundHeight(0, 9.0, 4);
  playerPos.set(0, startY, 9.0);
  lastGroundedY = startY;
  playerFacing = Math.PI;
  cameraYaw = 0;
  cameraTargetYaw = 0;
  rebuildPlayerAppearance();
  snapCameraToPlayer();
  // 엔딩 세상에서도 좌측 HUD([나의 복음서 수첩] & [오픈월드로 돌아가기])를 즉시 표시!
  updateMiracleNotebookHudBadge();

  setTimeout(() => {
    const certBtn = document.getElementById('cert-open-btn');
    if (certBtn) certBtn.classList.add('hidden');
  }, 0);
}

function triggerMiracleAscensionSequence() {
  if (miracleAscensionState.active) return;
  const sp = miracleAscensionState.spotObj;
  // 이미 승천을 본 뒤 다시 승천 장소로 온 경우 → 미발급 반 인증서 우선 발급, 이미 있으면 이동 메뉴 출력!
  if (miracleAscensionState.modalShown || (typeof miracleAscensionSeen !== 'undefined' && miracleAscensionSeen)) {
    if (typeof miracleCollectedIds !== 'undefined' && !miracleCollectedIds.has('wd_matt2820') && typeof unlockMiracleNotebookEntry === 'function') {
      unlockMiracleNotebookEntry('wd_matt2820', false);
    }
    if (
      typeof canShowCertificateForCurrentRun === 'function' &&
      canShowCertificateForCurrentRun() &&
      (typeof certShownInCurrentRun === 'undefined' || !certShownInCurrentRun) &&
      typeof showEndingCertificate === 'function'
    ) {
      showEndingCertificate();
      if (sp && sp.label) sp.label.innerHTML = '☁️ 예수님 승천의 자리 (다가가면 이동 메뉴가 열려요!)';
    } else if (typeof showEndingWorldMapChoiceModal === 'function') {
      showEndingWorldMapChoiceModal();
    } else if (typeof showEndingCertificate === 'function') {
      showEndingCertificate();
    }
    return;
  }

  if (typeof window !== 'undefined' && window.globalCameraViewMode === 'fps') {
    if (typeof window.setGlobalCameraViewMode === 'function') {
      window.setGlobalCameraViewMode('default');
    } else {
      window.globalCameraViewMode = 'default';
      if (typeof window.setPlayerMeshVisibilityForCamera === 'function') {
        window.setPlayerMeshVisibilityForCamera(false);
      }
    }
  } else if (typeof window !== 'undefined' && typeof window.setPlayerMeshVisibilityForCamera === 'function') {
    window.setPlayerMeshVisibilityForCamera(false);
  }
  miracleAscensionState.active = true;
  if (typeof window.preloadEp4Video === 'function') window.preloadEp4Video('ending');
  miracleAscensionState.timer = 0;
  miracleAscensionState.angelsStarted = false;
  miracleAscensionState.camLookCurrent = new THREE.Vector3(0, miracleAscensionState.baseY + 1.3, -8.5);
  playerFacing = Math.atan2(0 - playerPos.x, -8.5 - playerPos.z);
  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
  if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();
  if (sp && sp.label) sp.label.style.opacity = '0';
  if (sp && sp.spotRing) sp.spotRing.visible = false;
  unlockMiracleNotebookEntry('wd_matt2820', true);
  playSfx('clear');
  showToast('☁️ 예수님께서 홀로 하늘로 올라가시며 가로로 넓은 구름이 예수님과 온 하늘을 덮어갑니다...');
}

function updateMiracleEndingFrame(dt, now) {
  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(dt, now);
  }
  if (Array.isArray(window.miracleSkyBirds) && window.miracleSkyBirds.length > 0) {
    const tSec = now * 0.001;
    window.miracleSkyBirds.forEach(b => {
      if (!b || !b.mesh) return;
      b.angle += dt * b.speed;
      const nx = b.cx + Math.cos(b.angle) * b.radX;
      const nz = b.cz + Math.sin(b.angle) * b.radZ;
      const ny = b.baseY + Math.sin(b.angle * 2 + b.phase) * b.bobAmp;
      const vx = -Math.sin(b.angle) * b.radX * b.speed;
      const vz =  Math.cos(b.angle) * b.radZ * b.speed;
      b.mesh.position.set(nx, ny, nz);
      b.mesh.rotation.y = Math.atan2(vx, vz);
      const flap = Math.sin(tSec * b.flapSpeed + b.phase) * 0.52;
      if (b.mesh.userData && b.mesh.userData.wingL) {
        b.mesh.userData.wingL.rotation.z = flap;
        b.mesh.userData.wingR.rotation.z = -flap;
      }
    });
  }
  const st = miracleAscensionState;
  const sp = st.spotObj;

  if (!st.active) {
    if (sp) {
      const tdRing = Math.hypot(playerPos.x - sp.pos.x, playerPos.z - sp.pos.z);
      const tdJesus = sp.jesusPos
        ? Math.hypot(playerPos.x - sp.jesusPos.x, playerPos.z - sp.jesusPos.z)
        : 999;
      const td = Math.min(tdRing, tdJesus);
      updateWorldLabelPos(sp.label, sp.pos, td < 12.5);
      if (guideArrowGroup && guideArrowGroup.visible) {
        const baseFacing = (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing;
        guideArrowGroup.rotation.y = Math.atan2(sp.pos.x - playerPos.x, sp.pos.z - playerPos.z) - baseFacing;
      }
      if ((tdRing < 3.1 || tdJesus < 4.4) && !sp.triggered) {
        sp.triggered = true;
        triggerMiracleAscensionSequence();
      } else if (td > 5.0 && (st.modalShown || (typeof miracleAscensionSeen !== 'undefined' && miracleAscensionSeen))) {
        sp.triggered = false;
      }
    }
    return;
  }

  st.timer += dt;
  const t = st.timer;
  const padY = (typeof st.summitPadY === 'number') ? st.summitPadY : 2.0;

  // 제자들은 제자리에 가만히 서서 고개만 서서히 들어 하늘을 우러러봄!
  if (Array.isArray(st.disciples)) {
    const gazeT = Math.min(1, t / 4.2);
    const gazeSmooth = gazeT * gazeT * (3 - 2 * gazeT);
    const headTilt = -0.56 * gazeSmooth;
    st.disciples.forEach(d => {
      if (!d || !d.mesh) return;
      d.mesh.position.y = d.baseY;
      if (d.mesh.userData && d.mesh.userData.head) {
        d.mesh.userData.head.rotation.x = headTilt;
      }
    });
  }

  // [주변 하늘 구름 덮임 연출] 예수님이 높이 올라갈수록 주변 하늘의 가로로 긴 구름 띠들도 함께 몰려들어 하늘을 포근히 덮음!
  if (Array.isArray(st.surroundingClouds) && st.surroundingClouds.length > 0) {
    st.surroundingClouds.forEach(sc => {
      const localT = Math.max(0, Math.min(1, (t - sc.spec.delay) / 2.8));
      if (localT <= 0.001) {
        sc.group.visible = false;
        return;
      }
      sc.group.visible = true;
      const sm = localT * localT * (3 - 2 * localT);
      const afterAngelsFade = (t >= 6.4) ? Math.max(0.60, 1.0 - (t - 6.4) * 0.09) : 1.0;
      const spreadX = 0.65 + sm * 0.72;
      const spreadY = 0.60 + sm * 0.48;
      sc.group.scale.set(spreadX, spreadY, 0.75 + sm * 0.45);
      sc.group.position.set(
        sc.spec.bx + sc.spec.dx * sm + Math.sin(t * 0.6 + sc.phase) * 0.45,
        sc.spec.by + sc.spec.dy * sm,
        sc.spec.bz + Math.cos(t * 0.5 + sc.phase) * 0.35
      );
      const op = Math.min(0.94, sm * 0.94 * afterAngelsFade);
      sc.mat.opacity = op;
      sc.mat.transparent = true;
    });
  }

  // [1단계: 0.0초 ~ 6.4초] 예수님 혼자 승천 + 가로로 길게 펼쳐진 구름이 반투명 -> 불투명으로 변하며 예수님을 완전히 덮고 하늘로 사라짐!
  if (st.jesusCloudGroup && t < 6.8) {
    const riseSpeed = t < 1.6
      ? THREE.MathUtils.lerp(0.72, 1.85, t / 1.6)
      : THREE.MathUtils.lerp(1.85, 3.10, Math.min(1, (t - 1.6) / 4.2));
    st.jesusCloudGroup.position.y += dt * riseSpeed;

    // 예수님 축복하는 두 팔 올림 모션
    if (st.jesusMesh && st.jesusMesh.userData) {
      const ju = st.jesusMesh.userData;
      const armT = Math.min(1, t / 1.5);
      if (ju.lArm && ju.rArm) {
        ju.lArm.rotation.x = THREE.MathUtils.lerp(0, -1.35, armT);
        ju.rArm.rotation.x = THREE.MathUtils.lerp(0, -1.35, armT);
        ju.lArm.rotation.z = THREE.MathUtils.lerp(0,  0.46, armT);
        ju.rArm.rotation.z = THREE.MathUtils.lerp(0, -0.46, armT);
      }
      // 구름이 불투명하게 완전히 덮은 뒤(t >= 5.45초) 예수님은 구름 너머 하늘로 사라짐
      if (t >= 5.45) {
        st.jesusMesh.visible = false;
      }
    }

    // 발밑 구름이 가로로 길게 펼쳐지며 반투명(0 -> 0.5)에서 완전히 불투명(1.0)으로 바뀌어 예수님을 덮음
    if (st.footCloudGroup && Array.isArray(st.footCloudPuffs)) {
      if (t >= 0.65) {
        st.footCloudGroup.visible = true;
        // 가로로 긴 실루엣이 잘 유지되도록 회전 대신 완만한 좌우 숨결 흔들림 & 수평 확장 적용
        const globalOpaque = Math.max(0, Math.min(1, (t - 0.65) / 3.9));
        const horizStretch = 1.0 + globalOpaque * 0.42;
        st.footCloudGroup.rotation.y = Math.sin(t * 0.35) * 0.08;
        st.footCloudPuffs.forEach(item => {
          const localT = Math.max(0, Math.min(1, (t - item.spec.delay) / 1.65));
          const smooth = localT * localT * (3 - 2 * localT);
          const sc = Math.max(0.01, smooth * (1.0 + globalOpaque * 0.24));
          item.mesh.scale.set(item.spec.sx * sc * horizStretch, item.spec.sy * sc, item.spec.sz * sc);
          item.mesh.position.x = item.spec.x * (0.85 + 0.35 * globalOpaque);
          item.mesh.position.y = item.spec.y + (item.spec.riseY || 0.25) * globalOpaque + Math.sin(t * 1.6 + item.phase) * 0.06 * smooth;
          // 반투명에서 서서히 완전 불투명(1.0)으로 전환!
          const opacityVal = Math.min(1.0, smooth * (0.35 + 0.65 * globalOpaque));
          item.mat.opacity = opacityVal;
          const nowOpaque = opacityVal >= 0.96;
          if (item.mat.transparent === nowOpaque) {
            item.mat.transparent = !nowOpaque;
            item.mat.depthWrite = nowOpaque;
            item.mat.needsUpdate = true;
          }
        });
      } else {
        st.footCloudGroup.visible = false;
      }
    }

    // 로우앵글 카메라: 올라가시는 예수님과 가로로 넓게 덮어가는 구름을 올려다봄
    if (t < 6.4) {
      const lowCamProgress = Math.min(1, t / 5.6);
      const camLowY = padY + THREE.MathUtils.lerp(1.25, 1.05, lowCamProgress);
      const camLowZ = THREE.MathUtils.lerp(-0.2, 3.0, lowCamProgress);
      const camLowX = Math.sin(lowCamProgress * 0.75) * 1.55;
      camera.position.lerp(new THREE.Vector3(camLowX, camLowY, camLowZ), Math.min(1, dt * 3.2));

      const desiredLook = new THREE.Vector3(0, st.jesusCloudGroup.position.y + 1.25, -8.5);
      if (!st.camLookCurrent) st.camLookCurrent = desiredLook.clone();
      st.camLookCurrent.lerp(desiredLook, Math.min(1, dt * 4.8));
      camera.lookAt(st.camLookCurrent);
    }
  }

  // [2단계: 6.4초 ~ 10.2초] 예수님이 구름 너머로 사라지신 뒤 두 천사가 하늘에서 제자들 앞으로 내려옴!
  if (t >= 6.4) {
    if (!st.angelsStarted) {
      st.angelsStarted = true;
      if (st.jesusCloudGroup) st.jesusCloudGroup.visible = false;
      if (st.angelL) st.angelL.visible = true;
      if (st.angelR) st.angelR.visible = true;
      playSfx('dove');
      showToast('✨ 흰 옷을 입은 두 천사가 하늘에서 제자들 곁으로 내려옵니다...');
    }

    const descT = Math.max(0, Math.min(1, (t - 6.4) / 2.6));
    const descEase = 1 - Math.pow(1 - descT, 3);
    const angelY = THREE.MathUtils.lerp(padY + 19.5, padY + 0.30, descEase);

    if (st.angelL) {
      st.angelL.position.set(-2.9, angelY, -7.6);
      st.angelL.lookAt(0, angelY, 4.0);
      const au = st.angelL.userData;
      if (au && au.lArm && au.rArm) {
        const hover = (1 - descEase) * 0.45;
        au.lArm.rotation.z = 0.25 + hover + Math.sin(t * 3.0) * 0.08;
        au.rArm.rotation.z = -0.25 - hover * 0.5;
      }
    }
    if (st.angelR) {
      st.angelR.position.set(2.9, angelY, -7.6);
      st.angelR.lookAt(0, angelY, 4.0);
      const au = st.angelR.userData;
      if (au && au.lArm && au.rArm) {
        const hover = (1 - descEase) * 0.45;
        au.lArm.rotation.z = 0.25 + hover * 0.5;
        au.rArm.rotation.z = -0.25 - hover - Math.sin(t * 3.0) * 0.08;
      }
    }

    // 카메라가 하늘에서 서서히 내려와 두 천사와 제자들을 함께 비춤
    const angelCamPos = new THREE.Vector3(0.0, padY + 2.35, 3.2);
    camera.position.lerp(angelCamPos, Math.min(1, dt * 3.0));
    const angelLookTarget = new THREE.Vector3(0, angelY + 1.45, -7.6);
    if (!st.camLookCurrent) st.camLookCurrent = angelLookTarget.clone();
    st.camLookCurrent.lerp(angelLookTarget, Math.min(1, dt * 4.2));
    camera.lookAt(st.camLookCurrent);
  }

  // [3단계: 10.2초] 현재 상태에서 암전 → 두 천사의 말씀 출력 → 엔딩 영상(2회차부터 건너뛰기) → 오픈월드 복귀 & 인증서!
  if (t >= 10.2 && !st.modalShown) {
    st.modalShown = true;
    const wasCompletedBeforeAscension = Boolean(
      (typeof window.getEp4EndingVideoWatchCount === 'function' && window.getEp4EndingVideoWatchCount() >= 1) ||
      (typeof miracleAscensionSeen !== 'undefined' && miracleAscensionSeen) ||
      (typeof playerProgressData !== 'undefined' && playerProgressData.miracle && (playerProgressData.miracle.completed || playerProgressData.miracle.certIssued))
    );
    // 승천 완료 상태 기록 & 저장 → 이후 오픈월드 감람산 언덕 & 엔딩 세상 모두 승천 이후 상태 반영!
    miracleAscensionSeen = true;
    miracleMainStagesCleared[1] = true;
    miracleMainStagesCleared[2] = true;
    miracleMainStagesCleared[3] = true;
    miracleMainStagesCleared[4] = true;
    miracleIsPostResurrection = true;
    if (typeof saveMiracleNotebookProgress === 'function') saveMiracleNotebookProgress();
    if (typeof recordPlayerStageClear === 'function') recordPlayerStageClear('miracle', 4, { markCompleted: true, issueCert: false });

    const angelPromiseLine = '하늘로 올라가신 예수님께서는 여러분이 본 그대로 다시 오실것입니다.';
    const bf = document.getElementById('black-fade');
    let transitioned = false;
    let minExposureDone = false;
    let ttsFinished = false;
    const MIN_EXPOSURE_MS = 9500;
    const POST_TTS_BUFFER_MS = 1100;
    const MAX_WAIT_MS = 18500;

    const clearEndingTimers = () => {
      if (st._endMinTimer) { clearTimeout(st._endMinTimer); st._endMinTimer = null; }
      if (st._endPostTtsTimer) { clearTimeout(st._endPostTtsTimer); st._endPostTtsTimer = null; }
      if (st._endMaxTimer) { clearTimeout(st._endMaxTimer); st._endMaxTimer = null; }
      if (st._endPollTimer) { clearInterval(st._endPollTimer); st._endPollTimer = null; }
    };
    clearEndingTimers();

    const finishAscensionBlackout = () => {
      if (transitioned) return;
      transitioned = true;
      clearEndingTimers();
      if (bf) bf.style.opacity = '0';
      if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
      st.active = false;
      if (st.spotObj) st.spotObj.jesusPos = null;
      if (st.jesusCloudGroup) st.jesusCloudGroup.visible = false;
      if (st.angelL) st.angelL.visible = false;
      if (st.angelR) st.angelR.visible = false;

      const afterEndingVideo = () => {
        if (typeof window.markEp4EndingCompletedForLogo === 'function') {
          window.markEp4EndingCompletedForLogo(typeof explorerName !== 'undefined' ? explorerName : '');
        }
        if (typeof returnToMiracleOpenWorld === 'function') {
          returnToMiracleOpenWorld();
        }
        if (typeof setInGameHudControlsVisible === 'function') {
          setInGameHudControlsVisible(true);
        }
        window.__ep4ShowNewMeetingAfterCert = true;
        if (typeof showEndingCertificate === 'function') {
          showEndingCertificate({ forceShow: true });
        }
      };

      if (typeof window.playEp4EndingVideoThen === 'function') {
        window.playEp4EndingVideoThen(afterEndingVideo, { canSkip: wasCompletedBeforeAscension });
      } else {
        afterEndingVideo();
      }
    };

    const tryCompleteBlackout = () => {
      if (transitioned) return;
      if (minExposureDone && ttsFinished) {
        finishAscensionBlackout();
      }
    };

    const markTtsDoneWithBuffer = () => {
      if (ttsFinished || transitioned) return;
      if (st._endPostTtsTimer) clearTimeout(st._endPostTtsTimer);
      st._endPostTtsTimer = setTimeout(() => {
        ttsFinished = true;
        tryCompleteBlackout();
      }, POST_TTS_BUFFER_MS);
    };

    const isEndingAudioPlaying = () => {
      const aud = window.__activeEndingAudio;
      const mp3Playing = Boolean(aud && !aud.paused && !aud.ended);
      const ttsPlaying = ('speechSynthesis' in window) && window.speechSynthesis && Boolean(window.speechSynthesis.speaking);
      return mp3Playing || ttsPlaying;
    };

    // 어떤 오디오/렌더 예외가 발생하더라도 안전 전환되도록 타이머 안전장치를 먼저 등록
    st._endMinTimer = setTimeout(() => {
      minExposureDone = true;
      if (!isEndingAudioPlaying() && !ttsFinished && !st._endPostTtsTimer) {
        markTtsDoneWithBuffer();
      } else {
        tryCompleteBlackout();
      }
    }, MIN_EXPOSURE_MS);

    st._endPollTimer = setInterval(() => {
      if (transitioned || !minExposureDone) return;
      if (!isEndingAudioPlaying() && !ttsFinished && !st._endPostTtsTimer) {
        markTtsDoneWithBuffer();
      }
    }, 450);

    st._endMaxTimer = setTimeout(() => {
      finishAscensionBlackout();
    }, MAX_WAIT_MS);

    if (bf) {
      const bfIcon = document.getElementById('black-fade-icon');
      const bfTitle = document.getElementById('black-fade-title');
      const bfSub = document.getElementById('black-fade-sub');
      if (bfIcon) bfIcon.textContent = '☁️';
      if (bfTitle) bfTitle.textContent = `"${angelPromiseLine}"`;
      if (bfSub) bfSub.textContent = '사도행전 1장 11절';
      bf.style.opacity = '1';

      try {
        if (typeof window.playEp4Voice === 'function') {
          window.playEp4Voice('assets/voice/voice_ending.mp3', angelPromiseLine, {
            slot: '__activeEndingAudio',
            onEnd: () => { markTtsDoneWithBuffer(); }
          });
        } else {
          const actsAudio = new Audio('assets/voice/voice_ending.mp3');
          actsAudio.volume = window.EP4_VOICE_VOLUME ?? 0.75;
          window.__activeEndingAudio = actsAudio;
          const fallbackToTts = () => {
            if (window.__activeEndingAudio === actsAudio) window.__activeEndingAudio = null;
            if (typeof speakText === 'function') {
              speakText(angelPromiseLine, { onEnd: () => { markTtsDoneWithBuffer(); } });
            } else {
              markTtsDoneWithBuffer();
            }
          };
          actsAudio.onended = () => {
            if (window.__activeEndingAudio === actsAudio) window.__activeEndingAudio = null;
            markTtsDoneWithBuffer();
          };
          actsAudio.onerror = fallbackToTts;
          const p = actsAudio.play();
          if (p && typeof p.catch === 'function') {
            p.catch(fallbackToTts);
          }
        }
      } catch (e) {
        markTtsDoneWithBuffer();
      }
    } else {
      ttsFinished = true;
    }
  }
}

// -------------------------------------------------------------------------
// 7. 에피소드 4 플러그인 등록 (REGISTER_EPISODE) - 시작부터 끝(});)까지 완전한 블록
// (잠금 여부는 core.js의 EPISODE_MASTER_ADMIN_LOCK.miracle에서 일괄 제어)
// -------------------------------------------------------------------------

if (typeof window.playMiracleOpenWorldOgg !== 'function') {
  let _fallbackOgg = null;
  window.playMiracleOpenWorldOgg = function () {
    if (miracleSubMode !== 'openworld') return;
    if (!_fallbackOgg) {
      const fallbackSrc = (typeof window.pickOptimalBgmSources === 'function')
        ? window.pickOptimalBgmSources('assets/music/miracle01')[0]
        : 'assets/music/miracle01.ogg';
      _fallbackOgg = new Audio(fallbackSrc);
      _fallbackOgg.loop = true;
      _fallbackOgg.volume = 0.6;
    }
    if (_fallbackOgg.paused) {
      _fallbackOgg.play().catch(() => {});
    }
  };
  window.stopMiracleOpenWorldOgg = function (reset = false) {
    if (_fallbackOgg && !_fallbackOgg.paused) _fallbackOgg.pause();
    if (_fallbackOgg && reset) _fallbackOgg.currentTime = 0;
  };
}

function setEp4PlayerScaledPose(scaleYMult = 1.0, scaleXZMult = 1.0) {
  if (typeof playerGroup === 'undefined' || !playerGroup || !playerGroup.scale) return;
  const bs = (playerGroup.userData && playerGroup.userData.baseScale)
    || (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.baseScale);
  const bx = bs ? bs.x : 1;
  const by = bs ? bs.y : 1;
  const bz = bs ? bs.z : 1;
  playerGroup.scale.set(bx * scaleXZMult, by * scaleYMult, bz * scaleXZMult);
}

function clearMiracleStageTimersAndFades() {
  if (_s1BeachTransTimer) { clearTimeout(_s1BeachTransTimer); _s1BeachTransTimer = null; }
  if (_s1BeachFadeTimer) { clearTimeout(_s1BeachFadeTimer); _s1BeachFadeTimer = null; }
  if (_s1WhiteOutFadeTimer) { clearTimeout(_s1WhiteOutFadeTimer); _s1WhiteOutFadeTimer = null; }
  if (typeof miracleActiveMiniState !== 'undefined' && miracleActiveMiniState) {
    if (miracleActiveMiniState._beachTransitionTimer) { clearTimeout(miracleActiveMiniState._beachTransitionTimer); miracleActiveMiniState._beachTransitionTimer = null; }
    if (miracleActiveMiniState._beachFadeTimer) { clearTimeout(miracleActiveMiniState._beachFadeTimer); miracleActiveMiniState._beachFadeTimer = null; }
    if (miracleActiveMiniState._whiteOutFadeTimer) { clearTimeout(miracleActiveMiniState._whiteOutFadeTimer); miracleActiveMiniState._whiteOutFadeTimer = null; }
    if (miracleActiveMiniState._narrationAutoTimer) { clearTimeout(miracleActiveMiniState._narrationAutoTimer); miracleActiveMiniState._narrationAutoTimer = null; }
    if (miracleActiveMiniState._s2Timer) { clearTimeout(miracleActiveMiniState._s2Timer); miracleActiveMiniState._s2Timer = null; }
    if (miracleActiveMiniState._s2AutoTimer) { clearTimeout(miracleActiveMiniState._s2AutoTimer); miracleActiveMiniState._s2AutoTimer = null; }
    miracleActiveMiniState._narrationToken = (miracleActiveMiniState._narrationToken || 0) + 1;
    miracleActiveMiniState._beachTransitioning = false;
  }
  if (typeof miracleAscensionState !== 'undefined' && miracleAscensionState) {
    miracleAscensionState.active = false;
    if (miracleAscensionState._endMinTimer) { clearTimeout(miracleAscensionState._endMinTimer); miracleAscensionState._endMinTimer = null; }
    if (miracleAscensionState._endPostTtsTimer) { clearTimeout(miracleAscensionState._endPostTtsTimer); miracleAscensionState._endPostTtsTimer = null; }
    if (miracleAscensionState._endMaxTimer) { clearTimeout(miracleAscensionState._endMaxTimer); miracleAscensionState._endMaxTimer = null; }
    if (miracleAscensionState._endPollTimer) { clearInterval(miracleAscensionState._endPollTimer); miracleAscensionState._endPollTimer = null; }
  }
  const wf = document.getElementById('white-fade');
  const bf = document.getElementById('black-fade');
  if (wf) wf.style.opacity = '0';
  if (bf) bf.style.opacity = '0';
}

REGISTER_EPISODE('miracle', {
  locked: false,
  avatarIcon: '🕊️',
  scripture: MIRACLE_SCRIPTURE,
  certMeta: {
    badge: '🕊️ 에피소드 4 : 예수님의 기적과 부활·재림 언약 완주!',
    title: '갈릴리에서 감람산까지, 다시 오실 예수님을 기다려요!',
    verse: '"하늘로 올려지신 이 예수는 하늘로 가심을 본 그대로 오시리라" (사도행전 1:11)',
    mission: '갈릴리 바다·오병이어·십자가의 길·빈 무덤 부활 및 복음서 오픈월드 완주',
    prefix: 'JES-'
  },
  getBaseGroundHeight: function (x, z, st) {
    return window.getMiracleGroundHeight(x, z, st);
  },
  scheduleBgmBeat: function (ctx, step, st, mode, playing, timeRem, toFreq) {
    if (miracleSubMode === 'openworld') {
      const menuActive = (typeof isMenuBgmActive !== 'undefined' && isMenuBgmActive);
      if (!playing || menuActive) {
        if (typeof window.stopMiracleOpenWorldOgg === 'function') window.stopMiracleOpenWorldOgg(false);
      } else if (typeof window.playMiracleOpenWorldOgg === 'function') {
        window.playMiracleOpenWorldOgg();
      }
      return 2500;
    }
    if (typeof window.stopMiracleOpenWorldOgg === 'function') {
      window.stopMiracleOpenWorldOgg(false);
    }
    return scheduleMiracleBgmBeat(ctx, step, st, mode, playing, timeRem, toFreq);
  },
  createHeroMesh: function () {
    return createMiracleHeroMesh();
  },
  onCloseScreen: function () {
    if (typeof stopMiracleStage2Voice === 'function') stopMiracleStage2Voice();
    else stopMiracleStage1TTS();
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    if (typeof window.stopMiracleOpenWorldOgg === 'function') window.stopMiracleOpenWorldOgg(true);
    if (typeof window.clearEp4PreloadedVideos === 'function') window.clearEp4PreloadedVideos();
    clearMiracleStageTimersAndFades();
    if (typeof MiracleGuideUI !== 'undefined' && MiracleGuideUI) MiracleGuideUI.suppressedDuringIntro = false;
    window.__ep4PlayerTwoHandCarry = false;
    if (typeof clearStage2LunchFromPlayerHands === 'function') clearStage2LunchFromPlayerHands();
    hideAllMiracleCustomUI();
    const s2UiClose = document.getElementById('miracle-s2-ui');
    if (s2UiClose) s2UiClose.classList.add('hidden');
    if (typeof window.restoreCoreDirLightDefaults === 'function') window.restoreCoreDirLightDefaults();
    miracleSubMode = 'openworld';
    miracleActiveMiniState = {};
    miracleActiveMinigameId = null;
    if (typeof miracleActiveFieldEvent !== 'undefined') miracleActiveFieldEvent = null;
    miracleStageCutscene.active = false;
    _isEnteringMiracleStage = false;
  },
  clearState: function () {
    if (typeof stopMiracleStage2Voice === 'function') stopMiracleStage2Voice();
    else stopMiracleStage1TTS();
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    if (typeof window.stopMiracleOpenWorldOgg === 'function') window.stopMiracleOpenWorldOgg(true);
    clearMiracleStageTimersAndFades();
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle' && typeof MiracleGuideUI !== 'undefined' && MiracleGuideUI) {
      MiracleGuideUI.suppressedDuringIntro = false;
    }
    hideAllMiracleCustomUI();
    const s2UiClear = document.getElementById('miracle-s2-ui');
    if (s2UiClear) s2UiClear.classList.add('hidden');
    window.__ep4PlayerTwoHandCarry = false;
    if (typeof clearStage2LunchFromPlayerHands === 'function') clearStage2LunchFromPlayerHands();
    clearMiracleFieldEventObjects();
    miracleSubMode = 'openworld';
    miracleActiveMiniState = {};
    miracleActiveMinigameId = null;
    miracleStageSpots = [];
    miracleEventSpots = [];
    miracleRumorNpcs = [];
    miracleAmbientProps = [];
    miracleStageObjects = [];
    window.miracleSkyBirds = [];
    window.miracleBuildingBounds = [];
    window.miracleRooftopSpawnSpots = [];
    window.miracleGrowingFields = [];
    window.miracleMustardShrubs = [];
    window.miracleWorldTreePositions = [];
    window.miracleZacchaeusGroveTrees = [];
    miracleStageCutscene.active = false;
    _isEnteringMiracleStage = false;
    window.__ep4SkipArmAnimThisFrame = false;
    window.__ep4SkipLegAnimThisFrame = false;
    window.__ep4SkipBodyScaleThisFrame = false;
    window.__ep4SkipFullPoseAnimThisFrame = false;
    if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.rotation.x = 0;
      setEp4PlayerScaledPose(1, 1);
    }
    if (typeof miracleSunSystem !== 'undefined') {
      miracleSunSystem.sunVisualGroup = null;
      miracleSunSystem.cullEntries = [];
      miracleSunSystem.cullBuilt = false;
    }
  },
  getPlayerMoveSpeed: function (st, baseSpeed) {
    // [선한 사마리아인] 다친 이웃 부축 보행 시 조이스틱/키 밀고 놓는 페이스에 따른 동적 보행 속도
    if (typeof miracleActiveFieldEvent !== 'undefined' && miracleActiveFieldEvent &&
        miracleActiveFieldEvent.type === 'samaritan_care' && miracleActiveFieldEvent.samaritanState) {
      const ss = miracleActiveFieldEvent.samaritanState;
      if (ss.phase === 'escort_to_inn') {
        if ((ss.escortRestTimer || 0) > 0) return 0;
        return Number.isFinite(ss.escortCurrentSpeed) ? ss.escortCurrentSpeed : 2.9;
      }
    }
    // 스테이지 3: 십자가를 대신 짊어진 상태에서는 무거운 십자가 보행 속도(MIRACLE_STAGE3_CROSS_WALK_SPEED)로 제한!
    if (miracleSubMode === 'main3_cross' && miracleActiveMiniState && miracleActiveMiniState.phase === 'carry') {
      return MIRACLE_STAGE3_CROSS_WALK_SPEED;
    }
    return baseSpeed;
  },
  getInitialTime: function (st) {
    return st === 1 ? 52.0 : (st === 2 ? 54.0 : 48.0);
  },
  buildStage: function (st) {
    rebuildPlayerAppearance();
    if (st === 1) {
      buildMiracleOpenWorld(false);
    } else if (st === 2) {
      buildMiracleMainStage2Loaves();
    } else if (st === 3) {
      buildMiracleMainStage3Cross();
    }
  },
  buildEndingWorld: function () {
    buildMiracleEndingWorld();
  },
  endingToast: '☁️ 감람산 정상에서 제자들과 함께 예수님의 승천과 다시 오실 재림의 약속을 확인하세요!',
  updateHUD: function (st, badge, countIcon, countText, missionText) {
    updateMiracleNotebookHudBadge();
    const timerBox = document.getElementById('hud-timer-box');
    if (timerBox) { timerBox.classList.add('hidden'); timerBox.classList.remove('flex'); }
    if (miracleSubMode === 'openworld') {
      const clearedCnt = Object.values(miracleMainStagesCleared).filter(Boolean).length;
      const nextSt = (typeof getNextActiveMainStageNumber === 'function') ? getNextActiveMainStageNumber() : 1;
      badge.textContent = miracleIsPostResurrection ? '복음서 오픈월드 (부활 후)' : '복음서 오픈월드';
      countIcon.textContent = '📖';
      countText.textContent = `주요사건 ${clearedCnt}/4`;
      if (currentMode === 'timeattack') {
        missionText.textContent = '이곳은 자유롭게 탐험하는 오픈월드입니다! 제한 시간 없이 예수님의 발자취를 마음껏 둘러보세요.';
      } else {
        missionText.textContent = miracleIsPostResurrection
          ? '부활하신 예수님의 증언(엠마오·도마·바닷가 아침식사)을 체험하고 빛기둥이 비추는 감람산 정상으로 오르세요!'
          : `빛기둥이 비추는 [메인 스테이지 ${nextSt}]을(를) 순서대로 진행하고, 반짝이는 빛의 원이 있는 비유·사건을 체험하세요!`;
      }
    } else if (miracleSubMode === 'main1_galilee') {
      const ms = miracleActiveMiniState || {};
      badge.textContent = '깊은 곳으로! · 스테이지 1';
      const ph = ms.phase || 'intro_jesus';
      if (ph === 'intro_jesus' || ph === 'intro_peter') {
        countIcon.textContent = '✨';
        countText.textContent = '제자 부르심';
        missionText.textContent = '예수님과 베드로의 대화를 듣고 깊은 바다로 출항할 준비를 하세요!';
      } else if (ph === 'sail_to_deep') {
        countIcon.textContent = '⛵';
        countText.textContent = '깊은 바다 항해';
        missionText.textContent = '조이스틱·방향키로 어선의 노를 저어 먼 깊은 바다 목적지까지 이동하세요!';
      } else if (ph === 'cast_net') {
        countIcon.textContent = '🎣';
        countText.textContent = '그물 던지기';
        missionText.textContent = '깊은 바다 물고기 떼를 향해 초록 구간에서 손을 떼어 그물을 던지세요!';
      } else if (ph === 'fish_gathering') {
        countIcon.textContent = '🐟';
        countText.textContent = '만선 조짐!';
        missionText.textContent = '수많은 물고기가 그물 속으로 끝없이 몰려들고 있어요!';
      } else if (ph === 'hold_net_tap') {
        countIcon.textContent = '✊';
        countText.textContent = `그물 유지 ${Math.min(100, Math.round((ms.holdSustainProgress || 0) * 100))}%`;
        missionText.textContent = '쉬지 말고 빠르게 연타해서 무거운 그물을 끝까지 붙잡고 있으세요!';
      } else if (ph === 'call_partners') {
        countIcon.textContent = '📣';
        countText.textContent = '야고보·요한 호출';
        missionText.textContent = '배가 뒤집힐 것 같아요! 야고보와 요한의 배가 도우러 다가오고 있어요!';
      } else if (ph === 'coop_haul_tap') {
        countIcon.textContent = '🕸️';
        countText.textContent = `협동 올리기 ${Math.min(100, Math.round((ms.coopProgress || 0) * 100))}%`;
        missionText.textContent = '야고보·요한의 배와 함께 연타로 거대한 그물을 힘껏 끌어올리세요!';
      } else if (ph === 'boats_full_celebration') {
        countIcon.textContent = '🎉';
        countText.textContent = '두 배 만선!';
        missionText.textContent = '두 배 모두 물고기가 가득 찼어요! 갈릴리 해변으로 돌아갑니다!';
      } else {
        countIcon.textContent = '🏖️';
        countText.textContent = '갈릴리 해변';
        missionText.textContent = '예수님의 부르심을 받고 배와 그물을 뒤로한 채 새로운 여정을 시작해요!';
      }
    } else if (miracleSubMode === 'main2_loaves') {
      const ms = miracleActiveMiniState || {};
      const ph2 = ms.phase || 'find_boy';
      badge.textContent = '오병이어 · 스테이지 2';
      countIcon.textContent = '🍞';
      if (ph2 === 'find_boy') {
        countText.textContent = '도시락 찾기';
        missionText.textContent = '많은 인파 속에서 보리떡 5개와 물고기 2마리 도시락을 가진 어린아이를 찾아보세요!';
      } else if (ph2 === 'bring_to_jesus') {
        countText.textContent = '예수님께 전달';
        missionText.textContent = '오병이어 도시락을 두 손으로 든 소년과 함께 언덕 위 예수님께 가세요!';
      } else if (ph2 === 'prayer_cutscene') {
        countText.textContent = '예수님의 축사 기도';
        missionText.textContent = '예수님께서 오병이어 도시락을 하늘로 높이 들고 감사 기도하고 계세요!';
      } else if (ph2 === 'group_eating_cutscene') {
        countText.textContent = '함께 나누는 잔치';
        missionText.textContent = '사람들이 푸른 잔디 위에 떼를 지어 앉아 떡과 물고기를 맛있게 나누어 먹고 있어요!';
      } else if (ph2 === 'complete_showcase') {
        countText.textContent = `광주리 ${ms.reqBaskets || 12}/${ms.reqBaskets || 12}`;
        missionText.textContent = '와아! 남은 조각 열두 광주리가 예수님 앞에 가득 쌓였어요!';
      } else {
        countText.textContent = `광주리 ${ms.basketsGathered || 0}/${ms.reqBaskets || 12}`;
        missionText.textContent = '모두가 배불리 먹었어요! 식사 그룹 옆에 남은 조각 12광주리를 모아 예수님 앞에 진열하세요!';
      }
    } else if (miracleSubMode === 'main3_cross') {
      const ms = miracleActiveMiniState;
      badge.textContent = '십자가의 길 · 스테이지 3';
      countIcon.textContent = '✝️';
      if (ms.phase === 'find_jesus') {
        countText.textContent = `단서 ${ms.cluesFound}/${ms.reqClues}`;
        missionText.textContent = '단서를 듣고 예수님이 정상에 도착하시기 전에 다가가 [내가 들기]를 선택하세요!';
      } else if (ms.phase === 'approach_jesus') {
        countText.textContent = '예수님께 다가가기';
        missionText.textContent = '예수님과 군인들이 잠시 멈춰 기다리고 있어요! 예수님 곁으로 가까이 다가가 십자가를 넘겨받으세요!';
      } else if (ms.phase === 'pickup_cross') {
        countText.textContent = '십자가 들어 올리는 중';
        missionText.textContent = '예수님의 무거운 십자가를 어깨에 들어 올리고 있어요!';
      } else if (ms.phase === 'raise_cross') {
        countText.textContent = '가운데 십자가 세우는 중';
        missionText.textContent = '골고다 언덕 가운데 빈 자리에 예수님의 십자가가 세워지고 있어요...';
      } else {
        countText.textContent = '십자가 동행 등반';
        missionText.textContent = '예수님과 함께 무거운 십자가를 등에 지고 골고다 언덕 정상까지 올라가세요!';
      }
    } else if (miracleSubMode === 'main4_tomb') {
      const ms = miracleActiveMiniState;
      badge.textContent = '빈 무덤 · 스테이지 4';
      countIcon.textContent = '🌅';
      countText.textContent = ms.phase === 'maze_clues' ? `단서 ${ms.cluesFound}/${ms.reqClues}` : '빈 무덤 발견';
      missionText.textContent = ms.phase === 'maze_clues'
        ? `새벽 마을 미로에서 사람들에게 단서 ${ms.reqClues}개를 찾아 동산 무덤 문을 여세요!`
        : '굴러간 돌문 앞 빛나는 천사에게 다가가 예수님의 부활 소식을 들으세요!';
    } else {
      badge.textContent = '감람산 승천 언덕';
      countIcon.textContent = '☁️';
      countText.textContent = '재림의 약속';
      missionText.textContent = '감람산 정상으로 나아가 예수님의 승천과 다시 오실 재림의 약속을 확인하세요!';
    }
  },
  proceedNextStage: function (st) {
    isPlaying = true;
    isTimeAttackActive = false;
    const timerBox = document.getElementById('hud-timer-box');
    if (timerBox) timerBox.classList.add('hidden');
    const s1Ui = document.getElementById('miracle-s1-ui');
    if (s1Ui) s1Ui.classList.add('hidden');
    const s2UiNext = document.getElementById('miracle-s2-ui');
    if (s2UiNext) s2UiNext.classList.add('hidden');
    window.__ep4PlayerTwoHandCarry = false;
    if (typeof clearStage2LunchFromPlayerHands === 'function') clearStage2LunchFromPlayerHands();
    const wf = document.getElementById('white-fade');
    if (wf) wf.style.opacity = '0';
    buildMiracleOpenWorld(true);
    if (typeof setInGameHudControlsVisible === 'function') {
      setInGameHudControlsVisible(true);
    }
    if (typeof syncOverlayModalBodyClass === 'function') {
      syncOverlayModalBodyClass();
    }
    if (typeof syncMiracleMainStageSequentialBeams === 'function') {
      syncMiracleMainStageSequentialBeams();
    }
    startStageBgm(st);
    setTimeout(() => {
      if (typeof window.flushPendingFootstepsCardAward === 'function') {
        window.flushPendingFootstepsCardAward();
      }
    }, 460);
  },
  updateStageFrame: function (dt, now, st) {
    if (miracleSubMode === 'openworld') updateMiracleOpenWorldFrame(dt, now);
    else if (miracleSubMode === 'main1_galilee') updateMiracleMainStage1Frame(dt, now);
    else if (miracleSubMode === 'main2_loaves') updateMiracleMainStage2Frame(dt, now);
    else if (miracleSubMode === 'main3_cross') updateMiracleMainStage3Frame(dt, now);
    else if (miracleSubMode === 'main4_tomb') updateMiracleMainStage4Frame(dt, now);
    else if (miracleSubMode === 'ascension' || st === 4) updateMiracleEndingFrame(dt, now);
  }
});
