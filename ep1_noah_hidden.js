// =========================================================================
// [ep1_noah_hidden.js] 에피소드 1 숨겨진 스테이지 : 노아 — 마지막 경고
// - 에피소드 4와 동일한 오픈월드 방식 & 소프트 로우 폴리곤(Soft Low-Poly) 그래픽
// - 플레이어: 에피소드 4 탐험 소년 유지 / 노아: 에피소드 1 노아 디자인의 소프트 로우폴리 재해석
// - 건축양식: 고대 노아 시대(창 4~6장·초기 메소포타미아) 추정 5종 건축물 자체 구현
// - 5단계 흐름: 방주 건설 현장 -> 마을 소식 전하기(4유형 6주민) -> 보고 -> 마지막 준비 -> 방주 배경 엔딩
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep1_noah_hidden = '1.4.0';

window.HIDDEN_STAGE_META = window.HIDDEN_STAGE_META || {};
window.HIDDEN_STAGE_META.noah = {
  key: 'noah_hidden',
  parentEp: 'noah',
  title: '노아의 마지막 경고',
  shortLabel: '노아의 마지막 경고',
  mapButtonLabel: '숨겨진 스테이지: 노아의 마지막 경고',
  icon: '✨'
};

window.HIDDEN_STAGE_LAUNCHERS = window.HIDDEN_STAGE_LAUNCHERS || {};
window.HIDDEN_STAGE_LAUNCHERS.noah = function () {
  if (typeof window.startNoahHiddenStage === 'function') {
    window.startNoahHiddenStage();
  }
};

window.noahHiddenCutsceneActive = false;

(function () {
  const WORLD_LIMIT = 76;
  const ARK_CENTER = { x: 0, z: -38 };
  const ARK_WORKBENCH = { x: -13.8, z: -28.2 };
  const NOAH_YARD_POS = { x: 2.8, z: -25.4 };
  const NOAH_CARE_POS = { x: -4.2, z: -26.8 };

  const NOAH_HIDDEN_SCRIPTURE = {
    1: {
      title: '에피소드 1 숨겨진 스테이지 : 노아 — 마지막 경고',
      desc: '사람들이 믿지 않아도 하나님의 말씀을 전하고 순종한 노아처럼, 우리도 말씀을 소중히 여기고 전할 수 있어요.',
      verse: '"노아가 여호와께서 자기에게 명하신 대로 다 준행하였더라" (창세기 7:5)',
      btnText: '🌍 월드맵으로 돌아가기 ▶'
    }
  };

  // -----------------------------------------------------------------------
  // 1. 오픈월드 분지 지형 고도 함수
  // - 북쪽(z: -52..-18) 완만한 언덕(y ≈ 3.2m): 마을 어디서든 방주가 올려다보이는 시선 구도
  // - 중앙(z: -18..+12) 완만한 내리막 오솔길
  // - 남쪽(z: +12..+54) 골짜기 마을 평지(y ≈ 0.0m)
  // - 외곽(r > 74m) 부드러운 분지 능선
  // -----------------------------------------------------------------------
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

  function localToWorldXZ(cx, cz, rotY, lx, lz, scale = 1.0) {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    return {
      x: cx + (lx * cosR + lz * sinR) * scale,
      z: cz + (-lx * sinR + lz * cosR) * scale
    };
  }

  function getRoadCenterX(z) {
    return Math.sin(z * 0.065) * 3.4;
  }

  function getStreamCenterZ(x) {
    return 19.5 + Math.sin(x * 0.068) * 3.8 + Math.cos(x * 0.032) * 1.4 + smoothstep(64, 108, x) * 11.5;
  }

  function getAnimalTrailZ(x) {
    const u = Math.max(0, Math.min(1, x / 78));
    const baseZ = -25.8 + 15.3 * smoothstep(0.0, 0.92, u) + Math.sin(u * Math.PI * 1.6) * 2.1;
    return baseZ + smoothstep(72, 106, x) * (-7.5);
  }

  function getNoahHiddenGroundHeight(x, z) {
    let h = 0;

    // 1) 북쪽 방주 언덕 (z <= -18 평탄부 3.2m, z: -18..+7 완만히 하강)
    if (z <= -18) {
      h = 3.2;
    } else if (z < 7.0) {
      const t = smoothstep(-18, 7.0, z);
      h = 3.2 * (1 - t);
    }

    // 2) 방주 부지·마을 광장·개울 제방·동물 길 평탄도 판별
    const onArkYard = (Math.abs(x) < 25 && z >= -54 && z <= -18);
    const onVillageCore = (Math.abs(x) < 46 && z >= 7.0 && z <= 62);
    const roadDist = Math.abs(x - getRoadCenterX(z));
    const onRoad = (z >= -26 && z <= 48 && roadDist < 4.5);
    const streamZ = getStreamCenterZ(x);
    const streamDist = Math.abs(z - streamZ);
    const onStreamBank = (x > -130 && x < 108 && streamDist < 8.0);
    const trailZ = getAnimalTrailZ(x);
    const trailDist = Math.abs(z - trailZ);
    const onAnimalTrail = (x >= 2 && x <= 98 && trailDist < 4.5);

    if (!onArkYard && !onVillageCore && !onRoad && !onAnimalTrail && !onStreamBank) {
      const gentle = Math.sin(x * 0.075) * Math.cos(z * 0.068) * 0.48 + Math.sin((x + z) * 0.04) * 0.28;
      const flatten = smoothstep(26, 46, Math.abs(x));
      h += gentle * (0.22 + flatten * 0.55);
    }

    // 3) 서쪽 수원지 높은 완만한 구릉 (x < -48, -124m 고지대 발원지부터 물이 시원하게 내려옴)
    if (x < -48) {
      const westT = smoothstep(-48, -124, x);
      const zBand = 1.0 - smoothstep(20, 44, Math.abs(z - 21));
      const hillNoise = Math.sin(z * 0.085) * 0.70 + Math.cos(x * 0.06 + z * 0.05) * 0.50;
      let westHillH = westT * zBand * (17.5 + hillNoise);
      if (streamDist < 8.5) {
        const gullyT = smoothstep(8.5, 2.2, streamDist);
        const targetSpill = smoothstep(-50, -124, x) * 14.2;
        westHillH = westHillH * (1 - gullyT) + targetSpill * gullyT;
      }
      h += westHillH;
    }

    // 4) 동쪽 반대편 완만한 구릉 & 동물들이 넘어오는 경사로 (x > 46, 맵 끝단 은폐)
    if (x > 46) {
      const eastT = smoothstep(46, 96, x);
      const zBand = 1.0 - smoothstep(16, 38, Math.abs(z - (-15)));
      const streamClear = smoothstep(4.5, 10.0, streamDist);
      const hillNoise = Math.sin(z * 0.08 + 1.2) * 0.65 + Math.cos(x * 0.07 - z * 0.05) * 0.45;
      let eastHillH = eastT * zBand * streamClear * (8.6 + hillNoise);
      if (trailDist < 7.8) {
        const passT = smoothstep(7.8, 2.0, trailDist);
        const trailRise = smoothstep(48, 96, x) * 6.6;
        eastHillH = eastHillH * (1 - passT) + trailRise * passT;
      }
      h += eastHillH;
    }

    // 5) 360도 전방위 외곽 분지 능선 (수원지 상류 -124m까지 수로 개방 + 맵 경계 완전 은폐)
    const dist = Math.hypot(x, z);
    if (dist > 68) {
      const rimT = smoothstep(68, 136, dist);
      const ridgeWave = 1.0 + 0.16 * Math.sin(Math.atan2(z, x) * 5.0) + 0.08 * Math.cos(x * 0.08 - z * 0.07);
      let rimSuppress = 1.0;
      if (streamDist < 9.5) {
        const sSup = smoothstep(4.5, 9.5, streamDist);
        const cFade = (x < -48) ? smoothstep(116, 134, dist) : smoothstep(84, 114, dist);
        rimSuppress *= (sSup + (1 - sSup) * cFade);
      }
      if (x > 48 && trailDist < 8.5) {
        const tSup = smoothstep(3.8, 8.5, trailDist);
        const cFade = smoothstep(84, 114, dist);
        rimSuppress *= (tSup + (1 - tSup) * cFade);
      }
      h += rimT * rimT * 19.5 * ridgeWave * rimSuppress;
    }

    // 6) 개울 하상 조각 (서쪽 수원지 -128m 상류까지 연속 연결 + 수면 가장자리 제방 밀착)
    if (x > -128 && x < 108 && streamDist < 4.55) {
      const carveT = smoothstep(4.55, 1.75, streamDist);
      const westJoin = smoothstep(-58, -48, x);
      const eastFade = 1.0 - smoothstep(94, 108, x);
      const westFade = smoothstep(-128, -120, x);
      const depth = (0.82 * (1 - westJoin) + 1.32 * westJoin) * eastFade * westFade;
      h -= carveT * depth;
    }
    return h;
  }

  function getStreamSurfaceY(x) {
    const valleyWaterY = -0.14;
    if (x >= -50) return valleyWaterY;
    const rawGround = getNoahHiddenGroundHeight(x, getStreamCenterZ(x));
    const hillWater = rawGround + 0.36;
    const blend = smoothstep(-50, -60, x);
    return Math.max(valleyWaterY, THREE.MathUtils.lerp(valleyWaterY, hillWater, blend));
  }
  window.getNoahHiddenGroundHeight = getNoahHiddenGroundHeight;

  // -----------------------------------------------------------------------
  // 2. 공용 비캐시 재질 & 소프트 로우 폴리 헬퍼
  // (ep4_miracle_base.js의 전역 캐시 재질을 오염시키지 않도록 동적 오브젝트는 전용 재질 사용)
  // -----------------------------------------------------------------------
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
      side: opts.side !== undefined ? opts.side : THREE.FrontSide
    });
  }

  function makeClayPart(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
    if (typeof createHeroClayMesh === 'function' && !opts.nonCached) {
      return createHeroClayMesh(geo, hexColor, x, y, z, opts);
    }
    const mat = makeMatteMat(hexColor, opts);
    const m = new THREE.Mesh(geo, mat);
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

  function addCylinder(parent, rTop, rBot, h, segs, hexColor, x, y, z, rx = 0, ry = 0, rz = 0, opts = {}) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    const m = makeClayPart(geo, hexColor, x, y, z, opts);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function addSegmentedTimber(parent, p1, p2, r1, r2, hexColor, segs = 6, opts = {}) {
    const delta = new THREE.Vector3().subVectors(p2, p1);
    const len = delta.length();
    if (len < 1e-4) return null;
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const geo = new THREE.CylinderGeometry(r2, r1, len, segs);
    const m = makeClayPart(geo, hexColor, mid.x, mid.y, mid.z, opts);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    parent.add(m);
    return m;
  }

  function registerWorldCollider(minX, maxX, minZ, maxZ, extra = null) {
    if (typeof colliders === 'undefined') return;
    colliders.push(Object.assign({ minX, maxX, minZ, maxZ }, extra || {}));
  }

  function registerWallGroup(group) {
    if (!group || typeof wallMeshes === 'undefined') return;
    group.traverse(ch => {
      if (ch.isMesh && !ch.userData._noWallFade) {
        wallMeshes.push(ch);
      }
    });
  }

  // -----------------------------------------------------------------------
  // 3. 노아 & 플레이어 & 가족 & 마을 주민 캐릭터 빌더
  // -----------------------------------------------------------------------
  // 노아 및 가족 7명 전용 오픈-페이스(Open-Face) 헤어캡 · 두건 셸 빌더
  // (닫힌 구형 IcosahedronGeometry 사용 시 정면 이마 중앙 피부를 뚫고 돌출되는 버그를 근본 제거)
  const _noahOpenFaceHairCapCache = {};
  function getNoahOpenFaceHairCapGeo(variant = 'male_clean') {
    if (_noahOpenFaceHairCapCache[variant]) return _noahOpenFaceHairCapCache[variant];

    const isFemale = (variant === 'female_parted' || variant === 'female_kerchief');
    const isKerchief = (variant === 'female_kerchief');
    const isParted = (variant === 'male_parted');

    const cols = 14;
    const rows = 5;
    const outerRings = [];
    const innerRings = [];

    const apexOut = isKerchief
      ? [0, 0.364, -0.020]
      : (isFemale ? [0, 0.348, -0.014] : [isParted ? -0.010 : 0, 0.354, -0.018]);
    const apexIn = isFemale ? [0, 0.256, -0.008] : [0, 0.252, -0.012];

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

        let thetaMax;
        if (isKerchief) {
          thetaMax = 0.78 * frontMask + 2.34 * backMask + 1.62 * sideMask;
        } else if (isFemale) {
          const centerNotch = Math.exp(-Math.pow(Math.atan2(sinP, cosP) / 0.24, 2)) * 0.08;
          thetaMax = 0.90 * frontMask + 2.26 * backMask + 1.54 * sideMask - earZone * 0.24 - centerNotch * frontMask;
        } else {
          const dPart = Math.atan2(Math.sin(phi + 0.44), Math.cos(phi + 0.44));
          const partNotch = isParted ? Math.exp(-Math.pow(dPart / 0.28, 2)) * 0.11 : 0;
          thetaMax = 1.06 * frontMask + 2.22 * backMask + 1.58 * sideMask - earZone * 0.26 - partNotch * frontMask;
        }

        const theta = vFrac * thetaMax;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        const ridge = isKerchief
          ? (0.004 * Math.sin(phi * 3 + r * 0.6))
          : (0.005 * Math.sin(phi * (isFemale ? 4 : 5) + r * 0.8) + 0.003 * Math.cos(phi * 3 - r * 1.1));
        const backVol = backMask * Math.sin(vFrac * Math.PI) * (isFemale ? 0.042 : 0.045);
        const thick = (isFemale ? 0.032 : 0.036) * (0.78 + 0.28 * Math.sin(vFrac * Math.PI)) + ridge;

        let rx, ry, rz, zOff;
        if (isKerchief) {
          rx = 0.288 + thick;
          ry = 0.314 + thick * 0.85;
          rz = 0.286 + thick + backVol;
          zOff = -0.016;
        } else if (isFemale) {
          rx = 0.268 + thick;
          ry = 0.298 + thick * 0.85;
          rz = 0.268 + thick + backVol;
          zOff = -0.010;
        } else {
          rx = 0.308 + thick;
          ry = 0.300 + thick * 0.88;
          rz = 0.292 + thick + backVol;
          zOff = -0.014;
        }

        let ox = sinP * sinT * rx;
        const oy = cosT * ry + 0.016;
        let oz = cosP * sinT * rz + zOff;

        if (r === rows && backMask > 0.25) {
          ox *= 0.88;
          oz += (isFemale ? 0.022 : 0.026) * backMask;
        }

        const inScale = (r === rows) ? 0.82 : 0.84;
        oRow.push([ox, oy, oz]);
        iRow.push([ox * inScale, (oy - 0.016) * 0.88 + 0.016, oz * inScale]);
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
    _noahOpenFaceHairCapCache[variant] = geo;
    return geo;
  }

  function addNoahMaleSideburns(hairGrp, colorHex, hOpt) {
    const sbGeo = (typeof getHeroSideburnGeo === 'function')
      ? getHeroSideburnGeo()
      : new THREE.CylinderGeometry(0.030, 0.020, 0.19, 5);
    const sbOpt = Object.assign({}, hOpt, { castShadow: false });
    const sbL = makeClayPart(sbGeo, colorHex, -0.278, 0.035, 0.055, sbOpt);
    sbL.rotation.set(0.02, 0, 0.03);
    const sbR = makeClayPart(sbGeo, colorHex, 0.278, 0.035, 0.055, sbOpt);
    sbR.rotation.set(0.02, 0, -0.03);
    hairGrp.add(sbL, sbR);
  }

  // 에피소드 1 노아(core.js:5005-5061)의 디자인 요소를 소프트 로우 폴리 다관절 클레이로 구현
  function createNoahHiddenElderMesh() {
    const pal = {
      robe: '#78350f',
      robeShade: '#92400e',
      innerTunic: '#fef3c7',
      innerTunicShade: '#fde68a',
      cloak: '#5c2d0c',
      cloakDark: '#451a03',
      belt: '#b45309',
      buckle: '#facc15',
      skin: '#fed7aa',
      beard: '#f8fafc',
      beardShade: '#e2e8f0',
      eye: '#0f172a',
      brow: '#e2e8f0',
      mouth: '#b9775e',
      staff: '#451a03',
      staffFinial: '#d97706',
      sandal: '#5c2d0c',
      sandalSole: '#3b1806'
    };

    const gRoot = new THREE.Group();
    const hasEp4Rig = (
      typeof createTurnaroundDiscipleLeg === 'function' &&
      typeof createTurnaroundDiscipleArm === 'function' &&
      typeof getPleatedAlineSkirtGeo === 'function' &&
      typeof getAnatomicalUpperTorsoGeo === 'function' &&
      typeof getHeroBoyHeadGeo === 'function' &&
      typeof wrapUpperBodyWithTorsoPivot === 'function' &&
      typeof collectCharacterJointRig === 'function'
    );

    if (hasEp4Rig) {
      const lLeg = createTurnaroundDiscipleLeg(true, pal);
      const rLeg = createTurnaroundDiscipleLeg(false, pal);

      // 고동갈색 A라인 로브 치마 + 앞면 중앙 크림 속튜닉 패널 + 다크브라운 밑단
      const skirtGrp = new THREE.Group();
      skirtGrp.add(
        makeClayPart(getPleatedAlineSkirtGeo(), pal.robe, 0, 0.58, 0, { roughness: 0.88, metalness: 0.02 }),
        makeClayPart(new THREE.CylinderGeometry(0.14, 0.22, 0.84, 6), pal.innerTunic, 0, 0.54, 0.11, { roughness: 0.90, metalness: 0.01, castShadow: false }),
        makeClayPart(new THREE.CylinderGeometry(0.36, 0.43, 0.22, 8), pal.cloak, 0, 0.24, 0, { roughness: 0.90, metalness: 0.02 })
      );
      skirtGrp.children[1].scale.set(0.65, 1.0, 0.55);

      // 상체 로브 + 앞면 크림 속튜닉
      const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0, { roughness: 0.88, metalness: 0.02 });
      const frontTunic = makeClayPart(new THREE.BoxGeometry(0.19, 0.54, 0.09), pal.innerTunic, 0, 1.24, 0.145, { roughness: 0.90, metalness: 0.01, castShadow: false });
      const neck = makeClayPart(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), pal.skin, 0, 1.60, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });

      // 다크브라운 어깨 망토 & 뒷망토
      const mantleGrp = new THREE.Group();
      const shoulderMantle = makeClayPart(new THREE.CylinderGeometry(0.20, 0.37, 0.22, 8), pal.cloak, 0, 1.46, -0.015, { roughness: 0.90, metalness: 0.02 });
      shoulderMantle.scale.set(1.10, 1.0, 0.78);
      const backCape = makeClayPart(new THREE.CylinderGeometry(0.30, 0.41, 0.98, 7, 1, false, Math.PI * 0.55, Math.PI * 0.90), pal.cloakDark, 0, 0.98, -0.08, { roughness: 0.90, metalness: 0.02 });
      backCape.scale.set(1.02, 1.0, 0.78);
      const capePivot = (typeof wrapPivotWithContent === 'function')
        ? wrapPivotWithContent('capePivot', 0, 1.44, -0.14, [backCape])
        : backCape;
      mantleGrp.add(shoulderMantle, capePivot);

      // 황갈색 허리띠 + 황금 버클 + 우측 늘어뜨린 장식띠
      const beltGrp = new THREE.Group();
      const beltRing = makeClayPart(new THREE.CylinderGeometry(0.258, 0.264, 0.11, 10), pal.belt, 0, 0.99, 0, { roughness: 0.84, metalness: 0.05 });
      beltRing.scale.set(1.06, 1.0, 0.76);
      const buckle = makeClayPart(new THREE.BoxGeometry(0.135, 0.125, 0.06), pal.buckle, 0, 0.99, 0.198, { roughness: 0.42, metalness: 0.35, castShadow: false });
      const sashHang = makeClayPart(new THREE.BoxGeometry(0.11, 0.34, 0.05), pal.belt, 0.12, 0.79, 0.195, { roughness: 0.86, metalness: 0.04, castShadow: false });
      sashHang.rotation.z = -0.08;
      beltGrp.add(beltRing, buckle, sashHang);

      // 양팔 (어깨·팔꿈치·손목 피벗 포함) + 오른손(rArm, x=+0.275)에 나무 지팡이 & 호박금빛 꼭대기 장식
      const lArm = createTurnaroundDiscipleArm(true, pal);
      const rArm = createTurnaroundDiscipleArm(false, pal);
      // 팔 소매 끝 다크브라운 커프스 강조
      [lArm, rArm].forEach(arm => {
        const ep = arm.getObjectByName('elbowPivot');
        if (ep) {
          ep.add(makeClayPart(new THREE.CylinderGeometry(0.19, 0.21, 0.08, 8), pal.cloak, 0, -0.225, 0, { roughness: 0.88, metalness: 0.02, castShadow: false }));
        }
      });

      const rGrip = rArm.getObjectByName('gripPoint');
      if (rGrip) {
        const staffGrp = new THREE.Group();
        staffGrp.rotation.x = 0.24;
        const shaft = makeClayPart(new THREE.CylinderGeometry(0.032, 0.026, 1.95, 7), pal.staff, 0, 0.08, 0.02, { roughness: 0.90, metalness: 0.02 });
        const finial = makeClayPart(new THREE.OctahedronGeometry(0.085, 0), pal.staffFinial, 0, 1.08, 0.02, { roughness: 0.48, metalness: 0.25 });
        const collar = makeClayPart(new THREE.CylinderGeometry(0.046, 0.040, 0.07, 7), pal.buckle, 0, 0.98, 0.02, { roughness: 0.45, metalness: 0.30, castShadow: false });
        staffGrp.add(shaft, collar, finial);
        rGrip.add(staffGrp);
      }

      // 머리 + 은백색 머리카락 + 황갈색 머리띠 + 풍성한 흰 수염
      const head = new THREE.Group();
      head.name = 'headPivot';
      head.position.set(0, 1.88, 0);
      const faceMesh = makeClayPart(getHeroBoyHeadGeo(), pal.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
      faceMesh.name = 'headBase';

      const eyeOpt = { roughness: 0.48, metalness: 0.05, castShadow: false };
      const eyeL = makeClayPart(getHeroEyeGeo(), pal.eye, -0.098, -0.020, 0.243, eyeOpt);
      eyeL.rotation.y = -0.11;
      const eyeR = makeClayPart(getHeroEyeGeo(), pal.eye, 0.098, -0.020, 0.243, eyeOpt);
      eyeR.rotation.y = 0.11;
      const browL = makeClayPart(getHeroBrowGeo(true), pal.brow, -0.102, 0.066, 0.244, { roughness: 0.86, metalness: 0.02, castShadow: false });
      browL.rotation.y = -0.11;
      const browR = makeClayPart(getHeroBrowGeo(false), pal.brow, 0.102, 0.066, 0.244, { roughness: 0.86, metalness: 0.02, castShadow: false });
      browR.rotation.y = 0.11;
      const nose = makeClayPart(getSculptedNoseGeo(false), pal.skin, 0, -0.058, 0.249, { roughness: 0.84, metalness: 0.02, castShadow: false });
      nose.scale.set(0.84, 0.72, 0.68);
      const smile = makeClayPart(getHeroSmileGeo(), pal.mouth, 0, -0.128, 0.236, { roughness: 0.78, metalness: 0.02, castShadow: false });
      smile.rotation.x = 0.26;
      const earL = makeClayPart(getSculptedEarGeo(true), pal.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
      const earR = makeClayPart(getSculptedEarGeo(false), pal.skin, 0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });

      // 은백색 오픈-페이스 헤어 캡 + 풍성한 옆/뒷머리 + 구레나룻 + 황갈색 헤어라인 머리띠
      const hairGrp = new THREE.Group();
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('male_clean'), pal.beard, 0, 0, 0, { roughness: 0.88, metalness: 0.02 });
      const backHair = makeClayPart(new THREE.CylinderGeometry(0.27, 0.30, 0.32, 8), pal.beardShade, 0, -0.05, -0.105, { roughness: 0.88, metalness: 0.02 });
      backHair.scale.set(1.04, 1.0, 0.80);
      const bandTorus = makeClayPart(new THREE.TorusGeometry(0.308, 0.025, 6, 16), pal.belt, 0, 0.155, -0.014, { roughness: 0.84, metalness: 0.04, castShadow: false });
      bandTorus.rotation.x = Math.PI * 0.5 - 0.12;
      bandTorus.scale.set(1.03, 0.93, 1.0);
      hairGrp.add(cap, backHair, bandTorus);
      addNoahMaleSideburns(hairGrp, pal.beardShade, { roughness: 0.88, metalness: 0.02 });

      // 풍성한 은백색 턱수염 & 콧수염
      const beardGrp = new THREE.Group();
      const mainBeard = makeClayPart(new THREE.DodecahedronGeometry(0.215, 0), pal.beard, 0, -0.245, 0.145, { roughness: 0.88, metalness: 0.02 });
      mainBeard.scale.set(1.08, 1.15, 0.72);
      const chinBeard = makeClayPart(new THREE.ConeGeometry(0.155, 0.26, 6), pal.beardShade, 0, -0.365, 0.145, { roughness: 0.88, metalness: 0.02 });
      chinBeard.rotation.x = Math.PI;
      const sideBeardL = makeClayPart(new THREE.DodecahedronGeometry(0.115, 0), pal.beardShade, -0.175, -0.145, 0.13, { roughness: 0.88, metalness: 0.02, castShadow: false });
      const sideBeardR = makeClayPart(new THREE.DodecahedronGeometry(0.115, 0), pal.beardShade, 0.175, -0.145, 0.13, { roughness: 0.88, metalness: 0.02, castShadow: false });
      const stache = makeClayPart(new THREE.BoxGeometry(0.23, 0.055, 0.08), pal.beard, 0, -0.098, 0.235, { roughness: 0.88, metalness: 0.02, castShadow: false });
      beardGrp.add(mainBeard, chinBeard, sideBeardL, sideBeardR, stache);

      head.add(faceMesh, eyeL, eyeR, browL, browR, nose, smile, earL, earR, hairGrp, beardGrp);

      gRoot.add(lLeg, rLeg, skirtGrp);
      wrapUpperBodyWithTorsoPivot(gRoot, [bodice, frontTunic, neck, mantleGrp, beltGrp, lArm, rArm, head]);
      gRoot.userData = collectCharacterJointRig(gRoot, {
        walkPhase: 0.3,
        isNoahElder: true
      });
      gRoot.scale.setScalar(1.06);
      return gRoot;
    }

    // 폴백: 기본 소프트 로우 폴리 노인
    const fallback = (typeof createLowPolyPersonMesh === 'function')
      ? createLowPolyPersonMesh('shepherd', 0)
      : new THREE.Group();
    return fallback;
  }

  // 마을 '귀 기울이는 할아버지' 전용 백발 할아버지 캐릭터 빌더 (노아와 구별되는 은백발·백수염·청회색 로브·굽은 지팡이)
  function createNoahHiddenVillageElderMesh(idx = 8) {
    const pal = {
      robe: '#475b70',
      robeShade: '#364759',
      innerTunic: '#f3ebd8',
      shawl: '#efe6d5',
      stripe1: '#64748b',
      stripe2: '#9a7b4f',
      belt: '#8b6b4a',
      beltSub: '#6e5236',
      skin: '#efd0b6',
      hair: '#f1f5f9',
      hairShade: '#e2e8f0',
      beard: '#f8fafc',
      beardShade: '#e2e8f0',
      brow: '#e5e7eb',
      cane: '#7c5130',
      caneDark: '#5b391e',
      sandal: '#4a2f1d',
      sandalSole: '#331f12'
    };

    const gRoot = new THREE.Group();
    const hasVillageElderRig = (
      typeof createTurnaroundDiscipleLeg === 'function' &&
      typeof createTurnaroundDiscipleArm === 'function' &&
      typeof getPleatedAlineSkirtGeo === 'function' &&
      typeof getAnatomicalUpperTorsoGeo === 'function' &&
      typeof getSoftLowPolyHeadGeo === 'function' &&
      typeof createSoftFacialFeaturesGroup === 'function' &&
      typeof createSoftMaleHairGroup === 'function' &&
      typeof createSoftLowPolyBeardGroup === 'function' &&
      typeof wrapUpperBodyWithTorsoPivot === 'function' &&
      typeof collectCharacterJointRig === 'function'
    );

    if (hasVillageElderRig) {
      const lLeg = createTurnaroundDiscipleLeg(true, pal);
      const rLeg = createTurnaroundDiscipleLeg(false, pal);

      const skirtMesh = makeClayPart(getPleatedAlineSkirtGeo(), pal.robe, 0, 0.58, 0, { roughness: 0.88, metalness: 0.02 });
      const bodiceMesh = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0, { roughness: 0.88, metalness: 0.02 });
      const frontTunic = makeClayPart(new THREE.BoxGeometry(0.16, 0.44, 0.08), pal.innerTunic, 0, 1.26, 0.145, { roughness: 0.90, metalness: 0.01, castShadow: false });
      const neck = makeClayPart(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 8), pal.skin, 0, 1.62, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });

      const mantleGrp = (typeof createCleanIsraeliteMantleGroup === 'function')
        ? createCleanIsraeliteMantleGroup(pal.shawl, pal.stripe1, pal.stripe2, false)
        : makeClayPart(new THREE.CylinderGeometry(0.19, 0.35, 0.22, 8), pal.shawl, 0, 1.46, -0.01, { roughness: 0.88, metalness: 0.02 });
      const beltGrp = (typeof createEllipticalDoubleRopeBelt === 'function')
        ? createEllipticalDoubleRopeBelt(pal.belt, pal.beltSub, true)
        : makeClayPart(new THREE.CylinderGeometry(0.24, 0.25, 0.09, 8), pal.belt, 0, 0.98, 0, { roughness: 0.86, metalness: 0.03 });

      const lArm = createTurnaroundDiscipleArm(true, pal);
      const rArm = createTurnaroundDiscipleArm(false, pal);
      const rGrip = rArm.getObjectByName('gripPoint');
      if (rGrip) {
        const caneGrp = new THREE.Group();
        caneGrp.rotation.x = 0.22;
        const shaft = makeClayPart(new THREE.CylinderGeometry(0.028, 0.022, 1.32, 6), pal.cane, 0, -0.34, 0.02, { roughness: 0.88, metalness: 0.02 });
        const hook = makeClayPart(new THREE.TorusGeometry(0.085, 0.025, 6, 10, Math.PI * 1.15), pal.caneDark, 0, 0.31, -0.065, { roughness: 0.86, metalness: 0.03 });
        hook.rotation.y = Math.PI * 0.5;
        const tip = makeClayPart(new THREE.CylinderGeometry(0.020, 0.016, 0.06, 6), pal.caneDark, 0, -1.00, 0.02, { roughness: 0.90, metalness: 0.02, castShadow: false });
        caneGrp.add(shaft, hook, tip);
        rGrip.add(caneGrp);
      }

      const head = new THREE.Group();
      head.name = 'headPivot';
      head.position.set(0, 1.92, 0);

      const faceMesh = makeClayPart(getSoftLowPolyHeadGeo(false, false), pal.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
      faceMesh.name = 'headBase';
      const facialFeatures = createSoftFacialFeaturesGroup(pal.skin, pal.hair, false, false, pal.brow);
      head.add(faceMesh, facialFeatures);

      if (typeof getSculptedEarGeo === 'function') {
        const earL = makeClayPart(getSculptedEarGeo(true), pal.skin, -0.236, -0.008, -0.012, { roughness: 0.84, metalness: 0.02, castShadow: false });
        const earR = makeClayPart(getSculptedEarGeo(false), pal.skin, 0.236, -0.008, -0.012, { roughness: 0.84, metalness: 0.02, castShadow: false });
        earL.name = 'ear';
        earR.name = 'ear';
        head.add(earL, earR);
      }

      const hairGrp = createSoftMaleHairGroup(pal.hair, 1);
      const backHairFill = makeClayPart(new THREE.CylinderGeometry(0.245, 0.270, 0.20, 8), pal.hairShade, 0, -0.05, -0.095, { roughness: 0.88, metalness: 0.02 });
      backHairFill.scale.set(1.02, 1.0, 0.78);
      head.add(hairGrp, backHairFill);

      const beardGrp = createSoftLowPolyBeardGroup('full', pal.beard, false);
      const chinTuft = makeClayPart(new THREE.DodecahedronGeometry(0.145, 0), pal.beardShade, 0, -0.245, 0.148, { roughness: 0.88, metalness: 0.02 });
      chinTuft.scale.set(0.95, 1.08, 0.72);
      head.add(beardGrp, chinTuft);

      gRoot.add(lLeg, rLeg, skirtMesh);
      wrapUpperBodyWithTorsoPivot(gRoot, [bodiceMesh, frontTunic, neck, mantleGrp, beltGrp, lArm, rArm, head]);
      gRoot.userData = collectCharacterJointRig(gRoot, {
        walkPhase: idx * 0.9,
        isVillageElder: true
      });
      gRoot.scale.setScalar(0.95);
      return gRoot;
    }

    return (typeof createLowPolyPersonMesh === 'function')
      ? createLowPolyPersonMesh('villager', idx)
      : new THREE.Group();
  }

  // -----------------------------------------------------------------------
  // 3-1. 노아의 가족 7명 전용 소프트 로우 폴리곤(고대 메소포타미아 장인 가족) 빌더
  // - EP4 제자(peter/james/john) 및 마을 여성 프리셋 재사용 완전 제거
  // - applyMiracleNpcLimbAnimation 및 rGrip/torsoPivot 도구 부착 100% 호환
  // -----------------------------------------------------------------------
  const NOAH_FAMILY_SPECS = {
    wife: {
      gender: 'f', scale: 0.96, torsoWidth: 0.98,
      sleeveStyle: 'fitted_long', footwearStyle: 'woven_slipper',
      dress: '#efe5d1', dressHem: '#5d2a3d', shawl: '#6b3248', trim: '#d4a24c',
      belt: '#a3513a', beltSub: '#7a3827',
      skin: '#efd0b6', hair: '#40312b', hairStreak: '#cbd5e1', brow: '#3a2d27',
      eye: '#1c1512', mouth: '#b9775e',
      shoe: '#6e452a', shoeSole: '#432715', scarf: '#6b3248'
    },
    shem: {
      gender: 'm', scale: 1.03, torsoWidth: 1.03,
      sleeveStyle: 'rolled_short', footwearStyle: 'work_sandal',
      tunic: '#4e6346', tunicShade: '#3d4f36', apron: '#7b4826', apronDark: '#5b3319',
      belt: '#4a2b14', trim: '#d4a24c', bracer: '#6e4124', bracerTrim: '#4f2c16',
      skin: '#edc4a2', hair: '#3b281d', beard: '#312016', brow: '#352318',
      eye: '#1c1512', mouth: '#b4745c',
      sandal: '#5c381f', sandalSole: '#3a2212'
    },
    ham: {
      gender: 'm', scale: 1.04, torsoWidth: 1.07,
      sleeveStyle: 'sleeveless_vest', footwearStyle: 'lace_boot',
      tunic: '#e8dcc4', vest: '#9c5324', vestTrim: '#5e2e11', kilt: '#5c4a32', kiltShade: '#473825',
      belt: '#4a2c16', trim: '#d4a24c', headband: '#a63c2e', wrap: '#7c5334',
      skin: '#dfb08a', hair: '#231b18', beard: '#1d1613', brow: '#221a17',
      eye: '#171210', mouth: '#a66650',
      boot: '#4f311d', bootSole: '#2f1c10'
    },
    japheth: {
      gender: 'm', scale: 0.98, torsoWidth: 0.99,
      sleeveStyle: 'tunic_short', footwearStyle: 'work_sandal',
      tunic: '#345c6e', tunicShade: '#244250', trim: '#d9c49d', accent: '#d4a24c',
      strap: '#8b5a2b', pouch: '#754720', pouchFlap: '#9d6836',
      belt: '#5b3a20',
      skin: '#f2cfb2', hair: '#6b4228', beard: null, brow: '#59361f',
      eye: '#1d1612', mouth: '#bb7861',
      sandal: '#5b3820', sandalSole: '#392112'
    },
    dil_1: {
      gender: 'f', scale: 0.95, torsoWidth: 0.98,
      sleeveStyle: 'mid_drape', footwearStyle: 'woven_slipper',
      dress: '#c78836', dressHem: '#9a6420', apron: '#efe7d4', trim: '#8c4a27',
      belt: '#8c4a27', headband: '#8c4a27', bead: '#2a9d8f',
      skin: '#f0ccb0', hair: '#2f211b', brow: '#2b1e18',
      eye: '#1b1411', mouth: '#bd7662',
      shoe: '#6e452a', shoeSole: '#432715'
    },
    dil_2: {
      gender: 'f', scale: 0.96, torsoWidth: 0.99,
      sleeveStyle: 'mid_drape', footwearStyle: 'woven_slipper',
      dress: '#5c7858', dressHem: '#486144', sash: '#c98e3a', trim: '#e0b363',
      belt: '#b07628', ribbon: '#f2e8d2',
      skin: '#ecc29f', hair: '#543524', brow: '#4a2e1f',
      eye: '#1b1411', mouth: '#ba725e',
      shoe: '#654026', shoeSole: '#3e2514'
    },
    dil_3: {
      gender: 'f', scale: 0.94, torsoWidth: 0.97,
      sleeveStyle: 'mid_drape', footwearStyle: 'woven_slipper',
      dress: '#b86357', dressHem: '#964b40', cape: '#f2e8d2', trim: '#3b6978',
      belt: '#8f5b3c', kerchief: '#f2e8d2',
      skin: '#f3d2b6', hair: '#3b261d', brow: '#332018',
      eye: '#1b1411', mouth: '#c27968',
      shoe: '#6c442a', shoeSole: '#422716'
    }
  };

  function createNoahFamilyArtisanArm(isLeft, pal, sleeveStyle) {
    const side = isLeft ? -1 : 1;
    const armGrp = new THREE.Group();
    armGrp.name = isLeft ? 'lArm' : 'rArm';
    armGrp.position.set(side * 0.275, 1.42, 0.0);

    const upperPivot = new THREE.Group();
    upperPivot.rotation.z = side * 0.18;

    const cOpt = { roughness: 0.88, metalness: 0.02 };
    const sOpt = { roughness: 0.84, metalness: 0.02 };
    const lOpt = { roughness: 0.80, metalness: 0.05 };

    const shCol = pal.tunic || pal.dress || '#e8dcc4';
    const cuffCol = pal.trim || pal.vestTrim || pal.dressHem || shCol;

    const elbowPivot = new THREE.Group();
    elbowPivot.name = 'elbowPivot';
    elbowPivot.position.set(0, -0.245, 0);
    elbowPivot.rotation.z = -side * 0.08;

    let wristLocalY = -0.260;

    if (sleeveStyle === 'rolled_short') {
      // 큰아들 셈: 걷어 올린 작업 반팔 + 맨팔뚝 + 가죽 손목 아대
      const shCap = makeClayPart(new THREE.DodecahedronGeometry(0.095, 0), shCol, 0, 0.0, 0, cOpt);
      shCap.scale.set(0.92, 0.80, 0.90);
      const sleeve = makeClayPart(new THREE.CylinderGeometry(0.086, 0.096, 0.22, 8), shCol, 0, -0.105, 0, cOpt);
      const roll = makeClayPart(new THREE.TorusGeometry(0.090, 0.022, 5, 10), pal.tunicShade || shCol, 0, -0.205, 0, { roughness: 0.88, metalness: 0.02, castShadow: false });
      roll.rotation.x = Math.PI * 0.5;
      upperPivot.add(shCap, sleeve, roll);

      const elbowCap = makeClayPart(new THREE.DodecahedronGeometry(0.064, 0), pal.skin, 0, 0, 0, { ...sOpt, castShadow: false });
      const bareArm = makeClayPart(new THREE.CylinderGeometry(0.072, 0.058, 0.26, 8), pal.skin, 0, -0.125, 0, sOpt);
      const bracer = makeClayPart(new THREE.CylinderGeometry(0.068, 0.062, 0.11, 8), pal.bracer || '#6e4124', 0, -0.185, 0, lOpt);
      const bTop = makeClayPart(new THREE.CylinderGeometry(0.071, 0.070, 0.018, 8), pal.bracerTrim || '#4f2c16', 0, -0.135, 0, { ...lOpt, castShadow: false });
      const bBot = makeClayPart(new THREE.CylinderGeometry(0.064, 0.063, 0.018, 8), pal.bracerTrim || '#4f2c16', 0, -0.235, 0, { ...lOpt, castShadow: false });
      elbowPivot.add(elbowCap, bareArm, bracer, bTop, bBot);
      wristLocalY = -0.255;
    } else if (sleeveStyle === 'sleeveless_vest') {
      // 둘째 아들 함: 짧은 크림 속소매 + 탄탄한 맨팔 + 가죽·밧줄 손목 감개
      const shCap = makeClayPart(new THREE.DodecahedronGeometry(0.092, 0), shCol, 0, 0.0, 0, cOpt);
      shCap.scale.set(0.92, 0.80, 0.90);
      const capSleeve = makeClayPart(new THREE.CylinderGeometry(0.088, 0.094, 0.13, 8), shCol, 0, -0.055, 0, cOpt);
      const upperArm = makeClayPart(new THREE.CylinderGeometry(0.082, 0.076, 0.16, 8), pal.skin, 0, -0.165, 0, sOpt);
      upperPivot.add(shCap, capSleeve, upperArm);

      const elbowCap = makeClayPart(new THREE.DodecahedronGeometry(0.070, 0), pal.skin, 0, 0, 0, { ...sOpt, castShadow: false });
      const bareArm = makeClayPart(new THREE.CylinderGeometry(0.078, 0.062, 0.26, 8), pal.skin, 0, -0.125, 0, sOpt);
      const wrap1 = makeClayPart(new THREE.TorusGeometry(0.066, 0.014, 5, 9), pal.wrap || '#7c5334', 0, -0.165, 0, { ...lOpt, castShadow: false });
      wrap1.rotation.x = Math.PI * 0.5;
      const wrap2 = makeClayPart(new THREE.TorusGeometry(0.063, 0.014, 5, 9), pal.vestTrim || '#5e2e11', 0, -0.205, 0, { ...lOpt, castShadow: false });
      wrap2.rotation.x = Math.PI * 0.5;
      elbowPivot.add(elbowCap, bareArm, wrap1, wrap2);
      wristLocalY = -0.255;
    } else if (sleeveStyle === 'tunic_short') {
      // 막내아들 야벳: 깔끔한 반팔 튜닉 소매 + 직조 테두리 띠 + 맨팔
      const shCap = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), shCol, 0, 0.0, 0, cOpt);
      shCap.scale.set(0.90, 0.80, 0.88);
      const sleeve = makeClayPart(new THREE.CylinderGeometry(0.080, 0.094, 0.21, 8), shCol, 0, -0.10, 0, cOpt);
      const hemBand = makeClayPart(new THREE.CylinderGeometry(0.093, 0.097, 0.036, 8), cuffCol, 0, -0.195, 0, { roughness: 0.86, metalness: 0.03, castShadow: false });
      upperPivot.add(shCap, sleeve, hemBand);

      const elbowCap = makeClayPart(new THREE.DodecahedronGeometry(0.060, 0), pal.skin, 0, 0, 0, { ...sOpt, castShadow: false });
      const bareArm = makeClayPart(new THREE.CylinderGeometry(0.066, 0.054, 0.26, 8), pal.skin, 0, -0.125, 0, sOpt);
      elbowPivot.add(elbowCap, bareArm);
      wristLocalY = -0.255;
    } else if (sleeveStyle === 'fitted_long') {
      // 노아의 아내: 차분하게 맞춘 긴 린넨 소매 + 금빛 자수 커프스
      const shCap = makeClayPart(new THREE.DodecahedronGeometry(0.086, 0), pal.shawl || shCol, 0, 0.0, 0, cOpt);
      shCap.scale.set(0.92, 0.80, 0.90);
      const upperSleeve = makeClayPart(new THREE.CylinderGeometry(0.078, 0.082, 0.24, 8), shCol, 0, -0.115, 0, cOpt);
      upperPivot.add(shCap, upperSleeve);

      const elbowCap = makeClayPart(new THREE.DodecahedronGeometry(0.068, 0), shCol, 0, 0, 0, { ...cOpt, castShadow: false });
      const lowerSleeve = makeClayPart(new THREE.CylinderGeometry(0.080, 0.070, 0.23, 8), shCol, 0, -0.11, 0, cOpt);
      const cuff = makeClayPart(new THREE.CylinderGeometry(0.073, 0.076, 0.042, 8), pal.shawl || '#6b3248', 0, -0.21, 0, { ...cOpt, castShadow: false });
      const goldRim = makeClayPart(new THREE.TorusGeometry(0.074, 0.010, 5, 9), pal.trim || '#d4a24c', 0, -0.228, 0, { roughness: 0.55, metalness: 0.25, castShadow: false });
      goldRim.rotation.x = Math.PI * 0.5;
      const wristSkin = makeClayPart(new THREE.CylinderGeometry(0.052, 0.048, 0.048, 7), pal.skin, 0, -0.245, 0, { ...sOpt, castShadow: false });
      elbowPivot.add(elbowCap, lowerSleeve, cuff, goldRim, wristSkin);
      wristLocalY = -0.262;
    } else {
      // 세 며느리: 일하기 편한 3/4 테이퍼 작업 소매 + 배색 커프스 + 맨손목
      const shCap = makeClayPart(new THREE.DodecahedronGeometry(0.084, 0), shCol, 0, 0.0, 0, cOpt);
      shCap.scale.set(0.90, 0.80, 0.88);
      const upperSleeve = makeClayPart(new THREE.CylinderGeometry(0.076, 0.086, 0.23, 8), shCol, 0, -0.11, 0, cOpt);
      upperPivot.add(shCap, upperSleeve);

      const elbowCap = makeClayPart(new THREE.DodecahedronGeometry(0.068, 0), shCol, 0, 0, 0, { ...cOpt, castShadow: false });
      const lowerSleeve = makeClayPart(new THREE.CylinderGeometry(0.084, 0.076, 0.13, 8), shCol, 0, -0.06, 0, cOpt);
      const cuff = makeClayPart(new THREE.CylinderGeometry(0.078, 0.082, 0.036, 8), cuffCol, 0, -0.13, 0, { ...cOpt, castShadow: false });
      const bareWrist = makeClayPart(new THREE.CylinderGeometry(0.058, 0.048, 0.13, 7), pal.skin, 0, -0.195, 0, sOpt);
      elbowPivot.add(elbowCap, lowerSleeve, cuff, bareWrist);
      wristLocalY = -0.258;
    }

    const palm = makeClayPart(new THREE.CylinderGeometry(0.056, 0.050, 0.086, 6), pal.skin, 0, wristLocalY - 0.044, 0.010, sOpt);
    palm.scale.set(0.86, 1.0, 1.02);
    const fingersGeo = (typeof getZacchaeusFingersGeo === 'function')
      ? getZacchaeusFingersGeo(isLeft)
      : new THREE.BoxGeometry(0.048, 0.070, 0.070);
    const fingers = makeClayPart(fingersGeo, pal.skin, 0, wristLocalY - 0.078, 0.012, sOpt);
    const thumb = makeClayPart(new THREE.CylinderGeometry(0.017, 0.022, 0.062, 6), pal.skin, -side * 0.044, wristLocalY - 0.054, 0.046, { ...sOpt, castShadow: false });
    thumb.rotation.x = 0.28;
    thumb.rotation.z = side * 0.16;

    const gripPoint = new THREE.Object3D();
    gripPoint.name = 'gripPoint';
    gripPoint.position.set(0, wristLocalY - 0.052, 0.014);

    const wristParts = [palm, fingers, thumb, gripPoint];
    if (typeof wrapWristPivot === 'function') {
      elbowPivot.add(wrapWristPivot(wristLocalY, wristParts));
    } else {
      wristParts.forEach(wp => elbowPivot.add(wp));
    }
    upperPivot.add(elbowPivot);
    armGrp.add(upperPivot);
    return armGrp;
  }

  function createNoahFamilyLeg(isLeft, pal, footwearStyle) {
    const legGrp = new THREE.Group();
    legGrp.name = isLeft ? 'lLeg' : 'rLeg';
    legGrp.position.set(isLeft ? -0.140 : 0.140, 0.72, 0);

    const skinOpt = { roughness: 0.84, metalness: 0.02 };
    const strapOpt = { roughness: 0.80, metalness: 0.05 };
    const soleOpt = { roughness: 0.88, metalness: 0.04 };

    const thigh = makeClayPart(new THREE.CylinderGeometry(0.076, 0.066, 0.34, 8), pal.skin, 0, -0.17, 0, skinOpt);
    const kneePivot = new THREE.Group();
    kneePivot.name = 'kneePivot';
    kneePivot.position.set(0, -0.32, 0);

    const kneeCap = makeClayPart(new THREE.DodecahedronGeometry(0.062, 0), pal.skin, 0, 0, 0.004, { ...skinOpt, castShadow: false });
    kneeCap.scale.set(0.96, 0.90, 0.96);
    const shin = makeClayPart(new THREE.CylinderGeometry(0.066, 0.058, 0.31, 8), pal.skin, 0, -0.135, 0, skinOpt);

    let ankleParts = [];
    if (footwearStyle === 'lace_boot') {
      const bootCol = pal.boot || '#4f311d';
      const soleCol = pal.bootSole || '#2f1c10';
      const bootUpper = makeClayPart(new THREE.CylinderGeometry(0.074, 0.068, 0.19, 8), bootCol, 0, -0.205, 0, strapOpt);
      const bootCuff = makeClayPart(new THREE.TorusGeometry(0.074, 0.015, 5, 10), pal.trim || '#d4a24c', 0, -0.115, 0, { roughness: 0.76, metalness: 0.08, castShadow: false });
      bootCuff.rotation.x = Math.PI * 0.5;
      const footGeo = (typeof getSoftSlipperUpperGeo === 'function')
        ? getSoftSlipperUpperGeo()
        : new THREE.BoxGeometry(0.14, 0.09, 0.25);
      const soleGeo = (typeof getHeroSandalSoleGeo === 'function')
        ? getHeroSandalSoleGeo()
        : new THREE.BoxGeometry(0.15, 0.044, 0.28);
      const foot = makeClayPart(footGeo, bootCol, 0, -0.312, 0.048, strapOpt);
      const sole = makeClayPart(soleGeo, soleCol, 0, -0.378, 0.048, soleOpt);
      kneePivot.add(bootUpper, bootCuff);
      ankleParts = [foot, sole];
    } else if (footwearStyle === 'woven_slipper') {
      const shoeCol = pal.shoe || '#6e452a';
      const soleCol = pal.shoeSole || '#432715';
      const slipperGeo = (typeof getSoftSlipperUpperGeo === 'function')
        ? getSoftSlipperUpperGeo()
        : new THREE.BoxGeometry(0.13, 0.08, 0.24);
      const soleGeo = (typeof getHeroSandalSoleGeo === 'function')
        ? getHeroSandalSoleGeo()
        : new THREE.BoxGeometry(0.14, 0.044, 0.26);
      const slipper = makeClayPart(slipperGeo, shoeCol, 0, -0.312, 0.048, strapOpt);
      const sole = makeClayPart(soleGeo, soleCol, 0, -0.378, 0.048, soleOpt);
      const collar = makeClayPart(new THREE.TorusGeometry(0.062, 0.013, 5, 10), pal.trim || shoeCol, 0, -0.280, 0.006, { roughness: 0.78, metalness: 0.05, castShadow: false });
      collar.rotation.x = Math.PI * 0.5;
      ankleParts = [slipper, sole, collar];
    } else {
      const sandalCol = pal.sandal || '#5c381f';
      const soleCol = pal.sandalSole || '#3a2212';
      const footGeo = (typeof getZacchaeusFootGeo === 'function')
        ? getZacchaeusFootGeo()
        : new THREE.BoxGeometry(0.12, 0.08, 0.24);
      const soleGeo = (typeof getZacchaeusSandalSoleGeo === 'function')
        ? getZacchaeusSandalSoleGeo()
        : new THREE.BoxGeometry(0.14, 0.044, 0.27);
      const foot = makeClayPart(footGeo, pal.skin, 0, -0.312, 0.048, skinOpt);
      const sole = makeClayPart(soleGeo, soleCol, 0, -0.378, 0.048, soleOpt);
      const ankleWrap = makeClayPart(new THREE.TorusGeometry(0.065, 0.012, 5, 10), sandalCol, 0, -0.252, 0, { ...strapOpt, castShadow: false });
      ankleWrap.rotation.x = Math.PI * 0.5;
      ankleParts = [foot, sole, ankleWrap];
      if (typeof getZacchaeusArchStrapGeo === 'function') {
        const foreStrap = makeClayPart(getZacchaeusArchStrapGeo(0.082, 0.024, -0.022, 0.046, 0.015), sandalCol, 0, -0.332, 0.164, { ...strapOpt, castShadow: false });
        foreStrap.rotation.x = 0.24;
        const midStrap = makeClayPart(getZacchaeusArchStrapGeo(0.074, 0.044, -0.024, 0.048, 0.015), sandalCol, 0, -0.312, 0.068, { ...strapOpt, castShadow: false });
        midStrap.rotation.x = 0.14;
        ankleParts.push(foreStrap, midStrap);
      }
    }

    if (typeof wrapAnklePivot === 'function') {
      kneePivot.add(kneeCap, shin, wrapAnklePivot(ankleParts));
    } else {
      kneePivot.add(kneeCap, shin);
      ankleParts.forEach(ap => kneePivot.add(ap));
    }
    legGrp.add(thigh, kneePivot);
    return legGrp;
  }

  function createNoahFamilyHead(memberId, pal) {
    const isFemale = (pal.gender === 'f');
    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, isFemale ? 1.90 : 1.88, 0);

    const hOpt = { roughness: 0.88, metalness: 0.02 };
    const sOpt = { roughness: 0.84, metalness: 0.02, castShadow: false };

    if (!isFemale && typeof getHeroBoyHeadGeo === 'function') {
      const faceMesh = makeClayPart(getHeroBoyHeadGeo(), pal.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
      faceMesh.name = 'headBase';
      const eyeOpt = { roughness: 0.48, metalness: 0.05, castShadow: false };
      const eyeL = makeClayPart(getHeroEyeGeo(), pal.eye, -0.098, -0.024, 0.243, eyeOpt);
      eyeL.rotation.y = -0.11;
      const eyeR = makeClayPart(getHeroEyeGeo(), pal.eye, 0.098, -0.024, 0.243, eyeOpt);
      eyeR.rotation.y = 0.11;
      const browL = makeClayPart(getHeroBrowGeo(true), pal.brow, -0.102, 0.064, 0.244, { roughness: 0.86, metalness: 0.02, castShadow: false });
      browL.rotation.y = -0.11;
      const browR = makeClayPart(getHeroBrowGeo(false), pal.brow, 0.102, 0.064, 0.244, { roughness: 0.86, metalness: 0.02, castShadow: false });
      browR.rotation.y = 0.11;
      const nose = makeClayPart(getSculptedNoseGeo(false), pal.skin, 0, -0.062, 0.249, sOpt);
      nose.scale.set(0.82, 0.70, 0.66);
      const smile = makeClayPart(getHeroSmileGeo(), pal.mouth, 0, -0.132, 0.236, { roughness: 0.78, metalness: 0.02, castShadow: false });
      smile.rotation.x = 0.26;
      const earL = makeClayPart(getSculptedEarGeo(true), pal.skin, -0.282, -0.042, -0.018, sOpt);
      const earR = makeClayPart(getSculptedEarGeo(false), pal.skin, 0.282, -0.042, -0.018, sOpt);
      head.add(faceMesh, eyeL, eyeR, browL, browR, nose, smile, earL, earR);
    } else if (typeof getSoftLowPolyHeadGeo === 'function' && typeof createSoftFacialFeaturesGroup === 'function') {
      const faceMesh = makeClayPart(getSoftLowPolyHeadGeo(false, true), pal.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
      faceMesh.name = 'headBase';
      const facialFeatures = createSoftFacialFeaturesGroup(pal.skin, pal.hair, true, false, pal.brow);
      head.add(faceMesh, facialFeatures);
      if (typeof getSculptedEarGeo === 'function' && memberId !== 'wife') {
        head.add(
          makeClayPart(getSculptedEarGeo(true), pal.skin, -0.234, -0.010, -0.012, sOpt),
          makeClayPart(getSculptedEarGeo(false), pal.skin, 0.234, -0.010, -0.012, sOpt)
        );
      }
    } else {
      const faceMesh = makeClayPart(new THREE.IcosahedronGeometry(0.25, 1), pal.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
      faceMesh.name = 'headBase';
      head.add(faceMesh);
    }

    const hairGrp = new THREE.Group();
    if (memberId === 'wife') {
      // 노아의 아내: 은빛 새치 섞인 다크 브라운 오픈-페이스 헤어 + 5:5 관자놀이 앞머리 + 낮은 쪽머리 + 청동 머리띠 + 반두건
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('female_parted'), pal.hair, 0, 0, 0, hOpt);
      const streakL = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hairStreak, -0.232, 0.095, 0.100, { ...hOpt, castShadow: false });
      streakL.scale.set(0.54, 1.10, 0.78);
      const streakR = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hairStreak, 0.232, 0.095, 0.100, { ...hOpt, castShadow: false });
      streakR.scale.set(0.54, 1.10, 0.78);
      const bangsL = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hair, -0.145, 0.200, 0.185, { ...hOpt, castShadow: false });
      bangsL.scale.set(1.05, 0.48, 0.62);
      bangsL.rotation.z = 0.45;
      const bangsR = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hair, 0.145, 0.200, 0.185, { ...hOpt, castShadow: false });
      bangsR.scale.set(1.05, 0.48, 0.62);
      bangsR.rotation.z = -0.45;
      const lowBun = makeClayPart(new THREE.IcosahedronGeometry(0.145, 0), pal.hair, 0, -0.105, -0.285, hOpt);
      lowBun.scale.set(1.16, 0.92, 0.85);
      const scarfBack = makeClayPart(new THREE.CylinderGeometry(0.282, 0.345, 0.30, 9, 1, false, Math.PI * 0.42, Math.PI * 1.16), pal.scarf, 0, 0.03, -0.055, hOpt);
      scarfBack.scale.set(1.04, 1.0, 0.98);
      const band = makeClayPart(new THREE.TorusGeometry(0.264, 0.018, 5, 16), pal.trim, 0, 0.172, -0.014, { roughness: 0.48, metalness: 0.28, castShadow: false });
      band.rotation.x = Math.PI * 0.5 - 0.22;
      band.scale.set(1.02, 0.98, 1.0);
      hairGrp.add(cap, streakL, streakR, bangsL, bangsR, lowBun, scarfBack, band);
    } else if (memberId === 'shem') {
      // 큰아들 셈: 옆가르마 단정한 짧은 웨이브 오픈-페이스 헤어 + 구레나룻 + 깔끔한 사각 턱수염
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('male_parted'), pal.hair, 0, 0, 0, hOpt);
      const waveTop = makeClayPart(new THREE.DodecahedronGeometry(0.148, 0), pal.hair, -0.05, 0.305, 0.035, hOpt);
      waveTop.scale.set(1.32, 0.50, 0.96);
      waveTop.rotation.z = -0.12;
      const waveR = makeClayPart(new THREE.DodecahedronGeometry(0.128, 0), pal.hair, 0.13, 0.285, 0.030, hOpt);
      waveR.scale.set(1.08, 0.46, 0.88);
      waveR.rotation.z = 0.18;
      const backHair = makeClayPart(new THREE.CylinderGeometry(0.272, 0.262, 0.24, 8), pal.hair, 0, -0.02, -0.105, hOpt);
      backHair.scale.set(1.02, 1.0, 0.78);
      const beardCore = makeClayPart(new THREE.BoxGeometry(0.245, 0.175, 0.155), pal.beard, 0, -0.215, 0.175, hOpt);
      const jawL = makeClayPart(new THREE.BoxGeometry(0.065, 0.185, 0.15), pal.beard, -0.165, -0.145, 0.125, { ...hOpt, castShadow: false });
      const jawR = makeClayPart(new THREE.BoxGeometry(0.065, 0.185, 0.15), pal.beard, 0.165, -0.145, 0.125, { ...hOpt, castShadow: false });
      const stache = makeClayPart(new THREE.BoxGeometry(0.205, 0.048, 0.068), pal.beard, 0, -0.095, 0.240, { ...hOpt, castShadow: false });
      hairGrp.add(cap, waveTop, waveR, backHair, beardCore, jawL, jawR, stache);
      addNoahMaleSideburns(hairGrp, pal.hair, hOpt);
    } else if (memberId === 'ham') {
      // 둘째 아들 함: 풍성한 곱슬머리(헤어라인·머리띠 위쪽 배치) + 붉은 테라코타 머리띠 + 구레나룻 + 콧수염·턱수염
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('male_clean'), pal.hair, 0, 0, 0, hOpt);
      const curlOffsets = [
        [0, 0.325, 0.02], [-0.14, 0.295, 0.07], [0.14, 0.295, 0.07],
        [-0.24, 0.235, -0.01], [0.24, 0.235, -0.01],
        [-0.17, 0.24, -0.18], [0.17, 0.24, -0.18], [0, 0.27, -0.22],
        [0, 0.09, -0.28], [-0.18, 0.07, -0.23], [0.18, 0.07, -0.23]
      ];
      curlOffsets.forEach(([cx, cy, cz], ci) => {
        const curl = makeClayPart(new THREE.DodecahedronGeometry(ci < 3 ? 0.125 : 0.112, 0), pal.hair, cx, cy, cz, { ...hOpt, castShadow: ci < 5 });
        curl.scale.set(1.08, 0.92, 1.05);
        hairGrp.add(curl);
      });
      const band = makeClayPart(new THREE.TorusGeometry(0.312, 0.026, 6, 16), pal.headband, 0, 0.155, -0.014, { roughness: 0.86, metalness: 0.03, castShadow: false });
      band.rotation.x = Math.PI * 0.5 - 0.12;
      band.scale.set(1.03, 0.94, 1.0);
      const knot = makeClayPart(new THREE.DodecahedronGeometry(0.048, 0), pal.headband, 0.04, 0.120, -0.320, { ...hOpt, castShadow: false });
      const stacheL = makeClayPart(new THREE.BoxGeometry(0.11, 0.048, 0.072), pal.beard, -0.056, -0.095, 0.238, { ...hOpt, castShadow: false });
      stacheL.rotation.z = 0.16;
      const stacheR = makeClayPart(new THREE.BoxGeometry(0.11, 0.048, 0.072), pal.beard, 0.056, -0.095, 0.238, { ...hOpt, castShadow: false });
      stacheR.rotation.z = -0.16;
      const goatee = makeClayPart(new THREE.ConeGeometry(0.088, 0.165, 5), pal.beard, 0, -0.242, 0.182, hOpt);
      goatee.rotation.x = Math.PI;
      hairGrp.add(cap, band, knot, stacheL, stacheR, goatee);
      addNoahMaleSideburns(hairGrp, pal.hair, hOpt);
    } else if (memberId === 'japheth') {
      // 막내아들 야벳: 자연스럽게 옆으로 넘긴 밤색 청년 숏컷 (중앙 돌기 없는 일반 스타일 + 구레나룻)
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('male_parted'), pal.hair, 0, 0, 0, hOpt);
      const topSweepL = makeClayPart(new THREE.DodecahedronGeometry(0.145, 0), pal.hair, -0.06, 0.308, 0.040, hOpt);
      topSweepL.scale.set(1.28, 0.52, 0.96);
      topSweepL.rotation.z = -0.14;
      const topSweepR = makeClayPart(new THREE.DodecahedronGeometry(0.130, 0), pal.hair, 0.125, 0.288, 0.035, hOpt);
      topSweepR.scale.set(1.06, 0.48, 0.90);
      topSweepR.rotation.z = 0.18;
      const tuftSideL = makeClayPart(new THREE.DodecahedronGeometry(0.110, 0), pal.hair, -0.215, 0.175, 0.095, { ...hOpt, castShadow: false });
      tuftSideL.scale.set(0.82, 0.68, 0.95);
      const tuftSideR = makeClayPart(new THREE.DodecahedronGeometry(0.110, 0), pal.hair, 0.215, 0.175, 0.095, { ...hOpt, castShadow: false });
      tuftSideR.scale.set(0.82, 0.68, 0.95);
      const backSweep = makeClayPart(new THREE.DodecahedronGeometry(0.22, 0), pal.hair, 0, 0.02, -0.195, hOpt);
      backSweep.scale.set(1.08, 0.90, 0.82);
      hairGrp.add(cap, topSweepL, topSweepR, tuftSideL, tuftSideR, backSweep);
      addNoahMaleSideburns(hairGrp, pal.hair, hOpt);
    } else if (memberId === 'dil_1') {
      // 첫째 며느리: 5:5 가르마 오픈-페이스 헤어 + 양옆 땋은 양갈래 + 헤어라인 청록 구슬 직조 머리띠
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('female_parted'), pal.hair, 0, 0, 0, hOpt);
      const bangL = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hair, -0.145, 0.200, 0.185, { ...hOpt, castShadow: false });
      bangL.scale.set(1.05, 0.48, 0.62);
      bangL.rotation.z = 0.46;
      const bangR = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hair, 0.145, 0.200, 0.185, { ...hOpt, castShadow: false });
      bangR.scale.set(1.05, 0.48, 0.62);
      bangR.rotation.z = -0.46;
      [-1, 1].forEach(s => {
        for (let bi = 0; bi < 4; bi++) {
          const bead = makeClayPart(new THREE.DodecahedronGeometry(0.068 - bi * 0.008, 0), pal.hair, s * (0.242 - bi * 0.014), -0.02 - bi * 0.105, -0.01 + bi * 0.036, hOpt);
          hairGrp.add(bead);
        }
        const tie = makeClayPart(new THREE.TorusGeometry(0.045, 0.013, 5, 8), pal.headband, s * 0.198, -0.34, 0.098, { ...hOpt, castShadow: false });
        tie.rotation.x = Math.PI * 0.5;
        hairGrp.add(tie);
      });
      const band = makeClayPart(new THREE.TorusGeometry(0.266, 0.019, 5, 16), pal.headband, 0, 0.172, -0.014, { ...hOpt, castShadow: false });
      band.rotation.x = Math.PI * 0.5 - 0.22;
      band.scale.set(1.02, 0.98, 1.0);
      const gem = makeClayPart(new THREE.OctahedronGeometry(0.034, 0), pal.bead, 0, 0.228, 0.252, { roughness: 0.42, metalness: 0.22, castShadow: false });
      hairGrp.add(cap, bangL, bangR, band, gem);
    } else if (memberId === 'dil_2') {
      // 둘째 며느리: 오픈-페이스 헤어 + 크림 리본으로 높게 묶은 올림머리(상투 번) + 옆머리
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('female_parted'), pal.hair, 0, 0, 0, hOpt);
      const topBun = makeClayPart(new THREE.IcosahedronGeometry(0.145, 0), pal.hair, 0, 0.362, -0.095, hOpt);
      topBun.scale.set(1.08, 0.92, 1.04);
      const ribbonRing = makeClayPart(new THREE.TorusGeometry(0.132, 0.024, 6, 12), pal.ribbon, 0, 0.300, -0.088, { ...hOpt, castShadow: false });
      ribbonRing.rotation.x = Math.PI * 0.42;
      const tailL = makeClayPart(new THREE.BoxGeometry(0.046, 0.17, 0.022), pal.ribbon, -0.055, 0.20, -0.225, { ...hOpt, castShadow: false });
      tailL.rotation.set(0.28, 0, -0.22);
      const tailR = makeClayPart(new THREE.BoxGeometry(0.046, 0.15, 0.022), pal.ribbon, 0.055, 0.21, -0.225, { ...hOpt, castShadow: false });
      tailR.rotation.set(0.28, 0, 0.22);
      const sideL = makeClayPart(new THREE.DodecahedronGeometry(0.082, 0), pal.hair, -0.225, 0.04, 0.095, { ...hOpt, castShadow: false });
      sideL.scale.set(0.55, 1.35, 0.72);
      const sideR = makeClayPart(new THREE.DodecahedronGeometry(0.082, 0), pal.hair, 0.225, 0.04, 0.095, { ...hOpt, castShadow: false });
      sideR.scale.set(0.55, 1.35, 0.72);
      hairGrp.add(cap, topBun, ribbonRing, tailL, tailR, sideL, sideR);
    } else {
      // 셋째 며느리: 오픈-페이스 5:5 관자놀이 앞머리 + 목덜미로 묶은 크림 반다나 두건
      const cap = makeClayPart(getNoahOpenFaceHairCapGeo('female_parted'), pal.hair, 0, 0, 0, hOpt);
      const bangL = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hair, -0.142, 0.198, 0.185, { ...hOpt, castShadow: false });
      bangL.scale.set(1.05, 0.48, 0.62);
      bangL.rotation.z = 0.42;
      const bangR = makeClayPart(new THREE.DodecahedronGeometry(0.088, 0), pal.hair, 0.142, 0.198, 0.185, { ...hOpt, castShadow: false });
      bangR.scale.set(1.05, 0.48, 0.62);
      bangR.rotation.z = -0.42;
      const backWave = makeClayPart(new THREE.DodecahedronGeometry(0.195, 0), pal.hair, 0, -0.125, -0.165, hOpt);
      backWave.scale.set(1.18, 0.85, 0.82);
      const kerchief = makeClayPart(getNoahOpenFaceHairCapGeo('female_kerchief'), pal.kerchief, 0, 0, 0, hOpt);
      const kBand = makeClayPart(new THREE.TorusGeometry(0.272, 0.020, 5, 16), pal.trim, 0, 0.172, -0.016, { ...hOpt, castShadow: false });
      kBand.rotation.x = Math.PI * 0.5 - 0.22;
      kBand.scale.set(1.02, 0.98, 1.0);
      const kKnot = makeClayPart(new THREE.DodecahedronGeometry(0.055, 0), pal.kerchief, 0, 0.02, -0.315, { ...hOpt, castShadow: false });
      const kTail = makeClayPart(new THREE.BoxGeometry(0.085, 0.16, 0.028), pal.kerchief, 0, -0.09, -0.325, { ...hOpt, castShadow: false });
      kTail.rotation.x = 0.25;
      hairGrp.add(cap, bangL, bangR, backWave, kerchief, kBand, kKnot, kTail);
    }

    head.add(hairGrp);
    return head;
  }

  function createNoahFamilyMemberMesh(memberId, idx = 0) {
    const pal = NOAH_FAMILY_SPECS[memberId];
    const hasRig = (
      pal &&
      typeof wrapUpperBodyWithTorsoPivot === 'function' &&
      typeof collectCharacterJointRig === 'function' &&
      typeof getAnatomicalUpperTorsoGeo === 'function' &&
      typeof getPleatedAlineSkirtGeo === 'function'
    );
    if (!hasRig) {
      return (typeof createLowPolyPersonMesh === 'function')
        ? createLowPolyPersonMesh('villager', idx)
        : new THREE.Group();
    }

    const cOpt = { roughness: 0.88, metalness: 0.02 };
    const lOpt = { roughness: 0.80, metalness: 0.05 };
    const isFemale = (pal.gender === 'f');

    const gRoot = new THREE.Group();
    const lLeg = createNoahFamilyLeg(true, pal, pal.footwearStyle);
    const rLeg = createNoahFamilyLeg(false, pal, pal.footwearStyle);
    const lArm = createNoahFamilyArtisanArm(true, pal, pal.sleeveStyle);
    const rArm = createNoahFamilyArtisanArm(false, pal, pal.sleeveStyle);
    const head = createNoahFamilyHead(memberId, pal);

    const lowerGrp = new THREE.Group();
    const upperNodes = [];

    const bodiceBaseCol = isFemale ? pal.dress : pal.tunic;
    const bodiceMesh = makeClayPart(getAnatomicalUpperTorsoGeo(), bodiceBaseCol, 0, 1.24, 0, cOpt);
    if (pal.torsoWidth && pal.torsoWidth !== 1.0) {
      bodiceMesh.scale.x = pal.torsoWidth;
    }
    const neck = makeClayPart(new THREE.CylinderGeometry(0.086, 0.106, 0.22, 9), pal.skin, 0, 1.60, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
    upperNodes.push(bodiceMesh, neck);

    if (memberId === 'wife') {
      // 노아의 아내: 아이보리 린넨 원피스 + 무화과빛 랩 숄 + 테라코타 허리띠
      const wifeHem = makeClayPart(new THREE.CylinderGeometry(0.36, 0.43, 0.16, 8), pal.dressHem, 0, 0.22, 0, cOpt);
      wifeHem.scale.set(1.0, 1.0, 0.76);
      lowerGrp.add(
        makeClayPart(getPleatedAlineSkirtGeo(), pal.dress, 0, 0.58, 0, cOpt),
        wifeHem
      );
      const shawl = makeClayPart(new THREE.CylinderGeometry(0.21, 0.36, 0.26, 9), pal.shawl, 0, 1.44, -0.02, cOpt);
      shawl.scale.set(1.08, 1.0, 0.78);
      const shawlDrape = makeClayPart(new THREE.BoxGeometry(0.24, 0.46, 0.08), pal.shawl, -0.10, 1.22, 0.175, cOpt);
      shawlDrape.rotation.z = -0.26;
      const goldTrim = makeClayPart(new THREE.BoxGeometry(0.26, 0.045, 0.09), pal.trim, -0.11, 1.01, 0.185, { roughness: 0.55, metalness: 0.25, castShadow: false });
      goldTrim.rotation.z = -0.26;
      const brooch = makeClayPart(new THREE.CylinderGeometry(0.048, 0.052, 0.032, 8), pal.trim, -0.12, 1.42, 0.205, { roughness: 0.45, metalness: 0.32, castShadow: false });
      brooch.rotation.x = Math.PI * 0.5;
      const belt = makeClayPart(new THREE.CylinderGeometry(0.252, 0.258, 0.105, 10), pal.belt, 0, 0.99, 0, cOpt);
      belt.scale.set(1.05, 1.0, 0.76);
      const beltTail = makeClayPart(new THREE.BoxGeometry(0.095, 0.34, 0.042), pal.beltSub, 0.12, 0.80, 0.20, { ...cOpt, castShadow: false });
      beltTail.rotation.z = -0.10;
      upperNodes.push(shawl, shawlDrape, goldTrim, brooch, belt, beltTail);
    } else if (memberId === 'shem') {
      // 큰아들 셈: 올리브 무릎 튜닉 + 가죽 목수 앞치마(가슴받이·공구 주머니·나무 못)
      const hasShortSkirt = (typeof getHeroTunicSkirtGeo === 'function');
      const skirtGeo = hasShortSkirt ? getHeroTunicSkirtGeo() : getPleatedAlineSkirtGeo();
      const lowerApron = makeClayPart(new THREE.BoxGeometry(0.32, 0.46, 0.05), pal.apron, 0, 0.74, 0.268, lOpt);
      lowerApron.rotation.x = -0.16;
      lowerGrp.add(
        makeClayPart(skirtGeo, pal.tunic, 0, hasShortSkirt ? 0 : 0.58, 0, cOpt),
        lowerApron
      );
      const bib = makeClayPart(new THREE.BoxGeometry(0.30, 0.38, 0.055), pal.apron, 0, 1.24, 0.190, lOpt);
      const strapL = makeClayPart(new THREE.BoxGeometry(0.055, 0.26, 0.30), pal.apronDark, -0.125, 1.38, 0.02, lOpt);
      const strapR = makeClayPart(new THREE.BoxGeometry(0.055, 0.26, 0.30), pal.apronDark, 0.125, 1.38, 0.02, lOpt);
      const belt = makeClayPart(new THREE.CylinderGeometry(0.262, 0.268, 0.105, 10), pal.belt, 0, 1.00, 0, lOpt);
      belt.scale.set(1.06, 1.0, 0.78);
      const buckle = makeClayPart(new THREE.BoxGeometry(0.11, 0.105, 0.048), pal.trim, 0, 1.00, 0.212, { roughness: 0.45, metalness: 0.35, castShadow: false });
      const pocket = makeClayPart(new THREE.BoxGeometry(0.18, 0.14, 0.045), pal.apronDark, 0.05, 0.87, 0.278, { ...lOpt, castShadow: false });
      pocket.rotation.x = -0.16;
      const peg1 = makeClayPart(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 5), '#d9a76a', 0.01, 0.96, 0.276, { ...cOpt, castShadow: false });
      peg1.rotation.x = -0.16;
      const peg2 = makeClayPart(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 5), '#94a3b8', 0.08, 0.97, 0.276, { roughness: 0.55, metalness: 0.35, castShadow: false });
      peg2.rotation.x = -0.16;
      upperNodes.push(bib, strapL, strapR, belt, buckle, pocket, peg1, peg2);
    } else if (memberId === 'ham') {
      // 둘째 아들 함: 크림 속튜닉 + 민소매 황토 가죽 조끼 + 랩 킬트 + 청동 징 벨트
      const hasShortSkirt = (typeof getHeroTunicSkirtGeo === 'function');
      const skirtGeo = hasShortSkirt ? getHeroTunicSkirtGeo() : getPleatedAlineSkirtGeo();
      const kiltHem = makeClayPart(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 10), pal.kiltShade, 0, 0.48, 0, cOpt);
      kiltHem.scale.set(1.0, 1.0, 0.81);
      const kiltFlap = makeClayPart(new THREE.BoxGeometry(0.24, 0.54, 0.055), pal.kiltShade, 0.06, 0.72, 0.265, cOpt);
      kiltFlap.rotation.x = -0.15;
      lowerGrp.add(
        makeClayPart(skirtGeo, pal.kilt, 0, hasShortSkirt ? 0 : 0.58, 0, cOpt),
        kiltHem,
        kiltFlap
      );
      const vestBack = makeClayPart(new THREE.BoxGeometry(0.50, 0.48, 0.14), pal.vest, 0, 1.24, -0.125, lOpt);
      const vestFL = makeClayPart(new THREE.BoxGeometry(0.18, 0.46, 0.12), pal.vest, -0.17, 1.24, 0.145, lOpt);
      const vestFR = makeClayPart(new THREE.BoxGeometry(0.18, 0.46, 0.12), pal.vest, 0.17, 1.24, 0.145, lOpt);
      const trimL = makeClayPart(new THREE.BoxGeometry(0.036, 0.46, 0.135), pal.vestTrim, -0.085, 1.24, 0.150, { ...lOpt, castShadow: false });
      const trimR = makeClayPart(new THREE.BoxGeometry(0.036, 0.46, 0.135), pal.vestTrim, 0.085, 1.24, 0.150, { ...lOpt, castShadow: false });
      const belt = makeClayPart(new THREE.CylinderGeometry(0.270, 0.276, 0.12, 10), pal.belt, 0, 1.00, 0, lOpt);
      belt.scale.set(1.08, 1.0, 0.80);
      [-0.12, 0, 0.12].forEach(sx => {
        upperNodes.push(makeClayPart(new THREE.OctahedronGeometry(0.032, 0), pal.trim, sx, 1.00, 0.224, { roughness: 0.42, metalness: 0.35, castShadow: false }));
      });
      upperNodes.push(vestBack, vestFL, vestFR, trimL, trimR, belt);
    } else if (memberId === 'japheth') {
      // 막내아들 야벳: 청남색 튜닉 + 사암색 V넥·밑단 띠 + 대각선 공구 가죽끈·파우치
      const hasShortSkirt = (typeof getHeroTunicSkirtGeo === 'function');
      const skirtGeo = hasShortSkirt ? getHeroTunicSkirtGeo() : getPleatedAlineSkirtGeo();
      const tunicHem = makeClayPart(new THREE.CylinderGeometry(0.32, 0.36, 0.09, 10), pal.tunicShade, 0, 0.50, 0, cOpt);
      tunicHem.scale.set(1.0, 1.0, 0.81);
      const tunicAccent = makeClayPart(new THREE.CylinderGeometry(0.315, 0.335, 0.04, 10), pal.accent, 0, 0.56, 0, { roughness: 0.55, metalness: 0.22, castShadow: false });
      tunicAccent.scale.set(1.0, 1.0, 0.81);
      lowerGrp.add(
        makeClayPart(skirtGeo, pal.tunic, 0, hasShortSkirt ? 0 : 0.58, 0, cOpt),
        tunicHem,
        tunicAccent
      );
      const vNeck = makeClayPart(new THREE.ConeGeometry(0.062, 0.15, 3), pal.skin, 0, 1.44, 0.142, { roughness: 0.84, metalness: 0.02, castShadow: false });
      vNeck.rotation.x = Math.PI;
      vNeck.scale.set(1.0, 1.0, 0.5);
      const trimV = makeClayPart(new THREE.BoxGeometry(0.14, 0.04, 0.05), pal.trim, 0, 1.49, 0.145, { ...cOpt, castShadow: false });
      const belt = makeClayPart(new THREE.CylinderGeometry(0.254, 0.260, 0.095, 10), pal.belt, 0, 1.00, 0, lOpt);
      belt.scale.set(1.04, 1.0, 0.78);
      const slingF = makeClayPart(new THREE.BoxGeometry(0.055, 0.62, 0.036), pal.strap, -0.02, 1.25, 0.185, lOpt);
      slingF.rotation.z = -0.58;
      const slingB = makeClayPart(new THREE.BoxGeometry(0.055, 0.62, 0.036), pal.strap, -0.02, 1.25, -0.185, lOpt);
      slingB.rotation.z = -0.58;
      const pouch = makeClayPart(new THREE.BoxGeometry(0.13, 0.19, 0.18), pal.pouch, 0.29, 0.90, 0.03, lOpt);
      const pFlap = makeClayPart(new THREE.BoxGeometry(0.14, 0.08, 0.19), pal.pouchFlap, 0.295, 0.96, 0.03, { ...lOpt, castShadow: false });
      const pStud = makeClayPart(new THREE.OctahedronGeometry(0.024, 0), pal.accent, 0.365, 0.92, 0.03, { roughness: 0.42, metalness: 0.32, castShadow: false });
      upperNodes.push(vNeck, trimV, belt, slingF, slingB, pouch, pFlap, pStud);
    } else if (memberId === 'dil_1') {
      // 첫째 며느리: 샤프란 황토 드레스 + 아이보리 직조 앞치마 + 테라코타 허리띠
      const apron = makeClayPart(new THREE.BoxGeometry(0.30, 0.62, 0.06), pal.apron, 0, 0.64, 0.272, cOpt);
      apron.rotation.x = -0.17;
      const apronTrim = makeClayPart(new THREE.BoxGeometry(0.32, 0.09, 0.068), pal.trim, 0, 0.36, 0.319, { ...cOpt, castShadow: false });
      apronTrim.rotation.x = -0.17;
      lowerGrp.add(
        makeClayPart(getPleatedAlineSkirtGeo(), pal.dress, 0, 0.58, 0, cOpt),
        apron,
        apronTrim
      );
      const belt = makeClayPart(new THREE.CylinderGeometry(0.252, 0.258, 0.10, 10), pal.belt, 0, 0.99, 0, cOpt);
      belt.scale.set(1.05, 1.0, 0.76);
      const bow = makeClayPart(new THREE.DodecahedronGeometry(0.056, 0), pal.trim, -0.09, 0.99, 0.205, { ...cOpt, castShadow: false });
      upperNodes.push(belt, bow);
    } else if (memberId === 'dil_2') {
      // 둘째 며느리: 세이지 그린 투피스 작업복 + 황토빛 X자 교차 작업 띠
      const peplum = makeClayPart(new THREE.CylinderGeometry(0.26, 0.30, 0.12, 9), pal.dress, 0, 0.92, 0, cOpt);
      peplum.scale.set(1.04, 1.0, 0.76);
      lowerGrp.add(
        makeClayPart(getPleatedAlineSkirtGeo(), pal.dressHem, 0, 0.58, 0, cOpt),
        peplum
      );
      [1, -1].forEach(zS => {
        const s1 = makeClayPart(new THREE.BoxGeometry(0.058, 0.56, 0.036), pal.sash, 0, 1.24, zS * 0.176, cOpt);
        s1.rotation.z = zS * 0.48;
        const s2 = makeClayPart(new THREE.BoxGeometry(0.058, 0.56, 0.036), pal.sash, 0, 1.24, zS * 0.180, cOpt);
        s2.rotation.z = -zS * 0.48;
        upperNodes.push(s1, s2);
      });
      const belt = makeClayPart(new THREE.CylinderGeometry(0.256, 0.262, 0.10, 10), pal.belt, 0, 0.99, 0, cOpt);
      belt.scale.set(1.05, 1.0, 0.76);
      const buckle = makeClayPart(new THREE.BoxGeometry(0.088, 0.088, 0.044), pal.trim, 0, 0.99, 0.202, { ...cOpt, castShadow: false });
      upperNodes.push(belt, buckle);
    } else {
      // 셋째 며느리: 로즈 클레이 드레스 + 크림 어깨 케이플릿 + 청남색 포인트 띠
      const dil3Hem = makeClayPart(new THREE.CylinderGeometry(0.36, 0.42, 0.12, 8), pal.cape, 0, 0.21, 0, cOpt);
      dil3Hem.scale.set(1.0, 1.0, 0.76);
      lowerGrp.add(
        makeClayPart(getPleatedAlineSkirtGeo(), pal.dress, 0, 0.58, 0, cOpt),
        dil3Hem
      );
      const capelet = makeClayPart(new THREE.CylinderGeometry(0.185, 0.36, 0.22, 9), pal.cape, 0, 1.44, -0.015, cOpt);
      capelet.scale.set(1.06, 1.0, 0.80);
      const capeStripe = makeClayPart(new THREE.CylinderGeometry(0.34, 0.368, 0.042, 9), pal.trim, 0, 1.35, -0.015, { ...cOpt, castShadow: false });
      capeStripe.scale.set(1.06, 1.0, 0.80);
      const belt = makeClayPart(new THREE.TorusGeometry(0.228, 0.028, 6, 12), pal.belt, 0, 0.99, 0, cOpt);
      belt.rotation.x = Math.PI * 0.5;
      belt.scale.set(1.12, 0.84, 1.0);
      const knot = makeClayPart(new THREE.DodecahedronGeometry(0.046, 0), pal.trim, 0.08, 0.98, 0.202, { ...cOpt, castShadow: false });
      upperNodes.push(capelet, capeStripe, belt, knot);
    }

    upperNodes.push(lArm, rArm, head);
    gRoot.add(lLeg, rLeg, lowerGrp);
    wrapUpperBodyWithTorsoPivot(gRoot, upperNodes);
    gRoot.userData = collectCharacterJointRig(gRoot, {
      walkPhase: idx * 0.9,
      isNoahFamily: true,
      familyId: memberId
    });
    gRoot.scale.setScalar(pal.scale || 1.0);
    return gRoot;
  }

  // -----------------------------------------------------------------------
  // 3-2. 스테이지 1 연상 소프트 로우 폴리곤 동물 7쌍(암수 한 쌍씩) + 흰 비둘기 빌더
  // -----------------------------------------------------------------------
  const BOARDING_ANIMAL_SPECS = [
    { kind: 'lion',     icon: '🦁', name: '사자 한 쌍',     careLine: '🦁 사자 한 쌍! 곧 큰 비가 내리기 전에 어서 올라오렴!',                 pairSpread: 0.82, speed: 2.85, scale: 0.96, bodyLength: 2.2, bodyRadius: 0.78 },
    { kind: 'sheep',    icon: '🐑', name: '양 한 쌍',       careLine: '🐑 보송보송한 양 한 쌍도 서로 꼭 붙어 들어가자!',             pairSpread: 0.64, speed: 2.75, scale: 0.95, bodyLength: 1.6, bodyRadius: 0.62 },
    { kind: 'elephant', icon: '🐘', name: '코끼리 한 쌍',   careLine: '🐘 든든한 코끼리 한 쌍! 천천히 발맞춰 올라오너라!',           pairSpread: 2.08, speed: 2.50, scale: 2.02, bodyLength: 4.2, bodyRadius: 1.32 },
    { kind: 'giraffe',  icon: '🦒', name: '기린 한 쌍',     careLine: '🦒 키 큰 기린 한 쌍은 문틀에 고개를 살짝 숙여 들어가렴!',       pairSpread: 1.18, speed: 2.70, scale: 1.42, bodyLength: 3.1, bodyRadius: 1.05 },
    { kind: 'panda',    icon: '🐼', name: '판다 한 쌍',     careLine: '🐼 동글동글 판다 한 쌍도 안전하게 안으로 들어오렴!',           pairSpread: 0.76, speed: 2.65, scale: 0.96, bodyLength: 1.8, bodyRadius: 0.72 },
    { kind: 'rabbit',   icon: '🐰', name: '토끼 한 쌍',     careLine: '🐰 깡총깡총 토끼 한 쌍도 참 잘 찾아왔구나!',                   pairSpread: 0.52, speed: 2.95, scale: 0.96, bodyLength: 1.2, bodyRadius: 0.52 },
    { kind: 'deer',     icon: '🦌', name: '사슴 한 쌍',     careLine: '🦌 마지막 사슴 한 쌍까지 모두 안전하게 방주에 탔구나!',       pairSpread: 0.72, speed: 2.85, scale: 0.96, bodyLength: 2.0, bodyRadius: 0.72 }
  ];

  function createAnimalClayPart(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
    return makeClayPart(geo, hexColor, x, y, z, Object.assign({ nonCached: true }, opts));
  }

  function makeQuadrupedLegPivot(len, rTop, rBot, hexColor, px, py, pz, hoofCol = null) {
    const piv = new THREE.Group();
    piv.position.set(px, py, pz);
    const legGeo = new THREE.CylinderGeometry(rTop, rBot, len, 6);
    const legMesh = createAnimalClayPart(legGeo, hexColor, 0, -len * 0.5, 0);
    piv.add(legMesh);
    if (hoofCol) {
      const hoof = createAnimalClayPart(new THREE.CylinderGeometry(rBot * 1.06, rBot * 1.12, Math.min(0.11, len * 0.22), 6), hoofCol, 0, -len + Math.min(0.055, len * 0.11), 0, { castShadow: false });
      piv.add(hoof);
    }
    return piv;
  }

  function createNoahHiddenAnimalMesh(kind, isMale, baseScale = 1.0) {
    const g = new THREE.Group();
    const dimScale = baseScale * (isMale ? 1.05 : 0.91);
    const headGroup = new THREE.Group();
    const tailGroup = new THREE.Group();
    let trunkGroup = null;
    let flLeg, frLeg, blLeg, brLeg;

    const addEyes = (xOff, yOff, zOff, r = 0.036, col = '#0f172a') => {
      const eL = createAnimalClayPart(new THREE.IcosahedronGeometry(r, 0), col, -xOff, yOff, zOff, { castShadow: false });
      const eR = createAnimalClayPart(new THREE.IcosahedronGeometry(r, 0), col, xOff, yOff, zOff, { castShadow: false });
      headGroup.add(eL, eR);
    };

    if (kind === 'lion') {
      const coatCol = isMale ? '#d97706' : '#e6aa52';
      const bellyCol = '#fde68a';
      const maneCol = '#78350f';
      const body = createAnimalClayPart(new THREE.DodecahedronGeometry(0.36, 0), coatCol, 0, 0.56, 0);
      body.scale.set(0.92, 0.86, 1.48);
      const chest = createAnimalClayPart(new THREE.DodecahedronGeometry(0.33, 0), isMale ? '#b45309' : coatCol, 0, 0.59, 0.25);
      chest.scale.set(0.96, 0.94, 0.90);
      g.add(body, chest);

      flLeg = makeQuadrupedLegPivot(0.42, 0.09, 0.075, coatCol, -0.18, 0.42, 0.30, '#fef3c7');
      frLeg = makeQuadrupedLegPivot(0.42, 0.09, 0.075, coatCol, 0.18, 0.42, 0.30, '#fef3c7');
      blLeg = makeQuadrupedLegPivot(0.42, 0.095, 0.075, coatCol, -0.18, 0.42, -0.32, '#fef3c7');
      brLeg = makeQuadrupedLegPivot(0.42, 0.095, 0.075, coatCol, 0.18, 0.42, -0.32, '#fef3c7');
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 0.72, 0.48);
      if (isMale) {
        const mane = createAnimalClayPart(new THREE.IcosahedronGeometry(0.35, 0), maneCol, 0, 0.02, -0.04);
        mane.scale.set(1.06, 1.08, 0.88);
        const ruff = createAnimalClayPart(new THREE.DodecahedronGeometry(0.28, 0), '#92400e', 0, -0.10, 0.03);
        headGroup.add(mane, ruff);
      }
      const skull = createAnimalClayPart(new THREE.IcosahedronGeometry(0.24, 0), coatCol, 0, 0.02, 0.10);
      const muzzle = createAnimalClayPart(new THREE.DodecahedronGeometry(0.14, 0), bellyCol, 0, -0.06, 0.28, { castShadow: false });
      muzzle.scale.set(1.12, 0.78, 0.95);
      const nose = createAnimalClayPart(new THREE.DodecahedronGeometry(0.055, 0), '#291c12', 0, -0.02, 0.39, { castShadow: false });
      const earL = createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), coatCol, -0.19, 0.20, 0.06);
      const earR = createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), coatCol, 0.19, 0.20, 0.06);
      headGroup.add(skull, muzzle, nose, earL, earR);
      addEyes(0.105, 0.06, 0.29, 0.034);

      tailGroup.position.set(0, 0.62, -0.48);
      const tailStick = createAnimalClayPart(new THREE.CylinderGeometry(0.028, 0.024, 0.48, 5), coatCol, 0, -0.12, -0.16);
      tailStick.rotation.x = -0.85;
      const tailTuft = createAnimalClayPart(new THREE.DodecahedronGeometry(0.085, 0), isMale ? maneCol : '#92400e', 0, -0.26, -0.34, { castShadow: false });
      tailGroup.add(tailStick, tailTuft);
      g.add(headGroup, tailGroup);
    } else if (kind === 'sheep') {
      const woolCol = isMale ? '#f8fafc' : '#fefce8';
      const woolShade = '#e2e8f0';
      const faceCol = isMale ? '#475569' : '#57534e';
      const puff1 = createAnimalClayPart(new THREE.IcosahedronGeometry(0.35, 0), woolCol, 0, 0.56, 0);
      puff1.scale.set(0.98, 0.92, 1.30);
      const puff2 = createAnimalClayPart(new THREE.DodecahedronGeometry(0.28, 0), woolShade, -0.10, 0.58, 0.15, { castShadow: false });
      const puff3 = createAnimalClayPart(new THREE.DodecahedronGeometry(0.26, 0), woolCol, 0.12, 0.58, -0.14, { castShadow: false });
      g.add(puff1, puff2, puff3);

      flLeg = makeQuadrupedLegPivot(0.34, 0.068, 0.052, faceCol, -0.16, 0.34, 0.24, '#1e293b');
      frLeg = makeQuadrupedLegPivot(0.34, 0.068, 0.052, faceCol, 0.16, 0.34, 0.24, '#1e293b');
      blLeg = makeQuadrupedLegPivot(0.34, 0.068, 0.052, faceCol, -0.16, 0.34, -0.24, '#1e293b');
      brLeg = makeQuadrupedLegPivot(0.34, 0.068, 0.052, faceCol, 0.16, 0.34, -0.24, '#1e293b');
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 0.68, 0.44);
      const head = createAnimalClayPart(new THREE.IcosahedronGeometry(0.20, 0), faceCol, 0, 0, 0.04);
      head.scale.set(0.92, 0.96, 1.15);
      const topWool = createAnimalClayPart(new THREE.DodecahedronGeometry(0.16, 0), woolCol, 0, 0.16, 0.02);
      const earL = createAnimalClayPart(new THREE.BoxGeometry(0.14, 0.06, 0.08), faceCol, -0.21, 0.04, 0);
      earL.rotation.z = 0.25;
      const earR = createAnimalClayPart(new THREE.BoxGeometry(0.14, 0.06, 0.08), faceCol, 0.21, 0.04, 0);
      earR.rotation.z = -0.25;
      headGroup.add(head, topWool, earL, earR);
      if (isMale) {
        const hornL = createAnimalClayPart(new THREE.ConeGeometry(0.065, 0.24, 5), '#b48a5a', -0.18, 0.14, -0.02);
        hornL.rotation.set(-0.35, 0, 1.15);
        const hornR = createAnimalClayPart(new THREE.ConeGeometry(0.065, 0.24, 5), '#b48a5a', 0.18, 0.14, -0.02);
        hornR.rotation.set(-0.35, 0, -1.15);
        headGroup.add(hornL, hornR);
      }
      addEyes(0.095, 0.04, 0.21, 0.032, '#f8fafc');

      tailGroup.position.set(0, 0.56, -0.44);
      tailGroup.add(createAnimalClayPart(new THREE.DodecahedronGeometry(0.10, 0), woolCol, 0, -0.04, -0.06));
      g.add(headGroup, tailGroup);
    } else if (kind === 'elephant') {
      const skinCol = isMale ? '#788492' : '#94a3b8';
      const earInner = '#cbd5e1';
      const tuskCol = '#fef3c7';
      const body = createAnimalClayPart(new THREE.IcosahedronGeometry(0.52, 0), skinCol, 0, 0.80, 0);
      body.scale.set(0.95, 0.90, 1.32);
      const neckBridge = createAnimalClayPart(new THREE.IcosahedronGeometry(0.32, 0), skinCol, 0, 0.94, 0.44);
      neckBridge.scale.set(0.95, 0.95, 1.05);
      g.add(body, neckBridge);

      flLeg = makeQuadrupedLegPivot(0.52, 0.14, 0.13, skinCol, -0.26, 0.52, 0.36, earInner);
      frLeg = makeQuadrupedLegPivot(0.52, 0.14, 0.13, skinCol, 0.26, 0.52, 0.36, earInner);
      blLeg = makeQuadrupedLegPivot(0.52, 0.14, 0.13, skinCol, -0.26, 0.52, -0.36, earInner);
      brLeg = makeQuadrupedLegPivot(0.52, 0.14, 0.13, skinCol, 0.26, 0.52, -0.36, earInner);
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 1.00, 0.62);
      const skull = createAnimalClayPart(new THREE.IcosahedronGeometry(0.34, 0), skinCol, 0, 0, 0.04);
      const earL = createAnimalClayPart(new THREE.CylinderGeometry(0.28, 0.24, 0.06, 7), skinCol, -0.34, 0.04, -0.06);
      earL.rotation.set(0.2, -0.42, Math.PI * 0.5);
      const earR = createAnimalClayPart(new THREE.CylinderGeometry(0.28, 0.24, 0.06, 7), skinCol, 0.34, 0.04, -0.06);
      earR.rotation.set(0.2, 0.42, Math.PI * 0.5);
      headGroup.add(skull, earL, earR);

      // 머리 내부에서부터 마디 이음매 없이 이어지는 4단 곡선 테이퍼 코
      trunkGroup = new THREE.Group();
      trunkGroup.position.set(0, -0.04, 0.20);
      const trunkPts = [
        new THREE.Vector3(0,  0.05, -0.06),
        new THREE.Vector3(0, -0.04,  0.14),
        new THREE.Vector3(0, -0.24,  0.22),
        new THREE.Vector3(0, -0.46,  0.24),
        new THREE.Vector3(0, -0.56,  0.33)
      ];
      const trunkRads = [0.165, 0.132, 0.102, 0.076, 0.056];
      for (let ti = 0; ti < trunkPts.length - 1; ti++) {
        addSegmentedTimber(trunkGroup, trunkPts[ti], trunkPts[ti + 1], trunkRads[ti], trunkRads[ti + 1], skinCol, 7, { nonCached: true });
      }
      for (let ti = 0; ti < trunkPts.length; ti++) {
        const jnt = createAnimalClayPart(
          new THREE.IcosahedronGeometry(trunkRads[ti] * 1.02, 0),
          skinCol,
          trunkPts[ti].x, trunkPts[ti].y, trunkPts[ti].z,
          { castShadow: ti < 3 }
        );
        trunkGroup.add(jnt);
      }
      headGroup.add(trunkGroup);

      const tuskLen = isMale ? 0.38 : 0.20;
      const tuskR = isMale ? 0.042 : 0.028;
      const tuskL = createAnimalClayPart(new THREE.ConeGeometry(tuskR, tuskLen, 6), tuskCol, -0.15, -0.11, 0.28, { castShadow: false });
      tuskL.rotation.x = 1.15;
      tuskL.rotation.z = 0.18;
      const tuskRMesh = createAnimalClayPart(new THREE.ConeGeometry(tuskR, tuskLen, 6), tuskCol, 0.15, -0.11, 0.28, { castShadow: false });
      tuskRMesh.rotation.x = 1.15;
      tuskRMesh.rotation.z = -0.18;
      headGroup.add(tuskL, tuskRMesh);
      addEyes(0.17, 0.09, 0.28, 0.038);

      // 엉덩이 안쪽에서 자연스럽게 휘어 내려오는 3단 테이퍼 꼬리 + 짙은 꼬리털 술
      tailGroup.position.set(0, 0.84, -0.58);
      const eleTailPts = [
        new THREE.Vector3(0,  0.02,  0.06),
        new THREE.Vector3(0, -0.02, -0.11),
        new THREE.Vector3(0, -0.22, -0.16),
        new THREE.Vector3(0, -0.42, -0.15)
      ];
      const eleTailRads = [0.068, 0.046, 0.030, 0.022];
      for (let ti = 0; ti < eleTailPts.length - 1; ti++) {
        addSegmentedTimber(tailGroup, eleTailPts[ti], eleTailPts[ti + 1], eleTailRads[ti], eleTailRads[ti + 1], skinCol, 6, { nonCached: true });
      }
      for (let ti = 0; ti < eleTailPts.length - 1; ti++) {
        tailGroup.add(createAnimalClayPart(new THREE.IcosahedronGeometry(eleTailRads[ti] * 1.04, 0), skinCol, eleTailPts[ti].x, eleTailPts[ti].y, eleTailPts[ti].z, { castShadow: false }));
      }
      const eleTailTuft = createAnimalClayPart(new THREE.DodecahedronGeometry(0.055, 0), '#334155', 0, -0.45, -0.15, { castShadow: false });
      eleTailTuft.scale.set(0.85, 1.65, 0.85);
      tailGroup.add(eleTailTuft);
      g.add(headGroup, tailGroup);
    } else if (kind === 'giraffe') {
      const coatCol = isMale ? '#eab308' : '#fde047';
      const spotCol = isMale ? '#92400e' : '#b45309';
      const body = createAnimalClayPart(new THREE.DodecahedronGeometry(0.36, 0), coatCol, 0, 0.96, 0);
      body.scale.set(0.84, 0.88, 1.38);
      g.add(body);
      // 등 반점
      [[-0.18, 0.98, 0.18], [0.18, 1.00, -0.12], [-0.15, 0.95, -0.24], [0.16, 0.96, 0.22]].forEach(sp => {
        g.add(createAnimalClayPart(new THREE.DodecahedronGeometry(0.11, 0), spotCol, sp[0], sp[1], sp[2], { castShadow: false }));
      });

      flLeg = makeQuadrupedLegPivot(0.76, 0.072, 0.052, coatCol, -0.17, 0.76, 0.30, spotCol);
      frLeg = makeQuadrupedLegPivot(0.76, 0.072, 0.052, coatCol, 0.17, 0.76, 0.30, spotCol);
      blLeg = makeQuadrupedLegPivot(0.76, 0.072, 0.052, coatCol, -0.17, 0.76, -0.30, spotCol);
      brLeg = makeQuadrupedLegPivot(0.76, 0.072, 0.052, coatCol, 0.17, 0.76, -0.30, spotCol);
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 1.15, 0.38);
      const neckLen = isMale ? 1.08 : 0.92;
      const neck = createAnimalClayPart(new THREE.CylinderGeometry(0.10, 0.17, neckLen, 7), coatCol, 0, neckLen * 0.45, 0.12);
      neck.rotation.x = 0.22;
      const nSpot1 = createAnimalClayPart(new THREE.DodecahedronGeometry(0.085, 0), spotCol, -0.09, neckLen * 0.36, 0.12, { castShadow: false });
      const nSpot2 = createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), spotCol, 0.08, neckLen * 0.65, 0.18, { castShadow: false });
      const skull = createAnimalClayPart(new THREE.DodecahedronGeometry(0.17, 0), coatCol, 0, neckLen + 0.02, 0.28);
      skull.scale.set(0.88, 0.85, 1.38);
      const earL = createAnimalClayPart(new THREE.ConeGeometry(0.05, 0.16, 4), coatCol, -0.14, neckLen + 0.10, 0.20);
      earL.rotation.z = 0.85;
      const earR = createAnimalClayPart(new THREE.ConeGeometry(0.05, 0.16, 4), coatCol, 0.14, neckLen + 0.10, 0.20);
      earR.rotation.z = -0.85;
      const ossiH = isMale ? 0.20 : 0.14;
      const ossiL = createAnimalClayPart(new THREE.CylinderGeometry(0.025, 0.032, ossiH, 5), spotCol, -0.07, neckLen + 0.19, 0.22, { castShadow: false });
      const ossiR = createAnimalClayPart(new THREE.CylinderGeometry(0.025, 0.032, ossiH, 5), spotCol, 0.07, neckLen + 0.19, 0.22, { castShadow: false });
      headGroup.add(neck, nSpot1, nSpot2, skull, earL, earR, ossiL, ossiR);
      addEyes(0.105, neckLen + 0.05, 0.39, 0.030);

      tailGroup.position.set(0, 0.96, -0.42);
      const girTailPts = [
        new THREE.Vector3(0,  0.02,  0.05),
        new THREE.Vector3(0, -0.03, -0.10),
        new THREE.Vector3(0, -0.34, -0.14)
      ];
      const girTailRads = [0.042, 0.028, 0.020];
      for (let ti = 0; ti < girTailPts.length - 1; ti++) {
        addSegmentedTimber(tailGroup, girTailPts[ti], girTailPts[ti + 1], girTailRads[ti], girTailRads[ti + 1], coatCol, 6, { nonCached: true, castShadow: false });
      }
      const girTailTuft = createAnimalClayPart(new THREE.DodecahedronGeometry(0.052, 0), '#451a03', 0, -0.38, -0.14, { castShadow: false });
      girTailTuft.scale.set(0.82, 1.75, 0.82);
      tailGroup.add(girTailTuft);
      g.add(headGroup, tailGroup);
    } else if (kind === 'panda') {
      const whiteCol = isMale ? '#f8fafc' : '#fffbeb';
      const blackCol = '#1e293b';
      const body = createAnimalClayPart(new THREE.IcosahedronGeometry(0.38, 0), whiteCol, 0, 0.52, 0);
      body.scale.set(1.02, 0.92, 1.24);
      const band = createAnimalClayPart(new THREE.CylinderGeometry(0.36, 0.37, 0.24, 8), blackCol, 0, 0.54, 0.22);
      band.rotation.x = Math.PI * 0.5;
      band.scale.set(0.96, 1.0, 0.90);
      g.add(body, band);

      flLeg = makeQuadrupedLegPivot(0.32, 0.105, 0.095, blackCol, -0.22, 0.34, 0.25);
      frLeg = makeQuadrupedLegPivot(0.32, 0.105, 0.095, blackCol, 0.22, 0.34, 0.25);
      blLeg = makeQuadrupedLegPivot(0.32, 0.105, 0.095, blackCol, -0.22, 0.34, -0.25);
      brLeg = makeQuadrupedLegPivot(0.32, 0.105, 0.095, blackCol, 0.22, 0.34, -0.25);
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 0.72, 0.46);
      const skull = createAnimalClayPart(new THREE.IcosahedronGeometry(0.26, 0), whiteCol, 0, 0.02, 0.04);
      const earL = createAnimalClayPart(new THREE.DodecahedronGeometry(0.095, 0), blackCol, -0.20, 0.23, 0);
      const earR = createAnimalClayPart(new THREE.DodecahedronGeometry(0.095, 0), blackCol, 0.20, 0.23, 0);
      const patchL = createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), blackCol, -0.105, 0.05, 0.23, { castShadow: false });
      const patchR = createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), blackCol, 0.105, 0.05, 0.23, { castShadow: false });
      const nose = createAnimalClayPart(new THREE.DodecahedronGeometry(0.048, 0), blackCol, 0, -0.04, 0.28, { castShadow: false });
      headGroup.add(skull, earL, earR, patchL, patchR, nose);
      addEyes(0.105, 0.05, 0.285, 0.026, '#f8fafc');
      if (!isMale) {
        const blushL = createAnimalClayPart(new THREE.DodecahedronGeometry(0.05, 0), '#fda4af', -0.16, -0.05, 0.21, { castShadow: false });
        const blushR = createAnimalClayPart(new THREE.DodecahedronGeometry(0.05, 0), '#fda4af', 0.16, -0.05, 0.21, { castShadow: false });
        headGroup.add(blushL, blushR);
      }

      tailGroup.position.set(0, 0.50, -0.46);
      tailGroup.add(createAnimalClayPart(new THREE.DodecahedronGeometry(0.085, 0), blackCol, 0, 0, -0.04));
      g.add(headGroup, tailGroup);
    } else if (kind === 'rabbit') {
      const coatCol = isMale ? '#d6c4ab' : '#fffbeb';
      const innerEarCol = isMale ? '#e7d5be' : '#fda4af';
      const body = createAnimalClayPart(new THREE.IcosahedronGeometry(0.24, 0), coatCol, 0, 0.28, 0);
      body.scale.set(0.88, 0.90, 1.25);
      g.add(body);

      flLeg = makeQuadrupedLegPivot(0.18, 0.05, 0.04, coatCol, -0.11, 0.20, 0.16);
      frLeg = makeQuadrupedLegPivot(0.18, 0.05, 0.04, coatCol, 0.11, 0.20, 0.16);
      blLeg = makeQuadrupedLegPivot(0.20, 0.075, 0.055, coatCol, -0.13, 0.22, -0.16);
      brLeg = makeQuadrupedLegPivot(0.20, 0.075, 0.055, coatCol, 0.13, 0.22, -0.16);
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 0.42, 0.26);
      const skull = createAnimalClayPart(new THREE.IcosahedronGeometry(0.17, 0), coatCol, 0, 0, 0.02);
      const earL = createAnimalClayPart(new THREE.CylinderGeometry(0.045, 0.036, 0.30, 6), coatCol, -0.07, 0.24, -0.02);
      earL.rotation.set(-0.18, 0, 0.12);
      const earR = createAnimalClayPart(new THREE.CylinderGeometry(0.045, 0.036, 0.30, 6), coatCol, 0.07, 0.24, -0.02);
      earR.rotation.set(-0.18, 0, -0.12);
      const earInL = createAnimalClayPart(new THREE.CylinderGeometry(0.024, 0.020, 0.22, 5), innerEarCol, -0.07, 0.23, 0.01, { castShadow: false });
      earInL.rotation.copy(earL.rotation);
      const earInR = createAnimalClayPart(new THREE.CylinderGeometry(0.024, 0.020, 0.22, 5), innerEarCol, 0.07, 0.23, 0.01, { castShadow: false });
      earInR.rotation.copy(earR.rotation);
      const nose = createAnimalClayPart(new THREE.DodecahedronGeometry(0.032, 0), '#fb7185', 0, -0.03, 0.18, { castShadow: false });
      headGroup.add(skull, earL, earR, earInL, earInR, nose);
      addEyes(0.075, 0.04, 0.15, 0.026);

      tailGroup.position.set(0, 0.28, -0.28);
      tailGroup.add(createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), '#ffffff', 0, 0.02, -0.04, { castShadow: false }));
      g.add(headGroup, tailGroup);
    } else {
      // 'deer' (사슴 한 쌍)
      const coatCol = isMale ? '#9a5b32' : '#c68b59';
      const bellyCol = '#fef3c7';
      const antlerCol = '#5c371c';
      const body = createAnimalClayPart(new THREE.DodecahedronGeometry(0.32, 0), coatCol, 0, 0.72, 0);
      body.scale.set(0.84, 0.86, 1.42);
      g.add(body);
      if (!isMale) {
        [[-0.18, 0.76, -0.08], [0.18, 0.78, 0.05], [-0.16, 0.74, 0.16], [0.17, 0.75, -0.18]].forEach(sp => {
          g.add(createAnimalClayPart(new THREE.DodecahedronGeometry(0.055, 0), bellyCol, sp[0], sp[1], sp[2], { castShadow: false }));
        });
      }

      flLeg = makeQuadrupedLegPivot(0.56, 0.062, 0.042, coatCol, -0.15, 0.56, 0.30, antlerCol);
      frLeg = makeQuadrupedLegPivot(0.56, 0.062, 0.042, coatCol, 0.15, 0.56, 0.30, antlerCol);
      blLeg = makeQuadrupedLegPivot(0.56, 0.065, 0.042, coatCol, -0.15, 0.56, -0.30, antlerCol);
      brLeg = makeQuadrupedLegPivot(0.56, 0.065, 0.042, coatCol, 0.15, 0.56, -0.30, antlerCol);
      g.add(flLeg, frLeg, blLeg, brLeg);

      headGroup.position.set(0, 0.90, 0.38);
      const neck = createAnimalClayPart(new THREE.CylinderGeometry(0.09, 0.15, 0.42, 7), coatCol, 0, 0.14, 0.05);
      neck.rotation.x = 0.25;
      const skull = createAnimalClayPart(new THREE.DodecahedronGeometry(0.17, 0), coatCol, 0, 0.36, 0.14);
      skull.scale.set(0.86, 0.85, 1.32);
      const nose = createAnimalClayPart(new THREE.DodecahedronGeometry(0.042, 0), '#1e293b', 0, 0.32, 0.34, { castShadow: false });
      const earL = createAnimalClayPart(new THREE.ConeGeometry(0.052, 0.18, 4), coatCol, -0.15, 0.44, 0.08);
      earL.rotation.z = 0.95;
      const earR = createAnimalClayPart(new THREE.ConeGeometry(0.052, 0.18, 4), coatCol, 0.15, 0.44, 0.08);
      earR.rotation.z = -0.95;
      headGroup.add(neck, skull, nose, earL, earR);
      if (isMale) {
        const antMainL = createAnimalClayPart(new THREE.CylinderGeometry(0.022, 0.032, 0.42, 5), antlerCol, -0.12, 0.62, 0.09);
        antMainL.rotation.set(-0.2, 0, 0.38);
        const antSubL = createAnimalClayPart(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 5), antlerCol, -0.22, 0.68, 0.16);
        antSubL.rotation.set(0.35, 0, 0.85);
        const antMainR = createAnimalClayPart(new THREE.CylinderGeometry(0.022, 0.032, 0.42, 5), antlerCol, 0.12, 0.62, 0.09);
        antMainR.rotation.set(-0.2, 0, -0.38);
        const antSubR = createAnimalClayPart(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 5), antlerCol, 0.22, 0.68, 0.16);
        antSubR.rotation.set(0.35, 0, -0.85);
        headGroup.add(antMainL, antSubL, antMainR, antSubR);
      }
      addEyes(0.095, 0.38, 0.25, 0.030);

      tailGroup.position.set(0, 0.76, -0.44);
      tailGroup.add(createAnimalClayPart(new THREE.DodecahedronGeometry(0.075, 0), bellyCol, 0, 0.04, -0.05, { castShadow: false }));
      g.add(headGroup, tailGroup);
    }

    g.scale.setScalar(dimScale);
    g.userData = {
      isAnimal: true,
      kind,
      isMale,
      flLeg,
      frLeg,
      blLeg,
      brLeg,
      headGroup,
      tailGroup,
      trunkGroup,
      baseScale: dimScale,
      walkPhase: isMale ? 0.0 : 0.42
    };
    return g;
  }

  function animateNoahHiddenQuadruped(mesh, speed, dt, now, phaseOffset = 0, extraHeadPitch = 0) {
    if (!mesh || !mesh.userData) return 0;
    const u = mesh.userData;
    const moving = speed > 0.08;
    const phase = (u.walkPhase || 0) + now * (moving ? 0.0095 : 0.0032) + phaseOffset;

    if (u.kind === 'rabbit') {
      if (moving) {
        const hopPhase = phase * 1.15;
        const hopCycle = Math.abs(Math.sin(hopPhase));
        const frontSwing = Math.sin(hopPhase) * 0.68;
        const backSwing = -Math.sin(hopPhase) * 0.78;
        if (u.flLeg) u.flLeg.rotation.x = frontSwing;
        if (u.frLeg) u.frLeg.rotation.x = frontSwing;
        if (u.blLeg) u.blLeg.rotation.x = backSwing;
        if (u.brLeg) u.brLeg.rotation.x = backSwing;
        if (u.headGroup) u.headGroup.rotation.x = -0.10 + Math.cos(hopPhase) * 0.12;
        if (u.tailGroup) u.tailGroup.rotation.x = Math.sin(hopPhase * 2) * 0.25;
        return hopCycle * 0.28;
      } else {
        [u.flLeg, u.frLeg, u.blLeg, u.brLeg].forEach(lg => {
          if (lg) lg.rotation.x = THREE.MathUtils.lerp(lg.rotation.x, 0, Math.min(1, dt * 8));
        });
        if (u.headGroup) u.headGroup.rotation.x = Math.sin(phase) * 0.14;
        return Math.abs(Math.sin(phase * 0.9)) * 0.06;
      }
    }

    const amp = moving ? Math.min(0.62, 0.28 + speed * 0.10) : 0.0;
    const targetSwing = Math.sin(phase) * amp;
    if (u.flLeg) u.flLeg.rotation.x = THREE.MathUtils.lerp(u.flLeg.rotation.x, targetSwing, Math.min(1, dt * 12));
    if (u.brLeg) u.brLeg.rotation.x = THREE.MathUtils.lerp(u.brLeg.rotation.x, targetSwing, Math.min(1, dt * 12));
    if (u.frLeg) u.frLeg.rotation.x = THREE.MathUtils.lerp(u.frLeg.rotation.x, -targetSwing, Math.min(1, dt * 12));
    if (u.blLeg) u.blLeg.rotation.x = THREE.MathUtils.lerp(u.blLeg.rotation.x, -targetSwing, Math.min(1, dt * 12));

    if (u.headGroup) {
      u.headGroup.rotation.x = (moving ? 0.06 : 0.04) + Math.sin(phase * 0.9) * (moving ? 0.08 : 0.12) + (Number(extraHeadPitch) || 0);
      u.headGroup.rotation.y = moving ? Math.cos(phase * 0.5) * 0.06 : Math.sin(phase * 0.7) * 0.18;
    }
    if (u.tailGroup) {
      u.tailGroup.rotation.y = Math.sin(phase * 1.8) * 0.24;
    }
    if (u.trunkGroup) {
      u.trunkGroup.rotation.x = Math.sin(phase * 1.1) * 0.24;
    }
    return moving ? Math.abs(Math.sin(phase)) * 0.045 : 0;
  }

  let noahCarryAnchor = null;
  function createNoahHiddenHeroMesh() {
    const heroGrp = (typeof createMiracleHeroMesh === 'function')
      ? createMiracleHeroMesh()
      : createHeroMesh(false);
    const stanceRoot = heroGrp.getObjectByName('stanceRoot') || heroGrp;
    const u = heroGrp.userData || {};
    const torsoAttach = (u.torsoPivot && u.torsoPivot.getObjectByName('torsoPivotContent')) || stanceRoot;
    noahCarryAnchor = new THREE.Group();
    noahCarryAnchor.name = 'noahHiddenCarryAnchor';
    // 캐릭터 정면(+Z) 앞쪽 가슴~두 손 높이에 소품 배치 (등 뒤 배낭/망토와 겹치지 않음)
    noahCarryAnchor.position.set(0, 1.02, 0.38);
    torsoAttach.add(noahCarryAnchor);

    // 방주 직접 망치질용 목수 망치 장착 (lGrip에 부착해 평소 숨김, 망치질 시 노출)
    const toolAnchor = u.lGrip || u.lWrist || u.lElbow || u.lArm || (typeof playerLimbs !== 'undefined' && playerLimbs && (playerLimbs.lGrip || playerLimbs.lWrist || playerLimbs.lArm));
    if (toolAnchor && typeof window.createLowPolyWoodHammerMesh === 'function') {
      const hammerTool = window.createLowPolyWoodHammerMesh(1.05);
      hammerTool.visible = false;
      toolAnchor.add(hammerTool);
      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        playerLimbs.hammerTool = hammerTool;
      }
      u.hammerTool = hammerTool;
    }
    return heroGrp;
  }

  function createNoahCarryPropMesh(kind) {
    const g = new THREE.Group();
    if (kind === 'timber') {
      addCylinder(g, 0.10, 0.11, 0.86, 6, '#8d562c', 0, 0.02, 0.04, 0, 0, Math.PI * 0.5);
      addCylinder(g, 0.095, 0.105, 0.84, 6, '#754420', 0, 0.15, -0.02, 0, 0, Math.PI * 0.5);
      addCylinder(g, 0.09, 0.10, 0.82, 6, '#a06839', 0, 0.15, 0.12, 0, 0, Math.PI * 0.5);
      addCylinder(g, 0.19, 0.19, 0.06, 8, '#d6b47a', -0.22, 0.10, 0.04, 0, 0, Math.PI * 0.5, { castShadow: false });
      addCylinder(g, 0.19, 0.19, 0.06, 8, '#d6b47a', 0.22, 0.10, 0.04, 0, 0, Math.PI * 0.5, { castShadow: false });
    } else if (kind === 'hammer') {
      addCylinder(g, 0.036, 0.042, 0.58, 6, '#78492a', 0, 0.08, 0.04, 0.35, 0, 0.35);
      const head = makeClayPart(new THREE.BoxGeometry(0.18, 0.28, 0.20), '#57534e', 0.09, 0.29, 0.12);
      head.rotation.set(0.35, 0, 0.35);
      const chisel = makeClayPart(new THREE.ConeGeometry(0.05, 0.34, 5), '#cbd5e1', -0.14, 0.12, 0.06);
      chisel.rotation.z = -0.3;
      g.add(head, chisel);
    } else if (kind === 'pitch') {
      // 역청(송진) 항아리
      addCylinder(g, 0.19, 0.14, 0.34, 8, '#9a4f2b', 0, 0.08, 0.04);
      addCylinder(g, 0.12, 0.18, 0.12, 8, '#7c3d1e', 0, 0.28, 0.04);
      addCylinder(g, 0.15, 0.12, 0.05, 8, '#b45d34', 0, 0.35, 0.04);
      addCylinder(g, 0.11, 0.11, 0.03, 8, '#1e1b18', 0, 0.36, 0.04, 0, 0, 0, { castShadow: false });
    } else {
      // 밧줄 묶음과 톱
      const rope = makeClayPart(new THREE.TorusGeometry(0.18, 0.055, 6, 12), '#c9a66b', -0.05, 0.12, 0.04);
      rope.rotation.x = Math.PI * 0.4;
      const sawBlade = makeClayPart(new THREE.BoxGeometry(0.46, 0.11, 0.025), '#94a3b8', 0.08, 0.16, 0.10);
      sawBlade.rotation.z = 0.25;
      const sawHandle = makeClayPart(new THREE.BoxGeometry(0.12, 0.13, 0.05), '#78350f', -0.14, 0.10, 0.10);
      g.add(rope, sawBlade, sawHandle);
    }
    return g;
  }

  function refreshPlayerCarryProp(carriedItem) {
    if (!noahCarryAnchor) return;
    while (noahCarryAnchor.children.length > 0) {
      noahCarryAnchor.remove(noahCarryAnchor.children[0]);
    }
    if (!carriedItem) return;
    const prop = createNoahCarryPropMesh(carriedItem.propKind || carriedItem.kind || 'timber');
    noahCarryAnchor.add(prop);
  }

  // -----------------------------------------------------------------------
  // 4. 고대 노아 시대 소프트 로우 폴리곤 건축양식 3종 + 개울/다리 + 장막·대장간·우물
  //    ① 갈대 아치형 주택 (Reed Arch House - 첨부 이미지 1)
  //    ② 석축 기단 · 목조 프레임 · 흙벽 평지붕 주택 (Stone & Timber House - 첨부 이미지 2)
  //    ③ 진흙 벽돌 중정 평지붕 주택 (Mudbrick Courtyard House - 첨부 이미지 3)
  //    ④ 야발의 목축 장막 · 두발가인의 대장간 · 고대 돌우물 보존
  // -----------------------------------------------------------------------
  function makeLocalSolidPart(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
    return makeClayPart(geo, hexColor, x, y, z, Object.assign({ nonCached: true }, opts));
  }

  function addRotatedBoxCollider(cx, cz, rotY, localCx, localCz, halfW, halfD, extra = null) {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const wx = cx + localCx * cosR + localCz * sinR;
    const wz = cz - localCx * sinR + localCz * cosR;
    const ac = Math.abs(cosR);
    const as = Math.abs(sinR);
    const hx = halfW * ac + halfD * as;
    const hz = halfW * as + halfD * ac;
    registerWorldCollider(wx - hx, wx + hx, wz - hz, wz + hz, extra);
  }

  function finalizeSoftLowPolyBuilding(outerGrp, staticGrp) {
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(staticGrp, { registerWall: true, castShadow: true });
    } else {
      registerWallGroup(staticGrp);
    }
    outerGrp.add(staticGrp);
  }

  let streamRipples = [];
  let streamBoats = [];
  let noahWaterDroplets = [];
  let noahWaterRipples = [];
  let noahWadeState = { inWater: false, stepTimer: 0, idleRippleTimer: 0, lastX: 0, lastZ: 0, initialized: false };

  function playNoahWaterSfx(kind) {
    const ctx = (typeof getAudioCtx === 'function') ? getAudioCtx() : null;
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      if (kind === 'water_splash' || kind === 'water_step') {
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

  function clearNoahWaterSplashEffects() {
    for (let i = 0; i < noahWaterDroplets.length; i++) {
      const d = noahWaterDroplets[i];
      if (d && d.mesh) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        if (d.mesh.geometry) d.mesh.geometry.dispose();
        if (d.mesh.material) d.mesh.material.dispose();
      }
    }
    for (let i = 0; i < noahWaterRipples.length; i++) {
      const r = noahWaterRipples[i];
      if (r && r.mesh) {
        if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
        if (r.mesh.geometry) r.mesh.geometry.dispose();
      }
      if (r && r.mat) r.mat.dispose();
    }
    noahWaterDroplets = [];
    noahWaterRipples = [];
    noahWadeState = { inWater: false, stepTimer: 0, idleRippleTimer: 0, lastX: 0, lastZ: 0, initialized: false };
  }

  function spawnNoahWaterSplash(wx, wz, waterY, intensity = 1.0) {
    if (typeof worldGroup === 'undefined' || !worldGroup) return;
    const dropCount = Math.max(4, Math.round(5 + 9 * intensity));
    for (let i = 0; i < dropCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 1.8) * intensity;
      const dMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.065 + Math.random() * 0.055, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe0f2fe : 0xbae6fd, transparent: true, opacity: 0.90 })
      );
      dMesh.position.set(wx + Math.cos(ang) * 0.14, waterY + 0.08, wz + Math.sin(ang) * 0.14);
      dMesh.userData._noWallFade = true;
      worldGroup.add(dMesh);
      noahWaterDroplets.push({
        mesh: dMesh,
        vx: Math.cos(ang) * spd,
        vy: (1.7 + Math.random() * 2.2) * intensity,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.35,
        waterY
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
      rMesh.position.set(wx, waterY + 0.05, wz);
      rMesh.userData._noWallFade = true;
      worldGroup.add(rMesh);
      noahWaterRipples.push({ mesh: rMesh, mat: rMat, age: -r * 0.14, maxAge: 0.78, maxScale: 3.0 + intensity * 2.4 });
    }
  }

  function getNoahPlayerWaterSurfaceY(px, py, pz) {
    let activeY = null;
    if (px >= -122 && px <= 102) {
      const streamDist = Math.abs(pz - getStreamCenterZ(px));
      const hw = (px < -54) ? (4.55 + smoothstep(-120, -54, px) * 0.25) : 4.80;
      if (streamDist < hw) {
        const streamY = getStreamSurfaceY(px);
        const groundH = getNoahHiddenGroundHeight(px, pz);
        // 3 wooden footbridges have lowest platform topY = 0.34 vs streamY = -0.14 (+0.48m),
        // so py <= streamY + 0.14 strictly excludes bridge walking & high jumps.
        if (groundH <= streamY + 0.04 && py <= streamY + 0.14) {
          activeY = streamY;
        }
      }
    }
    if (hiddenFloodWaterMesh && hiddenFloodWaterMesh.visible && hs && hs.playerChoice !== 'board') {
      const floodY = (typeof hs.floodWaterY === 'number') ? hs.floodWaterY : -0.55;
      if (py <= floodY + 0.08) {
        activeY = (activeY === null) ? floodY : Math.max(activeY, floodY);
      }
    }
    return activeY;
  }

  function updateNoahWaterInteraction(dt) {
    for (let i = noahWaterDroplets.length - 1; i >= 0; i--) {
      const d = noahWaterDroplets[i];
      d.life -= dt;
      d.vy -= 9.2 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.y += dt * 5;
      if (d.life <= 0 || d.mesh.position.y < d.waterY - 0.08) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        if (d.mesh.geometry) d.mesh.geometry.dispose();
        if (d.mesh.material) d.mesh.material.dispose();
        noahWaterDroplets.splice(i, 1);
      }
    }
    for (let i = noahWaterRipples.length - 1; i >= 0; i--) {
      const r = noahWaterRipples[i];
      r.age += dt;
      if (r.age < 0) { r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      const t = r.age / r.maxAge;
      if (t >= 1) {
        if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        noahWaterRipples.splice(i, 1);
      } else {
        const sc = 0.7 + t * r.maxScale;
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = 0.72 * (1 - t);
      }
    }
    if (typeof playerPos === 'undefined' || !playerPos) return;
    if (!noahWadeState.initialized) {
      noahWadeState.initialized = true;
      noahWadeState.lastX = playerPos.x;
      noahWadeState.lastZ = playerPos.z;
    }
    const skipDetect = Boolean(window.noahHiddenCutsceneActive || (typeof playerGroup !== 'undefined' && playerGroup && !playerGroup.visible));
    const waterY = skipDetect ? null : getNoahPlayerWaterSurfaceY(playerPos.x, playerPos.y, playerPos.z);
    if (waterY !== null) {
      const moveDist = Math.hypot(playerPos.x - noahWadeState.lastX, playerPos.z - noahWadeState.lastZ);
      if (!noahWadeState.inWater) {
        noahWadeState.inWater = true;
        noahWadeState.stepTimer = 0.14;
        noahWadeState.idleRippleTimer = 0.7;
        spawnNoahWaterSplash(playerPos.x, playerPos.z, waterY, 1.15);
        playNoahWaterSfx('water_splash');
      } else if (moveDist > 0.04) {
        noahWadeState.stepTimer -= dt;
        if (noahWadeState.stepTimer <= 0) {
          noahWadeState.stepTimer = 0.18;
          spawnNoahWaterSplash(playerPos.x, playerPos.z, waterY, 0.65);
          playNoahWaterSfx('water_step');
        }
      } else {
        noahWadeState.idleRippleTimer -= dt;
        if (noahWadeState.idleRippleTimer <= 0) {
          noahWadeState.idleRippleTimer = 0.90;
          spawnNoahWaterSplash(playerPos.x, playerPos.z, waterY, 0.25);
        }
      }
    } else {
      noahWadeState.inWater = false;
    }
    noahWadeState.lastX = playerPos.x;
    noahWadeState.lastZ = playerPos.z;
  }

  function addReedBoatMesh(parent, x, y, z, rotY = 0, scale = 1.0) {
    const boat = new THREE.Group();
    const reedBody = '#c9a35e';
    const reedDark = '#997236';
    const ropeCol = '#6e4c1e';
    // 양끝이 뾰족하게 솟은 곡선 갈대 선체
    const hullMid = makeLocalSolidPart(new THREE.CylinderGeometry(0.46, 0.34, 2.35, 8), reedBody, 0, 0.18, 0);
    hullMid.rotation.x = Math.PI * 0.5;
    hullMid.scale.set(1.0, 1.0, 0.62);
    const prowF = makeLocalSolidPart(new THREE.ConeGeometry(0.38, 1.05, 7), reedDark, 0, 0.34, 1.48);
    prowF.rotation.x = Math.PI * 0.39;
    prowF.scale.set(0.88, 1.0, 0.65);
    const prowB = makeLocalSolidPart(new THREE.ConeGeometry(0.36, 0.98, 7), reedDark, 0, 0.32, -1.42);
    prowB.rotation.x = -Math.PI * 0.39;
    prowB.scale.set(0.88, 1.0, 0.65);
    const rimL = makeLocalSolidPart(new THREE.CylinderGeometry(0.09, 0.09, 2.45, 6), reedDark, -0.39, 0.34, 0);
    rimL.rotation.x = Math.PI * 0.5;
    const rimR = makeLocalSolidPart(new THREE.CylinderGeometry(0.09, 0.09, 2.45, 6), reedDark, 0.39, 0.34, 0);
    rimR.rotation.x = Math.PI * 0.5;
    const floorSeat = makeLocalSolidPart(new THREE.BoxGeometry(0.56, 0.08, 1.65), '#785028', 0, 0.25, 0, { castShadow: false });
    [-0.75, 0, 0.75].forEach(tz => {
      const band = makeLocalSolidPart(new THREE.TorusGeometry(0.41, 0.032, 5, 10), ropeCol, 0, 0.22, tz, { castShadow: false });
      band.scale.set(1.0, 0.64, 1.0);
      boat.add(band);
    });
    // 노 1개 얹기
    const oar = makeLocalSolidPart(new THREE.CylinderGeometry(0.025, 0.028, 1.85, 5), '#78492a', 0.16, 0.36, 0.1);
    oar.rotation.set(Math.PI * 0.46, 0.22, 0);
    boat.add(hullMid, prowF, prowB, rimL, rimR, floorSeat, oar);
    boat.scale.setScalar(scale);
    boat.rotation.y = rotY;
    boat.position.set(x, y, z);
    parent.add(boat);
    return boat;
  }

  function addStreamFootbridge(bx, width = 3.4) {
    const scz = getStreamCenterZ(bx);
    const halfW = width * 0.5;
    const spanHalfZ = 4.60;
    const woodMain = '#8d562c';
    const woodDark = '#62391a';
    const woodLite = '#b47842';
    const grp = new THREE.Group();
    const staticGrp = new THREE.Group();

    // 물속 나무 교각 기둥 6개 (깊어진 -1.48m 바닥에 단단히 안착)
    [-halfW + 0.18, halfW - 0.18].forEach(px => {
      [-2.8, 0, 2.8].forEach(pz => {
        const postH = (pz === 0) ? 2.45 : 2.15;
        const post = makeLocalSolidPart(new THREE.CylinderGeometry(0.14, 0.17, postH, 6), woodDark, px, -1.55 + postH * 0.5, pz);
        staticGrp.add(post);
      });
    });

    // 완만한 아치형 목재 판자 데크 (11단 널빤지 — 푸른 개울물 위 여유 높이 확보)
    const plankCount = 11;
    for (let i = 0; i < plankCount; i++) {
      const u = i / (plankCount - 1); // 0..1
      const lz = -spanHalfZ + u * spanHalfZ * 2;
      const archY = 0.28 + Math.sin(u * Math.PI) * 0.46;
      const slopePitch = Math.cos(u * Math.PI) * 0.13;
      const plank = makeLocalSolidPart(
        new THREE.BoxGeometry(width, 0.16, 0.72),
        (i % 2 === 0) ? woodMain : woodLite,
        0, archY, lz
      );
      plank.rotation.x = -slopePitch;
      staticGrp.add(plank);
    }

    // 양측 보행 난간 기둥 & 가로 손잡이 (시선 투과 방해 없음)
    [-halfW + 0.14, halfW - 0.14].forEach(rx => {
      const postZs = [-3.6, -1.8, 0, 1.8, 3.6];
      const railPts = postZs.map(pz => {
        const u = (pz + spanHalfZ) / (spanHalfZ * 2);
        const py = 0.28 + Math.sin(u * Math.PI) * 0.46;
        const post = makeLocalSolidPart(new THREE.CylinderGeometry(0.08, 0.09, 0.92, 6), woodDark, rx, py + 0.46, pz);
        staticGrp.add(post);
        return new THREE.Vector3(rx, py + 0.88, pz);
      });
      for (let i = 0; i < railPts.length - 1; i++) {
        addSegmentedTimber(staticGrp, railPts[i], railPts[i + 1], 0.06, 0.06, woodLite, 6, { nonCached: true });
      }
    });

    finalizeSoftLowPolyBuilding(grp, staticGrp);
    grp.traverse(ch => { if (ch.isMesh) ch.userData._noWallFade = true; });
    grp.position.set(bx, 0, scz);
    worldGroup.add(grp);

    // 계단식 보행 플랫폼 (걷기만으로 부드럽게 횡단)
    if (typeof platforms !== 'undefined') {
      const segs = [
        { z0: -4.65, z1: -2.6, y: 0.34 },
        { z0: -2.6, z1: -1.0, y: 0.56 },
        { z0: -1.0, z1:  1.0, y: 0.74 },
        { z0:  1.0, z1:  2.6, y: 0.56 },
        { z0:  2.6, z1:  4.65, y: 0.34 }
      ];
      segs.forEach(sg => {
        platforms.push({ minX: bx - halfW + 0.15, maxX: bx + halfW - 0.15, minZ: scz + sg.z0, maxZ: scz + sg.z1, topY: sg.y });
      });
    }
    // 양측 다리 난간 얇은 충돌체
    registerWorldCollider(bx - halfW - 0.12, bx - halfW + 0.26, scz - 3.8, scz + 3.8, { wallOnly: true });
    registerWorldCollider(bx + halfW - 0.26, bx + halfW + 0.12, scz - 3.8, scz + 3.8, { wallOnly: true });
  }

  let hiddenStreamWaterMesh = null;
  function buildNoahHiddenStreamAndBridges() {
    streamRipples = [];
    streamBoats = [];
    hiddenStreamWaterMesh = null;
    const bridgeXs = [-14.5, 3.3, 24.5];
    const isNearBridge = (x) => bridgeXs.some(bx => Math.abs(x - bx) < 3.6);

    // 1) 서쪽 수원지 구릉에서 흘러내려 맵을 가로지르는 EP4 스타일 버텍스 컬러 소프트 로우폴리 개울 수면
    const verts = [];
    const waterColors = [];
    const stepX = 1.6;
    const bandFracs = [-1.0, -0.46, 0.0, 0.46, 1.0];
    const cShoreAqua = new THREE.Color('#73c7c8');
    const cMidTeal = new THREE.Color('#2ea3c2');
    const cDeepCobalt = new THREE.Color('#168ab8');
    const cCascadeFoam = new THREE.Color('#e0f7fa');
    const tmpWCol = new THREE.Color();

    const pushOrientedWaterTri = (a, b, c, baseCol, lumJitter) => {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const ny = e1z * e2x - e1x * e2z;
      if (ny < 0) {
        verts.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
      } else {
        verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      }
      tmpWCol.copy(baseCol);
      tmpWCol.r = Math.max(0, Math.min(1, tmpWCol.r * (1 + lumJitter)));
      tmpWCol.g = Math.max(0, Math.min(1, tmpWCol.g * (1 + lumJitter)));
      tmpWCol.b = Math.max(0, Math.min(1, tmpWCol.b * (1 + lumJitter)));
      for (let k = 0; k < 3; k++) {
        waterColors.push(tmpWCol.r, tmpWCol.g, tmpWCol.b);
      }
    };

    for (let x = -122; x < 102; x += stepX) {
      const x0 = x, x1 = x + stepX;
      const z0 = getStreamCenterZ(x0), z1 = getStreamCenterZ(x1);
      const y0Base = getStreamSurfaceY(x0), y1Base = getStreamSurfaceY(x1);
      const hw0 = (x0 < -54) ? (4.55 + smoothstep(-120, -54, x0) * 0.25) : 4.80;
      const hw1 = (x1 < -54) ? (4.55 + smoothstep(-120, -54, x1) * 0.25) : 4.80;
      const slopeSteep = Math.abs(y0Base - y1Base) / stepX;

      for (let s = 0; s < bandFracs.length - 1; s++) {
        const fL = bandFracs[s], fR = bandFracs[s + 1];
        const wMaskL = Math.abs(fL) > 0.9 ? 0 : 1;
        const wMaskR = Math.abs(fR) > 0.9 ? 0 : 1;
        const wave0 = Math.sin(x0 * 0.35 + fL * 2.1) * 0.018 * wMaskL;
        const wave1 = Math.sin(x1 * 0.35 + fR * 2.1) * 0.018 * wMaskR;

        const a = [x0, y0Base + wave0, z0 + fL * hw0];
        const b = [x1, y1Base + wave1, z1 + fL * hw1];
        const c = [x1, y1Base + wave0, z1 + fR * hw1];
        const d = [x0, y0Base + wave1, z0 + fR * hw0];

        const isCenter = (s === 1 || s === 2);
        const triBase = new THREE.Color().copy(isCenter ? cDeepCobalt : cShoreAqua);
        if (isCenter) triBase.lerp(cMidTeal, 0.45);
        if (slopeSteep > 0.05) {
          triBase.lerp(cCascadeFoam, Math.min(0.68, slopeSteep * 1.45));
        }
        const h1 = (Math.sin(x0 * 11.7 + s * 7.3) * 0.5) * 0.07;
        const h2 = (Math.cos(x1 * 13.1 - s * 5.9) * 0.5) * 0.07;
        pushOrientedWaterTri(a, d, b, triBase, h1);
        pushOrientedWaterTri(b, d, c, triBase, h2);
      }
    }
    const waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    waterGeo.setAttribute('color', new THREE.Float32BufferAttribute(waterColors, 3));
    waterGeo.computeVertexNormals();
    const waterMat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      flatShading: true,
      shininess: 0,
      specular: 0x000000,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.castShadow = false;
    waterMesh.receiveShadow = true;
    waterMesh.renderOrder = -8;
    waterMesh.userData._noWallFade = true;
    worldGroup.add(waterMesh);
    hiddenStreamWaterMesh = waterMesh;

    // 수원지 고지대 발원 바위·능선·여울 바위·흰 포말 장식 (더 위쪽에서 쏟아지는 물줄기 연출)
    const hillSpringGrp = new THREE.Group();
    const springStoneCols = ['#847c70', '#9e9587', '#78716c', '#a8a29e'];
    const srcZ = getStreamCenterZ(-120);
    [
      { dx: -121.5, dz: srcZ - 3.6, r: 2.1 },
      { dx: -121.0, dz: srcZ + 3.6, r: 2.2 },
      { dx: -123.0, dz: srcZ - 1.2, r: 1.75 },
      { dx: -122.5, dz: srcZ + 1.4, r: 1.65 }
    ].forEach((sb, idx) => {
      const by = getNoahHiddenGroundHeight(sb.dx, sb.dz);
      const rock = makeLocalSolidPart(new THREE.DodecahedronGeometry(sb.r, 0), springStoneCols[idx % springStoneCols.length], sb.dx, by + sb.r * 0.42, sb.dz);
      rock.scale.set(1.28, 0.86, 1.12);
      rock.rotation.y = idx * 0.7;
      hillSpringGrp.add(rock);
    });
    for (let sx = -120; sx <= -52; sx += 3.5) {
      const sz = getStreamCenterZ(sx);
      [-1, 1].forEach((side, sIdx) => {
        const bx = sx + ((sIdx === 0) ? 0.6 : -0.5);
        const bz = sz + side * (3.45 + (Math.abs(Math.sin(sx * 1.9)) * 0.95));
        const by = getNoahHiddenGroundHeight(bx, bz);
        const r = 0.85 + Math.abs(Math.cos(sx * 2.3 + side)) * 0.65;
        const rock = makeLocalSolidPart(new THREE.DodecahedronGeometry(r, 0), springStoneCols[Math.abs(Math.round(sx)) % springStoneCols.length], bx, by + r * 0.35, bz);
        rock.scale.set(1.25, 0.72, 1.05);
        rock.rotation.y = sx * 0.4;
        hillSpringGrp.add(rock);
      });
      // 수원지 계곡 하얀 물거품 폴리곤 (상부 발원지 흰 포말 강화)
      const fy = getStreamSurfaceY(sx) + 0.08;
      const foamR = (sx < -102) ? 0.68 : 0.46;
      const foam = makeLocalSolidPart(new THREE.DodecahedronGeometry(foamR, 0), '#e0f7fa', sx, fy, sz + Math.sin(sx) * 0.75, { castShadow: false });
      foam.scale.set(1.45, 0.28, 1.15);
      hillSpringGrp.add(foam);
    }
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(hillSpringGrp, { registerWall: false, castShadow: true });
    }
    hillSpringGrp.traverse(ch => { ch.userData._noWallFade = true; });
    worldGroup.add(hillSpringGrp);

    // 수원지 고지대부터 골짜기까지 흐르는 물결 하이라이트 띠 34개
    for (let i = 0; i < 34; i++) {
      const rx = -118 + i * 6.0;
      const rMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, 0.04, 0.26),
        makeMatteMat('#e0f7fa', { emissive: 0xbae6fd, emissiveIntensity: 0.28, transparent: true, opacity: 0.72, castShadow: false })
      );
      rMesh.castShadow = false;
      rMesh.receiveShadow = false;
      rMesh.userData._noWallFade = true;
      const zOff = ((i % 3) - 1) * 0.82;
      rMesh.position.set(rx, getStreamSurfaceY(rx) + 0.05, getStreamCenterZ(rx) + zOff);
      worldGroup.add(rMesh);
      streamRipples.push({ mesh: rMesh, x: rx, zOff, speed: 1.85 + (i % 3) * 0.45 });
    }

    // 2) 다리 3개 (서측 · 중앙 메인도로 · 동측)
    addStreamFootbridge(-14.5, 3.2);
    addStreamFootbridge(3.3, 4.4);
    addStreamFootbridge(24.5, 3.2);

    // 3) 개울가 갈대 숲 & 둥근 강변 돌 (병합 그룹 — 수면·제방 교차선 따라 밀착 배치)
    const bankStatic = new THREE.Group();
    for (let x = -54; x <= 62; x += 3.6) {
      if (isNearBridge(x)) continue;
      const cz = getStreamCenterZ(x);
      [-1, 1].forEach((side, sIdx) => {
        const hHash = Math.abs(Math.sin(x * 12.7 + side * 4.3));
        if (hHash < 0.22) return;
        const rx = x + (hHash - 0.5) * 1.3;
        const rz = cz + side * (4.15 + (hHash * 0.85));
        const ry = getNoahHiddenGroundHeight(rx, rz);
        // 갈대 다발 3줄기
        for (let k = 0; k < 3; k++) {
          const sx = rx + (k - 1) * 0.16;
          const sz = rz + ((k % 2) - 0.5) * 0.14;
          const h = 0.72 + ((k + sIdx) % 3) * 0.18;
          const stalk = makeLocalSolidPart(new THREE.CylinderGeometry(0.025, 0.042, h, 4), (k % 2 === 0) ? '#7fa03c' : '#96b34b', sx, ry + h * 0.5 - 0.05, sz, { castShadow: false });
          stalk.rotation.z = (k - 1) * 0.12;
          bankStatic.add(stalk);
          if (k === 1 && hHash > 0.55) {
            const cat = makeLocalSolidPart(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 5), '#6b4226', sx - 0.04, ry + h - 0.05, sz, { castShadow: false });
            bankStatic.add(cat);
          }
        }
        // 간간이 강변 둥근 돌
        if (hHash > 0.64) {
          const st = makeLocalSolidPart(new THREE.DodecahedronGeometry(0.28 + hHash * 0.14, 0), (sIdx === 0) ? '#8d8476' : '#a39988', rx + 0.45, ry + 0.10, rz - side * 0.35);
          st.scale.set(1.25, 0.62, 1.05);
          bankStatic.add(st);
        }
      });
    }
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(bankStatic, { registerWall: false, castShadow: false });
    }
    bankStatic.traverse(ch => { ch.userData._noWallFade = true; });
    worldGroup.add(bankStatic);

    // 4) 갈대 아치형 주택 앞 개울가에 정박한 메소포타미아 갈대 배 2척 (waterY = -0.14 연동)
    const valleyWaterY = -0.14;
    [
      { x: -24.0, zOff: -1.15, rotY: Math.PI * 0.46, sc: 0.92 },
      { x: 18.2, zOff: 1.15, rotY: -Math.PI * 0.54, sc: 0.95 }
    ].forEach((b, idx) => {
      const bz = getStreamCenterZ(b.x) + b.zOff;
      const boat = addReedBoatMesh(worldGroup, b.x, valleyWaterY - 0.02, bz, b.rotY, b.sc);
      boat.traverse(ch => { if (ch.isMesh) ch.userData._noWallFade = true; });
      streamBoats.push({ mesh: boat, baseY: valleyWaterY - 0.02, baseRotY: b.rotY, phase: idx * 1.9 });
    });
  }

  // ① 갈대 아치형 주택 (첨부 이미지 1: Mudhif 볼트 + 쌍둥이 갈대 기둥 & 양뿔 소용돌이 장식)
  function addSoftLowPolyReedArchHouse(cx, cz, rotY = 0, opts = {}) {
    const by = getNoahHiddenGroundHeight(cx, cz);
    const scale = opts.scale || 1.0;
    const grp = new THREE.Group();
    const staticGrp = new THREE.Group();

    const reedMain = opts.reedMain || '#d8b777';
    const reedLite = '#e5ca90';
    const reedShade = '#b8904f';
    const reedBundle = '#966d34';
    const ropeCol = '#6e4c20';
    const padCol = '#a68254';
    const darkInterior = '#22150c';

    // 다진 흙 기단 & 하단 역청/진흙 방수 턱
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(5.6, 0.28, 8.2), padCol, 0, 0.14, 0));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(5.05, 0.34, 7.6), '#8b683b', 0, 0.42, 0));

    // 아치형 갈대 터널 볼트 본체 (가로 매트 띠 층감 표현)
    const vaultGeo = new THREE.CylinderGeometry(2.42, 2.42, 7.35, 12, 1, false, 0, Math.PI);
    vaultGeo.rotateZ(Math.PI * 0.5);
    vaultGeo.rotateY(Math.PI * 0.5);
    const vault = makeLocalSolidPart(vaultGeo, reedMain, 0, 0.55, 0, { side: THREE.DoubleSide });
    vault.scale.set(1.0, 1.24, 1.0);
    staticGrp.add(vault);

    // 7개의 굵은 포물선 갈대 묶음 아치 늑골 + 가로 연결 갈대 보
    const ribZs = [-3.55, -2.35, -1.18, 0.0, 1.18, 2.35, 3.55];
    ribZs.forEach((rz, idx) => {
      const pts = [
        new THREE.Vector3(-2.48, 0.30, rz),
        new THREE.Vector3(-2.32, 1.85, rz),
        new THREE.Vector3(-1.46, 3.12, rz),
        new THREE.Vector3(0.00, 3.62, rz),
        new THREE.Vector3(1.46, 3.12, rz),
        new THREE.Vector3(2.32, 1.85, rz),
        new THREE.Vector3(2.48, 0.30, rz)
      ];
      for (let i = 0; i < pts.length - 1; i++) {
        addSegmentedTimber(staticGrp, pts[i], pts[i + 1], 0.21, 0.19, (idx === 6) ? reedLite : reedBundle, 7, { nonCached: true });
      }
      // 늑골 위 밧줄 결속 띠
      if (idx % 2 === 0) {
        addCylinder(staticGrp, 0.24, 0.24, 0.12, 7, ropeCol, 0, 3.64, rz, Math.PI * 0.5, 0, 0, { nonCached: true, castShadow: false });
      }
    });
    // 가로 연결 갈대 보 (좌/우 2단)
    [-2.22, 2.22].forEach(sx => {
      addCylinder(staticGrp, 0.10, 0.10, 7.35, 6, reedBundle, sx, 1.80, 0, Math.PI * 0.5, 0, 0, { nonCached: true });
    });
    [-1.42, 1.42].forEach(sx => {
      addCylinder(staticGrp, 0.09, 0.09, 7.35, 6, reedShade, sx, 3.05, 0, Math.PI * 0.5, 0, 0, { nonCached: true });
    });

    // 후면 반원 벽 + 전면 엮은 벽 & 아치형 어두운 출입구
    const backWall = makeLocalSolidPart(new THREE.CylinderGeometry(2.34, 2.34, 0.24, 12, 1, false, 0, Math.PI), reedShade, 0, 0.56, -3.55);
    backWall.scale.set(1.0, 1.22, 1.0);
    backWall.rotation.x = Math.PI * 0.5;
    backWall.rotation.z = Math.PI * 0.5;
    const frontFace = makeLocalSolidPart(new THREE.CylinderGeometry(2.32, 2.32, 0.22, 12, 1, false, 0, Math.PI), reedLite, 0, 0.56, 3.45);
    frontFace.scale.set(1.0, 1.20, 1.0);
    frontFace.rotation.x = Math.PI * 0.5;
    frontFace.rotation.z = Math.PI * 0.5;
    staticGrp.add(backWall, frontFace);

    // 아치 출입구 프레임 & 어두운 내부 공간
    const doorVoid = makeLocalSolidPart(new THREE.BoxGeometry(1.38, 1.85, 0.34), darkInterior, 0, 1.18, 3.48, { castShadow: false });
    const doorArch = makeLocalSolidPart(new THREE.CylinderGeometry(0.69, 0.69, 0.36, 10), darkInterior, 0, 2.10, 3.48, { castShadow: false });
    doorArch.rotation.x = Math.PI * 0.5;
    staticGrp.add(doorVoid, doorArch);

    // 하단 측면 & 전면 격자창 패널
    [-2.42, 2.42].forEach(lx => {
      [-2.0, 0.0, 2.0].forEach(lz => {
        const panel = makeLocalSolidPart(new THREE.BoxGeometry(0.14, 0.92, 1.12), '#593e1e', lx, 0.96, lz, { castShadow: false });
        const lattice1 = makeLocalSolidPart(new THREE.BoxGeometry(0.18, 0.08, 1.08), reedLite, lx, 0.96, lz, { castShadow: false });
        lattice1.rotation.x = 0.58;
        const lattice2 = makeLocalSolidPart(new THREE.BoxGeometry(0.18, 0.08, 1.08), reedLite, lx, 0.96, lz, { castShadow: false });
        lattice2.rotation.x = -0.58;
        staticGrp.add(panel, lattice1, lattice2);
      });
    });

    // 첨부 이미지 1 시그니처: 출입구 양옆 쌍둥이 갈대 묶음 기둥 + 꼭대기 쌍소용돌이(볼류트) 장식!
    [-1.08, 1.08].forEach((px, pIdx) => {
      addCylinder(staticGrp, 0.28, 0.36, 4.35, 8, reedLite, px, 2.28, 3.68, 0, 0, 0, { nonCached: true });
      // 결속 밧줄 고리 5줄
      [0.85, 1.65, 2.45, 3.25, 4.05].forEach(ry => {
        const ring = makeLocalSolidPart(new THREE.TorusGeometry(0.32, 0.045, 5, 10), ropeCol, px, ry, 3.68, { castShadow: false });
        ring.rotation.x = Math.PI * 0.5;
        staticGrp.add(ring);
      });
      // 쌍소용돌이(양뿔형 볼류트) 꼭대기
      [-0.22, 0.22].forEach((vx, vIdx) => {
        const scrollOuter = makeLocalSolidPart(new THREE.TorusGeometry(0.21, 0.068, 6, 10), reedBundle, px + vx, 4.62, 3.68);
        scrollOuter.rotation.z = (vIdx === 0 ? 0.2 : -0.2);
        const scrollCore = makeLocalSolidPart(new THREE.DodecahedronGeometry(0.11, 0), reedShade, px + vx, 4.62, 3.68, { castShadow: false });
        staticGrp.add(scrollOuter, scrollCore);
      });
      // 바깥쪽 작은 뾰족 보조 갈대 기둥
      const cornerX = (pIdx === 0 ? -2.35 : 2.35);
      addCylinder(staticGrp, 0.14, 0.24, 3.35, 7, reedMain, cornerX, 1.78, 3.60, 0, 0, 0, { nonCached: true });
      addCylinder(staticGrp, 0.02, 0.15, 0.58, 6, reedShade, cornerX, 3.72, 3.60, 0, 0, 0, { nonCached: true });
    });

    // 문 앞 소품: 테라코타 물항아리 2개 · 바구니 · 기댄 갈대 단 · 야외 진흙 화덕
    addCylinder(staticGrp, 0.20, 0.15, 0.50, 8, '#c26939', -1.62, 0.42, 4.08, 0, 0, 0, { nonCached: true });
    addCylinder(staticGrp, 0.17, 0.13, 0.40, 8, '#a65429', 1.65, 0.36, 4.02, 0, 0, 0, { nonCached: true });
    addCylinder(staticGrp, 0.22, 0.18, 0.30, 8, '#caa262', 2.15, 0.28, 3.85, 0, 0, 0, { nonCached: true, castShadow: false });
    // 기댄 갈대 묶음
    const sheaf = makeLocalSolidPart(new THREE.CylinderGeometry(0.14, 0.18, 1.45, 6), reedShade, -2.65, 0.85, 1.2);
    sheaf.rotation.z = -0.26;
    staticGrp.add(sheaf);
    // 작은 화덕 받침
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.88, 0.28, 0.78), '#b58d5a', 1.48, 0.14, 4.68));

    finalizeSoftLowPolyBuilding(grp, staticGrp);

    // 화덕 깜빡이는 불씨 (정적 병합 제외)
    const emberMat = makeMatteMat('#ff7a29', { emissive: 0xea580c, emissiveIntensity: 0.95, castShadow: false });
    const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), emberMat);
    ember.position.set(1.48, 0.32, 4.68);
    ember.userData._noWallFade = true;
    forgeEmberMeshes.push(ember);
    grp.add(ember);

    grp.scale.setScalar(scale);
    grp.rotation.y = rotY;
    grp.position.set(cx, by, cz);
    worldGroup.add(grp);

    addRotatedBoxCollider(cx, cz, rotY, 0, 0, 2.68 * scale, 3.85 * scale);
    grp.userData.shelterDoor = {
      approach: localToWorldXZ(cx, cz, rotY, 0, 4.95, scale),
      enter: localToWorldXZ(cx, cz, rotY, 0, 3.05, scale)
    };
    return grp;
  }

  // ② 석축 기단 · 목조 프레임 · 흙벽 평지붕 주택 (첨부 이미지 2)
  function addSoftLowPolyStoneTimberHouse(cx, cz, rotY = 0, opts = {}) {
    const by = getNoahHiddenGroundHeight(cx, cz);
    const scale = opts.scale || 1.0;
    const isL = opts.lShape !== false;
    const grp = new THREE.Group();
    const staticGrp = new THREE.Group();

    const stoneCols = ['#b8a890', '#a4937a', '#8e7d65', '#c8b8a0'];
    const plasterMain = opts.plasterCol || '#e1c99a';
    const plasterShade = '#d1b582';
    const plasterPatch = '#c39e68';
    const timberDark = '#5d3b20';
    const timberMid = '#784e2d';
    const timberLite = '#8f603a';
    const roofEarth = '#cba976';
    const eaveThatch = '#9a7846';
    const darkVoid = '#24180f';

    // 볼륨 블록 정의 (L자형 또는 직사각형)
    const blocks = isL
      ? [
          { cx: -0.95, cz: -0.25, w: 4.5, d: 4.9, h: 3.15 }, // 본채 (좌측 + 후면)
          { cx: 1.95,  cz: -1.15, w: 3.3, d: 3.1, h: 3.05 }  // 우측 날개
        ]
      : [
          { cx: 0, cz: 0, w: 5.4, d: 4.4, h: 3.10 }
        ];

    const stoneBaseH = 0.92;
    const hasFieldstone = (typeof createIrregularFieldstoneGeo === 'function');

    // 1) 다면체 자연석 석축 기단 (2~3단 엇갈림 적층)
    blocks.forEach((b, bIdx) => {
      // 내부 코어(틈새 가림)
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w - 0.18, stoneBaseH, b.d - 0.18), '#8a7a64', b.cx, stoneBaseH * 0.5, b.cz));

      const x0 = b.cx - b.w * 0.5, x1 = b.cx + b.w * 0.5;
      const z0 = b.cz - b.d * 0.5, z1 = b.cz + b.d * 0.5;
      const courses = 3;
      for (let c = 0; c < courses; c++) {
        const cy = 0.16 + c * 0.30;
        const step = 0.68;
        // 앞·뒤 벽 자연석
        for (let px = x0 + 0.32; px <= x1 - 0.25; px += step) {
          const sx = px + ((c % 2 === 0) ? -0.10 : 0.12);
          [z0 + 0.12, z1 - 0.12].forEach((pz, sIdx) => {
            const seed = Math.abs(Math.round((sx + pz) * 13 + c * 7 + bIdx * 17)) + 1;
            const geo = hasFieldstone
              ? createIrregularFieldstoneGeo(0.64, 0.34, 0.42, seed)
              : new THREE.DodecahedronGeometry(0.32, 0);
            const stone = makeLocalSolidPart(geo, stoneCols[(seed + sIdx) % stoneCols.length], sx, cy, pz);
            if (!hasFieldstone) stone.scale.set(1.25, 0.65, 0.82);
            staticGrp.add(stone);
          });
        }
        // 좌·우 벽 자연석
        for (let pz = z0 + 0.45; pz <= z1 - 0.35; pz += step) {
          const sz = pz + ((c % 2 === 0) ? 0.10 : -0.10);
          [x0 + 0.12, x1 - 0.12].forEach((px, sIdx) => {
            const seed = Math.abs(Math.round((px + sz) * 17 + c * 11 + bIdx * 19)) + 3;
            const geo = hasFieldstone
              ? createIrregularFieldstoneGeo(0.42, 0.34, 0.64, seed)
              : new THREE.DodecahedronGeometry(0.32, 0);
            const stone = makeLocalSolidPart(geo, stoneCols[(seed + sIdx) % stoneCols.length], px, cy, sz);
            if (!hasFieldstone) stone.scale.set(0.82, 0.65, 1.25);
            staticGrp.add(stone);
          });
        }
      }

      // 2) 상부 황토 미장 벽체 & 벗겨진 흙벽 패치
      const wallH = b.h - stoneBaseH;
      const wallMidY = stoneBaseH + wallH * 0.5;
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w - 0.14, wallH, b.d - 0.14), plasterMain, b.cx, wallMidY, b.cz));
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w * 0.42, wallH * 0.55, b.d - 0.04), plasterPatch, b.cx - b.w * 0.18, stoneBaseH + wallH * 0.32, b.cz, { castShadow: false }));

      // 3) 모서리 & 중간 목조 기둥 + 상단 도리 보
      const corners = [
        [x0 + 0.10, z0 + 0.10], [x1 - 0.10, z0 + 0.10],
        [x0 + 0.10, z1 - 0.10], [x1 - 0.10, z1 - 0.10],
        [b.cx, z1 - 0.08], [x1 - 0.08, b.cz]
      ];
      corners.forEach(p => {
        addCylinder(staticGrp, 0.11, 0.13, wallH + 0.12, 6, timberDark, p[0], wallMidY, p[1], 0, 0, 0, { nonCached: true });
      });

      // 처마 아래 통나무 서까래 돌출(전후좌우)
      const beamY = b.h + 0.06;
      for (let lx = x0 + 0.35; lx <= x1 - 0.30; lx += 0.62) {
        addCylinder(staticGrp, 0.08, 0.085, b.d + 0.68, 6, timberMid, lx, beamY, b.cz, Math.PI * 0.5, 0, 0, { nonCached: true });
      }
      for (let lz = z0 + 0.35; lz <= z1 - 0.30; lz += 0.72) {
        addCylinder(staticGrp, 0.075, 0.08, b.w + 0.62, 6, timberDark, b.cx, beamY + 0.10, lz, 0, 0, Math.PI * 0.5, { nonCached: true });
      }

      // 4) 갈대 처마 띠 & 층층이 다진 흙 평지붕 + 테두리 목재 난간
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w + 0.52, 0.14, b.d + 0.52), eaveThatch, b.cx, b.h + 0.18, b.cz));
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w + 0.36, 0.26, b.d + 0.36), roofEarth, b.cx, b.h + 0.36, b.cz));
      // 지붕 외곽 얕은 흙턱 테두리
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w + 0.42, 0.14, 0.24), plasterShade, b.cx, b.h + 0.52, z1 + 0.08));
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(b.w + 0.42, 0.14, 0.24), plasterShade, b.cx, b.h + 0.52, z0 - 0.08));
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.24, 0.14, b.d + 0.32), plasterShade, x0 - 0.08, b.h + 0.52, b.cz));
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.24, 0.14, b.d + 0.32), plasterShade, x1 + 0.08, b.h + 0.52, b.cz));

      // 지붕 위 작은 마른 풀숲 2개
      staticGrp.add(makeLocalSolidPart(new THREE.DodecahedronGeometry(0.18, 0), '#b48a46', b.cx - b.w * 0.22, b.h + 0.56, b.cz - 0.3, { castShadow: false }));
      staticGrp.add(makeLocalSolidPart(new THREE.DodecahedronGeometry(0.15, 0), '#9c783c', b.cx + b.w * 0.20, b.h + 0.54, b.cz + 0.4, { castShadow: false }));
    });

    // 5) 출입문(엮은 나무문 + 굵은 상인방) & 작은 사각 창문들
    const mainB = blocks[0];
    const doorZ = mainB.cz + mainB.d * 0.5 - 0.02;
    const doorX = mainB.cx + (isL ? 0.45 : 0.0);
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.18, 1.88, 0.22), timberDark, doorX, 1.02, doorZ));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.92, 1.66, 0.26), '#855834', doorX, 0.94, doorZ + 0.02));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.42, 0.22, 0.28), timberMid, doorX, 1.98, doorZ + 0.04));

    // 전면/측면 작은 사각 창문 (깊은 음영 + 목재 인방)
    const winSpecs = isL
      ? [
          { x: mainB.cx - 1.15, y: 2.02, z: doorZ + 0.02, ry: 0 },
          { x: blocks[1].cx + 0.2, y: 2.02, z: blocks[1].cz + blocks[1].d * 0.5 + 0.02, ry: 0 },
          { x: blocks[1].cx + blocks[1].w * 0.5 + 0.02, y: 2.02, z: blocks[1].cz, ry: Math.PI * 0.5 }
        ]
      : [
          { x: -1.45, y: 2.02, z: doorZ + 0.02, ry: 0 },
          { x:  1.45, y: 2.02, z: doorZ + 0.02, ry: 0 },
          { x:  mainB.w * 0.5 + 0.02, y: 2.02, z: 0, ry: Math.PI * 0.5 }
        ];
    winSpecs.forEach(w => {
      const wf = new THREE.Group();
      wf.add(makeLocalSolidPart(new THREE.BoxGeometry(0.58, 0.58, 0.16), timberDark, 0, 0, 0, { castShadow: false }));
      wf.add(makeLocalSolidPart(new THREE.BoxGeometry(0.42, 0.42, 0.20), darkVoid, 0, 0, 0.02, { castShadow: false }));
      wf.add(makeLocalSolidPart(new THREE.BoxGeometry(0.72, 0.12, 0.24), timberMid, 0, 0.34, 0.02, { castShadow: false }));
      wf.rotation.y = w.ry;
      wf.position.set(w.x, w.y, w.z);
      staticGrp.add(wf);
    });

    // 6) 외벽에 기댄 목조 사다리 (이미지 2 우측 사다리 재현)
    const ladPivot = new THREE.Group();
    const ladX = isL ? (blocks[1].cx + blocks[1].w * 0.5 + 0.42) : (mainB.w * 0.5 + 0.42);
    const ladZ = isL ? blocks[1].cz : 0.4;
    const ladH = 3.85;
    [-0.24, 0.24].forEach(rz => {
      addCylinder(ladPivot, 0.045, 0.055, ladH, 5, timberMid, 0, ladH * 0.5, rz, 0, 0, 0, { nonCached: true });
    });
    for (let ry = 0.42; ry < ladH - 0.2; ry += 0.46) {
      addCylinder(ladPivot, 0.032, 0.032, 0.52, 5, timberLite, 0, ry, 0, Math.PI * 0.5, 0, 0, { nonCached: true, castShadow: false });
    }
    ladPivot.position.set(ladX + 0.52, 0, ladZ);
    ladPivot.rotation.z = 0.24;
    staticGrp.add(ladPivot);

    // 7) 마당 소품: 장작 통나무 더미 · 항아리 · 맷돌 · 바구니
    const propZ = isL ? (blocks[1].cz + blocks[1].d * 0.5 + 0.75) : (doorZ + 0.85);
    const propX = isL ? (blocks[1].cx - 0.35) : -1.55;
    // 장작 더미 3개
    for (let i = 0; i < 3; i++) {
      addCylinder(staticGrp, 0.12, 0.13, 1.45, 6, (i % 2 === 0) ? '#7b4d27' : '#966235', propX - 1.35 + i * 0.18, 0.14 + (i === 2 ? 0.16 : 0), propZ + 0.4, Math.PI * 0.5, 0.25, 0, { nonCached: true });
    }
    // 테라코타 항아리 & 둥근 돌 맷돌
    addCylinder(staticGrp, 0.21, 0.15, 0.48, 8, '#b86234', propX + 0.45, 0.24, propZ, 0, 0, 0, { nonCached: true });
    addCylinder(staticGrp, 0.28, 0.30, 0.16, 8, '#94a3b8', propX + 1.08, 0.08, propZ + 0.18, 0, 0, 0, { nonCached: true, castShadow: false });
    addCylinder(staticGrp, 0.20, 0.22, 0.12, 8, '#cbd5e1', propX + 1.08, 0.22, propZ + 0.18, 0, 0, 0, { nonCached: true, castShadow: false });

    finalizeSoftLowPolyBuilding(grp, staticGrp);
    grp.scale.setScalar(scale);
    grp.rotation.y = rotY;
    grp.position.set(cx, by, cz);
    worldGroup.add(grp);

    blocks.forEach(b => {
      addRotatedBoxCollider(cx, cz, rotY, b.cx, b.cz, (b.w * 0.5 + 0.18) * scale, (b.d * 0.5 + 0.18) * scale);
    });
    grp.userData.shelterDoor = {
      approach: localToWorldXZ(cx, cz, rotY, doorX, doorZ + 1.55, scale),
      enter: localToWorldXZ(cx, cz, rotY, doorX, doorZ - 0.40, scale)
    };
    return grp;
  }

  // ③ 진흙 벽돌 중정 평지붕 주택 (첨부 이미지 3: 어도비 본체 + 돌출 대들보 + 트인 중정 담장 + 화덕·사다리·옥상 소품)
  function addSoftLowPolyMudbrickCourtyardHouse(cx, cz, rotY = 0, opts = {}) {
    const by = getNoahHiddenGroundHeight(cx, cz);
    const scale = opts.scale || 1.0;
    const grp = new THREE.Group();
    const staticGrp = new THREE.Group();

    const adobeMain = opts.adobeCol || '#dfc092';
    const adobeShade = '#cba471';
    const adobeDark = '#b88f5a';
    const brickPatch = '#b47c4f';
    const timberDark = '#633e22';
    const timberMid = '#855832';
    const strawCol = '#d8b76e';
    const darkVoid = '#26180e';

    // 1) 본체 매스 (후면 z = -1.35, 폭 6.8m × 깊이 3.6m × 높이 3.25m)
    const bodyW = 6.8, bodyD = 3.6, bodyH = 3.25, bodyZ = -1.35;
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(bodyW, bodyH, bodyD), adobeMain, 0, bodyH * 0.5, bodyZ));
    // 부드러운 코너 버팀벽 (직각 딱딱함 완화)
    [[-bodyW * 0.5, bodyZ - bodyD * 0.5], [bodyW * 0.5, bodyZ - bodyD * 0.5], [-bodyW * 0.5, bodyZ + bodyD * 0.5], [bodyW * 0.5, bodyZ + bodyD * 0.5]].forEach(c => {
      addCylinder(staticGrp, 0.24, 0.30, bodyH + 0.12, 6, adobeShade, c[0], (bodyH + 0.12) * 0.5, c[1], 0, 0, 0, { nonCached: true });
    });
    // 노출 진흙벽돌 패치
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.45, 0.85, 0.12), brickPatch, -2.1, 0.52, bodyZ + bodyD * 0.5 + 0.02, { castShadow: false }));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.25, 0.72, 0.12), brickPatch, 2.2, 1.45, bodyZ + bodyD * 0.5 + 0.02, { castShadow: false }));

    // 옥상 낮은 난간벽 (Parapet) + 전면 돌출 목재 대들보(Vigas)
    const roofY = bodyH;
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(bodyW + 0.16, 0.42, 0.28), adobeShade, 0, roofY + 0.20, bodyZ + bodyD * 0.5));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(bodyW + 0.16, 0.42, 0.28), adobeShade, 0, roofY + 0.20, bodyZ - bodyD * 0.5));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.28, 0.42, bodyD + 0.16), adobeShade, -bodyW * 0.5, roofY + 0.20, bodyZ));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.28, 0.42, bodyD + 0.16), adobeShade, bodyW * 0.5, roofY + 0.20, bodyZ));

    for (let vx = -2.85; vx <= 2.85; vx += 0.72) {
      addCylinder(staticGrp, 0.08, 0.09, 0.95, 6, timberDark, vx, roofY - 0.18, bodyZ + bodyD * 0.5 + 0.24, Math.PI * 0.5, 0, 0, { nonCached: true });
    }

    // 본체 중정 쪽 출입구 & 높은 작은 창문 3개
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.08, 1.75, 0.20), darkVoid, -0.55, 0.88, bodyZ + bodyD * 0.5 + 0.02, { castShadow: false }));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.32, 0.18, 0.26), timberDark, -0.55, 1.82, bodyZ + bodyD * 0.5 + 0.04));
    [-2.3, 1.0, 2.35].forEach(wx => {
      staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.36, 0.42, 0.18), darkVoid, wx, 2.15, bodyZ + bodyD * 0.5 + 0.02, { castShadow: false }));
    });

    // 2) 트인 중정 바닥 & 중정 좌·우·전면 토담 (중앙 대문 개방!)
    const yardCenterZ = 1.95;
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(6.8, 0.08, 3.3), '#d2b483', 0, 0.04, yardCenterZ, { castShadow: false }));
    // 좌·우 중정 측벽
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.42, 1.68, 3.25), adobeShade, -3.22, 0.84, yardCenterZ));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.42, 1.68, 3.25), adobeShade, 3.22, 0.84, yardCenterZ));
    // 전면 중정 벽 (대문 x ∈ [-0.8, 0.8] 비움)
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(2.45, 1.65, 0.42), adobeMain, -2.18, 0.82, 3.42));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(2.45, 1.65, 0.42), adobeMain, 2.18, 0.82, 3.42));
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(2.15, 0.24, 0.46), timberDark, 0, 1.72, 3.42));

    // 중정 우측 처마 그늘막 (서까래 + 기둥)
    addCylinder(staticGrp, 0.09, 0.10, 2.25, 6, timberDark, 1.55, 1.12, 1.45, 0, 0, 0, { nonCached: true });
    for (let sz = 0.65; sz <= 1.85; sz += 0.40) {
      addCylinder(staticGrp, 0.055, 0.06, 1.75, 5, timberMid, 2.35, 2.22, sz, 0, 0, Math.PI * 0.5, { nonCached: true });
    }
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.75, 0.10, 1.45), strawCol, 2.35, 2.30, 1.25));

    // 3) 중정 → 옥상 나무 사다리
    const ladGrp = new THREE.Group();
    [-0.22, 0.22].forEach(lx => {
      addCylinder(ladGrp, 0.04, 0.05, 3.95, 5, timberMid, lx, 1.95, 0, 0, 0, 0, { nonCached: true });
    });
    for (let ry = 0.42; ry < 3.65; ry += 0.44) {
      addCylinder(ladGrp, 0.03, 0.03, 0.48, 5, timberDark, 0, ry, 0, 0, 0, Math.PI * 0.5, { nonCached: true, castShadow: false });
    }
    ladGrp.position.set(-1.95, 0, 0.95);
    ladGrp.rotation.x = -0.26;
    staticGrp.add(ladGrp);

    // 4) 중정 소품: 사각 진흙 화덕(중앙), 항아리 3개, 돗자리, 옥상 건초·바구니
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(0.76, 0.34, 0.76), adobeDark, 0.25, 0.17, 1.65));
    addCylinder(staticGrp, 0.19, 0.14, 0.48, 8, '#c26939', -2.55, 0.24, 1.15, 0, 0, 0, { nonCached: true });
    addCylinder(staticGrp, 0.17, 0.13, 0.42, 8, '#a65429', -2.52, 0.21, 1.68, 0, 0, 0, { nonCached: true });
    addCylinder(staticGrp, 0.18, 0.13, 0.44, 8, '#b86234', 2.55, 0.22, 2.55, 0, 0, 0, { nonCached: true });
    staticGrp.add(makeLocalSolidPart(new THREE.BoxGeometry(1.15, 0.06, 0.82), strawCol, 2.15, 0.07, 1.25, { castShadow: false }));
    // 옥상 건초 더미 & 바구니
    const hayMound = makeLocalSolidPart(new THREE.DodecahedronGeometry(0.68, 0), strawCol, -2.05, roofY + 0.18, bodyZ);
    hayMound.scale.set(1.35, 0.48, 1.15);
    staticGrp.add(hayMound);
    addCylinder(staticGrp, 0.26, 0.20, 0.42, 8, '#b5894b', 1.95, roofY + 0.22, bodyZ + 0.4, 0, 0, 0, { nonCached: true });
    addCylinder(staticGrp, 0.22, 0.17, 0.36, 8, '#c69a5c', 2.45, roofY + 0.19, bodyZ - 0.3, 0, 0, 0, { nonCached: true });

    finalizeSoftLowPolyBuilding(grp, staticGrp);

    // 중정 중앙 화덕 불씨
    const emberMat = makeMatteMat('#ff7020', { emissive: 0xea580c, emissiveIntensity: 1.05, castShadow: false });
    const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), emberMat);
    ember.position.set(0.25, 0.38, 1.65);
    ember.userData._noWallFade = true;
    forgeEmberMeshes.push(ember);
    grp.add(ember);

    grp.scale.setScalar(scale);
    grp.rotation.y = rotY;
    grp.position.set(cx, by, cz);
    worldGroup.add(grp);

    // 본체 + 중정 좌/우/전면 담장 분리 충돌체 (대문 개방으로 중정 안으로 입장 가능!)
    addRotatedBoxCollider(cx, cz, rotY, 0, bodyZ, (bodyW * 0.5 + 0.18) * scale, (bodyD * 0.5 + 0.18) * scale);
    addRotatedBoxCollider(cx, cz, rotY, -3.22, yardCenterZ, 0.32 * scale, 1.65 * scale);
    addRotatedBoxCollider(cx, cz, rotY, 3.22, yardCenterZ, 0.32 * scale, 1.65 * scale);
    addRotatedBoxCollider(cx, cz, rotY, -2.18, 3.42, 1.28 * scale, 0.32 * scale);
    addRotatedBoxCollider(cx, cz, rotY, 2.18, 3.42, 1.28 * scale, 0.32 * scale);
    grp.userData.shelterDoor = {
      approach: localToWorldXZ(cx, cz, rotY, 0, 4.75, scale),
      mid: localToWorldXZ(cx, cz, rotY, -0.25, 2.05, scale),
      enter: localToWorldXZ(cx, cz, rotY, -0.55, 0.20, scale)
    };
    return grp;
  }

  function addAntediluvianPastoralTent(cx, cz, rotY = 0, opts = {}) {
    // 창세기 4:20 야발의 목축 장막 (염소털/양모 천막)
    const by = getNoahHiddenGroundHeight(cx, cz);
    const grp = new THREE.Group();
    const poleCol = '#6b4226';
    const clothMain = opts.clothMain || '#b5633c';
    const clothStripe = opts.clothStripe || '#e7d5b4';
    const ropeCol = '#c8aa76';

    // 엮은 돗자리 바닥
    const matFloor = makeClayPart(new THREE.BoxGeometry(4.6, 0.08, 3.8), '#c7a467', 0, 0.04, 0, { castShadow: false });
    grp.add(matFloor);

    // 경사 목재 기둥 6개
    const poleSpecs = [
      [-1.95, 2.05, -1.55], [0, 2.65, -1.55], [1.95, 2.05, -1.55],
      [-2.15, 2.25, 1.55], [0, 2.85, 1.55], [2.15, 2.25, 1.55]
    ];
    poleSpecs.forEach(p => {
      addCylinder(grp, 0.08, 0.11, p[1], 6, poleCol, p[0], p[1] * 0.5, p[2]);
    });

    // 자연 염색 줄무늬 처진 천막 지붕 & 뒷면 휘장
    const roofL = makeClayPart(new THREE.BoxGeometry(2.6, 0.10, 3.65), clothMain, -1.12, 2.38, 0);
    roofL.rotation.z = 0.28;
    const roofR = makeClayPart(new THREE.BoxGeometry(2.6, 0.10, 3.65), clothMain, 1.12, 2.38, 0);
    roofR.rotation.z = -0.28;
    const ridgeBand = makeClayPart(new THREE.BoxGeometry(0.95, 0.13, 3.70), clothStripe, 0, 2.68, 0);
    const backCloth = makeClayPart(new THREE.BoxGeometry(4.2, 2.15, 0.10), clothMain, 0, 1.08, -1.56, { side: THREE.DoubleSide });
    const backStripe = makeClayPart(new THREE.BoxGeometry(4.22, 0.34, 0.12), clothStripe, 0, 1.35, -1.56, { castShadow: false });
    const sideL = makeClayPart(new THREE.BoxGeometry(0.10, 2.05, 3.15), clothStripe, -2.02, 1.02, 0);
    grp.add(roofL, roofR, ridgeBand, backCloth, backStripe, sideL);

    // 장막 고정 밧줄 & 말뚝
    [[-2.15, 2.2, 1.55, -3.1, 0, 2.2], [2.15, 2.2, 1.55, 3.1, 0, 2.2], [-1.95, 2.0, -1.55, -2.9, 0, -2.2], [1.95, 2.0, -1.55, 2.9, 0, -2.2]].forEach(r => {
      addSegmentedTimber(grp, new THREE.Vector3(r[0], r[1], r[2]), new THREE.Vector3(r[3], r[4], r[5]), 0.024, 0.024, ropeCol, 5, { castShadow: false });
      addCylinder(grp, 0.05, 0.03, 0.36, 5, poleCol, r[3], 0.16, r[5], 0, 0, r[3] < 0 ? 0.35 : -0.35, { castShadow: false });
    });

    // 가죽 물부대 & 돌 화덕
    const skinBag = makeClayPart(new THREE.DodecahedronGeometry(0.28, 0), '#7a4924', 1.15, 0.25, 0.65);
    skinBag.scale.set(1.2, 0.78, 0.9);
    const hearthRing = makeClayPart(new THREE.TorusGeometry(0.42, 0.11, 5, 8), '#78716c', -1.0, 0.10, 2.35, { castShadow: false });
    hearthRing.rotation.x = Math.PI * 0.5;
    grp.add(skinBag, hearthRing);

    grp.rotation.y = rotY;
    grp.position.set(cx, by, cz);
    worldGroup.add(grp);
    registerWallGroup(grp);
    registerWorldCollider(cx - 2.35, cx + 2.35, cz - 1.95, cz + 1.95);
    grp.userData.shelterDoor = {
      approach: localToWorldXZ(cx, cz, rotY, 0, 2.95, 1.0),
      enter: localToWorldXZ(cx, cz, rotY, 0, 0.35, 1.0)
    };
    return grp;
  }

  let forgeEmberMeshes = [];
  function addAntediluvianForgeHut(cx, cz, rotY = 0) {
    // 창세기 4:22 두발가인의 청동·철 대장간 & 토기 가마
    const by = getNoahHiddenGroundHeight(cx, cz);
    const grp = new THREE.Group();
    const postCol = '#5c381e';
    const thatchCol = '#c49e58';
    const thatchDark = '#9d793b';

    // 다진 흙 바닥 & 통나무 기둥 4개
    const floor = makeClayPart(new THREE.BoxGeometry(5.2, 0.22, 4.6), '#8b6a46', 0, 0.11, 0);
    grp.add(floor);
    [[-2.2, -1.9], [2.2, -1.9], [-2.2, 1.9], [2.2, 1.9]].forEach(p => {
      addCylinder(grp, 0.14, 0.17, 2.85, 6, postCol, p[0], 1.52, p[1]);
    });

    // 두꺼운 갈대 초가 박공지붕
    const roofL = makeClayPart(new THREE.BoxGeometry(3.35, 0.36, 5.2), thatchCol, -1.42, 3.25, 0);
    roofL.rotation.z = 0.38;
    const roofR = makeClayPart(new THREE.BoxGeometry(3.35, 0.36, 5.2), thatchDark, 1.42, 3.25, 0);
    roofR.rotation.z = -0.38;
    const ridgeLog = addCylinder(grp, 0.15, 0.15, 5.4, 6, postCol, 0, 3.82, 0, Math.PI * 0.5, 0, 0);
    grp.add(roofL, roofR);

    // 둥근 점토 풀무 화덕 & 비캐시 숯불(깜빡임 애니메이션)
    addCylinder(grp, 0.62, 1.05, 1.15, 9, '#9f5232', -1.15, 0.78, -0.75);
    addCylinder(grp, 0.32, 0.62, 0.52, 8, '#7c3d22', -1.15, 1.58, -0.75);
    const emberMat = makeMatteMat('#ff6b1a', { emissive: 0xea580c, emissiveIntensity: 1.15, castShadow: false });
    const emberMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), emberMat);
    emberMesh.position.set(-1.15, 0.68, -0.15);
    emberMesh.userData._noWallFade = true;
    forgeEmberMeshes.push(emberMesh);
    grp.add(emberMesh);

    // 돌 모루 & 청동 주괴
    addCylinder(grp, 0.34, 0.42, 0.72, 7, '#64748b', 0.85, 0.56, 0.35);
    const anvilTop = makeClayPart(new THREE.BoxGeometry(0.76, 0.24, 0.42), '#475569', 0.85, 0.98, 0.35);
    const ingot1 = makeClayPart(new THREE.BoxGeometry(0.28, 0.10, 0.14), '#d97706', 0.85, 1.14, 0.35, { castShadow: false });
    // 물 구유 & 점토 항아리 가마 샘플
    const trough = makeClayPart(new THREE.BoxGeometry(1.15, 0.38, 0.55), '#6b4226', 1.45, 0.40, -1.05);
    const waterTop = makeClayPart(new THREE.BoxGeometry(0.95, 0.08, 0.38), '#38bdf8', 1.45, 0.56, -1.05, { castShadow: false });
    grp.add(anvilTop, ingot1, trough, waterTop);

    grp.rotation.y = rotY;
    grp.position.set(cx, by, cz);
    worldGroup.add(grp);
    registerWallGroup(grp);
    registerWorldCollider(cx - 2.65, cx + 2.65, cz - 2.45, cz + 2.45);
    return grp;
  }

  function addAncientVillageWell(cx, cz) {
    const by = getNoahHiddenGroundHeight(cx, cz);
    const grp = new THREE.Group();
    addCylinder(grp, 1.48, 1.62, 0.76, 10, '#78716c', 0, 0.38, 0);
    addCylinder(grp, 1.16, 1.16, 0.78, 10, '#0c4a6e', 0, 0.36, 0, 0, 0, 0, { castShadow: false });
    addCylinder(grp, 0.09, 0.11, 2.1, 6, '#6b4226', -1.22, 1.05, 0);
    addCylinder(grp, 0.09, 0.11, 2.1, 6, '#6b4226', 1.22, 1.05, 0);
    addCylinder(grp, 0.09, 0.09, 2.6, 6, '#5c381e', 0, 2.02, 0, 0, 0, Math.PI * 0.5);
    const thatch = makeClayPart(new THREE.ConeGeometry(1.75, 0.75, 6), '#cba764', 0, 2.42, 0);
    grp.add(thatch);
    grp.position.set(cx, by, cz);
    worldGroup.add(grp);
    registerWallGroup(grp);
    registerWorldCollider(cx - 1.65, cx + 1.65, cz - 1.65, cz + 1.65);
    return grp;
  }

  // -----------------------------------------------------------------------
  // 5. 동적 5단계 소프트 로우 폴리 고페르나무 방주
  // - 창 6:14~16: 고페르나무 · 안팎 역청 · 한 규빗 채광/환기창 · 옆문 · 경사로
  // -----------------------------------------------------------------------
  let arkBuildStages = [];
  let arkScaffoldGroup = null;
  let arkScaffoldMidGroup = null;
  let arkScaffoldTopGroup = null;
  let arkAllScaffoldLadders = [];
  let arkPhysicsRefs = null;
  let arkUnlockedTierMask = { mid: false, top: false };
  let arkDeckRailingClosureGroup = null;
  let arkDeckPreStage3Gate = null;
  let arkLadderLabels = [];
  let arkLanternLights = [];
  let arkLanternGlowMeshes = [];
  let arkWindowGlowMeshes = [];
  let arkTorchFlameMeshes = [];
  let arkDoorLPivot = null;
  let arkDoorRPivot = null;
  let arkDoorClosedCollider = null;
  let arkDeckWalkY = 9.65;

  // EP1 시그니처 창살·덧문 창문(소프트 로우폴리 버전)
  function createLowPolyArkWindow(w, h, darkHex, glowHex, hasShutters = true, noWallFade = true) {
    const wg = new THREE.Group();
    const t = 0.08;
    const frameBack = makeClayPart(new THREE.BoxGeometry(w, h, 0.14), darkHex, 0, 0, 0, { nonCached: true });
    frameBack.userData._noWallFade = noWallFade;
    const glassMat = makeMatteMat(glowHex, {
      emissive: 0xd97706,
      emissiveIntensity: 0.16,
      castShadow: false
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, h * 0.74, 0.09), glassMat);
    glass.position.z = 0.06;
    glass.userData._noWallFade = noWallFade;
    arkWindowGlowMeshes.push(glass);

    const mullV = makeClayPart(new THREE.BoxGeometry(t, h * 0.78, 0.13), darkHex, 0, 0, 0.07, { nonCached: true, castShadow: false });
    const mullH = makeClayPart(new THREE.BoxGeometry(w * 0.80, t, 0.13), darkHex, 0, 0, 0.07, { nonCached: true, castShadow: false });
    mullV.userData._noWallFade = noWallFade;
    mullH.userData._noWallFade = noWallFade;
    wg.add(frameBack, glass, mullV, mullH);

    if (hasShutters) {
      const shW = w * 0.42;
      const shL = makeClayPart(new THREE.BoxGeometry(shW, h * 0.84, 0.08), darkHex, -w * 0.56, 0, 0.09, { nonCached: true, castShadow: false });
      shL.rotation.y = 0.34;
      shL.userData._noWallFade = noWallFade;
      const shR = makeClayPart(new THREE.BoxGeometry(shW, h * 0.84, 0.08), darkHex, w * 0.56, 0, 0.09, { nonCached: true, castShadow: false });
      shR.rotation.y = -0.34;
      shR.userData._noWallFade = noWallFade;
      wg.add(shL, shR);
    }
    return wg;
  }

  // 법선 자동 보정 테이퍼드 선체(선수·선미 좌우 곡선 볼륨)
  function createLowPolyArkHullTaper(sideSign, stations, hexColor, opts = {}) {
    const verts = [];
    const pushOrientedTri = (a, b, c, outDir) => {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      if (nx * outDir[0] + ny * outDir[1] + nz * outDir[2] < 0) {
        verts.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
      } else {
        verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      }
    };
    const pushQuad = (a, b, c, d, outDir) => {
      pushOrientedTri(a, b, c, outDir);
      pushOrientedTri(a, c, d, outDir);
    };

    for (let i = 0; i < stations.length - 1; i++) {
      const s0 = stations[i];
      const s1 = stations[i + 1];
      const x0 = s0.x * sideSign, x1 = s1.x * sideSign;
      const fB0 = [x0, s0.yBot, s0.zBot], fT0 = [x0, s0.yTop, s0.zTop];
      const bB0 = [x0, s0.yBot, -s0.zBot], bT0 = [x0, s0.yTop, -s0.zTop];
      const fB1 = [x1, s1.yBot, s1.zBot], fT1 = [x1, s1.yTop, s1.zTop];
      const bB1 = [x1, s1.yBot, -s1.zBot], bT1 = [x1, s1.yTop, -s1.zTop];

      pushQuad(fB0, fB1, fT1, fT0, [sideSign * 0.25, -0.05, 1]);
      pushQuad(bB0, bT0, bT1, bB1, [sideSign * 0.25, -0.05, -1]);
      pushQuad(bB0, bB1, fB1, fB0, [0, -1, 0]);
      pushQuad(fT0, fT1, bT1, bT0, [0, 1, 0]);
    }
    const endSt = stations[stations.length - 1];
    const ex = endSt.x * sideSign;
    pushQuad(
      [ex, endSt.yBot, -endSt.zBot],
      [ex, endSt.yBot, endSt.zBot],
      [ex, endSt.yTop, endSt.zTop],
      [ex, endSt.yTop, -endSt.zTop],
      [sideSign, 0, 0]
    );

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const nonIdx = geo.toNonIndexed();
    nonIdx.computeVertexNormals();
    const mesh = new THREE.Mesh(nonIdx, makeMatteMat(hexColor, opts));
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    mesh.userData._noWallFade = Boolean(opts.noWallFade);
    return mesh;
  }

  function buildDynamicLowPolyArk(cx, cz) {
    const baseY = getNoahHiddenGroundHeight(cx, cz);
    arkDeckWalkY = baseY + 6.45;
    const arkGrp = new THREE.Group();
    arkGrp.position.set(cx, baseY, cz);

    const gopherBody = '#9a5523';
    const gopherWood = '#b46b32';
    const gopherDark = '#6d3712';
    const gopherDeck = '#b87439';
    const gopherRail = '#d97706';
    const pitchCol = '#3b2113';
    const interiorCol = '#452009';
    const scaffoldCol = '#b88c52';
    arkWindowGlowMeshes = [];
    arkTorchFlameMeshes = [];

    const lowBowStations = [
      { x: 11.55, yBot: 0.78, yTop: 3.45, zBot: 4.82, zTop: 5.02 },
      { x: 13.35, yBot: 1.05, yTop: 3.68, zBot: 3.72, zTop: 4.18 },
      { x: 14.75, yBot: 1.48, yTop: 4.02, zBot: 1.98, zTop: 2.55 },
      { x: 15.65, yBot: 2.15, yTop: 4.45, zBot: 0.34, zTop: 0.56 }
    ];
    const upBowStations = [
      { x: 11.55, yBot: 3.45, yTop: 6.22, zBot: 5.02, zTop: 5.12 },
      { x: 13.45, yBot: 3.68, yTop: 6.45, zBot: 4.18, zTop: 4.34 },
      { x: 14.95, yBot: 4.02, yTop: 6.82, zBot: 2.55, zTop: 2.74 },
      { x: 15.95, yBot: 4.45, yTop: 7.36, zBot: 0.56, zTop: 0.62 }
    ];

    // Stage 0 (0/6): 용골 대들보 · 갈비뼈 프레임 + 등반 가능한 다단 목조 비계 & 공사 사다리 4기
    const stage0 = new THREE.Group();
    const keel = makeClayPart(new THREE.BoxGeometry(25.2, 0.85, 2.8), gopherDark, 0, 0.42, 0, { nonCached: true });
    keel.userData._noWallFade = true;
    const deckFloor = makeClayPart(new THREE.BoxGeometry(23.6, 0.46, 9.8), gopherBody, 0, 0.82, 0, { nonCached: true });
    deckFloor.userData._noWallFade = true;
    stage0.add(keel, deckFloor);
    for (let i = -3; i <= 3; i++) {
      const rx = i * 3.6;
      addSegmentedTimber(stage0, new THREE.Vector3(rx, 0.8, -4.85), new THREE.Vector3(rx, 6.1, -5.08), 0.34, 0.28, gopherDark, 6);
      if (i !== 0) {
        addSegmentedTimber(stage0, new THREE.Vector3(rx, 0.8, 4.85), new THREE.Vector3(rx, 6.1, 5.08), 0.34, 0.28, gopherDark, 6);
      }
    }

    const addNoahHiddenArkLadder = (parentGrp, opts) => {
      const railSpan = 0.28;
      const localBottomY = Number(opts.localBottomY) || 0;
      const localTopY = Number(opts.localTopY) || 3.1;
      const height = Math.max(1.2, localTopY - localBottomY);
      const totalH = height + 0.38;
      const wallLx = Number(opts.localX) || 0;
      const wallLz = Number(opts.localZ) || 7.0;
      const nx = (opts.normalX !== undefined) ? Number(opts.normalX) : 0;
      const nz = (opts.normalZ !== undefined) ? Number(opts.normalZ) : 1;
      const railBaseZ = 0.20;
      const railMidY = localBottomY + totalH * 0.5;

      const lGrp = new THREE.Group();
      lGrp.position.set(wallLx, 0, wallLz);
      lGrp.rotation.y = Math.atan2(nx, nz);
      [-railSpan, railSpan].forEach(rs => {
        const rail = makeClayPart(new THREE.CylinderGeometry(0.052, 0.058, totalH, 6), '#6b4226', rs, railMidY, railBaseZ, { nonCached: true });
        rail.userData._noWallFade = true;
        lGrp.add(rail);
      });
      [localBottomY + 0.45, localTopY - 0.18].forEach(ty => {
        [-railSpan, railSpan].forEach(rs => {
          const tie = makeClayPart(new THREE.CylinderGeometry(0.030, 0.030, 0.26, 5), '#5c381e', rs, ty, 0.10, { nonCached: true, castShadow: false });
          tie.rotation.x = Math.PI * 0.5;
          tie.userData._noWallFade = true;
          lGrp.add(tie);
        });
      });
      const rungCount = Math.max(4, Math.floor((height - 0.24) / 0.46));
      const actualStep = (height - 0.22) / Math.max(1, rungCount);
      for (let r = 0; r <= rungCount; r++) {
        const ry = localBottomY + 0.32 + r * actualStep;
        if (ry > localTopY + 0.12) break;
        const rung = makeClayPart(new THREE.CylinderGeometry(0.036, 0.036, railSpan * 2 + 0.08, 5), '#8d562c', 0, ry, railBaseZ, { nonCached: true, castShadow: false });
        rung.rotation.z = -Math.PI * 0.5;
        rung.userData._noWallFade = true;
        lGrp.add(rung);
      }
      parentGrp.add(lGrp);

      arkAllScaffoldLadders.push({
        id: opts.id,
        kind: 'ark_scaffold',
        _arkScaffold: true,
        tier: opts.tier || 'mid',
        x: cx + wallLx + nx * 0.36,
        z: cz + wallLz + nz * 0.36,
        wallX: cx + wallLx,
        wallZ: cz + wallLz,
        normalX: nx,
        normalZ: nz,
        facingYaw: Math.atan2(-nx, -nz),
        bottomY: baseY + localBottomY,
        topY: baseY + localTopY,
        dismountX: cx + wallLx - nx * 0.82,
        dismountZ: cz + wallLz - nz * 0.82,
        bottomExitX: cx + wallLx + nx * 0.74,
        bottomExitZ: cz + wallLz + nz * 0.74,
        halfWidth: opts.halfWidth || 0.78
      });
    };

    arkScaffoldGroup = new THREE.Group();
    arkScaffoldMidGroup = new THREE.Group();
    arkScaffoldTopGroup = new THREE.Group();
    arkAllScaffoldLadders = [];
    arkUnlockedTierMask = { mid: false, top: false };
    arkScaffoldGroup.add(arkScaffoldMidGroup, arkScaffoldTopGroup);
    arkLadderLabels = [];
    const scaffoldSpecs = [
      { id: 'ark_scaf_l1', minX: -8.95, maxX: -4.6, topH: 3.10, ladX: -6.7,  minZ: 5.22, tier: 'mid' },
      { id: 'ark_scaf_l2', minX: -12.6, maxX: -9.0, topH: 6.45, ladX: -10.8, minZ: 4.98, tier: 'top' },
      { id: 'ark_scaf_r1', minX: 4.6,   maxX: 8.95, topH: 3.10, ladX: 6.7,   minZ: 5.22, tier: 'mid' },
      { id: 'ark_scaf_r2', minX: 9.0,   maxX: 12.6, topH: 6.45, ladX: 10.8,  minZ: 4.98, tier: 'top' }
    ];
    scaffoldSpecs.forEach(sc => {
      const spanW = sc.maxX - sc.minX;
      const midX = (sc.minX + sc.maxX) * 0.5;
      const isTopTier = sc.topH > 4.0;
      const tierGrp = isTopTier ? arkScaffoldTopGroup : arkScaffoldMidGroup;
      const postH = isTopTier ? sc.topH : (sc.topH + 0.35);
      const innerPz = isTopTier ? 5.18 : 5.35;
      [sc.minX + 0.22, sc.maxX - 0.22].forEach(px => {
        [innerPz, 6.88].forEach(pz => {
          const post = addCylinder(tierGrp, 0.12, 0.14, postH, 6, scaffoldCol, px, postH * 0.5, pz, 0, 0, 0, { nonCached: true });
          post.userData._noWallFade = true;
        });
      });
      const deckDepth = isTopTier ? 2.10 : 1.85;
      const deckMidZ = isTopTier ? 6.00 : 6.12;
      const deckMesh = makeClayPart(new THREE.BoxGeometry(spanW + 0.16, 0.22, deckDepth), gopherWood, midX, sc.topH - 0.11, deckMidZ, { nonCached: true });
      deckMesh.userData._noWallFade = true;
      tierGrp.add(deckMesh);
      if (isTopTier) {
        const midBrace = makeClayPart(new THREE.BoxGeometry(spanW, 0.16, 1.65), scaffoldCol, midX, 3.10, 6.12, { nonCached: true, castShadow: false });
        midBrace.userData._noWallFade = true;
        tierGrp.add(midBrace);
      }
      addNoahHiddenArkLadder(tierGrp, {
        id: sc.id + '_lad',
        localX: sc.ladX,
        localZ: 7.00,
        normalX: 0,
        normalZ: 1,
        localBottomY: 0,
        localTopY: sc.topH,
        tier: sc.tier
      });
      const ladLblTxt = (sc.tier === 'top') ? '🪜 방주 맨 위 사다리' : '🪜 2단계 사다리';
      const ladLblCls = (sc.tier === 'top')
        ? 'bg-sky-300 text-slate-950 border border-sky-700'
        : 'bg-amber-300 text-slate-950 border border-amber-700';
      arkLadderLabels.push({
        tier: sc.tier,
        x: cx + sc.ladX,
        z: cz + 7.20,
        pos: new THREE.Vector3(cx + sc.ladX, baseY + (sc.tier === 'top' ? 3.55 : 2.15), cz + 7.25),
        labelYOffset: 0.35,
        label: createWorldLabelEl(ladLblTxt, ladLblCls)
      });
    });
    // 2층 비계(3.10m)에서 방주 맨 위 비계(6.45m)로 바로 이어지는 좌·우 연결 사다리 2기 (마지막 단계 4/6부터 해금)
    addNoahHiddenArkLadder(arkScaffoldTopGroup, {
      id: 'ark_scaf_l12_lad',
      localX: -9.04,
      localZ: 6.12,
      normalX: 1,
      normalZ: 0,
      localBottomY: 3.10,
      localTopY: 6.45,
      halfWidth: 0.78,
      tier: 'top_conn'
    });
    addNoahHiddenArkLadder(arkScaffoldTopGroup, {
      id: 'ark_scaf_r12_lad',
      localX: 9.04,
      localZ: 6.12,
      normalX: -1,
      normalZ: 0,
      localBottomY: 3.10,
      localTopY: 6.45,
      halfWidth: 0.78,
      tier: 'top_conn'
    });
    // 기중기 보조 지주 (충돌 없이 시각 장식)
    addCylinder(arkScaffoldGroup, 0.16, 0.20, 8.8, 6, gopherDark, -13.2, 4.4, 5.8, 0, 0, 0, { nonCached: true });
    addSegmentedTimber(arkScaffoldGroup, new THREE.Vector3(-13.2, 7.8, 5.8), new THREE.Vector3(-11.2, 9.0, 4.2), 0.12, 0.10, gopherDark, 6, { nonCached: true });
    addCylinder(arkScaffoldGroup, 0.04, 0.04, 3.0, 5, '#d6b47a', -11.2, 7.4, 4.2, 0, 0, 0, { castShadow: false, nonCached: true });
    stage0.add(arkScaffoldGroup);

    // Stage 1 (>=1/6): 하부 곡선 테이퍼드 선체 + 역청 하단 방수 띠 (입구 중앙 개방)
    const stage1 = new THREE.Group();
    const lowBack = makeClayPart(new THREE.BoxGeometry(23.4, 2.66, 0.56), gopherBody, 0, 2.12, -4.92, { nonCached: true });
    const lowFrontL = makeClayPart(new THREE.BoxGeometry(9.15, 2.66, 0.56), gopherBody, -7.12, 2.12, 4.92, { nonCached: true });
    const lowFrontR = makeClayPart(new THREE.BoxGeometry(9.15, 2.66, 0.56), gopherBody, 7.12, 2.12, 4.92, { nonCached: true });
    const lowThreshold = makeClayPart(new THREE.BoxGeometry(5.2, 0.34, 0.72), gopherDark, 0, 0.88, 4.95, { nonCached: true });
    const pitchLowerBack = makeClayPart(new THREE.BoxGeometry(23.8, 0.44, 0.44), pitchCol, 0, 1.04, -4.92, { nonCached: true });
    const pitchLowerFrontL = makeClayPart(new THREE.BoxGeometry(9.34, 0.44, 0.44), pitchCol, -7.23, 1.04, 4.92, { nonCached: true });
    const pitchLowerFrontR = makeClayPart(new THREE.BoxGeometry(9.34, 0.44, 0.44), pitchCol, 7.23, 1.04, 4.92, { nonCached: true });
    const lowBow = createLowPolyArkHullTaper(-1, lowBowStations, gopherBody, { noWallFade: true });
    const lowStern = createLowPolyArkHullTaper(1, lowBowStations, gopherBody, { noWallFade: true });
    [lowBack, lowFrontL, lowFrontR, lowThreshold, pitchLowerBack, pitchLowerFrontL, pitchLowerFrontR].forEach(m => { m.userData._noWallFade = true; });
    stage1.add(lowBack, lowFrontL, lowFrontR, lowThreshold, pitchLowerBack, pitchLowerFrontL, pitchLowerFrontR, lowBow, lowStern);

    // Stage 2 (>=2/6): 상부 선체 + 뱃머리/선미 이물·고물 기둥(금빛 피니얼) + 외벽 늑골 6쌍 + 가로 띠 3줄
    const stage2 = new THREE.Group();
    const upBack = makeClayPart(new THREE.BoxGeometry(23.6, 2.78, 0.58), gopherWood, 0, 4.84, -5.06, { nonCached: true });
    const upFrontL = makeClayPart(new THREE.BoxGeometry(9.2, 2.78, 0.58), gopherWood, -7.15, 4.84, 5.06, { nonCached: true });
    const upFrontR = makeClayPart(new THREE.BoxGeometry(9.2, 2.78, 0.58), gopherWood, 7.15, 4.84, 5.06, { nonCached: true });
    const doorHeader = makeClayPart(new THREE.BoxGeometry(5.8, 1.65, 0.66), gopherDark, 0, 5.38, 5.08, { nonCached: true });
    const doorPediment = makeClayPart(new THREE.BoxGeometry(6.4, 0.42, 0.82), pitchCol, 0, 6.08, 5.14, { nonCached: true });
    const upBow = createLowPolyArkHullTaper(-1, upBowStations, gopherWood, { noWallFade: true });
    const upStern = createLowPolyArkHullTaper(1, upBowStations, gopherWood, { nonCached: true });
    [upBack, upFrontL, upFrontR, doorHeader, doorPediment].forEach(m => { m.userData._noWallFade = true; });
    stage2.add(upBack, upFrontL, upFrontR, doorHeader, doorPediment, upBow, upStern);

    // 수평 방수 띠(Wales) — 하단 2줄(1.95, 3.46)은 중앙 출입구(x ∈ [-2.56, +2.56]) 앞을 완전히 비워 진입 가능!
    [1.95, 3.46].forEach(wy => {
      const bBack = makeClayPart(new THREE.BoxGeometry(24.0, 0.24, 0.40), gopherDark, 0, wy, -5.14, { nonCached: true });
      const bFL = makeClayPart(new THREE.BoxGeometry(9.44, 0.24, 0.40), gopherDark, -7.28, wy, 5.14, { nonCached: true });
      const bFR = makeClayPart(new THREE.BoxGeometry(9.44, 0.24, 0.40), gopherDark, 7.28, wy, 5.14, { nonCached: true });
      [bBack, bFL, bFR].forEach(m => { m.userData._noWallFade = true; });
      stage2.add(bBack, bFL, bFR);
    });
    const topBandB = makeClayPart(new THREE.BoxGeometry(24.0, 0.24, 0.40), gopherDark, 0, 5.95, -5.14, { nonCached: true });
    const topBandF = makeClayPart(new THREE.BoxGeometry(24.0, 0.24, 0.40), gopherDark, 0, 5.95, 5.14, { nonCached: true });
    topBandB.userData._noWallFade = true;
    topBandF.userData._noWallFade = true;
    stage2.add(topBandB, topBandF);

    // 깊은 내부 홀 기본 바닥·벽체·연속 아치형 기둥 골조 (입구에서 안쪽 -4.45m까지 깊게 트인 공간감)
    const hallFloor = makeClayPart(new THREE.BoxGeometry(8.6, 0.14, 9.5), '#5f3213', 0, 0.99, 0.25, { nonCached: true, castShadow: false });
    hallFloor.userData._noWallFade = true;
    stage2.add(hallFloor);
    for (let sx = -2.2; sx <= 2.21; sx += 0.88) {
      const plankLine = makeClayPart(new THREE.BoxGeometry(0.08, 0.03, 9.3), '#3d1d09', sx, 1.06, 0.25, { nonCached: true, castShadow: false });
      plankLine.userData._noWallFade = true;
      stage2.add(plankLine);
    }
    const hallBack = makeClayPart(new THREE.BoxGeometry(9.0, 4.95, 0.42), '#241106', 0, 3.48, -4.45, { nonCached: true, castShadow: false });
    const hallLeft = makeClayPart(new THREE.BoxGeometry(0.36, 4.95, 9.4), interiorCol, -4.35, 3.48, 0.25, { nonCached: true, castShadow: false });
    const hallRight = makeClayPart(new THREE.BoxGeometry(0.36, 4.95, 9.4), interiorCol, 4.35, 3.48, 0.25, { nonCached: true, castShadow: false });
    const hallCeil = makeClayPart(new THREE.BoxGeometry(8.8, 0.26, 9.4), '#2d1508', 0, 5.82, 0.25, { nonCached: true, castShadow: false });
    [hallBack, hallLeft, hallRight, hallCeil].forEach(m => { m.userData._noWallFade = true; });
    stage2.add(hallBack, hallLeft, hallRight, hallCeil);
    [3.7, 1.5, -0.7, -2.9].forEach(az => {
      const beamTop = makeClayPart(new THREE.BoxGeometry(8.5, 0.34, 0.36), gopherDark, 0, 5.42, az, { nonCached: true, castShadow: false });
      const postInnerL = makeClayPart(new THREE.BoxGeometry(0.30, 4.45, 0.32), gopherDark, -2.68, 3.22, az, { nonCached: true, castShadow: false });
      const postInnerR = makeClayPart(new THREE.BoxGeometry(0.30, 4.45, 0.32), gopherDark, 2.68, 3.22, az, { nonCached: true, castShadow: false });
      const braceL = makeClayPart(new THREE.BoxGeometry(0.22, 1.15, 0.24), pitchCol, -2.28, 5.05, az, { nonCached: true, castShadow: false });
      braceL.rotation.z = -0.72;
      const braceR = makeClayPart(new THREE.BoxGeometry(0.22, 1.15, 0.24), pitchCol, 2.28, 5.05, az, { nonCached: true, castShadow: false });
      braceR.rotation.z = 0.72;
      [beamTop, postInnerL, postInnerR, braceL, braceR].forEach(m => { m.userData._noWallFade = true; });
      stage2.add(beamTop, postInnerL, postInnerR, braceL, braceR);
    });
    // 수직 외벽 늑골(External Ribs) 6쌍
    [-11.2, -7.8, -4.1, 4.1, 7.8, 11.2].forEach(rx => {
      const ribF = makeClayPart(new THREE.BoxGeometry(0.42, 5.45, 0.34), gopherDark, rx, 3.52, 5.26, { nonCached: true });
      const ribB = makeClayPart(new THREE.BoxGeometry(0.42, 5.45, 0.34), gopherDark, rx, 3.52, -5.26, { nonCached: true });
      ribF.userData._noWallFade = true;
      ribB.userData._noWallFade = true;
      stage2.add(ribF, ribB);
    });
    // 솟아오른 뱃머리(-X) & 선미(+X) 이물·고물 기둥 + 호박금빛 꼭대기 장식
    [-1, 1].forEach(s => {
      addSegmentedTimber(stage2, new THREE.Vector3(s * 14.9, 1.55, 0), new THREE.Vector3(s * 16.35, 8.15, 0), 0.34, 0.24, gopherDark, 6, { nonCached: true });
      const cap = makeClayPart(new THREE.DodecahedronGeometry(0.36, 0), gopherRail, s * 16.4, 8.32, 0, { nonCached: true });
      cap.userData._noWallFade = true;
      stage2.add(cap);
    });

    // Stage 3 (>=3/6): 미끄럼 방지 가로대 경사로 + 1층 전면 전망 갑판(arkDeck) & EP1 황금빛 난간
    const stage3 = new THREE.Group();
    const rampDeck = makeClayPart(new THREE.BoxGeometry(5.1, 0.36, 6.2), gopherWood, 0, 0.52, 7.95, { nonCached: true });
    rampDeck.rotation.x = 0.135;
    rampDeck.userData._noWallFade = true;
    const rampRailL = makeClayPart(new THREE.BoxGeometry(0.24, 0.68, 6.2), gopherDark, -2.48, 0.96, 7.95, { nonCached: true });
    rampRailL.rotation.x = 0.135;
    const rampRailR = makeClayPart(new THREE.BoxGeometry(0.24, 0.68, 6.2), gopherDark, 2.48, 0.96, 7.95, { nonCached: true });
    rampRailR.rotation.x = 0.135;
    stage3.add(rampDeck, rampRailL, rampRailR);
    for (let c = 0; c < 7; c++) {
      const czOff = 5.5 + c * 0.84;
      const cyOff = 0.96 - c * 0.115;
      const cleat = makeClayPart(new THREE.BoxGeometry(4.64, 0.12, 0.22), gopherDark, 0, cyOff, czOff, { nonCached: true, castShadow: false });
      cleat.rotation.x = 0.135;
      stage3.add(cleat);
    }

    // 1층 전면 전망 갑판 바닥 (y = 6.23 .. 6.45, 플레이어가 안전하게 올라서서 전망 가능)
    const deckSlab = makeClayPart(new THREE.BoxGeometry(26.6, 0.44, 10.6), gopherDeck, 0, 6.23, 0.08, { nonCached: true });
    deckSlab.userData._noWallFade = true;
    stage3.add(deckSlab);
    // 갑판 위 널빤지 줄눈 디테일
    for (let pz = -4.2; pz <= 4.4; pz += 1.45) {
      const seam = makeClayPart(new THREE.BoxGeometry(25.6, 0.04, 0.08), gopherDark, 0, 6.455, pz, { nonCached: true, castShadow: false });
      seam.userData._noWallFade = true;
      stage3.add(seam);
    }
    // 갑판 전망 난간 (EP1 스타일 황금 호박빛 난간 + 2단 가로바 + 모서리 볼라드 기둥 · 비계 연결부 개방 가능)
    const addDeckRailSpan = (x1, z1, x2, z2, posts, targetGrp = stage3) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const midX = (x1 + x2) * 0.5, midZ = (z1 + z2) * 0.5;
      const ang = Math.atan2(dx, dz);
      [6.92, 7.36].forEach(ry => {
        const bar = makeClayPart(new THREE.BoxGeometry(0.16, 0.14, len), gopherRail, midX, ry, midZ, { nonCached: true });
        bar.rotation.y = ang;
        bar.userData._noWallFade = true;
        targetGrp.add(bar);
      });
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = x1 + dx * t, pz = z1 + dz * t;
        const isCorner = (i === 0 || i === posts);
        const pw = isCorner ? 0.28 : 0.18;
        const ph = isCorner ? 1.12 : 0.96;
        const post = makeClayPart(new THREE.BoxGeometry(pw, ph, pw), gopherDark, px, 6.45 + ph * 0.5, pz, { nonCached: true });
        post.userData._noWallFade = true;
        targetGrp.add(post);
        if (isCorner) {
          const cap = makeClayPart(new THREE.BoxGeometry(0.34, 0.16, 0.34), gopherRail, px, 6.45 + ph + 0.06, pz, { nonCached: true, castShadow: false });
          cap.userData._noWallFade = true;
          targetGrp.add(cap);
        }
      }
    };
    addDeckRailSpan(-12.85, 5.05, -11.95, 5.05, 1, stage3);
    addDeckRailSpan(-9.55, 5.05, 9.55, 5.05, 8, stage3);
    addDeckRailSpan(11.95, 5.05, 12.85, 5.05, 1, stage3);
    addDeckRailSpan(-12.85, 1.15, -12.85, 5.05, 2, stage3);
    addDeckRailSpan(12.85, 1.15, 12.85, 5.05, 2, stage3);
    arkDeckRailingClosureGroup = new THREE.Group();
    addDeckRailSpan(-11.95, 5.05, -9.55, 5.05, 1, arkDeckRailingClosureGroup);
    addDeckRailSpan(9.55, 5.05, 11.95, 5.05, 1, arkDeckRailingClosureGroup);
    arkDeckRailingClosureGroup.visible = false;
    stage3.add(arkDeckRailingClosureGroup);
    // 갑판 위 장식 소품 (밧줄 뭉치 & 나무 통)
    [-11.2, 11.2].forEach((bx, idx) => {
      const barrel = addCylinder(stage3, 0.34, 0.36, 0.72, 8, gopherDark, bx, 6.81, 1.85, 0, 0, 0, { nonCached: true });
      barrel.userData._noWallFade = true;
      const coil = makeClayPart(new THREE.TorusGeometry(0.28, 0.08, 6, 10), '#d6b47a', bx + (idx === 0 ? 0.75 : -0.75), 6.53, 1.75, { nonCached: true, castShadow: false });
      coil.rotation.x = Math.PI * 0.5;
      coil.userData._noWallFade = true;
      stage3.add(coil);
    });

    // Stage 4 (>=4/6): 1층 덧문·십자 창살 창문 + 후면 배치 2층 선실(넓은 1층 전면 갑판 확보!)
    const stage4 = new THREE.Group();
    [-8.9, -4.7, 4.7, 8.9].forEach(wx => {
      const wf = createLowPolyArkWindow(1.32, 1.18, gopherDark, '#fcd34d', true);
      wf.position.set(wx, 4.15, 5.38);
      stage4.add(wf);
      const wb = createLowPolyArkWindow(1.32, 1.18, gopherDark, '#fcd34d', true);
      wb.position.set(wx, 4.15, -5.38);
      wb.rotation.y = Math.PI;
      stage4.add(wb);
    });

    // 2층 선실 본체 (z = -1.75 후면 배치 -> 앞쪽 갑판 개방! 갑판에서 남쪽 조망 시 카메라가 가리면 자동 반투명화)
    const cabinWall = makeClayPart(new THREE.BoxGeometry(21.2, 2.38, 5.7), gopherWood, 0, 7.64, -1.75, { nonCached: true });
    const cabinBand = makeClayPart(new THREE.BoxGeometry(21.45, 0.28, 5.92), pitchCol, 0, 6.62, -1.75, { nonCached: true });
    const cabinDoor = makeClayPart(new THREE.BoxGeometry(1.75, 1.88, 0.24), gopherDark, 0, 7.42, 1.14, { nonCached: true });
    stage4.add(cabinWall, cabinBand, cabinDoor);
    // 2층 선실 앞 모서리 ↔ 측면 난간 사이를 잇는 황금 보조 난간 (선실 뒤/옆 빈 공간 침입 원천 차단)
    addDeckRailSpan(-12.85, 1.15, -10.60, 1.15, 1, stage4);
    addDeckRailSpan(10.60, 1.15, 12.85, 1.15, 1, stage4);

    // 2층 선실 수직 목조 기둥 + 상단 채광 띠("한 규빗 창") + 8개 창살 창문(앞 4 · 뒤 4)
    [-10.6, -5.8, -1.8, 1.8, 5.8, 10.6].forEach(cxPos => {
      const col = makeClayPart(new THREE.BoxGeometry(0.32, 2.42, 5.96), gopherDark, cxPos, 7.64, -1.75, { nonCached: true });
      stage4.add(col);
    });
    [-8.0, -3.9, 3.9, 8.0].forEach(wx => {
      const cwf = createLowPolyArkWindow(1.12, 0.96, gopherDark, '#fde68a', true, false);
      cwf.position.set(wx, 7.72, 1.16);
      stage4.add(cwf);
      const cwb = createLowPolyArkWindow(1.12, 0.96, gopherDark, '#fde68a', true, false);
      cwb.position.set(wx, 7.72, -4.66);
      cwb.rotation.y = Math.PI;
      stage4.add(cwb);
    });
    for (let vx = -8.4; vx <= 8.4; vx += 2.8) {
      const clerestory = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.34, 5.84),
        makeMatteMat('#fef3c7', { emissive: 0xf59e0b, emissiveIntensity: 0.14, castShadow: false })
      );
      clerestory.position.set(vx, 8.66, -1.75);
      arkWindowGlowMeshes.push(clerestory);
      stage4.add(clerestory);
    }

    // Stage 5 (5/6): EP1 3단 박공 목조 지붕 처마 · 경사 지붕 틀
    const stage5 = new THREE.Group();
    const roofEaves = makeClayPart(new THREE.BoxGeometry(22.6, 0.34, 6.7), gopherDark, 0, 8.95, -1.75, { nonCached: true });
    const roofSlopeBack = makeClayPart(new THREE.BoxGeometry(22.4, 0.34, 3.65), gopherBody, 0, 9.56, -3.28, { nonCached: true });
    roofSlopeBack.rotation.x = -0.34;
    const roofSlopeFront = makeClayPart(new THREE.BoxGeometry(22.4, 0.34, 3.65), gopherBody, 0, 9.56, -0.22, { nonCached: true });
    roofSlopeFront.rotation.x = 0.34;
    const roofMidStep = makeClayPart(new THREE.BoxGeometry(22.0, 0.42, 2.55), gopherDark, 0, 9.98, -1.75, { nonCached: true });
    stage5.add(roofEaves, roofSlopeBack, roofSlopeFront, roofMidStep);

    // Stage 6 (6/6, 100% 완공): 지붕 용마루 · 황금 피니얼 + 깊은 내부 복도 & 횃불 + 문짝 보강대
    const stage6 = new THREE.Group();
    const roofRidge = makeClayPart(new THREE.BoxGeometry(23.1, 0.44, 0.72), pitchCol, 0, 10.35, -1.75, { nonCached: true });
    stage6.add(roofRidge);
    [-11.4, 11.4].forEach(fx => {
      const rFin = makeClayPart(new THREE.DodecahedronGeometry(0.28, 0), gopherRail, fx, 10.65, -1.75, { nonCached: true, castShadow: false });
      stage6.add(rFin);
    });

    // 내부 입구 홀 디테일: 양옆 동물 우리 울타리·건초 더미·물통·나무 상자·안쪽 벽면 횃불 4기·뒷벽 다락 사다리
    [-1, 1].forEach(sideSign => {
      const penX = sideSign * 2.72;
      [3.4, 1.4, -0.8, -2.8].forEach(pz => {
        const post = makeClayPart(new THREE.BoxGeometry(0.14, 1.15, 0.14), gopherDark, penX, 1.60, pz, { nonCached: true, castShadow: false });
        post.userData._noWallFade = true;
        stage6.add(post);
      });
      [1.42, 1.92].forEach(ry => {
        const rail = makeClayPart(new THREE.BoxGeometry(0.09, 0.10, 6.4), gopherWood, penX, ry, 0.30, { nonCached: true, castShadow: false });
        rail.userData._noWallFade = true;
        stage6.add(rail);
      });
      const hay = makeClayPart(new THREE.DodecahedronGeometry(0.62, 0), '#d8b76e', sideSign * 3.45, 1.38, 1.65, { nonCached: true, castShadow: false });
      hay.scale.set(1.25, 0.62, 1.45);
      const crate = makeClayPart(new THREE.BoxGeometry(0.85, 0.72, 0.85), gopherBody, sideSign * 3.45, 1.41, -0.95, { nonCached: true, castShadow: false });
      const barrel = addCylinder(stage6, 0.34, 0.36, 0.78, 8, gopherDark, sideSign * 3.35, 1.44, -2.35, 0, 0, 0, { nonCached: true, castShadow: false });
      [hay, crate, barrel].forEach(m => { m.userData._noWallFade = true; });
      stage6.add(hay, crate);
    });
    const backLoft = makeClayPart(new THREE.BoxGeometry(5.2, 0.24, 1.45), gopherDark, 0, 3.65, -3.55, { nonCached: true, castShadow: false });
    const loftLadL = makeClayPart(new THREE.BoxGeometry(0.10, 2.75, 0.10), gopherWood, -0.35, 2.40, -3.05, { nonCached: true, castShadow: false });
    const loftLadR = makeClayPart(new THREE.BoxGeometry(0.10, 2.75, 0.10), gopherWood, 0.35, 2.40, -3.05, { nonCached: true, castShadow: false });
    [backLoft, loftLadL, loftLadR].forEach(m => { m.userData._noWallFade = true; });
    stage6.add(backLoft, loftLadL, loftLadR);

    // 내부 깊은 벽면 횃불 4기 (안쪽까지 이어지는 따스한 불빛)
    [
      [-2.35, 2.4], [2.35, 2.4],
      [-2.35, -1.5], [2.35, -1.5]
    ].forEach(([tx, tz]) => {
      const torchPole = makeClayPart(new THREE.BoxGeometry(0.12, 0.56, 0.12), gopherDark, tx, 2.95, tz, { nonCached: true, castShadow: false });
      torchPole.userData._noWallFade = true;
      const flameMat = makeMatteMat('#fb923c', { emissive: 0xf59e0b, emissiveIntensity: 1.05, castShadow: false });
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), flameMat);
      flame.position.set(tx, 3.34, tz);
      flame.userData._noWallFade = true;
      arkTorchFlameMeshes.push(flame);
      stage6.add(torchPole, flame);
    });

    // 정교한 쌍여닫이 출입문 (Z-자 목조 보강대 + 청동 문고리 + 힌지 피벗)
    const buildDoorLeaf = (sideSign) => {
      const leaf = new THREE.Group();
      const xMid = sideSign * 1.25;
      leaf.add(makeClayPart(new THREE.BoxGeometry(2.48, 3.72, 0.24), gopherDark, xMid, 0, 0, { nonCached: true }));
      const braceTop = makeClayPart(new THREE.BoxGeometry(2.38, 0.22, 0.30), pitchCol, xMid, 1.45, 0, { nonCached: true });
      const braceBot = makeClayPart(new THREE.BoxGeometry(2.38, 0.22, 0.30), pitchCol, xMid, -1.45, 0, { nonCached: true });
      const braceDiag = makeClayPart(new THREE.BoxGeometry(2.92, 0.20, 0.28), pitchCol, xMid, 0, 0, { nonCached: true });
      braceDiag.rotation.z = sideSign * 0.68;
      const ringPull = makeClayPart(new THREE.TorusGeometry(0.16, 0.045, 6, 10), gopherRail, sideSign * 2.12, -0.15, 0.18, { nonCached: true, castShadow: false });
      leaf.add(braceTop, braceBot, braceDiag, ringPull);
      return leaf;
    };
    arkDoorLPivot = new THREE.Group();
    arkDoorLPivot.position.set(-2.50, 2.68, 5.06);
    arkDoorLPivot.add(buildDoorLeaf(1));
    arkDoorLPivot.rotation.y = -1.78;

    arkDoorRPivot = new THREE.Group();
    arkDoorRPivot.position.set(2.50, 2.68, 5.06);
    arkDoorRPivot.add(buildDoorLeaf(-1));
    arkDoorRPivot.rotation.y = 1.78;
    stage6.add(arkDoorLPivot, arkDoorRPivot);

    // 외관 등불 완전 제거 — 내부 입구 홀 안쪽을 은은하게 비추는 실내 포인트 조명 1기만 배치
    arkLanternLights = [];
    arkLanternGlowMeshes = [];
    const interiorLight = new THREE.PointLight(0xffaa4c, 0.75, 18, 1.5);
    interiorLight.position.set(cx, baseY + 3.6, cz + 0.6);
    worldGroup.add(interiorLight);
    arkLanternLights.push(interiorLight);

    arkGrp.add(stage0, stage1, stage2, stage3, stage4, stage5, stage6);
    worldGroup.add(arkGrp);
    registerWallGroup(arkGrp);

    arkBuildStages = [stage0, stage1, stage2, stage3, stage4, stage5, stage6];

    // 문 닫힌 뒤 진입 차단용 동적 콜라이더 (열려 있는 동안은 맵 밖 무효 영역)
    arkDoorClosedCollider = { minX: 9999, maxX: 9998, minZ: 9999, maxZ: 9998 };
    if (typeof colliders !== 'undefined') colliders.push(arkDoorClosedCollider);

    // 단계 연동 동적 방주 물리 (보이는 구조물과 보행 가능 바닥 1:1 동기화 · 미완성 허공 보행 원천 차단)
    arkPhysicsRefs = {
      baseY,
      cx,
      cz,
      // 영구 비보행 선체/후면 선실/선수·선미 테이퍼 차단벽 (점프 최고점 9.2m보다 훨씬 높은 18.0m)
      rearHullL:        { minX: cx - 13.45, maxX: cx - 2.40, minZ: cz - 5.25, maxZ: cz + 1.22, topY: baseY + 18.0, wallOnly: true },
      rearHullR:        { minX: cx + 2.40,  maxX: cx + 13.45, minZ: cz - 5.25, maxZ: cz + 1.22, topY: baseY + 18.0, wallOnly: true },
      rearCenterWall:   { minX: cx - 2.55,  maxX: cx + 2.55, minZ: cz - 5.25, maxZ: cz - 3.25, topY: baseY + 18.0, wallOnly: true },
      bowInnerL:        { minX: cx - 14.30, maxX: cx - 12.75, minZ: cz - 4.40, maxZ: cz + 5.15, topY: baseY + 18.0, wallOnly: true },
      bowTipL:          { minX: cx - 16.00, maxX: cx - 14.20, minZ: cz - 2.40, maxZ: cz + 2.40, topY: baseY + 18.0, wallOnly: true },
      sternInnerR:      { minX: cx + 12.75, maxX: cx + 14.30, minZ: cz - 4.40, maxZ: cz + 5.15, topY: baseY + 18.0, wallOnly: true },
      sternTipR:        { minX: cx + 14.20, maxX: cx + 16.00, minZ: cz - 2.40, maxZ: cz + 2.40, topY: baseY + 18.0, wallOnly: true },
      // 후면 중앙 입구 홀 상부 (stage3 이전 차단, 이후 아래층 통과 + 상부 천장 충돌)
      rearCenterClosed:   { minX: cx - 2.55, maxX: cx + 2.55, minZ: cz - 3.35, maxZ: cz + 1.22, topY: baseY + 18.0, wallOnly: true },
      rearCenterHallCeil: { minX: cx - 2.55, maxX: cx + 2.55, minZ: cz - 3.35, maxZ: cz + 1.22, topY: -999, passUnderY: baseY + 5.1, ceilingBottomY: baseY + 5.55 },
      // 전면 미완성 선체 차단벽 (stage4 이전 좌/우 · stage3 이전 중앙 입구 차단)
      frontHullSolidL:      { minX: cx - 12.75, maxX: cx - 2.40, minZ: cz + 1.22, maxZ: cz + 5.16, topY: baseY + 18.0, wallOnly: true },
      frontHullSolidR:      { minX: cx + 2.40,  maxX: cx + 12.75, minZ: cz + 1.22, maxZ: cz + 5.16, topY: baseY + 18.0, wallOnly: true },
      frontCenterClosed:    { minX: cx - 2.55,  maxX: cx + 2.55, minZ: cz + 1.22, maxZ: cz + 5.16, topY: baseY + 18.0, wallOnly: true },
      frontCenterStage3Ceil:{ minX: cx - 2.55,  maxX: cx + 2.55, minZ: cz + 1.22, maxZ: cz + 5.16, topY: -999, passUnderY: baseY + 5.1, ceilingBottomY: baseY + 5.55 },
      // 실제 보이는 1층 전면 전망 갑판만 보행 허용 (stage4 이상)
      frontDeckL:            { minX: cx - 12.75, maxX: cx - 2.40, minZ: cz + 1.22, maxZ: cz + 5.12, topY: -999 },
      frontDeckR:            { minX: cx + 2.40,  maxX: cx + 12.75, minZ: cz + 1.22, maxZ: cz + 5.12, topY: -999 },
      frontDeckCenterBridge: { minX: cx - 2.55,  maxX: cx + 2.55, minZ: cz + 1.22, maxZ: cz + 5.12, topY: -999, passUnderY: baseY + 5.1, ceilingBottomY: baseY + 5.55 },
      // 1층 전면 난간 차단벽 (아래층 통행 허용, 갑판 위에서만 월담 차단 · 비계 철거 시 양쪽 통로 폐쇄)
      railOuterL: { minX: cx - 12.85, maxX: cx - 11.95, minZ: cz + 4.94, maxZ: cz + 5.14, topY: -999, wallOnly: true, passUnderY: baseY + 5.1 },
      railCenter: { minX: cx - 9.55,  maxX: cx + 9.55,  minZ: cz + 4.94, maxZ: cz + 5.14, topY: -999, wallOnly: true, passUnderY: baseY + 5.1 },
      railOuterR: { minX: cx + 11.95, maxX: cx + 12.85, minZ: cz + 4.94, maxZ: cz + 5.14, topY: -999, wallOnly: true, passUnderY: baseY + 5.1 },
      railGapL:   { minX: cx - 11.95, maxX: cx - 9.55,  minZ: cz + 4.94, maxZ: cz + 5.14, topY: -999, wallOnly: true, passUnderY: baseY + 5.1 },
      railGapR:   { minX: cx + 9.55,  maxX: cx + 11.95, minZ: cz + 4.94, maxZ: cz + 5.14, topY: -999, wallOnly: true, passUnderY: baseY + 5.1 },
      // 단계형 경사로 & 입구 내부 홀 바닥 (stage3 이상에서만 활성)
      ramp1:     { minX: cx - 2.35, maxX: cx + 2.35, minZ: cz + 8.8, maxZ: cz + 11.2, topY: -999 },
      ramp2:     { minX: cx - 2.35, maxX: cx + 2.35, minZ: cz + 6.8, maxZ: cz + 8.8,  topY: -999 },
      hallFloor: { minX: cx - 2.40, maxX: cx + 2.40, minZ: cz - 3.2, maxZ: cz + 6.8,  topY: -999 },
      // 단계별 해금 공사 비계 발판 4기
      scafMidL: { minX: cx - 8.95,  maxX: cx - 4.60, minZ: cz + 5.22, maxZ: cz + 7.05, topY: -999, _arkScaffold: true },
      scafMidR: { minX: cx + 4.60,  maxX: cx + 8.95, minZ: cz + 5.22, maxZ: cz + 7.05, topY: -999, _arkScaffold: true },
      scafTopL: { minX: cx - 12.60, maxX: cx - 9.00, minZ: cz + 5.00, maxZ: cz + 7.05, topY: -999, _arkScaffold: true },
      scafTopR: { minX: cx + 9.00,  maxX: cx + 12.60, minZ: cz + 5.00, maxZ: cz + 7.05, topY: -999, _arkScaffold: true }
    };
    arkDeckPreStage3Gate = null;
    if (typeof platforms !== 'undefined') {
      Object.keys(arkPhysicsRefs).forEach(k => {
        const entry = arkPhysicsRefs[k];
        if (entry && typeof entry === 'object' && 'minX' in entry) {
          platforms.push(entry);
        }
      });
    }
    updateArkBuildVisuals(0, true);
    return arkGrp;
  }

  function syncArkBuildPhysics(deliveredCount, pushOutNewScaffolds = false) {
    const r = arkPhysicsRefs;
    const dismantled = Boolean(hs && hs.scaffoldDismantled);
    const midActive = (!dismantled && deliveredCount >= 2);
    const topActive = (!dismantled && deliveredCount >= 4);
    const hasRamp = (deliveredCount >= 3);
    const hasDeck = (deliveredCount >= 4);
    const wasMid = Boolean(arkUnlockedTierMask && arkUnlockedTierMask.mid);
    const wasTop = Boolean(arkUnlockedTierMask && arkUnlockedTierMask.top);
    arkUnlockedTierMask = { mid: midActive, top: topActive };

    if (arkScaffoldGroup) arkScaffoldGroup.visible = !dismantled;
    if (arkScaffoldMidGroup) arkScaffoldMidGroup.visible = midActive;
    if (arkScaffoldTopGroup) arkScaffoldTopGroup.visible = topActive;
    if (arkDeckRailingClosureGroup) arkDeckRailingClosureGroup.visible = dismantled;

    if (r) {
      const bY = r.baseY;
      const wallTop = bY + 18.0;
      r.rearHullL.topY = wallTop;
      r.rearHullR.topY = wallTop;
      r.rearCenterWall.topY = wallTop;
      r.bowInnerL.topY = wallTop;
      r.bowTipL.topY = wallTop;
      r.sternInnerR.topY = wallTop;
      r.sternTipR.topY = wallTop;

      r.rearCenterClosed.topY = hasRamp ? -999 : wallTop;
      r.rearCenterHallCeil.topY = hasRamp ? wallTop : -999;

      r.frontHullSolidL.topY = hasDeck ? -999 : wallTop;
      r.frontHullSolidR.topY = hasDeck ? -999 : wallTop;
      r.frontCenterClosed.topY = hasRamp ? -999 : wallTop;
      r.frontCenterStage3Ceil.topY = (deliveredCount === 3) ? wallTop : -999;

      r.frontDeckL.topY = hasDeck ? (bY + 6.45) : -999;
      r.frontDeckR.topY = hasDeck ? (bY + 6.45) : -999;
      r.frontDeckCenterBridge.topY = hasDeck ? (bY + 6.45) : -999;

      r.railOuterL.topY = hasDeck ? wallTop : -999;
      r.railCenter.topY = hasDeck ? wallTop : -999;
      r.railOuterR.topY = hasDeck ? wallTop : -999;
      r.railGapL.topY = dismantled ? wallTop : -999;
      r.railGapR.topY = dismantled ? wallTop : -999;

      r.ramp1.topY = hasRamp ? (bY + 0.38) : -999;
      r.ramp2.topY = hasRamp ? (bY + 0.72) : -999;
      r.hallFloor.topY = hasRamp ? (bY + 1.05) : -999;

      if (r.scafMidL) r.scafMidL.topY = midActive ? (bY + 3.10) : -999;
      if (r.scafMidR) r.scafMidR.topY = midActive ? (bY + 3.10) : -999;
      if (r.scafTopL) r.scafTopL.topY = topActive ? (bY + 6.45) : -999;
      if (r.scafTopR) r.scafTopR.topY = topActive ? (bY + 6.45) : -999;
    }

    if (typeof window !== 'undefined') {
      if (!Array.isArray(window.miracleClimbableLadders)) window.miracleClimbableLadders = [];
      for (let i = window.miracleClimbableLadders.length - 1; i >= 0; i--) {
        if (window.miracleClimbableLadders[i] && window.miracleClimbableLadders[i]._arkScaffold) {
          window.miracleClimbableLadders.splice(i, 1);
        }
      }
      arkAllScaffoldLadders.forEach(lad => {
        if (!lad) return;
        const allow = (lad.tier === 'mid' && midActive) || ((lad.tier === 'top' || lad.tier === 'top_conn') && topActive);
        if (allow) window.miracleClimbableLadders.push(lad);
      });
      if (window.__ep4LadderState && window.__ep4LadderState.ladder && window.__ep4LadderState.ladder._arkScaffold) {
        if (!window.miracleClimbableLadders.includes(window.__ep4LadderState.ladder)) {
          window.__ep4LadderState = null;
        }
      }
    }

    if (pushOutNewScaffolds && r && typeof playerPos !== 'undefined' && playerPos && playerPos.y < r.baseY + 2.0) {
      const checkBoxes = [];
      if (!wasMid && midActive) {
        checkBoxes.push(r.scafMidL, r.scafMidR);
      }
      if (!wasTop && topActive) {
        checkBoxes.push(r.scafTopL, r.scafTopR);
      }
      for (let i = 0; i < checkBoxes.length; i++) {
        const b = checkBoxes[i];
        if (!b) continue;
        if (playerPos.x >= b.minX - 0.35 && playerPos.x <= b.maxX + 0.35 && playerPos.z >= b.minZ - 0.30 && playerPos.z <= b.maxZ + 0.25) {
          playerPos.z = r.cz + 7.45;
          playerPos.y = getNoahHiddenGroundHeight(playerPos.x, playerPos.z);
          if (typeof playerGroup !== 'undefined' && playerGroup) {
            playerGroup.position.copy(playerPos);
          }
          break;
        }
      }
    }
  }

  function dismantleArkScaffolding() {
    if (hs) hs.scaffoldDismantled = true;
    syncArkBuildPhysics(6, false);
    arkDeckPreStage3Gate = null;
    arkLadderLabels.forEach(ll => {
      if (ll && ll.label) ll.label.style.opacity = '0';
    });
    if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
      for (let i = platforms.length - 1; i >= 0; i--) {
        if (platforms[i] && platforms[i]._arkScaffold) {
          platforms.splice(i, 1);
        }
      }
    }
    if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
      for (let i = colliders.length - 1; i >= 0; i--) {
        if (colliders[i] && colliders[i]._arkScaffold) {
          colliders.splice(i, 1);
        }
      }
    }
  }

  function updateArkBuildVisuals(deliveredCount, silent = false, fxPos = null) {
    for (let i = 1; i < arkBuildStages.length; i++) {
      arkBuildStages[i].visible = (deliveredCount >= i);
    }
    syncArkBuildPhysics(deliveredCount, !silent);
    if (!silent) {
      playSfx('rescue');
      const bx = fxPos ? fxPos.x : ARK_CENTER.x;
      const by = fxPos ? fxPos.y : (getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z) + 2.4);
      const bz = fxPos ? fxPos.z : (ARK_CENTER.z + 5.5);
      spawnGoldenBurst(bx, by, bz, 12);
    }
  }

  // -----------------------------------------------------------------------
  // 6. 파티클 · 하늘/구름/빗방울 · 빛기둥 비콘 · DOM 라벨 헬퍼
  // -----------------------------------------------------------------------
  let hiddenBursts = [];
  function spawnGoldenBurst(x, y, z, count = 8) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16, 0),
        makeMatteMat(i % 2 === 0 ? '#fde047' : '#d97706', { emissive: 0xf59e0b, emissiveIntensity: 0.65, castShadow: false })
      );
      m.position.set(x, y, z);
      m.userData._noWallFade = true;
      worldGroup.add(m);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.2 + Math.random() * 2.2;
      hiddenBursts.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 3.0 + Math.random() * 2.6,
        vz: Math.sin(a) * spd,
        life: 0.75 + Math.random() * 0.35
      });
    }
  }

  function spawnCareSparkles(x, y, z, count = 6) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.13, 0),
        makeMatteMat(i % 2 === 0 ? '#fb7185' : '#fde047', { emissive: i % 2 === 0 ? 0xf43f5e : 0xf59e0b, emissiveIntensity: 0.72, castShadow: false })
      );
      m.position.set(x + (Math.random() - 0.5) * 0.9, y + 0.5 + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.9);
      m.userData._noWallFade = true;
      worldGroup.add(m);
      hiddenBursts.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 1.5 + Math.random() * 1.2,
        vz: (Math.random() - 0.5) * 0.8,
        life: 0.95 + Math.random() * 0.45,
        noGravity: true
      });
    }
  }

  function computeEntityLabelYOffset(mesh, extraMargin = 0.42, fallbackH = 2.62) {
    if (!mesh) return fallbackH;
    try {
      mesh.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      if (box && !box.isEmpty() && Number.isFinite(box.max.y)) {
        const relTop = box.max.y - mesh.position.y;
        return Math.max(1.25, Math.min(5.2, relTop + extraMargin));
      }
    } catch (e) {}
    return fallbackH;
  }

  function createWorldLabelEl(html, cls = 'bg-slate-900/80 text-white border border-amber-300/60') {
    const container = document.getElementById('labels-container');
    if (!container) return null;
    const d = document.createElement('div');
    d.className = `world-label px-2 py-0.5 rounded-full text-[11px] font-jua shadow whitespace-nowrap pointer-events-none ${cls}`;
    d.innerHTML = html;
    d.style.opacity = '0';
    container.appendChild(d);
    return d;
  }

  // 하늘(구름 없음) · 빗방울 · 차오르는 빗물(홍수 수면) · 비콘
  let hiddenCloudGroups = [];
  let hiddenCloudMats = [];
  let hiddenRainSystem = null;
  let hiddenRainMat = null;
  let hiddenFloodWaterMesh = null;
  let hiddenSkyBirds = [];
  let hiddenBeaconGrp = null;
  let hiddenBeaconCoreMat = null;
  let hiddenBeaconOuterMat = null;

  const ATMOSPHERE_PRESETS = [
    // 0: 차분한 아침 햇살 (과노출 억제 · 또렷한 로우폴리 음영 대비)
    { bg: '#5da9d9', fog: '#9ac5de', fogNear: 36, fogFar: 176, amb: 0.46, ambCol: '#f5efe6', hemiSky: '#8cc0e0', hemiGnd: '#8c7250', hemiInt: 0.10, sunCol: '#fff3d1', sunInt: 0.74, sunPos: [48, 72, 42], cloudCol: '#ffffff', cloudOp: 0.92, rainOp: 0, lantern: 0.0 },
    // 1: 따스한 오후 (노아와 함께 마을 전파)
    { bg: '#5694cf', fog: '#a9c4dc', fogNear: 36, fogFar: 170, amb: 0.45, ambCol: '#f7ead9', hemiSky: '#8db8de', hemiGnd: '#8a6d48', hemiInt: 0.12, sunCol: '#fce2a6', sunInt: 0.76, sunPos: [-54, 60, 39], cloudCol: '#fef3c7', cloudOp: 0.94, rainOp: 0, lantern: 0.0 },
    // 2: 묵직한 노을 (방주로 돌아와 보고)
    { bg: '#a84d0c', fog: '#df8542', fogNear: 32, fogFar: 162, amb: 0.40, ambCol: '#fed7aa', hemiSky: '#fdba74', hemiGnd: '#7c4a2d', hemiInt: 0.16, sunCol: '#fb923c', sunInt: 0.72, sunPos: [-78, 33, 27], cloudCol: '#cbd5e1', cloudOp: 0.95, rainOp: 0, lantern: 0.55 },
    // 3: 폭풍 직전 먹구름 & 등불 점등 (마지막 준비 & 동물 7쌍 탑승 중 — 아직 비 없음)
    { bg: '#3b4a62', fog: '#52627a', fogNear: 28, fogFar: 152, amb: 0.38, ambCol: '#cbd5e1', hemiSky: '#64748b', hemiGnd: '#473a2c', hemiInt: 0.25, sunCol: '#cbd5e1', sunInt: 0.48, sunPos: [-64, 42, -19], cloudCol: '#56647a', cloudOp: 0.97, rainOp: 0, lantern: 1.35 },
    // 4: 동물 7쌍 탑승 완료 후 대홍수 장대비 시작 (가족 탑승 · 엔딩 · 자유 탐험)
    { bg: '#2c394d', fog: '#404e63', fogNear: 28, fogFar: 132, amb: 0.31, ambCol: '#94a3b8', hemiSky: '#526075', hemiGnd: '#362c22', hemiInt: 0.22, sunCol: '#cbd5e1', sunInt: 0.36, sunPos: [-64, 38, -22], cloudCol: '#3f4b5e', cloudOp: 0.99, rainOp: 0.56, lantern: 1.55 }
  ];

  let atmoCur = {
    bg: new THREE.Color('#5da9d9'),
    fog: new THREE.Color('#9ac5de'),
    fogNear: 36,
    fogFar: 176,
    amb: 0.46,
    ambCol: new THREE.Color('#f5efe6'),
    hemiSky: new THREE.Color('#8cc0e0'),
    hemiGnd: new THREE.Color('#8c7250'),
    hemiInt: 0.10,
    sunCol: new THREE.Color('#fff3d1'),
    sunInt: 0.74,
    sunPos: new THREE.Vector3(48, 72, 42),
    cloudCol: new THREE.Color('#ffffff'),
    cloudOp: 0.92,
    rainOp: 0,
    lantern: 0
  };
  const _tmpCol = new THREE.Color();

  function snapNoahHiddenAtmosphere(targetIdx = 0) {
    const preset = ATMOSPHERE_PRESETS[Math.max(0, Math.min(ATMOSPHERE_PRESETS.length - 1, targetIdx || 0))];
    atmoCur.bg.set(preset.bg);
    atmoCur.fog.set(preset.fog);
    atmoCur.fogNear = preset.fogNear || 36;
    atmoCur.fogFar = preset.fogFar;
    atmoCur.amb = preset.amb;
    atmoCur.ambCol.set(preset.ambCol);
    atmoCur.hemiSky.set(preset.hemiSky);
    atmoCur.hemiGnd.set(preset.hemiGnd);
    atmoCur.hemiInt = preset.hemiInt;
    atmoCur.sunCol.set(preset.sunCol);
    atmoCur.sunInt = preset.sunInt;
    atmoCur.sunPos.set(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);
    atmoCur.cloudCol.set(preset.cloudCol);
    atmoCur.cloudOp = preset.cloudOp;
    atmoCur.rainOp = preset.rainOp;
    atmoCur.lantern = preset.lantern;

    if (scene && scene.background) scene.background.copy(atmoCur.bg);
    if (scene && scene.fog) {
      scene.fog.color.copy(atmoCur.fog);
      scene.fog.near = atmoCur.fogNear;
      scene.fog.far = atmoCur.fogFar;
    }
    if (window.coreAmbientLight) {
      window.coreAmbientLight.intensity = atmoCur.amb;
      window.coreAmbientLight.color.copy(atmoCur.ambCol);
    }
    if (window.coreHemiLight) {
      window.coreHemiLight.intensity = atmoCur.hemiInt;
      window.coreHemiLight.color.copy(atmoCur.hemiSky);
      window.coreHemiLight.groundColor.copy(atmoCur.hemiGnd);
    }
    if (window.coreDirLight) {
      window.coreDirLight.intensity = atmoCur.sunInt;
      window.coreDirLight.color.copy(atmoCur.sunCol);
      window.coreDirLight.position.copy(atmoCur.sunPos);
    }
  }

  function buildNoahHiddenSkyAndRain() {
    hiddenCloudGroups = [];
    hiddenCloudMats = [];

    // 비가 내릴 때 땅에 천천히 차오르는 소프트 로우 폴리곤 홍수 수면
    hiddenFloodWaterMesh = (typeof createIrregularLowPolyWaterMesh === 'function')
      ? createIrregularLowPolyWaterMesh(286, 286, 48, 48, 53, {
          shoreRightEdgeX: 146,
          shallowBandW: 64,
          opacity: 0.78,
          isStorm: true
        })
      : (() => {
          const g = new THREE.PlaneGeometry(286, 286, 40, 40);
          g.rotateX(-Math.PI / 2);
          return new THREE.Mesh(g, makeMatteMat('#1d445c', { transparent: true, opacity: 0.78, castShadow: false }));
        })();
    hiddenFloodWaterMesh.position.set(0, -0.55, 0);
    hiddenFloodWaterMesh.visible = false;
    hiddenFloodWaterMesh.renderOrder = -6;
    hiddenFloodWaterMesh.userData._noWallFade = true;
    worldGroup.add(hiddenFloodWaterMesh);

    // 동물 탑승 완료 후 내리는 빗방울 파티클 (LineSegments, 플레이어 고도 연동으로 1층 갑판 위에서도 선명)
    const dropCount = 300;
    const rainPos = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) {
      const rx = (Math.random() - 0.5) * 58;
      const ry = Math.random() * 34 - 2;
      const rz = (Math.random() - 0.5) * 58;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.08;
      rainPos[i * 6 + 4] = ry - 0.78;
      rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    hiddenRainMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0 });
    hiddenRainSystem = new THREE.LineSegments(rainGeo, hiddenRainMat);
    hiddenRainSystem.visible = false;
    hiddenRainSystem.userData._noWallFade = true;
    worldGroup.add(hiddenRainSystem);

    // 하늘을 선회하는 새들
    hiddenSkyBirds = [];
    if (typeof window.createFlyingBirdMesh === 'function') {
      for (let i = 0; i < 6; i++) {
        const bird = window.createFlyingBirdMesh(i % 2 === 0 ? '#f8fafc' : '#e2e8f0', '#cbd5e1', 0.9);
        const a = (i / 6) * Math.PI * 2;
        bird.position.set(Math.cos(a) * 28, 16 + (i % 3) * 2.5, Math.sin(a) * 28 - 10);
        worldGroup.add(bird);
        hiddenSkyBirds.push({ mesh: bird, angle: a, rad: 24 + i * 3.5, y: 15 + (i % 3) * 2.4, speed: 0.22 + (i % 2) * 0.08 });
      }
    }

    // 목표 위치 황금 빛기둥 비콘 (비캐시 재질)
    hiddenBeaconGrp = new THREE.Group();
    hiddenBeaconCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.48, depthWrite: false, fog: false });
    hiddenBeaconOuterMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.20, depthWrite: false, fog: false });
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 42, 8, 1, true), hiddenBeaconCoreMat);
    inner.position.y = 21;
    inner.castShadow = false;
    inner.receiveShadow = false;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 42, 8, 1, true), hiddenBeaconOuterMat);
    outer.position.y = 21;
    outer.castShadow = false;
    outer.receiveShadow = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.35, 16), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }));
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.08;
    ring.castShadow = false;
    ring.receiveShadow = false;
    hiddenBeaconGrp.add(inner, outer, ring);
    hiddenBeaconGrp.visible = false;
    hiddenBeaconGrp.userData._noWallFade = true;
    worldGroup.add(hiddenBeaconGrp);
  }

  function updateNoahHiddenAtmosphere(dt, now, targetIdx) {
    const preset = ATMOSPHERE_PRESETS[Math.max(0, Math.min(ATMOSPHERE_PRESETS.length - 1, targetIdx || 0))];
    const rate = Math.min(1, dt * 1.4);

    _tmpCol.set(preset.bg);
    atmoCur.bg.lerp(_tmpCol, rate);
    if (scene && scene.background) scene.background.copy(atmoCur.bg);

    _tmpCol.set(preset.fog);
    atmoCur.fog.lerp(_tmpCol, rate);
    atmoCur.fogNear = THREE.MathUtils.lerp(atmoCur.fogNear || 36, preset.fogNear || 28, rate);
    atmoCur.fogFar = THREE.MathUtils.lerp(atmoCur.fogFar, preset.fogFar, rate);
    if (scene && scene.fog) {
      scene.fog.color.copy(atmoCur.fog);
      scene.fog.near = atmoCur.fogNear;
      scene.fog.far = atmoCur.fogFar;
    }

    atmoCur.amb = THREE.MathUtils.lerp(atmoCur.amb, preset.amb, rate);
    _tmpCol.set(preset.ambCol);
    atmoCur.ambCol.lerp(_tmpCol, rate);
    if (window.coreAmbientLight) {
      window.coreAmbientLight.intensity = atmoCur.amb;
      window.coreAmbientLight.color.copy(atmoCur.ambCol);
    }

    atmoCur.hemiInt = THREE.MathUtils.lerp(atmoCur.hemiInt, preset.hemiInt, rate);
    _tmpCol.set(preset.hemiSky);
    atmoCur.hemiSky.lerp(_tmpCol, rate);
    _tmpCol.set(preset.hemiGnd);
    atmoCur.hemiGnd.lerp(_tmpCol, rate);
    if (window.coreHemiLight) {
      window.coreHemiLight.intensity = atmoCur.hemiInt;
      window.coreHemiLight.color.copy(atmoCur.hemiSky);
      window.coreHemiLight.groundColor.copy(atmoCur.hemiGnd);
    }

    atmoCur.sunInt = THREE.MathUtils.lerp(atmoCur.sunInt, preset.sunInt, rate);
    _tmpCol.set(preset.sunCol);
    atmoCur.sunCol.lerp(_tmpCol, rate);
    atmoCur.sunPos.lerp(new THREE.Vector3(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]), rate);
    if (window.coreDirLight) {
      window.coreDirLight.intensity = atmoCur.sunInt;
      window.coreDirLight.color.copy(atmoCur.sunCol);
      window.coreDirLight.position.copy(atmoCur.sunPos);
    }

    // 비가 내릴 때 땅에 천천히 차오르는 빗물 수위 제어
    if (hiddenFloodWaterMesh) {
      if (targetIdx >= 4 && hs) {
        const maxFloodY = (hs.playerChoice === 'board') ? 2.85 : 2.45;
        hs.floodWaterY = Math.min(maxFloodY, (typeof hs.floodWaterY === 'number' ? hs.floodWaterY : -0.55) + dt * 0.045);
        hiddenFloodWaterMesh.visible = (hs.floodWaterY > -0.48);
        hiddenFloodWaterMesh.position.y = hs.floodWaterY + Math.sin(now * 0.0018) * 0.035;
        hiddenFloodWaterMesh.position.x = Math.sin(now * 0.0007) * 0.35;
      } else {
        hiddenFloodWaterMesh.visible = false;
      }
    }

    // 빗방울 파티클 (플레이어 고도 기준 상하 갱신 -> 아래 언덕·위 1층 갑판 모두 비 내림 표현)
    atmoCur.rainOp = THREE.MathUtils.lerp(atmoCur.rainOp, preset.rainOp, rate);
    if (hiddenRainSystem && hiddenRainMat) {
      hiddenRainMat.opacity = atmoCur.rainOp;
      hiddenRainSystem.visible = atmoCur.rainOp > 0.03;
      if (hiddenRainSystem.visible) {
        hiddenRainSystem.position.set(playerPos.x, 0, playerPos.z);
        const minDropY = (playerPos ? playerPos.y : 0) - 5.0;
        const maxDropTop = (playerPos ? playerPos.y : 0) + 25.0;
        const pos = hiddenRainSystem.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 2) {
          let y0 = pos.getY(i) - dt * 16.5;
          let y1 = pos.getY(i + 1) - dt * 16.5;
          if (y0 < minDropY) {
            const top = maxDropTop + Math.random() * 5.0;
            y0 = top;
            y1 = top - 0.78;
          }
          pos.setY(i, y0);
          pos.setY(i + 1, y1);
        }
        pos.needsUpdate = true;
      }
    }

    // 방주 내부 홀 조명 · 창살 창문 · 내부 횃불 점등 (외관 등불 제거)
    atmoCur.lantern = THREE.MathUtils.lerp(atmoCur.lantern, preset.lantern, rate);
    const flicker = 0.90 + Math.sin(now * 0.008) * 0.10;
    arkLanternLights.forEach(pl => {
      pl.intensity = (0.65 + atmoCur.lantern * 0.72) * flicker;
    });
    const winIntensity = 0.14 + Math.min(1.0, atmoCur.lantern * 0.58) * (0.94 + Math.sin(now * 0.005) * 0.06);
    arkWindowGlowMeshes.forEach(wm => {
      if (wm.material) wm.material.emissiveIntensity = winIntensity;
    });
    arkTorchFlameMeshes.forEach((tf, idx) => {
      const fPulse = 0.85 + Math.sin(now * 0.016 + idx * 1.7) * 0.24;
      tf.scale.set(0.95 + Math.sin(now * 0.02 + idx) * 0.10, 1.15 * fPulse, 0.95);
      if (tf.material) tf.material.emissiveIntensity = (0.95 + atmoCur.lantern * 0.65) * fPulse;
    });

    // 대장간 숯불 깜빡임
    forgeEmberMeshes.forEach((em, idx) => {
      if (em.material) em.material.emissiveIntensity = 0.85 + Math.sin(now * 0.009 + idx) * 0.35;
    });

    // 하늘 새 비행 (폭풍 직전에는 점차 흩어짐)
    hiddenSkyBirds.forEach(b => {
      b.angle += dt * b.speed;
      b.mesh.position.set(Math.cos(b.angle) * b.rad, b.y + Math.sin(now * 0.003 + b.angle) * 0.6, Math.sin(b.angle) * b.rad - 10);
      b.mesh.rotation.y = -b.angle;
      if (b.mesh.userData && b.mesh.userData.lWing && b.mesh.userData.rWing) {
        const flap = Math.sin(now * 0.018 + b.angle) * 0.45;
        b.mesh.userData.lWing.rotation.z = flap;
        b.mesh.userData.rWing.rotation.z = -flap;
      }
    });
  }

  // -----------------------------------------------------------------------
  // 7. 미션 상태 · 오브젝트 · 주민 데이터
  // -----------------------------------------------------------------------
  let hs = null; // noahHiddenState
  let noahNpcObj = null;
  let workbenchObj = null;
  let pickupObjects = [];
  let hiddenWoodNodes = [];
  let villagerNpcs = [];
  let cleanupSpots = [];
  let familyMembers = [];
  let wanderingSheep = [];
  let boardingAnimalPairs = [];
  let boardingDoves = [];
  let noahCareSpeechEl = null;
  let noahFollowRingMesh = null;
  let noahFollowRingMat = null;
  let signpostLabels = [];
  let beaconPulseTimer = 0;

  const NOAH_FOLLOW_RADIUS = 4.8;
  const RAIN_VILLAGE_BLOCK_MAX_Z = -7.0;
  const NOAH_VILLAGE_TOUR_STOPS = [
    {
      villagerId: 'v_curious_boy',
      waypoints: [[0.5, -10.0], [-2.5, 4.5], [-7.2, 9.4]],
      preachLine: '얘야, 하나님께서 큰 홍수를 알리시고 방주를 짓게 하셨단다!'
    },
    {
      villagerId: 'v_farmer',
      waypoints: [[-14.5, 11.8], [-14.5, 23.8], [-17.4, 26.8]],
      preachLine: '곧 온 땅에 큰 홍수가 내릴 것이오! 방주로 함께 가세!'
    },
    {
      villagerId: 'v_thoughtful_elder',
      waypoints: [[-17.6, 34.5], [-13.8, 39.6]],
      preachLine: '어르신, 하나님께서 주신 마지막 경고이자 구원의 방주 소식입니다.'
    },
    {
      villagerId: 'v_well_woman',
      waypoints: [[-6.5, 34.8], [2.2, 35.6], [5.2, 31.6]],
      preachLine: '아주머니, 지금이라도 돌이켜 하나님의 방주에 오르세요!'
    },
    {
      villagerId: 'v_mocker_loud',
      waypoints: [[8.0, 33.4]],
      preachLine: '형제여, 웃어넘기지 말고 하나님의 말씀을 들어 보시오!'
    },
    {
      villagerId: 'v_mocker_smithy',
      waypoints: [[9.5, 39.2], [11.6, 42.2]],
      preachLine: '모두들 들으시오! 큰 비가 내리기 전에 방주로 돌아오시오!'
    }
  ];
  const NOAH_RETURN_ARK_WAYPOINTS = [
    [6.5, 36.5],
    [3.3, 27.8],
    [3.3, 15.2],
    [0.8, -4.0],
    [NOAH_YARD_POS.x, NOAH_YARD_POS.z]
  ];

  function getNoahWalkHeight(x, z) {
    let h = getNoahHiddenGroundHeight(x, z);
    const bridges = [
      { bx: -14.5, hw: 1.75 },
      { bx: 3.3, hw: 2.35 },
      { bx: 24.5, hw: 1.75 }
    ];
    for (let i = 0; i < bridges.length; i++) {
      const b = bridges[i];
      const scz = getStreamCenterZ(b.bx);
      if (Math.abs(x - b.bx) <= b.hw && Math.abs(z - scz) <= 4.65) {
        const u = Math.max(0, Math.min(1, (z - (scz - 4.60)) / 9.20));
        const archY = 0.28 + Math.sin(u * Math.PI) * 0.46 + 0.08;
        if (archY > h) h = archY;
      }
    }
    return h;
  }

  function resetHiddenState() {
    hs = {
      phase: 'meet_noah', // meet_noah -> build_ark -> check_ark_progress -> warn_village -> report_noah -> final_prep -> animals_boarding -> family_ready -> ending_cutscene -> free_explore
      carriedItem: null,
      bagWood: 0,
      bagTools: 0,
      deliveredTimbers: 0,
      deliveredTools: 0,
      arkMaterialsReady: false,
      arkHammerHits: 0,
      arkHammerHitsPerStep: 3,
      familyBoostTimer: 0,
      actionCooldown: 0,
      scaffoldDismantled: false,
      talkedVillagerIds: new Set(),
      noahTourIdx: 0,
      noahTourWpIdx: 0,
      noahTourState: 'idle',
      noahArriveTimer: 0,
      noahReturningToArk: false,
      noahReturnWpIdx: 0,
      noahReturnStartPos: null,
      cleanedSpotIds: new Set(),
      boardedAnimalKinds: new Set(),
      boardingSpawnStarted: false,
      boardingReleaseTimer: 0,
      careSpeechText: '',
      careSpeechTimer: 0,
      cutsceneHadRemainingAnimals: false,
      cutsceneRainStarted: false,
      playerChoice: null, // 'board' (1층 갑판 위) | 'stay' (방주 아래)
      atmosphereStage: 0,
      cutsceneTimer: 0,
      cutsceneDone: false,
      endedRecorded: false,
      lastNearestPromptId: null,
      floodWaterY: -0.55,
      floodWarnCooldown: 0,
      lastSafeDryPos: null
    };
  }

  function getTotalDelivered() {
    return hs ? (hs.deliveredTimbers + hs.deliveredTools) : 0;
  }

  function getTotalBagResources() {
    return hs ? ((hs.bagWood || 0) + (hs.bagTools || 0)) : 0;
  }

  function isArkMaterialsReady() {
    if (!hs) return false;
    if (hs.arkMaterialsReady) return true;
    if ((hs.deliveredTimbers + hs.bagWood) >= 3 && (hs.deliveredTools + hs.bagTools) >= 3) {
      hs.arkMaterialsReady = true;
      return true;
    }
    return false;
  }

  function getArkBuildTierInfo(deliveredCount) {
    if (deliveredCount < 2) {
      return { tier: 1, key: 'ground', title: '1단계 · 하부 선체 (지상)' };
    }
    if (deliveredCount < 4) {
      return { tier: 2, key: 'ladder', title: '2단계 · 상부 선체 (사다리·2층 비계)' };
    }
    return { tier: 3, key: 'top', title: '마지막 단계 · 선실·지붕 (방주 맨 위)' };
  }

  function getNoahHiddenGuideMissionText() {
    if (!hs) return '노아의 방주 건설과 경고';
    if (hs.phase === 'meet_noah') {
      return '북쪽 언덕 위 노아 어르신을 만나 하나님의 방주 명령을 들어 보세요!';
    }
    if (hs.phase === 'build_ark') {
      if (!isArkMaterialsReady()) {
        return '넓은 언덕과 숲에서 나무를 도끼질해 목재 3개와 흩어진 건설 도구 3개를 모두 모으세요!';
      }
      const totalDeliv = getTotalDelivered();
      if (totalDeliv < 2) {
        return '재료를 모두 모았어요! 방주에 가까이 다가가 1단계 하부 선체를 망치질로 지어 보세요!';
      }
      if (totalDeliv < 4) {
        return '사다리를 타고 2층 비계 위로 올라가 방주 상부 선체와 갑판을 망치질로 지어 보세요!';
      }
      return '높은 사다리를 타고 방주 맨 위(갑판)까지 올라가 선실과 지붕을 완성하세요!';
    }
    if (hs.phase === 'check_ark_progress') {
      return '방주가 100% 완성되었어요! 아래로 내려와 노아 어르신께 보고하세요.';
    }
    if (hs.phase === 'warn_village') {
      return '노아 어르신 곁을 가까이 따라 걸으며 마을 주민 6명에게 함께 소식을 전하고 반응을 들어 보세요!';
    }
    if (hs.phase === 'report_noah') {
      return hs.noahReturningToArk
        ? '마을 주민 6명에게 모두 소식을 전했어요! 노아 어르신과 함께 북쪽 언덕 방주로 돌아가세요.'
        : '노아 어르신이 방주 앞에 도착했어요! 노아 어르신과 이야기를 나누세요.';
    }
    if (hs.phase === 'final_prep') {
      return '곧 큰 비가 내릴 것 같아요! 방주 주변의 물건 3곳을 깔끔하게 정리해 주세요.';
    }
    if (hs.phase === 'animals_boarding') {
      return '하나님께서 보내신 동물 7쌍이 암수 한 쌍씩 방주에 오르고 있어요! 가까이서 함께 지켜보세요.';
    }
    if (hs.phase === 'family_ready') {
      return '비가 내리기 시작했어요! 노아 어르신에게 다가가 방주 갑판 위로 올라갈지 선택하세요.';
    }
    return '비가 내리는 방주 언덕과 갑판 위에서 말씀을 따라 끝까지 순종한 노아의 이야기를 감상해 보세요!';
  }

  function computeNoahReturnProgressPct() {
    if (!hs || hs.phase !== 'report_noah') return 100;
    if (!hs.noahReturningToArk) return 100;
    const wps = NOAH_RETURN_ARK_WAYPOINTS;
    if (!wps || !wps.length) return 100;
    const startX = (hs.noahReturnStartPos && Number.isFinite(hs.noahReturnStartPos.x)) ? hs.noahReturnStartPos.x : 11.6;
    const startZ = (hs.noahReturnStartPos && Number.isFinite(hs.noahReturnStartPos.z)) ? hs.noahReturnStartPos.z : 42.2;
    let totalDist = Math.hypot(wps[0][0] - startX, wps[0][1] - startZ);
    for (let i = 0; i < wps.length - 1; i++) {
      totalDist += Math.hypot(wps[i + 1][0] - wps[i][0], wps[i + 1][1] - wps[i][1]);
    }
    const wpIdx = Math.max(0, Math.min(hs.noahReturnWpIdx || 0, wps.length - 1));
    const curX = noahNpcObj ? noahNpcObj.x : startX;
    const curZ = noahNpcObj ? noahNpcObj.z : startZ;
    let remDist = Math.hypot(wps[wpIdx][0] - curX, wps[wpIdx][1] - curZ);
    for (let i = wpIdx; i < wps.length - 1; i++) {
      remDist += Math.hypot(wps[i + 1][0] - wps[i][0], wps[i + 1][1] - wps[i][1]);
    }
    if (totalDist <= 0.1) return 100;
    return Math.max(0, Math.min(99, Math.round(((totalDist - remDist) / totalDist) * 100)));
  }

  function updateNoahHiddenHudUI() {
    const hudEl = document.getElementById('noah-hidden-ark-hud');
    if (!hudEl || !hs) return;
    const isPlayingHud = Boolean(document.getElementById('hud-top') && !document.getElementById('hud-top').classList.contains('hidden'));
    hudEl.classList.toggle('hidden', !isPlayingHud || window.noahHiddenCutsceneActive);

    const phaseBadge = document.getElementById('noah-hidden-phase-label');
    const pctEl = document.getElementById('noah-hidden-ark-pct');
    const barEl = document.getElementById('noah-hidden-ark-bar');
    const summaryEl = document.getElementById('noah-hidden-task-summary');
    const carryEl = document.getElementById('noah-hidden-carry-badge');

    const totalDeliv = getTotalDelivered();
    const totalBag = getTotalBagResources();
    const needHits = Math.max(1, hs.arkHammerHitsPerStep || 3);
    const totalHitsDone = Math.min(6 * needHits, totalDeliv * needHits + (hs.arkHammerHits || 0));
    const arkBuildPct = Math.min(100, Math.round((totalHitsDone / (6 * needHits)) * 100));
    const arkGatherPct = Math.min(100, Math.round((totalBag / 6) * 100));
    const boardedCnt = hs.boardedAnimalKinds ? hs.boardedAnimalKinds.size : 0;
    let displayPct = arkBuildPct;
    if (hs.phase === 'meet_noah') {
      displayPct = 0;
    } else if (hs.phase === 'build_ark') {
      displayPct = isArkMaterialsReady() ? arkBuildPct : arkGatherPct;
    } else if (hs.phase === 'warn_village') {
      displayPct = Math.min(100, Math.round((hs.talkedVillagerIds.size / 6) * 100));
    } else if (hs.phase === 'report_noah') {
      displayPct = computeNoahReturnProgressPct();
    } else if (hs.phase === 'final_prep') {
      displayPct = Math.min(100, Math.round((hs.cleanedSpotIds.size / 3) * 100));
    } else if (hs.phase === 'animals_boarding') {
      displayPct = Math.min(100, Math.round((boardedCnt / Math.max(1, BOARDING_ANIMAL_SPECS.length)) * 100));
    } else {
      displayPct = 100;
    }
    if (pctEl) pctEl.textContent = `${displayPct}%`;
    if (barEl) barEl.style.width = `${displayPct}%`;

    const buildPhaseLabel = (hs.phase === 'build_ark' && !isArkMaterialsReady())
      ? '1단계 · 방주 재료 모으기'
      : '1단계 · 방주 건설';
    const reportPhaseLabel = (hs.phase === 'report_noah' && !hs.noahReturningToArk)
      ? '4단계 · 노아와 이야기 나누기'
      : '4단계 · 방주로 돌아가기';
    const phaseMap = {
      meet_noah: '1단계 · 노아 만나기',
      build_ark: buildPhaseLabel,
      check_ark_progress: '1단계 · 완공 보고',
      warn_village: '2~3단계 · 마을 전파',
      report_noah: reportPhaseLabel,
      final_prep: '5단계 · 마지막 준비',
      animals_boarding: '5단계 · 동물 한 쌍씩 탑승',
      family_ready: '5단계 · 가족 탑승',
      ending_cutscene: '✨ 방주 탑승',
      free_explore: '🗺️ 자유 탐험'
    };
    if (phaseBadge) phaseBadge.textContent = phaseMap[hs.phase] || '노아 — 마지막 경고';

    if (summaryEl) {
      if (hs.phase === 'meet_noah') {
        summaryEl.textContent = '언덕 위 노아 어르신을 만나 방주 이야기를 들으세요.';
      } else if (hs.phase === 'build_ark') {
        if (!isArkMaterialsReady()) {
          summaryEl.textContent = `재료 모으기 · 🪵 목재 ${hs.bagWood}/3 · 🔨 도구 ${hs.bagTools}/3`;
        } else {
          const tierInfo = getArkBuildTierInfo(totalDeliv);
          summaryEl.textContent = `${tierInfo.title} · 조립 ${totalDeliv}/6`;
        }
      } else if (hs.phase === 'check_ark_progress') {
        summaryEl.textContent = '🎉 방주 100% 완공! 내려와 노아 어르신께 보고하세요.';
      } else if (hs.phase === 'warn_village') {
        summaryEl.textContent = `🚶 노아 따라 마을 전파: ${hs.talkedVillagerIds.size}/6명 (노아 곁 동행)`;
      } else if (hs.phase === 'report_noah') {
        summaryEl.textContent = hs.noahReturningToArk
          ? '🏔️ 노아 어르신을 따라 북쪽 언덕 방주로 돌아가세요!'
          : '🏔️ 방주 앞에 도착했어요! 노아 어르신에게 다가가 이야기를 나누세요.';
      } else if (hs.phase === 'final_prep') {
        summaryEl.textContent = `🧹 방주 주변 정리: ${hs.cleanedSpotIds.size}/3곳`;
      } else if (hs.phase === 'animals_boarding') {
        summaryEl.textContent = `🐾 노아가 동물 한 쌍씩 챙기고 있어요 (${boardedCnt}/7쌍)`;
      } else if (hs.phase === 'family_ready') {
        summaryEl.textContent = '👨‍👩‍👦‍👦 비가 내리기 시작했어요! 노아 어르신에게 가 선택하세요.';
      } else if (hs.phase === 'free_explore') {
        summaryEl.textContent = hs.playerChoice === 'board'
          ? '🛶 방주 갑판 위에서 비 내리는 세상을 바라보고 있어요.'
          : '🏔️ 방주 아래에서 말씀을 따라 순종한 노아의 이야기를 감상 중이에요.';
      } else {
        summaryEl.textContent = '✨ 말씀을 따라 끝까지 순종한 노아의 이야기 완주!';
      }
    }

    const badgesEl = document.getElementById('noah-hidden-animal-badges');
    if (badgesEl) {
      const showAnimalBadges = (hs.phase === 'animals_boarding' || hs.phase === 'family_ready');
      badgesEl.classList.toggle('hidden', !showAnimalBadges);
      if (showAnimalBadges) {
        const badgeHtml = BOARDING_ANIMAL_SPECS.map(sp => {
          const ok = hs.boardedAnimalKinds && hs.boardedAnimalKinds.has(sp.kind);
          return `<span title="${sp.name}" class="px-1 py-0.5 rounded-md border text-[11px] leading-none transition-all ${ok ? 'bg-emerald-500/35 border-emerald-300 opacity-100 scale-105' : 'bg-slate-800/80 border-slate-600/60 opacity-45 grayscale'}">${sp.icon}</span>`;
        }).join('');
        if (badgesEl.dataset.lastHtml !== badgeHtml) {
          badgesEl.innerHTML = badgeHtml;
          badgesEl.dataset.lastHtml = badgeHtml;
        }
      }
    }

    if (carryEl) {
      if (hs.phase === 'build_ark' && isArkMaterialsReady()) {
        carryEl.classList.remove('hidden');
        const tierInfo = getArkBuildTierInfo(totalDeliv);
        if (tierInfo.tier === 1) {
          carryEl.textContent = '🔨 방주에 다가가 1단계 망치질!';
        } else if (tierInfo.tier === 2) {
          carryEl.textContent = '🪜 사다리 올라가 2단계 망치질!';
        } else {
          carryEl.textContent = '🏔️ 방주 맨 위(갑판)까지 올라가 지붕 완성!';
        }
      } else if (hs.phase === 'build_ark' && getTotalBagResources() > 0) {
        carryEl.classList.remove('hidden');
        carryEl.textContent = `🪵 목재 ${hs.bagWood}/3 · 🔨 도구 ${hs.bagTools}/3 수집 중 (모두 모아야 건설 가능)`;
      } else if (hs.carriedItem) {
        carryEl.classList.remove('hidden');
        carryEl.textContent = `${hs.carriedItem.icon} ${hs.carriedItem.name} 운반 중`;
      } else {
        carryEl.classList.add('hidden');
      }
    }

    // 상단 공통 카운터 & 배지 동기화
    const badge = document.getElementById('hud-stage-badge');
    const countIcon = document.getElementById('hud-counter-icon');
    const countText = document.getElementById('hud-counter-text');
    const missionText = document.getElementById('hud-mission-text');
    const guideMissionMsg = getNoahHiddenGuideMissionText();
    if (badge) badge.textContent = '노아 · 마지막 경고';
    if (countIcon) {
      countIcon.textContent = hs.phase === 'warn_village' ? '📢' : (hs.phase === 'final_prep' ? '🧹' : (hs.phase === 'animals_boarding' ? '🐾' : '🛶'));
    }
    if (countText) {
      if (hs.phase === 'build_ark' && !isArkMaterialsReady()) countText.textContent = `${totalBag}/6`;
      else if (hs.phase === 'warn_village') countText.textContent = `${hs.talkedVillagerIds.size}/6명`;
      else if (hs.phase === 'report_noah' && !hs.noahReturningToArk) countText.textContent = '방주 도착';
      else if (hs.phase === 'final_prep') countText.textContent = `${hs.cleanedSpotIds.size}/3곳`;
      else if (hs.phase === 'animals_boarding') countText.textContent = `${boardedCnt}/7쌍`;
      else if (hs.phase === 'family_ready') countText.textContent = '탑승 선택';
      else if (hs.phase === 'free_explore') countText.textContent = '완주 ✨';
      else countText.textContent = `${displayPct}%`;
    }
    if (missionText) {
      missionText.textContent = guideMissionMsg;
    }
    if (
      typeof window.MiracleGuideUI !== 'undefined' &&
      window.MiracleGuideUI &&
      window.MiracleGuideUI.activeStageInfo &&
      typeof currentEpisode !== 'undefined' &&
      currentEpisode === 'noah_hidden'
    ) {
      window.MiracleGuideUI.activeStageInfo.text = guideMissionMsg;
      if (countText) window.MiracleGuideUI.activeStageInfo.badge = countText.textContent;
    }
  }

  function getActiveGuideTarget() {
    if (!hs) return null;
    if (hs.phase === 'meet_noah' || hs.phase === 'check_ark_progress' || hs.phase === 'report_noah' || hs.phase === 'animals_boarding' || hs.phase === 'family_ready') {
      return { x: noahNpcObj.x, z: noahNpcObj.z, label: hs.phase === 'animals_boarding' ? '동물 챙기는 노아' : '노아 어르신' };
    }
    if (hs.phase === 'build_ark') {
      if (isArkMaterialsReady()) {
        const done = getTotalDelivered();
        const arkBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);
        const px = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.x : ARK_CENTER.x;
        const py = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.y : arkBaseY;
        const pz = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.z : (ARK_CENTER.z + 10);
        if (done < 2) {
          return { x: ARK_CENTER.x - 5.5, z: ARK_CENTER.z + 6.4, label: '🔨 1단계: 방주 아래쪽 망치질' };
        }
        if (done < 4) {
          const ladState = (typeof window !== 'undefined') ? window.__ep4LadderState : null;
          const onHighEnough = Boolean((ladState && ladState.ladder && ladState.ladder._arkScaffold && py >= arkBaseY + 1.55) || py >= arkBaseY + 2.45);
          if (!onHighEnough) {
            const leftD = Math.hypot(px - (ARK_CENTER.x - 6.7), pz - (ARK_CENTER.z + 7.36));
            const rightD = Math.hypot(px - (ARK_CENTER.x + 6.7), pz - (ARK_CENTER.z + 7.36));
            return {
              x: ARK_CENTER.x + (leftD <= rightD ? -6.7 : 6.7),
              z: ARK_CENTER.z + 7.36,
              label: '🪜 2단계: 사다리 올라가기'
            };
          }
          return { x: px < ARK_CENTER.x ? (ARK_CENTER.x - 6.7) : (ARK_CENTER.x + 6.7), z: ARK_CENTER.z + 5.2, label: '🔨 2단계: 비계 위 방주 망치질' };
        }
        if (py < arkBaseY + 5.85) {
          if (py >= arkBaseY + 2.45) {
            const leftConnD = Math.hypot(px - (ARK_CENTER.x - 9.04), pz - (ARK_CENTER.z + 6.12));
            const rightConnD = Math.hypot(px - (ARK_CENTER.x + 9.04), pz - (ARK_CENTER.z + 6.12));
            return {
              x: ARK_CENTER.x + (leftConnD <= rightConnD ? -9.04 : 9.04),
              z: ARK_CENTER.z + 6.12,
              label: '🪜 마지막 단계: 방주 맨 위로 올라가기'
            };
          }
          const leftTopD = Math.hypot(px - (ARK_CENTER.x - 10.8), pz - (ARK_CENTER.z + 7.36));
          const rightTopD = Math.hypot(px - (ARK_CENTER.x + 10.8), pz - (ARK_CENTER.z + 7.36));
          return {
            x: ARK_CENTER.x + (leftTopD <= rightTopD ? -10.8 : 10.8),
            z: ARK_CENTER.z + 7.36,
            label: '🪜 마지막 단계: 방주 맨 위로 올라가기'
          };
        }
        return { x: ARK_CENTER.x, z: ARK_CENTER.z + 1.25, label: '🏔️ 마지막 단계: 방주 맨 위 지붕 완성!' };
      }
      const needWood = Math.max(0, 3 - (hs.deliveredTimbers + hs.bagWood));
      const needTools = Math.max(0, 3 - (hs.deliveredTools + hs.bagTools));
      let best = null, minD = 9999;
      if (needTools > 0) {
        pickupObjects.forEach(p => {
          if (p.collected) return;
          const d = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
          if (d < minD) { minD = d; best = { x: p.x, z: p.z, label: p.name }; }
        });
      }
      if (needWood > 0) {
        hiddenWoodNodes.forEach(nd => {
          if (nd.depleted) return;
          const d = Math.hypot(playerPos.x - nd.x, playerPos.z - nd.z);
          if (d < minD) { minD = d; best = { x: nd.x, z: nd.z, label: '🪵 고페르나무 (도끼질)' }; }
        });
      }
      if (best) return best;
    }
    if (hs.phase === 'warn_village') {
      return {
        x: noahNpcObj ? noahNpcObj.x : 0,
        z: noahNpcObj ? noahNpcObj.z : 12,
        label: `노아 어르신 따라가기 (${hs.talkedVillagerIds.size}/6)`
      };
    }
    if (hs.phase === 'final_prep') {
      let best = null, minD = 9999;
      cleanupSpots.forEach(c => {
        if (hs.cleanedSpotIds.has(c.id)) return;
        const d = Math.hypot(playerPos.x - c.x, playerPos.z - c.z);
        if (d < minD) { minD = d; best = c; }
      });
      if (best) return { x: best.x, z: best.z, label: best.name };
    }
    return null;
  }

  // 상단 미니 내비게이터 클릭 시 목표에 빛기둥 강조 연결
  window.locateNoahHiddenTarget = function () {
    const t = getActiveGuideTarget();
    if (!t) return;
    beaconPulseTimer = 4.5;
    if (hiddenBeaconGrp) {
      hiddenBeaconGrp.position.set(t.x, getNoahHiddenGroundHeight(t.x, t.z), t.z);
      hiddenBeaconGrp.visible = true;
    }
    if (typeof playSfx === 'function') playSfx('switch');
    if (typeof showToast === 'function') showToast(`🧭 ${t.label} 위치에 황금 빛기둥을 비추었어요!`);
  };

  // -----------------------------------------------------------------------
  // 8. 월드 빌드
  // -----------------------------------------------------------------------
  function buildNoahHiddenWorld() {
    clearWorld();
    resetHiddenState();
    window.noahHiddenCutsceneActive = false;

    currentStage = 1;
    currentMapBounds = WORLD_LIMIT;
    currentMapRectBounds = null;
    if (typeof window !== 'undefined') {
      window.miracleClimbableLadders = [];
      window.__ep4LadderState = null;
      window.__ep4LadderCooldown = 0;
      window.__ep4SwingToolKind = 'axe';
    }
    pickupObjects = [];
    hiddenWoodNodes = [];
    villagerNpcs = [];
    cleanupSpots = [];
    familyMembers = [];
    wanderingSheep = [];
    boardingAnimalPairs = [];
    boardingDoves = [];
    noahCareSpeechEl = null;
    noahFollowRingMesh = null;
    noahFollowRingMat = null;
    arkScaffoldGroup = null;
    arkScaffoldMidGroup = null;
    arkScaffoldTopGroup = null;
    arkAllScaffoldLadders = [];
    arkPhysicsRefs = null;
    arkUnlockedTierMask = { mid: false, top: false };
    arkDeckRailingClosureGroup = null;
    arkDeckPreStage3Gate = null;
    arkLadderLabels = [];
    arkWindowGlowMeshes = [];
    arkTorchFlameMeshes = [];
    arkDoorLPivot = null;
    arkDoorRPivot = null;
    arkDoorClosedCollider = null;
    signpostLabels = [];
    hiddenBeaconGrp = null;
    hiddenFloodWaterMesh = null;
    hiddenStreamWaterMesh = null;
    streamRipples = [];
    streamBoats = [];
    clearNoahWaterSplashEffects();
    refreshPlayerCarryProp(null);
    hiddenBursts = [];
    forgeEmberMeshes = [];
    arkLanternLights = [];
    arkLanternGlowMeshes = [];
    beaconPulseTimer = 0;
    if (typeof arkExplorePromptRef !== 'undefined' && arkExplorePromptRef) {
      arkExplorePromptRef._requireLeaveZone = false;
    }

    // 1) 장면 초기 조명 & 안개 (섀도우맵 크기 변경 시 반드시 기존 렌더 타겟 dispose로 허공 그림자 원천 차단)
    if (!scene.fog) scene.fog = new THREE.Fog(0x9ac5de, 36, 176);
    scene.background = new THREE.Color(0x5da9d9);
    if (window.coreDirLight) {
      const dl = window.coreDirLight;
      const perfProf = (window.GamePerfManager && typeof window.GamePerfManager.getActiveProfile === 'function')
        ? window.GamePerfManager.getActiveProfile()
        : null;
      const targetRes = perfProf ? perfProf.shadowRes : 1024;
      dl.castShadow = true;
      if (
        dl.shadow.mapSize.width !== targetRes ||
        dl.shadow.mapSize.height !== targetRes ||
        (dl.shadow.map && (dl.shadow.map.width !== targetRes || dl.shadow.map.height !== targetRes))
      ) {
        if (dl.shadow.map && typeof dl.shadow.map.dispose === 'function') {
          try { dl.shadow.map.dispose(); } catch (e) {}
        }
        dl.shadow.map = null;
        dl.shadow.mapSize.width = targetRes;
        dl.shadow.mapSize.height = targetRes;
      }
      if (window.coreDirLightDefaultTarget) {
        window.coreDirLightDefaultTarget.position.set(0, 0, 0);
        window.coreDirLightDefaultTarget.updateMatrixWorld();
        dl.target = window.coreDirLightDefaultTarget;
      }
      const d = 68;
      dl.shadow.camera.left = -d;
      dl.shadow.camera.right = d;
      dl.shadow.camera.top = d;
      dl.shadow.camera.bottom = -d;
      dl.shadow.camera.near = 2.0;
      dl.shadow.camera.far = 260.0;
      dl.shadow.bias = -0.00035;
      if (dl.shadow.normalBias !== undefined) dl.shadow.normalBias = 0.025;
      if (window.GamePerfManager && typeof window.GamePerfManager.syncShadowBias === 'function') {
        window.GamePerfManager.syncShadowBias(dl);
      }
      dl.shadow.camera.updateProjectionMatrix();
      if (typeof renderer !== 'undefined' && renderer && renderer.shadowMap) {
        renderer.shadowMap.needsUpdate = true;
      }
      if (window.GamePerfManager) window.GamePerfManager._forceShadowUpdate = true;
    }
    snapNoahHiddenAtmosphere(0);

    // 2) 소프트 로우 폴리 분지 지형 (280x280 · 116x116 정밀 분할로 외곽 능선·수원지·동물 구릉으로 맵 끝단 완전 은폐)
    const terrain = (typeof createCrispLowPolyFacetedTerrain === 'function')
      ? createCrispLowPolyFacetedTerrain(
        280, 280, 116, 116,
        getNoahHiddenGroundHeight,
        (mx, my, mz, slopeFlat, hash2, outCol) => {
          const dist = Math.hypot(mx, mz);
          const roadDist = Math.abs(mx - getRoadCenterX(mz));
          const streamDist = Math.abs(mz - getStreamCenterZ(mx));
          const inStreamBed = (mx >= -122 && mx < 102 && streamDist < 4.05);
          const onStreamBank = (mx >= -122 && mx < 102 && streamDist >= 4.05 && streamDist < 6.2);
          const trailDist = Math.abs(mz - getAnimalTrailZ(mx));
          const onAnimalTrail = (mx >= 3 && mx <= 96 && trailDist < 2.95 && !inStreamBed);
          const onAnimalTrailEdge = (mx >= 3 && mx <= 96 && trailDist >= 2.95 && trailDist < 4.8 && !inStreamBed);
          const isRoad = (mz >= -27 && mz <= 48 && roadDist < 3.6 && !inStreamBed);
          const isArkYard = (Math.abs(mx) < 22 && mz >= -52 && mz <= -20);
          const isVillageCenter = (Math.abs(mx) < 18 && mz >= 24 && mz <= 42 && !inStreamBed);
          const onRimHill = (Math.abs(mx) > 50 && my > 1.35);

          if (dist > 74 && slopeFlat < 0.80) {
            outCol.set('#84745c');
          } else if (inStreamBed) {
            outCol.set((hash2(mx, mz) > 0.5) ? '#8b7654' : '#776447');
          } else if (isRoad || onAnimalTrail) {
            outCol.set((hash2(mx, mz) > 0.5) ? '#d2aa6d' : '#c99f62');
          } else if (onStreamBank) {
            outCol.set((hash2(mx, mz) > 0.5) ? '#578a30' : '#689b38');
          } else if (isArkYard) {
            outCol.set('#c49a5d');
          } else if (isVillageCenter) {
            outCol.set('#c9a66b');
          } else if (onRimHill) {
            const hTone = hash2(Math.floor(mx * 0.25), Math.floor(mz * 0.25));
            if (slopeFlat < 0.84) {
              outCol.set(hTone > 0.5 ? '#9b8c6c' : '#85775c');
            } else {
              outCol.set(hTone > 0.6 ? '#7fa650' : (hTone > 0.28 ? '#6da344' : '#529336'));
            }
          } else if (onAnimalTrailEdge) {
            outCol.set((hash2(mx, mz) > 0.5) ? '#7f9f44' : '#6f933c');
          } else if (my > 4.2) {
            outCol.set(slopeFlat < 0.82 ? '#78716c' : '#65853b');
          } else {
            outCol.set((hash2(mx, mz) > 0.5) ? '#73a341' : '#649338');
          }
        },
        0.42
      )
      : new THREE.Mesh(
        new THREE.PlaneGeometry(200, 200),
        makeMatteMat('#73a341')
      );
    worldGroup.add(terrain);

    // 2-5) 맵을 가로지르는 개울 · 서쪽 수원지 여울 · 다리 3개 · 강변 갈대 · 정박 갈대 배
    buildNoahHiddenStreamAndBridges();

    // 2-6) 서쪽 수원지 구릉 & 동쪽 동물 길가 소품(부드러운 로우폴리 바위·길가 돌 장식)
    const rimDecorGrp = new THREE.Group();
    [
      // 동쪽 동물 길 양옆 이정표 바위·꽃풀 자리
      [18, getAnimalTrailZ(18) - 3.6, 0.72], [28, getAnimalTrailZ(28) + 3.8, 0.65],
      [40, getAnimalTrailZ(40) - 3.9, 0.82], [52, getAnimalTrailZ(52) + 4.0, 0.90],
      [62, getAnimalTrailZ(62) - 4.4, 1.15], [70, getAnimalTrailZ(70) + 4.3, 1.05],
      // 서쪽 수원지 구릉 능선 바위
      [-58, 8, 1.25], [-66, 33, 1.35], [-74, 11, 1.55], [-76, 32, 1.45]
    ].forEach(([rx, rz, rad], idx) => {
      const ry = getNoahHiddenGroundHeight(rx, rz);
      const st = makeLocalSolidPart(
        new THREE.DodecahedronGeometry(rad, 0),
        (idx % 2 === 0) ? '#8e8578' : '#78716c',
        rx, ry + rad * 0.35, rz
      );
      st.scale.set(1.25, 0.68, 1.08);
      st.rotation.y = idx * 0.9;
      rimDecorGrp.add(st);
    });
    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(rimDecorGrp, { registerWall: false, castShadow: true });
    }
    rimDecorGrp.traverse(ch => { ch.userData._noWallFade = true; });
    worldGroup.add(rimDecorGrp);

    // 3) 하늘 구름 · 새 · 빗방울 · 비콘
    buildNoahHiddenSkyAndRain();

    // 4) 북쪽 언덕: 동적 방주 + 목공 테이블 + 화덕 + 분산 도구 3종 + 정리 지점 3종
    buildDynamicLowPolyArk(ARK_CENTER.x, ARK_CENTER.z);

    // 소프트 로우 폴리곤 목수 작업대 (고페르나무 다리·하부 선반·4열 널빤지 상판·목조 바이스·설계 두루마리·손톱/망치/끌)
    function createNoahCarpenterWorkbenchMesh() {
      const wg = new THREE.Group();
      const woodDark = '#6b3610';
      const woodMid = '#8d562c';
      const woodMain = '#a8642c';
      const woodLite = '#c88648';
      const plankGaps = '#4a240b';
      const ironCol = '#94a3b8';
      const paperCol = '#fef3c7';

      // 4개 테이퍼드 원목 다리 & 발받침
      [-0.98, 0.98].forEach(lx => {
        [-0.46, 0.46].forEach(lz => {
          wg.add(makeClayPart(new THREE.BoxGeometry(0.18, 0.10, 0.18), '#52280b', lx, 0.05, lz));
          wg.add(makeClayPart(new THREE.BoxGeometry(0.14, 0.78, 0.14), woodDark, lx, 0.43, lz));
        });
        // 측면 연결 보강 가로대
        wg.add(makeClayPart(new THREE.BoxGeometry(0.10, 0.09, 0.92), woodMid, lx, 0.24, 0));
      });
      // 전·후 하단 가로대 + 하부 선반 널빤지 3장
      [-0.46, 0.46].forEach(lz => {
        wg.add(makeClayPart(new THREE.BoxGeometry(1.96, 0.09, 0.10), woodDark, 0, 0.24, lz));
      });
      [-0.24, 0, 0.24].forEach((sz, idx) => {
        wg.add(makeClayPart(new THREE.BoxGeometry(1.88, 0.05, 0.20), idx % 2 === 0 ? woodMid : woodMain, 0, 0.29, sz));
      });
      // 하부 선반 위 예비 고페르나무 각재 + 작은 역청 항아리
      wg.add(makeClayPart(new THREE.BoxGeometry(1.15, 0.10, 0.12), woodLite, -0.25, 0.365, -0.10));
      wg.add(makeClayPart(new THREE.BoxGeometry(1.05, 0.10, 0.12), woodMain, -0.18, 0.365, 0.08));
      addCylinder(wg, 0.12, 0.15, 0.26, 7, '#7c3f1d', 0.62, 0.44, 0.05, 0, 0, 0, { nonCached: true });
      addCylinder(wg, 0.10, 0.10, 0.04, 7, '#29170e', 0.62, 0.56, 0.05, 0, 0, 0, { nonCached: true, castShadow: false });

      // 상판 아래 테두리 에이프런 프레임
      [-0.54, 0.54].forEach(az => {
        wg.add(makeClayPart(new THREE.BoxGeometry(2.26, 0.13, 0.08), woodDark, 0, 0.77, az));
      });
      [-1.08, 1.08].forEach(ax => {
        wg.add(makeClayPart(new THREE.BoxGeometry(0.08, 0.13, 1.12), woodDark, ax, 0.77, 0));
      });

      // 4열 원목 널빤지 상판 (홈 틈새 표현)
      wg.add(makeClayPart(new THREE.BoxGeometry(2.34, 0.03, 1.24), plankGaps, 0, 0.84, 0, { castShadow: false }));
      [-0.45, -0.15, 0.15, 0.45].forEach((pz, pIdx) => {
        const pCol = (pIdx === 0 || pIdx === 2) ? woodMain : (pIdx === 1 ? woodLite : woodMid);
        wg.add(makeClayPart(new THREE.BoxGeometry(2.38, 0.08, 0.27), pCol, 0, 0.885, pz));
      });

      // 앞쪽 좌측 목수 바이스 (조임 집게 블록 + 가로 손잡이 막대)
      wg.add(makeClayPart(new THREE.BoxGeometry(0.42, 0.14, 0.11), woodDark, -0.74, 0.81, 0.64));
      addCylinder(wg, 0.036, 0.036, 0.22, 6, woodLite, -0.74, 0.81, 0.73, Math.PI * 0.5, 0, 0, { nonCached: true, castShadow: false });
      addCylinder(wg, 0.022, 0.022, 0.30, 5, woodDark, -0.74, 0.81, 0.80, 0, 0, 0.38, { nonCached: true, castShadow: false });

      // 상판 위 디테일 ①: 오른쪽 반쯤 켠 각재 + 나무 조각 & 손톱
      const workBeam = makeClayPart(new THREE.BoxGeometry(0.92, 0.12, 0.16), woodLite, 0.52, 0.985, 0.06);
      workBeam.rotation.y = -0.14;
      wg.add(workBeam);
      const saw = new THREE.Group();
      saw.position.set(0.62, 1.07, 0.18);
      saw.rotation.set(0.12, 0.42, 0.62);
      saw.add(makeClayPart(new THREE.BoxGeometry(0.025, 0.48, 0.15), ironCol, 0, 0, 0));
      saw.add(makeClayPart(new THREE.BoxGeometry(0.055, 0.16, 0.13), woodDark, 0, 0.28, 0));
      wg.add(saw);
      [[0.18, 0.26, 0.2], [0.36, -0.22, -0.5], [0.85, -0.26, 0.7], [-0.04, 0.34, 0.1]].forEach(([cx, cz, cr], idx) => {
        const ch = makeClayPart(new THREE.BoxGeometry(0.13, 0.025, 0.06), idx % 2 === 0 ? '#e4c08a' : woodLite, cx, 0.938, cz, { castShadow: false });
        ch.rotation.y = cr;
        wg.add(ch);
      });

      // 상판 위 디테일 ②: 좌측 앞 나무 망치 & 청동 끌 + 뒤쪽 방주 설계 두루마리
      const mallet = new THREE.Group();
      mallet.position.set(-0.26, 0.955, 0.24);
      mallet.rotation.y = 0.48;
      mallet.add(makeClayPart(new THREE.BoxGeometry(0.36, 0.04, 0.04), woodLite, 0, 0, 0));
      mallet.add(makeClayPart(new THREE.BoxGeometry(0.11, 0.09, 0.16), woodDark, 0.16, 0.02, 0));
      wg.add(mallet);

      const chisel = makeClayPart(new THREE.CylinderGeometry(0.022, 0.018, 0.28, 6), ironCol, -0.02, 0.945, 0.10, { castShadow: false });
      chisel.rotation.set(Math.PI * 0.5, 0, -0.62);
      wg.add(chisel);

      const scrollSheet = makeClayPart(new THREE.BoxGeometry(0.56, 0.015, 0.40), paperCol, -0.68, 0.935, -0.18, { castShadow: false });
      scrollSheet.rotation.y = 0.08;
      wg.add(scrollSheet);
      [-0.95, -0.41].forEach(rx => {
        const rod = addCylinder(wg, 0.032, 0.032, 0.46, 6, woodDark, rx, 0.95, -0.18, Math.PI * 0.5, 0.08, 0, { nonCached: true, castShadow: false });
        void rod;
      });
      wg.add(makeClayPart(new THREE.DodecahedronGeometry(0.055, 0), '#78716c', -0.52, 0.96, -0.28, { castShadow: false }));
      return wg;
    }

    // 목공 테이블 (소프트 로우 폴리곤 작업대)
    const wbY = getNoahHiddenGroundHeight(ARK_WORKBENCH.x, ARK_WORKBENCH.z);
    const wbGrp = new THREE.Group();
    const wbTable = createNoahCarpenterWorkbenchMesh();
    const wbRing = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.85, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    wbRing.rotation.x = -Math.PI * 0.5;
    wbRing.position.y = 0.06;
    wbRing.castShadow = false;
    wbRing.receiveShadow = false;
    wbRing.visible = false;
    wbGrp.add(wbTable, wbRing);
    wbGrp.position.set(ARK_WORKBENCH.x, wbY, ARK_WORKBENCH.z);
    worldGroup.add(wbGrp);
    registerWorldCollider(ARK_WORKBENCH.x - 1.2, ARK_WORKBENCH.x + 1.2, ARK_WORKBENCH.z - 0.65, ARK_WORKBENCH.z + 0.65);
    workbenchObj = {
      x: ARK_WORKBENCH.x,
      y: wbY,
      z: ARK_WORKBENCH.z,
      pos: new THREE.Vector3(ARK_WORKBENCH.x, wbY + 1.15, ARK_WORKBENCH.z),
      labelYOffset: 0.45,
      ring: wbRing,
      label: createWorldLabelEl('🪜 방주 외벽 · 사다리에서 망치질!', 'bg-amber-400 text-slate-950 border border-amber-700')
    };

    // 역청 가열 진흙 화덕 (중서부 계곡 역청 항아리 주변 배치)
    const kilnY = getNoahHiddenGroundHeight(-21.4, -5.2);
    const pitchKiln = new THREE.Group();
    addCylinder(pitchKiln, 0.95, 1.25, 0.92, 9, '#78716c', 0, 0.46, 0);
    addCylinder(pitchKiln, 0.85, 0.85, 0.14, 9, '#1c1917', 0, 0.92, 0, 0, 0, 0, { castShadow: false });
    pitchKiln.position.set(-21.4, kilnY, -5.2);
    worldGroup.add(pitchKiln);
    registerWorldCollider(-22.6, -20.2, -6.4, -4.0);

    // 5) 노아 NPC (에피소드 1 노아 디자인의 소프트 로우 폴리 재해석 + 동행 가이드 링)
    const ny = getNoahHiddenGroundHeight(NOAH_YARD_POS.x, NOAH_YARD_POS.z);
    const noahMesh = createNoahHiddenElderMesh();
    noahMesh.position.set(NOAH_YARD_POS.x, ny, NOAH_YARD_POS.z);
    noahMesh.rotation.y = 0.35;
    worldGroup.add(noahMesh);
    noahNpcObj = {
      id: 'noah',
      x: NOAH_YARD_POS.x,
      y: ny,
      z: NOAH_YARD_POS.z,
      mesh: noahMesh,
      labelYOffset: computeEntityLabelYOffset(noahMesh, 0.44, 2.86),
      label: createWorldLabelEl('🧔🏻 노아 어르신', 'bg-amber-800/95 text-amber-100 border border-amber-300')
    };
    noahCareSpeechEl = createWorldLabelEl('', 'bg-amber-100/95 text-amber-950 border-2 border-amber-500 shadow-lg font-jua');
    noahFollowRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.50,
      depthWrite: false
    });
    noahFollowRingMesh = new THREE.Mesh(new THREE.RingGeometry(4.45, 4.80, 48), noahFollowRingMat);
    noahFollowRingMesh.rotation.x = -Math.PI * 0.5;
    noahFollowRingMesh.position.set(NOAH_YARD_POS.x, ny + 0.09, NOAH_YARD_POS.z);
    noahFollowRingMesh.visible = false;
    noahFollowRingMesh.castShadow = false;
    noahFollowRingMesh.receiveShadow = false;
    noahFollowRingMesh.userData._noWallFade = true;
    worldGroup.add(noahFollowRingMesh);

    function createFamilyBuildToolMesh(role) {
      const grp = new THREE.Group();
      const woodH = '#7c441c';
      const headW = '#523018';
      const blade = '#94a3b8';
      if (role === 'hammer') {
        const handle = addCylinder(grp, 0.028, 0.032, 0.44, 6, woodH, 0, 0, 0.16, Math.PI * 0.5, 0, 0, { nonCached: true, castShadow: false });
        handle.userData._noWallFade = true;
        const head = makeClayPart(new THREE.BoxGeometry(0.11, 0.13, 0.24), headW, 0, 0.02, 0.36, { nonCached: true, castShadow: false });
        head.userData._noWallFade = true;
        grp.add(head);
      } else if (role === 'saw') {
        const handle = makeClayPart(new THREE.BoxGeometry(0.05, 0.12, 0.14), woodH, 0, 0.01, 0.05, { nonCached: true, castShadow: false });
        const sawBlade = makeClayPart(new THREE.BoxGeometry(0.02, 0.11, 0.46), blade, 0, -0.01, 0.33, { nonCached: true, castShadow: false });
        handle.userData._noWallFade = true;
        sawBlade.userData._noWallFade = true;
        grp.add(handle, sawBlade);
      } else if (role === 'brush') {
        const stick = addCylinder(grp, 0.026, 0.028, 0.56, 6, woodH, 0, 0, 0.22, Math.PI * 0.5, 0, 0, { nonCached: true, castShadow: false });
        const bristle = makeClayPart(new THREE.BoxGeometry(0.14, 0.06, 0.13), '#1c1917', 0, 0, 0.52, { nonCached: true, castShadow: false });
        stick.userData._noWallFade = true;
        bristle.userData._noWallFade = true;
        grp.add(stick, bristle);
      } else if (role === 'carry') {
        const p1 = makeClayPart(new THREE.BoxGeometry(0.92, 0.09, 0.24), '#a8642c', 0, 0, 0, { nonCached: true, castShadow: false });
        const p2 = makeClayPart(new THREE.BoxGeometry(0.84, 0.09, 0.22), '#c88648', 0.03, 0.095, 0.01, { nonCached: true, castShadow: false });
        const strapL = makeClayPart(new THREE.BoxGeometry(0.06, 0.20, 0.26), '#451a03', -0.26, 0.045, 0, { nonCached: true, castShadow: false });
        const strapR = makeClayPart(new THREE.BoxGeometry(0.06, 0.20, 0.26), '#451a03', 0.26, 0.045, 0, { nonCached: true, castShadow: false });
        p1.userData._noWallFade = true;
        p2.userData._noWallFade = true;
        strapL.userData._noWallFade = true;
        strapR.userData._noWallFade = true;
        grp.add(p1, p2, strapL, strapR);
      }
      grp.userData._noWallFade = true;
      grp.visible = false;
      return grp;
    }

    // 노아의 가족 7명 (아내 + 셈·함·야벳 + 세 며느리) — 고대 노아 시대 장인 가족 전용 소프트 로우폴리 신규 모델
    const familySpecs = [
      { id: 'wife', name: '노아의 아내', role: 'brush', workPos: [-5.5, -24.5], buildPos: [-14.8, -35.2], buildLookAt: [-13.6, -35.2], readyPos: [-5.4, -26.4] },
      { id: 'shem', name: '큰아들 셈', role: 'hammer', workPos: [-9.4, -28.2], buildPos: [-3.7, -31.9], buildLookAt: [-3.7, -33.2], readyPos: [-6.6, -25.0] },
      { id: 'ham', name: '둘째 아들 함', role: 'hammer', workPos: [9.4, -28.2], buildPos: [3.7, -31.9], buildLookAt: [3.7, -33.2], readyPos: [5.6, -29.2] },
      { id: 'japheth', name: '막내아들 야벳', role: 'saw', workPos: [15.8, -31.8], buildPos: [14.8, -35.2], buildLookAt: [13.6, -35.2], readyPos: [7.2, -28.8] },
      { id: 'dil_1', name: '첫째 며느리', role: 'hammer', workPos: [-5.8, -22.2], buildPos: [-13.8, -26.7], buildLookAt: [ARK_WORKBENCH.x, ARK_WORKBENCH.z], readyPos: [-7.4, -23.4] },
      { id: 'dil_2', name: '둘째 며느리', role: 'carry', workPos: [5.8, -22.2], carryA: [5.4, -26.0], carryB: [10.8, -27.8], readyPos: [8.6, -28.2] },
      { id: 'dil_3', name: '셋째 며느리', role: 'carry', workPos: [-11.5, -23.5], carryA: [-11.0, -24.6], carryB: [-6.0, -27.6], readyPos: [-5.8, -22.4] }
    ];
    familySpecs.forEach((fm, idx) => {
      const fy = getNoahHiddenGroundHeight(fm.workPos[0], fm.workPos[1]);
      const mesh = createNoahFamilyMemberMesh(fm.id, idx + 1);
      mesh.position.set(fm.workPos[0], fy, fm.workPos[1]);
      mesh.rotation.set(0, Math.atan2(ARK_CENTER.x - fm.workPos[0], ARK_CENTER.z - fm.workPos[1]), 0);
      const toolMesh = createFamilyBuildToolMesh(fm.role);
      if (fm.role === 'carry') {
        const chestAttach = (mesh.userData && mesh.userData.torsoPivot) ? mesh.userData.torsoPivot : mesh;
        toolMesh.position.set(0, chestAttach === mesh ? 1.06 : 0.14, 0.34);
        chestAttach.add(toolMesh);
      } else {
        const handAttach = (mesh.userData && (mesh.userData.rGrip || mesh.userData.rWrist || mesh.userData.rArm)) || mesh;
        if (handAttach === mesh) toolMesh.position.set(0.28, 1.05, 0.25);
        handAttach.add(toolMesh);
      }
      worldGroup.add(mesh);
      familyMembers.push({
        id: fm.id,
        name: fm.name,
        role: fm.role,
        mesh,
        toolMesh,
        workPos: fm.workPos,
        buildPos: fm.buildPos || fm.workPos,
        buildLookAt: fm.buildLookAt || [ARK_CENTER.x, ARK_CENTER.z],
        carryA: fm.carryA || fm.workPos,
        carryB: fm.carryB || fm.workPos,
        carryDir: 1,
        carryPause: 0,
        fxTimer: 0.4 + idx * 0.25,
        readyPos: fm.readyPos,
        x: fm.workPos[0],
        z: fm.workPos[1],
        boardDelay: idx * 0.25
      });
    });

    // 6) 남쪽 고대 노아 시대 골짜기 마을 건축물 16채(첨부 3종 스타일) + 장막 2동 + 대장간 1동 + 우물 1기
    // - 스타일 1: 갈대 아치형 주택 5채 (개울 물가에서 여유 있게 띄워 배치, 최소 이격 >= 7.2m)
    const houseReed1 = addSoftLowPolyReedArchHouse(-23.5, 6.2, Math.PI * 0.5 + 0.12, { scale: 0.96 });
    const houseReed2 = addSoftLowPolyReedArchHouse(-36.5, 29.5, 1.15, { scale: 0.95 });
    const houseReed3 = addSoftLowPolyReedArchHouse(14.5, 12.0, -0.35, { scale: 0.94 });
    const houseReed4 = addSoftLowPolyReedArchHouse(18.0, 36.4, -1.42, { scale: 1.06 });
    const houseReed5 = addSoftLowPolyReedArchHouse(37.5, 9.2, -0.25, { scale: 0.96 });

    // - 스타일 2: 석축 기단 · 목조 프레임 · 흙벽 평지붕 주택 6채
    const houseStone1 = addSoftLowPolyStoneTimberHouse(-11.5, 29.8, 1.35, { scale: 0.94, lShape: true });
    const houseStone2 = addSoftLowPolyStoneTimberHouse(-22.5, 42.5, 0.55, { scale: 1.00, lShape: true });
    const houseStone3 = addSoftLowPolyStoneTimberHouse(-35.0, 43.0, 0.85, { scale: 0.94, lShape: false });
    const houseStone4 = addSoftLowPolyStoneTimberHouse(-6.8, 50.8, 3.05, { scale: 1.00, lShape: true });
    const houseStone5 = addSoftLowPolyStoneTimberHouse(34.0, 35.5, -1.45, { scale: 0.98, lShape: true });
    const houseStone6 = addSoftLowPolyStoneTimberHouse(32.5, 45.5, -2.05, { scale: 0.96, lShape: false });

    // - 스타일 3: 진흙 벽돌 중정 평지붕 주택 5채
    const houseMud1 = addSoftLowPolyMudbrickCourtyardHouse(-36.5, 5.2, 0.35, { scale: 0.94 });
    const houseMud2 = addSoftLowPolyMudbrickCourtyardHouse(-4.5, 40.2, 0.15, { scale: 0.92 });
    const houseMud3 = addSoftLowPolyMudbrickCourtyardHouse(-18.5, 55.5, 0.25, { scale: 0.98 });
    const houseMud4 = addSoftLowPolyMudbrickCourtyardHouse(18.5, 54.5, -2.70, { scale: 0.98 });
    const houseMud5 = addSoftLowPolyMudbrickCourtyardHouse(26.0, 9.2, -0.40, { scale: 0.94 });

    // - 기존 장막 2동 · 대장간 1동 · 고대 돌우물 1기 별도 보존
    addAntediluvianPastoralTent(-28.5, 32.5, 0.95);
    addAntediluvianPastoralTent(6.5, 48.0, 2.75, { clothMain: '#8f4f32', clothStripe: '#ede0c8' });
    addAntediluvianForgeHut(21.5, 44.5, -2.35);
    addAncientVillageWell(0.5, 31.5);
    void houseReed3; void houseReed5; void houseStone2; void houseStone3; void houseStone4; void houseStone5; void houseStone6; void houseMud1; void houseMud3; void houseMud5;

    // 방주 언덕 ↔ 마을 이정표 2개
    [
      { x: -4.2, z: -13.0, txt: '🏔️ 방주 언덕 ▲ / 🏘️ 골짜기 마을 ▼' },
      { x: 4.5, z: 12.0, txt: '⬆️ 노아의 방주 현장' }
    ].forEach(sp => {
      const sy = getNoahHiddenGroundHeight(sp.x, sp.z);
      const sg = new THREE.Group();
      addCylinder(sg, 0.08, 0.10, 1.85, 6, '#6b4226', 0, 0.92, 0);
      sg.add(makeClayPart(new THREE.BoxGeometry(1.35, 0.42, 0.12), '#9a6538', 0, 1.55, 0));
      sg.position.set(sp.x, sy, sp.z);
      worldGroup.add(sg);
      const sLabel = createWorldLabelEl(sp.txt, 'bg-amber-950/85 text-amber-100 border border-amber-400/50');
      if (sLabel) {
        signpostLabels.push({ x: sp.x, y: sy + 1.9, z: sp.z, pos: new THREE.Vector3(sp.x, sy + 1.9, sp.z), labelYOffset: 0.65, label: sLabel });
      }
      registerWorldCollider(sp.x - 0.35, sp.x + 0.35, sp.z - 0.35, sp.z + 0.35);
    });

    // 7) 골짜기 마을 주민 6명 (집·우물·천막·개울·야생화 및 비 대피 경로 전 구간 겹침 0 배치)
    const villagerSpecs = [
      {
        id: 'v_curious_boy',
        name: '호기심 많은 소년',
        preset: 'child',
        idx: 2,
        x: -9.2,
        z: 9.8,
        lookAt: [ARK_CENTER.x, ARK_CENTER.z],
        shelterHouse: houseReed1,
        preWaypoint: { x: -14.0, z: 11.6 },
        reaction: 'curious',
        icon: '👀',
        badgeLabel: '👀 방주를 궁금해하는 반응',
        badgeCls: 'bg-sky-200 text-sky-950',
        voiceKey: 'ep1h_v_curious',
        text: '와, 노아 할아버지! 저 언덕 위에 지으신 엄청 큰 나무 배가 방주예요? 바다도 없는 곳에 어떻게 저렇게 크게 지으셨는지 정말 궁금해요!'
      },
      {
        id: 'v_farmer',
        name: '밭일하는 농부',
        preset: 'shepherd',
        idx: 1,
        x: -19.5,
        z: 27.0,
        lookAt: [-12, 27],
        shelterHouse: houseReed2,
        preWaypoint: { x: -27.5, z: 26.0 },
        reaction: 'doubt',
        icon: '🤨',
        badgeLabel: '🤨 믿기 어려워하는 반응',
        badgeCls: 'bg-amber-200 text-amber-950',
        voiceKey: 'ep1h_v_farmer',
        text: '노아 어르신, 하늘 좀 보십시오! 구름 한 점 없이 이렇게 맑은데 온 땅이 물에 잠긴다니요? 어르신 말씀이라도 도무지 믿기 어렵습니다...'
      },
      {
        id: 'v_well_woman',
        name: '우물가 아주머니',
        preset: 'woman',
        idx: 0,
        x: 3.5,
        z: 30.5,
        lookAt: [0.5, 31.5],
        shelterHouse: houseStone1,
        preWaypoint: { x: 2.2, z: 35.8 },
        reaction: 'doubt',
        icon: '🤨',
        badgeLabel: '🤨 믿기 어려워하는 반응',
        badgeCls: 'bg-amber-200 text-amber-950',
        voiceKey: 'ep1h_v_well',
        text: '노아 어르신께서 거짓말하실 분은 아니지만... 어르신, 큰 홍수가 온다니 너무 놀라서 쉽게 믿어지지가 않아요.'
      },
      {
        id: 'v_mocker_loud',
        name: '시장의 큰소리꾼',
        preset: 'villager',
        idx: 4,
        x: 9.8,
        z: 32.6,
        lookAt: [0, 31],
        shelterHouse: houseReed4,
        preWaypoint: { x: 10.5, z: 36.2 },
        reaction: 'mock',
        icon: '😆',
        badgeLabel: '😆 노아를 비웃는 반응',
        badgeCls: 'bg-rose-200 text-rose-950',
        voiceKey: 'ep1h_v_mock1',
        text: '하하하! 노아 어르신, 바다도 없는 언덕 위에서 배를 짓는다니 너무 겁을 먹으신 거 아닙니까? 저는 그럴 시간에 장사나 하렵니다!'
      },
      {
        id: 'v_mocker_smithy',
        name: '장터의 구경꾼',
        preset: 'villager',
        idx: 6,
        x: 13.2,
        z: 43.2,
        lookAt: [21.5, 44.5],
        shelterHouse: houseMud4,
        preWaypoint: { x: 14.5, z: 47.8 },
        reaction: 'mock',
        icon: '😆',
        badgeLabel: '😆 노아를 비웃는 반응',
        badgeCls: 'bg-rose-200 text-rose-950',
        voiceKey: 'ep1h_v_mock2',
        text: '하하, 노아 어르신! 이렇게 화창한 날에 홍수라니 정말 말도 안 됩니다! 어르신 말씀을 누가 믿겠습니까?'
      },
      {
        id: 'v_thoughtful_elder',
        name: '귀 기울이는 할아버지',
        preset: 'village_elder',
        idx: 8,
        x: -12.2,
        z: 41.2,
        lookAt: [0, 30],
        shelterHouse: houseMud2,
        preWaypoint: { x: -9.8, z: 45.2 },
        reaction: 'thoughtful',
        icon: '💭',
        badgeLabel: '💭 진지하게 생각하는 반응',
        badgeCls: 'bg-emerald-200 text-emerald-950',
        voiceKey: 'ep1h_v_elder',
        text: '허허, 노아 자네... 내가 살 날이 얼마 남지는 않았어. 다들 웃어넘기지만, 자네가 오랫동안 묵묵히 방주를 짓는 모습에는 분명한 뜻이 있을 게야. 자네가 전해 준 하나님의 말씀을 진지하게 생각해 보아야겠어. 직접 찾아와 전해 주어 고맙네.'
      }
    ];
    villagerSpecs.forEach((sp, i) => {
      const vy = getNoahHiddenGroundHeight(sp.x, sp.z);
      const mesh = (sp.preset === 'village_elder')
        ? createNoahHiddenVillageElderMesh(sp.idx)
        : ((typeof createLowPolyPersonMesh === 'function')
            ? createLowPolyPersonMesh(sp.preset, sp.idx)
            : new THREE.Group());
      mesh.position.set(sp.x, vy, sp.z);
      mesh.rotation.set(0, Math.atan2(sp.lookAt[0] - sp.x, sp.lookAt[1] - sp.z), 0);
      worldGroup.add(mesh);
      const door = sp.shelterHouse && sp.shelterHouse.userData && sp.shelterHouse.userData.shelterDoor;
      const shelterWaypoints = [];
      if (sp.preWaypoint) shelterWaypoints.push(sp.preWaypoint);
      if (door) {
        if (door.approach) shelterWaypoints.push(door.approach);
        if (door.mid) shelterWaypoints.push(door.mid);
        if (door.enter) shelterWaypoints.push(door.enter);
      }
      villagerNpcs.push(Object.assign({}, sp, {
        y: vy,
        mesh,
        phase: i * 1.1,
        shelterWaypoints,
        shelterState: 'idle', // idle -> running -> inside
        shelterWpIdx: 0,
        labelYOffset: computeEntityLabelYOffset(mesh, 0.40, sp.preset === 'child' ? 2.18 : 2.64),
        label: createWorldLabelEl(`💬 ${sp.name}`, 'bg-slate-900/85 text-amber-100 border border-amber-300/70')
      }));
    });

    // 8) 주변 자연물: 넓은 영역 벌목 가능 나무 23그루 + 외곽 장식 나무 7그루 + 야생화 + 양 떼
    const choppableTreeSpots = [
      // 서쪽 언덕 & 계곡 경사면 (9그루)
      [-22, -46, 'olive', 1.2], [-30, -40, 'cypress', 1.25], [-36, -30, 'olive', 1.15],
      [-26, -24, 'cypress', 1.15], [-38, -18, 'olive', 1.2], [-32, -10, 'cypress', 1.18],
      [-22, -12, 'olive', 1.1], [-26, -2, 'cypress', 1.2], [-43, 0, 'olive', 1.2],
      // 동쪽 언덕 & 계곡 경사면 (9그루 — 동물 길과 겹치지 않게 비켜 배치)
      [22, -46, 'cypress', 1.2], [30, -40, 'olive', 1.25], [36, -30, 'cypress', 1.15],
      [22, -28.5, 'olive', 1.15], [43, -24.5, 'cypress', 1.2], [32, -10, 'olive', 1.18],
      [21, -12, 'cypress', 1.1], [25, -2, 'olive', 1.2], [39, 1, 'cypress', 1.2],
      // 북쪽 능선 & 중앙 오솔길 양옆 (5그루)
      [-14, -53, 'olive', 1.25], [0, -55, 'cypress', 1.35], [14, -53, 'olive', 1.25],
      [-14, 4, 'olive', 1.12], [14, 3, 'cypress', 1.15]
    ];
    choppableTreeSpots.forEach(([tx, tz, kind, sc], idx) => {
      const colBefore = (typeof colliders !== 'undefined' && Array.isArray(colliders)) ? colliders.length : 0;
      let mesh = null;
      if (kind === 'cypress' && typeof window.addLowPolyCypressPineTree === 'function') {
        mesh = window.addLowPolyCypressPineTree(tx, tz, sc, true);
      } else if (typeof window.addLowPolyOliveTree === 'function') {
        mesh = window.addLowPolyOliveTree(tx, tz, sc, true);
      }
      const treeCol = (typeof colliders !== 'undefined' && Array.isArray(colliders) && colliders.length > colBefore)
        ? colliders[colBefore]
        : null;
      const savedBounds = treeCol ? { minX: treeCol.minX, maxX: treeCol.maxX, minZ: treeCol.minZ, maxZ: treeCol.maxZ } : null;
      if (mesh) {
        const ty = getNoahHiddenGroundHeight(tx, tz);
        hiddenWoodNodes.push({
          id: `wood_${idx}`,
          kind: 'wood',
          x: tx,
          y: ty,
          z: tz,
          hitRadius: Math.max(0.6, sc * 0.58),
          mesh,
          collider: treeCol,
          savedBounds,
          baseScaleX: mesh.scale ? mesh.scale.x : 1,
          baseScaleY: mesh.scale ? mesh.scale.y : 1,
          baseScaleZ: mesh.scale ? mesh.scale.z : 1,
          hp: 5,
          maxHp: 5,
          depleted: false,
          respawnTimer: 0,
          _shakeTimer: 0
        });
      }
    });

    // 마을 외곽 및 서·동 구릉 장식 나무 21그루 (개울·주택·동물 길 비충돌 + 원경 구릉 실루엣 완성)
    const decorTreeSpots = [
      [-47, 9, 'olive', 1.2], [47, 7, 'cypress', 1.25],
      [-58, 4, 'cypress', 1.25], [-64, 38, 'olive', 1.25], [-72, 6, 'olive', 1.3],
      [-82, 11, 'cypress', 1.35], [-86, 33, 'olive', 1.35], [-92, 16, 'olive', 1.4],
      [56, -26, 'olive', 1.25], [58, 2, 'cypress', 1.22], [70, -24, 'cypress', 1.28],
      [80, -24, 'olive', 1.35], [84, -4, 'cypress', 1.32], [92, -11, 'olive', 1.4],
      [78, 16, 'cypress', 1.30], [82, 34, 'olive', 1.30],
      [-44, 46, 'cypress', 1.2], [44, 46, 'olive', 1.2],
      [-28, 62, 'olive', 1.15], [2, 62, 'cypress', 1.2], [28, 61, 'olive', 1.15]
    ];
    decorTreeSpots.forEach(([tx, tz, kind, sc]) => {
      if (kind === 'cypress' && typeof window.addLowPolyCypressPineTree === 'function') {
        window.addLowPolyCypressPineTree(tx, tz, sc, true);
      } else if (typeof window.addLowPolyOliveTree === 'function') {
        window.addLowPolyOliveTree(tx, tz, sc, true);
      }
    });

    if (typeof addLowPolyWildflowerCluster === 'function') {
      [[-8, -6], [8, -4], [-14, 9], [12, 8], [-25, 36], [24, 33], [0, 44]].forEach(([fx, fz]) => {
        addLowPolyWildflowerCluster(fx, fz, 1.15);
      });
    }

    if (typeof createLowPolyAnimalMesh === 'function') {
      [[-39, 32], [-37, 35], [40, 29], [41, 32]].forEach(([sx, sz], idx) => {
        const sy = getNoahHiddenGroundHeight(sx, sz);
        const sheep = createLowPolyAnimalMesh('sheep', 0.95);
        sheep.position.set(sx, sy, sz);
        sheep.rotation.y = idx * 1.4;
        worldGroup.add(sheep);
        wanderingSheep.push({ mesh: sheep, baseX: sx, baseZ: sz, phase: idx * 1.7 });
      });
    }

    // 8-5) 건설 도구 3종 & 마지막 준비 정리 소품 3곳 랜덤 스폰 (전 오브젝트 콜라이더·NPC와 비충돌 검증)
    const isValidRandomItemSpot = (x, z, opts = {}) => {
      const minX = opts.minX !== undefined ? opts.minX : -46;
      const maxX = opts.maxX !== undefined ? opts.maxX : 46;
      const minZ = opts.minZ !== undefined ? opts.minZ : -52;
      const maxZ = opts.maxZ !== undefined ? opts.maxZ : 8;
      if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
      const streamPad = opts.streamPad !== undefined ? opts.streamPad : 6.2;
      if (Math.abs(z - getStreamCenterZ(x)) < streamPad) return false;

      const colPad = opts.colPad !== undefined ? opts.colPad : 1.35;
      if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          if (!c) continue;
          if (x > c.minX - colPad && x < c.maxX + colPad && z > c.minZ - colPad && z < c.maxZ + colPad) return false;
        }
      }
      const platPad = opts.platPad !== undefined ? opts.platPad : 1.25;
      if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
        for (let i = 0; i < platforms.length; i++) {
          const p = platforms[i];
          if (!p || p.topY < -100) continue;
          if (x > p.minX - platPad && x < p.maxX + platPad && z > p.minZ - platPad && z < p.maxZ + platPad) return false;
        }
      }
      const npcPad = opts.npcPad !== undefined ? opts.npcPad : 1.85;
      const avoidPts = opts.avoidPts || [];
      for (let i = 0; i < avoidPts.length; i++) {
        if (Math.hypot(x - avoidPts[i][0], z - avoidPts[i][1]) < npcPad) return false;
      }
      const minPair = opts.minPairDist || 5.0;
      const chosen = opts.chosen || [];
      for (let i = 0; i < chosen.length; i++) {
        if (Math.hypot(x - chosen[i][0], z - chosen[i][1]) < minPair) return false;
      }
      return true;
    };

    const pickRandomizedSpawnSpots = (candidatePool, count, opts = {}) => {
      const pool = candidatePool.map(p => [p[0], p[1]]);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      const chosen = [];
      const jitter = opts.jitter !== undefined ? opts.jitter : 0.85;
      for (let idx = 0; idx < pool.length && chosen.length < count; idx++) {
        const base = pool[idx];
        let picked = null;
        for (let t = 0; t < 20; t++) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * jitter;
          const cx = base[0] + Math.cos(ang) * r;
          const cz = base[1] + Math.sin(ang) * r;
          if (isValidRandomItemSpot(cx, cz, Object.assign({}, opts, { chosen }))) {
            picked = [cx, cz];
            break;
          }
        }
        if (!picked && isValidRandomItemSpot(base[0], base[1], Object.assign({}, opts, { chosen }))) {
          picked = [base[0], base[1]];
        }
        if (picked) chosen.push(picked);
      }
      for (let idx = 0; idx < pool.length && chosen.length < count; idx++) {
        const cand = pool[idx];
        const dup = chosen.some(c => Math.hypot(c[0] - cand[0], c[1] - cand[1]) < 2.0);
        if (!dup) chosen.push([cand[0], cand[1]]);
      }
      return chosen;
    };

    const staticAvoidPts = [[0, -10], [NOAH_YARD_POS.x, NOAH_YARD_POS.z], [NOAH_CARE_POS.x, NOAH_CARE_POS.z]];
    familyMembers.forEach(fm => {
      if (fm.workPos) staticAvoidPts.push(fm.workPos);
      if (fm.readyPos) staticAvoidPts.push(fm.readyPos);
    });
    villagerNpcs.forEach(v => {
      staticAvoidPts.push([v.x, v.z]);
    });

    const toolCandidatePool = [
      [-26.5, -19.5], [-32.0, -24.0], [-17.8, -4.2], [-31.0, -2.0], [-26.0, -34.0],
      [-17.0, -17.0], [15.5, -16.5], [-8.5, -4.5], [10.5, -6.0], [-6.0, -49.5],
      [29.5, -4.5], [27.0, -18.5], [35.0, -19.0], [25.0, -36.0], [10.0, -49.0]
    ];
    const pickedToolSpots = pickRandomizedSpawnSpots(toolCandidatePool, 3, {
      minX: -46, maxX: 46, minZ: -52, maxZ: 8,
      streamPad: 6.2, colPad: 1.45, platPad: 1.35, npcPad: 2.2,
      minPairDist: 14.0, jitter: 1.1, avoidPts: staticAvoidPts
    });
    const pickupDefs = [
      { id: 'tool_1', kind: 'tool', propKind: 'hammer', name: '목수 망치와 끌', icon: '🔨' },
      { id: 'tool_2', kind: 'tool', propKind: 'pitch', name: '역청(송진) 항아리', icon: '🏺' },
      { id: 'tool_3', kind: 'tool', propKind: 'rope', name: '밧줄 묶음과 톱', icon: '🪢' }
    ];
    pickupDefs.forEach((def, idx) => {
      const spot = pickedToolSpots[idx] || toolCandidatePool[idx];
      const sx = spot[0], sz = spot[1];
      const py = getNoahHiddenGroundHeight(sx, sz);
      const grp = new THREE.Group();
      const prop = createNoahCarryPropMesh(def.propKind);
      prop.scale.setScalar(1.35);
      prop.position.y = 0.28;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.15, 16),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.06;
      ring.castShadow = false;
      ring.receiveShadow = false;
      grp.add(prop, ring);
      grp.position.set(sx, py, sz);
      worldGroup.add(grp);
      pickupObjects.push(Object.assign({}, def, {
        x: sx,
        y: py,
        z: sz,
        mesh: grp,
        propMesh: prop,
        ring,
        collected: false,
        labelYOffset: 1.38,
        label: createWorldLabelEl(`${def.icon} ${def.name}`, 'bg-sky-900/90 text-sky-100 border border-sky-300/70')
      }));
    });

    function createNoahCleanupPropMesh(propId) {
      const pGrp = new THREE.Group();
      const woodMain = '#a8642c';
      const woodLite = '#c88648';
      const woodDark = '#6b3610';
      const woodDeep = '#3b1c08';
      const ironCol = '#3f3f46';
      const brassCol = '#d97706';
      const ropeCol = '#d6b47a';
      const ropeShade = '#b99357';

      if (propId === 'clean_scrap') {
        [-0.36, 0.36].forEach(bx => {
          pGrp.add(makeClayPart(new THREE.BoxGeometry(0.14, 0.10, 0.72), woodDark, bx, 0.05, 0));
        });
        const plankSpecs = [
          { w: 0.98, h: 0.08, d: 0.22, col: woodMain, x: -0.02, y: 0.14, z: -0.20, ry: 0.06 },
          { w: 0.92, h: 0.08, d: 0.22, col: woodLite, x: 0.04, y: 0.14, z: 0.06, ry: -0.04 },
          { w: 0.84, h: 0.08, d: 0.20, col: woodDark, x: -0.05, y: 0.14, z: 0.28, ry: 0.08 },
          { w: 0.24, h: 0.09, d: 0.86, col: woodLite, x: -0.22, y: 0.22, z: 0.02, ry: 0.14 },
          { w: 0.24, h: 0.09, d: 0.80, col: woodMain, x: 0.18, y: 0.22, z: -0.02, ry: -0.10 },
          { w: 0.88, h: 0.10, d: 0.18, col: woodLite, x: 0.02, y: 0.32, z: -0.08, ry: -0.18 },
          { w: 0.76, h: 0.10, d: 0.16, col: woodMain, x: -0.06, y: 0.32, z: 0.15, ry: 0.12 },
          { w: 0.56, h: 0.09, d: 0.16, col: woodDark, x: 0.05, y: 0.42, z: 0.03, ry: 0.34 }
        ];
        plankSpecs.forEach(ps => {
          const m = makeClayPart(new THREE.BoxGeometry(ps.w, ps.h, ps.d), ps.col, ps.x, ps.y, ps.z);
          m.rotation.y = ps.ry;
          pGrp.add(m);
        });
        [
          [-0.48, 0.34, 0.22], [0.44, 0.30, -0.35], [0.38, -0.34, 0.52],
          [-0.40, -0.36, -0.18], [0.06, 0.44, 0.40]
        ].forEach(([cx, cz, ang], i) => {
          const chip = makeClayPart(new THREE.BoxGeometry(0.18, 0.04, 0.09), i % 2 === 0 ? '#e4c08a' : woodLite, cx, 0.02, cz, { castShadow: false });
          chip.rotation.y = ang;
          pGrp.add(chip);
        });
        const sawGrp = new THREE.Group();
        sawGrp.position.set(0.46, 0.26, 0.12);
        sawGrp.rotation.set(0.18, -0.35, 0.42);
        sawGrp.add(makeClayPart(new THREE.BoxGeometry(0.03, 0.52, 0.16), '#94a3b8', 0, 0.08, 0));
        sawGrp.add(makeClayPart(new THREE.BoxGeometry(0.06, 0.18, 0.14), woodDark, 0, 0.38, 0));
        pGrp.add(sawGrp);
      } else if (propId === 'clean_toolbox') {
        const cw = 0.94, ch = 0.48, cd = 0.70;
        pGrp.add(makeClayPart(new THREE.BoxGeometry(cw - 0.10, 0.06, cd - 0.10), woodDeep, 0, 0.03, 0));
        pGrp.add(makeClayPart(new THREE.BoxGeometry(cw - 0.14, ch - 0.10, cd - 0.14), woodDeep, 0, ch * 0.44, 0, { castShadow: false }));
        [-1, 1].forEach(sx => {
          [-1, 1].forEach(sz => {
            pGrp.add(makeClayPart(new THREE.BoxGeometry(0.10, ch, 0.10), woodDark, sx * (cw * 0.5 - 0.05), ch * 0.5, sz * (cd * 0.5 - 0.05)));
            const strap = makeClayPart(new THREE.BoxGeometry(0.12, 0.08, 0.12), ironCol, sx * (cw * 0.5 - 0.05), ch - 0.06, sz * (cd * 0.5 - 0.05), { castShadow: false });
            pGrp.add(strap);
          });
        });
        [0.10, 0.25, 0.40].forEach((sy, sIdx) => {
          const col = sIdx === 1 ? woodLite : woodMain;
          [-1, 1].forEach(sz => {
            pGrp.add(makeClayPart(new THREE.BoxGeometry(cw - 0.06, 0.115, 0.05), col, 0, sy, sz * (cd * 0.5 - 0.025)));
          });
          [-1, 1].forEach(sx => {
            pGrp.add(makeClayPart(new THREE.BoxGeometry(0.05, 0.115, cd - 0.06), col, sx * (cw * 0.5 - 0.025), sy, 0));
          });
        });
        pGrp.add(makeClayPart(new THREE.BoxGeometry(0.14, 0.10, 0.06), brassCol, 0, ch - 0.08, cd * 0.5 + 0.01, { castShadow: false }));
        const lidPivot = new THREE.Group();
        lidPivot.position.set(0, ch, -cd * 0.5 + 0.04);
        lidPivot.rotation.x = -0.68;
        lidPivot.add(makeClayPart(new THREE.BoxGeometry(cw + 0.02, 0.07, cd * 0.96), woodMain, 0, 0.035, cd * 0.48));
        [-0.32, 0.32].forEach(bx => {
          lidPivot.add(makeClayPart(new THREE.BoxGeometry(0.10, 0.09, cd * 0.94), woodDark, bx, 0.045, cd * 0.48, { castShadow: false }));
        });
        lidPivot.add(makeClayPart(new THREE.BoxGeometry(0.24, 0.06, 0.08), woodDark, 0, 0.09, cd * 0.86, { castShadow: false }));
        pGrp.add(lidPivot);
        const mallet = new THREE.Group();
        mallet.position.set(-0.18, 0.44, 0.06);
        mallet.rotation.set(0.25, 0.4, 0.45);
        mallet.add(makeClayPart(new THREE.CylinderGeometry(0.032, 0.036, 0.42, 6), woodLite, 0, 0, 0));
        mallet.add(makeClayPart(new THREE.BoxGeometry(0.22, 0.12, 0.12), woodDark, 0, 0.18, 0));
        pGrp.add(mallet);
        const chisel = makeClayPart(new THREE.CylinderGeometry(0.026, 0.022, 0.34, 6), '#94a3b8', 0.16, 0.42, 0.10);
        chisel.rotation.set(-0.22, 0, -0.35);
        const sqA = makeClayPart(new THREE.BoxGeometry(0.32, 0.04, 0.05), brassCol, 0.06, 0.46, -0.06);
        sqA.rotation.z = -0.25;
        pGrp.add(chisel, sqA);
      } else {
        const coilSpec = [
          { r: 0.30, tube: 0.075, y: 0.075, x: -0.14, z: 0.04, col: ropeCol },
          { r: 0.27, tube: 0.070, y: 0.195, x: -0.12, z: 0.02, col: ropeShade },
          { r: 0.22, tube: 0.065, y: 0.305, x: -0.15, z: 0.05, col: ropeCol }
        ];
        coilSpec.forEach(cs => {
          const torus = makeClayPart(new THREE.TorusGeometry(cs.r, cs.tube, 6, 12), cs.col, cs.x, cs.y, cs.z);
          torus.rotation.x = Math.PI * 0.5;
          pGrp.add(torus);
        });
        const stake = addCylinder(pGrp, 0.07, 0.08, 0.52, 6, woodDark, -0.14, 0.26, 0.03, 0, 0, 0, { nonCached: true });
        stake.castShadow = true;
        const tail1 = addCylinder(pGrp, 0.045, 0.045, 0.54, 6, ropeCol, -0.14, 0.045, 0.42, Math.PI * 0.5, 0.55, 0, { nonCached: true });
        tail1.castShadow = false;
        const bx = 0.34, bz = -0.10, bs = 0.48;
        pGrp.add(makeClayPart(new THREE.BoxGeometry(bs, bs * 0.92, bs), woodMain, bx, bs * 0.46, bz));
        [-1, 1].forEach(sx => {
          [-1, 1].forEach(sz => {
            pGrp.add(makeClayPart(new THREE.BoxGeometry(0.07, bs * 0.96, 0.07), woodDark, bx + sx * (bs * 0.45), bs * 0.48, bz + sz * (bs * 0.45)));
          });
        });
        const xBar = makeClayPart(new THREE.BoxGeometry(bs * 1.15, 0.06, 0.04), woodLite, bx, bs * 0.46, bz + bs * 0.5 + 0.01, { castShadow: false });
        xBar.rotation.z = 0.72;
        pGrp.add(xBar);
      }
      return pGrp;
    }

    const cleanCandidatePool = [
      [-14.2, -21.8], [7.8, -24.8], [2.8, -20.5], [-11.2, -26.2],
      [11.8, -25.0], [-3.2, -20.5], [8.2, -21.0], [-15.5, -24.5],
      [14.8, -27.5], [-9.0, -19.2], [2.6, -19.2], [12.5, -20.8]
    ];
    const pickedCleanSpots = pickRandomizedSpawnSpots(cleanCandidatePool, 3, {
      minX: -19, maxX: 19, minZ: -31, maxZ: -17,
      streamPad: 6.0, colPad: 1.35, platPad: 1.35, npcPad: 1.75,
      minPairDist: 5.2, jitter: 0.65, avoidPts: staticAvoidPts
    });
    const cleanDefs = [
      { id: 'clean_scrap', name: '남은 목재 조각 정리', icon: '🪵' },
      { id: 'clean_toolbox', name: '작업 공구함 덮어두기', icon: '🧰' },
      { id: 'clean_rope', name: '경사로 밧줄 정돈', icon: '🪢' }
    ];
    cleanDefs.forEach((def, idx) => {
      const spot = pickedCleanSpots[idx] || cleanCandidatePool[idx];
      const cx = spot[0], cz = spot[1];
      const cy = getNoahHiddenGroundHeight(cx, cz);
      const grp = new THREE.Group();
      const prop = createNoahCleanupPropMesh(def.id);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.24, 16),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.06;
      ring.castShadow = false;
      ring.receiveShadow = false;
      grp.add(prop, ring);
      grp.position.set(cx, cy, cz);
      grp.visible = false;
      worldGroup.add(grp);
      cleanupSpots.push(Object.assign({}, def, {
        x: cx,
        y: cy,
        z: cz,
        mesh: grp,
        cleaned: false,
        labelYOffset: computeEntityLabelYOffset(prop, 0.55, 1.35),
        label: createWorldLabelEl(`🧹 ${def.name}`, 'bg-amber-400 text-slate-950 border border-amber-700')
      }));
    });

    // 9) 플레이어 스폰 (언덕 초입에서 북쪽 거대 방주를 바라보며 시작)
    const startX = 0, startZ = -10;
    const startY = getNoahHiddenGroundHeight(startX, startZ);
    playerPos.set(startX, startY, startZ);
    playerFacing = Math.PI; // -Z(북쪽 방주 방향) 바라보기
    cameraTargetYaw = 0;
    cameraYaw = 0;
    playerVelY = 0;
    isGrounded = true;
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.visible = true;
    }

    if (typeof window.MiracleGuideUI !== 'undefined' && window.MiracleGuideUI) {
      window.MiracleGuideUI.suppressedDuringIntro = false;
      window.MiracleGuideUI.lastAutoKey = '';
      window.MiracleGuideUI.activeFieldInfo = null;
    }
    if (typeof updateStageHUD === 'function') {
      updateStageHUD();
    } else {
      updateNoahHiddenHudUI();
    }
  }

  // -----------------------------------------------------------------------
  // 9. 단계별 대화 & 인터랙션 처리
  // -----------------------------------------------------------------------
  const NOAH_HIDDEN_ANIMALESE_PROFILES = {
    noah:               { pitch: 0.78, charMs: 36, wave: 'triangle', bright: 2.6, vol: 0.052 },
    v_curious_boy:      { pitch: 1.34, charMs: 30, wave: 'triangle', bright: 3.6, vol: 0.055 },
    v_farmer:           { pitch: 0.86, charMs: 35, wave: 'triangle', bright: 2.8, vol: 0.052 },
    v_well_woman:       { pitch: 1.16, charMs: 33, wave: 'sine',     bright: 3.3, vol: 0.054 },
    v_mocker_loud:      { pitch: 1.04, charMs: 28, wave: 'triangle', bright: 3.5, vol: 0.056 },
    v_mocker_smithy:    { pitch: 1.10, charMs: 29, wave: 'triangle', bright: 3.4, vol: 0.054 },
    v_thoughtful_elder: { pitch: 0.72, charMs: 40, wave: 'sine',     bright: 2.4, vol: 0.050 },
    ark_info:           { pitch: 1.02, charMs: 32, wave: 'sine',     bright: 3.2, vol: 0.048 },
    ending:             { pitch: 0.96, charMs: 38, wave: 'sine',     bright: 3.0, vol: 0.050 }
  };

  function resolveNoahHiddenAnimaleseProfile(opts) {
    if (opts && opts.animaleseProfile) return opts.animaleseProfile;
    const srcId = opts && opts.sourceRef && opts.sourceRef.id;
    if (srcId && NOAH_HIDDEN_ANIMALESE_PROFILES[srcId]) {
      return NOAH_HIDDEN_ANIMALESE_PROFILES[srcId];
    }
    const sp = String((opts && opts.speaker) || '');
    if (sp.indexOf('방주') !== -1) return NOAH_HIDDEN_ANIMALESE_PROFILES.ark_info;
    return NOAH_HIDDEN_ANIMALESE_PROFILES.noah;
  }

  function openNoahDialogWithVoice(opts) {
    const safeOpts = Object.assign({}, opts);
    safeOpts.useAnimalese = true;
    safeOpts.animaleseProfile = resolveNoahHiddenAnimaleseProfile(safeOpts);
    safeOpts._plannedVoiceKey = safeOpts.voiceKey || null;
    safeOpts.voiceKey = null;
    safeOpts.audioUrl = null;
    if (typeof openMiracleDialog === 'function') {
      openMiracleDialog(safeOpts);
    } else {
      if (typeof showToast === 'function') showToast(safeOpts.text || '');
      if (typeof safeOpts.onConfirm === 'function') safeOpts.onConfirm();
    }
  }

  let arkExplorePromptRef = { _requireLeaveZone: false };

  function openNoahArkExploreReturnDialog() {
    openNoahDialogWithVoice({
      speaker: '🛶 노아의 방주',
      category: 'greeting',
      badgeLabel: '✨ 에피소드 1 숨겨진 스테이지 완료',
      badgeCls: 'bg-amber-200 text-amber-950',
      text: '하나님의 말씀대로 지어진 노아의 방주 앞에 다시 도착했어요! 월드맵으로 돌아가거나, 방주 갑판 위로 올라가 비 내리는 세상을 바라볼 수 있어요.',
      btnText: '🌍 월드맵으로 가기',
      replayText: '🛶 방주 갑판 위로 올라가기',
      cancelText: '계속 둘러보기',
      showCancel: true,
      hideCancel: false,
      sourceRef: arkExplorePromptRef,
      onConfirm: () => {
        window.exitNoahHiddenToWorldMap();
      },
      onReplay: () => {
        if (hs) {
          hs.playerChoice = 'board';
          currentMapRectBounds = {
            minX: ARK_CENTER.x - 12.1,
            maxX: ARK_CENTER.x + 12.1,
            minZ: ARK_CENTER.z + 1.50,
            maxZ: ARK_CENTER.z + 4.55
          };
          cameraTargetYaw = Math.PI;
          cameraYaw = Math.PI;
          placePlayerAndNoahOnArkDeck();
          if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
          updateNoahHiddenHudUI();
          showToast('🛶 방주 갑판 위로 올라왔어요! 비 내리는 세상을 바라보세요.');
        }
      },
      onCancel: () => {}
    });
  }

  function openNoahBoardingChoiceDialog() {
    openNoahDialogWithVoice({
      speaker: '🧔🏻 노아 어르신',
      category: 'word',
      badgeLabel: '🛶 창세기 7:1~5 · 방주 탑승 선택',
      badgeCls: 'bg-sky-200 text-sky-950',
      voiceKey: 'ep1h_noah_board_choice',
      text: '동물 친구들이 암수 한 쌍씩 모두 안전하게 방주에 올랐구나! 하나님께서 명하신 대로 이제 나와 우리 가족이 방주 안으로 들어가 문이 닫힐 시간이란다. 어린 탐험가 너도 방주 갑판 위로 함께 올라가 세상을 바라볼래, 아니면 아래 언덕에서 지켜볼래?',
      btnText: '🛶 방주 갑판 위로 올라가기',
      replayText: '🏔️ 방주 아래에서 지켜보기',
      hideCancel: true,
      sourceRef: noahNpcObj,
      onConfirm: () => startNoahHiddenEndingCutscene('board'),
      onReplay: () => startNoahHiddenEndingCutscene('stay')
    });
  }

  function handleNoahConversation() {
    if (!hs || !noahNpcObj) return;

    if (hs.phase === 'meet_noah') {
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'word',
        badgeLabel: '📜 창세기 6:13~22 · 하나님의 명령',
        badgeCls: 'bg-amber-200 text-amber-950',
        voiceKey: 'ep1h_noah_intro',
        text: '반갑구나, 어린 탐험가! 하나님께서 죄로 가득한 세상에 큰 홍수가 올 것을 알리시고, 고페르나무로 큰 방주를 지으라고 말씀하셨단다. 먼저 언덕과 오솔길에서 목재 3개와 도구 3개를 모두 모은 뒤, 1단계 아래쪽 선체 → 2단계 사다리 위 → 마지막 단계 방주 맨 위까지 올라가 망치질로 완성해 보자꾸나!',
        btnText: '방주 건설 돕기! 🛶',
        hideCancel: true,
        sourceRef: noahNpcObj,
        onConfirm: () => {
          hs.phase = 'build_ark';
          updateNoahHiddenHudUI();
          if (typeof updateStageHUD === 'function') updateStageHUD();
          if (typeof showToast === 'function') showToast('🪓 먼저 언덕 나무(3개)와 건설 도구(3개)를 모두 모아야 방주를 지을 수 있어요!');
        }
      });
      return;
    }

    if (hs.phase === 'build_ark') {
      const done = getTotalDelivered();
      const ready = isArkMaterialsReady();
      const tierInfo = getArkBuildTierInfo(done);
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'story',
        badgeLabel: `🛶 방주 건설 진행률 ${Math.round((done / 6) * 100)}%`,
        badgeCls: 'bg-amber-200 text-amber-950',
        voiceKey: 'ep1h_noah_building',
        text: ready
          ? (tierInfo.tier === 1
              ? `재료를 모두 모았구나! 방주 아래쪽에 가까이 다가가 1단계 하부 선체를 망치질해 보렴! (조립 ${done}/6)`
              : (tierInfo.tier === 2
                  ? `1단계는 튼튼하게 지었구나! 이번에는 사다리를 타고 2층 비계 위로 올라가 상부 선체를 망치질해 보자꾸나! (조립 ${done}/6)`
                  : `이제 마지막 단계란다! 높은 사다리를 타고 방주 맨 위 갑판까지 올라가 선실과 지붕을 완성해 주렴! (조립 ${done}/6)`))
          : `아직 재료가 부족하구나! 언덕 나무를 도끼질해 목재(${hs.bagWood}/3)를 베고, 흩어진 건설 도구(${hs.bagTools}/3)를 모두 모아 오면 방주 짓기를 시작할 수 있단다!`,
        btnText: '계속 건설하기 ▶',
        hideCancel: true,
        sourceRef: noahNpcObj
      });
      return;
    }

    if (hs.phase === 'check_ark_progress') {
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'word',
        badgeLabel: '📜 베드로후서 2:5 · 의의 전파자 노아',
        badgeCls: 'bg-sky-200 text-sky-950',
        voiceKey: 'ep1h_noah_warn_mission',
        text: '네가 직접 망치질로 힘을 보탠 덕분에 방주가 100% 튼튼하게 완성되었구나! 이제 나와 함께 다리 건너 골짜기 마을로 내려가 주민들에게 하나님의 경고와 방주 소식을 전해 보자꾸나. 내 곁을 가까이 따라오렴!',
        btnText: '노아를 따라 마을로 출발! 📢',
        hideCancel: true,
        sourceRef: noahNpcObj,
        onConfirm: () => {
          dismantleArkScaffolding();
          hs.phase = 'warn_village';
          hs.atmosphereStage = 1;
          hs.noahTourIdx = 0;
          hs.noahTourWpIdx = 0;
          hs.noahTourState = 'walking';
          hs.noahArriveTimer = 0;
          hs.noahReturningToArk = false;
          hs.noahReturnWpIdx = 0;
          updateNoahHiddenHudUI();
          if (typeof updateStageHUD === 'function') updateStageHUD();
          if (typeof showToast === 'function') showToast('🚶 노아 어르신 곁을 가까이 따라 마을 주민 6명에게 소식을 전하세요!');
        }
      });
      return;
    }

    if (hs.phase === 'warn_village') {
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'story',
        badgeLabel: `📢 동행 마을 전파 ${hs.talkedVillagerIds.size}/6명`,
        badgeCls: 'bg-sky-200 text-sky-950',
        voiceKey: 'ep1h_noah_wait_village',
        text: `내 곁을 가까이 따라오며 아래 골짜기 마을 주민들에게 함께 소식을 전해 보자꾸나! (${hs.talkedVillagerIds.size}/6명)`,
        btnText: '노아 계속 따라가기 ▶',
        hideCancel: true,
        sourceRef: noahNpcObj
      });
      return;
    }

    if (hs.phase === 'report_noah') {
      if (hs.noahReturningToArk) {
        openNoahDialogWithVoice({
          speaker: '🧔🏻 노아 어르신',
          category: 'story',
          badgeLabel: '🏔️ 방주 언덕으로 돌아가는 중',
          badgeCls: 'bg-amber-200 text-amber-950',
          text: '마을 주민 모두에게 하나님의 경고를 다 전했으니, 이제 방주 언덕으로 얼른 올라가 마지막 준비를 하자꾸나!',
          btnText: '함께 올라가기 ▶',
          hideCancel: true,
          sourceRef: noahNpcObj
        });
        return;
      }
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'word',
        badgeLabel: '💬 노아의 믿음의 고백',
        badgeCls: 'bg-amber-300 text-slate-950',
        voiceKey: 'ep1h_noah_report',
        text: '사람들이 내 말을 믿지 않더라도, 우리는 하나님께서 말씀하신 일을 계속 준비해야 한단다.',
        btnText: '마지막 준비 함께하기 🧹',
        hideCancel: true,
        sourceRef: noahNpcObj,
        onConfirm: () => {
          hs.phase = 'final_prep';
          hs.atmosphereStage = 3;
          cleanupSpots.forEach(c => { if (c.mesh) c.mesh.visible = true; });
          updateNoahHiddenHudUI();
          if (typeof updateStageHUD === 'function') updateStageHUD();
          if (typeof showToast === 'function') showToast('🌧️ 하늘이 어두워지고 있어요! 큰 비가 내리기 전에 방주 주변 3곳을 정리해 주세요.');
        }
      });
      return;
    }

    if (hs.phase === 'final_prep') {
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'story',
        badgeLabel: `🧹 마지막 정리 ${hs.cleanedSpotIds.size}/3곳`,
        badgeCls: 'bg-indigo-200 text-indigo-950',
        voiceKey: 'ep1h_noah_prep',
        text: `곧 비가 쏟아질 것 같구나. 우리 가족이 방주에 안전히 들어갈 수 있도록 방주 주변 정리(${hs.cleanedSpotIds.size}/3곳)를 마저 도와주렴.`,
        btnText: '정리 마저 하기 ▶',
        hideCancel: true,
        sourceRef: noahNpcObj
      });
      return;
    }

    if (hs.phase === 'animals_boarding') {
      const doneCnt = hs.boardedAnimalKinds ? hs.boardedAnimalKinds.size : 0;
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'word',
        badgeLabel: `🐾 동물 7쌍 탑승 중 (${doneCnt}/7쌍)`,
        badgeCls: 'bg-emerald-200 text-emerald-950',
        voiceKey: 'ep1h_noah_care_animals',
        text: `하나님께서 보내 주신 동물 친구들이 암수 한 쌍씩 안전하게 방주에 오르도록 밖에서 하나하나 챙기고 있단다! (현재 ${doneCnt}/7쌍 탑승) 가까이에서 응원해 주거나, 바로 마지막 탑승 여부를 선택할 수도 있단다.`,
        btnText: '계속 가까이서 지켜보기 🐾',
        replayText: '🛶 바로 탑승 선택하기 ▶',
        onReplay: () => {
          openNoahBoardingChoiceDialog();
        },
        hideCancel: true,
        sourceRef: noahNpcObj
      });
      return;
    }

    if (hs.phase === 'family_ready') {
      openNoahBoardingChoiceDialog();
      return;
    }

    if (hs.phase === 'free_explore' && hs.playerChoice === 'board') {
      openNoahDialogWithVoice({
        speaker: '🧔🏻 노아 어르신',
        category: 'word',
        badgeLabel: '🛶 창세기 7:5 · 방주 위에서 바라본 세상',
        badgeCls: 'bg-sky-200 text-sky-950',
        voiceKey: 'ep1h_noah_deck',
        text: '하나님의 말씀대로 지은 방주 갑판 위에서 보니, 비가 내려도 하나님께서 우리를 안전하게 지켜 주심이 더욱 깊이 느껴지지 않니? 원하면 방주 아래로 내려가 보거나 월드맵으로 돌아갈 수도 있단다.',
        btnText: '계속 갑판 위에서 보기 🛶',
        replayText: '🏔️ 방주 아래로 내려가기',
        cancelText: '🌍 월드맵으로 가기',
        showCancel: true,
        hideCancel: false,
        sourceRef: noahNpcObj,
        onReplay: () => {
          hs.playerChoice = 'stay';
          currentMapRectBounds = null;
          placePlayerBelowArk({ preserveViewYaw: true });
          if (noahNpcObj && noahNpcObj.label) {
            noahNpcObj.label.style.opacity = '0';
          }
          if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
          updateNoahHiddenHudUI();
          showToast('🏔️ 보던 시점 그대로 방주 아래 언덕으로 내려왔어요!');
        },
        onCancel: () => {
          window.exitNoahHiddenToWorldMap();
        }
      });
    }
  }

  function handleVillagerTalk(v) {
    if (!hs || !v) return;
    openNoahDialogWithVoice({
      speaker: `${v.icon} ${v.name}`,
      category: 'eyewitness',
      badgeLabel: v.badgeLabel,
      badgeCls: v.badgeCls,
      voiceKey: v.voiceKey,
      text: v.text,
      btnText: '소식 전달 완료 ▶',
      hideCancel: true,
      sourceRef: v,
      onConfirm: () => {
        if (!hs.talkedVillagerIds.has(v.id)) {
          hs.talkedVillagerIds.add(v.id);
          if (v.label) {
            v.label.innerHTML = `${v.icon} ${v.name} (전달됨)`;
          }
          playSfx('rescue');
          const cnt = hs.talkedVillagerIds.size;
          hs.noahTourIdx = (hs.noahTourIdx || 0) + 1;
          hs.noahTourWpIdx = 0;
          hs.noahArriveTimer = 0;
          if (cnt < 6 && hs.noahTourIdx < NOAH_VILLAGE_TOUR_STOPS.length) {
            hs.noahTourState = 'walking';
            showToast(`📢 소식 전달 (${cnt}/6명)! 계속 노아 어르신을 따라가세요!`);
          } else {
            hs.phase = 'report_noah';
            hs.atmosphereStage = 2;
            hs.noahTourState = 'idle';
            hs.noahReturningToArk = true;
            hs.noahReturnWpIdx = 0;
            hs.noahReturnStartPos = noahNpcObj ? { x: noahNpcObj.x, z: noahNpcObj.z } : { x: 11.6, z: 42.2 };
            if (noahFollowRingMesh) noahFollowRingMesh.visible = false;
            showToast('🌅 마을 사람 모두에게 소식을 전했어요! 노아 어르신과 함께 북쪽 언덕 방주로 돌아가세요!');
            if (typeof updateStageHUD === 'function') updateStageHUD();
          }
          updateNoahHiddenHudUI();
        }
      }
    });
  }

  function spawnWoodChipParticles(wx, wy, wz, colorHex = '#a16207', count = 6) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.08 + Math.random() * 0.04, 0),
        makeMatteMat(i % 2 === 0 ? colorHex : '#d97706', { castShadow: false })
      );
      m.position.set(wx + (Math.random() - 0.5) * 0.5, wy + (Math.random() - 0.5) * 0.3, wz + (Math.random() - 0.5) * 0.5);
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData._noWallFade = true;
      worldGroup.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 1.8;
      hiddenBursts.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 2.2 + Math.random() * 1.8,
        vz: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.25
      });
    }
  }

  function handlePickupItem(p) {
    if (!hs || hs.phase !== 'build_ark' || p.collected) return;
    if ((hs.deliveredTools + hs.bagTools) >= 3) {
      playSfx('wrong');
      showToast('🎒 필요한 건설 도구를 이미 모두 모았어요!');
      return;
    }
    const wasReady = isArkMaterialsReady();
    p.collected = true;
    p.mesh.visible = false;
    if (p.label) p.label.style.opacity = '0';
    hs.bagTools++;
    hs.carriedItem = p;
    refreshPlayerCarryProp(p);
    const nowReady = isArkMaterialsReady();
    if (!wasReady && nowReady) {
      playSfx('rescue');
      spawnGoldenBurst(p.x, p.y + 1.0, p.z, 10);
      showToast('🎉 고페르나무 목재 3개와 건설 도구 3개를 모두 모았어요! 이제 방주에 다가가 1단계부터 지어 보세요!');
      if (typeof updateStageHUD === 'function') updateStageHUD();
    } else {
      playSfx('switch');
      showToast(`${p.icon} ${p.name} 획득! (목재 ${hs.bagWood}/3 · 도구 ${hs.bagTools}/3 · 모두 모아야 건설 가능)`);
    }
    updateNoahHiddenHudUI();
  }

  function handleChopHiddenTree(node) {
    if (!hs || hs.phase !== 'build_ark' || !node || node.depleted) return;
    if ((hs.actionCooldown || 0) > 0) return;
    if ((hs.deliveredTimbers + hs.bagWood) >= 3) {
      playSfx('wrong');
      showToast('🪵 필요한 고페르나무 목재 3개를 이미 모두 모았어요!');
      return;
    }
    hs.actionCooldown = 0.24;
    if (typeof playerFacing !== 'undefined' && typeof playerPos !== 'undefined') {
      playerFacing = Math.atan2(node.x - playerPos.x, node.z - playerPos.z);
    }
    window.__ep4SwingToolKind = 'axe';
    if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0.28;
    if (typeof playSfx === 'function') playSfx('axe');

    node.hp = Math.max(0, node.hp - 1);
    const doneHits = node.maxHp - node.hp;
    if (node.mesh) {
      node.mesh.scale.set(node.baseScaleX * 0.92, node.baseScaleY * 1.04, node.baseScaleZ * 0.92);
      node._shakeTimer = 0.14;
    }
    spawnWoodChipParticles(node.x, node.y + 1.15, node.z, '#a16207', 6);

    if (node.hp <= 0) {
      const wasReady = isArkMaterialsReady();
      node.depleted = true;
      node.respawnTimer = 22.0;
      if (node.mesh) node.mesh.visible = false;
      if (node.collider) {
        node.collider.minX = 9999;
        node.collider.maxX = 9999;
        node.collider.minZ = 9999;
        node.collider.maxZ = 9999;
      }
      hs.bagWood++;
      if (!hs.carriedItem) {
        const logStub = { propKind: 'timber', kind: 'timber', name: '고페르나무 목재', icon: '🪵' };
        hs.carriedItem = logStub;
        refreshPlayerCarryProp(logStub);
      }
      if (typeof playSfx === 'function') playSfx('rescue');
      spawnGoldenBurst(node.x, node.y + 1.2, node.z, 7);
      const nowReady = isArkMaterialsReady();
      if (!wasReady && nowReady) {
        showToast('🎉 고페르나무 목재 3개와 건설 도구 3개를 모두 모았어요! 이제 방주에 다가가 1단계부터 지어 보세요!');
        if (typeof updateStageHUD === 'function') updateStageHUD();
      } else {
        showToast(`🪵 고페르나무 목재 획득! (목재 ${hs.bagWood}/3 · 도구 ${hs.bagTools}/3 · 모두 모아야 건설 가능)`);
      }
      updateNoahHiddenHudUI();
    } else {
      showToast(`🪓 탁! 나무 도끼질 (${doneHits}/5)`);
    }
  }

  function isPlayerInArkHammerRange() {
    if (typeof playerPos === 'undefined' || !playerPos) return { ok: false };
    const ladState = (typeof window !== 'undefined') ? window.__ep4LadderState : null;
    if (ladState && ladState.ladder && ladState.ladder._arkScaffold) {
      return {
        ok: true,
        onLadder: true,
        onTopDeck: false,
        targetX: playerPos.x,
        targetY: playerPos.y + 1.25,
        targetZ: ARK_CENTER.z + 5.15
      };
    }
    const arkBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);
    if (playerPos.y < arkBaseY - 0.5 || playerPos.y > arkBaseY + 8.5) {
      return { ok: false };
    }
    if (playerPos.y >= arkBaseY + 5.85) {
      const topCx = Math.max(ARK_CENTER.x - 10.2, Math.min(ARK_CENTER.x + 10.2, playerPos.x));
      return {
        ok: true,
        onLadder: false,
        onTopDeck: true,
        dist: 1.2,
        targetX: topCx,
        targetY: arkBaseY + 7.85,
        targetZ: ARK_CENTER.z + 1.25
      };
    }
    const minX = ARK_CENTER.x - 14.2, maxX = ARK_CENTER.x + 14.2;
    const minZ = ARK_CENTER.z - 5.3, maxZ = ARK_CENTER.z + 5.3;
    const cx = Math.max(minX, Math.min(maxX, playerPos.x));
    const cz = Math.max(minZ, Math.min(maxZ, playerPos.z));
    const dist = Math.hypot(playerPos.x - cx, playerPos.z - cz);
    if (dist <= 2.75) {
      return {
        ok: true,
        onLadder: false,
        onTopDeck: false,
        dist,
        targetX: cx,
        targetY: Math.max(arkBaseY + 1.1, playerPos.y + 1.05),
        targetZ: cz
      };
    }
    return { ok: false };
  }

  function evaluateArkHammerElevation(rangeInfo, deliveredCount) {
    const arkBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);
    const py = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.y : arkBaseY;
    if (deliveredCount < 2) {
      return { ok: true, tier: 1 };
    }
    if (deliveredCount < 4) {
      const okMid = Boolean(
        (rangeInfo && rangeInfo.onLadder && py >= arkBaseY + 1.55) ||
        (rangeInfo && !rangeInfo.onLadder && py >= arkBaseY + 2.45)
      );
      if (okMid) return { ok: true, tier: 2 };
      return {
        ok: false,
        tier: 2,
        btnLabel: '🪜 사다리 올라가 2단계 망치질!',
        toast: '🪜 2단계는 사다리를 타고 2층 비계 위로 올라가서 망치질해 주세요!'
      };
    }
    if (py >= arkBaseY + 5.85) {
      return { ok: true, tier: 3 };
    }
    return {
      ok: false,
      tier: 3,
      btnLabel: '🪜 방주 맨 위까지 올라가 지붕 완성!',
      toast: '🪜 마지막 단계는 높은 사다리를 타고 방주 맨 위(갑판)까지 올라가서 완성해 주세요!'
    };
  }

  function handleHammerArk() {
    if (!hs || hs.phase !== 'build_ark') return;
    if ((hs.actionCooldown || 0) > 0) return;
    if (!isArkMaterialsReady()) {
      playSfx('wrong');
      showToast(`🪵 목재(${hs.bagWood}/3)와 도구(${hs.bagTools}/3)를 모두 모아야 방주를 지을 수 있어요!`);
      if (typeof window.locateNoahHiddenTarget === 'function') window.locateNoahHiddenTarget();
      return;
    }
    if (getTotalBagResources() <= 0) {
      playSfx('wrong');
      showToast('🪵 먼저 언덕 나무를 도끼질하거나 도구를 모아 오세요!');
      return;
    }
    const rangeInfo = isPlayerInArkHammerRange();
    if (!rangeInfo.ok) return;

    const elev = evaluateArkHammerElevation(rangeInfo, getTotalDelivered());
    if (!elev.ok) {
      playSfx('wrong');
      showToast(elev.toast);
      if (typeof window.locateNoahHiddenTarget === 'function') window.locateNoahHiddenTarget();
      return;
    }

    hs.actionCooldown = 0.28;
    hs.familyBoostTimer = 1.8;
    if (!rangeInfo.onLadder && typeof playerFacing !== 'undefined') {
      const dx = rangeInfo.targetX - playerPos.x;
      const dz = rangeInfo.targetZ - playerPos.z;
      if (Math.hypot(dx, dz) > 0.08) {
        playerFacing = Math.atan2(dx, dz);
      }
    }
    window.__ep4SwingToolKind = 'hammer';
    if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0.34;
    if (typeof playSfx === 'function') playSfx('hammer');

    spawnWoodChipParticles(rangeInfo.targetX, rangeInfo.targetY, rangeInfo.targetZ, '#f59e0b', 7);
    hs.arkHammerHits = (hs.arkHammerHits || 0) + 1;
    const needHits = hs.arkHammerHitsPerStep || 3;

    if (hs.arkHammerHits >= needHits) {
      hs.arkHammerHits = 0;
      if (hs.bagWood > 0 && hs.deliveredTimbers < 3) {
        hs.bagWood--;
        hs.deliveredTimbers++;
      } else if (hs.bagTools > 0 && hs.deliveredTools < 3) {
        hs.bagTools--;
        hs.deliveredTools++;
      } else if (hs.bagWood > 0) {
        hs.bagWood--;
        hs.deliveredTimbers = Math.min(3, hs.deliveredTimbers + 1);
      } else if (hs.bagTools > 0) {
        hs.bagTools--;
        hs.deliveredTools = Math.min(3, hs.deliveredTools + 1);
      }

      if (hs.bagWood <= 0 && hs.bagTools <= 0) {
        hs.carriedItem = null;
        refreshPlayerCarryProp(null);
      } else if (hs.bagWood > 0) {
        const logStub = { propKind: 'timber', kind: 'timber', name: '고페르나무 목재', icon: '🪵' };
        hs.carriedItem = logStub;
        refreshPlayerCarryProp(logStub);
      }

      const total = getTotalDelivered();
      updateArkBuildVisuals(total, false, { x: rangeInfo.targetX, y: rangeInfo.targetY, z: rangeInfo.targetZ });
      if (total >= 6) {
        hs.phase = 'check_ark_progress';
        showToast('🎉 방주 건설 100% 완성! 아래로 내려와 노아 어르신께 보고하세요!');
        if (typeof updateStageHUD === 'function') updateStageHUD();
      } else if (total === 2) {
        showToast('🪜 1단계(하부 선체) 완성! 이제 사다리를 타고 2층 비계 위로 올라가 지어 보세요!');
        if (typeof updateStageHUD === 'function') updateStageHUD();
      } else if (total === 4) {
        showToast('🏔️ 2단계(상부 선체·갑판) 완성! 이제 높은 사다리를 타고 방주 맨 위까지 올라가 지붕을 완성하세요!');
        if (typeof updateStageHUD === 'function') updateStageHUD();
      } else {
        showToast(`🔨 쿵! 방주 조립 ${Math.round((total / 6) * 100)}% (${total}/6)`);
      }
      updateNoahHiddenHudUI();
    } else {
      showToast(rangeInfo.onTopDeck
        ? `🏔️🔨 방주 맨 위 지붕 망치질 (${hs.arkHammerHits}/${needHits})`
        : (rangeInfo.onLadder
            ? `🪜🔨 사다리 위 방주 망치질 (${hs.arkHammerHits}/${needHits})`
            : `🔨 방주 망치질 (${hs.arkHammerHits}/${needHits})`));
      updateNoahHiddenHudUI();
    }
  }

  function createLowPolyDoveMesh(scale = 0.85) {
    const g = new THREE.Group();
    const body = createAnimalClayPart(new THREE.IcosahedronGeometry(0.18, 0), '#ffffff', 0, 0, 0);
    body.scale.set(0.85, 0.80, 1.45);
    const head = createAnimalClayPart(new THREE.IcosahedronGeometry(0.10, 0), '#ffffff', 0, 0.09, 0.20, { castShadow: false });
    const beak = createAnimalClayPart(new THREE.ConeGeometry(0.03, 0.09, 4), '#f59e0b', 0, 0.07, 0.30, { castShadow: false });
    beak.rotation.x = Math.PI * 0.5;
    const tail = createAnimalClayPart(new THREE.BoxGeometry(0.14, 0.03, 0.18), '#e2e8f0', 0, 0.02, -0.25, { castShadow: false });
    tail.rotation.x = 0.22;
    const wingL = new THREE.Group();
    wingL.position.set(-0.08, 0.04, 0.02);
    const wingLMesh = createAnimalClayPart(new THREE.BoxGeometry(0.38, 0.03, 0.18), '#f8fafc', -0.19, 0, 0, { castShadow: false });
    wingL.add(wingLMesh);
    const wingR = new THREE.Group();
    wingR.position.set(0.08, 0.04, 0.02);
    const wingRMesh = createAnimalClayPart(new THREE.BoxGeometry(0.38, 0.03, 0.18), '#f8fafc', 0.19, 0, 0, { castShadow: false });
    wingR.add(wingRMesh);
    g.add(body, head, beak, tail, wingL, wingR);
    g.scale.setScalar(scale);
    g.userData = { wingL, wingR };
    return g;
  }

  const ANIMAL_TRAIL_WAYPOINTS = [
    { x: 86.0, z: getAnimalTrailZ(86.0) },
    { x: 74.0, z: getAnimalTrailZ(74.0) },
    { x: 60.0, z: getAnimalTrailZ(60.0) },
    { x: 46.0, z: getAnimalTrailZ(46.0) },
    { x: 32.0, z: getAnimalTrailZ(32.0) },
    { x: 20.0, z: getAnimalTrailZ(20.0) },
    { x: 10.5, z: getAnimalTrailZ(10.5) },
    { x: 0.0,  z: ARK_CENTER.z + 12.2 }, // 경사로 입구 (idx 7)
    { x: 0.0,  z: ARK_CENTER.z + 5.2 },  // 방주 출입문 (idx 8)
    { x: 0.0,  z: ARK_CENTER.z + 1.0 }   // 내부 깊은 홀 (idx 9)
  ];
  const ANIMAL_PATH_CUM_S = [0];
  const ANIMAL_PATH_SEGS = [];
  for (let i = 0; i < ANIMAL_TRAIL_WAYPOINTS.length - 1; i++) {
    const a = ANIMAL_TRAIL_WAYPOINTS[i];
    const b = ANIMAL_TRAIL_WAYPOINTS[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    ANIMAL_PATH_SEGS.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, dx: dx / len, dz: dz / len, len });
    ANIMAL_PATH_CUM_S.push(ANIMAL_PATH_CUM_S[i] + len);
  }
  const ANIMAL_S_RAMP_FOOT = ANIMAL_PATH_CUM_S[7];
  const ANIMAL_S_TOTAL = ANIMAL_PATH_CUM_S[ANIMAL_PATH_CUM_S.length - 1];

  function sampleAnimalPathAt(s) {
    const cs = Math.max(0, Math.min(ANIMAL_S_TOTAL, Number(s) || 0));
    let segIdx = ANIMAL_PATH_SEGS.length - 1;
    for (let i = 0; i < ANIMAL_PATH_SEGS.length; i++) {
      if (cs <= ANIMAL_PATH_CUM_S[i + 1] + 1e-6) {
        segIdx = i;
        break;
      }
    }
    const seg = ANIMAL_PATH_SEGS[segIdx];
    const localS = Math.max(0, Math.min(seg.len, cs - ANIMAL_PATH_CUM_S[segIdx]));
    const t = seg.len > 1e-5 ? (localS / seg.len) : 0;
    const x = seg.ax + (seg.bx - seg.ax) * t;
    const z = seg.az + (seg.bz - seg.az) * t;
    let dirX = seg.dx;
    let dirZ = seg.dz;
    if (localS < 2.2 && segIdx > 0) {
      const prevSeg = ANIMAL_PATH_SEGS[segIdx - 1];
      const u = 0.5 + (localS / 2.2) * 0.5;
      dirX = prevSeg.dx * (1 - u) + seg.dx * u;
      dirZ = prevSeg.dz * (1 - u) + seg.dz * u;
    } else if ((seg.len - localS) < 2.2 && segIdx < ANIMAL_PATH_SEGS.length - 1) {
      const nextSeg = ANIMAL_PATH_SEGS[segIdx + 1];
      const u = 0.5 - ((seg.len - localS) / 2.2) * 0.5;
      dirX = seg.dx * (1 - u) + nextSeg.dx * u;
      dirZ = seg.dz * (1 - u) + nextSeg.dz * u;
    }
    const dLen = Math.hypot(dirX, dirZ) || 1;
    dirX /= dLen;
    dirZ /= dLen;
    const rampLift = (z < ARK_CENTER.z + 11.2 && Math.abs(x) < 2.8)
      ? Math.max(0, Math.min(1.05, ((ARK_CENTER.z + 11.2) - z) / 6.2 * 1.05))
      : 0;
    return { x, z, dirX, dirZ, rampLift };
  }

  function getAnimalMinGap(prevBp, curBp) {
    const lenA = prevBp ? (prevBp.bodyLength || 2.0) : 2.0;
    const lenB = curBp ? (curBp.bodyLength || 2.0) : 2.0;
    return (lenA + lenB) * 0.5 + 2.6;
  }

  function startNoahHiddenAnimalBoarding() {
    if (!hs || hs.boardingSpawnStarted) return;
    hs.boardingSpawnStarted = true;
    hs.boardedAnimalKinds = new Set();
    hs.boardingReleaseTimer = 0.4;
    boardingAnimalPairs = [];

    const startPt = sampleAnimalPathAt(0);
    const startX = startPt.x;
    const startZ = startPt.z;
    const startY = getNoahHiddenGroundHeight(startX, startZ);
    const sPerpX = -startPt.dirZ;
    const sPerpZ = startPt.dirX;

    BOARDING_ANIMAL_SPECS.forEach((sp, idx) => {
      const maleMesh = createNoahHiddenAnimalMesh(sp.kind, true, sp.scale);
      const femaleMesh = createNoahHiddenAnimalMesh(sp.kind, false, sp.scale);
      maleMesh.position.set(startX - sPerpX * sp.pairSpread * 0.5, startY, startZ - sPerpZ * sp.pairSpread * 0.5);
      femaleMesh.position.set(startX + sPerpX * sp.pairSpread * 0.5, startY, startZ + sPerpZ * sp.pairSpread * 0.5);
      const initYaw = Math.atan2(startPt.dirX, startPt.dirZ);
      maleMesh.rotation.set(0, initYaw, 0);
      femaleMesh.rotation.set(0, initYaw, 0);
      maleMesh.visible = false;
      femaleMesh.visible = false;
      worldGroup.add(maleMesh, femaleMesh);

      const labelYOff = Math.max(
        computeEntityLabelYOffset(maleMesh, 0.42, 2.0),
        computeEntityLabelYOffset(femaleMesh, 0.42, 2.0)
      );
      const lbl = createWorldLabelEl(`${sp.icon} ${sp.name} (암수 한 쌍)`, 'bg-emerald-950/90 text-emerald-100 border border-emerald-300/75');
      if (lbl) lbl.style.opacity = '0';

      boardingAnimalPairs.push({
        idx,
        kind: sp.kind,
        icon: sp.icon,
        name: sp.name,
        careLine: sp.careLine,
        pairSpread: sp.pairSpread,
        speed: sp.speed,
        bodyLength: sp.bodyLength || 2.0,
        bodyRadius: sp.bodyRadius || 0.78,
        maleMesh,
        femaleMesh,
        pathDist: 0,
        centerX: startX,
        centerZ: startZ,
        dirX: startPt.dirX,
        dirZ: startPt.dirZ,
        state: 'waiting', // waiting -> approaching -> greeting_noah -> climbing_ramp -> boarded
        greetTimer: 0,
        labelYOffset: labelYOff,
        labelPos: new THREE.Vector3(startX, startY, startZ),
        label: lbl
      });
    });

    // 첫 번째 쌍(사자) 동쪽 완만한 구릉 너머에서 출발!
    if (boardingAnimalPairs.length > 0) {
      const first = boardingAnimalPairs[0];
      first.state = 'approaching';
      first.maleMesh.visible = true;
      first.femaleMesh.visible = true;
    }
    hs.careSpeechText = '🐾 동쪽 구릉 너머에서 동물들이 순서를 지켜 한 쌍씩 걸어오고 있어요!';
    hs.careSpeechTimer = 3.6;
    updateNoahHiddenHudUI();
  }

  function handleCleanupSpot(c) {
    if (!hs || hs.phase !== 'final_prep' || c.cleaned) return;
    c.cleaned = true;
    c.mesh.visible = false;
    if (c.label) c.label.style.opacity = '0';
    hs.cleanedSpotIds.add(c.id);
    playSfx('rescue');
    spawnGoldenBurst(c.x, c.y + 0.8, c.z, 8);
    if (hs.cleanedSpotIds.size >= 3) {
      hs.phase = 'animals_boarding';
      startNoahHiddenAnimalBoarding();
      playSfx('dove');
      showToast('🐾 정리 완료! 동물 7쌍이 암수 한 쌍씩 방주로 모이고 있어요! 노아 밖에서 동물들을 챙기고 있어요.');
      if (typeof updateStageHUD === 'function') updateStageHUD();
    } else {
      showToast(`🧹 ${c.name} 완료! (${hs.cleanedSpotIds.size}/3곳)`);
    }
    updateNoahHiddenHudUI();
  }

  // -----------------------------------------------------------------------
  // 10. 5단계 엔딩 시네마틱 & 방주 배경 성구/메시지 카드
  // -----------------------------------------------------------------------
  function hideAllHiddenWorldLabels() {
    if (noahNpcObj && noahNpcObj.label) noahNpcObj.label.style.opacity = '0';
    if (noahCareSpeechEl) noahCareSpeechEl.style.opacity = '0';
    if (workbenchObj && workbenchObj.label) workbenchObj.label.style.opacity = '0';
    villagerNpcs.forEach(v => { if (v.label) v.label.style.opacity = '0'; });
    pickupObjects.forEach(p => { if (p.label) p.label.style.opacity = '0'; });
    cleanupSpots.forEach(c => { if (c.label) c.label.style.opacity = '0'; });
    signpostLabels.forEach(sl => { if (sl.label) sl.label.style.opacity = '0'; });
    boardingAnimalPairs.forEach(bp => { if (bp.label) bp.label.style.opacity = '0'; });
  }

  function placePlayerAndNoahOnArkDeck() {
    const deckY = arkDeckWalkY || (getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z) + 6.45);
    playerPos.set(1.15, deckY, ARK_CENTER.z + 3.45);
    playerVelY = 0;
    isGrounded = true;
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = deckY;
    playerFacing = 0;
    if (window.ep4CharacterAnimator) {
      if (typeof window.ep4CharacterAnimator.reset === 'function') window.ep4CharacterAnimator.reset();
      window.ep4CharacterAnimator.prevFacingYaw = 0;
    }
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing, 0);
      playerGroup.visible = true;
    }
    if (noahNpcObj && noahNpcObj.mesh) {
      noahNpcObj.x = -1.65;
      noahNpcObj.z = ARK_CENTER.z + 3.35;
      noahNpcObj.y = deckY;
      noahNpcObj.mesh.position.set(-1.65, deckY, ARK_CENTER.z + 3.35);
      noahNpcObj.mesh.rotation.set(0, 0.28, 0);
      noahNpcObj.mesh.visible = true;
    }
  }

  function placePlayerBelowArk(opts = {}) {
    const gz = ARK_CENTER.z + 14.5;
    const gx = -4.2;
    const gy = getNoahHiddenGroundHeight(gx, gz);
    playerPos.set(gx, gy, gz);
    playerVelY = 0;
    isGrounded = true;
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = gy;

    const preserveView = Boolean(opts && opts.preserveViewYaw);
    if (preserveView) {
      const keepYaw = normalizeAngleRad(typeof cameraYaw === 'number' ? cameraYaw : Math.PI);
      cameraYaw = keepYaw;
      cameraTargetYaw = keepYaw;
      playerFacing = normalizeAngleRad(keepYaw + Math.PI);
    } else {
      playerFacing = (typeof opts.facingYaw === 'number') ? normalizeAngleRad(opts.facingYaw) : Math.PI;
    }
    if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.prevFacingYaw = playerFacing;

    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, (window.globalCameraViewMode === 'fps') ? (cameraYaw + Math.PI) : playerFacing, 0);
      playerGroup.visible = true;
    }
    if (noahNpcObj && noahNpcObj.mesh) {
      noahNpcObj.mesh.visible = false;
    }
    if (arkExplorePromptRef) arkExplorePromptRef._requireLeaveZone = false;
  }

  function applyEndingModalCamera() {
    if (!camera) return;
    const arkBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);
    const boarded = Boolean(hs && hs.playerChoice === 'board');
    if (boarded) {
      // 1층 전망 갑판 위: 갑판 난간·노아·빗속 골짜기 전경이 내려다보이는 구도
      camera.position.set(-4.6, arkDeckWalkY + 3.2, ARK_CENTER.z + 0.6);
      camera.lookAt(0.4, arkBaseY + 1.9, 14.0);
    } else {
      // 방주 아래: 빗속 웅장한 방주 정면 와이드 구도
      camera.position.set(-7.5, arkBaseY + 6.4, ARK_CENTER.z + 23.5);
      camera.lookAt(ARK_CENTER.x, arkBaseY + 3.2, ARK_CENTER.z + 1.5);
    }
  }

  function startNoahHiddenEndingCutscene(choice = 'board') {
    if (!hs) return;
    hs.playerChoice = (choice === 'stay') ? 'stay' : 'board';
    hs.phase = 'ending_cutscene';
    hs.cutsceneTimer = 0;
    hs.cutsceneDone = false;
    hs.careSpeechTimer = 0;
    hs.cutsceneRainStarted = Boolean(hs.boardedAnimalKinds && hs.boardedAnimalKinds.size >= BOARDING_ANIMAL_SPECS.length);
    hs.atmosphereStage = hs.cutsceneRainStarted ? 4 : 3;
    window.noahHiddenCutsceneActive = true;
    hideAllHiddenWorldLabels();
    if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();
    const ctxBtn = document.getElementById('context-action-btn');
    if (ctxBtn) ctxBtn.classList.add('hidden');
    const navEl = document.getElementById('miracle-mini-nav');
    if (navEl) navEl.classList.add('hidden');
    updateNoahHiddenHudUI();
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);

    // 아직 방주에 오르지 않은 동물 쌍이 있으면 컷신 전반부에 동일 순서·간격 큐로 마저 태움
    let hasRem = false;
    boardingAnimalPairs.forEach((bp, i) => {
      if (bp.state !== 'boarded') {
        hasRem = true;
        if (bp.state === 'waiting') {
          const prev = (i > 0) ? boardingAnimalPairs[i - 1] : null;
          const minGap = prev ? getAnimalMinGap(prev, bp) : 0;
          bp.pathDist = prev
            ? Math.max(0, (prev.pathDist || 0) - minGap - 1.5)
            : Math.max(bp.pathDist || 0, ANIMAL_S_RAMP_FOOT - 16);
          bp.state = 'approaching';
        }
        bp.maleMesh.visible = true;
        bp.femaleMesh.visible = true;
      }
    });
    hs.cutsceneHadRemainingAnimals = hasRem;
    hs._cutAnimalsDoneAt = hasRem ? null : 0.20;
    if (!hs.cutsceneHadRemainingAnimals && !hs.cutsceneRainStarted) {
      hs.cutsceneRainStarted = true;
      hs.atmosphereStage = 4;
    }

    if (hs.playerChoice === 'board') {
      hs._cutPlayerStartX = playerPos.x;
      hs._cutPlayerStartZ = playerPos.z;
      if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.visible = true;
    } else {
      const watchZ = ARK_CENTER.z + 13.8;
      const watchX = -4.8;
      const watchY = getNoahHiddenGroundHeight(watchX, watchZ);
      playerPos.set(watchX, watchY, watchZ);
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.position.set(watchX, watchY, watchZ);
        playerGroup.rotation.set(0, Math.PI, 0);
        playerGroup.visible = true;
      }
    }

    // 흰 비둘기 한 쌍 스폰 (방주 안으로 날아드는 마지막 새 한 쌍)
    boardingDoves.forEach(dv => { if (dv.mesh && dv.mesh.parent) dv.mesh.parent.remove(dv.mesh); });
    boardingDoves = [];
    const arkBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);
    [
      { sx: 7.4, sy: arkBaseY + 6.4, sz: ARK_CENTER.z + 18.5, tx: -0.45, delay: 0.25 },
      { sx: 8.8, sy: arkBaseY + 6.9, sz: ARK_CENTER.z + 19.6, tx: 0.45, delay: 0.45 }
    ].forEach((dv, idx) => {
      const m = createLowPolyDoveMesh(0.95);
      m.position.set(dv.sx, dv.sy, dv.sz);
      worldGroup.add(m);
      boardingDoves.push({
        mesh: m,
        sx: dv.sx,
        sy: dv.sy,
        sz: dv.sz,
        tx: dv.tx,
        ty: arkBaseY + 3.05,
        tz: ARK_CENTER.z + 4.85,
        delay: dv.delay,
        phase: idx * 1.3
      });
    });

    if (noahNpcObj && noahNpcObj.mesh) {
      noahNpcObj._cutStartX = noahNpcObj.mesh.position.x;
      noahNpcObj._cutStartZ = noahNpcObj.mesh.position.z;
    }
    familyMembers.forEach(fm => {
      if (fm.mesh) {
        fm._cutStartX = fm.mesh.position.x;
        fm._cutStartZ = fm.mesh.position.z;
      }
    });

    playSfx('dove');
  }

  function updateVillagersFrame(dt, now) {
    const rainStarted = Boolean(hs && hs.atmosphereStage >= 4);
    villagerNpcs.forEach(v => {
      if (!v || !v.mesh) return;
      if (rainStarted && v.shelterState === 'idle' && Array.isArray(v.shelterWaypoints) && v.shelterWaypoints.length > 0) {
        v.shelterState = 'running';
        v.shelterWpIdx = 0;
        if (v.label) v.label.style.opacity = '0';
      }

      if (v.shelterState === 'inside') {
        v.mesh.visible = false;
        if (v.label) v.label.style.opacity = '0';
        return;
      }

      if (v.shelterState === 'running') {
        const wps = v.shelterWaypoints;
        const wp = wps[Math.min(v.shelterWpIdx, wps.length - 1)];
        const dx = wp.x - v.x;
        const dz = wp.z - v.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const step = Math.min(dist, dt * 4.35);
          v.x += (dx / dist) * step;
          v.z += (dz / dist) * step;
          v.y = getNoahHiddenGroundHeight(v.x, v.z);
          v.mesh.position.set(v.x, v.y, v.z);
          const runYaw = Math.atan2(dx, dz);
          v.mesh.rotation.y = lerpAngle(v.mesh.rotation.y, runYaw, dt * 10);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(v.mesh, { isMoving: true, speed: 4.4, lArmX: -1.05, rArmX: -1.05 }, dt);
          }
        } else {
          v.shelterWpIdx++;
          if (v.shelterWpIdx >= wps.length) {
            v.shelterState = 'inside';
            v.mesh.visible = false;
          }
        }
        if (v.label) v.label.style.opacity = '0';
        return;
      }

      const d = Math.hypot(playerPos.x - v.x, playerPos.z - v.z);
      const dNoahV = (noahNpcObj && hs && hs.phase === 'warn_village')
        ? Math.hypot(noahNpcObj.x - v.x, noahNpcObj.z - v.z)
        : 999;
      if (dNoahV < 5.5) {
        const ty = Math.atan2(noahNpcObj.x - v.x, noahNpcObj.z - v.z);
        v.mesh.rotation.y = lerpAngle(v.mesh.rotation.y, ty, dt * 6);
      } else if (d < 6.0) {
        const ty = Math.atan2(playerPos.x - v.x, playerPos.z - v.z);
        v.mesh.rotation.y = lerpAngle(v.mesh.rotation.y, ty, dt * 5);
      } else {
        const homeYaw = Math.atan2(v.lookAt[0] - v.x, v.lookAt[1] - v.z);
        v.mesh.rotation.y = lerpAngle(v.mesh.rotation.y, homeYaw, dt * 2.5);
      }

      let animOpts = { isMoving: false, speed: 0 };
      const pulse = Math.sin(now * 0.0045 + v.phase);
      if (v.reaction === 'curious') {
        animOpts.rArmX = -1.15 + pulse * 0.12;
        v.mesh.position.y = v.y + Math.max(0, Math.sin(now * 0.005 + v.phase)) * 0.12;
      } else if (v.reaction === 'mock') {
        animOpts.lArmZ = -0.38;
        animOpts.rArmZ = 0.38;
        v.mesh.position.y = v.y + Math.abs(pulse) * 0.08;
      } else if (v.reaction === 'thoughtful') {
        animOpts.rArmX = -0.24;
        animOpts.rElbowX = -0.16;
      }
      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(v.mesh, animOpts, dt);
      }
      if (v.reaction === 'doubt' && v.mesh.userData && v.mesh.userData.head) {
        v.mesh.userData.head.rotation.y = pulse * 0.28;
      } else if (v.reaction === 'thoughtful' && v.mesh.userData && v.mesh.userData.head) {
        v.mesh.userData.head.rotation.x = 0.12 + pulse * 0.10;
      }
      if (v.label) {
        updateWorldLabelPos(v.label, v.mesh.position, d < 22 && !window.noahHiddenCutsceneActive, v.labelYOffset || 2.64, 10);
      }
    });
  }

  function updateNoahHiddenCutsceneFrame(dt, now) {
    const endingModalEl = document.getElementById('noah-hidden-ending-modal');
    if (hs && hs.phase === 'ending_cutscene' && hs.cutsceneDone && endingModalEl && !endingModalEl.classList.contains('hidden')) {
      updateNoahHiddenAtmosphere(dt, now, hs.atmosphereStage);
      updateVillagersFrame(dt, now);
      syncNoahHiddenMp3BgmThrottled(now);
      applyEndingModalCamera();
      return true;
    }
    if (!window.noahHiddenCutsceneActive || !hs) return false;
    syncNoahHiddenMp3BgmThrottled(now);
    hs.cutsceneTimer += dt;
    const t = hs.cutsceneTimer;
    const arkBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);

    // 1) 미탑승 동물 쌍 마저 탑승 (경사로를 거쳐 깊은 방주 내부까지 순서·간격 엄수 입장)
    for (let i = 0; i < boardingAnimalPairs.length; i++) {
      const bp = boardingAnimalPairs[i];
      if (bp.state === 'boarded' || !bp.maleMesh || !bp.femaleMesh) continue;
      const prev = (i > 0) ? boardingAnimalPairs[i - 1] : null;
      let maxAllowedS = ANIMAL_S_TOTAL;
      if (prev && prev.state !== 'boarded') {
        maxAllowedS = Math.min(maxAllowedS, (prev.pathDist || 0) - getAnimalMinGap(prev, bp));
      }
      const prevS = bp.pathDist || 0;
      const cutSpd = (prevS >= ANIMAL_S_RAMP_FOOT - 1.0) ? 7.2 : 12.5;
      bp.pathDist = Math.max(prevS, Math.min(maxAllowedS, prevS + cutSpd * dt));
      const actualSpd = (dt > 1e-4) ? ((bp.pathDist - prevS) / dt) : 0;
      const pt = sampleAnimalPathAt(bp.pathDist);
      bp.centerX = pt.x;
      bp.centerZ = pt.z;
      bp.dirX = pt.dirX;
      bp.dirZ = pt.dirZ;
      const perpX = -pt.dirZ, perpZ = pt.dirX;
      const mx = pt.x - perpX * bp.pairSpread * 0.5, mz = pt.z - perpZ * bp.pairSpread * 0.5;
      const fx = pt.x + perpX * bp.pairSpread * 0.5, fz = pt.z + perpZ * bp.pairSpread * 0.5;
      const baseYM = getNoahHiddenGroundHeight(mx, mz) + pt.rampLift;
      const baseYF = getNoahHiddenGroundHeight(fx, fz) + pt.rampLift;
      const giraffeDuck = (bp.kind === 'giraffe' && pt.z < ARK_CENTER.z + 7.2)
        ? smoothstep(ARK_CENTER.z + 7.2, ARK_CENTER.z + 5.4, pt.z) * 0.56
        : 0;
      const mHop = animateNoahHiddenQuadruped(bp.maleMesh, actualSpd, dt, now, 0, giraffeDuck);
      const fHop = animateNoahHiddenQuadruped(bp.femaleMesh, actualSpd, dt, now, 0.38, giraffeDuck * 0.72);
      bp.maleMesh.position.set(mx, baseYM + mHop, mz);
      bp.femaleMesh.position.set(fx, baseYF + fHop, fz);
      const cutYaw = Math.atan2(pt.dirX, pt.dirZ);
      bp.maleMesh.rotation.set(0, cutYaw, 0);
      bp.femaleMesh.rotation.set(0, cutYaw, 0);
      if (bp.pathDist >= ANIMAL_S_TOTAL - 0.05) {
        bp.maleMesh.visible = false;
        bp.femaleMesh.visible = false;
        bp.state = 'boarded';
        if (hs.boardedAnimalKinds) hs.boardedAnimalKinds.add(bp.kind);
      }
    }

    const allCutBoarded = boardingAnimalPairs.every(bp => bp.state === 'boarded');
    if (allCutBoarded && hs._cutAnimalsDoneAt === null) {
      hs._cutAnimalsDoneAt = t;
    }

    // 동물 7쌍이 모두 들어간 뒤에야 비가 내리기 시작!
    if (!hs.cutsceneRainStarted && allCutBoarded) {
      hs.cutsceneRainStarted = true;
      hs.atmosphereStage = 4;
      if (typeof playSfx === 'function') playSfx('thunder');
    }

    const famBaseDelay = (hs._cutAnimalsDoneAt !== null) ? (hs._cutAnimalsDoneAt + 0.25) : 9999;
    const playerDelay = famBaseDelay + 1.25;
    const noahDelay = famBaseDelay + 2.55;
    const doorCloseStart = noahDelay + 2.25;
    const cutsceneEndAt = doorCloseStart + 1.25;

    // 2) 흰 비둘기 한 쌍 방주 입구로 비행
    const doveBaseDelay = hs.cutsceneHadRemainingAnimals ? 1.8 : 0.3;
    boardingDoves.forEach(dv => {
      if (!dv.mesh) return;
      const lt = Math.max(0, Math.min(1, (t - (doveBaseDelay + dv.delay)) / 2.3));
      const arcY = Math.sin(lt * Math.PI) * 1.1;
      const cx = THREE.MathUtils.lerp(dv.sx, dv.tx, lt);
      const cy = THREE.MathUtils.lerp(dv.sy, dv.ty, lt) + arcY;
      const cz = THREE.MathUtils.lerp(dv.sz, dv.tz, lt);
      dv.mesh.position.set(cx, cy, cz);
      dv.mesh.lookAt(dv.tx, dv.ty, dv.tz - 1.5);
      if (dv.mesh.userData && dv.mesh.userData.wingL && dv.mesh.userData.wingR) {
        const flap = Math.sin(now * 0.022 + dv.phase) * 0.62;
        dv.mesh.userData.wingL.rotation.z = flap;
        dv.mesh.userData.wingR.rotation.z = -flap;
      }
      if (lt >= 0.98) dv.mesh.visible = false;
    });

    // 3) 가족 7명 먼저 경사로를 올라 방주로 입장 (노아는 밖에서 가족과 동물들을 챙긴 뒤 마지막에 입장!)
    familyMembers.forEach((fm, idx) => {
      if (!fm.mesh) return;
      const localT = Math.max(0, Math.min(1, (t - (famBaseDelay + fm.boardDelay)) / 2.25));
      const startX = fm._cutStartX !== undefined ? fm._cutStartX : fm.readyPos[0];
      const startZ = fm._cutStartZ !== undefined ? fm._cutStartZ : fm.readyPos[1];
      const targetX = (idx % 3 - 1) * 0.55;
      const targetZ = ARK_CENTER.z + 1.4;
      const curX = THREE.MathUtils.lerp(startX, targetX, localT);
      const curZ = THREE.MathUtils.lerp(startZ, targetZ, localT);
      const rampLift = (curZ < ARK_CENTER.z + 11.2) ? Math.max(0, Math.min(1.05, ((ARK_CENTER.z + 11.2) - curZ) / 6.2 * 1.05)) : 0;
      const curY = getNoahHiddenGroundHeight(curX, curZ) + rampLift;
      fm.mesh.position.set(curX, curY, curZ);
      if (localT > 0.01) {
        fm.mesh.rotation.set(0, Math.atan2(ARK_CENTER.x - curX, ARK_CENTER.z - curZ), 0);
      } else {
        fm.mesh.rotation.set(0, Math.atan2(0 - curX, (ARK_CENTER.z + 8) - curZ), 0);
      }
      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: localT > 0.01 && localT < 0.98, speed: 2.6 }, dt);
      }
      if (localT >= 0.98) fm.mesh.visible = false;
    });

    // 3-5) 플레이어 선택('board') 시 가족 뒤를 따라 방주 안쪽 홀로 탑승 연출 (순수 Y축 회전 유지!)
    if (hs.playerChoice === 'board' && typeof playerGroup !== 'undefined' && playerGroup) {
      const pLocalT = Math.max(0, Math.min(1, (t - playerDelay) / 2.05));
      const psx = hs._cutPlayerStartX !== undefined ? hs._cutPlayerStartX : 0.8;
      const psz = hs._cutPlayerStartZ !== undefined ? hs._cutPlayerStartZ : (ARK_CENTER.z + 12.0);
      const curX = THREE.MathUtils.lerp(psx, 0.35, pLocalT);
      const curZ = THREE.MathUtils.lerp(psz, ARK_CENTER.z + 1.4, pLocalT);
      const rampLift = (curZ < ARK_CENTER.z + 11.2) ? Math.max(0, Math.min(1.05, ((ARK_CENTER.z + 11.2) - curZ) / 6.2 * 1.05)) : 0;
      const curY = getNoahHiddenGroundHeight(curX, curZ) + rampLift;
      playerPos.set(curX, curY, curZ);
      playerGroup.position.set(curX, curY, curZ);
      const pBoardYaw = Math.atan2(ARK_CENTER.x - curX, ARK_CENTER.z - curZ);
      playerFacing = pBoardYaw;
      playerGroup.rotation.set(0, pBoardYaw, 0);
      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(playerGroup, { isMoving: pLocalT > 0.01 && pLocalT < 0.98, speed: 2.7 }, dt);
      }
      if (pLocalT >= 0.98) playerGroup.visible = false;
    }

    // 4) 노아는 마지막까지 방주 밖에서 동물·가족을 배웅하며 챙긴 뒤 가장 마지막에 탑승
    if (noahNpcObj && noahNpcObj.mesh) {
      const noahStartX = noahNpcObj._cutStartX !== undefined ? noahNpcObj._cutStartX : NOAH_CARE_POS.x;
      const noahStartZ = noahNpcObj._cutStartZ !== undefined ? noahNpcObj._cutStartZ : NOAH_CARE_POS.z;
      const noahLocalT = Math.max(0, Math.min(1, (t - noahDelay) / 2.35));
      const curX = THREE.MathUtils.lerp(noahStartX, 0, noahLocalT);
      const curZ = THREE.MathUtils.lerp(noahStartZ, ARK_CENTER.z + 1.4, noahLocalT);
      const rampLift = (curZ < ARK_CENTER.z + 11.2) ? Math.max(0, Math.min(1.05, ((ARK_CENTER.z + 11.2) - curZ) / 6.2 * 1.05)) : 0;
      const curY = getNoahHiddenGroundHeight(curX, curZ) + rampLift;
      noahNpcObj.mesh.position.set(curX, curY, curZ);
      if (noahLocalT <= 0.01) {
        noahNpcObj.mesh.rotation.set(0, Math.atan2(0 - curX, (ARK_CENTER.z + 12.2) - curZ), 0);
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(noahNpcObj.mesh, {
            isMoving: false,
            speed: 0,
            lArmX: -1.18 + Math.sin(now * 0.008) * 0.24,
            lElbowX: -0.34,
            rArmX: -0.48
          }, dt);
        }
      } else {
        noahNpcObj.mesh.rotation.set(0, Math.atan2(ARK_CENTER.x - curX, (ARK_CENTER.z + 3.5) - curZ), 0);
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(noahNpcObj.mesh, { isMoving: noahLocalT < 0.98, speed: 2.4 }, dt);
        }
      }
      if (noahLocalT >= 0.98) noahNpcObj.mesh.visible = false;
    }

    // 5) 모두 탑승 후 방주 쌍여닫이 문 닫힘 연출 + 문 충돌벽 활성화
    if (arkDoorLPivot && arkDoorRPivot) {
      const closeT = Math.max(0, Math.min(1, (t - doorCloseStart) / 1.0));
      const easeClose = closeT * closeT * (3 - 2 * closeT);
      arkDoorLPivot.rotation.y = THREE.MathUtils.lerp(-1.78, 0, easeClose);
      arkDoorRPivot.rotation.y = THREE.MathUtils.lerp(1.78, 0, easeClose);
      if (arkDoorClosedCollider && easeClose >= 0.45) {
        arkDoorClosedCollider.minX = ARK_CENTER.x - 2.55;
        arkDoorClosedCollider.maxX = ARK_CENTER.x + 2.55;
        arkDoorClosedCollider.minZ = ARK_CENTER.z + 4.75;
        arkDoorClosedCollider.maxZ = ARK_CENTER.z + 5.35;
      }
    }

    // 완성된 방주를 웅장하게 비추는 시네마틱 카메라
    const camBlend = Math.min(1, t / Math.max(4.5, cutsceneEndAt - 0.3));
    const camX = THREE.MathUtils.lerp(10.5, -8.5, camBlend);
    const camY = arkBaseY + THREE.MathUtils.lerp(4.6, 7.4, camBlend);
    const camZ = ARK_CENTER.z + THREE.MathUtils.lerp(19.5, 23.5, camBlend);
    camera.position.set(camX, camY, camZ);
    camera.lookAt(ARK_CENTER.x, arkBaseY + THREE.MathUtils.lerp(2.4, 3.8, camBlend), ARK_CENTER.z + 3.5);

    updateNoahHiddenAtmosphere(dt, now, hs.atmosphereStage);
    updateVillagersFrame(dt, now);

    if (t >= cutsceneEndAt && !hs.cutsceneDone) {
      hs.cutsceneDone = true;
      window.noahHiddenCutsceneActive = false;
      if (hs.playerChoice === 'board') {
        placePlayerAndNoahOnArkDeck();
      } else {
        placePlayerBelowArk();
      }
      openNoahHiddenEndingModal();
    }
    return true;
  }

  function openNoahHiddenEndingModal() {
    if (hs && !hs.endedRecorded) {
      hs.endedRecorded = true;
      if (typeof window.recordHiddenStageClear === 'function') {
        window.recordHiddenStageClear('noah');
      }
    }
    const boarded = Boolean(hs && hs.playerChoice === 'board');
    applyEndingModalCamera();
    const exploreBtn = document.getElementById('noah-hidden-explore-btn');
    if (exploreBtn) {
      exploreBtn.textContent = boarded ? '🛶 방주 위 둘러보기' : '🏔️ 방주 아래 둘러보기';
    }
    const modal = document.getElementById('noah-hidden-ending-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') {
      window.syncOverlayModalBodyClass();
    }
    const endMsgEl = document.getElementById('noah-hidden-ending-msg');
    const endMsgText = '💛 "노아는 사람들이 믿지 않아도 하나님의 말씀을 전하고 순종했어요. 우리도 하나님의 말씀을 소중히 여기고 전할 수 있어요."';
    if (endMsgEl && window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.start === 'function') {
      window.MiracleAnimaleseTyper.start(endMsgEl, endMsgText, NOAH_HIDDEN_ANIMALESE_PROFILES.ending);
    } else if (endMsgEl) {
      endMsgEl.textContent = endMsgText;
    }
    playSfx('win');
  }

  window.closeNoahHiddenEndingToExplore = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('noah-hidden-ending-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    if (hs) {
      hs.phase = 'free_explore';
      if (hs.playerChoice === 'board') {
        currentMapRectBounds = {
          minX: ARK_CENTER.x - 12.1,
          maxX: ARK_CENTER.x + 12.1,
          minZ: ARK_CENTER.z + 1.50,
          maxZ: ARK_CENTER.z + 4.55
        };
        cameraTargetYaw = Math.PI;
        cameraYaw = Math.PI;
        placePlayerAndNoahOnArkDeck();
        if (typeof showToast === 'function') showToast('🛶 방주 갑판 위에서 비 내리는 세상을 바라보세요! (난간 밖으로 떨어지지 않아요)');
      } else {
        currentMapRectBounds = null;
        cameraTargetYaw = 0;
        cameraYaw = 0;
        placePlayerBelowArk({ preserveViewYaw: false });
        if (typeof showToast === 'function') showToast('🏔️ 비 내리는 방주 아래에서 자유롭게 세상을 둘러보세요!');
      }
    }
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    updateNoahHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
  };

  window.restartNoahHiddenStage = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('noah-hidden-ending-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    window.startNoahHiddenStage();
  };

  window.exitNoahHiddenToWorldMap = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('noah-hidden-ending-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    if (typeof openScreen === 'function') openScreen('screen-map');
  };

  // -----------------------------------------------------------------------
  // 11. 매 프레임 업데이트
  // -----------------------------------------------------------------------
  function updateNoahHiddenStageFrame(dt, now) {
    if (!hs) return;

    // 방주 1층 갑판 위 탐험 중 떨어짐 방지 안전 클램프 + 건설 중 미완성 공간·허공 진입 이중 차단 가드
    if (hs.phase === 'free_explore' && hs.playerChoice === 'board' && typeof playerPos !== 'undefined' && playerPos) {
      playerPos.x = Math.max(ARK_CENTER.x - 12.1, Math.min(ARK_CENTER.x + 12.1, playerPos.x));
      playerPos.z = Math.max(ARK_CENTER.z + 1.50, Math.min(ARK_CENTER.z + 4.55, playerPos.z));
      if (playerPos.y < arkDeckWalkY) {
        playerPos.y = arkDeckWalkY;
        playerVelY = 0;
        isGrounded = true;
      }
    } else if (!window.__ep4LadderState && !window.noahHiddenCutsceneActive && typeof playerPos !== 'undefined' && playerPos) {
      const guardBaseY = getNoahHiddenGroundHeight(ARK_CENTER.x, ARK_CENTER.z);
      const guardDeliv = getTotalDelivered();
      const inOpenHallAtStage3 = (
        guardDeliv === 3 &&
        Math.abs(playerPos.x - ARK_CENTER.x) <= 2.58 &&
        playerPos.y <= guardBaseY + 4.1
      );
      if (
        guardDeliv < 4 &&
        !inOpenHallAtStage3 &&
        playerPos.y > guardBaseY + 2.2 &&
        playerPos.x > ARK_CENTER.x - 15.8 && playerPos.x < ARK_CENTER.x + 15.8 &&
        playerPos.z > ARK_CENTER.z - 5.3 && playerPos.z < ARK_CENTER.z + 5.15
      ) {
        playerPos.z = ARK_CENTER.z + 5.65;
        const supY = (typeof getSupportHeight === 'function')
          ? getSupportHeight(playerPos.x, playerPos.z, playerPos.y)
          : getNoahHiddenGroundHeight(playerPos.x, playerPos.z);
        if (playerPos.y < supY) playerPos.y = supY;
        playerVelY = Math.min(0, playerVelY);
      } else if (
        guardDeliv >= 4 &&
        hs.phase !== 'free_explore' &&
        playerPos.y >= guardBaseY + 5.2 &&
        playerPos.z <= ARK_CENTER.z + 5.15
      ) {
        playerPos.x = Math.max(ARK_CENTER.x - 12.55, Math.min(ARK_CENTER.x + 12.55, playerPos.x));
        playerPos.z = Math.max(ARK_CENTER.z + 1.38, playerPos.z);
      }
    }

    // 1) 하늘·빗방울·홍수 수면·조명 보간 + 개울 물결·갈대배 + BGM 동기화 + 쿨다운 + 침수 안전 보정
    updateNoahHiddenAtmosphere(dt, now, hs.atmosphereStage);
    syncNoahHiddenMp3BgmThrottled(now);
    if (hs.actionCooldown > 0) hs.actionCooldown = Math.max(0, hs.actionCooldown - dt);
    if (hs.floodWarnCooldown > 0) hs.floodWarnCooldown = Math.max(0, hs.floodWarnCooldown - dt);

    if (
      hs.atmosphereStage >= 4 &&
      hs.playerChoice !== 'board' &&
      !window.noahHiddenCutsceneActive &&
      typeof playerPos !== 'undefined' &&
      playerPos
    ) {
      if (playerPos.z > RAIN_VILLAGE_BLOCK_MAX_Z) {
        playerPos.z = RAIN_VILLAGE_BLOCK_MAX_Z;
        const safeGroundY = getNoahHiddenGroundHeight(playerPos.x, playerPos.z);
        if (playerPos.y < safeGroundY) playerPos.y = safeGroundY;
        if (hs.floodWarnCooldown <= 0 && typeof showToast === 'function') {
          hs.floodWarnCooldown = 3.0;
          showToast('🌧️ 비가 내리기 시작해 마을 쪽으로는 내려갈 수 없어요! 방주 언덕 위 안전한 곳에 머물러 주세요.');
        }
      }
    }

    if (hs.phase === 'free_explore' && hs.playerChoice !== 'board' && typeof playerPos !== 'undefined' && playerPos) {
      const floorH = getNoahHiddenGroundHeight(playerPos.x, playerPos.z);
      const waterDepth = (hs.floodWaterY || -0.55) - floorH;
      if (waterDepth <= 1.05 || playerPos.z < -16) {
        hs.lastSafeDryPos = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
      } else if (waterDepth > 1.25) {
        const backTarget = hs.lastSafeDryPos || { x: 0, z: -18 };
        const dxB = backTarget.x - playerPos.x;
        const dzB = backTarget.z - playerPos.z;
        const dB = Math.hypot(dxB, dzB);
        if (dB > 0.05) {
          playerPos.x += (dxB / dB) * Math.min(dB, 0.75);
          playerPos.z += (dzB / dB) * Math.min(dB, 0.75);
        } else {
          playerPos.z -= 0.75;
        }
        playerPos.y = Math.max(playerPos.y, getNoahHiddenGroundHeight(playerPos.x, playerPos.z));
        if (hs.floodWarnCooldown <= 0 && typeof showToast === 'function') {
          hs.floodWarnCooldown = 3.2;
          showToast('🌊 빗물이 깊게 차올라 더 아래로 내려갈 수 없어요!');
        }
      }
    }
    if (noahCarryAnchor) {
      const hideCarryWhileActing = Boolean(
        (typeof playerChopAnimTimer !== 'undefined' && playerChopAnimTimer > 0) ||
        (typeof window !== 'undefined' && window.__ep4LadderState)
      );
      noahCarryAnchor.visible = !hideCarryWhileActing;
    }

    const ripplesSubmerged = Boolean(hs.floodWaterY > 0.15);
    streamRipples.forEach(sr => {
      sr.x += dt * sr.speed;
      if (sr.x > 88) sr.x = -118;
      sr.mesh.visible = !ripplesSubmerged;
      if (!ripplesSubmerged) {
        const yCur = getStreamSurfaceY(sr.x);
        const yAhead = getStreamSurfaceY(sr.x + 1.2);
        sr.mesh.position.set(sr.x, yCur + 0.05, getStreamCenterZ(sr.x) + sr.zOff);
        sr.mesh.rotation.z = Math.atan2(yAhead - yCur, 1.2);
      }
    });
    streamBoats.forEach(sb => {
      const bob = Math.sin(now * 0.0024 + sb.phase);
      sb.mesh.position.y = sb.baseY + bob * 0.045;
      sb.mesh.rotation.z = Math.sin(now * 0.0019 + sb.phase) * 0.045;
      sb.mesh.rotation.x = Math.cos(now * 0.0016 + sb.phase) * 0.025;
    });
    updateNoahWaterInteraction(dt);

    // 벌목 나무 흔들림 복원 & 22초 재생성
    hiddenWoodNodes.forEach(nd => {
      if (nd._shakeTimer > 0) {
        nd._shakeTimer -= dt;
        if (nd._shakeTimer <= 0 && nd.mesh) {
          nd.mesh.scale.set(nd.baseScaleX, nd.baseScaleY, nd.baseScaleZ);
        }
      }
      if (nd.depleted) {
        nd.respawnTimer -= dt;
        if (nd.respawnTimer <= 0) {
          nd.depleted = false;
          nd.hp = nd.maxHp;
          if (nd.mesh) {
            nd.mesh.visible = true;
            nd.mesh.scale.set(nd.baseScaleX, nd.baseScaleY, nd.baseScaleZ);
          }
          if (nd.collider && nd.savedBounds) {
            nd.collider.minX = nd.savedBounds.minX;
            nd.collider.maxX = nd.savedBounds.maxX;
            nd.collider.minZ = nd.savedBounds.minZ;
            nd.collider.maxZ = nd.savedBounds.maxZ;
          }
        }
      }
    });

    // 2) 파티클 버스트 갱신
    for (let i = hiddenBursts.length - 1; i >= 0; i--) {
      const b = hiddenBursts[i];
      b.life -= dt;
      if (b.noGravity) {
        b.vx *= Math.max(0, 1 - dt * 1.4);
        b.vz *= Math.max(0, 1 - dt * 1.4);
        b.mesh.rotation.y += dt * 3.5;
      } else {
        b.vy -= 12 * dt;
        b.mesh.rotation.x += dt * 4;
      }
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.life <= 0) {
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        hiddenBursts.splice(i, 1);
      }
    }

    // 2-5) 5단계: 동물 7쌍 동쪽 완만한 구릉 너머 길에서 순서를 지켜(1D 호길이 큐) 암수 한 쌍씩 도착 -> 방주 내부 입장 AI
    let greetingAnimalPair = null;
    let nearestApproachingPair = null;
    if (hs.phase === 'animals_boarding' && boardingAnimalPairs.length > 0) {
      for (let i = 0; i < boardingAnimalPairs.length; i++) {
        const bp = boardingAnimalPairs[i];
        const prev = (i > 0) ? boardingAnimalPairs[i - 1] : null;
        const minGap = prev ? getAnimalMinGap(prev, bp) : 0;

        if (bp.state === 'waiting') {
          const canRelease = !prev || prev.state === 'boarded' || (prev.state !== 'waiting' && (prev.pathDist || 0) >= minGap + 1.2);
          if (canRelease) {
            bp.state = 'approaching';
            bp.pathDist = 0;
            bp.maleMesh.visible = true;
            bp.femaleMesh.visible = true;
          }
        }
        if (bp.state === 'waiting' || bp.state === 'boarded') {
          if (bp.label) bp.label.style.opacity = '0';
          continue;
        }

        let maxAllowedS = ANIMAL_S_TOTAL;
        if (prev && prev.state !== 'boarded') {
          maxAllowedS = Math.min(maxAllowedS, (prev.pathDist || 0) - minGap);
        }

        let actualSpeed = 0;
        const prevClearedRamp = !prev || prev.state === 'boarded' || (prev.pathDist || 0) >= ANIMAL_S_RAMP_FOOT + minGap + 1.0;

        if (bp.state === 'approaching') {
          const desiredSpd = bp.speed * (bp.centerX > 22 ? 1.55 : 1.0);
          const capS = Math.min(maxAllowedS, ANIMAL_S_RAMP_FOOT);
          const prevS = bp.pathDist || 0;
          bp.pathDist = Math.max(prevS, Math.min(capS, prevS + desiredSpd * dt));
          actualSpeed = (dt > 1e-4) ? ((bp.pathDist - prevS) / dt) : 0;

          if (bp.pathDist >= ANIMAL_S_RAMP_FOOT - 0.05 && prevClearedRamp) {
            bp.pathDist = ANIMAL_S_RAMP_FOOT;
            bp.state = 'greeting_noah';
            bp.greetTimer = 1.15;
            actualSpeed = 0;
            hs.careSpeechText = bp.careLine;
            hs.careSpeechTimer = 2.6;
            playSfx('rescue');
            const greetPt = sampleAnimalPathAt(ANIMAL_S_RAMP_FOOT);
            spawnCareSparkles(greetPt.x, getNoahHiddenGroundHeight(greetPt.x, greetPt.z) + 0.5, greetPt.z, 6);
            if (typeof showToast === 'function') showToast(bp.careLine);
          }
          if (!nearestApproachingPair) nearestApproachingPair = bp;
        } else if (bp.state === 'greeting_noah') {
          bp.greetTimer -= dt;
          greetingAnimalPair = bp;
          actualSpeed = 0;
          if (bp.greetTimer <= 0) {
            bp.state = 'climbing_ramp';
          }
        } else if (bp.state === 'climbing_ramp') {
          const desiredSpd = bp.speed * 1.15;
          const prevS = bp.pathDist || 0;
          bp.pathDist = Math.max(prevS, Math.min(maxAllowedS, prevS + desiredSpd * dt));
          actualSpeed = (dt > 1e-4) ? ((bp.pathDist - prevS) / dt) : 0;
          if (bp.pathDist >= ANIMAL_S_TOTAL - 0.05) {
            bp.state = 'boarded';
            bp.maleMesh.visible = false;
            bp.femaleMesh.visible = false;
            if (bp.label) bp.label.style.opacity = '0';
            if (hs.boardedAnimalKinds) hs.boardedAnimalKinds.add(bp.kind);
            const endPt = sampleAnimalPathAt(ANIMAL_S_TOTAL);
            spawnGoldenBurst(endPt.x, getNoahHiddenGroundHeight(endPt.x, endPt.z) + 2.0, endPt.z + 1.0, 6);
            updateNoahHiddenHudUI();
            continue;
          }
        }

        const pt = sampleAnimalPathAt(bp.pathDist);
        bp.centerX = pt.x;
        bp.centerZ = pt.z;
        bp.dirX = pt.dirX;
        bp.dirZ = pt.dirZ;
        const perpX = -pt.dirZ;
        const perpZ = pt.dirX;

        const mx = pt.x - perpX * bp.pairSpread * 0.5;
        const mz = pt.z - perpZ * bp.pairSpread * 0.5;
        const fx = pt.x + perpX * bp.pairSpread * 0.5;
        const fz = pt.z + perpZ * bp.pairSpread * 0.5;
        const baseYM = getNoahHiddenGroundHeight(mx, mz) + pt.rampLift;
        const baseYF = getNoahHiddenGroundHeight(fx, fz) + pt.rampLift;
        const giraffeDuck = (bp.kind === 'giraffe' && pt.z < ARK_CENTER.z + 7.2)
          ? smoothstep(ARK_CENTER.z + 7.2, ARK_CENTER.z + 5.4, pt.z) * 0.56
          : 0;
        const mHop = animateNoahHiddenQuadruped(bp.maleMesh, actualSpeed, dt, now, 0, giraffeDuck);
        const fHop = animateNoahHiddenQuadruped(bp.femaleMesh, actualSpeed, dt, now, 0.38, giraffeDuck * 0.72);

        bp.maleMesh.position.set(mx, baseYM + mHop, mz);
        bp.femaleMesh.position.set(fx, baseYF + fHop, fz);

        if (bp.state === 'greeting_noah' && noahNpcObj) {
          const lookTargetX = THREE.MathUtils.lerp(pt.x, noahNpcObj.x, 0.35);
          const lookTargetZ = noahNpcObj.z;
          bp.maleMesh.rotation.set(0, Math.atan2(lookTargetX - mx, lookTargetZ - mz), 0);
          bp.femaleMesh.rotation.set(0, Math.atan2(lookTargetX - fx, lookTargetZ - fz), 0);
        } else {
          const faceYaw = Math.atan2(pt.dirX, pt.dirZ);
          bp.maleMesh.rotation.set(0, faceYaw, 0);
          bp.femaleMesh.rotation.set(0, faceYaw, 0);
        }

        if (bp.label && bp.state !== 'boarded') {
          const cY = (baseYM + baseYF) * 0.5;
          bp.labelPos.set(bp.centerX, cY, bp.centerZ);
          const pd = Math.hypot(playerPos.x - bp.centerX, playerPos.z - bp.centerZ);
          updateWorldLabelPos(bp.label, bp.labelPos, pd < 58 && !window.noahHiddenCutsceneActive, bp.labelYOffset, 8);
        }
      }

      // 플레이어와 이동 중인 동물 쌍 사이 부드러운 측면 밀어내기 (겹침 방지)
      if (typeof playerPos !== 'undefined' && playerPos && !window.noahHiddenCutsceneActive) {
        for (let i = 0; i < boardingAnimalPairs.length; i++) {
          const bp = boardingAnimalPairs[i];
          if (bp.state === 'waiting' || bp.state === 'boarded' || !bp.maleMesh || !bp.femaleMesh) continue;
          const minDist = (bp.bodyRadius || 0.78) + 0.58;
          const meshes = [bp.maleMesh, bp.femaleMesh];
          for (let m = 0; m < meshes.length; m++) {
            const am = meshes[m];
            if (!am.visible) continue;
            const dx = playerPos.x - am.position.x;
            const dz = playerPos.z - am.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < minDist) {
              const need = (minDist - dist) + 0.06;
              let pushX, pushZ;
              if (dist > 0.08) {
                pushX = dx / dist;
                pushZ = dz / dist;
              } else {
                const pLen = Math.hypot(bp.dirX || -1, bp.dirZ || 0) || 1;
                pushX = -(bp.dirZ || 0) / pLen;
                pushZ = (bp.dirX || -1) / pLen;
              }
              const tx = Math.max(-WORLD_LIMIT + 1, Math.min(WORLD_LIMIT - 1, playerPos.x + pushX * need));
              const tz = Math.max(-WORLD_LIMIT + 1, Math.min(WORLD_LIMIT - 1, playerPos.z + pushZ * need));
              if (typeof canMoveTo !== 'function' || canMoveTo(tx, playerPos.z, playerPos.y, true)) playerPos.x = tx;
              if (typeof canMoveTo !== 'function' || canMoveTo(playerPos.x, tz, playerPos.y, true)) playerPos.z = tz;
              const supY = (typeof getSupportHeight === 'function')
                ? getSupportHeight(playerPos.x, playerPos.z, playerPos.y)
                : getNoahHiddenGroundHeight(playerPos.x, playerPos.z);
              if (playerPos.y < supY) playerPos.y = supY;
            }
          }
        }
      }

      if (hs.boardedAnimalKinds && hs.boardedAnimalKinds.size >= BOARDING_ANIMAL_SPECS.length) {
        hs.phase = 'family_ready';
        hs.atmosphereStage = 4;
        if (typeof playerPos !== 'undefined' && playerPos && playerPos.z > RAIN_VILLAGE_BLOCK_MAX_Z) {
          const safeX = Math.max(-12, Math.min(12, playerPos.x));
          const safeZ = -12.0;
          const safeY = getNoahHiddenGroundHeight(safeX, safeZ);
          playerPos.set(safeX, safeY, safeZ);
          if (typeof playerGroup !== 'undefined' && playerGroup) {
            playerGroup.position.set(safeX, safeY, safeZ);
          }
          if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        }
        hs.careSpeechTimer = 0;
        if (noahCareSpeechEl) noahCareSpeechEl.style.opacity = '0';
        playSfx('thunder');
        playSfx('dove');
        if (typeof showToast === 'function') showToast('🌧️ 동물 7쌍이 암수 한 쌍씩 모두 방주에 오르자 비가 내리기 시작했어요! 노아 어르신께 인사하세요.');
        if (typeof updateStageHUD === 'function') updateStageHUD();
      }
    }

    // 3) 노아 & 가족 & 양 떼 & 마을 주민 애니메이션
    let activeVillageTourStop = null;
    let activeVillageTourVillager = null;
    const isVillageFollowDialogOpen = Boolean(typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
    const isVillageFollowDialogBlocked = Boolean(
      isVillageFollowDialogOpen ||
      (typeof miracleDialogState !== 'undefined' && miracleDialogState && (performance.now() - (miracleDialogState.lastClosedAt || 0)) < 950)
    );

    if (noahNpcObj && noahNpcObj.mesh) {
      let noahMoving = false;
      let warnSpeechText = '';
      const dNoahBefore = Math.hypot(playerPos.x - noahNpcObj.x, playerPos.z - noahNpcObj.z);
      const playerInFollowRange = (dNoahBefore <= NOAH_FOLLOW_RADIUS);

      if (hs.phase === 'warn_village') {
        activeVillageTourStop = NOAH_VILLAGE_TOUR_STOPS[hs.noahTourIdx] || null;
        if (activeVillageTourStop) {
          activeVillageTourVillager = villagerNpcs.find(v => v.id === activeVillageTourStop.villagerId) || null;
        }
        if (hs.noahTourState === 'walking' && activeVillageTourStop) {
          if (playerInFollowRange && !isVillageFollowDialogOpen && !window.noahHiddenCutsceneActive) {
            const wps = activeVillageTourStop.waypoints;
            const wp = wps[Math.min(hs.noahTourWpIdx || 0, wps.length - 1)];
            if (wp) {
              const dxW = wp[0] - noahNpcObj.mesh.position.x;
              const dzW = wp[1] - noahNpcObj.mesh.position.z;
              const distW = Math.hypot(dxW, dzW);
              if (distW > 0.28) {
                const step = Math.min(distW, dt * 4.2);
                const nx = noahNpcObj.mesh.position.x + (dxW / distW) * step;
                const nz = noahNpcObj.mesh.position.z + (dzW / distW) * step;
                noahNpcObj.mesh.position.set(nx, getNoahWalkHeight(nx, nz), nz);
                noahNpcObj.x = nx;
                noahNpcObj.z = nz;
                noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, Math.atan2(dxW, dzW), dt * 8);
                noahMoving = true;
              } else {
                hs.noahTourWpIdx = (hs.noahTourWpIdx || 0) + 1;
                if (hs.noahTourWpIdx >= wps.length) {
                  hs.noahTourState = 'arrived';
                  hs.noahArriveTimer = 0;
                }
              }
            }
          } else if (!playerInFollowRange) {
            warnSpeechText = '이쪽으로 가까이 따라오렴!';
          }
        } else if (hs.noahTourState === 'arrived' && activeVillageTourStop && activeVillageTourVillager) {
          if (playerInFollowRange) {
            warnSpeechText = activeVillageTourStop.preachLine;
            if (!isVillageFollowDialogBlocked && !window.noahHiddenCutsceneActive && !hs.talkedVillagerIds.has(activeVillageTourVillager.id)) {
              hs.noahArriveTimer = (hs.noahArriveTimer || 0) + dt;
              if (hs.noahArriveTimer >= 0.65) {
                hs.noahArriveTimer = 0;
                handleVillagerTalk(activeVillageTourVillager);
              }
            }
          } else {
            hs.noahArriveTimer = 0;
            warnSpeechText = '내 곁으로 가까이 오면 주민들의 반응을 들을 수 있단다!';
          }
        }
      } else if (hs.phase === 'report_noah' && hs.noahReturningToArk && !window.noahHiddenCutsceneActive) {
        const wps = NOAH_RETURN_ARK_WAYPOINTS;
        const wp = wps[Math.min(hs.noahReturnWpIdx || 0, wps.length - 1)];
        if (wp) {
          const dxR = wp[0] - noahNpcObj.mesh.position.x;
          const dzR = wp[1] - noahNpcObj.mesh.position.z;
          const distR = Math.hypot(dxR, dzR);
          if (distR > 0.30) {
            const playerCloserToArk = (playerPos.z < noahNpcObj.z - 2.0);
            const retSpeed = playerCloserToArk ? 7.6 : 5.8;
            const step = Math.min(distR, dt * retSpeed);
            const nx = noahNpcObj.mesh.position.x + (dxR / distR) * step;
            const nz = noahNpcObj.mesh.position.z + (dzR / distR) * step;
            noahNpcObj.mesh.position.set(nx, getNoahWalkHeight(nx, nz), nz);
            noahNpcObj.x = nx;
            noahNpcObj.z = nz;
            noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, Math.atan2(dxR, dzR), dt * 8);
            noahMoving = true;
            const curRetPct = computeNoahReturnProgressPct();
            if (curRetPct !== hs._lastReturnHudPct) {
              hs._lastReturnHudPct = curRetPct;
              updateNoahHiddenHudUI();
            }
          } else {
            hs.noahReturnWpIdx = (hs.noahReturnWpIdx || 0) + 1;
            if (hs.noahReturnWpIdx >= wps.length) {
              hs.noahReturningToArk = false;
              hs._lastReturnHudPct = 100;
              noahNpcObj.mesh.rotation.y = 0.35;
              updateNoahHiddenHudUI();
              if (typeof updateStageHUD === 'function') updateStageHUD();
              if (typeof showToast === 'function') showToast('🏔️ 노아 어르신이 방주 앞에 도착했어요! 노아 어르신과 이야기를 나누세요.');
            }
          }
        }
      } else if (hs.phase === 'animals_boarding' || hs.phase === 'family_ready') {
        const dxN = NOAH_CARE_POS.x - noahNpcObj.mesh.position.x;
        const dzN = NOAH_CARE_POS.z - noahNpcObj.mesh.position.z;
        const distN = Math.hypot(dxN, dzN);
        if (distN > 0.14) {
          const step = Math.min(distN, dt * 2.8);
          noahNpcObj.mesh.position.x += (dxN / distN) * step;
          noahNpcObj.mesh.position.z += (dzN / distN) * step;
          noahNpcObj.mesh.position.y = getNoahHiddenGroundHeight(noahNpcObj.mesh.position.x, noahNpcObj.mesh.position.z);
          noahNpcObj.x = noahNpcObj.mesh.position.x;
          noahNpcObj.z = noahNpcObj.mesh.position.z;
          const moveYaw = Math.atan2(dxN, dzN);
          noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, moveYaw, dt * 7);
          noahMoving = true;
        }
      }

      const dNoah = Math.hypot(playerPos.x - noahNpcObj.x, playerPos.z - noahNpcObj.z);
      const focusAnimal = greetingAnimalPair || nearestApproachingPair;
      let noahAnim = { isMoving: noahMoving, speed: noahMoving ? (hs.phase === 'warn_village' ? 4.2 : 2.8) : 0, rArmX: -0.26, rElbowX: -0.14 };

      if (!noahMoving) {
        if (hs.phase === 'warn_village') {
          if (hs.noahTourState === 'walking' && dNoah > NOAH_FOLLOW_RADIUS) {
            const pYaw = Math.atan2(playerPos.x - noahNpcObj.x, playerPos.z - noahNpcObj.z);
            noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, pYaw, dt * 6);
            noahAnim = {
              isMoving: false,
              speed: 0,
              lArmX: -1.12 + Math.sin(now * 0.008) * 0.20,
              lElbowX: -0.32,
              rArmX: -0.26,
              rElbowX: -0.14
            };
          } else if (hs.noahTourState === 'arrived' && activeVillageTourVillager) {
            const vYaw = Math.atan2(activeVillageTourVillager.x - noahNpcObj.x, activeVillageTourVillager.z - noahNpcObj.z);
            noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, vYaw, dt * 7);
            noahAnim = {
              isMoving: false,
              speed: 0,
              lArmX: -0.95 + Math.sin(now * 0.007) * 0.18,
              lElbowX: -0.28,
              rArmX: -0.32,
              rElbowX: -0.16
            };
          }
        } else if (hs.phase === 'animals_boarding' && focusAnimal) {
          const targetYaw = Math.atan2(focusAnimal.centerX - noahNpcObj.x, focusAnimal.centerZ - noahNpcObj.z);
          noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, targetYaw, dt * 6);
          const careWave = Math.sin(now * 0.008) * 0.24;
          noahAnim = {
            isMoving: false,
            speed: 0,
            lArmX: greetingAnimalPair ? (-1.28 + careWave) : (-0.92 + careWave * 0.6),
            lElbowX: -0.35,
            rArmX: -0.52,
            rElbowX: -0.18
          };
          if (noahNpcObj.mesh.userData && noahNpcObj.mesh.userData.head) {
            noahNpcObj.mesh.userData.head.rotation.x = 0.14 + Math.sin(now * 0.006) * 0.08;
          }
        } else if (hs.phase === 'build_ark' && dNoah >= 5.5) {
          const arkYaw = Math.atan2(ARK_CENTER.x - noahNpcObj.x, ARK_CENTER.z - noahNpcObj.z);
          noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, arkYaw, dt * 4);
          noahAnim = {
            isMoving: false,
            speed: 0,
            rArmX: -0.66 + Math.sin(now * 0.005) * 0.16,
            rElbowX: -0.22,
            lArmX: -0.52 + Math.sin(now * 0.004 + 1.0) * 0.14,
            lElbowX: -0.30
          };
        } else if (dNoah < 7.5) {
          const targetYaw = Math.atan2(playerPos.x - noahNpcObj.x, playerPos.z - noahNpcObj.z);
          noahNpcObj.mesh.rotation.y = lerpAngle(noahNpcObj.mesh.rotation.y, targetYaw, dt * 5);
        }
      }

      if (noahFollowRingMesh && noahFollowRingMat) {
        const showFollowRing = Boolean(hs.phase === 'warn_village' && activeVillageTourStop && !window.noahHiddenCutsceneActive);
        noahFollowRingMesh.visible = showFollowRing;
        if (showFollowRing) {
          noahFollowRingMesh.position.set(noahNpcObj.x, noahNpcObj.mesh.position.y + 0.09, noahNpcObj.z);
          const inRad = (dNoah <= NOAH_FOLLOW_RADIUS);
          noahFollowRingMat.color.setHex(inRad ? 0x34d399 : 0xf59e0b);
          noahFollowRingMat.opacity = inRad ? 0.54 : (0.36 + Math.abs(Math.sin(now * 0.006)) * 0.32);
        }
      }

      if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
        window.applyMiracleNpcLimbAnimation(noahNpcObj.mesh, noahAnim, dt);
      }
      if (noahNpcObj.label) {
        updateWorldLabelPos(noahNpcObj.label, noahNpcObj.mesh.position, dNoah < 28 && !window.noahHiddenCutsceneActive, noahNpcObj.labelYOffset || 2.86, 10);
      }
      if (noahCareSpeechEl) {
        if (hs.phase === 'warn_village' && warnSpeechText && !isVillageFollowDialogOpen && !window.noahHiddenCutsceneActive) {
          if (noahCareSpeechEl.textContent !== warnSpeechText) {
            noahCareSpeechEl.textContent = warnSpeechText;
          }
          updateWorldLabelPos(noahCareSpeechEl, noahNpcObj.mesh.position, dNoah < 30, noahNpcObj.labelYOffset || 2.86, 38);
        } else if (hs.careSpeechTimer > 0 && hs.phase === 'animals_boarding' && !window.noahHiddenCutsceneActive) {
          hs.careSpeechTimer -= dt;
          if (noahCareSpeechEl.textContent !== hs.careSpeechText) {
            noahCareSpeechEl.textContent = hs.careSpeechText;
          }
          updateWorldLabelPos(noahCareSpeechEl, noahNpcObj.mesh.position, dNoah < 30, noahNpcObj.labelYOffset || 2.86, 38);
        } else {
          noahCareSpeechEl.style.opacity = '0';
        }
      }
    }

    if (hs.familyBoostTimer > 0) hs.familyBoostTimer = Math.max(0, hs.familyBoostTimer - dt);

    familyMembers.forEach((fm, idx) => {
      if (!fm.mesh || !fm.mesh.visible) return;
      if (hs.phase === 'animals_boarding' || hs.phase === 'family_ready') {
        if (fm.toolMesh) fm.toolMesh.visible = false;
        const tx = fm.readyPos[0], tz = fm.readyPos[1];
        const ty = getNoahHiddenGroundHeight(tx, tz);
        const dx = tx - fm.mesh.position.x, dz = tz - fm.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const step = Math.min(dist, dt * 3.4);
          fm.mesh.position.x += (dx / dist) * step;
          fm.mesh.position.z += (dz / dist) * step;
          fm.mesh.position.y = getNoahHiddenGroundHeight(fm.mesh.position.x, fm.mesh.position.z);
          fm.mesh.rotation.set(0, Math.atan2(tx - fm.mesh.position.x, tz - fm.mesh.position.z), 0);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: true, speed: 3.4 }, dt);
          }
        } else {
          fm.mesh.position.y = ty;
          if (hs.phase === 'animals_boarding') {
            fm.mesh.rotation.set(0, Math.atan2(0 - fm.mesh.position.x, (ARK_CENTER.z + 11.5) - fm.mesh.position.z), 0);
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              const cheer = (greetingAnimalPair && idx % 2 === 0) ? (-1.45 + Math.sin(now * 0.008 + idx) * 0.22) : undefined;
              window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: false, speed: 0, rArmX: cheer }, dt);
            }
          } else {
            fm.mesh.rotation.set(0, Math.atan2(ARK_CENTER.x - fm.mesh.position.x, ARK_CENTER.z - fm.mesh.position.z), 0);
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: false, speed: 0 }, dt);
            }
          }
        }
      } else if (hs.phase === 'build_ark') {
        if (fm.toolMesh) fm.toolMesh.visible = true;
        const speedMult = (hs.familyBoostTimer > 0) ? 1.45 : (isArkMaterialsReady() ? 1.18 : 0.95);
        if (fm.role === 'carry') {
          if (fm.carryPause > 0) {
            fm.carryPause = Math.max(0, fm.carryPause - dt);
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(fm.mesh, {
                isMoving: false,
                speed: 0,
                lArmX: -0.82,
                rArmX: -0.82,
                lElbowX: -0.72,
                rElbowX: -0.72
              }, dt);
            }
          } else {
            const tgt = (fm.carryDir > 0) ? fm.carryB : fm.carryA;
            const dx = tgt[0] - fm.mesh.position.x;
            const dz = tgt[1] - fm.mesh.position.z;
            const dist = Math.hypot(dx, dz);
            const carrySpd = 2.4 * speedMult;
            if (dist > 0.24) {
              const step = Math.min(dist, dt * carrySpd);
              fm.mesh.position.x += (dx / dist) * step;
              fm.mesh.position.z += (dz / dist) * step;
              fm.mesh.position.y = getNoahHiddenGroundHeight(fm.mesh.position.x, fm.mesh.position.z);
              fm.mesh.rotation.y = lerpAngle(fm.mesh.rotation.y, Math.atan2(dx, dz), dt * 7);
              if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
                window.applyMiracleNpcLimbAnimation(fm.mesh, {
                  isMoving: true,
                  speed: carrySpd,
                  lArmX: -0.82,
                  rArmX: -0.82,
                  lElbowX: -0.72,
                  rElbowX: -0.72
                }, dt);
              }
            } else {
              fm.carryDir = -(fm.carryDir || 1);
              fm.carryPause = 0.55;
            }
          }
        } else {
          const tx = fm.buildPos[0], tz = fm.buildPos[1];
          const dx = tx - fm.mesh.position.x, dz = tz - fm.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.22) {
            const step = Math.min(dist, dt * 3.2);
            fm.mesh.position.x += (dx / dist) * step;
            fm.mesh.position.z += (dz / dist) * step;
            fm.mesh.position.y = getNoahHiddenGroundHeight(fm.mesh.position.x, fm.mesh.position.z);
            fm.mesh.rotation.y = lerpAngle(fm.mesh.rotation.y, Math.atan2(dx, dz), dt * 7);
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: true, speed: 3.2 }, dt);
            }
          } else {
            fm.mesh.position.y = getNoahHiddenGroundHeight(fm.mesh.position.x, fm.mesh.position.z);
            const lookYaw = Math.atan2(fm.buildLookAt[0] - fm.mesh.position.x, fm.buildLookAt[1] - fm.mesh.position.z);
            fm.mesh.rotation.y = lerpAngle(fm.mesh.rotation.y, lookYaw, dt * 7);

            let workAnim = { isMoving: false, speed: 0 };
            if (fm.role === 'hammer') {
              const ph = ((now * 0.0068 * speedMult) + idx * 1.15) % (Math.PI * 2);
              const u = ph / (Math.PI * 2);
              const rArmX = (u < 0.35)
                ? (-0.65 - (u / 0.35) * 1.38)
                : ((u < 0.58)
                  ? (-2.03 + ((u - 0.35) / 0.23) * 1.51)
                  : (-0.52 - ((u - 0.58) / 0.42) * 0.13));
              workAnim = { isMoving: false, speed: 0, rArmX, rElbowX: -0.46, lArmX: -0.38, lElbowX: -0.24 };
              fm.fxTimer = (fm.fxTimer || 0) - dt;
              if (fm.fxTimer <= 0) {
                fm.fxTimer = 1.35 / speedMult;
                if (typeof playerPos !== 'undefined' && playerPos && Math.hypot(playerPos.x - fm.mesh.position.x, playerPos.z - fm.mesh.position.z) < 45) {
                  spawnWoodChipParticles(fm.buildLookAt[0], fm.mesh.position.y + 1.05, fm.buildLookAt[1], '#b45309', 2);
                }
              }
            } else if (fm.role === 'saw') {
              const s = Math.sin(now * 0.0115 * speedMult + idx);
              workAnim = {
                isMoving: false,
                speed: 0,
                rArmX: -0.96 + s * 0.42,
                rElbowX: -0.55 - s * 0.34,
                lArmX: -0.68,
                lElbowX: -0.36
              };
              fm.fxTimer = (fm.fxTimer || 0) - dt;
              if (fm.fxTimer <= 0) {
                fm.fxTimer = 1.55 / speedMult;
                if (typeof playerPos !== 'undefined' && playerPos && Math.hypot(playerPos.x - fm.mesh.position.x, playerPos.z - fm.mesh.position.z) < 45) {
                  spawnWoodChipParticles(fm.buildLookAt[0], fm.mesh.position.y + 1.0, fm.buildLookAt[1], '#eab308', 2);
                }
              }
            } else if (fm.role === 'brush') {
              const s = Math.sin(now * 0.0078 * speedMult + idx);
              workAnim = {
                isMoving: false,
                speed: 0,
                rArmX: -1.12 + s * 0.48,
                rElbowX: -0.34,
                lArmX: -0.36,
                lElbowX: -0.24
              };
            }
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(fm.mesh, workAnim, dt);
            }
          }
        }
      } else {
        if (fm.toolMesh) fm.toolMesh.visible = false;
        const wx = fm.workPos[0], wz = fm.workPos[1];
        const dx = wx - fm.mesh.position.x, dz = wz - fm.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const step = Math.min(dist, dt * 3.0);
          fm.mesh.position.x += (dx / dist) * step;
          fm.mesh.position.z += (dz / dist) * step;
          fm.mesh.position.y = getNoahHiddenGroundHeight(fm.mesh.position.x, fm.mesh.position.z);
          fm.mesh.rotation.y = lerpAngle(fm.mesh.rotation.y, Math.atan2(dx, dz), dt * 6);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: true, speed: 3.0 }, dt);
          }
        } else {
          fm.mesh.position.y = getNoahHiddenGroundHeight(fm.mesh.position.x, fm.mesh.position.z);
          fm.mesh.rotation.y = lerpAngle(fm.mesh.rotation.y, Math.atan2(ARK_CENTER.x - fm.mesh.position.x, ARK_CENTER.z - fm.mesh.position.z), dt * 4);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(fm.mesh, { isMoving: false, speed: 0 }, dt);
          }
        }
      }
    });

    // 마을 주민 반응 · 비 올 때 집 대피 애니메이션 + 라벨
    updateVillagersFrame(dt, now);

    signpostLabels.forEach(sl => {
      const sd = Math.hypot(playerPos.x - sl.x, playerPos.z - sl.z);
      updateWorldLabelPos(sl.label, sl.pos, sd < 20 && !window.noahHiddenCutsceneActive, sl.labelYOffset || 0.65, 6);
    });

    // 양 떼 풀 뜯기
    wanderingSheep.forEach(s => {
      s.mesh.position.y = getNoahHiddenGroundHeight(s.mesh.position.x, s.mesh.position.z) + Math.abs(Math.sin(now * 0.004 + s.phase)) * 0.05;
    });

    // 자재·도구 / 방주 건설 안내 / 사다리 라벨 / 정리 지점 링 애니메이션 & 라벨
    if (workbenchObj) {
      const showHint = Boolean(hs.phase === 'build_ark' && isArkMaterialsReady());
      workbenchObj.ring.visible = showHint;
      workbenchObj.ring.rotation.z = now * 0.002;
      if (workbenchObj.label) {
        const wd = Math.hypot(playerPos.x - workbenchObj.x, playerPos.z - workbenchObj.z);
        updateWorldLabelPos(workbenchObj.label, workbenchObj.pos, Boolean(showHint && wd < 30 && !window.noahHiddenCutsceneActive), workbenchObj.labelYOffset || 0.45, 6);
      }
    }

    const activeTier = (hs.phase === 'build_ark' && isArkMaterialsReady() && !hs.scaffoldDismantled)
      ? getArkBuildTierInfo(getTotalDelivered()).tier
      : 0;
    arkLadderLabels.forEach(ll => {
      if (!ll || !ll.label) return;
      const showTier = (activeTier === 2 && ll.tier === 'mid') || (activeTier === 3 && ll.tier === 'top');
      const ld = Math.hypot(playerPos.x - ll.x, playerPos.z - ll.z);
      updateWorldLabelPos(ll.label, ll.pos, Boolean(showTier && ld < 34 && !window.noahHiddenCutsceneActive), ll.labelYOffset || 0.35, 6);
    });

    pickupObjects.forEach(p => {
      if (!p.collected && p.mesh && p.mesh.visible) {
        p.propMesh.position.y = 0.28 + Math.sin(now * 0.004 + p.x) * 0.08;
        p.propMesh.rotation.y += dt * 1.1;
        p.ring.visible = (hs.phase === 'build_ark' && (hs.deliveredTools + hs.bagTools) < 3);
        const pd = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
        if (p.label) updateWorldLabelPos(p.label, p.mesh.position, hs.phase === 'build_ark' && pd < 28 && !window.noahHiddenCutsceneActive, p.labelYOffset || 1.38, 6);
      }
    });

    cleanupSpots.forEach(c => {
      if (!c.cleaned && c.mesh && c.mesh.visible) {
        const cd = Math.hypot(playerPos.x - c.x, playerPos.z - c.z);
        if (c.label) updateWorldLabelPos(c.label, c.mesh.position, hs.phase === 'final_prep' && cd < 26 && !window.noahHiddenCutsceneActive, c.labelYOffset || 1.35, 6);
      }
    });

    // 4) 방향 가이드 화살표 & 상단 미니 내비게이터 & 빛기둥
    const guideTarget = getActiveGuideTarget();
    if (guideTarget && typeof updateMiracleMiniNavigatorUI === 'function') {
      const dx = guideTarget.x - playerPos.x;
      const dz = guideTarget.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const targetAngle = Math.atan2(dx, dz);
      const deg = ((targetAngle - (typeof cameraYaw === 'number' ? cameraYaw : 0) + Math.PI) * 180 / Math.PI);
      updateMiracleMiniNavigatorUI({
        visible: true,
        deg,
        label: guideTarget.label,
        distText: `${Math.max(0, Math.round(dist))}m`
      });
      if (guideArrowGroup && guideArrowGroup.visible) {
        guideArrowGroup.rotation.y = targetAngle - playerFacing;
      }
    } else if (typeof updateMiracleMiniNavigatorUI === 'function') {
      updateMiracleMiniNavigatorUI({ visible: false });
    }

    if (beaconPulseTimer > 0 && hiddenBeaconGrp && guideTarget) {
      beaconPulseTimer -= dt;
      hiddenBeaconGrp.position.set(guideTarget.x, getNoahHiddenGroundHeight(guideTarget.x, guideTarget.z), guideTarget.z);
      hiddenBeaconGrp.visible = true;
      const fade = Math.min(1, beaconPulseTimer);
      if (hiddenBeaconCoreMat) hiddenBeaconCoreMat.opacity = 0.45 * fade;
      if (hiddenBeaconOuterMat) hiddenBeaconOuterMat.opacity = 0.18 * fade;
    } else if (hiddenBeaconGrp) {
      hiddenBeaconGrp.visible = false;
    }

    // 5) 근접 자동 인터랙션 & 우측 컨텍스트 액션 버튼
    const ctxBtn = document.getElementById('context-action-btn');
    const dialogBlocked = Boolean(
      (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) ||
      (typeof miracleDialogState !== 'undefined' && miracleDialogState && (performance.now() - (miracleDialogState.lastClosedAt || 0)) < 950)
    );

    let bestAction = null;
    if (noahNpcObj && noahNpcObj.mesh && noahNpcObj.mesh.visible) {
      const dn = Math.hypot(playerPos.x - noahNpcObj.x, playerPos.z - noahNpcObj.z);
      if (dn < 3.4) {
        bestAction = {
          id: 'noah',
          dist: dn,
          btnLabel: '🧔🏻 노아와 대화하기',
          autoTrigger: (
            hs.phase === 'meet_noah' ||
            hs.phase === 'check_ark_progress' ||
            (hs.phase === 'report_noah' && !hs.noahReturningToArk) ||
            hs.phase === 'family_ready'
          ),
          ref: noahNpcObj,
          run: handleNoahConversation
        };
      } else if (noahNpcObj._requireLeaveZone && dn > 4.6) {
        noahNpcObj._requireLeaveZone = false;
      }
    }

    if (hs.phase === 'build_ark') {
      const needHits = hs.arkHammerHitsPerStep || 3;
      const hammerHits = hs.arkHammerHits || 0;
      const materialsReady = isArkMaterialsReady();
      const arkRange = isPlayerInArkHammerRange();
      if (materialsReady && arkRange.ok) {
        const elev = evaluateArkHammerElevation(arkRange, getTotalDelivered());
        bestAction = {
          id: 'ark_hammer',
          dist: arkRange.onLadder ? 0.5 : (arkRange.dist || 1.5),
          btnLabel: !elev.ok
            ? elev.btnLabel
            : (arkRange.onTopDeck
                ? `🏔️🔨 방주 맨 위 지붕 망치질 (${hammerHits}/${needHits})`
                : (arkRange.onLadder
                    ? `🪜🔨 사다리·비계 위 망치질 (${hammerHits}/${needHits})`
                    : `🔨 방주 망치질하기 (${hammerHits}/${needHits})`)),
          autoTrigger: false,
          run: handleHammerArk
        };
      } else {
        if ((hs.deliveredTools + hs.bagTools) < 3) {
          pickupObjects.forEach(p => {
            if (p.collected) return;
            const dp = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
            if (dp < 3.2 && (!bestAction || dp < bestAction.dist)) {
              bestAction = {
                id: p.id,
                dist: dp,
                btnLabel: `${p.icon} ${p.name} 챙기기`,
                autoTrigger: dp < 2.0,
                run: () => handlePickupItem(p)
              };
            }
          });
        }
        if ((hs.deliveredTimbers + hs.bagWood) < 3) {
          hiddenWoodNodes.forEach(nd => {
            if (nd.depleted) return;
            const dw = Math.hypot(playerPos.x - nd.x, playerPos.z - nd.z);
            const maxD = Math.min(2.65, Math.max(2.05, (nd.hitRadius || 0.7) + 1.45));
            if (dw < maxD && (!bestAction || dw < bestAction.dist)) {
              const doneHits = nd.maxHp - nd.hp;
              bestAction = {
                id: nd.id,
                dist: dw,
                btnLabel: `🪓 나무 도끼질 (${doneHits}/5)`,
                autoTrigger: false,
                run: () => handleChopHiddenTree(nd)
              };
            }
          });
        }
        if (!bestAction && !materialsReady && arkRange.ok) {
          bestAction = {
            id: 'ark_locked',
            dist: arkRange.onLadder ? 0.5 : (arkRange.dist || 1.5),
            btnLabel: `🔒 목재(${hs.bagWood}/3)·도구(${hs.bagTools}/3) 모두 모으기`,
            autoTrigger: false,
            run: handleHammerArk
          };
        }
      }
    } else if (hs.phase === 'warn_village') {
      const dNoahWarn = noahNpcObj ? Math.hypot(playerPos.x - noahNpcObj.x, playerPos.z - noahNpcObj.z) : 99;
      if (
        activeVillageTourVillager &&
        hs.noahTourState === 'arrived' &&
        dNoahWarn <= NOAH_FOLLOW_RADIUS &&
        !hs.talkedVillagerIds.has(activeVillageTourVillager.id)
      ) {
        bestAction = {
          id: activeVillageTourVillager.id,
          dist: dNoahWarn,
          btnLabel: `${activeVillageTourVillager.icon} ${activeVillageTourVillager.name}의 반응 듣기`,
          autoTrigger: false,
          ref: activeVillageTourVillager,
          run: () => handleVillagerTalk(activeVillageTourVillager)
        };
      } else {
        villagerNpcs.forEach(v => {
          if (v.shelterState && v.shelterState !== 'idle') return;
          const dv = Math.hypot(playerPos.x - v.x, playerPos.z - v.z);
          if (dv < 3.2 && !hs.talkedVillagerIds.has(v.id) && !bestAction) {
            bestAction = {
              id: v.id + '_wait_noah',
              dist: dv,
              btnLabel: '🧔🏻 노아 어르신을 따라 함께 오세요',
              autoTrigger: false,
              run: () => {
                if (typeof showToast === 'function') showToast('🚶 노아 어르신 곁으로 가서 함께 와야 주민의 반응을 들을 수 있어요!');
                if (typeof window.locateNoahHiddenTarget === 'function') window.locateNoahHiddenTarget();
              }
            };
          }
        });
      }
    } else if (hs.phase === 'final_prep') {
      cleanupSpots.forEach(c => {
        if (c.cleaned) return;
        const dc = Math.hypot(playerPos.x - c.x, playerPos.z - c.z);
        if (dc < 3.4 && (!bestAction || dc < bestAction.dist)) {
          bestAction = {
            id: c.id,
            dist: dc,
            btnLabel: `🧹 ${c.name}`,
            autoTrigger: dc < 2.15,
            run: () => handleCleanupSpot(c)
          };
        }
      });
    } else if (hs.phase === 'free_explore' && hs.playerChoice !== 'board') {
      const axMin = ARK_CENTER.x - 14.5, axMax = ARK_CENTER.x + 14.5;
      const azMin = ARK_CENTER.z - 5.5,  azMax = ARK_CENTER.z + 11.4;
      const nearX = Math.max(axMin, Math.min(axMax, playerPos.x));
      const nearZ = Math.max(azMin, Math.min(azMax, playerPos.z));
      const dArk = Math.hypot(playerPos.x - nearX, playerPos.z - nearZ);
      if (dArk < 3.4) {
        bestAction = {
          id: 'ark_worldmap_menu',
          dist: dArk,
          btnLabel: '🌍 방주 앞 · 월드맵 / 이동 메뉴',
          autoTrigger: dArk < 2.2,
          ref: arkExplorePromptRef,
          run: openNoahArkExploreReturnDialog
        };
      } else if (arkExplorePromptRef._requireLeaveZone && dArk > 4.6) {
        arkExplorePromptRef._requireLeaveZone = false;
      }
    }

    if (bestAction && !dialogBlocked) {
      targetObject = { triggered: false, pos: playerPos, _runAction: bestAction.run };
      if (ctxBtn) {
        ctxBtn.classList.remove('hidden');
        ctxBtn.textContent = bestAction.btnLabel;
      }
      if (bestAction.autoTrigger && !(bestAction.ref && bestAction.ref._requireLeaveZone)) {
        bestAction.run();
      }
    } else {
      targetObject = null;
      if (ctxBtn) ctxBtn.classList.add('hidden');
    }

    updateNoahHiddenHudUI();
  }

  // -----------------------------------------------------------------------
  // 12. 단계별 OGG/MP3 배경음(기기별 자동 분기 · 2초 크로스페이드 · 음성 덕킹) + 절차적 Web Audio 자동 폴백
  // -----------------------------------------------------------------------
  const NOAH_HIDDEN_BGM_TRACKS = {
    sunny: { basePath: 'assets/music/noah_hidden_01_sunny', maxVol: 0.48 },
    solemn: { basePath: 'assets/music/noah_hidden_02_solemn', maxVol: 0.50 },
    rain_peace: { basePath: 'assets/music/noah_hidden_03_rain_peace', maxVol: 0.52 }
  };

  const _nhBgm = {
    audios: {},
    candidates: {},
    candidateIdx: {},
    failedKeys: new Set(),
    activeKey: null,
    fadeTimer: null,
    fadeProgress: {},
    unlockBound: false,
    bgPaused: false,
    duckScale: 1.0,
    lastSyncMs: 0
  };

  function getDesiredNoahHiddenBgmKey() {
    if (!hs) return 'sunny';
    if (
      hs.atmosphereStage >= 4 ||
      hs.phase === 'family_ready' ||
      hs.phase === 'ending_cutscene' ||
      hs.phase === 'free_explore'
    ) {
      return 'rain_peace';
    }
    if (
      hs.phase === 'report_noah' ||
      hs.phase === 'final_prep' ||
      hs.phase === 'animals_boarding'
    ) {
      return 'solemn';
    }
    return 'sunny';
  }

  function isNoahHiddenVoicePlaying() {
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

  function canPlayNoahHiddenMp3Bgm() {
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (window.__isBuildingOpeningPreview) return false;
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'noah_hidden') return false;
    if (typeof isMenuBgmActive !== 'undefined' && isMenuBgmActive) return false;
    if (typeof bgmEnabled !== 'undefined' && !bgmEnabled) return false;
    if (typeof isPlaying !== 'undefined' && !isPlaying && !window.noahHiddenCutsceneActive) return false;
    return true;
  }

  function getOrCreateNoahHiddenBgmAudio(key) {
    if (_nhBgm.audios[key]) return _nhBgm.audios[key];
    const spec = NOAH_HIDDEN_BGM_TRACKS[key];
    if (!spec) return null;
    const candidates = typeof window.pickOptimalBgmSources === 'function'
      ? window.pickOptimalBgmSources(spec.basePath)
      : [spec.basePath + '.ogg', spec.basePath + '.mp3'];
    _nhBgm.candidates[key] = candidates;
    _nhBgm.candidateIdx[key] = 0;
    const aud = new Audio(candidates[0]);
    aud.loop = true;
    aud.preload = 'auto';
    aud.volume = 0;
    aud.addEventListener('error', () => {
      const list = _nhBgm.candidates[key] || [];
      const nextIdx = (_nhBgm.candidateIdx[key] || 0) + 1;
      if (nextIdx < list.length) {
        _nhBgm.candidateIdx[key] = nextIdx;
        aud.src = list[nextIdx];
        if (_nhBgm.activeKey === key && canPlayNoahHiddenMp3Bgm() && !_nhBgm.bgPaused) {
          try {
            const p = aud.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_) {}
        }
        return;
      }
      _nhBgm.failedKeys.add(key);
      if (_nhBgm.activeKey === key) _nhBgm.activeKey = null;
      if (typeof scheduleNextBgmBeat === 'function' && canPlayNoahHiddenMp3Bgm() && !bgmTimeout) {
        scheduleNextBgmBeat();
      }
    });
    _nhBgm.audios[key] = aud;
    return aud;
  }

  function bindNoahHiddenBgmUnlock() {
    if (_nhBgm.unlockBound || typeof window === 'undefined') return;
    _nhBgm.unlockBound = true;
    const onUnlock = () => {
      if (canPlayNoahHiddenMp3Bgm()) syncNoahHiddenMp3Bgm();
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('touchstart', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
  }

  function clearNoahHiddenBgmFade() {
    if (_nhBgm.fadeTimer) {
      clearInterval(_nhBgm.fadeTimer);
      _nhBgm.fadeTimer = null;
    }
  }

  window.stopNoahHiddenBgmAudio = function (resetTime = false) {
    clearNoahHiddenBgmFade();
    _nhBgm.bgPaused = false;
    Object.keys(_nhBgm.audios).forEach(k => {
      const a = _nhBgm.audios[k];
      if (!a) return;
      try {
        if (!a.paused) a.pause();
        if (resetTime) {
          a.currentTime = 0;
          a.volume = 0;
        }
      } catch (e) {}
    });
    if (resetTime) {
      _nhBgm.activeKey = null;
      _nhBgm.fadeProgress = {};
    }
  };

  window.pauseNoahHiddenBgmForBackground = function () {
    let wasPlaying = false;
    clearNoahHiddenBgmFade();
    Object.keys(_nhBgm.audios).forEach(k => {
      const a = _nhBgm.audios[k];
      if (a && !a.paused) {
        wasPlaying = true;
        try { a.pause(); } catch (e) {}
      }
    });
    if (wasPlaying || (canPlayNoahHiddenMp3Bgm() && _nhBgm.activeKey)) {
      _nhBgm.bgPaused = true;
    }
  };

  window.resumeNoahHiddenBgmFromBackground = function () {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!_nhBgm.bgPaused) return;
    _nhBgm.bgPaused = false;
    if (canPlayNoahHiddenMp3Bgm()) {
      syncNoahHiddenMp3Bgm();
    }
  };

  function syncNoahHiddenMp3Bgm() {
    bindNoahHiddenBgmUnlock();
    if (!canPlayNoahHiddenMp3Bgm()) {
      if (_nhBgm.activeKey || Object.keys(_nhBgm.audios).length > 0) {
        window.stopNoahHiddenBgmAudio(false);
      }
      return false;
    }
    if (typeof window.stopMenuAdventureBgmAudio === 'function') {
      window.stopMenuAdventureBgmAudio(true);
    }

    const targetKey = getDesiredNoahHiddenBgmKey();
    if (_nhBgm.failedKeys.has(targetKey)) {
      return false;
    }
    const targetSpec = NOAH_HIDDEN_BGM_TRACKS[targetKey];
    const targetAudio = getOrCreateNoahHiddenBgmAudio(targetKey);
    if (!targetAudio || !targetSpec) return false;

    const wantDuck = isNoahHiddenVoicePlaying() ? 0.36 : 1.0;
    _nhBgm.duckScale += (wantDuck - _nhBgm.duckScale) * 0.25;

    if (_nhBgm.activeKey === targetKey && !targetAudio.paused) {
      if (!_nhBgm.fadeTimer) {
        targetAudio.volume = Math.max(0, Math.min(1, targetSpec.maxVol * _nhBgm.duckScale));
      }
      return true;
    }

    _nhBgm.activeKey = targetKey;
    clearNoahHiddenBgmFade();

    const startVols = {};
    Object.keys(_nhBgm.audios).forEach(k => {
      const a = _nhBgm.audios[k];
      if (a) startVols[k] = a.volume || 0;
    });

    if (targetAudio.paused) {
      targetAudio.volume = Math.min(startVols[targetKey] || 0, targetSpec.maxVol * _nhBgm.duckScale);
      targetAudio.play().catch(err => console.debug('[Noah Hidden BGM] 터치 후 재생 대기:', err && err.name));
    }

    const FADE_MS = 2000;
    const STEP_MS = 50;
    const TOTAL_STEPS = Math.round(FADE_MS / STEP_MS);
    let step = 0;

    _nhBgm.fadeTimer = setInterval(() => {
      if (!canPlayNoahHiddenMp3Bgm()) {
        window.stopNoahHiddenBgmAudio(false);
        return;
      }
      step++;
      const t = Math.min(1, step / TOTAL_STEPS);
      const duckNow = isNoahHiddenVoicePlaying() ? 0.36 : 1.0;
      _nhBgm.duckScale += (duckNow - _nhBgm.duckScale) * 0.28;

      Object.keys(_nhBgm.audios).forEach(k => {
        const a = _nhBgm.audios[k];
        const sp = NOAH_HIDDEN_BGM_TRACKS[k];
        if (!a || !sp) return;
        if (k === targetKey) {
          const goalVol = sp.maxVol * _nhBgm.duckScale;
          a.volume = Math.max(0, Math.min(1, (startVols[k] || 0) + (goalVol - (startVols[k] || 0)) * t));
        } else if (!a.paused) {
          const nextOut = (startVols[k] || 0) * (1 - t);
          if (nextOut <= 0.005 || t >= 1) {
            a.volume = 0;
            try { a.pause(); } catch (e) {}
          } else {
            a.volume = nextOut;
          }
        }
      });

      if (t >= 1) {
        clearNoahHiddenBgmFade();
      }
    }, STEP_MS);

    return true;
  }

  function syncNoahHiddenMp3BgmThrottled(now) {
    const t = Number(now) || performance.now();
    if (t - (_nhBgm.lastSyncMs || 0) < 120) return;
    _nhBgm.lastSyncMs = t;
    syncNoahHiddenMp3Bgm();
  }

  const BGM_DAY_MELODY = [0, 4, 7, 9, 7, 4, 2, 4, 0, 4, 7, 12, 9, 7, 4, 2];
  const BGM_SOLEMN_MELODY = [0, 3, 7, 5, 3, 2, 0, -2, 0, 3, 7, 10, 8, 7, 5, 3];

  function scheduleNoahHiddenBgmBeat(ctx, step, st, mode, playing, timeRem, toFreq) {
    if (syncNoahHiddenMp3Bgm()) {
      return 700;
    }
    const isSolemn = Boolean(hs && (hs.atmosphereStage >= 4 || hs.phase === 'report_noah' || hs.phase === 'final_prep' || hs.phase === 'animals_boarding' || hs.phase === 'family_ready' || hs.phase === 'ending_cutscene' || hs.phase === 'free_explore'));
    const notes = isSolemn ? BGM_SOLEMN_MELODY : BGM_DAY_MELODY;
    const stepMs = isSolemn ? 540 : 390;
    if (!ctx || !playing) return stepMs;

    const idx = step % notes.length;
    const nowT = ctx.currentTime;
    const dur = (stepMs / 1000) * 1.45;
    const rootMidi = isSolemn ? 57 : 62;
    const freq = toFreq(rootMidi + notes[idx]);

    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = isSolemn ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, nowT);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1450, nowT);
    g.gain.setValueAtTime(0.0005, nowT);
    g.gain.linearRampToValueAtTime(0.032, nowT + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0005, nowT + dur);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(ctx.destination);
    osc.start(nowT);
    osc.stop(nowT + dur + 0.04);

    if (idx % 4 === 0) {
      const bassOsc = ctx.createOscillator();
      const bassG = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(toFreq(rootMidi - 12), nowT);
      bassG.gain.setValueAtTime(0.0005, nowT);
      bassG.gain.linearRampToValueAtTime(0.022, nowT + 0.06);
      bassG.gain.exponentialRampToValueAtTime(0.0005, nowT + dur * 1.8);
      bassOsc.connect(bassG);
      bassG.connect(ctx.destination);
      bassOsc.start(nowT);
      bassOsc.stop(nowT + dur * 1.85);
    }
    return stepMs;
  }

  // -----------------------------------------------------------------------
  // 13. 에피소드 플러그인 등록 및 실행기
  // -----------------------------------------------------------------------
  function cleanupHiddenUiAndState() {
    window.noahHiddenCutsceneActive = false;
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    if (typeof window.stopNoahHiddenBgmAudio === 'function') window.stopNoahHiddenBgmAudio(true);
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    const hudEl = document.getElementById('noah-hidden-ark-hud');
    if (hudEl) hudEl.classList.add('hidden');
    const endEl = document.getElementById('noah-hidden-ending-modal');
    if (endEl) { endEl.classList.add('hidden'); endEl.classList.remove('flex'); }
    const navEl = document.getElementById('miracle-mini-nav');
    if (navEl) navEl.classList.add('hidden');
    const mDlgOv = document.getElementById('miracle-dialog-overlay');
    if (mDlgOv) mDlgOv.classList.add('hidden');
    const mDlg = document.getElementById('miracle-dialog-modal');
    if (mDlg) mDlg.classList.add('hidden');
    if (typeof miracleDialogState !== 'undefined' && miracleDialogState) miracleDialogState.active = false;
    arkLanternLights.forEach(pl => { if (pl.parent) pl.parent.remove(pl); });
    arkLanternLights = [];
    arkLanternGlowMeshes = [];
    forgeEmberMeshes = [];
    hiddenCloudGroups = [];
    hiddenCloudMats = [];
    hiddenRainSystem = null;
    hiddenRainMat = null;
    hiddenSkyBirds = [];
    boardingAnimalPairs = [];
    boardingDoves = [];
    noahCareSpeechEl = null;
    noahFollowRingMesh = null;
    noahFollowRingMat = null;
    arkScaffoldGroup = null;
    arkScaffoldMidGroup = null;
    arkScaffoldTopGroup = null;
    arkAllScaffoldLadders = [];
    arkPhysicsRefs = null;
    arkUnlockedTierMask = { mid: false, top: false };
    arkDeckRailingClosureGroup = null;
    arkDeckPreStage3Gate = null;
    arkLadderLabels = [];
    arkWindowGlowMeshes = [];
    arkTorchFlameMeshes = [];
    arkDoorLPivot = null;
    arkDoorRPivot = null;
    arkDoorClosedCollider = null;
    signpostLabels = [];
    hiddenBeaconGrp = null;
    hiddenFloodWaterMesh = null;
    hiddenStreamWaterMesh = null;
    noahCarryAnchor = null;
    hiddenWoodNodes = [];
    streamRipples = [];
    streamBoats = [];
    clearNoahWaterSplashEffects();
    currentMapRectBounds = null;
    if (typeof window !== 'undefined') {
      window.miracleClimbableLadders = [];
      window.__ep4LadderState = null;
      window.__ep4LadderCooldown = 0;
      window.__ep4SwingToolKind = 'axe';
    }
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.visible = true;
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
  }

  REGISTER_EPISODE('noah_hidden', {
    locked: false,
    avatarIcon: '🛶',
    scripture: NOAH_HIDDEN_SCRIPTURE,
    getBaseGroundHeight: function (x, z) {
      return getNoahHiddenGroundHeight(x, z);
    },
    getPlayerMoveSpeed: function (_st, baseSpeed) {
      if (hs && hs.playerChoice !== 'board' && typeof playerPos !== 'undefined' && playerPos && hs.floodWaterY > playerPos.y + 0.12) {
        return baseSpeed * 0.68;
      }
      if (noahWadeState && noahWadeState.inWater) {
        return baseSpeed * 0.84;
      }
      return baseSpeed;
    },
    getCameraOffsets: function (_st, _dist, _height, isPortrait) {
      if (hs && hs.phase === 'free_explore' && hs.playerChoice === 'board') {
        return { dist: isPortrait ? 8.2 : 7.4, height: isPortrait ? 5.6 : 5.2 };
      }
      return null;
    },
    createHeroMesh: function () {
      return createNoahHiddenHeroMesh();
    },
    buildStage: function () {
      buildNoahHiddenWorld();
    },
    updateStageFrame: function (dt, now) {
      updateNoahHiddenStageFrame(dt, now);
    },
    updateCutsceneFrame: function (dt, now) {
      return updateNoahHiddenCutsceneFrame(dt, now);
    },
    triggerContextAction: function (_st, tgt) {
      if (tgt && typeof tgt._runAction === 'function') {
        tgt._runAction();
      }
    },
    updateHUD: function () {
      updateNoahHiddenHudUI();
    },
    scheduleBgmBeat: function (ctx, step, st, mode, playing, timeRem, toFreq) {
      return scheduleNoahHiddenBgmBeat(ctx, step, st, mode, playing, timeRem, toFreq);
    },
    onCloseScreen: function () {
      cleanupHiddenUiAndState();
    },
    clearState: function () {
      cleanupHiddenUiAndState();
    }
  });

  window.startNoahHiddenStage = function () {
    if (typeof closeEpisodeStageSelectModal === 'function') closeEpisodeStageSelectModal();
    currentEpisode = 'noah_hidden';
    if (typeof openScreen === 'function') openScreen(null);
    const modeToUse = (typeof currentMode !== 'undefined' && currentMode) ? currentMode : 'junior';
    if (typeof startVoxelGame === 'function') {
      startVoxelGame(modeToUse, 1, true);
    }
    const navEl = document.getElementById('miracle-mini-nav');
    if (navEl && !navEl.dataset.noahHiddenClickBound) {
      navEl.addEventListener('click', function () {
        if (currentEpisode === 'noah_hidden') window.locateNoahHiddenTarget();
      });
      navEl.dataset.noahHiddenClickBound = '1';
    }
  };
})();
