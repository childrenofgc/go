// =========================================================================
// [ep4_miracle_world.js - 파트 1/3] 에피소드 4 : 확장된 소프트 로우 폴리곤 오픈월드 지형·외곽 언덕·길가 마을·생태계
// - 가장자리 언덕 내부 진입 완벽 차단 (연속 충돌벽 Colliders + 경계 제한)
// - 계단으로 건물 2층 등반 후 인접한 옆 건물 옥상·2층으로 점프 이동할 수 있는 근접 마을 배치
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep4_world = '1.1.2';

window.miracleOpenWorldIntroFlyover = {
  active: false,
  timer: 0,
  duration: 5.4,
  doneCallback: null
};

window.startMiracleOpenWorldTopViewFlyover = function (onFinish, opts = null) {
  const watchedCount = window.getEp4OpeningVideoWatchCount();
  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
  
  window.miracleOpenWorldIntroFlyover = {
    active: true,
    timer: 0,
    duration: 8.5, // 270도 회전에 맞춰 시간 연장
    doneCallback: (typeof onFinish === 'function') ? onFinish : null
  };
  
  // 2회차 이상(영상 시청 기록 있음)일 때만 건너뛰기 버튼 노출!
  const canSkip = (opts && typeof opts.canSkip === 'boolean') ? opts.canSkip : (watchedCount >= 1);
  const skipWrap = document.getElementById('ep4-flyover-skip-wrap');
  if (skipWrap) skipWrap.classList.toggle('hidden', !canSkip);
  
  if (typeof applyCoreCameraByMode === 'function') applyCoreCameraByMode();
};

window.skipMiracleOpenWorldFlyover = function () {
  if (window.miracleOpenWorldIntroFlyover && window.miracleOpenWorldIntroFlyover.active) {
    // 시간을 끝까지 강제로 당겨 부드럽게 즉시 착륙하도록 처리
    window.miracleOpenWorldIntroFlyover.timer = window.miracleOpenWorldIntroFlyover.duration; 
    const skipWrap = document.getElementById('ep4-flyover-skip-wrap');
    if (skipWrap) skipWrap.classList.add('hidden');
  }
};

let miracleWorldMissionObjects = [];
let miracleActiveFieldEvent = null;
let miracleWanderingActors = []; // 자연스럽게 걸어 다니는 마을 주민 & 초원 동물(사슴·양) 배열
let miracleGolgothaCrossesGroup = null; // 스테이지 3(예수님 십자가 사건)부터 등장하는 골고다 세 십자가 그룹
let miracleOpenWorldTombGroup = null; // 스테이지 3 클리어 후 모습을 드러내는 동산 돌 무덤 그룹
let miracleTombCoverGroup = null; // 스테이지 3 클리어 전까지 돌 무덤을 가려주는 풀·덤불 위장막
window.miracleSkyBirds = []; // 하늘을 날아다니는 소프트 로우 폴리곤 새 배열
window.miracleGrowingFields = []; // 씨 뿌리기 미션 완료 후 시간이 지남에 따라 실시간으로 자라나는 곡식 밭 배열
window.miracleSowerHistory = window.miracleSowerHistory || []; // 모든 단계 완료 시에만 저장되는 파종 이력
window.miracleMustardShrubs = []; // 겨자씨 미션 완료 후 시간이 지남에 따라 굵은 줄기·넓은 잎·노란 꽃 관목으로 자라나는 식물 배열
window.miracleMustardHistory = window.miracleMustardHistory || []; // 모든 단계 완료 시에만 저장되는 겨자씨 파종 이력
window.miracleMustardClearedForReplay = false; // 다시하기 초기화 후 아직 재완료되지 않은 상태 플래그
window.miracleBurntCampfires = window.miracleBurntCampfires || []; // 아침식사 미션 완료 후 영구 유지되는 불꺼진 모닥불(숯나무) 좌표
window.miracleBurntCampfireMeshes = [];
window.miracleReturningNpcs = []; // 미션 완료 후 제자리로 직접 걸어 돌아가는 NPC 목록(수가성 여인·엠마오 제자)
window.miracleHarvestNodes = []; // 멀티플레이 미션 1(반석위의 집 확장형) 채집용 나무·외곽 바위 목록
window.MIRACLE_GRAND_BEDROCK_POS = { x: 63, z: 18 };

function registerMiracleHarvestNode(kind, x, z, mesh, scale = 1.0) {
  if (!mesh) return null;
  if (!Array.isArray(window.miracleHarvestNodes)) window.miracleHarvestNodes = [];
  const id = `${kind}_${window.miracleHarvestNodes.length}_${Math.round(x)}_${Math.round(z)}`;
  const by = getMiracleOpenWorldGroundHeight(x, z);
  const node = {
    id,
    kind, // 'wood' | 'stone'
    x,
    y: by,
    z,
    mesh,
    baseScaleX: mesh.scale ? mesh.scale.x : 1,
    baseScaleY: mesh.scale ? mesh.scale.y : 1,
    baseScaleZ: mesh.scale ? mesh.scale.z : 1,
    hp: 5,
    maxHp: 5,
    depleted: false,
    respawnTimer: 0
  };
  window.miracleHarvestNodes.push(node);
  return node;
}
window.registerMiracleHarvestNode = registerMiracleHarvestNode;

// 씨 뿌리기 곡식 완전 성장 소요 시간 (초) — 타임스탬프 기반이라 300초(5분)든 3600초(1시간)든 추가 자원 소모 거의 없음!
const MIRACLE_SOWER_GROW_DURATION_SEC = 300;
window.MIRACLE_SOWER_GROW_DURATION_SEC = MIRACLE_SOWER_GROW_DURATION_SEC;
const MIRACLE_SOWER_STORAGE_KEY = 'ep4_sower_planted_v1';
const MIRACLE_SOWER_STORAGE_PREFIX = 'ep4_sower_planted_v2_';
const MIRACLE_CAMPFIRE_STORAGE_KEY = 'ep4_burnt_campfires_v1';
const MIRACLE_CAMPFIRE_STORAGE_PREFIX = 'ep4_burnt_campfires_v2_';

function getMiracleSowerStorageKey() {
  const pid = (typeof explorerName !== 'undefined' && explorerName) ? String(explorerName).trim() : 'guest';
  return MIRACLE_SOWER_STORAGE_PREFIX + (pid || 'guest');
}
window.getMiracleSowerStorageKey = getMiracleSowerStorageKey;

function getMiracleCampfireStorageKey() {
  const pid = (typeof explorerName !== 'undefined' && explorerName) ? String(explorerName).trim() : 'guest';
  return MIRACLE_CAMPFIRE_STORAGE_PREFIX + (pid || 'guest');
}
window.getMiracleCampfireStorageKey = getMiracleCampfireStorageKey;

// 산기슭 씨 뿌리기 밭 후보 3곳 (이 반경 안에는 나무·바위 배치를 금지하여 겹침 원천 차단!)
const MIRACLE_SOWER_FARM_CANDIDATES = [
  { x: -42, z: -90, areaName: '북쪽 산기슭' },
  { x:  42, z: -90, areaName: '북동쪽 산기슭' },
  { x:  86, z: -26, areaName: '동쪽 산기슭' }
];
window.MIRACLE_SOWER_FARM_CANDIDATES = MIRACLE_SOWER_FARM_CANDIDATES;

function isNearSowerFarmPlot(x, z, pad = 9.0) {
  for (let i = 0; i < MIRACLE_SOWER_FARM_CANDIDATES.length; i++) {
    const p = MIRACLE_SOWER_FARM_CANDIDATES[i];
    if (Math.hypot(x - p.x, z - p.z) < pad) return true;
  }
  return false;
}
window.isNearSowerFarmPlot = isNearSowerFarmPlot;

function loadMiracleSowerHistoryFromStorage() {
  window.miracleSowerHistory = [];
  try {
    let raw = localStorage.getItem(getMiracleSowerStorageKey());
    if (!raw) {
      const hasSowerDone = (
        (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds && miracleCompletedMissionIds.has('par_sower')) ||
        (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds && miracleCollectedIds.has('par_sower'))
      );
      if (hasSowerDone) {
        raw = localStorage.getItem(MIRACLE_SOWER_STORAGE_KEY);
      }
    }
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      window.miracleSowerHistory = arr.filter(it => it && it.allStepsCompleted === true && typeof it.x === 'number' && typeof it.z === 'number');
    }
  } catch (e) {}
}

function saveMiracleSowerHistoryToStorage() {
  try {
    const key = getMiracleSowerStorageKey();
    const valid = (window.miracleSowerHistory || []).filter(it => it && it.allStepsCompleted === true);
    if (valid.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(valid));
  } catch (e) {}
}

function clearAllMiracleGrowingFields() {
  if (Array.isArray(window.miracleGrowingFields)) {
    window.miracleGrowingFields.forEach(f => {
      if (f && f.group && typeof worldGroup !== 'undefined' && worldGroup) {
        worldGroup.remove(f.group);
      }
    });
  }
  window.miracleGrowingFields = [];
  window.miracleSowerHistory = [];
  saveMiracleSowerHistoryToStorage();
}
window.clearAllMiracleGrowingFields = clearAllMiracleGrowingFields;

// 겨자씨 관목 완전 성장 소요 시간 (초) — 타임스탬프 기반 300초(5분) 실시간 성장
const MIRACLE_MUSTARD_GROW_DURATION_SEC = 300;
window.MIRACLE_MUSTARD_GROW_DURATION_SEC = MIRACLE_MUSTARD_GROW_DURATION_SEC;
const MIRACLE_MUSTARD_STORAGE_PREFIX = 'ep4_mustard_planted_v2_';
const MIRACLE_MUSTARD_PLOT_POS = { x: 46, z: -20 };
window.MIRACLE_MUSTARD_PLOT_POS = MIRACLE_MUSTARD_PLOT_POS;

function getMiracleMustardStorageKey() {
  const pid = (typeof explorerName !== 'undefined' && explorerName) ? String(explorerName).trim() : 'guest';
  return MIRACLE_MUSTARD_STORAGE_PREFIX + (pid || 'guest');
}
window.getMiracleMustardStorageKey = getMiracleMustardStorageKey;

function isNearMustardPlot(x, z, pad = 6.0) {
  return Math.hypot(x - MIRACLE_MUSTARD_PLOT_POS.x, z - MIRACLE_MUSTARD_PLOT_POS.z) < pad;
}
window.isNearMustardPlot = isNearMustardPlot;

function loadMiracleMustardHistoryFromStorage() {
  window.miracleMustardHistory = [];
  window.miracleMustardClearedForReplay = false;
  try {
    const raw = localStorage.getItem(getMiracleMustardStorageKey());
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      window.miracleMustardHistory = parsed.filter(it => it && it.allStepsCompleted === true && typeof it.x === 'number' && typeof it.z === 'number');
    } else if (parsed && typeof parsed === 'object') {
      if (parsed.status === 'cleared') {
        window.miracleMustardClearedForReplay = true;
        window.miracleMustardHistory = [];
      } else if (Array.isArray(parsed.items)) {
        window.miracleMustardHistory = parsed.items.filter(it => it && it.allStepsCompleted === true && typeof it.x === 'number' && typeof it.z === 'number');
      }
    }
  } catch (e) {}
}

function saveMiracleMustardHistoryToStorage() {
  try {
    const key = getMiracleMustardStorageKey();
    if (window.miracleMustardClearedForReplay === true) {
      localStorage.setItem(key, JSON.stringify({ status: 'cleared', updatedAt: Date.now() }));
      return;
    }
    const valid = (window.miracleMustardHistory || []).filter(it => it && it.allStepsCompleted === true);
    if (valid.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ status: 'planted', items: valid }));
  } catch (e) {}
}

function clearAllMiracleMustardShrubs(opts = {}) {
  if (Array.isArray(window.miracleMustardShrubs)) {
    window.miracleMustardShrubs.forEach(s => {
      if (s && s.group && typeof worldGroup !== 'undefined' && worldGroup) {
        worldGroup.remove(s.group);
      }
    });
  }
  window.miracleMustardShrubs = [];
  window.miracleMustardHistory = [];
  window.miracleMustardTreeGrown = false;
  window.miracleMustardClearedForReplay = Boolean(opts && opts.markClearedForReplay);
  saveMiracleMustardHistoryToStorage();
}
window.clearAllMiracleMustardShrubs = clearAllMiracleMustardShrubs;

function loadMiracleBurntCampfiresFromStorage() {
  window.miracleBurntCampfires = [];
  try {
    let raw = localStorage.getItem(getMiracleCampfireStorageKey());
    if (!raw) {
      const hasBreakfastDone = (
        (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds && miracleCompletedMissionIds.has('post_breakfast')) ||
        (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds && miracleCollectedIds.has('test_breakfast'))
      );
      if (hasBreakfastDone) {
        raw = localStorage.getItem(MIRACLE_CAMPFIRE_STORAGE_KEY);
      }
    }
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      window.miracleBurntCampfires = arr.filter(it => it && typeof it.x === 'number' && typeof it.z === 'number');
    }
  } catch (e) {}
}

function saveMiracleBurntCampfiresToStorage() {
  try {
    const key = getMiracleCampfireStorageKey();
    const list = Array.isArray(window.miracleBurntCampfires) ? window.miracleBurntCampfires : [];
    if (list.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {}
}

// 머리 위 태그(.world-label) 근접 표시 거리 상수 (가까이 다가갔을 때만 표시)
const MIRACLE_TAG_DIST_SPOT = 13.0;
const MIRACLE_TAG_DIST_NPC  = 11.0;
const MIRACLE_TAG_DIST_ITEM = 11.5;

function getMiracleMainRoadCenterX(z) {
  return Math.sin(z * 0.03) * 6.0;
}

// -------------------------------------------------------------------------
// 1. 비정형 소프트 로우 폴리곤 길가 소품 팩토리 (디테일 나무 짐수레 · 시장 항아리·곡식자루·나무상자)
// -------------------------------------------------------------------------
function createOrganicAmphoraProp(scale = 1.0, hexBody = '#b86232', hexNeck = '#8f471e') {
  const g = new THREE.Group();
  const belly = createLowPolyMesh(new THREE.IcosahedronGeometry(0.30 * scale, 0), hexBody, 0, 0.34 * scale, 0, true);
  belly.scale.set(0.92, 1.32, 0.92);
  const foot = createLowPolyMesh(new THREE.CylinderGeometry(0.14 * scale, 0.17 * scale, 0.14 * scale, 6), hexNeck, 0, 0.07 * scale, 0, false);
  const neck = createLowPolyMesh(new THREE.CylinderGeometry(0.13 * scale, 0.10 * scale, 0.24 * scale, 6), hexNeck, 0, 0.68 * scale, 0, false);
  const rim  = createLowPolyMesh(new THREE.CylinderGeometry(0.18 * scale, 0.14 * scale, 0.08 * scale, 7), hexBody, 0, 0.80 * scale, 0, false);
  const handleGeo = new THREE.CylinderGeometry(0.032 * scale, 0.032 * scale, 0.24 * scale, 4);
  const hL = createLowPolyMesh(handleGeo, hexNeck, -0.17 * scale, 0.62 * scale, 0, false);
  hL.rotation.z = 0.42;
  const hR = createLowPolyMesh(handleGeo, hexNeck,  0.17 * scale, 0.62 * scale, 0, false);
  hR.rotation.z = -0.42;
  g.add(belly, foot, neck, rim, hL, hR);
  return g;
}

function createSpokedWoodenWheel(radius = 0.54, woodHex = '#5c2d0c', rimHex = '#3f2210') {
  const wg = new THREE.Group();
  // 8각 다면체 바퀴 테두리 (속이 비어 바큇살이 또렷하게 보이는 소프트 로우폴리 수레바퀴)
  const segs = 8;
  const segLen = 2 * radius * Math.sin(Math.PI / segs) + 0.04;
  for (let i = 0; i < segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const rimSeg = createLowPolyMesh(
      new THREE.BoxGeometry(0.11, 0.10, segLen),
      i % 2 === 0 ? rimHex : woodHex,
      0, Math.cos(ang) * radius, Math.sin(ang) * radius, false
    );
    rimSeg.rotation.x = ang;
    wg.add(rimSeg);
  }
  // 중앙 바퀴축 허브 & 6개 바큇살
  const hub = createLowPolyMesh(new THREE.CylinderGeometry(0.13, 0.14, 0.20, 6), '#451a03', 0, 0, 0, false);
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);
  for (let s = 0; s < 3; s++) {
    const spoke = createLowPolyMesh(new THREE.CylinderGeometry(0.035, 0.035, radius * 1.92, 4), '#78350f', 0, 0, 0, false);
    spoke.rotation.x = (s / 3) * Math.PI;
    wg.add(spoke);
  }
  return wg;
}

function createLowPolyWoodenCart(x, z, rotY = 0) {
  const by = (typeof getBaseGroundHeight === 'function') ? getBaseGroundHeight(x, z) : getMiracleOpenWorldGroundHeight(x, z);
  const seed = Math.abs(Math.round(x * 7 + z * 11)) + 3;
  const grp = new THREE.Group();
  const makeBox = (w, h, d, s) => (typeof createOrganicBoxGeo === 'function')
    ? createOrganicBoxGeo(w, h, d, s, 0.06, 0.96, 2)
    : new THREE.BoxGeometry(w, h, d);

  // 1) 손으로 깎은 듯한 비정형 나무 짐칸 바닥 + 바깥으로 살짝 벌어진 목재 난간 측면 + 가로 보강목
  const bed = createLowPolyMesh(makeBox(1.78, 0.20, 2.55, seed), '#8a4f18', 0, 0.68, 0);
  const axle = createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.08, 2.18, 6), '#451a03', 0, 0.54, -0.10, false);
  axle.rotation.z = Math.PI / 2;

  const railL = createLowPolyMesh(makeBox(0.13, 0.56, 2.52, seed + 1), '#713f12', -0.84, 1.02, 0);
  railL.rotation.z = 0.10;
  const railR = createLowPolyMesh(makeBox(0.13, 0.56, 2.52, seed + 2), '#713f12',  0.84, 1.02, 0);
  railR.rotation.z = -0.10;
  const railBack = createLowPolyMesh(makeBox(1.66, 0.52, 0.13, seed + 3), '#78350f', 0, 1.00, -1.22);
  railBack.rotation.x = -0.08;
  const railFront = createLowPolyMesh(makeBox(1.62, 0.36, 0.12, seed + 4), '#78350f', 0, 0.92, 1.22);

  // 난간 수직 목재 기둥 4개 (둥근 지붕·활대 없는 개방형 고대 목재 수레)
  [[-0.86, -0.85], [-0.86, 0.85], [0.86, -0.85], [0.86, 0.85]].forEach(([px, pz]) => {
    const post = createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.72, 5), '#5c2d0c', px, 1.05, pz, false);
    grp.add(post);
  });

  // 2) 바큇살이 보이는 소프트 로우폴리 수레바퀴 좌·우
  const wheelL = createSpokedWoodenWheel(0.54);
  wheelL.position.set(-1.02, 0.54, -0.10);
  const wheelR = createSpokedWoodenWheel(0.54);
  wheelR.position.set( 1.02, 0.54, -0.10);

  // 3) 짐칸 안에 실린 곡식 자루, 양손잡이 토기 항아리, 과일/빵 바구니
  const sack1 = createLowPolyMesh(new THREE.IcosahedronGeometry(0.36, 0), '#d6b98c', -0.34, 1.02, -0.42, false);
  sack1.scale.set(1.05, 0.78, 1.35);
  sack1.rotation.y = 0.25;
  const sack2 = createLowPolyMesh(new THREE.IcosahedronGeometry(0.32, 0), '#c8a675',  0.28, 1.00, -0.52, false);
  sack2.scale.set(1.00, 0.80, 1.25);
  sack2.rotation.y = -0.30;
  const cartJar = createOrganicAmphoraProp(0.88, '#c26533', '#8f471e');
  cartJar.position.set(0.34, 0.78, 0.42);
  cartJar.rotation.z = 0.08;
  const basket = createLowPolyMesh(new THREE.CylinderGeometry(0.30, 0.22, 0.30, 7), '#a16207', -0.32, 0.92, 0.48, false);
  const goods  = createLowPolyMesh(new THREE.DodecahedronGeometry(0.24, 0), '#f59e0b', -0.32, 1.10, 0.48, false);
  goods.scale.set(1.1, 0.65, 1.1);

  // 4) 앞쪽 손잡이 끌채 & 지지대 다리
  const shaftL = createLowPolyMesh(new THREE.CylinderGeometry(0.045, 0.065, 1.65, 5), '#5c2d0c', -0.48, 0.64, 1.88, false);
  shaftL.rotation.x = Math.PI / 2 + 0.16;
  const shaftR = createLowPolyMesh(new THREE.CylinderGeometry(0.045, 0.065, 1.65, 5), '#5c2d0c',  0.48, 0.64, 1.88, false);
  shaftR.rotation.x = Math.PI / 2 + 0.16;
  const yokeBar = createLowPolyMesh(new THREE.CylinderGeometry(0.042, 0.042, 1.06, 5), '#6b4226', 0, 0.50, 2.58, false);
  yokeBar.rotation.z = Math.PI / 2;
  const standL = createLowPolyMesh(new THREE.CylinderGeometry(0.04, 0.045, 0.66, 4), '#451a03', -0.52, 0.33, 1.15, false);
  const standR = createLowPolyMesh(new THREE.CylinderGeometry(0.04, 0.045, 0.66, 4), '#451a03',  0.52, 0.33, 1.15, false);

  grp.add(bed, axle, railL, railR, railBack, railFront, wheelL, wheelR, sack1, sack2, cartJar, basket, goods, shaftL, shaftR, yokeBar, standL, standR);
  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(grp, { registerWall: true, castShadow: true });
  } else {
    wallMeshes.push(bed);
  }
  grp.position.set(x, by, z);
  grp.rotation.y = rotY;
  worldGroup.add(grp);
  colliders.push({ minX: x - 1.25, maxX: x + 1.25, minZ: z - 1.45, maxZ: z + 1.45 });
  return grp;
}

// 건물 앞·골목 어귀를 풍성하게 꾸며주는 비정형 소프트 로우폴리 시장 소품 묶음 (항아리·곡식자루·나무상자·다양한 과일 바구니)
function createOrganicStreetPropCluster(x, z, rotY = 0, seed = 1) {
  const by = (typeof getBaseGroundHeight === 'function') ? getBaseGroundHeight(x, z) : getMiracleOpenWorldGroundHeight(x, z);
  const grp = new THREE.Group();
  const makeBox = (w, h, d, s) => (typeof createOrganicBoxGeo === 'function')
    ? createOrganicBoxGeo(w, h, d, s, 0.07, 0.95, 1)
    : new THREE.BoxGeometry(w, h, d);

  const crate = createLowPolyMesh(makeBox(1.05, 0.62, 0.82, seed), '#9a5b25', -0.45, 0.31, 0, true);
  const crateLid = createLowPolyMesh(makeBox(1.12, 0.10, 0.88, seed + 1), '#78350f', -0.45, 0.64, 0, false);
  const basket = createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.34, 7), '#b45309', -0.45, 0.86, 0.04, false);
  const fruitCols = ['#dc2626', '#eab308', '#84cc16', '#f97316'];
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + seed;
    const fruit = createLowPolyMesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      fruitCols[(seed + k) % fruitCols.length],
      -0.45 + Math.cos(ang) * 0.12,
      1.04 + (k === 0 ? 0.06 : 0),
      0.04 + Math.sin(ang) * 0.12,
      false
    );
    grp.add(fruit);
  }

  const jar1 = createOrganicAmphoraProp(1.05, '#b86232', '#8f471e');
  jar1.position.set(0.45, 0, -0.18);
  const jar2 = createOrganicAmphoraProp(0.76, '#c27442', '#9a4f25');
  jar2.position.set(0.84, 0, 0.22);
  jar2.rotation.z = -0.12;

  const sack = createLowPolyMesh(new THREE.IcosahedronGeometry(0.36, 0), '#d6c19c', 0.12, 0.28, 0.42, true);
  sack.scale.set(1.1, 0.78, 0.95);
  sack.rotation.y = seed * 0.7;

  const basket2 = createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.21, 0.28, 7), '#c48334', -0.96, 0.14, 0.36, false);
  const spicePile = createLowPolyMesh(new THREE.ConeGeometry(0.24, 0.24, 6), seed % 2 === 0 ? '#eab308' : '#c2410c', -0.96, 0.36, 0.36, false);

  grp.add(crate, crateLid, basket, jar1, jar2, sack, basket2, spicePile);
  grp.position.set(x, by, z);
  grp.rotation.y = rotY;
  worldGroup.add(grp);
  colliders.push({ minX: x - 1.15, maxX: x + 1.15, minZ: z - 0.90, maxZ: z + 0.90 });
  return grp;
}

// 길가 독립 시장 가판대(스트라이프/린넨 천막 + 4종 다채로운 진열 상품 + 목재 기둥)
function createStandaloneMarketStall(x, z, rotY = 0, themeIdx = 0, striped = true, seed = 101) {
  const by = (typeof getBaseGroundHeight === 'function') ? getBaseGroundHeight(x, z) : getMiracleOpenWorldGroundHeight(x, z);
  const grp = new THREE.Group();
  const woodCol = '#6b4226';
  const linenList = (typeof MIRACLE_LINEN_SHADES !== 'undefined') ? MIRACLE_LINEN_SHADES : [{ main: '#e8dbc2', trim: '#d7c6a6' }];
  const linenSpec = linenList[Math.abs(seed) % linenList.length];

  // 뒤쪽 2개 목재 기둥 + 경사진 스트라이프/아마포 천막
  const backPostL = createLowPolyMesh(new THREE.CylinderGeometry(0.085, 0.105, 2.95, 6), woodCol, -1.55, 1.48, -0.78, true);
  const backPostR = createLowPolyMesh(new THREE.CylinderGeometry(0.085, 0.105, 2.95, 6), woodCol,  1.55, 1.48, -0.78, true);
  const backCross = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.060, 3.30, 5), woodCol, 0, 2.84, -0.78, false);
  backCross.rotation.z = Math.PI / 2;
  grp.add(backPostL, backPostR, backCross);

  if (typeof createOrganicLinenAwningGroup === 'function') {
    const canopy = createOrganicLinenAwningGroup(3.55, 2.05, linenSpec, woodCol, seed, 0.22, true, 2.48, { striped });
    canopy.position.set(0, 2.74, 0.15);
    grp.add(canopy);
  }
  if (typeof window.createRichMarketDisplayGroup === 'function') {
    const wares = window.createRichMarketDisplayGroup(themeIdx, seed + 17, linenSpec);
    wares.position.set(0, 0, 0.05);
    grp.add(wares);
  }

  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(grp, { registerWall: true, castShadow: true });
  }
  grp.position.set(x, by, z);
  grp.rotation.y = rotY;
  worldGroup.add(grp);

  const absCos = Math.abs(Math.cos(rotY));
  const absSin = Math.abs(Math.sin(rotY));
  const hw = 1.85 * absCos + 1.05 * absSin;
  const hd = 1.85 * absSin + 1.05 * absCos;
  colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  return grp;
}

// -------------------------------------------------------------------------
// 2. 북·동·남 3면 가장자리 낮은 울퉁불퉁 다면체 언덕 2중 배치 & 내부 진입 차단벽
//    - 닫힌 다면체 언덕을 겹쳐 배치해 틈새를 없애고, 안쪽 경계선을 따라 연속 충돌벽을 세워 언덕 속 진입을 원천 차단!
// -------------------------------------------------------------------------
function buildLowPolyPerimeterMountainRange() {
  if (typeof createBumpyLowPolyHillMesh !== 'function') return;

  // 기존 따뜻한 올리브 톤과 싱그러운 초록색을 자연스럽게 혼합한 외곽 산맥 팔레트
  const hillCols = ['#529336', '#6da344', '#428329', '#7fa650', '#5e9b3c', '#3c7a26'];

  // 1) 북쪽(North) 가장자리 겹침 언덕 (z = -122 ~ -140)
  for (let i = 0; i < 15; i++) {
    const hx = -82 + i * 15.0;
    const hz1 = -122 - (i % 2) * 5;
    const hz2 = -138 - ((i + 1) % 2) * 6;
    createBumpyLowPolyHillMesh(hx, hz1, 19 + (i % 3) * 3, 6.2 + (i % 3) * 1.6, 17, hillCols[i % hillCols.length], i + 1, true);
    createBumpyLowPolyHillMesh(hx + 7, hz2, 24 + (i % 2) * 4, 9.2 + (i % 4) * 2.0, 20, hillCols[(i + 2) % hillCols.length], i + 20, true);
  }

  // 2) 동쪽(East) 가장자리 겹침 언덕 (x = +122 ~ +140)
  for (let i = 0; i < 17; i++) {
    const hz = -120 + i * 15.0;
    const hx1 = 122 + (i % 2) * 5;
    const hx2 = 138 + ((i + 1) % 2) * 6;
    createBumpyLowPolyHillMesh(hx1, hz, 17, 6.4 + (i % 3) * 1.6, 19 + (i % 3) * 3, hillCols[i % hillCols.length], i + 40, true);
    createBumpyLowPolyHillMesh(hx2, hz + 6, 24, 9.6 + (i % 3) * 2.2, 22, hillCols[(i + 1) % hillCols.length], i + 60, true);
  }

  // 3) 남쪽(South) 가장자리 겹침 언덕 (확장된 서남부 골고다 해변까지 자연스럽게 이어지도록 서쪽 확장)
  for (let i = 0; i < 18; i++) {
    const hx = -114 + i * 14.5;
    const hz1 = 122 + (i % 2) * 5;
    const hz2 = 138 + ((i + 1) % 2) * 6;
    createBumpyLowPolyHillMesh(hx, hz1, 19 + (i % 3) * 3, 6.3 + (i % 3) * 1.6, 17, hillCols[(i + 1) % hillCols.length], i + 80, true);
    createBumpyLowPolyHillMesh(hx - 6, hz2, 24 + (i % 2) * 4, 9.5 + (i % 4) * 2.0, 20, hillCols[(i + 3) % hillCols.length], i + 100, true);
  }

  // 4) [언덕 내부 진입 원천 차단] 북·동·남 언덕 기슭 바로 앞(±106.0)에 빈틈없는 연속 충돌벽 등록
  colliders.push(
    { minX: -145, maxX:  160, minZ: -170, maxZ: -106.0 }, // 북쪽 언덕 차단벽
    { minX: -145, maxX:  160, minZ:  106.0, maxZ: 170 },  // 남쪽 언덕 차단벽
    { minX:  106.0, maxX: 170, minZ: -170, maxZ:  170 }   // 동쪽 언덕 차단벽
  );
}

// -------------------------------------------------------------------------
// 3-A. 언덕 중턱 계단식 비정형 자연석 돌담(Retaining Fieldstone Walls) 생성기
//      (전체 1 드로우콜 병합 + 걸어서 통과 불가 / 점프로 뛰어넘기 가능 물리 등록!)
// -------------------------------------------------------------------------
function buildHillsideStoneTerraceWalls() {
  const stoneWallGrp = new THREE.Group();
  const stoneCols = ['#ede0c8', '#e1cda9', '#d4bc94', '#c6aa80', '#f2e7d3', '#baa078'];
  const hash1 = (v) => {
    const s = Math.sin(v * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const addDryStoneWallCurve = (pts, courses = 3, seedBase = 1) => {
    if (typeof window.registerJumpableStoneWallColliders === 'function') {
      window.registerJumpableStoneWallColliders(pts, courses, getMiracleOpenWorldGroundHeight);
    }
    for (let p = 0; p < pts.length - 1; p++) {
      const [x0, z0] = pts[p];
      const [x1, z1] = pts[p + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 0.5) continue;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const stepCount = Math.max(2, Math.round(segLen / 0.88));

      for (let row = 0; row < courses; row++) {
        const stagger = (row % 2 === 0) ? 0.0 : 0.48;
        for (let k = 0; k < stepCount; k++) {
          const s = seedBase + p * 71 + row * 31 + k * 7;
          const t = (k + 0.5 + stagger * 0.42 + (hash1(s + 9) - 0.5) * 0.10) / stepCount;
          if (t < 0.01 || t > 0.995) continue;
          const sx = x0 + (x1 - x0) * t;
          const sz = z0 + (z1 - z0) * t;
          const gy = getMiracleOpenWorldGroundHeight(sx, sz);
          const isCapstone = (row === courses - 1);
          const bw = (isCapstone ? 0.88 : 0.82) + hash1(s) * 0.24;
          const bh = (isCapstone ? 0.38 : 0.42) + hash1(s + 1) * 0.14;
          const bd = 0.86 + hash1(s + 2) * 0.38;
          const col = stoneCols[Math.floor(hash1(s + 3) * stoneCols.length) % stoneCols.length];
          const geo = (typeof createIrregularFieldstoneGeo === 'function')
            ? createIrregularFieldstoneGeo(bw, bh, bd, s)
            : createOrganicBoxGeo(bw, bh, bd, s, 0.08, 0.94, 1);
          // 경사면에서도 떠 보이지 않도록 0번 줄을 지면 아래 묻고 자연석들이 빈틈없이 맞물려 쌓이도록 배치
          const by = gy - 0.06 + row * 0.35 + (hash1(s + 4) - 0.5) * 0.04;
          const stone = createLowPolyMesh(geo, col, sx, by, sz, true);
          stone.rotation.y = yaw + (hash1(s + 5) - 0.5) * 0.18;
          stone.rotation.z = (hash1(s + 6) - 0.5) * 0.08;
          stone.rotation.x = (hash1(s + 7) - 0.5) * 0.06;
          stoneWallGrp.add(stone);
        }
      }
    }
  };

  // 1) 동북부 벳새다 언덕(x=88, z=-82) 중턱 2단 계단식 돌담 (등반 길 제외)
  addDryStoneWallCurve([[56, -74], [64, -64], [76, -56], [90, -52]], 3, 101);
  addDryStoneWallCurve([[66, -84], [74, -73], [86, -65], [98, -62]], 3, 141);
  addDryStoneWallCurve([[52, -92], [60, -86], [68, -94]], 2, 181);

  // 2) 동남부 감람산 언덕(x=88, z=74) 중턱 2단 계단식 돌담
  addDryStoneWallCurve([[62, 64], [70, 56], [82, 50], [96, 50]], 3, 221);
  addDryStoneWallCurve([[68, 76], [76, 66], [88, 60], [100, 62]], 3, 261);

  // 3) 서남부 골고다 십자가 언덕(x=-62, z=78) 중턱 돌담 (십자가 진입로 개방 유지)
  addDryStoneWallCurve([[-84, 62], [-74, 54], [-60, 50], [-46, 52]], 3, 301);
  addDryStoneWallCurve([[-40, 66], [-34, 76], [-36, 88]], 3, 341);

  // 4) 중서부 비유2 광야 언덕(x=-68, z=12) 중턱 돌담
  addDryStoneWallCurve([[-82, 0], [-70, -4], [-56, -2], [-48, 8]], 3, 381);
  addDryStoneWallCurve([[-52, 22], [-62, 28], [-76, 26]], 2, 421);

  // 5) 마을 언덕길 가장자리 낮은 장식 돌담 (레퍼런스 이미지 스타일 — 여리고 여관 진입로 여유 확보)
  addDryStoneWallCurve([[-24, -66], [-19, -58], [-20, -46]], 2, 461);
  addDryStoneWallCurve([[32, 14], [36, 22], [38, 32]], 2, 501);

  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(stoneWallGrp, { registerWall: false, castShadow: true });
  }
  worldGroup.add(stoneWallGrp);
}

// -------------------------------------------------------------------------
// 3-B. 예루살렘 성전 주변 광장 & 입구 길 일정 구간 비정형 큰벽돌 바닥 (전체 1 드로우콜 병합)
// -------------------------------------------------------------------------
function buildTempleIrregularStonePavement() {
  const paverGrp = new THREE.Group();
  const paverCols = ['#e7dcc6', '#dacbb0', '#cebd9f', '#efe5d2', '#c4b192', '#dfd2ba'];
  const hash1 = (v) => {
    const s = Math.sin(v * 91.7 + 157.3) * 43758.5453;
    return s - Math.floor(s);
  };

  const placePaver = (px, pz, pw, pd, yaw, seed) => {
    const gy = getMiracleOpenWorldGroundHeight(px, pz);
    const gx1 = getMiracleOpenWorldGroundHeight(px + 0.8, pz);
    const gz1 = getMiracleOpenWorldGroundHeight(px, pz + 0.8);
    const col = paverCols[Math.floor(hash1(seed) * paverCols.length) % paverCols.length];
    const geo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(pw, 0.24, pd, seed, 0.07, 0.95, 1)
      : new THREE.BoxGeometry(pw, 0.24, pd);
    const slab = createLowPolyMesh(geo, col, px, gy - 0.065 + (hash1(seed + 1) - 0.5) * 0.025, pz, false);
    slab.rotation.y = yaw + (hash1(seed + 2) - 0.5) * 0.14;
    slab.rotation.z = Math.atan2(gx1 - gy, 0.8) * 0.65;
    slab.rotation.x = -Math.atan2(gz1 - gy, 0.8) * 0.65;
    paverGrp.add(slab);
  };

  let pSeed = 11;
  // 1) 성전 입구 길 일정 구간(z = 22 ~ 45.5): 순례길을 따라 넓게 깔린 비정형 큰벽돌 포장 도로
  let rowIdx = 0;
  const paverStartZ = window.isMiracleMultiplayerMode ? 28.0 : 22.0;
  for (let pz = paverStartZ; pz <= 45.5; pz += 1.65) {
    rowIdx++;
    const roadCx = getMiracleMainRoadCenterX(pz);
    const nextCx = getMiracleMainRoadCenterX(pz + 1.65);
    const roadYaw = Math.atan2(nextCx - roadCx, 1.65);
    const halfSpan = (pz > 38.5) ? 5.8 + (pz - 38.5) * 0.65 : 4.8;
    const stagger = (rowIdx % 2 === 0) ? 0.0 : 0.85;
    for (let ox = -halfSpan + stagger; ox <= halfSpan - 0.5; ox += 1.95) {
      const pw = 1.58 + hash1(pSeed) * 0.34;
      const pd = 1.28 + hash1(pSeed + 3) * 0.30;
      placePaver(roadCx + ox, pz + (hash1(pSeed + 5) - 0.5) * 0.18, pw, pd, roadYaw, pSeed);
      pSeed += 7;
    }
  }

  // 2) 예루살렘 성전 외곽뜰 & 성전 본관 주변 광장 전체(x ∈ [-20.5, +20.5], z ∈ [46.5, 85.5])
  let gRow = 0;
  for (let pz = 46.8; pz <= 85.5; pz += 1.78) {
    gRow++;
    const stagger = (gRow % 2 === 0) ? 0.0 : 0.98;
    for (let px = -20.2 + stagger; px <= 20.2; px += 2.10) {
      // 성전 본관 거대 기단 내부(x ∈ [-8.2, 8.2], z ∈ [64.8, 79.4])는 가려지므로 생략해 폴리곤 절약
      if (Math.abs(px) < 8.2 && pz > 64.8 && pz < 79.4) continue;
      // 외곽 성문 좌·우 벽체 내부 생략
      if (Math.abs(px) > 3.2 && Math.abs(px) < 11.2 && pz > 45.2 && pz < 47.2) continue;
      const pw = 1.72 + hash1(pSeed) * 0.34;
      const pd = 1.42 + hash1(pSeed + 2) * 0.30;
      placePaver(px + (hash1(pSeed + 4) - 0.5) * 0.18, pz + (hash1(pSeed + 6) - 0.5) * 0.18, pw, pd, 0, pSeed);
      pSeed += 7;
    }
  }

  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(paverGrp, { registerWall: false, castShadow: false });
    paverGrp.traverse(ch => { if (ch.isMesh) { ch.castShadow = false; ch.receiveShadow = true; } });
  }
  paverGrp.userData._isGroundSurface = true;
  worldGroup.add(paverGrp);
}

// -------------------------------------------------------------------------
// [싱글 전용] 반석 위의 집(par_builder) 해안 구역 보호 상수 & 헬퍼 (서쪽 중앙 해변 후보 1)
const MIRACLE_COASTAL_BUILDER_NPC = { x: -89, z: -14 };
const MIRACLE_COASTAL_SAND_SITE   = { x: -98, z: -12 };
const MIRACLE_COASTAL_ROCK_SITE   = { x: -84, z: -3  };
const MIRACLE_ROCK_HOUSE_YAW      = -Math.PI / 2; // 서쪽 갈릴리 바다 정면 오션뷰 입구 + 남쪽 외벽 돌계단

function isNearSingleCoastalBuilderZone(x, z, extraPad = 0) {
  if (window.isMiracleMultiplayerMode) return false;
  return (
    Math.hypot(x - MIRACLE_COASTAL_SAND_SITE.x, z - MIRACLE_COASTAL_SAND_SITE.z) < (10.5 + extraPad) ||
    Math.hypot(x - MIRACLE_COASTAL_ROCK_SITE.x, z - MIRACLE_COASTAL_ROCK_SITE.z) < (12.5 + extraPad) ||
    Math.hypot(x - MIRACLE_COASTAL_BUILDER_NPC.x, z - MIRACLE_COASTAL_BUILDER_NPC.z) < (5.5 + extraPad)
  );
}

// 3. 확장된 크리스프 로우 폴리곤 오픈월드 지형 & 짧은 해변 모래 가장자리 & 언덕 돌담 & 성전 벽돌 광장
// -------------------------------------------------------------------------
function buildSoftLowPolyWorldTerrain() {
  if (typeof setupMiracleDynamicSunAndShadows === 'function') {
    setupMiracleDynamicSunAndShadows();
  }

  const worldRad = window.MIRACLE_EXP_LIMIT || 152;
  const size = worldRad * 2.35;
  // 굵고 또렷한 삼각형 면이 살아나는 로우 폴리곤 지형 격자 (88x88 + 비정형 수평 정점 왜곡)
  const segs = 88;
  const indexedGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  indexedGeo.rotateX(-Math.PI / 2);

  const hash2 = (x, z) => {
    const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

  const posIdx = indexedGeo.attributes.position;
  for (let i = 0; i < posIdx.count; i++) {
    let vx = posIdx.getX(i);
    let vz = posIdx.getZ(i);
    const roadCenterX = getMiracleMainRoadCenterX(vz);
    const shoreLineX = (typeof window.getMiracleWestShoreLineX === 'function')
      ? window.getMiracleWestShoreLineX(vz)
      : -92.0;

    // 도로·선착장·가장자리 부근을 제외한 일반 대지에 비정형 삼각 분할 느낌의 수평 정점 지터 적용
    const nearRoad = Math.min(1, Math.max(0, (Math.abs(vx - roadCenterX) - 4.5) / 6.0));
    const nearPier = (Math.abs(vz + 68) < 9 && vx < -72) ? 0 : 1;
    const nearEdge = (Math.abs(vx) > size * 0.48 || Math.abs(vz) > size * 0.48) ? 0 : 1;
    const jitterScale = nearRoad * nearPier * nearEdge * 0.85;
    if (jitterScale > 0.02) {
      vx += (hash2(vx, vz) - 0.5) * 1.45 * jitterScale;
      vz += (hash2(vz + 17.3, vx - 9.1) - 0.5) * 1.45 * jitterScale;
    }

    const vy = getMiracleOpenWorldGroundHeight(vx, vz);
    posIdx.setXYZ(i, vx, vy, vz);
  }

  // Non-indexed 변환 후 삼각형 1면당 단일 플랫 색상을 부여하여 각진 로우 폴리곤 면 대비를 극대화!
  const geo = indexedGeo.toNonIndexed();
  indexedGeo.dispose();

  const posAttr = geo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cDeepSeaBed   = new THREE.Color('#0369a1');
  const cShoreSand    = new THREE.Color('#e6d09c'); // 해변 가장자리 짧은 모래색 (모래사장 아님)
  const cCoastalEarth = new THREE.Color('#c9b372');
  const cWarmMeadow   = new THREE.Color('#b6b968'); // 따뜻한 지중해 연두-황토 로우폴리 대지
  const cSunlitOchre  = new THREE.Color('#d8b674'); // 레퍼런스 이미지 스타일 따뜻한 황토 평원
  const cSlopeOchre   = new THREE.Color('#cf9f60'); // 기존 산·언덕 사암/황토 면
  const cSlopeGreen   = new THREE.Color('#5a983e'); // 산 사면에 혼합되는 싱그러운 초록 면
  const cHillOlive    = new THREE.Color('#6a9b43'); // 기존 올리브와 초록색을 혼합한 산 중턱
  const cHillGreen    = new THREE.Color('#478932'); // 진한 초록 산 능선
  const cHillTopGrass = new THREE.Color('#569438'); // 산 정상 초록+올리브 혼합 그린
  const cDirtRoad     = new THREE.Color('#dfb984'); // 햇살 받은 밝은 모래흙 길
  const cRoadEdge     = new THREE.Color('#d4ac76');
  const cPlazaBed     = new THREE.Color('#c7baa4'); // 성전 큰벽돌 바닥 하부 석재 줄눈층
  const cGolgotha     = new THREE.Color('#9e907c');

  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
  const fCol = new THREE.Color();
  const cTmpMeadow = new THREE.Color();
  const cTmpHill = new THREE.Color();
  const cTmpSlope = new THREE.Color();
  const cTmpTop = new THREE.Color();
  const smoothBlend01 = (v) => {
    const c = Math.max(0, Math.min(1, v));
    return c * c * (3 - 2 * c);
  };

  for (let i = 0; i + 2 < posAttr.count; i += 3) {
    vA.set(posAttr.getX(i),     posAttr.getY(i),     posAttr.getZ(i));
    vB.set(posAttr.getX(i + 1), posAttr.getY(i + 1), posAttr.getZ(i + 1));
    vC.set(posAttr.getX(i + 2), posAttr.getY(i + 2), posAttr.getZ(i + 2));

    const mx = (vA.x + vB.x + vC.x) / 3;
    const my = (vA.y + vB.y + vC.y) / 3;
    const mz = (vA.z + vB.z + vC.z) / 3;

    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    nrm.crossVectors(e1, e2).normalize();
    const slopeFlat = Math.abs(nrm.y);

    const roadCenterX = getMiracleMainRoadCenterX(mz);
    const distFromMainRoad = Math.abs(mx - roadCenterX);

    const bethRoadTargetZ = -52 - Math.max(0, Math.min(1, (mx - 6) / 82)) * 30 + Math.sin(mx * 0.08) * 3.2;
    const onBethsaidaHillTrail = (mx >= 2 && mx <= 90 && Math.abs(mz - bethRoadTargetZ) < 3.6);
    const onGalileePierTrail = (mx >= -88 && mx <= roadCenterX + 2 && Math.abs(mz - (-68 + Math.sin(mx * 0.06) * 2.5)) < 3.5);
    const onJerichoBranch = (mz > -12 && mz < 6 && mx > -34 && mx < 56);
    const onGolgothaTrail = (mz > 52 && mz < 82 && Math.abs(mx - (-8 - (mz - 52) * 1.8)) < 4.0) ||
      (mx >= -40 && mx <= -18 && Math.abs(mz - (68 + (-20 - mx) * 0.22)) < 3.4);
    const onOliveMountTrail = (mx >= 10 && mx <= 90 && Math.abs(mz - (58 + (mx - 10) * 0.2)) < 3.6);

    const shoreLineX = (typeof window.getMiracleWestShoreLineX === 'function')
      ? window.getMiracleWestShoreLineX(mz)
      : -92.0;
    const distFromShore = mx - shoreLineX;
    const sandCoveDist = !window.isMiracleMultiplayerMode
      ? Math.hypot((mx - (-99.0)) / 13.5, (mz - (-12.0)) / 11.2)
      : 9.0;
    const rockHillDist = !window.isMiracleMultiplayerMode
      ? Math.hypot((mx - MIRACLE_COASTAL_ROCK_SITE.x) / 10.5, (mz - MIRACLE_COASTAL_ROCK_SITE.z) / 9.8)
      : 9.0;

    if (distFromShore < -4.2) {
      fCol.copy(cDeepSeaBed);
    } else if (distFromShore < -0.6) {
      // 얕은 물속 모래 바닥 (투명한 소프트 로우폴리 수면 아래로 비쳐 보이는 연청·모래 톤)
      const subT = Math.max(0, Math.min(1, (distFromShore + 4.2) / 3.6));
      fCol.copy(cDeepSeaBed).lerp(cShoreSand, 0.35 + subT * 0.45);
    } else if (sandCoveDist < 1.0 && distFromShore >= -0.6 && my < 1.45) {
      // [싱글 전용] 모래 위의 집 체험 해안 모래사장 만: 물가에서 집 터(-98, -12)까지 이어지는 고운 해변 모래
      const coveEdge = smoothBlend01((sandCoveDist - 0.68) / 0.32);
      fCol.copy(cShoreSand).lerp(cCoastalEarth, coveEdge * 0.55);
    } else if (distFromShore < 4.2 && my < 1.35 && !onGalileePierTrail) {
      // 완만히 경사진 밝은 모래 물가 경사면 (Image 1 스타일)
      const sandT = Math.max(0, Math.min(1, (distFromShore + 0.6) / 4.8));
      fCol.copy(cShoreSand).lerp(cCoastalEarth, sandT * 0.22);
    } else if (distFromShore < 6.5 && my < 1.45 && !onGalileePierTrail) {
      // 풀밭에서 모래 물가로 한 단 내려오는 약간의 해안 둑 단차 경사면 (따뜻한 황토-사암 턱)
      const bankT = Math.max(0, Math.min(1, (distFromShore - 4.2) / 2.3));
      fCol.copy(cCoastalEarth).lerp(cWarmMeadow, bankT * 0.45);
    } else if (
      (Math.abs(mx) < 22.5 && mz > 44 && mz < 87) ||
      (mz >= 21 && mz <= 46 && distFromMainRoad < 5.4)
    ) {
      fCol.copy(cPlazaBed);
    } else if (
      distFromMainRoad < 4.4 ||
      onBethsaidaHillTrail ||
      onGalileePierTrail ||
      onJerichoBranch ||
      onGolgothaTrail ||
      onOliveMountTrail
    ) {
      fCol.copy(cDirtRoad);
    } else if (distFromMainRoad < 6.4) {
      fCol.copy(cRoadEdge);
    } else {
      // [자연스러운 외곽 경계 블렌딩] 직선/계단식 경계선 없이 삼각형 단위 도메인 워프·랜덤 혼합 적용
      const nCoarse = hash2(Math.floor(mx * 0.11) + 1.9, Math.floor(mz * 0.11) - 2.3);
      const nFine   = hash2(Math.floor(mx * 0.31) + i * 0.03, Math.floor(mz * 0.31) - i * 0.02);
      const patch   = hash2(Math.floor(mx * 0.14), Math.floor(mz * 0.14));
      const mtnMix  = hash2(Math.floor(mx * 0.16) + 3.1, Math.floor(mz * 0.16) - 1.7);
      const midMix  = hash2(Math.floor(mx * 0.15) + 7.3, Math.floor(mz * 0.15));
      const topMix  = hash2(Math.floor(mx * 0.18) - 2.1, Math.floor(mz * 0.18) + 4.7);

      const elevNoise = (nCoarse - 0.5) * 2.1 + (nFine - 0.5) * 1.15;
      const effH = my + elevNoise;

      // 평원 기본 황토·연두 혼합색
      cTmpMeadow.copy(cWarmMeadow).lerp(cSunlitOchre, 0.24 + patch * 0.54);
      // 산기슭/능선 올리브-초록 혼합색
      cTmpHill.copy(cHillOlive).lerp(cHillGreen, 0.18 + midMix * 0.44);
      // 고지대 능선 혼합색
      cTmpTop.copy(cHillTopGrass).lerp(cHillGreen, 0.25 + topMix * 0.48);
      // 사면 사암/황토-초록 혼합색
      cTmpSlope.copy(cSlopeOchre).lerp(cSlopeGreen, 0.30 + mtnMix * 0.48);

      // 외곽 산맥 가장자리 거리도 굴곡/랜덤 오프셋으로 서서히 혼합 (직선 경계 차단)
      const rimWave = Math.sin(mx * 0.075 + mz * 0.065) * 5.5 + (nCoarse - 0.5) * 9.0;
      const rimDist = Math.max(mx - (96 + rimWave), (-96 + rimWave) - mz, mz - (96 + rimWave));
      const rimFactor = smoothBlend01(rimDist / 26.0);

      const hillT = smoothBlend01((effH - 1.1) / 3.8);
      const topT  = smoothBlend01((effH - 5.6) / 4.0);
      const slopeT = smoothBlend01((0.96 - slopeFlat) / 0.11) * smoothBlend01((effH - 0.8) / 2.6);

      fCol.copy(cTmpMeadow).lerp(cTmpHill, Math.max(hillT, rimFactor * (0.45 + nFine * 0.45)));
      fCol.lerp(cTmpTop, topT * 0.82);
      fCol.lerp(cTmpSlope, slopeT * 0.72);

      // [싱글 전용] 반석 위의 집 해안 암반 언덕: 사암-회색 석회암 혼합으로 바위 언덕 느낌 강조
      if (rockHillDist < 1.0 && my > 1.25) {
        const rockT = (1.0 - smoothBlend01((rockHillDist - 0.38) / 0.62)) * smoothBlend01((my - 1.25) / 1.1);
        fCol.lerp(cGolgotha, rockT * 0.55);
      }

      // 외곽 산 영역의 단조로움을 없애는 삼각형 단위 이스라엘 석회암·세이지 랜덤 블렌딩
      if (rimFactor > 0.05) {
        const scrubRoll = hash2(mx * 0.43 + 11.7, mz * 0.43 - 5.9);
        if (scrubRoll < 0.28) {
          fCol.lerp(cSunlitOchre, rimFactor * (0.20 + scrubRoll));
        } else if (scrubRoll > 0.72) {
          fCol.lerp(cSlopeOchre, rimFactor * 0.26);
        }
      }

      // 서남부 골고다 바위 언덕도 사각형 직선 경계 없이 원형/노이즈 감쇠로 자연스럽게 혼합
      const golgD = Math.hypot((mx + 62) / 38, (mz - 78) / 34) + (nCoarse - 0.5) * 0.24;
      const golgT = (1.0 - smoothBlend01((golgD - 0.35) / 0.65)) * smoothBlend01((effH - 1.5) / 2.5);
      if (golgT > 0.02) {
        fCol.lerp(cGolgotha, golgT * 0.86);
      }
    }

    // 삼각형 면마다 고유한 명도 차이를 부여해 각진 폴리곤 실루엣을 선명하게 살림
    const faceTone = (hash2(mx * 1.7 + i * 0.01, mz * 1.9) - 0.5) * 0.068;
    fCol.offsetHSL(0, 0, faceTone);

    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3]     = fCol.r;
      colors[(i + k) * 3 + 1] = fCol.g;
      colors[(i + k) * 3 + 2] = fCol.b;
    }
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.userData._isGroundSurface = true;
  worldGroup.add(terrainMesh);

  buildLowPolyPerimeterMountainRange();
  buildHillsideStoneTerraceWalls();
  buildTempleIrregularStonePavement();

  // [Image 1 스타일] 비정형 삼각 분할 소프트 로우폴리 갈릴리 바닷물 (얕은 물가 청록 → 깊은 바다 코발트)
  const wideWestSea = (typeof createIrregularLowPolyWaterMesh === 'function')
    ? createIrregularLowPolyWaterMesh(320, 580, 40, 64, 29, { shoreRightEdgeX: 150, shallowBandW: 44, opacity: 0.84, isStorm: false })
    : (() => {
        const g = new THREE.PlaneGeometry(310, 580, 34, 64); g.rotateX(-Math.PI / 2);
        return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x0284c7, transparent: true, opacity: 0.84, flatShading: true }));
      })();
  wideWestSea.position.set(-242, -0.40, 0);
  wideWestSea.receiveShadow = true;
  worldGroup.add(wideWestSea);
  window.miracleOpenWorldSeaMesh = wideWestSea;

  // [Image 1 스타일] 해안 단차 턱·경사진 모래 물가·얕은 물속을 꾸며주는 소프트 로우폴리 해변 돌 & 부들(갈대) 수초 (1 드로우콜 병합)
  const coastDecorGrp = new THREE.Group();
  const coastStoneCols = ['#d6cfc2', '#cbd5e1', '#a8a29e', '#b8b0a4', '#94a3b8'];
  for (let z = -96; z <= 96; z += 4.6) {
    // 선착장(-73..-63)과 아침식사 낚시터(-82..-74) 정면은 깔끔히 비워둠
    if ((z > -73 && z < -63) || (z > -82 && z < -74)) continue;
    const sX = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(z) : -92.0;
    const idx = Math.abs(Math.round(z));
    // 1) 물가/얕은 물속 반쯤 잠긴 둥근 다면체 조약돌
    const wetX = sX - 0.6 + (idx % 4) * 1.1;
    const wetY = getMiracleOpenWorldGroundHeight(wetX, z);
    const wetRad = 0.42 + (idx % 3) * 0.22;
    const wetStone = createLowPolyMesh(new THREE.DodecahedronGeometry(wetRad, 0), coastStoneCols[idx % coastStoneCols.length], wetX, wetY + wetRad * 0.28, z, false);
    wetStone.scale.set(1.32, 0.56, 1.12);
    wetStone.rotation.y = idx * 0.8;
    coastDecorGrp.add(wetStone);

    // 2) 해안 둑 단차 아래/위 바위 & 부들(갈대) 수초 군락
    if (idx % 2 === 0) {
      const bankX = sX + 4.3 + (idx % 3) * 0.7;
      const bankY = getMiracleOpenWorldGroundHeight(bankX, z + 1.1);
      if (typeof createShorelineCattailCluster === 'function') {
        const cat = createShorelineCattailCluster(0.88 + (idx % 3) * 0.14);
        cat.position.set(bankX, bankY - 0.04, z + 1.1);
        cat.rotation.y = idx * 0.65;
        coastDecorGrp.add(cat);
      }
    }
    if (idx % 3 === 1) {
      const dryX = sX + 2.4 + (idx % 2) * 1.2;
      const dryY = getMiracleOpenWorldGroundHeight(dryX, z - 1.2);
      const drySt = createLowPolyMesh(new THREE.DodecahedronGeometry(0.32 + (idx % 2) * 0.14, 0), coastStoneCols[(idx + 2) % coastStoneCols.length], dryX, dryY + 0.12, z - 1.2, false);
      drySt.scale.set(1.25, 0.52, 1.05);
      coastDecorGrp.add(drySt);
    }
  }
  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(coastDecorGrp, { registerWall: false, castShadow: false });
  }
  worldGroup.add(coastDecorGrp);

  // 확장된 서쪽 해변(곡선 해안선 판정은 canMoveTo에서 정밀 연동)을 포함한 안전 이동 경계
  currentMapRectBounds = {
    minX: -120.0,
    maxX:  105.5,
    minZ: -105.5,
    maxZ:  105.5
  };

  // 서쪽 바다 해안 비정형 소프트 로우폴리 선착장 다리(부두, x = -90, z = -68) 및 정박된 갈릴리 목선
  const pierGrp = (typeof createOrganicGalileePierGroup === 'function')
    ? createOrganicGalileePierGroup(12.8, 3.8, 41)
    : (() => {
        const g = new THREE.Group();
        g.add(createLowPolyMesh(new THREE.BoxGeometry(12.5, 0.35, 3.8), '#92400e', 0, 0.22, 0));
        return g;
      })();
  pierGrp.position.set(-90, 0.0, -68);
  worldGroup.add(pierGrp);
  platforms.push({ minX: -96.5, maxX: -83.5, minZ: -70.0, maxZ: -66.0, topY: 0.36 });

  const dockedBoat = createLowPolyGalileeBoat(0.95);
  if (window.isMiracleMultiplayerMode) {
    // 온라인 모드: 선착장 정면(-X, z=-68) 낚시줄·찌와 돛이 겹치지 않도록 선착장 북쪽 옆 깊은 바다로 이격 정박
    dockedBoat.position.set(-101.0, -0.38, -76.5);
    dockedBoat.rotation.y = Math.PI * 0.18;
  } else {
    dockedBoat.position.set(-99.5, -0.38, -68.0);
    dockedBoat.rotation.y = Math.PI * 0.15;
  }
  worldGroup.add(dockedBoat);
  miracleAmbientProps.push({ kind: 'boat', mesh: dockedBoat, baseY: -0.38, phase: 0.5 });

  // 북부~중부 순례길 위 돌판석 장식 (z = 22부터는 성전 입구 큰벽돌 포장이 이어짐 · 온라인 모드에서는 상점거리 바닥 구간 제외)
  for (let pz = -96; pz < 21; pz += 9) {
    if (window.isMiracleMultiplayerMode && pz >= -39 && pz <= 27) continue;
    const rx = getMiracleMainRoadCenterX(pz);
    const ry = getMiracleOpenWorldGroundHeight(rx, pz);
    for (let k = -1; k <= 1; k++) {
      const stone = createLowPolyMesh(
        new THREE.BoxGeometry(1.1, 0.06, 0.75),
        (pz + k) % 2 === 0 ? '#d6ccc2' : '#bfb3a2',
        rx + k * 1.35 + ((pz % 3) - 1) * 0.2,
        ry + 0.03,
        pz + (k * 0.4),
        false
      );
      stone.rotation.y = (pz * 0.15);
      worldGroup.add(stone);
    }
  }
}

// -------------------------------------------------------------------------
// 4. 길가 고대 유대 건축물 행렬 (인접 건물 옥상·2층 점프 이동이 가능한 클러스터 포함) & 생태계 스폰
// -------------------------------------------------------------------------
function isNearMpVillageZone(x, z, pad = 7.5) {
  if (!window.isMiracleMultiplayerMode) return false;
  if (Math.abs(x) < 16.5 && z > -38.5 && z < 26.5) return true; // 좁은 1세기 연접 상점 거리·2층 계단 전 구간 보호
  if (Math.hypot(x - 0.0, z + 31.8) < Math.max(6.0, pad)) return true; // 북쪽 아치 앞 중앙 게시판 광장
  if (Math.hypot(x + 32.0, z - 4.0) < Math.max(8.5, pad + 1.5)) return true; // 5단계 우물 연동 농사 밭
  if (Math.hypot(x + 68.0, z - 12.0) < Math.max(11.5, pad + 3.5)) return true; // 온라인 방목 언덕(십자가 언덕 옆) 보호
  if (Math.hypot(x - 0.0, z - 26.8) < Math.max(6.0, pad - 1.0)) return true; // 남쪽 성전 앞 진입로 보호
  if (Math.hypot(x + 50.0, z + 28.0) < Math.max(13.5, pad + 5.0)) return true; // 서북쪽 초대형 은혜의 거목 랜드마크 광장 보호
  if (Math.hypot(x - 0.0, z - 34.5) < Math.max(5.5, pad - 1.5)) return true; // 남쪽 성전 앞 진입 광장 비움
  if (Math.abs(x) < 22.0 && z > 39.5 && z < 86.5) return true; // 온라인 거대 성전산 기단·쌍둥이 계단·헌금 광장 보호
  if (x > -41.0 && x < -25.0 && z > 40.5 && z < 53.5) return true; // 온라인 마가의 다락방 구역 보호
  if (x > -31.5 && x < -10.5 && z > 89.5 && z < 103.5) return true; // 온라인 동산 빈 무덤 구역 보호
  if (x > 45.0 && x < 74.5 && z > 11.0 && z < 38.0) return true; // 반석 위의 집 + 잔치집 앞마당(문 밖 물항아리 포함) 증축 보호
  const backHouses = [
    { x: -19.5, z: -20.5 }, { x: 19.5, z: -20.5 },
    { x: -19.5, z:  11.5 }, { x: 19.5, z:  10.5 }
  ];
  for (let i = 0; i < backHouses.length; i++) {
    if (Math.hypot(x - backHouses[i].x, z - backHouses[i].z) < 6.5) return true;
  }
  const shopSpots = (window.MiracleMpVillage && Array.isArray(window.MiracleMpVillage.SHOPS_ORDER))
    ? window.MiracleMpVillage.SHOPS_ORDER.map(id => window.MiracleMpVillage.PROJECTS[id].pos)
    : [{ x: -8.3, z: -17.6 }, { x: 8.3, z: -17.6 }, { x: -8.3, z: 8.0 }, { x: 8.3, z: 8.0 }];
  for (let i = 0; i < shopSpots.length; i++) {
    if (Math.hypot(x - shopSpots[i].x, z - shopSpots[i].z) < pad) return true;
  }
  return false;
}
window.isNearMpVillageZone = isNearMpVillageZone;

function createSinglePlayerChestPlacement(wx, wz, rotY = 0, stackLevels = 1, openTop = false, seed = 901) {
  if (typeof window.createAncientWoodenChestGroup !== 'function') return null;
  const by = (typeof getBaseGroundHeight === 'function') ? getBaseGroundHeight(wx, wz) : getMiracleOpenWorldGroundHeight(wx, wz);
  const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
  const levels = Math.max(1, Math.min(3, Math.round(stackLevels || 1)));
  let topChestH = 0;

  for (let lv = 0; lv < levels; lv++) {
    const isTop = (lv === levels - 1);
    const ch = window.createAncientWoodenChestGroup({
      open: isTop ? Boolean(openTop) : false,
      scale: 1.0,
      seed: seed + lv * 17
    });
    const curY = by + lv * 0.84;
    ch.position.set(wx, curY, wz);
    ch.rotation.y = rotY;
    if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(ch);
    const chMeta = (ch.userData && ch.userData._ancientChest) ? ch.userData._ancientChest : { width: 1.18, depth: 0.78, height: 0.84 };
    topChestH = curY + chMeta.height + 0.02;
  }

  const hw = 0.68, hd = 0.48;
  const ac = Math.abs(cosY), as = Math.abs(sinY);
  const rx = hw * ac + hd * as;
  const rz = hw * as + hd * ac;
  if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
    platforms.push({ minX: wx - rx, maxX: wx + rx, minZ: wz - rz, maxZ: wz + rz, topY: topChestH });
  }
  if (!Array.isArray(window.miracleSingleWoodenChests)) window.miracleSingleWoodenChests = [];
  const rec = { x: wx, z: wz, by, topY: topChestH, levels, open: Boolean(openTop) };
  window.miracleSingleWoodenChests.push(rec);
  return rec;
}

function buildMiracleRoadsideVillagesAndForests() {
  if (Array.isArray(miracleWanderingActors)) {
    miracleWanderingActors.forEach(a => {
      if (a && a.label) try { a.label.remove(); } catch (e) {}
    });
  }
  miracleWanderingActors = [];
  window.miracleSingleWoodenChests = [];
  const isMpMode = Boolean(window.isMiracleMultiplayerMode);
  if (!isMpMode && typeof window !== 'undefined') {
    window.miracleClimbableLadders = [];
  }

  // 1세기 석조 상점 건물 4곳 (온라인 완공 상점 건물 이식 · 기존 가옥/도로/미션과 겹침 없이 정렬 배치)
  const singleShopSpecs = [
    { shopId: 'shop_milk',  x: -15.8, z: -68.5, yaw:  Math.PI * 0.5 },
    { shopId: 'shop_fish',  x:  14.2, z: -44.2, yaw: -Math.PI * 0.5 },
    { shopId: 'shop_grain', x: -15.0, z:  -0.5, yaw:  Math.PI * 0.5 },
    { shopId: 'shop_cloth', x:  16.0, z:  11.2, yaw: -Math.PI * 0.5 }
  ];
  const isNearSingleShopZone = (x, z, pad = 6.2) => {
    if (isMpMode) return false;
    for (let i = 0; i < singleShopSpecs.length; i++) {
      const s = singleShopSpecs[i];
      if (Math.hypot(x - s.x, z - s.z) < pad) return true;
      const frontX = s.x + Math.sin(s.yaw) * 2.5;
      const frontZ = s.z + Math.cos(s.yaw) * 2.5;
      if (Math.hypot(x - frontX, z - frontZ) < Math.max(4.0, pad - 1.8)) return true;
    }
    return false;
  };

  // 건물 간 최소 보행 통로(2.4m 이상)를 확보하여 건물 사이에 끼는 현상을 방지하고,
  // 예루살렘 성전 주변 건물은 충분히 뒤로 물러나 현실적인 광장 공간을 형성하도록 배치
  const roadsideBuildingSpecs = [
    // [클러스터 1: 북부 가나 서쪽 가옥 구간]
    { x: -16.5, z: -89.0, v: 1, yaw:  Math.PI / 2, sc: 0.98, m: 'stonebrick' },
    { x: -16.5, z: -79.2, v: 0, yaw:  Math.PI / 2, sc: 0.96 },
    // [클러스터 2: 북부 가나 동쪽 가옥 구간 — 외벽 계단 간 충분한 여유 간격 확보]
    { x:  13.5, z: -91.2, v: 3, yaw: -Math.PI / 2, sc: 0.98 },
    { x:  13.5, z: -79.2, v: 2, yaw: -Math.PI / 2, sc: 0.96, m: 'stonebrick' },
    { x:  13.5, z: -67.2, v: 0, yaw: -Math.PI / 2, sc: 0.95 },
    // [클러스터 3: 갈릴리 서쪽 길가 가옥]
    { x: -15.5, z: -57.5, v: 3, yaw:  Math.PI / 2, sc: 0.96, m: 'stonebrick' },
    { x: -15.5, z: -47.6, v: 0, yaw:  Math.PI / 2, sc: 0.96 },
    // [클러스터 4: 가버나움 중풍병자 집(22, -52) 주변 (넓은 골목 간격 확보 및 생선 가게와 여유 이격)]
    { x:  11.0, z: -56.5, v: 2, yaw:  0.0,         sc: 0.94 },
    { x:  35.5, z: -46.0, v: 1, yaw: -0.25,        sc: 0.98, m: 'stonebrick' },
    // [클러스터 5: 중북부 순례길 양옆 가옥 — 온라인 멀티플레이 모드에서는 통일된 1세기 상점 거리 구성을 위해 비움]
    ...(isMpMode ? [] : [
      { x: -15.0, z: -32.2, v: 1, yaw:  Math.PI / 2, sc: 0.98 },
      { x: -15.0, z: -22.2, v: 4, yaw:  Math.PI / 2, sc: 0.95, m: 'stonebrick' },
      { x:  15.0, z: -33.8, v: 3, yaw: -Math.PI / 2, sc: 0.98 },
      { x:  15.0, z: -20.2, v: 0, yaw: -Math.PI / 2, sc: 0.96 }
    ]),
    // [클러스터 6: 사마리아 · 여리고 입구 가옥 — 온라인 모드에서는 동측 상점 거리 확보 위해 일부 비움]
    ...(isMpMode ? [] : [
      { x:  16.0, z:  -9.2, v: 0, yaw: -Math.PI / 2, sc: 0.96, m: 'stonebrick' },
      { x:  16.0, z:   1.2, v: 3, yaw: -Math.PI / 2, sc: 0.98 }
    ]),
    { x:  52.5, z: -11.8, v: 1, yaw: -Math.PI / 2, sc: 0.98 },
    { x:  52.5, z:   1.6, v: 0, yaw: -Math.PI / 2, sc: 0.96, m: 'stonebrick' },
    // [기본맵 vs 멀티플레이 맵 구분]
    // 개인 기본맵에서는 원래 있던 인근 가옥 2채((52.5, 11.4), (72.0, 8.0))를 그대로 복구하고,
    // 온라인 멀티플레이 맵에서만 두 채를 비워 확장형 대형 반석 부지(63, 18)를 확보!
    ...(isMpMode ? [] : [
      { x: 52.5, z: 11.4, v: 2, yaw: -Math.PI / 2, sc: 0.95 },
      { x: 72.0, z:  8.0, v: 1, yaw: -1.15,        sc: 0.96, m: 'stonebrick' }
    ]),
    // [클러스터 7: 유대 광야 ~ 예루살렘 성문 앞 가옥 — 온라인 모드에서는 상점 거리 남측 구간 비움]
    ...(isMpMode ? [] : [
      { x: -15.0, z:  10.6, v: 0, yaw:  Math.PI / 2, sc: 0.96 },
      { x: -15.0, z:  24.2, v: 3, yaw:  Math.PI / 2, sc: 0.98, m: 'stonebrick' }
    ]),
    { x: -15.0, z:  36.6, v: 1, yaw:  Math.PI / 2, sc: 0.96 },
    { x:  15.5, z:  32.0, v: 2, yaw: -Math.PI / 2, sc: 0.95 },
    // [클러스터 8: 예루살렘 성전 외곽 거리 — 온라인에서는 마가의 다락방 배치 위해 -24.5, 42.5 생략]
    ...(isMpMode ? [] : [
      { x: -24.5, z:  42.5, v: 0, yaw:  Math.PI / 2, sc: 0.96, m: 'stonebrick' }
    ]),
    { x:  28.0, z:  44.0, v: 1, yaw: -Math.PI / 2, sc: 0.98 },
    { x:  29.0, z:  55.2, v: 3, yaw: -Math.PI / 2, sc: 0.98, m: 'stonebrick' },
    { x:  35.5, z:  68.5, v: 4, yaw: -Math.PI / 2, sc: 0.96 },
    { x:  35.5, z:  79.2, v: 1, yaw: -Math.PI / 2, sc: 0.98 },

    // [신규 추가: 넓은 공터에 배치한 비정형 벽돌 조적 건물들]
    { x: -36.0, z: -72.0, v: 1, yaw:  0.45,        sc: 0.96, m: 'stonebrick' },
    { x: -52.0, z: -66.0, v: 2, yaw:  0.85,        sc: 0.94, m: 'stonebrick' },
    { x:  40.0, z: -60.0, v: 0, yaw: -0.60,        sc: 0.96, m: 'stonebrick' },
    { x:  64.0, z: -44.0, v: 3, yaw: -0.95,        sc: 0.96, m: 'stonebrick' },
    { x: -30.0, z: -32.0, v: 2, yaw:  0.55,        sc: 0.95, m: 'stonebrick' },
    { x: -44.0, z:  -8.0, v: 0, yaw:  1.15,        sc: 0.95, m: 'stonebrick' },
    { x:  70.0, z:  -8.0, v: 1, yaw: -1.35,        sc: 0.96, m: 'stonebrick' },
    { x: -28.0, z:  30.0, v: 4, yaw:  0.75,        sc: 0.95, m: 'stonebrick' },
    { x:  48.0, z:  44.0, v: 1, yaw: -0.80,        sc: 0.96, m: 'stonebrick' }
  ];

  roadsideBuildingSpecs.forEach(b => {
    addJudeanRoadsideBuilding(b.x, b.z, b.v, b.yaw, b.sc, false, b.m || 'plaster');
  });

  createLowPolyWoodenCart(-9.5, -48, 0.25);
  if (!isMpMode) {
    createLowPolyWoodenCart( 9.8,  -8, -0.35);
    createOrganicStreetPropCluster(-10.4, -26.5,  0.2, 33);
    createOrganicStreetPropCluster( 10.6, -24.5, -0.3, 44);
    // 싱글 오픈월드에 1세기 석조 상점 건물 4종(온라인 완공 상점 이식) 배치 · 가용 불가 시 가판대 폴백
    singleShopSpecs.forEach((s, idx) => {
      if (typeof window.createFirstCenturyStoneShopBuilding === 'function') {
        window.createFirstCenturyStoneShopBuilding(s.shopId, {
          x: s.x,
          z: s.z,
          yaw: s.yaw,
          skipSideWalls: false
        });
      } else {
        createStandaloneMarketStall(s.x, s.z, s.yaw, idx, idx !== 1, 301 + idx * 16);
      }
    });

    // 일부 가옥(계단 없는 v:4 가옥) 옆 밟고 올라가는 3단 나무 보관함 더미 (가옥 플랫폼 AABB 바깥 외벽 밀착 배치)
    [
      { baseX: -11.15, baseZ: -22.2, yaw:  Math.PI * 0.5, seed: 840 },
      { baseX:  31.60, baseZ:  68.5, yaw: -Math.PI * 0.5, seed: 860 },
      { baseX: -22.65, baseZ:  30.0, yaw:  Math.PI * 0.5, seed: 880 }
    ].forEach((hs) => {
      const cy = Math.cos(hs.yaw), sy = Math.sin(hs.yaw);
      const toW = (lx, lz) => [hs.baseX + lx * cy + lz * sy, hs.baseZ - lx * sy + lz * cy];
      const [s1x, s1z] = toW( 1.15, 0.0);
      const [s2x, s2z] = toW( 0.0,  0.0);
      const [s3x, s3z] = toW(-1.15, 0.0);
      createSinglePlayerChestPlacement(s1x, s1z, hs.yaw, 1, true,  hs.seed + 1);
      createSinglePlayerChestPlacement(s2x, s2z, hs.yaw, 2, false, hs.seed + 5);
      createSinglePlayerChestPlacement(s3x, s3z, hs.yaw, 3, false, hs.seed + 9);
    });
  }
  createLowPolyWoodenCart(-9.2,  30, 0.18);
  createOrganicStreetPropCluster(-10.8, -82.0,  0.4, 11);
  createOrganicStreetPropCluster(  8.8, -74.0, -0.5, 22);
  createOrganicStreetPropCluster(-10.4,  20.0,  0.5, 55);
  createOrganicStreetPropCluster( 23.0,  49.0, -0.4, 66);
  // 짐을 실은 당나귀들은 정지 프롭이 아니라 마을 길가를 살아 움직이며 순찰하도록 wanderingConfigs로 이동 배치!

  if (typeof addLowPolyCanopyTree === 'function') {
    [[74, -92, 1.35], [98, -76, 1.35], [-48, -32, 1.25], [58, -22, 1.25], [94, 68, 1.30]].forEach(([tx, tz, sc]) => {
      if (isNearSowerFarmPlot(tx, tz, 9.0)) return;
      if (isNearMustardPlot(tx, tz, 6.5)) return;
      if (isNearMpVillageZone(tx, tz, 7.5)) return;
      if (isNearSingleCoastalBuilderZone(tx, tz, 1.5)) return;
      const m = addLowPolyCanopyTree(tx, tz, sc, true);
      if (typeof recordMiracleWorldTree === 'function') recordMiracleWorldTree(tx, tz, 'canopy', sc);
      registerMiracleHarvestNode('wood', tx, tz, m, sc);
    });
  }

  const tombClearX = isMpMode ? -20.7 : -22.0;
  const tombClearZ = isMpMode ? 95.3 : 91.0;

  const oliveSpots = [
    [-42, -88], [-26, -88], [26, -84], [48, -88], [66, -98], [100, -92],
    [56, -54],  [96, -58],  [82, -100],[44, -72], [28, -66], [100, -72],
    [-38, -42], [28, -40],  [52, -36], [76, -40], [94, -28], [-56, -28],
    [-64, -16], [28, -18],  [68, -18], [92,  -4], [84,  18], [-48,   4],
    [-54,  28], [-38,  36], [36,  38], [62,  42], [94,  46], [ 98,  66],
    [68,   82], [92,   88], [76,  96], [48,  94], [-48, 92], [-32,  98],
    [-82,  48], [-86,  66], [-38, 60], [32,  98], [  4, 98],
    // [멀티플레이 자원 채집용 추가 외곽 나무 숲]
    [-62, -92], [-22, -96], [18, -96], [56, -96], [92, -84], [96, -44],
    [96,  -16], [96,    8], [95,  28], [96,  56], [88,  96], [62,  98],
    [22,   98], [-64,  96], [-86, 26], [-84, -46], [82,  36], [42,  60]
  ];
  oliveSpots.forEach(([tx, tz], i) => {
    // 예수님 동산 무덤 반경 13.5m, 씨 뿌리기 산기슭 밭 반경 9m, 확장 반석 부지(63, 18) 반경 13.5m 이내에는 배치 금지
    if (Math.hypot(tx - tombClearX, tz - tombClearZ) < 13.5) return;
    if (isNearSowerFarmPlot(tx, tz, 9.0)) return;
    if (isNearMustardPlot(tx, tz, 6.2)) return;
    if (isNearMpVillageZone(tx, tz, 7.5)) return;
    if (isNearSingleCoastalBuilderZone(tx, tz, 1.5)) return;
    if (Math.hypot(tx - 63, tz - 18) < 13.5) return;
    const sc = 1.0 + (i % 3) * 0.18;
    const m = addLowPolyOliveTree(tx, tz, sc, true);
    registerMiracleHarvestNode('wood', tx, tz, m, sc);
  });

  const cypressSpots = [
    [-32, -98], [-12, -100], [ 8, -98], [28, -98], [64, -100], [98, -98],
    [-78, -36], [-72,  -22], [-80, -4], [-78, 26], [-82,  42],
    [-82,  72], [-78,   90], [-56, 96], [-40, 98], [-10, 100],
    [ 98,  28], [100,   48], [ 98, 82], [ 58, 98], [ 38, -88], [46, -94],
    // [멀티플레이 자원 채집용 추가 외곽 측백/소나무]
    [-58, -98], [-2, -99], [76, -98], [99, -62], [99, -10], [99, 14],
    [99,   38], [96,  72], [82,  99], [40,  99], [14,  99], [-68, 98]
  ];
  cypressSpots.forEach(([cx, cz], i) => {
    if (Math.hypot(cx - tombClearX, cz - tombClearZ) < 13.5) return;
    if (isNearSowerFarmPlot(cx, cz, 9.0)) return;
    if (isNearMustardPlot(cx, cz, 6.2)) return;
    if (isNearMpVillageZone(cx, cz, 7.5)) return;
    if (isNearSingleCoastalBuilderZone(cx, cz, 1.5)) return;
    if (Math.hypot(cx - 63, cz - 18) < 13.5) return;
    const sc = 0.95 + (i % 3) * 0.22;
    const m = addLowPolyCypressPineTree(cx, cz, sc, true);
    registerMiracleHarvestNode('wood', cx, cz, m, sc);
  });

  const palmSpots = [
    [-76, -72], [-72, -82], [-68, -56], [-74, -40], [-76, -14],
    [ 62,   2], [ 36,  14], [ -8,  42], [  8,  42]
  ];
  palmSpots.forEach(([px, pz], i) => {
    if (Math.hypot(px - tombClearX, pz - tombClearZ) < 13.5) return;
    if (isNearSowerFarmPlot(px, pz, 9.0)) return;
    if (isNearMustardPlot(px, pz, 6.2)) return;
    if (isNearMpVillageZone(px, pz, 7.5)) return;
    if (isNearSingleCoastalBuilderZone(px, pz, 1.5)) return;
    if (Math.hypot(px - 63, pz - 18) < 13.5) return;
    const sc = 1.05 + (i % 2) * 0.18;
    const m = addLowPolyPalmTree(px, pz, sc, true);
    registerMiracleHarvestNode('wood', px, pz, m, sc);
  });

  const cactusSpots = [
    [-54, -8], [-60,  2], [-56, 18], [-74,  8], [-64, 28],
    [ -4, 18], [ 28, 28], [ 48, 30], [-42, 24], [ 72, 26]
  ];
  cactusSpots.forEach(([sx, sz], i) => {
    if (isNearSowerFarmPlot(sx, sz, 8.0)) return;
    if (isNearMustardPlot(sx, sz, 6.0)) return;
    if (isNearMpVillageZone(sx, sz, 7.5)) return;
    if (isNearSingleCoastalBuilderZone(sx, sz, 1.0)) return;
    if (Math.hypot(sx - 63, sz - 18) < 13.0) return;
    addLowPolyCactusAndScrub(sx, sz, 0.9 + (i % 3) * 0.15);
  });

  const rockSpots = [
    [66, -88, 1.7], [96, -68, 2.0], [-36, -48, 1.5], [34, -26, 1.6],
    [-44, -16, 1.8], [-58,  8, 2.1], [-74, 18, 1.9], [88, -14, 2.0],
    [12,  14, 1.6], [48,  18, 1.8], [-48, 72, 2.2], [-76, 74, 2.0],
    [72,  62, 1.7], [94,  68, 1.9], [-30, 88, 1.8]
  ];
  rockSpots.forEach(([rx, rz, rad], idx) => {
    if (Math.hypot(rx - tombClearX, rz - tombClearZ) < 13.0) return;
    if (isNearSowerFarmPlot(rx, rz, 8.0)) return;
    if (isNearMustardPlot(rx, rz, 6.0)) return;
    if (isNearMpVillageZone(rx, rz, 7.5)) return;
    if (Math.hypot(rx - 63, rz - 18) < 12.0) return;
    if (Math.abs(rx - getMiracleMainRoadCenterX(rz)) < 7.2) return;
    if (isNearSingleShopZone(rx, rz, 6.2)) return;
    if (isNearSingleCoastalBuilderZone(rx, rz, 1.5)) return;
    const m = addLowPolyRock(rx, rz, rad, 0.78, idx % 2 === 0 ? '#94a3b8' : '#8c8275', true);
    registerMiracleHarvestNode('stone', rx, rz, m, rad);
  });

  // [멀티플레이 돌 채집용 오픈월드 외곽 큼직한 바위 26개 추가 배치 (산기슭·외곽 능선)]
  const outerGiantBoulders = [
    [-68, -96, 2.6], [-54, -98, 2.4], [-18, -99, 2.5], [14, -99, 2.6], [30, -96, 2.3],
    [60, -96, 2.7],  [78, -96, 2.5],  [98, -86, 2.8],  [98, -62, 2.6], [96, -42, 2.7],
    [98, -14, 2.6],  [96,   2, 2.8],  [96,  20, 2.5],  [95,  36, 2.7], [96,  54, 2.6],
    [96,  78, 2.8],  [84,  96, 2.6],  [66,  96, 2.5],  [46,  98, 2.7], [24,  96, 2.4],
    [ -2, 98, 2.5],  [-44, 96, 2.7],  [-62, 96, 2.5],  [-86, 56, 2.4], [-86, -24, 2.3],
    [ 84,  28, 2.4]
  ];
  outerGiantBoulders.forEach(([bx, bz, brad], idx) => {
    if (isNearSowerFarmPlot(bx, bz, 9.5)) return;
    if (isNearMustardPlot(bx, bz, 6.2)) return;
    if (Math.hypot(bx + 22, bz - 91) < 13.0) return;
    if (isNearSingleCoastalBuilderZone(bx, bz, 1.5)) return;
    if (Math.hypot(bx - 63, bz - 18) < 12.5) return;
    const col = idx % 3 === 0 ? '#94a3b8' : (idx % 3 === 1 ? '#78716c' : '#a8a29e');
    const m = addLowPolyRock(bx, bz, brad, 0.88, col, true);
    registerMiracleHarvestNode('stone', bx, bz, m, brad);
  });

  if (typeof addLowPolyWildflowerCluster === 'function') {
    for (let f = 0; f < 60; f++) {
      const fx = -74 + ((f * 41) % 170);
      const fz = -96 + ((f * 59) % 192);
      if (Math.abs(fx - getMiracleMainRoadCenterX(fz)) < 5.5) continue;
      if (isNearMpVillageZone(fx, fz, 7.0)) continue;
      if (isNearSingleShopZone(fx, fz, 6.2)) continue;
      if (isNearSingleCoastalBuilderZone(fx, fz, 0.5)) continue;
      addLowPolyWildflowerCluster(fx, fz, 0.95 + (f % 3) * 0.18);
    }
  }

  const wanderingConfigs = [
    { kind: 'person', preset: 'villager', x:  -2, z: -74, rad: 10.0, spd: 1.9 },
    { kind: 'person', preset: 'woman',    x:   5, z: -52, rad: 9.0,  spd: 1.8 },
    { kind: 'person', preset: 'villager', x:  22, z: -60, rad: 8.5,  spd: 1.9 },
    { kind: 'person', preset: 'child',    x:  28, z: -42, rad: 7.0,  spd: 2.3 },
    { kind: 'person', preset: 'villager', x:  58, z: -70, rad: 9.0,  spd: 1.8 },
    { kind: 'person', preset: 'woman',    x:  78, z: -76, rad: 8.0,  spd: 1.7 },
    isMpMode
      ? { kind: 'person', preset: 'villager', x: -15.5, z: -36.0, rad: 6.0, spd: 2.0 }
      : { kind: 'person', preset: 'villager', x:  -3,   z: -22,   rad: 10.0, spd: 2.0 },
    isMpMode
      ? { kind: 'person', preset: 'villager', x:  15.5, z: -36.0, rad: 6.0, spd: 1.9 }
      : { kind: 'person', preset: 'villager', x:   2,   z:   0,   rad: 9.5, spd: 1.9 },
    { kind: 'person', preset: 'woman',    x: -22, z:  -6, rad: 8.0,  spd: 1.8 },
    { kind: 'person', preset: 'villager', x:  34, z:   2, rad: 8.5,  spd: 2.0 },
    isMpMode
      ? { kind: 'person', preset: 'villager', x:  -6.0, z:  28.5, rad: 5.5, spd: 1.9 }
      : { kind: 'person', preset: 'villager', x:  -2,   z:  26,   rad: 9.5, spd: 1.9 },
    isMpMode
      ? { kind: 'person', preset: 'woman',    x:   6.5, z:  37.5, rad: 5.0, spd: 1.8 }
      : { kind: 'person', preset: 'woman',    x:   4,   z:  56,   rad: 9.0, spd: 1.8 },
    isMpMode
      ? { kind: 'person', preset: 'villager', x: -26.5, z:  72.0, rad: 7.0, spd: 1.9 }
      : { kind: 'person', preset: 'villager', x: -10,   z:  66,   rad: 8.5, spd: 1.9 },
    isMpMode
      ? { kind: 'person', preset: 'child',    x:  24.5, z:  66.0, rad: 5.5, spd: 2.2 }
      : { kind: 'person', preset: 'child',    x:  12,   z:  60,   rad: 7.0, spd: 2.2 },
    { kind: 'deer',   x: -56, z: -52, rad: 9.0, spd: 2.1 },
    { kind: 'deer',   x:  64, z: -86, rad: 9.0, spd: 2.1 },
    { kind: 'deer',   x:  92, z: -66, rad: 8.5, spd: 2.0 },
    isMpMode
      ? { kind: 'deer',   x: -62, z: -42, rad: 7.5, spd: 2.0 }
      : { kind: 'deer',   x: -42, z: -24, rad: 8.5, spd: 2.0 },
    { kind: 'deer',   x:  72, z:  42, rad: 9.0, spd: 2.1 },
    { kind: 'deer',   x:  82, z:  84, rad: 8.5, spd: 2.0 },
    { kind: 'sheep',  x: -54, z:   4, rad: 8.0, spd: 1.6 },
    { kind: 'sheep',  x: -60, z:  18, rad: 8.0, spd: 1.6 },
    { kind: 'sheep',  x:  48, z: -58, rad: 7.5, spd: 1.5 },
    { kind: 'sheep',  x:  76, z: -90, rad: 7.5, spd: 1.5 },
    { kind: 'sheep',  x: -46, z:  44, rad: 7.5, spd: 1.6 },
    { kind: 'sheep',  x:  56, z:  64, rad: 7.5, spd: 1.6 },
    // 짐을 실은 당나귀 4마리: 온라인 모드에서는 상점 거리·거대 성전산 밖 외곽 길가와 광장으로 안전 배치
    isMpMode
      ? { kind: 'donkey', x:  15.0, z:  -5.0, rad: 7.0, spd: 1.75 }
      : { kind: 'donkey', x:   6.8, z: -24.0, rad: 10.5, spd: 1.75 },
    isMpMode
      ? { kind: 'donkey', x: -15.0, z:  -5.0, rad: 7.0, spd: 1.65 }
      : { kind: 'donkey', x:  -7.2, z:  16.0, rad: 10.5, spd: 1.65 },
    isMpMode
      ? { kind: 'donkey', x:   5.5, z:  29.0, rad: 5.5, spd: 1.60 }
      : { kind: 'donkey', x:   8.0, z:  54.0, rad: 9.5, spd: 1.60 },
    isMpMode
      ? { kind: 'donkey', x:  -5.5, z: -39.5, rad: 7.0, spd: 1.70 }
      : { kind: 'donkey', x:  -6.8, z: -40.0, rad: 10.0, spd: 1.70 }
  ];

  const outerPersonNames = [
    '안드레', '리브가', '바나바', '디모데', '빌립', '에스더', '아굴라',
    '실라', '나오미', '오네시모', '가이오', '루디아', '두기고', '다니엘'
  ];
  let personSeq = 0;

  wanderingConfigs.forEach((wc, idx) => {
    let sx = wc.x, sz = wc.z;
    if (isMpMode && typeof isMiracleNpcPointClear === 'function' && !isMiracleNpcPointClear(sx, sz, 0.70)) {
      const safe = findSafeOpenWorldOutdoorPoint(sx, sz, 1.0);
      sx = safe.x;
      sz = safe.z;
    }
    const by = getMiracleOpenWorldGroundHeight(sx, sz);
    const isPerson = wc.kind === 'person';
    const personIdx = isPerson ? personSeq++ : -1;
    const personName = isPerson ? (outerPersonNames[personIdx] || `이웃${personIdx + 1}`) : null;
    let mesh;
    if (isPerson) {
      mesh = createLowPolyPersonMesh(wc.preset, idx + 20);
    } else if (typeof createLowPolyAnimalMesh === 'function') {
      mesh = createLowPolyAnimalMesh(wc.kind, 1.0);
    } else {
      mesh = createSingleAnimal('sheep');
    }
    mesh.position.set(sx, by, sz);
    worldGroup.add(mesh);

    let lbl = null;
    if (isPerson && personName && typeof createWorldLabel === 'function') {
      lbl = createWorldLabel(`🙂 ${personName}`);
      if (lbl) lbl.style.opacity = '0';
    }

    miracleWanderingActors.push({
      kind: wc.kind,
      isAnimal: !isPerson,
      isPackDonkey: wc.kind === 'donkey',
      isOuterVillager: isPerson,
      manageWalkLabel: isPerson,
      name: personName,
      label: lbl,
      mesh,
      homeX: sx,
      homeZ: sz,
      targetX: sx + (Math.random() - 0.5) * wc.rad,
      targetZ: sz + (Math.random() - 0.5) * wc.rad,
      radius: wc.rad,
      speed: wc.spd,
      heading: Math.random() * Math.PI * 2,
      waitTimer: wc.kind === 'donkey' ? 0 : (idx % 3) * 0.8,
      phase: idx * 0.9,
      marketState: 'home',
      marketWaypoints: [],
      marketStayTimer: 0,
      marketBrowseTimer: 0,
      marketRevisitCooldown: isPerson ? (4.0 + (personIdx % 5) * 2.5) : 0,
      marketTargetShopId: null,
      marketHopTimer: 0,
      marketWaitTimer: 0,
      marketWanderX: 0,
      marketWanderZ: -5.0,
      marketLaneX: isPerson ? (((personIdx % 2 === 0) ? -1 : 1) * (0.65 + (personIdx % 3) * 0.55)) : 0,
      isActiveBuyer: false
    });
  });
  window.miracleWanderingActors = miracleWanderingActors;

  if (typeof buildMiracleOuterMountainIsraelFlora === 'function') {
    buildMiracleOuterMountainIsraelFlora();
  }
}

// -------------------------------------------------------------------------
// 4-B. [외곽 산 경계 자연화] 북·동·남 외곽 산맥 및 전이 구릉에 1세기 이스라엘 식생 6종 식재
//      (올리브나무 · 무화과나무 · 대추야자 · 우슬초 · 아네모네 · 케이퍼/거친 풀)
// -------------------------------------------------------------------------
function buildMiracleOuterMountainIsraelFlora() {
  if (typeof window.createIsraelOliveTreeGroup !== 'function') return;

  const floraGrp = new THREE.Group();
  const hashF = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  const canPlaceFlora = (x, z) => {
    const shoreX = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(z) : -92.0;
    if (x < shoreX + 8.5) return false;
    if (Math.abs(x - getMiracleMainRoadCenterX(z)) < 8.5) return false;
    if (Math.abs(x) < 26 && z > 42 && z < 92) return false; // 예루살렘 성전 광장
    if (Math.hypot(x + 22, z - 92) < 15.0) return false;   // 빈 무덤
    if (Math.hypot(x - 88, z + 82) < 8.0) return false;    // 벳새다 언덕 정상 비움
    if (Math.hypot(x - 88, z - 74) < 8.5) return false;    // 감람산 승천 정상 비움
    if (Math.hypot(x + 62, z - 78) < 11.5) return false;   // 골고다 세 십자가 주변
    if (Math.hypot(x - 63, z - 18) < 13.5) return false;   // 반석 건축지
    if (typeof isNearSowerFarmPlot === 'function' && isNearSowerFarmPlot(x, z, 10.5)) return false;
    if (typeof isNearMustardPlot === 'function' && isNearMustardPlot(x, z, 6.2)) return false;
    if (typeof isNearMpVillageZone === 'function' && isNearMpVillageZone(x, z, 7.5)) return false;
    if (isNearSingleCoastalBuilderZone(x, z, 2.0)) return false;
    const bethZ = -52 - Math.max(0, Math.min(1, (x - 6) / 82)) * 30 + Math.sin(x * 0.08) * 3.2;
    if (x >= 2 && x <= 92 && Math.abs(z - bethZ) < 5.2) return false;
    if (x >= 10 && x <= 92 && Math.abs(z - (58 + (x - 10) * 0.2)) < 5.2) return false;
    return true;
  };

  const spawnSpecimen = (kind, fx, fz, sc, seed) => {
    if (!canPlaceFlora(fx, fz)) return;
    const fy = getMiracleOpenWorldGroundHeight(fx, fz);
    if (fy < 0.25) return;

    let item = null;
    if (kind === 'olive') item = window.createIsraelOliveTreeGroup(sc, seed);
    else if (kind === 'fig') item = window.createIsraelFigTreeGroup(sc, seed);
    else if (kind === 'palm' && typeof window.createIsraelDatePalmGroup === 'function') item = window.createIsraelDatePalmGroup(sc, seed);
    else if (kind === 'hyssop' && typeof window.createIsraelHyssopShrubGroup === 'function') item = window.createIsraelHyssopShrubGroup(sc, seed);
    else if (kind === 'anemone' && typeof window.createIsraelAnemoneClusterGroup === 'function') item = window.createIsraelAnemoneClusterGroup(sc, seed);
    else if (typeof window.createIsraelCaperAndGrassGroup === 'function') item = window.createIsraelCaperAndGrassGroup(sc, seed);

    if (!item) return;
    item.position.set(fx, fy - 0.08, fz);
    item.rotation.y = hashF(seed, 19.3) * Math.PI * 2;
    floraGrp.add(item);

    // 플레이어가 걸어 들어갈 수 있는 경계(±104.5) 안쪽 큰 나무만 충돌체 등록
    const isTree = (kind === 'olive' || kind === 'fig' || kind === 'palm');
    if (isTree && Math.abs(fx) <= 104.5 && Math.abs(fz) <= 104.5) {
      colliders.push({ minX: fx - 0.55 * sc, maxX: fx + 0.55 * sc, minZ: fz - 0.55 * sc, maxZ: fz + 0.55 * sc });
    }
  };

  let seedCounter = 700;
  const pickEdgeKind = (r) => {
    if (r < 0.24) return 'olive';
    if (r < 0.40) return 'fig';
    if (r < 0.50) return 'palm';
    if (r < 0.68) return 'hyssop';
    if (r < 0.82) return 'anemone';
    return 'caper';
  };
  const pickTransitionUnderstory = (r) => {
    if (r < 0.36) return 'hyssop';
    if (r < 0.66) return 'anemone';
    if (r < 0.90) return 'caper';
    return 'olive';
  };

  // 1) 동쪽 외곽 산맥 및 전이 능선 (x: 94 ~ 142, z: -132 ~ +132)
  for (let i = 0; i < 64; i++) {
    seedCounter += 13;
    const t = i / 63;
    const fz = -128 + t * 256 + (hashF(i, 3.1) - 0.5) * 9.0;
    const band = (i % 3);
    const fx = (band === 0 ? 96 : band === 1 ? 112 : 128) + (hashF(i, 7.7) - 0.5) * 14.0;
    const kind = (band === 0 && hashF(i, 11.2) > 0.35)
      ? pickTransitionUnderstory(hashF(i, 13.7))
      : pickEdgeKind(hashF(i, 17.9));
    const sc = (kind === 'olive' || kind === 'fig' || kind === 'palm')
      ? 0.92 + hashF(i, 21.1) * 0.42
      : 0.90 + hashF(i, 23.3) * 0.45;
    spawnSpecimen(kind, fx, fz, sc, seedCounter);
  }

  // 2) 북쪽 외곽 산맥 및 전이 능선 (x: -74 ~ +118, z: -96 ~ -142)
  for (let i = 0; i < 52; i++) {
    seedCounter += 17;
    const t = i / 51;
    const fx = -72 + t * 188 + (hashF(i, 4.3) - 0.5) * 8.5;
    const band = (i % 3);
    const fz = (band === 0 ? -97 : band === 1 ? -113 : -130) - (hashF(i, 8.9) - 0.5) * 12.0;
    const kind = (band === 0 && hashF(i, 12.4) > 0.35)
      ? pickTransitionUnderstory(hashF(i, 15.1))
      : pickEdgeKind(hashF(i, 19.7));
    const sc = (kind === 'olive' || kind === 'fig' || kind === 'palm')
      ? 0.92 + hashF(i, 25.3) * 0.42
      : 0.90 + hashF(i, 27.1) * 0.45;
    spawnSpecimen(kind, fx, fz, sc, seedCounter);
  }

  // 3) 남쪽 외곽 산맥 및 전이 능선 (x: -98 ~ +118, z: +96 ~ +142)
  for (let i = 0; i < 54; i++) {
    seedCounter += 19;
    const t = i / 53;
    const fx = -96 + t * 212 + (hashF(i, 5.7) - 0.5) * 8.5;
    const band = (i % 3);
    const fz = (band === 0 ? 97 : band === 1 ? 113 : 130) + (hashF(i, 9.3) - 0.5) * 12.0;
    const kind = (band === 0 && hashF(i, 14.2) > 0.35)
      ? pickTransitionUnderstory(hashF(i, 16.5))
      : pickEdgeKind(hashF(i, 22.9));
    const sc = (kind === 'olive' || kind === 'fig' || kind === 'palm')
      ? 0.92 + hashF(i, 29.1) * 0.42
      : 0.90 + hashF(i, 31.7) * 0.45;
    spawnSpecimen(kind, fx, fz, sc, seedCounter);
  }

  // 4) 내륙 산기슭 경계 언덕 사면 관목·야생화 포켓 보강 (자연스러운 연결감)
  const foothillPockets = [
    [78, -62], [68, -74], [84, -42], [86, 48], [72, 68], [58, 84],
    [-46, 52], [-42, 72], [-76, 56], [-32, -88], [32, -88], [46, -86]
  ];
  foothillPockets.forEach(([px, pz], idx) => {
    for (let k = 0; k < 3; k++) {
      seedCounter += 23;
      const ox = (hashF(idx * 3 + k, 1.7) - 0.5) * 10.5;
      const oz = (hashF(idx * 3 + k, 6.1) - 0.5) * 10.5;
      const kind = pickTransitionUnderstory(hashF(idx + k, 9.8));
      spawnSpecimen(kind, px + ox, pz + oz, 0.88 + hashF(k, idx) * 0.36, seedCounter);
    }
  });

  if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
    mergeStaticLowPolyGroupToVertexColor(floraGrp, { registerWall: false, castShadow: true });
  }
  worldGroup.add(floraGrp);
}
// =========================================================================
// [ep4_miracle_world.js - 파트 2/3] 랜드마크(새 예루살렘 성전 단지 통합) · 순차 빛기둥(1→2→3) · 무릎 높이 빛의 원 · 17종 이벤트
// =========================================================================

// -------------------------------------------------------------------------
// 4-0. [고증 고도화] 헤롯 성전 복합 단지 (z = 46 외곽 성문 ~ z = 72 성소 본관)
//      - 돋을새김 마름돌(Herodian Ashlar) 텍스처 · 문짝 없는 3단 계단식 대리석 포털 · 니카노르 문루 · 사방 망대/성가퀴
//      - 텍스처드 메쉬 그룹 병합으로 드로우콜 최소화 및 wallMeshes 등록 유지
// -------------------------------------------------------------------------
function buildLowPolyJerusalemTempleComplex() {
  const cSandBase   = '#dfc79e'; // 하단 사암 기단
  const cSandDark   = '#cfa972'; // 단차 몰딩·계단·어두운 사암
  const cCourtWall  = '#f4ead6'; // 안뜰 성벽·망루 마름돌
  const cHerodTrim  = '#dec69c'; // 돌림띠·코니스·벽기둥
  const cHerodBoss  = '#e8d9bd'; // 하단 옹벽 돋을새김 마름돌
  const cWhiteWarm  = '#faf7f0'; // 성소 본관 순백색 대리석
  const cWhiteShade = '#e8e0d2'; // 본관 기둥·부조 음영
  const cGoldMain   = '#eab308'; // 황금 문·프리즈·기둥머리
  const cGoldBright = '#facc15'; // 지붕 황금 왕관 뿔·연꽃 주두
  const cBronze     = '#92400e'; // 야긴/보아스 청동 기둥·화로
  const cCrimson    = '#991b1b'; // 성소 붉은 휘장
  const cDarkVoid   = '#23170f'; // 어두운 아치·총안 쌍창 내부

  const makeOrgBox = (target, w, h, d, col, x, y, z, seed, irr = 0.032, taper = 0.96, seg = 2) => {
    const geo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(w, h, d, seed, irr, taper, seg)
      : new THREE.BoxGeometry(w, h, d);
    const m = createLowPolyMesh(geo, col, x, y, z, true);
    target.add(m);
    return m;
  };
  const mkBrickBox = (target, w, h, d, col, x, y, z, cast = true) => {
    const m = createLowPolyMesh(new THREE.BoxGeometry(w, h, d), col, x, y, z, cast);
    target.add(m);
    return m;
  };
  const mergeHerod = (typeof window.mergeTexturedHerodStoneGroup === 'function') ? window.mergeTexturedHerodStoneGroup : null;

  // =======================================================================
  // [A] 남부 초입 외곽 성문 & 헤롯식 마름돌 성벽·망대 (z = 46 라인)
  //     - 중앙(x = -2.7 ~ +2.7)은 플레이어가 성전 바깥뜰로 걸어 들어가는 개방형 성문 통로
  // =======================================================================
  const gateY = getMiracleOpenWorldGroundHeight(0, 46);
  const outerGateGrp = new THREE.Group();
  const outerRetainingGrp = new THREE.Group();
  const outerAshlarGrp = new THREE.Group();
  const outerTrimGrp = new THREE.Group();

  // 좌·우 성문 안쪽 방형 망대(±4.0) + 바깥쪽 코너 망대(±10.2) — 코너 마름돌·이중 코니스·쌍창·8성가퀴
  [-4.0, 4.0].forEach((tx) => {
    if (typeof window.addHerodWatchtower === 'function') {
      window.addHerodWatchtower(outerAshlarGrp, outerTrimGrp, {
        x: tx, z: 0, baseY: 0, width: 2.6, depth: 2.6, height: 5.25,
        color: cCourtWall, trimColor: cHerodTrim, quoinColor: cHerodBoss, voidColor: cDarkVoid,
        addQuoins: true, addWindows: true, windowFaces: ['N', 'S', 'E', 'W'], merlonsPerSide: 3, merlonH: 0.48
      });
    } else {
      makeOrgBox(outerAshlarGrp, 2.55, 5.2, 2.55, cCourtWall, tx, 2.6, 0, 610);
    }
  });
  [-10.2, 10.2].forEach((ox) => {
    if (typeof window.addHerodWatchtower === 'function') {
      window.addHerodWatchtower(outerAshlarGrp, outerTrimGrp, {
        x: ox, z: 0, baseY: 0, width: 2.45, depth: 2.45, height: 4.90,
        color: cCourtWall, trimColor: cHerodTrim, quoinColor: cHerodBoss, voidColor: cDarkVoid,
        addQuoins: true, addWindows: true, windowFaces: ['N', 'S', 'E', 'W'], merlonsPerSide: 3, merlonH: 0.46
      });
    } else {
      makeOrgBox(outerAshlarGrp, 2.40, 4.85, 2.40, cCourtWall, ox, 2.42, 0, 645);
    }
  });

  // 중앙 개방 성문 포털 상단 석조 인방보·코니스 후드 & 황금 프리즈 + 양측 청동 화로
  if (typeof window.addHerodPortalGate === 'function') {
    window.addHerodPortalGate(outerAshlarGrp, outerTrimGrp, {
      x: 0, z: 0, baseY: 0, openW: 5.4, openH: 3.90, thick: 1.80, axis: 'z',
      color: cCourtWall, trimColor: cHerodTrim, pierW: 0.78, goldAccent: true, goldColor: cGoldMain
    });
  } else {
    makeOrgBox(outerTrimGrp, 6.0, 0.96, 1.90, cSandDark, 0, 4.55, 0, 630);
    makeOrgBox(outerTrimGrp, 3.3, 0.40, 2.02, cGoldMain, 0, 4.58, 0, 631);
  }
  [-2.65, 2.65].forEach((bx) => {
    mkBrickBox(outerAshlarGrp, 0.68, 1.05, 0.68, cHerodBoss, bx, 0.52, -1.55);
    const br = createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.20, 0.36, 7), cBronze, bx, 1.22, -1.55, false);
    outerTrimGrp.add(br);
  });

  // 좌·우 날개 성벽 (하부 돋을새김 옹벽 + 상부 마름돌 성벽·벽기둥·수평 돌림띠·연속 성가퀴) + 전면 돌계단
  [[-9.2, -5.2], [5.2, 9.2]].forEach(([x0, x1]) => {
    const cxWing = (x0 + x1) * 0.5;
    mkBrickBox(outerRetainingGrp, x1 - x0 + 0.16, 1.38, 1.78, cHerodBoss, cxWing, 0.69, 0);
    if (typeof window.addHerodAshlarWallRun === 'function') {
      window.addHerodAshlarWallRun(outerAshlarGrp, outerTrimGrp, {
        x0, x1, z0: -0.82, z1: 0.82, baseY: 0, wallH: 3.95,
        color: cCourtWall, trimColor: cHerodTrim, merlonColor: cCourtWall,
        addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.05, merlonW: 0.48, merlonH: 0.46,
        pilasterStep: 1.9, pilasterDepth: 0.22, pilasterW: 0.56, pilasterBothSides: true
      });
    } else {
      makeOrgBox(outerAshlarGrp, x1 - x0, 3.95, 1.64, cCourtWall, cxWing, 1.97, 0, 640);
    }
  });
  [-7.4, 7.4].forEach((sx) => {
    for (let s = 0; s < 4; s++) {
      const sh = 0.45 * (s + 1);
      const sd = 2.8 - s * 0.6;
      mkBrickBox(outerAshlarGrp, 3.6, sh, sd, s % 2 === 0 ? cHerodBoss : cCourtWall, sx, sh * 0.5, -1.8 + s * 0.3);
    }
  });

  if (outerRetainingGrp.children.length > 0) {
    const retMat = (typeof window.getHerodRetainingWallMaterial === 'function') ? window.getHerodRetainingWallMaterial() : null;
    if (mergeHerod && retMat) mergeHerod(outerRetainingGrp, retMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 3.6, uvScaleV: 2.8, baseY: 0 });
    else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(outerRetainingGrp, { registerWall: true, castShadow: true });
    outerGateGrp.add(outerRetainingGrp);
  }
  if (outerAshlarGrp.children.length > 0) {
    const ashMat = (typeof window.getHerodAshlarWallMaterial === 'function') ? window.getHerodAshlarWallMaterial() : null;
    if (mergeHerod && ashMat) mergeHerod(outerAshlarGrp, ashMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 2.8, uvScaleV: 2.3, baseY: 0 });
    else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(outerAshlarGrp, { registerWall: true, castShadow: true });
    outerGateGrp.add(outerAshlarGrp);
  }
  if (outerTrimGrp.children.length > 0) {
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(outerTrimGrp, { registerWall: true, castShadow: true });
    }
    outerGateGrp.add(outerTrimGrp);
  }
  outerGateGrp.position.set(0, gateY, 46);
  worldGroup.add(outerGateGrp);

  // 외곽 성문 좌·우 벽체 및 전면 계단 포함 충돌 박스 (중앙 x = -2.6 ~ +2.6 통로만 개방)
  colliders.push(
    { minX: -11.8, maxX: -2.6, minZ: 42.4, maxZ: 47.8 },
    { minX:   2.6, maxX: 11.8, minZ: 42.4, maxZ: 47.8 }
  );

  // =======================================================================
  // [B] 중앙 예루살렘 성전 본관 단지 (x = 0, z = 72)
  // =======================================================================
  const cx = 0, cz = 72;
  const by = getMiracleOpenWorldGroundHeight(cx, cz);
  const templeGrp = new THREE.Group();
  const retainingGrp = new THREE.Group();
  const ashlarGrp = new THREE.Group();
  const sanctuaryGrp = new THREE.Group();
  const trimGrp = new THREE.Group();

  // 1) 헤롯식 돋을새김 다단 사암 기단 + 사방 수직 벽기둥 + 3단 돌계단 & 양측 청동 화로
  mkBrickBox(retainingGrp, 18.2, 1.25, 16.2, cHerodBoss, 0, 0.62, 0);
  mkBrickBox(retainingGrp, 18.5, 0.20, 16.5, cSandDark,  0, 1.22, 0);
  mkBrickBox(retainingGrp, 15.6, 0.56, 13.6, cHerodBoss, 0, 1.48, 0.1);
  // 기단 옹벽 사방 수직 필라스터
  [-9.16, 9.16].forEach((px) => {
    [-5.4, -1.8, 1.8, 5.4].forEach((pz) => {
      mkBrickBox(retainingGrp, 0.42, 1.18, 0.72, cSandDark, px, 0.59, pz);
    });
  });
  [-6.4, 6.4].forEach((px) => {
    mkBrickBox(retainingGrp, 0.72, 1.18, 0.42, cSandDark, px, 0.59, -8.16);
  });
  [-6.4, -3.2, 0, 3.2, 6.4].forEach((px) => {
    mkBrickBox(retainingGrp, 0.72, 1.18, 0.42, cSandDark, px, 0.59, 8.16);
  });
  for (let s = 0; s < 3; s++) {
    const sh = 0.40 * (s + 1);
    const sd = 2.6 - s * 0.68;
    mkBrickBox(ashlarGrp, 8.0 - s * 0.35, sh, sd, s % 2 === 0 ? cHerodBoss : cCourtWall, 0, sh * 0.5, -8.5 + s * 0.34);
  }
  [-4.1, 4.1].forEach((sx) => {
    mkBrickBox(ashlarGrp, 0.75, 1.35, 2.75, cCourtWall, sx, 0.68, -8.4);
    const brazier = createLowPolyMesh(new THREE.CylinderGeometry(0.36, 0.22, 0.42, 7), cBronze, sx, 1.56, -9.2, false);
    trimGrp.add(brazier);
  });

  // 2) 헤롯식 마름돌 4면 안뜰 성벽 + 수평 돌림띠 + 연속 성가퀴 + 아치 성문 & 측면 소문
  const wH = 2.85;
  if (typeof window.addHerodAshlarWallRun === 'function') {
    window.addHerodAshlarWallRun(ashlarGrp, trimGrp, {
      x0: -7.3, x1: -2.0, z0: -6.92, z1: -6.08, baseY: 1.2, wallH: wH,
      color: cCourtWall, trimColor: cHerodTrim, merlonColor: cCourtWall,
      addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.44
    });
    window.addHerodAshlarWallRun(ashlarGrp, trimGrp, {
      x0: 2.0, x1: 7.3, z0: -6.92, z1: -6.08, baseY: 1.2, wallH: wH,
      color: cCourtWall, trimColor: cHerodTrim, merlonColor: cCourtWall,
      addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.44
    });
    window.addHerodAshlarWallRun(ashlarGrp, trimGrp, {
      x0: -7.3, x1: 7.3, z0: 6.08, z1: 6.92, baseY: 1.2, wallH: wH,
      color: cCourtWall, trimColor: cHerodTrim, merlonColor: cCourtWall,
      addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.44
    });
    window.addHerodAshlarWallRun(ashlarGrp, trimGrp, {
      x0: -7.72, x1: -6.88, z0: -6.5, z1: 6.5, baseY: 1.2, wallH: wH,
      color: cCourtWall, trimColor: cHerodTrim, merlonColor: cCourtWall,
      addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.44
    });
    window.addHerodAshlarWallRun(ashlarGrp, trimGrp, {
      x0: 6.88, x1: 7.72, z0: -6.5, z1: 6.5, baseY: 1.2, wallH: wH,
      color: cCourtWall, trimColor: cHerodTrim, merlonColor: cCourtWall,
      addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.44
    });
  }
  if (typeof window.addHerodPortalGate === 'function') {
    window.addHerodPortalGate(ashlarGrp, trimGrp, {
      x: 0, z: -6.5, baseY: 1.2, openW: 3.8, openH: wH, thick: 0.96, axis: 'z',
      color: cCourtWall, trimColor: cHerodTrim, pierW: 0.68, goldAccent: false
    });
  }
  [-1, 1].forEach(side => {
    [-2.4, 2.4].forEach((dz) => {
      if (typeof window.addHerodOpenStoneGateway === 'function') {
        window.addHerodOpenStoneGateway(ashlarGrp, trimGrp, {
          x: side * 7.30, z: dz, baseY: 1.2, width: 1.18, height: 1.92, depth: 0.88,
          axis: 'x', outSign: side, arched: true,
          frameColor: cCourtWall, trimColor: cHerodTrim, voidColor: cDarkVoid
        });
      }
      mkBrickBox(ashlarGrp, 1.05, 0.42, 1.32, cHerodBoss, side * 7.98, 1.2 + 0.21, dz);
    });
  });

  // 3) 4모서리 방형 마름돌 망루 + 입체 코너 마름돌·이중 코니스·쌍창·8성가퀴
  [[-7.3, -6.5], [7.3, -6.5], [-7.3, 6.5], [7.3, 6.5]].forEach(([tx, tz]) => {
    if (typeof window.addHerodWatchtower === 'function') {
      window.addHerodWatchtower(ashlarGrp, trimGrp, {
        x: tx, z: tz, baseY: 1.2, width: 2.4, depth: 2.4, height: 4.15,
        color: cCourtWall, trimColor: cHerodTrim, quoinColor: cHerodBoss, voidColor: cDarkVoid,
        addQuoins: true, addWindows: true, windowFaces: ['N', 'S', 'E', 'W'], merlonsPerSide: 3, merlonH: 0.46
      });
    } else {
      makeOrgBox(ashlarGrp, 2.35, 4.1, 2.35, cCourtWall, tx, 1.2 + 2.05, tz, 750);
    }
  });

  // 4) 내부 니카노르 문루(Nicanor Gatehouse) — 고전 석조 열주·평지붕 코니스·활짝 열린 청동 문짝·반원형 계단
  if (typeof window.addHerodNicanorGatehouse === 'function') {
    window.addHerodNicanorGatehouse(ashlarGrp, trimGrp, {
      x: 0, z: -2.55, baseY: 1.65, width: 5.8, height: 3.55, depth: 1.65, openW: 2.8,
      color: cCourtWall, trimColor: cHerodTrim, bronzeColor: '#6b5328', goldColor: cGoldMain,
      voidColor: cDarkVoid, walkableOpen: false
    });
  } else {
    mkBrickBox(ashlarGrp, 5.6, 3.6, 1.75, cCourtWall, 0, 1.65 + 1.80, -2.55);
  }
  const semi1 = createLowPolyMesh(new THREE.CylinderGeometry(2.05, 2.38, 0.36, 9), cWhiteShade, 0, 1.65 + 0.18, -3.75, true);
  const semi2 = createLowPolyMesh(new THREE.CylinderGeometry(1.42, 1.72, 0.36, 9), cWhiteWarm,  0, 1.65 + 0.52, -3.55, true);
  trimGrp.add(semi1, semi2);

  // 5) 중앙 순백색 대리석 마름돌 성소 본관 (사진 고증: 문짝 없는 3단 음각 사각 개방 포털 + 4대 코린트 기둥)
  const sBaseY = 1.68, sH = 8.6;
  mkBrickBox(sanctuaryGrp, 11.0, sH, 3.0, cWhiteWarm, 0, sBaseY + sH * 0.5, 0.15);
  mkBrickBox(sanctuaryGrp,  9.6, sH, 6.0, cWhiteWarm, 0, sBaseY + sH * 0.5, 2.85);

  // 정면 문 없는 3단 계단식 음각 사각 대리석 포털 & 깊은 어두운 현관 내실
  if (typeof window.addHerodSteppedSanctuaryPortal === 'function') {
    window.addHerodSteppedSanctuaryPortal(sanctuaryGrp, trimGrp, {
      x: 0, z: -1.36, baseY: sBaseY, outerW: 4.6, outerH: 6.1, faceDir: -1,
      marbleColor: cWhiteWarm, shadeColor: cWhiteShade, voidColor: cDarkVoid
    });
  } else {
    trimGrp.add(createLowPolyMesh(new THREE.BoxGeometry(3.2, 5.3, 0.18), cDarkVoid, 0, sBaseY + 2.65, -1.42, false));
  }

  // 정면 4대 코린트 석조·청동금 기둥 (포털 좌우 내측 2기 + 외곽 모서리 2기)
  const frontColH = sH - 1.35;
  [-4.85, -2.75, 2.75, 4.85].forEach((px, ci) => {
    const isInner = (ci === 1 || ci === 2);
    const colBase  = createLowPolyMesh(new THREE.BoxGeometry(0.82, 0.48, 0.82), cWhiteShade, px, sBaseY + 0.24, -1.78, true);
    const colShaft = createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.34, frontColH, 8), isInner ? '#9a7438' : '#b89b6a', px, sBaseY + 0.48 + frontColH * 0.5, -1.78, true);
    const colCap   = createLowPolyMesh(new THREE.CylinderGeometry(0.50, 0.30, 0.62, 8), cGoldBright, px, sBaseY + 0.48 + frontColH + 0.22, -1.78, true);
    trimGrp.add(colBase, colShaft, colCap);
  });

  // 측면·후면 6각 다면체 조각 기둥(Pilasters) & 황금 기둥머리
  const pilH = sH - 1.4;
  [-1, 1].forEach(side => {
    [0.6, 2.1, 3.6, 5.1].forEach((pz, i) => {
      const px = side * 4.80;
      const pil = createLowPolyMesh(new THREE.CylinderGeometry(0.26, 0.32, pilH, 6), cWhiteShade, px, sBaseY + pilH * 0.5, pz, true);
      makeOrgBox(trimGrp, 0.52, 0.44, 0.72, cGoldMain, px, sBaseY + pilH + 0.16, pz, 830 + i, 0.06, 1.08, 1);
      trimGrp.add(pil);
    });
  });
  [-3.4, -1.1, 1.1, 3.4].forEach((px, i) => {
    const pil = createLowPolyMesh(new THREE.CylinderGeometry(0.26, 0.32, pilH, 6), cWhiteShade, px, sBaseY + pilH * 0.5, 5.82, true);
    makeOrgBox(trimGrp, 0.72, 0.44, 0.50, cGoldMain, px, sBaseY + pilH + 0.16, 5.82, 840 + i, 0.06, 1.08, 1);
    trimGrp.add(pil);
  });

  // 6) 상단 비정형 이중 황금 프리즈 & 다면체 황금 왕관 뿔
  const topY = sBaseY + sH;
  makeOrgBox(trimGrp, 11.4, 0.58, 3.35, cGoldMain,   0, topY - 0.55, 0.15, 850, 0.03, 1.02, 2);
  makeOrgBox(trimGrp, 10.0, 0.58, 6.25, cGoldMain,   0, topY - 0.55, 2.85, 851, 0.03, 1.02, 2);
  makeOrgBox(trimGrp, 11.6, 0.48, 3.55, cWhiteShade, 0, topY + 0.06, 0.15, 852, 0.03, 1.01, 2);
  makeOrgBox(trimGrp, 10.2, 0.48, 6.45, cWhiteShade, 0, topY + 0.06, 2.85, 853, 0.03, 1.01, 2);
  makeOrgBox(trimGrp, 11.7, 0.34, 3.65, cGoldBright, 0, topY + 0.45, 0.15, 854, 0.03, 1.00, 1);
  makeOrgBox(trimGrp, 10.3, 0.34, 6.55, cGoldBright, 0, topY + 0.45, 2.85, 855, 0.03, 1.00, 1);

  const spikeGeo = new THREE.ConeGeometry(0.28, 0.80, 4);
  const addSpike = (sx, sz) => {
    const sp = createLowPolyMesh(spikeGeo, cGoldBright, sx, topY + 0.98, sz, false);
    sp.rotation.y = Math.PI / 4;
    trimGrp.add(sp);
  };
  for (let i = -5; i <= 5; i++) addSpike(i * 1.02, -1.48);
  for (let i = -4; i <= 4; i++) addSpike(i * 1.08,  5.82);
  for (let i = 0; i <= 5; i++) {
    const sz = -0.8 + i * 1.26;
    const sx = (i <= 1) ? 5.52 : 4.90;
    addSpike(-sx, sz);
    addSpike( sx, sz);
  }

  // 마름돌 3종 + 장식 부속 그룹 병합 (드로우콜 4개 유지 & wallMeshes 투과 등록)
  if (retainingGrp.children.length > 0) {
    const retMat = (typeof window.getHerodRetainingWallMaterial === 'function') ? window.getHerodRetainingWallMaterial() : null;
    if (mergeHerod && retMat) mergeHerod(retainingGrp, retMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 3.6, uvScaleV: 2.8, baseY: 0 });
    else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(retainingGrp, { registerWall: true, castShadow: true });
    templeGrp.add(retainingGrp);
  }
  if (ashlarGrp.children.length > 0) {
    const ashMat = (typeof window.getHerodAshlarWallMaterial === 'function') ? window.getHerodAshlarWallMaterial() : null;
    if (mergeHerod && ashMat) mergeHerod(ashlarGrp, ashMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 2.8, uvScaleV: 2.3, baseY: 0 });
    else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(ashlarGrp, { registerWall: true, castShadow: true });
    templeGrp.add(ashlarGrp);
  }
  if (sanctuaryGrp.children.length > 0) {
    const marMat = (typeof window.getHerodSanctuaryMarbleMaterial === 'function') ? window.getHerodSanctuaryMarbleMaterial() : null;
    if (mergeHerod && marMat) mergeHerod(sanctuaryGrp, marMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 3.2, uvScaleV: 2.8, baseY: sBaseY });
    else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(sanctuaryGrp, { registerWall: true, castShadow: true });
    templeGrp.add(sanctuaryGrp);
  }
  if (trimGrp.children.length > 0) {
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(trimGrp, { registerWall: true, castShadow: true });
    }
    templeGrp.add(trimGrp);
  }

  templeGrp.position.set(cx, by, cz);
  worldGroup.add(templeGrp);

  // 성전 기단 가장자리(좌·우 측면 계단 포함) 및 전면 3단 돌계단 관통 완전 차단
  colliders.push(
    {
      minX: cx - 9.3,
      maxX: cx + 9.3,
      minZ: cz - 8.2,
      maxZ: cz + 8.3
    },
    {
      minX: cx - 4.55,
      maxX: cx + 4.55,
      minZ: cz - 10.0,
      maxZ: cz - 7.9
    }
  );

  return templeGrp;
}

window.buildMiracleJacobWellRig = function () {
  const wellGrp = new THREE.Group();
  const wellHash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const wellStoneCols = ['#cbd5e1', '#b7c0cc', '#a8a29e', '#d6cfc2', '#94a3b8', '#bfb7ab'];
  const mkWellStone = (w, h, d, sd) => (typeof createIrregularFieldstoneGeo === 'function')
    ? createIrregularFieldstoneGeo(w, h, d, sd)
    : new THREE.DodecahedronGeometry(Math.max(w, d) * 0.45, 0);

  // 내부 어두운 석조 우물 내벽(약간 비정형 9각) + 수면 + 동적 파문 링
  const wellInner = createLowPolyMesh(new THREE.CylinderGeometry(1.66, 1.82, 0.92, 9), '#64748b', 0, 0.42, 0, false);
  wellInner.scale.set(1.04, 1.0, 0.96);
  const wellWater = createLowPolyMesh(new THREE.CylinderGeometry(1.56, 1.56, 0.08, 9), '#0284c7', 0, 0.88, 0, false);
  wellWater.scale.set(1.03, 1.0, 0.95);
  const wellRippleMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.42
  });
  const wellRipple = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.72, 14), wellRippleMat);
  wellRipple.position.set(0.04, 0.94, 0.02);
  wellRipple.rotation.x = -Math.PI * 0.5;
  wellGrp.add(wellInner, wellWater, wellRipple);

  // 우물 외벽 & 상단 테두리: 2단으로 엇갈리게 쌓은 비정형 다면체 자연석 링(약간 비정형 타원형 궤적)
  for (let row = 0; row < 2; row++) {
    const cnt = row === 0 ? 11 : 10;
    const baseY = row === 0 ? 0.30 : 0.84;
    const radBase = row === 0 ? 2.02 : 1.94;
    for (let s = 0; s < cnt; s++) {
      const sd = 910 + row * 47 + s * 13;
      const a = ((s + (row === 1 ? 0.48 : 0)) / cnt) * Math.PI * 2 + (wellHash(sd) - 0.5) * 0.10;
      const organicEllip = 1.0 + Math.cos(a * 2 + 0.4) * 0.055 + Math.sin(a * 3 - 0.3) * 0.04;
      const r = radBase * organicEllip + (wellHash(sd + 1) - 0.5) * 0.14;
      const sw = (row === 0 ? 0.88 : 0.84) + wellHash(sd + 2) * 0.28;
      const sh = (row === 0 ? 0.58 : 0.46) + wellHash(sd + 3) * 0.16;
      const sdDepth = (row === 0 ? 0.72 : 0.66) + wellHash(sd + 4) * 0.18;
      const col = wellStoneCols[Math.floor(wellHash(sd + 5) * wellStoneCols.length) % wellStoneCols.length];
      const stone = createLowPolyMesh(mkWellStone(sw, sh, sdDepth, sd), col, Math.cos(a) * r, baseY + (wellHash(sd + 6) - 0.5) * 0.06, Math.sin(a) * r, true);
      stone.rotation.set(
        (wellHash(sd + 7) - 0.5) * 0.12,
        -a + Math.PI * 0.5 + (wellHash(sd + 8) - 0.5) * 0.22,
        (wellHash(sd + 9) - 0.5) * 0.10
      );
      wellGrp.add(stone);
    }
  }
  // 우물 바닥 주위 비정형 디딤돌 & 이끼 돌 5개
  [[-2.25, 0.95], [2.15, -1.05], [-0.45, 2.38], [1.42, 1.92], [-1.72, -1.65]].forEach(([cx, cz], ci) => {
    const cob = createLowPolyMesh(mkWellStone(0.82, 0.24, 0.66, 970 + ci * 11), ci % 2 === 0 ? '#a8a29e' : '#b7c0cc', cx, 0.08, cz, false);
    cob.rotation.y = ci * 0.9;
    wellGrp.add(cob);
  });

  // 비정형 소프트 로우폴리 나무 기둥(뿌리 플레어 + 자연스러운 휘어짐) & 사선 버팀목(까치발) & 물레
  const mkWellTimber = (p1, p2, rB, rT, col, sd, flare = false) => {
    if (typeof window.createOrganicWoodSegmentMesh === 'function') {
      return window.createOrganicWoodSegmentMesh(p1, p2, rB, rT, col, sd, 0.12, flare);
    }
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(rT, rB, len, 6);
    g.translate(0, len * 0.5, 0);
    const m = createLowPolyMesh(g, col, p1.x, p1.y, p1.z, true);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return m;
  };

  const postL = mkWellTimber(new THREE.Vector3(-1.74, 0.55, 0.04), new THREE.Vector3(-1.66, 3.36, -0.03), 0.19, 0.13, '#5c3114', 921, true);
  const postR = mkWellTimber(new THREE.Vector3( 1.74, 0.55, -0.04), new THREE.Vector3( 1.66, 3.36, 0.03), 0.19, 0.13, '#653818', 927, true);
  const braceL = mkWellTimber(new THREE.Vector3(-1.68, 2.52, 0), new THREE.Vector3(-1.02, 3.18, 0), 0.10, 0.08, '#6e3f1d', 931, false);
  const braceR = mkWellTimber(new THREE.Vector3( 1.68, 2.52, 0), new THREE.Vector3( 1.02, 3.18, 0), 0.10, 0.08, '#6e3f1d', 937, false);
  const tieBeam = mkWellTimber(new THREE.Vector3(-1.95, 3.18, 0), new THREE.Vector3(1.95, 3.18, 0), 0.12, 0.11, '#582e12', 941, false);

  // 물레 회전축 피벗(rollerPivot) + 신축 밧줄(ropeMesh) + 물이 차오르는 두레박 피벗(bucketPivot)
  const rollerPivot = new THREE.Group();
  rollerPivot.position.set(0, 2.48, 0);
  const roller = mkWellTimber(new THREE.Vector3(-1.72, 0, 0), new THREE.Vector3(1.72, 0, 0), 0.13, 0.12, '#854d0e', 947, false);
  const crankArm = mkWellTimber(new THREE.Vector3(1.74, 0, 0), new THREE.Vector3(1.74, 0.30, 0.06), 0.052, 0.045, '#451a03', 953, false);
  const crankGrip = mkWellTimber(new THREE.Vector3(1.74, 0.30, 0.06), new THREE.Vector3(2.14, 0.30, 0.06), 0.045, 0.042, '#5c2d0c', 955, false);
  rollerPivot.add(roller, crankArm, crankGrip);

  const ropeGeo = new THREE.CylinderGeometry(0.032, 0.036, 1.0, 6);
  ropeGeo.translate(0, -0.5, 0);
  const ropeMesh = createLowPolyMesh(ropeGeo, '#d6b685', 0.04, 2.48, 0.02, false);

  const bucketPivot = new THREE.Group();
  bucketPivot.position.set(0.04, 1.62, 0.02);
  const bucket = createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.21, 0.38, 7), '#92400e', 0, -0.19, 0, true);
  const bucketRim = createLowPolyMesh(new THREE.TorusGeometry(0.27, 0.028, 4, 7), '#5c2d0c', 0, -0.02, 0, false);
  bucketRim.rotation.x = Math.PI * 0.5;
  const bucketBail = createLowPolyMesh(new THREE.TorusGeometry(0.24, 0.022, 4, 8, Math.PI), '#475569', 0, 0.0, 0, false);
  const bucketWaterMat = new THREE.MeshPhongMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.28,
    shininess: 70,
    flatShading: true
  });
  const bucketWater = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.23, 0.045, 7), bucketWaterMat);
  bucketWater.position.set(0, -0.055, 0);
  bucketWater.visible = false;
  bucketPivot.add(bucket, bucketRim, bucketBail, bucketWater);
  ropeMesh.scale.y = Math.max(0.18, 2.48 - (1.62 + 0.22));

  // 비정형 소프트 로우폴리 우물 박공 지붕 (서까래 + 각기 미세하게 엇갈린 비정형 목재 널빤지/지붕판 + 울퉁불퉁 용마루 통나무)
  const roofGrp = new THREE.Group();
  const ridgeLog = mkWellTimber(new THREE.Vector3(-2.22, 3.92, 0), new THREE.Vector3(2.22, 3.92, 0), 0.13, 0.12, '#4e270e', 963, false);
  roofGrp.add(ridgeLog);

  const plankCols = ['#9a4f25', '#8a431d', '#a85a2d', '#7c3a17', '#924a22'];
  const mkOrgBox = (w, h, d, sd) => (typeof createOrganicBoxGeo === 'function')
    ? createOrganicBoxGeo(w, h, d, sd, 0.09, 0.94, 1)
    : new THREE.BoxGeometry(w, h, d);
  [-1, 1].forEach((sideZ, si) => {
    // 3개 비정형 서까래
    [-1.62, 0, 1.62].forEach((rx, ri) => {
      const rafter = mkWellTimber(
        new THREE.Vector3(rx, 3.90, 0),
        new THREE.Vector3(rx, 3.04, sideZ * 1.48),
        0.085, 0.072, '#5c2d0c', 971 + si * 20 + ri * 7, false
      );
      roofGrp.add(rafter);
    });
    // 각 지붕면을 6장의 비정형 소프트 로우폴리 목재 지붕판으로 분할 배치(자연스러운 요철 & 처마 라인)
    const plankCount = 6;
    const totalSpan = 4.25;
    const pw = totalSpan / plankCount;
    for (let k = 0; k < plankCount; k++) {
      const sd = 980 + si * 50 + k * 9;
      const px = -totalSpan * 0.5 + (k + 0.5) * pw;
      const lenVar = 1.64 + (wellHash(sd) - 0.5) * 0.18;
      const thkVar = 0.13 + wellHash(sd + 1) * 0.05;
      const col = plankCols[(k + si * 2) % plankCols.length];
      const plank = createLowPolyMesh(mkOrgBox(pw + 0.06, thkVar, lenVar, sd), col, px, 3.52 + (wellHash(sd + 2) - 0.5) * 0.04, sideZ * 0.72, true);
      plank.rotation.x = sideZ * (0.50 + (wellHash(sd + 3) - 0.5) * 0.05);
      plank.rotation.z = (wellHash(sd + 4) - 0.5) * 0.04;
      roofGrp.add(plank);
    }
  });
  // 양쪽 박공 삼각 나무판(비정형 삼각 장식)
  [-1.66, 1.66].forEach((gx, gi) => {
    const gable = createLowPolyMesh(new THREE.ConeGeometry(0.95, 0.72, 4), '#783c1c', gx, 3.54, 0, false);
    gable.rotation.y = Math.PI * 0.25;
    gable.scale.set(0.18, 1.0, 1.35);
    roofGrp.add(gable);
  });

  const wellJar = createOrganicAmphoraProp(0.95, '#b86232', '#8f471e');
  wellJar.position.set(1.98, 0, 1.48);
  const wellJar2 = createOrganicAmphoraProp(0.72, '#c97844', '#8f471e');
  wellJar2.position.set(-1.95, 0, 1.56);
  wellJar2.rotation.z = 0.14;
  wellGrp.add(postL, postR, braceL, braceR, tieBeam, rollerPivot, ropeMesh, bucketPivot, roofGrp, wellJar, wellJar2);
  return {
    group: wellGrp,
    rollerPivot,
    ropeMesh,
    bucketPivot,
    bucketWater,
    wellRipple,
    restY: 1.62,
    dipY: 0.94,
    topY: 2.04,
    ropeAnchorY: 2.48,
    bailOffsetY: 0.22
  };
};

// -------------------------------------------------------------------------
// 4. 오픈월드 3대 권역 핵심 성경 랜드마크 & 외곽 오병이어 전망 언덕 배치
// -------------------------------------------------------------------------
function buildMiracleRegionalLandmarks() {
  // [A. 북부 갈릴리 권역]
  // 1) 가나 혼인잔치 집 (x = -4, z = -78)
  addLowPolyVillageHouse(-4, -78, 9.2, 4.2, 7.2, '#f5e6c8', '#d97706', false, 1, 0);
  worldGroup.add(
    createLowPolyMesh(new THREE.BoxGeometry(8.6, 0.22, 4.2), '#b45309', -4, 3.5, -72.2),
    createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.16, 3.5, 6), '#6b4226', -7.8, 1.75, -70.4),
    createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.16, 3.5, 6), '#6b4226', -0.2, 1.75, -70.4)
  );

  // 2) 가버나움 중풍병자 치유 집 — 기존 외관 유지 + 열린 정면 문 안으로 예수님과 사람들이 보임 + 옥상 외벽 돌계단 (x = 22, z = -52)
  if (typeof addCapernaumParalyticHouse === 'function') {
    window.miracleParalyticHouseInfo = addCapernaumParalyticHouse(22, -52);
  } else {
    addLowPolyVillageHouse(22, -52, 8.8, 4.0, 7.0, '#ead7b7', '#c89654', true, 0, 0);
  }

  // 3) 동북쪽 외곽 '오병이어 전망 언덕' (x = 88, z = -82, 높이 약 14.5m — 마을과 바다가 한눈에 내려다보이는 언덕)
  const bethTopY = getMiracleOpenWorldGroundHeight(88, -82);
  addLowPolyRock(88, -86, 2.2, 0.65, '#cbd5e1', true);
  if (!window.isMiracleMultiplayerMode) {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 1.2 + Math.PI * 0.4;
      const rad = 7.0 + (i % 2) * 3.5;
      const px = 88 + Math.cos(ang) * rad;
      const pz = -82 + Math.sin(ang) * rad;
      const py = getMiracleOpenWorldGroundHeight(px, pz);
      const listener = createLowPolyPersonMesh(i % 3 === 0 ? 'woman' : (i % 4 === 0 ? 'child' : 'villager'), i + 30);
      listener.position.set(px, py, pz);
      listener.lookAt(88, bethTopY + 1.0, -82);
      worldGroup.add(listener);
    }
  }

  // [B. 중부 사마리아 · 여리고 · 광야 권역]
  // 1) 수가성 야곱의 우물 (x = -32, z = -12) — 비정형 자연석 테두리·비정형 소프트 로우폴리 목재 기둥/지붕·물레·두레박·토기 항아리
  const wellY = getMiracleOpenWorldGroundHeight(-32, -12);
  const wellRig = window.buildMiracleJacobWellRig();
  const wellGrp = wellRig.group;
  wellGrp.position.set(-32, wellY, -12);
  worldGroup.add(wellGrp);
  window.miracleJacobWellRig = wellRig;
  colliders.push({ minX: -34.5, maxX: -29.5, minZ: -14.5, maxZ: -9.5 });

  // 2) 여리고 거리와 삭개오의 돌무화과나무 숲(6그루 군락 — 여러 나무 중 랜덤한 나무 위에 삭개오가 숨어 있음!)
  window.miracleZacchaeusGroveTrees = [];
  const zacTrees = [
    { x: 31, z: -11, sc: 1.48 },
    { x: 39, z: -12, sc: 1.56 },
    { x: 45, z:  -5, sc: 1.50 },
    { x: 38, z:  -2, sc: 1.60 },
    { x: 30, z:   1, sc: 1.45 },
    { x: 43, z:   4, sc: 1.52 }
  ];
  zacTrees.forEach(zt => {
    createLowPolySycamoreTree(zt.x, zt.z, zt.sc);
    window.miracleZacchaeusGroveTrees.push({ x: zt.x, z: zt.z, scale: zt.sc });
  });

  // 3) 선한 사마리아인의 여리고 주막(실내 진입 가능 + 병상과 다친 이웃 배치) (x = 24, z = 24)
  if (typeof addWalkableJerichoInn === 'function') {
    window.miracleJerichoInnInfo = addWalkableJerichoInn(24, 24);
  } else {
    addLowPolyVillageHouse(24, 24, 8.4, 4.0, 6.6, '#f2e3c9', '#ea580c', false, 2, 0);
  }

  // 3-B) [기본맵 vs 멀티플레이 맵 구분]
  // - 온라인 멀티플레이 맵: 넓은 초대형 다단 반석(63, 18)에 돌20+나무20 협동 큰 집 건설
  // - 개인 기본맵: 서쪽 중앙 갈릴리 해변 언덕(-84, -3) 반석 위에 집 건설 + 아래 해변(-98, -12) 모래사장
  if (window.isMiracleMultiplayerMode && typeof createWideBedrockFormation === 'function') {
    window.miracleCurrentBedrockMesh = createWideBedrockFormation(63, 18);
  } else {
    const rockX = MIRACLE_COASTAL_ROCK_SITE.x;
    const rockZ = MIRACLE_COASTAL_ROCK_SITE.z;
    if (typeof createCompactBedrockFormation === 'function') {
      window.miracleCurrentBedrockMesh = createCompactBedrockFormation(rockX, rockZ);
    } else if (typeof createWideBedrockFormation === 'function') {
      window.miracleCurrentBedrockMesh = createWideBedrockFormation(rockX, rockZ);
    }
    // 바닷가 모래 위의 집 체험용 고운 모래사장 구릉·조약돌·유목 장식
    const sx = MIRACLE_COASTAL_SAND_SITE.x;
    const sz = MIRACLE_COASTAL_SAND_SITE.z;
    const sy = getMiracleOpenWorldGroundHeight(sx, sz);
    const beachGrp = new THREE.Group();
    const dunePad1 = createLowPolyMesh(new THREE.CylinderGeometry(5.8, 6.8, 0.22, 12), '#edd79e', 0, 0.08, 0, false);
    const dunePad2 = createLowPolyMesh(new THREE.CylinderGeometry(4.2, 5.0, 0.14, 10), '#f3e1b2', -0.4, 0.16, -0.3, false);
    const driftLog = createLowPolyMesh(new THREE.CylinderGeometry(0.14, 0.18, 2.2, 6), '#9a7b56', -4.2, 0.16, 2.9, false);
    driftLog.rotation.set(0.06, 0.55, Math.PI * 0.48);
    const shell1 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.24, 0), '#f8fafc', -3.6, 0.14, -3.4, false);
    shell1.scale.set(1.2, 0.45, 1.0);
    const shell2 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#fde68a', 4.3, 0.12, -3.8, false);
    shell2.scale.set(1.25, 0.42, 1.05);
    beachGrp.add(dunePad1, dunePad2, driftLog, shell1, shell2);
    mergeStaticLowPolyGroupToVertexColor(beachGrp, { registerWall: false, castShadow: false });
    beachGrp.traverse(ch => { if (ch.isMesh) ch.receiveShadow = true; });
    beachGrp.position.set(sx, sy - 0.04, sz);
    worldGroup.add(beachGrp);
  }

  // [C. 남부 예루살렘 · 성전 · 다락방 · 골고다 · 빈 무덤 · 감람산 권역]
  // 1) & 2) 예루살렘 외곽 계단 성문(z = 46) + 예루살렘 성전 복합 단지(z = 72) 통합 빌드
  //        (온라인 협동 마을에서는 헌금으로 5단계 점진 건축!)
  if (!window.isMiracleMultiplayerMode) {
    buildLowPolyJerusalemTempleComplex();
  }
  if (Array.isArray(window.miracleBuildingBounds)) {
    if (!window.isMiracleMultiplayerMode) {
      window.miracleBuildingBounds.push(
        { minX: -12.5, maxX: 12.5, minZ: 42.0, maxZ: 48.2, cx: 0, cz: 46 },  // 외곽 성문
        { minX: -11.5, maxX: 11.5, minZ: 60.5, maxZ: 82.0, cx: 0, cz: 72 },  // 성전 본관
        { minX: -34.6, maxX: -29.4, minZ: -14.6, maxZ: -9.4, cx: -32, cz: -12 }, // 야곱의 우물
        { minX: -30.5, maxX: -13.2, minZ: 87.0, maxZ: 98.0, cx: -22, cz: 92 }    // 동산 무덤 (좌·우 가장자리 바위 포함)
      );
    } else {
      window.miracleBuildingBounds.push(
        // 온라인 거대 예루살렘 성전산 기단 · 쌍둥이 계단 · 헌금함 (0공정부터 배회 NPC/동물 진입 원천 차단)
        { minX: -19.8, maxX:  19.8, minZ:  49.2, maxZ:  84.8, cx:   0.0, cz:  67.0 },
        { minX: -12.4, maxX:  -2.6, minZ:  42.9, maxZ:  49.8, cx:  -7.5, cz:  46.3 },
        { minX:   2.6, maxX:  12.4, minZ:  42.9, maxZ:  49.8, cx:   7.5, cz:  46.3 },
        { minX:  -1.1, maxX:   1.1, minZ:  39.7, maxZ:  41.5, cx:   0.0, cz:  40.6 },
        // 1세기 상점 거리 전열 4블록(외벽 계단·벽면 게시판 포함) & 북/남 아치 기둥
        { minX: -12.0, maxX:  -5.6, minZ: -28.5, maxZ:  -6.3, cx:  -8.3, cz: -17.6 },
        { minX:   5.6, maxX:  12.0, minZ: -28.5, maxZ:  -6.3, cx:   8.3, cz: -17.6 },
        { minX: -12.0, maxX:  -5.6, minZ:  -3.3, maxZ:  18.9, cx:  -8.3, cz:   8.0 },
        { minX:   5.6, maxX:  12.0, minZ:  -3.3, maxZ:  18.9, cx:   8.3, cz:   8.0 },
        { minX: -5.85, maxX: -3.10, minZ: -28.45, maxZ: -25.95, cx: -4.48, cz: -27.2 },
        { minX:  3.10, maxX:  5.85, minZ: -28.45, maxZ: -25.95, cx:  4.48, cz: -27.2 },
        { minX: -5.85, maxX: -3.10, minZ:  16.35, maxZ:  18.85, cx: -4.48, cz:  17.6 },
        { minX:  3.10, maxX:  5.85, minZ:  16.35, maxZ:  18.85, cx:  4.48, cz:  17.6 },
        // 상점 거리 후열 2층 배경 가옥 4채
        { minX: -22.0, maxX: -17.0, minZ: -23.7, maxZ: -17.3, cx: -19.5, cz: -20.5 },
        { minX:  17.0, maxX:  22.0, minZ: -23.7, maxZ: -17.3, cx:  19.5, cz: -20.5 },
        { minX: -22.0, maxX: -17.0, minZ:   8.3, maxZ:  14.7, cx: -19.5, cz:  11.5 },
        { minX:  17.0, maxX:  22.0, minZ:   7.3, maxZ:  13.7, cx:  19.5, cz:  10.5 },
        // 대형 반석 위의 집(동측 계단 + 잔치집 앞마당·문 밖 물항아리 포함) · 농사 밭 · 은혜의 거목 랜드마크 · 야곱의 우물 · 동산 무덤
        { minX:  47.4, maxX:  71.9, minZ:  13.5, maxZ:  35.8, cx:  60.0, cz:  24.5 },
        { minX: -37.0, maxX: -27.0, minZ:   0.2, maxZ:   7.8, cx: -32.0, cz:   4.0 },
        { minX: -59.5, maxX: -40.5, minZ: -37.5, maxZ: -18.5, cx: -50.0, cz: -28.0 },
        { minX: -34.6, maxX: -29.4, minZ: -14.6, maxZ:  -9.4, cx: -32.0, cz: -12.0 },
        { minX: -29.2, maxX: -11.9, minZ:  91.3, maxZ: 102.3, cx: -20.7, cz:  96.3 }
      );
    }
  }

  // 3) 마가의 다락방 2층 실내 진입 가능 가옥 (싱글: -24, 58 / 온라인: 거대 성전 서쪽 광장과 겹치지 않도록 -33.5, 46.5 이동)
  const upperRoomX = window.isMiracleMultiplayerMode ? -33.5 : -24;
  const upperRoomZ = window.isMiracleMultiplayerMode ? 46.5 : 58;
  if (typeof addWalkableUpperRoomHouse === 'function') {
    window.miracleUpperRoomInfo = addWalkableUpperRoomHouse(upperRoomX, upperRoomZ);
  } else {
    addLowPolyVillageHouse(upperRoomX, upperRoomZ, 8.8, 4.3, 7.0, '#f2e3c9', '#c89654', true, 1, 0);
  }

  // 4) 넓어진 골고다 언덕(x = -62, z = 78) 위의 비정형 소프트 로우폴리 세 십자가 — 개인 탐험 스테이지 3 클리어 후 등장 · 온라인 마을 상시 유지
  const isStage3Cleared = Boolean(miracleMainStagesCleared[3] || miracleMainStagesCleared[4] || miracleIsPostResurrection);
  const showCrossesAndTomb = Boolean(window.isMiracleMultiplayerMode) || isStage3Cleared;
  miracleGolgothaCrossesGroup = new THREE.Group();
  [[-62, 78, 1.38, 0.0], [-68.5, 79.5, 1.05, 0.22], [-55.5, 79.5, 1.05, -0.20]].forEach(([cx, cz, sc, ry], ci) => {
    const cy = getMiracleOpenWorldGroundHeight(cx, cz);
    if (typeof createOrganicLowPolyCrossMesh === 'function') {
      const cMesh = createOrganicLowPolyCrossMesh(sc, { seed: 310 + ci * 27, withBase: true, withPlaque: ci === 0 });
      cMesh.position.set(cx, cy - 0.14 * sc, cz);
      cMesh.rotation.y = ry;
      miracleGolgothaCrossesGroup.add(cMesh);
    } else {
      const mound = createLowPolyMesh(new THREE.DodecahedronGeometry(1.05 * sc, 0), '#78716c', cx, cy + 0.14 * sc, cz);
      mound.scale.set(1.30, 0.58, 1.30);
      const vBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.20 * sc, 0.24 * sc, 5.7 * sc, 6), '#5c2d0c', cx, cy + 2.55 * sc, cz);
      const hBeam = createLowPolyMesh(new THREE.CylinderGeometry(0.16 * sc, 0.16 * sc, 3.2 * sc, 6), '#5c2d0c', cx, cy + 3.85 * sc, cz);
      hBeam.rotation.z = Math.PI / 2;
      miracleGolgothaCrossesGroup.add(mound, vBeam, hBeam);
    }
    if (window.isMiracleMultiplayerMode && typeof colliders !== 'undefined' && Array.isArray(colliders)) {
      colliders.push({ minX: cx - 0.85 * sc, maxX: cx + 0.85 * sc, minZ: cz - 0.85 * sc, maxZ: cz + 0.85 * sc });
    }
  });
  miracleGolgothaCrossesGroup.visible = showCrossesAndTomb;
  worldGroup.add(miracleGolgothaCrossesGroup);

  // 5) 동산의 빈 무덤 — 디테일 비정형 소프트 로우폴리 석회암 바위굴·아치 문틀·내부 돌침상/세마포·굴려진 비정형 돌문
  //    - 싱글: (-21.8, 90.2) 스테이지 3 클리어 후 공개 / 온라인: 성전 남벽(z=84.8)과 6.8m 통로 확보를 위해 (-20.5, 94.5)에 상시 공개
  const isMpTomb = Boolean(window.isMiracleMultiplayerMode);
  const tombShiftX = isMpTomb ? 1.3 : 0.0;
  const tombShiftZ = isMpTomb ? 4.3 : 0.0;
  const tombBaseX = -22.0 + tombShiftX;
  const tombBaseZ = 92.0 + tombShiftZ;
  const tombY = getMiracleOpenWorldGroundHeight(tombBaseX, tombBaseZ);

  miracleOpenWorldTombGroup = new THREE.Group();
  if (typeof createDetailedOrganicTombGroup === 'function') {
    const tombDetail = createDetailedOrganicTombGroup({ scale: 0.96, openGlow: false, seed: 740 });
    tombDetail.position.set(-21.8 + tombShiftX, tombY - 0.08, 90.2 + tombShiftZ);
    tombDetail.rotation.y = Math.PI; // 입구가 북쪽 마을 길(-Z) 방향을 바라보도록 배치
    miracleOpenWorldTombGroup.add(tombDetail);
    miracleOpenWorldTombGroup.userData.tombStyle = tombDetail.userData.tombStyle;
    if (Array.isArray(tombDetail.userData.wallRocks)) {
      wallMeshes.push(...tombDetail.userData.wallRocks);
    }
  } else {
    const tombMoundBack = createLowPolyMesh(new THREE.DodecahedronGeometry(4.8, 0), '#94a3b8', tombBaseX, tombY + 2.4, 94.0 + tombShiftZ);
    tombMoundBack.scale.set(1.42, 0.90, 0.85);
    miracleOpenWorldTombGroup.add(tombMoundBack);
    wallMeshes.push(tombMoundBack);
  }
  miracleOpenWorldTombGroup.visible = showCrossesAndTomb;
  worldGroup.add(miracleOpenWorldTombGroup);
  // 무덤 본체·뒷절벽·좌우 가장자리 바위(leftFlank/rightFlank)·문틀 기둥·굴려진 돌문 전체를 빈틈없이 차단하여 가장자리 바위 통과 원천 봉쇄!
  colliders.push(
    { minX: -29.8 + tombShiftX, maxX: -13.8 + tombShiftX, minZ: 89.2 + tombShiftZ, maxZ: 97.6 + tombShiftZ }, // 무덤 본체 및 뒷절벽 바위 전체
    { minX: -19.8 + tombShiftX, maxX: -13.4 + tombShiftX, minZ: 87.5 + tombShiftZ, maxZ: 93.8 + tombShiftZ }, // 동쪽 가장자리 바위(leftFlank/jambL)
    { minX: -30.2 + tombShiftX, maxX: -23.1 + tombShiftX, minZ: 87.3 + tombShiftZ, maxZ: 93.8 + tombShiftZ }  // 서쪽 가장자리 바위(rightFlank/jambR) 및 굴려진 돌문
  );

  // 무덤 위장용 우거진 풀·관목·야생 수풀 (스테이지 3 클리어 전까지 무덤 자리에 배치)
  miracleTombCoverGroup = new THREE.Group();
  const coverBushes = [
    { x: -22.0, z: 91.5, r: 4.1, sx: 1.50, sy: 0.92, sz: 1.25, c: '#4d7c0f' },
    { x: -25.4, z: 90.2, r: 3.1, sx: 1.15, sy: 0.95, sz: 1.15, c: '#5c8d36' },
    { x: -18.6, z: 90.0, r: 3.2, sx: 1.20, sy: 0.95, sz: 1.15, c: '#3f6212' },
    { x: -21.8, z: 87.8, r: 2.6, sx: 1.35, sy: 0.88, sz: 1.05, c: '#65a30d' },
    { x: -18.5, z: 87.9, r: 2.1, sx: 1.15, sy: 0.85, sz: 1.05, c: '#527324' },
    { x: -24.5, z: 88.2, r: 2.2, sx: 1.10, sy: 0.85, sz: 1.00, c: '#4d7c0f' },
    { x: -22.0, z: 94.8, r: 3.3, sx: 1.30, sy: 0.92, sz: 1.10, c: '#3f6212' }
  ];
  coverBushes.forEach((b, idx) => {
    const gy = getMiracleOpenWorldGroundHeight(b.x, b.z);
    const bush = createLowPolyMesh(new THREE.IcosahedronGeometry(b.r, 1), b.c, b.x, gy + b.r * b.sy * 0.52, b.z, true);
    bush.scale.set(b.sx, b.sy, b.sz);
    bush.rotation.set(idx * 0.3, idx * 0.9, 0);
    miracleTombCoverGroup.add(bush);
  });
  // 앞쪽을 자연스럽게 가리는 소프트 로우폴리 큰 풀포기 다발
  for (let g = 0; g < 16; g++) {
    const gx = -26.8 + (g % 8) * 1.45 + Math.sin(g * 2.3) * 0.35;
    const gz = 86.6 + Math.floor(g / 8) * 1.7 + Math.cos(g * 1.9) * 0.35;
    const gy = getMiracleOpenWorldGroundHeight(gx, gz);
    const grassBlade = createLowPolyMesh(
      new THREE.ConeGeometry(0.45 + (g % 3) * 0.12, 1.35 + (g % 2) * 0.45, 4),
      g % 2 === 0 ? '#65a30d' : '#4d7c0f',
      gx, gy + 0.65, gz, false
    );
    grassBlade.rotation.set((g % 3 - 1) * 0.18, g * 0.7, ((g + 1) % 3 - 1) * 0.20);
    miracleTombCoverGroup.add(grassBlade);
  }
  miracleTombCoverGroup.visible = !window.isMiracleMultiplayerMode && !isStage3Cleared;
  worldGroup.add(miracleTombCoverGroup);

  // 6) 외곽 숲, 하늘 구름 22개, 그리고 하늘을 자유롭게 날아다니는 소프트 로우폴리 새 16마리 배치
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const rad = 100 - (i % 3) * 4.0;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    if (tx < -76) continue;
    // 예수님 동산 무덤 반경 13.5m, 씨 뿌리기 산기슭 밭 반경 9.5m, 확장 반석 부지(63, 18) 반경 13m 이내 스킵
    const outerTombX = window.isMiracleMultiplayerMode ? -20.7 : -22.0;
    const outerTombZ = window.isMiracleMultiplayerMode ? 95.3 : 91.0;
    if (Math.hypot(tx - outerTombX, tz - outerTombZ) < 13.5) continue;
    if (isNearSowerFarmPlot(tx, tz, 9.5)) continue;
    if (isNearMustardPlot(tx, tz, 6.2)) continue;
    if (Math.hypot(tx - 63, tz - 18) < 13.5) continue;
    if (isNearMpVillageZone(tx, tz, 7.5)) continue;
    let outerTree = null;
    if (i % 3 === 0) outerTree = addLowPolyCypressPineTree(tx, tz, 1.15, true);
    else if (i % 4 === 0) outerTree = addLowPolyPalmTree(tx, tz, 1.15, true);
    else outerTree = addLowPolyOliveTree(tx, tz, 1.2, true);
    if (outerTree) registerMiracleHarvestNode('wood', tx, tz, outerTree, 1.15);
  }

  const skyCloudLayout = [
    // Low layer (y: 27.8~30.4, speed: 0.42)
    { x: -148, y: 28.2, z: -106, sc: 1.15, v: 'classic',       ry:  0.25, spd: 0.42, keepAtNight: true  },
    { x:  -26, y: 29.8, z:  -84, sc: 1.10, v: 'soft_puff',     ry:  1.35, spd: 0.42, keepAtNight: false },
    { x:   96, y: 27.8, z: -114, sc: 1.05, v: 'tower_cumulus', ry: -0.60, spd: 0.42, keepAtNight: false },
    { x: -102, y: 30.4, z:  -18, sc: 1.05, v: 'soft_puff',     ry:  2.15, spd: 0.42, keepAtNight: false },
    { x:   18, y: 28.6, z:   14, sc: 1.20, v: 'classic',       ry: -1.10, spd: 0.42, keepAtNight: true  },
    { x:  138, y: 30.0, z:  -26, sc: 1.15, v: 'soft_puff',     ry:  0.80, spd: 0.42, keepAtNight: false },
    { x: -132, y: 28.0, z:   92, sc: 1.08, v: 'tower_cumulus', ry:  1.75, spd: 0.42, keepAtNight: false },
    { x:  -10, y: 29.4, z:  112, sc: 1.12, v: 'classic',       ry: -2.20, spd: 0.42, keepAtNight: false },
    { x:  112, y: 30.2, z:   82, sc: 1.08, v: 'soft_puff',     ry:  0.45, spd: 0.42, keepAtNight: true  },
    // Mid layer (y: 36.4~39.2, speed: 0.30) — larger broad cloud banks & towering cumulus
    { x:  -92, y: 37.8, z:  -96, sc: 1.32, v: 'wide_bank',     ry:  0.22, spd: 0.30, keepAtNight: true  },
    { x:   30, y: 36.4, z: -122, sc: 1.22, v: 'tower_cumulus', ry: -0.45, spd: 0.30, keepAtNight: false },
    { x:  146, y: 38.6, z:  -84, sc: 1.25, v: 'wide_bank',     ry: -0.28, spd: 0.30, keepAtNight: false },
    { x: -156, y: 36.6, z:   18, sc: 1.24, v: 'tower_cumulus', ry:  0.85, spd: 0.30, keepAtNight: false },
    { x:  -36, y: 38.2, z:  -16, sc: 1.36, v: 'wide_bank',     ry:  0.14, spd: 0.30, keepAtNight: true  },
    { x:   84, y: 39.2, z:   26, sc: 1.35, v: 'classic',       ry: -0.75, spd: 0.30, keepAtNight: false },
    { x:  -78, y: 39.0, z:  118, sc: 1.30, v: 'classic',       ry:  1.25, spd: 0.30, keepAtNight: false },
    { x:   42, y: 37.6, z:   88, sc: 1.28, v: 'wide_bank',     ry: -0.18, spd: 0.30, keepAtNight: true  },
    { x:  158, y: 36.5, z:  116, sc: 1.18, v: 'tower_cumulus', ry:  2.05, spd: 0.30, keepAtNight: false },
    // High layer (y: 45.8~47.8, speed: 0.20) — high thin ribbons & grand wide bank
    { x: -122, y: 46.2, z:  -82, sc: 1.30, v: 'long_ribbon',   ry:  0.18, spd: 0.20, keepAtNight: true  },
    { x:   56, y: 47.4, z: -104, sc: 1.38, v: 'long_ribbon',   ry: -0.22, spd: 0.20, keepAtNight: false },
    { x:  -14, y: 46.8, z:    4, sc: 1.42, v: 'wide_bank',     ry:  0.12, spd: 0.20, keepAtNight: false },
    { x:  142, y: 45.8, z:  -14, sc: 1.28, v: 'long_ribbon',   ry:  0.26, spd: 0.20, keepAtNight: true  },
    { x: -104, y: 47.8, z:   86, sc: 1.34, v: 'long_ribbon',   ry: -0.16, spd: 0.20, keepAtNight: false },
    { x:   78, y: 46.5, z:  106, sc: 1.32, v: 'long_ribbon',   ry:  0.20, spd: 0.20, keepAtNight: false }
  ];
  skyCloudLayout.forEach(cfg => {
    const cl = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
    cl.position.set(cfg.x, cfg.y, cfg.z);
    cl.rotation.y = cfg.ry;
    worldGroup.add(cl);
    miracleAmbientProps.push({ kind: 'cloud', mesh: cl, baseX: cfg.x, speed: cfg.spd, keepAtNight: cfg.keepAtNight });
  });

  window.miracleSkyBirds = [];
  if (typeof window.createFlyingBirdMesh === 'function') {
    const birdPalettes = [
      ['#f8fafc', '#cbd5e1'], // 흰 갈매기/비둘기
      ['#f1f5f9', '#94a3b8'], // 회백색 바닷새
      ['#e2e8f0', '#64748b'], // 연회색 산새
      ['#f8fafc', '#475569']  // 제비/갈매기
    ];
    for (let b = 0; b < 16; b++) {
      const pal = birdPalettes[b % birdPalettes.length];
      const sc = 0.85 + (b % 4) * 0.18;
      const mesh = window.createFlyingBirdMesh(pal[0], pal[1], sc);
      // 갈릴리 바다, 마을 상공, 예루살렘 성전, 감람산 등 전역에 고르게 비행 궤도 분배
      const cx = -65 + ((b * 43) % 140);
      const cz = -78 + ((b * 59) % 156);
      const radX = 18 + (b % 5) * 7.5;
      const radZ = 15 + ((b + 2) % 4) * 8.0;
      const baseY = 15.5 + (b % 5) * 3.2;
      const dir = (b % 2 === 0) ? 1 : -1;
      const speed = (0.20 + (b % 4) * 0.055) * dir;
      const angle = (b / 16) * Math.PI * 2;
      mesh.position.set(cx + Math.cos(angle) * radX, baseY, cz + Math.sin(angle) * radZ);
      worldGroup.add(mesh);
      window.miracleSkyBirds.push({
        mesh,
        cx,
        cz,
        radX,
        radZ,
        baseY,
        angle,
        speed,
        bobAmp: 0.8 + (b % 3) * 0.45,
        flapSpeed: 8.5 + (b % 4) * 1.4,
        phase: b * 1.17
      });
    }
  }
}

// -------------------------------------------------------------------------
// 5. 메인 스테이지 순차 빛기둥(1→2→3→4) 및 비유·사건 무릎 높이 빛의 원 마커 생성기
// -------------------------------------------------------------------------
function createMiracleSpotMarker(x, z, colorHex, iconTitle, npcPreset = 'disciple', useTallBeam = true) {
  const by = getMiracleOpenWorldGroundHeight(x, z);
  const grp = new THREE.Group();

  let beam = null;
  let ring = null;
  let kneeAura = null;

  const buildTerrainConformingRingGeo = (innerR, outerR, segs) => {
    const geo = new THREE.RingGeometry(innerR, outerR, segs, 2);
    geo.rotateX(-Math.PI / 2);
    const posAttr = geo.attributes && geo.attributes.position;
    if (posAttr) {
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const gh = getMiracleOpenWorldGroundHeight(x + vx, z + vz);
        posAttr.setY(i, (gh - by) + 0.06);
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  };

  if (useTallBeam) {
    const beamGeo = new THREE.CylinderGeometry(1.08, 1.08, 48, 16, 1, true);
    beamGeo.translate(0, 24, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.30,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0.02, 0);

    ring = new THREE.Mesh(
      buildTerrainConformingRingGeo(1.35, 1.95, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    ring.position.set(0, 0, 0);
    grp.add(beam, ring);
  } else {
    if (typeof createIrregularKneeLightAura === 'function') {
      kneeAura = createIrregularKneeLightAura(colorHex, Math.abs(Math.round(x * 7 + z * 13)));
      grp.add(kneeAura);
    } else {
      ring = new THREE.Mesh(
        buildTerrainConformingRingGeo(1.15, 1.65, 20),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1
        })
      );
      ring.position.set(0, 0, 0);
      grp.add(ring);
    }
  }

  const guideNpc = createLowPolyPersonMesh(npcPreset, Math.abs(Math.round(x + z)));
  guideNpc.position.set(0, 0, 0);
  grp.add(guideNpc);

  grp.position.set(x, by, z);
  worldGroup.add(grp);

  const lbl = createWorldLabel(iconTitle);
  lbl.style.opacity = '0';

  return {
    group: grp,
    beam,
    ring,
    kneeAura,
    npcMesh: guideNpc,
    pos: new THREE.Vector3(x, by + 0.5, z),
    label: lbl
  };
}

function getNextActiveMainStageNumber() {
  if (!miracleMainStagesCleared[1]) return 1;
  if (!miracleMainStagesCleared[2]) return 2;
  if (!miracleMainStagesCleared[3]) return 3;
  if (!miracleMainStagesCleared[4]) return 4;
  return 5;
}

function syncMiracleMainStageSequentialBeams() {
  const allUnlocked = (typeof isMiracleAllStagesUnlocked === 'function' && isMiracleAllStagesUnlocked());
  const activeStageNum = getNextActiveMainStageNumber();
  const missionRunning = Boolean(miracleActiveFieldEvent);
  const showStage4Mary = Boolean(
    allUnlocked || miracleMainStagesCleared[3] || miracleMainStagesCleared[4] || miracleIsPostResurrection
  );

  miracleStageSpots.forEach(sp => {
    const isCleared = Boolean(miracleMainStagesCleared[sp.stageNum]);
    sp.cleared = isCleared;

    if (sp.stageNum === 4) {
      if (sp.group) sp.group.visible = showStage4Mary;
      if (!showStage4Mary) {
        if (sp.beam) sp.beam.visible = false;
        if (sp.ring) sp.ring.visible = false;
        if (sp.label) sp.label.style.opacity = '0';
        return;
      }
    }

    const isCurrentTurn = (sp.stageNum === activeStageNum);
    const isAccessible = allUnlocked || isCurrentTurn || isCleared;

    if (sp.beam) {
      sp.beam.visible = !missionRunning && (isCurrentTurn || (allUnlocked && sp.stageNum === 5));
    }
    if (sp.ring && sp.ring.material) {
      sp.ring.material.color.setHex(isCleared ? 0x10b981 : (isAccessible ? sp.color : 0x64748b));
      sp.ring.visible = !missionRunning && isAccessible;
    }
    if (sp.label) {
      if (sp.stageNum === 5 && miracleAscensionSeen) {
        sp.label.innerHTML = '☁️ [감람산 언덕] 승천하신 주님을 바라보는 제자들 (다가가면 엔딩 세상)';
      } else if (isCleared) {
        sp.label.innerHTML = `✅ ${sp.title}${allUnlocked ? ' (자유 입장)' : ''}`;
      } else if (isAccessible) {
        sp.label.innerHTML = `✨ ${sp.title}`;
      } else {
        sp.label.innerHTML = `🔒 ${sp.title} (스테이지 ${sp.stageNum - 1} 완료 후 진행)`;
      }
    }
  });

  const showCrossesAndTomb = Boolean(window.isMiracleMultiplayerMode) || Boolean(allUnlocked || miracleMainStagesCleared[3] || miracleMainStagesCleared[4] || miracleIsPostResurrection);
  if (miracleGolgothaCrossesGroup) {
    // 십자가 언덕의 세 십자가는 싱글 스테이지 3 해결 후 또는 온라인 마을에서 상시 표시!
    miracleGolgothaCrossesGroup.visible = showCrossesAndTomb;
  }
  if (miracleOpenWorldTombGroup) {
    miracleOpenWorldTombGroup.visible = showCrossesAndTomb;
  }
  if (miracleTombCoverGroup) {
    miracleTombCoverGroup.visible = !window.isMiracleMultiplayerMode && !showCrossesAndTomb;
  }
}

// 미션 진행 중에는 다른 모든 미션·스테이지의 발 주변 원형(kneeAura/ring/beam)을 일시 숨기고 종료 시 복원
function syncMiracleSpotMarkersForActiveMission() {
  const missionRunning = Boolean(miracleActiveFieldEvent);
  syncMiracleMainStageSequentialBeams();
  miracleEventSpots.forEach(ev => {
    const showMarker = !missionRunning;
    if (ev.kneeAura) ev.kneeAura.visible = showMarker;
    if (ev.ring) ev.ring.visible = showMarker;
    if (ev.beam) ev.beam.visible = showMarker;
  });
}

function spawnMiracleMainStageSpots() {
  miracleStageSpots = [];
  const allUnlocked = (typeof isMiracleAllStagesUnlocked === 'function' && isMiracleAllStagesUnlocked());

  const mainConfigs = [
    {
      stageNum: 1,
      subModeKey: 'main1_galilee',
      x: -82, z: -68,
      color: 0x38bdf8,
      npcPreset: 'peter',
      title: '⛵ [메인 스테이지 1] 깊은 곳으로! (제자 부르심)',
      introSpeaker: '어부 베드로',
      introText: '"밤새도록 물고기를 잡지 못했어, 좀 도와줄래?"',
      audioUrl: 'assets/voice/ep4_st1_peter01.mp3',
      greetingText: '"예수님과 함께 물고기를 잡았던 기억은 정말 놀라워! 너도 예수님의 제자가 되어보는 건 어때?"',
      greetingAudioUrl: 'assets/voice/ep4_st1_peter02.mp3',
      verseAudioUrl: 'assets/voice/ep4_st1_bible01.mp3'
    },
    {
      stageNum: 2,
      subModeKey: 'main2_loaves',
      x: 88, z: -82,
      color: 0xfacc15,
      npcPreset: 'disciple',
      title: '🍞 [메인 스테이지 2] 오병이어 사건: 마을이 내려다보이는 벳새다 언덕',
      introSpeaker: '제자 빌립과 안드레',
      introText: '"이 높은 언덕 위에서 내려다보니 마을과 갈릴리 바다가 한눈에 보이는구나! 예수님의 말씀을 들으러 모인 큰 무리를 먹이시는 오병이어 기적을 시작해 볼까?"',
      audioUrl: 'assets/voice/ep4_stage02_philip01.mp3',
      greetingText: '"반가워! 어린아이의 작은 도시락 하나로 오천 명이 배불리 먹고 열두 광주리나 남았던 기적을 우리 모두 잊지 못할 거야!"', // <== 끝에 쉼표(,) 추가!
      greetingAudioUrl: 'assets/voice/ep4_stage02_philip02.mp3', // <== 오타 수정
      verseAudioUrl: 'assets/voice/ep4_stage02_bible.mp3'
    },
    {
      stageNum: 3,
      subModeKey: 'main3_cross',
      x: -20, z: 68,
      color: 0xf43f5e,
      npcPreset: 'female_1',
      title: '✝️ [메인 스테이지 3] 십자가 사건: 골고다로 가는 길',
      introSpeaker: '예루살렘 여인들',
      introText: '"예수님께서 무거운 십자가를 지고 골고다 언덕으로 가고 계셔! 어서 그분이 가시는 길을 찾아가 도와드리자!"',
      audioUrl: 'assets/voice/ep4_stage03_girls01.mp3',
      greetingText: '"구레네 시몬처럼 예수님과 함께 골고다 언덕까지 십자가를 지고 올라가 주어서 정말 고마워요! 우리를 향한 예수님의 크신 사랑을 기억해요."', // <== 끝에 쉼표(,) 추가!
      greetingAudioUrl: 'assets/voice/ep4_stage03_girls02.mp3', // <== 오타 수정
      verseAudioUrl: 'assets/voice/ep4_stage03_bible.mp3'
    },
    {
      stageNum: 4,
      subModeKey: 'main4_tomb',
      x: -16, z: 84,
      color: 0xa855f7,
      npcPreset: 'woman',
      title: '🌅 [메인 스테이지 4] 빈 무덤 찾기: 안식일 후 첫날 새벽',
      introSpeaker: '막달라 마리아',
      introText: '"안식일이 지나고 새벽이 밝았어요! 마을 사람들의 단서를 따라 예수님이 묻히신 동산 무덤을 찾아가요!"',
      audioUrl: 'assets/voice/ep4_stage04_maria01.mp3',
      greetingText: '"예수님께서 말씀하시던 대로 다시 살아나셨어요! 이제 부활하신 예수님의 증언들을 만나고 동남쪽 감람산으로 올라가 보세요!"', // <== 끝에 쉼표(,) 추가!
      greetingAudioUrl: 'assets/voice/ep4_stage04_maria02.mp3', // <== 오타 수정
      verseAudioUrl: 'assets/voice/ep4_stage04_bible.mp3'
    }
  ];

  mainConfigs.forEach(cfg => {
    const cleared = Boolean(miracleMainStagesCleared[cfg.stageNum]);
    const marker = createMiracleSpotMarker(
      cfg.x,
      cfg.z,
      cleared ? 0x22c55e : cfg.color,
      cfg.title,
      cfg.npcPreset,
      true
    );
    let companionSoldier = null;
    if (cfg.stageNum === 3 && marker.group) {
      companionSoldier = (typeof window.createRomanSoldierMesh === 'function')
        ? window.createRomanSoldierMesh(0)
        : createLowPolyPersonMesh('soldier', 3);
      const sdx = 1.75;
      const sdz = -0.55;
      const baseY = getMiracleOpenWorldGroundHeight(cfg.x, cfg.z);
      const soldierY = getMiracleOpenWorldGroundHeight(cfg.x + sdx, cfg.z + sdz);
      companionSoldier.position.set(sdx, soldierY - baseY, sdz);
      companionSoldier.rotation.y = 0.28;
      marker.group.add(companionSoldier);
    }
    miracleStageSpots.push({
      ...cfg,
      ...marker,
      companionSoldier,
      cleared,
      _requireLeaveZone: false
    });
  });

  if (miracleIsPostResurrection || allUnlocked) {
    const isPostAsc = Boolean(miracleAscensionSeen);
    const ascMarker = createMiracleSpotMarker(
      88, 74, 0xfef08a,
      isPostAsc
        ? '☁️ [감람산 언덕] 승천하신 주님을 바라보는 제자들 (다가가면 엔딩 세상)'
        : '👑 [최종 엔딩] 감람산 : 예수님의 승천과 재림의 약속',
      isPostAsc ? 'disciple' : 'jesus',
      true
    );
    // 승천 이후 다시 감람산 언덕에 올라오면 예수님은 없고 제자들이 모여 하늘을 바라보는 모습 표현!
    if (isPostAsc && ascMarker.group) {
      if (ascMarker.npcMesh && ascMarker.npcMesh.userData && ascMarker.npcMesh.userData.head) {
        ascMarker.npcMesh.userData.head.rotation.x = -0.38;
      }
      [[-1.8, -0.7, 0.3], [1.8, -0.6, -0.35], [-0.9, 1.5, 0.15], [1.1, 1.4, -0.2]].forEach(([dx, dz, ry], di) => {
        const dMesh = createLowPolyPersonMesh('disciple', 50 + di);
        dMesh.position.set(dx, 0, dz);
        dMesh.rotation.y = ry;
        if (dMesh.userData && dMesh.userData.head) dMesh.userData.head.rotation.x = -0.35;
        ascMarker.group.add(dMesh);
      });
    }

    miracleStageSpots.push({
      stageNum: 5,
      subModeKey: 'ascension',
      x: 88, z: 74,
      color: 0xfef08a,
      title: isPostAsc
        ? '☁️ [감람산 언덕] 승천하신 주님을 바라보는 제자들'
        : '👑 [최종 엔딩] 감람산 : 예수님의 승천과 재림의 약속',
      introSpeaker: isPostAsc ? '감람산의 제자들' : '부활하신 예수님',
      introText: isPostAsc
        ? '"예수님께서 구름을 타고 하늘로 승천하셨어요! 천사들이 \'하늘로 가심을 본 그대로 다시 오시리라\'고 약속해 주었답니다. 승천 이후의 감람산 엔딩 세상으로 가보시겠어요?"'
        : '"하늘과 땅의 모든 권세를 내게 주셨으니, 그러므로 너희는 가서 모든 민족을 제자로 삼으라! 볼지어다 내가 세상 끝날까지 너희와 항상 함께 있으리라!"',
      
      // ▼ 새로 추가된 부분: isPostAsc 상태에 따라 오디오 파일 경로도 분기 처리합니다.
      audioUrl: isPostAsc
        ? 'assets/voice/ep4_stage05_diciples.mp3' // 승천 완료 후 재방문 음성 (재방문 시 isPostAsc 분기만 사용)
        : 'assets/voice/ep4_stage05_jesus01.mp3',    // 최초 입장 안내 음성
      ...ascMarker,
      cleared: false,
      _requireLeaveZone: false
    });
  }

  syncMiracleMainStageSequentialBeams();
}

function spawnMiracleRumorNpcs() {
  miracleRumorNpcs = [];

  const rumorConfigs = [
    { x: -12, z: -64, cat: 'rumor',      nbId: 'rumor_cana',      speaker: '가나 마을 이웃',   text: '"가나 혼인잔치에 포도주가 떨어졌대! 북쪽 잔치집 하인들에게 물항아리 6개를 날라주면 놀라운 일을 볼 수 있을 거야!"' },
    { x:  7.5, z: -44.0, cat: 'rumor',      nbId: 'rumor_paralytic', speaker: '가버나움 청년',    text: '"가버나움 집에 사람이 가득해서 들어갈 수가 없대! 네 친구가 중풍병자 들것을 메고 지붕 계단으로 올라가려나 봐!"' },
    { x: -44.5, z: -66.0, cat: 'eyewitness', nbId: 'rumor_storm', extraNbIds: ['mir_storm'], speaker: '갈릴리 늙은 어부', text: '"내가 서쪽 바닷가에서 똑똑히 봤소! 그분이 바람과 바다를 꾸짖으시니 거센 풍랑이 즉시 잠잠해졌다오!"' },
    { x:  48, z: -62, cat: 'rumor',      nbId: 'rumor_loaves',    speaker: '벳새다 목동',      text: '"동북쪽 저 높은 오병이어 언덕 위로 올라가 봐! 마을 전체가 내려다보이는 곳에서 보리떡 다섯 개와 물고기 두 마리로 오천 명을 먹이셨대!"' },
    { x:   4, z: -34, cat: 'word',       nbId: 'wd_john316',      speaker: '갈릴리 서기관',    text: '"예수님께서 밤에 찾아온 니고데모에게 \'하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니...\'라고 말씀하셨다네."' },
    { x:  28, z: -30, cat: 'rumor',      nbId: 'rumor_children',  speaker: '갈릴리 어머니',    text: '"예수님이 아이들을 안으시고 축복해 주신대요! 동쪽 올리브 숲 근처의 아이들을 예수님께 안내해 주세요!"' },

    { x: -18, z: -12, cat: 'eyewitness', nbId: 'rumor_well',      speaker: '수가성 마을 주민', text: '"우물가에 갔던 여인이 물동이를 버려두고 달려와서 \'내가 행한 모든 일을 알아맞히신 그리스도를 보라!\'고 외쳤어요!"' },
    { x:  24, z:  -4, cat: 'rumor',      nbId: 'rumor_zacchaeus', speaker: '여리고 상인',      text: '"세리장 삭개오가 키가 작아서 예수님을 보려고 동쪽 길가 커다란 뽕나무(돌무화과나무) 위로 올라갔대!"' },
    { x:   8, z:  16, cat: 'rumor',      nbId: 'rumor_samaritan', speaker: '광야 순례자',      text: '"여리고로 내려가는 바위 길가에 다친 여행자가 쓰러져 있대! 누가 진정한 이웃이 되어 도와줄 수 있을까?"' },
    { x: -24, z:  22, cat: 'eyewitness', nbId: 'rumor_lepers',    speaker: '사마리아 나그네',  text: '"열 명의 나병환자가 고침을 받았는데, 오직 사마리아 사람 한 명만 돌아와 큰 소리로 하나님께 감사드렸대요!"' },
    { x: -10, z:   4, cat: 'word',       nbId: 'wd_matt1128',     speaker: '쉼을 얻은 여행자', text: '"예수님이 \'수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라\' 하신 말씀이 제 마음에 큰 위로가 되었어요."' },

    { x:   0, z:  34, cat: 'rumor',      nbId: 'rumor_palm',      speaker: '예루살렘 청년',    text: '"예수님이 어린 나귀를 타고 성문으로 오신대요! 길가의 종려나무 가지를 모아 환영 행렬 길을 준비해요!"' },
    { x:  12, z:  60, cat: 'eyewitness', nbId: 'rumor_widow',     speaker: '성전 문지기',      text: '"성전 헌금함 앞에서 예수님이 부자들보다 두 렙돈을 넣은 가난한 과부를 가장 크게 칭찬하셨소!"' },
    { x: -14, z:  54, cat: 'word',       nbId: 'wd_john146',      speaker: '다락방 제자',      text: '"예수님께서 저희의 발을 직접 씻겨 주시며 \'내가 곧 길이요 진리요 생명이니\'라고 말씀하셨습니다."' },
    // 성전 전면 계단 앞 바깥뜰 광장(x: -5.5, z: 59.5)에 배치하여 성전 기단과 겹치지 않게 보정
    { x: -5.5, z: 59.5, cat: 'rumor',    nbId: 'rumor_identity',  speaker: '예루살렘 순례객',  text: '"어떤 사람은 침례 요한이나 선지자라 하지만, 베드로는 \'주는 그리스도시요 살아 계신 하나님의 아들이시니이다\'라고 고백했대!"',
      quiz: {
        q: '시몬 베드로가 고백한 예수님은 누구이신가요?',
        opts: ['그리스도시요 살아 계신 하나님의 아들', '로마 제국의 장군', '애굽의 지혜로운 학자'],
        ans: 0
      }
    }
  ];

  const getRumorNpcLabelHtml = (cat, speaker, collected) => {
    if (collected) {
      if (cat === 'word') return `✅ 수집한 말씀 · ${speaker}`;
      if (cat === 'eyewitness') return `✅ 수집한 목격담 · ${speaker}`;
      return `✅ 수집한 소문 · ${speaker}`;
    }
    const catBadge = cat === 'eyewitness' ? '🔵목격담' : (cat === 'word' ? '🟣말씀' : '🟡소문');
    return `${catBadge} · ${speaker}`;
  };

  rumorConfigs.forEach((rc, idx) => {
    const by = getMiracleOpenWorldGroundHeight(rc.x, rc.z);
    const mesh = createLowPolyPersonMesh('villager', idx);
    mesh.position.set(rc.x, by, rc.z);
    worldGroup.add(mesh);

    const alreadyCollected = Boolean(rc.nbId && miracleCollectedIds.has(rc.nbId));
    const lbl = createWorldLabel(getRumorNpcLabelHtml(rc.cat, rc.speaker, alreadyCollected));
    lbl.style.opacity = '0';

    miracleRumorNpcs.push({
      ...rc,
      mesh,
      homeX: rc.x,
      homeZ: rc.z,
      targetX: rc.x + (Math.random() - 0.5) * 6.0,
      targetZ: rc.z + (Math.random() - 0.5) * 6.0,
      radius: 5.5,
      speed: 1.75,
      heading: Math.random() * Math.PI * 2,
      waitTimer: (idx % 3) * 0.7,
      pos: new THREE.Vector3(rc.x, by + 0.5, rc.z),
      talked: alreadyCollected,
      _prompted: 0,
      _requireLeaveZone: false,
      phase: idx * 1.1,
      label: lbl
    });
  });
}

// -------------------------------------------------------------------------
// 6. 선택형 이벤트(10종) + 비유 미니게임(4종) + 부활 이후 이벤트(3종) 카탈로그
// -------------------------------------------------------------------------
function getMiracleOptionalEventsCatalog() {
  return [
    {
      id: 'ev_cana',
      category: 'story',
      title: '🏺 ① 가나 혼인잔치: 물 채운 항아리 6개 찾기',
      x: -4, z: -69,
      color: 0xe11d48,
      npcPreset: 'disciple',
      speaker: '혼인잔치 하인',
      introText: '"잔치 포도주가 다 떨어졌어요! 마을 곳곳에 흩어져 있는 [물이 채워진 돌항아리] 6개를 찾아 잔치집으로 가져다주세요!"',
      greetingText: '"샬롬! 아까 물이 채워진 돌항아리 6개를 모아 주신 덕분에 잔치에 가장 향기로운 포도주가 넘쳐났답니다. 정말 고마워요!"',
      missionType: 'collect_deliver',
      itemStyle: 'water_amphora',
      spawnMode: 'openworld_wide',
      allowRooftopSpawn: true,
      itemCount: 6,
      itemColor: '#38bdf8',
      itemLabel: '🏺 물 채운 돌항아리',
      targetOffset: { x: 0, z: -2.2 },
      targetLabel: '🏺 가나 잔치집 (물항아리 전달)',
      completeSpeaker: '연회장',
      completeText: '"놀랍도다! 하인들이 떠다 준 물이 가장 향기롭고 좋은 포도주로 변하였도다! 예수님이 첫 표적을 행하시매 제자들이 그를 믿으니라." (요 2:1~11)',
      unlockNotebookIds: ['rumor_cana', 'mir_cana'],
      quiz: {
        q: '가나 혼인잔치에서 하인들이 예수님의 말씀에 순종해 돌항아리에 채운 것은 무엇인가요?',
        opts: ['맑은 물', '감람유 기름', '달콤한 꿀'],
        ans: 0
      }
    },
    {
      id: 'ev_paralytic',
      category: 'story',
      title: '🛏️ ② 네 친구와 중풍병자: 지붕 들것 협동 운반',
      x: 22, z: -43,
      color: 0x0284c7,
      npcPreset: 'disciple',
      speaker: '중풍병자의 네 친구',
      introText: '"열린 문 너머로 예수님이 말씀을 가르치고 계시지만 사람들이 가득해 들어갈 수가 없어요! 저희와 함께 들것을 메고 오른쪽 외벽 돌계단으로 지붕에 올라간 뒤, 지붕을 망치로 직접 뜯어 예수님 앞으로 내려드려요!"',
      greetingText: '"평안하신가요! 함께 지붕 위로 들것을 옮겨 주신 덕분에 우리 친구가 죄 사함을 받고 건강하게 걸어서 집으로 돌아갔어요!"',
      missionType: 'escort_guide',
      escortType: 'stretcher',
      noRooftopJesus: true,
      goalPos: { x: 22, y: 4.0, z: -52 },
      goalLabel: '🏠 가버나움 집 평지붕 위 (지붕 뚫고 내리기)',
      completeSpeaker: '예수님',
      completeText: '"예수께서 그들의 믿음을 보시고 중풍병자에게 이르시되 작은 자야 네 죄 사함을 받았느니라... 일어나 네 상을 가지고 집으로 가라!" (막 2:1~12)',
      unlockNotebookIds: ['rumor_paralytic', 'mir_paralytic'],
      quiz: {
        q: '지붕을 뜯고 중풍병자를 달아 내린 친구들에게서 예수님은 무엇을 보셨나요?',
        opts: ['그들의 믿음', '그들의 많은 재물', '그들의 화려한 옷'],
        ans: 0
      }
    },
    {
      id: 'ev_children',
      category: 'story',
      title: '👧 ④ 어린이들을 축복하시는 예수님: 나무 아래 예수님께 인도',
      x: 34, z: -38,
      color: 0xfacc15,
      npcPreset: 'child',
      speaker: '갈릴리 어린이들',
      introText: '"예수님을 꼭 만나고 싶은데 길을 모르겠어요! 멀리 있는 나무 아래에서 기다리시는 예수님께 우리를 인도해 주세요!"',
      greetingText: '"안녕! 예수님께서 우리를 품에 안아 주시고 머리 위에 손을 얹어 축복해 주셨어! 정말 따뜻하고 기뻤어!"',
      missionType: 'escort_guide',
      escortType: 'children',
      randomTreeGoal: true,
      goalPos: { x: 42, y: 0, z: -48 },
      goalLabel: '✨ 나무 아래 계신 예수님',
      completeSpeaker: '예수님',
      completeText: '"어린아이들이 내게 오는 것을 용납하고 금하지 말라 하나님의 나라가 이런 자의 것이니라 하시고 그들을 안고 안수하사 축복하시니라." (막 10:13~16)',
      unlockNotebookIds: ['rumor_children', 'wd_mark1014'],
      quiz: {
        q: '예수님은 어린아이들이 다가올 때 어떻게 하셨나요?',
        opts: ['안으시고 안수하며 축복해 주셨다', '어른이 될 때까지 오지 말라고 하셨다', '멀리서만 바라보게 하셨다'],
        ans: 0
      }
    },
    {
      id: 'ev_well',
      category: 'eyewitness',
      title: '⛲ ③ 수가성 우물가의 여인: 기쁜 소식 전파 동행',
      x: -29, z: -12,
      color: 0x0ea5e9,
      npcPreset: 'woman',
      speaker: '수가성 여인',
      introText: '"우물가에서 메시아를 만났어요! 제가 마을 사람 3명에게 달려가 기쁜 소식을 전할 때 너무 멀어지지 않게 꼭 따라와 주세요!"',
      greetingText: '"반가워요! 예수님께서 주신 영생하도록 솟아나는 샘물 덕분에 제 마음의 목마름이 완전히 사라졌답니다!"',
      missionType: 'follow_messenger',
      itemCount: 3,
      maxFollowDist: 15.0,
      completeSpeaker: '수가성 마을 주민들',
      completeText: '"이제 우리가 믿는 것은 네 말로 인함이 아니니 이는 우리가 친히 듣고 그가 참으로 세상의 구주신 줄 앎이라!" (요 4:4~42)',
      unlockNotebookIds: ['rumor_well', 'wd_john414'],
      quiz: {
        q: '예수님이 우물가의 여인에게 주겠다고 하신 것은 무엇인가요?',
        opts: ['영원히 목마르지 아니하는 생수', '황금 두루마리', '은화 서른 개'],
        ans: 0
      }
    },
    {
      id: 'ev_zacchaeus',
      category: 'story',
      title: '🌳 ⑤ 삭개오를 찾아라: 여리고 나무 숲 속 삭개오 찾기',
      x: 27, z: -5,
      color: 0x8b5cf6,
      npcPreset: 'villager',
      speaker: '여리고 주민',
      introText: '"예수님과 많은 군중이 여리고 나무 숲길로 오셨어요! 키 작은 세리장 삭개오가 돌무화과나무 위에 올라가 있으니 살펴 찾아보세요!"',
      greetingText: '"할렐루야! 예수님께서 오늘 삭개오의 집에 머무시며 구원이 이 집에 이르렀다고 선포하셨어요!"',
      missionType: 'find_observe',
      zacchaeusGrove: true,
      findTargetPos: { x: 38, y: 3.0, z: -2 },
      findTargetLabel: '🌳 나무 위에 올라간 삭개오 발견!',
      completeSpeaker: '예수님과 삭개오',
      completeText: '"인자가 온 것은 잃어버린 자를 찾아 구원하려 함이니라" (눅 19:10)',
      unlockNotebookIds: ['rumor_zacchaeus', 'wd_luke1910'],
      quiz: {
        q: '예수님을 만난 삭개오는 어떻게 변화되었나요?',
        opts: ['소유의 절반을 가난한 자들에게 나누고 잘못을 갚겠다고 회개했다', '더 많은 세금을 거두기로 했다', '문을 잠그고 숨었다'],
        ans: 0
      }
    },
    {
      id: 'ev_samaritan',
      category: 'parable',
      title: '🏺 ⑥ [비유 체험] 선한 사마리아인: 응급 처치 및 여관 부축',
      x: 15, z: 20,
      color: 0xf43f5e,
      npcPreset: 'disciple',
      speaker: '선한 사마리아인 (예수님의 비유 체험)',
      introText: '"[📖 예수님이 들려주신 비유] 다친 이웃을 여관 안 병상에 눕혀 두었어요! 마을 곳곳과 건물 2층을 돌아다니며 기름·포도주·붕대가 담긴 치료 꾸러미 3개를 찾아 여관 안 병상 옆으로 가져다주세요!"',
      greetingText: '"평안하시길! 다친 이웃을 불쌍히 여기고 자비를 베푸는 사람이야말로 예수님이 말씀하신 진정한 이웃이랍니다!"',
      missionType: 'samaritan_care',
      itemStyle: 'first_aid',
      deliverToInnBed: true,
      itemColor: '#d97706',
      itemLabel: '🏺 치료용 기름·붕대 꾸러미',
      targetOffset: { x: 10.1, z: 3.6 },
      targetLabel: '🛏️ 여관 안 병상 (다친 이웃 모시기)',
      completeSpeaker: '예수님',
      completeText: '"네 생각에는 이 세 사람 중에 누가 강도 만난 자의 이웃이 되겠느냐? 이르되 자비를 베푼 자니이다. 예수께서 이르시되 가서 너도 이와 같이 하라!" (눅 10:25~37)',
      unlockNotebookIds: ['rumor_samaritan', 'wd_luke1037'],
      quiz: {
        q: '선한 사마리아인의 비유에서 강도 만난 사람의 진정한 이웃은 누구였나요?',
        opts: ['불쌍히 여겨 상처를 치료하고 돌보아 준 사마리아 사람', '그냥 지나쳐 간 제사장', '모른 척 피해서 간 레위인'],
        ans: 0
      }
    },
    {
      id: 'ev_lepers',
      category: 'story',
      title: '🙏 ⑦ 열 명의 나병환자: 감사한 한 사람 찾아 예수님께 동행',
      x: -28, z: 16,
      color: 0xf59e0b,
      npcPreset: 'disciple',
      speaker: '고침 받은 나병환자',
      introText: '"예수님께서 저희 열 명을 모두 고쳐 주셨어요! 그중 하나님께 영광을 돌리러 돌아온 사마리아인이 마을 건물 사이 어딘가에 있다고 해요! 찾아가 보세요!"',
      greetingText: '"감사합니다! 예수님께 돌아와 하나님께 영광을 돌릴 때 \'네 믿음이 너를 구원하였다\'는 귀한 말씀을 들었답니다!"',
      missionType: 'lepers_gratitude',
      findTargetPos: { x: -18, y: 0, z: 22 },
      findTargetLabel: '🙏 돌아와 감사드린 사마리아인',
      completeSpeaker: '예수님',
      completeText: '"열 사람이 다 깨끗함을 받지 아니하였느냐 그 아홉은 어디 있느냐? 이 이방인 외에는 하나님께 영광을 돌리러 돌아온 자가 없느냐 하시고, 네 믿음이 너를 구원하였느니라 하시니라." (눅 17:11~19)',
      unlockNotebookIds: ['rumor_lepers', 'mir_lepers'],
      quiz: {
        q: '고침 받은 열 명의 나병환자 중 몇 명이 예수님께 돌아와 감사했나요?',
        opts: ['오직 한 명 (사마리아 사람)', '열 명 모두', '다섯 명'],
        ans: 0
      }
    },
    {
      id: 'ev_palm',
      category: 'story',
      title: '🌿 ⑧ 호산나 입성: 나귀 타신 예수님 환영 퍼레이드',
      x: 0, z: 39,
      color: 0x22c55e,
      npcPreset: 'disciple',
      speaker: '예루살렘 환영 무리',
      introText: '"예수님이 나귀를 타시고 예루살렘 성문으로 오십니다! 동·서쪽 산기슭에 있는 종려나무 가지 5개를 주워와 예루살렘 성문 앞 길에 펼쳐 깔아주세요!"',
      greetingText: '"호산나 다윗의 자손이여! 주의 이름으로 오시는 평화의 왕을 함께 맞이할 수 있어 참 기뻤습니다!"',
      missionType: 'palm_parade',
      itemStyle: 'palm_branch',
      itemColor: '#22c55e',
      itemLabel: '🌿 종려나무 가지',
      targetOffset: { x: 0, z: 3.5 },
      targetLabel: '🚪 예루살렘 성문 앞 길',
      completeSpeaker: '예루살렘 군중',
      completeText: '"호산나 다윗의 자손이여! 찬송하리로다 주의 이름으로 오시는 이여 가장 높은 곳에서 호산나 하더라!" (마 21:1~11)',
      unlockNotebookIds: ['rumor_palm'],
      quiz: {
        q: '예수님이 예루살렘에 입성하실 때 군중들이 길에 펴고 흔든 나뭇가지는 무엇인가요?',
        opts: ['종려나무 가지', '단풍나무 가지', '소나무 가지'],
        ans: 0
      }
    },
    {
      id: 'ev_washfeet',
      category: 'story',
      title: '🧺 ⑨ 섬김의 다락방: 제자들의 발을 씻겨 드리기',
      x: -24, z: 51,
      color: 0x38bdf8,
      npcPreset: 'disciple',
      speaker: '사도 요한',
      introText: '"예수님께서 제자들의 발을 씻겨 주시려고 해요! 주변 건물 사이에 흩어진 [깨끗한 아마포 수건] 3개를 찾아 저 건물 외벽 계단으로 올라가 2층 다락방 안에 갖다두어 주세요!"',
      greetingText: '"예수님께서 친히 우리의 발을 씻겨 주시며 보여 주신 겸손과 사랑의 새 계명을 평생 마음에 새기겠습니다!"',
      missionType: 'washfeet_service',
      itemStyle: 'folded_towel',
      deliverToUpperRoom: true,
      itemColor: '#f8fafc',
      itemLabel: '🧺 깨끗한 아마포 수건',
      targetOffset: { x: 0, z: 7.0 },
      targetLabel: '🏠 2층 다락방 안 물대야',
      completeSpeaker: '예수님',
      completeText: '"내가 주와 또는 선생이 되어 너희 발을 씻었으니 너희도 서로 발을 씻어 주는 것이 옳으니라. 내가 너희에게 행한 것 같이 너희도 행하게 하려 하여 본을 보였노라." (요 13:1~15)',
      unlockNotebookIds: ['wd_john1314'],
      quiz: {
        q: '예수님이 제자들의 발을 직접 씻겨 주신 이유는 무엇인가요?',
        opts: ['서로 사랑하고 겸손히 섬기는 본을 보여 주시기 위해', '발이 가장 더러웠기 때문에', '신발을 새로 사주시기 위해'],
        ans: 0
      }
    },
    {
      id: 'ev_widow',
      category: 'story',
      title: '🪙 ⑩ 두 렙돈을 드린 과부: 성전 헌금함 관찰',
      x: 10.4, z: 61.0,
      color: 0xeab308,
      npcPreset: 'woman',
      speaker: '성전 앞 제자',
      introText: '"예수님께서 성전 헌금함 맞은편에 앉아 사람들이 어떻게 헌금하는지 보고 계세요. 성전 동쪽 헌금함 앞에 다가가 가난한 과부가 두 렙돈을 넣는 장면을 지켜보세요!"',
      greetingText: '"하나님은 겉모습이나 금액의 많고 적음이 아니라, 마음을 다해 드리는 중심을 가장 귀하게 보신다는 것을 배웠어요!"',
      missionType: 'find_observe',
      widowCutscene: true,
      findTargetPos: { x: 11.8, y: 0, z: 69.5 },
      findTargetLabel: '🪙 성전 헌금함 앞 가난한 과부 (다가가서 관찰)',
      completeSpeaker: '예수님',
      completeText: '"내가 진실로 너희에게 이르노니 이 가난한 과부는 헌금함에 넣는 모든 사람보다 많이 넣었도다. 그들은 다 풍족한 중에서 넣었거니와 이 과부는 그 가난한 중에서 자기의 모든 소유 곧 생활비 전부를 넣었느니라." (막 12:41~44)',
      unlockNotebookIds: ['rumor_widow', 'wd_mark1243'],
      quiz: {
        q: '예수님이 두 렙돈(작은 동전 두 개)을 넣은 과부를 칭찬하신 이유는 무엇인가요?',
        opts: ['금액의 크기보다 마음을 다해 자신의 전부를 드렸기 때문에', '동전이 황금으로 만들어졌기 때문에', '가장 큰 소리로 자랑하며 넣었기 때문에'],
        ans: 0
      }
    },
    {
      id: 'par_sower',
      category: 'parable',
      title: '🌱 [비유 미니게임 1] 씨 뿌리는 사람: 좋은 땅 만들기',
      x: -46, z: -28,
      color: 0x4ade80,
      npcPreset: 'disciple',
      speaker: '예수님의 비유 이야기',
      introText: '"[📖 예수님이 들려주신 비유] 산 근처의 거친 밭을 부드러운 좋은 땅(옥토)으로 가꿔 볼까요? 먼저 산기슭 밭 구역을 찾고 → 씨앗 바구니를 모은 뒤 → 돌과 가시덤불·잡초를 제거하고 땅을 고르게 정돈해 씨앗을 뿌려 보세요!"',
      greetingText: '"반가워요! 정성껏 가꾼 좋은 땅에 뿌린 씨앗이 햇살을 받으며 무럭무럭 자라나 30배, 60배, 100배의 열매를 맺고 있어요!"',
      missionType: 'sower_farm',
      itemStyle: 'seed_basket',
      allowRooftopSpawn: true,
      itemCount: 3,
      itemColor: '#fde047',
      itemLabel: '🧺 말씀의 씨앗 바구니',
      targetLabel: '🟫 산기슭 좋은 땅 밭',
      completeSpeaker: '예수님',
      completeText: '"좋은 땅에 뿌려졌다는 것은 말씀을 듣고 깨닫는 자니 결실하여 어떤 것은 백 배, 어떤 것은 육십 배, 어떤 것은 삼십 배가 되느니라!" (마 13:1~9)',
      unlockNotebookIds: ['par_sower'],
      quiz: {
        q: '씨 뿌리는 비유에서 30배, 60배, 100배의 열매를 맺은 땅은 어떤 땅인가요?',
        opts: ['말씀을 듣고 깨닫는 좋은 땅(옥토)', '새들이 먹어버린 길가', '뿌리가 말라버린 돌밭'],
        ans: 0
      }
    },
    {
      id: 'par_sheep',
      category: 'parable',
      title: '🐑 [비유 미니게임 2] 잃어버린 양: 언덕 아래 어린양 잡기',
      x: -66, z: 12,
      color: 0x38bdf8,
      npcPreset: 'disciple',
      speaker: '선한 목자 비유',
      introText: '"[📖 예수님이 들려주신 비유] 아흔아홉 마리 양을 두고 언덕 아래 광야에서 길을 잃은 어린양 한 마리를 찾아 잡아 주세요! 가까이 가면 놀라서 빠르게 도망칠 수 있으니 끝까지 쫓아가 보세요!"',
      greetingText: '"고마워요! 잃어버린 양 한 마리까지 끝까지 찾아내어 어깨에 메고 기뻐하시는 선한 목자 예수님의 사랑을 늘 기억해요!"',
      missionType: 'chase_sheep',
      findTargetLabel: '🐑 놀라 도망치는 잃어버린 어린양!',
      completeSpeaker: '예수님',
      completeText: '"찾아내면 즐거워 어깨에 메고 집에 와서 벗과 이웃을 불러 모으고 말하되 나와 함께 즐기자 나의 잃은 양을 찾아내었노라 하리라!" (눅 15:3~7)',
      unlockNotebookIds: ['par_sheep'],
      quiz: {
        q: '잃어버린 양 비유에서 목자는 양 한 마리를 잃어버렸을 때 어떻게 했나요?',
        opts: ['찾아낼 때까지 끝까지 찾아가 기뻐하며 어깨에 메고 왔다', '아흔아홉 마리가 있으니 포기했다', '양이 스스로 돌아올 때까지 잠을 잤다'],
        ans: 0
      }
    },
    {
      id: 'par_builder',
      category: 'parable',
      title: '🪨 [비유 미니게임 3] 반석 위에 세운 지혜로운 집',
      x: -89, z: -14,
      color: 0x60a5fa,
      npcPreset: 'disciple',
      speaker: '지혜로운 건축자 비유',
      introText: '"[📖 예수님이 들려주신 비유] 비가 내리고 창수가 나도 무너지지 않도록, 주변에 흩어진 주춧돌 4개를 모아 넓은 반석 바위 터 위에 집을 세워 보세요!"',
      greetingText: '"든든한 반석 위에 멋진 집이 세워졌어요! 예수님의 말씀을 듣고 행하는 지혜로운 삶을 살아가요!"',
      missionType: 'builder_storm',
      itemCount: 4,
      itemColor: '#94a3b8',
      itemLabel: '🪨 든든한 반석 주춧돌',
      sandSitePos: { x: -98, z: -12 },
      targetOffset: { x: 5, z: 11 },
      targetLabel: '⛰️ 언덕 위 단단한 반석 바위 터',
      completeSpeaker: '예수님',
      completeText: '"누구든지 나의 이 말을 듣고 행하는 자는 그 집을 반석 위에 지은 지혜로운 사람 같으리니 비가 내리고 창수가 나고 바람이 불어 그 집에 부딪치되 무너지지 아니하나니 이는 주추를 반석 위에 놓은 까닭이요!" (마 7:24~27)',
      unlockNotebookIds: ['par_builder'],
      quiz: {
        q: '반석 위에 집을 지은 지혜로운 사람은 누구를 가리키나요?',
        opts: ['예수님의 말씀을 듣고 그대로 실천(행)하는 사람', '말씀을 듣고도 행하지 않는 사람', '모래 위에 높게만 집을 짓는 사람'],
        ans: 0
      }
    },
    {
      id: 'par_mustard',
      category: 'parable',
      title: '🌼 [비유 미니게임 4] 겨자씨 비유: 작은 씨앗의 성장',
      x: 42, z: -20,
      color: 0xa3e635,
      npcPreset: 'child',
      speaker: '천국 겨자씨 비유',
      introText: '"[📖 예수님이 들려주신 비유] 모든 씨보다 아주 작은 겨자씨 한 알을 찾아 흙밭에 심고, 맑은 물 항아리를 찾아 물을 부어 주세요! 시간이 지나면 굵은 줄기와 넓은 잎, 노란 꽃이 달린 풍성한 관목으로 자라날 거예요!"',
      greetingText: '"아주 작은 겨자씨 한 알이 이렇게 굵고 단단한 줄기와 넓은 잎, 노란 꽃이 가득한 풍성한 관목으로 자라났어요! 우리 마음속 천국의 믿음도 이렇게 무럭무럭 자라날 거예요!"',
      missionType: 'mustard_grow',
      itemCount: 1,
      itemColor: '#facc15',
      itemLabel: '🔍 아주 작은 겨자씨',
      targetOffset: { x: 4, z: 0 },
      targetLabel: '🌱 겨자씨 흙밭',
      completeSpeaker: '예수님',
      completeText: '"천국은 마치 사람이 자기 밭에 갖다 심은 겨자씨 한 알 같으니 이는 모든 씨보다 작은 것이로되 자란 후에는 풀보다 커서 나무가 되매 공중의 새들이 와서 그 가지에 깃들이느니라!" (마 13:31~32)',
      unlockNotebookIds: ['par_mustard'],
      quiz: {
        q: '가장 작은 겨자씨가 자라나면 어떻게 되나요?',
        opts: ['큰 나무가 되어 공중의 새들이 와서 가지에 깃든다', '작은 풀잎으로 끝난다', '모래 속으로 사라진다'],
        ans: 0
      }
    },
  ];
}

function getMiraclePostResurrectionEventsCatalog() {
  return [
    {
      id: 'post_emmaus',
      category: 'story',
      title: '🚶 ⑪ [부활 이후] 엠마오로 가는 두 제자와의 동행',
      x: -48, z: 42,
      color: 0xfef08a,
      npcPreset: 'disciple',
      speaker: '엠마오로 가는 글로바와 친구',
      introText: '"슬픈 기색으로 엠마오로 내려가던 저희에게 한 나그네가 다가와 성경을 풀어주셨어요! 저희와 함께 마을 어딘가의 엠마오 식탁에서 기다리시는 예수님께 동행해 주세요!"',
      greetingText: '"길에서 우리에게 말씀하시고 성경을 풀어 주실 때에 우리 속에서 마음이 뜨겁지 아니하더냐! 주님이 참으로 살아나셨습니다!"',
      missionType: 'escort_guide',
      escortType: 'emmaus',
      randomEmmausGoal: true,
      goalPos: { x: -58, y: 0, z: 32 },
      goalLabel: '🍞 엠마오 식탁의 부활하신 예수님',
      completeSpeaker: '엠마오의 두 제자',
      completeText: '"그들과 함께 음식 잡수실 때에 떡을 가지사 축사하시고 떼어 그들에게 주시니 그들의 눈이 밝아져 그인 줄 알아보더니... 길에서 우리에게 말씀하시고 우리에게 성경을 풀어 주실 때에 우리 속에서 마음이 뜨겁지 아니하더냐!" (눅 24:13~35)',
      unlockNotebookIds: ['test_emmaus'],
      quiz: {
        q: '엠마오로 가던 두 제자는 언제 부활하신 예수님을 알아보았나요?',
        opts: ['함께 식사하며 예수님이 떡을 가져 축사하시고 떼어 주실 때', '성문 밖에서 말을 타실 때', '성전에서 돈을 바꾸실 때'],
        ans: 0
      }
    },
    {
      id: 'post_thomas',
      category: 'story',
      title: '🙌 ⑫ [부활 이후] 도마와 예수님: 손의 못자국 확인하기',
      x: -14.5, z: 60,
      color: 0x38bdf8,
      npcPreset: 'disciple',
      targetPreset: 'jesus',
      thomasCutscene: true,
      randomJesusSpawn: true,
      speaker: '사도 도마',
      introText: '"다른 제자들이 주님을 보았다고 했지만, 나는 그 손의 못 자국을 보고 내 손가락을 넣어 보지 않고는 믿지 못하겠소... 마을 어딘가에 나타나신 부활의 예수님을 찾아 손의 못 자국을 직접 확인해 보세요!"',
      greetingText: '"나의 주님이시요 나의 하나님이시니이다! 보지 못하고 믿는 자들에게 주시는 예수님의 복이 함께하시길 바랍니다!"',
      missionType: 'find_observe',
      findTargetPos: { x: -16.0, y: 0, z: 53.0 },
      findTargetLabel: '✨ 손의 못자국을 보여주시는 부활의 예수님',
      completeSpeaker: '예수님과 도마',
      completeText: '"도마가 대답하여 이르되 나의 주님이시요 나의 하나님이시니이다! 예수께서 이르시되 너는 나를 본 고로 믿느냐 보지 못하고 믿는 자들은 복되도다 하시니라." (요 20:24~29)',
      unlockNotebookIds: ['test_thomas'],
      quiz: {
        q: '부활하신 예수님을 만난 도마는 어떻게 고백했나요?',
        opts: ['나의 주님이시요 나의 하나님이시니이다', '당신은 훌륭한 선지자입니다', '다음에 다시 믿겠습니다'],
        ans: 0
      }
    },
    {
      id: 'post_breakfast',
      category: 'story',
      title: '🎣 ⑬ [부활 이후] 갈릴리 바닷가 낚시와 모닥불 아침 식사',
      x: -76, z: -76,
      color: 0xf97316,
      npcPreset: 'jesus',
      speaker: '바닷가에 서신 예수님',
      introText: '"얘들아, 갈릴리 바닷가에서 장대 낚시줄을 멀리 던져 물고기를 잡아 오렴! 잡은 물고기를 모닥불 숯불에 타지 않게 노릇노릇 구워 함께 아침 식사를 나누자!"',
      greetingText: '"내가 너희를 사랑한 것 같이 너희도 서로 사랑하고 내 어린 양을 먹이라!"',
      missionType: 'breakfast_fish_cook',
      itemCount: 3,
      itemColor: '#38bdf8',
      itemLabel: '🐟 갈릴리 물고기',
      targetOffset: { x: -7, z: 0 },
      targetLabel: '🔥 바닷가 숯불 모닥불',
      completeSpeaker: '예수님과 베드로',
      completeText: '"요한의 아들 시몬아 네가 이 사람들보다 나를 더 사랑하느냐? 주님 그러하나이다 내가 주님을 사랑하는 줄 주님께서 아시나이다. 예수께서 이르시되 내 어린 양을 먹이라!" (요 21:1~19)',
      unlockNotebookIds: ['test_breakfast', 'mir_fish'],
      quiz: {
        q: '갈릴리 바닷가에서 아침 식사를 마친 뒤 예수님이 베드로에게 세 번 당부하신 사명은 무엇인가요?',
        opts: ['내 양을 먹이라 (내 양을 치라)', '더 큰 고깃배를 만들어라', '로마로 가서 군대를 모아라'],
        ans: 0
      }
    }
  ];
}
// =========================================================================
// [ep4_miracle_world.js - 파트 3/3] 필드 이벤트 실행기 · 무릎 빛의 원 반짝임 · 완료 미션 인사/다시하기 · 오픈월드 루프
// - 반석 위에 지은 집 갇힘 방지 안전 텔레포트 적용
// - 중풍병자 들것 환자 모델링 및 지붕 뚫기 컷신(망치질, 하강 연출) 적용
// - 이전 스테이지 클리어 시 다음 스테이지 해금 동기화 확인
// - 대화창 활성화 시 캐릭터 이동 잠금 처리 적용 확인
// =========================================================================

// -------------------------------------------------------------------------
// [대화 중 이동 잠금 처리]
// NPC 대화창이 활성화되면 플레이어의 입력을 원천 차단하여 조작할 수 없게 만듭니다.
// -------------------------------------------------------------------------
const _origIsPlayerMovementLocked = window.isPlayerMovementLocked;
window.isPlayerMovementLocked = function() {
  let locked = false;
  if (typeof _origIsPlayerMovementLocked === 'function') {
    locked = _origIsPlayerMovementLocked();
  }
  if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') {
    return locked;
  }
  return locked || 
         (miracleActiveFieldEvent && (miracleActiveFieldEvent.cutsceneActive || miracleActiveFieldEvent.type === 'breakfast_fish_cook')) || 
         (miracleDialogState && miracleDialogState.active) ||
         Boolean(window.MiracleMpVillage && window.MiracleMpVillage.mpFishing && window.MiracleMpVillage.mpFishing.active) ||
         Boolean(window.MiracleMpVillage && window.MiracleMpVillage.dorcasCutscene && window.MiracleMpVillage.dorcasCutscene.active) ||
         Boolean(window.__ep4OpeningVideoActive) ||
         Boolean(window.__ep4EndingVideoActive) ||
         Boolean(window.miracleOpenWorldIntroFlyover && window.miracleOpenWorldIntroFlyover.active);
};


const _origIsPlayerJumpLockedWorld = window.isPlayerJumpLocked;
window.isPlayerJumpLocked = function () {
  if (typeof _origIsPlayerJumpLockedWorld === 'function' && _origIsPlayerJumpLockedWorld()) {
    return true;
  }
  if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') {
    return false;
  }
  if (window.MiracleMpVillage && window.MiracleMpVillage.mpFishing && window.MiracleMpVillage.mpFishing.active) {
    return true;
  }
  if (window.MiracleMpVillage && window.MiracleMpVillage.dorcasCutscene && window.MiracleMpVillage.dorcasCutscene.active) {
    return true;
  }
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (fe && fe.cutsceneActive) {
    return true;
  }
  if (fe && fe.roofWorkState && fe.roofWorkState.active && fe.roofWorkState.activeSpotIdx >= 0) {
    return true;
  }
  return false;
};

window.getPlayerJumpLockedMessage = function () {
  if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') {
    return null;
  }
  if (window.MiracleMpVillage && window.MiracleMpVillage.mpFishing && window.MiracleMpVillage.mpFishing.active) {
    return '🎣 낚시 중에는 점프할 수 없어요!';
  }
  if (window.MiracleMpVillage && window.MiracleMpVillage.dorcasCutscene && window.MiracleMpVillage.dorcasCutscene.active) {
    return '✨ 이벤트 연출 중에는 잠시 기다려 주세요!';
  }
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (fe && fe.roofWorkState && fe.roofWorkState.active && fe.roofWorkState.activeSpotIdx >= 0) {
    return '🔨 지붕을 뜯는 중에는 점프할 수 없어요! 망치질 버튼을 눌러주세요!';
  }
  return null;
};
function spawnMiracleOptionalEventSpots() {
  miracleEventSpots = [];
  const allCatalog = [...getMiracleOptionalEventsCatalog()];
  const showPostRes = Boolean(
    miracleIsPostResurrection ||
    (typeof isMiracleAllStagesUnlocked === 'function' && isMiracleAllStagesUnlocked())
  );
  if (showPostRes) {
    allCatalog.push(...getMiraclePostResurrectionEventsCatalog());
  }

  allCatalog.forEach(ev => {
    // 멀티플레이 맵에서는 확장형 반석 위의 집 협동 미션(mp_rock_house)이 해당 구역을 담당하므로 개인용 par_builder 마커는 중복 배치 제외
    if (window.isMiracleMultiplayerMode && ev.id === 'par_builder') return;
    const isCompleted =
      (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds.has(ev.id)) ||
      (ev.id !== 'ev_palm' && ev.unlockNotebookIds && ev.unlockNotebookIds.every(id => miracleCollectedIds.has(id)));
    // useTallBeam = false 로 설정하여 긴 빛기둥 대신 무릎 높이의 불규칙 빛의 원(kneeAura) 적용
    const marker = createMiracleSpotMarker(
      ev.x,
      ev.z,
      isCompleted ? 0x10b981 : ev.color,
      isCompleted ? `✅ ${ev.title} (인사·다시하기)` : ev.title,
      ev.npcPreset,
      false
    );

    // 엠마오 두 제자(글로바와 친구)는 나란히 서 있는 2명의 제자로 표시!
    if (ev.id === 'post_emmaus' && marker && marker.group) {
      const friendNpc = createLowPolyPersonMesh('disciple', 19);
      friendNpc.position.set(1.05, 0, -0.25);
      friendNpc.rotation.y = -0.35;
      marker.group.add(friendNpc);
      marker.companionNpc = friendNpc;
    }

    miracleEventSpots.push({
      ...ev,
      ...marker,
      completed: isCompleted,
      _requireLeaveZone: false
    });
  });
}

// -------------------------------------------------------------------------
// 7. 오픈월드 안전 야외 랜덤 스폰 헬퍼 & 필드 이벤트 실행기 (전면 고도화)
// -------------------------------------------------------------------------
function isPointOutsideAllBuildings(x, z, pad = 1.65) {
  if (x > 99.5 || z < -99.5 || z > 99.5) return false;
  const shoreX = (typeof window.getMiracleWestShoreLineX === 'function')
    ? window.getMiracleWestShoreLineX(z)
    : -92.0;
  if (x < shoreX + 4.0) return false;

  const gy = getMiracleOpenWorldGroundHeight(x, z);
  if (gy < -0.15) return false;

  const bList = Array.isArray(window.miracleBuildingBounds) ? window.miracleBuildingBounds : [];
  for (let i = 0; i < bList.length; i++) {
    const b = bList[i];
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) return false;
  }

  const cPad = Math.max(0.85, pad * 0.72);
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (x >= c.minX - cPad && x <= c.maxX + cPad && z >= c.minZ - cPad && z <= c.maxZ + cPad) return false;
  }

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.topY > gy + 0.85 && x >= p.minX - 0.8 && x <= p.maxX + 0.8 && z >= p.minZ - 0.8 && z <= p.maxZ + 0.8) {
      return false;
    }
  }
  return true;
}
window.isPointOutsideAllBuildings = isPointOutsideAllBuildings;

function findSafeOpenWorldOutdoorPos(opts = {}) {
  const cx = (opts.cx !== undefined) ? opts.cx : 0;
  const cz = (opts.cz !== undefined) ? opts.cz : 0;
  const minDist = opts.minDist || 0;
  const maxDist = opts.maxDist || 45;
  const avoidList = opts.avoidList || [];
  const minSpacing = opts.minSpacing || 6.0;
  const pad = opts.pad || 1.65;
  const bList = Array.isArray(window.miracleBuildingBounds) ? window.miracleBuildingBounds : [];

  const isSpaced = (x, z, sp) => {
    for (let i = 0; i < avoidList.length; i++) {
      if (Math.hypot(x - avoidList[i].x, z - avoidList[i].z) < (avoidList[i].r || sp)) return false;
    }
    return true;
  };

  for (let attempt = 0; attempt < 180; attempt++) {
    let tx, tz;
    if (opts.nearBuildings && bList.length > 0 && attempt < 110) {
      const b = bList[Math.floor(Math.random() * bList.length)];
      const side = Math.floor(Math.random() * 4);
      const off = 2.4 + Math.random() * 3.8;
      if (side === 0) { tx = b.minX - off; tz = b.minZ + Math.random() * (b.maxZ - b.minZ); }
      else if (side === 1) { tx = b.maxX + off; tz = b.minZ + Math.random() * (b.maxZ - b.minZ); }
      else if (side === 2) { tx = b.minX + Math.random() * (b.maxX - b.minX); tz = b.minZ - off; }
      else { tx = b.minX + Math.random() * (b.maxX - b.minX); tz = b.maxZ + off; }
      const d = Math.hypot(tx - cx, tz - cz);
      if (d < minDist || d > maxDist) continue;
    } else if (opts.mountainSlopes) {
      // 동쪽·서남쪽·남쪽·동북쪽 산기슭 영역 중에서 무작위 선택
      const zone = Math.floor(Math.random() * 4);
      if (zone === 0) { tx = 62 + Math.random() * 34; tz = -88 + Math.random() * 172; }
      else if (zone === 1) { tx = -86 + Math.random() * 32; tz = 48 + Math.random() * 44; }
      else if (zone === 2) { tx = -55 + Math.random() * 135; tz = 82 + Math.random() * 16; }
      else { tx = 58 + Math.random() * 38; tz = -96 + Math.random() * 42; }
    } else if (opts.xMin !== undefined && opts.xMax !== undefined && opts.zMin !== undefined && opts.zMax !== undefined) {
      tx = opts.xMin + Math.random() * (opts.xMax - opts.xMin);
      tz = opts.zMin + Math.random() * (opts.zMax - opts.zMin);
      if (minDist > 0 && Math.hypot(tx - cx, tz - cz) < minDist) continue;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const rad = minDist + Math.random() * Math.max(2.0, maxDist - minDist);
      tx = cx + Math.cos(ang) * rad;
      tz = cz + Math.sin(ang) * rad;
    }

    if (!isPointOutsideAllBuildings(tx, tz, attempt > 120 ? 1.15 : pad)) continue;
    const gy = getMiracleOpenWorldGroundHeight(tx, tz);
    if (opts.minY !== undefined && gy < opts.minY && attempt < 110) continue;
    if (opts.maxY !== undefined && gy > opts.maxY && attempt < 130) continue;
    const curSp = attempt > 110 ? minSpacing * 0.55 : minSpacing;
    if (!isSpaced(tx, tz, curSp)) continue;
    return { x: tx, y: gy, z: tz };
  }

  // 안전 야외 폴백 (중앙 순례길 근처 빈 야외 공간 탐색)
  for (let r = 6; r <= 48; r += 3) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const fx = cx + Math.cos(a) * r;
      const fz = cz + Math.sin(a) * r;
      if (isPointOutsideAllBuildings(fx, fz, 1.1) && isSpaced(fx, fz, 3.0)) {
        return { x: fx, y: getMiracleOpenWorldGroundHeight(fx, fz), z: fz };
      }
    }
  }
  const rx = getMiracleMainRoadCenterX(cz);
  return { x: rx, y: getMiracleOpenWorldGroundHeight(rx, cz), z: Math.max(-90, Math.min(90, cz)) };
}
window.findSafeOpenWorldOutdoorPos = findSafeOpenWorldOutdoorPos;

// 계단으로 올라갈 수 있는 건물 2층(옥상)의 사물 없는 안전 지점을 랜덤 선택 (중복·겹침 방지)
function pickSafeRooftopSpawnSpot(opts = {}) {
  const pool = Array.isArray(window.miracleRooftopSpawnSpots) ? window.miracleRooftopSpawnSpots : [];
  if (pool.length === 0) return null;
  const cx = (opts.cx !== undefined) ? opts.cx : 0;
  const cz = (opts.cz !== undefined) ? opts.cz : 0;
  const minDist = opts.minDist || 4;
  const maxDist = opts.maxDist || 72;
  const avoidList = opts.avoidList || [];
  const usedHouses = opts.usedHouses || new Set();

  const candidates = pool.filter(sp => {
    const hKey = `${Math.round(sp.houseCx)}_${Math.round(sp.houseCz)}`;
    if (usedHouses.has(hKey)) return false;
    const d = Math.hypot(sp.x - cx, sp.z - cz);
    if (d < minDist || d > maxDist) return false;
    if (opts.xMin !== undefined && (sp.x < opts.xMin || sp.x > opts.xMax)) return false;
    if (opts.zMin !== undefined && (sp.z < opts.zMin || sp.z > opts.zMax)) return false;
    for (let i = 0; i < avoidList.length; i++) {
      if (Math.hypot(sp.x - avoidList[i].x, sp.z - avoidList[i].z) < 5.0) return false;
    }
    return true;
  });

  if (candidates.length === 0) return null;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  usedHouses.add(`${Math.round(chosen.houseCx)}_${Math.round(chosen.houseCz)}`);
  return { x: chosen.x, y: chosen.y, z: chosen.z, isRooftop: true };
}
window.pickSafeRooftopSpawnSpot = pickSafeRooftopSpawnSpot;

// [씨 뿌리기 미니게임 완료 후] 시간이 지나면서 싹 → 푸른 줄기 → 이삭 → 황금빛 수확 곡식으로 자라나는 영구 밭 생성기
function spawnPersistentSowerGrowingField(fx, fz, initialAgeSec = 0) {
  const by = getMiracleOpenWorldGroundHeight(fx, fz);
  // 동일 좌표 중복 방지
  if (Array.isArray(window.miracleGrowingFields)) {
    for (let i = window.miracleGrowingFields.length - 1; i >= 0; i--) {
      const old = window.miracleGrowingFields[i];
      if (Math.hypot(old.x - fx, old.z - fz) < 3.5) {
        if (old.group) worldGroup.remove(old.group);
        window.miracleGrowingFields.splice(i, 1);
      }
    }
  }

  const grp = new THREE.Group();
  // 기름진 좋은 땅(옥토) 베이스 + 정돈된 4개 이랑 + 낮은 목재 울타리 말뚝
  const soilBed = createLowPolyMesh(
    createOrganicBoxGeo(7.6, 0.24, 6.4, 910, 0.03, 0.99, 1),
    '#5c3a1e', 0, 0.08, 0, false
  );
  grp.add(soilBed);

  const furrowZList = [-2.0, -0.68, 0.68, 2.0];
  furrowZList.forEach((rz, fi) => {
    const ridge = createLowPolyMesh(
      createOrganicBoxGeo(6.4, 0.16, 0.72, 920 + fi, 0.03, 0.96, 1),
      '#4a2e16', 0, 0.20, rz, false
    );
    grp.add(ridge);
  });

  // 네 모서리 나무 울타리 말뚝
  [[-3.7, -3.1], [3.7, -3.1], [-3.7, 3.1], [3.7, 3.1]].forEach(([px, pz]) => {
    grp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.14, 0.92, 5), '#78350f', px, 0.44, pz, true));
  });

  // 24그루 로우폴리 곡식(밀/보리) 줄기 — 4개 이랑 × 6포기
  const stalks = [];
  furrowZList.forEach((rz, fi) => {
    for (let c = 0; c < 6; c++) {
      const sx = -2.5 + c * 1.0 + ((fi % 2) * 0.14 - 0.07);
      const sz = rz + ((c % 2) * 0.12 - 0.06);
      const stalkGrp = new THREE.Group();
      stalkGrp.position.set(sx, 0.26, sz);

      const stemMat = new THREE.MeshLambertMaterial({ color: 0x84cc16, flatShading: true });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 1.05, 5), stemMat);
      stem.position.y = 0.52;

      const leafMat = new THREE.MeshLambertMaterial({ color: 0x4ade80, flatShading: true });
      const leafL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 4), leafMat);
      leafL.position.set(-0.14, 0.46, 0);
      leafL.rotation.z = 0.72;
      const leafR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 4), leafMat);
      leafR.position.set(0.14, 0.56, 0.06);
      leafR.rotation.z = -0.68;

      const earMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true });
      const ear = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), earMat);
      ear.position.set(0, 1.08, 0);
      ear.scale.set(0.75, 1.85, 0.75);
      ear.visible = false;

      stalkGrp.add(stem, leafL, leafR, ear);
      stalkGrp.scale.set(0.12, 0.10, 0.12);
      grp.add(stalkGrp);

      stalks.push({
        group: stalkGrp,
        stemMat,
        leafMat,
        ear,
        earMat,
        phase: fi * 1.1 + c * 0.7,
        heightVar: 0.88 + ((fi * 7 + c * 3) % 5) * 0.08
      });
    }
  });

  grp.position.set(fx, by, fz);
  worldGroup.add(grp);

  const fieldObj = {
    x: fx,
    y: by,
    z: fz,
    group: grp,
    stalks,
    age: initialAgeSec,
    plantedAt: Date.now() - initialAgeSec * 1000,
    stage: 0,
    matureAnnounced: initialAgeSec >= (MIRACLE_SOWER_GROW_DURATION_SEC - 1)
  };
  if (!Array.isArray(window.miracleGrowingFields)) window.miracleGrowingFields = [];
  window.miracleGrowingFields.push(fieldObj);
  updateMiracleGrowingFields(0.016, performance.now());
  return fieldObj;
}
window.spawnPersistentSowerGrowingField = spawnPersistentSowerGrowingField;

function updateMiracleGrowingFields(dt, now) {
  if (!Array.isArray(window.miracleGrowingFields) || window.miracleGrowingFields.length === 0) return;
  const tSec = now * 0.001;
  const growDur = Math.max(10, Number(window.MIRACLE_SOWER_GROW_DURATION_SEC) || MIRACLE_SOWER_GROW_DURATION_SEC);
  const colSprout = new THREE.Color('#84cc16');
  const colGreen  = new THREE.Color('#22c55e');
  const colGold   = new THREE.Color('#eab308');
  const colRipe   = new THREE.Color('#facc15');
  const nowWallMs = Date.now();

  window.miracleGrowingFields.forEach(field => {
    // 타임스탬프 기반 경과 시간 + 프레임 dt 동기화 (1시간 등 장시간 설정 시에도 추가 자원 소모 거의 없음!)
    const wallElapsed = field.plantedAt ? Math.max(0, (nowWallMs - field.plantedAt) / 1000) : 0;
    field.age = Math.max(field.age + dt, wallElapsed);
    const g = Math.min(1.0, field.age / growDur);
    const newStage = g < 0.25 ? 1 : (g < 0.58 ? 2 : (g < 0.86 ? 3 : 4));
    if (newStage > field.stage) {
      field.stage = newStage;
      if (newStage === 4 && !field.matureAnnounced) {
        field.matureAnnounced = true;
        if (typeof showToast === 'function' && miracleSubMode === 'openworld') {
          showToast('🌾✨ 좋은 땅에 뿌린 씨앗이 시간이 지나며 100배의 황금빛 곡식으로 무럭무럭 익었어요!');
        }
      }
    }

    field.stalks.forEach(st => {
      const sx = 0.22 + g * 0.88;
      const sy = (0.14 + g * 1.18) * st.heightVar;
      st.group.scale.set(sx, sy, sx);

      // 바람에 살랑이는 황금 물결
      const swayAmp = 0.04 + g * 0.10;
      st.group.rotation.z = Math.sin(tSec * 2.1 + st.phase) * swayAmp;
      st.group.rotation.x = Math.cos(tSec * 1.7 + st.phase) * swayAmp * 0.6;

      if (g < 0.55) {
        st.stemMat.color.copy(colSprout).lerp(colGreen, g / 0.55);
        st.leafMat.color.copy(colSprout).lerp(colGreen, g / 0.55);
        st.ear.visible = false;
      } else {
        const ripen = Math.min(1, (g - 0.55) / 0.45);
        st.stemMat.color.copy(colGreen).lerp(colGold, ripen);
        st.leafMat.color.copy(colGreen).lerp(colGold, ripen * 0.75);
        st.ear.visible = true;
        const es = 0.25 + ripen * 0.95;
        st.ear.scale.set(0.75 * es, 1.85 * es, 0.75 * es);
        st.earMat.color.copy(colGreen).lerp(colRipe, ripen);
      }
    });
  });
}

// [겨자씨 비유 미니게임 완료 후] 시간이 지나면서 작은 새싹 → 굵고 단단한 다줄기 → 넓은 잎 → 노란 꽃 풍성한 관목으로 자라나는 영구 식물 생성기
function spawnPersistentMustardShrub(fx = 46, fz = -20, initialAgeSec = 0) {
  const by = getMiracleOpenWorldGroundHeight(fx, fz);
  if (Array.isArray(window.miracleMustardShrubs)) {
    for (let i = window.miracleMustardShrubs.length - 1; i >= 0; i--) {
      const old = window.miracleMustardShrubs[i];
      if (Math.hypot(old.x - fx, old.z - fz) < 3.5) {
        if (old.group && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(old.group);
        window.miracleMustardShrubs.splice(i, 1);
      }
    }
  }

  const grp = new THREE.Group();

  // 1) 돌멩이 테두리가 있는 촉촉한 원형 흙밭
  const soilMound = createLowPolyMesh(
    new THREE.CylinderGeometry(1.42, 1.66, 0.24, 10),
    '#4a2e16', 0, 0.11, 0, false
  );
  grp.add(soilMound);

  for (let p = 0; p < 10; p++) {
    const ang = (p / 10) * Math.PI * 2 + 0.18;
    const pr = 1.56 + (p % 2) * 0.07;
    const stone = createLowPolyMesh(
      new THREE.DodecahedronGeometry(0.22 + (p % 3) * 0.03, 0),
      p % 2 === 0 ? '#94a3b8' : '#a8a29e',
      Math.cos(ang) * pr, 0.12, Math.sin(ang) * pr, false
    );
    stone.scale.set(1.22, 0.56, 0.95);
    stone.rotation.y = ang + p * 0.4;
    grp.add(stone);
  }

  const shrubRoot = new THREE.Group();
  shrubRoot.position.set(0, 0.18, 0);
  grp.add(shrubRoot);

  // 2) 초기 작은 새싹 (떡잎 2장)
  const sproutGrp = new THREE.Group();
  const sStem = createLowPolyMesh(new THREE.CylinderGeometry(0.035, 0.055, 0.42, 5), '#84cc16', 0, 0.21, 0, false);
  const cotL = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#4ade80', -0.15, 0.36, 0, false);
  cotL.scale.set(1.45, 0.32, 0.95);
  cotL.rotation.z = 0.28;
  const cotR = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#84cc16', 0.15, 0.36, 0.02, false);
  cotR.scale.set(1.45, 0.32, 0.95);
  cotR.rotation.z = -0.28;
  sproutGrp.add(sStem, cotL, cotR);
  shrubRoot.add(sproutGrp);

  // 3) 굵고 단단한 다줄기 목질 관목 뼈대
  const woodyGrp = new THREE.Group();
  shrubRoot.add(woodyGrp);

  const makeWoodBranch = (p1Arr, p2Arr, rBot, rTop, colHex, seed, flare = false) => {
    const p1 = new THREE.Vector3(p1Arr[0], p1Arr[1], p1Arr[2]);
    const p2 = new THREE.Vector3(p2Arr[0], p2Arr[1], p2Arr[2]);
    if (typeof createOrganicWoodSegmentMesh === 'function') {
      return createOrganicWoodSegmentMesh(p1, p2, rBot, rTop, colHex, seed, 0.15, flare);
    }
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = Math.max(0.1, dir.length());
    const cyl = createLowPolyMesh(new THREE.CylinderGeometry(rTop, rBot, len, 6), colHex, 0, 0, 0, true);
    cyl.position.copy(p1).addScaledVector(dir, 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    return cyl;
  };

  const barkCols = ['#5c3a21', '#6b4423', '#4d311a', '#714928'];
  woodyGrp.add(makeWoodBranch([0, -0.02, 0], [0.05, 1.38, -0.04], 0.28, 0.16, barkCols[0], 701, true));
  woodyGrp.add(makeWoodBranch([0.05, 1.32, -0.04], [-0.08, 2.42, 0.07], 0.16, 0.085, barkCols[1], 702, false));

  const leafAnchorNodes = [];
  const flowerAnchorNodes = [];
  const birdPerchSpots = [];

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.22;
    const baseY = 0.22 + (i % 3) * 0.14;
    const rMid = 0.72 + (i % 2) * 0.16;
    const yMid = 1.15 + (i % 3) * 0.18;
    const rTip = 1.35 + (i % 2) * 0.24;
    const yTip = 1.62 + (i % 3) * 0.22;

    const pStart = [Math.cos(ang) * 0.06, baseY, Math.sin(ang) * 0.06];
    const pMid = [Math.cos(ang) * rMid, yMid, Math.sin(ang) * rMid];
    const pTip = [Math.cos(ang + 0.12) * rTip, yTip, Math.sin(ang + 0.12) * rTip];

    woodyGrp.add(makeWoodBranch(pStart, pMid, 0.17, 0.105, barkCols[(i + 1) % barkCols.length], 710 + i * 7, false));
    woodyGrp.add(makeWoodBranch(pMid, pTip, 0.105, 0.058, barkCols[(i + 2) % barkCols.length], 730 + i * 7, false));

    // 2차 상단 관목 가지 (사방으로 풍성하게 퍼지며 올라감)
    const ang2 = ang - 0.26;
    const rUp = 1.48 + ((i + 1) % 2) * 0.30;
    const yUp = 2.38 + (i % 3) * 0.24;
    const pUp = [Math.cos(ang2) * rUp, yUp, Math.sin(ang2) * rUp];
    woodyGrp.add(makeWoodBranch(pMid, pUp, 0.095, 0.048, barkCols[i % barkCols.length], 760 + i * 11, false));

    leafAnchorNodes.push(
      { pos: pMid, ang, scale: 1.05 },
      { pos: pTip, ang: ang + 0.12, scale: 1.18 },
      { pos: pUp, ang: ang2, scale: 1.12 }
    );
    flowerAnchorNodes.push(
      { pos: [pTip[0], pTip[1] + 0.18, pTip[2]], ang: ang + 0.12 },
      { pos: [pUp[0], pUp[1] + 0.20, pUp[2]], ang: ang2 },
      { pos: [pUp[0] * 0.85, pUp[1] + 0.34, pUp[2] * 0.85], ang: ang2 + 0.3 }
    );
    if (i % 2 === 0 && birdPerchSpots.length < 3) {
      birdPerchSpots.push({ pos: [pUp[0] * 0.92, pUp[1] + 0.08, pUp[2] * 0.92], rotY: ang2 + Math.PI * 0.7 });
    }
  }

  // 상단 중앙 왕관 가지 3개
  for (let c = 0; c < 3; c++) {
    const cAng = (c / 3) * Math.PI * 2 + 0.6;
    const cBase = [0.02, 1.45 + c * 0.12, 0.02];
    const cTip = [Math.cos(cAng) * 0.78, 2.75 + (c % 2) * 0.26, Math.sin(cAng) * 0.78];
    woodyGrp.add(makeWoodBranch(cBase, cTip, 0.105, 0.052, barkCols[c % barkCols.length], 800 + c * 13, false));
    leafAnchorNodes.push({ pos: cTip, ang: cAng, scale: 1.15 });
    flowerAnchorNodes.push(
      { pos: [cTip[0], cTip[1] + 0.22, cTip[2]], ang: cAng },
      { pos: [cTip[0] * 0.65, cTip[1] + 0.36, cTip[2] * 0.65], ang: cAng + 0.5 }
    );
  }
  leafAnchorNodes.push({ pos: [-0.08, 2.55, 0.07], ang: 0.4, scale: 1.24 });
  flowerAnchorNodes.push(
    { pos: [-0.08, 2.88, 0.07], ang: 0.4 },
    { pos: [0.22, 2.76, -0.18], ang: 1.9 },
    { pos: [-0.28, 2.72, -0.16], ang: 3.1 }
  );

  // 4) 넓고 풍성한 초록 잎 (단순 공 덩어리가 아닌 넓게 펼쳐진 관목 잎사귀 패드)
  const leafClusters = [];
  const leafCols = ['#2f7d32', '#3f9142', '#4d7c0f', '#65a30d', '#3a873d'];
  leafAnchorNodes.forEach((node, idx) => {
    const lHolder = new THREE.Group();
    lHolder.position.set(node.pos[0], node.pos[1], node.pos[2]);
    lHolder.rotation.y = node.ang;

    const mainBlade = createLowPolyMesh(
      new THREE.DodecahedronGeometry(0.56, 0),
      leafCols[idx % leafCols.length], 0.18, 0.05, 0, true
    );
    mainBlade.scale.set(1.58, 0.34, 1.24);
    mainBlade.rotation.z = -0.16;

    const subBlade = createLowPolyMesh(
      new THREE.DodecahedronGeometry(0.44, 0),
      leafCols[(idx + 2) % leafCols.length], -0.16, 0.12, 0.22, false
    );
    subBlade.scale.set(1.42, 0.32, 1.15);
    subBlade.rotation.y = 0.72;
    subBlade.rotation.x = 0.18;

    lHolder.add(mainBlade, subBlade);
    lHolder.scale.setScalar(0.01);
    lHolder.visible = false;
    woodyGrp.add(lHolder);

    leafClusters.push({
      group: lHolder,
      targetScale: node.scale,
      growStart: 0.14 + (idx % 6) * 0.045,
      growEnd: 0.62 + (idx % 5) * 0.06
    });
  });

  // 5) 하단 기저부 넓은 잎 4쌍 (땅 가까이부터 풍성한 관목 실루엣)
  for (let b = 0; b < 4; b++) {
    const bAng = (b / 4) * Math.PI * 2 + 0.55;
    const bHolder = new THREE.Group();
    bHolder.position.set(Math.cos(bAng) * 0.62, 0.62 + (b % 2) * 0.14, Math.sin(bAng) * 0.62);
    bHolder.rotation.y = bAng;
    const bLeaf = createLowPolyMesh(new THREE.DodecahedronGeometry(0.48, 0), leafCols[(b + 1) % leafCols.length], 0.14, 0, 0, false);
    bLeaf.scale.set(1.52, 0.32, 1.18);
    bLeaf.rotation.z = -0.22;
    bHolder.add(bLeaf);
    bHolder.scale.setScalar(0.01);
    bHolder.visible = false;
    woodyGrp.add(bHolder);
    leafClusters.push({
      group: bHolder,
      targetScale: 0.96,
      growStart: 0.18 + b * 0.04,
      growEnd: 0.55 + b * 0.05
    });
  }

  // 6) 가지 끝과 잎 위로 만개하는 노란 겨자꽃 송이들
  const flowerClusters = [];
  const flowerCols = ['#facc15', '#fde047', '#eab308'];
  flowerAnchorNodes.forEach((fn, idx) => {
    const fGrp = new THREE.Group();
    fGrp.position.set(fn.pos[0], fn.pos[1], fn.pos[2]);
    fGrp.rotation.y = fn.ang;

    const pedicel = createLowPolyMesh(new THREE.CylinderGeometry(0.022, 0.030, 0.24, 4), '#65a30d', 0, 0.11, 0, false);
    fGrp.add(pedicel);

    const floretOffsets = [[0, 0.26, 0], [0.13, 0.21, 0.08], [-0.12, 0.22, 0.09], [0.02, 0.20, -0.13]];
    floretOffsets.forEach(([ox, oy, oz], fi) => {
      const petal = createLowPolyMesh(
        new THREE.DodecahedronGeometry(fi === 0 ? 0.135 : 0.105, 0),
        flowerCols[(idx + fi) % flowerCols.length],
        ox, oy, oz, false
      );
      petal.scale.set(1.18, 0.84, 1.18);
      fGrp.add(petal);
    });

    fGrp.scale.setScalar(0.01);
    fGrp.visible = false;
    woodyGrp.add(fGrp);

    flowerClusters.push({
      group: fGrp,
      bloomStart: 0.52 + (idx % 7) * 0.045,
      bloomSpan: 0.24
    });
  });

  // 7) 다 자란 가지에 앉는 공중의 작은 새 3마리 (마 13:32)
  const perchedBirds = [];
  if (typeof window.createFlyingBirdMesh === 'function') {
    const birdPalettes = [
      ['#fef3c7', '#b45309'],
      ['#f8fafc', '#94a3b8'],
      ['#e0f2fe', '#64748b']
    ];
    birdPerchSpots.forEach((ps, bi) => {
      const bMesh = window.createFlyingBirdMesh(birdPalettes[bi][0], birdPalettes[bi][1], 1.0);
      if (bMesh.userData && bMesh.userData.wingL && bMesh.userData.wingR) {
        bMesh.userData.wingL.rotation.z = -0.35;
        bMesh.userData.wingR.rotation.z = 0.35;
      }
      const bHolder = new THREE.Group();
      bHolder.position.set(ps.pos[0], ps.pos[1], ps.pos[2]);
      bHolder.rotation.y = ps.rotY;
      bHolder.add(bMesh);
      bHolder.visible = false;
      bHolder.scale.setScalar(0.01);
      woodyGrp.add(bHolder);
      perchedBirds.push({
        group: bHolder,
        baseRotY: ps.rotY,
        baseScale: 0.64 + (bi % 2) * 0.08,
        phase: bi * 1.9
      });
    });
  }

  grp.position.set(fx, by, fz);
  worldGroup.add(grp);

  const shrubObj = {
    x: fx,
    y: by,
    z: fz,
    group: grp,
    shrubRoot,
    sproutGrp,
    woodyGrp,
    leafClusters,
    flowerClusters,
    perchedBirds,
    age: initialAgeSec,
    plantedAt: Date.now() - initialAgeSec * 1000,
    stage: 0,
    matureAnnounced: initialAgeSec >= (MIRACLE_MUSTARD_GROW_DURATION_SEC - 1)
  };
  if (!Array.isArray(window.miracleMustardShrubs)) window.miracleMustardShrubs = [];
  window.miracleMustardShrubs.push(shrubObj);
  window.miracleMustardTreeGrown = true;
  if (typeof miracleSunSystem !== 'undefined' && miracleSunSystem) {
    miracleSunSystem.cullBuilt = false;
  }
  updateMiracleMustardShrubs(0.016, performance.now());
  return shrubObj;
}
window.spawnPersistentMustardShrub = spawnPersistentMustardShrub;

function updateMiracleMustardShrubs(dt, now) {
  if (!Array.isArray(window.miracleMustardShrubs) || window.miracleMustardShrubs.length === 0) return;
  const tSec = now * 0.001;
  const growDur = Math.max(10, Number(window.MIRACLE_MUSTARD_GROW_DURATION_SEC) || MIRACLE_MUSTARD_GROW_DURATION_SEC);
  const nowWallMs = Date.now();

  window.miracleMustardShrubs.forEach((shrub, sIdx) => {
    const wallElapsed = shrub.plantedAt ? Math.max(0, (nowWallMs - shrub.plantedAt) / 1000) : 0;
    shrub.age = Math.max(shrub.age + dt, wallElapsed);
    const g = Math.min(1.0, shrub.age / growDur);
    const newStage = g < 0.22 ? 1 : (g < 0.55 ? 2 : (g < 0.85 ? 3 : 4));
    if (newStage > shrub.stage) {
      shrub.stage = newStage;
    }
    if (g >= 0.995 && !shrub.matureAnnounced) {
      shrub.matureAnnounced = true;
      if (typeof showToast === 'function' && miracleSubMode === 'openworld') {
        showToast('🌼✨ 작은 겨자씨가 굵은 줄기와 넓은 잎, 노란 꽃이 가득한 풍성한 관목으로 자라나 새들이 깃들었어요!');
      }
    }

    // 1) 초기 새싹
    if (shrub.sproutGrp) {
      if (g < 0.42) {
        shrub.sproutGrp.visible = true;
        const spScale = g < 0.16 ? (0.45 + (g / 0.16) * 0.70) : Math.max(0.25, 1.15 - ((g - 0.16) / 0.26) * 0.90);
        shrub.sproutGrp.scale.setScalar(spScale);
      } else {
        shrub.sproutGrp.visible = false;
      }
    }

    // 2) 굵고 단단한 목질 줄기 성장
    if (shrub.woodyGrp) {
      const wRatio = Math.min(1.0, g / 0.90);
      const wXZ = 0.08 + wRatio * 0.92;
      const wY = 0.06 + wRatio * 0.94;
      shrub.woodyGrp.scale.set(wXZ, wY, wXZ);
    }

    // 3) 넓은 잎 성장
    if (Array.isArray(shrub.leafClusters)) {
      shrub.leafClusters.forEach(lc => {
        const lt = Math.max(0, Math.min(1, (g - lc.growStart) / Math.max(0.05, lc.growEnd - lc.growStart)));
        if (lt <= 0.02) {
          lc.group.visible = false;
        } else {
          lc.group.visible = true;
          lc.group.scale.setScalar((0.12 + lt * 0.88) * lc.targetScale);
        }
      });
    }

    // 4) 노란 겨자꽃 송이 개화
    if (Array.isArray(shrub.flowerClusters)) {
      shrub.flowerClusters.forEach(fc => {
        const ft = Math.max(0, Math.min(1, (g - fc.bloomStart) / fc.bloomSpan));
        if (ft <= 0.02) {
          fc.group.visible = false;
        } else {
          fc.group.visible = true;
          fc.group.scale.setScalar(0.10 + ft * 0.90);
        }
      });
    }

    // 5) 만개한 관목 가지 위 작은 새
    if (Array.isArray(shrub.perchedBirds)) {
      shrub.perchedBirds.forEach(pb => {
        const bt = Math.max(0, Math.min(1, (g - 0.85) / 0.12));
        if (bt <= 0.02) {
          pb.group.visible = false;
        } else {
          pb.group.visible = true;
          pb.group.scale.setScalar((0.15 + bt * 0.85) * pb.baseScale);
          pb.group.rotation.y = pb.baseRotY + Math.sin(tSec * 1.4 + pb.phase) * 0.28;
          pb.group.rotation.x = Math.sin(tSec * 2.6 + pb.phase) * 0.08;
        }
      });
    }

    // 6) 바람에 살랑이는 관목 흔들림
    if (shrub.shrubRoot) {
      const swayAmp = 0.014 + g * 0.024;
      shrub.shrubRoot.rotation.z = Math.sin(tSec * 1.5 + sIdx) * swayAmp;
      shrub.shrubRoot.rotation.x = Math.cos(tSec * 1.2 + sIdx) * swayAmp * 0.65;
    }
  });
}

function spawnPersistentMustardTree(cx = 46, cz = -20) {
  return spawnPersistentMustardShrub(cx, cz, MIRACLE_MUSTARD_GROW_DURATION_SEC);
}

// [아침식사 미션 완료 후] 불꺼진 모닥불(숯이 된 까만 나무 장작 + 회색 재)을 오픈월드에 영구 배치
function spawnPersistentBurntCampfire(cx, cz, saveToHistory = true) {
  if (typeof createGalileeCampfireMesh !== 'function') return null;
  if (!Array.isArray(window.miracleBurntCampfireMeshes)) window.miracleBurntCampfireMeshes = [];
  for (let i = window.miracleBurntCampfireMeshes.length - 1; i >= 0; i--) {
    const old = window.miracleBurntCampfireMeshes[i];
    if (Math.hypot(old.x - cx, old.z - cz) < 2.6) {
      if (old.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(old.mesh);
      window.miracleBurntCampfireMeshes.splice(i, 1);
    }
  }
  const by = getMiracleOpenWorldGroundHeight(cx, cz);
  const burntMesh = createGalileeCampfireMesh(true, 1.08);
  burntMesh.position.set(cx, by, cz);
  worldGroup.add(burntMesh);
  const entry = { x: cx, y: by, z: cz, mesh: burntMesh };
  window.miracleBurntCampfireMeshes.push(entry);

  if (saveToHistory) {
    if (!Array.isArray(window.miracleBurntCampfires)) window.miracleBurntCampfires = [];
    const idx = window.miracleBurntCampfires.findIndex(it => Math.hypot(it.x - cx, it.z - cz) < 2.6);
    const rec = { x: cx, z: cz, extinguishedAt: Date.now() };
    if (idx >= 0) window.miracleBurntCampfires[idx] = rec;
    else window.miracleBurntCampfires.push(rec);
    saveMiracleBurntCampfiresToStorage();
  }
  return entry;
}
window.spawnPersistentBurntCampfire = spawnPersistentBurntCampfire;

// [부활 이후 갈릴리 바닷가 아침식사] 낚시(투척 힘 + 랜덤 입질 게이지) & 모닥불 생선 굽기 컨트롤러
let _miracleBfHandledPointer = false;

function syncMiracleBreakfastUI() {
  const ui = document.getElementById('miracle-breakfast-ui');
  if (!ui) return;
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook' || !miracleActiveFieldEvent.breakfastState) {
    ui.classList.add('hidden');
    return;
  }
  const bs = miracleActiveFieldEvent.breakfastState;
  const camBar = document.getElementById('cam-bottom-bar');
  if (camBar && camBar.style.display !== 'none') {
    if (bs._prevCamBarDisplay === undefined) bs._prevCamBarDisplay = camBar.style.display || 'flex';
    camBar.style.display = 'none';
  }
  ui.classList.remove('hidden');

  const phaseEl = document.getElementById('miracle-bf-phase');
  const countEl = document.getElementById('miracle-bf-count');
  const hintEl = document.getElementById('miracle-bf-hint');
  const castWrap = document.getElementById('miracle-bf-cast-wrap');
  const biteWrap = document.getElementById('miracle-bf-bite-wrap');
  const cookWrap = document.getElementById('miracle-bf-cook-wrap');
  const powerBar = document.getElementById('miracle-bf-power-bar');
  const powerLbl = document.getElementById('miracle-bf-power-label');
  const zoneEl = document.getElementById('miracle-bf-zone');
  const needleEl = document.getElementById('miracle-bf-needle');
  const cookBar = document.getElementById('miracle-bf-cook-bar');
  const cookLbl = document.getElementById('miracle-bf-cook-label');
  const btn = document.getElementById('miracle-bf-action-btn');

  if (countEl) countEl.textContent = `🐟 ${bs.caughtCount} / ${bs.reqFish}`;

  const isCastPhase = (bs.phase === 'cast_ready' || bs.phase === 'charging' || bs.phase === 'casting' || bs.phase === 'waiting_bite' || bs.phase === 'fish_caught');
  const isBitePhase = (bs.phase === 'bite_timing');
  const isCookPhase = (bs.phase === 'cook_ready' || bs.phase === 'roasting' || bs.phase === 'eating');

  if (castWrap) castWrap.classList.toggle('hidden', !isCastPhase);
  if (biteWrap) biteWrap.classList.toggle('hidden', !isBitePhase);
  if (cookWrap) cookWrap.classList.toggle('hidden', !isCookPhase);

  if (isCastPhase) {
    const pPct = Math.round(Math.max(0, Math.min(1, bs.power)) * 100);
    if (powerBar) powerBar.style.width = `${pPct}%`;
    if (powerLbl) powerLbl.textContent = bs.phase === 'waiting_bite'
      ? `🌊 ${bs.castDist.toFixed(1)}m 투척 완료! 입질 기다리는 중...`
      : `투척 힘 ${pPct}% (${(6 + bs.power * 16).toFixed(1)}m)`;
  }

  if (bs.phase === 'cast_ready') {
    if (phaseEl) phaseEl.textContent = '🎣 갈릴리 바닷가 낚시';
    if (hintEl) hintEl.textContent = '버튼을 길게 누를수록 멀리 던져 물고기가 더 빨리·잘 잡혀요!';
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🎣 꾹 눌러서 낚시줄 던지기';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none';
    }
  } else if (bs.phase === 'charging') {
    if (phaseEl) phaseEl.textContent = '💪 투척 힘 모으는 중...';
    if (hintEl) hintEl.textContent = '게이지가 높을 때 손가락(또는 스페이스바)을 떼어 멀리 던지세요!';
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🌊 지금 떼어서 던지기!';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-amber-400 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none';
    }
  } else if (bs.phase === 'casting' || bs.phase === 'waiting_bite') {
    if (phaseEl) phaseEl.textContent = '🌊 입질 기다리는 중...';
    if (hintEl) {
      hintEl.textContent = bs.power >= 0.72
        ? `✨ ${bs.castDist.toFixed(1)}m 깊은 바다에 투척! 대어가 곧 물어요!`
        : `🌊 ${bs.castDist.toFixed(1)}m 지점에서 찌가 흔들리기를 기다리는 중...`;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ 찌가 흔들리길 기다리는 중...';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-slate-600 border-2 border-slate-400 text-slate-200 font-jua text-sm sm:text-base shadow select-none touch-none opacity-80';
    }
  } else if (bs.phase === 'bite_timing') {
    if (phaseEl) phaseEl.textContent = '❗ 입질이다!! 타이밍을 맞추세요!';
    if (hintEl) hintEl.textContent = '움직이는 바늘이 초록 구간 안에 들어올 때 버튼을 누르세요!';
    if (zoneEl) {
      zoneEl.style.left = `${bs.zoneLeft.toFixed(1)}%`;
      zoneEl.style.width = `${bs.zoneWidth.toFixed(1)}%`;
    }
    if (needleEl) needleEl.style.left = `${bs.needlePos.toFixed(1)}%`;
    if (btn) {
      btn.disabled = false;
      btn.textContent = '⚡ 지금 당기기! (물고기 잡기)';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none animate-pulse';
    }
  } else if (bs.phase === 'fish_caught') {
    if (phaseEl) phaseEl.textContent = '🐟✨ 월척! 물고기를 잡았어요!';
    if (hintEl) hintEl.textContent = bs.caughtCount >= bs.reqFish
      ? '필요한 물고기를 다 잡았어요! 예수님과 모닥불로 이동합니다!'
      : `멋져요! 남은 물고기 ${bs.reqFish - bs.caughtCount}마리를 마저 잡아 보세요!`;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '🎉 물고기 획득!';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-emerald-500 border-2 border-amber-200 text-white font-jua text-sm sm:text-base shadow select-none touch-none';
    }
  } else if (bs.phase === 'cook_ready') {
    if (phaseEl) phaseEl.textContent = '🔥 예수님과 모닥불 생선 굽기';
    if (hintEl) hintEl.textContent = '예수님과 모닥불 옆에 앉았어요! 물고기를 숯불 위에 올려 구워 볼까요?';
    if (cookBar) cookBar.style.width = '0%';
    if (cookLbl) cookLbl.textContent = '물고기를 불에 올릴 준비 완료';
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🐟 숯불 위에 물고기 올리기';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 border-2 border-amber-200 text-white font-jua text-sm sm:text-base shadow-lg select-none touch-none';
    }
  } else if (bs.phase === 'roasting') {
    const pct = Math.min(100, (bs.roastElapsed / bs.roastBurnTime) * 100);
    const isCooked = bs.roastElapsed >= bs.roastCookMin;
    const isDanger = bs.roastElapsed >= bs.roastBurnTime - 1.45;
    if (phaseEl) phaseEl.textContent = isDanger ? '🚨 타기 직전!! 어서 꺼내세요!' : (isCooked ? '✨ 노릇노릇 잘 익었어요!' : '🔥 지글지글 굽는 중...');
    if (hintEl) {
      hintEl.textContent = isDanger
        ? '조금만 더 두면 까맣게 타서 못 먹어요! 지금 당장 꺼내세요!'
        : (isCooked ? '황금빛으로 맛있게 익었어요! 타기 전에 불에서 꺼내세요!' : '아직 덜 익었어요! 노릇노릇 초록 구간이 될 때까지 기다리세요!');
    }
    if (cookBar) cookBar.style.width = `${pct.toFixed(1)}%`;
    if (cookLbl) {
      const remain = Math.max(0, bs.roastBurnTime - bs.roastElapsed).toFixed(1);
      cookLbl.textContent = isCooked ? `✨ 꺼내기 가능! (타기까지 ${remain}초)` : `굽는 중... ${bs.roastElapsed.toFixed(1)}초`;
    }
    if (btn) {
      btn.disabled = false;
      btn.textContent = isCooked ? '🍽️ 노릇한 물고기 지금 꺼내기!' : '⏳ 아직 덜 익었어요 (기다리기)';
      btn.className = isDanger
        ? 'mc-btn w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 border-2 border-amber-200 text-white font-jua text-sm sm:text-base shadow-lg select-none touch-none animate-bounce'
        : (isCooked
          ? 'mc-btn w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none animate-pulse'
          : 'mc-btn w-full py-2.5 rounded-xl bg-amber-600/80 border-2 border-amber-300 text-amber-100 font-jua text-sm sm:text-base shadow select-none touch-none');
    }
  } else if (bs.phase === 'eating') {
    if (phaseEl) phaseEl.textContent = '🐟💛 예수님과 행복한 아침 식사';
    if (hintEl) hintEl.textContent = '모닥불 옆에서 예수님과 맛있게 구운 물고기를 나누어 먹고 있어요!';
    if (cookBar) cookBar.style.width = '70%';
    if (cookLbl) cookLbl.textContent = '✨ 완벽하게 구워졌어요!';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '😋 예수님과 맛있게 먹는 중...';
      btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-amber-400 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow select-none touch-none';
    }
  }
}

window.miracleBreakfastCastStart = function () {
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
  const bs = miracleActiveFieldEvent.breakfastState;
  if (!bs || bs.phase !== 'cast_ready') return;
  bs.phase = 'charging';
  bs.isCharging = true;
  bs.power = 0.06;
  bs.powerDir = 1;
  playSfx('switch');
  syncMiracleBreakfastUI();
};

window.miracleBreakfastCastRelease = function (forcedPower) {
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
  const bs = miracleActiveFieldEvent.breakfastState;
  if (!bs || (bs.phase !== 'charging' && forcedPower === undefined)) return;
  bs.isCharging = false;
  if (typeof forcedPower === 'number') {
    bs.power = Math.max(0.05, Math.min(1.0, forcedPower));
  }
  // 힘(0..1)에 따라 6m ~ 22m까지 투척! 멀리 던질수록 입질 대기 시간이 크게 짧아지고 잘 잡힘!
  bs.castDist = 6.0 + bs.power * 16.0;
  bs.castTargetX = bs.standPos.x - bs.castDist;
  bs.castTargetZ = bs.standPos.z + (Math.random() - 0.5) * 2.4;
  bs.castAnimTimer = 0;
  bs.phase = 'casting';

  // 멀리 던질수록 입질이 훨씬 빠르고 잘 옴!
  if (bs.power >= 0.72) {
    bs.biteWaitTimer = 0.95 + Math.random() * 0.95; // 원거리 대어 입질 (약 1~1.9초)
  } else if (bs.power >= 0.38) {
    bs.biteWaitTimer = 2.0 + Math.random() * 1.3;   // 중거리 입질 (약 2~3.3초)
  } else {
    bs.biteWaitTimer = 3.6 + Math.random() * 1.8;   // 근거리 느린 입질 (약 3.6~5.4초)
  }

  playSfx('jump');
  syncMiracleBreakfastUI();
};

window.miracleBreakfastAction = function () {
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
  const bs = miracleActiveFieldEvent.breakfastState;
  if (!bs) return;

  if (bs.phase === 'bite_timing') {
    const inZone = (bs.needlePos >= bs.zoneLeft && bs.needlePos <= (bs.zoneLeft + bs.zoneWidth));
    if (inZone) {
      bs.caughtCount++;
      bs.phase = 'fish_caught';
      bs.catchAnimTimer = 0;
      if (bs.bobberGrp) bs.bobberGrp.visible = false;
      if (bs.lineMesh) bs.lineMesh.visible = false;
      if (bs.leapFish) {
        bs.leapFish.visible = true;
        bs.leapFish.position.set(bs.castTargetX, -0.25, bs.castTargetZ);
      }
      playSfx('rescue');
      showToast(`🐟✨ 월척!! 갈릴리 물고기 잡기 성공! (${bs.caughtCount}/${bs.reqFish})`);
      syncMiracleBreakfastUI();
      syncMiracleMissionStatusPanel();
    } else {
      playSfx('wrong');
      bs.phase = 'cast_ready';
      bs.power = 0;
      if (bs.bobberGrp) bs.bobberGrp.visible = false;
      if (bs.lineMesh) bs.lineMesh.visible = false;
      showToast('💨 앗, 바늘이 초록 구간을 벗어나 물고기가 도망쳤어요! 다시 던져 보세요!');
      syncMiracleBreakfastUI();
    }
    return;
  }

  if (bs.phase === 'cook_ready') {
    bs.phase = 'roasting';
    bs.roastElapsed = 0;
    if (bs.campfire && bs.campfire.userData && bs.campfire.userData.roastFishGrp) {
      bs.campfire.userData.roastFishGrp.visible = true;
      if (bs.campfire.userData.roastFishMat) bs.campfire.userData.roastFishMat.color.setHex(0x93c5fd);
    }
    playSfx('build');
    showToast('🔥 숯불 위에 물고기를 올렸어요! 노릇노릇 익으면 타기 전에 꺼내세요!');
    syncMiracleBreakfastUI();
    syncMiracleMissionStatusPanel();
    return;
  }

  if (bs.phase === 'roasting') {
    if (bs.roastElapsed < bs.roastCookMin) {
      playSfx('step');
      showToast('🔥 아직 덜 익었어요! 노릇노릇 초록 구간이 될 때까지 조금 더 구워 주세요!');
      return;
    }
    // 황금빛 적정 시간(3.5~7.5초) 안에 꺼내기 성공 → 예수님과 맛있게 먹기!
    bs.phase = 'eating';
    bs.eatTimer = 0;
    if (bs.campfire && bs.campfire.userData && bs.campfire.userData.roastFishGrp) {
      bs.campfire.userData.roastFishGrp.visible = false;
    }
    if (bs.mealPlatterGrp) bs.mealPlatterGrp.visible = true;
    playSfx('clear');
    showToast('🐟✨ 노릇노릇 완벽하게 구웠어요! 예수님과 모닥불 옆에서 맛있게 아침 식사를 나누어요!');
    syncMiracleBreakfastUI();
    syncMiracleMissionStatusPanel();
  }
};

let _miracleBfActivePointerId = null;
let _miracleBfPointerTarget = null;

function _releaseMiracleBreakfastPointerCapture() {
  if (_miracleBfPointerTarget && _miracleBfActivePointerId !== null && typeof _miracleBfPointerTarget.releasePointerCapture === 'function') {
    try { _miracleBfPointerTarget.releasePointerCapture(_miracleBfActivePointerId); } catch (e) {}
  }
  _miracleBfActivePointerId = null;
  _miracleBfPointerTarget = null;
}

window.miracleBreakfastPointerDown = function (ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  if (typeof window.consumeMissionGuideBubbleIfBlocking === 'function' && window.consumeMissionGuideBubbleIfBlocking(260)) return;
  if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') return;
  if (typeof isPlaying !== 'undefined' && !isPlaying) return;
  if (typeof document !== 'undefined' && document.body && document.body.classList.contains('overlay-modal-open')) return;
  _miracleBfHandledPointer = true;
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
  const bs = miracleActiveFieldEvent.breakfastState;
  if (!bs) return;
  if (bs.phase === 'cast_ready') {
    window.miracleBreakfastCastStart();
    if (ev && ev.currentTarget && ev.pointerId !== undefined && typeof ev.currentTarget.setPointerCapture === 'function') {
      _miracleBfActivePointerId = ev.pointerId;
      _miracleBfPointerTarget = ev.currentTarget;
      try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (e) {}
    }
  } else {
    window.miracleBreakfastAction();
  }
};

window.miracleBreakfastPointerUp = function (ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  _releaseMiracleBreakfastPointerCapture();
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
  const bs = miracleActiveFieldEvent.breakfastState;
  if (bs && bs.phase === 'charging') {
    if (typeof isPlaying !== 'undefined' && !isPlaying) {
      bs.phase = 'cast_ready';
      bs.isCharging = false;
      bs.power = 0;
      if (typeof syncMiracleBreakfastUI === 'function') syncMiracleBreakfastUI();
    } else {
      window.miracleBreakfastCastRelease();
    }
  }
};

window.miracleBreakfastClickFallback = function () {
  if (_miracleBfHandledPointer) {
    _miracleBfHandledPointer = false;
    return;
  }
  if (typeof window.consumeMissionGuideBubbleIfBlocking === 'function' && window.consumeMissionGuideBubbleIfBlocking(260)) return;
  if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') return;
  if (typeof isPlaying !== 'undefined' && !isPlaying) return;
  if (typeof document !== 'undefined' && document.body && document.body.classList.contains('overlay-modal-open')) return;
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
  const bs = miracleActiveFieldEvent.breakfastState;
  if (!bs) return;
  if (bs.phase === 'cast_ready') {
    window.miracleBreakfastCastStart();
    window.miracleBreakfastCastRelease(0.65);
  } else if (bs.phase === 'charging') {
    window.miracleBreakfastCastRelease();
  } else {
    window.miracleBreakfastAction();
  }
};

if (!window.__miracleBreakfastKeyBound) {
  window.__miracleBreakfastKeyBound = true;
  const handleGlobalBreakfastRelease = () => {
    _releaseMiracleBreakfastPointerCapture();
    if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
    const bs = miracleActiveFieldEvent.breakfastState;
    if (bs && bs.phase === 'charging') {
      if (typeof isPlaying !== 'undefined' && !isPlaying) {
        bs.phase = 'cast_ready';
        bs.isCharging = false;
        bs.power = 0;
        if (typeof syncMiracleBreakfastUI === 'function') syncMiracleBreakfastUI();
      } else {
        window.miracleBreakfastCastRelease();
      }
    }
  };
  window.addEventListener('pointerup', handleGlobalBreakfastRelease);
  window.addEventListener('pointercancel', handleGlobalBreakfastRelease);
  window.addEventListener('blur', handleGlobalBreakfastRelease);
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') return;
    const activeTag = (document.activeElement && document.activeElement.tagName) ? document.activeElement.tagName.toUpperCase() : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    if (typeof isPlaying !== 'undefined' && !isPlaying) return;
    if (typeof document !== 'undefined' && document.body && document.body.classList.contains('overlay-modal-open')) return;
    if (typeof window.isAnyOverlayModalBlockingControls === 'function' && window.isAnyOverlayModalBlockingControls()) return;
    if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
    if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
    if (miracleDialogState && miracleDialogState.active) return;
    const bs = miracleActiveFieldEvent.breakfastState;
    if (!bs) return;
    e.preventDefault();
    if (bs.phase === 'cast_ready') window.miracleBreakfastCastStart();
    else window.miracleBreakfastAction();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code !== 'Space') return;
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'miracle') return;
    if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'breakfast_fish_cook') return;
    const bs = miracleActiveFieldEvent.breakfastState;
    if (bs && bs.phase === 'charging') {
      e.preventDefault();
      if (typeof isPlaying !== 'undefined' && !isPlaying) {
        bs.phase = 'cast_ready';
        bs.isCharging = false;
        bs.power = 0;
        if (typeof syncMiracleBreakfastUI === 'function') syncMiracleBreakfastUI();
      } else {
        window.miracleBreakfastCastRelease();
      }
    }
  });
}

// =========================================================================
// [중풍병자 옥상 수동 2지점 망치질 & 4단계 실내 치유 컷신 헬퍼]
// =========================================================================
function dockParalyticHammerWrapNearJump(wrap) {
  if (!wrap) return;
  const az = document.getElementById('action-zone');
  const jumpBtn = document.getElementById('jump-action-btn');
  if (az && jumpBtn && wrap.parentElement !== az) {
    az.insertBefore(wrap, jumpBtn);
    wrap.classList.remove('fixed', 'bottom-24', 'sm:bottom-28', 'left-1/2', '-translate-x-1/2', 'bottom-[6.4rem]', 'sm:bottom-[6.75rem]', 'right-2', 'sm:right-4', 'pointer-events-auto');
    wrap.classList.add('ingame-touch', 'pointer-events-none');
    const btn = wrap.querySelector('#miracle-paralytic-hammer-btn');
    if (btn) btn.classList.add('pointer-events-auto');
  }
}
window.dockParalyticHammerWrapNearJump = dockParalyticHammerWrapNearJump;

function syncParalyticHammerOverlayUI(fe) {
  const wrap = document.getElementById('miracle-paralytic-hammer-wrap');
  const btn = document.getElementById('miracle-paralytic-hammer-btn');
  if (!wrap || !btn) return;
  dockParalyticHammerWrapNearJump(wrap);
  const rw = fe && fe.roofWorkState;
  if (!fe || !rw || !rw.active || fe.cutsceneActive || rw.activeSpotIdx < 0) {
    wrap.classList.add('hidden');
    return;
  }
  const sp = rw.spots && rw.spots[rw.activeSpotIdx];
  if (!sp || sp.done) {
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  btn.textContent = `🔨 지붕 망치질! (${sp.hits}/${sp.maxHits})`;
}

function syncParalyticSpeechOverlayUI(visible, speaker, text) {
  const box = document.getElementById('miracle-paralytic-speech-box');
  const spEl = document.getElementById('miracle-paralytic-speaker');
  const txtEl = document.getElementById('miracle-paralytic-speech-text');
  if (!box) return;
  if (!visible) {
    box.classList.add('hidden');
    return;
  }
  if (spEl) spEl.textContent = speaker || '✨ 예수님';
  if (txtEl) txtEl.textContent = text || '';
  box.classList.remove('hidden');
}

function cleanupParalyticRoofWorkProps(fe) {
  if (!fe || !fe.roofWorkState) return;
  const rw = fe.roofWorkState;
  rw.active = false;
  rw.activeSpotIdx = -1;
  if (rw.playerHammer && rw.playerHammer.parent) {
    rw.playerHammer.parent.remove(rw.playerHammer);
  }
  rw.playerHammer = null;
  if (Array.isArray(rw.friendHammers)) {
    rw.friendHammers.forEach(hm => {
      if (hm && hm.parent) hm.parent.remove(hm);
    });
    rw.friendHammers = [];
  }
  if (Array.isArray(rw.spots)) {
    rw.spots.forEach(sp => {
      if (sp.ringMesh) sp.ringMesh.visible = false;
      if (sp.beaconMesh) sp.beaconMesh.visible = false;
      if (sp.label) {
        sp.label.remove();
        sp.label = null;
      }
    });
  }
  if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.axeTool) {
    playerLimbs.axeTool.visible = false;
  }
  const wrap = document.getElementById('miracle-paralytic-hammer-wrap');
  if (wrap) wrap.classList.add('hidden');
}

function beginParalyticCutscene(fe) {
  if (!fe || fe.cutsceneActive) return;
  ensureMiracleCustomUI();
  if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();

  const hInfo = window.miracleParalyticHouseInfo;
  const holeX = hInfo ? hInfo.holeWorldPos.x : (fe.spot.goalPos.x - 0.98);
  const holeZ = hInfo ? hInfo.holeWorldPos.z : (fe.spot.goalPos.z + 0.15);
  const roofY = hInfo ? hInfo.roofTopY : playerPos.y;
  const floorY = hInfo ? hInfo.interiorFloorY : (roofY - 3.87);

  const joyEl = document.getElementById('joystick-zone');
  const camBar = document.getElementById('cam-bottom-bar');
  const actEl = document.getElementById('action-zone');
  const savedHud = {
    joy: (joyEl && joyEl.style.display && joyEl.style.display !== 'none') ? joyEl.style.display : 'block',
    camBar: (camBar && camBar.style.display && camBar.style.display !== 'none') ? camBar.style.display : 'flex',
    act: (actEl && actEl.style.display && actEl.style.display !== 'none') ? actEl.style.display : 'flex'
  };
  if (joyEl) joyEl.style.display = 'none';
  if (camBar) camBar.style.display = 'none';
  if (actEl) actEl.style.display = 'none';

  if (typeof joyX !== 'undefined') joyX = 0;
  if (typeof joyY !== 'undefined') joyY = 0;
  if (typeof currentMoveSpeed !== 'undefined') currentMoveSpeed = 0;
  if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0;
  if (typeof keys !== 'undefined' && keys) Object.keys(keys).forEach(k => { keys[k] = false; });

  // 플레이어를 열린 구멍 바깥쪽 안전 난간 옆으로 세워 구멍 시야를 가리지 않도록 배치
  const pxSafe = holeX + 2.10;
  const pzSafe = holeZ;
  playerPos.set(pxSafe, roofY, pzSafe);
  if (typeof playerGroup !== 'undefined' && playerGroup) {
    playerGroup.position.copy(playerPos);
    const lookYaw = Math.atan2(holeX - pxSafe, holeZ - pzSafe);
    playerGroup.rotation.y = lookYaw;
    if (typeof playerFacing !== 'undefined') playerFacing = lookYaw;
  }

  // 4명 친구 4모서리 하강 밧줄 준비
  const eg = fe.escortGroup ? fe.escortGroup.mesh : null;
  const eud = (eg && eg.userData) ? eg.userData : {};
  const fSpecs = Array.isArray(eud.friendSpecs) ? eud.friendSpecs : [];
  const rfList = Array.isArray(fe.rooftopFriends) ? fe.rooftopFriends : [];
  if (eg) {
    eg.position.set(holeX, roofY, holeZ);
    eg.rotation.y = 0;
    if (eud.stretcherOnly) {
      eud.stretcherOnly.position.set(0, 0, 0);
      eud.stretcherOnly.rotation.set(0, 0, 0);
    }
  }
  const ropeSegGeo = new THREE.CylinderGeometry(0.030, 0.030, 1.0, 6);
  const coilGeo = new THREE.TorusGeometry(0.15, 0.038, 5, 10);
  const cornerPairs = [];
  if (rfList[0] && rfList[0].mesh) cornerPairs.push({ friend: rfList[0].mesh, isInEg: false, slotX: holeX - 1.24, slotZ: holeZ - 1.38, rx: -0.46, rz: -0.92, sideX: -1, sideZ: -1 });
  if (rfList[1] && rfList[1].mesh) cornerPairs.push({ friend: rfList[1].mesh, isInEg: false, slotX: holeX + 1.24, slotZ: holeZ - 1.38, rx:  0.46, rz: -0.92, sideX:  1, sideZ: -1 });
  fSpecs.forEach(sp => {
    if (!sp || !sp.mesh) return;
    const sSide = (sp.cutSide !== undefined ? sp.cutSide : (sp.side || 1));
    cornerPairs.push({ friend: sp.mesh, isInEg: true, slotX: sSide * 1.24, slotZ: 1.38, rx: sSide * 0.46, rz: 0.92, sideX: sSide, sideZ: 1 });
  });

  const ropes = cornerPairs.map((cpItem, idx) => {
    const mainMesh = createLowPolyMesh(ropeSegGeo, '#e5c687', holeX + cpItem.rx, roofY, holeZ + cpItem.rz, false);
    const gripMesh = createLowPolyMesh(ropeSegGeo, '#edd299', holeX + cpItem.rx, roofY + 1.0, holeZ + cpItem.rz, false);
    const tailMesh = createLowPolyMesh(ropeSegGeo, '#d9b87c', holeX + cpItem.rx, roofY + 0.5, holeZ + cpItem.rz, false);
    const worldBaseX = cpItem.isInEg ? (holeX + cpItem.slotX) : cpItem.slotX;
    const worldBaseZ = cpItem.isInEg ? (holeZ + cpItem.slotZ) : cpItem.slotZ;
    const coilPos = new THREE.Vector3(worldBaseX + cpItem.sideX * 0.22, roofY + 0.04, worldBaseZ + cpItem.sideZ * 0.16);
    const coilMesh = createLowPolyMesh(coilGeo, '#cfa96b', coilPos.x, coilPos.y, coilPos.z, false);
    coilMesh.rotation.x = Math.PI * 0.5;
    worldGroup.add(mainMesh, gripMesh, tailMesh, coilMesh);
    miracleWorldMissionObjects.push({ mesh: mainMesh }, { mesh: gripMesh }, { mesh: tailMesh }, { mesh: coilMesh });
    return { ...cpItem, idx, mainMesh, gripMesh, tailMesh, coilMesh, coilPos };
  });

  fe.cutsceneActive = true;
  fe.cutsceneCameraActive = true;
  fe.cutsceneType = 'paralytic_roof';
  fe.cutscenePhase = 'lower_rooftop';
  fe.cutsceneTimer = 0;
  fe.cutsceneProps = {
    holeX,
    holeZ,
    roofY,
    floorY,
    ropes,
    debris: (fe.roofWorkState && Array.isArray(fe.roofWorkState.debris)) ? fe.roofWorkState.debris : [],
    sparkles: [],
    blessAura: null,
    _savedHud: savedHud,
    _cutsceneEntered: true,
    _snappedIndoor: false,
    _detachedPatient: false
  };
  syncParalyticSpeechOverlayUI(false);
  syncMiracleMissionStatusPanel();
}

window.triggerMiracleParalyticHammer = function () {
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (!fe || !fe.roofWorkState || !fe.roofWorkState.active || fe.cutsceneActive) return;
  const rw = fe.roofWorkState;
  if (rw.hitCooldown > 0) return;
  const sp = (rw.activeSpotIdx >= 0 && rw.spots) ? rw.spots[rw.activeSpotIdx] : null;
  if (!sp || sp.done) return;

  rw.hitCooldown = 0.32;
  if (typeof playerFacing !== 'undefined') {
    playerFacing = Math.atan2(sp.x - playerPos.x, sp.z - playerPos.z);
  }
  if (typeof playerChopAnimTimer !== 'undefined') {
    playerChopAnimTimer = 0.35;
  }
  sp.hits = Math.min(sp.maxHits, (sp.hits || 0) + 1);
  if (typeof playSfx === 'function') playSfx('hammer');

  const houseInfo = window.miracleParalyticHouseInfo;
  if (houseInfo && typeof houseInfo.setSpotDamage === 'function') {
    houseInfo.setSpotDamage(sp.idx, sp.hits, sp.maxHits);
  }

  if (Array.isArray(rw.workers)) {
    rw.workers.forEach(w => {
      if (w && (w.targetSpotIdx === sp.idx || (rw.spots[w.targetSpotIdx] && rw.spots[w.targetSpotIdx].done))) {
        w.hammerBurstTimer = 0.52;
      }
    });
  }

  const roofY = rw.roofY;
  for (let k = 0; k < 5; k++) {
    const chunk = createLowPolyMesh(
      new THREE.DodecahedronGeometry(0.13 + Math.random() * 0.08, 0),
      k % 2 === 0 ? '#d6bfa0' : '#8c5e34',
      sp.x + (Math.random() - 0.5) * 1.0,
      roofY + 0.16,
      sp.z + (Math.random() - 0.5) * 0.7,
      false
    );
    worldGroup.add(chunk);
    miracleWorldMissionObjects.push({ mesh: chunk });
    rw.debris.push({
      mesh: chunk,
      vx: (Math.random() - 0.5) * 2.8,
      vy: 2.0 + Math.random() * 2.2,
      vz: (Math.random() - 0.5) * 2.8
    });
  }

  if (sp.label) {
    sp.label.innerHTML = `🔨 지붕 뜯기 (${sp.hits}/${sp.maxHits})`;
  }

  if (sp.hits >= sp.maxHits) {
    sp.done = true;
    if (sp.ringMesh) sp.ringMesh.visible = false;
    if (sp.beaconMesh) sp.beaconMesh.visible = false;
    if (sp.label) {
      sp.label.remove();
      sp.label = null;
    }
    if (typeof playSfx === 'function') playSfx('crumble');
    if (houseInfo && typeof houseInfo.setSpotOpened === 'function') {
      houseInfo.setSpotOpened(sp.idx, true);
    }
    for (let d = 0; d < 10; d++) {
      const ang = (d / 10) * Math.PI * 2;
      const bigChunk = createLowPolyMesh(
        new THREE.DodecahedronGeometry(0.20 + (d % 3) * 0.06, 0),
        d % 2 === 0 ? '#cfa36e' : '#7c4d25',
        sp.x + Math.cos(ang) * 0.45,
        roofY + 0.20,
        sp.z + Math.sin(ang) * 0.36,
        false
      );
      worldGroup.add(bigChunk);
      miracleWorldMissionObjects.push({ mesh: bigChunk });
      rw.debris.push({
        mesh: bigChunk,
        vx: Math.cos(ang) * (2.4 + Math.random() * 2.0),
        vy: 3.0 + Math.random() * 2.2,
        vz: Math.sin(ang) * (2.4 + Math.random() * 2.0)
      });
    }

    const remaining = rw.spots.filter(item => !item.done);
    if (remaining.length > 0) {
      showToast('💥 한쪽 지붕이 뚫렸어요! 나머지 한 곳도 망치질해서 활짝 열어 주세요!');
    } else {
      if (houseInfo && typeof houseInfo.setRoofOpened === 'function') {
        houseInfo.setRoofOpened(true);
      }
      showToast('💥 와장창! 지붕이 활짝 뚫렸어요! 네 친구가 중풍병자 들것을 예수님께 내립니다!');
      cleanupParalyticRoofWorkProps(fe);
      beginParalyticCutscene(fe);
      return;
    }
  }

  syncParalyticHammerOverlayUI(fe);
  syncMiracleMissionStatusPanel();
};

if (!window.__miracleParalyticKeyBound) {
  window.__miracleParalyticKeyBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code !== 'Space' && e.code !== 'KeyE' && e.code !== 'KeyF') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || !fe.roofWorkState || !fe.roofWorkState.active || fe.cutsceneActive) return;
    if (fe.roofWorkState.activeSpotIdx < 0) return;
    e.preventDefault();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    window.triggerMiracleParalyticHammer();
  }, true);
}

window.triggerMiracleSowerPlant = function () {
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.type !== 'sower_farm') return;
  const sf = miracleActiveFieldEvent.sowerState;
  if (!sf || sf.phase !== 'ready_to_sow') return;

  const btnWrap = document.getElementById('miracle-sower-btn-wrap');
  if (btnWrap) btnWrap.classList.add('hidden');

  sf.phase = 'sowing';
  sf.sowTimer = 0;
  playSfx('clear');

  // 밭 위로 흩뿌려지는 황금 씨앗 파티클 28개 생성
  sf.seedParticles = [];
  for (let i = 0; i < 28; i++) {
    const sm = createLowPolyMesh(
      new THREE.OctahedronGeometry(0.11, 0),
      i % 2 === 0 ? '#fde047' : '#f59e0b',
      sf.fx + (Math.random() - 0.5) * 5.8,
      sf.fy + 2.2 + Math.random() * 1.6,
      sf.fz + (Math.random() - 0.5) * 4.8,
      false
    );
    worldGroup.add(sm);
    miracleWorldMissionObjects.push({ mesh: sm });
    sf.seedParticles.push({
      mesh: sm,
      vy: -(1.8 + Math.random() * 1.6),
      targetY: sf.fy + 0.24
    });
  }
  syncMiracleMissionStatusPanel();
};

// =========================================================================
// [P1 신규 미니게임 컨트롤러 4종] 반석 건축 · 호산나 퍼레이드 · 발 씻기 · 선한 사마리아인
// =========================================================================
function spawnMiracleP1BurstParticles(list, x, y, z, colorHex, count = 8, speed = 2.6) {
  if (!Array.isArray(list)) return;
  for (let i = 0; i < count; i++) {
    const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
    const pm = createLowPolyMesh(new THREE.OctahedronGeometry(0.11, 0), colorHex, x, y, z, false);
    worldGroup.add(pm);
    miracleWorldMissionObjects.push({ mesh: pm });
    list.push({
      mesh: pm,
      vx: Math.cos(ang) * (speed * (0.5 + Math.random() * 0.7)),
      vy: 1.6 + Math.random() * 1.9,
      vz: Math.sin(ang) * (speed * (0.5 + Math.random() * 0.7)),
      life: 0.72,
      maxLife: 0.72
    });
  }
}

function updateMiracleP1TempParticles(list, dt) {
  if (!Array.isArray(list)) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      if (p.mesh) worldGroup.remove(p.mesh);
      list.splice(i, 1);
      continue;
    }
    p.vy -= 5.8 * dt;
    if (p.mesh) {
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 7;
      const sc = Math.max(0.05, p.life / (p.maxLife || 0.7));
      p.mesh.scale.setScalar(sc);
    }
  }
}

const MIRACLE_BUILDER_STAGE_CONFIGS = [
  { titleSand: '모래 위 돌기단 놓기',     titleRock: '반석 기초석 다지기',           icon: '🔨', verb: '망치질',    tool: 'hammer', emote: 'build_hammer',  sfx: 'hammer',  sparkCol: '#e2e8f0' },
  { titleSand: '석회벽·목재 문틀 재단',   titleRock: '1층 회벽·창틀 목재 재단',     icon: '🪚', verb: '톱질',      tool: 'saw',    emote: 'build_saw',     sfx: 'saw',     sparkCol: '#fbbf24' },
  { titleSand: '지붕 서까래·좌측 계단 조립', titleRock: '외벽 돌계단·2층 다락방 조립', icon: '🔨', verb: '못질',      tool: 'hammer', emote: 'build_nail',    sfx: 'build',   sparkCol: '#f59e0b' },
  { titleSand: '줄무늬 차양·외벽 마감',   titleRock: '퍼걸러·러그·외벽 미장 마감', icon: '🖌️', verb: '미장·마감', tool: 'trowel', emote: 'build_plaster', sfx: 'plaster', sparkCol: '#fef08a' }
];

function equipMiracleBuilderTool(bs, toolKind) {
  if (!bs) return;
  if (bs.activeToolMesh && bs.activeToolMesh.parent) {
    bs.activeToolMesh.parent.remove(bs.activeToolMesh);
  }
  bs.activeToolMesh = null;
  if (!toolKind || typeof playerLimbs === 'undefined' || !playerLimbs) return;
  const pAnchor = playerLimbs.rGrip || playerLimbs.rWrist || playerLimbs.rArm;
  if (!pAnchor) return;
  let mesh = null;
  if (toolKind === 'hammer' && typeof window.createLowPolyWoodHammerMesh === 'function') {
    mesh = window.createLowPolyWoodHammerMesh(0.92);
  } else if (toolKind === 'saw' && typeof window.createLowPolyHandSawMesh === 'function') {
    mesh = window.createLowPolyHandSawMesh(0.95);
  } else if (toolKind === 'trowel' && typeof window.createLowPolyPlasterTrowelMesh === 'function') {
    mesh = window.createLowPolyPlasterTrowelMesh(0.95);
  }
  if (!mesh) return;
  if (pAnchor === playerLimbs.rArm) {
    mesh.position.set(0, -0.32, 0.08);
  }
  pAnchor.add(mesh);
  bs.activeToolMesh = mesh;
}

function spawnMiracleBuilderStageLightEffect(bs, x, y, z, stageIdx, isRockHouse) {
  if (!bs) return;
  if (!Array.isArray(bs.lightEffects)) bs.lightEffects = [];
  const mainCol = isRockHouse ? (stageIdx === 3 ? '#fef08a' : '#7dd3fc') : '#fde047';
  const ringCol = isRockHouse ? 0x38bdf8 : 0xfbbf24;

  const pillarGeo = new THREE.CylinderGeometry(2.0, 3.2, 8.2, 16, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: isRockHouse ? 0xfef08a : 0xfde68a,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
  pillarMesh.position.set(x, y + 3.8, z);
  worldGroup.add(pillarMesh);
  miracleWorldMissionObjects.push({ mesh: pillarMesh });

  const waveGeo = new THREE.RingGeometry(1.1, 2.6, 24);
  const waveMat = new THREE.MeshBasicMaterial({
    color: ringCol,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.rotation.x = -Math.PI * 0.5;
  waveMesh.position.set(x, y + 0.22, z);
  worldGroup.add(waveMesh);
  miracleWorldMissionObjects.push({ mesh: waveMesh });

  bs.lightEffects.push({
    pillarMesh,
    pillarMat,
    waveMesh,
    waveMat,
    baseY: y,
    life: 0.95,
    maxLife: 0.95
  });

  // 위로 피어오르는 빛무리 별빛 파티클 20개
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2 + Math.random() * 0.3;
    const rad = 1.4 + Math.random() * 2.4;
    const col = (i % 2 === 0) ? '#ffffff' : mainCol;
    const pm = createLowPolyMesh(new THREE.OctahedronGeometry(0.14, 0), col, x + Math.cos(ang) * rad, y + 0.6 + stageIdx * 0.75, z + Math.sin(ang) * rad, false);
    worldGroup.add(pm);
    miracleWorldMissionObjects.push({ mesh: pm });
    bs.tempParticles.push({
      mesh: pm,
      vx: Math.cos(ang) * (1.2 + Math.random() * 1.4),
      vy: 3.4 + Math.random() * 2.6,
      vz: Math.sin(ang) * (1.2 + Math.random() * 1.4),
      life: 0.92,
      maxLife: 0.92
    });
  }
  playSfx(`build_stage_${Math.min(4, Math.max(1, stageIdx + 1))}`);
}

function updateMiracleBuilderLightEffects(bs, dt) {
  if (!bs || !Array.isArray(bs.lightEffects)) return;
  for (let i = bs.lightEffects.length - 1; i >= 0; i--) {
    const fx = bs.lightEffects[i];
    fx.life -= dt;
    if (fx.life <= 0) {
      if (fx.pillarMesh) worldGroup.remove(fx.pillarMesh);
      if (fx.waveMesh) worldGroup.remove(fx.waveMesh);
      bs.lightEffects.splice(i, 1);
      continue;
    }
    const u = 1.0 - (fx.life / (fx.maxLife || 0.95));
    if (fx.pillarMesh && fx.pillarMat) {
      fx.pillarMesh.scale.set(1.0 + u * 0.75, 0.85 + u * 0.65, 1.0 + u * 0.75);
      fx.pillarMesh.position.y = fx.baseY + 3.6 + u * 1.8;
      fx.pillarMesh.rotation.y += dt * 1.8;
      fx.pillarMat.opacity = Math.max(0, (1 - u) * 0.56);
    }
    if (fx.waveMesh && fx.waveMat) {
      const ws = 1.0 + u * 2.8;
      fx.waveMesh.scale.set(ws, ws, 1);
      fx.waveMat.opacity = Math.max(0, (1 - u) * 0.78);
    }
  }
}

window.setMiracleBuilderHold = function (active) {
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (!fe || fe.type !== 'builder_storm' || !fe.builderState) return;
  fe.builderState.isHoldingBuild = Boolean(active);
  if (active) fe.builderState.holdRepeatTimer = 0.34;
};

// [4단계 시공 위치 + 캐릭터/도구 액션이 또렷이 보이는 근접 3/4 측면 카메라 테이블]
function getMiracleBuilderStation(isRock, stepIdx, hx, hy, hz) {
  const idx = Math.max(0, Math.min(3, stepIdx || 0));
  if (!isRock) {
    // 모래 위의 집 (-98, -12): 전면/우측/좌측/전면차양 4개 시공 지점
    const table = [
      { px: hx + 0.6, pz: hz + 4.3, lookX: hx,       lookZ: hz,       cam: [hx + 5.6, hy + 2.8, hz + 7.4], lookCam: [hx + 0.2, hy + 1.25, hz + 1.6] },
      { px: hx + 4.7, pz: hz + 0.8, lookX: hx,       lookZ: hz,       cam: [hx + 7.5, hy + 2.9, hz + 5.8], lookCam: [hx + 2.0, hy + 1.50, hz - 0.1] },
      { px: hx - 2.6, pz: hz + 4.5, lookX: hx - 2.0, lookZ: hz,       cam: [hx + 2.6, hy + 3.2, hz + 8.0], lookCam: [hx - 2.2, hy + 1.80, hz + 0.8] },
      { px: hx + 4.1, pz: hz + 4.4, lookX: hx + 1.0, lookZ: hz + 1.8, cam: [hx + 8.6, hy + 3.0, hz + 7.6], lookCam: [hx + 1.6, hy + 1.60, hz + 1.2] }
    ];
    return table[idx];
  }
  // 반석 위의 집 (-84, -3, 서쪽 바다 정면 회전): 서쪽 평탄 입구 앞 · 서남쪽 벽체 · 남쪽 계단 앞 · 서쪽 정면 마감
  const table = [
    { px: hx - 4.7, pz: hz - 0.8, lookX: hx, lookZ: hz,       cam: [hx - 8.4, hy + 3.0, hz + 4.4],  lookCam: [hx - 1.2, hy + 1.15, hz - 0.5] },
    { px: hx - 4.8, pz: hz + 2.2, lookX: hx, lookZ: hz,       cam: [hx - 8.8, hy + 2.9, hz + 6.8],  lookCam: [hx - 1.8, hy + 1.55, hz + 0.5] },
    { px: hx - 0.6, pz: hz + 6.4, lookX: hx, lookZ: hz + 2.2, cam: [hx - 5.4, hy + 3.6, hz + 10.6], lookCam: [hx - 0.2, hy + 2.35, hz + 1.4] },
    { px: hx - 4.9, pz: hz - 1.0, lookX: hx, lookZ: hz,       cam: [hx - 9.6, hy + 3.6, hz + 4.8],  lookCam: [hx - 0.8, hy + 2.25, hz - 0.4] }
  ];
  return table[idx];
}

function syncMiracleBuilderUI(fe) {
  const root = document.getElementById('miracle-p1-minigame-root');
  const box = document.getElementById('miracle-builder-ui');
  if (!box) return;
  const bs = fe && fe.builderState;
  const active = Boolean(fe && fe.type === 'builder_storm' && bs && (bs.phase === 'build_sand' || bs.phase === 'build_rock' || bs.phase === 'storm_cutscene'));
  if (!active) {
    box.classList.add('hidden');
    return;
  }
  if (root) root.classList.remove('hidden');
  box.classList.remove('hidden');

  const titleEl = document.getElementById('miracle-bld-title');
  const stepEl = document.getElementById('miracle-bld-step');
  const hintEl = document.getElementById('miracle-bld-hint');
  const workWrap = document.getElementById('miracle-bld-work-wrap');
  const toolBadge = document.getElementById('miracle-bld-tool-badge');
  const dotsWrap = document.getElementById('miracle-bld-dots');
  const progBar = document.getElementById('miracle-bld-prog-bar');
  const progLbl = document.getElementById('miracle-bld-prog-label');
  const stormWrap = document.getElementById('miracle-bld-storm-wrap');
  const stormBar = document.getElementById('miracle-bld-storm-bar');
  const stormLbl = document.getElementById('miracle-bld-storm-label');
  const btn = document.getElementById('miracle-bld-action-btn');

  if (bs.phase === 'build_sand' || bs.phase === 'build_rock') {
    const isRock = (bs.phase === 'build_rock');
    const isCel = Boolean(bs.stageCelebrating);
    const isWalk = Boolean(bs.walkTransition);
    const doneCnt = isCel ? (bs.completedStageCount || bs.buildStep + 1) : (bs.buildStep || 0);
    const stepIdx = Math.min(3, isCel ? Math.max(0, doneCnt - 1) : (bs.buildStep || 0));
    const cfg = MIRACLE_BUILDER_STAGE_CONFIGS[stepIdx] || MIRACLE_BUILDER_STAGE_CONFIGS[0];
    const partName = isRock ? cfg.titleRock : cfg.titleSand;
    const req = bs.hitsPerStage || 4;
    const hits = isCel ? req : Math.min(req, bs.stageHits || 0);
    const pct = (isCel || bs.buildStep >= 4) ? 100 : Math.round((hits / req) * 100);

    if (titleEl) {
      titleEl.textContent = isRock ? '⛰️ 2단계 집짓기 · 반석 언덕 위의 집' : '🏖️ 1단계 집짓기 · 바닷가 모래 위의 집';
      titleEl.className = isRock ? 'font-jua text-sm text-sky-300 truncate' : 'font-jua text-sm text-amber-300 truncate';
    }
    if (stepEl) {
      stepEl.textContent = `${Math.min(4, doneCnt)} / 4 단계`;
      stepEl.className = isRock
        ? 'px-2.5 py-0.5 rounded-full bg-sky-400 text-slate-950 font-jua text-xs shrink-0'
        : 'px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-jua text-xs shrink-0';
    }
    if (hintEl) {
      if (isCel) {
        hintEl.textContent = `✨ ${doneCnt}단계 [${partName}] 완성! 빛이 환하게 비추고 있어요!`;
      } else if (isWalk) {
        hintEl.textContent = `🚶 다음 시공 자리로 이동하고 있어요...`;
      } else {
        hintEl.textContent = `${cfg.icon} 버튼을 누르거나 꾹 눌러 [${partName}]을(를) 완성하세요!`;
      }
    }
    if (workWrap) workWrap.classList.remove('hidden');
    if (stormWrap) stormWrap.classList.add('hidden');
    if (toolBadge) {
      toolBadge.textContent = isCel
        ? `✨ ${doneCnt}단계 완성!`
        : (isWalk ? `🚶 ${stepIdx + 1}단계 이동 중` : `${cfg.icon} ${Math.min(4, stepIdx + 1)}단계 · ${cfg.verb}`);
    }
    if (dotsWrap && dotsWrap.children) {
      for (let i = 0; i < dotsWrap.children.length; i++) {
        const dot = dotsWrap.children[i];
        if (i < doneCnt) {
          dot.className = 'w-3 h-3 rounded-full bg-emerald-400 border border-white shadow';
        } else if (!isCel && i === stepIdx) {
          dot.className = 'w-3 h-3 rounded-full bg-amber-300 border border-white animate-pulse';
        } else {
          dot.className = 'w-3 h-3 rounded-full bg-slate-700 border border-slate-500';
        }
      }
    }
    if (progBar) progBar.style.width = `${pct}%`;
    if (progLbl) {
      progLbl.textContent = isCel
        ? `✨ ${doneCnt}단계 빛무리 완성!`
        : (isWalk ? '다음 시공 자리로 이동 중...' : `${cfg.verb} ${hits} / ${req}`);
    }
    if (btn) {
      const hideBtn = isCel || isWalk || bs.buildStep >= 4;
      btn.classList.toggle('hidden', hideBtn);
      btn.textContent = `${cfg.icon} ${cfg.verb}하기! (누르기 / 스페이스)`;
      btn.className = isRock
        ? 'mc-btn w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg touch-none'
        : 'mc-btn w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg touch-none';
      if (hideBtn) btn.classList.add('hidden');
    }
  } else {
    const pct = Math.min(100, Math.round((bs.stormTimer / (bs.stormDuration || 6.8)) * 100));
    if (titleEl) {
      titleEl.textContent = '🌊 갈릴리 바다 강풍 폭풍우!';
      titleEl.className = 'font-jua text-sm text-sky-300 truncate';
    }
    if (stepEl) {
      stepEl.textContent = bs.stormTimer >= 4.6 ? '✨ 반석 승리!' : `${pct}%`;
      stepEl.className = 'px-2.5 py-0.5 rounded-full bg-sky-400 text-slate-950 font-jua text-xs shrink-0';
    }
    if (hintEl) {
      if (bs.stormTimer >= 4.6) {
        hintEl.textContent = '✨ 반석 위에 세운 집은 거센 바다 바람에도 조금도 흔들리지 않았어요!';
      } else if (bs.sandCollapsed) {
        hintEl.textContent = '💥 모래 위 집은 바다 바람에 무너졌지만, 반석 위의 집은 끄떡없어요!';
      } else {
        hintEl.textContent = '💨 갈릴리 바다에서 거센 바람과 폭풍이 몰아쳐 옵니다!';
      }
    }
    if (workWrap) workWrap.classList.add('hidden');
    if (stormWrap) stormWrap.classList.remove('hidden');
    if (stormBar) stormBar.style.width = `${pct}%`;
    if (stormLbl) {
      stormLbl.textContent = bs.stormTimer >= 4.6
        ? '⛰️ 반석 위의 집 굳건히 서 있음!'
        : (bs.sandCollapsed ? '🌊 모래 집 붕괴 · 반석 집 굳건함!' : '💨 바다에서 강풍이 불어오는 중...');
    }
    if (btn) btn.classList.add('hidden');
  }
}

window.triggerMiracleBuilderAction = function () {
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (!fe || fe.type !== 'builder_storm' || !fe.builderState) return;
  const bs = fe.builderState;
  if (bs.phase !== 'build_sand' && bs.phase !== 'build_rock') return;
  if (bs.stageCelebrating || bs.walkTransition || bs.buildStep >= (bs.maxBuildSteps || 4)) return;
  if ((bs.actionCooldown || 0) > 0) return;
  bs.actionCooldown = 0.24;

  const isRock = (bs.phase === 'build_rock');
  const houseBuilt = isRock ? bs.rockHouseBuilt : bs.sandHouseBuilt;
  const hx = isRock ? bs.rx : bs.sandPos.x;
  const hy = isRock ? bs.ry : bs.sandPos.y;
  const hz = isRock ? bs.rz : bs.sandPos.z;
  const cfg = MIRACLE_BUILDER_STAGE_CONFIGS[bs.buildStep] || MIRACLE_BUILDER_STAGE_CONFIGS[0];

  if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.triggerEmote === 'function') {
    window.ep4CharacterAnimator.triggerEmote(cfg.emote, 0.62);
  }
  playSfx(cfg.sfx);

  const pxOff = (typeof playerPos !== 'undefined' && playerPos) ? (playerPos.x + (hx - playerPos.x) * 0.42) : hx;
  const pzOff = (typeof playerPos !== 'undefined' && playerPos) ? (playerPos.z + (hz - playerPos.z) * 0.42) : hz;
  spawnMiracleP1BurstParticles(bs.tempParticles, pxOff, hy + 0.9 + bs.buildStep * 0.55, pzOff, cfg.sparkCol, 7, 2.3);

  bs.stageHits = (bs.stageHits || 0) + 1;

  // [반석 위 집 1단계 망치질] 칠 때마다 거친 커다란 암석 윗면이 점차 평평하게 다져짐 + 돌 파편 효과!
  if (isRock && bs.buildStep === 0 && bs.stageHits < (bs.hitsPerStage || 4)) {
    if (window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && typeof window.miracleCurrentBedrockMesh.userData.setFlattened === 'function') {
      window.miracleCurrentBedrockMesh.userData.setFlattened(false, bs.stageHits / (bs.hitsPerStage || 4));
    }
    spawnMiracleP1BurstParticles(bs.tempParticles, hx + (Math.random() - 0.5) * 2.4, hy + 0.65, hz + (Math.random() - 0.5) * 2.0, '#94a3b8', 6, 2.8);
  }

  if (bs.stageHits >= (bs.hitsPerStage || 4)) {
    const finishedIdx = bs.buildStep;
    if (isRock && finishedIdx === 0 && window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && typeof window.miracleCurrentBedrockMesh.userData.setFlattened === 'function') {
      window.miracleCurrentBedrockMesh.userData.setFlattened(true, 1.0);
    }
    const stageGrp = houseBuilt && Array.isArray(houseBuilt.stages) ? houseBuilt.stages[finishedIdx] : null;
    if (stageGrp) {
      stageGrp.visible = true;
      stageGrp.userData._snapScale = 0.24;
      stageGrp.scale.setScalar(0.24);
    }
    spawnMiracleBuilderStageLightEffect(bs, hx, hy, hz, finishedIdx, isRock);
    bs.isHoldingBuild = false;
    equipMiracleBuilderTool(bs, null);
    bs.stageCelebrating = true;
    bs.completedStageCount = finishedIdx + 1;
    bs.stageCelebrateTimer = (finishedIdx >= 3) ? 1.35 : 1.15;
    showToast(`✨ ${finishedIdx + 1}단계 [${isRock ? cfg.titleRock : cfg.titleSand}] 완성!`);
  }
  syncMiracleBuilderUI(fe);
  syncMiracleMissionStatusPanel();
};

function syncMiraclePalmUI(fe) {
  const root = document.getElementById('miracle-p1-minigame-root');
  const box = document.getElementById('miracle-palm-ui');
  if (!box) return;
  const ps = fe && fe.palmState;
  const active = Boolean(fe && fe.type === 'palm_parade' && ps && ps.phase === 'parade');
  if (!active) {
    box.classList.add('hidden');
    return;
  }
  if (root) root.classList.remove('hidden');
  box.classList.remove('hidden');

  const cntEl = document.getElementById('miracle-palm-count');
  const comboEl = document.getElementById('miracle-palm-combo');
  const fbEl = document.getElementById('miracle-palm-feedback');
  const hzEl = document.getElementById('miracle-palm-hit-zone');
  const ringEl = document.getElementById('miracle-palm-hit-ring');
  const notesEl = document.getElementById('miracle-palm-notes');
  if (cntEl) cntEl.textContent = `🌿 ${ps.hits} / ${ps.reqHits}`;
  if (comboEl) {
    if ((ps.combo || 0) >= 2) {
      comboEl.textContent = `🔥 ${ps.combo}연속 호산나!`;
      comboEl.className = 'px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 font-jua text-[11px] shadow';
    } else if ((ps.judgeTimer || 0) > 0 && ps.lastJudge === 'PERFECT') {
      comboEl.textContent = '✨ PERFECT!';
      comboEl.className = 'px-2 py-0.5 rounded-full bg-yellow-300 text-slate-950 font-jua text-[11px] shadow';
    } else {
      comboEl.className = 'hidden px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 font-jua text-[11px] shadow';
    }
  }
  if (fbEl && ps.feedbackText) fbEl.textContent = ps.feedbackText;
  if (hzEl) {
    hzEl.style.left = `${(ps.hitCenter - ps.hitHalfW).toFixed(1)}%`;
    hzEl.style.width = `${(ps.hitHalfW * 2).toFixed(1)}%`;
  }
  const hasNoteInZone = ps.notes.some(n => !n.done && Math.abs(n.pos - ps.hitCenter) <= ps.hitHalfW);
  if (hzEl) {
    hzEl.classList.toggle('bg-yellow-300/60', hasNoteInZone);
    hzEl.classList.toggle('bg-amber-400/35', !hasNoteInZone);
  }
  if (ringEl) {
    ringEl.classList.toggle('scale-125', hasNoteInZone);
    ringEl.classList.toggle('bg-yellow-200/75', hasNoteInZone);
    ringEl.classList.toggle('border-white', hasNoteInZone);
  }
  if (notesEl) {
    let html = '';
    for (let i = 0; i < ps.notes.length; i++) {
      const n = ps.notes[i];
      if (n.done) continue;
      const inZone = Math.abs(n.pos - ps.hitCenter) <= ps.hitHalfW;
      const noteCls = inZone
        ? 'bg-emerald-300 border-yellow-200 scale-110 ring-2 ring-yellow-300/80'
        : (n.missed ? 'bg-emerald-700/65 border-white/50 opacity-55' : 'bg-emerald-400 border-white');
      html += `<div style="left:${n.pos.toFixed(1)}%;" class="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 shadow flex items-center justify-center text-sm ${noteCls}">🌿</div>`;
    }
    notesEl.innerHTML = html;
  }
}

window.triggerMiraclePalmBeat = function () {
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (!fe || fe.type !== 'palm_parade' || !fe.palmState) return;
  const ps = fe.palmState;
  if (ps.phase !== 'parade') return;

  ps.playerWaveTimer = 0.48;
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < ps.notes.length; i++) {
    const n = ps.notes[i];
    if (n.done) continue;
    const d = Math.abs(n.pos - ps.hitCenter);
    if (d <= ps.hitHalfW && d < bestDist) {
      best = n;
      bestDist = d;
    }
  }
  if (!best) {
    ps.combo = 0;
    ps.lastJudge = 'MISS';
    ps.judgeTimer = 0.55;
    playSfx('step');
    ps.feedbackText = '🎵 잎사귀가 황금 원에 들어올 때 맞춰 눌러 주세요! 예수님이 기다리고 계세요.';
    syncMiraclePalmUI(fe);
    syncMiracleMissionStatusPanel();
    return;
  }

  best.done = true;
  const isPerfect = bestDist <= ps.hitHalfW * 0.44;
  ps.hits++;
  ps.combo = (ps.combo || 0) + 1;
  ps.maxCombo = Math.max(ps.maxCombo || 0, ps.combo);
  ps.lastJudge = isPerfect ? 'PERFECT' : 'GOOD';
  ps.judgeTimer = 0.78;
  ps.crowdCheerTimer = isPerfect ? 0.92 : 0.72;
  ps.targetDonkeyZ = Math.min(ps.endZ, ps.startZ + ps.hits * ps.stepZ);
  playSfx(isPerfect ? 'dove' : 'rescue');

  // 방금 나귀가 걸어 나갈 바로 앞 칸에 종려나무 가지(& 제자 겉옷) 카펫을 펼쳐 깔기
  const frondZ = ps.startZ + (ps.hits - 0.15) * ps.stepZ;
  const frondY = getMiracleOpenWorldGroundHeight(0, frondZ);
  if (typeof createPalmBranchMesh === 'function') {
    const sideSign = (ps.hits % 2 === 0) ? 1 : -1;
    const lfMain = createPalmBranchMesh(1.22);
    lfMain.position.set(sideSign * 0.46, frondY + 0.05, frondZ);
    lfMain.rotation.y = -sideSign * 0.42;
    worldGroup.add(lfMain);
    miracleWorldMissionObjects.push({ mesh: lfMain });

    const lfSide = createPalmBranchMesh(0.96);
    lfSide.position.set(-sideSign * 0.68, frondY + 0.04, frondZ - 0.32);
    lfSide.rotation.y = sideSign * 0.58;
    worldGroup.add(lfSide);
    miracleWorldMissionObjects.push({ mesh: lfSide });
  }
  if (ps.hits % 3 === 0) {
    const cloakCol = (ps.hits % 2 === 0) ? '#3b82f6' : '#c2410c';
    const cloakPad = createLowPolyMesh(new THREE.BoxGeometry(1.15, 0.04, 0.72), cloakCol, 0, frondY + 0.025, frondZ - 0.25, false);
    cloakPad.rotation.y = (ps.hits % 2 === 0 ? 0.12 : -0.14);
    worldGroup.add(cloakPad);
    miracleWorldMissionObjects.push({ mesh: cloakPad });
  }
  spawnMiracleP1BurstParticles(ps.tempParticles, 0, frondY + 1.05, frondZ, '#4ade80', 8, 2.5);
  if (isPerfect || ps.combo >= 2) {
    spawnMiracleP1BurstParticles(ps.tempParticles, 0, frondY + 1.25, frondZ, '#facc15', 7, 2.6);
  }
  const judgeLabel = isPerfect ? '✨ PERFECT!' : '🌿 GOOD!';
  const comboNote = ps.combo >= 2 ? ` (${ps.combo}연속!)` : '';
  ps.feedbackText = `${judgeLabel}${comboNote} 예수님이 나귀를 타고 앞으로 오십니다! (${ps.hits}/${ps.reqHits})`;

  if (ps.hits >= ps.reqHits) {
    ps.phase = 'finale';
    ps.finaleTimer = 0;
    ps.targetDonkeyZ = ps.finaleEndZ;
    hideAllMiracleP1MinigameUI();
    playSfx('clear');
    showToast('🌿✨ 길 위에 종려나무 가지가 가득 깔렸어요! 예수님이 예루살렘 성문으로 입성하십니다!');
  } else {
    syncMiraclePalmUI(fe);
  }
  syncMiracleMissionStatusPanel();
};

function isWashFeetGuideBlocking() {
  if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return true;
  if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return true;
  return false;
}

function syncMiracleWashFeetUI(fe) {
  const root = document.getElementById('miracle-p1-minigame-root');
  const box = document.getElementById('miracle-washfeet-ui');
  const layer = document.getElementById('miracle-washfeet-layer');
  const guide = document.getElementById('miracle-wf-scrub-guide');
  if (!box) return;
  const ws = fe && fe.washState;
  const inService = Boolean(fe && fe.type === 'washfeet_service' && ws && (
    ws.phase === 'pour_water' || ws.phase === 'wipe_drag' || ws.phase === 'disciple_done' ||
    ws.phase === 'disciple_walk_out' || ws.phase === 'disciple_walk_in'
  ));
  if (!inService) {
    box.classList.add('hidden');
    if (layer) layer.classList.add('hidden');
    if (guide) guide.classList.add('hidden');
    return;
  }
  if (root) root.classList.remove('hidden');
  box.classList.remove('hidden');

  const guideBlocked = isWashFeetGuideBlocking();
  if (guideBlocked) {
    ws.dragging = false;
    ws.dragPointerId = null;
    const cursor = document.getElementById('miracle-wf-towel-cursor');
    if (cursor) cursor.classList.add('hidden');
    if (!ws._guideSyncRegistered && typeof window.runAfterMissionGuideBubble === 'function') {
      ws._guideSyncRegistered = true;
      window.runAfterMissionGuideBubble(() => {
        ws._guideSyncRegistered = false;
        syncMiracleWashFeetUI(fe);
      });
    }
  }

  const dName = ws.disciples[ws.discipleIdx] || '제자';
  const pct = Math.min(100, Math.round(ws.cleanPct || 0));
  const discEl = document.getElementById('miracle-wf-disciple');
  const cntEl = document.getElementById('miracle-wf-count');
  const barEl = document.getElementById('miracle-wf-bar');
  const pctEl = document.getElementById('miracle-wf-pct');
  const hintEl = document.getElementById('miracle-wf-hint');
  const btn = document.getElementById('miracle-wf-action-btn');

  if (discEl) discEl.textContent = `🧺 ${dName}의 발 씻기기`;
  if (cntEl) cntEl.textContent = `${Math.min(ws.discipleIdx + 1, ws.disciples.length)} / ${ws.disciples.length}명`;
  if (barEl) barEl.style.width = `${pct}%`;
  if (pctEl) pctEl.textContent = `깨끗함 ${pct}%`;

  if (ws.phase === 'pour_water') {
    if (layer) layer.classList.add('hidden');
    if (guide) guide.classList.add('hidden');
    if (guideBlocked) {
      if (hintEl) hintEl.textContent = '먼저 화면 가운데 안내창을 터치해 닫아 주세요!';
      if (btn) {
        btn.disabled = true;
        btn.classList.add('opacity-50');
        btn.textContent = '💬 먼저 안내창을 닫아 주세요!';
      }
    } else {
      if (hintEl) hintEl.textContent = ws.pouring ? '💧 물주전자로 맑은 물을 발 위에 붓고 있어요...' : `물주전자로 ${dName}의 발에 맑은 물을 부어 주세요!`;
      if (btn) {
        btn.classList.remove('opacity-50');
        btn.textContent = ws.pouring ? '💧 물주전자 기울여 붓는 중...' : '💧 물주전자로 물 붓기! (스페이스/터치)';
        btn.disabled = Boolean(ws.pouring);
      }
    }
  } else if (ws.phase === 'wipe_drag') {
    if (guideBlocked) {
      if (layer) layer.classList.add('hidden');
      if (guide) guide.classList.add('hidden');
      if (hintEl) hintEl.textContent = '먼저 화면 가운데 안내창을 터치해 닫아 주세요!';
      if (btn) {
        btn.disabled = true;
        btn.classList.add('opacity-50');
        btn.textContent = '💬 먼저 안내창을 닫아 주세요!';
      }
    } else {
      if (layer) layer.classList.remove('hidden');
      if (guide) guide.classList.remove('hidden');
      if (hintEl) hintEl.textContent = '긴 아마포 수건으로 발을 좌우로 문질러 깨끗이 닦아 주세요!';
      if (btn) {
        btn.classList.remove('opacity-50');
        btn.disabled = false;
        btn.textContent = '🧻 긴 수건으로 닦기! (화면 드래그 또는 터치/←→키)';
      }
    }
  } else if (ws.phase === 'disciple_done') {
    if (layer) layer.classList.add('hidden');
    if (guide) guide.classList.add('hidden');
    if (hintEl) hintEl.textContent = `✨ ${dName}의 발이 반짝반짝 깨끗해졌어요!`;
    if (btn) {
      btn.classList.remove('opacity-50');
      btn.disabled = true;
      btn.textContent = '✨ 감사 인사 중...';
    }
  } else if (ws.phase === 'disciple_walk_out') {
    if (layer) layer.classList.add('hidden');
    if (guide) guide.classList.add('hidden');
    if (hintEl) hintEl.textContent = `🚶 ${dName}가 감사의 인사를 하고 걸어 나가고 있어요...`;
    if (btn) {
      btn.classList.remove('opacity-50');
      btn.disabled = true;
      btn.textContent = '🚶 제자 배웅 중...';
    }
  } else {
    if (layer) layer.classList.add('hidden');
    if (guide) guide.classList.add('hidden');
    if (hintEl) hintEl.textContent = `🚶 다음 제자 ${dName}가 다락방으로 걸어 들어오고 있어요...`;
    if (btn) {
      btn.classList.remove('opacity-50');
      btn.disabled = true;
      btn.textContent = `🚶 ${dName} 입장 중...`;
    }
  }
}

function advanceWashFeetScrub(ws, amountPct, fe) {
  if (!ws || ws.phase !== 'wipe_drag') return;
  if (isWashFeetGuideBlocking()) return;
  ws.cleanPct = Math.min(100, (ws.cleanPct || 0) + amountPct);
  ws.scrubAnimTimer = 0.25;
  ws.scrubSign = -ws.scrubSign;
  ws.scrubPhase = (ws.scrubPhase || 0) + Math.max(0.28, amountPct * 0.22);
  if (!ws._lastScrubSfx || performance.now() - ws._lastScrubSfx > 190) {
    ws._lastScrubSfx = performance.now();
    playSfx('step');
  }
  const cleanU = ws.cleanPct / 100;
  if (ws.dustL) ws.dustL.scale.setScalar(Math.max(0.05, 1.0 - cleanU));
  if (ws.dustR) ws.dustR.scale.setScalar(Math.max(0.05, 1.0 - cleanU));
  if (Math.random() < 0.45 && ws.feetPos) {
    spawnMiracleP1BurstParticles(ws.droplets, ws.feetPos.x, ws.feetPos.y + 0.12, ws.feetPos.z, '#bae6fd', 2, 1.4);
  }
  if (ws.cleanPct >= 100) {
    ws.phase = 'disciple_done';
    ws.phaseTimer = 0;
    ws.dragging = false;
    const cursor = document.getElementById('miracle-wf-towel-cursor');
    if (cursor) cursor.classList.add('hidden');
    if (ws.dustL) ws.dustL.visible = false;
    if (ws.dustR) ws.dustR.visible = false;
    playSfx('clear');
    const dName = ws.disciples[ws.discipleIdx] || '제자';
    showToast(`✨ ${dName}의 발을 깨끗이 씻겨 드렸어요!`);
    if (ws.feetPos) {
      spawnMiracleP1BurstParticles(ws.droplets, ws.feetPos.x, ws.feetPos.y + 0.35, ws.feetPos.z, '#fde047', 10, 2.2);
    }
  }
  syncMiracleWashFeetUI(fe);
  syncMiracleMissionStatusPanel();
}

function bindMiracleWashFeetDragLayer() {
  if (window.__miracleWashFeetLayerBound) return;
  const layer = document.getElementById('miracle-washfeet-layer');
  if (!layer) return;
  window.__miracleWashFeetLayerBound = true;

  const cursor = document.getElementById('miracle-wf-towel-cursor');
  layer.addEventListener('pointerdown', (e) => {
    if (isWashFeetGuideBlocking()) return;
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || fe.type !== 'washfeet_service' || !fe.washState || fe.washState.phase !== 'wipe_drag') return;
    e.preventDefault();
    const ws = fe.washState;
    ws.dragging = true;
    ws.dragPointerId = e.pointerId;
    ws.lastDragX = e.clientX;
    ws.lastDragY = e.clientY;
    if (cursor) {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
      cursor.classList.remove('hidden');
    }
  });
  window.addEventListener('pointermove', (e) => {
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || fe.type !== 'washfeet_service' || !fe.washState) return;
    const ws = fe.washState;
    if (isWashFeetGuideBlocking()) {
      ws.dragging = false;
      ws.dragPointerId = null;
      if (cursor) cursor.classList.add('hidden');
      return;
    }
    if (!ws.dragging || ws.phase !== 'wipe_drag') return;
    if (ws.dragPointerId !== null && e.pointerId !== ws.dragPointerId) return;
    const dx = Math.abs(e.clientX - (ws.lastDragX || e.clientX));
    const dy = Math.abs(e.clientY - (ws.lastDragY || e.clientY));
    ws.lastDragX = e.clientX;
    ws.lastDragY = e.clientY;
    if (cursor) {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
    }
    const delta = dx + dy * 0.35;
    if (delta > 1.5) {
      advanceWashFeetScrub(ws, (delta / (ws.scrubTargetPx || 440)) * 100, fe);
    }
  });
  const endDrag = (e) => {
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || !fe.washState) return;
    if (fe.washState.dragPointerId !== null && e && e.pointerId !== fe.washState.dragPointerId) return;
    fe.washState.dragging = false;
    fe.washState.dragPointerId = null;
    if (cursor) cursor.classList.add('hidden');
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
}

window.triggerMiracleWashFeetBtn = function (isScrubPulse = false) {
  if (isWashFeetGuideBlocking()) return;
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (!fe || fe.type !== 'washfeet_service' || !fe.washState) return;
  const ws = fe.washState;
  if (ws.phase === 'pour_water' && !ws.pouring && !isScrubPulse) {
    ws.pouring = true;
    ws.pourTimer = 0;
    ws._lastPourDropAt = 0;
    playSfx('rescue');
    if (ws.feetPos) {
      spawnMiracleP1BurstParticles(ws.droplets, ws.feetPos.x, ws.feetPos.y + 0.35, ws.feetPos.z, '#38bdf8', 8, 1.4);
    }
    syncMiracleWashFeetUI(fe);
  } else if (ws.phase === 'wipe_drag') {
    advanceWashFeetScrub(ws, 18, fe);
  }
};

function isSamaritanGuideBlocking() {
  return (typeof isWashFeetGuideBlocking === 'function') ? isWashFeetGuideBlocking() : false;
}

function isEscortPosClearOfColliders(px, pz, pad = 0.26) {
  if (typeof colliders === 'undefined' || !Array.isArray(colliders)) return true;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (px >= c.minX - pad && px <= c.maxX + pad && pz >= c.minZ - pad && pz <= c.maxZ + pad) return false;
  }
  return true;
}

function createSamaritanTreatmentProps() {
  // 1) 포도주 토기병 (왼손)
  const wineJarGrp = new THREE.Group();
  const wBody = createLowPolyMesh(new THREE.CylinderGeometry(0.068, 0.052, 0.17, 7), '#a84c2c', 0, 0.02, 0, false);
  const wShoulder = createLowPolyMesh(new THREE.CylinderGeometry(0.036, 0.068, 0.055, 7), '#b95a36', 0, 0.13, 0, false);
  const wNeck = createLowPolyMesh(new THREE.CylinderGeometry(0.028, 0.034, 0.05, 7), '#a84c2c', 0, 0.175, 0, false);
  const wRim = createLowPolyMesh(new THREE.TorusGeometry(0.030, 0.009, 5, 8), '#7c1434', 0, 0.20, 0, false);
  wRim.rotation.x = Math.PI * 0.5;
  const wHandle = createLowPolyMesh(new THREE.TorusGeometry(0.036, 0.010, 5, 7, Math.PI), '#8f3d21', 0.052, 0.11, 0, false);
  wHandle.rotation.z = -Math.PI * 0.5;
  wineJarGrp.add(wBody, wShoulder, wNeck, wRim, wHandle);
  wineJarGrp.position.set(0, -0.02, 0.04);
  wineJarGrp.visible = false;

  // 2) 상처 닦는 깨끗한 천 (오른손)
  const wipeClothGrp = new THREE.Group();
  const cMain = createLowPolyMesh(new THREE.BoxGeometry(0.15, 0.035, 0.13), '#f8fafc', 0, -0.01, 0.04, false);
  const cFold = createLowPolyMesh(new THREE.BoxGeometry(0.12, 0.026, 0.10), '#e2e8f0', 0.01, 0.015, 0.05, false);
  cFold.rotation.y = 0.22;
  wipeClothGrp.add(cMain, cFold);
  wipeClothGrp.visible = false;

  // 3) 황금 감람유 단지 (오른손)
  const oilFlaskGrp = new THREE.Group();
  const oBody = createLowPolyMesh(new THREE.DodecahedronGeometry(0.072, 0), '#c26533', 0, 0.02, 0.02, false);
  oBody.scale.set(0.95, 1.15, 0.95);
  const oNeck = createLowPolyMesh(new THREE.CylinderGeometry(0.024, 0.038, 0.075, 7), '#d97706', 0, 0.11, 0.02, false);
  const oRim = createLowPolyMesh(new THREE.TorusGeometry(0.028, 0.008, 5, 8), '#fbbf24', 0, 0.148, 0.02, false);
  oRim.rotation.x = Math.PI * 0.5;
  oilFlaskGrp.add(oBody, oNeck, oRim);
  oilFlaskGrp.position.set(0, -0.01, 0.03);
  oilFlaskGrp.visible = false;

  // 4) 깨끗한 흰 붕대 롤 (오른손)
  const bandageRollGrp = new THREE.Group();
  const bRoll = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.095, 9), '#f8fafc', 0, 0, 0.03, false);
  bRoll.rotation.z = Math.PI * 0.5;
  const bCore = createLowPolyMesh(new THREE.CylinderGeometry(0.020, 0.020, 0.099, 7), '#cbd5e1', 0, 0, 0.03, false);
  bCore.rotation.z = Math.PI * 0.5;
  const bTail = createLowPolyMesh(new THREE.BoxGeometry(0.075, 0.014, 0.16), '#f8fafc', 0, -0.045, 0.08, false);
  bTail.rotation.x = 0.35;
  bandageRollGrp.add(bRoll, bCore, bTail);
  bandageRollGrp.visible = false;

  if (typeof playerLimbs !== 'undefined' && playerLimbs) {
    const lAnchor = playerLimbs.lGrip || playerLimbs.lWrist || playerLimbs.lArm;
    const rAnchor = playerLimbs.rGrip || playerLimbs.rWrist || playerLimbs.rArm;
    if (lAnchor) lAnchor.add(wineJarGrp);
    if (rAnchor) rAnchor.add(wipeClothGrp, oilFlaskGrp, bandageRollGrp);
  }
  return { wineJarGrp, wipeClothGrp, oilFlaskGrp, bandageRollGrp };
}

function detachSamaritanTreatmentProps(ss) {
  if (!ss || !ss.treatProps) return;
  ['wineJarGrp', 'wipeClothGrp', 'oilFlaskGrp', 'bandageRollGrp'].forEach(k => {
    const obj = ss.treatProps[k];
    if (obj && obj.parent) obj.parent.remove(obj);
  });
  ss.treatProps = null;
}

function updateMiracleSamaritanUIScale() {
  const vw = Math.max(280, window.innerWidth || document.documentElement.clientWidth || 390);
  const vh = Math.max(260, window.innerHeight || document.documentElement.clientHeight || 844);
  const clampVal = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isLandscape = vw > vh;
  const isCompactLand = isLandscape && vh <= 560;
  const isUltraShortLand = isLandscape && vh <= 410;
  const layout = isUltraShortLand ? 'land-xs' : (isCompactLand ? 'land' : (isLandscape ? 'desk' : 'port'));

  let treatScale;
  let escortScale;
  if (isCompactLand) {
    treatScale = clampVal(Math.min(vw / 700, vh / 430), 0.72, 1.0);
    escortScale = clampVal(Math.min(vw / 720, vh / 430), 0.72, 0.96);
  } else if (isLandscape) {
    treatScale = clampVal(Math.min(vw / 960, vh / 680), 0.84, 1.04);
    escortScale = clampVal(Math.min(vw / 960, vh / 680), 0.84, 1.0);
  } else {
    treatScale = clampVal(Math.min(vw / 410, vh / 760), 0.74, 1.0);
    escortScale = clampVal(Math.min(vw / 400, vh / 760), 0.76, 1.0);
  }

  const treatBox = document.getElementById('miracle-samaritan-ui');
  if (treatBox) {
    treatBox.style.setProperty('--sam-s', treatScale.toFixed(3));
    treatBox.dataset.samLayout = layout;
  }
  const escortBox = document.getElementById('miracle-samaritan-escort-ui');
  if (escortBox) {
    escortBox.style.setProperty('--sam-es', escortScale.toFixed(3));
    escortBox.dataset.samLayout = layout;
    const minBottom = isUltraShortLand ? 66 : (isCompactLand ? 70 : (isLandscape ? 76 : 112));
    let computedBottom = minBottom;
    const camBar = document.getElementById('cam-bottom-bar');
    if (camBar && camBar.style.display !== 'none') {
      const camRect = camBar.getBoundingClientRect();
      if (camRect && camRect.height > 0 && camRect.top < vh) {
        const camOccupied = Math.ceil(vh - camRect.top);
        const gap = isUltraShortLand ? 8 : (isCompactLand ? 10 : 12);
        computedBottom = Math.max(computedBottom, camOccupied + gap);
      }
    }
    if (!isLandscape) {
      const joyEl = document.getElementById('joystick-zone');
      if (joyEl && joyEl.style.display !== 'none') {
        const joyRect = joyEl.getBoundingClientRect();
        if (joyRect && joyRect.height > 0 && joyRect.top < vh) {
          const joyOccupied = Math.ceil(vh - joyRect.top);
          computedBottom = Math.max(computedBottom, joyOccupied + 8);
        }
      }
    }
    const maxSafeBottom = Math.max(64, Math.floor(vh * 0.48));
    computedBottom = Math.min(computedBottom, maxSafeBottom);
    escortBox.style.setProperty('--sam-escort-bottom', `${computedBottom}px`);
  }
}
window.updateMiracleSamaritanUIScale = updateMiracleSamaritanUIScale;

if (!window.__miracleSamaritanScaleBound) {
  window.__miracleSamaritanScaleBound = true;
  const onSamViewportChange = () => {
    const t = document.getElementById('miracle-samaritan-ui');
    const e = document.getElementById('miracle-samaritan-escort-ui');
    if ((t && !t.classList.contains('hidden')) || (e && !e.classList.contains('hidden'))) {
      updateMiracleSamaritanUIScale();
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(updateMiracleSamaritanUIScale);
    }
  };
  window.addEventListener('resize', onSamViewportChange, { passive: true });
  window.addEventListener('orientationchange', onSamViewportChange, { passive: true });
  if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
    window.visualViewport.addEventListener('resize', onSamViewportChange, { passive: true });
  }
}

function syncMiracleSamaritanEscortUI(fe) {
  const root = document.getElementById('miracle-p1-minigame-root');
  const box = document.getElementById('miracle-samaritan-escort-ui');
  if (!box) return;
  const ss = fe && fe.samaritanState;
  const active = Boolean(fe && fe.type === 'samaritan_care' && ss && ss.phase === 'escort_to_inn');
  if (!active) {
    box.classList.add('hidden');
    return;
  }
  if (root) root.classList.remove('hidden');
  box.classList.remove('hidden');
  updateMiracleSamaritanUIScale();

  const meter = Math.min(100, Math.max(0, Math.round(ss.paceMeter || 0)));
  const badge = document.getElementById('miracle-sam-pace-badge');
  const pct = document.getElementById('miracle-sam-pace-pct');
  const bar = document.getElementById('miracle-sam-pace-bar');
  const hint = document.getElementById('miracle-sam-pace-hint');
  if (bar) bar.style.width = `${meter}%`;

  if ((ss.escortRestTimer || 0) > 0) {
    box.className = 'pointer-events-none fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 w-[88%] max-w-[360px] bg-slate-900/90 border-2 border-rose-400 rounded-2xl px-3.5 py-2.5 text-white shadow-xl backdrop-blur-sm flex flex-col gap-1.5';
    if (bar) bar.className = 'h-full rounded-full bg-rose-500 transition-all duration-75';
    if (badge) { badge.textContent = '😣 환자가 힘들어해요!'; badge.className = 'font-jua text-xs sm:text-sm text-rose-300 animate-pulse'; }
    if (pct) { pct.textContent = '숨 고르기'; pct.className = 'px-2 py-0.5 rounded-full bg-rose-500/35 border border-rose-300 text-rose-100 font-jua text-[11px]'; }
    if (hint) hint.textContent = '빠르게 걸으면 환자가 힘들어해요! 잠시 쉬고 천천히 걸어가요!';
  } else if (meter >= 65) {
    box.className = 'pointer-events-none fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 w-[88%] max-w-[360px] bg-slate-900/88 border-2 border-amber-300 rounded-2xl px-3.5 py-2.5 text-white shadow-xl backdrop-blur-sm flex flex-col gap-1.5';
    if (bar) bar.className = 'h-full rounded-full bg-amber-400 transition-all duration-75';
    if (badge) { badge.textContent = '💛 조금 빨라요!'; badge.className = 'font-jua text-xs sm:text-sm text-amber-300 animate-pulse'; }
    if (pct) { pct.textContent = '조심'; pct.className = 'px-2 py-0.5 rounded-full bg-amber-500/35 border border-amber-300 text-amber-100 font-jua text-[11px]'; }
    if (hint) hint.textContent = '조이스틱을 잠깐 놓으면 속도가 천천히 줄어들어요!';
  } else {
    box.className = 'pointer-events-none fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 w-[88%] max-w-[360px] bg-slate-900/88 border-2 border-emerald-300/85 rounded-2xl px-3.5 py-2.5 text-white shadow-xl backdrop-blur-sm flex flex-col gap-1.5';
    if (bar) bar.className = 'h-full rounded-full bg-emerald-400 transition-all duration-75';
    if (badge) { badge.textContent = '💚 편안한 부축 속도'; badge.className = 'font-jua text-xs sm:text-sm text-emerald-300'; }
    if (pct) { pct.textContent = '안정'; pct.className = 'px-2 py-0.5 rounded-full bg-emerald-500/30 border border-emerald-300/60 text-emerald-100 font-jua text-[11px]'; }
    if (hint) hint.textContent = '조이스틱을 밀었다 놓았다 하며 천천히 부축해 주세요!';
  }
}

function syncMiracleSamaritanUI(fe) {
  const root = document.getElementById('miracle-p1-minigame-root');
  const box = document.getElementById('miracle-samaritan-ui');
  if (!box) return;
  const ss = fe && fe.samaritanState;
  const active = Boolean(fe && fe.type === 'samaritan_care' && ss && ss.phase === 'treat_puzzle');
  if (!active) {
    box.classList.add('hidden');
    return;
  }
  if (root) root.classList.remove('hidden');
  box.classList.remove('hidden');
  updateMiracleSamaritanUIScale();

  const guideBlocked = isSamaritanGuideBlocking();
  if (guideBlocked && !ss._guideSyncRegistered && typeof window.runAfterMissionGuideBubble === 'function') {
    ss._guideSyncRegistered = true;
    window.runAfterMissionGuideBubble(() => {
      ss._guideSyncRegistered = false;
      syncMiracleSamaritanUI(fe);
    });
  }

  const stepEl = document.getElementById('miracle-sam-step');
  const hintEl = document.getElementById('miracle-sam-hint');
  if (stepEl) stepEl.textContent = `${Math.min(ss.stepIdx + 1, 3)} / 3단계`;
  const stepHints = [
    '1단계: 먼저 포도주로 상처의 먼지와 피를 깨끗이 닦아 주세요!',
    '2단계: 닦은 상처에 부드러운 감람유 기름을 발라 주세요!',
    '3단계: 마지막으로 깨끗한 붕대로 상처를 감싸 주세요!'
  ];
  const workingHints = {
    clean: '🫧 포도주와 깨끗한 천으로 상처를 조심스럽게 닦고 있어요...',
    oil: '🫒 황금빛 감람유 기름을 상처에 부드럽게 바르고 있어요...',
    bandage: '🩹 깨끗한 흰 붕대로 다친 곳을 정성껏 감싸고 있어요!'
  };
  if (hintEl) {
    if (guideBlocked) hintEl.textContent = '먼저 화면 가운데 안내창을 터치해 닫아 주세요!';
    else if (ss.animLock && ss.animKind) hintEl.textContent = workingHints[ss.animKind] || stepHints[ss.stepIdx];
    else hintEl.textContent = stepHints[ss.stepIdx] || '치료 완료! 곧 일으켜 부축합니다!';
  }

  for (let i = 0; i < 3; i++) {
    const chip = document.getElementById(`miracle-sam-chip-${i}`);
    if (!chip) continue;
    if (i < ss.stepIdx) {
      chip.className = 'px-2 py-1 rounded-lg bg-emerald-500/35 border border-emerald-300 text-emerald-200';
    } else if (i === ss.stepIdx) {
      chip.className = 'px-2 py-1 rounded-lg bg-amber-400/30 border border-amber-300 text-amber-200 animate-pulse';
    } else {
      chip.className = 'px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 text-slate-400';
    }
  }

  const choicesEl = document.getElementById('miracle-sam-choices');
  if (choicesEl && !ss._choicesRendered) {
    ss._choicesRendered = true;
    const opts = [
      { key: 'clean', label: '🫧 포도주로 상처 닦기' },
      { key: 'oil', label: '🫒 감람유 기름 바르기' },
      { key: 'bandage', label: '🩹 깨끗한 붕대 감기' }
    ];
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
    }
    choicesEl.innerHTML = opts.map((o, idx) => `
      <button type="button" data-sam-key="${o.key}"
              onclick="if (typeof window.selectMiracleSamaritanChoice === 'function') window.selectMiracleSamaritanChoice('${o.key}');"
              class="mc-btn w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border-2 border-amber-200/70 text-white font-jua text-sm transition">
        [${idx + 1}] ${o.label}
      </button>
    `).join('');
  }
  if (choicesEl) {
    const doneKeys = new Set(['clean', 'oil', 'bandage'].slice(0, ss.stepIdx));
    choicesEl.querySelectorAll('button').forEach(b => {
      const k = b.dataset.samKey;
      if (doneKeys.has(k)) {
        b.disabled = true;
        b.className = 'mc-btn w-full py-2.5 px-3 rounded-xl bg-emerald-500 border-2 border-white text-slate-950 font-jua text-sm';
      } else if (guideBlocked || ss.animLock) {
        b.disabled = true;
        b.className = 'mc-btn w-full py-2.5 px-3 rounded-xl bg-slate-800 border-2 border-slate-600 text-white/50 opacity-60 font-jua text-sm';
      } else {
        b.disabled = false;
        b.className = 'mc-btn w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border-2 border-amber-200/70 text-white font-jua text-sm transition';
      }
    });
  }
}

window.selectMiracleSamaritanChoice = function (stepKey) {
  if (isSamaritanGuideBlocking()) return;
  const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
  if (!fe || fe.type !== 'samaritan_care' || !fe.samaritanState) return;
  const ss = fe.samaritanState;
  if (ss.phase !== 'treat_puzzle' || ss.animLock) return;

  const expected = ['clean', 'oil', 'bandage'][ss.stepIdx];
  if (stepKey !== expected) {
    playSfx('wrong');
    const warnMsgs = {
      clean: '먼저 포도주로 상처를 깨끗이 닦은 다음 기름과 붕대를 사용해야 해요!',
      oil: '상처를 닦았으니 이제 부드러운 감람유 기름을 먼저 발라 주세요!',
      bandage: '기름까지 발랐으니 이제 마지막으로 깨끗한 붕대를 감아 주세요!'
    };
    showToast(`💡 ${warnMsgs[expected] || '순서를 다시 확인해 보세요!'}`);
    return;
  }

  ss.animLock = true;
  ss.animTimer = 0;
  ss.animKind = stepKey;
  ss.animDuration = 1.35;
  ss._stepBandageShown = false;
  ss._lastTreatParticleAt = 0;
  playSfx('rescue');
  const tp = ss.travelerPos;
  const pCol = stepKey === 'clean' ? '#38bdf8' : (stepKey === 'oil' ? '#fbbf24' : '#f8fafc');
  spawnMiracleP1BurstParticles(ss.tempParticles, tp.x, tp.y + 0.55, tp.z, pCol, 9, 2.0);
  syncMiracleSamaritanUI(fe);
};


// =========================================================================
// [삭개오 7단계 미션] 3D 돈주머니 · 컷신 자막/버튼/게이지 UI · 드래그 금화 뿌리기 컨트롤러
// =========================================================================
function createZacchaeusMoneyPouchMesh() {
  const grp = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: '#87522D', emissive: '#6D3F20', emissiveIntensity: 0.28, roughness: 0.80, flatShading: true });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#6D3F20', emissive: '#4d2a13', emissiveIntensity: 0.24, roughness: 0.84, flatShading: true });
  const cordMat = new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#a16207', emissiveIntensity: 0.35, roughness: 0.55, flatShading: true });
  const coinMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#ca8a04', emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.25, flatShading: true });

  const sackGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const sack = new THREE.Mesh(sackGeo, bagMat);
  sack.position.y = 0.34;
  sack.scale.set(1.12, 0.88, 1.08);
  sack.castShadow = true;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.22, 8), rimMat);
  neck.position.y = 0.68;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.065, 8), cordMat);
  cord.position.y = 0.67;
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.16, 8), bagMat);
  flare.position.y = 0.80;

  const coinHeap = new THREE.Group();
  coinHeap.position.y = 0.84;
  [
    [0, 0.03, 0], [-0.09, 0.01, 0.06], [0.09, 0.02, 0.05],
    [-0.07, 0.02, -0.07], [0.08, 0.01, -0.06], [0.02, 0.07, 0.01]
  ].forEach(([cx, cy, cz], idx) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.028, 8), coinMat);
    c.position.set(cx, cy, cz);
    c.rotation.set(0.25 * (idx % 2), idx * 0.8, 0.3 * ((idx % 3) - 1));
    coinHeap.add(c);
  });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.54, 0.74, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  grp.add(sack, neck, cord, flare, coinHeap, ring);
  grp.userData.coinHeap = coinHeap;
  grp.userData.ring = ring;
  return grp;
}

function syncMiracleZacchaeusOverlayUI(fe) {
  const ui = document.getElementById('miracle-zacchaeus-ui');
  const dragLayer = document.getElementById('miracle-zac-drag-layer');
  const pouchHud = document.getElementById('miracle-zac-pouch-hud');
  const speechBox = document.getElementById('miracle-zac-speech-box');
  const speakerEl = document.getElementById('miracle-zac-speaker');
  const textEl = document.getElementById('miracle-zac-speech-text');
  const descendBtn = document.getElementById('miracle-zac-descend-btn');
  const pctEl = document.getElementById('miracle-zac-gauge-pct');
  const barEl = document.getElementById('miracle-zac-gauge-bar');
  const lblEl = document.getElementById('miracle-zac-gauge-label');
  const hintEl = document.getElementById('miracle-zac-drag-hint');
  if (!ui) return;

  if (!fe || !fe.cutsceneActive || fe.cutsceneType !== 'zacchaeus_story') {
    ui.classList.add('hidden');
    if (dragLayer) dragLayer.classList.add('hidden');
    return;
  }
  ui.classList.remove('hidden');

  const ph = fe.cutscenePhase;
  const zd = fe.zacchaeusData || {};

  if (ph === 'jesus_calls') {
    if (speechBox) speechBox.classList.remove('hidden');
    if (speakerEl) speakerEl.textContent = '✨ 예수님';
    if (textEl) textEl.textContent = '"삭개오씨, 어서 내려오세요"';
    if (descendBtn) descendBtn.classList.add('hidden');
    if (pouchHud) pouchHud.classList.add('hidden');
    if (dragLayer) dragLayer.classList.add('hidden');
  } else if (ph === 'zacchaeus_ready_descend') {
    if (speechBox) speechBox.classList.add('hidden');
    if (descendBtn) descendBtn.classList.remove('hidden');
    if (pouchHud) pouchHud.classList.add('hidden');
    if (dragLayer) dragLayer.classList.add('hidden');
  } else if (ph === 'descending') {
    if (speechBox) speechBox.classList.add('hidden');
    if (descendBtn) descendBtn.classList.add('hidden');
    if (pouchHud) pouchHud.classList.add('hidden');
    if (dragLayer) dragLayer.classList.add('hidden');
  } else if (ph === 'zacchaeus_confess') {
    if (speechBox) speechBox.classList.remove('hidden');
    if (speakerEl) speakerEl.textContent = '🌳 삭개오';
    if (textEl) textEl.textContent = '"소유의 절반을 가난한 자들에게 주겠습니다."';
    if (descendBtn) descendBtn.classList.add('hidden');
    if (pouchHud) pouchHud.classList.add('hidden');
    if (dragLayer) dragLayer.classList.add('hidden');
  } else if (ph === 'coin_drag_minigame') {
    if (speechBox) speechBox.classList.add('hidden');
    if (descendBtn) descendBtn.classList.add('hidden');
    if (pouchHud) pouchHud.classList.remove('hidden');
    if (dragLayer) dragLayer.classList.remove('hidden');

    const gPct = Math.max(50, Math.min(100, zd.gaugePct !== undefined ? zd.gaugePct : 100));
    const remToss = Math.max(0, Math.round((gPct - 50) / 10));
    if (pctEl) pctEl.textContent = `${gPct}%`;
    if (barEl) barEl.style.width = `${gPct}%`;
    if (lblEl) lblEl.textContent = remToss > 0 ? `남은 나눔: ${remToss}회` : '🎉 소유의 절반(50%) 달성!';
    if (hintEl) {
      hintEl.textContent = remToss > 0
        ? '돈주머니를 눌러 군중 쪽으로 드래그해서 나누어 주세요!'
        : '✨ 가난한 이웃들과 기쁘게 나누었어요!';
    }
  } else if (ph === 'jesus_blessing') {
    if (speechBox) speechBox.classList.remove('hidden');
    if (speakerEl) speakerEl.textContent = '✨ 예수님';
    if (textEl) textEl.textContent = '"오늘 이 집은 구원 받았습니다. 오늘 당신의 집에서 머물겠어요"';
    if (descendBtn) descendBtn.classList.add('hidden');
    if (pouchHud) pouchHud.classList.add('hidden');
    if (dragLayer) dragLayer.classList.add('hidden');
  }
}

function getZacchaeusDragWorldPoint(clientX, clientY, planeY, zd) {
  const vw = Math.max(1, window.innerWidth || 1280);
  const vh = Math.max(1, window.innerHeight || 720);
  if (typeof camera !== 'undefined' && camera && typeof THREE.Raycaster === 'function') {
    const ndc = new THREE.Vector2((clientX / vw) * 2 - 1, -(clientY / vh) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, camera);
    if (rc.ray.direction.y < -0.05) {
      const t = (planeY - rc.ray.origin.y) / rc.ray.direction.y;
      if (t > 0 && t < 90) {
        return new THREE.Vector3(
          rc.ray.origin.x + rc.ray.direction.x * t,
          planeY,
          rc.ray.origin.z + rc.ray.direction.z * t
        );
      }
    }
  }
  const start = zd.dragStart || { x: vw * 0.5, y: vh * 0.5 };
  const sdx = clientX - start.x;
  const sdy = clientY - start.y;
  const slen = Math.hypot(sdx, sdy) || 1;
  const fwd = new THREE.Vector3();
  if (camera && typeof camera.getWorldDirection === 'function') camera.getWorldDirection(fwd);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
  fwd.normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const center = zd.confessPos || new THREE.Vector3();
  return center.clone()
    .addScaledVector(right, (sdx / slen) * 3.8)
    .addScaledVector(fwd, (-sdy / slen) * 3.8);
}

function launchZacchaeusGoldCoinToss(fe, aimWorldPt) {
  const zd = fe.zacchaeusData;
  if (!zd || zd.reachedHalf) return;

  const center = zd.confessPos || zd.zacGroup.position;
  const dxAim = aimWorldPt.x - center.x;
  const dzAim = aimWorldPt.z - center.z;
  const aimAng = Math.atan2(dxAim, dzAim);

  const list = Array.isArray(zd.crowdMembers) ? zd.crowdMembers.slice() : [];
  list.sort((a, b) => {
    const da = Math.hypot(a.mesh.position.x - aimWorldPt.x, a.mesh.position.z - aimWorldPt.z);
    const db = Math.hypot(b.mesh.position.x - aimWorldPt.x, b.mesh.position.z - aimWorldPt.z);
    return da - db;
  });
  const chosenTargets = list.slice(0, 3);

  const origin = zd.pouchPos ? zd.pouchPos.clone() : center.clone();
  origin.y += 0.82;

  const flyingCoinMat = new THREE.MeshPhongMaterial({
    color: '#fde047',
    emissive: '#ca8a04',
    emissiveIntensity: 0.45,
    flatShading: true,
    shininess: 0,
    specular: 0x000000
  });
  for (let i = 0; i < 7; i++) {
    const cMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.034, 8), flyingCoinMat);
    cMesh.position.set(origin.x, origin.y, origin.z);
    worldGroup.add(cMesh);

    let destPt;
    let targetMember = null;
    if (chosenTargets.length > 0 && i < 6) {
      targetMember = chosenTargets[i % chosenTargets.length];
      destPt = new THREE.Vector3(
        targetMember.mesh.position.x + (Math.random() - 0.5) * 0.55,
        targetMember.mesh.position.y + 0.95,
        targetMember.mesh.position.z + (Math.random() - 0.5) * 0.55
      );
    } else {
      const spAng = aimAng + (Math.random() - 0.5) * 0.55;
      const rad = 2.8 + Math.random() * 1.4;
      const tx = center.x + Math.sin(spAng) * rad;
      const tz = center.z + Math.cos(spAng) * rad;
      destPt = new THREE.Vector3(tx, getMiracleOpenWorldGroundHeight(tx, tz) + 0.75, tz);
    }

    zd.flyingCoins.push({
      mesh: cMesh,
      startPos: origin.clone(),
      endPos: destPt,
      targetMember,
      elapsed: -i * 0.035,
      duration: 0.56 + (i % 3) * 0.08,
      arcHeight: 1.55 + Math.random() * 0.75,
      done: false
    });
  }

  zd.throwTargetYaw = aimAng;
  zd.throwAnimTimer = 0.58;
  zd.tossCount = (zd.tossCount || 0) + 1;
  zd.gaugePct = Math.max(50, (zd.gaugePct || 100) - 10);

  if (zd.pouchMesh) {
    const s = THREE.MathUtils.lerp(0.76, 1.08, (zd.gaugePct - 50) / 50);
    zd.pouchMesh.scale.set(s * 1.12, s * 0.85, s * 1.12);
  }
  if (zd.gaugePct <= 50) {
    zd.reachedHalf = true;
    zd.finishDelay = 0.95;
  }

  playSfx('clock');
  syncMiracleZacchaeusOverlayUI(fe);
  syncMiracleMissionStatusPanel();
}

function bindMiracleZacchaeusDragEvents() {
  if (window.__miracleZacDragEventsBound) return;
  window.__miracleZacDragEventsBound = true;

  const layer = document.getElementById('miracle-zac-drag-layer');
  if (!layer) return;

  const clearVisual = () => {
    const svg = document.getElementById('miracle-zac-drag-svg');
    const coinEl = document.getElementById('miracle-zac-drag-coin');
    if (svg) svg.innerHTML = '';
    if (coinEl) coinEl.classList.add('hidden');
  };

  const renderVisual = (startPt, currPt) => {
    const svg = document.getElementById('miracle-zac-drag-svg');
    const coinEl = document.getElementById('miracle-zac-drag-coin');
    const vw = Math.max(1, window.innerWidth || 1280);
    const vh = Math.max(1, window.innerHeight || 720);
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      const midX = (startPt.x + currPt.x) * 0.5;
      const arcLift = Math.min(95, Math.hypot(currPt.x - startPt.x, currPt.y - startPt.y) * 0.28 + 24);
      const midY = (startPt.y + currPt.y) * 0.5 - arcLift;
      svg.innerHTML = `
        <path d="M ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${currPt.x.toFixed(1)} ${currPt.y.toFixed(1)}"
              stroke="#facc15" stroke-width="5" stroke-dasharray="10 7" fill="none" stroke-linecap="round" opacity="0.92"/>
        <circle cx="${currPt.x.toFixed(1)}" cy="${currPt.y.toFixed(1)}" r="20"
                stroke="#fef08a" stroke-width="3" fill="rgba(250,204,21,0.24)"/>
      `;
    }
    if (coinEl) {
      coinEl.style.left = `${currPt.x}px`;
      coinEl.style.top = `${currPt.y}px`;
      coinEl.classList.remove('hidden');
    }
  };

  layer.addEventListener('pointerdown', (e) => {
    if (typeof window.consumeMissionGuideBubbleIfBlocking === 'function' && window.consumeMissionGuideBubbleIfBlocking(260)) return;
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || !fe.cutsceneActive || fe.cutsceneType !== 'zacchaeus_story' || fe.cutscenePhase !== 'coin_drag_minigame') return;
    const zd = fe.zacchaeusData;
    if (!zd || zd.reachedHalf || zd.dragging) return;

    const pScreen = zd.pouchScreenPos || { x: window.innerWidth * 0.5, y: window.innerHeight * 0.55 };
    const dist = Math.hypot(e.clientX - pScreen.x, e.clientY - pScreen.y);
    if (dist > 155) {
      const anc = document.getElementById('miracle-zac-pouch-anchor');
      if (anc) {
        anc.style.transform = 'translate(-50%, -50%) scale(1.16)';
        setTimeout(() => { if (anc) anc.style.transform = 'translate(-50%, -50%) scale(1)'; }, 180);
      }
      return;
    }

    e.preventDefault();
    zd.dragging = true;
    zd.dragPointerId = e.pointerId;
    zd.dragStart = { x: pScreen.x, y: pScreen.y };
    zd.dragCurr = { x: e.clientX, y: e.clientY };
    try { layer.setPointerCapture(e.pointerId); } catch (err) {}
    renderVisual(zd.dragStart, zd.dragCurr);
  });

  window.addEventListener('pointermove', (e) => {
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || fe.cutsceneType !== 'zacchaeus_story' || !fe.zacchaeusData) return;
    const zd = fe.zacchaeusData;
    if (!zd.dragging || e.pointerId !== zd.dragPointerId) return;
    e.preventDefault();
    zd.dragCurr = { x: e.clientX, y: e.clientY };
    renderVisual(zd.dragStart, zd.dragCurr);
  }, { passive: false });

  const endDrag = (e) => {
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || fe.cutsceneType !== 'zacchaeus_story' || !fe.zacchaeusData) return;
    const zd = fe.zacchaeusData;
    if (!zd.dragging || e.pointerId !== zd.dragPointerId) return;
    zd.dragging = false;
    zd.dragPointerId = null;
    clearVisual();

    if (fe.cutscenePhase === 'coin_drag_minigame' && !zd.reachedHalf) {
      const dx = e.clientX - zd.dragStart.x;
      const dy = e.clientY - zd.dragStart.y;
      if (Math.hypot(dx, dy) >= 34) {
        const planeY = ((zd.confessPos ? zd.confessPos.y : 0) + 0.65);
        const aimPt = getZacchaeusDragWorldPoint(e.clientX, e.clientY, planeY, zd);
        launchZacchaeusGoldCoinToss(fe, aimPt);
      }
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (e) => {
    if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe || !fe.cutsceneActive || fe.cutsceneType !== 'zacchaeus_story') return;
    if (fe.cutscenePhase === 'zacchaeus_ready_descend' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      if (typeof window.triggerMiracleZacchaeusDescend === 'function') window.triggerMiracleZacchaeusDescend();
    }
  });
}

window.triggerMiracleZacchaeusDescend = function () {
  if (!miracleActiveFieldEvent || miracleActiveFieldEvent.cutsceneType !== 'zacchaeus_story') return;
  if (miracleActiveFieldEvent.cutscenePhase !== 'zacchaeus_ready_descend') return;
  miracleActiveFieldEvent.cutscenePhase = 'descending';
  miracleActiveFieldEvent.cutsceneTimer = 0;
  const zd = miracleActiveFieldEvent.zacchaeusData;
  if (zd) {
    const jPos = zd.jesusPos;
    const pPos = zd.perchPos;
    const tx = pPos.x - jPos.x;
    const tz = pPos.z - jPos.z;
    const len = Math.hypot(tx, tz) || 1;
    const cx = jPos.x + (tx / len) * 1.95;
    const cz = jPos.z + (tz / len) * 1.95;
    zd.confessPos = new THREE.Vector3(cx, getMiracleOpenWorldGroundHeight(cx, cz), cz);
    const cd = zd.perchTree && zd.perchTree.climbDownWorldPos
      ? zd.perchTree.climbDownWorldPos.clone()
      : new THREE.Vector3((pPos.x + cx) * 0.5, getMiracleOpenWorldGroundHeight((pPos.x + cx) * 0.5, (pPos.z + cz) * 0.5), (pPos.z + cz) * 0.5);
    cd.y = getMiracleOpenWorldGroundHeight(cd.x, cd.z);
    zd.climbDownPos = cd;
  }
  playSfx('jump');
  syncMiracleZacchaeusOverlayUI(miracleActiveFieldEvent);
  syncMiracleMissionStatusPanel();
};

function setFlatYawToward(obj, targetX, targetZ) {
  if (!obj || !obj.position) return 0;
  const yaw = Math.atan2(targetX - obj.position.x, targetZ - obj.position.z);
  obj.rotation.set(0, yaw, 0);
  return yaw;
}

function startZacchaeusStoryCutscene(fe) {
  if (!fe || fe.cutsceneActive) return;
  const zd = fe.zacchaeusData;
  if (!zd) {
    finishMiracleFieldEvent(fe.spot);
    return;
  }
  ensureMiracleCustomUI();
  bindMiracleZacchaeusDragEvents();
  if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();

  const joyEl = document.getElementById('joystick-zone');
  const camBar = document.getElementById('cam-bottom-bar');
  const actEl = document.getElementById('action-zone');
  zd._savedHud = {
    joy: (joyEl && joyEl.style.display && joyEl.style.display !== 'none') ? joyEl.style.display : 'block',
    camBar: (camBar && camBar.style.display && camBar.style.display !== 'none') ? camBar.style.display : 'flex',
    act: (actEl && actEl.style.display && actEl.style.display !== 'none') ? actEl.style.display : 'flex'
  };
  if (joyEl) joyEl.style.display = 'none';
  if (camBar) camBar.style.display = 'none';
  if (actEl) actEl.style.display = 'none';
  zd._cutsceneEntered = true;

  if (typeof joyX !== 'undefined') joyX = 0;
  if (typeof joyY !== 'undefined') joyY = 0;
  if (typeof currentMoveSpeed !== 'undefined') currentMoveSpeed = 0;
  if (typeof keys !== 'undefined' && keys) Object.keys(keys).forEach(k => { keys[k] = false; });

  const midX = (zd.jesusPos.x + zd.perchPos.x) * 0.5;
  const midZ = (zd.jesusPos.z + zd.perchPos.z) * 0.5;
  if (typeof playerPos !== 'undefined' && playerPos) {
    const dirX = zd.perchPos.x - zd.jesusPos.x;
    const dirZ = zd.perchPos.z - zd.jesusPos.z;
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const sSign = zd.stageSideSign || 1;
    const bgSideX = -(dirZ / dLen) * sSign;
    const bgSideZ = (dirX / dLen) * sSign;
    const isCutsceneStandSafe = (cx, cz) => {
      if (Math.hypot(cx - zd.jesusPos.x, cz - zd.jesusPos.z) < 1.5) return false;
      if (zd.treePos && Math.hypot(cx - zd.treePos.x, cz - zd.treePos.z) < 2.0) return false;
      const gy = getMiracleOpenWorldGroundHeight(cx, cz);
      if (gy < -0.25) return false;
      if (typeof isSpawnSpotClear === 'function' && !isSpawnSpotClear(cx, cz, 0.75)) return false;
      if (typeof canMoveTo === 'function' && !canMoveTo(cx, cz, gy, true)) return false;
      return true;
    };
    let pxNew = zd.jesusPos.x - (dirX / dLen) * 2.4 + bgSideX * 2.8;
    let pzNew = zd.jesusPos.z - (dirZ / dLen) * 2.4 + bgSideZ * 2.8;
    if (!isCutsceneStandSafe(pxNew, pzNew)) {
      let picked = null;
      const baseAng = Math.atan2(pzNew - zd.jesusPos.z, pxNew - zd.jesusPos.x);
      for (const rad of [3.2, 4.2, 2.5, 5.2]) {
        for (let ai = 0; ai < 12 && !picked; ai++) {
          const offsetAng = ((ai % 2 === 0 ? 1 : -1) * Math.ceil(ai / 2) * Math.PI) / 6;
          const ang = baseAng + offsetAng;
          const cx = zd.jesusPos.x + Math.cos(ang) * rad;
          const cz = zd.jesusPos.z + Math.sin(ang) * rad;
          if (isCutsceneStandSafe(cx, cz)) picked = { x: cx, z: cz };
        }
        if (picked) break;
      }
      if (!picked && typeof findSafeOpenWorldOutdoorPoint === 'function') {
        const alt1 = findSafeOpenWorldOutdoorPoint(pxNew, pzNew, 1.0);
        if (alt1 && isCutsceneStandSafe(alt1.x, alt1.z)) picked = alt1;
        if (!picked) {
          const alt2 = findSafeOpenWorldOutdoorPoint(zd.jesusPos.x, zd.jesusPos.z, 1.2);
          if (alt2 && isCutsceneStandSafe(alt2.x, alt2.z)) picked = alt2;
        }
      }
      if (picked) {
        pxNew = picked.x;
        pzNew = picked.z;
      }
    }
    playerPos.set(pxNew, getMiracleOpenWorldGroundHeight(pxNew, pzNew), pzNew);
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      const lookYaw = setFlatYawToward(playerGroup, midX, midZ);
      if (typeof playerFacing !== 'undefined') playerFacing = lookYaw;
    }
  }

  if (fe.targetZone && fe.targetZone.label) fe.targetZone.label.style.opacity = '0';

  fe.cutsceneActive = true;
  fe.cutsceneCameraActive = true;
  fe.cutsceneType = 'zacchaeus_story';
  fe.cutscenePhase = 'jesus_calls';
  fe.cutsceneTimer = 0;
  zd._callsVoiceDone = false;
  zd._callsVoiceEndedAt = -1;

  playSfx('switch');
  const onCallsEnd = () => {
    if (fe.cutscenePhase === 'jesus_calls') {
      zd._callsVoiceDone = true;
      zd._callsVoiceEndedAt = fe.cutsceneTimer;
    }
  };
  if (typeof window.playEp4Voice === 'function') {
    window.playEp4Voice('ev_zacchaeus_cut01', '삭개오씨, 어서 내려오세요', { onEnd: onCallsEnd });
  } else if (typeof speakText === 'function') {
    speakText('삭개오씨, 어서 내려오세요', { onEnd: onCallsEnd });
  } else {
    onCallsEnd();
  }
  syncMiracleZacchaeusOverlayUI(fe);
  syncMiracleMissionStatusPanel();
}

function keepZacchaeusCameraLineClear(camPos, targetPos, zd, dt, snapInstant = false) {
  if (!camPos || !targetPos || !zd) return;
  const dx = targetPos.x - camPos.x;
  const dz = targetPos.z - camPos.z;
  const abLenSq = dx * dx + dz * dz;
  if (abLenSq < 0.04) return;

  const jPos = zd.jesusPos;
  const pPos = zd.perchPos;
  const fx = pPos.x - jPos.x;
  const fz = pPos.z - jPos.z;
  const fLen = Math.hypot(fx, fz) || 1;
  const sSign = zd.stageSideSign || 1;
  const escX = (-(fz / fLen) * sSign) * 0.85 - (fx / fLen) * 0.52;
  const escZ = ((fx / fLen) * sSign) * 0.85 - (fz / fLen) * 0.52;
  const escLen = Math.hypot(escX, escZ) || 1;
  const ex = escX / escLen;
  const ez = escZ / escLen;

  const stepAlpha = snapInstant ? 1.0 : Math.min(1, (dt || 0.016) * 11.0);
  const crowd = Array.isArray(zd.crowdMembers) ? zd.crowdMembers : [];

  crowd.forEach(cm => {
    if (!cm || !cm.mesh) return;
    const m = cm.mesh;
    const px = m.position.x;
    const pz = m.position.z;
    const dCam = Math.hypot(px - camPos.x, pz - camPos.z);
    const t = ((px - camPos.x) * dx + (pz - camPos.z) * dz) / abLenSq;
    const cx = camPos.x + t * dx;
    const cz = camPos.z + t * dz;
    const perpDist = Math.hypot(px - cx, pz - cz);

    if ((t > -0.15 && t < 1.08 && perpDist < 1.48) || dCam < 1.95) {
      let nx = cx + ex * 2.25;
      let nz = cz + ez * 2.25;
      if (Math.hypot(nx - targetPos.x, nz - targetPos.z) < 2.15) {
        nx = targetPos.x + ex * 2.75;
        nz = targetPos.z + ez * 2.75;
      }
      m.position.x = THREE.MathUtils.lerp(px, nx, stepAlpha);
      m.position.z = THREE.MathUtils.lerp(pz, nz, stepAlpha);
      m.position.y = getMiracleOpenWorldGroundHeight(m.position.x, m.position.z);
    }
  });
}

function syncMiracleMissionStatusPanel() {
  if (typeof window.updateMiracleMissionStatusUI !== 'function') return;
  if (!miracleActiveFieldEvent) {
    if (typeof window.hideMiracleMissionStatusUI === 'function') window.hideMiracleMissionStatusUI();
    return;
  }
  const fe = miracleActiveFieldEvent;
  const ev = fe.spot;
  const shortTitle = (ev.title || '미션 진행중').replace(/^[^\s]+\s*/, '');

  if (fe.type === 'collect_deliver') {
    const foundTotal = fe.collected + fe.carrying;
    const remaining = Math.max(0, fe.required - foundTotal);
    const goalText = (remaining === 0 && fe.carrying > 0)
      ? (ev.deliverToUpperRoom
        ? '외벽 계단으로 올라가 2층 다락방 안에 수건을 두세요!'
        : (ev.deliverToInnBed
          ? '여관 안으로 들어가 병상 옆 다친 이웃에게 전달하세요!'
          : (ev.multiRandomLaySpots
            ? '예루살렘 성문 앞 표시된 자리에 종려가지를 까세요!'
            : `${ev.targetLabel || '목표 지점'}에 모두 가져다주세요!`)))
      : (ev.allowRooftopSpawn
        ? `마을·건물 2층 옥상 곳곳에서 ${ev.itemLabel || '물품'}을(를) 찾으세요! (한꺼번에 모아가기 가능!)`
        : `마을·야외 곳곳에서 ${ev.itemLabel || '물품'}을(를) 찾으세요! (한꺼번에 모아가기 가능!)`);
    window.updateMiracleMissionStatusUI({
      title: `✨ ${shortTitle}`,
      goal: goalText,
      progressText: `찾음 ${foundTotal}/${fe.required} · 완료 ${fe.collected}/${fe.required}`,
      extraText: (remaining === 0 && fe.carrying > 0)
        ? `🎒 ${fe.carrying}개 모두 모음! 전달 지점으로!`
        : (fe.carrying > 0 ? `🎒 ${fe.carrying}개 소지 중 · 남은 ${remaining}개 마저 찾기` : `🔍 남은 개수 ${remaining}개`)
    });
  } else if (fe.type === 'sower_farm' && fe.sowerState) {
    const sf = fe.sowerState;
    let goal = '';
    let progressText = '';
    let extraText = '';
    if (sf.phase === 'find_field') {
      const fd = Math.round(Math.hypot(playerPos.x - sf.fx, playerPos.z - sf.fz));
      goal = `⛰️ ${sf.areaName} 근처의 밭 구역을 찾아가세요!`;
      progressText = '1단계: 산 근처 밭 찾기';
      extraText = `거리 ${fd}m`;
    } else if (sf.phase === 'collect_seeds') {
      goal = `🧺 주변과 건물 2층 옥상에서 씨앗 바구니 ${sf.seedTotal}개를 모으세요!`;
      progressText = `2단계: 씨앗 바구니 ${sf.seedsCollected}/${sf.seedTotal}`;
      extraText = `🔍 남은 바구니 ${Math.max(0, sf.seedTotal - sf.seedsCollected)}개`;
    } else if (sf.phase === 'clear_rocks') {
      goal = '🪨 밭으로 돌아가 돌멩이를 가까이 걸어가 모두 치우세요!';
      progressText = `3단계: 돌 제거 ${sf.rocksCleared}/${sf.rocks.length}`;
      extraText = '밭 안의 바위를 치우는 중';
    } else if (sf.phase === 'clear_thorns') {
      goal = '🌿 밭 안의 가시덤불과 잡초를 모두 뽑아 제거하세요!';
      progressText = `4단계: 가시·잡초 ${sf.thornsCleared}/${sf.thorns.length}`;
      extraText = '거친 가시덤불을 제거 중';
    } else if (sf.phase === 'level_soil') {
      goal = '🪴 울퉁불퉁한 흙덩이를 밟아 부드러운 좋은 땅으로 고르세요!';
      progressText = `5단계: 땅 고르기 ${sf.moundsLeveled}/${sf.mounds.length}`;
      extraText = '부드러운 옥토 이랑 만드는 중';
    } else if (sf.phase === 'ready_to_sow') {
      goal = '🌱 좋은 땅이 완성되었어요! 아래 [씨앗 뿌리기] 버튼을 누르세요!';
      progressText = '6단계: 씨앗 뿌리기 준비 완료!';
      extraText = '👇 하단 초록 버튼을 클릭!';
    } else {
      goal = '🌱✨ 좋은 땅에 말씀의 씨앗을 뿌리고 있어요!';
      progressText = '파종 중...';
      extraText = '🌾 곧 곡식이 자라납니다!';
    }
    window.updateMiracleMissionStatusUI({
      title: `🌱 ${shortTitle}`,
      goal,
      progressText,
      extraText
    });
  } else if (fe.type === 'mustard_grow' && fe.mustardState) {
    const ms = fe.mustardState;
    let goal = '';
    let progressText = '';
    let extraText = '';
    if (ms.phase === 'find_seed') {
      const sd = ms.seedObj ? Math.round(Math.hypot(playerPos.x - ms.seedObj.pos.x, playerPos.z - ms.seedObj.pos.z)) : 0;
      goal = '🔍 반짝이는 황금 빛 표시를 따라 아주 작은 겨자씨 한 알을 주우세요!';
      progressText = '1단계: 아주 작은 겨자씨 찾기';
      extraText = `거리 ${sd}m`;
    } else if (ms.phase === 'plant_seed') {
      const pd = Math.round(Math.hypot(playerPos.x - ms.fx, playerPos.z - ms.fz));
      goal = '🌱 주운 겨자씨를 돌 테두리 흙밭에 가까이 가서 심으세요!';
      progressText = '2단계: 흙밭에 겨자씨 심기';
      extraText = `거리 ${pd}m`;
    } else if (ms.phase === 'find_water') {
      const wd = ms.waterObj ? Math.round(Math.hypot(playerPos.x - ms.waterObj.pos.x, playerPos.z - ms.waterObj.pos.z)) : 0;
      goal = '💧 심은 겨자씨에 부어줄 맑은 물 항아리를 찾으세요!';
      progressText = '3단계: 맑은 물 찾기';
      extraText = `거리 ${wd}m`;
    } else if (ms.phase === 'pour_water') {
      const pd = Math.round(Math.hypot(playerPos.x - ms.fx, playerPos.z - ms.fz));
      goal = '💧 맑은 물 항아리를 들고 흙밭으로 돌아가 물을 부어 주세요!';
      progressText = '4단계: 겨자씨에 물 붓기';
      extraText = `🎒 물 항아리 들고 있음 · 거리 ${pd}m`;
    } else {
      goal = '💧✨ 심은 겨자씨에 맑은 물을 듬뿍 붓고 있어요!';
      progressText = '물 주는 중...';
      extraText = '🌼 5분 동안 풍성한 관목으로 자라납니다!';
    }
    window.updateMiracleMissionStatusUI({
      title: `🌼 ${shortTitle}`,
      goal,
      progressText,
      extraText
    });
  } else if (fe.type === 'escort_guide') {
    const td = fe.targetZone ? Math.round(Math.hypot(playerPos.x - fe.targetZone.pos.x, playerPos.z - fe.targetZone.pos.z)) : 0;
    const rw = fe.roofWorkState;
    let goalMsg = ev.randomTreeGoal
      ? '멀리 있는 나무 아래 계신 예수님께 아이들을 인도하세요!'
      : `${ev.goalLabel}까지 동행하세요!`;
    let progMsg = `남은 거리 ${td}m`;
    let extMsg = fe.cutsceneActive ? '🎬 컷신 진행 중...' : '👣 일행과 동행 중';
    let warnFlag = false;
    if (ev.id === 'ev_paralytic') {
      if (fe.cutsceneActive) {
        goalMsg = '뚫린 지붕으로 내려진 중풍병자와 예수님 이야기를 감상하세요!';
        progMsg = '🎬 컷신 진행 중';
        extMsg = '✨ 치유와 기적';
      } else if (rw && rw.active) {
        const doneCnt = Array.isArray(rw.spots) ? rw.spots.filter(s => s && s.done).length : 0;
        goalMsg = '옥상에서 친구들과 함께 망치질해 지붕을 뜯으세요!';
        progMsg = `지붕 뜯기 ${doneCnt} / 2`;
        extMsg = '🔨 빛나는 지점에서 망치질 버튼 터치';
      } else {
        goalMsg = '두 친구와 들것을 메고 오른쪽 외벽 계단으로 지붕 위에 올라가세요!';
      }
    } else if (ev.id === 'ev_children') {
      if (fe.cutsceneActive) {
        goalMsg = '예수님께서 아이들의 머리를 다정하게 쓰다듬으며 축복해 주십니다!';
        progMsg = '🎬 축복 컷신 중';
        extMsg = '✨ 잠시 후 예수님의 말씀이 이어져요';
      } else {
        const cs = fe.childrenState;
        const discCnt = (cs && Array.isArray(cs.blockers)) ? cs.blockers.length : 12;
        const kbActive = Boolean(cs && cs.knockback && cs.knockback.active);
        goalMsg = '예수님 주위를 도는 제자들을 피해 틈새로 아이들을 인도하세요!';
        progMsg = `예수님까지 ${td}m (제자 ${discCnt}명)`;
        extMsg = kbActive
          ? '✋ 제자에게 막혀 예수님에게서 멀어졌어요!'
          : (td < 16 ? '👀 제자 사이 빈틈을 노려 들어가세요!' : '👣 아이들과 나무 아래 예수님께 이동');
        warnFlag = kbActive;
      }
    }
    window.updateMiracleMissionStatusUI({
      title: `👣 ${shortTitle}`,
      goal: goalMsg,
      progressText: progMsg,
      extraText: extMsg,
      warn: warnFlag
    });
  } else if (fe.type === 'follow_messenger') {
    const maxD = ev.maxFollowDist || 15.0;
    const curD = fe.messenger ? Math.hypot(playerPos.x - fe.messenger.mesh.position.x, playerPos.z - fe.messenger.mesh.position.z) : 0;
    const ratio = Math.max(0, 1 - curD / maxD);
    window.updateMiracleMissionStatusUI({
      title: `⛲ ${shortTitle}`,
      goal: '수가성 여인이 주민 3명에게 소식을 전할 때 가까이 따라가세요!',
      progressText: `전달 ${fe.deliveredCount || 0} / ${fe.required}명`,
      extraText: curD > maxD * 0.7 ? `⚠️ 멀어지면 실패! (${curD.toFixed(1)}m)` : `거리 ${curD.toFixed(1)}m / ${maxD}m`,
      ratio,
      warn: curD > maxD * 0.7
    });
  } else if (fe.type === 'chase_sheep') {
    const sd = fe.sheepState ? Math.round(Math.hypot(playerPos.x - fe.sheepState.mesh.position.x, playerPos.z - fe.sheepState.mesh.position.z)) : 0;
    const isBurst = Boolean(fe.sheepState && fe.sheepState.burstTimer > 0);
    window.updateMiracleMissionStatusUI({
      title: `🐑 ${shortTitle}`,
      goal: '언덕 아래 광야의 잃어버린 어린양을 쫓아가 붙잡으세요!',
      progressText: `양까지 거리 ${sd}m`,
      extraText: isBurst ? '⚡ 놀라서 빠르게 도망치는 중!' : '🔍 가까이 접근해 보세요',
      warn: isBurst
    });
  } else if (fe.type === 'find_observe') {
    let goal = '';
    let progressText = fe.cutsceneActive ? '🎬 컷신 감상 중' : '탐색 중 (0/1)';
    let extraText = '';
    if (ev.zacchaeusGrove) {
      const zd = fe.zacchaeusData;
      if (fe.cutsceneActive && fe.cutsceneType === 'zacchaeus_story') {
        if (fe.cutscenePhase === 'jesus_calls') {
          goal = '예수님께서 나무 위 삭개오를 부르고 계세요!';
          progressText = '2단계: 예수님의 부르심';
          extraText = '✨ 컷신 진행 중';
        } else if (fe.cutscenePhase === 'zacchaeus_ready_descend') {
          goal = '화면 아래 [내려오기] 버튼을 눌러 삭개오가 내려오게 하세요!';
          progressText = '2단계: 내려오기 대기';
          extraText = '⬇️ 버튼을 누르세요!';
        } else if (fe.cutscenePhase === 'descending') {
          goal = '삭개오가 기뻐하며 나무에서 내려오고 있어요!';
          progressText = '3단계: 내려오는 중';
          extraText = '🏃 예수님 앞으로 이동';
        } else if (fe.cutscenePhase === 'zacchaeus_confess') {
          goal = '삭개오가 예수님께 회개의 고백을 드리고 있어요!';
          progressText = '3단계: 회개 고백';
          extraText = '🙏 진심 어린 고백';
        } else if (fe.cutscenePhase === 'coin_drag_minigame') {
          const gPct = zd ? zd.gaugePct : 100;
          goal = '돈주머니에서 돈을 드래그해 군중에게 나누어 주세요!';
          progressText = `돈주머니 ${gPct}% (목표 50%)`;
          extraText = '💰 주머니 → 군중 드래그!';
        } else {
          goal = '예수님께서 오늘의 구원을 선포하고 계세요!';
          progressText = '6단계: 구원 선포';
          extraText = '✨ 잠시 후 퀴즈!';
        }
      } else {
        goal = '여리고 나무 숲 속 여러 나무 중 삭개오가 올라간 나무를 찾으세요!';
        extraText = '🌳 나무 위를 잘 살펴보세요!';
      }
    } else if (ev.alleyRandomAura) {
      goal = '마을 건물 사이에 있는 감사한 사마리아인을 찾으세요!';
    } else if (ev.thomasCutscene) {
      goal = '마을 어딘가에 나타나신 부활의 예수님을 찾아 손의 못자국을 확인하세요!';
    } else if (ev.widowCutscene) {
      goal = '성전 헌금함 앞 가난한 과부에게 다가가 관찰하세요!';
    } else {
      goal = `${ev.findTargetLabel}을(를) 찾으세요!`;
    }
    window.updateMiracleMissionStatusUI({
      title: `🔍 ${shortTitle}`,
      goal,
      progressText,
      extraText
    });
  } else if (fe.type === 'breakfast_fish_cook' && fe.breakfastState) {
    const bs = fe.breakfastState;
    const isCook = (bs.phase === 'cook_ready' || bs.phase === 'roasting' || bs.phase === 'eating');
    window.updateMiracleMissionStatusUI({
      title: `🎣 ${shortTitle}`,
      goal: isCook
        ? '예수님과 모닥불 옆에서 물고기가 타지 않게 노릇노릇 구워 드세요!'
        : `바닷가에서 장대 낚시줄을 멀리 던져 물고기 ${bs.reqFish}마리를 잡으세요!`,
      progressText: isCook ? (bs.phase === 'eating' ? '🍽️ 식사 중!' : '🔥 생선 굽기 단계') : `물고기 ${bs.caughtCount} / ${bs.reqFish}마리`,
      extraText: bs.phase === 'roasting' ? `굽기 ${bs.roastElapsed.toFixed(1)}초 / ${bs.roastBurnTime}초` : (bs.phase === 'bite_timing' ? '⚡ 입질! 지금 당기기!' : '🌊 멀리 던질수록 잘 잡혀요!'),
      warn: bs.phase === 'roasting' && bs.roastElapsed >= bs.roastBurnTime - 1.5
    });
  } else if (fe.type === 'builder_storm' && fe.builderState) {
    const bs = fe.builderState;
    let goal = '';
    let progressText = '';
    let extraText = '';
    if (bs.phase === 'gather_near') {
      goal = '해변과 언덕 주변의 건축 자재(주춧돌·목재) 4개를 모으세요!';
      progressText = `자재 ${bs.collected} / ${bs.required}`;
      extraText = '🪵 가까운 해변과 언덕을 둘러보세요';
    } else if (bs.phase === 'goto_sand') {
      goal = '먼저 바닷가 [모래 터]로 이동해 집을 지어 보세요!';
      progressText = '1단계 부지: 바닷가 모래 터';
      extraText = '🏖️ 모래사장으로 이동하세요!';
    } else if (bs.phase === 'build_sand') {
      const cfg = MIRACLE_BUILDER_STAGE_CONFIGS[Math.min(3, bs.buildStep || 0)] || MIRACLE_BUILDER_STAGE_CONFIGS[0];
      goal = `바닷가 모래 위에 집을 지어요! (${cfg.titleSand})`;
      progressText = `모래 집 ${Math.min(4, bs.buildStep)} / 4단계`;
      extraText = `${cfg.icon} ${cfg.verb} 중 (${Math.min(bs.hitsPerStage || 4, bs.stageHits || 0)}/${bs.hitsPerStage || 4})`;
    } else if (bs.phase === 'goto_rock') {
      goal = '이제 언덕 위 [단단한 반석 터]로 올라가 집을 지으세요!';
      progressText = '2단계 부지: 언덕 위 반석 터';
      extraText = '⛰️ 반석 언덕으로 올라가세요!';
    } else if (bs.phase === 'build_rock') {
      const cfg = MIRACLE_BUILDER_STAGE_CONFIGS[Math.min(3, bs.buildStep || 0)] || MIRACLE_BUILDER_STAGE_CONFIGS[0];
      goal = `언덕 위 반석에 집을 지어요! (${cfg.titleRock})`;
      progressText = `반석 집 ${Math.min(4, bs.buildStep)} / 4단계`;
      extraText = `${cfg.icon} ${cfg.verb} 중 (${Math.min(bs.hitsPerStage || 4, bs.stageHits || 0)}/${bs.hitsPerStage || 4})`;
    } else {
      const pct = Math.min(100, Math.round((bs.stormTimer / (bs.stormDuration || 6.8)) * 100));
      goal = bs.stormTimer >= 4.6
        ? '반석 위에 세운 집이 바다 강풍 속에서 굳건히 섰습니다!'
        : '갈릴리 바다에서 거센 바람과 폭풍이 몰아쳐 옵니다!';
      progressText = bs.stormTimer >= 4.6 ? '✨ 반석 승리!' : `폭풍 컷신 ${pct}%`;
      extraText = '🌊 모래 집 vs ⛰️ 반석 집 비교!';
    }
    window.updateMiracleMissionStatusUI({ title: `🪨 ${shortTitle}`, goal, progressText, extraText });
  } else if (fe.type === 'palm_parade' && fe.palmState) {
    const ps = fe.palmState;
    window.updateMiracleMissionStatusUI({
      title: `🌿 ${shortTitle}`,
      goal: ps.phase === 'finale'
        ? '예수님께서 종려나무 가지 위를 지나 예루살렘 성문에 입성하고 계세요!'
        : '황금 원 타이밍에 맞춰 종려가지를 깔아야 예수님이 앞으로 걸어오십니다!',
      progressText: `호산나 ${ps.hits} / ${ps.reqHits}`,
      extraText: ps.phase === 'finale'
        ? '👑 평화의 왕 입성 중!'
        : ((ps.combo || 0) >= 2 ? `🔥 ${ps.combo}연속 호산나!` : '🎵 박자를 맞추면 예수님이 전진!')
    });
  } else if (fe.type === 'washfeet_service' && fe.washState) {
    const ws = fe.washState;
    let goal = '';
    let progressText = '';
    let extraText = '';
    if (ws.phase === 'grab_towel') {
      goal = '계단 옆에서 깨끗한 아마포 수건을 챙기세요!';
      progressText = '1단계: 수건 챙기기';
      extraText = '🧺 계단 옆 수건으로 이동';
    } else if (ws.phase === 'go_upper_room') {
      goal = '외벽 계단으로 올라가 2층 다락방의 물대야 앞으로 가세요!';
      progressText = '2단계: 2층 다락방 이동';
      extraText = '🏠 계단을 따라 2층으로!';
    } else {
      const dName = ws.disciples[ws.discipleIdx] || '제자';
      if (ws.phase === 'disciple_walk_out') {
        goal = `${dName}가 감사의 인사를 하고 걸어 나가고 있어요!`;
        extraText = '🚶 제자 배웅 중...';
      } else if (ws.phase === 'disciple_walk_in') {
        goal = `다음 제자 ${dName}가 다락방 안으로 걸어 들어오고 있어요!`;
        extraText = `🚶 ${dName} 입장 중...`;
      } else if (ws.phase === 'pour_water') {
        goal = `허리에 수건을 두르고 물주전자로 ${dName}의 발에 물을 부어 주세요!`;
        extraText = '🏺 물주전자로 물 붓기!';
      } else if (ws.phase === 'disciple_done') {
        goal = `${dName}의 발을 정성껏 씻겨 드렸어요!`;
        extraText = '✨ 발 씻기 완료!';
      } else {
        goal = `얇고 긴 수건으로 ${dName}의 발을 좌우로 정성껏 닦아 주세요!`;
        extraText = '🧻 긴 수건으로 닦기!';
      }
      progressText = `${Math.min(ws.discipleIdx + 1, ws.disciples.length)} / ${ws.disciples.length}명 (${Math.round(ws.cleanPct || 0)}%)`;
    }
    window.updateMiracleMissionStatusUI({ title: `🧺 ${shortTitle}`, goal, progressText, extraText });
  } else if (fe.type === 'samaritan_care' && fe.samaritanState) {
    const ss = fe.samaritanState;
    let goal = '';
    let progressText = '';
    let extraText = '';
    let warn = false;
    if (ss.phase === 'find_traveler') {
      goal = '길가에 쓰러져 누워 있는 다친 이웃을 찾아 다가가세요!';
      progressText = '1단계: 다친 이웃 찾기';
      extraText = '🤕 주변 길가를 살펴보세요';
    } else if (ss.phase === 'treat_puzzle') {
      goal = '순서(닦기 → 기름 → 붕대)에 맞게 정성껏 치료해 주세요!';
      progressText = `응급 처치 ${ss.stepIdx} / 3`;
      extraText = '🩹 치료 순서 선택!';
    } else if (ss.phase === 'help_up') {
      goal = '치료받은 이웃을 조심스럽게 일으켜 세우고 있어요!';
      progressText = '부축 준비 중';
      extraText = '🤝 일으켜 세우는 중...';
    } else if (ss.phase === 'escort_to_inn') {
      goal = '조이스틱을 밀었다 놓았다 하며 천천히 여관 안 병상까지 부축해 주세요!';
      progressText = '3단계: 어깨동무 부축';
      if ((ss.escortRestTimer || 0) > 0) {
        extraText = '😣 빠르게 걸으면 환자가 힘들어해요!';
        warn = true;
      } else if ((ss.paceMeter || 0) >= 65) {
        extraText = '💛 조금만 천천히 걸어 주세요!';
        warn = true;
      } else {
        extraText = '🤝 어깨동무 부축 중 (여관 병상으로)';
      }
    } else {
      goal = '다친 이웃을 여관 안 병상에 조심스럽게 눕혀 드리고 있어요!';
      progressText = '마무리: 병상 눕히기';
      extraText = '🛏️ 병상에 편히 눕히는 중...';
    }
    window.updateMiracleMissionStatusUI({
      title: `🏺 ${shortTitle}`,
      goal,
      progressText,
      extraText,
      warn
    });
  } else if (fe.type === 'lepers_gratitude' && fe.lepersState) {
    const ls = fe.lepersState;
    let goal = '';
    let progressText = '';
    let extraText = '';
    if (ls.phase === 'search_ten') {
      goal = ls.hintUnlocked
        ? '노란 빛이 비추는 감사한 사마리아인을 만나러 가세요!'
        : '열 명의 사람 중 하나님께 감사하러 돌아온 사마리아인을 찾으세요!';
      progressText = `확인한 사람 ${ls.checkedDecoys}명`;
      extraText = ls.hintUnlocked ? '✨ 빛나는 표시를 따라가세요!' : '🙏 고침 받은 이들에게 다가가 보세요';
    } else if (ls.phase === 'return_to_jesus') {
      goal = '감사한 사마리아인과 함께 예수님께 걸어가 감사를 드리세요!';
      progressText = '2단계: 예수님께 함께 이동';
      extraText = '✨ 예수님과 동행 감사';
    } else {
      goal = '사마리아인이 예수님 발 앞에 엎드려 감사를 드리고 있습니다!';
      progressText = '🎬 감사 인사 감상 중';
      extraText = '✨ 믿음의 축복';
    }
    window.updateMiracleMissionStatusUI({ title: `🙏 ${shortTitle}`, goal, progressText, extraText });
  }
}

// -------------------------------------------------------------------------
// [공용 2D 격자 A* 길찾기 + 직선 스무딩 NPC 보행 AI & 제자리 귀가 시스템]
// - 건물·우물·성전 충돌 구역을 사전에 완벽히 우회하는 최단 경로를 1회 계산해
//   수가성 여인 등이 특정 구간에서 앞뒤로 반복 정체하는 오류를 원천 차단!
// -------------------------------------------------------------------------
function isMiracleNpcPointClear(tx, tz, pad = 0.62) {
  if (tx > 100.0 || tz < -100.0 || tz > 100.0) return false;
  const shoreX = (typeof window.getMiracleWestShoreLineX === 'function')
    ? window.getMiracleWestShoreLineX(tz)
    : -92.0;
  if (tx < shoreX + 4.1) return false;
  const gy = getMiracleOpenWorldGroundHeight(tx, tz);
  if (gy < -0.15) return false;
  const bList = Array.isArray(window.miracleBuildingBounds) ? window.miracleBuildingBounds : [];
  for (let i = 0; i < bList.length; i++) {
    const b = bList[i];
    if (tx >= b.minX - pad && tx <= b.maxX + pad && tz >= b.minZ - pad && tz <= b.maxZ + pad) return false;
  }
  const cPad = Math.max(0.28, pad * 0.45);
  if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (tx >= c.minX - cPad && tx <= c.maxX + cPad && tz >= c.minZ - cPad && tz <= c.maxZ + cPad) return false;
    }
  }
  return true;
}

function isMiracleNpcLineClear(x1, z1, x2, z2, pad = 0.55) {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  if (dist < 0.05) return true;
  const steps = Math.max(2, Math.ceil(dist / 0.55));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    if (!isMiracleNpcPointClear(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, pad)) return false;
  }
  return true;
}

function computeMiracleNpcAStarPath(startX, startZ, goalX, goalZ, pad = 0.55, _allowFallback = true) {
  // 직선 경로가 완전히 열려 있으면 즉시 단일 목표 반환 (0.01ms)
  if (isMiracleNpcLineClear(startX, startZ, goalX, goalZ, pad)) {
    const direct = [{ x: goalX, z: goalZ }];
    direct._found = true;
    direct._usedPad = pad;
    return direct;
  }

  const CELL = 1.0;
  const margin = 34.0;
  const minX = Math.max(-96.0, Math.floor((Math.min(startX, goalX) - margin) / CELL) * CELL);
  const maxX = Math.min( 98.0, Math.ceil((Math.max(startX, goalX) + margin) / CELL) * CELL);
  const minZ = Math.max(-98.0, Math.floor((Math.min(startZ, goalZ) - margin) / CELL) * CELL);
  const maxZ = Math.min( 98.0, Math.ceil((Math.max(startZ, goalZ) + margin) / CELL) * CELL);
  const cols = Math.max(4, Math.floor((maxX - minX) / CELL) + 1);
  const rows = Math.max(4, Math.floor((maxZ - minZ) / CELL) + 1);
  const total = cols * rows;

  const toGX = (wx) => Math.max(0, Math.min(cols - 1, Math.round((wx - minX) / CELL)));
  const toGZ = (wz) => Math.max(0, Math.min(rows - 1, Math.round((wz - minZ) / CELL)));
  const toWX = (gx) => minX + gx * CELL;
  const toWZ = (gz) => minZ + gz * CELL;

  const blocked = new Uint8Array(total);
  for (let gz = 0; gz < rows; gz++) {
    const wz = toWZ(gz);
    for (let gx = 0; gx < cols; gx++) {
      if (!isMiracleNpcPointClear(toWX(gx), wz, pad)) {
        blocked[gz * cols + gx] = 1;
      }
    }
  }

  const snapWalkable = (gx0, gz0, refWX, refWZ) => {
    if (!blocked[gz0 * cols + gx0]) return [gx0, gz0];
    for (let r = 1; r <= 9; r++) {
      let best = null;
      let bestDistSq = Infinity;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = gx0 + dx, nz = gz0 + dz;
          if (nx >= 0 && nx < cols && nz >= 0 && nz < rows && !blocked[nz * cols + nx]) {
            const dSq = Math.pow(toWX(nx) - refWX, 2) + Math.pow(toWZ(nz) - refWZ, 2);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              best = [nx, nz];
            }
          }
        }
      }
      if (best) return best;
    }
    return [gx0, gz0];
  };

  const rawSX = toGX(startX);
  const rawSZ = toGZ(startZ);
  const startWasBlocked = Boolean(blocked[rawSZ * cols + rawSX]) || !isMiracleNpcPointClear(startX, startZ, pad);
  const [sx, sz] = snapWalkable(rawSX, rawSZ, startX, startZ);
  const [ex, ez] = snapWalkable(toGX(goalX), toGZ(goalZ), goalX, goalZ);
  const sIdx = sz * cols + sx;
  const eIdx = ez * cols + ex;
  blocked[sIdx] = 0;
  blocked[eIdx] = 0;

  const gScore = new Float32Array(total);
  const fScore = new Float32Array(total);
  const parent = new Int32Array(total);
  const stateArr = new Uint8Array(total); // 0=unvisited, 1=open, 2=closed
  for (let i = 0; i < total; i++) { gScore[i] = 1e9; fScore[i] = 1e9; parent[i] = -1; }

  const octile = (ax, az, bx, bz) => {
    const dx = Math.abs(ax - bx), dz = Math.abs(az - bz);
    return (dx + dz) + (1.4142 - 2.0) * Math.min(dx, dz);
  };

  // 경량 바이너리 힙 (Open Set)
  const heap = [sIdx];
  const heapPush = (idx) => {
    heap.push(idx);
    let pos = heap.length - 1;
    while (pos > 0) {
      const p = (pos - 1) >> 1;
      if (fScore[heap[pos]] < fScore[heap[p]]) {
        const tmp = heap[pos]; heap[pos] = heap[p]; heap[p] = tmp; pos = p;
      } else break;
    }
  };
  const heapPop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let pos = 0;
      const n = heap.length;
      while (true) {
        const l = pos * 2 + 1, r = l + 1;
        let sm = pos;
        if (l < n && fScore[heap[l]] < fScore[heap[sm]]) sm = l;
        if (r < n && fScore[heap[r]] < fScore[heap[sm]]) sm = r;
        if (sm !== pos) {
          const tmp = heap[pos]; heap[pos] = heap[sm]; heap[sm] = tmp; pos = sm;
        } else break;
      }
    }
    return top;
  };

  gScore[sIdx] = 0;
  fScore[sIdx] = octile(sx, sz, ex, ez);
  stateArr[sIdx] = 1;

  const dirs = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]
  ];

  let found = false;
  let bestFallbackIdx = sIdx;
  let bestFallbackH = octile(sx, sz, ex, ez);
  let iter = 0;
  const maxIter = 6400;

  while (heap.length > 0 && iter < maxIter) {
    iter++;
    const cur = heapPop();
    if (stateArr[cur] === 2) continue;
    stateArr[cur] = 2;

    if (cur === eIdx) { found = true; break; }
    const cx = cur % cols, cz = (cur - cx) / cols;
    const hCur = octile(cx, cz, ex, ez);
    if (hCur < bestFallbackH) { bestFallbackH = hCur; bestFallbackIdx = cur; }

    for (let d = 0; d < 8; d++) {
      const dx = dirs[d][0], dz = dirs[d][1], cost = dirs[d][2];
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const nIdx = nz * cols + nx;
      if (blocked[nIdx] || stateArr[nIdx] === 2) continue;
      // 대각선 코너 뚫기 방지: 양쪽 직교 인접 칸도 모두 통과 가능해야 허용!
      if (dx !== 0 && dz !== 0) {
        if (blocked[cz * cols + nx] || blocked[nz * cols + cx]) continue;
      }
      const tentG = gScore[cur] + cost;
      if (tentG < gScore[nIdx]) {
        parent[nIdx] = cur;
        gScore[nIdx] = tentG;
        fScore[nIdx] = tentG + octile(nx, nz, ex, ez);
        stateArr[nIdx] = 1;
        heapPush(nIdx);
      }
    }
  }

  // 넓은 pad에서 경로 미도달 시 협소 통로용 단계적 폴백 A* 탐색 (벽 관통 직선 폴백 방지)
  if (!found && _allowFallback) {
    if (pad > 0.38) {
      return computeMiracleNpcAStarPath(startX, startZ, goalX, goalZ, 0.36, true);
    }
    if (pad > 0.24) {
      return computeMiracleNpcAStarPath(startX, startZ, goalX, goalZ, 0.22, false);
    }
  }

  const endNode = found ? eIdx : bestFallbackIdx;
  const rawPts = [];
  let trace = endNode;
  let guard = 0;
  while (trace >= 0 && trace !== sIdx && guard < 1200) {
    guard++;
    const tx = trace % cols, tz = (trace - tx) / cols;
    rawPts.push({ x: toWX(tx), z: toWZ(tz) });
    trace = parent[trace];
  }
  rawPts.reverse();
  const goalSafe = isMiracleNpcPointClear(goalX, goalZ, pad * 0.85);
  const finalX = goalSafe ? goalX : toWX(ex);
  const finalZ = goalSafe ? goalZ : toWZ(ez);
  const lastRaw = rawPts.length > 0 ? rawPts[rawPts.length - 1] : null;
  if (!lastRaw) {
    rawPts.push({ x: finalX, z: finalZ });
  } else if (
    Math.hypot(lastRaw.x - finalX, lastRaw.z - finalZ) > 0.8 &&
    (found || isMiracleNpcLineClear(lastRaw.x, lastRaw.z, finalX, finalZ, Math.min(pad, 0.36)))
  ) {
    rawPts.push({ x: finalX, z: finalZ });
  }

  const escapePt = startWasBlocked ? { x: toWX(sx), z: toWZ(sz) } : null;

  // 직선 시야 스무딩(String-Pulling): 불필요한 지그재그 경유지를 제거해 자연스럽고 매끄러운 곡선 길 생성!
  const smoothed = [];
  let anchorX = escapePt ? escapePt.x : startX;
  let anchorZ = escapePt ? escapePt.z : startZ;
  let idx = 0;
  while (idx < rawPts.length) {
    let farthest = idx;
    for (let j = rawPts.length - 1; j > idx; j--) {
      if (isMiracleNpcLineClear(anchorX, anchorZ, rawPts[j].x, rawPts[j].z, pad)) {
        farthest = j;
        break;
      }
    }
    const chosen = rawPts[farthest];
    smoothed.push(chosen);
    anchorX = chosen.x;
    anchorZ = chosen.z;
    idx = farthest + 1;
  }
  if (escapePt && Math.hypot(escapePt.x - startX, escapePt.z - startZ) > 0.35) {
    smoothed.unshift(escapePt);
  }
  const out = smoothed.length > 0 ? smoothed : [{ x: finalX, z: finalZ }];
  out._found = found;
  out._usedPad = pad;
  return out;
}
window.computeMiracleNpcAStarPath = computeMiracleNpcAStarPath;

function stepMiracleNpcTowardTarget(state, targetX, targetZ, dt, now) {
  const m = state.mesh;
  if (!m) return 999;
  const dxGoal = targetX - m.position.x;
  const dzGoal = targetZ - m.position.z;
  const dTarget = Math.hypot(dxGoal, dzGoal);
  if (dTarget < 0.05) return dTarget;

  const safeDt = Math.min(0.06, Math.max(0.001, dt || 0.016));
  const spd = state.speed || 4.0;
  const step = Math.min(dTarget, spd * safeDt);
  if (state.curHeading === undefined) state.curHeading = Math.atan2(dxGoal, dzGoal);

  // 1) 목표별 A* 우회 경로를 1회 계산해 캐시
  const pathKey = `${Math.round(targetX * 2)},${Math.round(targetZ * 2)}`;
  if (!Array.isArray(state.navPath) || state.navPath.length === 0 || state.navPathKey !== pathKey) {
    state.navPath = computeMiracleNpcAStarPath(m.position.x, m.position.z, targetX, targetZ, 0.55, true);
    state.navPathKey = pathKey;
    state.navPathIdx = 0;
    state.bestTargetDist = dTarget;
    state.noProgressTimer = 0;
    state.recomputeCount = 0;
    state.avoidSide = 0;
    state.avoidHoldTimer = 0;
    state._stuckAnchorX = m.position.x;
    state._stuckAnchorZ = m.position.z;
    state._stuckElapsed = 0;
    state._recomputeCooldown = 0;
  }

  const pathPad = (state.navPath && typeof state.navPath._usedPad === 'number') ? state.navPath._usedPad : 0.44;
  const MOVE_PAD = Math.min(0.38, Math.max(0.20, pathPad));
  const SLIP_PAD = Math.min(MOVE_PAD, 0.20);

  state._recomputeCooldown = Math.max(0, (state._recomputeCooldown || 0) - safeDt);
  state.avoidHoldTimer = Math.max(0, (state.avoidHoldTimer || 0) - safeDt);
  if (state.avoidHoldTimer <= 0) state.avoidSide = 0;

  // 순변위 기반 진동/제자리 정체 즉시 감시
  if (typeof state._stuckAnchorX !== 'number' || typeof state._stuckAnchorZ !== 'number') {
    state._stuckAnchorX = m.position.x;
    state._stuckAnchorZ = m.position.z;
    state._stuckElapsed = 0;
  } else if (Math.hypot(m.position.x - state._stuckAnchorX, m.position.z - state._stuckAnchorZ) >= 0.65) {
    state._stuckAnchorX = m.position.x;
    state._stuckAnchorZ = m.position.z;
    state._stuckElapsed = 0;
  } else {
    state._stuckElapsed = (state._stuckElapsed || 0) + safeDt;
  }

  const triggerReroute = () => {
    state._recomputeCooldown = 0.65;
    state._stuckElapsed = 0;
    state._stuckAnchorX = m.position.x;
    state._stuckAnchorZ = m.position.z;
    state.noProgressTimer = 0;
    state.bestTargetDist = dTarget;
    state.avoidSide = 0;
    state.avoidHoldTimer = 0;
    state.recomputeCount = (state.recomputeCount || 0) + 1;

    const stage = ((state.recomputeCount - 1) % 4) + 1;
    if (stage === 1) {
      state.navPath = computeMiracleNpcAStarPath(m.position.x, m.position.z, targetX, targetZ, 0.55, true);
    } else if (stage === 2) {
      state.navPath = computeMiracleNpcAStarPath(m.position.x, m.position.z, targetX, targetZ, 0.34, true);
    } else if (stage === 3) {
      state.navPath = computeMiracleNpcAStarPath(m.position.x, m.position.z, targetX, targetZ, 0.20, false);
    } else {
      const esc = (typeof findSafeOpenWorldOutdoorPoint === 'function')
        ? findSafeOpenWorldOutdoorPoint(m.position.x, m.position.z, 0.75)
        : null;
      if (esc && Math.hypot(esc.x - m.position.x, esc.z - m.position.z) > 0.5) {
        const tail = computeMiracleNpcAStarPath(esc.x, esc.z, targetX, targetZ, 0.36, true);
        const merged = [{ x: esc.x, z: esc.z }, ...tail];
        merged._found = tail._found;
        merged._usedPad = tail._usedPad;
        state.navPath = merged;
      } else {
        state.navPath = computeMiracleNpcAStarPath(m.position.x, m.position.z, targetX, targetZ, 0.20, false);
      }
    }
    state.navPathIdx = 0;
  };

  // 2) 목표까지 순거리 진척 및 순변위 정체 감시 → 단계적 탈출 재탐색
  if (typeof state.bestTargetDist !== 'number') state.bestTargetDist = dTarget;
  if (dTarget < state.bestTargetDist - 0.45) {
    state.bestTargetDist = dTarget;
    state.noProgressTimer = 0;
  } else {
    state.noProgressTimer = (state.noProgressTimer || 0) + safeDt;
  }
  if ((state._stuckElapsed >= 0.75 || state.noProgressTimer >= 2.0) && state._recomputeCooldown <= 0) {
    triggerReroute();
  }

  // 3) 현재 경유지 도달 시 다음 경유지로 즉시 전진 (뒤로 돌아가지 않음!)
  while (state.navPathIdx < state.navPath.length - 1) {
    const wp = state.navPath[state.navPathIdx];
    const dWp = Math.hypot(wp.x - m.position.x, wp.z - m.position.z);
    const nextWp = state.navPath[state.navPathIdx + 1];
    if (dWp < 1.15 || (dWp < 2.8 && isMiracleNpcLineClear(m.position.x, m.position.z, nextWp.x, nextWp.z, Math.min(0.45, pathPad)))) {
      state.navPathIdx++;
    } else {
      break;
    }
  }

  const activeWp = state.navPath[Math.min(state.navPathIdx, state.navPath.length - 1)] || { x: targetX, z: targetZ };
  const wpDx = activeWp.x - m.position.x;
  const wpDz = activeWp.z - m.position.z;
  const dWp = Math.hypot(wpDx, wpDz);
  const wpAng = Math.atan2(wpDx, wpDz);
  const moveStep = Math.min(dWp, step);

  let chosenAng = wpAng;
  let actualMoveStep = moveStep;
  const candX = m.position.x + Math.sin(wpAng) * moveStep;
  const candZ = m.position.z + Math.cos(wpAng) * moveStep;
  if (!isMiracleNpcPointClear(candX, candZ, MOVE_PAD)) {
    // 좌우 핑퐁 방지 히스테리시스: 기존 선택 방향(avoidSide)을 우선 유지하며 열린 쪽으로 우회
    let preferSign = state.avoidSide || 0;
    if (preferSign === 0) {
      const plusClear = isMiracleNpcPointClear(
        m.position.x + Math.sin(wpAng + 0.65) * 0.9,
        m.position.z + Math.cos(wpAng + 0.65) * 0.9,
        MOVE_PAD
      );
      const minusClear = isMiracleNpcPointClear(
        m.position.x + Math.sin(wpAng - 0.65) * 0.9,
        m.position.z + Math.cos(wpAng - 0.65) * 0.9,
        MOVE_PAD
      );
      if (minusClear && !plusClear) preferSign = -1;
      else preferSign = 1;
    }

    const mags = [0.28, 0.58, 0.92, 1.28, 1.62];
    const slipOffsets = [];
    for (let i = 0; i < mags.length; i++) slipOffsets.push(preferSign * mags[i]);
    for (let i = 0; i < mags.length; i++) slipOffsets.push(-preferSign * mags[i]);

    const lookDist = Math.max(moveStep, 0.45);
    let foundSlip = null;
    for (let pass = 0; pass < 3 && !foundSlip; pass++) {
      const checkDist = (pass === 0) ? lookDist : moveStep;
      const checkPad = (pass === 2) ? SLIP_PAD : MOVE_PAD;
      for (let i = 0; i < slipOffsets.length; i++) {
        const off = slipOffsets[i];
        const a = wpAng + off;
        if (isMiracleNpcPointClear(m.position.x + Math.sin(a) * checkDist, m.position.z + Math.cos(a) * checkDist, checkPad)) {
          if (pass < 2 && state.avoidSide !== 0 && state.avoidHoldTimer > 0.25 && Math.sign(off) !== state.avoidSide) {
            continue;
          }
          foundSlip = { ang: a, off };
          break;
        }
      }
    }

    if (foundSlip) {
      chosenAng = foundSlip.ang;
      state.avoidSide = foundSlip.off >= 0 ? 1 : -1;
      state.avoidHoldTimer = 0.85;
    } else {
      if (state._recomputeCooldown <= 0) {
        triggerReroute();
      }
      if (!isMiracleNpcPointClear(m.position.x, m.position.z, 0.22) && typeof findSafeOpenWorldOutdoorPoint === 'function') {
        const safeOut = findSafeOpenWorldOutdoorPoint(m.position.x, m.position.z, 0.65);
        const sdx = safeOut.x - m.position.x;
        const sdz = safeOut.z - m.position.z;
        if (Math.hypot(sdx, sdz) > 0.05) {
          chosenAng = Math.atan2(sdx, sdz);
          actualMoveStep = Math.min(moveStep, 0.25);
        } else {
          chosenAng = null;
        }
      } else if (isMiracleNpcPointClear(m.position.x + Math.sin(wpAng) * moveStep, m.position.z + Math.cos(wpAng) * moveStep, 0.14)) {
        chosenAng = wpAng;
        actualMoveStep = moveStep * 0.75;
      } else {
        chosenAng = null;
      }
    }
  } else if (state.avoidHoldTimer > 0) {
    state.avoidHoldTimer = Math.max(0, state.avoidHoldTimer - safeDt * 1.5);
    if (state.avoidHoldTimer <= 0) state.avoidSide = 0;
  }

  if (chosenAng !== null && actualMoveStep > 0.001) {
    const prevX = m.position.x, prevZ = m.position.z;
    const nx = prevX + Math.sin(chosenAng) * actualMoveStep;
    const nz = prevZ + Math.cos(chosenAng) * actualMoveStep;
    const ny = (typeof window.getMiracleNpcSupportY === 'function')
      ? window.getMiracleNpcSupportY(nx, nz, m.position.y, 1.35)
      : getMiracleOpenWorldGroundHeight(nx, nz);
    const smoothY = (Math.abs(ny - m.position.y) > 2.2) ? ny : THREE.MathUtils.damp(m.position.y, ny, 16, safeDt);
    m.position.set(nx, smoothY, nz);
    state.curHeading = lerpAngle(state.curHeading, chosenAng, Math.min(1, safeDt * 10.0));
    m.rotation.y = state.curHeading;
    const actualSpd = Math.hypot(nx - prevX, nz - prevZ) / safeDt;
    if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
      window.applyMiracleNpcLimbAnimation(m, { speed: actualSpd, isMoving: actualSpd > 0.16, strideFactor: 1.65 }, dt);
    }
  } else if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
    window.applyMiracleNpcLimbAnimation(m, { speed: 0, isMoving: false }, dt);
  }
  return Math.hypot(targetX - m.position.x, targetZ - m.position.z);
}

function enqueueMiracleNpcWalkHome(mesh, origParent, origLocalPos, origRotY, homeWorldX, homeWorldZ, speed = 4.2) {
  if (!mesh || !origParent) return;
  if (!Array.isArray(window.miracleReturningNpcs)) window.miracleReturningNpcs = [];
  // 동일 NPC 중복 등록 제거
  for (let i = window.miracleReturningNpcs.length - 1; i >= 0; i--) {
    if (window.miracleReturningNpcs[i].mesh === mesh) window.miracleReturningNpcs.splice(i, 1);
  }
  const wp = new THREE.Vector3();
  if (typeof mesh.getWorldPosition === 'function') mesh.getWorldPosition(wp);
  else wp.copy(mesh.position);
  worldGroup.add(mesh);
  mesh.position.set(wp.x, getMiracleOpenWorldGroundHeight(wp.x, wp.z), wp.z);
  window.miracleReturningNpcs.push({
    mesh,
    origParent,
    origLocalPos: origLocalPos ? origLocalPos.clone() : new THREE.Vector3(0, 0, 0),
    origRotY: origRotY || 0,
    homeX: homeWorldX,
    homeZ: homeWorldZ,
    speed,
    avoidSide: 0,
    avoidHoldTimer: 0,
    curHeading: mesh.rotation.y || 0,
    phase: Math.random() * 6.28
  });
}

function reclaimReturningNpc(mesh) {
  if (!mesh || !Array.isArray(window.miracleReturningNpcs)) return;
  for (let i = window.miracleReturningNpcs.length - 1; i >= 0; i--) {
    const item = window.miracleReturningNpcs[i];
    if (item.mesh === mesh) {
      if (item.origParent) {
        item.origParent.add(mesh);
        mesh.position.copy(item.origLocalPos);
        mesh.rotation.y = item.origRotY;
      }
      const u = mesh.userData || {};
      if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = 0; u.rLeg.rotation.x = 0; }
      if (u.lArm && u.rArm) {
        u.lArm.rotation.x = 0; u.rArm.rotation.x = 0;
        u.lArm.rotation.z = 0; u.rArm.rotation.z = 0;
      }
      if (u.head) u.head.rotation.x = 0;
      u._limbAnim = null;
      window.miracleReturningNpcs.splice(i, 1);
    }
  }
}

function updateMiracleReturningNpcs(dt, now) {
  if (!Array.isArray(window.miracleReturningNpcs) || window.miracleReturningNpcs.length === 0) return;
  for (let i = window.miracleReturningNpcs.length - 1; i >= 0; i--) {
    const rn = window.miracleReturningNpcs[i];
    if (!rn || !rn.mesh) {
      window.miracleReturningNpcs.splice(i, 1);
      continue;
    }
    const rem = stepMiracleNpcTowardTarget(rn, rn.homeX, rn.homeZ, dt, now);
    if (rem < 1.15) {
      if (rn.origParent) {
        rn.origParent.add(rn.mesh);
        rn.mesh.position.copy(rn.origLocalPos);
        rn.mesh.rotation.y = rn.origRotY;
      }
      const u = rn.mesh.userData || {};
      if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = 0; u.rLeg.rotation.x = 0; }
      if (u.lArm && u.rArm) {
        u.lArm.rotation.x = 0; u.rArm.rotation.x = 0;
        u.lArm.rotation.z = 0; u.rArm.rotation.z = 0;
      }
      if (u.head) u.head.rotation.x = 0;
      u._limbAnim = null;
      window.miracleReturningNpcs.splice(i, 1);
    }
  }
}

function hideOpenWorldHudForMinigame(fe) {
  if (!fe) return;
  const joyEl = document.getElementById('joystick-zone');
  const camBar = document.getElementById('cam-bottom-bar');
  const actEl = document.getElementById('action-zone');
  if (!fe._savedP1Hud) {
    fe._savedP1Hud = {
      joy: joyEl ? joyEl.style.display : '',
      camBar: camBar ? camBar.style.display : '',
      act: actEl ? actEl.style.display : ''
    };
  }
  if (joyEl) joyEl.style.display = 'none';
  if (camBar) camBar.style.display = 'none';
  if (actEl) actEl.style.display = 'none';
}

function restoreOpenWorldHudForMinigame(fe) {
  if (!fe || !fe._savedP1Hud) return;
  const joyEl = document.getElementById('joystick-zone');
  const camBar = document.getElementById('cam-bottom-bar');
  const actEl = document.getElementById('action-zone');
  if (joyEl) joyEl.style.display = fe._savedP1Hud.joy || 'block';
  if (camBar) camBar.style.display = fe._savedP1Hud.camBar || 'flex';
  if (actEl) actEl.style.display = fe._savedP1Hud.act || 'flex';
  fe._savedP1Hud = null;
}

function hideAllMiracleP1MinigameUI() {
  [
    'miracle-p1-minigame-root',
    'miracle-washfeet-layer',
    'miracle-wf-scrub-guide',
    'miracle-wf-towel-cursor',
    'miracle-builder-ui',
    'miracle-palm-ui',
    'miracle-washfeet-ui',
    'miracle-samaritan-ui',
    'miracle-samaritan-escort-ui'
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

function clearMiracleFieldEventObjects() {
  // 우물가 여인: 미션 완료 시 직접 제자리(야곱의 우물)까지 걸어 귀가, 포기/실패 시 제자리 복귀!
  if (miracleActiveFieldEvent && miracleActiveFieldEvent.messenger && miracleActiveFieldEvent.messenger.reusedSpotNpc) {
    const ms = miracleActiveFieldEvent.messenger;
    const npc = ms.mesh;
    if (npc) {
      if (ms.ringMesh && ms.ringMesh.parent === npc) npc.remove(ms.ringMesh);
      if (ms.walkHomeOnClear && ms.origParent) {
        enqueueMiracleNpcWalkHome(npc, ms.origParent, ms.origLocalPos, ms.origRotY, ms.homeWorldX, ms.homeWorldZ, 4.3);
      } else {
        if (ms.origParent) {
          ms.origParent.add(npc);
          npc.position.copy(ms.origLocalPos || new THREE.Vector3(0, 0, 0));
          npc.rotation.y = ms.origRotY || 0;
        }
        const u = npc.userData || {};
        if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = 0; u.rLeg.rotation.x = 0; }
        if (u.lArm && u.rArm) {
          u.lArm.rotation.x = 0; u.rArm.rotation.x = 0;
          u.lArm.rotation.z = 0; u.rArm.rotation.z = 0;
        }
        if (u.head) u.head.rotation.x = 0;
        u._limbAnim = null;
      }
    }
  }
  // 엠마오 두 제자 & 사도 도마: 원래 서 있던 NPC 본인을 미션 완료 시 제자리까지 함께 걸어 귀가, 포기 시 제자리 복귀!
  if (miracleActiveFieldEvent && Array.isArray(miracleActiveFieldEvent.reusedEscortNpcs)) {
    const walkHome = Boolean(miracleActiveFieldEvent.walkHomeEscortOnClear);
    miracleActiveFieldEvent.reusedEscortNpcs.forEach((entry, idx) => {
      const npc = entry.mesh;
      if (!npc) return;
      npc.visible = true;
      if (walkHome && entry.origParent) {
        enqueueMiracleNpcWalkHome(npc, entry.origParent, entry.origLocalPos, entry.origRotY, entry.homeWorldX, entry.homeWorldZ, 4.1 + idx * 0.15);
      } else {
        if (entry.origParent) {
          entry.origParent.add(npc);
          npc.position.copy(entry.origLocalPos || new THREE.Vector3(0, 0, 0));
          npc.rotation.y = entry.origRotY || 0;
        }
        const u = npc.userData || {};
        if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = 0; u.rLeg.rotation.x = 0; }
        if (u.lArm && u.rArm) {
          u.lArm.rotation.x = 0; u.rArm.rotation.x = 0;
          u.lArm.rotation.z = 0; u.rArm.rotation.z = 0;
        }
        if (u.head) u.head.rotation.x = 0;
        u._limbAnim = null;
      }
    });
  }
  // 숨겼던 기존 NPC 복원 (중풍병자·낚시 등 미션 공통)
  if (miracleActiveFieldEvent && miracleActiveFieldEvent.hiddenSpotNpc) {
    miracleActiveFieldEvent.hiddenSpotNpc.visible = true;
  }
  hideAllMiracleP1MinigameUI();
  // 아침식사 낚시·모닥불 미션 정리: 낚싯대 제거, 플레이어 착석 자세 복원, 숨겼던 불꺼진 모닥불·카메라바 복원
  let needCamSnap = false;
  if (miracleActiveFieldEvent) {
    if (miracleActiveFieldEvent.cutsceneCameraActive || miracleActiveFieldEvent._p1CamUsed) {
      needCamSnap = true;
    }
    if (miracleActiveFieldEvent._savedP1Hud) {
      restoreOpenWorldHudForMinigame(miracleActiveFieldEvent);
      needCamSnap = true;
    }
    if (miracleActiveFieldEvent.builderState) {
      const bs = miracleActiveFieldEvent.builderState;
      bs.isHoldingBuild = false;
      bs.walkTransition = null;
      window.__ep4ForcedWalkSpeed = 0;
      equipMiracleBuilderTool(bs, null);
      if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
      if (bs._dayOnlyStormSaved) {
        if (typeof scene !== 'undefined' && scene) {
          if (bs._dayOnlyStormSaved.bg && scene.background && scene.background.copy) scene.background.copy(bs._dayOnlyStormSaved.bg);
          if (bs._dayOnlyStormSaved.fog && scene.fog && scene.fog.color && scene.fog.color.copy) scene.fog.color.copy(bs._dayOnlyStormSaved.fog);
        }
        if (typeof dirLight !== 'undefined' && dirLight && Number.isFinite(bs._dayOnlyStormSaved.dirInt)) dirLight.intensity = bs._dayOnlyStormSaved.dirInt;
        if (typeof ambLight !== 'undefined' && ambLight && Number.isFinite(bs._dayOnlyStormSaved.ambInt)) ambLight.intensity = bs._dayOnlyStormSaved.ambInt;
        bs._dayOnlyStormSaved = null;
      }
      if (bs.tempSandHouseCollider) {
        bs.tempSandHouseCollider.disabled = true;
        if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
          const ci = colliders.indexOf(bs.tempSandHouseCollider);
          if (ci >= 0) colliders.splice(ci, 1);
        }
        bs.tempSandHouseCollider = null;
      }
      if (!bs._completedCleanly) {
        if (bs.hidExistingRockHouse && window.miracleRockHouseMesh) {
          window.miracleRockHouseMesh.visible = true;
        }
        if (bs.hidExistingSandRuins && window.miracleSandRuinsMesh) {
          if (window.miracleSandRuinsMesh.userData && typeof window.miracleSandRuinsMesh.userData.setRuinsActive === 'function') {
            window.miracleSandRuinsMesh.userData.setRuinsActive(true);
          } else {
            window.miracleSandRuinsMesh.visible = true;
          }
        }
        if (window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && typeof window.miracleCurrentBedrockMesh.userData.setFlattened === 'function') {
          window.miracleCurrentBedrockMesh.userData.setFlattened(Boolean(bs.prevBedrockFlattened));
        }
      }
      if (bs.sandHouseBuilt && bs.sandHouseBuilt.rootGroup) {
        worldGroup.remove(bs.sandHouseBuilt.rootGroup);
        bs.sandHouseBuilt = null;
      }
      if (bs.rockHouseBuilt && bs.rockHouseBuilt.rootGroup) {
        worldGroup.remove(bs.rockHouseBuilt.rootGroup);
        bs.rockHouseBuilt = null;
      }
      if (bs.rockAuraRing) {
        worldGroup.remove(bs.rockAuraRing);
        bs.rockAuraRing = null;
      }
      if (Array.isArray(bs.lightEffects)) {
        bs.lightEffects.forEach(fx => {
          if (fx && fx.pillarMesh) worldGroup.remove(fx.pillarMesh);
          if (fx && fx.waveMesh) worldGroup.remove(fx.waveMesh);
        });
        bs.lightEffects = [];
      }
      if (Array.isArray(bs.windStreaks)) {
        bs.windStreaks.forEach(ws => { if (ws && ws.mesh) worldGroup.remove(ws.mesh); });
        bs.windStreaks = [];
      }
      if (Array.isArray(bs.stormRain)) {
        bs.stormRain.forEach(rn => { if (rn && rn.mesh) worldGroup.remove(rn.mesh); });
        bs.stormRain = [];
      }
      if (Array.isArray(bs.tempParticles)) {
        bs.tempParticles.forEach(tp => { if (tp && tp.mesh) worldGroup.remove(tp.mesh); });
        bs.tempParticles = [];
      }
    }
    if (miracleActiveFieldEvent.palmState) {
      const ps = miracleActiveFieldEvent.palmState;
      if (ps.playerFrond && ps.playerFrond.parent) {
        ps.playerFrond.parent.remove(ps.playerFrond);
      }
      if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.rArm) {
        playerLimbs.rArm.rotation.x = 0;
        playerLimbs.rArm.rotation.z = 0;
      }
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.rotation.x = 0;
        playerGroup.rotation.z = 0;
      }
      if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
    }
    if (miracleActiveFieldEvent.washState) {
      const ws = miracleActiveFieldEvent.washState;
      window.__ep4PlayerTwoHandCarry = false;
      ws.dragging = false;
      ws.dragPointerId = null;
      if (ws.playerProp && ws.playerProp.parent) {
        ws.playerProp.parent.remove(ws.playerProp);
      }
      if (ws.waistTowelObj && ws.waistTowelObj.group && ws.waistTowelObj.group.parent) {
        ws.waistTowelObj.group.parent.remove(ws.waistTowelObj.group);
      }
      if (ws.pitcherProp && ws.pitcherProp.group && ws.pitcherProp.group.parent) {
        ws.pitcherProp.group.parent.remove(ws.pitcherProp.group);
      }
      if (ws.wipeTowelObj && ws.wipeTowelObj.group && ws.wipeTowelObj.group.parent) {
        ws.wipeTowelObj.group.parent.remove(ws.wipeTowelObj.group);
      }
      if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
        while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
      }
      if (Array.isArray(ws.droplets)) {
        ws.droplets.forEach(dr => { if (dr && dr.mesh) worldGroup.remove(dr.mesh); });
        ws.droplets = [];
      }
      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.stanceRoot) playerLimbs.stanceRoot.position.y = 0;
        if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.x = 0;
        if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.x = 0;
        if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.x = 0;
        if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.x = 0;
        if (playerLimbs.lArm) { playerLimbs.lArm.rotation.x = 0; playerLimbs.lArm.rotation.z = 0; }
        if (playerLimbs.rArm) { playerLimbs.rArm.rotation.x = 0; playerLimbs.rArm.rotation.z = 0; }
        if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = 0;
        if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = 0;
        if (playerLimbs.lWrist) playerLimbs.lWrist.rotation.x = 0;
        if (playerLimbs.rWrist) playerLimbs.rWrist.rotation.x = 0;
        if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0, 0, 0);
      }
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.rotation.x = 0;
        playerGroup.rotation.z = 0;
      }
      if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
    }
    if (miracleActiveFieldEvent.samaritanState) {
      const ss = miracleActiveFieldEvent.samaritanState;
      window.__ep4PlayerEscortSupport = false;
      window.__ep4PlayerEscortPatting = false;
      detachSamaritanTreatmentProps(ss);
      const escortBox = document.getElementById('miracle-samaritan-escort-ui');
      if (escortBox) escortBox.classList.add('hidden');
      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.stanceRoot) playerLimbs.stanceRoot.position.y = 0;
        if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.x = 0;
        if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.x = 0;
        if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.x = 0;
        if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.x = 0;
        if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(0, 0, 0);
        if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(0, 0, 0);
        if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = 0;
        if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = 0;
        if (playerLimbs.lWrist) playerLimbs.lWrist.rotation.x = 0;
        if (playerLimbs.rWrist) playerLimbs.rWrist.rotation.x = 0;
        if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0, 0, 0);
      }
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.rotation.x = 0;
        playerGroup.rotation.z = 0;
      }
      if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
      if (Array.isArray(ss.tempParticles)) {
        ss.tempParticles.forEach(tp => { if (tp && tp.mesh) worldGroup.remove(tp.mesh); });
        ss.tempParticles = [];
      }
      if (window.miracleJerichoInnInfo && window.miracleJerichoInnInfo.patientWrap) {
        window.miracleJerichoInnInfo.patientWrap.visible = true;
      }
    }
    if (miracleActiveFieldEvent.lepersState && Array.isArray(miracleActiveFieldEvent.lepersState.tempParticles)) {
      miracleActiveFieldEvent.lepersState.tempParticles.forEach(tp => { if (tp && tp.mesh) worldGroup.remove(tp.mesh); });
      miracleActiveFieldEvent.lepersState.tempParticles = [];
    }
    if (miracleActiveFieldEvent.childrenState) {
      const cs = miracleActiveFieldEvent.childrenState;
      if (Array.isArray(cs.tempParticles)) {
        cs.tempParticles.forEach(tp => { if (tp && tp.mesh) worldGroup.remove(tp.mesh); });
        cs.tempParticles = [];
      }
      if (Array.isArray(cs.blessingHalos)) {
        cs.blessingHalos.forEach(h => { if (h) worldGroup.remove(h); });
        cs.blessingHalos = [];
      }
      if (miracleActiveFieldEvent.cutsceneType === 'children_blessing') {
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(0, 0, 0);
          if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(0, 0, 0);
          if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.set(0, 0, 0);
          if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(0, 0, 0);
          if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0, 0, 0);
        }
        if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
      }
    }
  }
  if (miracleActiveFieldEvent && miracleActiveFieldEvent.breakfastState) {
    const bs = miracleActiveFieldEvent.breakfastState;
    if (bs.hiddenSpotNpc) bs.hiddenSpotNpc.visible = true;
    needCamSnap = true;
    if (bs.rodMesh && bs.rodMesh.parent) bs.rodMesh.parent.remove(bs.rodMesh);
    const camBar = document.getElementById('cam-bottom-bar');
    if (camBar && bs._prevCamBarDisplay !== undefined) {
      camBar.style.display = bs._prevCamBarDisplay;
    }
    if (playerLimbs) {
      if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.x = 0;
      if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.x = 0;
      if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.x = 0;
      if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.x = 0;
      if (playerLimbs.lArm) {
        playerLimbs.lArm.rotation.x = 0;
        playerLimbs.lArm.rotation.z = 0;
      }
      if (playerLimbs.rArm) {
        playerLimbs.rArm.rotation.x = 0;
        playerLimbs.rArm.rotation.z = 0;
      }
      if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = 0;
      if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = 0;
    }
    if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
    if (bs.returnPos) {
      playerPos.copy(bs.returnPos);
      playerPos.y = getMiracleOpenWorldGroundHeight(playerPos.x, playerPos.z);
      if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
    }
    if (Array.isArray(window.miracleBurntCampfireMeshes)) {
      window.miracleBurntCampfireMeshes.forEach(cf => { if (cf.mesh) cf.mesh.visible = true; });
    }
  }
  // 중풍병자 옥상 망치질 · 4단계 컷신 UI 및 소품 복원 (클리어된 경우 지붕 구멍은 영구 개방 유지!)
  const wasParalyticEvent = Boolean(
    miracleActiveFieldEvent &&
    miracleActiveFieldEvent.spot &&
    miracleActiveFieldEvent.spot.id === 'ev_paralytic'
  );
  const keepParalyticRoofOpen = Boolean(
    miracleActiveFieldEvent && (
      miracleActiveFieldEvent.keepParalyticRoofOpen ||
      (miracleActiveFieldEvent.spot && miracleActiveFieldEvent.spot.completed)
    )
  ) ||
  (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds.has('ev_paralytic')) ||
  (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds.has('mir_paralytic'));

  if (miracleActiveFieldEvent && miracleActiveFieldEvent.roofWorkState) {
    cleanupParalyticRoofWorkProps(miracleActiveFieldEvent);
  }
  if (miracleActiveFieldEvent && miracleActiveFieldEvent.cutsceneType === 'paralytic_roof') {
    const cp = miracleActiveFieldEvent.cutsceneProps || {};
    if (cp._cutsceneEntered) needCamSnap = true;
    if (cp._savedHud) {
      const joyEl = document.getElementById('joystick-zone');
      const camBar = document.getElementById('cam-bottom-bar');
      const actEl = document.getElementById('action-zone');
      if (joyEl) joyEl.style.display = cp._savedHud.joy || 'block';
      if (camBar) camBar.style.display = cp._savedHud.camBar || 'flex';
      if (actEl) actEl.style.display = cp._savedHud.act || 'flex';
    }
    if (cp.blessAura) worldGroup.remove(cp.blessAura);
    if (Array.isArray(cp.sparkles)) {
      cp.sparkles.forEach(sp => { if (sp && sp.mesh) worldGroup.remove(sp.mesh); });
      cp.sparkles = [];
    }
    if (Array.isArray(cp.debris)) {
      cp.debris.forEach(db => { if (db && db.mesh) worldGroup.remove(db.mesh); });
      cp.debris = [];
    }
  }
  if (wasParalyticEvent && window.miracleParalyticHouseInfo) {
    if (typeof window.miracleParalyticHouseInfo.resetInsideJesusPose === 'function') {
      window.miracleParalyticHouseInfo.resetInsideJesusPose();
    }
    if (typeof window.miracleParalyticHouseInfo.setRoofOpened === 'function') {
      window.miracleParalyticHouseInfo.setRoofOpened(Boolean(keepParalyticRoofOpen));
    }
  }
  ['miracle-paralytic-hammer-wrap', 'miracle-paralytic-speech-box'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  // 삭개오 미션 컷신/드래그 UI·돈주머니·동전·컨트롤 복원
  if (miracleActiveFieldEvent && miracleActiveFieldEvent.zacchaeusData) {
    const zd = miracleActiveFieldEvent.zacchaeusData;
    if (zd._cutsceneEntered) needCamSnap = true;
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.rotation.x = 0;
      playerGroup.rotation.z = 0;
    }
    zd.dragging = false;
    zd.dragPointerId = null;
    if (zd._savedHud) {
      const joyEl = document.getElementById('joystick-zone');
      const camBar = document.getElementById('cam-bottom-bar');
      const actEl = document.getElementById('action-zone');
      if (joyEl) joyEl.style.display = zd._savedHud.joy || 'block';
      if (camBar) camBar.style.display = zd._savedHud.camBar || 'flex';
      if (actEl) actEl.style.display = zd._savedHud.act || 'flex';
    }
    if (zd.pouchMesh) worldGroup.remove(zd.pouchMesh);
    if (zd.blessingAura) worldGroup.remove(zd.blessingAura);
    if (Array.isArray(zd.flyingCoins)) {
      zd.flyingCoins.forEach(fc => { if (fc && fc.mesh) worldGroup.remove(fc.mesh); });
      zd.flyingCoins = [];
    }
    if (Array.isArray(zd.sparkles)) {
      zd.sparkles.forEach(sp => { if (sp && sp.mesh) worldGroup.remove(sp.mesh); });
      zd.sparkles = [];
    }
  }
  ['miracle-zacchaeus-ui', 'miracle-zac-drag-layer', 'miracle-zac-pouch-hud', 'miracle-zac-speech-box', 'miracle-zac-descend-btn', 'miracle-zac-pouch-anchor', 'miracle-zac-drag-coin'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  const zacSvg = document.getElementById('miracle-zac-drag-svg');
  if (zacSvg) zacSvg.innerHTML = '';
  miracleWorldMissionObjects.forEach(obj => {
    if (obj.mesh && !obj.keepInWorld) worldGroup.remove(obj.mesh);
    if (obj.label) obj.label.remove();
    if (obj.collider && Array.isArray(colliders)) {
      const ci = colliders.indexOf(obj.collider);
      if (ci >= 0) colliders.splice(ci, 1);
    }
    if (Array.isArray(obj.wallMeshes) && Array.isArray(wallMeshes)) {
      obj.wallMeshes.forEach(wm => {
        const wi = wallMeshes.indexOf(wm);
        if (wi >= 0) wallMeshes.splice(wi, 1);
      });
    }
  });
  miracleWorldMissionObjects = [];
  miracleActiveFieldEvent = null;
  if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
    while (carriedBlockGroup.children.length > 0) {
      carriedBlockGroup.remove(carriedBlockGroup.children[0]);
    }
  }
  const sowerWrap = document.getElementById('miracle-sower-btn-wrap');
  if (sowerWrap) sowerWrap.classList.add('hidden');
  const bfUi = document.getElementById('miracle-breakfast-ui');
  if (bfUi) bfUi.classList.add('hidden');
  if (typeof window.hideMiracleMissionStatusUI === 'function') {
    window.hideMiracleMissionStatusUI();
  }
  syncMiracleSpotMarkersForActiveMission();
  if (needCamSnap && typeof snapCameraToPlayer === 'function') {
    snapCameraToPlayer();
  }
}

window.cancelActiveMiracleFieldEvent = function () {
  if (!miracleActiveFieldEvent) return;
  const evSpot = miracleActiveFieldEvent.spot;
  clearMiracleFieldEventObjects();
  if (evSpot) {
    evSpot._requireLeaveZone = true;
    evSpot._prompted = performance.now();
  }
  playSfx('step');
  showToast('✋ 진행 중인 미션을 포기했어요. 다른 미션이나 스테이지를 자유롭게 선택할 수 있어요!');
};

if (!window.__miracleP1KeyBound) {
  window.__miracleP1KeyBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
    if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
    const fe = (typeof miracleActiveFieldEvent !== 'undefined') ? miracleActiveFieldEvent : null;
    if (!fe) return;

    if (fe.type === 'builder_storm' && fe.builderState && (fe.builderState.phase === 'build_sand' || fe.builderState.phase === 'build_rock')) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        if (fe.builderState.stageCelebrating || fe.builderState.walkTransition) return;
        if (typeof window.setMiracleBuilderHold === 'function') window.setMiracleBuilderHold(true);
        if (typeof window.triggerMiracleBuilderAction === 'function') window.triggerMiracleBuilderAction();
      }
      return;
    }
    if (fe.type === 'palm_parade' && fe.palmState && fe.palmState.phase === 'parade') {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        if (typeof window.triggerMiraclePalmBeat === 'function') window.triggerMiraclePalmBeat();
      }
      return;
    }
    if (fe.type === 'washfeet_service' && fe.washState) {
      const ws = fe.washState;
      if (ws.phase === 'pour_water' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        if (typeof window.triggerMiracleWashFeetBtn === 'function') window.triggerMiracleWashFeetBtn(false);
        return;
      }
      if (ws.phase === 'wipe_drag' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD')) {
        e.preventDefault();
        if (typeof window.triggerMiracleWashFeetBtn === 'function') window.triggerMiracleWashFeetBtn(true);
        return;
      }
    }
    if (fe.type === 'samaritan_care' && fe.samaritanState && fe.samaritanState.phase === 'treat_puzzle' && !e.repeat) {
      const idxMap = { Digit1: 0, Digit2: 1, Digit3: 2 };
      if (idxMap[e.code] !== undefined) {
        const btns = document.querySelectorAll('#miracle-sam-choices button');
        const targetBtn = btns && btns[idxMap[e.code]];
        if (targetBtn) {
          e.preventDefault();
          targetBtn.click();
        }
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (typeof window.setMiracleBuilderHold === 'function') window.setMiracleBuilderHold(false);
    }
  });
  window.addEventListener('blur', () => {
    if (typeof window.setMiracleBuilderHold === 'function') window.setMiracleBuilderHold(false);
  });
}

function createMissionItemMeshByStyle(evSpot) {
  if (evSpot.itemStyle === 'first_aid' && typeof createFirstAidKitMesh === 'function') {
    return createFirstAidKitMesh(1.08);
  }
  if (evSpot.itemStyle === 'seed_basket' && typeof createSeedBasketMesh === 'function') {
    return createSeedBasketMesh(1.12);
  }
  if (evSpot.itemStyle === 'water_amphora' && typeof createWaterFilledAmphoraMesh === 'function') {
    return createWaterFilledAmphoraMesh(0.95);
  }
  if (evSpot.itemStyle === 'folded_towel' && typeof createFoldedTowelMesh === 'function') {
    return createFoldedTowelMesh(1.12);
  }
  if (evSpot.itemStyle === 'palm_branch' && typeof createPalmBranchMesh === 'function') {
    return createPalmBranchMesh(1.08);
  }
  return createLowPolyMesh(new THREE.DodecahedronGeometry(0.44, 0), evSpot.itemColor || '#38bdf8', 0, 0.44, 0);
}

function startMiracleFieldEvent(evSpot) {
  if (miracleActiveFieldEvent && miracleActiveFieldEvent.spot !== evSpot) {
    if (typeof showToast === 'function') showToast('⚠️ 진행 중인 미션을 먼저 완료해 주세요!');
    return;
  }
  clearMiracleFieldEventObjects();
  evSpot._requireLeaveZone = true;

  miracleActiveFieldEvent = {
    spot: evSpot,
    type: evSpot.missionType,
    collected: 0,
    required: evSpot.itemCount || 1,
    carrying: 0,
    items: [],
    laySpots: [],
    targetZone: null,
    escortGroup: null,
    escortFollowers: [],
    crowdGroup: null,
    auraGroup: null,
    messenger: null,
    sheepState: null,
    deliveredCount: 0,
    cutsceneActive: false,
    cutsceneCameraActive: false,
    cutsceneType: null,
    cutscenePhase: null,
    cutsceneTimer: 0,
    cutsceneProps: null
  };

  // 미션 진행 중 다른 모든 미션·스테이지의 발 주변 원형(kneeAura/ring/beam)을 즉시 끔!
  syncMiracleSpotMarkersForActiveMission();

  const cx = evSpot.x;
  const cz = evSpot.z;

  if (evSpot.missionType === 'collect_deliver') {
    const modeNow = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    let count = evSpot.itemCount || 4;
    if (evSpot.id === 'ev_cana') {
      count = (modeNow === 'kinder') ? 3 : (modeNow === 'junior' ? 4 : 6);
    }
    miracleActiveFieldEvent.required = count;
    const usedSpots = [{ x: cx, z: cz, r: 5.5 }];
    const usedRoofHouses = new Set();
    const maxRoofItems = evSpot.allowRooftopSpawn
      ? (evSpot.id === 'ev_cana'
        ? (modeNow === 'kinder' ? 1 : Math.min(2, Math.floor(count / 2)))
        : Math.max(1, Math.min(2, Math.floor(count / 2))))
      : 0;
    let roofItemsPlaced = 0;

    for (let i = 0; i < count; i++) {
      let spawnOpts;
      if (evSpot.spawnMode === 'openworld_wide') {
        spawnOpts = { cx: -4, cz: -52, xMin: -46, xMax: 44, zMin: -84, zMax: -14, minDist: 8, minSpacing: 11.5, avoidList: usedSpots };
      } else if (evSpot.spawnMode === 'town_random') {
        spawnOpts = { cx: 12, cz: 22, minDist: 12, maxDist: 46, minSpacing: 10.5, avoidList: usedSpots };
      } else if (evSpot.spawnMode === 'nearby_buildings') {
        spawnOpts = { cx: -20, cz: 48, minDist: 8, maxDist: 34, minSpacing: 7.5, nearBuildings: true, avoidList: usedSpots };
      } else if (evSpot.spawnMode === 'mountain_slopes') {
        spawnOpts = { cx: 0, cz: 39, mountainSlopes: true, minDist: 28, minSpacing: 14.0, minY: 0.35, avoidList: usedSpots };
      } else if (evSpot.spawnMode === 'builder_random') {
        spawnOpts = { cx: 58, cz: 22, minDist: 9, maxDist: 30, minSpacing: 7.5, avoidList: usedSpots };
      } else {
        spawnOpts = { cx, cz, minDist: 6.5, maxDist: 16.0, minSpacing: 5.0, avoidList: usedSpots };
      }

      // 건물 2층(옥상) 사물 없는 구역에도 미션 아이템 스폰 허용 (계단으로 올라가 획득 가능!)
      let pos = null;
      if (roofItemsPlaced < maxRoofItems && typeof pickSafeRooftopSpawnSpot === 'function') {
        pos = pickSafeRooftopSpawnSpot({
          cx: spawnOpts.cx,
          cz: spawnOpts.cz,
          minDist: 5,
          maxDist: Math.max(46, spawnOpts.maxDist || 56),
          xMin: spawnOpts.xMin,
          xMax: spawnOpts.xMax,
          zMin: spawnOpts.zMin,
          zMax: spawnOpts.zMax,
          avoidList: usedSpots,
          usedHouses: usedRoofHouses
        });
        if (pos) roofItemsPlaced++;
      }
      if (!pos) {
        pos = findSafeOpenWorldOutdoorPos(spawnOpts);
      }
      usedSpots.push({ x: pos.x, z: pos.z, r: spawnOpts.minSpacing || 6.0 });

      const itemGrp = new THREE.Group();
      const itemMesh = createMissionItemMeshByStyle(evSpot);
      const itemRing = new THREE.Mesh(
        new THREE.RingGeometry(0.70, 1.02, 16),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
      );
      itemRing.rotation.x = -Math.PI / 2;
      itemRing.position.y = 0.06;
      itemGrp.add(itemMesh, itemRing);
      itemGrp.position.set(pos.x, pos.y, pos.z);
      worldGroup.add(itemGrp);

      const baseLblText = evSpot.itemLabel || '✨ 미션 물품';
      const lbl = createWorldLabel(pos.isRooftop ? `${baseLblText} (2층 옥상)` : baseLblText);
      lbl.style.opacity = '0';
      const itemObj = {
        mesh: itemGrp,
        pos: new THREE.Vector3(pos.x, pos.y + 0.4, pos.z),
        baseY: pos.y,
        isRooftop: Boolean(pos.isRooftop),
        done: false,
        label: lbl
      };
      miracleWorldMissionObjects.push(itemObj);
      miracleActiveFieldEvent.items.push(itemObj);
    }

    // 배달 목표 지점 설정 (여관 안 병상 / 2층 다락방 실내 / 성문 앞 랜덤 5개 깔기 지점 / 일반)
    if (evSpot.multiRandomLaySpots) {
      const layAvoid = [];
      for (let k = 0; k < count; k++) {
        const lpos = findSafeOpenWorldOutdoorPos({
          cx: 0, cz: 37.5,
          xMin: -8.5, xMax: 8.5, zMin: 31.5, zMax: 42.0,
          minSpacing: 2.5, pad: 1.0, avoidList: layAvoid
        });
        layAvoid.push({ x: lpos.x, z: lpos.z, r: 2.5 });
        const sGrp = new THREE.Group();
        const sRing = new THREE.Mesh(
          new THREE.RingGeometry(0.95, 1.38, 20),
          new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
        );
        sRing.rotation.x = -Math.PI / 2;
        sRing.position.y = 0.08;
        sGrp.add(sRing);
        sGrp.position.set(lpos.x, lpos.y, lpos.z);
        worldGroup.add(sGrp);
        const sLbl = createWorldLabel(`🌿 종려가지 놓는 곳 #${k + 1}`);
        sLbl.style.opacity = '0';
        const spotObj = { mesh: sGrp, ring: sRing, pos: new THREE.Vector3(lpos.x, lpos.y + 0.4, lpos.z), label: sLbl, laid: false };
        miracleWorldMissionObjects.push(spotObj);
        miracleActiveFieldEvent.laySpots.push(spotObj);
      }
      miracleActiveFieldEvent.targetZone = miracleActiveFieldEvent.laySpots[0];
    } else {
      let tx, ty, tz, requireYMatch = false;
      if (evSpot.deliverToInnBed && window.miracleJerichoInnInfo && window.miracleJerichoInnInfo.bedWorldPos) {
        const bp = window.miracleJerichoInnInfo.bedWorldPos;
        tx = bp.x; ty = bp.y; tz = bp.z;
      } else if (evSpot.deliverToUpperRoom && window.miracleUpperRoomInfo && window.miracleUpperRoomInfo.upperRoomCenter) {
        const up = window.miracleUpperRoomInfo.upperRoomCenter;
        tx = up.x; ty = up.y; tz = up.z;
        requireYMatch = true;
      } else {
        tx = cx + (evSpot.targetOffset ? evSpot.targetOffset.x : 0);
        tz = cz + (evSpot.targetOffset ? evSpot.targetOffset.z : -3);
        ty = getMiracleOpenWorldGroundHeight(tx, tz);
      }

      const tGrp = new THREE.Group();
      const tRing = new THREE.Mesh(
        new THREE.RingGeometry(1.35, 1.95, 24),
        new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
      );
      tRing.rotation.x = -Math.PI / 2;
      tRing.position.y = 0.08;
      tGrp.add(tRing);
      tGrp.position.set(tx, ty, tz);
      worldGroup.add(tGrp);

      const tLbl = createWorldLabel(`${evSpot.targetLabel} (0/${count})`);
      tLbl.style.opacity = '0';
      const targetObj = { mesh: tGrp, pos: new THREE.Vector3(tx, ty + 0.5, tz), label: tLbl, goalY: ty, requireYMatch };
      miracleWorldMissionObjects.push(targetObj);
      miracleActiveFieldEvent.targetZone = targetObj;
    }
  } else if (evSpot.missionType === 'sower_farm') {
    // [씨 뿌리기 미니게임: 좋은 땅 만들기]
    // 미션을 다시 시작할 때는 이전에 다 자란 곡식 밭을 모두 초기화하여 처음부터 새로 가꾸도록 처리!
    clearAllMiracleGrowingFields();

    // 1) 산 근처 밭 구역 찾기 → 2) 씨앗 바구니 모으기(레벨별 수량) → 3) 돌 제거 → 4) 가시덤불·잡초 제거 → 5) 땅 고르게 정돈 → 6) 씨앗 뿌리기 버튼!
    const treeList = Array.isArray(window.miracleWorldTreePositions) ? window.miracleWorldTreePositions : [];
    const clearPlots = MIRACLE_SOWER_FARM_CANDIDATES.filter(p =>
      treeList.every(t => Math.hypot(t.x - p.x, t.z - p.z) >= 6.5)
    );
    const plotPool = clearPlots.length > 0 ? clearPlots : MIRACLE_SOWER_FARM_CANDIDATES;
    const pickedPlot = plotPool[Math.floor(Math.random() * plotPool.length)];
    const fx = pickedPlot.x;
    const fz = pickedPlot.z;
    const fy = getMiracleOpenWorldGroundHeight(fx, fz);

    // 반(레벨)별 씨앗 바구니 수량 차별화: 유치부(2) · 유년부(3) · 소년부/타임어택(4)
    const modeKey = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    const seedTotal = (modeKey === 'kinder') ? 2 : (modeKey === 'junior' ? 3 : 4);
    miracleActiveFieldEvent.required = seedTotal;

    const plotGrp = new THREE.Group();
    const soilMat = new THREE.MeshLambertMaterial({ color: 0xa68a64, flatShading: true });
    const soilBed = new THREE.Mesh(createOrganicBoxGeo(7.6, 0.22, 6.4, 881, 0.04, 0.99, 1), soilMat);
    soilBed.position.set(0, 0.08, 0);
    soilBed.receiveShadow = true;
    plotGrp.add(soilBed);

    // 밭 네 모서리 나무 울타리 말뚝 + 탐색용 은은한 빛 링
    [[-3.7, -3.1], [3.7, -3.1], [-3.7, 3.1], [3.7, 3.1]].forEach(([px, pz]) => {
      plotGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.14, 0.92, 5), '#78350f', px, 0.44, pz, true));
    });
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 4.75, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    beaconRing.rotation.x = -Math.PI * 0.5;
    beaconRing.position.y = 0.12;
    plotGrp.add(beaconRing);

    // 밭 안의 돌 5개
    const rocks = [];
    const rockCoords = [[-2.4, -1.9], [2.1, -2.0], [-0.2, 0.1], [-2.2, 1.8], [2.3, 1.6]];
    rockCoords.forEach(([rx, rz], i) => {
      const rMesh = createLowPolyMesh(
        new THREE.DodecahedronGeometry(0.46 + (i % 2) * 0.10, 0),
        i % 2 === 0 ? '#94a3b8' : '#78716c',
        rx, 0.34, rz, true
      );
      rMesh.scale.set(1.2, 0.78, 1.05);
      rMesh.rotation.y = i * 1.1;
      plotGrp.add(rMesh);
      rocks.push({ mesh: rMesh, wx: fx + rx, wz: fz + rz, cleared: false });
    });

    // 밭 안의 가시덤불과 잡초 6개 (1세기 이스라엘 3종 가시 식물: 가시넝쿨·가시버넷·들엉겅퀴)
    const thorns = [];
    const thornCoords = [[-1.3, -2.2], [0.9, -1.4], [-2.7, 0.2], [2.7, -0.3], [-1.0, 2.2], [1.4, 2.1]];
    const thornVariants = ['bramble', 'burnet', 'thistle'];
    thornCoords.forEach(([tx, tz], i) => {
      let tGrp;
      if (typeof window.createIsraelThornyFloraMesh === 'function') {
        tGrp = window.createIsraelThornyFloraMesh(thornVariants[i % 3], 410 + i * 29, 0.92);
        tGrp.position.set(tx, 0.14, tz);
      } else {
        tGrp = new THREE.Group();
        const bush = createLowPolyMesh(new THREE.DodecahedronGeometry(0.42, 0), i % 2 === 0 ? '#3f6212' : '#4d7c0f', 0, 0.32, 0, true);
        bush.scale.set(1.15, 0.85, 1.15);
        const spike1 = createLowPolyMesh(new THREE.ConeGeometry(0.10, 0.62, 4), '#713f12', -0.16, 0.52, 0.08, false);
        spike1.rotation.z = 0.38;
        const spike2 = createLowPolyMesh(new THREE.ConeGeometry(0.09, 0.56, 4), '#854d0e', 0.18, 0.48, -0.10, false);
        spike2.rotation.z = -0.42;
        const weed = createLowPolyMesh(new THREE.ConeGeometry(0.13, 0.55, 4), '#65a30d', 0.02, 0.44, 0.14, false);
        tGrp.add(bush, spike1, spike2, weed);
        tGrp.position.set(tx, 0.12, tz);
      }
      plotGrp.add(tGrp);
      thorns.push({ mesh: tGrp, wx: fx + tx, wz: fz + tz, cleared: false });
    });

    // 울퉁불퉁한 흙덩이 4줄(밟아서 정돈하면 고운 옥토 이랑으로 변신!)
    const mounds = [];
    const furrowZList = [-2.0, -0.68, 0.68, 2.0];
    furrowZList.forEach((mz, i) => {
      const mx = (i % 2 === 0 ? -0.4 : 0.4);
      const roughGrp = new THREE.Group();
      for (let b = -2; b <= 2; b++) {
        const lump = createLowPolyMesh(
          new THREE.DodecahedronGeometry(0.32 + Math.abs(b % 2) * 0.08, 0),
          '#8c6d46', b * 1.1, 0.24, (b % 2) * 0.14, false
        );
        lump.scale.set(1.2, 0.62, 1.0);
        roughGrp.add(lump);
      }
      roughGrp.position.set(0, 0.08, mz);
      plotGrp.add(roughGrp);

      // 정돈 완료 후 드러나는 고운 옥토 이랑
      const neatRidge = createLowPolyMesh(
        createOrganicBoxGeo(6.4, 0.18, 0.72, 960 + i, 0.03, 0.96, 1),
        '#4a2e16', 0, 0.20, mz, false
      );
      neatRidge.visible = false;
      plotGrp.add(neatRidge);

      mounds.push({ roughGrp, neatRidge, wx: fx + mx, wz: fz + mz, leveled: false });
    });

    plotGrp.position.set(fx, fy, fz);
    worldGroup.add(plotGrp);

    const plotLbl = createWorldLabel(`⛰️ ${pickedPlot.areaName} 밭 구역 (다가가 확인!)`);
    plotLbl.style.opacity = '0';
    const plotObj = { mesh: plotGrp, pos: new THREE.Vector3(fx, fy + 0.9, fz), label: plotLbl };
    miracleWorldMissionObjects.push(plotObj);

    // 2단계에서 표시될 씨앗 바구니들 사전 배치 (건물 2층 옥상 스폰 포함!)
    const seedBaskets = [];
    const usedSeedSpots = [{ x: fx, z: fz, r: 9.0 }, { x: cx, z: cz, r: 5.5 }];
    const usedSeedHouses = new Set();
    let roofSeedPlaced = 0;

    for (let s = 0; s < seedTotal; s++) {
      let spos = null;
      if (roofSeedPlaced < 1 && typeof pickSafeRooftopSpawnSpot === 'function') {
        spos = pickSafeRooftopSpawnSpot({
          cx: fx * 0.5,
          cz: fz * 0.5,
          minDist: 6,
          maxDist: 68,
          avoidList: usedSeedSpots,
          usedHouses: usedSeedHouses
        });
        if (spos) roofSeedPlaced++;
      }
      if (!spos) {
        spos = findSafeOpenWorldOutdoorPos({
          cx: fx,
          cz: fz,
          minDist: 10,
          maxDist: 44,
          minSpacing: 8.5,
          avoidList: usedSeedSpots
        });
      }
      usedSeedSpots.push({ x: spos.x, z: spos.z, r: 8.0 });

      const bGrp = new THREE.Group();
      const bMesh = (typeof createSeedBasketMesh === 'function')
        ? createSeedBasketMesh(1.12)
        : createLowPolyMesh(new THREE.DodecahedronGeometry(0.45, 0), '#fde047', 0, 0.45, 0);
      const bRing = new THREE.Mesh(
        new THREE.RingGeometry(0.70, 1.02, 16),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
      );
      bRing.rotation.x = -Math.PI * 0.5;
      bRing.position.y = 0.06;
      bGrp.add(bMesh, bRing);
      bGrp.position.set(spos.x, spos.y, spos.z);
      bGrp.visible = false; // 1단계(밭 찾기) 완료 후 활성화!
      worldGroup.add(bGrp);

      const bLbl = createWorldLabel(spos.isRooftop ? '🧺 씨앗 바구니 (2층 옥상)' : '🧺 씨앗 바구니');
      bLbl.style.opacity = '0';
      const bObj = {
        mesh: bGrp,
        pos: new THREE.Vector3(spos.x, spos.y + 0.45, spos.z),
        baseY: spos.y,
        isRooftop: Boolean(spos.isRooftop),
        done: false,
        label: bLbl
      };
      miracleWorldMissionObjects.push(bObj);
      seedBaskets.push(bObj);
    }

    miracleActiveFieldEvent.sowerState = {
      phase: 'find_field',
      areaName: pickedPlot.areaName,
      fx, fy, fz,
      plotGrp,
      soilMat,
      beaconRing,
      plotLbl,
      seedTotal,
      seedsCollected: 0,
      seedBaskets,
      rocks,
      rocksCleared: 0,
      thorns,
      thornsCleared: 0,
      mounds,
      moundsLeveled: 0,
      sowTimer: 0,
      seedParticles: []
    };
    miracleActiveFieldEvent.targetZone = plotObj;
  } else if (evSpot.missionType === 'mustard_grow') {
    // [겨자씨 비유 미니게임: 아주 작은 겨자씨 찾기 → 심기 → 물 찾아 붓기 → 5분 관목 성장]
    const hadMustardDoneBefore = Boolean(
      evSpot.completed ||
      (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds.has('par_mustard')) ||
      (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds.has('par_mustard'))
    );
    clearAllMiracleMustardShrubs({ markClearedForReplay: hadMustardDoneBefore });
    evSpot._treeGrown = false;

    const fx = cx + (evSpot.targetOffset ? evSpot.targetOffset.x : 4);
    const fz = cz + (evSpot.targetOffset ? evSpot.targetOffset.z : 0);
    const fy = getMiracleOpenWorldGroundHeight(fx, fz);

    // 1) 돌 테두리 흙밭 생성
    const plotGrp = new THREE.Group();
    const soilMat = new THREE.MeshPhongMaterial({ color: 0xa68a64, flatShading: true, shininess: 0, specular: 0x000000 });
    const soilMound = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.66, 0.24, 10), soilMat);
    soilMound.position.set(0, 0.11, 0);
    soilMound.receiveShadow = true;
    plotGrp.add(soilMound);

    for (let p = 0; p < 10; p++) {
      const ang = (p / 10) * Math.PI * 2 + 0.18;
      const pr = 1.56 + (p % 2) * 0.07;
      const stone = createLowPolyMesh(
        new THREE.DodecahedronGeometry(0.22 + (p % 3) * 0.03, 0),
        p % 2 === 0 ? '#94a3b8' : '#a8a29e',
        Math.cos(ang) * pr, 0.12, Math.sin(ang) * pr, false
      );
      stone.scale.set(1.22, 0.56, 0.95);
      stone.rotation.y = ang + p * 0.4;
      plotGrp.add(stone);
    }

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.25, 24),
      new THREE.MeshBasicMaterial({ color: 0xa3e635, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    beaconRing.rotation.x = -Math.PI * 0.5;
    beaconRing.position.y = 0.08;
    plotGrp.add(beaconRing);

    const plantedSeedMesh = createLowPolyMesh(new THREE.IcosahedronGeometry(0.085, 0), '#5c3a14', 0, 0.25, 0, false);
    plantedSeedMesh.visible = false;
    plotGrp.add(plantedSeedMesh);

    const tinySproutGrp = new THREE.Group();
    tinySproutGrp.position.set(0, 0.22, 0);
    const spStem = createLowPolyMesh(new THREE.CylinderGeometry(0.03, 0.045, 0.34, 5), '#84cc16', 0, 0.17, 0, false);
    const spLeafL = createLowPolyMesh(new THREE.DodecahedronGeometry(0.14, 0), '#4ade80', -0.11, 0.30, 0, false);
    spLeafL.scale.set(1.4, 0.32, 0.9);
    spLeafL.rotation.z = 0.26;
    const spLeafR = createLowPolyMesh(new THREE.DodecahedronGeometry(0.14, 0), '#84cc16', 0.11, 0.30, 0.02, false);
    spLeafR.scale.set(1.4, 0.32, 0.9);
    spLeafR.rotation.z = -0.26;
    tinySproutGrp.add(spStem, spLeafL, spLeafR);
    tinySproutGrp.scale.setScalar(0.01);
    tinySproutGrp.visible = false;
    plotGrp.add(tinySproutGrp);

    plotGrp.position.set(fx, fy, fz);
    worldGroup.add(plotGrp);

    const plotLbl = createWorldLabel('🌱 겨자씨를 심을 흙밭');
    plotLbl.style.opacity = '0';
    const plotObj = { mesh: plotGrp, pos: new THREE.Vector3(fx, fy + 0.8, fz), label: plotLbl };
    miracleWorldMissionObjects.push(plotObj);

    // 2) 아주 작은 겨자씨 1알 + 찾기 쉬운 주변 황금빛 강조 표식 생성
    const seedPos = findSafeOpenWorldOutdoorPos({
      cx, cz, minDist: 10, maxDist: 26, minSpacing: 5.5,
      avoidList: [{ x: cx, z: cz, r: 5.0 }, { x: fx, z: fz, r: 6.5 }]
    });
    const seedGrp = new THREE.Group();
    const basePad = createLowPolyMesh(new THREE.CylinderGeometry(0.18, 0.22, 0.035, 7), '#e7dcc8', 0, 0.02, 0, false);
    const tinySeed = createLowPolyMesh(new THREE.IcosahedronGeometry(0.075, 0), '#5c3a14', 0, 0.095, 0, false);
    const seedInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.64, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    seedInnerRing.rotation.x = -Math.PI * 0.5;
    seedInnerRing.position.y = 0.055;

    const seedOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.08, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    seedOuterRing.rotation.x = -Math.PI * 0.5;
    seedOuterRing.position.y = 0.045;

    const seedBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.50, 4.8, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    seedBeam.position.y = 2.4;

    const seedPointer = new THREE.Group();
    seedPointer.position.y = 1.55;
    const pCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.46, 4),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    pCone.rotation.x = Math.PI;
    const pHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.045, 5, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    pHalo.rotation.x = Math.PI * 0.5;
    pHalo.position.y = 0.14;
    seedPointer.add(pCone, pHalo);

    const seedSparkles = [];
    for (let k = 0; k < 5; k++) {
      const spMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xfef08a : 0xfacc15 })
      );
      seedGrp.add(spMesh);
      seedSparkles.push({ mesh: spMesh, phase: (k / 5) * Math.PI * 2 });
    }

    seedGrp.add(basePad, tinySeed, seedInnerRing, seedOuterRing, seedBeam, seedPointer);
    seedGrp.position.set(seedPos.x, seedPos.y, seedPos.z);
    worldGroup.add(seedGrp);

    const seedLbl = createWorldLabel('🔍 아주 작은 겨자씨 (여기 있어요!)');
    seedLbl.style.opacity = '0';
    const seedObj = {
      mesh: seedGrp,
      pos: new THREE.Vector3(seedPos.x, seedPos.y + 0.55, seedPos.z),
      baseY: seedPos.y,
      done: false,
      label: seedLbl
    };
    miracleWorldMissionObjects.push(seedObj);

    // 3) 맑은 물 항아리 생성 (2단계 심기 완료 시 활성화)
    const waterPos = findSafeOpenWorldOutdoorPos({
      cx: fx, cz: fz, minDist: 12, maxDist: 30, minSpacing: 6.5,
      avoidList: [
        { x: cx, z: cz, r: 5.5 },
        { x: fx, z: fz, r: 7.0 },
        { x: seedPos.x, z: seedPos.z, r: 7.0 }
      ]
    });
    const waterGrp = new THREE.Group();
    const wJar = (typeof createWaterFilledAmphoraMesh === 'function')
      ? createWaterFilledAmphoraMesh(1.08)
      : createLowPolyMesh(new THREE.DodecahedronGeometry(0.45, 0), '#38bdf8', 0, 0.45, 0);
    const wRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.08, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    wRing.rotation.x = -Math.PI * 0.5;
    wRing.position.y = 0.06;
    const wBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.44, 3.8, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    wBeam.position.y = 1.9;
    waterGrp.add(wJar, wRing, wBeam);
    waterGrp.position.set(waterPos.x, waterPos.y, waterPos.z);
    waterGrp.visible = false;
    worldGroup.add(waterGrp);

    const waterLbl = createWorldLabel('💧 맑은 물 항아리');
    waterLbl.style.opacity = '0';
    const waterObj = {
      mesh: waterGrp,
      pos: new THREE.Vector3(waterPos.x, waterPos.y + 0.65, waterPos.z),
      baseY: waterPos.y,
      done: false,
      label: waterLbl
    };
    miracleWorldMissionObjects.push(waterObj);

    miracleActiveFieldEvent.mustardState = {
      phase: 'find_seed',
      fx, fy, fz,
      plotGrp,
      soilMat,
      beaconRing,
      plotLbl,
      plantedSeedMesh,
      tinySproutGrp,
      seedObj,
      seedSparkles,
      seedOuterRing,
      seedPointer,
      waterObj,
      pourTimer: 0,
      pourJarMesh: null,
      waterParticles: []
    };
    miracleActiveFieldEvent.targetZone = plotObj;
  } else if (evSpot.missionType === 'escort_guide') {
    const eGrp = new THREE.Group();
    const startZ = cz + 1.5;
    const startY = (typeof window.getMiracleNpcSupportY === 'function')
      ? window.getMiracleNpcSupportY(cx, startZ, getMiracleOpenWorldGroundHeight(cx, startZ) + 0.6, 1.35)
      : getMiracleOpenWorldGroundHeight(cx, startZ);
    miracleActiveFieldEvent.escortFollowers = [];

    if (evSpot.escortType === 'stretcher') {
      if (evSpot.id === 'ev_paralytic' && window.miracleParalyticHouseInfo) {
        if (typeof window.miracleParalyticHouseInfo.setRoofOpened === 'function') {
          window.miracleParalyticHouseInfo.setRoofOpened(false);
        }
        if (typeof window.miracleParalyticHouseInfo.resetInsideJesusPose === 'function') {
          window.miracleParalyticHouseInfo.resetInsideJesusPose();
        }
      }
      // 시작 지점 NPC는 운반 컷신 중복 방지를 위해 미션 중 임시 숨김
      if (evSpot.npcMesh) {
        miracleActiveFieldEvent.hiddenSpotNpc = evSpot.npcMesh;
        evSpot.npcMesh.visible = false;
      }

      // 2인 앞·뒤 1열 들것 운반 (레퍼런스 이미지 기반 갈대 직조 매트 + 목재 프레임 + X자 밧줄 결속 + 롤 베개)
      const stretcherMesh = (typeof window.createParalyticStretcherMesh === 'function')
        ? window.createParalyticStretcherMesh()
        : createLowPolyMesh(new THREE.BoxGeometry(0.98, 0.14, 1.96), '#b45309', 0, 0.22, 0, true);

      // 앞 1명(z=+1.45), 뒤 1명(z=-1.45) — 서로 다른 보행 위상으로 자연스러운 보행 연출
      const fBack  = createLowPolyPersonMesh('disciple', 1); fBack.position.set(0, 0, -1.45);
      const fFront = createLowPolyPersonMesh('disciple', 2); fFront.position.set(0, 0,  1.45);
      if (fBack.userData) fBack.userData.walkPhase = 0;
      if (fFront.userData) fFront.userData.walkPhase = Math.PI * 0.35;

      // 5면 턴어라운드 중풍병자 전용 캐릭터 (rotation.x = -PI/2 → 머리 -Z 베개 쪽, 발 +Z 쪽, 배 위 양손 포갬)
      const patient = createLowPolyPersonMesh('paralytic', 0);
      patient.userData._standScale = patient.scale.x;
      patient.scale.multiplyScalar(0.80);
      patient.rotation.set(-Math.PI * 0.5, 0, 0);
      patient.position.set(0, 0.39, 0.78);
      if (typeof window.setParalyticLyingPose === 'function') {
        window.setParalyticLyingPose(patient, true);
      }

      const stretcherOnly = new THREE.Group();
      stretcherOnly.add(stretcherMesh, patient);
      stretcherOnly.position.y = 0.66;
      eGrp.add(stretcherOnly, fBack, fFront);

      const friendSpecs = [
        { mesh: fBack,  fb: -1, cutSide: -1, cutFb: 1 },
        { mesh: fFront, fb:  1, cutSide:  1, cutFb: 1 }
      ];
      if (fBack.userData) {
        if (fBack.userData.lArm) { fBack.userData.lArm.rotation.x = -0.62; fBack.userData.lArm.rotation.z = -0.14; }
        if (fBack.userData.rArm) { fBack.userData.rArm.rotation.x = -0.62; fBack.userData.rArm.rotation.z =  0.14; }
      }
      if (fFront.userData) {
        if (fFront.userData.lArm) { fFront.userData.lArm.rotation.x = 0.34; fFront.userData.lArm.rotation.z = -0.14; }
        if (fFront.userData.rArm) { fFront.userData.rArm.rotation.x = 0.34; fFront.userData.rArm.rotation.z =  0.14; }
      }

      eGrp.userData = {
        stretcherOnly,
        stretcherMesh,
        poleLocalY: 0.22,
        friends: [fBack, fFront],
        friendSpecs,
        patient,
        raiseBlend: 0,
        curHeading: 0,
        curStretchY: 0.66,
        curStretchPitch: 0,
        smoothSpd: 0,
        isMoving: false
      };
    } else if (evSpot.escortType === 'children') {
      const addChildFollower = (idx, sideOff, backOff, startDist, stopDist) => {
        const ch = createLowPolyPersonMesh('child', idx);
        const fx = cx + sideOff;
        const fz = startZ + (idx === 1 ? 0 : 0.2);
        const fy = (typeof window.getMiracleNpcSupportY === 'function')
          ? window.getMiracleNpcSupportY(fx, fz, startY + 0.6, 1.35)
          : getMiracleOpenWorldGroundHeight(fx, fz);
        ch.position.set(fx, fy, fz);
        worldGroup.add(ch);
        miracleWorldMissionObjects.push({ mesh: ch });
        miracleActiveFieldEvent.escortFollowers.push({
          mesh: ch,
          sideOff,
          backOff,
          strideFactor: 2.05,
          legAmp: 0.68,
          armAmp: 0.60,
          startDist,
          stopDist,
          curHeading: 0,
          isWalking: false
        });
      };
      addChildFollower(1, -0.74, 1.72, 1.00, 0.42);
      addChildFollower(2,  0.74, 2.22, 1.05, 0.45);
    } else if (evSpot.escortType === 'emmaus' && evSpot.npcMesh) {
      // [엠마오 제자 미션] 원래 서 있던 두 제자(글로바 + 친구) 본인이 독립 접지·보행으로 동행하고 완료 후 제자리로 걸어 귀가!
      const reusedList = [];
      const attachOriginal = (npcMesh, fx, fz, sideOff, backOff, homeX, homeZ) => {
        if (!npcMesh) return;
        reclaimReturningNpc(npcMesh);
        reusedList.push({
          mesh: npcMesh,
          origParent: npcMesh.parent,
          origLocalPos: npcMesh.position.clone(),
          origRotY: npcMesh.rotation.y,
          homeWorldX: homeX,
          homeWorldZ: homeZ
        });
        const fy = (typeof window.getMiracleNpcSupportY === 'function')
          ? window.getMiracleNpcSupportY(fx, fz, startY + 0.6, 1.35)
          : getMiracleOpenWorldGroundHeight(fx, fz);
        worldGroup.add(npcMesh);
        npcMesh.position.set(fx, fy, fz);
        npcMesh.rotation.y = 0;
        miracleActiveFieldEvent.escortFollowers.push({
          mesh: npcMesh,
          sideOff,
          backOff,
          strideFactor: 1.65,
          legAmp: 0.60,
          armAmp: 0.52,
          startDist: 1.15,
          stopDist: 0.50,
          curHeading: 0,
          isWalking: false
        });
      };
      attachOriginal(evSpot.npcMesh, cx - 0.65, startZ, -0.78, 1.85, cx, cz);
      if (evSpot.companionNpc) {
        attachOriginal(evSpot.companionNpc, cx + 0.65, startZ - 0.15, 0.78, 2.35, cx + 1.05, cz - 0.25);
      } else {
        const d2 = createLowPolyPersonMesh('disciple', 4);
        const fx = cx + 0.65;
        const fy = (typeof window.getMiracleNpcSupportY === 'function')
          ? window.getMiracleNpcSupportY(fx, startZ, startY + 0.6, 1.35)
          : getMiracleOpenWorldGroundHeight(fx, startZ);
        d2.position.set(fx, fy, startZ);
        worldGroup.add(d2);
        miracleWorldMissionObjects.push({ mesh: d2 });
        miracleActiveFieldEvent.escortFollowers.push({
          mesh: d2,
          sideOff: 0.78,
          backOff: 2.35,
          strideFactor: 1.65,
          legAmp: 0.60,
          armAmp: 0.52,
          startDist: 1.15,
          stopDist: 0.50,
          curHeading: 0,
          isWalking: false
        });
      }
      miracleActiveFieldEvent.reusedEscortNpcs = reusedList;
    } else {
      [-0.74, 0.74].forEach((sideOff, idx) => {
        const d = createLowPolyPersonMesh('disciple', 3 + idx);
        const fx = cx + sideOff;
        const fy = (typeof window.getMiracleNpcSupportY === 'function')
          ? window.getMiracleNpcSupportY(fx, startZ, startY + 0.6, 1.35)
          : getMiracleOpenWorldGroundHeight(fx, startZ);
        d.position.set(fx, fy, startZ);
        worldGroup.add(d);
        miracleWorldMissionObjects.push({ mesh: d });
        miracleActiveFieldEvent.escortFollowers.push({
          mesh: d,
          sideOff,
          backOff: idx === 0 ? 1.85 : 2.35,
          strideFactor: 1.65,
          legAmp: 0.60,
          armAmp: 0.52,
          startDist: 1.10,
          stopDist: 0.45,
          curHeading: 0,
          isWalking: false
        });
      });
    }

    eGrp.position.set(cx, startY, startZ);
    worldGroup.add(eGrp);
    const eLbl = createWorldLabel('👣 동행 중 (목적지까지 함께 걸어가세요!)');
    miracleWorldMissionObjects.push({ mesh: eGrp, label: eLbl });
    miracleActiveFieldEvent.escortGroup = { mesh: eGrp, label: eLbl };

    let gx = evSpot.goalPos.x;
    let gz = evSpot.goalPos.z;
    let gy = evSpot.goalPos.y
      ? (getMiracleOpenWorldGroundHeight(gx, gz) + evSpot.goalPos.y)
      : getMiracleOpenWorldGroundHeight(gx, gz);

    // [어린이 인도 미션] 360° 주변이 탁 트인 실제 나무 중 상위 후보를 랜덤 선정해 예수님 + 빛나는 오라 배치!
    let pickedTreePos = null;
    if (evSpot.randomTreeGoal && Array.isArray(window.miracleWorldTreePositions) && window.miracleWorldTreePositions.length > 0) {
      const candidates = window.miracleWorldTreePositions.filter(t => {
        const dist = Math.hypot(t.x - cx, t.z - cz);
        if (dist < 26 || dist > 48) return false;
        const shoreX = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(t.z) : -92;
        if (t.x < shoreX + 6 || t.x > 96 || Math.abs(t.z) > 95) return false;
        return true;
      });
      const fallbackCandidates = candidates.length > 0 ? candidates : window.miracleWorldTreePositions.filter(t => {
        const dist = Math.hypot(t.x - cx, t.z - cz);
        return dist >= 22 && dist <= 60;
      });
      const pool = fallbackCandidates.length > 0 ? fallbackCandidates : window.miracleWorldTreePositions;
      const scored = [];
      const evalCount = Math.min(pool.length, 28);
      for (let ei = 0; ei < evalCount; ei++) {
        const tree = (pool.length <= 28) ? pool[ei] : pool[Math.floor(Math.random() * pool.length)];
        let shadePt = null;
        for (let aIdx = 0; aIdx < 8; aIdx++) {
          const ang = (aIdx / 8) * Math.PI * 2;
          const ox = tree.x + Math.cos(ang) * 1.85;
          const oz = tree.z + Math.sin(ang) * 1.85;
          if (isPointOutsideAllBuildings(ox, oz, 0.9)) {
            shadePt = { x: ox, z: oz, y: getMiracleOpenWorldGroundHeight(ox, oz) };
            break;
          }
        }
        if (!shadePt) continue;
        // 반경 6.5m · 12.5m 12방위(360°) 개방도 점수 계산
        let openScore = 0;
        for (let si = 0; si < 12; si++) {
          const sa = (si / 12) * Math.PI * 2;
          [6.5, 12.5].forEach(sr => {
            const px = shadePt.x + Math.cos(sa) * sr;
            const pz = shadePt.z + Math.sin(sa) * sr;
            const sx = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(pz) : -92;
            if (px > sx + 4.5 && px < 97 && Math.abs(pz) < 96 && isPointOutsideAllBuildings(px, pz, 0.9)) {
              openScore++;
            }
          });
        }
        scored.push({ shadePt, treePos: { x: tree.x, z: tree.z }, openScore });
      }
      if (scored.length > 0) {
        scored.sort((a, b) => b.openScore - a.openScore);
        const topPick = scored[Math.floor(Math.random() * Math.min(3, scored.length))];
        gx = topPick.shadePt.x;
        gz = topPick.shadePt.z;
        gy = topPick.shadePt.y;
        pickedTreePos = topPick.treePos;
      }
    }

    // [엠마오 두 제자 미션] 매번 안전한 야외 랜덤 위치에 부활하신 예수님과 엠마오 식탁 배치!
    if (evSpot.randomEmmausGoal) {
      const emPos = findSafeOpenWorldOutdoorPos({
        cx: -42, cz: 36,
        minDist: 18, maxDist: 48,
        pad: 2.2
      });
      gx = emPos.x;
      gz = emPos.z;
      gy = emPos.y;
    }

    const gGrp = new THREE.Group();
    if ((evSpot.randomTreeGoal || evSpot.randomEmmausGoal) && typeof createGoldenAuraGroup === 'function') {
      const aura = createGoldenAuraGroup(0xfde047, 2.05);
      gGrp.add(aura);
      miracleActiveFieldEvent.auraGroup = aura;
    } else {
      const gRing = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.3, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      gRing.rotation.x = -Math.PI / 2;
      gRing.position.y = 0.1;
      gGrp.add(gRing);
    }
    let goalJesusMesh = null;
    if (!evSpot.noRooftopJesus) {
      goalJesusMesh = createLowPolyPersonMesh('jesus', 0);
      if (evSpot.id === 'ev_children') {
        goalJesusMesh.autoUpdate = false;
        if (Array.isArray(goalJesusMesh.levels)) {
          goalJesusMesh.levels.forEach((lv, li) => { if (lv && lv.object) lv.object.visible = (li === 0); });
        }
      }
      gGrp.add(goalJesusMesh);
    }
    if (evSpot.randomEmmausGoal && typeof createEmmausTableMesh === 'function') {
      const emTable = createEmmausTableMesh(0.92);
      emTable.position.set(1.55, 0, 0.35);
      gGrp.add(emTable);
    }
    gGrp.position.set(gx, gy, gz);
    worldGroup.add(gGrp);

    const gLbl = createWorldLabel(evSpot.goalLabel);
    gLbl.style.opacity = '0';
    const targetObj = { mesh: gGrp, pos: new THREE.Vector3(gx, gy + 0.5, gz), label: gLbl, goalY: gy };
    miracleWorldMissionObjects.push(targetObj);
    miracleActiveFieldEvent.targetZone = targetObj;

    // [어린이 축복 미션] 예수님 주변 동심원 순찰 제자단 (전 레벨 유치 기준 12명 2겹 통일)
    if (evSpot.id === 'ev_children') {
      const modeNow = 'kinder';
      const ringConfigs = [
        { r: 6.2, count: 5, dir:  1, omega: 0.34, wobbleAmp: 0.45 },
        { r: 12.2, count: 7, dir: -1, omega: 0.30, wobbleAmp: 0.65 }
      ];
      const bRad = 1.85;
      const pushDist = 5.5;
      const namedPresets = ['peter', 'james', 'john'];
      const blockers = [];
      let globalIdx = 0;

      ringConfigs.forEach((ring, ringIdx) => {
        const phaseOffset = ringIdx * 0.62;
        for (let ci = 0; ci < ring.count; ci++) {
          const baseAngle = phaseOffset + (ci / ring.count) * Math.PI * 2;
          let ix = gx + Math.cos(baseAngle) * ring.r;
          let iz = gz + Math.sin(baseAngle) * ring.r;
          if (typeof findSafeOpenWorldOutdoorPoint === 'function' && !isPointOutsideAllBuildings(ix, iz, 0.85)) {
            const safePt = findSafeOpenWorldOutdoorPoint(ix, iz, 0.9);
            ix = safePt.x;
            iz = safePt.z;
          }
          const by = getMiracleOpenWorldGroundHeight(ix, iz);
          const preset = (globalIdx < namedPresets.length) ? namedPresets[globalIdx] : 'disciple';
          const disc = createLowPolyPersonMesh(preset, globalIdx);
          disc.position.set(ix, by, iz);

          const ringMesh = new THREE.Mesh(
            new THREE.RingGeometry(bRad - 0.24, bRad, 22),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.40 })
          );
          ringMesh.rotation.x = -Math.PI * 0.5;
          ringMesh.position.y = 0.08;
          disc.add(ringMesh);
          worldGroup.add(disc);

          const bLbl = createWorldLabel('✋ 제자 (피해서 가요!)');
          bLbl.style.fontSize = '11px';
          bLbl.style.opacity = '0';
          miracleWorldMissionObjects.push({ mesh: disc, label: bLbl });

          blockers.push({
            mesh: disc,
            ringMesh,
            label: bLbl,
            baseAngle,
            angle: baseAngle,
            ringR: ring.r,
            dir: ring.dir,
            omega: ring.omega,
            wobbleAmp: ring.wobbleAmp,
            wobblePhase: globalIdx * 1.37,
            rad: bRad,
            prevX: ix,
            prevZ: iz,
            heading: baseAngle + (ring.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
            stopWaveTimer: 0,
            ringIdx
          });
          globalIdx++;
        }
      });

      miracleActiveFieldEvent.childrenState = {
        blockers,
        jesusMesh: goalJesusMesh,
        treePos: pickedTreePos,
        modeNow,
        pushDist,
        hitCount: 0,
        bumpCooldown: 0,
        lagToastCooldown: 0,
        knockback: null,
        blessingHalos: [],
        tempParticles: []
      };
    }

    // [중풍병자 미션] 옥상 착지 지점 및 옥상 대기 2명의 친구 배치 (집 천장 개방 구멍 좌표 기준 정합)
    if (evSpot.id === 'ev_paralytic') {
      const hInfo = window.miracleParalyticHouseInfo;
      const holeX = hInfo ? hInfo.holeWorldPos.x : (gx - 0.98);
      const holeZ = hInfo ? hInfo.holeWorldPos.z : (gz + 0.15);
      const roofY = hInfo ? hInfo.roofTopY : gy;
      gx = holeX + 1.55;
      gz = holeZ;
      gy = roofY;
      gGrp.position.set(gx, gy, gz);
      targetObj.pos.set(gx, gy + 0.5, gz);
      targetObj.goalY = gy;

      const roofFriends = [];
      [
        { x: holeX - 1.32, z: holeZ - 1.25, side: -1, idx: 3, phase: 0.4 },
        { x: holeX + 1.32, z: holeZ - 1.25, side:  1, idx: 4, phase: 1.7 }
      ].forEach(spec => {
        const rfY = (typeof window.getMiracleNpcSupportY === 'function')
          ? window.getMiracleNpcSupportY(spec.x, spec.z, gy + 0.5, 1.5)
          : gy;
        const rfMesh = createLowPolyPersonMesh('disciple', spec.idx);
        rfMesh.position.set(spec.x, rfY, spec.z);
        rfMesh.rotation.y = Math.atan2(1.5, 2.8); // 계단 입구 방향을 바라보며 대기
        worldGroup.add(rfMesh);
        miracleWorldMissionObjects.push({ mesh: rfMesh });
        roofFriends.push({
          mesh: rfMesh,
          side: spec.side,
          slotX: spec.x,
          slotZ: spec.z,
          baseY: rfY,
          heading: rfMesh.rotation.y,
          phase: spec.phase
        });
      });
      miracleActiveFieldEvent.rooftopFriends = roofFriends;
    }
  } else if (evSpot.missionType === 'follow_messenger') {
    // [우물가의 여인] 마을 캐릭터 3명을 매번 랜덤 선택 → 여인이 3명에게 소식을 전하러 걸어갈 때 따라가기!
    let startWX = cx, startWZ = cz;
    if (!isPointOutsideAllBuildings(startWX, startWZ, 0.72)) {
      const clearStart = findSafeOpenWorldOutdoorPos({ cx: cx + 1.2, cz, minDist: 0.2, maxDist: 4.0, pad: 0.85 });
      startWX = clearStart.x;
      startWZ = clearStart.z;
    }
    const isReachableFromWell = (tx, tz) => {
      const p = computeMiracleNpcAStarPath(startWX, startWZ, tx, tz, 0.55, true);
      return Boolean(p && p._found);
    };

    const allHumanCandidates = [];
    miracleRumorNpcs.forEach(rn => {
      const d = Math.hypot(rn.pos.x - cx, rn.pos.z - cz);
      if (d >= 12 && d <= 72) allHumanCandidates.push({ x: rn.pos.x, z: rn.pos.z, name: rn.speaker || '마을 주민' });
    });
    miracleWanderingActors.forEach((wa, wi) => {
      if (!wa.isAnimal && wa.mesh) {
        const d = Math.hypot(wa.mesh.position.x - cx, wa.mesh.position.z - cz);
        if (d >= 12 && d <= 72) allHumanCandidates.push({ x: wa.mesh.position.x, z: wa.mesh.position.z, name: `마을 이웃 ${wi + 1}` });
      }
    });

    // 무작위 셔플 후 서로 10m 이상 떨어진 3명 선정
    for (let i = allHumanCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allHumanCandidates[i], allHumanCandidates[j]] = [allHumanCandidates[j], allHumanCandidates[i]];
    }
    const recipients = [];
    for (let i = 0; i < allHumanCandidates.length && recipients.length < 3; i++) {
      const cand = allHumanCandidates[i];
      if (recipients.every(r => Math.hypot(r.x - cand.x, r.z - cand.z) >= 10.0)) {
        const safePos = findSafeOpenWorldOutdoorPos({ cx: cand.x, cz: cand.z, minDist: 0.5, maxDist: 5.5, pad: 1.15 });
        if (isMiracleNpcPointClear(safePos.x, safePos.z, 0.72) && isReachableFromWell(safePos.x, safePos.z)) {
          recipients.push({ x: safePos.x, y: safePos.y, z: safePos.z, name: cand.name, told: false });
        }
      }
    }
    let fallbackTries = 0;
    while (recipients.length < 3 && fallbackTries < 24) {
      fallbackTries++;
      const p = findSafeOpenWorldOutdoorPos({ cx, cz, minDist: 14, maxDist: 42, minSpacing: 12, pad: 1.15, avoidList: recipients });
      if ((isMiracleNpcPointClear(p.x, p.z, 0.72) && isReachableFromWell(p.x, p.z)) || fallbackTries >= 20) {
        recipients.push({ x: p.x, y: p.y, z: p.z, name: `수가성 주민 ${recipients.length + 1}`, told: false });
      }
    }
    // 여인의 출발점에서 가장 가까운 순서대로 자연스러운 이동 경로 정렬
    const ordered = [];
    let curPt = { x: cx, z: cz };
    while (recipients.length > 0) {
      let bestIdx = 0, bestD = Infinity;
      for (let i = 0; i < recipients.length; i++) {
        const d = Math.hypot(recipients[i].x - curPt.x, recipients[i].z - curPt.z);
        if (d < bestD) { bestD = d; bestIdx = i; }
      }
      const next = recipients.splice(bestIdx, 1)[0];
      ordered.push(next);
      curPt = next;
    }

    // 3명의 소식 대상 NPC 마커 생성
    ordered.forEach((rec, idx) => {
      const rGrp = new THREE.Group();
      const recNpc = createLowPolyPersonMesh(idx === 1 ? 'woman' : 'villager', 60 + idx);
      const rRing = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.55, 20),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      rRing.rotation.x = -Math.PI / 2;
      rRing.position.y = 0.08;
      rGrp.add(recNpc, rRing);
      rGrp.position.set(rec.x, rec.y, rec.z);
      worldGroup.add(rGrp);
      const rLbl = createWorldLabel(`🗣️ 소식 들을 주민 #${idx + 1}`);
      rLbl.style.opacity = '0';
      rec.group = rGrp;
      rec.ring = rRing;
      rec.label = rLbl;
      miracleWorldMissionObjects.push({ mesh: rGrp, label: rLbl });
    });

    // 원래 우물가에 서 있던 여인 NPC 본인을 직접 이동시켜 복제 없이 자연스럽게 따라가기 구현!
    let wMesh = null;
    let reusedSpotNpc = false;
    let origParent = null;
    let origLocalPos = null;
    let origRotY = 0;
    const wy = getMiracleOpenWorldGroundHeight(startWX, startWZ);
    if (evSpot.npcMesh) {
      reclaimReturningNpc(evSpot.npcMesh);
      wMesh = evSpot.npcMesh;
      reusedSpotNpc = true;
      origParent = wMesh.parent;
      origLocalPos = wMesh.position.clone();
      origRotY = wMesh.rotation.y;
      worldGroup.add(wMesh);
      wMesh.position.set(startWX, wy, startWZ);
    } else {
      wMesh = createLowPolyPersonMesh('woman', 88);
      wMesh.position.set(startWX, wy, startWZ);
      worldGroup.add(wMesh);
    }
    const wRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 18),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide })
    );
    wRing.rotation.x = -Math.PI / 2;
    wRing.position.y = 0.07;
    wMesh.add(wRing);
    const wLbl = createWorldLabel('🏃‍♀️ 수가성 여인 (15m 안에 따라오세요!)');
    miracleWorldMissionObjects.push({ mesh: wMesh, label: wLbl, keepInWorld: reusedSpotNpc });

    miracleActiveFieldEvent.messenger = {
      mesh: wMesh,
      ringMesh: wRing,
      reusedSpotNpc,
      origParent,
      origLocalPos,
      origRotY,
      homeWorldX: cx,
      homeWorldZ: cz,
      walkHomeOnClear: false,
      label: wLbl,
      recipients: ordered,
      targetIdx: 0,
      pauseTimer: 0.6,
      speed: 4.1,
      targetSpeed: 4.3,
      speedTimer: 1.8 + Math.random() * 1.4,
      isSprinting: false,
      avoidSide: 0,
      avoidHoldTimer: 0,
      curHeading: 0,
      progressAnchor: null,
      phase: 0
    };
    miracleActiveFieldEvent.targetZone = { pos: wMesh.position };
  } else if (evSpot.missionType === 'chase_sheep') {
    // [잃어버린 어린양] 언덕 아래(낮은 지형 maxY <= 2.2) 야외 랜덤 위치 스폰!
    const sPos = findSafeOpenWorldOutdoorPos({
      cx: -40, cz: 14,
      xMin: -54, xMax: -18, zMin: -6, zMax: 36,
      maxY: 2.2, minDist: 6.0, pad: 1.6
    });
    const sGrp = new THREE.Group();
    const sheepMesh = (typeof createLowPolyAnimalMesh === 'function')
      ? createLowPolyAnimalMesh('sheep', 1.1)
      : createSingleAnimal('sheep');
    const sRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 18),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    sRing.rotation.x = -Math.PI / 2;
    sRing.position.y = 0.08;
    sGrp.add(sheepMesh, sRing);
    sGrp.position.set(sPos.x, sPos.y, sPos.z);
    worldGroup.add(sGrp);

    const sLbl = createWorldLabel(evSpot.findTargetLabel || '🐑 언덕 아래 잃어버린 어린양!');
    sLbl.style.opacity = '0';
    miracleWorldMissionObjects.push({ mesh: sGrp, label: sLbl });
    miracleActiveFieldEvent.sheepState = {
      mesh: sGrp,
      animal: sheepMesh,
      label: sLbl,
      heading: Math.random() * Math.PI * 2,
      burstTimer: 0,
      cooldownTimer: 0,
      wanderTimer: 0,
      wanderAng: Math.random() * Math.PI * 2
    };
    miracleActiveFieldEvent.targetZone = { mesh: sGrp, pos: sGrp.position, label: sLbl };
  } else if (evSpot.missionType === 'find_observe') {
    let fx = evSpot.findTargetPos.x;
    let fz = evSpot.findTargetPos.z;
    let fy = getMiracleOpenWorldGroundHeight(fx, fz);

    if (evSpot.zacchaeusGrove) {
      // [삭개오 미션] 여리고 미션 구역 내 랜덤 위치에 삭개오가 앉아있는 전용 돌무화과나무 스폰 + 군중(12명)·예수님 등장!
      const grove = Array.isArray(window.miracleZacchaeusGroveTrees) ? window.miracleZacchaeusGroveTrees : [];
      const bBounds = Array.isArray(window.miracleBuildingBounds) ? window.miracleBuildingBounds : [];
      const MIN_ZAC_SEARCH_DIST = 8.5;
      const isFarEnoughForZacSearch = (cx, cz) => {
        if (Math.hypot(cx - evSpot.x, cz - evSpot.z) < MIN_ZAC_SEARCH_DIST) return false;
        if (typeof playerPos !== 'undefined' && playerPos && Math.hypot(cx - playerPos.x, cz - playerPos.z) < MIN_ZAC_SEARCH_DIST) return false;
        return true;
      };
      const isClearForZacTree = (cx, cz, minTreeDist = 3.8) => {
        for (let i = 0; i < grove.length; i++) {
          if (Math.hypot(cx - grove[i].x, cz - grove[i].z) < minTreeDist) return false;
        }
        for (let i = 0; i < bBounds.length; i++) {
          const b = bBounds[i];
          if (cx >= b.minX - 2.6 && cx <= b.maxX + 2.6 && cz >= b.minZ - 2.6 && cz <= b.maxZ + 2.6) return false;
        }
        return true;
      };

      const rawZacZones = [
        { x: 34.4, z: -13.6 },
        { x: 43.2, z: -10.8 },
        { x: 47.2, z: -1.4 },
        { x: 34.0, z:  4.6 },
        { x: 41.2, z:  0.6 },
        { x: 34.8, z: -3.2 },
        { x: 40.6, z: -6.8 }
      ];
      const clearZacZones = rawZacZones.filter(pt => isClearForZacTree(pt.x, pt.z, 3.6));
      const candidateZones = clearZacZones.filter(pt => isFarEnoughForZacSearch(pt.x, pt.z));

      let treeX = 40.6, treeZ = -6.8;
      if (candidateZones.length > 0) {
        const picked = candidateZones[Math.floor(Math.random() * candidateZones.length)];
        // 후보지 주변 미세 랜덤 오프셋으로 매번 새로운 위치감 부여 (최소 탐색 거리 유지)
        const jx = picked.x + (Math.random() - 0.5) * 1.4;
        const jz = picked.z + (Math.random() - 0.5) * 1.4;
        if (isClearForZacTree(jx, jz, 3.4) && isFarEnoughForZacSearch(jx, jz)) {
          treeX = jx;
          treeZ = jz;
        } else {
          treeX = picked.x;
          treeZ = picked.z;
        }
      } else if (clearZacZones.length > 0) {
        // 플레이어가 후보지 근처에 있을 때는 가장 먼 안전 후보를 선택
        clearZacZones.sort((a, b) => {
          const da = (typeof playerPos !== 'undefined' && playerPos) ? Math.hypot(a.x - playerPos.x, a.z - playerPos.z) : Math.hypot(a.x - evSpot.x, a.z - evSpot.z);
          const db = (typeof playerPos !== 'undefined' && playerPos) ? Math.hypot(b.x - playerPos.x, b.z - playerPos.z) : Math.hypot(b.x - evSpot.x, b.z - evSpot.z);
          return db - da;
        });
        treeX = clearZacZones[0].x;
        treeZ = clearZacZones[0].z;
      }

      // 예수님과 군중 위치: 전용 나무에서 5.8~7.2m 거리이며 숲 나무/건물과 겹치지 않는 안전 지점 선정
      let jesusX = 36.2, jesusZ = -5.8;
      if (!isClearForZacTree(jesusX, jesusZ, 3.4) || Math.hypot(treeX - jesusX, treeZ - jesusZ) < 5.6) {
        let foundJ = false;
        const baseAng = Math.atan2(jesusX - treeX, jesusZ - treeZ) || 0.8;
        for (let ai = 0; ai < 12; ai++) {
          const ang = baseAng + (ai * Math.PI * 2) / 12;
          const cxJ = Math.max(28.5, Math.min(45.5, treeX + Math.sin(ang) * 6.4));
          const czJ = Math.max(-13.0, Math.min(4.2, treeZ + Math.cos(ang) * 6.4));
          if (isClearForZacTree(cxJ, czJ, 3.2)) {
            jesusX = cxJ;
            jesusZ = czJ;
            foundJ = true;
            break;
          }
        }
        if (!foundJ) {
          const awayAng = Math.atan2(jesusX - treeX, jesusZ - treeZ) || 0.8;
          jesusX = Math.max(29.0, Math.min(44.5, treeX + Math.sin(awayAng) * 6.4));
          jesusZ = Math.max(-11.5, Math.min(3.0, treeZ + Math.cos(awayAng) * 6.4));
        }
      }

      // 삭개오 전용 돌무화과나무 생성 (턴어라운드 기반 노출 주 가지 + 높은 올리브그린 수관)
      const zacTreeScale = 1.32;
      const perchTree = (typeof window.createZacchaeusPerchSycamoreTree === 'function')
        ? window.createZacchaeusPerchSycamoreTree(treeX, treeZ, zacTreeScale, jesusX, jesusZ)
        : null;

      if (perchTree) {
        fx = perchTree.perchWorldPos.x;
        fy = perchTree.perchWorldPos.y;
        fz = perchTree.perchWorldPos.z;
        miracleWorldMissionObjects.push({
          mesh: perchTree.group,
          collider: perchTree.trunkCollider,
          wallMeshes: perchTree.registeredWallMeshes
        });
      } else {
        fx = treeX + 1.4;
        fz = treeZ + 0.5;
        fy = getMiracleOpenWorldGroundHeight(treeX, treeZ) + 2.6;
      }

      // 카메라 시야가 가장 트인 무대 측면(stageSideSign) 선정 + 군중은 예수님 뒤·반대편 반원 배경에 배치해 가림 원천 차단!
      const toTreeDx = treeX - jesusX;
      const toTreeDz = treeZ - jesusZ;
      const toTreeLen = Math.hypot(toTreeDx, toTreeDz) || 1;
      const fwdX = toTreeDx / toTreeLen;
      const fwdZ = toTreeDz / toTreeLen;
      const sideX = fwdZ;
      const sideZ = -fwdX;
      const scoreStageSide = (s) => {
        const ax = jesusX + fwdX * 1.4 + sideX * s * 3.4;
        const az = jesusZ + fwdZ * 1.4 + sideZ * s * 3.4;
        const bx = jesusX + fwdX * 2.55 + sideX * s * 1.25;
        const bz = jesusZ + fwdZ * 2.55 + sideZ * s * 1.25;
        let minD = 999;
        grove.forEach(gt => {
          minD = Math.min(minD, Math.hypot(ax - gt.x, az - gt.z), Math.hypot(bx - gt.x, bz - gt.z));
        });
        for (let bi = 0; bi < bBounds.length; bi++) {
          const b = bBounds[bi];
          if (ax >= b.minX - 1.5 && ax <= b.maxX + 1.5 && az >= b.minZ - 1.5 && az <= b.maxZ + 1.5) minD -= 5;
        }
        return minD;
      };
      const stageSideSign = (scoreStageSide(1) >= scoreStageSide(-1)) ? 1 : -1;

      const crowdGrp = new THREE.Group();
      const jesusY = getMiracleOpenWorldGroundHeight(jesusX, jesusZ);
      const jesusNpc = createLowPolyPersonMesh('jesus', 0);
      jesusNpc.position.set(jesusX, jesusY, jesusZ);
      setFlatYawToward(jesusNpc, fx, fz);
      crowdGrp.add(jesusNpc);

      // 군중(11명)은 카메라 전면(+stageSide) 및 나무-예수님 사이(fwd)를 피해 뒤·반대편 반원에 배치!
      const crowdCenterX = -fwdX * 0.72 - sideX * stageSideSign * 0.68;
      const crowdCenterZ = -fwdZ * 0.72 - sideZ * stageSideSign * 0.68;
      const crowdArcCenter = Math.atan2(crowdCenterX, crowdCenterZ);
      const crowdMembers = [];
      for (let ci = 0; ci < 11; ci++) {
        const frac = (ci / 10) * 2 - 1;
        const ang = crowdArcCenter + frac * 1.30;
        const rad = 2.55 + (ci % 3) * 0.85;
        const px = jesusX + Math.sin(ang) * rad;
        const pz = jesusZ + Math.cos(ang) * rad;
        if (Math.hypot(px - treeX, pz - treeZ) < 2.6 || !isClearForZacTree(px, pz, 2.0)) continue;
        const py = getMiracleOpenWorldGroundHeight(px, pz);
        const preset = ci % 3 === 0 ? 'woman' : (ci % 4 === 0 ? 'child' : 'villager');
        const cNpc = createLowPolyPersonMesh(preset, 70 + ci);
        cNpc.position.set(px, py, pz);
        setFlatYawToward(cNpc, jesusX, jesusZ);
        crowdGrp.add(cNpc);
        crowdMembers.push({
          mesh: cNpc,
          homePos: new THREE.Vector3(px, py, pz),
          ringPos: null,
          blessingPos: null,
          cheerTimer: 0,
          phase: ci * 0.85
        });
      }
      worldGroup.add(crowdGrp);
      miracleWorldMissionObjects.push({ mesh: crowdGrp });
      miracleActiveFieldEvent.crowdGroup = crowdGrp;
      miracleActiveFieldEvent.crowdCenter = { x: jesusX, z: jesusZ };

      const fGrp = new THREE.Group();
      // 키가 매우 작은 삭개오 모델 (createLowPolyPersonMesh 내부 uniform scale = 0.66 그대로 유지)
      const zacMesh = createLowPolyPersonMesh('zacchaeus', 5);
      // 턴어라운드 이미지 포즈: 두 다리 앞으로 굽혀 내리고, 왼손(+X rArm)으로 중앙 기둥을 짚고 오른손(-X lArm)은 가지 짚기
      if (zacMesh.userData) {
        const zu = zacMesh.userData;
        if (zu.lLeg && zu.rLeg) {
          zu.lLeg.rotation.x = -1.35;
          zu.rLeg.rotation.x = -1.35;
        }
        if (zu.lKnee && zu.rKnee) {
          zu.lKnee.rotation.x = 1.32;
          zu.rKnee.rotation.x = 1.32;
        }
        if (zu.rArm) {
          zu.rArm.rotation.x = -0.52;
          zu.rArm.rotation.z = 0.72;
          if (zu.rElbow) zu.rElbow.rotation.x = -0.48;
        }
        if (zu.lArm) {
          zu.lArm.rotation.x = -0.22;
          zu.lArm.rotation.z = -0.18;
          if (zu.lElbow) zu.lElbow.rotation.x = -0.26;
        }
      }
      // 앉은 자세에서 엉덩이가 나뭇가지 윗면 바로 위에 안정적으로 놓이도록 미세 높이 보정
      zacMesh.position.y = -0.42;
      fGrp.add(zacMesh);
      fGrp.position.set(fx, fy, fz);
      setFlatYawToward(fGrp, jesusX, jesusZ);
      worldGroup.add(fGrp);

      const fLbl = createWorldLabel(evSpot.findTargetLabel);
      fLbl.style.opacity = '0';
      const targetObj = {
        mesh: fGrp,
        pos: new THREE.Vector3(fx, fy + 0.95, fz),
        label: fLbl,
        treePos: { x: treeX, z: treeZ },
        perchTree
      };
      miracleWorldMissionObjects.push(targetObj);
      miracleActiveFieldEvent.targetZone = targetObj;
      miracleActiveFieldEvent.zacchaeusData = {
        zacGroup: fGrp,
        zacMesh,
        jesusNpc,
        jesusPos: new THREE.Vector3(jesusX, jesusY, jesusZ),
        stageSideSign,
        perchTree,
        perchPos: new THREE.Vector3(fx, fy, fz),
        treePos: new THREE.Vector3(treeX, getMiracleOpenWorldGroundHeight(treeX, treeZ), treeZ),
        crowdMembers,
        confessPos: null,
        pouchPos: null,
        pouchMesh: null,
        blessingAura: null,
        gaugePct: 100,
        tossCount: 0,
        reachedHalf: false,
        finishDelay: 0,
        throwAnimTimer: 0,
        throwTargetYaw: null,
        flyingCoins: [],
        sparkles: [],
        dragging: false,
        dragPointerId: null,
        dragStart: { x: 0, y: 0 },
        dragCurr: { x: 0, y: 0 },
        pouchScreenPos: null,
        highCamYaw: 0.45,
        _cutsceneEntered: false,
        _savedHud: null
      };
    } else if (evSpot.alleyRandomAura) {
      // [10명 중 돌아온 1명] 마을 건물 사이 랜덤 골목 + 빛나는 오라!
      const aPos = findSafeOpenWorldOutdoorPos({
        cx: -8, cz: 10, minDist: 16, maxDist: 58, nearBuildings: true, pad: 1.5
      });
      fx = aPos.x; fy = aPos.y; fz = aPos.z;
      const fGrp = new THREE.Group();
      const samMesh = createLowPolyPersonMesh('disciple', 29);
      fGrp.add(samMesh);
      if (typeof createGoldenAuraGroup === 'function') {
        const aura = createGoldenAuraGroup(0xf59e0b, 1.75);
        fGrp.add(aura);
        miracleActiveFieldEvent.auraGroup = aura;
      }
      fGrp.position.set(fx, fy, fz);
      worldGroup.add(fGrp);

      const fLbl = createWorldLabel(evSpot.findTargetLabel);
      fLbl.style.opacity = '0';
      const targetObj = { mesh: fGrp, pos: new THREE.Vector3(fx, fy + 0.5, fz), label: fLbl };
      miracleWorldMissionObjects.push(targetObj);
      miracleActiveFieldEvent.targetZone = targetObj;
    } else if (evSpot.widowCutscene) {
      // [두 렙돈 과부] 1세기 성전 나팔형 청동 헌금함 + 가난한 과부 배치 (접근 시 동전 2개 넣는 컷신 실행!)
      const fGrp = new THREE.Group();
      const widowMesh = createLowPolyPersonMesh('woman', 44);
      widowMesh.position.set(-0.95, 0, 0);
      widowMesh.rotation.y = Math.PI * 0.5;

      // 1세기 성전 나팔형 청동 헌금함(Shofar Treasury Box)
      let offeringBox = null;
      let slotLocalY = 1.86;
      if (typeof window.createTempleOfferingBoxMesh === 'function') {
        offeringBox = window.createTempleOfferingBoxMesh({ scale: 1.0, seed: 610, variant: 'bronze' });
        offeringBox.position.set(0.45, 0, 0);
        fGrp.add(offeringBox);
        if (offeringBox.userData && typeof offeringBox.userData.slotLocalY === 'number') {
          slotLocalY = offeringBox.userData.slotLocalY;
        }
      } else {
        const boxPed = createLowPolyMesh(createOrganicBoxGeo(0.95, 0.95, 0.95, 610, 0.04, 0.96, 1), '#b8a27c', 0.45, 0.48, 0, true);
        const chest  = createLowPolyMesh(createOrganicBoxGeo(0.76, 0.62, 0.76, 611, 0.04, 0.96, 1), '#92400e', 0.45, 1.24, 0, true);
        const funnel = createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.12, 0.42, 8), '#eab308', 0.45, 1.74, 0, true);
        const slot   = createLowPolyMesh(new THREE.CylinderGeometry(0.16, 0.14, 0.06, 8), '#1c1917', 0.45, 1.94, 0, false);
        slotLocalY = 1.94;
        fGrp.add(boxPed, chest, funnel, slot);
      }

      const fRing = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.95, 24),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
      );
      fRing.rotation.x = -Math.PI / 2;
      fRing.position.y = 0.08;
      fGrp.add(widowMesh, fRing);
      fGrp.position.set(fx, fy, fz);
      worldGroup.add(fGrp);

      const fLbl = createWorldLabel(evSpot.findTargetLabel);
      fLbl.style.opacity = '0';
      const targetObj = {
        mesh: fGrp,
        pos: new THREE.Vector3(fx, fy + 0.5, fz),
        label: fLbl,
        widowMesh,
        offeringBox,
        boxSlotWorldPos: new THREE.Vector3(fx + 0.45, fy + slotLocalY, fz)
      };
      miracleWorldMissionObjects.push(targetObj);
      miracleActiveFieldEvent.targetZone = targetObj;
    } else if (evSpot.thomasCutscene) {
      // [부활 이후 도마 미션] 사도 도마 본인이 플레이어를 따라 걸어오고, 미션 완료 후 제자리로 걸어 귀가!
      if (evSpot.npcMesh) {
        reclaimReturningNpc(evSpot.npcMesh);
        const origParent = evSpot.npcMesh.parent;
        const origLocalPos = evSpot.npcMesh.position.clone();
        const origRotY = evSpot.npcMesh.rotation.y;
        const wp = new THREE.Vector3();
        if (typeof evSpot.npcMesh.getWorldPosition === 'function') evSpot.npcMesh.getWorldPosition(wp);
        else wp.set(evSpot.x, getMiracleOpenWorldGroundHeight(evSpot.x, evSpot.z), evSpot.z);
        worldGroup.add(evSpot.npcMesh);
        evSpot.npcMesh.position.set(wp.x, getMiracleOpenWorldGroundHeight(wp.x, wp.z), wp.z);
        evSpot.npcMesh.visible = true;
        miracleActiveFieldEvent.thomasFollower = {
          mesh: evSpot.npcMesh,
          origParent,
          origLocalPos,
          origRotY,
          homeWorldX: evSpot.x,
          homeWorldZ: evSpot.z,
          speed: 7.4,
          curHeading: evSpot.npcMesh.rotation.y || 0,
          phase: 0.7,
          navPath: null,
          navPathIdx: 0
        };
        miracleActiveFieldEvent.reusedEscortNpcs = [{
          mesh: evSpot.npcMesh,
          origParent,
          origLocalPos,
          origRotY,
          homeWorldX: evSpot.x,
          homeWorldZ: evSpot.z
        }];
      }

      // 예수님 위치를 매번 안전한 야외 랜덤 좌표로 스폰! + 무릎 높이 파형·파티클 오라 + 양손 못자국 컷신
      if (evSpot.randomJesusSpawn) {
        const tPos = findSafeOpenWorldOutdoorPos({
          cx: -14.5, cz: 56,
          minDist: 14, maxDist: 46,
          pad: 2.0
        });
        fx = tPos.x;
        fy = tPos.y;
        fz = tPos.z;
      }
      const fGrp = new THREE.Group();
      const jesusMesh = createLowPolyPersonMesh('jesus', 0);
      jesusMesh.position.set(0, 0, 0);
      jesusMesh.rotation.y = 0;

      // 예수님 둥근 소프트 로우폴리 양손바닥 중앙에 선명한 십자가 못자국(Wound Mark) + 미세한 빛 고리 추가
      const woundMarks = [];
      if (jesusMesh.userData) {
        [jesusMesh.userData.lArm, jesusMesh.userData.rArm].forEach((armGrp) => {
          if (!armGrp) return;
          const handAnchor = (armGrp.userData && armGrp.userData.handPivot) ? armGrp.userData.handPivot : armGrp;
          const wound = createLowPolyMesh(new THREE.DodecahedronGeometry(0.038, 0), '#881337', 0, -0.595, 0.052, false);
          wound.scale.set(1.0, 1.0, 0.45);
          const woundHalo = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.088, 0),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72 })
          );
          woundHalo.position.set(0, -0.595, 0.068);
          woundHalo.visible = false;
          handAnchor.add(wound, woundHalo);
          woundMarks.push({ wound, woundHalo });
        });
      }

      // 컷신 시작 시 걸어 나와 못자국을 확인하고 무릎 꿇을 도마 캐릭터
      const thomasMesh = createLowPolyPersonMesh('disciple', 23);
      thomasMesh.position.set(0, 0, 1.95);
      thomasMesh.rotation.y = Math.PI;
      thomasMesh.visible = false;

      fGrp.add(jesusMesh, thomasMesh);
      if (typeof createGoldenAuraGroup === 'function') {
        const aura = createGoldenAuraGroup(0x38bdf8, 1.75);
        fGrp.add(aura);
        miracleActiveFieldEvent.auraGroup = aura;
      }

      fGrp.position.set(fx, fy, fz);
      worldGroup.add(fGrp);

      const fLbl = createWorldLabel(evSpot.findTargetLabel);
      fLbl.style.opacity = '0';
      const targetObj = {
        mesh: fGrp,
        pos: new THREE.Vector3(fx, fy + 0.5, fz),
        label: fLbl,
        jesusMesh,
        thomasMesh,
        woundMarks
      };
      miracleWorldMissionObjects.push(targetObj);
      miracleActiveFieldEvent.targetZone = targetObj;
    } else {
      const fGrp = new THREE.Group();
      const targetPerson = createLowPolyPersonMesh(evSpot.targetPreset || evSpot.npcPreset || 'disciple', 5);
      const fRing = new THREE.Mesh(
        new THREE.RingGeometry(1.2, 1.75, 24),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
      );
      fRing.rotation.x = -Math.PI / 2;
      fRing.position.y = 0.08;
      fGrp.add(targetPerson, fRing);
      fGrp.position.set(fx, fy, fz);
      worldGroup.add(fGrp);

      const fLbl = createWorldLabel(evSpot.findTargetLabel);
      fLbl.style.opacity = '0';
      const targetObj = { mesh: fGrp, pos: new THREE.Vector3(fx, fy + 0.5, fz), label: fLbl };
      miracleWorldMissionObjects.push(targetObj);
      miracleActiveFieldEvent.targetZone = targetObj;
    }
  } else if (evSpot.missionType === 'breakfast_fish_cook') {
    // =========================================================================
    // [부활 이후 갈릴리 바닷가 아침식사] 4단계 미니게임
    // 1) 힘 조절 장대 낚시줄 투척 (멀리 던질수록 입질이 빠르고 잘 잡힘!)
    // 2) 입질 시 랜덤 속도 & 랜덤 초록 구간 타이밍 게이지
    // 3) 예수님과 바닷가 모닥불 옆에 둘러앉아 물고기 굽기 & 먹기
    // 4) 제한시간 초과 시 타서 실패! 완료 시 불꺼진 숯 모닥불 영구 보존!
    // =========================================================================
    const modeKey = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    const reqFish = (modeKey === 'kinder') ? 2 : (modeKey === 'junior' ? 3 : 4);
    miracleActiveFieldEvent.required = reqFish;
    miracleActiveFieldEvent.cutsceneCameraActive = true;

    const shoreZ = -78.0;
    const shoreX = (typeof window.getMiracleWestShoreLineX === 'function')
      ? window.getMiracleWestShoreLineX(shoreZ)
      : -92.4;
    const standX = shoreX + 4.4;
    const standZ = shoreZ;
    const standY = getMiracleOpenWorldGroundHeight(standX, standZ);
    const fireX = shoreX + 9.4;
    const fireZ = -76.2;
    const fireY = getMiracleOpenWorldGroundHeight(fireX, fireZ);

    // 같은 자리에 이미 남아있던 불꺼진 모닥불과 이벤트 시작점 예수님 NPC는 미션 진행 중 임시 숨김 (중복 방지)
    if (Array.isArray(window.miracleBurntCampfireMeshes)) {
      window.miracleBurntCampfireMeshes.forEach(cf => {
        if (cf.mesh && Math.hypot(cf.x - fireX, cf.z - fireZ) < 4.5) cf.mesh.visible = false;
      });
    }
    let hiddenSpotNpc = null;
    if (evSpot.npcMesh) {
      hiddenSpotNpc = evSpot.npcMesh;
      hiddenSpotNpc.visible = false;
      miracleActiveFieldEvent.hiddenSpotNpc = hiddenSpotNpc;
    }

    const returnPos = playerPos.clone();
    playerPos.set(standX, standY, standZ);
    playerFacing = -Math.PI * 0.5; // 서쪽 갈릴리 바다를 정면으로 바라봄
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.y = playerFacing;
    }

    // [Image 1 레퍼런스] 곡선 마디 대나무 낚싯대 부착 + 바닷가 대바구니/토기 그릇 배치!
    const rodMesh = (typeof createFishingRodMesh === 'function')
      ? createFishingRodMesh(0.95)
      : createLowPolyMesh(new THREE.CylinderGeometry(0.03, 0.05, 3.2, 5), '#92400e', 0, 1.6, 0, false);
    rodMesh.position.set(0.02, -0.45, 0.14);
    rodMesh.rotation.x = 0.85;
    if (playerLimbs && playerLimbs.rArm) {
      playerLimbs.rArm.add(rodMesh);
      playerLimbs.rArm.rotation.x = -0.85;
    } else {
      rodMesh.position.set(standX - 0.5, standY + 1.2, standZ);
      rodMesh.rotation.z = Math.PI * 0.35;
      worldGroup.add(rodMesh);
      miracleWorldMissionObjects.push({ mesh: rodMesh });
    }
    const rodTipNode = (rodMesh.userData && rodMesh.userData.tipNode) ? rodMesh.userData.tipNode : rodMesh;

    // 바닷가 모래 위 대바구니 & 토기 그릇(Image 1 스타일 소품)
    if (typeof createWickerBasketMesh === 'function') {
      const beachBasket = createWickerBasketMesh(0.95);
      const bx = standX + 1.15, bz = standZ - 1.25;
      beachBasket.position.set(bx, getMiracleOpenWorldGroundHeight(bx, bz), bz);
      worldGroup.add(beachBasket);
      miracleWorldMissionObjects.push({ mesh: beachBasket });
    }

    // 바다 위 빨간/하얀 낚시 찌(Bobber) + 돌추·황금 바늘(Image 1 디테일) + 수면 파동 링 + 낚시줄 메시
    const bobberGrp = new THREE.Group();
    const bobTop = createLowPolyMesh(new THREE.DodecahedronGeometry(0.16, 0), '#ef4444', 0, 0.14, 0, false);
    const bobBot = createLowPolyMesh(new THREE.DodecahedronGeometry(0.14, 0), '#f8fafc', 0, -0.04, 0, false);
    const sinkerStone = createLowPolyMesh(new THREE.DodecahedronGeometry(0.12, 0), '#94a3b8', 0, -0.28, 0, false);
    const hookMesh = createLowPolyMesh(new THREE.ConeGeometry(0.05, 0.18, 4), '#eab308', 0.08, -0.24, 0, false);
    hookMesh.rotation.z = 0.7;
    const bobRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.56, 18),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    bobRipple.rotation.x = -Math.PI * 0.5;
    bobRipple.position.y = 0.02;
    bobberGrp.add(bobTop, bobBot, sinkerStone, hookMesh, bobRipple);
    bobberGrp.visible = true;
    worldGroup.add(bobberGrp);
    miracleWorldMissionObjects.push({ mesh: bobberGrp });

    const lineMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.0, 4),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    lineMesh.visible = true;
    worldGroup.add(lineMesh);
    miracleWorldMissionObjects.push({ mesh: lineMesh });

    // 잡힌 순간 물 위로 뛰어오르는 소프트 로우폴리 갈릴리 물고기 3D 메시
    const leapFish = (typeof createLowPolyFishMesh === 'function')
      ? createLowPolyFishMesh(null, 1.05, 1)
      : (() => {
          const g = new THREE.Group();
          g.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.28, 0), '#38bdf8', 0, 0, 0, false));
          return g;
        })();
    leapFish.visible = false;
    worldGroup.add(leapFish);
    miracleWorldMissionObjects.push({ mesh: leapFish });

    // 바닷가 활활 타는 숯불 모닥불 + 앉을 자리(나무 둥치/방석) + 모닥불 옆 예수님 + 식사 접시(먹기 단계 시 표시)
    const campGrp = new THREE.Group();
    const campfire = (typeof createGalileeCampfireMesh === 'function')
      ? createGalileeCampfireMesh(false, 1.08)
      : createLowPolyMesh(new THREE.ConeGeometry(0.5, 1.0, 5), '#f97316', 0, 0.5, 0, false);
    campGrp.add(campfire);

    // 예수님 & 플레이어가 모닥불 옆에 나란히 앉을 소프트 로우폴리 통나무 의자 2개
    const seatJesus = createLowPolyMesh(new THREE.CylinderGeometry(0.46, 0.50, 0.34, 7), '#78350f', 1.55, 0.17, 0.55, true);
    const seatPlayer = createLowPolyMesh(new THREE.CylinderGeometry(0.46, 0.50, 0.34, 7), '#78350f', -1.55, 0.17, 0.75, true);
    campGrp.add(seatJesus, seatPlayer);

    const jesusByFire = createLowPolyPersonMesh('jesus', 0);
    jesusByFire.position.set(1.55, 0.16, 0.55);
    jesusByFire.rotation.y = Math.atan2(-1.55, -0.55);
    if (jesusByFire.userData && jesusByFire.userData.lLeg && jesusByFire.userData.rLeg) {
      jesusByFire.userData.lLeg.rotation.x = -1.20;
      jesusByFire.userData.rLeg.rotation.x = -1.20;
    }
    campGrp.add(jesusByFire);

    // 맛있게 구운 생선 & 떡이 담긴 식사 쟁반 (먹기 단계에 등장!)
    const mealPlatterGrp = new THREE.Group();
    const platter = createLowPolyMesh(new THREE.CylinderGeometry(0.58, 0.50, 0.08, 8), '#92400e', 0, 0.24, 1.15, false);
    const cookedF1 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.20, 0), '#d97706', -0.16, 0.34, 1.12, false);
    cookedF1.scale.set(1.55, 0.55, 0.55);
    const cookedF2 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#b45309',  0.18, 0.34, 1.24, false);
    cookedF2.scale.set(1.45, 0.52, 0.52);
    const mealBread = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#f59e0b', 0.04, 0.36, 0.92, false);
    mealBread.scale.set(1.15, 0.60, 0.95);
    mealPlatterGrp.add(platter, cookedF1, cookedF2, mealBread);
    mealPlatterGrp.visible = false;
    campGrp.add(mealPlatterGrp);

    campGrp.position.set(fireX, fireY, fireZ);
    worldGroup.add(campGrp);
    miracleWorldMissionObjects.push({ mesh: campGrp });

    miracleActiveFieldEvent.breakfastState = {
      phase: 'cast_ready',
      reqFish,
      caughtCount: 0,
      power: 0,
      powerDir: 1,
      isCharging: false,
      castDist: 0,
      castTargetX: standX - 10,
      castTargetZ: standZ,
      castAnimTimer: 0,
      biteWaitTimer: 0,
      zoneLeft: 35,
      zoneWidth: (modeKey === 'kinder') ? 28 : (modeKey === 'junior' ? 24 : 20),
      needlePos: 15,
      needleDir: 1,
      needleSpeed: 80,
      biteTimeout: 0,
      catchAnimTimer: 0,
      roastElapsed: 0,
      roastCookMin: 3.5,
      roastBurnTime: 7.5,
      eatTimer: 0,
      standPos: new THREE.Vector3(standX, standY, standZ),
      firePos: new THREE.Vector3(fireX, fireY, fireZ),
      returnPos,
      hiddenSpotNpc,
      rodMesh,
      rodTipNode,
      bobberGrp,
      bobRipple,
      lineMesh,
      leapFish,
      campGrp,
      campfire,
      jesusByFire,
      mealPlatterGrp
    };
    miracleActiveFieldEvent.targetZone = { pos: new THREE.Vector3(fireX, fireY, fireZ) };
    syncMiracleBreakfastUI();
  } else if (evSpot.missionType === 'builder_storm') {
    if (typeof ensureMiracleCustomUI === 'function') ensureMiracleCustomUI();
    const rx = cx + (evSpot.targetOffset ? evSpot.targetOffset.x : 5);
    const rz = cz + (evSpot.targetOffset ? evSpot.targetOffset.z : 11);
    const ry = getMiracleOpenWorldGroundHeight(rx, rz);
    const hidExisting = Boolean(window.miracleRockHouseBuilt && window.miracleRockHouseMesh);
    if (hidExisting) {
      window.miracleRockHouseMesh.visible = false;
    }
    const hidExistingRuins = Boolean(window.miracleSandRuinsBuilt && window.miracleSandRuinsMesh);
    if (hidExistingRuins) {
      if (window.miracleSandRuinsMesh.userData && typeof window.miracleSandRuinsMesh.userData.setRuinsActive === 'function') {
        window.miracleSandRuinsMesh.userData.setRuinsActive(false);
      } else {
        window.miracleSandRuinsMesh.visible = false;
      }
    }
    const prevBedrockFlattened = Boolean(window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && window.miracleCurrentBedrockMesh.userData.isFlattened);
    if (window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && typeof window.miracleCurrentBedrockMesh.userData.setFlattened === 'function') {
      window.miracleCurrentBedrockMesh.userData.setFlattened(false);
    }

    const sx = evSpot.sandSitePos ? evSpot.sandSitePos.x : MIRACLE_COASTAL_SAND_SITE.x;
    const sz = evSpot.sandSitePos ? evSpot.sandSitePos.z : MIRACLE_COASTAL_SAND_SITE.z;
    const sy = getMiracleOpenWorldGroundHeight(sx, sz);

    const sandGrp = new THREE.Group();
    const sandRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.1, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
    );
    sandRing.rotation.x = -Math.PI * 0.5;
    sandRing.position.y = 0.22;
    sandGrp.add(sandRing);
    sandGrp.position.set(sx, sy, sz);
    worldGroup.add(sandGrp);
    const sandLbl = createWorldLabel('🏖️ 바닷가 모래 터 (먼저 집 짓기)');
    miracleWorldMissionObjects.push({ mesh: sandGrp, label: sandLbl });

    const rockGrp = new THREE.Group();
    const rockRing = new THREE.Mesh(
      new THREE.RingGeometry(5.1, 5.8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    rockRing.rotation.x = -Math.PI * 0.5;
    rockRing.position.y = 0.24;
    rockGrp.add(rockRing);
    rockGrp.position.set(rx, ry, rz);
    worldGroup.add(rockGrp);
    const rockLbl = createWorldLabel('⛰️ 언덕 위 커다란 반석 터');
    miracleWorldMissionObjects.push({ mesh: rockGrp, label: rockLbl });

    const usedSpots = [
      { x: cx, z: cz, r: 4.0 },
      { x: rx, z: rz, r: 6.2 },
      { x: sx, z: sz, r: 5.5 }
    ];
    const stones = [];
    for (let i = 0; i < 4; i++) {
      let pos = null;
      for (let tries = 0; tries < 24; tries++) {
        const cand = findSafeOpenWorldOutdoorPos({
          cx: -90.5, cz: -8.5, minDist: 5.5, maxDist: 14.5, minSpacing: 3.8, avoidList: usedSpots
        });
        const shX = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(cand.z) : -105.0;
        if (cand.x > shX + 3.6) {
          pos = cand;
          break;
        }
      }
      if (!pos) {
        const fallbackOffsets = [[-93, -18], [-86, -18], [-94, -4], [-79, -11]];
        const fb = fallbackOffsets[i % fallbackOffsets.length];
        pos = { x: fb[0], y: getMiracleOpenWorldGroundHeight(fb[0], fb[1]), z: fb[1] };
      }
      usedSpots.push({ x: pos.x, z: pos.z, r: 3.8 });
      const sGrp = new THREE.Group();
      const isTimber = (i % 2 === 1);
      if (isTimber) {
        const p1 = createLowPolyMesh(new THREE.BoxGeometry(0.95, 0.22, 0.34), '#a8642c', 0, 0.20, 0, false);
        const p2 = createLowPolyMesh(new THREE.BoxGeometry(0.88, 0.20, 0.30), '#c88648', 0.04, 0.42, 0.02, false);
        const strap = createLowPolyMesh(new THREE.BoxGeometry(0.14, 0.46, 0.38), '#5c2d0c', 0, 0.30, 0, false);
        sGrp.add(p1, p2, strap);
      } else {
        const sMesh = createLowPolyMesh(new THREE.DodecahedronGeometry(0.46, 0), '#94a3b8', 0, 0.44, 0, false);
        sGrp.add(sMesh);
      }
      const sRing = new THREE.Mesh(
        new THREE.RingGeometry(0.66, 0.96, 16),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
      );
      sRing.rotation.x = -Math.PI * 0.5;
      sRing.position.y = 0.06;
      sGrp.add(sRing);
      sGrp.position.set(pos.x, pos.y, pos.z);
      worldGroup.add(sGrp);
      const sLbl = createWorldLabel(isTimber ? '🪵 건축용 목재' : '🪨 반석 주춧돌');
      sLbl.style.opacity = '0';
      const stObj = { mesh: sGrp, pos: new THREE.Vector3(pos.x, pos.y + 0.4, pos.z), baseY: pos.y, label: sLbl, done: false };
      stones.push(stObj);
      miracleWorldMissionObjects.push(stObj);
    }

    const modeNow = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    const hitsPerStage = (modeNow === 'kinder') ? 3 : (modeNow === 'junior' ? 4 : 5);

    miracleActiveFieldEvent.builderState = {
      phase: 'gather_near',
      stones,
      collected: 0,
      required: 4,
      rx, ry, rz,
      hidExistingRockHouse: hidExisting,
      hidExistingSandRuins: hidExistingRuins,
      prevBedrockFlattened,
      _completedCleanly: false,
      sandPos: new THREE.Vector3(sx, sy, sz),
      sandGrp, sandLbl,
      rockGrp, rockLbl,
      sandWarnCd: 0,
      buildStep: 0,
      maxBuildSteps: 4,
      stageHits: 0,
      hitsPerStage,
      actionCooldown: 0,
      isHoldingBuild: false,
      holdRepeatTimer: 0,
      stageCelebrating: false,
      completedStageCount: 0,
      stageCelebrateTimer: 0,
      walkTransition: null,
      tempSandHouseCollider: null,
      activeToolMesh: null,
      sandHouseBuilt: null,
      rockHouseBuilt: null,
      lightEffects: [],
      stormTimer: 0,
      stormDuration: 6.8,
      stormRain: [],
      windStreaks: [],
      rockAuraRing: null,
      thunder1Played: false,
      thunder2Played: false,
      stormFinishChimePlayed: false,
      sandCollapsed: false,
      tempParticles: []
    };
    miracleActiveFieldEvent.targetZone = { mesh: sandGrp, pos: new THREE.Vector3(sx, sy + 0.5, sz), label: sandLbl };
  } else if (evSpot.missionType === 'palm_parade') {
    if (typeof ensureMiracleCustomUI === 'function') ensureMiracleCustomUI();
    hideOpenWorldHudForMinigame(miracleActiveFieldEvent);
    miracleActiveFieldEvent.cutsceneActive = true;
    miracleActiveFieldEvent.cutsceneCameraActive = true;
    miracleActiveFieldEvent._p1CamUsed = true;

    const py = getMiracleOpenWorldGroundHeight(-3.2, 36.2);
    playerPos.set(-3.2, py, 36.2);
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      const yaw = setFlatYawToward(playerGroup, 0, 35.0);
      if (typeof playerFacing !== 'undefined') playerFacing = yaw;
    }

    let playerFrond = null;
    if (typeof playerLimbs !== 'undefined' && playerLimbs && typeof createPalmBranchMesh === 'function') {
      const pAnchor = playerLimbs.rGrip || playerLimbs.rWrist || playerLimbs.rArm;
      if (pAnchor) {
        playerFrond = createPalmBranchMesh(0.76);
        playerFrond.position.set(0, -0.35, 0.12);
        pAnchor.add(playerFrond);
      }
    }

    const crowd = [];
    const crowdZ = [30.5, 34.5, 38.5];
    [-3.35, 3.35].forEach((sx, sideIdx) => {
      crowdZ.forEach((sz, rowIdx) => {
        const sy = getMiracleOpenWorldGroundHeight(sx, sz);
        const npc = createLowPolyPersonMesh(rowIdx % 2 === 0 ? 'disciple' : 'villager', sideIdx * 3 + rowIdx + 1);
        npc.position.set(sx, sy, sz);
        npc.rotation.y = Math.atan2(0 - sx, 0);
        if (npc.userData && npc.userData.rArm && typeof createPalmBranchMesh === 'function') {
          const cf = createPalmBranchMesh(0.68);
          cf.position.set(0, -0.32, 0.1);
          npc.userData.rArm.add(cf);
        }
        worldGroup.add(npc);
        miracleWorldMissionObjects.push({ mesh: npc });
        crowd.push({ mesh: npc, baseY: sy, phase: sideIdx * 1.4 + rowIdx * 0.9 });
      });
    });

    const paradeGrp = new THREE.Group();
    const donkey = (typeof createLowPolyAnimalMesh === 'function')
      ? createLowPolyAnimalMesh('donkey', 0.92)
      : createLowPolyMesh(new THREE.BoxGeometry(0.8, 0.9, 1.5), '#94a3b8', 0, 0.45, 0, false);

    // 제자들의 겉옷 안장(마 21:7) & 굴레(상인용 짐 보따리는 숨김)
    let bridleAnchorL = null;
    let bridleAnchorR = null;
    if (donkey.userData) {
      if (donkey.userData.packL) donkey.userData.packL.visible = false;
      if (donkey.userData.packR) donkey.userData.packR.visible = false;
      if (donkey.userData.headGroup) {
        const bridleBand = createLowPolyMesh(new THREE.TorusGeometry(0.145, 0.018, 5, 10), '#5c3a21', 0, -0.04, 0.16, false);
        donkey.userData.headGroup.add(bridleBand);
        bridleAnchorL = new THREE.Object3D();
        bridleAnchorL.position.set(-0.14, -0.05, 0.14);
        bridleAnchorR = new THREE.Object3D();
        bridleAnchorR.position.set(0.14, -0.05, 0.14);
        donkey.userData.headGroup.add(bridleAnchorL, bridleAnchorR);
      }
    }
    const saddleCloakGrp = new THREE.Group();
    const cloakTop = createLowPolyMesh(new THREE.BoxGeometry(0.76, 0.08, 0.72), '#9a3412', 0, 1.13, -0.02, true);
    const cloakDropL = createLowPolyMesh(new THREE.BoxGeometry(0.06, 0.44, 0.62), '#9a3412', -0.385, 0.91, -0.02, true);
    cloakDropL.rotation.z = -0.08;
    const cloakDropR = createLowPolyMesh(new THREE.BoxGeometry(0.06, 0.44, 0.62), '#9a3412',  0.385, 0.91, -0.02, true);
    cloakDropR.rotation.z = 0.08;
    const cloakTrimL = createLowPolyMesh(new THREE.BoxGeometry(0.066, 0.055, 0.63), '#eab308', -0.39, 0.74, -0.02, false);
    cloakTrimL.rotation.z = -0.08;
    const cloakTrimR = createLowPolyMesh(new THREE.BoxGeometry(0.066, 0.055, 0.63), '#eab308',  0.39, 0.74, -0.02, false);
    cloakTrimR.rotation.z = 0.08;
    saddleCloakGrp.add(cloakTop, cloakDropL, cloakDropR, cloakTrimL, cloakTrimR);
    donkey.add(saddleCloakGrp);

    // 예수님 나귀 안장 위 착석 자세(양다리 걸터앉기 + 겉옷 드레이프 + 고삐/축복 손짓)
    const jesus = createLowPolyPersonMesh('jesus', 0);
    jesus.position.set(0, 0.30, -0.04);
    const ju = jesus.userData || {};
    const jBodyRoot = ju.bodyRoot || jesus;
    const standingSkirt = ju.skirtMesh || jBodyRoot.getObjectByName('skirtMesh');
    if (standingSkirt) standingSkirt.visible = false;

    const hideDirectSkinMeshes = (grp) => {
      if (!grp || !Array.isArray(grp.children)) return;
      for (let i = 0; i < grp.children.length; i++) {
        if (grp.children[i] && grp.children[i].isMesh) grp.children[i].visible = false;
      }
    };

    const seatedRobeGrp = new THREE.Group();
    const seatPelvis = createLowPolyMesh(new THREE.CylinderGeometry(0.25, 0.34, 0.30, 10), '#eceae6', 0, 0.84, 0.01, true);
    seatPelvis.scale.set(1.12, 1.0, 0.88);
    const lapDrape = createLowPolyMesh(new THREE.BoxGeometry(0.44, 0.16, 0.30), '#eceae6', 0, 0.77, 0.16, true);
    lapDrape.rotation.x = 0.22;
    const backDrape = createLowPolyMesh(new THREE.BoxGeometry(0.40, 0.24, 0.16), '#dad6cf', 0, 0.76, -0.17, true);
    backDrape.rotation.x = -0.24;
    const hipCapL = createLowPolyMesh(new THREE.DodecahedronGeometry(0.135, 0), '#eceae6', -0.22, 0.74, 0.03, true);
    const hipCapR = createLowPolyMesh(new THREE.DodecahedronGeometry(0.135, 0), '#eceae6',  0.22, 0.74, 0.03, true);
    seatedRobeGrp.add(seatPelvis, lapDrape, backDrape, hipCapL, hipCapR);
    jBodyRoot.add(seatedRobeGrp);

    if (ju.lLeg) {
      hideDirectSkinMeshes(ju.lLeg);
      ju.lLeg.position.set(-0.23, 0.74, 0.03);
      ju.lLeg.rotation.order = 'YXZ';
      ju.lLeg.rotation.set(-0.95, -0.48, -0.18);
      ju.lLeg.add(createLowPolyMesh(new THREE.CylinderGeometry(0.135, 0.122, 0.36, 9), '#eceae6', 0, -0.17, 0, true));
    }
    if (ju.rLeg) {
      hideDirectSkinMeshes(ju.rLeg);
      ju.rLeg.position.set(0.23, 0.74, 0.03);
      ju.rLeg.rotation.order = 'YXZ';
      ju.rLeg.rotation.set(-0.95, 0.48, 0.18);
      ju.rLeg.add(createLowPolyMesh(new THREE.CylinderGeometry(0.135, 0.122, 0.36, 9), '#eceae6', 0, -0.17, 0, true));
    }
    if (ju.lKnee) {
      hideDirectSkinMeshes(ju.lKnee);
      ju.lKnee.rotation.x = 1.04;
      const lKneeCapRobe = createLowPolyMesh(new THREE.DodecahedronGeometry(0.122, 0), '#eceae6', 0, 0, 0.01, true);
      lKneeCapRobe.scale.set(1.02, 0.96, 1.08);
      ju.lKnee.add(
        lKneeCapRobe,
        createLowPolyMesh(new THREE.CylinderGeometry(0.118, 0.158, 0.34, 10), '#eceae6', 0, -0.16, 0.005, true),
        createLowPolyMesh(new THREE.CylinderGeometry(0.155, 0.162, 0.045, 10), '#dad6cf', 0, -0.32, 0.005, false)
      );
    }
    if (ju.rKnee) {
      hideDirectSkinMeshes(ju.rKnee);
      ju.rKnee.rotation.x = 1.04;
      const rKneeCapRobe = createLowPolyMesh(new THREE.DodecahedronGeometry(0.122, 0), '#eceae6', 0, 0, 0.01, true);
      rKneeCapRobe.scale.set(1.02, 0.96, 1.08);
      ju.rKnee.add(
        rKneeCapRobe,
        createLowPolyMesh(new THREE.CylinderGeometry(0.118, 0.158, 0.34, 10), '#eceae6', 0, -0.16, 0.005, true),
        createLowPolyMesh(new THREE.CylinderGeometry(0.155, 0.162, 0.045, 10), '#dad6cf', 0, -0.32, 0.005, false)
      );
    }
    if (ju.lAnkle) ju.lAnkle.rotation.x = 0.14;
    if (ju.rAnkle) ju.rAnkle.rotation.x = 0.14;
    if (ju.rArm) {
      ju.rArm.rotation.set(-0.72, 0, -0.12);
      if (ju.rElbow) ju.rElbow.rotation.x = -0.58;
    }
    if (ju.lArm) {
      ju.lArm.rotation.set(-1.18, 0, -0.22);
      if (ju.lElbow) ju.lElbow.rotation.x = -0.52;
    }

    const reinGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 5);
    const reinL = createLowPolyMesh(reinGeo, '#785233', 0, 1.2, 0.3, false);
    const reinR = createLowPolyMesh(reinGeo, '#785233', 0, 1.2, 0.3, false);

    paradeGrp.add(donkey, jesus, reinL, reinR);
    const startZ = 25.0;
    const endZ = 40.5;
    const finaleEndZ = 43.8;
    const dy0 = getMiracleOpenWorldGroundHeight(0, startZ);
    paradeGrp.position.set(0, dy0, startZ);
    worldGroup.add(paradeGrp);
    miracleWorldMissionObjects.push({ mesh: paradeGrp });

    const modeNow = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    const reqHits = (modeNow === 'kinder') ? 5 : (modeNow === 'junior' ? 6 : 8);
    const noteSpeed = (modeNow === 'kinder') ? 38 : (modeNow === 'junior' ? 48 : 58);
    const spawnInterval = (modeNow === 'kinder') ? 1.50 : (modeNow === 'junior' ? 1.25 : 1.05);
    const hitHalfW = (modeNow === 'kinder') ? 13 : (modeNow === 'junior' ? 10 : 8.5);
    const stepZ = (endZ - startZ) / reqHits;
    const baseWalkSpeed = stepZ / (spawnInterval * 0.94);

    miracleActiveFieldEvent.palmState = {
      phase: 'parade',
      hits: 0,
      reqHits,
      hitCenter: 22,
      hitHalfW,
      noteSpeed,
      spawnInterval,
      spawnTimer: spawnInterval * 0.85,
      notes: [{ pos: 88, done: false, missed: false }],
      paradeGrp,
      donkey,
      jesus,
      reinL,
      reinR,
      bridleAnchorL,
      bridleAnchorR,
      startZ,
      endZ,
      finaleEndZ,
      stepZ,
      baseWalkSpeed,
      donkeyZ: startZ,
      targetDonkeyZ: startZ,
      walkPhase: 0,
      currentMoveSpeed: 0,
      combo: 0,
      maxCombo: 0,
      lastJudge: '',
      judgeTimer: 0,
      crowd,
      playerFrond,
      playerWaveTimer: 0,
      crowdCheerTimer: 0,
      finaleTimer: 0,
      feedbackText: '잎사귀가 황금 원에 들어올 때 맞춰 누르면 예수님이 앞으로 걸어오세요!',
      tempParticles: []
    };
    miracleActiveFieldEvent.targetZone = { pos: new THREE.Vector3(0, dy0 + 1.0, 36.0) };
    syncMiraclePalmUI(miracleActiveFieldEvent);
  } else if (evSpot.missionType === 'washfeet_service') {
    if (typeof ensureMiracleCustomUI === 'function') ensureMiracleCustomUI();
    const upInfo = window.miracleUpperRoomInfo;
    const roomCenter = (upInfo && upInfo.upperRoomCenter)
      ? upInfo.upperRoomCenter.clone()
      : new THREE.Vector3(-24.8, getMiracleOpenWorldGroundHeight(-24, 58) + 4.01, 58.0);
    const stairBase = (upInfo && upInfo.stairBasePos)
      ? upInfo.stairBasePos.clone()
      : new THREE.Vector3(-18.5, getMiracleOpenWorldGroundHeight(-18.5, 62.5), 62.5);
    const towelPos = findSafeOpenWorldOutdoorPoint(stairBase.x + 0.4, stairBase.z - 2.2, 0.9);
    const towelY = getMiracleOpenWorldGroundHeight(towelPos.x, towelPos.z);

    const tGrp = new THREE.Group();
    const tMesh = (typeof createFoldedTowelMesh === 'function')
      ? createFoldedTowelMesh(1.18)
      : createLowPolyMesh(new THREE.BoxGeometry(0.6, 0.25, 0.6), '#f8fafc', 0, 0.2, 0, false);
    const tRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.08, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    tRing.rotation.x = -Math.PI * 0.5;
    tRing.position.y = 0.06;
    tGrp.add(tMesh, tRing);
    tGrp.position.set(towelPos.x, towelY, towelPos.z);
    worldGroup.add(tGrp);
    const tLbl = createWorldLabel('🧺 깨끗한 아마포 수건');
    miracleWorldMissionObjects.push({ mesh: tGrp, label: tLbl });

    const rGrp = new THREE.Group();
    const rRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.60, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    rRing.rotation.x = -Math.PI * 0.5;
    rRing.position.y = 0.08;
    rGrp.add(rRing);
    rGrp.position.set(roomCenter.x, roomCenter.y, roomCenter.z);
    rGrp.visible = false;
    worldGroup.add(rGrp);
    const rLbl = createWorldLabel('🏠 2층 다락방 물대야 앞');
    rLbl.style.opacity = '0';
    miracleWorldMissionObjects.push({ mesh: rGrp, label: rLbl });

    const modeNow = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    const discipleSpecs = (modeNow === 'kinder')
      ? [{ name: '베드로', preset: 'peter' }, { name: '요한', preset: 'john' }]
      : [{ name: '베드로', preset: 'peter' }, { name: '야고보', preset: 'james' }, { name: '요한', preset: 'john' }];
    const disciples = discipleSpecs.map(d => d.name);
    const disciplePresets = discipleSpecs.map(d => d.preset);
    const scrubTargetPx = (modeNow === 'kinder') ? 320 : (modeNow === 'junior' ? 440 : 540);
    bindMiracleWashFeetDragLayer();
    window.__ep4PlayerTwoHandCarry = false;

    miracleActiveFieldEvent.washState = {
      phase: 'grab_towel',
      towelObj: { mesh: tGrp, pos: new THREE.Vector3(towelPos.x, towelY + 0.35, towelPos.z), label: tLbl },
      roomCenter,
      roomRingObj: { mesh: rGrp, pos: roomCenter.clone(), label: rLbl, goalY: roomCenter.y },
      disciples,
      disciplePresets,
      discipleIdx: 0,
      cleanPct: 0,
      scrubTargetPx,
      scrubPhase: 0,
      pouring: false,
      pourTimer: 0,
      _lastPourDropAt: 0,
      phaseTimer: 0,
      scrubAnimTimer: 0,
      scrubSign: 1,
      kneelBlend: 0,
      walkPath: null,
      walkSegIdx: 0,
      dragging: false,
      dragPointerId: null,
      lastDragX: 0,
      lastDragY: 0,
      discMesh: null,
      stoolMesh: null,
      dustL: null,
      dustR: null,
      towelProp: null,
      playerProp: null,
      waistTowelObj: null,
      pitcherProp: null,
      wipeTowelObj: null,
      feetPos: null,
      droplets: []
    };
    miracleActiveFieldEvent.targetZone = miracleActiveFieldEvent.washState.roomRingObj;
  } else if (evSpot.missionType === 'samaritan_care') {
    if (typeof ensureMiracleCustomUI === 'function') ensureMiracleCustomUI();
    const innInfo = window.miracleJerichoInnInfo;
    if (innInfo && innInfo.patientWrap) {
      innInfo.patientWrap.visible = false;
    }
    let trPos = null;
    for (let tries = 0; tries < 25; tries++) {
      const cand = findSafeOpenWorldOutdoorPos({
        cx: 13, cz: 15, minDist: 6, maxDist: 16, pad: 2.3
      });
      if (Math.hypot(cand.x - 24, cand.z - 24) > 8.6) {
        trPos = cand;
        break;
      }
    }
    if (!trPos) {
      const fb = findSafeOpenWorldOutdoorPoint(10.5, 14.5, 2.0);
      trPos = { x: fb.x, y: getMiracleOpenWorldGroundHeight(fb.x, fb.z), z: fb.z };
    }

    const bedWorld = (innInfo && innInfo.bedWorldPos)
      ? innInfo.bedWorldPos.clone()
      : new THREE.Vector3(25.15, getMiracleOpenWorldGroundHeight(25.15, 23.65), 23.65);

    const trGrp = new THREE.Group();
    const trYaw = Math.atan2(bedWorld.x - trPos.x, bedWorld.z - trPos.z) + 0.35;
    trGrp.rotation.y = trYaw;

    // 길바닥 흙먼지 · 작은 자갈 장식 (어색한 사각 매트 대신 자연스러운 노면 표현)
    const dustPatchGrp = new THREE.Group();
    const dustMain = createLowPolyMesh(new THREE.CylinderGeometry(0.95, 1.05, 0.03, 9), '#b89b6e', 0, 0.015, 0, false);
    dustMain.scale.set(0.95, 1, 1.35);
    dustPatchGrp.add(dustMain);
    [[-0.55, 0.42, 0.09], [0.48, -0.55, 0.08], [-0.42, -0.78, 0.07], [0.58, 0.35, 0.06]].forEach(([px, pz, pr]) => {
      const pbl = createLowPolyMesh(new THREE.DodecahedronGeometry(pr, 0), '#94a3b8', px, 0.04, pz, false);
      pbl.scale.set(1.2, 0.55, 1.0);
      dustPatchGrp.add(pbl);
    });

    // 여관 병상과 100% 동일한 캐릭터 (villager_m, 37) + 고해상도 리그 고정
    const trMesh = createLowPolyPersonMesh('villager_m', 37);
    trMesh.autoUpdate = false;
    if (Array.isArray(trMesh.levels)) {
      trMesh.levels.forEach((lv, li) => { if (lv && lv.object) lv.object.visible = (li === 0); });
    }
    trMesh.scale.set(0.88, 0.88, 0.88);
    trMesh.rotation.set(-Math.PI * 0.5, 0, 0);
    trMesh.position.set(0, 0.20, 0.86);

    const tu = trMesh.userData || {};
    if (tu.lLeg) tu.lLeg.rotation.set(-0.22, 0, 0.04);
    if (tu.lKnee) tu.lKnee.rotation.set(0.45, 0, 0);
    if (tu.rLeg) tu.rLeg.rotation.set(-0.06, 0, -0.05);
    if (tu.rKnee) tu.rKnee.rotation.set(0.14, 0, 0);
    if (tu.lArm) tu.lArm.rotation.set(-0.20, 0, -0.18);
    if (tu.rArm) tu.rArm.rotation.set(-0.14, 0, 0.22);
    if (tu.lElbow) tu.lElbow.rotation.set(-0.35, 0, 0);
    if (tu.rElbow) tu.rElbow.rotation.set(-0.28, 0, 0);
    if (tu.head) tu.head.rotation.set(0.14, 0.18, 0);

    // 병상 캐릭터와 동일 규격의 머리 붕대 + 팔 붕대 (3단계 치료 시 표시)
    let headBandage = null;
    if (tu.head) {
      headBandage = createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 8), '#f8fafc', 0, 0.10, 0, false);
      headBandage.visible = false;
      tu.head.add(headBandage);
    }
    let armBandage = null;
    const armAnchor = tu.rElbow || tu.rArm;
    if (armAnchor) {
      armBandage = createLowPolyMesh(new THREE.CylinderGeometry(0.112, 0.116, 0.15, 8), '#f8fafc', 0, -0.09, 0, false);
      armBandage.visible = false;
      armAnchor.add(armBandage);
    }

    // 1단계(포도주 닦기)에서 지워지는 이마·팔·겉옷의 상처/먼지 자국
    const woundMarks = [];
    if (tu.head) {
      const mHead = createLowPolyMesh(new THREE.DodecahedronGeometry(0.055, 0), '#7f1d1d', 0.06, 0.09, 0.228, false);
      mHead.scale.set(1.25, 0.55, 0.35);
      tu.head.add(mHead);
      woundMarks.push(mHead);
    }
    if (armAnchor) {
      const mArm = createLowPolyMesh(new THREE.DodecahedronGeometry(0.048, 0), '#881337', 0, -0.09, 0.098, false);
      mArm.scale.set(1.1, 0.9, 0.45);
      armAnchor.add(mArm);
      woundMarks.push(mArm);
    }
    if (tu.torsoPivot) {
      const mRobe = createLowPolyMesh(new THREE.DodecahedronGeometry(0.072, 0), '#78350f', 0.08, 1.24, 0.225, false);
      mRobe.scale.set(1.2, 0.85, 0.35);
      tu.torsoPivot.add(mRobe);
      woundMarks.push(mRobe);
    }

    const trRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
    );
    trRing.rotation.x = -Math.PI * 0.5;
    trRing.position.y = 0.05;
    trGrp.add(trMesh, trRing);
    trGrp.position.set(trPos.x, trPos.y, trPos.z);
    worldGroup.add(trGrp);

    // 바닥 재질은 환자와 분리해 쓰러졌던 길바닥 제자리에 고정
    dustPatchGrp.position.set(trPos.x, trPos.y, trPos.z);
    dustPatchGrp.rotation.y = trYaw;
    worldGroup.add(dustPatchGrp);
    miracleWorldMissionObjects.push({ mesh: dustPatchGrp, label: null });

    const trLbl = createWorldLabel('🤕 길가에 쓰러진 여행자');
    miracleWorldMissionObjects.push({ mesh: trGrp, label: trLbl });

    // 플레이어가 무릎 꿇을 측면(-1 왼쪽 우선, 장애물 없을 시 선택) 사전 계산
    let kneelSide = -1;
    if (typeof isMiracleNpcPointClear === 'function') {
      const rX = Math.cos(trYaw), rZ = -Math.sin(trYaw), fX = Math.sin(trYaw), fZ = Math.cos(trYaw);
      const lx = trPos.x - rX * 0.98 - fX * 0.28, lz = trPos.z - rZ * 0.98 - fZ * 0.28;
      const rx = trPos.x + rX * 0.98 - fX * 0.28, rz = trPos.z + rZ * 0.98 - fZ * 0.28;
      if (!isMiracleNpcPointClear(lx, lz, 0.55) && isMiracleNpcPointClear(rx, rz, 0.55)) {
        kneelSide = 1;
      }
    }

    const bedGrp = new THREE.Group();
    const bedRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.60, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    bedRing.rotation.x = -Math.PI * 0.5;
    bedRing.position.y = 0.08;
    bedGrp.add(bedRing);
    bedGrp.position.set(bedWorld.x, bedWorld.y, bedWorld.z);
    bedGrp.visible = false;
    worldGroup.add(bedGrp);
    const bedLbl = createWorldLabel('🛏️ 여관 안 병상 (다친 이웃 모시기)');
    bedLbl.style.opacity = '0';
    miracleWorldMissionObjects.push({ mesh: bedGrp, label: bedLbl });

    miracleActiveFieldEvent.samaritanState = {
      phase: 'find_traveler',
      travelerGrp: trGrp,
      travelerMesh: trMesh,
      dustPatchGrp,
      trRing,
      headBandage,
      armBandage,
      woundMarks,
      treatProps: null,
      kneelSide,
      kneelPos: null,
      kneelYaw: trYaw,
      camPos: null,
      camLook: null,
      travelerPos: new THREE.Vector3(trPos.x, trPos.y, trPos.z),
      travelerLbl: trLbl,
      bedPos: bedWorld,
      bedGrp,
      bedLbl,
      stepIdx: 0,
      animLock: false,
      animTimer: 0,
      animKind: null,
      animDuration: 1.35,
      _stepBandageShown: false,
      _lastTreatParticleAt: 0,
      phaseTimer: 0,
      _choicesRendered: false,
      _guideSyncRegistered: false,
      paceMeter: 0,
      escortCurrentSpeed: 2.9,
      escortRestTimer: 0,
      escortWarnCd: 0,
      escortSweatCd: 0,
      escortLimpPhase: 0,
      escortLastPlayerPos: null,
      helpStartPlayerPos: null,
      helpStartPlayerYaw: 0,
      helpStartGrpPos: null,
      helpStartGrpYaw: trYaw,
      helpEndYaw: trYaw,
      layStartGrpPos: null,
      layStartRotY: 0,
      layStartPlayerPos: null,
      layBedWrapPos: null,
      curHeading: trYaw,
      tempParticles: []
    };
    miracleActiveFieldEvent.targetZone = { mesh: trGrp, pos: new THREE.Vector3(trPos.x, trPos.y + 0.5, trPos.z), label: trLbl };
  } else if (evSpot.missionType === 'lepers_gratitude') {
    const cPos = new THREE.Vector3(-16, getMiracleOpenWorldGroundHeight(-16, 16), 16);
    const used = [{ x: cx, z: cz, r: 4.5 }];
    const villagers = [];
    const dismissMsgs = [
      '가족들을 빨리 만나러 가야 해서 바빠요!',
      '제사장에게 인사만 하고 집에 갈 거예요!',
      '몸이 다 나았으니 어서 시장 구경을 갈래요!',
      '친구들이 기다리고 있어서 먼저 갑니다!',
      '이제 건강해졌으니 밀린 일부터 해야죠!',
      '어휴, 감사 인사는 나중에 천천히 해도 되겠죠?',
      '고향 마을에 먼저 소식을 전해야 해요!',
      '배가 고파서 빵집으로 바로 가려구요!',
      '다른 아홉 명처럼 저도 제 갈 길 가렵니다!'
    ];
    for (let i = 0; i < 10; i++) {
      const p = findSafeOpenWorldOutdoorPos({
        cx: -16, cz: 16, minDist: 5.5, maxDist: 30, minSpacing: 4.8, avoidList: used
      });
      used.push({ x: p.x, z: p.z, r: 4.8 });
      const isGrateful = (i === 9);
      const npc = createLowPolyPersonMesh(isGrateful ? 'disciple' : 'villager', (i % 7) + 1);
      npc.position.set(p.x, p.y, p.z);
      npc.rotation.y = Math.random() * Math.PI * 2;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 1.08, 18),
        new THREE.MeshBasicMaterial({ color: isGrateful ? 0xfbbf24 : 0x94a3b8, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.07;
      npc.add(ring);
      worldGroup.add(npc);
      const lbl = createWorldLabel(isGrateful ? '🙏 생각에 잠긴 사마리아인' : '🙂 고침 받은 사람');
      lbl.style.opacity = '0';
      const vObj = {
        mesh: npc,
        ring,
        label: lbl,
        pos: new THREE.Vector3(p.x, p.y, p.z),
        isGrateful,
        checked: false,
        msg: dismissMsgs[i % dismissMsgs.length]
      };
      villagers.push(vObj);
      miracleWorldMissionObjects.push(vObj);
    }

    const modeNow = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
    miracleActiveFieldEvent.lepersState = {
      phase: 'search_ten',
      center: cPos,
      villagers,
      samaritan: villagers[9],
      checkedDecoys: 0,
      hintThreshold: (modeNow === 'kinder') ? 2 : 4,
      hintUnlocked: false,
      hintBeam: null,
      jesusZone: null,
      cutTimer: 0,
      samaritanHeading: 0,
      tempParticles: []
    };
    miracleActiveFieldEvent.targetZone = { pos: cPos.clone() };
  }

  syncMiracleMissionStatusPanel();
}

function spawnPersistentRockHouse(cx = MIRACLE_COASTAL_ROCK_SITE.x, cz = MIRACLE_COASTAL_ROCK_SITE.z) {
  if (window.miracleRockHouseBuilt && window.miracleRockHouseMesh) {
    window.miracleRockHouseMesh.visible = true;
    return window.miracleRockHouseMesh;
  }
  let houseGrp = null;
  if (typeof addJudeanRoadsideBuilding === 'function') {
    houseGrp = addJudeanRoadsideBuilding(cx, cz, 1, MIRACLE_ROCK_HOUSE_YAW, 0.92, false);
  }
  window.miracleRockHouseBuilt = true;
  window.miracleRockHouseMesh = houseGrp;

  if (typeof miracleSunSystem !== 'undefined' && miracleSunSystem) {
    miracleSunSystem.cullBuilt = false;
  }
  return houseGrp;
}

function spawnPersistentSandHouseRuins(cx = MIRACLE_COASTAL_SAND_SITE.x, cz = MIRACLE_COASTAL_SAND_SITE.z) {
  if (window.miracleSandRuinsBuilt && window.miracleSandRuinsMesh) {
    if (window.miracleSandRuinsMesh.userData && typeof window.miracleSandRuinsMesh.userData.setRuinsActive === 'function') {
      window.miracleSandRuinsMesh.userData.setRuinsActive(true);
    } else {
      window.miracleSandRuinsMesh.visible = true;
    }
    return window.miracleSandRuinsMesh;
  }
  let ruinsGrp = null;
  if (typeof window.createPersistentSandHouseRuinsMesh === 'function') {
    ruinsGrp = window.createPersistentSandHouseRuinsMesh(cx, cz);
    if (ruinsGrp) worldGroup.add(ruinsGrp);
  }
  window.miracleSandRuinsBuilt = true;
  window.miracleSandRuinsMesh = ruinsGrp;
  return ruinsGrp;
}

function spawnPersistentMustardTree(cx = 46, cz = -20) {
  return spawnPersistentMustardShrub(cx, cz, MIRACLE_MUSTARD_GROW_DURATION_SEC);
}

function finishMiracleFieldEvent(evSpot) {
  if (miracleActiveFieldEvent) {
    if (evSpot && evSpot.id === 'ev_paralytic') {
      miracleActiveFieldEvent.keepParalyticRoofOpen = true;
    }
    if (miracleActiveFieldEvent.builderState) {
      miracleActiveFieldEvent.builderState._completedCleanly = true;
    }
    if (miracleActiveFieldEvent.messenger) miracleActiveFieldEvent.messenger.walkHomeOnClear = true;
    if (Array.isArray(miracleActiveFieldEvent.reusedEscortNpcs) && miracleActiveFieldEvent.reusedEscortNpcs.length > 0) {
      miracleActiveFieldEvent.walkHomeEscortOnClear = true;
    }
  }
  clearMiracleFieldEventObjects();
  evSpot.completed = true;
  if (evSpot.id === 'ev_paralytic' && window.miracleParalyticHouseInfo && typeof window.miracleParalyticHouseInfo.setRoofOpened === 'function') {
    window.miracleParalyticHouseInfo.setRoofOpened(true);
  }
  evSpot._requireLeaveZone = true;
  evSpot._prompted = performance.now();

  // 반석 위에 집 짓기 미션 후 갇힘 방지 안전 텔레포트 + 영구 반석 주택 & 모래 집 붕괴 잔해 유지
  if (evSpot.id === 'par_builder') {
    evSpot._houseBuilt = true;
    const rx = evSpot.x + (evSpot.targetOffset ? evSpot.targetOffset.x : 5);
    const rz = evSpot.z + (evSpot.targetOffset ? evSpot.targetOffset.z : 11);
    const sx = evSpot.sandSitePos ? evSpot.sandSitePos.x : MIRACLE_COASTAL_SAND_SITE.x;
    const sz = evSpot.sandSitePos ? evSpot.sandSitePos.z : MIRACLE_COASTAL_SAND_SITE.z;

    if (window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && typeof window.miracleCurrentBedrockMesh.userData.setFlattened === 'function') {
      window.miracleCurrentBedrockMesh.userData.setFlattened(true, 1.0);
    }
    spawnPersistentRockHouse(rx, rz);
    spawnPersistentSandHouseRuins(sx, sz);

    const safeX = rx - 5.6;
    const safeZ = rz - 0.8;
    playerPos.set(safeX, getMiracleOpenWorldGroundHeight(safeX, safeZ), safeZ);
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      const yaw = Math.atan2(rx - safeX, rz - safeZ);
      playerGroup.rotation.y = yaw;
      if (typeof playerFacing !== 'undefined') playerFacing = yaw;
    }
    if (typeof cameraYaw !== 'undefined') cameraYaw = -1.20;
    if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = -1.20;
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
  }

  if (evSpot.ring && evSpot.ring.material) evSpot.ring.material.color.setHex(0x10b981);
  if (evSpot.kneeAura && evSpot.kneeAura.userData) {
    const ku = evSpot.kneeAura.userData;
    if (ku.outerMat) ku.outerMat.color.setHex(0x10b981);
    if (ku.groundRing && ku.groundRing.material) ku.groundRing.material.color.setHex(0x10b981);
  }
  if (evSpot.label) evSpot.label.innerHTML = `✅ ${evSpot.title} (인사·다시하기)`;

  if (Array.isArray(evSpot.unlockNotebookIds)) {
    evSpot.unlockNotebookIds.forEach(id => unlockMiracleNotebookEntry(id, false));
  }
  if (typeof window.recordMiracleMissionCompleted === 'function') {
    window.recordMiracleMissionCompleted(evSpot.id, { deferPopup: true });
  }

  playSfx('clear');
  openMiracleDialog({
    speaker: evSpot.completeSpeaker || '예수님',
    category: evSpot.category || 'story',
    text: evSpot.completeText,
    voiceKey: evSpot.completeVoiceKey || (evSpot.id ? `${evSpot.id}_02` : null),
    quiz: (currentMode === 'kinder') ? null : evSpot.quiz,
    btnText: '📖 탐험수첩에 기록 완료!',
    hideCancel: true,
    onConfirm: () => {
      if (typeof window.flushPendingFootstepsCardAward === 'function') {
        setTimeout(() => window.flushPendingFootstepsCardAward(), 220);
      }
    }
  });
}

function updateMiracleFieldEventFrame(dt, now) {
  if (!miracleActiveFieldEvent) return;
  const fe = miracleActiveFieldEvent;
  const evSpot = fe.spot;
  const tSec = now * 0.001;

  if (fe.auraGroup && fe.auraGroup.userData && typeof fe.auraGroup.userData.animate === 'function') {
    fe.auraGroup.userData.animate(tSec);
  }

  // =========================================================================
  // [전용 컷신 1] 중풍병자 지붕 뚫림 → 4줄 밧줄 하강 → 예수님 위를 올려다보심 → 용서 선포 → 기쁨의 치유·걸어나감
  // =========================================================================
  if (fe.cutsceneActive && fe.cutsceneType === 'paralytic_roof') {
    fe.cutsceneTimer += dt;
    const cp = fe.cutsceneProps || {};
    const hInfo = window.miracleParalyticHouseInfo;
    const eg = fe.escortGroup ? fe.escortGroup.mesh : null;
    const eud = (eg && eg.userData) ? eg.userData : {};
    const holeX = (cp.holeX !== undefined) ? cp.holeX : (hInfo ? hInfo.holeWorldPos.x : (evSpot.goalPos.x - 0.98));
    const holeZ = (cp.holeZ !== undefined) ? cp.holeZ : (hInfo ? hInfo.holeWorldPos.z : (evSpot.goalPos.z + 0.15));
    const roofY = (cp.roofY !== undefined) ? cp.roofY : (hInfo ? hInfo.roofTopY : playerPos.y);
    const floorY = (cp.floorY !== undefined) ? cp.floorY : (hInfo ? hInfo.interiorFloorY : (roofY - 3.87));
    const dropSpan = Math.max(2.6, roofY - floorY);
    const insideJesus = hInfo ? hInfo.insideJesus : null;
    const insideCrowd = (hInfo && Array.isArray(hInfo.insideCrowd)) ? hInfo.insideCrowd : [];
    const patient = eud.patient || null;
    const stretcherOnly = eud.stretcherOnly || null;
    const ropes = Array.isArray(cp.ropes) ? cp.ropes : [];
    const poleLocalY = (eud.poleLocalY !== undefined) ? eud.poleLocalY : 0.22;

    const getNpcHandWorldPos = (npc, isLeft, outVec) => {
      if (!npc) return outVec.set(holeX, roofY + 1.0, holeZ);
      const grip = npc.getObjectByName(isLeft ? 'handGripL' : 'handGripR');
      if (grip) {
        grip.getWorldPosition(outVec);
        return outVec;
      }
      const arm = npc.userData ? (isLeft ? npc.userData.lArm : npc.userData.rArm) : null;
      if (arm) {
        outVec.set(0, -0.60, 0.04).applyMatrix4(arm.matrixWorld);
        return outVec;
      }
      npc.getWorldPosition(outVec);
      outVec.y += 1.05;
      return outVec;
    };

    const orientRopeBetween = (mesh, pA, pB) => {
      if (!mesh || !pA || !pB) return;
      if (!window._paralyticRopeDirTmp) {
        window._paralyticRopeDirTmp = new THREE.Vector3();
        window._paralyticRopeUpVec = new THREE.Vector3(0, 1, 0);
      }
      const dir = window._paralyticRopeDirTmp.subVectors(pB, pA);
      const dist = dir.length();
      if (dist < 0.006) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
      mesh.scale.set(1, dist, 1);
      dir.divideScalar(dist);
      mesh.quaternion.setFromUnitVectors(window._paralyticRopeUpVec, dir);
    };

    const poseLowerFriendsAndRopes = (dropDepth, swingAmp = 1.0) => {
      ropes.forEach((rp, idx) => {
        const fr = rp.friend;
        if (!fr || !fr.userData) return;
        if (rp.isInEg) {
          fr.position.set(rp.slotX, 0, rp.slotZ);
          fr.rotation.y = Math.atan2(rp.rx - rp.slotX, rp.rz - rp.slotZ);
        } else {
          fr.position.set(rp.slotX, roofY, rp.slotZ);
          fr.rotation.y = Math.atan2((holeX + rp.rx) - rp.slotX, (holeZ + rp.rz) - rp.slotZ);
        }
        const phaseOff = idx * 1.15;
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(fr, {
            speed: 0,
            isMoving: false,
            lArmX: -0.92 + Math.sin(tSec * 4.8 + phaseOff) * 0.22 * swingAmp,
            rArmX: -0.92 - Math.sin(tSec * 4.8 + phaseOff) * 0.22 * swingAmp,
            lArmZ: 0.45,
            rArmZ: -0.45,
            dampRate: 14
          }, dt);
        }
        if (fr.userData.head) {
          fr.userData.head.rotation.x = THREE.MathUtils.damp(fr.userData.head.rotation.x, 0.48, 8, dt);
        }
      });

      if (eg) eg.updateMatrixWorld(true);
      const lHand = new THREE.Vector3();
      const rHand = new THREE.Vector3();
      const knotPos = new THREE.Vector3();
      ropes.forEach(rp => {
        if (!rp.friend) return;
        if (!rp.isInEg) rp.friend.updateMatrixWorld(true);
        getNpcHandWorldPos(rp.friend, true, lHand);
        getNpcHandWorldPos(rp.friend, false, rHand);
        const upperHand = (lHand.y >= rHand.y) ? lHand : rHand;
        const lowerHand = (lHand.y >= rHand.y) ? rHand : lHand;
        knotPos.set(holeX + rp.rx, roofY + poleLocalY - dropDepth, holeZ + rp.rz);

        orientRopeBetween(rp.mainMesh, lowerHand, knotPos);
        orientRopeBetween(rp.gripMesh, upperHand, lowerHand);
        orientRopeBetween(rp.tailMesh, upperHand, rp.coilPos);
      });
    };

    const jWorld = new THREE.Vector3(holeX, floorY, holeZ - 1.93);
    if (insideJesus) insideJesus.getWorldPosition(jWorld);

    // 실내 컷신 동안 카메라와 예수님·중풍병자 사이 시선축에 걸리는 실내 청중이 화면을 가리지 않도록 자동 가림 처리
    const keepParalyticIndoorSightlineClear = (camPos, targetA, targetB) => {
      if (!Array.isArray(insideCrowd) || insideCrowd.length === 0) return;
      const pTmp = window._paralyticCrowdTmp || (window._paralyticCrowdTmp = new THREE.Vector3());
      const distToSegXZ = (pt, a, b) => {
        const vx = b.x - a.x;
        const vz = b.z - a.z;
        const lenSq = vx * vx + vz * vz;
        if (lenSq < 1e-6) return Math.hypot(pt.x - a.x, pt.z - a.z);
        const t = ((pt.x - a.x) * vx + (pt.z - a.z) * vz) / lenSq;
        if (t < -0.05 || t > 1.05) return 999;
        const clampedT = Math.max(0, Math.min(1, t));
        return Math.hypot(pt.x - (a.x + vx * clampedT), pt.z - (a.z + vz * clampedT));
      };
      insideCrowd.forEach((pMesh, ci) => {
        if (!pMesh || ci >= 6) return;
        pMesh.getWorldPosition(pTmp);
        const dCam = Math.hypot(pTmp.x - camPos.x, pTmp.z - camPos.z);
        const dLineA = targetA ? distToSegXZ(pTmp, camPos, targetA) : 999;
        const dLineB = targetB ? distToSegXZ(pTmp, camPos, targetB) : 999;
        pMesh.visible = !(dCam < 1.55 || dLineA < 1.05 || dLineB < 1.05);
      });
    };

    if (fe.cutscenePhase === 'lower_rooftop') {
      // [컷신 1단계] 뚫린 옥상 위에서 4친구가 밧줄 4줄로 들것을 아래로 내리는 장면
      const dur = 2.6;
      const p = Math.min(1, fe.cutsceneTimer / dur);
      const smoothP = p * p * (3 - 2 * p);
      const dropDepth = smoothP * (dropSpan * 0.44);

      if (eg) {
        eg.position.set(holeX, roofY, holeZ);
        eg.rotation.y = 0;
      }
      if (stretcherOnly) {
        stretcherOnly.position.set(0, -dropDepth, 0);
        stretcherOnly.rotation.set(0, 0, 0);
      }
      poseLowerFriendsAndRopes(dropDepth, 1.0);

      const camAng = 0.58 + p * 0.52;
      camera.position.lerp(new THREE.Vector3(holeX + Math.cos(camAng) * 5.0, roofY + 5.35 - p * 0.5, holeZ + Math.sin(camAng) * 5.0), Math.min(1, dt * 3.8));
      camera.lookAt(holeX, roofY - dropDepth * 0.45, holeZ);

      if (fe.cutsceneTimer >= dur) {
        fe.cutscenePhase = 'jesus_look_up';
        fe.cutsceneTimer = 0;
        cp._snappedIndoor = false;
        showToast('👀 천장 위에서 내려오는 중풍병자를 예수님과 사람들이 올려다봅니다!');
      }
    } else if (fe.cutscenePhase === 'jesus_look_up') {
      // [컷신 2단계] 실내 카메라 — 예수님께서 천장에서 내려오는 중풍병자를 올려다보시고 들것이 카펫 위에 착지!
      const dur = 3.2;
      const dropT = Math.min(1, fe.cutsceneTimer / 2.35);
      const smoothDrop = dropT * dropT * (3 - 2 * dropT);
      const dropDepth = THREE.MathUtils.lerp(dropSpan * 0.44, dropSpan, smoothDrop);

      if (eg) {
        eg.position.set(holeX, roofY, holeZ);
        eg.rotation.y = 0;
      }
      if (stretcherOnly) {
        stretcherOnly.position.set(0, -dropDepth, 0);
      }

      if (dropT < 0.88) {
        poseLowerFriendsAndRopes(dropDepth, 1.0 - dropT * 0.7);
      } else {
        ropes.forEach(rp => {
          if (rp.mainMesh) rp.mainMesh.visible = false;
          if (rp.gripMesh) rp.gripMesh.visible = false;
          if (rp.tailMesh) rp.tailMesh.visible = false;
          if (rp.coilMesh) rp.coilMesh.visible = false;
        });
      }

      // 예수님께서 위(뚫린 천장에서 내려오는 들것)를 올려다보며 두 팔을 따뜻이 뻗으심
      if (insideJesus && insideJesus.userData) {
        const ju = insideJesus.userData;
        const lookLift = THREE.MathUtils.lerp(-0.48, -0.14, Math.max(0, (fe.cutsceneTimer - 2.1) / 1.1));
        insideJesus.rotation.y = lerpAngle(insideJesus.rotation.y, 0, Math.min(1, dt * 6));
        if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, lookLift, 7, dt);
        if (ju.lArm) {
          ju.lArm.rotation.x = THREE.MathUtils.damp(ju.lArm.rotation.x, -0.78, 7, dt);
          ju.lArm.rotation.z = THREE.MathUtils.damp(ju.lArm.rotation.z, -0.18, 7, dt);
        }
        if (ju.rArm) {
          ju.rArm.rotation.x = THREE.MathUtils.damp(ju.rArm.rotation.x, -0.84, 7, dt);
          ju.rArm.rotation.z = THREE.MathUtils.damp(ju.rArm.rotation.z,  0.18, 7, dt);
        }
      }
      insideCrowd.forEach((pMesh, ci) => {
        if (!pMesh || !pMesh.userData || !pMesh.userData.head) return;
        const targetPitch = (ci < 6) ? THREE.MathUtils.lerp(-0.42, -0.10, dropT * 0.8) : -0.15;
        pMesh.userData.head.rotation.x = THREE.MathUtils.damp(pMesh.userData.head.rotation.x, targetPitch, 6, dt);
      });

      const indoorCamGoal = new THREE.Vector3(
        holeX + 1.85,
        floorY + 1.38 + (1 - dropT) * 0.14,
        holeZ + 1.52
      );
      const lookY = THREE.MathUtils.lerp(roofY - 0.55, floorY + 1.18, smoothDrop);
      const lookZ = THREE.MathUtils.lerp(holeZ - 0.55, (jWorld.z + holeZ) * 0.5, smoothDrop);
      if (!cp._snappedIndoor) {
        cp._snappedIndoor = true;
        camera.position.copy(indoorCamGoal);
      } else {
        camera.position.lerp(indoorCamGoal, Math.min(1, dt * 4.5));
      }
      keepParalyticIndoorSightlineClear(camera.position, jWorld, new THREE.Vector3(holeX, floorY + 0.5, holeZ));
      camera.lookAt(holeX, lookY, lookZ);

      if (fe.cutsceneTimer >= dur) {
        fe.cutscenePhase = 'jesus_forgive';
        fe.cutsceneTimer = 0;
        cp._forgiveVoiceDone = false;
        cp._forgiveVoiceEndedAt = -1;
        if (typeof playSfx === 'function') playSfx('rescue');
        syncParalyticSpeechOverlayUI(true, '✨ 예수님', '"당신은 용서 받았습니다. 이제 죄가 없습니다."');
        const onForgiveEnd = () => {
          if (fe.cutscenePhase === 'jesus_forgive') {
            cp._forgiveVoiceDone = true;
            cp._forgiveVoiceEndedAt = fe.cutsceneTimer;
          }
        };
        if (typeof window.playEp4Voice === 'function') {
          window.playEp4Voice('ev_paralytic_cut01', '당신은 용서 받았습니다. 이제 죄가 없습니다.', { onEnd: onForgiveEnd });
        } else if (typeof speakText === 'function') {
          speakText('당신은 용서 받았습니다. 이제 죄가 없습니다.', { onEnd: onForgiveEnd });
        } else {
          onForgiveEnd();
        }
        if (typeof createGoldenAuraGroup === 'function') {
          const aura = createGoldenAuraGroup(0xfde047, 1.35);
          aura.position.set(holeX, floorY + 0.04, holeZ);
          worldGroup.add(aura);
          cp.blessAura = aura;
          miracleWorldMissionObjects.push({ mesh: aura });
        }
      }
    } else if (fe.cutscenePhase === 'jesus_forgive') {
      // [컷신 3단계] 예수님 말씀 ("당신은 용서 받았습니다. 이제 죄가 없습니다.") + 치유의 황금빛
      const dur = 3.8;
      if (stretcherOnly) stretcherOnly.position.set(0, -dropSpan, 0);

      if (insideJesus && insideJesus.userData) {
        const ju = insideJesus.userData;
        insideJesus.rotation.y = lerpAngle(insideJesus.rotation.y, 0, Math.min(1, dt * 6));
        if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, 0.16, 7, dt);
        if (ju.rArm) {
          ju.rArm.rotation.x = THREE.MathUtils.damp(ju.rArm.rotation.x, -1.16 + Math.sin(tSec * 3.4) * 0.08, 8, dt);
          ju.rArm.rotation.z = THREE.MathUtils.damp(ju.rArm.rotation.z, -0.10, 8, dt);
        }
        if (ju.lArm) {
          ju.lArm.rotation.x = THREE.MathUtils.damp(ju.lArm.rotation.x, -0.52, 8, dt);
          ju.lArm.rotation.z = THREE.MathUtils.damp(ju.lArm.rotation.z, -0.06, 8, dt);
        }
      }
      if (patient && patient.userData && patient.userData.head) {
        patient.userData.head.rotation.x = THREE.MathUtils.damp(patient.userData.head.rotation.x, 0.24, 6, dt);
      }
      insideCrowd.forEach(pMesh => {
        if (pMesh && pMesh.userData && pMesh.userData.head) {
          pMesh.userData.head.rotation.x = THREE.MathUtils.damp(pMesh.userData.head.rotation.x, 0.04, 6, dt);
        }
      });

      if (cp.blessAura && cp.blessAura.userData && typeof cp.blessAura.userData.animate === 'function') {
        cp.blessAura.userData.animate(tSec);
      }
      if (Math.random() < dt * 7.5 && cp.sparkles.length < 28) {
        const spMesh = createLowPolyMesh(
          new THREE.OctahedronGeometry(0.085, 0),
          (cp.sparkles.length % 2 === 0) ? '#fde047' : '#fbbf24',
          holeX + (Math.random() - 0.5) * 1.15,
          floorY + 0.35 + Math.random() * 0.25,
          holeZ + (Math.random() - 0.5) * 1.45,
          false
        );
        worldGroup.add(spMesh);
        miracleWorldMissionObjects.push({ mesh: spMesh });
        cp.sparkles.push({ mesh: spMesh, vy: 0.75 + Math.random() * 0.65, life: 0, maxLife: 1.3 });
      }

      const midZ = (jWorld.z + holeZ) * 0.5;
      camera.position.lerp(new THREE.Vector3(holeX + 1.48, floorY + 1.50, holeZ + 0.92), Math.min(1, dt * 4.0));
      keepParalyticIndoorSightlineClear(camera.position, jWorld, new THREE.Vector3(holeX, floorY + 0.4, holeZ));
      camera.lookAt(holeX, floorY + 0.96, midZ + 0.08);

      const forgiveDoneReady = Boolean(
        cp._forgiveVoiceDone &&
        fe.cutsceneTimer >= Math.max(dur, (cp._forgiveVoiceEndedAt >= 0 ? cp._forgiveVoiceEndedAt + 0.45 : dur))
      );
      if (forgiveDoneReady || fe.cutsceneTimer >= 9.5) {
        fe.cutscenePhase = 'paralytic_heal_walkout';
        fe.cutsceneTimer = 0;
        syncParalyticSpeechOverlayUI(false);
        if (typeof playSfx === 'function') playSfx('clear');
        showToast('✨ 중풍병자가 완전히 나아 기뻐하며 자리에서 일어나 걸어 나갑니다!');

        if (patient && !cp._detachedPatient) {
          cp._detachedPatient = true;
          worldGroup.add(patient);
          miracleWorldMissionObjects.push({ mesh: patient });
          patient.position.set(holeX, floorY + 0.39, holeZ + 0.78);
          patient.rotation.set(-Math.PI * 0.5, 0, 0);
        }
      }
    } else if (fe.cutscenePhase === 'paralytic_heal_walkout') {
      // [컷신 4단계] 중풍병자가 기뻐하며 벌떡 일어나 두 팔을 들고 환영한 뒤, 열린 정면 아치 문을 통해 걸어 나감
      const dur = 5.0;
      const tCur = fe.cutsceneTimer;
      const standScale = (patient && patient.userData && patient.userData._standScale) ? patient.userData._standScale : 0.96;
      const smallScale = standScale * 0.80;
      const doorWorldX = hInfo ? (hInfo.cx + hInfo.doorX) : (holeX - 0.08);
      const houseSouthWallZ = hInfo ? (hInfo.cz + hInfo.houseD * 0.5) : (holeZ + 3.35);

      if (cp.blessAura) cp.blessAura.visible = (tCur < 2.4);
      if (cp.blessAura && cp.blessAura.userData && typeof cp.blessAura.userData.animate === 'function') {
        cp.blessAura.userData.animate(tSec);
      }

      if (insideJesus && insideJesus.userData) {
        const ju = insideJesus.userData;
        if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, -0.02, 6, dt);
        if (ju.rArm) {
          ju.rArm.rotation.x = THREE.MathUtils.damp(ju.rArm.rotation.x, -0.62, 6, dt);
          ju.rArm.rotation.z = THREE.MathUtils.damp(ju.rArm.rotation.z, -0.14, 6, dt);
        }
        if (ju.lArm) {
          ju.lArm.rotation.x = THREE.MathUtils.damp(ju.lArm.rotation.x, -0.42, 6, dt);
        }
      }

      if (patient) {
        if (tCur < 1.15) {
          // 들것(카펫에 남김) 위에서 천천히 몸을 일으켜 세움
          const u = tCur / 1.15;
          const su = u * u * (3 - 2 * u);
          const scNow = THREE.MathUtils.lerp(smallScale, standScale, su);
          patient.scale.set(scNow, scNow, scNow);
          patient.rotation.set(THREE.MathUtils.lerp(-Math.PI * 0.5, 0, su), 0, 0);
          patient.position.set(
            holeX,
            floorY + THREE.MathUtils.lerp(0.39, 0.0, su),
            holeZ + THREE.MathUtils.lerp(0.78, 0.42, su)
          );
          if (u > 0.35 && patient.userData) {
            const lift = (u - 0.35) / 0.65;
            if (patient.userData.lArm) {
              patient.userData.lArm.rotation.x = THREE.MathUtils.lerp(-0.22, -2.25, lift);
              patient.userData.lArm.rotation.z = THREE.MathUtils.lerp(-0.08, -0.28, lift);
            }
            if (patient.userData.rArm) {
              patient.userData.rArm.rotation.x = THREE.MathUtils.lerp(-0.22, -2.25, lift);
              patient.userData.rArm.rotation.z = THREE.MathUtils.lerp( 0.08,  0.28, lift);
            }
            if (patient.userData.lElbow) patient.userData.lElbow.rotation.x = THREE.MathUtils.lerp(-1.16, -0.18, lift);
            if (patient.userData.rElbow) patient.userData.rElbow.rotation.x = THREE.MathUtils.lerp(-1.16, -0.18, lift);
            if (patient.userData.lElbow) patient.userData.lElbow.rotation.z = THREE.MathUtils.lerp( 0.64, 0, lift);
            if (patient.userData.rElbow) patient.userData.rElbow.rotation.z = THREE.MathUtils.lerp(-0.64, 0, lift);
          }

          camera.position.lerp(new THREE.Vector3(holeX + 1.18, floorY + 1.62, holeZ + 2.20), Math.min(1, dt * 4.2));
          keepParalyticIndoorSightlineClear(camera.position, jWorld, patient.position);
          camera.lookAt(patient.position.x, floorY + 1.08, patient.position.z);
        } else if (tCur < 2.05) {
          // 두 팔을 높이 들고 기쁨의 만세 & 점프
          if (typeof window.setParalyticLyingPose === 'function' && !cp._resetAfterStand) {
            cp._resetAfterStand = true;
            window.setParalyticLyingPose(patient, false);
          }
          patient.scale.set(standScale, standScale, standScale);
          patient.rotation.set(0, 0, 0);
          const hop = Math.abs(Math.sin((tCur - 1.15) * 7.2)) * 0.24;
          patient.position.set(holeX, floorY + hop, holeZ + 0.42);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(patient, {
              speed: 0,
              isMoving: false,
              lArmX: -2.45 + Math.sin(tSec * 9.0) * 0.18,
              rArmX: -2.45 - Math.sin(tSec * 9.0) * 0.18,
              lArmZ: -0.28,
              rArmZ:  0.28,
              lElbowX: -0.15,
              rElbowX: -0.15,
              dampRate: 14
            }, dt);
          }
          camera.position.lerp(new THREE.Vector3(holeX + 1.15, floorY + 1.68, holeZ + 2.35), Math.min(1, dt * 4.2));
          camera.lookAt(patient.position.x, floorY + 1.15, patient.position.z);
        } else if (tCur < 4.4) {
          // 열린 남쪽 아치 문을 통과해 햇살 비치는 가버나움 거리로 힘차게 걸어 나감
          const wP = (tCur - 2.05) / 2.35;
          const sw = wP * wP * (3 - 2 * wP);
          const startPos = new THREE.Vector3(holeX, floorY, holeZ + 0.42);
          const endPos = new THREE.Vector3(doorWorldX, 0, houseSouthWallZ + 3.05);
          const px = THREE.MathUtils.lerp(startPos.x, endPos.x, sw);
          const pz = THREE.MathUtils.lerp(startPos.z, endPos.z, sw);
          const groundY = getMiracleOpenWorldGroundHeight(px, pz);
          const stepStartZ = houseSouthWallZ + 0.35;
          const stepEndZ = houseSouthWallZ + 0.95;
          let py = floorY;
          if (pz >= stepEndZ) {
            py = groundY;
          } else if (pz > stepStartZ) {
            const blend = (pz - stepStartZ) / (stepEndZ - stepStartZ);
            py = THREE.MathUtils.lerp(floorY, groundY, blend);
          }
          patient.position.set(px, py, pz);
          patient.rotation.set(0, Math.atan2(endPos.x - startPos.x, endPos.z - startPos.z), 0);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            const anim = window.applyMiracleNpcLimbAnimation(patient, {
              speed: 3.4,
              isMoving: true,
              strideFactor: 1.85,
              legAmp: 0.62,
              armAmp: 0.64,
              dampRate: 14
            }, dt);
            patient.position.y += anim.bobY;
          }

          // 카메라는 열린 아치 문 중앙 통로를 통과해 바깥 거리에서 걷는 모습과 뚫린 지붕 집을 함께 담음
          let camGoal;
          if (wP < 0.35) {
            camGoal = new THREE.Vector3(doorWorldX + 0.35, floorY + 1.75, houseSouthWallZ - 0.75);
          } else if (wP < 0.62) {
            camGoal = new THREE.Vector3(doorWorldX + 0.40, floorY + 1.75, houseSouthWallZ + 1.25);
          } else {
            camGoal = new THREE.Vector3(doorWorldX + 2.45, groundY + 2.15, houseSouthWallZ + 4.95);
          }
          camera.position.lerp(camGoal, Math.min(1, dt * 3.6));
          camera.lookAt(patient.position.x, patient.position.y + 1.22, patient.position.z);
        } else {
          // 바깥 거리에서 기쁘게 손 흔드는 엔딩 포즈
          const endX = doorWorldX;
          const endZ = houseSouthWallZ + 3.05;
          const endY = getMiracleOpenWorldGroundHeight(endX, endZ);
          patient.position.set(endX, endY, endZ);
          patient.rotation.y = lerpAngle(patient.rotation.y, 0.25, Math.min(1, dt * 6));
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(patient, {
              speed: 0,
              isMoving: false,
              rArmX: -2.35 + Math.sin(tSec * 7.5) * 0.32,
              rArmZ: 0.30,
              lArmX: -0.25,
              lArmZ: -0.15,
              dampRate: 12
            }, dt);
          }
          camera.position.lerp(new THREE.Vector3(doorWorldX + 2.45, endY + 2.15, houseSouthWallZ + 4.95), Math.min(1, dt * 4.0));
          camera.lookAt(endX, endY + 1.35, houseSouthWallZ + 0.8);
        }
      }

      if (fe.cutsceneTimer >= dur) {
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        syncParalyticSpeechOverlayUI(false);
        if (hInfo && typeof hInfo.resetInsideJesusPose === 'function') {
          hInfo.resetInsideJesusPose();
        }
        // 플레이어는 구멍 바깥쪽 안전 옥상 바닥에 착지
        playerPos.set(holeX + 1.85, roofY, holeZ);
        if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
        finishMiracleFieldEvent(evSpot);
        return;
      }
    }

    // 치유 반짝임 & 파편 물리 업데이트
    if (Array.isArray(cp.sparkles)) {
      for (let i = cp.sparkles.length - 1; i >= 0; i--) {
        const sp = cp.sparkles[i];
        sp.life += dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.rotation.y += dt * 4.2;
        const leftRatio = Math.max(0, 1 - sp.life / sp.maxLife);
        sp.mesh.scale.setScalar(leftRatio);
        if (sp.life >= sp.maxLife) {
          worldGroup.remove(sp.mesh);
          cp.sparkles.splice(i, 1);
        }
      }
    }
    if (Array.isArray(cp.debris)) {
      cp.debris.forEach(db => {
        db.vy -= 9.5 * dt;
        db.mesh.position.x += db.vx * dt;
        db.mesh.position.y = Math.max(floorY, db.mesh.position.y + db.vy * dt);
        db.mesh.position.z += db.vz * dt;
        db.mesh.rotation.x += dt * 4.5;
        db.mesh.rotation.z += dt * 3.8;
      });
    }
    syncMiracleMissionStatusPanel();
    return;
  }

  // =========================================================================
  // [전용 컷신 2] 두 렙돈 넣은 과부 — 성전 헌금함에 동전 두 개를 차례로 넣는 컷신
  // =========================================================================
  if (fe.cutsceneActive && fe.cutsceneType === 'widow_mites') {
    fe.cutsceneTimer += dt;
    const tz = fe.targetZone;
    const cp = fe.cutsceneProps;
    const fx = tz.mesh.position.x;
    const fy = tz.mesh.position.y;
    const fz = tz.mesh.position.z;

    // 따뜻한 클로즈업 시네마틱 카메라 (과부와 청동 헌금함이 한눈에 담기는 앵글)
    camera.position.lerp(new THREE.Vector3(fx + 0.2, fy + 2.35, fz - 4.1), Math.min(1, dt * 4.2));
    camera.lookAt(fx + 0.05, fy + 1.45, fz);

    const wMesh = tz.widowMesh;
    const slotX = fx + 0.45, slotY = fy + 1.94, slotZ = fz;
    const handX = fx - 0.55, handY = fy + 1.52, handZ = fz;

    const animCoin = (coinObj, localT) => {
      if (!coinObj) return;
      if (localT < 0 || localT > 1.35) {
        coinObj.mesh.visible = false;
        return;
      }
      coinObj.mesh.visible = true;
      const u = Math.min(1, localT / 1.1);
      // 포물선 궤적으로 손에서 청동 헌금함 입구로 톡 떨어짐
      const cx2 = THREE.MathUtils.lerp(handX, slotX, u);
      const cy2 = THREE.MathUtils.lerp(handY, slotY, u) + Math.sin(u * Math.PI) * 0.65 - (u > 0.85 ? (u - 0.85) * 1.4 : 0);
      const cz2 = THREE.MathUtils.lerp(handZ, slotZ, u);
      coinObj.mesh.position.set(cx2, cy2, cz2);
      coinObj.mesh.rotation.y += dt * 11;
      coinObj.mesh.rotation.x += dt * 7;
      if (u >= 0.92 && !coinObj.clinked) {
        coinObj.clinked = true;
        playSfx('clock');
        showToast(coinObj.idx === 1 ? '🪙 첫 번째 렙돈을 정성껏 헌금함에 넣었어요...' : '🪙✨ 두 번째 렙돈까지 자신의 생활비 전부를 드렸어요!');
      }
    };

    // 과부 팔을 들어 정성껏 넣는 모션
    if (wMesh && wMesh.userData && wMesh.userData.rArm) {
      const lift = (fe.cutsceneTimer < 3.6) ? (-0.95 - Math.sin(fe.cutsceneTimer * 3.1) * 0.35) : -0.25;
      wMesh.userData.rArm.rotation.x = lift;
    }
    animCoin(cp.coin1, fe.cutsceneTimer - 0.45);
    animCoin(cp.coin2, fe.cutsceneTimer - 2.05);

    // 두 번째 동전이 들어간 후 헌금함 위 황금빛 광채 상승
    if (cp.glowHalo) {
      const showGlow = fe.cutsceneTimer > 3.1;
      cp.glowHalo.visible = showGlow;
      if (showGlow) {
        const gProg = Math.min(1, (fe.cutsceneTimer - 3.1) / 1.4);
        const gs = 0.6 + gProg * 0.8;
        cp.glowHalo.scale.set(gs, gs, gs);
        cp.glowHalo.position.y = slotY + 0.25 + gProg * 0.55;
        cp.glowHalo.rotation.y += dt * 2.5;
      }
    }

    if (fe.cutsceneTimer > 4.6) {
      fe.cutsceneActive = false;
      fe.cutsceneCameraActive = false;
      finishMiracleFieldEvent(evSpot);
      return;
    }
    syncMiracleMissionStatusPanel();
    return;
  }

  // =========================================================================
  // [전용 컷신 3] 부활하신 예수님과 도마 — 예수님 양손의 못자국 확인 컷신
  // =========================================================================
  if (fe.cutsceneActive && fe.cutsceneType === 'thomas_wounds') {
    fe.cutsceneTimer += dt;
    const tz = fe.targetZone;
    const cp = fe.cutsceneProps || {};
    const fx = tz.mesh.position.x;
    const fy = tz.mesh.position.y;
    const fz = tz.mesh.position.z;
    const jMesh = tz.jesusMesh;
    const tMesh = tz.thomasMesh;

    if (tMesh) tMesh.visible = true;

    // 예수님이 두 팔을 앞으로 내밀어 양손의 못자국을 보여주심
    const armProgress = Math.min(1, fe.cutsceneTimer / 1.1);
    if (jMesh && jMesh.userData) {
      if (jMesh.userData.lArm) {
        jMesh.userData.lArm.rotation.x = -1.26 * armProgress;
        jMesh.userData.lArm.rotation.z = 0.22 * armProgress;
      }
      if (jMesh.userData.rArm) {
        jMesh.userData.rArm.rotation.x = -1.26 * armProgress;
        jMesh.userData.rArm.rotation.z = -0.22 * armProgress;
      }
    }
    // 양손 못자국 주변 성스러운 반짝임
    if (Array.isArray(tz.woundMarks)) {
      tz.woundMarks.forEach((wm, idx) => {
        if (wm.woundHalo) {
          wm.woundHalo.visible = fe.cutsceneTimer > 0.55;
          const sc = 0.85 + Math.sin(tSec * 6.0 + idx) * 0.25;
          wm.woundHalo.scale.set(sc, sc, sc);
          wm.woundHalo.rotation.y = tSec * 3.5;
        }
      });
    }

    if (fe.cutsceneTimer < 1.8) {
      // 클로즈업 1단계: 예수님이 내미신 양손 못자국 클로즈업
      camera.position.lerp(new THREE.Vector3(fx + 1.55, fy + 1.78, fz + 2.15), Math.min(1, dt * 4.5));
      camera.lookAt(fx, fy + 1.32, fz + 0.48);
      if (tMesh) {
        tMesh.position.set(0, 0, THREE.MathUtils.lerp(2.05, 1.48, fe.cutsceneTimer / 1.8));
      }
      if (!cp.step1Shown) {
        cp.step1Shown = true;
        showToast('✨ "네 손가락을 이리 내밀어 내 손을 보고, 믿음 없는 자가 되지 말고 믿는 자가 되라!"');
      }
    } else if (fe.cutsceneTimer < 3.3) {
      // 클로즈업 2단계: 도마가 가까이 다가가 손을 뻗어 예수님 손의 못자국을 확인!
      const u = (fe.cutsceneTimer - 1.8) / 1.5;
      camera.position.lerp(new THREE.Vector3(fx - 1.55, fy + 1.65, fz + 1.55), Math.min(1, dt * 4.2));
      camera.lookAt(fx, fy + 1.32, fz + 0.52);
      if (tMesh) {
        tMesh.position.set(0, 0, THREE.MathUtils.lerp(1.48, 1.12, Math.min(1, u * 1.4)));
        if (tMesh.userData && tMesh.userData.rArm) {
          tMesh.userData.rArm.rotation.x = -1.12 * Math.sin(Math.min(1, u) * Math.PI * 0.72);
        }
      }
      if (!cp.step2Shown) {
        cp.step2Shown = true;
        playSfx('rescue');
        showToast('🙌 도마가 예수님 손의 선명한 못자국을 가까이서 확인했어요!');
      }
    } else {
      // 클로즈업 3단계: 도마가 경외심에 무릎 꿇고 "나의 주님이시요 나의 하나님이시니이다!" 고백
      const u = Math.min(1, (fe.cutsceneTimer - 3.3) / 1.2);
      camera.position.lerp(new THREE.Vector3(fx + 2.45, fy + 2.25, fz + 2.85), Math.min(1, dt * 3.8));
      camera.lookAt(fx, fy + 1.15, fz + 0.55);
      if (tMesh) {
        tMesh.position.set(0, -0.38 * u, 1.22);
        if (tMesh.userData) {
          if (tMesh.userData.lLeg) tMesh.userData.lLeg.rotation.x = -1.15 * u;
          if (tMesh.userData.rLeg) tMesh.userData.rLeg.rotation.x = -1.15 * u;
          if (tMesh.userData.lArm) tMesh.userData.lArm.rotation.x = -0.75 * u;
          if (tMesh.userData.rArm) tMesh.userData.rArm.rotation.x = -0.75 * u;
        }
      }
      if (!cp.step3Shown) {
        cp.step3Shown = true;
        playSfx('clear');
        showToast('🙏 "나의 주님이시요 나의 하나님이시니이다!"');
      }
    }

    if (fe.cutsceneTimer > 4.8) {
      fe.cutsceneActive = false;
      fe.cutsceneCameraActive = false;
      if (fe.thomasFollower && fe.thomasFollower.mesh) {
        fe.thomasFollower.mesh.visible = true;
      }
      finishMiracleFieldEvent(evSpot);
      return;
    }
    syncMiracleMissionStatusPanel();
    return;
  }

  if (fe.cutsceneActive && fe.cutsceneType === 'children_blessing') {
    window.__ep4SkipArmAnimThisFrame = true;
    fe.cutsceneTimer += dt;
    const t = fe.cutsceneTimer;
    const tz = fe.targetZone;
    const cp = fe.cutsceneProps || {};
    const cs = fe.childrenState || {};
    const gx = tz.mesh.position.x;
    const gy = tz.mesh.position.y;
    const gz = tz.mesh.position.z;

    const faceYaw = (cp.faceYaw !== undefined) ? cp.faceYaw : 0;
    const fx = Math.sin(faceYaw), fz = Math.cos(faceYaw);
    const rx = Math.cos(faceYaw), rz = -Math.sin(faceYaw);
    const isPort = (camera.aspect && camera.aspect < 1.0);
    const cMult = isPort ? 1.22 : 1.0;

    // 나무에 가리지 않는 정면 대각선 클로즈업 카메라
    camera.position.lerp(
      new THREE.Vector3(gx + rx * (1.45 * cMult) + fx * (2.55 * cMult), gy + (isPort ? 2.08 : 1.88), gz + rz * (1.45 * cMult) + fz * (2.55 * cMult)),
      Math.min(1, dt * 4.5)
    );
    camera.lookAt(gx + fx * 0.35, gy + 1.22, gz + fz * 0.35);

    const jMesh = cs.jesusMesh || tz.mesh.children.find(ch => ch && ch.userData && (ch.userData.lArm || ch.userData.rArm));
    const ju = (jMesh && jMesh.userData) ? jMesh.userData : {};
    if (jMesh) jMesh.rotation.y = faceYaw;

    // 1단계(0.0~1.0s): 아이들이 달려와 자리 잡기 · 제자들 경건히 물러나기 · 플레이어 옆에서 미소
    const r1 = THREE.MathUtils.clamp(t / 1.0, 0, 1);
    const t1 = r1 * r1 * (3 - 2 * r1);
    const cTargets = [
      { x: gx - rx * 0.36 + fx * 0.62, z: gz - rz * 0.36 + fz * 0.62 },
      { x: gx + rx * 0.36 + fx * 0.62, z: gz + rz * 0.36 + fz * 0.62 }
    ];

    if (Array.isArray(fe.escortFollowers)) {
      fe.escortFollowers.forEach((fl, idx) => {
        if (!fl || !fl.mesh) return;
        const ct = cTargets[idx] || cTargets[0];
        const st = (Array.isArray(cp.childStarts) && cp.childStarts[idx]) ? cp.childStarts[idx] : ct;
        const cxNow = THREE.MathUtils.lerp(st.x, ct.x, t1);
        const czNow = THREE.MathUtils.lerp(st.z, ct.z, t1);
        const cyNow = getMiracleOpenWorldGroundHeight(cxNow, czNow);
        const patBounce = (idx === 0 && t >= 1.0 && t < 1.9)
          ? Math.abs(Math.sin((t - 1.0) / 0.9 * Math.PI * 4)) * 0.05
          : ((idx === 1 && t >= 1.9 && t < 2.8)
              ? Math.abs(Math.sin((t - 1.9) / 0.9 * Math.PI * 4)) * 0.05
              : (t >= 2.8 ? Math.abs(Math.sin(t * 6.5 + idx * 0.9)) * 0.06 : 0));
        fl.mesh.position.set(cxNow, cyNow + patBounce, czNow);
        fl.mesh.rotation.y = Math.atan2(gx - cxNow, gz - czNow);
        const cu = fl.mesh.userData || {};
        if (t1 < 0.95) {
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(fl.mesh, { speed: 3.6, isMoving: true, strideFactor: 2.1, dampRate: 14 }, dt);
          }
        } else {
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(fl.mesh, { speed: 0, isMoving: false, dampRate: 14 }, dt);
          }
          if (cu.head) {
            cu.head.rotation.x = THREE.MathUtils.lerp(cu.head.rotation.x, -0.26, Math.min(1, dt * 8));
            cu.head.rotation.z = Math.sin(t * 4.5 + idx * 1.3) * 0.08;
          }
        }
      });
    }

    if (cp.playerStartPos) {
      const pxT = gx - rx * 1.48 + fx * 1.38;
      const pzT = gz - rz * 1.48 + fz * 1.38;
      const pxNow = THREE.MathUtils.lerp(cp.playerStartPos.x, pxT, t1);
      const pzNow = THREE.MathUtils.lerp(cp.playerStartPos.z, pzT, t1);
      playerPos.set(pxNow, getMiracleOpenWorldGroundHeight(pxNow, pzNow), pzNow);
      playerFacing = lerpAngle(playerFacing, Math.atan2(gx - pxNow, gz - pzNow), Math.min(1, dt * 8));
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.position.copy(playerPos);
        playerGroup.rotation.set(0, playerFacing, 0);
      }
    }
    if (typeof playerLimbs !== 'undefined' && playerLimbs) {
      if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.06, 0, 0);
      if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.55, 0, 0.14);
      if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.55, 0, -0.14);
      if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = -0.58;
      if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = -0.58;
    }

    // 12~16명의 제자: 사라지지 않고 반경 >= 6.4m로 한 걸음 물러나 예수님을 바라보며 경건히 지켜봄
    if (Array.isArray(cs.blockers)) {
      cs.blockers.forEach((b, bi) => {
        if (!b || !b.mesh) return;
        const ds = (Array.isArray(cp.discStartPos) && cp.discStartPos[bi]) ? cp.discStartPos[bi] : { x: b.mesh.position.x, z: b.mesh.position.z };
        const dAng = Math.atan2(ds.z - gz, ds.x - gx);
        const curR = Math.hypot(ds.x - gx, ds.z - gz);
        const targetR = Math.max(curR, 6.4);
        const txD = gx + Math.cos(dAng) * targetR;
        const tzD = gz + Math.sin(dAng) * targetR;
        const bxNow = THREE.MathUtils.lerp(ds.x, txD, t1);
        const bzNow = THREE.MathUtils.lerp(ds.z, tzD, t1);
        const byNow = getMiracleOpenWorldGroundHeight(bxNow, bzNow);
        b.mesh.position.set(bxNow, byNow, bzNow);
        b.mesh.rotation.y = lerpAngle(b.mesh.rotation.y, Math.atan2(gx - bxNow, gz - bzNow), Math.min(1, dt * 6));
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(b.mesh, { speed: 0, isMoving: false, dampRate: 10 }, dt);
        }
      });
    }

    // 예수님 팔 · 허리 · 고개: 벌려 맞이하기 → 왼손/오른손으로 아이 머리 쓰다듬기 → 두 아이 함께 축복
    const dampJ = Math.min(1, dt * 10);
    if (t < 1.0) {
      if (ju.torsoPivot) ju.torsoPivot.rotation.set(0.20 * t1, 0, 0);
      if (ju.head) { ju.head.rotation.x = 0.22 * t1; ju.head.rotation.y = 0; }
      if (ju.lArm) ju.lArm.rotation.set(-0.85 * t1, 0, -0.35 * t1);
      if (ju.rArm) ju.rArm.rotation.set(-0.85 * t1, 0, 0.35 * t1);
      if (ju.lElbow) ju.lElbow.rotation.x = -0.25 * t1;
      if (ju.rElbow) ju.rElbow.rotation.x = -0.25 * t1;
    } else if (t < 1.9) {
      const pU = (t - 1.0) / 0.9;
      const pat1 = Math.sin(pU * Math.PI * 4);
      if (ju.torsoPivot) ju.torsoPivot.rotation.set(THREE.MathUtils.lerp(ju.torsoPivot.rotation.x, 0.22, dampJ), -0.06, 0);
      if (ju.head) { ju.head.rotation.x = 0.24; ju.head.rotation.y = THREE.MathUtils.lerp(ju.head.rotation.y, -0.22, dampJ); }
      if (ju.lArm) ju.lArm.rotation.set(-1.56 + pat1 * 0.09, 0, -0.10 + Math.cos(pU * 6) * 0.05);
      if (ju.lElbow) ju.lElbow.rotation.x = -0.26 - Math.max(0, -pat1) * 0.10;
      if (ju.rArm) ju.rArm.rotation.set(THREE.MathUtils.lerp(ju.rArm.rotation.x, -1.25, dampJ), 0, 0.18);
      if (ju.rElbow) ju.rElbow.rotation.x = -0.24;
      if (!cp.patSound1 && Array.isArray(cs.tempParticles)) {
        cp.patSound1 = true;
        playSfx('rescue');
        spawnMiracleP1BurstParticles(cs.tempParticles, cTargets[0].x, gy + 1.25, cTargets[0].z, '#fde047', 10, 1.8);
      }
    } else if (t < 2.8) {
      const pU = (t - 1.9) / 0.9;
      const pat2 = Math.sin(pU * Math.PI * 4);
      if (ju.torsoPivot) ju.torsoPivot.rotation.set(0.22, 0.06, 0);
      if (ju.head) { ju.head.rotation.x = 0.24; ju.head.rotation.y = THREE.MathUtils.lerp(ju.head.rotation.y, 0.22, dampJ); }
      if (ju.lArm) ju.lArm.rotation.set(-1.52, 0, -0.12);
      if (ju.lElbow) ju.lElbow.rotation.x = -0.24;
      if (ju.rArm) ju.rArm.rotation.set(-1.56 + pat2 * 0.09, 0, 0.10 - Math.cos(pU * 6) * 0.05);
      if (ju.rElbow) ju.rElbow.rotation.x = -0.26 - Math.max(0, -pat2) * 0.10;
      if (!cp.patSound2 && Array.isArray(cs.tempParticles)) {
        cp.patSound2 = true;
        playSfx('rescue');
        spawnMiracleP1BurstParticles(cs.tempParticles, cTargets[1].x, gy + 1.25, cTargets[1].z, '#fde047', 10, 1.8);
      }
    } else {
      if (ju.torsoPivot) ju.torsoPivot.rotation.set(0.20, 0, 0);
      if (ju.head) { ju.head.rotation.x = 0.20; ju.head.rotation.y = THREE.MathUtils.lerp(ju.head.rotation.y, 0, dampJ); }
      if (ju.lArm) ju.lArm.rotation.set(-1.55 + Math.sin(t * 7.0) * 0.06, 0, -0.12);
      if (ju.rArm) ju.rArm.rotation.set(-1.55 + Math.sin(t * 7.0 + 0.5) * 0.06, 0, 0.12);
      if (ju.lElbow) ju.lElbow.rotation.x = -0.26;
      if (ju.rElbow) ju.rElbow.rotation.x = -0.26;

      // 두 아이 머리 위로 떠오르는 황금 축복 오라 링
      if (Array.isArray(cs.blessingHalos) && cs.blessingHalos.length === 0) {
        cTargets.forEach(ct => {
          const halo = new THREE.Mesh(
            new THREE.RingGeometry(0.28, 0.42, 20),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
          );
          halo.rotation.x = -Math.PI * 0.5;
          halo.position.set(ct.x, gy + 1.38, ct.z);
          worldGroup.add(halo);
          cs.blessingHalos.push(halo);
        });
      }
      if (Array.isArray(cs.blessingHalos)) {
        const riseU = THREE.MathUtils.clamp((t - 2.8) / 1.7, 0, 1);
        cs.blessingHalos.forEach((h, hi) => {
          if (!h) return;
          h.position.y = gy + 1.38 + riseU * 0.32 + Math.sin(t * 6.0 + hi) * 0.04;
          const sc = 1.0 + Math.sin(t * 5.0 + hi) * 0.08 + riseU * 0.15;
          h.scale.set(sc, sc, 1);
          if (h.material) h.material.opacity = 0.78 * (1 - riseU * 0.35);
        });
      }

      if (t >= 3.7 && !cp.blessingBurst && Array.isArray(cs.tempParticles)) {
        cp.blessingBurst = true;
        playSfx('clear');
        spawnMiracleP1BurstParticles(cs.tempParticles, cTargets[0].x, gy + 1.35, cTargets[0].z, '#fef08a', 12, 2.2);
        spawnMiracleP1BurstParticles(cs.tempParticles, cTargets[1].x, gy + 1.35, cTargets[1].z, '#fde047', 12, 2.2);
      }
    }

    if (Array.isArray(cs.tempParticles)) {
      updateMiracleP1TempParticles(cs.tempParticles, dt);
    }

    if (fe.cutsceneTimer >= 4.5) {
      fe.cutsceneActive = false;
      fe.cutsceneCameraActive = false;
      finishMiracleFieldEvent(evSpot);
      return;
    }
    syncMiracleMissionStatusPanel();
    return;
  }

  // =========================================================================
  // [삭개오 7단계 스토리 미션] 예수님 부름 → 내려오기 → 회개 → 돈주머니 드래그(50%) → 축복 선언
  // =========================================================================
  if (fe.cutsceneActive && fe.cutsceneType === 'zacchaeus_story' && fe.zacchaeusData) {
    fe.cutsceneTimer += dt;
    const zd = fe.zacchaeusData;
    const zGrp = zd.zacGroup;
    const zMesh = zd.zacMesh;
    const zu = (zMesh && zMesh.userData) ? zMesh.userData : {};
    const jNpc = zd.jesusNpc;
    const ju = (jNpc && jNpc.userData) ? jNpc.userData : {};
    const jPos = zd.jesusPos;
    const pPos = zd.perchPos;

    // 일시정지 복귀 시에도 컷신 중 이동 버튼/조이스틱 재노출 방지
    const joyEl = document.getElementById('joystick-zone');
    const camBar = document.getElementById('cam-bottom-bar');
    const actEl = document.getElementById('action-zone');
    if (joyEl && joyEl.style.display !== 'none') joyEl.style.display = 'none';
    if (camBar && camBar.style.display !== 'none') camBar.style.display = 'none';
    if (actEl && actEl.style.display !== 'none') actEl.style.display = 'none';

    const dirX = pPos.x - jPos.x;
    const dirZ = pPos.z - jPos.z;
    const dirLen = Math.hypot(dirX, dirZ) || 1;
    const fwdX = dirX / dirLen;
    const fwdZ = dirZ / dirLen;
    const sideX = fwdZ;
    const sideZ = -fwdX;
    const sSign = zd.stageSideSign || 1;
    const camSideX = sideX * sSign;
    const camSideZ = sideZ * sSign;

    if (fe.cutscenePhase === 'jesus_calls') {
      // 2-A단계: 카메라가 예수님께로 이동 ("삭개오씨, 어서 내려오세요") — 군중 없는 전면/측면에서 클로즈업
      if (jNpc) setFlatYawToward(jNpc, pPos.x, pPos.z);
      if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, -0.22, 8, dt);
      if (ju.rArm) {
        ju.rArm.rotation.x = THREE.MathUtils.damp(ju.rArm.rotation.x, -1.42 + Math.sin(tSec * 4.5) * 0.16, 10, dt);
        ju.rArm.rotation.z = THREE.MathUtils.damp(ju.rArm.rotation.z, 0.25, 10, dt);
      }
      if (ju.lArm) {
        ju.lArm.rotation.x = THREE.MathUtils.damp(ju.lArm.rotation.x, -0.35, 10, dt);
      }

      const targetCam = new THREE.Vector3(
        jPos.x + fwdX * 2.55 + camSideX * 1.25,
        jPos.y + 1.82,
        jPos.z + fwdZ * 2.55 + camSideZ * 1.25
      );
      keepZacchaeusCameraLineClear(targetCam, jPos, zd, dt, fe.cutsceneTimer < 0.08);
      camera.position.lerp(targetCam, Math.min(1, dt * 4.8));
      camera.lookAt(jPos.x, jPos.y + 1.50, jPos.z);

      const callsDoneReady = Boolean(
        zd._callsVoiceDone &&
        fe.cutsceneTimer >= Math.max(3.2, (zd._callsVoiceEndedAt >= 0 ? zd._callsVoiceEndedAt + 0.35 : 3.2))
      );
      if (callsDoneReady || fe.cutsceneTimer >= 8.5) {
        fe.cutscenePhase = 'zacchaeus_ready_descend';
        fe.cutsceneTimer = 0;
        playSfx('switch');
        syncMiracleZacchaeusOverlayUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (fe.cutscenePhase === 'zacchaeus_ready_descend') {
      // 2-B단계: 카메라가 나무 위 삭개오로 옮겨지고 [내려오기] 버튼 생성
      const targetCam = new THREE.Vector3(
        pPos.x - fwdX * 3.15 + camSideX * 0.85,
        pPos.y + 0.62,
        pPos.z - fwdZ * 3.15 + camSideZ * 0.85
      );
      keepZacchaeusCameraLineClear(targetCam, pPos, zd, dt, false);
      camera.position.lerp(targetCam, Math.min(1, dt * 4.8));
      camera.lookAt(pPos.x, pPos.y + 0.32, pPos.z);

      if (zu.lKnee && zu.rKnee) {
        zu.lKnee.rotation.x = 1.32 + Math.sin(tSec * 5.2) * 0.14;
        zu.rKnee.rotation.x = 1.32 - Math.sin(tSec * 5.2) * 0.14;
      }
      if (zu.lArm) {
        zu.lArm.rotation.x = THREE.MathUtils.damp(zu.lArm.rotation.x, -0.75, 8, dt);
        zu.lArm.rotation.z = THREE.MathUtils.damp(zu.lArm.rotation.z, -0.42 + Math.sin(tSec * 6.5) * 0.25, 10, dt);
      }
    } else if (fe.cutscenePhase === 'descending') {
      // 3-A단계: 삭개오 하강 → 예수님 앞으로 이동
      const totalDur = 2.25;
      const p = Math.min(1, fe.cutsceneTimer / totalDur);
      const confessPos = zd.confessPos || new THREE.Vector3(jPos.x + fwdX * 1.95, jPos.y, jPos.z + fwdZ * 1.95);
      const midTrunk = (zd.perchTree && zd.perchTree.trunkMidWorldPos) ? zd.perchTree.trunkMidWorldPos : pPos.clone().lerp(confessPos, 0.35);
      const climbGround = zd.climbDownPos || pPos.clone().lerp(confessPos, 0.55);

      if (p < 0.42) {
        const u = p / 0.42;
        if (u < 0.5) {
          const k = u / 0.5;
          zGrp.position.lerpVectors(pPos, midTrunk, k);
        } else {
          const k = (u - 0.5) / 0.5;
          zGrp.position.lerpVectors(midTrunk, climbGround, k);
        }
        zMesh.position.y = THREE.MathUtils.lerp(-0.42, 0.0, u);
        if (zu.lLeg && zu.rLeg) {
          zu.lLeg.rotation.x = THREE.MathUtils.lerp(-1.35, 0.0, u);
          zu.rLeg.rotation.x = THREE.MathUtils.lerp(-1.35, 0.0, u);
        }
        if (zu.lKnee && zu.rKnee) {
          zu.lKnee.rotation.x = THREE.MathUtils.lerp(1.32, 0.0, u);
          zu.rKnee.rotation.x = THREE.MathUtils.lerp(1.32, 0.0, u);
        }
        if (zu.lArm && zu.rArm) {
          zu.lArm.rotation.z = THREE.MathUtils.damp(zu.lArm.rotation.z, -0.35, 8, dt);
          zu.rArm.rotation.z = THREE.MathUtils.damp(zu.rArm.rotation.z,  0.35, 8, dt);
          zu.lArm.rotation.x = THREE.MathUtils.damp(zu.lArm.rotation.x, -0.45, 8, dt);
          zu.rArm.rotation.x = THREE.MathUtils.damp(zu.rArm.rotation.x, -0.45, 8, dt);
        }
        if (zu.lElbow && zu.rElbow) {
          zu.lElbow.rotation.x = THREE.MathUtils.damp(zu.lElbow.rotation.x, -0.15, 8, dt);
          zu.rElbow.rotation.x = THREE.MathUtils.damp(zu.rElbow.rotation.x, -0.15, 8, dt);
        }
        setFlatYawToward(zGrp, jPos.x, jPos.z);
      } else {
        const u = (p - 0.42) / 0.58;
        zGrp.position.lerpVectors(climbGround, confessPos, u);
        zGrp.position.y = getMiracleOpenWorldGroundHeight(zGrp.position.x, zGrp.position.z);
        zMesh.position.y = 0;
        if (zu.lKnee && zu.rKnee) { zu.lKnee.rotation.x = 0; zu.rKnee.rotation.x = 0; }
        setFlatYawToward(zGrp, confessPos.x, confessPos.z);
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(zMesh, { speed: 4.5, isMoving: true, strideFactor: 1.85 }, dt);
        }
      }

      if (jNpc) {
        setFlatYawToward(jNpc, zGrp.position.x, zGrp.position.z);
        if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, 0.08, 6, dt);
        if (ju.rArm) ju.rArm.rotation.x = THREE.MathUtils.damp(ju.rArm.rotation.x, -0.25, 6, dt);
      }

      const lookMid = new THREE.Vector3(
        (zGrp.position.x + jPos.x) * 0.5,
        Math.max(jPos.y + 0.9, zGrp.position.y + 0.7),
        (zGrp.position.z + jPos.z) * 0.5
      );
      const targetCam = new THREE.Vector3(
        lookMid.x + camSideX * 4.35 + fwdX * 0.45,
        lookMid.y + 1.55,
        lookMid.z + camSideZ * 4.35 + fwdZ * 0.45
      );
      keepZacchaeusCameraLineClear(targetCam, lookMid, zd, dt, false);
      camera.position.lerp(targetCam, Math.min(1, dt * 4.5));
      camera.lookAt(lookMid);

      if (p >= 1) {
        zGrp.position.copy(confessPos);
        setFlatYawToward(zGrp, jPos.x, jPos.z);
        if (zu.lKnee && zu.rKnee) { zu.lKnee.rotation.x = 0; zu.rKnee.rotation.x = 0; }
        if (zu.lElbow && zu.rElbow) { zu.lElbow.rotation.x = 0; zu.rElbow.rotation.x = 0; }
        fe.cutscenePhase = 'zacchaeus_confess';
        fe.cutsceneTimer = 0;
        zd._confessVoiceDone = false;
        zd._confessVoiceEndedAt = -1;
        playSfx('rescue');
        const onConfessEnd = () => {
          if (fe.cutscenePhase === 'zacchaeus_confess') {
            zd._confessVoiceDone = true;
            zd._confessVoiceEndedAt = fe.cutsceneTimer;
          }
        };
        if (typeof window.playEp4Voice === 'function') {
          window.playEp4Voice('ev_zacchaeus_cut02', '소유의 절반을 가난한 자들에게 주겠습니다.', { onEnd: onConfessEnd });
        } else if (typeof speakText === 'function') {
          speakText('소유의 절반을 가난한 자들에게 주겠습니다.', { onEnd: onConfessEnd });
        } else {
          onConfessEnd();
        }
        syncMiracleZacchaeusOverlayUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (fe.cutscenePhase === 'zacchaeus_confess') {
      // 3-B단계: 삭개오의 고백 ("소유의 절반을 가난한 자들에게 주겠습니다.") — 가림 없는 +camSide 투샷
      const confessPos = zd.confessPos || zGrp.position;
      setFlatYawToward(zGrp, jPos.x, jPos.z);
      if (jNpc) setFlatYawToward(jNpc, confessPos.x, confessPos.z);

      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(zMesh, {
          speed: 0, isMoving: false,
          lArmX: -0.78, rArmX: -0.78, lArmZ: 0.24, rArmZ: -0.24, dampRate: 10
        }, dt);
      }
      if (zu.lElbow && zu.rElbow) {
        zu.lElbow.rotation.x = THREE.MathUtils.damp(zu.lElbow.rotation.x, -0.58, 10, dt);
        zu.rElbow.rotation.x = THREE.MathUtils.damp(zu.rElbow.rotation.x, -0.58, 10, dt);
      }
      if (zu.head) zu.head.rotation.x = THREE.MathUtils.damp(zu.head.rotation.x, -0.26, 8, dt);
      if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, 0.16, 8, dt);

      const midX = confessPos.x * 0.56 + jPos.x * 0.44;
      const midZ = confessPos.z * 0.56 + jPos.z * 0.44;
      const targetCam = new THREE.Vector3(
        midX + camSideX * 3.15 + fwdX * 0.35,
        confessPos.y + 1.60,
        midZ + camSideZ * 3.15 + fwdZ * 0.35
      );
      keepZacchaeusCameraLineClear(targetCam, new THREE.Vector3(midX, confessPos.y + 1.0, midZ), zd, dt, fe.cutsceneTimer < 0.08);
      camera.position.lerp(targetCam, Math.min(1, dt * 4.8));
      camera.lookAt(midX, confessPos.y + 1.04, midZ);

      const confessDoneReady = Boolean(
        zd._confessVoiceDone &&
        fe.cutsceneTimer >= Math.max(3.6, (zd._confessVoiceEndedAt >= 0 ? zd._confessVoiceEndedAt + 0.35 : 3.6))
      );
      if (confessDoneReady || fe.cutsceneTimer >= 8.5) {
        fe.cutscenePhase = 'coin_drag_minigame';
        fe.cutsceneTimer = 0;

        const jesusAngFromConf = Math.atan2(jPos.x - confessPos.x, jPos.z - confessPos.z);
        const crowdList = zd.crowdMembers || [];
        const grove = Array.isArray(window.miracleZacchaeusGroveTrees) ? window.miracleZacchaeusGroveTrees : [];

        let bestAng = jesusAngFromConf + sSign * 0.40;
        let bestScore = -1e9;
        for (let ai = 0; ai < 8; ai++) {
          const testAng = (jesusAngFromConf + (ai * Math.PI * 2) / 8);
          const camTX = confessPos.x + Math.sin(testAng) * 6.2;
          const camTZ = confessPos.z + Math.cos(testAng) * 6.2;
          let minTreeD = Math.hypot(camTX - zd.treePos.x, camTZ - zd.treePos.z);
          grove.forEach(gt => { minTreeD = Math.min(minTreeD, Math.hypot(camTX - gt.x, camTZ - gt.z)); });
          const jBonus = Math.cos(testAng - (jesusAngFromConf + sSign * 0.35)) * 2.4;
          const score = Math.min(6.2, minTreeD) + jBonus;
          if (score > bestScore) { bestScore = score; bestAng = testAng; }
        }
        zd.highCamYaw = bestAng;

        const farCenterAng = zd.highCamYaw + Math.PI;
        crowdList.forEach((cm, idx) => {
          const frac = crowdList.length > 1 ? ((idx / (crowdList.length - 1)) * 2 - 1) : 0;
          const ang = farCenterAng + frac * 1.82;
          let rad = (idx % 2 === 0) ? 3.25 : 4.05;
          let rx = confessPos.x + Math.sin(ang) * rad;
          let rz = confessPos.z + Math.cos(ang) * rad;
          if (Math.hypot(rx - jPos.x, rz - jPos.z) < 1.55) {
            rad = 3.65;
            rx = confessPos.x + Math.sin(ang + 0.25 * (frac >= 0 ? 1 : -1)) * rad;
            rz = confessPos.z + Math.cos(ang + 0.25 * (frac >= 0 ? 1 : -1)) * rad;
          }
          if (Math.hypot(rx - zd.treePos.x, rz - zd.treePos.z) < 2.15 ||
              grove.some(gt => Math.hypot(rx - gt.x, rz - gt.z) < 2.15)) {
            rad = 2.65;
            rx = confessPos.x + Math.sin(ang) * rad;
            rz = confessPos.z + Math.cos(ang) * rad;
          }
          cm.ringPos = new THREE.Vector3(rx, getMiracleOpenWorldGroundHeight(rx, rz), rz);
        });

        const px = confessPos.x + Math.sin(farCenterAng) * 0.80;
        const pz = confessPos.z + Math.cos(farCenterAng) * 0.80;
        zd.pouchPos = new THREE.Vector3(px, getMiracleOpenWorldGroundHeight(px, pz), pz);
        if (zd.pouchMesh) worldGroup.remove(zd.pouchMesh);
        zd.pouchMesh = createZacchaeusMoneyPouchMesh();
        zd.pouchMesh.position.copy(zd.pouchPos);
        zd.pouchMesh.scale.set(1.12, 0.88, 1.12);
        worldGroup.add(zd.pouchMesh);

        zd.gaugePct = 100;
        zd.reachedHalf = false;
        zd.dragging = false;

        syncMiracleZacchaeusOverlayUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (fe.cutscenePhase === 'coin_drag_minigame') {
      // 4~5단계: 하이앵글 카메라 + 돈주머니 드래그로 군중에게 뿌리기 (100% → 50%)
      const confessPos = zd.confessPos || zGrp.position;
      const vw = Math.max(1, window.innerWidth || 1280);
      const vh = Math.max(1, window.innerHeight || 720);
      const aspect = Math.max(0.45, Math.min(2.2, vw / vh));
      const distScale = aspect < 1.0 ? Math.min(1.42, 0.92 + 0.36 / aspect) : 1.0;

      const camDist = 5.9 * distScale;
      const camH = 8.8 * distScale;
      const targetCam = new THREE.Vector3(
        confessPos.x + Math.sin(zd.highCamYaw) * camDist,
        confessPos.y + camH,
        confessPos.z + Math.cos(zd.highCamYaw) * camDist
      );
      camera.position.lerp(targetCam, Math.min(1, dt * 4.2));
      camera.lookAt(confessPos.x, confessPos.y + 0.72, confessPos.z);

      (zd.crowdMembers || []).forEach(cm => {
        if (!cm || !cm.mesh) return;
        const m = cm.mesh;
        if (cm.ringPos) {
          m.position.x = THREE.MathUtils.damp(m.position.x, cm.ringPos.x, 5.5, dt);
          m.position.z = THREE.MathUtils.damp(m.position.z, cm.ringPos.z, 5.5, dt);
        }
        const gY = getMiracleOpenWorldGroundHeight(m.position.x, m.position.z);
        const faceZac = Math.atan2(confessPos.x - m.position.x, confessPos.z - m.position.z);
        m.rotation.y = lerpAngle(m.rotation.y, faceZac, Math.min(1, dt * 6.0));
        if (cm.cheerTimer > 0) {
          cm.cheerTimer = Math.max(0, cm.cheerTimer - dt);
          const hop = Math.abs(Math.sin(tSec * 10.5 + cm.phase)) * 0.24;
          m.position.y = gY + hop;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(m, {
              speed: 0, isMoving: false,
              lArmX: -2.45 + Math.sin(tSec * 11 + cm.phase) * 0.25,
              rArmX: -2.45 - Math.sin(tSec * 11 + cm.phase) * 0.25,
              lArmZ: -0.35, rArmZ: 0.35, dampRate: 14
            }, dt);
          }
        } else {
          m.position.y = THREE.MathUtils.damp(m.position.y, gY, 10, dt);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(m, { speed: 0, isMoving: false }, dt);
          }
        }
      });

      if (zd.pouchMesh) {
        if (zd.pouchMesh.userData && zd.pouchMesh.userData.ring) {
          const rp = 0.94 + Math.sin(tSec * 5.0) * 0.10;
          zd.pouchMesh.userData.ring.scale.set(rp, rp, 1);
        }
        const proj = zd.pouchMesh.position.clone().add(new THREE.Vector3(0, 0.42, 0)).project(camera);
        const sx = (proj.x * 0.5 + 0.5) * vw;
        const sy = (-proj.y * 0.5 + 0.5) * vh;
        zd.pouchScreenPos = { x: sx, y: sy };
        const anc = document.getElementById('miracle-zac-pouch-anchor');
        if (anc) {
          if (!zd.reachedHalf && !zd.dragging && proj.z < 1) {
            anc.style.left = `${sx.toFixed(1)}px`;
            anc.style.top = `${sy.toFixed(1)}px`;
            anc.classList.remove('hidden');
          } else {
            anc.classList.add('hidden');
          }
        }
      }

      if (zd.dragging && zd.dragCurr) {
        const aimPt = getZacchaeusDragWorldPoint(zd.dragCurr.x, zd.dragCurr.y, confessPos.y + 0.65, zd);
        const aimAng = Math.atan2(aimPt.x - confessPos.x, aimPt.z - confessPos.z);
        zGrp.rotation.y = lerpAngle(zGrp.rotation.y, aimAng, Math.min(1, dt * 10));
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(zMesh, {
            speed: 0, isMoving: false, lArmX: -1.15, lArmZ: -0.45, rArmX: -0.42, dampRate: 12
          }, dt);
        }
      } else if (zd.throwAnimTimer > 0) {
        zd.throwAnimTimer = Math.max(0, zd.throwAnimTimer - dt);
        const pT = 1.0 - (zd.throwAnimTimer / 0.58);
        if (zd.throwTargetYaw !== null) {
          zGrp.rotation.y = lerpAngle(zGrp.rotation.y, zd.throwTargetYaw, Math.min(1, dt * 12));
        }
        const fling = Math.sin(pT * Math.PI);
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(zMesh, {
            speed: 0, isMoving: false,
            lArmX: -0.6 - fling * 1.65,
            rArmX: -0.5 - fling * 0.85,
            lArmZ: -0.25 - fling * 0.35,
            dampRate: 18
          }, dt);
        }
      } else {
        if (zd.pouchPos) {
          const pouchAng = Math.atan2(zd.pouchPos.x - confessPos.x, zd.pouchPos.z - confessPos.z);
          zGrp.rotation.y = lerpAngle(zGrp.rotation.y, pouchAng, Math.min(1, dt * 6.5));
        }
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(zMesh, { speed: 0, isMoving: false, lArmX: -0.35, rArmX: -0.35, dampRate: 8 }, dt);
        }
      }
      if (zu.lElbow && zu.rElbow) {
        const targetEl = zd.dragging ? -0.45 : (zd.throwAnimTimer > 0 ? -0.18 : -0.15);
        zu.lElbow.rotation.x = THREE.MathUtils.damp(zu.lElbow.rotation.x, targetEl, 12, dt);
        zu.rElbow.rotation.x = THREE.MathUtils.damp(zu.rElbow.rotation.x, -0.15, 10, dt);
      }

      for (let ci = zd.flyingCoins.length - 1; ci >= 0; ci--) {
        const fc = zd.flyingCoins[ci];
        fc.elapsed += dt;
        if (fc.elapsed < 0) {
          fc.mesh.visible = false;
          continue;
        }
        fc.mesh.visible = true;
        const u = Math.min(1, fc.elapsed / fc.duration);
        fc.mesh.position.x = THREE.MathUtils.lerp(fc.startPos.x, fc.endPos.x, u);
        fc.mesh.position.z = THREE.MathUtils.lerp(fc.startPos.z, fc.endPos.z, u);
        fc.mesh.position.y = THREE.MathUtils.lerp(fc.startPos.y, fc.endPos.y, u) + Math.sin(u * Math.PI) * fc.arcHeight;
        fc.mesh.rotation.y += dt * 14;
        fc.mesh.rotation.x += dt * 9;

        if (u >= 1) {
          if (fc.targetMember) fc.targetMember.cheerTimer = 1.35;
          for (let si = 0; si < 2; si++) {
            const sp = createLowPolyMesh(new THREE.OctahedronGeometry(0.11, 0), si % 2 === 0 ? '#fef08a' : '#f59e0b', fc.endPos.x, fc.endPos.y + 0.1, fc.endPos.z, false);
            worldGroup.add(sp);
            zd.sparkles.push({
              mesh: sp,
              vx: (Math.random() - 0.5) * 1.6,
              vy: 1.4 + Math.random() * 1.4,
              vz: (Math.random() - 0.5) * 1.6,
              life: 0.6
            });
          }
          playSfx('rescue');
          worldGroup.remove(fc.mesh);
          zd.flyingCoins.splice(ci, 1);
        }
      }

      for (let si = zd.sparkles.length - 1; si >= 0; si--) {
        const sp = zd.sparkles[si];
        sp.life -= dt;
        if (sp.life <= 0) {
          worldGroup.remove(sp.mesh);
          zd.sparkles.splice(si, 1);
          continue;
        }
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        const sSc = Math.max(0.1, sp.life * 1.6);
        sp.mesh.scale.set(sSc, sSc, sSc);
      }

      if (zd.reachedHalf) {
        zd.finishDelay -= dt;
        if (zd.finishDelay <= 0) {
          fe.cutscenePhase = 'jesus_blessing';
          fe.cutsceneTimer = 0;
          if (zd.pouchMesh) {
            worldGroup.remove(zd.pouchMesh);
            zd.pouchMesh = null;
          }
          const grove = Array.isArray(window.miracleZacchaeusGroveTrees) ? window.miracleZacchaeusGroveTrees : [];
          const bgCenterAng = Math.atan2(-camSideX * 0.85 - fwdX * 0.45, -camSideZ * 0.85 - fwdZ * 0.45);
          const crowdList = zd.crowdMembers || [];
          crowdList.forEach((cm, idx) => {
            const frac = crowdList.length > 1 ? ((idx / (crowdList.length - 1)) * 2 - 1) : 0;
            const ang = bgCenterAng + frac * 1.25;
            let rad = 3.55 + (idx % 2) * 0.85;
            let bx = jPos.x + Math.sin(ang) * rad;
            let bz = jPos.z + Math.cos(ang) * rad;
            if (Math.hypot(bx - zd.treePos.x, bz - zd.treePos.z) < 2.2 ||
                grove.some(gt => Math.hypot(bx - gt.x, bz - gt.z) < 2.2)) {
              rad = 3.0;
              bx = jPos.x + Math.sin(ang) * rad;
              bz = jPos.z + Math.cos(ang) * rad;
            }
            cm.blessingPos = new THREE.Vector3(bx, getMiracleOpenWorldGroundHeight(bx, bz), bz);
          });
          if (typeof createGoldenAuraGroup === 'function') {
            zd.blessingAura = createGoldenAuraGroup(0xfde047, 1.45);
            zd.blessingAura.position.copy(jPos);
            worldGroup.add(zd.blessingAura);
          }
          playSfx('clear');
          zd._blessingVoiceDone = false;
          zd._blessingVoiceEndedAt = -1;
          const onBlessingEnd = () => {
            if (fe.cutscenePhase === 'jesus_blessing') {
              zd._blessingVoiceDone = true;
              zd._blessingVoiceEndedAt = fe.cutsceneTimer;
            }
          };
          if (typeof window.playEp4Voice === 'function') {
            window.playEp4Voice('ev_zacchaeus_cut03', '오늘 이 집은 구원 받았습니다. 오늘 당신의 집에서 머물겠어요', { onEnd: onBlessingEnd });
          } else if (typeof speakText === 'function') {
            speakText('오늘 이 집은 구원 받았습니다. 오늘 당신의 집에서 머물겠어요', { onEnd: onBlessingEnd });
          } else {
            onBlessingEnd();
          }
          syncMiracleZacchaeusOverlayUI(fe);
          syncMiracleMissionStatusPanel();
        }
      }
    } else if (fe.cutscenePhase === 'jesus_blessing') {
      // 6단계: 예수님의 구원 선포 클로즈업 (군중은 -camSide 배경에서 환호, +camSide 카메라 전면 100% 개방)
      const confessPos = zd.confessPos || zGrp.position;
      if (jNpc) setFlatYawToward(jNpc, confessPos.x, confessPos.z);
      setFlatYawToward(zGrp, jPos.x, jPos.z);

      (zd.crowdMembers || []).forEach(cm => {
        if (!cm || !cm.mesh) return;
        const m = cm.mesh;
        if (cm.blessingPos) {
          m.position.x = THREE.MathUtils.damp(m.position.x, cm.blessingPos.x, 7.0, dt);
          m.position.z = THREE.MathUtils.damp(m.position.z, cm.blessingPos.z, 7.0, dt);
        }
        m.position.y = getMiracleOpenWorldGroundHeight(m.position.x, m.position.z);
        const lookP = Math.atan2(jPos.x - m.position.x, jPos.z - m.position.z);
        m.rotation.y = lerpAngle(m.rotation.y, lookP, Math.min(1, dt * 6));
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, {
            speed: 0, isMoving: false,
            lArmX: -1.45 + Math.sin(tSec * 6.5 + cm.phase) * 0.22,
            rArmX: -1.45 - Math.sin(tSec * 6.5 + cm.phase) * 0.22,
            lArmZ: -0.25, rArmZ: 0.25, dampRate: 10
          }, dt);
        }
      });

      if (zd.blessingAura && zd.blessingAura.userData && typeof zd.blessingAura.userData.animate === 'function') {
        zd.blessingAura.userData.animate(tSec);
      }

      if (ju.lArm && ju.rArm) {
        ju.lArm.rotation.x = THREE.MathUtils.damp(ju.lArm.rotation.x, -0.88, 8, dt);
        ju.lArm.rotation.z = THREE.MathUtils.damp(ju.lArm.rotation.z, -0.34, 8, dt);
        ju.rArm.rotation.x = THREE.MathUtils.damp(ju.rArm.rotation.x, -0.88, 8, dt);
        ju.rArm.rotation.z = THREE.MathUtils.damp(ju.rArm.rotation.z,  0.34, 8, dt);
      }
      if (ju.head) ju.head.rotation.x = THREE.MathUtils.damp(ju.head.rotation.x, 0.14, 8, dt);

      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(zMesh, {
          speed: 0, isMoving: false,
          lArmX: -1.15 + Math.sin(tSec * 6) * 0.18,
          rArmX: -1.15 - Math.sin(tSec * 6) * 0.18,
          dampRate: 10
        }, dt);
      }
      if (zu.lElbow && zu.rElbow) {
        zu.lElbow.rotation.x = THREE.MathUtils.damp(zu.lElbow.rotation.x, -0.16, 10, dt);
        zu.rElbow.rotation.x = THREE.MathUtils.damp(zu.rElbow.rotation.x, -0.16, 10, dt);
      }
      if (zu.head) zu.head.rotation.x = THREE.MathUtils.damp(zu.head.rotation.x, -0.22, 8, dt);

      const midX = jPos.x * 0.56 + confessPos.x * 0.44;
      const midZ = jPos.z * 0.56 + confessPos.z * 0.44;
      const lookTgt = new THREE.Vector3(midX, jPos.y + 1.22, midZ);
      const targetCam = new THREE.Vector3(
        midX + camSideX * 3.05 + fwdX * 0.55,
        jPos.y + 1.76,
        midZ + camSideZ * 3.05 + fwdZ * 0.55
      );
      keepZacchaeusCameraLineClear(targetCam, lookTgt, zd, dt, fe.cutsceneTimer < 0.08);
      camera.position.lerp(targetCam, Math.min(1, dt * 4.2));
      camera.lookAt(lookTgt);

      const blessingDoneReady = Boolean(
        zd._blessingVoiceDone &&
        fe.cutsceneTimer >= Math.max(4.2, (zd._blessingVoiceEndedAt >= 0 ? zd._blessingVoiceEndedAt + 0.55 : 4.2))
      );
      if (blessingDoneReady || fe.cutsceneTimer >= 9.5) {
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        finishMiracleFieldEvent(evSpot);
        return;
      }
    }
    return;
  }

  // =========================================================================
  if (fe.type === 'builder_storm' && fe.builderState) {
    const bs = fe.builderState;
    updateMiracleP1TempParticles(bs.tempParticles, dt);
    updateMiracleBuilderLightEffects(bs, dt);
    if (bs.actionCooldown > 0) bs.actionCooldown = Math.max(0, bs.actionCooldown - dt);

    const animateBuiltStages = (hb) => {
      if (!hb || !Array.isArray(hb.stages)) return;
      hb.stages.forEach(sg => {
        if (sg && sg.visible && sg.userData._snapScale < 1.0) {
          sg.userData._snapScale = Math.min(1.0, sg.userData._snapScale + dt * 4.8);
          sg.scale.setScalar(sg.userData._snapScale);
        }
      });
    };
    animateBuiltStages(bs.sandHouseBuilt);
    animateBuiltStages(bs.rockHouseBuilt);

    if (bs.phase === 'gather_near') {
      bs.stones.forEach(st => {
        if (st.done) return;
        st.mesh.rotation.y += dt * 2.0;
        const d = Math.hypot(playerPos.x - st.pos.x, playerPos.z - st.pos.z);
        updateWorldLabelPos(st.label, st.pos, d < MIRACLE_TAG_DIST_ITEM);
        if (d < 2.45) {
          st.done = true;
          st.mesh.visible = false;
          st.label.style.opacity = '0';
          bs.collected++;
          playSfx('rescue');
          spawnMiracleP1BurstParticles(bs.tempParticles, st.pos.x, st.pos.y + 0.5, st.pos.z, '#cbd5e1', 6, 2.0);
          if (bs.collected >= bs.required) {
            bs.phase = 'goto_sand';
            showToast('🧱 자재 4개를 모았어요! 먼저 바닷가 [모래 터]로 가서 집을 지어 보세요!');
          } else {
            showToast(`🪵 건축 자재 획득! (${bs.collected}/${bs.required})`);
          }
          syncMiracleMissionStatusPanel();
        }
      });
    } else if (bs.phase === 'goto_sand') {
      const sd = Math.hypot(playerPos.x - bs.sandPos.x, playerPos.z - bs.sandPos.z);
      const rd = Math.hypot(playerPos.x - bs.rx, playerPos.z - bs.rz);
      updateWorldLabelPos(bs.sandLbl, bs.sandPos, sd < MIRACLE_TAG_DIST_SPOT);
      updateWorldLabelPos(bs.rockLbl, new THREE.Vector3(bs.rx, bs.ry + 0.7, bs.rz), rd < MIRACLE_TAG_DIST_SPOT);
      if (bs.sandWarnCd > 0) bs.sandWarnCd = Math.max(0, bs.sandWarnCd - dt);
      if (rd < 4.5 && bs.sandWarnCd <= 0) {
        bs.sandWarnCd = 2.6;
        showToast('🏖️ 먼저 바닷가 [모래 터]에 집을 지어 비교해 볼까요?');
      }
      if (sd < 4.0) {
        bs.phase = 'build_sand';
        bs.buildStep = 0;
        bs.stageHits = 0;
        bs.stageCelebrating = false;
        bs.completedStageCount = 0;
        bs.stageCelebrateTimer = 0;
        bs.walkTransition = null;
        bs.isHoldingBuild = false;
        fe.cutsceneActive = true;
        fe.cutsceneCameraActive = true;
        fe._p1CamUsed = true;
        hideOpenWorldHudForMinigame(fe);
        if (bs.sandLbl) bs.sandLbl.style.opacity = '0';
        if (bs.rockLbl) bs.rockLbl.style.opacity = '0';
        if (bs.sandGrp) bs.sandGrp.visible = false;

        const st0 = getMiracleBuilderStation(false, 0, bs.sandPos.x, bs.sandPos.y, bs.sandPos.z);
        const standY = getMiracleOpenWorldGroundHeight(st0.px, st0.pz);
        playerPos.set(st0.px, standY, st0.pz);
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(playerPos);
          const yaw = setFlatYawToward(playerGroup, st0.lookX, st0.lookZ);
          if (typeof playerFacing !== 'undefined') playerFacing = yaw;
        }

        if (typeof window.createProgressiveSandHouseStages === 'function') {
          bs.sandHouseBuilt = window.createProgressiveSandHouseStages(bs.sandPos.x, bs.sandPos.z, 0);
          worldGroup.add(bs.sandHouseBuilt.rootGroup);
          miracleWorldMissionObjects.push({ mesh: bs.sandHouseBuilt.rootGroup });
        }
        equipMiracleBuilderTool(bs, MIRACLE_BUILDER_STAGE_CONFIGS[0].tool);
        playSfx('switch');
        showToast('🏖️ 모래 위에 첫 번째 집을 지어 보세요! 도구를 휘둘러 4단계를 완성해요!');
        syncMiracleBuilderUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (bs.phase === 'build_sand') {
      const hx = bs.sandPos.x, hy = bs.sandPos.y, hz = bs.sandPos.z;
      if (bs.stageCelebrating) {
        bs.stageCelebrateTimer -= dt;
        if (bs.stageCelebrateTimer <= 0) {
          bs.stageCelebrating = false;
          bs.buildStep = bs.completedStageCount || (bs.buildStep + 1);
          bs.stageHits = 0;
          if (bs.buildStep >= 4) {
            bs.phase = 'goto_rock';
            bs.isHoldingBuild = false;
            bs.walkTransition = null;
            window.__ep4ForcedWalkSpeed = 0;
            equipMiracleBuilderTool(bs, null);
            if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();

            // [집 가림 해소] 모래 집 동남쪽 탁 트인 길로 이동 + 카메라도 남서쪽에서 반석 언덕을 바라보도록 세팅!
            const pathX = -92.5, pathZ = -5.0;
            playerPos.set(pathX, getMiracleOpenWorldGroundHeight(pathX, pathZ), pathZ);
            if (typeof playerGroup !== 'undefined' && playerGroup) {
              playerGroup.position.copy(playerPos);
              const yawToRock = setFlatYawToward(playerGroup, bs.rx, bs.rz);
              if (typeof playerFacing !== 'undefined') playerFacing = yawToRock;
            }
            if (typeof cameraYaw !== 'undefined') cameraYaw = -0.53;
            if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = -0.53;

            // 완공된 모래 집 본체를 걸어서 통과하지 않도록 임시 충돌체 등록 (폭풍 시작 시 해제)
            if (typeof colliders !== 'undefined' && Array.isArray(colliders) && !bs.tempSandHouseCollider) {
              bs.tempSandHouseCollider = {
                minX: hx - 3.6,
                maxX: hx + 3.6,
                minZ: hz - 2.9,
                maxZ: hz + 2.9,
                isTempSandHouse: true,
                disabled: false
              };
              colliders.push(bs.tempSandHouseCollider);
            }

            fe.cutsceneActive = false;
            fe.cutsceneCameraActive = false;
            restoreOpenWorldHudForMinigame(fe);
            hideAllMiracleP1MinigameUI();
            if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
            if (bs.rockGrp) bs.rockGrp.visible = true;
            showToast('⛰️ 모래 집 완성! 이제 언덕 위 [커다란 반석 터]로 올라가 지혜로운 집을 지으세요!');
            syncMiracleMissionStatusPanel();
            return;
          }
          // 다음 단계 시공 지점으로 집 둘레를 돌아 자동 이동 시작
          const prevSt = getMiracleBuilderStation(false, bs.buildStep - 1, hx, hy, hz);
          const nextSt = getMiracleBuilderStation(false, bs.buildStep, hx, hy, hz);
          const midX = (prevSt.px + nextSt.px) * 0.5;
          const midZ = (prevSt.pz + nextSt.pz) * 0.5;
          const outLen = Math.max(0.01, Math.hypot(midX - hx, midZ - hz));
          bs.walkTransition = {
            fromX: playerPos.x, fromZ: playerPos.z,
            ctrlX: midX + ((midX - hx) / outLen) * 1.6,
            ctrlZ: midZ + ((midZ - hz) / outLen) * 1.6,
            toX: nextSt.px, toZ: nextSt.pz,
            lookX: nextSt.lookX, lookZ: nextSt.lookZ,
            elapsed: 0, dur: 0.72
          };
          syncMiracleBuilderUI(fe);
          syncMiracleMissionStatusPanel();
        }
      } else if (bs.walkTransition) {
        const wt = bs.walkTransition;
        wt.elapsed += dt;
        const u = Math.min(1, wt.elapsed / wt.dur);
        const inv = 1 - u;
        const wx = inv * inv * wt.fromX + 2 * inv * u * wt.ctrlX + u * u * wt.toX;
        const wz = inv * inv * wt.fromZ + 2 * inv * u * wt.ctrlZ + u * u * wt.toZ;
        const dx = 2 * inv * (wt.ctrlX - wt.fromX) + 2 * u * (wt.toX - wt.ctrlX);
        const dz = 2 * inv * (wt.ctrlZ - wt.fromZ) + 2 * u * (wt.toZ - wt.ctrlZ);
        playerPos.set(wx, getMiracleOpenWorldGroundHeight(wx, wz), wz);
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(playerPos);
          if (Math.hypot(dx, dz) > 0.01) {
            const walkYaw = Math.atan2(dx, dz);
            playerGroup.rotation.y = lerpAngle(playerGroup.rotation.y, walkYaw, Math.min(1, dt * 14));
            if (typeof playerFacing !== 'undefined') playerFacing = playerGroup.rotation.y;
          }
        }
        window.__ep4ForcedWalkSpeed = 4.6;
        if (u >= 1) {
          bs.walkTransition = null;
          window.__ep4ForcedWalkSpeed = 0;
          if (typeof playerGroup !== 'undefined' && playerGroup) {
            const lookYaw = setFlatYawToward(playerGroup, wt.lookX, wt.lookZ);
            if (typeof playerFacing !== 'undefined') playerFacing = lookYaw;
          }
          const nextCfg = MIRACLE_BUILDER_STAGE_CONFIGS[bs.buildStep] || MIRACLE_BUILDER_STAGE_CONFIGS[0];
          equipMiracleBuilderTool(bs, nextCfg.tool);
          syncMiracleBuilderUI(fe);
          showToast(`✨ 다음은 ${nextCfg.icon} ${bs.buildStep + 1}단계 [${nextCfg.titleSand}]! ${nextCfg.verb}으로 지어 보세요!`);
        }
      } else if (bs.isHoldingBuild) {
        bs.holdRepeatTimer -= dt;
        if (bs.holdRepeatTimer <= 0) {
          bs.holdRepeatTimer = 0.34;
          window.triggerMiracleBuilderAction();
        }
      }

      const activeIdx = bs.stageCelebrating
        ? Math.max(0, Math.min(3, (bs.completedStageCount || 1) - 1))
        : Math.min(3, bs.buildStep || 0);
      const stCam = getMiracleBuilderStation(false, activeIdx, hx, hy, hz);
      const celBackX = bs.stageCelebrating ? 1.8 : 0;
      const celBackY = bs.stageCelebrating ? 1.1 : 0;
      const celBackZ = bs.stageCelebrating ? 2.2 : 0;
      camera.position.lerp(
        new THREE.Vector3(stCam.cam[0] + celBackX, stCam.cam[1] + celBackY, stCam.cam[2] + celBackZ),
        Math.min(1, dt * 5.2)
      );
      camera.lookAt(stCam.lookCam[0], stCam.lookCam[1] + (bs.stageCelebrating ? 0.5 : 0), stCam.lookCam[2]);
      syncMiracleBuilderUI(fe);
    } else if (bs.phase === 'goto_rock') {
      const rd = Math.hypot(playerPos.x - bs.rx, playerPos.z - bs.rz);
      updateWorldLabelPos(bs.rockLbl, new THREE.Vector3(bs.rx, bs.ry + 0.9, bs.rz), rd < MIRACLE_TAG_DIST_SPOT);
      if (rd < 6.0) {
        bs.phase = 'build_rock';
        bs.buildStep = 0;
        bs.stageHits = 0;
        bs.stageCelebrating = false;
        bs.completedStageCount = 0;
        bs.stageCelebrateTimer = 0;
        bs.walkTransition = null;
        bs.isHoldingBuild = false;
        fe.cutsceneActive = true;
        fe.cutsceneCameraActive = true;
        fe._p1CamUsed = true;
        hideOpenWorldHudForMinigame(fe);
        if (bs.rockLbl) bs.rockLbl.style.opacity = '0';
        if (bs.rockGrp) bs.rockGrp.visible = false;

        const st0 = getMiracleBuilderStation(true, 0, bs.rx, bs.ry, bs.rz);
        const standY = getMiracleOpenWorldGroundHeight(st0.px, st0.pz);
        playerPos.set(st0.px, standY, st0.pz);
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(playerPos);
          const yaw = setFlatYawToward(playerGroup, st0.lookX, st0.lookZ);
          if (typeof playerFacing !== 'undefined') playerFacing = yaw;
        }

        if (typeof window.createProgressiveRockHouseStages === 'function') {
          bs.rockHouseBuilt = window.createProgressiveRockHouseStages(bs.rx, bs.rz, MIRACLE_ROCK_HOUSE_YAW);
          worldGroup.add(bs.rockHouseBuilt.rootGroup);
          miracleWorldMissionObjects.push({ mesh: bs.rockHouseBuilt.rootGroup });
        }
        equipMiracleBuilderTool(bs, MIRACLE_BUILDER_STAGE_CONFIGS[0].tool);
        playSfx('switch');
        showToast('⛰️ 먼저 망치로 커다란 암석 위를 평평하게 다져 기초를 놓아 보세요!');
        syncMiracleBuilderUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (bs.phase === 'build_rock') {
      const hx = bs.rx, hy = bs.ry, hz = bs.rz;
      if (bs.stageCelebrating) {
        bs.stageCelebrateTimer -= dt;
        if (bs.stageCelebrateTimer <= 0) {
          bs.stageCelebrating = false;
          bs.buildStep = bs.completedStageCount || (bs.buildStep + 1);
          bs.stageHits = 0;
          if (bs.buildStep >= 4) {
            bs.phase = 'storm_cutscene';
            bs.stormTimer = 0;
            bs.sandCollapsed = false;
            bs.thunder1Played = false;
            bs.thunder2Played = false;
            bs.stormFinishChimePlayed = false;
            bs.isHoldingBuild = false;
            bs.walkTransition = null;
            window.__ep4ForcedWalkSpeed = 0;
            if (bs.tempSandHouseCollider) {
              bs.tempSandHouseCollider.disabled = true;
              if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
                const ci = colliders.indexOf(bs.tempSandHouseCollider);
                if (ci >= 0) colliders.splice(ci, 1);
              }
              bs.tempSandHouseCollider = null;
            }
            bs._dayOnlyStormSaved = {
              bg: (typeof scene !== 'undefined' && scene && scene.background && scene.background.clone) ? scene.background.clone() : null,
              fog: (typeof scene !== 'undefined' && scene && scene.fog && scene.fog.color && scene.fog.color.clone) ? scene.fog.color.clone() : null,
              dirInt: (typeof dirLight !== 'undefined' && dirLight) ? dirLight.intensity : null,
              ambInt: (typeof ambLight !== 'undefined' && ambLight) ? ambLight.intensity : null
            };
            equipMiracleBuilderTool(bs, null);
            if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();

            // 두 집과 바다가 한눈에 보이는 안전 관찰 지점으로 플레이어 이동
            const obsX = bs.rx - 5.2;
            const obsZ = bs.rz + 5.8;
            playerPos.set(obsX, getMiracleOpenWorldGroundHeight(obsX, obsZ), obsZ);
            if (typeof playerGroup !== 'undefined' && playerGroup) {
              playerGroup.position.copy(playerPos);
              const yaw = setFlatYawToward(playerGroup, bs.sandPos.x, bs.sandPos.z);
              if (typeof playerFacing !== 'undefined') playerFacing = yaw;
            }

            if (!bs.rockAuraRing) {
              const auraMesh = new THREE.Mesh(
                new THREE.RingGeometry(4.6, 5.5, 32),
                new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
              );
              auraMesh.rotation.x = -Math.PI * 0.5;
              auraMesh.position.set(bs.rx, bs.ry + 0.14, bs.rz);
              worldGroup.add(auraMesh);
              miracleWorldMissionObjects.push({ mesh: auraMesh });
              bs.rockAuraRing = auraMesh;
            }
            if (typeof playRainOrSeaSound === 'function') playRainOrSeaSound(6.0, false);
            playSfx('switch');
            showToast('🌊 갈릴리 바다로부터 거센 바람과 비바람이 몰아쳐 옵니다!');
            syncMiracleBuilderUI(fe);
            syncMiracleMissionStatusPanel();
            return;
          }
          // 다음 단계 시공 지점으로 반석 집 둘레를 돌아 자동 이동 시작
          const prevSt = getMiracleBuilderStation(true, bs.buildStep - 1, hx, hy, hz);
          const nextSt = getMiracleBuilderStation(true, bs.buildStep, hx, hy, hz);
          const midX = (prevSt.px + nextSt.px) * 0.5;
          const midZ = (prevSt.pz + nextSt.pz) * 0.5;
          const outLen = Math.max(0.01, Math.hypot(midX - hx, midZ - hz));
          bs.walkTransition = {
            fromX: playerPos.x, fromZ: playerPos.z,
            ctrlX: midX + ((midX - hx) / outLen) * 1.8,
            ctrlZ: midZ + ((midZ - hz) / outLen) * 1.8,
            toX: nextSt.px, toZ: nextSt.pz,
            lookX: nextSt.lookX, lookZ: nextSt.lookZ,
            elapsed: 0, dur: 0.72
          };
          syncMiracleBuilderUI(fe);
          syncMiracleMissionStatusPanel();
        }
      } else if (bs.walkTransition) {
        const wt = bs.walkTransition;
        wt.elapsed += dt;
        const u = Math.min(1, wt.elapsed / wt.dur);
        const inv = 1 - u;
        const wx = inv * inv * wt.fromX + 2 * inv * u * wt.ctrlX + u * u * wt.toX;
        const wz = inv * inv * wt.fromZ + 2 * inv * u * wt.ctrlZ + u * u * wt.toZ;
        const dx = 2 * inv * (wt.ctrlX - wt.fromX) + 2 * u * (wt.toX - wt.ctrlX);
        const dz = 2 * inv * (wt.ctrlZ - wt.fromZ) + 2 * u * (wt.toZ - wt.ctrlZ);
        playerPos.set(wx, getMiracleOpenWorldGroundHeight(wx, wz), wz);
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(playerPos);
          if (Math.hypot(dx, dz) > 0.01) {
            const walkYaw = Math.atan2(dx, dz);
            playerGroup.rotation.y = lerpAngle(playerGroup.rotation.y, walkYaw, Math.min(1, dt * 14));
            if (typeof playerFacing !== 'undefined') playerFacing = playerGroup.rotation.y;
          }
        }
        window.__ep4ForcedWalkSpeed = 4.6;
        if (u >= 1) {
          bs.walkTransition = null;
          window.__ep4ForcedWalkSpeed = 0;
          if (typeof playerGroup !== 'undefined' && playerGroup) {
            const lookYaw = setFlatYawToward(playerGroup, wt.lookX, wt.lookZ);
            if (typeof playerFacing !== 'undefined') playerFacing = lookYaw;
          }
          const nextCfg = MIRACLE_BUILDER_STAGE_CONFIGS[bs.buildStep] || MIRACLE_BUILDER_STAGE_CONFIGS[0];
          equipMiracleBuilderTool(bs, nextCfg.tool);
          syncMiracleBuilderUI(fe);
          showToast(`✨ 다음은 ${nextCfg.icon} ${bs.buildStep + 1}단계 [${nextCfg.titleRock}]! ${nextCfg.verb}으로 지어 보세요!`);
        }
      } else if (bs.isHoldingBuild) {
        bs.holdRepeatTimer -= dt;
        if (bs.holdRepeatTimer <= 0) {
          bs.holdRepeatTimer = 0.34;
          window.triggerMiracleBuilderAction();
        }
      }

      const activeIdx = bs.stageCelebrating
        ? Math.max(0, Math.min(3, (bs.completedStageCount || 1) - 1))
        : Math.min(3, bs.buildStep || 0);
      const stCam = getMiracleBuilderStation(true, activeIdx, hx, hy, hz);
      const celBackX = bs.stageCelebrating ? -1.8 : 0;
      const celBackY = bs.stageCelebrating ? 1.2 : 0;
      const celBackZ = bs.stageCelebrating ? 1.8 : 0;
      camera.position.lerp(
        new THREE.Vector3(stCam.cam[0] + celBackX, stCam.cam[1] + celBackY, stCam.cam[2] + celBackZ),
        Math.min(1, dt * 5.2)
      );
      camera.lookAt(stCam.lookCam[0], stCam.lookCam[1] + (bs.stageCelebrating ? 0.6 : 0), stCam.lookCam[2]);
      syncMiracleBuilderUI(fe);
    } else if (bs.phase === 'storm_cutscene') {
      bs.stormTimer += dt;
      const dur = bs.stormDuration || 6.8;
      const uStorm = Math.min(1, bs.stormTimer / dur);

      // 천둥 번개 연출 (0.45초, 2.05초)
      let flashDip = 0;
      if (bs.stormTimer >= 0.45 && !bs.thunder1Played) {
        bs.thunder1Played = true;
        playSfx('thunder');
      }
      if (bs.stormTimer >= 2.05 && !bs.thunder2Played) {
        bs.thunder2Played = true;
        playSfx('thunder');
      }
      if (Math.abs(bs.stormTimer - 0.50) < 0.14 || Math.abs(bs.stormTimer - 2.10) < 0.14) {
        flashDip = 0.42;
      }
      const darkEnv = bs.stormTimer < 1.3
        ? (bs.stormTimer / 1.3) * 0.88
        : (bs.stormTimer < 4.2 ? 0.88 : Math.max(0, (1 - (bs.stormTimer - 4.2) / 1.6) * 0.88));
      const stormAmt = Math.max(0, Math.min(1, darkEnv - flashDip));
      if (bs._dayOnlyStormSaved) {
        if (typeof scene !== 'undefined' && scene) {
          if (bs._dayOnlyStormSaved.bg && scene.background && scene.background.copy) scene.background.copy(bs._dayOnlyStormSaved.bg).lerp(new THREE.Color(0x334155), stormAmt * 0.82);
          if (bs._dayOnlyStormSaved.fog && scene.fog && scene.fog.color && scene.fog.color.copy) scene.fog.color.copy(bs._dayOnlyStormSaved.fog).lerp(new THREE.Color(0x475569), stormAmt * 0.78);
        }
        if (typeof dirLight !== 'undefined' && dirLight && Number.isFinite(bs._dayOnlyStormSaved.dirInt)) dirLight.intensity = bs._dayOnlyStormSaved.dirInt * (1.0 - stormAmt * 0.52) + flashDip * 0.55;
        if (typeof ambLight !== 'undefined' && ambLight && Number.isFinite(bs._dayOnlyStormSaved.ambInt)) ambLight.intensity = bs._dayOnlyStormSaved.ambInt * (1.0 - stormAmt * 0.35);
      }

      // 바다(-X)에서 육지(+X) 방향으로 불어오는 강풍 바람결 16개 & 빗방울 38개
      const windIntensity = bs.stormTimer < 4.8 ? Math.min(1, bs.stormTimer / 0.9) : Math.max(0, 1 - (bs.stormTimer - 4.8) / 1.2);
      if (bs.windStreaks.length < 16) {
        for (let w = bs.windStreaks.length; w < 16; w++) {
          const wg = new THREE.BoxGeometry(2.6 + (w % 3) * 0.9, 0.08, 0.16);
          const wm = new THREE.MeshBasicMaterial({
            color: w % 2 === 0 ? 0xe0f2fe : 0xffffff,
            transparent: true,
            opacity: 0.45,
            depthWrite: false
          });
          const wMesh = new THREE.Mesh(wg, wm);
          wMesh.position.set(-116 + Math.random() * 42, bs.sandPos.y + 1.0 + Math.random() * 5.2, -18 + Math.random() * 24);
          worldGroup.add(wMesh);
          miracleWorldMissionObjects.push({ mesh: wMesh });
          bs.windStreaks.push({ mesh: wMesh, mat: wm, spd: 22 + (w % 4) * 4.5, phase: w * 0.7 });
        }
      }
      bs.windStreaks.forEach(ws => {
        ws.mesh.position.x += dt * ws.spd;
        ws.mesh.position.y += Math.sin(tSec * 8 + ws.phase) * dt * 0.9;
        ws.mat.opacity = 0.46 * windIntensity;
        if (ws.mesh.position.x > -72) {
          ws.mesh.position.x = -118 - Math.random() * 8;
          ws.mesh.position.y = bs.sandPos.y + 0.9 + Math.random() * 5.4;
          ws.mesh.position.z = -18 + Math.random() * 24;
        }
      });

      if (bs.stormRain.length < 38) {
        for (let r = bs.stormRain.length; r < 38; r++) {
          const drop = createLowPolyMesh(new THREE.BoxGeometry(0.055, 0.85, 0.055), '#bae6fd',
            -112 + Math.random() * 40, bs.ry + 6 + Math.random() * 6, -18 + Math.random() * 24, false);
          drop.rotation.z = -0.58; // 바다(-X) → 육지(+X) 방향으로 사선 강풍 빗줄기
          worldGroup.add(drop);
          bs.stormRain.push({ mesh: drop });
        }
      }
      bs.stormRain.forEach(rn => {
        rn.mesh.visible = windIntensity > 0.06;
        rn.mesh.position.y -= dt * 15.5;
        rn.mesh.position.x += dt * 14.5;
        if (rn.mesh.position.y < bs.sandPos.y - 0.5 || rn.mesh.position.x > -70) {
          rn.mesh.position.y = bs.ry + 7.5 + Math.random() * 4.0;
          rn.mesh.position.x = -114 + Math.random() * 36;
        }
      });

      // 모래 위의 집: 진동 → 모래 쓸림 → 1.6초 붕괴!
      if (bs.sandHouseBuilt && bs.sandHouseBuilt.rootGroup) {
        const shRoot = bs.sandHouseBuilt.rootGroup;
        const stages = bs.sandHouseBuilt.stages || [];
        if (bs.stormTimer < 1.6) {
          const shakeAmp = 0.08 + (bs.stormTimer / 1.6) * 0.22;
          shRoot.position.x = bs.sandPos.x + Math.sin(tSec * 38) * shakeAmp;
          shRoot.rotation.z = Math.sin(tSec * 24) * 0.09;
          if (Math.random() < dt * 10) {
            spawnMiracleP1BurstParticles(bs.tempParticles, bs.sandPos.x + (Math.random() - 0.5) * 4, bs.sandPos.y + 0.3, bs.sandPos.z + (Math.random() - 0.5) * 4, '#fde68a', 2, 3.0);
          }
        } else {
          if (!bs.sandCollapsed) {
            bs.sandCollapsed = true;
            playSfx('crumble');
            spawnMiracleP1BurstParticles(bs.tempParticles, bs.sandPos.x, bs.sandPos.y + 1.6, bs.sandPos.z, '#e6d09c', 22, 4.4);
            spawnMiracleP1BurstParticles(bs.tempParticles, bs.sandPos.x + 1.0, bs.sandPos.y + 2.2, bs.sandPos.z, '#c88452', 14, 3.8);
            showToast('💥 바다 강풍에 모래가 씻겨 나가며 모래 위의 집이 무너졌어요!');
          }
          const cu = Math.min(1, (bs.stormTimer - 1.6) / 2.2);
          const easeCu = 1 - Math.pow(1 - cu, 2);
          if (stages[3]) {
            stages[3].position.set(easeCu * 4.8, -easeCu * 2.5, easeCu * 1.2);
            stages[3].rotation.set(easeCu * 0.35, easeCu * 0.55, -easeCu * 1.35);
          }
          if (stages[2]) {
            stages[2].position.set(easeCu * 2.8, -easeCu * 2.1, -easeCu * 0.8);
            stages[2].rotation.set(-easeCu * 0.22, 0, -easeCu * 0.95);
          }
          if (stages[1]) {
            stages[1].position.set(easeCu * 1.3, -easeCu * 1.55, 0);
            stages[1].rotation.set(easeCu * 0.24, 0, -easeCu * 1.12);
          }
          if (stages[0]) {
            stages[0].position.set(easeCu * 0.4, -easeCu * 0.65, 0);
            stages[0].rotation.set(0, 0, -easeCu * 0.28);
          }
        }
      }

      // 반석 위의 집: 전혀 흔들리지 않고 황금 보호 광채로 굳건히 버팀!
      if (bs.rockAuraRing && bs.rockAuraRing.material) {
        const auraPulse = 1.0 + Math.sin(tSec * 6.0) * 0.05;
        bs.rockAuraRing.scale.set(auraPulse, auraPulse, 1);
        bs.rockAuraRing.material.opacity = bs.stormTimer >= 1.2 && bs.stormTimer <= 5.4 ? 0.55 : 0.15;
      }

      if (bs.stormTimer >= 4.6 && !bs.stormFinishChimePlayed) {
        bs.stormFinishChimePlayed = true;
        spawnMiracleBuilderStageLightEffect(bs, bs.rx, bs.ry, bs.rz, 3, true);
        showToast('✨ 반석 위에 세운 집은 거센 바다 바람에도 조금도 흔들리지 않았어요!');
      }

      // 카메라 연출: 0~4.6초 남서 해변 상공에서 갈릴리 바다(좌)·모래집(앞)·반석집(언덕) 3요소 비가림 풀샷 → 4.6~6.8초 반석 집 햇살 클로즈업
      if (bs.stormTimer < 4.6) {
        const shakeAmt = windIntensity * 0.14;
        const sxOff = Math.sin(tSec * 32) * shakeAmt;
        const syOff = Math.cos(tSec * 27) * (shakeAmt * 0.7);
        const aspect = Math.max(0.45, Math.min(2.2, (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720)));
        const isPortrait = aspect < 1.0;
        const camX = (isPortrait ? -108.5 : -104.0) + sxOff;
        const camY = bs.ry + (isPortrait ? 9.2 : 7.6) + syOff;
        const camZ = isPortrait ? 26.5 : 19.5;
        camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 5.2));
        camera.lookAt(isPortrait ? -91.2 : -91.5, bs.ry - 0.5, -7.5);
      } else {
        camera.position.lerp(new THREE.Vector3(bs.rx - 10.4, bs.ry + 5.0, bs.rz + 6.4), Math.min(1, dt * 3.8));
        camera.lookAt(bs.rx, bs.ry + 2.4, bs.rz);
      }

      syncMiracleBuilderUI(fe);
      syncMiracleMissionStatusPanel();

      if (uStorm >= 1.0) {
        if (bs._dayOnlyStormSaved) {
          if (typeof scene !== 'undefined' && scene) {
            if (bs._dayOnlyStormSaved.bg && scene.background && scene.background.copy) scene.background.copy(bs._dayOnlyStormSaved.bg);
            if (bs._dayOnlyStormSaved.fog && scene.fog && scene.fog.color && scene.fog.color.copy) scene.fog.color.copy(bs._dayOnlyStormSaved.fog);
          }
          if (typeof dirLight !== 'undefined' && dirLight && Number.isFinite(bs._dayOnlyStormSaved.dirInt)) dirLight.intensity = bs._dayOnlyStormSaved.dirInt;
          if (typeof ambLight !== 'undefined' && ambLight && Number.isFinite(bs._dayOnlyStormSaved.ambInt)) ambLight.intensity = bs._dayOnlyStormSaved.ambInt;
          bs._dayOnlyStormSaved = null;
        }
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        finishMiracleFieldEvent(evSpot);
        return;
      }
    }
    return;
  }

  if (fe.type === 'palm_parade' && fe.palmState) {
    const ps = fe.palmState;
    updateMiracleP1TempParticles(ps.tempParticles, dt);

    if (ps.crowdCheerTimer > 0) ps.crowdCheerTimer = Math.max(0, ps.crowdCheerTimer - dt);
    if (ps.playerWaveTimer > 0) ps.playerWaveTimer = Math.max(0, ps.playerWaveTimer - dt);
    if (ps.judgeTimer > 0) ps.judgeTimer = Math.max(0, ps.judgeTimer - dt);

    ps.crowd.forEach(c => {
      const jumpOff = ps.crowdCheerTimer > 0 ? Math.abs(Math.sin(tSec * 12 + c.phase)) * 0.36 : 0;
      c.mesh.position.y = c.baseY + jumpOff;
      if (c.mesh.userData && c.mesh.userData.rArm) {
        c.mesh.userData.rArm.rotation.x = -1.6 + Math.sin(tSec * (ps.crowdCheerTimer > 0 ? 14 : 6) + c.phase) * 0.55;
      }
    });

    if (typeof playerGroup !== 'undefined' && playerGroup) {
      const pYaw = setFlatYawToward(playerGroup, 0, ps.donkeyZ);
      if (typeof playerFacing !== 'undefined') playerFacing = pYaw;
    }
    if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.rArm) {
      playerLimbs.rArm.rotation.x = ps.playerWaveTimer > 0
        ? (-1.85 + Math.sin(tSec * 22) * 0.65)
        : (-1.35 + Math.sin(tSec * 5) * 0.25);
    }

    let actualMoveSpeed = 0;
    if (ps.phase === 'parade') {
      const remain = Math.max(0, ps.targetDonkeyZ - ps.donkeyZ);
      if (remain > 0.015) {
        let desiredSpeed = ps.baseWalkSpeed;
        if (remain > ps.stepZ * 1.1) desiredSpeed = ps.baseWalkSpeed * 1.45;
        else if (remain < 0.32) desiredSpeed = Math.max(0.7, ps.baseWalkSpeed * (remain / 0.32));
        const step = Math.min(remain, desiredSpeed * dt);
        ps.donkeyZ += step;
        actualMoveSpeed = step / Math.max(dt, 0.001);
      }

      ps.spawnTimer -= dt;
      if (ps.spawnTimer <= 0) {
        ps.spawnTimer = ps.spawnInterval;
        ps.notes.push({ pos: 100, done: false, missed: false });
      }
      for (let i = ps.notes.length - 1; i >= 0; i--) {
        const n = ps.notes[i];
        if (n.done) { ps.notes.splice(i, 1); continue; }
        n.pos -= ps.noteSpeed * dt;
        if (!n.missed && n.pos < (ps.hitCenter - ps.hitHalfW - 3.5)) {
          n.missed = true;
          ps.combo = 0;
          if (remain <= 0.05 && (ps.judgeTimer || 0) <= 0) {
            ps.feedbackText = '🌿 다음 잎사귀가 황금 원에 올 때 맞춰 눌러 예수님의 길을 열어드려요!';
          }
        }
        if (n.pos < -8) {
          ps.notes.splice(i, 1);
        }
      }
    } else if (ps.phase === 'finale') {
      ps.finaleTimer += dt;
      ps.crowdCheerTimer = 0.5;
      const prevZ = ps.donkeyZ;
      ps.donkeyZ = Math.min(ps.finaleEndZ, ps.donkeyZ + dt * 2.9);
      actualMoveSpeed = (ps.donkeyZ - prevZ) / Math.max(dt, 0.001);
    }

    ps.currentMoveSpeed = THREE.MathUtils.lerp(ps.currentMoveSpeed || 0, actualMoveSpeed, Math.min(1, dt * 10));
    const moveRatio = THREE.MathUtils.clamp(ps.currentMoveSpeed / Math.max(0.6, ps.baseWalkSpeed || 2.0), 0, 1);
    ps.walkPhase = (ps.walkPhase || 0) + ps.currentMoveSpeed * dt * 3.2;

    const dy = getMiracleOpenWorldGroundHeight(0, ps.donkeyZ);
    const bounceY = Math.abs(Math.sin(ps.walkPhase)) * 0.065 * moveRatio;
    ps.paradeGrp.position.set(0, dy + bounceY, ps.donkeyZ);

    // 나귀 4다리 보행 및 고개 움직임 동기화
    const du = ps.donkey && ps.donkey.userData;
    if (du) {
      const legSwing = Math.sin(ps.walkPhase) * 0.44 * moveRatio;
      const legDamp = Math.min(1, dt * 12);
      if (du.flLeg) du.flLeg.rotation.x = THREE.MathUtils.lerp(du.flLeg.rotation.x,  legSwing, legDamp);
      if (du.brLeg) du.brLeg.rotation.x = THREE.MathUtils.lerp(du.brLeg.rotation.x,  legSwing, legDamp);
      if (du.frLeg) du.frLeg.rotation.x = THREE.MathUtils.lerp(du.frLeg.rotation.x, -legSwing, legDamp);
      if (du.blLeg) du.blLeg.rotation.x = THREE.MathUtils.lerp(du.blLeg.rotation.x, -legSwing, legDamp);
      if (du.headGroup) {
        const idleNod = (1 - moveRatio) * Math.sin(tSec * 2.4) * 0.06;
        const walkBob = moveRatio * Math.sin(ps.walkPhase * 2) * 0.07;
        du.headGroup.rotation.x = THREE.MathUtils.lerp(du.headGroup.rotation.x, idleNod + walkBob, Math.min(1, dt * 8));
      }
    }

    // 나귀 위 예수님 상체/팔/머리/착석 자세 리듬
    const ju = ps.jesus && ps.jesus.userData;
    if (ju) {
      const sway = Math.sin(ps.walkPhase) * 0.02 * moveRatio;
      if (ju.lLeg) ju.lLeg.rotation.set(-0.95 + sway, -0.48, -0.18);
      if (ju.rLeg) ju.rLeg.rotation.set(-0.95 - sway,  0.48,  0.18);
      if (ju.torsoPivot) {
        ju.torsoPivot.rotation.x = 0.05 + Math.sin(ps.walkPhase * 2) * 0.025 * moveRatio;
      }
      if (ju.rArm) {
        ju.rArm.rotation.x = -0.72 + Math.sin(ps.walkPhase) * 0.04 * moveRatio;
      }
      if (ju.lArm) {
        const cheerLift = ps.crowdCheerTimer > 0 ? 0.38 : 0;
        const waveRate = ps.crowdCheerTimer > 0 ? 8.5 : 3.2;
        ju.lArm.rotation.x = -1.18 - cheerLift + Math.sin(tSec * waveRate) * (0.14 + cheerLift * 0.35);
        ju.lArm.rotation.z = -0.22 - Math.cos(tSec * waveRate) * 0.08;
        if (ju.lElbow) ju.lElbow.rotation.x = -0.52 + Math.sin(tSec * waveRate) * 0.14;
      }
      if (ju.head) {
        ju.head.rotation.y = -0.18 + Math.sin(tSec * 1.1) * 0.12;
        ju.head.rotation.x = 0.04 + (ps.crowdCheerTimer > 0 ? -0.06 : 0);
      }
    }

    // 고삐 메쉬를 나귀 굴레와 예수님 왼손(rGrip) 사이로 정확히 연결
    if (ps.reinL && ps.reinR && ps.bridleAnchorL && ps.bridleAnchorR && ju && ju.rGrip) {
      ps.paradeGrp.updateMatrixWorld(true);
      const pHand = new THREE.Vector3();
      const pBL = new THREE.Vector3();
      const pBR = new THREE.Vector3();
      ju.rGrip.getWorldPosition(pHand);
      ps.bridleAnchorL.getWorldPosition(pBL);
      ps.bridleAnchorR.getWorldPosition(pBR);
      ps.paradeGrp.worldToLocal(pHand);
      ps.paradeGrp.worldToLocal(pBL);
      ps.paradeGrp.worldToLocal(pBR);
      const upAxis = new THREE.Vector3(0, 1, 0);
      const dirTmp = new THREE.Vector3();
      [
        [ps.reinL, pBL],
        [ps.reinR, pBR]
      ].forEach(([reinMesh, targetPt]) => {
        dirTmp.subVectors(pHand, targetPt);
        const len = Math.max(0.05, dirTmp.length());
        reinMesh.position.copy(targetPt).addScaledVector(dirTmp, 0.5);
        reinMesh.scale.set(1, len, 1);
        reinMesh.quaternion.setFromUnitVectors(upAxis, dirTmp.normalize());
      });
    }

    if (ps.phase === 'parade') {
      camera.position.lerp(new THREE.Vector3(-5.2, dy + 3.1, ps.donkeyZ + 4.9), Math.min(1, dt * 4.5));
      camera.lookAt(0, dy + 1.25, ps.donkeyZ + 0.6);
      syncMiraclePalmUI(fe);
    } else if (ps.phase === 'finale') {
      camera.position.lerp(new THREE.Vector3(-5.5, dy + 3.3, ps.donkeyZ + 5.2), Math.min(1, dt * 4.0));
      camera.lookAt(0, dy + 1.35, ps.donkeyZ + 1.2);
      if ((ps.finaleTimer >= 2.4 && ps.donkeyZ >= ps.finaleEndZ - 0.12) || ps.finaleTimer >= 4.2) {
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        finishMiracleFieldEvent(evSpot);
        return;
      }
    }
    syncMiracleMissionStatusPanel();
    return;
  }

  if (fe.type === 'washfeet_service' && fe.washState) {
    const ws = fe.washState;
    updateMiracleP1TempParticles(ws.droplets, dt);

    const buildDiscipleWalkWaypoints = (bc, isWalkOut) => {
      const S_stand = new THREE.Vector3(bc.x - 0.64, bc.y, bc.z - 0.08);
      const P1 = new THREE.Vector3(bc.x - 0.64, bc.y, bc.z - 1.48);
      const P2 = new THREE.Vector3(bc.x + 1.15, bc.y, bc.z - 1.48);
      const P3 = new THREE.Vector3(bc.x + 2.45, bc.y, bc.z - 0.35);
      const P4 = new THREE.Vector3(bc.x + 3.60, bc.y, bc.z - 0.35);
      return isWalkOut ? [P1, P2, P3, P4] : [P3, P2, P1, S_stand];
    };

    const setDiscipleSeatedMode = (dMesh, isSeated) => {
      if (!dMesh) return;
      const du = dMesh.userData || {};
      const bodyRoot = du.bodyRoot || dMesh;
      const standingSkirt = du.skirtMesh || bodyRoot.getObjectByName('skirtMesh');
      const standingSash = du.sashMesh || bodyRoot.getObjectByName('pleatedSashMesh');

      if (!du._seatedRobeParts) {
        const robeCol = du.robeColor || '#e2ddd3';
        const shadeCol = du.robeShadeColor || '#cfc8bc';
        const sashCol = du.sashColor || '#7c5638';

        const pelvisGrp = new THREE.Group();
        const seatPelvis = createLowPolyMesh(new THREE.CylinderGeometry(0.245, 0.305, 0.28, 10), robeCol, 0, 0.85, 0.01, true);
        seatPelvis.scale.set(1.08, 1.0, 0.84);
        const lapDrape = createLowPolyMesh(new THREE.BoxGeometry(0.40, 0.14, 0.30), robeCol, 0, 0.76, 0.16, true);
        lapDrape.rotation.x = 0.14;
        const backDrape = createLowPolyMesh(new THREE.BoxGeometry(0.38, 0.14, 0.16), shadeCol, 0, 0.76, -0.15, true);
        backDrape.rotation.x = -0.15;
        const hipCapL = createLowPolyMesh(new THREE.DodecahedronGeometry(0.118, 0), robeCol, -0.15, 0.73, 0.02, true);
        const hipCapR = createLowPolyMesh(new THREE.DodecahedronGeometry(0.118, 0), robeCol,  0.15, 0.73, 0.02, true);
        pelvisGrp.add(seatPelvis, lapDrape, backDrape, hipCapL, hipCapR);
        bodyRoot.add(pelvisGrp);

        const torsoAttachD = (du.torsoPivot && du.torsoPivot.getObjectByName('torsoPivotContent')) || bodyRoot;
        const upperSashGrp = new THREE.Group();
        const shCapD = createLowPolyMesh(new THREE.DodecahedronGeometry(0.135, 0), sashCol, 0.20, 1.46, 0.0, false);
        shCapD.scale.set(1.05, 0.72, 1.15);
        const sashF = createLowPolyMesh(new THREE.BoxGeometry(0.155, 0.64, 0.042), sashCol, 0.0, 1.24, 0.165, false);
        sashF.rotation.z = -0.68;
        const sashB = createLowPolyMesh(new THREE.BoxGeometry(0.155, 0.64, 0.042), sashCol, 0.0, 1.24, -0.165, false);
        sashB.rotation.z = -0.68;
        upperSashGrp.add(shCapD, sashF, sashB);
        torsoAttachD.add(upperSashGrp);

        let lThighRobe = null, rThighRobe = null, lKneeRobeGrp = null, rKneeRobeGrp = null;
        if (du.lLeg) {
          lThighRobe = createLowPolyMesh(new THREE.CylinderGeometry(0.118, 0.106, 0.35, 9), robeCol, 0, -0.17, 0, true);
          du.lLeg.add(lThighRobe);
        }
        if (du.rLeg) {
          rThighRobe = createLowPolyMesh(new THREE.CylinderGeometry(0.118, 0.106, 0.35, 9), robeCol, 0, -0.17, 0, true);
          du.rLeg.add(rThighRobe);
        }
        if (du.lKnee) {
          lKneeRobeGrp = new THREE.Group();
          lKneeRobeGrp.add(
            createLowPolyMesh(new THREE.DodecahedronGeometry(0.106, 0), robeCol, 0, 0, 0.008, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.104, 0.120, 0.17, 9), robeCol, 0, -0.075, 0.004, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.118, 0.124, 0.032, 9), shadeCol, 0, -0.155, 0.004, false)
          );
          du.lKnee.add(lKneeRobeGrp);
        }
        if (du.rKnee) {
          rKneeRobeGrp = new THREE.Group();
          rKneeRobeGrp.add(
            createLowPolyMesh(new THREE.DodecahedronGeometry(0.106, 0), robeCol, 0, 0, 0.008, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.104, 0.120, 0.17, 9), robeCol, 0, -0.075, 0.004, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.118, 0.124, 0.032, 9), shadeCol, 0, -0.155, 0.004, false)
          );
          du.rKnee.add(rKneeRobeGrp);
        }

        du._seatedRobeParts = { pelvisGrp, upperSashGrp, lThighRobe, rThighRobe, lKneeRobeGrp, rKneeRobeGrp };
      }

      if (standingSkirt) standingSkirt.visible = !isSeated;
      if (standingSash) standingSash.visible = !isSeated;
      const sr = du._seatedRobeParts;
      if (sr.pelvisGrp) sr.pelvisGrp.visible = Boolean(isSeated);
      if (sr.upperSashGrp) sr.upperSashGrp.visible = Boolean(isSeated);
      if (sr.lThighRobe) sr.lThighRobe.visible = Boolean(isSeated);
      if (sr.rThighRobe) sr.rThighRobe.visible = Boolean(isSeated);
      if (sr.lKneeRobeGrp) sr.lKneeRobeGrp.visible = Boolean(isSeated);
      if (sr.rKneeRobeGrp) sr.rKneeRobeGrp.visible = Boolean(isSeated);
      [du.lLeg, du.rLeg].forEach(leg => {
        if (!leg) return;
        const sg = leg.getObjectByName('sandalGroup');
        const bt = leg.getObjectByName('bareToesGroup');
        if (sg) sg.visible = !isSeated;
        if (bt) bt.visible = Boolean(isSeated);
      });
      if (ws.offSandalsGrp) ws.offSandalsGrp.visible = Boolean(isSeated);
    };

    const syncSeatedDiscipleFeetPos = (dMesh) => {
      if (!dMesh) return;
      dMesh.updateMatrixWorld(true);
      const du = dMesh.userData || {};
      const bc = ws.roomCenter;
      const pL = new THREE.Vector3(bc.x - 0.24, bc.y + 0.29, bc.z - 0.21);
      const pR = new THREE.Vector3(bc.x - 0.24, bc.y + 0.29, bc.z + 0.05);
      if (du.lAnkle) {
        du.lAnkle.getWorldPosition(pL);
        pL.x += 0.11;
        pL.y += 0.03;
      }
      if (du.rAnkle) {
        du.rAnkle.getWorldPosition(pR);
        pR.x += 0.11;
        pR.y += 0.03;
      }
      ws.footPosL = pL;
      ws.footPosR = pR;
      ws.feetPos = new THREE.Vector3((pL.x + pR.x) * 0.5, (pL.y + pR.y) * 0.5, (pL.z + pR.z) * 0.5);
      if (ws.dustL) ws.dustL.position.copy(pL);
      if (ws.dustR) ws.dustR.position.copy(pR);
    };

    const applySeatedDisciplePose = (dMesh, bc) => {
      if (!dMesh) return;
      setDiscipleSeatedMode(dMesh, true);
      dMesh.position.set(bc.x - 0.90, bc.y - 0.19, bc.z - 0.08);
      dMesh.rotation.set(0, Math.PI * 0.5, 0);
      const du = dMesh.userData || {};
      if (du.bodyRoot) {
        du.bodyRoot.position.y = 0;
        du.bodyRoot.rotation.set(0, 0, 0);
      }
      if (du.torsoPivot) {
        du.torsoPivot.position.y = 0.96;
        du.torsoPivot.rotation.set(0.06, 0, 0);
      }
      if (du.lLeg) du.lLeg.rotation.set(-1.32, 0, 0);
      if (du.rLeg) du.rLeg.rotation.set(-1.32, 0, 0);
      if (du.lKnee) du.lKnee.rotation.x = 0.52;
      if (du.rKnee) du.rKnee.rotation.x = 0.52;
      if (du.lAnkle) du.lAnkle.rotation.x = 0.15;
      if (du.rAnkle) du.rAnkle.rotation.x = 0.15;
      if (du.lArm) du.lArm.rotation.set(-0.35, 0, 0.08);
      if (du.rArm) du.rArm.rotation.set(-0.35, 0, -0.08);
      if (du.lElbow) du.lElbow.rotation.x = -0.45;
      if (du.rElbow) du.rElbow.rotation.x = -0.45;
      if (du.head) du.head.rotation.set(0.14, 0, 0);
      syncSeatedDiscipleFeetPos(dMesh);
    };

    const stepDiscipleAlongPath = (dMesh, path, speed = 2.35) => {
      if (!dMesh || !Array.isArray(path) || ws.walkSegIdx >= path.length) return true;
      const targetPt = path[ws.walkSegIdx];
      const dx = targetPt.x - dMesh.position.x;
      const dz = targetPt.z - dMesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.08) {
        dMesh.position.x = targetPt.x;
        dMesh.position.z = targetPt.z;
        ws.walkSegIdx++;
        return ws.walkSegIdx >= path.length;
      }
      const step = Math.min(dist, speed * dt);
      dMesh.position.x += (dx / dist) * step;
      dMesh.position.z += (dz / dist) * step;
      dMesh.position.y = targetPt.y;
      const desiredYaw = Math.atan2(dx, dz);
      let diff = desiredYaw - dMesh.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      dMesh.rotation.y += diff * Math.min(1, dt * 10);
      if (typeof window.updateDiscipleSmoothPose === 'function') {
        window.updateDiscipleSmoothPose(dMesh, dt, now, 'walk', { speed: 1.05 });
      }
      return false;
    };

    const spawnDiscipleForWash = (startSeated = true) => {
      if (ws.discMesh) worldGroup.remove(ws.discMesh);
      if (ws.dustL) worldGroup.remove(ws.dustL);
      if (ws.dustR) worldGroup.remove(ws.dustR);
      const bc = ws.roomCenter;
      if (!ws.stoolMesh) {
        const stool = createLowPolyMesh(new THREE.BoxGeometry(0.42, 0.50, 0.72), '#78350f', bc.x - 1.06, bc.y + 0.25, bc.z - 0.08, true);
        worldGroup.add(stool);
        miracleWorldMissionObjects.push({ mesh: stool });
        ws.stoolMesh = stool;
      }
      if (!ws.offSandalsGrp) {
        const offGrp = new THREE.Group();
        [-0.085, 0.085].forEach(ox => {
          const sSole = createLowPolyMesh(new THREE.BoxGeometry(0.10, 0.025, 0.24), '#452a19', ox, 0.015, 0, false);
          const sStrap1 = createLowPolyMesh(new THREE.BoxGeometry(0.105, 0.032, 0.055), '#664026', ox, 0.036, 0.045, false);
          const sStrap2 = createLowPolyMesh(new THREE.BoxGeometry(0.105, 0.032, 0.045), '#664026', ox, 0.034, -0.035, false);
          offGrp.add(sSole, sStrap1, sStrap2);
        });
        offGrp.position.set(bc.x - 1.00, bc.y + 0.04, bc.z + 0.44);
        offGrp.rotation.y = Math.PI * 0.5 + 0.12;
        worldGroup.add(offGrp);
        miracleWorldMissionObjects.push({ mesh: offGrp });
        ws.offSandalsGrp = offGrp;
      }
      ws.offSandalsGrp.visible = Boolean(startSeated);

      const preset = (ws.disciplePresets && ws.disciplePresets[ws.discipleIdx]) || 'disciple';
      const dMesh = createLowPolyPersonMesh(preset, ws.discipleIdx + 2);
      const fx = bc.x - 0.24;
      const fy = bc.y + 0.29;
      const fz = bc.z - 0.08;
      const dustL = createLowPolyMesh(new THREE.DodecahedronGeometry(0.080, 0), '#78350f', fx, fy, fz - 0.13, false);
      const dustR = createLowPolyMesh(new THREE.DodecahedronGeometry(0.080, 0), '#78350f', fx, fy, fz + 0.13, false);
      dustL.visible = Boolean(startSeated);
      dustR.visible = Boolean(startSeated);

      ws.sittingDown = false;
      ws.sitTimer = 0;

      worldGroup.add(dMesh, dustL, dustR);
      miracleWorldMissionObjects.push({ mesh: dMesh }, { mesh: dustL }, { mesh: dustR });
      ws.discMesh = dMesh;
      ws.dustL = dustL;
      ws.dustR = dustR;
      ws.feetPos = new THREE.Vector3(fx, fy, fz);

      if (startSeated) {
        applySeatedDisciplePose(dMesh, bc);
        ws.walkPath = null;
        ws.walkSegIdx = 0;
      } else {
        setDiscipleSeatedMode(dMesh, false);
        dMesh.position.set(bc.x + 3.60, bc.y, bc.z - 0.35);
        dMesh.rotation.set(0, -Math.PI * 0.5, 0);
        ws.walkPath = buildDiscipleWalkWaypoints(bc, false);
        ws.walkSegIdx = 0;
      }
      ws.cleanPct = 0;
      ws.pouring = false;
      ws.pourTimer = 0;
      ws._lastPourDropAt = 0;
      ws.scrubPhase = 0;
    };

    if (ws.phase === 'grab_towel') {
      const tObj = ws.towelObj;
      tObj.mesh.rotation.y += dt * 1.8;
      const td = Math.hypot(playerPos.x - tObj.pos.x, playerPos.z - tObj.pos.z);
      updateWorldLabelPos(tObj.label, tObj.pos, td < MIRACLE_TAG_DIST_ITEM);
      if (td < 2.55) {
        tObj.mesh.visible = false;
        tObj.label.style.opacity = '0';
        ws.phase = 'go_upper_room';
        ws.roomRingObj.mesh.visible = true;
        window.__ep4PlayerTwoHandCarry = true;
        if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup && typeof createFoldedTowelMesh === 'function') {
          while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
          const carryT = createFoldedTowelMesh(0.52);
          carryT.position.set(0, -0.14, 0.74);
          carriedBlockGroup.add(carryT);
        }
        playSfx('rescue');
        showToast('🧺 수건을 두 손으로 소중히 들었어요! 계단을 올라 2층 다락방으로 가세요!');
        syncMiracleMissionStatusPanel();
      }
    } else if (ws.phase === 'go_upper_room') {
      const rz = ws.roomRingObj;
      const td = Math.hypot(playerPos.x - rz.pos.x, playerPos.z - rz.pos.z);
      const dy = Math.abs(playerPos.y - rz.goalY);
      updateWorldLabelPos(rz.label, rz.pos, td < MIRACLE_TAG_DIST_SPOT);
      if (td < 3.0 && dy < 1.8) {
        rz.mesh.visible = false;
        rz.label.style.opacity = '0';
        window.__ep4PlayerTwoHandCarry = false;
        if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
          while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
        }
        fe.cutsceneActive = true;
        fe.cutsceneCameraActive = true;
        fe._p1CamUsed = true;
        hideOpenWorldHudForMinigame(fe);

        const bc = ws.roomCenter;
        playerPos.set(bc.x + 0.50, bc.y, bc.z - 0.08);
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(playerPos);
          const yaw = setFlatYawToward(playerGroup, bc.x - 0.90, bc.z - 0.08);
          if (typeof playerFacing !== 'undefined') playerFacing = yaw;
        }
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          const torsoAttach = (playerLimbs.torsoPivot && playerLimbs.torsoPivot.getObjectByName('torsoPivotContent')) || playerLimbs.stanceRoot || playerGroup;
          if (torsoAttach && typeof window.createWaistLinenTowelMesh === 'function') {
            ws.waistTowelObj = window.createWaistLinenTowelMesh();
            torsoAttach.add(ws.waistTowelObj.group);
          }
          const rAnchor = playerLimbs.rGrip || playerLimbs.rWrist || playerLimbs.rArm;
          if (rAnchor && typeof window.createFirstCenturyClayPitcherProp === 'function') {
            ws.pitcherProp = window.createFirstCenturyClayPitcherProp(1.05);
            ws.pitcherProp.group.position.set(0, -0.02, 0.06);
            ws.pitcherProp.group.rotation.set(1.22, 0, 0);
            rAnchor.add(ws.pitcherProp.group);
          }
        }
        if (typeof window.createLongWipingTowelMesh === 'function') {
          ws.wipeTowelObj = window.createLongWipingTowelMesh();
          ws.wipeTowelObj.group.position.set(0, 0, 0);
          ws.wipeTowelObj.group.rotation.set(0, 0, 0);
          ws.wipeTowelObj.group.visible = false;
          worldGroup.add(ws.wipeTowelObj.group);
          miracleWorldMissionObjects.push({ mesh: ws.wipeTowelObj.group });
        }

        ws.kneelBlend = 1;
        spawnDiscipleForWash(true);
        ws.phase = 'pour_water';
        playSfx('switch');
        syncMiracleWashFeetUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else {
      const bc = ws.roomCenter;
      window.__ep4SkipArmAnimThisFrame = true;

      const guideBlockedNow = isWashFeetGuideBlocking();
      if (ws._lastGuideBlocked !== guideBlockedNow) {
        ws._lastGuideBlocked = guideBlockedNow;
        syncMiracleWashFeetUI(fe);
      }

      const wantKneel = (ws.phase === 'pour_water' || ws.phase === 'wipe_drag') ? 1 : 0;
      ws.kneelBlend = THREE.MathUtils.lerp(ws.kneelBlend || 0, wantKneel, Math.min(1, dt * 8.0));
      const kb = ws.kneelBlend;
      const kneelDrop = (ws.phase === 'wipe_drag') ? -0.36 : -0.22;
      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.stanceRoot) playerLimbs.stanceRoot.position.y = kneelDrop * kb;
        if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.x = -0.86 * kb;
        if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.x = -0.38 * kb;
        if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.x = 1.62 * kb;
        if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.x = 0.78 * kb;
      }

      const narrowFactor = Math.max(0, 1.15 - (camera.aspect || 1.6));
      let camTargetPos, camLookAt;
      if (ws.phase === 'wipe_drag') {
        camTargetPos = new THREE.Vector3(bc.x + 0.02 + narrowFactor * 0.22, bc.y + 1.24 + narrowFactor * 0.14, bc.z + 1.72 + narrowFactor * 0.36);
        camLookAt = new THREE.Vector3(bc.x - 0.12, bc.y + 0.50, bc.z - 0.08);
      } else if (ws.phase === 'disciple_walk_out' || ws.phase === 'disciple_walk_in') {
        camTargetPos = new THREE.Vector3(bc.x + 0.30 + narrowFactor * 0.30, bc.y + 1.85 + narrowFactor * 0.18, bc.z + 2.35 + narrowFactor * 0.35);
        camLookAt = new THREE.Vector3(bc.x + 0.18, bc.y + 0.95, bc.z - 0.15);
      } else {
        // pour_water & disciple_done: 두 사람 + 허리 수건 + 토기 물주전자가 한눈에 보이는 다락방 투샷 구도
        camTargetPos = new THREE.Vector3(bc.x + 0.04 + narrowFactor * 0.35, bc.y + 1.62 + narrowFactor * 0.18, bc.z + 2.24 + narrowFactor * 0.45);
        camLookAt = new THREE.Vector3(bc.x - 0.12, bc.y + 0.78, bc.z - 0.08);
      }
      camera.position.lerp(camTargetPos, Math.min(1, dt * 6.0));
      camera.lookAt(camLookAt);

      if (ws.phase === 'pour_water') {
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          const pYaw = setFlatYawToward(playerGroup, bc.x - 0.90, bc.z - 0.08);
          if (typeof playerFacing !== 'undefined') playerFacing = pYaw;
        }
        if (ws.waistTowelObj) {
          ws.waistTowelObj.group.visible = true;
          if (ws.waistTowelObj.tailGrp) ws.waistTowelObj.tailGrp.visible = true;
        }
        if (ws.wipeTowelObj) ws.wipeTowelObj.group.visible = false;
        if (ws.pitcherProp) ws.pitcherProp.group.visible = true;
        if (ws.discMesh) applySeatedDisciplePose(ws.discMesh, bc);

        if (!ws.pouring) {
          if (ws.pitcherProp) {
            ws.pitcherProp.setPouring(false, now);
            ws.pitcherProp.group.rotation.set(1.06, 0, 0);
          }
          if (typeof playerLimbs !== 'undefined' && playerLimbs) {
            if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.16, 0, 0);
            if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.62, 0, -0.10);
            if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = -0.44;
            if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.44, 0, 0.14);
            if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = -0.35;
          }
        } else {
          ws.pourTimer += dt;
          const totalDur = 1.35;
          const u = THREE.MathUtils.clamp(ws.pourTimer / totalDur, 0, 1);
          const tilt = (u < 0.20)
            ? (u / 0.20)
            : (u <= 0.84 ? 1.0 : Math.max(0, 1.0 - (u - 0.84) / 0.16));
          const isStreaming = (u >= 0.18 && u <= 0.86);
          const sweep = isStreaming ? Math.sin((u - 0.18) * Math.PI * 3.0) : 0;

          if (typeof playerLimbs !== 'undefined' && playerLimbs) {
            if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.22 + tilt * 0.08, sweep * 0.05, 0);
            if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.66 - tilt * 0.16, 0, -0.10 + sweep * 0.12);
            if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = -0.44;
            if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.74, 0, 0.20);
            if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = -0.48;
          }
          if (ws.pitcherProp) {
            ws.pitcherProp.group.rotation.set(1.06 + tilt * 0.88, 0, sweep * 0.08);
            if (isStreaming && ws.feetPos) {
              if (typeof playerGroup !== 'undefined' && playerGroup) {
                playerGroup.position.copy(playerPos);
                playerGroup.updateMatrixWorld(true);
              }
              const sweepU = 0.5 + 0.5 * sweep;
              const pourTarget = (ws.footPosL && ws.footPosR)
                ? new THREE.Vector3().lerpVectors(ws.footPosL, ws.footPosR, sweepU)
                : new THREE.Vector3(ws.feetPos.x, ws.feetPos.y, ws.feetPos.z + sweep * 0.11);
              if (typeof ws.pitcherProp.aimStreamToTarget === 'function') {
                ws.pitcherProp.aimStreamToTarget(pourTarget, now);
              } else {
                ws.pitcherProp.setPouring(true, now);
              }
              if (ws.pourTimer - (ws._lastPourDropAt || 0) >= 0.11) {
                ws._lastPourDropAt = ws.pourTimer;
                spawnMiracleP1BurstParticles(ws.droplets, pourTarget.x, pourTarget.y + 0.02, pourTarget.z, '#38bdf8', 3, 1.4);
              }
            } else {
              ws.pitcherProp.setPouring(false, now);
            }
          }
          const wetScale = 1.0 - u * 0.16;
          if (ws.dustL) ws.dustL.scale.setScalar(wetScale);
          if (ws.dustR) ws.dustR.scale.setScalar(wetScale);

          if (ws.pourTimer >= totalDur) {
            ws.pouring = false;
            if (ws.pitcherProp) {
              ws.pitcherProp.setPouring(false, now);
              ws.pitcherProp.group.visible = false;
            }
            ws.phase = 'wipe_drag';
            syncMiracleWashFeetUI(fe);
            syncMiracleMissionStatusPanel();
          }
        }
      } else if (ws.phase === 'wipe_drag') {
        if (ws.scrubAnimTimer > 0) ws.scrubAnimTimer = Math.max(0, ws.scrubAnimTimer - dt);
        if (ws.pitcherProp) ws.pitcherProp.group.visible = false;
        if (ws.waistTowelObj) {
          ws.waistTowelObj.group.visible = true;
          if (ws.waistTowelObj.tailGrp) ws.waistTowelObj.tailGrp.visible = false;
        }
        if (ws.wipeTowelObj) ws.wipeTowelObj.group.visible = true;
        if (ws.discMesh) applySeatedDisciplePose(ws.discMesh, bc);

        const activeAmp = ws.scrubAnimTimer > 0 ? 1.0 : 0.15;
        if (ws.scrubAnimTimer <= 0) ws.scrubPhase = (ws.scrubPhase || 0) + dt * 2.4;
        const sw = Math.sin(ws.scrubPhase || 0) * activeAmp;

        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.44, sw * 0.10, 0);
          if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.78 + sw * 0.16, 0, 0.14 + sw * 0.12);
          if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = -0.32 - sw * 0.14;
          if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.78 - sw * 0.16, 0, -0.14 + sw * 0.12);
          if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = -0.32 + sw * 0.14;
        }
        if (ws.wipeTowelObj && typeof ws.wipeTowelObj.updateClothFromHands === 'function' && typeof playerGroup !== 'undefined' && playerGroup && playerLimbs && ws.feetPos) {
          playerGroup.position.copy(playerPos);
          playerGroup.updateMatrixWorld(true);
          const lAnchor = playerLimbs.lGrip || playerLimbs.lWrist || playerLimbs.lArm;
          const rAnchor = playerLimbs.rGrip || playerLimbs.rWrist || playerLimbs.rArm;
          if (lAnchor && rAnchor) {
            const pL = new THREE.Vector3();
            const pR = new THREE.Vector3();
            lAnchor.getWorldPosition(pL);
            rAnchor.getWorldPosition(pR);
            const pMid = new THREE.Vector3(ws.feetPos.x + 0.02, ws.feetPos.y + 0.03, ws.feetPos.z + sw * 0.11);
            ws.wipeTowelObj.updateClothFromHands(pL, pR, pMid, ws.scrubPhase || 0, ws.scrubAnimTimer > 0);
          }
        }
      } else if (ws.phase === 'disciple_done') {
        ws.phaseTimer += dt;
        if (ws.wipeTowelObj) ws.wipeTowelObj.group.visible = false;
        if (ws.pitcherProp) ws.pitcherProp.group.visible = false;
        if (ws.waistTowelObj) {
          ws.waistTowelObj.group.visible = true;
          if (ws.waistTowelObj.tailGrp) ws.waistTowelObj.tailGrp.visible = true;
        }
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.05, 0, 0);
          if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.25, 0, 0.08);
          if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.25, 0, -0.08);
        }
        if (ws.discMesh) {
          const standT = THREE.MathUtils.clamp(ws.phaseTimer / 0.45, 0, 1);
          const smoothT = standT * standT * (3 - 2 * standT);
          ws.discMesh.position.set(
            THREE.MathUtils.lerp(bc.x - 0.90, bc.x - 0.64, smoothT),
            THREE.MathUtils.lerp(bc.y - 0.19, bc.y, smoothT),
            bc.z - 0.08
          );
          if (standT >= 0.35) {
            setDiscipleSeatedMode(ws.discMesh, false);
            if (typeof window.updateDiscipleSmoothPose === 'function') {
              window.updateDiscipleSmoothPose(ws.discMesh, dt, now, 'celebrate');
            }
          } else {
            const du = ws.discMesh.userData || {};
            if (du.lLeg) du.lLeg.rotation.x = THREE.MathUtils.lerp(-1.32, -0.35, smoothT);
            if (du.rLeg) du.rLeg.rotation.x = THREE.MathUtils.lerp(-1.32, -0.35, smoothT);
            if (du.lKnee) du.lKnee.rotation.x = THREE.MathUtils.lerp(0.52, 0.25, smoothT);
            if (du.rKnee) du.rKnee.rotation.x = THREE.MathUtils.lerp(0.52, 0.25, smoothT);
          }
        }
        if (ws.phaseTimer >= 1.0) {
          if (ws.discMesh) {
            setDiscipleSeatedMode(ws.discMesh, false);
            ws.discMesh.position.set(bc.x - 0.64, bc.y, bc.z - 0.08);
          }
          ws.walkPath = buildDiscipleWalkWaypoints(bc, true);
          ws.walkSegIdx = 0;
          ws.phase = 'disciple_walk_out';
          ws.phaseTimer = 0;
          syncMiracleWashFeetUI(fe);
          syncMiracleMissionStatusPanel();
        }
      } else if (ws.phase === 'disciple_walk_out') {
        ws.phaseTimer += dt;
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.02, 0, 0);
          if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.08, 0, 0.06);
          if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.08, 0, -0.06);
          if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = -0.10;
          if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = -0.10;
        }
        if (typeof playerGroup !== 'undefined' && playerGroup && ws.discMesh) {
          const pYaw = setFlatYawToward(playerGroup, ws.discMesh.position.x, ws.discMesh.position.z);
          if (typeof playerFacing !== 'undefined') playerFacing = pYaw;
        }
        const doneWalkOut = stepDiscipleAlongPath(ws.discMesh, ws.walkPath, 2.35) || (ws.phaseTimer >= 4.0);
        if (doneWalkOut) {
          if (ws.discMesh) worldGroup.remove(ws.discMesh);
          if (ws.dustL) worldGroup.remove(ws.dustL);
          if (ws.dustR) worldGroup.remove(ws.dustR);
          ws.discMesh = null;
          ws.discipleIdx++;
          if (ws.discipleIdx >= ws.disciples.length) {
            if (ws.waistTowelObj && ws.waistTowelObj.group && ws.waistTowelObj.group.parent) {
              ws.waistTowelObj.group.parent.remove(ws.waistTowelObj.group);
            }
            if (ws.pitcherProp && ws.pitcherProp.group && ws.pitcherProp.group.parent) {
              ws.pitcherProp.group.parent.remove(ws.pitcherProp.group);
            }
            if (ws.wipeTowelObj && ws.wipeTowelObj.group && ws.wipeTowelObj.group.parent) {
              ws.wipeTowelObj.group.parent.remove(ws.wipeTowelObj.group);
            }
            if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.stanceRoot) {
              playerLimbs.stanceRoot.position.y = 0;
            }
            playerPos.set(bc.x + 1.55, bc.y, bc.z + 0.2);
            if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
            fe.cutsceneActive = false;
            fe.cutsceneCameraActive = false;
            finishMiracleFieldEvent(evSpot);
            return;
          }
          spawnDiscipleForWash(false);
          ws.phase = 'disciple_walk_in';
          ws.phaseTimer = 0;
          syncMiracleWashFeetUI(fe);
          syncMiracleMissionStatusPanel();
        }
      } else if (ws.phase === 'disciple_walk_in') {
        ws.phaseTimer += dt;
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.02, 0, 0);
          if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.08, 0, 0.06);
          if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.08, 0, -0.06);
        }
        if (typeof playerGroup !== 'undefined' && playerGroup && ws.discMesh) {
          const pYaw = setFlatYawToward(playerGroup, ws.discMesh.position.x, ws.discMesh.position.z);
          if (typeof playerFacing !== 'undefined') playerFacing = pYaw;
        }
        if (!ws.sittingDown) {
          const arrivedStand = stepDiscipleAlongPath(ws.discMesh, ws.walkPath, 2.35) || (ws.phaseTimer >= 4.0);
          if (arrivedStand) {
            if (ws.discMesh) ws.discMesh.position.set(bc.x - 0.64, bc.y, bc.z - 0.08);
            ws.sittingDown = true;
            ws.sitTimer = 0;
          }
        } else {
          ws.sitTimer += dt;
          const sitT = THREE.MathUtils.clamp(ws.sitTimer / 0.42, 0, 1);
          const smoothT = sitT * sitT * (3 - 2 * sitT);
          if (ws.discMesh) {
            let yawDiff = (Math.PI * 0.5) - ws.discMesh.rotation.y;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            ws.discMesh.rotation.y += yawDiff * Math.min(1, dt * 12);
            ws.discMesh.position.set(
              THREE.MathUtils.lerp(bc.x - 0.64, bc.x - 0.90, smoothT),
              THREE.MathUtils.lerp(bc.y, bc.y - 0.19, smoothT),
              bc.z - 0.08
            );
            setDiscipleSeatedMode(ws.discMesh, sitT >= 0.55);
            const du = ws.discMesh.userData || {};
            if (du.lLeg) du.lLeg.rotation.x = THREE.MathUtils.lerp(-0.20, -1.32, smoothT);
            if (du.rLeg) du.rLeg.rotation.x = THREE.MathUtils.lerp(-0.20, -1.32, smoothT);
            if (du.lKnee) du.lKnee.rotation.x = THREE.MathUtils.lerp(0.10, 0.52, smoothT);
            if (du.rKnee) du.rKnee.rotation.x = THREE.MathUtils.lerp(0.10, 0.52, smoothT);
            if (du.torsoPivot) du.torsoPivot.rotation.set(0.06 * smoothT, 0, 0);
          }
          if (ws.sitTimer >= 0.42) {
            ws.sittingDown = false;
            applySeatedDisciplePose(ws.discMesh, bc);
            if (ws.dustL) { ws.dustL.visible = true; ws.dustL.scale.setScalar(1.0); }
            if (ws.dustR) { ws.dustR.visible = true; ws.dustR.scale.setScalar(1.0); }
            if (typeof playerGroup !== 'undefined' && playerGroup) {
              const pYaw = setFlatYawToward(playerGroup, bc.x - 0.90, bc.z - 0.08);
              if (typeof playerFacing !== 'undefined') playerFacing = pYaw;
            }
            ws.phase = 'pour_water';
            ws.phaseTimer = 0;
            playSfx('switch');
            syncMiracleWashFeetUI(fe);
            syncMiracleMissionStatusPanel();
          }
        }
      }
    }
    return;
  }

  if (fe.type === 'samaritan_care' && fe.samaritanState) {
    const ss = fe.samaritanState;
    const tu = (ss.travelerMesh && ss.travelerMesh.userData) ? ss.travelerMesh.userData : {};
    updateMiracleP1TempParticles(ss.tempParticles, dt);

    if (ss.phase === 'find_traveler') {
      // 길가에 쓰러져 누워 가쁘게 숨 쉬며 고개를 미세하게 흔드는 환자 연출
      const breath = Math.sin(now * 0.0028);
      if (tu.head) tu.head.rotation.set(0.14 + breath * 0.04, 0.18 + Math.sin(now * 0.0014) * 0.10, 0);
      if (tu.torsoPivot) tu.torsoPivot.rotation.set(breath * 0.035, 0, 0);
      const td = Math.hypot(playerPos.x - ss.travelerPos.x, playerPos.z - ss.travelerPos.z);
      updateWorldLabelPos(ss.travelerLbl, ss.travelerPos, td < MIRACLE_TAG_DIST_NPC);
      if (td < 3.0) {
        ss.phase = 'treat_puzzle';
        fe.cutsceneActive = true;
        fe.cutsceneCameraActive = true;
        fe._p1CamUsed = true;
        hideOpenWorldHudForMinigame(fe);
        if (ss.travelerLbl) ss.travelerLbl.style.opacity = '0';

        const tp = ss.travelerPos;
        const yaw = ss.travelerGrp.rotation.y || 0;
        const rX = Math.cos(yaw), rZ = -Math.sin(yaw);
        const fX = Math.sin(yaw), fZ = Math.cos(yaw);
        const ks = ss.kneelSide || -1;
        const kx = tp.x + rX * (ks * 0.96) - fX * 0.28;
        const kz = tp.z + rZ * (ks * 0.96) - fZ * 0.28;
        const ky = getMiracleOpenWorldGroundHeight(kx, kz);
        ss.kneelPos = new THREE.Vector3(kx, ky, kz);
        const lookTx = tp.x - fX * 0.34, lookTz = tp.z - fZ * 0.34;
        ss.kneelYaw = Math.atan2(lookTx - kx, lookTz - kz);

        // 하단 선택 UI 위쪽 중앙에 무릎 꿇은 플레이어와 누운 환자가 함께 담기는 투샷 카메라 계산
        const isPort = (camera.aspect && camera.aspect < 1.0);
        const cMult = isPort ? 1.24 : 1.0;
        const cx = tp.x - rX * (ks * 0.55 * cMult) + fX * (2.65 * cMult);
        const cz = tp.z - rZ * (ks * 0.55 * cMult) + fZ * (2.65 * cMult);
        const cy = Math.max(tp.y, ky) + (isPort ? 2.15 : 1.82);
        ss.camPos = new THREE.Vector3(cx, cy, cz);
        ss.camLook = new THREE.Vector3(tp.x + rX * (ks * 0.28) - fX * 0.28, tp.y + 0.18, tp.z + rZ * (ks * 0.28) - fZ * 0.28);

        playerPos.copy(ss.kneelPos);
        playerFacing = ss.kneelYaw;
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(ss.kneelPos);
          playerGroup.rotation.set(0, ss.kneelYaw, 0);
        }
        detachSamaritanTreatmentProps(ss);
        ss.treatProps = createSamaritanTreatmentProps();

        playSfx('switch');
        syncMiracleSamaritanUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (ss.phase === 'treat_puzzle') {
      window.__ep4SkipArmAnimThisFrame = true;
      const tp = ss.travelerPos;
      if (ss.kneelPos) {
        playerPos.copy(ss.kneelPos);
        playerFacing = ss.kneelYaw;
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.rotation.set(0, ss.kneelYaw, 0);
        }
      }
      // 플레이어 한쪽 무릎 꿇기 자세 (stanceRoot 하강으로 지면 밀착)
      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.stanceRoot) playerLimbs.stanceRoot.position.y = -0.34;
        if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.set(-1.18, 0, 0);
        if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.set(1.48, 0, 0);
        if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.set(0.42, 0, 0);
        if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.set(1.42, 0, 0);
      }

      if (ss.camPos && ss.camLook) {
        camera.position.lerp(ss.camPos, Math.min(1, dt * 5.2));
        camera.lookAt(ss.camLook);
      }

      const props = ss.treatProps;
      if (props) {
        if (props.wineJarGrp) props.wineJarGrp.visible = false;
        if (props.wipeClothGrp) props.wipeClothGrp.visible = false;
        if (props.oilFlaskGrp) props.oilFlaskGrp.visible = false;
        if (props.bandageRollGrp) props.bandageRollGrp.visible = false;
      }

      if (ss.animLock) {
        ss.animTimer += dt;
        const dur = ss.animDuration || 1.35;
        const u = THREE.MathUtils.clamp(ss.animTimer / dur, 0, 1);

        if (ss.animKind === 'clean') {
          if (props) {
            if (props.wineJarGrp) props.wineJarGrp.visible = true;
            if (props.wipeClothGrp) props.wipeClothGrp.visible = true;
          }
          if (typeof playerLimbs !== 'undefined' && playerLimbs) {
            if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.32, Math.sin(u * Math.PI * 6) * 0.05, 0);
            if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-1.05, 0, 0.25);
            if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.set(-0.52, 0, -0.35);
            if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-1.02 + Math.sin(u * Math.PI * 6) * 0.14, 0, -0.22 + Math.cos(u * Math.PI * 6) * 0.22);
            if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(-0.45, 0, 0);
          }
          // 얼룩·먼지 표시 서서히 닦아내기
          if (Array.isArray(ss.woundMarks)) {
            const ms = Math.max(0.01, 1 - u * 1.15);
            ss.woundMarks.forEach(m => {
              if (!m) return;
              if (!m.userData._baseScale) m.userData._baseScale = m.scale.clone();
              if (u >= 0.85) m.visible = false;
              else m.scale.copy(m.userData._baseScale).multiplyScalar(ms);
            });
          }
          if (ss.animTimer - (ss._lastTreatParticleAt || 0) >= 0.16) {
            ss._lastTreatParticleAt = ss.animTimer;
            spawnMiracleP1BurstParticles(ss.tempParticles, tp.x, tp.y + 0.34, tp.z, '#fda4af', 2, 1.0);
          }
        } else if (ss.animKind === 'oil') {
          if (props && props.oilFlaskGrp) props.oilFlaskGrp.visible = true;
          const pourPhase = u < 0.35;
          if (typeof playerLimbs !== 'undefined' && playerLimbs) {
            if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.30, 0, 0);
            if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.78, 0, 0.18);
            if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.set(-0.50, 0, 0);
            if (pourPhase) {
              const pU = u / 0.35;
              if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-1.12, 0, -0.16);
              if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(-0.52, 0, pU * 0.45);
            } else {
              const rubU = (u - 0.35) / 0.65;
              if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-1.05 + Math.sin(rubU * Math.PI * 5) * 0.12, 0, -0.18 + Math.cos(rubU * Math.PI * 5) * 0.20);
              if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(-0.42, 0, 0);
            }
          }
          if (ss.animTimer - (ss._lastTreatParticleAt || 0) >= 0.16) {
            ss._lastTreatParticleAt = ss.animTimer;
            spawnMiracleP1BurstParticles(ss.tempParticles, tp.x, tp.y + 0.34, tp.z, '#fbbf24', 3, 1.2);
          }
        } else if (ss.animKind === 'bandage') {
          if (props && props.bandageRollGrp) props.bandageRollGrp.visible = true;
          if (typeof playerLimbs !== 'undefined' && playerLimbs) {
            if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.30, Math.sin(u * Math.PI * 4) * 0.06, 0);
            if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.96 - Math.cos(u * Math.PI * 4) * 0.14, 0, 0.24);
            if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.set(-0.56, 0, 0);
            if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-1.12 + Math.sin(u * Math.PI * 4) * 0.20, 0, -0.25 + Math.cos(u * Math.PI * 4) * 0.26);
            if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(-0.48, 0, 0);
          }
          if (u >= 0.55 && !ss._stepBandageShown) {
            ss._stepBandageShown = true;
            if (ss.headBandage) ss.headBandage.visible = true;
            if (ss.armBandage) ss.armBandage.visible = true;
            playSfx('switch');
            spawnMiracleP1BurstParticles(ss.tempParticles, tp.x, tp.y + 0.42, tp.z, '#fde047', 10, 1.9);
          }
        }

        if (ss.animTimer >= dur) {
          ss.animLock = false;
          ss.animKind = null;
          ss.stepIdx++;
          if (ss.stepIdx >= 3) {
            hideAllMiracleP1MinigameUI();
            detachSamaritanTreatmentProps(ss);
            if (Array.isArray(ss.woundMarks)) ss.woundMarks.forEach(m => { if (m) m.visible = false; });
            if (ss.trRing) ss.trRing.visible = false;

            const roadYaw = Math.atan2(ss.bedPos.x - tp.x, ss.bedPos.z - tp.z);
            ss.helpEndYaw = roadYaw;
            ss.helpStartPlayerPos = playerPos.clone();
            ss.helpStartPlayerYaw = playerFacing;
            ss.helpStartGrpPos = ss.travelerGrp.position.clone();
            ss.helpStartGrpYaw = ss.travelerGrp.rotation.y;
            ss.phase = 'help_up';
            ss.phaseTimer = 0;
            playSfx('clear');
            showToast('🙌 응급 처치 완료! 이제 다친 이웃을 부축해 일으켜 세웁니다!');
            syncMiracleMissionStatusPanel();
          } else {
            syncMiracleSamaritanUI(fe);
            syncMiracleMissionStatusPanel();
          }
        }
      } else {
        // 선택 대기 중: 환자 옆에 무릎 꿇고 걱정스럽게 살피는 자세
        const idleBreath = Math.sin(now * 0.0024);
        if (tu.head) tu.head.rotation.set(0.14 + idleBreath * 0.03, 0.16, 0);
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(0.28 + idleBreath * 0.02, 0, 0);
          if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.62, 0, 0.16);
          if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.set(-0.48, 0, 0);
          if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.62, 0, -0.16);
          if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.set(-0.48, 0, 0);
        }
      }
    } else if (ss.phase === 'help_up') {
      window.__ep4SkipArmAnimThisFrame = true;
      ss.phaseTimer += dt;
      const rawT = THREE.MathUtils.clamp(ss.phaseTimer / 0.95, 0, 1);
      const t = rawT * rawT * (3 - 2 * rawT);

      const yaw = ss.helpEndYaw;
      const rX = Math.cos(yaw), rZ = -Math.sin(yaw);
      const fX = Math.sin(yaw), fZ = Math.cos(yaw);
      const centerPos = ss.travelerPos;
      const endPlayerX = centerPos.x - rX * 0.31;
      const endPlayerZ = centerPos.z - rZ * 0.31;
      const endPlayerY = getMiracleOpenWorldGroundHeight(endPlayerX, endPlayerZ);
      const endTravX = centerPos.x + rX * 0.31 + fX * 0.08;
      const endTravZ = centerPos.z + rZ * 0.31 + fZ * 0.08;
      const endTravY = getMiracleOpenWorldGroundHeight(endTravX, endTravZ);

      playerPos.set(
        THREE.MathUtils.lerp(ss.helpStartPlayerPos.x, endPlayerX, t),
        THREE.MathUtils.lerp(ss.helpStartPlayerPos.y, endPlayerY, t),
        THREE.MathUtils.lerp(ss.helpStartPlayerPos.z, endPlayerZ, t)
      );
      playerFacing = lerpAngle(ss.helpStartPlayerYaw, yaw, t);
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.position.copy(playerPos);
        playerGroup.rotation.set(0, playerFacing, 0);
      }

      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.stanceRoot) playerLimbs.stanceRoot.position.y = THREE.MathUtils.lerp(-0.34, 0, t);
        if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.x = THREE.MathUtils.lerp(-1.18, 0, t);
        if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.x = THREE.MathUtils.lerp(1.48, 0, t);
        if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.x = THREE.MathUtils.lerp(0.42, 0, t);
        if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.x = THREE.MathUtils.lerp(1.42, 0, t);
        if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(THREE.MathUtils.lerp(0.28, 0.06, t), 0, THREE.MathUtils.lerp(0, -0.05, t));
        if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(THREE.MathUtils.lerp(-0.75, 0.05, t), THREE.MathUtils.lerp(0, 0.80, t), THREE.MathUtils.lerp(0.15, 1.12, t));
        if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = THREE.MathUtils.lerp(-0.45, -0.50, t);
        if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(THREE.MathUtils.lerp(-0.82, -0.78, t), 0, THREE.MathUtils.lerp(0.10, -0.28, t));
        if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = THREE.MathUtils.lerp(-0.50, -0.95, t);
      }

      if (ss.travelerGrp && ss.travelerMesh) {
        ss.travelerGrp.position.set(
          THREE.MathUtils.lerp(ss.helpStartGrpPos.x, endTravX, t),
          THREE.MathUtils.lerp(ss.helpStartGrpPos.y, endTravY, t),
          THREE.MathUtils.lerp(ss.helpStartGrpPos.z, endTravZ, t)
        );
        ss.travelerGrp.rotation.y = lerpAngle(ss.helpStartGrpYaw, yaw, t);
        ss.travelerMesh.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.5, 0, t);
        ss.travelerMesh.position.set(0, THREE.MathUtils.lerp(0.20, 0, t), THREE.MathUtils.lerp(0.86, 0, t));
        if (tu.lLeg) tu.lLeg.rotation.set(THREE.MathUtils.lerp(-0.22, 0, t), 0, 0);
        if (tu.lKnee) tu.lKnee.rotation.set(THREE.MathUtils.lerp(0.45, 0.12, t), 0, 0);
        if (tu.rLeg) tu.rLeg.rotation.set(THREE.MathUtils.lerp(-0.06, 0, t), 0, 0);
        if (tu.rKnee) tu.rKnee.rotation.set(THREE.MathUtils.lerp(0.14, 0.16, t), 0, 0);
        if (tu.lArm) tu.lArm.rotation.set(THREE.MathUtils.lerp(-0.20, 0.08, t), THREE.MathUtils.lerp(0, -0.78, t), THREE.MathUtils.lerp(-0.18, -1.48, t));
        if (tu.lElbow) tu.lElbow.rotation.set(THREE.MathUtils.lerp(-0.35, -0.48, t), 0, 0);
        if (tu.rArm) tu.rArm.rotation.set(THREE.MathUtils.lerp(-0.14, -0.46, t), 0, THREE.MathUtils.lerp(0.22, -0.18, t));
        if (tu.rElbow) tu.rElbow.rotation.set(THREE.MathUtils.lerp(-0.28, -0.78, t), 0, 0);
        if (tu.torsoPivot) tu.torsoPivot.rotation.set(0.12, 0, THREE.MathUtils.lerp(0, 0.10, t));
        if (tu.head) tu.head.rotation.set(0.10, THREE.MathUtils.lerp(0.18, 0, t), THREE.MathUtils.lerp(0, 0.12, t));
      }

      if (ss.camPos && ss.camLook) {
        const upCam = new THREE.Vector3(
          ss.camPos.x,
          ss.camPos.y + 0.55 * t,
          ss.camPos.z + 0.45 * t
        );
        camera.position.lerp(upCam, Math.min(1, dt * 6));
        camera.lookAt(playerPos.x + rX * 0.24, playerPos.y + 0.95, playerPos.z + rZ * 0.24);
      }

      if (ss.phaseTimer >= 0.95) {
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        restoreOpenWorldHudForMinigame(fe);
        if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        if (typeof playerLimbs !== 'undefined' && playerLimbs) {
          if (playerLimbs.stanceRoot) playerLimbs.stanceRoot.position.y = 0;
          if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.set(0, 0, 0);
          if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.set(0, 0, 0);
          if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.set(0, 0, 0);
          if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.set(0, 0, 0);
        }
        window.__ep4PlayerEscortSupport = true;
        window.__ep4PlayerEscortPatting = false;
        ss.bedGrp.visible = true;
        fe.targetZone = { mesh: ss.bedGrp, pos: ss.bedPos.clone(), label: ss.bedLbl };
        ss.phase = 'escort_to_inn';
        ss.paceMeter = 0;
        ss.escortCurrentSpeed = 2.9;
        ss.escortRestTimer = 0;
        ss.escortWarnCd = 0;
        ss.escortSweatCd = 0;
        ss.escortLimpPhase = 0;
        ss.escortLastPlayerPos = playerPos.clone();
        showToast('🤝 다친 이웃을 부축했어요! 조이스틱을 밀었다 놓았다 하며 천천히 여관 병상까지 모셔 가세요!');
        syncMiracleSamaritanEscortUI(fe);
        syncMiracleMissionStatusPanel();
      }
    } else if (ss.phase === 'escort_to_inn') {
      const tg = ss.travelerGrp;
      const safeDt = Math.max(0.001, dt);
      const actualSpd = ss.escortLastPlayerPos
        ? Math.hypot(playerPos.x - ss.escortLastPlayerPos.x, playerPos.z - ss.escortLastPlayerPos.z) / safeDt
        : 0;
      if (!ss.escortLastPlayerPos) ss.escortLastPlayerPos = playerPos.clone();
      else ss.escortLastPlayerPos.copy(playerPos);

      const rawMag = (window.lastRawMoveInput && Number.isFinite(window.lastRawMoveInput.mag)) ? window.lastRawMoveInput.mag : 0;
      const dPlayerBed = Math.hypot(playerPos.x - ss.bedPos.x, playerPos.z - ss.bedPos.z);
      if (ss.escortWarnCd > 0) ss.escortWarnCd = Math.max(0, ss.escortWarnCd - dt);
      if (ss.escortSweatCd > 0) ss.escortSweatCd = Math.max(0, ss.escortSweatCd - dt);

      window.__ep4PlayerEscortSupport = true;
      if ((ss.escortRestTimer || 0) > 0) {
        ss.escortRestTimer = Math.max(0, ss.escortRestTimer - dt);
        window.__ep4PlayerEscortPatting = (ss.escortRestTimer > 0);
      } else {
        window.__ep4PlayerEscortPatting = false;
        const isKinder = (typeof selectedDifficulty !== 'undefined' && selectedDifficulty === 'kinder');
        const riseRate = isKinder ? 29.5 : 43.5;
        if (rawMag > 0.58 && actualSpd > 0.6) {
          const cap = (dPlayerBed < 3.4) ? 85 : 100;
          ss.paceMeter = Math.min(cap, (ss.paceMeter || 0) + riseRate * dt);
        } else if (rawMag <= 0.12 || actualSpd <= 0.25) {
          ss.paceMeter = Math.max(0, (ss.paceMeter || 0) - 72.0 * dt);
        } else {
          ss.paceMeter = Math.max(0, (ss.paceMeter || 0) - 22.0 * dt);
        }

        if (ss.paceMeter >= 100) {
          ss.escortRestTimer = 1.10;
          ss.paceMeter = 20;
          ss.escortCurrentSpeed = 2.8;
          window.__ep4PlayerEscortPatting = true;
          playSfx('wrong');
          showToast('😣 빠르게 걸으면 환자가 힘들어해요! 조이스틱을 잠깐 놓았다가 천천히 걸어가 주세요!');
          spawnMiracleP1BurstParticles(ss.tempParticles, tg.position.x, tg.position.y + 1.55, tg.position.z, '#bae6fd', 7, 1.4);
        } else {
          const pNorm = THREE.MathUtils.clamp((ss.paceMeter || 0) / 100, 0, 1);
          ss.escortCurrentSpeed = (pNorm <= 0.65)
            ? THREE.MathUtils.lerp(2.8, 4.2, pNorm / 0.65)
            : THREE.MathUtils.lerp(4.2, 6.7, (pNorm - 0.65) / 0.35);

          if (ss.paceMeter >= 68) {
            if (ss.escortSweatCd <= 0) {
              ss.escortSweatCd = 0.42;
              spawnMiracleP1BurstParticles(ss.tempParticles, tg.position.x, tg.position.y + 1.52, tg.position.z, '#bae6fd', 2, 0.9);
            }
            if (ss.escortWarnCd <= 0) {
              ss.escortWarnCd = 5.5;
              showToast('💦 조금만 천천히! 조이스틱을 잠깐 놓으면 속도가 줄어들어요!');
            }
          }
        }
      }

      // 플레이어 바로 오른쪽(+X 0.62m) 약간 앞쪽(+0.08m)에 나란히 부축 배치 (동·서·남·북 4면 실내 판정 + 실제 벽 colliders만 검사)
      const escortYaw = (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing;
      const rx = Math.cos(escortYaw), rz = -Math.sin(escortYaw);
      const fx = Math.sin(escortYaw), fz = Math.cos(escortYaw);
      const innInfo = window.miracleJerichoInnInfo;
      const innCx = (innInfo && innInfo.innCenter) ? innInfo.innCenter.x : 24;
      const innCz = (innInfo && innInfo.innCenter) ? innInfo.innCenter.z : 24;
      const innW = (innInfo && innInfo.innSize) ? innInfo.innSize.w : 9.4;
      const innD = (innInfo && innInfo.innSize) ? innInfo.innSize.d : 7.6;
      const insideInn = (
        playerPos.x > innCx - innW * 0.5 + 0.45 &&
        playerPos.x < innCx + innW * 0.5 - 0.45 &&
        playerPos.z > innCz - innD * 0.5 + 0.45 &&
        playerPos.z < innCz + innD * 0.5 - 0.25
      );

      let latOff = 0.62;
      const offs = [0.62, 0.54, 0.46];
      latOff = 0.46;
      for (let oi = 0; oi < offs.length; oi++) {
        if (isEscortPosClearOfColliders(playerPos.x + rx * offs[oi] + fx * 0.08, playerPos.z + rz * offs[oi] + fz * 0.08, 0.26)) {
          latOff = offs[oi];
          break;
        }
      }
      let tx = playerPos.x + rx * latOff + fx * 0.08;
      let tz = playerPos.z + rz * latOff + fz * 0.08;
      if (insideInn) {
        tx = THREE.MathUtils.clamp(tx, innCx - innW * 0.5 + 0.96, innCx + innW * 0.5 - 0.96);
        tz = THREE.MathUtils.clamp(tz, innCz - innD * 0.5 + 0.96, innCz + innD * 0.5 - 0.55);
      }
      const gndY = getMiracleOpenWorldGroundHeight(tx, tz);
      const ty = insideInn ? Math.max(gndY, playerPos.y) : gndY;
      const followBlend = Math.min(1, dt * 18);
      tg.position.set(
        THREE.MathUtils.lerp(tg.position.x, tx, followBlend),
        THREE.MathUtils.lerp(tg.position.y, ty, followBlend),
        THREE.MathUtils.lerp(tg.position.z, tz, followBlend)
      );
      ss.curHeading = lerpAngle(ss.curHeading || escortYaw, escortYaw, Math.min(1, dt * 16));
      tg.rotation.y = ss.curHeading;

      // 환자 어깨동무 팔(어깨 뒤쪽 위로 걸침) + 실제 이동 속도 연동 절뚝임 보행
      const isStepping = (actualSpd > 0.25 && (ss.escortRestTimer || 0) <= 0);
      if (isStepping) ss.escortLimpPhase = (ss.escortLimpPhase || 0) + dt * actualSpd * 1.65;
      const sw = isStepping ? Math.sin(ss.escortLimpPhase) : 0;
      const damp = Math.min(1, dt * 14);
      if (tu.lArm) {
        tu.lArm.rotation.x = THREE.MathUtils.lerp(tu.lArm.rotation.x, 0.08, damp);
        tu.lArm.rotation.y = THREE.MathUtils.lerp(tu.lArm.rotation.y, -0.78, damp);
        tu.lArm.rotation.z = THREE.MathUtils.lerp(tu.lArm.rotation.z, -1.48, damp);
      }
      if (tu.lElbow) tu.lElbow.rotation.x = THREE.MathUtils.lerp(tu.lElbow.rotation.x, -0.48, damp);
      if (tu.rArm) {
        tu.rArm.rotation.x = THREE.MathUtils.lerp(tu.rArm.rotation.x, -0.46, damp);
        tu.rArm.rotation.z = THREE.MathUtils.lerp(tu.rArm.rotation.z, -0.18, damp);
      }
      if (tu.rElbow) tu.rElbow.rotation.x = THREE.MathUtils.lerp(tu.rElbow.rotation.x, -0.78, damp);

      const tiredRatio = THREE.MathUtils.clamp((ss.paceMeter || 0) / 100, 0, 1);
      if ((ss.escortRestTimer || 0) > 0) {
        if (tu.lLeg) tu.lLeg.rotation.x = THREE.MathUtils.lerp(tu.lLeg.rotation.x, -0.18, damp);
        if (tu.rLeg) tu.rLeg.rotation.x = THREE.MathUtils.lerp(tu.rLeg.rotation.x, -0.12, damp);
        if (tu.lKnee) tu.lKnee.rotation.x = THREE.MathUtils.lerp(tu.lKnee.rotation.x, 0.28, damp);
        if (tu.rKnee) tu.rKnee.rotation.x = THREE.MathUtils.lerp(tu.rKnee.rotation.x, 0.26, damp);
        if (tu.torsoPivot) tu.torsoPivot.rotation.set(0.28 + Math.sin(now * 0.012) * 0.05, 0, 0.12);
        if (tu.head) tu.head.rotation.set(0.24, 0, 0.14);
      } else {
        if (tu.lLeg) tu.lLeg.rotation.x = THREE.MathUtils.lerp(tu.lLeg.rotation.x, sw * 0.42, damp);
        if (tu.rLeg) tu.rLeg.rotation.x = THREE.MathUtils.lerp(tu.rLeg.rotation.x, -sw * 0.26, damp);
        if (tu.lKnee) tu.lKnee.rotation.x = THREE.MathUtils.lerp(tu.lKnee.rotation.x, Math.max(0, -sw) * 0.45 + 0.08, damp);
        if (tu.rKnee) tu.rKnee.rotation.x = THREE.MathUtils.lerp(tu.rKnee.rotation.x, Math.max(0, sw) * 0.35 + 0.18, damp);
        if (tu.torsoPivot) {
          tu.torsoPivot.rotation.set(0.12 + tiredRatio * 0.16 + Math.abs(sw) * 0.05, 0, 0.10);
        }
        if (tu.head) {
          tu.head.rotation.set(0.10 + tiredRatio * 0.14, 0, 0.12);
        }
      }

      updateWorldLabelPos(ss.bedLbl, ss.bedPos, dPlayerBed < MIRACLE_TAG_DIST_SPOT);
      if (insideInn && dPlayerBed < 2.6) {
        window.__ep4PlayerEscortSupport = false;
        window.__ep4PlayerEscortPatting = false;
        const escortBox = document.getElementById('miracle-samaritan-escort-ui');
        if (escortBox) escortBox.classList.add('hidden');
        ss.bedGrp.visible = false;
        if (ss.bedLbl) ss.bedLbl.style.opacity = '0';

        fe.cutsceneActive = true;
        fe.cutsceneCameraActive = true;
        fe._p1CamUsed = true;
        hideOpenWorldHudForMinigame(fe);

        const innBy = (innInfo && innInfo.innCenter) ? innInfo.innCenter.y : ss.bedPos.y;
        const bl = (innInfo && innInfo.bedLocalPos) ? innInfo.bedLocalPos : { x: 1.75, y: 0.78, z: -1.25 };
        ss.layBedWrapPos = new THREE.Vector3(innCx + bl.x, innBy + bl.y, innCz + bl.z);
        ss.layStartGrpPos = tg.position.clone();
        ss.layStartRotY = tg.rotation.y;
        ss.layStartPlayerPos = playerPos.clone();
        ss.phase = 'lay_on_bed';
        ss.phaseTimer = 0;
        playSfx('rescue');
        syncMiracleMissionStatusPanel();
        return;
      }
      syncMiracleSamaritanEscortUI(fe);
      syncMiracleMissionStatusPanel();
    } else if (ss.phase === 'lay_on_bed') {
      window.__ep4SkipArmAnimThisFrame = true;
      ss.phaseTimer += dt;
      const rawT = THREE.MathUtils.clamp(ss.phaseTimer / 1.25, 0, 1);
      const t = rawT * rawT * (3 - 2 * rawT);

      const innInfo = window.miracleJerichoInnInfo;
      const innCx = (innInfo && innInfo.innCenter) ? innInfo.innCenter.x : 24;
      const innCz = (innInfo && innInfo.innCenter) ? innInfo.innCenter.z : 24;
      const innBy = (innInfo && innInfo.innCenter) ? innInfo.innCenter.y : ss.bedPos.y;

      if (ss.layStartPlayerPos) {
        playerPos.lerpVectors(ss.layStartPlayerPos, ss.bedPos, Math.min(1, t * 1.4));
        const bedYaw = Math.atan2(ss.layBedWrapPos.x - ss.bedPos.x, ss.layBedWrapPos.z - ss.bedPos.z);
        playerFacing = lerpAngle(playerFacing, bedYaw, Math.min(1, dt * 10));
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerGroup.position.copy(playerPos);
          playerGroup.rotation.set(0, playerFacing, 0);
        }
      }
      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.torsoPivot) playerLimbs.torsoPivot.rotation.set(Math.sin(t * Math.PI) * 0.36, 0, 0);
        if (playerLimbs.lArm) playerLimbs.lArm.rotation.set(-0.95 + t * 0.45, 0, 0.14);
        if (playerLimbs.rArm) playerLimbs.rArm.rotation.set(-0.95 + t * 0.45, 0, -0.14);
        if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = -0.35;
        if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = -0.35;
      }

      if (ss.travelerGrp && ss.travelerMesh && ss.layBedWrapPos && ss.layStartGrpPos) {
        ss.travelerGrp.position.lerpVectors(ss.layStartGrpPos, ss.layBedWrapPos, t);
        ss.travelerGrp.rotation.y = lerpAngle(ss.layStartRotY, -Math.PI * 0.5, t);
        ss.travelerMesh.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.5, t);
        ss.travelerMesh.position.set(0, THREE.MathUtils.lerp(0, 0.12, t), THREE.MathUtils.lerp(0, 0.90, t));
        const sc = THREE.MathUtils.lerp(0.88, 0.84, t);
        ss.travelerMesh.scale.set(sc, sc, sc);
        if (tu.lArm) tu.lArm.rotation.set(THREE.MathUtils.lerp(0.08, -0.18, t), THREE.MathUtils.lerp(-0.78, 0, t), THREE.MathUtils.lerp(-1.48, 0, t));
        if (tu.rArm) tu.rArm.rotation.set(THREE.MathUtils.lerp(-0.46, -0.18, t), 0, THREE.MathUtils.lerp(-0.18, 0, t));
        if (tu.lElbow) tu.lElbow.rotation.x = THREE.MathUtils.lerp(-0.48, -0.25, t);
        if (tu.rElbow) tu.rElbow.rotation.x = THREE.MathUtils.lerp(-0.78, -0.25, t);
        if (tu.lLeg) tu.lLeg.rotation.set(0, 0, 0);
        if (tu.rLeg) tu.rLeg.rotation.set(0, 0, 0);
        if (tu.lKnee) tu.lKnee.rotation.x = THREE.MathUtils.lerp(tu.lKnee.rotation.x, 0, t);
        if (tu.rKnee) tu.rKnee.rotation.x = THREE.MathUtils.lerp(tu.rKnee.rotation.x, 0, t);
        if (tu.torsoPivot) tu.torsoPivot.rotation.set(0, 0, 0);
        if (tu.head) tu.head.rotation.set(0.08, 0, 0);
      }

      camera.position.lerp(new THREE.Vector3(innCx - 1.5, innBy + 2.05, innCz + 1.85), Math.min(1, dt * 5.0));
      camera.lookAt(innCx + 1.45, innBy + 1.15, innCz - 1.05);

      if (ss.phaseTimer >= 1.25) {
        ss.travelerGrp.visible = false;
        if (innInfo && innInfo.patientWrap) innInfo.patientWrap.visible = true;
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        restoreOpenWorldHudForMinigame(fe);
        if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        spawnMiracleP1BurstParticles(ss.tempParticles, ss.layBedWrapPos.x, ss.layBedWrapPos.y + 0.5, ss.layBedWrapPos.z, '#fde047', 14, 2.5);
        finishMiracleFieldEvent(evSpot);
        return;
      }
    }
    return;
  }

  if (fe.type === 'lepers_gratitude' && fe.lepersState) {
    const ls = fe.lepersState;
    updateMiracleP1TempParticles(ls.tempParticles, dt);

    if (ls.phase === 'search_ten') {
      for (let i = 0; i < ls.villagers.length; i++) {
        const v = ls.villagers[i];
        const d = Math.hypot(playerPos.x - v.pos.x, playerPos.z - v.pos.z);
        updateWorldLabelPos(v.label, v.pos, d < MIRACLE_TAG_DIST_NPC);
        if (!v.isGrateful && !v.checked && d < 2.65) {
          v.checked = true;
          ls.checkedDecoys++;
          if (v.ring && v.ring.material) v.ring.material.color.setHex(0x475569);
          playSfx('step');
          showToast(`😅 나병환자 중 한 명: "${v.msg}"`);
          if (!ls.hintUnlocked && ls.checkedDecoys >= ls.hintThreshold) {
            ls.hintUnlocked = true;
            const sam = ls.samaritan;
            if (sam && typeof createGoldenAuraGroup === 'function') {
              const aura = createGoldenAuraGroup(0xfde047, 1.85);
              sam.mesh.add(aura);
              ls.hintBeam = aura;
            }
            showToast('✨ 저기 노란 빛 아래에서 감사할 줄 아는 사마리아인이 보여요!');
          }
          syncMiracleMissionStatusPanel();
        } else if (v.isGrateful && d < 2.95) {
          ls.villagers.forEach(other => {
            if (!other.isGrateful) {
              other.mesh.visible = false;
              if (other.label) other.label.style.opacity = '0';
            }
          });
          v.label.style.opacity = '0';
          const jPos = findSafeOpenWorldOutdoorPos({ cx: -28, cz: 12, minDist: 16, maxDist: 28, pad: 2.0 });
          const jGrp = new THREE.Group();
          const jMesh = createLowPolyPersonMesh('jesus', 0);
          jGrp.add(jMesh);
          if (typeof createGoldenAuraGroup === 'function') {
            jGrp.add(createGoldenAuraGroup(0xfde047, 1.9));
          }
          jGrp.position.set(jPos.x, jPos.y, jPos.z);
          worldGroup.add(jGrp);
          const jLbl = createWorldLabel('✨ 예수님께 감사드리기');
          miracleWorldMissionObjects.push({ mesh: jGrp, label: jLbl });
          ls.jesusZone = { mesh: jGrp, jesusMesh: jMesh, pos: new THREE.Vector3(jPos.x, jPos.y + 0.5, jPos.z), label: jLbl };
          fe.targetZone = ls.jesusZone;
          ls.phase = 'return_to_jesus';
          playSfx('rescue');
          showToast('🙏 사마리아인: "저를 고쳐주신 예수님께 꼭 감사드리고 싶어요! 함께 예수님께 가 주세요!"');
          syncMiracleMissionStatusPanel();
          break;
        }
      }
    } else if (ls.phase === 'return_to_jesus') {
      const sam = ls.samaritan;
      const sm = sam.mesh;
      const tx = playerPos.x - Math.sin(playerFacing) * 1.75;
      const tz = playerPos.z - Math.cos(playerFacing) * 1.75;
      const distS = Math.hypot(tx - sm.position.x, tz - sm.position.z);
      let movedSpd = 0;
      if (distS > 0.65) {
        const step = Math.min(distS, Math.min(7.8, 4.6 + distS * 0.5) * dt);
        const ang = Math.atan2(tx - sm.position.x, tz - sm.position.z);
        const nx = sm.position.x + Math.sin(ang) * step;
        const nz = sm.position.z + Math.cos(ang) * step;
        const ny = getMiracleOpenWorldGroundHeight(nx, nz);
        movedSpd = step / Math.max(0.001, dt);
        sm.position.set(nx, ny, nz);
        ls.samaritanHeading = lerpAngle(ls.samaritanHeading || 0, ang, Math.min(1, dt * 10));
        sm.rotation.y = ls.samaritanHeading;
      }
      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(sm, { speed: movedSpd, isMoving: movedSpd > 0.2, strideFactor: 1.6, dampRate: 12 }, dt);
      }

      const jz = ls.jesusZone;
      const jd = Math.hypot(playerPos.x - jz.pos.x, playerPos.z - jz.pos.z);
      updateWorldLabelPos(jz.label, jz.pos, jd < MIRACLE_TAG_DIST_SPOT);
      if (jd < 3.5) {
        ls.phase = 'gratitude_cutscene';
        ls.cutTimer = 0;
        fe.cutsceneActive = true;
        fe.cutsceneCameraActive = true;
        fe._p1CamUsed = true;
        hideOpenWorldHudForMinigame(fe);
        jz.label.style.opacity = '0';
        sm.position.set(jz.pos.x, jz.pos.y - 0.5, jz.pos.z + 1.55);
        sm.rotation.y = Math.PI;
        playSfx('clear');
        spawnMiracleP1BurstParticles(ls.tempParticles, jz.pos.x, jz.pos.y + 0.8, jz.pos.z + 0.7, '#fde047', 14, 2.4);
        showToast('🙏 "하나님께 영광을 돌립니다!" ✨ "일어나 가라 네 믿음이 너를 구원하였느니라!"');
        syncMiracleMissionStatusPanel();
      }
    } else if (ls.phase === 'gratitude_cutscene') {
      ls.cutTimer += dt;
      const jz = ls.jesusZone;
      const sm = ls.samaritan.mesh;
      const u = Math.min(1, ls.cutTimer / 1.0);
      sm.position.y = (jz.pos.y - 0.5) - 0.34 * u;
      if (sm.userData) {
        if (sm.userData.lLeg) sm.userData.lLeg.rotation.x = -1.1 * u;
        if (sm.userData.rLeg) sm.userData.rLeg.rotation.x = -1.1 * u;
        if (sm.userData.lArm) sm.userData.lArm.rotation.x = -0.8 * u;
        if (sm.userData.rArm) sm.userData.rArm.rotation.x = -0.8 * u;
      }
      if (jz.jesusMesh && jz.jesusMesh.userData) {
        if (jz.jesusMesh.userData.rArm) jz.jesusMesh.userData.rArm.rotation.x = -1.15 * u;
      }
      camera.position.lerp(new THREE.Vector3(jz.pos.x + 2.4, jz.pos.y + 1.75, jz.pos.z + 3.1), Math.min(1, dt * 4.5));
      camera.lookAt(jz.pos.x, jz.pos.y + 0.7, jz.pos.z + 0.6);
      if (ls.cutTimer >= 3.2) {
        fe.cutsceneActive = false;
        fe.cutsceneCameraActive = false;
        finishMiracleFieldEvent(evSpot);
        return;
      }
    }
    return;
  }

  // 기본 수집 및 배달 미션 업데이트 (가나 등)
  // =========================================================================
  if (fe.type === 'collect_deliver') {
    fe.items.forEach(it => {
      if (it.done) return;
      it.mesh.rotation.y += dt * 2.1;
      const d = Math.hypot(playerPos.x - it.pos.x, playerPos.z - it.pos.z);
      const itY = (it.baseY !== undefined) ? it.baseY : (it.pos.y - 0.4);
      const dy = Math.abs(playerPos.y - itY);
      updateWorldLabelPos(it.label, it.pos, d < MIRACLE_TAG_DIST_ITEM);

      if (d < 2.35 && dy < 1.85) {
        it.done = true;
        it.mesh.visible = false;
        it.label.style.opacity = '0';
        fe.carrying++;
        playSfx('rescue');
        const totalFound = fe.collected + fe.carrying;
        if (totalFound >= fe.required) {
          showToast(`✨ ${evSpot.itemLabel} 모두 찾았어요! (${totalFound}/${fe.required}) · 이제 목표 지점으로 한꺼번에 전달하세요!`);
        } else {
          showToast(`✨ ${evSpot.itemLabel} 획득! (${totalFound}/${fe.required}) · 한꺼번에 마저 모아도 돼요!`);
        }
        syncMiracleMissionStatusPanel();
      }
    });

    if (evSpot.multiRandomLaySpots && fe.laySpots.length > 0) {
      // 호산나 입성: 성문 앞 랜덤 5개 자리에 종려나무 가지를 직접 까는 로직
      let nextOpenSpot = null;
      for (let i = 0; i < fe.laySpots.length; i++) {
        const ls = fe.laySpots[i];
        if (ls.laid) {
          ls.label.style.opacity = '0';
          continue;
        }
        if (!nextOpenSpot) nextOpenSpot = ls;
        const td = Math.hypot(playerPos.x - ls.pos.x, playerPos.z - ls.pos.z);
        updateWorldLabelPos(ls.label, ls.pos, td < MIRACLE_TAG_DIST_SPOT);
        if (td < 2.6 && fe.carrying > 0) {
          ls.laid = true;
          ls.label.style.opacity = '0';
          if (ls.ring && ls.ring.material) ls.ring.material.color.setHex(0x10b981);
          // 성문 앞 길에 푸른 종려나무 가지 3D 배치!
          if (typeof createPalmBranchMesh === 'function') {
            const laidFrond = createPalmBranchMesh(1.18);
            laidFrond.position.set(0, 0.04, 0);
            laidFrond.rotation.y = (i * 0.9) - 0.5;
            ls.mesh.add(laidFrond);
          }
          fe.carrying--;
          fe.collected++;
          playSfx('build');
          syncMiracleMissionStatusPanel();
          if (fe.collected >= fe.required) {
            finishMiracleFieldEvent(evSpot);
            return;
          } else {
            showToast(`🌿 성문 앞 길에 종려나무 가지를 깔았어요! (${fe.collected}/${fe.required})`);
          }
        }
      }
      fe.targetZone = nextOpenSpot || fe.laySpots[0];
    } else if (fe.targetZone) {
      const tz = fe.targetZone;
      const td = Math.hypot(playerPos.x - tz.pos.x, playerPos.z - tz.pos.z);
      const dy = tz.requireYMatch ? Math.abs(playerPos.y - (tz.goalY || 0)) : 0;
      updateWorldLabelPos(tz.label, tz.pos, td < MIRACLE_TAG_DIST_SPOT);

      const deliverRad = (evSpot.id === 'par_builder') ? 5.6 : 3.1;
      if (td < deliverRad && dy < 2.2 && fe.carrying > 0) {
        fe.collected += fe.carrying;
        fe.carrying = 0;
        playSfx('build');
        tz.label.innerHTML = `${evSpot.targetLabel} (${fe.collected}/${fe.required})`;
        syncMiracleMissionStatusPanel();
        if (fe.collected >= fe.required) {
          finishMiracleFieldEvent(evSpot);
          return;
        } else {
          showToast(`🙌 전달 완료! (${fe.collected}/${fe.required}) · 남은 물품을 마저 옮겨 주세요!`);
        }
      }
    }
  } else if (fe.type === 'sower_farm' && fe.sowerState) {
    // [씨 뿌리기 미니게임: 좋은 땅 만들기 6단계 상태 머신]
    const sf = fe.sowerState;
    const distField = Math.hypot(playerPos.x - sf.fx, playerPos.z - sf.fz);
    if (sf.beaconRing) {
      const bp = 1.0 + Math.sin(tSec * 3.5) * 0.08;
      sf.beaconRing.scale.set(bp, bp, 1);
    }
    updateWorldLabelPos(sf.plotLbl, new THREE.Vector3(sf.fx, sf.fy + 1.1, sf.fz), distField < 32.0);

    if (sf.phase === 'find_field') {
      if (distField < 5.4) {
        sf.phase = 'collect_seeds';
        sf.seedBaskets.forEach(b => { b.mesh.visible = true; });
        if (sf.beaconRing && sf.beaconRing.material) sf.beaconRing.material.color.setHex(0x38bdf8);
        sf.plotLbl.innerHTML = `🧺 씨앗 바구니를 모은 뒤 돌아오세요! (0/${sf.seedTotal})`;
        playSfx('rescue');
      }
    } else if (sf.phase === 'collect_seeds') {
      sf.seedBaskets.forEach(b => {
        if (b.done) return;
        b.mesh.rotation.y += dt * 2.2;
        const bd = Math.hypot(playerPos.x - b.pos.x, playerPos.z - b.pos.z);
        const byDiff = Math.abs(playerPos.y - b.baseY);
        updateWorldLabelPos(b.label, b.pos, bd < MIRACLE_TAG_DIST_ITEM + 4.0);
        if (bd < 2.35 && byDiff < 1.85) {
          b.done = true;
          b.mesh.visible = false;
          b.label.style.opacity = '0';
          sf.seedsCollected++;
          playSfx('rescue');
          sf.plotLbl.innerHTML = `🧺 씨앗 바구니 수집 (${sf.seedsCollected}/${sf.seedTotal})`;
          if (sf.seedsCollected < sf.seedTotal) {
            showToast(`🧺 씨앗 바구니 획득! (${sf.seedsCollected}/${sf.seedTotal})`);
          }
        }
      });
      if (sf.seedsCollected >= sf.seedTotal) {
        sf.phase = 'clear_rocks';
        if (sf.beaconRing && sf.beaconRing.material) sf.beaconRing.material.color.setHex(0xf97316);
        sf.plotLbl.innerHTML = `🪨 밭의 돌을 모두 치우세요! (0/${sf.rocks.length})`;
        playSfx('build');
      }
    } else if (sf.phase === 'clear_rocks') {
      sf.rocks.forEach(r => {
        if (r.cleared) return;
        const rd = Math.hypot(playerPos.x - r.wx, playerPos.z - r.wz);
        if (rd < 2.05) {
          r.cleared = true;
          r.mesh.visible = false;
          sf.rocksCleared++;
          playSfx('hammer');
          sf.plotLbl.innerHTML = `🪨 밭의 돌 제거 중 (${sf.rocksCleared}/${sf.rocks.length})`;
          if (sf.rocksCleared < sf.rocks.length) {
            showToast(`🪨 돌을 치웠어요! (${sf.rocksCleared}/${sf.rocks.length})`);
          }
        }
      });
      if (sf.rocksCleared >= sf.rocks.length) {
        sf.phase = 'clear_thorns';
        if (sf.beaconRing && sf.beaconRing.material) sf.beaconRing.material.color.setHex(0x84cc16);
        sf.plotLbl.innerHTML = `🌿 가시덤불과 잡초 제거 (0/${sf.thorns.length})`;
        playSfx('rescue');
      }
    } else if (sf.phase === 'clear_thorns') {
      sf.thorns.forEach(th => {
        if (th.cleared) return;
        const td = Math.hypot(playerPos.x - th.wx, playerPos.z - th.wz);
        if (td < 2.05) {
          th.cleared = true;
          th.mesh.visible = false;
          sf.thornsCleared++;
          playSfx('step');
          sf.plotLbl.innerHTML = `🌿 가시·잡초 제거 중 (${sf.thornsCleared}/${sf.thorns.length})`;
          if (sf.thornsCleared < sf.thorns.length) {
            showToast(`🌿 가시덤불·잡초 제거! (${sf.thornsCleared}/${sf.thorns.length})`);
          }
        }
      });
      if (sf.thornsCleared >= sf.thorns.length) {
        sf.phase = 'level_soil';
        if (sf.beaconRing && sf.beaconRing.material) sf.beaconRing.material.color.setHex(0x4ade80);
        sf.plotLbl.innerHTML = `🪴 울퉁불퉁한 흙을 고르게 정돈하세요! (0/${sf.mounds.length})`;
        playSfx('rescue');
      }
    } else if (sf.phase === 'level_soil') {
      sf.mounds.forEach(m => {
        if (m.leveled) return;
        const onStrip = (Math.abs(playerPos.z - m.wz) < 1.10 && Math.abs(playerPos.x - sf.fx) < 3.9)
          || Math.hypot(playerPos.x - m.wx, playerPos.z - m.wz) < 2.25;
        if (onStrip) {
          m.leveled = true;
          m.roughGrp.visible = false;
          m.neatRidge.visible = true;
          sf.moundsLeveled++;
          playSfx('build');
          const ratio = sf.moundsLeveled / sf.mounds.length;
          sf.soilMat.color.copy(new THREE.Color('#a68a64')).lerp(new THREE.Color('#5c3a1e'), ratio);
          sf.plotLbl.innerHTML = `🪴 땅 고르기 정돈 중 (${sf.moundsLeveled}/${sf.mounds.length})`;
          if (sf.moundsLeveled < sf.mounds.length) {
            showToast(`🪴 좋은 땅 이랑 완성! (${sf.moundsLeveled}/${sf.mounds.length})`);
          }
        }
      });
      if (sf.moundsLeveled >= sf.mounds.length) {
        sf.phase = 'ready_to_sow';
        sf.plotLbl.innerHTML = '🌱 좋은 땅 완성! [씨앗 뿌리기] 버튼을 누르세요!';
        const btnWrap = document.getElementById('miracle-sower-btn-wrap');
        if (btnWrap) btnWrap.classList.remove('hidden');
        playSfx('rescue');
      }
    } else if (sf.phase === 'sowing') {
      sf.sowTimer += dt;
      sf.seedParticles.forEach(sp => {
        sp.mesh.position.y = Math.max(sp.targetY, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.rotation.y += dt * 7;
      });
      if (sf.sowTimer >= 1.35) {
        const plantedX = sf.fx;
        const plantedZ = sf.fz;
        // 모든 6단계(밭 찾기→씨앗 모으기→돌 제거→가시·잡초 제거→땅 고르기→씨앗 뿌리기) 완료 시에만 파종 이력 저장!
        if (!Array.isArray(window.miracleSowerHistory)) window.miracleSowerHistory = [];
        const existingIdx = window.miracleSowerHistory.findIndex(h => Math.hypot(h.x - plantedX, h.z - plantedZ) < 3.5);
        const rec = { x: plantedX, z: plantedZ, plantedAt: Date.now(), allStepsCompleted: true };
        if (existingIdx >= 0) window.miracleSowerHistory[existingIdx] = rec;
        else window.miracleSowerHistory.push(rec);
        saveMiracleSowerHistoryToStorage();

        finishMiracleFieldEvent(evSpot);
        // 미션 정리 후 천천히 자라나는 영구 곡식 밭 배치!
        spawnPersistentSowerGrowingField(plantedX, plantedZ, 0);
        return;
      }
    }
  } else if (fe.type === 'mustard_grow' && fe.mustardState) {
    // [겨자씨 비유 미니게임: 아주 작은 겨자씨 줍기 → 흙밭 심기 → 물 항아리 찾기 → 물 붓기 → 5분 관목 성장]
    const ms = fe.mustardState;
    const distPlot = Math.hypot(playerPos.x - ms.fx, playerPos.z - ms.fz);
    if (ms.beaconRing) {
      const bp = 1.0 + Math.sin(tSec * 3.5) * 0.08;
      ms.beaconRing.scale.set(bp, bp, 1);
    }
    updateWorldLabelPos(ms.plotLbl, new THREE.Vector3(ms.fx, ms.fy + 1.05, ms.fz), distPlot < 32.0);

    if (ms.phase === 'find_seed' && ms.seedObj && !ms.seedObj.done) {
      const sObj = ms.seedObj;
      if (ms.seedOuterRing) {
        const sp = 1.0 + Math.sin(tSec * 4.2) * 0.16;
        ms.seedOuterRing.scale.set(sp, sp, 1);
      }
      if (ms.seedPointer) {
        ms.seedPointer.position.y = 1.45 + Math.sin(tSec * 4.5) * 0.22;
        ms.seedPointer.rotation.y += dt * 2.4;
      }
      if (Array.isArray(ms.seedSparkles)) {
        ms.seedSparkles.forEach((sp, si) => {
          const ang = tSec * 2.2 + sp.phase;
          sp.mesh.position.set(
            Math.cos(ang) * 0.55,
            0.28 + ((tSec * 0.8 + si * 0.2) % 0.65),
            Math.sin(ang) * 0.55
          );
          sp.mesh.rotation.y += dt * 4.5;
        });
      }

      const dSeed = Math.hypot(playerPos.x - sObj.pos.x, playerPos.z - sObj.pos.z);
      const dySeed = Math.abs(playerPos.y - sObj.baseY);
      updateWorldLabelPos(sObj.label, sObj.pos, dSeed < 44.0);
      if (dSeed < 2.25 && dySeed < 2.1) {
        sObj.done = true;
        sObj.mesh.visible = false;
        sObj.label.style.opacity = '0';
        ms.phase = 'plant_seed';
        if (ms.beaconRing && ms.beaconRing.material) {
          ms.beaconRing.material.color.setHex(0xfacc15);
          ms.beaconRing.material.opacity = 0.85;
        }
        ms.plotLbl.innerHTML = '🌱 다가가서 아주 작은 겨자씨를 심으세요!';
        if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
          while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
          const handSeed = new THREE.Group();
          const saucer = createLowPolyMesh(new THREE.CylinderGeometry(0.16, 0.12, 0.04, 7), '#e7dcc8', 0, 0, 0, false);
          const tinyHold = createLowPolyMesh(new THREE.IcosahedronGeometry(0.065, 0), '#5c3a14', 0, 0.045, 0, false);
          const glowOrb = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.10, 0),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.65 })
          );
          glowOrb.position.y = 0.06;
          handSeed.add(saucer, tinyHold, glowOrb);
          carriedBlockGroup.add(handSeed);
        }
        playSfx('rescue');
        showToast('✨ 아주 작은 겨자씨 한 알을 주웠어요! 흙밭으로 가서 심어 볼까요?');
        syncMiracleMissionStatusPanel();
      }
    } else if (ms.phase === 'plant_seed') {
      if (distPlot < 2.85 && Math.abs(playerPos.y - ms.fy) < 2.4) {
        if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
          while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
        }
        if (ms.plantedSeedMesh) ms.plantedSeedMesh.visible = true;
        if (ms.waterObj && ms.waterObj.mesh) ms.waterObj.mesh.visible = true;
        ms.phase = 'find_water';
        if (ms.beaconRing && ms.beaconRing.material) {
          ms.beaconRing.material.color.setHex(0x38bdf8);
          ms.beaconRing.material.opacity = 0.55;
        }
        ms.plotLbl.innerHTML = '💧 맑은 물 항아리를 찾아오세요!';
        playSfx('build');
        showToast('🌱 흙밭에 아주 작은 겨자씨를 심었어요! 이제 맑은 물 항아리를 찾아오세요!');
        syncMiracleMissionStatusPanel();
      }
    } else if (ms.phase === 'find_water' && ms.waterObj && !ms.waterObj.done) {
      const wObj = ms.waterObj;
      wObj.mesh.rotation.y += dt * 1.6;
      const dWater = Math.hypot(playerPos.x - wObj.pos.x, playerPos.z - wObj.pos.z);
      const dyWater = Math.abs(playerPos.y - wObj.baseY);
      updateWorldLabelPos(wObj.label, wObj.pos, dWater < 38.0);
      if (dWater < 2.35 && dyWater < 2.1) {
        wObj.done = true;
        wObj.mesh.visible = false;
        wObj.label.style.opacity = '0';
        ms.phase = 'pour_water';
        if (ms.beaconRing && ms.beaconRing.material) {
          ms.beaconRing.material.color.setHex(0x38bdf8);
          ms.beaconRing.material.opacity = 0.90;
        }
        ms.plotLbl.innerHTML = '💧 흙밭에 다가가 물을 부어 주세요!';
        if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
          while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
          const miniJar = (typeof createWaterFilledAmphoraMesh === 'function')
            ? createWaterFilledAmphoraMesh(0.46)
            : createLowPolyMesh(new THREE.DodecahedronGeometry(0.24, 0), '#38bdf8', 0, 0, 0, false);
          carriedBlockGroup.add(miniJar);
        }
        playSfx('rescue');
        showToast('💧 맑은 물 항아리를 찾았어요! 흙밭으로 돌아가 겨자씨에 물을 부어 주세요!');
        syncMiracleMissionStatusPanel();
      }
    } else if (ms.phase === 'pour_water') {
      if (distPlot < 2.85 && Math.abs(playerPos.y - ms.fy) < 2.4) {
        ms.phase = 'pouring';
        ms.pourTimer = 0;
        if (typeof carriedBlockGroup !== 'undefined' && carriedBlockGroup) {
          while (carriedBlockGroup.children.length > 0) carriedBlockGroup.remove(carriedBlockGroup.children[0]);
        }

        const pourJar = (typeof createWaterFilledAmphoraMesh === 'function')
          ? createWaterFilledAmphoraMesh(0.74)
          : createLowPolyMesh(new THREE.DodecahedronGeometry(0.32, 0), '#38bdf8', 0, 0, 0, false);
        pourJar.position.set(ms.fx + 0.56, ms.fy + 1.38, ms.fz);
        pourJar.rotation.z = 0.95;
        worldGroup.add(pourJar);
        miracleWorldMissionObjects.push({ mesh: pourJar });
        ms.pourJarMesh = pourJar;

        ms.waterParticles = [];
        for (let i = 0; i < 24; i++) {
          const drop = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.085, 0),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xbae6fd })
          );
          const ox = (Math.random() - 0.5) * 0.45;
          const oz = (Math.random() - 0.5) * 0.45;
          drop.position.set(ms.fx + ox * 0.4, ms.fy + 1.22 + Math.random() * 0.35, ms.fz + oz * 0.4);
          worldGroup.add(drop);
          miracleWorldMissionObjects.push({ mesh: drop });
          ms.waterParticles.push({
            mesh: drop,
            ox, oz,
            vy: -(1.9 + Math.random() * 1.4),
            targetY: ms.fy + 0.24
          });
        }

        ms.plotLbl.innerHTML = '💧✨ 심은 겨자씨에 물을 붓고 있어요!';
        playSfx('clear');
        showToast('💧✨ 겨자씨에 맑은 물을 듬뿍 부어 주었어요!');
        syncMiracleMissionStatusPanel();
      }
    } else if (ms.phase === 'pouring') {
      ms.pourTimer += dt;
      const pRatio = Math.min(1.0, ms.pourTimer / 1.45);
      if (ms.pourJarMesh) {
        ms.pourJarMesh.rotation.z = 0.85 + Math.sin(pRatio * Math.PI) * 0.48;
      }
      ms.waterParticles.forEach(wp => {
        wp.mesh.position.y += wp.vy * dt;
        if (wp.mesh.position.y <= wp.targetY) {
          if (pRatio < 0.80) {
            wp.mesh.position.set(ms.fx + wp.ox * 0.35, ms.fy + 1.18 + Math.random() * 0.16, ms.fz + wp.oz * 0.35);
          } else {
            wp.mesh.position.y = wp.targetY;
            wp.mesh.visible = false;
          }
        }
      });
      if (ms.soilMat) {
        ms.soilMat.color.copy(new THREE.Color('#a68a64')).lerp(new THREE.Color('#4a2e16'), Math.min(1, pRatio * 1.25));
      }
      if (ms.tinySproutGrp && pRatio > 0.35) {
        if (ms.plantedSeedMesh) ms.plantedSeedMesh.visible = false;
        ms.tinySproutGrp.visible = true;
        ms.tinySproutGrp.scale.setScalar(0.10 + ((pRatio - 0.35) / 0.65) * 0.90);
      }

      if (ms.pourTimer >= 1.45) {
        const plantedX = ms.fx;
        const plantedZ = ms.fz;
        window.miracleMustardClearedForReplay = false;
        if (!Array.isArray(window.miracleMustardHistory)) window.miracleMustardHistory = [];
        const existingIdx = window.miracleMustardHistory.findIndex(h => Math.hypot(h.x - plantedX, h.z - plantedZ) < 3.5);
        const rec = { x: plantedX, z: plantedZ, plantedAt: Date.now(), allStepsCompleted: true };
        if (existingIdx >= 0) window.miracleMustardHistory[existingIdx] = rec;
        else window.miracleMustardHistory.push(rec);
        saveMiracleMustardHistoryToStorage();

        finishMiracleFieldEvent(evSpot);
        spawnPersistentMustardShrub(plantedX, plantedZ, 0);
        evSpot._treeGrown = true;
        return;
      }
    }
  } else if (fe.type === 'escort_guide') {
    const safeDt = Math.min(0.06, Math.max(0.001, dt || 0.016));

    if (Array.isArray(fe.escortFollowers) && fe.escortFollowers.length > 0) {
      // [어린이 인도 · 엠마오 제자 등 동행 NPC] 개별 지면/계단 접지 + 이동 속도 비례 팔·다리 보행/대기 보간
      const playerTerrainY = getMiracleOpenWorldGroundHeight(playerPos.x, playerPos.z);
      const playerOnRaised = playerPos.y > playerTerrainY + 0.35;
      let sumX = 0, sumY = 0, sumZ = 0, cnt = 0;

      fe.escortFollowers.forEach(fl => {
        const m = fl.mesh;
        if (!m) return;
        const prevX = m.position.x, prevZ = m.position.z;
        const tx = playerPos.x - Math.sin(playerFacing) * fl.backOff + Math.cos(playerFacing) * fl.sideOff;
        const tz = playerPos.z - Math.cos(playerFacing) * fl.backOff - Math.sin(playerFacing) * fl.sideOff;
        const dx = tx - prevX;
        const dz = tz - prevZ;
        const distSlot = Math.hypot(dx, dz);
        const distPlayer = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ);

        if (!fl.isWalking && (distSlot > fl.startDist || distPlayer > 4.1)) fl.isWalking = true;
        if (fl.isWalking && distSlot < fl.stopDist && distPlayer < 3.5) fl.isWalking = false;

        let actualSpd = 0;
        if (fl.isWalking && distSlot > 0.04) {
          const desiredSpd = distSlot > 10.0 ? 8.2 : Math.min(7.2, 4.4 + distSlot * 0.55);
          const step = Math.min(distSlot, desiredSpd * safeDt);
          const dirAng = Math.atan2(dx, dz);
          let moveAng = dirAng;

          if (!playerOnRaised && typeof isMiracleNpcPointClear === 'function') {
            const offsets = [0, 0.36, -0.36, 0.72, -0.72, 1.08, -1.08];
            let found = null;
            for (let oi = 0; oi < offsets.length; oi++) {
              const candA = dirAng + offsets[oi];
              const cxCand = prevX + Math.sin(candA) * step;
              const czCand = prevZ + Math.cos(candA) * step;
              if (isMiracleNpcPointClear(cxCand, czCand, 0.42)) {
                found = candA;
                break;
              }
            }
            if (found !== null) moveAng = found;
          }

          const nx = prevX + Math.sin(moveAng) * step;
          const nz = prevZ + Math.cos(moveAng) * step;
          const ny = (typeof window.getMiracleNpcSupportY === 'function')
            ? window.getMiracleNpcSupportY(nx, nz, m.position.y, 1.45)
            : getMiracleOpenWorldGroundHeight(nx, nz);
          const smoothY = (Math.abs(ny - m.position.y) > 2.2) ? ny : THREE.MathUtils.damp(m.position.y, ny, 16, safeDt);
          m.position.set(nx, smoothY, nz);
          actualSpd = Math.hypot(nx - prevX, nz - prevZ) / safeDt;

          if (actualSpd > 0.12) {
            const walkFace = Math.atan2(nx - prevX, nz - prevZ);
            fl.curHeading = lerpAngle(fl.curHeading || 0, walkFace, Math.min(1, safeDt * 11.0));
            m.rotation.y = fl.curHeading;
          }
        } else {
          const ny = (typeof window.getMiracleNpcSupportY === 'function')
            ? window.getMiracleNpcSupportY(prevX, prevZ, m.position.y, 1.45)
            : getMiracleOpenWorldGroundHeight(prevX, prevZ);
          m.position.y = (Math.abs(ny - m.position.y) > 2.2) ? ny : THREE.MathUtils.damp(m.position.y, ny, 16, safeDt);
          const facePlayerAng = Math.atan2(playerPos.x - prevX, playerPos.z - prevZ);
          fl.curHeading = lerpAngle(fl.curHeading || 0, facePlayerAng, Math.min(1, safeDt * 8.0));
          m.rotation.y = fl.curHeading;
        }

        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, {
            speed: actualSpd,
            isMoving: actualSpd > 0.20,
            strideFactor: fl.strideFactor || 1.65,
            legAmp: fl.legAmp || 0.62,
            armAmp: fl.armAmp || 0.54,
            dampRate: 14
          }, safeDt);
        }

        sumX += m.position.x; sumY += m.position.y; sumZ += m.position.z; cnt++;
      });

      if (fe.escortGroup && cnt > 0) {
        const eg = fe.escortGroup.mesh;
        if (eg) eg.position.set(sumX / cnt, sumY / cnt, sumZ / cnt);
        const ed = Math.hypot(playerPos.x - sumX / cnt, playerPos.z - sumZ / cnt);
        updateWorldLabelPos(fe.escortGroup.label, new THREE.Vector3(sumX / cnt, sumY / cnt, sumZ / cnt), ed < MIRACLE_TAG_DIST_NPC, 2.65, 8);
      }
    } else if (fe.roofWorkState && fe.roofWorkState.active && evSpot.id === 'ev_paralytic') {
      // [중풍병자 옥상 수동 2지점 망치질 단계] 친구들과 함께 2군데 지붕 뜯기 + 도끼 대신 목수 망치 손에 들기
      const rw = fe.roofWorkState;
      const eg = fe.escortGroup ? fe.escortGroup.mesh : null;
      const eud = (eg && eg.userData) ? eg.userData : {};
      if (rw.hitCooldown > 0) rw.hitCooldown = Math.max(0, rw.hitCooldown - safeDt);
      if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.axeTool) {
        playerLimbs.axeTool.visible = false;
      }
      if (rw.playerHammer) {
        rw.playerHammer.visible = true;
      }
      if (eg) {
        eg.position.set(rw.holeX, rw.roofY, rw.holeZ);
        eg.rotation.y = 0;
      }
      if (eud.stretcherOnly) {
        eud.stretcherOnly.position.x = THREE.MathUtils.damp(eud.stretcherOnly.position.x, -1.85, 8, safeDt);
        eud.stretcherOnly.position.y = THREE.MathUtils.damp(eud.stretcherOnly.position.y, 0, 10, safeDt);
        eud.stretcherOnly.position.z = THREE.MathUtils.damp(eud.stretcherOnly.position.z, 0.25, 8, safeDt);
        eud.stretcherOnly.rotation.set(0, 0, 0);
      }

      // 플레이어와 가장 가까운 미완료 망치질 지점 탐색
      let nearestIdx = -1;
      let nearestDist = 999;
      if (Array.isArray(rw.spots)) {
        rw.spots.forEach(sp => {
          if (!sp) return;
          const dSp = Math.hypot(playerPos.x - sp.x, playerPos.z - sp.z);
          if (!sp.done) {
            if (sp.ringMesh) {
              const pulse = 1.0 + Math.sin(tSec * 4.5 + sp.idx * 1.4) * 0.08;
              sp.ringMesh.scale.set(pulse, pulse, 1);
              if (sp.ringMesh.material) sp.ringMesh.material.color.setHex(dSp < 2.35 ? 0x38bdf8 : 0xfacc15);
            }
            if (sp.beaconMesh) {
              sp.beaconMesh.position.y = rw.roofY + 1.05 + Math.sin(tSec * 3.8 + sp.idx) * 0.14;
              sp.beaconMesh.rotation.y += safeDt * 2.2;
            }
            if (sp.label) {
              updateWorldLabelPos(sp.label, new THREE.Vector3(sp.x, rw.roofY + 0.65, sp.z), Math.abs(playerPos.y - rw.roofY) < 2.5);
            }
            if (dSp < 2.35 && Math.abs(playerPos.y - rw.roofY) < 1.6 && dSp < nearestDist) {
              nearestDist = dSp;
              nearestIdx = sp.idx;
            }
          }
        });
      }
      if (rw.activeSpotIdx !== nearestIdx) {
        rw.activeSpotIdx = nearestIdx;
      }
      syncParalyticHammerOverlayUI(fe);

      // 4명의 친구: 각자 담당 지점(미완료 지점이 남아있으면 남은 쪽으로 시선 전환) 옆에서 함께 망치질 모션!
      const unfinished = rw.spots ? rw.spots.filter(s => !s.done) : [];
      const fallbackSp = unfinished[0] || (rw.spots && rw.spots[0]);
      if (Array.isArray(rw.workers)) {
        rw.workers.forEach(w => {
          if (!w || !w.mesh) return;
          const spTarget = (rw.spots[w.targetSpotIdx] && !rw.spots[w.targetSpotIdx].done) ? rw.spots[w.targetSpotIdx] : fallbackSp;
          if (!spTarget) return;
          const targetWorldX = w.worldX;
          const targetWorldZ = w.worldZ;
          const curWorldX = w.isInEg ? (rw.holeX + w.mesh.position.x) : w.mesh.position.x;
          const curWorldZ = w.isInEg ? (rw.holeZ + w.mesh.position.z) : w.mesh.position.z;
          const destLocalX = w.isInEg ? (targetWorldX - rw.holeX) : targetWorldX;
          const destLocalZ = w.isInEg ? (targetWorldZ - rw.holeZ) : targetWorldZ;
          const destLocalY = w.isInEg ? 0 : rw.roofY;
          const distRem = Math.hypot(targetWorldX - curWorldX, targetWorldZ - curWorldZ);

          w.mesh.position.x = THREE.MathUtils.damp(w.mesh.position.x, destLocalX, 6.5, safeDt);
          w.mesh.position.z = THREE.MathUtils.damp(w.mesh.position.z, destLocalZ, 6.5, safeDt);
          w.mesh.position.y = THREE.MathUtils.damp(w.mesh.position.y, destLocalY, 10, safeDt);

          const aimYaw = Math.atan2(spTarget.x - curWorldX, spTarget.z - curWorldZ);
          w.mesh.rotation.y = lerpAngle(w.mesh.rotation.y, aimYaw, Math.min(1, safeDt * 8));

          if (w.hammerBurstTimer > 0) w.hammerBurstTimer = Math.max(0, w.hammerBurstTimer - safeDt);
          const coopActive = w.hammerBurstTimer > 0;
          const swingCyc = coopActive
            ? Math.sin((0.52 - w.hammerBurstTimer) * 16.0)
            : (Math.sin(tSec * 4.4 + w.phase) * 0.42);
          const armSwingX = coopActive ? (-1.28 + swingCyc * 0.85) : (-1.10 + swingCyc * 0.42);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(w.mesh, {
              speed: distRem > 0.16 ? 2.6 : 0,
              isMoving: distRem > 0.16,
              rArmX: armSwingX,
              rArmZ: 0.16,
              rElbowX: coopActive ? (-0.28 + swingCyc * 0.22) : -0.24,
              lArmX: -0.42,
              lArmZ: -0.14,
              dampRate: 16
            }, safeDt);
          }
          if (w.mesh.userData && w.mesh.userData.head) {
            w.mesh.userData.head.rotation.x = THREE.MathUtils.damp(w.mesh.userData.head.rotation.x, 0.32, 10, safeDt);
          }
        });
      }

      if (Array.isArray(rw.debris)) {
        for (let di = rw.debris.length - 1; di >= 0; di--) {
          const db = rw.debris[di];
          db.vy -= 9.5 * safeDt;
          db.mesh.position.x += db.vx * safeDt;
          db.mesh.position.y += db.vy * safeDt;
          db.mesh.position.z += db.vz * safeDt;
          db.mesh.rotation.x += safeDt * 4.5;
          db.mesh.rotation.z += safeDt * 3.8;
          if (db.mesh.position.y < rw.roofY - 3.6) {
            worldGroup.remove(db.mesh);
            rw.debris.splice(di, 1);
          }
        }
      }
      if (fe.escortGroup && fe.escortGroup.label) {
        fe.escortGroup.label.style.opacity = '0';
      }
    } else if (fe.escortGroup) {
      // [중풍병자 2인 앞·뒤 1열 들것 운반] 개별 계단/지면 접지 · 자연스러운 보행 · 계단 들것 수평 유지 + 옥상 대기 2인 손인사
      const eg = fe.escortGroup.mesh;
      const ud = eg.userData || {};
      const prevX = eg.position.x, prevZ = eg.position.z;
      let targetX = playerPos.x - Math.sin(playerFacing) * 2.15;
      let targetZ = playerPos.z - Math.cos(playerFacing) * 2.15;

      const sb = (window.miracleParalyticHouseInfo && window.miracleParalyticHouseInfo.stairBounds)
        ? window.miracleParalyticHouseInfo.stairBounds
        : null;
      const inSbRect = (px, pz) => Boolean(sb && px >= sb.minX && px <= sb.maxX && pz >= sb.minZ && pz <= sb.maxZ);
      const onStairCorridor = Boolean(
        sb && (inSbRect(prevX, prevZ) || inSbRect(playerPos.x, playerPos.z) || inSbRect(targetX, targetZ))
        && (playerPos.y > sb.baseY + 0.14 || eg.position.y > sb.baseY + 0.14)
      );

      if (onStairCorridor && sb) {
        targetX = THREE.MathUtils.lerp(targetX, sb.centerX, 0.86);
      }

      const dxT = targetX - prevX;
      const dzT = targetZ - prevZ;
      const dTarget = Math.hypot(dxT, dzT);
      if (!ud.isMoving && dTarget > 0.72) ud.isMoving = true;
      if (ud.isMoving && dTarget < 0.25) ud.isMoving = false;

      if (ud.isMoving && dTarget > 0.02) {
        const moveSpd = Math.min(7.4, 4.6 + dTarget * 0.65);
        const step = Math.min(dTarget, moveSpd * safeDt);
        eg.position.x = prevX + (dxT / dTarget) * step;
        eg.position.z = prevZ + (dzT / dTarget) * step;
      }

      const rawBaseY = (typeof window.getMiracleNpcSupportY === 'function')
        ? window.getMiracleNpcSupportY(eg.position.x, eg.position.z, eg.position.y, 1.50)
        : getMiracleOpenWorldGroundHeight(eg.position.x, eg.position.z);
      eg.position.y = (Math.abs(rawBaseY - eg.position.y) > 2.2) ? rawBaseY : THREE.MathUtils.damp(eg.position.y, rawBaseY, 16, safeDt);

      const actualSpd = Math.hypot(eg.position.x - prevX, eg.position.z - prevZ) / safeDt;
      ud.smoothSpd = THREE.MathUtils.damp(ud.smoothSpd || 0, actualSpd, 8.5, safeDt);

      let targetYaw = playerFacing;
      if (onStairCorridor && sb && (eg.position.y < sb.topY - 0.35 || inSbRect(eg.position.x, eg.position.z))) {
        // 동쪽 좁은 돌계단 오르내릴 때 들것 방향을 계단 통로(-Z/+Z)와 나란히 유지해 벽면 관통 방지
        const dzDir = (playerPos.z - prevZ);
        targetYaw = (dzDir <= 0.15) ? Math.PI : 0;
      } else if (actualSpd > 0.25) {
        targetYaw = Math.atan2(eg.position.x - prevX, eg.position.z - prevZ);
      }
      ud.curHeading = lerpAngle(ud.curHeading || 0, targetYaw, Math.min(1, safeDt * 7.5));
      eg.rotation.y = ud.curHeading;

      if (Array.isArray(ud.friendSpecs) && ud.stretcherOnly && ud.friendSpecs.length >= 2) {
        const sinH = Math.sin(ud.curHeading);
        const cosH = Math.cos(ud.curHeading);
        const friendYs = [];

        for (let fi = 0; fi < ud.friendSpecs.length; fi++) {
          const sp = ud.friendSpecs[fi];
          const lz = sp.fb * 1.45;
          const wx = eg.position.x + lz * sinH;
          const wz = eg.position.z + lz * cosH;
          const fy = (typeof window.getMiracleNpcSupportY === 'function')
            ? window.getMiracleNpcSupportY(wx, wz, eg.position.y + 0.70, 1.65)
            : getMiracleOpenWorldGroundHeight(wx, wz);
          friendYs.push(fy);
        }

        const backY = friendYs[0];
        const frontY = friendYs[1];
        const avgFY = (backY + frontY) * 0.5;
        const slopeDiff = frontY - backY;
        const shouldRaise = onStairCorridor || Math.abs(slopeDiff) > 0.25;
        ud.raiseBlend = THREE.MathUtils.damp(ud.raiseBlend || 0, shouldRaise ? 1.0 : 0.0, 6.2, safeDt);

        const lowPoleY = avgFY + 0.86;
        const highPoleY = Math.max(backY, frontY) + 0.96;
        const desiredPoleWorldY = THREE.MathUtils.lerp(lowPoleY, highPoleY, ud.raiseBlend);
        const desiredPitch = THREE.MathUtils.clamp(-Math.atan2(slopeDiff, 2.9) * 0.14, -0.14, 0.14);

        ud.curStretchY = THREE.MathUtils.damp(ud.curStretchY !== undefined ? ud.curStretchY : 0.22, desiredPoleWorldY - eg.position.y - 0.66, 10, safeDt);
        ud.curStretchPitch = THREE.MathUtils.damp(ud.curStretchPitch || 0, desiredPitch, 10, safeDt);

        let avgBob = 0;
        for (let fi = 0; fi < ud.friendSpecs.length; fi++) {
          const sp = ud.friendSpecs[fi];
          const fr = sp.mesh;
          if (!fr) continue;
          fr.position.x = THREE.MathUtils.damp(fr.position.x, 0, 12, safeDt);
          fr.position.z = THREE.MathUtils.damp(fr.position.z, sp.fb * 1.45, 12, safeDt);
          fr.rotation.y = THREE.MathUtils.damp(fr.rotation.y, 0, 12, safeDt);
          const localY = friendYs[fi] - eg.position.y;
          fr.position.y = (Math.abs(localY - fr.position.y) > 2.0) ? localY : THREE.MathUtils.damp(fr.position.y, localY, 16, safeDt);

          const poleYAtFriend = (ud.curStretchY + 0.66) - Math.sin(ud.curStretchPitch) * (sp.fb * 0.98);
          let armX;
          if (sp.fb < 0) {
            armX = THREE.MathUtils.clamp(-0.62 - Math.max(-0.2, (poleYAtFriend - fr.position.y - 0.88) * 1.15), -1.45, -0.45);
          } else {
            armX = THREE.MathUtils.clamp(0.36 - Math.max(0, (poleYAtFriend - (fr.position.y + 0.88)) * 0.35), 0.14, 0.44);
          }

          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            const animRes = window.applyMiracleNpcLimbAnimation(fr, {
              speed: ud.smoothSpd,
              isMoving: ud.smoothSpd > 0.14,
              strideFactor: 1.55,
              legAmp: 0.54,
              lArmX: armX,
              rArmX: armX,
              lArmZ: -0.13,
              rArmZ: 0.13,
              dampRate: 12
            }, safeDt);
            avgBob += animRes.bobY;
          }
        }
        avgBob /= ud.friendSpecs.length;
        ud.stretcherOnly.position.y = ud.curStretchY + avgBob * 0.35;
        ud.stretcherOnly.rotation.x = ud.curStretchPitch;
      }

      // 옥상에서 기다리는 2명의 친구: 플레이어 쪽을 바라보며 반갑게 손짓하며 대기
      if (Array.isArray(fe.rooftopFriends)) {
        fe.rooftopFriends.forEach(rf => {
          const m = rf && rf.mesh;
          if (!m) return;
          const faceAng = Math.atan2(playerPos.x - m.position.x, playerPos.z - m.position.z);
          rf.heading = lerpAngle(rf.heading !== undefined ? rf.heading : m.rotation.y, faceAng, safeDt * 4.5);
          m.rotation.y = rf.heading;
          const distP = Math.hypot(playerPos.x - m.position.x, playerPos.z - m.position.z);
          const waveNear = distP < 22.0;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(m, {
              speed: 0,
              isMoving: false,
              rArmX: waveNear ? (-2.15 + Math.sin(tSec * 5.2 + (rf.phase || 0)) * 0.35) : undefined,
              rArmZ: waveNear ? 0.25 : 0.04,
              lArmZ: -0.04,
              dampRate: 10
            }, safeDt);
          }
        });
      }

      const ed = Math.hypot(playerPos.x - eg.position.x, playerPos.z - eg.position.z);
      updateWorldLabelPos(fe.escortGroup.label, eg.position, ed < MIRACLE_TAG_DIST_NPC, 2.65, 8);
    }

    if (fe.targetZone && !(fe.roofWorkState && fe.roofWorkState.active)) {
      const tz = fe.targetZone;
      const td = Math.hypot(playerPos.x - tz.pos.x, playerPos.z - tz.pos.z);
      const expectedY = (tz.goalY !== undefined) ? tz.goalY : (evSpot.goalPos.y || 0);
      const dy = Math.abs(playerPos.y - expectedY);
      updateWorldLabelPos(tz.label, tz.pos, td < MIRACLE_TAG_DIST_SPOT);

      if (td < 3.4 && dy < 2.2) {
        if (evSpot.id === 'ev_paralytic' && !fe.roofWorkState && !fe.cutsceneActive) {
          // 옥상 도착 → 수동 2지점 망치질 페이즈 개시 (친구들도 옆에서 목수 망치를 들고 함께 망치질!)
          if (tz.mesh) tz.mesh.visible = false;
          if (tz.label) tz.label.style.opacity = '0';
          if (fe.escortGroup && fe.escortGroup.label) fe.escortGroup.label.style.opacity = '0';

          const hInfo = window.miracleParalyticHouseInfo;
          const holeX = hInfo ? hInfo.holeWorldPos.x : (evSpot.goalPos.x - 0.98);
          const holeZ = hInfo ? hInfo.holeWorldPos.z : (evSpot.goalPos.z + 0.15);
          const roofY = hInfo ? hInfo.roofTopY : expectedY;
          const rawSpots = (hInfo && Array.isArray(hInfo.hammerSpots))
            ? hInfo.hammerSpots
            : [
                { x: holeX, y: roofY, z: holeZ - 0.58, label: '지붕' },
                { x: holeX, y: roofY, z: holeZ + 0.58, label: '지붕' }
              ];

          const spots = rawSpots.map((rs, idx) => {
            const ringMesh = new THREE.Mesh(
              new THREE.RingGeometry(0.68, 0.96, 24),
              new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
            );
            ringMesh.rotation.x = -Math.PI * 0.5;
            ringMesh.position.set(rs.x, roofY + 0.16, rs.z);
            const beaconMesh = createLowPolyMesh(new THREE.OctahedronGeometry(0.18, 0), '#f59e0b', rs.x, roofY + 1.05, rs.z, false);
            worldGroup.add(ringMesh, beaconMesh);
            miracleWorldMissionObjects.push({ mesh: ringMesh }, { mesh: beaconMesh });

            const sLbl = createWorldLabel('🔨 지붕 뜯기 (0/3)');
            miracleWorldMissionObjects.push({ label: sLbl });
            return {
              idx,
              x: rs.x,
              y: roofY,
              z: rs.z,
              hits: 0,
              maxHits: 3,
              done: false,
              ringMesh,
              beaconMesh,
              label: sLbl
            };
          });

          // 4명 친구를 2군데 망치질 지점 양옆에 배치 + 목수 망치 장착
          const eg = fe.escortGroup ? fe.escortGroup.mesh : null;
          const eud = (eg && eg.userData) ? eg.userData : {};
          const fSpecs = Array.isArray(eud.friendSpecs) ? eud.friendSpecs : [];
          const rfList = Array.isArray(fe.rooftopFriends) ? fe.rooftopFriends : [];
          const workerSlots = [
            { mesh: rfList[0] && rfList[0].mesh, isInEg: false, targetSpotIdx: 0, worldX: holeX - 1.32, worldZ: spots[0].z, phase: 0.2 },
            { mesh: rfList[1] && rfList[1].mesh, isInEg: false, targetSpotIdx: 0, worldX: holeX + 1.32, worldZ: spots[0].z, phase: 1.5 },
            { mesh: fSpecs[0] && fSpecs[0].mesh, isInEg: true,  targetSpotIdx: 1, worldX: holeX - 1.32, worldZ: spots[1].z, phase: 0.9 },
            { mesh: fSpecs[1] && fSpecs[1].mesh, isInEg: true,  targetSpotIdx: 1, worldX: holeX + 1.32, worldZ: spots[1].z, phase: 2.3 }
          ];
          const friendHammers = [];
          const workers = [];
          workerSlots.forEach(ws => {
            if (!ws.mesh) return;
            const u = ws.mesh.userData || {};
            const anchor = u.rGrip || u.rWrist || u.rElbow || u.rArm;
            if (anchor && typeof window.createLowPolyWoodHammerMesh === 'function') {
              const fHammer = window.createLowPolyWoodHammerMesh(0.95);
              anchor.add(fHammer);
              friendHammers.push(fHammer);
            }
            workers.push({
              ...ws,
              hammerBurstTimer: 0
            });
          });

          let playerHammer = null;
          if (typeof playerLimbs !== 'undefined' && playerLimbs && typeof window.createLowPolyWoodHammerMesh === 'function') {
            const pAnchor = playerLimbs.lGrip || playerLimbs.lWrist || playerLimbs.lElbow || playerLimbs.lArm;
            if (pAnchor) {
              playerHammer = window.createLowPolyWoodHammerMesh(1.0);
              pAnchor.add(playerHammer);
            }
          }

          fe.roofWorkState = {
            active: true,
            holeX,
            holeZ,
            roofY,
            spots,
            workers,
            friendHammers,
            playerHammer,
            debris: [],
            activeSpotIdx: -1,
            hitCooldown: 0
          };
          ensureMiracleCustomUI();
          syncMiracleMissionStatusPanel();
          showToast('🔨 옥상에 도착했어요! 빛나는 곳으로 다가가 망치질 버튼으로 직접 지붕을 뜯어 주세요!');
        } else if (evSpot.id === 'ev_children' && !fe.cutsceneActive) {
          const cs = fe.childrenState;
          const gx = tz.mesh.position.x;
          const gz = tz.mesh.position.z;
          if (cs) cs.knockback = null;
          const faceYaw = (cs && cs.treePos)
            ? Math.atan2(gx - cs.treePos.x, gz - cs.treePos.z)
            : Math.atan2(playerPos.x - gx, playerPos.z - gz);
          const childStarts = [];
          if (Array.isArray(fe.escortFollowers)) {
            fe.escortFollowers.forEach(fl => {
              if (!fl || !fl.mesh) return;
              fl.mesh.autoUpdate = false;
              if (Array.isArray(fl.mesh.levels)) {
                fl.mesh.levels.forEach((lv, li) => { if (lv && lv.object) lv.object.visible = (li === 0); });
              }
              childStarts.push({ x: fl.mesh.position.x, z: fl.mesh.position.z });
            });
          }
          const discStartPos = [];
          if (cs && Array.isArray(cs.blockers)) {
            cs.blockers.forEach(b => {
              if (b.ringMesh) b.ringMesh.visible = false;
              if (b.label) b.label.style.opacity = '0';
              discStartPos.push({
                x: b.mesh ? b.mesh.position.x : gx,
                z: b.mesh ? b.mesh.position.z : gz
              });
            });
          }
          fe.cutsceneActive = true;
          fe.cutsceneCameraActive = true;
          fe._p1CamUsed = true;
          fe.cutsceneType = 'children_blessing';
          fe.cutsceneTimer = 0;
          fe.cutsceneProps = {
            faceYaw,
            patSound1: false,
            patSound2: false,
            blessingBurst: false,
            childStarts,
            playerStartPos: playerPos.clone(),
            discStartPos
          };
          hideOpenWorldHudForMinigame(fe);
          if (tz.label) tz.label.style.opacity = '0';
          if (fe.escortGroup && fe.escortGroup.label) fe.escortGroup.label.style.opacity = '0';
          syncMiracleMissionStatusPanel();
          return;
        } else if (!fe.cutsceneActive) {
          if (evSpot.escortType === 'emmaus') {
            fe.walkHomeEscortOnClear = true;
          }
          finishMiracleFieldEvent(evSpot);
          return;
        }
      }
    }

    if (evSpot.id === 'ev_children' && fe.childrenState && !fe.cutsceneActive) {
      const cs = fe.childrenState;
      const gx = fe.targetZone ? fe.targetZone.mesh.position.x : (evSpot.goalPos ? evSpot.goalPos.x : 42);
      const gz = fe.targetZone ? fe.targetZone.mesh.position.z : (evSpot.goalPos ? evSpot.goalPos.z : -48);
      updateMiracleP1TempParticles(cs.tempParticles, dt);
      if (cs.bumpCooldown > 0) cs.bumpCooldown = Math.max(0, cs.bumpCooldown - dt);
      if (cs.lagToastCooldown > 0) cs.lagToastCooldown = Math.max(0, cs.lagToastCooldown - dt);

      // 제자에게 막혔을 때 예수님 반대 방향으로 부드럽게 밀려나는 넉백 처리
      if (cs.knockback && cs.knockback.active) {
        const kb = cs.knockback;
        kb.timer += dt;
        const u = THREE.MathUtils.clamp(kb.timer / Math.max(0.05, kb.dur), 0, 1);
        const e = 1 - Math.pow(1 - u, 2);
        playerPos.x = THREE.MathUtils.lerp(kb.startX, kb.targetX, e);
        playerPos.z = THREE.MathUtils.lerp(kb.startZ, kb.targetZ, e);
        playerPos.y = getMiracleOpenWorldGroundHeight(playerPos.x, playerPos.z);
        if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
        if (Array.isArray(fe.escortFollowers) && Array.isArray(kb.kidStarts)) {
          fe.escortFollowers.forEach((fl, idx) => {
            const ks = kb.kidStarts[idx];
            if (!fl || !fl.mesh || !ks) return;
            const kx = THREE.MathUtils.lerp(ks.sx, ks.tx, e);
            const kz = THREE.MathUtils.lerp(ks.sz, ks.tz, e);
            fl.mesh.position.set(kx, getMiracleOpenWorldGroundHeight(kx, kz), kz);
          });
        }
        if (u >= 1) kb.active = false;
      }

      if (Array.isArray(fe.escortFollowers) && fe.escortFollowers.length > 0 && cs.lagToastCooldown <= 0 && !(cs.knockback && cs.knockback.active)) {
        let minKidDist = Infinity;
        fe.escortFollowers.forEach(fl => {
          if (!fl || !fl.mesh) return;
          const kd = Math.hypot(playerPos.x - fl.mesh.position.x, playerPos.z - fl.mesh.position.z);
          if (kd < minKidDist) minKidDist = kd;
        });
        if (minKidDist > 10.5) {
          cs.lagToastCooldown = 5.0;
          showToast('👧 어린이들: "잠깐만요! 우리랑 같이 천천히 가 주세요!"');
        }
      }

      const nearLabels = [];
      cs.blockers.forEach(b => {
        if (!b || !b.mesh) return;
        let bx = b.prevX;
        let bz = b.prevZ;
        let spd = 0;

        if ((b.stopWaveTimer || 0) > 0) {
          b.stopWaveTimer = Math.max(0, b.stopWaveTimer - dt);
          b.heading = lerpAngle(b.heading || 0, Math.atan2(playerPos.x - bx, playerPos.z - bz), Math.min(1, dt * 12));
          b.mesh.rotation.y = b.heading;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(b.mesh, {
              speed: 0,
              isMoving: false,
              rArmX: -2.05 + Math.sin(tSec * 10.0) * 0.25,
              rArmZ: 0.22,
              lArmZ: -0.08,
              dampRate: 14
            }, dt);
          }
          if (b.ringMesh && b.ringMesh.material) {
            b.ringMesh.material.color.setHex(0xef4444);
            b.ringMesh.material.opacity = 0.72;
          }
        } else {
          b.angle += b.dir * b.omega * dt;
          const curR = b.ringR + Math.sin(tSec * 1.15 + b.wobblePhase) * b.wobbleAmp;
          const tryRadii = [curR, Math.max(3.6, curR - 1.4), curR + 1.4];
          let placed = false;
          for (let ri = 0; ri < tryRadii.length; ri++) {
            const cxCand = gx + Math.cos(b.angle) * tryRadii[ri];
            const czCand = gz + Math.sin(b.angle) * tryRadii[ri];
            const shoreX = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(czCand) : -92;
            const outOfSea = (cxCand > shoreX + 4.0 && cxCand < 97 && Math.abs(czCand) < 96);
            if (outOfSea && (typeof isPointOutsideAllBuildings !== 'function' || isPointOutsideAllBuildings(cxCand, czCand, 0.85))) {
              bx = cxCand;
              bz = czCand;
              placed = true;
              break;
            }
          }
          if (!placed) {
            bx = b.prevX;
            bz = b.prevZ;
          }
          const byCand = getMiracleOpenWorldGroundHeight(bx, bz);
          spd = Math.hypot(bx - b.prevX, bz - b.prevZ) / Math.max(0.001, dt);
          b.mesh.position.set(bx, byCand, bz);
          if (spd > 0.08) {
            b.heading = lerpAngle(b.heading || 0, Math.atan2(bx - b.prevX, bz - b.prevZ), Math.min(1, dt * 10));
            b.mesh.rotation.y = b.heading;
          }
          b.prevX = bx;
          b.prevZ = bz;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(b.mesh, { speed: spd, isMoving: spd > 0.15, strideFactor: 1.65, dampRate: 12 }, dt);
          }
        }

        const by = b.mesh.position.y;
        const pd = Math.hypot(playerPos.x - bx, playerPos.z - bz);
        if ((b.stopWaveTimer || 0) <= 0 && b.ringMesh && b.ringMesh.material) {
          if (pd < b.rad + 1.8) {
            b.ringMesh.material.color.setHex(0xf97316);
            b.ringMesh.material.opacity = 0.58;
          } else {
            b.ringMesh.material.color.setHex(0xf59e0b);
            b.ringMesh.material.opacity = 0.38;
          }
        }
        if (b.label) b.label.style.opacity = '0';
        if (pd < 5.5) nearLabels.push({ b, pd, bx, by, bz });

        if (pd < b.rad && cs.bumpCooldown <= 0 && !(cs.knockback && cs.knockback.active)) {
          cs.bumpCooldown = 1.65;
          cs.hitCount = (cs.hitCount || 0) + 1;
          b.stopWaveTimer = 1.15;

          const curDistJ = Math.hypot(playerPos.x - gx, playerPos.z - gz);
          const baseAwayAng = (curDistJ > 0.1)
            ? Math.atan2(playerPos.x - gx, playerPos.z - gz)
            : Math.atan2(playerPos.x - bx, playerPos.z - bz);
          const minOuter = 14.5;
          const targetDistJ = Math.max(curDistJ + (cs.pushDist || 5.5), minOuter);

          let pushPt = null;
          const angOffs = [0, 0.45, -0.45, 0.90, -0.90];
          for (let oi = 0; oi < angOffs.length; oi++) {
            const pa = baseAwayAng + angOffs[oi];
            const candX = gx + Math.sin(pa) * targetDistJ;
            const candZ = gz + Math.cos(pa) * targetDistJ;
            const safePt = (typeof findSafeOpenWorldOutdoorPoint === 'function')
              ? findSafeOpenWorldOutdoorPoint(candX, candZ, 1.2)
              : { x: candX, z: candZ };
            if (Math.hypot(safePt.x - gx, safePt.z - gz) >= curDistJ + 2.5) {
              pushPt = safePt;
              break;
            }
          }
          if (!pushPt) {
            const fxFb = gx + Math.sin(baseAwayAng) * targetDistJ;
            const fzFb = gz + Math.cos(baseAwayAng) * targetDistJ;
            pushPt = (typeof findSafeOpenWorldOutdoorPoint === 'function')
              ? findSafeOpenWorldOutdoorPoint(fxFb, fzFb, 1.2)
              : { x: fxFb, z: fzFb };
          }

          const kidStarts = [];
          if (Array.isArray(fe.escortFollowers)) {
            const pDx = pushPt.x - playerPos.x;
            const pDz = pushPt.z - playerPos.z;
            fe.escortFollowers.forEach(fl => {
              if (!fl || !fl.mesh) { kidStarts.push(null); return; }
              const sx = fl.mesh.position.x;
              const sz = fl.mesh.position.z;
              const kt = (typeof findSafeOpenWorldOutdoorPoint === 'function')
                ? findSafeOpenWorldOutdoorPoint(sx + pDx, sz + pDz, 0.9)
                : { x: sx + pDx, z: sz + pDz };
              kidStarts.push({ sx, sz, tx: kt.x, tz: kt.z });
            });
          }
          cs.knockback = {
            active: true,
            timer: 0,
            dur: 0.45,
            startX: playerPos.x,
            startZ: playerPos.z,
            targetX: pushPt.x,
            targetZ: pushPt.z,
            kidStarts
          };
          playSfx('wrong');
          spawnMiracleP1BurstParticles(cs.tempParticles, bx, by + 1.2, bz, '#f97316', 7, 1.8);
          spawnMiracleP1BurstParticles(cs.tempParticles, playerPos.x, playerPos.y + 1.0, playerPos.z, '#ef4444', 6, 1.6);
          showToast('✋ 제자: "얘들아, 선생님이 바쁘시단다!" — 제자에게 가로막혀 예수님에게서 멀어졌어요! 빈틈을 찾아 다시 다가가세요!');
          syncMiracleMissionStatusPanel();
        }
      });

      // 가장 가까운 제자 최대 2명의 말풍선만 표시해 화면 혼잡 방지
      nearLabels.sort((a, b) => a.pd - b.pd);
      for (let ni = 0; ni < Math.min(2, nearLabels.length); ni++) {
        const it = nearLabels[ni];
        updateWorldLabelPos(it.b.label, new THREE.Vector3(it.bx, it.by + 0.4, it.bz), true);
      }
    }
  } else if (fe.type === 'follow_messenger' && fe.messenger) {
    // [우물가의 여인] 3명의 랜덤 주민에게 걸어가는 여인을 따라다니기 — 랜덤 속도(갑작스런 질주!) + 무떨림 건물 우회 + 완료 시 걸어서 귀가!
    const ms = fe.messenger;
    const wm = ms.mesh;
    const maxD = evSpot.maxFollowDist || 15.0;
    const distToPlayer = Math.hypot(playerPos.x - wm.position.x, playerPos.z - wm.position.z);

    updateWorldLabelPos(ms.label, wm.position, true, 2.65, 8);
    ms.recipients.forEach(rec => {
      const rd = Math.hypot(playerPos.x - rec.x, playerPos.z - rec.z);
      updateWorldLabelPos(rec.label, new THREE.Vector3(rec.x, rec.y + 0.5, rec.z), !rec.told && rd < 22, 2.18, 8);
    });

    if (distToPlayer > maxD) {
      // 일정 거리(15m) 벗어나면 미션 실패!
      playSfx('wrong');
      clearMiracleFieldEventObjects();
      evSpot._requireLeaveZone = true;
      evSpot._prompted = performance.now();
      openMiracleDialog({
        sourceRef: evSpot,
        speaker: '수가성 여인',
        category: 'eyewitness',
        text: '"앗, 저와 너무 멀어져서 기쁜 소식을 함께 전하지 못했어요! 다시 우물가에서 출발해 가까이 따라와 주실래요?"',
        voiceKey: 'ev_well_fail',
        btnText: '닫기',
        replayText: '🔄 다시 따라가기 도전!',
        onReplay: () => {
          const safePt = (typeof findSafeOpenWorldOutdoorPoint === 'function')
            ? findSafeOpenWorldOutdoorPoint(evSpot.x, evSpot.z + 1.8, 1.1)
            : { x: evSpot.x, z: evSpot.z + 1.8 };
          const sy = (typeof getMiracleOpenWorldGroundHeight === 'function')
            ? getMiracleOpenWorldGroundHeight(safePt.x, safePt.z)
            : 0;
          if (typeof playerPos !== 'undefined' && playerPos) {
            playerPos.set(safePt.x, sy, safePt.z);
          }
          if (typeof lastGroundedY !== 'undefined') lastGroundedY = sy;
          if (typeof playerVelY !== 'undefined') playerVelY = 0;
          if (typeof playerGroup !== 'undefined' && playerGroup) {
            playerGroup.position.copy(playerPos);
          }
          if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
          startMiracleFieldEvent(evSpot);
        }
      });
      return;
    }

    const curRec = ms.recipients[ms.targetIdx];
    if (!curRec) {
      ms.walkHomeOnClear = true;
      finishMiracleFieldEvent(evSpot);
      return;
    }

    if (ms.pauseTimer > 0) {
      ms.pauseTimer -= dt;
      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(wm, { speed: 0, isMoving: false }, dt);
      } else {
        const u = wm.userData || {};
        if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = 0; u.rLeg.rotation.x = 0; }
        if (u.lArm && u.rArm) { u.lArm.rotation.x = 0; u.rArm.rotation.x = 0; }
      }
    } else {
      // 랜덤 가변 보행 속도(갑자기 신나서 빠르게 걷기·뛰기 포함!)
      ms.speedTimer = (ms.speedTimer || 0) - dt;
      if (ms.speedTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.34) {
          ms.targetSpeed = 5.9 + Math.random() * 1.3; // 갑작스런 빠른 걸음/달리기!
          ms.speedTimer = 1.6 + Math.random() * 1.1;
          if (!ms.isSprinting) {
            ms.isSprinting = true;
            if (ms.label) ms.label.innerHTML = '⚡🏃‍♀️ 수가성 여인이 갑자기 빠르게 달려가요!';
            showToast('⚡ 수가성 여인이 기쁜 소식을 전하러 갑자기 빠르게 걸어가요! 놓치지 마세요!');
          }
        } else if (roll < 0.74) {
          ms.targetSpeed = 4.1 + Math.random() * 0.9;
          ms.speedTimer = 2.0 + Math.random() * 1.3;
          ms.isSprinting = false;
          if (ms.label) ms.label.innerHTML = '🏃‍♀️ 수가성 여인 (15m 안에 따라오세요!)';
        } else {
          ms.targetSpeed = 2.8 + Math.random() * 0.7;
          ms.speedTimer = 1.7 + Math.random() * 1.1;
          ms.isSprinting = false;
          if (ms.label) ms.label.innerHTML = '🏃‍♀️ 수가성 여인 (15m 안에 따라오세요!)';
        }
      }
      ms.speed = THREE.MathUtils.lerp(ms.speed || 4.1, ms.targetSpeed || 4.1, Math.min(1, dt * 4.5));

      const dTarget = Math.hypot(curRec.x - wm.position.x, curRec.z - wm.position.z);
      if (dTarget < 2.2) {
        curRec.told = true;
        if (curRec.ring && curRec.ring.material) curRec.ring.material.color.setHex(0x10b981);
        if (curRec.label) curRec.label.style.opacity = '0';
        fe.deliveredCount = (fe.deliveredCount || 0) + 1;
        ms.targetIdx++;
        ms.pauseTimer = 1.45;
        ms.navPath = null;
        ms.navPathKey = '';
        ms.navPathIdx = 0;
        ms.bestTargetDist = Infinity;
        ms.noProgressTimer = 0;
        ms.recomputeCount = 0;
        ms.avoidSide = 0;
        ms.avoidHoldTimer = 0;
        ms._stuckAnchorX = undefined;
        ms._stuckAnchorZ = undefined;
        ms._stuckElapsed = 0;
        ms._recomputeCooldown = 0;
        playSfx('rescue');
        if (ms.targetIdx >= ms.recipients.length) {
          showToast('🎉 세 명의 마을 주민 모두에게 메시아의 기쁜 소식을 전했어요! 수가성 여인이 우물가로 돌아갑니다!');
          ms.walkHomeOnClear = true;
          finishMiracleFieldEvent(evSpot);
          return;
        } else {
          showToast(`🗣️ ${fe.deliveredCount}번째 주민에게 소식 전달 완료! 다음 주민에게 함께 가요!`);
        }
      } else {
        stepMiracleNpcTowardTarget(ms, curRec.x, curRec.z, dt, now);
      }
    }
  } else if (fe.type === 'chase_sheep' && fe.sheepState) {
    // [잃어버린 어린양] 언덕 아래 어린양 — 가까이(9.5m 이내) 다가가면 놀라 순간 속도 급상승!
    const ss = fe.sheepState;
    const sm = ss.mesh;
    const dxFromPlayer = sm.position.x - playerPos.x;
    const dzFromPlayer = sm.position.z - playerPos.z;
    const dist = Math.hypot(dxFromPlayer, dzFromPlayer);

    updateWorldLabelPos(ss.label, sm.position, dist < 18.0);

    if (dist < 2.35) {
      playSfx('rescue');
      showToast('🐑✨ 잃어버린 어린양을 무사히 품에 안았어요!');
      finishMiracleFieldEvent(evSpot);
      return;
    }

    if (ss.cooldownTimer > 0) ss.cooldownTimer -= dt;
    if (ss.burstTimer > 0) ss.burstTimer -= dt;

    let moveAng = ss.wanderAng;
    let speed = 2.0;

    if (dist < 9.5) {
      // 플레이어가 가까이 오면 순간 속도가 빨라지며 반대 방향(+살짝 지그재그)으로 도망!
      if (ss.burstTimer <= 0 && ss.cooldownTimer <= 0) {
        ss.burstTimer = 1.35;
        ss.cooldownTimer = 2.35;
        playSfx('jump');
        showToast('🐑⚡ 어린양이 놀라서 빠르게 도망쳐요! 끝까지 쫓아가 잡아보세요!');
      }
      const fleeBase = Math.atan2(dxFromPlayer, dzFromPlayer);
      moveAng = fleeBase + Math.sin(tSec * 2.8) * 0.42;
      speed = (ss.burstTimer > 0) ? 7.35 : 4.15;
    } else {
      ss.wanderTimer -= dt;
      if (ss.wanderTimer <= 0) {
        ss.wanderTimer = 1.6 + Math.random() * 1.5;
        ss.wanderAng = Math.random() * Math.PI * 2;
      }
    }

    // 언덕 아래 광야 안전 구역(건물·바다·산 제외) 내에서 이동 시도, 막히면 측면 회피
    let moved = false;
    const tryAngles = [moveAng, moveAng + 0.75, moveAng - 0.75, moveAng + 1.5, moveAng - 1.5, moveAng + Math.PI];
    for (let k = 0; k < tryAngles.length; k++) {
      const a = tryAngles[k];
      const nx = sm.position.x + Math.sin(a) * speed * dt;
      const nz = sm.position.z + Math.cos(a) * speed * dt;
      const ny = getMiracleOpenWorldGroundHeight(nx, nz);
      if (nx > -64 && nx < 36 && nz > -35 && nz < 52 && ny < 3.6 && isPointOutsideAllBuildings(nx, nz, 1.25)) {
        const hopY = (ss.burstTimer > 0) ? Math.abs(Math.sin(now * 0.024)) * 0.34 : 0;
        sm.position.set(nx, ny + hopY, nz);
        ss.heading = lerpAngle(ss.heading, a, dt * 10.0);
        sm.rotation.y = ss.heading;
        moved = true;
        break;
      }
    }
    if (!moved) ss.wanderAng += 1.4;

    const u = ss.animal && ss.animal.userData ? ss.animal.userData : {};
    const sw = Math.sin(now * (ss.burstTimer > 0 ? 0.026 : 0.012)) * 0.65;
    if (u.flLeg && u.frLeg && u.blLeg && u.brLeg) {
      u.flLeg.rotation.x = sw; u.brLeg.rotation.x = sw;
      u.frLeg.rotation.x = -sw; u.blLeg.rotation.x = -sw;
    }
  } else if (fe.type === 'find_observe') {
    // [부활 이후 도마 미션] 사도 도마가 플레이어를 따라 이동 (히스테리시스로 떨림 방지 + damp 대기/보행 보간 + 플랫폼 접지)
    if (fe.thomasFollower && fe.thomasFollower.mesh && !fe.cutsceneActive) {
      const tf = fe.thomasFollower;
      const tm = tf.mesh;
      tm.visible = true;
      const distToPlayer = Math.hypot(playerPos.x - tm.position.x, playerPos.z - tm.position.z);
      if (!tf.isFollowing && distToPlayer > 2.55) tf.isFollowing = true;
      if (tf.isFollowing && distToPlayer < 1.85) tf.isFollowing = false;

      if (tf.isFollowing) {
        tf.speed = distToPlayer > 7.0 ? 8.2 : 6.4;
        stepMiracleNpcTowardTarget(tf, playerPos.x, playerPos.z, dt, now);
      } else {
        const ny = (typeof window.getMiracleNpcSupportY === 'function')
          ? window.getMiracleNpcSupportY(tm.position.x, tm.position.z, tm.position.y, 1.35)
          : getMiracleOpenWorldGroundHeight(tm.position.x, tm.position.z);
        const safeDt = Math.min(0.06, Math.max(0.001, dt || 0.016));
        tm.position.y = (Math.abs(ny - tm.position.y) > 2.2) ? ny : THREE.MathUtils.damp(tm.position.y, ny, 16, safeDt);
        const faceAng = Math.atan2(playerPos.x - tm.position.x, playerPos.z - tm.position.z);
        tf.curHeading = lerpAngle(tf.curHeading || 0, faceAng, Math.min(1, safeDt * 8.0));
        tm.rotation.y = tf.curHeading;
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(tm, { speed: 0, isMoving: false }, dt);
        }
      }
    }

    if (fe.targetZone) {
      const tz = fe.targetZone;
      const distPerch = Math.hypot(playerPos.x - tz.pos.x, playerPos.z - tz.pos.z);
      const distTree = (evSpot.zacchaeusGrove && tz.treePos)
        ? Math.hypot(playerPos.x - tz.treePos.x, playerPos.z - tz.treePos.z)
        : distPerch;
      const horizD = Math.min(distPerch, distTree);
      updateWorldLabelPos(tz.label, tz.pos, horizD < (evSpot.zacchaeusGrove ? 5.6 : MIRACLE_TAG_DIST_SPOT));

      const triggerDist = (evSpot.widowCutscene || evSpot.zacchaeusGrove) ? 4.2 : 3.7;
      if (horizD < triggerDist) {
        if (evSpot.widowCutscene && !fe.cutsceneActive) {
          // 두 렙돈 넣은 과부 전용 컷신 시작!
          fe.cutsceneActive = true;
          fe.cutsceneCameraActive = true;
          fe.cutsceneType = 'widow_mites';
          fe.cutsceneTimer = 0;

          const makeCoin = (idx) => {
            const cMesh = createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.032, 10), '#d97706', 0, -10, 0, false);
            cMesh.visible = false;
            worldGroup.add(cMesh);
            miracleWorldMissionObjects.push({ mesh: cMesh });
            return { mesh: cMesh, idx, clinked: false };
          };
          const glowHalo = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.32, 0),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
          );
          glowHalo.visible = false;
          glowHalo.position.copy(tz.boxSlotWorldPos);
          worldGroup.add(glowHalo);
          miracleWorldMissionObjects.push({ mesh: glowHalo });

          fe.cutsceneProps = { coin1: makeCoin(1), coin2: makeCoin(2), glowHalo };
          showToast('👀 가난한 과부가 성전 헌금함 앞에 조용히 다가섰어요...');
          syncMiracleMissionStatusPanel();
          return;
        }

        if (evSpot.thomasCutscene && !fe.cutsceneActive) {
          // 부활하신 예수님과 도마 — 양손 못자국 확인 컷신 시작!
          // (컷신 중 중복 표시 방지: 따라온 도마를 예수님 앞 위치에 대기시키고 임시 숨김, 컷신 종료 후 여기서 걸어 귀가!)
          if (fe.thomasFollower && fe.thomasFollower.mesh) {
            const tm = fe.thomasFollower.mesh;
            const tx0 = tz.mesh.position.x;
            const tz0 = tz.mesh.position.z + 1.35;
            tm.position.set(tx0, getMiracleOpenWorldGroundHeight(tx0, tz0), tz0);
            tm.visible = false;
          }
          fe.cutsceneActive = true;
          fe.cutsceneCameraActive = true;
          fe.cutsceneType = 'thomas_wounds';
          fe.cutsceneTimer = 0;
          fe.cutsceneProps = { step1Shown: false, step2Shown: false, step3Shown: false };
          playSfx('switch');
          syncMiracleMissionStatusPanel();
          return;
        }

        if (evSpot.zacchaeusGrove) {
          if (!fe.cutsceneActive) {
            startZacchaeusStoryCutscene(fe);
          }
          return;
        }

        finishMiracleFieldEvent(evSpot);
        return;
      }
    }
  } else if (fe.type === 'breakfast_fish_cook' && fe.breakfastState) {
    // =========================================================================
    // [부활 이후 갈릴리 바닷가 아침식사] 낚시 & 모닥불 굽기 실시간 루프
    // =========================================================================
    const bs = fe.breakfastState;
    const cf = bs.campfire;

    // 1) 타오르는 모닥불 5겹 불꽃 + 피어오르는 불똥 스파크 + 연기/김 애니메이션
    if (cf && cf.userData) {
      if (Array.isArray(cf.userData.flames)) {
        cf.userData.flames.forEach((fl, idx) => {
          const flick = 0.84 + Math.sin(tSec * (8.5 + idx * 2.1) + fl.phase) * 0.20;
          fl.mesh.scale.set(0.92 + Math.cos(tSec * 7 + fl.phase) * 0.11, flick, 0.92 + Math.sin(tSec * 6 + fl.phase) * 0.11);
          fl.mesh.position.y = fl.baseY + (flick - 1) * 0.13;
        });
      }
      if (Array.isArray(cf.userData.sparks)) {
        cf.userData.sparks.forEach((sp, idx) => {
          const cyc = (tSec * 0.72 + sp.phase) % 1.0;
          const a = sp.angle + tSec * 1.4;
          sp.mesh.position.set(
            Math.cos(a) * sp.rad * (1 + cyc * 0.9),
            0.35 + cyc * 1.85,
            Math.sin(a) * sp.rad * (1 + cyc * 0.9)
          );
          const sc = Math.max(0.1, (1 - cyc) * 1.15);
          sp.mesh.scale.set(sc, sc, sc);
          sp.mat.opacity = Math.max(0.05, (1 - cyc) * 0.92);
        });
      }
      if (Array.isArray(cf.userData.smokePuffs)) {
        const showSmoke = (bs.phase === 'roasting');
        const isHot = (bs.roastElapsed >= bs.roastBurnTime - 1.5);
        cf.userData.smokePuffs.forEach((sp, idx) => {
          sp.mesh.visible = showSmoke;
          if (!showSmoke) return;
          const cyc = (tSec * 0.95 + sp.phase) % 1.0;
          sp.mesh.position.set(
            Math.sin(tSec * 2.2 + idx) * 0.28,
            1.32 + cyc * 1.45,
            Math.cos(tSec * 1.8 + idx) * 0.22
          );
          const sc = 0.55 + cyc * 1.15;
          sp.mesh.scale.set(sc, sc, sc);
          sp.mat.color.setHex(isHot ? 0x374151 : 0xf8fafc);
          sp.mat.opacity = Math.max(0.05, (1.0 - cyc) * (isHot ? 0.78 : 0.45));
        });
      }
    }

    // 2) [정밀 연결] 대나무 낚싯대 실제 끝점(rodTipNode) 월드 좌표 ↔ 찌 상단 고리까지 끊김 없이 100% 연결!
    const getLiveRodTipWorldPos = () => {
      if (typeof playerGroup !== 'undefined' && playerGroup && typeof playerGroup.updateMatrixWorld === 'function') {
        playerGroup.updateMatrixWorld(true);
      }
      const tipV = new THREE.Vector3(bs.standPos.x - 2.35, bs.standPos.y + 3.65, bs.standPos.z);
      if (bs.rodTipNode && typeof bs.rodTipNode.getWorldPosition === 'function') {
        bs.rodTipNode.getWorldPosition(tipV);
      }
      bs.lastTipWorldPos = tipV.clone();
      return tipV;
    };

    const syncFishingLine = (bobX, bobY, bobZ) => {
      if (!bs.lineMesh) return;
      const tipV = getLiveRodTipWorldPos();
      const targetY = bobY + 0.14;
      const dx = bobX - tipV.x, dy = targetY - tipV.y, dz = bobZ - tipV.z;
      const len = Math.max(0.15, Math.hypot(dx, dy, dz));
      bs.lineMesh.visible = true;
      bs.lineMesh.position.set((tipV.x + bobX) * 0.5, (tipV.y + targetY) * 0.5, (tipV.z + bobZ) * 0.5);
      bs.lineMesh.scale.set(1, len, 1);
      if (typeof bs.lineMesh.quaternion !== 'undefined' && typeof bs.lineMesh.quaternion.setFromUnitVectors === 'function') {
        const dirV = new THREE.Vector3(dx / len, dy / len, dz / len);
        bs.lineMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV);
      }
    };

    const isFishingPhase = (
      bs.phase === 'cast_ready' || bs.phase === 'charging' || bs.phase === 'casting' ||
      bs.phase === 'waiting_bite' || bs.phase === 'bite_timing' || bs.phase === 'fish_caught'
    );
    window.__ep4SkipArmAnimThisFrame = true;

    const setBreakfastArmsPose = (rArmX, lArmX = -0.40, rElbowX = -0.25, lElbowX = -0.20) => {
      if (!playerLimbs) return;
      if (playerLimbs.rArm) {
        playerLimbs.rArm.rotation.x = rArmX;
        playerLimbs.rArm.rotation.z = 0;
      }
      if (playerLimbs.lArm) {
        playerLimbs.lArm.rotation.x = lArmX;
        playerLimbs.lArm.rotation.z = 0;
      }
      if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = rElbowX;
      if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = lElbowX;
    };

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const isLandscape = aspect >= 1.15;

    if (isFishingPhase) {
      // 바닷가 낚시 시네마틱 카메라 (가로모드에서도 플레이어·낚싯대 스윙·찌·뛰어오르는 물고기가 하단 UI 위로 온전히 보이도록 프레이밍)
      const camTargetPos = isLandscape
        ? new THREE.Vector3(bs.standPos.x + 6.4, bs.standPos.y + 4.8, bs.standPos.z + 8.6)
        : new THREE.Vector3(bs.standPos.x + 6.8, bs.standPos.y + 5.6, bs.standPos.z + 7.2);
      const lookX = (bs.phase === 'waiting_bite' || bs.phase === 'bite_timing')
        ? (isLandscape ? (bs.standPos.x - Math.min(7.8, bs.castDist * 0.42)) : (bs.standPos.x + bs.castTargetX) * 0.5)
        : (isLandscape ? (bs.standPos.x - 3.2) : (bs.standPos.x - 6.0));
      const lookY = isLandscape
        ? ((bs.phase === 'waiting_bite' || bs.phase === 'bite_timing') ? (bs.standPos.y + 0.95) : (bs.standPos.y + 1.30))
        : (bs.standPos.y + 0.6);
      camera.position.lerp(camTargetPos, Math.min(1, dt * 4.5));
      camera.lookAt(lookX, lookY, bs.standPos.z);

      if (bs.phase === 'cast_ready') {
        setBreakfastArmsPose(-0.88 + Math.sin(tSec * 2.2) * 0.03, -0.46, -0.22, -0.18);
        // 대기 중에도 낚싯대 끝에서 낚시줄과 찌가 아래로 자연스럽게 드리워져 연결 유지!
        const tipV = getLiveRodTipWorldPos();
        const hangX = tipV.x - 0.15;
        const hangY = Math.max(-0.22, tipV.y - 1.55 + Math.sin(tSec * 2.5) * 0.05);
        const hangZ = tipV.z + Math.cos(tSec * 2.0) * 0.06;
        if (bs.bobberGrp) {
          bs.bobberGrp.visible = true;
          bs.bobberGrp.position.set(hangX, hangY, hangZ);
        }
        syncFishingLine(hangX, hangY, hangZ);
      } else if (bs.phase === 'charging') {
        bs.power += bs.powerDir * dt * 1.15;
        if (bs.power >= 1.0) { bs.power = 1.0; bs.powerDir = -1; }
        else if (bs.power <= 0.05) { bs.power = 0.05; bs.powerDir = 1; }
        // 힘을 모을수록 장대를 뒤로 크게 젖히는 준비 자세
        setBreakfastArmsPose(-0.88 - bs.power * 1.18, -0.50 - bs.power * 0.38, -0.35 - bs.power * 0.25, -0.22);
        const tipV = getLiveRodTipWorldPos();
        const hangX = tipV.x + 0.25 * bs.power;
        const hangY = Math.max(-0.15, tipV.y - 1.25);
        if (bs.bobberGrp) {
          bs.bobberGrp.visible = true;
          bs.bobberGrp.position.set(hangX, hangY, tipV.z);
        }
        syncFishingLine(hangX, hangY, tipV.z);
      } else if (bs.phase === 'casting') {
        bs.castAnimTimer += dt;
        const u = Math.min(1, bs.castAnimTimer / 0.55);
        const easeU = 1 - Math.pow(1 - u, 3);
        setBreakfastArmsPose(
          THREE.MathUtils.lerp(-2.02, -0.45, easeU),
          THREE.MathUtils.lerp(-0.85, -0.35, easeU),
          THREE.MathUtils.lerp(-0.55, -0.15, easeU),
          -0.18
        );
        const tipV = getLiveRodTipWorldPos();
        const bx = THREE.MathUtils.lerp(tipV.x, bs.castTargetX, u);
        const bz = THREE.MathUtils.lerp(tipV.z, bs.castTargetZ, u);
        const by = THREE.MathUtils.lerp(tipV.y, -0.34, u) + Math.sin(u * Math.PI) * (1.8 + bs.power * 2.2);
        if (bs.bobberGrp) {
          bs.bobberGrp.visible = true;
          bs.bobberGrp.position.set(bx, by, bz);
        }
        syncFishingLine(bx, by, bz);
        if (u >= 1) {
          bs.phase = 'waiting_bite';
          playSfx('step');
          syncMiracleBreakfastUI();
        }
      } else if (bs.phase === 'waiting_bite') {
        setBreakfastArmsPose(-0.78 + Math.sin(tSec * 2.1) * 0.04, -0.42, -0.24, -0.18);
        bs.biteWaitTimer -= dt;
        const bobY = -0.34 + Math.sin(tSec * 3.8) * 0.06;
        if (bs.bobberGrp) {
          bs.bobberGrp.visible = true;
          bs.bobberGrp.position.set(bs.castTargetX, bobY, bs.castTargetZ);
        }
        if (bs.bobRipple) {
          const rs = 0.9 + ((tSec * 0.8) % 1.0) * 1.4;
          bs.bobRipple.scale.set(rs, rs, 1);
        }
        syncFishingLine(bs.castTargetX, bobY, bs.castTargetZ);

        if (bs.biteWaitTimer <= 0) {
          // 입질 발생! 매번 랜덤 속도 & 랜덤 초록 구간 생성!
          const modeKey = (typeof currentMode !== 'undefined') ? currentMode : 'junior';
          bs.zoneWidth = (modeKey === 'kinder') ? 28 : (modeKey === 'junior' ? 24 : 20);
          bs.zoneLeft = 10 + Math.random() * (80 - bs.zoneWidth);
          const minSpd = (modeKey === 'kinder') ? 55 : (modeKey === 'junior' ? 72 : 90);
          const maxSpd = (modeKey === 'kinder') ? 88 : (modeKey === 'junior' ? 116 : 150);
          bs.needleSpeed = minSpd + Math.random() * (maxSpd - minSpd);
          bs.needlePos = Math.random() < 0.5 ? 4 : 96;
          bs.needleDir = bs.needlePos < 50 ? 1 : -1;
          bs.biteTimeout = 7.5;
          bs.phase = 'bite_timing';
          playSfx('clock');
          showToast('❗ 입질이 왔어요!! 초록 구간에 바늘이 올 때 당기세요!');
          syncMiracleBreakfastUI();
        }
      } else if (bs.phase === 'bite_timing') {
        setBreakfastArmsPose(-0.86 + Math.sin(tSec * 24.0) * 0.16, -0.52 + Math.cos(tSec * 20.0) * 0.08, -0.30, -0.22);
        bs.biteTimeout -= dt;
        bs.needlePos += bs.needleDir * bs.needleSpeed * dt;
        if (bs.needlePos >= 98) { bs.needlePos = 98; bs.needleDir = -1; }
        else if (bs.needlePos <= 2) { bs.needlePos = 2; bs.needleDir = 1; }

        // 입질 중 찌가 물속으로 격렬하게 흔들림
        const plungeY = -0.48 + Math.sin(tSec * 22.0) * 0.14;
        if (bs.bobberGrp) bs.bobberGrp.position.set(bs.castTargetX, plungeY, bs.castTargetZ);
        if (bs.bobRipple) {
          const rs = 1.2 + Math.abs(Math.sin(tSec * 8)) * 1.5;
          bs.bobRipple.scale.set(rs, rs, 1);
        }
        syncFishingLine(bs.castTargetX, plungeY, bs.castTargetZ);

        if (bs.biteTimeout <= 0) {
          playSfx('wrong');
          bs.phase = 'cast_ready';
          bs.power = 0;
          if (bs.bobberGrp) bs.bobberGrp.visible = false;
          if (bs.lineMesh) bs.lineMesh.visible = false;
          showToast('💨 물고기가 미끼만 먹고 도망쳤어요! 다시 낚시줄을 던져 보세요!');
        }
      } else if (bs.phase === 'fish_caught') {
        bs.catchAnimTimer += dt;
        const u = Math.min(1, bs.catchAnimTimer / 1.05);
        const liftU = Math.min(1, u * 2.2);
        setBreakfastArmsPose(
          THREE.MathUtils.lerp(-0.86, -1.92, liftU),
          THREE.MathUtils.lerp(-0.52, -1.10, liftU),
          -0.36, -0.25
        );
        if (bs.leapFish) {
          const fx = THREE.MathUtils.lerp(bs.castTargetX, bs.standPos.x, u);
          const fz = THREE.MathUtils.lerp(bs.castTargetZ, bs.standPos.z, u);
          const fy = THREE.MathUtils.lerp(-0.2, bs.standPos.y + 1.2, u) + Math.sin(u * Math.PI) * 3.4;
          bs.leapFish.position.set(fx, fy, fz);
          bs.leapFish.rotation.z = Math.sin(tSec * 16) * 0.4;
          bs.leapFish.rotation.y += dt * 5;
        }
        if (u >= 1) {
          if (bs.leapFish) bs.leapFish.visible = false;
          if (bs.caughtCount >= bs.reqFish) {
            // 낚시 목표 달성 → 예수님과 모닥불 옆에 나란히 착석!
            bs.phase = 'cook_ready';
            window.__ep4SkipLegAnimThisFrame = true;
            if (bs.rodMesh) bs.rodMesh.visible = false;
            const seatWorldX = bs.firePos.x - 1.55;
            const seatWorldZ = bs.firePos.z + 0.75;
            playerPos.set(seatWorldX, bs.firePos.y + 0.16, seatWorldZ);
            playerFacing = Math.atan2(bs.firePos.x - seatWorldX, bs.firePos.z - seatWorldZ);
            if (typeof playerGroup !== 'undefined' && playerGroup) {
              playerGroup.position.copy(playerPos);
              playerGroup.rotation.y = playerFacing;
            }
            if (playerLimbs) {
              if (playerLimbs.lLeg) playerLimbs.lLeg.rotation.x = -1.20;
              if (playerLimbs.rLeg) playerLimbs.rLeg.rotation.x = -1.20;
              if (playerLimbs.lKnee) playerLimbs.lKnee.rotation.x = 1.15;
              if (playerLimbs.rKnee) playerLimbs.rKnee.rotation.x = 1.15;
            }
            setBreakfastArmsPose(-0.35, -0.20, -0.25, -0.20);
            playSfx('rescue');
          } else {
            bs.phase = 'cast_ready';
            bs.power = 0;
            setBreakfastArmsPose(-0.88, -0.46, -0.22, -0.18);
          }
        }
      }
    } else {
      window.__ep4SkipLegAnimThisFrame = true;
      // 3) 모닥불 굽기 & 예수님과 아침식사 시네마틱 카메라
      const camFirePos = isLandscape
        ? new THREE.Vector3(bs.firePos.x + 0.2, bs.firePos.y + 3.1, bs.firePos.z + 6.4)
        : new THREE.Vector3(bs.firePos.x + 0.2, bs.firePos.y + 3.4, bs.firePos.z + 5.8);
      camera.position.lerp(camFirePos, Math.min(1, dt * 4.2));
      camera.lookAt(bs.firePos.x, bs.firePos.y + (isLandscape ? 1.05 : 0.95), bs.firePos.z + 0.25);
      setBreakfastArmsPose(-0.35, -0.22, -0.24, -0.18);

      if (bs.phase === 'roasting') {
        bs.roastElapsed += dt;
        // 굽는 물고기 색상 실시간 변화: 생선 은청색 → 황금 노릇(3.5~7.5s) → 새까맣게 탐(7.5s+)
        if (cf && cf.userData && cf.userData.roastFishMat && cf.userData.roastFishGrp) {
          cf.userData.roastFishGrp.rotation.x = Math.sin(tSec * 2.5) * 0.22;
          const colRaw = new THREE.Color('#93c5fd');
          const colGold = new THREE.Color('#d97706');
          const colDark = new THREE.Color('#78350f');
          const colBurnt = new THREE.Color('#1c1917');
          if (bs.roastElapsed < bs.roastCookMin) {
            const p = bs.roastElapsed / bs.roastCookMin;
            cf.userData.roastFishMat.color.copy(colRaw).lerp(colGold, p);
          } else if (bs.roastElapsed < bs.roastBurnTime - 1.2) {
            const p = (bs.roastElapsed - bs.roastCookMin) / Math.max(0.5, bs.roastBurnTime - 1.2 - bs.roastCookMin);
            cf.userData.roastFishMat.color.copy(colGold).lerp(colDark, p * 0.65);
          } else {
            const p = Math.min(1, (bs.roastElapsed - (bs.roastBurnTime - 1.2)) / 1.2);
            cf.userData.roastFishMat.color.copy(colDark).lerp(colBurnt, p);
          }
        }

        // 제한 시간(7.5초) 초과 → 물고기가 까맣게 타서 못 먹게 되어 미션 실패!
        if (bs.roastElapsed >= bs.roastBurnTime) {
          playSfx('wrong');
          clearMiracleFieldEventObjects();
          evSpot._requireLeaveZone = true;
          evSpot._prompted = performance.now();
          openMiracleDialog({
            sourceRef: evSpot,
            speaker: '바닷가의 예수님',
            category: 'story',
            text: '"앗! 숯불 위에 너무 오래 두어서 물고기가 새까맣게 타버렸구나! 아쉽지만 타버린 물고기는 먹을 수 없으니 다시 바닷가에서 잡아 정성껏 구워 볼까?"',
            voiceKey: 'post_breakfast_fail',
            btnText: '닫기',
            replayText: '🔄 다시 낚시·굽기 도전하기!',
            onReplay: () => startMiracleFieldEvent(evSpot)
          });
          return;
        }
      } else if (bs.phase === 'eating') {
        bs.eatTimer += dt;
        // 예수님과 플레이어가 함께 맛있게 먹으며 고개를 끄덕이는 따뜻한 모션
        setBreakfastArmsPose(-0.75 + Math.sin(tSec * 7.5) * 0.35, -0.30, -0.45 + Math.sin(tSec * 7.5) * 0.15, -0.20);
        if (bs.jesusByFire && bs.jesusByFire.userData && bs.jesusByFire.userData.rArm) {
          bs.jesusByFire.userData.rArm.rotation.x = -0.70 + Math.cos(tSec * 6.5) * 0.30;
        }
        if (bs.eatTimer >= 2.35) {
          const burntX = bs.firePos.x;
          const burntZ = bs.firePos.z;
          // 미션 완료 후 불꺼진 모닥불(숯이 된 나무·재)을 오픈월드에 영구 배치!
          spawnPersistentBurntCampfire(burntX, burntZ, true);
          finishMiracleFieldEvent(evSpot);
          showToast('🔥 식사를 마친 모닥불 자리에 불꺼진 숯 나무와 재가 남았어요!');
          return;
        }
      }
    }

    syncMiracleBreakfastUI();
  }

  syncMiracleMissionStatusPanel();
}

// -------------------------------------------------------------------------
// 8. 사람·동물 자연스러운 2D 보행 AI 헬퍼
// -------------------------------------------------------------------------
function updateMiracleActorWalkAI(actor, dt, now, stopNearPlayerDist = 3.2) {
  const m = actor && actor.mesh;
  if (!m) return;

  if (
    window.isMiracleMultiplayerMode &&
    actor.kind === 'person' &&
    actor.marketState &&
    actor.marketState !== 'home' &&
    window.MiracleMpVillage &&
    typeof window.MiracleMpVillage.updateOuterHumanMarketAI === 'function'
  ) {
    window.MiracleMpVillage.updateOuterHumanMarketAI(actor, dt, now, stopNearPlayerDist);
    return;
  }

  const u = m.userData || {};
  const curX = m.position.x;
  const curZ = m.position.z;
  const hasPlayer = (typeof playerPos !== 'undefined' && playerPos);
  const dToPlayer = hasPlayer ? Math.hypot(playerPos.x - curX, playerPos.z - curZ) : 999;

  if (actor.manageWalkLabel && actor.label && typeof updateWorldLabelPos === 'function' && hasPlayer) {
    const dy = Math.abs(playerPos.y - m.position.y);
    if (dToPlayer < 5.0 && dy < 2.8) {
      updateWorldLabelPos(actor.label, new THREE.Vector3(curX, m.position.y + 2.25, curZ), true);
    } else if (actor.label.style.opacity !== '0') {
      actor.label.style.opacity = '0';
    }
  }

  if (dToPlayer < stopNearPlayerDist) {
    const facePlayerAng = Math.atan2(playerPos.x - curX, playerPos.z - curZ);
    actor.heading = lerpAngle(actor.heading || 0, facePlayerAng, dt * 8.0);
    m.rotation.y = actor.heading;
    if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
      window.applyMiracleNpcLimbAnimation(m, { speed: 0, isMoving: false }, dt);
    }
    return;
  }

  if (actor.waitTimer > 0) {
    actor.waitTimer -= dt;
    if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
      window.applyMiracleNpcLimbAnimation(m, { speed: 0, isMoving: false }, dt);
    }
    if (u.headGroup) u.headGroup.rotation.y = Math.sin(now * 0.003 + actor.phase) * 0.25;
    return;
  }

  const dx = actor.targetX - curX;
  const dz = actor.targetZ - curZ;
  const dist = Math.hypot(dx, dz);

  const pickNewTarget = (shortWait = false) => {
    const ang = Math.random() * Math.PI * 2;
    const r = (0.35 + Math.random() * 0.65) * (actor.radius || 7.0);
    actor.targetX = actor.homeX + Math.cos(ang) * r;
    actor.targetZ = actor.homeZ + Math.sin(ang) * r;
    actor.waitTimer = shortWait ? 0.15 : (0.7 + Math.random() * 1.4);
  };

  if (dist < 0.45) {
    pickNewTarget(false);
    return;
  }

  const step = Math.min(dist, (actor.speed || 1.8) * dt);
  const nx = curX + (dx / dist) * step;
  const nz = curZ + (dz / dist) * step;
  const ny = getMiracleOpenWorldGroundHeight(nx, nz);

  if (ny < -0.25 || nx > 103 || nz < -103 || nz > 103 || !isSpawnSpotClear(nx, nz, 0.55) || ((window.isMiracleMultiplayerMode || actor.isPackDonkey) && !isMiracleNpcPointClear(nx, nz, 0.55))) {
    pickNewTarget(true);
    return;
  }

  m.position.set(nx, ny, nz);
  const desiredAng = Math.atan2(dx, dz);
  actor.heading = lerpAngle(actor.heading || desiredAng, desiredAng, dt * 8.5);
  m.rotation.y = actor.heading;

  const actualSpd = Math.hypot(nx - curX, nz - curZ) / Math.max(0.001, dt);
  if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
    window.applyMiracleNpcLimbAnimation(m, { speed: actualSpd, isMoving: actualSpd > 0.12, strideFactor: 1.65 }, dt);
  }
}
window.updateMiracleActorWalkAI = updateMiracleActorWalkAI;

function findSafeOpenWorldOutdoorPoint(tx, tz, pad = 1.25) {
  const clampX = Math.max(-88, Math.min(96, tx));
  const clampZ = Math.max(-96, Math.min(96, tz));
  if (typeof isMiracleNpcPointClear === 'function' && isMiracleNpcPointClear(clampX, clampZ, pad)) {
    return { x: clampX, z: clampZ };
  }
  for (let r = 1.5; r <= 12.0; r += 1.5) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const nx = Math.max(-88, Math.min(96, clampX + Math.cos(ang) * r));
      const nz = Math.max(-96, Math.min(96, clampZ + Math.sin(ang) * r));
      if (typeof isMiracleNpcPointClear === 'function' && isMiracleNpcPointClear(nx, nz, pad)) {
        return { x: nx, z: nz };
      }
    }
  }
  return { x: clampX, z: clampZ };
}
window.findSafeOpenWorldOutdoorPoint = findSafeOpenWorldOutdoorPoint;

// -------------------------------------------------------------------------
// 9. 오픈월드 메인 진입 & 프레임 업데이트 루프
// -------------------------------------------------------------------------
function saveSafeOpenWorldReturnPosition(spotX, spotZ) {
  let dx = playerPos.x - spotX;
  let dz = playerPos.z - spotZ;
  const len = Math.hypot(dx, dz);
  if (len < 0.1) {
    dx = 0;
    dz = 1;
  } else {
    dx /= len;
    dz /= len;
  }
  const isCandidateValid = (cx, cz) => {
    if (cx < -114.0 || cx > 100.0 || cz < -100.0 || cz > 100.0) return false;
    const shoreX = (typeof window.getMiracleWestShoreLineX === 'function') ? window.getMiracleWestShoreLineX(cz) : -92.0;
    if (cx < shoreX + 2.2) return false;
    const gy = getMiracleOpenWorldGroundHeight(cx, cz);
    if (gy < -0.25) return false;
    if (typeof isSpawnSpotClear === 'function' && !isSpawnSpotClear(cx, cz, 0.9)) return false;
    if (typeof isMiracleNpcPointClear === 'function' && !isMiracleNpcPointClear(cx, cz, 0.9)) return false;
    if (typeof canMoveTo === 'function' && !canMoveTo(cx, cz, gy, true)) return false;
    return true;
  };
  let rx = THREE.MathUtils.clamp(spotX + dx * 5.2, -114.0, 100.0);
  let rz = THREE.MathUtils.clamp(spotZ + dz * 5.2, -100.0, 100.0);
  let chosen = null;
  if (isCandidateValid(rx, rz)) {
    chosen = { x: rx, z: rz };
  }
  if (!chosen) {
    const baseAng = Math.atan2(dz, dx);
    for (const rad of [5.4, 7.2]) {
      for (let i = 0; i < 8 && !chosen; i++) {
        const ang = baseAng + (i * Math.PI * 2) / 8;
        const cx = THREE.MathUtils.clamp(spotX + Math.cos(ang) * rad, -114.0, 100.0);
        const cz = THREE.MathUtils.clamp(spotZ + Math.sin(ang) * rad, -100.0, 100.0);
        if (isCandidateValid(cx, cz)) {
          chosen = { x: cx, z: cz };
        }
      }
    }
  }
  if (!chosen && typeof findSafeOpenWorldOutdoorPoint === 'function') {
    const fallbackPt = findSafeOpenWorldOutdoorPoint(rx, rz, 1.35);
    chosen = { x: fallbackPt.x, z: fallbackPt.z };
  }
  if (chosen) {
    rx = chosen.x;
    rz = chosen.z;
  }
  const ry = getMiracleOpenWorldGroundHeight(rx, rz);
  miracleSavedOpenWorldPos.set(rx, ry, rz);
  miracleSavedOpenWorldYaw = cameraYaw;
}

function buildMiracleOpenWorld(restoreSavedPos = false, opts = {}) {
  clearWorld();
  ensureMiracleCustomUI();
  const wf = document.getElementById('white-fade');
  const bf = document.getElementById('black-fade');
  const s1Ui = document.getElementById('miracle-s1-ui');
  if (wf) wf.style.opacity = '0';
  if (bf) bf.style.opacity = '0';
  if (s1Ui) s1Ui.classList.add('hidden');
  loadMiracleNotebookProgress();
  miracleSubMode = 'openworld';
  miracleActiveMiniState = {};
  miracleActiveMinigameId = null;
  miracleActiveFieldEvent = null;
  miracleAmbientProps = [];
  window.miracleBuildingBounds = [];
  window.miracleRooftopSpawnSpots = [];
  window.miracleGrowingFields = [];
  window.miracleMustardShrubs = [];
  window.miracleWorldTreePositions = [];
  window.miracleZacchaeusGroveTrees = [];
  window.miracleReturningNpcs = [];
  window.miracleHarvestNodes = [];
  window.miracleRockHouseBuilt = false;
  window.miracleRockHouseMesh = null;
  window.miracleSandRuinsBuilt = false;
  window.miracleSandRuinsMesh = null;
  window.miracleMustardTreeGrown = false;
  window.miracleMustardClearedForReplay = false;
  if (window.miracleOpenWorldIntroFlyover) {
    window.miracleOpenWorldIntroFlyover.active = false;
    window.miracleOpenWorldIntroFlyover.timer = 0;
    window.miracleOpenWorldIntroFlyover.doneCallback = null;
  }
  if (typeof window.hideMiracleMissionStatusUI === 'function') window.hideMiracleMissionStatusUI();

  scene.background = new THREE.Color(miracleIsPostResurrection ? 0x60a5fa : 0x7dd3fc);
  scene.fog = new THREE.Fog(miracleIsPostResurrection ? 0xbae6fd : 0xbae6fd, 125, 360);

  const isMpWorld = Boolean(window.isMiracleMultiplayerMode);
  buildSoftLowPolyWorldTerrain();
  buildMiracleRegionalLandmarks();
  buildMiracleRoadsideVillagesAndForests();
  if (!isMpWorld) {
    spawnMiracleMainStageSpots();
    spawnMiracleOptionalEventSpots();
    spawnMiracleRumorNpcs();
  } else {
    miracleStageSpots = [];
    miracleEventSpots = [];
    miracleRumorNpcs = [];
  }

  // 씨 뿌리기 미션 모든 단계 완료 후 심은 곡식 밭만 복원 (미완료 시 자동 성장 방지 · 온라인 마을 제외!)
  loadMiracleSowerHistoryFromStorage();
  if (!isMpWorld && Array.isArray(window.miracleSowerHistory) && window.miracleSowerHistory.length > 0) {
    window.miracleSowerHistory.forEach(item => {
      if (item && item.allStepsCompleted === true) {
        const elapsedSec = Math.max(0, (Date.now() - (item.plantedAt || Date.now())) / 1000);
        spawnPersistentSowerGrowingField(item.x, item.z, elapsedSec);
      }
    });
  }

  // 부활 이후 갈릴리 바닷가 아침식사 미션 완료 후 남은 불꺼진 모닥불(숯이 된 나무·재) 영구 복원!
  window.miracleBurntCampfireMeshes = [];
  loadMiracleBurntCampfiresFromStorage();
  if (!isMpWorld && Array.isArray(window.miracleBurntCampfires) && window.miracleBurntCampfires.length > 0) {
    window.miracleBurntCampfires.forEach(cf => {
      spawnPersistentBurntCampfire(cf.x, cf.z, false);
    });
  }

  // 반석 위의 집(par_builder) 영구 복원 (스테이지 전환·재입장 후에도 유지!)
  // 반석 위의 집(par_builder) · 모래 집 붕괴 잔해 · 겨자씨 나무(par_mustard) 영구 복원 (스테이지 밤 전환·재입장 후에도 유지!)
  const hasBuilderDone =
    (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds.has('par_builder')) ||
    (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds.has('par_builder'));
  if (!isMpWorld && hasBuilderDone) {
    const bSpot = Array.isArray(miracleEventSpots) ? miracleEventSpots.find(s => s && s.id === 'par_builder') : null;
    const rx = (bSpot ? bSpot.x : MIRACLE_COASTAL_BUILDER_NPC.x) + (bSpot && bSpot.targetOffset ? bSpot.targetOffset.x : 5);
    const rz = (bSpot ? bSpot.z : MIRACLE_COASTAL_BUILDER_NPC.z) + (bSpot && bSpot.targetOffset ? bSpot.targetOffset.z : 11);
    const sx = (bSpot && bSpot.sandSitePos) ? bSpot.sandSitePos.x : MIRACLE_COASTAL_SAND_SITE.x;
    const sz = (bSpot && bSpot.sandSitePos) ? bSpot.sandSitePos.z : MIRACLE_COASTAL_SAND_SITE.z;
    if (window.miracleCurrentBedrockMesh && window.miracleCurrentBedrockMesh.userData && typeof window.miracleCurrentBedrockMesh.userData.setFlattened === 'function') {
      window.miracleCurrentBedrockMesh.userData.setFlattened(true, 1.0);
    }
    spawnPersistentRockHouse(rx, rz);
    spawnPersistentSandHouseRuins(sx, sz);
    if (bSpot) bSpot._houseBuilt = true;
  }

  // 겨자씨 비유(par_mustard) 실시간 성장 관목 영구 복원 (플레이어별 분리 저장 · 첫 시작 자동 성장 방지 · 미션 재시작 전까지 유지)
  loadMiracleMustardHistoryFromStorage();
  const hasMustardDone =
    (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds.has('par_mustard')) ||
    (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds.has('par_mustard'));
  const mSpot = Array.isArray(miracleEventSpots) ? miracleEventSpots.find(s => s && s.id === 'par_mustard') : null;
  if (!isMpWorld) {
    if (!hasMustardDone) {
      // 아직 겨자씨 미션을 완료한 적 없는 첫 시작: 나무 생성 금지 및 잔여 로컬 기록 정리
      window.miracleMustardHistory = [];
      window.miracleMustardClearedForReplay = false;
      window.miracleMustardTreeGrown = false;
      try { localStorage.removeItem(getMiracleMustardStorageKey()); } catch (e) {}
      if (mSpot) mSpot._treeGrown = false;
    } else if (window.miracleMustardClearedForReplay) {
      // 미션을 다시 시작하여 초기화한 뒤 아직 재완료 전: 기존 나무를 되살리지 않음
      window.miracleMustardTreeGrown = false;
      if (mSpot) mSpot._treeGrown = false;
    } else if (Array.isArray(window.miracleMustardHistory) && window.miracleMustardHistory.length > 0) {
      window.miracleMustardHistory.forEach(item => {
        if (item && item.allStepsCompleted === true) {
          const elapsedSec = Math.max(0, (Date.now() - (item.plantedAt || Date.now())) / 1000);
          spawnPersistentMustardShrub(item.x, item.z, elapsedSec);
        }
      });
      if (mSpot) mSpot._treeGrown = true;
    } else {
      // 구버전에서 이미 완료해 둔 플레이어 1회 마이그레이션 복원 (이후 재시작 전까지 계속 유지)
      const mx = (mSpot ? mSpot.x : 42) + (mSpot && mSpot.targetOffset ? mSpot.targetOffset.x : 4);
      const mz = (mSpot ? mSpot.z : -20) + (mSpot && mSpot.targetOffset ? mSpot.targetOffset.z : 0);
      window.miracleMustardHistory = [{
        x: mx,
        z: mz,
        plantedAt: Date.now() - MIRACLE_MUSTARD_GROW_DURATION_SEC * 1000,
        allStepsCompleted: true
      }];
      saveMiracleMustardHistoryToStorage();
      spawnPersistentMustardShrub(mx, mz, MIRACLE_MUSTARD_GROW_DURATION_SEC);
      if (mSpot) mSpot._treeGrown = true;
    }
  }

  currentMapRectBounds = {
    minX: -120.0,
    maxX:  105.5,
    minZ: -105.5,
    maxZ:  105.5
  };

  if (restoreSavedPos && miracleSavedOpenWorldPos) {
    playerPos.copy(miracleSavedOpenWorldPos);
    playerPos.y = getMiracleOpenWorldGroundHeight(playerPos.x, playerPos.z);
    cameraYaw = miracleSavedOpenWorldYaw;
    cameraTargetYaw = miracleSavedOpenWorldYaw;
  } else {
    const startX = 0, startZ = -56;
    playerPos.set(startX, getMiracleOpenWorldGroundHeight(startX, startZ), startZ);
    cameraYaw = 0;
    cameraTargetYaw = 0;
  }

  const nowTs = performance.now();
  miracleStageSpots.forEach(sp => {
    const d = Math.hypot(playerPos.x - sp.pos.x, playerPos.z - sp.pos.z);
    if (d < 4.8) {
      sp._requireLeaveZone = true;
      sp._prompted = nowTs;
    }
  });
  miracleEventSpots.forEach(ev => {
    const d = Math.hypot(playerPos.x - ev.pos.x, playerPos.z - ev.pos.z);
    if (d < 4.8) {
      ev._requireLeaveZone = true;
      ev._prompted = nowTs;
    }
  });

  lastGroundedY = playerPos.y;
  playerVelY = 0;
  isGrounded = true;
  playerFacing = Math.PI;
  rebuildPlayerAppearance();
  snapCameraToPlayer();
  updateMiracleNotebookHudBadge();
  updateStageHUD();

  isTimeAttackActive = false;
  const owTimerBox = document.getElementById('hud-timer-box');
  if (owTimerBox) { owTimerBox.classList.add('hidden'); owTimerBox.classList.remove('flex'); }

  const isOpeningIntroOrPreview = Boolean(
    window.__isBuildingOpeningPreview ||
    window.__ep4OpeningVideoActive ||
    (window.miracleOpenWorldIntroFlyover && window.miracleOpenWorldIntroFlyover.active) ||
    (typeof MiracleGuideUI !== 'undefined' && MiracleGuideUI && MiracleGuideUI.suppressedDuringIntro)
  );
  const hudTopEl = document.getElementById('hud-top');
  if (!isOpeningIntroOrPreview && (restoreSavedPos || (hudTopEl && !hudTopEl.classList.contains('hidden')))) {
    if (typeof setInGameHudControlsVisible === 'function') {
      setInGameHudControlsVisible(true);
    } else {
      const joyEl = document.getElementById('joystick-zone');
      const camEl = document.getElementById('cam-bottom-bar');
      const actEl = document.getElementById('action-zone');
      if (joyEl) joyEl.style.display = 'block';
      if (camEl) camEl.style.display = 'flex';
      if (actEl) actEl.style.display = 'flex';
    }
    if (typeof syncOverlayModalBodyClass === 'function') {
      syncOverlayModalBodyClass();
    }
  }

  if (!isOpeningIntroOrPreview && !(opts && opts.skipOggPlay) && typeof playMiracleOpenWorldOgg === 'function') {
    playMiracleOpenWorldOgg();
  }
  // 중풍병자 미션(ev_paralytic) 완료 후 뚫린 지붕 영구 유지 (재입장·새로고침 시에도 개방 상태 유지!)
  const hasParalyticDone =
    (typeof miracleCompletedMissionIds !== 'undefined' && miracleCompletedMissionIds.has('ev_paralytic')) ||
    (typeof miracleCollectedIds !== 'undefined' && miracleCollectedIds.has('mir_paralytic'));
  if (hasParalyticDone && window.miracleParalyticHouseInfo && typeof window.miracleParalyticHouseInfo.setRoofOpened === 'function') {
    window.miracleParalyticHouseInfo.setRoofOpened(true);
  }
  if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.onOpenWorldBuilt === 'function') {
    window.MiracleMultiplayer.onOpenWorldBuilt();
  }
}

window.returnToMiracleOpenWorld = function () {
  isTimeAttackActive = false;
  const timerBox = document.getElementById('hud-timer-box');
  if (timerBox) timerBox.classList.add('hidden');
  const wf = document.getElementById('white-fade');
  const bf = document.getElementById('black-fade');
  const s1Ui = document.getElementById('miracle-s1-ui');
  if (wf) wf.style.opacity = '0';
  if (bf) bf.style.opacity = '0';
  if (s1Ui) s1Ui.classList.add('hidden');
  buildMiracleOpenWorld(true, { skipOggPlay: true });
  if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
  if (typeof syncOverlayModalBodyClass === 'function') syncOverlayModalBodyClass();
  startStageBgm(currentStage);
};

function updateMiracleOpenWorldFrame(dt, now) {
  positionMiracleLeftHudBelowTopBar();

  // [오프닝 영상 직후] 탑뷰 전체 조망 → 마을 상공 비행 → 캐릭터 시선 하강 플라이오버 진행
  if (window.miracleOpenWorldIntroFlyover && window.miracleOpenWorldIntroFlyover.active) {
    window.miracleOpenWorldIntroFlyover.timer += dt;
    if (typeof applyCoreCameraByMode === 'function') applyCoreCameraByMode();
    
    // 기본 시간을 5.4초에서 8.5초로 변경
    if (window.miracleOpenWorldIntroFlyover.timer >= (window.miracleOpenWorldIntroFlyover.duration || 8.5)) {
      const doneCb = window.miracleOpenWorldIntroFlyover.doneCallback;
      window.miracleOpenWorldIntroFlyover.active = false;
      window.miracleOpenWorldIntroFlyover.doneCallback = null;
      
      // 연출이 자연스럽게 종료되면 SKIP 버튼도 함께 숨김 처리
      const skipWrap = document.getElementById('ep4-flyover-skip-wrap');
      if (skipWrap) skipWrap.classList.add('hidden');

      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
      if (typeof doneCb === 'function') doneCb();
    }
  }

  if (typeof updateMiracleDynamicSun === 'function') {
    updateMiracleDynamicSun(dt, now);
  }

  const worldRad = window.MIRACLE_EXP_LIMIT || 152;
  miracleAmbientProps.forEach(p => {
    if (p.kind === 'boat' && p.mesh) {
      p.mesh.position.y = p.baseY + Math.sin(now * 0.003 + p.phase) * 0.14;
      p.mesh.rotation.z = Math.sin(now * 0.0025 + p.phase) * 0.05;
    } else if (p.kind === 'cloud' && p.mesh && p.speed) {
      const cloudLimit = worldRad + 25;
      const cloudSpan = cloudLimit * 2;
      p.mesh.position.x += p.speed * dt;
      if (p.mesh.position.x > cloudLimit) {
        p.mesh.position.x -= cloudSpan;
      }
    }
  });

  miracleWanderingActors.forEach(actor => {
    updateMiracleActorWalkAI(actor, dt, now, 2.8);
  });

  if (typeof updateIrregularKneeLightAura === 'function') {
    miracleEventSpots.forEach((ev, idx) => {
      if (ev.kneeAura) {
        updateIrregularKneeLightAura(ev.kneeAura, now, idx);
      }
    });
  }

  // 하늘을 날아다니는 소프트 로우 폴리곤 새 비행 & 날갯짓 시뮬레이션
  if (Array.isArray(window.miracleSkyBirds) && window.miracleSkyBirds.length > 0) {
    const tSec = now * 0.001;
    for (let i = 0; i < window.miracleSkyBirds.length; i++) {
      const b = window.miracleSkyBirds[i];
      if (!b || !b.mesh) continue;
      b.angle += dt * b.speed;
      const nx = b.cx + Math.cos(b.angle) * b.radX;
      const nz = b.cz + Math.sin(b.angle) * b.radZ;
      const ny = b.baseY + Math.sin(b.angle * 2.0 + b.phase) * b.bobAmp;
      // 진행 접선 벡터로 정확한 기수(머리) 방향 계산
      const vx = -Math.sin(b.angle) * b.radX * b.speed;
      const vz =  Math.cos(b.angle) * b.radZ * b.speed;
      b.mesh.position.set(nx, ny, nz);
      b.mesh.rotation.y = Math.atan2(vx, vz);
      // 선회 방향에 맞춘 자연스러운 날개 기울기(Bank)
      b.mesh.rotation.z = (b.speed > 0 ? -0.16 : 0.16) + Math.sin(tSec * 1.4 + b.phase) * 0.06;

      // 몇 번 퍼덕인 뒤 잠시 활공하는 자연스러운 날갯짓 사이클
      const glideMod = Math.sin(tSec * 1.1 + b.phase) > -0.35 ? 1.0 : 0.18;
      const flap = Math.sin(tSec * b.flapSpeed + b.phase) * 0.58 * glideMod;
      if (b.mesh.userData && b.mesh.userData.wingL && b.mesh.userData.wingR) {
        b.mesh.userData.wingL.rotation.z = flap;
        b.mesh.userData.wingR.rotation.z = -flap;
      }
    }
  }

  // 씨 뿌리기 미션 완료 후 시간이 지나며 점점 자라나는 곡식 실시간 업데이트
  updateMiracleGrowingFields(dt, now);
  // 겨자씨 미션 완료 후 시간이 지나며 굵은 줄기·넓은 잎·노란 꽃 관목으로 자라나는 식물 실시간 업데이트
  updateMiracleMustardShrubs(dt, now);

  // 미션 완료 후 제자리로 직접 걸어 돌아가는 NPC(수가성 여인·엠마오 제자) 실시간 보행 업데이트
  updateMiracleReturningNpcs(dt, now);

  // 온라인 멀티플레이 동기화 & 협동 반석위의 집 채집/건축 업데이트
  if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.updateFrame === 'function') {
    window.MiracleMultiplayer.updateFrame(dt, now);
  }

  // 대화창이 열려있으면 필드 이벤트 진행 중지
  if (miracleDialogState.active) return;

  if (miracleActiveFieldEvent) {
    updateMiracleFieldEventFrame(dt, now);
  }

  // 대화창을 닫은 직후(1.8초 이내)에는 다른/같은 캐릭터 대화가 곧바로 다시 열리지 않도록 전역 쿨타임 보호
  const dialogGraceReady = (now - (miracleDialogState.lastClosedAt || 0)) >= 1800;

  const isMpModeNow = Boolean(window.isMiracleMultiplayerMode);
  const allUnlocked = (typeof isMiracleAllStagesUnlocked === 'function' && isMiracleAllStagesUnlocked());
  const activeStageNum = getNextActiveMainStageNumber();
  const isStage3Cleared = !isMpModeNow && Boolean(allUnlocked || miracleMainStagesCleared[3] || miracleMainStagesCleared[4] || miracleIsPostResurrection);
  const isFieldMissionActive = Boolean(miracleActiveFieldEvent);
  let currentActiveStageSpot = null;

  // [이전 스테이지 클리어 확인 동기화 보완 + 미션 중 타 스테이지 진입 불가 & 머리 위 태그 일시 해제 + 2회차 전체 해금]
  if (!isMpModeNow) miracleStageSpots.forEach((sp, idx) => {
    // 스테이지 4 무덤 앞을 지키는 여인(막달라 마리아) 3D 모델·태그·상호작용은 스테이지 3 클리어(또는 2회차 전체해금) 전까지 숨김
    if (sp.stageNum === 4 && !isStage3Cleared) {
      if (sp.group) sp.group.visible = false;
      if (sp.label) sp.label.style.opacity = '0';
      return;
    }
    if (sp.stageNum === 4 && sp.group && !sp.group.visible) {
      sp.group.visible = true;
    }

    if (sp.beam && sp.beam.visible) {
      const pulse = 1.0 + Math.sin(now * 0.004 + idx) * 0.15;
      sp.beam.scale.set(pulse, 1, pulse);
    }

    if (sp.stageNum === activeStageNum) {
      currentActiveStageSpot = sp;
    }

    const d = Math.hypot(playerPos.x - sp.pos.x, playerPos.z - sp.pos.z);

    if (sp.npcMesh && d < 9.0) {
      const targetAng = Math.atan2(playerPos.x - sp.pos.x, playerPos.z - sp.pos.z);
      sp.npcMesh.rotation.y = lerpAngle(sp.npcMesh.rotation.y, targetAng, dt * 6.0);
    }

    // 오픈월드 미션 진행 중일 때는 모든 메인 스테이지 머리 위 태그 일시 해제 & 진입 차단
    if (isFieldMissionActive) {
      if (sp.label) sp.label.style.opacity = '0';
      return;
    }

    updateWorldLabelPos(sp.label, sp.pos, d < MIRACLE_TAG_DIST_SPOT, 2.20, 8);

    if (sp._requireLeaveZone) {
      if (d > 4.4) sp._requireLeaveZone = false;
      return;
    }

    if (dialogGraceReady && d < 3.3 && (!sp._prompted || now - sp._prompted > 6500)) {
      sp._prompted = now;
      sp._requireLeaveZone = true;

      const launchThisStage = () => {
        saveSafeOpenWorldReturnPosition(sp.x, sp.z);
        if (sp.stageNum === 5 && typeof startMiracleAscensionEnding === 'function') {
          startMiracleAscensionEnding();
        } else if (typeof enterMiracleMainStage === 'function') {
          enterMiracleMainStage(sp.stageNum);
        }
      };

      // 승천 이후 다시 감람산 언덕(제자들)에 다가온 경우 → 승천 이후 상태의 엔딩 세상 열기!
      if (sp.stageNum === 5 && miracleAscensionSeen) {
        if (typeof miracleCollectedIds !== 'undefined' && !miracleCollectedIds.has('wd_matt2820') && typeof unlockMiracleNotebookEntry === 'function') {
          unlockMiracleNotebookEntry('wd_matt2820', false);
        }
        openMiracleDialog({
          sourceRef: sp,
          speaker: sp.introSpeaker,
          category: 'story',
          text: sp.introText,
          audioUrl: sp.audioUrl,
          showCancel: true,
          cancelText: '오픈월드 계속 둘러보기 ✕',
          btnText: '☁️ 승천 이후 엔딩 세상 보기 ▶',
          onConfirm: launchThisStage
        });
      } else if (sp.cleared) {
        openMiracleDialog({
          sourceRef: sp,
          speaker: sp.introSpeaker,
          category: 'greeting',
          text: sp.greetingText || `"반가워요! 함께 완수했던 메인 스테이지 ${sp.stageNum}의 감동이 아직도 생생하네요!"`,
          audioUrl: sp.greetingAudioUrl, // <== 이 줄을 추가하세요! (다시 만났을 때 음성)
          btnText: '반갑게 인사 나누기 👋',
          replayText: `🔄 스테이지 ${sp.stageNum} 다시하기`,
          onReplay: launchThisStage
        });
      } else if (!allUnlocked && sp.stageNum > activeStageNum) {
        openMiracleDialog({
          sourceRef: sp,
          speaker: sp.introSpeaker,
          category: 'story',
          text: `"아직 앞선 여정이 남아 있어요! 먼저 빛기둥이 비추고 있는 [메인 스테이지 ${activeStageNum}]을(를) 순서대로 완료하고 오세요!"`,
          voiceKey: 'ep4_stage_locked_01',
          btnText: '네, 순서대로 다녀올게요! ▶'
        });
      } else {
        openMiracleDialog({
          sourceRef: sp,
          speaker: sp.introSpeaker,
          category: 'story',
          text: sp.introText,
          audioUrl: sp.audioUrl, // <== 이 줄을 추가하세요! (처음 만났을 때 음성)
          showCancel: true,
          cancelText: '거절 (나중에 하기) ✕',
          btnText: sp.stageNum === 5 ? '👑 감람산 승천·재림 언약 보기 ▶' : `🚀 메인 스테이지 ${sp.stageNum} 시작하기 ▶`,
          onConfirm: launchThisStage,
          onCancel: () => {
            sp._prompted = performance.now();
            showToast('✋ 스테이지 입장을 보류했어요. 오픈월드를 더 둘러본 뒤 언제든 다시 오세요!');
          }
        });
      }
    }
  });

  if (!isMpModeNow) miracleEventSpots.forEach((ev) => {
    const d = Math.hypot(playerPos.x - ev.pos.x, playerPos.z - ev.pos.z);

    const isWalkingHomeNpc = Array.isArray(window.miracleReturningNpcs) && window.miracleReturningNpcs.some(rn => rn.mesh === ev.npcMesh);
    const isRunningMessenger = Boolean(
      isFieldMissionActive &&
      miracleActiveFieldEvent.spot === ev &&
      ((miracleActiveFieldEvent.messenger && miracleActiveFieldEvent.messenger.reusedSpotNpc) ||
       (Array.isArray(miracleActiveFieldEvent.reusedEscortNpcs) && miracleActiveFieldEvent.reusedEscortNpcs.length > 0))
    );
    if (ev.npcMesh && !isRunningMessenger && !isWalkingHomeNpc && d < 8.5) {
      const targetAng = Math.atan2(playerPos.x - ev.pos.x, playerPos.z - ev.pos.z);
      ev.npcMesh.rotation.y = lerpAngle(ev.npcMesh.rotation.y, targetAng, dt * 6.0);
    }

    // 미션 진행 중일 때는 다른 모든 미션 NPC의 머리 위 태그 일시 해제 & 진입 차단
    if (isFieldMissionActive && miracleActiveFieldEvent.spot !== ev) {
      if (ev.label) ev.label.style.opacity = '0';
      return;
    }

    updateWorldLabelPos(ev.label, ev.pos, !isFieldMissionActive && d < MIRACLE_TAG_DIST_SPOT, 2.20, 8);

    if (ev._requireLeaveZone) {
      if (d > 4.4) ev._requireLeaveZone = false;
      return;
    }

    if (
      dialogGraceReady &&
      !isFieldMissionActive &&
      d < 3.0 &&
      (!ev._prompted || now - ev._prompted > 6500)
    ) {
      ev._prompted = now;
      ev._requireLeaveZone = true;

      if (ev.completed) {
        openMiracleDialog({
          sourceRef: ev,
          speaker: ev.speaker,
          category: 'greeting',
          text: ev.greetingText || `"샬롬! 아까 함께 나누었던 은혜로운 이야기를 기억하고 계시군요! 반가워요!"`,
          voiceKey: ev.greetingVoiceKey || (ev.id ? `${ev.id}_03` : null),
          btnText: '반갑게 인사 나누기 👋',
          replayText: '🔄 미션 다시하기',
          onReplay: () => {
            startMiracleFieldEvent(ev);
          }
        });
      } else {
        openMiracleDialog({
          sourceRef: ev,
          speaker: ev.speaker,
          category: ev.category,
          text: ev.introText,
          voiceKey: ev.introVoiceKey || (ev.id ? `${ev.id}_01` : null),
          showCancel: true,
          cancelText: '거절 (나중에 하기) ✕',
          btnText: '🙌 미션 수락하기!',
          onConfirm: () => {
            startMiracleFieldEvent(ev);
          },
          onCancel: () => {
            ev._prompted = performance.now();
            showToast('✋ 미션을 거절했어요. 준비되면 언제든 다시 말을 걸어 주세요!');
          }
        });
      }
    }
  });

  if (!isMpModeNow) miracleRumorNpcs.forEach((rn) => {
    updateMiracleActorWalkAI(rn, dt, now, 3.4);
    rn.pos.set(rn.mesh.position.x, rn.mesh.position.y + 0.5, rn.mesh.position.z);

    const d = Math.hypot(playerPos.x - rn.pos.x, playerPos.z - rn.pos.z);
    // 수첩 수집 상태가 다른 이벤트로 갱신된 경우에도 머리 위 라벨을 [수집한 소문/말씀/목격담]으로 즉시 동기화
    const isAlreadyCollected = Boolean(rn.talked || (rn.nbId && miracleCollectedIds.has(rn.nbId)));
    if (isAlreadyCollected && !rn._collectedLabelApplied) {
      rn._collectedLabelApplied = true;
      rn.talked = true;
      if (rn.label) {
        const prefix = rn.cat === 'word' ? '✅ 수집한 말씀' : (rn.cat === 'eyewitness' ? '✅ 수집한 목격담' : '✅ 수집한 소문');
        rn.label.innerHTML = `${prefix} · ${rn.speaker}`;
      }
    }

    // 미션 진행 중에는 소문/말씀 NPC 태그도 일시 해제하여 혼란 방지
    if (isFieldMissionActive) {
      if (rn.label) rn.label.style.opacity = '0';
      return;
    }

    updateWorldLabelPos(rn.label, rn.pos, d < MIRACLE_TAG_DIST_NPC, 2.18, 8);

    if (rn._requireLeaveZone) {
      if (d > 4.2) rn._requireLeaveZone = false;
      return;
    }

    // 대화 종료 후 충분한 쿨타임(9초) + 일정 거리 이상 이탈 후 다시 다가왔을 때만 대화 재오픈
    if (dialogGraceReady && d < 2.5 && (!rn._prompted || now - rn._prompted > 9000)) {
      rn._prompted = now;
      rn._requireLeaveZone = true;
      const wasCollected = isAlreadyCollected;
      rn.talked = true;
      rn._collectedLabelApplied = true;

      const collectedBadgeText = rn.cat === 'word'
        ? '✅ 수집한 말씀 (탐험수첩에 기록됨)'
        : (rn.cat === 'eyewitness' ? '✅ 수집한 목격담 (탐험수첩에 기록됨)' : '✅ 수집한 소문 (탐험수첩에 기록됨)');
      if (rn.label) {
        const prefix = rn.cat === 'word' ? '✅ 수집한 말씀' : (rn.cat === 'eyewitness' ? '✅ 수집한 목격담' : '✅ 수집한 소문');
        rn.label.innerHTML = `${prefix} · ${rn.speaker}`;
      }

      openMiracleDialog({
        sourceRef: rn,
        speaker: rn.speaker,
        category: rn.cat,
        badgeLabel: wasCollected ? collectedBadgeText : undefined,
        badgeCls: wasCollected ? 'bg-emerald-200 text-emerald-950' : undefined,
        notebookId: rn.nbId,
        extraNotebookIds: rn.extraNbIds,
        text: rn.text,
        voiceKey: rn.voiceKey || (rn.nbId ? `${rn.nbId}_01` : null),
        quiz: (wasCollected || currentMode === 'kinder') ? null : rn.quiz,
        btnText: wasCollected ? '✅ 확인 (수첩에 보관됨) ▶' : '📖 수첩에 적어두기'
      });
    }
  });

  // 현재 목표 좌표(가장 가까운 미수집 아이템 · 미션 목적지 · 다음 메인 스테이지) 계산 → 화살표 & 소년반 미니 나침반 연동!
  let guideTarget = null;
  let navLabel = '';
  let navIs2F = false;
  if (miracleActiveFieldEvent) {
    const fe = miracleActiveFieldEvent;
    const ev = fe.spot;
    const pickNearest = (list) => {
      let best = null, bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (!it || it.done) continue;
        const dd = Math.hypot(it.pos.x - playerPos.x, it.pos.z - playerPos.z);
        if (dd < bestD) { bestD = dd; best = it; }
      }
      return best;
    };
    if (fe.type === 'collect_deliver') {
      const nearestItem = fe.items ? pickNearest(fe.items) : null;
      if (nearestItem) {
        guideTarget = nearestItem.pos;
        navLabel = (ev.itemLabel || '미션 물품').replace(/^[^\s]+\s*/, '');
        navIs2F = Boolean(nearestItem.isRooftop);
      } else if (fe.targetZone) {
        guideTarget = fe.targetZone.pos;
        navLabel = ev.deliverToUpperRoom ? '2층 다락방' : (ev.deliverToInnBed ? '여관 병상' : '전달 지점');
        navIs2F = Boolean(ev.deliverToUpperRoom);
      }
    } else if (fe.type === 'sower_farm' && fe.sowerState) {
      const sf = fe.sowerState;
      if (sf.phase === 'collect_seeds') {
        const nearestSeed = pickNearest(sf.seedBaskets || []);
        if (nearestSeed) {
          guideTarget = nearestSeed.pos;
          navLabel = '씨앗 바구니';
          navIs2F = Boolean(nearestSeed.isRooftop);
        }
      }
      if (!guideTarget) {
        guideTarget = new THREE.Vector3(sf.fx, sf.fy, sf.fz);
        navLabel = sf.areaName || '산기슭 밭';
      }
    } else if (fe.type === 'mustard_grow' && fe.mustardState) {
      const ms = fe.mustardState;
      if (ms.phase === 'find_seed' && ms.seedObj) {
        guideTarget = ms.seedObj.pos;
        navLabel = '아주 작은 겨자씨';
      } else if (ms.phase === 'find_water' && ms.waterObj) {
        guideTarget = ms.waterObj.pos;
        navLabel = '맑은 물 항아리';
      } else {
        guideTarget = new THREE.Vector3(ms.fx, ms.fy, ms.fz);
        navLabel = '겨자씨 흙밭';
      }
    } else if (fe.type === 'follow_messenger' && fe.messenger && fe.messenger.mesh) {
      guideTarget = fe.messenger.mesh.position;
      navLabel = '수가성 여인';
    } else if (fe.type === 'chase_sheep' && fe.sheepState && fe.sheepState.mesh) {
      guideTarget = fe.sheepState.mesh.position;
      navLabel = '잃어버린 양';
    } else if (fe.type === 'breakfast_fish_cook') {
      guideTarget = fe.targetZone ? fe.targetZone.pos : null;
      navLabel = '바닷가 모닥불';
    } else if (fe.type === 'builder_storm' && fe.builderState) {
      const bs = fe.builderState;
      if (bs.phase === 'gather_near') {
        const nearestStone = pickNearest(bs.stones || []);
        if (nearestStone) {
          guideTarget = nearestStone.pos;
          navLabel = '건축 자재';
        }
      } else if (bs.phase === 'goto_sand' || bs.phase === 'build_sand') {
        guideTarget = bs.sandPos;
        navLabel = '바닷가 모래 터';
      }
      if (!guideTarget) {
        guideTarget = new THREE.Vector3(bs.rx, bs.ry, bs.rz);
        navLabel = '언덕 위 반석 터';
      }
    } else if (fe.type === 'palm_parade') {
      guideTarget = fe.targetZone ? fe.targetZone.pos : null;
      navLabel = '호산나 성문 앞';
    } else if (fe.type === 'washfeet_service' && fe.washState) {
      const ws = fe.washState;
      if (ws.phase === 'grab_towel' && ws.towelObj) {
        guideTarget = ws.towelObj.pos;
        navLabel = '아마포 수건';
      } else {
        guideTarget = ws.roomCenter;
        navLabel = '2층 다락방';
        navIs2F = true;
      }
    } else if (fe.type === 'samaritan_care' && fe.samaritanState) {
      const ss = fe.samaritanState;
      if (ss.phase === 'escort_to_inn' || ss.phase === 'lay_on_bed') {
        guideTarget = ss.bedPos;
        navLabel = '여관 병상';
      } else {
        guideTarget = ss.travelerPos;
        navLabel = '다친 이웃';
      }
    } else if (fe.type === 'lepers_gratitude' && fe.lepersState) {
      const ls = fe.lepersState;
      if (ls.phase === 'search_ten') {
        const dCenter = Math.hypot(playerPos.x - ls.center.x, playerPos.z - ls.center.z);
        if (ls.hintUnlocked && ls.samaritan && ls.samaritan.mesh) {
          guideTarget = ls.samaritan.mesh.position;
          navLabel = '감사한 사마리아인';
        } else if (dCenter > 15.0) {
          guideTarget = ls.center;
          navLabel = '사마리아 마을 광장';
        } else {
          guideTarget = null;
          navLabel = '';
        }
      } else if (ls.jesusZone) {
        guideTarget = ls.jesusZone.pos;
        navLabel = '예수님';
      }
    } else if (fe.targetZone) {
      guideTarget = fe.targetZone.pos;
      navLabel = (ev.id === 'ev_paralytic')
        ? '집 지붕 위'
        : (ev.randomTreeGoal
          ? '나무 아래'
          : (ev.randomEmmausGoal
            ? '엠마오 식탁'
            : (ev.thomasCutscene ? '부활의 예수님' : '미션 목표')));
      navIs2F = (ev.id === 'ev_paralytic');
    }
  }
  if (!miracleActiveFieldEvent && !guideTarget && currentActiveStageSpot) {
    guideTarget = currentActiveStageSpot.pos;
    navLabel = `스테이지 ${currentActiveStageSpot.stageNum}`;
  } else if (!miracleActiveFieldEvent && !guideTarget && miracleStageSpots.length > 0) {
    const lastSp = miracleStageSpots[miracleStageSpots.length - 1];
    guideTarget = lastSp.pos;
    navLabel = `스테이지 ${lastSp.stageNum}`;
  }

  const isMpMode = Boolean(window.isMiracleMultiplayerMode);
  if (isMpMode) {
    // [멀티플레이 전용] 머리 위 3D 화살표는 숨기고 소년반 내비게이터(방향 나침반 + 거리)를 적용!
    if (guideArrowGroup) guideArrowGroup.visible = false;
    if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.getNavigatorTarget === 'function') {
      const mpNav = window.MiracleMultiplayer.getNavigatorTarget();
      if (mpNav && mpNav.pos) {
        guideTarget = mpNav.pos;
        navLabel = mpNav.label || '반석 집터';
        navIs2F = false;
      }
    }
  }

  if (!isMpMode && guideArrowGroup && guideArrowGroup.visible && guideTarget) {
    const baseFacing = (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing;
    guideArrowGroup.rotation.y = Math.atan2(guideTarget.x - playerPos.x, guideTarget.z - playerPos.z) - baseFacing;
  }

  // [소년반(senior)·타임어택(에피소드4 소년반 동일 구성) 및 멀티플레이 전용 초슬림 미니 나침반/거리 내비게이터]
  if (typeof window.updateMiracleMiniNavigatorUI === 'function') {
    const isSeniorEquiv = (typeof isEffectiveSeniorMode === 'function')
      ? isEffectiveSeniorMode('miracle', currentMode)
      : (currentMode === 'senior' || currentMode === 'timeattack');
    const showMiniNav = ((isSeniorEquiv || isMpMode) && miracleSubMode === 'openworld' && Boolean(guideTarget));
    if (showMiniNav) {
      const dx = guideTarget.x - playerPos.x;
      const dz = guideTarget.z - playerPos.z;
      const distM = Math.round(Math.hypot(dx, dz));
      // cameraYaw 기준 정면(-sinY, -cosY), 우측(+cosY, -sinY) 대비 목표 상대 각도 (0° = 화면 정면 위쪽!)
      const fwdX = -Math.sin(cameraYaw), fwdZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw), rightZ = -Math.sin(cameraYaw);
      const dotFwd = dx * fwdX + dz * fwdZ;
      const dotRight = dx * rightX + dz * rightZ;
      const relDeg = Math.atan2(dotRight, dotFwd) * (180 / Math.PI);
      window.updateMiracleMiniNavigatorUI({
        visible: true,
        deg: relDeg,
        label: navIs2F ? `${navLabel}·2층` : navLabel,
        distText: `${distM}m`
      });
    } else {
      window.updateMiracleMiniNavigatorUI({ visible: false });
    }
  }
}
