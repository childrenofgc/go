// =========================================================================
// [ep4_multiplayer.js] 에피소드 4 오픈월드 전용 온라인 멀티플레이 & 협동 미션 1 (반석 위의 집 확장형)
// - 에피소드 4 완료 시 해금 · 캐릭터 선택(예수님·천사 제외) · 방 코드 입장
// - BroadcastChannel / localStorage 즉시 동기화 + 선택적 Firebase Realtime DB 온라인 릴레이 지원
// - 멀티플레이 미션 1: 반석 위의 집 확장형 (돌 20 + 나무 20, 도끼질 5회 / 돌 캐기 5회, 완료 시 말씀 출력)
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep4_mp = '1.3.6';

// [선택적 온라인 릴레이 설정] 무료 Firebase Realtime Database URL을 넣으면 서로 다른 기기 간 실시간 온라인 접속!
// 예: window.MP_FIREBASE_DB_URL = 'https://your-church-game-default-rtdb.asia-southeast1.firebasedatabase.app';
window.MP_FIREBASE_DB_URL = window.MP_FIREBASE_DB_URL || 'https://gwangneung-bible-game-default-rtdb.asia-southeast1.firebasedatabase.app/';

// 멀티플레이 선택 가능 캐릭터 15종 (기존 패스파인더/어드벤처러 보존 + 업그레이드 V2 2종 · 베드로·야고보·요한 포함 · 예수님/천사 제외)
const MP_FORBIDDEN_PRESETS = ['jesus', 'angel'];
const MP_DEFAULT_ROOM_ID = '광릉내 어린이';
const MP_ROOM_PLACEHOLDER = '예: 갈릴리 마을';
const MP_SELECTABLE_CHARACTERS = [
  { id: 'hero',          preset: 'hero',          idx: 0, icon: '🧭', name: '갈릴리 탐험가',    desc: '청록 망토 · 아이보리 튜닉',      palette: { skyTop: '#3e648c', skyBot: '#5782ab', body: '#efe9d8', accent: '#1e6f7d', hair: '#4a3222' } },
  { id: 'pathfinder',    preset: 'pathfinder',    idx: 0, icon: '🏕️', name: '든든한 패스파인더 대원', desc: '파란 반팔 · 노란 스카프',        palette: { skyTop: '#355a82', skyBot: '#4c79a8', body: '#2563eb', accent: '#facc15', hair: '#261910' } },
  { id: 'pathfinder_v2', preset: 'pathfinder_v2', idx: 0, icon: '🏕️', name: '씩씩한 패스파인더 대원', desc: '파란 반팔 · 카고 반바지',        palette: { skyTop: '#355a82', skyBot: '#4c79a8', body: '#2563eb', accent: '#b59a70', hair: '#664125' } },
  { id: 'adventurer',    preset: 'adventurer',    idx: 0, icon: '⭐', name: '용감한 어드벤처러 대원', desc: '노란 반팔 · 자주 스카프',        palette: { skyTop: '#3c5e84', skyBot: '#567ea8', body: '#facc15', accent: '#b91c1c', hair: '#3b2314' } },
  { id: 'adventurer_v2', preset: 'adventurer_v2', idx: 0, icon: '⭐', name: '명랑한 어드벤처러 대원', desc: '노란 반팔 · 데님 반바지',        palette: { skyTop: '#3c5e84', skyBot: '#567ea8', body: '#f0c840', accent: '#3a5775', hair: '#694225' } },
  { id: 'peter',      preset: 'peter',      idx: 0, icon: '⚓', name: '베드로',          desc: '청록 바다색 로브 · 황토 숄',  palette: { skyTop: '#385d82', skyBot: '#527ca6', body: '#46768e', accent: '#b26c2d', hair: '#533522' } },
  { id: 'james',      preset: 'james',      idx: 0, icon: '⛵', name: '야고보',          desc: '올리브 로브 · 베이지 숄',     palette: { skyTop: '#3e6486', skyBot: '#5882a6', body: '#7c8f52', accent: '#e2d3b3', hair: '#6b4328' } },
  { id: 'john',       preset: 'john',       idx: 0, icon: '❤️', name: '요한',            desc: '테라코타 로브 · 아이보리 숄', palette: { skyTop: '#45668a', skyBot: '#5e83a8', body: '#b35a40', accent: '#e8ddc4', hair: '#8c5e3a' } },
  { id: 'disciple_1', preset: 'disciple',   idx: 1, icon: '🎣', name: '어부 제자',       desc: '올리브 로브 · 아이보리 숄',   palette: { skyTop: '#3e6386', skyBot: '#5780a5', body: '#5c6446', accent: '#f0e8d5', hair: '#2b1d12' } },
  { id: 'disciple_2', preset: 'disciple',   idx: 2, icon: '🐑', name: '갈릴리 목자',     desc: '남청색 로브 · 크림 숄',       palette: { skyTop: '#3b5f86', skyBot: '#537ba3', body: '#3f5166', accent: '#f4efe6', hair: '#1e1b18' } },
  { id: 'female_0',   preset: 'female_0',   idx: 0, icon: '👩', name: '갈릴리 자매',     desc: '아이보리 베일 · 밤색 치마',   palette: { skyTop: '#46688d', skyBot: '#5e84ac', body: '#4e2f1e', accent: '#f4f4f2', hair: '#4a2c18' } },
  { id: 'female_1',   preset: 'female_1',   idx: 1, icon: '🌸', name: '베다니 자매',     desc: '버건디 치마 · 크림 베일',     palette: { skyTop: '#3c6285', skyBot: '#557da3', body: '#6b2c2e', accent: '#f7f0e4', hair: '#3b2212' } },
  { id: 'female_2',   preset: 'female_2',   idx: 2, icon: '🧺', name: '나사렛 자매',     desc: '남청색 치마 · 하늘빛 베일',   palette: { skyTop: '#3b6085', skyBot: '#547da6', body: '#2c4257', accent: '#f0f4f8', hair: '#29170b' } },
  { id: 'child_0',    preset: 'child',      idx: 0, icon: '👦', name: '꼬마 탐험가(남)', desc: '황토 로브 · 아이보리 두건',   palette: { skyTop: '#3d638b', skyBot: '#5882ac', body: '#8d6649', accent: '#ece6d8', hair: '#221a15' } },
  { id: 'child_1',    preset: 'child',      idx: 1, icon: '👧', name: '꼬마 탐험가(여)', desc: '버건디 치마 · 크림 베일',     palette: { skyTop: '#46688e', skyBot: '#6086ad', body: '#6b2c2e', accent: '#f7f0e4', hair: '#3b2212' } }
];
window.MP_SELECTABLE_CHARACTERS = MP_SELECTABLE_CHARACTERS;
window.MP_FORBIDDEN_PRESETS = MP_FORBIDDEN_PRESETS;
window.__mpCharPortraitCache = window.__mpCharPortraitCache || {};

window.isMiracleMultiplayerMode = false;

function _getKoreanParticleRo(word) {
  const s = String(word || '').trim();
  if (!s) return '로';
  let lastCode = s.charCodeAt(s.length - 1);
  // 괄호로 끝나는 이름("꼬마 탐험가(남)" 등)은 괄호 앞이나 닫는 글자 기준 처리
  if (s.endsWith(')') && s.length >= 2) {
    lastCode = s.charCodeAt(s.length - 2);
  }
  if (lastCode < 0xac00 || lastCode > 0xd7a3) return '로';
  const jong = (lastCode - 0xac00) % 28;
  return (jong !== 0 && jong !== 8) ? '으로' : '로';
}

const MiracleMultiplayer = {
  active: false,
  peerId: 'mp_' + Math.random().toString(36).slice(2, 10),
  roomId: MP_DEFAULT_ROOM_ID,
  selectedCharId: 'hero',
  _entryRoomUserEdited: false,
  _roomLiveCounts: {},
  _visitedRoomsLoading: false,
  _visitedRoomsSeq: 0,
  _lastVisitedRenderList: [],
  charViewAngles: {},
  channel: null,
  syncTimer: 0,
  remoteSyncTimer: 0,
  remotePlayers: new Map(), // peerId -> { name, preset, idx, mesh, label, bubble, targetPos, rotY, lastSeen, chopping, emote, emoteTimer, lastEmoteAt }
  particles: [],
  signalRings: [],
  lightPillars: [],
  localEmote: { text: '', at: 0, timer: 0 },
  _localPetTimer: 0,
  _localDrawWaterTimer: 0,
  _localWaterFarmTimer: 0,
  _localWaterDropAccum: 0,
  _localWateringJar: null,
  _localWateringJarHostRef: null,
  _syncSeq: 0,
  _playersPollInFlight: false,
  _myStatePushInFlight: false,
  _villageSyncInFlight: false,
  _playersPollTimer: 0,
  _myStatePushTimer: 0,
  _villageSyncTimer: 0,
  _bgHeartbeatId: null,
  _serverTimeOffsetMs: 0,
  _hasServerTimeOffset: false,
  _peerCloudObs: new Map(),
  _recentlySeenPeers: new Map(),
  _localHarvestBag: null,
  _localHarvestBagHostRef: null,
  _localHarvestBagPreset: null,
  _localHarvestBagLastGood: undefined,
  questCollapsed: false,
  harvestCooldown: 0,
  nearestTarget: null, // { kind: 'wood'|'stone'|'deliver', node?, dist }
  mission: {
    id: 'mp_rock_house',
    stoneReq: 20,
    woodReq: 20,
    stoneDeposited: 0,
    woodDeposited: 0,
    carryStone: 0,
    carryWood: 0,
    maxCarryEach: 5,
    completed: false,
    builtStage: 0,
    siteGroup: null,
    houseGroup: null,
    siteRing: null,
    siteLabel: null
  },

  isUnlocked() {
    if (window.__mpAdminBypassUnlock === true) return true;
    if (typeof window.isEpisode4CompletedForMultiplayer === 'function') {
      return window.isEpisode4CompletedForMultiplayer();
    }
    return false;
  },

  launchFromAdmin(opts = {}) {
    window.__mpAdminBypassUnlock = true;
    const room = String(opts.room || MP_DEFAULT_ROOM_ID).trim().slice(0, 16) || MP_DEFAULT_ROOM_ID;
    const charId = String(opts.charId || 'hero').trim() || 'hero';
    this.selectCharacter(charId, { silent: true });
    this.ensureEntryModal();
    if (opts.autoEnter !== false) {
      this.enterMultiplayerWorld(room, this.selectedCharId);
    } else {
      this.openEntryModal({ initialRoom: room });
    }
  },

  getCharConfig(charId) {
    const found = MP_SELECTABLE_CHARACTERS.find(c => c.id === charId);
    if (!found || MP_FORBIDDEN_PRESETS.includes(found.preset)) {
      return MP_SELECTABLE_CHARACTERS[0];
    }
    return found;
  },

  getCharacterViewSide(charId) {
    return this.charViewAngles[charId] === 'back' ? 'back' : 'front';
  },

  buildCharacterShowcaseScene(cfg, viewSide = 'front') {
    if (typeof THREE === 'undefined' || typeof window.createLowPolyPersonMesh !== 'function') return null;

    const cardScene = new THREE.Scene();
    cardScene.background = new THREE.Color(0x4b77a3);
    const cardCam = new THREE.PerspectiveCamera(34, 320 / 400, 0.1, 60);

    // 소프트 클레이 패싯 입체감과 부드러운 바닥 그림자가 살아나는 3점 스튜디오 조명 구성
    const amb = new THREE.AmbientLight(0xfffaf0, 0.18);
    const hemi = new THREE.HemisphereLight(0xf8fbff, 0x85786b, 0.30);
    const keySun = new THREE.DirectionalLight(0xfff6e6, 0.68);
    keySun.position.set(3.2, 6.2, 5.2);
    keySun.castShadow = true;
    if (keySun.shadow) {
      keySun.shadow.mapSize.set(512, 512);
      keySun.shadow.camera.left = -1.4;
      keySun.shadow.camera.right = 1.4;
      keySun.shadow.camera.top = 2.4;
      keySun.shadow.camera.bottom = -0.6;
      keySun.shadow.camera.near = 1.0;
      keySun.shadow.camera.far = 16.0;
      keySun.shadow.bias = -0.0008;
      keySun.shadow.normalBias = 0.02;
    }
    const rim = new THREE.DirectionalLight(0xdbeafe, 0.20);
    rim.position.set(-4.5, 4.0, -4.0);
    cardScene.add(amb, hemi, keySun, rim);

    const tempGeos = [];
    const tempMats = [];

    const stoneGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.22, 12);
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x7c6d58 });
    const pedestal = new THREE.Mesh(stoneGeo, stoneMat);
    pedestal.position.set(0, -0.11, 0);
    pedestal.receiveShadow = true;
    tempGeos.push(stoneGeo);
    tempMats.push(stoneMat);

    const grassGeo = new THREE.CylinderGeometry(0.72, 0.74, 0.05, 12);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x557a46 });
    const grassRim = new THREE.Mesh(grassGeo, grassMat);
    grassRim.position.set(0, -0.015, 0);
    grassRim.receiveShadow = true;
    tempGeos.push(grassGeo);
    tempMats.push(grassMat);

    const shadowGeo = new THREE.CircleGeometry(0.42, 16);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.28 });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.012, 0);
    tempGeos.push(shadowGeo);
    tempMats.push(shadowMat);

    cardScene.add(pedestal, grassRim, contactShadow);

    // 실제 인게임 3D 캐릭터 고해상도(LOD 0) 모델 그대로 생성
    const lod = window.createLowPolyPersonMesh(cfg.preset, cfg.idx);
    const charGrp = (lod && lod.levels && lod.levels[0] && lod.levels[0].object) ? lod.levels[0].object : lod;
    if (!charGrp) return null;
    if (lod && lod.scale && charGrp !== lod && charGrp.scale) {
      charGrp.scale.copy(lod.scale);
    }
    const sc = (lod && lod.scale && typeof lod.scale.y === 'number') ? lod.scale.y : 1.0;

    charGrp.position.set(0, 0.02, 0);
    // 앞모습(0.32 rad): 패스파인더·어드벤처러 오른팔 어깨 패치가 정면 카메라를 향하도록 3/4 회전
    // 뒷모습(PI + 0.30 rad): 망토·탐험가방·배낭·베일 뒷태가 자연스럽게 보이도록 회전
    charGrp.rotation.y = (viewSide === 'back') ? (Math.PI + 0.30) : 0.32;

    const rig = (lod && lod.userData) ? lod.userData : null;
    if (rig) {
      if (rig.lArm) rig.lArm.rotation.x = 0.08;
      if (rig.rArm) rig.rArm.rotation.x = -0.10;
      if (rig.lElbow) rig.lElbow.rotation.x = -0.18;
      if (rig.rElbow) rig.rElbow.rotation.x = -0.18;
      if (rig.lWrist) rig.lWrist.rotation.x = 0.06;
      if (rig.rWrist) rig.rWrist.rotation.x = 0.06;
      if (rig.lKnee) rig.lKnee.rotation.x = 0.04;
      if (rig.rKnee) rig.rKnee.rotation.x = 0.03;
      if (rig.torsoPivot) rig.torsoPivot.rotation.y = (viewSide === 'back') ? -0.05 : 0.06;
      if (rig.head) rig.head.rotation.y = (viewSide === 'back') ? 0.04 : -0.08;
      if (rig.capePivot) rig.capePivot.rotation.x = 0.06;
    }
    cardScene.add(charGrp);

    const lookY = sc * 1.05;
    const camDist = Math.max(3.45, sc * 4.45);
    cardCam.position.set(0, sc * 1.18, camDist);
    cardCam.lookAt(0, lookY, 0);

    const disposeScene = () => {
      tempGeos.forEach(g => { try { if (g && typeof g.dispose === 'function') g.dispose(); } catch (e) {} });
      tempMats.forEach(m => { try { if (m && typeof m.dispose === 'function') m.dispose(); } catch (e) {} });
      if (typeof charGrp.traverse === 'function') {
        charGrp.traverse(obj => {
          if (!obj || !obj.isMesh) return;
          if (obj.geometry && !(obj.geometry.userData && obj.geometry.userData._cached) && typeof obj.geometry.dispose === 'function') {
            try { obj.geometry.dispose(); } catch (e) {}
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => {
            if (m && !(m.userData && m.userData._cached) && typeof m.dispose === 'function') {
              try { m.dispose(); } catch (e) {}
            }
          });
        });
      }
    };

    return {
      cardScene,
      cardCam,
      enableShadow: true,
      lightSum: amb.intensity + hemi.intensity + keySun.intensity + rim.intensity,
      charScale: sc,
      viewSide,
      disposeScene
    };
  },

  _drawCharPortraitFallback(ctx, W, H, cfg, viewSide) {
    const pal = cfg.palette || { skyTop: '#3e648c', skyBot: '#5782ab', body: '#d6ccb4', accent: '#0f766e', hair: '#3b2314' };
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(0.72, pal.skyBot);
    grad.addColorStop(1, '#334b63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 풀/돌 받침대
    ctx.fillStyle = '#557a46';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.80, 90, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c6d58';
    ctx.fillRect(W * 0.5 - 86, H * 0.80, 172, 26);

    // 차분한 캐릭터 실루엣
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.roundRect(W * 0.5 - 42, H * 0.43, 84, 128, 22);
    ctx.fill();

    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.roundRect(viewSide === 'back' ? W * 0.5 - 32 : W * 0.5 - 20, H * 0.44, viewSide === 'back' ? 64 : 40, 88, 12);
    ctx.fill();

    ctx.fillStyle = viewSide === 'back' ? pal.hair : '#eac4a2';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.31, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.icon || '🧭', W * 0.5, H * 0.20);
  },

  renderCharacterPortraitDataURL(cfg, viewSide = 'front') {
    const side = (viewSide === 'back') ? 'back' : 'front';
    const cacheKey = `${cfg.id}_${side}`;
    if (window.__mpCharPortraitCache[cacheKey]) {
      return window.__mpCharPortraitCache[cacheKey];
    }

    const W = 320;
    const H = 400;
    let canvas = null;
    try {
      canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
    } catch (e) {
      return '';
    }
    const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx) return '';

    let builtRef = null;
    let rendered3D = false;
    if (typeof _renderDioramaSceneToCanvas === 'function') {
      rendered3D = _renderDioramaSceneToCanvas(ctx, W, H, () => {
        builtRef = this.buildCharacterShowcaseScene(cfg, side);
        return builtRef;
      });
      if (builtRef && typeof builtRef.disposeScene === 'function') {
        builtRef.disposeScene();
      }
    }

    if (!rendered3D) {
      this._drawCharPortraitFallback(ctx, W, H, cfg, side);
    } else {
      // 과도한 밝기 없이 입체감을 살리는 하단 소프트 비네트
      const vig = ctx.createLinearGradient(0, H * 0.65, 0, H);
      vig.addColorStop(0, 'rgba(15, 23, 42, 0)');
      vig.addColorStop(1, 'rgba(15, 23, 42, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, H * 0.65, W, H * 0.35);
    }

    try {
      const dataUrl = canvas.toDataURL('image/png');
      if (rendered3D && dataUrl) {
        window.__mpCharPortraitCache[cacheKey] = dataUrl;
      }
      return dataUrl;
    } catch (e) {
      return '';
    }
  },

  refreshAllCharacterPortraits() {
    const track = document.getElementById('mp-char-track');
    if (!track) return;
    MP_SELECTABLE_CHARACTERS.forEach(cfg => {
      const side = this.getCharacterViewSide(cfg.id);
      const img = track.querySelector(`img[data-mp-portrait="${cfg.id}"]`);
      if (img) {
        const src = this.renderCharacterPortraitDataURL(cfg, side);
        if (src) img.src = src;
      }
      const flipBtn = track.querySelector(`button[data-char-flip="${cfg.id}"]`);
      if (flipBtn) {
        flipBtn.textContent = side === 'back' ? '↻ 앞모습' : '↻ 뒷모습';
      }
    });
  },

  refreshPortraitForClubKey(clubKey) {
    if (!clubKey) return;
    const targetIds = (clubKey === 'pathfinder')
      ? ['pathfinder', 'pathfinder_v2']
      : ((clubKey === 'adventurer') ? ['adventurer', 'adventurer_v2'] : [clubKey]);
    const track = document.getElementById('mp-char-track');
    targetIds.forEach(charId => {
      delete window.__mpCharPortraitCache[`${charId}_front`];
      delete window.__mpCharPortraitCache[`${charId}_back`];
      if (!track) return;
      const cfg = this.getCharConfig(charId);
      if (!cfg || cfg.id !== charId) return;
      const img = track.querySelector(`img[data-mp-portrait="${cfg.id}"]`);
      if (img) {
        const src = this.renderCharacterPortraitDataURL(cfg, this.getCharacterViewSide(cfg.id));
        if (src) img.src = src;
      }
    });
  },

  toggleCharacterAngle(charId) {
    const cfg = this.getCharConfig(charId);
    const curSide = this.getCharacterViewSide(cfg.id);
    const nextSide = (curSide === 'back') ? 'front' : 'back';
    this.charViewAngles[cfg.id] = nextSide;

    const track = document.getElementById('mp-char-track');
    if (track) {
      const img = track.querySelector(`img[data-mp-portrait="${cfg.id}"]`);
      if (img) {
        const src = this.renderCharacterPortraitDataURL(cfg, nextSide);
        if (src) img.src = src;
      }
      const flipBtn = track.querySelector(`button[data-char-flip="${cfg.id}"]`);
      if (flipBtn) {
        flipBtn.textContent = nextSide === 'back' ? '↻ 앞모습' : '↻ 뒷모습';
      }
    }
    if (cfg.id !== this.selectedCharId) {
      this.selectCharacter(cfg.id, { scroll: true, silent: true });
    }
    if (typeof playSfx === 'function') playSfx('switch');
  },

  scrollToCharacter(charId, instant = false) {
    const track = document.getElementById('mp-char-track');
    if (!track) return;
    const slot = track.querySelector(`.mp-char-slot[data-char-id="${charId}"]`);
    if (!slot) return;
    this._programmaticScrollUntil = Date.now() + (instant ? 250 : 480);
    const targetLeft = Math.max(0, slot.offsetLeft - (track.clientWidth - slot.offsetWidth) * 0.5);
    if (typeof track.scrollTo === 'function') {
      track.scrollTo({ left: targetLeft, behavior: instant ? 'auto' : 'smooth' });
    } else {
      track.scrollLeft = targetLeft;
    }
  },

  stepCharacter(delta) {
    const curIdx = MP_SELECTABLE_CHARACTERS.findIndex(c => c.id === this.selectedCharId);
    const baseIdx = curIdx >= 0 ? curIdx : 0;
    const nextIdx = Math.max(0, Math.min(MP_SELECTABLE_CHARACTERS.length - 1, baseIdx + delta));
    const nextCfg = MP_SELECTABLE_CHARACTERS[nextIdx];
    if (nextCfg) {
      this.selectCharacter(nextCfg.id, { scroll: true });
    }
  },

  selectCharacter(charId, opts = {}) {
    const cfg = this.getCharConfig(charId);
    const prevId = this.selectedCharId;
    this.selectedCharId = cfg.id;
    window.selectedMiracleHeroPreset = { preset: cfg.preset, idx: cfg.idx };

    const charIdx = MP_SELECTABLE_CHARACTERS.findIndex(c => c.id === cfg.id);
    const cards = document.querySelectorAll('#mp-char-track .mp-char-card[data-char-id]');
    cards.forEach(card => {
      const isSel = card.dataset.charId === cfg.id;
      card.classList.toggle('is-selected', isSel);
      card.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    });

    const dots = document.querySelectorAll('#mp-char-dots button[data-char-dot]');
    dots.forEach(dot => {
      const isAct = dot.dataset.charDot === cfg.id;
      dot.className = isAct
        ? 'w-5 h-2 rounded-full bg-amber-600 transition-all'
        : 'w-2 h-2 rounded-full bg-amber-300/80 hover:bg-amber-400 transition-all';
    });

    const idxBadge = document.getElementById('mp-char-index-badge');
    if (idxBadge && charIdx >= 0) {
      idxBadge.textContent = `${charIdx + 1} / ${MP_SELECTABLE_CHARACTERS.length}`;
    }

    const enterBtn = document.getElementById('mp-enter-world-btn');
    if (enterBtn) {
      this.updateEnterButtonLabel();
    }

    if (opts.scroll !== false) {
      this.scrollToCharacter(cfg.id, Boolean(opts.instant));
    }
    if (!opts.silent && (prevId !== cfg.id || opts.forceSound)) {
      if (typeof playSfx === 'function') playSfx('switch');
    }
  },

  bindCharTrackSwipeInteraction(track) {
    if (!track || track._mpSwipeBound) return;
    track._mpSwipeBound = true;

    track.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        track.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }, { passive: false });

    let isDown = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startScrollLeft = 0;
    let lastX = 0;
    let lastT = 0;
    let velocity = 0;
    let didDrag = false;
    let momentumRaf = 0;
    let scrollSyncTimer = null;

    const setTrackTilt = (deg) => {
      track.style.setProperty('--swipe-tilt', `${deg.toFixed(1)}deg`);
    };

    const stopMomentum = () => {
      if (momentumRaf) {
        cancelAnimationFrame(momentumRaf);
        momentumRaf = 0;
      }
    };

    const findNearestCharId = () => {
      const slots = track.querySelectorAll('.mp-char-slot');
      if (!slots || slots.length === 0) return null;
      const center = track.scrollLeft + track.clientWidth * 0.5;
      let bestId = null;
      let bestDist = Infinity;
      slots.forEach(slot => {
        const slotCenter = slot.offsetLeft + slot.offsetWidth * 0.5;
        const d = Math.abs(slotCenter - center);
        if (d < bestDist) {
          bestDist = d;
          bestId = slot.dataset.charId;
        }
      });
      return bestId;
    };

    const snapAndSelectNearest = () => {
      track.classList.remove('is-pointer-dragging');
      setTrackTilt(0);
      const nearestId = findNearestCharId();
      if (nearestId) {
        this.selectCharacter(nearestId, { scroll: true });
      }
    };

    track.addEventListener('dragstart', (e) => e.preventDefault());
    track.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stopMomentum();
      if (scrollSyncTimer) { clearTimeout(scrollSyncTimer); scrollSyncTimer = null; }
      isDown = true;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastT = performance.now();
      startScrollLeft = track.scrollLeft;
      velocity = 0;
      didDrag = false;
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDown || (pointerId !== null && e.pointerId !== pointerId)) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastT);
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const stepDx = e.clientX - lastX;
      lastX = e.clientX;
      lastT = now;

      if (!didDrag && Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy) * 0.8) {
        didDrag = true;
        track.classList.add('is-pointer-dragging');
      }
      if (didDrag) {
        track.scrollLeft = startScrollLeft - dx;
        velocity = stepDx / dt;
        setTrackTilt(Math.max(-9, Math.min(9, stepDx * 0.45)));
      }
    });

    const endSwipe = () => {
      if (!isDown) return;
      isDown = false;
      pointerId = null;
      if (!didDrag) {
        setTrackTilt(0);
        return;
      }
      window._mpCharSuppressClickUntil = Date.now() + 360;

      let coastV = Math.max(-2.6, Math.min(2.6, velocity)) * 16;
      if (Math.abs(coastV) < 1.2) {
        snapAndSelectNearest();
        return;
      }
      const tick = () => {
        track.scrollLeft -= coastV;
        setTrackTilt(Math.max(-8, Math.min(8, coastV * 0.35)));
        coastV *= 0.90;
        if (Math.abs(coastV) > 0.65 && track.scrollLeft > 0 && track.scrollLeft < track.scrollWidth - track.clientWidth) {
          momentumRaf = requestAnimationFrame(tick);
        } else {
          momentumRaf = 0;
          snapAndSelectNearest();
        }
      };
      momentumRaf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointerup', (e) => {
      if (!isDown || (pointerId !== null && e.pointerId !== pointerId)) return;
      endSwipe();
    });
    window.addEventListener('pointercancel', (e) => {
      if (!isDown || (pointerId !== null && e.pointerId !== pointerId)) return;
      endSwipe();
    });

    // 모바일 네이티브 관성 터치 스크롤 종료 시에도 중앙 캐릭터 자동 선택
    track.addEventListener('scroll', () => {
      if (isDown || momentumRaf) return;
      if (Date.now() < (this._programmaticScrollUntil || 0)) {
        if (scrollSyncTimer) { clearTimeout(scrollSyncTimer); scrollSyncTimer = null; }
        return;
      }
      if (scrollSyncTimer) clearTimeout(scrollSyncTimer);
      scrollSyncTimer = setTimeout(() => {
        scrollSyncTimer = null;
        if (isDown || momentumRaf || Date.now() < (this._programmaticScrollUntil || 0)) return;
        const nearestId = findNearestCharId();
        if (nearestId && nearestId !== this.selectedCharId) {
          this.selectCharacter(nearestId, { scroll: false });
        }
      }, 115);
    }, { passive: true });

    const modal = document.getElementById('mp-entry-modal');
    if (modal && !modal._mpArrowBound) {
      modal._mpArrowBound = true;
      document.addEventListener('keydown', (e) => {
        if (modal.classList.contains('hidden')) return;
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.stepCharacter(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.stepCharacter(-1);
        }
      });
    }
  },

  _escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  getVisitedRoomsPlayerKey() {
    if (window.MiracleMpVillage && typeof window.MiracleMpVillage.getMyPlayerKey === 'function') {
      return window.MiracleMpVillage.getMyPlayerKey();
    }
    const rawId = (window.explorerName && String(window.explorerName).trim()) || this.peerId || 'player';
    const cleaned = String(rawId)
      .replace(/[^a-zA-Z0-9가-힣_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
    return cleaned.slice(0, 48) || 'anon_player';
  },

  getVisitedRoomsStorageKey() {
    return 'ep4_mp_visited_rooms_v1_' + this.getVisitedRoomsPlayerKey();
  },

  _normalizeVisitedRoomsPayload(raw) {
    const out = { lastRoomId: '', rooms: [] };
    if (!raw || typeof raw !== 'object') return out;
    const byName = new Map();
    const list = Array.isArray(raw.rooms) ? raw.rooms : [];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const name = String((it && it.name) || it || '').trim().slice(0, 16);
      if (!name) continue;
      const ts = Math.max(0, Number(it && it.lastVisitedAt) || 0);
      const cnt = Math.max(1, Number(it && it.visitCount) || 1);
      const prev = byName.get(name);
      if (!prev) {
        byName.set(name, { name, lastVisitedAt: ts, visitCount: cnt });
      } else {
        prev.lastVisitedAt = Math.max(prev.lastVisitedAt, ts);
        prev.visitCount = Math.max(prev.visitCount, cnt);
      }
    }
    out.rooms = Array.from(byName.values())
      .sort((a, b) => (b.lastVisitedAt || 0) - (a.lastVisitedAt || 0))
      .slice(0, 20);
    const rawLast = String(raw.lastRoomId || '').trim().slice(0, 16);
    if (rawLast && byName.has(rawLast)) {
      out.lastRoomId = rawLast;
    } else if (out.rooms.length > 0) {
      out.lastRoomId = out.rooms[0].name;
    }
    return out;
  },

  loadVisitedRoomsLocal() {
    try {
      const raw = localStorage.getItem(this.getVisitedRoomsStorageKey());
      if (!raw) return { lastRoomId: '', rooms: [] };
      return this._normalizeVisitedRoomsPayload(JSON.parse(raw));
    } catch (e) {
      return { lastRoomId: '', rooms: [] };
    }
  },

  saveVisitedRoomsLocal(data) {
    const clean = this._normalizeVisitedRoomsPayload(data);
    try {
      localStorage.setItem(this.getVisitedRoomsStorageKey(), JSON.stringify(clean));
    } catch (e) {}
    return clean;
  },

  getRecentRoomId() {
    const data = this.loadVisitedRoomsLocal();
    return String(data.lastRoomId || '').trim().slice(0, 16);
  },

  getVisitedRoomList() {
    const data = this.loadVisitedRoomsLocal();
    return { lastRoomId: data.lastRoomId, items: data.rooms.slice() };
  },

  recordVisitedRoom(roomName) {
    const name = String(roomName || '').trim().slice(0, 16);
    if (!name) return;
    const now = Date.now();
    const data = this.loadVisitedRoomsLocal();
    const existing = data.rooms.find(r => r.name === name);
    if (existing) {
      existing.lastVisitedAt = now;
      existing.visitCount = Math.max(1, (Number(existing.visitCount) || 0) + 1);
    } else {
      data.rooms.unshift({ name, lastVisitedAt: now, visitCount: 1 });
    }
    data.lastRoomId = name;
    this.saveVisitedRoomsLocal(data);
    this.updateVisitedRoomsCountBadge();

    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (base && typeof fetch === 'function') {
      const pKey = encodeURIComponent(this.getVisitedRoomsPlayerKey());
      const rKey = encodeURIComponent(name);
      const vc = existing ? existing.visitCount : 1;
      fetch(`${base}/mp_user_rooms/${pKey}/${rKey}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, lastVisitedAt: now, visitCount: vc })
      }).catch(() => {});
    }
  },

  removeVisitedRoom(roomName) {
    const name = String(roomName || '').trim().slice(0, 16);
    if (!name) return;
    const data = this.loadVisitedRoomsLocal();
    data.rooms = data.rooms.filter(r => r.name !== name);
    if (data.lastRoomId === name) {
      data.lastRoomId = data.rooms.length > 0 ? data.rooms[0].name : '';
    }
    this.saveVisitedRoomsLocal(data);
    this.updateVisitedRoomsCountBadge();
    const roomInput = document.getElementById('mp-room-input');
    if (roomInput && roomInput.value.trim().slice(0, 16) === name) {
      roomInput.value = this.getRecentRoomId();
      roomInput.classList.remove('mp-room-input-invalid');
      this.updateRoomInputClearBtn();
      this.updateEnterButtonLabel();
    }

    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (base && typeof fetch === 'function') {
      const pKey = encodeURIComponent(this.getVisitedRoomsPlayerKey());
      const rKey = encodeURIComponent(name);
      fetch(`${base}/mp_user_rooms/${pKey}/${rKey}.json`, { method: 'DELETE' }).catch(() => {});
    }
    const ov = document.getElementById('mp-visited-rooms-overlay');
    if (ov && !ov.classList.contains('hidden')) {
      this.renderVisitedRoomsList();
    }
    if (typeof playSfx === 'function') playSfx('switch');
  },

  async syncVisitedRoomsFromCloud() {
    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (!base || typeof fetch !== 'function') return null;
    try {
      const pKey = encodeURIComponent(this.getVisitedRoomsPlayerKey());
      const res = await this._fetchWithTimeout(`${base}/mp_user_rooms/${pKey}.json`, {}, 4500);
      if (!res || !res.ok) return null;
      this._updateServerTimeOffsetFromHeader(res);
      const obj = await res.json();
      const local = this.loadVisitedRoomsLocal();
      const map = new Map();
      local.rooms.forEach(r => map.set(r.name, { ...r }));
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach(k => {
          const item = obj[k];
          if (!item || typeof item !== 'object') return;
          const name = String(item.name || decodeURIComponent(k)).trim().slice(0, 16);
          if (!name) return;
          const ts = Math.max(0, Number(item.lastVisitedAt) || 0);
          const vc = Math.max(1, Number(item.visitCount) || 1);
          const cur = map.get(name);
          if (!cur) {
            map.set(name, { name, lastVisitedAt: ts, visitCount: vc });
          } else {
            cur.lastVisitedAt = Math.max(cur.lastVisitedAt || 0, ts);
            cur.visitCount = Math.max(cur.visitCount || 1, vc);
          }
        });
      }
      const merged = this.saveVisitedRoomsLocal({
        lastRoomId: local.lastRoomId,
        rooms: Array.from(map.values())
      });
      if (merged.rooms.length > 0 && merged.rooms[0].name !== merged.lastRoomId) {
        merged.lastRoomId = merged.rooms[0].name;
        this.saveVisitedRoomsLocal(merged);
      }
      const roomInput = document.getElementById('mp-room-input');
      if (roomInput && !this._entryRoomUserEdited) {
        roomInput.value = this.getRecentRoomId();
        this.updateRoomInputClearBtn();
        this.updateEnterButtonLabel();
      }
      this.updateVisitedRoomsCountBadge();
      return merged;
    } catch (e) {
      return null;
    }
  },

  async fetchLivePlayerCountsForRooms(roomNames) {
    const names = Array.from(new Set((roomNames || []).map(n => String(n || '').trim().slice(0, 16)).filter(Boolean)));
    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (!base || typeof fetch !== 'function') {
      names.forEach(n => { this._roomLiveCounts[n] = null; });
      return this._roomLiveCounts;
    }
    await Promise.all(names.map(async (roomName) => {
      try {
        const rKey = encodeURIComponent(roomName);
        const res = await this._fetchWithTimeout(`${base}/mp_rooms/${rKey}/players.json`, {}, 4500);
        if (!res || !res.ok) {
          this._roomLiveCounts[roomName] = null;
          return;
        }
        this._updateServerTimeOffsetFromHeader(res);
        const playersObj = await res.json();
        const serverNow = this._hasServerTimeOffset ? (Date.now() + this._serverTimeOffsetMs) : null;
        let cnt = 0;
        if (playersObj && typeof playersObj === 'object') {
          Object.keys(playersObj).forEach(pid => {
            const p = playersObj[pid];
            if (!p || typeof p !== 'object' || typeof p.ts !== 'number') return;
            const fresh = (serverNow !== null)
              ? (Math.abs(serverNow - p.ts) <= 24000)
              : (Math.abs(Date.now() - p.ts) <= 22000);
            if (fresh) cnt++;
          });
        }
        this._roomLiveCounts[roomName] = cnt;
      } catch (e) {
        this._roomLiveCounts[roomName] = null;
      }
    }));
    return this._roomLiveCounts;
  },

  updateVisitedRoomsCountBadge() {
    const badge = document.getElementById('mp-visited-rooms-count');
    if (!badge) return;
    const { items } = this.getVisitedRoomList();
    badge.textContent = String(items.length);
    badge.classList.toggle('is-zero', items.length === 0);
  },

  updateRoomInputClearBtn() {
    const clearBtn = document.getElementById('mp-room-clear-btn');
    const roomInput = document.getElementById('mp-room-input');
    if (!clearBtn) return;
    const hasVal = Boolean(roomInput && roomInput.value.length > 0);
    clearBtn.classList.toggle('hidden', !hasVal);
  },

  updateEnterButtonLabel() {
    const enterBtn = document.getElementById('mp-enter-world-btn');
    if (!enterBtn) return;
    const cfg = this.getCharConfig(this.selectedCharId);
    const roomInput = document.getElementById('mp-room-input');
    const typed = roomInput ? roomInput.value.trim().slice(0, 16) : '';
    if (!typed) {
      enterBtn.classList.add('is-room-empty');
      enterBtn.innerHTML = `<span class="mp-enter-char-tag">✏️ 방 이름을 입력해 주세요</span>`;
      return;
    }
    enterBtn.classList.remove('is-room-empty');
    const safeRoom = this._escapeHtml(typed);
    const safeChar = this._escapeHtml(cfg.name);
    const part = _getKoreanParticleRo(cfg.name);
    enterBtn.innerHTML = `<span class="mp-enter-room-tag">🌐 [${safeRoom}]</span> <span class="mp-enter-char-tag">${safeChar}${part} 입장!</span>`;
  },

  clearRoomInput() {
    const roomInput = document.getElementById('mp-room-input');
    if (!roomInput) return;
    roomInput.value = '';
    roomInput.classList.remove('mp-room-input-invalid');
    this._entryRoomUserEdited = true;
    this.updateRoomInputClearBtn();
    this.updateEnterButtonLabel();
    try { roomInput.focus(); } catch (e) {}
    if (typeof playSfx === 'function') playSfx('switch');
  },

  _formatRelativeVisitTime(ts) {
    if (!ts) return '방문 기록';
    const diff = Math.max(0, Date.now() - ts);
    if (diff < 60000) return '방금 전';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
    return `${Math.floor(diff / 86400000)}일 전`;
  },

  renderVisitedRoomsList() {
    const listEl = document.getElementById('mp-visited-rooms-list');
    if (!listEl) return;
    const { lastRoomId, items } = this.getVisitedRoomList();
    this._lastVisitedRenderList = items;
    const loading = Boolean(this._visitedRoomsLoading);

    if (items.length === 0) {
      if (loading) {
        listEl.innerHTML = `<div class="mp-visited-empty"><div class="text-2xl mb-1">⏳</div><div class="font-jua text-sm text-amber-950">기존 마을 기록을 확인하고 있어요...</div></div>`;
      } else {
        listEl.innerHTML = `
          <div class="mp-visited-empty">
            <div class="text-2xl sm:text-3xl mb-1">🏡</div>
            <div class="font-jua text-sm sm:text-base text-amber-950">아직 들어갔던 마을이 없어요</div>
            <p class="text-[11px] sm:text-xs font-bold text-amber-900/75 mt-1 leading-snug">
              방 이름(${this._escapeHtml(MP_ROOM_PLACEHOLDER)})을 직접 입력해 첫 마을을 만들어 보세요!
            </p>
            <button type="button" onclick="window.MiracleMultiplayer.focusRoomInputFromVisitedOverlay()"
                    class="mc-btn mt-2.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-jua text-xs sm:text-sm shadow">
              ✏️ 방 이름 입력하러 가기
            </button>
          </div>
        `;
      }
      return;
    }

    listEl.innerHTML = items.map((item, idx) => {
      const liveCnt = Object.prototype.hasOwnProperty.call(this._roomLiveCounts, item.name)
        ? this._roomLiveCounts[item.name]
        : undefined;
      let onlineHtml = '';
      if (loading && liveCnt === undefined) {
        onlineHtml = `<span class="mp-visited-online-pill is-loading">⏳ 인원 확인 중</span>`;
      } else if (typeof liveCnt === 'number') {
        onlineHtml = (liveCnt > 0)
          ? `<span class="mp-visited-online-pill is-live">🟢 ${liveCnt}명 접속 중</span>`
          : `<span class="mp-visited-online-pill is-empty">⚪ 0명 접속 중</span>`;
      } else if (loading) {
        onlineHtml = `<span class="mp-visited-online-pill is-loading">⏳ 확인 중</span>`;
      } else {
        onlineHtml = `<span class="mp-visited-online-pill is-empty">⚠️ 오프라인</span>`;
      }

      const isRecent = Boolean(lastRoomId && item.name === lastRoomId);
      const recentBadge = isRecent
        ? `<span class="px-1.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950 font-jua text-[9px] shrink-0">최근</span>`
        : '';
      const deleteBtn = `<button type="button" aria-label="기록 삭제" onclick="event.stopPropagation(); window.MiracleMultiplayer.onVisitedRoomDeleteClick(${idx});"
                   class="w-5 h-5 rounded-full bg-slate-200/80 hover:bg-rose-200 text-slate-600 hover:text-rose-800 font-jua text-[10px] leading-none flex items-center justify-center shrink-0">✕</button>`;
      const timeText = this._formatRelativeVisitTime(item.lastVisitedAt);

      return `
        <div role="button" tabindex="0" onclick="window.MiracleMultiplayer.onVisitedRoomCardClick(${idx}, false)"
             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault(); window.MiracleMultiplayer.onVisitedRoomCardClick(${idx}, false);}"
             class="mp-visited-card ${isRecent ? 'is-recent' : ''}">
          <div class="flex items-center justify-between gap-1.5 min-w-0">
            <div class="flex items-center gap-1 min-w-0">
              <span class="text-sm shrink-0">🏠</span>
              <span class="font-jua text-xs sm:text-sm text-amber-950 truncate">${this._escapeHtml(item.name)}</span>
              ${recentBadge}
            </div>
            ${deleteBtn}
          </div>
          <div class="flex items-center justify-between gap-1.5 mt-1.5">
            <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
              ${onlineHtml}
              <span class="text-[10px] font-bold text-slate-500 whitespace-nowrap">${timeText}</span>
            </div>
            <button type="button" onclick="event.stopPropagation(); window.MiracleMultiplayer.onVisitedRoomCardClick(${idx}, true)"
                    class="mc-btn px-2.5 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-jua text-[11px] shrink-0 shadow">
              입장 ▶
            </button>
          </div>
        </div>
      `;
    }).join('');
  },

  focusRoomInputFromVisitedOverlay() {
    this.closeVisitedRoomsOverlay();
    const roomInput = document.getElementById('mp-room-input');
    if (roomInput) {
      try { roomInput.focus(); } catch (e) {}
    }
    if (typeof playSfx === 'function') playSfx('switch');
  },

  onVisitedRoomCardClick(idx, enterNow = false) {
    const item = this._lastVisitedRenderList && this._lastVisitedRenderList[idx];
    if (!item || !item.name) return;
    this.selectVisitedRoom(item.name, enterNow);
  },

  onVisitedRoomDeleteClick(idx) {
    const item = this._lastVisitedRenderList && this._lastVisitedRenderList[idx];
    if (!item || !item.name) return;
    this.removeVisitedRoom(item.name);
  },

  selectVisitedRoom(roomName, enterNow = false) {
    const cleanName = String(roomName || '').trim().slice(0, 16);
    if (!cleanName) return;
    const roomInput = document.getElementById('mp-room-input');
    if (roomInput) {
      roomInput.value = cleanName;
      roomInput.classList.remove('mp-room-input-invalid');
    }
    this._entryRoomUserEdited = true;
    this.updateRoomInputClearBtn();
    this.updateEnterButtonLabel();
    this.closeVisitedRoomsOverlay();
    if (enterNow) {
      this.enterMultiplayerWorld(cleanName);
    } else {
      if (typeof playSfx === 'function') playSfx('switch');
      if (typeof showToast === 'function') {
        showToast(`🏠 [${cleanName}] 마을을 선택했어요! 캐릭터를 고른 뒤 입장해 보세요!`);
      }
    }
  },

  openVisitedRoomsOverlay() {
    const ov = document.getElementById('mp-visited-rooms-overlay');
    if (!ov) return;
    ov.classList.remove('hidden');
    ov.classList.add('flex');
    if (typeof playSfx === 'function') playSfx('switch');
    this.refreshVisitedRoomsOverlay();
  },

  closeVisitedRoomsOverlay() {
    const ov = document.getElementById('mp-visited-rooms-overlay');
    if (ov) {
      ov.classList.add('hidden');
      ov.classList.remove('flex');
    }
  },

  async refreshVisitedRoomsOverlay() {
    const seq = ++this._visitedRoomsSeq;
    this._visitedRoomsLoading = true;
    this.renderVisitedRoomsList();
    try {
      await this.syncVisitedRoomsFromCloud();
      if (seq !== this._visitedRoomsSeq) return;
      const { items } = this.getVisitedRoomList();
      if (items.length > 0) {
        await this.fetchLivePlayerCountsForRooms(items.map(it => it.name));
      }
    } finally {
      if (seq === this._visitedRoomsSeq) {
        this._visitedRoomsLoading = false;
        this.renderVisitedRoomsList();
      }
    }
  },

  ensureEntryModal() {
    let modal = document.getElementById('mp-entry-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'mp-entry-modal';
    modal.className = 'hidden fixed inset-0 z-50 items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-hidden';
    const charSlotsHtml = MP_SELECTABLE_CHARACTERS.map(c => `
      <div class="mp-char-slot" data-char-id="${c.id}">
        <div role="button" tabindex="0" data-char-id="${c.id}" aria-label="${c.name} 선택"
             onclick="if(Date.now()<(window._mpCharSuppressClickUntil||0))return; window.MiracleMultiplayer.selectCharacter('${c.id}');"
             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault(); window.MiracleMultiplayer.selectCharacter('${c.id}');}"
             class="mp-char-card">
          <div class="mp-char-portrait-wrap">
            <img data-mp-portrait="${c.id}" class="mp-char-portrait-img" alt="${c.name} 3D 모습" draggable="false" />
            <span class="mp-char-selected-badge">✓ 선택됨</span>
            <button type="button" data-char-flip="${c.id}" aria-label="${c.name} 앞/뒷모습 전환"
                    onclick="event.stopPropagation(); window.MiracleMultiplayer.toggleCharacterAngle('${c.id}');"
                    class="mp-char-flip-btn">↻ 뒷모습</button>
          </div>
          <div class="mp-char-meta">
            <div class="mp-char-name font-jua text-xs sm:text-sm text-amber-950 truncate">${c.icon} ${c.name}</div>
            <div class="mp-char-desc text-[10px] text-slate-600 truncate">${c.desc}</div>
          </div>
        </div>
      </div>
    `).join('');

    const dotsHtml = MP_SELECTABLE_CHARACTERS.map(c => `
      <button type="button" data-char-dot="${c.id}" aria-label="${c.name} 보기"
              onclick="window.MiracleMultiplayer.selectCharacter('${c.id}')"
              class="w-2 h-2 rounded-full bg-amber-300/80 hover:bg-amber-400 transition-all"></button>
    `).join('');

    modal.innerHTML = `
      <div class="mp-entry-card mc-card modal-scroll relative w-full max-w-2xl rounded-3xl p-3 sm:p-5 text-center flex flex-col max-h-[94dvh] overflow-hidden">
        <div class="mp-entry-header flex items-center justify-between border-b-2 border-amber-300 pb-2 mb-2 shrink-0">
          <div class="text-left min-w-0">
            <span class="inline-block px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-950 font-jua text-[10px]">🤝 에피소드 4 친구와 함께하기</span>
            <h2 class="font-jua text-base sm:text-xl text-amber-950 mt-0.5 truncate">친구와 함께 마을 입장하기</h2>
          </div>
          <button type="button" onclick="window.MiracleMultiplayer.closeEntryModal()"
                  class="mc-btn px-3 py-1 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-jua text-xs shrink-0">닫기 ✕</button>
        </div>

        <div class="mp-room-row bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-2 mb-2 text-left shrink-0">
          <div class="mp-room-input-col min-w-0">
            <label for="mp-room-input" class="mp-room-label block font-jua text-xs text-amber-900 mb-1">🏠 방(마을) 이름<span class="mp-room-label-extra"> (직접 입력 · 최근 방문 방 자동 표시)</span></label>
            <div class="mp-room-input-wrap relative flex items-center">
              <input id="mp-room-input" type="text" maxlength="16" value="" placeholder="${MP_ROOM_PLACEHOLDER}" autocomplete="off"
                     onkeydown="if(event.key==='Enter'){event.preventDefault(); window.MiracleMultiplayer.enterMultiplayerWorld();}"
                     style="user-select: text; -webkit-user-select: text; touch-action: auto;"
                     class="w-full pl-3 pr-7 py-1.5 rounded-xl border-2 border-amber-400 bg-white font-bold text-slate-900 text-sm placeholder:text-slate-400 placeholder:font-normal" />
              <button id="mp-room-clear-btn" type="button" aria-label="마을 이름 지우기"
                      onclick="window.MiracleMultiplayer.clearRoomInput()"
                      class="mp-room-clear-btn hidden">✕</button>
            </div>
          </div>
          <button id="mp-open-visited-btn" type="button" onclick="window.MiracleMultiplayer.openVisitedRoomsOverlay()"
                  class="mp-visited-btn mc-btn px-3 py-1.5 rounded-xl bg-amber-200 hover:bg-amber-300 border-2 border-amber-500/80 text-amber-950 font-jua text-xs sm:text-sm shrink-0">
            <span class="mp-visited-btn-label">🏘️ 기존 마을 들어가기</span>
            <span id="mp-visited-rooms-count" class="mp-visited-count-pill is-zero">0</span>
          </button>
        </div>

        <div class="mp-char-section text-left mb-2 flex flex-col min-h-0 flex-1">
          <div class="flex items-center justify-between gap-2 mb-1 shrink-0">
            <span class="font-jua text-xs sm:text-sm text-amber-950 truncate">🎭 캐릭터 선택 (좌우 스와이프 · 인게임 3D)</span>
            <span id="mp-char-index-badge" class="px-2 py-0.5 rounded-full bg-amber-200/90 text-amber-950 font-jua text-[10px] shrink-0">1 / ${MP_SELECTABLE_CHARACTERS.length}</span>
          </div>

          <div class="mp-char-carousel-wrap relative flex items-center min-h-0 flex-1">
            <button type="button" aria-label="이전 캐릭터" onclick="window.MiracleMultiplayer.stepCharacter(-1)"
                    class="mp-char-nav-btn mp-char-nav-prev mc-btn-slim">‹</button>
            <div id="mp-char-track" class="mp-char-scroll-track">${charSlotsHtml}</div>
            <button type="button" aria-label="다음 캐릭터" onclick="window.MiracleMultiplayer.stepCharacter(1)"
                    class="mp-char-nav-btn mp-char-nav-next mc-btn-slim">›</button>
          </div>

          <div class="mp-char-dots-row flex items-center justify-center gap-1.5 mt-1 shrink-0">
            <div id="mp-char-dots" class="flex items-center gap-1">${dotsHtml}</div>
          </div>
          <p class="mp-char-swipe-hint text-[10px] sm:text-[11px] text-amber-900/75 font-bold text-center mt-0.5 shrink-0">
            👈 좌우로 터치 스와이프해 캐릭터를 고르고, ↻ 뒷모습으로 전체 모습을 확인하세요 👉
          </p>
        </div>

        <div class="mp-mission-banner p-2 rounded-2xl bg-sky-50 border border-sky-300 text-left text-[11px] text-sky-950 mb-2 leading-snug shrink-0">
          <b>🏘️ 협동 온라인 마을 — 우리가 함께 세우는 성경 마을:</b>
          나무(도끼질 5회)·돌(채굴 5회)을 모아 <b>대형 2층 반석 위의 집</b>과 <b>상점 4곳(양젖·생선·곡물·옷)</b>을 함께 짓고, <b>마을 일지</b>와 <b>중앙 게시판</b>에 발자취를 남겨 보세요!
        </div>

        <button id="mp-enter-world-btn" type="button" onclick="window.MiracleMultiplayer.enterMultiplayerWorld()"
                class="mp-enter-btn is-room-empty mc-btn w-full py-2 sm:py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-jua text-sm sm:text-lg shadow-lg shrink-0">
          <span class="mp-enter-char-tag">✏️ 방 이름을 입력해 주세요</span>
        </button>

        <div id="mp-visited-rooms-overlay" class="mp-visited-overlay hidden absolute inset-0 z-30 flex-col bg-amber-50/98 backdrop-blur-md p-3 sm:p-4 text-left">
          <div class="mp-visited-ov-hdr flex items-center justify-between gap-2 pb-2 mb-2 border-b-2 border-amber-300 shrink-0">
            <div class="min-w-0">
              <h3 class="font-jua text-sm sm:text-lg text-amber-950 truncate">🏘️ 기존 마을 들어가기</h3>
              <p class="mp-visited-ov-sub text-[10px] sm:text-xs font-bold text-amber-900/75 truncate">내가 들어갔던 마을과 현재 접속 중인 친구 수를 확인하세요!</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" onclick="window.MiracleMultiplayer.refreshVisitedRoomsOverlay()"
                      class="mc-btn px-2.5 py-1 rounded-xl bg-sky-200 hover:bg-sky-300 text-sky-950 font-jua text-xs">🔄 새로고침</button>
              <button type="button" onclick="window.MiracleMultiplayer.closeVisitedRoomsOverlay()"
                      class="mc-btn px-2.5 py-1 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-jua text-xs">◀ 돌아가기</button>
            </div>
          </div>
          <div id="mp-visited-rooms-list" class="mp-visited-grid flex-1 min-h-0 overflow-y-auto pr-0.5"></div>
          <p class="mp-visited-ov-foot text-[10px] sm:text-[11px] font-bold text-amber-900/80 text-center pt-1.5 mt-1 border-t border-amber-200 shrink-0">
            💡 마을 카드를 누르면 이름이 선택되고, [입장 ▶]을 누르면 선택한 캐릭터로 바로 들어가요!
          </p>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const roomInputEl = document.getElementById('mp-room-input');
    if (roomInputEl && !roomInputEl._mpInputBound) {
      roomInputEl._mpInputBound = true;
      roomInputEl.addEventListener('input', () => {
        this._entryRoomUserEdited = true;
        roomInputEl.classList.remove('mp-room-input-invalid');
        this.updateRoomInputClearBtn();
        this.updateEnterButtonLabel();
      });
    }
    const track = document.getElementById('mp-char-track');
    this.bindCharTrackSwipeInteraction(track);
    if (!this._entryLayoutResizeBound) {
      this._entryLayoutResizeBound = true;
      const scheduleLayout = () => {
        if (this._entryLayoutRaf) cancelAnimationFrame(this._entryLayoutRaf);
        this._entryLayoutRaf = (typeof requestAnimationFrame === 'function')
          ? requestAnimationFrame(() => {
              this._entryLayoutRaf = 0;
              this.updateEntryModalLayout();
            })
          : 0;
        if (!this._entryLayoutRaf) this.updateEntryModalLayout();
      };
      window.addEventListener('resize', scheduleLayout, { passive: true });
      window.addEventListener('orientationchange', scheduleLayout, { passive: true });
      if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
        window.visualViewport.addEventListener('resize', scheduleLayout, { passive: true });
      }
      if (typeof ResizeObserver === 'function') {
        const cardEl = modal.querySelector('.mp-entry-card');
        if (cardEl) {
          this._entryCardResizeObs = new ResizeObserver(scheduleLayout);
          this._entryCardResizeObs.observe(cardEl);
        }
      }
    }
    this.refreshAllCharacterPortraits();
    this.selectCharacter(this.selectedCharId, { scroll: true, instant: true, silent: true });
    this.updateEntryModalLayout();
    return modal;
  },

  updateEntryModalLayout() {
    const modal = document.getElementById('mp-entry-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    const entryCard = modal.querySelector('.mp-entry-card');
    const carouselWrap = modal.querySelector('.mp-char-carousel-wrap');
    const track = document.getElementById('mp-char-track');
    if (!entryCard || !carouselWrap || !track) return;

    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 600;
    const maxModalH = Math.max(180, Math.floor(vh * 0.95));
    entryCard.style.maxHeight = maxModalH + 'px';

    const wrapH = carouselWrap.clientHeight;
    const wrapW = carouselWrap.clientWidth;
    if (wrapH <= 0 || wrapW <= 0) return;

    // 캐러셀 외 나머지 요소(헤더·방 입력·버튼 등)의 높이를 제외해 피드백 루프 없는 실제 가용 높이 계산
    const modalCs = window.getComputedStyle ? window.getComputedStyle(modal) : null;
    const outerPadY = modalCs ? ((parseFloat(modalCs.paddingTop) || 0) + (parseFloat(modalCs.paddingBottom) || 0)) : 16;
    const chromeH = Math.max(0, entryCard.offsetHeight - wrapH);
    const availH = Math.max(68, Math.min(vh - outerPadY, maxModalH) - chromeH);

    const safeH = Math.max(62, availH - 16);
    const metaH = (availH < 150) ? 20 : (availH < 205 ? 26 : 42);
    const maxPortraitH = Math.max(44, safeH / 1.03 - metaH);
    const wFromH = maxPortraitH * 0.8;
    const wFromW = Math.max(60, wrapW * 0.46);
    const cardW = Math.round(Math.max(58, Math.min(204, wFromH, wFromW)));

    track.style.setProperty('--mp-card-w', cardW + 'px');
    track.style.setProperty('--mp-card-scale', (cardW / 184).toFixed(3));
    modal.classList.toggle('mp-entry-compact', cardW < 132);
    modal.classList.toggle('mp-entry-mini', cardW < 104);

    if (cardW !== this._lastEntryCardW || wrapW !== this._lastEntryWrapW) {
      this._lastEntryCardW = cardW;
      this._lastEntryWrapW = wrapW;
      this.scrollToCharacter(this.selectedCharId, true);
    }
  },

  toggleQuestCard() {
    this.questCollapsed = !this.questCollapsed;
    const body = document.getElementById('mp-quest-body');
    const tog = document.getElementById('mp-quest-toggle');
    if (body) body.classList.toggle('hidden', this.questCollapsed);
    if (tog) tog.textContent = this.questCollapsed ? '▾' : '▴';
  },

  dockOnlineBadgeInTopHud() {
    const badge = document.getElementById('mp-online-badge');
    const progressBox = document.getElementById('hud-progress-box');
    const miniNav = document.getElementById('miracle-mini-nav');
    const isMpActive = Boolean(this.active || window.isMiracleMultiplayerMode);
    if (progressBox) {
      progressBox.classList.toggle('hidden', isMpActive);
    }
    if (!badge || !progressBox || !progressBox.parentElement) return false;
    const row = progressBox.parentElement;
    const badgeBeforeTarget = (isMpActive && miniNav && miniNav.parentElement === row) ? miniNav : progressBox;
    if (badge.parentElement !== row || badge.nextElementSibling !== badgeBeforeTarget) {
      row.insertBefore(badge, badgeBeforeTarget);
    }
    badge.classList.remove('fixed', 'right-2', 'sm:right-3', 'z-30');
    badge.classList.add('flex', 'items-center', 'gap-1', 'sm:gap-1.5', 'px-2', 'sm:px-2.5', 'py-1', 'rounded-full', 'bg-slate-900/90', 'border', 'border-emerald-400', 'text-white', 'shadow-lg', 'backdrop-blur-sm', 'pointer-events-auto', 'shrink-0');
    badge.style.top = '';
    if (isMpActive && miniNav) {
      if (miniNav.parentElement !== row || badge.nextElementSibling !== miniNav) {
        row.insertBefore(miniNav, progressBox);
      }
      miniNav.style.cursor = 'pointer';
      miniNav.title = '목표 방향과 거리 안내 (누르면 하늘 빛기둥 표시)';
      if (!miniNav.dataset.mpClickBound) {
        miniNav.dataset.mpClickBound = '1';
        miniNav.addEventListener('click', () => {
          if (window.MiracleMultiplayer && window.MiracleMultiplayer.active) {
            window.MiracleMultiplayer.locateFocusedSite();
          }
        });
      }
    }
    return true;
  },

  positionRightHud() {
    const docked = this.dockOnlineBadgeInTopHud();
    const badge = document.getElementById('mp-online-badge');
    const hud = document.getElementById('miracle-mp-hud');
    const hudTopRight = document.getElementById('hud-top-right');
    let safeTop = 48;
    if (hudTopRight) {
      const r = hudTopRight.getBoundingClientRect();
      if (r && r.bottom > 0) safeTop = Math.max(44, Math.ceil(r.bottom) + 6);
    }
    if (badge && !docked) {
      badge.style.top = `${safeTop}px`;
    }
    if (hud) {
      let hudTopY = safeTop;
      if (!docked) {
        hudTopY = safeTop + 32;
        if (badge && !badge.classList.contains('hidden')) {
          const br = badge.getBoundingClientRect();
          if (br && br.bottom > 0) hudTopY = Math.ceil(br.bottom) + 6;
        }
      }
      hud.style.top = `${hudTopY}px`;
    }
  },

  ensureMultiplayerHUD() {
    // 1) 항상 화면에 고정되는 [접속자 수 · 방 이름] 전용 상단 배지 (우측 상단 첫 행에 네비게이터 왼쪽으로 도킹!)
    let badge = document.getElementById('mp-online-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'mp-online-badge';
      badge.className = 'hidden flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-slate-900/90 border border-emerald-400 text-white shadow-lg backdrop-blur-sm pointer-events-auto shrink-0';
      badge.innerHTML = `
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
        <span id="mp-online-count-text" class="font-jua text-[10px] sm:text-[11px] text-emerald-200 whitespace-nowrap">접속 중 1명</span>
        <span id="mp-online-room-text" class="text-[10px] text-slate-300 truncate max-w-[68px] sm:max-w-[84px]">· ${MP_DEFAULT_ROOM_ID}</span>
        <button type="button" onclick="window.MiracleMultiplayer.exitToOpening()"
                class="ml-0.5 px-1.5 py-0.5 rounded-full bg-slate-700 hover:bg-slate-600 text-[9px] font-jua text-slate-200 shrink-0">나가기</button>
      `;
      document.body.appendChild(badge);
    }
    this.dockOnlineBadgeInTopHud();

    // 2) 감정표현 · 인사 시그널 바 (공정 미니창 제거 — 우측 상단 네비게이터 바로 아래 2행 배치)
    let hud = document.getElementById('miracle-mp-hud');
    if (hud) {
      this.positionRightHud();
      return hud;
    }
    hud = document.createElement('div');
    hud.id = 'miracle-mp-hud';
    hud.className = 'hidden fixed right-2 sm:right-3 z-20 flex flex-col items-end gap-1 pointer-events-auto';
    hud.style.top = '50px';
    hud.innerHTML = `
      <!-- 초소형 감정표현 · 인사 시그널 바 (누르면 내 캐릭터와 상대방 화면 모두에 말풍선 + 신호 링 전송!) -->
      <div id="mp-emote-bar" class="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-900/85 border border-slate-600/80 shadow">
        <button type="button" title="안녕!" onclick="window.MiracleMultiplayer.sendEmote('👋 안녕!')" class="w-6 h-6 rounded-full hover:bg-slate-700 text-xs flex items-center justify-center">👋</button>
        <button type="button" title="같이 해요!" onclick="window.MiracleMultiplayer.sendEmote('🙌 같이 해요!')" class="w-6 h-6 rounded-full hover:bg-slate-700 text-xs flex items-center justify-center">🙌</button>
        <button type="button" title="사랑해요!" onclick="window.MiracleMultiplayer.sendEmote('❤️ 축복해요!')" class="w-6 h-6 rounded-full hover:bg-slate-700 text-xs flex items-center justify-center">❤️</button>
        <button type="button" title="힘내요!" onclick="window.MiracleMultiplayer.sendEmote('💪 파이팅!')" class="w-6 h-6 rounded-full hover:bg-slate-700 text-xs flex items-center justify-center">💪</button>
        <button type="button" title="여기로 와요!" onclick="window.MiracleMultiplayer.sendEmote('📍 여기로!')" class="w-6 h-6 rounded-full hover:bg-slate-700 text-xs flex items-center justify-center">📍</button>
      </div>
    `;
    document.body.appendChild(hud);

    // 3) 내 캐릭터 머리 위 메시지 말풍선 (상대방에게도 동일 신호 전송!)
    if (!document.getElementById('mp-local-bubble')) {
      const lb = document.createElement('div');
      lb.id = 'mp-local-bubble';
      lb.className = 'hidden fixed z-30 pointer-events-none px-2.5 py-1 rounded-2xl bg-amber-300 text-slate-950 border-2 border-white font-jua text-xs shadow-lg whitespace-nowrap';
      lb.style.transform = 'translate(-50%, -100%)';
      document.body.appendChild(lb);
    }

    // 4) 채집(나무 도끼질 5회 / 돌 캐기 5회) & 반석 재료 놓기 전용 액션 버튼 (모바일 엄지 조작을 위해 점프 버튼 바로 위 배치)
    let actWrap = document.getElementById('mp-harvest-btn-wrap');
    if (!actWrap) {
      actWrap = document.createElement('div');
      actWrap.id = 'mp-harvest-btn-wrap';
      actWrap.className = 'hidden fixed bottom-[6.4rem] sm:bottom-[6.75rem] right-2 sm:right-4 z-30 pointer-events-none';
      actWrap.innerHTML = `
        <button id="mp-harvest-btn" type="button"
                onpointerdown="event.preventDefault(); event.stopPropagation(); if(window.MiracleMultiplayer){window.MiracleMultiplayer._lastHarvestPtrAt=Date.now(); window.MiracleMultiplayer.performContextAction();}"
                onclick="if(window.MiracleMultiplayer){if(Date.now()-(window.MiracleMultiplayer._lastHarvestPtrAt||0)<350)return; window.MiracleMultiplayer.performContextAction();}"
                class="mc-btn mp-action-btn pointer-events-auto bg-amber-400 hover:bg-amber-300 border-2 border-white text-slate-950 font-jua shadow-2xl">
          🪓 나무 베기 (0/5)
        </button>
      `;
      document.body.appendChild(actWrap);
    }
    this.dockHarvestBtnWrapNearJump();
    this.positionRightHud();
    return hud;
  },

  dockHarvestBtnWrapNearJump() {
    const actWrap = document.getElementById('mp-harvest-btn-wrap');
    if (!actWrap) return;
    const az = document.getElementById('action-zone');
    const jumpBtn = document.getElementById('jump-action-btn');
    if (az && jumpBtn && actWrap.parentElement !== az) {
      az.insertBefore(actWrap, jumpBtn);
      actWrap.classList.remove('fixed', 'bottom-24', 'sm:bottom-28', 'left-1/2', '-translate-x-1/2', 'bottom-[6.4rem]', 'sm:bottom-[6.75rem]', 'right-2', 'sm:right-4', 'pointer-events-auto');
      actWrap.classList.add('ingame-touch', 'pointer-events-none');
      const btn = actWrap.querySelector('#mp-harvest-btn');
      if (btn) btn.classList.add('pointer-events-auto');
    }
  },

  openEntryModal(opts = {}) {
    const modal = this.ensureEntryModal();
    this.closeVisitedRoomsOverlay();
    const roomInput = document.getElementById('mp-room-input');
    const forcedInitial = String((opts && opts.initialRoom) || '').trim().slice(0, 16);
    if (forcedInitial) {
      this._entryRoomUserEdited = true;
      if (roomInput) roomInput.value = forcedInitial;
    } else {
      this._entryRoomUserEdited = false;
      if (roomInput) {
        roomInput.value = this.getRecentRoomId();
      }
    }
    if (roomInput) roomInput.classList.remove('mp-room-input-invalid');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    this.updateRoomInputClearBtn();
    this.updateVisitedRoomsCountBadge();
    this.refreshAllCharacterPortraits();
    this.updateEntryModalLayout();
    this.selectCharacter(this.selectedCharId, { scroll: true, instant: true, silent: true });
    this.updateEnterButtonLabel();
    this.syncVisitedRoomsFromCloud();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        this.updateEntryModalLayout();
        this.scrollToCharacter(this.selectedCharId, true);
      });
    }
  },

  closeEntryModal() {
    this.closeVisitedRoomsOverlay();
    const modal = document.getElementById('mp-entry-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  enterMultiplayerWorld(forcedRoomId, forcedCharId) {
    const roomInput = document.getElementById('mp-room-input');
    const resolvedRoom = String(forcedRoomId || (roomInput ? roomInput.value : '') || '').trim().slice(0, 16);
    if (!resolvedRoom) {
      if (typeof playSfx === 'function') playSfx('wrong');
      if (typeof showToast === 'function') {
        showToast(`🏠 입장할 방 이름을 먼저 입력해 주세요! (${MP_ROOM_PLACEHOLDER})`);
      }
      if (roomInput) {
        roomInput.classList.remove('mp-room-input-invalid');
        void roomInput.offsetWidth;
        roomInput.classList.add('mp-room-input-invalid');
        try { roomInput.focus(); } catch (e) {}
      }
      return;
    }
    if (typeof discardPausedGameSession === 'function') discardPausedGameSession(true);
    if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
    if (typeof hideMissionGuideBubbleImmediately === 'function') hideMissionGuideBubbleImmediately();
    if (forcedCharId) this.selectCharacter(forcedCharId);
    this.roomId = resolvedRoom;
    this.recordVisitedRoom(this.roomId);
    this.closeEntryModal();


    const cfg = this.getCharConfig(this.selectedCharId);
    window.selectedMiracleHeroPreset = { preset: cfg.preset, idx: cfg.idx };

    this.active = true;
    window.isMiracleMultiplayerMode = true;

    // 멀티플레이 온라인 마을 방 상태 로드 & Pull-Before-Push 클라우드 동기화 시작
    this.loadRoomMissionFromLocal();

    // 화면 숨기고 에피소드 4 온라인 마을 입장
    ['screen-opening', 'screen-class', 'screen-map'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    });
    if (typeof isMenuBgmActive !== 'undefined') isMenuBgmActive = false;
    if (typeof window.stopMenuAdventureBgmAudio === 'function') window.stopMenuAdventureBgmAudio(true);
    if (typeof currentEpisode !== 'undefined') currentEpisode = 'miracle';
    if (typeof currentStage !== 'undefined') currentStage = 1;
    if (typeof currentMode !== 'undefined') currentMode = 'junior';
    if (typeof isPlaying !== 'undefined') isPlaying = true;
    if (typeof gameState !== 'undefined') gameState = 'PLAY';

    const hudTop = document.getElementById('hud-top');
    if (hudTop) { hudTop.classList.remove('hidden'); hudTop.classList.add('flex'); }
    if (typeof syncHudMenuInfo === 'function') syncHudMenuInfo();
    if (typeof updateMiracleGuideButtonVisibility === 'function') updateMiracleGuideButtonVisibility();
    const jz = document.getElementById('joystick-zone');
    const cb = document.getElementById('cam-bottom-bar');
    const az = document.getElementById('action-zone');
    if (jz) jz.style.display = 'block';
    if (cb) cb.style.display = 'flex';
    if (az) az.style.display = 'flex';

    if (typeof miracleMainStagesCleared !== 'undefined') {
      miracleMainStagesCleared[1] = true;
      miracleMainStagesCleared[2] = true;
      miracleMainStagesCleared[3] = true;
      miracleMainStagesCleared[4] = true;
    }
    if (typeof miracleIsPostResurrection !== 'undefined') miracleIsPostResurrection = true;

    this._localHarvestBag = null;
    this._localHarvestBagHostRef = null;
    this._localHarvestBagPreset = null;
    this._localHarvestBagLastGood = undefined;
    window.__ep4PlayerHarvestBag = '';
    if (this._localWateringJar && this._localWateringJar.group && this._localWateringJar.group.parent) {
      this._localWateringJar.group.parent.remove(this._localWateringJar.group);
    }
    this._localWateringJar = null;
    this._localWateringJarHostRef = null;
    window.__ep4PlayerWateringFarm = false;

    if (typeof buildMiracleOpenWorld === 'function') {
      buildMiracleOpenWorld(false);
    }

    // 온라인 마을 북쪽 돌 아치문 앞 중앙 게시판 정면(0, -35.2)에 배치하고, 1세기 상점 거리를 정면으로 바라보게 정렬
    const sx = 0.0, sz = -35.2;
    const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sx, sz) : 0.25;
    if (typeof playerPos !== 'undefined' && playerPos) {
      playerPos.set(sx, sy, sz);
      if (typeof playerFacing !== 'undefined') playerFacing = 0;
      if (typeof cameraYaw !== 'undefined') cameraYaw = Math.PI;
      if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = Math.PI;
      if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    }

    this.connectTransport();
    this.ensureMultiplayerHUD();
    const hud = document.getElementById('miracle-mp-hud');
    if (hud) hud.classList.remove('hidden');
    this.syncHUD();
    this.positionRightHud();

    if (typeof playSfx === 'function') playSfx('clear');
    if (typeof showToast === 'function') {
      showToast(`📌 [${this.roomId}] 입장! 아치문 양쪽 벽면 게시판에서 공동 과업과 마을 소식을 확인하고, 상점 거리로 들어가 보세요!`);
    }
    const mpWelcomeFallback = '온라인 마을에 오신 것을 환영해요! 아치문 게시판에서 공동 과업을 확인하고 친구들과 함께 마을을 세워 보세요!';
    if (typeof window.playEp4Voice === 'function') {
      window.playEp4Voice('mp_welcome_01', mpWelcomeFallback, { slot: '__activeNpcAudio' });
    } else if (typeof speakText === 'function') {
      speakText(mpWelcomeFallback);
    }
  },

  exitToOpening() {
    if (typeof discardPausedGameSession === 'function') discardPausedGameSession(true);
    this.leaveRoom();
    if (typeof openScreen === 'function') openScreen('screen-opening');
  },

  leaveRoom() {
    if (typeof window.stopAllEp4VoiceAudio === 'function') window.stopAllEp4VoiceAudio();
    if (this.active) {
      this.broadcastMessage({ type: 'leave', peerId: this.peerId });
      this.deleteMyPlayerFromFirebase(false);
    }
    this.active = false;
    window.isMiracleMultiplayerMode = false;
    if (this._localHarvestBag) {
      this._syncCharacterHarvestBagVisual(this._localHarvestBag, null);
      if (this._localHarvestBag.group && this._localHarvestBag.group.parent) {
        this._localHarvestBag.group.parent.remove(this._localHarvestBag.group);
      }
    }
    this._localHarvestBag = null;
    this._localHarvestBagHostRef = null;
    this._localHarvestBagPreset = null;
    this._localHarvestBagLastGood = undefined;
    window.__ep4PlayerHarvestBag = '';
    if (this._localWateringJar && this._localWateringJar.group && this._localWateringJar.group.parent) {
      this._localWateringJar.group.parent.remove(this._localWateringJar.group);
    }
    this._localWateringJar = null;
    this._localWateringJarHostRef = null;
    window.__ep4PlayerWateringFarm = false;
    window.selectedMiracleHeroPreset = { preset: 'hero', idx: 0 };
    if (this._bgHeartbeatId) {
      clearInterval(this._bgHeartbeatId);
      this._bgHeartbeatId = null;
    }
    this._playersPollInFlight = false;
    this._myStatePushInFlight = false;
    this._villageSyncInFlight = false;
    this._localPetTimer = 0;
    this._localDrawWaterTimer = 0;
    this._localWaterFarmTimer = 0;
    this._localWaterDropAccum = 0;
    this._peerCloudObs.clear();
    if (window.MiracleMpVillage) {
      if (typeof window.MiracleMpVillage.stopFishingMinigame === 'function') {
        window.MiracleMpVillage.stopFishingMinigame({ skipReposition: true, skipCamSnap: true });
      }
      if (typeof window.MiracleMpVillage.cleanupRandomEventUiAndProps === 'function') {
        window.MiracleMpVillage.cleanupRandomEventUiAndProps();
      }
      window.MiracleMpVillage.localLeadingSheepIds = [];
      window.MiracleMpVillage.closeJournalModal();
      window.MiracleMpVillage.closeBulletinModal();
      if (typeof window.MiracleMpVillage.closeCraftShopModal === 'function') window.MiracleMpVillage.closeCraftShopModal();
      if (typeof window.MiracleMpVillage.closeGrainShopModal === 'function') window.MiracleMpVillage.closeGrainShopModal();
      if (typeof window.MiracleMpVillage.closeTempleOfferModal === 'function') window.MiracleMpVillage.closeTempleOfferModal();
    }

    if (this.channel) {
      try { this.channel.close(); } catch (e) {}
      this.channel = null;
    }
    this.remotePlayers.forEach(rp => {
      if (rp.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(rp.mesh);
      if (rp.label) rp.label.remove();
      if (rp.bubble) rp.bubble.remove();
    });
    this.remotePlayers.clear();
    this.signalRings.forEach(sr => {
      if (sr.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(sr.mesh);
    });
    this.signalRings = [];
    this.lightPillars.forEach(lp => {
      if (lp.group && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(lp.group);
    });
    this.lightPillars = [];

    const badge = document.getElementById('mp-online-badge');
    if (badge) badge.classList.add('hidden');
    const progressBox = document.getElementById('hud-progress-box');
    if (progressBox) progressBox.classList.remove('hidden');
    const miniNav = document.getElementById('miracle-mini-nav');
    const hudTopRight = document.getElementById('hud-top-right');
    if (miniNav) {
      miniNav.style.cursor = '';
      miniNav.title = '목표 방향과 거리 안내';
      if (hudTopRight && miniNav.parentElement !== hudTopRight) {
        hudTopRight.appendChild(miniNav);
      }
    }
    const lb = document.getElementById('mp-local-bubble');
    if (lb) lb.classList.add('hidden');
    const hud = document.getElementById('miracle-mp-hud');
    if (hud) hud.classList.add('hidden');
    const actWrap = document.getElementById('mp-harvest-btn-wrap');
    if (actWrap) actWrap.classList.add('hidden');
    if (typeof window.updateMiracleMiniNavigatorUI === 'function') {
      window.updateMiracleMiniNavigatorUI({ visible: false });
    }
    if (typeof updateMiracleNotebookHudBadge === 'function') {
      updateMiracleNotebookHudBadge();
    }
  },

  getRoomStorageKey() {
    return 'ep4_mp_room_state_' + encodeURIComponent(this.roomId || 'default');
  },

  loadRoomMissionFromLocal() {
    if (window.MiracleMpVillage && typeof window.MiracleMpVillage.initRoom === 'function') {
      window.MiracleMpVillage.initRoom(this.roomId);
      return;
    }
    this.mission.stoneDeposited = 0;
    this.mission.woodDeposited = 0;
    this.mission.carryStone = 0;
    this.mission.carryWood = 0;
    this.mission.completed = false;
    this.mission.builtStage = 0;
    try {
      const raw = localStorage.getItem(this.getRoomStorageKey());
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d.stone === 'number' && typeof d.wood === 'number') {
          this.mission.stoneDeposited = Math.min(this.mission.stoneReq, Math.max(0, d.stone));
          this.mission.woodDeposited = Math.min(this.mission.woodReq, Math.max(0, d.wood));
          this.mission.completed = Boolean(d.completed && this.mission.stoneDeposited >= this.mission.stoneReq && this.mission.woodDeposited >= this.mission.woodReq);
        }
      }
    } catch (e) {}
  },

  saveRoomMissionToLocal() {
    if (window.MiracleMpVillage && typeof window.MiracleMpVillage.saveLocalState === 'function') {
      window.MiracleMpVillage.saveLocalState();
      return;
    }
    try {
      localStorage.setItem(this.getRoomStorageKey(), JSON.stringify({
        stone: this.mission.stoneDeposited,
        wood: this.mission.woodDeposited,
        completed: this.mission.completed,
        updatedAt: Date.now()
      }));
    } catch (e) {}
  },

  resetRockHouseMission() {
    if (window.MiracleMpVillage && typeof window.MiracleMpVillage.resetRoomVillage === 'function') {
      window.MiracleMpVillage.resetRoomVillage();
      return;
    }
    this.mission.stoneDeposited = 0;
    this.mission.woodDeposited = 0;
    this.mission.carryStone = 0;
    this.mission.carryWood = 0;
    this.mission.completed = false;
    this.mission.builtStage = 0;
    this.saveRoomMissionToLocal();
    this.rebuildGrandRockHouseVisuals();
    this.syncHUD();
    this.broadcastMessage({
      type: 'mission_sync',
      peerId: this.peerId,
      stone: 0,
      wood: 0,
      completed: false,
      reset: true
    });
    if (typeof showToast === 'function') showToast('🔄 반석 위의 집 확장형 협동 미션을 처음부터 다시 시작합니다!');
  },

  connectTransport() {
    if (this.channel) {
      try { this.channel.close(); } catch (e) {}
      this.channel = null;
    }
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel('ep4_mp_room_' + this.roomId);
        this.channel.onmessage = (ev) => this.handleIncomingMessage(ev.data);
      } catch (e) {}
    }
    if (!this._storageBound) {
      this._storageBound = true;
      window.addEventListener('storage', (ev) => {
        if (!this.active) return;
        if (ev.key === 'ep4_mp_evt_' + this.roomId && ev.newValue) {
          try { this.handleIncomingMessage(JSON.parse(ev.newValue)); } catch (e) {}
        }
      });
    }
    if (!this._lifecycleBound) {
      this._lifecycleBound = true;
      window.addEventListener('pagehide', () => {
        if (this.active) this.deleteMyPlayerFromFirebase(true);
      });
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', () => {
          if (this.active && !document.hidden && window.MP_FIREBASE_DB_URL && typeof fetch === 'function') {
            this.pushMyPlayerStateToFirebase(true);
            this.pollPlayersFromFirebase();
          }
        });
      }
    }
    if (this._bgHeartbeatId) {
      clearInterval(this._bgHeartbeatId);
      this._bgHeartbeatId = null;
    }
    this._playersPollTimer = 0;
    this._myStatePushTimer = 0;
    this._villageSyncTimer = 0;
    this._peerCloudObs.clear();
    this._bgHeartbeatId = setInterval(() => {
      if (this.active && window.MP_FIREBASE_DB_URL && typeof fetch === 'function') {
        this.pushMyPlayerStateToFirebase(false);
      }
    }, 3000);
    const v = window.MiracleMpVillage;
    const myKey = v ? v.getMyPlayerKey() : this.peerId;
    const myRec = v && v.contribs ? v.contribs[myKey] : null;
    this.broadcastMessage({
      type: 'hello',
      peerId: this.peerId,
      name: (typeof explorerDisplayName !== 'undefined' && explorerDisplayName) ? explorerDisplayName : (window.explorerName || '대원'),
      preset: (window.selectedMiracleHeroPreset && window.selectedMiracleHeroPreset.preset) || 'hero',
      idx: (window.selectedMiracleHeroPreset && window.selectedMiracleHeroPreset.idx) || 0,
      stone: this.mission.stoneDeposited,
      wood: this.mission.woodDeposited,
      completed: this.mission.completed,
      resetEpoch: v ? v.resetEpoch : 0,
      contribs: myRec ? { [myKey]: myRec } : undefined,
      footprints: v ? v.footprints : undefined,
      decorations: v ? v.decorations : undefined,
      farm: v ? v.farm : undefined
    });
    if (window.MP_FIREBASE_DB_URL && typeof fetch === 'function') {
      this.pushMyPlayerStateToFirebase(true);
      this.pollPlayersFromFirebase();
      this.pollVillageFromFirebase();
    }
  },

  broadcastMessage(msg) {
    if (!this.active) return;
    const payload = Object.assign({ roomId: this.roomId, ts: Date.now() }, msg);
    if (this.channel) {
      try { this.channel.postMessage(payload); } catch (e) {}
    }
    try {
      localStorage.setItem('ep4_mp_evt_' + this.roomId, JSON.stringify(payload));
    } catch (e) {}
  },

  handleIncomingMessage(msg) {
    if (!this.active || !msg || msg.peerId === this.peerId) return;
    if (msg.roomId && msg.roomId !== this.roomId) return;

    if (msg.type === 'leave') {
      const rp = this.remotePlayers.get(msg.peerId);
      if (rp) {
        if (rp.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(rp.mesh);
        if (rp.label) rp.label.remove();
        if (rp.bubble) rp.bubble.remove();
        this.remotePlayers.delete(msg.peerId);
        this.syncHUD();
      }
      return;
    }

    if (msg.type === 'hello' || msg.type === 'state') {
      const safePreset = MP_FORBIDDEN_PRESETS.includes(msg.preset) ? 'hero' : (msg.preset || 'hero');
      let rp = this.remotePlayers.get(msg.peerId);
      if (!rp) {
        const mesh = (typeof window.createLowPolyPersonMesh === 'function')
          ? window.createLowPolyPersonMesh(safePreset, msg.idx || 0)
          : new THREE.Group();
        const px = typeof msg.x === 'number' ? msg.x : 50;
        const pz = typeof msg.z === 'number' ? msg.z : 24;
        const py = typeof msg.y === 'number' ? msg.y : ((typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(px, pz) : 0);
        mesh.position.set(px, py, pz);
        if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(mesh);
        const harvestBagProp = this._attachHarvestSlingBagToCharacter(mesh, 1.0, mesh.userData, safePreset);
        const wateringJar = this._attachWateringJarToCharacter(mesh, 1.0);
        const lbl = (typeof createWorldLabel === 'function') ? createWorldLabel(`🟢 ${msg.name || '친구'}`) : null;
        const bub = document.createElement('div');
        bub.className = 'hidden fixed z-30 pointer-events-none px-2.5 py-1 rounded-2xl bg-white text-slate-950 border-2 border-emerald-400 font-jua text-xs shadow-lg whitespace-nowrap';
        bub.style.transform = 'translate(-50%, -100%)';
        document.body.appendChild(bub);
        rp = {
          peerId: msg.peerId,
          name: msg.name || '친구',
          preset: safePreset,
          idx: msg.idx || 0,
          mesh,
          harvestBagProp,
          wateringJar,
          harvestBag: '',
          _appliedHarvestBag: undefined,
          label: lbl,
          bubble: bub,
          targetPos: new THREE.Vector3(px, py, pz),
          rotY: msg.rotY || 0,
          chopping: false,
          petting: false,
          drawingWater: false,
          wateringFarm: false,
          _waterDropAccum: 0,
          climbing: false,
          _climbPhase: 0,
          fromCloud: Boolean(msg.fromCloud),
          emote: '',
          emoteTimer: 0,
          lastEmoteAt: 0,
          lastSeen: performance.now()
        };
        this.remotePlayers.set(msg.peerId, rp);
        const nowWall = Date.now();
        const prevToastAt = this._recentlySeenPeers.get(msg.peerId) || 0;
        this._recentlySeenPeers.set(msg.peerId, nowWall);
        if (typeof showToast === 'function' && (nowWall - prevToastAt > 90000)) {
          showToast(`👋 ${rp.name} 친구가 [${this.roomId}] 방에 합류했어요!`);
        }
        this.syncHUD();
      }
      if (typeof msg.x === 'number' && typeof msg.z === 'number') {
        rp.targetPos.set(msg.x, typeof msg.y === 'number' ? msg.y : rp.targetPos.y, msg.z);
      }
      if (typeof msg.rotY === 'number') rp.rotY = msg.rotY;
      rp.chopping = Boolean(msg.chopping);
      rp.petting = Boolean(msg.petting);
      rp.drawingWater = Boolean(msg.drawingWater);
      rp.wateringFarm = Boolean(msg.wateringFarm);
      rp.climbing = Boolean(msg.climbing);
      const rawHb = (typeof msg.harvestBag === 'string') ? msg.harvestBag : '';
      rp.harvestBag = (rawHb === 'fish' || rawHb === 'wool' || rawHb === 'wheat' || rawHb === 'milk') ? rawHb : '';
      rp.leadingSheepIds = Array.isArray(msg.leadingSheepIds) ? msg.leadingSheepIds.slice(0, 6).map(String) : [];
      if (msg.fromCloud) rp.fromCloud = true;
      rp.lastSeen = performance.now();

      // Firebase/상태 패킷에 실려 온 상대방 감정표현 시그널 자동 감지 및 말풍선·링 출력!
      if (msg.lastEmote && msg.lastEmote.text && msg.lastEmote.at && msg.lastEmote.at > (rp.lastEmoteAt || 0)) {
        this.triggerRemoteEmoteVisual(rp, msg.lastEmote.text, msg.lastEmote.at);
      }
    }

    if (msg.type === 'emote') {
      const rp = this.remotePlayers.get(msg.peerId);
      if (rp) {
        this.triggerRemoteEmoteVisual(rp, String(msg.text || ''), msg.at || Date.now());
      } else if (msg.text) {
        if (typeof playSfx === 'function') playSfx('switch');
        if (typeof showToast === 'function') showToast(`💬 ${msg.name || '친구'}: ${msg.text}`);
      }
    }

    if (msg.type === 'village_sync' || msg.type === 'hello') {
      if (window.MiracleMpVillage && (msg.contribs || msg.footprints || msg.decorations || msg.farm || msg.feastParty || msg.rating || msg.news || typeof msg.resetEpoch === 'number')) {
        window.MiracleMpVillage.applyRoomSnapshot(msg, { fromCloud: Boolean(msg.fromCloud) });
      }
    }

    if (msg.type === 'village_news' && msg.item) {
      if (window.MiracleMpVillage) {
        window.MiracleMpVillage.applyRoomSnapshot({ news: [msg.item] }, { fromCloud: false });
      }
    }

    if (msg.type === 'mission_sync' || msg.type === 'hello') {
      if (typeof msg.stone === 'number' && typeof msg.wood === 'number') {
        if (window.MiracleMpVillage && msg.fromCloud && !msg.contribs) {
          window.MiracleMpVillage.applyRoomSnapshot({ mission: msg }, { fromCloud: true });
        } else if (!window.MiracleMpVillage) {
          const nextStone = msg.reset ? msg.stone : Math.max(this.mission.stoneDeposited, Math.min(this.mission.stoneReq, msg.stone));
          const nextWood = msg.reset ? msg.wood : Math.max(this.mission.woodDeposited, Math.min(this.mission.woodReq, msg.wood));
          const changed = (nextStone !== this.mission.stoneDeposited || nextWood !== this.mission.woodDeposited || Boolean(msg.reset));
          this.mission.stoneDeposited = nextStone;
          this.mission.woodDeposited = nextWood;
          if (msg.reset) this.mission.completed = false;
          if (changed) {
            this.saveRoomMissionToLocal();
            this.rebuildGrandRockHouseVisuals();
            this.syncHUD();
            if (!this.mission.completed && this.mission.stoneDeposited >= this.mission.stoneReq && this.mission.woodDeposited >= this.mission.woodReq) {
              this.completeRockHouseMission();
            }
          }
        }
      }
    }
  },

  spawnEmoteSignalRing(pos, colorHex = 0xfacc15) {
    if (!pos || typeof worldGroup === 'undefined' || !worldGroup) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.90 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 20), mat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(pos.x, (pos.y || 0) + 0.16, pos.z);
    worldGroup.add(ring);
    this.signalRings.push({ mesh: ring, mat, life: 1.35, maxLife: 1.35 });
  },

  isHereEmoteText(text) {
    const s = String(text || '');
    return s.includes('여기로') || s.includes('📍');
  },

  spawnHereLightPillar(pos, colorHex = 0xfacc15) {
    if (!pos || typeof worldGroup === 'undefined' || !worldGroup) return null;
    const pillarH = 42.0;
    const grp = new THREE.Group();
    grp.position.set(pos.x, pos.y || 0, pos.z);

    const beamGroup = new THREE.Group();
    const coreGeo = new THREE.CylinderGeometry(0.24, 0.46, pillarH, 10, 1, true);
    coreGeo.translate(0, pillarH * 0.5, 0);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);

    const auraGeo = new THREE.CylinderGeometry(0.62, 1.08, pillarH, 12, 1, true);
    auraGeo.translate(0, pillarH * 0.5, 0);
    const auraMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    beamGroup.add(coreMesh, auraMesh);
    beamGroup.scale.set(1, 0.02, 1);

    const haloMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.38, 24), haloMat);
    haloRing.rotation.x = -Math.PI * 0.5;
    haloRing.position.y = 0.14;

    const motes = [];
    const moteGeo = new THREE.OctahedronGeometry(0.15, 0);
    for (let i = 0; i < 6; i++) {
      const mMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.88, depthWrite: false });
      const mMesh = new THREE.Mesh(moteGeo, mMat);
      grp.add(mMesh);
      motes.push({ mesh: mMesh, mat: mMat, phase: i / 6, angle: (i / 6) * Math.PI * 2 });
    }

    grp.add(beamGroup, haloRing);
    worldGroup.add(grp);
    const entry = {
      group: grp,
      beamGroup,
      coreMat,
      auraMat,
      haloMat,
      haloRing,
      motes,
      life: 5.5,
      maxLife: 5.5
    };
    this.lightPillars.push(entry);
    return entry;
  },

  triggerRemoteEmoteVisual(rp, text, atTs) {
    if (!rp || !text) return;
    rp.emote = text;
    rp.emoteTimer = 4.2;
    rp.lastEmoteAt = atTs || Date.now();
    if (rp.label) rp.label.innerHTML = `🟢 ${rp.name}`;
    if (rp.bubble) {
      rp.bubble.textContent = `💬 ${rp.name}: ${text}`;
      rp.bubble.classList.remove('hidden');
    }
    const isHere = this.isHereEmoteText(text);
    if (rp.mesh) {
      this.spawnEmoteSignalRing(rp.mesh.position, isHere ? 0x38bdf8 : 0x34d399);
      if (isHere) this.spawnHereLightPillar(rp.mesh.position, 0x38bdf8);
    }
    if (typeof playSfx === 'function') playSfx(isHere ? 'boost' : 'switch');
    if (typeof showToast === 'function') showToast(`💬 ${rp.name}: ${text}`);
  },

  _mapEmoteTextToAnimKind(text) {
    const t = String(text || '');
    if (t.includes('👋')) return 'wave';
    if (t.includes('🙌')) return 'cheer';
    if (t.includes('❤️')) return 'bless';
    if (t.includes('💪')) return 'pump';
    if (t.includes('📍')) return 'beckon';
    return 'wave';
  },

  sendEmote(text) {
    if (!this.active) return;
    const nowAt = Date.now();
    const myName = (typeof explorerDisplayName !== 'undefined' && explorerDisplayName) ? explorerDisplayName : (window.explorerName || '대원');
    const isHere = this.isHereEmoteText(text);
    this.localEmote = { text: String(text || ''), at: nowAt, timer: 3.8 };
    if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.triggerEmote === 'function') {
      window.ep4CharacterAnimator.triggerEmote(this._mapEmoteTextToAnimKind(text), 1.65);
    }
    const lb = document.getElementById('mp-local-bubble');
    if (lb) {
      lb.textContent = text;
      lb.classList.remove('hidden');
    }
    if (typeof playerPos !== 'undefined' && playerPos) {
      this.spawnEmoteSignalRing(playerPos, 0xfacc15);
      if (isHere) this.spawnHereLightPillar(playerPos, 0xfacc15);
    }
    if (typeof playSfx === 'function') playSfx(isHere ? 'boost' : 'switch');
    if (typeof showToast === 'function') {
      showToast(isHere ? `✨ 하늘에 위치 빛기둥 신호를 띄웠어요! (${myName}: ${text})` : `📡 신호 전송 · ${myName}: ${text}`);
    }
    this.broadcastMessage({ type: 'emote', peerId: this.peerId, name: myName, text, at: nowAt });
    // Firebase 온라인 릴레이에도 즉시 전송해 다른 기기 친구들이 바로 말풍선과 빛기둥을 볼 수 있게 함!
    if (window.MP_FIREBASE_DB_URL && typeof fetch === 'function') {
      this.pushMyPlayerStateToFirebase(true);
    }
  },

  getNavigatorTarget() {
    if (!this.active) return null;
    const v = window.MiracleMpVillage;
    if (v) {
      // 1) 들고 있는 상점 판매용 생산품(양젖/물고기/밀단/양털)이 있으면 해당 상점으로 즉시 안내
      if (v.GOODS_ORDER && v.GOODS_META) {
        for (let i = 0; i < v.GOODS_ORDER.length; i++) {
          const gid = v.GOODS_ORDER[i];
          if ((v.bag[gid] || 0) > 0) {
            const meta = v.GOODS_META[gid];
            const shopProj = v.PROJECTS[meta.shopId];
            if (shopProj && v.getBuildProgress(meta.shopId).completed) {
              const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(shopProj.pos.x, shopProj.pos.z) : 0.25;
              return { pos: new THREE.Vector3(shopProj.pos.x, sy, shopProj.pos.z), label: `${shopProj.icon} ${shopProj.name} 납품`, targetId: meta.shopId };
            }
          }
        }
      }

      // 2) 성전이 미완공이고 보유 공동기금 달란트가 있으면 성전 헌금함 안내
      const econ = (typeof v.getEconomySummary === 'function') ? v.getEconomySummary() : null;
      if (v.areAllBuildsCompleted() && econ) {
        if (!econ.templeCompleted && econ.availableTalents > 0) {
          const oPos = v.ACTIVITY_SPOTS.temple.offerPos;
          const oy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(oPos.x, oPos.z) : 0.25;
          return { pos: new THREE.Vector3(oPos.x, oy, oPos.z), label: '⛪ 성전 헌금함', targetId: 'temple', useDirectPos: true, colorHex: 0xfacc15 };
        }
        if (v.isActivityUnlocked('farm')) {
          const st = v.farm ? (v.farm.step || 0) : 0;
          if (st === 3 && (v.bag.waterBucket || 0) <= 0) {
            const wPos = v.ACTIVITY_SPOTS.well.pos;
            const wy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(wPos.x, wPos.z) : 0.25;
            return { pos: new THREE.Vector3(wPos.x, wy, wPos.z), label: '💧 야곱의 우물', targetId: 'well' };
          }
          if (st === 2 && (v.bag.seed || 0) <= 0) {
            const gs = (v.PROJECTS && v.PROJECTS.shop_grain && v.PROJECTS.shop_grain.pos) || { x: -8.3, z: 8.0 };
            const gy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(gs.x, gs.z) : 0.25;
            return { pos: new THREE.Vector3(gs.x, gy, gs.z), label: '🌾 곡물 가게 (씨앗 구입)', targetId: 'shop_grain' };
          }
          const fm = v.ACTIVITY_SPOTS.farm.pos;
          const fy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(fm.x, fm.z) : 0.25;
          if (st === 4 && typeof v.getFarmGrowthInfo === 'function') {
            const gi = v.getFarmGrowthInfo();
            return { pos: new THREE.Vector3(fm.x, fy, fm.z), label: gi.isRipe ? '🌾 황금 밀 수확!' : `🌱 곡식 자람 (${gi.pct}%)`, targetId: 'farm' };
          }
          return { pos: new THREE.Vector3(fm.x, fy, fm.z), label: '🌱 5단계 농사 밭', targetId: 'farm' };
        }
        const bPos = v.BULLETIN_POS;
        const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(bPos.x, bPos.z) : 0.25;
        return { pos: new THREE.Vector3(bPos.x, by, bPos.z), label: '📋 아치문 벽면 게시판', targetId: 'bulletin' };
      }

      let fid = v.getNextIncompleteBuildId();
      let proj = v.PROJECTS[fid] || v.PROJECTS.rock_house;
      let pr = v.getBuildProgress(fid);
      if ((v.bag.wood > 0 && pr.wood < pr.woodReq) || (v.bag.stone > 0 && pr.stone < pr.stoneReq)) {
        const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(proj.pos.x, proj.pos.z) : 0.25;
        return { pos: new THREE.Vector3(proj.pos.x, sy, proj.pos.z), label: `${proj.icon} ${proj.name}`, targetId: fid };
      }
      // 포커스된 현장 외 다른 미완공 현장에 현재 들고 있는 재료가 필요하면 가장 가까운 현장으로 안내
      if (v.bag.wood > 0 || v.bag.stone > 0) {
        for (let i = 0; i < v.PROJECT_ORDER.length; i++) {
          const cid = v.PROJECT_ORDER[i];
          const cp = v.getBuildProgress(cid);
          if (!cp.completed && ((v.bag.wood > 0 && cp.wood < cp.woodReq) || (v.bag.stone > 0 && cp.stone < cp.stoneReq))) {
            const cProj = v.PROJECTS[cid];
            const cy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(cProj.pos.x, cProj.pos.z) : 0.25;
            return { pos: new THREE.Vector3(cProj.pos.x, cy, cProj.pos.z), label: `${cProj.icon} ${cProj.name}`, targetId: cid };
          }
        }
      }
      const needStone = Math.max(0, pr.stoneReq - pr.stone);
      const needWood = Math.max(0, pr.woodReq - pr.wood);
      const preferKind = (needStone > needWood) ? 'stone' : (needWood > 0 ? 'wood' : 'stone');
      const nodes = Array.isArray(window.miracleHarvestNodes) ? window.miracleHarvestNodes : [];
      let best = null, bestD = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        if (!nd || nd.depleted) continue;
        if (needStone > 0 && needWood > 0 && nd.kind !== preferKind) continue;
        if (needStone === 0 && nd.kind === 'stone') continue;
        if (needWood === 0 && nd.kind === 'wood') continue;
        const d = Math.hypot(playerPos.x - nd.x, playerPos.z - nd.z);
        if (d < bestD) { bestD = d; best = nd; }
      }
      if (best) {
        return {
          pos: new THREE.Vector3(best.x, best.y || 0.25, best.z),
          label: best.kind === 'wood' ? '🪵 가까운 나무' : '🪨 가까운 바위',
          targetId: best.kind === 'wood' ? 'harvest_wood' : 'harvest_stone',
          useDirectPos: true,
          colorHex: best.kind === 'wood' ? 0xd97706 : 0x38bdf8
        };
      }
      const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(proj.pos.x, proj.pos.z) : 0.25;
      return { pos: new THREE.Vector3(proj.pos.x, sy, proj.pos.z), label: `${proj.icon} ${proj.name}`, targetId: fid };
    }
    const site = window.MIRACLE_GRAND_BEDROCK_POS || { x: 63, z: 18 };
    const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(site.x, site.z) : 0.25;
    return { pos: new THREE.Vector3(site.x, sy, site.z), label: '⛰️ 반석 집터', targetId: 'rock_house' };
  },

  locateFocusedSite() {
    if (!this.active) return;
    const v = window.MiracleMpVillage;
    const nav = this.getNavigatorTarget();
    if (v && nav) {
      if (nav.useDirectPos && nav.pos && typeof v.locateDirectPosition === 'function') {
        v.locateDirectPosition(nav.pos, { label: nav.label, colorHex: nav.colorHex || 0xfacc15 });
        return;
      }
      if (nav.targetId && typeof v.locateBuilding === 'function') {
        const located = v.locateBuilding(nav.targetId);
        if (located) return;
      }
      if (nav.pos && typeof v.locateDirectPosition === 'function') {
        v.locateDirectPosition(nav.pos, { label: nav.label, colorHex: nav.colorHex || 0xfacc15 });
        return;
      }
    }
    if (v && typeof v.locateBuilding === 'function') {
      if (v.areAllBuildsCompleted()) {
        const econ = v.getEconomySummary();
        v.locateBuilding(!econ.templeCompleted ? 'temple' : 'bulletin');
        return;
      }
      v.locateBuilding(v.getNextIncompleteBuildId());
      return;
    }
    this.teleportNearRockSite();
  },

  teleportNearFocusedSite() {
    return this.locateFocusedSite();
  },

  teleportNearRockSite() {
    if (!this.active) return;
    if (window.MiracleMpVillage) {
      window.MiracleMpVillage.teleportToProject('rock_house');
      return;
    }
    const site = window.MIRACLE_GRAND_BEDROCK_POS || { x: 63, z: 18 };
    const tx = site.x - 10.5, tz = site.z + 4.0;
    const ty = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(tx, tz) : 0.25;
    if (typeof playerPos !== 'undefined' && playerPos) {
      playerPos.set(tx, ty, tz);
      if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
      if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    }
    if (typeof playSfx === 'function') playSfx('jump');
    if (typeof showToast === 'function') showToast('⛰️ 확장된 반석 위의 집 건축 부지로 이동했어요!');
  },

  onOpenWorldBuilt() {
    if (!this.active) return;
    if (window.MiracleMpVillage && typeof window.MiracleMpVillage.onOpenWorldBuilt === 'function') {
      window.MiracleMpVillage.onOpenWorldBuilt();
      this.mission.siteGroup = window.MiracleMpVillage.houseSiteGroup;
      this.mission.houseGroup = window.MiracleMpVillage.houseGroup;
      this.mission.siteRing = window.MiracleMpVillage.houseRing;
      this.mission.siteLabel = window.MiracleMpVillage.houseLabel;
    }

    // 기존 접속 친구들 메시 다시 부착
    this.remotePlayers.forEach(rp => {
      if (rp.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(rp.mesh);
    });

    this.ensureMultiplayerHUD();
    const badge = document.getElementById('mp-online-badge');
    if (badge) badge.classList.remove('hidden');
    const hud = document.getElementById('miracle-mp-hud');
    if (hud) hud.classList.remove('hidden');
    const guideBtn = document.getElementById('miracle-guide-btn');
    if (guideBtn) guideBtn.classList.add('hidden');
    const guideBub = document.getElementById('miracle-guide-bubble');
    if (guideBub) guideBub.classList.add('hidden');
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
      guideArrowGroup.visible = false;
    }
    if (typeof updateMiracleNotebookHudBadge === 'function') {
      updateMiracleNotebookHudBadge();
    }
    this.syncHUD();
  },

  rebuildGrandRockHouseVisuals() {
    if (window.MiracleMpVillage && typeof window.MiracleMpVillage.rebuildGrandRockHouseVisuals === 'function') {
      window.MiracleMpVillage.rebuildGrandRockHouseVisuals();
    }
  },

  spawnHitParticles(wx, wy, wz, colorHex) {
    for (let i = 0; i < 6; i++) {
      const p = createLowPolyMesh(
        new THREE.DodecahedronGeometry(0.12 + Math.random() * 0.08, 0),
        colorHex,
        wx + (Math.random() - 0.5) * 0.6,
        wy + 0.9 + Math.random() * 0.6,
        wz + (Math.random() - 0.5) * 0.6,
        false
      );
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(p);
      this.particles.push({
        mesh: p,
        vx: (Math.random() - 0.5) * 3.6,
        vy: 2.2 + Math.random() * 2.4,
        vz: (Math.random() - 0.5) * 3.6,
        life: 0.55
      });
    }
  },

  spawnFarmWaterDroplets(originX, originY, originZ, dirX = 0, dirZ = 1) {
    const len = Math.hypot(dirX, dirZ) || 1;
    const fx = dirX / len;
    const fz = dirZ / len;
    const rx = -fz;
    const rz = fx;
    const palette = ['#38bdf8', '#7dd3fc', '#bae6fd'];
    for (let i = 0; i < 4; i++) {
      const side = (Math.random() - 0.5) * 0.36;
      const fwd = 1.15 + Math.random() * 1.15;
      const col = palette[i % palette.length];
      const drop = createLowPolyMesh(
        new THREE.DodecahedronGeometry(0.052 + Math.random() * 0.024, 0),
        col,
        originX + rx * side * 0.25 + fx * (Math.random() * 0.14),
        originY + (Math.random() - 0.5) * 0.08,
        originZ + rz * side * 0.25 + fz * (Math.random() * 0.14),
        false
      );
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(drop);
      this.particles.push({
        mesh: drop,
        vx: fx * fwd + rx * side * 1.2,
        vy: 0.35 + Math.random() * 0.45,
        vz: fz * fwd + rz * side * 1.2,
        life: 0.46 + Math.random() * 0.14
      });
    }
  },

  performContextAction() {
    if (!this.active || !this.nearestTarget) return;
    if (this.harvestCooldown > 0) return;

    const tgt = this.nearestTarget;
    const v = window.MiracleMpVillage;
    if (v && v.mpFishing && v.mpFishing.active) return;
    if (tgt.kind === 'bulletin' && v) {
      if (tgt.boardKind === 'tasks') v.openJournalModal('coop');
      else v.openBulletinModal();
      this.harvestCooldown = 0.25;
      return;
    }

    if (tgt.kind === 'craft_shop' && v) {
      if (typeof v.openCraftShopModal === 'function') v.openCraftShopModal();
      this.harvestCooldown = 0.25;
      return;
    }

    if (tgt.kind === 'grain_shop' && v) {
      if (typeof v.openGrainShopModal === 'function') v.openGrainShopModal();
      this.harvestCooldown = 0.25;
      return;
    }

    if ((tgt.kind === 'deliver_build' || tgt.kind === 'deliver') && v) {
      const bid = tgt.buildId || 'rock_house';
      const proj = tgt.project || v.PROJECTS[bid];
      const res = v.recordDeposit(bid, v.bag.wood, v.bag.stone);
      if (res.addWood <= 0 && res.addStone <= 0) {
        if (typeof showToast === 'function') showToast('✨ 이 현장의 필요한 재료를 이미 모두 모았어요!');
        return;
      }
      if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0.35;
      if (typeof playSfx === 'function') playSfx('build');
      const pos = (proj && proj.pos) ? proj.pos : { x: 63, z: 18 };
      const py = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(pos.x, pos.z) : 0.25;
      this.spawnHitParticles(pos.x, py + 1.0, pos.z, '#facc15');
      if (typeof showToast === 'function' && !res.justCompleted) {
        const pr = v.getBuildProgress(bid);
        showToast(`${proj.icon} ${proj.name}에 쌓았어요! (🪵${pr.wood}/${pr.woodReq} · 🪨${pr.stone}/${pr.stoneReq})`);
      }
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.25;
      return;
    }

    if (tgt.kind === 'deliver_goods' && v) {
      v.deliverGoodsToShop(tgt.shopId);
      const pos = (tgt.project && tgt.project.pos) ? tgt.project.pos : { x: 0, z: 0 };
      const py = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(pos.x, pos.z) : 0.25;
      if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0.28;
      this.spawnHitParticles(pos.x, py + 1.0, pos.z, '#34d399');
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.25;
      return;
    }

    if (tgt.kind === 'offer_temple' && v) {
      if (typeof v.openTempleOfferModal === 'function') {
        v.openTempleOfferModal();
      } else {
        const res = v.offerTalentsToTemple();
        if (res.offered > 0) {
          const op = v.ACTIVITY_SPOTS.temple.offerPos;
          const oy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(op.x, op.z) : 0.25;
          this.spawnHitParticles(op.x, oy + 1.2, op.z, '#facc15');
        }
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.28;
      return;
    }

    if (tgt.kind === 'offer_dorcas' && v) {
      if (typeof v.openDorcasOfferModal === 'function') {
        v.openDorcasOfferModal();
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.28;
      return;
    }

    if (tgt.kind === 'fish_spot' && v) {
      if (typeof v.startFishingMinigame === 'function') {
        v.startFishingMinigame();
      } else {
        const res = v.performFishingAction();
        if (res.ok) {
          const fp = v.ACTIVITY_SPOTS.fishing.pos;
          this.spawnHitParticles(fp.x - 2.2, 0.2, fp.z, '#38bdf8');
        }
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.28;
      return;
    }

    if (tgt.kind === 'draw_water' && v) {
      const res = v.performWellWaterAction();
      if (res && res.ok) {
        const wp = v.ACTIVITY_SPOTS.well.pos;
        if (typeof playerFacing !== 'undefined' && typeof playerPos !== 'undefined' && playerPos) {
          playerFacing = Math.atan2(wp.x - playerPos.x, wp.z - playerPos.z);
        }
        const animDur = Number(res.duration) || 1.65;
        this._localDrawWaterTimer = animDur;
        if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.triggerEmote === 'function') {
          window.ep4CharacterAnimator.triggerEmote('draw_water', animDur);
        }
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.28;
      return;
    }

    if (tgt.kind === 'feast_invite' && v) {
      v.inviteFeastNeighbors();
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.35;
      return;
    }

    if (tgt.kind === 'farm_plot' && v) {
      const isWaterStep = (tgt.step === 3);
      const res = v.performFarmAction(tgt);
      if (res && res.ok) {
        const fm = v.ACTIVITY_SPOTS.farm.pos;
        const focusPos = res.rockPos || res.vinePos;
        if (isWaterStep || res.actionKind === 'water') {
          if (typeof playerFacing !== 'undefined' && typeof playerPos !== 'undefined' && playerPos) {
            playerFacing = Math.atan2(fm.x - playerPos.x, fm.z - playerPos.z);
          }
          if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0;
          if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.axeTool) {
            playerLimbs.axeTool.visible = false;
          }
          this._localWaterFarmTimer = 0.95;
          this._localWaterDropAccum = 0;
          this._ensureLocalPlayerWateringJar();
          if (this._localWateringJar && this._localWateringJar.group) {
            this._localWateringJar.group.visible = true;
            if (typeof this._localWateringJar.setPouring === 'function') this._localWateringJar.setPouring(true, performance.now());
          }
          if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.triggerEmote === 'function') {
            window.ep4CharacterAnimator.triggerEmote('water_farm', 0.95);
          }
          if (typeof playerPos !== 'undefined' && playerPos) {
            const fx = (typeof playerFacing !== 'undefined') ? Math.sin(playerFacing) : 0;
            const fz = (typeof playerFacing !== 'undefined') ? Math.cos(playerFacing) : 1;
            const py = playerPos.y || 0;
            this.spawnFarmWaterDroplets(playerPos.x + fx * 0.55, py + 1.15, playerPos.z + fz * 0.55, fx, fz);
          }
        } else if (focusPos) {
          if (typeof playerFacing !== 'undefined' && typeof playerPos !== 'undefined' && playerPos) {
            playerFacing = Math.atan2(focusPos.x - playerPos.x, focusPos.z - playerPos.z);
          }
          const ty = (typeof getMiracleOpenWorldGroundHeight === 'function')
            ? getMiracleOpenWorldGroundHeight(focusPos.x, focusPos.z)
            : 0.25;
          if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = res.vinePos ? 0.30 : 0.28;
          this.spawnHitParticles(focusPos.x, ty + (res.vinePos ? 0.42 : 0.38), focusPos.z, res.particleHex || '#94a3b8');
        } else {
          const fy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(fm.x, fm.z) : 0.25;
          if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0.28;
          this.spawnHitParticles(fm.x, fy + 0.5, fm.z, '#eab308');
        }
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.26;
      return;
    }

    if (tgt.kind === 'sheep_scatter_dropoff' && v) {
      if (typeof v.deliverLeadingSheepToPen === 'function') {
        v.deliverLeadingSheepToPen();
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.28;
      return;
    }

    if (tgt.kind === 'sheep_scatter_catch' && v) {
      const res = (typeof v.catchScatteredSheep === 'function') ? v.catchScatteredSheep(tgt.sheep) : { ok: false };
      if (res && res.ok && tgt.sheep && tgt.sheep.mesh) {
        const mp = tgt.sheep.mesh.position;
        if (typeof playerFacing !== 'undefined' && typeof playerPos !== 'undefined' && playerPos) {
          playerFacing = Math.atan2(mp.x - playerPos.x, mp.z - playerPos.z);
        }
        this._localPetTimer = 0.65;
        if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.triggerEmote === 'function') {
          window.ep4CharacterAnimator.triggerEmote('pet_sheep', 0.65);
        }
        this.spawnHitParticles(mp.x, mp.y + 0.7, mp.z, '#fde047');
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.25;
      return;
    }

    if (tgt.kind === 'sheep_care' && v) {
      const res = v.performPastureAction(tgt.sheep);
      if (res.ok && tgt.sheep && tgt.sheep.mesh) {
        const mp = tgt.sheep.mesh.position;
        if (typeof playerFacing !== 'undefined' && typeof playerPos !== 'undefined' && playerPos) {
          playerFacing = Math.atan2(mp.x - playerPos.x, mp.z - playerPos.z);
        }
        // 도끼질 대신 양을 부드럽게 어루만지며 돌보는 모션 재생
        this._localPetTimer = 1.05;
        if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.triggerEmote === 'function') {
          window.ep4CharacterAnimator.triggerEmote('pet_sheep', 1.05);
        }
        this.spawnHitParticles(mp.x, mp.y + 0.7, mp.z, tgt.careKind === 'milk' ? '#f8fafc' : '#fbcfe8');
      }
      this.syncHUD();
      this.updateHarvestButtonUI();
      this.harvestCooldown = 0.28;
      return;
    }

    // 나무 베기 (도끼질 5회 → 나무 1개) 또는 돌 캐기 (채굴 5회 → 돌 1개)
    const node = tgt.node;
    if (!node || node.depleted) return;

    const isWood = (node.kind === 'wood');
    const maxWood = v ? v.maxCarryWood : this.mission.maxCarryEach;
    const maxStone = v ? v.maxCarryStone : this.mission.maxCarryEach;
    const curWood = v ? v.bag.wood : this.mission.carryWood;
    const curStone = v ? v.bag.stone : this.mission.carryStone;

    if (isWood && curWood >= maxWood) {
      if (typeof showToast === 'function') showToast(`🎒 나무를 가득(${maxWood}개) 들었어요! 반석이나 상점 터에 먼저 쌓아 보세요!`);
      if (typeof playSfx === 'function') playSfx('wrong');
      return;
    }
    if (!isWood && curStone >= maxStone) {
      if (typeof showToast === 'function') showToast(`🎒 돌을 가득(${maxStone}개) 들었어요! 반석이나 상점 터에 먼저 쌓아 보세요!`);
      if (typeof playSfx === 'function') playSfx('wrong');
      return;
    }

    // 도끼질 / 돌 캐기 모션 발동!
    this.harvestCooldown = 0.24;
    if (typeof playerChopAnimTimer !== 'undefined') playerChopAnimTimer = 0.28;
    if (typeof playSfx === 'function') playSfx(isWood ? 'axe' : 'hammer');

    node.hp = Math.max(0, node.hp - 1);
    const doneHits = node.maxHp - node.hp;
    if (node.mesh) {
      node.mesh.scale.set(node.baseScaleX * 0.92, node.baseScaleY * 1.04, node.baseScaleZ * 0.92);
      node._shakeTimer = 0.14;
    }
    this.spawnHitParticles(node.x, node.y, node.z, isWood ? '#a16207' : '#94a3b8');

    if (node.hp <= 0) {
      node.depleted = true;
      node.respawnTimer = 22.0;
      if (node.mesh) node.mesh.visible = false;
      if (isWood) {
        if (v) { v.bag.wood++; v.saveBagLocal(); } else { this.mission.carryWood++; }
        if (typeof playSfx === 'function') playSfx('rescue');
        if (typeof showToast === 'function') showToast(`🪵 나무 1개 획득! (가방 🪵${v ? v.bag.wood : this.mission.carryWood}/${maxWood}) · 반석·상점 터에 쌓으세요!`);
      } else {
        if (v) { v.bag.stone++; v.saveBagLocal(); } else { this.mission.carryStone++; }
        if (typeof playSfx === 'function') playSfx('rescue');
        if (typeof showToast === 'function') showToast(`🪨 돌 1개 획득! (가방 🪨${v ? v.bag.stone : this.mission.carryStone}/${maxStone}) · 반석·상점 터에 쌓으세요!`);
      }
      this.syncHUD();
    } else {
      if (typeof showToast === 'function') {
        showToast(isWood ? `🪓 탁! 나무 도끼질 (${doneHits}/5)` : `⛏️ 쾅! 바위 돌 캐기 (${doneHits}/5)`);
      }
    }
    this.updateHarvestButtonUI();
  },

  completeRockHouseMission() {
    if (window.MiracleMpVillage) {
      window.MiracleMpVillage.showCompletionVerseDialog('rock_house');
    }
  },

  syncHUD() {
    const cntEl = document.getElementById('mp-online-count-text');
    const rmEl = document.getElementById('mp-online-room-text');
    const titleEl = document.getElementById('mp-hud-focus-title');
    const stLblEl = document.getElementById('mp-hud-stone-lbl');
    const wdLblEl = document.getElementById('mp-hud-wood-lbl');
    const stEl = document.getElementById('mp-hud-stone');
    const wdEl = document.getElementById('mp-hud-wood');
    const progEl = document.getElementById('mp-hud-prog');
    const crEl = document.getElementById('mp-hud-carry');
    const onlineCount = 1 + this.remotePlayers.size;
    if (cntEl) cntEl.textContent = `접속 중 ${onlineCount}명`;
    if (rmEl) rmEl.textContent = `· ${this.roomId}`;

    const v = window.MiracleMpVillage;
    if (v) {
      const econ = (typeof v.getEconomySummary === 'function') ? v.getEconomySummary() : { offeredToTemple: 0, templePct: 0, availableTalents: 0, templeCompleted: false };
      if (v.areAllBuildsCompleted()) {
        if (titleEl) titleEl.textContent = econ.templeCompleted ? '⛪ 예루살렘 대성전 완공!' : `⛪ 예루살렘 성전 (${econ.templeStage}/${v.TEMPLE_MAX_STAGE || 30}공정)`;
        if (stLblEl) stLblEl.textContent = '🪙';
        if (wdLblEl) wdLblEl.textContent = '💰';
        if (stEl) stEl.textContent = `${econ.offeredToTemple}/${v.TEMPLE_TARGET_TALENTS}`;
        if (wdEl) wdEl.textContent = `${econ.availableTalents}달란트`;
        if (progEl) progEl.style.width = `${econ.templePct}%`;
        if (crEl) {
          crEl.textContent = `🎒 🐟${v.bag.fish} 🌾${v.bag.wheat} 🥛${v.bag.milk} 🧶${v.bag.wool}`;
        }
      } else {
        const fid = v.getNextIncompleteBuildId();
        const proj = v.PROJECTS[fid] || v.PROJECTS.rock_house;
        const pr = v.getBuildProgress(fid);
        if (titleEl) titleEl.textContent = `${proj.icon} ${proj.name}`;
        if (stLblEl) stLblEl.textContent = '🪨';
        if (wdLblEl) wdLblEl.textContent = '🪵';
        if (stEl) stEl.textContent = `${pr.stone}/${pr.stoneReq}`;
        if (wdEl) wdEl.textContent = `${pr.wood}/${pr.woodReq}`;
        if (progEl) progEl.style.width = `${pr.pct}%`;
        if (crEl) {
          crEl.textContent = `🎒 🪵${v.bag.wood} 🪨${v.bag.stone} · 🪙${econ.availableTalents}`;
        }
      }
      v.updateAllWorldLabels();
    } else {
      if (stLblEl) stLblEl.textContent = '🪨';
      if (wdLblEl) wdLblEl.textContent = '🪵';
      if (stEl) stEl.textContent = `${this.mission.stoneDeposited}/${this.mission.stoneReq}`;
      if (wdEl) wdEl.textContent = `${this.mission.woodDeposited}/${this.mission.woodReq}`;
      if (progEl) {
        const pct = Math.min(100, Math.round(((this.mission.stoneDeposited + this.mission.woodDeposited) / (this.mission.stoneReq + this.mission.woodReq)) * 100));
        progEl.style.width = `${pct}%`;
      }
      if (crEl) {
        crEl.textContent = this.mission.completed
          ? '🎉 완공 완료!'
          : `🎒 🪨${this.mission.carryStone} · 🪵${this.mission.carryWood}`;
      }
    }
    this.positionRightHud();
  },

  updateHarvestButtonUI() {
    this.dockHarvestBtnWrapNearJump();
    const wrap = document.getElementById('mp-harvest-btn-wrap');
    const btn = document.getElementById('mp-harvest-btn');
    if (!wrap || !btn) return;
    const v = window.MiracleMpVillage;
    if (!this.active || !this.nearestTarget || (v && v.mpFishing && v.mpFishing.active) || (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active)) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    const tgt = this.nearestTarget;
    const baseCls = 'mc-btn mp-action-btn border-2 font-jua shadow-2xl pointer-events-auto';
    if (tgt.kind === 'bulletin') {
      btn.textContent = (tgt.boardKind === 'tasks') ? '📋 마을 공동 과업 게시판 보기' : '💬 현재 마을 소식 게시판 보기';
      btn.className = `${baseCls} bg-amber-300 hover:bg-amber-200 border-white text-slate-950`;
    } else if (tgt.kind === 'craft_shop') {
      btn.textContent = '🪑 [마을살림 공방] 꾸미기·가구·잔치집 구입';
      btn.className = `${baseCls} bg-amber-300 hover:bg-amber-200 border-white text-slate-950 animate-pulse`;
    } else if (tgt.kind === 'grain_shop') {
      btn.textContent = (tgt.qty > 0)
        ? `🌾 곡물 가게 (밀단 ${tgt.qty}개 납품 · 씨앗 구입)`
        : '🌾 곡물 가게 열기 (🌱 밀 씨앗 구입)';
      btn.className = (tgt.qty > 0)
        ? `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950 animate-pulse`
        : `${baseCls} bg-amber-300 hover:bg-amber-200 border-white text-slate-950`;
    } else if (tgt.kind === 'deliver_build' || tgt.kind === 'deliver') {
      const proj = tgt.project || (v && v.PROJECTS.rock_house);
      const cw = v ? v.bag.wood : this.mission.carryWood;
      const cs = v ? v.bag.stone : this.mission.carryStone;
      btn.textContent = `${proj ? proj.icon : '🏗️'} ${proj ? proj.name : '반석 위'}에 쌓기! (🪵+${cw} 🪨+${cs})`;
      btn.className = `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950 animate-pulse`;
    } else if (tgt.kind === 'deliver_goods') {
      const unitPrice = (v && typeof v.getGoodUnitPrice === 'function') ? v.getGoodUnitPrice(tgt.goodId) : tgt.good.price;
      const priceTag = `개당 🪙${unitPrice}`;
      btn.textContent = `${tgt.good.icon} ${tgt.project.name}에 납품하기! (${tgt.qty}개 · ${priceTag})`;
      btn.className = `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950 animate-pulse`;
    } else if (tgt.kind === 'offer_temple') {
      if (tgt.templeCompleted) {
        btn.textContent = '⛪ 예루살렘 대성전 완공 완료!';
        btn.className = `${baseCls} bg-amber-200 border-white text-slate-950`;
      } else {
        btn.textContent = `🪙 성전 헌금하기 (금액 선택 · 보유 🪙${tgt.availableTalents})`;
        btn.className = tgt.canOffer
          ? `${baseCls} bg-yellow-300 hover:bg-yellow-200 border-white text-slate-950 animate-pulse`
          : `${baseCls} bg-amber-200 hover:bg-amber-100 border-white text-slate-950`;
      }
    } else if (tgt.kind === 'offer_dorcas') {
      const dStatus = tgt.status || tgt.dorcasStatus || 'active';
      const dOffered = Number.isFinite(Number(tgt.offered)) ? Number(tgt.offered) : (Number(tgt.dorcasCycleOffered) || 0);
      const dTarget = Number.isFinite(Number(tgt.target)) ? Number(tgt.target) : 900;
      const dDays = Math.max(1, Number(tgt.daysLeft || tgt.dorcasDaysLeft) || 1);
      const dTalents = Number(tgt.availableTalents) || 0;
      if (dStatus === 'healed') {
        btn.textContent = `💝 완치 완료! 다음 도움까지 ${Math.max(1, dDays * 15)}분 남음`;
        btn.className = `${baseCls} bg-emerald-200 border-white text-emerald-950`;
      } else {
        btn.textContent = `💝 도르가 헌금하기 (🪙${dOffered}/${dTarget} · 보유 🪙${dTalents})`;
        btn.className = tgt.canOffer
          ? `${baseCls} bg-rose-400 hover:bg-rose-300 border-white text-white animate-pulse`
          : `${baseCls} bg-rose-200 hover:bg-rose-100 border-white text-rose-950`;
      }
    } else if (tgt.kind === 'fish_spot') {
      if (!tgt.unlocked) {
        btn.textContent = '🔒 생선 가게 완공 시 낚시터 해금';
        btn.className = `${baseCls} bg-slate-300 border-white text-slate-800`;
      } else {
        btn.textContent = '🎣 갈릴리 바다 낚시 시작!';
        btn.className = `${baseCls} bg-sky-400 hover:bg-sky-300 border-white text-slate-950`;
      }
    } else if (tgt.kind === 'draw_water') {
      if (v && v.wellDrawAnim && v.wellDrawAnim.active) {
        btn.textContent = '💧 우물에서 물 끌어올리는 중...';
        btn.className = `${baseCls} bg-sky-300 border-white text-slate-950 animate-pulse`;
      } else {
        btn.textContent = tgt.unlocked
          ? `💧 야곱의 우물 물 긷기 (보유 ${v ? v.bag.waterBucket : 0}/${v ? v.maxCarryWater : 3})`
          : '🔒 곡물 가게 완공 시 농사용 우물 해금';
        btn.className = `${baseCls} ${tgt.unlocked ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950' : 'bg-slate-300 text-slate-800'} border-white`;
      }
    } else if (tgt.kind === 'feast_invite') {
      btn.textContent = tgt.activeNow
        ? `🎊 더 많은 이웃 추가 초청하기 (🪙${tgt.cost || 20})`
        : `🎊 잔치집에 이웃 사람들 초청하기! (🪙${tgt.cost || 20})`;
      btn.className = `${baseCls} bg-rose-400 hover:bg-rose-300 border-white text-slate-950 animate-pulse`;
    } else if (tgt.kind === 'farm_plot') {
      if (!tgt.unlocked) {
        btn.textContent = '🔒 곡물 가게 완공 시 5단계 농사 해금';
        btn.className = `${baseCls} bg-slate-300 border-white text-slate-800`;
      } else if (tgt.step === 0) {
        const sub = tgt.subProgress || 0;
        const reqHits = tgt.reqHits || 6;
        if (tgt.needCloserRock) {
          btn.textContent = `🪨 돌 가까이 가서 골라내세요! (${sub}/${reqHits})`;
          btn.className = `${baseCls} bg-amber-200 hover:bg-amber-100 border-white text-amber-950`;
        } else {
          btn.textContent = `🪨 가까운 돌 골라내기 (${sub}/${reqHits})`;
          btn.className = `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950 animate-pulse`;
        }
      } else if (tgt.step === 1) {
        const sub = tgt.subProgress || 0;
        const reqHits = tgt.reqHits || 6;
        if (tgt.needCloserVine) {
          btn.textContent = `🌿 가시덤불 가까이 가서 치워 주세요! (${sub}/${reqHits})`;
          btn.className = `${baseCls} bg-amber-200 hover:bg-amber-100 border-white text-amber-950`;
        } else {
          btn.textContent = `🌿 가까운 ${tgt.vineName || '가시넝쿨'} 치우기 (${sub}/${reqHits})`;
          btn.className = `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950 animate-pulse`;
        }
      } else {
        const sub = tgt.subProgress || 0;
        const gi = (v && typeof v.getFarmGrowthInfo === 'function') ? v.getFarmGrowthInfo() : { isRipe: true, pct: 100, remainSec: 0 };
        const step4Label = gi.isRipe
          ? '🌾 황금빛 밀단 수확하기!'
          : `🌱 곡식 자연 성장 중 (${gi.pct}% · ${gi.remainSec}초 남음)`;
        const labels = [
          `🪨 밭 돌 골라내기 (${sub}/6)`,
          `🌿 가시 넝쿨 치우기 (${sub}/3)`,
          (v && v.bag.seed > 0) ? `🌱 씨앗 심기 (${sub}/3 · 씨앗 ${v.bag.seed})` : '🌾 곡물 가게에서 밀 씨앗을 구입해 오세요!',
          (v && v.bag.waterBucket > 0) ? `💧 우물 물주기 (${sub}/3 · 물 ${v.bag.waterBucket})` : '💧 야곱의 우물에서 물을 길어 오세요!',
          step4Label
        ];
        btn.textContent = labels[tgt.step] || labels[0];
        btn.className = (tgt.step === 4 && !gi.isRipe)
          ? `${baseCls} bg-lime-200 border-white text-slate-900`
          : `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950`;
      }
    } else if (tgt.kind === 'sheep_scatter_dropoff') {
      btn.textContent = `🐑 언덕 위 목자에게 데려다 주기! (${tgt.count || 1}마리)`;
      btn.className = `${baseCls} bg-emerald-400 hover:bg-emerald-300 border-white text-slate-950 animate-pulse`;
    } else if (tgt.kind === 'sheep_scatter_catch') {
      const leadCnt = tgt.leadingCount || 0;
      const maxLead = tgt.maxLead || 4;
      if (leadCnt >= maxLead) {
        btn.textContent = `🐑 최대 ${maxLead}마리 인솔 중! 언덕 위 목자에게 데려가세요`;
        btn.className = `${baseCls} bg-amber-200 border-white text-slate-900`;
      } else {
        btn.textContent = `🐑 길 잃은 양 부르기! (인솔 ${leadCnt}/${maxLead})`;
        btn.className = `${baseCls} bg-amber-300 hover:bg-amber-200 border-white text-slate-950 animate-bounce`;
      }
    } else if (tgt.kind === 'sheep_care') {
      if (!tgt.unlocked) {
        btn.textContent = tgt.careKind === 'milk' ? '🔒 양젖 가게 완공 시 해금' : '🔒 옷가게 완공 시 해금';
        btn.className = `${baseCls} bg-slate-300 border-white text-slate-800`;
      } else if (tgt.sheep && tgt.sheep.cooldown > 0) {
        btn.textContent = `🐑 쉬는 중 (${Math.ceil(tgt.sheep.cooldown)}초)`;
        btn.className = `${baseCls} bg-slate-200 border-white text-slate-700`;
      } else {
        btn.textContent = tgt.careKind === 'milk' ? '🥛 신선한 양젖 짜기!' : '🧶 포근한 양털 깎기!';
        btn.className = `${baseCls} bg-amber-300 hover:bg-amber-200 border-white text-slate-950`;
      }
    } else if (tgt.kind === 'wood') {
      const done = tgt.node.maxHp - tgt.node.hp;
      btn.textContent = `🪓 나무 도끼질 (${done}/5)`;
      btn.className = `${baseCls} bg-amber-400 hover:bg-amber-300 border-white text-slate-950`;
    } else {
      const done = tgt.node.maxHp - tgt.node.hp;
      btn.textContent = `⛏️ 바위 돌 캐기 (${done}/5)`;
      btn.className = `${baseCls} bg-sky-400 hover:bg-sky-300 border-white text-slate-950`;
    }
    btn.classList.add('pointer-events-auto');
  },

  _attachWateringJarToCharacter(charRoot, scale = 1.0, rig = null) {
    if (typeof window.createMpWateringJarProp !== 'function') return null;
    const rArm = (rig && rig.rArm) || (charRoot && typeof charRoot.getObjectByName === 'function' ? charRoot.getObjectByName('rArm') : null);
    const rGrip = (rig && rig.rGrip) || (rArm && typeof rArm.getObjectByName === 'function' ? rArm.getObjectByName('gripPoint') : null);
    const rWrist = (rig && rig.rWrist) || (rArm && typeof rArm.getObjectByName === 'function' ? rArm.getObjectByName('wristPivot') : null);
    const host = rGrip || rWrist || rArm;
    if (!host) return null;
    const jar = window.createMpWateringJarProp(scale);
    if (host === rGrip) {
      jar.group.position.set(0.02, -0.04, 0.12);
      jar.group.rotation.set(0.88, 0, 0);
    } else if (host === rWrist) {
      jar.group.position.set(0.02, -0.09, 0.12);
      jar.group.rotation.set(0.88, 0, 0);
    } else {
      jar.group.position.set(0.02, -0.45, 0.16);
      jar.group.rotation.set(0.92, 0, 0);
    }
    jar.group.visible = false;
    host.add(jar.group);
    return jar;
  },

  _ensureLocalPlayerWateringJar() {
    if (!this.active || typeof playerLimbs === 'undefined' || !playerLimbs) return;
    const host = playerLimbs.rGrip || playerLimbs.rWrist || playerLimbs.rArm;
    if (!host) return;
    if (!this._localWateringJar || this._localWateringJarHostRef !== host) {
      if (this._localWateringJar && this._localWateringJar.group && this._localWateringJar.group.parent) {
        this._localWateringJar.group.parent.remove(this._localWateringJar.group);
      }
      this._localWateringJar = this._attachWateringJarToCharacter(null, 1.0, playerLimbs);
      this._localWateringJarHostRef = host;
    }
  },

  _attachHarvestSlingBagToCharacter(charRoot, scale = 1.0, rig = null, preset = null) {
    if (typeof window.createHarvestSlingBagProp !== 'function') return null;
    const torsoPivot = (rig && rig.torsoPivot) || (charRoot && typeof charRoot.getObjectByName === 'function' ? charRoot.getObjectByName('torsoPivot') : null);
    const torsoContent =
      (torsoPivot && typeof torsoPivot.getObjectByName === 'function' ? torsoPivot.getObjectByName('torsoPivotContent') : null) ||
      (charRoot && typeof charRoot.getObjectByName === 'function' ? charRoot.getObjectByName('torsoPivotContent') : null) ||
      (rig && rig.stanceRoot) ||
      charRoot;
    if (!torsoContent) return null;

    const resolvedPreset = preset || (rig && rig.characterPreset) || (charRoot && charRoot.userData && charRoot.userData.characterPreset) || 'hero';
    const bagProp = window.createHarvestSlingBagProp(scale, resolvedPreset);
    bagProp.characterPreset = resolvedPreset;
    torsoContent.add(bagProp.group);
    const searchRoot = torsoPivot || charRoot || torsoContent;
    bagProp._heroCrossStrap = (searchRoot && typeof searchRoot.getObjectByName === 'function') ? searchRoot.getObjectByName('heroCrossStrap') : null;
    bagProp._heroHipPouch = (searchRoot && typeof searchRoot.getObjectByName === 'function') ? searchRoot.getObjectByName('heroHipPouch') : null;
    bagProp.setContent(null);
    return bagProp;
  },

  _syncCharacterHarvestBagVisual(bagProp, goodId) {
    if (!bagProp || typeof bagProp.setContent !== 'function') return null;
    const activeKey = bagProp.setContent(goodId);
    const hideDefaultHeroBag = Boolean(activeKey);
    if (bagProp._heroCrossStrap) bagProp._heroCrossStrap.visible = !hideDefaultHeroBag;
    if (bagProp._heroHipPouch) bagProp._heroHipPouch.visible = !hideDefaultHeroBag;
    return activeKey;
  },

  _ensureLocalPlayerHarvestBag() {
    if (!this.active || typeof playerLimbs === 'undefined' || !playerLimbs) return;
    const charRoot = (typeof playerGroup !== 'undefined' && playerGroup) ? playerGroup : null;
    const torsoPivot = playerLimbs.torsoPivot || (charRoot && typeof charRoot.getObjectByName === 'function' ? charRoot.getObjectByName('torsoPivot') : null);
    const torsoContent =
      (torsoPivot && typeof torsoPivot.getObjectByName === 'function' ? torsoPivot.getObjectByName('torsoPivotContent') : null) ||
      playerLimbs.stanceRoot ||
      charRoot;
    if (!torsoContent) return;
    const localPreset =
      (playerLimbs && playerLimbs.characterPreset) ||
      (charRoot && charRoot.userData && charRoot.userData.characterPreset) ||
      (window.selectedMiracleHeroPreset && window.selectedMiracleHeroPreset.preset) ||
      'hero';
    if (!this._localHarvestBag || this._localHarvestBagHostRef !== torsoContent || this._localHarvestBagPreset !== localPreset) {
      if (this._localHarvestBag) {
        this._syncCharacterHarvestBagVisual(this._localHarvestBag, null);
        if (this._localHarvestBag.group && this._localHarvestBag.group.parent) {
          this._localHarvestBag.group.parent.remove(this._localHarvestBag.group);
        }
      }
      this._localHarvestBag = this._attachHarvestSlingBagToCharacter(charRoot, 1.0, playerLimbs, localPreset);
      this._localHarvestBagHostRef = torsoContent;
      this._localHarvestBagPreset = localPreset;
      this._localHarvestBagLastGood = undefined;
    }
  },

  updateFrame(dt, now) {
    if (!this.active) return;

    const v = window.MiracleMpVillage;
    this._ensureLocalPlayerWateringJar();
    this._ensureLocalPlayerHarvestBag();
    const activeHarvestGood = (v && typeof v.getActiveHarvestBagGood === 'function') ? (v.getActiveHarvestBagGood() || '') : '';
    if (this._localHarvestBag && this._localHarvestBagLastGood !== activeHarvestGood) {
      this._localHarvestBagLastGood = activeHarvestGood;
      this._syncCharacterHarvestBagVisual(this._localHarvestBag, activeHarvestGood || null);
    }
    window.__ep4PlayerHarvestBag = activeHarvestGood;
    if (this._localWaterFarmTimer > 0) this._localWaterFarmTimer = Math.max(0, this._localWaterFarmTimer - dt);
    const isWateringFarm = (this._localWaterFarmTimer > 0) && !(v && v.mpFishing && v.mpFishing.active);
    window.__ep4PlayerWateringFarm = isWateringFarm;
    if (this._localWateringJar) {
      this._localWateringJar.group.visible = isWateringFarm;
      if (typeof this._localWateringJar.setPouring === 'function') {
        this._localWateringJar.setPouring(isWateringFarm && this._localWaterFarmTimer > 0.12, now);
      }
      if (isWateringFarm && this._localWaterFarmTimer > 0.12) {
        this._localWaterDropAccum += dt;
        if (this._localWaterDropAccum >= 0.052) {
          this._localWaterDropAccum = 0;
          const fx = (typeof playerFacing !== 'undefined') ? Math.sin(playerFacing) : 0;
          const fz = (typeof playerFacing !== 'undefined') ? Math.cos(playerFacing) : 1;
          let ox = (typeof playerPos !== 'undefined' && playerPos ? playerPos.x : 0) + fx * 0.55;
          let oy = (typeof playerPos !== 'undefined' && playerPos ? playerPos.y : 0) + 1.15;
          let oz = (typeof playerPos !== 'undefined' && playerPos ? playerPos.z : 0) + fz * 0.55;
          if (this._localWateringJar.tipNode && typeof this._localWateringJar.tipNode.getWorldPosition === 'function') {
            const tv = new THREE.Vector3();
            this._localWateringJar.tipNode.getWorldPosition(tv);
            ox = tv.x; oy = tv.y; oz = tv.z;
          }
          this.spawnFarmWaterDroplets(ox, oy, oz, fx, fz);
        }
      }
    }

    if (this.harvestCooldown > 0) this.harvestCooldown = Math.max(0, this.harvestCooldown - dt);
    if (this._localPetTimer > 0) this._localPetTimer = Math.max(0, this._localPetTimer - dt);
    if (this._localDrawWaterTimer > 0) this._localDrawWaterTimer = Math.max(0, this._localDrawWaterTimer - dt);

    // 1) 채집 파티클 물리 업데이트
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 9.8 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.y += dt * 7;
      if (pt.life <= 0) {
        if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 1-B) 감정표현 신호 링 & '여기로!' 하늘 빛기둥 애니메이션 & 내 말풍선 화면 투영 위치 갱신
    for (let i = this.signalRings.length - 1; i >= 0; i--) {
      const sr = this.signalRings[i];
      sr.life -= dt;
      const p = 1 - Math.max(0, sr.life / sr.maxLife);
      const sc = 1.0 + p * 4.2;
      sr.mesh.scale.set(sc, sc, 1);
      if (sr.mat) sr.mat.opacity = Math.max(0, 0.9 * (1 - p));
      if (sr.life <= 0) {
        if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(sr.mesh);
        this.signalRings.splice(i, 1);
      }
    }
    for (let i = this.lightPillars.length - 1; i >= 0; i--) {
      const lp = this.lightPillars[i];
      lp.life -= dt;
      const elapsed = lp.maxLife - Math.max(0, lp.life);
      const riseT = Math.min(1, elapsed / 0.45);
      const easeRise = 1 - Math.pow(1 - riseT, 3);
      const fadeT = (lp.life < 1.15) ? Math.max(0, lp.life / 1.15) : 1.0;
      const pulse = 1.0 + Math.sin(elapsed * 5.2) * 0.12;
      if (lp.beamGroup) {
        lp.beamGroup.scale.set(pulse, 0.02 + 0.98 * easeRise, pulse);
      }
      if (lp.coreMat) lp.coreMat.opacity = 0.82 * fadeT;
      if (lp.auraMat) lp.auraMat.opacity = 0.36 * fadeT;
      if (lp.haloMat) lp.haloMat.opacity = 0.85 * fadeT;
      if (lp.haloRing) {
        const hSc = 1.0 + (elapsed % 1.2) * 0.45;
        lp.haloRing.scale.set(hSc, hSc, 1);
      }
      if (Array.isArray(lp.motes)) {
        lp.motes.forEach(mt => {
          const cyc = (mt.phase + elapsed * 0.55) % 1.0;
          const a = mt.angle + elapsed * 2.2;
          const rad = 0.42 + Math.sin(cyc * Math.PI) * 0.24;
          mt.mesh.position.set(Math.cos(a) * rad, cyc * 18.0 * easeRise + 0.4, Math.sin(a) * rad);
          mt.mesh.rotation.y += dt * 4.0;
          mt.mat.opacity = Math.sin(cyc * Math.PI) * 0.90 * fadeT;
        });
      }
      if (lp.life <= 0) {
        if (lp.group && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(lp.group);
        this.lightPillars.splice(i, 1);
      }
    }
    const localBub = document.getElementById('mp-local-bubble');
    if (this.localEmote && this.localEmote.timer > 0) {
      this.localEmote.timer -= dt;
      if (localBub && typeof camera !== 'undefined' && camera && typeof playerPos !== 'undefined' && playerPos) {
        const v = new THREE.Vector3(playerPos.x, playerPos.y + 2.55, playerPos.z);
        v.project(camera);
        if (v.z <= 1) {
          localBub.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
          localBub.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
          localBub.classList.remove('hidden');
        } else {
          localBub.classList.add('hidden');
        }
      }
      if (this.localEmote.timer <= 0 && localBub) localBub.classList.add('hidden');
    }

    // 2) 채집 노드(나무/외곽 바위) 재생성 & 흔들림 복구 + 온라인 마을 객체 프레임 업데이트 + 가장 가까운 인터랙션 대상 탐색
    if (v && typeof v.updateFrame === 'function') {
      v.updateFrame(dt, now);
    }

    const nodes = Array.isArray(window.miracleHarvestNodes) ? window.miracleHarvestNodes : [];
    const hasBuildsRemaining = v ? !v.areAllBuildsCompleted() : !this.mission.completed;
    let bestTarget = v ? v.findNearestActionTarget() : null;
    let bestEdgeDist = Infinity;

    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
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
        }
        continue;
      }
      if (!bestTarget && hasBuildsRemaining) {
        const d = Math.hypot(playerPos.x - nd.x, playerPos.z - nd.z);
        const hRad = nd.hitRadius || (nd.kind === 'stone' ? 1.5 : 0.6);
        const maxD = (nd.kind === 'stone')
          ? Math.max(2.35, hRad + 1.20)
          : Math.min(2.45, Math.max(1.95, hRad + 1.45));
        if (d < maxD) {
          const edgeDist = Math.max(0, d - hRad);
          if (edgeDist < bestEdgeDist) {
            bestEdgeDist = edgeDist;
            bestTarget = { kind: nd.kind, node: nd, dist: d };
          }
        }
      }
    }
    this.nearestTarget = bestTarget;
    this.updateHarvestButtonUI();

    // 3) 원격 접속 친구들 아바타 보간 & 타임아웃 정리 (여유 28초 타임아웃)
    const staleMs = 28000;
    let countChanged = false;
    this.remotePlayers.forEach((rp, pid) => {
      if (now - rp.lastSeen > staleMs) {
        if (rp.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(rp.mesh);
        if (rp.label) rp.label.remove();
        if (rp.bubble) rp.bubble.remove();
        this.remotePlayers.delete(pid);
        const obs = this._peerCloudObs.get(pid);
        if (obs) obs.expired = true;
        countChanged = true;
        return;
      }
      if (rp.mesh) {
        const prevX = rp.mesh.position.x, prevY = rp.mesh.position.y, prevZ = rp.mesh.position.z;
        rp.mesh.position.lerp(rp.targetPos, Math.min(1, dt * 8.0));
        rp.mesh.rotation.y = (typeof lerpAngle === 'function') ? lerpAngle(rp.mesh.rotation.y, rp.rotY, dt * 10.0) : rp.rotY;
        const spd = Math.hypot(rp.mesh.position.x - prevX, rp.mesh.position.z - prevZ) / Math.max(0.001, dt);
        const vy = (rp.mesh.position.y - prevY) / Math.max(0.001, dt);
        if (rp.climbing) {
          if (Math.abs(vy) > 0.08) rp._climbPhase = (rp._climbPhase || 0) + vy * dt * 2.35;
          const cs = Math.sin(rp._climbPhase || 0);
          const cc = Math.cos(rp._climbPhase || 0);
          const u = rp.mesh.userData || {};
          if (u.lArm) {
            u.lArm.rotation.x = -1.95 - cs * 0.58;
            u.lArm.rotation.z = -0.14;
            if (u.lElbow) u.lElbow.rotation.x = -0.72 + cs * 0.38;
          }
          if (u.rArm) {
            u.rArm.rotation.x = -1.95 + cs * 0.58;
            u.rArm.rotation.z = 0.14;
            if (u.rElbow) u.rElbow.rotation.x = -0.72 - cs * 0.38;
          }
          if (u.lLeg) {
            u.lLeg.rotation.x = -0.34 + cs * 0.44;
            if (u.lKnee) u.lKnee.rotation.x = 0.52 - cs * 0.48;
          }
          if (u.rLeg) {
            u.rLeg.rotation.x = -0.34 - cs * 0.44;
            if (u.rKnee) u.rKnee.rotation.x = 0.52 + cs * 0.48;
          }
          if (u.torsoPivot) {
            u.torsoPivot.rotation.set(0.10, -cs * 0.10, cc * 0.05);
          }
          if (u.head) {
            u.head.rotation.set(-0.16, cs * 0.06, 0);
          }
        } else if (rp.wateringFarm && typeof window.updateDiscipleSmoothPose === 'function') {
          window.updateDiscipleSmoothPose(rp.mesh, dt, now, 'water_farm', { skipBodyOffset: true });
        } else if (rp.chopping && typeof window.updateDiscipleSmoothPose === 'function') {
          window.updateDiscipleSmoothPose(rp.mesh, dt, now, 'chop', { skipBodyOffset: true });
        } else if (rp.drawingWater && typeof window.updateDiscipleSmoothPose === 'function') {
          window.updateDiscipleSmoothPose(rp.mesh, dt, now, 'draw_water', { skipBodyOffset: true });
        } else if (rp.petting && typeof window.updateDiscipleSmoothPose === 'function') {
          window.updateDiscipleSmoothPose(rp.mesh, dt, now, 'pet_sheep', { skipBodyOffset: true });
        } else if (rp.emoteTimer > 2.2 && typeof window.updateDiscipleSmoothPose === 'function') {
          window.updateDiscipleSmoothPose(rp.mesh, dt, now, this._mapEmoteTextToAnimKind(rp.emote), { skipBodyOffset: true });
        } else if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(rp.mesh, {
            speed: spd,
            isMoving: spd > 0.35,
            strideFactor: 1.45,
            legAmp: 0.64,
            armAmp: 0.56
          }, dt);
        } else {
          const u = rp.mesh.userData || {};
          const sw = spd > 0.4 ? Math.sin(now * 0.015) * 0.6 : 0;
          if (u.lLeg && u.rLeg) { u.lLeg.rotation.x = sw; u.rLeg.rotation.x = -sw; }
          if (u.lArm && u.rArm) {
            u.lArm.rotation.x = rp.chopping ? (-1.6 + Math.sin(now * 0.045) * 0.9) : (-sw * 0.55);
            u.rArm.rotation.x = sw * 0.55;
          }
        }
        if (rp.wateringJar) {
          const rpWatering = Boolean(rp.wateringFarm);
          rp.wateringJar.group.visible = rpWatering;
          if (typeof rp.wateringJar.setPouring === 'function') rp.wateringJar.setPouring(rpWatering, now);
          if (rpWatering && rp.mesh) {
            rp._waterDropAccum = (rp._waterDropAccum || 0) + dt;
            if (rp._waterDropAccum >= 0.075) {
              rp._waterDropAccum = 0;
              const fx = Math.sin(rp.mesh.rotation.y || 0);
              const fz = Math.cos(rp.mesh.rotation.y || 0);
              let ox = rp.mesh.position.x + fx * 0.55;
              let oy = rp.mesh.position.y + 1.15;
              let oz = rp.mesh.position.z + fz * 0.55;
              if (rp.wateringJar.tipNode && typeof rp.wateringJar.tipNode.getWorldPosition === 'function') {
                const tv = new THREE.Vector3();
                rp.wateringJar.tipNode.getWorldPosition(tv);
                ox = tv.x; oy = tv.y; oz = tv.z;
              }
              this.spawnFarmWaterDroplets(ox, oy, oz, fx, fz);
            }
          } else {
            rp._waterDropAccum = 0;
          }
        }
        if (rp.harvestBagProp && rp._appliedHarvestBag !== rp.harvestBag) {
          rp._appliedHarvestBag = rp.harvestBag;
          this._syncCharacterHarvestBagVisual(rp.harvestBagProp, rp.harvestBag || null);
        }
        if (rp.emoteTimer > 0) {
          rp.emoteTimer -= dt;
          if (rp.bubble && typeof camera !== 'undefined' && camera) {
            const bv = new THREE.Vector3(rp.mesh.position.x, rp.mesh.position.y + 2.75, rp.mesh.position.z);
            bv.project(camera);
            if (bv.z <= 1) {
              rp.bubble.style.left = `${(bv.x * 0.5 + 0.5) * window.innerWidth}px`;
              rp.bubble.style.top = `${(-bv.y * 0.5 + 0.5) * window.innerHeight}px`;
              rp.bubble.classList.remove('hidden');
            } else {
              rp.bubble.classList.add('hidden');
            }
          }
          if (rp.emoteTimer <= 0) {
            if (rp.label) rp.label.innerHTML = `🟢 ${rp.name}`;
            if (rp.bubble) rp.bubble.classList.add('hidden');
          }
        }
        if (rp.label && typeof updateWorldLabelPos === 'function') {
          const d = Math.hypot(playerPos.x - rp.mesh.position.x, playerPos.z - rp.mesh.position.z);
          updateWorldLabelPos(rp.label, new THREE.Vector3(rp.mesh.position.x, rp.mesh.position.y + 0.5, rp.mesh.position.z), d < 42);
        }
      }
    });
    if (countChanged) this.syncHUD();

    // 4) 내 위치·상태 주기적 송신 (BroadcastChannel 120ms + 독립 3채널 Firebase REST 동기화)
    this.syncTimer += dt;
    if (this.syncTimer >= 0.12) {
      this.syncTimer = 0;
      const myName = (typeof explorerDisplayName !== 'undefined' && explorerDisplayName) ? explorerDisplayName : (window.explorerName || '대원');
      const sel = window.selectedMiracleHeroPreset || { preset: 'hero', idx: 0 };
      this.broadcastMessage({
        type: 'state',
        peerId: this.peerId,
        name: myName,
        preset: sel.preset,
        idx: sel.idx,
        x: Number(playerPos.x.toFixed(2)),
        y: Number(playerPos.y.toFixed(2)),
        z: Number(playerPos.z.toFixed(2)),
        rotY: Number((typeof playerFacing !== 'undefined' ? playerFacing : 0).toFixed(2)),
        chopping: Boolean(typeof playerChopAnimTimer !== 'undefined' && playerChopAnimTimer > 0),
        petting: Boolean(this._localPetTimer > 0),
        drawingWater: Boolean(this._localDrawWaterTimer > 0),
        wateringFarm: Boolean(this._localWaterFarmTimer > 0),
        climbing: Boolean(typeof window !== 'undefined' && window.__ep4LadderState),
        harvestBag: activeHarvestGood,
        leadingSheepIds: (v && Array.isArray(v.localLeadingSheepIds)) ? v.localLeadingSheepIds.slice(0, 6) : []
      });
    }

    if (window.MP_FIREBASE_DB_URL && typeof fetch === 'function') {
      this._myStatePushTimer += dt;
      if (this._myStatePushTimer >= 0.50) {
        this._myStatePushTimer = 0;
        this.pushMyPlayerStateToFirebase(false);
      }
      this._playersPollTimer += dt;
      if (this._playersPollTimer >= 0.55) {
        this._playersPollTimer = 0;
        this.pollPlayersFromFirebase();
      }
      this._villageSyncTimer += dt;
      if (this._villageSyncTimer >= 3.0) {
        this._villageSyncTimer = 0;
        this.pollVillageFromFirebase();
      }
    }
  },

  async _fetchWithTimeout(url, options = {}, timeoutMs = 5500) {
    if (typeof fetch !== 'function') return null;
    if (typeof AbortController === 'undefined') {
      return fetch(url, options);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      try { ctrl.abort(); } catch (e) {}
    }, timeoutMs);
    try {
      return await fetch(url, Object.assign({}, options, { signal: ctrl.signal }));
    } finally {
      clearTimeout(timer);
    }
  },

  _updateServerTimeOffsetFromHeader(res) {
    try {
      const hdr = res && res.headers && typeof res.headers.get === 'function' ? res.headers.get('Date') : null;
      if (!hdr) return;
      const srvMs = Date.parse(hdr);
      if (Number.isFinite(srvMs)) {
        this._serverTimeOffsetMs = srvMs - Date.now();
        this._hasServerTimeOffset = true;
      }
    } catch (e) {}
  },

  _updateServerTimeOffsetFromServerTs(serverTs) {
    if (typeof serverTs === 'number' && Number.isFinite(serverTs) && serverTs > 1000000000000) {
      this._serverTimeOffsetMs = serverTs - Date.now();
      this._hasServerTimeOffset = true;
    }
  },

  async pushMyPlayerStateToFirebase(force = false) {
    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (!base || !this.active || typeof fetch !== 'function') return false;
    if (this._myStatePushInFlight) return false;
    this._myStatePushInFlight = true;
    try {
      const roomKey = encodeURIComponent(this.roomId);
      const myName = (typeof explorerDisplayName !== 'undefined' && explorerDisplayName) ? explorerDisplayName : (window.explorerName || '대원');
      const sel = window.selectedMiracleHeroPreset || { preset: 'hero', idx: 0 };
      this._syncSeq = (this._syncSeq || 0) + 1;
      const payload = {
        name: myName,
        preset: sel.preset,
        idx: sel.idx,
        x: Number((typeof playerPos !== 'undefined' && playerPos ? playerPos.x : 0).toFixed(2)),
        y: Number((typeof playerPos !== 'undefined' && playerPos ? playerPos.y : 0).toFixed(2)),
        z: Number((typeof playerPos !== 'undefined' && playerPos ? playerPos.z : 0).toFixed(2)),
        rotY: Number((typeof playerFacing !== 'undefined' ? playerFacing : 0).toFixed(2)),
        chopping: Boolean(typeof playerChopAnimTimer !== 'undefined' && playerChopAnimTimer > 0),
        petting: Boolean(this._localPetTimer > 0),
        drawingWater: Boolean(this._localDrawWaterTimer > 0),
        wateringFarm: Boolean(this._localWaterFarmTimer > 0),
        climbing: Boolean(typeof window !== 'undefined' && window.__ep4LadderState),
        harvestBag: (typeof window !== 'undefined' && window.__ep4PlayerHarvestBag) ? window.__ep4PlayerHarvestBag : '',
        leadingSheepIds: (window.MiracleMpVillage && Array.isArray(window.MiracleMpVillage.localLeadingSheepIds)) ? window.MiracleMpVillage.localLeadingSheepIds.slice(0, 6) : [],
        lastEmote: (this.localEmote && this.localEmote.at) ? { text: this.localEmote.text, at: this.localEmote.at } : null,
        seq: this._syncSeq,
        clientTs: Date.now(),
        ts: { '.sv': 'timestamp' }
      };
      const res = await this._fetchWithTimeout(`${base}/mp_rooms/${roomKey}/players/${this.peerId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, force ? 6500 : 5000);
      if (res && res.ok) {
        this._updateServerTimeOffsetFromHeader(res);
        try {
          const saved = await res.json();
          if (saved && typeof saved.ts === 'number') {
            this._updateServerTimeOffsetFromServerTs(saved.ts);
          }
        } catch (e) {}
        return true;
      }
      return false;
    } catch (e) {
      return false;
    } finally {
      this._myStatePushInFlight = false;
    }
  },

  async pollPlayersFromFirebase() {
    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (!base || !this.active || typeof fetch !== 'function') return false;
    if (this._playersPollInFlight) return false;
    this._playersPollInFlight = true;
    try {
      const roomKey = encodeURIComponent(this.roomId);
      const res = await this._fetchWithTimeout(`${base}/mp_rooms/${roomKey}/players.json`, {}, 5500);
      if (!res || !res.ok) return false;
      this._updateServerTimeOffsetFromHeader(res);
      const playersObj = await res.json();
      if (!this.active) return false;
      const liveMap = (playersObj && typeof playersObj === 'object') ? playersObj : {};

      const serverNow = this._hasServerTimeOffset ? (Date.now() + this._serverTimeOffsetMs) : null;
      Object.keys(liveMap).forEach(pid => {
        const p = liveMap[pid];
        if (!p || typeof p !== 'object' || pid === this.peerId) return;

        const leadKey = Array.isArray(p.leadingSheepIds) ? p.leadingSheepIds.join(',') : '';
        const posKey = `${p.x}|${p.y}|${p.z}|${p.rotY}|${p.chopping ? 1 : 0}|${p.petting ? 1 : 0}|${p.drawingWater ? 1 : 0}|${p.wateringFarm ? 1 : 0}|${leadKey}|${p.lastEmote ? p.lastEmote.at : 0}`;
        const obs = this._peerCloudObs.get(pid);
        const wasExpired = Boolean(obs && obs.expired);
        const changed = Boolean(obs && (
          (p.seq !== undefined && p.seq !== obs.lastSeq) ||
          (typeof p.ts === 'number' && p.ts !== obs.lastTs) ||
          posKey !== obs.lastPosKey
        ));
        this._peerCloudObs.set(pid, {
          lastSeq: p.seq,
          lastTs: p.ts,
          lastPosKey: posKey,
          missingPolls: 0,
          expired: wasExpired && !changed
        });

        let freshByServerClock = false;
        if (typeof p.ts === 'number') {
          if (serverNow !== null) {
            freshByServerClock = Math.abs(serverNow - p.ts) <= 24000;
          } else {
            freshByServerClock = Math.abs(Date.now() - p.ts) <= 22000;
          }
        }

        // 기기 시계가 틀려도 seq/posKey가 갱신되면 즉시 생존 판정; 한번 만료된 미갱신 좀비는 재소환 차단
        if (changed || (!wasExpired && freshByServerClock)) {
          if (this.remotePlayers.has(pid) && !changed) {
            // 기존 피어가 이미 존재하고 직전 폴링과 완전히 동일하다면 lastSeen 강제 연장 없이 위치만 반영
            return;
          }
          this.handleIncomingMessage(Object.assign({
            type: 'state',
            peerId: pid,
            roomId: this.roomId,
            fromCloud: true
          }, p));
        }
      });

      // 명시적 퇴장(DELETE)으로 사라진 클라우드 피어는 2회 연속 부재 시 즉시 정리
      let removedAny = false;
      const toRemove = [];
      this.remotePlayers.forEach((rp, pid) => {
        if (rp.fromCloud && !(pid in liveMap)) {
          const obs = this._peerCloudObs.get(pid) || { missingPolls: 0 };
          obs.missingPolls = (obs.missingPolls || 0) + 1;
          this._peerCloudObs.set(pid, obs);
          if (obs.missingPolls >= 2) {
            toRemove.push(pid);
          }
        }
      });
      toRemove.forEach(pid => {
        const rp = this.remotePlayers.get(pid);
        if (rp) {
          if (rp.mesh && typeof worldGroup !== 'undefined' && worldGroup) worldGroup.remove(rp.mesh);
          if (rp.label) rp.label.remove();
          if (rp.bubble) rp.bubble.remove();
          this.remotePlayers.delete(pid);
          this._peerCloudObs.delete(pid);
          removedAny = true;
        }
      });
      if (removedAny) this.syncHUD();
      return true;
    } catch (e) {
      return false;
    } finally {
      this._playersPollInFlight = false;
    }
  },

  async pollVillageFromFirebase() {
    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (!base || !this.active || typeof fetch !== 'function') return false;
    if (this._villageSyncInFlight) return false;
    this._villageSyncInFlight = true;
    try {
      const roomKey = encodeURIComponent(this.roomId);
      const v = window.MiracleMpVillage;
      const res = await this._fetchWithTimeout(`${base}/mp_rooms/${roomKey}.json`, {}, 6500);
      const data = res && res.ok ? await res.json() : null;
      if (data && v && typeof v.applyRoomSnapshot === 'function') {
        v.applyRoomSnapshot(data, { fromCloud: true });
      } else if (v) {
        v.firebaseHydrated = true;
      }
      if (data && data.mission) {
        this.handleIncomingMessage(Object.assign({ type: 'mission_sync', peerId: 'relay', roomId: this.roomId, fromCloud: true }, data.mission));
      }
      if (v && v.firebaseHydrated && v.contribDirty) {
        await v.syncMyContribToCloud();
      }
      return true;
    } catch (e) {
      return false;
    } finally {
      this._villageSyncInFlight = false;
    }
  },

  deleteMyPlayerFromFirebase(useKeepalive = false) {
    const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
    if (!base || typeof fetch !== 'function') return;
    try {
      const roomKey = encodeURIComponent(this.roomId);
      fetch(`${base}/mp_rooms/${roomKey}/players/${this.peerId}.json`, {
        method: 'DELETE',
        keepalive: Boolean(useKeepalive)
      }).catch(() => {});
    } catch (e) {}
  },

  async syncWithFirebaseRelay() {
    await Promise.all([
      this.pushMyPlayerStateToFirebase(true),
      this.pollPlayersFromFirebase()
    ]);
  }
};
window.MiracleMultiplayer = MiracleMultiplayer;
window.onMiracleClubLogoLoaded = function (clubKey) {
  MiracleMultiplayer.refreshPortraitForClubKey(clubKey);
};

// PC 키보드 [E] / [F] 키로 채집·건축 즉시 실행 지원
window.positionMultiplayerRightHud = function () {
  MiracleMultiplayer.positionRightHud();
};

if (!window.__miracleMpKeyBound) {
  window.__miracleMpKeyBound = true;
  window.addEventListener('keydown', (e) => {
    if (!MiracleMultiplayer.active) return;
    if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      e.preventDefault();
      MiracleMultiplayer.performContextAction();
    }
  });
}

// 오프닝 화면 [🤝 친구와 함께하기] 버튼 클릭 핸들러 (이름/생일 검증 + 에피소드 4 완료 해금 검사!)
let _lastMpTap = 0;
window.safeOpenMultiplayerEntry = async function () {
  const now = Date.now();
  if (now - _lastMpTap < 250) return;
  _lastMpTap = now;

  const inputEl = document.getElementById('opening-name-input');
  const birthEl = document.getElementById('opening-birth-input');
  const warnEl = document.getElementById('opening-input-warn');
  const rawName = inputEl ? inputEl.value.trim() : '';
  const rawBirth = birthEl ? birthEl.value.replace(/[^0-9]/g, '').trim() : '';

  if (!rawName || rawBirth.length !== 4) {
    if (warnEl) {
      warnEl.classList.remove('hidden');
      warnEl.textContent = !rawName
        ? '⚠️ 탐험 대원 이름을 입력해 주세요!'
        : '⚠️ 생일 4자리 숫자(예: 0504)를 정확히 입력해 주세요!';
    }
    if (typeof playSfx === 'function') playSfx('wrong');
    if (typeof showToast === 'function') {
      showToast(!rawName ? '⚠️ 탐험 대원 이름을 입력해 주세요!' : '⚠️ 생일 4자리(예: 0504)를 입력해 주세요!');
    }
    return;
  }

  if (warnEl) warnEl.classList.add('hidden');
  if (typeof explorerDisplayName !== 'undefined') explorerDisplayName = rawName;
  if (typeof explorerBirth !== 'undefined') explorerBirth = rawBirth;
  window.explorerName = `${rawName}(${rawBirth})`;
  if (typeof explorerName !== 'undefined') explorerName = window.explorerName;

  if (typeof loadLocalPlayerProgress === 'function') loadLocalPlayerProgress(window.explorerName);
  if (typeof loadMiracleNotebookProgress === 'function') loadMiracleNotebookProgress();

  // 구글 시트 기록도 조회해 에피소드 4 완료 여부 최신 동기화
  if (!MiracleMultiplayer.isUnlocked() && typeof syncPlayerProgressFromSheet === 'function') {
    try { await syncPlayerProgressFromSheet(); } catch (e) {}
  }

  if (!MiracleMultiplayer.isUnlocked()) {
    if (warnEl) {
      warnEl.classList.remove('hidden');
      warnEl.textContent = "🔒 '친구와 함께하기'는 에피소드 4(예수님의 기적)까지 모두 완료해야 열려요!";
    }
    if (typeof playSfx === 'function') playSfx('wrong');
    if (typeof showToast === 'function') {
      showToast("🔒 '친구와 함께하기'는 에피소드 4까지 완료해야 입장할 수 있어요! 먼저 탐험을 완주해 주세요!");
    }
    return;
  }

  if (typeof requestGameFullscreen === 'function') requestGameFullscreen();
  if (typeof playSfx === 'function') playSfx('rescue');
  MiracleMultiplayer.openEntryModal();
};
