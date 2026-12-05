// =========================================================================
// [ep2_exodus.js - 파트 1/2] 에피소드 2 : 출애굽과 시내산 언약 (스테이지 1 백성 다리 이동 및 절벽 경계 보정, 스테이지 2 번개 아이콘 제거 및 최적화)
// =========================================================================

window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep2_exodus = '1.0.0';

EPISODE_SCRIPTURE.exodus = {
  1: {
    title: '스테이지 1 클리어! 홍해 바다 앞에 도착했어요!',
    desc: '통나무를 모으고 나무를 도끼질해 다리를 놓아 백성 6명과 함께 홍해 앞에 섰어요!',
    verse: '"모세가 백성에게 이르되 너희는 두려워하지 말고 가만히 서서 여호와께서 오늘 너희를 위하여 행하시는 구원을 보라" (출애굽기 14장 13절)',
    btnText: '🌊 홍해 바다가 갈라지는 기적 보기! ▶',
    quiz: { q: '퀴즈! 홍해 앞에서 두려워하는 백성에게 모세는 무엇을 보라고 했나요?', opts: ['여호와께서 행하시는 구원', '애굽의 화려한 병거', '광야의 높은 피라미드'], ans: 0 }
  },
  2: {
    title: '스테이지 2 클리어! 추격하던 병사들을 따돌렸어요!',
    desc: '이스라엘 백성이 다 건너자 거센 파도와 함께 바닷물이 다시 합쳐져 애굽 군대를 덮었어요!',
    verse: '"이스라엘 자손이 바다 가운데를 육지로 걸어가고 물은 그들의 좌우에 벽이 되니" (출애굽기 14장 22절)',
    btnText: '⛰️ 시내산 십계명 언약 받으러 가기 (스테이지 3) ▶',
    quiz: { q: '퀴즈! 이스라엘 백성이 마른 땅으로 바다를 건널 때 좌우의 바닷물은 어떻게 되었나요?', opts: ['얼음 빙하로 얼어붙었다', '좌우에 높은 물벽이 되었다', '모두 증발해 사라졌다'], ans: 1 }
  },
  3: {
    title: '스테이지 3 클리어! 밝은 빛 가운데 십계명을 받았어요!',
    desc: '시내산 맨 꼭대기 정상에 올라 찬란한 빛 가운데서 하나님이 친히 쓰신 십계명 두 돌판을 받았어요!',
    verse: '"여호와께서 시내 산 위에서 모세에게 이르시기를 마치실 때에 증겁판 둘을 모세에게 주시니 이는 돌판이요 하나님이 친히 쓰신 것이더라" (출애굽기 31장 18절)',
    btnText: '🌴 구원의 오아시스 언덕으로 나가기! ▶',
    quiz: { q: '퀴즈! 모세가 시내산 정상에서 하나님께 받은 열 가지 계명이 새겨진 것은 무엇인가요?', opts: ['십계명 두 돌판', '황금 지팡이', '양피지 두루마리'], ans: 0 }
  }
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const exodusStaticMatCache = {};
function matVoxelCached(baseHex, noiseHex) {
  const key = noiseHex ? `${baseHex}_${noiseHex}` : baseHex;
  if (!exodusStaticMatCache[key]) {
    exodusStaticMatCache[key] = matVoxel(baseHex, noiseHex);
  }
  return exodusStaticMatCache[key];
}

function makeExodusTileVoxelMat(baseHex, noiseHex) {
  const key = `tile_${baseHex}_${noiseHex || ''}`;
  if (exodusStaticMatCache[key]) return exodusStaticMatCache[key];
  if (!noiseHex) {
    exodusStaticMatCache[key] = new THREE.MeshLambertMaterial({ color: baseHex });
    return exodusStaticMatCache[key];
  }
  const size = 8;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = noiseHex;
  for (let i = 0; i < (size * size) / 3; i++) {
    ctx.fillRect((i * 7) % size, (i * 13) % size, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  exodusStaticMatCache[key] = new THREE.MeshLambertMaterial({ map: tex });
  return exodusStaticMatCache[key];
}

function makeExodusSquareSandMat() {
  const key = 'exodus_square_sand_mat';
  if (exodusStaticMatCache[key]) return exodusStaticMatCache[key];
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6d379';
  ctx.fillRect(0, 0, 64, 64);
  const shades = ['#eab308', '#d97706', '#fde68a', '#ca8a04'];
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = shades[i % shades.length];
    const gx = (i * 23) % 60;
    const gy = (i * 29) % 60;
    ctx.fillRect(gx, gy, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  exodusStaticMatCache[key] = new THREE.MeshLambertMaterial({ map: tex });
  return exodusStaticMatCache[key];
}

// -------------------------------------------------------------------------
// 1. 이집트 피라미드 배경, 점프 가능한 4종 바위, 산호초·해저바위, 백성·병사 모델링
// -------------------------------------------------------------------------
function buildEgyptianPyramidBackdrop(southZ, baseY, scale = 1.0) {
  const sandstone1 = matVoxelCached('#eab308', '#ca8a04');
  const sandstone2 = matVoxelCached('#d97706', '#b45309');
  const goldCap = matVoxelCached('#fde047');

  const pyramidSpecs = [
    { cx: -38 * scale, cz: southZ + 26 * scale, layers: 10, stepSize: 4.0 * scale },
    { cx: 0,           cz: southZ + 36 * scale, layers: 14, stepSize: 4.4 * scale },
    { cx: 38 * scale,  cz: southZ + 26 * scale, layers: 9,  stepSize: 3.8 * scale }
  ];
  pyramidSpecs.forEach(p => {
    for (let l = 0; l < p.layers; l++) {
      const w = (p.layers - l) * p.stepSize, h = 2.5 * scale;
      const m = (l === p.layers - 1) ? goldCap : (l % 2 === 0 ? sandstone1 : sandstone2);
      worldGroup.add(createBox(w, h, w, m, p.cx, baseY + l * h + h / 2 - 1, p.cz, false));
    }
  });

  [-15 * scale, 15 * scale].forEach(ox => {
    worldGroup.add(
      createBox(2.6 * scale, 12.0 * scale, 2.6 * scale, sandstone2, ox, baseY + 6.0 * scale, southZ + 8, false),
      createBox(1.8 * scale, 2.4 * scale, 1.8 * scale, goldCap, ox, baseY + 13.0 * scale, southZ + 8, false)
    );
  });

  const sx = -20 * scale, sz = southZ + 15 * scale;
  worldGroup.add(
    createBox(4.8 * scale, 3.0 * scale, 9.0 * scale, sandstone1, sx, baseY + 1.5 * scale, sz, false),
    createBox(1.5 * scale, 1.5 * scale, 3.6 * scale, sandstone2, sx - 1.6 * scale, baseY + 0.75 * scale, sz - 5.4 * scale, false),
    createBox(1.5 * scale, 1.5 * scale, 3.6 * scale, sandstone2, sx + 1.6 * scale, baseY + 0.75 * scale, sz - 5.4 * scale, false),
    createBox(3.6 * scale, 3.0 * scale, 3.4 * scale, sandstone2, sx, baseY + 4.0 * scale, sz - 2.6 * scale, false),
    createBox(4.6 * scale, 2.6 * scale, 2.8 * scale, matVoxelCached('#1d4ed8', '#facc15'), sx, baseY + 4.1 * scale, sz - 2.8 * scale, false)
  );
}

function addVariedRockObstacle(x, z, variant = 0) {
  const by = getBaseGroundHeight(x, z);
  const m1 = matVoxel('#78716c', '#57534e'), m2 = matVoxel('#a8a29e', '#78716c'), m3 = matVoxel('#57534e', '#44403c');
  const grp = new THREE.Group();

  if (variant % 4 === 0) {
    grp.add(createBox(2.8, 1.1, 2.4, m1, 0, 0.55, 0), createBox(2.0, 1.0, 1.8, m2, -0.2, 1.6, 0.1), createBox(1.2, 0.7, 1.2, m3, 0.1, 2.4, 0));
    platforms.push(
      { minX: x - 1.5, maxX: x + 1.5, minZ: z - 1.3, maxZ: z + 1.3, topY: by + 1.1 },
      { minX: x - 1.1, maxX: x + 0.9, minZ: z - 0.9, maxZ: z + 1.1, topY: by + 2.1 }
    );
  } else if (variant % 4 === 1) {
    grp.add(createBox(2.4, 1.2, 2.4, m3, 0, 0.6, 0), createBox(1.5, 1.1, 1.5, m1, 0, 1.75, 0), createBox(1.8, 0.9, 1.6, m2, 0.9, 0.45, 0.3));
    platforms.push(
      { minX: x - 1.3, maxX: x + 1.8, minZ: z - 1.3, maxZ: z + 1.3, topY: by + 1.2 },
      { minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.85, maxZ: z + 0.85, topY: by + 2.3 }
    );
  } else if (variant % 4 === 2) {
    grp.add(createBox(3.2, 1.15, 2.6, m2, -0.2, 0.58, 0), createBox(2.2, 1.65, 2.0, m1, 0.6, 0.82, -0.2));
    platforms.push(
      { minX: x - 1.8, maxX: x + 1.5, minZ: z - 1.4, maxZ: z + 1.4, topY: by + 1.15 },
      { minX: x - 0.5, maxX: x + 1.7, minZ: z - 1.2, maxZ: z + 0.8, topY: by + 1.65 }
    );
  } else {
    grp.add(createBox(2.5, 1.15, 2.2, m1, -0.3, 0.58, 0), createBox(2.0, 1.85, 1.8, m3, 0.5, 0.92, 0.2));
    platforms.push(
      { minX: x - 1.6, maxX: x + 1.4, minZ: z - 1.2, maxZ: z + 1.2, topY: by + 1.15 },
      { minX: x - 0.5, maxX: x + 1.5, minZ: z - 0.8, maxZ: z + 1.2, topY: by + 1.85 }
    );
  }

  grp.position.set(x, by, z);
  worldGroup.add(grp);
  grp.children.forEach(ch => wallMeshes.push(ch));
}

function createDetailedCoralHurdle(cx, rz, width = 4.4, idx = 0) {
  const cBy = getBaseGroundHeight(cx, rz);
  const grp = new THREE.Group();
  const palettes = [
    { main: '#f43f5e', sub: '#fda4af', tip: '#fef08a', reef: '#64748b' },
    { main: '#ec4899', sub: '#f9a8d4', tip: '#a7f3d0', reef: '#475569' },
    { main: '#a855f7', sub: '#d8b4fe', tip: '#fde047', reef: '#57534e' },
    { main: '#fb923c', sub: '#fdba74', tip: '#fef3c7', reef: '#64748b' }
  ];
  const pal = palettes[idx % palettes.length];
  const reefMat = matVoxelCached(pal.reef, '#334155');
  const mainMat = matVoxelCached(pal.main);
  const subMat = matVoxelCached(pal.sub);
  const tipMat = matVoxelCached(pal.tip);
  const seaWeedMat = matVoxelCached('#10b981', '#059669');
  const shellMat = matVoxelCached('#fef3c7', '#fde68a');

  grp.add(
    createBox(width, 0.55, 1.9, reefMat, 0, 0.28, 0),
    createBox(width * 0.85, 0.45, 1.5, mainMat, 0, 0.72, 0)
  );

  const branchCount = Math.max(3, Math.floor(width / 1.25));
  for (let b = 0; b < branchCount; b++) {
    const bx = -width * 0.4 + (b / Math.max(1, branchCount - 1)) * (width * 0.8);
    const bh = 0.65 + ((b + idx) % 2) * 0.32;
    const pillar = createBox(0.45, bh, 0.45, (b % 2 === 0 ? mainMat : subMat), bx, 0.9 + bh / 2, (b % 2 === 0 ? 0.18 : -0.18), false);
    const armL = createBox(0.32, 0.35, 0.32, subMat, bx - 0.28, 0.95 + bh * 0.65, 0, false);
    const armR = createBox(0.32, 0.35, 0.32, mainMat, bx + 0.28, 0.95 + bh * 0.75, 0, false);
    const glowTip = createBox(0.28, 0.18, 0.28, tipMat, bx, 0.95 + bh + 0.08, (b % 2 === 0 ? 0.18 : -0.18), false);
    grp.add(pillar, armL, armR, glowTip);
  }

  grp.add(
    createBox(0.26, 0.95, 0.26, seaWeedMat, -width * 0.44, 0.65, 0.45, false),
    createBox(0.26, 0.85, 0.26, seaWeedMat, width * 0.44, 0.6, -0.45, false),
    createBox(0.55, 0.24, 0.52, shellMat, 0, 0.62, 0.72, false)
  );

  grp.position.set(cx, cBy, rz);
  worldGroup.add(grp);
  platforms.push({ minX: cx - width / 2 - 0.15, maxX: cx + width / 2 + 0.15, minZ: rz - 1.05, maxZ: rz + 1.05, topY: cBy + 1.35 });
  stage2JumpObstacles.push({ x: cx, z: rz, halfW: width / 2 + 0.2, halfD: 1.2 });
}

function createDetailedSeaRockHurdle(cx, rz, width = 6.0, idx = 0) {
  const rBy = getBaseGroundHeight(cx, rz);
  const grp = new THREE.Group();
  const darkRock = matVoxelCached('#475569', '#334155');
  const midRock = matVoxelCached('#64748b', '#475569');
  const lightRock = matVoxelCached('#94a3b8', '#64748b');
  const mossMat = matVoxelCached('#15803d', '#166534');
  const coralSpot = matVoxelCached('#fb7185');
  const barnacleMat = matVoxelCached('#e2e8f0');

  grp.add(
    createBox(width, 0.65, 2.1, darkRock, 0, 0.32, 0),
    createBox(width * 0.88, 0.55, 1.75, midRock, -0.15, 0.88, 0.05),
    createBox(width * 0.62, 0.38, 1.35, lightRock, 0.2, 1.25, -0.05, false)
  );

  const segs = Math.max(3, Math.floor(width / 1.7));
  for (let s = 0; s < segs; s++) {
    const sx = -width * 0.38 + (s / Math.max(1, segs - 1)) * (width * 0.76);
    grp.add(
      createBox(0.95, 0.16, 0.95, mossMat, sx, 1.18 + (s % 2) * 0.22, 0, false),
      createBox(0.32, 0.28, 0.32, barnacleMat, sx + 0.35, 0.68, 0.85, false)
    );
    if ((s + idx) % 2 === 0) {
      grp.add(createBox(0.38, 0.48, 0.38, coralSpot, sx - 0.25, 1.42, 0.2, false));
    }
  }

  grp.position.set(cx, rBy, rz);
  worldGroup.add(grp);
  platforms.push({ minX: cx - width / 2 - 0.15, maxX: cx + width / 2 + 0.15, minZ: rz - 1.1, maxZ: rz + 1.1, topY: rBy + 1.35 });
  stage2JumpObstacles.push({ x: cx, z: rz, halfW: width / 2 + 0.2, halfD: 1.25 });
}

function createFollowerPersonMesh(idx) {
  const g = new THREE.Group();
  const robeColors = ['#fef3c7', '#e0f2fe', '#dcfce7', '#fce7f3', '#ffedd5', '#f3e8ff'];
  const shawlColors = ['#92400e', '#0369a1', '#15803d', '#9d174d', '#b45309', '#5b21b6'];
  const robeMat = matVoxelCached(robeColors[idx % 6]), shawlMat = matVoxelCached(shawlColors[idx % 6]);
  const skinMat = matVoxelCached('#fed7aa', '#fdba74'), eyeMat = matVoxelCached('#0f172a');
  const lLeg = new THREE.Group(); lLeg.position.set(-0.18, 0.55, 0); lLeg.add(createBox(0.28, 0.5, 0.28, skinMat, 0, -0.25, 0));
  const rLeg = new THREE.Group(); rLeg.position.set(0.18, 0.55, 0); rLeg.add(createBox(0.28, 0.5, 0.28, skinMat, 0, -0.25, 0));
  const torso = createBox(0.74, 0.95, 0.44, robeMat, 0, 1.02, 0), sash = createBox(0.78, 0.22, 0.48, shawlMat, 0, 0.95, 0);
  const head = createBox(0.64, 0.64, 0.64, skinMat, 0, 1.82, 0), scarf = createBox(0.72, 0.28, 0.72, shawlMat, 0, 2.08, -0.02);
  const lEye = createBox(0.1, 0.1, 0.05, eyeMat, -0.14, 1.86, 0.33), rEye = createBox(0.1, 0.1, 0.05, eyeMat, 0.14, 1.86, 0.33);
  const lArm = new THREE.Group(); lArm.position.set(-0.5, 1.38, 0); lArm.add(createBox(0.26, 0.62, 0.26, robeMat, 0, -0.26, 0));
  const rArm = new THREE.Group(); rArm.position.set(0.5, 1.38, 0); rArm.add(createBox(0.26, 0.62, 0.26, robeMat, 0, -0.26, 0));

  const hammerTool = new THREE.Group();
  hammerTool.add(
    createBox(0.1, 0.65, 0.1, matVoxelCached('#78350f'), 0, -0.5, 0.25, false),
    createBox(0.28, 0.24, 0.48, matVoxelCached('#64748b', '#334155'), 0, -0.78, 0.25, false)
  );
  hammerTool.visible = false;
  rArm.add(hammerTool);

  g.add(lLeg, rLeg, torso, sash, head, scarf, lEye, rEye, lArm, rArm);
  g.userData = { lLeg, rLeg, lArm, rArm, head, hammerTool, walkPhase: idx * 1.1 };
  return g;
}

function spawnMosesFollowers(startX, startZ) {
  exodusFollowers = []; mosesTrailHistory = [];
  for (let step = 0; step < 60; step++) {
    const hz = startZ + step * 0.25;
    mosesTrailHistory.push({ x: startX, y: getBaseGroundHeight(startX, hz), z: hz, facing: Math.PI });
  }
  for (let i = 0; i < 6; i++) {
    const mesh = createFollowerPersonMesh(i), row = Math.floor(i / 2), col = (i % 2 === 0) ? -1 : 1;
    const histIdx = (row + 1) * 4;
    const anchor = mosesTrailHistory[histIdx];
    const fx = anchor.x - col * 0.95;
    const fz = anchor.z + (0.85 + row * 0.65);
    const fy = getBaseGroundHeight(fx, fz);
    mesh.position.set(fx, fy, fz);
    mesh.rotation.y = Math.PI;
    worldGroup.add(mesh);
    exodusFollowers.push({ mesh, row, col });
  }
}

function updateMosesFollowers(dt, now) {
  if (exodusFollowers.length === 0) return;
  if (hammerAnimTimer > 0) hammerAnimTimer -= dt;

  const head = mosesTrailHistory[0];
  if (!head || Math.hypot(playerPos.x - head.x, playerPos.z - head.z) > 0.24) {
    mosesTrailHistory.unshift({ x: playerPos.x, y: playerPos.y, z: playerPos.z, facing: playerFacing });
    if (mosesTrailHistory.length > 140) mosesTrailHistory.pop();
  }
  const speedRatio = Math.max(1.0, currentMoveSpeed / 7.5);
  const followGain = (currentStage === 2 ? 12.5 : 8.5) * speedRatio;

  exodusFollowers.forEach((f, idx) => {
    const isHammeringWorker = (currentStage === 1 && hammerAnimTimer > 0 && hammerTargetPos && idx < 2);
    if (f.mesh.userData.hammerTool) {
      f.mesh.userData.hammerTool.visible = isHammeringWorker;
    }

    if (isHammeringWorker) {
      const workX = hammerTargetPos.x + (idx === 0 ? -1.35 : 1.35);
      const workZ = hammerTargetPos.z + 1.2;
      f.mesh.position.x = THREE.MathUtils.lerp(f.mesh.position.x, workX, dt * 12);
      f.mesh.position.z = THREE.MathUtils.lerp(f.mesh.position.z, workZ, dt * 12);
      f.mesh.rotation.y = Math.PI;
      const supportY = getSupportHeight(f.mesh.position.x, f.mesh.position.z, f.mesh.position.y + 0.8);
      f.mesh.position.y = THREE.MathUtils.lerp(f.mesh.position.y, supportY, 0.4);

      const hammerSwing = Math.sin(now * 0.045 + idx * 1.5);
      f.mesh.userData.rArm.rotation.x = -1.6 + hammerSwing * 1.1;
      f.mesh.userData.lArm.rotation.x = -0.8 - hammerSwing * 0.4;
      f.mesh.userData.lLeg.rotation.x = 0.2;
      f.mesh.userData.rLeg.rotation.x = -0.2;
      return;
    }

    const histIdx = Math.min(mosesTrailHistory.length - 1, (f.row + 1) * 4);
    const anchor = mosesTrailHistory[histIdx] || { x: playerPos.x, y: playerPos.y, z: playerPos.z, facing: playerFacing };
    const perpX = Math.cos(anchor.facing) * (f.col * 0.95), perpZ = -Math.sin(anchor.facing) * (f.col * 0.95);
    const backX = -Math.sin(anchor.facing) * (0.85 + f.row * 0.65), backZ = -Math.cos(anchor.facing) * (0.85 + f.row * 0.65);
    let targetX = anchor.x + perpX + backX, targetZ = anchor.z + perpZ + backZ;

    // [스테이지 1 요청사항] 백성들이 협곡 다리를 건널 때 허공에 뜨거나 절벽 밖으로 끌려가지 않도록 정밀 보정
    if (currentStage === 1 && buildZones.length > 0) {
      const curX = f.mesh.position.x;
      const curZ = f.mesh.position.z;

      for (const bz of buildZones) {
        const localEdge = (bz.canyonDef && typeof getExodusCanyonEdges === 'function')
          ? getExodusCanyonEdges(bz.canyonDef, curX)
          : { zCenter: bz.zCenter, zSouth: bz.zSouthEdge, zNorth: bz.zNorthEdge };
        const gapSouthZ = Math.max(bz.zSouthEdge, localEdge.zSouth) + 0.65;
        const gapNorthZ = Math.min(bz.zNorthEdge, localEdge.zNorth) - 0.65;
        const localCenterZ = localEdge.zCenter;
        const walkMinX = bz.x - bz.w / 2 + 0.68;
        const walkMaxX = bz.x + bz.w / 2 - 0.68;
        const ratio = Math.min(1, Math.max(0, (bz.placedBlocks || 0) / bz.reqBlocks));
        const builtSpan = (bz.bridgeTotalLen || (bz.trenchDepthW + 1.1));
        const builtNorthZ = ratio > 0
          ? (bz.zSouthEdge + 0.7) - builtSpan * ratio
          : gapSouthZ;

        const inBridgeCorridorX = (curX >= walkMinX - 0.22 && curX <= walkMaxX + 0.22);
        const mosesEnteredOrCrossedNorth = (playerPos.z < bz.zSouthEdge + 0.45) &&
          (playerPos.z <= bz.zNorthEdge - 0.35 || Math.abs(playerPos.x - bz.x) <= bz.w / 2 + 1.2);
        const mosesEnteredOrCrossedSouth = (playerPos.z > bz.zNorthEdge - 0.45) &&
          (playerPos.z >= bz.zSouthEdge + 0.35 || Math.abs(playerPos.x - bz.x) <= bz.w / 2 + 1.2);

        // 1) 백성이 현재 다리 위(협곡 Z 구간 내부)에 있는 경우
        if (curZ < gapSouthZ - 0.05 && curZ > gapNorthZ + 0.05 && inBridgeCorridorX) {
          targetX = THREE.MathUtils.clamp(targetX, walkMinX, walkMaxX);
          if (ratio < 1 && targetZ < builtNorthZ + 0.35) {
            targetZ = Math.min(gapSouthZ, builtNorthZ + 0.35);
          }
        }
        // 2) 백성이 남쪽 절벽 위에 있고 목표 Z가 협곡/북쪽으로 넘어가는 경우
        else if (curZ >= localCenterZ && targetZ < gapSouthZ) {
          if (ratio <= 0 || !mosesEnteredOrCrossedNorth) {
            targetZ = localEdge.zSouth + 0.80;
          } else if (!inBridgeCorridorX) {
            targetX = THREE.MathUtils.clamp(bz.x + f.col * 0.75, walkMinX, walkMaxX);
            targetZ = Math.max(bz.zSouthEdge + 0.85, localEdge.zSouth + 0.80);
          } else {
            targetX = THREE.MathUtils.clamp(targetX, walkMinX, walkMaxX);
            if (ratio < 1 && targetZ < builtNorthZ + 0.35) {
              targetZ = Math.min(bz.zSouthEdge + 0.65, builtNorthZ + 0.35);
            }
          }
        }
        // 3) 백성이 북쪽 절벽 위에 있고 목표 Z가 협곡/남쪽으로 넘어가는 경우
        else if (curZ < localCenterZ && targetZ > gapNorthZ) {
          if (ratio < 1 || !mosesEnteredOrCrossedSouth) {
            targetZ = localEdge.zNorth - 0.80;
          } else if (!inBridgeCorridorX) {
            targetX = THREE.MathUtils.clamp(bz.x + f.col * 0.75, walkMinX, walkMaxX);
            targetZ = Math.min(bz.zNorthEdge - 0.85, localEdge.zNorth - 0.80);
          } else {
            targetX = THREE.MathUtils.clamp(targetX, walkMinX, walkMaxX);
          }
        }
      }
    }

    const dx = targetX - f.mesh.position.x, dz = targetZ - f.mesh.position.z, dist = Math.hypot(dx, dz);

    if (dist > 0.06) {
      f.mesh.position.x += dx * Math.min(1, dt * followGain);
      f.mesh.position.z += dz * Math.min(1, dt * followGain);
      f.mesh.rotation.y = lerpAngle(f.mesh.rotation.y, Math.atan2(dx, dz), dt * 12);
      const cyc = now * (0.013 * speedRatio) + f.mesh.userData.walkPhase;
      f.mesh.userData.lLeg.rotation.x = Math.sin(cyc) * 0.65; f.mesh.userData.rLeg.rotation.x = -Math.sin(cyc) * 0.65;
      f.mesh.userData.lArm.rotation.x = -Math.sin(cyc) * 0.55; f.mesh.userData.rArm.rotation.x = Math.sin(cyc) * 0.55;
    } else {
      f.mesh.userData.lLeg.rotation.x = 0; f.mesh.userData.rLeg.rotation.x = 0;
      f.mesh.userData.lArm.rotation.x = 0; f.mesh.userData.rArm.rotation.x = 0;
    }

    // 이동 후 협곡 허공 진입 방지 및 다리 경사면 밀착 보정
    let onBridgeSurface = false;
    if (currentStage === 1 && buildZones.length > 0) {
      for (const bz of buildZones) {
        const localEdge = (bz.canyonDef && typeof getExodusCanyonEdges === 'function')
          ? getExodusCanyonEdges(bz.canyonDef, f.mesh.position.x)
          : { zCenter: bz.zCenter, zSouth: bz.zSouthEdge, zNorth: bz.zNorthEdge };
        const gapSouthZ = localEdge.zSouth + 0.60;
        const gapNorthZ = localEdge.zNorth - 0.60;
        const walkMinX = bz.x - bz.w / 2 + 0.68;
        const walkMaxX = bz.x + bz.w / 2 - 0.68;
        const ratio = Math.min(1, Math.max(0, (bz.placedBlocks || 0) / bz.reqBlocks));
        const builtSpan = (bz.bridgeTotalLen || (bz.trenchDepthW + 1.1));
        const builtNorthZ = ratio > 0
          ? (bz.zSouthEdge + 0.7) - builtSpan * ratio
          : gapSouthZ;

        if (f.mesh.position.z < gapSouthZ && f.mesh.position.z > gapNorthZ) {
          const isInsideBridgeX = (f.mesh.position.x >= bz.x - bz.w / 2 - 0.15 && f.mesh.position.x <= bz.x + bz.w / 2 + 0.15);
          if (ratio <= 0 || !isInsideBridgeX) {
            f.mesh.position.z = (f.mesh.position.z >= localEdge.zCenter) ? gapSouthZ : gapNorthZ;
          } else {
            f.mesh.position.x = THREE.MathUtils.clamp(f.mesh.position.x, walkMinX, walkMaxX);
            if (ratio < 1 && f.mesh.position.z < builtNorthZ + 0.3) {
              f.mesh.position.z = builtNorthZ + 0.3;
            }
            onBridgeSurface = true;
          }
        }
      }
    }

    const supportY = getSupportHeight(f.mesh.position.x, f.mesh.position.z, f.mesh.position.y + 0.8);
    f.mesh.position.y = onBridgeSurface ? supportY : THREE.MathUtils.lerp(f.mesh.position.y, supportY, 0.45);
  });
}

function createEgyptianSoldierMesh() {
  const g = new THREE.Group();
  const skin = matVoxelCached('#d97706', '#b45309'), kilt = matVoxelCached('#f8fafc', '#e2e8f0');
  const armor = matVoxelCached('#ca8a04', '#a16207'), nemes = matVoxelCached('#1e3a8a', '#facc15');
  const spearMat = matVoxelCached('#451a03'), bladeMat = matVoxelCached('#cbd5e1'), eyeMat = matVoxelCached('#0f172a');

  const lLeg = new THREE.Group(); lLeg.position.set(-0.2, 0.65, 0); lLeg.add(createBox(0.32, 0.6, 0.32, skin, 0, -0.3, 0));
  const rLeg = new THREE.Group(); rLeg.position.set(0.2, 0.65, 0); rLeg.add(createBox(0.32, 0.6, 0.32, skin, 0, -0.3, 0));
  const torso = createBox(0.84, 0.96, 0.46, armor, 0, 1.15, 0), skirt = createBox(0.88, 0.42, 0.5, kilt, 0, 0.72, 0);
  const head = createBox(0.7, 0.7, 0.7, skin, 0, 1.98, 0), headdress = createBox(0.86, 0.58, 0.82, nemes, 0, 2.08, -0.05);
  const lEye = createBox(0.1, 0.1, 0.05, eyeMat, -0.15, 2.02, 0.36), rEye = createBox(0.1, 0.1, 0.05, eyeMat, 0.15, 2.02, 0.36);

  const lArm = new THREE.Group(); lArm.position.set(-0.56, 1.5, 0);
  lArm.add(createBox(0.28, 0.64, 0.28, skin, 0, -0.28, 0), createBox(0.12, 0.85, 0.65, armor, -0.18, -0.25, 0.15));
  const rArm = new THREE.Group(); rArm.position.set(0.56, 1.5, 0);
  rArm.add(createBox(0.28, 0.64, 0.28, skin, 0, -0.28, 0), createBox(0.1, 2.2, 0.1, spearMat, 0.05, -0.1, 0.35), createBox(0.16, 0.35, 0.16, bladeMat, 0.05, 1.1, 0.35));

  g.add(lLeg, rLeg, torso, skirt, head, headdress, lEye, rEye, lArm, rArm);
  g.userData = { lLeg, rLeg, lArm, rArm };
  return g;
}

// -------------------------------------------------------------------------
// 2. 스테이지 1: 통나무 건축물 및 벌목 나무 완전 랜덤 스폰 & 다리 미완성 구간만 투명 표시
// -------------------------------------------------------------------------
function pickRandomStage1Spot(zoneBounds, existingSpots, minSpacing, checkEntryExitFn) {
  const scales = [1.0, 0.78, 0.58, 0.4];
  for (const sc of scales) {
    const reqDist = minSpacing * sc;
    for (let att = 0; att < 90; att++) {
      const rx = zoneBounds.minX + Math.random() * (zoneBounds.maxX - zoneBounds.minX);
      const rz = zoneBounds.minZ + Math.random() * (zoneBounds.maxZ - zoneBounds.minZ);
      if (checkEntryExitFn && checkEntryExitFn(rx, rz)) continue;
      if (!isSpawnSpotClear(rx, rz, 1.5)) continue;
      if (existingSpots.some(pt => Math.hypot(rx - pt[0], rz - pt[1]) < reqDist)) continue;
      return [rx, rz];
    }
  }
  const fallbackX = zoneBounds.minX + 2.0 + Math.random() * Math.max(2.0, zoneBounds.maxX - zoneBounds.minX - 4.0);
  const fallbackZ = zoneBounds.minZ + 2.0 + Math.random() * Math.max(2.0, zoneBounds.maxZ - zoneBounds.minZ - 4.0);
  return [fallbackX, fallbackZ];
}

function spawnCollectibleBlock(x, z, zoneBounds = null, blockLabel = '🪵 통나무 건축물') {
  const by = getBaseGroundHeight(x, z);
  const grp = new THREE.Group();
  const logMesh = createLogBlockMesh(1.18, 0.74, 0.88);
  logMesh.position.set(0, 0.65, 0);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  grp.add(logMesh, ring);
  grp.position.set(x, by, z);
  worldGroup.add(grp);

  const isRolling = (currentMode === 'senior');
  const randAng = Math.random() * Math.PI * 2;
  const rollSpd = 3.2 + Math.random() * 1.8;

  const lbl = createWorldLabel(`${blockLabel} ${currentMode === 'timeattack' ? '(+5초!)' : (isRolling ? '💨굴러다님!' : '(최대 2개)')}`);
  collectibleBlocks.push({
    group: grp, boxMesh: logMesh, pos: new THREE.Vector3(x, by + 0.5, z),
    collected: false, label: lbl,
    rolling: isRolling,
    vx: isRolling ? Math.cos(randAng) * rollSpd : 0,
    vz: isRolling ? Math.sin(randAng) * rollSpd : 0,
    bounds: zoneBounds
  });
}

function spawnChoppableTree(x, z) {
  const by = getBaseGroundHeight(x, z);
  const grp = new THREE.Group();
  const treePivot = new THREE.Group();

  const trunkMat = new THREE.MeshLambertMaterial({ map: makeLogBarkTex() });
  const leafMat1 = matVoxelCached('#15803d', '#166534');
  const leafMat2 = matVoxelCached('#22c55e', '#15803d');

  const trunk = createBox(0.92, 3.4, 0.92, trunkMat, 0, 1.7, 0);
  const leaves1 = createBox(3.4, 1.2, 3.4, leafMat1, 0, 3.5, 0);
  const leaves2 = createBox(2.2, 1.0, 2.2, leafMat2, 0, 4.4, 0);
  treePivot.add(trunk, leaves1, leaves2);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.7, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;

  grp.add(treePivot, ring);
  grp.position.set(x, by, z);
  worldGroup.add(grp);

  const reqHits = (currentMode === 'senior' || currentMode === 'timeattack') ? 4 : 2;
  const colRef = { minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.65, maxZ: z + 0.65 };
  colliders.push(colRef);

  const lbl = createWorldLabel(`🪓 벌목용 조각목 나무 (0/${reqHits}회 도끼질)`);
  choppingTrees.push({
    group: grp,
    treePivot,
    ring,
    pos: new THREE.Vector3(x, by + 0.5, z),
    reqHits,
    hits: 0,
    chopped: false,
    fallTimer: 0,
    shakeTimer: 0,
    autoChopCooldown: 0,
    colliderRef: colRef,
    label: lbl
  });
}

function performTreeChop(tr) {
  if (!tr || tr.chopped) return;
  if (heldBlocks >= EXODUS_STAGE1_MAX_CARRY) {
    playSfx('wrong');
    showToast(`🪵 통나무는 최대 ${EXODUS_STAGE1_MAX_CARRY}개까지만 지닐 수 있어요! 다리에 먼저 놓아주세요!`);
    return;
  }

  tr.hits++;
  tr.shakeTimer = 0.25;
  playerChopAnimTimer = 0.38;
  playerFacing = Math.atan2(tr.pos.x - playerPos.x, tr.pos.z - playerPos.z);
  playSfx('axe');

  if (tr.hits >= tr.reqHits) {
    tr.chopped = true;
    tr.fallTimer = 0.01;
    if (tr.ring) tr.ring.visible = false;
    if (tr.colliderRef) { tr.colliderRef.minX = 9999; tr.colliderRef.maxX = 9999; }
    tr.label.style.opacity = '0';

    heldBlocks++;
    updateCarriedBlocksVisual();
    playSfx('rescue');
    if (currentMode === 'timeattack') {
      timeRemaining += 5.0;
      showToast(`🪓 나무 벌목 성공! 통나무 획득! (보유 ${heldBlocks}개 · +5초 연장!)`);
    } else {
      showToast(`🪓 나무를 베어 통나무를 얻었어요! (현재 보유: ${heldBlocks}/${EXODUS_STAGE1_MAX_CARRY}개)`);
    }
    updateStageHUD();
  } else {
    const remain = tr.reqHits - tr.hits;
    tr.label.innerHTML = `🪓 벌목용 조각목 나무 (${tr.hits}/${tr.reqHits}회 · ${remain}번 더!)`;
    showToast(`🪓 쿵! 도끼질 (${tr.hits}/${tr.reqHits}) · ${remain}번 더 찍으면 쓰러져요!`);
  }
}

// -------------------------------------------------------------------------
// [에피소드 2 스테이지 1] 픽셀 계단식·가변 너비 복셀 협곡 계산기 (최소 폭 >= 11.0m로 점프 도하 원천 불가)
// - 다윗 에피소드 강·시냇가와 통일된 직각 픽셀(2.0m x 1.0m) 계단 굴곡 + 다리 교대 구간 평탄화
// -------------------------------------------------------------------------
const EXODUS_CANYON_STEP_X = 2.0;
const EXODUS_CANYON_STEP_Z = 1.0;

function getExodusCanyonEdges(cliff, x) {
  const shape = (cliff && cliff.shape) ? cliff.shape : 'gentle_curve';
  const baseZ = (cliff && cliff.z !== undefined) ? cliff.z : 0;
  const colIdx = Math.floor(x / EXODUS_CANYON_STEP_X);
  const colMinX = colIdx * EXODUS_CANYON_STEP_X;
  const colMaxX = colMinX + EXODUS_CANYON_STEP_X;
  const colCenterX = colMinX + EXODUS_CANYON_STEP_X * 0.5;

  let sampleX = colCenterX;
  if (cliff && typeof cliff.x === 'number') {
    const halfBridge = ((cliff.bridgeW || 6.4) * 0.5) + 0.35;
    if (colMaxX > cliff.x - halfBridge && colMinX < cliff.x + halfBridge) {
      sampleX = cliff.x;
    }
  }

  let zCenter = baseZ;
  let width = 12.2;

  if (shape === 's_wave') {
    // 1번 골짜기: 완만한 S자 대곡선 + 좌우 가변 너비 (11.0m ~ 15.6m)
    zCenter = baseZ + Math.sin(sampleX * 0.105) * 4.2 + Math.cos(sampleX * 0.055) * 1.1;
    width = 13.1 + Math.sin(sampleX * 0.165 + 0.5) * 2.1 + Math.cos(sampleX * 0.09) * 0.4;
  } else if (shape === 'arch_bow') {
    // 2번 골짜기: 중앙이 북쪽으로 활처럼 휘는 아치형 곡선 + 중심/측면 폭 변화 (11.0m ~ 15.9m)
    zCenter = baseZ - Math.cos(sampleX * 0.088) * 4.4 + Math.sin(sampleX * 0.175) * 1.15;
    width = 13.3 - Math.cos(sampleX * 0.138) * 2.15 + Math.sin(sampleX * 0.21) * 0.55;
  } else if (shape === 'zigzag_meander') {
    // 3번 골짜기: 굽이치는 사행(Meander) 이중 굴곡 + 리드미컬한 폭 변화 (11.0m ~ 15.5m)
    zCenter = baseZ + Math.sin(sampleX * 0.145 + 1.2) * 3.4 - Math.sin(sampleX * 0.265) * 1.75;
    width = 13.2 + Math.cos(sampleX * 0.18 - 0.6) * 2.25;
  } else {
    // 유치반 단일 골짜기: 부드러운 곡선 + 점프 불가 가변 너비 (11.0m ~ 13.8m)
    zCenter = baseZ + Math.sin(sampleX * 0.11 + 0.4) * 3.0;
    width = 12.3 + Math.cos(sampleX * 0.155) * 1.45;
  }

  // 플레이어 최대 점프 도달 거리(~9.0m)보다 충분히 넓은 최소 폭(11.0m) 강제 보장
  const rawWidth = Math.max(10.8, width);
  let zSouth = Math.round((zCenter + rawWidth * 0.5) / EXODUS_CANYON_STEP_Z) * EXODUS_CANYON_STEP_Z;
  let zNorth = Math.round((zCenter - rawWidth * 0.5) / EXODUS_CANYON_STEP_Z) * EXODUS_CANYON_STEP_Z;
  while (zSouth - zNorth < 11.0) {
    zSouth += EXODUS_CANYON_STEP_Z;
    if (zSouth - zNorth < 11.0) zNorth -= EXODUS_CANYON_STEP_Z;
  }

  return {
    zCenter: (zSouth + zNorth) * 0.5,
    width: zSouth - zNorth,
    zSouth,
    zNorth
  };
}

function pushExodusQuad(posArr, uvArr, idxArr, p0, p1, p2, p3, uv0, uv1, uv2, uv3) {
  const base = posArr.length / 3;
  posArr.push(
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2]
  );
  uvArr.push(
    uv0[0], uv0[1],
    uv1[0], uv1[1],
    uv2[0], uv2[1],
    uv3[0], uv3[1]
  );
  idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function buildCurvedExodusDesertBand(halfW, xSteps, getZSouthFn, getZNorthFn, sandMat) {
  const colCount = Math.max(1, Math.round((halfW * 2) / EXODUS_CANYON_STEP_X));
  const stepX = (halfW * 2) / colCount;
  const positions = [];
  const uvs = [];
  const indices = [];
  const uvScale = 0.18;
  const slopeSouthZ = (typeof exodusStage1SlopeMeta !== 'undefined' && exodusStage1SlopeMeta && typeof exodusStage1SlopeMeta.southZ === 'number')
    ? exodusStage1SlopeMeta.southZ
    : null;

  for (let ix = 0; ix < colCount; ix++) {
    const x0 = -halfW + ix * stepX;
    const x1 = x0 + stepX;
    const xc = (x0 + x1) * 0.5;
    const zS = getZSouthFn(xc);
    const zN = getZNorthFn(xc);
    if (zS <= zN + 0.01) continue;

    const segments = (slopeSouthZ !== null && zS > slopeSouthZ + 0.01 && zN < slopeSouthZ - 0.01)
      ? [[slopeSouthZ, zS], [zN, slopeSouthZ]]
      : [[zN, zS]];

    for (let s = 0; s < segments.length; s++) {
      const segN = segments[s][0];
      const segS = segments[s][1];
      const yS = getBaseGroundHeight(xc, segS);
      const yN = getBaseGroundHeight(xc, segN);
      // 위(+Y)를 향하는 비공유 직교 사각 쿼드 (플랫 복셀 음영 + 1:1 정사각 모래 UV)
      pushExodusQuad(
        positions, uvs, indices,
        [x0, yS, segS],
        [x1, yS, segS],
        [x1, yN, segN],
        [x0, yN, segN],
        [x0 * uvScale, segS * uvScale],
        [x1 * uvScale, segS * uvScale],
        [x1 * uvScale, segN * uvScale],
        [x0 * uvScale, segN * uvScale]
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, sandMat);
  mesh.receiveShadow = true;
  worldGroup.add(mesh);
  return mesh;
}

function buildCurvedCliffWallRibbon(halfW, xSteps, getZEdgeFn, faceNorth, wallMat, rimMat, skipRimSpans = []) {
  const colCount = Math.max(1, Math.round((halfW * 2) / EXODUS_CANYON_STEP_X));
  const stepX = (halfW * 2) / colCount;
  const zEdges = new Array(colCount);
  for (let ix = 0; ix < colCount; ix++) {
    const xc = -halfW + (ix + 0.5) * stepX;
    zEdges[ix] = getZEdgeFn(xc);
  }

  // 3단 복셀 지층 색상: 상단 사암 -> 중단 적갈색 절벽 -> 하단 깊은 암반
  const strataDefs = [
    { d0: 0.0, d1: 2.6, mat: makeExodusTileVoxelMat('#b45309', '#92400e'), positions: [], uvs: [], indices: [] },
    { d0: 2.6, d1: 9.0, mat: wallMat || makeExodusTileVoxelMat('#78350f', '#451a03'), positions: [], uvs: [], indices: [] },
    { d0: 9.0, d1: 22.0, mat: makeExodusTileVoxelMat('#451a03', '#292524'), positions: [], uvs: [], indices: [] }
  ];
  const wallUvScale = 0.5;

  // 1) 정면 수직 절벽면 (-Z 또는 +Z)
  for (let ix = 0; ix < colCount; ix++) {
    const x0 = -halfW + ix * stepX;
    const x1 = x0 + stepX;
    const z = zEdges[ix];
    const yTop = getBaseGroundHeight((x0 + x1) * 0.5, z);

    for (let s = 0; s < strataDefs.length; s++) {
      const st = strataDefs[s];
      const y0 = yTop - st.d0;
      const y1 = yTop - st.d1;
      if (faceNorth) {
        // 남쪽 절벽 벽면 -> 협곡 안쪽(-Z) 외향 노멀
        pushExodusQuad(
          st.positions, st.uvs, st.indices,
          [x0, y0, z],
          [x1, y0, z],
          [x1, y1, z],
          [x0, y1, z],
          [x0 * wallUvScale, y0 * wallUvScale],
          [x1 * wallUvScale, y0 * wallUvScale],
          [x1 * wallUvScale, y1 * wallUvScale],
          [x0 * wallUvScale, y1 * wallUvScale]
        );
      } else {
        // 북쪽 절벽 벽면 -> 협곡 안쪽(+Z) 외향 노멀
        pushExodusQuad(
          st.positions, st.uvs, st.indices,
          [x0, y0, z],
          [x0, y1, z],
          [x1, y1, z],
          [x1, y0, z],
          [x0 * wallUvScale, y0 * wallUvScale],
          [x0 * wallUvScale, y1 * wallUvScale],
          [x1 * wallUvScale, y1 * wallUvScale],
          [x1 * wallUvScale, y0 * wallUvScale]
        );
      }
    }
  }

  // 2) 인접 컬럼 간 계단 단차 수직 옆면 (+X / -X) — 어느 각도에서 봐도 완전한 직교 복셀 입체감 유지
  for (let ix = 0; ix < colCount - 1; ix++) {
    const zL = zEdges[ix];
    const zR = zEdges[ix + 1];
    if (Math.abs(zL - zR) < 0.01) continue;

    const xJoin = -halfW + (ix + 1) * stepX;
    const zMin = Math.min(zL, zR);
    const zMax = Math.max(zL, zR);
    const yTopMin = getBaseGroundHeight(xJoin, zMin);
    const yTopMax = getBaseGroundHeight(xJoin, zMax);
    const facePlusX = faceNorth ? (zL < zR) : (zL > zR);

    for (let s = 0; s < strataDefs.length; s++) {
      const st = strataDefs[s];
      const yMin0 = yTopMin - st.d0;
      const yMin1 = yTopMin - st.d1;
      const yMax0 = yTopMax - st.d0;
      const yMax1 = yTopMax - st.d1;
      if (facePlusX) {
        pushExodusQuad(
          st.positions, st.uvs, st.indices,
          [xJoin, yMax0, zMax],
          [xJoin, yMax1, zMax],
          [xJoin, yMin1, zMin],
          [xJoin, yMin0, zMin],
          [zMax * wallUvScale, yMax0 * wallUvScale],
          [zMax * wallUvScale, yMax1 * wallUvScale],
          [zMin * wallUvScale, yMin1 * wallUvScale],
          [zMin * wallUvScale, yMin0 * wallUvScale]
        );
      } else {
        pushExodusQuad(
          st.positions, st.uvs, st.indices,
          [xJoin, yMin0, zMin],
          [xJoin, yMin1, zMin],
          [xJoin, yMax1, zMax],
          [xJoin, yMax0, zMax],
          [zMin * wallUvScale, yMin0 * wallUvScale],
          [zMin * wallUvScale, yMin1 * wallUvScale],
          [zMax * wallUvScale, yMax1 * wallUvScale],
          [zMax * wallUvScale, yMax0 * wallUvScale]
        );
      }
    }
  }

  for (let s = 0; s < strataDefs.length; s++) {
    const st = strataDefs[s];
    if (st.indices.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(st.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(st.uvs, 2));
    geo.setIndex(st.indices);
    geo.computeVertexNormals();
    const wallMesh = new THREE.Mesh(geo, st.mat);
    wallMesh.receiveShadow = true;
    worldGroup.add(wallMesh);
  }

  // 3) 픽셀 계단 윤곽을 따라 끊김 없이 이어지는 L자형 상단 사암 복셀 테두리 (다리 구간 제외)
  const rimPos = [];
  const rimUvs = [];
  const rimIdx = [];
  const rimDepth = 0.80;
  const rimTopOff = 0.14;
  const rimBotOff = 0.0;
  const isSkipped = new Array(colCount);
  for (let ix = 0; ix < colCount; ix++) {
    const sx0 = -halfW + ix * stepX;
    const sx1 = sx0 + stepX;
    isSkipped[ix] = skipRimSpans.some(sp => sx1 > sp.minX && sx0 < sp.maxX);
  }

  const pushSlopedRimBox = (rx0, rx1, rzN, rzS, emitL, emitR, emitS, emitN) => {
    const midX = (rx0 + rx1) * 0.5;
    const yN = getBaseGroundHeight(midX, rzN);
    const yS = getBaseGroundHeight(midX, rzS);
    const yNT = yN + rimTopOff, yNB = yN + rimBotOff;
    const yST = yS + rimTopOff, ySB = yS + rimBotOff;

    // 상면 (+Y)
    pushExodusQuad(
      rimPos, rimUvs, rimIdx,
      [rx0, yST, rzS], [rx1, yST, rzS], [rx1, yNT, rzN], [rx0, yNT, rzN],
      [rx0 * wallUvScale, rzS * wallUvScale], [rx1 * wallUvScale, rzS * wallUvScale],
      [rx1 * wallUvScale, rzN * wallUvScale], [rx0 * wallUvScale, rzN * wallUvScale]
    );
    if (emitN) {
      pushExodusQuad(
        rimPos, rimUvs, rimIdx,
        [rx0, yNT, rzN], [rx1, yNT, rzN], [rx1, yNB, rzN], [rx0, yNB, rzN],
        [rx0 * wallUvScale, yNT * wallUvScale], [rx1 * wallUvScale, yNT * wallUvScale],
        [rx1 * wallUvScale, yNB * wallUvScale], [rx0 * wallUvScale, yNB * wallUvScale]
      );
    }
    if (emitS) {
      pushExodusQuad(
        rimPos, rimUvs, rimIdx,
        [rx0, yST, rzS], [rx0, ySB, rzS], [rx1, ySB, rzS], [rx1, yST, rzS],
        [rx0 * wallUvScale, yST * wallUvScale], [rx0 * wallUvScale, ySB * wallUvScale],
        [rx1 * wallUvScale, ySB * wallUvScale], [rx1 * wallUvScale, yST * wallUvScale]
      );
    }
    if (emitL) {
      pushExodusQuad(
        rimPos, rimUvs, rimIdx,
        [rx0, yNT, rzN], [rx0, yNB, rzN], [rx0, ySB, rzS], [rx0, yST, rzS],
        [rzN * wallUvScale, yNT * wallUvScale], [rzN * wallUvScale, yNB * wallUvScale],
        [rzS * wallUvScale, ySB * wallUvScale], [rzS * wallUvScale, yST * wallUvScale]
      );
    }
    if (emitR) {
      pushExodusQuad(
        rimPos, rimUvs, rimIdx,
        [rx1, yST, rzS], [rx1, ySB, rzS], [rx1, yNB, rzN], [rx1, yNT, rzN],
        [rzS * wallUvScale, yST * wallUvScale], [rzS * wallUvScale, ySB * wallUvScale],
        [rzN * wallUvScale, yNB * wallUvScale], [rzN * wallUvScale, yNT * wallUvScale]
      );
    }
  };

  for (let ix = 0; ix < colCount; ix++) {
    if (isSkipped[ix]) continue;
    const rx0 = -halfW + ix * stepX;
    const rx1 = rx0 + stepX;
    const rzN = faceNorth ? zEdges[ix] : (zEdges[ix] - rimDepth);
    const rzS = faceNorth ? (zEdges[ix] + rimDepth) : zEdges[ix];
    const emitL = (ix === 0 || isSkipped[ix - 1] || Math.abs(zEdges[ix - 1] - zEdges[ix]) > 0.01);
    const emitR = (ix === colCount - 1 || isSkipped[ix + 1] || Math.abs(zEdges[ix + 1] - zEdges[ix]) > 0.01);
    pushSlopedRimBox(rx0, rx1, rzN, rzS, emitL, emitR, true, true);
  }

  for (let ix = 0; ix < colCount - 1; ix++) {
    if (isSkipped[ix] || isSkipped[ix + 1]) continue;
    const zL = zEdges[ix];
    const zR = zEdges[ix + 1];
    if (Math.abs(zL - zR) < 0.01) continue;

    const xJoin = -halfW + (ix + 1) * stepX;
    const facePlusX = faceNorth ? (zL < zR) : (zL > zR);
    const rx0 = facePlusX ? (xJoin - rimDepth) : xJoin;
    const rx1 = facePlusX ? xJoin : (xJoin + rimDepth);
    const rzN = faceNorth ? (Math.min(zL, zR) + rimDepth) : (Math.min(zL, zR) - rimDepth);
    const rzS = faceNorth ? (Math.max(zL, zR) + rimDepth) : (Math.max(zL, zR) - rimDepth);
    if (rzS > rzN + 0.01) {
      pushSlopedRimBox(rx0, rx1, rzN, rzS, true, true, true, true);
    }
  }

  if (rimIdx.length > 0) {
    const rimGeo = new THREE.BufferGeometry();
    rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
    rimGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rimUvs, 2));
    rimGeo.setIndex(rimIdx);
    rimGeo.computeVertexNormals();
    const rimMesh = new THREE.Mesh(rimGeo, rimMat || makeExodusTileVoxelMat('#b45309', '#78350f'));
    rimMesh.receiveShadow = true;
    worldGroup.add(rimMesh);
  }
}

function createChasmWithBridgePuzzle(zCenter, trenchDepthW, halfMapW, bridgeConfigs, isCliffChasm = false, canyonDef = null) {
  const sampleEdge = (x) => canyonDef
    ? getExodusCanyonEdges(canyonDef, x)
    : { zCenter, width: trenchDepthW, zSouth: zCenter + trenchDepthW / 2, zNorth: zCenter - trenchDepthW / 2 };

  const bridgeSkipSpans = (bridgeConfigs || []).map(cfg => ({
    minX: cfg.x - cfg.w * 0.5 - 0.45,
    maxX: cfg.x + cfg.w * 0.5 + 0.45
  }));

  if (isCliffChasm) {
    const cliffWallMat = makeExodusTileVoxelMat('#78350f', '#451a03');
    const rimMat = makeExodusTileVoxelMat('#b45309', '#78350f');
    const sideCanyonMat = matVoxelCached('#92400e', '#78350f');
    const abyssMat = matVoxelCached('#1c1917', '#0c0a09');

    if (canyonDef) {
      const xSteps = 56;
      buildCurvedCliffWallRibbon(halfMapW, xSteps, (x) => sampleEdge(x).zSouth, true, cliffWallMat, rimMat, bridgeSkipSpans);
      buildCurvedCliffWallRibbon(halfMapW, xSteps, (x) => sampleEdge(x).zNorth, false, cliffWallMat, rimMat, bridgeSkipSpans);

      let maxSouth = -9999, minNorth = 9999;
      for (let sx = -halfMapW; sx <= halfMapW; sx += 2) {
        const e = sampleEdge(sx);
        if (e.zSouth > maxSouth) maxSouth = e.zSouth;
        if (e.zNorth < minNorth) minNorth = e.zNorth;
      }
      const envCenter = (maxSouth + minNorth) * 0.5;
      const envDepth = (maxSouth - minNorth) + 6.0;
      const yMidEnv = getBaseGroundHeight(0, envCenter);
      worldGroup.add(
        createBox(halfMapW * 2 + 52, 6, envDepth, abyssMat, 0, yMidEnv - 15.0, envCenter, false),
        createBox(16, 40, envDepth, sideCanyonMat, -(halfMapW + 8.2), yMidEnv - 6.5, envCenter),
        createBox(16, 40, envDepth, sideCanyonMat,  (halfMapW + 8.2), yMidEnv - 6.5, envCenter)
      );
    } else {
      const zSouthEdge = zCenter + trenchDepthW / 2, zNorthEdge = zCenter - trenchDepthW / 2;
      const ySouth = getBaseGroundHeight(0, zSouthEdge), yNorth = getBaseGroundHeight(0, zNorthEdge), yMid = (ySouth + yNorth) * 0.5;
      worldGroup.add(
        createBox(halfMapW * 2 - 0.2, 36, 0.8, cliffWallMat, 0, ySouth - 18.08, zSouthEdge + 0.4),
        createBox(halfMapW * 2 - 0.2, 36, 0.8, cliffWallMat, 0, yNorth - 18.08, zNorthEdge - 0.4),
        createBox(halfMapW * 2 + 52, 6, trenchDepthW + 8, abyssMat, 0, yMid - 15.0, zCenter, false),
        createBox(16, 40, trenchDepthW + 1.4, sideCanyonMat, -(halfMapW + 8.2), yMid - 6.5, zCenter),
        createBox(16, 40, trenchDepthW + 1.4, sideCanyonMat,  (halfMapW + 8.2), yMid - 6.5, zCenter)
      );
    }

    // [요청 반영] 협곡 안쪽 벽면과 바닥에 거친 암석 복셀(돌출 암반·계단식 바위)을 군데군데 배치!
    const rockMats = [
      matVoxelCached('#9a3412', '#7c2d12'),
      matVoxelCached('#78350f', '#451a03'),
      matVoxelCached('#b45309', '#92400e'),
      matVoxelCached('#57534e', '#44403c')
    ];
    const vHash = (n) => {
      const s = Math.sin(n * 127.1 + zCenter * 31.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const innerVoxGrp = new THREE.Group();
    innerVoxGrp.userData._canyonInnerVoxels = true;
    let vSeed = 1;
    for (let sx = -halfMapW + 3.0; sx <= halfMapW - 3.0; sx += 4.0) {
      const e = sampleEdge(sx);
      const underBridge = bridgeSkipSpans.some(sp => sx >= sp.minX - 0.8 && sx <= sp.maxX + 0.8);
      // 1) 남쪽/북쪽 절벽 안쪽 벽면 돌출 암석 복셀 (다리 아래는 다리 상판과 겹치지 않도록 2.6m 아래로만 배치)
      [
        { zEdge: e.zSouth, dir: -1, yBase: getBaseGroundHeight(sx, e.zSouth) },
        { zEdge: e.zNorth, dir:  1, yBase: getBaseGroundHeight(sx, e.zNorth) }
      ].forEach((side, sIdx) => {
        const h0 = vHash(vSeed++);
        if (h0 < 0.24) return; // 군데군데 자연스러운 빈틈 유지
        const bw = 1.4 + vHash(vSeed++) * 2.4;
        const bh = 1.8 + vHash(vSeed++) * 3.8;
        const bd = 0.9 + vHash(vSeed++) * 1.4;
        const minDrop = underBridge ? 3.2 : 1.5;
        const dropY = minDrop + vHash(vSeed++) * 5.8;
        const mat = rockMats[(Math.floor(vHash(vSeed++) * rockMats.length) + sIdx) % rockMats.length];
        const rock = createBox(
          bw, bh, bd, mat,
          sx + (vHash(vSeed++) - 0.5) * 0.45,
          side.yBase - dropY - bh * 0.5,
          side.zEdge + side.dir * (bd * 0.42 + 0.12),
          false
        );
        innerVoxGrp.add(rock);

        // 하단 보조 바위 턱(계단식 거친 단층 느낌)
        if (vHash(vSeed++) > 0.42) {
          const bw2 = bw * (0.65 + vHash(vSeed++) * 0.55);
          const bh2 = 1.4 + vHash(vSeed++) * 2.6;
          const bd2 = bd + 0.55 + vHash(vSeed++) * 0.85;
          const rock2 = createBox(
            bw2, bh2, bd2, rockMats[vSeed % rockMats.length],
            sx + (vHash(vSeed++) - 0.5) * 0.45,
            side.yBase - dropY - bh - bh2 * 0.35,
            side.zEdge + side.dir * (bd2 * 0.48 + 0.20),
            false
          );
          innerVoxGrp.add(rock2);
        }
      });

      // 2) 협곡 깊은 바닥 바위 덩어리(점프 발판 불가한 깊은 저지대에만 군데군데 배치)
      if (vHash(vSeed++) > 0.52) {
        const midZ = (e.zSouth + e.zNorth) * 0.5 + (vHash(vSeed++) - 0.5) * Math.max(1.5, (e.zSouth - e.zNorth) * 0.35);
        const yFloor = getBaseGroundHeight(sx, midZ) - 11.8;
        const fw = 1.6 + vHash(vSeed++) * 2.4;
        const fh = 1.6 + vHash(vSeed++) * 3.2;
        const fd = 1.6 + vHash(vSeed++) * 2.4;
        innerVoxGrp.add(createBox(fw, fh, fd, rockMats[vSeed % rockMats.length], sx, yFloor + fh * 0.5, midZ, false));
      }
    }
    worldGroup.add(innerVoxGrp);
  }

  // 시각적 픽셀 계단(2.0m 컬럼) 경계와 100% 일치하는 직교 충돌체 분할 등록
  const pushCurvedChasmColliders = (xStart, xEnd) => {
    if (xEnd <= xStart + 0.05) return;
    if (!canyonDef) {
      colliders.push({ minX: xStart, maxX: xEnd, minZ: zCenter - trenchDepthW / 2 - 0.4, maxZ: zCenter + trenchDepthW / 2 + 0.4 });
      return;
    }
    const colStart = Math.floor(xStart / EXODUS_CANYON_STEP_X);
    const colEnd = Math.ceil(xEnd / EXODUS_CANYON_STEP_X);
    for (let ci = colStart; ci < colEnd; ci++) {
      const sx0 = Math.max(xStart, ci * EXODUS_CANYON_STEP_X);
      const sx1 = Math.min(xEnd, (ci + 1) * EXODUS_CANYON_STEP_X);
      if (sx1 <= sx0 + 0.05) continue;
      const e = sampleEdge((ci + 0.5) * EXODUS_CANYON_STEP_X);
      colliders.push({ minX: sx0, maxX: sx1, minZ: e.zNorth - 0.30, maxZ: e.zSouth + 0.30 });
    }
  };

  const sorted = [...bridgeConfigs].sort((a, b) => a.x - b.x);
  let curX = -halfMapW;
  sorted.forEach((cfg) => {
    const bLeft = cfg.x - cfg.w / 2, bRight = cfg.x + cfg.w / 2;
    pushCurvedChasmColliders(curX, bLeft);
    curX = bRight;

    // 다리 폭 구간 내 곡선 절벽의 남·북 최대 경계를 측정해 현지 골짜기 너비에 정확히 비례하는 다리 스팬 계산
    let localSouth = -9999, localNorth = 9999;
    const samples = 7;
    for (let s = 0; s < samples; s++) {
      const sx = bLeft + (s / (samples - 1)) * cfg.w;
      const e = sampleEdge(sx);
      if (e.zSouth > localSouth) localSouth = e.zSouth;
      if (e.zNorth < localNorth) localNorth = e.zNorth;
    }
    const localCenter = (localSouth + localNorth) * 0.5;
    const localDepth = Math.max(10.8, localSouth - localNorth);
    const bridgeOverhang = 0.75; // 곡선 절벽 양쪽 끝에 단단히 맞물리는 여유 길이
    const bridgeTotalLen = localDepth + bridgeOverhang * 2;

    const ySouth = getBaseGroundHeight(cfg.x, localSouth);
    const yNorth = getBaseGroundHeight(cfg.x, localNorth);
    const yMid = (ySouth + yNorth) * 0.5;
    const slopeAngle = Math.atan2(yNorth - ySouth, localDepth);

    const bridgeCollider = { minX: bLeft - 0.2, maxX: bRight + 0.2, minZ: localNorth - 0.35, maxZ: localSouth + 0.35, active: true };
    colliders.push(bridgeCollider);

    const bpGroup = new THREE.Group();
    const solidGroup = new THREE.Group();
    worldGroup.add(bpGroup, solidGroup);

    const reqCount = cfg.reqBlocks || 2;
    const lbl = createWorldLabel(`🪵 ${cfg.title} (0/${reqCount}개 · 통나무 모아 건설)`);
    const zoneObj = {
      id: cfg.id,
      title: cfg.title,
      x: cfg.x,
      w: cfg.w,
      zCenter: localCenter,
      zSouthEdge: localSouth,
      zNorthEdge: localNorth,
      ySouth,
      yNorth,
      yMid,
      trenchDepthW: localDepth,
      bridgeTotalLen,
      canyonDef,
      pos: new THREE.Vector3(cfg.x, ySouth + 0.5, localSouth + 1.5),
      centerPos: new THREE.Vector3(cfg.x, yMid + 0.5, localCenter),
      reqBlocks: reqCount,
      placedBlocks: 0,
      built: false,
      colliderRef: bridgeCollider,
      bpGroup,
      solidGroup,
      label: lbl,
      rebuildBridgeMesh: function () {
        while (this.solidGroup.children.length > 0) this.solidGroup.remove(this.solidGroup.children[0]);
        while (this.bpGroup.children.length > 0) this.bpGroup.remove(this.bpGroup.children[0]);

        const ratio = Math.min(1, Math.max(0, this.placedBlocks / this.reqBlocks));
        const startZ = this.zSouthEdge + bridgeOverhang;
        const endZ = this.zNorthEdge - bridgeOverhang;
        const spanLen = startZ - endZ;

        let builtNorthZ = startZ;
        if (ratio > 0) {
          // 필요 재료 수량(reqBlocks)은 그대로 유지하되, 골짜기 너비(spanLen)에 정확히 비례해 1칸씩 완성!
          const builtLen = spanLen * ratio;
          const curCenterZ = startZ - builtLen * 0.5;
          builtNorthZ = startZ - builtLen;
          const curY = getBaseGroundHeight(this.x, curCenterZ);
          const plankMat = new THREE.MeshLambertMaterial({ map: makeLogBarkTex() });
          const railMat = matVoxelCached('#5c2d0c', '#451a03');
          const tieMat = matVoxelCached('#92400e', '#78350f');

          const plank = createBox(this.w, 0.48, builtLen, plankMat, this.x, curY - 0.10, curCenterZ);
          const railL = createBox(0.32, 0.65, builtLen, railMat, this.x - this.w / 2 + 0.18, curY + 0.34, curCenterZ);
          const railR = createBox(0.32, 0.65, builtLen, railMat, this.x + this.w / 2 - 0.18, curY + 0.34, curCenterZ);
          plank.rotation.x = slopeAngle; railL.rotation.x = slopeAngle; railR.rotation.x = slopeAngle;
          this.solidGroup.add(plank, railL, railR);

          // 골짜기 폭에 비례해 배치되는 가로 침목 & 난간 기둥 디테일
          const segCount = Math.max(1, this.placedBlocks);
          const segStep = spanLen / this.reqBlocks;
          for (let k = 0; k < segCount; k++) {
            const kz = startZ - (k + 0.5) * segStep;
            const ky = getBaseGroundHeight(this.x, kz);
            const postL = createBox(0.36, 1.05, 0.36, railMat, this.x - this.w / 2 + 0.18, ky + 0.50, kz, false);
            const postR = createBox(0.36, 1.05, 0.36, railMat, this.x + this.w / 2 - 0.18, ky + 0.50, kz, false);
            const crossTie = createBox(this.w - 0.5, 0.12, Math.min(0.45, segStep * 0.22), tieMat, this.x, ky + 0.16, kz, false);
            crossTie.rotation.x = slopeAngle;
            this.solidGroup.add(postL, postR, crossTie);
          }
        }

        if (ratio < 1) {
          this.bpGroup.visible = true;
          const remSouthZ = (ratio > 0) ? Math.min(startZ, builtNorthZ) : startZ;
          const remLen = Math.max(0.25, remSouthZ - endZ);
          const remCenterZ = (remSouthZ + endZ) * 0.5;
          const remY = getBaseGroundHeight(this.x, remCenterZ);

          const bpMesh = createBox(
            this.w, 0.35, remLen,
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38 }),
            this.x, remY + 0.12, remCenterZ, false
          );
          const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(this.w + 0.06, 0.38, remLen + 0.06));
          const bpOutline = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xe0f2fe }));
          bpOutline.position.set(this.x, remY + 0.12, remCenterZ);
          bpMesh.rotation.x = slopeAngle;
          bpOutline.rotation.x = slopeAngle;
          this.bpGroup.add(bpMesh, bpOutline);
        } else {
          this.bpGroup.visible = false;
        }
      }
    };
    zoneObj.rebuildBridgeMesh();
    buildZones.push(zoneObj);
  });
  pushCurvedChasmColliders(curX, halfMapW);
}

function spawnExodusSkyCloudsAndGulls(northZ) {
  [[-65, 24, northZ - 35], [-25, 27, northZ - 55], [20, 25, northZ - 40], [68, 28, northZ - 50], [-45, 30, northZ - 85], [40, 29, northZ - 90], [0, 32, northZ - 110]].forEach(([cx, cy, cz], idx) => {
    const cGrp = createFluffyCloudGroup(1.1 + (idx % 3) * 0.2, false);
    cGrp.position.set(cx, cy, cz);
    worldGroup.add(cGrp);
  });
  const wingMat = matVoxelCached('#ffffff', '#e2e8f0'), beakMat = matVoxelCached('#f59e0b');
  for (let i = 0; i < 10; i++) {
    const gull = new THREE.Group();
    const lWing = createBox(1.15, 0.1, 0.38, wingMat, -0.62, 0.06, 0, false), rWing = createBox(1.15, 0.1, 0.38, wingMat, 0.62, 0.06, 0, false);
    gull.add(createBox(0.35, 0.25, 0.85, wingMat, 0, 0, 0, false), createBox(0.16, 0.12, 0.28, beakMat, 0, 0.02, 0.52, false), lWing, rWing);
    const gx = -55 + i * 12, gy = 11 + (i % 3) * 2.5, gz = northZ - 18 - (i % 4) * 16;
    gull.position.set(gx, gy, gz);
    gull.userData = { baseX: gx, baseY: gy, baseZ: gz, phase: i * 0.85, lWing, rWing };
    worldGroup.add(gull);
    exodusSeagulls.push(gull);
  }
}

function buildExodusStage1World() {
  clearWorld();
  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.Fog(0x38bdf8, 80, 240);

  const isKinder = (currentMode === 'kinder');
  const isExtended = !isKinder;
  const halfW = isExtended ? 34 : 26, southZ = isExtended ? 88 : 42, northZ = isExtended ? -80 : -34;
  const topHillY = isExtended ? 15.0 : 8.5, bottomShoreY = 0.6;

  exodusStage1SlopeMeta = { northZ, southZ, topY: topHillY, bottomY: bottomShoreY };
  currentMapRectBounds = { minX: -halfW + 1.8, maxX: halfW - 1.8, minZ: northZ + 1.5, maxZ: southZ - 1.5 };

  buildEgyptianPyramidBackdrop(southZ, topHillY, 1.0);

  // [요청 반영] 소년반(및 확장 모드)의 3개 골짜기 모양을 각각 다르게(S곡선 · 아치형 · 사행 이중굴곡) 구성하고
  //            픽셀 계단식(2.0m x 1.0m) 복셀 굴곡 & 점프 불가 최소 폭(>= 11.0m)을 적용!
  const cliffDefinitions = isExtended
    ? [
        { id: 'cliff1', z:  42, depth: 13.0, shape: 's_wave',         x: (currentMode === 'senior' ? -10 : 0), bridgeW: 6.4, req: EXODUS_STAGE1_BRIDGE_BLOCKS, title: '첫 번째 곡선 협곡 다리' },
        { id: 'cliff2', z:  -2, depth: 13.2, shape: 'arch_bow',       x: (currentMode === 'senior' ?  11 : 0), bridgeW: 6.4, req: EXODUS_STAGE1_BRIDGE_BLOCKS, title: '두 번째 아치 협곡 다리' },
        { id: 'cliff3', z: -46, depth: 13.1, shape: 'zigzag_meander', x: (currentMode === 'senior' ?  -8 : 0), bridgeW: 6.4, req: EXODUS_STAGE1_BRIDGE_BLOCKS, title: '세 번째 굽이 협곡 다리' }
      ]
    : [ { id: 'cliff1', z: -2, depth: 12.2, shape: 'gentle_curve', x: 0, bridgeW: 6.4, req: 8, title: '광야 곡선 협곡 통나무다리' } ];

  // 픽셀 계단 협곡 경계(zSouth(x) ~ zNorth(x))에 완벽히 밀착되는 직교 사막 지형 밴드 생성 (1:1 정사각 모래 UV)
  const sandMat = makeExodusSquareSandMat();
  const xSteps = 56;
  for (let b = 0; b <= cliffDefinitions.length; b++) {
    const getBandSouth = (b === 0)
      ? (() => southZ + 22)
      : ((x) => getExodusCanyonEdges(cliffDefinitions[b - 1], x).zNorth);
    const getBandNorth = (b === cliffDefinitions.length)
      ? (() => northZ)
      : ((x) => getExodusCanyonEdges(cliffDefinitions[b], x).zSouth);
    buildCurvedExodusDesertBand(halfW, xSteps, getBandSouth, getBandNorth, sandMat);
  }

  cliffDefinitions.forEach(c => {
    createChasmWithBridgePuzzle(c.z, c.depth, halfW, [{ id: c.id, x: c.x, w: 6.4, reqBlocks: c.req, title: c.title }], true, c);
  });

  if (guideArrowGroup) guideArrowGroup.visible = (currentMode !== 'senior');

  // 각 지대의 안전 Z 범위 계산 (곡선 협곡의 최대 돌출을 고려해 장애물/통나무가 절벽 안에 스폰되지 않게 함)
  const isInsideOrNearAnyCanyon = (tx, tz, pad = 2.6) => {
    return cliffDefinitions.some(cd => {
      const e = getExodusCanyonEdges(cd, tx);
      return tz <= e.zSouth + pad && tz >= e.zNorth - pad;
    });
  };

  const bandMaxSouth = (idx) => {
    if (idx === 0) return southZ - 3.5;
    let minN = 9999;
    for (let sx = -halfW; sx <= halfW; sx += 2) {
      const e = getExodusCanyonEdges(cliffDefinitions[idx - 1], sx);
      if (e.zNorth < minN) minN = e.zNorth;
    }
    return minN - 2.6;
  };
  const bandMinNorth = (idx) => {
    if (idx === cliffDefinitions.length) return northZ + 8.0;
    let maxS = -9999;
    for (let sx = -halfW; sx <= halfW; sx += 2) {
      const e = getExodusCanyonEdges(cliffDefinitions[idx], sx);
      if (e.zSouth > maxS) maxS = e.zSouth;
    }
    return maxS + 2.6;
  };

  for (let zIdx = 0; zIdx <= cliffDefinitions.length; zIdx++) {
    const zMax = bandMaxSouth(zIdx);
    const zMin = bandMinNorth(zIdx);
    if (zMax <= zMin + 1.0) continue;
    const cliff = cliffDefinitions[Math.min(zIdx, cliffDefinitions.length - 1)];
    const zoneBounds = { minX: -halfW + 4.5, maxX: halfW - 4.5, minZ: zMin, maxZ: zMax };

    const isChoppingZone = (isExtended && zIdx === 1);
    const isMixedLastZone = (isExtended && zIdx === 2);
    const rockCount = isExtended ? 10 : 3;
    const treeCount = isExtended ? ((isChoppingZone || isMixedLastZone) ? 12 : 18) : 4;
    const placedObstacles = [];

    const isNearEntryOrExit = (tx, tz) => {
      if (isInsideOrNearAnyCanyon(tx, tz, 2.8)) return true;
      if (Math.hypot(tx, tz - (southZ - 6)) < 6.2 || Math.hypot(tx, tz - (northZ + 4.5)) < 6.2) return true;
      return cliffDefinitions.some(cd => {
        const eb = getExodusCanyonEdges(cd, cd.x);
        return Math.hypot(tx - cd.x, tz - eb.zSouth) < 6.0 ||
               Math.hypot(tx - cd.x, tz - eb.zNorth) < 6.0;
      });
    };

    if (zIdx < cliffDefinitions.length) {
      let itemTypes = [];
      if (isKinder) {
        itemTypes = shuffleArray(['block', 'block', 'block', 'block', 'tree', 'tree', 'tree', 'tree']);
      } else if (isChoppingZone) {
        itemTypes = Array(cliff.req).fill('tree');
      } else if (isMixedLastZone) {
        itemTypes = shuffleArray(['block', 'block', 'block', 'block', 'tree', 'tree']);
      } else {
        itemTypes = Array(cliff.req).fill('block');
      }

      const itemSpacing = isKinder ? 5.2 : 6.0;
      itemTypes.forEach(kind => {
        const [bx, bz] = pickRandomStage1Spot(zoneBounds, placedObstacles, itemSpacing, isNearEntryOrExit);
        placedObstacles.push([bx, bz]);
        if (kind === 'tree') spawnChoppableTree(bx, bz);
        else spawnCollectibleBlock(bx, bz, zoneBounds, '🪵 통나무 건축물');
      });
    }

    for (let r = 0; r < rockCount; r++) {
      for (let att = 0; att < 45; att++) {
        const rx = zoneBounds.minX + Math.random() * (zoneBounds.maxX - zoneBounds.minX);
        const rz = zoneBounds.minZ + Math.random() * (zoneBounds.maxZ - zoneBounds.minZ);
        if (isNearEntryOrExit(rx, rz)) continue;
        if (placedObstacles.some(p => Math.hypot(rx - p[0], rz - p[1]) < 4.4)) continue;
        placedObstacles.push([rx, rz]);
        addVariedRockObstacle(rx, rz, Math.floor(Math.random() * 4));
        break;
      }
    }

    for (let t = 0; t < treeCount; t++) {
      for (let att = 0; att < 45; att++) {
        const tx = zoneBounds.minX + Math.random() * (zoneBounds.maxX - zoneBounds.minX);
        const tz = zoneBounds.minZ + Math.random() * (zoneBounds.maxZ - zoneBounds.minZ);
        if (isNearEntryOrExit(tx, tz)) continue;
        if (placedObstacles.some(p => Math.hypot(tx - p[0], tz - p[1]) < 3.4)) continue;
        placedObstacles.push([tx, tz]);
        addPalmTree(tx, tz, 0.85 + Math.random() * 0.45, true);
        break;
      }
    }
  }

  let hillStepIdx = 0;
  const sideHillMat = matVoxelCached('#d97706', '#92400e');
  for (let z = northZ - 8; z <= southZ + 16; z += 10) {
    hillStepIdx++;
    const by = getBaseGroundHeight(0, z);
    const xJitter = (hillStepIdx % 2 === 0) ? 0.25 : 0;
    [-(halfW + 7.5 + xJitter), (halfW + 7.5 + xJitter)].forEach(bx => {
      const h1 = 6 + (Math.abs(Math.round(bx + z)) % 4);
      const hill = createBox(14.5, h1 + 36, 9.8, sideHillMat, bx, by + h1 / 2 - 14, z, false);
      hill.receiveShadow = true;
      worldGroup.add(hill);
      const treeClusters = isExtended ? 3 : 1;
      for (let tc = 0; tc < treeClusters; tc++) {
        const rx = bx + (bx < 0 ? 2 : -2) + (Math.random() - 0.5) * 4.5;
        const rz = z + (Math.random() - 0.5) * 7.5;
        addPalmTree(rx, rz, 1.0 + Math.random() * 0.35, true);
      }
    });
  }

  const seaWidth = 320, seaDepth = 160, seaCenterZ = northZ - seaDepth / 2, halfSeaW = seaWidth / 2;
  worldGroup.add(createBox(36, 1.0, seaDepth, matVoxelCached('#fde047', '#ca8a04'), 0, bottomShoreY - 0.8, seaCenterZ, false));

  const seaSurfaceMat = matVoxelCached('#0284c7', '#0369a1'), seaWallMat = new THREE.MeshLambertMaterial({ map: makeArkWallTex('#0284c7', '#38bdf8') }), foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const leftSeaGroup = new THREE.Group(), rightSeaGroup = new THREE.Group();
  leftSeaGroup.add(createBox(halfSeaW, 3.2, seaDepth, seaSurfaceMat, -halfSeaW / 2, bottomShoreY - 1.5, seaCenterZ, false));
  rightSeaGroup.add(createBox(halfSeaW, 3.2, seaDepth, seaSurfaceMat, halfSeaW / 2, bottomShoreY - 1.5, seaCenterZ, false));

  const leftWaterWall = createBox(2.4, 1.0, seaDepth, seaWallMat, -1.2, bottomShoreY - 0.2, seaCenterZ, false);
  leftWaterWall.add(createBox(2.6, 0.35, seaDepth, foamMat, -1.2, bottomShoreY + 0.4, seaCenterZ, false)); leftWaterWall.visible = false;
  const rightWaterWall = createBox(2.4, 1.0, seaDepth, seaWallMat, 1.2, bottomShoreY - 0.2, seaCenterZ, false);
  rightWaterWall.add(createBox(2.6, 0.35, seaDepth, foamMat, 1.2, bottomShoreY + 0.4, seaCenterZ, false)); rightWaterWall.visible = false;

  leftSeaGroup.add(leftWaterWall); rightSeaGroup.add(rightWaterWall);
  worldGroup.add(leftSeaGroup, rightSeaGroup);
  Object.assign(seaPartingCutscene, { leftSeaGroup, rightSeaGroup, leftWaterWall, rightWaterWall });

  spawnExodusSkyCloudsAndGulls(northZ);

  const goalZ = northZ + 4.5, goalY = getBaseGroundHeight(0, goalZ);
  const pointPad = createBox(3.6, 0.22, 3.6, matVoxelCached('#fde047', '#f59e0b'), 0, goalY + 0.11, goalZ, false);
  const pointRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.7, 28), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
  pointRing.rotation.x = -Math.PI / 2; pointRing.position.set(0, goalY + 0.16, goalZ);
  worldGroup.add(pointPad, pointRing);
  addWallTorch(-3.4, 0.5, goalZ); addWallTorch(3.4, 0.5, goalZ);

  targetObject = { type: 'part_sea', pos: new THREE.Vector3(0, goalY + 0.2, goalZ), label: createWorldLabel('🌊 홍해 바다 앞 도착 포인트 (지팡이 들어 바다 가르기!)'), triggered: false };

  const startZ = southZ - 6.0, startY = getBaseGroundHeight(0, startZ);
  playerPos.set(0, startY, startZ);
  lastGroundedY = startY;
  playerVelY = 0; isGrounded = true; playerFacing = Math.PI; cameraYaw = 0; cameraTargetYaw = 0;
  spawnMosesFollowers(0, startZ);
  snapCameraToPlayer();
  updateStageHUD();
}

// -------------------------------------------------------------------------
// 3. 스테이지 2: 반별 공간 차별화 + 장애물 위치 매번 랜덤 스폰 + 타임어택 진주 1초 가속
// -------------------------------------------------------------------------
function buildStage2DestinationMountainsAndSky(northZ, endHighY) {
  const mtnMat1 = matVoxelCached('#15803d', '#166534'), mtnMat2 = matVoxelCached('#64748b', '#475569'), snowCap = matVoxelCached('#f8fafc', '#e2e8f0');
  const dryLandSandMat = new THREE.MeshLambertMaterial({ map: makeDesertSandTex() });
  const dryRoadStoneMat = matVoxelCached('#eab308', '#ca8a04');
  const dryRoadPaveMat = matVoxelCached('#fde68a', '#f59e0b');
  const roadCurbMat = matVoxelCached('#a8a29e', '#78716c');
  const cliffBankMat = matVoxelCached('#d97706', '#b45309');
  const bushMat = matVoxelCached('#16a34a', '#15803d');

  // 1) 불기둥(z = northZ + 7.5) 뒤쪽 바닷길이 끝나는 지점부터 육지로 이어지는 마른 땅 언덕 지형
  worldGroup.add(
    createBox(78, 8.0, 26, dryLandSandMat, 0, endHighY - 3.6, northZ - 6, false),
    createBox(96, 11.0, 36, dryLandSandMat, 0, endHighY - 1.2, northZ - 28, false),
    createBox(26, 7.5, 22, cliffBankMat, -22, endHighY + 1.2, northZ - 15, false),
    createBox(26, 7.5, 22, cliffBankMat, 22, endHighY + 1.2, northZ - 15, false)
  );

  // 2) 불기둥 바로 뒤(z = northZ + 4.8)에서 시작해 마른 땅 언덕 위로 완만하게 올라가는 길(경사로 & 계단식 포장길)
  const stepCount = 14;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const segZ = (northZ + 4.6) - i * 2.6;
    const segY = (endHighY - 0.55) + t * 7.2;
    const roadW = 11.6 - t * 2.2;

    // 흙·모래 노반 + 밝은 사암 포장 길면
    worldGroup.add(
      createBox(roadW + 2.4, 2.4, 2.85, dryLandSandMat, 0, segY - 1.1, segZ, false),
      createBox(roadW, 0.36, 2.7, (i % 2 === 0) ? dryRoadPaveMat : dryRoadStoneMat, 0, segY + 0.12, segZ, false),
      // 길 양옆 돌 경계석(연석)
      createBox(0.75, 0.62, 2.5, roadCurbMat, -(roadW / 2 + 0.35), segY + 0.32, segZ, false),
      createBox(0.75, 0.62, 2.5, roadCurbMat, (roadW / 2 + 0.35), segY + 0.32, segZ, false)
    );

    // 길가 바위 & 풀포기 장식
    if (i % 3 === 1) {
      const sideX = roadW / 2 + 1.8;
      worldGroup.add(
        createBox(1.4, 0.9, 1.4, roadCurbMat, -sideX, segY + 0.45, segZ, false),
        createBox(1.1, 0.75, 1.1, bushMat, -sideX + 0.8, segY + 0.38, segZ + 0.9, false),
        createBox(1.4, 0.9, 1.4, roadCurbMat, sideX, segY + 0.45, segZ, false),
        createBox(1.1, 0.75, 1.1, bushMat, sideX - 0.8, segY + 0.38, segZ + 0.9, false)
      );
    }
  }

  // 언덕길 정상부 평지 광장 & 종려나무(오아시스 나무) 배치
  const topPlateauY = endHighY + 6.6;
  const topPlateauZ = northZ - 33;
  worldGroup.add(
    createBox(24, 3.2, 12, dryLandSandMat, 0, topPlateauY - 1.5, topPlateauZ, false),
    createBox(10.5, 0.35, 10.5, dryRoadPaveMat, 0, topPlateauY + 0.15, topPlateauZ, false)
  );

  const trunkMat = matVoxelCached('#78350f', '#451a03');
  [
    [-8.5, endHighY + 0.2, northZ + 1.5],
    [8.5,  endHighY + 0.2, northZ + 1.5],
    [-7.8, endHighY + 3.4, northZ - 12.0],
    [7.8,  endHighY + 3.4, northZ - 12.0],
    [-6.8, topPlateauY,    northZ - 29.0],
    [6.8,  topPlateauY,    northZ - 29.0]
  ].forEach(([tx, ty, tz]) => {
    worldGroup.add(
      createBox(0.85, 4.2, 0.85, trunkMat, tx, ty + 2.1, tz, false),
      createBox(3.4, 0.9, 3.4, bushMat, tx, ty + 4.3, tz, false),
      createBox(2.2, 0.8, 2.2, mtnMat1, tx, ty + 5.0, tz, false)
    );
  });

  // 3) 올라가는 길 양옆과 뒤쪽을 감싸는 원경 산봉우리
  [
    { x: -34, z: northZ - 26, w: 26, h: 24 },
    { x: 0,   z: northZ - 48, w: 36, h: 34 },
    { x: 34,  z: northZ - 26, w: 26, h: 24 },
    { x: -20, z: northZ - 32, w: 18, h: 20 },
    { x: 20,  z: northZ - 32, w: 18, h: 20 }
  ].forEach((p, idx) => {
    worldGroup.add(
      createBox(p.w, p.h, p.w, (idx % 2 === 0) ? mtnMat1 : mtnMat2, p.x, endHighY + p.h / 2 - 2, p.z, false),
      createBox(p.w * 0.55, p.h * 0.35, p.w * 0.55, snowCap, p.x, endHighY + p.h - 1, p.z, false)
    );
  });

  [
    [-28, 24, northZ - 18], [0, 27, northZ - 22], [28, 25, northZ - 18],
    [-15, 31, northZ - 35], [16, 30, northZ - 35],
    [-42, 26, 20], [42, 28, 25], [-35, 29, 85], [35, 27, 90], [0, 32, 130]
  ].forEach(([cx, cy, cz], i) => {
    const cl = createFluffyCloudGroup(1.15 + (i % 3) * 0.2, false);
    cl.position.set(cx, endHighY + cy, cz);
    worldGroup.add(cl);
  });
}

function spawnSpeedPearl(x, z) {
  const by = getBaseGroundHeight(x, z);
  const grp = new THREE.Group();
  const shellMat = matVoxelCached('#fbcfe8', '#f472b6');
  const pearlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.55 });

  const shellBot = createBox(1.1, 0.2, 1.1, shellMat, 0, 0.12, 0, false);
  const pearlCore = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), pearlMat);
  pearlCore.position.set(0, 0.55, 0);
  const pearlAura = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), glowMat);
  pearlAura.position.set(0, 0.55, 0);

  grp.add(shellBot, pearlCore, pearlAura);
  grp.position.set(x, by, z);
  worldGroup.add(grp);

  const lbl = createWorldLabel('🦪 바다 진주 (먹으면 1초 초고속 가속!)');
  stage2Pearls.push({ group: grp, core: pearlCore, pos: new THREE.Vector3(x, by + 0.5, z), collected: false, label: lbl });
}

let stage2WaitingGuideBeforeCountdown = false;

function startStage2Countdown() {
  stage2WaitingGuideBeforeCountdown = false;
  isPlaying = false;
  isTimeAttackActive = false;
  stage2CountdownActive = true;
  if (stage2CountdownTimer) { clearInterval(stage2CountdownTimer); stage2CountdownTimer = null; }

  const overlay = document.getElementById('stage2-countdown-overlay');
  const numEl = document.getElementById('stage2-countdown-num');
  if (overlay && numEl) {
    overlay.style.display = 'flex';
    let count = 3;
    numEl.textContent = '3';
    playSfx('count');

    stage2CountdownTimer = setInterval(() => {
      count--;
      numEl.classList.remove('count-anim');
      void numEl.offsetWidth;
      numEl.classList.add('count-anim');

      if (count > 0) {
        numEl.textContent = String(count);
        playSfx('count');
      } else if (count === 0) {
        numEl.textContent = '출발! 🏃';
        playSfx('go');
      } else {
        clearInterval(stage2CountdownTimer);
        stage2CountdownTimer = null;
        overlay.style.display = 'none';
        stage2CountdownActive = false;
        isPlaying = true;
        if (currentMode === 'timeattack') {
          timeRemaining = 22.0;
          timeAttackFirstRechargeUsed = false;
          isTimeAttackActive = true;
        }
        updateStageHUD();
        showToast(
          currentMode === 'timeattack'
            ? '🏃 출발! 진주를 먹으면 1초간 속도가 빨라져요! 불기둥까지 달리세요!'
            : '🏃 출발! 산호초와 바위는 점프하고 물구덩이는 피해 불기둥까지 달리세요!'
        );
      }
    }, 950);
  } else {
    stage2CountdownActive = false;
    isPlaying = true;
    updateStageHUD();
  }
}

function buildExodusStage2World() {
  clearWorld();
  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.Fog(0x38bdf8, 160, 720);

  const isKinder = (currentMode === 'kinder');
  const isJunior = (currentMode === 'junior');
  const isSenior = (currentMode === 'senior' || currentMode === 'timeattack');

  const halfW = 16.5;
  const southZ = isKinder ? 90 : (isSenior ? 165 : 135);
  const northZ = isKinder ? -90 : (isSenior ? -165 : -135);
  const startHighY = 11.5, midLowY = 0.0, endHighY = 11.5;

  exodusStage2SlopeMeta = { northZ, southZ, startHighY, midLowY, endHighY };
  currentMapRectBounds = { minX: -halfW + 2.2, maxX: halfW - 2.2, minZ: northZ + 2.0, maxZ: southZ - 2.0 };

  buildEgyptianPyramidBackdrop(southZ, startHighY, isKinder ? 1.4 : 1.85);
  buildStage2DestinationMountainsAndSky(northZ, endHighY);

  const mudMat = new THREE.MeshLambertMaterial({ map: makeWetMudTex() });
  for (let z = southZ + 26; z >= northZ - 16; z -= 3.0) {
    const midZ = z - 1.5;
    const mudBox = createBox(halfW * 2, 6.0, 3.15, mudMat, 0, getBaseGroundHeight(0, midZ) - 3.0, midZ, false);
    mudBox.receiveShadow = true;
    worldGroup.add(mudBox);
  }

  const waterTex = makeFlowingWaterWallTex();
  const seaWallMat = new THREE.MeshLambertMaterial({ map: waterTex, transparent: true, opacity: 0.85 });
  const seaTopMat = matVoxelCached('#0284c7', '#0369a1');
  const waveCrestMat = matVoxelCached('#38bdf8', '#7dd3fc');
  const wallLen = (southZ - northZ) + 16, wallH = 22.0;

  worldGroup.add(
    createBox(3.2, wallH, wallLen, seaWallMat, -(halfW + 1.6), wallH / 2 - 1, 0, false),
    createBox(3.2, wallH, wallLen, seaWallMat, (halfW + 1.6), wallH / 2 - 1, 0, false),
    createBox(3.4, 0.8, wallLen, seaTopMat, -(halfW + 1.6), wallH - 0.8, 0, false),
    createBox(3.4, 0.8, wallLen, seaTopMat, (halfW + 1.6), wallH - 0.8, 0, false)
  );

  const closingStartZ = northZ + 9.5;
  const closingEndZ = southZ + 8.5;
  const closingLen = closingEndZ - closingStartZ;
  const closingCenterZ = (closingStartZ + closingEndZ) * 0.5;
  const closingHalfW = halfW + 1.5;

  const leftClosingWall = new THREE.Group();
  leftClosingWall.add(
    createBox(closingHalfW, wallH, closingLen, seaWallMat, 0, wallH / 2 - 1, closingCenterZ, false),
    createBox(closingHalfW + 0.2, 1.1, closingLen, seaTopMat, 0, wallH - 0.9, closingCenterZ, false)
  );
  const rightClosingWall = new THREE.Group();
  rightClosingWall.add(
    createBox(closingHalfW, wallH, closingLen, seaWallMat, 0, wallH / 2 - 1, closingCenterZ, false),
    createBox(closingHalfW + 0.2, 1.1, closingLen, seaTopMat, 0, wallH - 0.9, closingCenterZ, false)
  );

  for (let wz = closingStartZ + 6; wz <= closingEndZ - 6; wz += 12) {
    const lw1 = createBox(closingHalfW * 0.9, 1.5, 4.2, seaTopMat, 0, wallH + 0.1, wz, false);
    const lw2 = createBox(3.2, 1.8, 5.5, waveCrestMat, closingHalfW * 0.38, wallH + 0.3, wz + 2, false);
    leftClosingWall.add(lw1, lw2);
    seaClosingWaves.push({ mesh1: lw1, mesh2: lw2, baseY: wallH + 0.1, phase: wz * 0.2 });

    const rw1 = createBox(closingHalfW * 0.9, 1.5, 4.2, seaTopMat, 0, wallH + 0.1, wz + 4, false);
    const rw2 = createBox(3.2, 1.8, 5.5, waveCrestMat, -closingHalfW * 0.38, wallH + 0.3, wz + 1, false);
    rightClosingWall.add(rw1, rw2);
    seaClosingWaves.push({ mesh1: rw1, mesh2: rw2, baseY: wallH + 0.1, phase: wz * 0.2 + 1.5 });
  }

  leftClosingWall.position.x = -(halfW + closingHalfW * 0.5);
  leftClosingWall.visible = false;
  rightClosingWall.position.x = (halfW + closingHalfW * 0.5);
  rightClosingWall.visible = false;

  worldGroup.add(leftClosingWall, rightClosingWall);
  pillarCutscene.leftClosingWall = leftClosingWall;
  pillarCutscene.rightClosingWall = rightClosingWall;

  const fishColors = ['#f97316', '#fde047', '#f43f5e', '#a855f7', '#22d3ee', '#4ade80'];
  const fishTailMat = matVoxelCached('#ffffff');
  const fishEyeMat = matVoxelCached('#0f172a');
  for (let f = 0; f < 36; f++) {
    const side = (f % 2 === 0) ? -1 : 1, fishGrp = new THREE.Group();
    const body = createBox(0.35, 0.55, 1.1, matVoxelCached(fishColors[f % fishColors.length]), 0, 0, 0, false);
    const tail = createBox(0.2, 0.45, 0.45, fishTailMat, 0, 0, -0.7, false);
    const eye = createBox(0.4, 0.12, 0.12, fishEyeMat, 0, 0.1, 0.35, false);
    fishGrp.add(body, tail, eye);

    const fx = side * (halfW + 0.55 + (f % 3) * 0.45);
    const fz = northZ + 12 + ((f * 17) % (southZ - northZ - 24));
    const fy = getBaseGroundHeight(0, fz) + 2.2 + (f % 5) * 2.1, dir = (f % 3 === 0) ? 1 : -1;
    fishGrp.position.set(fx, fy, fz);
    fishGrp.rotation.y = dir > 0 ? 0 : Math.PI;
    worldGroup.add(fishGrp);
    seaWallFishes.push({ group: fishGrp, tail, baseY: fy, dir, speed: 3.5 + (f % 4) * 1.2, phase: f * 0.9, minZ: northZ + 8, maxZ: southZ - 8 });
  }

  const puddleSharedMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
  const rowStep = isKinder ? 16 : (isSenior ? 10.5 : 13);
  let rowIdx = 0;
  let lastPattern = -1;

  for (let rz = southZ - 26; rz >= northZ + 20; rz -= rowStep) {
    let pattern = Math.floor(Math.random() * 4);
    if (pattern === lastPattern) pattern = (pattern + 1 + Math.floor(Math.random() * 3)) % 4;
    lastPattern = pattern;

    const xShift = (Math.random() - 0.5) * (isKinder ? 2.4 : (isJunior ? 1.8 : 1.0));
    const flipDir = (Math.random() < 0.5) ? 1 : -1;
    const palSeed = Math.floor(Math.random() * 16);

    if (pattern === 0) {
      const coralW = isKinder ? 5.2 : (isJunior ? 7.6 : 10.6);
      const puddleW = isKinder ? 5.6 : (isJunior ? 8.2 : 11.8);
      const rockW = isKinder ? 5.6 : (isJunior ? 8.2 : 12.8);
      const sideX = isKinder ? 10.6 : 11.4;

      createDetailedCoralHurdle(-sideX + xShift * 0.5, rz, coralW, palSeed);
      createDetailedCoralHurdle(sideX + xShift * 0.5, rz, coralW, palSeed + 1);
      const pudX = xShift * 0.6;
      const pudBy = getBaseGroundHeight(pudX, rz);
      worldGroup.add(createBox(puddleW, 0.16, 4.6, puddleSharedMat, pudX, pudBy + 0.08, rz, false));
      stage2Puddles.push({ x: pudX, z: rz, rx: puddleW / 2, rz: 2.3 });
      createDetailedSeaRockHurdle(-xShift * 0.7, rz - 3.6, rockW, palSeed + 2);
    } else if (pattern === 1) {
      const centerRockW = isKinder ? 6.0 : (isJunior ? 8.6 : 13.2);
      const sidePuddleW = isKinder ? 4.8 : (isJunior ? 6.8 : 9.8);
      const sideCoralW = isKinder ? 5.0 : (isJunior ? 7.4 : 10.6);
      const sideX = isKinder ? 10.6 : 11.4;

      createDetailedSeaRockHurdle(xShift * 0.7, rz, centerRockW, palSeed);
      [-sideX, sideX].forEach((px, pIdx) => {
        const adjX = px + xShift * 0.35;
        const pBy = getBaseGroundHeight(adjX, rz);
        worldGroup.add(createBox(sidePuddleW, 0.16, 4.5, puddleSharedMat, adjX, pBy + 0.08, rz, false));
        stage2Puddles.push({ x: adjX, z: rz, rx: sidePuddleW / 2, rz: 2.25 });
        createDetailedCoralHurdle(adjX, rz - 3.5, sideCoralW, palSeed + pIdx + 1);
      });
    } else if (pattern === 2) {
      const tripleW = isKinder ? 4.8 : (isJunior ? 7.2 : 11.2);
      const pudW = isKinder ? 4.2 : (isJunior ? 5.4 : 6.8);
      const sideX = isKinder ? 10.5 : 11.2;

      if (Math.random() < 0.5) {
        createDetailedSeaRockHurdle(-sideX + xShift * 0.3, rz, tripleW, palSeed);
        createDetailedCoralHurdle(xShift * 0.6, rz + 1.4, tripleW, palSeed + 1);
        createDetailedSeaRockHurdle(sideX + xShift * 0.3, rz, tripleW, palSeed + 2);
      } else {
        createDetailedCoralHurdle(-sideX + xShift * 0.3, rz + 1.2, tripleW, palSeed);
        createDetailedSeaRockHurdle(xShift * 0.6, rz, tripleW, palSeed + 1);
        createDetailedCoralHurdle(sideX + xShift * 0.3, rz + 1.2, tripleW, palSeed + 2);
      }
      [-5.6, 5.6].forEach(px => {
        const adjX = px + xShift * 0.4;
        const pBy = getBaseGroundHeight(adjX, rz - 3.4);
        worldGroup.add(createBox(pudW, 0.16, 4.2, puddleSharedMat, adjX, pBy + 0.08, rz - 3.4, false));
        stage2Puddles.push({ x: adjX, z: rz - 3.4, rx: pudW / 2, rz: 2.1 });
      });
    } else {
      const staggeredW = isKinder ? 6.4 : (isJunior ? 10.2 : 18.0);
      const staggerX = (isKinder ? 9.5 : (isJunior ? 8.8 : 7.8)) * flipDir;
      const pudW = isKinder ? 5.2 : (isJunior ? 6.8 : 8.5);

      createDetailedCoralHurdle(-staggerX, rz, staggeredW, palSeed);
      createDetailedSeaRockHurdle(staggerX, rz - 2.4, staggeredW, palSeed + 1);
      const pudX = xShift * 0.8;
      const pBy = getBaseGroundHeight(pudX, rz + 2.2);
      worldGroup.add(createBox(pudW, 0.16, 4.2, puddleSharedMat, pudX, pBy + 0.08, rz + 2.2, false));
      stage2Puddles.push({ x: pudX, z: rz + 2.2, rx: pudW / 2, rz: 2.1 });
    }

    if (currentMode === 'timeattack' && rowIdx % 2 === 0) {
      const pearlX = (Math.random() - 0.5) * 20.0;
      spawnSpeedPearl(pearlX, rz + rowStep * 0.48);
    }
    rowIdx++;
  }

  const goalZ = northZ + 7.5, goalY = getBaseGroundHeight(0, goalZ);
  const pGroup = createBlazingPillarOfFire(0, goalY, goalZ, 1.15);

  targetObject = {
    type: 'pillar_of_fire', mesh: pGroup,
    pos: new THREE.Vector3(0, goalY + 1.5, goalZ),
    label: createWorldLabel('🔥 구원의 언덕 목적지 (타오르는 불기둥!)'),
    triggered: false
  };

  const startZ = southZ - 14.0, startY = getBaseGroundHeight(0, startZ);
  playerPos.set(0, startY, startZ);
  lastGroundedY = startY;
  playerVelY = 0; isGrounded = true; playerFacing = Math.PI; cameraYaw = 0; cameraTargetYaw = 0;
  spawnMosesFollowers(0, startZ);

  const baseSoldierSpd = (currentMode === 'timeattack') ? 9.9 : (isKinder ? 6.6 : (isSenior ? 8.1 : 7.4));
  [[-2.6, 11.5], [2.6, 11.5], [-1.3, 14.5], [1.3, 14.5]].forEach(([sx, szOff], sIdx) => {
    const sMesh = createEgyptianSoldierMesh(), sz = startZ + szOff, sy = getBaseGroundHeight(sx, sz);
    sMesh.position.set(sx, sy, sz); sMesh.rotation.y = Math.PI;
    worldGroup.add(sMesh);
    egyptianSoldiers.push({
      mesh: sMesh, laneOffset: sx, zRowOffset: (sIdx >= 2 ? 2.6 : 0),
      velY: 0, isGrounded: true,
      speed: baseSoldierSpd + (currentMode === 'timeattack' ? 0 : (sIdx % 2) * 0.18),
      walkPhase: sIdx * 1.4
    });
  });

  // 이전 스테이지에서 카메라 시점을 변경했더라도 스테이지 2는 항상 '내려봄(topdown)' 카메라로 시작
  if (typeof window.setGlobalCameraViewMode === 'function') {
    window.setGlobalCameraViewMode('topdown');
  }
  if (guideArrowGroup) guideArrowGroup.visible = (currentMode !== 'senior');
  snapCameraToPlayer();
  if (renderer && scene && camera) {
    renderer.compile(scene, camera);
  }
  isPlaying = false;
  isTimeAttackActive = false;
  stage2CountdownActive = false;
  stage2WaitingGuideBeforeCountdown = true;
  if (window.MiracleGuideUI) {
    window.MiracleGuideUI.lastAutoKey = '';
  }
  updateStageHUD();

  const beginStage2CountdownAfterGuide = () => {
    if (!stage2WaitingGuideBeforeCountdown) return;
    stage2WaitingGuideBeforeCountdown = false;
    if (currentEpisode !== 'exodus' || currentStage !== 2) return;
    startStage2Countdown();
  };
  if (typeof window.runAfterMissionGuideBubble === 'function') {
    window.runAfterMissionGuideBubble(beginStage2CountdownAfterGuide);
  } else {
    beginStage2CountdownAfterGuide();
  }
}

function updateStage2Speedrun(dt, now) {
  flowingWaterTextures.forEach(tex => {
    tex.offset.x = (tex.offset.x + dt * 0.45) % 1;
    tex.offset.y = Math.sin(now * 0.002) * 0.08;
  });

  seaWallFishes.forEach(f => {
    f.group.position.z += f.dir * f.speed * dt;
    f.group.position.y = f.baseY + Math.sin(now * 0.004 + f.phase) * 0.45;
    f.tail.rotation.y = Math.sin(now * 0.02 + f.phase) * 0.45;
    if (f.group.position.z < f.minZ) { f.dir = 1; f.group.rotation.y = 0; }
    else if (f.group.position.z > f.maxZ) { f.dir = -1; f.group.rotation.y = Math.PI; }
  });

  stage2Pearls.forEach(pr => {
    if (pr.collected) return;
    pr.core.position.y = 0.55 + Math.sin(now * 0.008 + pr.pos.z) * 0.15;
    const d = Math.hypot(playerPos.x - pr.pos.x, playerPos.z - pr.pos.z);
    updateWorldLabelPos(pr.label, pr.pos, d < 24);
    if (d < 2.2) {
      pr.collected = true;
      pr.group.visible = false;
      pr.label.style.opacity = '0';
      playerSpeedBoostTimer = 1.0;
      playSfx('boost');
      if (currentMode === 'timeattack') timeRemaining += 3.0;
      showToast('🦪 진주 획득! 1초 동안 초고속으로 달립니다! 💨');
    }
  });

  if (!isPlaying || stage2CountdownActive || stage2WaitingGuideBeforeCountdown || (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction())) return;
  if (soldierDamageCooldown > 0) soldierDamageCooldown -= dt;

  const startWaitZ = (exodusStage2SlopeMeta ? exodusStage2SlopeMeta.southZ : 135) - 15.2;
  const hasPlayerStartedMoving = (playerPos.z < startWaitZ || currentMoveSpeed > 0.2);

  egyptianSoldiers.forEach((sol) => {
    const sp = sol.mesh.position;
    let desiredX = THREE.MathUtils.clamp(playerPos.x + sol.laneOffset, -13.5, 13.5);

    if (hasPlayerStartedMoving) {
      for (const pud of stage2Puddles) {
        const dz = sp.z - pud.z;
        if (dz > -1.0 && dz < pud.rz + 5.5 && Math.abs(sp.x - pud.x) < pud.rx + 1.1) {
          desiredX = (Math.abs(pud.x) < 3.0) ? (sp.x >= 0 ? 1 : -1) * (pud.rx + 2.4) : 0;
          break;
        }
      }

      if (sol.isGrounded) {
        for (const obs of stage2JumpObstacles) {
          const dz = sp.z - obs.z;
          if (dz > 0.2 && dz < obs.halfD + 2.6 && Math.abs(sp.x - obs.x) < obs.halfW + 0.6) {
            sol.velY = 10.8; sol.isGrounded = false; break;
          }
        }
      }

      let inPuddle = false;
      for (const pud of stage2Puddles) {
        if (Math.abs(sp.x - pud.x) < pud.rx && Math.abs(sp.z - pud.z) < pud.rz) { inPuddle = true; break; }
      }

      const distBehindMoses = sp.z - playerPos.z;
      const catchupBoost = (currentMode === 'timeattack') ? 0 : (distBehindMoses > 20 ? 1.5 : (distBehindMoses < 5.5 ? -0.8 : 0));
      const curSpd = (sol.speed + catchupBoost) * (inPuddle ? 0.68 : 1.0);

      const minAllowedZ = playerPos.z + 1.35 + (sol.zRowOffset || 0);
      sp.z = Math.max(minAllowedZ, sp.z - curSpd * dt);
      sp.x += (desiredX - sp.x) * Math.min(1, dt * 4.5);
    }

    sol.velY -= 24 * dt;
    sp.y += sol.velY * dt;
    const supportY = getSupportHeight(sp.x, sp.z, sp.y + 0.6);
    if (sp.y <= supportY) { sp.y = supportY; sol.velY = 0; sol.isGrounded = true; }

    sol.mesh.rotation.y = Math.PI + (desiredX - sp.x) * 0.08;
    const cyc = now * 0.016 + sol.walkPhase;
    if (hasPlayerStartedMoving) {
      sol.mesh.userData.lLeg.rotation.x = Math.sin(cyc) * 0.7; sol.mesh.userData.rLeg.rotation.x = -Math.sin(cyc) * 0.7;
      sol.mesh.userData.lArm.rotation.x = -Math.sin(cyc) * 0.5; sol.mesh.userData.rArm.rotation.x = Math.sin(cyc) * 0.5;
    } else {
      sol.mesh.userData.lLeg.rotation.x = 0; sol.mesh.userData.rLeg.rotation.x = 0;
      sol.mesh.userData.lArm.rotation.x = 0; sol.mesh.userData.rArm.rotation.x = 0;
    }

    if (hasPlayerStartedMoving && soldierDamageCooldown <= 0) {
      let touched = (Math.hypot(sp.x - playerPos.x, sp.z - playerPos.z) < 1.35);
      if (!touched) {
        for (const fol of exodusFollowers) {
          if (Math.hypot(sp.x - fol.mesh.position.x, sp.z - fol.mesh.position.z) < 1.25) { touched = true; break; }
        }
      }
      if (touched) {
        soldierHitCount++;
        soldierDamageCooldown = 1.6;
        triggerDamageFlash();
        playSfx('hit');
        egyptianSoldiers.forEach(s => { s.mesh.position.z += 5.5; });
        updateStageHUD();

        if (soldierHitCount >= 3) { openSoldierCaughtRetryModal(); return; }
        else showToast(`⚠️ 이집트 병사에게 잡혔어요! (${soldierHitCount}/3회 · 남은 기회 ❤️x${3 - soldierHitCount})`);
      }
    }
  });
}
// =========================================================================
// [ep2_exodus.js - 파트 2/2] 스테이지 3 시내산 등반(계단 벽 깜박임 Z-fighting 제거, 정상·돌계단 겹침 해소, 소년반 연속 3개 장애물 방지, 물주머니 +5초) 및 컷신
// =========================================================================

function spawnSinaiWaterPouchItem(x, y, z) {
  const grp = new THREE.Group();
  const leatherMat = matVoxel('#b45309', '#78350f');
  const darkLeatherMat = matVoxel('#78350f', '#451a03');
  const corkMat = matVoxel('#fde68a', '#ca8a04');
  const waterDropMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const waterHighlightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  const lowerBelly = createBox(0.86, 0.58, 0.48, leatherMat, 0, 0.58, 0);
  const upperBody = createBox(0.66, 0.38, 0.40, leatherMat, 0, 0.98, 0);
  const neck = createBox(0.28, 0.22, 0.28, darkLeatherMat, 0, 1.24, 0, false);
  const stopper = createBox(0.22, 0.16, 0.22, corkMat, 0, 1.40, 0, false);
  const sideStrapL = createBox(0.10, 0.68, 0.14, darkLeatherMat, -0.44, 0.72, 0, false);
  const sideStrapR = createBox(0.10, 0.68, 0.14, darkLeatherMat, 0.44, 0.72, 0, false);

  const dropFront = createBox(0.32, 0.38, 0.52, waterDropMat, 0, 0.65, 0, false);
  const dropTop = createBox(0.18, 0.16, 0.53, waterHighlightMat, 0, 0.88, 0, false);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.05, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  grp.add(lowerBelly, upperBody, neck, stopper, sideStrapL, sideStrapR, dropFront, dropTop, ring);
  grp.position.set(x, y, z);
  worldGroup.add(grp);

  const lbl = createWorldLabel('💧 고대 물주머니 (마시면 +5초 연장!)');
  sinaiClocks.push({ group: grp, pos: new THREE.Vector3(x, y + 0.8, z), collected: false, label: lbl });
}

function createSinaiSnakeMesh() {
  const snakeGrp = new THREE.Group();
  const bodyMat = matVoxel('#15803d', '#166534');
  const patternMat = matVoxel('#fde047', '#ca8a04');
  const headMat = matVoxel('#166534', '#14532d');
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tongueMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  const tailSeg = createBox(0.34, 0.24, 0.65, bodyMat, -0.32, 0.12, -0.52);
  const midSeg1 = createBox(0.72, 0.28, 0.38, patternMat, 0.0, 0.14, -0.22);
  const midSeg2 = createBox(0.38, 0.30, 0.68, bodyMat, 0.28, 0.15, 0.12);
  const neckSeg = createBox(0.34, 0.42, 0.34, patternMat, 0.05, 0.26, 0.38);
  const headBox = createBox(0.46, 0.30, 0.48, headMat, 0.05, 0.46, 0.56);
  const lEye = createBox(0.09, 0.09, 0.06, eyeMat, -0.11, 0.52, 0.78, false);
  const rEye = createBox(0.09, 0.09, 0.06, eyeMat, 0.21, 0.52, 0.78, false);
  const tongue = createBox(0.14, 0.04, 0.28, tongueMat, 0.05, 0.42, 0.90, false);

  snakeGrp.add(tailSeg, midSeg1, midSeg2, neckSeg, headBox, lEye, rEye, tongue);
  snakeGrp.userData = { headBox, tongue };
  return snakeGrp;
}

function createZigzagLightningBolt() {
  const boltGroup = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const segSpecs = [
    { x: -0.55, y: 9.8, h: 3.4, rotZ: -0.32 },
    { x:  0.45, y: 7.0, h: 3.4, rotZ:  0.36 },
    { x: -0.42, y: 4.2, h: 3.4, rotZ: -0.34 },
    { x:  0.18, y: 1.5, h: 3.2, rotZ:  0.24 }
  ];
  segSpecs.forEach(s => {
    const segHolder = new THREE.Group();
    segHolder.position.set(s.x, s.y, 0);
    segHolder.rotation.z = s.rotZ;
    segHolder.add(
      createBox(0.56, s.h, 0.42, outerMat, 0, 0, 0, false),
      createBox(0.26, s.h + 0.1, 0.48, coreMat, 0, 0, 0, false)
    );
    boltGroup.add(segHolder);
  });

  const impact1 = createBox(2.4, 0.28, 0.45, sparkMat, 0, 0.18, 0, false);
  const impact2 = createBox(0.45, 0.28, 2.4, sparkMat, 0, 0.18, 0, false);
  boltGroup.add(impact1, impact2);

  return boltGroup;
}

function relocateSinaiPlayerOnHit(stepIdx, nodeIdx, msgPrefix = '⚠️ 장애물에 닿아') {
  if (currentMode === 'timeattack' && sinaiStepNodes.length > 0) {
    let backIdx = Math.max(0, (nodeIdx || 1) - 1);
    while (backIdx > 0 && sinaiStepNodes[backIdx] && !sinaiStepNodes[backIdx].safe) {
      backIdx--;
    }
    const backNode = sinaiStepNodes[backIdx] || sinaiStepNodes[0];
    sinaiLastCheckpoint.set(backNode.x, backNode.y, backNode.z);
    playerPos.set(backNode.x, backNode.y + 0.12, backNode.z);
    lastGroundedY = backNode.y;
    playerVelY = 0;
    isGrounded = true;
    showToast(`${msgPrefix} 바로 뒤 안전 바위로 이동했어요!`);
  } else {
    const targetRowIdx = Math.max(0, (stepIdx || 1) - 1);
    const fallbackPt = sinaiSafeCheckpoints[targetRowIdx] || sinaiSafeCheckpoints[0];
    sinaiLastCheckpoint.copy(fallbackPt);
    playerPos.set(fallbackPt.x, fallbackPt.y + 0.12, fallbackPt.z);
    lastGroundedY = fallbackPt.y;
    playerVelY = 0;
    isGrounded = true;
    showToast(`${msgPrefix} 한 줄 아래 바위로 내려왔어요!`);
  }
}

function buildExodusStage3World() {
  clearWorld();
  const isKinder = (currentMode === 'kinder');
  const isJunior = (currentMode === 'junior');
  const isTimeAttack = (currentMode === 'timeattack');
  const isSeniorMap = (currentMode === 'senior' || isTimeAttack);

  if (isTimeAttack) {
    timeRemaining = 12.0;
    const timerValEl = document.getElementById('hud-timer-val');
    if (timerValEl) timerValEl.textContent = '12.0초';
  }

  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.Fog(0xbae6fd, 85, 290);

  const halfW = 24;
  const totalRows = isKinder ? 8 : (isSeniorMap ? 12 : 9);
  const colsX = isKinder ? [-6.0, 0.0, 6.0] : (isSeniorMap ? [-9.6, -4.8, 0.0, 4.8, 9.6] : [-7.5, -2.5, 2.5, 7.5]);
  const colW = isKinder ? 6.02 : (isSeniorMap ? 4.82 : 5.02);
  const lateralStepRise = 0.80;
  const rowRise = colsX.length * lateralStepRise;
  const stepDz = 4.5;
  const stepBd = 4.56;
  const firstStepZ = 24.0;

  // 마지막 돌계단 북쪽 끝면과 정상 바위 남쪽 끝면이 겹치지 않고 맞닿도록 배치
  const summitDepth = 10.5;
  const lastRowCenterZ = firstStepZ - (totalRows - 1) * stepDz;
  const lastRowNorthEdgeZ = lastRowCenterZ - stepBd / 2;
  const summitZ = Number((lastRowNorthEdgeZ - summitDepth / 2).toFixed(2));
  const summitY = Number((totalRows * rowRise + 0.80).toFixed(2));

  const pathHalfLimit = isKinder ? 9.0 : (isSeniorMap ? 12.0 : 10.0);
  currentMapRectBounds = { minX: -pathHalfLimit + 0.2, maxX: pathHalfLimit - 0.2, minZ: summitZ - 5, maxZ: 45 };

  const sandMat = new THREE.MeshLambertMaterial({ map: makeDesertSandTex() });
  // 계단 전용 재질 (wallMeshes 투명화 영향을 받지 않도록 분리)
  const yellowRock1 = matVoxel('#eab308', '#ca8a04');
  const yellowRock2 = matVoxel('#d97706', '#b45309');
  const yellowRock3 = matVoxel('#b45309', '#78350f');
  const cliffStone = matVoxel('#78716c', '#57534e');
  const goldStepMat = matVoxel('#fde047', '#ca8a04');

  // 1) 남쪽 산기슭 출발 베이스캠프 바닥
  worldGroup.add(createBox(halfW * 2 + 16, 4, 34, sandMat, 0, -2, 37));
  sinaiLastCheckpoint.set(0, 0, 29);
  sinaiSafeCheckpoints.push(new THREE.Vector3(0, 0, 29));
  sinaiStepNodes.push({ x: 0, y: 0, z: 29, stepIdx: 0, nodeIdx: 0, safe: true });

  // 2) 남쪽 산기슭에서 응원하는 이스라엘 백성들
  const peoplePositions = [
    [-9, 36], [-5.5, 37.5], [-2.2, 36.5], [2.2, 36.5], [5.5, 37.5], [9, 36],
    [-7.5, 40], [-3.8, 40.8], [0, 40.2], [3.8, 40.8], [7.5, 40]
  ];
  peoplePositions.forEach(([px, pz], idx) => {
    const person = createFollowerPersonMesh(idx);
    person.position.set(px, 0, pz);
    person.rotation.y = Math.PI;
    if (person.userData.head) person.userData.head.rotation.x = -0.32;
    worldGroup.add(person);
    sinaiWaitingPeople.push({ mesh: person, phase: idx * 0.8 });
  });

  // 3) 백성들 뒤 배경 바위산 병풍 (개별 clone 재질 사용으로 계단 깜박임 방지)
  const backMtnSpecs = [
    { x: -22, z: 50, w: 18, h: 19, d: 10, m: yellowRock2 },
    { x: -9,  z: 52, w: 16, h: 24, d: 11, m: yellowRock3 },
    { x: 0,   z: 54, w: 20, h: 28, d: 12, m: yellowRock1 },
    { x: 10,  z: 52, w: 16, h: 23, d: 11, m: yellowRock3 },
    { x: 22,  z: 50, w: 18, h: 18, d: 10, m: yellowRock2 }
  ];
  backMtnSpecs.forEach(bm => {
    const m1 = createBox(bm.w, bm.h, bm.d, bm.m.clone(), bm.x, bm.h / 2 - 1, bm.z);
    const m2 = createBox(bm.w * 0.65, bm.h + 5, bm.d * 0.7, cliffStone.clone(), bm.x, (bm.h + 5) / 2 - 1, bm.z + 2);
    worldGroup.add(m1, m2);
    wallMeshes.push(m1, m2);
  });

  // 4) 양옆을 바위산으로 빈틈없이 막아 옆으로 떨어지지 않게 완전 차폐 (개별 clone 재질 사용)
  const maxSideMtnH = Math.max(12, summitY - 3.5);
  for (let z = summitZ + 4; z <= 28; z += 4.2) {
    const prog = Math.max(0, Math.min(1, (26 - z) / Math.max(1, 26 - summitZ)));
    const pathYAtZ = prog * (summitY - 2);

    [-1, 1].forEach((sideDir, sIdx) => {
      const baseH = Math.min(maxSideMtnH, pathYAtZ + 5.0 + ((Math.abs(Math.round(z)) + sIdx * 3) % 4));
      const outerH = Math.min(maxSideMtnH + 1.2, baseH + 3.2);
      const cragX = sideDir * (pathHalfLimit + 2.8);
      const outerX = sideDir * (pathHalfLimit + 8.5);

      const b1 = createBox(6.0, baseH, 4.5, (sIdx % 2 === 0 ? yellowRock2 : yellowRock3).clone(), cragX, baseH / 2 - 0.5, z);
      const b2 = createBox(4.4, baseH + 1.8, 3.8, cliffStone.clone(), cragX + sideDir * 0.5, (baseH + 1.8) / 2 - 0.5, z + 0.6);
      const b3 = createBox(10.0, outerH, 4.5, yellowRock1.clone(), outerX, outerH / 2 - 1.0, z);
      worldGroup.add(b1, b2, b3);
      wallMeshes.push(b1, b2, b3);
    });
  }
  colliders.push(
    { minX: -halfW - 12, maxX: -pathHalfLimit + 0.05, minZ: summitZ - 5, maxZ: 26.5 },
    { minX: pathHalfLimit - 0.05, maxX: halfW + 12, minZ: summitZ - 5, maxZ: 26.5 }
  );

  function createMountainRockBlock(bx, bz, bw, bd, by, bType, stepIdx, nodeIdx, minClimbY = undefined) {
    const isGold = (bType === 'summit');
    // 시각적 3D 메쉬는 인접 블록과 면이 겹쳐 깜박이지(Z-fighting) 않도록 미세한 유격을 둠 (물리 판정은 기존 폭 유지)
    const meshW = isGold ? bw : (bw - 0.06);
    const meshD = isGold ? (bd - 0.16) : (bd - 0.16);

    if (bType === 'crumble') {
      const basePillarH = Math.max(0.5, by - 1.44);
      worldGroup.add(createBox(meshW, basePillarH, meshD, yellowRock3, bx, basePillarH / 2, bz));

      const ledgeH = 1.4;
      const ledgeMesh = new THREE.Group();
      const rockBody = createBox(meshW, ledgeH, meshD, cliffStone, 0, -ledgeH / 2, 0);
      const crackTop = createBox(meshW * 0.88, 0.14, meshD * 0.82, matVoxel('#b45309', '#451a03'), 0, 0.05, 0, false);
      ledgeMesh.add(rockBody, crackTop);
      ledgeMesh.position.set(bx, by, bz);
      worldGroup.add(ledgeMesh);

      const shatterGroup = new THREE.Group();
      shatterGroup.position.set(bx, by - 0.5, bz);
      shatterGroup.visible = false;
      const pieces = [];
      for (let p = 0; p < 8; p++) {
        const px = ((p % 4) - 1.5) * (meshW * 0.22);
        const pz = (Math.floor(p / 4) - 0.5) * (meshD * 0.35);
        const piece = createBox(0.95, 0.65, 0.95, cliffStone, px, 0, pz, false);
        shatterGroup.add(piece);
        pieces.push({
          mesh: piece, ox: px, oz: pz,
          vx: px * 1.8 + (Math.random() - 0.5) * 2,
          vy: 2.5 + Math.random() * 2,
          vz: pz * 1.8 + (Math.random() - 0.5) * 2
        });
      }
      worldGroup.add(shatterGroup);

      const platObj = {
        minX: bx - bw / 2, maxX: bx + bw / 2,
        minZ: bz - bd / 2, maxZ: bz + bd / 2,
        topY: by, baseTopY: by, minClimbY, stepIdx, nodeIdx
      };
      platforms.push(platObj);

      sinaiCrumbles.push({
        mesh: ledgeMesh, shatterGroup, pieces, platRef: platObj,
        basePos: ledgeMesh.position.clone(), baseTopY: by,
        stepIdx, nodeIdx, state: 'idle', timer: 0
      });
      return;
    }

    const isTrap = (bType === 'snake' || bType === 'lightning' || bType === 'rockfall');
    const mainMat = isGold ? goldStepMat : (isTrap ? cliffStone : yellowRock1);
    const subMat = isTrap ? yellowRock3 : yellowRock2;

    const mainRock = createBox(meshW, by, meshD, mainMat, bx, by / 2, bz);
    // frontTrim의 앞면이 mainRock 앞면(bz + meshD / 2)보다 0.06 앞으로 돌출되도록 배치하여 Z-fighting 완벽 방지
    const trimDepth = 0.10;
    const trimH = Math.max(0.8, by - 0.42);
    const trimZ = bz + meshD / 2 + 0.01;
    const frontTrim = createBox(meshW * 0.90, trimH, trimDepth, subMat, bx, trimH / 2 + 0.02, trimZ);
    worldGroup.add(mainRock, frontTrim);

    const platMaxZ = isGold ? (bz + bd / 2 - 0.25) : (bz + bd / 2);
    platforms.push({
      minX: bx - bw / 2, maxX: bx + bw / 2,
      minZ: bz - bd / 2, maxZ: platMaxZ,
      topY: by, baseTopY: by, minClimbY, stepIdx, nodeIdx
    });

    if (bType === 'snake') {
      const snakeGrp = createSinaiSnakeMesh();
      snakeGrp.position.set(bx, by, bz);
      worldGroup.add(snakeGrp);

      const snakeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.18, 24),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.48 })
      );
      snakeRing.rotation.x = -Math.PI / 2;
      snakeRing.position.set(bx, by + 0.06, bz);
      worldGroup.add(snakeRing);

      sinaiMagmaBlocks.push({
        mesh: snakeGrp, x: bx, y: by, z: bz,
        radius: 1.15, stepIdx, nodeIdx, phase: nodeIdx * 0.9
      });
    } else if (bType === 'lightning' || bType === 'rockfall') {
      const hKind = bType;
      const sqW = meshW - 0.16;
      const sqD = meshD - 0.16;

      const warnSquareGroup = new THREE.Group();
      warnSquareGroup.position.set(bx, by + 0.05, bz);

      const warnFillMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.26 });
      const warnFill = createBox(sqW, 0.03, sqD, warnFillMat, 0, 0, 0, false);
      warnSquareGroup.add(warnFill);

      const borderMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const bThick = 0.12;
      warnSquareGroup.add(
        createBox(sqW, 0.05, bThick, borderMat, 0, 0.03, -sqD / 2 + bThick / 2, false),
        createBox(sqW, 0.05, bThick, borderMat, 0, 0.03,  sqD / 2 - bThick / 2, false),
        createBox(bThick, 0.05, sqD - bThick * 2, borderMat, -sqW / 2 + bThick / 2, 0.03, 0, false),
        createBox(bThick, 0.05, sqD - bThick * 2, borderMat,  sqW / 2 - bThick / 2, 0.03, 0, false)
      );

      const activeXGroup = new THREE.Group();
      const diagLen = Math.hypot(sqW, sqD) * 0.86;
      const diagAng = Math.atan2(sqD, sqW);
      const xMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const bar1 = createBox(diagLen, 0.05, 0.16, xMat, 0, 0.04, 0, false);
      bar1.rotation.y = diagAng;
      const bar2 = createBox(diagLen, 0.05, 0.16, xMat, 0, 0.05, 0, false);
      bar2.rotation.y = -diagAng;
      activeXGroup.add(bar1, bar2);
      activeXGroup.visible = false;
      warnSquareGroup.add(activeXGroup);

      worldGroup.add(warnSquareGroup);

      const boltMesh = createZigzagLightningBolt();
      boltMesh.position.set(bx, by + 11, bz);
      boltMesh.visible = false;
      worldGroup.add(boltMesh);

      const rockFallGroup = new THREE.Group();
      const gravelMat = matVoxel('#a8a29e', '#57534e');
      rockFallGroup.add(
        createBox(1.55, 1.55, 1.55, gravelMat, -0.55, 0, -0.3, false),
        createBox(1.25, 1.25, 1.25, yellowRock2, 0.65, 0.45, 0.4, false),
        createBox(1.10, 1.10, 1.10, cliffStone, 0.1, -0.35, 0.3, false)
      );
      rockFallGroup.position.set(bx, by + 13, bz);
      rockFallGroup.visible = false;
      worldGroup.add(rockFallGroup);

      const interval = isSeniorMap ? (hKind === 'rockfall' ? 3.6 : 3.8) : 4.2;
      sinaiHazardZones.push({
        kind: hKind, x: bx, y: by, z: bz,
        halfW: bw / 2 - 0.04,
        halfD: bd / 2 - 0.04,
        stepIdx, nodeIdx,
        timer: Math.random() * (interval * 0.7),
        interval,
        warnRing: warnSquareGroup,
        warnFill,
        activeXGroup,
        boltMesh,
        rockFallGroup
      });
    }
  }

  const allObstacleTypes = ['snake', 'lightning', 'rockfall', 'crumble'];
  const isSkyHazard = (t) => (t === 'lightning' || t === 'rockfall');

  function pickNextObstacleType(prevAdjacentType, lastUsedType) {
    const candidates = shuffleArray(allObstacleTypes);
    for (const c of candidates) {
      if (prevAdjacentType && prevAdjacentType !== 'normal') {
        if (c === prevAdjacentType) continue;
        if (isSkyHazard(c) && isSkyHazard(prevAdjacentType)) continue;
      }
      if (c === lastUsedType) continue;
      return c;
    }
    for (const c of candidates) {
      if (c !== prevAdjacentType) return c;
    }
    return candidates[0];
  }

  let lastGlobalObsType = '';

  for (let r = 0; r < totalRows; r++) {
    const stepIdx = r + 1;
    const sz = firstStepZ - r * stepDz;
    const rowBaseY = r * rowRise;
    const goRight = (r % 2 === 0);
    const orderedCols = goRight ? [...colsX] : [...colsX].reverse();

    const entryX = orderedCols[0];
    const entryY = Number((rowBaseY + lateralStepRise).toFixed(2));
    sinaiSafeCheckpoints.push(new THREE.Vector3(entryX, entryY, sz));

    const rowTypes = Array(orderedCols.length).fill('normal');

    if (isKinder) {
      const rSlot = (Math.random() < 0.5) ? 1 : 2;
      rowTypes[rSlot] = 'crumble';
    } else if (isJunior) {
      const juniorPatterns = [
        [1, 3],
        [2]
      ];
      const chosenSlots = juniorPatterns[Math.floor(Math.random() * juniorPatterns.length)];
      chosenSlots.forEach(slotIdx => {
        const picked = pickNextObstacleType('normal', lastGlobalObsType);
        rowTypes[slotIdx] = picked;
        lastGlobalObsType = picked;
      });
    } else if (isTimeAttack) {
      const taPatterns = [
        [1, 3],
        [2, 4],
        [1, 4]
      ];
      const chosenSlots = taPatterns[Math.floor(Math.random() * taPatterns.length)];
      chosenSlots.forEach(slotIdx => {
        const picked = pickNextObstacleType('normal', lastGlobalObsType);
        rowTypes[slotIdx] = picked;
        lastGlobalObsType = picked;
      });
    } else {
      // 소년반(senior): 연속 3개 장애물 금지 (하나 건너 하나씩 나오거나 최대 2개까지만 연달아 배치)
      const seniorPatterns = [
        [1, 3],
        [2, 4],
        [1, 4],
        [1, 2, 4],
        [1, 3, 4],
        [1, 2],
        [2, 3],
        [3, 4]
      ];
      const chosenSlots = seniorPatterns[Math.floor(Math.random() * seniorPatterns.length)];
      chosenSlots.forEach(slotIdx => {
        const prevAdj = rowTypes[slotIdx - 1];
        const picked = pickNextObstacleType(prevAdj, lastGlobalObsType);
        rowTypes[slotIdx] = picked;
        lastGlobalObsType = picked;
      });
    }

    let waterPouchCol = -1;
    if (isTimeAttack) {
      const normalCols = [];
      for (let k = 1; k < orderedCols.length; k++) {
        if (rowTypes[k] === 'normal') normalCols.push(k);
      }
      waterPouchCol = normalCols.length > 0
        ? normalCols[Math.floor(Math.random() * normalCols.length)]
        : 0;
    }

    orderedCols.forEach((cx, k) => {
      const rockY = Number((rowBaseY + (k + 1) * lateralStepRise).toFixed(2));
      const bType = rowTypes[k];
      const nodeIdx = sinaiStepNodes.length;
      sinaiStepNodes.push({ x: cx, y: rockY, z: sz, stepIdx, nodeIdx, safe: (bType === 'normal') });

      const blockMinClimbY = (r === 0 && k === 0) ? -0.5 : Number((rockY - lateralStepRise - 0.35).toFixed(2));

      createMountainRockBlock(cx, sz, colW, stepBd, rockY, bType, stepIdx, nodeIdx, blockMinClimbY);

      // 마지막 줄(정상 바로 앞 줄)의 각 돌계단과 정상 바위 사이 경계 틈새 추락 방지용 안전 지지대 연장
      if (r === totalRows - 1) {
        platforms.push({
          minX: cx - colW / 2 - 0.1,
          maxX: cx + colW / 2 + 0.1,
          minZ: lastRowNorthEdgeZ - 0.45,
          maxZ: lastRowNorthEdgeZ + 0.45,
          topY: rockY,
          baseTopY: rockY,
          minClimbY: blockMinClimbY,
          stepIdx,
          nodeIdx
        });
      }

      if (k === waterPouchCol) {
        spawnSinaiWaterPouchItem(cx, rockY, sz);
      }
    });
  }

  // 맨 꼭대기 정상 제단 층
  const summitNodeIdx = sinaiStepNodes.length;
  sinaiSafeCheckpoints.push(new THREE.Vector3(0, summitY, summitZ));
  sinaiStepNodes.push({ x: 0, y: summitY, z: summitZ, stepIdx: totalRows + 1, nodeIdx: summitNodeIdx, safe: true });
  const summitMinClimbY = Number((totalRows * rowRise - 0.35).toFixed(2));
  createMountainRockBlock(0, summitZ, pathHalfLimit * 2, summitDepth, summitY, 'summit', totalRows + 1, summitNodeIdx, summitMinClimbY);

  // 각 층 바위 바로 위에서 좌우로 움직이는 등반로 구름 (정상 바로 앞 줄은 십계명 시야 확보를 위해 제외)
  const cloudRowStep = isKinder ? 2 : 1;
  for (let r = 0; r < totalRows - 1; r += cloudRowStep) {
    const sz = firstStepZ - r * stepDz;
    const rowTopRockY = (r + 1) * rowRise;
    const cy = rowTopRockY + 1.35;
    const cz = sz + 0.35;
    const cScale = isSeniorMap ? 0.92 : 0.82;
    const cGrp = createFluffyCloudGroup(cScale, true);
    const startX = (r % 2 === 0 ? -1 : 1) * (pathHalfLimit * 0.45);
    cGrp.position.set(startX, cy, cz);
    worldGroup.add(cGrp);
    sinaiCloudLayers.push({
      group: cGrp,
      baseX: 0,
      baseY: cy,
      ampX: pathHalfLimit - 2.6,
      speed: (isSeniorMap ? 1.85 : 1.35) + (r % 3) * 0.3,
      phase: r * 1.4
    });
  }

  // 정상 뒤편 구름을 정상 바위 아래 칸(belowSummitY) 높이부터 채워 십계명이 가려지지 않게 구성
  const belowSummitY = summitY - rowRise;
  const seaOfCloudsGroup = new THREE.Group();
  const cloudSeaBaseMat = new THREE.MeshLambertMaterial({ color: 0xe0f2fe });
  const cloudSeaTopMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  seaOfCloudsGroup.add(
    createBox(190, 5.0, 96, cloudSeaBaseMat, 0, belowSummitY - 6.0, summitZ - 52, false),
    createBox(170, 3.8, 84, cloudSeaTopMat, 0, belowSummitY - 3.4, summitZ - 47, false)
  );
  for (let cz = summitZ - 11; cz >= summitZ - 76; cz -= 9.5) {
    for (let cx = -56; cx <= 56; cx += 14) {
      const jitterX = ((Math.abs(Math.round(cx + cz)) % 5) - 2) * 1.8;
      const jitterZ = ((Math.abs(Math.round(cx * 2 - cz)) % 5) - 2) * 1.2;
      const sc = 1.45 + (Math.abs(Math.round(cx + cz)) % 4) * 0.28;
      const clMound = createFluffyCloudGroup(sc, false);
      const moundY = belowSummitY - 2.2 + ((Math.abs(Math.round(cx * 3 + cz)) % 3) * 0.45);
      clMound.position.set(cx + jitterX, moundY, cz + jitterZ);
      seaOfCloudsGroup.add(clMound);
    }
  }
  worldGroup.add(seaOfCloudsGroup);

  // 계단 및 대기 중인 백성들 쪽(남쪽 하늘)에 떠 있는 구름들
  const southSkyClouds = [
    [-26, summitY * 0.45 + 10, 18, 1.15],
    [ 27, summitY * 0.50 + 11, 14, 1.20],
    [-29, summitY * 0.65 + 9,   2, 1.25],
    [ 28, summitY * 0.70 + 10, -4, 1.15],
    [-25, summitY * 0.85 + 8, -16, 1.30],
    [ 26, summitY * 0.90 + 9, -20, 1.25],
    [-32, 22, 34, 1.25],
    [ 32, 24, 36, 1.20],
    [-16, 27, 44, 1.10],
    [ 18, 26, 46, 1.15],
    [  0, 30, 52, 1.35],
    [-36, 25, 48, 1.15],
    [ 36, 26, 50, 1.20],
    [-24, summitY + 11, summitZ - 26, 1.30],
    [ 24, summitY + 12, summitZ - 24, 1.25],
    [  0, summitY + 15, summitZ - 34, 1.40]
  ];
  southSkyClouds.forEach(([cx, cy, cz, sc]) => {
    const skyCloud = createFluffyCloudGroup(sc, false);
    skyCloud.position.set(cx, cy, cz);
    worldGroup.add(skyCloud);
  });

  sinaiCutscene.summitY = summitY;
  sinaiCutscene.summitZ = summitZ;

  const altarBase = createBox(4.6, 0.9, 3.4, goldStepMat, 0, summitY + 0.45, summitZ);
  worldGroup.add(altarBase);

  // 제단 주변 장식 구름도 정상 바위 아래 칸 높이로 배치하여 십계명 돌판 시야 확보
  [
    [-7.2, -rowRise - 0.8, -6.5, 0.55],
    [ 7.2, -rowRise - 0.8, -6.5, 0.55],
    [-4.8, -rowRise - 0.6, -8.2, 0.60],
    [ 4.8, -rowRise - 0.6, -8.2, 0.60],
    [ 0.0, -rowRise - 0.5, -9.0, 0.65]
  ].forEach(([cx, cy, cz, sc]) => {
    const altarCloud = createFluffyCloudGroup(sc, true);
    altarCloud.position.set(cx, summitY + cy, summitZ + cz);
    worldGroup.add(altarCloud);
  });

  const tabletsGrp = new THREE.Group();
  const stoneTabletMat = matVoxel('#94a3b8', '#64748b');
  const stoneEngraveMat = matVoxel('#475569');
  const tabletL = createBox(1.05, 1.55, 0.26, stoneTabletMat, -0.58, 0.9, 0);
  const tabletR = createBox(1.05, 1.55, 0.26, stoneTabletMat, 0.58, 0.9, 0);
  const lineL1 = createBox(0.72, 0.12, 0.29, stoneEngraveMat, -0.58, 1.2, 0, false);
  const lineL2 = createBox(0.72, 0.12, 0.29, stoneEngraveMat, -0.58, 0.85, 0, false);
  const lineR1 = createBox(0.72, 0.12, 0.29, stoneEngraveMat, 0.58, 1.2, 0, false);
  const lineR2 = createBox(0.72, 0.12, 0.29, stoneEngraveMat, 0.58, 0.85, 0, false);

  const tabRing = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 2.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
  );
  tabRing.rotation.x = -Math.PI / 2;
  tabRing.position.y = 0.08;
  tabletsGrp.add(tabletL, tabletR, lineL1, lineL2, lineR1, lineR2, tabRing);
  tabletsGrp.position.set(0, summitY + 0.9, summitZ);
  worldGroup.add(tabletsGrp);
  sinaiCutscene.tabletsMesh = tabletsGrp;

  const sparkColors = [0xffffff, 0xfef08a, 0xfde047, 0xe0f2fe];
  for (let s = 0; s < 28; s++) {
    const spMat = new THREE.MeshBasicMaterial({ color: sparkColors[s % sparkColors.length], transparent: true, opacity: 0.9 });
    const sz = 0.22 + (s % 3) * 0.12;
    const spMesh = createBox(sz, sz, sz, spMat, 0, summitY + 2.0, summitZ, false);
    const ang = (s / 28) * Math.PI * 2;
    const rad = 1.2 + (s % 4) * 0.85;
    const baseY = summitY + 0.8 + (s % 5) * 0.75;
    spMesh.position.set(Math.cos(ang) * rad, baseY, summitZ + Math.sin(ang) * rad);
    worldGroup.add(spMesh);
    summitSparkles.push({ mesh: spMesh, ang, rad, baseY, phase: s * 0.6 });
  }

  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.38 });
  const innerBeamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
  const beamMesh = createBox(5.6, 38, 5.6, beamMat, 0, summitY + 19, summitZ, false);
  const innerBeamMesh = createBox(2.6, 38, 2.6, innerBeamMat, 0, summitY + 19, summitZ, false);
  beamMesh.visible = false;
  innerBeamMesh.visible = false;
  worldGroup.add(beamMesh, innerBeamMesh);
  sinaiCutscene.beamMesh = beamMesh;
  sinaiCutscene.innerBeamMesh = innerBeamMesh;

  targetObject = {
    type: 'ten_commandments',
    pos: new THREE.Vector3(0, summitY + 1.0, summitZ),
    label: createWorldLabel('✨ 시내산 정상 빛의 제단 (십계명 돌판 받기!)'),
    triggered: false
  };

  playerPos.set(0, 0, 29);
  lastGroundedY = 0;
  playerVelY = 0; isGrounded = true; playerFacing = Math.PI; cameraYaw = 0; cameraTargetYaw = 0;
  if (guideArrowGroup) guideArrowGroup.visible = (currentMode !== 'senior');
  snapCameraToPlayer();
  updateStageHUD();
}

function updateStage3Sinai(dt, now) {
  sinaiWaitingPeople.forEach(p => {
    const wave = Math.sin(now * 0.008 + p.phase) * 0.45;
    p.mesh.userData.lArm.rotation.x = -2.2 + wave;
    p.mesh.userData.rArm.rotation.x = -2.2 - wave;
  });

  summitSparkles.forEach(sp => {
    const curAng = sp.ang + now * 0.0025;
    sp.mesh.position.x = Math.cos(curAng) * sp.rad;
    sp.mesh.position.z = sinaiCutscene.summitZ + Math.sin(curAng) * sp.rad;
    sp.mesh.position.y = sp.baseY + Math.sin(now * 0.006 + sp.phase) * 0.35;
    const sc = 0.4 + Math.abs(Math.sin(now * 0.015 + sp.phase)) * 1.15;
    sp.mesh.scale.set(sc, sc, sc);
    sp.mesh.rotation.y += dt * 4;
    sp.mesh.rotation.x += dt * 3;
  });

  // 타임어택 물주머니 획득 시 +5초 연장
  sinaiClocks.forEach(ck => {
    if (ck.collected) return;
    ck.group.rotation.y += dt * 2.4;
    const d = Math.hypot(playerPos.x - ck.pos.x, playerPos.z - ck.pos.z);
    updateWorldLabelPos(ck.label, ck.pos, d < 22);
    if (d < 2.0 && Math.abs(playerPos.y - ck.pos.y) < 1.8) {
      ck.collected = true;
      ck.group.visible = false;
      ck.label.style.opacity = '0';
      timeRemaining += 5.0;
      playSfx('clock');
      showToast('💧 시원한 물주머니 획득! 제한 시간이 +5초 연장되었어요!');
    }
  });

  sinaiSafeCheckpoints.forEach(cp => {
    if (Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z) < 4.5 && Math.abs(playerPos.y - cp.y) < 0.8) {
      if (cp.y > sinaiLastCheckpoint.y) {
        sinaiLastCheckpoint.copy(cp);
      }
    }
  });

  sinaiCrumbles.forEach(cr => {
    const inXZ = playerPos.x > cr.platRef.minX && playerPos.x < cr.platRef.maxX &&
                 playerPos.z > cr.platRef.minZ && playerPos.z < cr.platRef.maxZ;
    const onPlat = isGrounded && inXZ && Math.abs(playerPos.y - cr.baseTopY) < 0.45;

    if (cr.state === 'idle' && onPlat) {
      cr.state = 'shaking';
      cr.timer = 0;
      playSfx('crumble');
    } else if (cr.state === 'shaking') {
      cr.timer += dt;
      cr.mesh.position.x = cr.basePos.x + Math.sin(now * 0.09) * 0.16;
      if (cr.timer >= 0.85) {
        cr.state = 'shattering';
        cr.timer = 0;
        cr.mesh.position.x = cr.basePos.x;
        cr.mesh.visible = false;
        cr.platRef.topY = -999;
        cr.shatterGroup.visible = true;
        cr.pieces.forEach(p => {
          p.mesh.position.set(p.ox, 0, p.oz);
          p.mesh.scale.set(1, 1, 1);
        });
        playSfx('crumble');

        if (onPlat || (inXZ && Math.abs(playerPos.y - cr.baseTopY) < 1.2)) {
          triggerDamageFlash();
          relocateSinaiPlayerOnHit(cr.stepIdx, cr.nodeIdx, '💥 바위가 부서져 무너졌어요!');
        }
      }
    } else if (cr.state === 'shattering') {
      cr.timer += dt;
      cr.pieces.forEach(p => {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += (p.vy - 18 * cr.timer) * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.z += dt * 6;
        const s = Math.max(0.05, 1 - cr.timer * 1.8);
        p.mesh.scale.set(s, s, s);
      });
      if (inXZ && playerPos.y < cr.baseTopY - 0.25) {
        triggerDamageFlash();
        relocateSinaiPlayerOnHit(cr.stepIdx, cr.nodeIdx, '💥 무너진 바위 틈으로 떨어져');
      }
      if (cr.timer >= 0.55) {
        cr.state = 'gone';
        cr.timer = 0;
        cr.shatterGroup.visible = false;
      }
    } else if (cr.state === 'gone') {
      cr.timer += dt;
      if (inXZ && playerPos.y < cr.baseTopY - 0.25) {
        triggerDamageFlash();
        relocateSinaiPlayerOnHit(cr.stepIdx, cr.nodeIdx, '💥 사라진 바위 자리로 발을 헛디뎌');
      }
      if (cr.timer >= 2.0) {
        cr.state = 'idle';
        cr.mesh.visible = true;
        cr.mesh.position.copy(cr.basePos);
        cr.platRef.topY = cr.baseTopY;
      }
    }
  });

  sinaiMagmaBlocks.forEach(mb => {
    const sway = Math.sin(now * 0.007 + (mb.phase || 0));
    mb.mesh.rotation.y = sway * 0.35;
    if (mb.mesh.userData && mb.mesh.userData.tongue) {
      mb.mesh.userData.tongue.scale.z = 0.6 + Math.abs(Math.sin(now * 0.025 + (mb.phase || 0))) * 0.8;
    }
    const hitRad = mb.radius || 1.15;
    if (Math.hypot(playerPos.x - mb.x, playerPos.z - mb.z) < hitRad && Math.abs(playerPos.y - mb.y) < 0.85) {
      triggerDamageFlash();
      playSfx('hit');
      relocateSinaiPlayerOnHit(mb.stepIdx, mb.nodeIdx, '🐍 광야 독사에게 물려');
    }
  });

  const tSec = now * 0.001;
  sinaiCloudLayers.forEach(cl => {
    cl.group.position.x = cl.baseX + Math.sin(tSec * (cl.speed || 1.5) + cl.phase) * (cl.ampX || 6.5);
    if (cl.baseY !== undefined) {
      cl.group.position.y = cl.baseY + Math.cos(tSec * 2.2 + cl.phase) * 0.16;
    }
  });

  sinaiHazardZones.forEach(hz => {
    hz.timer += dt;
    const isRockFall = (hz.kind === 'rockfall');
    const motionDuration = 1.5;
    const remain = hz.interval - hz.timer;

    if (remain <= motionDuration && remain > 0) {
      if (hz.warnFill) {
        hz.warnFill.material.opacity = 0.55 + Math.abs(Math.sin(now * 0.04)) * 0.35;
        hz.warnFill.material.color.setHex(0xef4444);
      }
      if (hz.activeXGroup) hz.activeXGroup.visible = true;

      const dropProg = 1 - (remain / motionDuration);

      if (isRockFall) {
        hz.rockFallGroup.visible = true;
        hz.rockFallGroup.position.y = hz.y + 12.5 * (1 - dropProg);
        hz.rockFallGroup.rotation.x += dt * 8;
        hz.rockFallGroup.rotation.z += dt * 5;
      } else {
        hz.boltMesh.visible = true;
        hz.boltMesh.position.y = hz.y + 10.5 * (1 - dropProg);
        hz.boltMesh.rotation.y = Math.sin(now * 0.06) * 0.25;
      }

      if (!hz._sfxPlayed) {
        hz._sfxPlayed = true;
        if (Math.abs(playerPos.y - hz.y) < 8) {
          playSfx(isRockFall ? 'crumble' : 'thunder');
        }
      }

      const inSquareZone = Math.abs(playerPos.x - hz.x) < hz.halfW &&
                           Math.abs(playerPos.z - hz.z) < hz.halfD &&
                           Math.abs(playerPos.y - hz.y) < 1.25;
      if (inSquareZone && (!hz._hitTriggered || now - hz._hitTriggered > 900)) {
        hz._hitTriggered = now;
        triggerDamageFlash();
        playSfx('hit');
        relocateSinaiPlayerOnHit(
          hz.stepIdx,
          hz.nodeIdx,
          isRockFall ? '🪨 떨어지는 낙석 구역에 닿아' : '⚡ 내리치는 번개 구역에 닿아'
        );
      }
    } else {
      if (hz.warnFill) {
        hz.warnFill.material.opacity = 0.24;
        hz.warnFill.material.color.setHex(0xfacc15);
      }
      if (hz.activeXGroup) hz.activeXGroup.visible = false;
      hz.boltMesh.visible = false;
      hz.rockFallGroup.visible = false;
    }

    if (hz.timer >= hz.interval) {
      hz.timer = 0;
      hz._sfxPlayed = false;
      hz._hitTriggered = 0;
    }
  });

  // 등반 구간에서 블록 이음매나 틈새로 빠지지 않도록 보정 (seamPad 적용)
  if (playerPos.z < 26.2) {
    const seamPad = 0.34;
    let matchedPlat = null;
    for (const p of platforms) {
      const refTopY = p.topY >= 0 ? p.topY : (p.baseTopY || -999);
      if (refTopY < 0) continue;
      if (
        playerPos.x >= p.minX - seamPad && playerPos.x <= p.maxX + seamPad &&
        playerPos.z >= p.minZ - seamPad && playerPos.z <= p.maxZ + seamPad
      ) {
        if (!matchedPlat || Math.abs(refTopY - lastGroundedY) < Math.abs((matchedPlat.topY >= 0 ? matchedPlat.topY : matchedPlat.baseTopY) - lastGroundedY)) {
          matchedPlat = p;
        }
      }
    }
    if (matchedPlat) {
      if (matchedPlat.topY >= 0 && playerPos.y < matchedPlat.topY - 0.45) {
        if (matchedPlat.topY - lastGroundedY <= 1.35) {
          playerPos.y = matchedPlat.topY;
          lastGroundedY = matchedPlat.topY;
          playerVelY = 0;
          isGrounded = true;
        } else {
          playSfx('hit');
          relocateSinaiPlayerOnHit(matchedPlat.stepIdx || 1, matchedPlat.nodeIdx || 1, '⛰️ 발을 헛디뎌');
        }
      }
    }
  }

  if (sinaiCutscene.tabletsMesh) {
    sinaiCutscene.tabletsMesh.rotation.y += dt * 1.8;
  }

  const pct = Math.min(100, Math.max(0, Math.round((playerPos.y / sinaiCutscene.summitY) * 100)));
  if (typeof window.syncStageHudCounter === 'function') window.syncStageHudCounter(`등반 ${pct}%`);
  else document.getElementById('hud-counter-text').textContent = `등반 ${pct}%`;
}

// -------------------------------------------------------------------------
// 5. 다리 분할 건설 & 나무 도끼질, 컷신 프레임 및 스테이지 프레임 업데이트
// -------------------------------------------------------------------------
function triggerPuzzleBuildOrSwitch() {
  if (!activeBuildTarget) return;

  if (activeBuildTarget.kind === 'chop') {
    performTreeChop(activeBuildTarget.ref);
    return;
  }

  if (activeBuildTarget.kind === 'build') {
    const bz = activeBuildTarget.ref;
    if (bz.built) return;
    const placed = bz.placedBlocks || 0, needed = bz.reqBlocks - placed;
    if (heldBlocks <= 0) {
      playSfx('wrong');
      showToast(`🪵 통나무가 없어요! 주변에서 통나무를 모아오세요! (남은 필요: ${needed}개)`);
      return;
    }
    const deposit = Math.min(heldBlocks, needed);
    heldBlocks -= deposit;
    bz.placedBlocks = placed + deposit;
    if (typeof bz.rebuildBridgeMesh === 'function') bz.rebuildBridgeMesh();

    playSfx('hammer');
    hammerAnimTimer = 1.25;
    hammerTargetPos = bz.pos.clone();

    if (bz.placedBlocks >= bz.reqBlocks) {
      bz.built = true; bz.bpGroup.visible = false; bz.solidGroup.visible = true; bz.label.style.opacity = '0';
      if (bz.colliderRef) { bz.colliderRef.minX = 9999; bz.colliderRef.maxX = 9999; }
      if (currentMode === 'timeattack') {
        timeRemaining += 2.0;
        showToast(`🌉 ${bz.title} 100% 완성! (+2초 시간 연장!)`);
      } else {
        showToast(`🔨 뚝딱뚝딱! ${bz.title}가 완전히 이어졌어요! 건너가세요!`);
      }
    } else {
      const remain = bz.reqBlocks - bz.placedBlocks;
      bz.label.innerHTML = `🪵 ${bz.title} (${bz.placedBlocks}/${bz.reqBlocks}개 시공됨 · ${remain}개 더 필요)`;
      if (currentMode === 'timeattack') {
        timeRemaining += 2.0;
        showToast(`🔨 다리 시공! (+2초 시간 연장! 남은 통나무 ${remain}개)`);
      } else {
        showToast(`🔨 백성들이 망치질로 다리 일부(${bz.placedBlocks}/${bz.reqBlocks})를 지었어요!`);
      }
    }
    updateCarriedBlocksVisual();
    updateStageHUD();
  }
}

function updateExodusCutsceneFrame(dt, now) {
  if (exodusSeagulls.length > 0) {
    exodusSeagulls.forEach(gull => {
      const u = gull.userData, ang = now * 0.0018 + u.phase;
      gull.position.x = u.baseX + Math.sin(ang) * 14;
      gull.position.z = u.baseZ + Math.cos(ang) * 7;
      gull.rotation.y = Math.atan2(Math.cos(ang) * 14, -Math.sin(ang) * 7);
      const flap = Math.sin(now * 0.016 + u.phase) * 0.48;
      u.lWing.rotation.z = flap; u.rWing.rotation.z = -flap;
    });
  }

  if (seaPartingCutscene.active) {
    seaPartingCutscene.timer += dt;
    const t = seaPartingCutscene.timer, sy = seaPartingCutscene.shoreY, sz = seaPartingCutscene.shoreZ;
    camera.position.lerp(new THREE.Vector3(0, sy + 9.5, sz + 13.5), 0.12);
    camera.lookAt(0, sy + 1.5, sz - 28);

    const splitProgress = Math.min(1, Math.max(0, (t - 0.4) / 3.2));
    const easeSplit = 1 - Math.pow(1 - splitProgress, 3), openDist = easeSplit * 15.5;
    seaPartingCutscene.leftSeaGroup.position.x = -openDist;
    seaPartingCutscene.rightSeaGroup.position.x = openDist;

    if (t > 0.3) {
      seaPartingCutscene.leftWaterWall.visible = true; seaPartingCutscene.rightWaterWall.visible = true;
      seaPartingCutscene.leftWaterWall.scale.y = 1 + easeSplit * 7.5;
      seaPartingCutscene.rightWaterWall.scale.y = 1 + easeSplit * 7.5;
    }
    if (t >= 2.2 && seaPartingCutscene.phase === 1) {
      seaPartingCutscene.phase = 2;
      showToast('✨ 바닷물이 좌우로 갈라져 마른 땅이 드러났습니다! (출애굽기 14:21)');
    }
    if (t >= 4.7) {
      seaPartingCutscene.active = false;
      if (playerLimbs.rArm) playerLimbs.rArm.rotation.x = 0;
      currentStage = 2;
      buildExodusStage2World();
      startStageBgm(2);
    }
    return true;
  }

  if (pillarCutscene.active) {
    pillarCutscene.timer += dt;
    const t = pillarCutscene.timer;
    const southZ = exodusStage2SlopeMeta ? exodusStage2SlopeMeta.southZ : 135;
    const northZ = exodusStage2SlopeMeta ? exodusStage2SlopeMeta.northZ : -135;

    flowingWaterTextures.forEach(tex => {
      tex.offset.x = (tex.offset.x + dt * 1.35) % 1;
      tex.offset.y = Math.sin(now * 0.008) * 0.18;
    });

    seaClosingWaves.forEach((w) => {
      const surge = Math.sin(now * 0.012 + w.phase);
      w.mesh1.position.y = w.baseY + surge * 0.85;
      w.mesh2.position.y = w.baseY + 0.25 + Math.cos(now * 0.015 + w.phase) * 1.05;
      w.mesh2.rotation.z = surge * 0.22;
    });

    camera.position.lerp(new THREE.Vector3(0, 26.5, northZ + 10.0), 0.09);
    camera.lookAt(0, 14.0, southZ + 35.0);

    const mergeProg = Math.min(1, t / 2.1);
    const easeMerge = mergeProg * mergeProg;
    if (pillarCutscene.leftClosingWall && pillarCutscene.rightClosingWall) {
      pillarCutscene.leftClosingWall.visible = true;
      pillarCutscene.rightClosingWall.visible = true;
      pillarCutscene.leftClosingWall.position.x = THREE.MathUtils.lerp(-25.5, -8.8, easeMerge);
      pillarCutscene.rightClosingWall.position.x = THREE.MathUtils.lerp(25.5, 8.8, easeMerge);
    }

    if (mergeProg > 0.45) {
      egyptianSoldiers.forEach(s => { s.mesh.position.y -= dt * 6.5; });
    }

    if (t >= 1.8 && pillarCutscene.phase === 1) {
      pillarCutscene.phase = 2;
      showToast('🌊 거센 파도와 함께 양쪽 바닷물이 다시 합쳐져 바닷길을 덮었습니다! (출 14:27)');
    }
    if (t >= 3.6) {
      pillarCutscene.active = false;
      openStageClearModal(2);
    }
    return true;
  }

  if (sinaiCutscene.active) {
    sinaiCutscene.timer += dt;
    const t = sinaiCutscene.timer;
    const sy = sinaiCutscene.summitY, sz = sinaiCutscene.summitZ;

    if (t > 0.45) {
      const wf = document.getElementById('white-fade');
      if (wf && wf.style.opacity !== '0') wf.style.opacity = '0';
    }

    summitSparkles.forEach(sp => {
      const curAng = sp.ang + now * 0.008;
      const closeRad = Math.max(0.8, sp.rad * (1 - Math.min(0.65, t * 0.2)));
      sp.mesh.position.x = Math.cos(curAng) * closeRad;
      sp.mesh.position.z = sz + 0.8 + Math.sin(curAng) * closeRad;
      sp.mesh.position.y = sy + 1.0 + ((sp.baseY - sy + t * 2.5) % 4.5);
      sp.mesh.scale.set(1.6, 1.6, 1.6);
    });

    if (sinaiCutscene.tabletsMesh) {
      sinaiCutscene.tabletsMesh.position.z = THREE.MathUtils.lerp(sz, sz + 1.1, Math.min(1, t / 2.2));
      sinaiCutscene.tabletsMesh.position.y = sy + 2.3 + Math.sin(now * 0.008) * 0.15;
      sinaiCutscene.tabletsMesh.rotation.y = Math.sin(t * 2.0) * 0.25;
    }

    if (sinaiCutscene.beamMesh && sinaiCutscene.innerBeamMesh) {
      const bPulse = 1.15 + Math.sin(now * 0.02) * 0.25;
      sinaiCutscene.beamMesh.scale.set(bPulse, 1, bPulse);
      sinaiCutscene.innerBeamMesh.rotation.y += dt * 3.5;
    }

    const camAngle = Math.sin(t * 0.5) * 2.5;
    camera.position.lerp(new THREE.Vector3(camAngle, sy + 4.2, sz + 7.2), 0.1);
    camera.lookAt(0, sy + 2.0, sz + 0.8);

    if (t >= 3.5) {
      sinaiCutscene.active = false;
      const wf = document.getElementById('white-fade');
      if (wf) wf.style.opacity = '0';
      if (playerLimbs.lArm) playerLimbs.lArm.rotation.x = 0;
      if (playerLimbs.rArm) playerLimbs.rArm.rotation.x = 0;
      openStageClearModal(3);
    }
    return true;
  }

  if (currentStage === 2 && (stage2CountdownActive || stage2WaitingGuideBeforeCountdown)) {
    updateStage2Speedrun(dt, now);
    snapCameraToPlayer();
    return true;
  }

  return false;
}

function updateExodusStageFrame(dt, now) {
  if (currentStage === 1 || currentStage === 2) {
    updateMosesFollowers(dt, now);
  }

  if (currentStage === 2) {
    updateStage2Speedrun(dt, now);
    if (!isPlaying) return;
  }

  if (currentStage === 3) {
    updateStage3Sinai(dt, now);
  }

  if (currentStage === 1 || currentStage === 2) {
    let nextGuideTarget = null;
    collectibleBlocks.forEach(cb => {
      if (cb.collected) return;

      if (cb.rolling && cb.bounds) {
        let nx = cb.group.position.x + cb.vx * dt;
        let nz = cb.group.position.z + cb.vz * dt;
        if (nx < cb.bounds.minX || nx > cb.bounds.maxX || !isSpawnSpotClear(nx, cb.group.position.z, 1.1)) {
          cb.vx = -cb.vx;
          nx = cb.group.position.x + cb.vx * dt;
        }
        if (nz < cb.bounds.minZ || nz > cb.bounds.maxZ || !isSpawnSpotClear(cb.group.position.x, nz, 1.1)) {
          cb.vz = -cb.vz;
          nz = cb.group.position.z + cb.vz * dt;
        }
        if (Math.random() < 0.015) {
          const rAng = Math.random() * Math.PI * 2;
          const spd = Math.hypot(cb.vx, cb.vz);
          cb.vx = Math.cos(rAng) * spd;
          cb.vz = Math.sin(rAng) * spd;
        }
        const by = getBaseGroundHeight(nx, nz);
        cb.group.position.set(nx, by, nz);
        cb.pos.set(nx, by + 0.5, nz);
        cb.boxMesh.rotation.x += dt * 4.5;
        cb.boxMesh.rotation.z += dt * 3.2;
      } else {
        cb.boxMesh.rotation.y += dt * 2.2;
        cb.boxMesh.position.y = 0.65 + Math.sin(now * 0.006 + cb.pos.x) * 0.16;
      }

      const d = Math.hypot(playerPos.x - cb.pos.x, playerPos.z - cb.pos.z);
      updateWorldLabelPos(cb.label, cb.pos, d < 28);
      if (d < 2.25) {
        if (currentStage === 1 && heldBlocks >= EXODUS_STAGE1_MAX_CARRY) {
          if (!cb.warnedAt || now - cb.warnedAt > 1800) {
            cb.warnedAt = now; playSfx('wrong');
            showToast(`🪵 통나무는 최대 ${EXODUS_STAGE1_MAX_CARRY}개까지만 지닐 수 있어요! 다리에 먼저 놓아주세요!`);
          }
          return;
        }
        cb.collected = true; cb.group.visible = false; cb.label.style.opacity = '0';
        heldBlocks++; updateCarriedBlocksVisual(); playSfx('rescue');
        if (currentMode === 'timeattack') {
          timeRemaining += 5.0;
          showToast(`🪵 통나무 획득! (보유 ${heldBlocks}개 · +5초 시간 연장!)`);
        } else {
          showToast(`🪵 통나무 건축물을 주웠어요! (현재 보유: ${heldBlocks}/${EXODUS_STAGE1_MAX_CARRY}개)`);
        }
      }
    });

    activeBuildTarget = null;

    choppingTrees.forEach(tr => {
      if (tr.chopped) {
        if (tr.fallTimer > 0 && tr.fallTimer < 1.0) {
          tr.fallTimer += dt * 2.8;
          tr.treePivot.rotation.z = Math.min(1, tr.fallTimer) * (Math.PI / 2);
          if (tr.fallTimer >= 1.0) tr.group.visible = false;
        }
        return;
      }
      if (tr.shakeTimer > 0) {
        tr.shakeTimer -= dt;
        tr.treePivot.rotation.z = Math.sin(now * 0.08) * 0.16;
      } else {
        tr.treePivot.rotation.z = 0;
      }
      if (tr.autoChopCooldown > 0) tr.autoChopCooldown -= dt;

      const d = Math.hypot(playerPos.x - tr.pos.x, playerPos.z - tr.pos.z);
      updateWorldLabelPos(tr.label, tr.pos, d < 28);
      if (d < 3.4) {
        activeBuildTarget = { kind: 'chop', ref: tr };
        if (d < 2.25 && tr.autoChopCooldown <= 0 && heldBlocks < EXODUS_STAGE1_MAX_CARRY) {
          tr.autoChopCooldown = 0.52;
          performTreeChop(tr);
        }
      }
    });

    buildZones.forEach(bz => {
      if (bz.built) return;
      const minD = Math.min(Math.hypot(playerPos.x - bz.centerPos.x, playerPos.z - bz.centerPos.z), Math.hypot(playerPos.x - bz.pos.x, playerPos.z - bz.pos.z));
      updateWorldLabelPos(bz.label, bz.centerPos, minD < 28);
      if (minD < 5.0) {
        activeBuildTarget = { kind: 'build', ref: bz };
        if (minD < 3.0 && heldBlocks > 0) triggerPuzzleBuildOrSwitch();
      }
    });

    const pBtn = document.getElementById('puzzle-build-btn');
    if (activeBuildTarget) {
      pBtn.classList.remove('hidden');
      if (activeBuildTarget.kind === 'chop') {
        const tr = activeBuildTarget.ref;
        pBtn.textContent = `🪓 나무 도끼질하기! (${tr.hits}/${tr.reqHits}회)`;
      } else {
        const bz = activeBuildTarget.ref, remain = bz.reqBlocks - (bz.placedBlocks || 0);
        pBtn.textContent = heldBlocks > 0 ? `🔨 ${bz.title} 통나무 놓기! (남은 필요 ${remain}개)` : `🪵 통나무 필요 (남은 수량 ${remain}개)`;
      }
    } else pBtn.classList.add('hidden');

    const nextUnbuilt = buildZones.find(b => !b.built);
    if (nextUnbuilt) {
      const remainNeeded = nextUnbuilt.reqBlocks - (nextUnbuilt.placedBlocks || 0);
      const canDepositNow = (heldBlocks >= remainNeeded) || (currentStage === 1 && heldBlocks >= EXODUS_STAGE1_MAX_CARRY);
      if (!canDepositNow) {
        let nearB = null, minBD = 999;
        collectibleBlocks.forEach(cb => {
          if (!cb.collected) {
            const bd = Math.hypot(playerPos.x - cb.pos.x, playerPos.z - cb.pos.z);
            if (bd < minBD) { minBD = bd; nearB = cb.pos; }
          }
        });
        choppingTrees.forEach(tr => {
          if (!tr.chopped) {
            const td = Math.hypot(playerPos.x - tr.pos.x, playerPos.z - tr.pos.z);
            if (td < minBD) { minBD = td; nearB = tr.pos; }
          }
        });
        nextGuideTarget = nearB || nextUnbuilt.centerPos;
      } else nextGuideTarget = nextUnbuilt.centerPos;
    } else if (targetObject) nextGuideTarget = targetObject.pos;

    if (nextGuideTarget && guideArrowGroup.visible) {
      guideArrowGroup.rotation.y = Math.atan2(nextGuideTarget.x - playerPos.x, nextGuideTarget.z - playerPos.z) - playerFacing;
    }

    if (targetObject && !targetObject.triggered) {
      const td = Math.hypot(playerPos.x - targetObject.pos.x, playerPos.z - targetObject.pos.z);
      updateWorldLabelPos(targetObject.label, targetObject.pos, td < 32);
      const ctxBtn = document.getElementById('context-action-btn');
      if (td < 4.2 && Math.abs(playerPos.y - targetObject.pos.y) < 3.2) {
        ctxBtn.classList.remove('hidden');
        ctxBtn.textContent = currentStage === 1 ? '🌊 지팡이 들어 홍해 가르기!' : '🌊 바닷물 합쳐 애굽 군대 막기!';
        if (td < 2.8) triggerContextAction();
      } else ctxBtn.classList.add('hidden');
    }
  }

  if (currentStage === 3 && targetObject && !targetObject.triggered) {
    const td = Math.hypot(playerPos.x - targetObject.pos.x, playerPos.z - targetObject.pos.z);
    updateWorldLabelPos(targetObject.label, targetObject.pos, td < 36);

    if (guideArrowGroup && guideArrowGroup.visible) {
      let nextStepTarget = targetObject.pos;
      for (let i = 1; i < sinaiStepNodes.length; i++) {
        if (sinaiStepNodes[i].y > lastGroundedY + 0.15) {
          nextStepTarget = sinaiStepNodes[i];
          break;
        }
      }
      guideArrowGroup.rotation.y = Math.atan2(nextStepTarget.x - playerPos.x, nextStepTarget.z - playerPos.z) - playerFacing;
    }

    const ctxBtn = document.getElementById('context-action-btn');
    if (td < 4.2 && Math.abs(playerPos.y - targetObject.pos.y) < 3.2) {
      ctxBtn.classList.remove('hidden');
      ctxBtn.textContent = '✨ 빛 가운데 십계명 돌판 받기!';
      if (td < 2.8) triggerContextAction();
    } else {
      ctxBtn.classList.add('hidden');
    }
  }
}
