// =========================================================================
// [ep3_david_hidden.js] 에피소드 3 숨겨진 스테이지 : 다윗 — 동굴 속의 선택
// - 사무엘상 24장 (엔게디 광야의 동굴)
// - 에피소드 1·2 숨겨진 스테이지 · 에피소드 4와 동일한 소프트 로우 폴리곤(Soft Low-Poly) 무광 클레이 스타일
// - 단일 연속 3D 공간 (동굴 깊은 은신처 ↔ 빛과 그림자의 회랑 ↔ 동굴 입구 ↔ 엔게디 광야 협곡 & 전망 바위)
// - 6단계 흐름:
//   1) 관찰 (observe_soldiers) : 동굴 밖 사울과 횃불 병사들의 접근 확인
//   2) 잠입 (stealth_move)     : 천장 빛·시야 부채꼴을 피해 그림자 은신 이동 (숙이기)
//   3) 정지 (freeze_saul_enter): 사울 왕 입장! 움직임을 멈추고 숨 죽이기
//   4) 체험 (approach_saul → cut_robe): 등 뒤 접근 & 사울의 겉옷 자락 조심스럽게 자르기
//   5) 선택 (moral_choice)     : 공격 기회 vs 용서 (어느 쪽이든 삼상 24:6 절제로 귀결)
//   6) 탈출 & 선포 (escape_cave → proclaim_cutscene → free_explore): 동굴 탈출 · 옷자락 공개 · 결백 선포
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep3_david_hidden = '1.4.0';

window.HIDDEN_STAGE_META = window.HIDDEN_STAGE_META || {};
window.HIDDEN_STAGE_META.david = {
  key: 'david_hidden',
  parentEp: 'david',
  title: '동굴 속의 선택',
  shortLabel: '동굴 속의 선택',
  mapButtonLabel: '숨겨진 스테이지: 동굴 속의 선택',
  icon: '🕯️'
};

window.HIDDEN_STAGE_LAUNCHERS = window.HIDDEN_STAGE_LAUNCHERS || {};
window.HIDDEN_STAGE_LAUNCHERS.david = function () {
  if (typeof window.startDavidHiddenStage === 'function') {
    window.startDavidHiddenStage();
  }
};

window.davidHiddenCutsceneActive = false;

(function () {
  const DAVID_HIDDEN_SCRIPTURE = {
    1: {
      title: '에피소드 3 숨겨진 스테이지 : 다윗 — 동굴 속의 선택',
      desc: '다윗은 사울을 해칠 수 있었지만, 하나님을 경외하는 마음으로 절제하고 용서를 선택했어요.',
      verse: '"내가 손을 들어 여호와의 기름 부음을 받은 내 주를 치는 것은 여호와께서 금하시는 것이니" (사무엘상 24:6)',
      btnText: '🌍 월드맵으로 돌아가기 ▶'
    }
  };

  // 주요 공간 좌표 (북 -Z: 동굴 깊은 곳 / 남 +Z: 동굴 입구 · 엔게디 광야)
  const DAVID_START_POS = { x: 1.8, z: -9.8 };       // 동굴 입구 안쪽 시작 (앞으로 걸어 나가 살펴보는 동선)
  const OBSERVE_SPOT = { x: 0.0, z: -4.2 };          // 입구 밝은 빛 경계 중앙
  const OBSERVE_TRIGGER_Z = -4.6;                    // 앞으로 걸어가 이 구역을 넘으면 바깥 장면 자동 연결
  const ENTRY_SHADOW_POS = { x: 8.0, z: -15.6 };     // 거점 1/3: 동쪽 입구 대형 바위 뒤 엄폐
  const MID_CHECKPOINT_POS = { x: -8.0, z: -22.8 };  // 거점 2/3: 서쪽 중앙 대형 바위 뒤 엄폐
  const INNER_SHADOW_POS = { x: 8.0, z: -32.4 };     // 거점 3/3: 동쪽 안쪽 대형 바위 뒤 엄폐
  const PLAYER_COLLIDE_PAD = 0.44;
  const DEEP_HIDEOUT_POS = { x: 0.0, z: -43.8 };     // 동굴 깊은 은신처 (큰 3연석 바위 뒤 엄폐 지점)
  const STEALTH_CHECKPOINTS = [
    { pos: ENTRY_SHADOW_POS,   r: 1.95, name: '입구 바위 은신처' },
    { pos: MID_CHECKPOINT_POS, r: 2.00, name: '중앙 석순 은신처' },
    { pos: INNER_SHADOW_POS,   r: 1.95, name: '안쪽 기둥 은신처' }
  ];
  const CAVE_SKYLIGHTS = [
    { fx: 1.8,  fz: -12.2, dx: 0.55, dz: -0.45, radius: 2.5, holeR: 1.75 },
    { fx: -0.2, fz: -21.2, dx: 0.55, dz: -0.45, radius: 2.6, holeR: 1.85 },
    { fx: 1.4,  fz: -30.5, dx: 0.55, dz: -0.45, radius: 2.6, holeR: 1.85 }
  ];
  const SAUL_SEAT_ROCK_POS = { x: -1.8, z: -15.5 };  // 사울 왕이 걸터앉는 석회암 휴식 바위
  const SAUL_REST_YAW = 0.22;                        // 동굴 입구(+Z) 쪽을 바라보며 안쪽(-Z)에 등을 돌림
  const CAVE_EXIT_BARRIER_Z = -2.2;
  const PROCLAIM_SPOT = { x: 0.0, z: 14.5 };
  const CANYON_SAUL_Z = 33.0;
  const OASIS_POOL = { x: 16.2, z: 26.2, rx: 5.8, rz: 4.9, waterY: -0.52 };

  // -----------------------------------------------------------------------
  // 1. 공용 수학 · 타이머 · 비캐시 무광 클레이 헬퍼
  // -----------------------------------------------------------------------
  let hs = null;
  let pendingTimers = [];

  // 3D 월드 참조 모음
  let caveCeilingMats = [];
  let caveSightBlockers = [];
  let caveStandingSightBlockers = [];
  let lightPools = [];
  let shadowZones = [];
  let patrolScouts = [];
  let canyonSoldiers = [];
  let armyBanners = [];
  let companions = [];
  let saulObj = null;
  let saulLeaningSpear = null;
  let lightShaftMeshes = [];
  let skylightDustPoints = null;
  let skylightDustMeta = [];
  let _skylightBeamTex = null;
  let _skylightFloorTex = null;
  let _dustMoteTex = null;
  let _shadowPadTex = null;
  let _cpBeamTex = null;
  let _cpSparkleTex = null;
  const _companionOpenFaceCapCache = {};
  let sparkles = [];
  let caveBarrierCollider = null;
  let beaconGrp = null;
  let worldLabels = {};
  let waterfallMeshes = [];
  let waterfallFoamPuffs = [];
  let waterfallFallingDrops = [];
  let _waterfallFlowTex = null;
  let _waterfallVeilTex = null;
  let palmTrees = [];
  let outdoorClouds = [];
  let outdoorSunGroup = null;
  let oasisWaterMesh = null;
  let oasisRimMesh = null;
  let oasisFoamMesh = null;
  let waterDroplets = [];
  let waterRipples = [];
  let waterfallMist = [];
  let oasisWadeState = { inWater: false, stepTimer: 0, idleRippleTimer: 0, lastX: 0, lastZ: 0 };
  let cutRobeState = null;
  let cutRobeKeyDownBound = false;
  let crouchKeyBound = false;
  let davidResponsiveBound = false;
  let cavePromptRef = { _requireLeaveZone: false };
  const _tmpVec = new THREE.Vector3();
  const _tmpColA = new THREE.Color();
  const _tmpColB = new THREE.Color();

  // 조명 프리셋 (동굴 내부 vs 엔게디 광야 — 바깥 하늘은 항상 밝은 낮!)
  const CAVE_LIGHT = {
    bg: new THREE.Color(0x7cc4f8),
    fog: new THREE.Color(0x3a3530),
    fogNear: 28,
    fogFar: 108,
    sunColor: new THREE.Color(0xfde68a),
    sunInt: 0.58,
    ambColor: new THREE.Color(0x4b5568),
    ambInt: 0.64,
    hemiSky: new THREE.Color(0x5c7394),
    hemiGround: new THREE.Color(0x3d3024),
    hemiInt: 0.40,
    sunPos: [8, 30, 38]
  };
  const OUTDOOR_LIGHT = {
    bg: new THREE.Color(0x7cc4f8),
    fog: new THREE.Color(0xf3dcb6),
    fogNear: 48,
    fogFar: 190,
    sunColor: new THREE.Color(0xfff1c1),
    sunInt: 1.08,
    ambColor: new THREE.Color(0xfde6c4),
    ambInt: 0.50,
    hemiSky: new THREE.Color(0x93c5fd),
    hemiGround: new THREE.Color(0xb07d4f),
    hemiInt: 0.34,
    sunPos: [26, 44, 42]
  };

  function smoothstep(edge0, edge1, x) {
    const span = edge1 - edge0;
    if (Math.abs(span) < 1e-5) return (x >= edge1) ? 1 : 0;
    const t = Math.max(0, Math.min(1, (x - edge0) / span));
    return t * t * (3 - 2 * t);
  }

  function normalizeAngleRad(a) {
    let ang = Number(a) || 0;
    while (ang > Math.PI) ang -= Math.PI * 2;
    while (ang < -Math.PI) ang += Math.PI * 2;
    return ang;
  }

  function lerpAngleLocal(current, target, t) {
    const diff = normalizeAngleRad(target - current);
    return current + diff * Math.min(1, Math.max(0, t));
  }

  function scheduleHiddenTimer(fn, ms) {
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter(x => x !== id);
      if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'david_hidden') return;
      try { fn(); } catch (e) {}
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  function clearAllHiddenTimers() {
    for (let i = 0; i < pendingTimers.length; i++) {
      clearTimeout(pendingTimers[i]);
    }
    pendingTimers = [];
  }

  function getDifficultyConfig() {
    const mode = (typeof currentMode !== 'undefined' && currentMode) ? currentMode : 'junior';
    if (mode === 'kinder') {
      return {
        mode,
        scoutCount: 2,
        speedMult: 0.76,
        sightRange: 6.8,
        sightHalfAngle: 0.56,
        headStartSec: 2.4,
        spotFillRate: 115,
        freezeDuration: 5.0,
        freezeAlertRate: 0.62,
        cutPauseCount: 1,
        cutPausePoints: [0.52],
        cutWarnSec: 0.70,
        cutStirGrace: 0.34,
        cutFillSpeed: 0.36,
        saulGlanceInterval: 7.2
      };
    }
    if (mode === 'senior' || mode === 'timeattack') {
      return {
        mode,
        scoutCount: 4,
        speedMult: 1.06,
        sightRange: 8.4,
        sightHalfAngle: 0.66,
        headStartSec: 1.0,
        spotFillRate: 205,
        freezeDuration: 6.8,
        freezeAlertRate: 1.25,
        cutPauseCount: 2,
        cutPausePoints: [0.32, 0.70],
        cutWarnSec: 0.45,
        cutStirGrace: 0.18,
        cutFillSpeed: 0.27,
        saulGlanceInterval: 4.2
      };
    }
    return {
      mode: 'junior',
      scoutCount: 3,
      speedMult: 0.92,
      sightRange: 7.6,
      sightHalfAngle: 0.62,
      headStartSec: 1.6,
      spotFillRate: 150,
      freezeDuration: 6.0,
      freezeAlertRate: 0.92,
      cutPauseCount: 2,
      cutPausePoints: [0.36, 0.72],
      cutWarnSec: 0.55,
      cutStirGrace: 0.24,
      cutFillSpeed: 0.31,
      saulGlanceInterval: 5.2
    };
  }

  // 비캐시 무광 클레이 재질 (EP4 공용 재질 캐시를 오염시키지 않음)
  function makeMatteMat(hexColor, opts = {}) {
    return new THREE.MeshPhongMaterial({
      color: hexColor,
      emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
      emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0,
      flatShading: true,
      shininess: opts.shininess !== undefined ? opts.shininess : 0,
      specular: 0x000000,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity !== undefined ? opts.opacity : 1.0,
      depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : !opts.transparent,
      vertexColors: Boolean(opts.vertexColors),
      side: opts.side !== undefined ? opts.side : THREE.FrontSide
    });
  }

  function makeClayPart(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
    if (typeof createHeroClayMesh === 'function' && !opts.nonCached) {
      return createHeroClayMesh(geo, hexColor, x, y, z, opts);
    }
    const m = new THREE.Mesh(geo, makeMatteMat(hexColor, opts));
    m.position.set(x, y, z);
    if (opts.castShadow !== false) {
      m.castShadow = true;
      m.receiveShadow = true;
    } else {
      m.castShadow = false;
      m.receiveShadow = Boolean(opts.receiveShadow);
    }
    return m;
  }

  function addBox(parent, w, h, d, hexColor, x, y, z, rx = 0, ry = 0, rz = 0, opts = {}) {
    const m = makeClayPart(new THREE.BoxGeometry(w, h, d), hexColor, x, y, z, opts);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function addCylinder(parent, rTop, rBot, h, segs, hexColor, x, y, z, rx = 0, ry = 0, rz = 0, opts = {}) {
    const m = makeClayPart(new THREE.CylinderGeometry(rTop, rBot, h, segs), hexColor, x, y, z, opts);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function registerWorldCollider(minX, maxX, minZ, maxZ, extra = null) {
    if (typeof colliders === 'undefined') return null;
    const c = Object.assign({ minX, maxX, minZ, maxZ }, extra || {});
    colliders.push(c);
    return c;
  }

  function registerSightBlocker(minX, maxX, minZ, maxZ, blocksStanding = false) {
    const b = { minX, maxX, minZ, maxZ };
    caveSightBlockers.push(b);
    if (blocksStanding) caveStandingSightBlockers.push(b);
  }

  function registerWallGroup(group) {
    if (!group || typeof wallMeshes === 'undefined') return;
    group.traverse(ch => {
      if (ch.isMesh && !(ch.userData && ch.userData._noWallFade)) {
        wallMeshes.push(ch);
      }
    });
  }

  function createWorldLabelEl(html, extraClass = 'bg-slate-900/90 text-amber-200 border border-amber-300/70') {
    const cont = document.getElementById('labels-container');
    if (!cont) return null;
    const div = document.createElement('div');
    div.className = `world-label px-2 py-0.5 rounded-full text-[11px] font-jua shadow-md whitespace-nowrap ${extraClass}`;
    div.innerHTML = html;
    div.style.opacity = '0';
    cont.appendChild(div);
    return div;
  }

  function hideWorldLabel(el) {
    if (el) el.style.opacity = '0';
  }

  function setBlackFadeOverlay(opacity, icon = '', title = '', sub = '') {
    const bf = document.getElementById('black-fade');
    if (!bf) return;
    const iconEl = document.getElementById('black-fade-icon');
    const titleEl = document.getElementById('black-fade-title');
    const subEl = document.getElementById('black-fade-sub');
    if (icon && iconEl) iconEl.textContent = icon;
    if (titleEl && (title !== '' || opacity === 0)) titleEl.textContent = title;
    if (subEl && (sub !== '' || opacity === 0)) subEl.textContent = sub;
    bf.style.opacity = String(opacity);
  }

  function flashDamageOverlay(opacity = 0.52, durationMs = 280) {
    const df = document.getElementById('damage-flash');
    if (!df) return;
    df.style.opacity = String(opacity);
    scheduleHiddenTimer(() => {
      const dfEnd = document.getElementById('damage-flash');
      if (dfEnd) dfEnd.style.opacity = '0';
    }, durationMs);
  }

  function hideContextActionButton() {
    const btn = document.getElementById('context-action-btn');
    if (btn) btn.classList.add('hidden');
  }

  function showContextActionButton(label, targetObj, runFn, accentClass = 'bg-amber-400') {
    if (typeof targetObject !== 'undefined') {
      targetObject = Object.assign({ type: 'david_hidden', triggered: false, _runAction: runFn }, targetObj || {});
    }
    const btn = document.getElementById('context-action-btn');
    if (!btn) return;
    btn.textContent = label;
    btn.classList.remove('hidden', 'bg-emerald-400', 'bg-amber-400', 'bg-sky-400', 'bg-rose-400');
    btn.classList.add(accentClass);
  }

  function spawnSparkleBurst(wx, wy, wz, colorHex = '#fde047', count = 10) {
    if (typeof worldGroup === 'undefined' || !worldGroup) return;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 2.2;
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11 + Math.random() * 0.08, 0),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      m.position.set(wx, wy, wz);
      m.userData._noWallFade = true;
      worldGroup.add(m);
      sparkles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 2.6,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.45
      });
    }
  }

  // -----------------------------------------------------------------------
  // 2. 지형 고도 함수 (단일 연속 엔게디 동굴 + 광야 협곡 + 전망 바위)
  // -----------------------------------------------------------------------
  function getGorgeCenterX(z) {
    return Math.sin(Math.max(0, z - 46.0) * 0.048) * 5.2;
  }

  function getDavidHiddenGroundHeight(x, z) {
    let h = 0;
    // 동굴 내부 평탄바닥 (z <= 5)
    if (z <= 5.0) {
      h = 0;
      const caveWallDist = Math.abs(x) - 13.8;
      if (caveWallDist > 0) {
        h += smoothstep(0, 6.0, caveWallDist) * 2.8;
      }
      if (z < -57.0) {
        h += smoothstep(-57.0, -64.0, z) * 3.0;
      }
      return h;
    }

    // 동굴 입구 → 전망 바위 단상 (z = 5 .. 16.5, 완만하게 +2.2m 상승)
    const distProclaim = Math.hypot(x * 0.72, z - PROCLAIM_SPOT.z);
    if (z > 5.0 && z <= 19.5) {
      const rise = smoothstep(5.5, 11.8, z) * (1 - smoothstep(16.8, 20.5, z));
      const xMask = 1 - smoothstep(4.5, 11.0, Math.abs(x));
      h = Math.max(h, rise * xMask * 2.2);
    }
    if (distProclaim < 4.5) {
      const platT = smoothstep(4.5, 2.2, distProclaim);
      h = h * (1 - platT) + 2.2 * platT;
    }

    // 전망 바위 앞 계곡 내리막 & 사울 군대 길 (z = 21 .. 46: 약간 낮은 -0.55m 계곡 바닥)
    if (z > 19.5 && z < 46.5) {
      const valleyT = smoothstep(19.5, 25.0, z) * (1 - smoothstep(39.0, 46.5, z));
      h -= valleyT * 0.55;
    }

    // 동쪽/서쪽 협곡 절벽 경사 (넓어진 야외 맵: |x| > 24.5, z <= 46)
    if (z <= 46.0 && Math.abs(x) > 24.5) {
      h += smoothstep(24.5, 39.0, Math.abs(x)) * 13.5;
      h += Math.sin(z * 0.17 + x * 0.09) * 1.4 * smoothstep(24.5, 32.0, Math.abs(x));
    }

    // ★ 사울 군대 뒤쪽 S자 사암 암벽 골목(Canyon Pass, z = 46 .. 128)
    if (z > 46.0) {
      const gcx = getGorgeCenterX(z);
      const gHalfW = THREE.MathUtils.lerp(13.8, 5.6, smoothstep(46.0, 120.0, z));
      const gDist = Math.abs(x - gcx);
      // 완만하게 오르며 멀어지는 행군 진입로
      h += smoothstep(46.0, 124.0, z) * 2.6;
      // 골목 양옆 가파른 암벽 절벽
      if (gDist > gHalfW) {
        h += smoothstep(gHalfW, gHalfW + 14.0, gDist) * 16.5;
        h += Math.sin(z * 0.19 + x * 0.11) * 1.3 * smoothstep(gHalfW, gHalfW + 8.0, gDist);
      }
    }

    // 엔게디 오아시스 자연 웅덩이 수심(-0.95m) 및 완만한 자갈 둑(-0.39m)
    const od = Math.hypot((x - OASIS_POOL.x) / OASIS_POOL.rx, (z - OASIS_POOL.z) / OASIS_POOL.rz);
    if (od < 1.55) {
      const basinBase = -0.55;
      const flatT = smoothstep(1.55, 1.05, od);
      h = h * (1 - flatT) + basinBase * flatT;
      if (od < 1.0) {
        h -= smoothstep(1.0, 0.08, od) * 0.40;
      }
      const rimBand = Math.exp(-Math.pow((od - 1.08) / 0.16, 2));
      h += rimBand * 0.16;
    }
    return h;
  }
  window.getDavidHiddenGroundHeight = getDavidHiddenGroundHeight;

  function getCaveFloorOverlayY(wx, wz, lift = 0.14) {
    return getDavidHiddenGroundHeight(wx, wz) + lift;
  }

  function buildFacetedTerrainMesh(width, depth, segX, segZ, heightFn, colorFn, zOffset = 0) {
    const plane = new THREE.PlaneGeometry(width, depth, segX, segZ);
    plane.rotateX(-Math.PI * 0.5);
    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, heightFn(vx, vz + zOffset));
    }
    const geo = plane.toNonIndexed();
    plane.dispose();
    const gPos = geo.attributes.position;
    const cols = new Float32Array(gPos.count * 3);
    const tmpCol = new THREE.Color();
    for (let i = 0; i + 2 < gPos.count; i += 3) {
      const cx = (gPos.getX(i) + gPos.getX(i + 1) + gPos.getX(i + 2)) / 3;
      const cy = (gPos.getY(i) + gPos.getY(i + 1) + gPos.getY(i + 2)) / 3;
      const cz = (gPos.getZ(i) + gPos.getZ(i + 1) + gPos.getZ(i + 2)) / 3 + zOffset;
      colorFn(cx, cy, cz, tmpCol, Math.floor(i / 3));
      const jitter = 0.94 + (((Math.floor(i / 3) * 19 + Math.round(cx * 5 + cz * 11)) & 15) / 15) * 0.11;
      const r = Math.min(1, tmpCol.r * jitter);
      const g = Math.min(1, tmpCol.g * jitter);
      const b = Math.min(1, tmpCol.b * jitter);
      for (let k = 0; k < 3; k++) {
        cols[(i + k) * 3] = r;
        cols[(i + k) * 3 + 1] = g;
        cols[(i + k) * 3 + 2] = b;
      }
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, makeMatteMat(0xffffff, { vertexColors: true, nonCached: true }));
    if (zOffset) mesh.position.z = zOffset;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData._isGroundSurface = true;
    mesh.userData._noWallFade = true;
    return mesh;
  }

  // -----------------------------------------------------------------------
  // 3. 시야 차폐 레이캐스트 & 부채꼴 (ep2_exodus_hidden 검증 구조)
  // -----------------------------------------------------------------------
  function raycastAABB2D(ox, oz, dx, dz, maxDist, blockers) {
    let closest = maxDist;
    if (!blockers || blockers.length === 0) return closest;
    for (let i = 0; i < blockers.length; i++) {
      const b = blockers[i];
      let tmin = 0;
      let tmax = closest;
      if (Math.abs(dx) < 1e-6) {
        if (ox < b.minX || ox > b.maxX) continue;
      } else {
        const invX = 1 / dx;
        let t1 = (b.minX - ox) * invX;
        let t2 = (b.maxX - ox) * invX;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }
      if (Math.abs(dz) < 1e-6) {
        if (oz < b.minZ || oz > b.maxZ) continue;
      } else {
        const invZ = 1 / dz;
        let t1 = (b.minZ - oz) * invZ;
        let t2 = (b.maxZ - oz) * invZ;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) continue;
      }
      if (tmin === 0 && tmax > 0) {
        closest = Math.min(closest, 0.05);
      } else if (tmin > 0 && tmin < closest) {
        closest = Math.max(0.15, tmin);
      }
    }
    return closest;
  }

  function isSightBlocked2D(x1, z1, x2, z2, blockers) {
    if (!blockers || blockers.length === 0) return false;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return false;
    const hit = raycastAABB2D(x1, z1, dx / dist, dz / dist, dist, blockers);
    return hit < dist - 0.16;
  }

  function createTerrainVisionCone(radius = 8.4, halfAngle = 0.68, radialSegs = 8, angleSegs = 14, borderW = 0.18) {
    const fillVertCount = 1 + radialSegs * (angleSegs + 1);
    const fillPositions = new Float32Array(fillVertCount * 3);
    const fillIndices = [];
    for (let ia = 0; ia < angleSegs; ia++) {
      fillIndices.push(0, 1 + ia, 1 + ia + 1);
    }
    for (let ir = 1; ir < radialSegs; ir++) {
      const rowA = 1 + (ir - 1) * (angleSegs + 1);
      const rowB = 1 + ir * (angleSegs + 1);
      for (let ia = 0; ia < angleSegs; ia++) {
        const a = rowA + ia;
        const b = a + 1;
        const c = rowB + ia;
        const d = c + 1;
        fillIndices.push(a, c, d, a, d, b);
      }
    }
    const fillGeo = new THREE.BufferGeometry();
    fillGeo.setAttribute('position', new THREE.BufferAttribute(fillPositions, 3));
    fillGeo.setIndex(fillIndices);
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.renderOrder = 3;
    fillMesh.frustumCulled = false;
    fillMesh.userData._noWallFade = true;

    const arcVertCount = (angleSegs + 1) * 2;
    const edgeVertCount = (radialSegs + 1) * 2;
    const borderPositions = new Float32Array((arcVertCount + edgeVertCount * 2) * 3);
    const borderIndices = [];
    const pushStrip = (baseIdx, segCount) => {
      for (let s = 0; s < segCount; s++) {
        const i0 = baseIdx + s * 2;
        borderIndices.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2);
      }
    };
    pushStrip(0, angleSegs);
    pushStrip(arcVertCount, radialSegs);
    pushStrip(arcVertCount + edgeVertCount, radialSegs);

    const borderGeo = new THREE.BufferGeometry();
    borderGeo.setAttribute('position', new THREE.BufferAttribute(borderPositions, 3));
    borderGeo.setIndex(borderIndices);
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    const borderMesh = new THREE.Mesh(borderGeo, borderMat);
    borderMesh.renderOrder = 4;
    borderMesh.frustumCulled = false;
    borderMesh.userData._noWallFade = true;

    worldGroup.add(fillMesh, borderMesh);
    return {
      fillMesh, fillGeo, fillMat,
      borderMesh, borderGeo, borderMat,
      radius, halfAngle, radialSegs, angleSegs, borderW,
      rayDists: new Float32Array(angleSegs + 1)
    };
  }

  function updateTerrainVisionCone(coneObj, ox, oz, yaw, sightBlockers = null) {
    if (!coneObj || !coneObj.fillGeo || !coneObj.borderGeo) return;
    const { radius, halfAngle, radialSegs, angleSegs, borderW, rayDists } = coneObj;
    const hasBlockers = Boolean(sightBlockers && sightBlockers.length > 0);
    for (let ia = 0; ia <= angleSegs; ia++) {
      const theta = yaw - halfAngle + (ia / angleSegs) * (halfAngle * 2);
      rayDists[ia] = hasBlockers
        ? raycastAABB2D(ox, oz, Math.sin(theta), Math.cos(theta), radius, sightBlockers)
        : radius;
    }

    const fillAttr = coneObj.fillGeo.attributes.position;
    const fArr = fillAttr.array;
    fArr[0] = ox; fArr[1] = getCaveFloorOverlayY(ox, oz, 0.14); fArr[2] = oz;
    let fPtr = 3;
    for (let ir = 1; ir <= radialSegs; ir++) {
      const frac = ir / radialSegs;
      for (let ia = 0; ia <= angleSegs; ia++) {
        const theta = yaw - halfAngle + (ia / angleSegs) * (halfAngle * 2);
        const r = frac * rayDists[ia];
        const wx = ox + Math.sin(theta) * r;
        const wz = oz + Math.cos(theta) * r;
        fArr[fPtr++] = wx; fArr[fPtr++] = getCaveFloorOverlayY(wx, wz, 0.14); fArr[fPtr++] = wz;
      }
    }
    fillAttr.needsUpdate = true;

    const borderAttr = coneObj.borderGeo.attributes.position;
    const bArr = borderAttr.array;
    let bPtr = 0;
    for (let ia = 0; ia <= angleSegs; ia++) {
      const theta = yaw - halfAngle + (ia / angleSegs) * (halfAngle * 2);
      const s = Math.sin(theta), c = Math.cos(theta);
      const outerR = rayDists[ia];
      const innerR = Math.max(0.15, outerR - borderW);
      const ix = ox + s * innerR, iz = oz + c * innerR;
      const ex = ox + s * outerR, ez = oz + c * outerR;
      bArr[bPtr++] = ix; bArr[bPtr++] = getCaveFloorOverlayY(ix, iz, 0.16); bArr[bPtr++] = iz;
      bArr[bPtr++] = ex; bArr[bPtr++] = getCaveFloorOverlayY(ex, ez, 0.16); bArr[bPtr++] = ez;
    }
    const thetaL = yaw - halfAngle;
    const sL = Math.sin(thetaL), cL = Math.cos(thetaL);
    const inLX = cL * borderW, inLZ = -sL * borderW;
    for (let ir = 0; ir <= radialSegs; ir++) {
      const r = (ir / radialSegs) * rayDists[0];
      const ex = ox + sL * r, ez = oz + cL * r;
      bArr[bPtr++] = ex; bArr[bPtr++] = getCaveFloorOverlayY(ex, ez, 0.16); bArr[bPtr++] = ez;
      bArr[bPtr++] = ex + inLX; bArr[bPtr++] = getCaveFloorOverlayY(ex + inLX, ez + inLZ, 0.16); bArr[bPtr++] = ez + inLZ;
    }
    const thetaR = yaw + halfAngle;
    const sR = Math.sin(thetaR), cR = Math.cos(thetaR);
    const inRX = -cR * borderW, inRZ = sR * borderW;
    for (let ir = 0; ir <= radialSegs; ir++) {
      const r = (ir / radialSegs) * rayDists[angleSegs];
      const ex = ox + sR * r, ez = oz + cR * r;
      bArr[bPtr++] = ex; bArr[bPtr++] = getCaveFloorOverlayY(ex, ez, 0.16); bArr[bPtr++] = ez;
      bArr[bPtr++] = ex + inRX; bArr[bPtr++] = getCaveFloorOverlayY(ex + inRX, ez + inRZ, 0.16); bArr[bPtr++] = ez + inRZ;
    }
    borderAttr.needsUpdate = true;
  }

  function setTerrainVisionConeAlert(coneObj, alerted) {
    if (!coneObj) return;
    if (alerted) {
      coneObj.fillMat.color.setHex(0xef4444);
      coneObj.fillMat.opacity = 0.64;
      coneObj.borderMat.color.setHex(0xfef2f2);
      coneObj.borderMat.opacity = 0.98;
    } else {
      coneObj.fillMat.color.setHex(0xf97316);
      coneObj.fillMat.opacity = 0.34;
      coneObj.borderMat.color.setHex(0xea580c);
      coneObj.borderMat.opacity = 0.86;
    }
  }

  // -----------------------------------------------------------------------
  // 4. 화자별 소프트 애니멀리즈 & 전용 SFX
  // -----------------------------------------------------------------------
  const DAVID_HIDDEN_ANIMALESE_PROFILES = {
    david:     { pitch: 0.98, charMs: 32, wave: 'triangle', bright: 3.1, vol: 0.052 },
    companion: { pitch: 0.84, charMs: 34, wave: 'triangle', bright: 2.8, vol: 0.050 },
    saul:      { pitch: 0.66, charMs: 42, wave: 'triangle', bright: 2.2, vol: 0.056 },
    soldier:   { pitch: 0.78, charMs: 31, wave: 'sawtooth', bright: 2.3, vol: 0.044 },
    narrator:  { pitch: 0.92, charMs: 36, wave: 'sine',     bright: 2.9, vol: 0.048 },
    ending:    { pitch: 0.96, charMs: 38, wave: 'sine',     bright: 3.0, vol: 0.050 }
  };

  function openDavidHiddenDialog(opts) {
    const safeOpts = Object.assign({}, opts);
    const profKey = safeOpts.profileKey || 'narrator';
    safeOpts.useAnimalese = true;
    safeOpts.animaleseProfile = safeOpts.animaleseProfile || DAVID_HIDDEN_ANIMALESE_PROFILES[profKey] || DAVID_HIDDEN_ANIMALESE_PROFILES.narrator;
    safeOpts.voiceKey = null;
    safeOpts.audioUrl = null;
    if (typeof openMiracleDialog === 'function') {
      openMiracleDialog(safeOpts);
    } else {
      if (typeof showToast === 'function') showToast(safeOpts.text || '');
      if (typeof safeOpts.onConfirm === 'function') safeOpts.onConfirm();
    }
  }

  function playDavidHiddenSfx(kind) {
    const ctx = (typeof getAudioCtx === 'function') ? getAudioCtx() : null;
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      if (kind === 'drip') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180 + Math.random() * 240, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.032, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.13);
      } else if (kind === 'heartbeat') {
        [0, 0.16].forEach((off, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(i === 0 ? 78 : 64, now + off);
          osc.frequency.exponentialRampToValueAtTime(42, now + off + 0.11);
          g.gain.setValueAtTime(0.001, now + off);
          g.gain.linearRampToValueAtTime(i === 0 ? 0.13 : 0.09, now + off + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0005, now + off + 0.14);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now + off); osc.stop(now + off + 0.16);
        });
      } else if (kind === 'cloth_snip') {
        const bufSize = Math.floor(ctx.sampleRate * 0.22);
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          const env = Math.sin((i / bufSize) * Math.PI);
          data[i] = (Math.random() * 2 - 1) * env * 0.45;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(2200, now);
        flt.frequency.exponentialRampToValueAtTime(4200, now + 0.2);
        flt.Q.value = 1.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(now); src.stop(now + 0.24);
      } else if (kind === 'solemn_chime') {
        [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          const st = now + i * 0.12;
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, st);
          g.gain.setValueAtTime(0.001, st);
          g.gain.linearRampToValueAtTime(0.085, st + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0005, st + 1.1);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(st); osc.stop(st + 1.15);
        });
      } else if (kind === 'water_splash' || kind === 'water_step') {
        const isBig = (kind === 'water_splash');
        const dur = isBig ? 0.28 : 0.13;
        const bufSize = Math.max(64, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          const u = i / bufSize;
          data[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI) * Math.pow(1 - u, 0.7);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(isBig ? 950 : 1150, now);
        flt.frequency.exponentialRampToValueAtTime(isBig ? 420 : 620, now + dur);
        flt.Q.value = isBig ? 0.9 : 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(isBig ? 0.16 : 0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(now); src.stop(now + dur + 0.02);
        if (isBig) {
          const bub = ctx.createOscillator();
          const bg = ctx.createGain();
          bub.type = 'sine';
          bub.frequency.setValueAtTime(260, now + 0.02);
          bub.frequency.exponentialRampToValueAtTime(620, now + 0.16);
          bg.gain.setValueAtTime(0.001, now + 0.02);
          bg.gain.linearRampToValueAtTime(0.055, now + 0.045);
          bg.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
          bub.connect(bg); bg.connect(ctx.destination);
          bub.start(now + 0.02); bub.stop(now + 0.20);
        }
      }
    } catch (e) {}
  }

  // -----------------------------------------------------------------------
  // 5. 소프트 로우폴리 캐릭터 빌더 & 다관절 웅크리기 / 절하기 / 들기 포즈
  // -----------------------------------------------------------------------
  function hasEp4TurnaroundRig() {
    return Boolean(
      typeof getHeroBoyHeadGeo === 'function' &&
      typeof getHeroEyeGeo === 'function' &&
      typeof getHeroBrowGeo === 'function' &&
      typeof getHeroSmileGeo === 'function' &&
      typeof getSculptedNoseGeo === 'function' &&
      typeof getSculptedEarGeo === 'function' &&
      typeof getAnatomicalUpperTorsoGeo === 'function' &&
      typeof createTurnaroundDiscipleLeg === 'function' &&
      typeof createTurnaroundDiscipleArm === 'function' &&
      typeof wrapUpperBodyWithTorsoPivot === 'function' &&
      typeof collectCharacterJointRig === 'function'
    );
  }

  function addStandardFace(head, skinHex, eyeHex, browHex, mouthHex, opts = {}) {
    if (!hasEp4TurnaroundRig()) {
      head.add(makeClayPart(new THREE.SphereGeometry(0.26, 8, 6), skinHex, 0, 0, 0, { nonCached: true }));
      return;
    }
    const faceMesh = makeClayPart(getHeroBoyHeadGeo(), skinHex, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    const eyeOpt = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const eyeL = makeClayPart(getHeroEyeGeo(), eyeHex, -0.098, -0.020, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = makeClayPart(getHeroEyeGeo(), eyeHex, 0.098, -0.020, 0.243, eyeOpt);
    eyeR.rotation.y = 0.11;
    const browL = makeClayPart(getHeroBrowGeo(true), browHex, -0.102, 0.066, 0.244, { castShadow: false });
    browL.rotation.y = -0.11;
    const browR = makeClayPart(getHeroBrowGeo(false), browHex, 0.102, 0.066, 0.244, { castShadow: false });
    browR.rotation.y = 0.11;
    if (opts.stern) {
      browL.rotation.z = -0.22;
      browR.rotation.z = 0.22;
    }
    const nose = makeClayPart(getSculptedNoseGeo(false), skinHex, 0, -0.058, 0.249, { castShadow: false });
    nose.scale.set(0.84, 0.72, 0.68);
    const earL = makeClayPart(getSculptedEarGeo(true), skinHex, -0.282, -0.042, -0.018, { castShadow: false });
    const earR = makeClayPart(getSculptedEarGeo(false), skinHex, 0.282, -0.042, -0.018, { castShadow: false });
    const smile = makeClayPart(getHeroSmileGeo(), mouthHex, 0, -0.128, 0.236, { castShadow: false });
    smile.rotation.x = 0.26;
    head.add(faceMesh, eyeL, eyeR, browL, browR, nose, smile, earL, earR);
  }

  function createSimpleFallbackCharacter(tunicHex, cloakHex, skinHex, scaleVal = 1.0) {
    const g = new THREE.Group();
    const lLeg = new THREE.Group(); lLeg.position.set(-0.14, 0.72, 0);
    addBox(lLeg, 0.18, 0.72, 0.18, skinHex, 0, -0.36, 0);
    const rLeg = new THREE.Group(); rLeg.position.set(0.14, 0.72, 0);
    addBox(rLeg, 0.18, 0.72, 0.18, skinHex, 0, -0.36, 0);
    const body = makeClayPart(new THREE.CylinderGeometry(0.28, 0.36, 0.92, 8), tunicHex, 0, 1.18, 0, { nonCached: true });
    const cloak = makeClayPart(new THREE.BoxGeometry(0.58, 0.85, 0.14), cloakHex, 0, 1.15, -0.22, { nonCached: true });
    const lArm = new THREE.Group(); lArm.position.set(-0.34, 1.48, 0);
    addBox(lArm, 0.14, 0.62, 0.14, tunicHex, 0, -0.3, 0);
    const rArm = new THREE.Group(); rArm.position.set(0.34, 1.48, 0);
    addBox(rArm, 0.14, 0.62, 0.14, tunicHex, 0, -0.3, 0);
    const head = new THREE.Group(); head.position.set(0, 1.88, 0);
    head.add(makeClayPart(new THREE.DodecahedronGeometry(0.26, 0), skinHex, 0, 0, 0, { nonCached: true }));
    g.add(lLeg, rLeg, body, cloak, lArm, rArm, head);
    g.scale.setScalar(scaleVal);
    g.userData = { lLeg, rLeg, lArm, rArm, head, baseScale: { x: scaleVal, y: scaleVal, z: scaleVal } };
    return g;
  }

  function createDaggerMesh() {
    const d = new THREE.Group();
    const handle = makeClayPart(new THREE.CylinderGeometry(0.025, 0.030, 0.16, 6), '#451a03', 0, -0.02, 0.05, { nonCached: true, castShadow: false });
    handle.rotation.x = Math.PI * 0.5;
    const guard = makeClayPart(new THREE.BoxGeometry(0.11, 0.024, 0.024), '#eab308', 0, -0.02, 0.13, { nonCached: true, castShadow: false });
    const blade = makeClayPart(new THREE.ConeGeometry(0.030, 0.34, 4), '#e2e8f0', 0, -0.02, 0.30, { nonCached: true, castShadow: false, emissive: 0x334155, emissiveIntensity: 0.25 });
    blade.rotation.x = Math.PI * 0.5;
    blade.scale.set(0.45, 1.0, 1.0);
    d.add(handle, guard, blade);
    d.visible = false;
    return d;
  }

  function buildPleatedClothShell(outerGrid, innerGrid, opts = {}) {
    const rows = outerGrid.length;
    const cols = outerGrid[0].length;
    const oPos = [];
    const iPos = [];
    const pushTri = (arr, a, b, c) => {
      arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    const pushQuad = (arr, p00, p10, p11, p01) => {
      pushTri(arr, p00, p10, p11);
      pushTri(arr, p00, p11, p01);
    };
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        pushQuad(oPos, outerGrid[r][c], outerGrid[r + 1][c], outerGrid[r + 1][c + 1], outerGrid[r][c + 1]);
        pushQuad(iPos, innerGrid[r][c], innerGrid[r][c + 1], innerGrid[r + 1][c + 1], innerGrid[r + 1][c]);
      }
    }
    const closeAll = opts.closeEdges !== false;
    const closeLeft = opts.closeLeft !== undefined ? opts.closeLeft : closeAll;
    const closeRight = opts.closeRight !== undefined ? opts.closeRight : closeAll;
    const closeTop = opts.closeTop !== undefined ? opts.closeTop : closeAll;
    const closeBottom = opts.closeBottom !== undefined ? opts.closeBottom : closeAll;
    for (let r = 0; r < rows - 1; r++) {
      if (closeLeft) pushQuad(oPos, innerGrid[r][0], innerGrid[r + 1][0], outerGrid[r + 1][0], outerGrid[r][0]);
      if (closeRight) pushQuad(oPos, outerGrid[r][cols - 1], outerGrid[r + 1][cols - 1], innerGrid[r + 1][cols - 1], innerGrid[r][cols - 1]);
    }
    for (let c = 0; c < cols - 1; c++) {
      if (closeTop) pushQuad(oPos, innerGrid[0][c], outerGrid[0][c], outerGrid[0][c + 1], innerGrid[0][c + 1]);
      if (closeBottom) pushQuad(oPos, outerGrid[rows - 1][c], innerGrid[rows - 1][c], innerGrid[rows - 1][c + 1], outerGrid[rows - 1][c + 1]);
    }
    const outerGeo = new THREE.BufferGeometry();
    outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
    outerGeo.computeVertexNormals();
    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(iPos, 3));
    innerGeo.computeVertexNormals();
    return { outerGeo, innerGeo };
  }

  function createCurvedTrimStrip(outerGrid, innerGrid, rowIdx, bandH, outPad = 0.008, edgeOpts = {}) {
    const cols = outerGrid[0].length;
    const oTop = [], oBot = [], iTop = [], iBot = [];
    for (let c = 0; c < cols; c++) {
      const p = outerGrid[rowIdx][c];
      const pi = innerGrid[rowIdx][c];
      const dx = p[0] - pi[0], dz = p[2] - pi[2];
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d, nz = dz / d;
      oTop.push([p[0] + nx * outPad, p[1] + bandH * 0.5, p[2] + nz * outPad]);
      oBot.push([p[0] + nx * outPad, p[1] - bandH * 0.5, p[2] + nz * outPad]);
      iTop.push([pi[0] - nx * (outPad * 0.5), pi[1] + bandH * 0.5, pi[2] - nz * (outPad * 0.5)]);
      iBot.push([pi[0] - nx * (outPad * 0.5), pi[1] - bandH * 0.5, pi[2] - nz * (outPad * 0.5)]);
    }
    return buildPleatedClothShell([oTop, oBot], [iTop, iBot], { closeEdges: true, ...edgeOpts });
  }

  function createSeveredRobeClothMesh() {
    const grp = new THREE.Group();
    // 잘라낸 왕의 자줏빛 겉옷 자락 (곡면 주름 천 조각 + 황금 자수 테두리)
    const rows = 4, cols = 6;
    const oGrid = [], iGrid = [];
    for (let r = 0; r < rows; r++) {
      const u = r / (rows - 1);
      const oRow = [], iRow = [];
      for (let c = 0; c < cols; c++) {
        const v = c / (cols - 1) - 0.5;
        const x = v * (0.28 + 0.08 * u);
        const y = -u * 0.34;
        const pleat = Math.sin((c / (cols - 1)) * Math.PI * 2.5) * 0.022 * (0.35 + 0.65 * u);
        const z = 0.04 + Math.cos(v * 2.2) * 0.032 + pleat + u * 0.025;
        oRow.push([x, y, z + 0.012]);
        iRow.push([x, y, z - 0.012]);
      }
      oGrid.push(oRow);
      iGrid.push(iRow);
    }
    const { outerGeo, innerGeo } = buildPleatedClothShell(oGrid, iGrid);
    const clothOut = makeClayPart(outerGeo, '#7e22ce', 0, 0, 0, { nonCached: true, castShadow: false, emissive: 0x581c87, emissiveIntensity: 0.28, side: THREE.DoubleSide });
    const clothIn = makeClayPart(innerGeo, '#4c1d95', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide });
    const trim = createCurvedTrimStrip(oGrid, iGrid, rows - 1, 0.055, 0.006);
    const goldHem = makeClayPart(trim.outerGeo, '#facc15', 0, 0, 0, { nonCached: true, castShadow: false, emissive: 0xb45309, emissiveIntensity: 0.30, side: THREE.DoubleSide });
    const glow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.06, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72 })
    );
    glow.position.set(0, -0.14, 0.11);
    grp.add(clothOut, clothIn, goldHem, glow);
    grp.rotation.z = 0.10;
    grp.visible = false;
    return grp;
  }

  function createSculptedDavidVestGroup(pal) {
    // getAnatomicalUpperTorsoGeo() 치수(y∈[0.98,1.50], rx:0.220→0.250→어깨테이퍼0.200, rz=rx*0.64)에 밀착!
    const grp = new THREE.Group();
    const getTorsoR = (y) => {
      const dy = y - 1.24; // [-0.26, +0.26]
      const t = (dy + 0.26) / 0.52;
      let rx = 0.220 + (0.250 - 0.220) * t;
      let rz = rx * 0.64;
      if (dy > 0.16) {
        const taper = THREE.MathUtils.lerp(1.0, 0.80, smoothstep(0.16, 0.26, dy));
        rx *= taper;
        rz *= taper;
      }
      return { rx, rz };
    };

    // 1) 오픈 브이넥 곡면 가죽 조끼 쉘 (등·옆구리·양가슴을 인체 곡선 따라 부드럽게 감쌈)
    const rows = 5, cols = 13;
    const oGrid = [], iGrid = [];
    for (let r = 0; r < rows; r++) {
      const u = r / (rows - 1); // 0=상단(어깨선), 1=하단(허리선)
      const y = THREE.MathUtils.lerp(1.485, 1.035, u);
      const { rx, rz } = getTorsoR(y);
      // 가슴 앞트임 각도 (목선 V넥이 위쪽에서 자연스럽게 벌어짐)
      const openHalf = THREE.MathUtils.lerp(0.62, 0.34, Math.pow(u, 0.85));
      const startAng = openHalf;
      const endAng = Math.PI * 2 - openHalf;
      const oRow = [], iRow = [];
      for (let c = 0; c < cols; c++) {
        const v = c / (cols - 1);
        const ang = startAng + (endAng - startAng) * v;
        const padO = 0.024 + (r === rows - 1 ? 0.008 : 0); // 밑단 살짝 플레어
        const padI = 0.005;
        // 어깨 암홀(좌우 |sin(ang)|≈1, 상단) 쪽은 살짝 슬림하게 깎아 팔 관통 방지!
        const armMask = Math.pow(Math.abs(Math.sin(ang)), 2.2) * (1 - smoothstep(0.0, 0.68, u));
        const effPadO = padO * (1 - armMask * 0.45);
        const sx = Math.sin(ang), cz = Math.cos(ang);
        const rib = 0.003 * Math.sin(v * Math.PI * 6) * u;
        // 앞가슴 밑단 모서리를 살짝 둥글게 상승
        const frontEdge = Math.min(v, 1 - v);
        const yAdj = (r === rows - 1 && frontEdge < 0.14) ? y + (0.14 - frontEdge) * 0.16 : y;
        oRow.push([sx * (rx + effPadO + rib), yAdj, cz * (rz + effPadO + rib)]);
        iRow.push([sx * (rx + padI), yAdj, cz * (rz + padI)]);
      }
      oGrid.push(oRow);
      iGrid.push(iRow);
    }
    const vestShell = buildPleatedClothShell(oGrid, iGrid, { closeEdges: true });
    const vestOut = makeClayPart(vestShell.outerGeo, pal.vest, 0, 0, 0, { nonCached: true, side: THREE.DoubleSide });
    const vestIn = makeClayPart(vestShell.innerGeo, '#5c3317', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide });
    grp.add(vestOut, vestIn);

    // 2) 조끼 밑단 & 앞여밈 가죽 스티치 테두리 (황갈색 #b47b34)
    const hemTrim = createCurvedTrimStrip(oGrid, iGrid, rows - 1, 0.032, 0.005);
    grp.add(makeClayPart(hemTrim.outerGeo, '#b47b34', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide }));
    [0, cols - 1].forEach(edgeIdx => {
      const pts = [];
      for (let r = 0; r < rows; r++) {
        const p = oGrid[r][edgeIdx];
        pts.push(new THREE.Vector3(p[0], p[1], p[2] + 0.004));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const lapel = makeClayPart(new THREE.TubeGeometry(curve, 8, 0.014, 5, false), '#b47b34', 0, 0, 0, { nonCached: true, castShadow: false });
      grp.add(lapel);
    });

    // 3) 튜닉 목선 둥근 칼라
    const collar = makeClayPart(new THREE.TorusGeometry(0.145, 0.024, 6, 12), pal.innerTunic, 0, 1.505, 0.005, { nonCached: true, castShadow: false });
    collar.rotation.x = Math.PI * 0.5;
    collar.scale.set(1.06, 0.78, 1.0);
    grp.add(collar);

    // 4) 몸 곡면을 따라 사선으로 감기는 크로스백 물매 가죽끈 (앞가슴 ↔ 왼쪽 어깨 ↔ 등 ↔ 오른쪽 허리)
    const strapPts = [
      new THREE.Vector3( 0.24, 0.99,  0.07),
      new THREE.Vector3( 0.14, 1.15,  0.175),
      new THREE.Vector3( 0.00, 1.32,  0.190),
      new THREE.Vector3(-0.12, 1.46,  0.120),
      new THREE.Vector3(-0.13, 1.505, 0.000),
      new THREE.Vector3(-0.11, 1.45, -0.120),
      new THREE.Vector3( 0.02, 1.29, -0.188),
      new THREE.Vector3( 0.16, 1.13, -0.165),
      new THREE.Vector3( 0.24, 0.99, -0.04)
    ];
    const strapCurve = new THREE.CatmullRomCurve3(strapPts, true);
    const strapMesh = makeClayPart(new THREE.TubeGeometry(strapCurve, 28, 0.022, 6, true), '#5c3317', 0, 0, 0, { nonCached: true, castShadow: false });
    grp.add(strapMesh);
    // 가슴 끈 위 청동 링 버클
    const chestRing = makeClayPart(new THREE.TorusGeometry(0.032, 0.008, 6, 10), '#eab308', 0.09, 1.21, 0.195, { nonCached: true, castShadow: false });
    chestRing.rotation.set(0.1, 0.35, 0.55);
    grp.add(chestRing);

    // 5) 곡선 허리띠 + 청동 버클 + 늘어진 끝자락
    const belt = makeClayPart(new THREE.CylinderGeometry(0.248, 0.254, 0.088, 12), pal.belt, 0, 0.995, 0, { nonCached: true });
    belt.scale.set(1.06, 1.0, 0.78);
    const buckleFrame = makeClayPart(new THREE.TorusGeometry(0.042, 0.011, 6, 8), '#eab308', 0, 0.995, 0.205, { nonCached: true, castShadow: false });
    buckleFrame.scale.set(1.18, 0.95, 0.7);
    const beltTail = makeClayPart(new THREE.CylinderGeometry(0.026, 0.020, 0.16, 5), pal.belt, 0.055, 0.89, 0.215, { nonCached: true, castShadow: false });
    beltTail.scale.set(1.0, 1.0, 0.35);
    beltTail.rotation.set(-0.12, 0, -0.18);
    grp.add(belt, buckleFrame, beltTail);

    // 6) 둥근 덮개·단추가 달린 목동 물매 가죽 주머니 (오른쪽 허리)
    const bagGrp = new THREE.Group();
    bagGrp.position.set(0.255, 0.89, 0.055);
    bagGrp.rotation.set(0.06, 0.28, -0.16);
    const bagBody = makeClayPart(new THREE.IcosahedronGeometry(0.115, 1), '#a16207', 0, -0.02, 0, { nonCached: true, castShadow: false });
    bagBody.scale.set(0.62, 1.02, 0.92);
    const bagFlap = makeClayPart(new THREE.IcosahedronGeometry(0.095, 0), '#78350f', 0.032, 0.042, 0, { nonCached: true, castShadow: false });
    bagFlap.scale.set(0.45, 0.62, 0.96);
    bagFlap.rotation.z = -0.22;
    const bagBtn = makeClayPart(new THREE.OctahedronGeometry(0.018, 0), '#eab308', 0.068, 0.002, 0, { nonCached: true, castShadow: false });
    bagGrp.add(bagBody, bagFlap, bagBtn);
    grp.add(bagGrp);

    // 7) 끝이 좁아지는 테이퍼형 가죽 단검집 + 청동 장식 (왼쪽 허리)
    const shGrp = new THREE.Group();
    shGrp.position.set(-0.255, 0.86, 0.035);
    shGrp.rotation.set(0.16, -0.15, 0.28);
    const shBody = makeClayPart(new THREE.CylinderGeometry(0.046, 0.020, 0.34, 6), '#3b1f0c', 0, 0, 0, { nonCached: true, castShadow: false });
    shBody.scale.set(0.68, 1.0, 1.15);
    const shCollar = makeClayPart(new THREE.CylinderGeometry(0.050, 0.048, 0.04, 6), '#eab308', 0, 0.15, 0, { nonCached: true, castShadow: false });
    shCollar.scale.set(0.70, 1.0, 1.18);
    const shTip = makeClayPart(new THREE.ConeGeometry(0.024, 0.055, 5), '#eab308', 0, -0.19, 0, { nonCached: true, castShadow: false });
    shTip.rotation.x = Math.PI;
    shGrp.add(shBody, shCollar, shTip);
    grp.add(shGrp);

    return grp;
  }

  function createDavidHiddenHeroMesh() {
    let gRoot;
    let daggerMesh = null;
    let heldRobeCloth = null;
    if (hasEp4TurnaroundRig()) {
      const pal = {
        robe: '#fef3c7',
        robeShade: '#e8d5a8',
        innerTunic: '#fde68a',
        vest: '#7c4516',
        belt: '#451a03',
        headband: '#0284c7',
        skin: '#f1c29b',
        hair: '#7c2d12',
        eye: '#1c1917',
        brow: '#5c240e',
        mouth: '#b47461',
        sandal: '#6d4525',
        sandalSole: '#3b1f0c'
      };
      gRoot = new THREE.Group();
      const lLeg = createTurnaroundDiscipleLeg(true, pal);
      const rLeg = createTurnaroundDiscipleLeg(false, pal);

      const hipPivot = new THREE.Group();
      hipPivot.name = 'hipPivot';
      hipPivot.position.set(0, 0.88, 0);
      const pelvisCore = makeClayPart(new THREE.IcosahedronGeometry(0.24, 1), pal.robe, 0, 0.04, 0, { nonCached: true });
      pelvisCore.scale.set(1.06, 0.78, 0.76);
      const upperTunic = makeClayPart(new THREE.CylinderGeometry(0.24, 0.30, 0.34, 10), pal.robe, 0, -0.18, 0, { nonCached: true });
      upperTunic.scale.set(1.06, 1.0, 0.80);
      const lowerSkirtPivot = new THREE.Group();
      lowerSkirtPivot.name = 'lowerSkirtPivot';
      lowerSkirtPivot.position.set(0, -0.22, 0);
      const lowerTunic = makeClayPart(new THREE.CylinderGeometry(0.29, 0.37, 0.38, 10), pal.robe, 0, -0.14, 0, { nonCached: true });
      lowerTunic.scale.set(1.04, 1.0, 0.82);
      const trimHem = makeClayPart(new THREE.CylinderGeometry(0.372, 0.376, 0.055, 10), '#0284c7', 0, -0.32, 0, { nonCached: true, castShadow: false });
      trimHem.scale.set(1.04, 1.0, 0.82);
      lowerSkirtPivot.add(lowerTunic, trimHem);
      hipPivot.add(pelvisCore, upperTunic, lowerSkirtPivot);

      const waistTuck = makeClayPart(new THREE.IcosahedronGeometry(0.225, 1), pal.robe, 0, 0.98, 0, { nonCached: true, castShadow: false });
      waistTuck.scale.set(1.04, 0.62, 0.74);
      const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0);
      const vestOutfit = createSculptedDavidVestGroup(pal);
      const neck = makeClayPart(new THREE.CylinderGeometry(0.085, 0.105, 0.22, 10), pal.skin, 0, 1.60, 0, { castShadow: false });

      const lArm = createTurnaroundDiscipleArm(true, pal);
      const rArm = createTurnaroundDiscipleArm(false, pal);
      daggerMesh = createDaggerMesh();
      heldRobeCloth = createSeveredRobeClothMesh();
      const rGrip = rArm.getObjectByName('gripPoint');
      const lGrip = lArm.getObjectByName('gripPoint');
      if (rGrip) rGrip.add(daggerMesh); else rArm.add(daggerMesh);
      if (lGrip) lGrip.add(heldRobeCloth); else lArm.add(heldRobeCloth);

      const head = new THREE.Group();
      head.name = 'headPivot';
      head.position.set(0, 1.88, 0);
      addStandardFace(head, pal.skin, pal.eye, pal.brow, pal.mouth);
      if (typeof getHeroBoyHairCapGeo === 'function' && typeof getHeroBangChunkGeo === 'function') {
        const hOpt = { roughness: 0.88, metalness: 0.03 };
        const hairGrp = new THREE.Group();
        hairGrp.add(makeClayPart(getHeroBoyHairCapGeo(), pal.hair, 0, 0, 0, hOpt));
        const bangGeo = getHeroBangChunkGeo();
        const spikeGeo = typeof getHeroHairSpikeGeo === 'function' ? getHeroHairSpikeGeo() : null;
        const sideGeo = typeof getHeroSideburnGeo === 'function' ? getHeroSideburnGeo() : null;
        const addH = (geo, x, y, z, sx, sy, sz, rx, ry, rz, sh = true) => {
          if (!geo) return;
          const m = makeClayPart(geo, pal.hair, x, y, z, { ...hOpt, castShadow: sh });
          m.scale.set(sx, sy, sz);
          m.rotation.set(rx, ry, rz);
          hairGrp.add(m);
        };
        // 균형 잡힌 비대칭 가르마 앞머리 (이마 중앙 몰림 현상 완전 해소!)
        addH(bangGeo, -0.232, 0.256, 0.194, 0.135, 0.190, 0.088, -0.24,  0.46, -0.18, false);
        addH(bangGeo, -0.158, 0.284, 0.212, 0.132, 0.160, 0.084, -0.28,  0.24, -0.20, false);
        addH(bangGeo, -0.078, 0.302, 0.208, 0.172, 0.228, 0.094, -0.34,  0.10,  0.40, false);
        addH(bangGeo,  0.024, 0.304, 0.216, 0.184, 0.236, 0.100, -0.34, -0.04,  0.36, false);
        addH(bangGeo,  0.138, 0.292, 0.210, 0.182, 0.218, 0.102, -0.30, -0.26,  0.30, false);
        addH(bangGeo,  0.218, 0.272, 0.180, 0.158, 0.212, 0.102, -0.24, -0.44,  0.18, false);
        // 정수리 다면체 볼륨
        addH(spikeGeo, -0.072, 0.312,  0.018, 0.240, 0.106, 0.212,  0.08,  0.26,  0.28);
        addH(spikeGeo,  0.080, 0.310, -0.020, 0.232, 0.104, 0.208, -0.14, -0.22, -0.26);
        addH(spikeGeo,  0.000, 0.302, -0.125, 0.242, 0.104, 0.192, -0.50,  0.00,  0.00);
        // 뒤통수 & 목선 뒷머리
        addH(bangGeo, -0.135, 0.245, -0.275, 0.182, 0.212, 0.094,  0.22,  0.38, -0.10, false);
        addH(bangGeo,  0.000, 0.255, -0.292, 0.202, 0.222, 0.098,  0.22,  0.00,  0.00, false);
        addH(bangGeo,  0.135, 0.245, -0.275, 0.182, 0.212, 0.094,  0.22, -0.38,  0.10, false);
        addH(bangGeo, -0.090, 0.055, -0.310, 0.165, 0.200, 0.088, -0.44,  0.22, -0.05, false);
        addH(bangGeo,  0.090, 0.055, -0.310, 0.165, 0.200, 0.088, -0.44, -0.22,  0.05, false);
        // 양쪽 구레나룻 & 귀 뒤 연결
        addH(sideGeo, -0.280,  0.042,  0.056, 1.00, 1.00, 1.00,  0.02, 0,  0.03, false);
        addH(sideGeo,  0.280,  0.042,  0.056, 1.00, 1.00, 1.00,  0.02, 0, -0.03, false);
        addH(sideGeo, -0.265, -0.008, -0.095, 0.94, 1.06, 1.10, -0.06, 0,  0.04, false);
        addH(sideGeo,  0.265, -0.008, -0.095, 0.94, 1.06, 1.10, -0.06, 0, -0.04, false);
        const band = makeClayPart(new THREE.CylinderGeometry(0.308, 0.312, 0.052, 14), pal.headband, 0, 0.155, -0.012, { nonCached: true, castShadow: false });
        band.scale.set(1.02, 1.0, 1.01);
        const bandTailL = makeClayPart(new THREE.BoxGeometry(0.064, 0.20, 0.024), pal.headband, -0.04, 0.01, -0.325, { nonCached: true, castShadow: false });
        bandTailL.rotation.set(0.18, 0, 0.20);
        const bandTailR = makeClayPart(new THREE.BoxGeometry(0.064, 0.22, 0.024), pal.headband, 0.06, -0.01, -0.325, { nonCached: true, castShadow: false });
        bandTailR.rotation.set(0.22, 0, -0.24);
        head.add(hairGrp, band, bandTailL, bandTailR);
      } else {
        const hairCap = makeClayPart(new THREE.IcosahedronGeometry(0.292, 1), pal.hair, 0, 0.10, -0.04, { nonCached: true });
        hairCap.scale.set(1.08, 0.86, 1.08);
        const band = makeClayPart(new THREE.TorusGeometry(0.294, 0.028, 6, 14), pal.headband, 0, 0.14, -0.015, { nonCached: true, castShadow: false });
        band.rotation.x = Math.PI * 0.5;
        head.add(hairCap, band);
      }

      gRoot.add(lLeg, rLeg, hipPivot);
      wrapUpperBodyWithTorsoPivot(gRoot, [waistTuck, bodice, vestOutfit, neck, lArm, rArm, head]);
      const scaleVal = 0.98;
      gRoot.scale.setScalar(scaleVal);
      gRoot.userData = collectCharacterJointRig(gRoot, {
        hipPivot,
        lowerSkirtPivot,
        pelvisCore,
        walkPhase: 0.2,
        role: 'david_wilderness',
        daggerMesh,
        heldRobeCloth,
        baseScale: { x: scaleVal, y: scaleVal, z: scaleVal }
      });
    } else {
      gRoot = createSimpleFallbackCharacter('#fef3c7', '#854d0e', '#f1c29b', 0.98);
      daggerMesh = createDaggerMesh();
      heldRobeCloth = createSeveredRobeClothMesh();
      if (gRoot.userData.rArm) gRoot.userData.rArm.add(daggerMesh);
      if (gRoot.userData.lArm) gRoot.userData.lArm.add(heldRobeCloth);
      gRoot.userData.daggerMesh = daggerMesh;
      gRoot.userData.heldRobeCloth = heldRobeCloth;
    }

    const cg = new THREE.Group();
    cg.position.set(0, 1.25, -0.45);
    gRoot.add(cg);
    if (typeof carriedBlockGroup !== 'undefined') carriedBlockGroup = cg;
    if (typeof playerLimbs !== 'undefined') playerLimbs = gRoot.userData || {};
    if (hs) {
      if (daggerMesh) daggerMesh.visible = Boolean(hs.showDagger);
      if (heldRobeCloth) heldRobeCloth.visible = Boolean(hs.hasCutRobe);
    }
    return gRoot;
  }

  function setHeroPropsVisibility(showDagger, showCloth) {
    if (hs) {
      hs.showDagger = Boolean(showDagger);
      hs.hasCutRobe = Boolean(showCloth);
    }
    if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
      if (playerGroup.userData.daggerMesh) playerGroup.userData.daggerMesh.visible = Boolean(showDagger);
      if (playerGroup.userData.heldRobeCloth) playerGroup.userData.heldRobeCloth.visible = Boolean(showCloth);
    }
  }

  function createSculptedSaulRoyalCloak(pal) {
    // 1) 어깨를 감싸는 왕실 숄더 맨틀 + 황금 브로치
    const mantleGrp = new THREE.Group();
    mantleGrp.name = 'saulShoulderMantle';
    const mCols = 14, mRows = 4;
    const mOut = [], mIn = [];
    for (let r = 0; r < mRows; r++) {
      const vFrac = r / (mRows - 1);
      const oRow = [], iRow = [];
      for (let c = 0; c <= mCols; c++) {
        const phi = (c / mCols) * Math.PI * 2;
        const sP = Math.sin(phi), cP = Math.cos(phi);
        const frontM = Math.max(0, cP);
        const backM = Math.max(0, -cP);
        const sideM = Math.pow(Math.abs(sP), 1.5);
        const fold = 0.012 * Math.cos(phi * 5) * vFrac;
        let y, rx, rz, thick = 0.024;
        if (r === 0) { y = 1.60 - frontM * 0.03 + backM * 0.02; rx = 0.16; rz = 0.145; }
        else if (r === 1) { y = 1.52 - frontM * 0.05; rx = 0.36; rz = 0.235; }
        else if (r === 2) { y = 1.41 - backM * 0.07 - sideM * 0.03; rx = 0.455; rz = 0.275; }
        else { y = 1.35 + frontM * 0.03 - sideM * 0.07 - backM * 0.11 + fold * 0.4; rx = 0.485 + fold; rz = 0.295 + fold; }
        const ox = sP * rx, oz = cP * rz - backM * 0.02;
        const dXZ = Math.hypot(ox, oz) || 1;
        oRow.push([ox, y, oz]);
        iRow.push([ox - (ox / dXZ) * thick, y - (r === 0 ? 0.01 : 0), oz - (oz / dXZ) * thick]);
      }
      mOut.push(oRow); mIn.push(iRow);
    }
    const mantleGeos = buildPleatedClothShell(mOut, mIn, { closeEdges: false });
    mantleGrp.add(
      makeClayPart(mantleGeos.outerGeo, pal.cloak, 0, 0, 0, { nonCached: true, side: THREE.DoubleSide }),
      makeClayPart(mantleGeos.innerGeo, '#3b0764', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide })
    );
    const mantleTrim = createCurvedTrimStrip(mOut, mIn, mRows - 1, 0.042, 0.008);
    mantleGrp.add(makeClayPart(mantleTrim.outerGeo, pal.gold, 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide }));
    // 앞가슴 왕실 황금 브로치 & 홍옥 보석
    const brooch = makeClayPart(new THREE.OctahedronGeometry(0.068, 0), pal.gold, 0, 1.47, 0.25, { nonCached: true, castShadow: false, emissive: 0x854d0e, emissiveIntensity: 0.25 });
    const broochGem = makeClayPart(new THREE.OctahedronGeometry(0.038, 0), '#dc2626', 0, 1.47, 0.295, { nonCached: true, castShadow: false });
    mantleGrp.add(brooch, broochGem);

    // 2) 2단 관절 곡면 주름(Pleated) 망토 (상단 cloakPivot + 하단 cloakLowerPivot)
    const upRows = 5, allCols = 15, splitU = 0.52, splitCol = 9;
    function sampleCloakRingPoint(uTotal, cFrac) {
      // uTotal: 0(어깨 뒤 1.44) → 1(발뒤꿈치 위)
      const s = cFrac * 2 - 1; // -1(좌) ~ 0(중앙) ~ +1(우)
      const phiHalf = THREE.MathUtils.lerp(0.86, 1.06, Math.pow(uTotal, 0.80));
      const phi = Math.PI + s * phiHalf;
      const rx = THREE.MathUtils.lerp(0.45, 0.64, Math.pow(uTotal, 0.85));
      const rz = THREE.MathUtils.lerp(0.11, 0.24, Math.pow(uTotal, 0.82));
      const edgeFade = 1.0 - 0.25 * s * s;
      const pleatAmp = (0.012 + 0.036 * Math.pow(uTotal, 0.85)) * edgeFade;
      const pleat = Math.cos(s * Math.PI * 3.0) * pleatAmp; // 완벽 좌우 대칭 3파동 수직 주름
      const flareBack = -0.05 - uTotal * 0.14 - uTotal * uTotal * 0.07;
      const x = Math.sin(phi) * (rx + pleat * 0.35);
      const z = Math.cos(phi) * rz + flareBack - pleat;
      const yLocal = -uTotal * 1.24;
      const thick = 0.026;
      return {
        out: [x, yLocal, z],
        in: [x * 0.94, yLocal, z + thick]
      };
    }

    const cloakPivot = new THREE.Group();
    cloakPivot.name = 'saulCloakPivot';
    cloakPivot.position.set(0, 1.44, -0.10);

    const upOut = [], upIn = [];
    for (let r = 0; r < upRows; r++) {
      const u = (r / (upRows - 1)) * splitU; // 0 → splitU
      const oRow = [], iRow = [];
      for (let c = 0; c < allCols; c++) {
        const pt = sampleCloakRingPoint(u, c / (allCols - 1));
        oRow.push(pt.out); iRow.push(pt.in);
      }
      upOut.push(oRow); upIn.push(iRow);
    }
    const upGeos = buildPleatedClothShell(upOut, upIn, { closeTop: true, closeBottom: false, closeLeft: true, closeRight: true });
    cloakPivot.add(
      makeClayPart(upGeos.outerGeo, pal.cloak, 0, 0, 0, { nonCached: true, side: THREE.DoubleSide }),
      makeClayPart(upGeos.innerGeo, '#3b0764', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide })
    );

    // 하단 망토 관절 (천 표면 splitZ에 정확히 정렬 → 허리 꺾임 제로!)
    const splitY = -splitU * 1.24;
    const splitZ = sampleCloakRingPoint(splitU, 0.5).out[2];
    const cloakLowerPivot = new THREE.Group();
    cloakLowerPivot.name = 'saulCloakLowerPivot';
    cloakLowerPivot.position.set(0, splitY, splitZ);
    cloakPivot.add(cloakLowerPivot);

    function buildLowerCloakSegment(cStartIdx, cEndIdx, outHex, edgeOpts) {
      const segRows = 5;
      const oG = [], iG = [];
      for (let r = 0; r < segRows; r++) {
        const u = splitU + (r / (segRows - 1)) * (1.0 - splitU);
        const oRow = [], iRow = [];
        for (let c = cStartIdx; c <= cEndIdx; c++) {
          const pt = sampleCloakRingPoint(u, c / (allCols - 1));
          oRow.push([pt.out[0], pt.out[1] - splitY, pt.out[2] - splitZ]);
          iRow.push([pt.in[0],  pt.in[1]  - splitY, pt.in[2]  - splitZ]);
        }
        oG.push(oRow); iG.push(iRow);
      }
      const grp = new THREE.Group();
      const geos = buildPleatedClothShell(oG, iG, edgeOpts);
      grp.add(
        makeClayPart(geos.outerGeo, outHex, 0, 0, 0, { nonCached: true, side: THREE.DoubleSide }),
        makeClayPart(geos.innerGeo, '#3b0764', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide })
      );
      const trim = createCurvedTrimStrip(oG, iG, segRows - 1, 0.068, 0.009, { closeLeft: edgeOpts.closeLeft, closeRight: edgeOpts.closeRight });
      grp.add(makeClayPart(trim.outerGeo, pal.gold, 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide }));
      return { grp, oG, iG, topOut: oG[0], topIn: iG[0] };
    }

    // 절단 전 완벽 무봉제(동일 pal.cloak · emissive 0 · 내부 이음벽 open)
    const lowerMain = buildLowerCloakSegment(0, splitCol, pal.cloak, { closeTop: false, closeBottom: true, closeLeft: true, closeRight: false });
    cloakLowerPivot.add(lowerMain.grp);

    const hemSeg = buildLowerCloakSegment(splitCol, allCols - 1, pal.cloak, { closeTop: false, closeBottom: true, closeLeft: false, closeRight: true });
    const robeHemPiece = hemSeg.grp;
    robeHemPiece.name = 'saulRobeHemPiece';
    cloakLowerPivot.add(robeHemPiece);

    // 잘린 뒤 드러나는 ㄴ자 곡면 찢긴 단면 (#d8b4fe)
    const cutNotch = new THREE.Group();
    cutNotch.name = 'saulCutNotch';
    const horizNotch = createCurvedTrimStrip([hemSeg.topOut], [hemSeg.topIn], 0, 0.042, 0.011);
    cutNotch.add(makeClayPart(horizNotch.outerGeo, '#d8b4fe', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide }));
    const lastC = lowerMain.oG[0].length - 1;
    const vOut = [], vIn = [];
    for (let r = 0; r < lowerMain.oG.length; r++) {
      const pO = lowerMain.oG[r][lastC], pOPrev = lowerMain.oG[r][lastC - 1];
      const pI = lowerMain.iG[r][lastC];
      const tx = pOPrev[0] - pO[0], tz = pOPrev[2] - pO[2];
      const td = Math.hypot(tx, tz) || 1;
      const nx = pO[0] - pI[0], nz = pO[2] - pI[2];
      const nd = Math.hypot(nx, nz) || 1;
      const wOff = 0.036, oPad = 0.011;
      vOut.push([
        [pO[0] + (tx / td) * wOff + (nx / nd) * oPad, pO[1], pO[2] + (tz / td) * wOff + (nz / nd) * oPad],
        [pO[0] + (nx / nd) * oPad, pO[1], pO[2] + (nz / nd) * oPad]
      ]);
      vIn.push([
        [pI[0] + (tx / td) * wOff - (nx / nd) * (oPad * 0.5), pI[1], pI[2] + (tz / td) * wOff - (nz / nd) * (oPad * 0.5)],
        [pI[0] - (nx / nd) * (oPad * 0.5), pI[1], pI[2] - (nz / nd) * (oPad * 0.5)]
      ]);
    }
    const vertNotch = buildPleatedClothShell(vOut, vIn, { closeEdges: true });
    cutNotch.add(makeClayPart(vertNotch.outerGeo, '#d8b4fe', 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide }));
    cutNotch.visible = false;
    cloakLowerPivot.add(cutNotch);

    return { mantleGrp, cloakPivot, cloakLowerPivot, robeHemPiece, cutNotch };
  }

  function createSaulKingMesh() {
    const pal = {
      robe: '#6b21a8',
      robeShade: '#581c87',
      cloak: '#581c87',
      gold: '#facc15',
      bronze: '#b45309',
      skin: '#e2ae84',
      hair: '#1f1916',
      beard: '#241c18',
      eye: '#1c1917',
      brow: '#292524',
      mouth: '#a56958',
      sandal: '#5c371c',
      sandalSole: '#3b1f0c'
    };
    const gRoot = new THREE.Group();
    const scaleVal = 1.18; // 삼상 9:2 — 모든 백성보다 어깨 위만큼 큰 장신

    if (hasEp4TurnaroundRig()) {
      const lLeg = createTurnaroundDiscipleLeg(true, pal);
      const rLeg = createTurnaroundDiscipleLeg(false, pal);
      // 착석 시 허벅지 위를 덮는 자주색 로브 패널 (다리와 함께 수평 회전!)
      const lapRobeL = makeClayPart(new THREE.CylinderGeometry(0.118, 0.104, 0.34, 8), pal.robe, 0, -0.17, 0.036, { nonCached: true });
      const lapRobeR = makeClayPart(new THREE.CylinderGeometry(0.118, 0.104, 0.34, 8), pal.robe, 0, -0.17, 0.036, { nonCached: true });
      lapRobeL.scale.set(1.06, 1.0, 0.76);
      lapRobeR.scale.set(1.06, 1.0, 0.76);
      lapRobeL.visible = false;
      lapRobeR.visible = false;
      lLeg.add(lapRobeL);
      rLeg.add(lapRobeR);

      const hipPivot = new THREE.Group(); hipPivot.name = 'hipPivot'; hipPivot.position.set(0, 0.88, 0);
      // 1) 바위 위에 그대로 얹히는 상단 골반 치마
      const pelvisSkirt = makeClayPart(new THREE.CylinderGeometry(0.25, 0.32, 0.24, 10), pal.robe, 0, -0.02, 0, { nonCached: true });
      pelvisSkirt.scale.set(1.08, 1.0, 0.84);

      // 2) 서 있을 때/걸을 때만 펼쳐지는 하단 스커트 (앉으면 부드럽게 수축·숨김 → 바위 관통 제로!)
      const standingSkirtGroup = new THREE.Group();
      standingSkirtGroup.name = 'saulStandingSkirt';
      const upperSkirt = makeClayPart(new THREE.CylinderGeometry(0.26, 0.34, 0.38, 10), pal.robe, 0, -0.22, 0, { nonCached: true });
      upperSkirt.scale.set(1.08, 1.0, 0.82);
      const lowerSkirt = makeClayPart(new THREE.CylinderGeometry(0.33, 0.46, 0.56, 10), pal.robe, 0, -0.58, 0, { nonCached: true });
      lowerSkirt.scale.set(1.06, 1.0, 0.84);
      const skirtGold = makeClayPart(new THREE.CylinderGeometry(0.462, 0.466, 0.065, 10), pal.gold, 0, -0.84, 0, { nonCached: true, castShadow: false });
      skirtGold.scale.set(1.06, 1.0, 0.84);
      standingSkirtGroup.add(upperSkirt, lowerSkirt, skirtGold);

      // 3) 앉았을 때 허리→허벅지→무릎→정강이 앞·측면을 일체형으로 감싸는 곡면 착석 로브 드레이프
      const seatedFrontDrape = new THREE.Group();
      seatedFrontDrape.name = 'saulSeatedFrontDrape';
      const seatProf = [
        { y:  0.025, z: 0.04, hw: 0.285, dropY: 0.11, wrapZ: 0.00, ny: 1.00, nz: 0.00, shin: 0.0 },
        { y:  0.018, z: 0.19, hw: 0.275, dropY: 0.12, wrapZ: 0.02, ny: 0.98, nz: 0.18, shin: 0.0 },
        { y:  0.002, z: 0.34, hw: 0.268, dropY: 0.11, wrapZ: 0.05, ny: 0.84, nz: 0.54, shin: 0.15 },
        { y: -0.055, z: 0.455, hw: 0.270, dropY: 0.05, wrapZ: 0.12, ny: 0.38, nz: 0.92, shin: 0.45 },
        { y: -0.145, z: 0.468, hw: 0.282, dropY: 0.01, wrapZ: 0.17, ny: 0.08, nz: 0.99, shin: 0.78 },
        { y: -0.245, z: 0.458, hw: 0.298, dropY: 0.00, wrapZ: 0.19, ny: 0.00, nz: 1.00, shin: 0.95 },
        { y: -0.345, z: 0.442, hw: 0.315, dropY: 0.00, wrapZ: 0.20, ny: 0.00, nz: 1.00, shin: 1.00 },
        { y: -0.425, z: 0.426, hw: 0.330, dropY: 0.00, wrapZ: 0.21, ny: 0.00, nz: 1.00, shin: 1.00 }
      ];
      const dCols = 11;
      const dOut = [], dIn = [];
      for (let r = 0; r < seatProf.length; r++) {
        const p = seatProf[r];
        const oR = [], iR = [];
        for (let c = 0; c < dCols; c++) {
          const s = (c / (dCols - 1)) * 2 - 1; // -1(좌) ~ 0(중앙) ~ +1(우)
          const ang = s * (Math.PI * 0.52);
          const cA = Math.cos(ang), sA = Math.sin(ang);
          const sideWrap = 1 - Math.max(0, cA);
          const lapDip = (1 - p.shin) * (-0.016 * Math.cos(s * Math.PI * 2.0) * (1 - s * s));
          const shinPleat = p.shin * Math.cos(s * Math.PI * 2.0) * 0.016 * (1 - 0.3 * s * s);
          const x = sA * p.hw;
          const y = p.y - sideWrap * p.dropY + lapDip;
          const z = p.z - sideWrap * p.wrapZ + shinPleat;
          let nx = sA * 0.86, ny = p.ny * Math.max(0.15, cA), nz = p.nz * Math.max(0.15, cA);
          const nLen = Math.hypot(nx, ny, nz) || 1;
          nx /= nLen; ny /= nLen; nz /= nLen;
          oR.push([x, y, z]);
          iR.push([x - nx * 0.022, y - ny * 0.022, z - nz * 0.022]);
        }
        dOut.push(oR); dIn.push(iR);
      }
      const drapeGeos = buildPleatedClothShell(dOut, dIn, { closeEdges: true });
      seatedFrontDrape.add(
        makeClayPart(drapeGeos.outerGeo, pal.robe, 0, 0, 0, { nonCached: true, side: THREE.DoubleSide }),
        makeClayPart(drapeGeos.innerGeo, pal.robeShade, 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide })
      );
      const drapeTrim = createCurvedTrimStrip(dOut, dIn, seatProf.length - 1, 0.058, 0.008);
      seatedFrontDrape.add(makeClayPart(drapeTrim.outerGeo, pal.gold, 0, 0, 0, { nonCached: true, castShadow: false, side: THREE.DoubleSide }));
      seatedFrontDrape.visible = false;

      hipPivot.add(pelvisSkirt, standingSkirtGroup, seatedFrontDrape);

      const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.bronze, 0, 1.24, 0, { nonCached: true });
      const armorBand = makeClayPart(new THREE.CylinderGeometry(0.265, 0.275, 0.14, 10), pal.gold, 0, 0.99, 0, { nonCached: true });
      armorBand.scale.set(1.08, 1.0, 0.80);
      const neck = makeClayPart(new THREE.CylinderGeometry(0.095, 0.115, 0.22, 10), pal.skin, 0, 1.60, 0, { castShadow: false });

      // ★ 고도화된 왕실 숄더 맨틀 & 2단 관절 곡면 주름 망토!
      const royalCloak = createSculptedSaulRoyalCloak(pal);

      const lArm = createTurnaroundDiscipleArm(true, pal);
      const rArm = createTurnaroundDiscipleArm(false, pal);
      const spear = new THREE.Group();
      const shaft = makeClayPart(new THREE.CylinderGeometry(0.028, 0.024, 2.35, 6), '#5c371c', 0, 0.30, 0.04, { nonCached: true });
      const tip = makeClayPart(new THREE.ConeGeometry(0.068, 0.32, 5), '#e2e8f0', 0, 1.56, 0.04, { nonCached: true, castShadow: false });
      spear.add(shaft, tip);
      const rGrip = rArm.getObjectByName('gripPoint');
      if (rGrip) rGrip.add(spear); else rArm.add(spear);

      const head = new THREE.Group(); head.name = 'headPivot'; head.position.set(0, 1.88, 0);
      addStandardFace(head, pal.skin, pal.eye, pal.brow, pal.mouth, { stern: true });
      if (typeof getHeroBoyHairCapGeo === 'function' && typeof getHeroBangChunkGeo === 'function') {
        const hOpt = { roughness: 0.88, metalness: 0.03 };
        const hairGrp = new THREE.Group();
        hairGrp.add(makeClayPart(getHeroBoyHairCapGeo(), pal.hair, 0, 0, 0, hOpt));
        const bangGeo = getHeroBangChunkGeo();
        const spikeGeo = typeof getHeroHairSpikeGeo === 'function' ? getHeroHairSpikeGeo() : null;
        const sideGeo = typeof getHeroSideburnGeo === 'function' ? getHeroSideburnGeo() : null;
        const addH = (geo, x, y, z, sx, sy, sz, rx, ry, rz, sh = true) => {
          if (!geo) return;
          const m = makeClayPart(geo, pal.hair, x, y, z, { ...hOpt, castShadow: sh });
          m.scale.set(sx, sy, sz);
          m.rotation.set(rx, ry, rz);
          hairGrp.add(m);
        };
        // 사울 왕 정밀 옆가르마 숏컷 (양쪽 관자·이마 균형 커버 → 중앙 몰림 제로!)
        addH(bangGeo, -0.210, 0.254, 0.198, 0.145, 0.175, 0.090, -0.22,  0.38, -0.14, false);
        addH(bangGeo, -0.095, 0.282, 0.216, 0.165, 0.185, 0.095, -0.28,  0.14,  0.22, false);
        addH(bangGeo,  0.030, 0.290, 0.218, 0.180, 0.195, 0.098, -0.30, -0.08,  0.20, false);
        addH(bangGeo,  0.145, 0.276, 0.206, 0.160, 0.182, 0.094, -0.26, -0.28,  0.16, false);
        addH(bangGeo,  0.225, 0.250, 0.178, 0.135, 0.175, 0.090, -0.20, -0.44,  0.12, false);
        addH(spikeGeo, -0.065, 0.308,  0.015, 0.240, 0.106, 0.212,  0.08,  0.22,  0.20);
        addH(spikeGeo,  0.075, 0.306, -0.018, 0.236, 0.104, 0.208, -0.10, -0.20, -0.20);
        addH(spikeGeo,  0.000, 0.296, -0.130, 0.246, 0.104, 0.198, -0.48,  0.00,  0.00);
        // 귀 앞 구레나룻 (턱수염과 자연 연결) & 뒷머리 목덜미 보강
        addH(sideGeo, -0.278, 0.035, 0.056, 1.00, 1.04, 1.00, 0.02, 0,  0.03, false);
        addH(sideGeo,  0.278, 0.035, 0.056, 1.00, 1.04, 1.00, 0.02, 0, -0.03, false);
        const napeFill = makeClayPart(new THREE.CylinderGeometry(0.25, 0.27, 0.18, 8), pal.hair, 0, -0.06, -0.10, { nonCached: true, castShadow: false });
        napeFill.scale.set(1.02, 1.0, 0.78);
        hairGrp.add(napeFill);
        head.add(hairGrp);
      } else {
        const hairCap = makeClayPart(new THREE.IcosahedronGeometry(0.298, 1), pal.hair, 0, 0.10, -0.04, { nonCached: true });
        hairCap.scale.set(1.06, 0.84, 1.06);
        head.add(hairCap);
      }
      const beard = makeClayPart(new THREE.DodecahedronGeometry(0.20, 0), pal.beard, 0, -0.20, 0.15, { nonCached: true });
      beard.scale.set(1.08, 0.92, 0.68);
      const crownBand = makeClayPart(new THREE.CylinderGeometry(0.312, 0.306, 0.098, 14), pal.gold, 0, 0.215, -0.012, { nonCached: true, castShadow: false, emissive: 0x854d0e, emissiveIntensity: 0.22 });
      const crownGem = makeClayPart(new THREE.OctahedronGeometry(0.055, 0), '#dc2626', 0, 0.245, 0.308, { nonCached: true, castShadow: false });
      head.add(beard, crownBand, crownGem);

      gRoot.add(lLeg, rLeg, hipPivot);
      wrapUpperBodyWithTorsoPivot(gRoot, [bodice, armorBand, neck, royalCloak.mantleGrp, royalCloak.cloakPivot, lArm, rArm, head]);
      gRoot.scale.setScalar(scaleVal);
      gRoot.userData = collectCharacterJointRig(gRoot, {
        hipPivot, pelvisSkirt, standingSkirtGroup, seatedFrontDrape,
        lapRobeL, lapRobeR,
        cloakPivot: royalCloak.cloakPivot,
        cloakLowerPivot: royalCloak.cloakLowerPivot,
        robeHemPiece: royalCloak.robeHemPiece,
        cutNotch: royalCloak.cutNotch,
        spear, role: 'saul',
        baseScale: { x: scaleVal, y: scaleVal, z: scaleVal }
      });
    } else {
      const fb = createSimpleFallbackCharacter('#6b21a8', '#581c87', '#e2ae84', scaleVal);
      const robeHemPiece = makeClayPart(new THREE.BoxGeometry(0.32, 0.36, 0.14), '#7e22ce', 0.18, 0.45, -0.26, { nonCached: true });
      const cutNotch = makeClayPart(new THREE.BoxGeometry(0.30, 0.04, 0.15), '#d8b4fe', 0.18, 0.62, -0.26, { nonCached: true });
      cutNotch.visible = false;
      fb.add(robeHemPiece, cutNotch);
      fb.userData.robeHemPiece = robeHemPiece;
      fb.userData.cutNotch = cutNotch;
      return fb;
    }
    return gRoot;
  }

  function applySaulSeatedPose(saulRef, sitBlend) {
    if (!saulRef || !saulRef.mesh) return;
    const b = Math.max(0, Math.min(1, Number(sitBlend) || 0));
    saulRef.sitBlend = b;
    const rig = saulRef.mesh.userData;
    if (!rig) return;

    const baseY = getDavidHiddenGroundHeight(saulRef.x, saulRef.z);
    // 착석 시 바위 앞쪽 절반(+0.26m)에 걸터앉아 허벅지·무릎이 바위 밖으로 자연스럽게 뻗도록 정합!
    const fwdShift = 0.26 * b;
    const wx = saulRef.x + Math.sin(SAUL_REST_YAW) * fwdShift;
    const wz = saulRef.z + Math.cos(SAUL_REST_YAW) * fwdShift;
    saulRef.mesh.position.set(wx, baseY, wz);

    if (rig.hipPivot) rig.hipPivot.position.set(0, 0.88 - 0.36 * b, 0);
    if (rig.torsoPivot) {
      rig.torsoPivot.position.set(0, 0.96 - 0.36 * b, 0);
      rig.torsoPivot.rotation.set(0.08 * b, 0, 0);
    }
    if (rig.head) rig.head.rotation.x = 0.14 * b;

    if (rig.lLeg) { rig.lLeg.position.set(-0.142, 0.72 - 0.28 * b, 0.04 * b); rig.lLeg.rotation.set(-1.48 * b, 0, 0); }
    if (rig.rLeg) { rig.rLeg.position.set(0.142, 0.72 - 0.28 * b, 0.04 * b); rig.rLeg.rotation.set(-1.48 * b, 0, 0); }
    if (rig.lKnee) rig.lKnee.rotation.set(1.44 * b, 0, 0);
    if (rig.rKnee) rig.rKnee.rotation.set(1.44 * b, 0, 0);
    if (rig.lAnkle) rig.lAnkle.rotation.set(0.04 * b, 0, 0);
    if (rig.rAnkle) rig.rAnkle.rotation.set(0.04 * b, 0, 0);

    // 팔은 몸통 옆으로 자연스럽게 내려 두 손을 허벅지·무릎 위에 편안히 올려둠
    if (rig.lArm) rig.lArm.rotation.set(-0.16 * b, 0, 0.18 * b);
    if (rig.rArm) rig.rArm.rotation.set(-0.16 * b, 0, -0.18 * b);
    if (rig.lElbow) rig.lElbow.rotation.x = -0.64 * b;
    if (rig.rElbow) rig.rElbow.rotation.x = -0.64 * b;

    // 서기 스커트 ↔ 일체형 곡면 착석 로브 드레이프 전환 (바위 침하·무릎 노출 제로!)
    if (rig.standingSkirtGroup) {
      rig.standingSkirtGroup.visible = b < 0.55;
      rig.standingSkirtGroup.scale.set(1, Math.max(0.05, 1 - b * 0.85), 1);
    }
    if (rig.lapRobeL) rig.lapRobeL.visible = false;
    if (rig.lapRobeR) rig.lapRobeR.visible = false;
    if (rig.seatedFrontDrape) {
      rig.seatedFrontDrape.visible = b > 0.25;
      rig.seatedFrontDrape.position.set(0, 0, 0);
      rig.seatedFrontDrape.scale.set(1, 0.62 + 0.38 * b, 0.38 + 0.62 * b);
    }

    // 2단 관절 곡면 망토가 바위 등 뒤 모서리를 따라 부드럽게 흘러내림!
    if (rig.cloakPivot) {
      rig.cloakPivot.rotation.x = 0.05 + 0.36 * b;
    }
    if (rig.cloakLowerPivot) {
      rig.cloakLowerPivot.rotation.x = -0.30 * b;
    }

    const seatedHold = b > 0.65;
    if (rig.spear) rig.spear.visible = !seatedHold;
    if (saulLeaningSpear) saulLeaningSpear.visible = seatedHold;
  }

  function createSaulSoldierMesh(hasTorch = false, withPointLight = true) {
    const pal = {
      robe: '#7c2d12',
      robeShade: '#5c210e',
      armor: '#92400e',
      helm: '#b45309',
      gold: '#d97706',
      skin: '#e5b288',
      hair: '#292524',
      eye: '#1c1917',
      brow: '#292524',
      mouth: '#a56958',
      sandal: '#5c371c',
      sandalSole: '#3b1f0c'
    };
    const gRoot = new THREE.Group();
    let torchFlame = null;
    let torchLight = null;
    if (hasEp4TurnaroundRig()) {
      const lLeg = createTurnaroundDiscipleLeg(true, pal);
      const rLeg = createTurnaroundDiscipleLeg(false, pal);
      const hipPivot = new THREE.Group(); hipPivot.name = 'hipPivot'; hipPivot.position.set(0, 0.88, 0);
      const kilt = makeClayPart(new THREE.CylinderGeometry(0.24, 0.31, 0.46, 8), pal.robe, 0, -0.20, 0, { nonCached: true });
      kilt.scale.set(1.06, 1.0, 0.80);
      hipPivot.add(kilt);
      const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.armor, 0, 1.24, 0, { nonCached: true });
      const belt = makeClayPart(new THREE.CylinderGeometry(0.258, 0.264, 0.10, 8), '#451a03', 0, 0.99, 0, { nonCached: true });
      belt.scale.set(1.06, 1.0, 0.78);
      const neck = makeClayPart(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 8), pal.skin, 0, 1.60, 0, { castShadow: false });
      const lArm = createTurnaroundDiscipleArm(true, pal);
      const rArm = createTurnaroundDiscipleArm(false, pal);

      const shield = makeClayPart(new THREE.CylinderGeometry(0.30, 0.30, 0.06, 8), '#92400e', -0.06, -0.10, 0.14, { nonCached: true, castShadow: false });
      shield.rotation.x = Math.PI * 0.5;
      const lGrip = lArm.getObjectByName('gripPoint');
      if (lGrip) lGrip.add(shield); else lArm.add(shield);

      const rGrip = rArm.getObjectByName('gripPoint');
      if (hasTorch) {
        const tGrp = new THREE.Group();
        tGrp.add(makeClayPart(new THREE.CylinderGeometry(0.036, 0.026, 0.86, 6), '#451a03', 0, 0.26, 0.10, { nonCached: true, castShadow: false }));
        torchFlame = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.28, 6),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        torchFlame.position.set(0, 0.78, 0.10);
        tGrp.add(torchFlame);
        if (withPointLight) {
          torchLight = new THREE.PointLight(0xf97316, 1.25, 11.0);
          torchLight.position.set(0, 0.95, 0.10);
          tGrp.add(torchLight);
        }
        if (rGrip) rGrip.add(tGrp); else rArm.add(tGrp);
      } else {
        const sp = new THREE.Group();
        sp.add(makeClayPart(new THREE.CylinderGeometry(0.025, 0.022, 2.05, 6), '#5c371c', 0, 0.25, 0.05, { nonCached: true, castShadow: false }));
        sp.add(makeClayPart(new THREE.ConeGeometry(0.058, 0.28, 4), '#cbd5e1', 0, 1.35, 0.05, { nonCached: true, castShadow: false }));
        if (rGrip) rGrip.add(sp); else rArm.add(sp);
      }

      const head = new THREE.Group(); head.name = 'headPivot'; head.position.set(0, 1.88, 0);
      addStandardFace(head, pal.skin, pal.eye, pal.brow, pal.mouth, { stern: true });
      if (typeof getHeroSideburnGeo === 'function') {
        const sGeo = getHeroSideburnGeo();
        const sbL = makeClayPart(sGeo, pal.hair, -0.254, 0.030, 0.056, { roughness: 0.88, metalness: 0.03, castShadow: false });
        sbL.rotation.set(0.02, 0, 0.03);
        const sbR = makeClayPart(sGeo, pal.hair, 0.254, 0.030, 0.056, { roughness: 0.88, metalness: 0.03, castShadow: false });
        sbR.rotation.set(0.02, 0, -0.03);
        head.add(sbL, sbR);
      }
      const nape = makeClayPart(new THREE.CylinderGeometry(0.240, 0.258, 0.17, 8), pal.hair, 0, -0.06, -0.095, { nonCached: true, castShadow: false });
      nape.scale.set(1.0, 1.0, 0.76);
      const helm = makeClayPart(new THREE.SphereGeometry(0.314, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.50), pal.helm, 0, 0.130, -0.012, { nonCached: true });
      const crest = makeClayPart(new THREE.BoxGeometry(0.08, 0.22, 0.40), '#b91c1c', 0, 0.385, -0.04, { nonCached: true, castShadow: false });
      head.add(nape, helm, crest);

      gRoot.add(lLeg, rLeg, hipPivot);
      wrapUpperBodyWithTorsoPivot(gRoot, [bodice, belt, neck, lArm, rArm, head]);
      gRoot.userData = collectCharacterJointRig(gRoot, { torchFlame, torchLight, role: 'soldier' });
    } else {
      const fb = createSimpleFallbackCharacter('#7c2d12', '#92400e', '#e5b288', 1.0);
      fb.userData.torchFlame = null;
      return fb;
    }
    return gRoot;
  }

  function createDistantSaulSoldierMesh(variant = 0) {
    const grp = new THREE.Group();
    const kilt = makeClayPart(new THREE.CylinderGeometry(0.26, 0.34, 0.56, 6), variant % 2 === 0 ? '#7c2d12' : '#5c210e', 0, 0.50, 0, { nonCached: true, castShadow: false });
    const torso = makeClayPart(new THREE.CylinderGeometry(0.29, 0.24, 0.72, 6), '#92400e', 0, 1.12, 0, { nonCached: true, castShadow: false });
    const shield = makeClayPart(new THREE.CylinderGeometry(0.30, 0.30, 0.06, 6), '#92400e', -0.28, 1.06, 0.16, { nonCached: true, castShadow: false });
    shield.rotation.x = Math.PI * 0.5;
    const spear = makeClayPart(new THREE.CylinderGeometry(0.028, 0.024, 2.25, 5), '#5c371c', 0.30, 1.32, 0.08, { nonCached: true, castShadow: false });
    const spearTip = makeClayPart(new THREE.ConeGeometry(0.062, 0.28, 4), '#cbd5e1', 0.30, 2.52, 0.08, { nonCached: true, castShadow: false });
    const head = makeClayPart(new THREE.SphereGeometry(0.24, 7, 5), '#e5b288', 0, 1.80, 0, { nonCached: true, castShadow: false });
    const helm = makeClayPart(new THREE.SphereGeometry(0.29, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), '#b45309', 0, 1.89, -0.01, { nonCached: true, castShadow: false });
    const crest = makeClayPart(new THREE.BoxGeometry(0.08, 0.20, 0.36), '#b91c1c', 0, 2.13, -0.04, { nonCached: true, castShadow: false });
    grp.add(kilt, torso, shield, spear, spearTip, head, helm, crest);
    return grp;
  }

  function createSaulWarBanner(x, z, phase = 0) {
    const gy = getDavidHiddenGroundHeight(x, z);
    const poleGrp = new THREE.Group();
    poleGrp.position.set(x, gy, z);
    const pole = makeClayPart(new THREE.CylinderGeometry(0.06, 0.085, 5.4, 6), '#5c371c', 0, 2.7, 0, { nonCached: true, castShadow: false });
    const finial = makeClayPart(new THREE.OctahedronGeometry(0.18, 0), '#f59e0b', 0, 5.52, 0, { nonCached: true, castShadow: false });
    const bar = makeClayPart(new THREE.CylinderGeometry(0.045, 0.045, 1.55, 6), '#b45309', 0, 4.92, 0, { nonCached: true, castShadow: false });
    bar.rotation.z = Math.PI * 0.5;
    const flagPivot = new THREE.Group();
    flagPivot.position.set(0, 4.90, 0);
    const cloth = makeClayPart(new THREE.BoxGeometry(1.28, 2.15, 0.05), '#991b1b', 0, -1.08, 0.04, { nonCached: true, castShadow: false });
    const stripe = makeClayPart(new THREE.BoxGeometry(1.30, 0.24, 0.065), '#f59e0b', 0, -0.58, 0.045, { nonCached: true, castShadow: false });
    const hem = makeClayPart(new THREE.ConeGeometry(0.64, 0.52, 4), '#991b1b', 0, -2.38, 0.04, { nonCached: true, castShadow: false });
    hem.rotation.z = Math.PI;
    hem.rotation.y = Math.PI * 0.25;
    hem.scale.set(1.0, 1.0, 0.08);
    flagPivot.add(cloth, stripe, hem);
    poleGrp.add(pole, finial, bar, flagPivot);
    worldGroup.add(poleGrp);
    registerWorldCollider(x - 0.44, x + 0.44, z - 0.44, z + 0.44);
    armyBanners.push({ pivot: flagPivot, phase });
    return poleGrp;
  }

  // ★ v3.57.6: 부하 전용 다중 오픈-페이스(Open-Face) 헤어캡·케피예 두건 이중 폐곡면 셸 (16×6 정밀도 + 오각형 이마 코너 비관통 보정!)
  function getCompanionOpenFaceCapGeo(variant = 'hair_parted') {
    if (_companionOpenFaceCapCache[variant]) return _companionOpenFaceCapCache[variant];
    const isKeffiyeh = (variant === 'keffiyeh');
    const isShort = (variant === 'hair_short');
    const isParted = (variant === 'hair_parted');
    const cols = 16;
    const rows = 6;
    const outerRings = [];
    const innerRings = [];
    const apexOut = isKeffiyeh
      ? [0, 0.372, -0.014]
      : (isShort ? [0, 0.354, -0.012] : [isParted ? -0.010 : 0, 0.362, -0.012]);
    const apexIn = isKeffiyeh
      ? [0, 0.258, -0.008]
      : [0, 0.254, -0.010];
    for (let r = 1; r <= rows; r++) {
      const oRow = [];
      const iRow = [];
      const vFrac = r / rows;
      for (let c = 0; c < cols; c++) {
        const phi = (c / cols) * Math.PI * 2;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        const frontMask = Math.pow(Math.max(0, cosP), 1.35);
        const backMask = Math.max(0, -cosP);
        const sideMask = Math.max(0, 1 - frontMask - backMask);
        const earZone = Math.exp(-Math.pow((cosP + 0.05) / 0.28, 2)) * Math.pow(Math.abs(sinP), 2.5);
        const cornerBulge = Math.max(0, cosP) * Math.pow(Math.sin(phi * 2), 2) * 0.018;
        let thetaMax;
        if (isKeffiyeh) {
          thetaMax = 0.94 * frontMask + 2.34 * backMask + 1.72 * sideMask;
        } else if (isShort) {
          thetaMax = 1.04 * frontMask + 2.14 * backMask + 1.54 * sideMask - earZone * 0.26;
        } else if (isParted) {
          const dPart = Math.atan2(Math.sin(phi + 0.44), Math.cos(phi + 0.44));
          const partNotch = Math.exp(-Math.pow(dPart / 0.28, 2)) * 0.10;
          thetaMax = 1.08 * frontMask + 2.20 * backMask + 1.58 * sideMask - earZone * 0.26 - partNotch * frontMask;
        } else {
          thetaMax = 1.06 * frontMask + 2.20 * backMask + 1.58 * sideMask - earZone * 0.26;
        }
        const theta = vFrac * thetaMax;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const ridge = isKeffiyeh
          ? (0.004 * Math.sin(phi * 3 + r * 0.65))
          : (isShort
            ? (0.003 * Math.sin(phi * 5 + r * 0.7))
            : (0.005 * Math.sin(phi * 5 + r * 0.8) + 0.003 * Math.cos(phi * 3 - r * 1.1)));
        const backVol = backMask * Math.sin(vFrac * Math.PI) * (isKeffiyeh ? 0.044 : (isShort ? 0.032 : 0.045));
        const thick = (isKeffiyeh ? 0.034 : (isShort ? 0.028 : 0.036)) * (0.80 + 0.26 * Math.sin(vFrac * Math.PI)) + ridge;
        const browLift = Math.sin(vFrac * Math.PI) * (0.016 * frontMask + 0.010 * sideMask);
        let rx, ry, rz, zOff;
        if (isKeffiyeh) {
          rx = 0.302 + thick + cornerBulge;
          ry = 0.320 + thick * 0.85;
          rz = 0.296 + thick + backVol + cornerBulge;
          zOff = -0.010;
        } else if (isShort) {
          rx = 0.304 + thick + cornerBulge;
          ry = 0.312 + thick * 0.86;
          rz = 0.294 + thick + backVol + cornerBulge;
          zOff = -0.008;
        } else {
          rx = 0.308 + thick + cornerBulge;
          ry = 0.310 + thick * 0.88;
          rz = 0.294 + thick + backVol + cornerBulge;
          zOff = -0.008;
        }
        let ox = sinP * sinT * (rx + browLift);
        const oy = cosT * ry + 0.018;
        let oz = cosP * sinT * (rz + browLift) + zOff;
        if (r === rows && backMask > 0.25) {
          ox *= 0.90;
          oz += 0.018 * backMask;
        }
        const inScale = (r === rows) ? 0.82 : 0.84;
        oRow.push([ox, oy, oz]);
        iRow.push([ox * inScale, (oy - 0.018) * 0.88 + 0.018, oz * inScale]);
      }
      outerRings.push(oRow);
      innerRings.push(iRow);
    }
    const v = [];
    const pushTri = (a, b, c) => {
      v.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    const pushQuad = (a, b, c, d) => {
      pushTri(a, b, c);
      pushTri(a, c, d);
    };
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushTri(apexOut, outerRings[0][c], outerRings[0][cn]);
      pushTri(apexIn, innerRings[0][cn], innerRings[0][c]);
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const cn = (c + 1) % cols;
        pushQuad(outerRings[r][c], outerRings[r + 1][c], outerRings[r + 1][cn], outerRings[r][cn]);
        pushQuad(innerRings[r][c], innerRings[r][cn], innerRings[r + 1][cn], innerRings[r + 1][c]);
      }
    }
    const lastR = rows - 1;
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(outerRings[lastR][c], innerRings[lastR][c], innerRings[lastR][cn], outerRings[lastR][cn]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    geo.userData = Object.assign(geo.userData || {}, { _cached: true });
    _companionOpenFaceCapCache[variant] = geo;
    return geo;
  }

  // ★ v3.57.5: 이마 뿔 돌출 원천 차단용 구레나룻 헬퍼 ('full' / 'short' / 'slim')
  function addCompanionSideburns(hairGrp, colorHex, mode = 'full') {
    const sbOpt = { roughness: 0.88, metalness: 0.02, nonCached: true, castShadow: false };
    if (mode === 'slim') {
      const cylGeo = new THREE.CylinderGeometry(0.022, 0.014, 0.13, 6);
      cylGeo.scale(0.85, 1.0, 1.15);
      const sbL = makeClayPart(cylGeo, colorHex, -0.268, 0.008, 0.036, sbOpt);
      sbL.rotation.set(0.04, 0, 0.02);
      const sbR = makeClayPart(cylGeo, colorHex, 0.268, 0.008, 0.036, sbOpt);
      sbR.rotation.set(0.04, 0, -0.02);
      hairGrp.add(sbL, sbR);
      return;
    }
    const sbGeo = (typeof getHeroSideburnGeo === 'function')
      ? getHeroSideburnGeo()
      : new THREE.CylinderGeometry(0.028, 0.018, 0.18, 5);
    if (mode === 'short') {
      const sbL = makeClayPart(sbGeo, colorHex, -0.268, 0.024, 0.044, sbOpt);
      sbL.scale.set(0.88, 0.86, 0.88);
      sbL.rotation.set(0.02, 0, 0.03);
      const sbR = makeClayPart(sbGeo, colorHex, 0.268, 0.024, 0.044, sbOpt);
      sbR.scale.set(0.88, 0.86, 0.88);
      sbR.rotation.set(0.02, 0, -0.03);
      hairGrp.add(sbL, sbR);
    } else {
      const sbL = makeClayPart(sbGeo, colorHex, -0.274, 0.030, 0.048, sbOpt);
      sbL.rotation.set(0.02, 0, 0.03);
      const sbR = makeClayPart(sbGeo, colorHex, 0.274, 0.030, 0.048, sbOpt);
      sbR.rotation.set(0.02, 0, -0.03);
      hairGrp.add(sbL, sbR);
    }
  }

  // ★ v3.57.5: 부하 4종 수염 스타일 ('none' / 'short_trim' / 'square_full' / 'mustache_goatee')
  function addCompanionBeard(head, beardStyle, beardHex) {
    if (!beardStyle || beardStyle === 'none') return;
    const bOpt = { roughness: 0.88, metalness: 0.02, nonCached: true, castShadow: false };
    if (beardStyle === 'short_trim') {
      const beard = makeClayPart(new THREE.DodecahedronGeometry(0.145, 0), beardHex, 0, -0.185, 0.148, bOpt);
      beard.scale.set(1.00, 0.68, 0.54);
      head.add(beard);
    } else if (beardStyle === 'square_full') {
      const beardCore = makeClayPart(new THREE.BoxGeometry(0.240, 0.170, 0.150), beardHex, 0, -0.212, 0.172, bOpt);
      const jawL = makeClayPart(new THREE.BoxGeometry(0.062, 0.180, 0.145), beardHex, -0.162, -0.142, 0.122, bOpt);
      const jawR = makeClayPart(new THREE.BoxGeometry(0.062, 0.180, 0.145), beardHex, 0.162, -0.142, 0.122, bOpt);
      const stache = makeClayPart(new THREE.BoxGeometry(0.200, 0.046, 0.066), beardHex, 0, -0.095, 0.238, bOpt);
      head.add(beardCore, jawL, jawR, stache);
    } else if (beardStyle === 'mustache_goatee') {
      const stacheL = makeClayPart(new THREE.BoxGeometry(0.106, 0.046, 0.070), beardHex, -0.054, -0.095, 0.236, bOpt);
      stacheL.rotation.z = 0.16;
      const stacheR = makeClayPart(new THREE.BoxGeometry(0.106, 0.046, 0.070), beardHex, 0.054, -0.095, 0.236, bOpt);
      stacheR.rotation.z = -0.16;
      const goatee = makeClayPart(new THREE.ConeGeometry(0.084, 0.160, 5), beardHex, 0, -0.238, 0.180, bOpt);
      goatee.rotation.x = Math.PI;
      head.add(stacheL, stacheR, goatee);
    }
  }

  // ★ v3.57.5: 부하 11명 개성 프리셋 (전방 6명 idx 0..5 전원 서로 다른 헤어/두건 실루엣, 광야 흙빛 팔레트)
  const COMPANION_APPEARANCE_PRESETS = [
    { hairStyle: 'parted_wave',    beardStyle: 'square_full',     hair: '#3d281c', skin: '#e8ba92', robe: '#656958', robeShade: '#474a3e', cloak: '#d8ccb8', headwear: '#d8ccb8', headwearShade: '#b8aa94', band: '#8c5338', bandShade: '#693b25' },
    { hairStyle: 'keffiyeh_clean', beardStyle: 'mustache_goatee', hair: '#241c19', skin: '#dfb086', robe: '#6b5748', robeShade: '#4a3b30', cloak: '#e4dfd3', headwear: '#e4dfd3', headwearShade: '#c6bfb0', band: '#3f2e21', bandShade: '#2c1f16' },
    { hairStyle: 'curly_headband', beardStyle: 'short_trim',      hair: '#1f1916', skin: '#d7a379', robe: '#4c4945', robeShade: '#363330', cloak: '#c8bfb2', headwear: '#c8bfb2', headwearShade: '#a69c8e', band: '#9a4734', bandShade: '#743324' },
    { hairStyle: 'swept_short',    beardStyle: 'none',            hair: '#563826', skin: '#ecc29c', robe: '#5b6673', robeShade: '#404852', cloak: '#d2d6dc', headwear: '#d2d6dc', headwearShade: '#b0b6bf', band: '#7c5d3a', bandShade: '#5b4227' },
    { hairStyle: 'wrapped_turban', beardStyle: 'square_full',     hair: '#2c2a29', skin: '#e5b48c', robe: '#6e523d', robeShade: '#4e3828', cloak: '#d4be98', headwear: '#c9a66b', headwearShade: '#a38047', band: '#7a5c32', bandShade: '#5c4422' },
    { hairStyle: 'bandana_tied',   beardStyle: 'short_trim',      hair: '#3a251a', skin: '#e2b389', robe: '#645c53', robeShade: '#47413a', cloak: '#cfc7ba', headwear: '#5d6b52', headwearShade: '#434f3b', band: '#5d6b52', bandShade: '#434f3b' },
    { hairStyle: 'parted_wave',    beardStyle: 'square_full',     hair: '#5b5e63', skin: '#e6b993', robe: '#515861', robeShade: '#393f47', cloak: '#dfd8ca', headwear: '#dfd8ca', headwearShade: '#beb6a5', band: '#7a5a42', bandShade: '#59402e' },
    { hairStyle: 'wrapped_turban', beardStyle: 'mustache_goatee', hair: '#261d19', skin: '#d9a77e', robe: '#735847', robeShade: '#513c30', cloak: '#c6cdd6', headwear: '#758291', headwearShade: '#566270', band: '#4a5563', bandShade: '#363f4a' },
    { hairStyle: 'keffiyeh_clean', beardStyle: 'short_trim',      hair: '#432c1f', skin: '#eac099', robe: '#5e645b', robeShade: '#424740', cloak: '#ddd2be', headwear: '#ddd2be', headwearShade: '#bfb29c', band: '#4a3525', bandShade: '#322318' },
    { hairStyle: 'curly_headband', beardStyle: 'none',            hair: '#5a3b28', skin: '#e8ba92', robe: '#695f55', robeShade: '#4a423b', cloak: '#d7cab7', headwear: '#d7cab7', headwearShade: '#b8a995', band: '#a16b2f', bandShade: '#7a4f20' },
    { hairStyle: 'keffiyeh_clean', beardStyle: 'square_full',     hair: '#2c2a29', skin: '#dfb086', robe: '#4f4a45', robeShade: '#383430', cloak: '#dfd0b8', headwear: '#dfd0b8', headwearShade: '#c2b095', band: '#3f2e21', bandShade: '#2c1f16' }
  ];

  function createDavidCompanionMesh(variantIdx = 0) {
    const spec = COMPANION_APPEARANCE_PRESETS[variantIdx % COMPANION_APPEARANCE_PRESETS.length];
    const pal = {
      robe: spec.robe,
      robeShade: spec.robeShade,
      cloak: spec.cloak,
      headwear: spec.headwear,
      headwearShade: spec.headwearShade,
      band: spec.band,
      bandShade: spec.bandShade,
      skin: spec.skin,
      hair: spec.hair,
      eye: '#1c1917',
      brow: spec.hair,
      mouth: '#a56958',
      sandal: '#5c371c',
      sandalSole: '#3b1f0c'
    };
    if (!hasEp4TurnaroundRig()) {
      return createSimpleFallbackCharacter(pal.robe, pal.cloak, pal.skin, 0.96);
    }
    const gRoot = new THREE.Group();
    const lLeg = createTurnaroundDiscipleLeg(true, pal);
    const rLeg = createTurnaroundDiscipleLeg(false, pal);
    // ★ v3.56.15: 부하 웅크림 시 허벅지·무릎 피부가 드러나지 않도록 속바지/속튜닉 재질 적용 (공유 pal.skin 캐시 미오염)
    const underClothMat = makeMatteMat(pal.robeShade);
    [lLeg, rLeg].forEach((legGrp) => {
      if (!legGrp) return;
      legGrp.children.forEach((ch) => {
        if (ch.isMesh) ch.material = underClothMat;
      });
      const kneePivot = legGrp.getObjectByName('kneePivot');
      if (kneePivot) {
        kneePivot.children.forEach((ch) => {
          if (ch.isMesh && Math.abs(ch.position.y) < 0.05) {
            ch.material = underClothMat;
          }
        });
      }
    });

    // ★ v3.56.15: 골반·2단 치마자락 관절 리깅(hipPivot / pelvisCore / lowerSkirtPivot) 구축
    const hipPivot = new THREE.Group();
    hipPivot.name = 'hipPivot';
    hipPivot.position.set(0, 0.88, 0);
    const pelvisCore = makeClayPart(new THREE.IcosahedronGeometry(0.245, 1), pal.robe, 0, 0.04, 0, { nonCached: true });
    pelvisCore.scale.set(1.08, 0.82, 0.86);
    const upperTunic = makeClayPart(new THREE.CylinderGeometry(0.245, 0.30, 0.28, 10), pal.robe, 0, -0.10, 0, { nonCached: true });
    upperTunic.scale.set(1.08, 1.0, 0.86);
    const lowerSkirtPivot = new THREE.Group();
    lowerSkirtPivot.name = 'lowerSkirtPivot';
    lowerSkirtPivot.position.set(0, -0.22, 0);
    const lowerTunic = makeClayPart(new THREE.CylinderGeometry(0.295, 0.385, 0.42, 10), pal.robe, 0, -0.16, 0, { nonCached: true });
    lowerTunic.scale.set(1.06, 1.0, 0.90);
    const trimHem = makeClayPart(new THREE.CylinderGeometry(0.380, 0.392, 0.06, 10), pal.robeShade, 0, -0.34, 0, { nonCached: true, castShadow: false });
    trimHem.scale.set(1.06, 1.0, 0.90);
    lowerSkirtPivot.add(lowerTunic, trimHem);
    hipPivot.add(pelvisCore, upperTunic, lowerSkirtPivot);

    // 허리 연결부(굽힐 때 끊김/틈새 방지) · 어깨 숄 · 둥근 천 허리띠 + 늘어뜨린 매듭 자락
    const waistTuck = makeClayPart(new THREE.IcosahedronGeometry(0.235, 1), pal.robe, 0, 0.97, 0, { nonCached: true, castShadow: false });
    waistTuck.scale.set(1.06, 0.72, 0.80);
    const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0, { nonCached: true });
    const shawlGrp = new THREE.Group();
    const shawlCap = makeClayPart(new THREE.CylinderGeometry(0.215, 0.285, 0.22, 10), pal.cloak, 0, 1.41, -0.015, { nonCached: true, castShadow: false });
    shawlCap.scale.set(1.08, 1.0, 0.76);
    const shawlSash = makeClayPart(new THREE.CylinderGeometry(0.055, 0.072, 0.56, 8), pal.cloak, 0.02, 1.22, 0.04, { nonCached: true, castShadow: false });
    shawlSash.scale.set(1.20, 1.0, 2.25);
    shawlSash.rotation.z = 0.56;
    shawlGrp.add(shawlCap, shawlSash);
    const neck = makeClayPart(new THREE.CylinderGeometry(0.085, 0.105, 0.22, 8), pal.skin, 0, 1.60, 0, { castShadow: false });
    const sashGrp = new THREE.Group();
    const sashRing = makeClayPart(new THREE.TorusGeometry(0.232, 0.042, 6, 12), '#451a03', 0, 0.99, 0, { nonCached: true });
    sashRing.rotation.x = Math.PI * 0.5;
    sashRing.scale.set(1.08, 0.84, 1.0);
    const sashTail = makeClayPart(new THREE.CylinderGeometry(0.036, 0.048, 0.26, 6), '#451a03', -0.17, 0.85, 0.145, { nonCached: true, castShadow: false });
    sashTail.scale.set(1.15, 1.0, 0.55);
    sashTail.rotation.z = 0.16;
    sashTail.rotation.x = -0.14;
    sashGrp.add(sashRing, sashTail);
    const lArm = createTurnaroundDiscipleArm(true, pal);
    const rArm = createTurnaroundDiscipleArm(false, pal);
    const head = new THREE.Group(); head.name = 'headPivot'; head.position.set(0, 1.88, 0);
    addStandardFace(head, pal.skin, pal.eye, pal.brow, pal.mouth);

    // ★ v3.57.5: 6종 헤어/두건 + 4종 수염 (이마 양쪽 뿔 뭉침 전면 제거 & 11인 개성화)
    const hairGrp = new THREE.Group();
    const hOpt = { roughness: 0.88, metalness: 0.02, nonCached: true };
    if (spec.hairStyle === 'parted_wave') {
      const cap = makeClayPart(getCompanionOpenFaceCapGeo('hair_parted'), pal.hair, 0, 0, 0, hOpt);
      const waveTop = makeClayPart(new THREE.DodecahedronGeometry(0.145, 0), pal.hair, -0.05, 0.305, 0.025, hOpt);
      waveTop.scale.set(1.30, 0.48, 0.94);
      waveTop.rotation.z = -0.12;
      const waveR = makeClayPart(new THREE.DodecahedronGeometry(0.125, 0), pal.hair, 0.125, 0.286, 0.020, hOpt);
      waveR.scale.set(1.06, 0.44, 0.86);
      waveR.rotation.z = 0.18;
      const backHair = makeClayPart(new THREE.CylinderGeometry(0.268, 0.258, 0.24, 8), pal.hair, 0, -0.02, -0.105, hOpt);
      backHair.scale.set(1.02, 1.0, 0.78);
      hairGrp.add(cap, waveTop, waveR, backHair);
      addCompanionSideburns(hairGrp, pal.hair, 'full');
    } else if (spec.hairStyle === 'keffiyeh_clean') {
      const hood = makeClayPart(getCompanionOpenFaceCapGeo('keffiyeh'), pal.headwear, 0, 0, 0, hOpt);
      const cord = makeClayPart(new THREE.TorusGeometry(0.298, 0.022, 6, 16), pal.band, 0, 0.206, -0.014, { ...hOpt, castShadow: false });
      cord.rotation.x = Math.PI * 0.5 - 0.16;
      cord.scale.set(1.03, 0.98, 1.0);
      const hoodBack = makeClayPart(new THREE.CylinderGeometry(0.268, 0.322, 0.42, 8), pal.headwear, 0, -0.09, -0.118, hOpt);
      hoodBack.scale.set(1.02, 1.0, 0.80);
      hairGrp.add(hood, cord, hoodBack);
      addCompanionSideburns(hairGrp, pal.hair, 'slim');
    } else if (spec.hairStyle === 'curly_headband') {
      const cap = makeClayPart(getCompanionOpenFaceCapGeo('hair_clean'), pal.hair, 0, 0, 0, hOpt);
      hairGrp.add(cap);
      const curlOffsets = [
        [0, 0.326, 0.015], [-0.13, 0.300, 0.055], [0.13, 0.300, 0.055],
        [-0.23, 0.238, -0.015], [0.23, 0.238, -0.015],
        [-0.16, 0.242, -0.175], [0.16, 0.242, -0.175], [0, 0.272, -0.215],
        [0, 0.095, -0.275], [-0.17, 0.075, -0.225], [0.17, 0.075, -0.225]
      ];
      curlOffsets.forEach(([cx, cy, cz], ci) => {
        const curl = makeClayPart(new THREE.DodecahedronGeometry(ci < 3 ? 0.122 : 0.108, 0), pal.hair, cx, cy, cz, { ...hOpt, castShadow: ci < 5 });
        curl.scale.set(1.08, 0.90, 1.04);
        hairGrp.add(curl);
      });
      const band = makeClayPart(new THREE.TorusGeometry(0.320, 0.025, 6, 16), pal.band, 0, 0.162, -0.010, { ...hOpt, castShadow: false });
      band.rotation.x = Math.PI * 0.5 - 0.12;
      band.scale.set(1.03, 0.94, 1.0);
      const knot = makeClayPart(new THREE.DodecahedronGeometry(0.046, 0), pal.band, 0.04, 0.120, -0.320, { ...hOpt, castShadow: false });
      hairGrp.add(band, knot);
      addCompanionSideburns(hairGrp, pal.hair, 'full');
    } else if (spec.hairStyle === 'swept_short' || spec.hairStyle === 'short_crop') {
      // ★ v3.57.6: idx 3 청년 부하 등 — 비관통 'hair_parted' 캡 기반 풍성한 옆넘김 숏컷 (이마 관통/뿔 제로!)
      const cap = makeClayPart(getCompanionOpenFaceCapGeo('hair_parted'), pal.hair, 0, 0, 0, hOpt);
      const sweepMain = makeClayPart(new THREE.DodecahedronGeometry(0.150, 0), pal.hair, -0.045, 0.316, 0.032, hOpt);
      sweepMain.scale.set(1.36, 0.48, 0.98);
      sweepMain.rotation.z = -0.10;
      const sweepRight = makeClayPart(new THREE.DodecahedronGeometry(0.132, 0), pal.hair, 0.120, 0.296, 0.030, hOpt);
      sweepRight.scale.set(1.12, 0.44, 0.90);
      sweepRight.rotation.z = 0.16;
      const frontSweep = makeClayPart(new THREE.DodecahedronGeometry(0.115, 0), pal.hair, -0.020, 0.245, 0.175, { ...hOpt, castShadow: false });
      frontSweep.scale.set(1.48, 0.42, 0.62);
      frontSweep.rotation.set(0.18, 0.08, -0.06);
      const backSweep = makeClayPart(new THREE.DodecahedronGeometry(0.215, 0), pal.hair, 0, 0.02, -0.190, hOpt);
      backSweep.scale.set(1.06, 0.88, 0.80);
      const nape = makeClayPart(new THREE.CylinderGeometry(0.264, 0.254, 0.22, 8), pal.hair, 0, -0.025, -0.105, hOpt);
      nape.scale.set(1.02, 1.0, 0.78);
      hairGrp.add(cap, sweepMain, sweepRight, frontSweep, backSweep, nape);
      addCompanionSideburns(hairGrp, pal.hair, 'full');
    } else if (spec.hairStyle === 'wrapped_turban') {
      const underCap = makeClayPart(getCompanionOpenFaceCapGeo('hair_short'), pal.hair, 0, 0, 0, hOpt);
      const lowerWrap = makeClayPart(new THREE.TorusGeometry(0.300, 0.056, 7, 16), pal.headwear, 0, 0.210, -0.010, hOpt);
      lowerWrap.rotation.x = Math.PI * 0.5 - 0.13;
      lowerWrap.scale.set(1.05, 0.98, 1.02);
      const upperWrap = makeClayPart(new THREE.TorusGeometry(0.260, 0.058, 7, 14), pal.headwearShade, 0.01, 0.280, -0.018, hOpt);
      upperWrap.rotation.set(Math.PI * 0.5 - 0.06, 0, 0.08);
      upperWrap.scale.set(1.06, 1.00, 1.02);
      const dome = makeClayPart(new THREE.SphereGeometry(0.256, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.54), pal.headwear, 0, 0.240, -0.014, hOpt);
      dome.scale.set(1.02, 0.74, 1.00);
      const tuck = makeClayPart(new THREE.CylinderGeometry(0.036, 0.038, 0.16, 6), pal.headwearShade, 0.11, 0.236, 0.274, { ...hOpt, castShadow: false });
      tuck.rotation.set(0.22, 0, 0.88);
      const nape = makeClayPart(new THREE.CylinderGeometry(0.252, 0.242, 0.18, 8), pal.hair, 0, -0.035, -0.108, hOpt);
      nape.scale.set(1.00, 1.0, 0.76);
      hairGrp.add(underCap, lowerWrap, upperWrap, dome, tuck, nape);
      addCompanionSideburns(hairGrp, pal.hair, 'slim');
    } else {
      // 'bandana_tied'
      const cap = makeClayPart(getCompanionOpenFaceCapGeo('hair_clean'), pal.hair, 0, 0, 0, hOpt);
      const dome = makeClayPart(new THREE.SphereGeometry(0.334, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.44), pal.band, 0, 0.152, -0.018, hOpt);
      dome.rotation.x = -0.14;
      dome.scale.set(1.01, 0.80, 1.01);
      const browBand = makeClayPart(new THREE.TorusGeometry(0.322, 0.030, 6, 16), pal.bandShade, 0, 0.186, -0.012, { ...hOpt, castShadow: false });
      browBand.rotation.x = Math.PI * 0.5 - 0.15;
      browBand.scale.set(1.03, 0.96, 1.0);
      const knot = makeClayPart(new THREE.DodecahedronGeometry(0.052, 0), pal.bandShade, 0, 0.118, -0.334, { ...hOpt, castShadow: false });
      const tailL = makeClayPart(new THREE.BoxGeometry(0.056, 0.20, 0.022), pal.band, -0.048, -0.005, -0.344, { ...hOpt, castShadow: false });
      tailL.rotation.set(0.22, 0, -0.22);
      const tailR = makeClayPart(new THREE.BoxGeometry(0.056, 0.20, 0.022), pal.band, 0.048, -0.012, -0.344, { ...hOpt, castShadow: false });
      tailR.rotation.set(0.24, 0, 0.24);
      const nape = makeClayPart(new THREE.CylinderGeometry(0.268, 0.285, 0.27, 8), pal.hair, 0, -0.05, -0.112, hOpt);
      nape.scale.set(1.03, 1.0, 0.80);
      hairGrp.add(cap, dome, browBand, knot, tailL, tailR, nape);
      addCompanionSideburns(hairGrp, pal.hair, 'full');
    }
    head.add(hairGrp);
    addCompanionBeard(head, spec.beardStyle, pal.hair);
    gRoot.add(lLeg, rLeg, hipPivot);
    wrapUpperBodyWithTorsoPivot(gRoot, [waistTuck, bodice, shawlGrp, sashGrp, neck, lArm, rArm, head]);
    const scaleVal = 0.93 + ((variantIdx * 17) % 8) * 0.01;
    gRoot.scale.setScalar(scaleVal);
    gRoot.userData = collectCharacterJointRig(gRoot, {
      hipPivot,
      lowerSkirtPivot,
      pelvisCore,
      role: 'companion',
      baseScale: { x: scaleVal, y: scaleVal, z: scaleVal }
    });
    return gRoot;
  }

  function resetDavidPose(rig, resetRotations = false) {
    if (!rig) return;
    if (rig.lLeg) rig.lLeg.position.set(-0.142, 0.72, 0);
    if (rig.rLeg) rig.rLeg.position.set(0.142, 0.72, 0);
    if (rig.hipPivot) {
      rig.hipPivot.position.set(0, 0.88, 0);
      rig.hipPivot.rotation.set(0, 0, 0);
    }
    if (rig.lowerSkirtPivot) {
      rig.lowerSkirtPivot.position.set(0, -0.22, 0);
      rig.lowerSkirtPivot.rotation.set(0, 0, 0);
      rig.lowerSkirtPivot.scale.set(1, 1, 1);
    }
    if (rig.torsoPivot) {
      rig.torsoPivot.position.x = 0;
      rig.torsoPivot.position.z = 0;
      if (resetRotations) rig.torsoPivot.position.y = 0.96;
    }
    if (resetRotations) {
      if (rig.lLeg) rig.lLeg.rotation.set(0, 0, 0);
      if (rig.rLeg) rig.rLeg.rotation.set(0, 0, 0);
      if (rig.lKnee) rig.lKnee.rotation.set(0, 0, 0);
      if (rig.rKnee) rig.rKnee.rotation.set(0, 0, 0);
      if (rig.lAnkle) rig.lAnkle.rotation.set(0, 0, 0);
      if (rig.rAnkle) rig.rAnkle.rotation.set(0, 0, 0);
      if (rig.torsoPivot) rig.torsoPivot.rotation.set(0, 0, 0);
      if (rig.lArm) rig.lArm.rotation.set(0, 0, 0);
      if (rig.rArm) rig.rArm.rotation.set(0, 0, 0);
      if (rig.lElbow) rig.lElbow.rotation.x = 0;
      if (rig.rElbow) rig.rElbow.rotation.x = 0;
      if (rig.lWrist) rig.lWrist.rotation.x = 0;
      if (rig.rWrist) rig.rWrist.rotation.x = 0;
      if (rig.head) rig.head.rotation.set(0, 0, 0);
      if (rig.bodyRoot && rig.baseScale) {
        rig.bodyRoot.scale.set(rig.baseScale.x, rig.baseScale.y, rig.baseScale.z);
      }
    }
  }

  function applyNaturalDavidCrouch(rig, bendAmount, opts = {}) {
    if (!rig) return;
    const abs = Boolean(opts.absolute);
    if (abs) {
      resetDavidPose(rig, true);
    }
    const b = Math.max(0, Math.min(1, Number(bendAmount) || 0));
    if (b <= 0.001 && !opts.bowAmount && !opts.raiseCloth && !opts.raiseDagger && !opts.cutting) {
      if (!abs) resetDavidPose(rig, false);
      return;
    }

    if (opts.bowAmount && opts.bowAmount > 0.01) {
      const bw = Math.max(0, Math.min(1, opts.bowAmount));
      if (rig.torsoPivot) rig.torsoPivot.rotation.set(1.08 * bw, 0, 0);
      if (rig.head) rig.head.rotation.set(0.25 * bw, 0, 0);
      if (rig.lArm) rig.lArm.rotation.set(-0.65 * bw, 0, 0);
      if (rig.rArm) rig.rArm.rotation.set(-0.65 * bw, 0, 0);
      return;
    }

    if (b > 0.001) {
      const deep = Boolean(opts.deepHuddle);
      const L1 = 0.32, L2 = 0.40;
      const thighFlex = (deep ? -0.92 : -0.52) * b;
      const kneeFlex = (deep ? 1.72 : 0.98) * b;
      const ankleComp = -(thighFlex + kneeFlex);
      const hipDropY = L1 * (1 - Math.cos(thighFlex)) + L2 * (1 - Math.cos(thighFlex + kneeFlex));
      const hipBackZ = (deep ? 0.11 : 0.065) * b;
      const hipPitch = (deep ? 0.22 : 0.24) * b;
      const upperSpinePitch = (deep ? 0.30 : 0.28) * b;
      const waistY = (0.88 - hipDropY) + 0.08 * Math.cos(hipPitch);
      const waistZ = -hipBackZ + 0.08 * Math.sin(hipPitch);

      if (rig.lLeg) {
        rig.lLeg.position.set(-0.142, 0.72 - hipDropY, -hipBackZ);
        if (abs) rig.lLeg.rotation.set(thighFlex, 0, 0); else rig.lLeg.rotation.x += thighFlex;
      }
      if (rig.rLeg) {
        rig.rLeg.position.set(0.142, 0.72 - hipDropY, -hipBackZ);
        if (abs) rig.rLeg.rotation.set(thighFlex, 0, 0); else rig.rLeg.rotation.x += thighFlex;
      }
      if (rig.lKnee) { if (abs) rig.lKnee.rotation.set(kneeFlex, 0, 0); else rig.lKnee.rotation.x += kneeFlex; }
      if (rig.rKnee) { if (abs) rig.rKnee.rotation.set(kneeFlex, 0, 0); else rig.rKnee.rotation.x += kneeFlex; }
      if (rig.lAnkle) { if (abs) rig.lAnkle.rotation.set(ankleComp, 0, 0); else rig.lAnkle.rotation.x += ankleComp; }
      if (rig.rAnkle) { if (abs) rig.rAnkle.rotation.set(ankleComp, 0, 0); else rig.rAnkle.rotation.x += ankleComp; }
      if (rig.hipPivot) {
        rig.hipPivot.position.set(0, 0.88 - hipDropY, -hipBackZ);
        rig.hipPivot.rotation.set(hipPitch, 0, 0);
      }
      if (rig.lowerSkirtPivot) {
        rig.lowerSkirtPivot.position.set(0, -0.22 - (deep ? 0.02 : 0) * b, (deep ? 0.07 : 0.03) * b);
        rig.lowerSkirtPivot.rotation.set((deep ? -0.34 : -0.46) * (deep ? b : hipPitch), 0, 0);
        rig.lowerSkirtPivot.scale.set(1 + (deep ? 0.10 : 0.06) * b, 1 + (deep ? 0.04 : 0) * b, 1 + (deep ? 0.36 : 0.24) * b);
      }
      if (rig.torsoPivot) {
        if (abs) {
          rig.torsoPivot.position.set(0, waistY, waistZ);
          rig.torsoPivot.rotation.set(hipPitch + upperSpinePitch, 0, 0);
        } else {
          const animBobY = rig.torsoPivot.position.y - 0.96;
          rig.torsoPivot.position.set(0, waistY + animBobY, waistZ);
          rig.torsoPivot.rotation.x += (hipPitch + upperSpinePitch);
        }
      }
      if (abs) {
        if (deep) {
          if (rig.lArm) rig.lArm.rotation.set(-0.64 * b, 0, 0.16 * b);
          if (rig.rArm) rig.rArm.rotation.set(-0.64 * b, 0, -0.16 * b);
          if (rig.lElbow) rig.lElbow.rotation.x = -0.74 * b;
          if (rig.rElbow) rig.rElbow.rotation.x = -0.74 * b;
          if (rig.head) {
            rig.head.rotation.set(-0.36 * b, opts.lookAround ? Math.sin((opts.now || 0) * 0.0024) * 0.20 * b : 0, 0);
          }
        } else {
          if (rig.lArm) rig.lArm.rotation.set(-0.42 * b, 0, 0);
          if (rig.rArm) rig.rArm.rotation.set(-0.42 * b, 0, 0);
          if (rig.lElbow) rig.lElbow.rotation.x = -0.52 * b;
          if (rig.rElbow) rig.rElbow.rotation.x = -0.52 * b;
          if (rig.head) {
            rig.head.rotation.set(-0.30 * b, opts.lookAround ? Math.sin((opts.now || 0) * 0.0026) * 0.24 * b : 0, 0);
          }
        }
      } else {
        if (rig.lArm) rig.lArm.rotation.x = THREE.MathUtils.lerp(rig.lArm.rotation.x, -0.46, 0.55 * b);
        if (rig.rArm) rig.rArm.rotation.x = THREE.MathUtils.lerp(rig.rArm.rotation.x, -0.46, 0.55 * b);
        if (rig.lElbow) rig.lElbow.rotation.x -= 0.56 * b;
        if (rig.rElbow) rig.rElbow.rotation.x -= 0.56 * b;
        if (rig.head) {
          rig.head.rotation.x -= 0.34 * b;
          if (opts.lookAround) {
            rig.head.rotation.y += Math.sin((opts.now || 0) * 0.0026) * 0.28 * b;
          }
        }
      }
    }

    if (opts.cutting) {
      if (rig.rArm) rig.rArm.rotation.x = -1.18 + Math.sin((opts.now || 0) * 0.012) * 0.14;
      if (rig.rElbow) rig.rElbow.rotation.x = -0.35;
      if (rig.lArm) rig.lArm.rotation.x = -0.78;
    }
    if (opts.raiseDagger && opts.raiseDagger > 0.01 && rig.rArm) {
      const rd = Math.max(0, Math.min(1, opts.raiseDagger));
      rig.rArm.rotation.x = -2.05 * rd;
      if (rig.rElbow) rig.rElbow.rotation.x = -0.35 * rd;
    }
    if (opts.raiseCloth && opts.raiseCloth > 0.01 && rig.lArm) {
      const rc = Math.max(0, Math.min(1, opts.raiseCloth));
      rig.lArm.rotation.x = -2.55 * rc;
      rig.lArm.rotation.z = -0.18 * rc;
      if (rig.lElbow) rig.lElbow.rotation.x = -0.12 * rc;
    }
  }

  // -----------------------------------------------------------------------
  // 6. 엔게디 동굴 + 광야 협곡 3D 월드 빌더
  // -----------------------------------------------------------------------
  function addCaveRockPillar(x, z, r = 1.65, h = 11.2, registerBlocker = true) {
    const grp = new THREE.Group();
    const y = getDavidHiddenGroundHeight(x, z);
    const body = makeClayPart(new THREE.CylinderGeometry(r * 0.72, r * 1.06, h, 7), '#5c5349', 0, h * 0.5, 0, { nonCached: true });
    const collar = makeClayPart(new THREE.DodecahedronGeometry(r * 1.02, 0), '#4a423a', 0, 1.0, 0, { nonCached: true });
    collar.scale.set(1.05, 0.88, 1.02);
    const topCap = makeClayPart(new THREE.DodecahedronGeometry(r * 0.88, 0), '#6b5f52', 0, h - 0.8, 0, { nonCached: true });
    topCap.scale.set(1.12, 0.65, 1.05);
    grp.add(body, collar, topCap);
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    registerWallGroup(grp);
    const ch = r * 1.04 + PLAYER_COLLIDE_PAD;
    registerWorldCollider(x - ch, x + ch, z - ch, z + ch);
    if (registerBlocker) {
      registerSightBlocker(x - r * 0.96, x + r * 0.96, z - r * 0.96, z + r * 0.96, true);
    }
    return grp;
  }

  function addCaveBoulder(x, z, rx = 1.8, ry = 1.35, rz = 1.5, color = '#574e44', registerBlocker = true) {
    const y = getDavidHiddenGroundHeight(x, z);
    const m = makeClayPart(new THREE.DodecahedronGeometry(1.0, 0), color, x, y + ry * 0.62, z, { nonCached: true });
    m.scale.set(rx, ry, rz);
    m.rotation.set(0.18, (x * 0.7 + z * 0.3) % 6, 0.08);
    worldGroup.add(m);
    if (typeof wallMeshes !== 'undefined') wallMeshes.push(m);
    const hx = rx * 0.94 + PLAYER_COLLIDE_PAD;
    const hz = rz * 0.94 + PLAYER_COLLIDE_PAD;
    registerWorldCollider(x - hx, x + hx, z - hz, z + hz);
    if (registerBlocker) {
      registerSightBlocker(x - rx * 0.88, x + rx * 0.88, z - rz * 0.88, z + rz * 0.88);
    }
    return m;
  }

  // 다윗 키(1.8m)보다 크고 단단한 석회암 엄폐 바위벽 (병사 시야 부채꼴을 물리적으로 완벽 차단!)
  function addCoverRockWall(x, z, rx = 1.05, ry = 2.30, rz = 2.45, color = '#4b433a') {
    const y = getDavidHiddenGroundHeight(x, z);
    const grp = new THREE.Group();
    const main = makeClayPart(new THREE.DodecahedronGeometry(1.0, 0), color, 0, ry * 0.56, 0, { nonCached: true });
    main.scale.set(rx, ry * 0.64, rz);
    main.rotation.set(0.06, ((x * 0.5 + z * 0.2) % 0.35), 0.04);
    const base = makeClayPart(new THREE.CylinderGeometry(rx * 0.88, rx * 1.06, ry * 0.42, 7), '#423b33', 0, ry * 0.20, 0, { nonCached: true });
    base.scale.set(1.0, 1.0, Math.max(0.8, rz / rx));
    grp.add(base, main);
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    registerWallGroup(grp);
    const hx = rx * 0.94 + PLAYER_COLLIDE_PAD;
    const hz = rz * 0.94 + PLAYER_COLLIDE_PAD;
    registerWorldCollider(x - hx, x + hx, z - hz, z + hz);
    registerSightBlocker(x - rx * 0.95, x + rx * 0.95, z - rz * 0.95, z + rz * 0.95);
    return grp;
  }

  function getCaveCeilingVaultY(x, z) {
    const wallFrac = Math.min(1, Math.abs(x) / 15.2);
    let y = 13.4 - Math.pow(wallFrac, 2.1) * 6.8;
    if (z < -52.0) {
      y -= smoothstep(-52.0, -59.5, z) * 5.2;
    }
    if (z > 1.5) {
      y -= smoothstep(1.5, 5.5, z) * 1.4;
    }
    y += Math.sin(x * 0.42 + z * 0.19) * 0.48 + Math.cos(x * 0.27 - z * 0.31) * 0.38;
    return Math.max(4.6, y);
  }

  function getSkylightBeamTexture() {
    if (_skylightBeamTex) return _skylightBeamTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(c.width, c.height);
    const d = img.data;
    for (let py = 0; py < c.height; py++) {
      const v = py / (c.height - 1); // 0=top, 1=bottom
      const topFade = smoothstep(0.0, 0.14, v);
      const botDecay = Math.pow(Math.max(0, 1 - smoothstep(0.10, 0.97, v)), 1.35);
      const vertA = topFade * botDecay;
      for (let px = 0; px < c.width; px++) {
        const u = px / c.width;
        const streak = 0.62 + 0.24 * Math.sin(u * Math.PI * 6 + 0.4) + 0.14 * Math.sin(u * Math.PI * 14 + 1.2);
        const a = Math.max(0, Math.min(1, vertA * streak * 0.88));
        const idx = (py * c.width + px) * 4;
        d[idx] = 255;
        d[idx + 1] = Math.round(248 - v * 28);
        d[idx + 2] = Math.round(215 - v * 75);
        d[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    _skylightBeamTex = new THREE.CanvasTexture(c);
    _skylightBeamTex.wrapS = THREE.RepeatWrapping;
    _skylightBeamTex.wrapT = THREE.ClampToEdgeWrapping;
    return _skylightBeamTex;
  }

  function getSkylightFloorTexture() {
    if (_skylightFloorTex) return _skylightFloorTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0.0, 'rgba(255, 252, 225, 0.72)');
    g.addColorStop(0.38, 'rgba(253, 224, 71, 0.36)');
    g.addColorStop(0.74, 'rgba(251, 191, 36, 0.11)');
    g.addColorStop(1.0, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _skylightFloorTex = new THREE.CanvasTexture(c);
    return _skylightFloorTex;
  }

  function getDustMoteTexture() {
    if (_dustMoteTex) return _dustMoteTex;
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
    g.addColorStop(0.0, 'rgba(255, 252, 220, 1)');
    g.addColorStop(0.45, 'rgba(253, 224, 71, 0.65)');
    g.addColorStop(1.0, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    _dustMoteTex = new THREE.CanvasTexture(c);
    return _dustMoteTex;
  }

  function getShadowPadTexture() {
    if (_shadowPadTex) return _shadowPadTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0.0, 'rgba(8, 15, 35, 0.66)');
    g.addColorStop(0.62, 'rgba(8, 15, 35, 0.38)');
    g.addColorStop(1.0, 'rgba(8, 15, 35, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _shadowPadTex = new THREE.CanvasTexture(c);
    return _shadowPadTex;
  }

  function getCheckpointBeamTexture() {
    if (_cpBeamTex) return _cpBeamTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(c.width, c.height);
    const d = img.data;
    for (let py = 0; py < c.height; py++) {
      const v = py / (c.height - 1); // 0=top, 1=bottom
      const topFade = Math.pow(smoothstep(0.0, 0.82, v), 1.35);
      const botFeather = 1.0 - smoothstep(0.95, 1.0, v);
      const vertA = topFade * botFeather;
      for (let px = 0; px < c.width; px++) {
        const u = px / c.width;
        const streak = 0.66 + 0.20 * Math.sin(u * Math.PI * 6 + 0.3) + 0.14 * Math.sin(u * Math.PI * 14 + 1.1);
        const a = Math.max(0, Math.min(1, vertA * streak));
        const idx = (py * c.width + px) * 4;
        d[idx] = 255;
        d[idx + 1] = 255;
        d[idx + 2] = 255;
        d[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    _cpBeamTex = new THREE.CanvasTexture(c);
    _cpBeamTex.wrapS = THREE.RepeatWrapping;
    _cpBeamTex.wrapT = THREE.ClampToEdgeWrapping;
    return _cpBeamTex;
  }

  function getCheckpointSparkleTexture() {
    if (_cpSparkleTex) return _cpSparkleTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const half = 32;
    const halo = ctx.createRadialGradient(half, half, 1, half, half, 28);
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    halo.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
    halo.addColorStop(0.58, 'rgba(255, 255, 255, 0.26)');
    halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 64, 64);

    // 4방향 십자 별빛 광선
    ctx.save();
    ctx.translate(half, half);
    const drawRay = (rot) => {
      ctx.save();
      ctx.rotate(rot);
      const rg = ctx.createLinearGradient(0, -30, 0, 30);
      rg.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
      rg.addColorStop(0.45, 'rgba(255, 255, 255, 0.92)');
      rg.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
      rg.addColorStop(0.55, 'rgba(255, 255, 255, 0.92)');
      rg.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.8, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawRay(0);
    drawRay(Math.PI * 0.5);
    ctx.restore();
    _cpSparkleTex = new THREE.CanvasTexture(c);
    return _cpSparkleTex;
  }

  function addSkylightShaft(sk) {
    const x = sk.fx, z = sk.fz, radius = sk.radius;
    const dx = sk.dx, dz = sk.dz;
    const y = getDavidHiddenGroundHeight(x, z);
    const topY = getCaveCeilingVaultY(x + dx, z + dz);
    const dirVec = new THREE.Vector3(dx, topY, dz);
    const beamLen = dirVec.length() + 0.5;
    const beamQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec.clone().normalize());
    const beamTex = getSkylightBeamTexture();
    const floorTex = getSkylightFloorTexture();
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    // 1) 외곽 볼류메트릭 헤일로 원뿔 (천장 구멍 중심까지 정확히 정합!)
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a, map: beamTex, transparent: true, opacity: 0.24,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(sk.holeR * 0.78, radius * 1.12, beamLen, 18, 1, true), outerMat);
    outerBeam.position.set(dx * 0.5, topY * 0.5, dz * 0.5);
    outerBeam.quaternion.copy(beamQuat);
    outerBeam.userData._noWallFade = true;

    // 2) 내부 고휘도 코어 빔 원뿔
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb, map: beamTex, transparent: true, opacity: 0.26,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(sk.holeR * 0.42, radius * 0.56, beamLen, 14, 1, true), innerMat);
    innerBeam.position.set(dx * 0.5, topY * 0.5, dz * 0.5);
    innerBeam.quaternion.copy(beamQuat);
    innerBeam.userData._noWallFade = true;

    // 3) 교차 갓레이(God-Ray) 블레이드 2매
    const bladeHolder = new THREE.Group();
    bladeHolder.position.set(dx * 0.5, topY * 0.5, dz * 0.5);
    bladeHolder.quaternion.copy(beamQuat);
    const bladeMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7, map: beamTex, transparent: true, opacity: 0.15,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const bladeGeo = new THREE.PlaneGeometry(radius * 1.82, beamLen - 0.3);
    const bladeA = new THREE.Mesh(bladeGeo, bladeMat);
    const bladeB = new THREE.Mesh(bladeGeo, bladeMat);
    bladeB.rotation.y = Math.PI * 0.5;
    bladeA.userData._noWallFade = true;
    bladeB.userData._noWallFade = true;
    bladeHolder.add(bladeA, bladeB);

    // 4) 천장 채광 구멍 역광 글로우 디스크
    const capMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb, map: floorTex, transparent: true, opacity: 0.52,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const capDisc = new THREE.Mesh(new THREE.CircleGeometry(sk.holeR * 1.02, 18), capMat);
    capDisc.rotation.x = Math.PI * 0.5;
    capDisc.position.set(dx, topY - 0.15, dz);
    capDisc.userData._noWallFade = true;

    // 5) 부드러운 방사형 바닥 햇살 얼룩 (딱딱한 노란 테두리 링 없음!)
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, map: floorTex, transparent: true, opacity: 0.52,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.18, 24), poolMat);
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(0, 0.06, 0);
    pool.userData._noWallFade = true;

    // 6) 따뜻한 바닥 반사광 PointLight (그림자 OFF)
    const bounceLight = new THREE.PointLight(0xffe8a3, 0.78, radius * 3.6, 1.5);
    bounceLight.position.set(0.1, 2.3, -0.1);
    bounceLight.castShadow = false;

    grp.add(outerBeam, innerBeam, bladeHolder, capDisc, pool, bounceLight);
    worldGroup.add(grp);

    lightShaftMeshes.push({
      mesh: grp,
      outerMat, baseOuterOp: 0.24,
      innerMat, baseInnerOp: 0.26,
      bladeMat, baseBladeOp: 0.15,
      capMat, baseCapOp: 0.52,
      poolMat, basePoolOp: 0.52,
      bounceLight, baseLightInt: 0.78
    });
    lightPools.push({ x, z, r: radius - 0.15 });

    // 부유 햇살 먼지 메타 등록 (천장 구멍 → 바닥 사선 경로)
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius * 0.72;
      const frac = Math.random();
      skylightDustMeta.push({
        baseX: x + dx * frac + Math.cos(ang) * dist,
        baseZ: z + dz * frac + Math.sin(ang) * dist,
        yOff: y + 0.4 + frac * (topY - 0.9),
        hMin: y + 0.4,
        hMax: y + topY - 0.5,
        phase: Math.random() * Math.PI * 2,
        speedY: 0.22 + Math.random() * 0.32,
        swayAmp: 0.14 + Math.random() * 0.22
      });
    }
  }

  function buildSkylightDustMotes() {
    if (!skylightDustMeta.length || typeof worldGroup === 'undefined' || !worldGroup) return;
    const count = skylightDustMeta.length;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const m = skylightDustMeta[i];
      positions[i * 3] = m.baseX;
      positions[i * 3 + 1] = m.yOff;
      positions[i * 3 + 2] = m.baseZ;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: getDustMoteTexture(),
      color: 0xfef08a,
      size: 0.24,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    skylightDustPoints = new THREE.Points(geo, mat);
    skylightDustPoints.frustumCulled = false;
    skylightDustPoints.userData._noWallFade = true;
    worldGroup.add(skylightDustPoints);
  }

  function addShadowZone(x, z, r = 2.6, isCheckpoint = false, cpIdx = -1) {
    const y = getDavidHiddenGroundHeight(x, z);
    const basePadOp = 0.62;
    const baseRingOp = isCheckpoint ? 0.72 : 0.44;
    const padMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: getShadowPadTexture(),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const pad = new THREE.Mesh(new THREE.CircleGeometry(r * 1.12, 20), padMat);
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.set(x, y + 0.05, z);
    pad.visible = false;
    pad.userData._noWallFade = true;
    worldGroup.add(pad);

    const ringMat = new THREE.MeshBasicMaterial({
      color: isCheckpoint ? 0x38bdf8 : 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.16, r, 28), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(x, y + 0.08, z);
    ring.visible = false;
    ring.userData._noWallFade = true;
    worldGroup.add(ring);

    // ★ v3.56.16: 3거점 + 최종 깊은 은신처 모두 고시인성 볼류메트릭 이중 빛기둥·크리스탈·헤일로·파동 링·상승 스파클 장착
    let cpMarkerGrp = null;
    let cpOuterPillar = null;
    let cpInnerPillar = null;
    let cpOuterPillarMat = null;
    let cpInnerPillarMat = null;
    let cpCrystal = null;
    let cpCrystalMat = null;
    let cpHaloRing = null;
    let cpHaloMat = null;
    let cpPulseRing = null;
    let cpPulseMat = null;
    let cpSparkles = null;
    let cpSparkleMat = null;
    let cpSparkleMeta = null;
    const isFinalZone = cpIdx < 0;
    const pillarBaseH = isFinalZone ? 9.2 : 8.2;
    const crystalBaseY = isFinalZone ? 4.65 : 4.15;

    if (isCheckpoint) {
      cpMarkerGrp = new THREE.Group();
      cpMarkerGrp.position.set(x, y, z);
      cpMarkerGrp.userData._noWallFade = true;

      const beamTex = getCheckpointBeamTexture();
      const outerGeo = new THREE.CylinderGeometry(isFinalZone ? 0.56 : 0.38, isFinalZone ? 1.25 : 0.92, pillarBaseH, 16, 1, true);
      outerGeo.translate(0, pillarBaseH * 0.5, 0);
      cpOuterPillarMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        map: beamTex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      cpOuterPillar = new THREE.Mesh(outerGeo, cpOuterPillarMat);
      cpOuterPillar.userData._noWallFade = true;

      const innerGeo = new THREE.CylinderGeometry(isFinalZone ? 0.18 : 0.13, isFinalZone ? 0.44 : 0.32, pillarBaseH * 0.92, 12, 1, true);
      innerGeo.translate(0, pillarBaseH * 0.46, 0);
      cpInnerPillarMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        map: beamTex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      cpInnerPillar = new THREE.Mesh(innerGeo, cpInnerPillarMat);
      cpInnerPillar.userData._noWallFade = true;

      cpCrystalMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0
      });
      cpCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(isFinalZone ? 0.48 : 0.42, 0), cpCrystalMat);
      cpCrystal.position.set(0, crystalBaseY, 0);
      cpCrystal.scale.set(0.9, 1.45, 0.9);
      cpCrystal.userData._noWallFade = true;

      cpHaloMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      cpHaloRing = new THREE.Mesh(new THREE.TorusGeometry(isFinalZone ? 0.80 : 0.68, 0.045, 6, 20), cpHaloMat);
      cpHaloRing.position.set(0, crystalBaseY, 0);
      cpHaloRing.rotation.x = Math.PI * 0.36;
      cpHaloRing.userData._noWallFade = true;

      cpPulseMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      cpPulseRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.52, r * 0.66, 28), cpPulseMat);
      cpPulseRing.rotation.x = -Math.PI * 0.5;
      cpPulseRing.position.set(0, 0.11, 0);
      cpPulseRing.userData._noWallFade = true;

      const spCount = 26;
      const spPos = new Float32Array(spCount * 3);
      cpSparkleMeta = [];
      for (let k = 0; k < spCount; k++) {
        const ang = (k / spCount) * Math.PI * 2 + Math.random() * 0.4;
        const rad = 0.30 + Math.random() * Math.max(0.55, r * 0.58);
        const yFrac = Math.random();
        const speedY = 0.22 + Math.random() * 0.22;
        const rotSpeed = (0.75 + Math.random() * 0.75) * (k % 2 === 0 ? 1 : -1);
        cpSparkleMeta.push({ ang, rad, yFrac, speedY, rotSpeed });
        spPos[k * 3] = Math.cos(ang) * rad;
        spPos[k * 3 + 1] = 0.25 + yFrac * (pillarBaseH * 0.90);
        spPos[k * 3 + 2] = Math.sin(ang) * rad;
      }
      const spGeo = new THREE.BufferGeometry();
      spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
      cpSparkleMat = new THREE.PointsMaterial({
        map: getCheckpointSparkleTexture(),
        color: 0x7dd3fc,
        size: isFinalZone ? 0.58 : 0.50,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true
      });
      cpSparkles = new THREE.Points(spGeo, cpSparkleMat);
      cpSparkles.frustumCulled = false;
      cpSparkles.userData._noWallFade = true;

      cpMarkerGrp.add(cpOuterPillar, cpInnerPillar, cpCrystal, cpHaloRing, cpPulseRing, cpSparkles);
      cpMarkerGrp.visible = false;
      worldGroup.add(cpMarkerGrp);

      if (cpIdx >= 0) {
        worldLabels['cp_' + cpIdx] = createWorldLabelEl(
          `🚩 은신 거점 ${cpIdx + 1}/3`,
          'bg-sky-950/90 text-cyan-200 border border-cyan-300/80'
        );
      }
    }

    shadowZones.push({
      x, z, r, pad, ring, padMat, ringMat,
      basePadOp, baseRingOp, curVis: 0,
      isCheckpoint, cpIdx,
      pillarBaseH, crystalBaseY,
      focusMix: 0,
      pulsePhase: (cpIdx >= 0 ? cpIdx : 3) * 0.27,
      cpMarkerGrp,
      cpOuterPillar, cpInnerPillar, cpOuterPillarMat, cpInnerPillarMat,
      cpCrystal, cpCrystalMat,
      cpHaloRing, cpHaloMat,
      cpPulseRing, cpPulseMat,
      cpSparkles, cpSparkleMat, cpSparkleMeta
    });
  }

  function addPalmTree(x, z, scale = 1.0) {
    const grp = new THREE.Group();
    const y = getDavidHiddenGroundHeight(x, z);
    const trunk = makeClayPart(new THREE.CylinderGeometry(0.16, 0.28, 4.6, 6), '#8d5b34', 0, 2.3, 0, { nonCached: true });
    trunk.rotation.z = Math.sin(x) * 0.08;
    grp.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(Math.sin(x) * 0.18, 4.5, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const leaf = makeClayPart(new THREE.BoxGeometry(0.45, 0.08, 2.35), i % 2 === 0 ? '#15803d' : '#16a34a', 0, 0, 1.05, { nonCached: true });
      leaf.rotation.x = 0.28;
      const holder = new THREE.Group();
      holder.rotation.y = ang;
      holder.add(leaf);
      crown.add(holder);
    }
    grp.add(crown);
    grp.position.set(x, y, z);
    grp.scale.setScalar(scale);
    worldGroup.add(grp);
    const pr = 0.28 * scale + PLAYER_COLLIDE_PAD;
    registerWorldCollider(x - pr, x + pr, z - pr, z + pr);
    palmTrees.push({ crown, phase: Math.random() * 6.28 });
  }

  function createBeaconMesh() {
    const grp = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.80, 20, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 10;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.38, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.14;
    grp.add(beam, ring);
    grp.visible = false;
    grp.userData._noWallFade = true;
    worldGroup.add(grp);
    return grp;
  }

  function buildSculptedCaveCeilingMesh(skylights) {
    // 1) 동굴 벽면과 일체화된 아치형 석회암 돔 천장 (빛이 내려오는 3곳에만 자연 구멍 뚫기!)
    const zCenter = -27.25;
    const plane = new THREE.PlaneGeometry(34, 65.5, 36, 56);
    plane.rotateX(Math.PI * 0.5); // 아래(-Y) 방향 법선
    const nonIdx = plane.toNonIndexed();
    plane.dispose();
    const srcPos = nonIdx.attributes.position;
    const keptPos = [];
    const keptCol = [];
    const cDark = new THREE.Color(0x3d352d);
    const cMid = new THREE.Color(0x4a4036);
    const cWarm = new THREE.Color(0x7c6850);
    const tmpC = new THREE.Color();

    for (let i = 0; i + 2 < srcPos.count; i += 3) {
      const vx0 = srcPos.getX(i), vz0 = srcPos.getZ(i) + zCenter, vy0 = getCaveCeilingVaultY(vx0, vz0);
      const vx1 = srcPos.getX(i + 1), vz1 = srcPos.getZ(i + 1) + zCenter, vy1 = getCaveCeilingVaultY(vx1, vz1);
      const vx2 = srcPos.getX(i + 2), vz2 = srcPos.getZ(i + 2) + zCenter, vy2 = getCaveCeilingVaultY(vx2, vz2);
      const cx = (vx0 + vx1 + vx2) / 3;
      const cz = (vz0 + vz1 + vz2) / 3;

      let inHole = false;
      let rimGlow = 0;
      for (let s = 0; s < skylights.length; s++) {
        const sk = skylights[s];
        const hx = sk.fx + sk.dx;
        const hz = sk.fz + sk.dz;
        const d = Math.hypot(cx - hx, cz - hz);
        const ang = Math.atan2(cz - hz, cx - hx);
        const effR = sk.holeR * (1 + 0.15 * Math.sin(ang * 5 + s * 1.3) + 0.08 * Math.cos(ang * 3));
        if (d < effR) { inHole = true; break; }
        if (d < effR + 2.1) {
          rimGlow = Math.max(rimGlow, smoothstep(effR + 2.1, effR, d));
        }
      }
      if (inHole) continue;

      const ti = Math.floor(i / 3);
      tmpC.copy(ti % 2 === 0 ? cDark : cMid);
      if (rimGlow > 0.01) tmpC.lerp(cWarm, rimGlow * 0.72);
      const jit = 0.90 + (((ti * 17 + Math.round(cx * 3 + cz * 5)) & 15) / 15) * 0.18;
      const r = Math.min(1, tmpC.r * jit);
      const g = Math.min(1, tmpC.g * jit);
      const b = Math.min(1, tmpC.b * jit);
      keptPos.push(vx0, vy0, vz0, vx1, vy1, vz1, vx2, vy2, vz2);
      keptCol.push(r, g, b, r, g, b, r, g, b);
    }
    nonIdx.dispose();

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(keptPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(keptCol, 3));
    geo.computeVertexNormals();
    const ceilMat = makeMatteMat(0xffffff, {
      vertexColors: true, transparent: true, opacity: 1.0,
      depthWrite: true, side: THREE.DoubleSide, nonCached: true
    });
    const ceilMesh = new THREE.Mesh(geo, ceilMat);
    ceilMesh.receiveShadow = false;
    ceilMesh.castShadow = false;
    ceilMesh.userData._noWallFade = true;
    worldGroup.add(ceilMesh);
    caveCeilingMats.push(ceilMat);

    // 2) 각 채광 구멍 테두리의 불규칙 석회암 암석 림 + 상부 낮 하늘 발광 캡
    skylights.forEach((sk, sIdx) => {
      const hx = sk.fx + sk.dx;
      const hz = sk.fz + sk.dz;
      const topY = getCaveCeilingVaultY(hx, hz);
      const rockCnt = 8;
      for (let k = 0; k < rockCnt; k++) {
        const ang = (k / rockCnt) * Math.PI * 2 + sIdx * 0.4;
        const rr = sk.holeR * (1.06 + 0.12 * Math.sin(ang * 5 + sIdx * 1.3));
        const rx = hx + Math.cos(ang) * rr;
        const rz = hz + Math.sin(ang) * rr;
        const ry = getCaveCeilingVaultY(rx, rz) - 0.12;
        const rMat = makeMatteMat(k % 2 === 0 ? 0x6e5f4f : 0x5c5043, {
          transparent: true, opacity: 1.0, depthWrite: true, nonCached: true
        });
        const rimRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76 + (k % 3) * 0.12, 0), rMat);
        rimRock.position.set(rx, ry, rz);
        rimRock.scale.set(1.15, 0.72, 1.05);
        rimRock.rotation.set(k * 0.3, ang, 0.15);
        rimRock.userData._noWallFade = true;
        worldGroup.add(rimRock);
        caveCeilingMats.push(rMat);
      }
      // 구멍 바로 위 파란 낮 하늘 캡 (올려다볼 때 구멍 너머 맑은 낮 하늘이 선명하게 보임!)
      const skyCap = new THREE.Mesh(
        new THREE.CircleGeometry(sk.holeR * 1.65, 16),
        new THREE.MeshBasicMaterial({ color: 0xbce3ff, side: THREE.DoubleSide })
      );
      skyCap.rotation.x = Math.PI * 0.5;
      skyCap.position.set(hx, topY + 0.75, hz);
      skyCap.userData._noWallFade = true;
      worldGroup.add(skyCap);
    });
  }

  function buildEngediCaveAndWilderness() {
    // 1) 단일 연속 지형 (동굴 바닥 + 넓어진 엔게디 협곡 + S자 암벽 골목 + 오아시스 웅덩이 + 전망 바위)
    const terrain = buildFacetedTerrainMesh(124, 208, 60, 96, getDavidHiddenGroundHeight, (cx, cy, cz, col) => {
      const od = Math.hypot((cx - OASIS_POOL.x) / OASIS_POOL.rx, (cz - OASIS_POOL.z) / OASIS_POOL.rz);
      const gorgeRoadHalf = THREE.MathUtils.lerp(10.5, 4.4, smoothstep(46.0, 120.0, cz));
      const gorgeDist = Math.abs(cx - getGorgeCenterX(cz));
      if (cz <= 4.0) {
        // 동굴 석회암 바닥 (따뜻한 어두운 갈회색)
        col.setHex(Math.abs(cx) > 10.5 ? 0x3b3530 : 0x52483e);
      } else if (cz <= 9.0) {
        // 동굴 입구 빛/그늘 경계
        const t = smoothstep(4.0, 9.0, cz);
        _tmpColA.setHex(0x52483e);
        _tmpColB.setHex(0xd4a96a);
        col.copy(_tmpColA).lerp(_tmpColB, t);
      } else if (od < 0.92) {
        // 오아시스 연못 내부 자갈·청록 바닥
        _tmpColA.setHex(0x1f5f63);
        _tmpColB.setHex(0x587f6e);
        col.copy(_tmpColA).lerp(_tmpColB, smoothstep(0.15, 0.92, od));
      } else if (od < 1.55) {
        // 엔게디 오아시스 수풀·젖은 이끼 둑
        col.setHex(od < 1.22 ? 0x4d7c4f : 0x658f52);
      } else if (cy > 3.2) {
        // 지층 느낌이 살아있는 협곡 사암 절벽
        const band = Math.floor(cy * 0.55) % 3;
        col.setHex(band === 0 ? 0xc98a55 : (band === 1 ? 0xb87344 : 0xa25d36));
      } else if (Math.abs(cx) < 5.0 && cz > 9.0 && cz < 18.0) {
        // 전망 바위 석회암
        col.setHex(0xc9b08a);
      } else if (cz > 40.0 && gorgeDist < gorgeRoadHalf && cy < 3.4) {
        // 사울 군대가 행군해 온 암벽 골목 다져진 흙길
        col.setHex(0xe3c390);
      } else {
        // 광야 황토 모래
        col.setHex(0xd8b17b);
      }
    }, 24);
    worldGroup.add(terrain);

    // 2) 동굴 석회암 아치 벽면 (내면 콜라이더 정합!) & 아치형 천장 쉘 (구멍 3곳 포함!)
    const wallMatL = makeMatteMat(0x4b4238, { nonCached: true });
    for (let z = -54; z <= 4; z += 7.2) {
      const archHalfW = (z > -6) ? 14.5 : (13.6 + Math.sin(z * 0.14) * 1.1);
      // 좌/우 절벽 벽면 (외곽 정렬 → 실제 내면이 |x|≈11.4~12.6에 오도록 배치)
      [-1, 1].forEach(side => {
        const cx = side * (archHalfW + 2.55);
        const wBlock = new THREE.Mesh(new THREE.DodecahedronGeometry(4.6, 0), wallMatL);
        wBlock.scale.set(0.85, 2.5, 1.32);
        wBlock.position.set(cx, 5.2, z);
        wBlock.rotation.y = side * 0.18;
        wBlock.receiveShadow = true;
        wBlock.castShadow = false;
        wBlock.userData._noWallFade = true;
        worldGroup.add(wBlock);
        // 개별 벽면 바위 내면 콜라이더 (벽 뚫기 원천 차단!)
        const innerFace = Math.abs(cx) - 4.6 * 0.85;
        const blockHalfZ = 4.6 * 1.32 * 0.78;
        if (side < 0) {
          registerWorldCollider(-21.0, -(innerFace - PLAYER_COLLIDE_PAD), z - blockHalfZ, z + blockHalfZ);
        } else {
          registerWorldCollider(innerFace - PLAYER_COLLIDE_PAD, 21.0, z - blockHalfZ, z + blockHalfZ);
        }
      });
    }
    buildSculptedCaveCeilingMesh(CAVE_SKYLIGHTS);

    // 동굴 북쪽 깊은 뒤벽 (z = -59.5 — 다윗 시작 카메라와 충분한 여유)
    const backWall = makeClayPart(new THREE.BoxGeometry(34, 15, 4), '#3a322a', 0, 7.0, -59.5, { nonCached: true, castShadow: false });
    backWall.userData._noWallFade = true;
    worldGroup.add(backWall);

    // 입구 석회암 아치 & 자연 계단식 사암 산봉우리 (z = +5 — 양쪽 돌 산 어깨와 단단히 연결)
    [-13.8, 13.8].forEach(mx => {
      const mPillar = makeClayPart(new THREE.DodecahedronGeometry(4.2, 0), '#9b7b56', mx, 4.8, 5.2, { nonCached: true });
      mPillar.scale.set(1.25, 2.35, 1.25);
      worldGroup.add(mPillar);
      if (mx < 0) registerWorldCollider(-46.0, -8.6, 0.2, 10.6);
      else registerWorldCollider(8.6, 46.0, 0.2, 10.6);
    });
    // 동굴 양옆 산 어깨 → 야외 절벽 테이퍼 봉쇄 (우회 진입 원천 차단!)
    registerWorldCollider(-46.0, -14.8, 10.2, 14.5);
    registerWorldCollider(14.8, 46.0, 10.2, 14.5);
    [
      { x: -16.5, y: 7.4, z: 4.8, sx: 2.2, sy: 2.2, sz: 1.5, c: '#a67248' },
      { x: -11.0, y: 10.6, z: 4.8, sx: 2.1, sy: 1.5, sz: 1.5, c: '#9b714e' },
      { x: -5.4,  y: 12.2, z: 4.8, sx: 2.0, sy: 1.2, sz: 1.5, c: '#8f6b49' },
      { x: 0.0,   y: 12.8, z: 4.6, sx: 2.4, sy: 1.3, sz: 1.6, c: '#9b744f' },
      { x: 5.4,   y: 12.2, z: 4.8, sx: 2.0, sy: 1.2, sz: 1.5, c: '#8f6b49' },
      { x: 11.0,  y: 10.6, z: 4.8, sx: 2.1, sy: 1.5, sz: 1.5, c: '#9b714e' },
      { x: 16.5,  y: 7.4, z: 4.8, sx: 2.2, sy: 2.2, sz: 1.5, c: '#a67248' }
    ].forEach(rk => {
      const rMat = makeMatteMat(rk.c, { transparent: true, opacity: 1.0, depthWrite: true, nonCached: true });
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), rMat);
      rock.position.set(rk.x, rk.y, rk.z);
      rock.scale.set(rk.sx, rk.sy, rk.sz);
      rock.userData._noWallFade = true;
      worldGroup.add(rock);
      caveCeilingMats.push(rMat);
    });

    // 동굴 안쪽 종유석 장식 (아치 천장 곡면에 부착, 채광 구멍 구역 제외!)
    for (let i = 0; i < 16; i++) {
      const sx = -10.0 + ((i * 7.3) % 20.0);
      const sz = -50 + i * 3.5;
      let nearHole = false;
      for (let s = 0; s < CAVE_SKYLIGHTS.length; s++) {
        const sk = CAVE_SKYLIGHTS[s];
        if (Math.hypot(sx - (sk.fx + sk.dx), sz - (sk.fz + sk.dz)) < sk.holeR + 1.5) {
          nearHole = true; break;
        }
      }
      if (nearHole) continue;
      const stLen = 1.4 + (i % 3) * 0.45;
      const vaultY = getCaveCeilingVaultY(sx, sz);
      const st = makeClayPart(new THREE.ConeGeometry(0.42 + (i % 3) * 0.14, stLen, 5), '#5c5349', sx, vaultY - stLen * 0.42, sz, { nonCached: true, castShadow: false });
      st.rotation.x = Math.PI;
      st.userData._noWallFade = true;
      worldGroup.add(st);
    }

    // 3) 동굴 내부 연속 벽 콜라이더 & 서사적 입구 차단 콜라이더 (Step 5 완료 시 해제)
    registerWorldCollider(-46.0, -11.4, -58.0, 5.5);
    registerWorldCollider(11.4, 46.0, -58.0, 5.5);
    registerWorldCollider(-46.0, 46.0, -60.0, -51.4);
    caveBarrierCollider = registerWorldCollider(-14, 14, CAVE_EXIT_BARRIER_Z - 0.8, CAVE_EXIT_BARRIER_Z + 1.2);

    // 4) 구역 A: 깊은 은신처 대형 엄폐 바위 (z=-40.2) & 측면·최후방 은신 바위 3종 추가!
    addCaveBoulder(-5.8, -47.2, 2.2, 1.6, 1.8, '#4a423a');
    addCaveBoulder(5.6, -45.6, 2.0, 1.5, 1.7, '#4a423a');
    addCaveBoulder(-8.8, -36.8, 1.40, 1.20, 1.20, '#574e44');
    addCaveBoulder(0.0, -47.4, 1.95, 1.55, 1.35, '#4c443b');
    addCaveBoulder(-9.2, -43.2, 1.55, 1.55, 1.35, '#52493f');
    addCaveBoulder(9.2, -42.8, 1.55, 1.55, 1.35, '#52493f');
    // ★ 최종 은신 지점(DEEP_HIDEOUT_POS) 바로 앞 대형 3연석 은신 바위! (진짜 숨는 연출 + 시야 차폐!)
    {
      const hy = getDavidHiddenGroundHeight(0, -40.2);
      const mainRock = makeClayPart(new THREE.DodecahedronGeometry(1.0, 0), '#4b433a', 0.0, hy + 1.55, -40.2, { nonCached: true });
      mainRock.scale.set(2.8, 2.25, 1.45);
      mainRock.rotation.set(0.12, 0.35, 0.05);
      const leftRock = makeClayPart(new THREE.DodecahedronGeometry(1.0, 0), '#574e44', -2.5, hy + 1.22, -40.5, { nonCached: true });
      leftRock.scale.set(1.55, 1.75, 1.25);
      leftRock.rotation.set(-0.08, 1.1, 0.12);
      const rightRock = makeClayPart(new THREE.DodecahedronGeometry(1.0, 0), '#52493f', 2.5, hy + 1.25, -40.4, { nonCached: true });
      rightRock.scale.set(1.60, 1.80, 1.25);
      rightRock.rotation.set(0.10, -0.8, -0.09);
      worldGroup.add(mainRock, leftRock, rightRock);
      if (typeof wallMeshes !== 'undefined') wallMeshes.push(mainRock, leftRock, rightRock);
      registerWorldCollider(-4.25, 4.25, -42.05, -38.35);
      registerSightBlocker(-4.0, 4.0, -41.7, -38.7);
    }

    // 5) 구역 B: 빛과 그림자 회랑 (석순 기둥 · 거점별 대형 3D 엄폐 바위벽 · 사울 착석 바위 · 채광창 3곳)
    // ★ 거점 1/3 (8.0, -15.6) 앞 대형 엄폐 바위벽 (서쪽·남서쪽 시야 물리 차단, 남동·북동 통로 개방!)
    addCoverRockWall(4.65, -15.6, 1.05, 2.25, 2.45, '#4b433a');
    addCoverRockWall(5.65, -13.0, 1.15, 1.95, 1.05, '#554c42');
    // ★ 거점 2/3 (-8.0, -22.8) 앞 대형 엄폐 바위벽 (동쪽 시야 물리 차단 + 북동 석순 기둥 연결!)
    addCoverRockWall(-4.65, -22.8, 1.05, 2.40, 2.45, '#4b433a');
    addCaveRockPillar(-5.2, -25.8, 1.35, 11.4, true);
    // ★ 거점 3/3 (8.0, -32.4) 앞 대형 엄폐 바위벽 (서쪽·북서쪽 시야 물리 차단, 남동·북동 통로 개방!)
    addCoverRockWall(4.65, -32.4, 1.05, 2.35, 2.40, '#4b433a');
    addCoverRockWall(5.65, -34.9, 1.15, 2.00, 1.05, '#554c42');
    // 회랑 보조 석순 기둥 (거점 2 북쪽 출구 2.86m · 거점 3 남쪽 진입 통로 4.2m 시원하게 개방!)
    addCaveRockPillar(-6.0, -32.4, 1.40, 11.4, true);
    addCaveRockPillar(4.8, -23.6, 1.35, 11.4, true);
    addCaveRockPillar(-6.8, -14.8, 1.50, 11.4, true);

    // ★ 사울 왕이 들어와 걸터앉는 석회암 벤치형 휴식 바위 (상단 0.46m · 시선 정렬 · 창 거치 암석)
    {
      const sy = getDavidHiddenGroundHeight(SAUL_SEAT_ROCK_POS.x, SAUL_SEAT_ROCK_POS.z);
      const seatGrp = new THREE.Group();
      seatGrp.position.set(SAUL_SEAT_ROCK_POS.x, sy, SAUL_SEAT_ROCK_POS.z);
      seatGrp.rotation.y = SAUL_REST_YAW;
      const baseRock = makeClayPart(new THREE.CylinderGeometry(0.95, 1.12, 0.40, 8), '#5c5349', 0, 0.20, 0, { nonCached: true });
      baseRock.scale.set(1.12, 1.0, 0.46);
      const seatSlab = makeClayPart(new THREE.CylinderGeometry(0.96, 1.02, 0.12, 8), '#74695c', 0, 0.40, 0, { nonCached: true });
      seatSlab.scale.set(1.06, 1.0, 0.46);
      const sideRest = makeClayPart(new THREE.DodecahedronGeometry(0.58, 0), '#574e44', 1.38, 0.38, 0.12, { nonCached: true });
      sideRest.scale.set(1.08, 0.86, 0.96);
      seatGrp.add(baseRock, seatSlab, sideRest);
      worldGroup.add(seatGrp);
      registerWorldCollider(SAUL_SEAT_ROCK_POS.x - 1.38, SAUL_SEAT_ROCK_POS.x + 1.38, SAUL_SEAT_ROCK_POS.z - 0.88, SAUL_SEAT_ROCK_POS.z + 0.88);
      registerWorldCollider(SAUL_SEAT_ROCK_POS.x + 0.48, SAUL_SEAT_ROCK_POS.x + 2.38, SAUL_SEAT_ROCK_POS.z - 0.78, SAUL_SEAT_ROCK_POS.z + 1.10);

      // 사울이 앉아 있는 동안 바위 옆에 기대 세워 둔 왕의 창
      const spGrp = new THREE.Group();
      const sShaft = makeClayPart(new THREE.CylinderGeometry(0.032, 0.028, 2.6, 6), '#5c371c', 0, 1.3, 0, { nonCached: true });
      const sTip = makeClayPart(new THREE.ConeGeometry(0.075, 0.35, 5), '#e2e8f0', 0, 2.75, 0, { nonCached: true, castShadow: false });
      spGrp.add(sShaft, sTip);
      spGrp.position.set(1.26, 0, 0.14);
      spGrp.rotation.set(-0.22, 0, 0.26);
      spGrp.visible = false;
      seatGrp.add(spGrp);
      saulLeaningSpear = spGrp;
    }

    // 천장 채광창 볼류메트릭 빛 기둥 3곳 (아치 천장 구멍 중심과 1:1 정합!)
    CAVE_SKYLIGHTS.forEach(sk => addSkylightShaft(sk));
    buildSkylightDustMotes();

    // 핵심 그림자 은신 체크포인트 3거점 + 최종 깊은 은신처 (바위벽 뒤 안전 구역에만 정확히 정합!)
    addShadowZone(ENTRY_SHADOW_POS.x, ENTRY_SHADOW_POS.z, 1.95, true, 0);   // ★ 거점 1/3: 입구 바위 뒤
    addShadowZone(MID_CHECKPOINT_POS.x, MID_CHECKPOINT_POS.z, 2.00, true, 1); // ★ 거점 2/3: 중앙 바위 뒤
    addShadowZone(INNER_SHADOW_POS.x, INNER_SHADOW_POS.z, 1.95, true, 2);   // ★ 거점 3/3: 안쪽 바위 뒤
    addShadowZone(DEEP_HIDEOUT_POS.x, DEEP_HIDEOUT_POS.z, 3.4, true, -1);  // ★ 최종 깊은 은신처 (큰 3연석 바위 뒤!)

    // 6) 구역 D: 거대한 돌 산 아래 동굴 · 넓어진 엔게디 광야 협곡 · S자 암벽 골목 · 2단 곡면 폭포 오아시스!
    const strataPal = ['#d4a06a', '#c4824d', '#b4653c', '#9a5634', '#b8a082'];
    function addTerracedCliffStack(cx, cz, baseR, height, rotY, seed, registerCol = true) {
      const grp = new THREE.Group();
      const baseY = Math.max(-1.0, getDavidHiddenGroundHeight(cx, cz) - 1.2);
      // 지형 경사면 아래까지 깊게 박히는 사암 암반 기둥 (공중 부양 0%!)
      const skirtH = Math.max(4.2, baseY + 3.8);
      const skirt = makeClayPart(new THREE.CylinderGeometry(baseR * 1.02, baseR * 1.32, skirtH, 7), strataPal[(seed + 3) % strataPal.length], 0, -skirtH * 0.5 + 1.2, 0, { nonCached: true });
      skirt.scale.set(1.18, 1.0, 1.32);
      skirt.rotation.y = rotY;
      // 하단 넓은 기저부
      const low = makeClayPart(new THREE.DodecahedronGeometry(baseR, 0), strataPal[(seed + 3) % strataPal.length], 0, height * 0.24, 0, { nonCached: true });
      low.scale.set(1.18, (height * 0.42) / baseR, 1.32);
      low.rotation.set(0.08 * Math.sin(seed), rotY, 0.05 * Math.cos(seed));
      // 중단 수평 지층 테라스 (밝은 황토/석회암)
      const midR = baseR * 0.78;
      const mid = makeClayPart(new THREE.CylinderGeometry(midR * 0.92, midR * 1.12, height * 0.34, 7), strataPal[seed % 2 === 0 ? 4 : 0], (seed % 2 === 0 ? 0.55 : -0.55), height * 0.52, (seed % 3 - 1) * 0.45, { nonCached: true });
      mid.scale.set(1.12, 1.0, 1.24);
      mid.rotation.y = rotY + 0.35;
      // 상단 테라코타 암봉
      const topR = baseR * 0.62;
      const top = makeClayPart(new THREE.DodecahedronGeometry(topR, 0), strataPal[(seed + 1) % 3 + 1], (seed % 2 === 0 ? -0.35 : 0.35), height * 0.78, 0.2, { nonCached: true });
      top.scale.set(1.06, (height * 0.30) / topR, 1.18);
      top.rotation.set(0.12, rotY + 0.7, -0.06);
      grp.add(skirt, low, mid, top);
      grp.position.set(cx, baseY, cz);
      grp.userData._noWallFade = true;
      worldGroup.add(grp);
      if (registerCol) {
        // 실제 하단 암반(skirt) 외곽 기준 밀착 콜라이더 자동 등록 (절벽 통과 원천 차단!)
        const hx = baseR * 1.48 + PLAYER_COLLIDE_PAD;
        const hz = baseR * 1.56 + PLAYER_COLLIDE_PAD;
        registerWorldCollider(cx - hx, cx + hx, cz - hz, cz + hz);
      }
      return grp;
    }

    // ★ 거대한 엔게디 돌 산(Mountain Massif) — 동굴 양옆 완전 봉쇄 + 채광창 상부(|x|<=13.5, z∈[-44,4]) 개방 유지 + 동굴 뒤쪽 주봉!
    {
      const mtnPal = ['#7c6d5d', '#8d7963', '#6b5e50', '#a47f58', '#b89468'];
      const addMtnCrag = (mx, my, mz, rx, ry, rz, colHex, rotY = 0) => {
        const m = makeClayPart(new THREE.DodecahedronGeometry(1.0, 0), colHex, mx, my, mz, { nonCached: true, castShadow: false });
        m.scale.set(rx, ry, rz);
        m.rotation.set(0.06, rotY, -0.05);
        m.userData._noWallFade = true;
        worldGroup.add(m);
        return m;
      };
      // 양쪽 거대 산 어깨 (|x| = 19..46, z = -62..+12.5 — 동굴 입구 양옆 틈 완전 제거!)
      [-1, 1].forEach(side => {
        addMtnCrag(side * 23.5, 9.5,   6.0, 10.5, 13.5,  8.5, mtnPal[side < 0 ? 3 : 4], side * 0.2);
        addMtnCrag(side * 26.5, 13.5, -5.0, 12.5, 16.5, 10.5, mtnPal[1], side * 0.5);
        addMtnCrag(side * 28.0, 17.5,-20.0, 14.0, 20.5, 13.0, mtnPal[0], -side * 0.3);
        addMtnCrag(side * 28.5, 19.5,-36.0, 14.5, 22.0, 13.5, mtnPal[2], side * 0.4);
        addMtnCrag(side * 39.0, 14.0,  2.5, 11.5, 17.5, 11.0, mtnPal[3], side * 0.7);
        addMtnCrag(side * 42.0, 19.5,-16.0, 13.5, 23.0, 14.0, mtnPal[1], -side * 0.4);
        addMtnCrag(side * 41.0, 21.5,-38.0, 14.5, 25.0, 15.0, mtnPal[0], side * 0.3);
      });
      // 동굴 뒤쪽부터 웅장하게 치솟는 계단식 주봉(主峰) — z <= -50 (채광 구역 개방 완벽 유지!)
      [
        [-32, 16.0, -56, 15, 20, 11, mtnPal[2], 0.3],
        [  0, 18.0, -59, 20, 21, 10, mtnPal[0], 0.1],
        [ 32, 16.5, -56, 15, 20, 11, mtnPal[2], -0.4],
        [-22, 23.0, -67, 16, 23, 13, mtnPal[3], 0.5],
        [  2, 27.5, -72, 20, 27, 14, mtnPal[1], -0.2],
        [ 24, 22.5, -66, 16, 22, 13, mtnPal[4], 0.6],
        [ -8, 32.0, -79, 15, 26, 13, mtnPal[3], 0.35],
        [ 14, 30.0, -78, 13, 24, 12, mtnPal[0], -0.45]
      ].forEach(c => addMtnCrag(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]));
    }

    // 서쪽 절벽 (각기 다른 높이·깊이·돌출 기둥 + 자동 콜라이더!)
    [
      [-26.5, 13.0, 4.6, 12.8, 0.22, 0],
      [-29.0, 21.5, 5.2, 16.8, 0.78, 1],
      [-26.5, 31.0, 4.2, 11.4, 1.15, 2],
      [-28.8, 39.5, 5.4, 18.2, 0.45, 3],
      [-26.8, 48.0, 4.8, 14.5, 1.60, 4]
    ].forEach(c => addTerracedCliffStack(c[0], c[1], c[2], c[3], c[4], c[5], true));

    // 서쪽 자연 사암 바위 아치 & 돌출 바위 기둥 (포토스팟 랜드마크!)
    {
      const ay = getDavidHiddenGroundHeight(-21.2, 29.0);
      const archGrp = new THREE.Group();
      const pilA = makeClayPart(new THREE.CylinderGeometry(1.15, 1.75, 8.6, 7), '#c4824d', 0, 4.2, -3.4, { nonCached: true });
      const pilB = makeClayPart(new THREE.CylinderGeometry(1.25, 1.85, 8.8, 7), '#b4653c', -0.4, 4.3, 3.4, { nonCached: true });
      const span = makeClayPart(new THREE.DodecahedronGeometry(2.6, 0), '#d4a06a', -0.1, 8.8, 0, { nonCached: true });
      span.scale.set(0.95, 0.62, 2.25);
      const cap = makeClayPart(new THREE.DodecahedronGeometry(1.8, 0), '#9a5634', -0.2, 9.6, -1.0, { nonCached: true });
      cap.scale.set(0.9, 0.45, 1.65);
      archGrp.add(pilA, pilB, span, cap);
      archGrp.position.set(-21.2, ay - 0.3, 29.0);
      worldGroup.add(archGrp);
      // 아치 기둥 콜라이더
      registerWorldCollider(-23.0, -19.4, 24.0, 27.2);
      registerWorldCollider(-23.4, -19.6, 30.8, 34.0);
    }

    // 동쪽 절벽 (오아시스 물놀이 동선 보존 + 자동 밀착 콜라이더!)
    [
      [27.2, 12.2, 4.6, 13.5, -0.30, 2],
      [29.2, 18.8, 4.5, 15.6,  0.42, 4],
      [29.2, 34.4, 4.8, 17.4, -0.75, 1],
      [26.8, 42.6, 4.6, 13.2,  0.18, 0],
      [28.8, 50.5, 5.2, 16.5,  1.10, 3]
    ].forEach(c => addTerracedCliffStack(c[0], c[1], c[2], c[3], c[4], c[5], true));

    // ★ 동쪽 오아시스 천연 샘굴(Spring Cleft) 협곡 & 2단 물받이 암반 선반 (바위 중간 돌출 제거 · 물놀이 경계 정합!)
    {
      // 상단 좌·우 협곡 암벽 (중앙 y=10.2..13.6 샘굴 틈을 시원하게 개방!)
      const gWallL = makeClayPart(new THREE.DodecahedronGeometry(3.0, 0), '#9a5634', 25.4, 11.4, OASIS_POOL.z - 3.6, { nonCached: true });
      gWallL.scale.set(1.55, 2.25, 1.25);
      const gCragL = makeClayPart(new THREE.DodecahedronGeometry(3.0, 0), '#b4653c', 26.2, 16.0, OASIS_POOL.z - 2.5, { nonCached: true });
      gCragL.scale.set(1.6, 1.2, 1.3);
      const gWallR = makeClayPart(new THREE.DodecahedronGeometry(3.0, 0), '#a66038', 25.4, 11.2, OASIS_POOL.z + 3.6, { nonCached: true });
      gWallR.scale.set(1.55, 2.20, 1.25);
      const gCragR = makeClayPart(new THREE.DodecahedronGeometry(3.0, 0), '#c4824d', 26.2, 15.8, OASIS_POOL.z + 2.5, { nonCached: true });
      gCragR.scale.set(1.6, 1.15, 1.3);
      // 상단 바위 아치 덮개 & 어두운 젖은 샘굴 안쪽
      const archSpan = makeClayPart(new THREE.DodecahedronGeometry(2.8, 0), '#8b4e2f', 26.1, 15.4, OASIS_POOL.z, { nonCached: true });
      archSpan.scale.set(1.55, 0.92, 2.35);
      const springBack = makeClayPart(new THREE.BoxGeometry(1.6, 4.6, 4.4), '#241e1a', 28.8, 12.0, OASIS_POOL.z, { nonCached: true, castShadow: false });
      const springSideL = makeClayPart(new THREE.DodecahedronGeometry(1.4, 0), '#3b3129', 26.9, 11.6, OASIS_POOL.z - 2.05, { nonCached: true, castShadow: false });
      springSideL.scale.set(1.3, 1.5, 0.78);
      const springSideR = makeClayPart(new THREE.DodecahedronGeometry(1.4, 0), '#3b3129', 26.9, 11.6, OASIS_POOL.z + 2.05, { nonCached: true, castShadow: false });
      springSideR.scale.set(1.3, 1.5, 0.78);
      // 상단 물길 바닥 석재 (y=10.20 수로 지지 — 수면 아래로 자연 정렬!) & 젖은 이끼 턱 & 절벽 양치식물
      const upperBed = makeClayPart(new THREE.CylinderGeometry(2.0, 2.3, 2.4, 8), '#6b5b4c', 25.8, 8.95, OASIS_POOL.z, { nonCached: true });
      upperBed.scale.set(1.12, 1.0, 0.92);
      const lipL = makeClayPart(new THREE.DodecahedronGeometry(0.68, 0), '#4d5d4e', 23.35, 10.35, OASIS_POOL.z - 1.35, { nonCached: true, castShadow: false });
      lipL.scale.set(1.15, 0.65, 1.05);
      const lipR = makeClayPart(new THREE.DodecahedronGeometry(0.68, 0), '#4d5d4e', 23.35, 10.30, OASIS_POOL.z + 1.35, { nonCached: true, castShadow: false });
      lipR.scale.set(1.15, 0.65, 1.05);
      [
        [23.6, 10.85, OASIS_POOL.z - 1.9, '#15803d', 0.52],
        [23.6, 10.85, OASIS_POOL.z + 1.9, '#4d7c0f', 0.55],
        [24.2, 12.6,  OASIS_POOL.z - 2.4, '#4d7c0f', 0.60],
        [24.2, 12.6,  OASIS_POOL.z + 2.4, '#15803d', 0.58]
      ].forEach(([fx, fy, fz, fc, fr]) => {
        const fern = makeClayPart(new THREE.DodecahedronGeometry(fr, 0), fc, fx, fy, fz, { nonCached: true, castShadow: false });
        fern.scale.set(1.25, 0.62, 1.15);
        worldGroup.add(fern);
      });
      // 중단 물받이 암반 선반 (상단면 y=4.65 — 중단 웅덩이 수면 y=4.72 지지)
      const midShelf = makeClayPart(new THREE.CylinderGeometry(3.2, 3.8, 5.4, 8), '#b8a082', 24.4, 1.95, OASIS_POOL.z, { nonCached: true });
      midShelf.scale.set(0.76, 1.0, 1.50);
      const notchL = makeClayPart(new THREE.DodecahedronGeometry(2.1, 0), '#b4653c', 23.95, 7.6, OASIS_POOL.z - 2.9, { nonCached: true });
      notchL.scale.set(1.05, 1.55, 0.90);
      const notchR = makeClayPart(new THREE.DodecahedronGeometry(2.1, 0), '#c4824d', 23.95, 7.5, OASIS_POOL.z + 2.9, { nonCached: true });
      notchR.scale.set(1.05, 1.50, 0.90);
      worldGroup.add(gWallL, gCragL, gWallR, gCragR, archSpan, springBack, springSideL, springSideR, upperBed, lipL, lipR, midShelf, notchL, notchR);
      registerWorldCollider(20.8, 38.0, 20.5, 31.2);
    }

    // ★ 사울 군대 뒤쪽 S자 사암 암벽 골목(Canyon Pass, z = 54..120) — 중앙 진입로 시원하게 개방!
    [54, 64, 74, 84, 96, 108, 120].forEach((gz, idx) => {
      const gcx = getGorgeCenterX(gz);
      const gHalfW = THREE.MathUtils.lerp(13.8, 5.6, smoothstep(46.0, 120.0, gz));
      const baseR = 4.9 + (idx % 3) * 0.55;
      const wallOffset = gHalfW + baseR * 1.15;
      const hL = 14.5 + (idx % 3) * 3.0;
      const hR = 15.0 + ((idx + 1) % 3) * 2.8;
      addTerracedCliffStack(gcx - wallOffset, gz, baseR, hL, idx * 0.45, idx % 5, gz <= 56);
      addTerracedCliffStack(gcx + wallOffset, gz + 1.5, baseR, hR, -idx * 0.38, (idx + 2) % 5, gz <= 56);
    });
    // 먼 골목 끝 지평선 원경 사막 봉우리 (햇살 안개 속으로 이어지는 행군로 연출)
    [
      [getGorgeCenterX(128) - 18, 129, 7.2, 22.0, 0.4, 1],
      [getGorgeCenterX(132) +  4, 134, 6.8, 25.5, 0.9, 3],
      [getGorgeCenterX(128) + 21, 130, 7.4, 21.0, -0.5, 4]
    ].forEach(c => addTerracedCliffStack(c[0], c[1], c[2], c[3], c[4], c[5], false));

    // 넓어진 야외 협곡 외곽 콜라이더 (시야는 열고 이동만 z<=50.5로 자연 제한!)
    registerWorldCollider(-46.0, -21.8, 10.0, 62.0);
    registerWorldCollider(22.2, 46.0, 10.0, 21.0);
    registerWorldCollider(22.2, 46.0, 30.2, 62.0);
    registerWorldCollider(-46.0, 46.0, 50.5, 62.0);

    // ★ EP4 스타일 다종 Soft Low-Poly 구름 10덩어리 (createLowPolyCloudGroup 재사용!)
    const cloudDefs = [
      { x: -48, y: 31, z: 46, sc: 1.45, v: 'classic',       ry:  0.22, spd: 0.42 },
      { x: -24, y: 37, z: 68, sc: 1.65, v: 'wide_bank',     ry: -0.18, spd: 0.30 },
      { x:   6, y: 40, z: 82, sc: 1.80, v: 'tower_cumulus', ry:  0.35, spd: 0.28 },
      { x:  38, y: 34, z: 64, sc: 1.55, v: 'long_ribbon',   ry: -0.32, spd: 0.34 },
      { x:  56, y: 28, z: 44, sc: 1.35, v: 'soft_puff',     ry:  0.50, spd: 0.46 },
      { x: -12, y: 27, z: 42, sc: 1.15, v: 'soft_puff',     ry:  0.15, spd: 0.50 },
      { x:  22, y: 30, z: 52, sc: 1.25, v: 'classic',       ry: -0.45, spd: 0.44 },
      { x: -58, y: 39, z: 74, sc: 1.75, v: 'long_ribbon',   ry:  0.28, spd: 0.26 },
      { x:  64, y: 42, z: 86, sc: 1.90, v: 'wide_bank',     ry: -0.12, spd: 0.24 },
      { x: -34, y: 32, z: 26, sc: 1.20, v: 'classic',       ry:  0.65, spd: 0.40 }
    ];
    cloudDefs.forEach((cfg, idx) => {
      let cg;
      if (typeof createLowPolyCloudGroup === 'function') {
        cg = createLowPolyCloudGroup(cfg.sc, false, cfg.v);
      } else {
        cg = new THREE.Group();
        const cMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94 });
        const p1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 0), cMat); p1.scale.set(1.6, 0.72, 1.0);
        const p2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 0), cMat); p2.position.set(-2.3, -0.3, 0.2); p2.scale.set(1.3, 0.65, 0.95);
        cg.add(p1, p2);
        cg.scale.setScalar(cfg.sc);
      }
      cg.position.set(cfg.x, cfg.y, cfg.z);
      cg.rotation.y = cfg.ry;
      cg.traverse(ch => { if (ch.isMesh) { ch.userData._noWallFade = true; ch.castShadow = false; } });
      cg.userData._noWallFade = true;
      worldGroup.add(cg);
      outdoorClouds.push({ mesh: cg, baseX: cfg.x, spd: cfg.spd, phase: idx * 0.9 });
    });

    // ★ EP4 스타일 방사형 그라데이션 다면체 3D 태양 + 2겹 10각형 광륜!
    {
      const sunGrp = new THREE.Group();
      const rawCoreGeo = new THREE.IcosahedronGeometry(6.8, 1);
      const coreGeo = rawCoreGeo.index ? rawCoreGeo.toNonIndexed() : rawCoreGeo;
      if (coreGeo !== rawCoreGeo && typeof rawCoreGeo.dispose === 'function') rawCoreGeo.dispose();
      const cPos = coreGeo.attributes.position;
      const colCore = new THREE.Color('#fffef2');
      const colMid  = new THREE.Color('#fde047');
      const colRim  = new THREE.Color('#ee8f12');
      const tmpC = new THREE.Color();
      const fCols = new Float32Array(cPos.count * 3);
      for (let i = 0; i + 2 < cPos.count; i += 3) {
        const mx = (cPos.getX(i) + cPos.getX(i + 1) + cPos.getX(i + 2)) / 3;
        const my = (cPos.getY(i) + cPos.getY(i + 1) + cPos.getY(i + 2)) / 3;
        const mz = (cPos.getZ(i) + cPos.getZ(i + 1) + cPos.getZ(i + 2)) / 3;
        const len = Math.hypot(mx, my, mz) || 1;
        const rT = Math.max(0, Math.min(1, Math.hypot(mx, my) / len));
        if (rT < 0.48) tmpC.copy(colCore).lerp(colMid, rT / 0.48);
        else tmpC.copy(colMid).lerp(colRim, Math.min(1, (rT - 0.48) / 0.52));
        const fv = 0.945 + (((Math.floor(i / 3) * 17) % 7) / 6) * 0.095;
        for (let k = 0; k < 3; k++) {
          fCols[(i + k) * 3]     = Math.min(1, tmpC.r * fv);
          fCols[(i + k) * 3 + 1] = Math.min(1, tmpC.g * fv);
          fCols[(i + k) * 3 + 2] = Math.min(1, tmpC.b * fv);
        }
      }
      coreGeo.setAttribute('color', new THREE.Float32BufferAttribute(fCols, 3));
      coreGeo.computeVertexNormals();
      const coreMesh = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, transparent: true, opacity: 1.0,
        depthTest: true, depthWrite: false, fog: false
      }));
      coreMesh.renderOrder = -6;
      coreMesh.userData._noWallFade = true;
      sunGrp.add(coreMesh);
      [
        { r: 10.2, col: 0xfef08a, op: 0.30, z: -1.4 },
        { r: 14.4, col: 0xfde68a, op: 0.14, z: -2.8 }
      ].forEach(hsSpec => {
        const hMesh = new THREE.Mesh(
          new THREE.CircleGeometry(hsSpec.r, 10),
          new THREE.MeshBasicMaterial({
            color: hsSpec.col, transparent: true, opacity: hsSpec.op,
            depthTest: true, depthWrite: false, fog: false, side: THREE.DoubleSide
          })
        );
        hMesh.rotation.z = Math.PI / 10;
        hMesh.position.z = hsSpec.z;
        hMesh.renderOrder = -7;
        hMesh.userData._noWallFade = true;
        sunGrp.add(hMesh);
      });
      sunGrp.position.set(32, 44, 88);
      sunGrp.userData._noWallFade = true;
      worldGroup.add(sunGrp);
      outdoorSunGroup = sunGrp;
    }

    // ★ 고도화된 엔게디 오아시스 연못 · 2단 폭포 · 물안개 · 수련 & 갈대!
    {
      const pGeo = new THREE.CircleGeometry(1.0, 28);
      pGeo.rotateX(-Math.PI * 0.5);
      const pPos = pGeo.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const vx = pPos.getX(i), vz = pPos.getZ(i);
        const rad = Math.hypot(vx, vz);
        if (rad > 0.05) {
          const ang = Math.atan2(vz, vx);
          const wob = 1.0 + 0.055 * Math.sin(ang * 5 + 0.4) + 0.035 * Math.cos(ang * 3 - 0.8);
          pPos.setX(i, vx * OASIS_POOL.rx * wob);
          pPos.setZ(i, vz * OASIS_POOL.rz * wob);
        }
      }
      pGeo.computeVertexNormals();
      oasisWaterMesh = new THREE.Mesh(pGeo, new THREE.MeshPhongMaterial({
        color: 0x06b6d4, emissive: 0x0e7490, emissiveIntensity: 0.28,
        shininess: 65, specular: 0xbae6fd,
        transparent: true, opacity: 0.76, side: THREE.DoubleSide, depthWrite: false
      }));
      oasisWaterMesh.position.set(OASIS_POOL.x, OASIS_POOL.waterY, OASIS_POOL.z);
      oasisWaterMesh.userData._noWallFade = true;
      worldGroup.add(oasisWaterMesh);
      waterfallMeshes.push(oasisWaterMesh);

      oasisRimMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.91, 1.01, 28),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
      );
      oasisRimMesh.rotation.x = -Math.PI * 0.5;
      oasisRimMesh.scale.set(OASIS_POOL.rx, OASIS_POOL.rz, 1);
      oasisRimMesh.position.set(OASIS_POOL.x, OASIS_POOL.waterY + 0.02, OASIS_POOL.z);
      oasisRimMesh.userData._noWallFade = true;
      worldGroup.add(oasisRimMesh);

      // ★ 유기적 포물선 곡면 · 다줄기 흐르는 3D 폭포 (사각형 Plane 제거!)
      const getWaterfallFlowTex = (isVeil) => {
        if (isVeil && _waterfallVeilTex) return _waterfallVeilTex;
        if (!isVeil && _waterfallFlowTex) return _waterfallFlowTex;
        const c = document.createElement('canvas');
        c.width = 128; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        const bg = ctx.createLinearGradient(0, 0, c.width, 0);
        bg.addColorStop(0.0, 'rgba(186, 230, 253, 0.0)');
        bg.addColorStop(0.14, isVeil ? 'rgba(125, 211, 252, 0.34)' : 'rgba(125, 211, 252, 0.72)');
        bg.addColorStop(0.5, isVeil ? 'rgba(224, 242, 254, 0.56)' : 'rgba(224, 242, 254, 0.92)');
        bg.addColorStop(0.86, isVeil ? 'rgba(125, 211, 252, 0.34)' : 'rgba(125, 211, 252, 0.72)');
        bg.addColorStop(1.0, 'rgba(186, 230, 253, 0.0)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, c.width, c.height);
        // ★ 중력 낙하형 물방울 꼬리 포말 스트릭 (위: 투명 꼬리 → 아래: 밝은 포말 선두, 원형 래핑!)
        const drawStreak = (sx, sy, sw, sh, peakAlpha) => {
          const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
          g.addColorStop(0.0,  'rgba(248, 250, 252, 0.0)');
          g.addColorStop(0.32, `rgba(248, 250, 252, ${(peakAlpha * 0.35).toFixed(2)})`);
          g.addColorStop(0.84, `rgba(255, 255, 255, ${peakAlpha.toFixed(2)})`);
          g.addColorStop(1.0,  'rgba(248, 250, 252, 0.0)');
          ctx.fillStyle = g;
          ctx.fillRect(sx, sy, sw, sh);
        };
        const streakCnt = isVeil ? 28 : 42;
        const peakA = isVeil ? 0.50 : 0.82;
        for (let i = 0; i < streakCnt; i++) {
          const sx = 12 + ((i * 29) % 104);
          const sy = (i * 53) % 256;
          const sw = isVeil ? (2 + (i % 4)) : (3 + (i % 5));
          const sh = 42 + (i % 5) * 18;
          drawStreak(sx, sy, sw, sh, peakA);
          if (sy + sh > 256) drawStreak(sx, sy - 256, sw, sh, peakA);
          if (sy < 0) drawStreak(sx, sy + 256, sw, sh, peakA);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        if (isVeil) _waterfallVeilTex = tex; else _waterfallFlowTex = tex;
        return tex;
      };

      const buildCurvedWaterfallRibbon = (opts) => {
        const segU = 14, segV = 10;
        const pos = [], uvs = [], cols = [], idxs = [];
        const cTop = new THREE.Color('#f8fafc');
        const cMid = new THREE.Color(opts.midHex || '#7dd3fc');
        const cBot = new THREE.Color('#e0f2fe');
        const tmpC = new THREE.Color();
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU;
          const xBase = opts.xTop - opts.fwdArc * Math.pow(u, 1.45);
          const yBase = opts.yTop - (opts.yTop - opts.yBot) * Math.pow(u, 1.32);
          const w = THREE.MathUtils.lerp(opts.wTop, opts.wBot, Math.pow(u, 0.85)) * (1 + 0.08 * Math.sin(u * Math.PI * 3.0 + (opts.seed || 0)));
          if (u < 0.35) tmpC.copy(cTop).lerp(cMid, u / 0.35);
          else tmpC.copy(cMid).lerp(cBot, (u - 0.35) / 0.65);
          for (let iv = 0; iv <= segV; iv++) {
            const v = iv / segV;
            const zOff = (v - 0.5) * w;
            const flute = Math.sin(v * Math.PI * 4.0 + u * 2.2 + (opts.seed || 0)) * (opts.fluteAmp || 0.14);
            const archBulge = Math.sin(v * Math.PI) * (opts.bulge || 0.24);
            pos.push(xBase - archBulge - flute, yBase, opts.zCenter + zOff);
            // ★ flipY=true 보정: 꼭대기(u=0)→uv.y=R, 바닥(u=1)→uv.y=0 (offset.y += 로 위→아래 하향 흐름!)
            uvs.push(v, (1 - u) * (opts.uvRepeatY || 1.8));
            cols.push(tmpC.r, tmpC.g, tmpC.b);
          }
        }
        const stride = segV + 1;
        for (let iu = 0; iu < segU; iu++) {
          for (let iv = 0; iv < segV; iv++) {
            const a = iu * stride + iv;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            idxs.push(a, c, b, b, c, d);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        geo.setIndex(idxs);
        geo.computeVertexNormals();
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: getWaterfallFlowTex(Boolean(opts.isVeil)),
          vertexColors: true,
          transparent: true,
          opacity: opts.opacity !== undefined ? opts.opacity : 0.88,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const m = new THREE.Mesh(geo, mat);
        m.userData._noWallFade = true;
        worldGroup.add(m);
        waterfallMeshes.push(m);
        return m;
      };

      // ★ 상단 샘굴에서 절벽 물받이 턱으로 흘러나오는 계곡 수로 (upperStreamMesh)
      {
        const sPos = [], sUvs = [], sIdx = [];
        const sSegU = 8, sSegV = 6;
        for (let iu = 0; iu <= sSegU; iu++) {
          const u = iu / sSegU;
          const x = THREE.MathUtils.lerp(28.2, 23.15, u);
          const y = 10.30 - 0.04 * u * u;
          const w = THREE.MathUtils.lerp(2.1, 2.0, u);
          for (let iv = 0; iv <= sSegV; iv++) {
            const v = iv / sSegV;
            sPos.push(x, y, OASIS_POOL.z + (v - 0.5) * w);
            sUvs.push(v, (1 - u) * 1.4);
          }
        }
        const stStride = sSegV + 1;
        for (let iu = 0; iu < sSegU; iu++) {
          for (let iv = 0; iv < sSegV; iv++) {
            const a = iu * stStride + iv;
            sIdx.push(a, a + stStride, a + 1, a + 1, a + stStride, a + stStride + 1);
          }
        }
        const sGeo = new THREE.BufferGeometry();
        sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
        sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
        sGeo.setIndex(sIdx);
        sGeo.computeVertexNormals();
        const upperStreamMesh = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({
          color: 0xe0f2fe, map: getWaterfallFlowTex(false),
          transparent: true, opacity: 0.90, side: THREE.DoubleSide, depthWrite: false
        }));
        upperStreamMesh.userData._noWallFade = true;
        worldGroup.add(upperStreamMesh);
        waterfallMeshes.push(upperStreamMesh);
      }

      // 1단 메인 포물선 낙하 (상단 수로 턱 y=10.30 → 중단 물받이 웅덩이 y=4.68)
      buildCurvedWaterfallRibbon({ xTop: 23.25, fwdArc: 1.50, yTop: 10.30, yBot: 4.68, zCenter: OASIS_POOL.z, wTop: 1.9, wBot: 2.55, bulge: 0.22, fluteAmp: 0.12, opacity: 0.90, uvRepeatY: 1.5, seed: 0.4 });
      buildCurvedWaterfallRibbon({ xTop: 23.08, fwdArc: 1.68, yTop: 10.26, yBot: 4.68, zCenter: OASIS_POOL.z, wTop: 2.25, wBot: 3.0, bulge: 0.30, fluteAmp: 0.16, opacity: 0.54, isVeil: true, uvRepeatY: 1.2, seed: 1.7 });

      // ★ 중단 청록 물받이 웅덩이 (midPoolMesh, y=4.72) & 물넘침 이끼 테두리 바위
      {
        const mGeo = new THREE.CircleGeometry(1.0, 20);
        mGeo.rotateX(-Math.PI * 0.5);
        const midPoolMesh = new THREE.Mesh(mGeo, new THREE.MeshPhongMaterial({
          color: 0x06b6d4, emissive: 0x0e7490, emissiveIntensity: 0.30,
          shininess: 60, specular: 0xbae6fd,
          transparent: true, opacity: 0.84, side: THREE.DoubleSide, depthWrite: false
        }));
        midPoolMesh.scale.set(1.55, 1, 2.25);
        midPoolMesh.position.set(23.45, 4.72, OASIS_POOL.z);
        midPoolMesh.userData._noWallFade = true;
        worldGroup.add(midPoolMesh);
        waterfallMeshes.push(midPoolMesh);
        const rimA = makeClayPart(new THREE.DodecahedronGeometry(0.46, 0), '#4d5d4e', 22.10, 4.74, OASIS_POOL.z - 1.15, { nonCached: true, castShadow: false });
        rimA.scale.set(1.15, 0.55, 1.05);
        const rimB = makeClayPart(new THREE.DodecahedronGeometry(0.48, 0), '#4d5d4e', 22.10, 4.74, OASIS_POOL.z + 1.25, { nonCached: true, castShadow: false });
        rimB.scale.set(1.15, 0.55, 1.05);
        worldGroup.add(rimA, rimB);
      }

      // 중단 바위 턱 젖은 갈림 바위 (선반 위에 단단히 안착해 물줄기를 자연스럽게 나눠 줌!)
      const splitRock = makeClayPart(new THREE.DodecahedronGeometry(0.68, 0), '#4d5d4e', 22.35, 4.70, OASIS_POOL.z - 0.12, { nonCached: true, castShadow: false });
      splitRock.scale.set(1.18, 0.48, 1.28);
      worldGroup.add(splitRock);
      // 2단 메인 포물선 낙하 (중단 웅덩이 수면 y=4.72 → 연못) + 양옆 곁물줄기 2개!
      buildCurvedWaterfallRibbon({ xTop: 22.05, fwdArc: 2.45, yTop: 4.72, yBot: -0.60, zCenter: OASIS_POOL.z, wTop: 2.45, wBot: 3.25, bulge: 0.28, fluteAmp: 0.18, opacity: 0.90, uvRepeatY: 1.8, seed: 2.2 });
      buildCurvedWaterfallRibbon({ xTop: 21.88, fwdArc: 2.66, yTop: 4.68, yBot: -0.60, zCenter: OASIS_POOL.z, wTop: 2.9, wBot: 3.9, bulge: 0.36, fluteAmp: 0.22, opacity: 0.52, isVeil: true, uvRepeatY: 1.4, seed: 3.1 });
      buildCurvedWaterfallRibbon({ xTop: 22.15, fwdArc: 2.00, yTop: 4.72, yBot: -0.58, zCenter: OASIS_POOL.z - 1.88, wTop: 0.58, wBot: 0.95, bulge: 0.12, fluteAmp: 0.08, opacity: 0.78, midHex: '#bae6fd', uvRepeatY: 2.0, seed: 4.0 });
      buildCurvedWaterfallRibbon({ xTop: 22.15, fwdArc: 2.05, yTop: 4.72, yBot: -0.58, zCenter: OASIS_POOL.z + 1.95, wTop: 0.65, wBot: 1.05, bulge: 0.12, fluteAmp: 0.08, opacity: 0.76, midHex: '#bae6fd', uvRepeatY: 2.1, seed: 5.2 });

      // ★ 위→아래 포물선 궤적을 따라 떨어지는 입체 흰 물방울 비드 10개!
      const dropBeadMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.92, depthWrite: false });
      const dropSpecs = [
        // 상단 1단 (4개)
        { xTop: 23.25, fwdArc: 1.50, yTop: 10.30, yBot: 4.68, z: OASIS_POOL.z - 0.55, u: 0.10, spd: 0.95, r: 0.12 },
        { xTop: 23.25, fwdArc: 1.50, yTop: 10.30, yBot: 4.68, z: OASIS_POOL.z + 0.35, u: 0.38, spd: 1.05, r: 0.14 },
        { xTop: 23.25, fwdArc: 1.50, yTop: 10.30, yBot: 4.68, z: OASIS_POOL.z - 0.15, u: 0.66, spd: 0.90, r: 0.11 },
        { xTop: 23.25, fwdArc: 1.50, yTop: 10.30, yBot: 4.68, z: OASIS_POOL.z + 0.65, u: 0.85, spd: 1.00, r: 0.13 },
        // 하단 2단 (6개)
        { xTop: 22.05, fwdArc: 2.45, yTop: 4.72,  yBot: -0.58, z: OASIS_POOL.z - 0.85, u: 0.08, spd: 0.92, r: 0.15 },
        { xTop: 22.05, fwdArc: 2.45, yTop: 4.72,  yBot: -0.58, z: OASIS_POOL.z + 0.20, u: 0.25, spd: 1.08, r: 0.16 },
        { xTop: 22.05, fwdArc: 2.45, yTop: 4.72,  yBot: -0.58, z: OASIS_POOL.z + 0.95, u: 0.44, spd: 0.96, r: 0.12 },
        { xTop: 22.05, fwdArc: 2.45, yTop: 4.72,  yBot: -0.58, z: OASIS_POOL.z - 0.30, u: 0.62, spd: 1.12, r: 0.14 },
        { xTop: 22.05, fwdArc: 2.45, yTop: 4.72,  yBot: -0.58, z: OASIS_POOL.z + 0.55, u: 0.78, spd: 0.98, r: 0.13 },
        { xTop: 22.05, fwdArc: 2.45, yTop: 4.72,  yBot: -0.58, z: OASIS_POOL.z - 1.88, u: 0.32, spd: 1.02, r: 0.11 }
      ];
      dropSpecs.forEach(ds => {
        const bm = new THREE.Mesh(new THREE.OctahedronGeometry(ds.r, 0), dropBeadMat);
        bm.scale.set(0.85, 1.85, 0.85);
        bm.userData._noWallFade = true;
        worldGroup.add(bm);
        waterfallFallingDrops.push({ mesh: bm, xTop: ds.xTop, fwdArc: ds.fwdArc, yTop: ds.yTop, yBot: ds.yBot, z: ds.z, u: ds.u, spd: ds.spd });
      });

      // 보글거리는 3D 입체 하얀 물보라 거품 덩어리 (납작한 원판 대체!)
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.86, depthWrite: false });
      const addFoamCluster = (cx, cy, cz, count, spreadZ, baseR) => {
        for (let f = 0; f < count; f++) {
          const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(baseR * (0.72 + (f % 3) * 0.22), 0), foamMat);
          const ox = (Math.cos(f * 2.1) * 0.45);
          const oz = ((f / Math.max(1, count - 1)) - 0.5) * spreadZ;
          puff.position.set(cx + ox, cy, cz + oz);
          puff.scale.set(1.15, 0.52, 1.25);
          puff.userData._noWallFade = true;
          worldGroup.add(puff);
          waterfallFoamPuffs.push({ mesh: puff, baseY: cy, baseScale: puff.scale.clone(), phase: f * 0.9 + cy });
        }
      };
      addFoamCluster(19.65, OASIS_POOL.waterY + 0.06, OASIS_POOL.z, 9, 4.1, 0.42);
      addFoamCluster(21.95, 4.65, OASIS_POOL.z, 5, 2.5, 0.34);
      oasisFoamMesh = null;

      // 상시 피어오르는 폭포 물안개 파티클 12개
      const mistMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.52, depthWrite: false });
      for (let m = 0; m < 12; m++) {
        const drop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (m % 3) * 0.07, 0), mistMat);
        drop.userData._noWallFade = true;
        worldGroup.add(drop);
        waterfallMist.push({
          mesh: drop,
          baseX: 20.5 - Math.random() * 1.1,
          baseZ: OASIS_POOL.z + (Math.random() - 0.5) * 2.8,
          phase: Math.random() * 6.28,
          spd: 0.7 + Math.random() * 0.6
        });
      }

      // 물가 이끼 바위 & 조약돌 14개 (서쪽·남쪽 진입로는 시원하게 열어둠!)
      [
        [10.8, 22.8, 0.78], [11.6, 21.6, 0.55], [13.5, 20.8, 0.85], [16.8, 20.6, 0.92],
        [19.8, 21.6, 1.05], [20.9, 23.2, 0.95], [21.1, 29.2, 0.90], [19.8, 30.8, 0.82],
        [17.8, 31.6, 0.72], [15.4, 31.8, 0.58], [12.0, 30.6, 0.75], [10.4, 29.2, 0.55],
        [11.2, 24.4, 0.44], [14.2, 31.4, 0.48]
      ].forEach(([rx, rz, rr], idx) => {
        const stCol = idx % 3 === 0 ? '#5c6e58' : (idx % 3 === 1 ? '#6b7280' : '#57534e');
        const st = makeClayPart(new THREE.DodecahedronGeometry(rr, 0), stCol, rx, getDavidHiddenGroundHeight(rx, rz) + rr * 0.25, rz, { nonCached: true });
        st.scale.set(1.18, 0.62, 1.04);
        st.rotation.set(idx * 0.2, idx * 0.7, 0.1);
        worldGroup.add(st);
      });

      // 수련잎 5장 & 연꽃 2송이
      [[14.0, 24.2, 0.55], [15.4, 23.0, 0.46], [17.8, 28.6, 0.62], [13.6, 28.2, 0.50], [18.4, 24.0, 0.44]].forEach(([lx, lz, lr], idx) => {
        const pad = makeClayPart(new THREE.CylinderGeometry(lr, lr * 0.92, 0.05, 8, 1, false, 0.28, Math.PI * 1.84), idx % 2 === 0 ? '#15803d' : '#16a34a', lx, OASIS_POOL.waterY + 0.03, lz, { nonCached: true, castShadow: false });
        pad.rotation.y = idx * 1.4;
        worldGroup.add(pad);
        if (idx === 0 || idx === 2) {
          const flower = makeClayPart(new THREE.OctahedronGeometry(0.18, 0), idx === 0 ? '#fbcfe8' : '#fef08a', lx, OASIS_POOL.waterY + 0.14, lz, { nonCached: true, castShadow: false });
          flower.scale.set(1.2, 0.65, 1.2);
          worldGroup.add(flower);
        }
      });

      // 갈대/부들 다발 6곳
      [[12.6, 21.1], [18.8, 21.0], [20.4, 22.8], [20.4, 29.8], [18.6, 31.2], [11.4, 30.2]].forEach(([gx, gz], idx) => {
        const gy = getDavidHiddenGroundHeight(gx, gz);
        for (let k = 0; k < 4; k++) {
          const h = 1.05 + (k % 3) * 0.28;
          const ox = (Math.cos(k * 1.7 + idx) * 0.28), oz = (Math.sin(k * 1.7 + idx) * 0.28);
          const stalk = makeClayPart(new THREE.CylinderGeometry(0.03, 0.045, h, 5), k % 2 === 0 ? '#3f6212' : '#65a30d', gx + ox, gy + h * 0.45, gz + oz, { nonCached: true, castShadow: false });
          stalk.rotation.z = (k - 1.5) * 0.08;
          worldGroup.add(stalk);
          if (k === 1) {
            const top = makeClayPart(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 6), '#78350f', gx + ox, gy + h * 0.85, gz + oz, { nonCached: true, castShadow: false });
            worldGroup.add(top);
          }
        }
      });
    }

    // 야자수 배치 (넓어진 오아시스 주변 & 서쪽 협곡)
    addPalmTree(10.2, 21.0, 1.10);
    addPalmTree(13.2, 32.0, 0.98);
    addPalmTree(19.6, 18.8, 1.05);
    addPalmTree(20.2, 31.8, 0.92);
    addPalmTree(-15.5, 22.8, 1.00);
    addPalmTree(-18.2, 34.5, 1.08);

    // 넓어진 광야 바위 · 다채로운 관목 · 사막 들꽃
    [
      [-11.5, 16.5], [10.8, 15.8], [-15.8, 36.5], [14.5, 39.2],
      [-8.5, 44.0], [9.2, 46.0], [-18.5, 18.2], [18.5, 44.5],
      [-13.5, 48.5], [12.5, 50.0]
    ].forEach(([bx, bz], idx) => {
      const by = getDavidHiddenGroundHeight(bx, bz);
      const bush = makeClayPart(new THREE.DodecahedronGeometry(0.88 + (idx % 3) * 0.16, 0), idx % 3 === 0 ? '#4d7c0f' : (idx % 3 === 1 ? '#65a30d' : '#3f6212'), bx, by + 0.50, bz, { nonCached: true });
      bush.scale.set(1.28, 0.72, 1.12);
      worldGroup.add(bush);
      if (idx % 2 === 0) {
        const fl = makeClayPart(new THREE.OctahedronGeometry(0.14, 0), idx % 4 === 0 ? '#facc15' : '#f472b6', bx + 0.9, by + 0.18, bz + 0.5, { nonCached: true, castShadow: false });
        worldGroup.add(fl);
      }
    });
    [[-16.2, 27.0, 1.4], [-14.0, 41.5, 1.8], [13.2, 14.5, 1.2], [16.5, 41.0, 1.6]].forEach(([rx, rz, rr]) => {
      const r = makeClayPart(new THREE.DodecahedronGeometry(rr, 0), '#b48a64', rx, getDavidHiddenGroundHeight(rx, rz) + rr * 0.42, rz, { nonCached: true });
      r.scale.set(1.25, 0.65, 1.08);
      worldGroup.add(r);
      const hx = rr * 1.12 + PLAYER_COLLIDE_PAD;
      const hz = rr * 0.98 + PLAYER_COLLIDE_PAD;
      registerWorldCollider(rx - hx, rx + hx, rz - hz, rz + hz);
    });

    // 전망 바위 표시 석재 (z = 14.5)
    const ledgeY = getDavidHiddenGroundHeight(PROCLAIM_SPOT.x, PROCLAIM_SPOT.z);
    const ledgeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.9, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    ledgeRing.rotation.x = -Math.PI * 0.5;
    ledgeRing.position.set(PROCLAIM_SPOT.x, ledgeY + 0.08, PROCLAIM_SPOT.z);
    ledgeRing.visible = false;
    ledgeRing.userData._noWallFade = true;
    worldGroup.add(ledgeRing);
    worldLabels.proclaimRing = ledgeRing;

    // 7) 캐릭터 배치: 다윗의 부하 11명 (전원 최후방 바위 뒷면에 바짝 붙어 깊게 웅크림!)
    [
      // 대형 3연석 바위 뒷면 밀착 (4명 — 중앙 x∈[-1.9, +1.9]는 다윗 0,-43.8 공간 확보)
      { x: -2.8, z: -11.8, yaw:  0.15, hideWp: [[-8.2, -22.8], [-5.5, -36.8], [-5.4, -42.3], [-2.05, -42.30]], hideYaw:  0.10, speed: 6.4 },
      { x:  3.5, z: -12.2, yaw: -0.15, hideWp: [[ 8.2, -15.6], [ 8.2, -32.4], [ 5.6, -42.2], [ 2.05, -42.30]], hideYaw: -0.10, speed: 6.3 },
      { x: -1.2, z: -18.2, yaw:  0.08, hideWp: [[-8.0, -28.0], [-5.5, -36.8], [-5.4, -42.4], [-3.45, -42.40]], hideYaw:  0.22, speed: 6.2 },
      { x:  1.8, z: -18.8, yaw: -0.08, hideWp: [[ 8.0, -25.0], [ 8.2, -35.8], [ 5.6, -42.3], [ 3.45, -42.40]], hideYaw: -0.22, speed: 6.2 },
      // 뒤쪽 중앙 바위(0, -47.4) 뒷면 밀착 (3명)
      { x: -3.6, z: -24.5, yaw:  0.20, hideWp: [[-5.5, -36.8], [-4.8, -43.5], [-2.8, -48.9], [-1.30, -49.25]], hideYaw:  0.08, speed: 6.2 },
      { x:  2.4, z: -26.0, yaw: -0.18, hideWp: [[ 8.2, -34.0], [ 5.5, -42.5], [ 2.8, -49.1], [ 0.00, -49.35]], hideYaw:  0.00, speed: 6.2 },
      { x: -2.5, z: -31.5, yaw:  0.25, hideWp: [[ 5.6, -38.0], [ 5.5, -42.6], [ 2.9, -49.0], [ 1.30, -49.25]], hideYaw: -0.08, speed: 6.1 },
      // 서쪽 깊은 바위(-5.8,-47.2) & 서쪽 벽 바위(-9.2,-43.2) 뒷면 밀착 (2명)
      { x: -8.5, z: -18.5, yaw:  0.35, hideWp: [[-8.4, -29.5], [-5.5, -36.8], [-3.0, -44.6], [-3.0, -49.8], [-5.65, -49.65]], hideYaw:  0.14, speed: 6.5 },
      { x: -8.2, z: -28.0, yaw:  0.30, hideWp: [[-5.5, -36.8], [-6.2, -45.0], [-8.95, -45.10]], hideYaw:  0.24, speed: 6.3 },
      // 동쪽 깊은 바위(5.6,-45.6) & 동쪽 벽 바위(9.2,-42.8) 뒷면 밀착 (2명)
      { x:  2.2, z: -31.8, yaw: -0.25, hideWp: [[ 8.2, -37.5], [ 6.2, -42.8], [ 8.3, -48.0], [ 5.55, -47.95]], hideYaw: -0.14, speed: 6.2 },
      { x:  8.6, z: -24.5, yaw: -0.35, hideWp: [[ 8.2, -36.0], [ 6.4, -44.6], [ 8.95, -44.75]], hideYaw: -0.24, speed: 6.4 }
    ].forEach((c, idx) => {
      const mesh = createDavidCompanionMesh(idx);
      mesh.position.set(c.x, getDavidHiddenGroundHeight(c.x, c.z), c.z);
      mesh.rotation.y = c.yaw;
      worldGroup.add(mesh);
      const dest = c.hideWp[c.hideWp.length - 1];
      companions.push({
        mesh, x: c.x, z: c.z, yaw: c.yaw,
        startX: c.x, startZ: c.z,
        hideWp: c.hideWp, wpIdx: 0,
        hideX: dest[0], hideZ: dest[1], hideYaw: c.hideYaw,
        speed: c.speed, state: 'idle_front', crouchBlend: 0
      });
    });

    // 8) 사울 왕 배치 (처음엔 동굴 밖 협곡에서 대기)
    const saulMesh = createSaulKingMesh();
    saulMesh.position.set(0, getDavidHiddenGroundHeight(0, 31), 31);
    saulMesh.rotation.y = Math.PI; // 북쪽 동굴 입구 방향
    worldGroup.add(saulMesh);
    saulObj = {
      mesh: saulMesh,
      x: 0, z: 31, yaw: Math.PI,
      sitBlend: 0,
      robeHemPiece: saulMesh.userData ? saulMesh.userData.robeHemPiece : null,
      cutNotch: saulMesh.userData ? saulMesh.userData.cutNotch : null,
      label: createWorldLabelEl('👑 사울 왕', 'bg-purple-950/90 text-amber-200 border border-amber-300/80')
    };

    // 9) 선발 정찰 병사 — 구역 분리(Zone Patrol)로 거점 1→2→3마다 명확한 이동 타이밍 창 확보!
    const diff = getDifficultyConfig();
    const scoutSpecs = [
      {
        // 전방 구역: 거점 1↔2 횡단로 전담 (남쪽 이동+정지 시 ~4.6초 개방, 북쪽 시야 z=-25.8까지만 닿아 거점 2→3과 완전 분리)
        kind: 'patrol',
        outsideStart: [-1.8, 22.0],
        observeEnd: [-1.2, 7.8],
        enterOffset: 0.0,
        wp: [[1.2, -18.2], [1.2, -9.8]],
        speed: 2.95 * diff.speedMult,
        pauseSec: 1.85
      },
      {
        // 중단 구역: 거점 2↔3 횡단로 전담 (단순 남북 직선 왕복 — 북→남 이동+정지 시 등 뒤 횡단로 4.8~5.6초 완전 개방!)
        kind: 'patrol',
        outsideStart: [2.0, 23.5],
        observeEnd: [1.5, 9.4],
        enterOffset: 1.5,
        wp: [[-0.5, -31.2], [-0.5, -21.8]],
        speed: 2.65 * diff.speedMult,
        pauseSec: 2.10
      },
      {
        // 깊은 구역: 거점 3→최종 은신처 앞 동서 직선 왕복 (서쪽 이동+정지 시 ~4.9초 개방, 거점 2→3 간섭 0)
        kind: 'patrol',
        outsideStart: [-4.0, 25.0],
        observeEnd: [-2.8, 11.0],
        enterOffset: 2.8,
        wp: [[3.6, -37.2], [-4.8, -37.2]],
        speed: 2.75 * diff.speedMult,
        pauseSec: 1.90
      },
      {
        // 소년부 전용: 전방 서측 측면 감시병 (거점 2→3 중복 감시 제거, 전방 긴장감 유지)
        kind: 'sentry',
        outsideStart: [4.0, 26.4],
        observeEnd: [2.8, 12.6],
        enterOffset: 3.6,
        x: -2.8, z: -13.2,
        baseYaw: 0.45, sweepAmp: 0.65, sweepSpeed: 0.55, phase: 0.5
      }
    ];
    for (let i = 0; i < diff.scoutCount && i < scoutSpecs.length; i++) {
      const sp = scoutSpecs[i];
      const mesh = createSaulSoldierMesh(true, true);
      const sx = sp.outsideStart[0];
      const sz = sp.outsideStart[1];
      const initYaw = Math.PI; // 동굴 입구(-Z)를 바라봄
      mesh.position.set(sx, getDavidHiddenGroundHeight(sx, sz), sz);
      mesh.rotation.y = initYaw;
      worldGroup.add(mesh);
      const cone = createTerrainVisionCone(diff.sightRange, diff.sightHalfAngle);
      cone.fillMesh.visible = false;
      cone.borderMesh.visible = false;
      updateTerrainVisionCone(cone, sx, sz, initYaw, caveSightBlockers);
      patrolScouts.push({
        mesh, x: sx, z: sz,
        outsideX: sx, outsideZ: sz,
        observeEndX: sp.observeEnd[0], observeEndZ: sp.observeEnd[1],
        enterOffset: sp.enterOffset,
        enterDelay: diff.headStartSec + sp.enterOffset,
        yaw: initYaw,
        kind: sp.kind, wp: sp.wp || null, wpIdx: 0,
        entryTargetX: sp.kind === 'sentry' ? sp.x : sp.wp[0][0],
        entryTargetZ: sp.kind === 'sentry' ? sp.z : sp.wp[0][1],
        speed: sp.speed || 2.4, pauseSec: sp.pauseSec || 0.9, pauseTimer: 0,
        baseYaw: sp.baseYaw || Math.PI, sweepAmp: sp.sweepAmp || 1.0, sweepSpeed: sp.sweepSpeed || 1.0, phase: sp.phase || 0,
        sightRange: diff.sightRange, sightHalfAngle: diff.sightHalfAngle,
        visionCone: cone,
        state: 'outside_wait', // 'outside_wait' | 'entering' | 'patrol' | 'exiting' | 'exited'
        active: false
      });
    }

    // 10) 동굴 밖 사울 군대 대규모 진형 (총 36명: 계곡 정예 3열 22명 + S자 골목 후속 행군대열 14명 + 왕실 군기 4개)
    [
      // 1열 근위대 (8명)
      [-10.2, 33.8], [-7.4, 34.6], [-4.6, 35.6], [-2.1, 36.0],
      [2.1, 36.0], [4.6, 35.6], [7.4, 34.6], [10.2, 33.8],
      // 2열 주력 진형 (8명)
      [-10.4, 39.4], [-7.5, 40.2], [-4.6, 40.8], [-1.6, 41.2],
      [1.6, 41.2], [4.6, 40.8], [7.5, 40.2], [10.4, 39.4],
      // 3열 협곡 입구 예비대 (6명)
      [-7.2, 45.2], [-4.4, 45.8], [-1.6, 46.4],
      [1.6, 46.4], [4.4, 45.8], [7.2, 45.2]
    ].forEach(([gx, gz], idx) => {
      const m = createSaulSoldierMesh(idx % 3 === 0, false);
      m.position.set(gx, getDavidHiddenGroundHeight(gx, gz), gz);
      m.rotation.y = Math.PI;
      worldGroup.add(m);
      registerWorldCollider(gx - 0.56, gx + 0.56, gz - 0.56, gz + 0.56);
      canyonSoldiers.push({ mesh: m, x: gx, z: gz, homeX: gx, homeZ: gz, yaw: Math.PI, isValleyGuard: true });
    });
    // S자 암벽 골목 후속 행군대열 14명 (저비용 원경 클레이 모델)
    [
      { z: 52, offs: [-5.2, -1.8, 1.8, 5.2] },
      { z: 59, offs: [-4.6, -1.5, 1.5, 4.6] },
      { z: 67, offs: [-3.4, 0.0, 3.4] },
      { z: 76, offs: [-3.0, 0.0, 3.0] }
    ].forEach((row, rIdx) => {
      const gcx = getGorgeCenterX(row.z);
      row.offs.forEach((ox, oIdx) => {
        const gx = gcx + ox;
        const gz = row.z + ((oIdx % 2) * 0.7);
        const m = createDistantSaulSoldierMesh(rIdx + oIdx);
        m.position.set(gx, getDavidHiddenGroundHeight(gx, gz), gz);
        m.rotation.y = Math.PI;
        worldGroup.add(m);
        canyonSoldiers.push({ mesh: m, x: gx, z: gz, homeX: gx, homeZ: gz, yaw: Math.PI, isValleyGuard: false });
      });
    });
    // 왕실 군기 4개
    [
      [-11.6, 35.2, 0.0], [11.6, 35.2, 1.4],
      [-8.8, 44.8, 2.7], [8.8, 44.8, 4.1]
    ].forEach(([bx, bz, ph]) => createSaulWarBanner(bx, bz, ph));

    // 11) 주요 지점 라벨 & 위치 안내 빛기둥
    worldLabels.observe = createWorldLabelEl('👀 동굴 입구 (앞으로 걸어가기)', 'bg-sky-900/90 text-sky-100 border border-sky-300');
    worldLabels.hideout = createWorldLabelEl('🌑 깊은 은신처 (숨기 목표)', 'bg-indigo-950/90 text-cyan-200 border border-cyan-300');
    worldLabels.checkpoint = createWorldLabelEl('🚩 그림자 체크포인트', 'bg-emerald-950/90 text-emerald-200 border border-emerald-300');
    worldLabels.proclaim = createWorldLabelEl('📣 전망 바위 (결백 선포)', 'bg-amber-900/90 text-amber-100 border border-amber-300');
    beaconGrp = createBeaconMesh();

    // 초기 플레이어 위치 및 넓어진 맵 경계
    if (typeof currentMapRectBounds !== 'undefined') {
      currentMapRectBounds = { minX: -25.0, maxX: 25.0, minZ: -52, maxZ: 50.5 };
    }
    const sy = getDavidHiddenGroundHeight(DAVID_START_POS.x, DAVID_START_POS.z);
    if (typeof playerPos !== 'undefined' && playerPos) {
      playerPos.set(DAVID_START_POS.x, sy, DAVID_START_POS.z);
    }
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = sy;
    if (typeof playerVelY !== 'undefined') playerVelY = 0;
    if (typeof playerFacing !== 'undefined') playerFacing = 0; // +Z 동굴 입구 바라봄
    if (typeof cameraYaw !== 'undefined') cameraYaw = Math.PI;
    if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = Math.PI;

    applyCaveOutdoorLighting(0);
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
  }

  function applyCaveOutdoorLighting(outdoorT) {
    const t = Math.max(0, Math.min(1, outdoorT));
    if (typeof scene !== 'undefined' && scene) {
      if (!scene.background) scene.background = new THREE.Color();
      scene.background.copy(CAVE_LIGHT.bg).lerp(OUTDOOR_LIGHT.bg, t);
      if (!scene.fog) scene.fog = new THREE.Fog(0x22304a, 20, 86);
      scene.fog.color.copy(CAVE_LIGHT.fog).lerp(OUTDOOR_LIGHT.fog, t);
      scene.fog.near = CAVE_LIGHT.fogNear + (OUTDOOR_LIGHT.fogNear - CAVE_LIGHT.fogNear) * t;
      scene.fog.far = CAVE_LIGHT.fogFar + (OUTDOOR_LIGHT.fogFar - CAVE_LIGHT.fogFar) * t;
    }
    if (window.coreAmbientLight) {
      window.coreAmbientLight.color.copy(CAVE_LIGHT.ambColor).lerp(OUTDOOR_LIGHT.ambColor, t);
      window.coreAmbientLight.intensity = CAVE_LIGHT.ambInt + (OUTDOOR_LIGHT.ambInt - CAVE_LIGHT.ambInt) * t;
    }
    if (window.coreHemiLight) {
      window.coreHemiLight.color.copy(CAVE_LIGHT.hemiSky).lerp(OUTDOOR_LIGHT.hemiSky, t);
      window.coreHemiLight.groundColor.copy(CAVE_LIGHT.hemiGround).lerp(OUTDOOR_LIGHT.hemiGround, t);
      window.coreHemiLight.intensity = CAVE_LIGHT.hemiInt + (OUTDOOR_LIGHT.hemiInt - CAVE_LIGHT.hemiInt) * t;
    }
    if (window.coreDirLight) {
      const dl = window.coreDirLight;
      dl.color.copy(CAVE_LIGHT.sunColor).lerp(OUTDOOR_LIGHT.sunColor, t);
      dl.intensity = CAVE_LIGHT.sunInt + (OUTDOOR_LIGHT.sunInt - CAVE_LIGHT.sunInt) * t;
      dl.position.set(
        CAVE_LIGHT.sunPos[0] + (OUTDOOR_LIGHT.sunPos[0] - CAVE_LIGHT.sunPos[0]) * t,
        CAVE_LIGHT.sunPos[1] + (OUTDOOR_LIGHT.sunPos[1] - CAVE_LIGHT.sunPos[1]) * t,
        CAVE_LIGHT.sunPos[2] + (OUTDOOR_LIGHT.sunPos[2] - CAVE_LIGHT.sunPos[2]) * t
      );
      if (dl.shadow && dl.shadow.camera) {
        dl.shadow.camera.left = -44; dl.shadow.camera.right = 44;
        dl.shadow.camera.top = 44; dl.shadow.camera.bottom = -44;
        dl.shadow.camera.near = 1; dl.shadow.camera.far = 160;
        dl.shadow.camera.updateProjectionMatrix();
      }
      if (window.GamePerfManager && typeof window.GamePerfManager.syncShadowBias === 'function') {
        window.GamePerfManager.syncShadowBias(dl);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 7. 전용 인터랙션 UI (숙이기 · 정지 배너 · 옷자락 자르기 · 동굴 속의 선택)
  // -----------------------------------------------------------------------
  function isDavidHiddenCrouchModeActive() {
    return Boolean(
      typeof currentEpisode !== 'undefined' &&
      currentEpisode === 'david_hidden' &&
      hs &&
      !window.davidHiddenCutsceneActive &&
      (hs.phase === 'stealth_move' || hs.phase === 'freeze_saul_enter' || hs.phase === 'approach_saul')
    );
  }
  window.isDavidHiddenCrouchModeActive = isDavidHiddenCrouchModeActive;

  function toggleDavidHiddenCrouch() {
    if (!isDavidHiddenCrouchModeActive()) return;
    if (typeof isAnyOverlayModalBlockingControls === 'function' && isAnyOverlayModalBlockingControls()) return;
    if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
    if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
    if (hs.phase === 'freeze_saul_enter') {
      // 정지 중 기립 시 경고만 띄우고 바로 움직임 감지 패널티
      hs.freezeAlert = Math.min(100, hs.freezeAlert + 18);
      playDavidHiddenSfx('heartbeat');
      if (typeof showToast === 'function') showToast('🤫 사울 왕이 살피고 있어요! 일어서지 말고 멈추세요!');
      return;
    }
    hs.crouching = !hs.crouching;
    if (typeof playSfx === 'function') playSfx('switch');
    updateDavidCrouchButtonUI();
    updateDavidHiddenHudUI();
  }

  window.handleDavidHiddenSpaceKey = function (isRepeat = false) {
    if (!isDavidHiddenCrouchModeActive()) return false;
    if (!isRepeat) toggleDavidHiddenCrouch();
    return true;
  };

  function ensureDavidCrouchButton() {
    let btn = document.getElementById('david-crouch-btn');
    if (!btn) {
      const jumpBtn = document.getElementById('jump-action-btn');
      const actionZone = document.getElementById('action-zone');
      if (jumpBtn && actionZone) {
        btn = document.createElement('button');
        btn.id = 'david-crouch-btn';
        btn.type = 'button';
        btn.className = 'hidden relative z-[1] translucent-control-btn ingame-touch pointer-events-auto mc-btn w-20 h-20 rounded-full bg-indigo-500/65 hover:bg-indigo-400/75 border-white/75 text-white font-jua text-sm flex flex-col items-center justify-center transition-all';
        btn.innerHTML = '<span id="david-crouch-icon" class="text-xl leading-none pointer-events-none">🙇</span><span id="david-crouch-label" class="pointer-events-none whitespace-nowrap">숨기</span>';
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleDavidHiddenCrouch();
        });
        actionZone.insertBefore(btn, jumpBtn.nextSibling);
      }
    }
    if (typeof window !== 'undefined' && !crouchKeyBound) {
      crouchKeyBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'david_hidden') return;
        if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          toggleDavidHiddenCrouch();
        }
      });
    }
    return btn;
  }

  function updateDavidCrouchButtonUI() {
    const btn = ensureDavidCrouchButton();
    const jumpBtn = document.getElementById('jump-action-btn');
    const show = isDavidHiddenCrouchModeActive();
    if (btn) btn.classList.toggle('hidden', !show);
    if (jumpBtn) jumpBtn.classList.toggle('hidden', show);
    if (!btn || !show || !hs) return;
    const iconEl = document.getElementById('david-crouch-icon');
    const lblEl = document.getElementById('david-crouch-label');
    btn.classList.remove(
      'bg-indigo-500/65', 'hover:bg-indigo-400/75', 'bg-slate-900/90', 'border-cyan-300', 'ring-4', 'ring-cyan-300/60',
      'bg-amber-500/80', 'border-amber-200', 'ring-2', 'ring-amber-300', 'animate-pulse', 'bg-teal-600/85'
    );
    if (hs.phase === 'freeze_saul_enter') {
      btn.classList.add('bg-slate-900/90', 'border-cyan-300', 'ring-4', 'ring-cyan-300/60');
      if (iconEl) iconEl.textContent = '🤫';
      if (lblEl) lblEl.textContent = '정지!';
    } else if (hs.crouching && hs.hiddenInShadow) {
      btn.classList.add('bg-slate-900/90', 'border-cyan-300', 'ring-4', 'ring-cyan-300/60');
      if (iconEl) iconEl.textContent = '🌑';
      if (lblEl) lblEl.textContent = '은신 중';
    } else if (hs.crouching) {
      btn.classList.add('bg-teal-600/85', 'border-amber-200', 'ring-2', 'ring-amber-300');
      if (iconEl) iconEl.textContent = '🙇';
      if (lblEl) lblEl.textContent = '일어서기';
    } else {
      btn.classList.add('bg-indigo-500/65', 'hover:bg-indigo-400/75');
      if (hs.inShadowZone) btn.classList.add('ring-2', 'ring-cyan-300', 'animate-pulse');
      if (iconEl) iconEl.textContent = '🙇';
      if (lblEl) lblEl.textContent = '숙이기';
    }
  }

  function ensureFreezeBanner() {
    let el = document.getElementById('david-freeze-banner');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'david-freeze-banner';
    el.className = 'hidden fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-[130] pointer-events-none w-[min(92vw,380px)] rounded-2xl bg-slate-950/95 border-2 border-cyan-300/85 px-3.5 py-2.5 text-white shadow-2xl space-y-1.5';
    el.innerHTML = `
      <div class="flex items-center justify-between gap-2 font-jua text-xs sm:text-sm">
        <span id="david-freeze-title" class="text-cyan-200">🤫 움직임을 멈추세요!</span>
        <span id="david-freeze-pct" class="text-emerald-300">0%</span>
      </div>
      <div class="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-cyan-300/30">
        <div id="david-freeze-prog-bar" class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-75" style="width:0%"></div>
      </div>
      <div class="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold">
        <span class="text-rose-300">긴장·소음</span>
        <div class="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
          <div id="david-freeze-alert-bar" class="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-75" style="width:0%"></div>
        </div>
      </div>
      <p id="david-freeze-hint" class="text-[10px] text-slate-200 text-center font-bold">사울 왕이 동굴 안을 살피고 있어요. 손을 떼고 기다려요!</p>
    `;
    document.body.appendChild(el);
    return el;
  }

  function getVisibleRectById(id) {
    const el = document.getElementById(id);
    if (!el || el.classList.contains('hidden')) return null;
    const cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return null;
    const r = el.getBoundingClientRect();
    if (!r || r.width < 1 || r.height < 1) return null;
    return r;
  }

  function resetDavidHiddenDynamicLayout() {
    if (typeof document !== 'undefined' && document.body) {
      delete document.body.dataset.davidLayout;
    }
    const toast = document.getElementById('toast-box');
    if (toast) {
      toast.style.top = '';
      toast.style.left = '';
      toast.style.width = '';
      toast.style.maxWidth = '';
    }
    ['david-stealth-cue', 'david-freeze-banner'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.style.top = '';
        el.style.bottom = '';
        el.style.left = '';
        el.style.width = '';
        el.style.maxWidth = '';
      }
    });
    const cutEl = document.getElementById('david-cut-robe-ui');
    if (cutEl) delete cutEl.dataset.cutLayout;
    const choiceEl = document.getElementById('david-choice-overlay');
    if (choiceEl) delete choiceEl.dataset.choiceLayout;
  }

  // ★ v3.57.4: 화면 비율·실제 HUD 바운딩박스 기반 토스트·배너·옷자르기·선택지 동적 비겹침 레이아웃
  function syncDavidHiddenResponsiveLayout() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return;
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'david_hidden') {
      resetDavidHiddenDynamicLayout();
      return;
    }
    if (!davidResponsiveBound) {
      davidResponsiveBound = true;
      let rafId = 0;
      const onResize = () => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          syncDavidHiddenResponsiveLayout();
        });
      };
      window.addEventListener('resize', onResize, { passive: true });
      window.addEventListener('orientationchange', () => setTimeout(onResize, 120), { passive: true });
    }
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const isLand = (vw > vh && vh <= 560);
    const isTinyLand = (vw > vh && vh <= 420);
    const isPort = (vw <= vh);
    const mode = isTinyLand ? 'land-xs' : (isLand ? 'land' : (isPort ? 'port' : 'desk'));
    document.body.dataset.davidLayout = mode;

    const cutEl = document.getElementById('david-cut-robe-ui');
    if (cutEl) cutEl.dataset.cutLayout = mode;
    const choiceEl = document.getElementById('david-choice-overlay');
    if (choiceEl) choiceEl.dataset.choiceLayout = mode;

    const overlayOpen = document.body.classList.contains('overlay-modal-open');
    const toast = document.getElementById('toast-box');
    const hudTopR = getVisibleRectById('hud-top');
    const hudLeftR = getVisibleRectById('hud-top-left');
    const hudRightR = getVisibleRectById('hud-top-right');
    const davidHudR = getVisibleRectById('david-hidden-hud');
    const joyR = getVisibleRectById('joystick-zone');
    const camR = getVisibleRectById('cam-bottom-bar');
    const actR = getVisibleRectById('action-zone');

    if (toast) {
      if (isLand) {
        if (overlayOpen) {
          toast.style.top = '6px';
          toast.style.left = '50%';
          toast.style.width = `${Math.min(Math.round(vw * 0.72), 400)}px`;
          toast.style.maxWidth = '88vw';
        } else {
          const leftBound = (hudLeftR ? Math.max(hudLeftR.right, 10) : 10) + 8;
          const rightBound = (hudRightR ? Math.min(hudRightR.left, vw - 10) : (vw - 10)) - 8;
          const availW = rightBound - leftBound;
          if (availW >= 180) {
            toast.style.top = '6px';
            toast.style.left = `${Math.round((leftBound + rightBound) * 0.5)}px`;
            toast.style.width = `${Math.min(Math.round(availW), 400)}px`;
            toast.style.maxWidth = `${Math.round(availW)}px`;
          } else {
            const topBelow = hudTopR ? Math.round(hudTopR.bottom + 4) : 44;
            toast.style.top = `${topBelow}px`;
            toast.style.left = '50%';
            toast.style.width = `${Math.min(Math.round(vw * 0.62), 380)}px`;
            toast.style.maxWidth = '82vw';
          }
        }
      } else if (isPort) {
        toast.style.top = '50px';
        toast.style.left = '50%';
        toast.style.width = '';
        toast.style.maxWidth = 'min(88vw, 420px)';
      } else {
        toast.style.top = '56px';
        toast.style.left = '50%';
        toast.style.width = '';
        toast.style.maxWidth = 'min(88vw, 448px)';
      }
    }

    ['david-stealth-cue', 'david-freeze-banner'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (isLand) {
        const botOffset = camR ? Math.max(46, Math.round(vh - camR.top + 8)) : 50;
        const joyRight = joyR ? Math.round(joyR.right + 10) : 12;
        const actLeft = actR ? Math.round(actR.left - 10) : (vw - 12);
        const availBotW = Math.max(200, actLeft - joyRight);
        const centerPx = (availBotW >= 220) ? Math.round((joyRight + actLeft) * 0.5) : Math.round(vw * 0.5);
        const boxW = Math.min(availBotW, 410);
        el.style.top = 'auto';
        el.style.bottom = `${botOffset}px`;
        el.style.left = `${centerPx}px`;
        el.style.width = `${boxW}px`;
        el.style.maxWidth = `${Math.min(boxW, vw - 20)}px`;
      } else if (isPort) {
        const topPx = davidHudR ? Math.max(128, Math.round(davidHudR.bottom + 8)) : 128;
        el.style.top = `${topPx}px`;
        el.style.bottom = 'auto';
        el.style.left = '50%';
        el.style.width = 'min(92vw, 370px)';
        el.style.maxWidth = '92vw';
      } else {
        el.style.top = '96px';
        el.style.bottom = 'auto';
        el.style.left = '50%';
        el.style.width = 'min(92vw, 390px)';
        el.style.maxWidth = '92vw';
      }
    });
  }

  function updateFreezeBannerUI(visible, progPct = 0, alertPct = 0, warning = false) {
    const el = ensureFreezeBanner();
    el.classList.toggle('hidden', !visible);
    if (!visible) return;
    const tEl = document.getElementById('david-freeze-title');
    const pEl = document.getElementById('david-freeze-pct');
    const pBar = document.getElementById('david-freeze-prog-bar');
    const aBar = document.getElementById('david-freeze-alert-bar');
    const hEl = document.getElementById('david-freeze-hint');
    if (pEl) pEl.textContent = `${Math.round(progPct)}%`;
    if (pBar) pBar.style.width = `${Math.max(0, Math.min(100, progPct))}%`;
    if (aBar) aBar.style.width = `${Math.max(0, Math.min(100, alertPct))}%`;
    if (tEl) tEl.textContent = warning ? '⚠️ 움직였어요! 얼른 멈추세요!' : '🤫 사울 왕이 들어오고 있어요!';
    if (hEl) hEl.textContent = warning ? '조이스틱과 방향키에서 손을 떼고 숨을 죽이세요!' : '사울 왕이 바위에 자리에 앉을 때까지 움직이지 말고 기다리세요.';
    el.classList.toggle('border-rose-400', warning);
    el.classList.toggle('animate-pulse', warning);
    el.classList.toggle('border-cyan-300/85', !warning);
    syncDavidHiddenResponsiveLayout();
  }

  function detectDavidCutInputMode() {
    if (typeof window === 'undefined') return 'keyboard';
    if (window.__FORCE_DAVID_CUT_INPUT_MODE__ === 'touch' || window.__FORCE_DAVID_CUT_INPUT_MODE__ === 'keyboard') {
      return window.__FORCE_DAVID_CUT_INPUT_MODE__;
    }
    const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const hasTouch = Boolean(('ontouchstart' in window) || ((navigator.maxTouchPoints || 0) > 0));
    return (coarse || hasTouch) ? 'touch' : 'keyboard';
  }

  function ensureStealthCueBanner() {
    let el = document.getElementById('david-stealth-cue');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'david-stealth-cue';
    el.className = 'hidden fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-[128] pointer-events-none w-[min(92vw,390px)] rounded-2xl bg-slate-950/92 border-2 border-cyan-300/80 px-3.5 py-2 text-white shadow-xl text-center font-jua text-xs sm:text-sm transition-all';
    document.body.appendChild(el);
    return el;
  }

  function updateStealthCueBannerUI(mode, customText = '') {
    const el = ensureStealthCueBanner();
    if (!mode || !hs || hs.phase !== 'stealth_move' || window.davidHiddenCutsceneActive) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden', 'border-cyan-300/80', 'border-amber-300', 'border-emerald-300', 'border-rose-400', 'bg-slate-950/92', 'bg-emerald-950/92', 'bg-amber-950/92', 'bg-rose-950/92', 'animate-pulse');
    if (mode === 'exposed_standing') {
      el.classList.add('border-rose-400', 'bg-rose-950/92', 'animate-pulse');
      el.textContent = '🚨 몸을 숙이지 않아 멀리 있는 병사에게 들키고 있어요! 지금 [숙이기]를 누르세요!';
    } else if (mode === 'exposed') {
      el.classList.add('border-rose-400', 'bg-rose-950/92', 'animate-pulse');
      el.textContent = '🚨 시야에 노출됐어요! 큰 바위 뒤로 완전히 숨으세요!';
    } else if (mode === 'wrong_order') {
      el.classList.add('border-amber-300', 'bg-rose-950/92', 'animate-pulse');
      el.textContent = customText || '⚠️ 은신 거점 1→2→3을 차례대로 지나야 해요!';
    } else if (mode === 'wait_scout') {
      el.classList.add('border-cyan-300/80', 'bg-slate-950/92');
      el.textContent = '🤫 병사가 앞을 보고 있어요! 바위 뒤에서 잠깐 기다리세요…';
    } else if (mode === 'move_now') {
      el.classList.add('border-emerald-300', 'bg-emerald-950/92', 'animate-pulse');
      el.textContent = '✨ 지금이에요! 다음 은신처로 빠르게 이동하세요! ▶';
    } else if (mode === 'crouch_here') {
      el.classList.add('border-amber-300', 'bg-amber-950/92', 'animate-pulse');
      el.textContent = '🙇 [숙이기]를 눌러 바위 뒤 체크포인트를 저장하세요!';
    } else if (mode === 'crouch_prompt') {
      el.classList.add('border-amber-300', 'bg-amber-950/92');
      el.textContent = '🙇 [숙이기]를 눌러 몸을 낮추세요! 서 있으면 멀리 있는 병사에게도 들켜요!';
    } else {
      el.classList.add('hidden');
      return;
    }
    syncDavidHiddenResponsiveLayout();
  }

  function handleCutPadPointer(e, isDown = false) {
    if (!cutRobeState || !cutRobeState.active || cutRobeState.failed || cutRobeState.done) return;
    const pad = document.getElementById('david-cut-pad');
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const margin = rect.width * 0.06;
    const usable = Math.max(1, rect.width - margin * 2);
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left - margin) / usable));
    const dy = Math.abs(e.clientY - (rect.top + rect.height * 0.5));
    if (dy > rect.height * 0.46) return;

    if (cutRobeState.stirTimer > 0) {
      cutRobeState.activeSwipeDuringStir = true;
      cutRobeState.freshInputDuringStir = true;
      cutRobeState.swipeTarget = cutRobeState.progress;
      return;
    }
    if (cutRobeState.stirWarnTimer > 0) {
      cutRobeState.swipeTarget = cutRobeState.progress;
      return;
    }
    if (isDown) {
      // ★ v3.56.15: 재시작/재개 직후 앞쪽 탭으로 게이지가 건너뛰지 않도록 가위 근처 잡기만 허용
      if (Math.abs(normX - cutRobeState.progress) > 0.18) {
        cutRobeState.swiping = false;
        cutRobeState.swipeTarget = cutRobeState.progress;
        return;
      }
      cutRobeState.swiping = true;
      if (normX > cutRobeState.progress) {
        cutRobeState.swipeTarget = Math.min(1, Math.min(cutRobeState.progress + 0.06, normX));
      }
      return;
    }
    if (!cutRobeState.swiping) return;
    if (normX > cutRobeState.progress && normX <= cutRobeState.progress + 0.22) {
      cutRobeState.swipeTarget = Math.min(1, Math.min(cutRobeState.progress + 0.14, normX));
    }
  }

  function ensureCutRobeOverlay() {
    let el = document.getElementById('david-cut-robe-ui');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'david-cut-robe-ui';
    el.className = 'hidden fixed inset-0 flex-col items-center justify-end p-2.5 sm:p-4 bg-transparent pointer-events-auto';
    el.innerHTML = `
      <div class="david-cut-card w-full max-w-md rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 border-[3px] border-purple-400 text-white shadow-2xl space-y-1.5 sm:space-y-2" style="background: rgba(2, 6, 23, 0.80); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.50);">
        <div class="flex items-center justify-between gap-2">
          <span class="font-jua text-xs sm:text-sm text-amber-300">✂️ 사울 왕의 옷깃 자르기</span>
          <span id="david-cut-pct" class="px-2 py-0.5 rounded-full bg-purple-700 text-amber-200 font-jua text-[11px] sm:text-xs">0%</span>
        </div>
        <div id="david-cut-status" class="rounded-xl px-2.5 py-1 text-center font-jua text-[11px] sm:text-xs bg-emerald-950/85 border border-emerald-400/70 text-emerald-200">
          조심스럽게 점선을 따라 옷깃을 잘라요!
        </div>
        <div id="david-cut-pad" class="relative w-full h-20 sm:h-24 rounded-2xl overflow-hidden border-2 border-purple-300/70 bg-slate-900 cursor-ew-resize select-none" style="touch-action: none;">
          <div class="absolute inset-0 bg-gradient-to-br from-purple-700 via-purple-800 to-indigo-950 pointer-events-none"></div>
          <div class="absolute bottom-0 left-0 right-0 h-4 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 border-t-2 border-amber-200/80 pointer-events-none"></div>
          <div class="absolute top-1/2 left-[6%] right-[6%] border-t-4 border-dashed border-amber-200/85 -translate-y-1/2 pointer-events-none"></div>
          <div id="david-cut-swipe-hint" class="hidden absolute top-[16%] left-[8%] right-[8%] flex items-center justify-center gap-1 font-jua text-[10.5px] sm:text-xs text-amber-200 animate-pulse pointer-events-none">
            <span>👆 점선을 따라 오른쪽으로 스와이프 ━━▶</span>
          </div>
          <div id="david-cut-line-fill" class="absolute top-1/2 left-[6%] h-1.5 bg-cyan-300 rounded-full -translate-y-1/2 shadow-[0_0_10px_#67e8f9] pointer-events-none" style="width:0%"></div>
          <div id="david-cut-cursor" class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-2xl sm:text-3xl drop-shadow-lg pointer-events-none" style="left:6%">✂️</div>
        </div>
        <div id="david-cut-kb-wrap" class="space-y-1">
          <button id="david-cut-hold-btn" type="button" class="mc-btn w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-jua text-sm select-none touch-none">
            ⌨️ [ SPACE ] 키를 꾹 눌러 조심스럽게 자르기
          </button>
        </div>
        <div id="david-cut-touch-footer" class="hidden flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-200">
          <span class="font-bold">👆 점선을 손가락으로 천천히 문질러 자르세요</span>
          <button id="david-cut-mode-toggle" type="button" class="shrink-0 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-200 font-jua text-[10px]">
            버튼으로 전환
          </button>
        </div>
        <p id="david-cut-subhint" class="text-[9.5px] sm:text-[10.5px] text-slate-300 text-center font-bold">사울 왕이 뒤척이는 신호가 뜨면 잠깐 손을 떼세요!</p>
      </div>
    `;
    document.body.appendChild(el);

    const pad = document.getElementById('david-cut-pad');
    if (pad) {
      pad.addEventListener('pointerdown', (e) => {
        if (!cutRobeState || !cutRobeState.active || cutRobeState.failed || cutRobeState.done) return;
        e.preventDefault(); e.stopPropagation();
        try { pad.setPointerCapture(e.pointerId); } catch (_) {}
        cutRobeState.swiping = false;
        cutRobeState.activeSwipeDuringStir = false;
        if (cutRobeState.stirTimer > 0) {
          cutRobeState.freshInputDuringStir = true;
          cutRobeState.activeSwipeDuringStir = true;
          cutRobeState.swipeTarget = cutRobeState.progress;
        }
        handleCutPadPointer(e, true);
      });
      pad.addEventListener('pointermove', (e) => {
        if (!cutRobeState || !cutRobeState.active || !cutRobeState.swiping || cutRobeState.failed || cutRobeState.done) return;
        e.preventDefault(); e.stopPropagation();
        handleCutPadPointer(e, false);
      });
      const endSwipe = () => {
        if (!cutRobeState) return;
        cutRobeState.swiping = false;
        cutRobeState.activeSwipeDuringStir = false;
        cutRobeState.swipeTarget = cutRobeState.progress;
      };
      pad.addEventListener('pointerup', endSwipe);
      pad.addEventListener('pointercancel', endSwipe);
      pad.addEventListener('pointerleave', endSwipe);
    }

    const holdBtn = document.getElementById('david-cut-hold-btn');
    if (holdBtn) {
      const startHold = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        if (cutRobeState && cutRobeState.active && !cutRobeState.failed) {
          cutRobeState.holding = true;
          if (cutRobeState.stirTimer > 0) cutRobeState.freshInputDuringStir = true;
        }
      };
      const stopHold = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        if (cutRobeState) cutRobeState.holding = false;
      };
      holdBtn.addEventListener('pointerdown', startHold);
      holdBtn.addEventListener('pointerup', stopHold);
      holdBtn.addEventListener('pointercancel', stopHold);
      holdBtn.addEventListener('pointerleave', stopHold);
    }

    const toggleBtn = document.getElementById('david-cut-mode-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!cutRobeState) return;
        cutRobeState.useHoldFallback = !cutRobeState.useHoldFallback;
        updateCutRobeVisuals();
      });
    }

    if (!cutRobeKeyDownBound) {
      cutRobeKeyDownBound = true;
      window.addEventListener('keydown', (e) => {
        if (!cutRobeState || !cutRobeState.active || cutRobeState.failed) return;
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') {
          e.preventDefault();
          if (!e.repeat && cutRobeState.stirTimer > 0) {
            cutRobeState.freshInputDuringStir = true;
          }
          cutRobeState.holding = true;
        }
      });
      window.addEventListener('keyup', (e) => {
        if (!cutRobeState) return;
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') {
          cutRobeState.holding = false;
        }
      });
    }
    return el;
  }

  function startCutRobeMinigame() {
    if (!hs || hs.phase === 'cut_robe') return;
    hs.phase = 'cut_robe';
    window.davidHiddenCutsceneActive = true;
    hideContextActionButton();
    updateDavidCrouchButtonUI();
    setHeroPropsVisibility(true, false);

    // 다윗을 앉아 있는 사울(시선 SAUL_REST_YAW 정렬) 바로 뒤 근접 자세로 정렬
    if (saulObj && typeof playerPos !== 'undefined') {
      applySaulSeatedPose(saulObj, 1.0);
      const bx = saulObj.x - Math.sin(SAUL_REST_YAW) * 1.55;
      const bz = saulObj.z - Math.cos(SAUL_REST_YAW) * 1.55;
      const py = getDavidHiddenGroundHeight(bx, bz);
      playerPos.set(bx, py, bz);
      playerFacing = SAUL_REST_YAW;
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.position.copy(playerPos);
        playerGroup.rotation.set(0, SAUL_REST_YAW, 0);
        if (playerGroup.userData) resetDavidPose(playerGroup.userData, true);
      }
    }

    const diff = getDifficultyConfig();
    const inputMode = detectDavidCutInputMode();
    const pausePoints = Array.isArray(diff.cutPausePoints) ? diff.cutPausePoints.slice() : [0.36, 0.72];
    cutRobeState = {
      active: true,
      inputMode,
      useHoldFallback: false,
      holding: false,
      swiping: false,
      swipeTarget: 0,
      activeSwipeDuringStir: false,
      freshInputDuringStir: false,
      progress: 0,
      fillSpeed: diff.cutFillSpeed,
      pausePoints,
      triggeredIdx: 0,
      stirWarnTimer: 0,
      stirWarnSec: diff.cutWarnSec || 0.55,
      stirGrace: diff.cutStirGrace || 0.24,
      stirTimer: 0,
      stirHoldPenalty: 0,
      failed: false,
      failTimer: 0,
      attemptCount: 1,
      done: false
    };

    updateStealthCueBannerUI('');
    updateFreezeBannerUI(false);
    const el = ensureCutRobeOverlay();
    el.classList.remove('hidden');
    el.classList.add('flex');
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    syncDavidHiddenResponsiveLayout();
    updateCutRobeVisuals();
    updateDavidHiddenHudUI();
  }

  function failCutRobeMinigame() {
    if (!cutRobeState || cutRobeState.failed || cutRobeState.done) return;
    cutRobeState.failed = true;
    cutRobeState.failTimer = 1.25;
    cutRobeState.holding = false;
    cutRobeState.swiping = false;
    cutRobeState.swipeTarget = 0;
    cutRobeState.activeSwipeDuringStir = false;
    cutRobeState.freshInputDuringStir = false;
    cutRobeState.stirWarnTimer = 0;
    cutRobeState.stirTimer = 0;
    if (typeof playSfx === 'function') playSfx('wrong');
    flashDamageOverlay(0.52, 300);
    if (saulObj) saulObj.mesh.rotation.y = SAUL_REST_YAW + 0.92;
    if (typeof showToast === 'function') showToast('🚨 사울 왕이 움직일 때 자르다 들킬 뻔했어요! 미션을 다시 시작합니다.');
    updateCutRobeVisuals();
  }

  function resetCutRobeAttempt() {
    if (!cutRobeState) return;
    cutRobeState.failed = false;
    cutRobeState.failTimer = 0;
    cutRobeState.holding = false;
    cutRobeState.swiping = false;
    cutRobeState.swipeTarget = 0;
    cutRobeState.activeSwipeDuringStir = false;
    cutRobeState.freshInputDuringStir = false;
    cutRobeState.progress = 0;
    cutRobeState.triggeredIdx = 0;
    cutRobeState.stirWarnTimer = 0;
    cutRobeState.stirTimer = 0;
    cutRobeState.stirHoldPenalty = 0;
    cutRobeState.attemptCount = (cutRobeState.attemptCount || 1) + 1;
    if (saulObj) saulObj.mesh.rotation.y = SAUL_REST_YAW;
    if (typeof showToast === 'function') showToast('✂️ 옷깃 자르기 미션을 처음부터 다시 시작합니다!');
    updateCutRobeVisuals();
  }

  function closeCutRobeOverlay() {
    const el = document.getElementById('david-cut-robe-ui');
    if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    if (cutRobeState) {
      cutRobeState.active = false;
      cutRobeState.holding = false;
      cutRobeState.swiping = false;
      cutRobeState.swipeTarget = cutRobeState.progress;
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
  }

  function updateCutRobeVisuals() {
    if (!cutRobeState) return;
    const isTouch = cutRobeState.inputMode === 'touch';
    const showHold = (!isTouch) || cutRobeState.useHoldFallback;
    const pct = Math.round(Math.max(0, Math.min(1, cutRobeState.progress)) * 100);
    const pctEl = document.getElementById('david-cut-pct');
    const fillEl = document.getElementById('david-cut-line-fill');
    const curEl = document.getElementById('david-cut-cursor');
    const stEl = document.getElementById('david-cut-status');
    const swipeHint = document.getElementById('david-cut-swipe-hint');
    const kbWrap = document.getElementById('david-cut-kb-wrap');
    const holdBtn = document.getElementById('david-cut-hold-btn');
    const touchFoot = document.getElementById('david-cut-touch-footer');
    const toggleBtn = document.getElementById('david-cut-mode-toggle');
    const subHint = document.getElementById('david-cut-subhint');

    if (pctEl) pctEl.textContent = `${pct}%`;
    if (fillEl) fillEl.style.width = `${Math.max(0, pct * 0.88)}%`;
    if (curEl) curEl.style.left = `${6 + pct * 0.88}%`;
    const isWarning = Boolean(cutRobeState.stirWarnTimer > 0);
    const isStirring = Boolean(cutRobeState.stirTimer > 0);
    if (swipeHint) swipeHint.classList.toggle('hidden', !isTouch || cutRobeState.useHoldFallback || cutRobeState.swiping || isStirring || isWarning || cutRobeState.failed);
    if (kbWrap) kbWrap.classList.toggle('hidden', !showHold);
    if (touchFoot) {
      touchFoot.classList.toggle('hidden', !isTouch);
      const footSpan = touchFoot.querySelector('span');
      if (footSpan) {
        footSpan.textContent = cutRobeState.useHoldFallback
          ? '👇 아래 버튼을 꾹 눌러 조심스럽게 잘라요'
          : '👆 점선을 손가락으로 천천히 문질러 자르세요';
      }
    }
    if (toggleBtn) toggleBtn.textContent = cutRobeState.useHoldFallback ? '스와이프로 전환' : '버튼으로 전환';

    if (stEl) {
      if (cutRobeState.failed) {
        stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-rose-900 border-2 border-rose-300 text-white animate-pulse';
        stEl.textContent = '🚨 들킬 뻔했어요! 사울 왕이 움직일 때 자르기를 멈춰야 해요! (다시 시작)';
      } else if (isStirring) {
        stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-rose-950/90 border-2 border-rose-400 text-rose-200 animate-pulse';
        stEl.textContent = isTouch ? '🚨 사울 왕이 움직이고 있어요! 지금 손가락을 떼세요!' : '🚨 사울 왕이 움직이고 있어요! 지금 키에서 손을 떼세요!';
      } else if (isWarning) {
        stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-amber-950/90 border-2 border-amber-300 text-amber-200 animate-pulse';
        stEl.textContent = '⚠️ 사울 왕이 움직이려 해요! 곧 손을 떼세요!';
      } else if (isTouch && !cutRobeState.useHoldFallback) {
        if (cutRobeState.swiping) {
          stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-amber-950/85 border border-amber-300 text-amber-200';
          stEl.textContent = '✂️ 잘 하고 있어요! 점선을 따라 끝까지 천천히 밀어 주세요!';
        } else {
          stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-emerald-950/85 border border-emerald-400/70 text-emerald-200';
          stEl.textContent = '👆 손가락으로 점선을 따라 왼쪽 → 오른쪽으로 스와이프하세요!';
        }
      } else if (cutRobeState.holding) {
        stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-amber-950/85 border border-amber-300 text-amber-200';
        stEl.textContent = '✂️ 살살 자르고 있어요… 계속 누르고 있으세요!';
      } else {
        stEl.className = 'rounded-xl px-3 py-1.5 text-center font-jua text-xs sm:text-sm bg-emerald-950/85 border border-emerald-400/70 text-emerald-200';
        stEl.textContent = isTouch
          ? '👇 아래 버튼을 꾹 눌러 점선을 따라 잘라요!'
          : '⌨️ 키보드 [Space] (또는 [→] / [Enter]) 키를 꾹 눌러 자르세요!';
      }
    }
    if (holdBtn) {
      holdBtn.textContent = cutRobeState.failed
        ? '↺ 처음부터 다시 시작하는 중…'
        : (isStirring
          ? '✋ 멈추세요! 사울 왕이 움직이고 있어요!'
          : (isWarning
            ? '⚠️ 곧 손을 떼고 기다려요!'
            : (isTouch ? '✂️ 꾹 눌러 조심스럽게 자르기' : '⌨️ [ SPACE ] 키를 꾹 누르기')));
      holdBtn.classList.toggle('opacity-75', isStirring || isWarning || cutRobeState.failed);
      holdBtn.classList.toggle('ring-4', cutRobeState.holding && !isStirring && !cutRobeState.failed);
      holdBtn.classList.toggle('ring-cyan-300', cutRobeState.holding && !isStirring && !cutRobeState.failed);
    }
    if (subHint) {
      subHint.textContent = '사울 왕이 움직일 때 계속 자르면 실패하고 처음부터 다시 시작해요!';
    }
  }

  function ensureChoiceOverlay() {
    let el = document.getElementById('david-choice-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'david-choice-overlay';
    el.className = 'hidden fixed inset-0 flex-col items-center justify-end p-2.5 sm:p-5 bg-transparent pointer-events-auto';
    el.innerHTML = `
      <div class="david-choice-card w-full max-w-xl rounded-2xl sm:rounded-3xl p-3 sm:p-4 border-[3px] border-amber-400 text-white shadow-2xl space-y-2 sm:space-y-2.5" style="background: rgba(2, 6, 23, 0.84); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-jua text-[11px] sm:text-xs">🕯️ 사무엘상 24:4~6 · 결정의 순간</span>
          <span class="font-jua text-[11px] sm:text-xs text-purple-200">동굴 속의 선택</span>
        </div>
        <h3 class="david-choice-title font-jua text-sm sm:text-lg text-amber-200 leading-snug">사울 왕을 해칠 수 있는 순간, 다윗은 어떤 선택을 할까요?</h3>
        <div class="david-choice-grid grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button id="david-choice-btn-attack" type="button" class="mc-btn py-2.5 px-3 rounded-2xl bg-gradient-to-b from-rose-600 to-rose-800 hover:from-rose-500 hover:to-rose-700 border-2 border-rose-300/70 text-white font-jua text-xs sm:text-sm text-left leading-snug">
            ⚔️ 지금 사울을 칠 수 있는 기회다…<br/><span class="text-[10px] text-rose-100/90 font-normal">(단검을 들어 보기)</span>
          </button>
          <button id="david-choice-btn-spare" type="button" class="mc-btn py-2.5 px-3 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 border-2 border-emerald-200/80 text-white font-jua text-xs sm:text-sm text-left leading-snug">
            🕊️ 사울을 해치지 않고 보내 준다<br/><span class="text-[10px] text-emerald-50/90 font-normal">(칼을 거두고 절제하기)</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    const btnA = document.getElementById('david-choice-btn-attack');
    const btnB = document.getElementById('david-choice-btn-spare');
    if (btnA) btnA.onclick = () => resolveMoralChoice('raise_hand');
    if (btnB) btnB.onclick = () => resolveMoralChoice('spare');
    return el;
  }

  function openMoralChoicePhase() {
    if (!hs) return;
    hs.phase = 'moral_choice';
    hs.choiceSubStep = 'whisper';
    window.davidHiddenCutsceneActive = true;
    setHeroPropsVisibility(true, true);
    updateDavidCrouchButtonUI();
    updateDavidHiddenHudUI();
    syncDavidHiddenMp3Bgm();

    openDavidHiddenDialog({
      speaker: '🗣️ 다윗의 부하',
      profileKey: 'companion',
      category: 'story',
      badgeLabel: '사무엘상 24:4 · 동굴 뒤의 속삭임',
      badgeCls: 'bg-purple-200 text-purple-950',
      text: '"다윗 님! 보소서, 여호와께서 원수를 당신의 손에 넘기셨습니다! 지금이 기회입니다!"',
      btnText: '선택의 순간으로 ▶',
      hideCancel: true,
      onConfirm: () => {
        if (!hs) return;
        hs.choiceSubStep = 'picking';
        const el = ensureChoiceOverlay();
        el.classList.remove('hidden');
        el.classList.add('flex');
        if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
        syncDavidHiddenResponsiveLayout();
      }
    });
  }

  function closeChoiceOverlay() {
    const el = document.getElementById('david-choice-overlay');
    if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
  }

  function resolveMoralChoice(kind) {
    if (!hs || hs.choiceSubStep !== 'picking') return;
    hs.choiceSubStep = kind === 'raise_hand' ? 'raising_dagger' : 'sparing';
    hs.choiceTimer = 0;
    closeChoiceOverlay();
    if (typeof playSfx === 'function') playSfx('switch');

    if (kind === 'raise_hand') {
      // ⚔️ 선택: 단검을 들었다가 마음이 찔려 스스로 거두는 성경적 절제 연출! (공격/살해 없음)
      scheduleHiddenTimer(() => {
        playDavidHiddenSfx('solemn_chime');
        if (typeof playerPos !== 'undefined') spawnSparkleBurst(playerPos.x, playerPos.y + 1.8, playerPos.z, '#fef08a', 12);
      }, 950);
      scheduleHiddenTimer(() => {
        setHeroPropsVisibility(false, true);
        hs.choiceSubStep = 'confession';
        openDavidHiddenDialog({
          speaker: '🧔 다윗',
          profileKey: 'david',
          category: 'word',
          badgeLabel: '사무엘상 24:5 · 마음이 찔림',
          badgeCls: 'bg-amber-200 text-amber-950',
          text: '"…아니야! 사울 왕의 겉옷 자락을 벤 것만으로도 내 마음이 찔리는데… 어떻게 왕을 해칠 수 있겠는가!"',
          btnText: '다윗의 고백 듣기 ▶',
          hideCancel: true,
          onConfirm: () => showCoreConfessionDialog()
        });
      }, 1900);
    } else {
      // 🕊️ 선택: 즉시 단검을 거두고 부하들을 말리는 연출
      setHeroPropsVisibility(false, true);
      playDavidHiddenSfx('solemn_chime');
      if (typeof playerPos !== 'undefined') spawnSparkleBurst(playerPos.x, playerPos.y + 1.8, playerPos.z, '#86efac', 14);
      scheduleHiddenTimer(() => {
        hs.choiceSubStep = 'confession';
        showCoreConfessionDialog();
      }, 850);
    }
  }

  function showCoreConfessionDialog() {
    openDavidHiddenDialog({
      speaker: '🧔 다윗',
      profileKey: 'david',
      category: 'word',
      badgeLabel: '사무엘상 24:6 · 핵심 성구',
      badgeCls: 'bg-amber-400 text-slate-950',
      text: '"내가 손을 들어 여호와의 기름 부음을 받은 내 주를 치는 것은 여호와께서 금하시는 것이니!"',
      btnText: '사울 왕을 보내 드리기 🕊️',
      hideCancel: true,
      onConfirm: () => startSaulDepartureCutscene()
    });
  }

  function startSaulDepartureCutscene() {
    if (!hs) return;
    hs.choiceSubStep = 'saul_leaving';
    hs.choiceTimer = 0;
    if (typeof showToast === 'function') showToast('🕊️ 다윗은 부하들을 말리고 사울 왕을 무사히 보내 드렸어요.');
    // 동굴 입구 서사적 차단 콜라이더 해제!
    if (caveBarrierCollider) {
      caveBarrierCollider.disabled = true;
      caveBarrierCollider.minX = 9999; caveBarrierCollider.maxX = 9999;
    }
  }

  // -----------------------------------------------------------------------
  // 8. 컷신 시퀀스 (1단계 관찰 / 6단계 동굴 밖 결백 선포)
  // -----------------------------------------------------------------------
  function startObserveSoldiersCutscene() {
    if (!hs || hs.phase !== 'observe_soldiers') return;
    hs.phase = 'observe_cutscene';
    hs.cutsceneTimer = 0;
    hideWorldLabel(worldLabels.observe);
    if (typeof camera !== 'undefined' && camera) {
      hs.obsCamStart = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      hs.obsLookStart = {
        x: camera.position.x + fwd.x * 20,
        y: camera.position.y + fwd.y * 20,
        z: camera.position.z + fwd.z * 20
      };
    } else {
      hs.obsCamStart = null;
      hs.obsLookStart = null;
    }
    if (typeof playerFacing !== 'undefined') playerFacing = 0;
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.rotation.set(0, 0, 0);
    }
    window.davidHiddenCutsceneActive = true;
    hideContextActionButton();
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
    playDavidHiddenSfx('heartbeat');
    if (typeof showToast === 'function') showToast('👀 동굴 입구 밖 엔게디 협곡으로 사울의 병사들이 다가오고 있어요!');
  }

  function startProclaimCutscene() {
    if (!hs || hs.phase === 'proclaim_cutscene') return;
    hs.phase = 'proclaim_cutscene';
    hs.proclaimStep = 1;
    hs.cutsceneTimer = 0;
    hideWorldLabel(worldLabels.proclaim);
    window.davidHiddenCutsceneActive = true;
    hideContextActionButton();
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
    setHeroPropsVisibility(false, true);

    // 다윗을 전망 바위 정중앙, 사울과 군대를 계곡 건너편에 정렬
    const py = getDavidHiddenGroundHeight(PROCLAIM_SPOT.x, PROCLAIM_SPOT.z);
    if (typeof playerPos !== 'undefined') playerPos.set(PROCLAIM_SPOT.x, py, PROCLAIM_SPOT.z);
    if (typeof playerFacing !== 'undefined') playerFacing = 0; // +Z 계곡 바라봄
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, 0, 0);
    }
    if (saulObj) {
      saulObj.x = 0; saulObj.z = CANYON_SAUL_Z;
      saulObj.yaw = 0; // 처음엔 멀어지는 중(+Z)
      saulObj.mesh.visible = true;
      saulObj.mesh.position.set(saulObj.x, getDavidHiddenGroundHeight(saulObj.x, saulObj.z), saulObj.z);
      saulObj.mesh.rotation.y = saulObj.yaw;
      if (saulObj.robeHemPiece) saulObj.robeHemPiece.visible = false;
      if (saulObj.cutNotch) saulObj.cutNotch.visible = true;
    }
    canyonSoldiers.forEach(s => {
      s.mesh.visible = true;
      s.x = s.homeX; s.z = s.homeZ; s.yaw = 0;
      s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
      s.mesh.rotation.y = 0;
    });

    openDavidHiddenDialog({
      speaker: '🧔 다윗',
      profileKey: 'david',
      category: 'story',
      badgeLabel: '사무엘상 24:8 · 외침',
      badgeCls: 'bg-amber-200 text-amber-950',
      text: '"내 주 왕이여!"',
      btnText: '사울 왕이 돌아본다 ▶',
      hideCancel: true,
      onConfirm: () => {
        if (!hs) return;
        hs.proclaimStep = 2; // 사울과 병사들이 뒤돌아봄 + 다윗 엎드려 절하기
        hs.cutsceneTimer = 0;
        if (saulObj) saulObj.yaw = Math.PI;
        canyonSoldiers.forEach(s => { s.yaw = Math.PI; });
        playDavidHiddenSfx('solemn_chime');
        scheduleHiddenTimer(() => {
          if (!hs) return;
          hs.proclaimStep = 3; // 일어나 옷자락 높이 들기!
          hs.cutsceneTimer = 0;
          if (typeof playerPos !== 'undefined') spawnSparkleBurst(playerPos.x - 0.3, playerPos.y + 2.3, playerPos.z + 0.2, '#e9d5ff', 16);
          openDavidHiddenDialog({
            speaker: '🧔 다윗',
            profileKey: 'david',
            category: 'word',
            badgeLabel: '사무엘상 24:11 · 옷자락 증거',
            badgeCls: 'bg-purple-200 text-purple-950',
            text: '"내 아버지여 보소서! 내 손에 있는 왕의 옷자락을 보소서! 왕을 죽이지 아니하였은즉, 내 손에 악이나 죄과가 없는 줄을 아실지니이다!"',
            btnText: '사울 왕의 대답 ▶',
            hideCancel: true,
            onConfirm: () => {
              if (!hs) return;
              hs.proclaimStep = 4; // 사울 클로즈업 (찢긴 옷자락 확인 + 감동)
              hs.cutsceneTimer = 0;
              openDavidHiddenDialog({
                speaker: '👑 사울 왕',
                profileKey: 'saul',
                category: 'story',
                badgeLabel: '사무엘상 24:16~17 · 감동과 화해',
                badgeCls: 'bg-amber-300 text-slate-950',
                text: '"내 아들 다윗아, 이것이 네 목소리냐! 나는 너를 학대하되 너는 나를 선대하니, 너는 나보다 의롭도다!"',
                btnText: '말씀을 마음에 새기기 ✨',
                hideCancel: true,
                onConfirm: () => {
                  hs.proclaimStep = 5;
                  hs.cutsceneTimer = 0;
                  if (typeof playSfx === 'function') playSfx('card_reveal');
                  scheduleHiddenTimer(() => openDavidHiddenEndingModal(), 1200);
                }
              });
            }
          });
        }, 1250);
      }
    });
  }

  function openDavidHiddenEndingModal() {
    if (hs && !hs.endedRecorded) {
      hs.endedRecorded = true;
      if (typeof window.recordHiddenStageClear === 'function') {
        window.recordHiddenStageClear('david');
      }
    }
    const modal = document.getElementById('david-hidden-ending-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    const endMsgEl = document.getElementById('david-hidden-ending-msg');
    const msg = '💛 "다윗은 사울을 해칠 수 있었지만, 하나님을 경외하는 마음으로 절제하고 용서를 선택했어요."';
    if (endMsgEl && window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.start === 'function') {
      window.MiracleAnimaleseTyper.start(endMsgEl, msg, DAVID_HIDDEN_ANIMALESE_PROFILES.ending);
    } else if (endMsgEl) {
      endMsgEl.textContent = msg;
    }
    if (typeof playSfx === 'function') playSfx('win');
  }

  window.closeDavidHiddenEndingToExplore = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('david-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    window.davidHiddenCutsceneActive = false;
    isPlaying = true;
    if (hs) {
      hs.phase = 'free_explore';
      hs.proclaimStep = 0;
      hs.crouching = false;
      hs.crouchBlend = 0;
    }
    if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) resetDavidPose(playerGroup.userData, true);
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
      const hideSenior = (typeof isEffectiveSeniorMode === 'function') ? isEffectiveSeniorMode(currentEpisode, currentMode) : false;
      guideArrowGroup.visible = !hideSenior;
    }
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    updateDavidHiddenHudUI();
    if (typeof showToast === 'function') showToast('⛰️ 엔게디 광야와 동굴을 자유롭게 둘러보세요!');
  };

  window.restartDavidHiddenStage = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('david-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    window.startDavidHiddenStage();
  };

  window.exitDavidHiddenToWorldMap = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('david-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    if (typeof openScreen === 'function') openScreen('screen-map');
  };

  // -----------------------------------------------------------------------
  // 9. HUD · 내비게이터 · 빛기둥
  // -----------------------------------------------------------------------
  function getActiveObjective() {
    if (!hs) return null;
    if (hs.phase === 'observe_soldiers') return { x: OBSERVE_SPOT.x, z: OBSERVE_SPOT.z, label: '동굴 입구 밖 살피기' };
    if (hs.phase === 'stealth_move') {
      const nextIdx = (hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1) + 1;
      if (nextIdx < STEALTH_CHECKPOINTS.length) {
        const cp = STEALTH_CHECKPOINTS[nextIdx];
        return { x: cp.pos.x, z: cp.pos.z, label: `은신 거점 ${nextIdx + 1}/3 (${cp.name})` };
      }
      return { x: DEEP_HIDEOUT_POS.x, z: DEEP_HIDEOUT_POS.z, label: '동굴 깊은 은신처' };
    }
    if (hs.phase === 'approach_saul' && saulObj) return { x: saulObj.x, z: saulObj.z - 1.6, label: '앉은 사울 왕의 등 뒤' };
    if (hs.phase === 'escape_cave' || hs.phase === 'free_explore') return { x: PROCLAIM_SPOT.x, z: PROCLAIM_SPOT.z, label: '엔게디 전망 바위' };
    return null;
  }

  window.locateDavidHiddenTarget = function () {
    const obj = getActiveObjective();
    if (!obj || !beaconGrp) return;
    beaconGrp.position.set(obj.x, getDavidHiddenGroundHeight(obj.x, obj.z), obj.z);
    beaconGrp.visible = true;
    hs.beaconTimer = 4.2;
    if (typeof playSfx === 'function') playSfx('switch');
    if (typeof showToast === 'function') showToast(`🧭 [${obj.label}] 위치를 빛기둥으로 표시했어요!`);
  };

  function computeOverallProgressPct() {
    if (!hs) return 0;
    if (hs.phase === 'free_explore' || hs.endedRecorded) return 100;
    const map = {
      intro_bg: 2,
      observe_soldiers: 8,
      observe_cutscene: 14,
      stealth_move: 18 + Math.max(0, (hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1) + 1) * 5,
      scouts_exiting: 40,
      freeze_saul_enter: 46 + Math.round((hs.freezeProgress || 0) * 12),
      approach_saul: 60,
      cut_robe: 66 + Math.round((cutRobeState ? cutRobeState.progress : 0) * 6),
      moral_choice: 78,
      escape_cave: 88,
      proclaim_cutscene: 95
    };
    return map[hs.phase] !== undefined ? map[hs.phase] : 0;
  }

  function getDavidHiddenMissionText() {
    if (!hs) return '동굴 입구에서 사울의 병사들이 들어오는지 살펴보세요.';
    switch (hs.phase) {
      case 'intro_bg': return '📜 엔게디 광야로 도망친 다윗의 이야기를 듣고 있어요…';
      case 'observe_soldiers': return '👀 동굴 입구 쪽으로 앞으로 걸어가 밖의 병사들을 살펴보세요.';
      case 'observe_cutscene': return '🎬 동굴 밖에서 정찰 병사들이 안으로 들어오고 있어요!';
      case 'stealth_move': {
        const cpNum = Math.min(3, Math.max(0, (hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1) + 1));
        return cpNum < 3
          ? `🌑 은신 거점(${cpNum}/3 확보)에 숨었다가 병사가 지나가면 이동하세요!`
          : '🌑 모든 거점 통과! 마지막 큰 바위 뒤 깊은 은신처로 숨으세요!';
      }
      case 'scouts_exiting': return '🤫 병사들이 동굴 안을 탐색한 뒤 밖으로 나가고 있어요…';
      case 'freeze_saul_enter': return '🤫 사울 왕이 들어와 바위에 앉을 때까지 움직이지 마세요!';
      case 'approach_saul': return '✂️ 바위에 앉은 사울 왕의 등 뒤로만 다가가세요! (앞으로 나가면 들켜요!)';
      case 'cut_robe': return '✂️ 앉아 있는 사울 왕의 옷깃을 조심스럽게 잘라 증거를 남기세요.';
      case 'moral_choice': return '🕯️ 사울을 해칠 수 있는 순간, 다윗은 어떤 선택을 할까요?';
      case 'escape_cave': return '☀️ 동굴 밖 전망 바위(노란 원)에서 사울 왕을 부르세요! (부르기 전 앞으로 가면 들켜요!)';
      case 'proclaim_cutscene': return '📣 사울 왕에게 옷자락을 들어 보이며 결백을 선포하고 있어요.';
      default: return '⛰️ 엔게디 광야와 동굴을 자유롭게 둘러보세요.';
    }
  }

  function updateDavidHiddenHudUI(missionTextEl = null) {
    if (!hs) return;
    const hud = document.getElementById('david-hidden-hud');
    const partEl = document.getElementById('david-hidden-part-label');
    const pctEl = document.getElementById('david-hidden-pct');
    const barEl = document.getElementById('david-hidden-bar');
    const taskEl = document.getElementById('david-hidden-task-summary');
    const statusEl = document.getElementById('david-hidden-status-badge');
    const navEl = document.getElementById('miracle-mini-nav');

    const hideAll = Boolean(window.davidHiddenCutsceneActive && hs.phase !== 'escape_cave');
    if (hud) hud.classList.toggle('hidden', hideAll);

    const pct = computeOverallProgressPct();
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;

    let stageLabel = '1단계 · 관찰';
    let statusText = '';
    if (hs.phase === 'intro_bg') {
      stageLabel = (hs.introStep || 1) === 1 ? '배경 안내 ①' : '배경 안내 ②';
      statusText = '📜 엔게디 이야기';
    } else if (hs.phase === 'stealth_move') {
      stageLabel = '2단계 · 안쪽으로 피신';
      const savedCnt = Math.min(3, Math.max(0, (hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1) + 1));
      if ((hs.spotAlert || 0) > 8 || hs.exposedToScout) {
        statusText = hs.exposedByStanding
          ? `🚨 서 있어서 멀리서도 들킴! [숙이기]! (${Math.round(hs.spotAlert || 0)}%)`
          : `🚨 시야에 노출됨! 바위 뒤로! (${Math.round(hs.spotAlert || 0)}%)`;
      }
      else if ((hs.headStartRemaining || 0) > 0.1) statusText = `⏳ 병사 진입까지 ${Math.ceil(hs.headStartRemaining)}초! (거점 ${savedCnt}/3)`;
      else if (hs.hiddenInShadow) statusText = hs.stealthCueMode === 'move_now' ? `✨ 지금 이동! (거점 ${savedCnt}/3)` : `🪨 바위 뒤 완전 은신 (안전! ${savedCnt}/3)`;
      else if (hs.inLightPool) statusText = '☀️ 빛에 노출됨! 바위 뒤로!';
      else if (hs.inShadowZone && !hs.crouching) statusText = '🙇 지금 [숙이기]를 누르면 은신 저장!';
      else if (hs.crouching) statusText = `🙇 몸을 숙여 이동 중 (거점 ${savedCnt}/3)`;
      else statusText = `⚠️ 은신 거점 ${savedCnt}/3 확보 · 다음 거점으로!`;
    } else if (hs.phase === 'scouts_exiting') {
      stageLabel = '2단계 · 병사 탐색 종료';
      statusText = '👀 병사들이 밖으로 퇴장 중';
    } else if (hs.phase === 'freeze_saul_enter') {
      stageLabel = '3단계 · 착석 대기';
      statusText = '🤫 앉을 때까지 멈추세요!';
    } else if (hs.phase === 'approach_saul' || hs.phase === 'cut_robe') {
      stageLabel = '4단계 · 옷깃 자르기';
      statusText = hs.saulWarning ? '❗ 사울이 뒤척이는 중!' : '✂️ 앉은 등 뒤로 접근';
    } else if (hs.phase === 'moral_choice') {
      stageLabel = '5단계 · 동굴 속의 선택';
      statusText = '🕯️ 절제와 용서';
    } else if (hs.phase === 'escape_cave' || hs.phase === 'proclaim_cutscene' || hs.phase === 'free_explore') {
      stageLabel = '6단계 · 탈출과 결백 선포';
      statusText = hs.hasCutRobe ? '🟣 사울의 옷자락 소지' : '';
    }

    const msg = getDavidHiddenMissionText();
    if (partEl) partEl.textContent = stageLabel;
    if (taskEl) taskEl.textContent = msg;
    if (statusEl) {
      statusEl.textContent = statusText;
      statusEl.classList.toggle('hidden', !statusText);
    }
    if (navEl) {
      const obj = getActiveObjective();
      navEl.classList.toggle('hidden', !obj || window.davidHiddenCutsceneActive);
    }
    updateDavidCrouchButtonUI();

    const badge = document.getElementById('hud-stage-badge');
    const cIcon = document.getElementById('hud-counter-icon');
    const cText = document.getElementById('hud-counter-text');
    const mEl = missionTextEl || document.getElementById('hud-mission-text');
    const badgeText = `다윗 · ${stageLabel.split(' · ')[0]}`;
    if (badge) badge.textContent = badgeText;
    if (cIcon) cIcon.textContent = '🕯️';
    if (cText) cText.textContent = `${pct}%`;
    if (mEl) mEl.textContent = msg;
    if (typeof window.MiracleGuideUI !== 'undefined' && window.MiracleGuideUI && currentEpisode === 'david_hidden') {
      window.MiracleGuideUI.activeStageInfo = {
        key: `stage|david_hidden|${hs.phase}`,
        title: badgeText,
        text: msg,
        badge: `${pct}%`
      };
    }
    syncDavidHiddenResponsiveLayout();
  }

  function updateNavigatorArrow(obj) {
    const navArrow = document.getElementById('miracle-nav-arrow');
    const navTarget = document.getElementById('miracle-nav-target');
    const navDist = document.getElementById('miracle-nav-dist');
    if (!obj || typeof playerPos === 'undefined' || !playerPos) return;
    const dx = obj.x - playerPos.x;
    const dz = obj.z - playerPos.z;
    const dist = Math.round(Math.hypot(dx, dz));
    if (navTarget) navTarget.textContent = obj.label;
    if (navDist) navDist.textContent = `${dist}m`;
    if (navArrow) {
      const worldYaw = Math.atan2(dx, dz);
      const camYaw = (typeof cameraYaw === 'number') ? cameraYaw : 0;
      const deg = ((-worldYaw - camYaw + Math.PI) * 180) / Math.PI;
      navArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup && guideArrowGroup.visible && typeof playerGroup !== 'undefined' && playerGroup) {
      guideArrowGroup.rotation.y = Math.atan2(dx, dz) - playerGroup.rotation.y;
    }
  }

  // -----------------------------------------------------------------------
  // 10. 매 프레임 업데이트 & 컷신 카메라
  // -----------------------------------------------------------------------
  function evaluateLightShadowState() {
    if (!hs || typeof playerPos === 'undefined') return;
    let inShadow = false;
    let inLight = false;
    for (let i = 0; i < lightPools.length; i++) {
      const lp = lightPools[i];
      if (Math.hypot(playerPos.x - lp.x, playerPos.z - lp.z) < lp.r) { inLight = true; break; }
    }
    if (!inLight) {
      for (let i = 0; i < shadowZones.length; i++) {
        const sz = shadowZones[i];
        if (Math.hypot(playerPos.x - sz.x, playerPos.z - sz.z) < sz.r) { inShadow = true; break; }
      }
    }
    const prevHid = hs.hiddenInShadow;
    const prevLight = hs.inLightPool;
    hs.inLightPool = inLight;
    hs.inShadowZone = inShadow;
    hs.hiddenInShadow = Boolean(inShadow && !inLight && hs.crouching);
    if (prevHid !== hs.hiddenInShadow || prevLight !== hs.inLightPool) {
      updateDavidHiddenHudUI();
    }
  }

  function resetToStealthCheckpoint(scout, byStanding = false) {
    if (!hs || hs.caughtResetting) return;
    hs.caughtResetting = true;
    hs.spotAlert = 0;
    hs.spotCooldown = 2.2;
    hs.exposedByStanding = false;
    hs.wrongOrderWarnedKey = '';
    const diff = getDifficultyConfig();
    const hasSavedCp = Boolean(hs.stealthCheckpointIdx !== undefined && hs.stealthCheckpointIdx >= 0);
    hs.headStartRemaining = hasSavedCp ? 1.6 : diff.headStartSec;
    hs.scoutsEnteredNotified = false;
    window.davidHiddenCutsceneActive = true;
    if (typeof playSfx === 'function') playSfx('wrong');
    flashDamageOverlay(0.55, 260);
    if (scout && scout.visionCone) setTerrainVisionConeAlert(scout.visionCone, true);

    const destIdx = hasSavedCp ? Math.min(STEALTH_CHECKPOINTS.length - 1, hs.stealthCheckpointIdx) : -1;
    const destCp = hasSavedCp ? STEALTH_CHECKPOINTS[destIdx] : null;
    const dest = destCp ? destCp.pos : DAVID_START_POS;
    const caughtTitle = byStanding ? '몸을 숙이지 않아 멀리 있던 병사에게 들켰어요!' : '사울의 병사에게 들켰어요!';
    const caughtSub = destCp
      ? `거점 ${destIdx + 1}/3 [${destCp.name}]에서 다시 숨어서 시작해요!`
      : '동굴 입구에서 몸을 숙인 채 거점 1/3부터 다시 시작해요!';
    scheduleHiddenTimer(() => {
      setBlackFadeOverlay(1, '🚨', caughtTitle, caughtSub);
    }, 320);
    scheduleHiddenTimer(() => {
      if (!hs) return;
      const sy = getDavidHiddenGroundHeight(dest.x, dest.z);
      playerPos.set(dest.x, sy, dest.z);
      playerFacing = Math.PI;
      if (typeof cameraYaw !== 'undefined') cameraYaw = 0;
      if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = 0;
      hs.crouching = true;
      hs.exposedByStanding = false;
      hs.wrongOrderWarnedKey = '';
      hs.stealthCpHideTimer = 0;
      hs.stealthCueMode = 'wait_scout';
      hs.stealthPrevCueMode = 'wait_scout';
      patrolScouts.forEach((s, i) => {
        s.state = 'entering';
        s.enterDelay = hasSavedCp ? (0.8 + i * 1.1) : (diff.headStartSec + s.enterOffset);
        s.x = s.observeEndX;
        s.z = 6.5 + i * 2.2;
        s.yaw = Math.PI;
        s.wpIdx = 0;
        s.pauseTimer = 0;
        s.mesh.visible = true;
        s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
        s.mesh.rotation.y = s.yaw;
        if (s.visionCone) {
          setTerrainVisionConeAlert(s.visionCone, false);
          s.visionCone.fillMesh.visible = false;
          s.visionCone.borderMesh.visible = false;
        }
      });
      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
      hs.caughtResetting = false;
      window.davidHiddenCutsceneActive = false;
      setBlackFadeOverlay(0);
      updateDavidHiddenHudUI();
    }, 1100);
  }

  function resetFreezeRetry() {
    if (!hs || hs.caughtResetting) return;
    hs.caughtResetting = true;
    window.davidHiddenCutsceneActive = true;
    if (typeof playSfx === 'function') playSfx('wrong');
    flashDamageOverlay(0.55, 260);
    updateFreezeBannerUI(false);
    scheduleHiddenTimer(() => {
      setBlackFadeOverlay(1, '⚠️', '사울 왕이 인기척을 느꼈어요!', '깊은 은신처에서 멈추고 다시 기다려 봐요!');
    }, 300);
    scheduleHiddenTimer(() => {
      if (!hs) return;
      const sy = getDavidHiddenGroundHeight(DEEP_HIDEOUT_POS.x, DEEP_HIDEOUT_POS.z);
      playerPos.set(DEEP_HIDEOUT_POS.x, sy, DEEP_HIDEOUT_POS.z);
      hs.crouching = true;
      hs.freezeElapsed = 0;
      hs.freezeProgress = 0;
      hs.freezeAlert = 0;
      hs.freezeGrace = 0.9;
      if (saulObj) {
        saulObj.x = 0.2; saulObj.z = 4.5; saulObj.yaw = Math.PI;
        applySaulSeatedPose(saulObj, 0);
        saulObj.mesh.rotation.y = saulObj.yaw;
      }
      hs.caughtResetting = false;
      window.davidHiddenCutsceneActive = false;
      setBlackFadeOverlay(0);
      updateFreezeBannerUI(true, 0, 0, false);
    }, 1150);
  }

  function failApproachSaulFront() {
    if (!hs || hs.caughtResetting) return;
    hs.caughtResetting = true;
    window.davidHiddenCutsceneActive = true;
    hideContextActionButton();
    if (saulObj && typeof playerPos !== 'undefined') {
      saulObj.mesh.rotation.y = Math.atan2(playerPos.x - saulObj.x, playerPos.z - saulObj.z);
    }
    if (typeof playSfx === 'function') playSfx('wrong');
    flashDamageOverlay(0.58, 280);
    scheduleHiddenTimer(() => {
      setBlackFadeOverlay(1, '🚨', '사울 왕 앞쪽으로 나가 들켰어요!', '사울 왕의 등 뒤로만 조심스럽게 다가가야 해요!');
    }, 300);
    scheduleHiddenTimer(() => {
      if (!hs) return;
      const sy = getDavidHiddenGroundHeight(DEEP_HIDEOUT_POS.x, DEEP_HIDEOUT_POS.z);
      playerPos.set(DEEP_HIDEOUT_POS.x, sy, DEEP_HIDEOUT_POS.z);
      if (typeof playerFacing !== 'undefined') playerFacing = 0;
      if (typeof cameraYaw !== 'undefined') cameraYaw = Math.PI;
      if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = Math.PI;
      hs.crouching = true;
      hs.saulGlanceTimer = getDifficultyConfig().saulGlanceInterval;
      hs.saulWarning = false;
      if (saulObj) {
        applySaulSeatedPose(saulObj, 1.0);
        saulObj.mesh.rotation.y = SAUL_REST_YAW;
      }
      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
      hs.caughtResetting = false;
      window.davidHiddenCutsceneActive = false;
      setBlackFadeOverlay(0);
      if (typeof showToast === 'function') showToast('✂️ 사울 왕의 앞쪽을 피해 등 뒤로 다시 다가가세요!');
      updateDavidHiddenHudUI();
    }, 1150);
  }

  function failEscapeApproachSaul() {
    if (!hs || hs.caughtResetting) return;
    hs.caughtResetting = true;
    window.davidHiddenCutsceneActive = true;
    hideContextActionButton();
    if (saulObj && typeof playerPos !== 'undefined') {
      saulObj.yaw = Math.atan2(playerPos.x - saulObj.x, playerPos.z - saulObj.z);
      saulObj.mesh.rotation.y = saulObj.yaw;
    }
    canyonSoldiers.forEach(s => {
      if (!s.isValleyGuard || typeof playerPos === 'undefined') return;
      s.yaw = Math.atan2(playerPos.x - s.x, playerPos.z - s.z);
      s.mesh.rotation.y = s.yaw;
    });
    if (typeof playSfx === 'function') playSfx('wrong');
    flashDamageOverlay(0.58, 280);
    scheduleHiddenTimer(() => {
      setBlackFadeOverlay(1, '🚨', '사울 왕을 부르기 전에 앞으로 다가가 들켰어요!', '먼저 전망 바위(노란 원)에 올라가 멀리서 불러야 해요!');
    }, 300);
    scheduleHiddenTimer(() => {
      if (!hs) return;
      const sy = getDavidHiddenGroundHeight(0.0, -4.2);
      playerPos.set(0.0, sy, -4.2);
      if (typeof playerFacing !== 'undefined') playerFacing = 0;
      if (typeof cameraYaw !== 'undefined') cameraYaw = Math.PI;
      if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = Math.PI;
      hs.crouching = false;
      hs.crouchBlend = 0;
      if (saulObj) {
        saulObj.x = 0; saulObj.z = CANYON_SAUL_Z; saulObj.yaw = 0;
        applySaulSeatedPose(saulObj, 0);
        saulObj.mesh.rotation.y = 0;
      }
      canyonSoldiers.forEach(s => {
        s.yaw = 0;
        s.mesh.rotation.y = 0;
      });
      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
      hs.caughtResetting = false;
      window.davidHiddenCutsceneActive = false;
      setBlackFadeOverlay(0);
      if (typeof showToast === 'function') showToast('☀️ 동굴 밖 전망 바위(노란 원)에서 사울 왕을 부르세요! 앞으로 가까이 가면 들켜요!');
      updateDavidHiddenHudUI();
    }, 1150);
  }

  function spawnWaterSplash(wx, wz, intensity = 1.0) {
    if (typeof worldGroup === 'undefined' || !worldGroup) return;
    const dropCount = Math.max(4, Math.round(5 + 9 * intensity));
    for (let i = 0; i < dropCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 1.8) * intensity;
      const dMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.065 + Math.random() * 0.055, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe0f2fe : 0xbae6fd, transparent: true, opacity: 0.90 })
      );
      dMesh.position.set(wx + Math.cos(ang) * 0.14, OASIS_POOL.waterY + 0.08, wz + Math.sin(ang) * 0.14);
      dMesh.userData._noWallFade = true;
      worldGroup.add(dMesh);
      waterDroplets.push({
        mesh: dMesh,
        vx: Math.cos(ang) * spd,
        vy: (1.7 + Math.random() * 2.2) * intensity,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.35
      });
    }
    const ringCount = intensity > 0.9 ? 2 : 1;
    for (let r = 0; r < ringCount; r++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe, transparent: true, opacity: 0.76 - r * 0.16,
        side: THREE.DoubleSide, depthWrite: false
      });
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.31, 18), rMat);
      rMesh.rotation.x = -Math.PI * 0.5;
      rMesh.position.set(wx, OASIS_POOL.waterY + 0.05, wz);
      rMesh.userData._noWallFade = true;
      worldGroup.add(rMesh);
      waterRipples.push({ mesh: rMesh, mat: rMat, age: -r * 0.14, maxAge: 0.78, maxScale: 3.0 + intensity * 2.4 });
    }
  }

  function updateOasisWaterInteraction(dt, now) {
    // 수면 잔물결 & 폭포 거품 펄스
    if (oasisWaterMesh) {
      oasisWaterMesh.position.y = OASIS_POOL.waterY + Math.sin(now * 0.0022) * 0.018;
    }
    if (oasisRimMesh) {
      oasisRimMesh.material.opacity = 0.28 + Math.sin(now * 0.003) * 0.08;
    }
    if (oasisFoamMesh) {
      const fs = 0.94 + Math.sin(now * 0.008) * 0.12;
      oasisFoamMesh.scale.set(fs, fs, 1);
    }
    // ★ 폭포 물결·거품 텍스처 실시간 하향(TOP → BOTTOM) 스크롤 애니메이션!
    if (_waterfallFlowTex) _waterfallFlowTex.offset.y += dt * 1.95;
    if (_waterfallVeilTex) _waterfallVeilTex.offset.y += dt * 1.35;
    // 위→아래 포물선 궤적을 따라 빠르게 낙하하는 물방울 비드
    for (let i = 0; i < waterfallFallingDrops.length; i++) {
      const d = waterfallFallingDrops[i];
      d.u = (d.u + dt * d.spd) % 1.0;
      const x = d.xTop - d.fwdArc * Math.pow(d.u, 1.45) - 0.32;
      const y = d.yTop - (d.yTop - d.yBot) * Math.pow(d.u, 1.32);
      d.mesh.position.set(x, y, d.z);
    }
    // 보글거리는 3D 입체 물보라 거품 펄스
    for (let i = 0; i < waterfallFoamPuffs.length; i++) {
      const fp = waterfallFoamPuffs[i];
      const bob = Math.sin(now * 0.0065 + fp.phase);
      const pulse = 0.88 + 0.18 * Math.sin(now * 0.008 + fp.phase * 1.3);
      fp.mesh.position.y = fp.baseY + bob * 0.06;
      fp.mesh.scale.set(fp.baseScale.x * pulse, fp.baseScale.y * (1.0 + bob * 0.15), fp.baseScale.z * pulse);
    }
    // 폭포 물안개 상승
    for (let i = 0; i < waterfallMist.length; i++) {
      const m = waterfallMist[i];
      const cyc = ((now * 0.00055 * m.spd + m.phase) % 1.0);
      m.mesh.position.set(m.baseX - cyc * 1.4, OASIS_POOL.waterY + 0.12 + cyc * 1.85, m.baseZ + Math.sin(now * 0.001 + m.phase) * 0.35);
      m.mesh.scale.setScalar(0.6 + cyc * 0.95);
    }
    // 물방울 물리 업데이트
    for (let i = waterDroplets.length - 1; i >= 0; i--) {
      const d = waterDroplets[i];
      d.life -= dt;
      d.vy -= 9.2 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.y += dt * 5;
      if (d.life <= 0 || d.mesh.position.y < OASIS_POOL.waterY - 0.08) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        if (d.mesh.material) d.mesh.material.dispose();
        waterDroplets.splice(i, 1);
      }
    }
    // 확산 동심원 파문 링 업데이트
    for (let i = waterRipples.length - 1; i >= 0; i--) {
      const r = waterRipples[i];
      r.age += dt;
      if (r.age < 0) { r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      const t = r.age / r.maxAge;
      if (t >= 1) {
        if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        waterRipples.splice(i, 1);
      } else {
        const sc = 0.7 + t * r.maxScale;
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = 0.72 * (1 - t);
      }
    }
    // 플레이어 연못 입수 · 물속 이동 물 튀김 감지!
    if (typeof playerPos === 'undefined' || !playerPos) return;
    const od = Math.hypot((playerPos.x - OASIS_POOL.x) / (OASIS_POOL.rx * 0.94), (playerPos.z - OASIS_POOL.z) / (OASIS_POOL.rz * 0.94));
    const inNow = od < 1.0 && playerPos.y <= OASIS_POOL.waterY + 0.55;
    if (inNow) {
      const moveDist = Math.hypot(playerPos.x - oasisWadeState.lastX, playerPos.z - oasisWadeState.lastZ);
      if (!oasisWadeState.inWater) {
        oasisWadeState.inWater = true;
        oasisWadeState.stepTimer = 0.14;
        oasisWadeState.idleRippleTimer = 0.7;
        spawnWaterSplash(playerPos.x, playerPos.z, 1.15);
        playDavidHiddenSfx('water_splash');
      } else if (moveDist > 0.04) {
        oasisWadeState.stepTimer -= dt;
        if (oasisWadeState.stepTimer <= 0) {
          oasisWadeState.stepTimer = 0.18;
          spawnWaterSplash(playerPos.x, playerPos.z, 0.65);
          playDavidHiddenSfx('water_step');
        }
      } else {
        oasisWadeState.idleRippleTimer -= dt;
        if (oasisWadeState.idleRippleTimer <= 0) {
          oasisWadeState.idleRippleTimer = 0.90;
          spawnWaterSplash(playerPos.x, playerPos.z, 0.25);
        }
      }
    } else {
      oasisWadeState.inWater = false;
    }
    oasisWadeState.lastX = playerPos.x;
    oasisWadeState.lastZ = playerPos.z;
  }

  function updateAmbientEffects(dt, now) {
    // 동굴 ↔ 광야 실시간 조명 전환 & 채광창/천장 반투명 안전 보정 (바깥 하늘은 항상 밝은 낮!)
    const isIntroBg = Boolean(hs && hs.phase === 'intro_bg');
    const refZ = isIntroBg
      ? 24.0
      : ((typeof camera !== 'undefined' && hs && hs.phase === 'observe_cutscene')
        ? camera.position.z + 6.0
        : ((typeof camera !== 'undefined' && window.davidHiddenCutsceneActive)
            ? Math.max((typeof playerPos !== 'undefined' ? playerPos.z : -30), camera.position.z - 8)
            : (typeof playerPos !== 'undefined' ? playerPos.z : -30)));
    const outdoorT = isIntroBg ? 1.0 : smoothstep(-4.0, 10.5, refZ);
    const shaftFade = isIntroBg ? 0.0 : (1 - smoothstep(-1.0, 8.5, refZ));
    outdoorClouds.forEach(cl => {
      cl.mesh.position.x = cl.baseX + Math.sin(now * 0.00018 * cl.spd + cl.phase) * 8.5;
    });
    if (outdoorSunGroup && typeof camera !== 'undefined' && camera) {
      outdoorSunGroup.lookAt(camera.position);
    }
    updateOasisWaterInteraction(dt, now);
    lightShaftMeshes.forEach((ls, i) => {
      const shimmer = 0.90 + 0.10 * Math.sin(now * 0.0014 + i * 1.7);
      const vis = shaftFade > 0.01;
      if (ls.mesh) ls.mesh.visible = vis;
      if (ls.outerMat) ls.outerMat.opacity = ls.baseOuterOp * shimmer * shaftFade;
      if (ls.innerMat) ls.innerMat.opacity = ls.baseInnerOp * shimmer * shaftFade;
      if (ls.bladeMat) ls.bladeMat.opacity = ls.baseBladeOp * shimmer * shaftFade;
      if (ls.capMat) ls.capMat.opacity = ls.baseCapOp * shimmer * shaftFade;
      if (ls.poolMat) ls.poolMat.opacity = ls.basePoolOp * shimmer * shaftFade;
      if (ls.bounceLight) ls.bounceLight.intensity = ls.baseLightInt * shimmer * shaftFade;
    });
    // 부유 햇살 먼지 애니메이션 (단일 Points)
    if (skylightDustPoints && skylightDustMeta.length > 0) {
      const dustVis = shaftFade > 0.02;
      skylightDustPoints.visible = dustVis;
      if (dustVis) {
        skylightDustPoints.material.opacity = 0.72 * shaftFade;
        const posAttr = skylightDustPoints.geometry.attributes.position;
        const arr = posAttr.array;
        for (let i = 0; i < skylightDustMeta.length; i++) {
          const m = skylightDustMeta[i];
          m.yOff -= m.speedY * dt;
          if (m.yOff < m.hMin) m.yOff = m.hMax;
          arr[i * 3] = m.baseX + Math.sin(now * 0.0008 + m.phase) * m.swayAmp;
          arr[i * 3 + 1] = m.yOff;
          arr[i * 3 + 2] = m.baseZ + Math.cos(now * 0.0007 + m.phase * 1.3) * m.swayAmp;
        }
        posAttr.needsUpdate = true;
      }
    }
    // 그림자 안전지대 & 3D 체크포인트 마커는 2단계 피신(stealth_move) 중에만 노출!
    const showShadowMarkers = Boolean(hs && hs.phase === 'stealth_move');
    const visTarget = showShadowMarkers ? 1 : 0;
    const savedCpIdx = (hs && hs.stealthCheckpointIdx !== undefined) ? hs.stealthCheckpointIdx : -1;
    const nextCpIdx = savedCpIdx + 1;
    const cueMoveNow = Boolean(hs && hs.stealthCueMode === 'move_now');
    for (let i = 0; i < shadowZones.length; i++) {
      const sz = shadowZones[i];
      sz.curVis += (visTarget - sz.curVis) * Math.min(1, dt * 8);
      if (sz.curVis < 0.01 && visTarget === 0) sz.curVis = 0;
      const v = sz.curVis > 0.01;
      const isFinalZone = sz.cpIdx < 0;
      const isSaved = !isFinalZone && sz.cpIdx <= savedCpIdx;
      const isNext = (!isFinalZone && sz.cpIdx === nextCpIdx) || (isFinalZone && nextCpIdx >= STEALTH_CHECKPOINTS.length);
      const isFuture = !isSaved && !isNext;
      const focusTarget = isNext ? 1.0 : (isSaved ? 0.24 : 0.0);
      sz.focusMix += (focusTarget - sz.focusMix) * Math.min(1, dt * 4.5);
      if (sz.focusMix < 0.01 && focusTarget === 0) sz.focusMix = 0;

      if (sz.pad) sz.pad.visible = v;
      if (sz.ring) sz.ring.visible = v;
      if (sz.padMat) sz.padMat.opacity = sz.basePadOp * sz.curVis * (isFuture ? 0.42 : 1.0);
      if (sz.ringMat) {
        let rCol = 0x60a5fa;
        let rOp = 0.18 * sz.curVis;
        if (isSaved) {
          rCol = 0x34d399;
          rOp = 0.75 * sz.baseRingOp * sz.curVis;
        } else if (isNext) {
          const isHot = isFinalZone || cueMoveNow;
          rCol = isHot ? 0xfde047 : 0x38bdf8;
          const pulse = isHot
            ? (0.90 + 0.28 * Math.sin(now * 0.010))
            : (0.88 + 0.20 * Math.sin(now * 0.0055));
          rOp = Math.min(1, sz.baseRingOp * sz.curVis * 1.18 * pulse);
        }
        sz.ringMat.color.setHex(rCol);
        sz.ringMat.opacity = rOp;
      }

      if (sz.cpMarkerGrp) {
        const markerVisible = v && sz.focusMix > 0.015;
        sz.cpMarkerGrp.visible = markerVisible;
        if (markerVisible) {
          const isHot = isNext && (cueMoveNow || isFinalZone);
          const outerCol = isSaved ? 0x34d399 : (isHot ? 0xfbbf24 : 0x38bdf8);
          const innerCol = isSaved ? 0xd1fae5 : (isHot ? 0xfef9c3 : 0xe0f2fe);
          const crystalCol = isSaved ? 0x34d399 : (isHot ? 0xfde047 : 0x7dd3fc);
          const haloCol = isHot ? 0xfef08a : 0x7dd3fc;
          const pulseCol = isHot ? 0xfde047 : 0x38bdf8;
          const sparkleCol = isSaved ? 0x6ee7b7 : (isHot ? 0xfef08a : 0xbae6fd);

          const hPulse = isNext
            ? (1.0 + (isHot ? 0.09 : 0.05) * Math.sin(now * (isHot ? 0.008 : 0.0045) + sz.pulsePhase * 6.28))
            : 1.0;
          const outerOp = isSaved ? 0.14 : (isHot ? 0.58 : 0.46);
          const innerOp = isSaved ? 0.18 : (isHot ? 0.74 : 0.60);
          const visAlpha = sz.curVis * Math.min(1, sz.focusMix * 1.45);

          if (sz.cpOuterPillar && sz.cpOuterPillarMat) {
            sz.cpOuterPillarMat.color.setHex(outerCol);
            sz.cpOuterPillarMat.opacity = outerOp * visAlpha;
            sz.cpOuterPillar.scale.set(isHot ? 1.10 : 1.0, Math.max(0.05, sz.focusMix * hPulse), isHot ? 1.10 : 1.0);
            sz.cpOuterPillar.rotation.y += dt * (isHot ? 0.95 : 0.45);
          }
          if (sz.cpInnerPillar && sz.cpInnerPillarMat) {
            sz.cpInnerPillarMat.color.setHex(innerCol);
            sz.cpInnerPillarMat.opacity = innerOp * visAlpha;
            sz.cpInnerPillar.scale.set(isHot ? 1.12 : 1.0, Math.max(0.05, sz.focusMix * hPulse), isHot ? 1.12 : 1.0);
            sz.cpInnerPillar.rotation.y -= dt * (isHot ? 1.25 : 0.65);
          }
          if (sz.cpCrystal && sz.cpCrystalMat) {
            const bob = Math.sin(now * 0.0045 + sz.pulsePhase * 6.28) * (isNext ? 0.28 : 0.08);
            const curY = sz.crystalBaseY * Math.max(0.35, Math.min(1.0, sz.focusMix * 1.15)) + bob;
            sz.cpCrystalMat.color.setHex(crystalCol);
            sz.cpCrystalMat.opacity = (isSaved ? 0.55 : 0.96) * sz.curVis;
            sz.cpCrystal.position.y = curY;
            sz.cpCrystal.rotation.y += dt * (isHot ? 3.2 : (isNext ? 2.4 : 1.0));
            const cScale = isSaved ? 0.62 : (isHot ? 1.22 : 1.0);
            sz.cpCrystal.scale.set(0.9 * cScale, 1.45 * cScale, 0.9 * cScale);

            if (sz.cpHaloRing && sz.cpHaloMat) {
              const showHalo = isNext && sz.focusMix > 0.35;
              sz.cpHaloRing.visible = showHalo;
              if (showHalo) {
                sz.cpHaloMat.color.setHex(haloCol);
                sz.cpHaloMat.opacity = (isHot ? 0.88 : 0.72) * sz.curVis;
                sz.cpHaloRing.position.y = curY;
                sz.cpHaloRing.rotation.z += dt * (isHot ? 2.6 : 1.6);
                sz.cpHaloRing.rotation.y += dt * 0.8;
                sz.cpHaloRing.scale.setScalar(isHot ? 1.16 : 1.0);
              }
            }
          }
          if (sz.cpPulseRing && sz.cpPulseMat) {
            const showPulse = isNext && sz.focusMix > 0.35;
            sz.cpPulseRing.visible = showPulse;
            if (showPulse) {
              sz.pulsePhase = (sz.pulsePhase + dt * (isHot ? 0.95 : 0.62)) % 1.0;
              const pScale = 0.55 + sz.pulsePhase * 0.85;
              sz.cpPulseRing.scale.setScalar(pScale);
              sz.cpPulseMat.color.setHex(pulseCol);
              sz.cpPulseMat.opacity = Math.sin(sz.pulsePhase * Math.PI) * (isHot ? 0.82 : 0.62) * sz.curVis;
            }
          }
          if (sz.cpSparkles && sz.cpSparkleMat && sz.cpSparkleMeta) {
            const showSparkles = isNext || isSaved;
            sz.cpSparkles.visible = showSparkles;
            if (showSparkles) {
              sz.cpSparkleMat.color.setHex(sparkleCol);
              sz.cpSparkleMat.opacity = (isSaved ? 0.32 : (isHot ? 0.98 : 0.86)) * sz.curVis;
              sz.cpSparkleMat.size = isSaved ? 0.34 : (isHot ? 0.62 : (isFinalZone ? 0.58 : 0.50));
              const speedMult = isNext ? (isHot ? 1.50 : 1.0) : 0.42;
              const maxH = (isSaved ? 2.2 : sz.pillarBaseH * 0.90) * Math.max(0.30, sz.focusMix);
              const posAttr = sz.cpSparkles.geometry.attributes.position;
              const arr = posAttr.array;
              const meta = sz.cpSparkleMeta;
              for (let k = 0; k < meta.length; k++) {
                const m = meta[k];
                m.yFrac += m.speedY * speedMult * dt;
                if (m.yFrac >= 1.0) m.yFrac -= 1.0;
                m.ang += m.rotSpeed * speedMult * dt;
                const swirlR = m.rad * (1.0 - m.yFrac * 0.25);
                arr[k * 3] = Math.cos(m.ang) * swirlR;
                arr[k * 3 + 1] = 0.25 + m.yFrac * maxH;
                arr[k * 3 + 2] = Math.sin(m.ang) * swirlR;
              }
              posAttr.needsUpdate = true;
            }
          }
        }
      }
    }
    // 전망 바위 노란 링은 6단계 탈출(escape_cave) 중에만 노출!
    if (worldLabels.proclaimRing) {
      worldLabels.proclaimRing.visible = Boolean(hs && hs.phase === 'escape_cave');
    }
    palmTrees.forEach(p => {
      p.crown.rotation.z = Math.sin(now * 0.0018 + p.phase) * 0.04;
    });
    armyBanners.forEach(bn => {
      bn.pivot.rotation.y = Math.sin(now * 0.0024 + bn.phase) * 0.14;
      bn.pivot.rotation.z = Math.sin(now * 0.0031 + bn.phase * 1.4) * 0.06;
    });
    // 동굴 물방울 효과음 (간헐적)
    if (hs && typeof playerPos !== 'undefined' && playerPos.z < 2) {
      hs.dripTimer -= dt;
      if (hs.dripTimer <= 0) {
        hs.dripTimer = 3.8 + Math.random() * 4.5;
        playDavidHiddenSfx('drip');
      }
    }
    // 천장 불투명도 보정 (동굴 안 시야에서는 1.0 단단하게 유지해 진짜 동굴 천장+구멍 노출!)
    if (typeof playerPos !== 'undefined') {
      const camInsideHigh = (typeof camera !== 'undefined' && camera && camera.position.y >= 9.8 && playerPos.z < 6.0);
      const targetOp = camInsideHigh ? 0.18 : 1.0;
      for (let i = 0; i < caveCeilingMats.length; i++) {
        const m = caveCeilingMats[i];
        m.opacity += (targetOp - m.opacity) * Math.min(1, dt * 6);
        m.depthWrite = m.opacity > 0.82;
      }
    }
    // 버스트 파티클
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const b = sparkles[i];
      b.life -= dt;
      b.vy -= 4.8 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.rotation.y += dt * 4;
      if (b.life <= 0) {
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        sparkles.splice(i, 1);
      }
    }
    // 비콘 회전
    if (hs && hs.beaconTimer > 0 && beaconGrp) {
      hs.beaconTimer -= dt;
      beaconGrp.rotation.y += dt * 1.4;
      if (hs.beaconTimer <= 0) beaconGrp.visible = false;
    }
    applyCaveOutdoorLighting(outdoorT);
    syncDavidHiddenMp3BgmThrottled(now);
  }

  function updateCompanionsBehavior(dt, now) {
    if (!hs || !companions.length) return;
    const dialogOpen = Boolean(typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
    const phase = hs.phase;

    for (let i = 0; i < companions.length; i++) {
      const c = companions[i];
      if (!c || !c.mesh) continue;

      if (phase === 'intro_bg' || phase === 'observe_soldiers' || phase === 'observe_cutscene') {
        c.yaw = lerpAngleLocal(c.yaw, 0, dt * 4);
        c.mesh.rotation.y = c.yaw;
        c.crouchBlend = 0;
        if (c.mesh.userData) resetDavidPose(c.mesh.userData, true);
      } else if (phase === 'stealth_move') {
        if (c.state === 'idle_front' && !dialogOpen) {
          c.state = 'running_to_hide';
        }
        if (c.state === 'running_to_hide' && !dialogOpen) {
          const tgt = c.hideWp[c.wpIdx];
          const dx = tgt[0] - c.x, dz = tgt[1] - c.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.35) {
            const step = Math.min(dist, c.speed * dt);
            c.x += (dx / dist) * step;
            c.z += (dz / dist) * step;
            c.yaw = lerpAngleLocal(c.yaw, Math.atan2(dx, dz), dt * 9);
            c.mesh.position.set(c.x, getDavidHiddenGroundHeight(c.x, c.z), c.z);
            c.mesh.rotation.y = c.yaw;
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(c.mesh, { isMoving: true, speed: c.speed }, dt);
            }
          } else if (c.wpIdx + 1 < c.hideWp.length) {
            c.wpIdx++;
          } else {
            c.state = 'hidden_crouch';
            c.x = c.hideX; c.z = c.hideZ;
            c.mesh.position.set(c.x, getDavidHiddenGroundHeight(c.x, c.z), c.z);
          }
        } else if (c.state === 'hidden_crouch') {
          c.yaw = lerpAngleLocal(c.yaw, c.hideYaw, dt * 6);
          c.mesh.rotation.y = c.yaw;
          c.crouchBlend = THREE.MathUtils.lerp(c.crouchBlend || 0, 1.0, Math.min(1, dt * 7));
          if (c.mesh.userData) {
            applyNaturalDavidCrouch(c.mesh.userData, c.crouchBlend, { absolute: true, deepHuddle: true, lookAround: true, now: now + i * 700 });
          }
        }
      } else if (phase === 'scouts_exiting' || phase === 'freeze_saul_enter' || phase === 'approach_saul' || phase === 'cut_robe' || phase === 'moral_choice') {
        if (c.state !== 'hidden_crouch') {
          c.state = 'hidden_crouch';
          c.x = c.hideX; c.z = c.hideZ;
          c.mesh.position.set(c.x, getDavidHiddenGroundHeight(c.x, c.z), c.z);
        }
        c.yaw = lerpAngleLocal(c.yaw, c.hideYaw, dt * 6);
        c.mesh.rotation.y = c.yaw;
        c.crouchBlend = THREE.MathUtils.lerp(c.crouchBlend || 0, 1.0, Math.min(1, dt * 8));
        if (c.mesh.userData) {
          applyNaturalDavidCrouch(c.mesh.userData, c.crouchBlend, { absolute: true, deepHuddle: true, lookAround: true, now: now + i * 700 });
        }
      } else {
        // escape_cave / proclaim_cutscene / free_explore: 안도하며 기립!
        c.crouchBlend = THREE.MathUtils.lerp(c.crouchBlend || 0, 0, Math.min(1, dt * 5));
        if (c.mesh.userData) {
          if (c.crouchBlend > 0.02) applyNaturalDavidCrouch(c.mesh.userData, c.crouchBlend, { absolute: true, now });
          else resetDavidPose(c.mesh.userData, true);
        }
      }
    }
  }

  function updateDavidHiddenCutsceneFrame(dt, now) {
    if (!hs) return false;
    updateAmbientEffects(dt, now);
    updateCompanionsBehavior(dt, now);
    if (!window.davidHiddenCutsceneActive) return false;

    if (hs.phase === 'intro_bg') {
      hs.introTimer = (hs.introTimer || 0) + dt;
      const it = hs.introTimer;
      if (typeof camera !== 'undefined' && camera) {
        if ((hs.introStep || 1) === 1) {
          // 배경 ①: 거대한 엔게디 돌 산 · 동굴 입구 · 협곡 · 오아시스 전경 패닝
          camera.position.set(
            -9.5 + Math.sin(it * 0.36) * 7.5,
            14.8 + Math.sin(it * 0.25) * 1.2,
            37.0 - Math.sin(it * 0.28) * 3.5
          );
          camera.lookAt(0, 7.6, -12.0);
        } else {
          // 위기 ②: 사울의 군대와 새로 열린 S자 암벽 골목(먼 진입로) 조망
          camera.position.set(
            7.8 - Math.sin(it * 0.34) * 3.5,
            9.6 + Math.sin(it * 0.28) * 0.8,
            16.5 + Math.sin(it * 0.22) * 2.5
          );
          camera.lookAt(0, 2.8, 52.0);
        }
      }
      return true;
    }

    if (hs.phase === 'observe_cutscene') {
      hs.cutsceneTimer += dt;
      const t = Math.min(1, hs.cutsceneTimer / 4.4);
      // 현재 3인칭 시야에서 끊김 없이 이어져 동굴 입구 밖 다가오는 병사들을 연속으로 조망!
      const sweepX = Math.sin(t * Math.PI) * 1.8;
      const sweepY = 3.2 + smoothstep(0.15, 0.65, t) * 2.2;
      const sweepZ = -1.5 + smoothstep(0.0, 0.58, t) * 11.0;
      const blend = smoothstep(0.0, 0.28, t);
      if (typeof camera !== 'undefined' && camera) {
        if (hs.obsCamStart && hs.obsLookStart) {
          camera.position.set(
            THREE.MathUtils.lerp(hs.obsCamStart.x, sweepX, blend),
            THREE.MathUtils.lerp(hs.obsCamStart.y, sweepY, blend),
            THREE.MathUtils.lerp(hs.obsCamStart.z, sweepZ, blend)
          );
          camera.lookAt(
            THREE.MathUtils.lerp(hs.obsLookStart.x, 0, blend),
            THREE.MathUtils.lerp(hs.obsLookStart.y, 1.4, blend),
            THREE.MathUtils.lerp(hs.obsLookStart.z, 22.0, blend)
          );
        } else {
          camera.position.set(sweepX, sweepY, sweepZ);
          camera.lookAt(0, 1.4, 22.0);
        }
      }
      patrolScouts.forEach((s, i) => {
        const moveT = smoothstep(0.05 + i * 0.08, 0.95, t);
        s.x = s.outsideX + (s.observeEndX - s.outsideX) * moveT;
        s.z = s.outsideZ + (s.observeEndZ - s.outsideZ) * moveT;
        s.yaw = Math.PI;
        s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
        s.mesh.rotation.y = s.yaw;
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(s.mesh, { isMoving: true, speed: 2.6 }, dt);
        }
      });
      if (t >= 1.0) {
        const diff = getDifficultyConfig();
        hs.phase = 'stealth_move';
        hs.crouching = false; // 선행 시차 동안 빠르게 안쪽 엄폐물로 이동 가능하도록 기립 시작
        hs.headStartTotal = diff.headStartSec;
        hs.headStartRemaining = diff.headStartSec;
        hs.scoutsEnteredNotified = false;
        hs.spotAlert = 0;
        window.davidHiddenCutsceneActive = false;
        // 카메라를 동굴 깊은 안쪽(-Z)으로 돌려 피신 동선을 한눈에 보여줌
        if (typeof playerFacing !== 'undefined') playerFacing = Math.PI;
        if (typeof cameraYaw !== 'undefined') cameraYaw = 0;
        if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = 0;
        if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
        if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        spawnSparkleBurst(ENTRY_SHADOW_POS.x, getDavidHiddenGroundHeight(ENTRY_SHADOW_POS.x, ENTRY_SHADOW_POS.z) + 3.2, ENTRY_SHADOW_POS.z, '#38bdf8', 18);
        patrolScouts.forEach((s) => {
          s.state = 'entering';
          s.active = true;
          s.enterDelay = diff.headStartSec + s.enterOffset;
          s.x = s.observeEndX;
          s.z = s.observeEndZ;
          s.yaw = Math.PI;
          s.wpIdx = 0;
          s.mesh.visible = true;
          s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
          s.mesh.rotation.y = s.yaw;
          if (s.visionCone) {
            setTerrainVisionConeAlert(s.visionCone, false);
            s.visionCone.fillMesh.visible = false;
            s.visionCone.borderMesh.visible = false;
          }
        });
        openDavidHiddenDialog({
          speaker: '🧔 다윗',
          profileKey: 'david',
          category: 'story',
          badgeLabel: '2단계 · 안쪽으로 피신',
          badgeCls: 'bg-indigo-200 text-indigo-950',
          text: '"사울의 병사들이 다가오고 있어! [숙이기]로 몸을 낮춘 채 빛기둥 거점 1→2→3을 차례대로 지나 깊은 바위 뒤로 숨자! 서 있으면 멀리서도 들켜!"',
          btnText: '안쪽으로 숨기 🌑',
          hideCancel: true,
          onConfirm: () => {
            updateDavidHiddenHudUI();
            if (typeof showToast === 'function') showToast('🙇 [숙이기]로 몸을 낮추고 거점 1/3부터 차례대로 이동하세요!');
          }
        });
      }
      return true;
    }

    if (hs.phase === 'scouts_exiting') {
      hs.cutsceneTimer += dt;
      if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
        applyNaturalDavidCrouch(playerGroup.userData, 0.85, { absolute: true, now });
      }
      // 큰 바위 뒤 깊은 은신처에서 동굴 입구(+Z) 쪽을 바라보며 다윗·부하들이 숨은 채 병사 퇴장을 감상!
      if (typeof camera !== 'undefined' && camera) {
        camera.position.set(1.8, 3.6, -45.6);
        camera.lookAt(0, 1.5, -10.0);
      }
      let allOut = true;
      patrolScouts.forEach(s => {
        if (s.state === 'exited') return;
        const tx = s.outsideX * 0.35;
        const tz = 15.5;
        const dx = tx - s.x, dz = tz - s.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6 && hs.cutsceneTimer < 4.2) {
          allOut = false;
          const sp = Math.min(d, 7.5 * dt);
          s.x += (dx / d) * sp; s.z += (dz / d) * sp;
          s.yaw = lerpAngleLocal(s.yaw, Math.atan2(dx, dz), dt * 8);
          s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
          s.mesh.rotation.y = s.yaw;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(s.mesh, { isMoving: true, speed: 5.5 }, dt);
          }
        } else {
          s.state = 'exited';
          s.mesh.visible = false;
        }
      });
      if (allOut || hs.cutsceneTimer >= 4.2) {
        patrolScouts.forEach(s => {
          s.state = 'exited';
          s.active = false;
          s.mesh.visible = false;
          if (s.visionCone) { s.visionCone.fillMesh.visible = false; s.visionCone.borderMesh.visible = false; }
        });
        hs.phase = 'freeze_saul_enter';
        hs.crouching = true;
        hs.freezeElapsed = 0;
        hs.freezeProgress = 0;
        hs.freezeAlert = 0;
        hs.freezeGrace = 0.9;
        hs.heartbeatTimer = 0;
        window.davidHiddenCutsceneActive = false;
        if (saulObj) {
          saulObj.x = 0.2; saulObj.z = 4.5; saulObj.yaw = Math.PI;
          saulObj.mesh.visible = true;
          applySaulSeatedPose(saulObj, 0);
          saulObj.mesh.rotation.y = saulObj.yaw;
        }
        if (typeof cameraYaw !== 'undefined') cameraYaw = Math.PI;
        if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = Math.PI;
        if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
        if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        if (typeof showToast === 'function') showToast('🤫 병사들이 밖으로 나갔어요… 사울 왕이 들어와 바위에 앉을 때까지 멈추세요!');
        updateDavidHiddenHudUI();
        syncDavidHiddenMp3Bgm();
      }
      return true;
    }

    if (hs.phase === 'cut_robe' && cutRobeState && cutRobeState.active) {
      // 클로즈업 카메라: 모바일 가로(우측 도크)는 사울·다윗을 왼쪽 열린 공간에, 세로/PC(하단 도크)는 상단 열린 공간에 배치!
      if (saulObj && typeof camera !== 'undefined' && camera) {
        applySaulSeatedPose(saulObj, 1.0);
        const isCutLand = (typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight <= 560);
        if (isCutLand) {
          camera.position.set(saulObj.x + 2.85, saulObj.mesh.position.y + 1.62, saulObj.z - 3.15);
          camera.lookAt(saulObj.x - 0.65, saulObj.mesh.position.y + 0.86, saulObj.z - 1.25);
        } else {
          camera.position.set(saulObj.x + 3.05, saulObj.mesh.position.y + 1.72, saulObj.z - 3.35);
          camera.lookAt(saulObj.x + 0.02, saulObj.mesh.position.y + 0.34, saulObj.z - 0.62);
        }
      }
      if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
        applyNaturalDavidCrouch(playerGroup.userData, 0.72, {
          absolute: true,
          cutting: Boolean(cutRobeState.holding || cutRobeState.swiping),
          now
        });
      }
      // ★ 실패 연출 (사울이 깜짝 돌아보며 1.25초 후 0%부터 미션 재시작!)
      if (cutRobeState.failed) {
        cutRobeState.failTimer -= dt;
        if (saulObj) {
          saulObj.mesh.rotation.y = lerpAngleLocal(saulObj.mesh.rotation.y, SAUL_REST_YAW + 0.92, dt * 8);
        }
        if (cutRobeState.failTimer <= 0) {
          resetCutRobeAttempt();
        }
        return true;
      }

      // ★ 2단계 경고: 예고(stirWarnTimer) → 본격 움직임(stirTimer)
      if (cutRobeState.stirWarnTimer > 0) {
        cutRobeState.stirWarnTimer = Math.max(0, cutRobeState.stirWarnTimer - dt);
        cutRobeState.swipeTarget = cutRobeState.progress;
        if (saulObj) saulObj.mesh.rotation.y = SAUL_REST_YAW + Math.sin(now * 0.024) * 0.06;
        if (cutRobeState.stirWarnTimer <= 0) {
          cutRobeState.stirTimer = 1.85;
          cutRobeState.stirHoldPenalty = 0;
          cutRobeState.freshInputDuringStir = false;
          cutRobeState.activeSwipeDuringStir = false;
          cutRobeState.swiping = false;
          cutRobeState.swipeTarget = cutRobeState.progress;
          playDavidHiddenSfx('heartbeat');
        }
      } else if (cutRobeState.stirTimer > 0) {
        cutRobeState.stirTimer = Math.max(0, cutRobeState.stirTimer - dt);
        cutRobeState.swipeTarget = cutRobeState.progress;
        if (saulObj) saulObj.mesh.rotation.y = SAUL_REST_YAW + Math.sin(now * 0.014) * 0.34;
        if (cutRobeState.freshInputDuringStir) {
          failCutRobeMinigame();
          return true;
        }
        if (cutRobeState.holding || cutRobeState.activeSwipeDuringStir) {
          cutRobeState.stirHoldPenalty += dt;
          if (cutRobeState.stirHoldPenalty >= cutRobeState.stirGrace) {
            failCutRobeMinigame();
            return true;
          }
        } else {
          cutRobeState.stirHoldPenalty = 0;
        }
        if (cutRobeState.stirTimer <= 0) {
          cutRobeState.swiping = false;
          cutRobeState.activeSwipeDuringStir = false;
          cutRobeState.swipeTarget = cutRobeState.progress;
        }
      } else {
        if (saulObj) saulObj.mesh.rotation.y = lerpAngleLocal(saulObj.mesh.rotation.y, SAUL_REST_YAW, dt * 6);
        if (cutRobeState.holding) {
          cutRobeState.progress = Math.min(1, cutRobeState.progress + cutRobeState.fillSpeed * dt);
          cutRobeState.swipeTarget = cutRobeState.progress;
        } else if (cutRobeState.swiping && cutRobeState.swipeTarget > cutRobeState.progress) {
          const maxStep = Math.max(cutRobeState.fillSpeed * 2.4, 0.72) * dt;
          cutRobeState.progress = Math.min(cutRobeState.swipeTarget, cutRobeState.progress + maxStep);
        }
        if (cutRobeState.triggeredIdx < cutRobeState.pausePoints.length &&
            cutRobeState.progress >= cutRobeState.pausePoints[cutRobeState.triggeredIdx]) {
          cutRobeState.triggeredIdx++;
          cutRobeState.stirWarnTimer = cutRobeState.stirWarnSec || 0.55;
          cutRobeState.activeSwipeDuringStir = false;
          cutRobeState.freshInputDuringStir = false;
          cutRobeState.swiping = false;
          cutRobeState.swipeTarget = cutRobeState.progress;
          playDavidHiddenSfx('heartbeat');
        }
      }
      updateCutRobeVisuals();
      if (cutRobeState.progress >= 1 && !cutRobeState.done) {
        cutRobeState.done = true;
        cutRobeState.holding = false;
        cutRobeState.swiping = false;
        playDavidHiddenSfx('cloth_snip');
        if (saulObj) {
          if (saulObj.robeHemPiece) saulObj.robeHemPiece.visible = false;
          if (saulObj.cutNotch) saulObj.cutNotch.visible = true;
          spawnSparkleBurst(saulObj.x + 0.2, saulObj.mesh.position.y + 0.55, saulObj.z - 0.35, '#e9d5ff', 14);
        }
        setHeroPropsVisibility(true, true);
        scheduleHiddenTimer(() => {
          closeCutRobeOverlay();
          openMoralChoicePhase();
        }, 650);
      }
      return true;
    }

    if (hs.phase === 'moral_choice') {
      hs.choiceTimer = (hs.choiceTimer || 0) + dt;
      // 극적인 투샷 카메라 (바위에 앉아 등 돌린 사울 + 단검/옷자락 쥔 다윗)
      if (saulObj && typeof camera !== 'undefined' && camera) {
        if (hs.choiceSubStep === 'saul_leaving') {
          // 먼저 자리에서 일어나 창을 챙긴 뒤(0~0.9초), 동굴 밖(+Z)으로 무사히 걸어 나감
          if (hs.choiceTimer < 0.9) {
            const standT = Math.max(0, 1.0 - hs.choiceTimer / 0.9);
            applySaulSeatedPose(saulObj, standT);
            if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
              applyNaturalDavidCrouch(playerGroup.userData, 0.72 * standT, { absolute: true, now });
            }
            camera.position.set(saulObj.x + 3.6, 2.25, saulObj.z - 3.6);
            camera.lookAt(saulObj.x, 1.25, saulObj.z);
          } else {
            if ((saulObj.sitBlend || 0) > 0) applySaulSeatedPose(saulObj, 0);
            if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
              resetDavidPose(playerGroup.userData, true);
            }
            saulObj.z += 3.8 * dt;
            saulObj.yaw = 0;
            saulObj.mesh.position.set(saulObj.x, getDavidHiddenGroundHeight(saulObj.x, saulObj.z), saulObj.z);
            saulObj.mesh.rotation.y = saulObj.yaw;
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(saulObj.mesh, { isMoving: true, speed: 3.8 }, dt);
            }
            if (saulObj.mesh.userData && saulObj.mesh.userData.cloakPivot) {
              saulObj.mesh.userData.cloakPivot.rotation.x = 0.08 + Math.abs(Math.sin(now * 0.008)) * 0.12;
            }
            if (saulObj.mesh.userData && saulObj.mesh.userData.cloakLowerPivot) {
              saulObj.mesh.userData.cloakLowerPivot.rotation.x = Math.sin(now * 0.008 - 0.8) * 0.09;
            }
            camera.position.set(3.8, 3.2, saulObj.z - 7.5);
            camera.lookAt(saulObj.x, 1.5, saulObj.z);
          }
          if (saulObj.z >= 9.0) {
            // 6단계: 동굴 탈출 & 결백 선포 시작!
            hs.phase = 'escape_cave';
            hs.crouching = false;
            hs.crouchBlend = 0;
            window.davidHiddenCutsceneActive = false;
            // 사울과 군대를 협곡 저편에 배치 (떠나는 방향 yaw=0 일관 정렬)
            saulObj.x = 0; saulObj.z = CANYON_SAUL_Z; saulObj.yaw = 0;
            applySaulSeatedPose(saulObj, 0);
            saulObj.mesh.rotation.y = 0;
            canyonSoldiers.forEach(s => {
              s.yaw = 0;
              s.mesh.rotation.y = 0;
            });
            if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
              resetDavidPose(playerGroup.userData, true);
            }
            if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
            if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
            updateDavidHiddenHudUI();
            syncDavidHiddenMp3Bgm();
            if (typeof showToast === 'function') showToast('☀️ 사울 왕이 동굴 밖으로 떠났어요! 빛이 비치는 전망 바위로 올라가 결백을 알리세요!');
          }
        } else {
          applySaulSeatedPose(saulObj, 1.0);
          camera.position.set(saulObj.x + 3.6, 2.25, saulObj.z - 3.6);
          camera.lookAt(saulObj.x - 0.1, 1.15, saulObj.z - 0.8);
          if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
            const raiseAmt = (hs.choiceSubStep === 'raising_dagger')
              ? Math.sin(Math.min(1, hs.choiceTimer / 1.8) * Math.PI)
              : 0;
            applyNaturalDavidCrouch(playerGroup.userData, 0.72, { absolute: true, raiseDagger: raiseAmt, now });
          }
        }
      }
      return true;
    }

    if (hs.phase === 'proclaim_cutscene') {
      hs.cutsceneTimer += dt;
      if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
        if (hs.proclaimStep === 1) {
          resetDavidPose(playerGroup.userData, true);
        } else if (hs.proclaimStep === 2) {
          applyNaturalDavidCrouch(playerGroup.userData, 0, { absolute: true, bowAmount: Math.min(1, hs.cutsceneTimer * 1.8) });
        } else if (hs.proclaimStep === 3 || hs.proclaimStep === 4 || hs.proclaimStep === 5) {
          applyNaturalDavidCrouch(playerGroup.userData, 0, { absolute: true, raiseCloth: 1.0 });
        }
      }
      if (saulObj) {
        saulObj.mesh.rotation.y = lerpAngleLocal(saulObj.mesh.rotation.y, saulObj.yaw, dt * 4);
      }
      canyonSoldiers.forEach(s => {
        s.mesh.rotation.y = lerpAngleLocal(s.mesh.rotation.y, s.yaw, dt * 4);
      });
      if (typeof camera !== 'undefined' && camera) {
        if (hs.proclaimStep === 1 || hs.proclaimStep === 2) {
          camera.position.set(5.5, 4.8, 10.5);
          camera.lookAt(0, 1.8, 28.0);
        } else if (hs.proclaimStep === 3) {
          camera.position.set(3.2, 4.4, 18.8);
          camera.lookAt(0, 3.8, PROCLAIM_SPOT.z);
        } else if (hs.proclaimStep === 4 || hs.proclaimStep === 5) {
          camera.position.set(4.0, 2.2, CANYON_SAUL_Z - 5.2);
          camera.lookAt(0, 1.6, CANYON_SAUL_Z);
        }
      }
      return true;
    }

    return false;
  }

  function updateDavidHiddenStageFrame(dt, now) {
    if (!hs || typeof playerPos === 'undefined' || !playerPos) return;
    updateAmbientEffects(dt, now);
    updateCompanionsBehavior(dt, now);
    if (window.davidHiddenCutsceneActive) return;

    const dialogOpen = Boolean(typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
    let shownPrompt = false;

    // 주요 라벨 위치 갱신
    if (typeof updateWorldLabelPos === 'function') {
      _tmpVec.set(OBSERVE_SPOT.x, getDavidHiddenGroundHeight(OBSERVE_SPOT.x, OBSERVE_SPOT.z), OBSERVE_SPOT.z);
      updateWorldLabelPos(worldLabels.observe, _tmpVec, hs.phase === 'observe_soldiers', 2.6, 8);

      const curSavedIdx = hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1;
      const allCpSaved = curSavedIdx >= STEALTH_CHECKPOINTS.length - 1;
      const showHideoutLbl = hs.phase === 'stealth_move';
      if (worldLabels.hideout) {
        worldLabels.hideout.style.display = showHideoutLbl ? '' : 'none';
        worldLabels.hideout.textContent = allCpSaved ? '✨ 깊은 은신처 · 최종 목표!' : '🌑 최종 깊은 은신처';
        worldLabels.hideout.className = 'world-label px-2.5 py-0.5 rounded-full text-[11px] font-jua shadow-md whitespace-nowrap ' + (
          allCpSaved
            ? ('bg-amber-950/95 text-amber-200 border-2 border-amber-300' + (showHideoutLbl ? ' animate-pulse' : ''))
            : 'bg-indigo-950/75 text-cyan-200/80 border border-cyan-300/45'
        );
      }
      _tmpVec.set(DEEP_HIDEOUT_POS.x, getDavidHiddenGroundHeight(DEEP_HIDEOUT_POS.x, DEEP_HIDEOUT_POS.z), DEEP_HIDEOUT_POS.z);
      updateWorldLabelPos(worldLabels.hideout, _tmpVec, showHideoutLbl, allCpSaved ? 5.0 : 2.8, allCpSaved ? 10 : 8);

      for (let i = 0; i < STEALTH_CHECKPOINTS.length; i++) {
        const lbl = worldLabels['cp_' + i];
        if (!lbl) continue;
        const cp = STEALTH_CHECKPOINTS[i];
        const isSaved = i <= curSavedIdx;
        const isNext = i === curSavedIdx + 1;
        const showLbl = hs.phase === 'stealth_move' && (isNext || i === curSavedIdx);
        const isMoveHot = isNext && hs.stealthCueMode === 'move_now';
        lbl.style.display = showLbl ? '' : 'none';
        lbl.textContent = isSaved
          ? `✅ 거점 ${i + 1}/3 확보`
          : `✨ ${i + 1}/3 ${cp.name} · 여기 숨기!`;
        lbl.className = 'world-label px-2.5 py-0.5 rounded-full text-[11px] font-jua shadow-md whitespace-nowrap ' + (
          isSaved
            ? 'bg-emerald-950/90 text-emerald-200 border border-emerald-300'
            : (isMoveHot
                ? ('bg-amber-950/95 text-amber-200 border-2 border-amber-300' + (showLbl ? ' animate-pulse' : ''))
                : 'bg-sky-950/95 text-cyan-100 border-2 border-cyan-300')
        );
        _tmpVec.set(cp.pos.x, getDavidHiddenGroundHeight(cp.pos.x, cp.pos.z), cp.pos.z);
        updateWorldLabelPos(lbl, _tmpVec, showLbl, isNext ? 4.6 : 2.6, isNext ? 10 : 9);
      }

      _tmpVec.set(PROCLAIM_SPOT.x, getDavidHiddenGroundHeight(PROCLAIM_SPOT.x, PROCLAIM_SPOT.z), PROCLAIM_SPOT.z);
      updateWorldLabelPos(worldLabels.proclaim, _tmpVec, hs.phase === 'escape_cave' || hs.phase === 'free_explore', 3.2, 10);

      if (saulObj && saulObj.label) {
        updateWorldLabelPos(saulObj.label, saulObj.mesh.position, hs.phase === 'approach_saul' || hs.phase === 'freeze_saul_enter', 3.2, 10);
      }
    }

    // 1단계: 관찰 — 입구 일정 구역(z >= OBSERVE_TRIGGER_Z)까지 앞으로 가면 바깥 장면 자동 연결!
    if (hs.phase === 'observe_soldiers') {
      if (!dialogOpen && playerPos.z >= OBSERVE_TRIGGER_Z) {
        startObserveSoldiersCutscene();
      }
    }

    // 2단계: 병사들이 밖→안으로 시차 진입·탐색하는 동안 다윗이 깊은 은신처로 피신!
    else if (hs.phase === 'stealth_move') {
      const diff = getDifficultyConfig();
      if (hs.spotCooldown > 0 && !dialogOpen) hs.spotCooldown -= dt;
      evaluateLightShadowState();

      // ★ 3단계 엄격 순차 체크포인트 거점 (1→2→3 순서대로 숙여서 저장, 건너뛰기/조기 진입 경고창!)
      const savedIdxNow = hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1;
      const requiredCpIdx = savedIdxNow + 1;
      let insideRequiredCpIdx = -1;
      let insideSkippedCpIdx = -1;
      for (let ci = 0; ci < STEALTH_CHECKPOINTS.length; ci++) {
        const cp = STEALTH_CHECKPOINTS[ci];
        if (Math.hypot(playerPos.x - cp.pos.x, playerPos.z - cp.pos.z) < cp.r + 0.35) {
          if (ci === requiredCpIdx) {
            insideRequiredCpIdx = ci;
            break;
          } else if (ci > requiredCpIdx) {
            insideSkippedCpIdx = ci;
            break;
          }
        }
      }
      const inDeepHideoutNow = Math.hypot(playerPos.x - DEEP_HIDEOUT_POS.x, playerPos.z - DEEP_HIDEOUT_POS.z) < 3.4 && playerPos.z < -41.4;

      // 경고 구역 밖으로 벗어나면 재경고 허용
      if (hs.wrongOrderWarnedKey) {
        if (hs.wrongOrderWarnedKey.startsWith('cp_')) {
          const wIdx = Number(hs.wrongOrderWarnedKey.slice(3));
          const wCp = STEALTH_CHECKPOINTS[wIdx];
          if (!wCp || Math.hypot(playerPos.x - wCp.pos.x, playerPos.z - wCp.pos.z) > wCp.r + 1.1) {
            hs.wrongOrderWarnedKey = '';
          }
        } else if (hs.wrongOrderWarnedKey === 'deep_hideout') {
          if (Math.hypot(playerPos.x - DEEP_HIDEOUT_POS.x, playerPos.z - DEEP_HIDEOUT_POS.z) > 4.4 || playerPos.z > -40.2) {
            hs.wrongOrderWarnedKey = '';
          }
        }
      }

      if (insideRequiredCpIdx >= 0) {
        const canSaveNow = Boolean(hs.crouching);
        if (canSaveNow) {
          hs.stealthCpHideTimer = (hs.stealthCpHideTimer || 0) + dt;
          if (hs.stealthCpHideTimer >= (diff.mode === 'kinder' ? 0.05 : 0.22)) {
            const cp = STEALTH_CHECKPOINTS[insideRequiredCpIdx];
            hs.stealthCheckpointIdx = insideRequiredCpIdx;
            hs.stealthCheckpointReached = insideRequiredCpIdx >= 1;
            hs.stealthCpHideTimer = 0;
            hs.wrongOrderWarnedKey = '';
            if (typeof playSfx === 'function') playSfx('rescue');
            spawnSparkleBurst(cp.pos.x, getDavidHiddenGroundHeight(cp.pos.x, cp.pos.z) + 1.1, cp.pos.z, '#34d399', 16);
            const nextTargetPos = (insideRequiredCpIdx + 1 < STEALTH_CHECKPOINTS.length)
              ? STEALTH_CHECKPOINTS[insideRequiredCpIdx + 1].pos
              : DEEP_HIDEOUT_POS;
            spawnSparkleBurst(nextTargetPos.x, getDavidHiddenGroundHeight(nextTargetPos.x, nextTargetPos.z) + 3.4, nextTargetPos.z, '#fde047', 18);
            if (typeof showToast === 'function') {
              showToast(`🚩 체크포인트 ${insideRequiredCpIdx + 1}/3 [${cp.name}] 저장! 병사가 지나갈 때까지 숨어 기다리세요.`);
            }
            updateDavidHiddenHudUI();
          }
        } else {
          hs.stealthCpHideTimer = 0;
        }
      } else {
        hs.stealthCpHideTimer = 0;
      }

      // ★ 선행 거점을 건너뛰고 다음 체크포인트에 들어온 경우 경고창 표시
      if (insideSkippedCpIdx >= 0 && requiredCpIdx < STEALTH_CHECKPOINTS.length) {
        const warnKey = 'cp_' + insideSkippedCpIdx;
        if (!dialogOpen && !hs.caughtResetting && hs.wrongOrderWarnedKey !== warnKey) {
          hs.wrongOrderWarnedKey = warnKey;
          const reqCp = STEALTH_CHECKPOINTS[requiredCpIdx];
          const skipCp = STEALTH_CHECKPOINTS[insideSkippedCpIdx];
          if (typeof playSfx === 'function') playSfx('wrong');
          openDavidHiddenDialog({
            speaker: '⚠️ 은신 안내',
            profileKey: 'narrator',
            category: 'story',
            badgeLabel: '⚠️ 은신 거점 순서 경고',
            badgeCls: 'bg-amber-300 text-slate-950',
            text: `잠깐! 먼저 [거점 ${requiredCpIdx + 1}/3 · ${reqCp.name}]을 지나야 [거점 ${insideSkippedCpIdx + 1}/3 · ${skipCp.name}]을 저장할 수 있어요! 빛기둥이 켜진 거점 ${requiredCpIdx + 1}/3부터 차례대로 숨어 보세요.`,
            btnText: `거점 ${requiredCpIdx + 1}/3 위치 보기 ▶`,
            hideCancel: true,
            onConfirm: () => {
              if (typeof window.locateDavidHiddenTarget === 'function') window.locateDavidHiddenTarget();
              updateDavidHiddenHudUI();
            }
          });
        }
      }

      // 실시간 Hide → Watch → Move 타이밍 가이드 (실제 횡단 경로 시야선 분석!)
      {
        const nextIdx = (hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1) + 1;
        const nextGoal = nextIdx < STEALTH_CHECKPOINTS.length ? STEALTH_CHECKPOINTS[nextIdx].pos : DEEP_HIDEOUT_POS;
        let cueMode = '';
        let cueText = '';
        if (!dialogOpen) {
          if (hs.exposedToScout) {
            cueMode = hs.exposedByStanding ? 'exposed_standing' : 'exposed';
          } else if (insideSkippedCpIdx >= 0 && nextIdx < STEALTH_CHECKPOINTS.length) {
            cueMode = 'wrong_order';
            cueText = `⚠️ 먼저 [거점 ${nextIdx + 1}/3 · ${STEALTH_CHECKPOINTS[nextIdx].name}] 빛기둥을 지나야 해요!`;
          } else if (inDeepHideoutNow && nextIdx < STEALTH_CHECKPOINTS.length) {
            cueMode = 'wrong_order';
            cueText = `⚠️ 최종 은신처 입장 전, [거점 ${nextIdx + 1}/3 · ${STEALTH_CHECKPOINTS[nextIdx].name}]부터 지나야 해요!`;
          } else if (insideRequiredCpIdx >= 0 && !hs.crouching) {
            cueMode = 'crouch_here';
          } else if (!hs.crouching) {
            cueMode = 'crouch_prompt';
          } else if (hs.hiddenInShadow) {
            const samples = [0.30, 0.55, 0.80].map(t => ({
              x: playerPos.x + (nextGoal.x - playerPos.x) * t,
              z: playerPos.z + (nextGoal.z - playerPos.z) * t
            }));
            const mid = samples[1];
            let dangerNear = false;
            for (let si = 0; si < patrolScouts.length; si++) {
              const sc = patrolScouts[si];
              if (!sc.active || sc.z >= 5.5 || sc.enterDelay > 0.3) continue;
              const toMidX = mid.x - sc.x, toMidZ = mid.z - sc.z;
              const dMid = Math.hypot(toMidX, toMidZ);
              const dotMid = (Math.sin(sc.yaw) * toMidX + Math.cos(sc.yaw) * toMidZ) / (dMid || 1);
              if (dMid < 6.8 && dotMid > 0.15) {
                dangerNear = true;
                break;
              }
              for (let pi = 0; pi < samples.length; pi++) {
                const pt = samples[pi];
                const dxS = pt.x - sc.x, dzS = pt.z - sc.z;
                const distS = Math.hypot(dxS, dzS);
                if (distS < sc.sightRange + 1.4 &&
                    Math.abs(normalizeAngleRad(Math.atan2(dxS, dzS) - sc.yaw)) < sc.sightHalfAngle + 0.25 &&
                    !isSightBlocked2D(sc.x, sc.z, pt.x, pt.z, caveSightBlockers)) {
                  dangerNear = true;
                  break;
                }
              }
              if (dangerNear) break;
            }
            cueMode = dangerNear ? 'wait_scout' : 'move_now';
          }
        }
        hs.stealthPrevCueMode = hs.stealthCueMode || '';
        hs.stealthCueMode = cueMode;
        hs.stealthCueCustomText = cueText;
        if (hs.stealthPrevCueMode === 'wait_scout' && cueMode === 'move_now') {
          if (typeof playSfx === 'function') playSfx('switch');
        }
        updateStealthCueBannerUI(cueMode, cueText);
      }

      // ★ 대화창(dialogOpen)이 열려 있는 동안에는 병사 진입 타이머·이동·시야 판정 전면 일시정지!
      if (!dialogOpen) {
        const prevHsSec = Math.ceil(hs.headStartRemaining || 0);
        if ((hs.headStartRemaining || 0) > 0) {
          hs.headStartRemaining = Math.max(0, hs.headStartRemaining - dt);
        }
        const prevAlert = hs.spotAlert || 0;
        let seenByScout = null;
        let seenByStanding = false;

        for (let i = 0; i < patrolScouts.length; i++) {
          const s = patrolScouts[i];
          if (!s.active) continue;

          if (s.state === 'entering') {
            if (s.enterDelay > 0) {
              s.enterDelay -= dt;
              continue;
            }
            const dx = s.entryTargetX - s.x, dz = s.entryTargetZ - s.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.4) {
              const step = Math.min(dist, s.speed * 1.45 * dt);
              s.x += (dx / dist) * step; s.z += (dz / dist) * step;
              s.yaw = lerpAngleLocal(s.yaw, Math.atan2(dx, dz), dt * 6);
              s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
              s.mesh.rotation.y = s.yaw;
              if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
                window.applyMiracleNpcLimbAnimation(s.mesh, { isMoving: true, speed: s.speed }, dt);
              }
            } else {
              s.state = 'patrol';
              s.wpIdx = s.wp ? Math.min(1, s.wp.length - 1) : 0;
              s.pauseTimer = 0.4;
            }
            const insideMouth = s.z < 3.2;
            if (insideMouth && !hs.scoutsEnteredNotified) {
              hs.scoutsEnteredNotified = true;
              playDavidHiddenSfx('heartbeat');
              if (typeof showToast === 'function') showToast('🚨 정찰 병사가 동굴 안으로 들어왔어요! 그림자에서 [숙이기]로 숨으세요!');
              updateDavidHiddenHudUI();
            }
            if (s.visionCone) {
              s.visionCone.fillMesh.visible = insideMouth;
              s.visionCone.borderMesh.visible = insideMouth;
              if (insideMouth) updateTerrainVisionCone(s.visionCone, s.x, s.z, s.yaw, caveSightBlockers);
            }
          } else if (s.kind === 'sentry') {
            s.yaw = s.baseYaw + Math.sin(now * 0.001 * s.sweepSpeed + s.phase) * s.sweepAmp;
            s.mesh.rotation.y = s.yaw;
            if (s.visionCone) {
              s.visionCone.fillMesh.visible = true; s.visionCone.borderMesh.visible = true;
              updateTerrainVisionCone(s.visionCone, s.x, s.z, s.yaw, caveSightBlockers);
            }
          } else if (s.pauseTimer > 0) {
            s.pauseTimer -= dt;
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(s.mesh, { isMoving: false, speed: 0 }, dt);
            }
            if (s.visionCone) updateTerrainVisionCone(s.visionCone, s.x, s.z, s.yaw, caveSightBlockers);
          } else {
            const tgt = s.wp[s.wpIdx];
            const dx = tgt[0] - s.x, dz = tgt[1] - s.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.3) {
              const step = Math.min(dist, s.speed * dt);
              s.x += (dx / dist) * step; s.z += (dz / dist) * step;
              s.yaw = lerpAngleLocal(s.yaw, Math.atan2(dx, dz), dt * 6);
              s.mesh.position.set(s.x, getDavidHiddenGroundHeight(s.x, s.z), s.z);
              s.mesh.rotation.y = s.yaw;
              if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
                window.applyMiracleNpcLimbAnimation(s.mesh, { isMoving: true, speed: s.speed }, dt);
              }
            } else {
              s.wpIdx = (s.wpIdx + 1) % s.wp.length;
              s.pauseTimer = s.pauseSec;
            }
            if (s.visionCone) updateTerrainVisionCone(s.visionCone, s.x, s.z, s.yaw, caveSightBlockers);
          }

          if (!hs.caughtResetting && hs.spotCooldown <= 0 && s.z < 3.2 && s.enterDelay <= 0) {
            const px = playerPos.x - s.x, pz = playerPos.z - s.z;
            const pd = Math.hypot(px, pz);
            const angleDiff = Math.abs(normalizeAngleRad(Math.atan2(px, pz) - s.yaw));
            let inCone = false;
            let standingSpot = false;
            if (hs.crouching) {
              // ★ 숙임 상태: 모든 바위·기둥 시야 차폐 + 근거리 부채꼴 시야
              const blocked = isSightBlocked2D(s.x, s.z, playerPos.x, playerPos.z, caveSightBlockers);
              const effRange = hs.inLightPool ? s.sightRange * 1.18 : s.sightRange * 0.82;
              inCone = !blocked && (pd < 0.95 || (pd < effRange && angleDiff < s.sightHalfAngle));
            } else {
              // ★ 기립 상태: 낮은 바위로 가려지지 않음(천장 기둥만 차폐), 병사가 다윗 쪽을 향하면 원거리(50m)에서도 발각!
              const blockedStanding = isSightBlocked2D(s.x, s.z, playerPos.x, playerPos.z, caveStandingSightBlockers);
              const standingHalfAngle = Math.max(s.sightHalfAngle * 1.65, 1.15);
              inCone = !blockedStanding && (pd < 2.4 || (pd < 50.0 && angleDiff < standingHalfAngle));
              standingSpot = inCone;
            }
            if (inCone) {
              seenByScout = s;
              if (standingSpot) seenByStanding = true;
              if (s.visionCone) setTerrainVisionConeAlert(s.visionCone, true);
            } else if (s.visionCone) {
              setTerrainVisionConeAlert(s.visionCone, false);
            }
          } else if (s.visionCone) {
            setTerrainVisionConeAlert(s.visionCone, false);
          }
        }

        hs.exposedToScout = Boolean(seenByScout);
        hs.exposedByStanding = Boolean(seenByScout && seenByStanding);
        if (seenByScout) {
          hs.hiddenInShadow = false;
        }

        // ★ 발각 유예 게이지 (시야에 직접 노출 시 상승, 바위 뒤로 숨거나 숙이면 즉시 회복)
        if (seenByScout) {
          const mult = !hs.crouching
            ? (hs.inLightPool ? 1.45 : 1.15)
            : (hs.inLightPool ? 1.35 : 0.80);
          hs.spotAlert = Math.min(100, (hs.spotAlert || 0) + diff.spotFillRate * mult * dt);
          hs.spotAlertHeartbeatTimer = (hs.spotAlertHeartbeatTimer || 0) - dt;
          if (hs.spotAlertHeartbeatTimer <= 0) {
            hs.spotAlertHeartbeatTimer = 0.45;
            playDavidHiddenSfx('heartbeat');
          }
          if (hs.spotAlert >= 100 || Math.hypot(playerPos.x - seenByScout.x, playerPos.z - seenByScout.z) < 0.95) {
            const caughtByStanding = seenByStanding;
            hs.exposedToScout = false;
            hs.exposedByStanding = false;
            resetToStealthCheckpoint(seenByScout, caughtByStanding);
            return;
          }
        } else {
          hs.spotAlert = Math.max(0, (hs.spotAlert || 0) - 160 * dt);
          hs.spotAlertHeartbeatTimer = 0;
        }

        const curHsSec = Math.ceil(hs.headStartRemaining || 0);
        if (curHsSec !== prevHsSec || Math.floor(hs.spotAlert / 10) !== Math.floor(prevAlert / 10) || (hs.spotAlert === 0 && prevAlert > 0)) {
          updateDavidHiddenHudUI();
        }
      }

      // 동굴 깊은 큰 바위 뒤 은신처 도착 → 거점 1~3 모두 확보한 경우에만 병사 탐색 종료 & 퇴장 연출!
      if (inDeepHideoutNow) {
        const curSavedCount = Math.max(0, (hs.stealthCheckpointIdx !== undefined ? hs.stealthCheckpointIdx : -1) + 1);
        if (curSavedCount < STEALTH_CHECKPOINTS.length) {
          if (!dialogOpen && !hs.caughtResetting && hs.wrongOrderWarnedKey !== 'deep_hideout') {
            hs.wrongOrderWarnedKey = 'deep_hideout';
            const reqCp = STEALTH_CHECKPOINTS[curSavedCount];
            if (typeof playSfx === 'function') playSfx('wrong');
            openDavidHiddenDialog({
              speaker: '⚠️ 은신 안내',
              profileKey: 'narrator',
              category: 'story',
              badgeLabel: '⚠️ 최종 은신처 진입 불가',
              badgeCls: 'bg-rose-300 text-slate-950',
              text: `아직 은신 체크포인트 1→2→3을 모두 지나지 않았어요! (현재 ${curSavedCount}/3 확보) 먼저 빛기둥이 켜진 [거점 ${curSavedCount + 1}/3 · ${reqCp.name}]으로 가서 차례대로 숨은 뒤 다시 오세요.`,
              btnText: `거점 ${curSavedCount + 1}/3 위치 보기 ▶`,
              hideCancel: true,
              onConfirm: () => {
                if (typeof window.locateDavidHiddenTarget === 'function') window.locateDavidHiddenTarget();
                updateDavidHiddenHudUI();
              }
            });
          }
        } else {
          hs.phase = 'scouts_exiting';
          hs.cutsceneTimer = 0;
          hs.crouching = true;
          window.davidHiddenCutsceneActive = true;
          hideContextActionButton();
          if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
          patrolScouts.forEach(s => {
            s.state = 'exiting';
            if (s.visionCone) { s.visionCone.fillMesh.visible = false; s.visionCone.borderMesh.visible = false; }
            if (s.z > 5.0) {
              s.x = s.outsideX * 0.35; s.z = 2.0;
            }
          });
          if (typeof showToast === 'function') showToast('🗣️ 정찰 병사: "동굴 안을 살펴보니 아무도 없습니다! 안전합니다!"');
          updateDavidHiddenHudUI();
        }
      }
    }

    // 3단계: 사울 왕 입장 & 바위에 앉을 때까지 정지 대기
    else if (hs.phase === 'freeze_saul_enter') {
      const diff = getDifficultyConfig();
      if (hs.freezeGrace > 0) hs.freezeGrace -= dt;
      hs.freezeElapsed += dt;
      hs.freezeProgress = Math.min(1, hs.freezeElapsed / diff.freezeDuration);

      // 사울 왕 입장 이동 (0~0.68) → 입구 방향으로 회전 (0.68~0.82) → 바위에 착석 (0.82~1.0)
      if (saulObj) {
        if (hs.freezeProgress < 0.68) {
          const moveT = smoothstep(0, 0.68, hs.freezeProgress);
          saulObj.x = 0.2 + (SAUL_SEAT_ROCK_POS.x - 0.2) * moveT;
          saulObj.z = 4.5 + (SAUL_SEAT_ROCK_POS.z - 4.5) * moveT;
          saulObj.yaw = Math.PI + Math.sin(hs.freezeElapsed * 1.9) * 0.55;
          applySaulSeatedPose(saulObj, 0);
          saulObj.mesh.rotation.y = saulObj.yaw;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(saulObj.mesh, { isMoving: true, speed: 2.3 }, dt);
          }
          if (saulObj.mesh.userData && saulObj.mesh.userData.cloakPivot) {
            saulObj.mesh.userData.cloakPivot.rotation.x = 0.08 + Math.abs(Math.sin(now * 0.008)) * 0.12;
          }
          if (saulObj.mesh.userData && saulObj.mesh.userData.cloakLowerPivot) {
            saulObj.mesh.userData.cloakLowerPivot.rotation.x = Math.sin(now * 0.008 - 0.8) * 0.09;
          }
        } else if (hs.freezeProgress < 0.82) {
          saulObj.x = SAUL_SEAT_ROCK_POS.x;
          saulObj.z = SAUL_SEAT_ROCK_POS.z;
          saulObj.yaw = lerpAngleLocal(saulObj.yaw, SAUL_REST_YAW, dt * 6);
          applySaulSeatedPose(saulObj, 0);
          saulObj.mesh.rotation.y = saulObj.yaw;
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(saulObj.mesh, { isMoving: false, speed: 0 }, dt);
          }
        } else {
          const sitT = smoothstep(0.82, 1.0, hs.freezeProgress);
          saulObj.x = SAUL_SEAT_ROCK_POS.x;
          saulObj.z = SAUL_SEAT_ROCK_POS.z;
          saulObj.yaw = lerpAngleLocal(saulObj.yaw, SAUL_REST_YAW, dt * 6);
          saulObj.mesh.rotation.y = saulObj.yaw;
          applySaulSeatedPose(saulObj, sitT);
        }
      }

      // 움직임 감지
      const rawMag = (window.lastRawMoveInput && window.lastRawMoveInput.mag) || 0;
      const isMovingNow = (hs.freezeGrace <= 0) && (rawMag > 0.14 || (typeof currentMoveSpeed !== 'undefined' && currentMoveSpeed > 0.15));
      if (isMovingNow) {
        hs.freezeAlert = Math.min(100, hs.freezeAlert + 58 * diff.freezeAlertRate * dt);
        hs.heartbeatTimer -= dt;
        if (hs.heartbeatTimer <= 0) {
          hs.heartbeatTimer = 0.52;
          playDavidHiddenSfx('heartbeat');
        }
        if (hs.freezeAlert >= 100) {
          resetFreezeRetry();
          return;
        }
      } else {
        hs.freezeAlert = Math.max(0, hs.freezeAlert - 16 * dt);
      }

      updateFreezeBannerUI(true, hs.freezeProgress * 100, hs.freezeAlert, isMovingNow);

      if (hs.freezeProgress >= 1) {
        updateFreezeBannerUI(false);
        hs.phase = 'approach_saul';
        hs.saulGlanceTimer = diff.saulGlanceInterval;
        hs.saulWarning = false;
        if (saulObj) applySaulSeatedPose(saulObj, 1.0);
        if (typeof playSfx === 'function') playSfx('rescue');
        if (typeof showToast === 'function') showToast('✂️ 사울 왕이 바위에 앉아 쉬고 있어요! 그림자를 따라 등 뒤로 조심스럽게 다가가세요.');
        updateDavidHiddenHudUI();
      }
    }

    // 4단계 전반: 앉아 있는 사울 등 뒤로 접근
    else if (hs.phase === 'approach_saul' && saulObj) {
      const diff = getDifficultyConfig();
      applySaulSeatedPose(saulObj, 1.0);
      hs.saulGlanceTimer -= dt;
      if (hs.saulGlanceTimer <= 1.25 && hs.saulGlanceTimer > 0) {
        hs.saulWarning = true;
        saulObj.mesh.rotation.y = lerpAngleLocal(saulObj.mesh.rotation.y, SAUL_REST_YAW + 0.35, dt * 4);
      } else if (hs.saulGlanceTimer <= 0) {
        hs.saulWarning = false;
        hs.saulGlanceTimer = diff.saulGlanceInterval;
      } else {
        hs.saulWarning = false;
        saulObj.mesh.rotation.y = lerpAngleLocal(saulObj.mesh.rotation.y, SAUL_REST_YAW, dt * 4);
      }

      const curSaulYaw = saulObj.mesh.rotation.y;
      const dxP = playerPos.x - saulObj.x;
      const dzP = playerPos.z - saulObj.z;
      const distP = Math.hypot(dxP, dzP);
      const dotFwd = (dxP * Math.sin(curSaulYaw) + dzP * Math.cos(curSaulYaw)) / (distP || 1);
      const angDiff = Math.abs(normalizeAngleRad(Math.atan2(dxP, dzP) - curSaulYaw));
      const blocked = isSightBlocked2D(saulObj.x, saulObj.z, playerPos.x, playerPos.z, caveSightBlockers);
      const inSaulFront = !blocked && (
        (distP < 10.8 && angDiff < 1.02) ||
        (distP < 3.6 && dotFwd > 0.22)
      );
      if (!dialogOpen && !hs.caughtResetting && inSaulFront) {
        failApproachSaulFront();
        return;
      }

      const tx = saulObj.x - Math.sin(SAUL_REST_YAW) * 1.55;
      const tz = saulObj.z - Math.cos(SAUL_REST_YAW) * 1.55;
      const dBack = Math.hypot(playerPos.x - tx, playerPos.z - tz);
      if (dBack < 2.8 && dotFwd < -0.25) {
        shownPrompt = true;
        showContextActionButton('✂️ 사울 왕의 옷깃 조심스럽게 자르기', { x: saulObj.x, z: saulObj.z }, () => startCutRobeMinigame(), 'bg-amber-400');
      }
    }

    // 6단계: 동굴 탈출 → 전망 바위 결백 선포 (부르기 전 사울·군대 앞으로 다가가면 실패 & 재시작!)
    else if (hs.phase === 'escape_cave') {
      const dProc = Math.hypot(playerPos.x - PROCLAIM_SPOT.x, playerPos.z - PROCLAIM_SPOT.z);
      if (dProc < 4.2) {
        shownPrompt = true;
        showContextActionButton('📣 사울 왕에게 결백 알리기', PROCLAIM_SPOT, () => startProclaimCutscene(), 'bg-amber-400');
        if (dProc < 2.3) {
          startProclaimCutscene();
          return;
        }
      }
      if (!dialogOpen && !hs.caughtResetting && saulObj) {
        const dxS = playerPos.x - saulObj.x;
        const dzS = playerPos.z - saulObj.z;
        const distS = Math.hypot(dxS, dzS);
        const angDiffS = Math.abs(normalizeAngleRad(Math.atan2(dxS, dzS) - saulObj.yaw));
        let nearGuard = false;
        for (let gi = 0; gi < canyonSoldiers.length; gi++) {
          const g = canyonSoldiers[gi];
          if (g.isValleyGuard && Math.hypot(playerPos.x - g.x, playerPos.z - g.z) < 4.5) {
            nearGuard = true;
            break;
          }
        }
        if (distS < 9.2 || (distS < 13.5 && angDiffS < 1.02) || nearGuard) {
          failEscapeApproachSaul();
          return;
        }
      }
    }

    // 자유 탐험
    else if (hs.phase === 'free_explore') {
      const dProc = Math.hypot(playerPos.x - PROCLAIM_SPOT.x, playerPos.z - PROCLAIM_SPOT.z);
      if (dProc < 4.2) {
        shownPrompt = true;
        showContextActionButton('📜 동굴 속의 선택 말씀 다시 보기', PROCLAIM_SPOT, () => openDavidHiddenEndingModal(), 'bg-amber-400');
      }
    }

    // 다관절 웅크리기 블렌드 갱신
    const wantCrouch = Boolean(hs.crouching && (hs.phase === 'stealth_move' || hs.phase === 'freeze_saul_enter' || hs.phase === 'approach_saul'));
    hs.crouchBlend = THREE.MathUtils.lerp(hs.crouchBlend || 0, wantCrouch ? 1.0 : 0.0, Math.min(1, dt * 9));

    if (!shownPrompt) hideContextActionButton();
    if (hs.phase !== 'stealth_move') updateStealthCueBannerUI('');
    resolveDavidHumanCollisions();
    updateNavigatorArrow(getActiveObjective());
  }

  function resolveDavidHumanCollisions() {
    if (!hs || hs.caughtResetting || window.davidHiddenCutsceneActive || typeof playerPos === 'undefined' || !playerPos) return;
    const pushOutFrom = (ox, oz, minDist) => {
      const dx = playerPos.x - ox;
      const dz = playerPos.z - oz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minDist * minDist) return;
      let d = Math.sqrt(d2);
      let nxDir, nzDir;
      if (d < 1e-4) {
        nxDir = Math.sin((typeof playerFacing === 'number' ? playerFacing : 0) + Math.PI);
        nzDir = Math.cos((typeof playerFacing === 'number' ? playerFacing : 0) + Math.PI);
        d = 0;
      } else {
        nxDir = dx / d;
        nzDir = dz / d;
      }
      const push = (minDist - d) + 0.005;
      const tx = playerPos.x + nxDir * push;
      const tz = playerPos.z + nzDir * push;
      const ok = (x, z) => (typeof canMoveTo !== 'function' || canMoveTo(x, z, playerPos.y, true));
      if (ok(tx, tz)) {
        playerPos.x = tx;
        playerPos.z = tz;
      } else if (ok(tx, playerPos.z)) {
        playerPos.x = tx;
      } else if (ok(playerPos.x, tz)) {
        playerPos.z = tz;
      }
    };

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < patrolScouts.length; i++) {
        const s = patrolScouts[i];
        if (s && s.active && s.mesh && s.mesh.visible && s.state !== 'exited') {
          pushOutFrom(s.x, s.z, 0.80);
        }
      }
      for (let i = 0; i < canyonSoldiers.length; i++) {
        const g = canyonSoldiers[i];
        if (g && g.isValleyGuard && g.mesh && g.mesh.visible) {
          pushOutFrom(g.x, g.z, 0.72);
        }
      }
      if (saulObj && saulObj.mesh && saulObj.mesh.visible) {
        pushOutFrom(saulObj.x, saulObj.z, 0.86);
      }
      for (let i = 0; i < companions.length; i++) {
        const c = companions[i];
        if (c && c.mesh && c.mesh.visible) {
          pushOutFrom(c.x, c.z, 0.72);
        }
      }
    }
    if (typeof isGrounded !== 'undefined' && isGrounded) {
      playerPos.y = getDavidHiddenGroundHeight(playerPos.x, playerPos.z);
      if (typeof lastGroundedY !== 'undefined') lastGroundedY = playerPos.y;
    }
  }

  function applyDavidHiddenPostAnimPose(_dt, now) {
    if (!hs || window.davidHiddenCutsceneActive || typeof playerGroup === 'undefined' || !playerGroup) return;
    const rig = playerGroup.userData;
    if (!rig) return;
    if ((hs.crouchBlend || 0) > 0.01) {
      applyNaturalDavidCrouch(rig, hs.crouchBlend, { lookAround: Boolean(hs.hiddenInShadow), now });
    } else if (rig.hipPivot && Math.abs(rig.hipPivot.rotation.x) > 0.001) {
      resetDavidPose(rig);
    }
  }

  // -----------------------------------------------------------------------
  // 11. 3테마 BGM (OGG/MP3 1회 로드 시도 + Web Audio 3테마 자동 폴백)
  // -----------------------------------------------------------------------
  const DAVID_HIDDEN_BGM_TRACKS = {
    cave_stealth:   { basePath: 'assets/music/david_hidden_01_cave_stealth',   maxVol: 0.45 },
    choice_tension: { basePath: 'assets/music/david_hidden_02_choice_tension', maxVol: 0.42 },
    engedi_peace:   { basePath: 'assets/music/david_hidden_03_engedi_peace',   maxVol: 0.48 }
  };

  const _dvBgm = {
    audios: {},
    candidates: {},
    candidateIdx: {},
    failedKeys: new Set(),
    activeKey: null,
    fadeTimer: null,
    unlockBound: false,
    bgPaused: false,
    duckScale: 1.0,
    lastSyncMs: 0
  };

  function getDesiredDavidHiddenBgmKey() {
    if (!hs) return 'cave_stealth';
    if (
      hs.phase === 'freeze_saul_enter' ||
      hs.phase === 'approach_saul' ||
      hs.phase === 'cut_robe' ||
      hs.phase === 'moral_choice'
    ) {
      return 'choice_tension';
    }
    if (hs.phase === 'escape_cave' || hs.phase === 'proclaim_cutscene' || hs.phase === 'free_explore') {
      return 'engedi_peace';
    }
    return 'cave_stealth';
  }

  function isDavidHiddenVoicePlaying() {
    const keys = ['__activeNpcAudio', '__activeVerseAudio', '__activeEndingAudio'];
    for (let i = 0; i < keys.length; i++) {
      const a = window[keys[i]];
      if (a && !a.paused && !a.ended) return true;
    }
    if (typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) {
      return true;
    }
    return false;
  }

  function getDavidBgmEffectiveVol(key) {
    const spec = DAVID_HIDDEN_BGM_TRACKS[key];
    if (!spec) return 0.45;
    return spec.maxVol * _dvBgm.duckScale;
  }

  function bindDavidHiddenBgmUnlock() {
    if (_dvBgm.unlockBound || typeof window === 'undefined') return;
    _dvBgm.unlockBound = true;
    const onUnlock = () => {
      if (canPlayDavidHiddenBgm()) syncDavidHiddenMp3Bgm();
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('touchstart', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
  }

  function canPlayDavidHiddenBgm() {
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (window.__isBuildingOpeningPreview) return false;
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'david_hidden') return false;
    if (typeof isMenuBgmActive !== 'undefined' && isMenuBgmActive) return false;
    if (typeof bgmEnabled !== 'undefined' && !bgmEnabled) return false;
    const endModal = document.getElementById('david-hidden-ending-modal');
    const endVisible = Boolean(endModal && !endModal.classList.contains('hidden'));
    if (typeof isPlaying !== 'undefined' && !isPlaying && !window.davidHiddenCutsceneActive && !endVisible) return false;
    return true;
  }

  function clearDavidBgmFade() {
    if (_dvBgm.fadeTimer) { clearInterval(_dvBgm.fadeTimer); _dvBgm.fadeTimer = null; }
  }

  function stopDavidHiddenBgmAudio(resetTime = false) {
    clearDavidBgmFade();
    _dvBgm.bgPaused = false;
    Object.keys(_dvBgm.audios).forEach(k => {
      const a = _dvBgm.audios[k];
      if (!a) return;
      try {
        if (!a.paused) a.pause();
        if (resetTime) { a.currentTime = 0; a.volume = 0; }
      } catch (e) {}
    });
    if (resetTime) _dvBgm.activeKey = null;
  }
  window.stopDavidHiddenBgmAudio = stopDavidHiddenBgmAudio;

  window.pauseDavidHiddenBgmForBackground = function () {
    let was = false;
    clearDavidBgmFade();
    Object.keys(_dvBgm.audios).forEach(k => {
      const a = _dvBgm.audios[k];
      if (a && !a.paused) { was = true; try { a.pause(); } catch (e) {} }
    });
    if (was || (canPlayDavidHiddenBgm() && _dvBgm.activeKey)) _dvBgm.bgPaused = true;
  };

  window.resumeDavidHiddenBgmFromBackground = function () {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!_dvBgm.bgPaused) return;
    _dvBgm.bgPaused = false;
    if (canPlayDavidHiddenBgm()) syncDavidHiddenMp3Bgm();
  };

  function getOrCreateDavidBgmAudio(key) {
    if (_dvBgm.failedKeys.has(key)) return null;
    if (_dvBgm.audios[key]) return _dvBgm.audios[key];
    const spec = DAVID_HIDDEN_BGM_TRACKS[key];
    if (!spec) return null;
    const bgmVer = (window.__GAME_BUILD_VERSIONS__ && window.__GAME_BUILD_VERSIONS__.ep3_david_hidden) || '1.4.0';
    const rawCandidates = (typeof window.pickOptimalBgmSources === 'function')
      ? window.pickOptimalBgmSources(spec.basePath)
      : [spec.basePath + '.ogg', spec.basePath + '.mp3'];
    const candidates = rawCandidates.map(u => u + (u.indexOf('?') >= 0 ? '&' : '?') + 'v=' + encodeURIComponent(bgmVer));
    _dvBgm.candidates[key] = candidates;
    _dvBgm.candidateIdx[key] = 0;
    const aud = new Audio(candidates[0]);
    aud.loop = true;
    aud.preload = 'auto';
    aud.volume = 0;
    aud.addEventListener('error', () => {
      const list = _dvBgm.candidates[key] || [];
      const nextIdx = (_dvBgm.candidateIdx[key] || 0) + 1;
      if (nextIdx < list.length) {
        _dvBgm.candidateIdx[key] = nextIdx;
        aud.src = list[nextIdx];
        if (_dvBgm.activeKey === key && canPlayDavidHiddenBgm() && !_dvBgm.bgPaused) {
          aud.play().catch(() => {});
        }
        return;
      }
      _dvBgm.failedKeys.add(key);
      if (_dvBgm.activeKey === key) _dvBgm.activeKey = null;
      if (typeof scheduleNextBgmBeat === 'function' && canPlayDavidHiddenBgm() && !bgmTimeout) {
        scheduleNextBgmBeat();
      }
    });
    _dvBgm.audios[key] = aud;
    return aud;
  }

  function syncDavidHiddenMp3Bgm() {
    bindDavidHiddenBgmUnlock();
    if (!canPlayDavidHiddenBgm()) {
      if (_dvBgm.activeKey) stopDavidHiddenBgmAudio(false);
      return false;
    }
    if (typeof window.stopMenuAdventureBgmAudio === 'function') window.stopMenuAdventureBgmAudio(true);
    const key = getDesiredDavidHiddenBgmKey();
    if (_dvBgm.failedKeys.has(key)) return false;
    const aud = getOrCreateDavidBgmAudio(key);
    if (!aud) return false;
    if (_dvBgm.activeKey === key && !aud.paused) return true;
    _dvBgm.activeKey = key;
    clearDavidBgmFade();
    const startVols = {};
    Object.keys(_dvBgm.audios).forEach(k => { if (_dvBgm.audios[k]) startVols[k] = _dvBgm.audios[k].volume || 0; });
    if (aud.paused) {
      aud.volume = 0;
      aud.play().catch(() => {});
    }
    let step = 0;
    _dvBgm.fadeTimer = setInterval(() => {
      if (!canPlayDavidHiddenBgm()) { stopDavidHiddenBgmAudio(false); return; }
      step++;
      const t = Math.min(1, step / 36);
      const targetVol = getDavidBgmEffectiveVol(key);
      Object.keys(_dvBgm.audios).forEach(k => {
        const a = _dvBgm.audios[k];
        if (!a) return;
        if (k === key) a.volume = Math.max(0, Math.min(1, (startVols[k] || 0) + (targetVol - (startVols[k] || 0)) * t));
        else if (!a.paused) {
          const nv = (startVols[k] || 0) * (1 - t);
          if (nv <= 0.005 || t >= 1) { a.volume = 0; try { a.pause(); } catch (e) {} }
          else a.volume = nv;
        }
      });
      if (t >= 1) clearDavidBgmFade();
    }, 50);
    return true;
  }

  function syncDavidHiddenMp3BgmThrottled(now) {
    const t = Number(now) || performance.now();
    if (t - (_dvBgm.lastSyncMs || 0) < 400) return;
    _dvBgm.lastSyncMs = t;
    const duckTarget = isDavidHiddenVoicePlaying() ? 0.42 : 1.0;
    _dvBgm.duckScale += (duckTarget - _dvBgm.duckScale) * 0.25;
    if (Math.abs(duckTarget - _dvBgm.duckScale) < 0.01) _dvBgm.duckScale = duckTarget;
    const desired = getDesiredDavidHiddenBgmKey();
    if (!_dvBgm.failedKeys.has(desired)) {
      syncDavidHiddenMp3Bgm();
      if (!_dvBgm.fadeTimer && _dvBgm.activeKey === desired) {
        const activeAud = _dvBgm.audios[desired];
        if (activeAud && !activeAud.paused) {
          activeAud.volume = Math.max(0, Math.min(1, getDavidBgmEffectiveVol(desired)));
        }
      }
    }
  }

  // Web Audio 3테마 전용 신스 BGM 폴백 (EP3 본편 다윗 수금 테마 리마스터 동기화)
  const BGM_CAVE_STEALTH   = [0, 3, 7, 12, 10, 8, 7, 3, 5, 8, 12, 15, 14, 12, 8, 7, 3, 7, 10, 14, 12, 8, 7, 3];
  const BGM_CHOICE_TENSION = [0, 3, 7, 12, 10, 8, 7, 3, 0, 4, 7, 12, 11, 9, 7, 4];
  const BGM_ENGEDI_PEACE   = [0, 4, 7, 12, 11, 9, 7, 4, 5, 9, 12, 16, 14, 12, 9, 7, 4, 7, 11, 14, 12, 9, 7, 4];

  function scheduleDavidHiddenBgmBeat(ctx, step, _st, _mode, playing, _timeRem, toFreq) {
    if (syncDavidHiddenMp3Bgm()) return 700;
    if (!ctx || !hs || (!playing && !window.davidHiddenCutsceneActive)) return 460;
    const key = getDesiredDavidHiddenBgmKey();
    let notes = BGM_CAVE_STEALTH, rootMidi = 62, stepMs = 345, vol = 0.030, wave = 'triangle';
    if (key === 'choice_tension') {
      notes = BGM_CHOICE_TENSION; rootMidi = 60; stepMs = 540; vol = 0.024; wave = 'sine';
    } else if (key === 'engedi_peace') {
      notes = BGM_ENGEDI_PEACE; rootMidi = 62; stepMs = 350; vol = 0.034; wave = 'triangle';
    }
    const nowT = ctx.currentTime;
    const dur = (stepMs / 1000) * 1.45;
    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(toFreq(rootMidi + notes[step % notes.length]), nowT);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(key === 'engedi_peace' ? 2400 : 1200, nowT);
    g.gain.setValueAtTime(0.0005, nowT);
    g.gain.linearRampToValueAtTime(vol, nowT + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0005, nowT + dur);
    osc.connect(lpf); lpf.connect(g); g.connect(ctx.destination);
    osc.start(nowT); osc.stop(nowT + dur + 0.05);
    return stepMs;
  }

  // -----------------------------------------------------------------------
  // 12. 초기화 · 정리 · 플러그인 등록
  // -----------------------------------------------------------------------
  function createInitialState() {
    return {
      phase: 'intro_bg',
      introStep: 1,
      introTimer: 0,
      crouching: false,
      crouchBlend: 0,
      inShadowZone: false,
      inLightPool: false,
      hiddenInShadow: false,
      stealthCheckpointIdx: -1,
      stealthCheckpointReached: false,
      stealthCpHideTimer: 0,
      stealthCueMode: '',
      stealthPrevCueMode: '',
      stealthCueCustomText: '',
      exposedToScout: false,
      exposedByStanding: false,
      wrongOrderWarnedKey: '',
      caughtResetting: false,
      headStartTotal: 0,
      headStartRemaining: 0,
      scoutsEnteredNotified: false,
      spotAlert: 0,
      spotAlertHeartbeatTimer: 0,
      spotCooldown: 0,
      freezeElapsed: 0,
      freezeProgress: 0,
      freezeAlert: 0,
      freezeGrace: 0,
      heartbeatTimer: 0,
      saulGlanceTimer: 5.0,
      saulWarning: false,
      showDagger: false,
      hasCutRobe: false,
      choiceSubStep: '',
      choiceTimer: 0,
      proclaimStep: 0,
      obsCamStart: null,
      obsLookStart: null,
      cutsceneTimer: 0,
      beaconTimer: 0,
      dripTimer: 2.5,
      endedRecorded: false
    };
  }

  function clearLocalWorldRefs() {
    if (typeof fadedMaterials !== 'undefined' && Array.isArray(fadedMaterials)) {
      fadedMaterials.forEach(item => { if (item && item.mesh && item.origMat) item.mesh.material = item.origMat; });
    }
    caveCeilingMats = [];
    caveSightBlockers = [];
    caveStandingSightBlockers = [];
    lightPools = [];
    shadowZones = [];
    patrolScouts = [];
    canyonSoldiers = [];
    armyBanners = [];
    companions = [];
    saulObj = null;
    saulLeaningSpear = null;
    lightShaftMeshes = [];
    skylightDustPoints = null;
    skylightDustMeta = [];
    sparkles = [];
    caveBarrierCollider = null;
    beaconGrp = null;
    worldLabels = {};
    waterfallMeshes = [];
    waterfallFoamPuffs = [];
    waterfallFallingDrops = [];
    palmTrees = [];
    outdoorClouds = [];
    outdoorSunGroup = null;
    oasisWaterMesh = null;
    oasisRimMesh = null;
    oasisFoamMesh = null;
    waterDroplets = [];
    waterRipples = [];
    waterfallMist = [];
    oasisWadeState = { inWater: false, stepTimer: 0, idleRippleTimer: 0, lastX: 0, lastZ: 0 };
    cutRobeState = null;
    cavePromptRef = { _requireLeaveZone: false };
  }

  function enterCaveObservePhase() {
    if (!hs) return;
    hs.phase = 'observe_soldiers';
    hs.introStep = 0;
    window.davidHiddenCutsceneActive = false;
    if (typeof playerFacing !== 'undefined') playerFacing = 0;
    if (typeof cameraYaw !== 'undefined') cameraYaw = Math.PI;
    if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = Math.PI;
    applyCaveOutdoorLighting(0);
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    updateDavidHiddenHudUI();
    scheduleHiddenTimer(() => {
      if (!hs || hs.phase !== 'observe_soldiers') return;
      openDavidHiddenDialog({
        speaker: '🧔 다윗',
        profileKey: 'david',
        category: 'story',
        badgeLabel: '사무엘상 24:1~3 · 엔게디 동굴 입구',
        badgeCls: 'bg-slate-200 text-slate-900',
        text: '"잠깐… 동굴 밖에서 사울 왕의 군사들이 다가오는 소리가 들려! 입구 쪽으로 앞으로 걸어가 밖을 살펴보자."',
        btnText: '앞으로 가 보기 ▶',
        hideCancel: true,
        onConfirm: () => updateDavidHiddenHudUI()
      });
    }, 240);
  }

  function startIntroNarrationStep2() {
    if (!hs || hs.phase !== 'intro_bg') return;
    hs.introStep = 2;
    hs.introTimer = 0;
    updateDavidHiddenHudUI();
    openDavidHiddenDialog({
      speaker: '📜 이야기 내레이션',
      profileKey: 'narrator',
      category: 'story',
      badgeLabel: '위기 ② · 삼천 명의 추격과 어두운 동굴',
      badgeCls: 'bg-rose-200 text-rose-950',
      text: '사울 왕이 정예 병사 삼천 명을 이끌고 바위산 구석구석을 샅샅이 뒤졌습니다. 다윗과 부하들은 숨소리마저 죽인 채, 어두운 동굴 깊숙한 곳에 숨어들었습니다.',
      btnText: '동굴 속으로 들어가기 🕯️',
      hideCancel: true,
      onConfirm: () => enterCaveObservePhase()
    });
  }

  function buildDavidHiddenWorld() {
    if (typeof clearWorld === 'function') clearWorld();
    clearAllHiddenTimers();
    clearLocalWorldRefs();
    hs = createInitialState();
    setHeroPropsVisibility(false, false);
    window.davidHiddenCutsceneActive = true;
    buildEngediCaveAndWilderness();
    applyCaveOutdoorLighting(1.0);
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);
    updateDavidHiddenHudUI();
    syncDavidHiddenMp3Bgm();

    scheduleHiddenTimer(() => {
      if (!hs || hs.phase !== 'intro_bg') return;
      openDavidHiddenDialog({
        speaker: '📜 이야기 내레이션',
        profileKey: 'narrator',
        category: 'story',
        badgeLabel: '배경 ① · 골리앗 승리 그 후, 도망자가 된 다윗',
        badgeCls: 'bg-amber-200 text-amber-950',
        text: '골리앗을 물리친 다윗은 이제 왕의 자리를 노리는 적으로 몰려 광야로 도망치게 됩니다. 수많은 부하와 함께 숨어 지내던 다윗이 몸을 피한 곳은 거친 절벽의 땅, 엔게디였습니다.',
        btnText: '다음 이야기 ▶',
        hideCancel: true,
        onConfirm: () => startIntroNarrationStep2()
      });
    }, 280);
  }

  function cleanupDavidHiddenUiAndState() {
    clearAllHiddenTimers();
    window.davidHiddenCutsceneActive = false;
    stopDavidHiddenBgmAudio(true);
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    setBlackFadeOverlay(0);
    const df = document.getElementById('damage-flash'); if (df) df.style.opacity = '0';
    ['david-hidden-hud', 'david-stealth-cue', 'david-freeze-banner', 'david-cut-robe-ui', 'david-choice-overlay', 'david-hidden-ending-modal', 'miracle-mini-nav', 'david-crouch-btn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    });
    hideContextActionButton();
    resetDavidHiddenDynamicLayout();
    const jumpBtn = document.getElementById('jump-action-btn');
    if (jumpBtn) jumpBtn.classList.remove('hidden');
    if (typeof window.resetCoreSceneLighting === 'function') window.resetCoreSceneLighting();
    clearLocalWorldRefs();
    hs = null;
    if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.visible = true;
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
  }

  REGISTER_EPISODE('david_hidden', {
    locked: false,
    avatarIcon: '🕯️',
    scripture: DAVID_HIDDEN_SCRIPTURE,
    getBaseGroundHeight: function (x, z) {
      return getDavidHiddenGroundHeight(x, z);
    },
    getPlayerMoveSpeed: function (_st, baseSpeed) {
      let sp = baseSpeed;
      if (hs && hs.crouching) sp *= 0.78;
      if (oasisWadeState && oasisWadeState.inWater) sp *= 0.84;
      return sp;
    },
    getCameraOffsets: function (_st, dist, height, isPortrait) {
      if (typeof playerPos !== 'undefined' && playerPos && playerPos.z < 5.0) {
        let d = isPortrait ? 8.2 : 7.4;
        let h = isPortrait ? 4.3 : 3.5;
        if (playerPos.z < -42.0 && typeof cameraYaw === 'number') {
          const cosY = Math.cos(cameraYaw);
          if (cosY < -0.2) {
            const maxInside = (-51.2 - playerPos.z) / cosY;
            if (maxInside < d) d = Math.max(4.4, maxInside);
          }
        }
        return { dist: d, height: h };
      }
      return null;
    },
    createHeroMesh: function () {
      return createDavidHiddenHeroMesh();
    },
    buildStage: function () {
      buildDavidHiddenWorld();
    },
    updateStageFrame: function (dt, now) {
      updateDavidHiddenStageFrame(dt, now);
    },
    onAfterCharacterAnim: function (dt, now) {
      applyDavidHiddenPostAnimPose(dt, now);
    },
    updateCutsceneFrame: function (dt, now) {
      return updateDavidHiddenCutsceneFrame(dt, now);
    },
    triggerContextAction: function (_st, tgt) {
      if (tgt && typeof tgt._runAction === 'function') tgt._runAction();
    },
    updateHUD: function (_st, _b, _ci, _ct, missionTextEl) {
      updateDavidHiddenHudUI(missionTextEl);
    },
    scheduleBgmBeat: function (ctx, step, st, mode, playing, timeRem, toFreq) {
      return scheduleDavidHiddenBgmBeat(ctx, step, st, mode, playing, timeRem, toFreq);
    },
    onCloseScreen: function () {
      cleanupDavidHiddenUiAndState();
    },
    clearState: function () {
      cleanupDavidHiddenUiAndState();
    }
  });

  window.startDavidHiddenStage = function () {
    if (typeof closeEpisodeStageSelectModal === 'function') closeEpisodeStageSelectModal();
    currentEpisode = 'david_hidden';
    if (typeof openScreen === 'function') openScreen(null);
    const modeToUse = (typeof currentMode !== 'undefined' && currentMode) ? currentMode : 'junior';
    if (typeof startVoxelGame === 'function') {
      startVoxelGame(modeToUse, 1, true);
    }
    const navEl = document.getElementById('miracle-mini-nav');
    if (navEl && !navEl.dataset.davidHiddenClickBound) {
      navEl.addEventListener('click', function () {
        if (currentEpisode === 'david_hidden') window.locateDavidHiddenTarget();
      });
      navEl.dataset.davidHiddenClickBound = '1';
    }
  };
  if (typeof updateWorldMapEpisodePinsUI === 'function') updateWorldMapEpisodePinsUI();
})();
