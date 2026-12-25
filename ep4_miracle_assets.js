// =========================================================================
// [ep4_miracle_assets.js - 파트 1/3] 에피소드 4 전용 소프트 로우 폴리곤 에셋 & 태양 그림자 엔진
// 1. 실시간 태양 궤도 이동(Dynamic Sun), 태양 플레어 효과 및 그림자 시스템
// 2. 하늘을 나는 작은 새 모델링 추가
// 3. 인체 비례 의복 & 전면 개방형(Open-Front Arch) 다면체 후드·장발 구조
// =========================================================================

window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep4_assets = '1.1.2';

const _miracleDoubleSideMatCache = {};
function matLowPolyDouble(hexColor) {
  if (!_miracleDoubleSideMatCache[hexColor]) {
    const m = new THREE.MeshLambertMaterial({
      color: hexColor,
      flatShading: true,
      side: THREE.DoubleSide
    });
    m.userData = { _cached: true };
    _miracleDoubleSideMatCache[hexColor] = m;
  }
  return _miracleDoubleSideMatCache[hexColor];
}

function markCachedGeo(geo) {
  if (geo) {
    geo.userData = Object.assign(geo.userData || {}, { _cached: true });
  }
  return geo;
}

function createDoubleSideLowPolyMesh(geo, hexColor, x = 0, y = 0, z = 0, castShadow = true) {
  const m = new THREE.Mesh(geo, matLowPolyDouble(hexColor));
  m.position.set(x, y, z);
  if (castShadow) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  return m;
}

function pushTriangle(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}
function pushQuad(arr, a, b, c, d) {
  pushTriangle(arr, a, b, c);
  pushTriangle(arr, a, c, d);
}

function buildBufferGeoFromTriangles(verts) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

// -------------------------------------------------------------------------
// 1. [60fps 부드러운 그림자 + 모바일 최적화] 스마트 거리 컬링 태양 & 렌즈 플레어 시스템
//    - 소프트 로우 폴리곤 다면체 태양 + 시선 각도에 반응하는 화면 렌즈 플레어
//    - 모바일 VRAM 및 셰이더 부하 절감 (512 그림자맵, DPR 1.25 상한, 28m 거리 컬링)
// -------------------------------------------------------------------------
let miracleSunSystem = {
  light: null,
  lightTarget: null,
  sunVisualGroup: null,
  sunCoronaMesh: null,
  sunRaysGroup: null,
  flareGroup: null,
  angle: 0.52,
  angularSpeed: 0.35 / 180.0,
  cullTimer: 0,
  cullEntries: [],
  cullBuilt: false,
  flareEls: null,
  isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (Math.min(window.innerWidth, window.innerHeight) <= 760)
};

const _sunDirVec = new THREE.Vector3();
const _sunCamDirVec = new THREE.Vector3();
const _sunProjVec = new THREE.Vector3();

function ensureMiracleSunFlareOverlay() {
  // 화면 렌즈 플레어 삭제 (레퍼런스 이미지 스타일의 3D 다면체 태양 + 동심 다각형 후광만 유지)
  const stale = document.getElementById('miracle-sun-flare-layer');
  if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
  miracleSunSystem.flareEls = null;
  return null;
}

function updateMiracleSunScreenFlare() {
  // 렌즈 플레어 미사용 (호환성 유지를 위한 빈 훅)
}

function buildMiracleShadowCullCache() {
  miracleSunSystem.cullEntries = [];
  if (!worldGroup) return;

  const isMob = miracleSunSystem.isMobile;

  worldGroup.children.forEach(rootObj => {
    if (!rootObj || rootObj === miracleSunSystem.sunVisualGroup) return;
    if (
      (rootObj.userData && rootObj.userData._isGroundSurface) ||
      (rootObj.isMesh && rootObj.geometry && rootObj.geometry.type === 'PlaneGeometry')
    ) {
      rootObj.traverse(ch => {
        if (ch.isMesh) {
          ch.castShadow = false;
          ch.receiveShadow = true;
        }
      });
      return;
    }

    const shadowMeshes = [];
    rootObj.traverse(ch => {
      if (!ch.isMesh) return;
      if (isMob) {
        const isMainWall = Array.isArray(wallMeshes) && wallMeshes.includes(ch);
        if (!isMainWall) ch.receiveShadow = false;
      }
      if (ch.castShadow) {
        shadowMeshes.push(ch);
      }
    });

    if (shadowMeshes.length > 0) {
      let bounds = null;
      if (typeof THREE !== 'undefined' && typeof THREE.Box3 === 'function') {
        try {
          if (typeof rootObj.updateWorldMatrix === 'function') rootObj.updateWorldMatrix(true, true);
          const box = new THREE.Box3().setFromObject(rootObj);
          if (
            box && box.min && box.max &&
            Number.isFinite(box.min.x) && Number.isFinite(box.max.x) &&
            Number.isFinite(box.min.z) && Number.isFinite(box.max.z) &&
            box.min.x <= box.max.x && box.min.z <= box.max.z
          ) {
            bounds = { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z };
          }
        } catch (e) {}
      }
      miracleSunSystem.cullEntries.push({
        root: rootObj,
        meshes: shadowMeshes,
        bounds,
        active: true
      });
    }
  });

  miracleSunSystem.cullBuilt = true;
}

function updateMiracleShadowDistanceCulling(focusX, focusZ) {
  if (!miracleSunSystem.cullBuilt) {
    buildMiracleShadowCullCache();
  }
  const maxShadowDist = miracleSunSystem.isMobile ? 28.0 : 58.0;
  const entries = miracleSunSystem.cullEntries;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry.root || !entry.root.parent) continue;
    let dist;
    if (entry.bounds) {
      const b = entry.bounds;
      const cx = Math.max(b.minX, Math.min(b.maxX, focusX));
      const cz = Math.max(b.minZ, Math.min(b.maxZ, focusZ));
      dist = Math.hypot(cx - focusX, cz - focusZ);
    } else {
      dist = Math.hypot(entry.root.position.x - focusX, entry.root.position.z - focusZ);
    }
    const shouldCast = dist <= maxShadowDist;

    if (entry.active !== shouldCast) {
      entry.active = shouldCast;
      const mList = entry.meshes;
      for (let j = 0; j < mList.length; j++) {
        mList[j].castShadow = shouldCast;
      }
    }
  }
}

function setupMiracleDynamicSunAndShadows() {
  if (!scene || !renderer) return;

  miracleSunSystem.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (Math.min(window.innerWidth, window.innerHeight) <= 760);
  const isMob = miracleSunSystem.isMobile;
  const perfProf = (typeof window !== 'undefined' && window.GamePerfManager && typeof window.GamePerfManager.getActiveProfile === 'function')
    ? window.GamePerfManager.getActiveProfile()
    : null;

  if (perfProf && typeof window.GamePerfManager.applyToRenderer === 'function') {
    window.GamePerfManager.applyToRenderer(renderer);
  } else {
    // 모바일 가로형 GPU 메모리·프레임 보호를 위해 픽셀 배율을 1.25로 고정 상한 유지
    if (isMob && renderer.setPixelRatio) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    }

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isMob ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }

  let dirLight = window.coreDirLight || null;
  if (!dirLight) {
    scene.traverse(obj => {
      if (obj.isDirectionalLight && !dirLight) dirLight = obj;
    });
  }

  if (!dirLight) {
    dirLight = new THREE.DirectionalLight(0xfff8dc, 0.88);
    scene.add(dirLight);
  }
  if (!window.coreDirLight) {
    window.coreDirLight = dirLight;
  }

  dirLight.color.setHex(0xfff8dc);
  dirLight.intensity = 0.88;
  dirLight.castShadow = true;

  // 모바일/성능 설정 연동 그림자맵 해상도 적용
  const mapRes = perfProf ? perfProf.shadowRes : (isMob ? 512 : 2048);
  if (dirLight.shadow.mapSize.width !== mapRes || dirLight.shadow.mapSize.height !== mapRes) {
    if (dirLight.shadow.map) {
      dirLight.shadow.map.dispose();
      dirLight.shadow.map = null;
    }
    dirLight.shadow.mapSize.width = mapRes;
    dirLight.shadow.mapSize.height = mapRes;
  }
  dirLight.shadow.camera.near = 2.0;
  dirLight.shadow.camera.far = isMob ? 150.0 : 300.0;
  const d = isMob ? 22 : 65;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.00035;
  if (dirLight.shadow.normalBias !== undefined) {
    dirLight.shadow.normalBias = 0.025;
  }
  if (typeof window !== 'undefined' && window.GamePerfManager && typeof window.GamePerfManager.syncShadowBias === 'function') {
    window.GamePerfManager.syncShadowBias(dirLight);
  }
  dirLight.shadow.camera.updateProjectionMatrix();

  if (!miracleSunSystem.lightTarget) {
    miracleSunSystem.lightTarget = new THREE.Object3D();
  }
  if (miracleSunSystem.lightTarget.parent !== scene) {
    scene.add(miracleSunSystem.lightTarget);
  }
  dirLight.target = miracleSunSystem.lightTarget;
  miracleSunSystem.light = dirLight;
  miracleSunSystem.cullEntries = [];
  miracleSunSystem.cullBuilt = false;
  miracleSunSystem.cullTimer = 0;

  ensureMiracleSunFlareOverlay();

  if (worldGroup) {
    const sunGrp = new THREE.Group();
    // 첨부 태양 이미지 스타일:
    // - 다각형 폴리곤(Icosahedron detail=1, 80면) 태양 본체
    // - 카메라를 바라보는 정중앙은 눈부시게 밝은 크림화이트(#fffef2), 중간은 노랑(#fde047), 바깥 가장자리로 갈수록 진한 황금빛(#f59e0b)
    // - 다각형(10각형) 2단계 빛무리로 낮 하늘 위에서 선명하고 깔끔하게 빛남!
    const rawCoreGeo = new THREE.IcosahedronGeometry(8.6, 1);
    const coreGeo = rawCoreGeo.index ? rawCoreGeo.toNonIndexed() : rawCoreGeo;
    if (coreGeo !== rawCoreGeo && typeof rawCoreGeo.dispose === 'function') rawCoreGeo.dispose();
    const cPos = coreGeo.attributes.position;
    const colCore = new THREE.Color('#fffef2');
    const colMid  = new THREE.Color('#fde047');
    const colRim  = new THREE.Color('#ee8f12');
    const tmpCol  = new THREE.Color();
    const fCols = new Float32Array(cPos.count * 3);
    for (let i = 0; i + 2 < cPos.count; i += 3) {
      const mx = (cPos.getX(i) + cPos.getX(i + 1) + cPos.getX(i + 2)) / 3;
      const my = (cPos.getY(i) + cPos.getY(i + 1) + cPos.getY(i + 2)) / 3;
      const mz = (cPos.getZ(i) + cPos.getZ(i + 1) + cPos.getZ(i + 2)) / 3;
      const len = Math.hypot(mx, my, mz) || 1;
      // sunGrp.lookAt(camera.position) 기준 화면 중심에서의 반경 비율 r/R = hypot(mx,my)/len (0=정중앙 밝음, 1=외곽 진한 금색!)
      const radialT = Math.max(0, Math.min(1, Math.hypot(mx, my) / len));
      if (radialT < 0.48) {
        tmpCol.copy(colCore).lerp(colMid, radialT / 0.48);
      } else {
        tmpCol.copy(colMid).lerp(colRim, Math.min(1, (radialT - 0.48) / 0.52));
      }
      // 다면체 각 삼각형 면의 보석 같은 입체감이 살아나도록 미세한 면별 명암 배리에이션
      const facetVar = 0.945 + (((Math.floor(i / 3) * 17) % 7) / 6) * 0.095;
      for (let k = 0; k < 3; k++) {
        fCols[(i + k) * 3]     = Math.min(1, tmpCol.r * facetVar);
        fCols[(i + k) * 3 + 1] = Math.min(1, tmpCol.g * facetVar);
        fCols[(i + k) * 3 + 2] = Math.min(1, tmpCol.b * facetVar);
      }
    }
    coreGeo.setAttribute('color', new THREE.Float32BufferAttribute(fCols, 3));
    coreGeo.computeVertexNormals();
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      fog: false
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.userData.sunStyle = 'radial_polygonal_core';

    // 2단계 동심 10각형 다각형 폴리곤 빛무리 (낮 하늘 대비 선명도·모바일 성능 최적 균형!)
    const flareGrp = new THREE.Group();
    const haloSpecs = [
      { r: 12.8, col: 0xfef08a, op: 0.30, z: -1.6 },
      { r: 17.8, col: 0xfde68a, op: 0.14, z: -3.2 }
    ];
    haloSpecs.forEach(hs => {
      const hMesh = new THREE.Mesh(
        new THREE.CircleGeometry(hs.r, 10),
        new THREE.MeshBasicMaterial({
          color: hs.col,
          transparent: true,
          opacity: hs.op,
          depthWrite: false,
          fog: false,
          side: THREE.DoubleSide
        })
      );
      hMesh.rotation.z = Math.PI / 10;
      hMesh.position.z = hs.z;
      flareGrp.add(hMesh);
    });

    sunGrp.add(core, flareGrp);
    worldGroup.add(sunGrp);
    miracleSunSystem.sunVisualGroup = sunGrp;
    miracleSunSystem.sunCoronaMesh = null;
    miracleSunSystem.sunRaysGroup = null;
    miracleSunSystem.flareGroup = flareGrp;
  }

  // 생성 직후 0프레임·오프닝 조망 화면에서도 태양이 원점(0,0,0)이 아닌 원거리 하늘에 배치되도록 즉시 갱신
  positionMiracleSunVisualAndLight(0, 0, 0);
}

function positionMiracleSunVisualAndLight(focusX = 0, focusY = 0, focusZ = 0) {
  const azim = Math.sin(miracleSunSystem.angle) * 1.18;
  const elevShadow = 0.64 + Math.cos(miracleSunSystem.angle * 2.0) * 0.12;
  const elevVisual = 0.28 + Math.cos(miracleSunSystem.angle * 2.0) * 0.06;

  const sunDist = 85.0;
  const offsetX = Math.sin(azim) * Math.cos(elevShadow) * sunDist;
  const offsetY = Math.sin(elevShadow) * sunDist;
  const offsetZ = Math.cos(azim) * Math.cos(elevShadow) * sunDist * 0.75 + 18.0;

  const visDist = 195.0;
  const visX = Math.sin(azim) * Math.cos(elevVisual) * visDist;
  const visY = Math.sin(elevVisual) * visDist;
  const visZ = Math.cos(azim) * Math.cos(elevVisual) * visDist * 0.78 + 24.0;

  if (miracleSunSystem.light) {
    miracleSunSystem.light.position.set(focusX + offsetX, focusY + offsetY, focusZ + offsetZ);
  }
  if (miracleSunSystem.lightTarget) {
    miracleSunSystem.lightTarget.position.set(focusX, focusY, focusZ);
    if (typeof miracleSunSystem.lightTarget.updateMatrixWorld === 'function') {
      miracleSunSystem.lightTarget.updateMatrixWorld();
    }
  }
  if (miracleSunSystem.sunVisualGroup) {
    miracleSunSystem.sunVisualGroup.position.set(
      focusX + visX,
      focusY + visY,
      focusZ + visZ
    );
    // 태양 본체(중앙 밝음·외곽 진함)와 2단계 다각형 빛무리가 항상 카메라를 정면 주시!
    if (typeof camera !== 'undefined' && camera && typeof miracleSunSystem.sunVisualGroup.lookAt === 'function') {
      miracleSunSystem.sunVisualGroup.lookAt(camera.position);
    }
  }
}
window.positionMiracleSunVisualAndLight = positionMiracleSunVisualAndLight;

function updateMiracleDynamicSun(dt, now) {
  if (!miracleSunSystem.light) {
    setupMiracleDynamicSunAndShadows();
  }
  const light = miracleSunSystem.light;
  if (!light) return;

  // 1) 태양이 3분 주기로 부드럽게 궤도 이동 (그림자 고도는 36°~46°로 선명하게 유지, 하늘 태양은 시야에 잘 잡히는 황금빛 지평선 고도 16°~23°에 배치!)
  miracleSunSystem.angle += dt * miracleSunSystem.angularSpeed;

  // 2) 플레이어 주변으로 그림자 타깃 및 태양 위치 추적
  const focusX = playerPos ? playerPos.x : 0;
  const focusY = playerPos ? playerPos.y : 0;
  const focusZ = playerPos ? playerPos.z : 0;

  positionMiracleSunVisualAndLight(focusX, focusY, focusZ);
  if (miracleSunSystem.sunVisualGroup) {
    updateMiracleSunScreenFlare(now);
  }

  // 3) 첫 프레임 즉시 컬링 빌드 + 0.25초마다 시야 밖 그림자 끄기
  if (!miracleSunSystem.cullBuilt) {
    updateMiracleShadowDistanceCulling(focusX, focusZ);
  } else {
    miracleSunSystem.cullTimer += dt;
    if (miracleSunSystem.cullTimer >= 0.25) {
      miracleSunSystem.cullTimer = 0;
      updateMiracleShadowDistanceCulling(focusX, focusZ);
    }
  }
}

// -------------------------------------------------------------------------
// 2. 소프트 로우 폴리곤 하늘 새 & 인체 비례 의복 / 헤드 / 후드 빌더
// -------------------------------------------------------------------------

let _flyingBirdGeoCache = null;
function getFlyingBirdGeos() {
  if (_flyingBirdGeoCache) return _flyingBirdGeoCache;

  const bodyGeo = new THREE.IcosahedronGeometry(0.18, 0);
  bodyGeo.scale(0.68, 0.62, 1.72);
  const bodyNon = markCachedGeo(bodyGeo.toNonIndexed());
  bodyNon.computeVertexNormals();

  const headGeo = new THREE.IcosahedronGeometry(0.105, 0);
  headGeo.scale(0.95, 0.92, 1.10);
  const headNon = markCachedGeo(headGeo.toNonIndexed());
  headNon.computeVertexNormals();

  const beakGeo = new THREE.ConeGeometry(0.036, 0.14, 4);
  beakGeo.rotateX(Math.PI / 2);
  const beakNon = markCachedGeo(beakGeo.toNonIndexed());
  beakNon.computeVertexNormals();

  const tailGeo = new THREE.ConeGeometry(0.14, 0.28, 3);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.scale(1.0, 0.26, 1.0);
  const tailNon = markCachedGeo(tailGeo.toNonIndexed());
  tailNon.computeVertexNormals();

  // 좌·우 날개 (어깨에서 바깥쪽·뒤쪽으로 꺾여 날아가는 소프트 로우폴리 갈매기/비둘기 날개)
  const buildWingGeo = (side) => {
    const P = (x, y, z) => [x * side, y, z];
    const rF = P(0.02,  0.02,  0.11);
    const rB = P(0.02,  0.00, -0.10);
    const rD = P(0.02, -0.04,  0.00);
    const mF = P(0.32,  0.05,  0.08);
    const mB = P(0.30,  0.02, -0.11);
    const mD = P(0.30,  0.00, -0.01);
    const tip = P(0.62, -0.02, -0.07);

    const v = [];
    const emitT = (a, b, c) => (side > 0 ? pushTriangle(v, a, b, c) : pushTriangle(v, a, c, b));
    const emitQ = (a, b, c, d) => { emitT(a, b, c); emitT(a, c, d); };
    // 안쪽 날개 상면·하면
    emitQ(rF, mF, mB, rB);
    emitQ(rF, rD, mD, mF);
    emitQ(rD, rB, mB, mD);
    // 바깥 날개끝 삼각 날개
    emitT(mF, tip, mB);
    emitT(mF, mD, tip);
    emitT(mD, mB, tip);
    return markCachedGeo(buildBufferGeoFromTriangles(v));
  };

  _flyingBirdGeoCache = {
    body: bodyNon,
    head: headNon,
    beak: beakNon,
    tail: tailNon,
    wingL: buildWingGeo(-1),
    wingR: buildWingGeo(1)
  };
  return _flyingBirdGeoCache;
}

// 하늘을 나는 작은 새 모델링 (소프트 로우 폴리곤)
window.createFlyingBirdMesh = function (bodyHex = '#f8fafc', wingHex = '#cbd5e1', scale = 1.0) {
  const geos = getFlyingBirdGeos();
  const g = new THREE.Group();

  const body = createLowPolyMesh(geos.body, bodyHex, 0, 0, 0, false);
  const head = createLowPolyMesh(geos.head, bodyHex, 0, 0.065, 0.25, false);
  const beak = createLowPolyMesh(geos.beak, '#f59e0b', 0, 0.05, 0.37, false);
  const tail = createLowPolyMesh(geos.tail, wingHex, 0, 0.02, -0.34, false);

  const wingL = new THREE.Group();
  wingL.position.set(-0.08, 0.03, 0.04);
  wingL.add(createLowPolyMesh(geos.wingL, wingHex, 0, 0, 0, false));

  const wingR = new THREE.Group();
  wingR.position.set(0.08, 0.03, 0.04);
  wingR.add(createLowPolyMesh(geos.wingR, wingHex, 0, 0, 0, false));

  g.add(body, head, beak, tail, wingL, wingR);
  g.scale.set(scale, scale, scale);
  g.userData = { wingL, wingR, phase: Math.random() * Math.PI * 2 };
  return g;
};

// 2-1) 12각 아코디언 주름(Pleated) A라인 롱 스커트 지오메트리
let _pleatedAlineSkirtGeo = null;
function getPleatedAlineSkirtGeo() {
  if (_pleatedAlineSkirtGeo) return _pleatedAlineSkirtGeo;

  const radialSegs = 12;
  const height = 0.84;
  const geo = new THREE.CylinderGeometry(0.24, 0.44, height, radialSegs, 2, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z);

    if (r > 0.04) {
      const ang = Math.atan2(z, x);
      const stepIdx = Math.round(((ang + Math.PI) / (Math.PI * 2)) * radialSegs);
      const heightRatio = (height * 0.5 - y) / height;
      const pleatAmp = 0.02 + heightRatio * 0.055;
      const pleatScale = (stepIdx % 2 === 0) ? (1 + pleatAmp) : (1 - pleatAmp);

      x *= pleatScale;
      z *= pleatScale * 0.74;

      if (y < -height * 0.45) {
        y += (stepIdx % 2 === 0) ? -0.012 : 0.012;
      }
    } else {
      z *= 0.74;
    }
    pos.setXYZ(i, x, y, z);
  }

  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  _pleatedAlineSkirtGeo = finalGeo;
  return finalGeo;
}

// 2-2) 슬림한 역삼각형 인체 상체(Torso) 지오메트리
let _anatomicalUpperTorsoGeo = null;
function getAnatomicalUpperTorsoGeo() {
  if (_anatomicalUpperTorsoGeo) return _anatomicalUpperTorsoGeo;

  const geo = new THREE.CylinderGeometry(0.25, 0.22, 0.52, 8, 2, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    z *= 0.64;
    if (y > 0.16) {
      x *= 0.80;
      z *= 0.80;
    }
    pos.setXYZ(i, x, y, z);
  }

  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  _anatomicalUpperTorsoGeo = finalGeo;
  return finalGeo;
}

// 2-3) 소프트 로우 폴리곤 둥근 두상 빌더 (두건 착용/미착용·성별 분리 캐시)
const _softLowPolyHeadGeoCache = {};
function getSoftLowPolyHeadGeo(isHooded = false, isFemale = false) {
  const key = `${isHooded ? 'H' : 'U'}_${isFemale ? 'F' : 'M'}`;
  if (_softLowPolyHeadGeoCache[key]) return _softLowPolyHeadGeoCache[key];

  const geo = new THREE.SphereGeometry(1.0, 12, 8);
  const pos = geo.attributes.position;

  const rx = isHooded ? (isFemale ? 0.234 : 0.242) : 0.256;
  const ry = isHooded ? (isFemale ? 0.264 : 0.270) : 0.284;
  const rz = isHooded ? (isFemale ? 0.236 : 0.242) : 0.254;
  const yOff = isHooded ? 0.008 : 0.016;
  const jawTaper = isFemale ? 0.29 : 0.22;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    let x = ux * rx;
    let y = uy * ry + yOff;
    let z = uz * rz;

    // 1) 상단 두개골 & 뒤통수 자연스러운 달걀형 볼륨 (두건 미착용 시 둥근 입체 두상)
    if (!isHooded) {
      if (uy > 0.15) {
        const crownT = Math.sin(((uy - 0.15) / 0.85) * Math.PI);
        x *= 1.0 + 0.045 * crownT;
        if (uz < -0.1) z -= 0.018 * crownT * Math.abs(uz);
      }
      if (uz < -0.25 && uy > -0.35 && uy < 0.45) {
        z -= 0.012 * Math.abs(uz);
      }
    }

    // 2) 정면 안면부: 눈·이마 영역을 부드럽게 다듬어 이목구비와 입체 코가 자연스럽게 안착
    if (uz > 0.45 && uy > -0.30 && uy < 0.58) {
      const fT = (uz - 0.45) / 0.55;
      z -= 0.014 * fT * fT;
    }
    // 광대뼈의 따뜻한 둥근 볼륨
    if (uz > 0.15 && uy > -0.35 && uy < 0.18 && Math.abs(ux) > 0.35) {
      const cheekT = Math.sin(Math.min(1, (Math.abs(ux) - 0.35) / 0.55) * Math.PI);
      x += Math.sign(ux) * 0.010 * cheekT;
      z += 0.008 * cheekT;
    }

    // 3) 턱선 & 턱 끝: 각진 큐브 대신 부드럽게 좁아지는 소프트 로우폴리 턱라인
    if (uy < -0.10) {
      const t = Math.min(1.0, (-uy - 0.10) / 0.90);
      x *= 1.0 - jawTaper * Math.pow(t, 1.32);
      if (uz > 0.35 && uy > -0.86) {
        z += (isFemale ? 0.008 : 0.014) * Math.sin(t * Math.PI);
      }
      if (uy < -0.55 && uz < 0.15) {
        z += 0.020 * (( -uy - 0.55 ) / 0.45);
        y += 0.018 * (( -uy - 0.55 ) / 0.45);
      }
    }

    // 4) 두건 착용 캐릭터: 정면 얼굴은 그대로 살리고, 두건 내부(상단·후면·측면)는 엄격히 내측 수납
    if (isHooded) {
      if (uz < 0.25) {
        const backT = Math.min(1.0, (0.25 - uz) / 1.25);
        x *= 1.0 - 0.14 * backT;
        z = Math.max(z, isFemale ? -0.165 : -0.172);
      }
      if (y > 0.195) {
        y = 0.195 + (y - 0.195) * 0.40;
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  _softLowPolyHeadGeoCache[key] = finalGeo;
  return finalGeo;
}

function getChamferedFaceGeo() {
  return getSoftLowPolyHeadGeo(false, false);
}

// 2-3b) 입체 다면체 코 (콧등·코끝·콧볼·코밑 음영면이 명확히 살아나는 소프트 로우 폴리곤)
const _sculptedNoseGeoCache = {};
function getSculptedNoseGeo(isFemale = false) {
  const key = isFemale ? 'F' : 'M';
  if (_sculptedNoseGeoCache[key]) return _sculptedNoseGeoCache[key];

  const sx = isFemale ? 0.84 : 1.0;
  const sy = isFemale ? 0.88 : 1.0;
  const sz = isFemale ? 0.85 : 1.0;
  const tipLift = isFemale ? 0.005 : 0.0;

  const P = (x, y, z) => [x * sx, y * sy, z * sz];
  const R_T = P( 0.000,  0.066, -0.018);
  const R_L = P(-0.022,  0.056, -0.026);
  const R_R = P( 0.022,  0.056, -0.026);
  const B_L = P(-0.015,  0.024,  0.040);
  const B_R = P( 0.015,  0.024,  0.040);
  const T_C = [0, (-0.022 + tipLift) * sy, 0.076 * sz];
  const T_L = P(-0.022, -0.026 + tipLift * 0.5,  0.050);
  const T_R = P( 0.022, -0.026 + tipLift * 0.5,  0.050);
  const M_L = P(-0.032,  0.004, -0.026);
  const M_R = P( 0.032,  0.004, -0.026);
  const A_L = P(-0.040, -0.036,  0.016);
  const A_R = P( 0.040, -0.036,  0.016);
  const U_L = P(-0.034, -0.044, -0.026);
  const U_R = P( 0.034, -0.044, -0.026);
  const U_C = P( 0.000, -0.052, -0.008);

  const v = [];
  // 콧등 & 코끝 (빛을 받는 상·정면)
  pushTriangle(v, R_T, B_L, B_R);
  pushTriangle(v, B_L, T_C, B_R);
  pushTriangle(v, B_L, T_L, T_C);
  pushTriangle(v, B_R, T_C, T_R);
  // 좌측 콧벽 & 콧볼
  pushTriangle(v, R_T, R_L, B_L);
  pushTriangle(v, R_L, M_L, B_L);
  pushTriangle(v, B_L, M_L, A_L);
  pushTriangle(v, B_L, A_L, T_L);
  pushTriangle(v, M_L, U_L, A_L);
  // 우측 콧벽 & 콧볼
  pushTriangle(v, R_T, B_R, R_R);
  pushTriangle(v, R_R, B_R, M_R);
  pushTriangle(v, B_R, A_R, M_R);
  pushTriangle(v, B_R, T_R, A_R);
  pushTriangle(v, M_R, A_R, U_R);
  // 코밑 음영면 (입체감을 결정짓는 하단면)
  pushTriangle(v, T_L, A_L, U_C);
  pushTriangle(v, T_L, U_C, T_C);
  pushTriangle(v, T_C, U_C, T_R);
  pushTriangle(v, T_R, U_C, A_R);
  pushTriangle(v, A_L, U_L, U_C);
  pushTriangle(v, A_R, U_C, U_R);

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _sculptedNoseGeoCache[key] = geo;
  return geo;
}

// 2-3c) 입체 다면체 귀 (귓바퀴 테두리·오목한 귓구멍 굴곡·귓불·둥근 후면까지 완전 폐곡면)
let _sculptedEarGeoL = null;
let _sculptedEarGeoR = null;
function getSculptedEarGeo(isLeft = false) {
  if (isLeft && _sculptedEarGeoL) return _sculptedEarGeoL;
  if (!isLeft && _sculptedEarGeoR) return _sculptedEarGeoR;

  const side = isLeft ? -1 : 1;
  // 우측 귀 기준 (+X 외측, CCW 8점 외곽 귓바퀴 루프)
  const profileYZ = [
    [ 0.054,  0.036], // 0: 앞-상단 뿌리
    [-0.006,  0.032], // 1: 이주(tragus)
    [-0.056,  0.024], // 2: 앞-하단 귓불 뿌리
    [-0.078, -0.008], // 3: 귓불 하단
    [-0.050, -0.042], // 4: 하단 후면 귓바퀴
    [ 0.006, -0.054], // 5: 중앙 후면 귓바퀴
    [ 0.060, -0.036], // 6: 상단 후면 귓바퀴
    [ 0.076,  0.004]  // 7: 귓바퀴 최상단
  ];
  const outerX = [0.010, 0.022, 0.012, 0.032, 0.050, 0.060, 0.058, 0.036];
  const rimScale = [0.76, 0.62, 0.74, 0.68, 0.66, 0.64, 0.66, 0.68];

  const root = [];
  const outer = [];
  const innerRim = [];
  for (let i = 0; i < 8; i++) {
    const py = profileYZ[i][0];
    const pz = profileYZ[i][1];
    const ox = outerX[i];
    root.push([side * (-0.026), py * 0.76, pz * 0.76 + 0.005]);
    outer.push([side * ox, py, pz]);
    // 귓바퀴 앞쪽 안쪽 테두리 (볼록한 림 + 오목한 귓구멍 전환)
    const rs = rimScale[i];
    const ix = (i <= 2) ? (ox * 0.64) : (ox - 0.005);
    innerRim.push([side * ix, py * rs - 0.002, pz * rs + 0.004]);
  }
  const bowlCenter = [side * 0.005, -0.004, 0.003];

  const v = [];
  const emitTri = (a, b, c) => {
    if (side > 0) pushTriangle(v, a, b, c);
    else pushTriangle(v, a, c, b);
  };
  const emitQuad = (a, b, c, d) => {
    emitTri(a, b, c);
    emitTri(a, c, d);
  };

  for (let i = 0; i < 8; i++) {
    const n = (i + 1) % 8;
    // 1) 귀 뒤쪽 둥근 연결면 (두개골에 틈새 없이 밀착)
    emitQuad(root[i], root[n], outer[n], outer[i]);
    // 2) 두툼한 귓바퀴 외곽 베벨 림
    emitQuad(outer[i], outer[n], innerRim[n], innerRim[i]);
    // 3) 오목하게 패인 귓구멍(이갑개) 입체 음영면
    emitTri(bowlCenter, innerRim[i], innerRim[n]);
  }

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  if (isLeft) _sculptedEarGeoL = geo;
  else _sculptedEarGeoR = geo;
  return geo;
}

// 2-3d) 둥근 얼굴 곡면에 밀착하는 소프트 로우 폴리곤 이목구비 (눈·눈썹·입체 코·미소)
let _softEyeGeo = null;
let _softBrowGeo = null;
let _softSmileGeo = null;
function getSoftEyeGeo() {
  if (_softEyeGeo) return _softEyeGeo;
  const geo = new THREE.CylinderGeometry(0.032, 0.032, 0.024, 6);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.95, 1.72, 0.90);
  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  _softEyeGeo = finalGeo;
  return finalGeo;
}
let _softBrowGeoM = null;
let _softBrowGeoF = null;
function getSoftBrowGeo(isFemale = false) {
  if (isFemale && _softBrowGeoF) return _softBrowGeoF;
  if (!isFemale && _softBrowGeoM) return _softBrowGeoM;
  const r1 = isFemale ? 0.010 : 0.013;
  const r2 = isFemale ? 0.012 : 0.015;
  const len = isFemale ? 0.098 : 0.106;
  const geo = new THREE.CylinderGeometry(r1, r2, len, 5);
  geo.rotateZ(Math.PI / 2);
  geo.scale(1.0, 0.92, 0.65);
  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  if (isFemale) _softBrowGeoF = finalGeo;
  else _softBrowGeoM = finalGeo;
  return finalGeo;
}
function getSoftSmileGeo() {
  if (_softSmileGeo) return _softSmileGeo;
  // 곡면 입술을 따라 부드럽게 감싸는 3분할 아치형 미소
  const geo = new THREE.BoxGeometry(0.096, 0.026, 0.022, 3, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = x / 0.048;
    z -= nx * nx * 0.012;
    y += nx * nx * 0.006;
    pos.setXYZ(i, x, y, z);
  }
  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  _softSmileGeo = finalGeo;
  return finalGeo;
}

function createSoftFacialFeaturesGroup(skinHex, hairHex, isFemale = false, isHooded = false, browHex = null) {
  const grp = new THREE.Group();
  const zEye   = isHooded ? (isFemale ? 0.214 : 0.220) : 0.228;
  const zBrow  = isHooded ? (isFemale ? 0.212 : 0.218) : 0.226;
  const zNose  = isHooded ? (isFemale ? 0.224 : 0.230) : 0.238;
  const zMouth = isHooded ? (isFemale ? 0.216 : 0.222) : 0.232;
  const eyeX   = isFemale ? 0.094 : 0.102;

  const eyeCol = '#1e1815';
  const actualBrowCol = browHex || hairHex;
  const eyeL = createLowPolyMesh(getSoftEyeGeo(), eyeCol, -eyeX, 0.028, zEye, false);
  eyeL.rotation.y = -0.26;
  const eyeR = createLowPolyMesh(getSoftEyeGeo(), eyeCol,  eyeX, 0.028, zEye, false);
  eyeR.rotation.y =  0.26;

  const browL = createLowPolyMesh(getSoftBrowGeo(isFemale), actualBrowCol, -eyeX, 0.126, zBrow, false);
  browL.rotation.y = -0.24;
  browL.rotation.z =  0.035;
  const browR = createLowPolyMesh(getSoftBrowGeo(isFemale), actualBrowCol,  eyeX, 0.126, zBrow, false);
  browR.rotation.y =  0.24;
  browR.rotation.z = -0.035;

  const nose = createLowPolyMesh(getSculptedNoseGeo(isFemale), skinHex, 0, -0.006, zNose, false);
  const smileMouth = createLowPolyMesh(getSoftSmileGeo(), isFemale ? '#c87e6d' : '#b57c68', 0, -0.132, zMouth, false);

  grp.add(eyeL, eyeR, browL, browR, nose, smileMouth);
  return grp;
}

// 2-3e) 둥근 턱선을 따라 밀착하는 소프트 로우 폴리곤 수염 & 콧수염 (두건 착용 시 외부 돌출 0%)
const _softBeardGeoCache = {};
function getSoftBeardGeo(style = 'short', isHooded = false) {
  const key = `${style}_${isHooded ? 'H' : 'U'}`;
  if (_softBeardGeoCache[key]) return _softBeardGeoCache[key];

  const segs = 6;
  const maxPhi = isHooded ? 0.94 : 1.24;
  const chinDrop = (style === 'full' || style === 'jesus') ? -0.296 : (style === 'short' ? -0.278 : -0.262);
  const thick = (style === 'full' || style === 'jesus') ? 0.036 : (style === 'short' ? 0.028 : 0.022);
  const baseRx = isHooded ? 0.214 : 0.238;
  const baseRz = isHooded ? 0.232 : 0.244;

  // 4개의 수직 단면 링 (0: 볼 상단 테두리, 1: 턱선 외곽, 2: 턱 하단 끝, 3: 턱밑 내측 마감)
  const rows = 4;
  const outerGrid = [];
  const innerGrid = [];

  for (let r = 0; r < rows; r++) {
    const oRow = [];
    const iRow = [];
    for (let c = 0; c <= segs; c++) {
      const u = (c / segs) * 2 - 1; // -1 .. +1
      const phi = u * maxPhi;
      const absU = Math.abs(u);
      const centerW = Math.cos(u * Math.PI * 0.5); // 1 at chin center, 0 at cheek ends

      let y, radScale, zBoost;
      if (r === 0) {
        // 상단 경계: 입 아래는 내려가고 볼 옆쪽은 구레나룻까지 자연스럽게 연결
        y = -0.162 + absU * absU * 0.155;
        radScale = 0.96 - (1 - absU) * 0.04;
        zBoost = 0.010 * centerW;
      } else if (r === 1) {
        // 턱 모서리 외곽 볼륨
        y = -0.224 + absU * absU * 0.072;
        radScale = 0.92 - (1 - absU) * 0.06;
        zBoost = (0.016 + thick * 0.45) * centerW;
      } else if (r === 2) {
        // 턱 끝 (부드러운 둥근 곡선 턱수염)
        y = chinDrop + absU * absU * (Math.abs(chinDrop) - 0.188);
        radScale = 0.72 + absU * 0.10;
        zBoost = (0.010 + thick * 0.32) * centerW;
      } else {
        // 턱밑 내측 수납
        y = chinDrop + 0.055 + absU * absU * 0.04;
        radScale = 0.44;
        zBoost = -0.025;
      }

      let ox = Math.sin(phi) * (baseRx * radScale + (r < 3 ? thick * 0.45 : 0));
      let oz = Math.cos(phi) * (baseRz * radScale + (r < 3 ? thick * 0.45 : 0)) + zBoost;

      // 두건 착용 시 턱수염이 두건 안쪽 벽을 절대 넘지 않도록 엄격 클램프
      if (isHooded) {
        ox = Math.max(-0.214, Math.min(0.214, ox));
        oz = Math.max(0.055, oz);
      }

      const ix = ox * 0.78;
      const iz = oz * 0.78 - 0.015;
      oRow.push([ox, y, oz]);
      iRow.push([ix, y + 0.008, iz]);
    }
    outerGrid.push(oRow);
    innerGrid.push(iRow);
  }

  const v = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < segs; c++) {
      pushQuad(v, outerGrid[r][c], outerGrid[r + 1][c], outerGrid[r + 1][c + 1], outerGrid[r][c + 1]);
      pushQuad(v, innerGrid[r][c], innerGrid[r][c + 1], innerGrid[r + 1][c + 1], innerGrid[r + 1][c]);
    }
  }
  // 상단 테두리 마감
  for (let c = 0; c < segs; c++) {
    pushQuad(v, innerGrid[0][c], outerGrid[0][c], outerGrid[0][c + 1], innerGrid[0][c + 1]);
  }
  // 좌·우 볼 끝단 마감
  for (let r = 0; r < rows - 1; r++) {
    pushQuad(v, innerGrid[r][0], innerGrid[r + 1][0], outerGrid[r + 1][0], outerGrid[r][0]);
    pushQuad(v, outerGrid[r][segs], outerGrid[r + 1][segs], innerGrid[r + 1][segs], innerGrid[r][segs]);
  }

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _softBeardGeoCache[key] = geo;
  return geo;
}

let _softStacheWingGeoL = null;
let _softStacheWingGeoR = null;
function getSoftStacheWingGeo(isLeft) {
  if (isLeft && _softStacheWingGeoL) return _softStacheWingGeoL;
  if (!isLeft && _softStacheWingGeoR) return _softStacheWingGeoR;
  const side = isLeft ? -1 : 1;
  const geo = new THREE.CylinderGeometry(0.016, 0.024, 0.115, 5);
  geo.rotateZ(side * (Math.PI / 2 - 0.34));
  geo.rotateY(side * 0.28);
  geo.scale(1.0, 0.92, 0.72);
  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  if (isLeft) _softStacheWingGeoL = finalGeo;
  else _softStacheWingGeoR = finalGeo;
  return finalGeo;
}

function createSoftLowPolyBeardGroup(style = 'short', beardHex = '#2b1d12', isHooded = false) {
  const grp = new THREE.Group();
  grp.name = 'beard';
  const jawMesh = createLowPolyMesh(getSoftBeardGeo(style, isHooded), beardHex, 0, 0, 0);
  const zSt = isHooded ? 0.232 : 0.242;
  const stL = createLowPolyMesh(getSoftStacheWingGeo(true),  beardHex, -0.048, -0.098, zSt, false);
  const stR = createLowPolyMesh(getSoftStacheWingGeo(false), beardHex,  0.048, -0.098, zSt, false);
  grp.add(jawMesh, stL, stR);
  return grp;
}

// 2-3f) 두건 미착용 남자 캐릭터용 둥근 소프트 로우 폴리곤 헤어 (귀 노출 + 둥근 뒤통수 마감)
const _softMaleHairCapGeoCache = {};
function getSoftMaleHairCapGeo(styleIdx = 0) {
  const key = `M_${styleIdx % 2}`;
  if (_softMaleHairCapGeoCache[key]) return _softMaleHairCapGeoCache[key];

  // 14방위 x 5위도 링으로 이마·귀 위 아치·목덜미까지 정확히 조각한 두툼한 폐곡면 헤어 캡
  const cols = 14;
  const rows = 5;
  const seed = styleIdx * 1.9 + 0.5;
  const isCurly = (styleIdx % 2 === 1);

  const outerRings = [];
  const innerRings = [];

  const apexOut = [Math.sin(seed) * 0.012, 0.348 + (isCurly ? 0.014 : 0), -0.018];
  const apexIn  = [0, 0.260, -0.010];

  for (let r = 1; r <= rows; r++) {
    const oRow = [];
    const iRow = [];
    const vFrac = r / rows;
    for (let c = 0; c < cols; c++) {
      const phi = (c / cols) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const frontMask = Math.max(0, cosP);
      const backMask  = Math.max(0, -cosP);
      // 귀 바로 위 영역만 정밀 아치 절개, 귀 앞 관자놀이와 귀 뒤 목덜미는 풍성하게 감쌈
      const earZone   = Math.exp(-Math.pow((cosP + 0.02) / 0.28, 2)) * Math.pow(Math.abs(sinP), 2.5);

      let thetaMax = 1.02 * frontMask + (isCurly ? 2.34 : 2.28) * backMask + 1.54 * (1 - frontMask - backMask);
      thetaMax -= earZone * 0.40;
      thetaMax += Math.sin(phi * 2 + seed) * 0.042 * frontMask;

      const theta = vFrac * thetaMax;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const wave = (isCurly ? 0.018 : 0.011) * Math.sin(phi * (isCurly ? 6 : 4) + r * 0.9 + seed)
                 + (isCurly ? 0.012 : 0.008) * Math.cos(phi * 3 - r * 1.1);
      const thick = (0.040 + (isCurly ? 0.014 : 0.006)) * (0.72 + 0.35 * Math.sin(vFrac * Math.PI)) + wave;

      const rx = 0.264 + thick;
      const ry = 0.292 + thick * 0.92;
      const rz = 0.264 + thick;

      let ox = sinP * sinT * rx;
      let oy = cosT * ry + 0.020;
      let oz = cosP * sinT * rz - 0.010;

      if (r === rows && backMask > 0.2) {
        ox *= 0.90;
        oz += 0.026 * backMask;
      }

      const inScale = (r === rows) ? 0.84 : 0.86;
      const ix = ox * inScale;
      const iy = (oy - 0.016) * 0.90 + 0.016;
      const iz = oz * inScale;

      oRow.push([ox, oy, oz]);
      iRow.push([ix, iy, iz]);
    }
    outerRings.push(oRow);
    innerRings.push(iRow);
  }

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, apexOut, outerRings[0][c], outerRings[0][cn]);
    pushTriangle(v, apexIn, innerRings[0][cn], innerRings[0][c]);
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, outerRings[r][c], outerRings[r + 1][c], outerRings[r + 1][cn], outerRings[r][cn]);
      pushQuad(v, innerRings[r][c], innerRings[r][cn], innerRings[r + 1][cn], innerRings[r + 1][c]);
    }
  }
  const lastR = rows - 1;
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, outerRings[lastR][c], innerRings[lastR][c], innerRings[lastR][cn], outerRings[lastR][cn]);
  }

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _softMaleHairCapGeoCache[key] = geo;
  return geo;
}

function createSoftMaleHairGroup(hairHex, styleIdx = 0) {
  const hairGrp = new THREE.Group();
  hairGrp.name = 'hair';

  const capMesh = createLowPolyMesh(getSoftMaleHairCapGeo(styleIdx), hairHex, 0, 0, 0);
  hairGrp.add(capMesh);

  if (styleIdx % 2 === 0) {
    // 스타일 0: 자연스러운 옆가르마 웨이브 앞머리
    const swoop1 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.115, 0), hairHex, -0.095, 0.255, 0.165);
    swoop1.scale.set(1.35, 0.68, 0.92);
    swoop1.rotation.set(0.18, 0.25, 0.22);

    const swoop2 = createLowPolyMesh(new THREE.DodecahedronGeometry(0.105, 0), hairHex, 0.085, 0.260, 0.155);
    swoop2.scale.set(1.22, 0.64, 0.88);
    swoop2.rotation.set(0.14, -0.22, -0.26);

    const bangTip = createLowPolyMesh(new THREE.ConeGeometry(0.055, 0.135, 5), hairHex, -0.155, 0.190, 0.212, false);
    bangTip.rotation.set(0.32, 0.20, 0.62);

    const crownTuft = createLowPolyMesh(new THREE.DodecahedronGeometry(0.11, 0), hairHex, 0.02, 0.325, 0.04);
    crownTuft.scale.set(1.35, 0.52, 1.15);
    crownTuft.rotation.y = 0.4;

    hairGrp.add(swoop1, swoop2, bangTip, crownTuft);
  } else {
    // 스타일 1: 풍성하고 둥근 갈릴리 웨이브/곱슬 텍스처 헤어
    const curls = [
      { x: -0.11, y: 0.255, z: 0.175, r: 0.095, sx: 1.15, sy: 0.72, sz: 0.95, rx: 0.1, ry: 0.3, rz: 0.2 },
      { x:  0.02, y: 0.268, z: 0.192, r: 0.092, sx: 1.18, sy: 0.68, sz: 0.88, rx: 0.2, ry: -0.2, rz: -0.1 },
      { x:  0.14, y: 0.245, z: 0.160, r: 0.090, sx: 1.10, sy: 0.72, sz: 0.92, rx: 0.1, ry: -0.4, rz: -0.25 },
      { x: -0.19, y: 0.220, z: 0.085, r: 0.088, sx: 0.95, sy: 0.85, sz: 1.10, rx: 0.0, ry: 0.5, rz: 0.15 },
      { x:  0.19, y: 0.220, z: 0.085, r: 0.088, sx: 0.95, sy: 0.85, sz: 1.10, rx: 0.0, ry: -0.5, rz: -0.15 },
      { x: -0.05, y: 0.325, z: -0.02, r: 0.115, sx: 1.30, sy: 0.56, sz: 1.15, rx: -0.1, ry: 0.7, rz: 0.08 }
    ];
    curls.forEach(c => {
      const m = createLowPolyMesh(new THREE.DodecahedronGeometry(c.r, 0), hairHex, c.x, c.y, c.z);
      m.scale.set(c.sx, c.sy, c.sz);
      m.rotation.set(c.rx, c.ry, c.rz);
      hairGrp.add(m);
    });
  }

  // 귀 앞 관자놀이~구레나룻: 윗머리와 턱수염을 자연스럽게 이어주며 입체 귀는 완벽히 개방
  const sbGeo = new THREE.CylinderGeometry(0.028, 0.018, 0.195, 5);
  sbGeo.scale(0.85, 1.0, 1.15);
  const sbNonIdx = sbGeo.toNonIndexed();
  sbNonIdx.computeVertexNormals();
  const sideburnL = createLowPolyMesh(sbNonIdx, hairHex, -0.232, 0.055, 0.084, false);
  sideburnL.rotation.set(0.08, 0, -0.05);
  const sideburnR = createLowPolyMesh(sbNonIdx, hairHex,  0.232, 0.055, 0.084, false);
  sideburnR.rotation.set(0.08, 0,  0.05);
  hairGrp.add(sideburnL, sideburnR);

  return hairGrp;
}

// 2-3g) 두건 안쪽 머리카락 (개방된 앞 얼굴 창 상단 헤어라인에 밀착 수납 → 두건 밖 돌출 0%)
const _hoodedHairCurtainCache = {};
function getHoodedHairCurtainGeo(isFemale = false) {
  const key = isFemale ? 'F' : 'M';
  if (_hoodedHairCurtainCache[key]) return _hoodedHairCurtainCache[key];

  // 이마 곡면(x ∈ [-0.205, +0.205])을 따라 부드럽게 아치형(/ \)으로 흐르는 일체형 가르마 앞머리
  const segs = 6;
  const maxPhi = isFemale ? 0.94 : 0.78;
  const baseRx = isFemale ? 0.210 : 0.214;
  const baseRz = isFemale ? 0.228 : 0.232;

  const topOut = [], botOut = [], topIn = [], botIn = [];
  for (let c = 0; c <= segs; c++) {
    const u = (c / segs) * 2 - 1; // -1 .. +1
    const absU = Math.abs(u);
    const phi = u * maxPhi;

    // 상단선: 두건 이마 아치 바로 안쪽(y <= 0.215)에 수납
    const yTop = isFemale
      ? (0.212 - absU * absU * 0.048)
      : (0.214 - absU * absU * 0.032);
    // 하단선: 중앙 5:5 가르마는 높게 열리고 양옆 관자놀이로 부드럽게 내려오는 우아한 아치형(/ \)
    const yBot = isFemale
      ? (0.194 - Math.pow(absU, 1.35) * 0.095)
      : (0.188 - Math.pow(absU, 1.40) * 0.046 + (u < 0 ? -0.010 * (1 - absU) : 0));

    const ox = Math.sin(phi) * baseRx;
    const oz = Math.cos(phi) * baseRz;
    const ix = ox * 0.84;
    const iz = oz * 0.84 - 0.012;

    topOut.push([ox, yTop, oz - 0.008]);
    botOut.push([ox, yBot, oz + 0.004]);
    topIn.push([ix, yTop, iz]);
    botIn.push([ix, yBot, iz]);
  }

  const v = [];
  for (let c = 0; c < segs; c++) {
    pushQuad(v, topOut[c], botOut[c], botOut[c + 1], topOut[c + 1]);
    pushQuad(v, botOut[c], botIn[c],  botIn[c + 1],  botOut[c + 1]);
    pushQuad(v, topIn[c],  topOut[c], topOut[c + 1], topIn[c + 1]);
  }
  pushQuad(v, topIn[0], botIn[0], botOut[0], topOut[0]);
  pushQuad(v, topOut[segs], botOut[segs], botIn[segs], topIn[segs]);

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _hoodedHairCurtainCache[key] = geo;
  return geo;
}

function createHoodedInnerHairGroup(hairHex, isFemale = false) {
  const grp = new THREE.Group();
  grp.name = 'innerHair';

  const curtain = createLowPolyMesh(getHoodedHairCurtainGeo(isFemale), hairHex, 0, 0, 0, false);
  grp.add(curtain);

  if (isFemale) {
    // 뺨 옆 잔머리: 관자놀이에서 볼 옆으로 얇게 밀착 (두건 내측 벽 |x|>=0.25 안쪽에 엄격 수납)
    const wGeo = new THREE.CylinderGeometry(0.022, 0.012, 0.185, 5);
    wGeo.scale(0.82, 1.0, 0.65);
    const g = wGeo.toNonIndexed();
    g.computeVertexNormals();
    const wispL = createLowPolyMesh(g, hairHex, -0.194, 0.032, 0.162, false);
    wispL.rotation.set(-0.06, -0.22,  0.08);
    const wispR = createLowPolyMesh(g, hairHex,  0.194, 0.032, 0.162, false);
    wispR.rotation.set(-0.06,  0.22, -0.08);
    grp.add(wispL, wispR);
  }

  return grp;
}

// 2-4) 비정형 유기적 천 주름을 가진 일체형 전면 개방(Open-Front) 소프트 로우 폴리곤 두건 생성기
//      - 둥글고 유기적인 왕관 돔 + 목선 허리 굴곡 + 자연스러운 어깨 천 주름 (직각 박스·원기둥 완전 탈피!)
//      - 내부 두상·머리카락·수염 대비 최소 +0.035~0.08 여유 공간 보장 (돌출 0%)
const _HOOD_PHI_TABLE = [
   0.00,  0.44,  0.88,  1.44,  2.02,  2.58,
   Math.PI,
  -2.58, -2.02, -1.44, -0.88, -0.44
];
const _organicHoodDataCache = {};

function getOrganicHoodProfileData(isFemale = false, styleSeed = 0) {
  const seedIdx = Math.abs(Math.round(styleSeed)) % 3;
  const key = `${isFemale ? 'F' : 'M'}_${seedIdx}`;
  if (_organicHoodDataCache[key]) return _organicHoodDataCache[key];

  const s = seedIdx * 1.73 + (isFemale ? 0.85 : 0.35);
  const cols = _HOOD_PHI_TABLE.length; // 12

  // 비정형 천 실루엣용 자연스러운 비대칭 중심 오프셋
  const crownOffX = Math.sin(s * 1.4) * 0.022;
  const crownOffZ = -0.048 + Math.cos(s * 1.1) * 0.012;

  // 행별 기본 반경·높이·두께: 둥근 유기적 돔 -> 부드러운 광대 감쌈 -> 목선 살짝 잘록 드레이프 -> 어깨로 풍성히 흘러내림
  const apexOut = [crownOffX, isFemale ? 0.422 : 0.432, crownOffZ];
  const apexIn  = [crownOffX * 0.5, isFemale ? 0.318 : 0.326, crownOffZ * 0.6];

  const rowSpecs = [
    null, // r=0 apex
    { y: isFemale ? 0.348 : 0.356, rx: isFemale ? 0.254 : 0.262, rz: isFemale ? 0.244 : 0.252, cz: -0.032, thick: 0.046 },
    { y: isFemale ? 0.224 : 0.232, rx: isFemale ? 0.334 : 0.342, rz: isFemale ? 0.316 : 0.324, cz: -0.022, thick: 0.042 },
    { y: 0.068,                    rx: isFemale ? 0.352 : 0.358, rz: isFemale ? 0.334 : 0.340, cz: -0.020, thick: 0.042 },
    { y: -0.104,                   rx: isFemale ? 0.328 : 0.338, rz: isFemale ? 0.318 : 0.326, cz: -0.020, thick: 0.040 },
    { y: isFemale ? -0.250 : -0.256, rx: isFemale ? 0.328 : 0.354, rz: isFemale ? 0.318 : 0.336, cz: -0.022, thick: 0.038 },
    { y: isFemale ? -0.388 : -0.384, rx: isFemale ? 0.362 : 0.388, rz: isFemale ? 0.342 : 0.356, cz: -0.024, thick: 0.038 }
  ];

  const P_out = [null];
  const P_in  = [null];

  for (let r = 1; r <= 6; r++) {
    const sp = rowSpecs[r];
    const oRow = [];
    const iRow = [];
    const drapeT = Math.max(0, (r - 2) / 4);

    for (let c = 0; c < cols; c++) {
      const phi = _HOOD_PHI_TABLE[c];
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const isFrontFaceCol = (c === 0 || c === 1 || c === 11);
      const isEdgeCol      = (c === 2 || c === 10);

      // 비정형 천 주름 & 입체 드레이프 굴곡 (내부 두상 침범 방지를 위해 양수 여유 편향 적용)
      const crownOrg = (r <= 2)
        ? (0.018 * Math.sin(phi * 2.0 + s) + 0.012 * Math.cos(phi * 3.0 - s * 1.2) + 0.010)
        : 0;
      const drapeFold = drapeT * (
        0.028 * Math.sin(phi * 3.0 + s * 1.5 + r * 0.48) +
        0.016 * Math.cos(phi * 5.0 - s * 1.1) +
        0.016
      );
      const orgRadial = Math.max(-0.003, crownOrg + drapeFold);

      let ox = sinP * (sp.rx + orgRadial) + (r === 1 ? crownOffX * 0.55 : 0);
      let oz = cosP * (sp.rz + orgRadial) + sp.cz + (r === 1 ? crownOffZ * 0.35 : 0);
      let oy = sp.y;

      if (r === 1) {
        oy += -0.020 * cosP + 0.014 * Math.sin(phi * 2.0 + s);
      } else if (r === 2) {
        if (c === 0) {
          oy = isFemale ? 0.232 : 0.240;
          oz = isFemale ? 0.274 : 0.282;
          ox += Math.sin(s) * 0.007;
        } else if (c === 1 || c === 11) {
          oy = (isFemale ? 0.216 : 0.224) + (c === 1 ? 0.006 : -0.005) * Math.sin(s);
          oz = isFemale ? 0.254 : 0.262;
        } else if (isEdgeCol) {
          oy = isFemale ? 0.172 : 0.178;
          oz = isFemale ? 0.210 : 0.218;
          ox = Math.sign(sinP) * (isFemale ? 0.286 : 0.296);
        } else {
          oy += 0.016 * Math.sin(phi * 2.0 - s * 0.8);
        }
      } else if (r >= 3 && r <= 4) {
        if (isEdgeCol) {
          const edgeR = isFemale
            ? (r === 3 ? 0.284 : 0.264)
            : (r === 3 ? 0.294 : 0.286);
          ox = Math.sign(sinP) * (edgeR + (c === 2 ? 0.006 : -0.004) * Math.cos(s));
          oz = (r === 3 ? 0.200 : 0.180) + (isFemale ? 0.006 : 0.0);
        }
        oy += 0.012 * Math.cos(phi * 2.0 + s);
      } else if (r === 5) {
        if (isFemale && isFrontFaceCol) {
          // 여성 턱 아래를 빈틈없이 포근하게 감싸는 일체형 턱 스카프(Wimple)
          if (c === 0) {
            ox = Math.sin(s) * 0.006;
            oy = -0.244;
            oz = 0.206;
          } else {
            ox = Math.sign(sinP) * 0.140;
            oy = -0.236 + (c === 1 ? 0.004 : -0.004);
            oz = 0.200;
          }
        } else if (isEdgeCol) {
          ox = Math.sign(sinP) * (isFemale ? 0.270 : 0.312);
          oz = isFemale ? 0.178 : 0.170;
        }
      } else if (r === 6) {
        // 어깨 위 자연스럽게 출렁이는 비정형 천 밑단
        oy += 0.024 * Math.sin(phi * 2.0 + s * 1.3) + 0.012 * Math.cos(phi * 3.0 - s);
        if (isFemale && isFrontFaceCol) {
          if (c === 0) {
            ox = Math.sin(s) * 0.010;
            oy = -0.422;
            oz = 0.228;
          } else {
            ox = Math.sign(sinP) * 0.172;
            oy = -0.392 + (c === 1 ? -0.007 : 0.005);
            oz = 0.218;
          }
        } else if (isEdgeCol) {
          ox = Math.sign(sinP) * (isFemale ? 0.298 : 0.336);
          oz = isFemale ? 0.180 : 0.168;
        }
      }

      // 내측 안감 좌표 계산 (모든 방향에서 내부 두상·머리카락·수염보다 엄격히 외측 유지!)
      const th = isEdgeCol ? sp.thick * 0.78 : sp.thick;
      const distXZ = Math.hypot(ox, oz - sp.cz) || 1;
      const dirX = ox / distXZ;
      const dirZ = (oz - sp.cz) / distXZ;

      let ix = ox - dirX * th;
      let iz = oz - dirZ * th;
      let iy = oy;

      if (r === 1) {
        iy = Math.max(0.285, oy - 0.052);
      } else if (r === 2 && isFrontFaceCol) {
        iy = oy - 0.010;
        iz = oz - 0.036;
      } else if (isFemale && r === 5 && isFrontFaceCol) {
        iy = oy - 0.008;
        iz = oz - 0.036;
      } else if (isFemale && r === 6 && isFrontFaceCol) {
        iz = oz - 0.036;
      }

      if (!isFrontFaceCol) {
        const minSideX = isFemale ? 0.242 : 0.250;
        if (Math.abs(sinP) > 0.65 && Math.abs(ix) < minSideX) {
          ix = Math.sign(ix || sinP) * minSideX;
        }
        if (cosP < -0.55 && iz > -0.218) {
          iz = -0.218;
        }
      }

      oRow.push([ox, oy, oz]);
      iRow.push([ix, iy, iz]);
    }
    P_out.push(oRow);
    P_in.push(iRow);
  }

  // 일체형 두건 폐곡면 지오메트리 조립
  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, apexOut, P_out[1][c], P_out[1][cn]);
    pushTriangle(v, apexIn,  P_in[1][cn], P_in[1][c]);
  }
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, P_out[1][c], P_out[2][c], P_out[2][cn], P_out[1][cn]);
    pushQuad(v, P_in[1][c],  P_in[1][cn], P_in[2][cn],  P_in[2][c]);
  }
  for (let r = 2; r <= 4; r++) {
    for (let c = 2; c <= 9; c++) {
      const cn = c + 1;
      pushQuad(v, P_out[r][c], P_out[r + 1][c], P_out[r + 1][cn], P_out[r][cn]);
      pushQuad(v, P_in[r][c],  P_in[r][cn],     P_in[r + 1][cn],  P_in[r + 1][c]);
    }
  }
  if (isFemale) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, P_out[5][c], P_out[6][c], P_out[6][cn], P_out[5][cn]);
      pushQuad(v, P_in[5][c],  P_in[5][cn], P_in[6][cn],  P_in[6][c]);
    }
  } else {
    for (let c = 2; c <= 9; c++) {
      const cn = c + 1;
      pushQuad(v, P_out[5][c], P_out[6][c], P_out[6][cn], P_out[5][cn]);
      pushQuad(v, P_in[5][c],  P_in[5][cn], P_in[6][cn],  P_in[6][c]);
    }
  }

  const browCols = [10, 11, 0, 1];
  for (let i = 0; i < browCols.length; i++) {
    const c = browCols[i];
    const cn = (c + 1) % cols;
    pushQuad(v, P_out[2][c], P_in[2][c], P_in[2][cn], P_out[2][cn]);
  }
  const sideEndRow = isFemale ? 5 : 6;
  for (let r = 2; r < sideEndRow; r++) {
    pushQuad(v, P_out[r][2], P_in[r][2], P_in[r + 1][2], P_out[r + 1][2]);
    pushQuad(v, P_out[r][10], P_out[r + 1][10], P_in[r + 1][10], P_in[r][10]);
  }
  if (isFemale) {
    for (let i = 0; i < browCols.length; i++) {
      const c = browCols[i];
      const cn = (c + 1) % cols;
      pushQuad(v, P_out[5][c], P_out[5][cn], P_in[5][cn], P_in[5][c]);
    }
  }
  if (isFemale) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, P_out[6][c], P_in[6][c], P_in[6][cn], P_out[6][cn]);
    }
  } else {
    for (let c = 2; c <= 9; c++) {
      const cn = c + 1;
      pushQuad(v, P_out[6][c], P_in[6][c], P_in[6][cn], P_out[6][cn]);
    }
  }

  const shellGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  const data = { shellGeo, P_out, P_in, s };
  _organicHoodDataCache[key] = data;
  return data;
}

// 비정형 두건 외피에 100% 밀착하는 오가닉 로프/밴드 생성기 (뜸 현상 및 천 뚫림 방지)
const _conformalBandGeoCache = {};
function getConformalHoodBandGeo(isFemale, styleSeed, tBand, halfH, radialOut) {
  const seedIdx = Math.abs(Math.round(styleSeed)) % 3;
  const key = `${isFemale ? 'F' : 'M'}_${seedIdx}_${tBand}_${halfH}_${radialOut}`;
  if (_conformalBandGeoCache[key]) return _conformalBandGeoCache[key];

  const data = getOrganicHoodProfileData(isFemale, seedIdx);
  const P1 = data.P_out[1];
  const P2 = data.P_out[2];
  const cols = _HOOD_PHI_TABLE.length;
  const s = data.s;

  const outTop = [], outBot = [], inTop = [], inBot = [];
  for (let c = 0; c < cols; c++) {
    const tTop = Math.max(0.05, tBand - halfH * 1.6);
    const tBot = Math.min(0.95, tBand + halfH * 1.6);

    const samplePt = (t) => [
      P1[c][0] + (P2[c][0] - P1[c][0]) * t,
      P1[c][1] + (P2[c][1] - P1[c][1]) * t,
      P1[c][2] + (P2[c][2] - P1[c][2]) * t
    ];

    const ptT = samplePt(tTop);
    const ptB = samplePt(tBot);
    const ripple = Math.sin(c * 1.8 + s) * 0.005;

    const pushOut = (pt, dr, dy) => {
      const dXZ = Math.hypot(pt[0], pt[2] + 0.025) || 1;
      const nx = pt[0] / dXZ;
      const nz = (pt[2] + 0.025) / dXZ;
      return [pt[0] + nx * dr, pt[1] + dy, pt[2] + nz * dr];
    };

    outTop.push(pushOut(ptT, radialOut,  0.005 + ripple));
    outBot.push(pushOut(ptB, radialOut, -0.005 + ripple));
    inTop.push(pushOut(ptT, -0.018,  0.002 + ripple));
    inBot.push(pushOut(ptB, -0.018, -0.002 + ripple));
  }

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, outTop[c], outBot[c], outBot[cn], outTop[cn]);
    pushQuad(v, inTop[c], outTop[c], outTop[cn], inTop[cn]);
    pushQuad(v, outBot[c], inBot[c], inBot[cn], outBot[cn]);
  }

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _conformalBandGeoCache[key] = geo;
  return geo;
}

function createOpenFrontHoodGroup(hoodColor, isFemale = false, agal1 = null, agal2 = null, veilBand = null, styleSeed = 0) {
  const hoodGrp = new THREE.Group();
  hoodGrp.name = 'hood';

  const data = getOrganicHoodProfileData(isFemale, styleSeed);
  const hoodShell = createLowPolyMesh(data.shellGeo, hoodColor, 0, 0, 0);
  hoodShell.name = 'hoodShell';
  hoodGrp.add(hoodShell);

  if (isFemale) {
    if (veilBand) {
      const vBand = createLowPolyMesh(
        getConformalHoodBandGeo(true, styleSeed, 0.68, 0.062, 0.018),
        veilBand, 0, 0, 0
      );
      vBand.name = 'hoodBand';
      hoodGrp.add(vBand);
    }
  } else {
    if (agal1) {
      const agalUpper = createLowPolyMesh(
        getConformalHoodBandGeo(false, styleSeed, 0.52, 0.068, 0.022),
        agal1, 0, 0, 0
      );
      agalUpper.name = 'hoodBand';
      hoodGrp.add(agalUpper);
    }
    if (agal2) {
      const agalLower = createLowPolyMesh(
        getConformalHoodBandGeo(false, styleSeed, 0.78, 0.064, 0.021),
        agal2, 0, 0, 0
      );
      agalLower.name = 'hoodBand';
      hoodGrp.add(agalLower);
    }
  }

  return hoodGrp;
}

// -------------------------------------------------------------------------
// 3. [예수님 캐릭터 전용 소프트 로우 폴리곤 5:5 웨이브 장발 & 대각선 붉은 숄]
// -------------------------------------------------------------------------
let _jesusHairShellGeo = null;
function getJesusHairShellGeo() {
  if (_jesusHairShellGeo) return _jesusHairShellGeo;

  const cols = 12;
  const phis = _HOOD_PHI_TABLE;
  const P_out = [null];
  const P_in  = [null];

  const apexOut = [0, 0.382, -0.022];
  const apexIn  = [0, 0.265, -0.015];

  const rowSpecs = [
    null,
    { y: 0.318, rx: 0.256, rz: 0.252, cz: -0.018 },
    { y: 0.206, rx: 0.312, rz: 0.300, cz: -0.016 },
    { y: 0.055, rx: 0.334, rz: 0.318, cz: -0.018 },
    { y: -0.115, rx: 0.348, rz: 0.326, cz: -0.020 },
    { y: -0.275, rx: 0.336, rz: 0.314, cz: -0.022 },
    { y: -0.396, rx: 0.296, rz: 0.278, cz: -0.024 }
  ];

  for (let r = 1; r <= 6; r++) {
    const sp = rowSpecs[r];
    const oRow = [];
    const iRow = [];
    for (let c = 0; c < cols; c++) {
      const phi = phis[c];
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const isEdge = (c === 2 || c === 10);

      const waveX = (r >= 3) ? Math.sin(r * 1.45 + Math.abs(phi) * 1.8) * 0.018 : 0;
      const partDip = (r <= 2 && c === 0) ? -0.022 : 0;
      const crownSwell = (r === 1 && (c === 1 || c === 11 || c === 2 || c === 10)) ? 0.018 : 0;

      let ox = sinP * (sp.rx + waveX + crownSwell);
      let oz = cosP * (sp.rz + waveX * 0.7) + sp.cz;
      let oy = sp.y + partDip + crownSwell * 0.5;

      if (r === 2) {
        if (c === 0) { oy = 0.218; oz = 0.238; }
        else if (c === 1 || c === 11) { oy = 0.204; oz = 0.244; }
        else if (isEdge) { oy = 0.162; ox = Math.sign(sinP) * 0.278; oz = 0.205; }
      } else if (r >= 3 && isEdge) {
        const edgeW = (r === 4) ? 0.312 : (r === 5 ? 0.302 : (r === 6 ? 0.264 : 0.292));
        ox = Math.sign(sinP) * edgeW;
        oz = (r === 3 ? 0.172 : (r === 4 ? 0.155 : (r === 5 ? 0.135 : 0.105)));
      }
      if (r === 6) {
        oy += Math.sin(phi * 4.0) * 0.020;
      }

      const th = (r === 6) ? 0.024 : 0.042;
      const dXZ = Math.hypot(ox, oz - sp.cz) || 1;
      const ix = ox - (ox / dXZ) * th;
      const iz = oz - ((oz - sp.cz) / dXZ) * th;
      const iy = (r === 1) ? oy - 0.045 : oy;

      oRow.push([ox, oy, oz]);
      iRow.push([ix, iy, iz]);
    }
    P_out.push(oRow);
    P_in.push(iRow);
  }

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, apexOut, P_out[1][c], P_out[1][cn]);
    pushTriangle(v, apexIn,  P_in[1][cn], P_in[1][c]);
  }
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, P_out[1][c], P_out[2][c], P_out[2][cn], P_out[1][cn]);
    pushQuad(v, P_in[1][c],  P_in[1][cn], P_in[2][cn],  P_in[2][c]);
  }
  for (let r = 2; r <= 5; r++) {
    for (let c = 2; c <= 9; c++) {
      const cn = c + 1;
      pushQuad(v, P_out[r][c], P_out[r + 1][c], P_out[r + 1][cn], P_out[r][cn]);
      pushQuad(v, P_in[r][c],  P_in[r][cn],     P_in[r + 1][cn],  P_in[r + 1][c]);
    }
  }
  const browCols = [10, 11, 0, 1];
  for (let i = 0; i < browCols.length; i++) {
    const c = browCols[i], cn = (c + 1) % cols;
    pushQuad(v, P_out[2][c], P_in[2][c], P_in[2][cn], P_out[2][cn]);
  }
  for (let r = 2; r < 6; r++) {
    pushQuad(v, P_out[r][2],  P_in[r][2],      P_in[r + 1][2],  P_out[r + 1][2]);
    pushQuad(v, P_out[r][10], P_out[r + 1][10], P_in[r + 1][10], P_in[r][10]);
  }
  for (let c = 2; c <= 9; c++) {
    const cn = c + 1;
    pushQuad(v, P_out[6][c], P_in[6][c], P_in[6][cn], P_out[6][cn]);
  }

  _jesusHairShellGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _jesusHairShellGeo;
}

function createJesusFacetedHairGroup(hairHex = '#4e2f1e') {
  const hairGrp = new THREE.Group();
  hairGrp.name = 'jesusHair';

  const shellMesh = createLowPolyMesh(getJesusHairShellGeo(), hairHex, 0, 0, 0);
  hairGrp.add(shellMesh);

  // 부드러운 5:5 커튼 앞머리 (좌·우 관자놀이 방향으로 우아하게 아치형(/ \) 흘러내림)
  const bangGeo = new THREE.CylinderGeometry(0.024, 0.034, 0.195, 5);
  bangGeo.scale(1.0, 1.0, 0.60);
  const bangNonIdx = bangGeo.toNonIndexed();
  bangNonIdx.computeVertexNormals();

  const bangL = createLowPolyMesh(bangNonIdx, hairHex, -0.118, 0.196, 0.214, false);
  bangL.rotation.set(0.14, -0.32, -1.16);
  const bangR = createLowPolyMesh(bangNonIdx, hairHex,  0.118, 0.196, 0.214, false);
  bangR.rotation.set(0.14,  0.32,  1.16);

  hairGrp.add(bangL, bangR);
  return hairGrp;
}

function createJesusDiagonalRedSashGroup(sashHex = '#c83228', foldHex = '#ad261d') {
  return createTurnaroundPleatedSashMesh(sashHex, foldHex, true);
}

function createJesusBellSleeveArm(isLeft, robeHex = '#e8e6e2', cuffHex = '#d8d5d0', skinHex = '#f2cfb4') {
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.position.set(side * 0.26, 1.45, 0.0);

  const pivot = new THREE.Group();
  pivot.rotation.z = side * 0.24;

  const shCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.135, 0), robeHex, 0, 0.01, 0);
  pivot.add(shCap);

  const sleeveLen = 0.48;
  const sGeo = new THREE.CylinderGeometry(0.125, 0.21, sleeveLen, 6, 1, false);
  sGeo.translate(0, -sleeveLen * 0.5, 0);
  sGeo.rotateY(Math.PI / 6);
  const sMesh = createLowPolyMesh(sGeo.toNonIndexed(), robeHex, 0, 0, 0);
  pivot.add(sMesh);

  const innerCuff = createLowPolyMesh(new THREE.CylinderGeometry(0.095, 0.105, 0.08, 8), cuffHex, 0, -0.50, 0);
  // 둥글고 부드러운 소프트 로우 폴리곤 예수님 손 (손목 + 둥근 손바닥 + 자연스럽게 모인 손가락 + 둥근 엄지)
  const wrist = createLowPolyMesh(new THREE.CylinderGeometry(0.056, 0.052, 0.06, 8), skinHex, 0, -0.535, 0.005, false);
  const palm = createLowPolyMesh(new THREE.IcosahedronGeometry(0.072, 1), skinHex, 0, -0.59, 0.012);
  palm.scale.set(0.95, 1.12, 0.56);
  const fingers = createLowPolyMesh(new THREE.DodecahedronGeometry(0.056, 0), skinHex, -side * 0.008, -0.665, 0.018);
  fingers.scale.set(0.92, 1.08, 0.44);
  fingers.rotation.x = 0.16;
  fingers.rotation.z = -side * 0.14;
  const fingerTips = createLowPolyMesh(new THREE.DodecahedronGeometry(0.044, 0), skinHex, -side * 0.012, -0.71, 0.028, false);
  fingerTips.scale.set(0.88, 0.72, 0.42);
  const thumb = createLowPolyMesh(new THREE.DodecahedronGeometry(0.036, 0), skinHex, -side * 0.058, -0.60, 0.042, false);
  thumb.scale.set(0.75, 1.38, 0.72);
  thumb.rotation.z = side * 0.42;
  thumb.rotation.x = 0.25;

  pivot.add(innerCuff, wrist, palm, fingers, fingerTips, thumb);
  armGrp.add(pivot);
  armGrp.userData.handStyle = 'soft_lowpoly_rounded';
  armGrp.userData.handPivot = pivot;
  return armGrp;
}

// =========================================================================
// [ep4_miracle_assets.js - 파트 2/3]
// 4. 일반 캐릭터용 숄, 술 패널, 소매, 허리띠 빌더
// 5. 남성 3종 · 여성 3종 변형 팔레트 (머리카락 노출) 및 LOD 적용 캐릭터 팩토리
// =========================================================================

// -------------------------------------------------------------------------
// 4. 일반 캐릭터용 숄, 술 패널, 소매, 허리띠 빌더
// -------------------------------------------------------------------------
function createCleanIsraeliteMantleGroup(shawlHex, stripe1Hex, stripe2Hex, isFemale) {
  const mantleGrp = new THREE.Group();

  const shoulderYoke = createLowPolyMesh(new THREE.CylinderGeometry(0.19, 0.34, 0.16, 8), shawlHex, 0, 1.49, -0.01);
  shoulderYoke.scale.set(1.10, 1.0, 0.72);
  mantleGrp.add(shoulderYoke);

  const chestBandGeo = new THREE.BoxGeometry(0.145, 0.50, 0.055);
  const frontBandL = createLowPolyMesh(chestBandGeo, shawlHex, -0.155, 1.25, 0.165);
  frontBandL.rotation.z = -0.05;
  frontBandL.rotation.x = -0.04;
  const frontBandR = createLowPolyMesh(chestBandGeo, shawlHex,  0.155, 1.25, 0.165);
  frontBandR.rotation.z =  0.05;
  frontBandR.rotation.x = -0.04;
  mantleGrp.add(frontBandL, frontBandR);

  const backGeo = new THREE.BoxGeometry(0.74, 0.50, 0.05, 2, 2, 1);
  const bPos = backGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    let bx = bPos.getX(i), by = bPos.getY(i), bz = bPos.getZ(i);
    if (by < -0.1) {
      if (bx > 0.1) { by -= 0.14; bx += 0.08; }
      else if (bx < -0.1) { by += 0.10; bx -= 0.04; }
      else { by -= 0.02; }
    }
    if (Math.abs(bx) < 0.08 && Math.abs(by) < 0.1 && bz < 0) {
      bz -= 0.035;
    }
    bPos.setXYZ(i, bx, by, bz);
  }
  const finalBackGeo = backGeo.toNonIndexed();
  finalBackGeo.computeVertexNormals();
  const backCapeMesh = createLowPolyMesh(finalBackGeo, shawlHex, 0.02, 1.28, -0.165);
  mantleGrp.add(backCapeMesh);

  const leftPanel = createContouredFrontShawlPanel(0.175, 0.41, shawlHex, stripe1Hex, stripe2Hex);
  leftPanel.position.set(-0.145, 0.97, 0.195);
  leftPanel.rotation.x = -0.18;
  leftPanel.rotation.z = -0.04;

  const rightPanel = createContouredFrontShawlPanel(0.185, 0.49, shawlHex, stripe1Hex, stripe2Hex);
  rightPanel.position.set(0.135, 0.97, 0.205);
  rightPanel.rotation.x = -0.18;
  rightPanel.rotation.z =  0.06;

  mantleGrp.add(leftPanel, rightPanel);
  return mantleGrp;
}

function createContouredFrontShawlPanel(width, length, shawlHex, stripe1Hex, stripe2Hex) {
  const panelGrp = new THREE.Group();
  const mainBody = createLowPolyMesh(new THREE.BoxGeometry(width, length, 0.032), shawlHex, 0, -length * 0.5, 0);
  panelGrp.add(mainBody);

  if (stripe1Hex && stripe2Hex) {
    const sY = -length + 0.038;
    panelGrp.add(
      createLowPolyMesh(new THREE.BoxGeometry(width + 0.004, 0.018, 0.038), stripe2Hex, 0, sY + 0.132, 0.002, false),
      createLowPolyMesh(new THREE.BoxGeometry(width + 0.004, 0.045, 0.038), stripe1Hex, 0, sY + 0.086, 0.002, false),
      createLowPolyMesh(new THREE.BoxGeometry(width + 0.004, 0.042, 0.038), stripe2Hex, 0, sY + 0.036, 0.002, false),
      createLowPolyMesh(new THREE.BoxGeometry(width + 0.004, 0.016, 0.038), stripe2Hex, 0, sY + 0.002, 0.002, false)
    );
  }

  const fringeCount = 7;
  const fringeH = 0.088;
  const gapBacking = createLowPolyMesh(
    new THREE.BoxGeometry(width * 0.96, fringeH, 0.020),
    '#2b1d12',
    0,
    -length - fringeH * 0.5,
    0,
    false
  );
  panelGrp.add(gapBacking);

  const fWidth = (width / fringeCount) * 0.66;
  for (let i = 0; i < fringeCount; i++) {
    const fx = -width * 0.5 + (i + 0.5) * (width / fringeCount);
    const tassel = createLowPolyMesh(
      new THREE.BoxGeometry(fWidth, fringeH, 0.036),
      shawlHex,
      fx,
      -length - fringeH * 0.5,
      0.002,
      false
    );
    panelGrp.add(tassel);
  }
  return panelGrp;
}

function wrapPivotWithContent(name, x, y, z, parts) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(x, y, z);
  const content = new THREE.Group();
  content.name = name + 'Content';
  content.position.set(-x, -y, -z);
  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) content.add(parts[i]);
  }
  pivot.add(content);
  return pivot;
}

function wrapWristPivot(wristY, handParts) {
  return wrapPivotWithContent('wristPivot', 0, wristY, 0, handParts);
}

function wrapAnklePivot(footParts, ankleY = -0.312) {
  return wrapPivotWithContent('anklePivot', 0, ankleY, 0, footParts);
}

function wrapUpperBodyWithTorsoPivot(rootGroup, upperNodes) {
  const torsoPivot = wrapPivotWithContent('torsoPivot', 0, 0.96, 0, upperNodes);
  rootGroup.add(torsoPivot);
  return torsoPivot;
}

function collectCharacterJointRig(rootGroup, extra = {}) {
  const lLeg = rootGroup.getObjectByName('lLeg') || rootGroup.children[0] || null;
  const rLeg = rootGroup.getObjectByName('rLeg') || rootGroup.children[1] || null;
  const torsoPivot = rootGroup.getObjectByName('torsoPivot') || null;
  const lArm = rootGroup.getObjectByName('lArm') || null;
  const rArm = rootGroup.getObjectByName('rArm') || null;
  const head = rootGroup.getObjectByName('headPivot') || null;

  const lKnee = lLeg ? (lLeg.getObjectByName('kneePivot') || null) : null;
  const rKnee = rLeg ? (rLeg.getObjectByName('kneePivot') || null) : null;
  const lAnkle = lLeg ? (lLeg.getObjectByName('anklePivot') || null) : null;
  const rAnkle = rLeg ? (rLeg.getObjectByName('anklePivot') || null) : null;

  const lElbow = lArm ? (lArm.getObjectByName('elbowPivot') || null) : null;
  const rElbow = rArm ? (rArm.getObjectByName('elbowPivot') || null) : null;
  const lWrist = lArm ? (lArm.getObjectByName('wristPivot') || null) : null;
  const rWrist = rArm ? (rArm.getObjectByName('wristPivot') || null) : null;
  const lGrip = lArm ? (lArm.getObjectByName('gripPoint') || null) : null;
  const rGrip = rArm ? (rArm.getObjectByName('gripPoint') || null) : null;

  const capePivot = rootGroup.getObjectByName('capePivot') || null;
  const scarfPivot = rootGroup.getObjectByName('scarfPivot') || null;
  const packPivot = rootGroup.getObjectByName('packPivot') || null;

  return Object.assign({
    lLeg, rLeg, lKnee, rKnee, lAnkle, rAnkle,
    torsoPivot,
    lArm, rArm, lElbow, rElbow, lWrist, rWrist, lGrip, rGrip,
    head,
    capePivot, scarfPivot, packPivot,
    bodyRoot: rootGroup
  }, extra);
}

function createSeamlessPonchoArm(isLeft, shawlHex, stripe1Hex, stripe2Hex, innerSleeveHex, skinHex) {
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.27, 1.46, 0.0);

  const sleevePivot = new THREE.Group();
  sleevePivot.rotation.z = side * 0.28;

  const shoulderCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.145, 0), shawlHex, 0, 0.01, 0);
  shoulderCap.scale.set(1.0, 0.85, 0.95);
  sleevePivot.add(shoulderCap);

  const shawlLen = 0.42;
  const shawlGeo = new THREE.CylinderGeometry(0.135, 0.215, shawlLen, 6, 1, false);
  shawlGeo.translate(0, -shawlLen * 0.5, 0);
  shawlGeo.rotateY(Math.PI / 6);
  const shawlMesh = createLowPolyMesh(shawlGeo.toNonIndexed(), shawlHex, 0, 0.01, 0);
  sleevePivot.add(shawlMesh);

  if (stripe1Hex && stripe2Hex) {
    const addBand = (yTop, yBot, colHex) => {
      const h = yTop - yBot;
      const tTop = Math.abs(yTop) / shawlLen;
      const tBot = Math.abs(yBot) / shawlLen;
      const rTop = THREE.MathUtils.lerp(0.135, 0.215, tTop) + 0.004;
      const rBot = THREE.MathUtils.lerp(0.135, 0.215, tBot) + 0.004;
      const bGeo = new THREE.CylinderGeometry(rTop, rBot, h, 6, 1, false);
      bGeo.rotateY(Math.PI / 6);
      const bMesh = createLowPolyMesh(bGeo.toNonIndexed(), colHex, 0, (yTop + yBot) * 0.5 + 0.01, 0, false);
      sleevePivot.add(bMesh);
    };
    addBand(-0.24, -0.260, stripe2Hex);
    addBand(-0.272, -0.320, stripe1Hex);
    addBand(-0.330, -0.376, stripe2Hex);
    addBand(-0.386, -0.404, stripe2Hex);
  }

  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, -0.38, 0);
  lowerArmGrp.rotation.z = -side * 0.15;

  const elbowCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.082, 0), innerSleeveHex, 0, 0, 0, false);
  elbowCap.scale.set(0.95, 0.90, 0.95);
  const innerGeo = new THREE.CylinderGeometry(0.092, 0.106, 0.18, 6, 1, false);
  const innerSleeve = createLowPolyMesh(innerGeo.toNonIndexed(), innerSleeveHex, 0, -0.08, 0);

  const palm = createLowPolyMesh(new THREE.CylinderGeometry(0.056, 0.050, 0.086, 6), skinHex, 0, -0.215, 0.008);
  palm.scale.set(0.84, 1.0, 1.04);
  const fingers = createLowPolyMesh(getZacchaeusFingersGeo(isLeft), skinHex, 0, -0.247, 0.010);
  const thumb = createLowPolyMesh(new THREE.CylinderGeometry(0.018, 0.023, 0.064, 6), skinHex, -side * 0.044, -0.224, 0.048, false);
  thumb.rotation.x = 0.28;
  thumb.rotation.z = side * 0.16;

  const handGrip = new THREE.Object3D();
  handGrip.name = isLeft ? 'handGripL' : 'handGripR';
  handGrip.position.set(0, -0.23, 0.025);

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.225, 0.012);

  const wristPivot = wrapWristPivot(-0.17, [palm, fingers, thumb, handGrip, gripPoint]);
  lowerArmGrp.add(elbowCap, innerSleeve, wristPivot);
  sleevePivot.add(lowerArmGrp);
  armGrp.add(sleevePivot);
  return armGrp;
}

function createEllipticalDoubleRopeBelt(beltHex, knotHex, withFrontTassels = true) {
  const beltGrp = new THREE.Group();

  const upperRope = createLowPolyMesh(new THREE.CylinderGeometry(0.255, 0.26, 0.060, 10), beltHex, 0, 1.03, 0);
  upperRope.scale.set(1.0, 1.0, 0.72);
  const lowerRope = createLowPolyMesh(new THREE.CylinderGeometry(0.26, 0.265, 0.060, 10), knotHex, 0, 0.97, 0);
  lowerRope.scale.set(1.0, 1.0, 0.72);
  beltGrp.add(upperRope, lowerRope);

  if (withFrontTassels) {
    const frontKnot = createLowPolyMesh(new THREE.DodecahedronGeometry(0.070, 0), knotHex, 0.06, 1.00, 0.195, false);
    const fStrap1 = createLowPolyMesh(new THREE.BoxGeometry(0.052, 0.35, 0.040), beltHex, 0.03, 0.80, 0.225, false);
    fStrap1.rotation.x = -0.15;
    fStrap1.rotation.z = 0.08;
    const fTip1   = createLowPolyMesh(new THREE.ConeGeometry(0.046, 0.08, 4), knotHex, 0.045, 0.61, 0.25, false);
    fTip1.rotation.y = Math.PI / 4;

    const fStrap2 = createLowPolyMesh(new THREE.BoxGeometry(0.052, 0.29, 0.040), knotHex, 0.10, 0.83, 0.215, false);
    fStrap2.rotation.x = -0.15;
    fStrap2.rotation.z = -0.07;
    const fTip2   = createLowPolyMesh(new THREE.ConeGeometry(0.046, 0.08, 4), beltHex, 0.09, 0.67, 0.235, false);
    fTip2.rotation.y = Math.PI / 4;

    const backKnot = createLowPolyMesh(new THREE.DodecahedronGeometry(0.062, 0), knotHex, 0, 0.98, -0.185, false);
    const bCord1 = createLowPolyMesh(new THREE.BoxGeometry(0.046, 0.15, 0.040), beltHex, -0.036, 0.88, -0.205, false);
    bCord1.rotation.x = 0.15;
    bCord1.rotation.z = 0.12;
    const bTassel1 = createLowPolyMesh(new THREE.ConeGeometry(0.046, 0.095, 4), knotHex, -0.048, 0.77, -0.225, false);
    bTassel1.rotation.y = Math.PI / 4;

    const bCord2 = createLowPolyMesh(new THREE.BoxGeometry(0.046, 0.19, 0.040), knotHex,  0.036, 0.86, -0.205, false);
    bCord2.rotation.x = 0.15;
    bCord2.rotation.z = -0.08;
    const bTassel2 = createLowPolyMesh(new THREE.ConeGeometry(0.046, 0.095, 4), beltHex,  0.044, 0.73, -0.225, false);
    bTassel2.rotation.y = Math.PI / 4;

    beltGrp.add(frontKnot, fStrap1, fTip1, fStrap2, fTip2, backKnot, bCord1, bTassel1, bCord2, bTassel2);
  }
  return beltGrp;
}

// -------------------------------------------------------------------------
// 5. 남성 3종 · 여성 3종 변형 팔레트 및 메인 캐릭터 생성 함수
// -------------------------------------------------------------------------
const ISRAELITE_MALE_VARIANTS = [
  {
    robe: '#8d6649', sleeve: '#8d6649', shawl: '#ece6d8',
    stripe1: '#4a80a8', stripe2: '#1b263b',
    headcloth: '#ece6d8', agal1: '#d1c3aa', agal2: '#b8a689',
    belt: '#a68e71', beltSub: '#8c7355',
    hair: '#221a15', skin: '#eccab0', sandal: '#3b2416',
    beardStyle: 'full', headwear: 'sudra_double'
  },
  {
    robe: '#5c6446', sleeve: '#5c6446', shawl: '#f0e8d5',
    stripe1: '#b45309', stripe2: '#7f1d1d',
    headcloth: null, agal1: null, agal2: null,
    belt: '#926c44', beltSub: '#785230',
    hair: '#2b1d12', skin: '#e8c3a5', sandal: '#3b2212',
    beardStyle: 'short', headwear: 'none' // 머리카락 노출
  },
  {
    robe: '#3f5166', sleeve: '#3f5166', shawl: '#f4efe6',
    stripe1: '#d97706', stripe2: '#4c1d95',
    headcloth: null, agal1: null, agal2: null,
    belt: '#b48a58', beltSub: '#8c663b',
    hair: '#1e1b18', skin: '#f0cfb4', sandal: '#29180e',
    beardStyle: 'trimmed', headwear: 'none' // 머리카락 노출
  }
];

const ISRAELITE_FEMALE_VARIANTS = [
  {
    skirt: '#4e2f1e', bodice: '#f2f2f0', sleeve: '#4e2f1e',
    veil: '#f4f4f2', shawl: '#f4f4f2',
    stripe1: null, stripe2: null, veilBand: null,
    belt: '#8c7051', beltSub: '#70563b',
    hair: '#4a2c18', skin: '#f0cfb4', shoe: '#222022'
  },
  {
    skirt: '#6b2c2e', bodice: '#f7f0e4', sleeve: '#6b2c2e',
    veil: '#f7f0e4', shawl: '#f7f0e4',
    stripe1: '#be185d', stripe2: '#78350f', veilBand: '#d97706',
    belt: '#9c7a54', beltSub: '#7c5d3b',
    hair: '#3b2212', skin: '#f3d4ba', shoe: '#2b1d16'
  },
  {
    skirt: '#2c4257', bodice: '#eef4f8', sleeve: '#2c4257',
    veil: '#f0f4f8', shawl: '#f0f4f8',
    stripe1: '#38bdf8', stripe2: '#1e3a8a', veilBand: '#0284c7',
    belt: '#94785b', beltSub: '#735a40',
    hair: '#29170b', skin: '#f0cfb4', shoe: '#1e242b'
  }
];

// 온라인 멀티플레이 전용 어린이 대원(패스파인더 · 어드벤처러) 오른팔 어깨 로고 텍스처 · 패치 캐시
const CLUB_SHOULDER_LOGO_URLS = {
  pathfinder: 'assets/img/pathfinder_logo.png?v=21',
  adventurer: 'assets/img/adventurer_logo.png?v=21'
};
const CLUB_SHOULDER_LOGO_FALLBACK_DATA_URIS = {
  pathfinder: 'data:image/png;base64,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',
  adventurer: 'data:image/png;base64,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'
};
const _clubShoulderLogoMatCache = {};
const _clubShoulderPatchGeoCache = {};

function getClubShoulderLogoMaterial(clubKey) {
  if (!CLUB_SHOULDER_LOGO_URLS[clubKey]) return null;
  if (_clubShoulderLogoMatCache[clubKey]) return _clubShoulderLogoMatCache[clubKey];

  let blankCanvas = null;
  if (typeof document !== 'undefined') {
    blankCanvas = document.createElement('canvas');
    blankCanvas.width = 1;
    blankCanvas.height = 1;
  }
  const tex = new THREE.Texture(blankCanvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  if (blankCanvas) tex.needsUpdate = true;
  tex.userData = { _cached: true };

  const mat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    map: tex,
    emissive: new THREE.Color(0x2e2e2e),
    emissiveMap: tex,
    shininess: 0,
    specular: 0x000000,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  mat.userData = { _cached: true };

  const applyDataUriFallback = () => {
    const uri = CLUB_SHOULDER_LOGO_FALLBACK_DATA_URIS[clubKey];
    if (!uri || uri.startsWith('__')) return;
    const img = new Image();
    img.onload = () => {
      tex.image = img;
      tex.needsUpdate = true;
      mat.needsUpdate = true;
      if (typeof window.onMiracleClubLogoLoaded === 'function') {
        window.onMiracleClubLogoLoaded(clubKey);
      }
    };
    img.src = uri;
  };

  if (typeof location !== 'undefined' && location.protocol === 'file:') {
    applyDataUriFallback();
  } else {
    const loader = new THREE.TextureLoader();
    loader.load(
      CLUB_SHOULDER_LOGO_URLS[clubKey],
      (loadedTex) => {
        tex.image = loadedTex.image;
        tex.needsUpdate = true;
        mat.needsUpdate = true;
        loadedTex.dispose();
        if (typeof window.onMiracleClubLogoLoaded === 'function') {
          window.onMiracleClubLogoLoaded(clubKey);
        }
      },
      undefined,
      applyDataUriFallback
    );
  }

  _clubShoulderLogoMatCache[clubKey] = mat;
  return mat;
}

function getClubShoulderPatchGeo(clubKey) {
  if (_clubShoulderPatchGeoCache[clubKey]) return _clubShoulderPatchGeoCache[clubKey];
  const isAdv = (clubKey === 'adventurer');
  const patchH = isAdv ? 0.172 : 0.162;
  const thetaLength = isAdv ? 1.274 : 1.20;
  const thetaStart = Math.PI * 1.5 - thetaLength * 0.5;
  const geo = new THREE.CylinderGeometry(0.133, 0.137, patchH, 12, 1, true, thetaStart, thetaLength);
  markCachedGeo(geo);
  _clubShoulderPatchGeoCache[clubKey] = geo;
  return geo;
}

// 온라인 멀티플레이 전용 어린이 대원(패스파인더 · 어드벤처러) 소프트 로우폴리 반팔 팔 빌더
function createKidShortSleeveArm(isLeft, shirtHex, cuffHex, skinHex, clubLogoKey = null) {
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.27, 1.46, 0.0);

  const sleevePivot = new THREE.Group();
  sleevePivot.rotation.z = side * 0.20;

  // 반팔 소매 어깨 캡 & 짧은 통소매
  const shoulderCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.128, 0), shirtHex, 0, 0.01, 0);
  shoulderCap.scale.set(1.0, 0.88, 0.96);
  const shortSleeve = createLowPolyMesh(new THREE.CylinderGeometry(0.115, 0.132, 0.24, 7), shirtHex, 0, -0.11, 0);
  const sleeveCuff = createLowPolyMesh(new THREE.CylinderGeometry(0.134, 0.136, 0.036, 7), cuffHex, 0, -0.22, 0, false);
  sleevePivot.add(shoulderCap, shortSleeve, sleeveCuff);

  // 캐릭터가 +Z 정면을 향하므로 isLeft(side=-1, x=-0.27)이 해부학적 오른팔 — 오른쪽 어깨 소매 외측에 대원 로고 패치 부착!
  if (isLeft && (clubLogoKey === 'pathfinder' || clubLogoKey === 'adventurer')) {
    const logoMat = getClubShoulderLogoMaterial(clubLogoKey);
    const logoGeo = getClubShoulderPatchGeo(clubLogoKey);
    if (logoMat && logoGeo) {
      const logoPatch = new THREE.Mesh(logoGeo, logoMat);
      logoPatch.name = 'clubShoulderLogo';
      logoPatch.position.set(0, -0.098, 0);
      logoPatch.castShadow = false;
      logoPatch.receiveShadow = false;
      sleevePivot.add(logoPatch);
    }
  }

  // 반팔 아래 드러난 맨팔(전완)과 팔꿈치·손목 관절 + 소프트 로우폴리 손
  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, -0.23, 0);
  lowerArmGrp.rotation.z = -side * 0.10;

  const elbowCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.068, 0), skinHex, 0, 0, 0, false);
  elbowCap.scale.set(0.95, 0.88, 0.95);
  const bareArm = createLowPolyMesh(new THREE.CylinderGeometry(0.076, 0.064, 0.30, 7), skinHex, 0, -0.15, 0);
  const palm = createLowPolyMesh(new THREE.CylinderGeometry(0.056, 0.050, 0.088, 6), skinHex, 0, -0.34, 0.01);
  palm.scale.set(0.84, 1.0, 1.04);
  const fingers = createLowPolyMesh(getZacchaeusFingersGeo(isLeft), skinHex, 0, -0.372, 0.012);
  const thumb = createLowPolyMesh(new THREE.CylinderGeometry(0.018, 0.023, 0.064, 6), skinHex, -side * 0.044, -0.350, 0.048, false);
  thumb.rotation.x = 0.28;
  thumb.rotation.z = side * 0.16;

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.345, 0.014);

  const wristPivot = wrapWristPivot(-0.295, [palm, fingers, thumb, gripPoint]);
  lowerArmGrp.add(elbowCap, bareArm, wristPivot);
  sleevePivot.add(lowerArmGrp);
  armGrp.add(sleevePivot);
  return armGrp;
}

const CLUB_V2_PALETTES = {
  pathfinder_v2: {
    clubKey: 'pathfinder',
    scale: 0.85,
    skin: '#eab994',
    skinShade: '#d59970',
    hair: '#664125',
    hairDark: '#4a2d18',
    hairTop: '#784e2e',
    eye: '#1f1510',
    brow: '#4d2f19',
    mouth: '#9d5948',
    shirt: '#2563eb',
    shirtTrim: '#1d4ed8',
    shorts: '#b59a70',
    shortsPocket: '#9e845b',
    shortsFlap: '#c4aa80',
    belt: '#5c381e',
    buckle: '#dbe3ec',
    watchBand: '#363f4a',
    watchCase: '#242b33',
    watchFace: '#6f93ad',
    sock: '#f0ede6',
    shoe: '#3f6ea0',
    shoeTrim: '#f5f8fc',
    shoeOutsole: '#d3dae3'
  },
  adventurer_v2: {
    clubKey: 'adventurer',
    scale: 0.78,
    skin: '#f0c3a0',
    skinShade: '#dba57e',
    blush: '#e37e70',
    hair: '#694225',
    hairDark: '#4c2e18',
    hairTop: '#7a5030',
    eye: '#1f1510',
    eyeShine: '#ffffff',
    brow: '#4f3019',
    mouth: '#a35d4b',
    shirt: '#f0c840',
    shirtTrim: '#d9ae28',
    shorts: '#3a5775',
    shortsCuff: '#5d7b9a',
    shortsPocket: '#2f4862',
    watchBezel: '#cbd5e1',
    watchFace: '#e2e8f0',
    watchCols: ['#ef4444', '#facc15', '#22c55e', '#3b82f6'],
    sock: '#f0ede6',
    shoe: '#d2433b',
    shoeTrim: '#f5f8fc',
    shoeOutsole: '#d3dae3'
  }
};

let _clubV2StudioEnvMap = null;
let _clubV2StudioEnvAttempted = false;
function getClubV2StudioEnvMap() {
  if (_clubV2StudioEnvMap) return _clubV2StudioEnvMap;
  if (_clubV2StudioEnvAttempted) return null;
  if (typeof THREE === 'undefined' || typeof THREE.PMREMGenerator !== 'function') return null;
  const r = (typeof renderer !== 'undefined' && renderer) ? renderer : (window.renderer || null);
  if (!r || typeof r.getContext !== 'function') return null;
  try {
    const gl = r.getContext();
    if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) return null;
    _clubV2StudioEnvAttempted = true;

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.00, '#9a9187');
    grad.addColorStop(0.38, '#7a7167');
    grad.addColorStop(0.62, '#645c54');
    grad.addColorStop(1.00, '#463f39');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 64);

    // 은은한 스튜디오 키라이트 로브
    const keyGlow = ctx.createRadialGradient(84, 18, 2, 84, 18, 26);
    keyGlow.addColorStop(0.0, 'rgba(255, 245, 224, 0.45)');
    keyGlow.addColorStop(0.6, 'rgba(255, 240, 215, 0.16)');
    keyGlow.addColorStop(1.0, 'rgba(255, 240, 215, 0.00)');
    ctx.fillStyle = keyGlow;
    ctx.fillRect(0, 0, 128, 64);

    const eqTex = new THREE.CanvasTexture(c);
    if (THREE.EquirectangularReflectionMapping !== undefined) {
      eqTex.mapping = THREE.EquirectangularReflectionMapping;
    }
    const prevRT = (typeof r.getRenderTarget === 'function') ? r.getRenderTarget() : null;
    const pmrem = new THREE.PMREMGenerator(r);
    if (typeof pmrem.compileEquirectangularShader === 'function') {
      pmrem.compileEquirectangularShader();
    }
    const envRT = pmrem.fromEquirectangular(eqTex);
    if (typeof r.setRenderTarget === 'function') {
      r.setRenderTarget(prevRT || null);
    }
    eqTex.dispose();
    pmrem.dispose();
    if (envRT && envRT.texture) {
      _clubV2StudioEnvMap = envRT.texture;
      _clubV2StudioEnvMap.userData = { _cached: true, _rt: envRT };
      return _clubV2StudioEnvMap;
    }
  } catch (e) {
    _clubV2StudioEnvAttempted = false;
  }
  return null;
}

const _clubV2ClayMatCache = {};
function matClubV2Clay(hexColor, opts = {}) {
  const {
    roughness = 0.90,
    metalness = 0.01,
    side = THREE.FrontSide,
    vertexColors = false,
    emissiveIntensity = null,
    envMapIntensity = 0.42
  } = opts;
  const envMap = getClubV2StudioEnvMap();
  const hasEnv = Boolean(envMap);
  const defaultEmi = hasEnv ? 0.04 : 0.10;
  const emi = (emissiveIntensity !== null && emissiveIntensity !== undefined) ? emissiveIntensity : defaultEmi;
  const colKey = vertexColors ? 'VC' : hexColor;
  const key = `${colKey}_${roughness}_${metalness}_${side}_${emi}_${envMapIntensity}_${hasEnv ? 1 : 0}`;
  if (!_clubV2ClayMatCache[key]) {
    const m = new THREE.MeshStandardMaterial({
      color: vertexColors ? 0xffffff : hexColor,
      emissive: vertexColors ? '#2e2620' : hexColor,
      emissiveIntensity: emi,
      vertexColors: Boolean(vertexColors),
      flatShading: true,
      roughness,
      metalness,
      side,
      envMap: envMap || null,
      envMapIntensity: hasEnv ? envMapIntensity : 0.0
    });
    m.userData = { _cached: true, _baseEmissive: emi, _baseEnvIntensity: hasEnv ? envMapIntensity : 0.0 };
    _clubV2ClayMatCache[key] = m;
  }
  return _clubV2ClayMatCache[key];
}

function createClubV2Mesh(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
  const { castShadow = true, receiveShadow = true } = opts;
  const hasColors = Boolean(geo && geo.attributes && geo.attributes.color);
  const mat = matClubV2Clay(hexColor, Object.assign({}, opts, {
    vertexColors: opts.vertexColors !== undefined ? opts.vertexColors : hasColors
  }));
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = Boolean(castShadow);
  m.receiveShadow = Boolean(receiveShadow);
  return m;
}

function _clubV2HashNoise(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return (n - Math.floor(n)) * 2 - 1; // [-1, 1]
}

function _applyWarmAOTint(baseCol, aoFactor, facetJitter = 0, outCol) {
  // 검정이 아닌 따뜻한 갈색 톤(#d6c7bc) 방향으로 음영 보간 + 미세 클레이 패싯 변화
  const f = Math.max(0.55, Math.min(1.06, aoFactor + facetJitter));
  const shadowMix = 1.0 - f;
  outCol.setRGB(
    Math.min(1, baseCol.r * (1.0 - shadowMix * 0.92) + 0.84 * shadowMix * 0.14 * baseCol.r),
    Math.min(1, baseCol.g * (1.0 - shadowMix * 1.00) + 0.74 * shadowMix * 0.10 * baseCol.g),
    Math.min(1, baseCol.b * (1.0 - shadowMix * 1.04) + 0.68 * shadowMix * 0.08 * baseCol.b)
  );
  return outCol;
}

function buildBufferGeoFromTrianglesWithColors(verts, cols) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

function pushColoredTriangle(verts, cols, a, b, c, ca, cb, cc) {
  verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  cols.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
}

function pushOrganicQuad(verts, cols, a, b, c, d, ca, cb, cc, cd, flipDiag) {
  if (!flipDiag) {
    pushColoredTriangle(verts, cols, a, b, c, ca, cb, cc);
    pushColoredTriangle(verts, cols, a, c, d, ca, cc, cd);
  } else {
    pushColoredTriangle(verts, cols, a, b, d, ca, cb, cd);
    pushColoredTriangle(verts, cols, b, c, d, cb, cc, cd);
  }
}

function buildClubV2OrganicLoftGeo(colProfile, ringSpecs, apexTop, apexBot, baseHex, opts = {}) {
  const {
    bakeScale = 1.0,
    sculptFn = null,
    colorFn = null,
    facetNoise = 0.018
  } = opts;
  const cols = colProfile.length;
  const rows = ringSpecs.length;
  const baseCol = new THREE.Color(baseHex);
  const tmpCol = new THREE.Color();

  const rings = [];
  const ringCols = [];
  for (let r = 0; r < rows; r++) {
    const sp = ringSpecs[r];
    const xOff = sp.xOff || 0;
    const zOff = sp.zOff || 0;
    const rowPts = [];
    const rowC = [];
    for (let c = 0; c < cols; c++) {
      const pt = [
        (colProfile[c][0] * sp.rx + xOff) * bakeScale,
        sp.y * bakeScale,
        (colProfile[c][1] * sp.rz + zOff) * bakeScale
      ];
      if (sculptFn) sculptFn(pt, r, c, rows, cols);
      rowPts.push(pt);

      const jitter = _clubV2HashNoise(pt[0] * 13.7, pt[1] * 17.3, pt[2] * 19.1) * facetNoise;
      if (colorFn) {
        colorFn(pt, r, c, rows, cols, baseCol, tmpCol, jitter);
      } else {
        _applyWarmAOTint(baseCol, 1.0, jitter, tmpCol);
      }
      rowC.push([tmpCol.r, tmpCol.g, tmpCol.b]);
    }
    rings.push(rowPts);
    ringCols.push(rowC);
  }

  const topP = [apexTop[0] * bakeScale, apexTop[1] * bakeScale, apexTop[2] * bakeScale];
  const botP = [apexBot[0] * bakeScale, apexBot[1] * bakeScale, apexBot[2] * bakeScale];
  if (sculptFn) {
    sculptFn(topP, -1, 0, rows, cols);
    sculptFn(botP, rows, 0, rows, cols);
  }
  const topColArr = [baseCol.r, baseCol.g, baseCol.b];
  const botColArr = [baseCol.r, baseCol.g, baseCol.b];
  if (colorFn) {
    colorFn(topP, -1, 0, rows, cols, baseCol, tmpCol, 0);
    topColArr[0] = tmpCol.r; topColArr[1] = tmpCol.g; topColArr[2] = tmpCol.b;
    colorFn(botP, rows, 0, rows, cols, baseCol, tmpCol, 0);
    botColArr[0] = tmpCol.r; botColArr[1] = tmpCol.g; botColArr[2] = tmpCol.b;
  }

  const v = [];
  const vc = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushColoredTriangle(v, vc, topP, rings[0][c], rings[0][cn], topColArr, ringCols[0][c], ringCols[0][cn]);
    pushColoredTriangle(v, vc, botP, rings[rows - 1][cn], rings[rows - 1][c], botColArr, ringCols[rows - 1][cn], ringCols[rows - 1][c]);
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      const flip = ((r + c) & 1) === 1;
      pushOrganicQuad(
        v, vc,
        rings[r][c], rings[r + 1][c], rings[r + 1][cn], rings[r][cn],
        ringCols[r][c], ringCols[r + 1][c], ringCols[r + 1][cn], ringCols[r][cn],
        flip
      );
    }
  }
  return markCachedGeo(buildBufferGeoFromTrianglesWithColors(v, vc));
}

function buildClubV2VertexColoredGeo(rawGeo, baseHex, colorFn = null, facetNoise = 0.016) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  const pos = g.attributes.position;
  const baseCol = new THREE.Color(baseHex);
  const tmpCol = new THREE.Color();
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const jitter = _clubV2HashNoise(x * 15.1, y * 21.7, z * 11.3) * facetNoise;
    if (colorFn) {
      colorFn(x, y, z, baseCol, tmpCol, jitter);
    } else {
      _applyWarmAOTint(baseCol, 1.0, jitter, tmpCol);
    }
    cols[i * 3] = tmpCol.r;
    cols[i * 3 + 1] = tmpCol.g;
    cols[i * 3 + 2] = tmpCol.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  if (g !== rawGeo) rawGeo.dispose();
  return markCachedGeo(g);
}

function buildClubV2SculptedLockGeo(len, w, thick, curveZ = 0.03, baseHex = '#6a4427', tipHex = '#4d2f1a') {
  // 넓고 평평한 다면체 헤어 가닥 (고깔 형태 대신 판형 클레이 브러시 스트로크)
  const colP = [
    [ 0.00,  1.00],
    [ 0.85,  0.55],
    [ 0.92, -0.35],
    [ 0.00, -1.00],
    [-0.92, -0.35],
    [-0.85,  0.55]
  ];
  const rSpecs = [
    { y:  0.00,         rx: w * 0.88, rz: thick * 0.90, zOff: -0.005 },
    { y: -len * 0.36,   rx: w * 1.00, rz: thick * 0.98, zOff: curveZ * 0.65 },
    { y: -len * 0.74,   rx: w * 0.62, rz: thick * 0.65, zOff: curveZ * 0.95 }
  ];
  const cTop = new THREE.Color(baseHex);
  const cTip = new THREE.Color(tipHex);
  return buildClubV2OrganicLoftGeo(
    colP, rSpecs,
    [0, 0.02, -0.005],
    [0, -len, curveZ * 0.85],
    baseHex,
    {
      facetNoise: 0.015,
      colorFn: (pt, r, c, rows, cols, bCol, outCol, jitter) => {
        const t = Math.max(0, Math.min(1, -pt[1] / Math.max(0.05, len)));
        outCol.copy(cTop).lerp(cTip, t * 0.45);
        _applyWarmAOTint(outCol, 1.0 - t * 0.06, jitter, outCol);
      }
    }
  );
}

const _clubV2HeadGeoCache = {};
function getClubV2HeadGeo(variant) {
  if (_clubV2HeadGeoCache[variant]) return _clubV2HeadGeoCache[variant];
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const colProfile = [
    [ 0.00,  1.00], // 0: 정면 중앙
    [ 0.48,  0.94], // 1: 정면 좌측 눈/광대 외곽
    [ 0.84,  0.66], // 2: 좌측 볼 외곽
    [ 1.00,  0.14], // 3: 좌측 귀 앞 관자
    [ 0.92, -0.44], // 4: 좌측 측후두
    [ 0.56, -0.88], // 5: 좌측 후두부
    [ 0.00, -1.00], // 6: 정후면
    [-0.56, -0.88], // 7: 우측 후두부
    [-0.92, -0.44], // 8: 우측 측후두
    [-1.00,  0.14], // 9: 우측 귀 앞 관자
    [-0.84,  0.66], // 10: 우측 볼 외곽
    [-0.48,  0.94]  // 11: 정면 우측 눈/광대 외곽
  ];

  // 12각형 7단 유기적 로프트 (패스파인더: ~3.6등신 깔끔한 소년형, 어드벤처러: ~3.15등신 통통한 둥근 볼살)
  const ringSpecs = isAdv ? [
    { y:  0.228, rx: 0.214, rz: 0.200, zOff: -0.010 },
    { y:  0.142, rx: 0.262, rz: 0.236, zOff: -0.003 },
    { y:  0.045, rx: 0.284, rz: 0.250, zOff:  0.002 },
    { y: -0.042, rx: 0.288, rz: 0.254, zOff:  0.006 }, // 볼살 가장 통통한 구간
    { y: -0.128, rx: 0.268, rz: 0.238, zOff:  0.010 },
    { y: -0.198, rx: 0.198, rz: 0.190, zOff:  0.018 },
    { y: -0.246, rx: 0.096, rz: 0.112, zOff:  0.026 }
  ] : [
    { y:  0.228, rx: 0.195, rz: 0.188, zOff: -0.008 },
    { y:  0.142, rx: 0.238, rz: 0.220, zOff: -0.002 },
    { y:  0.048, rx: 0.254, rz: 0.232, zOff:  0.002 },
    { y: -0.038, rx: 0.248, rz: 0.228, zOff:  0.004 },
    { y: -0.125, rx: 0.214, rz: 0.204, zOff:  0.010 },
    { y: -0.195, rx: 0.148, rz: 0.156, zOff:  0.020 },
    { y: -0.242, rx: 0.072, rz: 0.095, zOff:  0.028 }
  ];

  const blushCol = isAdv ? new THREE.Color(p.blush) : null;
  const geo = buildClubV2OrganicLoftGeo(
    colProfile,
    ringSpecs,
    [0, isAdv ? 0.268 : 0.266, -0.012],
    [0, isAdv ? -0.258 : -0.254, 0.016],
    p.skin,
    {
      facetNoise: 0.015,
      sculptFn: (pt, r, c) => {
        // 1) 일체형 소프트 로우폴리 코 (중앙 정면 c === 0 부근 부드럽고 완만한 콧등/코끝 돌출)
        if (c === 0 && (r === 2 || r === 3)) {
          const nosePush = (r === 3) ? (isAdv ? 0.014 : 0.016) : (isAdv ? 0.006 : 0.008);
          pt[2] += nosePush;
          if (r === 3) pt[1] += 0.004;
        }
        // 1b) 코 아래 인중/입술 라인이 과하게 꺾여 어두운 줄이 생기지 않도록 미세 보정
        if (c === 0 && r === 4) {
          pt[2] += 0.007;
        }
        // 2) 어드벤처러 통통한 아래볼 볼륨 살짝 강조
        if (isAdv && (c === 2 || c === 10) && (r === 3 || r === 4)) {
          pt[0] *= 1.025;
          pt[2] += 0.005;
        }
      },
      colorFn: (pt, r, c, rows, cols, bCol, outCol, jitter) => {
        // 이마 헤어라인 AO + 턱밑 음영 AO
        let ao = 1.0;
        if (pt[1] > 0.12) ao -= 0.05;
        if (pt[1] < -0.15) ao -= Math.min(0.16, (-0.15 - pt[1]) * 1.15);
        _applyWarmAOTint(bCol, ao, jitter, outCol);

        // 어드벤처러 복숭아빛 볼터치 버텍스 그라데이션 (스티커 원판 제거!)
        if (isAdv && blushCol && pt[2] > 0.12) {
          const bx = Math.abs(pt[0]) - 0.150;
          const by = pt[1] - (-0.058);
          const dist = Math.sqrt(bx * bx * 1.1 + by * by * 1.5);
          if (dist < 0.115) {
            const w = Math.pow(1.0 - dist / 0.115, 1.25) * 0.56;
            outCol.lerp(blushCol, w);
          }
        }
      }
    }
  );
  _clubV2HeadGeoCache[variant] = geo;
  return geo;
}

const _clubV2HairCapGeoCache = {};
function getClubV2HairCapGeo(variant) {
  if (_clubV2HairCapGeoCache[variant]) return _clubV2HairCapGeoCache[variant];
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');

  const colP = [
    [ 0.00,  1.00], // 0: 앞이마 중앙
    [ 0.46,  0.93], // 1: 앞이마 좌
    [ 0.82,  0.65], // 2: 관자 좌
    [ 1.00,  0.14], // 3: 귀 위 좌
    [ 0.94, -0.42], // 4: 측후두 좌
    [ 0.58, -0.86], // 5: 후두 좌
    [ 0.00, -1.00], // 6: 뒷목 중앙
    [-0.58, -0.86], // 7: 후두 우
    [-0.94, -0.42], // 8: 측후두 우
    [-1.00,  0.14], // 9: 귀 위 우
    [-0.82,  0.65], // 10: 관자 우
    [-0.46,  0.93]  // 11: 앞이마 우
  ];
  const isFront = (c) => (c === 0 || c === 1 || c === 11);
  const isTemple = (c) => (c === 2 || c === 10);
  const sx = isAdv ? 1.11 : 0.98;
  const sz = isAdv ? 1.08 : 0.99;

  // 부드러운 구형 곡면 로우폴리 돔 (계단식 단차 없이 두상을 포근히 감싸는 볼륨)
  const outerSpecs = [
    { y:  0.264, yF:  0.258, yT:  0.260, rx: 0.165 * sx, rz: 0.158 * sz, zOff: -0.015 },
    { y:  0.212, yF:  0.196, yT:  0.204, rx: 0.244 * sx, rz: 0.228 * sz, zOff: -0.018 },
    { y:  0.132, yF:  0.136, yT:  0.134, rx: 0.284 * sx, rz: 0.258 * sz, zOff: -0.020 },
    { y:  0.038, yF:  0.114, yT:  0.090, rx: 0.290 * sx, rz: 0.262 * sz, zOff: -0.025 },
    { y: -0.065, yF:  0.108, yT:  0.038, rx: 0.276 * sx, rz: 0.250 * sz, zOff: -0.032 },
    { y: -0.156, yF:  0.100, yT: -0.014, rx: 0.236 * sx, rz: 0.220 * sz, zOff: -0.038 }
  ];
  const innerSpecs = outerSpecs.map((sp, ri) => ({
    y: sp.y - (ri === 0 ? 0.038 : 0.010),
    yF: sp.yF - (ri === 0 ? 0.038 : 0.010),
    yT: sp.yT - (ri === 0 ? 0.038 : 0.010),
    rx: sp.rx * 0.78,
    rz: sp.rz * 0.78,
    zOff: sp.zOff + 0.010
  }));

  const cols = colP.length;
  const rows = outerSpecs.length;
  const cTop = new THREE.Color(p.hairTop);
  const cMid = new THREE.Color(p.hair);
  const cDark = new THREE.Color(p.hairDark);
  const tmpCol = new THREE.Color();

  const buildShell = (specs, isInner) => specs.map((sp, r) => colP.map((cp, c) => {
    const yVal = isFront(c) ? sp.yF : (isTemple(c) ? sp.yT : sp.y);
    let px = cp[0] * sp.rx;
    let py = yVal;
    let pz = cp[1] * sp.rz + sp.zOff;
    if (!isInner && r === rows - 1 && isFront(c)) {
      py += (c === 0 ? (isAdv ? -0.010 : -0.014) : 0.008);
      pz += 0.006;
    }
    const tY = Math.max(0, Math.min(1, (0.27 - py) / 0.43));
    tmpCol.copy(cTop).lerp(cMid, Math.min(1, tY * 1.4)).lerp(cDark, Math.max(0, (tY - 0.35) / 0.65));
    const ao = isInner ? 0.80 : (1.0 - Math.max(0, tY - 0.55) * 0.14);
    const jitter = _clubV2HashNoise(px * 19.3, py * 23.1, pz * 17.9) * 0.018;
    _applyWarmAOTint(tmpCol, ao, jitter, tmpCol);
    return { pt: [px, py, pz], col: [tmpCol.r, tmpCol.g, tmpCol.b] };
  }));

  const oShell = buildShell(outerSpecs, false);
  const iShell = buildShell(innerSpecs, true);
  const apexO = [0, isAdv ? 0.298 : 0.305, -0.015];
  const apexI = [0, 0.236, -0.010];
  const apexOCol = [cTop.r, cTop.g, cTop.b];
  const apexICol = [cDark.r * 0.82, cDark.g * 0.82, cDark.b * 0.82];

  const v = [];
  const vc = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushColoredTriangle(v, vc, apexO, oShell[0][c].pt, oShell[0][cn].pt, apexOCol, oShell[0][c].col, oShell[0][cn].col);
    pushColoredTriangle(v, vc, apexI, iShell[0][cn].pt, iShell[0][c].pt, apexICol, iShell[0][cn].col, iShell[0][c].col);
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      const flip = ((r + c) & 1) === 1;
      pushOrganicQuad(
        v, vc,
        oShell[r][c].pt, oShell[r + 1][c].pt, oShell[r + 1][cn].pt, oShell[r][cn].pt,
        oShell[r][c].col, oShell[r + 1][c].col, oShell[r + 1][cn].col, oShell[r][cn].col,
        flip
      );
      pushOrganicQuad(
        v, vc,
        iShell[r][c].pt, iShell[r][cn].pt, iShell[r + 1][cn].pt, iShell[r + 1][c].pt,
        iShell[r][c].col, iShell[r][cn].col, iShell[r + 1][cn].col, iShell[r + 1][c].col,
        flip
      );
    }
  }
  const last = rows - 1;
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    const flip = (c & 1) === 1;
    pushOrganicQuad(
      v, vc,
      oShell[last][c].pt, iShell[last][c].pt, iShell[last][cn].pt, oShell[last][cn].pt,
      oShell[last][c].col, iShell[last][c].col, iShell[last][cn].col, oShell[last][cn].col,
      flip
    );
  }
  const geo = markCachedGeo(buildBufferGeoFromTrianglesWithColors(v, vc));
  _clubV2HairCapGeoCache[variant] = geo;
  return geo;
}

const _clubV2LockGeoCache = {};
function getClubV2LockGeo(kind, variant) {
  const key = `${kind}_${variant}`;
  if (_clubV2LockGeoCache[key]) return _clubV2LockGeoCache[key];
  const p = CLUB_V2_PALETTES[variant];
  let geo;
  if (kind === 'bang_pf') {
    geo = buildClubV2SculptedLockGeo(0.21, 0.082, 0.042, 0.026, p.hair, p.hairDark);
  } else if (kind === 'bang_adv') {
    geo = buildClubV2SculptedLockGeo(0.175, 0.086, 0.042, 0.022, p.hair, p.hairDark);
  } else if (kind === 'crown_pf') {
    geo = buildClubV2SculptedLockGeo(0.185, 0.086, 0.048, -0.015, p.hairTop, p.hair);
  } else {
    geo = buildClubV2SculptedLockGeo(0.135, 0.056, 0.036, -0.012, p.hairTop, p.hair);
  }
  _clubV2LockGeoCache[key] = geo;
  return geo;
}

const _clubV2SmileGeoCache = {};
function getClubV2SmileGeo(isAdv) {
  const key = isAdv ? 'adv' : 'pf';
  if (_clubV2SmileGeoCache[key]) return _clubV2SmileGeoCache[key];
  // 선명하고 자연스러운 곡선 미소
  const segs = 6;
  const w = isAdv ? 0.056 : 0.052;
  const h = isAdv ? 0.017 : 0.015;
  const v = [];
  const topPts = [];
  const botPts = [];
  const backTop = [];
  const backBot = [];

  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1;
    const x = u * w;
    const zCurve = -u * u * 0.012;
    const ySmile = u * u * (isAdv ? 0.016 : 0.013);
    topPts.push([x, ySmile + h * 0.5, zCurve + 0.011]);
    botPts.push([x, ySmile - h * 0.5, zCurve + 0.011]);
    backTop.push([x * 0.90, ySmile + h * 0.45, zCurve - 0.008]);
    backBot.push([x * 0.90, ySmile - h * 0.45, zCurve - 0.008]);
  }
  for (let i = 0; i < segs; i++) {
    pushQuad(v, topPts[i], botPts[i], botPts[i + 1], topPts[i + 1]);
    pushQuad(v, backTop[i], topPts[i], topPts[i + 1], backTop[i + 1]);
    pushQuad(v, botPts[i], backBot[i], backBot[i + 1], botPts[i + 1]);
    pushQuad(v, backBot[i], backTop[i], backTop[i + 1], backBot[i + 1]);
  }
  pushQuad(v, backTop[0], backBot[0], botPts[0], topPts[0]);
  pushQuad(v, topPts[segs], botPts[segs], backBot[segs], backTop[segs]);

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _clubV2SmileGeoCache[key] = geo;
  return geo;
}

const _clubV2ShirtGeoCache = {};
function getClubV2ShirtGeo(variant) {
  if (_clubV2ShirtGeoCache[variant]) return _clubV2ShirtGeoCache[variant];
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const colP = [
    [ 0.00,  1.00],
    [ 0.52,  0.92],
    [ 0.88,  0.60],
    [ 1.00,  0.04],
    [ 0.88, -0.56],
    [ 0.52, -0.92],
    [ 0.00, -1.00],
    [-0.52, -0.92],
    [-0.88, -0.56],
    [-1.00,  0.04],
    [-0.88,  0.60],
    [-0.52,  0.92]
  ];
  // 어드벤처러: 아래로 살짝 퍼지는 박시한 A라인 노란 티셔츠(y: 0.72..1.30)
  // 패스파인더: 벨트 상단(y: 0.922) 바로 위에서 깔끔히 떨어지는 진파랑 티셔츠(y: 0.924..1.47)
  const ringSpecs = isAdv ? [
    { y: 1.30, rx: 0.165, rz: 0.130, zOff:  0.000 },
    { y: 1.24, rx: 0.252, rz: 0.175, zOff:  0.000 },
    { y: 1.12, rx: 0.258, rz: 0.190, zOff:  0.004 },
    { y: 0.98, rx: 0.264, rz: 0.198, zOff:  0.006 },
    { y: 0.85, rx: 0.274, rz: 0.206, zOff:  0.004 },
    { y: 0.72, rx: 0.284, rz: 0.212, zOff:  0.000 }
  ] : [
    { y: 1.47,  rx: 0.158, rz: 0.125, zOff: 0.000 },
    { y: 1.40,  rx: 0.252, rz: 0.172, zOff: 0.000 },
    { y: 1.26,  rx: 0.248, rz: 0.184, zOff: 0.005 },
    { y: 1.12,  rx: 0.236, rz: 0.176, zOff: 0.003 },
    { y: 1.01,  rx: 0.238, rz: 0.176, zOff: 0.000 },
    { y: 0.924, rx: 0.241, rz: 0.178, zOff: 0.000 }
  ];

  const geo = buildClubV2OrganicLoftGeo(
    colP,
    ringSpecs,
    [0, isAdv ? 1.315 : 1.485, 0],
    [0, isAdv ? 0.720 : 0.924, 0],
    p.shirt,
    {
      facetNoise: 0.022,
      sculptFn: (pt, r, c) => {
        // 앞·옆구리 미세 옷주름 요철 (패스파인더 밑단은 벨트 경계를 덮지 않도록 유지)
        const maxFoldRow = isAdv ? 4 : 3;
        if (r >= 2 && r <= maxFoldRow) {
          const fold = Math.sin(c * 1.9 + r * 1.4) * 0.005;
          pt[0] += (pt[0] >= 0 ? 1 : -1) * fold * 0.5;
          pt[2] += fold;
        }
      },
      colorFn: (pt, r, c, rows, cols, bCol, outCol, jitter) => {
        // 목 칼라 밑 & 소매 겨드랑이 측 & 밑단 안쪽 부드러운 AO
        let ao = 1.0;
        if (r === 0) ao -= 0.05;
        if ((c === 3 || c === 9) && (r === 1 || r === 2)) ao -= 0.07;
        if (r === rows - 1) ao -= 0.05;
        _applyWarmAOTint(bCol, ao, jitter, outCol);
      }
    }
  );
  _clubV2ShirtGeoCache[variant] = geo;
  return geo;
}

const CLUB_V2_WAIST_COL_PROFILE = [
  [ 0.00,  1.00],
  [ 0.54,  0.91],
  [ 0.90,  0.56],
  [ 1.00,  0.00],
  [ 0.88, -0.58],
  [ 0.52, -0.92],
  [ 0.00, -1.00],
  [-0.52, -0.92],
  [-0.88, -0.58],
  [-1.00,  0.00],
  [-0.90,  0.56],
  [-0.54,  0.91]
];

const _clubV2ShortsHipGeoCache = {};
function getClubV2ShortsHipGeo(variant) {
  if (_clubV2ShortsHipGeoCache[variant]) return _clubV2ShortsHipGeoCache[variant];
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const colP = CLUB_V2_WAIST_COL_PROFILE;
  const ringSpecs = isAdv ? [
    { y: 0.80, rx: 0.258, rz: 0.194, zOff: 0 },
    { y: 0.70, rx: 0.264, rz: 0.200, zOff: 0 },
    { y: 0.58, rx: 0.256, rz: 0.192, zOff: 0 }
  ] : [
    { y: 0.945, rx: 0.238, rz: 0.176, zOff: 0 },
    { y: 0.82,  rx: 0.246, rz: 0.184, zOff: 0 },
    { y: 0.68,  rx: 0.236, rz: 0.176, zOff: 0 }
  ];
  const geo = buildClubV2OrganicLoftGeo(
    colP,
    ringSpecs,
    [0, isAdv ? 0.81 : 0.955, 0],
    [0, isAdv ? 0.57 : 0.67, 0],
    p.shorts,
    {
      facetNoise: 0.020,
      colorFn: (pt, r, c, rows, cols, bCol, outCol, jitter) => {
        let ao = 1.0;
        if (r === 0) ao -= 0.08; // 상의 밑단 / 벨트 바로 아래 AO
        if (r === rows - 1 && (c === 0 || c === 6)) ao -= 0.08;
        _applyWarmAOTint(bCol, ao, jitter, outCol);
      }
    }
  );
  _clubV2ShortsHipGeoCache[variant] = geo;
  return geo;
}

let _clubV2BeltGeo = null;
function getClubV2BeltGeo() {
  if (_clubV2BeltGeo) return _clubV2BeltGeo;
  const p = CLUB_V2_PALETTES.pathfinder_v2;
  const ringSpecs = [
    { y: 0.922, rx: 0.246, rz: 0.184, zOff: 0 },
    { y: 0.916, rx: 0.258, rz: 0.195, zOff: 0 },
    { y: 0.876, rx: 0.259, rz: 0.196, zOff: 0 },
    { y: 0.870, rx: 0.247, rz: 0.185, zOff: 0 }
  ];
  _clubV2BeltGeo = buildClubV2OrganicLoftGeo(
    CLUB_V2_WAIST_COL_PROFILE,
    ringSpecs,
    [0, 0.922, 0],
    [0, 0.870, 0],
    p.belt,
    {
      facetNoise: 0.014,
      colorFn: (pt, r, c, rows, cols, bCol, outCol, jitter) => {
        let ao = 1.0;
        if (r <= 1) ao = 1.03;
        if (r === rows - 1) ao = 0.88;
        _applyWarmAOTint(bCol, ao, jitter, outCol);
      }
    }
  );
  return _clubV2BeltGeo;
}

let _clubV2PentPocketGeo = null;
function getClubV2PentPocketGeo() {
  if (_clubV2PentPocketGeo) return _clubV2PentPocketGeo;
  const s = 0.5;
  const f = [
    [-0.10 * s,  0.11 * s,  0.026 * s],
    [ 0.10 * s,  0.11 * s,  0.026 * s],
    [ 0.09 * s, -0.06 * s,  0.026 * s],
    [ 0.00 * s, -0.12 * s,  0.026 * s],
    [-0.09 * s, -0.06 * s,  0.026 * s]
  ];
  const b = f.map(pt => [pt[0], pt[1], -0.014 * s]);
  const v = [];
  pushTriangle(v, f[0], f[2], f[1]);
  pushTriangle(v, f[0], f[4], f[2]);
  pushTriangle(v, f[4], f[3], f[2]);
  pushTriangle(v, b[0], b[1], b[2]);
  pushTriangle(v, b[0], b[2], b[4]);
  pushTriangle(v, b[4], b[2], b[3]);
  for (let i = 0; i < 5; i++) {
    const ni = (i + 1) % 5;
    pushQuad(v, f[i], f[ni], b[ni], b[i]);
  }
  _clubV2PentPocketGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _clubV2PentPocketGeo;
}

const _clubV2SleeveGeoCache = {};
function getClubV2SleeveGeo(variant) {
  if (_clubV2SleeveGeoCache[variant]) return _clubV2SleeveGeoCache[variant];
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const colP = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    colP.push([Math.sin(a), Math.cos(a)]);
  }
  const rTop = isAdv ? 0.104 : 0.098;
  const rMid = isAdv ? 0.122 : 0.120;
  const rHem = isAdv ? 0.128 : 0.126;
  const yBot = isAdv ? -0.180 : -0.205;
  const ringSpecs = [
    { y: 0.060,       rx: rTop, rz: rTop * 0.96 },
    { y: 0.000,       rx: rMid, rz: rMid * 0.96 },
    { y: yBot * 0.52, rx: rMid, rz: rMid * 0.98 },
    { y: yBot,        rx: rHem, rz: rHem * 0.98 }
  ];
  const geo = buildClubV2OrganicLoftGeo(
    colP,
    ringSpecs,
    [0, 0.095, 0],
    [0, yBot, 0],
    p.shirt,
    {
      facetNoise: 0.020,
      colorFn: (pt, r, c, rows, cols, bCol, outCol, jitter) => {
        const ao = (r === rows - 1) ? 0.94 : 1.0;
        _applyWarmAOTint(bCol, ao, jitter, outCol);
      }
    }
  );
  _clubV2SleeveGeoCache[variant] = geo;
  return geo;
}

const _clubV2ShoulderPatchGeoCache = {};
function getClubV2ShoulderPatchGeo(variant) {
  if (_clubV2ShoulderPatchGeoCache[variant]) return _clubV2ShoulderPatchGeoCache[variant];
  const isAdv = (variant === 'adventurer_v2');
  const patchH = isAdv ? 0.146 : 0.152;
  const thetaLength = isAdv ? 1.24 : 1.18;
  const thetaStart = Math.PI * 1.5 - thetaLength * 0.5;
  const rTop = isAdv ? 0.127 : 0.125;
  const rBot = isAdv ? 0.134 : 0.132;
  const geo = new THREE.CylinderGeometry(rTop, rBot, patchH, 12, 1, true, thetaStart, thetaLength);
  markCachedGeo(geo);
  _clubV2ShoulderPatchGeoCache[variant] = geo;
  return geo;
}

const _clubV2SculptedHandGeoCache = {};
function getClubV2SculptedHandGeo(isLeft, isAdv, skinHex) {
  const key = `${isLeft ? 'L' : 'R'}_${isAdv ? 'A' : 'P'}_${skinHex}`;
  if (_clubV2SculptedHandGeoCache[key]) return _clubV2SculptedHandGeoCache[key];

  const side = isLeft ? -1 : 1;
  const sc = isAdv ? 1.04 : 0.96;
  const baseCol = new THREE.Color(skinHex);
  const tmpCol = new THREE.Color();
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpScale = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  const positions = [];
  const colors = [];

  const appendPart = (rawGeo, tx, ty, tz, sx, sy, sz, rx, ry, rz, aoBias = 1.0) => {
    const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
    tmpPos.set(tx * sc, ty * sc, tz * sc);
    tmpEuler.set(rx, ry, rz);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(sx * sc, sy * sc, sz * sc);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    const attr = g.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      tmpV.set(attr.getX(i), attr.getY(i), attr.getZ(i)).applyMatrix4(tmpMat);
      positions.push(tmpV.x, tmpV.y, tmpV.z);
      const jitter = _clubV2HashNoise(tmpV.x * 40, tmpV.y * 40, tmpV.z * 40) * 0.015;
      _applyWarmAOTint(baseCol, aoBias, jitter, tmpCol);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
    if (g !== rawGeo) g.dispose();
    rawGeo.dispose();
  };

  // 1) 부드러운 6각 손바닥
  appendPart(new THREE.CylinderGeometry(0.044, 0.048, 0.068, 6), 0, -0.032, 0.006, 0.78, 1.0, 1.05, 0, 0, 0, 1.00);

  // 2) 자연스럽게 갈라진 4개 손가락 (살짝 안쪽으로 굽힌 5지 실루엣)
  const fingerZ = [0.033, 0.012, -0.009, -0.029];
  const fingerLen = [0.046, 0.052, 0.048, 0.040];
  const fingerR = [0.0115, 0.0122, 0.0118, 0.0105];
  for (let fi = 0; fi < 4; fi++) {
    const fz = fingerZ[fi];
    const fl = fingerLen[fi];
    const fr = fingerR[fi];
    appendPart(
      new THREE.CylinderGeometry(fr, fr * 0.78, fl, 5),
      -side * 0.004, -0.066 - fl * 0.42, fz,
      1.0, 1.0, 1.0,
      0, 0, -side * 0.14,
      0.95
    );
  }

  // 3) 엄지손가락 (앞쪽 +Z 방향으로 자연스럽게 벌어짐)
  appendPart(
    new THREE.CylinderGeometry(0.015, 0.012, 0.052, 5),
    -side * 0.028, -0.038, 0.044,
    1.0, 1.0, 1.0,
    0.42, 0, side * 0.18,
    0.98
  );

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.computeVertexNormals();
  markCachedGeo(merged);
  _clubV2SculptedHandGeoCache[key] = merged;
  return merged;
}

function createClubV2HairGroup(variant) {
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const hairGrp = new THREE.Group();
  hairGrp.name = 'hair';

  const hOpt = { roughness: 0.89, metalness: 0.02 };
  const hDarkOpt = { roughness: 0.90, metalness: 0.02, castShadow: false };

  // 통합 볼륨 헤어 캡 (교차 삼각화 + 정수리->목선 그라데이션)
  hairGrp.add(createClubV2Mesh(getClubV2HairCapGeo(variant), p.hair, 0, 0, 0, hOpt));

  const sideGeo = getHeroSideburnGeo();
  const addLock = (geo, col, opt, x, y, z, sx, sy, sz, rx, ry, rz) => {
    const m = createClubV2Mesh(geo, col, x, y, z, opt);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    hairGrp.add(m);
  };

  if (isAdv) {
    // 어드벤처러 V2: 둥근 바가지 볼륨 + 눈썹 위로 깔끔히 갈라진 넓은 앞머리 6가닥 + 귀여운 정수리 잔머리 2가닥
    const bangGeo = getClubV2LockGeo('bang_adv', variant);
    const cowlickGeo = getClubV2LockGeo('cowlick_adv', variant);
    const advBangs = [
      [-0.205, 0.180, 0.175, 0.84, 0.72, 0.78, -0.34,  0.48, -0.22],
      [-0.132, 0.214, 0.214, 0.92, 0.72, 0.84, -0.46,  0.22, -0.14],
      [-0.048, 0.228, 0.230, 0.98, 0.74, 0.88, -0.52,  0.06, -0.06],
      [ 0.038, 0.228, 0.230, 0.98, 0.72, 0.88, -0.52, -0.08,  0.08],
      [ 0.124, 0.214, 0.214, 0.92, 0.70, 0.84, -0.46, -0.24,  0.14],
      [ 0.200, 0.182, 0.175, 0.82, 0.72, 0.78, -0.34, -0.48,  0.22]
    ];
    advBangs.forEach(([x, y, z, sx, sy, sz, rx, ry, rz]) => {
      addLock(bangGeo, p.hair, hOpt, x, y, z, sx, sy, sz, rx, ry, rz);
    });
    // 정수리 귀여운 잔머리 2가닥 (이미지 2 상단 실루엣 일치)
    addLock(cowlickGeo, p.hairTop, hOpt,  0.025, 0.268, -0.015, 0.72, 0.76, 0.72, Math.PI + 0.18, -0.14, -0.38);
    addLock(cowlickGeo, p.hair,    hDarkOpt, -0.040, 0.262,  0.020, 0.60, 0.62, 0.60, Math.PI + 0.26,  0.22,  0.34);

    // 짧은 구레나룻
    addLock(sideGeo, p.hair, hDarkOpt, -0.272, 0.040, 0.052, 0.84, 0.78, 0.88, 0.02, 0, 0.04);
    addLock(sideGeo, p.hair, hDarkOpt,  0.272, 0.040, 0.052, 0.84, 0.78, 0.88, 0.02, 0, -0.04);
  } else {
    // 패스파인더 V2: 비대칭 뾰족 앞머리 + 사선으로 경쾌하게 뻗친 뾰족 락 3가닥 (이미지 1 실루엣)
    const bangGeo = getClubV2LockGeo('bang_pf', variant);
    const crownGeo = getClubV2LockGeo('crown_pf', variant);
    const pfBangs = [
      [-0.190, 0.186, 0.165, 0.80, 0.76, 0.78, -0.28,  0.46, -0.22],
      [-0.118, 0.216, 0.198, 0.88, 0.74, 0.82, -0.44,  0.20, -0.24],
      [-0.038, 0.232, 0.214, 0.94, 0.80, 0.86, -0.48,  0.06,  0.30],
      [ 0.042, 0.230, 0.214, 0.96, 0.82, 0.86, -0.46, -0.08,  0.34],
      [ 0.124, 0.214, 0.196, 0.90, 0.76, 0.82, -0.40, -0.26,  0.26],
      [ 0.188, 0.184, 0.162, 0.80, 0.74, 0.78, -0.28, -0.46,  0.20]
    ];
    pfBangs.forEach(([x, y, z, sx, sy, sz, rx, ry, rz]) => {
      addLock(bangGeo, p.hair, hOpt, x, y, z, sx, sy, sz, rx, ry, rz);
    });

    const crownLocks = [
      [-0.165, 0.230,  0.040, 0.72, 0.68, 0.72, Math.PI + 0.14,  0.28, -0.82],
      [ 0.035, 0.266,  0.012, 0.76, 0.68, 0.74, Math.PI + 0.10, -0.12,  0.54],
      [ 0.168, 0.218, -0.015, 0.70, 0.66, 0.70, Math.PI - 0.04, -0.32,  0.88]
    ];
    crownLocks.forEach(([x, y, z, sx, sy, sz, rx, ry, rz]) => {
      addLock(crownGeo, p.hairTop, hOpt, x, y, z, sx, sy, sz, rx, ry, rz);
    });

    addLock(sideGeo, p.hair, hDarkOpt, -0.242, 0.036, 0.048, 0.84, 0.80, 0.88, 0.02, 0, 0.03);
    addLock(sideGeo, p.hair, hDarkOpt,  0.242, 0.036, 0.048, 0.84, 0.80, 0.88, 0.02, 0, -0.03);
  }
  return hairGrp;
}

function createClubV2HeadGroup(variant) {
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const head = new THREE.Group();
  head.name = 'headPivot';
  head.position.set(0, isAdv ? 1.63 : 1.79, 0);

  const skinOpt = { roughness: 0.88, metalness: 0.01, emissiveIntensity: 0.06 };
  const faceMesh = createClubV2Mesh(getClubV2HeadGeo(variant), p.skin, 0, 0, 0, skinOpt);
  faceMesh.name = 'headBase';

  const ff = new THREE.Group();
  ff.name = 'facialFeatures';
  const eyeOpt = { roughness: isAdv ? 0.24 : 0.32, metalness: 0.04, emissiveIntensity: 0.01, castShadow: false, receiveShadow: false };
  const browOpt = { roughness: 0.88, metalness: 0.02, castShadow: false, receiveShadow: false };
  const mouthOpt = { roughness: 0.78, metalness: 0.02, emissiveIntensity: 0.05, castShadow: false, receiveShadow: false };

  if (isAdv) {
    // 어드벤처러 V2: 맑고 동그란 큰 눈 + 선명한 흰 하이라이트 + 아치형 갈색 눈썹
    const eyeGeo = new THREE.IcosahedronGeometry(0.041, 1);
    eyeGeo.scale(0.96, 1.12, 0.48);
    const shineGeo = new THREE.IcosahedronGeometry(0.012, 0);
    const shineMatOpt = { roughness: 0.20, metalness: 0.02, emissiveIntensity: 0.38, castShadow: false, receiveShadow: false };

    [-1, 1].forEach((side) => {
      const ex = side * 0.082;
      const eyeM = createClubV2Mesh(eyeGeo, p.eye, ex, 0.012, 0.252, eyeOpt);
      eyeM.rotation.y = side * 0.14;
      ff.add(eyeM);
      const shineM = createClubV2Mesh(shineGeo, p.eyeShine, ex - side * 0.010 + 0.007, 0.028, 0.268, shineMatOpt);
      ff.add(shineM);

      const browGeo = new THREE.CylinderGeometry(0.012, 0.013, 0.064, 6);
      browGeo.rotateZ(Math.PI * 0.5);
      const browM = createClubV2Mesh(browGeo, p.brow, ex, 0.082, 0.248, browOpt);
      browM.rotation.z = side * -0.10;
      browM.rotation.y = side * 0.14;
      ff.add(browM);
    });
  } else {
    // 패스파인더 V2: 깔끔한 세로 각진 눈 + 도톰한 경사 갈색 눈썹
    const eyeL = createClubV2Mesh(getHeroEyeGeo(), p.eye, -0.078, 0.016, 0.234, eyeOpt);
    eyeL.scale.set(0.82, 0.82, 0.85);
    eyeL.rotation.y = -0.14;
    const eyeR = createClubV2Mesh(getHeroEyeGeo(), p.eye,  0.078, 0.016, 0.234, eyeOpt);
    eyeR.scale.set(0.82, 0.82, 0.85);
    eyeR.rotation.y =  0.14;

    const browL = createClubV2Mesh(getHeroBrowGeo(true), p.brow, -0.080, 0.082, 0.232, browOpt);
    browL.scale.set(0.86, 0.84, 0.88);
    browL.rotation.y = -0.15;
    const browR = createClubV2Mesh(getHeroBrowGeo(false), p.brow,  0.080, 0.082, 0.232, browOpt);
    browR.scale.set(0.86, 0.84, 0.88);
    browR.rotation.y =  0.15;
    ff.add(eyeL, eyeR, browL, browR);
  }

  // 선명한 곡선 미소 (코는 headGeo 정점 조각으로 일체화!)
  const smile = createClubV2Mesh(
    getClubV2SmileGeo(isAdv),
    p.mouth,
    0, isAdv ? -0.095 : -0.090, isAdv ? 0.252 : 0.236,
    mouthOpt
  );
  ff.add(smile);

  const earX = isAdv ? 0.276 : 0.246;
  const earOpt = { roughness: 0.90, metalness: 0.01, castShadow: false };
  const earL = createClubV2Mesh(getSculptedEarGeo(true),  p.skin, -earX, -0.020, -0.012, earOpt);
  const earR = createClubV2Mesh(getSculptedEarGeo(false), p.skin,  earX, -0.020, -0.012, earOpt);
  const earS = isAdv ? 0.95 : 0.88;
  earL.scale.set(earS, earS, earS);
  earR.scale.set(earS, earS, earS);
  earL.name = 'ear';
  earR.name = 'ear';

  head.add(faceMesh, ff, earL, earR, createClubV2HairGroup(variant));
  return head;
}

function createClubV2ShortsHipGroup(variant) {
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const g = new THREE.Group();
  g.name = 'clubV2ShortsHip';

  const clothOpt = { roughness: 0.89, metalness: 0.02 };
  const hipMesh = createClubV2Mesh(getClubV2ShortsHipGeo(variant), p.shorts, 0, 0, 0, clothOpt);
  g.add(hipMesh);

  // 앞면 지퍼 플라이 미세 봉제선
  const flyY = isAdv ? 0.675 : 0.785;
  const flyZ = isAdv ? 0.194 : 0.180;
  const flyMesh = createClubV2Mesh(
    new THREE.BoxGeometry(0.016, isAdv ? 0.105 : 0.095, 0.016),
    p.shortsPocket,
    0, flyY, flyZ,
    { ...clothOpt, castShadow: false }
  );
  g.add(flyMesh);

  // 뒷면 오각 뒷주머니 2개
  const pocketZ = isAdv ? -0.192 : -0.174;
  const pocketY = isAdv ? 0.680 : 0.788;
  [-1, 1].forEach((side) => {
    const pk = createClubV2Mesh(
      getClubV2PentPocketGeo(),
      p.shortsPocket,
      side * (isAdv ? 0.104 : 0.095),
      pocketY,
      pocketZ,
      { ...clothOpt, castShadow: false }
    );
    pk.rotation.y = side * -0.18;
    pk.rotation.x = 0.05;
    g.add(pk);
    if (!isAdv) {
      // 패스파인더 카고 반바지 뒷주머니 각진 덮개 플랩
      const flap = createClubV2Mesh(
        new THREE.BoxGeometry(0.106, 0.028, 0.024),
        p.shortsFlap,
        side * 0.095,
        pocketY + 0.042,
        pocketZ - 0.006,
        { ...clothOpt, castShadow: false }
      );
      flap.rotation.y = side * -0.18;
      g.add(flap);
    }
  });

  // 패스파인더 전용 입체 360° 가죽 벨트 + 카키 벨트 고리 5개 + 각진 사각 은색 버클 프레임
  if (!isAdv) {
    const beltOpt = { roughness: 0.74, metalness: 0.05, castShadow: false };
    const beltMesh = createClubV2Mesh(getClubV2BeltGeo(), p.belt, 0, 0, 0, beltOpt);
    g.add(beltMesh);

    const loopGeo = buildClubV2VertexColoredGeo(
      new THREE.BoxGeometry(0.024, 0.060, 0.018),
      p.shortsFlap
    );
    [1, 11, 3, 9, 6].forEach((colIdx) => {
      const cp = CLUB_V2_WAIST_COL_PROFILE[colIdx];
      const lx = cp[0] * 0.259 * 1.018;
      const lz = cp[1] * 0.196 * 1.018;
      const lp = createClubV2Mesh(loopGeo, p.shortsFlap, lx, 0.896, lz, { ...clothOpt, castShadow: false });
      lp.rotation.y = Math.atan2(cp[0] / 0.259, cp[1] / 0.196);
      g.add(lp);
    });

    // 각진 4각 버클 프레임 + 안쪽 어두운 가죽 배경판으로 버클 개구부 대비 강조
    const buckleBack = createClubV2Mesh(new THREE.BoxGeometry(0.052, 0.036, 0.008), '#3d2312', 0, 0.896, 0.197, beltOpt);
    const buckleOpt = { roughness: 0.30, metalness: 0.42, castShadow: false };
    const bTop = createClubV2Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.016), p.buckle, 0, 0.916, 0.201, buckleOpt);
    const bBot = createClubV2Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.016), p.buckle, 0, 0.876, 0.201, buckleOpt);
    const bL   = createClubV2Mesh(new THREE.BoxGeometry(0.012, 0.052, 0.016), p.buckle, -0.030, 0.896, 0.201, buckleOpt);
    const bR   = createClubV2Mesh(new THREE.BoxGeometry(0.012, 0.052, 0.016), p.buckle,  0.030, 0.896, 0.201, buckleOpt);
    const bPin = createClubV2Mesh(new THREE.BoxGeometry(0.010, 0.044, 0.018), p.buckle, -0.006, 0.896, 0.203, buckleOpt);
    g.add(buckleBack, bTop, bBot, bL, bR, bPin);
  }
  return g;
}

function createClubV2Arm(isLeft, variant) {
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const side = isLeft ? -1 : 1;

  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * (isAdv ? 0.246 : 0.244), isAdv ? 1.24 : 1.39, 0.0);

  const sleevePivot = new THREE.Group();
  sleevePivot.rotation.z = side * (isAdv ? 0.24 : 0.21);

  const shirtOpt = { roughness: 0.88, metalness: 0.02 };
  const sleeveMesh = createClubV2Mesh(getClubV2SleeveGeo(variant), p.shirt, 0, 0, 0, shirtOpt);
  const sleeveY = isAdv ? -0.180 : -0.205;
  const sleeveHem = createClubV2Mesh(
    new THREE.TorusGeometry(isAdv ? 0.126 : 0.125, 0.010, 5, 10),
    p.shirtTrim,
    0, sleeveY, 0,
    { ...shirtOpt, castShadow: false }
  );
  sleeveHem.rotation.x = Math.PI * 0.5;
  sleevePivot.add(sleeveMesh, sleeveHem);

  // 해부학적 오른팔(isLeft === true, -X): 기존 패스파인더 / 어드벤처러 클럽 어깨 심볼 패치 동일 유지
  if (isLeft) {
    const logoMat = getClubShoulderLogoMaterial(p.clubKey);
    const logoGeo = getClubV2ShoulderPatchGeo(variant);
    if (logoMat && logoGeo) {
      const logoPatch = new THREE.Mesh(logoGeo, logoMat);
      logoPatch.name = 'clubShoulderLogo';
      logoPatch.position.set(0, isAdv ? -0.092 : -0.104, 0);
      logoPatch.castShadow = false;
      logoPatch.receiveShadow = false;
      sleevePivot.add(logoPatch);
    }
  }

  // 팔꿈치 · 맨팔 · 손목시계 · 5지 조각 손
  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, sleeveY, 0);
  lowerArmGrp.rotation.z = -side * (isAdv ? 0.11 : 0.09);

  const rTopArm = isAdv ? 0.076 : 0.071;
  const rBotArm = isAdv ? 0.065 : 0.059;
  const bareLen = isAdv ? 0.215 : 0.265;
  const bareGeo = buildClubV2VertexColoredGeo(
    new THREE.CylinderGeometry(rTopArm, rBotArm, bareLen, 8, 3),
    p.skin,
    (x, y, z, bCol, outCol, jitter) => {
      // 반팔 소매 밑부분 자연스러운 그림자 AO
      const topNorm = Math.max(0, Math.min(1, (y + bareLen * 0.5) / bareLen));
      const ao = (topNorm > 0.72) ? (1.0 - (topNorm - 0.72) * 0.42) : 1.0;
      _applyWarmAOTint(bCol, ao, jitter, outCol);
    }
  );
  const bareArm = createClubV2Mesh(bareGeo, p.skin, 0, -bareLen * 0.5, 0, { roughness: 0.86, metalness: 0.01 });
  lowerArmGrp.add(bareArm);

  // 해부학적 왼손목(isLeft === false, +X): 각진 손목시계
  if (!isLeft) {
    const watchY = isAdv ? -0.174 : -0.220;
    if (isAdv) {
      // 어드벤처러 V2: 4색 무지개 스트랩 + 각진 실버 사각 베젤 손목시계
      const bezelOpt = { roughness: 0.36, metalness: 0.28, castShadow: false };
      for (let wi = 0; wi < 4; wi++) {
        const segGeo = new THREE.CylinderGeometry(rBotArm + 0.008, rBotArm + 0.008, 0.032, 8, 1, false, wi * Math.PI * 0.5, Math.PI * 0.5);
        const seg = createClubV2Mesh(segGeo, p.watchCols[wi], 0, watchY, 0, { roughness: 0.74, metalness: 0.04, castShadow: false });
        lowerArmGrp.add(seg);
      }
      const bezel = createClubV2Mesh(new THREE.BoxGeometry(0.022, 0.050, 0.052), p.watchBezel, rBotArm + 0.007, watchY, 0, bezelOpt);
      const face = createClubV2Mesh(new THREE.BoxGeometry(0.024, 0.034, 0.036), p.watchFace, rBotArm + 0.009, watchY, 0, { roughness: 0.44, metalness: 0.04, castShadow: false });
      lowerArmGrp.add(bezel, face);
    } else {
      // 패스파인더 V2: 다크그레이 스포츠 사각 손목시계
      const bandOpt = { roughness: 0.78, metalness: 0.06, castShadow: false };
      const band = createClubV2Mesh(new THREE.CylinderGeometry(rBotArm + 0.007, rBotArm + 0.007, 0.034, 8), p.watchBand, 0, watchY, 0, bandOpt);
      const wCase = createClubV2Mesh(new THREE.BoxGeometry(0.024, 0.052, 0.050), p.watchCase, rBotArm + 0.007, watchY, 0, { roughness: 0.56, metalness: 0.16, castShadow: false });
      const wScreen = createClubV2Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.034), p.watchFace, rBotArm + 0.009, watchY, 0, { roughness: 0.36, metalness: 0.10, castShadow: false });
      lowerArmGrp.add(band, wCase, wScreen);
    }
  }

  const wristY = -bareLen;
  const handMesh = createClubV2Mesh(
    getClubV2SculptedHandGeo(isLeft, isAdv, p.skin),
    p.skin,
    0, wristY, 0,
    { roughness: 0.86, metalness: 0.01 }
  );

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, wristY - 0.048, 0.014);

  const wristPivot = wrapWristPivot(wristY, [handMesh, gripPoint]);
  lowerArmGrp.add(wristPivot);
  sleevePivot.add(lowerArmGrp);
  armGrp.add(sleevePivot);
  return armGrp;
}

function createClubV2Leg(isLeft, variant) {
  const p = CLUB_V2_PALETTES[variant];
  const isAdv = (variant === 'adventurer_v2');
  const side = isLeft ? -1 : 1;

  const legGrp = new THREE.Group();
  legGrp.name = isLeft ? 'lLeg' : 'rLeg';
  legGrp.position.set(side * (isAdv ? 0.138 : 0.130), isAdv ? 0.58 : 0.70, 0);

  const clothOpt = { roughness: 0.89, metalness: 0.02 };
  const skinOpt = { roughness: 0.86, metalness: 0.01 };
  const shoeOpt = { roughness: 0.84, metalness: 0.03 };
  const whiteOpt = { roughness: 0.86, metalness: 0.02, castShadow: false };

  // 반바지 허벅지 통 (패스파인더: 무릎 위까지 내려오는 카고 / 어드벤처러: 짧은 롤업 데님)
  const shortRTop = isAdv ? 0.122 : 0.114;
  const shortRBot = isAdv ? 0.128 : 0.120;
  const shortH = isAdv ? 0.20 : 0.26;
  const shortCenterY = isAdv ? -0.08 : -0.11;
  const shortGeo = buildClubV2VertexColoredGeo(
    new THREE.CylinderGeometry(shortRTop, shortRBot, shortH, 10, 2),
    p.shorts,
    (x, y, z, bCol, outCol, jitter) => {
      const ao = (y > shortH * 0.25) ? 0.94 : 1.0;
      _applyWarmAOTint(bCol, ao, jitter, outCol);
    }
  );
  const shortLeg = createClubV2Mesh(shortGeo, p.shorts, 0, shortCenterY, 0, clothOpt);
  legGrp.add(shortLeg);

  if (isAdv) {
    // 어드벤처러 V2: 데님 반바지 밑단 밝은 청색 롤업 커프스
    const cuffGeo = buildClubV2VertexColoredGeo(
      new THREE.CylinderGeometry(0.132, 0.133, 0.046, 10),
      p.shortsCuff
    );
    const cuff = createClubV2Mesh(cuffGeo, p.shortsCuff, 0, -0.184, 0, { ...clothOpt, castShadow: false });
    legGrp.add(cuff);
  } else {
    // 패스파인더 V2: 각진 입체 카고 옆주머니 + 덮개 플랩 (기존 찌그러진 실린더 대체)
    const sidePocketGeo = buildClubV2VertexColoredGeo(
      new THREE.BoxGeometry(0.044, 0.118, 0.126),
      p.shortsPocket,
      (x, y, z, bCol, outCol, jitter) => _applyWarmAOTint(bCol, y > 0.03 ? 0.90 : 1.0, jitter, outCol)
    );
    const sidePocket = createClubV2Mesh(
      sidePocketGeo,
      p.shortsPocket,
      side * 0.114, -0.128, 0.004,
      { ...clothOpt, castShadow: false }
    );
    sidePocket.rotation.z = side * -0.05;
    const flapGeo = buildClubV2VertexColoredGeo(
      new THREE.BoxGeometry(0.050, 0.032, 0.132),
      p.shortsFlap
    );
    const pocketFlap = createClubV2Mesh(
      flapGeo,
      p.shortsFlap,
      side * 0.118, -0.068, 0.004,
      { ...clothOpt, castShadow: false }
    );
    pocketFlap.rotation.z = side * -0.05;
    legGrp.add(sidePocket, pocketFlap);
  }

  const rThigh = isAdv ? 0.078 : 0.072;
  const rShinTop = isAdv ? 0.070 : 0.064;
  const rAnkle = isAdv ? 0.062 : 0.056;
  const thighH = isAdv ? 0.14 : 0.14;
  const thighY = isAdv ? -0.22 : -0.25;
  const thighGeo = buildClubV2VertexColoredGeo(
    new THREE.CylinderGeometry(rThigh, rShinTop, thighH, 8, 2),
    p.skin,
    (x, y, z, bCol, outCol, jitter) => {
      // 반바지 밑단 아래 부드러운 다리 AO
      const topNorm = (y + thighH * 0.5) / thighH;
      const ao = (topNorm > 0.55) ? (1.0 - (topNorm - 0.55) * 0.28) : 1.0;
      _applyWarmAOTint(bCol, ao, jitter, outCol);
    }
  );
  const thighSkin = createClubV2Mesh(thighGeo, p.skin, 0, thighY, 0, skinOpt);

  const kneeY = isAdv ? -0.28 : -0.31;
  const kneePivot = new THREE.Group();
  kneePivot.name = 'kneePivot';
  kneePivot.position.set(0, kneeY, 0);

  const shinH = isAdv ? 0.18 : 0.24;
  const shinGeo = buildClubV2VertexColoredGeo(
    new THREE.CylinderGeometry(rShinTop, rAnkle, shinH, 8, 2),
    p.skin
  );
  const shin = createClubV2Mesh(shinGeo, p.skin, 0, -shinH * 0.5, 0, skinOpt);

  const sockH = isAdv ? 0.105 : 0.130;
  const sockY = isAdv ? -0.170 : -0.240;
  const sockGeo = buildClubV2VertexColoredGeo(
    new THREE.CylinderGeometry(rAnkle + 0.013, rAnkle + 0.008, sockH, 8),
    p.sock
  );
  const sock = createClubV2Mesh(sockGeo, p.sock, 0, sockY, 0, whiteOpt);
  const sockCuff = createClubV2Mesh(
    new THREE.TorusGeometry(rAnkle + 0.011, 0.008, 4, 8),
    p.sock,
    0, sockY + sockH * 0.45, 0,
    whiteOpt
  );
  sockCuff.rotation.x = Math.PI * 0.5;

  // 운동화 접지 y = 0.000 정확 정렬:
  // 패스파인더: 0.70 - 0.31 + (-0.390) = 0.000 / 어드벤처러: 0.58 - 0.28 + (-0.300) = 0.000
  const shoeBaseY = isAdv ? -0.300 : -0.390;
  const collar = createClubV2Mesh(new THREE.TorusGeometry(0.064, 0.014, 5, 10), p.shoe, 0, shoeBaseY + 0.132, 0.002, { ...shoeOpt, castShadow: false });
  collar.rotation.x = Math.PI * 0.5;
  collar.scale.set(isAdv ? 1.06 : 1.00, 1.10, 0.88);
  const tongue = createClubV2Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.056, 6), p.shoe, 0, shoeBaseY + 0.122, 0.068, { ...shoeOpt, castShadow: false });
  tongue.scale.set(1.0, 1.0, 0.36);
  tongue.rotation.x = -0.36;

  const outsole = createClubV2Mesh(getClubSneakerOutsoleGeo(), p.shoeOutsole, 0, shoeBaseY, 0.048, whiteOpt);
  const sole = createClubV2Mesh(getClubSneakerSoleGeo(), p.shoeTrim, 0, shoeBaseY, 0.048, { ...whiteOpt, castShadow: true });
  const upper = createClubV2Mesh(getClubSneakerUpperGeo(), p.shoe, 0, shoeBaseY, 0.048, shoeOpt);
  const toeCap = createClubV2Mesh(getClubSneakerToeCapGeo(), p.shoeTrim, 0, shoeBaseY, 0.048, whiteOpt);

  if (isAdv) {
    // 어드벤처러용 살짝 더 도톰하고 귀여운 스니커즈 실루엣
    [outsole, sole, upper, toeCap].forEach((m) => m.scale.set(1.07, 1.0, 0.96));
  }

  const footParts = [collar, tongue, outsole, sole, upper, toeCap];
  if (isAdv) {
    // 어드벤처러 V2: 2줄 화이트 벨크로 스트랩
    const strap1 = createClubV2Mesh(getZacchaeusArchStrapGeo(0.070, 0.034, -0.022, 0.026, 0.013), p.shoeTrim, 0, shoeBaseY + 0.106, 0.084, whiteOpt);
    strap1.rotation.x = 0.30;
    const strap2 = createClubV2Mesh(getZacchaeusArchStrapGeo(0.074, 0.026, -0.022, 0.026, 0.013), p.shoeTrim, 0, shoeBaseY + 0.087, 0.128, whiteOpt);
    strap2.rotation.x = 0.32;
    footParts.push(strap1, strap2);
  } else {
    // 패스파인더 V2: 3줄 화이트 운동화 끈
    const lace1 = createClubV2Mesh(getZacchaeusArchStrapGeo(0.064, 0.030, -0.022, 0.016, 0.010), p.shoeTrim, 0, shoeBaseY + 0.111, 0.074, whiteOpt);
    lace1.rotation.x = 0.28;
    const lace2 = createClubV2Mesh(getZacchaeusArchStrapGeo(0.068, 0.025, -0.022, 0.016, 0.010), p.shoeTrim, 0, shoeBaseY + 0.096, 0.108, whiteOpt);
    lace2.rotation.x = 0.30;
    const lace3 = createClubV2Mesh(getZacchaeusArchStrapGeo(0.070, 0.020, -0.022, 0.016, 0.010), p.shoeTrim, 0, shoeBaseY + 0.081, 0.142, whiteOpt);
    lace3.rotation.x = 0.32;
    footParts.push(lace1, lace2, lace3);
  }

  const anklePivot = wrapAnklePivot(footParts, isAdv ? -0.212 : -0.302);
  kneePivot.add(shin, sock, sockCuff, anklePivot);
  legGrp.add(thighSkin, kneePivot);
  return legGrp;
}


// -------------------------------------------------------------------------
// 4B. [에피소드 4 플레이어 전용] 디테일 소프트 로우 폴리곤(Soft Low-Poly) 모델 · 재질 빌더
// - 무광 점토/목각 인형 질감(flatShading + 높은 roughness + 낮은 metalness)
// - 약 4~4.5등신 소년 체형, 층이 진 뾰족한 헤어, 크림 아이보리 튜닉(청록·금색 띠),
//   청록 망토 & 우측 가슴 금색 브로치, 가죽 벨트 & 크로스백 파우치, 아대 & 스트랩 샌들
// -------------------------------------------------------------------------
const HERO_CLAY_PALETTE = {
  hair: '#4A3222',
  brow: '#3B2516',
  skin: '#F2D3B8',
  eye: '#1E1815',
  mouth: '#C97A6B',
  tunic: '#EFE9D8',
  tunicTeal: '#1F6E7A',
  tunicGold: '#C59B43',
  cape: '#1E6F7D',
  capeInner: '#175763',
  broochGold: '#D4A843',
  broochInset: '#9A7222',
  buckleGold: '#C89B3C',
  beltLeather: '#7A4E2D',
  pouchLeather: '#855632',
  bracerLeather: '#633E24',
  soleLeather: '#4E311B'
};

// [턴어라운드 레퍼런스 기반] 세리장 삭개오 전용 소프트 로우폴리 클레이 팔레트
const ZACCHAEUS_CLAY_PALETTE = {
  skin: '#EFC09F',
  hair: '#6E4226',
  beard: '#5D361E',
  brow: '#4D2C18',
  eye: '#221712',
  mouth: '#B86B58',
  tunic: '#ECE3CD',
  tunicTrim: '#DFD4B8',
  tunicHem: '#C9A45C',
  belt: '#7C4D2D',
  pouch: '#87522D',
  pouchFlap: '#6D3F20',
  pouchStud: '#D4A843',
  bracer: '#6E4124',
  bracerTrim: '#59341C',
  sandalStrap: '#734427',
  sandalSole: '#A6774E'
};

// PBR MeshStandardMaterial이 환경맵 없는 에피소드4 조명 아래에서 칙칙하게 죽지 않도록 따뜻한 자가 발광 보정 적용
const HERO_CLAY_EMISSIVE = {
  '#F2D3B8': 0.34,
  '#EFE9D8': 0.34,
  '#4A3222': 0.24,
  '#3B2516': 0.16,
  '#1E1815': 0.06,
  '#C97A6B': 0.28,
  '#1E6F7D': 0.24,
  '#1F6E7A': 0.24,
  '#175763': 0.20,
  '#D4A843': 0.28,
  '#C89B3C': 0.28,
  '#C59B43': 0.28,
  '#9A7222': 0.20,
  '#7A4E2D': 0.24,
  '#855632': 0.24,
  '#633E24': 0.22,
  '#4E311B': 0.20,
  '#EFC09F': 0.34,
  '#6E4226': 0.24,
  '#5D361E': 0.22,
  '#4D2C18': 0.18,
  '#221712': 0.06,
  '#B86B58': 0.28,
  '#ECE3CD': 0.34,
  '#DFD4B8': 0.32,
  '#C9A45C': 0.28,
  '#7C4D2D': 0.24,
  '#87522D': 0.24,
  '#6D3F20': 0.22,
  '#6E4124': 0.22,
  '#59341C': 0.20,
  '#734427': 0.22,
  '#A6774E': 0.24
};

const _heroSoftClayMatCache = {};
function matHeroClay(hexColor, roughness = 0.86, metalness = 0.04, side = THREE.FrontSide, emissiveIntensity = null) {
  const emi = (emissiveIntensity !== null && emissiveIntensity !== undefined)
    ? emissiveIntensity
    : (HERO_CLAY_EMISSIVE[hexColor] !== undefined ? HERO_CLAY_EMISSIVE[hexColor] : 0.24);
  const key = `${hexColor}_${roughness}_${metalness}_${side}_${emi}`;
  if (!_heroSoftClayMatCache[key]) {
    const m = new THREE.MeshStandardMaterial({
      color: hexColor,
      emissive: hexColor,
      emissiveIntensity: emi,
      flatShading: true,
      roughness,
      metalness,
      side
    });
    m.userData = { _cached: true, _baseEmissive: emi };
    _heroSoftClayMatCache[key] = m;
  }
  return _heroSoftClayMatCache[key];
}

function createHeroClayMesh(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
  const {
    roughness = 0.86,
    metalness = 0.04,
    side = THREE.FrontSide,
    emissiveIntensity = null,
    castShadow = true
  } = opts;
  const m = new THREE.Mesh(geo, matHeroClay(hexColor, roughness, metalness, side, emissiveIntensity));
  m.position.set(x, y, z);
  if (castShadow) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  return m;
}

function heroSkirtProfile(t) {
  const k = Math.pow(Math.max(0, Math.min(1, t)), 0.92);
  return {
    y: 1.04 - t * 0.60,
    rx: 0.248 + k * 0.124,
    rz: 0.190 + k * 0.112
  };
}

let _heroBoyHeadGeo = null;
function getHeroBoyHeadGeo() {
  if (_heroBoyHeadGeo) return _heroBoyHeadGeo;

  // 10-각 다면체 역오각형 소년 두상 (넓은 이마·광대 -> 각진 턱선 -> 부드럽고 좁은 턱끝)
  const colProfile = [
    [ 0.00,  1.00], // 0: 정면 중앙
    [ 0.56,  0.93], // 1: 정면 좌측 안면 코너
    [ 0.96,  0.48], // 2: 좌측 광대/관자놀이
    [ 1.00, -0.12], // 3: 좌측 귀 뿌리
    [ 0.72, -0.76], // 4: 좌측 후두부
    [ 0.00, -1.00], // 5: 후면 중앙
    [-0.72, -0.76], // 6: 우측 후두부
    [-1.00, -0.12], // 7: 우측 귀 뿌리
    [-0.96,  0.48], // 8: 우측 광대/관자놀이
    [-0.56,  0.93]  // 9: 정면 우측 안면 코너
  ];

  const ringSpecs = [
    { y:  0.235, rx: 0.232, rz: 0.228, zOff: -0.012 }, // 0: 상부 정수리
    { y:  0.135, rx: 0.284, rz: 0.252, zOff: -0.002 }, // 1: 넓은 이마·관자
    { y:  0.005, rx: 0.286, rz: 0.254, zOff:  0.000 }, // 2: 눈·중안면 최대폭
    { y: -0.085, rx: 0.276, rz: 0.248, zOff:  0.004 }, // 3: 광대 코너 (역오각형 꺾임)
    { y: -0.175, rx: 0.186, rz: 0.198, zOff:  0.022 }, // 4: 턱선 급격 테이퍼
    { y: -0.242, rx: 0.082, rz: 0.118, zOff:  0.046 }  // 5: 좁고 부드러운 턱끝
  ];

  const cols = colProfile.length;
  const rings = [];
  for (let r = 0; r < ringSpecs.length; r++) {
    const sp = ringSpecs[r];
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push([
        colProfile[c][0] * sp.rx,
        sp.y,
        colProfile[c][1] * sp.rz + sp.zOff
      ]);
    }
    rings.push(row);
  }

  const apexTop = [0, 0.282, -0.015];
  const apexBot = [0, -0.248, 0.025];
  const v = [];

  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, apexTop, rings[0][c], rings[0][cn]);
    pushTriangle(v, apexBot, rings[ringSpecs.length - 1][cn], rings[ringSpecs.length - 1][c]);
  }
  for (let r = 0; r < ringSpecs.length - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, rings[r][c], rings[r + 1][c], rings[r + 1][cn], rings[r][cn]);
    }
  }

  _heroBoyHeadGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroBoyHeadGeo;
}

let _heroEyeGeo = null;
function getHeroEyeGeo() {
  if (_heroEyeGeo) return _heroEyeGeo;
  const geo = new THREE.CylinderGeometry(0.025, 0.025, 0.026, 6);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.98, 1.92, 1.0);
  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  geo.dispose();
  _heroEyeGeo = finalGeo;
  return _heroEyeGeo;
}

let _heroBrowGeoL = null;
let _heroBrowGeoR = null;
function getHeroBrowGeo(isLeft = false) {
  if (isLeft && _heroBrowGeoL) return _heroBrowGeoL;
  if (!isLeft && _heroBrowGeoR) return _heroBrowGeoR;

  // 바깥쪽이 사선으로 깎여 내려가는 두꺼운 사다리꼴 사각형 눈썹 (#3B2516, 턴어라운드 레퍼런스 대칭형)
  const side = isLeft ? -1 : 1;
  const fA = [side * (-0.044),  0.020,  0.013]; // 안쪽 상단
  const fB = [side * ( 0.022),  0.020,  0.013]; // 바깥쪽 상단 (윗변이 짧아 외곽이 바깥쪽으로 경사짐)
  const fC = [side * ( 0.056), -0.020,  0.013]; // 바깥쪽 하단 (눈 바깥까지 뻗은 경사각)
  const fD = [side * (-0.048), -0.014,  0.013]; // 안쪽 하단

  const bA = [fA[0], fA[1], -0.014];
  const bB = [fB[0], fB[1], -0.014];
  const bC = [fC[0], fC[1], -0.014];
  const bD = [fD[0], fD[1], -0.014];

  const v = [];
  const emitQuad = (a, b, c, d) => {
    if (side > 0) pushQuad(v, a, b, c, d);
    else pushQuad(v, a, d, c, b);
  };
  emitQuad(fA, fD, fC, fB); // 정면 (+Z)
  emitQuad(bA, bB, bC, bD); // 후면 (-Z)
  emitQuad(bA, fA, fB, bB); // 윗면 (+Y)
  emitQuad(bB, fB, fC, bC); // 바깥쪽 사선 경사면
  emitQuad(bC, fC, fD, bD); // 아랫면 (-Y)
  emitQuad(bD, fD, fA, bA); // 안쪽 미간면

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  if (isLeft) _heroBrowGeoL = geo;
  else _heroBrowGeoR = geo;
  return geo;
}

let _heroSmileGeo = null;
function getHeroSmileGeo() {
  if (_heroSmileGeo) return _heroSmileGeo;
  // 작고 부드러운 역삼각형/미소 입 (#C97A6B, 치아 없이 자연스러운 입매)
  const segs = 6;
  const w = 0.052;
  const v = [];
  const topPts = [];
  const botPts = [];
  const backTop = [];
  const backBot = [];

  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1;
    const x = u * w;
    const zCurve = -u * u * 0.008;
    const yTop = 0.011 - u * u * 0.004;
    const yBot = -0.020 + u * u * 0.027;
    topPts.push([x, yTop, zCurve + 0.009]);
    botPts.push([x, yBot, zCurve + 0.009]);
    backTop.push([x * 0.92, yTop, zCurve - 0.014]);
    backBot.push([x * 0.92, yBot, zCurve - 0.014]);
  }
  for (let i = 0; i < segs; i++) {
    pushQuad(v, topPts[i], botPts[i], botPts[i + 1], topPts[i + 1]);
    pushQuad(v, backTop[i], topPts[i], topPts[i + 1], backTop[i + 1]);
    pushQuad(v, botPts[i], backBot[i], backBot[i + 1], botPts[i + 1]);
    pushQuad(v, backBot[i], backTop[i], backTop[i + 1], backBot[i + 1]);
  }
  pushQuad(v, backTop[0], backBot[0], botPts[0], topPts[0]);
  pushQuad(v, topPts[segs], botPts[segs], backBot[segs], backTop[segs]);

  _heroSmileGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroSmileGeo;
}

let _heroBoyHairCapGeo = null;
function getHeroBoyHairCapGeo() {
  if (_heroBoyHairCapGeo) return _heroBoyHairCapGeo;

  const cols = 14;
  const rows = 5;
  const outerRings = [];
  const innerRings = [];

  const apexOut = [-0.012, 0.376, -0.022];
  const apexIn  = [0, 0.245, -0.014];

  for (let r = 1; r <= rows; r++) {
    const oRow = [];
    const iRow = [];
    const vFrac = r / rows;
    for (let c = 0; c < cols; c++) {
      const phi = (c / cols) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const frontMask = Math.pow(Math.max(0, cosP), 1.45);
      const backMask  = Math.max(0, -cosP);
      const sideMask  = Math.max(0, 1 - frontMask - backMask);

      // 오른쪽 이마(phi≈2π-0.42) 가르마 부근만 자연스럽게 열어주고 좌우 측두·귀 위는 깊게 덮어 피부 틈 차단
      const dPart = Math.atan2(Math.sin(phi + 0.42), Math.cos(phi + 0.42));
      const partNotch = Math.exp(-Math.pow(dPart / 0.30, 2)) * 0.14;

      let thetaMax = 1.16 * frontMask + 2.24 * backMask + 1.72 * sideMask;
      thetaMax -= partNotch * frontMask;
      thetaMax += 0.035 * Math.cos(phi * 4) * backMask;

      const theta = vFrac * thetaMax;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const ridge = 0.008 * Math.sin(phi * 5 + r * 0.85) + 0.006 * Math.cos(phi * 3 - r * 1.1);
      const backVol = backMask * Math.sin(vFrac * Math.PI) * 0.064;
      const thick = 0.042 * (0.78 + 0.30 * Math.sin(vFrac * Math.PI)) + ridge;
      // 귀 주변 하단은 두피에 밀착시켜 귀 윗선과 구레나룻이 틈 없이 이어지도록 보정
      const earTuck = (r >= rows - 1)
        ? Math.exp(-Math.pow((cosP + 0.06) / 0.24, 2)) * Math.pow(Math.abs(sinP), 3.0) * (r === rows ? 0.036 : 0.016)
        : 0;

      const rx = 0.308 + thick - earTuck;
      const ry = 0.304 + thick * 0.90;
      const rz = 0.272 + thick + backVol;

      let ox = sinP * sinT * rx;
      let oy = cosT * ry + 0.010;
      let oz = cosP * sinT * rz - 0.012;

      if (r === rows && backMask > 0.25) {
        ox *= 0.86;
        oz += 0.032 * backMask;
      }

      const inScale = (r === rows) ? 0.82 : 0.84;
      oRow.push([ox, oy, oz]);
      iRow.push([ox * inScale, (oy - 0.010) * 0.88 + 0.010, oz * inScale]);
    }
    outerRings.push(oRow);
    innerRings.push(iRow);
  }

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, apexOut, outerRings[0][c], outerRings[0][cn]);
    pushTriangle(v, apexIn, innerRings[0][cn], innerRings[0][c]);
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, outerRings[r][c], outerRings[r + 1][c], outerRings[r + 1][cn], outerRings[r][cn]);
      pushQuad(v, innerRings[r][c], innerRings[r][cn], innerRings[r + 1][cn], innerRings[r + 1][c]);
    }
  }
  const lastR = rows - 1;
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, outerRings[lastR][c], innerRings[lastR][c], innerRings[lastR][cn], outerRings[lastR][cn]);
  }

  _heroBoyHairCapGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroBoyHairCapGeo;
}

let _heroHairSpikeGeo = null;
function getHeroHairSpikeGeo() {
  if (_heroHairSpikeGeo) return _heroHairSpikeGeo;
  const bN = [ 0.00, 0.00,  0.56];
  const bE = [ 0.62, 0.00,  0.00];
  const bS = [ 0.00, 0.00, -0.56];
  const bW = [-0.62, 0.00,  0.00];

  const mN = [ 0.00, 0.56,  0.46];
  const mE = [ 0.48, 0.56,  0.06];
  const mS = [ 0.00, 0.56, -0.34];
  const mW = [-0.48, 0.56,  0.06];

  const tip = [0.00, 1.00, 0.12];

  const v = [];
  pushQuad(v, bN, bW, bS, bE);
  pushQuad(v, bN, bE, mE, mN);
  pushQuad(v, bE, bS, mS, mE);
  pushQuad(v, bS, bW, mW, mS);
  pushQuad(v, bW, bN, mN, mW);
  pushTriangle(v, mN, mE, tip);
  pushTriangle(v, mE, mS, tip);
  pushTriangle(v, mS, mW, tip);
  pushTriangle(v, mW, mN, tip);

  _heroHairSpikeGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroHairSpikeGeo;
}

let _heroBangChunkGeo = null;
function getHeroBangChunkGeo() {
  if (_heroBangChunkGeo) return _heroBangChunkGeo;
  // 위(y=0)에서 아래(y=-1.0)로 흘러내리는 굵직한 6각 로우폴리 앞머리·뒷머리 가닥
  const top = [
    [ 0.00, 0.00,  0.46],
    [ 0.46, 0.00,  0.14],
    [ 0.52, 0.00, -0.22],
    [ 0.00, 0.00, -0.44],
    [-0.52, 0.00, -0.22],
    [-0.46, 0.00,  0.14]
  ];
  const mid = [
    [ 0.00, -0.54,  0.52],
    [ 0.44, -0.54,  0.16],
    [ 0.48, -0.54, -0.20],
    [ 0.00, -0.54, -0.38],
    [-0.48, -0.54, -0.20],
    [-0.44, -0.54,  0.16]
  ];
  const topC = [0.00,  0.05, 0.00];
  const tip  = [0.00, -1.00, 0.04];

  const v = [];
  const cols = top.length;
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, topC, top[c], top[cn]);
    pushQuad(v, top[c], mid[c], mid[cn], top[cn]);
    pushTriangle(v, mid[c], tip, mid[cn]);
  }
  _heroBangChunkGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroBangChunkGeo;
}

let _heroSideburnGeo = null;
function getHeroSideburnGeo() {
  if (_heroSideburnGeo) return _heroSideburnGeo;
  // 윗머리 캡 내부(y=+0.185)에 깊숙이 뿌리를 내리고 귀 앞뿌리를 여유 있게 덮어(-0.065..+0.062) 피부 틈을 0%로 막는 관자·구레나룻 블록
  const rings = [
    [
      [ 0.000,  0.185,  0.060],
      [ 0.046,  0.185,  0.024],
      [ 0.048,  0.185, -0.036],
      [ 0.000,  0.185, -0.065],
      [-0.048,  0.185, -0.036],
      [-0.046,  0.185,  0.024]
    ],
    [
      [ 0.000,  0.025,  0.062],
      [ 0.048,  0.025,  0.026],
      [ 0.048,  0.025, -0.038],
      [ 0.000,  0.025, -0.065],
      [-0.048,  0.025, -0.038],
      [-0.048,  0.025,  0.026]
    ],
    [
      [ 0.000, -0.065,  0.038],
      [ 0.034, -0.065,  0.014],
      [ 0.034, -0.065, -0.024],
      [ 0.000, -0.065, -0.042],
      [-0.034, -0.065, -0.024],
      [-0.034, -0.065,  0.014]
    ]
  ];
  const topC = [0.000,  0.200, -0.002];
  const tip  = [0.000, -0.112, -0.004];

  const v = [];
  const cols = 6;
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, topC, rings[0][c], rings[0][cn]);
    pushQuad(v, rings[0][c], rings[1][c], rings[1][cn], rings[0][cn]);
    pushQuad(v, rings[1][c], rings[2][c], rings[2][cn], rings[1][cn]);
    pushTriangle(v, rings[2][c], tip, rings[2][cn]);
  }
  _heroSideburnGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroSideburnGeo;
}

function createHeroBoyHairGroup() {
  const hairGrp = new THREE.Group();
  hairGrp.name = 'hair';

  const hCol = HERO_CLAY_PALETTE.hair;
  hairGrp.add(createHeroClayMesh(getHeroBoyHairCapGeo(), hCol, 0, 0, 0, { roughness: 0.88, metalness: 0.03 }));

  const spikeGeo = getHeroHairSpikeGeo();
  const bangGeo  = getHeroBangChunkGeo();
  const sideGeo  = getHeroSideburnGeo();

  const addMesh = (geo, x, y, z, sx, sy, sz, rx, ry, rz, shadow = true) => {
    const m = createHeroClayMesh(geo, hCol, x, y, z, { roughness: 0.88, metalness: 0.03, castShadow: shadow });
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    hairGrp.add(m);
  };

  // 1) 비대칭 가르마 앞머리 (캐릭터 우측 이마 -X 에서 갈라져 좌측 +X 로 풍성하고 길게 겹쳐 내려옴)
  addMesh(bangGeo, -0.238, 0.258, 0.195, 0.135, 0.195, 0.088, -0.24,  0.48, -0.18); // 우측 관자 프레이밍 가닥
  addMesh(bangGeo, -0.165, 0.285, 0.214, 0.132, 0.160, 0.084, -0.28,  0.24, -0.22); // 가르마 우측 짧은 앞머리 (삼각형 이마 여백 연출)
  addMesh(bangGeo, -0.082, 0.305, 0.208, 0.175, 0.235, 0.094, -0.34,  0.10,  0.42); // 가르마 메인 1 (우->좌 사선)
  addMesh(bangGeo,  0.022, 0.308, 0.216, 0.188, 0.242, 0.102, -0.34, -0.04,  0.38); // 가르마 메인 2 (중앙->좌 길게)
  addMesh(bangGeo,  0.138, 0.294, 0.212, 0.186, 0.224, 0.104, -0.30, -0.26,  0.32); // 좌측 이마 사선 겹침
  addMesh(bangGeo,  0.218, 0.274, 0.182, 0.162, 0.218, 0.106, -0.24, -0.46,  0.18); // 좌측 관자·구레나룻 연결

  // 2) 정수리·상부 실루엣 다각형 볼륨 (뿔처럼 뾰족하게 튀어나오지 않는 둥근-각진 소년 헤어 실루엣)
  addMesh(spikeGeo, -0.075, 0.315,  0.020, 0.245, 0.110, 0.215,  0.08,  0.28,  0.30);
  addMesh(spikeGeo,  0.082, 0.312, -0.020, 0.235, 0.108, 0.210, -0.14, -0.24, -0.28);
  addMesh(spikeGeo,  0.000, 0.305, -0.125, 0.245, 0.108, 0.195, -0.52,  0.00,  0.00);
  addMesh(spikeGeo, -0.225, 0.245,  0.060, 0.145, 0.145, 0.115,  0.12,  0.20,  0.96);

  // 3) 뒤통수 & 목선 위 다각형 뒷머리 (후두부 곡선을 따라 아래·목덜미 안쪽으로 자연스럽게 감싸 내려옴)
  addMesh(bangGeo, -0.135, 0.245, -0.275, 0.185, 0.215, 0.095,  0.22,  0.38, -0.10);
  addMesh(bangGeo,  0.000, 0.255, -0.292, 0.205, 0.225, 0.100,  0.22,  0.00,  0.00);
  addMesh(bangGeo,  0.135, 0.245, -0.275, 0.185, 0.215, 0.095,  0.22, -0.38,  0.10);

  addMesh(bangGeo, -0.175, 0.055, -0.290, 0.148, 0.195, 0.084, -0.44,  0.42, -0.08, false);
  addMesh(bangGeo, -0.062, 0.048, -0.318, 0.160, 0.205, 0.088, -0.46,  0.14, -0.03, false);
  addMesh(bangGeo,  0.062, 0.048, -0.318, 0.160, 0.205, 0.088, -0.46, -0.14,  0.03, false);
  addMesh(bangGeo,  0.175, 0.055, -0.290, 0.148, 0.195, 0.084, -0.44, -0.42,  0.08, false);

  // 4) 귀 앞 구레나룻 & 귀 뒤 연결 모발 (양쪽 모두 윗머리 캡과 귀 뿌리를 빈틈없이 연결)
  addMesh(sideGeo, -0.282,  0.042,  0.056, 1.00, 1.00, 1.00,  0.02, 0.0,  0.03, false);
  addMesh(sideGeo,  0.282,  0.042,  0.056, 1.00, 1.00, 1.00,  0.02, 0.0, -0.03, false);
  addMesh(sideGeo, -0.268, -0.010, -0.095, 0.95, 1.08, 1.12, -0.06, 0.0,  0.04, false);
  addMesh(sideGeo,  0.268, -0.010, -0.095, 0.95, 1.08, 1.12, -0.06, 0.0, -0.04, false);

  return hairGrp;
}

let _heroTunicSkirtGeo = null;
function getHeroTunicSkirtGeo() {
  if (_heroTunicSkirtGeo) return _heroTunicSkirtGeo;

  const cols = 16;
  const rows = 5;
  const thick = 0.024;
  const outerRings = [];
  const innerRings = [];

  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const p = heroSkirtProfile(t);
    const oRow = [];
    const iRow = [];
    for (let c = 0; c < cols; c++) {
      const phi = (c / cols) * Math.PI * 2;
      const pleat = t * (0.008 * Math.cos(phi * 4) + 0.004 * Math.cos(phi * 8));
      const ox = Math.sin(phi) * (p.rx + pleat);
      const oz = Math.cos(phi) * (p.rz + pleat);
      const ix = Math.sin(phi) * Math.max(0.05, p.rx + pleat - thick);
      const iz = Math.cos(phi) * Math.max(0.05, p.rz + pleat - thick);
      oRow.push([ox, p.y, oz]);
      iRow.push([ix, p.y, iz]);
    }
    outerRings.push(oRow);
    innerRings.push(iRow);
  }

  const v = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, outerRings[r][c], outerRings[r + 1][c], outerRings[r + 1][cn], outerRings[r][cn]);
      pushQuad(v, innerRings[r][c], innerRings[r][cn], innerRings[r + 1][cn], innerRings[r + 1][c]);
    }
  }
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, innerRings[0][c], outerRings[0][c], outerRings[0][cn], innerRings[0][cn]);
    pushQuad(v, outerRings[rows][c], innerRings[rows][c], innerRings[rows][cn], outerRings[rows][cn]);
  }

  _heroTunicSkirtGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroTunicSkirtGeo;
}

const _heroSkirtBandGeoCache = {};
function getHeroSkirtBandGeo(tTop, tBot, outPad = 0.007) {
  const key = `${tTop}_${tBot}_${outPad}`;
  if (_heroSkirtBandGeoCache[key]) return _heroSkirtBandGeoCache[key];

  const cols = 16;
  const pTop = heroSkirtProfile(tTop);
  const pBot = heroSkirtProfile(tBot);
  const inPad = -0.005;

  const outT = [], outB = [], inT = [], inB = [];
  for (let c = 0; c < cols; c++) {
    const phi = (c / cols) * Math.PI * 2;
    const sP = Math.sin(phi), cP = Math.cos(phi);
    const wave = 0.008 * Math.cos(phi * 4) + 0.004 * Math.cos(phi * 8);
    const plT = tTop * wave;
    const plB = tBot * wave;

    outT.push([sP * (pTop.rx + plT + outPad), pTop.y, cP * (pTop.rz + plT + outPad)]);
    outB.push([sP * (pBot.rx + plB + outPad), pBot.y, cP * (pBot.rz + plB + outPad)]);
    inT.push( [sP * (pTop.rx + plT + inPad),  pTop.y, cP * (pTop.rz + plT + inPad)]);
    inB.push( [sP * (pBot.rx + plB + inPad),  pBot.y, cP * (pBot.rz + plB + inPad)]);
  }

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, outT[c], outB[c], outB[cn], outT[cn]);
    pushQuad(v, inT[c], outT[c], outT[cn], inT[cn]);
    pushQuad(v, outB[c], inB[c], inB[cn], outB[cn]);
  }

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _heroSkirtBandGeoCache[key] = geo;
  return geo;
}

let _heroTunicBodiceGeo = null;
function getHeroTunicBodiceGeo() {
  if (_heroTunicBodiceGeo) return _heroTunicBodiceGeo;

  const cols = 16;
  const rows = [
    { y: 0.820, rx: 0.220, rz: 0.166 },
    { y: 0.990, rx: 0.242, rz: 0.184 },
    { y: 1.120, rx: 0.252, rz: 0.190 },
    { y: 1.310, rx: 0.276, rz: 0.198 },
    { y: 1.440, rx: 0.245, rz: 0.176 },
    { y: 1.515, rx: 0.130, rz: 0.105 }
  ];
  const rings = [];
  for (let r = 0; r < rows.length; r++) {
    const sp = rows[r];
    const row = [];
    for (let c = 0; c < cols; c++) {
      const phi = (c / cols) * Math.PI * 2;
      row.push([Math.sin(phi) * sp.rx, sp.y, Math.cos(phi) * sp.rz]);
    }
    rings.push(row);
  }

  const v = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, rings[r + 1][c], rings[r][c], rings[r][cn], rings[r + 1][cn]);
    }
  }
  const topC = [0, 1.515, 0];
  const botC = [0, 0.820, 0];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, topC, rings[rows.length - 1][c], rings[rows.length - 1][cn]);
    pushTriangle(v, botC, rings[0][cn], rings[0][c]);
  }

  _heroTunicBodiceGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroTunicBodiceGeo;
}

// 청록 망토 상단 카울·어깨 케이플릿 & 하단 등/측면 망토 (내부 안감·외부 이중 폐곡면)
function buildHeroClosedClothShell(outerGrid, innerGrid, wrapClosed = true) {
  const rows = outerGrid.length;
  const cols = outerGrid[0].length;
  const vOut = [];
  const vIn = [];

  const colCount = wrapClosed ? cols : (cols - 1);
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < colCount; c++) {
      const cn = wrapClosed ? ((c + 1) % cols) : (c + 1);
      pushQuad(vOut, outerGrid[r][c], outerGrid[r + 1][c], outerGrid[r + 1][cn], outerGrid[r][cn]);
      pushQuad(vIn,  innerGrid[r][c], innerGrid[r][cn], innerGrid[r + 1][cn], innerGrid[r + 1][c]);
    }
  }
  // 상단·하단 테두리 마감 (외부 색상과 연결)
  for (let c = 0; c < colCount; c++) {
    const cn = wrapClosed ? ((c + 1) % cols) : (c + 1);
    pushQuad(vOut, innerGrid[0][c], outerGrid[0][c], outerGrid[0][cn], innerGrid[0][cn]);
    pushQuad(vOut, outerGrid[rows - 1][c], innerGrid[rows - 1][c], innerGrid[rows - 1][cn], outerGrid[rows - 1][cn]);
  }
  if (!wrapClosed) {
    for (let r = 0; r < rows - 1; r++) {
      pushQuad(vOut, innerGrid[r][0], innerGrid[r + 1][0], outerGrid[r + 1][0], outerGrid[r][0]);
      pushQuad(vOut, outerGrid[r][cols - 1], outerGrid[r + 1][cols - 1], innerGrid[r + 1][cols - 1], innerGrid[r][cols - 1]);
    }
  }
  return {
    outerGeo: markCachedGeo(buildBufferGeoFromTriangles(vOut)),
    innerGeo: markCachedGeo(buildBufferGeoFromTriangles(vIn))
  };
}

let _heroCapeUpperGeos = null;
function getHeroCapeUpperGeos() {
  if (_heroCapeUpperGeos) return _heroCapeUpperGeos;

  const cols = 16;
  const rows = 4;
  const outerGrid = [];
  const innerGrid = [];

  for (let r = 0; r < rows; r++) {
    const oRow = [];
    const iRow = [];
    const vFrac = r / (rows - 1); // 0: 목 카울, 1: 어깨·가슴·등 케이프 끝선
    for (let c = 0; c < cols; c++) {
      const phi = (c / cols) * Math.PI * 2;
      const sP = Math.sin(phi);
      const cP = Math.cos(phi);
      const frontMask = Math.max(0, cP);
      const backMask  = Math.max(0, -cP);
      const sideMask  = Math.pow(Math.abs(sP), 1.6);

      // 비대칭 앞가슴 사선 여밈 (우측 가슴 phi≈-0.55 브로치에서 만나며 양 어깨를 포근히 덮음)
      const broochDip = Math.exp(-Math.pow((phi + 0.55) / 0.65, 2));
      const foldWave = 0.012 * Math.cos(phi * 5 + 0.4) * vFrac;

      let y, rx, rz, thick;
      if (r === 0) {
        y = 1.595 - frontMask * 0.025 + backMask * 0.018;
        rx = 0.148;
        rz = 0.134;
        thick = 0.022;
      } else if (r === 1) {
        y = 1.515 - frontMask * 0.048 - broochDip * 0.020;
        rx = 0.345;
        rz = 0.226;
        thick = 0.022;
      } else if (r === 2) {
        y = 1.405 + frontMask * 0.004 - backMask * 0.085 - sideMask * 0.025 - broochDip * 0.022;
        rx = 0.442;
        rz = 0.264;
        thick = 0.022;
      } else {
        // 끝단: 양 어깨 소매 상단을 여유롭게 감싸 덮되 후면 대각선 모서리가 보행 시 소매 띠와 겹치지 않도록 곡선 보정
        y = 1.365 + frontMask * 0.028 - sideMask * 0.095 - Math.pow(backMask, 2.0) * 0.165 - broochDip * 0.018 + foldWave * 0.35;
        rx = 0.476 + foldWave * 0.35;
        rz = 0.286 + foldWave * 0.35;
        thick = 0.020;
      }

      const ox = sP * rx;
      const oz = cP * rz - backMask * 0.014;
      const dXZ = Math.hypot(ox, oz) || 1;
      const ix = ox - (ox / dXZ) * thick;
      const iz = oz - (oz / dXZ) * thick;
      const iy = (r === 0) ? (y - 0.012) : y;

      oRow.push([ox, y, oz]);
      iRow.push([ix, iy, iz]);
    }
    outerGrid.push(oRow);
    innerGrid.push(iRow);
  }

  _heroCapeUpperGeos = buildHeroClosedClothShell(outerGrid, innerGrid, true);
  return _heroCapeUpperGeos;
}

let _heroCapeLowerGeos = null;
function getHeroCapeLowerGeos() {
  if (_heroCapeLowerGeos) return _heroCapeLowerGeos;

  const cols = 13;
  const rows = 5;
  const outerGrid = [];
  const innerGrid = [];

  for (let r = 0; r < rows; r++) {
    const oRow = [];
    const iRow = [];
    const u = r / (rows - 1); // 0: 상단(등 카울 아래), 1: 하단 끝선
    // 허리 높이에서는 벨트·파우치 뒤쪽(phiMin≈88도)으로 들어가고 아래로 내려오며 양옆(phiMin≈54도)으로 넓게 펼쳐짐
    const phiSpanHalf = THREE.MathUtils.lerp(Math.PI * 0.52, Math.PI * 0.74, Math.pow(u, 0.85));
    const phiStart = Math.PI - phiSpanHalf;
    const phiEnd   = Math.PI + phiSpanHalf;

    for (let c = 0; c < cols; c++) {
      const cFrac = c / (cols - 1);
      const phi = THREE.MathUtils.lerp(phiStart, phiEnd, cFrac);
      const sP = Math.sin(phi);
      const cP = Math.cos(phi);
      const edgeT = Math.abs(cFrac * 2 - 1); // 0: 등 중앙, 1: 좌·우 앞자락 날개

      // 튜닉 치마 프로필 대비 항상 바깥(+0.042~+0.056)에 배치해 클리핑·Z-fighting 원천 차단
      const baseY = THREE.MathUtils.lerp(1.30, 0.595, u);
      const wingDrop = u * u * Math.pow(edgeT, 1.5) * 0.115; // 앞쪽 양옆 자락이 0.48까지 내려와 튜닉 좌우 프레이밍
      const fold = u * (0.016 * Math.cos(phi * 5) + 0.008 * Math.cos(phi * 9));

      const tSkirt = Math.max(-0.35, Math.min(1.0, (1.04 - (baseY - wingDrop)) / 0.60));
      const rxBase = (tSkirt < 0)
        ? THREE.MathUtils.lerp(0.248, 0.278, -tSkirt / 0.35)
        : heroSkirtProfile(tSkirt).rx;
      const rzBase = (tSkirt < 0)
        ? THREE.MathUtils.lerp(0.190, 0.204, -tSkirt / 0.35)
        : heroSkirtProfile(tSkirt).rz;

      const pad = 0.046 + u * 0.012;
      const ox = sP * (rxBase + pad + fold);
      const oz = cP * (rzBase + pad + fold) - 0.012 * (1 - edgeT);
      const oy = baseY - wingDrop;

      const thick = 0.022;
      const dXZ = Math.hypot(ox, oz) || 1;
      const ix = ox - (ox / dXZ) * thick;
      const iz = oz - (oz / dXZ) * thick;

      oRow.push([ox, oy, oz]);
      iRow.push([ix, oy, iz]);
    }
    outerGrid.push(oRow);
    innerGrid.push(iRow);
  }

  _heroCapeLowerGeos = buildHeroClosedClothShell(outerGrid, innerGrid, false);
  return _heroCapeLowerGeos;
}

function createHeroCapeGroup() {
  const capeGrp = new THREE.Group();
  capeGrp.name = 'cape';

  const upGeos = getHeroCapeUpperGeos();
  const loGeos = getHeroCapeLowerGeos();

  const capePivot = wrapPivotWithContent('capePivot', 0, 1.46, -0.14, [
    createHeroClayMesh(loGeos.outerGeo, HERO_CLAY_PALETTE.cape,      0, 0, 0, { roughness: 0.87, metalness: 0.03 }),
    createHeroClayMesh(loGeos.innerGeo, HERO_CLAY_PALETTE.capeInner, 0, 0, 0, { roughness: 0.90, metalness: 0.02, castShadow: false })
  ]);

  capeGrp.add(
    capePivot,
    createHeroClayMesh(upGeos.outerGeo, HERO_CLAY_PALETTE.cape,      0, 0, 0, { roughness: 0.87, metalness: 0.03 }),
    createHeroClayMesh(upGeos.innerGeo, HERO_CLAY_PALETTE.capeInner, 0, 0, 0, { roughness: 0.90, metalness: 0.02, castShadow: false })
  );

  // 우측 가슴(x < 0, z > 0) 원형 금색 브로치 (#D4A843)
  const broochGrp = new THREE.Group();
  broochGrp.position.set(-0.152, 1.438, 0.228);
  broochGrp.rotation.set(-0.16, -0.40, 0.08);
  const rimRing = createHeroClayMesh(new THREE.CylinderGeometry(0.072, 0.076, 0.022, 10), HERO_CLAY_PALETTE.broochGold, 0, 0, 0, { roughness: 0.44, metalness: 0.24, castShadow: false });
  rimRing.rotation.x = Math.PI / 2;
  const groove = createHeroClayMesh(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 10), HERO_CLAY_PALETTE.broochInset, 0, 0, 0.002, { roughness: 0.58, metalness: 0.16, castShadow: false });
  groove.rotation.x = Math.PI / 2;
  const centerBoss = createHeroClayMesh(new THREE.CylinderGeometry(0.038, 0.044, 0.028, 10), HERO_CLAY_PALETTE.broochGold, 0, 0, 0.006, { roughness: 0.42, metalness: 0.25, castShadow: false });
  centerBoss.rotation.x = Math.PI / 2;
  broochGrp.add(rimRing, groove, centerBoss);
  capeGrp.add(broochGrp);

  return capeGrp;
}

let _heroBeltGeo = null;
function getHeroBeltGeo() {
  if (_heroBeltGeo) return _heroBeltGeo;
  const cols = 16;
  const yT = 1.110, yB = 1.005;
  const rxOut = 0.266, rzOut = 0.208;
  const rxIn  = 0.244, rzIn  = 0.186;

  const outT = [], outB = [], inT = [], inB = [];
  for (let c = 0; c < cols; c++) {
    const phi = (c / cols) * Math.PI * 2;
    const sP = Math.sin(phi), cP = Math.cos(phi);
    outT.push([sP * rxOut, yT, cP * rzOut]);
    outB.push([sP * rxOut, yB, cP * rzOut]);
    inT.push( [sP * rxIn,  yT, cP * rzIn]);
    inB.push( [sP * rxIn,  yB, cP * rzIn]);
  }
  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, outT[c], outB[c], outB[cn], outT[cn]);
    pushQuad(v, inT[c],  outT[c], outT[cn], inT[cn]);
    pushQuad(v, outB[c], inB[c],  inB[cn],  outB[cn]);
    pushQuad(v, inB[c],  inT[c],  inT[cn],  inB[cn]);
  }
  _heroBeltGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroBeltGeo;
}

let _heroCrossStrapGeo = null;
function getHeroCrossStrapGeo() {
  if (_heroCrossStrapGeo) return _heroCrossStrapGeo;

  // 오른쪽 가슴 브로치(-X) → 앞가슴 사선 → 왼쪽 허리 파우치(+X) → 등 뒤 망토 위 사선 → 오른쪽 어깨 → 브로치 폐곡선 끈
  const anchors = [
    { pos: [-0.158, 1.452,  0.204], nrm: [-0.42,  0.16,  0.89] },
    { pos: [-0.070, 1.355,  0.198], nrm: [-0.20,  0.10,  0.97] },
    { pos: [ 0.045, 1.245,  0.196], nrm: [ 0.14,  0.04,  0.99] },
    { pos: [ 0.165, 1.135,  0.180], nrm: [ 0.45, -0.02,  0.89] },
    { pos: [ 0.256, 1.060,  0.112], nrm: [ 0.78, -0.04,  0.62] },
    { pos: [ 0.278, 1.045,  0.015], nrm: [ 0.99, -0.02,  0.08] },
    { pos: [ 0.254, 1.072, -0.155], nrm: [ 0.76,  0.00, -0.65] },
    { pos: [ 0.148, 1.180, -0.276], nrm: [ 0.40,  0.06, -0.91] },
    { pos: [ 0.000, 1.300, -0.294], nrm: [ 0.00,  0.12, -0.99] },
    { pos: [-0.128, 1.430, -0.272], nrm: [-0.36,  0.20, -0.91] },
    { pos: [-0.195, 1.535, -0.155], nrm: [-0.48,  0.65, -0.59] },
    { pos: [-0.192, 1.580, -0.015], nrm: [-0.36,  0.93, -0.06] },
    { pos: [-0.176, 1.535,  0.118], nrm: [-0.38,  0.72,  0.58] }
  ];

  const halfW = 0.036;
  const outOff = 0.018;
  const inOff  = -0.006;

  const rings = [];
  const count = anchors.length;
  for (let i = 0; i < count; i++) {
    const prev = anchors[(i - 1 + count) % count].pos;
    const curr = anchors[i].pos;
    const next = anchors[(i + 1) % count].pos;

    const tan = new THREE.Vector3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
    const nrm = new THREE.Vector3(anchors[i].nrm[0], anchors[i].nrm[1], anchors[i].nrm[2]).normalize();
    const side = new THREE.Vector3().crossVectors(tan, nrm).normalize();

    const pC = new THREE.Vector3(curr[0], curr[1], curr[2]);
    const pOL = pC.clone().addScaledVector(nrm, outOff).addScaledVector(side, -halfW);
    const pOR = pC.clone().addScaledVector(nrm, outOff).addScaledVector(side,  halfW);
    const pIL = pC.clone().addScaledVector(nrm, inOff).addScaledVector(side, -halfW);
    const pIR = pC.clone().addScaledVector(nrm, inOff).addScaledVector(side,  halfW);

    rings.push({
      ol: [pOL.x, pOL.y, pOL.z],
      or: [pOR.x, pOR.y, pOR.z],
      il: [pIL.x, pIL.y, pIL.z],
      ir: [pIR.x, pIR.y, pIR.z]
    });
  }

  const v = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    pushQuad(v, rings[i].ol, rings[i].or, rings[j].or, rings[j].ol);
    pushQuad(v, rings[i].or, rings[i].ir, rings[j].ir, rings[j].or);
    pushQuad(v, rings[i].ir, rings[i].il, rings[j].il, rings[j].ir);
    pushQuad(v, rings[i].il, rings[i].ol, rings[j].ol, rings[j].il);
  }

  _heroCrossStrapGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _heroCrossStrapGeo;
}

let _heroPouchBagGeo = null;
function getHeroPouchBagGeo() {
  if (_heroPouchBagGeo) return _heroPouchBagGeo;
  const bagGeo = new THREE.BoxGeometry(0.136, 0.205, 0.198, 1, 2, 1);
  const bagPos = bagGeo.attributes.position;
  for (let i = 0; i < bagPos.count; i++) {
    let bx = bagPos.getX(i), by = bagPos.getY(i), bz = bagPos.getZ(i);
    if (by < -0.02) {
      bx *= 1.12;
      bz *= 1.06;
    } else if (by > 0.05) {
      bx *= 0.88;
    }
    bagPos.setXYZ(i, bx, by, bz);
  }
  const bagFinal = markCachedGeo(bagGeo.toNonIndexed());
  bagFinal.computeVertexNormals();
  bagGeo.dispose();
  _heroPouchBagGeo = bagFinal;
  return _heroPouchBagGeo;
}

function createHeroGearGroup() {
  const gearGrp = new THREE.Group();
  gearGrp.name = 'gear';

  // 1) 갈색 가죽 허리 벨트 + 사각 금색 프레임 버클
  gearGrp.add(createHeroClayMesh(getHeroBeltGeo(), HERO_CLAY_PALETTE.beltLeather, 0, 0, 0, { roughness: 0.80, metalness: 0.05 }));

  const buckleGrp = new THREE.Group();
  buckleGrp.position.set(0, 1.058, 0.214);
  const bGold = HERO_CLAY_PALETTE.buckleGold;
  const bOpt = { roughness: 0.44, metalness: 0.24, castShadow: false };
  buckleGrp.add(
    createHeroClayMesh(new THREE.BoxGeometry(0.132, 0.022, 0.032), bGold,  0.000,  0.054, 0.000, bOpt),
    createHeroClayMesh(new THREE.BoxGeometry(0.132, 0.022, 0.032), bGold,  0.000, -0.054, 0.000, bOpt),
    createHeroClayMesh(new THREE.BoxGeometry(0.024, 0.130, 0.032), bGold, -0.054,  0.000, 0.000, bOpt),
    createHeroClayMesh(new THREE.BoxGeometry(0.024, 0.130, 0.032), bGold,  0.054,  0.000, 0.000, bOpt),
    createHeroClayMesh(new THREE.BoxGeometry(0.016, 0.052, 0.022), bGold,  0.000,  0.020, 0.006, bOpt)
  );
  gearGrp.add(buckleGrp);

  // 2) 대각선 가죽 크로스 끈 (우측 가슴 브로치 -> 좌측 골반)
  gearGrp.add(createHeroClayMesh(getHeroCrossStrapGeo(), HERO_CLAY_PALETTE.beltLeather, 0, 0, 0, { roughness: 0.80, metalness: 0.05 }));

  // 3) 왼쪽 허리춤(+X) 가죽 파우치 & 금색 잠금장치 (벨트에 가죽 고리로 물리적 연결)
  const pouchGrp = new THREE.Group();
  pouchGrp.position.set(0.305, 0.890, 0.055);
  pouchGrp.rotation.set(0.04, 0.24, 0.12);

  const lOpt = { roughness: 0.80, metalness: 0.05 };
  // 벨트 연결 가죽 고리 2개
  pouchGrp.add(
    createHeroClayMesh(new THREE.BoxGeometry(0.044, 0.120, 0.038), HERO_CLAY_PALETTE.bracerLeather, -0.028, 0.132, -0.042, lOpt),
    createHeroClayMesh(new THREE.BoxGeometry(0.044, 0.120, 0.038), HERO_CLAY_PALETTE.bracerLeather, -0.028, 0.132,  0.042, lOpt)
  );
  // 파우치 본체 (살짝 아래로 넓어지는 입체 로우폴리 가방)
  pouchGrp.add(createHeroClayMesh(getHeroPouchBagGeo(), HERO_CLAY_PALETTE.pouchLeather, 0, 0, 0, lOpt));

  // 덮개 플랩 + 측면 파이핑
  const flapTop = createHeroClayMesh(new THREE.BoxGeometry(0.146, 0.052, 0.208), HERO_CLAY_PALETTE.beltLeather, 0.008, 0.092, 0, lOpt);
  const flapFront = createHeroClayMesh(new THREE.BoxGeometry(0.034, 0.125, 0.206), HERO_CLAY_PALETTE.beltLeather, 0.068, 0.038, 0, lOpt);
  flapFront.rotation.z = 0.08;
  const strapTip = createHeroClayMesh(new THREE.BoxGeometry(0.026, 0.068, 0.042), HERO_CLAY_PALETTE.bracerLeather, 0.078, -0.020, 0, { roughness: 0.82, metalness: 0.05, castShadow: false });
  // 금색 잠금장치 (#D4A843)
  const clasp = createHeroClayMesh(new THREE.BoxGeometry(0.028, 0.048, 0.046), HERO_CLAY_PALETTE.broochGold, 0.084, -0.015, 0, bOpt);

  pouchGrp.add(flapTop, flapFront, strapTip, clasp);
  gearGrp.add(pouchGrp);

  return gearGrp;
}

function createHeroBoyArm(isLeft) {
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.285, 1.375, 0.0);

  const pivot = new THREE.Group();
  pivot.rotation.z = side * 0.16;

  // 1) 크림 아이보리 반팔 소매 (#EFE9D8) + 끝단 금색(#C59B43) & 청록(#1F6E7A) 띠 (상단 어깨 돔을 망토 안으로 깊게 수납)
  const shCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.068, 0), HERO_CLAY_PALETTE.tunic, -side * 0.018, -0.032, 0);
  shCap.scale.set(0.88, 0.78, 0.88);
  const sleeve = createHeroClayMesh(new THREE.CylinderGeometry(0.074, 0.098, 0.220, 8), HERO_CLAY_PALETTE.tunic, 0, -0.132, 0);
  const goldBand = createHeroClayMesh(new THREE.CylinderGeometry(0.093, 0.096, 0.028, 8), HERO_CLAY_PALETTE.tunicGold, 0, -0.185, 0, { roughness: 0.78, metalness: 0.10, castShadow: false });
  const tealBand = createHeroClayMesh(new THREE.CylinderGeometry(0.096, 0.101, 0.042, 8), HERO_CLAY_PALETTE.tunicTeal, 0, -0.220, 0, { roughness: 0.86, metalness: 0.03, castShadow: false });
  pivot.add(shCap, sleeve, goldBand, tealBand);

  // 2) 소매 아래 맨팔 + 팔꿈치/손목 피벗 + 손목 가죽 아대 (#633E24) + 로우폴리 손
  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, -0.232, 0);
  lowerArmGrp.rotation.z = -side * 0.08;

  const elbowCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.062, 0), HERO_CLAY_PALETTE.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
  elbowCap.scale.set(0.95, 0.88, 0.95);
  const bareArm = createHeroClayMesh(new THREE.CylinderGeometry(0.072, 0.060, 0.27, 8), HERO_CLAY_PALETTE.skin, 0, -0.135, 0, { roughness: 0.84, metalness: 0.02 });
  const bracer  = createHeroClayMesh(new THREE.CylinderGeometry(0.074, 0.069, 0.086, 8), HERO_CLAY_PALETTE.bracerLeather, 0, -0.195, 0, { roughness: 0.82, metalness: 0.05 });

  const palm    = createHeroClayMesh(new THREE.CylinderGeometry(0.062, 0.058, 0.098, 6), HERO_CLAY_PALETTE.skin, 0, -0.295, 0.008, { roughness: 0.84, metalness: 0.02 });
  palm.scale.set(0.86, 1.0, 1.05);
  const fingers = createHeroClayMesh(new THREE.BoxGeometry(0.078, 0.066, 0.092), HERO_CLAY_PALETTE.skin, -side * 0.012, -0.358, 0.012, { roughness: 0.84, metalness: 0.02 });
  fingers.rotation.z = -side * 0.18;
  const thumb   = createHeroClayMesh(new THREE.BoxGeometry(0.042, 0.068, 0.048), HERO_CLAY_PALETTE.skin, -side * 0.048, -0.305, 0.052, { roughness: 0.84, metalness: 0.02, castShadow: false });
  thumb.rotation.x = 0.26;
  thumb.rotation.z = side * 0.14;

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.318, 0.014);

  const wristPivot = wrapWristPivot(-0.245, [palm, fingers, thumb, gripPoint]);
  lowerArmGrp.add(elbowCap, bareArm, bracer, wristPivot);
  pivot.add(lowerArmGrp);
  armGrp.add(pivot);
  return armGrp;
}

function buildLoftedFootGeo(sections, apexBack, apexFront, shapeFn = null) {
  const cols = 8;
  const rings = sections.map((sp, rIdx) => {
    const arr = [];
    for (let c = 0; c < cols; c++) {
      const th = (c / cols) * Math.PI * 2;
      const sT = Math.sin(th);
      const cT = Math.cos(th);
      let x = -sT * sp.rx;
      let y = (cT >= 0)
        ? ((sp.yBot + sp.yTop) * 0.5 + cT * (sp.yTop - sp.yBot) * 0.52)
        : (sp.yBot + (1 + cT) * 0.008);
      if (shapeFn) {
        const pt = shapeFn(x, y, sp, c, rIdx, sT, cT);
        x = pt[0];
        y = pt[1];
      }
      arr.push([x, y, sp.z]);
    }
    return arr;
  });

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, rings[0][cn], rings[0][c], apexBack);
    pushTriangle(v, rings[sections.length - 1][c], rings[sections.length - 1][cn], apexFront);
  }
  for (let r = 0; r < sections.length - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, rings[r][c], rings[r][cn], rings[r + 1][cn], rings[r + 1][c]);
    }
  }
  return markCachedGeo(buildBufferGeoFromTriangles(v));
}

let _heroFootGeo = null;
function getHeroFootGeo() {
  if (_heroFootGeo) return _heroFootGeo;
  // 예수님·베드로(getZacchaeusFootGeo)와 동일한 5단 경사 로프팅 발 조형 — 앞코가 자연스럽게 낮아져 샌들 끈이 선명히 노출됨
  _heroFootGeo = buildLoftedFootGeo(
    [
      { z: -0.095, rx: 0.056, yBot: -0.044, yTop:  0.036 },
      { z: -0.015, rx: 0.066, yBot: -0.044, yTop:  0.055 },
      { z:  0.052, rx: 0.072, yBot: -0.044, yTop:  0.038 },
      { z:  0.114, rx: 0.076, yBot: -0.044, yTop:  0.013 },
      { z:  0.168, rx: 0.050, yBot: -0.038, yTop: -0.014 }
    ],
    [0, -0.006, -0.108],
    [0, -0.026,  0.184]
  );
  return _heroFootGeo;
}

let _heroSandalSoleGeo = null;
function getHeroSandalSoleGeo() {
  if (_heroSandalSoleGeo) return _heroSandalSoleGeo;
  // 앞코 경사 발(getHeroFootGeo) 윤곽에 정밀 정합되는 라운드 로우폴리 샌들 밑창 (yBot = -0.022 → world y = 0.000)
  _heroSandalSoleGeo = buildLoftedFootGeo(
    [
      { z: -0.116, rx: 0.068, yBot: -0.022, yTop: 0.018 },
      { z: -0.018, rx: 0.065, yBot: -0.022, yTop: 0.018 },
      { z:  0.088, rx: 0.090, yBot: -0.022, yTop: 0.018 },
      { z:  0.156, rx: 0.072, yBot: -0.019, yTop: 0.013 },
      { z:  0.194, rx: 0.042, yBot: -0.012, yTop: 0.006 }
    ],
    [0, 0.000, -0.128],
    [0, -0.002, 0.204],
    (x, _y, sp, _c, _rIdx, _sT, cT) => [x, (cT >= 0) ? sp.yTop : sp.yBot]
  );
  return _heroSandalSoleGeo;
}

// 패스파인더 · 어드벤처러 통합 일체형 운동화 공유 단면 (발바닥 y=0.000 기준, (0, -0.400, 0.048) 배치 시 world minY = 0.000)
const CLUB_SNEAKER_PROFILE = [
  { z: -0.104, rx: 0.064, yTop: 0.128, toeLift: 0.000 },
  { z: -0.036, rx: 0.072, yTop: 0.144, toeLift: 0.000 },
  { z:  0.036, rx: 0.076, yTop: 0.126, toeLift: 0.000 },
  { z:  0.104, rx: 0.082, yTop: 0.098, toeLift: 0.000 },
  { z:  0.156, rx: 0.066, yTop: 0.076, toeLift: 0.001 },
  { z:  0.184, rx: 0.036, yTop: 0.056, toeLift: 0.004 }
];

function buildClubSneakerBandGeo(stations, zBack, zFront, yBotFn, yTopFn, rxPad = 0, wallStyle = 'vertical') {
  const cols = 10;
  const rings = stations.map((sp, rIdx) => {
    const yBot = yBotFn(sp, rIdx);
    const yTop = yTopFn(sp, rIdx);
    const yMid = (yBot + yTop) * 0.5;
    const rx = sp.rx + rxPad;
    const arr = [];
    for (let c = 0; c < cols; c++) {
      const th = (c / cols) * Math.PI * 2;
      const sT = Math.sin(th);
      const cT = Math.cos(th);
      let x = sT * rx;
      let y;
      if (wallStyle === 'cupsole') {
        // 수직 컵솔 측벽: 상하 모서리만 살짝 라운딩하고 측면은 일직선으로 밀착
        y = (cT >= 0.35) ? yTop : ((cT <= -0.35) ? yBot : (yBot + (yTop - yBot) * ((cT + 0.35) / 0.70)));
      } else if (wallStyle === 'upper') {
        // 운동화 갑피: 하단은 미드솔 속으로 수직 삽입, 상단은 부드러운 발등 곡면
        if (cT >= 0) {
          y = yBot + (yTop - yBot) * (0.28 + 0.72 * Math.pow(cT, 0.78));
          const skew = (rIdx === 3 && x > 0) ? 0.003 : 0;
          x += skew;
        } else {
          y = (cT > -0.45) ? (yBot + (yTop - yBot) * 0.28 * (1 + cT / 0.45)) : yBot;
        }
      } else {
        y = yMid + cT * (yTop - yBot) * 0.5;
      }
      arr.push([x, y, sp.z]);
    }
    return arr;
  });

  const firstSp = stations[0];
  const lastSp = stations[stations.length - 1];
  const apexBack = [0, (yBotFn(firstSp, 0) + yTopFn(firstSp, 0)) * 0.5, zBack];
  const apexFront = [0, (yBotFn(lastSp, stations.length - 1) + yTopFn(lastSp, stations.length - 1)) * 0.5, zFront];

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    // x = +sin(th)*rx 기준 외향 법선 와인딩
    pushTriangle(v, apexBack, rings[0][c], rings[0][cn]);
    pushTriangle(v, apexFront, rings[stations.length - 1][cn], rings[stations.length - 1][c]);
  }
  for (let r = 0; r < stations.length - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      pushQuad(v, rings[r][c], rings[r + 1][c], rings[r + 1][cn], rings[r][cn]);
    }
  }
  return markCachedGeo(buildBufferGeoFromTriangles(v));
}

let _clubSneakerOutsoleGeo = null;
function getClubSneakerOutsoleGeo() {
  if (_clubSneakerOutsoleGeo) return _clubSneakerOutsoleGeo;
  _clubSneakerOutsoleGeo = buildClubSneakerBandGeo(
    CLUB_SNEAKER_PROFILE,
    -0.115,
    0.195,
    (sp) => sp.toeLift,
    (sp) => 0.009 + sp.toeLift,
    0.0020,
    'cupsole'
  );
  return _clubSneakerOutsoleGeo;
}

let _clubSneakerUpperGeo = null;
function getClubSneakerUpperGeo() {
  if (_clubSneakerUpperGeo) return _clubSneakerUpperGeo;
  // 하단(y=0.024)이 흰색 미드솔(0.034) 안쪽까지 10mm 깊게 삽입되는 일체형 운동화 갑피
  _clubSneakerUpperGeo = buildClubSneakerBandGeo(
    CLUB_SNEAKER_PROFILE,
    -0.114,
    0.193,
    (sp) => 0.024 + sp.toeLift * 0.5,
    (sp) => sp.yTop,
    0.0,
    'upper'
  );
  return _clubSneakerUpperGeo;
}

let _clubSneakerSoleGeo = null;
function getClubSneakerSoleGeo() {
  if (_clubSneakerSoleGeo) return _clubSneakerSoleGeo;
  // 갑피 외곽을 2.8mm만 감싸는 수직 컵솔 미드솔 (돌출/틈 0%)
  _clubSneakerSoleGeo = buildClubSneakerBandGeo(
    CLUB_SNEAKER_PROFILE,
    -0.115,
    0.195,
    (sp) => 0.007 + sp.toeLift,
    (sp) => 0.034 + sp.toeLift * 0.6,
    0.0028,
    'cupsole'
  );
  return _clubSneakerSoleGeo;
}

let _clubSneakerToeCapGeo = null;
function getClubSneakerToeCapGeo() {
  if (_clubSneakerToeCapGeo) return _clubSneakerToeCapGeo;
  // 미드솔(y=0.008)에서 끊김 없이 곡면으로 이어져 앞코를 감싸는 통합 러버 토범퍼
  const toeStations = [
    { z: 0.122, rx: 0.077, yTop: 0.068, toeLift: 0.000 },
    CLUB_SNEAKER_PROFILE[4],
    CLUB_SNEAKER_PROFILE[5]
  ];
  _clubSneakerToeCapGeo = buildClubSneakerBandGeo(
    toeStations,
    0.114,
    0.196,
    (sp) => 0.008 + sp.toeLift,
    (sp) => sp.yTop + 0.0035,
    0.0038,
    'upper'
  );
  return _clubSneakerToeCapGeo;
}

let _softSlipperUpperGeo = null;
function getSoftSlipperUpperGeo() {
  if (_softSlipperUpperGeo) return _softSlipperUpperGeo;
  // 여성 NPC·소녀용 비정형 5단 로프팅 소프트 로우폴리 단화
  _softSlipperUpperGeo = buildLoftedFootGeo(
    [
      { z: -0.098, rx: 0.060, yBot: -0.044, yTop: 0.040 },
      { z: -0.015, rx: 0.068, yBot: -0.044, yTop: 0.046 },
      { z:  0.054, rx: 0.074, yBot: -0.044, yTop: 0.032 },
      { z:  0.116, rx: 0.076, yBot: -0.044, yTop: 0.012 },
      { z:  0.168, rx: 0.048, yBot: -0.036, yTop: -0.008 }
    ],
    [0, 0.000, -0.110],
    [0, -0.020, 0.186]
  );
  return _softSlipperUpperGeo;
}

function createClubKidLeg(isLeft, cfg) {
  const legGrp = new THREE.Group();
  legGrp.name = isLeft ? 'lLeg' : 'rLeg';
  legGrp.position.set(isLeft ? -0.14 : 0.14, 0.72, 0);

  const shortLeg = createLowPolyMesh(new THREE.CylinderGeometry(0.110, 0.102, 0.22, 8), cfg.shorts, 0, -0.09, 0);
  const thighSkin = createLowPolyMesh(new THREE.CylinderGeometry(0.076, 0.066, 0.20, 8), cfg.skin, 0, -0.23, 0);

  const kneePivot = new THREE.Group();
  kneePivot.name = 'kneePivot';
  kneePivot.position.set(0, -0.32, 0);

  const kneeCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.064, 0), cfg.skin, 0, 0, 0.004, false);
  kneeCap.scale.set(0.96, 0.90, 0.96);
  const shin = createLowPolyMesh(new THREE.CylinderGeometry(0.066, 0.058, 0.24, 8), cfg.skin, 0, -0.11, 0);
  const sock = createLowPolyMesh(new THREE.CylinderGeometry(0.072, 0.066, 0.13, 8), cfg.sock, 0, -0.255, 0, false);
  const sockStripe = createLowPolyMesh(new THREE.CylinderGeometry(0.075, 0.074, 0.020, 8), cfg.shoe, 0, -0.202, 0, false);

  const shoeCollar = createLowPolyMesh(new THREE.TorusGeometry(0.064, 0.015, 5, 10), cfg.shoe, 0, -0.268, 0.002, false);
  shoeCollar.rotation.x = Math.PI * 0.5;
  shoeCollar.scale.set(1.00, 1.12, 0.88);

  const sneakerTongue = createLowPolyMesh(new THREE.BoxGeometry(0.076, 0.058, 0.024), cfg.shoe, 0, -0.278, 0.068, false);
  sneakerTongue.rotation.x = -0.36;

  // 바닥 y = -0.400 단일 기준점 정렬 (0.72 - 0.32 - 0.400 = 0.000)
  const sneakerOutsole = createLowPolyMesh(getClubSneakerOutsoleGeo(), cfg.shoe, 0, -0.400, 0.048, false);
  const sneakerSole    = createLowPolyMesh(getClubSneakerSoleGeo(), cfg.shoeTrim, 0, -0.400, 0.048);
  const sneakerUpper   = createLowPolyMesh(getClubSneakerUpperGeo(), cfg.shoe, 0, -0.400, 0.048);
  const sneakerToeCap  = createLowPolyMesh(getClubSneakerToeCapGeo(), cfg.shoeTrim, 0, -0.400, 0.048, false);

  const lace1 = createLowPolyMesh(getZacchaeusArchStrapGeo(0.066, 0.032, -0.022, 0.020, 0.011), cfg.shoeTrim, 0, -0.296, 0.082, false);
  lace1.rotation.x = 0.30;
  const lace2 = createLowPolyMesh(getZacchaeusArchStrapGeo(0.070, 0.024, -0.022, 0.020, 0.011), cfg.shoeTrim, 0, -0.314, 0.130, false);
  lace2.rotation.x = 0.32;

  const anklePivot = wrapAnklePivot([shoeCollar, sneakerTongue, sneakerOutsole, sneakerSole, sneakerUpper, sneakerToeCap, lace1, lace2]);
  kneePivot.add(kneeCap, shin, sock, sockStripe, anklePivot);
  legGrp.add(shortLeg, thighSkin, kneePivot);
  return legGrp;
}

function createHeroBoyLeg(isLeft) {
  const legGrp = new THREE.Group();
  legGrp.name = isLeft ? 'lLeg' : 'rLeg';
  legGrp.position.set(isLeft ? -0.135 : 0.135, 0.72, 0);

  const skinOpt   = { roughness: 0.84, metalness: 0.02 };
  const strapOpt  = { roughness: 0.76, metalness: 0.06 };
  const soleOpt   = { roughness: 0.88, metalness: 0.04 };
  const buckleOpt = { roughness: 0.42, metalness: 0.26, castShadow: false };

  // 1) 윗다리(허벅지) — 무릎 피벗 상단까지 0.02m 겹쳐 굽혀도 틈이 생기지 않도록 설계
  const thigh = createHeroClayMesh(new THREE.CylinderGeometry(0.078, 0.068, 0.34, 8), HERO_CLAY_PALETTE.skin, 0, -0.17, 0, skinOpt);

  // 2) 무릎 피벗(kneePivot) & 아랫다리/발목 피벗/경사진 발 + 가시성 높은 가죽 끈 샌들 일체 그룹
  const kneePivot = new THREE.Group();
  kneePivot.name = 'kneePivot';
  kneePivot.position.set(0, -0.32, 0);

  const kneeCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.064, 0), HERO_CLAY_PALETTE.skin, 0, 0, 0.004, { ...skinOpt, castShadow: false });
  kneeCap.scale.set(0.96, 0.90, 0.96);
  const shin = createHeroClayMesh(new THREE.CylinderGeometry(0.068, 0.060, 0.31, 8), HERO_CLAY_PALETTE.skin, 0, -0.135, 0, skinOpt);

  // 앞부분이 자연스럽게 경사진 소프트 로우폴리 발 (예수님·베드로 동일 조형)
  const foot = createHeroClayMesh(getHeroFootGeo(), HERO_CLAY_PALETTE.skin, 0, -0.312, 0.048, skinOpt);

  // 2톤 라운드 샌들 밑창 — 하단 바닥이 정확히 world y = 0.000 에 안착! (0.72 - 0.32 - 0.378 - 0.022 = 0.000)
  const sole = createHeroClayMesh(getHeroSandalSoleGeo(), HERO_CLAY_PALETTE.soleLeather, 0, -0.378, 0.048, soleOpt);
  const soleInsole = createHeroClayMesh(getHeroSandalSoleGeo(), HERO_CLAY_PALETTE.beltLeather, 0, -0.361, 0.048, { ...soleOpt, castShadow: false });
  soleInsole.scale.set(0.92, 0.36, 0.94);

  // 경사진 발등 위로 뚜렷하게 도드라지는 짙은 가죽 아치 끈 + T자 발등끈 + 황동 버클
  const foreStrap = createHeroClayMesh(getZacchaeusArchStrapGeo(0.084, 0.030, -0.024, 0.048, 0.017), HERO_CLAY_PALETTE.bracerLeather, 0, -0.326, 0.162, { ...strapOpt, castShadow: false });
  foreStrap.rotation.x = 0.28;
  const midStrap = createHeroClayMesh(getZacchaeusArchStrapGeo(0.080, 0.050, -0.026, 0.050, 0.017), HERO_CLAY_PALETTE.bracerLeather, 0, -0.312, 0.074, { ...strapOpt, castShadow: false });
  midStrap.rotation.x = 0.18;

  const tBridge = createHeroClayMesh(new THREE.CylinderGeometry(0.016, 0.018, 0.104, 6), HERO_CLAY_PALETTE.soleLeather, 0, -0.268, 0.118, { ...strapOpt, castShadow: false });
  tBridge.scale.set(1.22, 1.0, 0.62);
  tBridge.rotation.x = 1.92;
  const instepRiser = createHeroClayMesh(new THREE.CylinderGeometry(0.015, 0.016, 0.068, 6), HERO_CLAY_PALETTE.soleLeather, 0, -0.244, 0.058, { ...strapOpt, castShadow: false });
  instepRiser.scale.set(1.16, 1.0, 0.60);
  instepRiser.rotation.x = -0.58;
  const instepBuckle = createHeroClayMesh(new THREE.OctahedronGeometry(0.018, 0), HERO_CLAY_PALETTE.buckleGold, 0, -0.244, 0.074, buckleOpt);
  instepBuckle.scale.set(1.18, 0.72, 0.88);

  // 뒤꿈치를 둥글게 감싸는 가죽 힐컵 + 좌·우 뒤꿈치-발목 측면 지지 스트랩
  const heelStrap = createHeroClayMesh(
    new THREE.CylinderGeometry(0.072, 0.076, 0.064, 10, 1, false, Math.PI * 0.56, Math.PI * 0.88),
    HERO_CLAY_PALETTE.bracerLeather, 0, -0.326, -0.040, { ...strapOpt, castShadow: false }
  );
  const sideStayL = createHeroClayMesh(new THREE.CylinderGeometry(0.012, 0.014, 0.108, 6), HERO_CLAY_PALETTE.soleLeather, -0.068, -0.280, -0.018, { ...strapOpt, castShadow: false });
  sideStayL.rotation.set(0.32, 0, -0.10);
  const sideStayR = createHeroClayMesh(new THREE.CylinderGeometry(0.012, 0.014, 0.108, 6), HERO_CLAY_PALETTE.soleLeather,  0.068, -0.280, -0.018, { ...strapOpt, castShadow: false });
  sideStayR.rotation.set(0.32, 0,  0.10);

  const anklePivot = wrapAnklePivot([
    foot, sole, soleInsole,
    foreStrap, midStrap, tBridge, instepRiser, instepBuckle,
    heelStrap, sideStayL, sideStayR
  ]);

  // 실제 발목 커프 + 종아리 하부 타이 밴드 + 바깥쪽 매듭 + 360° X자 교차 가죽 끈 (짙은 가죽 대비)
  const ankleCuff = createHeroClayMesh(new THREE.CylinderGeometry(0.071, 0.070, 0.030, 10), HERO_CLAY_PALETTE.bracerLeather, 0, -0.242, 0, strapOpt);
  const calfTieBand = createHeroClayMesh(new THREE.CylinderGeometry(0.074, 0.072, 0.026, 10), HERO_CLAY_PALETTE.bracerLeather, 0, -0.158, 0, strapOpt);
  const outerSide = isLeft ? -1 : 1;
  const calfKnot = createHeroClayMesh(new THREE.DodecahedronGeometry(0.018, 0), HERO_CLAY_PALETTE.soleLeather, outerSide * 0.075, -0.158, 0.008, { ...strapOpt, castShadow: false });
  calfKnot.scale.set(0.85, 0.95, 1.15);

  const crossLaceA = createHeroClayMesh(new THREE.TorusGeometry(0.071, 0.011, 5, 12), HERO_CLAY_PALETTE.soleLeather, 0, -0.200, 0, { ...strapOpt, castShadow: false });
  crossLaceA.rotation.set(Math.PI * 0.5, 0,  0.50);
  crossLaceA.scale.set(1.05, 1.0, 1.07);
  const crossLaceB = createHeroClayMesh(new THREE.TorusGeometry(0.071, 0.011, 5, 12), HERO_CLAY_PALETTE.soleLeather, 0, -0.200, 0, { ...strapOpt, castShadow: false });
  crossLaceB.rotation.set(Math.PI * 0.5, 0, -0.50);
  crossLaceB.scale.set(1.05, 1.0, 1.07);

  kneePivot.add(
    kneeCap, shin, anklePivot,
    ankleCuff, calfTieBand, calfKnot, crossLaceA, crossLaceB
  );
  legGrp.add(thigh, kneePivot);
  return legGrp;
}

// =========================================================================
// [삭개오 턴어라운드 전용 조형 파츠]
// - 정밀 비율(전체 신장 ~2.22m 리그)로 조형 후 uniform scale 0.66 으로 매우 작은 키 구현!
// =========================================================================
let _zacBeardGeo = null;
function getZacchaeusBeardGeo() {
  if (_zacBeardGeo) return _zacBeardGeo;
  const rows = 4;
  const segs = 12;
  const maxPhi = Math.PI * 0.56;
  const outerGrid = [];
  const innerGrid = [];

  for (let r = 0; r < rows; r++) {
    const oRow = [];
    const iRow = [];
    for (let c = 0; c <= segs; c++) {
      const u = (c / segs) * 2 - 1;
      const absU = Math.abs(u);
      const phi = u * maxPhi;
      const centerW = Math.cos(u * Math.PI * 0.5);

      let y, rx, rz, zBoost;
      if (r === 0) {
        // 입 아래 ~ 양볼 구레나룻 연결 상단
        y = -0.158 + absU * absU * 0.148;
        rx = 0.278;
        rz = 0.252;
        zBoost = 0.018 * centerW;
      } else if (r === 1) {
        // 턱선 외곽 볼륨
        y = -0.208 + absU * absU * 0.068;
        rx = 0.256;
        rz = 0.238;
        zBoost = 0.028 * centerW;
      } else if (r === 2) {
        // 부드러운 둥근 턱수염 하단
        y = -0.274 + absU * absU * 0.088;
        rx = 0.172;
        rz = 0.194;
        zBoost = 0.030 * centerW;
      } else {
        // 턱밑 내측 수납 마감
        y = -0.232 + absU * absU * 0.042;
        rx = 0.100;
        rz = 0.120;
        zBoost = -0.015;
      }

      const ox = Math.sin(phi) * rx;
      const oz = Math.cos(phi) * rz + zBoost;
      const ix = ox * 0.78;
      const iz = oz * 0.78 - 0.014;
      oRow.push([ox, y, oz]);
      iRow.push([ix, y + 0.008, iz]);
    }
    outerGrid.push(oRow);
    innerGrid.push(iRow);
  }

  const v = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < segs; c++) {
      pushQuad(v, outerGrid[r][c], outerGrid[r + 1][c], outerGrid[r + 1][c + 1], outerGrid[r][c + 1]);
      pushQuad(v, innerGrid[r][c], innerGrid[r][c + 1], innerGrid[r + 1][c + 1], innerGrid[r + 1][c]);
    }
  }
  for (let c = 0; c < segs; c++) {
    pushQuad(v, innerGrid[0][c], outerGrid[0][c], outerGrid[0][c + 1], innerGrid[0][c + 1]);
  }
  for (let r = 0; r < rows - 1; r++) {
    pushQuad(v, innerGrid[r][0], innerGrid[r + 1][0], outerGrid[r + 1][0], outerGrid[r][0]);
    pushQuad(v, outerGrid[r][segs], outerGrid[r + 1][segs], innerGrid[r + 1][segs], innerGrid[r][segs]);
  }

  _zacBeardGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _zacBeardGeo;
}

function createZacchaeusBeardGroup() {
  const zp = ZACCHAEUS_CLAY_PALETTE;
  const grp = new THREE.Group();
  grp.name = 'zacBeard';
  const jawMesh = createHeroClayMesh(getZacchaeusBeardGeo(), zp.beard, 0, 0, 0, { roughness: 0.88, metalness: 0.02 });
  const stL = createHeroClayMesh(getSoftStacheWingGeo(true),  zp.beard, -0.048, -0.102, 0.248, { roughness: 0.88, metalness: 0.02, castShadow: false });
  const stR = createHeroClayMesh(getSoftStacheWingGeo(false), zp.beard,  0.048, -0.102, 0.248, { roughness: 0.88, metalness: 0.02, castShadow: false });
  const underLip = createHeroClayMesh(new THREE.OctahedronGeometry(0.026, 0), zp.beard, 0, -0.168, 0.244, { roughness: 0.88, metalness: 0.02, castShadow: false });
  underLip.scale.set(1.15, 0.85, 0.72);
  grp.add(jawMesh, stL, stR, underLip);
  return grp;
}

function createZacchaeusHairGroup() {
  const zp = ZACCHAEUS_CLAY_PALETTE;
  const hairGrp = new THREE.Group();
  hairGrp.name = 'zacHair';
  const hOpt = { roughness: 0.88, metalness: 0.03 };
  hairGrp.add(createHeroClayMesh(getHeroBoyHairCapGeo(), zp.hair, 0, 0, 0, hOpt));

  const spikeGeo = getHeroHairSpikeGeo();
  const bangGeo  = getHeroBangChunkGeo();
  const sideGeo  = getHeroSideburnGeo();
  const addMesh = (geo, x, y, z, sx, sy, sz, rx, ry, rz, shadow = true) => {
    const m = createHeroClayMesh(geo, zp.hair, x, y, z, { roughness: 0.88, metalness: 0.03, castShadow: shadow });
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    hairGrp.add(m);
  };

  // 이마 위로 부드럽게 흐르는 턴어라운드 갈색 헝클어진 앞머리 5가닥
  addMesh(bangGeo, -0.220, 0.265, 0.195, 0.135, 0.185, 0.088, -0.24,  0.42, -0.16);
  addMesh(bangGeo, -0.115, 0.295, 0.214, 0.160, 0.190, 0.092, -0.32,  0.18,  0.28);
  addMesh(bangGeo,  0.005, 0.304, 0.218, 0.178, 0.202, 0.098, -0.34, -0.02,  0.22);
  addMesh(bangGeo,  0.128, 0.292, 0.212, 0.168, 0.192, 0.096, -0.30, -0.24,  0.18);
  addMesh(bangGeo,  0.218, 0.270, 0.185, 0.145, 0.195, 0.096, -0.24, -0.44,  0.14);

  // 정수리·상부 다면체 볼륨
  addMesh(spikeGeo, -0.072, 0.312,  0.020, 0.240, 0.105, 0.210,  0.08,  0.24,  0.26);
  addMesh(spikeGeo,  0.078, 0.310, -0.020, 0.235, 0.105, 0.205, -0.12, -0.22, -0.24);
  addMesh(spikeGeo,  0.000, 0.302, -0.125, 0.245, 0.105, 0.195, -0.50,  0.00,  0.00);

  // 뒤통수 & 목덜미 모발
  addMesh(bangGeo, -0.135, 0.245, -0.275, 0.185, 0.215, 0.095,  0.22,  0.38, -0.10);
  addMesh(bangGeo,  0.000, 0.255, -0.292, 0.205, 0.225, 0.100,  0.22,  0.00,  0.00);
  addMesh(bangGeo,  0.135, 0.245, -0.275, 0.185, 0.215, 0.095,  0.22, -0.38,  0.10);
  addMesh(bangGeo, -0.165, 0.055, -0.288, 0.148, 0.190, 0.084, -0.44,  0.42, -0.08, false);
  addMesh(bangGeo, -0.058, 0.048, -0.314, 0.160, 0.198, 0.088, -0.46,  0.14, -0.03, false);
  addMesh(bangGeo,  0.058, 0.048, -0.314, 0.160, 0.198, 0.088, -0.46, -0.14,  0.03, false);
  addMesh(bangGeo,  0.165, 0.055, -0.288, 0.148, 0.190, 0.084, -0.44, -0.42,  0.08, false);

  // 구레나룻 (턱수염과 자연스럽게 연결)
  addMesh(sideGeo, -0.280, 0.035, 0.056, 1.00, 1.04, 1.00, 0.02, 0.0,  0.03, false);
  addMesh(sideGeo,  0.280, 0.035, 0.056, 1.00, 1.04, 1.00, 0.02, 0.0, -0.03, false);
  return hairGrp;
}

let _zacBeltTailGeoLong = null;
let _zacBeltTailGeoShort = null;
function getZacchaeusBeltTailGeo(len = 0.31, topW = 0.044, botW = 0.058, thick = 0.024) {
  const isLong = len > 0.26;
  if (isLong && _zacBeltTailGeoLong) return _zacBeltTailGeoLong;
  if (!isLong && _zacBeltTailGeoShort) return _zacBeltTailGeoShort;

  const hT = thick * 0.5;
  const rows = [
    { y:  0.00,      w: topW * 0.45, zOff: 0.000 },
    { y: -len * 0.42, w: (topW + botW) * 0.25, zOff: 0.012 },
    { y: -len * 0.86, w: botW * 0.52, zOff: 0.024 }
  ];
  const rings = rows.map(r => [
    [-r.w, r.y,  hT + r.zOff],
    [-r.w, r.y, -hT + r.zOff],
    [ r.w, r.y, -hT + r.zOff],
    [ r.w, r.y,  hT + r.zOff]
  ]);
  const tip = [0.006, -len, 0.026];
  const topC = [0, 0.01, 0];
  const v = [];
  for (let c = 0; c < 4; c++) {
    const cn = (c + 1) % 4;
    pushTriangle(v, topC, rings[0][c], rings[0][cn]);
    pushQuad(v, rings[0][c], rings[1][c], rings[1][cn], rings[0][cn]);
    pushQuad(v, rings[1][c], rings[2][c], rings[2][cn], rings[1][cn]);
    pushTriangle(v, rings[2][c], tip, rings[2][cn]);
  }
  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  if (isLong) _zacBeltTailGeoLong = geo;
  else _zacBeltTailGeoShort = geo;
  return geo;
}

function createZacchaeusGearGroup() {
  const zp = ZACCHAEUS_CLAY_PALETTE;
  const gearGrp = new THREE.Group();
  gearGrp.name = 'zacGear';

  // 1) 갈색 가죽 허리띠
  gearGrp.add(createHeroClayMesh(getHeroBeltGeo(), zp.belt, 0, 0, 0, { roughness: 0.80, metalness: 0.05 }));

  // 2) 앞-왼쪽 입체 매듭 + 자연스럽게 휘어 내려오는 다면체 벨트 끈 2갈래
  const knot = createHeroClayMesh(new THREE.DodecahedronGeometry(0.054, 0), zp.belt, 0.105, 1.048, 0.212, { roughness: 0.80, metalness: 0.05, castShadow: false });
  knot.scale.set(1.08, 1.16, 0.86);
  const tailLong = createHeroClayMesh(getZacchaeusBeltTailGeo(0.32, 0.044, 0.058, 0.022), zp.belt, 0.094, 1.032, 0.212, { roughness: 0.82, metalness: 0.04, castShadow: false });
  tailLong.rotation.set(-0.15, 0.16, -0.05);
  const tailShort = createHeroClayMesh(getZacchaeusBeltTailGeo(0.22, 0.040, 0.052, 0.020), zp.pouchFlap, 0.136, 1.035, 0.204, { roughness: 0.82, metalness: 0.04, castShadow: false });
  tailShort.rotation.set(-0.16, 0.34, 0.14);
  gearGrp.add(knot, tailLong, tailShort);

  // 3) 왼쪽 허리춤(+X) 라운드 플랩 가죽 돈주머니 (황동 단추 포함)
  const pouchGrp = new THREE.Group();
  pouchGrp.position.set(0.305, 0.892, 0.055);
  pouchGrp.rotation.set(0.04, 0.24, 0.12);
  const lOpt = { roughness: 0.80, metalness: 0.05 };
  const flapCap = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.094, 0.128, 7), zp.pouchFlap, 0.016, 0.068, 0, lOpt);
  flapCap.scale.set(0.95, 0.85, 1.15);
  const pouchBtn = createHeroClayMesh(new THREE.CylinderGeometry(0.022, 0.024, 0.022, 6), zp.pouchStud, 0.088, -0.008, 0, { roughness: 0.45, metalness: 0.22, castShadow: false });
  pouchBtn.rotation.z = Math.PI / 2;
  pouchGrp.add(
    createHeroClayMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.118, 5), zp.bracer, -0.028, 0.130, -0.040, lOpt),
    createHeroClayMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.118, 5), zp.bracer, -0.028, 0.130,  0.040, lOpt),
    createHeroClayMesh(getHeroPouchBagGeo(), zp.pouch, 0, 0, 0, lOpt),
    flapCap,
    pouchBtn
  );
  gearGrp.add(pouchGrp);
  return gearGrp;
}

let _zacFingersGeoL = null;
let _zacFingersGeoR = null;
function getZacchaeusFingersGeo(isLeft) {
  if (isLeft && _zacFingersGeoL) return _zacFingersGeoL;
  if (!isLeft && _zacFingersGeoR) return _zacFingersGeoR;

  const side = isLeft ? -1 : 1;
  const rows = [
    { y:  0.000, rx: 0.042, rz: 0.050, cx: 0.000,         cz: 0.000 },
    { y: -0.042, rx: 0.036, rz: 0.042, cx: -side * 0.006, cz: 0.005 },
    { y: -0.078, rx: 0.024, rz: 0.028, cx: -side * 0.012, cz: 0.008 }
  ];
  const cols = 6;
  const rings = rows.map(r => {
    const arr = [];
    for (let c = 0; c < cols; c++) {
      const phi = (c / cols) * Math.PI * 2;
      arr.push([r.cx + Math.sin(phi) * r.rx, r.y, r.cz + Math.cos(phi) * r.rz]);
    }
    return arr;
  });
  const topC = [0, 0.008, 0];
  const botC = [-side * 0.014, -0.090, 0.009];
  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, topC, rings[0][c], rings[0][cn]);
    pushQuad(v, rings[0][c], rings[1][c], rings[1][cn], rings[0][cn]);
    pushQuad(v, rings[1][c], rings[2][c], rings[2][cn], rings[1][cn]);
    pushTriangle(v, rings[2][c], botC, rings[2][cn]);
  }
  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  if (isLeft) _zacFingersGeoL = geo;
  else _zacFingersGeoR = geo;
  return geo;
}

function createZacchaeusArm(isLeft) {
  const zp = ZACCHAEUS_CLAY_PALETTE;
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.285, 1.375, 0.0);

  const pivot = new THREE.Group();
  pivot.rotation.z = side * 0.16;

  // 크림색 단색 반팔 소매 (#ECE3CD) + 소매 끝 얇은 입체 테두리
  const shCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.068, 0), zp.tunic, -side * 0.018, -0.032, 0);
  shCap.scale.set(0.88, 0.78, 0.88);
  const sleeve = createHeroClayMesh(new THREE.CylinderGeometry(0.074, 0.098, 0.220, 8), zp.tunic, 0, -0.132, 0);
  const cuffTrim = createHeroClayMesh(new THREE.CylinderGeometry(0.095, 0.100, 0.022, 8), zp.tunicTrim, 0, -0.232, 0, { roughness: 0.86, metalness: 0.02, castShadow: false });
  pivot.add(shCap, sleeve, cuffTrim);

  // 맨팔 + 테두리가 살아있는 가죽 아대 + 경사/윤곽 손가락·엄지
  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, -0.232, 0);
  lowerArmGrp.rotation.z = -side * 0.08;

  const elbowCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.062, 0), zp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
  elbowCap.scale.set(0.95, 0.88, 0.95);
  const bareArm = createHeroClayMesh(new THREE.CylinderGeometry(0.072, 0.058, 0.27, 8), zp.skin, 0, -0.135, 0, { roughness: 0.84, metalness: 0.02 });
  const bracer  = createHeroClayMesh(new THREE.CylinderGeometry(0.074, 0.068, 0.088, 8), zp.bracer, 0, -0.195, 0, { roughness: 0.82, metalness: 0.05 });
  const brTop   = createHeroClayMesh(new THREE.CylinderGeometry(0.076, 0.075, 0.016, 8), zp.bracerTrim, 0, -0.152, 0, { roughness: 0.82, metalness: 0.05, castShadow: false });
  const brBot   = createHeroClayMesh(new THREE.CylinderGeometry(0.070, 0.069, 0.016, 8), zp.bracerTrim, 0, -0.236, 0, { roughness: 0.82, metalness: 0.05, castShadow: false });

  const palm    = createHeroClayMesh(new THREE.CylinderGeometry(0.060, 0.054, 0.092, 6), zp.skin, 0, -0.292, 0.008, { roughness: 0.84, metalness: 0.02 });
  palm.scale.set(0.84, 1.0, 1.04);
  const fingers = createHeroClayMesh(getZacchaeusFingersGeo(isLeft), zp.skin, 0, -0.326, 0.010, { roughness: 0.84, metalness: 0.02 });
  const thumb   = createHeroClayMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.068, 6), zp.skin, -side * 0.046, -0.304, 0.050, { roughness: 0.84, metalness: 0.02, castShadow: false });
  thumb.rotation.x = 0.28;
  thumb.rotation.z = side * 0.16;

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.312, 0.012);

  const wristPivot = wrapWristPivot(-0.245, [palm, fingers, thumb, gripPoint]);
  lowerArmGrp.add(elbowCap, bareArm, bracer, brTop, brBot, wristPivot);
  pivot.add(lowerArmGrp);
  armGrp.add(pivot);
  return armGrp;
}

// =========================================================================
// [소프트 로우폴리 발 & 샌들 조형]
// - 발등에서 발가락으로 자연스럽게 경사지며 좁아지는 다면체 발 + 윤곽 맞춤 밑창·아치형 가죽 끈
// =========================================================================
let _zacFootGeo = null;
function getZacchaeusFootGeo() {
  if (_zacFootGeo) return _zacFootGeo;
  _zacFootGeo = buildLoftedFootGeo(
    [
      { z: -0.095, rx: 0.056, yBot: -0.044, yTop:  0.036 },
      { z: -0.015, rx: 0.066, yBot: -0.044, yTop:  0.056 },
      { z:  0.052, rx: 0.072, yBot: -0.044, yTop:  0.040 },
      { z:  0.114, rx: 0.076, yBot: -0.044, yTop:  0.015 },
      { z:  0.168, rx: 0.050, yBot: -0.038, yTop: -0.012 }
    ],
    [0, -0.006, -0.108],
    [0, -0.026,  0.184]
  );
  return _zacFootGeo;
}

let _zacSandalSoleGeo = null;
function getZacchaeusSandalSoleGeo() {
  if (_zacSandalSoleGeo) return _zacSandalSoleGeo;
  _zacSandalSoleGeo = buildLoftedFootGeo(
    [
      { z: -0.116, rx: 0.068, yBot: -0.022, yTop: 0.018 },
      { z: -0.018, rx: 0.065, yBot: -0.022, yTop: 0.018 },
      { z:  0.088, rx: 0.090, yBot: -0.022, yTop: 0.018 },
      { z:  0.156, rx: 0.072, yBot: -0.019, yTop: 0.013 },
      { z:  0.194, rx: 0.042, yBot: -0.012, yTop: 0.006 }
    ],
    [0, 0.000, -0.128],
    [0, -0.002, 0.204],
    (x, _y, sp, _c, _rIdx, _sT, cT) => [x, (cT >= 0) ? sp.yTop : sp.yBot]
  );
  return _zacSandalSoleGeo;
}

const _zacArchStrapGeoCache = {};
function getZacchaeusArchStrapGeo(halfW = 0.080, archH = 0.036, sideDrop = -0.024, depthZ = 0.046, thick = 0.014) {
  const key = `${halfW}_${archH}_${sideDrop}_${depthZ}_${thick}`;
  if (_zacArchStrapGeoCache[key]) return _zacArchStrapGeoCache[key];

  const xs = [-halfW, -halfW * 0.54, 0, halfW * 0.54, halfW];
  const ys = [sideDrop, archH * 0.68, archH, archH * 0.68, sideDrop];
  const hZ = depthZ * 0.5;
  const outF = [], outB = [], inF = [], inB = [];

  for (let i = 0; i < xs.length; i++) {
    const t = i / (xs.length - 1);
    const nx = (t - 0.5) * 0.72;
    const ny = 1.0 - Math.abs(t - 0.5) * 0.55;
    const nLen = Math.hypot(nx, ny) || 1;
    const ox = (nx / nLen) * thick;
    const oy = (ny / nLen) * thick;
    outF.push([xs[i] + ox, ys[i] + oy,  hZ]);
    outB.push([xs[i] + ox, ys[i] + oy, -hZ]);
    inF.push( [xs[i],      ys[i],       hZ]);
    inB.push( [xs[i],      ys[i],      -hZ]);
  }

  const v = [];
  for (let i = 0; i < xs.length - 1; i++) {
    pushQuad(v, outB[i], outF[i], outF[i + 1], outB[i + 1]); // 상부 아치 외면
    pushQuad(v, inF[i],  inB[i],  inB[i + 1],  inF[i + 1]);  // 하부 아치 내면
    pushQuad(v, outF[i], inF[i],  inF[i + 1],  outF[i + 1]); // 전면 두께
    pushQuad(v, inB[i],  outB[i], outB[i + 1], inB[i + 1]);  // 후면 두께
  }
  pushQuad(v, outB[0], inB[0], inF[0], outF[0]);
  const last = xs.length - 1;
  pushQuad(v, outF[last], inF[last], inB[last], outB[last]);

  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _zacArchStrapGeoCache[key] = geo;
  return geo;
}

function createZacchaeusLeg(isLeft) {
  const zp = ZACCHAEUS_CLAY_PALETTE;
  const legGrp = new THREE.Group();
  legGrp.name = isLeft ? 'lLeg' : 'rLeg';
  legGrp.position.set(isLeft ? -0.135 : 0.135, 0.72, 0);

  const skinOpt  = { roughness: 0.84, metalness: 0.02 };
  const strapOpt = { roughness: 0.80, metalness: 0.05 };
  const soleOpt  = { roughness: 0.88, metalness: 0.04 };

  const thigh = createHeroClayMesh(new THREE.CylinderGeometry(0.078, 0.068, 0.34, 8), zp.skin, 0, -0.17, 0, skinOpt);
  const kneePivot = new THREE.Group();
  kneePivot.name = 'kneePivot';
  kneePivot.position.set(0, -0.32, 0);

  const kneeCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.064, 0), zp.skin, 0, 0, 0.004, { ...skinOpt, castShadow: false });
  kneeCap.scale.set(0.96, 0.90, 0.96);
  const shin       = createHeroClayMesh(new THREE.CylinderGeometry(0.068, 0.060, 0.31, 8), zp.skin, 0, -0.135, 0, skinOpt);
  const ankleStrap = createHeroClayMesh(new THREE.CylinderGeometry(0.073, 0.070, 0.064, 8), zp.sandalStrap, 0, -0.138, 0, strapOpt);

  // 경사진 발끝(y=-0.312)과 윤곽이 딱 맞는 아담한 소프트 로우폴리 밑창 (bottom: 0.72 - 0.32 - 0.378 - 0.022 = 0.000)
  const foot       = createHeroClayMesh(getZacchaeusFootGeo(), zp.skin, 0, -0.312, 0.048, skinOpt);
  const sole       = createHeroClayMesh(getZacchaeusSandalSoleGeo(), zp.sandalSole, 0, -0.378, 0.048, soleOpt);

  // 발등 경사에 맞춘 곡면 가죽 스트랩
  const foreStrap  = createHeroClayMesh(getZacchaeusArchStrapGeo(0.082, 0.022, -0.022, 0.044, 0.015), zp.sandalStrap, 0, -0.332, 0.168, { ...strapOpt, castShadow: false });
  foreStrap.rotation.x = 0.24;
  const midStrap   = createHeroClayMesh(getZacchaeusArchStrapGeo(0.074, 0.044, -0.024, 0.046, 0.015), zp.sandalStrap, 0, -0.312, 0.068, { ...strapOpt, castShadow: false });
  midStrap.rotation.x = 0.14;
  const tBridge    = createHeroClayMesh(new THREE.CylinderGeometry(0.015, 0.018, 0.135, 5), zp.sandalStrap, 0, -0.258, 0.078, { ...strapOpt, castShadow: false });
  tBridge.rotation.x = 0.42;
  const heelStrap  = createHeroClayMesh(new THREE.CylinderGeometry(0.070, 0.074, 0.068, 8, 1, false, Math.PI * 0.55, Math.PI * 0.90), zp.sandalStrap, 0, -0.326, -0.040, { ...strapOpt, castShadow: false });

  const anklePivot = wrapAnklePivot([foot, sole, foreStrap, midStrap, tBridge, heelStrap]);
  kneePivot.add(kneeCap, shin, ankleStrap, anklePivot);
  legGrp.add(thigh, kneePivot);
  return legGrp;
}

// =========================================================================
// [신규 제자 3인 턴어라운드 조형 파츠: 베드로(peter) · 야고보(james) · 요한(john)]
// - 소프트 로우 폴리곤(매트 클레이 다면체) + 다관절(kneePivot · elbowPivot · head) 부드러운 애니메이션 지원
// - 왼쪽 어깨 → 오른쪽 허리로 드리워진 주름 대각선 숄 + 숄 위 허리띠 매듭 + 나팔 소매 + 주름 A라인 로브
// =========================================================================
const TURNAROUND_DISCIPLE_PALETTES = {
  peter: {
    robe: '#46768e', robeShade: '#396378',
    sash: '#b26c2d', sashFold: '#955620',
    belt: '#5b3b24', beltKnot: '#6d482d',
    hair: '#533522', beard: '#482d1c',
    skin: '#f0c4a0', eye: '#231b16', brow: '#4d311f', mouth: '#b87d63',
    sandal: '#5a3921', sandalSole: '#3f2616',
    hairStyle: 'short', hasBeard: true
  },
  james: {
    robe: '#7c8f52', robeShade: '#687942',
    sash: '#e2d3b3', sashFold: '#c9b793',
    belt: '#5b3b24', beltKnot: '#6d482d',
    hair: '#6b4328', beard: '#58351e',
    skin: '#f0c4a0', eye: '#231b16', brow: '#5b3820', mouth: '#b87d63',
    sandal: '#5a3921', sandalSole: '#3f2616',
    hairStyle: 'long_wavy', hasBeard: true
  },
  john: {
    robe: '#b35a40', robeShade: '#984932',
    sash: '#e8ddc4', sashFold: '#d1c2a3',
    belt: '#5b3b24', beltKnot: '#6d482d',
    hair: '#8c5e3a', beard: null,
    skin: '#f2c9a6', eye: '#231b16', brow: '#784e2e', mouth: '#bd8168',
    sandal: '#5a3921', sandalSole: '#3f2616',
    hairStyle: 'long_wavy', hasBeard: false
  },
  jesus: {
    robe: '#eceae6', robeShade: '#dad6cf',
    sash: '#c9382c', sashFold: '#a82b21',
    belt: '#7c5638', beltKnot: '#66452c',
    hair: '#5a3824', hairShade: '#492c1b', beard: '#523320',
    skin: '#f0c4a0', eye: '#231b16', brow: '#523320', mouth: '#c08065',
    sandal: '#664026', sandalSole: '#452a19',
    hairStyle: 'jesus_long_wavy', hasBeard: true, sashOverBelt: true
  }
};

let _turnaroundWavyHairShellGeo = null;
function getTurnaroundWavyHairShellGeo() {
  if (_turnaroundWavyHairShellGeo) return _turnaroundWavyHairShellGeo;
  const cols = 14;
  const phis = [];
  for (let c = 0; c < cols; c++) phis.push((c / cols) * Math.PI * 2);

  // getHeroBoyHeadGeo (ear x ≈ ±0.282, y ∈ [-0.26, +0.30])에 빈틈없이 맞춘 어깨길이 5:5 웨이브 다면체 헤어
  const apexOut = [0, 0.372, -0.020];
  const apexIn  = [0, 0.270, -0.014];
  const rowSpecs = [
    null,
    { y:  0.308, rx: 0.278, rz: 0.274, cz: -0.016 },
    { y:  0.195, rx: 0.336, rz: 0.324, cz: -0.018 },
    { y:  0.045, rx: 0.354, rz: 0.340, cz: -0.022 },
    { y: -0.105, rx: 0.366, rz: 0.346, cz: -0.028 },
    { y: -0.235, rx: 0.356, rz: 0.330, cz: -0.032 },
    { y: -0.325, rx: 0.320, rz: 0.296, cz: -0.036 }
  ];

  const P_out = [null];
  const P_in  = [null];
  for (let r = 1; r <= 6; r++) {
    const sp = rowSpecs[r];
    const oRow = [];
    const iRow = [];
    for (let c = 0; c < cols; c++) {
      const phi = phis[c];
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const isFrontOpen = (c === 0 || c === 1 || c === 13);
      const isSideEdge  = (c === 2 || c === 12);

      const wave = (r >= 3) ? Math.sin(r * 1.55 + Math.abs(phi) * 2.2) * 0.020 : 0;
      const partDip = (r <= 2 && c === 0) ? -0.024 : 0;
      const swell = (r === 1 && (c === 1 || c === 2 || c === 12 || c === 13)) ? 0.020 : 0;

      let ox = sinP * (sp.rx + wave + swell);
      let oz = cosP * (sp.rz + wave * 0.75) + sp.cz;
      let oy = sp.y + partDip + swell * 0.45;

      if (r === 2) {
        if (c === 0) { oy = 0.214; oz = 0.268; }
        else if (c === 1 || c === 13) { oy = 0.194; oz = 0.270; }
        else if (isSideEdge) { oy = 0.148; ox = Math.sign(sinP) * 0.308; oz = 0.215; }
      } else if (r >= 3 && isSideEdge) {
        // 귀가 자연스럽게 살짝 보이도록 r=3~4 옆머리 라인을 귀 뒤쪽으로 살짝 감싸며 아래로 풍성하게 떨어짐
        const sideW = (r === 3) ? 0.312 : (r === 4 ? 0.340 : (r === 5 ? 0.346 : 0.304));
        ox = Math.sign(sinP) * sideW;
        oz = (r === 3 ? 0.115 : (r === 4 ? 0.092 : (r === 5 ? 0.105 : 0.088)));
      }
      if (r === 6 && !isFrontOpen) {
        oy += Math.sin(phi * 5.0) * 0.024;
      }

      const th = (r === 6) ? 0.026 : 0.044;
      const dXZ = Math.hypot(ox, oz - sp.cz) || 1;
      const ix = ox - (ox / dXZ) * th;
      const iz = oz - ((oz - sp.cz) / dXZ) * th;
      const iy = (r === 1) ? oy - 0.042 : oy;

      oRow.push([ox, oy, oz]);
      iRow.push([ix, iy, iz]);
    }
    P_out.push(oRow);
    P_in.push(iRow);
  }

  const v = [];
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushTriangle(v, apexOut, P_out[1][c], P_out[1][cn]);
    pushTriangle(v, apexIn,  P_in[1][cn], P_in[1][c]);
  }
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    pushQuad(v, P_out[1][c], P_out[2][c], P_out[2][cn], P_out[1][cn]);
    pushQuad(v, P_in[1][c],  P_in[1][cn], P_in[2][cn],  P_in[2][c]);
  }
  for (let r = 2; r <= 5; r++) {
    for (let c = 2; c <= 11; c++) {
      const cn = c + 1;
      pushQuad(v, P_out[r][c], P_out[r + 1][c], P_out[r + 1][cn], P_out[r][cn]);
      pushQuad(v, P_in[r][c],  P_in[r][cn],     P_in[r + 1][cn],  P_in[r + 1][c]);
    }
  }
  const browCols = [12, 13, 0, 1];
  for (let i = 0; i < browCols.length; i++) {
    const c = browCols[i], cn = (c + 1) % cols;
    pushQuad(v, P_out[2][c], P_in[2][c], P_in[2][cn], P_out[2][cn]);
  }
  for (let r = 2; r < 6; r++) {
    pushQuad(v, P_out[r][2],  P_in[r][2],      P_in[r + 1][2],  P_out[r + 1][2]);
    pushQuad(v, P_out[r][12], P_out[r + 1][12], P_in[r + 1][12], P_in[r][12]);
  }
  for (let c = 2; c <= 11; c++) {
    const cn = c + 1;
    pushQuad(v, P_out[6][c], P_in[6][c], P_in[6][cn], P_out[6][cn]);
  }

  _turnaroundWavyHairShellGeo = markCachedGeo(buildBufferGeoFromTriangles(v));
  return _turnaroundWavyHairShellGeo;
}

function createTurnaroundDiscipleHairGroup(pal) {
  const hairGrp = new THREE.Group();
  hairGrp.name = 'discipleHair';
  const hOpt = { roughness: 0.88, metalness: 0.03 };

  if (pal.hairStyle === 'short') {
    // 베드로: 깔끔하고 굵직한 다면체 숏컷 + 옆가르마 앞머리 + 귀 노출
    hairGrp.add(createHeroClayMesh(getHeroBoyHairCapGeo(), pal.hair, 0, 0, 0, hOpt));
    const bangGeo  = getHeroBangChunkGeo();
    const spikeGeo = getHeroHairSpikeGeo();
    const sideGeo  = getHeroSideburnGeo();
    const addH = (geo, x, y, z, sx, sy, sz, rx, ry, rz, sh = true) => {
      const m = createHeroClayMesh(geo, pal.hair, x, y, z, { ...hOpt, castShadow: sh });
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      hairGrp.add(m);
    };
    addH(bangGeo, -0.210, 0.256, 0.200, 0.145, 0.175, 0.090, -0.22,  0.38, -0.14);
    addH(bangGeo, -0.095, 0.285, 0.218, 0.165, 0.185, 0.095, -0.28,  0.14,  0.22);
    addH(bangGeo,  0.030, 0.292, 0.220, 0.180, 0.195, 0.098, -0.30, -0.08,  0.20);
    addH(bangGeo,  0.145, 0.278, 0.208, 0.160, 0.182, 0.094, -0.26, -0.28,  0.16);
    addH(bangGeo,  0.225, 0.252, 0.178, 0.135, 0.175, 0.090, -0.20, -0.44,  0.12);
    addH(spikeGeo, -0.065, 0.312,  0.015, 0.245, 0.110, 0.215,  0.08,  0.22,  0.20);
    addH(spikeGeo,  0.075, 0.310, -0.018, 0.240, 0.108, 0.210, -0.10, -0.20, -0.20);
    addH(spikeGeo,  0.000, 0.298, -0.130, 0.250, 0.108, 0.200, -0.48,  0.00,  0.00);
    // 귀 앞 구레나룻 (수염과 자연스럽게 연결)
    addH(sideGeo, -0.278, 0.035, 0.056, 1.00, 1.04, 1.00, 0.02, 0,  0.03, false);
    addH(sideGeo,  0.278, 0.035, 0.056, 1.00, 1.04, 1.00, 0.02, 0, -0.03, false);
  } else {
    // 야고보 · 요한: 턴어라운드 이미지 기반 5:5 가르마 어깨길이 웨이브 다면체 헤어
    hairGrp.add(createHeroClayMesh(getTurnaroundWavyHairShellGeo(), pal.hair, 0, 0, 0, hOpt));
    const bangGeo = new THREE.CylinderGeometry(0.032, 0.044, 0.225, 5);
    bangGeo.scale(1.0, 1.0, 0.62);
    const bangNonIdx = bangGeo.toNonIndexed();
    bangNonIdx.computeVertexNormals();
    const bL = createHeroClayMesh(bangNonIdx, pal.hair, -0.132, 0.205, 0.242, { ...hOpt, castShadow: false });
    bL.rotation.set(0.14, -0.32, -1.12);
    const bR = createHeroClayMesh(bangNonIdx, pal.hair,  0.132, 0.205, 0.242, { ...hOpt, castShadow: false });
    bR.rotation.set(0.14,  0.32,  1.12);
    // 귀 뒤~목선 웨이브 볼륨 로브 (뒤·측면 턴어라운드 실루엣 재현)
    const curlL = createHeroClayMesh(new THREE.DodecahedronGeometry(0.125, 0), pal.hair, -0.255, -0.205, -0.045, hOpt);
    curlL.scale.set(0.85, 1.12, 1.08);
    const curlR = createHeroClayMesh(new THREE.DodecahedronGeometry(0.125, 0), pal.hair,  0.255, -0.205, -0.045, hOpt);
    curlR.scale.set(0.85, 1.12, 1.08);
    const backWave = createHeroClayMesh(new THREE.DodecahedronGeometry(0.175, 0), pal.hair, 0, -0.215, -0.225, hOpt);
    backWave.scale.set(1.55, 0.85, 0.78);
    hairGrp.add(bL, bR, curlL, curlR, backWave);

    if (pal.hairStyle === 'jesus_long_wavy') {
      // [예수님 5면 턴어라운드] 귀 옆~목선을 부드럽게 감싸며 어깨선까지 풍성하게 떨어지는 각면 롱 웨이브 보강
      const templeL = createHeroClayMesh(new THREE.DodecahedronGeometry(0.105, 0), pal.hair, -0.255, 0.045, 0.095, { ...hOpt, castShadow: false });
      templeL.scale.set(0.62, 1.55, 0.92);
      templeL.rotation.z = 0.08;
      const templeR = createHeroClayMesh(new THREE.DodecahedronGeometry(0.105, 0), pal.hair,  0.255, 0.045, 0.095, { ...hOpt, castShadow: false });
      templeR.scale.set(0.62, 1.55, 0.92);
      templeR.rotation.z = -0.08;
      const lowerBackSweep = createHeroClayMesh(new THREE.DodecahedronGeometry(0.215, 0), pal.hairShade || pal.hair, 0, -0.275, -0.175, hOpt);
      lowerBackSweep.scale.set(1.48, 0.72, 0.88);
      const sideDrapeL = createHeroClayMesh(new THREE.DodecahedronGeometry(0.115, 0), pal.hairShade || pal.hair, -0.245, -0.285, -0.015, hOpt);
      sideDrapeL.scale.set(0.84, 0.88, 1.05);
      const sideDrapeR = createHeroClayMesh(new THREE.DodecahedronGeometry(0.115, 0), pal.hairShade || pal.hair,  0.245, -0.285, -0.015, hOpt);
      sideDrapeR.scale.set(0.84, 0.88, 1.05);
      hairGrp.add(templeL, templeR, lowerBackSweep, sideDrapeL, sideDrapeR);
    }
  }
  return hairGrp;
}

function createTurnaroundDiscipleBeardGroup(beardHex) {
  const grp = new THREE.Group();
  grp.name = 'discipleBeard';
  const bOpt = { roughness: 0.88, metalness: 0.02 };
  const jawMesh = createHeroClayMesh(getZacchaeusBeardGeo(), beardHex, 0, 0, 0, bOpt);
  const stL = createHeroClayMesh(getSoftStacheWingGeo(true),  beardHex, -0.050, -0.100, 0.248, { ...bOpt, castShadow: false });
  const stR = createHeroClayMesh(getSoftStacheWingGeo(false), beardHex,  0.050, -0.100, 0.248, { ...bOpt, castShadow: false });
  const underLip = createHeroClayMesh(new THREE.OctahedronGeometry(0.028, 0), beardHex, 0, -0.168, 0.244, { ...bOpt, castShadow: false });
  underLip.scale.set(1.18, 0.86, 0.72);
  grp.add(jawMesh, stL, stR, underLip);
  return grp;
}

const _turnaroundPleatedSashGeoCache = {};
function getTurnaroundPleatedSashGeos(sashOverBelt = false) {
  const cacheKey = sashOverBelt ? 'over_belt' : 'under_belt';
  if (_turnaroundPleatedSashGeoCache[cacheKey]) return _turnaroundPleatedSashGeoCache[cacheKey];

  const smooth01 = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  // bodiceMesh · collarYoke · skirtMesh · beltBand의 정확한 외곽 반경 계산 (숄 앞/뒤 겹침·파묻힘 0% 보장)
  const getBodyOuterEllipse = (y) => {
    let rx, rz;
    if (y >= 1.00) {
      const t = Math.max(0, Math.min(1, (y - 1.00) / 0.50));
      rx = 0.222 + t * 0.032;
      rz = rx * 0.66;
      if (y >= 1.40) {
        const yt = 1.0 - Math.min(1, Math.abs(y - 1.45) / 0.11);
        rx = Math.max(rx, 0.215 + yt * 0.068);
        rz = Math.max(rz, 0.145 + yt * 0.042);
      }
    } else {
      const hr = Math.max(0, Math.min(1, (1.00 - y) / 0.84));
      const baseR = 0.24 + hr * 0.20;
      const pleatPeak = 1.0 + 0.02 + hr * 0.055;
      rx = baseR * pleatPeak;
      rz = rx * 0.74;
    }

    const waistDist = Math.abs(y - 0.99);
    if (waistDist < 0.13) {
      const wf = Math.cos((waistDist / 0.13) * Math.PI * 0.5);
      if (sashOverBelt) {
        // 예수님 턴어라운드: 갈색 허리띠(rx≈0.264, rz≈0.198) 바깥으로 붉은 숄이 부드럽게 덮여 내려옴
        rx = Math.max(rx, 0.270) + 0.018 * wf;
        rz = Math.max(rz, 0.206) + 0.022 * wf;
      } else {
        // 베드로·야고보·요한: 로브 표면 바깥이면서 외부 갈색 허리띠(rx≈0.300, rz≈0.238) 안쪽으로 매끈하게 통과
        rx = Math.max(rx, 0.248);
        rz = Math.max(rz, 0.184);
      }
    }
    return { rx, rz };
  };

  const segU = 24;
  const segV = 6; // 3개의 뚜렷한 각면 주름 능선 + 골 교차
  const ridgeProfile = [0.22, 1.00, 0.02, 1.00, 0.02, 1.00, 0.22];
  const P_out = [];
  const P_in  = [];

  for (let ui = 0; ui <= segU; ui++) {
    const theta = (ui / segU) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const yMid = 0.94 + 0.58 * cosT;
    const halfW = 0.138 + (1.0 - cosT) * 0.036;
    const shBlend = smooth01(0.76, 0.995, cosT);

    const rowOut = [];
    const rowIn  = [];
    for (let vi = 0; vi <= segV; vi++) {
      const v = -1.0 + (vi / segV) * 2.0; // -1(하단/바깥어깨) .. +1(상단/목선)
      const yBody = Math.max(0.24, Math.min(1.545, yMid + v * halfW));
      const { rx, rz } = getBodyOuterEllipse(yBody);

      const wave = ridgeProfile[vi];
      const baseClear = sashOverBelt ? 0.014 : 0.010;
      const drOut = baseClear + 0.008 + wave * 0.018;
      const drIn  = baseClear * 0.5;

      let bxOut = (rx + drOut) * cosT;
      let bzOut = (rz + drOut) * sinT;
      let byOut = yBody;

      let bxIn = (rx + drIn) * cosT;
      let bzIn = (rz + drIn) * sinT;
      let byIn = yBody;

      if (shBlend > 0.001) {
        // 왼쪽 어깨(+X) 상단을 둥글게 감싸 앞·뒤 숄이 끊김 없이 연결
        const shX = 0.212 - v * 0.082;
        const shZ = (sinT / 0.65) * 0.165;
        const shY = 1.560 + (wave * 0.016) - (sinT * sinT) * 0.035;
        bxOut = bxOut * (1.0 - shBlend) + shX * shBlend;
        byOut = byOut * (1.0 - shBlend) + shY * shBlend;
        bzOut = bzOut * (1.0 - shBlend) + shZ * shBlend;

        bxIn = bxIn * (1.0 - shBlend) + shX * shBlend;
        byIn = byIn * (1.0 - shBlend) + (shY - 0.014) * shBlend;
        bzIn = bzIn * (1.0 - shBlend) + shZ * shBlend;
      }

      rowOut.push([bxOut, byOut, bzOut]);
      rowIn.push([bxIn, byIn, bzIn]);
    }
    P_out.push(rowOut);
    P_in.push(rowIn);
  }

  const ridgeVerts = [];
  const foldVerts  = [];
  for (let ui = 0; ui < segU; ui++) {
    const un = ui + 1;
    for (let vi = 0; vi < segV; vi++) {
      const target = (vi % 2 === 0) ? ridgeVerts : foldVerts;
      // 바깥 주름면 & 안쪽 보강면 (앞·뒤 어느 각도에서도 완벽한 입체 두께)
      pushQuad(target, P_out[ui][vi], P_out[un][vi], P_out[un][vi + 1], P_out[ui][vi + 1]);
      pushQuad(foldVerts, P_in[ui][vi], P_in[ui][vi + 1], P_in[un][vi + 1], P_in[un][vi]);
    }
    // 숄 위·아래 천 두께 마감 테두리
    pushQuad(foldVerts, P_out[ui][0], P_in[ui][0], P_in[un][0], P_out[un][0]);
    pushQuad(foldVerts, P_out[ui][segV], P_out[un][segV], P_in[un][segV], P_in[ui][segV]);
  }

  const geos = {
    ridgeGeo: markCachedGeo(buildBufferGeoFromTriangles(ridgeVerts)),
    foldGeo:  markCachedGeo(buildBufferGeoFromTriangles(foldVerts))
  };
  _turnaroundPleatedSashGeoCache[cacheKey] = geos;
  return geos;
}

function createTurnaroundPleatedSashMesh(sashHex, foldHex, sashOverBelt = false) {
  const geos = getTurnaroundPleatedSashGeos(sashOverBelt);
  const sashGrp = new THREE.Group();
  sashGrp.name = 'pleatedDiagonalSash';
  const rOpt = { roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide };
  const ridgeMesh = createHeroClayMesh(geos.ridgeGeo, sashHex, 0, 0, 0, rOpt);
  const foldMesh  = createHeroClayMesh(geos.foldGeo,  foldHex, 0, 0, 0, { ...rOpt, castShadow: false });
  sashGrp.add(ridgeMesh, foldMesh);
  return sashGrp;
}

function createTurnaroundDiagonalSashAndBeltGroup(pal) {
  const grp = new THREE.Group();
  grp.name = 'discipleSashAndBelt';
  const sashOverBelt = Boolean(pal.sashOverBelt); // 예수님 턴어라운드: 갈색 허리띠 위로 붉은 숄이 부드럽게 덮여 내려옴

  // 1) 허리띠: sashOverBelt(예수님)일 때는 숄 안쪽 로브에 밀착, 제자 3인은 숄 바깥 위를 단단히 감쌈
  const beltRad = sashOverBelt ? 0.254 : 0.282;
  const beltBand = createHeroClayMesh(
    new THREE.CylinderGeometry(beltRad, beltRad + 0.004, sashOverBelt ? 0.082 : 0.092, 12),
    pal.belt, 0, 0.99, 0, { roughness: 0.82, metalness: 0.04 }
  );
  beltBand.scale.set(sashOverBelt ? 1.04 : 1.07, 1.0, sashOverBelt ? 0.78 : 0.86);
  grp.add(beltBand);
  if (!sashOverBelt) {
    const beltKnot = createHeroClayMesh(new THREE.DodecahedronGeometry(0.056, 0), pal.beltKnot, 0.075, 0.99, 0.244, { roughness: 0.80, metalness: 0.05, castShadow: false });
    beltKnot.scale.set(1.24, 0.96, 0.84);
    grp.add(beltKnot);
  }

  // 2) 왼쪽 어깨(+X)에서 앞·뒷면 가슴을 대각선으로 가로질러 오른쪽 허리·치마(-X)까지 감싸는 3단 입체 주름 숄
  const sashMesh = createTurnaroundPleatedSashMesh(pal.sash, pal.sashFold, sashOverBelt);
  sashMesh.name = 'pleatedSashMesh';
  grp.add(sashMesh);

  return grp;
}

function createTurnaroundDiscipleArm(isLeft, pal) {
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.275, 1.44, 0.0);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.z = side * 0.22;

  const rOpt = { roughness: 0.88, metalness: 0.02 };
  const sOpt = { roughness: 0.84, metalness: 0.02 };

  // 어깨 캡 + 상박 나팔 소매
  const shCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.125, 0), pal.robe, 0, 0.005, 0, rOpt);
  shCap.scale.set(0.95, 0.85, 0.92);
  const upperGeo = new THREE.CylinderGeometry(0.115, 0.155, 0.28, 7, 1, false);
  upperGeo.translate(0, -0.14, 0);
  const upperSleeve = createHeroClayMesh(upperGeo.toNonIndexed(), pal.robe, 0, 0, 0, rOpt);
  upperPivot.add(shCap, upperSleeve);

  // 팔꿈치 관절 피벗 (부드러운 굽힘·노 젓기·그물 당기기·대화 제스처!)
  const elbowPivot = new THREE.Group();
  elbowPivot.name = 'elbowPivot';
  elbowPivot.position.set(0, -0.255, 0);
  elbowPivot.rotation.z = -side * 0.08;

  const elbowCap    = createHeroClayMesh(new THREE.DodecahedronGeometry(0.088, 0), pal.robeShade, 0, 0, 0, { ...rOpt, castShadow: false });
  elbowCap.scale.set(0.95, 0.90, 0.95);
  const lowerGeo = new THREE.CylinderGeometry(0.145, 0.205, 0.26, 7, 1, false);
  lowerGeo.translate(0, -0.12, 0);
  const lowerSleeve = createHeroClayMesh(lowerGeo.toNonIndexed(), pal.robe, 0, 0.015, 0, rOpt);
  const innerCuff   = createHeroClayMesh(new THREE.CylinderGeometry(0.115, 0.130, 0.055, 8), pal.robeShade, 0, -0.24, 0, { ...rOpt, castShadow: false });

  // 부드러운 소프트 로우폴리 손목·손바닥·손가락·엄지
  const wrist   = createHeroClayMesh(new THREE.CylinderGeometry(0.056, 0.052, 0.068, 7), pal.skin, 0, -0.275, 0.006, { ...sOpt, castShadow: false });
  const palm    = createHeroClayMesh(new THREE.CylinderGeometry(0.058, 0.052, 0.088, 6), pal.skin, 0, -0.325, 0.010, sOpt);
  palm.scale.set(0.86, 1.0, 1.04);
  const fingers = createHeroClayMesh(getZacchaeusFingersGeo(isLeft), pal.skin, 0, -0.358, 0.012, sOpt);
  const thumb   = createHeroClayMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.068, 6), pal.skin, -side * 0.046, -0.335, 0.048, { ...sOpt, castShadow: false });
  thumb.rotation.x = 0.28;
  thumb.rotation.z = side * 0.16;

  // 도마 못자국 등 손바닥 부착물 호환용 handPivot (로컬 y=-0.595가 손바닥 중앙 -0.330에 정확히 정합!)
  const handPivot = new THREE.Group();
  handPivot.name = 'handPivot';
  handPivot.position.set(0, 0.265, 0);

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.330, 0.014);

  const wristPivot = wrapWristPivot(-0.275, [palm, fingers, thumb, handPivot, gripPoint]);
  elbowPivot.add(elbowCap, lowerSleeve, innerCuff, wrist, wristPivot);
  upperPivot.add(elbowPivot);
  armGrp.add(upperPivot);
  armGrp.userData = { elbowPivot, wristPivot, handPivot };
  return armGrp;
}

function createTurnaroundDiscipleLeg(isLeft, pal) {
  const legGrp = new THREE.Group();
  legGrp.name = isLeft ? 'lLeg' : 'rLeg';
  legGrp.position.set(isLeft ? -0.142 : 0.142, 0.72, 0);

  const skinOpt  = { roughness: 0.84, metalness: 0.02 };
  const strapOpt = { roughness: 0.80, metalness: 0.05 };
  const soleOpt  = { roughness: 0.88, metalness: 0.04 };

  const thigh = createHeroClayMesh(new THREE.CylinderGeometry(0.078, 0.068, 0.34, 8), pal.skin, 0, -0.17, 0, skinOpt);
  const kneePivot = new THREE.Group();
  kneePivot.name = 'kneePivot';
  kneePivot.position.set(0, -0.32, 0);

  const kneeCap   = createHeroClayMesh(new THREE.DodecahedronGeometry(0.064, 0), pal.skin, 0, 0, 0.004, { ...skinOpt, castShadow: false });
  kneeCap.scale.set(0.96, 0.90, 0.96);
  const shin      = createHeroClayMesh(new THREE.CylinderGeometry(0.068, 0.060, 0.31, 8), pal.skin, 0, -0.135, 0, skinOpt);
  const foot      = createHeroClayMesh(getZacchaeusFootGeo(), pal.skin, 0, -0.312, 0.048, skinOpt);
  const sole      = createHeroClayMesh(getZacchaeusSandalSoleGeo(), pal.sandalSole, 0, -0.378, 0.048, soleOpt);
  const foreStrap = createHeroClayMesh(getZacchaeusArchStrapGeo(0.082, 0.024, -0.022, 0.046, 0.015), pal.sandal, 0, -0.332, 0.164, { ...strapOpt, castShadow: false });
  foreStrap.rotation.x = 0.24;
  const midStrap  = createHeroClayMesh(getZacchaeusArchStrapGeo(0.074, 0.044, -0.024, 0.048, 0.015), pal.sandal, 0, -0.312, 0.068, { ...strapOpt, castShadow: false });
  midStrap.rotation.x = 0.14;
  const heelStrap = createHeroClayMesh(new THREE.CylinderGeometry(0.070, 0.074, 0.064, 8, 1, false, Math.PI * 0.55, Math.PI * 0.90), pal.sandal, 0, -0.326, -0.040, { ...strapOpt, castShadow: false });

  const sandalGroup = new THREE.Group();
  sandalGroup.name = 'sandalGroup';
  sandalGroup.add(sole, foreStrap, midStrap, heelStrap);

  const bareToesGroup = new THREE.Group();
  bareToesGroup.name = 'bareToesGroup';
  bareToesGroup.visible = false;
  const innerDir = isLeft ? 1 : -1;
  [
    { x: innerDir *  0.036, y: -0.338, z: 0.222, r: 0.020,  sx: 1.05, sy: 0.82, sz: 1.32 },
    { x: innerDir *  0.012, y: -0.340, z: 0.228, r: 0.0155, sx: 0.92, sy: 0.78, sz: 1.30 },
    { x: innerDir * -0.009, y: -0.341, z: 0.222, r: 0.014,  sx: 0.90, sy: 0.76, sz: 1.22 },
    { x: innerDir * -0.028, y: -0.342, z: 0.212, r: 0.0125, sx: 0.88, sy: 0.74, sz: 1.12 },
    { x: innerDir * -0.044, y: -0.343, z: 0.198, r: 0.011,  sx: 0.86, sy: 0.72, sz: 1.00 }
  ].forEach(t => {
    const toeMesh = createHeroClayMesh(new THREE.DodecahedronGeometry(t.r, 0), pal.skin, t.x, t.y, t.z, { ...skinOpt, castShadow: false });
    toeMesh.scale.set(t.sx, t.sy, t.sz);
    bareToesGroup.add(toeMesh);
  });

  const anklePivot = wrapAnklePivot([foot, sandalGroup, bareToesGroup]);
  kneePivot.add(kneeCap, shin, anklePivot);
  legGrp.add(thigh, kneePivot);
  return legGrp;
}

// =========================================================================
// [부드러운 다관절 NPC/제자 애니메이션 컨트롤러]
// - THREE.MathUtils.damp 보간으로 어깨·팔꿈치·골반·무릎·머리·상체 전환 시 꺾임 0%
// =========================================================================
window.updateDiscipleSmoothPose = function (mesh, dt, now, mode = 'idle', opts = {}) {
  if (!mesh || !mesh.userData) return;
  const u = mesh.userData;
  const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
  const tSec = (now || performance.now()) * 0.001;
  const phaseOff = (opts.phaseOffset !== undefined) ? opts.phaseOffset : (u.walkPhase || 0);

  if (!u._smoothPose) {
    u._smoothPose = {
      lLegX: 0, rLegX: 0, lKneeX: 0, rKneeX: 0, lAnkleX: 0, rAnkleX: 0,
      lArmX: 0, rArmX: 0, lArmY: 0, rArmY: 0, lArmZ: 0, rArmZ: 0,
      lElbowX: 0, rElbowX: 0, lWristX: 0, rWristX: 0,
      torsoPitch: 0, torsoYaw: 0, torsoRoll: 0,
      headX: 0, headY: 0,
      bodyY: 0, bodyPitch: 0,
      capeX: 0, scarfX: 0, packY: 0
    };
  }
  const p = u._smoothPose;

  let tlLegX = 0, trLegX = 0, tlKneeX = 0, trKneeX = 0, tlAnkleX = 0, trAnkleX = 0;
  let tlArmX = 0, trArmX = 0, tlArmY = 0, trArmY = 0, tlArmZ = 0, trArmZ = 0;
  let tlElbowX = -0.10, trElbowX = -0.10, tlWristX = 0, trWristX = 0;
  let tTorsoPitch = 0, tTorsoYaw = 0, tTorsoRoll = 0;
  let tHeadX = 0, tHeadY = 0;
  let tBodyY = 0, tBodyPitch = 0;
  let tCapeX = 0.05, tScarfX = 0.04, tPackY = 0;
  let dampRate = 9.0;

  if (mode === 'walk') {
    const spd = (opts.speed !== undefined) ? opts.speed : ((opts.walkSpeed !== undefined) ? opts.walkSpeed : 1.0);
    const cyc = (opts.cycle !== undefined) ? opts.cycle : (tSec * 6.4 * spd + phaseOff);
    const s = Math.sin(cyc);
    const c = Math.cos(cyc);
    const runT = THREE.MathUtils.clamp((spd - 0.85) / 0.85, 0, 1);
    const legA = THREE.MathUtils.lerp(0.56, 0.72, runT);
    const armA = THREE.MathUtils.lerp(0.46, 0.68, runT);
    const maxYaw = u.hasLongSash ? 0.07 : 0.13;

    tlLegX =  s * legA;
    trLegX = -s * legA;
    tlKneeX = Math.max(0, -c) * THREE.MathUtils.lerp(0.58, 0.84, runT);
    trKneeX = Math.max(0,  c) * THREE.MathUtils.lerp(0.58, 0.84, runT);
    tlAnkleX = (s > 0 ? -0.18 * s : -0.26 * s);
    trAnkleX = (-s > 0 ? 0.18 * s : 0.26 * s);
    tlArmX = -s * armA;
    trArmX =  s * armA;
    tlArmZ =  0.06;
    trArmZ = -0.06;
    tlElbowX = -0.18 - Math.max(0, -s) * THREE.MathUtils.lerp(0.42, 0.62, runT);
    trElbowX = -0.18 - Math.max(0,  s) * THREE.MathUtils.lerp(0.42, 0.62, runT);
    tlWristX = -s * 0.14;
    trWristX =  s * 0.14;
    tTorsoPitch = THREE.MathUtils.lerp(0.04, 0.12, runT);
    tTorsoYaw = s * maxYaw;
    tHeadY = -tTorsoYaw * 0.65 + Math.sin(cyc * 0.5) * 0.04;
    tHeadX = -0.02 + Math.abs(s) * 0.03;
    tBodyY = Math.abs(s) * THREE.MathUtils.lerp(0.055, 0.085, runT);
    tBodyPitch = 0.02;
    tCapeX = 0.14 + 0.18 * runT + Math.sin(cyc * 2.0) * 0.06;
    tScarfX = 0.06 + 0.06 * runT + Math.sin(cyc * 2.0) * 0.03;
    tPackY = -Math.abs(Math.cos(cyc)) * 0.024;
    dampRate = 12.0;
  } else if (mode === 'chop') {
    const ch = Math.sin(tSec * 15.0 + phaseOff);
    const snap = Math.max(0, ch);
    tlArmX = -1.38 + ch * 0.78;
    tlArmZ =  0.14;
    tlElbowX = -0.42 - (1 - snap) * 0.45;
    tlWristX = ch * 0.45;
    trArmX = 0.24 - ch * 0.18;
    trArmZ = -0.18;
    trElbowX = -0.34;
    tTorsoPitch = 0.12 + snap * 0.14;
    tTorsoYaw = ch * 0.20;
    tlKneeX = 0.20;
    trKneeX = 0.22;
    tlLegX = -0.14;
    trLegX =  0.10;
    tHeadX = 0.08;
    tCapeX = 0.16 + Math.max(0, ch) * 0.10;
    dampRate = 18.0;
  } else if (mode === 'row') {
    const rPhase = (opts.rowPhase !== undefined) ? opts.rowPhase : (tSec * 4.2 + phaseOff);
    const rInt = Math.min(1.25, (opts.intensity !== undefined) ? opts.intensity : 1.0);
    const stroke = Math.sin(rPhase) * rInt;
    const lift   = Math.cos(rPhase) * rInt;
    tlLegX = -0.22; trLegX = -0.22;
    tlKneeX = 0.34; trKneeX = 0.34;
    tlArmX = -1.05 + stroke * 0.48;
    trArmX = -1.05 + stroke * 0.48;
    tlArmZ =  0.14; trArmZ = -0.14;
    tlElbowX = -0.45 - Math.max(0, -stroke) * 0.52 + lift * 0.12;
    trElbowX = -0.45 - Math.max(0, -stroke) * 0.52 + lift * 0.12;
    tBodyPitch = 0.12 - stroke * 0.16;
    tHeadX = -tBodyPitch * 0.45;
    dampRate = 11.0;
  } else if (mode === 'pull_net') {
    const imp = Math.min(1.2, (opts.impulse !== undefined) ? opts.impulse : ((opts.intensity !== undefined) ? opts.intensity : 0));
    const heave = Math.sin(tSec * 9.0 + phaseOff) * 0.24 + imp * 0.52;
    tlLegX = -0.28 - imp * 0.12;
    trLegX =  0.18;
    tlKneeX = 0.42 + imp * 0.20;
    trKneeX = 0.28 + imp * 0.16;
    tlArmX = -1.32 - heave * 0.38;
    trArmX = -1.28 - heave * 0.38;
    tlArmZ =  0.18; trArmZ = -0.18;
    tlElbowX = -0.46 - Math.min(0.8, imp * 0.52);
    trElbowX = -0.46 - Math.min(0.8, imp * 0.52);
    tBodyPitch = -0.14 - Math.min(0.24, imp * 0.15);
    tHeadX = 0.08;
    dampRate = 15.0;
  } else if (mode === 'talk') {
    const g1 = Math.sin(tSec * 3.4 + phaseOff);
    const g2 = Math.cos(tSec * 2.4 + phaseOff);
    tlArmX = -0.48 + g1 * 0.24;
    trArmX = -0.74 + g2 * 0.26;
    tlArmZ =  0.18 + g1 * 0.08;
    trArmZ = -0.22 - g2 * 0.10;
    tlElbowX = -0.52 - Math.abs(g1) * 0.28;
    trElbowX = -0.62 - Math.abs(g2) * 0.30;
    tlWristX = g1 * 0.18;
    trWristX = g2 * 0.18;
    tTorsoYaw = Math.sin(tSec * 1.4 + phaseOff) * 0.06;
    tHeadX = Math.sin(tSec * 2.2 + phaseOff) * 0.07;
    tHeadY = (opts.headYaw !== undefined) ? opts.headYaw : (Math.sin(tSec * 1.3 + phaseOff) * 0.14);
    tBodyY = Math.sin(tSec * 2.1 + phaseOff) * 0.016;
    dampRate = 8.5;
  } else if (mode === 'wave') {
    const wv = Math.sin(tSec * 10.5 + phaseOff);
    tlArmX = -2.35;
    tlArmZ = -0.24 + wv * 0.18;
    tlElbowX = -0.48 + wv * 0.22;
    tlWristX = wv * 0.34;
    trArmX = -0.06; trArmZ = -0.06; trElbowX = -0.16;
    tTorsoRoll = -0.05;
    tHeadY = 0.10;
    dampRate = 13.0;
  } else if (mode === 'pump') {
    const pm = Math.sin(tSec * 8.5 + phaseOff);
    tlArmX = -1.65 + pm * 0.28;
    trArmX = -1.65 - pm * 0.28;
    tlArmZ = 0.20; trArmZ = -0.20;
    tlElbowX = -1.10; trElbowX = -1.10;
    tlKneeX = 0.14 + Math.max(0, pm) * 0.12;
    trKneeX = 0.14 + Math.max(0, pm) * 0.12;
    tTorsoPitch = -0.06;
    dampRate = 14.0;
  } else if (mode === 'beckon') {
    const bk = Math.sin(tSec * 7.2 + phaseOff);
    tlArmX = -1.55 + bk * 0.25;
    tlArmZ = 0.18;
    tlElbowX = -0.75 + bk * 0.35;
    tlWristX = -0.28 + bk * 0.30;
    trArmX = -0.10; trElbowX = -0.14;
    tTorsoPitch = 0.06;
    tHeadX = -0.06;
    dampRate = 12.0;
  } else if (mode === 'pet_sheep') {
    const strokeA = Math.sin(tSec * 11.5 + phaseOff);
    const strokeB = Math.cos(tSec * 11.5 + phaseOff);
    tlArmX = -0.86 + strokeA * 0.18;
    trArmX = -0.86 - strokeA * 0.18;
    tlArmZ = 0.16; trArmZ = -0.16;
    tlElbowX = -0.46 + strokeB * 0.16;
    trElbowX = -0.46 - strokeB * 0.16;
    tlWristX = strokeA * 0.22;
    trWristX = -strokeA * 0.22;
    tlKneeX = 0.22; trKneeX = 0.22;
    tTorsoPitch = 0.26;
    tHeadX = 0.24;
    dampRate = 14.0;
  } else if (mode === 'draw_water') {
    const pull = Math.sin(tSec * 11.5 + phaseOff);
    const pull2 = Math.cos(tSec * 11.5 + phaseOff);
    tlArmX = -1.12 + pull * 0.42;
    trArmX = -1.12 - pull * 0.42;
    tlArmZ = 0.14; trArmZ = -0.14;
    tlElbowX = -0.68 - Math.max(0, -pull) * 0.45;
    trElbowX = -0.68 - Math.max(0, pull) * 0.45;
    tlWristX = pull2 * 0.22;
    trWristX = -pull2 * 0.22;
    tlKneeX = 0.16; trKneeX = 0.16;
    tTorsoPitch = 0.18 + Math.abs(pull) * 0.05;
    tTorsoYaw = pull * 0.14;
    tHeadX = 0.14;
    dampRate = 15.0;
  } else if (mode === 'water_farm') {
    const sweep = Math.sin(tSec * 6.4 + phaseOff);
    const pourPulse = Math.sin(tSec * 12.8 + phaseOff);
    tlArmX = -0.82 + sweep * 0.08;
    tlArmZ = 0.22;
    tlElbowX = -0.58;
    tlWristX = 0.12;
    trArmX = -1.22 + pourPulse * 0.06;
    trArmZ = -0.14 + sweep * 0.22;
    trElbowX = -0.42 - Math.abs(sweep) * 0.08;
    trWristX = 0.56 + pourPulse * 0.14;
    tlKneeX = 0.16; trKneeX = 0.16;
    tTorsoPitch = 0.24;
    tTorsoYaw = sweep * 0.22;
    tHeadX = 0.24;
    tHeadY = sweep * 0.14;
    dampRate = 14.0;
  } else if (mode === 'shout') {
    const wave = Math.sin(tSec * 10.5 + phaseOff);
    tlArmX = -1.25;
    tlArmZ =  0.22;
    tlElbowX = -1.05; // 한 손은 입가 가까이 들어 외치는 포즈
    trArmX = -2.45 + wave * 0.22;
    trArmZ = -0.35 + wave * 0.28; // 다른 손은 높이 흔들어 동료 배 호출
    trElbowX = -0.28 - Math.abs(wave) * 0.25;
    trWristX = wave * 0.26;
    tHeadY = (opts.headYaw !== undefined) ? opts.headYaw : 0.22;
    tHeadX = -0.10 + Math.sin(tSec * 5.0) * 0.06;
    tBodyPitch = 0.06;
    dampRate = 12.0;
  } else if (mode === 'celebrate' || mode === 'cheer') {
    const hop = Math.abs(Math.sin(tSec * 5.6 + phaseOff));
    const wave = Math.sin(tSec * 7.8 + phaseOff);
    tlArmX = -2.35 + wave * 0.25;
    trArmX = -2.35 - wave * 0.25;
    tlArmZ =  0.34; trArmZ = -0.34;
    tlElbowX = -0.26 - hop * 0.22;
    trElbowX = -0.26 - hop * 0.22;
    tlWristX = wave * 0.22;
    trWristX = -wave * 0.22;
    tlKneeX = hop * 0.18; trKneeX = hop * 0.18;
    tBodyY = hop * 0.14;
    tHeadX = -0.08;
    tCapeX = 0.12 + hop * 0.18;
    dampRate = 12.0;
  } else if (mode === 'calm_storm') {
    const aura = Math.sin(tSec * 4.2 + phaseOff);
    tlArmX = -1.45 + aura * 0.12;
    trArmX = -2.28 + aura * 0.15;
    tlArmZ =  0.42; trArmZ = -0.36;
    tlElbowX = -0.22; trElbowX = -0.16;
    tHeadX = -0.10 + aura * 0.04;
    tHeadY = Math.sin(tSec * 1.4) * 0.08;
    tBodyY = Math.abs(aura) * 0.02;
    dampRate = 8.5;
  } else if (mode === 'bless') {
    const gentle = Math.sin(tSec * 2.1 + phaseOff);
    const wave2  = Math.cos(tSec * 1.5 + phaseOff);
    // 오른팔(해부학적 오른팔 lArm)은 따뜻하게 내밀어 부르시는 제스처, 왼팔은 가슴 쪽에서 부드럽게 펼침
    tlArmX = -1.06 + gentle * 0.14;
    trArmX = -0.78 + wave2 * 0.10;
    tlArmZ =  0.28 + gentle * 0.06;
    trArmZ = -0.26 - wave2 * 0.05;
    tlElbowX = -0.26 - Math.max(0, -gentle) * 0.18;
    trElbowX = -0.44 - Math.max(0, wave2) * 0.16;
    tlWristX = -0.10 + gentle * 0.08;
    trWristX = -0.10 + wave2 * 0.08;
    tHeadX = 0.03 + gentle * 0.04;
    tHeadY = (opts.headYaw !== undefined) ? opts.headYaw : (Math.sin(tSec * 1.1) * 0.12);
    tBodyY = gentle * 0.015;
    dampRate = 7.5;
  } else if (mode === 'open_arms') {
    // 두 발을 지면에 차분히 고정하고 양팔을 좌우로 활짝 벌려 환영·축복하는 온화한 포즈 (점프 0)
    const sway = Math.sin(tSec * 1.9 + phaseOff);
    tlArmX = -0.18 + sway * 0.04;
    trArmX = -0.18 + sway * 0.04;
    tlArmY =  0.24 + sway * 0.03;
    trArmY = -0.24 - sway * 0.03;
    tlArmZ = -1.16 + sway * 0.05;
    trArmZ =  1.16 - sway * 0.05;
    tlElbowX = -0.16;
    trElbowX = -0.16;
    tlWristX = -0.12;
    trWristX = -0.12;
    tTorsoPitch = -0.04;
    tHeadX = 0.04 + sway * 0.03;
    tHeadY = (opts.headYaw !== undefined) ? opts.headYaw : (Math.sin(tSec * 0.9 + phaseOff) * 0.14);
    tBodyY = 0;
    dampRate = 7.0;
  } else {
    // idle: 잔잔한 호흡과 자연스러운 시선
    const br = Math.sin(tSec * 2.1 + phaseOff);
    tlArmX = -0.05 + br * 0.04;
    trArmX = -0.05 - br * 0.04;
    tlArmZ =  0.04; trArmZ = -0.04;
    tlElbowX = -0.12 - Math.max(0, br) * 0.05;
    trElbowX = -0.12 - Math.max(0, -br) * 0.05;
    tlKneeX = 0.02; trKneeX = 0.02;
    tHeadY = (opts.headYaw !== undefined) ? opts.headYaw : (Math.sin(tSec * 0.8 + phaseOff) * 0.10);
    tBodyY = br * 0.012;
    tCapeX = 0.05 + Math.sin(tSec * 1.9 + phaseOff) * 0.03;
    tScarfX = 0.03 + Math.sin(tSec * 2.3 + phaseOff) * 0.02;
    dampRate = 7.5;
  }

  p.lLegX      = THREE.MathUtils.damp(p.lLegX,      tlLegX,      dampRate, safeDt);
  p.rLegX      = THREE.MathUtils.damp(p.rLegX,      trLegX,      dampRate, safeDt);
  p.lKneeX     = THREE.MathUtils.damp(p.lKneeX,     tlKneeX,     dampRate, safeDt);
  p.rKneeX     = THREE.MathUtils.damp(p.rKneeX,     trKneeX,     dampRate, safeDt);
  p.lAnkleX    = THREE.MathUtils.damp(p.lAnkleX,    tlAnkleX,    dampRate, safeDt);
  p.rAnkleX    = THREE.MathUtils.damp(p.rAnkleX,    trAnkleX,    dampRate, safeDt);
  p.lArmX      = THREE.MathUtils.damp(p.lArmX,      tlArmX,      dampRate, safeDt);
  p.rArmX      = THREE.MathUtils.damp(p.rArmX,      trArmX,      dampRate, safeDt);
  p.lArmY      = THREE.MathUtils.damp(p.lArmY || 0,   tlArmY,      dampRate, safeDt);
  p.rArmY      = THREE.MathUtils.damp(p.rArmY || 0,   trArmY,      dampRate, safeDt);
  p.lArmZ      = THREE.MathUtils.damp(p.lArmZ,      tlArmZ,      dampRate, safeDt);
  p.rArmZ      = THREE.MathUtils.damp(p.rArmZ,      trArmZ,      dampRate, safeDt);
  p.lElbowX    = THREE.MathUtils.damp(p.lElbowX,    tlElbowX,    dampRate, safeDt);
  p.rElbowX    = THREE.MathUtils.damp(p.rElbowX,    trElbowX,    dampRate, safeDt);
  p.lWristX    = THREE.MathUtils.damp(p.lWristX,    tlWristX,    dampRate, safeDt);
  p.rWristX    = THREE.MathUtils.damp(p.rWristX,    trWristX,    dampRate, safeDt);
  p.torsoPitch = THREE.MathUtils.damp(p.torsoPitch, tTorsoPitch, dampRate, safeDt);
  p.torsoYaw   = THREE.MathUtils.damp(p.torsoYaw,   tTorsoYaw,   dampRate, safeDt);
  p.torsoRoll  = THREE.MathUtils.damp(p.torsoRoll,  tTorsoRoll,  dampRate, safeDt);
  p.headX      = THREE.MathUtils.damp(p.headX,      tHeadX,      dampRate, safeDt);
  p.headY      = THREE.MathUtils.damp(p.headY,      tHeadY,      dampRate, safeDt);
  p.bodyY      = THREE.MathUtils.damp(p.bodyY,      tBodyY,      dampRate, safeDt);
  p.bodyPitch  = THREE.MathUtils.damp(p.bodyPitch,  tBodyPitch,  dampRate, safeDt);
  p.capeX      = THREE.MathUtils.damp(p.capeX,      tCapeX,      8.5, safeDt);
  p.scarfX     = THREE.MathUtils.damp(p.scarfX,     tScarfX,     8.5, safeDt);
  p.packY      = THREE.MathUtils.damp(p.packY,      tPackY,      12.0, safeDt);

  if (u.lLeg) u.lLeg.rotation.x = p.lLegX;
    if (u.rLeg) u.rLeg.rotation.x = p.rLegX;
    if (u.lKnee) u.lKnee.rotation.x = p.lKneeX;
    if (u.rKnee) u.rKnee.rotation.x = p.rKneeX;
    if (u.lAnkle) u.lAnkle.rotation.x = p.lAnkleX;
    if (u.rAnkle) u.rAnkle.rotation.x = p.rAnkleX;
  if (u.lArm) { u.lArm.rotation.x = p.lArmX; u.lArm.rotation.y = p.lArmY; u.lArm.rotation.z = p.lArmZ; }
  if (u.rArm) { u.rArm.rotation.x = p.rArmX; u.rArm.rotation.y = p.rArmY; u.rArm.rotation.z = p.rArmZ; }
  if (u.lElbow) u.lElbow.rotation.x = p.lElbowX;
  if (u.rElbow) u.rElbow.rotation.x = p.rElbowX;
  if (u.lWrist) u.lWrist.rotation.x = p.lWristX;
  if (u.rWrist) u.rWrist.rotation.x = p.rWristX;
  if (u.torsoPivot) {
    u.torsoPivot.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll);
  }
  if (u.capePivot) u.capePivot.rotation.x = p.capeX;
  if (u.scarfPivot) u.scarfPivot.rotation.x = p.scarfX;
  if (u.packPivot) u.packPivot.position.y = 1.32 + p.packY;
  if (u.head) { u.head.rotation.x = p.headX; u.head.rotation.y = p.headY; }
  if (u.bodyRoot && !opts.skipBodyOffset) {
    u.bodyRoot.position.y = p.bodyY;
    u.bodyRoot.rotation.x = p.bodyPitch;
  }
};

// =========================================================================
// [목자 NPC 3면 턴어라운드 레퍼런스 기반 전용 조형 파츠]
// - 크림 리넨 케피예 두건 & 이중 꼬임 밧줄 아갈 · 짧은 턱수염 · 거친 린넨 긴팔 튜닉
// - 왼쪽 어깨 대각선 삼베 망토 · 오른손 양치기 지팡이 · 가죽 크로스백(좌측 엉덩이) & 물매/막대(우측)
// =========================================================================
// -------------------------------------------------------------------------
// [수확물 전용 작업가방] 레퍼런스 기반 고리버들 크로스 바구니 + 4종 수확물(생선·양털·곡식·양젖)
// - 캐릭터 체형별(기본 탐험가 · 클럽 V1 · 패스파인더 V2 · 어드벤처러 V2 · 꼬마 탐험가) 맞춤 끈·바구니 피팅
// -------------------------------------------------------------------------
const HARVEST_SLING_FIT_PROFILES = {
  default: {
    halfW: 0.036,
    outOff: 0.022,
    inOff: -0.004,
    basketPos: [0.355, 0.775, 0.045],
    basketRot: [0.04, 0.16, 0.08],
    basketScale: 1.0,
    // 오른쪽 어깨(-X) → 앞가슴 사선 → 왼쪽 허리 바구니(+X, y≈0.93) → 등 뒤 사선 → 오른쪽 어깨 폐곡선 가죽끈
    anchors: [
      { pos: [-0.165, 1.460,  0.222], nrm: [-0.40,  0.16,  0.90] },
      { pos: [-0.068, 1.345,  0.226], nrm: [-0.18,  0.08,  0.98] },
      { pos: [ 0.055, 1.215,  0.222], nrm: [ 0.16,  0.04,  0.99] },
      { pos: [ 0.185, 1.080,  0.195], nrm: [ 0.48, -0.02,  0.88] },
      { pos: [ 0.295, 0.960,  0.125], nrm: [ 0.80, -0.04,  0.60] },
      { pos: [ 0.325, 0.925,  0.035], nrm: [ 0.99, -0.02,  0.08] },
      { pos: [ 0.295, 0.965, -0.145], nrm: [ 0.78,  0.00, -0.62] },
      { pos: [ 0.168, 1.125, -0.296], nrm: [ 0.40,  0.06, -0.91] },
      { pos: [ 0.000, 1.280, -0.325], nrm: [ 0.00,  0.12, -0.99] },
      { pos: [-0.138, 1.430, -0.296], nrm: [-0.36,  0.20, -0.91] },
      { pos: [-0.205, 1.545, -0.165], nrm: [-0.48,  0.65, -0.59] },
      { pos: [-0.200, 1.592, -0.015], nrm: [-0.36,  0.93, -0.06] },
      { pos: [-0.185, 1.545,  0.128], nrm: [-0.38,  0.72,  0.58] }
    ]
  },
  pathfinder_v2: {
    halfW: 0.026,
    outOff: 0.015,
    inOff: -0.004,
    basketPos: [0.295, 0.745, 0.020],
    basketRot: [0.04, 0.16, 0.07],
    basketScale: 0.70,
    anchors: [
      { pos: [-0.132, 1.355,  0.178], nrm: [-0.42,  0.16,  0.89] },
      { pos: [-0.035, 1.245,  0.193], nrm: [-0.15,  0.08,  0.98] },
      { pos: [ 0.082, 1.115,  0.184], nrm: [ 0.20,  0.04,  0.98] },
      { pos: [ 0.186, 0.985,  0.160], nrm: [ 0.50, -0.02,  0.86] },
      { pos: [ 0.260, 0.878,  0.105], nrm: [ 0.80, -0.04,  0.60] },
      { pos: [ 0.278, 0.852,  0.020], nrm: [ 0.99, -0.02,  0.08] },
      { pos: [ 0.258, 0.880, -0.072], nrm: [ 0.78,  0.00, -0.62] },
      { pos: [ 0.178, 0.995, -0.165], nrm: [ 0.45,  0.06, -0.89] },
      { pos: [ 0.055, 1.145, -0.186], nrm: [ 0.08,  0.10, -0.99] },
      { pos: [-0.078, 1.295, -0.182], nrm: [-0.30,  0.18, -0.94] },
      { pos: [-0.165, 1.415, -0.118], nrm: [-0.48,  0.62, -0.62] },
      { pos: [-0.175, 1.462, -0.005], nrm: [-0.36,  0.93, -0.04] },
      { pos: [-0.168, 1.430,  0.110], nrm: [-0.40,  0.68,  0.61] }
    ]
  },
  adventurer_v2: {
    halfW: 0.024,
    outOff: 0.014,
    inOff: -0.004,
    basketPos: [0.305, 0.640, 0.020],
    basketRot: [0.04, 0.16, 0.07],
    basketScale: 0.64,
    anchors: [
      { pos: [-0.136, 1.195,  0.186], nrm: [-0.42,  0.16,  0.89] },
      { pos: [-0.032, 1.095,  0.202], nrm: [-0.15,  0.08,  0.98] },
      { pos: [ 0.095, 0.965,  0.206], nrm: [ 0.22,  0.04,  0.97] },
      { pos: [ 0.208, 0.840,  0.182], nrm: [ 0.52, -0.02,  0.85] },
      { pos: [ 0.276, 0.758,  0.104], nrm: [ 0.80, -0.04,  0.60] },
      { pos: [ 0.292, 0.738,  0.020], nrm: [ 0.99, -0.02,  0.08] },
      { pos: [ 0.274, 0.760, -0.066], nrm: [ 0.78,  0.00, -0.62] },
      { pos: [ 0.198, 0.865, -0.186], nrm: [ 0.45,  0.06, -0.89] },
      { pos: [ 0.062, 1.005, -0.202], nrm: [ 0.08,  0.10, -0.99] },
      { pos: [-0.080, 1.155, -0.192], nrm: [-0.30,  0.18, -0.94] },
      { pos: [-0.172, 1.255, -0.120], nrm: [-0.48,  0.62, -0.62] },
      { pos: [-0.182, 1.294, -0.005], nrm: [-0.36,  0.93, -0.04] },
      { pos: [-0.175, 1.265,  0.112], nrm: [-0.40,  0.68,  0.61] }
    ]
  },
  club_v1: {
    halfW: 0.026,
    outOff: 0.015,
    inOff: -0.004,
    basketPos: [0.305, 0.750, 0.030],
    basketRot: [0.04, 0.16, 0.08],
    basketScale: 0.72,
    anchors: [
      { pos: [-0.145, 1.405,  0.188], nrm: [-0.42,  0.16,  0.89] },
      { pos: [-0.045, 1.295,  0.202], nrm: [-0.16,  0.08,  0.98] },
      { pos: [ 0.072, 1.155,  0.198], nrm: [ 0.18,  0.04,  0.98] },
      { pos: [ 0.182, 1.010,  0.178], nrm: [ 0.48, -0.02,  0.88] },
      { pos: [ 0.270, 0.885,  0.118], nrm: [ 0.80, -0.04,  0.60] },
      { pos: [ 0.290, 0.860,  0.030], nrm: [ 0.99, -0.02,  0.08] },
      { pos: [ 0.268, 0.888, -0.068], nrm: [ 0.78,  0.00, -0.62] },
      { pos: [ 0.178, 1.025, -0.168], nrm: [ 0.44,  0.06, -0.90] },
      { pos: [ 0.045, 1.185, -0.178], nrm: [ 0.06,  0.10, -0.99] },
      { pos: [-0.085, 1.345, -0.172], nrm: [-0.32,  0.18, -0.93] },
      { pos: [-0.172, 1.468, -0.115], nrm: [-0.48,  0.62, -0.62] },
      { pos: [-0.178, 1.522, -0.005], nrm: [-0.36,  0.93, -0.04] },
      { pos: [-0.170, 1.478,  0.115], nrm: [-0.40,  0.68,  0.61] }
    ]
  },
  child: {
    halfW: 0.030,
    outOff: 0.018,
    inOff: -0.004,
    basketPos: [0.325, 0.790, 0.038],
    basketRot: [0.04, 0.16, 0.08],
    basketScale: 0.78,
    anchors: [
      { pos: [-0.158, 1.440,  0.215], nrm: [-0.40,  0.16,  0.90] },
      { pos: [-0.062, 1.330,  0.222], nrm: [-0.18,  0.08,  0.98] },
      { pos: [ 0.055, 1.200,  0.220], nrm: [ 0.16,  0.04,  0.99] },
      { pos: [ 0.180, 1.065,  0.192], nrm: [ 0.48, -0.02,  0.88] },
      { pos: [ 0.282, 0.945,  0.122], nrm: [ 0.80, -0.04,  0.60] },
      { pos: [ 0.305, 0.915,  0.038], nrm: [ 0.99, -0.02,  0.08] },
      { pos: [ 0.278, 0.948, -0.085], nrm: [ 0.78,  0.00, -0.62] },
      { pos: [ 0.165, 1.095, -0.225], nrm: [ 0.40,  0.06, -0.91] },
      { pos: [ 0.000, 1.255, -0.242], nrm: [ 0.00,  0.12, -0.99] },
      { pos: [-0.135, 1.410, -0.225], nrm: [-0.36,  0.20, -0.91] },
      { pos: [-0.192, 1.515, -0.135], nrm: [-0.48,  0.65, -0.59] },
      { pos: [-0.190, 1.560, -0.010], nrm: [-0.36,  0.93, -0.06] },
      { pos: [-0.180, 1.518,  0.122], nrm: [-0.38,  0.72,  0.58] }
    ]
  }
};

function resolveHarvestSlingFitProfileKey(preset) {
  const key = String(preset || '').trim();
  if (key === 'pathfinder_v2') return 'pathfinder_v2';
  if (key === 'adventurer_v2') return 'adventurer_v2';
  if (key === 'pathfinder' || key === 'adventurer') return 'club_v1';
  if (key === 'child' || key.startsWith('child_')) return 'child';
  return 'default';
}

const _harvestSlingStrapGeoCache = {};
function getHarvestSlingStrapGeo(profileKey = 'default') {
  const safeKey = HARVEST_SLING_FIT_PROFILES[profileKey] ? profileKey : 'default';
  if (_harvestSlingStrapGeoCache[safeKey]) return _harvestSlingStrapGeoCache[safeKey];

  const prof = HARVEST_SLING_FIT_PROFILES[safeKey];
  const anchors = prof.anchors;
  const halfW = prof.halfW;
  const outOff = prof.outOff;
  const inOff = prof.inOff;
  const rings = [];
  const count = anchors.length;
  for (let i = 0; i < count; i++) {
    const prev = anchors[(i - 1 + count) % count].pos;
    const curr = anchors[i].pos;
    const next = anchors[(i + 1) % count].pos;
    const tan = new THREE.Vector3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
    const nrm = new THREE.Vector3(anchors[i].nrm[0], anchors[i].nrm[1], anchors[i].nrm[2]).normalize();
    const side = new THREE.Vector3().crossVectors(tan, nrm).normalize();
    const pC = new THREE.Vector3(curr[0], curr[1], curr[2]);
    const pOL = pC.clone().addScaledVector(nrm, outOff).addScaledVector(side, -halfW);
    const pOR = pC.clone().addScaledVector(nrm, outOff).addScaledVector(side,  halfW);
    const pIL = pC.clone().addScaledVector(nrm, inOff).addScaledVector(side, -halfW);
    const pIR = pC.clone().addScaledVector(nrm, inOff).addScaledVector(side,  halfW);
    rings.push({
      ol: [pOL.x, pOL.y, pOL.z],
      or: [pOR.x, pOR.y, pOR.z],
      il: [pIL.x, pIL.y, pIL.z],
      ir: [pIR.x, pIR.y, pIR.z]
    });
  }

  const v = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    pushQuad(v, rings[i].ol, rings[i].or, rings[j].or, rings[j].ol);
    pushQuad(v, rings[i].or, rings[i].ir, rings[j].ir, rings[j].or);
    pushQuad(v, rings[i].ir, rings[i].il, rings[j].il, rings[j].ir);
    pushQuad(v, rings[i].il, rings[i].ol, rings[j].ol, rings[j].il);
  }
  const geo = markCachedGeo(buildBufferGeoFromTriangles(v));
  _harvestSlingStrapGeoCache[safeKey] = geo;
  return geo;
}

window.createHarvestSlingBagProp = function (scale = 1.0, fitPreset = 'default') {
  const rawPreset = (fitPreset && typeof fitPreset === 'object') ? fitPreset.preset : fitPreset;
  const profileKey = resolveHarvestSlingFitProfileKey(rawPreset);
  const profile = HARVEST_SLING_FIT_PROFILES[profileKey] || HARVEST_SLING_FIT_PROFILES.default;

  const root = new THREE.Group();
  root.name = 'harvestSlingBag';
  root.visible = false;
  if (scale !== 1.0) root.scale.setScalar(scale);

  const strapOpt = { roughness: 0.80, metalness: 0.05 };
  const strapMesh = createHeroClayMesh(getHarvestSlingStrapGeo(profileKey), '#855731', 0, 0, 0, strapOpt);
  strapMesh.name = 'harvestSlingStrap';
  root.add(strapMesh);

  // 왼쪽 허리춤(+X) 고리버들 엮음 바구니 본체 (캐릭터 체형에 맞게 위치·비율 보정)
  const basketGrp = new THREE.Group();
  basketGrp.name = 'harvestBasketBody';
  basketGrp.position.set(profile.basketPos[0], profile.basketPos[1], profile.basketPos[2]);
  basketGrp.rotation.set(profile.basketRot[0], profile.basketRot[1], profile.basketRot[2]);
  if (profile.basketScale !== 1.0) basketGrp.scale.setScalar(profile.basketScale);
  root.add(basketGrp);

  const reedBaseOpt = { roughness: 0.88, metalness: 0.02 };
  const reedLightOpt = { roughness: 0.85, metalness: 0.02 };

  // 가죽 끈과 바구니 상단 테두리 연결 고리 (앞·뒤)
  basketGrp.add(
    createHeroClayMesh(new THREE.BoxGeometry(0.036, 0.082, 0.048), '#6b4322', -0.045, 0.155,  0.125, strapOpt),
    createHeroClayMesh(new THREE.BoxGeometry(0.036, 0.082, 0.048), '#6b4322', -0.045, 0.155, -0.125, strapOpt)
  );

  // 바구니 원통 코어 + 어두운 안쪽 바닥 + 하단 마감 링
  const coreMesh = createHeroClayMesh(new THREE.CylinderGeometry(0.158, 0.124, 0.285, 10), '#b58445', 0, 0, 0, reedBaseOpt);
  const innerFloor = createHeroClayMesh(new THREE.CylinderGeometry(0.142, 0.136, 0.024, 10), '#4a3118', 0, 0.118, 0, { roughness: 0.95, metalness: 0.0, castShadow: false });
  const baseBand = createHeroClayMesh(new THREE.CylinderGeometry(0.131, 0.127, 0.034, 10), '#8f602b', 0, -0.130, 0, reedBaseOpt);
  basketGrp.add(coreMesh, innerFloor, baseBand);

  // 수평 고리버들 엮음 띠 4단 + 어긋난 세로/수평 직조 블록
  const ringHeights = [-0.082, -0.026, 0.030, 0.086];
  const ringCols = ['#c69553', '#a67437', '#bf8e4c', '#a97739'];
  ringHeights.forEach((ry, ri) => {
    const t = (ry + 0.142) / 0.285;
    const rad = 0.125 + (0.159 - 0.125) * t;
    const band = createHeroClayMesh(new THREE.CylinderGeometry(rad + 0.008, rad + 0.006, 0.036, 10), ringCols[ri], 0, ry, 0, reedLightOpt);
    basketGrp.add(band);

    const segCount = 8;
    const angOffset = (ri % 2) * (Math.PI / segCount);
    for (let si = 0; si < segCount; si++) {
      const a = angOffset + (si / segCount) * Math.PI * 2;
      const lx = Math.cos(a) * (rad + 0.011);
      const lz = Math.sin(a) * (rad + 0.011);
      const lug = createHeroClayMesh(
        new THREE.BoxGeometry(0.052, 0.028, 0.022),
        (si + ri) % 2 === 0 ? '#cf9f5d' : '#9c6a30',
        lx, ry, lz,
        { roughness: 0.86, metalness: 0.02, castShadow: false }
      );
      lug.rotation.y = -a + Math.PI * 0.5;
      basketGrp.add(lug);
    }
  });

  // 두툼한 상단 땋은 테두리 림
  const rimTorus = createHeroClayMesh(new THREE.TorusGeometry(0.158, 0.023, 6, 12), '#c89855', 0, 0.144, 0, reedLightOpt);
  rimTorus.rotation.x = Math.PI * 0.5;
  basketGrp.add(rimTorus);

  // -----------------------------------------------------------------------
  // 수확물 4종 내용물 서브그룹 (fish / wool / wheat / milk)
  // -----------------------------------------------------------------------
  const buildFishMesh = (tintA, tintB, tailUp = false) => {
    const fGrp = new THREE.Group();
    const fOpt = { roughness: 0.45, metalness: 0.18 };
    const bellyOpt = { roughness: 0.52, metalness: 0.12, castShadow: false };
    // 몸통 (머리 +Y 방향, 꼬리 -Y 방향 기준; tailUp이면 180도 뒤집음)
    const body = createHeroClayMesh(new THREE.CylinderGeometry(0.036, 0.022, 0.175, 6), tintA, 0, 0.01, 0, fOpt);
    body.scale.set(0.68, 1.0, 1.08);
    const belly = createHeroClayMesh(new THREE.BoxGeometry(0.032, 0.135, 0.052), tintB, 0, 0.005, 0.006, bellyOpt);
    const nose = createHeroClayMesh(new THREE.ConeGeometry(0.036, 0.068, 6), tintA, 0, 0.128, 0, fOpt);
    nose.scale.set(0.68, 1.0, 1.04);
    // V자 꼬리지느러미
    const tailL = createHeroClayMesh(new THREE.BoxGeometry(0.012, 0.064, 0.036), tintB, 0, -0.095, -0.016, bellyOpt);
    tailL.rotation.x = 0.42;
    const tailR = createHeroClayMesh(new THREE.BoxGeometry(0.012, 0.064, 0.036), tintB, 0, -0.095, 0.016, bellyOpt);
    tailR.rotation.x = -0.42;
    // 등지느러미 & 양쪽 눈
    const dorsal = createHeroClayMesh(new THREE.BoxGeometry(0.010, 0.068, 0.034), tintA, 0, 0.02, -0.044, bellyOpt);
    const eyeOpt = { roughness: 0.35, metalness: 0.10, castShadow: false };
    const eyeL = createHeroClayMesh(new THREE.BoxGeometry(0.010, 0.016, 0.016), '#1e293b', -0.023, 0.105, 0.014, eyeOpt);
    const eyeR = createHeroClayMesh(new THREE.BoxGeometry(0.010, 0.016, 0.016), '#1e293b',  0.023, 0.105, 0.014, eyeOpt);
    fGrp.add(body, belly, nose, tailL, tailR, dorsal, eyeL, eyeR);
    if (tailUp) fGrp.rotation.z = Math.PI;
    return fGrp;
  };

  // [1] 생선 (fish) — 은청색 물고기 4마리가 머리·꼬리로 입구 위로 삐져나옴
  const fishGrp = new THREE.Group();
  fishGrp.name = 'bagContent_fish';
  fishGrp.visible = false;
  const f1 = buildFishMesh('#8aa9c2', '#d3e1ec', false);
  f1.position.set(-0.045, 0.165, 0.038);
  f1.rotation.set(0.22, 0.45, 0.38);
  const f2 = buildFishMesh('#7596b0', '#c8d7e4', true);
  f2.position.set(0.055, 0.180, -0.035);
  f2.rotation.set(-0.28, -0.35, -0.34);
  const f3 = buildFishMesh('#96b4cc', '#dce7f0', true);
  f3.position.set(0.035, 0.165, 0.052);
  f3.rotation.set(0.32, 0.90, -0.26);
  const f4 = buildFishMesh('#6d8ea8', '#bfd0de', false);
  f4.position.set(-0.030, 0.155, -0.055);
  f4.rotation.set(-0.34, -0.75, 0.28);
  fishGrp.add(f1, f2, f3, f4);
  basketGrp.add(fishGrp);

  // [2] 양털 (wool) — 크림화이트 몽글몽글 양털 뭉치 수북이
  const woolGrp = new THREE.Group();
  woolGrp.name = 'bagContent_wool';
  woolGrp.visible = false;
  const woolOpt = { roughness: 0.92, metalness: 0.01 };
  const woolSpecs = [
    { x:  0.00, y: 0.175, z:  0.00, r: 0.088, col: '#faf6ec' },
    { x: -0.068, y: 0.155, z:  0.048, r: 0.068, col: '#f2ecdc' },
    { x:  0.072, y: 0.162, z:  0.042, r: 0.070, col: '#fffdf7' },
    { x: -0.058, y: 0.152, z: -0.056, r: 0.066, col: '#f4efe0' },
    { x:  0.062, y: 0.158, z: -0.052, r: 0.068, col: '#faf6ec' },
    { x:  0.008, y: 0.148, z:  0.092, r: 0.062, col: '#fffdf7' },
    { x: -0.012, y: 0.148, z: -0.092, r: 0.060, col: '#efe8d6' },
    { x:  0.092, y: 0.152, z: -0.005, r: 0.058, col: '#f7f2e5' },
    { x: -0.088, y: 0.146, z: -0.004, r: 0.056, col: '#f2ecdc' },
    { x:  0.018, y: 0.228, z:  0.012, r: 0.064, col: '#fffdf7' }
  ];
  woolSpecs.forEach((ws, wi) => {
    const puff = createHeroClayMesh(new THREE.DodecahedronGeometry(ws.r, 0), ws.col, ws.x, ws.y, ws.z, woolOpt);
    puff.rotation.set(wi * 0.6, wi * 0.9, wi * 0.4);
    woolGrp.add(puff);
  });
  basketGrp.add(woolGrp);

  // [3] 곡식 / 밀단 (wheat) — 황금빛 밀 줄기와 이삭들이 부채꼴로 솟아오름
  const wheatGrp = new THREE.Group();
  wheatGrp.name = 'bagContent_wheat';
  wheatGrp.visible = false;
  const stemOpt = { roughness: 0.84, metalness: 0.04 };
  const headOpt = { roughness: 0.78, metalness: 0.06 };
  const stalkAngles = [
    { x: -0.04, z:  0.04, rx:  0.22, rz: -0.28, h: 0.24 },
    { x:  0.04, z:  0.06, rx:  0.32, rz: -0.46, h: 0.26 },
    { x:  0.07, z:  0.01, rx:  0.08, rz: -0.56, h: 0.27 },
    { x:  0.05, z: -0.05, rx: -0.26, rz: -0.44, h: 0.25 },
    { x: -0.02, z: -0.05, rx: -0.20, rz: -0.22, h: 0.24 },
    { x:  0.01, z:  0.00, rx:  0.04, rz: -0.34, h: 0.28 },
    { x:  0.08, z:  0.05, rx:  0.24, rz: -0.62, h: 0.23 }
  ];
  stalkAngles.forEach((sa, si) => {
    const sGrp = new THREE.Group();
    sGrp.position.set(sa.x, 0.095, sa.z);
    sGrp.rotation.set(sa.rx, si * 0.35, sa.rz);
    const stem = createHeroClayMesh(new THREE.CylinderGeometry(0.007, 0.010, sa.h, 5), '#c99636', 0, sa.h * 0.5, 0, stemOpt);
    sGrp.add(stem);
    for (let gi = 0; gi < 4; gi++) {
      const gy = sa.h * 0.68 + gi * 0.032;
      const gxOff = (gi % 2 === 0 ? -1 : 1) * 0.011;
      const grain = createHeroClayMesh(
        new THREE.DodecahedronGeometry(0.021 - gi * 0.002, 0),
        (gi % 2 === 0) ? '#e3b64b' : '#cfa037',
        gxOff, gy, 0, headOpt
      );
      grain.scale.set(0.85, 1.38, 0.78);
      grain.rotation.z = (gi % 2 === 0 ? 0.32 : -0.32);
      sGrp.add(grain);
    }
    const awn = createHeroClayMesh(new THREE.ConeGeometry(0.009, 0.052, 4), '#ebd078', 0, sa.h + 0.055, 0, headOpt);
    sGrp.add(awn);
    wheatGrp.add(sGrp);
  });
  basketGrp.add(wheatGrp);

  // [4] 양젖 (milk) — 테라코타 양손잡이 점토 항아리 + 하얀 양젖
  const milkGrp = new THREE.Group();
  milkGrp.name = 'bagContent_milk';
  milkGrp.visible = false;
  const jugPivot = new THREE.Group();
  jugPivot.position.set(0.005, 0.145, 0.0);
  jugPivot.rotation.set(0.05, 0.25, -0.08);
  const clayOpt = { roughness: 0.80, metalness: 0.05 };
  const jugBelly = createHeroClayMesh(new THREE.CylinderGeometry(0.098, 0.072, 0.145, 10), '#c87245', 0, -0.025, 0, clayOpt);
  const jugShoulder = createHeroClayMesh(new THREE.CylinderGeometry(0.054, 0.098, 0.058, 10), '#c26b3f', 0, 0.074, 0, clayOpt);
  const jugNeck = createHeroClayMesh(new THREE.CylinderGeometry(0.050, 0.056, 0.055, 10), '#b86237', 0, 0.125, 0, clayOpt);
  const jugRim = createHeroClayMesh(new THREE.TorusGeometry(0.056, 0.015, 6, 10), '#d68153', 0, 0.155, 0, clayOpt);
  jugRim.rotation.x = Math.PI * 0.5;
  const milkTop = createHeroClayMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 10), '#fffdf4', 0, 0.151, 0, { roughness: 0.45, metalness: 0.04, castShadow: false });
  const handleL = createHeroClayMesh(new THREE.TorusGeometry(0.036, 0.011, 5, 8), '#b25b31', -0.068, 0.092, 0, clayOpt);
  handleL.scale.set(0.75, 1.15, 0.85);
  const handleR = createHeroClayMesh(new THREE.TorusGeometry(0.036, 0.011, 5, 8), '#b25b31',  0.068, 0.092, 0, clayOpt);
  handleR.scale.set(0.75, 1.15, 0.85);
  jugPivot.add(jugBelly, jugShoulder, jugNeck, jugRim, milkTop, handleL, handleR);
  milkGrp.add(jugPivot);
  basketGrp.add(milkGrp);

  const contentGroups = { fish: fishGrp, wool: woolGrp, wheat: wheatGrp, milk: milkGrp };
  let currentGood = null;
  const setContent = (goodId) => {
    const key = (goodId && contentGroups[goodId]) ? String(goodId) : null;
    currentGood = key;
    root.visible = Boolean(key);
    Object.keys(contentGroups).forEach(k => {
      contentGroups[k].visible = (k === key);
    });
    return key;
  };
  root.userData._harvestSlingBag = { contentGroups, fitProfile: profileKey, getCurrent: () => currentGood };

  return {
    group: root,
    basketGroup: basketGrp,
    contentGroups,
    fitProfile: profileKey,
    setContent,
    getCurrent: () => currentGood
  };
};

// -------------------------------------------------------------------------
// [1세기 이스라엘 가시 식물 3종] 가시버넷(burnet) · 가시넝쿨(bramble) · 들엉겅퀴(thistle)
// - 싱글플레이(씨 뿌리는 자의 비유) & 멀티플레이 5단계 농사(2단계 넝쿨 치우기) 공용 에셋
// -------------------------------------------------------------------------
window.createIsraelThornyFloraMesh = function (variant = 'bramble', seed = 101, scale = 1.0) {
  const s = Number(scale) > 0 ? Number(scale) : 1.0;
  const vKey = (variant === 'burnet' || variant === 'thistle') ? variant : 'bramble';
  const g = new THREE.Group();
  g.userData.floraVariant = vKey;

  const h = (n) => {
    const x = Math.sin((seed + n) * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const mk = (geo, hex, x = 0, y = 0, z = 0, shadow = false) =>
    createLowPolyMesh(geo, hex, x, y, z, shadow);

  const upVec = new THREE.Vector3(0, 1, 0);
  const placeSeg = (p1, p2, rB, rT, hex, shadow = false) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = Math.max(0.02, dir.length());
    const segGeo = new THREE.CylinderGeometry(rT, rB, len, 4);
    segGeo.translate(0, len * 0.5, 0);
    const m = mk(segGeo, hex, p1.x, p1.y, p1.z, shadow);
    m.quaternion.setFromUnitVectors(upVec, dir.normalize());
    g.add(m);
    return m;
  };

  if (vKey === 'burnet') {
    // [1] 가시버넷 (Thorny Burnet): 낮고 둥글게 뭉친 회갈색 가시 덤불 반구형 덤불 + 바닥 돌
    const core = mk(new THREE.DodecahedronGeometry(0.28 * s, 0), '#695e52', 0, 0.11 * s, 0, true);
    core.scale.set(1.45, 0.52, 1.40);
    g.add(core);

    const twigCols = ['#8d8070', '#726658', '#a69a88', '#5d5246'];
    const branchCount = 26;
    for (let i = 0; i < branchCount; i++) {
      const ang = (i / branchCount) * Math.PI * 2 + (h(i * 3) - 0.5) * 0.28;
      const tilt = 0.24 + h(i * 3 + 1) * 0.94; // 0.24..1.18 rad
      const len = (0.30 + h(i * 3 + 2) * 0.24) * s;
      const ox = Math.cos(ang) * (0.04 + h(i * 5) * 0.14) * s;
      const oz = Math.sin(ang) * (0.04 + h(i * 5 + 1) * 0.14) * s;
      const oy = 0.04 * s;
      const dirX = Math.cos(ang) * Math.sin(tilt);
      const dirY = Math.cos(tilt);
      const dirZ = Math.sin(ang) * Math.sin(tilt);

      const pStart = new THREE.Vector3(ox, oy, oz);
      const pMid = new THREE.Vector3(
        ox + dirX * len * 0.55 + (h(i * 7) - 0.5) * 0.05 * s,
        oy + dirY * len * 0.55,
        oz + dirZ * len * 0.55 + (h(i * 7 + 1) - 0.5) * 0.05 * s
      );
      const pEnd = new THREE.Vector3(ox + dirX * len, oy + dirY * len, oz + dirZ * len);
      const col = twigCols[i % twigCols.length];
      placeSeg(pStart, pMid, 0.022 * s, 0.015 * s, col, false);
      placeSeg(pMid, pEnd, 0.015 * s, 0.008 * s, twigCols[(i + 1) % twigCols.length], false);

      // Y자 갈래 가시 팁
      const forkAng = ang + (i % 2 === 0 ? 0.45 : -0.45);
      const forkTip = new THREE.Vector3(
        pMid.x + Math.cos(forkAng) * 0.13 * s,
        pMid.y + 0.09 * s,
        pMid.z + Math.sin(forkAng) * 0.13 * s
      );
      placeSeg(pMid, forkTip, 0.012 * s, 0.004 * s, twigCols[(i + 2) % twigCols.length], false);

      // 끝부분 날카로운 가시 콘
      const spine = mk(new THREE.ConeGeometry(0.014 * s, 0.12 * s, 4), '#b5a896', pEnd.x, pEnd.y, pEnd.z, false);
      spine.quaternion.setFromUnitVectors(upVec, new THREE.Vector3().subVectors(pEnd, pMid).normalize());
      g.add(spine);
    }

    // 바닥 작은 돌 4개 & 마른 잔잎
    for (let pi = 0; pi < 4; pi++) {
      const pa = (pi / 4) * Math.PI * 2 + h(90 + pi) * 0.6;
      const pr = (0.36 + h(95 + pi) * 0.14) * s;
      const peb = mk(
        new THREE.DodecahedronGeometry((0.065 + h(100 + pi) * 0.03) * s, 0),
        pi % 2 === 0 ? '#9c9488' : '#78716c',
        Math.cos(pa) * pr, 0.035 * s, Math.sin(pa) * pr, false
      );
      peb.scale.set(1.2, 0.65, 1.0);
      g.add(peb);
    }
    return g;
  }

  if (vKey === 'thistle') {
    // [3] 들엉겅퀴 (Wild Thistle): 톱니 가시 잎 로제트 + 줄기 + 보라색 엉겅퀴 꽃송이
    const leafCols = ['#6f835f', '#556847', '#83956e'];
    const stemCols = ['#7b7846', '#646f41', '#88824d'];
    const flowerCols = ['#a855f7', '#c084fc', '#9333ea'];

    // 바닥 가시 잎 로제트 11장
    for (let li = 0; li < 11; li++) {
      const la = (li / 11) * Math.PI * 2 + (h(20 + li) - 0.5) * 0.25;
      const lLen = (0.28 + h(35 + li) * 0.16) * s;
      const leafGrp = new THREE.Group();
      leafGrp.position.set(Math.cos(la) * 0.06 * s, 0.06 * s, Math.sin(la) * 0.06 * s);
      leafGrp.rotation.y = -la + Math.PI * 0.5;
      leafGrp.rotation.x = 0.55 + h(50 + li) * 0.35;

      const blade = mk(new THREE.ConeGeometry(0.075 * s, lLen, 4), leafCols[li % leafCols.length], 0, lLen * 0.5, 0, false);
      blade.scale.set(1.3, 1.0, 0.25);
      leafGrp.add(blade);
      // 톱니 가시 돌기 좌우
      [-1, 1].forEach((side, si) => {
        const spk = mk(new THREE.ConeGeometry(0.022 * s, 0.09 * s, 4), '#a3b18a', side * 0.055 * s, lLen * (0.42 + si * 0.16), 0, false);
        spk.rotation.z = side * -0.78;
        leafGrp.add(spk);
      });
      g.add(leafGrp);
    }

    // 6개 곧게 뻗은 꽃줄기 + 줄기잎 + 꽃받침 + 보라빛 꽃송이
    const stalkSpecs = [
      { ax:  0.00, az:  0.00, h: 0.78, tx:  0.03, tz: -0.02 },
      { ax: -0.11, az:  0.07, h: 0.68, tx: -0.22, tz:  0.14 },
      { ax:  0.12, az:  0.05, h: 0.72, tx:  0.24, tz:  0.11 },
      { ax: -0.06, az: -0.11, h: 0.64, tx: -0.15, tz: -0.22 },
      { ax:  0.09, az: -0.09, h: 0.60, tx:  0.18, tz: -0.19 },
      { ax:  0.02, az:  0.12, h: 0.54, tx:  0.05, tz:  0.23 }
    ];
    stalkSpecs.forEach((st, si) => {
      const p0 = new THREE.Vector3(st.ax * s, 0.02 * s, st.az * s);
      const p1 = new THREE.Vector3(st.tx * s, st.h * s, st.tz * s);
      placeSeg(p0, p1, 0.026 * s, 0.017 * s, stemCols[si % stemCols.length], si === 0);

      // 줄기 중간 가시잎
      const midP = new THREE.Vector3().lerpVectors(p0, p1, 0.48);
      const sLeaf = mk(new THREE.ConeGeometry(0.048 * s, 0.16 * s, 4), leafCols[(si + 1) % leafCols.length], midP.x, midP.y, midP.z, false);
      sLeaf.rotation.set(0.65, si * 1.3, 0.55);
      sLeaf.scale.set(1.1, 1.0, 0.28);
      g.add(sLeaf);

      // 녹갈색 가시 꽃받침 + 보라색 꽃술
      const calyx = mk(new THREE.DodecahedronGeometry(0.068 * s, 0), '#5c6a43', p1.x, p1.y + 0.01 * s, p1.z, false);
      calyx.scale.set(1.0, 1.12, 1.0);
      const bloom = mk(new THREE.CylinderGeometry(0.066 * s, 0.040 * s, 0.088 * s, 6), flowerCols[si % flowerCols.length], p1.x, p1.y + 0.075 * s, p1.z, false);
      const crown = mk(new THREE.DodecahedronGeometry(0.052 * s, 0), flowerCols[(si + 1) % flowerCols.length], p1.x, p1.y + 0.11 * s, p1.z, false);
      crown.scale.set(1.0, 0.65, 1.0);
      g.add(calyx, bloom, crown);
    });
    return g;
  }

  // [2] 가시넝쿨 (Thorny Brambles): 얽혀 아치형으로 뻗은 적갈색·올리브색 곡선 줄기 + 가시 + 작은 잎
  const canePalette = ['#753d2c', '#4d5d2b', '#5c2e20', '#3e4d23', '#6b3626'];
  const leafPalette = ['#526430', '#6e7b3f', '#7a5b32'];
  const caneCount = 5;
  for (let ci = 0; ci < caneCount; ci++) {
    const baseAng = (ci / caneCount) * Math.PI * 2 + (h(ci * 4) - 0.5) * 0.45;
    const span = (0.46 + h(ci * 4 + 1) * 0.18) * s;
    const archH = (0.34 + h(ci * 4 + 2) * 0.24) * s;
    const lat = (h(ci * 4 + 3) - 0.5) * 0.22 * s;
    const perpX = -Math.sin(baseAng);
    const perpZ = Math.cos(baseAng);

    const pts = [];
    const segs = 6;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const along = (t - 0.5) * 2.0 * span;
      const archY = Math.sin(t * Math.PI) * archH + 0.03 * s;
      const wiggle = Math.sin(t * Math.PI * 2 + ci) * 0.09 * s + lat * Math.sin(t * Math.PI);
      pts.push(new THREE.Vector3(
        Math.cos(baseAng) * along + perpX * wiggle,
        archY,
        Math.sin(baseAng) * along + perpZ * wiggle
      ));
    }

    const caneCol = canePalette[ci % canePalette.length];
    for (let k = 0; k < segs; k++) {
      const r0 = (0.028 - k * 0.002) * s;
      const r1 = (0.025 - k * 0.002) * s;
      placeSeg(pts[k], pts[k + 1], r0, r1, caneCol, ci < 2 && k === 2);

      // 마디마다 뾰족한 가시 1~2개
      const mp = pts[k + 1];
      if (k < segs - 1) {
        const thornDir = new THREE.Vector3(
          perpX * ((k + ci) % 2 === 0 ? 1 : -1) * 0.7,
          0.75,
          perpZ * ((k + ci) % 2 === 0 ? 1 : -1) * 0.7
        ).normalize();
        const thorn = mk(new THREE.ConeGeometry(0.018 * s, 0.095 * s, 4), '#4a2518', mp.x, mp.y, mp.z, false);
        thorn.quaternion.setFromUnitVectors(upVec, thornDir);
        g.add(thorn);
      }
      // 드문드문 달린 작은 덩굴 잎사귀
      if ((k + ci) % 2 === 1 && k < segs - 1) {
        const leaf = mk(new THREE.OctahedronGeometry(0.052 * s, 0), leafPalette[(k + ci) % leafPalette.length], mp.x + perpX * 0.035 * s, mp.y + 0.02 * s, mp.z + perpZ * 0.035 * s, false);
        leaf.scale.set(1.25, 0.26, 0.78);
        leaf.rotation.set(0.35, baseAng + k, 0.25);
        g.add(leaf);
      }
    }
  }

  // 넝쿨이 감고 있는 작은 바닥 돌 2개
  for (let ri = 0; ri < 2; ri++) {
    const rk = mk(
      new THREE.DodecahedronGeometry((0.12 + ri * 0.03) * s, 0),
      ri === 0 ? '#a8a29e' : '#8c857b',
      (ri === 0 ? -0.16 : 0.18) * s, 0.06 * s, (ri === 0 ? 0.10 : -0.12) * s, true
    );
    rk.scale.set(1.25, 0.62, 1.05);
    g.add(rk);
  }
  return g;
};

const SHEPHERD_CLAY_PALETTE = {
  skin: '#ebb48c',
  hair: '#5a351c',
  beard: '#553219',
  brow: '#4c2c16',
  eye: '#261a14',
  mouth: '#a5674b',
  headcloth: '#e2d7c2',
  headclothShade: '#cfc1a6',
  headband: '#5a3820',
  headbandDark: '#442815',
  tunic: '#c6b08c',
  tunicTrim: '#b39b74',
  mantle: '#a98a5f',
  mantleShade: '#94754d',
  belt: '#5e381d',
  leather: '#7d4a26',
  leatherDark: '#5b3317',
  rope: '#8d6a42',
  stone: '#7b7873',
  wood: '#724622',
  woodDark: '#583316',
  sandal: '#6a3f1f',
  sandalSole: '#4a2a14'
};

window.createShepherdStaffMesh = function (scale = 1.0) {
  const sp = SHEPHERD_CLAY_PALETTE;
  const s = scale || 1.0;
  const g = new THREE.Group();
  g.name = 'shepherdStaff';
  const upVec = new THREE.Vector3(0, 1, 0);

  const pts = [
    new THREE.Vector3(0.00, -0.80 * s,  0.00),
    new THREE.Vector3(0.01 * s, -0.40 * s, -0.01 * s),
    new THREE.Vector3(0.00,  0.00,  0.00),
    new THREE.Vector3(-0.01 * s, 0.34 * s,  0.01 * s),
    new THREE.Vector3(0.00,  0.60 * s,  0.00),
    new THREE.Vector3(0.035 * s, 0.72 * s, 0.00),
    new THREE.Vector3(0.115 * s, 0.77 * s, 0.00),
    new THREE.Vector3(0.185 * s, 0.72 * s, 0.00),
    new THREE.Vector3(0.195 * s, 0.62 * s, 0.00),
    new THREE.Vector3(0.140 * s, 0.57 * s, 0.00)
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const pA = pts[i], pB = pts[i + 1];
    const delta = new THREE.Vector3().subVectors(pB, pA);
    const len = delta.length();
    if (len < 1e-4) continue;
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const r0 = (i === 0) ? 0.024 * s : (i >= 6 ? 0.022 * s : 0.028 * s);
    const r1 = (i >= 6) ? 0.024 * s : 0.028 * s;
    const seg = createLowPolyMesh(
      new THREE.CylinderGeometry(r1, r0, len * 1.12, 6),
      i % 2 === 0 ? sp.wood : sp.woodDark,
      mid.x, mid.y, mid.z,
      true
    );
    seg.quaternion.setFromUnitVectors(upVec, delta.normalize());
    g.add(seg);
  }
  const endCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.025 * s, 0), sp.woodDark, pts[pts.length - 1].x, pts[pts.length - 1].y, 0, false);
  g.add(endCap);
  g.rotation.x = 0.30;
  return g;
};

function createShepherdHeadclothGroup() {
  const sp = SHEPHERD_CLAY_PALETTE;
  const grp = new THREE.Group();
  grp.name = 'shepherdHeadcloth';
  const cOpt = { roughness: 0.90, metalness: 0.02 };

  const bangs = [
    [-0.10, 0.145, 0.228, 0.95, 0.62, 0.65],
    [ 0.00, 0.158, 0.236, 1.05, 0.60, 0.66],
    [ 0.10, 0.145, 0.228, 0.95, 0.62, 0.65],
    [-0.225, 0.08, 0.095, 0.55, 0.92, 0.62],
    [ 0.225, 0.08, 0.095, 0.55, 0.92, 0.62]
  ];
  bangs.forEach((b, i) => {
    const m = createHeroClayMesh(new THREE.DodecahedronGeometry(0.085, 0), sp.hair, b[0], b[1], b[2], { roughness: 0.88, metalness: 0.03, castShadow: false });
    m.scale.set(b[3], b[4], b[5]);
    m.rotation.y = (i - 1) * 0.16;
    grp.add(m);
  });

  const crown = createHeroClayMesh(new THREE.IcosahedronGeometry(0.296, 1), sp.headcloth, 0, 0.092, -0.055, cOpt);
  crown.scale.set(1.06, 0.96, 1.04);
  grp.add(crown);

  const browRoll = createHeroClayMesh(new THREE.CylinderGeometry(0.295, 0.308, 0.095, 10, 1, false, Math.PI * 0.16, Math.PI * 0.68), sp.headcloth, 0, 0.205, 0.015, { ...cOpt, castShadow: false });
  browRoll.rotation.y = Math.PI;
  grp.add(browRoll);

  const backDrape = createHeroClayMesh(new THREE.CylinderGeometry(0.285, 0.365, 0.44, 10), sp.headcloth, 0, -0.115, -0.105, cOpt);
  backDrape.scale.set(1.04, 1.0, 0.82);
  grp.add(backDrape);

  [-1, 1].forEach(side => {
    const cheekFold = createHeroClayMesh(new THREE.BoxGeometry(0.095, 0.38, 0.19), sp.headclothShade, side * 0.292, -0.105, -0.055, cOpt);
    cheekFold.rotation.set(0.08, side * 0.14, side * -0.12);
    grp.add(cheekFold);
  });

  const upVec = new THREE.Vector3(0, 1, 0);
  const segs = 16;
  [0.145, 0.188].forEach((rowY, rowIdx) => {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(
        Math.sin(a) * 0.305,
        rowY + Math.sin(a * 3 + rowIdx) * 0.008 + (Math.cos(a) > 0 ? 0.015 : -0.010),
        -0.025 + Math.cos(a) * 0.295
      ));
    }
    for (let i = 0; i < segs; i++) {
      const pA = pts[i], pB = pts[(i + 1) % segs];
      const delta = new THREE.Vector3().subVectors(pB, pA);
      const len = delta.length();
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const seg = createHeroClayMesh(
        new THREE.CylinderGeometry(0.022, 0.024, len * 1.12, 6),
        ((i + rowIdx) % 2 === 0) ? sp.headband : sp.headbandDark,
        mid.x, mid.y, mid.z,
        { roughness: 0.88, metalness: 0.02, castShadow: false }
      );
      seg.quaternion.setFromUnitVectors(upVec, delta.normalize());
      grp.add(seg);
    }
  });

  return grp;
}

function createShepherdArm(isLeft) {
  const sp = SHEPHERD_CLAY_PALETTE;
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.285, 1.375, 0.0);

  const pivot = new THREE.Group();
  pivot.rotation.z = side * 0.16;

  const shCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.072, 0), isLeft ? sp.mantle : sp.tunic, -side * 0.018, -0.032, 0);
  shCap.scale.set(0.92, 0.82, 0.92);
  const upperSleeve = createHeroClayMesh(new THREE.CylinderGeometry(0.078, 0.095, 0.245, 8), sp.tunic, 0, -0.14, 0);
  pivot.add(shCap, upperSleeve);

  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, -0.24, 0);
  lowerArmGrp.rotation.z = -side * 0.08;

  const lowerSleeve = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.082, 0.22, 8), sp.tunic, 0, -0.105, 0);
  const cuffTrim = createHeroClayMesh(new THREE.CylinderGeometry(0.085, 0.088, 0.024, 8), sp.tunicTrim, 0, -0.215, 0, { roughness: 0.86, metalness: 0.02, castShadow: false });
  const wristSkin = createHeroClayMesh(new THREE.CylinderGeometry(0.056, 0.052, 0.05, 7), sp.skin, 0, -0.24, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });

  const palm = createHeroClayMesh(new THREE.CylinderGeometry(0.058, 0.052, 0.092, 6), sp.skin, 0, -0.292, 0.008, { roughness: 0.84, metalness: 0.02 });
  palm.scale.set(0.84, 1.0, 1.04);
  const fingers = createHeroClayMesh(getZacchaeusFingersGeo(isLeft), sp.skin, 0, -0.326, 0.010, { roughness: 0.84, metalness: 0.02 });
  const thumb = createHeroClayMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.068, 6), sp.skin, -side * 0.046, -0.304, 0.050, { roughness: 0.84, metalness: 0.02, castShadow: false });
  thumb.rotation.x = 0.28;
  thumb.rotation.z = side * 0.16;

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.312, 0.012);

  const wristPivot = wrapWristPivot(-0.245, [palm, fingers, thumb, gripPoint]);
  lowerArmGrp.add(lowerSleeve, cuffTrim, wristSkin, wristPivot);
  pivot.add(lowerArmGrp);
  armGrp.add(pivot);
  return armGrp;
}

function createShepherdGearGroup() {
  const sp = SHEPHERD_CLAY_PALETTE;
  const g = new THREE.Group();
  g.name = 'shepherdGear';
  const mOpt = { roughness: 0.90, metalness: 0.02 };
  const lOpt = { roughness: 0.72, metalness: 0.08 };

  const shoulderCap = createHeroClayMesh(new THREE.IcosahedronGeometry(0.145, 0), sp.mantle, -0.205, 1.48, 0.0, mOpt);
  shoulderCap.scale.set(1.08, 0.56, 1.35);
  g.add(shoulderCap);

  [1, -1].forEach(zSign => {
    const diagBand = createHeroClayMesh(new THREE.BoxGeometry(0.24, 0.62, 0.085), zSign > 0 ? sp.mantle : sp.mantleShade, -0.025, 1.24, zSign * 0.165, mOpt);
    diagBand.rotation.set(zSign * 0.08, 0, zSign > 0 ? 0.52 : -0.52);
    const hipDrape = createHeroClayMesh(new THREE.BoxGeometry(0.32, 0.42, 0.085), sp.mantleShade, 0.06, 0.86, zSign * 0.195, mOpt);
    hipDrape.rotation.set(zSign * 0.16, 0, zSign > 0 ? 0.28 : -0.28);
    g.add(diagBand, hipDrape);
  });

  const waistBelt = createHeroClayMesh(new THREE.CylinderGeometry(0.248, 0.258, 0.095, 10), sp.belt, 0, 1.035, 0, lOpt);
  waistBelt.scale.set(1.06, 1.0, 0.80);
  const beltBuckle = createHeroClayMesh(new THREE.BoxGeometry(0.08, 0.088, 0.04), sp.leather, 0.03, 1.035, 0.205, lOpt);
  g.add(waistBelt, beltBuckle);

  [1, -1].forEach(zSign => {
    const strap = createHeroClayMesh(new THREE.BoxGeometry(0.048, 0.68, 0.036), sp.leatherDark, -0.02, 1.25, zSign * 0.178, lOpt);
    strap.rotation.set(zSign * 0.07, 0, zSign > 0 ? -0.56 : 0.56);
    g.add(strap);
  });
  const bag = new THREE.Group();
  bag.position.set(-0.275, 0.87, -0.02);
  bag.rotation.z = -0.10;
  const bagBody = createHeroClayMesh(new THREE.DodecahedronGeometry(0.145, 0), sp.leather, 0, 0, 0, lOpt);
  bagBody.scale.set(0.68, 1.12, 0.96);
  const bagFlap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.132, 0), sp.leatherDark, -0.02, 0.055, 0, lOpt);
  bagFlap.scale.set(0.62, 0.72, 0.95);
  const bagStrapTab = createHeroClayMesh(new THREE.BoxGeometry(0.025, 0.11, 0.045), sp.wood, -0.088, 0.02, 0, lOpt);
  bag.add(bagBody, bagFlap, bagStrapTab);
  g.add(bag);

  const flute = createHeroClayMesh(new THREE.CylinderGeometry(0.026, 0.022, 0.30, 6), sp.wood, 0.245, 0.95, 0.09, lOpt);
  flute.rotation.set(0.18, 0, 0.22);
  const slingCord = createHeroClayMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.20, 5), sp.rope, 0.20, 0.92, 0.19, lOpt);
  slingCord.rotation.z = -0.12;
  const slingCup = createHeroClayMesh(new THREE.DodecahedronGeometry(0.055, 0), sp.leatherDark, 0.185, 0.80, 0.205, lOpt);
  slingCup.scale.set(1.0, 0.85, 0.82);
  const slingStone = createHeroClayMesh(new THREE.DodecahedronGeometry(0.044, 0), sp.stone, 0.185, 0.815, 0.215, { roughness: 0.92, metalness: 0.02, castShadow: false });
  g.add(flute, slingCord, slingCup, slingStone);

  return g;
}

window.createJesusCrownOfThornsGroup = function () {
  const crown = new THREE.Group();
  crown.name = 'crownOfThorns';
  // getTurnaroundWavyHairShellGeo() Row 2(y=0.195, rx=0.336, rz=0.324, cz=-0.018) 위 이마~관자놀이 둘레에 딱 맞게 안착
  crown.position.set(0, 0.215, -0.018);
  crown.rotation.x = -0.10;

  const vineOpt  = { roughness: 0.90, metalness: 0.03 };
  const thornOpt = { roughness: 0.84, metalness: 0.04, castShadow: false };
  const upVec = new THREE.Vector3(0, 1, 0);

  // 2겹 엇갈려 엮인 굵은 가시나무 줄기 링
  const segCount = 16;
  const bandSpecs = [
    { rx: 0.340, rz: 0.328, yOff:  0.004, waveAmpY: 0.022, waveAmpR: 0.012, phase: 0.0, col: '#5c4028', r: 0.025 },
    { rx: 0.348, rz: 0.336, yOff: -0.004, waveAmpY: 0.020, waveAmpR: 0.014, phase: Math.PI * 0.65, col: '#47301d', r: 0.021 }
  ];

  bandSpecs.forEach(sp => {
    const pts = [];
    for (let i = 0; i < segCount; i++) {
      const a = (i / segCount) * Math.PI * 2;
      const rMod = Math.sin(a * 4.0 + sp.phase) * sp.waveAmpR;
      const yMod = Math.sin(a * 3.0 + sp.phase) * sp.waveAmpY;
      pts.push(new THREE.Vector3(
        Math.sin(a) * (sp.rx + rMod),
        sp.yOff + yMod,
        Math.cos(a) * (sp.rz + rMod)
      ));
    }
    for (let i = 0; i < segCount; i++) {
      const pA = pts[i];
      const pB = pts[(i + 1) % segCount];
      const delta = new THREE.Vector3().subVectors(pB, pA);
      const len = delta.length();
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const segGeo = new THREE.CylinderGeometry(sp.r * 0.90, sp.r * 1.06, len * 1.14, 5);
      const seg = createHeroClayMesh(segGeo, (i % 2 === 0) ? sp.col : '#5c4028', mid.x, mid.y, mid.z, vineOpt);
      seg.quaternion.setFromUnitVectors(upVec, delta.normalize());
      crown.add(seg);
    }
  });

  // 360도 모든 방향에서 실루엣이 또렷이 읽히는 15개의 가시
  const thornCount = 15;
  const thornGeo = new THREE.ConeGeometry(0.017, 0.108, 4);
  for (let i = 0; i < thornCount; i++) {
    const a = (i / thornCount) * Math.PI * 2 + 0.12;
    const baseX = Math.sin(a) * 0.344;
    const baseZ = Math.cos(a) * 0.332;
    const baseY = ((i % 2 === 0) ? 0.016 : -0.010) + Math.sin(a * 3.0) * 0.012;

    const dir = new THREE.Vector3(
      Math.sin(a) * 0.78,
      (i % 2 === 0) ? 0.66 : 0.34,
      Math.cos(a) * 0.78
    );
    // 뒤쪽(z < -0.20) 가시는 십자가 가로대와의 여유를 위해 위쪽·바깥쪽 위주로 뻗도록 보정
    if (baseZ < -0.20) {
      dir.y = Math.max(dir.y, 0.72);
      dir.z *= 0.68;
    }
    dir.normalize();

    const thorn = createHeroClayMesh(
      thornGeo,
      (i % 2 === 0) ? '#735334' : '#47301d',
      baseX + dir.x * 0.044,
      baseY + dir.y * 0.044,
      baseZ + dir.z * 0.044,
      thornOpt
    );
    thorn.quaternion.setFromUnitVectors(upVec, dir);
    crown.add(thorn);
  }

  return crown;
};

// =========================================================================
// [중풍병자 5면 턴어라운드 & 들것 레퍼런스 기반 전용 조형 파츠]
// =========================================================================
const PARALYTIC_CLAY_PALETTE = {
  skin: '#eec4a0',
  hair: '#3d2a1f',
  hairShade: '#2e1f17',
  beard: '#352319',
  brow: '#352319',
  eye: '#211712',
  mouth: '#b6765d',
  headband: '#9e7d56',
  headbandDark: '#7f6240',
  tunic: '#c97e59',
  tunicTrim: '#b26845',
  rope: '#6b4c35',
  ropeDark: '#523927',
  sandal: '#7a4f30',
  sandalSole: '#4e311d'
};

function createParalyticHairAndHeadbandGroup() {
  const pp = PARALYTIC_CLAY_PALETTE;
  const hairGrp = new THREE.Group();
  hairGrp.name = 'paralyticHair';
  const hOpt = { roughness: 0.88, metalness: 0.03 };

  hairGrp.add(createHeroClayMesh(getHeroBoyHairCapGeo(), pp.hair, 0, 0, 0, hOpt));

  const curls = [
    [ 0.000, 0.305,  0.145, 1.18, 0.82, 0.96, false],
    [-0.125, 0.295,  0.135, 1.02, 0.82, 0.94, false],
    [ 0.125, 0.295,  0.135, 1.02, 0.82, 0.94, false],
    [-0.220, 0.255,  0.085, 0.96, 0.88, 0.94, false],
    [ 0.220, 0.255,  0.085, 0.96, 0.88, 0.94, false],
    [ 0.000, 0.330, -0.025, 1.28, 0.78, 1.25, true],
    [-0.145, 0.305, -0.055, 1.05, 0.84, 1.05, true],
    [ 0.145, 0.305, -0.055, 1.05, 0.84, 1.05, true],
    [-0.235, 0.205, -0.065, 0.92, 0.95, 1.02, true],
    [ 0.235, 0.205, -0.065, 0.92, 0.95, 1.02, true],
    [ 0.000, 0.220, -0.225, 1.32, 0.95, 0.92, true],
    [-0.155, 0.165, -0.215, 1.02, 0.96, 0.92, true],
    [ 0.155, 0.165, -0.215, 1.02, 0.96, 0.92, true],
    [ 0.000, 0.035, -0.255, 1.38, 0.90, 0.84, true]
  ];
  curls.forEach((c, idx) => {
    const m = createHeroClayMesh(
      new THREE.DodecahedronGeometry(0.118, 0),
      (idx % 3 === 0) ? pp.hairShade : pp.hair,
      c[0], c[1], c[2],
      { ...hOpt, castShadow: c[6] }
    );
    m.scale.set(c[3], c[4], c[5]);
    hairGrp.add(m);
  });

  const sideGeo = getHeroSideburnGeo();
  const sbL = createHeroClayMesh(sideGeo, pp.hair, -0.278, 0.035, 0.056, { ...hOpt, castShadow: false });
  sbL.rotation.set(0.02, 0,  0.03);
  const sbR = createHeroClayMesh(sideGeo, pp.hair,  0.278, 0.035, 0.056, { ...hOpt, castShadow: false });
  sbR.rotation.set(0.02, 0, -0.03);
  hairGrp.add(sbL, sbR);

  const bandSegs = 16;
  const bandRx = 0.308, bandRz = 0.295;
  const upVec = new THREE.Vector3(0, 1, 0);
  const bandPts = [];
  for (let i = 0; i < bandSegs; i++) {
    const a = (i / bandSegs) * Math.PI * 2;
    const cosA = Math.cos(a);
    bandPts.push(new THREE.Vector3(
      Math.sin(a) * bandRx,
      0.132 + cosA * 0.026,
      cosA * bandRz - 0.016
    ));
  }
  for (let i = 0; i < bandSegs; i++) {
    const pA = bandPts[i];
    const pB = bandPts[(i + 1) % bandSegs];
    const delta = new THREE.Vector3().subVectors(pB, pA);
    const len = delta.length();
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const seg = createHeroClayMesh(
      new THREE.CylinderGeometry(0.024, 0.028, len * 1.12, 6),
      (i % 2 === 0) ? pp.headband : pp.headbandDark,
      mid.x, mid.y, mid.z,
      { roughness: 0.88, metalness: 0.02, castShadow: false }
    );
    seg.quaternion.setFromUnitVectors(upVec, delta.normalize());
    hairGrp.add(seg);
  }
  return hairGrp;
}

function createParalyticArm(isLeft) {
  const pp = PARALYTIC_CLAY_PALETTE;
  const side = isLeft ? -1 : 1;
  const armGrp = new THREE.Group();
  armGrp.name = isLeft ? 'lArm' : 'rArm';
  armGrp.position.set(side * 0.285, 1.375, 0.0);

  const pivot = new THREE.Group();
  pivot.rotation.z = side * 0.16;

  const shCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.068, 0), pp.tunic, -side * 0.018, -0.032, 0);
  shCap.scale.set(0.88, 0.78, 0.88);
  const sleeve = createHeroClayMesh(new THREE.CylinderGeometry(0.074, 0.100, 0.220, 8), pp.tunic, 0, -0.132, 0);
  const cuffTrim = createHeroClayMesh(new THREE.CylinderGeometry(0.097, 0.102, 0.022, 8), pp.tunicTrim, 0, -0.232, 0, { roughness: 0.86, metalness: 0.02, castShadow: false });
  pivot.add(shCap, sleeve, cuffTrim);

  const lowerArmGrp = new THREE.Group();
  lowerArmGrp.name = 'elbowPivot';
  lowerArmGrp.position.set(0, -0.232, 0);
  lowerArmGrp.rotation.z = -side * 0.08;

  const elbowCap = createHeroClayMesh(new THREE.DodecahedronGeometry(0.060, 0), pp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
  elbowCap.scale.set(0.95, 0.88, 0.95);
  const bareArm = createHeroClayMesh(new THREE.CylinderGeometry(0.070, 0.056, 0.27, 8), pp.skin, 0, -0.135, 0, { roughness: 0.84, metalness: 0.02 });

  const palm = createHeroClayMesh(new THREE.CylinderGeometry(0.058, 0.052, 0.092, 6), pp.skin, 0, -0.292, 0.008, { roughness: 0.84, metalness: 0.02 });
  palm.scale.set(0.84, 1.0, 1.04);
  const fingers = createHeroClayMesh(getZacchaeusFingersGeo(isLeft), pp.skin, 0, -0.326, 0.010, { roughness: 0.84, metalness: 0.02 });
  const thumb = createHeroClayMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.068, 6), pp.skin, -side * 0.046, -0.304, 0.050, { roughness: 0.84, metalness: 0.02, castShadow: false });
  thumb.rotation.x = 0.28;
  thumb.rotation.z = side * 0.16;

  const gripPoint = new THREE.Object3D();
  gripPoint.name = 'gripPoint';
  gripPoint.position.set(0, -0.312, 0.012);

  const wristPivot = wrapWristPivot(-0.245, [palm, fingers, thumb, gripPoint]);
  lowerArmGrp.add(elbowCap, bareArm, wristPivot);
  pivot.add(lowerArmGrp);
  armGrp.add(pivot);
  return armGrp;
}

function createParalyticRopeBeltGroup() {
  const pp = PARALYTIC_CLAY_PALETTE;
  const beltGrp = new THREE.Group();
  beltGrp.name = 'paralyticRopeBelt';
  const rOpt = { roughness: 0.88, metalness: 0.03 };
  const upVec = new THREE.Vector3(0, 1, 0);

  const segs = 16;
  [1.018, 1.064].forEach((rowY, rowIdx) => {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const rx = 0.278;
      const rz = 0.205;
      pts.push(new THREE.Vector3(
        Math.sin(a) * rx,
        rowY + Math.sin(a * 4 + rowIdx) * 0.005,
        Math.cos(a) * rz
      ));
    }
    for (let i = 0; i < segs; i++) {
      const pA = pts[i];
      const pB = pts[(i + 1) % segs];
      const delta = new THREE.Vector3().subVectors(pB, pA);
      const len = delta.length();
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const seg = createHeroClayMesh(
        new THREE.CylinderGeometry(0.021, 0.024, len * 1.12, 6),
        ((i + rowIdx) % 2 === 0) ? pp.rope : pp.ropeDark,
        mid.x, mid.y, mid.z,
        { ...rOpt, castShadow: false }
      );
      seg.quaternion.setFromUnitVectors(upVec, delta.normalize());
      beltGrp.add(seg);
    }
  });

  const knot = createHeroClayMesh(new THREE.DodecahedronGeometry(0.044, 0), pp.rope, 0.118, 1.042, 0.198, { ...rOpt, castShadow: false });
  knot.scale.set(1.12, 1.05, 0.85);
  const cord1 = createHeroClayMesh(new THREE.CylinderGeometry(0.019, 0.017, 0.34, 6), pp.rope, 0.108, 0.865, 0.214, { ...rOpt, castShadow: false });
  cord1.rotation.set(-0.08, 0, -0.06);
  const cord2 = createHeroClayMesh(new THREE.CylinderGeometry(0.018, 0.016, 0.29, 6), pp.ropeDark, 0.146, 0.892, 0.204, { ...rOpt, castShadow: false });
  cord2.rotation.set(-0.10, 0, 0.10);
  const tip1 = createHeroClayMesh(new THREE.DodecahedronGeometry(0.024, 0), pp.ropeDark, 0.118, 0.692, 0.228, { ...rOpt, castShadow: false });
  const tip2 = createHeroClayMesh(new THREE.DodecahedronGeometry(0.022, 0), pp.rope, 0.132, 0.745, 0.218, { ...rOpt, castShadow: false });
  beltGrp.add(knot, cord1, cord2, tip1, tip2);
  return beltGrp;
}

window.createLowPolyPersonMesh = function (preset = 'disciple', idx = 0) {
  const lodGroup = new THREE.LOD();

  let isFemale = false;
  let cfg = null;
  let sc = 1.0;
  const isClubKid = (preset === 'pathfinder' || preset === 'adventurer');
  const isClubKidV2 = (preset === 'pathfinder_v2' || preset === 'adventurer_v2');

  if (preset === 'jesus') {
    // [5면 턴어라운드 레퍼런스 기반] 소프트 로우폴리 매트 클레이 예수님 + 다관절(knee/elbow/handPivot) 리그
    const jp = TURNAROUND_DISCIPLE_PALETTES.jesus;
    cfg = {
      robe: jp.robe, sleeve: jp.robe, shawl: jp.sash,
      stripe1: jp.sashFold, stripe2: jp.belt,
      headcloth: null, agal1: null, agal2: null,
      belt: jp.belt, beltSub: jp.beltKnot,
      hair: jp.hair, skin: jp.skin, sandal: jp.sandal,
      beardStyle: 'full', headwear: 'none'
    };
    sc = 1.03;
  } else if (preset === 'pathfinder') {
    // [온라인 멀티플레이 전용] 파란색 반팔 티셔츠 어린이 — 패스파인더 대원
    isFemale = false;
    cfg = {
      shirt: '#2563eb', shirtTrim: '#1d4ed8', shorts: '#334155',
      scarf: '#facc15', scarfTrim: '#dc2626', pack: '#1e40af', packFlap: '#38bdf8',
      shoe: '#1e293b', shoeTrim: '#f8fafc', sock: '#f8fafc',
      hair: '#261910', skin: '#f3d0b3',
      robe: '#2563eb', sleeve: '#2563eb', shawl: '#facc15',
      belt: '#1e3a8a', beltSub: '#1d4ed8', sandal: '#1e293b',
      beardStyle: 'none', headwear: 'none', clubBadge: '#facc15'
    };
    sc = 0.78;
  } else if (preset === 'adventurer') {
    // [온라인 멀티플레이 전용] 노란색 반팔 티셔츠 어린이 — 어드벤처러 대원
    isFemale = false;
    cfg = {
      shirt: '#facc15', shirtTrim: '#eab308', shorts: '#1e3a8a',
      scarf: '#b91c1c', scarfTrim: '#fef08a', pack: '#991b1b', packFlap: '#fde047',
      shoe: '#dc2626', shoeTrim: '#f8fafc', sock: '#f8fafc',
      hair: '#3b2314', skin: '#f5d4b8',
      robe: '#facc15', sleeve: '#facc15', shawl: '#b91c1c',
      belt: '#991b1b', beltSub: '#7f1d1d', sandal: '#dc2626',
      beardStyle: 'none', headwear: 'none', clubBadge: '#dc2626'
    };
    sc = 0.78;
  } else if (preset === 'pathfinder_v2' || preset === 'adventurer_v2') {
    // [온라인 멀티플레이 업그레이드] 소프트 로우폴리 클레이 패스파인더 / 어드벤처러 대원 (2× 확대 조형 → 축소)
    isFemale = false;
    const pV2 = CLUB_V2_PALETTES[preset];
    cfg = {
      shirt: pV2.shirt, shirtTrim: pV2.shirtTrim, shorts: pV2.shorts,
      scarf: pV2.shorts, shoe: pV2.shoe, shoeTrim: pV2.shoeTrim, sock: pV2.sock,
      hair: pV2.hair, skin: pV2.skin,
      robe: pV2.shirt, sleeve: pV2.shirt, shawl: pV2.shorts,
      belt: pV2.belt || pV2.shorts, beltSub: pV2.shirtTrim, sandal: pV2.shoe,
      beardStyle: 'none', headwear: 'none',
      clubBadge: preset === 'pathfinder_v2' ? '#facc15' : '#dc2626'
    };
    sc = pV2.scale;
  } else if (preset === 'woman' || preset.startsWith('female_')) {
    isFemale = true;
    const fIdx = preset.startsWith('female_') ? parseInt(preset.split('_')[1], 10) : (idx % 3);
    cfg = { ...ISRAELITE_FEMALE_VARIANTS[fIdx % 3] };
    sc = 0.96;
  } else if (preset === 'villager') {
    if (idx % 2 === 1) {
      isFemale = true;
      cfg = { ...ISRAELITE_FEMALE_VARIANTS[Math.floor(idx / 2) % 3] };
      sc = 0.96;
    } else {
      isFemale = false;
      cfg = { ...ISRAELITE_MALE_VARIANTS[Math.floor(idx / 2) % 3] };
    }
  } else if (preset === 'hero') {
    // [오픈월드 기본 캐릭터] 턴어라운드 레퍼런스 기반 소프트 로우폴리 소년 모험가
    // (크림 튜닉 · 청록/금색 띠 · 청록 망토 & 우측 가슴 금색 브로치 · 가죽 벨트/크로스백 · 아대/샌들)
    isFemale = false;
    cfg = {
      robe: HERO_CLAY_PALETTE.tunic,
      sleeve: HERO_CLAY_PALETTE.tunic,
      shawl: HERO_CLAY_PALETTE.cape,
      stripe1: HERO_CLAY_PALETTE.tunicTeal,
      stripe2: HERO_CLAY_PALETTE.tunicGold,
      headcloth: null, agal1: null, agal2: null,
      belt: HERO_CLAY_PALETTE.beltLeather,
      beltSub: HERO_CLAY_PALETTE.buckleGold,
      hair: HERO_CLAY_PALETTE.hair,
      skin: HERO_CLAY_PALETTE.skin,
      sandal: HERO_CLAY_PALETTE.soleLeather,
      beardStyle: 'none',
      headwear: 'none',
      hasExplorerSatchel: true
    };
    sc = 1.0;
  } else if (preset === 'peter' || preset === 'james' || preset === 'john') {
    // [턴어라운드 레퍼런스 기반] 신규 제자 3인: 베드로(peter) · 야고보(james) · 요한(john)
    isFemale = false;
    const tp = TURNAROUND_DISCIPLE_PALETTES[preset];
    cfg = {
      robe: tp.robe,
      sleeve: tp.robe,
      shawl: tp.sash,
      stripe1: tp.sashFold,
      stripe2: tp.belt,
      headcloth: null, agal1: null, agal2: null,
      belt: tp.belt,
      beltSub: tp.beltKnot,
      hair: tp.hair,
      skin: tp.skin,
      sandal: tp.sandal,
      beardStyle: tp.hasBeard ? 'full' : 'none',
      headwear: 'none'
    };
    sc = (preset === 'john') ? 0.98 : 1.01;
  } else if (preset === 'zacchaeus') {
    // [턴어라운드 레퍼런스 기반] 매우 작은 키(0.66배)의 여리고 세리장 삭개오
    isFemale = false;
    cfg = {
      robe: ZACCHAEUS_CLAY_PALETTE.tunic,
      sleeve: ZACCHAEUS_CLAY_PALETTE.tunic,
      shawl: ZACCHAEUS_CLAY_PALETTE.tunicHem,
      stripe1: ZACCHAEUS_CLAY_PALETTE.tunicHem,
      stripe2: ZACCHAEUS_CLAY_PALETTE.belt,
      headcloth: null, agal1: null, agal2: null,
      belt: ZACCHAEUS_CLAY_PALETTE.belt,
      beltSub: ZACCHAEUS_CLAY_PALETTE.pouch,
      hair: ZACCHAEUS_CLAY_PALETTE.hair,
      skin: ZACCHAEUS_CLAY_PALETTE.skin,
      sandal: ZACCHAEUS_CLAY_PALETTE.sandalStrap,
      beardStyle: 'full',
      headwear: 'none'
    };
    sc = 0.66;
  } else if (preset === 'paralytic') {
    // [5면 턴어라운드 & 들것 레퍼런스 기반] 가버나움 중풍병자
    isFemale = false;
    cfg = {
      robe: PARALYTIC_CLAY_PALETTE.tunic,
      sleeve: PARALYTIC_CLAY_PALETTE.tunic,
      shawl: PARALYTIC_CLAY_PALETTE.tunicTrim,
      stripe1: PARALYTIC_CLAY_PALETTE.tunicTrim,
      stripe2: PARALYTIC_CLAY_PALETTE.rope,
      headcloth: null, agal1: PARALYTIC_CLAY_PALETTE.headband, agal2: PARALYTIC_CLAY_PALETTE.headbandDark,
      belt: PARALYTIC_CLAY_PALETTE.rope,
      beltSub: PARALYTIC_CLAY_PALETTE.ropeDark,
      hair: PARALYTIC_CLAY_PALETTE.hair,
      skin: PARALYTIC_CLAY_PALETTE.skin,
      sandal: PARALYTIC_CLAY_PALETTE.sandal,
      beardStyle: 'full',
      headwear: 'headband'
    };
    sc = 0.96;
  } else if (preset === 'shepherd') {
    // [3면 턴어라운드 레퍼런스 기반] 베들레헴·갈릴리 양치기 목자
    isFemale = false;
    cfg = {
      robe: SHEPHERD_CLAY_PALETTE.tunic,
      sleeve: SHEPHERD_CLAY_PALETTE.tunic,
      shawl: SHEPHERD_CLAY_PALETTE.mantle,
      stripe1: SHEPHERD_CLAY_PALETTE.belt,
      stripe2: SHEPHERD_CLAY_PALETTE.leather,
      headcloth: SHEPHERD_CLAY_PALETTE.headcloth,
      agal1: SHEPHERD_CLAY_PALETTE.headband,
      agal2: SHEPHERD_CLAY_PALETTE.headbandDark,
      belt: SHEPHERD_CLAY_PALETTE.belt,
      beltSub: SHEPHERD_CLAY_PALETTE.leather,
      hair: SHEPHERD_CLAY_PALETTE.hair,
      skin: SHEPHERD_CLAY_PALETTE.skin,
      sandal: SHEPHERD_CLAY_PALETTE.sandal,
      beardStyle: 'full',
      headwear: 'keffiyeh'
    };
    sc = 1.02;
  } else if (preset === 'child') {
    isFemale = (idx % 2 === 1);
    cfg = isFemale
      ? { ...ISRAELITE_FEMALE_VARIANTS[idx % 3] }
      : { ...ISRAELITE_MALE_VARIANTS[idx % 3], beardStyle: 'none' };
    sc = 0.72;
  } else if (preset === 'soldier') {
    isFemale = false;
    cfg = {
      ...ISRAELITE_MALE_VARIANTS[0],
      robe: '#991b1b', sleeve: '#991b1b', shawl: '#64748b',
      stripe1: '#eab308', stripe2: '#451a03',
      beardStyle: 'none', headwear: 'helmet'
    };
    sc = 1.04;
  } else if (preset === 'angel') {
    isFemale = false;
    cfg = {
      ...ISRAELITE_MALE_VARIANTS[0],
      robe: '#ffffff', sleeve: '#ffffff', shawl: '#fef9c3',
      stripe1: '#facc15', stripe2: '#eab308',
      headcloth: null, agal1: null, agal2: null,
      hair: '#e8b931',
      browColor: '#9c7224',
      beardStyle: 'none', headwear: 'none', hasHalo: false, hasWings: true
    };
    sc = 1.05;
  } else {
    isFemale = false;
    cfg = { ...ISRAELITE_MALE_VARIANTS[idx % 3] };
  }

  // High Mesh 기준 관절 포인터 (hero·zacchaeus·jesus·일반 NPC 모두 인덱스 불일치 방지)
  let customUserData = null;
  const gHigh = new THREE.Group();

  if (preset === 'jesus') {
    // [5면 턴어라운드 레퍼런스 기반] 예수님 고디테일 소프트 로우폴리 + 다관절 리그
    // (백색 A라인 로브 · 갈색 허리띠 위로 덮이는 4겹 붉은 숄 · 5:5 웨이브 장발 · 온화한 수염 & 미소 · 무릎/팔꿈치/손바닥 피벗)
    const jp = TURNAROUND_DISCIPLE_PALETTES.jesus;
    const rOpt = { roughness: 0.88, metalness: 0.02 };
    const lLeg = createTurnaroundDiscipleLeg(true, jp);
    const rLeg = createTurnaroundDiscipleLeg(false, jp);

    const skirtMesh  = createHeroClayMesh(getPleatedAlineSkirtGeo(), jp.robe, 0, 0.58, 0, rOpt);
    skirtMesh.name = 'skirtMesh';
    const bodiceMesh = createHeroClayMesh(getAnatomicalUpperTorsoGeo(), jp.robe, 0, 1.24, 0, rOpt);
    const collarYoke = createHeroClayMesh(new THREE.CylinderGeometry(0.168, 0.268, 0.10, 8), jp.robeShade, 0, 1.49, 0, rOpt);
    collarYoke.scale.set(1.04, 1.0, 0.68);
    const neck       = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), jp.skin, 0, 1.60, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const sashBeltGrp = createTurnaroundDiagonalSashAndBeltGroup(jp);

    const lArm = createTurnaroundDiscipleArm(true, jp);
    const rArm = createTurnaroundDiscipleArm(false, jp);

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    const faceMesh = createHeroClayMesh(getHeroBoyHeadGeo(), jp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';

    const facialFeatures = new THREE.Group();
    facialFeatures.name = 'facialFeatures';
    const eyeOpt   = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const browOpt  = { roughness: 0.86, metalness: 0.03, castShadow: false };
    const noseOpt  = { roughness: 0.84, metalness: 0.02, castShadow: false };
    const mouthOpt = { roughness: 0.78, metalness: 0.02, castShadow: false };

    const eyeL = createHeroClayMesh(getHeroEyeGeo(), jp.eye, -0.098, -0.024, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = createHeroClayMesh(getHeroEyeGeo(), jp.eye,  0.098, -0.024, 0.243, eyeOpt);
    eyeR.rotation.y =  0.11;
    const browL = createHeroClayMesh(getHeroBrowGeo(true),  jp.brow, -0.102, 0.066, 0.244, browOpt);
    browL.rotation.set(0, -0.11, 0);
    const browR = createHeroClayMesh(getHeroBrowGeo(false), jp.brow,  0.102, 0.066, 0.244, browOpt);
    browR.rotation.set(0,  0.11, 0);
    const nose = createHeroClayMesh(getSculptedNoseGeo(false), jp.skin, 0, -0.064, 0.249, noseOpt);
    nose.scale.set(0.78, 0.66, 0.64);
    const smileMesh = createHeroClayMesh(getHeroSmileGeo(), jp.mouth, 0, -0.136, 0.238, mouthOpt);
    smileMesh.rotation.x = 0.26;
    facialFeatures.add(eyeL, eyeR, browL, browR, nose, smileMesh);

    const earL = createHeroClayMesh(getSculptedEarGeo(true),  jp.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = createHeroClayMesh(getSculptedEarGeo(false), jp.skin,  0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    earL.name = 'ear'; earR.name = 'ear';

    head.add(
      faceMesh, facialFeatures, earL, earR,
      createTurnaroundDiscipleHairGroup(jp),
      createTurnaroundDiscipleBeardGroup(jp.beard)
    );

    gHigh.add(lLeg, rLeg, skirtMesh);
    wrapUpperBodyWithTorsoPivot(gHigh, [bodiceMesh, collarYoke, neck, sashBeltGrp, lArm, rArm, head]);
    customUserData = collectCharacterJointRig(gHigh, {
      disciplePreset: 'jesus',
      hasLongSash: true,
      skirtMesh,
      walkPhase: idx * 0.9
    });
  } else if (isClubKid) {
    // [온라인 멀티플레이 전용] 소프트 로우폴리 반팔 티셔츠 어린이 대원 (5단 비정형 운동화 + 전신 다관절)
    const lLeg = createClubKidLeg(true, cfg);
    const rLeg = createClubKidLeg(false, cfg);

    // [2] 반바지 골반부
    const shortsHip = createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.25, 0.28, 8), cfg.shorts, 0, 0.78, 0);
    shortsHip.scale.set(1.02, 1.0, 0.74);

    // [3] 반팔 티셔츠 상의 몸통 + 목선 라운드넥 + 가슴 대원 엠블럼
    const shirtGroup = new THREE.Group();
    const shirtBody = createLowPolyMesh(getAnatomicalUpperTorsoGeo(), cfg.shirt, 0, 1.24, 0);
    const shirtLower = createLowPolyMesh(new THREE.CylinderGeometry(0.245, 0.255, 0.26, 8), cfg.shirt, 0, 0.99, 0);
    shirtLower.scale.set(1.03, 1.0, 0.74);
    const crewNeck = createLowPolyMesh(new THREE.CylinderGeometry(0.145, 0.19, 0.07, 8), cfg.shirtTrim, 0, 1.52, 0, false);
    crewNeck.scale.set(1.02, 1.0, 0.76);
    const chestBadge = createLowPolyMesh(new THREE.OctahedronGeometry(0.068, 0), cfg.clubBadge, -0.10, 1.32, 0.185, false);
    chestBadge.scale.set(1.0, 1.0, 0.35);
    shirtGroup.add(shirtBody, shirtLower, crewNeck, chestBadge);

    // [4] 목
    const neck = createLowPolyMesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 8), cfg.skin, 0, 1.63, 0, false);

    // [5] 패스파인더 / 어드벤처러 스카프(항건) & 등 뒤 탐험 배낭 (보조 모션 피벗 포함)
    const clubGearGroup = new THREE.Group();
    const scarfCollar = createLowPolyMesh(new THREE.CylinderGeometry(0.165, 0.22, 0.08, 8), cfg.scarf, 0, 1.50, 0.01, false);
    scarfCollar.scale.set(1.05, 1.0, 0.80);
    const scarfBackTri = createLowPolyMesh(new THREE.ConeGeometry(0.22, 0.36, 4), cfg.scarf, 0, 1.30, -0.18, false);
    scarfBackTri.rotation.x = Math.PI + 0.14;
    scarfBackTri.rotation.y = Math.PI / 4;
    scarfBackTri.scale.set(1.05, 1.0, 0.22);
    const scarfBackTrim = createLowPolyMesh(new THREE.ConeGeometry(0.24, 0.39, 4), cfg.scarfTrim, 0, 1.29, -0.17, false);
    scarfBackTrim.rotation.x = Math.PI + 0.14;
    scarfBackTrim.rotation.y = Math.PI / 4;
    scarfBackTrim.scale.set(1.05, 1.0, 0.16);
    const scarfPivot = wrapPivotWithContent('scarfPivot', 0, 1.46, -0.14, [scarfBackTrim, scarfBackTri]);
    const scarfSlide = createLowPolyMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.07, 6), cfg.scarfTrim, 0, 1.43, 0.175, false);
    const scarfTipL = createLowPolyMesh(new THREE.BoxGeometry(0.065, 0.16, 0.032), cfg.scarf, -0.045, 1.32, 0.182, false);
    scarfTipL.rotation.z = -0.18;
    const scarfTipR = createLowPolyMesh(new THREE.BoxGeometry(0.065, 0.16, 0.032), cfg.scarf,  0.045, 1.32, 0.182, false);
    scarfTipR.rotation.z = 0.18;
    // 등 뒤 앙증맞은 탐험 배낭 (걷기·점프 바운스 피벗)
    const packBody = createLowPolyMesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), cfg.pack, 0, 1.20, -0.25);
    const packFlap = createLowPolyMesh(new THREE.BoxGeometry(0.38, 0.13, 0.20), cfg.packFlap, 0, 1.38, -0.26, false);
    const packPocket = createLowPolyMesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), cfg.scarf, 0, 1.09, -0.35, false);
    const packPivot = wrapPivotWithContent('packPivot', 0, 1.32, -0.22, [packBody, packFlap, packPocket]);
    clubGearGroup.add(scarfCollar, scarfPivot, scarfSlide, scarfTipL, scarfTipR, packPivot);

    // [6] 깔끔한 티셔츠 밑단 & 반바지 허리밴드
    const waistBand = createLowPolyMesh(new THREE.CylinderGeometry(0.252, 0.256, 0.065, 8), cfg.shirtTrim, 0, 0.89, 0, false);
    waistBand.scale.set(1.03, 1.0, 0.75);

    // [7], [8] 반팔 티셔츠 양팔 (캐릭터가 +Z 정면을 향하므로 lArm(x=-0.27)이 캐릭터의 해부학적 오른팔!)
    const lArm = createKidShortSleeveArm(true, cfg.shirt, cfg.shirtTrim, cfg.skin, preset);
    const rArm = createKidShortSleeveArm(false, cfg.shirt, cfg.shirtTrim, cfg.skin, null);

    // [9] 밝고 씩씩한 어린이 머리
    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.92, 0);
    const faceMesh = createLowPolyMesh(getSoftLowPolyHeadGeo(false, false), cfg.skin, 0, 0, 0);
    faceMesh.name = 'headBase';
    const facialFeatures = createSoftFacialFeaturesGroup(cfg.skin, cfg.hair, false, false);
    const earL = createLowPolyMesh(getSculptedEarGeo(true),  cfg.skin, -0.236, -0.008, -0.012, false);
    const earR = createLowPolyMesh(getSculptedEarGeo(false), cfg.skin,  0.236, -0.008, -0.012, false);
    earL.name = 'ear'; earR.name = 'ear';
    head.add(faceMesh, facialFeatures, earL, earR, createSoftMaleHairGroup(cfg.hair, preset === 'adventurer' ? 1 : 0));

    gHigh.add(lLeg, rLeg, shortsHip);
    wrapUpperBodyWithTorsoPivot(gHigh, [shirtGroup, neck, clubGearGroup, waistBand, lArm, rArm, head]);
    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9
    });
  } else if (isClubKidV2) {
    // [온라인 멀티플레이 업그레이드] 소프트 로우폴리 클레이 패스파인더 / 어드벤처러 V2 조립
    const pV2 = CLUB_V2_PALETTES[preset];
    const isAdv = (preset === 'adventurer_v2');
    const lLeg = createClubV2Leg(true, preset);
    const rLeg = createClubV2Leg(false, preset);
    const shortsHipGrp = createClubV2ShortsHipGroup(preset);

    const shirtOpt = { roughness: 0.88, metalness: 0.02 };
    const shirtMesh = createClubV2Mesh(getClubV2ShirtGeo(preset), pV2.shirt, 0, 0, 0, shirtOpt);
    const crewNeck = createClubV2Mesh(
      new THREE.TorusGeometry(isAdv ? 0.146 : 0.138, 0.019, 6, 12),
      pV2.shirtTrim,
      0, isAdv ? 1.298 : 1.468, 0,
      { ...shirtOpt, castShadow: false }
    );
    crewNeck.rotation.x = Math.PI * 0.5;
    crewNeck.scale.set(1.08, 0.80, 1.0);

    const neckH = isAdv ? 0.13 : 0.15;
    const neckGeo = buildClubV2VertexColoredGeo(
      new THREE.CylinderGeometry(isAdv ? 0.088 : 0.082, isAdv ? 0.104 : 0.098, neckH, 10, 2),
      pV2.skin,
      (x, y, z, bCol, outCol, jitter) => {
        // 턱 밑 목 그림자 AO
        const topNorm = (y + neckH * 0.5) / neckH;
        const ao = (topNorm > 0.45) ? (1.0 - (topNorm - 0.45) * 0.34) : 1.0;
        _applyWarmAOTint(bCol, ao, jitter, outCol);
      }
    );
    const neck = createClubV2Mesh(
      neckGeo,
      pV2.skin,
      0, isAdv ? 1.345 : 1.515, 0,
      { roughness: 0.86, metalness: 0.01, castShadow: false }
    );

    const lArm = createClubV2Arm(true, preset);
    const rArm = createClubV2Arm(false, preset);
    const head = createClubV2HeadGroup(preset);

    gHigh.add(lLeg, rLeg, shortsHipGrp);
    wrapUpperBodyWithTorsoPivot(gHigh, [shirtMesh, crewNeck, neck, lArm, rArm, head]);
    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9
    });
  } else if (preset === 'hero') {
    // [오픈월드 기본 캐릭터] 소프트 로우폴리 소년 모험가 (전신 다관절 리그)
    const lLeg = createHeroBoyLeg(true);
    const rLeg = createHeroBoyLeg(false);

    // [2] 크림 아이보리 튜닉 하단 치마 + 금색(#C59B43) & 청록(#1F6E7A) 가로 띠
    const tunicSkirtGrp = new THREE.Group();
    tunicSkirtGrp.name = 'heroTunicSkirt';
    tunicSkirtGrp.add(
      createHeroClayMesh(getHeroTunicSkirtGeo(), HERO_CLAY_PALETTE.tunic, 0, 0, 0, { roughness: 0.88, metalness: 0.02 }),
      createHeroClayMesh(getHeroSkirtBandGeo(0.763, 0.825, 0.007), HERO_CLAY_PALETTE.tunicGold, 0, 0, 0, { roughness: 0.78, metalness: 0.10, castShadow: false }),
      createHeroClayMesh(getHeroSkirtBandGeo(0.877, 0.973, 0.007), HERO_CLAY_PALETTE.tunicTeal, 0, 0, 0, { roughness: 0.86, metalness: 0.03, castShadow: false })
    );

    // [3] 크림 아이보리 튜닉 상체
    const tunicBodiceGrp = new THREE.Group();
    tunicBodiceGrp.name = 'heroTunicBodice';
    tunicBodiceGrp.add(
      createHeroClayMesh(getHeroTunicBodiceGeo(), HERO_CLAY_PALETTE.tunic, 0, 0, 0, { roughness: 0.88, metalness: 0.02 })
    );

    // [4] 목 (턱선 아래에서 튜닉·망토 카울 안으로 매끄럽게 연결)
    const neck = createHeroClayMesh(new THREE.CylinderGeometry(0.086, 0.106, 0.22, 10), HERO_CLAY_PALETTE.skin, 0, 1.59, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });

    // [5] 청록 망토(카울·어깨 케이플릿 + 뒤·측면 자락) & 우측 가슴 금색 브로치
    const capeGroup = createHeroCapeGroup();

    // [6] 가죽 벨트 & 금색 사각 버클 & 크로스 끈 & 왼쪽 허리 가죽 파우치
    const gearGroup = createHeroGearGroup();

    // [7], [8] 반팔 튜닉 소매(금·청록 띠) + 손목 가죽 아대 + 손
    const lArm = createHeroBoyArm(true);
    const rArm = createHeroBoyArm(false);

    // [9] 약 4~4.5등신 소년 역오각형 두상 + 이목구비 + 입체 귀 + 비대칭 가르마 헤어스타일
    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    const faceMesh = createHeroClayMesh(getHeroBoyHeadGeo(), HERO_CLAY_PALETTE.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';

    const facialFeatures = new THREE.Group();
    facialFeatures.name = 'facialFeatures';
    const eyeOpt   = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const browOpt  = { roughness: 0.86, metalness: 0.03, castShadow: false };
    const noseOpt  = { roughness: 0.84, metalness: 0.02, castShadow: false };
    const mouthOpt = { roughness: 0.78, metalness: 0.02, castShadow: false };

    const eyeL = createHeroClayMesh(getHeroEyeGeo(), HERO_CLAY_PALETTE.eye, -0.098, -0.028, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = createHeroClayMesh(getHeroEyeGeo(), HERO_CLAY_PALETTE.eye,  0.098, -0.028, 0.243, eyeOpt);
    eyeR.rotation.y =  0.11;

    const browL = createHeroClayMesh(getHeroBrowGeo(true),  HERO_CLAY_PALETTE.brow, -0.102, 0.062, 0.244, browOpt);
    browL.rotation.set(0, -0.11, 0);
    const browR = createHeroClayMesh(getHeroBrowGeo(false), HERO_CLAY_PALETTE.brow,  0.102, 0.062, 0.244, browOpt);
    browR.rotation.set(0,  0.11, 0);

    const nose = createHeroClayMesh(getSculptedNoseGeo(false), HERO_CLAY_PALETTE.skin, 0, -0.068, 0.249, noseOpt);
    nose.scale.set(0.76, 0.66, 0.62);

    const smileMesh = createHeroClayMesh(getHeroSmileGeo(), HERO_CLAY_PALETTE.mouth, 0, -0.140, 0.231, mouthOpt);
    smileMesh.rotation.x = 0.28;
    facialFeatures.add(eyeL, eyeR, browL, browR, nose, smileMesh);

    const earL = createHeroClayMesh(getSculptedEarGeo(true),  HERO_CLAY_PALETTE.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = createHeroClayMesh(getSculptedEarGeo(false), HERO_CLAY_PALETTE.skin,  0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    earL.name = 'ear'; earR.name = 'ear';

    head.add(faceMesh, facialFeatures, earL, earR, createHeroBoyHairGroup());

    gHigh.add(lLeg, rLeg, tunicSkirtGrp);
    wrapUpperBodyWithTorsoPivot(gHigh, [tunicBodiceGrp, neck, capeGroup, gearGroup, lArm, rArm, head]);
    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9
    });
  } else if (preset === 'peter' || preset === 'james' || preset === 'john') {
    // [턴어라운드 레퍼런스 기반] 베드로 · 야고보 · 요한 고디테일 소프트 로우폴리 + 전신 다관절 리그
    const tp = TURNAROUND_DISCIPLE_PALETTES[preset];
    const rOpt = { roughness: 0.88, metalness: 0.02 };
    const lLeg = createTurnaroundDiscipleLeg(true, tp);
    const rLeg = createTurnaroundDiscipleLeg(false, tp);

    const skirtMesh  = createHeroClayMesh(getPleatedAlineSkirtGeo(), tp.robe, 0, 0.58, 0, rOpt);
    skirtMesh.name = 'skirtMesh';
    const bodiceMesh = createHeroClayMesh(getAnatomicalUpperTorsoGeo(), tp.robe, 0, 1.24, 0, rOpt);
    const neck       = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), tp.skin, 0, 1.60, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const collarYoke = createHeroClayMesh(new THREE.CylinderGeometry(0.165, 0.265, 0.10, 8), tp.robeShade, 0, 1.49, 0, rOpt);
    collarYoke.scale.set(1.04, 1.0, 0.68);
    const sashBeltGrp = createTurnaroundDiagonalSashAndBeltGroup(tp);

    const lArm = createTurnaroundDiscipleArm(true, tp);
    const rArm = createTurnaroundDiscipleArm(false, tp);

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    const faceMesh = createHeroClayMesh(getHeroBoyHeadGeo(), tp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';

    const facialFeatures = new THREE.Group();
    facialFeatures.name = 'facialFeatures';
    const eyeOpt   = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const browOpt  = { roughness: 0.86, metalness: 0.03, castShadow: false };
    const noseOpt  = { roughness: 0.84, metalness: 0.02, castShadow: false };
    const mouthOpt = { roughness: 0.78, metalness: 0.02, castShadow: false };

    const eyeL = createHeroClayMesh(getHeroEyeGeo(), tp.eye, -0.098, -0.026, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = createHeroClayMesh(getHeroEyeGeo(), tp.eye,  0.098, -0.026, 0.243, eyeOpt);
    eyeR.rotation.y =  0.11;
    const browL = createHeroClayMesh(getHeroBrowGeo(true),  tp.brow, -0.102, 0.064, 0.244, browOpt);
    browL.rotation.set(0, -0.11, 0);
    const browR = createHeroClayMesh(getHeroBrowGeo(false), tp.brow,  0.102, 0.064, 0.244, browOpt);
    browR.rotation.set(0,  0.11, 0);
    const nose = createHeroClayMesh(getSculptedNoseGeo(false), tp.skin, 0, -0.066, 0.249, noseOpt);
    nose.scale.set(0.78, 0.66, 0.64);
    const smileMesh = createHeroClayMesh(getHeroSmileGeo(), tp.mouth, 0, -0.138, 0.236, mouthOpt);
    smileMesh.rotation.x = 0.26;
    facialFeatures.add(eyeL, eyeR, browL, browR, nose, smileMesh);

    const earL = createHeroClayMesh(getSculptedEarGeo(true),  tp.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = createHeroClayMesh(getSculptedEarGeo(false), tp.skin,  0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    earL.name = 'ear'; earR.name = 'ear';

    head.add(faceMesh, facialFeatures, earL, earR, createTurnaroundDiscipleHairGroup(tp));
    if (tp.hasBeard && tp.beard) {
      head.add(createTurnaroundDiscipleBeardGroup(tp.beard));
    }

    gHigh.add(lLeg, rLeg, skirtMesh);
    wrapUpperBodyWithTorsoPivot(gHigh, [bodiceMesh, neck, collarYoke, sashBeltGrp, lArm, rArm, head]);
    customUserData = collectCharacterJointRig(gHigh, {
      disciplePreset: preset,
      hasLongSash: true,
      skirtMesh,
      sashMesh: sashBeltGrp.getObjectByName('pleatedSashMesh') || null,
      robeColor: tp.robe,
      robeShadeColor: tp.robeShade,
      sashColor: tp.sash,
      walkPhase: idx * 0.9
    });
  } else if (preset === 'zacchaeus') {
    const zp = ZACCHAEUS_CLAY_PALETTE;
    const lLeg = createZacchaeusLeg(true);
    const rLeg = createZacchaeusLeg(false);

    // 크림색 무릎 길이 튜닉 치마 + 하단 황토금색 띠
    const tunicSkirtGrp = new THREE.Group();
    tunicSkirtGrp.name = 'zacTunicSkirt';
    tunicSkirtGrp.add(
      createHeroClayMesh(getHeroTunicSkirtGeo(), zp.tunic, 0, 0, 0, { roughness: 0.88, metalness: 0.02 }),
      createHeroClayMesh(getHeroSkirtBandGeo(0.845, 0.985, 0.007), zp.tunicHem, 0, 0, 0, { roughness: 0.80, metalness: 0.06, castShadow: false })
    );

    // 크림색 반팔 튜닉 상체 + 앞목 V자 슬릿 피부 표현
    const tunicBodiceGrp = new THREE.Group();
    tunicBodiceGrp.name = 'zacTunicBodice';
    tunicBodiceGrp.add(
      createHeroClayMesh(getHeroTunicBodiceGeo(), zp.tunic, 0, 0, 0, { roughness: 0.88, metalness: 0.02 })
    );
    const vNeckWedge = createHeroClayMesh(new THREE.ConeGeometry(0.054, 0.142, 3), zp.skin, 0, 1.445, 0.128, { roughness: 0.84, metalness: 0.02, castShadow: false });
    vNeckWedge.rotation.x = Math.PI;
    vNeckWedge.scale.set(1.0, 1.0, 0.55);
    const collarRimL = createHeroClayMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.145, 5), zp.tunicTrim, -0.034, 1.452, 0.156, { roughness: 0.86, metalness: 0.02, castShadow: false });
    collarRimL.rotation.set(0.32, 0, -0.36);
    const collarRimR = createHeroClayMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.145, 5), zp.tunicTrim,  0.034, 1.452, 0.156, { roughness: 0.86, metalness: 0.02, castShadow: false });
    collarRimR.rotation.set(0.32, 0,  0.36);
    tunicBodiceGrp.add(vNeckWedge, collarRimL, collarRimR);

    const neck = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), zp.skin, 0, 1.59, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const gearGroup = createZacchaeusGearGroup();
    const lArm = createZacchaeusArm(true);
    const rArm = createZacchaeusArm(false);

    // 짧은 키(0.66)에서도 이목구비·수염·미소가 돋보이도록 친근한 턴어라운드 비율(머리 ~1.08배)
    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.85, 0);
    head.scale.set(1.08, 1.04, 1.06);

    const faceMesh = createHeroClayMesh(getHeroBoyHeadGeo(), zp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';
    const facialFeatures = new THREE.Group();
    facialFeatures.name = 'facialFeatures';
    const eyeOpt   = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const browOpt  = { roughness: 0.86, metalness: 0.03, castShadow: false };
    const noseOpt  = { roughness: 0.84, metalness: 0.02, castShadow: false };
    const mouthOpt = { roughness: 0.78, metalness: 0.02, castShadow: false };

    const eyeL = createHeroClayMesh(getHeroEyeGeo(), zp.eye, -0.098, -0.028, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = createHeroClayMesh(getHeroEyeGeo(), zp.eye,  0.098, -0.028, 0.243, eyeOpt);
    eyeR.rotation.y =  0.11;
    const browL = createHeroClayMesh(getHeroBrowGeo(true),  zp.brow, -0.102, 0.062, 0.244, browOpt);
    browL.rotation.set(0, -0.11, 0);
    const browR = createHeroClayMesh(getHeroBrowGeo(false), zp.brow,  0.102, 0.062, 0.244, browOpt);
    browR.rotation.set(0,  0.11, 0);
    const nose = createHeroClayMesh(getSculptedNoseGeo(false), zp.skin, 0, -0.068, 0.249, noseOpt);
    nose.scale.set(0.80, 0.68, 0.64);
    const smileMesh = createHeroClayMesh(getHeroSmileGeo(), zp.mouth, 0, -0.140, 0.236, mouthOpt);
    smileMesh.rotation.x = 0.26;
    facialFeatures.add(eyeL, eyeR, browL, browR, nose, smileMesh);

    const earL = createHeroClayMesh(getSculptedEarGeo(true),  zp.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = createHeroClayMesh(getSculptedEarGeo(false), zp.skin,  0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    earL.name = 'ear'; earR.name = 'ear';

    head.add(faceMesh, facialFeatures, earL, earR, createZacchaeusHairGroup(), createZacchaeusBeardGroup());
    gHigh.add(lLeg, rLeg, tunicSkirtGrp);
    wrapUpperBodyWithTorsoPivot(gHigh, [tunicBodiceGrp, neck, gearGroup, lArm, rArm, head]);

    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9
    });
  } else if (preset === 'paralytic') {
    // [5면 턴어라운드 레퍼런스 기반] 테라코타 브이넥 튜닉 · 밧줄 허리띠 · 꼬임 머리끈 · 다크 브라운 수염 중풍병자
    const pp = PARALYTIC_CLAY_PALETTE;
    const lLeg = createTurnaroundDiscipleLeg(true, pp);
    const rLeg = createTurnaroundDiscipleLeg(false, pp);

    const tunicSkirtGrp = new THREE.Group();
    tunicSkirtGrp.name = 'paralyticTunicSkirt';
    tunicSkirtGrp.add(
      createHeroClayMesh(getHeroTunicSkirtGeo(), pp.tunic, 0, 0, 0, { roughness: 0.88, metalness: 0.02 })
    );

    const tunicBodiceGrp = new THREE.Group();
    tunicBodiceGrp.name = 'paralyticTunicBodice';
    tunicBodiceGrp.add(
      createHeroClayMesh(getHeroTunicBodiceGeo(), pp.tunic, 0, 0, 0, { roughness: 0.88, metalness: 0.02 })
    );
    const vNeckWedge = createHeroClayMesh(new THREE.ConeGeometry(0.056, 0.148, 3), pp.skin, 0, 1.445, 0.128, { roughness: 0.84, metalness: 0.02, castShadow: false });
    vNeckWedge.rotation.x = Math.PI;
    vNeckWedge.scale.set(1.0, 1.0, 0.56);
    const collarRimL = createHeroClayMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.148, 5), pp.tunicTrim, -0.035, 1.452, 0.156, { roughness: 0.86, metalness: 0.02, castShadow: false });
    collarRimL.rotation.set(0.32, 0, -0.36);
    const collarRimR = createHeroClayMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.148, 5), pp.tunicTrim,  0.035, 1.452, 0.156, { roughness: 0.86, metalness: 0.02, castShadow: false });
    collarRimR.rotation.set(0.32, 0,  0.36);
    tunicBodiceGrp.add(vNeckWedge, collarRimL, collarRimR);

    const neck = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), pp.skin, 0, 1.59, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const ropeBeltGrp = createParalyticRopeBeltGroup();
    const lArm = createParalyticArm(true);
    const rArm = createParalyticArm(false);

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    const faceMesh = createHeroClayMesh(getHeroBoyHeadGeo(), pp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';

    const facialFeatures = new THREE.Group();
    facialFeatures.name = 'facialFeatures';
    const eyeOpt   = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const browOpt  = { roughness: 0.86, metalness: 0.03, castShadow: false };
    const noseOpt  = { roughness: 0.84, metalness: 0.02, castShadow: false };
    const mouthOpt = { roughness: 0.78, metalness: 0.02, castShadow: false };

    const eyeL = createHeroClayMesh(getHeroEyeGeo(), pp.eye, -0.098, -0.026, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = createHeroClayMesh(getHeroEyeGeo(), pp.eye,  0.098, -0.026, 0.243, eyeOpt);
    eyeR.rotation.y =  0.11;
    const browL = createHeroClayMesh(getHeroBrowGeo(true),  pp.brow, -0.102, 0.064, 0.244, browOpt);
    browL.rotation.set(0, -0.11, 0);
    const browR = createHeroClayMesh(getHeroBrowGeo(false), pp.brow,  0.102, 0.064, 0.244, browOpt);
    browR.rotation.set(0,  0.11, 0);
    const nose = createHeroClayMesh(getSculptedNoseGeo(false), pp.skin, 0, -0.066, 0.249, noseOpt);
    nose.scale.set(0.78, 0.66, 0.64);
    const smileMesh = createHeroClayMesh(getHeroSmileGeo(), pp.mouth, 0, -0.138, 0.236, mouthOpt);
    smileMesh.rotation.x = 0.26;
    facialFeatures.add(eyeL, eyeR, browL, browR, nose, smileMesh);

    const earL = createHeroClayMesh(getSculptedEarGeo(true),  pp.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = createHeroClayMesh(getSculptedEarGeo(false), pp.skin,  0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    earL.name = 'ear'; earR.name = 'ear';

    head.add(
      faceMesh, facialFeatures, earL, earR,
      createParalyticHairAndHeadbandGroup(),
      createTurnaroundDiscipleBeardGroup(pp.beard)
    );

    gHigh.add(lLeg, rLeg, tunicSkirtGrp);
    wrapUpperBodyWithTorsoPivot(gHigh, [tunicBodiceGrp, neck, ropeBeltGrp, lArm, rArm, head]);

    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9
    });
  } else if (preset === 'shepherd') {
    // [3면 턴어라운드 레퍼런스 기반] 크림 케피예 두건 · 삼베 망토 · 가죽 가방 · 지팡이 목자
    const sp = SHEPHERD_CLAY_PALETTE;
    const lLeg = createTurnaroundDiscipleLeg(true, sp);
    const rLeg = createTurnaroundDiscipleLeg(false, sp);

    const tunicSkirtGrp = new THREE.Group();
    tunicSkirtGrp.name = 'shepherdTunicSkirt';
    tunicSkirtGrp.add(
      createHeroClayMesh(getHeroTunicSkirtGeo(), sp.tunic, 0, 0, 0, { roughness: 0.90, metalness: 0.02 })
    );

    const tunicBodiceGrp = new THREE.Group();
    tunicBodiceGrp.name = 'shepherdTunicBodice';
    tunicBodiceGrp.add(
      createHeroClayMesh(getHeroTunicBodiceGeo(), sp.tunic, 0, 0, 0, { roughness: 0.90, metalness: 0.02 })
    );

    const neck = createHeroClayMesh(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), sp.skin, 0, 1.59, 0, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const gearGroup = createShepherdGearGroup();
    const lArm = createShepherdArm(true);
    const rArm = createShepherdArm(false);

    let shepherdStaff = null;
    const rGripObj = rArm.getObjectByName('gripPoint');
    if (rGripObj && typeof window.createShepherdStaffMesh === 'function') {
      shepherdStaff = window.createShepherdStaffMesh(1.0);
      rGripObj.add(shepherdStaff);
    }

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    const faceMesh = createHeroClayMesh(getHeroBoyHeadGeo(), sp.skin, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';

    const facialFeatures = new THREE.Group();
    facialFeatures.name = 'facialFeatures';
    const eyeOpt   = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const browOpt  = { roughness: 0.86, metalness: 0.03, castShadow: false };
    const noseOpt  = { roughness: 0.84, metalness: 0.02, castShadow: false };
    const mouthOpt = { roughness: 0.78, metalness: 0.02, castShadow: false };

    const eyeL = createHeroClayMesh(getHeroEyeGeo(), sp.eye, -0.098, -0.026, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    const eyeR = createHeroClayMesh(getHeroEyeGeo(), sp.eye,  0.098, -0.026, 0.243, eyeOpt);
    eyeR.rotation.y =  0.11;
    const browL = createHeroClayMesh(getHeroBrowGeo(true),  sp.brow, -0.102, 0.064, 0.244, browOpt);
    browL.rotation.set(0, -0.11, 0);
    const browR = createHeroClayMesh(getHeroBrowGeo(false), sp.brow,  0.102, 0.064, 0.244, browOpt);
    browR.rotation.set(0,  0.11, 0);
    const nose = createHeroClayMesh(getSculptedNoseGeo(false), sp.skin, 0, -0.066, 0.249, noseOpt);
    nose.scale.set(0.78, 0.66, 0.64);
    const smileMesh = createHeroClayMesh(getHeroSmileGeo(), sp.mouth, 0, -0.138, 0.236, mouthOpt);
    smileMesh.rotation.x = 0.26;
    facialFeatures.add(eyeL, eyeR, browL, browR, nose, smileMesh);

    const earL = createHeroClayMesh(getSculptedEarGeo(true),  sp.skin, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = createHeroClayMesh(getSculptedEarGeo(false), sp.skin,  0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    earL.name = 'ear'; earR.name = 'ear';

    head.add(
      faceMesh, facialFeatures, earL, earR,
      createShepherdHeadclothGroup(),
      createTurnaroundDiscipleBeardGroup(sp.beard)
    );

    gHigh.add(lLeg, rLeg, tunicSkirtGrp);
    wrapUpperBodyWithTorsoPivot(gHigh, [tunicBodiceGrp, neck, gearGroup, lArm, rArm, head]);

    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9,
      shepherdStaff
    });
  } else {
    const buildLeg = (isLeft) => {
      const legGrp = new THREE.Group();
      legGrp.name = isLeft ? 'lLeg' : 'rLeg';
      legGrp.position.set(isLeft ? -0.142 : 0.142, 0.72, 0);

      const thigh = createLowPolyMesh(new THREE.CylinderGeometry(0.076, 0.066, 0.34, 8), cfg.skin, 0, -0.17, 0);
      const kneePivot = new THREE.Group();
      kneePivot.name = 'kneePivot';
      kneePivot.position.set(0, -0.32, 0);

      const kneeCap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.062, 0), cfg.skin, 0, 0, 0.004, false);
      kneeCap.scale.set(0.96, 0.90, 0.96);
      const shin = createLowPolyMesh(new THREE.CylinderGeometry(0.066, 0.058, 0.31, 8), cfg.skin, 0, -0.135, 0);

      let ankleParts = [];
      if (isFemale) {
        const slipper = createLowPolyMesh(getSoftSlipperUpperGeo(), cfg.shoe, 0, -0.312, 0.048);
        const shoeSole = createLowPolyMesh(getHeroSandalSoleGeo(), cfg.shoe, 0, -0.378, 0.048);
        const collar = createLowPolyMesh(new THREE.TorusGeometry(0.062, 0.013, 5, 10), cfg.shoe, 0, -0.280, 0.006, false);
        collar.rotation.x = Math.PI * 0.5;
        ankleParts = [slipper, shoeSole, collar];
      } else {
        const foot = createLowPolyMesh(getHeroFootGeo(), cfg.skin, 0, -0.312, 0.048);
        const sole = createLowPolyMesh(getHeroSandalSoleGeo(), cfg.sandal, 0, -0.378, 0.048);
        const foreStrap = createLowPolyMesh(getZacchaeusArchStrapGeo(0.082, 0.026, -0.022, 0.044, 0.015), cfg.sandal, 0, -0.330, 0.164, false);
        foreStrap.rotation.x = 0.24;
        const midStrap = createLowPolyMesh(getZacchaeusArchStrapGeo(0.076, 0.044, -0.024, 0.046, 0.015), cfg.sandal, 0, -0.312, 0.070, false);
        midStrap.rotation.x = 0.16;
        const heelStrap = createLowPolyMesh(
          new THREE.CylinderGeometry(0.070, 0.074, 0.062, 8, 1, false, Math.PI * 0.55, Math.PI * 0.90),
          cfg.sandal, 0, -0.326, -0.040, false
        );
        ankleParts = [foot, sole, foreStrap, midStrap, heelStrap];
      }

      const anklePivot = wrapAnklePivot(ankleParts);
      kneePivot.add(kneeCap, shin, anklePivot);
      legGrp.add(thigh, kneePivot);
      return legGrp;
    };
    const lLeg = buildLeg(true);
    const rLeg = buildLeg(false);

    const skirtCol  = isFemale ? cfg.skirt : cfg.robe;
    const bodiceCol = isFemale ? cfg.bodice : cfg.robe;

    const skirtMesh  = createLowPolyMesh(getPleatedAlineSkirtGeo(), skirtCol, 0, 0.58, 0);
    const bodiceMesh = createLowPolyMesh(getAnatomicalUpperTorsoGeo(), bodiceCol, 0, 1.24, 0);
    const neck       = createLowPolyMesh(new THREE.CylinderGeometry(0.092, 0.112, 0.24, 8), cfg.skin, 0, 1.63, 0, false);

    const mantleGroup = createCleanIsraeliteMantleGroup(cfg.shawl, cfg.stripe1, cfg.stripe2, isFemale);
    const beltGroup   = createEllipticalDoubleRopeBelt(cfg.belt, cfg.beltSub, true);

    // [오픈월드 기본 캐릭터 전용] 가죽 크로스 탐험 가방 & 말아 넣은 두루마리 (뒤·옆에서 NPC와 즉시 차별화!)
    if (cfg.hasExplorerSatchel) {
      const strapF = createLowPolyMesh(new THREE.BoxGeometry(0.075, 0.68, 0.045), '#78350f', -0.02, 1.25, 0.185, false);
      strapF.rotation.z = -0.62;
      const strapB = createLowPolyMesh(new THREE.BoxGeometry(0.075, 0.68, 0.045), '#78350f', -0.02, 1.25, -0.185, false);
      strapB.rotation.z = -0.62;
      const satchelBody = createLowPolyMesh(new THREE.BoxGeometry(0.20, 0.28, 0.24), '#92400e', 0.27, 0.90, -0.05);
      const satchelFlap = createLowPolyMesh(new THREE.BoxGeometry(0.22, 0.11, 0.26), '#b45309', 0.27, 1.00, -0.05, false);
      const satchelClasp = createLowPolyMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), '#fbbf24', 0.37, 0.94, -0.05, false);
      const scrollRoll = createLowPolyMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 6), '#fef3c7', 0.26, 1.06, -0.12, false);
      scrollRoll.rotation.x = Math.PI * 0.45;
      const beltBuckle = createLowPolyMesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), '#f59e0b', 0, 1.00, 0.205, false);
      beltGroup.add(strapF, strapB, satchelBody, satchelFlap, satchelClasp, scrollRoll, beltBuckle);
    }

    const lArm = createSeamlessPonchoArm(true, cfg.shawl, cfg.stripe1, cfg.stripe2, cfg.sleeve, cfg.skin);
    const rArm = createSeamlessPonchoArm(false, cfg.shawl, cfg.stripe1, cfg.stripe2, cfg.sleeve, cfg.skin);

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.92, 0);

    const isHelmet = (!isFemale && cfg.headwear === 'helmet');
    const isHeadband = (!isFemale && cfg.headwear === 'headband');
    const isHooded = isFemale || (cfg.headwear !== 'none' && !isHelmet && !isHeadband);

    const faceMesh = createLowPolyMesh(getSoftLowPolyHeadGeo(isHooded || isHelmet, isFemale), cfg.skin, 0, 0, 0);
    faceMesh.name = 'headBase';
    const facialFeatures = createSoftFacialFeaturesGroup(cfg.skin, cfg.hair, isFemale, isHooded || isHelmet, cfg.browColor || null);
    head.add(faceMesh, facialFeatures);

    // 두건을 쓰지 않은 남자(및 투구 병사·기본 탐험가)는 입체 귀 장착 (두건 착용 시 귀는 두건 내부 수납으로 돌출 방지)
    if (!isHooded) {
      const earX = isHelmet ? 0.228 : 0.236;
      const earL = createLowPolyMesh(getSculptedEarGeo(true),  cfg.skin, -earX, -0.008, -0.012, false);
      const earR = createLowPolyMesh(getSculptedEarGeo(false), cfg.skin,  earX, -0.008, -0.012, false);
      earL.name = 'ear';
      earR.name = 'ear';
      head.add(earL, earR);
    }

    if (isHelmet) {
      const softHelm = createSoftRomanHelmetGroup('#7c8b9c', '#d4a234', '#dc2626', true);
      head.add(softHelm);
    } else if (isHooded) {
      const hoodSeed = (preset === 'hero') ? 0 : idx;
      const openHood = createOpenFrontHoodGroup(
        isFemale ? cfg.veil : cfg.headcloth,
        isFemale,
        cfg.agal1,
        cfg.headwear === 'sudra_double' ? cfg.agal2 : null,
        cfg.veilBand,
        hoodSeed
      );
      head.add(openHood);
    }

    if (isFemale) {
      head.add(createHoodedInnerHairGroup(cfg.hair, true));
    } else {
      if (cfg.headwear === 'none' || isHeadband) {
        const hairStyleIdx = isHeadband ? 0 : ((cfg.beardStyle === 'trimmed') ? 1 : (cfg.beardStyle === 'short' ? 0 : (idx % 2)));
        head.add(createSoftMaleHairGroup(cfg.hair, hairStyleIdx));
        if (isHeadband) {
          // [오픈월드 기본 캐릭터] 황금빛 탐험가 머리띠 + 뒤쪽 나부끼는 두 갈래 리본 꼬리
          const bandMain = createLowPolyMesh(new THREE.CylinderGeometry(0.272, 0.275, 0.058, 10), '#d97706', 0, 0.145, -0.008, false);
          bandMain.scale.set(1.02, 1.0, 1.04);
          const bandTrim = createLowPolyMesh(new THREE.CylinderGeometry(0.278, 0.280, 0.022, 10), '#fbbf24', 0, 0.145, -0.008, false);
          bandTrim.scale.set(1.02, 1.0, 1.04);
          const knotBack = createLowPolyMesh(new THREE.DodecahedronGeometry(0.056, 0), '#d97706', 0, 0.135, -0.295, false);
          const tailL = createLowPolyMesh(new THREE.BoxGeometry(0.048, 0.22, 0.024), '#f59e0b', -0.048, 0.02, -0.32, false);
          tailL.rotation.set(0.28, 0, -0.22);
          const tailR = createLowPolyMesh(new THREE.BoxGeometry(0.048, 0.19, 0.024), '#06b6d4',  0.048, 0.03, -0.32, false);
          tailR.rotation.set(0.28, 0,  0.22);
          head.add(bandMain, bandTrim, knotBack, tailL, tailR);
        }
      } else {
        head.add(createHoodedInnerHairGroup(cfg.hair, false));
      }

      if (cfg.beardStyle && cfg.beardStyle !== 'none') {
        head.add(createSoftLowPolyBeardGroup(cfg.beardStyle, cfg.hair, isHooded));
      }
    }

    if (cfg.hasHalo) {
      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(0.50, 0.65, 16),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.80 })
      );
      haloRing.position.set(0, 0.14, -0.40);
      head.add(haloRing);
    }

    const upperNodes = [bodiceMesh, neck, mantleGroup, beltGroup, lArm, rArm, head];
    if (cfg.hasWings) {
      const wingL = createLowPolyMesh(new THREE.ConeGeometry(0.36, 1.25, 4), '#fef9c3', -0.44, 1.38, -0.32, false);
      wingL.rotation.z =  0.68;
      wingL.scale.set(0.45, 1.0, 1.0);
      const wingR = createLowPolyMesh(new THREE.ConeGeometry(0.36, 1.25, 4), '#fef9c3',  0.44, 1.38, -0.32, false);
      wingR.rotation.z = -0.68;
      wingR.scale.set(0.45, 1.0, 1.0);
      upperNodes.push(wingL, wingR);
    }
    gHigh.add(lLeg, rLeg, skirtMesh);
    wrapUpperBodyWithTorsoPivot(gHigh, upperNodes);
    customUserData = collectCharacterJointRig(gHigh, {
      walkPhase: idx * 0.9
    });
  }

  // ----------------------------------------------------
  // [개선된 1-Draw-Call 사람 실루엣 LOD] 원거리용 통합 소프트 로우폴리 모델 (gLow)
  // - 기존 7개 박스(7 draw calls, 네모 형태)를 단일 버텍스 컬러 메쉬(1 draw call)로 통합!
  // - 둥근 머리·헤어/두건·어깨·A라인 로브·양팔·발·날개 윤곽이 또렷하면서도 모바일 FPS 대폭 향상
  // ----------------------------------------------------
  const gLow = new THREE.Group();
  const lowSilhouetteMesh = new THREE.Mesh(
    getMergedLowPolySilhouetteGeo(preset, cfg, isFemale),
    getSharedLowPolySilhouetteMat()
  );
  lowSilhouetteMesh.castShadow = false;
  lowSilhouetteMesh.receiveShadow = false;
  gLow.add(lowSilhouetteMesh);

  lodGroup.addLevel(gHigh, 0);
  const lodSwitchDist = miracleSunSystem.isMobile ? 20 : 32;
  lodGroup.addLevel(gLow, lodSwitchDist);

  lodGroup.scale.set(sc, sc, sc);

  // High Mesh 기준 관절 제어 포인터 맵핑 (업데이트 함수용)
  lodGroup.userData = customUserData || collectCharacterJointRig(gHigh, { walkPhase: idx * 0.9 });
  lodGroup.userData.characterPreset = preset;
  return lodGroup;
};

let _sharedLowPolySilhouetteMat = null;
function getSharedLowPolySilhouetteMat() {
  if (!_sharedLowPolySilhouetteMat) {
    _sharedLowPolySilhouetteMat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      vertexColors: true,
      flatShading: true,
      shininess: 0,
      specular: 0x000000
    });
    _sharedLowPolySilhouetteMat.userData = { _cached: true };
  }
  return _sharedLowPolySilhouetteMat;
}

const _lowPolySilhouetteGeoCache = {};
function getMergedLowPolySilhouetteGeo(preset, cfg, isFemale) {
  const isJesus = (preset === 'jesus');
  const isHero  = (preset === 'hero');
  const isZac   = (preset === 'zacchaeus');
  const isParalytic = (preset === 'paralytic');
  const isShepherd = (preset === 'shepherd');
  const isTurnaroundDisciple = (preset === 'peter' || preset === 'james' || preset === 'john');
  const isClubKid = (preset === 'pathfinder' || preset === 'adventurer');
  const isClubKidV2 = (preset === 'pathfinder_v2' || preset === 'adventurer_v2');
  const isAnyClubKid = (isClubKid || isClubKidV2);
  const isHelmet = (!isJesus && !isFemale && cfg.headwear === 'helmet');
  const isHeadband = (!isJesus && !isFemale && cfg.headwear === 'headband');
  const isHooded = (!isJesus && !isZac && !isParalytic && !isTurnaroundDisciple && !isHelmet && !isHeadband && !isAnyClubKid) && (isFemale || cfg.headwear !== 'none');

  const skinCol   = isJesus ? '#f0c4a0' : cfg.skin;
  const hairCol   = isJesus ? '#5a3824' : cfg.hair;
  const hoodCol   = isHooded ? (isFemale ? cfg.veil : cfg.headcloth) : '';
  const bodiceCol = isJesus ? '#eceae6' : (isAnyClubKid ? cfg.shirt : (isFemale ? cfg.bodice : cfg.robe));
  const skirtCol  = isJesus ? '#eceae6' : (isAnyClubKid ? cfg.shorts : (isFemale ? cfg.skirt : cfg.robe));
  const shawlCol  = isJesus ? '#c9382c' : (isClubKid ? cfg.scarf : (isClubKidV2 ? cfg.shirt : cfg.shawl));
  const sleeveCol = isJesus ? '#eceae6' : ((isAnyClubKid || isHero || isZac || isParalytic || isShepherd || isTurnaroundDisciple) ? (cfg.shirt || cfg.robe) : cfg.shawl);
  const beltCol   = isJesus ? '#7c5638' : cfg.belt;
  const shoeCol   = isJesus ? '#452a19' : (isAnyClubKid ? cfg.shoe : (isFemale ? cfg.shoe : cfg.sandal));
  const hasWings  = Boolean(cfg.hasWings);

  const key = [
    isJesus ? 'J' : (isHero ? 'E' : (isZac ? 'Z' : (isParalytic ? 'P' : (isShepherd ? 'S' : (isTurnaroundDisciple ? ('TD_' + preset) : (isClubKidV2 ? 'CV2' : (isClubKid ? 'C' : (isFemale ? 'F' : 'M')))))))),
    isAnyClubKid ? preset : '',
    isHooded ? 'H' : (isHelmet ? 'K' : (isHeadband ? 'B' : 'U')),
    hasWings ? 'W' : 'N',
    skinCol, hairCol, hoodCol, bodiceCol, skirtCol, shawlCol, beltCol, shoeCol
  ].join('|');

  if (_lowPolySilhouetteGeoCache[key]) return _lowPolySilhouetteGeoCache[key];

  const positions = [];
  const colors = [];
  const tmpColor = new THREE.Color();
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpScale = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  const appendPart = (rawGeo, hexColor, tx, ty, tz, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
    tmpColor.set(hexColor);
    tmpPos.set(tx, ty, tz);
    tmpEuler.set(rx, ry, rz);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(sx, sy, sz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);

    const attr = g.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      tmpV.set(attr.getX(i), attr.getY(i), attr.getZ(i)).applyMatrix4(tmpMat);
      positions.push(tmpV.x, tmpV.y, tmpV.z);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    if (g !== rawGeo) g.dispose();
    rawGeo.dispose();
  };

  if (isClubKidV2) {
    const isAdv = (preset === 'adventurer_v2');
    const headY = isAdv ? 1.64 : 1.78;
    const headR = isAdv ? 0.30 : 0.27;
    // 1) 머리·목·헤어
    appendPart(new THREE.IcosahedronGeometry(headR, 0), skinCol, 0, headY, 0.01, isAdv ? 1.08 : 1.00, 1.02, 0.95);
    appendPart(new THREE.CylinderGeometry(0.085, 0.102, 0.14, 5), skinCol, 0, isAdv ? 1.35 : 1.51, 0);
    appendPart(new THREE.IcosahedronGeometry(headR * 1.10, 0), hairCol, 0, headY + 0.05, -0.02, isAdv ? 1.08 : 1.02, 0.96, 1.02);

    // 2) 티셔츠 상체 & 벨트 & 반바지 골반/양다리
    appendPart(new THREE.CylinderGeometry(0.24, 0.25, isAdv ? 0.56 : 0.54, 6), bodiceCol, 0, isAdv ? 1.01 : 1.20, 0, 1.05, 1.0, 0.74);
    if (!isAdv) {
      appendPart(new THREE.CylinderGeometry(0.254, 0.256, 0.06, 6), beltCol, 0, 0.895, 0, 1.02, 1.0, 0.74);
    }
    appendPart(new THREE.CylinderGeometry(0.245, 0.245, 0.24, 6), skirtCol, 0, isAdv ? 0.68 : 0.80, 0, 1.02, 1.0, 0.74);
    appendPart(new THREE.CylinderGeometry(0.115, 0.122, isAdv ? 0.20 : 0.26, 6), skirtCol, isAdv ? -0.138 : -0.130, isAdv ? 0.50 : 0.59, 0);
    appendPart(new THREE.CylinderGeometry(0.115, 0.122, isAdv ? 0.20 : 0.26, 6), skirtCol, isAdv ?  0.138 :  0.130, isAdv ? 0.50 : 0.59, 0);

    // 3) 정강이 맨다리 & 운동화
    appendPart(new THREE.CylinderGeometry(0.068, 0.058, isAdv ? 0.30 : 0.36, 5), skinCol, isAdv ? -0.138 : -0.130, isAdv ? 0.25 : 0.28, 0);
    appendPart(new THREE.CylinderGeometry(0.068, 0.058, isAdv ? 0.30 : 0.36, 5), skinCol, isAdv ?  0.138 :  0.130, isAdv ? 0.25 : 0.28, 0);
    appendPart(new THREE.CylinderGeometry(0.072, 0.095, 0.26, 6), shoeCol, isAdv ? -0.138 : -0.130, 0.080, 0.05, 1.0, 1.0, 0.72, Math.PI * 0.48, 0, 0);
    appendPart(new THREE.CylinderGeometry(0.072, 0.095, 0.26, 6), shoeCol, isAdv ?  0.138 :  0.130, 0.080, 0.05, 1.0, 1.0, 0.72, Math.PI * 0.48, 0, 0);

    // 4) 반팔 소매 · 맨팔 · 손 & 오른팔 로고 점
    const armY = isAdv ? 1.15 : 1.30;
    appendPart(new THREE.CylinderGeometry(0.105, 0.125, 0.20, 6), sleeveCol, -0.30, armY, 0, 1, 1, 1, 0, 0, -0.22);
    appendPart(new THREE.CylinderGeometry(0.105, 0.125, 0.20, 6), sleeveCol,  0.30, armY, 0, 1, 1, 1, 0, 0,  0.22);
    appendPart(new THREE.CylinderGeometry(0.068, 0.056, isAdv ? 0.22 : 0.26, 5), skinCol, -0.33, armY - 0.19, 0, 1, 1, 1, 0, 0, -0.10);
    appendPart(new THREE.CylinderGeometry(0.068, 0.056, isAdv ? 0.22 : 0.26, 5), skinCol,  0.33, armY - 0.19, 0, 1, 1, 1, 0, 0,  0.10);
    appendPart(
      new THREE.IcosahedronGeometry(0.062, 0),
      isAdv ? '#1d4ed8' : '#dc2626',
      -0.365, armY, 0,
      0.35, 1.0, 0.9,
      0, 0, -0.22
    );
  } else {
    // 1) 둥근 로우폴리 머리 & 목 (두건 착용 시에도 정면 얼굴이 선명히 드러나도록 살짝 전방 배치)
    appendPart(new THREE.IcosahedronGeometry(0.242, 0), skinCol, 0, 1.92, isHooded ? 0.055 : 0.015, 0.98, 1.10, 0.96);
    appendPart(new THREE.CylinderGeometry(0.088, 0.112, 0.18, 5), skinCol, 0, 1.63, 0);

    // 2) 머리 위 헤어 / 두건 / 투구 윤곽
    if (isJesus || (isTurnaroundDisciple && preset !== 'peter')) {
      appendPart(new THREE.IcosahedronGeometry(0.285, 0), hairCol, 0, 1.97, -0.04, 1.10, 1.12, 1.08);
      appendPart(new THREE.CylinderGeometry(0.26, 0.28, 0.36, 6), hairCol, 0, 1.74, -0.06, 1.05, 1.0, 0.88);
    } else if (isHelmet) {
      appendPart(new THREE.IcosahedronGeometry(0.29, 0), '#64748b', 0, 2.02, -0.02, 1.04, 0.92, 1.08);
      appendPart(new THREE.BoxGeometry(0.09, 0.18, 0.42), '#dc2626', 0, 2.28, -0.03);
    } else if (isHooded) {
      // 두건이 얼굴을 덮지 않고 머리 뒤·위·양옆을 감싸는 자연스러운 윤곽
      appendPart(new THREE.IcosahedronGeometry(0.295, 0), hoodCol, 0, 2.01, -0.095, 1.08, 1.12, 0.96);
      appendPart(new THREE.CylinderGeometry(0.27, 0.34, 0.38, 6), hoodCol, 0, 1.73, -0.105, 1.08, 1.0, 0.86);
    } else if (isHeadband) {
      appendPart(new THREE.IcosahedronGeometry(0.272, 0), hairCol, 0, 2.01, -0.03, 1.08, 0.96, 1.06);
      appendPart(new THREE.TorusGeometry(0.285, 0.025, 5, 12), cfg.agal1 || '#9e7d56', 0, 2.01, -0.015, 1.0, 1.0, 0.96, Math.PI * 0.5, 0, 0);
    } else {
      appendPart(new THREE.IcosahedronGeometry(0.268, 0), hairCol, 0, 2.01, -0.03, 1.06, 0.95, 1.06);
    }

    // 3) 슬림한 어깨·상체 + 숄/붉은 띠 + 허리띠 + A라인 롱 로브
    appendPart(new THREE.CylinderGeometry(0.265, 0.21, 0.56, 6), bodiceCol, 0, 1.28, 0, 1.12, 1.0, 0.66);
    if (isJesus || isTurnaroundDisciple) {
      appendPart(new THREE.BoxGeometry(0.24, 0.56, 0.10), shawlCol,  0.04, 1.24,  0.175, 1.0, 1.0, 1.0, 0.10, 0, -0.44);
      appendPart(new THREE.BoxGeometry(0.28, 0.62, 0.10), shawlCol, -0.14, 0.72,  0.265, 1.0, 1.0, 1.0, 0.22, 0, -0.44);
      appendPart(new THREE.BoxGeometry(0.24, 0.56, 0.10), shawlCol,  0.04, 1.24, -0.175, 1.0, 1.0, 1.0, -0.10, 0, -0.44);
      appendPart(new THREE.BoxGeometry(0.28, 0.62, 0.10), shawlCol, -0.14, 0.72, -0.265, 1.0, 1.0, 1.0, -0.22, 0, -0.44);
    } else if (!isZac && !isParalytic) {
      appendPart(new THREE.CylinderGeometry(0.19, 0.35, 0.22, 6), shawlCol, 0, 1.46, -0.01, 1.08, 1.0, 0.72);
    }
    appendPart(new THREE.CylinderGeometry(0.24, 0.25, 0.09, 6), beltCol, 0, 0.98, 0, 1.02, 1.0, 0.72);
    appendPart(new THREE.CylinderGeometry(0.23, 0.41, 0.88, 7), skirtCol, 0, 0.54, 0, 1.0, 1.0, 0.74);
    if (isJesus || (isTurnaroundDisciple && (preset === 'peter' || preset === 'james'))) {
      const tp = TURNAROUND_DISCIPLE_PALETTES[isJesus ? 'jesus' : preset];
      appendPart(new THREE.IcosahedronGeometry(0.165, 0), tp.beard, 0, 1.74, 0.12);
    } else if (isParalytic) {
      appendPart(new THREE.IcosahedronGeometry(0.168, 0), PARALYTIC_CLAY_PALETTE.beard, 0, 1.73, 0.12);
    } else if (isHero) {
      appendPart(new THREE.BoxGeometry(0.14, 0.20, 0.20), HERO_CLAY_PALETTE.pouchLeather, 0.30, 0.89, 0.05);
      appendPart(new THREE.CylinderGeometry(0.36, 0.42, 0.62, 6, 1, false, Math.PI * 0.55, Math.PI * 0.90), shawlCol, 0, 0.88, -0.05, 1.0, 1.0, 0.85);
    } else if (isZac) {
      appendPart(new THREE.BoxGeometry(0.14, 0.20, 0.20), ZACCHAEUS_CLAY_PALETTE.pouch, 0.30, 0.89, 0.05);
      appendPart(new THREE.IcosahedronGeometry(0.16, 0), ZACCHAEUS_CLAY_PALETTE.beard, 0, 1.72, 0.11);
    }

    // 4) 자연스럽게 내려온 양팔 & 손
    appendPart(new THREE.CylinderGeometry(0.098, 0.068, 0.56, 5), sleeveCol, -0.32, 1.25, 0, 1, 1, 1, 0, 0, -0.20);
    appendPart(new THREE.CylinderGeometry(0.098, 0.068, 0.56, 5), sleeveCol,  0.32, 1.25, 0, 1, 1, 1, 0, 0,  0.20);
    if (isAnyClubKid) {
      appendPart(
        new THREE.IcosahedronGeometry(0.065, 0),
        (preset === 'pathfinder') ? '#dc2626' : '#1d4ed8',
        -0.365, 1.37, 0,
        0.35, 1.0, 0.9,
        0, 0, -0.20
      );
    }
    appendPart(new THREE.IcosahedronGeometry(0.062, 0), skinCol, -0.38, 0.94, 0.02);
    appendPart(new THREE.IcosahedronGeometry(0.062, 0), skinCol,  0.38, 0.94, 0.02);

    // 5) 두 발(경사 다면체 슈즈/샌들 실루엣)
    appendPart(new THREE.CylinderGeometry(0.072, 0.095, 0.26, 6), shoeCol, -0.14, 0.065, 0.05, 1.0, 1.0, 0.72, Math.PI * 0.48, 0, 0);
    appendPart(new THREE.CylinderGeometry(0.072, 0.095, 0.26, 6), shoeCol,  0.14, 0.065, 0.05, 1.0, 1.0, 0.72, Math.PI * 0.48, 0, 0);

    // 6) 천사 날개 실루엣
    if (hasWings) {
      appendPart(new THREE.ConeGeometry(0.34, 1.20, 4), '#fef9c3', -0.44, 1.38, -0.30, 0.45, 1.0, 1.0, 0, 0,  0.68);
      appendPart(new THREE.ConeGeometry(0.34, 1.20, 4), '#fef9c3',  0.44, 1.38, -0.30, 0.45, 1.0, 1.0, 0, 0, -0.68);
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.computeVertexNormals();
  markCachedGeo(merged);
  _lowPolySilhouetteGeoCache[key] = merged;
  return merged;
}

// 멀티플레이 선택 가능 캐릭터 프리셋 지원 (예수님·천사 원천 차단)
window.selectedMiracleHeroPreset = window.selectedMiracleHeroPreset || { preset: 'hero', idx: 0 };

function createLowPolyHarvestAxeMesh() {
  const g = new THREE.Group();
  const handle = createLowPolyMesh(new THREE.CylinderGeometry(0.034, 0.042, 0.92, 5), '#6b4226', 0, -0.02, 0.28, false);
  handle.rotation.x = Math.PI * 0.45;
  const bind = createLowPolyMesh(new THREE.CylinderGeometry(0.054, 0.054, 0.14, 6), '#92400e', 0, -0.07, 0.58, false);
  bind.rotation.x = Math.PI * 0.45;
  // 도끼날(철/돌) + 반대편 곡괭이 팁 — 손바닥 gripPoint(0,0,0)를 기준으로 손목·팔꿈치 스윙과 1:1 연동
  const axeBlade = createLowPolyMesh(new THREE.ConeGeometry(0.18, 0.34, 4), '#94a3b8', 0, -0.22, 0.62, false);
  axeBlade.rotation.x = Math.PI;
  axeBlade.scale.set(0.35, 1.0, 1.15);
  const pickTip = createLowPolyMesh(new THREE.ConeGeometry(0.08, 0.26, 4), '#cbd5e1', 0, 0.07, 0.60, false);
  pickTip.scale.set(0.55, 1.0, 0.85);
  g.add(handle, bind, axeBlade, pickTip);
  return g;
}

// =========================================================================
// [중풍병자 옥상 지붕 뜯기 전용] 로우폴리 목수 망치 & 갈대 매트 들것 & 눕기 포즈 헬퍼
// =========================================================================
window.createLowPolyWoodHammerMesh = function (scale = 1.0) {
  const g = new THREE.Group();
  const s = scale || 1.0;
  const handle = createLowPolyMesh(new THREE.CylinderGeometry(0.028 * s, 0.035 * s, 0.62 * s, 6), '#78492a', 0, -0.02 * s, 0.21 * s, false);
  handle.rotation.x = Math.PI * 0.45;
  const bind = createLowPolyMesh(new THREE.CylinderGeometry(0.044 * s, 0.044 * s, 0.12 * s, 6), '#bfa276', 0, -0.06 * s, 0.46 * s, false);
  bind.rotation.x = Math.PI * 0.45;
  const malletHead = createLowPolyMesh(new THREE.BoxGeometry(0.15 * s, 0.25 * s, 0.17 * s), '#9a6539', 0, -0.06 * s, 0.48 * s, true);
  malletHead.rotation.x = -0.10;
  const faceTop = createLowPolyMesh(new THREE.BoxGeometry(0.156 * s, 0.036 * s, 0.176 * s), '#5c3a1e', 0, 0.056 * s, 0.47 * s, false);
  faceTop.rotation.x = -0.10;
  const faceBot = createLowPolyMesh(new THREE.BoxGeometry(0.156 * s, 0.036 * s, 0.176 * s), '#5c3a1e', 0, -0.176 * s, 0.49 * s, false);
  faceBot.rotation.x = -0.10;
  g.add(handle, bind, malletHead, faceTop, faceBot);
  return g;
};

let _wovenStrawMatMaterial = null;
function getWovenStrawMatMaterial() {
  if (_wovenStrawMatMaterial) return _wovenStrawMatMaterial;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c9ab74';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      const alt = ((x / 16 + y / 16) % 2 === 0);
      ctx.fillStyle = alt ? '#dfc594' : '#b8945c';
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = alt ? '#efe0b8' : '#a37e47';
      ctx.fillRect(x + 2, y + 4, 12, 5);
      ctx.fillStyle = '#7e5d32';
      ctx.fillRect(x, y, 16, 1);
      ctx.fillRect(x, y, 1, 16);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.userData = Object.assign({}, tex.userData, { _cached: true });
  _wovenStrawMatMaterial = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.92,
    metalness: 0.02,
    emissive: '#c8a66e',
    emissiveIntensity: 0.14
  });
  _wovenStrawMatMaterial.userData = Object.assign({}, _wovenStrawMatMaterial.userData, { _cached: true });
  return _wovenStrawMatMaterial;
}

window.createParalyticStretcherMesh = function () {
  const g = new THREE.Group();
  g.name = 'paralyticStretcher';
  const poleCol = '#7c5334';
  const crossCol = '#6e472b';
  const legCol = '#6b4426';
  const ropeCol = '#bfa276';
  const pillowCol = '#e6dcc8';
  const pillowCurlCol = '#bfb096';

  [[-0.44, -0.92], [0.44, -0.92], [-0.44, 0.92], [0.44, 0.92]].forEach(([lx, lz]) => {
    const leg = createLowPolyMesh(new THREE.CylinderGeometry(0.044, 0.036, 0.18, 6), legCol, lx, 0.09, lz, true);
    g.add(leg);
  });

  [-0.46, 0.46].forEach(px => {
    const pole = createLowPolyMesh(new THREE.CylinderGeometry(0.050, 0.050, 3.32, 7), poleCol, px, 0.22, 0, true);
    pole.rotation.x = Math.PI * 0.5;
    const capF = createLowPolyMesh(new THREE.SphereGeometry(0.050, 6, 5), crossCol, px, 0.22,  1.66, false);
    const capB = createLowPolyMesh(new THREE.SphereGeometry(0.050, 6, 5), crossCol, px, 0.22, -1.66, false);
    g.add(pole, capF, capB);
  });

  [-0.92, 0.92].forEach(cz => {
    const bar = createLowPolyMesh(new THREE.CylinderGeometry(0.042, 0.042, 1.04, 6), crossCol, 0, 0.22, cz, false);
    bar.rotation.z = Math.PI * 0.5;
    g.add(bar);
    [-0.46, 0.46].forEach(cx => {
      const lash1 = createLowPolyMesh(new THREE.TorusGeometry(0.068, 0.017, 5, 8), ropeCol, cx, 0.22, cz, false);
      lash1.rotation.set(0.45, Math.PI * 0.25, 0.35);
      const lash2 = createLowPolyMesh(new THREE.TorusGeometry(0.068, 0.017, 5, 8), ropeCol, cx, 0.22, cz, false);
      lash2.rotation.set(-0.45, -Math.PI * 0.25, 0.35);
      g.add(lash1, lash2);
    });
  });
  [-0.46, 0.46].forEach(px => {
    const midWrap = createLowPolyMesh(new THREE.CylinderGeometry(0.060, 0.060, 0.08, 7), ropeCol, px, 0.22, 0, false);
    midWrap.rotation.x = Math.PI * 0.5;
    g.add(midWrap);
  });

  const matGeo = new THREE.BoxGeometry(0.86, 0.072, 1.80);
  const matMesh = new THREE.Mesh(matGeo, getWovenStrawMatMaterial());
  matMesh.position.set(0, 0.246, 0);
  matMesh.castShadow = true;
  matMesh.receiveShadow = true;
  g.add(matMesh);

  [-0.415, 0.415].forEach(rx => {
    const rim = createLowPolyMesh(new THREE.BoxGeometry(0.045, 0.082, 1.82), '#b8955c', rx, 0.248, 0, false);
    g.add(rim);
  });

  const pillow = createLowPolyMesh(new THREE.CylinderGeometry(0.112, 0.112, 0.72, 10), pillowCol, 0, 0.342, -0.68, true);
  pillow.rotation.z = Math.PI * 0.5;
  pillow.scale.set(0.92, 1.0, 1.12);
  [-0.362, 0.362].forEach(px => {
    const spiral = createLowPolyMesh(new THREE.TorusGeometry(0.056, 0.014, 5, 10), pillowCurlCol, px, 0.342, -0.68, false);
    spiral.rotation.y = Math.PI * 0.5;
    const core = createLowPolyMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 6), '#9e8e74', px, 0.342, -0.68, false);
    core.rotation.z = Math.PI * 0.5;
    g.add(spiral, core);
  });
  g.add(pillow);

  g.userData = {
    poleLocalY: 0.22,
    bedTopY: 0.282,
    ropeKnots: [
      [-0.46, 0.22, -0.92],
      [ 0.46, 0.22, -0.92],
      [-0.46, 0.22,  0.92],
      [ 0.46, 0.22,  0.92]
    ]
  };
  return g;
};

window.setParalyticLyingPose = function (mesh, isLying = true) {
  if (!mesh || !mesh.userData) return;
  const u = mesh.userData;
  if (isLying) {
    if (u.torsoPivot) u.torsoPivot.rotation.set(0, 0, 0);
    if (u.lLeg) u.lLeg.rotation.set(0, 0, 0.03);
    if (u.rLeg) u.rLeg.rotation.set(0, 0, -0.03);
    if (u.lKnee) u.lKnee.rotation.set(0, 0, 0);
    if (u.rKnee) u.rKnee.rotation.set(0, 0, 0);
    if (u.lAnkle) u.lAnkle.rotation.set(0, 0, 0);
    if (u.rAnkle) u.rAnkle.rotation.set(0, 0, 0);
    if (u.head) u.head.rotation.set(0.12, 0, 0);
    if (u.lArm) u.lArm.rotation.set(-0.22, 0, -0.08);
    if (u.rArm) u.rArm.rotation.set(-0.22, 0,  0.08);
    if (u.lElbow) u.lElbow.rotation.set(-1.16, 0,  0.64);
    if (u.rElbow) u.rElbow.rotation.set(-1.16, 0, -0.64);
  } else {
    if (u.torsoPivot) u.torsoPivot.rotation.set(0, 0, 0);
    if (u.lLeg) u.lLeg.rotation.set(0, 0, 0);
    if (u.rLeg) u.rLeg.rotation.set(0, 0, 0);
    if (u.lKnee) u.lKnee.rotation.set(0, 0, 0);
    if (u.rKnee) u.rKnee.rotation.set(0, 0, 0);
    if (u.lAnkle) u.lAnkle.rotation.set(0, 0, 0);
    if (u.rAnkle) u.rAnkle.rotation.set(0, 0, 0);
    if (u.head) u.head.rotation.set(0, 0, 0);
    if (u.lArm) u.lArm.rotation.set(0, 0, 0);
    if (u.rArm) u.rArm.rotation.set(0, 0, 0);
    if (u.lElbow) u.lElbow.rotation.set(0, 0, 0);
    if (u.rElbow) u.rElbow.rotation.set(0, 0, 0);
  }
  if (u._limbAnim) {
    u._limbAnim.lArmX = u.lArm ? u.lArm.rotation.x : 0;
    u._limbAnim.rArmX = u.rArm ? u.rArm.rotation.x : 0;
    u._limbAnim.lArmZ = u.lArm ? u.lArm.rotation.z : 0;
    u._limbAnim.rArmZ = u.rArm ? u.rArm.rotation.z : 0;
    u._limbAnim.lElbowX = u.lElbow ? u.lElbow.rotation.x : 0;
    u._limbAnim.rElbowX = u.rElbow ? u.rElbow.rotation.x : 0;
    u._limbAnim.lLegX = 0;
    u._limbAnim.rLegX = 0;
    u._limbAnim.lKneeX = 0;
    u._limbAnim.rKneeX = 0;
    u._limbAnim.headX = u.head ? u.head.rotation.x : 0;
    u._limbAnim.headY = 0;
    u._limbAnim.moveBlend = 0;
  }
};

// 플레이어 캐릭터 생성기 (항상 고해상도(LOD 0) 강제 추출 유지 + 멀티플레이 선택 캐릭터 반영)
window.createMiracleHeroMesh = function () {
  const sel = window.selectedMiracleHeroPreset || { preset: 'hero', idx: 0 };
  const rawPreset = String(sel.preset || 'hero');
  const safePreset = (rawPreset === 'jesus' || rawPreset === 'angel') ? 'hero' : rawPreset;
  const safeIdx = Number.isFinite(sel.idx) ? sel.idx : 0;

  const g = window.createLowPolyPersonMesh(safePreset, safeIdx);
  const heroGrp = new THREE.Group();
  const stanceRoot = g.levels[0].object.clone();
  stanceRoot.name = 'stanceRoot';
  heroGrp.add(stanceRoot);
  heroGrp.scale.copy(g.scale);
  // Object3D.clone()은 userData를 얕은 복사하므로 반드시 복제된 계층에서 이름으로 전신 다관절 피벗을 다시 탐색!
  const u = collectCharacterJointRig(heroGrp, {
    stanceRoot,
    baseScale: g.scale.clone(),
    characterPreset: safePreset,
    hasLongSash: (safePreset === 'peter' || safePreset === 'james' || safePreset === 'john'),
    episodeHero: 'miracle'
  });

  const toolGrp = createLowPolyHarvestAxeMesh();
  toolGrp.visible = false;
  const toolAnchor = u.lGrip || u.lWrist || u.lElbow || u.lArm;
  if (toolAnchor) toolAnchor.add(toolGrp);
  carriedBlockGroup = new THREE.Group();
  carriedBlockGroup.position.set(0, 1.22, -0.36);
  const torsoAttach = (u.torsoPivot && u.torsoPivot.getObjectByName('torsoPivotContent')) || stanceRoot;
  torsoAttach.add(carriedBlockGroup);

  playerLimbs = Object.assign({}, u, { axeTool: toolGrp });
  heroGrp.userData = u;
  if (window.ep4CharacterAnimator) window.ep4CharacterAnimator.reset();
  return heroGrp;
};

// -------------------------------------------------------------------------
// 3-2. 에피소드 4 플레이어 부드러운 전신 상태 머신 애니메이터 (CharacterAnimator)
//      - Idle / Walk-Run 연속 보폭 / Jump / Land(0.2초 스쿼시) / Chop / Emote 24채널 damp 블렌딩
//      - 무릎·발목(힐-토)·팔꿈치·손목·허리 비틀림·선회 뱅킹·망토/배낭 보조 모션 통합 제어
//      - 탭 전환 등에서 dt 급등 시 관절 꺾임 방지를 위해 Math.min(dt, 0.05) 클램핑 강제
// [반석 위의 집 4단계 건축 전용] 목수 손톱(2단계) & 미장 흙손(4단계) 3D 로우폴리 도구
window.createLowPolyHandSawMesh = function (scale = 1.0) {
  const g = new THREE.Group();
  const s = scale || 1.0;
  const grip = createLowPolyMesh(new THREE.BoxGeometry(0.055 * s, 0.14 * s, 0.15 * s), '#7c441c', 0, 0.01 * s, 0.05 * s, false);
  const gripCap = createLowPolyMesh(new THREE.BoxGeometry(0.062 * s, 0.045 * s, 0.17 * s), '#5c2d0c', 0, 0.065 * s, 0.06 * s, false);
  const spine = createLowPolyMesh(new THREE.BoxGeometry(0.026 * s, 0.034 * s, 0.56 * s), '#64748b', 0, 0.045 * s, 0.37 * s, false);
  const blade = createLowPolyMesh(new THREE.BoxGeometry(0.016 * s, 0.125 * s, 0.54 * s), '#cbd5e1', 0, -0.02 * s, 0.36 * s, true);
  for (let i = 0; i < 6; i++) {
    const tooth = createLowPolyMesh(new THREE.ConeGeometry(0.022 * s, 0.042 * s, 3), '#94a3b8', 0, -0.095 * s, (0.14 + i * 0.085) * s, false);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }
  g.add(grip, gripCap, spine, blade);
  return g;
};

window.createLowPolyPlasterTrowelMesh = function (scale = 1.0) {
  const g = new THREE.Group();
  const s = scale || 1.0;
  const grip = createLowPolyMesh(new THREE.CylinderGeometry(0.030 * s, 0.035 * s, 0.22 * s, 6), '#7c441c', 0, 0.01 * s, 0.08 * s, false);
  grip.rotation.x = Math.PI * 0.48;
  const neck = createLowPolyMesh(new THREE.CylinderGeometry(0.018 * s, 0.020 * s, 0.15 * s, 5), '#64748b', 0, -0.03 * s, 0.22 * s, false);
  neck.rotation.x = Math.PI * 0.25;
  const plate = createLowPolyMesh(new THREE.BoxGeometry(0.18 * s, 0.022 * s, 0.29 * s), '#e2e8f0', 0, -0.075 * s, 0.35 * s, true);
  const plasterDab = createLowPolyMesh(new THREE.DodecahedronGeometry(0.068 * s, 0), '#f5ebd6', 0, -0.048 * s, 0.36 * s, false);
  plasterDab.scale.set(1.25, 0.48, 1.15);
  g.add(grip, neck, plate, plasterDab);
  return g;
};

// -------------------------------------------------------------------------
class CharacterAnimator {
  constructor() {
    this.reset();
  }

  reset() {
    this.weights = { idle: 1, walk: 0, jump: 0, land: 0, chop: 0, climb: 0, ladderHammer: 0 };
    this.idlePhase = 0;
    this.walkPhase = 0;
    this.climbPhase = 0;
    this.landTimer = 0;
    this.landDuration = 0.20;
    this.emoteKind = null;
    this.emoteTimer = 0;
    this.emoteDuration = 1.65;
    this.prevFacingYaw = null;
    this.turnVel = 0;
    this.pose = {
      lLegX: 0, rLegX: 0,
      lKneeX: 0, rKneeX: 0,
      lAnkleX: 0, rAnkleX: 0,
      lArmX: 0, rArmX: 0,
      lArmY: 0, rArmY: 0,
      lArmZ: 0, rArmZ: 0,
      lElbowX: 0, rElbowX: 0,
      lWristX: 0, rWristX: 0,
      torsoPitch: 0, torsoYaw: 0, torsoRoll: 0, torsoBobY: 0,
      headX: 0, headY: 0, headZ: 0,
      capeX: 0.04, scarfX: 0.02, packY: 0,
      scaleY: 1, scaleXZ: 1
    };
    this.debugState = { activeState: 'idle', weights: this.weights, scaleY: 1, landTimer: 0 };
  }

  triggerEmote(kind = 'wave', duration = 1.65) {
    this.emoteKind = String(kind || 'wave');
    this.emoteDuration = Math.max(0.6, duration || 1.65);
    this.emoteTimer = this.emoteDuration;
  }

  update(rawDt, now, state) {
    if (!state || !state.limbs) return;
    const limbs = state.limbs;
    if (!limbs.lLeg || !limbs.rLeg || !limbs.lArm || !limbs.rArm) return;

    // 탭 전환/프레임 드롭 시에도 관절 각도가 튀지 않도록 최대 0.05초로 클램핑
    const dt = Math.min(Math.max(rawDt || 0, 0), 0.05);
    const tSec = (now || performance.now()) * 0.001;
    const isGrounded = Boolean(state.isGrounded);
    const prevGrounded = (state.prevGrounded !== undefined) ? Boolean(state.prevGrounded) : isGrounded;
    const velY = Number(state.velY) || 0;
    const prevVelY = Number(state.prevVelY !== undefined ? state.prevVelY : velY) || 0;
    const moveSpeed = Math.max(0, Number(state.moveSpeed) || 0);
    const maxSpeed = Math.max(1, Number(state.maxSpeed) || 9.0);
    const isMoving = Boolean(state.isMoving && moveSpeed > 0.15);
    const isClimbing = Boolean(state.isClimbing);
    const climbVel = Number(state.climbVel) || 0;
    const isChopping = Boolean(state.isChopping && !isClimbing);
    const isLadderHammering = Boolean(state.isLadderHammering && isClimbing);
    const hasLongSash = Boolean(limbs.hasLongSash);

    // 1) 착지 반동, 감정표현 타이머 & 선회 각속도 추적
    if (!isClimbing && !prevGrounded && isGrounded && prevVelY < -2.2) {
      this.landTimer = this.landDuration;
    } else if (isClimbing) {
      this.landTimer = 0;
    }
    if (this.landTimer > 0) {
      this.landTimer = Math.max(0, this.landTimer - dt);
    }
    if (this.emoteTimer > 0) {
      this.emoteTimer = Math.max(0, this.emoteTimer - dt);
      if (this.emoteTimer <= 0) this.emoteKind = null;
    }

    if (typeof state.facingYaw === 'number' && Number.isFinite(state.facingYaw)) {
      if (this.prevFacingYaw !== null && dt > 0.0005) {
        let dYaw = state.facingYaw - this.prevFacingYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        const rawVel = (Math.abs(dYaw) < 1.2) ? THREE.MathUtils.clamp(dYaw / dt, -5.0, 5.0) : 0;
        this.turnVel = THREE.MathUtils.damp(this.turnVel, rawVel, 12, dt);
      }
      this.prevFacingYaw = state.facingYaw;
    } else {
      this.turnVel = THREE.MathUtils.damp(this.turnVel, 0, 12, dt);
    }

    // 2) 목표 가중치 결정 (Idle / Walk-Run / Jump / Land / Chop / Climb)
    const speedRatio = (!isClimbing && isMoving) ? THREE.MathUtils.clamp(moveSpeed / maxSpeed, 0, 1.35) : 0;
    const runBlend = THREE.MathUtils.clamp((speedRatio - 0.55) / 0.45, 0, 1);
    const targetClimb = isClimbing ? 1 : 0;
    const targetChop = isChopping ? 1 : 0;
    const targetJump = (!isClimbing && !isGrounded) ? 1 : 0;
    const targetLand = (!isClimbing && isGrounded && this.landTimer > 0) ? Math.min(1, (this.landTimer / this.landDuration) * 1.15) : 0;
    const targetWalk = (!isClimbing && isGrounded) ? (isMoving ? Math.max(0.25, Math.min(1, speedRatio)) * (1 - targetLand * 0.45) : 0) : 0;
    const targetIdle = (!isClimbing && isGrounded) ? Math.max(0, 1 - targetWalk - targetLand * 0.65) : 0;

    // 3) THREE.MathUtils.damp를 이용한 상태 가중치 실시간 보간
    this.weights.climb = THREE.MathUtils.damp(this.weights.climb || 0, targetClimb, isClimbing ? 18 : 16, dt);
    this.weights.jump = THREE.MathUtils.damp(this.weights.jump, targetJump, isGrounded ? 15 : 18, dt);
    this.weights.land = THREE.MathUtils.damp(this.weights.land, targetLand, targetLand > this.weights.land ? 24 : 14, dt);
    this.weights.walk = THREE.MathUtils.damp(this.weights.walk, targetWalk, targetWalk > this.weights.walk ? 13 : 11, dt);
    this.weights.idle = THREE.MathUtils.damp(this.weights.idle, targetIdle, 10, dt);
    this.weights.chop = THREE.MathUtils.damp(this.weights.chop, targetChop, isChopping ? 22 : 12, dt);
    this.weights.ladderHammer = THREE.MathUtils.damp(this.weights.ladderHammer || 0, isLadderHammering ? 1 : 0, isLadderHammering ? 24 : 14, dt);

    const wSum = (this.weights.idle + this.weights.walk + this.weights.jump + this.weights.land + this.weights.climb) || 1;
    const wIdle = this.weights.idle / wSum;
    const wWalk = this.weights.walk / wSum;
    const wJump = this.weights.jump / wSum;
    const wLand = this.weights.land / wSum;
    const wClimb = this.weights.climb / wSum;
    const wChop = this.weights.chop;
    const wLadderHammer = this.weights.ladderHammer || 0;

    // 4) 위상 진행 (Idle 호흡 & 속도 연동 보폭 & 사다리 수직 이동 위상)
    this.idlePhase += dt * 2.3;
    if (!isClimbing && (isMoving || wWalk > 0.04)) {
      const strideSpeed = isMoving ? Math.max(moveSpeed, 1.5) : 3.2 * wWalk;
      this.walkPhase += dt * (strideSpeed * 1.45);
    }
    if (isClimbing && Math.abs(climbVel) > 0.05) {
      this.climbPhase += climbVel * dt * 2.35;
    }

    // --- 상태별 목표 관절/스케일 포즈 ---
    const breath = Math.sin(this.idlePhase);
    const idleGlance = Math.sin(this.idlePhase * 0.42) * 0.08;
    const idlePose = {
      lLegX: 0, rLegX: 0,
      lKneeX: 0.03 + Math.max(0, breath) * 0.02,
      rKneeX: 0.03 + Math.max(0, breath) * 0.02,
      lAnkleX: -0.02, rAnkleX: -0.02,
      lArmX: breath * 0.04, rArmX: -breath * 0.04,
      lArmZ: -0.02, rArmZ: 0.02,
      lElbowX: -0.12 - Math.max(0, breath) * 0.03,
      rElbowX: -0.12 - Math.max(0, -breath) * 0.03,
      lWristX: 0.02, rWristX: 0.02,
      torsoPitch: breath * 0.015, torsoYaw: 0, torsoRoll: 0,
      torsoBobY: breath * 0.008,
      headX: breath * 0.025, headY: idleGlance, headZ: 0,
      scaleY: 1.0 + breath * 0.012,
      scaleXZ: 1.0 - breath * 0.006
    };

    // [Walk -> Run 연속 보행] 힐 스트라이크/토 오프 발목 + 허리 반대 비틀림 + 머리 시선 역보정
    const s = Math.sin(this.walkPhase);
    const c = Math.cos(this.walkPhase);
    const amp = THREE.MathUtils.lerp(0.45, 1.06, Math.min(1, speedRatio * 0.92));
    const maxYaw = hasLongSash ? 0.08 : 0.14;
    const torsoYawWalk = s * THREE.MathUtils.lerp(0.06, maxYaw, runBlend);
    const walkPose = {
      lLegX: s * THREE.MathUtils.lerp(0.56, 0.72, runBlend) * amp,
      rLegX: -s * THREE.MathUtils.lerp(0.56, 0.72, runBlend) * amp,
      lKneeX: Math.max(0, Math.sin(this.walkPhase + 0.72)) * THREE.MathUtils.lerp(0.52, 0.82, runBlend) * amp,
      rKneeX: Math.max(0, -Math.sin(this.walkPhase + 0.72)) * THREE.MathUtils.lerp(0.52, 0.82, runBlend) * amp,
      lAnkleX: (s > 0 ? -0.20 * s : -0.28 * s) * amp,
      rAnkleX: (-s > 0 ? 0.20 * s : 0.28 * s) * amp,
      lArmX: -s * THREE.MathUtils.lerp(0.50, 0.72, runBlend) * amp,
      rArmX: s * THREE.MathUtils.lerp(0.50, 0.72, runBlend) * amp,
      lArmZ: -0.04, rArmZ: 0.04,
      lElbowX: THREE.MathUtils.lerp(-0.18, -0.46, runBlend) - Math.max(0, s) * THREE.MathUtils.lerp(0.24, 0.38, runBlend) * amp,
      rElbowX: THREE.MathUtils.lerp(-0.18, -0.46, runBlend) - Math.max(0, -s) * THREE.MathUtils.lerp(0.24, 0.38, runBlend) * amp,
      lWristX: -s * 0.16 * amp,
      rWristX: s * 0.16 * amp,
      torsoPitch: THREE.MathUtils.lerp(0.04, 0.14, runBlend),
      torsoYaw: torsoYawWalk,
      torsoRoll: c * 0.03 * amp,
      torsoBobY: Math.abs(s) * THREE.MathUtils.lerp(0.020, 0.046, runBlend),
      headX: 0.02 + Math.abs(s) * 0.03 - THREE.MathUtils.lerp(0.02, 0.07, runBlend),
      headY: -torsoYawWalk * 0.72,
      headZ: -c * 0.015,
      scaleY: 1.0 + Math.abs(c) * 0.02,
      scaleXZ: 1.0 - Math.abs(c) * 0.01
    };

    // [Jump] 상승 만세·무릎 굽힘·토 포인트 & 하강 착지 대비
    const ascendFactor = THREE.MathUtils.clamp((velY + 1.5) / 6.5, 0, 1);
    const jumpPose = {
      lLegX: THREE.MathUtils.lerp(-0.14, -0.36, ascendFactor),
      rLegX: THREE.MathUtils.lerp(-0.22, -0.44, ascendFactor),
      lKneeX: THREE.MathUtils.lerp(0.32, 0.68, ascendFactor),
      rKneeX: THREE.MathUtils.lerp(0.38, 0.74, ascendFactor),
      lAnkleX: THREE.MathUtils.lerp(-0.12, 0.34, ascendFactor),
      rAnkleX: THREE.MathUtils.lerp(-0.10, 0.36, ascendFactor),
      lArmX: THREE.MathUtils.lerp(-0.56, -1.42, ascendFactor),
      rArmX: THREE.MathUtils.lerp(-0.56, -1.42, ascendFactor),
      lArmZ: THREE.MathUtils.lerp(-0.46, -0.26, ascendFactor),
      rArmZ: THREE.MathUtils.lerp(0.46, 0.26, ascendFactor),
      lElbowX: THREE.MathUtils.lerp(-0.22, -0.46, ascendFactor),
      rElbowX: THREE.MathUtils.lerp(-0.22, -0.46, ascendFactor),
      lWristX: THREE.MathUtils.lerp(-0.14, 0.12, ascendFactor),
      rWristX: THREE.MathUtils.lerp(-0.14, 0.12, ascendFactor),
      torsoPitch: THREE.MathUtils.lerp(0.10, -0.10, ascendFactor),
      torsoYaw: 0, torsoRoll: 0, torsoBobY: 0,
      headX: THREE.MathUtils.lerp(0.08, -0.10, ascendFactor),
      headY: 0, headZ: 0,
      scaleY: THREE.MathUtils.lerp(1.03, 1.12, ascendFactor),
      scaleXZ: THREE.MathUtils.lerp(0.985, 0.94, ascendFactor)
    };

    // [Land] 0.2초 무릎 스쿼시 + 상체 충격 흡수
    const landProgress = this.landDuration > 0 ? Math.max(0, Math.min(1, 1 - this.landTimer / this.landDuration)) : 1;
    const squashPulse = Math.sin(landProgress * Math.PI);
    const landPose = {
      lLegX: -0.42 * squashPulse, rLegX: -0.42 * squashPulse,
      lKneeX: 0.78 * squashPulse, rKneeX: 0.78 * squashPulse,
      lAnkleX: -0.18 * squashPulse, rAnkleX: -0.18 * squashPulse,
      lArmX: 0.16 * squashPulse, rArmX: 0.16 * squashPulse,
      lArmZ: -0.38 * squashPulse, rArmZ: 0.38 * squashPulse,
      lElbowX: -0.32 * squashPulse, rElbowX: -0.32 * squashPulse,
      lWristX: 0.14 * squashPulse, rWristX: 0.14 * squashPulse,
      torsoPitch: 0.18 * squashPulse, torsoYaw: 0, torsoRoll: 0,
      torsoBobY: -0.055 * squashPulse,
      headX: 0.08 * squashPulse, headY: 0, headZ: 0,
      scaleY: 1.0 - 0.15 * squashPulse,
      scaleXZ: 1.0 + 0.09 * squashPulse
    };

    // [Climb] 사다리 교차 등반 (양팔 번갈아 뻗어 잡기 + 반대쪽 무릎 들어 올리기)
    const cs = Math.sin(this.climbPhase);
    const cc = Math.cos(this.climbPhase);
    const climbPose = {
      lLegX: -0.34 + cs * 0.44,
      rLegX: -0.34 - cs * 0.44,
      lKneeX: 0.52 - cs * 0.48,
      rKneeX: 0.52 + cs * 0.48,
      lAnkleX: -0.12 + cs * 0.18,
      rAnkleX: -0.12 - cs * 0.18,
      lArmX: -1.95 - cs * 0.58,
      rArmX: -1.95 + cs * 0.58,
      lArmZ: -0.14,
      rArmZ: 0.14,
      lElbowX: -0.72 + cs * 0.38,
      rElbowX: -0.72 - cs * 0.38,
      lWristX: 0.18 - cs * 0.16,
      rWristX: 0.18 + cs * 0.16,
      torsoPitch: 0.10,
      torsoYaw: -cs * 0.10,
      torsoRoll: cc * 0.05,
      torsoBobY: Math.abs(cc) * 0.03,
      headX: -0.16,
      headY: cs * 0.06,
      headZ: 0,
      scaleY: 1.0,
      scaleXZ: 1.0
    };

    const locoKeys = [
      'lLegX', 'rLegX', 'lKneeX', 'rKneeX', 'lAnkleX', 'rAnkleX',
      'lArmX', 'rArmX', 'lArmZ', 'rArmZ', 'lElbowX', 'rElbowX', 'lWristX', 'rWristX',
      'torsoPitch', 'torsoYaw', 'torsoRoll', 'torsoBobY',
      'headX', 'headY', 'headZ', 'scaleY', 'scaleXZ'
    ];
    const target = {};
    for (let i = 0; i < locoKeys.length; i++) {
      const k = locoKeys[i];
      target[k] = idlePose[k] * wIdle + walkPose[k] * wWalk + jumpPose[k] * wJump + landPose[k] * wLand + climbPose[k] * wClimb;
    }
    target.lArmY = 0;
    target.rArmY = 0;

    // 선회 뱅킹 & 시선 리드
    const turnBank = THREE.MathUtils.clamp(-this.turnVel * 0.048, -0.14, 0.14);
    const turnLead = THREE.MathUtils.clamp(this.turnVel * 0.085, -0.24, 0.24);
    target.torsoRoll += turnBank;
    target.headY += turnLead;
    target.headZ += turnBank * 0.35;

    // [Chop] 전신 도끼질 오버레이 (와인드업 → 힘찬 내려치기 → 회수)
    if (wChop > 0.02) {
      const chopDur = Math.max(0.1, Number(state.chopDuration) || 0.35);
      const chopProg = (typeof state.chopTimer === 'number')
        ? THREE.MathUtils.clamp(1 - (state.chopTimer / chopDur), 0, 1)
        : (Math.sin(tSec * 16.0) * 0.5 + 0.5);
      let chArmX, chElbowX, chWristX, chTorsoYaw, chTorsoPitch, chOffArmX;
      if (chopProg < 0.28) {
        const u = chopProg / 0.28;
        chArmX = THREE.MathUtils.lerp(-0.6, -2.32, u);
        chElbowX = THREE.MathUtils.lerp(-0.25, -0.90, u);
        chWristX = THREE.MathUtils.lerp(0.0, -0.38, u);
        chTorsoYaw = THREE.MathUtils.lerp(0.0, 0.24, u);
        chTorsoPitch = THREE.MathUtils.lerp(0.04, -0.10, u);
        chOffArmX = THREE.MathUtils.lerp(0.0, 0.30, u);
      } else if (chopProg < 0.64) {
        const u = (chopProg - 0.28) / 0.36;
        chArmX = THREE.MathUtils.lerp(-2.32, -0.32, u);
        chElbowX = THREE.MathUtils.lerp(-0.90, -0.16, u);
        chWristX = THREE.MathUtils.lerp(-0.38, 0.44, u);
        chTorsoYaw = THREE.MathUtils.lerp(0.24, -0.26, u);
        chTorsoPitch = THREE.MathUtils.lerp(-0.10, 0.24, u);
        chOffArmX = THREE.MathUtils.lerp(0.30, -0.25, u);
      } else {
        const u = (chopProg - 0.64) / 0.36;
        chArmX = THREE.MathUtils.lerp(-0.32, -0.85, u);
        chElbowX = THREE.MathUtils.lerp(-0.16, -0.35, u);
        chWristX = THREE.MathUtils.lerp(0.44, 0.0, u);
        chTorsoYaw = THREE.MathUtils.lerp(-0.26, 0.0, u);
        chTorsoPitch = THREE.MathUtils.lerp(0.24, 0.06, u);
        chOffArmX = THREE.MathUtils.lerp(-0.25, 0.0, u);
      }
      target.lArmX = THREE.MathUtils.lerp(target.lArmX, chArmX, wChop);
      target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.16, wChop);
      target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, chElbowX, wChop);
      target.lWristX = THREE.MathUtils.lerp(target.lWristX, chWristX, wChop);
      target.rArmX = THREE.MathUtils.lerp(target.rArmX, chOffArmX, wChop);
      target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 0.22, wChop);
      target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.36, wChop);
      target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, chTorsoYaw, wChop);
      target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, chTorsoPitch, wChop);
      target.lKneeX = THREE.MathUtils.lerp(target.lKneeX, 0.24, wChop * 0.7);
      target.rKneeX = THREE.MathUtils.lerp(target.rKneeX, 0.24, wChop * 0.7);
    } else if (wLadderHammer > 0.02) {
      // [Ladder Hammer] 사다리에서 오른손과 양발을 고정한 채 왼손으로 방주 벽면을 두드리는 한손 망치질
      const chopDur = Math.max(0.1, Number(state.chopDuration) || 0.35);
      const chopProg = (typeof state.chopTimer === 'number')
        ? THREE.MathUtils.clamp(1 - (state.chopTimer / chopDur), 0, 1)
        : (Math.sin(tSec * 16.0) * 0.5 + 0.5);
      let lhArmX, lhElbowX, lhWristX, lhTorsoYaw;
      if (chopProg < 0.28) {
        const u = chopProg / 0.28;
        lhArmX = THREE.MathUtils.lerp(-1.15, -2.35, u);
        lhElbowX = THREE.MathUtils.lerp(-0.45, -1.05, u);
        lhWristX = THREE.MathUtils.lerp(0.0, -0.35, u);
        lhTorsoYaw = THREE.MathUtils.lerp(0.0, 0.14, u);
      } else if (chopProg < 0.64) {
        const u = (chopProg - 0.28) / 0.36;
        lhArmX = THREE.MathUtils.lerp(-2.35, -0.78, u);
        lhElbowX = THREE.MathUtils.lerp(-1.05, -0.22, u);
        lhWristX = THREE.MathUtils.lerp(-0.35, 0.42, u);
        lhTorsoYaw = THREE.MathUtils.lerp(0.14, -0.14, u);
      } else {
        const u = (chopProg - 0.64) / 0.36;
        lhArmX = THREE.MathUtils.lerp(-0.78, -1.35, u);
        lhElbowX = THREE.MathUtils.lerp(-0.22, -0.55, u);
        lhWristX = THREE.MathUtils.lerp(0.42, 0.0, u);
        lhTorsoYaw = THREE.MathUtils.lerp(-0.14, 0.0, u);
      }
      target.lArmX = THREE.MathUtils.lerp(target.lArmX, lhArmX, wLadderHammer);
      target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.22, wLadderHammer);
      target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, lhElbowX, wLadderHammer);
      target.lWristX = THREE.MathUtils.lerp(target.lWristX, lhWristX, wLadderHammer);
      target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, lhTorsoYaw, wLadderHammer);
    } else if (this.emoteTimer > 0 && this.emoteKind && !state.skipArms) {
      // [Emote] 멀티플레이 5종 감정표현 전신 제스처 블렌딩
      const fade = Math.min(1, this.emoteTimer * 2.5, (this.emoteDuration - this.emoteTimer) * 4.0);
      const ew = THREE.MathUtils.clamp(fade, 0, 1);
      if (this.emoteKind === 'wave') {
        const wv = Math.sin(tSec * 11.0);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -2.35, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.22 + wv * 0.20, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.45 + wv * 0.24, ew);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, wv * 0.35, ew);
        target.torsoRoll = THREE.MathUtils.lerp(target.torsoRoll, -0.05, ew);
      } else if (this.emoteKind === 'cheer') {
        const wv = Math.sin(tSec * 8.5);
        const hop = Math.abs(Math.sin(tSec * 6.0));
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -2.35 + wv * 0.22, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -2.35 - wv * 0.22, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.32, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 0.32, ew);
        target.torsoBobY += hop * 0.05 * ew;
      } else if (this.emoteKind === 'bless') {
        const gt = Math.sin(tSec * 2.6);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -1.05 + gt * 0.14, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -1.05 - gt * 0.14, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.28, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 0.28, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.30, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.30, ew);
      } else if (this.emoteKind === 'pump') {
        const pm = Math.sin(tSec * 9.0);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -1.65 + pm * 0.28, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -1.65 - pm * 0.28, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -1.12, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -1.12, ew);
      } else if (this.emoteKind === 'beckon') {
        const bk = Math.sin(tSec * 7.6);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -1.55 + bk * 0.25, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.75 + bk * 0.35, ew);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, -0.28 + bk * 0.30, ew);
      } else if (this.emoteKind === 'pet_sheep') {
        // 양젖 짜기 · 양털 깎기 전용 부드러운 쓰다듬기/돌보기 동작
        const strokeA = Math.sin(tSec * 11.5);
        const strokeB = Math.cos(tSec * 11.5);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.26, ew);
        target.headX = THREE.MathUtils.lerp(target.headX, 0.24, ew);
        target.lKneeX = THREE.MathUtils.lerp(target.lKneeX, 0.22, ew);
        target.rKneeX = THREE.MathUtils.lerp(target.rKneeX, 0.22, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.86 + strokeA * 0.18, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -0.86 - strokeA * 0.18, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, 0.16, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, -0.16, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.46 + strokeB * 0.16, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.46 - strokeB * 0.16, ew);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, strokeA * 0.22, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, -strokeA * 0.22, ew);
      } else if (this.emoteKind === 'draw_water') {
        // 야곱의 우물 두레박 줄 당기기/물 끌어올리기 전신 모션
        const pull = Math.sin(tSec * 11.5);
        const pull2 = Math.cos(tSec * 11.5);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.18 + Math.abs(pull) * 0.05, ew);
        target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, pull * 0.14, ew);
        target.headX = THREE.MathUtils.lerp(target.headX, 0.14, ew);
        target.lKneeX = THREE.MathUtils.lerp(target.lKneeX, 0.16, ew);
        target.rKneeX = THREE.MathUtils.lerp(target.rKneeX, 0.16, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -1.12 + pull * 0.42, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -1.12 - pull * 0.42, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, 0.14, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, -0.14, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.68 - Math.max(0, -pull) * 0.45, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.68 - Math.max(0, pull) * 0.45, ew);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, pull2 * 0.22, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, -pull2 * 0.22, ew);
      } else if (this.emoteKind === 'water_farm') {
        // 밭 물주기 전용: 물항아리를 앞으로 기울여 좌우로 골고루 붓는 전신 모션
        const sweep = Math.sin(tSec * 6.4);
        const pourPulse = Math.sin(tSec * 12.8);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.24, ew);
        target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, sweep * 0.22, ew);
        target.headX = THREE.MathUtils.lerp(target.headX, 0.24, ew);
        target.headY = THREE.MathUtils.lerp(target.headY, sweep * 0.14, ew);
        target.lKneeX = THREE.MathUtils.lerp(target.lKneeX, 0.16, ew);
        target.rKneeX = THREE.MathUtils.lerp(target.rKneeX, 0.16, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.82 + sweep * 0.08, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, 0.22, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.58, ew);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, 0.12, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -1.22 + pourPulse * 0.06, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, -0.14 + sweep * 0.22, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.42 - Math.abs(sweep) * 0.08, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, 0.56 + pourPulse * 0.14, ew);
      } else if (this.emoteKind === 'build_hammer') {
        // [반석 건축 1단계] 힘차게 망치를 들어 올려 내리치는 목수 망치질
        const ep = THREE.MathUtils.clamp(1 - (this.emoteTimer / Math.max(0.01, this.emoteDuration)), 0, 1);
        let hArmX, hElbowX, hWristX, hPitch, hYaw, hKnee;
        if (ep < 0.30) {
          const u = ep / 0.30;
          hArmX = THREE.MathUtils.lerp(-0.68, -2.40, u);
          hElbowX = THREE.MathUtils.lerp(-0.35, -0.95, u);
          hWristX = THREE.MathUtils.lerp(0.0, -0.35, u);
          hPitch = THREE.MathUtils.lerp(0.06, -0.10, u);
          hYaw = THREE.MathUtils.lerp(0.0, -0.22, u);
          hKnee = THREE.MathUtils.lerp(0.08, 0.04, u);
        } else if (ep < 0.62) {
          const u = (ep - 0.30) / 0.32;
          hArmX = THREE.MathUtils.lerp(-2.40, -0.35, u);
          hElbowX = THREE.MathUtils.lerp(-0.95, -0.20, u);
          hWristX = THREE.MathUtils.lerp(-0.35, 0.45, u);
          hPitch = THREE.MathUtils.lerp(-0.10, 0.24, u);
          hYaw = THREE.MathUtils.lerp(-0.22, 0.22, u);
          hKnee = THREE.MathUtils.lerp(0.04, 0.22, u);
        } else {
          const u = (ep - 0.62) / 0.38;
          hArmX = THREE.MathUtils.lerp(-0.35, -0.78, u);
          hElbowX = THREE.MathUtils.lerp(-0.20, -0.38, u);
          hWristX = THREE.MathUtils.lerp(0.45, 0.0, u);
          hPitch = THREE.MathUtils.lerp(0.24, 0.08, u);
          hYaw = THREE.MathUtils.lerp(0.22, 0.0, u);
          hKnee = THREE.MathUtils.lerp(0.22, 0.10, u);
        }
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, hArmX, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 0.12, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, hElbowX, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, hWristX, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.45, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.18, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.42, ew);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, hPitch, ew);
        target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, hYaw, ew);
        target.headX = THREE.MathUtils.lerp(target.headX, 0.18, ew);
        target.lKneeX = THREE.MathUtils.lerp(target.lKneeX, hKnee, ew);
        target.rKneeX = THREE.MathUtils.lerp(target.rKneeX, hKnee, ew);
      } else if (this.emoteKind === 'build_saw') {
        // [반석 건축 2단계] 왼손으로 목재를 받치고 오른손으로 앞뒤 왕복하는 톱질
        const ep = THREE.MathUtils.clamp(1 - (this.emoteTimer / Math.max(0.01, this.emoteDuration)), 0, 1);
        const s = Math.sin(ep * Math.PI * 4.0);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.30, ew);
        target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, 0.18 + s * 0.14, ew);
        target.headX = THREE.MathUtils.lerp(target.headX, 0.24, ew);
        target.lKneeX = THREE.MathUtils.lerp(target.lKneeX, 0.20, ew);
        target.rKneeX = THREE.MathUtils.lerp(target.rKneeX, 0.16, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.92, ew);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, 0.18, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.55, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -0.95 + s * 0.46, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 0.08, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.62 - s * 0.44, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, s * 0.20, ew);
      } else if (this.emoteKind === 'build_nail') {
        // [반석 건축 3단계] 경쾌하게 두 번 연속 두드리는 지붕·서까래 못질
        const ep = THREE.MathUtils.clamp(1 - (this.emoteTimer / Math.max(0.01, this.emoteDuration)), 0, 1);
        const subP = (ep * 2.0) % 1.0;
        const tapWave = subP < 0.45 ? (subP / 0.45) : (1.0 - (subP - 0.45) / 0.55);
        const nArmX = THREE.MathUtils.lerp(-2.05, -0.58, tapWave);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, nArmX, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, -0.20, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.50 - (1 - tapWave) * 0.35, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, tapWave * 0.32, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.78, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.52, ew);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.14 + tapWave * 0.06, ew);
        target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, -0.08 + tapWave * 0.16, ew);
        target.torsoBobY += -tapWave * 0.03 * ew;
        target.headX = THREE.MathUtils.lerp(target.headX, -0.08, ew);
      } else if (this.emoteKind === 'build_plaster') {
        // [반석 건축 4단계] 흙손/솔을 좌우 대각선으로 부드럽게 쓸어 바르는 미장·마감
        const ep = THREE.MathUtils.clamp(1 - (this.emoteTimer / Math.max(0.01, this.emoteDuration)), 0, 1);
        const sw = Math.sin(ep * Math.PI * 2.0);
        const sv = Math.cos(ep * Math.PI * 2.0);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.14, ew);
        target.torsoYaw = THREE.MathUtils.lerp(target.torsoYaw, -sw * 0.22, ew);
        target.headX = THREE.MathUtils.lerp(target.headX, 0.12, ew);
        target.headY = THREE.MathUtils.lerp(target.headY, -sw * 0.12, ew);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.45, ew);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.35, ew);
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, -1.18 + sv * 0.24, ew);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 0.18 + sw * 0.48, ew);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.38 - Math.abs(sw) * 0.20, ew);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, sw * 0.32, ew);
      }
    }

    if (state.skipArms) {
      target.torsoPitch = 0;
      target.torsoYaw = 0;
      target.torsoRoll = 0;
      target.torsoBobY = 0;
    } else if (window.__ep4PlayerEscortSupport && this.emoteTimer <= 0 && wChop < 0.2 && wClimb < 0.2) {
      // [선한 사마리아인] 다친 이웃(+X 우측)의 등 뒤(rArmY)를 오른팔로 감싸 안고 왼팔로 어깨 위 손을 받치는 부축 보행
      const escortBob = Math.sin(this.walkPhase * 2.0) * 0.04 * wWalk;
      if (window.__ep4PlayerEscortPatting) {
        const patWave = Math.sin(tSec * 10.0) * 0.12;
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, 0.06, 0.88);
        target.rArmY = THREE.MathUtils.lerp(target.rArmY, 0.78 + patWave, 0.88);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 1.10, 0.88);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.48 - Math.abs(patWave) * 0.25, 0.88);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, 0.12, 0.88);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.78, 0.88);
        target.lArmY = THREE.MathUtils.lerp(target.lArmY, 0.0, 0.88);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.26, 0.88);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.92, 0.88);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, 0.14, 0.88);
        target.torsoRoll = THREE.MathUtils.lerp(target.torsoRoll, -0.06, 0.82);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.15, 0.82);
      } else {
        target.rArmX = THREE.MathUtils.lerp(target.rArmX, 0.05 + escortBob * 0.6, 0.88);
        target.rArmY = THREE.MathUtils.lerp(target.rArmY, 0.80, 0.88);
        target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, 1.12, 0.88);
        target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.50, 0.88);
        target.rWristX = THREE.MathUtils.lerp(target.rWristX, 0.12, 0.88);
        target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.78 + escortBob * 0.6, 0.88);
        target.lArmY = THREE.MathUtils.lerp(target.lArmY, 0.0, 0.88);
        target.lArmZ = THREE.MathUtils.lerp(target.lArmZ, -0.28, 0.88);
        target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.95, 0.88);
        target.lWristX = THREE.MathUtils.lerp(target.lWristX, 0.14, 0.88);
        target.torsoRoll = THREE.MathUtils.lerp(target.torsoRoll, -0.05, 0.82);
        target.torsoPitch = THREE.MathUtils.lerp(target.torsoPitch, 0.06 + Math.abs(escortBob) * 0.35, 0.82);
      }
    } else if (window.__ep4PlayerTwoHandCarry && this.emoteTimer <= 0 && wChop < 0.2 && wClimb < 0.2) {
      // [섬김의 다락방] 접힌 수건을 얼굴을 가리지 않도록 가슴/배 앞에서 두 손으로 받쳐 들고 이동
      const carryBob = Math.sin(this.walkPhase * 2.0) * 0.035 * wWalk;
      target.lArmX = THREE.MathUtils.lerp(target.lArmX, -0.82 + carryBob, 0.88);
      target.rArmX = THREE.MathUtils.lerp(target.rArmX, -0.82 + carryBob, 0.88);
      target.lArmZ = THREE.MathUtils.lerp(target.lArmZ,  0.20, 0.88);
      target.rArmZ = THREE.MathUtils.lerp(target.rArmZ, -0.20, 0.88);
      target.lElbowX = THREE.MathUtils.lerp(target.lElbowX, -0.68, 0.88);
      target.rElbowX = THREE.MathUtils.lerp(target.rElbowX, -0.68, 0.88);
      target.lWristX = THREE.MathUtils.lerp(target.lWristX,  0.18, 0.88);
      target.rWristX = THREE.MathUtils.lerp(target.rWristX,  0.18, 0.88);
    }

    // [보조 물리] 망토 · 스카프 · 배낭 바람 & 관성 반동
    const speedNorm = THREE.MathUtils.clamp(speedRatio, 0, 1.2);
    const wind = Math.sin(tSec * (2.6 + speedNorm * 6.5)) * (0.03 + speedNorm * 0.08);
    const fallFlutter = isGrounded ? 0 : THREE.MathUtils.clamp(-velY * 0.04, -0.05, 0.32);
    const targetCapeX = THREE.MathUtils.clamp(0.05 + speedNorm * 0.30 + fallFlutter + wind, 0.02, 0.58);
    const targetScarfX = THREE.MathUtils.clamp(0.02 + speedNorm * 0.07 + fallFlutter * 0.25 + wind * 0.35, 0.0, 0.14);
    const targetPackY = (wWalk * -Math.abs(c) * 0.024) + (wJump * THREE.MathUtils.clamp(-velY * 0.004, -0.025, 0.025));

    const rotDamp = isChopping ? 22 : 16;
    const scaleDamp = 18;
    const p = this.pose;
    p.lLegX = THREE.MathUtils.damp(p.lLegX, target.lLegX, rotDamp, dt);
    p.rLegX = THREE.MathUtils.damp(p.rLegX, target.rLegX, rotDamp, dt);
    p.lKneeX = THREE.MathUtils.damp(p.lKneeX, target.lKneeX, rotDamp, dt);
    p.rKneeX = THREE.MathUtils.damp(p.rKneeX, target.rKneeX, rotDamp, dt);
    p.lAnkleX = THREE.MathUtils.damp(p.lAnkleX, target.lAnkleX, rotDamp, dt);
    p.rAnkleX = THREE.MathUtils.damp(p.rAnkleX, target.rAnkleX, rotDamp, dt);
    p.lArmX = THREE.MathUtils.damp(p.lArmX, target.lArmX, rotDamp, dt);
    p.rArmX = THREE.MathUtils.damp(p.rArmX, target.rArmX, rotDamp, dt);
    p.lArmY = THREE.MathUtils.damp(p.lArmY, target.lArmY, rotDamp, dt);
    p.rArmY = THREE.MathUtils.damp(p.rArmY, target.rArmY, rotDamp, dt);
    p.lArmZ = THREE.MathUtils.damp(p.lArmZ, target.lArmZ, rotDamp, dt);
    p.rArmZ = THREE.MathUtils.damp(p.rArmZ, target.rArmZ, rotDamp, dt);
    p.lElbowX = THREE.MathUtils.damp(p.lElbowX, target.lElbowX, rotDamp, dt);
    p.rElbowX = THREE.MathUtils.damp(p.rElbowX, target.rElbowX, rotDamp, dt);
    p.lWristX = THREE.MathUtils.damp(p.lWristX, target.lWristX, rotDamp, dt);
    p.rWristX = THREE.MathUtils.damp(p.rWristX, target.rWristX, rotDamp, dt);
    p.torsoPitch = THREE.MathUtils.damp(p.torsoPitch, target.torsoPitch, 14, dt);
    p.torsoYaw = THREE.MathUtils.damp(p.torsoYaw, target.torsoYaw, 14, dt);
    p.torsoRoll = THREE.MathUtils.damp(p.torsoRoll, target.torsoRoll, 12, dt);
    p.torsoBobY = THREE.MathUtils.damp(p.torsoBobY, target.torsoBobY, 16, dt);
    p.headX = THREE.MathUtils.damp(p.headX, target.headX, 12, dt);
    p.headY = THREE.MathUtils.damp(p.headY, target.headY, 12, dt);
    p.headZ = THREE.MathUtils.damp(p.headZ, target.headZ, 12, dt);
    p.capeX = THREE.MathUtils.damp(p.capeX, targetCapeX, 10, dt);
    p.scarfX = THREE.MathUtils.damp(p.scarfX, targetScarfX, 10, dt);
    p.packY = THREE.MathUtils.damp(p.packY, targetPackY, 14, dt);
    p.scaleY = THREE.MathUtils.damp(p.scaleY, target.scaleY, scaleDamp, dt);
    p.scaleXZ = THREE.MathUtils.damp(p.scaleXZ, target.scaleXZ, scaleDamp, dt);

    // 관절 적용 (스테이지 3 전신 제어 시 skipFullPose로 덮어쓰기 방지, 노 젓기 IK 등 skipArms/skipLegs 존중)
    if (state.skipFullPose) return;

    if (!state.skipLegs) {
      limbs.lLeg.rotation.x = p.lLegX;
      limbs.rLeg.rotation.x = p.rLegX;
      if (limbs.lKnee) limbs.lKnee.rotation.x = p.lKneeX;
      if (limbs.rKnee) limbs.rKnee.rotation.x = p.rKneeX;
      if (limbs.lAnkle) limbs.lAnkle.rotation.x = p.lAnkleX;
      if (limbs.rAnkle) limbs.rAnkle.rotation.x = p.rAnkleX;
    }

    if (!state.skipArms) {
      limbs.lArm.rotation.x = p.lArmX;
      limbs.lArm.rotation.y = p.lArmY;
      limbs.lArm.rotation.z = p.lArmZ;
      if (limbs.lElbow) limbs.lElbow.rotation.x = p.lElbowX;
      if (limbs.lWrist) limbs.lWrist.rotation.x = p.lWristX;

      limbs.rArm.rotation.x = p.rArmX;
      limbs.rArm.rotation.y = p.rArmY;
      limbs.rArm.rotation.z = p.rArmZ;
      if (limbs.rElbow) limbs.rElbow.rotation.x = p.rElbowX;
      if (limbs.rWrist) limbs.rWrist.rotation.x = p.rWristX;
    }

    if (limbs.torsoPivot) {
      limbs.torsoPivot.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll);
      limbs.torsoPivot.position.y = 0.96 + p.torsoBobY;
    }
    if (limbs.capePivot) limbs.capePivot.rotation.x = p.capeX;
    if (limbs.scarfPivot) limbs.scarfPivot.rotation.x = p.scarfX;
    if (limbs.packPivot) limbs.packPivot.position.y = 1.32 + p.packY;

    if (limbs.head) {
      limbs.head.rotation.set(p.headX, p.headY, p.headZ);
    }

    if (state.playerGroup && state.playerGroup.scale && !state.skipBodyScale) {
      const bs = limbs.baseScale || (state.playerGroup.userData && state.playerGroup.userData.baseScale);
      const bx = bs ? bs.x : 1;
      const by = bs ? bs.y : 1;
      const bz = bs ? bs.z : 1;
      state.playerGroup.scale.set(bx * p.scaleXZ, by * p.scaleY, bz * p.scaleXZ);
    }

    let dominant = 'idle';
    let bestW = wIdle;
    if (wWalk > bestW) { bestW = wWalk; dominant = runBlend > 0.4 ? 'run' : 'walk'; }
    if (wJump > bestW) { bestW = wJump; dominant = 'jump'; }
    if (wLand > bestW) { bestW = wLand; dominant = 'land'; }
    if (wChop > 0.35) { dominant = 'chop'; }
    this.debugState = {
      activeState: dominant,
      weights: { idle: +wIdle.toFixed(3), walk: +wWalk.toFixed(3), jump: +wJump.toFixed(3), land: +wLand.toFixed(3), chop: +wChop.toFixed(3) },
      scaleY: +p.scaleY.toFixed(3),
      scaleXZ: +p.scaleXZ.toFixed(3),
      landTimer: +this.landTimer.toFixed(3),
      lKneeX: +p.lKneeX.toFixed(3),
      lAnkleX: +p.lAnkleX.toFixed(3),
      lWristX: +p.lWristX.toFixed(3),
      torsoYaw: +p.torsoYaw.toFixed(3)
    };
  }
}
window.CharacterAnimator = CharacterAnimator;
window.ep4CharacterAnimator = new CharacterAnimator();

// =========================================================================
// [ep4_miracle_assets.js - 파트 3/3] 에피소드 4 전용 소프트 로우 폴리곤 에셋
// 8. 소프트 로우폴리 동물(사슴·양·나귀·물고기) & 다중 가지 수관 나무·야생화
// - 선인장 몸통 비정형 왜곡 및 끝부분(Tip) 위치 밀착 보정 완료
// =========================================================================

// -------------------------------------------------------------------------
// 8. 소프트 로우폴리 동물(사슴·양·나귀·물고기) & 다중 가지 나무·야생화
// -------------------------------------------------------------------------
function createSculptedLimbGeo(topR, botR, length, sides = 5, bendZ = 0) {
  const geo = new THREE.CylinderGeometry(topR, botR, length, sides, 2);
  geo.translate(0, -length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = Math.abs(y) / length;
    if (t > 0.35 && t < 0.65) { z += bendZ; x *= 0.92; }
    pos.setXYZ(i, x, y, z);
  }
  const finalGeo = geo.toNonIndexed();
  finalGeo.computeVertexNormals();
  return finalGeo;
}

function createSculptedTorsoGeo(rx, ry, rz) {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * rx, y = pos.getY(i) * ry, z = pos.getZ(i) * rz;
    if (z > 0) { y += (z / rz) * 0.08 * ry; }
    else { x *= 0.90; y -= (Math.abs(z) / rz) * 0.05 * ry; }
    if (y > ry * 0.65) { y = ry * 0.65 + (y - ry * 0.65) * 0.45; }
    pos.setXYZ(i, x, y, z);
  }
  const finalGeo = geo.toNonIndexed();
  finalGeo.computeVertexNormals();
  return finalGeo;
}

function createFlattenedFoliagePadGeo(radius, height, detail = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const normY = y / radius;
    if (normY > 0.25) {
      y = height * (0.35 + (normY - 0.25) * 0.35);
      x *= 1.12; z *= 1.12;
    } else {
      y = height * normY * 0.55;
    }
    pos.setXYZ(i, x, y, z);
  }
  const finalGeo = geo.toNonIndexed();
  finalGeo.computeVertexNormals();
  return finalGeo;
}

function createLowPolyAnimalMesh(kind = 'sheep', scale = 1.0) {
  const g = new THREE.Group();

  if (kind === 'deer') {
    const coatCol = '#8c532b', bellyCol = '#c68b59', darkCol = '#3b2212';
    const body = createLowPolyMesh(createSculptedTorsoGeo(0.32, 0.30, 0.62), coatCol, 0, 0.78, 0);
    const chest = createLowPolyMesh(createSculptedTorsoGeo(0.26, 0.28, 0.28), bellyCol, 0, 0.80, 0.40);
    const neck = createLowPolyMesh(createSculptedLimbGeo(0.11, 0.17, 0.52, 5, 0.04), coatCol, 0, 1.24, 0.56);
    neck.rotation.x = -0.35;

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.26, 0.60);
    const skull = createLowPolyMesh(createSculptedTorsoGeo(0.15, 0.14, 0.22), coatCol, 0, 0, 0);
    const snout = createLowPolyMesh(new THREE.ConeGeometry(0.11, 0.28, 5), coatCol, 0, -0.03, 0.22);
    snout.rotation.x = Math.PI / 2 + 0.15;
    const nose = createLowPolyMesh(new THREE.DodecahedronGeometry(0.045, 0), darkCol, 0, -0.04, 0.35, false);

    const earGeo = new THREE.ConeGeometry(0.065, 0.24, 4);
    const earL = createLowPolyMesh(earGeo, coatCol, -0.13, 0.16, -0.06, false); earL.rotation.set(-0.3, 0, 0.55);
    const earR = createLowPolyMesh(earGeo, coatCol,  0.13, 0.16, -0.06, false); earR.rotation.set(-0.3, 0, -0.55);
    headGroup.add(skull, snout, nose, earL, earR);

    const tail = createLowPolyMesh(new THREE.ConeGeometry(0.07, 0.22, 4), bellyCol, 0, 0.86, -0.62, false);
    tail.rotation.x = -0.8;

    const legGeoF = createSculptedLimbGeo(0.09, 0.045, 0.72, 5, 0.03);
    const legGeoB = createSculptedLimbGeo(0.11, 0.045, 0.74, 5, -0.04);
    const flLeg = createLowPolyMesh(legGeoF, darkCol, -0.17, 0.72,  0.38);
    const frLeg = createLowPolyMesh(legGeoF, darkCol,  0.17, 0.72,  0.38);
    const blLeg = createLowPolyMesh(legGeoB, darkCol, -0.18, 0.74, -0.38);
    const brLeg = createLowPolyMesh(legGeoB, darkCol,  0.18, 0.74, -0.38);

    g.add(body, chest, neck, headGroup, tail, flLeg, frLeg, blLeg, brLeg);
    g.scale.set(scale, scale, scale);
    g.traverse(ch => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
    g.userData = { flLeg, frLeg, blLeg, brLeg, headGroup, walkPhase: Math.random() * 6.28 };
    return g;
  }

  if (kind === 'donkey') {
    const furCol = '#7c7267', bellyCol = '#b8afa6', darkCol = '#3f3a34';
    const body = createLowPolyMesh(createSculptedTorsoGeo(0.38, 0.36, 0.68), furCol, 0, 0.84, 0);
    const neck = createLowPolyMesh(createSculptedLimbGeo(0.16, 0.22, 0.56, 5, 0.03), furCol, 0, 1.32, 0.55);
    neck.rotation.x = -0.42;

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.32, 0.62);
    const skull = createLowPolyMesh(createSculptedTorsoGeo(0.18, 0.17, 0.24), furCol, 0, 0, 0);
    const muzzle = createLowPolyMesh(createSculptedTorsoGeo(0.13, 0.12, 0.18), bellyCol, 0, -0.05, 0.22);
    const earGeo = new THREE.ConeGeometry(0.075, 0.38, 4);
    const earL = createLowPolyMesh(earGeo, darkCol, -0.14, 0.24, -0.05); earL.rotation.set(-0.2, 0, 0.38);
    const earR = createLowPolyMesh(earGeo, darkCol,  0.14, 0.24, -0.05); earR.rotation.set(-0.2, 0, -0.38);
    headGroup.add(skull, muzzle, earL, earR);

    const mane = createLowPolyMesh(new THREE.ConeGeometry(0.08, 0.48, 4), darkCol, 0, 1.15, 0.36, false); mane.rotation.x = -0.42;
    const tail = createLowPolyMesh(new THREE.ConeGeometry(0.06, 0.38, 4), darkCol, 0, 0.72, -0.68, false); tail.rotation.x = 2.6;

    const packL = createLowPolyMesh(new THREE.DodecahedronGeometry(0.26, 0), '#c26d38', -0.36, 1.02, 0.02); packL.scale.set(0.85, 1.1, 1.25);
    const packR = createLowPolyMesh(new THREE.DodecahedronGeometry(0.26, 0), '#b45309',  0.36, 1.02, 0.02); packR.scale.set(0.85, 1.1, 1.25);
    const blanket = createLowPolyMesh(createFlattenedFoliagePadGeo(0.42, 0.18, 0), '#991b1b', 0, 1.12, 0.02);

    const legGeo = createSculptedLimbGeo(0.11, 0.065, 0.74, 5, 0.02);
    const flLeg = createLowPolyMesh(legGeo, darkCol, -0.20, 0.74,  0.40);
    const frLeg = createLowPolyMesh(legGeo, darkCol,  0.20, 0.74,  0.40);
    const blLeg = createLowPolyMesh(legGeo, darkCol, -0.20, 0.74, -0.40);
    const brLeg = createLowPolyMesh(legGeo, darkCol,  0.20, 0.74, -0.40);

    g.add(body, neck, headGroup, mane, tail, blanket, packL, packR, flLeg, frLeg, blLeg, brLeg);
    g.scale.set(scale, scale, scale);
    g.traverse(ch => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
    g.userData = { flLeg, frLeg, blLeg, brLeg, headGroup, packL, packR, isPackDonkey: true, walkPhase: Math.random() * 6.28 };
    return g;
  }

  const woolMain = '#f8fafc', woolSub = '#e2e8f0', skinCol = '#334155';
  const woolGroup = new THREE.Group();
  const puffs = [
    { x:  0.0, y: 0.68, z:  0.0,  r: 0.44, sx: 1.05, sy: 0.90, sz: 1.25, c: woolMain },
    { x: -0.22, y: 0.66, z: 0.12, r: 0.32, sx: 1.0,  sy: 0.95, sz: 1.1,  c: woolSub },
    { x:  0.22, y: 0.66, z: 0.12, r: 0.32, sx: 1.0,  sy: 0.95, sz: 1.1,  c: woolMain },
    { x:  0.0, y: 0.76, z:  0.28, r: 0.34, sx: 1.05, sy: 0.95, sz: 1.0,  c: woolMain },
    { x:  0.0, y: 0.64, z: -0.34, r: 0.32, sx: 1.0,  sy: 0.90, sz: 1.0,  c: woolSub }
  ];
  puffs.forEach((p, idx) => {
    const m = createLowPolyMesh(new THREE.IcosahedronGeometry(p.r, 0), p.c, p.x, p.y, p.z);
    m.scale.set(p.sx, p.sy, p.sz);
    m.rotation.set(idx * 0.4, idx * 0.7, 0);
    woolGroup.add(m);
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, 0.56);
  const skull = createLowPolyMesh(createSculptedTorsoGeo(0.18, 0.17, 0.24), skinCol, 0, 0, 0);
  const crownWool = createLowPolyMesh(new THREE.IcosahedronGeometry(0.17, 0), woolMain, 0, 0.12, -0.04); crownWool.scale.set(1.1, 0.75, 1.0);
  const earGeo = new THREE.ConeGeometry(0.06, 0.20, 4);
  const earL = createLowPolyMesh(earGeo, skinCol, -0.20, 0.02, -0.02, false); earL.rotation.z = 1.15;
  const earR = createLowPolyMesh(earGeo, skinCol,  0.20, 0.02, -0.02, false); earR.rotation.z = -1.15;
  headGroup.add(skull, crownWool, earL, earR);

  const legGeo = createSculptedLimbGeo(0.085, 0.05, 0.54, 5, 0.02);
  const flLeg = createLowPolyMesh(legGeo, skinCol, -0.18, 0.54,  0.28);
  const frLeg = createLowPolyMesh(legGeo, skinCol,  0.18, 0.54,  0.28);
  const blLeg = createLowPolyMesh(legGeo, skinCol, -0.18, 0.54, -0.28);
  const brLeg = createLowPolyMesh(legGeo, skinCol,  0.18, 0.54, -0.28);

  g.add(woolGroup, headGroup, flLeg, frLeg, blLeg, brLeg);
  g.scale.set(scale, scale, scale);
  g.traverse(ch => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
  g.userData = { flLeg, frLeg, blLeg, brLeg, headGroup, walkPhase: Math.random() * 6.28 };
  return g;
}

window.createLowPolyDonkey = function (x, z, rotY = 0, isStatic = false) {
  const by = typeof getMiracleOpenWorldGroundHeight === 'function' ? getMiracleOpenWorldGroundHeight(x, z) : 0;
  const donkey = createLowPolyAnimalMesh('donkey', 1.0);
  donkey.position.set(x, by, z);
  donkey.rotation.y = rotY;
  worldGroup.add(donkey);
  if (isStatic) {
    colliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.75, maxZ: z + 0.75 });
  }
  return donkey;
};

// =========================================================================
// [소프트 로우 폴리곤 로마 군인 전용 지오메트리 빌더]
// - 구/직선 프리미티브를 완전히 배제하고, 에피소드 4 인물들과 조화되는 입체 다면체 조형 적용
//   (갈레아 투구 + 아치형 붉은 말총 볏 + 볼가리개 + 다단 로리카 세그멘타타 갑옷 +
//    적층 견갑 + 주름 튜닉/가죽 프테리게스 + 곡면 스쿠툼 방패 + 드레이프 망토 + 필룸 창)
// =========================================================================
function _ensureOutwardWinding(verts, cx, cy, cz) {
  for (let i = 0; i < verts.length; i += 9) {
    const ax = verts[i],     ay = verts[i + 1], az = verts[i + 2];
    const bx = verts[i + 3], by = verts[i + 4], bz = verts[i + 5];
    const cx0 = verts[i + 6], cy0 = verts[i + 7], cz0 = verts[i + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx0 - ax, vy = cy0 - ay, vz = cz0 - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (ax + bx + cx0) / 3 - cx;
    const my = (ay + by + cy0) / 3 - cy;
    const mz = (az + bz + cz0) / 3 - cz;
    if (nx * mx + ny * my + nz * mz < 0) {
      verts[i + 3] = cx0; verts[i + 4] = cy0; verts[i + 5] = cz0;
      verts[i + 6] = bx;  verts[i + 7] = by;  verts[i + 8] = bz;
    }
  }
}

let _romanGaleaBowlGeo = null;
function getRomanGaleaBowlGeo() {
  if (_romanGaleaBowlGeo) return _romanGaleaBowlGeo;
  const segs = 10;
  // 5개 단면 링으로 두상에 부드럽게 밀착되고 뒷목 가리개(Neck Guard)가 자연스럽게 펼쳐지는 갈레아 투구 조형
  const rings = [
    { y: 0.305, rx: 0.085, rz: 0.095, cz: -0.015, flareBack: 0.00, browDip: 0.00 },
    { y: 0.258, rx: 0.210, rz: 0.222, cz: -0.018, flareBack: 0.00, browDip: 0.00 },
    { y: 0.172, rx: 0.268, rz: 0.278, cz: -0.020, flareBack: 0.01, browDip: 0.01 },
    { y: 0.092, rx: 0.278, rz: 0.285, cz: -0.022, flareBack: 0.04, browDip: 0.018 },
    { y: 0.036, rx: 0.286, rz: 0.292, cz: -0.026, flareBack: 0.095, browDip: 0.00 }
  ];
  const pts = rings.map((rg, rIdx) => {
    const row = [];
    for (let s = 0; s < segs; s++) {
      const phi = (s / segs) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      let x = sinP * rg.rx;
      let z = cosP * rg.rz + rg.cz;
      let y = rg.y;
      // 이마 쪽(cosP > 0.35) 완만한 아치 컷아웃 + 뒷목 쪽(cosP < -0.25) 로마 투구 특유의 넓게 퍼진 목가리개
      if (rIdx >= 3) {
        if (cosP > 0.35) {
          y += (rIdx === 4 ? 0.072 : 0.024) * ((cosP - 0.35) / 0.65);
          z += rg.browDip * cosP;
        } else if (cosP < -0.20) {
          const backT = (-cosP - 0.20) / 0.80;
          z -= rg.flareBack * backT;
          x *= 1.0 + (rIdx === 4 ? 0.10 * backT : 0.04 * backT);
          y -= (rIdx === 4 ? 0.058 : 0.014) * backT;
        }
      }
      row.push([x, y, z]);
    }
    return row;
  });

  const verts = [];
  const apex = [0, 0.328, -0.015];
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    pushTriangle(verts, apex, pts[0][s], pts[0][sn]);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      pushQuad(verts, pts[r][s], pts[r + 1][s], pts[r + 1][sn], pts[r][sn]);
    }
  }
  _ensureOutwardWinding(verts, 0, 0.12, -0.02);
  _romanGaleaBowlGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanGaleaBowlGeo;
}

let _romanBrowArcGeo = null;
function getRomanBrowArcGeo() {
  if (_romanBrowArcGeo) return _romanBrowArcGeo;
  const steps = 6;
  const verts = [];
  const ringTop = [], ringBot = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = -Math.PI * 0.42 + t * Math.PI * 0.84;
    const archPeak = Math.cos(ang) * 0.018;
    const rOut = 0.298;
    const rIn = 0.268;
    ringTop.push([Math.sin(ang) * rIn,  0.146 + archPeak, Math.cos(ang) * rIn  - 0.016]);
    ringBot.push([Math.sin(ang) * rOut, 0.114 + archPeak * 0.5, Math.cos(ang) * rOut - 0.008]);
  }
  for (let i = 0; i < steps; i++) {
    pushQuad(verts, ringTop[i], ringBot[i], ringBot[i + 1], ringTop[i + 1]);
  }
  _romanBrowArcGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanBrowArcGeo;
}

const _romanCheekGuardGeoCache = {};
function getRomanCheekGuardGeo(isLeft) {
  const key = isLeft ? 'L' : 'R';
  if (_romanCheekGuardGeoCache[key]) return _romanCheekGuardGeoCache[key];
  const side = isLeft ? -1 : 1;
  // 관자놀이에서 턱선으로 부드럽게 휘어지며 감싸는 다면체 볼가리개
  const p0 = [side * 0.256,  0.075, -0.045];
  const p1 = [side * 0.262,  0.088,  0.078];
  const p2 = [side * 0.242, -0.032,  0.125];
  const p3 = [side * 0.186, -0.132,  0.115];
  const p4 = [side * 0.192, -0.115,  0.010];
  const p5 = [side * 0.236, -0.025, -0.052];
  const ridge = [side * 0.258, -0.018, 0.046];
  const verts = [];
  pushTriangle(verts, ridge, p0, p1);
  pushTriangle(verts, ridge, p1, p2);
  pushTriangle(verts, ridge, p2, p3);
  pushTriangle(verts, ridge, p3, p4);
  pushTriangle(verts, ridge, p4, p5);
  pushTriangle(verts, ridge, p5, p0);
  _ensureOutwardWinding(verts, 0, -0.02, 0.02);
  _romanCheekGuardGeoCache[key] = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanCheekGuardGeoCache[key];
}

let _romanCrestPlumeGeo = null;
function getRomanCrestPlumeGeo() {
  if (_romanCrestPlumeGeo) return _romanCrestPlumeGeo;
  // 이마 위에서 정수리를 넘어 뒷목까지 우아하게 휘어지는 부채꼴 소프트 로우폴리 말총 볏(Plume)
  const steps = 8;
  const innerL = [], innerR = [], midL = [], midR = [], outerTop = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = -0.82 + t * 2.18; // 앞쪽 위 -> 정수리 -> 뒷목 아래
    const rBase = 0.272;
    const fanHeight = 0.165 + Math.sin(t * Math.PI) * 0.075;
    const halfWBase = 0.022 + Math.sin(t * Math.PI) * 0.014;
    const halfWMid  = 0.048 + Math.sin(t * Math.PI) * 0.020;
    const cz = -0.022;
    const cy = 0.088;
    const bz = cz - Math.sin(ang) * rBase;
    const by = cy + Math.cos(ang) * rBase;
    const mz = cz - Math.sin(ang) * (rBase + fanHeight * 0.56);
    const my = cy + Math.cos(ang) * (rBase + fanHeight * 0.56);
    const tz = cz - Math.sin(ang) * (rBase + fanHeight);
    const ty = cy + Math.cos(ang) * (rBase + fanHeight);
    innerL.push([-halfWBase, by, bz]);
    innerR.push([ halfWBase, by, bz]);
    midL.push([-halfWMid, my, mz]);
    midR.push([ halfWMid, my, mz]);
    outerTop.push([0, ty, tz]);
  }
  const verts = [];
  for (let i = 0; i < steps; i++) {
    pushQuad(verts, innerL[i], midL[i], midL[i + 1], innerL[i + 1]);
    pushQuad(verts, midL[i], outerTop[i], outerTop[i + 1], midL[i + 1]);
    pushQuad(verts, innerR[i + 1], midR[i + 1], midR[i], innerR[i]);
    pushQuad(verts, midR[i + 1], outerTop[i + 1], outerTop[i], midR[i]);
    pushQuad(verts, innerL[i + 1], innerR[i + 1], innerR[i], innerL[i]);
  }
  // 앞·뒤 캡 닫기
  pushTriangle(verts, innerL[0], innerR[0], midR[0]);
  pushTriangle(verts, innerL[0], midR[0], midL[0]);
  pushTriangle(verts, midL[0], midR[0], outerTop[0]);
  pushTriangle(verts, innerR[steps], innerL[steps], midL[steps]);
  pushTriangle(verts, innerR[steps], midL[steps], midR[steps]);
  pushTriangle(verts, midR[steps], midL[steps], outerTop[steps]);

  _ensureOutwardWinding(verts, 0, 0.36, -0.04);
  _romanCrestPlumeGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanCrestPlumeGeo;
}

// 공용 소프트 로우폴리 로마 갈레아 투구 그룹 (createRomanSoldierMesh 및 오픈월드 백부장 공용!)
function createSoftRomanHelmetGroup(helmHex = '#7c8b9c', trimHex = '#d4a234', plumeHex = '#dc2626', isTransverse = false) {
  const hGrp = new THREE.Group();
  hGrp.name = 'romanGaleaHelmet';

  const bowl = createDoubleSideLowPolyMesh(getRomanGaleaBowlGeo(), helmHex, 0, 0.02, 0, true);
  const brow = createDoubleSideLowPolyMesh(getRomanBrowArcGeo(), trimHex, 0, 0.02, 0, false);
  const cheekL = createDoubleSideLowPolyMesh(getRomanCheekGuardGeo(true), helmHex, 0, 0.01, 0, false);
  const cheekR = createDoubleSideLowPolyMesh(getRomanCheekGuardGeo(false), helmHex, 0, 0.01, 0, false);

  // 정수리 볏 받침대(Crest Holder) & 아치형 말총 볏(Plume)
  const holder = createLowPolyMesh(new THREE.CylinderGeometry(0.036, 0.054, 0.068, 6), trimHex, 0, 0.355, -0.02, false);
  const plume = createLowPolyMesh(getRomanCrestPlumeGeo(), plumeHex, 0, 0.02, 0, true);
  if (isTransverse) {
    plume.rotation.y = Math.PI * 0.5;
    plume.scale.set(0.92, 0.96, 0.88);
  }
  hGrp.add(bowl, brow, cheekL, cheekR, holder, plume);
  return hGrp;
}

let _romanLoricaTorsoGeo = null;
function getRomanLoricaTorsoGeo() {
  if (_romanLoricaTorsoGeo) return _romanLoricaTorsoGeo;
  // 가슴에서 허리로 자연스럽게 조여지는 타원형 다단 로리카 세그멘타타 흉갑
  const segs = 10;
  const rings = [
    { y: 1.54, rx: 0.215, rz: 0.148 },
    { y: 1.44, rx: 0.295, rz: 0.205 },
    { y: 1.32, rx: 0.282, rz: 0.208 },
    { y: 1.22, rx: 0.270, rz: 0.194 },
    { y: 1.12, rx: 0.258, rz: 0.184 },
    { y: 1.00, rx: 0.244, rz: 0.174 }
  ];
  const rows = rings.map((rg, rIdx) => {
    const row = [];
    for (let s = 0; s < segs; s++) {
      const phi = (s / segs) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      // 가슴 전면(cosP > 0)에 입체 흉판 볼륨 + 단차 리지 부여
      const chestPuff = (rIdx === 1 || rIdx === 2) && cosP > 0 ? cosP * 0.022 : 0;
      const ridgeStep = (rIdx % 2 === 1) ? 0.008 : 0.0;
      row.push([sinP * (rg.rx + ridgeStep), rg.y, cosP * (rg.rz + chestPuff + ridgeStep)]);
    }
    return row;
  });
  const verts = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      pushQuad(verts, rows[r][s], rows[r + 1][s], rows[r + 1][sn], rows[r][sn]);
    }
  }
  const topC = [0, 1.54, 0], botC = [0, 1.00, 0];
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    pushTriangle(verts, topC, rows[0][s], rows[0][sn]);
    pushTriangle(verts, botC, rows[rings.length - 1][sn], rows[rings.length - 1][s]);
  }
  _ensureOutwardWinding(verts, 0, 1.27, 0);
  _romanLoricaTorsoGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanLoricaTorsoGeo;
}

const _romanPauldronGeoCache = {};
function getRomanPauldronGeo(isLeft) {
  const key = isLeft ? 'L' : 'R';
  if (_romanPauldronGeoCache[key]) return _romanPauldronGeoCache[key];
  const side = isLeft ? -1 : 1;
  // 어깨선을 따라 부드럽게 내려오는 3단 곡면 로리카 견갑(Pauldron)
  const arcSteps = 5;
  const rows = [
    { out: 0.145, y: 1.545, zScale: 0.145 },
    { out: 0.275, y: 1.520, zScale: 0.195 },
    { out: 0.365, y: 1.435, zScale: 0.205 },
    { out: 0.395, y: 1.330, zScale: 0.175 }
  ];
  const grid = rows.map(rg => {
    const r = [];
    for (let i = 0; i <= arcSteps; i++) {
      const u = (i / arcSteps) * 2 - 1; // -1(뒤) .. +1(앞)
      const ang = u * Math.PI * 0.48;
      const x = side * (rg.out * (0.86 + 0.14 * Math.cos(ang)));
      const y = rg.y - (1 - Math.cos(ang)) * 0.028;
      const z = Math.sin(ang) * rg.zScale;
      r.push([x, y, z]);
    }
    return r;
  });
  const verts = [];
  for (let r = 0; r < grid.length - 1; r++) {
    for (let i = 0; i < arcSteps; i++) {
      pushQuad(verts, grid[r][i], grid[r + 1][i], grid[r + 1][i + 1], grid[r][i + 1]);
    }
  }
  _ensureOutwardWinding(verts, side * 0.15, 1.38, 0);
  _romanPauldronGeoCache[key] = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanPauldronGeoCache[key];
}

let _romanTunicSkirtGeo = null;
function getRomanTunicSkirtGeo() {
  if (_romanTunicSkirtGeo) return _romanTunicSkirtGeo;
  // 자연스러운 천 주름(Fluted folds)이 들어간 소프트 로우폴리 로마 튜닉 스커트
  const segs = 12;
  const rings = [
    { y: 1.00, rx: 0.245, rz: 0.178, wave: 0.004 },
    { y: 0.84, rx: 0.285, rz: 0.215, wave: 0.014 },
    { y: 0.68, rx: 0.325, rz: 0.248, wave: 0.022 }
  ];
  const rows = rings.map(rg => {
    const row = [];
    for (let s = 0; s < segs; s++) {
      const phi = (s / segs) * Math.PI * 2;
      const fold = ((s % 2 === 0) ? 1 : -1) * rg.wave;
      row.push([Math.sin(phi) * (rg.rx + fold), rg.y, Math.cos(phi) * (rg.rz + fold * 0.8)]);
    }
    return row;
  });
  const verts = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      pushQuad(verts, rows[r][s], rows[r + 1][s], rows[r + 1][sn], rows[r][sn]);
    }
  }
  _ensureOutwardWinding(verts, 0, 0.84, 0);
  _romanTunicSkirtGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanTunicSkirtGeo;
}

let _romanFlowingCapeGeo = null;
function getRomanFlowingCapeGeo() {
  if (_romanFlowingCapeGeo) return _romanFlowingCapeGeo;
  // 양어깨에서 등 뒤로 부드럽게 주름지며 흘러내리는 S곡선 소프트 로우폴리 망토(Sagum)
  const cols = 6;
  const rowSpecs = [
    { y: 1.49, halfW: 0.27, zBase: -0.175, foldAmp: 0.010, curveZ: 0.025 },
    { y: 1.24, halfW: 0.31, zBase: -0.235, foldAmp: 0.022, curveZ: 0.032 },
    { y: 0.96, halfW: 0.36, zBase: -0.275, foldAmp: 0.032, curveZ: 0.040 },
    { y: 0.68, halfW: 0.41, zBase: -0.325, foldAmp: 0.040, curveZ: 0.045 },
    { y: 0.46, halfW: 0.45, zBase: -0.385, foldAmp: 0.045, curveZ: 0.050 }
  ];
  const grid = rowSpecs.map((rs, rIdx) => {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1; // -1 .. +1
      const x = u * rs.halfW;
      const foldZ = Math.cos(c * Math.PI) * rs.foldAmp * (1 - Math.abs(u) * 0.25);
      const wrapZ = (u * u) * rs.curveZ;
      const hemWaveY = (rIdx === rowSpecs.length - 1) ? Math.sin(c * 1.65) * 0.032 : 0;
      row.push([x, rs.y + hemWaveY, rs.zBase + foldZ + wrapZ]);
    }
    return row;
  });
  const verts = [];
  for (let r = 0; r < grid.length - 1; r++) {
    for (let c = 0; c < cols; c++) {
      pushQuad(verts, grid[r][c], grid[r + 1][c], grid[r + 1][c + 1], grid[r][c + 1]);
    }
  }
  _romanFlowingCapeGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanFlowingCapeGeo;
}

let _romanScutumShieldGeo = null;
function getRomanScutumShieldGeo() {
  if (_romanScutumShieldGeo) return _romanScutumShieldGeo;
  // 반원통형으로 자연스럽게 휘어진 로마 제국 곡면 방패(Scutum) - 평면 박스 완전 제거!
  const cols = 6;
  const rows = 4;
  const rad = 0.42;
  const halfH = 0.46;
  const maxAng = 0.72; // 약 82도 아치 곡면
  const thickness = 0.048;

  const frontGrid = [], backGrid = [];
  for (let r = 0; r <= rows; r++) {
    const v = (r / rows) * 2 - 1; // -1(하) .. +1(상)
    const y = v * halfH;
    // 상·하단 모서리를 살짝 둥글게 깎은 소프트 로우폴리 윤곽
    const edgeSoft = 1.0 - (v * v) * 0.07;
    const fRow = [], bRow = [];
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const ang = u * maxAng * edgeSoft;
      // 방패가 왼팔 바깥쪽(-X 방향)을 볼록하게 감싸도록 X-Z 곡면 생성
      const fx = -Math.cos(ang) * rad + rad * 0.74;
      const fz =  Math.sin(ang) * rad;
      const bx = -Math.cos(ang) * (rad - thickness) + rad * 0.74;
      const bz =  Math.sin(ang) * (rad - thickness);
      fRow.push([fx, y, fz]);
      bRow.push([bx, y, bz]);
    }
    frontGrid.push(fRow);
    backGrid.push(bRow);
  }

  const frontVerts = [];
  const backVerts = [];
  const rimVerts = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      pushQuad(frontVerts, frontGrid[r][c], frontGrid[r][c + 1], frontGrid[r + 1][c + 1], frontGrid[r + 1][c]);
      pushQuad(backVerts, backGrid[r][c], backGrid[r + 1][c], backGrid[r + 1][c + 1], backGrid[r][c + 1]);
    }
  }
  // 상·하·좌·우 테두리 마감
  for (let c = 0; c < cols; c++) {
    pushQuad(rimVerts, frontGrid[rows][c], frontGrid[rows][c + 1], backGrid[rows][c + 1], backGrid[rows][c]);
    pushQuad(rimVerts, frontGrid[0][c + 1], frontGrid[0][c], backGrid[0][c], backGrid[0][c + 1]);
  }
  for (let r = 0; r < rows; r++) {
    pushQuad(rimVerts, frontGrid[r][0], frontGrid[r + 1][0], backGrid[r + 1][0], backGrid[r][0]);
    pushQuad(rimVerts, frontGrid[r + 1][cols], frontGrid[r][cols], backGrid[r][cols], backGrid[r + 1][cols]);
  }
  _ensureOutwardWinding(frontVerts, 0.31, 0, 0);
  // 안쪽 면은 원통 중심(+0.31)을 향하도록 외향 반대 방향 정렬
  for (let i = 0; i < backVerts.length; i += 9) {
    const ax = backVerts[i], ay = backVerts[i + 1], az = backVerts[i + 2];
    const bx = backVerts[i + 3], by = backVerts[i + 4], bz = backVerts[i + 5];
    const cx0 = backVerts[i + 6], cy0 = backVerts[i + 7], cz0 = backVerts[i + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx0 - ax, vy = cy0 - ay, vz = cz0 - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = 0.31 - (ax + bx + cx0) / 3, my = -(ay + by + cy0) / 3, mz = -(az + bz + cz0) / 3;
    if (nx * mx + ny * my + nz * mz < 0) {
      backVerts[i + 3] = cx0; backVerts[i + 4] = cy0; backVerts[i + 5] = cz0;
      backVerts[i + 6] = bx;  backVerts[i + 7] = by;  backVerts[i + 8] = bz;
    }
  }
  const verts = frontVerts.concat(backVerts, rimVerts);
  _romanScutumShieldGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanScutumShieldGeo;
}

let _romanScutumRimGeo = null;
function getRomanScutumRimGeo() {
  if (_romanScutumRimGeo) return _romanScutumRimGeo;
  // 곡면 스쿠툼 방패 상·하단 곡선을 정확히 따라가는 아치형 황동 테두리(직선 막대 제거!)
  const cols = 6;
  const rad = 0.428;
  const maxAng = 0.72 * 0.93;
  const th = 0.058;
  const rimH = 0.034;
  const verts = [];
  const addCurvedBand = (yCenter) => {
    const fTop = [], fBot = [], bTop = [], bBot = [];
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const ang = u * maxAng;
      const fx = -Math.cos(ang) * rad + 0.42 * 0.74;
      const fz =  Math.sin(ang) * rad;
      const bx = -Math.cos(ang) * (rad - th) + 0.42 * 0.74;
      const bz =  Math.sin(ang) * (rad - th);
      fTop.push([fx, yCenter + rimH * 0.5, fz]);
      fBot.push([fx, yCenter - rimH * 0.5, fz]);
      bTop.push([bx, yCenter + rimH * 0.5, bz]);
      bBot.push([bx, yCenter - rimH * 0.5, bz]);
    }
    for (let c = 0; c < cols; c++) {
      pushQuad(verts, fBot[c], fBot[c + 1], fTop[c + 1], fTop[c]);
      pushQuad(verts, fTop[c], fTop[c + 1], bTop[c + 1], bTop[c]);
      pushQuad(verts, fBot[c + 1], fBot[c], bBot[c], bBot[c + 1]);
    }
  };
  addCurvedBand( 0.462);
  addCurvedBand(-0.462);
  _romanScutumRimGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanScutumRimGeo;
}

let _romanLegLimbGeo = null;
function getRomanLegLimbGeo() {
  if (_romanLegLimbGeo) return _romanLegLimbGeo;
  // 허벅지-무릎-종아리 곡선이 살아있는 소프트 로우폴리 다리
  const segs = 7;
  const rings = [
    { y:  0.00, r: 0.105 },
    { y: -0.22, r: 0.088 },
    { y: -0.40, r: 0.094 },
    { y: -0.62, r: 0.070 }
  ];
  const rows = rings.map(rg => {
    const row = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      row.push([Math.sin(a) * rg.r, rg.y, Math.cos(a) * rg.r * 1.04]);
    }
    return row;
  });
  const verts = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      pushQuad(verts, rows[r][s], rows[r + 1][s], rows[r + 1][sn], rows[r][sn]);
    }
  }
  _ensureOutwardWinding(verts, 0, -0.32, 0);
  _romanLegLimbGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanLegLimbGeo;
}

let _romanShinGreaveGeo = null;
function getRomanShinGreaveGeo() {
  if (_romanShinGreaveGeo) return _romanShinGreaveGeo;
  // 정강이 앞면과 무릎뼈를 부드럽게 감싸는 곡면 정강이 갑옷(Ocrea)
  const cols = 4;
  const rows = [
    { y: -0.26, r: 0.106, peakZ: 0.020 },
    { y: -0.38, r: 0.104, peakZ: 0.012 },
    { y: -0.58, r: 0.084, peakZ: 0.008 }
  ];
  const grid = rows.map(rg => {
    const r = [];
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const ang = u * Math.PI * 0.56;
      r.push([Math.sin(ang) * rg.r, rg.y, Math.cos(ang) * rg.r + Math.cos(ang) * rg.peakZ]);
    }
    return r;
  });
  const verts = [];
  for (let r = 0; r < grid.length - 1; r++) {
    for (let c = 0; c < cols; c++) {
      pushQuad(verts, grid[r][c], grid[r + 1][c], grid[r + 1][c + 1], grid[r][c + 1]);
    }
  }
  _romanShinGreaveGeo = markCachedGeo(buildBufferGeoFromTriangles(verts));
  return _romanShinGreaveGeo;
}

let _romanCaligaSandalGeo = null;
function getRomanCaligaSandalGeo() {
  if (_romanCaligaSandalGeo) return _romanCaligaSandalGeo;
  // 앞코가 둥글게 다듬어진 소프트 로우폴리 로마 군화(Caligae)
  const geo = new THREE.CylinderGeometry(0.085, 0.098, 0.28, 7, 2);
  geo.rotateX(Math.PI * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    y *= 0.62;
    if (y < 0) y *= 0.72; // 바닥창 평탄화
    if (z > 0.04) {
      x *= 0.88;
      if (y > 0) y *= 0.76; // 둥근 발등 테이퍼
    }
    pos.setXYZ(i, x, y, z);
  }
  const finalGeo = markCachedGeo(geo.toNonIndexed());
  finalGeo.computeVertexNormals();
  _romanCaligaSandalGeo = finalGeo;
  return finalGeo;
}

let _romanPterugesStripGeo = null;
function getRomanPterugesStripGeo() {
  if (_romanPterugesStripGeo) return _romanPterugesStripGeo;
  const stripGeo = new THREE.CylinderGeometry(0.032, 0.024, 0.25, 5);
  stripGeo.scale(1.1, 1.0, 0.42);
  const nonIdx = stripGeo.toNonIndexed();
  if (nonIdx !== stripGeo && typeof stripGeo.dispose === 'function') stripGeo.dispose();
  if (typeof nonIdx.computeVertexNormals === 'function') nonIdx.computeVertexNormals();
  _romanPterugesStripGeo = markCachedGeo(nonIdx);
  return _romanPterugesStripGeo;
}

const ROMAN_SOLDIER_VARIANTS = [
  {
    skin: '#efcaa6', hair: '#2e1d12', brow: '#2e1d12',
    tunic: '#b91c1c', tunicDark: '#991b1b', cape: '#8c1d18',
    armor: '#9aa8b8', armorHi: '#cbd5e1', helm: '#7c8b9c',
    trim: '#d4a234', plume: '#dc2626', leather: '#5c3118', leatherHi: '#7c4320',
    shield: '#9f1c1c', wood: '#6e4526', iron: '#e2e8f0', transverse: false
  },
  {
    skin: '#e8bf9a', hair: '#3b2416', brow: '#3b2416',
    tunic: '#a31c24', tunicDark: '#7f1d1d', cape: '#7c1a1d',
    armor: '#8e9aa8', armorHi: '#bcc7d4', helm: '#728091',
    trim: '#c99327', plume: '#e11d48', leather: '#4d2914', leatherHi: '#6b3b1e',
    shield: '#8f1920', wood: '#633c20', iron: '#dbe4ee', transverse: false
  },
  {
    skin: '#f1cda8', hair: '#241811', brow: '#241811',
    tunic: '#c82323', tunicDark: '#991b1b', cape: '#991b1b',
    armor: '#a7b5c6', armorHi: '#dce5f0', helm: '#8595a8',
    trim: '#eab308', plume: '#ef4444', leather: '#592e14', leatherHi: '#783f1c',
    shield: '#aa1e1e', wood: '#704628', iron: '#f1f5f9', transverse: true
  }
];

// [에피소드 4 스테이지 3 호송 · 스테이지 4 순찰 공용] 소프트 로우폴리 로마 군인
window.createRomanSoldierMesh = function (variantIdx = 0) {
  const pal = ROMAN_SOLDIER_VARIANTS[Math.abs(variantIdx || 0) % ROMAN_SOLDIER_VARIANTS.length];
  const g = new THREE.Group();

  // 1) 다리 (소프트 로우폴리 종아리 + 곡면 정강이 갑옷 Ocrea + 둥근 앞코 로마 군화 Caligae)
  const buildSoldierLeg = (isLeft) => {
    const lg = new THREE.Group();
    lg.position.set(isLeft ? -0.145 : 0.145, 0.74, 0);
    const calf = createLowPolyMesh(getRomanLegLimbGeo(), pal.skin, 0, 0, 0, true);
    const greave = createDoubleSideLowPolyMesh(getRomanShinGreaveGeo(), pal.armor, 0, 0, 0.008, false);
    const greaveTrim = createLowPolyMesh(new THREE.CylinderGeometry(0.106, 0.104, 0.032, 7), pal.trim, 0, -0.26, 0.012, false);
    const sandal = createLowPolyMesh(getRomanCaligaSandalGeo(), pal.leather, 0, -0.695, 0.045, true);
    const strap = createLowPolyMesh(new THREE.CylinderGeometry(0.082, 0.086, 0.09, 7), pal.leatherHi, 0, -0.61, 0.012, false);
    lg.add(calf, greave, greaveTrim, sandal, strap);
    return lg;
  };
  const lLeg = buildSoldierLeg(true);
  const rLeg = buildSoldierLeg(false);

  // 2) 몸통 (주름 튜닉 스커트 + 다단 곡면 로리카 세그멘타타 흉갑 + 가죽 프테리게스 + 적층 견갑 + 드레이프 망토)
  const tunicSkirt = createDoubleSideLowPolyMesh(getRomanTunicSkirtGeo(), pal.tunic, 0, 0, 0, true);
  const loricaTorso = createLowPolyMesh(getRomanLoricaTorsoGeo(), pal.armor, 0, 0, 0, true);

  // 가슴 적층 강판(Segmented Bands) 강조 라인 & 전면 황동 체결 버클
  const chestPlateHi = createLowPolyMesh(new THREE.CylinderGeometry(0.292, 0.282, 0.11, 10), pal.armorHi, 0, 1.38, 0.006, false);
  chestPlateHi.scale.set(1.0, 1.0, 0.72);
  const midPlateBand = createLowPolyMesh(new THREE.CylinderGeometry(0.275, 0.266, 0.075, 10), pal.armorHi, 0, 1.22, 0.005, false);
  midPlateBand.scale.set(1.0, 1.0, 0.72);
  const collarTrim = createLowPolyMesh(new THREE.CylinderGeometry(0.165, 0.225, 0.075, 8), pal.tunicDark, 0, 1.545, 0, false);
  collarTrim.scale.set(1.04, 1.0, 0.76);
  const neck = createLowPolyMesh(new THREE.CylinderGeometry(0.090, 0.110, 0.20, 8), pal.skin, 0, 1.635, 0, false);

  // 적층 곡면 견갑(Pauldrons) + 어깨 망토 황동 브로치(Fibula)
  const pauldronL = createDoubleSideLowPolyMesh(getRomanPauldronGeo(true), pal.armorHi, 0, 0, 0, true);
  const pauldronR = createDoubleSideLowPolyMesh(getRomanPauldronGeo(false), pal.armorHi, 0, 0, 0, true);
  const claspL = createLowPolyMesh(new THREE.OctahedronGeometry(0.044, 0), pal.trim, -0.21, 1.49, 0.135, false);
  claspL.scale.set(1.0, 1.0, 0.52);
  const claspR = createLowPolyMesh(new THREE.OctahedronGeometry(0.044, 0), pal.trim,  0.21, 1.49, 0.135, false);
  claspR.scale.set(1.0, 1.0, 0.52);

  // 허리 가죽 띠(Cingulum) + 황동 버클 + 8갈래 소프트 로우폴리 프테리게스(Pteruges) 가죽 갑편
  const belt = createLowPolyMesh(new THREE.CylinderGeometry(0.258, 0.264, 0.095, 10), pal.leather, 0, 0.99, 0, false);
  belt.scale.set(1.02, 1.0, 0.74);
  const buckle = createLowPolyMesh(new THREE.OctahedronGeometry(0.064, 0), pal.trim, 0, 0.99, 0.198, false);
  buckle.scale.set(1.15, 0.88, 0.45);

  const pterugesGrp = new THREE.Group();
  const stripNonIdx = getRomanPterugesStripGeo();
  for (let i = 0; i < 8; i++) {
    const phi = -Math.PI * 0.82 + (i / 7) * Math.PI * 1.64;
    const sx = Math.sin(phi) * 0.265;
    const sz = Math.cos(phi) * 0.198;
    const strip = createLowPolyMesh(stripNonIdx, (i % 2 === 0) ? pal.leather : pal.leatherHi, sx, 0.84, sz, false);
    strip.rotation.y = phi;
    strip.rotation.x = -0.14;
    const stud = createLowPolyMesh(new THREE.OctahedronGeometry(0.018, 0), pal.trim, sx * 1.04, 0.77, sz * 1.06, false);
    pterugesGrp.add(strip, stud);
  }

  // 드레이프 로마 망토(Sagum)
  const cape = createDoubleSideLowPolyMesh(getRomanFlowingCapeGeo(), pal.cape, 0, 0, 0, true);

  // 3) 소프트 로우폴리 두상 & 이목구비 + 갈레아 투구 + 아치형 붉은 말총 볏
  const head = new THREE.Group();
  head.position.set(0, 1.90, 0);
  const faceMesh = createLowPolyMesh(getSoftLowPolyHeadGeo(true, false), pal.skin, 0, 0, 0, true);
  faceMesh.name = 'headBase';
  const facialFeatures = createSoftFacialFeaturesGroup(pal.skin, pal.hair, false, true, pal.brow);
  const earL = createLowPolyMesh(getSculptedEarGeo(true),  pal.skin, -0.228, -0.008, -0.012, false);
  const earR = createLowPolyMesh(getSculptedEarGeo(false), pal.skin,  0.228, -0.008, -0.012, false);
  const helmetGrp = createSoftRomanHelmetGroup(pal.helm, pal.trim, pal.plume, pal.transverse);
  head.add(faceMesh, facialFeatures, earL, earR, helmetGrp);

  // 공용 소프트 로우폴리 팔/손 빌더 (튜닉 소매 + 근육형 팔뚝 + 부드러운 손바닥/손가락)
  const buildSoldierArmCore = (isLeft) => {
    const side = isLeft ? -1 : 1;
    const armGrp = new THREE.Group();
    armGrp.position.set(side * 0.34, 1.44, 0);
    const sleeve = createLowPolyMesh(new THREE.CylinderGeometry(0.102, 0.094, 0.24, 7), pal.tunic, 0, -0.11, 0, true);
    const leatherCuff = createLowPolyMesh(new THREE.CylinderGeometry(0.098, 0.092, 0.045, 7), pal.leather, 0, -0.22, 0, false);
    const forearm = createLowPolyMesh(new THREE.CylinderGeometry(0.078, 0.062, 0.30, 7), pal.skin, 0, -0.37, 0.02, true);
    forearm.rotation.x = -0.10;
    const vambrace = createLowPolyMesh(new THREE.CylinderGeometry(0.076, 0.068, 0.15, 7), pal.leatherHi, 0, -0.42, 0.025, false);
    vambrace.rotation.x = -0.10;
    const handPalm = createLowPolyMesh(new THREE.DodecahedronGeometry(0.062, 0), pal.skin, 0, -0.54, 0.04, false);
    handPalm.scale.set(0.88, 1.08, 0.72);
    armGrp.add(sleeve, leatherCuff, forearm, vambrace, handPalm);
    return armGrp;
  };

  // 4) 왼팔 + 곡면 로마 방패(Scutum) + 곡면 황동 테두리 & 입체 Umbo 보스
  const lArm = buildSoldierArmCore(true);
  const shieldGrp = new THREE.Group();
  shieldGrp.position.set(-0.08, -0.34, 0.14);
  const shieldBody = createDoubleSideLowPolyMesh(getRomanScutumShieldGeo(), pal.shield, 0, 0, 0, true);
  const shieldRims = createDoubleSideLowPolyMesh(getRomanScutumRimGeo(), pal.trim, 0, 0, 0, false);
  // 방패 중앙 볼록 황동 Umbo 보스 & 대각 황금 번개 문양
  const umboBase = createLowPolyMesh(new THREE.CylinderGeometry(0.115, 0.135, 0.045, 8), pal.trim, -0.135, 0, 0, false);
  umboBase.rotation.z = Math.PI * 0.5;
  const umboDome = createLowPolyMesh(new THREE.OctahedronGeometry(0.092, 1), pal.trim, -0.165, 0, 0, false);
  umboDome.scale.set(0.55, 1.0, 1.0);
  const wingUpL = createLowPolyMesh(new THREE.ConeGeometry(0.045, 0.34, 4), pal.trim, -0.11,  0.22,  0.11, false);
  wingUpL.rotation.set(0.45, 0, 0.25);
  const wingUpR = createLowPolyMesh(new THREE.ConeGeometry(0.045, 0.34, 4), pal.trim, -0.11,  0.22, -0.11, false);
  wingUpR.rotation.set(-0.45, 0, 0.25);
  const wingDnL = createLowPolyMesh(new THREE.ConeGeometry(0.045, 0.34, 4), pal.trim, -0.11, -0.22,  0.11, false);
  wingDnL.rotation.set(Math.PI - 0.45, 0, 0.25);
  const wingDnR = createLowPolyMesh(new THREE.ConeGeometry(0.045, 0.34, 4), pal.trim, -0.11, -0.22, -0.11, false);
  wingDnR.rotation.set(Math.PI + 0.45, 0, 0.25);
  shieldGrp.add(shieldBody, shieldRims, umboBase, umboDome, wingUpL, wingUpR, wingDnL, wingDnR);
  lArm.add(shieldGrp);

  // 5) 오른팔 + 소프트 로우폴리 로마 필룸(Pilum) 창
  const rArm = buildSoldierArmCore(false);
  const spearGrp = new THREE.Group();
  spearGrp.position.set(0.03, -0.52, 0.08);
  const shaft = createLowPolyMesh(new THREE.CylinderGeometry(0.028, 0.035, 1.95, 6), pal.wood, 0, 0.46, 0, true);
  const gripWrap = createLowPolyMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 6), pal.leather, 0, 0.02, 0, false);
  const pommel = createLowPolyMesh(new THREE.ConeGeometry(0.036, 0.14, 5), pal.trim, 0, -0.56, 0, false);
  pommel.rotation.x = Math.PI;
  const ironSocket = createLowPolyMesh(new THREE.CylinderGeometry(0.034, 0.046, 0.16, 6), pal.trim, 0, 1.48, 0, false);
  const ironShank = createLowPolyMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.42, 5), pal.iron, 0, 1.75, 0, false);
  const spearHead = createLowPolyMesh(new THREE.OctahedronGeometry(0.068, 0), pal.iron, 0, 2.04, 0, true);
  spearHead.scale.set(0.75, 2.25, 0.48);
  spearGrp.add(shaft, gripWrap, pommel, ironSocket, ironShank, spearHead);
  rArm.add(spearGrp);
  rArm.rotation.x = -0.35;

  g.add(
    lLeg, rLeg, tunicSkirt, loricaTorso, chestPlateHi, midPlateBand, collarTrim, neck,
    pauldronL, pauldronR, claspL, claspR, belt, buckle, pterugesGrp, cape, head, lArm, rArm
  );
  g.userData = { lLeg, rLeg, lArm, rArm, head, isRomanSoldier: true, variantIdx, style: 'soft_lowpoly_v19' };
  return g;
};

// [레퍼런스 반영] 소프트 로우 폴리곤 다면체 갈릴리 물고기 6종 팩토리 (등·배 투톤, 눈, 등/가슴/배지느러미, V자 갈래 꼬리)
const MIRACLE_FISH_PALETTES = [
  { body: '#f59e0b', belly: '#fde68a', fin: '#fb923c', stripe: '#ea580c' }, // 황금 잉어 (Gold Carp)
  { body: '#6b9e8a', belly: '#d8e6de', fin: '#a3b899', stripe: '#4d7c6b' }, // 갈릴리 베드로 고기 (Tilapia)
  { body: '#7fa67c', belly: '#e2e8e0', fin: '#e69b8a', stripe: '#f2a69c' }, // 무지개 송어 (Trout)
  { body: '#6c9638', belly: '#e9e2b8', fin: '#eab308', stripe: '#3f6212' }, // 줄무늬 농어 (Perch)
  { body: '#c49a6c', belly: '#ede0c8', fin: '#9a7248', stripe: '#855e36' }, // 모래 잉어 (Barbel)
  { body: '#2563eb', belly: '#93c5fd', fin: '#facc15', stripe: '#1e3a8a' }  // 코발트 블루피쉬 (Blue Fish)
];
window.MIRACLE_FISH_PALETTES = MIRACLE_FISH_PALETTES;

function createLowPolyFishMesh(colorHex = '#f97316', scale = 1.0, variant = null) {
  const fGrp = new THREE.Group();
  const s = scale;

  let pal;
  if (typeof variant === 'number' && variant >= 0) {
    pal = MIRACLE_FISH_PALETTES[variant % MIRACLE_FISH_PALETTES.length];
  } else if (colorHex === '#38bdf8' || colorHex === '#0284c7') {
    pal = MIRACLE_FISH_PALETTES[1]; // 갈릴리 청록 베드로 고기
  } else if (colorHex === '#f97316' || colorHex === '#f59e0b') {
    pal = MIRACLE_FISH_PALETTES[0]; // 황금 오렌지 잉어
  } else if (colorHex === '#93c5fd') {
    pal = MIRACLE_FISH_PALETTES[2]; // 은빛 송어
  } else {
    pal = { body: colorHex || '#6b9e8a', belly: '#e2e8f0', fin: '#eab308', stripe: colorHex || '#4d7c6b' };
  }

  // 1) 다면체 유선형 몸통 (앞머리 + 중앙 등/배 + 꼬리자루)
  const mainBody = createLowPolyMesh(new THREE.IcosahedronGeometry(0.30 * s, 0), pal.body, 0, 0.03 * s, 0.04 * s, false);
  mainBody.scale.set(0.56, 0.88, 1.58);

  const belly = createLowPolyMesh(new THREE.IcosahedronGeometry(0.24 * s, 0), pal.belly, 0, -0.07 * s, 0.06 * s, false);
  belly.scale.set(0.52, 0.62, 1.42);

  const snout = createLowPolyMesh(new THREE.ConeGeometry(0.16 * s, 0.34 * s, 5), pal.body, 0, 0.0, 0.48 * s, false);
  snout.rotation.x = Math.PI * 0.5;
  snout.scale.set(0.66, 1.0, 0.96);

  const lip = createLowPolyMesh(new THREE.DodecahedronGeometry(0.065 * s, 0), pal.fin, 0, -0.04 * s, 0.61 * s, false);
  lip.scale.set(0.95, 0.55, 0.72);

  const tailPeduncle = createLowPolyMesh(new THREE.ConeGeometry(0.14 * s, 0.38 * s, 5), pal.stripe, 0, 0.01 * s, -0.44 * s, false);
  tailPeduncle.rotation.x = -Math.PI * 0.5;
  tailPeduncle.scale.set(0.52, 1.0, 0.92);

  // 2) V자 갈래 꼬리지느러미 (상/하 비대칭 다면체 날개 — 헤엄칠 때 tailPivot 흔들림 지원!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.01 * s, -0.56 * s);
  const tailUp = createLowPolyMesh(new THREE.ConeGeometry(0.14 * s, 0.38 * s, 4), pal.fin, 0, 0.11 * s, -0.15 * s, false);
  tailUp.rotation.x = -Math.PI * 0.34;
  tailUp.scale.set(0.26, 1.0, 0.85);
  const tailLo = createLowPolyMesh(new THREE.ConeGeometry(0.13 * s, 0.34 * s, 4), pal.fin, 0, -0.10 * s, -0.14 * s, false);
  tailLo.rotation.x = -Math.PI * 0.66;
  tailLo.scale.set(0.26, 1.0, 0.85);
  tailPivot.add(tailUp, tailLo);

  // 3) 뾰족하게 뻗은 등지느러미 + 양쪽 가슴지느러미 + 아래 배지느러미
  const dorsalMain = createLowPolyMesh(new THREE.ConeGeometry(0.15 * s, 0.36 * s, 4), pal.fin, 0, 0.28 * s, -0.02 * s, false);
  dorsalMain.rotation.x = -0.58;
  dorsalMain.scale.set(0.24, 1.0, 1.45);
  const dorsalRear = createLowPolyMesh(new THREE.ConeGeometry(0.09 * s, 0.22 * s, 4), pal.stripe, 0, 0.21 * s, -0.24 * s, false);
  dorsalRear.rotation.x = -0.68;
  dorsalRear.scale.set(0.22, 1.0, 1.10);

  const pecL = createLowPolyMesh(new THREE.ConeGeometry(0.10 * s, 0.28 * s, 4), pal.fin, -0.17 * s, -0.07 * s, 0.10 * s, false);
  pecL.rotation.set(-0.42, -0.45, 1.08);
  pecL.scale.set(0.25, 1.0, 0.88);
  const pecR = createLowPolyMesh(new THREE.ConeGeometry(0.10 * s, 0.28 * s, 4), pal.fin,  0.17 * s, -0.07 * s, 0.10 * s, false);
  pecR.rotation.set(-0.42,  0.45, -1.08);
  pecR.scale.set(0.25, 1.0, 0.88);

  const pelvic = createLowPolyMesh(new THREE.ConeGeometry(0.08 * s, 0.20 * s, 4), pal.fin, 0, -0.22 * s, -0.14 * s, false);
  pelvic.rotation.x = Math.PI + 0.55;
  pelvic.scale.set(0.24, 1.0, 1.1);

  // 4) 양쪽 또렷한 눈 (금/흰 테두리 + 검은 눈동자)
  [-1, 1].forEach(side => {
    const eyeRing = createLowPolyMesh(new THREE.DodecahedronGeometry(0.052 * s, 0), '#fef9c3', side * 0.115 * s, 0.06 * s, 0.36 * s, false);
    const pupil   = createLowPolyMesh(new THREE.DodecahedronGeometry(0.032 * s, 0), '#111827', side * 0.142 * s, 0.065 * s, 0.375 * s, false);
    fGrp.add(eyeRing, pupil);
  });

  fGrp.add(mainBody, belly, snout, lip, tailPeduncle, tailPivot, dorsalMain, dorsalRear, pecL, pecR, pelvic);
  fGrp.userData = { tailPivot, fishStyle: 'soft_lowpoly_v11', palette: pal };
  return fGrp;
}
window.createLowPolyFishMesh = createLowPolyFishMesh;

function createBranchSegmentMesh(p1, p2, rBottom, rTop, colorHex, seed = 1, flareRoot = false) {
  if (typeof window.createOrganicWoodSegmentMesh === 'function') {
    return window.createOrganicWoodSegmentMesh(p1, p2, rBottom, rTop, colorHex, seed, flareRoot ? 0.12 : 0.17, flareRoot);
  }
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, 6, 3);
  geo.translate(0, len * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const t = len > 0.01 ? vy / len : 0;
    const n = Math.sin(t * 7.5 + vx * 5.2 + seed) * 0.10;
    const bend = Math.sin(t * Math.PI) * len * 0.06;
    pos.setXYZ(i, vx * (1 + n) + bend, vy, vz * (1 - n * 0.7));
  }
  const finalGeo = geo.toNonIndexed();
  finalGeo.computeVertexNormals();
  geo.dispose();

  const mesh = createLowPolyMesh(finalGeo, colorHex, p1.x, p1.y, p1.z, true);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return mesh;
}

function getEp4AssetGroundY(x, z) {
  if (typeof getBaseGroundHeight === 'function') return getBaseGroundHeight(x, z);
  if (typeof getMiracleOpenWorldGroundHeight === 'function') return getMiracleOpenWorldGroundHeight(x, z);
  return 0;
}

function addLowPolyCanopyTree(x, z, scale = 1.0, addCol = true) {
  if (typeof recordMiracleWorldTree === 'function') recordMiracleWorldTree(x, z, 'canopy', scale);
  const by = getEp4AssetGroundY(x, z);
  const grp = new THREE.Group();
  const seed = Math.abs(Math.round(x * 17 + z * 31)) + 9;
  const barkCol = '#6b442a', barkLite = '#7a5032', leafDark = '#527324', leafMid = '#6d9432', leafLite = '#8ab340';
  const leanX = (((seed % 5) - 2) * 0.11) * scale;
  const leanZ = ((((seed >> 2) % 5) - 2) * 0.09) * scale;

  const forkP = new THREE.Vector3(leanX, 1.85 * scale, leanZ);
  let mainTrunk;
  if (typeof window.createOrganicWoodTrunkGeo === 'function') {
    const trunkGeo = window.createOrganicWoodTrunkGeo(
      [
        [0, -0.10 * scale, 0],
        [leanX * 0.45 + 0.12 * scale, 0.65 * scale, leanZ * 0.35 - 0.08 * scale],
        [leanX * 0.85 - 0.08 * scale, 1.30 * scale, leanZ * 0.80 + 0.08 * scale],
        [forkP.x, forkP.y, forkP.z]
      ],
      [0.62 * scale, 0.48 * scale, 0.41 * scale, 0.34 * scale],
      7,
      seed,
      true
    );
    mainTrunk = createLowPolyMesh(trunkGeo, barkCol, 0, 0, 0, true);
  } else {
    mainTrunk = createBranchSegmentMesh(new THREE.Vector3(0, -0.06 * scale, 0), forkP, 0.56 * scale, 0.35 * scale, barkCol, seed, true);
  }
  grp.add(mainTrunk);
  wallMeshes.push(mainTrunk);

  const branches = [
    { mid: [-1.4, 3.0,  0.5], tip: [-3.1, 4.1,  0.9], padR: 2.1, padH: 1.0, col: leafMid },
    { mid: [ 1.5, 2.9,  0.4], tip: [ 3.3, 4.0,  0.7], padR: 2.2, padH: 1.0, col: leafLite },
    { mid: [-0.8, 3.2, -1.2], tip: [-2.1, 4.4, -2.4], padR: 2.0, padH: 0.95, col: leafDark },
    { mid: [ 1.0, 3.3, -1.1], tip: [ 2.3, 4.5, -2.2], padR: 2.1, padH: 1.0, col: leafMid },
    { mid: [ 0.0, 3.5,  0.1], tip: [ 0.1, 4.9,  0.2], padR: 2.5, padH: 1.1, col: leafLite }
  ];

  branches.forEach((b, idx) => {
    const mP = new THREE.Vector3(b.mid[0] * scale + leanX * 0.4, b.mid[1] * scale, b.mid[2] * scale + leanZ * 0.4);
    const tP = new THREE.Vector3(b.tip[0] * scale + leanX * 0.3, b.tip[1] * scale, b.tip[2] * scale + leanZ * 0.3);
    const bCol = idx % 2 === 0 ? barkCol : barkLite;
    const b1 = createBranchSegmentMesh(forkP, mP, 0.27 * scale, 0.18 * scale, bCol, seed + idx * 13 + 3, false);
    const b2 = createBranchSegmentMesh(mP, tP, 0.18 * scale, 0.095 * scale, bCol, seed + idx * 19 + 7, false);

    const padGeo = createFlattenedFoliagePadGeo(b.padR * scale, b.padH * scale, 1);
    const padMesh = createLowPolyMesh(padGeo, b.col, tP.x, tP.y + 0.15 * scale, tP.z, true);
    padMesh.rotation.y = idx * 1.1 + (seed % 7) * 0.25;

    grp.add(b1, b2, padMesh);
    wallMeshes.push(b1, b2, padMesh);
  });

  grp.position.set(x, by, z);
  worldGroup.add(grp);
  if (addCol) {
    colliders.push({ minX: x - 0.75 * scale, maxX: x + 0.75 * scale, minZ: z - 0.75 * scale, maxZ: z + 0.75 * scale });
  }
  return grp;
}

window.addLowPolyOliveTree = function (x, z, scale = 1.0, addCol = true) {
  if (Math.abs(Math.round(x * 3 + z * 5)) % 4 === 0) {
    return addLowPolyCanopyTree(x, z, scale * 0.88, addCol);
  }
  if (typeof recordMiracleWorldTree === 'function') recordMiracleWorldTree(x, z, 'olive', scale);

  const by = getEp4AssetGroundY(x, z);
  const grp = new THREE.Group();
  const seed = Math.abs(Math.round(x * 13 + z * 29)) + 15;
  const barkCol = '#7c4d2b';
  const barkDark = '#683f22';
  const twistSign = (seed % 2 === 0 ? 1 : -1);

  const p1 = new THREE.Vector3(twistSign * 0.24 * scale, 1.48 * scale, -twistSign * 0.10 * scale);
  const p2 = new THREE.Vector3(-twistSign * 0.10 * scale, 2.88 * scale, twistSign * 0.12 * scale);
  const pBranchL = new THREE.Vector3(-1.12 * scale, 2.40 * scale, 0.28 * scale);
  const pBranchR = new THREE.Vector3( 1.10 * scale, 2.58 * scale, -0.24 * scale);

  let mainTrunk;
  if (typeof window.createOrganicWoodTrunkGeo === 'function') {
    const trunkGeo = window.createOrganicWoodTrunkGeo(
      [
        [0, -0.08 * scale, 0],
        [twistSign * 0.18 * scale, 0.78 * scale, -twistSign * 0.08 * scale],
        [p1.x, p1.y, p1.z],
        [p2.x * 0.4 + p1.x * 0.6, 2.18 * scale, p2.z * 0.5],
        [p2.x, p2.y, p2.z]
      ],
      [0.42 * scale, 0.30 * scale, 0.24 * scale, 0.18 * scale, 0.12 * scale],
      6,
      seed,
      true
    );
    mainTrunk = createLowPolyMesh(trunkGeo, barkCol, 0, 0, 0, true);
  } else {
    mainTrunk = createBranchSegmentMesh(new THREE.Vector3(0, -0.06 * scale, 0), p2, 0.36 * scale, 0.14 * scale, barkCol, seed, true);
  }
  const bL = createBranchSegmentMesh(p1, pBranchL, 0.16 * scale, 0.08 * scale, barkDark, seed + 11, false);
  const bR = createBranchSegmentMesh(p1, pBranchR, 0.16 * scale, 0.08 * scale, barkCol, seed + 23, false);

  const padTop = createLowPolyMesh(createFlattenedFoliagePadGeo(1.55 * scale, 0.85 * scale, 1), '#759636', p2.x, p2.y + 0.15 * scale, p2.z, true);
  const padL   = createLowPolyMesh(createFlattenedFoliagePadGeo(1.15 * scale, 0.68 * scale, 0), '#5c7a29', pBranchL.x, pBranchL.y + 0.1 * scale, pBranchL.z, true);
  const padR   = createLowPolyMesh(createFlattenedFoliagePadGeo(1.20 * scale, 0.72 * scale, 0), '#8ab340', pBranchR.x, pBranchR.y + 0.1 * scale, pBranchR.z, true);

  grp.add(mainTrunk, bL, bR, padTop, padL, padR);
  grp.position.set(x, by, z);
  worldGroup.add(grp);
  wallMeshes.push(mainTrunk, padTop, padL, padR);

  if (addCol) {
    colliders.push({ minX: x - 0.55 * scale, maxX: x + 0.55 * scale, minZ: z - 0.55 * scale, maxZ: z + 0.55 * scale });
  }
  return grp;
};

window.addLowPolyCypressPineTree = function (x, z, scale = 1.0, addCol = true) {
  if (typeof recordMiracleWorldTree === 'function') recordMiracleWorldTree(x, z, 'cypress', scale);
  const by = getEp4AssetGroundY(x, z);
  const grp = new THREE.Group();
  const seed = Math.abs(Math.round(x * 19 + z * 11)) + 27;
  const leanX = (((seed % 3) - 1) * 0.09) * scale;
  const leanZ = ((((seed >> 1) % 3) - 1) * 0.08) * scale;

  let trunk;
  if (typeof window.createOrganicWoodTrunkGeo === 'function') {
    const trunkGeo = window.createOrganicWoodTrunkGeo(
      [
        [0, -0.08 * scale, 0],
        [leanX * 0.6 + 0.06 * scale, 0.65 * scale, leanZ * 0.4 - 0.05 * scale],
        [leanX - 0.04 * scale, 1.32 * scale, leanZ + 0.05 * scale],
        [leanX * 0.7, 1.92 * scale, leanZ * 0.7]
      ],
      [0.32 * scale, 0.23 * scale, 0.18 * scale, 0.12 * scale],
      6,
      seed,
      true
    );
    trunk = createLowPolyMesh(trunkGeo, '#5c3a21', 0, 0, 0, true);
  } else {
    trunk = createBranchSegmentMesh(new THREE.Vector3(0, -0.06 * scale, 0), new THREE.Vector3(leanX, 1.85 * scale, leanZ), 0.28 * scale, 0.13 * scale, '#5c3a21', seed, true);
  }

  const gemGeo = new THREE.IcosahedronGeometry(1.15 * scale, 0);
  const crown1 = createLowPolyMesh(gemGeo, '#2d4c1e', leanX * 0.7, 2.85 * scale, leanZ * 0.7, true);
  crown1.scale.set(0.78, 1.55, 0.78);
  crown1.rotation.y = (x + z) * 0.5;

  const crown2 = createLowPolyMesh(new THREE.IcosahedronGeometry(0.85 * scale, 0), '#3f6212', leanX * 0.7, 4.15 * scale, leanZ * 0.7, true);
  crown2.scale.set(0.72, 1.35, 0.72);
  crown2.rotation.y = (x - z) * 0.7;

  grp.add(trunk, crown1, crown2);
  grp.position.set(x, by, z);
  worldGroup.add(grp);
  wallMeshes.push(trunk, crown1, crown2);

  if (addCol) {
    colliders.push({ minX: x - 0.5 * scale, maxX: x + 0.5 * scale, minZ: z - 0.5 * scale, maxZ: z + 0.5 * scale });
  }
  return grp;
};

function addLowPolyWildflowerCluster(x, z, scale = 1.0) {
  const by = getEp4AssetGroundY(x, z);
  if (by < -0.1) return null;
  const grp = new THREE.Group();
  const flowerCols = ['#ef4444', '#facc15', '#ffffff', '#14b8a6', '#fb7185'];
  const stemCol = '#3f6212', leafCol = '#65a30d';

  const count = 2 + (Math.abs(Math.round(x + z)) % 3);
  for (let i = 0; i < count; i++) {
    const ox = (i - 1) * 0.45 * scale + Math.sin(i * 2.1) * 0.15;
    const oz = Math.cos(i * 1.7) * 0.35 * scale;
    const h = (0.55 + (i % 2) * 0.22) * scale;

    const stem = createBranchSegmentMesh(
      new THREE.Vector3(ox, 0, oz),
      new THREE.Vector3(ox + 0.06, h, oz),
      0.035 * scale,
      0.025 * scale,
      stemCol
    );
    const blossom = createLowPolyMesh(
      new THREE.DodecahedronGeometry(0.14 * scale, 0),
      flowerCols[Math.abs(Math.round(x + z + i)) % flowerCols.length],
      ox + 0.06,
      h + 0.06 * scale,
      oz,
      true
    );
    blossom.scale.set(0.9, 1.15, 0.9);

    const bladeL = createLowPolyMesh(new THREE.ConeGeometry(0.06 * scale, 0.36 * scale, 3), leafCol, ox - 0.08, 0.16 * scale, oz, false);
    bladeL.rotation.z = 0.48;
    const bladeR = createLowPolyMesh(new THREE.ConeGeometry(0.06 * scale, 0.32 * scale, 3), leafCol, ox + 0.12, 0.15 * scale, oz, false);
    bladeR.rotation.z = -0.45;

    grp.add(stem, blossom, bladeL, bladeR);
  }

  grp.position.set(x, by, z);
  worldGroup.add(grp);
  return grp;
}

// -------------------------------------------------------------------------
// 가지런하면서도 비정형 조각감이 살아있는 소프트 로우 폴리곤 선인장 (화분 없음)
// - 일체형 8각 다면체 줄기 + 자연스럽게 꺾여 올라가는 좌·우 팔 + 다면체 돔 마감
// - 3종 미세 변형 지오메트리 캐싱으로 VRAM 절약
// -------------------------------------------------------------------------
const _sculptedCactusGeoCache = {};

function createSculptedCactusTubeGeo(spinePts, radii, apexPt, sides = 8, seed = 0) {
  const rings = [];
  const V = [0, 0, -1]; // XY 평면 굽힘 기준 수직 벡터 (U × V = T 보장)

  for (let r = 0; r < spinePts.length; r++) {
    const p = spinePts[r];
    let tx, ty, tz;
    if (r === 0) {
      tx = spinePts[1][0] - p[0];
      ty = spinePts[1][1] - p[1];
      tz = spinePts[1][2] - p[2];
    } else if (r === spinePts.length - 1) {
      tx = p[0] - spinePts[r - 1][0];
      ty = p[1] - spinePts[r - 1][1];
      tz = p[2] - spinePts[r - 1][2];
    } else {
      const a0 = p[0] - spinePts[r - 1][0], a1 = p[1] - spinePts[r - 1][1], a2 = p[2] - spinePts[r - 1][2];
      const aL = Math.hypot(a0, a1, a2) || 1;
      const b0 = spinePts[r + 1][0] - p[0], b1 = spinePts[r + 1][1] - p[1], b2 = spinePts[r + 1][2] - p[2];
      const bL = Math.hypot(b0, b1, b2) || 1;
      tx = a0 / aL + b0 / bL;
      ty = a1 / aL + b1 / bL;
      tz = a2 / aL + b2 / bL;
    }
    const tL = Math.hypot(tx, ty, tz) || 1;
    tx /= tL; ty /= tL; tz /= tL;

    // U = V × T (V = (0, 0, -1)) => (ty, -tx, 0)
    let ux = ty, uy = -tx, uz = 0;
    const uL = Math.hypot(ux, uy, uz) || 1;
    ux /= uL; uy /= uL; uz /= uL;

    const ring = [];
    const baseR = radii[r];
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2 + (seed * 0.23);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // 가지런하면서도 손으로 깎은 듯한 미세 비정형 면 변조 (±4.8%)
      const organic = 1.0 + Math.sin(ang * 3 + r * 1.15 + seed * 1.7) * 0.034
                          + Math.cos(ang * 2 - r * 0.85 + seed * 0.9) * 0.018;
      const rad = baseR * organic;
      const yRipple = (r > 0 && r < spinePts.length - 1)
        ? Math.sin(ang * 2 + r * 1.4 + seed) * 0.016
        : 0;
      ring.push([
        p[0] + (ca * ux + sa * V[0]) * rad + tx * yRipple,
        p[1] + (ca * uy + sa * V[1]) * rad + ty * yRipple,
        p[2] + (ca * uz + sa * V[2]) * rad + tz * yRipple
      ]);
    }
    rings.push(ring);
  }

  const v = [];
  // 측면 링 연결
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      pushQuad(v, rings[r][s], rings[r][sn], rings[r + 1][sn], rings[r + 1][s]);
    }
  }
  // 상단 다면체 돔 캡 마감 (외향 노멀)
  const topRing = rings[rings.length - 1];
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    pushTriangle(v, topRing[s], topRing[sn], apexPt);
  }
  // 하단 바닥 마감
  const botCenter = spinePts[0];
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    pushTriangle(v, botCenter, rings[0][sn], rings[0][s]);
  }

  return buildBufferGeoFromTriangles(v);
}

function getSculptedCactusGeos(variantIdx = 0) {
  const key = Math.abs(Math.round(variantIdx)) % 3;
  if (_sculptedCactusGeoCache[key]) return _sculptedCactusGeoCache[key];

  const s = key * 1.37 + 0.4;
  const leanX = (key - 1) * 0.025;

  // 1) 중심 8각 통통한 본체 줄기 (아래가 좁고 상단이 통통하며 깔끔한 다면체 돔으로 마무리)
  const mainSpine = [
    [0.00,          -0.08, 0.00],
    [leanX * 0.3,    0.34, 0.00],
    [leanX * 0.7,    0.84, 0.01],
    [leanX * 1.0,    1.34, 0.00],
    [leanX * 0.8,    1.68, 0.00]
  ];
  const mainRadii = [0.215, 0.268, 0.326, 0.346, 0.304];
  const mainApex  = [leanX * 0.7, 1.92, 0.00];

  // 2) 왼쪽 팔 (낮고 아담하게 대각선으로 뻗다 부드럽게 위로 치솟는 일체형 팔)
  const armLSpine = [
    [-0.12, 0.60, 0.00],
    [-0.40, 0.70, 0.01],
    [-0.56, 0.89, 0.01],
    [-0.64, 1.18, 0.00],
    [-0.66, 1.32, 0.00]
  ];
  const armLRadii = [0.148, 0.160, 0.174, 0.178, 0.146];
  const armLApex  = [-0.67, 1.44, 0.00];

  // 3) 오른쪽 팔 (살짝 더 높고 길게 우아하게 꺾여 올라가는 일체형 팔)
  const armRSpine = [
    [0.14, 0.72,  0.00],
    [0.46, 0.84, -0.01],
    [0.65, 1.05, -0.01],
    [0.75, 1.40,  0.00],
    [0.77, 1.56,  0.00]
  ];
  const armRRadii = [0.158, 0.172, 0.186, 0.192, 0.154];
  const armRApex  = [0.78, 1.70, 0.00];

  const geos = {
    stem: markCachedGeo(createSculptedCactusTubeGeo(mainSpine, mainRadii, mainApex, 8, s)),
    armL: markCachedGeo(createSculptedCactusTubeGeo(armLSpine, armLRadii, armLApex, 7, s + 1.1)),
    armR: markCachedGeo(createSculptedCactusTubeGeo(armRSpine, armRRadii, armRApex, 7, s + 2.2))
  };
  _sculptedCactusGeoCache[key] = geos;
  return geos;
}

window.addLowPolyCactusAndScrub = function (x, z, scale = 1.0) {
  const by = getEp4AssetGroundY(x, z);
  const grp = new THREE.Group();
  const variantIdx = Math.abs(Math.round(x * 3 + z * 5)) % 3;
  const cactusCols = ['#5c8d36', '#62943a', '#538231'];
  const cCol = cactusCols[variantIdx];
  const geos = getSculptedCactusGeos(variantIdx);

  const stem = createLowPolyMesh(geos.stem, cCol, 0, 0, 0, true);
  const armL = createLowPolyMesh(geos.armL, cCol, 0, 0, 0, true);
  const armR = createLowPolyMesh(geos.armR, cCol, 0, 0, 0, true);

  grp.add(stem, armL, armR);
  grp.scale.set(scale, scale, scale);
  grp.rotation.y = ((Math.abs(x * 1.37 + z * 2.11)) % (Math.PI * 2));
  grp.position.set(x, by, z);
  worldGroup.add(grp);
  colliders.push({ minX: x - 0.52 * scale, maxX: x + 0.52 * scale, minZ: z - 0.52 * scale, maxZ: z + 0.52 * scale });
  return grp;
};

// [1세기 이스라엘 고유 식생 로우 폴리곤 에셋 6종] (외곽 산맥·기슭 자연화 식재용)
//   - 올리브나무 · 무화과나무 · 대추야자 · 우슬초 · 아네모네 · 가시덤불 케이퍼 & 거친 풀
// =========================================================================
(function registerIsraelFirstCenturyFloraAssets() {
  function seededRand(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function makeWoodenForkedTrunk(grp, trunkPts, radii, barkMain, barkAlt, seed, branches) {
    if (typeof window.createOrganicWoodTrunkGeo === 'function') {
      const geo = window.createOrganicWoodTrunkGeo(trunkPts, radii, 6, seed, true);
      grp.add(createLowPolyMesh(geo, barkMain, 0, 0, 0, true));
    } else {
      for (let i = 0; i < trunkPts.length - 1; i++) {
        const a = trunkPts[i], b = trunkPts[i + 1];
        grp.add(createBranchSegmentMesh(
          new THREE.Vector3(a[0], a[1], a[2]),
          new THREE.Vector3(b[0], b[1], b[2]),
          radii[i], radii[i + 1], i % 2 === 0 ? barkMain : barkAlt, seed + i * 7, i === 0
        ));
      }
    }
    branches.forEach((br, idx) => {
      const seg = createBranchSegmentMesh(
        new THREE.Vector3(br.from[0], br.from[1], br.from[2]),
        new THREE.Vector3(br.to[0], br.to[1], br.to[2]),
        br.r0, br.r1, idx % 2 === 0 ? barkMain : barkAlt, seed + 31 + idx * 11, false
      );
      grp.add(seg);
    });
  }

  // 1) 1세기 이스라엘 올리브나무 (Olea europaea) — 뒤틀린 줄기 + 은빛 세이지 수관 + 작은 올리브 열매
  window.createIsraelOliveTreeGroup = function (scale = 1.0, seed = 101) {
    const grp = new THREE.Group();
    const leanX = (seededRand(seed + 1) - 0.5) * 0.22;
    const forkPt = [leanX * 0.6, 1.38, 0.04];
    makeWoodenForkedTrunk(
      grp,
      [[0, -0.08, 0], [leanX * 0.35, 0.65, -0.04], forkPt],
      [0.34, 0.24, 0.20],
      '#6d4728', '#7d5432', seed,
      [
        { from: forkPt, to: [-0.88, 2.28,  0.34], r0: 0.16, r1: 0.09 },
        { from: forkPt, to: [ 0.92, 2.34, -0.24], r0: 0.15, r1: 0.085 },
        { from: forkPt, to: [-0.14, 2.66, -0.78], r0: 0.14, r1: 0.08 },
        { from: forkPt, to: [ 0.18, 2.60,  0.80], r0: 0.14, r1: 0.08 }
      ]
    );

    const sageCols = ['#8c9e78', '#9bae85', '#778b65', '#a8b895', '#82966e'];
    const pods = [
      [0.02, 2.98, 0.02, 1.06, 0.80, 1.02],
      [-0.98, 2.48, 0.38, 0.86, 0.72, 0.84],
      [ 1.02, 2.52,-0.28, 0.84, 0.72, 0.82],
      [-0.22, 2.74,-0.88, 0.76, 0.68, 0.76],
      [ 0.24, 2.68, 0.88, 0.78, 0.68, 0.78]
    ];
    pods.forEach(([px, py, pz, rx, ry, rz], i) => {
      const m = createLowPolyMesh(new THREE.IcosahedronGeometry(0.95, 0), sageCols[(seed + i) % sageCols.length], px, py, pz, true);
      m.scale.set(rx, ry, rz);
      m.rotation.set(seededRand(seed + i * 3) * 0.4, i * 1.1, seededRand(seed + i * 5) * 0.3);
      grp.add(m);

      for (let t = 0; t < 2; t++) {
        const ang = (i * 1.7 + t * 2.5 + seed * 0.4);
        const olive = createLowPolyMesh(new THREE.DodecahedronGeometry(0.085, 0), (t % 2 === 0 ? '#2b381f' : '#404e2a'), px + Math.cos(ang) * 0.56 * rx, py - 0.32 * ry, pz + Math.sin(ang) * 0.56 * rz, false);
        olive.scale.set(0.85, 1.25, 0.85);
        grp.add(olive);
      }
    });
    grp.scale.setScalar(scale);
    return grp;
  };

  // 2) 무화과나무 (Ficus carica) — 넓게 퍼진 가지 + 풍성한 초록 잎 + 보라빛 무화과 열매
  window.createIsraelFigTreeGroup = function (scale = 1.0, seed = 202) {
    const grp = new THREE.Group();
    const forkPt = [(seededRand(seed) - 0.5) * 0.16, 1.28, 0];
    makeWoodenForkedTrunk(
      grp,
      [[0, -0.08, 0], [forkPt[0] * 0.5, 0.62, 0.04], forkPt],
      [0.36, 0.25, 0.20],
      '#6f4929', '#815734', seed,
      [
        { from: forkPt, to: [-1.18, 2.26,  0.46], r0: 0.17, r1: 0.09 },
        { from: forkPt, to: [ 1.16, 2.30,  0.22], r0: 0.17, r1: 0.09 },
        { from: forkPt, to: [ 0.12, 2.48, -1.12], r0: 0.15, r1: 0.085 },
        { from: forkPt, to: [-0.28, 2.75,  0.15], r0: 0.15, r1: 0.08 }
      ]
    );

    const figLeafCols = ['#5f8a3e', '#719e49', '#4f7832', '#6a9644'];
    const padSpots = [
      [ 0.00, 3.05,  0.00, 1.55, 0.82],
      [-1.25, 2.48,  0.52, 1.18, 0.68],
      [ 1.24, 2.52,  0.28, 1.15, 0.68],
      [ 0.18, 2.66, -1.15, 1.12, 0.66],
      [-0.65, 2.78, -0.62, 1.05, 0.64],
      [ 0.72, 2.76,  0.78, 1.05, 0.64]
    ];
    padSpots.forEach(([px, py, pz, pr, ph], i) => {
      const geo = (typeof createFlattenedFoliagePadGeo === 'function')
        ? createFlattenedFoliagePadGeo(pr, ph, 1)
        : new THREE.IcosahedronGeometry(pr, 0);
      const pad = createLowPolyMesh(geo, figLeafCols[(seed + i) % figLeafCols.length], px, py, pz, true);
      if (typeof createFlattenedFoliagePadGeo !== 'function') pad.scale.set(1.0, 0.56, 1.0);
      pad.rotation.y = (seed + i) * 0.9;
      grp.add(pad);

      if (i > 0) {
        const fig = createLowPolyMesh(new THREE.DodecahedronGeometry(0.11, 0), (i % 2 === 0 ? '#4c1d6e' : '#6b21a8'), px * 0.88, py - 0.36, pz * 0.88, false);
        fig.scale.set(0.85, 1.35, 0.85);
        grp.add(fig);
      }
    });
    grp.scale.setScalar(scale);
    return grp;
  };

  // 3) 대추야자 (Phoenix dactylifera) — 각진 마디 줄기 + 황금 대추열매 송이 + 방사형 야자 잎
  window.createIsraelDatePalmGroup = function (scale = 1.0, seed = 303) {
    const grp = new THREE.Group();
    const leanX = (seededRand(seed) - 0.5) * 0.36;
    const leanZ = (seededRand(seed + 2) - 0.5) * 0.28;
    const segs = 7;
    const hTotal = 4.35;
    let topX = 0, topY = 0, topZ = 0;

    for (let s = 0; s < segs; s++) {
      const t = (s + 0.5) / segs;
      const sx = leanX * Math.pow(t, 1.35);
      const sz = leanZ * Math.pow(t, 1.35);
      const sy = t * hTotal;
      const rB = 0.29 - t * 0.11;
      const seg = createLowPolyMesh(
        new THREE.CylinderGeometry(rB * 1.08, rB * 0.82, (hTotal / segs) * 1.12, 6),
        s % 2 === 0 ? '#7a5432' : '#8e6642',
        sx, sy, sz, true
      );
      grp.add(seg);
      topX = sx; topY = sy + 0.32; topZ = sz;
    }

    // 황금/호박색 대추 열매 송이
    for (let d = 0; d < 4; d++) {
      const ang = (d / 4) * Math.PI * 2 + seed * 0.3;
      const dateCl = createLowPolyMesh(new THREE.DodecahedronGeometry(0.20, 0), (d % 2 === 0 ? '#d97706' : '#e58f24'), topX + Math.cos(ang) * 0.32, topY - 0.22, topZ + Math.sin(ang) * 0.32, false);
      dateCl.scale.set(0.78, 1.45, 0.78);
      grp.add(dateCl);
    }

    // 방사형 아치 야자 잎
    const frondCols = ['#5f8c35', '#73a144', '#4a7328'];
    for (let f = 0; f < 8; f++) {
      const yaw = (f / 8) * Math.PI * 2 + seededRand(seed + f) * 0.25;
      const frondPivot = new THREE.Group();
      frondPivot.position.set(topX, topY + 0.06, topZ);
      frondPivot.rotation.y = yaw;

      const inner = createLowPolyMesh(new THREE.ConeGeometry(0.26, 1.35, 4), frondCols[f % frondCols.length], 0, 0.26, 0.58, true);
      inner.rotation.x = 1.05;
      inner.scale.set(1.25, 1.0, 0.32);

      const outer = createLowPolyMesh(new THREE.ConeGeometry(0.22, 1.40, 4), frondCols[(f + 1) % frondCols.length], 0, 0.08, 1.62, true);
      outer.rotation.x = 1.82;
      outer.scale.set(1.18, 1.0, 0.28);

      frondPivot.add(inner, outer);
      grp.add(frondPivot);
    }
    grp.scale.setScalar(scale);
    return grp;
  };

  // 4) 우슬초 (Origanum syriacum) — 둥근 허브 덤불 + 보라빛 작은 꽃대
  window.createIsraelHyssopShrubGroup = function (scale = 1.0, seed = 404) {
    const grp = new THREE.Group();
    const herbCols = ['#63854c', '#74985a', '#537340'];
    const tufts = [
      [ 0.00, 0.34,  0.00, 0.44],
      [-0.30, 0.26,  0.18, 0.34],
      [ 0.32, 0.27, -0.14, 0.34],
      [-0.12, 0.25, -0.28, 0.32],
      [ 0.16, 0.26,  0.28, 0.32]
    ];
    tufts.forEach(([x, y, z, r], i) => {
      const leaf = createLowPolyMesh(new THREE.IcosahedronGeometry(r, 0), herbCols[(seed + i) % herbCols.length], x, y, z, true);
      leaf.scale.set(1.12, 0.85, 1.12);
      grp.add(leaf);
    });
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2 + seed * 0.5;
      const rDist = (s === 0 ? 0.05 : 0.26);
      const sx = Math.cos(ang) * rDist;
      const sz = Math.sin(ang) * rDist;
      const spike = createLowPolyMesh(new THREE.DodecahedronGeometry(0.11, 0), (s % 2 === 0 ? '#a78bfa' : '#c4b5fd'), sx, 0.62 + (s % 2) * 0.10, sz, false);
      spike.scale.set(0.85, 1.38, 0.85);
      grp.add(spike);
    }
    grp.scale.setScalar(scale);
    return grp;
  };

  // 5) 붉은 아네모네 군락 (Anemone coronaria) — 햇살 아래 붉은 꽃송이 + 검은 심지
  window.createIsraelAnemoneClusterGroup = function (scale = 1.0, seed = 505) {
    const grp = new THREE.Group();
    const petalCols = ['#dc2626', '#ef4444', '#b91c1c'];
    const baseLeaf = createLowPolyMesh(new THREE.IcosahedronGeometry(0.32, 0), '#4d7c0f', 0, 0.14, 0, false);
    baseLeaf.scale.set(1.35, 0.45, 1.25);
    grp.add(baseLeaf);

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + seed * 0.7;
      const fx = Math.cos(ang) * (0.14 + (i % 2) * 0.16);
      const fz = Math.sin(ang) * (0.14 + (i % 2) * 0.16);
      const fh = 0.48 + (i % 2) * 0.16;
      const stem = createLowPolyMesh(new THREE.CylinderGeometry(0.025, 0.032, fh, 4), '#3f6212', fx, fh * 0.5, fz, false);
      const cup = createLowPolyMesh(new THREE.CylinderGeometry(0.19, 0.07, 0.14, 6), petalCols[(seed + i) % petalCols.length], fx, fh + 0.04, fz, false);
      const center = createLowPolyMesh(new THREE.DodecahedronGeometry(0.06, 0), '#1e1b18', fx, fh + 0.08, fz, false);
      grp.add(stem, cup, center);
    }
    grp.scale.setScalar(scale);
    return grp;
  };

  // 6) 바위 틈 케이퍼 관목 & 거친 풀 (Capparis spinosa & Mediterranean Scrub)
  window.createIsraelCaperAndGrassGroup = function (scale = 1.0, seed = 606) {
    const grp = new THREE.Group();
    const stone = createLowPolyMesh(new THREE.DodecahedronGeometry(0.46, 0), '#a89f91', 0, 0.20, 0, true);
    stone.scale.set(1.35, 0.58, 1.12);
    stone.rotation.y = seed * 0.5;
    grp.add(stone);

    const shrubCols = ['#5d8739', '#719b48', '#88a64d'];
    [[-0.34, 0.24, 0.16], [0.36, 0.22, -0.14], [0.06, 0.28, 0.34], [-0.14, 0.24, -0.32]].forEach(([bx, by, bz], idx) => {
      const bush = createLowPolyMesh(new THREE.IcosahedronGeometry(0.28, 0), shrubCols[(seed + idx) % shrubCols.length], bx, by, bz, false);
      bush.scale.set(1.25, 0.62, 1.18);
      grp.add(bush);
      if (idx < 3) {
        const bloom = createLowPolyMesh(new THREE.DodecahedronGeometry(0.085, 0), '#f5e4f7', bx * 1.08, by + 0.14, bz * 1.08, false);
        grp.add(bloom);
      }
    });

    // 거친 풀잎 칼날
    const grassCols = ['#7d9645', '#9ba856', '#b89f5d'];
    for (let g = 0; g < 6; g++) {
      const ang = (g / 6) * Math.PI * 2 + seed * 0.3;
      const blade = createLowPolyMesh(new THREE.ConeGeometry(0.075, 0.55 + (g % 2) * 0.18, 3), grassCols[g % grassCols.length], Math.cos(ang) * 0.52, 0.22, Math.sin(ang) * 0.52, false);
      blade.rotation.z = -Math.cos(ang) * 0.38;
      blade.rotation.x = Math.sin(ang) * 0.38;
      grp.add(blade);
    }
    grp.scale.setScalar(scale);
    return grp;
  };
})();

// =========================================================================
// [성전 나팔형 청동 헌금함 공용 빌더] (싱글 두 렙돈 과부 이식)
// =========================================================================
(function () {
  const _shofarGeoCache = {};
  function _seededRand(seed) {
    const s = Math.sin((Number(seed) || 1) * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function _getShofarVesselGeo(variant = 'bronze') {
    const cacheKey = variant === 'dorcas' ? 'dorcas' : 'bronze';
    if (_shofarGeoCache[cacheKey]) return _shofarGeoCache[cacheKey];
    const profile = [
      [0.00, 0.340], [0.04, 0.355], [0.14, 0.250], [0.20, 0.215], [0.34, 0.355],
      [0.45, 0.415], [0.48, 0.435], [0.68, 0.435], [0.71, 0.415], [0.90, 0.285],
      [1.12, 0.210], [1.17, 0.228], [1.31, 0.228], [1.36, 0.205], [1.54, 0.285],
      [1.66, 0.355], [1.70, 0.342], [1.60, 0.252]
    ];
    const radialSegs = 12;
    const positions = [];
    const colors = [];
    const cDarkBronze = new THREE.Color(cacheKey === 'dorcas' ? '#7b432b' : '#6f421f');
    const cMidBronze = new THREE.Color(cacheKey === 'dorcas' ? '#a4613b' : '#965f2e');
    const cWarmBronze = new THREE.Color(cacheKey === 'dorcas' ? '#c88355' : '#b9804a');
    const tmpCol = new THREE.Color();
    const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, faceHash) => {
      positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      const midY = (ay + by + cy) / 3.0;
      const heightRatio = Math.max(0, Math.min(1, midY / 1.70));
      const isBellyOrRim = (midY > 0.36 && midY < 0.85) || midY > 1.48;
      const shadeT = Math.max(0, Math.min(1, 0.30 + (isBellyOrRim ? 0.42 : 0.16) + heightRatio * 0.14 + (faceHash - 0.5) * 0.24));
      if (shadeT < 0.5) tmpCol.copy(cDarkBronze).lerp(cMidBronze, shadeT * 2.0);
      else tmpCol.copy(cMidBronze).lerp(cWarmBronze, (shadeT - 0.5) * 2.0);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);
    };
    for (let rIdx = 0; rIdx < profile.length - 1; rIdx++) {
      const [y0, rad0] = profile[rIdx];
      const [y1, rad1] = profile[rIdx + 1];
      for (let s = 0; s < radialSegs; s++) {
        const a0 = (s / radialSegs) * Math.PI * 2;
        const a1 = ((s + 1) / radialSegs) * Math.PI * 2;
        const x00 = Math.cos(a0) * rad0, z00 = Math.sin(a0) * rad0;
        const x01 = Math.cos(a1) * rad0, z01 = Math.sin(a1) * rad0;
        const x10 = Math.cos(a0) * rad1, z10 = Math.sin(a0) * rad1;
        const x11 = Math.cos(a1) * rad1, z11 = Math.sin(a1) * rad1;
        pushTri(x00, y0, z00, x11, y1, z11, x01, y0, z01, _seededRand(rIdx * 31 + s * 7 + 3));
        pushTri(x00, y0, z00, x10, y1, z10, x11, y1, z11, _seededRand(rIdx * 31 + s * 7 + 19));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(colors), 3));
    if (typeof geo.computeVertexNormals === 'function') geo.computeVertexNormals();
    geo.userData = { _cached: true };
    _shofarGeoCache[cacheKey] = geo;
    return geo;
  }

  window.createTempleOfferingBoxMesh = function (opts = {}) {
    const scale = (opts && typeof opts.scale === 'number') ? opts.scale : 1.0;
    const seed = (opts && typeof opts.seed === 'number') ? opts.seed : 610;
    const variant = (opts && opts.variant === 'dorcas') ? 'dorcas' : 'bronze';
    const isDorcas = variant === 'dorcas';
    const grp = new THREE.Group();
    const plinthH = 0.22;

    const skirtGeo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(1.22, 0.055, 1.22, seed + 1, 0.025, 0.98, 1)
      : new THREE.BoxGeometry(1.22, 0.055, 1.22);
    const skirt = createLowPolyMesh(skirtGeo, '#cbb99b', 0, 0.0275, 0, true);
    const plinthGeo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(1.16, plinthH, 1.16, seed + 2, 0.032, 0.96, 2)
      : new THREE.BoxGeometry(1.16, plinthH, 1.16);
    const plinth = createLowPolyMesh(plinthGeo, '#e3d5bc', 0, plinthH * 0.5, 0, true);
    grp.add(skirt, plinth);

    const vesselWrap = new THREE.Group();
    vesselWrap.position.y = plinthH;
    const vesselMat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      flatShading: true,
      shininess: 22,
      specular: isDorcas ? 0x543426 : 0x4b331b
    });
    const vesselMesh = new THREE.Mesh(_getShofarVesselGeo(variant), vesselMat);
    vesselMesh.castShadow = true;
    vesselMesh.receiveShadow = true;
    vesselWrap.add(vesselMesh);

    const ringCol = isDorcas ? '#83462c' : '#774621';
    const studHiCol = isDorcas ? '#c47c52' : '#b27a44';
    const studMidCol = isDorcas ? '#935235' : '#824f27';

    [0.48, 0.68].forEach(ry => {
      const mRing = createLowPolyMesh(new THREE.TorusGeometry(0.435, 0.022, 5, 12), ringCol, 0, ry, 0, false);
      mRing.rotation.x = Math.PI * 0.5;
      vesselWrap.add(mRing);
    });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const bx = Math.cos(ang) * 0.432;
      const bz = Math.sin(ang) * 0.432;
      if (i % 2 === 0) {
        const pom = createLowPolyMesh(new THREE.DodecahedronGeometry(0.062, 0), studHiCol, bx, 0.58, bz, false);
        pom.scale.set(1.0, 1.15, 0.48);
        pom.rotation.y = Math.atan2(bx, bz);
        vesselWrap.add(pom);
      } else {
        const div = createLowPolyMesh(new THREE.OctahedronGeometry(0.046, 0), studMidCol, bx, 0.58, bz, false);
        div.scale.set(0.75, 1.35, 0.45);
        div.rotation.y = Math.atan2(bx, bz);
        vesselWrap.add(div);
      }
    }

    [1.17, 1.31].forEach(ny => {
      const cRing = createLowPolyMesh(new THREE.TorusGeometry(0.228, 0.016, 5, 12), ringCol, 0, ny, 0, false);
      cRing.rotation.x = Math.PI * 0.5;
      vesselWrap.add(cRing);
    });
    for (let i = 0; i < 12; i++) {
      const ang = ((i + 0.5) / 12) * Math.PI * 2;
      const nx = Math.cos(ang) * 0.228;
      const nz = Math.sin(ang) * 0.228;
      const dia = createLowPolyMesh(new THREE.OctahedronGeometry(0.036, 0), studHiCol, nx, 1.24, nz, false);
      dia.scale.set(0.9, 1.0, 0.45);
      dia.rotation.y = Math.atan2(nx, nz);
      vesselWrap.add(dia);
    }

    const lidCol = isDorcas ? '#a4613b' : '#9a6536';
    const lidDisk = createLowPolyMesh(new THREE.CylinderGeometry(0.252, 0.252, 0.036, 12), lidCol, 0, 1.60, 0, false);
    const slotBezel = createLowPolyMesh(new THREE.BoxGeometry(0.22, 0.024, 0.068), ringCol, 0, 1.622, 0, false);
    const coinSlot = createLowPolyMesh(new THREE.BoxGeometry(0.165, 0.030, 0.030), '#191009', 0, 1.628, 0, false);
    vesselWrap.add(lidDisk, slotBezel, coinSlot);

    grp.add(vesselWrap);
    grp.scale.setScalar(scale);
    grp.userData.offeringBoxStyle = 'shofar_bronze_v1';
    grp.userData.variant = variant;
    grp.userData.slotLocalY = (plinthH + 1.64) * scale;
    grp.userData.topY = (plinthH + 1.70) * scale;
    return grp;
  };
})();

// =========================================================================
// [헤롯성전 마름돌(Ashlar) 텍스처 · 돋을새김 옹벽 · 개방형 포털 공용 툴킷]
// =========================================================================
(function () {
  const _herodHash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  let _herodAshlarWallMat = null;
  window.getHerodAshlarWallMaterial = function () {
    if (_herodAshlarWallMat) return _herodAshlarWallMat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const S = 512;
      const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
      const ctx = cv.getContext('2d');
      const bcv = document.createElement('canvas'); bcv.width = S; bcv.height = S;
      const bctx = bcv.getContext('2d');
      ctx.fillStyle = '#8f7b5e'; ctx.fillRect(0, 0, S, S);
      bctx.fillStyle = 'rgb(42, 42, 42)'; bctx.fillRect(0, 0, S, S);
      const courses = 8, cols = 4, rowH = S / courses, colW = S / cols, gap = 4.2;
      const palette = ['#f2e7cf', '#eadcc0', '#e2d1b0', '#f5ecda', '#dac6a2', '#ebe0c7'];
      for (let r = 0; r < courses; r++) {
        const y0 = r * rowH;
        const stagger = (r % 2 === 1) ? colW * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const jW = (_herodHash(r * 31 + c * 17 + 5) - 0.5) * 8;
          const bx = c * colW + stagger + gap * 0.5;
          const by = y0 + gap * 0.5;
          const bw = colW - gap + jW * 0.25;
          const bh = rowH - gap;
          const baseCol = palette[Math.floor(_herodHash(r * 19 + c * 29 + 11) * palette.length) % palette.length];
          const lum = 184 + Math.floor(_herodHash(r * 41 + c * 13 + 7) * 44);
          [-S, 0, S].forEach(ox => {
            if (bx + ox + bw < -4 || bx + ox > S + 4) return;
            const dx = bx + ox;
            ctx.fillStyle = baseCol; ctx.fillRect(dx, by, bw, bh);
            bctx.fillStyle = `rgb(${lum},${lum},${lum})`; bctx.fillRect(dx, by, bw, bh);
            ctx.fillStyle = 'rgba(255, 252, 242, 0.28)';
            ctx.fillRect(dx, by, bw, 3.0); ctx.fillRect(dx, by, 3.0, bh);
            ctx.fillStyle = 'rgba(110, 88, 56, 0.24)';
            ctx.fillRect(dx, by + bh - 3.2, bw, 3.2); ctx.fillRect(dx + bw - 3.0, by, 3.0, bh);
            bctx.fillStyle = 'rgba(238, 238, 238, 0.55)'; bctx.fillRect(dx + 1, by + 1, bw - 2, 2.5);
            bctx.fillStyle = 'rgba(92, 92, 92, 0.65)'; bctx.fillRect(dx + 1, by + bh - 3, bw - 2, 3);
          });
        }
      }
      for (let g = 0; g < 1600; g++) {
        const gx = _herodHash(g * 13 + 3) * S, gy = _herodHash(g * 19 + 9) * S;
        const gw = 1.5 + _herodHash(g * 23 + 17) * 5.0, gh = 1.2 + _herodHash(g * 29 + 21) * 2.4;
        const dark = (g % 3 !== 0);
        ctx.fillStyle = dark ? 'rgba(96, 74, 48, 0.11)' : 'rgba(255, 250, 238, 0.16)';
        ctx.fillRect(gx, gy, gw, gh);
        bctx.fillStyle = dark ? 'rgba(115, 115, 115, 0.35)' : 'rgba(235, 235, 235, 0.30)';
        bctx.fillRect(gx, gy, gw, gh);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.userData = { _cached: true }; tex.needsUpdate = true;
      const bumpTex = new THREE.CanvasTexture(bcv);
      bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping; bumpTex.userData = { _cached: true }; bumpTex.needsUpdate = true;
      _herodAshlarWallMat = new THREE.MeshPhongMaterial({ map: tex, bumpMap: bumpTex, bumpScale: 0.18, vertexColors: true, flatShading: true, shininess: 3, specular: 0x161410 });
      _herodAshlarWallMat.userData = { _cached: true };
    } else if (typeof THREE !== 'undefined') {
      _herodAshlarWallMat = new THREE.MeshPhongMaterial({ color: '#eedbb9', vertexColors: true, flatShading: true, shininess: 3 });
      _herodAshlarWallMat.userData = { _cached: true };
    }
    return _herodAshlarWallMat;
  };

  let _herodRetainingWallMat = null;
  window.getHerodRetainingWallMaterial = function () {
    if (_herodRetainingWallMat) return _herodRetainingWallMat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const S = 512;
      const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
      const ctx = cv.getContext('2d');
      const bcv = document.createElement('canvas'); bcv.width = S; bcv.height = S;
      const bctx = bcv.getContext('2d');
      ctx.fillStyle = '#7c674a'; ctx.fillRect(0, 0, S, S);
      bctx.fillStyle = 'rgb(28, 28, 28)'; bctx.fillRect(0, 0, S, S);
      const courses = 6, cols = 3, rowH = S / courses, colW = S / cols, gap = 5.5;
      const palette = ['#dfd0b3', '#d4c19e', '#e6d9be', '#c8b28c'];
      for (let r = 0; r < courses; r++) {
        const y0 = r * rowH;
        const stagger = (r % 2 === 1) ? colW * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const bx = c * colW + stagger + gap * 0.5, by = y0 + gap * 0.5;
          const bw = colW - gap, bh = rowH - gap;
          const baseCol = palette[Math.floor(_herodHash(r * 23 + c * 41 + 19) * palette.length) % palette.length];
          const margin = 9.0;
          [-S, 0, S].forEach(ox => {
            if (bx + ox + bw < -4 || bx + ox > S + 4) return;
            const dx = bx + ox;
            ctx.fillStyle = '#bba47e'; ctx.fillRect(dx, by, bw, bh);
            bctx.fillStyle = 'rgb(112, 112, 112)'; bctx.fillRect(dx, by, bw, bh);
            ctx.fillStyle = baseCol; ctx.fillRect(dx + margin, by + margin * 0.8, bw - margin * 2, bh - margin * 1.6);
            const lum = 198 + Math.floor(_herodHash(r * 37 + c * 17) * 38);
            bctx.fillStyle = `rgb(${lum},${lum},${lum})`; bctx.fillRect(dx + margin, by + margin * 0.8, bw - margin * 2, bh - margin * 1.6);
            ctx.fillStyle = 'rgba(255, 250, 236, 0.30)';
            ctx.fillRect(dx + margin, by + margin * 0.8, bw - margin * 2, 3.4);
            ctx.fillRect(dx + margin, by + margin * 0.8, 3.4, bh - margin * 1.6);
            ctx.fillStyle = 'rgba(72, 54, 34, 0.34)';
            ctx.fillRect(dx + margin, by + bh - margin * 0.8 - 4.0, bw - margin * 2, 4.0);
            ctx.fillRect(dx + bw - margin - 3.6, by + margin * 0.8, 3.6, bh - margin * 1.6);
          });
        }
      }
      for (let w = 0; w < 64; w++) {
        ctx.fillStyle = 'rgba(84, 65, 42, 0.11)';
        ctx.fillRect(_herodHash(w * 31 + 7) * S, _herodHash(w * 43 + 11) * S, 2.2 + _herodHash(w * 7) * 3.2, 22 + _herodHash(w * 53 + 13) * 65);
      }
      for (let g = 0; g < 1800; g++) {
        const gx = _herodHash(g * 17 + 1) * S, gy = _herodHash(g * 29 + 5) * S;
        const gw = 1.8 + _herodHash(g * 31 + 9) * 5.5, gh = 1.4 + _herodHash(g * 37 + 13) * 3.0;
        const dark = (g % 2 === 0);
        ctx.fillStyle = dark ? 'rgba(76, 58, 36, 0.14)' : 'rgba(255, 248, 230, 0.16)';
        ctx.fillRect(gx, gy, gw, gh);
        bctx.fillStyle = dark ? 'rgba(92, 92, 92, 0.42)' : 'rgba(242, 242, 242, 0.32)';
        bctx.fillRect(gx, gy, gw, gh);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.userData = { _cached: true }; tex.needsUpdate = true;
      const bumpTex = new THREE.CanvasTexture(bcv);
      bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping; bumpTex.userData = { _cached: true }; bumpTex.needsUpdate = true;
      _herodRetainingWallMat = new THREE.MeshPhongMaterial({ map: tex, bumpMap: bumpTex, bumpScale: 0.25, vertexColors: true, flatShading: true, shininess: 2, specular: 0x12100d });
      _herodRetainingWallMat.userData = { _cached: true };
    } else if (typeof THREE !== 'undefined') {
      _herodRetainingWallMat = new THREE.MeshPhongMaterial({ color: '#d7bc92', vertexColors: true, flatShading: true, shininess: 2 });
      _herodRetainingWallMat.userData = { _cached: true };
    }
    return _herodRetainingWallMat;
  };

  let _herodSanctuaryMarbleMat = null;
  window.getHerodSanctuaryMarbleMaterial = function () {
    if (_herodSanctuaryMarbleMat) return _herodSanctuaryMarbleMat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const S = 512;
      const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
      const ctx = cv.getContext('2d');
      const bcv = document.createElement('canvas'); bcv.width = S; bcv.height = S;
      const bctx = bcv.getContext('2d');
      ctx.fillStyle = '#d4cbb9'; ctx.fillRect(0, 0, S, S);
      bctx.fillStyle = 'rgb(112, 112, 112)'; bctx.fillRect(0, 0, S, S);
      const courses = 8, cols = 4, rowH = S / courses, colW = S / cols, gap = 2.6;
      const palette = ['#faf7f0', '#f3eee3', '#ece5d8', '#fdfbf6'];
      for (let r = 0; r < courses; r++) {
        const y0 = r * rowH;
        const stagger = (r % 2 === 1) ? colW * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const bx = c * colW + stagger + gap * 0.5, by = y0 + gap * 0.5;
          const bw = colW - gap, bh = rowH - gap;
          const col = palette[Math.floor(_herodHash(r * 17 + c * 31 + 3) * palette.length) % palette.length];
          [-S, 0, S].forEach(ox => {
            if (bx + ox + bw < -4 || bx + ox > S + 4) return;
            const dx = bx + ox;
            ctx.fillStyle = col; ctx.fillRect(dx, by, bw, bh);
            bctx.fillStyle = 'rgb(214, 214, 214)'; bctx.fillRect(dx, by, bw, bh);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.fillRect(dx, by, bw, 2.0);
          });
        }
      }
      for (let v = 0; v < 42; v++) {
        let vx = _herodHash(v * 23 + 1) * S, vy = _herodHash(v * 29 + 2) * S;
        ctx.strokeStyle = 'rgba(186, 174, 152, 0.16)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(vx, vy);
        for (let s = 0; s < 4; s++) {
          vx += 16 + _herodHash(v * 11 + s * 5) * 24;
          vy += (_herodHash(v * 13 + s * 7) - 0.5) * 14;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.userData = { _cached: true }; tex.needsUpdate = true;
      const bumpTex = new THREE.CanvasTexture(bcv);
      bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping; bumpTex.userData = { _cached: true }; bumpTex.needsUpdate = true;
      _herodSanctuaryMarbleMat = new THREE.MeshPhongMaterial({ map: tex, bumpMap: bumpTex, bumpScale: 0.08, vertexColors: true, flatShading: true, shininess: 8, specular: 0x22201c });
      _herodSanctuaryMarbleMat.userData = { _cached: true };
    } else if (typeof THREE !== 'undefined') {
      _herodSanctuaryMarbleMat = new THREE.MeshPhongMaterial({ color: '#f8f5ee', vertexColors: true, flatShading: true, shininess: 8 });
      _herodSanctuaryMarbleMat.userData = { _cached: true };
    }
    return _herodSanctuaryMarbleMat;
  };

  window.mergeTexturedHerodStoneGroup = function (rootGrp, mat, opts = {}) {
    if (!rootGrp || typeof THREE === 'undefined') return rootGrp;
    const registerWall = Boolean(opts.registerWall);
    const castShadow = opts.castShadow !== false;
    const receiveShadow = opts.receiveShadow !== false;
    const uvScaleU = opts.uvScaleU || opts.uvScale || 3.2;
    const uvScaleV = opts.uvScaleV || opts.uvScale || 2.8;
    const baseY = opts.baseY || 0;
    const getLocalMat = (obj) => {
      if (typeof obj.updateMatrix === 'function') { obj.updateMatrix(); if (obj.matrix && obj.matrix.elements) return obj.matrix; }
      if (typeof obj.getLocalMatrix === 'function') return obj.getLocalMatrix();
      return new THREE.Matrix4();
    };
    const getDet3 = (m) => {
      if (typeof m.determinant === 'function') return m.determinant();
      const e = m.elements;
      return e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]);
    };
    const items = [];
    const disposableGeos = new Set();
    const walk = (obj, parentMat) => {
      if (!obj || obj.visible === false) return;
      for (let i = 0; i < obj.children.length; i++) {
        const ch = obj.children[i];
        if (!ch || ch.visible === false) continue;
        const relMat = new THREE.Matrix4().multiplyMatrices(parentMat, getLocalMat(ch));
        if (ch.isMesh && ch.geometry) {
          const chMat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
          items.push({ mesh: ch, mat: chMat, relMat });
          if (!(ch.geometry.userData && ch.geometry.userData._cached)) disposableGeos.add(ch.geometry);
        }
        if (ch.children && ch.children.length > 0) walk(ch, relMat);
      }
    };
    walk(rootGrp, new THREE.Matrix4());
    if (items.length === 0) return rootGrp;
    let totalVerts = 0;
    const prepared = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i], src = it.mesh.geometry;
      const g = (src.index && typeof src.toNonIndexed === 'function') ? src.toNonIndexed() : src;
      const pos = g.attributes && g.attributes.position;
      if (!pos || pos.count < 3) { if (g !== src && typeof g.dispose === 'function') g.dispose(); continue; }
      totalVerts += pos.count;
      prepared.push({ g, owned: (g !== src), mat: it.mat, relMat: it.relMat, flip: getDet3(it.relMat) < 0 });
    }
    if (totalVerts < 3) return rootGrp;
    const positions = new Float32Array(totalVerts * 3), uvs = new Float32Array(totalVerts * 2), colors = new Float32Array(totalVerts * 3);
    const tmpCol = new THREE.Color(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
    let vOff = 0, uOff = 0;
    for (let p = 0; p < prepared.length; p++) {
      const item = prepared[p], posAttr = item.g.attributes.position, colAttr = item.g.attributes.color;
      if (item.mat && item.mat.color) tmpCol.copy(item.mat.color); else tmpCol.setRGB(1, 1, 1);
      const mr = tmpCol.r, mg = tmpCol.g, mb = tmpCol.b, cnt = posAttr.count, m = item.relMat;
      for (let v = 0; v + 2 < cnt; v += 3) {
        const i0 = v, i1 = item.flip ? v + 2 : v + 1, i2 = item.flip ? v + 1 : v + 2;
        p0.set(posAttr.getX(i0), posAttr.getY(i0), posAttr.getZ(i0)).applyMatrix4(m);
        p1.set(posAttr.getX(i1), posAttr.getY(i1), posAttr.getZ(i1)).applyMatrix4(m);
        p2.set(posAttr.getX(i2), posAttr.getY(i2), posAttr.getZ(i2)).applyMatrix4(m);
        e1.subVectors(p1, p0); e2.subVectors(p2, p0); nrm.crossVectors(e1, e2);
        const ax = Math.abs(nrm.x), ay = Math.abs(nrm.y), az = Math.abs(nrm.z);
        const triPts = [p0, p1, p2], triIdxs = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
          const vp = triPts[k], vi = triIdxs[k];
          positions[vOff] = vp.x; positions[vOff + 1] = vp.y; positions[vOff + 2] = vp.z;
          if (ay >= ax && ay >= az) { uvs[uOff] = vp.x / uvScaleU; uvs[uOff + 1] = vp.z / uvScaleU; }
          else if (ax >= ay && ax >= az) { uvs[uOff] = vp.z / uvScaleU; uvs[uOff + 1] = (vp.y - baseY) / uvScaleV; }
          else { uvs[uOff] = vp.x / uvScaleU; uvs[uOff + 1] = (vp.y - baseY) / uvScaleV; }
          if (colAttr) { colors[vOff] = colAttr.getX(vi) * mr; colors[vOff + 1] = colAttr.getY(vi) * mg; colors[vOff + 2] = colAttr.getZ(vi) * mb; }
          else { colors[vOff] = mr; colors[vOff + 1] = mg; colors[vOff + 2] = mb; }
          vOff += 3; uOff += 2;
        }
      }
      if (item.owned && typeof item.g.dispose === 'function') item.g.dispose();
    }
    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions.subarray(0, vOff), 3));
    mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.subarray(0, uOff), 2));
    mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors.subarray(0, vOff), 3));
    if (typeof mergedGeo.computeVertexNormals === 'function') mergedGeo.computeVertexNormals();
    if (typeof mergedGeo.computeBoundingSphere === 'function') mergedGeo.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = castShadow; mergedMesh.receiveShadow = receiveShadow;
    if (registerWall && typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) wallMeshes.push(mergedMesh);
    while (rootGrp.children.length > 0) rootGrp.remove(rootGrp.children[0]);
    disposableGeos.forEach(g => { try { if (typeof g.dispose === 'function') g.dispose(); } catch (e) {} });
    rootGrp.add(mergedMesh);
    return rootGrp;
  };

  window.addHerodAshlarWallRun = function (ashlarGrp, trimGrp, opts = {}) {
    if (!ashlarGrp || typeof THREE === 'undefined') return;
    const x0 = Number(opts.x0) || 0, x1 = Number(opts.x1) || 0, z0 = Number(opts.z0) || 0, z1 = Number(opts.z1) || 0;
    const baseY = Number(opts.baseY) || 0, wallH = Math.max(0.4, Number(opts.wallH) || 2.8);
    const color = opts.color || '#f4ead6', trimColor = opts.trimColor || '#dec69c', merlonColor = opts.merlonColor || '#f2e5cb';
    const addPlinth = opts.addPlinth !== false, addCornice = opts.addCornice !== false, addMerlons = opts.addMerlons !== false;
    const merlonStep = Math.max(0.65, Number(opts.merlonStep) || 1.15), merlonW = Number(opts.merlonW) || 0.50, merlonH = Number(opts.merlonH) || 0.44, merlonD = Number(opts.merlonD) || 0.46;
    const pilasterStep = Number(opts.pilasterStep) || 0, pilasterDepth = Number(opts.pilasterDepth) || 0.24, pilasterW = Number(opts.pilasterW) || 0.62;
    const pilasterBothSides = Boolean(opts.pilasterBothSides), pilasterOutSign = (typeof opts.pilasterOutSign === 'number') ? opts.pilasterOutSign : 1;
    const castShadow = opts.castShadow !== false;
    const bw = Math.abs(x1 - x0), bd = Math.abs(z1 - z0), cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, runAlongX = (bw >= bd);
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(bw, wallH, bd), color, cx, baseY + wallH * 0.5, cz, castShadow));
    if (addPlinth) {
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(runAlongX ? bw + 0.04 : bw + 0.14, 0.26, runAlongX ? bd + 0.14 : bd + 0.04), trimColor, cx, baseY + 0.13, cz, castShadow));
    }
    if (addCornice) {
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(runAlongX ? bw + 0.06 : bw + 0.22, 0.24, runAlongX ? bd + 0.22 : bd + 0.06), trimColor, cx, baseY + wallH - 0.10, cz, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(runAlongX ? bw + 0.02 : bw + 0.08, 0.12, runAlongX ? bd + 0.08 : bd + 0.02), color, cx, baseY + wallH + 0.05, cz, castShadow));
    }
    if (addMerlons) {
      const span = runAlongX ? bw : bd, count = Math.max(2, Math.round(span / merlonStep)), margin = Math.min(span * 0.12, 0.42), usable = Math.max(0.2, span - margin * 2), md = Math.min(merlonD, (runAlongX ? bd : bw) * 0.88);
      for (let k = 0; k < count; k++) {
        const t = (count === 1) ? 0.5 : (k / (count - 1)), posAlong = -usable * 0.5 + t * usable;
        ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(runAlongX ? merlonW : md, merlonH, runAlongX ? md : merlonW), merlonColor, runAlongX ? (cx + posAlong) : cx, baseY + wallH + 0.10 + merlonH * 0.5, runAlongX ? cz : (cz + posAlong), false));
      }
    }
    if (pilasterStep > 0) {
      const span = runAlongX ? bw : bd, thick = runAlongX ? bd : bw, pCount = Math.max(1, Math.floor((span - 1.2) / pilasterStep)), pH = Math.max(0.4, wallH - (addCornice ? 0.26 : 0.05));
      const sides = pilasterBothSides ? [-1, 1] : [pilasterOutSign >= 0 ? 1 : -1];
      for (let p = 0; p <= pCount; p++) {
        const frac = (pCount === 0) ? 0.5 : (p / pCount), posAlong = -(span - 1.1) * 0.5 + frac * (span - 1.1);
        sides.forEach(sSign => {
          const outDist = thick * 0.5 + pilasterDepth * 0.35;
          ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(runAlongX ? pilasterW : pilasterDepth, pH, runAlongX ? pilasterDepth : pilasterW), trimColor, runAlongX ? (cx + posAlong) : (cx + sSign * outDist), baseY + pH * 0.5, runAlongX ? (cz + sSign * outDist) : (cz + posAlong), castShadow));
        });
      }
    }
  };

  window.addHerodWatchtower = function (ashlarGrp, trimGrp, opts = {}) {
    if (!ashlarGrp || typeof THREE === 'undefined') return;
    const x = Number(opts.x) || 0, z = Number(opts.z) || 0, baseY = Number(opts.baseY) || 0;
    const width = Number(opts.width) || 2.5, depth = Number(opts.depth) || 2.5, height = Number(opts.height) || 4.2;
    const color = opts.color || '#f4ead6', trimColor = opts.trimColor || '#dec69c', quoinColor = opts.quoinColor || '#e8d7b7', voidColor = opts.voidColor || '#1e140d';
    const addQuoins = opts.addQuoins !== false, addWindows = opts.addWindows !== false;
    const windowFaces = Array.isArray(opts.windowFaces) ? opts.windowFaces : ['N', 'S', 'E', 'W'];
    const merlonsPerSide = Math.max(2, Number(opts.merlonsPerSide) || 3), merlonH = Number(opts.merlonH) || 0.44, castShadow = opts.castShadow !== false;
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width, height, depth), color, x, baseY + height * 0.5, z, castShadow));
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + 0.18, 0.30, depth + 0.18), trimColor, x, baseY + 0.15, z, castShadow));
    if (addQuoins && height > 1.2) {
      const qStep = 0.56, qCount = Math.floor((height - 0.55) / qStep), qH = 0.38;
      for (let q = 0; q < qCount; q++) {
        const qy = baseY + 0.42 + q * qStep, alt = (q % 2 === 0), qwX = alt ? 0.52 : 0.36, qwZ = alt ? 0.36 : 0.52;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(qwX, qH, qwZ), quoinColor, x + sx * (width * 0.5 - qwX * 0.5 + 0.055), qy, z + sz * (depth * 0.5 - qwZ * 0.5 + 0.055), false));
        });
      }
    }
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + 0.24, 0.22, depth + 0.24), trimColor, x, baseY + height - 0.04, z, castShadow));
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + 0.32, 0.16, depth + 0.32), color, x, baseY + height + 0.13, z, castShadow));
    const mW = Math.min(0.46, width * 0.20), topDeckY = baseY + height + 0.21, edgeX = width * 0.5 + 0.12 - mW * 0.5, edgeZ = depth * 0.5 + 0.12 - mW * 0.5, placed = new Set();
    for (let i = 0; i < merlonsPerSide; i++) {
      const fx = -edgeX + (i / (merlonsPerSide - 1)) * (edgeX * 2), fz = -edgeZ + (i / (merlonsPerSide - 1)) * (edgeZ * 2);
      [[fx, -edgeZ], [fx, edgeZ], [-edgeX, fz], [edgeX, fz]].forEach(([mx, mz]) => {
        const key = `${Math.round(mx * 20)},${Math.round(mz * 20)}`;
        if (placed.has(key)) return;
        placed.add(key);
        ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(mW, merlonH, mW), color, x + mx, topDeckY + merlonH * 0.5, z + mz, false));
      });
    }
    if (addWindows && height >= 2.2) {
      const winTarget = trimGrp || ashlarGrp, winY = baseY + height - 0.78, winH = Math.min(0.48, height * 0.16), winW = Math.min(0.24, width * 0.11);
      windowFaces.forEach(face => {
        const isNS = (face === 'N' || face === 'S'), dir = (face === 'N' || face === 'W') ? -1 : 1, sep = isNS ? width * 0.19 : depth * 0.19;
        [-sep, sep].forEach(off => {
          const wx = isNS ? (x + off) : (x + dir * (width * 0.5 + 0.02));
          const wz = isNS ? (z + dir * (depth * 0.5 + 0.02)) : (z + off);
          winTarget.add(createLowPolyMesh(new THREE.BoxGeometry(isNS ? winW : 0.08, winH, isNS ? 0.08 : winW), voidColor, wx, winY, wz, false));
          ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(isNS ? winW + 0.10 : 0.10, 0.08, isNS ? 0.10 : winW + 0.10), trimColor, wx, winY + winH * 0.5 + 0.04, wz, false));
        });
      });
    }
  };

  window.addHerodPortalGate = function (ashlarGrp, trimGrp, opts = {}) {
    if (!ashlarGrp || typeof THREE === 'undefined') return;
    const x = Number(opts.x) || 0, z = Number(opts.z) || 0, baseY = Number(opts.baseY) || 0;
    const openW = Math.max(1.2, Number(opts.openW) || 3.0), openH = Math.max(1.6, Number(opts.openH) || 2.8), thick = Math.max(0.5, Number(opts.thick) || 1.0);
    const axis = opts.axis === 'x' ? 'x' : 'z', color = opts.color || '#f2e6ce', trimColor = opts.trimColor || '#d6bc90';
    const goldAccent = Boolean(opts.goldAccent), goldColor = opts.goldColor || '#eab308', castShadow = opts.castShadow !== false;
    const pierW = Math.max(0.55, Number(opts.pierW) || 0.78), lintelH = 0.62, spanTotal = openW + pierW * 2, pHalf = openW * 0.5 + pierW * 0.5;
    [-1, 1].forEach(s => {
      const px = (axis === 'z') ? (x + s * pHalf) : x, pz = (axis === 'z') ? z : (z + s * pHalf);
      const pw = (axis === 'z') ? pierW : (thick + 0.22), pd = (axis === 'z') ? (thick + 0.22) : pierW;
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(pw, openH, pd), color, px, baseY + openH * 0.5, pz, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(pw + 0.14, 0.24, pd + 0.14), trimColor, px, baseY + 0.12, pz, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(pw + 0.14, 0.20, pd + 0.14), trimColor, px, baseY + openH - 0.10, pz, castShadow));
    });
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry((axis === 'z') ? spanTotal + 0.16 : (thick + 0.28), lintelH, (axis === 'z') ? (thick + 0.28) : spanTotal + 0.16), color, x, baseY + openH + lintelH * 0.5, z, castShadow));
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry((axis === 'z') ? spanTotal + 0.42 : (thick + 0.48), 0.24, (axis === 'z') ? (thick + 0.48) : spanTotal + 0.42), trimColor, x, baseY + openH + lintelH + 0.12, z, castShadow));
    if (goldAccent && trimGrp) {
      trimGrp.add(createLowPolyMesh(new THREE.BoxGeometry((axis === 'z') ? openW + 0.55 : (thick + 0.36), 0.24, (axis === 'z') ? (thick + 0.36) : openW + 0.55), goldColor, x, baseY + openH + lintelH * 0.5, z, false));
    }
  };

  window.addHerodSteppedSanctuaryPortal = function (sanctuaryGrp, trimGrp, opts = {}) {
    if (!sanctuaryGrp || typeof THREE === 'undefined') return;
    const x = Number(opts.x) || 0, z = Number(opts.z) || 0, baseY = Number(opts.baseY) || 0;
    const outerW = Math.max(2.6, Number(opts.outerW) || 4.6), outerH = Math.max(3.6, Number(opts.outerH) || 6.2);
    const faceDir = (typeof opts.faceDir === 'number' && opts.faceDir >= 0) ? 1 : -1;
    const marbleColor = opts.marbleColor || '#faf7f0', shadeColor = opts.shadeColor || '#e8e0d2', voidColor = opts.voidColor || '#17100b', castShadow = opts.castShadow !== false;
    const frameTarget = sanctuaryGrp, voidTarget = trimGrp || sanctuaryGrp;
    const innerW = Math.max(1.4, outerW - 1.32), innerH = Math.max(2.2, outerH - 1.02);
    voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(innerW + 0.10, innerH + 0.08, 0.14), voidColor, x, baseY + (innerH + 0.08) * 0.5, z + faceDir * 0.07, false));
    voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(innerW + 0.16, 0.16, 0.32), '#4e4336', x, baseY + 0.08, z + faceDir * 0.18, false));
    [-innerW * 0.30, innerW * 0.30].forEach(px => {
      voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(0.24, innerH * 0.90, 0.08), '#261c14', x + px, baseY + innerH * 0.45, z + faceDir * 0.13, false));
    });
    const steps = 3;
    for (let s = 0; s < steps; s++) {
      const w = outerW - s * 0.42, h = outerH - s * 0.32, jambW = 0.28, lintelH = 0.36, stepD = 0.24 + (steps - 1 - s) * 0.04;
      const cz = z + faceDir * (0.44 - s * 0.14), col = (s % 2 === 0) ? marbleColor : shadeColor, sideH = Math.max(0.5, h - lintelH);
      [-1, 1].forEach(side => {
        frameTarget.add(createLowPolyMesh(new THREE.BoxGeometry(jambW, sideH, stepD), col, x + side * (w * 0.5 - jambW * 0.5), baseY + sideH * 0.5, cz, castShadow));
      });
      frameTarget.add(createLowPolyMesh(new THREE.BoxGeometry(w, lintelH, stepD), col, x, baseY + sideH + lintelH * 0.5, cz, castShadow));
    }
    frameTarget.add(createLowPolyMesh(new THREE.BoxGeometry(outerW + 0.38, 0.24, 0.40), shadeColor, x, baseY + outerH + 0.12, z + faceDir * 0.48, castShadow));
  };

  window.addHerodOpenStoneGateway = function (ashlarGrp, trimGrp, opts = {}) {
    if (!ashlarGrp || typeof THREE === 'undefined') return;
    const x = Number(opts.x) || 0, z = Number(opts.z) || 0, baseY = Number(opts.baseY) || 0;
    const width = Math.max(0.8, Number(opts.width) || 1.25), height = Math.max(1.2, Number(opts.height) || 1.95), depth = Math.max(0.3, Number(opts.depth) || 0.90);
    const axis = opts.axis === 'z' ? 'z' : 'x', outSign = (typeof opts.outSign === 'number' && opts.outSign < 0) ? -1 : 1, arched = opts.arched !== false;
    const frameColor = opts.frameColor || '#f2e6ce', trimColor = opts.trimColor || '#dec69c', voidColor = opts.voidColor || '#1c140e', castShadow = opts.castShadow !== false;
    const voidTarget = trimGrp || ashlarGrp, jambW = 0.24, lintelH = 0.28, archH = arched ? 0.32 : 0, jambH = Math.max(0.8, height - lintelH);
    if (axis === 'x') {
      const faceX = x + outSign * (depth * 0.5 + 0.04), voidW = Math.max(0.5, width - 0.12), voidRectH = Math.max(0.7, height - lintelH - archH);
      voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, voidRectH, voidW), voidColor, faceX, baseY + voidRectH * 0.5, z, false));
      if (arched) {
        voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, archH * 0.60, voidW * 0.78), voidColor, faceX, baseY + voidRectH + archH * 0.28, z, false));
        voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, archH * 0.45, voidW * 0.48), voidColor, faceX, baseY + voidRectH + archH * 0.66, z, false));
      }
      [-1, 1].forEach(sz => {
        ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.28, jambH, jambW), frameColor, faceX + outSign * 0.04, baseY + jambH * 0.5, z + sz * (width * 0.5 + jambW * 0.42), castShadow));
      });
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.32, lintelH, width + jambW * 2.1), frameColor, faceX + outSign * 0.05, baseY + jambH + lintelH * 0.5, z, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.40, 0.16, width + jambW * 2.5), trimColor, faceX + outSign * 0.07, baseY + jambH + lintelH + 0.08, z, castShadow));
    } else {
      const faceZ = z + outSign * (depth * 0.5 + 0.04), voidW = Math.max(0.5, width - 0.12), voidRectH = Math.max(0.7, height - lintelH - archH);
      voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(voidW, voidRectH, 0.14), voidColor, x, baseY + voidRectH * 0.5, faceZ, false));
      if (arched) {
        voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(voidW * 0.78, archH * 0.60, 0.14), voidColor, x, baseY + voidRectH + archH * 0.28, faceZ, false));
        voidTarget.add(createLowPolyMesh(new THREE.BoxGeometry(voidW * 0.48, archH * 0.45, 0.14), voidColor, x, baseY + voidRectH + archH * 0.66, faceZ, false));
      }
      [-1, 1].forEach(sx => {
        ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(jambW, jambH, 0.28), frameColor, x + sx * (width * 0.5 + jambW * 0.42), baseY + jambH * 0.5, faceZ + outSign * 0.04, castShadow));
      });
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + jambW * 2.1, lintelH, 0.32), frameColor, x, baseY + jambH + lintelH * 0.5, faceZ + outSign * 0.05, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + jambW * 2.5, 0.16, 0.40), trimColor, x, baseY + jambH + lintelH + 0.08, faceZ + outSign * 0.07, castShadow));
    }
  };

  window.addHerodNicanorGatehouse = function (ashlarGrp, trimGrp, opts = {}) {
    if (!ashlarGrp || typeof THREE === 'undefined') return;
    const x = Number(opts.x) || 0, z = Number(opts.z) || 0, baseY = Number(opts.baseY) || 0;
    const width = Math.max(4.6, Number(opts.width) || 6.6), height = Math.max(2.6, Number(opts.height) || 3.55), depth = Math.max(1.0, Number(opts.depth) || 1.55);
    const openW = Math.min(width - 1.4, Math.max(2.0, Number(opts.openW) || 3.4));
    const color = opts.color || '#f4ead6', trimColor = opts.trimColor || '#dec69c', bronzeColor = opts.bronzeColor || '#6b5328', goldColor = opts.goldColor || '#eab308', voidColor = opts.voidColor || '#1b130d';
    const walkableOpen = opts.walkableOpen !== false, castShadow = opts.castShadow !== false, accentTarget = trimGrp || ashlarGrp;
    const entabH = 0.78, openH = Math.max(1.8, height - entabH), flankW = Math.max(0.70, (width - openW) * 0.5), flankCenter = openW * 0.5 + flankW * 0.5, frontZ = z - depth * 0.5;
    [-1, 1].forEach(s => {
      const fx = x + s * flankCenter;
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(flankW, openH, depth), color, fx, baseY + openH * 0.5, z, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(flankW + 0.14, 0.22, depth + 0.14), trimColor, fx, baseY + 0.11, z, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(flankW + 0.14, 0.18, depth + 0.14), trimColor, fx, baseY + openH - 0.09, z, castShadow));
    });
    [-(openW * 0.5 + 0.22), (openW * 0.5 + 0.22), -(width * 0.5 - 0.24), (width * 0.5 - 0.24)].forEach(cx => {
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.42, 0.24, 0.42), trimColor, x + cx, baseY + 0.12, frontZ - 0.10, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.16, 0.19, openH - 0.38, 8), color, x + cx, baseY + 0.24 + (openH - 0.38) * 0.5, frontZ - 0.10, castShadow));
      ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.44, 0.20, 0.44), trimColor, x + cx, baseY + openH - 0.06, frontZ - 0.10, castShadow));
    });
    [-1, 1].forEach(s => {
      const leafX = x + s * (openW * 0.5 - 0.08);
      accentTarget.add(createLowPolyMesh(new THREE.BoxGeometry(0.11, openH - 0.22, depth * 0.72), bronzeColor, leafX, baseY + (openH - 0.22) * 0.5, z, false));
      accentTarget.add(createLowPolyMesh(new THREE.BoxGeometry(0.13, 0.12, depth * 0.68), goldColor, leafX, baseY + openH * 0.52, z, false));
    });
    if (!walkableOpen) {
      accentTarget.add(createLowPolyMesh(new THREE.BoxGeometry(openW - 0.22, openH - 0.10, 0.22), voidColor, x, baseY + (openH - 0.10) * 0.5, z + depth * 0.32, false));
    }
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + 0.12, entabH, depth + 0.12), color, x, baseY + openH + entabH * 0.5, z, castShadow));
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + 0.46, 0.24, depth + 0.40), trimColor, x, baseY + height + 0.10, z, castShadow));
    ashlarGrp.add(createLowPolyMesh(new THREE.BoxGeometry(width + 0.24, 0.14, depth + 0.22), color, x, baseY + height + 0.28, z, castShadow));
  };
})();

// =========================================================================
// [싱글 오픈월드 이식용 1세기 석조 상점 건물 4종 독립 빌더]
// =========================================================================
(function () {
  const SHOP_DEFS = {
    shop_milk:  { order: 1, signSymbol: 'milk',  awningColor: '#38bdf8', awningTrim: '#0284c7', shopkeeperPreset: 'woman',    shopkeeperIdx: 12 },
    shop_fish:  { order: 2, signSymbol: 'fish',  awningColor: '#0284c7', awningTrim: '#0369a1', shopkeeperPreset: 'peter',    shopkeeperIdx: 0 },
    shop_grain: { order: 3, signSymbol: 'grain', awningColor: '#d97706', awningTrim: '#92400e', shopkeeperPreset: 'villager', shopkeeperIdx: 15 },
    shop_cloth: { order: 4, signSymbol: 'cloth', awningColor: '#e11d48', awningTrim: '#9f1239', shopkeeperPreset: 'female_1', shopkeeperIdx: 1 }
  };

  let _rawLimestoneStoneMat = null;
  function _getRawLimestoneStoneMaterial() {
    if (_rawLimestoneStoneMat) return _rawLimestoneStoneMat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const S = 512;
      const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
      const ctx = cv.getContext('2d');
      const bcv = document.createElement('canvas'); bcv.width = S; bcv.height = S;
      const bctx = bcv.getContext('2d');
      const hash = (n) => { const s = Math.sin(n * 127.1 + 73.9) * 43758.5453; return s - Math.floor(s); };
      ctx.fillStyle = '#ece5d6'; ctx.fillRect(0, 0, S, S);
      bctx.fillStyle = 'rgb(150, 150, 150)'; bctx.fillRect(0, 0, S, S);
      for (let p = 0; p < 90; p++) {
        const px = hash(p * 11 + 1) * S, py = hash(p * 17 + 2) * S;
        const rx = 20 + hash(p * 23 + 3) * 44, ry = 10 + hash(p * 29 + 4) * 26, rot = (hash(p * 31 + 5) - 0.5) * 0.5, light = (p % 2 === 0);
        [-S, 0, S].forEach(ox => {
          [-S, 0, S].forEach(oy => {
            if (px + ox < -rx || px + ox > S + rx || py + oy < -ry || py + oy > S + ry) return;
            ctx.save(); ctx.translate(px + ox, py + oy); ctx.rotate(rot);
            ctx.fillStyle = light ? 'rgba(255, 250, 238, 0.16)' : 'rgba(128, 102, 70, 0.13)';
            ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
            bctx.save(); bctx.translate(px + ox, py + oy); bctx.rotate(rot);
            bctx.fillStyle = light ? 'rgba(235, 235, 235, 0.22)' : 'rgba(72, 72, 72, 0.22)';
            bctx.beginPath(); bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); bctx.fill(); bctx.restore();
          });
        });
      }
      for (let g = 0; g < 1800; g++) {
        const gx = hash(g * 13 + 7) * S, gy = hash(g * 19 + 11) * S, gw = 2 + hash(g * 23 + 13) * 7, gh = 1.5 + hash(g * 29 + 17) * 3.2, dark = (g % 3 !== 0);
        ctx.fillStyle = dark ? 'rgba(84, 62, 38, 0.16)' : 'rgba(255, 251, 240, 0.22)'; ctx.fillRect(gx, gy, gw, gh);
        bctx.fillStyle = dark ? 'rgb(88, 88, 88)' : 'rgb(225, 225, 225)'; bctx.fillRect(gx, gy, gw, gh);
      }
      for (let k = 0; k < 220; k++) {
        const kx = hash(k * 37 + 5) * S, ky = hash(k * 41 + 9) * S, kr = 1.4 + hash(k * 43 + 13) * 3.8;
        ctx.fillStyle = 'rgba(74, 54, 32, 0.22)'; ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2); ctx.fill();
        bctx.fillStyle = 'rgb(42, 42, 42)'; bctx.beginPath(); bctx.arc(kx, ky, kr, 0, Math.PI * 2); bctx.fill();
      }
      ctx.strokeStyle = 'rgba(78, 58, 34, 0.18)'; ctx.lineWidth = 1.4;
      bctx.strokeStyle = 'rgb(60, 60, 60)'; bctx.lineWidth = 1.8;
      for (let cr = 0; cr < 28; cr++) {
        let cx0 = hash(cr * 53 + 1) * S, cy0 = hash(cr * 59 + 2) * S;
        ctx.beginPath(); bctx.beginPath(); ctx.moveTo(cx0, cy0); bctx.moveTo(cx0, cy0);
        for (let st = 0; st < 4; st++) { cx0 += 12 + hash(cr * 11 + st * 7) * 18; cy0 += (hash(cr * 13 + st * 9) - 0.5) * 16; ctx.lineTo(cx0, cy0); bctx.lineTo(cx0, cy0); }
        ctx.stroke(); bctx.stroke();
      }
      const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
      tex.userData = Object.assign({}, tex.userData, { _cached: true });
      const bumpTex = new THREE.CanvasTexture(bcv); bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping; bumpTex.needsUpdate = true;
      bumpTex.userData = Object.assign({}, bumpTex.userData, { _cached: true });
      _rawLimestoneStoneMat = new THREE.MeshPhongMaterial({ map: tex, bumpMap: bumpTex, bumpScale: 0.14, vertexColors: true, flatShading: true, shininess: 2, specular: 0x111111 });
    } else {
      _rawLimestoneStoneMat = new THREE.MeshPhongMaterial({ color: '#e6d8be', vertexColors: true, flatShading: true, shininess: 0, specular: 0x000000 });
    }
    _rawLimestoneStoneMat.userData = Object.assign({}, _rawLimestoneStoneMat.userData, { _cached: true });
    return _rawLimestoneStoneMat;
  }

  function _mergeTexturedStoneGroup(rootGrp, mat, opts = {}) {
    if (!rootGrp) return rootGrp;
    const uvScale = opts.uvScale || 1.65, registerWall = Boolean(opts.registerWall), castShadow = opts.castShadow !== false, receiveShadow = opts.receiveShadow !== false;
    const getLocalMat = (obj) => { if (typeof obj.updateMatrix === 'function') { obj.updateMatrix(); if (obj.matrix && obj.matrix.elements) return obj.matrix; } return new THREE.Matrix4(); };
    const getDet3 = (m) => { if (typeof m.determinant === 'function') return m.determinant(); const e = m.elements; return e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]); };
    const items = [], disposableGeos = new Set();
    const walk = (obj, parentMat) => {
      if (!obj || obj.visible === false) return;
      for (let i = 0; i < obj.children.length; i++) {
        const ch = obj.children[i];
        if (!ch || ch.visible === false) continue;
        const relMat = new THREE.Matrix4().multiplyMatrices(parentMat, getLocalMat(ch));
        if (ch.isMesh && ch.geometry) {
          const chMat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
          items.push({ mesh: ch, mat: chMat, relMat });
          if (!(ch.geometry.userData && ch.geometry.userData._cached)) disposableGeos.add(ch.geometry);
        }
        if (ch.children && ch.children.length > 0) walk(ch, relMat);
      }
    };
    walk(rootGrp, new THREE.Matrix4());
    if (items.length === 0) return rootGrp;
    let totalVerts = 0; const prepared = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i], src = it.mesh.geometry;
      const g = (src.index && typeof src.toNonIndexed === 'function') ? src.toNonIndexed() : src;
      const pos = g.attributes && g.attributes.position;
      if (!pos || pos.count < 3) { if (g !== src && typeof g.dispose === 'function') g.dispose(); continue; }
      totalVerts += pos.count;
      const seedVal = (it.mesh.userData && it.mesh.userData.uvSeed !== undefined) ? it.mesh.userData.uvSeed : (i + 1);
      prepared.push({ g, owned: (g !== src), mat: it.mat, relMat: it.relMat, flip: getDet3(it.relMat) < 0, seed: seedVal });
    }
    if (totalVerts < 3) return rootGrp;
    const positions = new Float32Array(totalVerts * 3), uvs = new Float32Array(totalVerts * 2), colors = new Float32Array(totalVerts * 3);
    const tmpCol = new THREE.Color(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
    let vOff = 0, uOff = 0;
    for (let p = 0; p < prepared.length; p++) {
      const item = prepared[p], posAttr = item.g.attributes.position, colAttr = item.g.attributes.color;
      if (item.mat && item.mat.color) tmpCol.copy(item.mat.color); else tmpCol.setRGB(1, 1, 1);
      const mr = tmpCol.r, mg = tmpCol.g, mb = tmpCol.b, cnt = posAttr.count, m = item.relMat;
      const su = Math.abs(Math.sin(item.seed * 12.9898) * 43758.5453) % 1, sv = Math.abs(Math.sin(item.seed * 78.233) * 43758.5453) % 1;
      for (let v = 0; v + 2 < cnt; v += 3) {
        const i0 = v, i1 = item.flip ? v + 2 : v + 1, i2 = item.flip ? v + 1 : v + 2;
        p0.set(posAttr.getX(i0), posAttr.getY(i0), posAttr.getZ(i0)).applyMatrix4(m);
        p1.set(posAttr.getX(i1), posAttr.getY(i1), posAttr.getZ(i1)).applyMatrix4(m);
        p2.set(posAttr.getX(i2), posAttr.getY(i2), posAttr.getZ(i2)).applyMatrix4(m);
        e1.subVectors(p1, p0); e2.subVectors(p2, p0); nrm.crossVectors(e1, e2);
        const ax = Math.abs(nrm.x), ay = Math.abs(nrm.y), az = Math.abs(nrm.z);
        const triPts = [p0, p1, p2], triIdxs = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
          const vp = triPts[k], vi = triIdxs[k];
          positions[vOff] = vp.x; positions[vOff + 1] = vp.y; positions[vOff + 2] = vp.z;
          if (ay >= ax && ay >= az) { uvs[uOff] = vp.x / uvScale + su; uvs[uOff + 1] = vp.z / uvScale + sv; }
          else if (ax >= ay && ax >= az) { uvs[uOff] = vp.z / uvScale + su; uvs[uOff + 1] = vp.y / uvScale + sv; }
          else { uvs[uOff] = vp.x / uvScale + su; uvs[uOff + 1] = vp.y / uvScale + sv; }
          if (colAttr) { colors[vOff] = colAttr.getX(vi) * mr; colors[vOff + 1] = colAttr.getY(vi) * mg; colors[vOff + 2] = colAttr.getZ(vi) * mb; }
          else { colors[vOff] = mr; colors[vOff + 1] = mg; colors[vOff + 2] = mb; }
          vOff += 3; uOff += 2;
        }
      }
      if (item.owned && typeof item.g.dispose === 'function') item.g.dispose();
    }
    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions.subarray(0, vOff), 3));
    mergedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.subarray(0, uOff), 2));
    mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors.subarray(0, vOff), 3));
    if (typeof mergedGeo.computeVertexNormals === 'function') mergedGeo.computeVertexNormals();
    if (typeof mergedGeo.computeBoundingSphere === 'function') mergedGeo.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = castShadow; mergedMesh.receiveShadow = receiveShadow;
    if (registerWall && typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) wallMeshes.push(mergedMesh);
    while (rootGrp.children.length > 0) rootGrp.remove(rootGrp.children[0]);
    disposableGeos.forEach(g => { try { if (typeof g.dispose === 'function') g.dispose(); } catch (e) {} });
    rootGrp.add(mergedMesh);
    return rootGrp;
  }

  function _createRoundedStoneBlockGeo(w, h, d, seed = 1, axis = 'z') {
    if (typeof THREE === 'undefined' || typeof THREE.Shape !== 'function' || typeof THREE.ExtrudeGeometry !== 'function') return new THREE.BoxGeometry(w, h, d);
    const faceW = (axis === 'x') ? d : w, faceH = h, extrudeD = (axis === 'x') ? w : d;
    const bevS = Math.min(0.048, faceW * 0.16, faceH * 0.18), bevT = Math.min(0.052, extrudeD * 0.24);
    const innerW = Math.max(0.04, faceW - bevS * 2), innerH = Math.max(0.04, faceH - bevS * 2), coreD = Math.max(0.03, extrudeD - bevT * 2);
    const r = Math.min(innerW, innerH) * 0.24, hw = innerW * 0.5, hh = innerH * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh); shape.lineTo(hw - r, -hh); shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r); shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh); shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r); shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: coreD, bevelEnabled: true, bevelThickness: bevT, bevelSize: bevS, bevelSegments: 1, curveSegments: 2 });
    geo.translate(0, 0, -coreD * 0.5);
    if (axis === 'x') geo.rotateY(Math.PI * 0.5);
    const posAttr = geo.attributes && geo.attributes.position;
    if (posAttr) {
      const jAmt = Math.min(0.013, faceW * 0.032, faceH * 0.038, extrudeD * 0.045);
      const hashV = (vx, vy, vz, ch) => {
        const n = Math.round(vx * 80) * 374761393 + Math.round(vy * 80) * 668265263 + Math.round(vz * 80) * 2147483647 + seed * 91 + ch * 131;
        const s = Math.sin(n * 0.0017) * 43758.5453; return (s - Math.floor(s)) - 0.5;
      };
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i), vy = posAttr.getY(i), vz = posAttr.getZ(i);
        posAttr.setXYZ(i, vx + hashV(vx, vy, vz, 1) * jAmt, vy + hashV(vx, vy, vz, 2) * jAmt, vz + hashV(vx, vy, vz, 3) * jAmt);
      }
      posAttr.needsUpdate = true;
    }
    if (typeof geo.computeVertexNormals === 'function') geo.computeVertexNormals();
    return geo;
  }

  function _buildTexturedStoneBrickShell(stoneGrp, w, h, d, baseY, seed, opts = {}) {
    const stonePalette = ['#f1e2c6', '#e4cfa8', '#d7bc8e', '#cbb082', '#ebd9b8', '#c1a272', '#dfcba3'];
    const mortarCol = '#9b886c', offsetX = opts.offsetX || 0, offsetZ = opts.offsetZ || 0;
    const hash = (n) => { const s = Math.sin(n * 79.3 + seed * 17.1) * 43758.5453; return s - Math.floor(s); };
    const mkCore = (bw, bh, bd, col, x, y, z, sd) => { const m = createLowPolyMesh(new THREE.BoxGeometry(bw, bh, bd), col, x, y, z, true); m.userData.uvSeed = sd; return m; };
    const mkStone = (bw, bh, bd, col, x, y, z, sd, rotZ = 0, axis = 'z') => {
      const m = createLowPolyMesh(_createRoundedStoneBlockGeo(bw, bh, bd, sd, axis), col, x, y, z, true);
      if (rotZ) m.rotation.z = rotZ;
      m.userData.uvSeed = sd;
      return m;
    };
    if (opts.openFront) {
      stoneGrp.add(
        mkCore(w - 0.16, h, 0.36, mortarCol, offsetX, baseY + h * 0.5, offsetZ - d * 0.5 + 0.28, seed + 1),
        mkCore(0.36, h, d - 0.16, mortarCol, offsetX - w * 0.5 + 0.28, baseY + h * 0.5, offsetZ, seed + 2),
        mkCore(0.36, h, d - 0.16, mortarCol, offsetX + w * 0.5 - 0.28, baseY + h * 0.5, offsetZ, seed + 3),
        mkCore(1.12, h, 0.42, mortarCol, offsetX - 2.55, baseY + h * 0.5, offsetZ + d * 0.5 - 0.32, seed + 4),
        mkCore(1.12, h, 0.42, mortarCol, offsetX + 2.55, baseY + h * 0.5, offsetZ + d * 0.5 - 0.32, seed + 5),
        mkCore(3.84, Math.max(0.4, h - 2.68), 0.42, mortarCol, offsetX, baseY + 2.68 + Math.max(0.4, h - 2.68) * 0.5, offsetZ + d * 0.5 - 0.32, seed + 6)
      );
    } else {
      stoneGrp.add(mkCore(w - 0.18, h, d - 0.18, mortarCol, offsetX, baseY + h * 0.5, offsetZ, seed + 1));
    }
    const numCourses = Math.max(4, Math.round(h / 0.48)), rawH = []; let rawSum = 0;
    for (let r = 0; r < numCourses; r++) { const rh = 0.40 + hash(seed + r * 23) * 0.18; rawH.push(rh); rawSum += rh; }
    const courseHeights = rawH.map(v => (v / rawSum) * h), courseBottoms = [0];
    for (let r = 0; r < numCourses; r++) courseBottoms.push(courseBottoms[r] + courseHeights[r]);
    const isCutout = (lx, ly, isZFace, sideSign) => {
      if (!(isZFace && sideSign === 1)) return false;
      if (opts.openFront && Math.abs(lx) < 1.94 && ly < 2.66) return true;
      if (opts.winCutout && Math.abs(lx - opts.winCutout.x) < 0.52 && Math.abs(ly - opts.winCutout.y) < 0.54) return true;
      return false;
    };
    const layFace = (spanLen, fixedHalf, isZFace, sideSign) => {
      const fAxis = isZFace ? 'z' : 'x';
      for (let row = 0; row < numCourses; row++) {
        const ch = courseHeights[row], cyRel = courseBottoms[row] + ch * 0.5, cy = baseY + cyRel, stagger = (row % 2 === 1) ? 0.34 : 0.0;
        let cursor = -spanLen * 0.5, colIdx = 0;
        if (stagger > 0.05) {
          const bw0 = 0.68 + hash(seed + row * 19 + sideSign) * 0.24, bc0 = cursor + bw0 * 0.5;
          cursor += bw0 + 0.025;
          if (!isCutout(bc0, cyRel, isZFace, sideSign)) {
            const s0 = seed + row * 37 + (isZFace ? 11 : 29) + sideSign * 7, bd0 = 0.24 + hash(s0 + 1) * 0.08, col0 = stonePalette[Math.floor(hash(s0 + 2) * stonePalette.length) % stonePalette.length], surf0 = fixedHalf - bd0 * 0.18;
            stoneGrp.add(mkStone(isZFace ? bw0 : bd0, ch * 0.92, isZFace ? bd0 : bw0, col0, offsetX + (isZFace ? bc0 : sideSign * surf0), cy, offsetZ + (isZFace ? sideSign * surf0 : bc0), s0, isZFace ? (hash(s0 + 3) - 0.5) * 0.035 : 0, fAxis));
          }
        }
        while (cursor < spanLen * 0.5 - 0.14) {
          const s = seed + row * 61 + colIdx * 17 + (isZFace ? 100 : 400) + sideSign * 23, remain = spanLen * 0.5 - cursor;
          const rawW = (colIdx === 0 || remain < 1.15) ? (0.64 + hash(s) * 0.34) : (0.48 + hash(s) * 0.64);
          const bw = (remain < 1.05) ? remain : Math.min(rawW, remain - 0.03), bc = cursor + bw * 0.5;
          cursor += bw + 0.025; colIdx++;
          if (bw < 0.22 || isCutout(bc, cyRel, isZFace, sideSign)) continue;
          if (ch >= 0.45 && bw >= 0.58 && hash(s + 11) < 0.22) {
            const rSplit = 0.45 + hash(s + 12) * 0.12, hTop = ch * (1 - rSplit) * 0.90, hBot = ch * rSplit * 0.90;
            [{ yOff: (ch * rSplit) * 0.5, bh: hTop, subS: s * 3 + 1 }, { yOff: -(ch * (1 - rSplit)) * 0.5, bh: hBot, subS: s * 3 + 2 }].forEach(sub => {
              const bd = 0.22 + hash(sub.subS) * 0.09, bCol = stonePalette[Math.floor(hash(sub.subS + 5) * stonePalette.length) % stonePalette.length], surf = fixedHalf - bd * 0.18;
              stoneGrp.add(mkStone(isZFace ? bw : bd, sub.bh, isZFace ? bd : bw, bCol, offsetX + (isZFace ? bc : sideSign * surf), cy + sub.yOff + (hash(sub.subS + 7) - 0.5) * 0.015, offsetZ + (isZFace ? sideSign * surf : bc), sub.subS, isZFace ? (hash(sub.subS + 9) - 0.5) * 0.04 : 0, fAxis));
            });
          } else {
            const bd = 0.22 + hash(s + 4) * 0.10, bCol = stonePalette[Math.floor(hash(s + 5) * stonePalette.length) % stonePalette.length], surf = fixedHalf - bd * 0.18;
            stoneGrp.add(mkStone(isZFace ? bw : bd, ch * (0.89 + hash(s + 6) * 0.09), isZFace ? bd : bw, bCol, offsetX + (isZFace ? bc : sideSign * surf), cy + (hash(s + 7) - 0.5) * 0.018, offsetZ + (isZFace ? sideSign * surf : bc), s, isZFace ? (hash(s + 8) - 0.5) * 0.04 : 0, fAxis));
          }
        }
      }
    };
    layFace(w, d * 0.5, true, 1); layFace(w, d * 0.5, true, -1);
    if (!opts.skipLeft) layFace(d, w * 0.5, false, -1);
    if (!opts.skipRight) layFace(d, w * 0.5, false, 1);
    if (!opts.skipParapet) {
      const pz = offsetZ + d * 0.5 - 0.17;
      for (let pr = 0; pr < 2; pr++) {
        let pxCur = -w * 0.5, pc = 0; const py = baseY + h + 0.14 + pr * 0.28;
        while (pxCur < w * 0.5 - 0.12) {
          const ps = seed + 500 + pr * 41 + pc * 13, rem = w * 0.5 - pxCur, pw = (rem < 1.1) ? rem : Math.min(0.68 + hash(ps) * 0.45, rem - 0.03);
          const pCol = stonePalette[Math.floor(hash(ps + 3) * stonePalette.length) % stonePalette.length];
          stoneGrp.add(mkStone(pw, 0.26, 0.34 + (hash(ps + 4) - 0.5) * 0.04, pCol, offsetX + pxCur + pw * 0.5, py, pz, ps, (hash(ps + 5) - 0.5) * 0.03, 'z'));
          pxCur += pw + 0.025; pc++;
        }
      }
    }
  }

  const _burlapMatCache = {};
  function _getBurlapAwningMaterial(tone = 0) {
    const key = Math.abs(tone) % 4;
    if (_burlapMatCache[key]) return _burlapMatCache[key];
    const tones = [
      { base: '#dfd0b4', warp: '#cbb692', weft: '#ece1cb' },
      { base: '#d6c19d', warp: '#bfa47a', weft: '#e4d4b7' },
      { base: '#e5d8bf', warp: '#cfbe9d', weft: '#f2e8d4' },
      { base: '#cbb088', warp: '#b29368', weft: '#dcc6a2' }
    ];
    const t = tones[key]; let mat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = t.base; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 8) { ctx.fillStyle = (i % 16 === 0) ? t.warp : t.weft; ctx.globalAlpha = 0.34; ctx.fillRect(i, 0, 3, 256); ctx.fillRect(0, i, 256, 3); }
      ctx.globalAlpha = 1.0;
      const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2); tex.needsUpdate = true;
      tex.userData = Object.assign({}, tex.userData, { _cached: true });
      mat = new THREE.MeshPhongMaterial({ map: tex, side: THREE.DoubleSide, flatShading: true, shininess: 0, specular: 0x000000 });
    } else {
      mat = new THREE.MeshPhongMaterial({ color: t.base, side: THREE.DoubleSide, flatShading: true, shininess: 0 });
    }
    mat.userData = Object.assign({}, mat.userData, { _cached: true });
    _burlapMatCache[key] = mat;
    return mat;
  }

  function _createDrapedCanopyMesh(w, d, mat, seed = 1, sagAmt = 0.12) {
    const geo = new THREE.PlaneGeometry(w, d, 6, 4); geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i), nx = vx / (w * 0.5), nz = vz / (d * 0.5);
      pos.setY(i, -((1 - Math.abs(nx) * 0.45) * (1 - nz * nz * 0.55) * sagAmt) + Math.sin(vx * 2.4 + vz * 1.9 + seed) * 0.025);
    }
    const nonIdx = geo.toNonIndexed(); nonIdx.computeVertexNormals(); geo.dispose();
    const m = new THREE.Mesh(nonIdx, mat); m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  const _emblemTexCache = {};
  function _drawShopEmblemTexture(symbolKey) {
    const key = String(symbolKey || 'milk');
    if (_emblemTexCache[key]) return _emblemTexCache[key];
    if (typeof document === 'undefined' || typeof THREE === 'undefined' || typeof THREE.CanvasTexture !== 'function') return null;
    try {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#6f4320'; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#855228'; ctx.fillRect(10, 10, 236, 236);
      ctx.strokeStyle = '#4a2a11'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 240, 240);
      ctx.strokeStyle = 'rgba(60, 32, 12, 0.35)'; ctx.lineWidth = 3;
      [68, 128, 188].forEach(y => { ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(244, y); ctx.stroke(); });
      [[24, 24], [232, 24], [24, 232], [232, 232]].forEach(([nx, ny]) => { ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(nx, ny, 7, 0, Math.PI * 2); ctx.fill(); });
      ctx.save(); ctx.translate(128, 128);
      if (key === 'milk') {
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(0, 26, 48, 56, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-22, -62, 44, 52); ctx.beginPath(); ctx.ellipse(0, -64, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(38, -22, 22, -1.2, 1.3); ctx.stroke();
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(-44, -18, 12, 0, Math.PI * 2); ctx.fill();
      } else if (key === 'fish') {
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(64, 0); ctx.quadraticCurveTo(10, -52, -52, -12);
        ctx.lineTo(-82, -38); ctx.lineTo(-74, 0); ctx.lineTo(-82, 38); ctx.lineTo(-52, 12); ctx.quadraticCurveTo(10, 52, 64, 0); ctx.fill();
        ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.ellipse(10, 12, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(34, -8, 7, 0, Math.PI * 2); ctx.fill();
      } else if (key === 'grain') {
        [-0.35, 0.35].forEach(ang => {
          ctx.save(); ctx.rotate(ang); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(0, -64); ctx.stroke();
          ctx.fillStyle = '#facc15';
          for (let i = -4; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(-14, i * 15, 12, 6, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(14, i * 15, 12, 6, 0.5, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore();
        });
        ctx.fillStyle = '#b45309'; ctx.fillRect(-20, 32, 40, 12);
      } else {
        ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-66, -24); ctx.lineTo(-28, -56); ctx.lineTo(28, -56); ctx.lineTo(66, -24);
        ctx.lineTo(48, 8); ctx.lineTo(32, -4); ctx.lineTo(32, 68); ctx.lineTo(-32, 68); ctx.lineTo(-32, -4); ctx.lineTo(-48, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.fillRect(-32, 16, 64, 14);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(-10, -56, 20, 12);
      }
      ctx.restore();
      const tex = new THREE.CanvasTexture(cv); tex.needsUpdate = true;
      tex.userData = Object.assign({}, tex.userData, { _cached: true });
      _emblemTexCache[key] = tex;
      return tex;
    } catch (e) { return null; }
  }

  function _createWallEmblemPlaque(symbolKey) {
    const pg = new THREE.Group();
    const frame = createLowPolyMesh(new THREE.BoxGeometry(1.04, 1.04, 0.06), '#5c3114', 0, 0, -0.02, false);
    const tex = _drawShopEmblemTexture(symbolKey);
    const mat = tex ? new THREE.MeshPhongMaterial({ map: tex, flatShading: true, shininess: 0 }) : new THREE.MeshPhongMaterial({ color: 0x855228, flatShading: true });
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.08), mat); face.castShadow = true;
    pg.add(frame, face);
    return pg;
  }

  function _buildAndRegisterShopLadder(targetGroup, opts) {
    const woodCol = opts.woodCol || '#6b4226', rungCol = opts.rungCol || '#7c4722', railSpan = 0.28;
    const localBottomY = Number(opts.localBottomY) || 0, localTopY = Number(opts.localTopY) || 4.0, height = Math.max(1.2, localTopY - localBottomY);
    const totalH = height + 0.36, uLx = 0, uLz = 1, rLx = -1, rLz = 0, wallLx = Number(opts.localX) || 0, wallLz = Number(opts.localZ) || 0;
    const railOffset = Number(opts.railOffset) || 0.22, railBaseX = wallLx + uLx * railOffset, railBaseZ = wallLz + uLz * railOffset, railMidY = localBottomY + totalH * 0.5;
    const lGrp = new THREE.Group();
    [-railSpan, railSpan].forEach(rs => {
      lGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.048, 0.054, totalH, 5), woodCol, railBaseX + rLx * rs, railMidY, railBaseZ + rLz * rs, false));
    });
    [localBottomY + 0.45, localTopY - 0.18].forEach(ty => {
      [-railSpan, railSpan].forEach(rs => {
        const tie = createLowPolyMesh(new THREE.CylinderGeometry(0.028, 0.028, Math.max(0.18, railOffset + 0.08), 5), woodCol, wallLx + rLx * rs, ty, wallLz + railOffset * 0.5, false);
        tie.rotation.set(Math.PI * 0.5, 0, 0);
        lGrp.add(tie);
      });
    });
    const rungCount = Math.max(3, Math.floor((height - 0.28) / 0.48)), actualStep = (height - 0.24) / Math.max(1, rungCount);
    for (let r = 0; r <= rungCount; r++) {
      const ry = localBottomY + 0.34 + r * actualStep;
      if (ry > localTopY + 0.12) break;
      const rung = createLowPolyMesh(new THREE.CylinderGeometry(0.034, 0.034, railSpan * 2 + 0.08, 5), rungCol, railBaseX, ry, railBaseZ, false);
      rung.rotation.set(0, 0, -Math.PI * 0.5);
      lGrp.add(rung);
    }
    targetGroup.add(lGrp);

    const yaw = Number(opts.yaw) || 0, ox = Number(opts.originX) || 0, oy = Number(opts.originY) || 0, oz = Number(opts.originZ) || 0;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const toWX = (lx, lz) => ox + lx * cosY + lz * sinY, toWZ = (lx, lz) => oz - lx * sinY + lz * cosY;
    const normalX = uLx * cosY + uLz * sinY, normalZ = -uLx * sinY + uLz * cosY;
    const wallX = toWX(wallLx, wallLz), wallZ = toWZ(wallLx, wallLz);
    const rec = {
      id: String(opts.id), kind: 'attic', x: wallX + normalX * 0.36, z: wallZ + normalZ * 0.36, wallX, wallZ, normalX, normalZ,
      facingYaw: Math.atan2(-normalX, -normalZ), bottomY: oy + localBottomY, topY: oy + localTopY,
      dismountX: wallX - normalX * 0.85, dismountZ: wallZ - normalZ * 0.85,
      bottomExitX: wallX + normalX * 0.72, bottomExitZ: wallZ + normalZ * 0.72, halfWidth: 0.75
    };
    if (!Array.isArray(window.miracleClimbableLadders)) window.miracleClimbableLadders = [];
    window.miracleClimbableLadders.push(rec);
    return rec;
  }

  window.createFirstCenturyStoneShopBuilding = function (shopId, opts = {}) {
    const proj = SHOP_DEFS[shopId];
    if (!proj) return null;
    const sx = Number(opts.x) || 0, sz = Number(opts.z) || 0, yaw = Number(opts.yaw) || 0;
    const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sx, sz) : 0.25;
    const root = new THREE.Group();
    root.position.set(sx, sy, sz); root.rotation.y = yaw;
    if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);

    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const localBoxToWorldPlat = (lxMin, lxMax, lzMin, lzMax, extra = {}) => {
      const pts = [[lxMin, lzMin], [lxMax, lzMin], [lxMin, lzMax], [lxMax, lzMax]].map(([lx, lz]) => ({ wx: sx + lx * cosY + lz * sinY, wz: sz - lx * sinY + lz * cosY }));
      return Object.assign({ minX: Math.min(...pts.map(p => p.wx)), maxX: Math.max(...pts.map(p => p.wx)), minZ: Math.min(...pts.map(p => p.wz)), maxZ: Math.max(...pts.map(p => p.wz)) }, extra);
    };
    const pushShopPlat = (pObj) => { if (typeof platforms !== 'undefined' && Array.isArray(platforms)) platforms.push(pObj); };
    const mkOrg = (bw, bh, bd, col, x, y, z, sd, cast = true) => createLowPolyMesh((typeof createOrganicBoxGeo === 'function') ? createOrganicBoxGeo(bw, bh, bd, sd, 0.045, 0.96, 1) : new THREE.BoxGeometry(bw, bh, bd), col, x, y, z, cast);
    const mkStoneUnit = (bw, bh, bd, col, x, y, z, sd) => { const m = createLowPolyMesh(_createRoundedStoneBlockGeo(bw, bh, bd, sd, 'z'), col, x, y, z, true); m.userData.uvSeed = sd; return m; };

    const woodCol = '#6b4226', woodMid = '#854d0e', stoneTrim = '#cbb591';
    const w = 6.4, h = 4.1, d = 5.0, floorY = 0.24, skipSides = Boolean(opts.skipSideWalls);
    const staticShop = new THREE.Group(), stoneShopGrp = new THREE.Group();

    stoneShopGrp.add(mkStoneUnit(w + 0.16, floorY + 0.08, d + 0.16, '#cbb48e', 0, (floorY + 0.08) * 0.5 - 0.04, 0, 400 + proj.order));
    [[-w * 0.5 + 0.37, -d * 0.5 + 0.37], [w * 0.5 - 0.37, -d * 0.5 + 0.37], [-w * 0.5 + 0.37, d * 0.5 - 0.37], [w * 0.5 - 0.37, d * 0.5 - 0.37]].forEach(([px, pz], ci) => {
      for (let b = 0; b < 4; b++) stoneShopGrp.add(mkStoneUnit(0.76, 0.44, 0.76, b % 2 === 0 ? '#e6d3b1' : '#d2b68a', px, floorY + 0.22 + b * 0.44, pz, 405 + proj.order * 13 + ci * 7 + b));
    });
    staticShop.add(mkOrg(3.4, 0.92, 0.78, '#7c4722', 0, floorY + 0.46, 1.85, 405 + proj.order * 20));

    _buildTexturedStoneBrickShell(stoneShopGrp, w, h, d, floorY, 410 + proj.order * 37, { openFront: true, skipLeft: skipSides, skipRight: skipSides });
    stoneShopGrp.add(mkStoneUnit(w + 0.08, 0.26, d + 0.08, '#decba8', 0, floorY + h - 0.05, 0, 440 + proj.order));
    staticShop.add(
      mkOrg(4.25, 0.28, 0.72, '#5c3114', 0, floorY + 2.66, d * 0.5 - 0.31, 441),
      mkOrg(w + 0.08, 0.16, 0.20, stoneTrim, 0, floorY + h + 0.62, d * 0.5 - 0.14, 442, false)
    );
    [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75].forEach(rx => { staticShop.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, 0.14, 0.46), woodCol, rx, floorY + h - 0.06, d * 0.5 + 0.16, false)); });
    staticShop.add(mkOrg(5.3, 0.08, 3.9, '#4a2b13', 0, floorY + 0.04, -0.1, 444, false), mkOrg(3.6, 2.2, 0.08, '#3d220e', 0, floorY + 1.15, -1.85, 445, false));
    [floorY + 0.85, floorY + 1.48, floorY + 2.08].forEach((sY, si) => { staticShop.add(mkOrg(3.45, 0.09, 0.48, woodMid, 0, sY, -1.62, 446 + si, false)); });
    [-1.65, 1.65].forEach(sxPos => { staticShop.add(mkOrg(0.12, 2.25, 0.46, '#5c3114', sxPos, floorY + 1.15, -1.62, 449, false)); });
    staticShop.add(mkOrg(3.65, 0.13, 0.90, '#9a5b25', 0, floorY + 0.96, 1.85, 452));

    pushShopPlat(localBoxToWorldPlat(-w * 0.5 - 0.08, w * 0.5 + 0.08, -d * 0.5, d * 0.5, { topY: sy + floorY + h + 0.06 }));
    pushShopPlat(localBoxToWorldPlat(-w * 0.5, w * 0.5, d * 0.5 - 0.34, d * 0.5, { topY: sy + floorY + h + 0.78, passUnderY: sy + floorY + h - 0.55, wallOnly: true }));

    const uW = w * 0.92, uH = 2.70, uD = d * 0.54, uZ = -d * 0.5 + uD * 0.5 + 0.08;
    _buildTexturedStoneBrickShell(stoneShopGrp, uW, uH, uD, floorY + h + 0.08, 495 + proj.order * 19, { offsetZ: uZ, skipParapet: true, winCutout: { x: 1.0, y: 1.38 } });
    stoneShopGrp.add(mkStoneUnit(uW + 0.14, 0.22, uD + 0.14, '#decba8', 0, floorY + h + uH + 0.16, uZ, 497 + proj.order));
    [-2.2, -1.1, 0, 1.1, 2.2].forEach(rx => { staticShop.add(createLowPolyMesh(new THREE.BoxGeometry(0.12, 0.12, 0.40), woodCol, rx, floorY + h + uH + 0.10, uZ + uD * 0.5 + 0.12, false)); });
    if (typeof createOrganicWindowGroup === 'function') {
      const uw = createOrganicWindowGroup(0.86, 0.98, '#cfa876', stoneTrim, '#23170f', 498 + proj.order);
      uw.position.set(1.0, floorY + h + 1.38, uZ + uD * 0.5 + 0.05);
      staticShop.add(uw);
    }
    staticShop.add(mkOrg(1.5, 0.05, 1.2, '#b91c1c', -1.5, floorY + h + 0.12, 1.3, 499 + proj.order, false));
    pushShopPlat(localBoxToWorldPlat(-uW * 0.5 - 0.10, uW * 0.5 + 0.10, uZ - uD * 0.5 - 0.08, uZ + uD * 0.5 + 0.08, { topY: sy + floorY + h + uH + 0.24, passUnderY: sy + floorY + h - 0.55 }));
    _buildAndRegisterShopLadder(staticShop, { id: `sp_${shopId}_attic_ladder`, originX: sx, originY: sy, originZ: sz, yaw, localX: -1.65, localZ: uZ + uD * 0.5, localBottomY: floorY + h + 0.06, localTopY: floorY + h + uH + 0.24, railOffset: 0.22, woodCol, rungCol: '#7c4722' });

    const canopyMesh = _createDrapedCanopyMesh(6.0, 2.10, _getBurlapAwningMaterial(proj.order || 0), 420 + proj.order, 0.10);
    canopyMesh.position.set(0, floorY + 2.86, d * 0.5 + 0.94); canopyMesh.rotation.x = 0.24;
    root.add(canopyMesh);
    if (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) wallMeshes.push(canopyMesh);

    staticShop.add(mkOrg(6.1, 0.16, 0.18, '#5c3114', 0, floorY + 3.08, d * 0.5 + 0.02, 439));
    const poleH = floorY + 2.66;
    [-2.72, 2.72].forEach(px => {
      staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.085, 0.105, poleH, 6), woodCol, px, poleH * 0.5 - 0.06, d * 0.5 + 1.92, true));
      const corbel = createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 5), woodCol, px, floorY + 2.58, d * 0.5 + 0.36, false); corbel.rotation.x = Math.PI * 0.24; staticShop.add(corbel);
    });
    [-2.7, -0.9, 0.9, 2.7].forEach(rx => { const raf = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.065, 2.18, 5), woodCol, rx, floorY + 2.81, d * 0.5 + 0.92, false); raf.rotation.x = Math.PI * 0.5 + 0.24; staticShop.add(raf); });
    const frontTie = createLowPolyMesh(new THREE.CylinderGeometry(0.065, 0.075, 5.9, 5), woodCol, 0, floorY + 2.52, d * 0.5 + 1.92, false); frontTie.rotation.z = Math.PI * 0.5; staticShop.add(frontTie);

    pushShopPlat(localBoxToWorldPlat(-2.95, 2.95, d * 0.5 + 0.05, d * 0.5 + 2.05, { topY: sy + floorY + 2.66, passUnderY: sy + floorY + 2.00 }));

    const addChest = (lx, ly, lz, open, scale, seed, extra = {}) => {
      if (typeof window.createAncientWoodenChestGroup !== 'function') return;
      const ch = window.createAncientWoodenChestGroup({ open, scale, seed });
      ch.position.set(lx, ly, lz);
      staticShop.add(ch);
      const chH = (ch.userData && ch.userData._ancientChest ? ch.userData._ancientChest.height : 0.84 * scale);
      const halfW = ((ch.userData && ch.userData._ancientChest ? ch.userData._ancientChest.width : 1.18 * scale) * 0.5) + 0.08;
      const halfD = ((ch.userData && ch.userData._ancientChest ? ch.userData._ancientChest.depth : 0.78 * scale) * 0.5) + 0.08;
      pushShopPlat(localBoxToWorldPlat(lx - halfW, lx + halfW, lz - halfD, lz + halfD, Object.assign({ topY: sy + ly + chH + 0.02 }, extra)));
    };
    addChest(2.15, 0, d * 0.5 + 1.62, false, 1.0, 610 + proj.order * 11);
    addChest(2.18, 0, d * 0.5 + 0.68, true, 0.96, 615 + proj.order * 11);
    addChest(2.05, floorY + h + 0.06, uZ + uD * 0.5 + 0.52, false, 1.0, 620 + proj.order * 11, { passUnderY: sy + floorY + h - 0.55 });

    staticShop.add(
      mkOrg(1.55, 0.04, 0.48, proj.awningColor || '#b91c1c', 0, floorY + 1.03, 2.00, 460, false),
      mkOrg(1.55, 0.55, 0.05, proj.awningTrim || '#92400e', 0, floorY + 0.72, 2.26, 461, false),
      mkOrg(1.40, 0.10, 0.80, woodMid, -1.98, floorY + 0.68, d * 0.5 + 0.74, 462),
      createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 5), woodCol, -2.52, floorY + 0.34, d * 0.5 + 0.44, false),
      createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 5), woodCol, -1.44, floorY + 0.34, d * 0.5 + 0.44, false),
      createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 5), woodCol, -2.52, floorY + 0.34, d * 0.5 + 1.04, false),
      createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 5), woodCol, -1.44, floorY + 0.34, d * 0.5 + 1.04, false)
    );
    if (typeof createBuildingAmphoraProp === 'function') {
      const jarR = createBuildingAmphoraProp(1.05, '#c26533', '#8f471e'); jarR.position.set(1.38, floorY, d * 0.5 + 0.42);
      const jarL = createBuildingAmphoraProp(0.82, '#b86232', '#7c3a18'); jarL.position.set(-2.35, floorY, d * 0.5 + 1.46);
      staticShop.add(jarR, jarL);
    }
    [-1.15, -0.42, 0.38, 1.12].forEach((sX, si) => {
      staticShop.add(
        createLowPolyMesh(new THREE.CylinderGeometry(0.13, 0.16, 0.34, 6), si % 2 === 0 ? '#c26533' : '#d6b68c', sX, floorY + 1.07, -1.60, false),
        createLowPolyMesh(new THREE.IcosahedronGeometry(0.18, 0), si % 2 === 0 ? '#b86232' : '#e5cfa7', sX * 0.9, floorY + 1.72, -1.60, false),
        createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.10, 0.26, 6), '#9a4f25', -sX, floorY + 2.26, -1.60, false)
      );
    });

    if (shopId === 'shop_milk') {
      [-1.0, -0.35, 0.30].forEach((jx, ji) => {
        staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.21, 0.42, 7), '#f8fafc', jx, floorY + 1.24, 1.85, false));
        staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 8), '#fde047', 1.0 + ji * 0.04, floorY + 1.10 + ji * 0.15, 1.85, false));
      });
      staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.22, 7), '#c48334', -1.98, floorY + 0.84, d * 0.5 + 0.74, false), createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 7), '#fef08a', -1.98, floorY + 0.96, d * 0.5 + 0.74, false));
    } else if (shopId === 'shop_fish') {
      staticShop.add(mkOrg(2.6, 0.20, 0.72, '#38bdf8', -0.1, floorY + 1.12, 1.85, 470, false));
      for (let fi = 0; fi < 5; fi++) {
        const fishMesh = (typeof window.createLowPolyFishMesh === 'function')
          ? window.createLowPolyFishMesh(fi % 2 === 0 ? '#38bdf8' : '#93c5fd', 0.52, fi)
          : createLowPolyMesh(new THREE.DodecahedronGeometry(0.16, 0), '#60a5fa', 0, 0, 0, false);
        fishMesh.position.set(-1.15 + fi * 0.54, floorY + 1.30, 1.82 + (fi % 2) * 0.12); fishMesh.rotation.y = fi * 0.5;
        root.add(fishMesh);
      }
      staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 7), '#b45309', -1.98, floorY + 0.85, d * 0.5 + 0.74, false), createLowPolyMesh(new THREE.DodecahedronGeometry(0.22, 0), '#d6c19d', -2.25, floorY + 1.85, d * 0.5 + 1.75, false));
    } else if (shopId === 'shop_grain') {
      [-1.1, -0.35, 0.4].forEach((gx, gi) => { const sack = createLowPolyMesh(new THREE.IcosahedronGeometry(0.28, 0), gi % 2 === 0 ? '#eab308' : '#d6bc90', gx, floorY + 1.22, 1.85, false); sack.scale.set(1.0, 0.85, 1.0); staticShop.add(sack); });
      for (let bi = 0; bi < 3; bi++) { const bread = createLowPolyMesh(new THREE.DodecahedronGeometry(0.20, 0), '#d97706', 1.1 + (bi - 1) * 0.24, floorY + 1.14, 1.85, false); bread.scale.set(1.1, 0.55, 1.3); staticShop.add(bread); }
      staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.34, 0.25, 0.22, 7), '#c48334', -1.98, floorY + 0.84, d * 0.5 + 0.74, false), createLowPolyMesh(new THREE.ConeGeometry(0.26, 0.24, 6), '#eab308', -1.98, floorY + 1.02, d * 0.5 + 0.74, false), createLowPolyMesh(new THREE.IcosahedronGeometry(0.34, 0), '#cbb692', -1.35, floorY + 0.34, d * 0.5 + 0.78, true));
    } else if (shopId === 'shop_cloth') {
      ['#ef4444', '#3b82f6', '#facc15', '#10b981', '#a855f7'].forEach((cc, ci) => { const roll = createLowPolyMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 7), cc, -1.2 + ci * 0.60, floorY + 1.16, 1.85, false); roll.rotation.z = Math.PI * 0.5; staticShop.add(roll); });
      ['#dc2626', '#1d4ed8', '#eab308'].forEach((cc, ci) => { staticShop.add(mkOrg(0.36, 1.15, 0.08, cc, -2.0 + ci * 0.42, floorY + 1.85, d * 0.5 + 1.82, 480 + ci, false)); });
    }

    const wallPlaque = _createWallEmblemPlaque(proj.signSymbol || 'milk');
    wallPlaque.position.set(0, floorY + 3.56, d * 0.5 + 0.08);
    root.add(wallPlaque);
    if (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) {
      wallPlaque.traverse(ch => { if (ch && ch.isMesh && !wallMeshes.includes(ch)) wallMeshes.push(ch); });
    }

    let keeper = null;
    if (typeof window.createLowPolyPersonMesh === 'function') {
      keeper = window.createLowPolyPersonMesh(proj.shopkeeperPreset || 'villager', proj.shopkeeperIdx || 1);
      keeper.position.set(0, floorY + 0.04, 0.62);
      root.add(keeper);
    }

    if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
      mergeStaticLowPolyGroupToVertexColor(staticShop, { registerWall: true, castShadow: true });
    }
    _mergeTexturedStoneGroup(stoneShopGrp, _getRawLimestoneStoneMaterial(), { registerWall: true, castShadow: true, receiveShadow: true, uvScale: 1.65 });
    root.add(stoneShopGrp);
    root.add(staticShop);
    if (typeof window !== 'undefined' && Array.isArray(window.miracleBuildingBounds)) {
      const shopBounds = localBoxToWorldPlat(-w * 0.5 - 0.6, w * 0.5 + 0.6, -d * 0.5 - 0.6, d * 0.5 + 0.6, { cx: sx, cz: sz });
      window.miracleBuildingBounds.push(shopBounds);
    }
    return { root, npc: keeper, shopId, pos: { x: sx, y: sy, z: sz }, yaw };
  };
})();

// =========================================================================
// [1세기 나무 음각 이정표 빌더 이식] window.createCarvedWoodenSignpostMesh
// =========================================================================
(function () {
  const _woodSignMatCache = {};
  function _signRand(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  function _drawFittedCarvedText(ctx, text, maxW, centerX, centerY, basePx, minPx, fontFamily) {
    let sz = basePx;
    while (sz > minPx) {
      ctx.font = `bold ${sz}px ${fontFamily}`;
      if (ctx.measureText(text).width <= maxW) break;
      sz -= 2;
    }
    ctx.font = `bold ${sz}px ${fontFamily}`;
    ctx.fillStyle = 'rgba(232, 198, 154, 0.42)';
    ctx.fillText(text, centerX + 1.5, centerY + 1.6);
    ctx.fillStyle = '#261306';
    ctx.fillText(text, centerX, centerY);
  }
  function _createWoodBoardMaterials(titleText, subText, seed = 700) {
    const cleanTitle = String(titleText || '').trim();
    const cleanSub = String(subText || '').trim();
    const key = `${cleanTitle}|${cleanSub}`;
    if (_woodSignMatCache[key]) return _woodSignMatCache[key];

    const fallbackSide = new THREE.MeshPhongMaterial({ color: '#5b3519', flatShading: true, shininess: 0, specular: 0x000000 });
    const fallbackFace = new THREE.MeshPhongMaterial({ color: '#8a5933', flatShading: true, shininess: 0, specular: 0x000000 });
    fallbackSide.userData = { _cached: true };
    fallbackFace.userData = { _cached: true };
    if (typeof document === 'undefined' || typeof THREE === 'undefined' || typeof THREE.CanvasTexture !== 'function') {
      return [fallbackSide, fallbackSide, fallbackSide, fallbackSide, fallbackFace, fallbackFace];
    }

    const paintWoodPlanks = (isFront) => {
      const W = 512, H = 256;
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const ctx = cv.getContext('2d');
      if (!ctx) return null;

      const plankCols = ['#8a5933', '#7e4f2c', '#8f5e36'];
      const plankH = H / 3;
      for (let p = 0; p < 3; p++) {
        ctx.fillStyle = plankCols[p];
        ctx.fillRect(0, p * plankH, W, plankH + 1);
      }

      for (let i = 0; i < 64; i++) {
        const gy = _signRand(seed + i * 11) * H;
        const gAlpha = 0.08 + _signRand(seed + i * 17) * 0.14;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(222, 184, 138, ${gAlpha * 0.55})` : `rgba(48, 24, 9, ${gAlpha})`;
        ctx.lineWidth = 1 + _signRand(seed + i * 23) * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        const midWave = (_signRand(seed + i * 29) - 0.5) * 14;
        ctx.quadraticCurveTo(W * 0.5, gy + midWave, W, gy + (_signRand(seed + i * 31) - 0.5) * 10);
        ctx.stroke();
      }

      for (let p = 1; p < 3; p++) {
        const sy = Math.round(p * plankH);
        ctx.fillStyle = '#3e210c';
        ctx.fillRect(0, sy - 2, W, 4);
        ctx.fillStyle = 'rgba(228, 190, 144, 0.28)';
        ctx.fillRect(0, sy + 2, W, 2);
      }

      ctx.strokeStyle = '#4a2910';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);

      if (isFront) {
        ctx.strokeStyle = 'rgba(230, 194, 148, 0.30)';
        ctx.lineWidth = 2;
        ctx.strokeRect(20, 20, W - 40, H - 40);
        ctx.strokeStyle = '#3c1f0a';
        ctx.lineWidth = 3;
        ctx.strokeRect(18, 18, W - 36, H - 36);

        const fontSerif = '"Batang", "Gungsuh", "Nanum Myeongjo", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (cleanSub) {
          _drawFittedCarvedText(ctx, cleanTitle, W - 76, W * 0.5, H * 0.39, 46, 24, fontSerif);
          _drawFittedCarvedText(ctx, cleanSub, W - 72, W * 0.5, H * 0.72, 23, 14, fontSerif);
        } else {
          _drawFittedCarvedText(ctx, cleanTitle, W - 76, W * 0.5, H * 0.52, 50, 26, fontSerif);
        }
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      return tex;
    };

    try {
      const fTex = paintWoodPlanks(true);
      const bTex = paintWoodPlanks(false);
      if (fTex) fTex.userData = { _cached: true };
      if (bTex) bTex.userData = { _cached: true };
      const frontMat = fTex
        ? new THREE.MeshPhongMaterial({ map: fTex, flatShading: true, shininess: 0, specular: 0x000000 })
        : fallbackFace;
      const backMat = bTex
        ? new THREE.MeshPhongMaterial({ map: bTex, flatShading: true, shininess: 0, specular: 0x000000 })
        : fallbackFace;
      const mats = [fallbackSide, fallbackSide, fallbackSide, fallbackSide, frontMat, backMat];
      mats.forEach(m => { if (m) m.userData = Object.assign({}, m.userData, { _cached: true }); });
      _woodSignMatCache[key] = mats;
      return mats;
    } catch (e) {
      return [fallbackSide, fallbackSide, fallbackSide, fallbackSide, fallbackFace, fallbackFace];
    }
  }

  window.createCarvedWoodenSignpostMesh = function (titleText, subText, opts = {}) {
    const width = (opts && typeof opts.width === 'number') ? opts.width : 2.25;
    const height = (opts && typeof opts.height === 'number') ? opts.height : 0.96;
    const postHeight = (opts && typeof opts.postHeight === 'number') ? opts.postHeight : 1.55;
    const seed = (opts && typeof opts.seed === 'number') ? opts.seed : 700;

    const grp = new THREE.Group();
    const postX = width * 0.36;
    const woodPostCol = '#5b3519';
    const woodTrimCol = '#4a2a12';

    [-postX, postX].forEach((px, idx) => {
      const pGeo = (typeof createOrganicBoxGeo === 'function')
        ? createOrganicBoxGeo(0.16, postHeight, 0.16, seed + idx * 13, 0.045, 0.94, 2)
        : new THREE.BoxGeometry(0.16, postHeight, 0.16);
      const post = createLowPolyMesh(pGeo, woodPostCol, px, postHeight * 0.5, 0, true);
      grp.add(post);

      const cap = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.11, 0.10, 4), woodTrimCol, px, postHeight + 0.04, 0, false);
      cap.rotation.y = Math.PI * 0.25;
      grp.add(cap);

      [[-0.14, 0.11, 0.08], [0.14, -0.09, 0.10], [0.02, 0.15, 0.07]].forEach(([ox, oz, rad], si) => {
        const stCol = (si + idx) % 2 === 0 ? '#d6c7ae' : '#c4b090';
        const st = createLowPolyMesh(new THREE.DodecahedronGeometry(rad, 0), stCol, px + ox, rad * 0.65, oz, true);
        st.scale.set(1.22, 0.72, 1.12);
        st.rotation.y = _signRand(seed + idx * 19 + si * 7) * Math.PI;
        grp.add(st);
      });
    });

    const boardY = postHeight - height * 0.44;
    const braceGeo = (typeof createOrganicBoxGeo === 'function')
      ? createOrganicBoxGeo(width * 0.90, 0.11, 0.07, seed + 41, 0.03, 0.98, 1)
      : new THREE.BoxGeometry(width * 0.90, 0.11, 0.07);
    grp.add(createLowPolyMesh(braceGeo, woodTrimCol, 0, boardY, -0.09, false));

    const boardMats = _createWoodBoardMaterials(titleText, subText, seed);
    const boardGeo = new THREE.BoxGeometry(width, height, 0.11);
    const board = new THREE.Mesh(boardGeo, boardMats);
    board.position.set(0, boardY, 0.06);
    board.castShadow = true;
    board.receiveShadow = true;
    grp.add(board);

    [[-postX, height * 0.30], [postX, height * 0.30], [-postX, -height * 0.30], [postX, -height * 0.30]].forEach(([dx, dy]) => {
      const peg = createLowPolyMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 5), '#3c200b', dx, boardY + dy, 0.125, false);
      peg.rotation.x = Math.PI * 0.5;
      grp.add(peg);
    });

    grp.userData.signpostStyle = 'carved_wood_1c_v1';
    grp.userData.signTitle = String(titleText || '');
    grp.userData.signSub = String(subText || '');
    return grp;
  };
})();

// [EP4 온라인] 밭 물주기 전용 1세기형 테라코타 물항아리/물주전자 소품 (+ 붓는 물줄기 콘)
window.createMpWateringJarProp = function (scale = 1.0) {
  const grp = new THREE.Group();
  const body = createHeroClayMesh(new THREE.CylinderGeometry(0.115, 0.088, 0.22, 8), '#c26d3a', 0, 0, 0, { roughness: 0.80, castShadow: false });
  const bellyBand = createHeroClayMesh(new THREE.CylinderGeometry(0.122, 0.120, 0.045, 8), '#9a4e26', 0, 0.02, 0, { roughness: 0.84, castShadow: false });
  const shoulder = createHeroClayMesh(new THREE.CylinderGeometry(0.068, 0.112, 0.08, 8), '#b85d30', 0, 0.145, 0, { roughness: 0.82, castShadow: false });
  const rim = createHeroClayMesh(new THREE.CylinderGeometry(0.082, 0.070, 0.032, 8), '#d48252', 0, 0.195, 0, { roughness: 0.78, castShadow: false });
  const waterDisc = createHeroClayMesh(new THREE.CylinderGeometry(0.060, 0.060, 0.012, 8), '#38bdf8', 0, 0.192, 0, { roughness: 0.15, metalness: 0.1, castShadow: false });

  const spout = createHeroClayMesh(new THREE.CylinderGeometry(0.026, 0.048, 0.145, 6), '#c26d3a', 0, 0.155, 0.105, { roughness: 0.80, castShadow: false });
  spout.rotation.x = 0.88;

  const handle = createHeroClayMesh(new THREE.TorusGeometry(0.068, 0.017, 5, 8), '#9a4e26', 0, 0.065, -0.098, { roughness: 0.84, castShadow: false });
  handle.rotation.y = Math.PI * 0.5;

  const tipNode = new THREE.Object3D();
  tipNode.position.set(0, 0.195, 0.165);

  const streamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.76,
    depthWrite: false
  });
  const streamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.056, 0.42, 6), streamMat);
  streamMesh.position.set(0, 0.13, 0.34);
  streamMesh.rotation.x = 1.18;
  streamMesh.visible = false;

  grp.add(body, bellyBand, shoulder, rim, waterDisc, spout, handle, tipNode, streamMesh);
  grp.scale.setScalar(scale);

  return {
    group: grp,
    streamMesh,
    tipNode,
    setPouring(active, now = 0) {
      const on = Boolean(active);
      streamMesh.visible = on;
      if (on) {
        const wave = 0.90 + Math.sin(now * 0.022) * 0.14;
        streamMesh.scale.set(wave, 1.0, wave);
        streamMat.opacity = 0.68 + Math.sin(now * 0.018) * 0.12;
      }
    }
  };
};

// [섬김의 다락방] 토기 물주전자(오이노코에형 주전자 + 맑은 물줄기) 소품
window.createFirstCenturyClayPitcherProp = function (scale = 1.0) {
  const grp = new THREE.Group();
  const foot = createHeroClayMesh(new THREE.CylinderGeometry(0.068, 0.082, 0.04, 8), '#8f471e', 0, -0.14, 0, { roughness: 0.84, castShadow: false });
  const belly = createHeroClayMesh(new THREE.DodecahedronGeometry(0.135, 0), '#c4683b', 0, -0.02, 0, { roughness: 0.80, castShadow: true });
  belly.scale.set(0.95, 1.18, 0.95);
  const bandMid = createHeroClayMesh(new THREE.CylinderGeometry(0.132, 0.130, 0.028, 8), '#9a4e26', 0, 0.02, 0, { roughness: 0.84, castShadow: false });
  const bandTop = createHeroClayMesh(new THREE.CylinderGeometry(0.104, 0.118, 0.024, 8), '#9a4e26', 0, 0.085, 0, { roughness: 0.84, castShadow: false });
  const neck = createHeroClayMesh(new THREE.CylinderGeometry(0.052, 0.085, 0.11, 8), '#b85d30', 0, 0.155, 0, { roughness: 0.82, castShadow: true });
  const rim = createHeroClayMesh(new THREE.TorusGeometry(0.058, 0.015, 5, 8), '#d48252', 0, 0.21, 0, { roughness: 0.78, castShadow: false });
  rim.rotation.x = Math.PI * 0.5;
  const waterDisc = createHeroClayMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 8), '#38bdf8', 0, 0.202, 0, { roughness: 0.15, metalness: 0.1, castShadow: false });

  const spout = createHeroClayMesh(new THREE.CylinderGeometry(0.018, 0.044, 0.13, 6), '#c4683b', 0, 0.20, 0.082, { roughness: 0.80, castShadow: false });
  spout.rotation.x = 0.98;

  const handle = createHeroClayMesh(new THREE.TorusGeometry(0.082, 0.017, 5, 9, Math.PI * 1.15), '#8f471e', 0, 0.08, -0.095, { roughness: 0.84, castShadow: false });
  handle.rotation.y = Math.PI * 0.5;
  handle.rotation.z = -0.25;

  const spoutTip = new THREE.Object3D();
  spoutTip.position.set(0, 0.23, 0.14);

  const streamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const streamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.046, 0.56, 6), streamMat);
  streamMesh.position.set(0, 0.16, 0.40);
  streamMesh.rotation.x = -1.32;
  streamMesh.visible = false;

  const innerCoreMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.65,
    depthWrite: false
  });
  const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.020, 0.54, 5), innerCoreMat);
  streamMesh.add(innerCore);

  grp.add(foot, belly, bandMid, bandTop, neck, rim, waterDisc, spout, handle, spoutTip, streamMesh);
  grp.scale.setScalar(scale);

  const _tLocal = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _downAxis = new THREE.Vector3(0, -1, 0);

  return {
    group: grp,
    streamMesh,
    spoutTip,
    setPouring(active, now = 0) {
      const on = Boolean(active);
      streamMesh.visible = on;
      if (on) {
        const wave = 0.90 + Math.sin(now * 0.025) * 0.16;
        streamMesh.scale.set(wave, 1.0, wave);
        streamMat.opacity = 0.70 + Math.sin(now * 0.020) * 0.12;
        innerCoreMat.opacity = 0.55 + Math.cos(now * 0.024) * 0.15;
      }
    },
    aimStreamToTarget(targetWorldPos, now = 0) {
      if (!targetWorldPos) return;
      grp.updateMatrixWorld(true);
      _tLocal.copy(targetWorldPos);
      grp.worldToLocal(_tLocal);
      _dir.subVectors(_tLocal, spoutTip.position);
      const dist = Math.max(0.12, _dir.length());
      streamMesh.position.copy(spoutTip.position).addScaledVector(_dir, 0.5);
      _dir.normalize();
      streamMesh.quaternion.setFromUnitVectors(_downAxis, _dir);
      const wave = 0.90 + Math.sin(now * 0.025) * 0.16;
      streamMesh.scale.set(wave, dist / 0.56, wave);
      streamMesh.visible = true;
      streamMat.opacity = 0.70 + Math.sin(now * 0.020) * 0.12;
      innerCoreMat.opacity = 0.55 + Math.cos(now * 0.024) * 0.15;
    }
  };
};

// [섬김의 다락방] 허리에 두르는 흰 아마포 수건 띠 & 늘어진 수건 자락 (요 13:4)
window.createWaistLinenTowelMesh = function () {
  const grp = new THREE.Group();
  const wrapBand = createHeroClayMesh(new THREE.CylinderGeometry(0.278, 0.288, 0.16, 12), '#f8f5ee', 0, 0.95, 0, { roughness: 0.86, castShadow: true });
  wrapBand.scale.set(1.06, 1.0, 0.84);
  const wrapBlue = createHeroClayMesh(new THREE.CylinderGeometry(0.283, 0.287, 0.030, 12), '#2563eb', 0, 0.90, 0, { roughness: 0.82, castShadow: false });
  wrapBlue.scale.set(1.06, 1.0, 0.84);
  const wrapGold = createHeroClayMesh(new THREE.CylinderGeometry(0.281, 0.284, 0.022, 12), '#f59e0b', 0, 0.94, 0, { roughness: 0.78, castShadow: false });
  wrapGold.scale.set(1.06, 1.0, 0.84);
  const knot = createHeroClayMesh(new THREE.DodecahedronGeometry(0.068, 0), '#ffffff', 0.14, 0.93, 0.21, { roughness: 0.86, castShadow: false });
  knot.scale.set(1.25, 0.85, 0.85);

  const tailGrp = new THREE.Group();
  tailGrp.position.set(0.15, 0.88, 0.22);
  tailGrp.rotation.x = -0.08;
  const tailCloth = createHeroClayMesh(new THREE.BoxGeometry(0.17, 0.48, 0.026), '#f8f5ee', 0, -0.24, 0, { roughness: 0.86, castShadow: false });
  const tailBlue = createHeroClayMesh(new THREE.BoxGeometry(0.174, 0.045, 0.030), '#2563eb', 0, -0.41, 0, { roughness: 0.82, castShadow: false });
  const tailGold = createHeroClayMesh(new THREE.BoxGeometry(0.174, 0.028, 0.030), '#f59e0b', 0, -0.36, 0, { roughness: 0.78, castShadow: false });
  const tailFringe = createHeroClayMesh(new THREE.BoxGeometry(0.16, 0.035, 0.018), '#e2e8f0', 0, -0.49, 0, { roughness: 0.90, castShadow: false });
  tailGrp.add(tailCloth, tailBlue, tailGold, tailFringe);

  grp.add(wrapBand, wrapBlue, wrapGold, knot, tailGrp);
  return { group: grp, tailGrp };
};

// [섬김의 다락방] 발 닦기용 하나로 길게 이어진 단일 연속 아마포 수건 띠
window.createLongWipingTowelMesh = function () {
  const grp = new THREE.Group();
  const baseGeo = new THREE.BoxGeometry(1.04, 0.018, 0.15, 24, 1, 1);
  const geo = baseGeo.toNonIndexed();
  const posAttr = geo.attributes.position;
  const vCount = posAttr.count;
  const origX = new Float32Array(vCount);
  const origY = new Float32Array(vCount);
  const origZ = new Float32Array(vCount);
  const colors = new Float32Array(vCount * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    origX[i] = x;
    origY[i] = y;
    origZ[i] = z;
    const au = Math.abs(x / 0.52);
    if (au > 0.92) {
      tmpColor.set('#e2e8f0');
    } else if (au > 0.78 && au <= 0.88) {
      tmpColor.set('#2563eb');
    } else if (au > 0.66 && au <= 0.73) {
      tmpColor.set('#f59e0b');
    } else if (au > 0.35 && au <= 0.66) {
      tmpColor.set('#ffffff');
    } else {
      tmpColor.set('#f8f5ee');
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.01,
    flatShading: true
  });
  const clothMesh = new THREE.Mesh(geo, mat);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  clothMesh.frustumCulled = false;
  grp.add(clothMesh);

  const updateClothPose = (slidePhase = 0, active = false) => {
    const amp = active ? 0.13 : 0.02;
    const slide = Math.sin(slidePhase) * amp;
    const waveAmp = active ? 0.020 : 0.005;
    for (let i = 0; i < vCount; i++) {
      const ox = origX[i];
      const oy = origY[i];
      const oz = origZ[i];
      const u = ox / 0.52;
      const xCurve = ox + slide;
      const yCurve = 0.02 + 0.24 * u * u - u * slide * 0.40;
      const dyDx = (0.48 * u - slide * 0.40) / 0.52;
      const nLen = Math.hypot(dyDx, 1.0) || 1.0;
      const nx = -dyDx / nLen;
      const ny = 1.0 / nLen;
      const vx = xCurve + nx * oy;
      const vy = yCurve + ny * oy;
      const vz = oz + 0.06 * (u * u) + Math.cos(slidePhase + u * 2.2) * waveAmp;
      posAttr.setXYZ(i, vx, vy, vz);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  };

  const _ctrl = new THREE.Vector3();
  const _center = new THREE.Vector3();
  const _tang = new THREE.Vector3();
  const _refX = new THREE.Vector3(1, 0, 0);
  const _refZ = new THREE.Vector3(0, 0, 1);
  const _thickDir = new THREE.Vector3();
  const _widthDir = new THREE.Vector3();
  const _vPos = new THREE.Vector3();

  const updateClothFromHands = (pLeft, pRight, pMid, slidePhase = 0, active = false) => {
    if (!pLeft || !pRight || !pMid) return;
    _ctrl.set(
      2.0 * pMid.x - 0.5 * (pLeft.x + pRight.x),
      2.0 * pMid.y - 0.5 * (pLeft.y + pRight.y),
      2.0 * pMid.z - 0.5 * (pLeft.z + pRight.z)
    );
    const waveAmp = active ? 0.012 : 0.003;
    for (let i = 0; i < vCount; i++) {
      const ox = origX[i];
      const oy = origY[i];
      const oz = origZ[i];
      const u = ox / 0.52;
      const t = 0.5 * (u + 1.0);
      const mt = 1.0 - t;

      _center.set(
        mt * mt * pLeft.x + 2.0 * mt * t * _ctrl.x + t * t * pRight.x,
        mt * mt * pLeft.y + 2.0 * mt * t * _ctrl.y + t * t * pRight.y,
        mt * mt * pLeft.z + 2.0 * mt * t * _ctrl.z + t * t * pRight.z
      );
      _tang.set(
        2.0 * mt * (_ctrl.x - pLeft.x) + 2.0 * t * (pRight.x - _ctrl.x),
        2.0 * mt * (_ctrl.y - pLeft.y) + 2.0 * t * (pRight.y - _ctrl.y),
        2.0 * mt * (_ctrl.z - pLeft.z) + 2.0 * t * (pRight.z - _ctrl.z)
      );
      if (_tang.lengthSq() < 1e-6) _tang.set(0, 0, 1);
      else _tang.normalize();

      const refAxis = (Math.abs(_tang.x) > 0.90) ? _refZ : _refX;
      _thickDir.crossVectors(_tang, refAxis);
      if (_thickDir.lengthSq() < 1e-6) _thickDir.set(0, 1, 0);
      else _thickDir.normalize();
      _widthDir.crossVectors(_thickDir, _tang).normalize();

      const ripple = Math.cos(slidePhase + u * 3.0) * waveAmp * (1.0 - u * u);
      _vPos.copy(_center)
        .addScaledVector(_widthDir, oz)
        .addScaledVector(_thickDir, oy + ripple);
      posAttr.setXYZ(i, _vPos.x, _vPos.y, _vPos.z);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };

  updateClothPose(0, false);

  return {
    group: grp,
    mesh: clothMesh,
    updateClothPose,
    updateClothFromHands
  };
};
