// =========================================================================
// [ep2_exodus_hidden.js] 에피소드 2 숨겨진 스테이지 : 모세, 부르심을 받다
// - 에피소드 1 숨겨진 스테이지·에피소드 4와 동일한 소프트 로우 폴리곤(Soft Low-Poly) 무광 클레이 스타일
// - 단일 연속 스테이지 안에 3개 시대 구역을 매끄럽게 연결 (안 A: 직접 역할 체험)
//   * PART 1. 강물 위의 아기 (출애굽기 2:1~10) — 어린 미리암 (갈대 은신·갈대상자 보호·공주 발견)
//   * PART 2. 이집트 왕궁의 모세 (출애굽기 2:11~15) — 왕자 모세 (왕궁 탐험·선택·비폭력 서사·미디안 추격 탈출)
//   * PART 3. 불타는 떨기나무 (출애굽기 3:1~12) — 목자 모세 (양 인도·BGM 페이드아웃·빛과 음성 임재·신발 벗기)
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep2_exodus_hidden = '1.4.0';

window.HIDDEN_STAGE_META = window.HIDDEN_STAGE_META || {};
window.HIDDEN_STAGE_META.exodus = {
  key: 'exodus_hidden',
  parentEp: 'exodus',
  title: '모세, 부르심을 받다',
  shortLabel: '모세, 부르심을 받다',
  mapButtonLabel: '숨겨진 스테이지: 모세, 부르심을 받다',
  icon: '🔥'
};

window.HIDDEN_STAGE_LAUNCHERS = window.HIDDEN_STAGE_LAUNCHERS || {};
window.HIDDEN_STAGE_LAUNCHERS.exodus = function () {
  if (typeof window.startExodusHiddenStage === 'function') {
    window.startExodusHiddenStage();
  }
};

window.exodusHiddenCutsceneActive = false;

(function () {
  const EXODUS_HIDDEN_SCRIPTURE = {
    1: {
      title: '에피소드 2 숨겨진 스테이지 : 모세, 부르심을 받다',
      desc: '하나님은 모세가 태어나기 전부터 그를 지키셨고, 오랜 시간을 준비시켜 마침내 사명을 맡기셨어요.',
      verse: '"내가 반드시 너와 함께 있으리라" (출애굽기 3:12)',
      btnText: '🌍 월드맵으로 돌아가기 ▶'
    }
  };

  const BUSH_POS = { x: 0, y: 7.8, z: -31.5 };
  const P1_BOUNDS = { minX: -1.4, maxX: 20.5, minZ: -29.5, maxZ: 31.5 };
  const P1_RIVER_WATER_Y = -0.05;
  const P1_START_POS = { x: 8.4, z: 27.6 };
  const P1_BASKET_START_Z = 22.0;
  const P1_GUARD_SIGHT_RANGE = 6.2;
  const P1_GUARD_SIGHT_HALF_ANGLE = 0.72;
  const P2_BOUNDS = { minX: -35.0, maxX: 35.0, minZ: -54.0, maxZ: 90.0 };
  const P2_BALCONY_Y = 5.2;
  const P2_START_POS = { x: 0.0, y: P2_BALCONY_Y, z: -18.0 };
  const P2_NIGHT_START_POS = { x: -11.8, z: -47.4 };
  const P2_NIGHT_CHECKPOINT_POS = { x: 0.0, z: 22.8 };
  const P2_ESCAPE_ARCH_Z = 86.0;
  const P2_GUARD_SIGHT_RANGE = 9.8;
  const P2_GUARD_SIGHT_HALF_ANGLE = 0.68;
  const P2_BUSH_HIDE_MAX_SEC = 4.5;
  const P2_BUSH_COOLDOWN_SEC = 2.5;
  const P3_BOUNDS = { minX: -19.5, maxX: 19.5, minZ: -36.5, maxZ: 34.5 };

  // -----------------------------------------------------------------------
  // 1. 공용 수학 · 타이머 · 비캐시 무광 클레이 헬퍼
  // -----------------------------------------------------------------------
  let hs = null;
  let pendingTimers = [];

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
      if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'exodus_hidden') return;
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

  // 비캐시 무광 클레이 재질 (EP4 캐시 재질을 오염시키지 않음)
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

  function addCylinder(parent, rTop, rBot, h, segs, hexColor, x, y, z, rx = 0, ry = 0, rz = 0, opts = {}) {
    const m = makeClayPart(new THREE.CylinderGeometry(rTop, rBot, h, segs), hexColor, x, y, z, opts);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function addBox(parent, w, h, d, hexColor, x, y, z, rx = 0, ry = 0, rz = 0, opts = {}) {
    const m = makeClayPart(new THREE.BoxGeometry(w, h, d), hexColor, x, y, z, opts);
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
    div._baseLabelClass = div.className;
    div._actionActive = false;
    div._actionRunFn = null;
    div.addEventListener('pointerdown', (e) => {
      if (!div._actionActive || typeof div._actionRunFn !== 'function') return;
      if (window.exodusHiddenCutsceneActive) return;
      if (typeof isAnyOverlayModalBlockingControls === 'function' && isAnyOverlayModalBlockingControls()) return;
      if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
      e.preventDefault();
      e.stopPropagation();
      div._actionRunFn();
    });
    cont.appendChild(div);
    return div;
  }

  function setWorldLabelActionState(lbl, active, inactiveHtml, inactiveCls, activeHtml, activeCls, runFn) {
    if (!lbl) return;
    const want = Boolean(active);
    lbl._actionRunFn = want ? runFn : null;
    if (lbl._actionActive === want && lbl._lastActionHtml === (want ? activeHtml : inactiveHtml)) return;
    lbl._actionActive = want;
    lbl._lastActionHtml = want ? activeHtml : inactiveHtml;
    const baseCls = 'world-label px-2 py-0.5 rounded-full font-jua whitespace-nowrap transition-transform';
    if (want) {
      lbl.className = `${baseCls} text-xs shadow-xl scale-110 ring-2 ring-white animate-pulse ${activeCls}`;
      lbl.innerHTML = activeHtml;
      lbl.style.pointerEvents = 'auto';
      lbl.style.cursor = 'pointer';
    } else {
      lbl.className = `${baseCls} text-[11px] shadow-md ${inactiveCls}`;
      lbl.innerHTML = inactiveHtml;
      lbl.style.pointerEvents = 'none';
      lbl.style.cursor = '';
    }
  }

  function hideWorldLabel(el) {
    if (!el) return;
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    el.style.cursor = '';
    el._actionActive = false;
    el._actionRunFn = null;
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

  function setWhiteFadeOverlay(opacity) {
    const wf = document.getElementById('white-fade');
    if (wf) wf.style.opacity = String(opacity);
  }

  function flashDamageOverlay(opacity = 0.58, durationMs = 280) {
    const df = document.getElementById('damage-flash');
    if (!df) return;
    df.style.opacity = String(opacity);
    scheduleHiddenTimer(() => {
      const dfEnd = document.getElementById('damage-flash');
      if (dfEnd) dfEnd.style.opacity = '0';
    }, durationMs);
  }

  function ensureExodusActionBanner() {
    let btn = document.getElementById('exodus-action-banner');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'exodus-action-banner';
      btn.type = 'button';
      btn.className = 'hidden fixed left-1/2 -translate-x-1/2 z-[26] pointer-events-auto ingame-touch mc-btn px-4 py-2 rounded-2xl border-2 border-white/95 shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-95';
      btn.style.maxWidth = 'min(72vw, 310px)';
      btn.innerHTML = '<span id="exodus-action-banner-sub" class="text-[10px] sm:text-[11px] font-bold opacity-90 leading-none pointer-events-none"></span><span id="exodus-action-banner-main" class="font-jua text-sm sm:text-base leading-tight whitespace-nowrap pointer-events-none"></span>';
      btn.addEventListener('pointerdown', (e) => {
        if (window.exodusHiddenCutsceneActive) return;
        if (typeof isAnyOverlayModalBlockingControls === 'function' && isAnyOverlayModalBlockingControls()) return;
        if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
        e.preventDefault();
        e.stopPropagation();
        if (typeof triggerContextAction === 'function') triggerContextAction();
      });
      document.body.appendChild(btn);
    }
    return btn;
  }

  function hideExodusActionBanner() {
    const btn = document.getElementById('exodus-action-banner');
    if (btn) btn.classList.add('hidden');
  }

  function showExodusActionBanner(subTag, mainLabel, targetObj, runFn, theme = 'amber') {
    if (typeof targetObject !== 'undefined') {
      targetObject = Object.assign({ type: 'exodus_hidden', triggered: false, _runAction: runFn }, targetObj || {});
    }
    const ctxBtn = document.getElementById('context-action-btn');
    if (ctxBtn) ctxBtn.classList.add('hidden');
    const btn = ensureExodusActionBanner();
    if (!btn) return;
    const subEl = document.getElementById('exodus-action-banner-sub');
    const mainEl = document.getElementById('exodus-action-banner-main');
    if (subEl) subEl.textContent = subTag || '';
    if (mainEl) mainEl.textContent = mainLabel || '';
    btn.classList.remove(
      'hidden',
      'bg-amber-400', 'text-slate-950', 'ring-amber-200',
      'bg-emerald-400', 'ring-emerald-200',
      'bg-sky-400', 'ring-sky-200',
      'ring-4', 'animate-pulse'
    );
    if (theme === 'emerald') {
      btn.classList.add('bg-emerald-400', 'text-slate-950', 'ring-4', 'ring-emerald-200', 'animate-pulse');
    } else if (theme === 'sky') {
      btn.classList.add('bg-sky-400', 'text-slate-950', 'ring-4', 'ring-sky-200', 'animate-pulse');
    } else {
      btn.classList.add('bg-amber-400', 'text-slate-950', 'ring-4', 'ring-amber-200', 'animate-pulse');
    }
    const camBar = document.getElementById('cam-bottom-bar');
    if (camBar && camBar.style.display !== 'none') {
      const rect = camBar.getBoundingClientRect();
      if (rect.height > 0) {
        btn.style.bottom = `${Math.max(66, Math.round(window.innerHeight - rect.top + 10))}px`;
        return;
      }
    }
    btn.style.bottom = 'max(4.15rem, calc(env(safe-area-inset-bottom, 0px) + 3.85rem))';
  }

  function hideContextActionButton() {
    const btn = document.getElementById('context-action-btn');
    if (btn) btn.classList.add('hidden');
    hideExodusActionBanner();
  }

  function showContextActionButton(label, targetObj, runFn, accentClass = 'bg-emerald-400') {
    hideExodusActionBanner();
    if (typeof targetObject !== 'undefined') {
      targetObject = Object.assign({ type: 'exodus_hidden', triggered: false, _runAction: runFn }, targetObj || {});
    }
    const btn = document.getElementById('context-action-btn');
    if (!btn) return;
    btn.textContent = label;
    btn.classList.remove('hidden', 'bg-emerald-400', 'bg-amber-400', 'bg-sky-400', 'bg-rose-400');
    btn.classList.add(accentClass);
  }

  function isExodusHiddenPart1CrouchModeActive() {
    return Boolean(
      typeof currentEpisode !== 'undefined' &&
      currentEpisode === 'exodus_hidden' &&
      hs &&
      hs.activePart === 1 &&
      !window.exodusHiddenCutsceneActive &&
      (hs.phase === 'p1_find_basket' || hs.phase === 'p1_escort_basket')
    );
  }
  window.isExodusHiddenPart1CrouchModeActive = isExodusHiddenPart1CrouchModeActive;

  function toggleExodusHiddenCrouch() {
    if (!isExodusHiddenPart1CrouchModeActive()) return;
    if (typeof isAnyOverlayModalBlockingControls === 'function' && isAnyOverlayModalBlockingControls()) return;
    if (typeof window.isMissionGuideBubbleBlockingAction === 'function' && window.isMissionGuideBubbleBlockingAction()) return;
    if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
    hs.p1Crouching = !hs.p1Crouching;
    playSfx('switch');
    updateExodusCrouchButtonUI();
    updateExodusHiddenHudUI();
  }

  window.handleExodusHiddenPart1SpaceKey = function (isRepeat = false) {
    if (!isExodusHiddenPart1CrouchModeActive()) return false;
    if (!isRepeat) {
      toggleExodusHiddenCrouch();
    }
    return true;
  };

  function ensureExodusCrouchButton() {
    let btn = document.getElementById('exodus-crouch-btn');
    if (!btn) {
      const jumpBtn = document.getElementById('jump-action-btn');
      const actionZone = document.getElementById('action-zone');
      if (jumpBtn && actionZone) {
        btn = document.createElement('button');
        btn.id = 'exodus-crouch-btn';
        btn.type = 'button';
        btn.className = 'hidden relative z-[1] translucent-control-btn ingame-touch pointer-events-auto mc-btn w-20 h-20 rounded-full bg-sky-500/55 hover:bg-sky-400/70 border-white/75 text-slate-950/90 font-jua text-sm flex flex-col items-center justify-center transition-all';
        btn.innerHTML = '<span id="exodus-crouch-icon" class="text-xl leading-none pointer-events-none">🙇</span><span id="exodus-crouch-label" class="pointer-events-none whitespace-nowrap">숙이기</span>';
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleExodusHiddenCrouch();
        });
        actionZone.insertBefore(btn, jumpBtn.nextSibling);
      }
    }
    if (typeof window !== 'undefined' && !window.__exodusHiddenCrouchKeyBound) {
      window.__exodusHiddenCrouchKeyBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'exodus_hidden') return;
        if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          toggleExodusHiddenCrouch();
        }
      });
    }
    return btn;
  }

  function updateExodusCrouchButtonUI() {
    const btn = ensureExodusCrouchButton();
    const jumpBtn = document.getElementById('jump-action-btn');
    const show = isExodusHiddenPart1CrouchModeActive();
    if (btn) btn.classList.toggle('hidden', !show);
    if (jumpBtn) jumpBtn.classList.toggle('hidden', show);
    if (!btn || !show) return;
    const iconEl = document.getElementById('exodus-crouch-icon');
    const lblEl = document.getElementById('exodus-crouch-label');
    btn.classList.remove(
      'bg-sky-500/55', 'hover:bg-sky-400/70', 'text-slate-950/90', 'border-white/75',
      'bg-emerald-500/85', 'border-2', 'border-emerald-200', 'ring-4', 'ring-emerald-300/60',
      'bg-teal-500/80', 'border-amber-200', 'ring-2', 'ring-amber-200/70',
      'ring-emerald-300', 'animate-pulse', 'text-white'
    );
    if (hs.p1Crouching && hs.p1HiddenInReeds) {
      btn.classList.add('bg-emerald-500/85', 'border-2', 'border-emerald-200', 'ring-4', 'ring-emerald-300/60', 'text-white');
      if (iconEl) iconEl.textContent = '🌿';
      if (lblEl) lblEl.textContent = '숨는 중';
    } else if (hs.p1Crouching) {
      btn.classList.add('bg-teal-500/80', 'border-2', 'border-amber-200', 'ring-2', 'ring-amber-200/70', 'text-white');
      if (iconEl) iconEl.textContent = '🙇';
      if (lblEl) lblEl.textContent = '일어서기';
    } else {
      btn.classList.add('bg-sky-500/55', 'hover:bg-sky-400/70', 'border-white/75', 'text-slate-950/90');
      if (hs.p1InReedZone) btn.classList.add('ring-2', 'ring-emerald-300', 'animate-pulse');
      if (iconEl) iconEl.textContent = '🙇';
      if (lblEl) lblEl.textContent = '숙이기';
    }
  }

  // -----------------------------------------------------------------------
  // 2. 파트별 지형 고도 함수 & 다면체 지형 빌더
  // -----------------------------------------------------------------------
  function getPart1Height(x, z) {
    let h = 0;
    const riverCenter = -8.0;
    const distR = Math.abs(x - riverCenter);
    // 나일강 수로 (x = -13 .. -1.8)
    if (x < 0.8 && x > -16.0) {
      if (distR < 8.0) {
        h = -0.82 * smoothstep(8.0, 4.2, distR);
      }
    }
    // 동쪽 강변 완만한 경사
    if (x >= 0.8) {
      const bankT = smoothstep(0.8, 12.0, x);
      h = bankT * 1.15;
      if (x > 22.0) {
        h += smoothstep(22.0, 40.0, x) * 6.5;
      }
    }
    // 서쪽 건너편 사막 언덕
    if (x <= -16.0) {
      h = smoothstep(-16.0, -34.0, x) * 3.8;
    }
    // 북/남 외곽 완만한 언덕 (나일강 수로는 막지 않고 양쪽 강둑 바깥만 완만히 높임)
    if (Math.abs(z) > 38.0) {
      const bankMask = smoothstep(7.2, 11.5, distR);
      h += smoothstep(38.0, 66.0, Math.abs(z)) * 3.8 * bankMask;
    }
    return h;
  }

  function getPart2Height(x, z) {
    let h = 0;
    const halfW = (z > 56) ? 24.0 : 37.5;
    if (Math.abs(x) > halfW) {
      h += smoothstep(halfW, halfW + 22.0, Math.abs(x)) * (z > 56 ? 9.5 : 7.5);
    }
    if (z < -58.0) {
      h += smoothstep(-58.0, -78.0, z) * 8.0;
    }
    if (z > 94.0) {
      h += smoothstep(94.0, 114.0, z) * 5.0;
    }
    return h;
  }

  function getPart3TrailCenterX(z) {
    if (z > 16) return Math.sin((z - 16) * 0.08) * 2.5;
    if (z < -22) return 0;
    const t = smoothstep(16, -22, z);
    return Math.sin(t * Math.PI * 1.5) * 4.2 * (1 - smoothstep(-12, -22, z));
  }

  function getPart3Height(x, z) {
    let h = 0;
    // 남쪽 미디안 목초지 -> 호렙산 기슭 -> 떨기나무 성소 평지(y = 7.8)
    if (z >= 14) {
      h = 0.85 * (1 - smoothstep(14, 34, z));
      h += Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.25 * smoothstep(3, 14, Math.abs(x));
    } else if (z > -23) {
      const climbT = smoothstep(14, -23, z);
      h = 0.85 + climbT * (BUSH_POS.y - 0.85);
      // 완만한 오솔길 주변을 제외한 옆면 언덕 굴곡
      const trailDist = Math.abs(x - getPart3TrailCenterX(z));
      if (trailDist > 4.2) {
        h += smoothstep(4.2, 16.0, trailDist) * (1.2 + Math.sin(z * 0.18 + x * 0.1) * 0.45);
      }
    } else {
      // 호렙산 떨기나무 성소 평지
      h = BUSH_POS.y;
      const distSanctuary = Math.hypot(x, z - BUSH_POS.z);
      if (distSanctuary > 10.5) {
        h += smoothstep(10.5, 24.0, distSanctuary) * 7.5;
      }
    }
    // 좌·우·남 외곽 붉은 바위 능선
    if (Math.abs(x) > 19.5) {
      h += smoothstep(19.5, 36.0, Math.abs(x)) * 9.5;
    }
    if (z > 35.0) {
      h += smoothstep(35.0, 50.0, z) * 6.0;
    }
    // 떨기나무 뒤편 호렙산 봉우리 실루엣
    if (z < -37.0) {
      h += smoothstep(-37.0, -56.0, z) * 14.5;
    }
    return h;
  }

  function getExodusHiddenGroundHeight(x, z) {
    const part = hs ? hs.activePart : 1;
    if (part === 2) return getPart2Height(x, z);
    if (part === 3) return getPart3Height(x, z);
    return getPart1Height(x, z);
  }
  window.getExodusHiddenGroundHeight = getExodusHiddenGroundHeight;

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
      const jitter = 0.955 + (((Math.floor(i / 3) * 23 + Math.round(cx * 7 + cz * 13)) & 15) / 15) * 0.085;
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
  // 3. 구역 전환 전용 로컬 리소스 정리 (절대 core.js의 clearWorld() 호출 금지!)
  // -----------------------------------------------------------------------
  let partWaterMeshes = [];
  let partRipples = [];
  let partWaterDroplets = [];
  let partWaterRipples = [];
  let miriamWadeState = { inWater: false, stepTimer: 0, idleRippleTimer: 0, lastX: 0, lastZ: 0, initialized: false };

  function playExodusWaterSfx(kind) {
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

  function clearMiriamWaterSplashEffects() {
    for (let i = 0; i < partWaterDroplets.length; i++) {
      const d = partWaterDroplets[i];
      if (d && d.mesh) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        if (d.mesh.geometry) d.mesh.geometry.dispose();
        if (d.mesh.material) d.mesh.material.dispose();
      }
    }
    for (let i = 0; i < partWaterRipples.length; i++) {
      const r = partWaterRipples[i];
      if (r && r.mesh) {
        if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
        if (r.mesh.geometry) r.mesh.geometry.dispose();
      }
      if (r && r.mat) r.mat.dispose();
    }
    partWaterDroplets = [];
    partWaterRipples = [];
    miriamWadeState = { inWater: false, stepTimer: 0, idleRippleTimer: 0, lastX: 0, lastZ: 0, initialized: false };
  }

  function spawnMiriamWaterSplash(wx, wz, intensity = 1.0) {
    if (typeof worldGroup === 'undefined' || !worldGroup) return;
    const dropCount = Math.max(4, Math.round(5 + 9 * intensity));
    for (let i = 0; i < dropCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 1.8) * intensity;
      const dMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.065 + Math.random() * 0.055, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe0f2fe : 0xbae6fd, transparent: true, opacity: 0.90 })
      );
      dMesh.position.set(wx + Math.cos(ang) * 0.14, P1_RIVER_WATER_Y + 0.08, wz + Math.sin(ang) * 0.14);
      dMesh.userData._noWallFade = true;
      worldGroup.add(dMesh);
      partWaterDroplets.push({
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
      rMesh.position.set(wx, P1_RIVER_WATER_Y + 0.05, wz);
      rMesh.userData._noWallFade = true;
      worldGroup.add(rMesh);
      partWaterRipples.push({ mesh: rMesh, mat: rMat, age: -r * 0.14, maxAge: 0.78, maxScale: 3.0 + intensity * 2.4 });
    }
  }

  function updateMiriamWaterInteraction(dt) {
    for (let i = partWaterDroplets.length - 1; i >= 0; i--) {
      const d = partWaterDroplets[i];
      d.life -= dt;
      d.vy -= 9.2 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.y += dt * 5;
      if (d.life <= 0 || d.mesh.position.y < P1_RIVER_WATER_Y - 0.08) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        if (d.mesh.geometry) d.mesh.geometry.dispose();
        if (d.mesh.material) d.mesh.material.dispose();
        partWaterDroplets.splice(i, 1);
      }
    }
    for (let i = partWaterRipples.length - 1; i >= 0; i--) {
      const r = partWaterRipples[i];
      r.age += dt;
      if (r.age < 0) { r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      const t = r.age / r.maxAge;
      if (t >= 1) {
        if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        partWaterRipples.splice(i, 1);
      } else {
        const sc = 0.7 + t * r.maxScale;
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = 0.72 * (1 - t);
      }
    }
    if (typeof playerPos === 'undefined' || !playerPos) return;
    if (!miriamWadeState.initialized) {
      miriamWadeState.initialized = true;
      miriamWadeState.lastX = playerPos.x;
      miriamWadeState.lastZ = playerPos.z;
    }
    const canDetect = Boolean(
      hs && hs.activePart === 1 && hs.activeRole === 'miriam' &&
      !window.exodusHiddenCutsceneActive && !hs.p1CaughtResetting && hs.phase !== 'p1_princess_cutscene'
    );
    const groundH = canDetect ? getPart1Height(playerPos.x, playerPos.z) : 999;
    // Nile shoreline intersects waterY (-0.05) at x ≈ -0.57; P1_BOUNDS.minX = -1.4 (depth ~0.20m).
    // Pavilion lowest marble step topY ≈ 0.185 (> -0.05 + 0.10 = 0.05), so steps & jumps are excluded.
    const inNow = Boolean(
      canDetect &&
      playerPos.x <= 0.25 &&
      groundH <= P1_RIVER_WATER_Y + 0.03 &&
      playerPos.y <= P1_RIVER_WATER_Y + 0.10
    );
    if (inNow) {
      const moveDist = Math.hypot(playerPos.x - miriamWadeState.lastX, playerPos.z - miriamWadeState.lastZ);
      if (!miriamWadeState.inWater) {
        miriamWadeState.inWater = true;
        miriamWadeState.stepTimer = 0.14;
        miriamWadeState.idleRippleTimer = 0.7;
        spawnMiriamWaterSplash(playerPos.x, playerPos.z, 1.15);
        playExodusWaterSfx('water_splash');
      } else if (moveDist > 0.04) {
        miriamWadeState.stepTimer -= dt;
        if (miriamWadeState.stepTimer <= 0) {
          miriamWadeState.stepTimer = 0.18;
          spawnMiriamWaterSplash(playerPos.x, playerPos.z, 0.65);
          playExodusWaterSfx('water_step');
        }
      } else {
        miriamWadeState.idleRippleTimer -= dt;
        if (miriamWadeState.idleRippleTimer <= 0) {
          miriamWadeState.idleRippleTimer = 0.90;
          spawnMiriamWaterSplash(playerPos.x, playerPos.z, 0.25);
        }
      }
    } else {
      miriamWadeState.inWater = false;
    }
    miriamWadeState.lastX = playerPos.x;
    miriamWadeState.lastZ = playerPos.z;
  }
  let partReeds = [];
  let partSnags = [];
  let partGuards = [];
  let partNpcs = [];
  let partClouds = [];
  let partBirds = [];
  let partBursts = [];
  let partChaseObstacles = [];
  let partWorkers = [];
  let partDayOnlyObjs = [];
  let partBushes = [];
  let partSightBlockers = [];
  let partNightTorches = [];
  let partNightSkyObjs = [];
  let shadowCutsceneRaf = null;
  let shadowCutsceneResizeHandler = null;
  let partSheep = [];
  let partBasketObj = null;
  let partPrincessObj = null;
  let partMaidObjs = [];
  let partOverseerObj = null;
  let partHebrewVictimObj = null;
  let partEscapeArchPos = { x: 0, z: P2_ESCAPE_ARCH_Z };
  let partEscapeArchLabel = null;
  const _tmpArchVec = new THREE.Vector3();
  const _tmpSnagLabelVec = new THREE.Vector3();
  let partBeaconGrp = null;
  let partBurningBush = null;
  let partDroppedSandals = null;
  let partGodLightGroup = null;
  let partBushPointLight = null;
  let partBabyLight = null;
  let cachedEgyptianColumnTex = null;
  let partCutsceneTempActor = null;
  let partExplorePromptRef = { _requireLeaveZone: false };

  function clearPartZoneGeometry() {
    stopShadowCutscene();
    updateBushTimerUI(false);
    if (typeof fadedMaterials !== 'undefined' && Array.isArray(fadedMaterials) && fadedMaterials.length > 0) {
      fadedMaterials.forEach(item => {
        if (item && item.mesh && item.origMat) {
          item.mesh.material = item.origMat;
        }
      });
    }
    if (typeof worldGroup !== 'undefined' && worldGroup && typeof scene !== 'undefined' && scene) {
      scene.remove(worldGroup);
      if (typeof disposeObject3DResources === 'function') {
        disposeObject3DResources(worldGroup);
      }
    }
    if (typeof scene !== 'undefined' && scene) {
      worldGroup = new THREE.Group();
      scene.add(worldGroup);
    }
    if (typeof colliders !== 'undefined') colliders = [];
    if (typeof platforms !== 'undefined') platforms = [];
    if (typeof wallMeshes !== 'undefined') wallMeshes = [];
    if (typeof fadedMaterials !== 'undefined') fadedMaterials = [];
    if (typeof currentMapBounds !== 'undefined') currentMapBounds = null;
    if (typeof currentMapRectBounds !== 'undefined') currentMapRectBounds = null;

    const lblCont = document.getElementById('labels-container');
    if (lblCont) lblCont.innerHTML = '';
    hideContextActionButton();

    if (typeof window !== 'undefined') {
      window.__ep4LadderState = null;
      window.__ep4LadderCooldown = 0;
      window.miracleClimbableLadders = [];
    }

    partWaterMeshes = [];
    partRipples = [];
    clearMiriamWaterSplashEffects();
    partReeds = [];
    partSnags = [];
    partGuards = [];
    partNpcs = [];
    partClouds = [];
    partBirds = [];
    partBursts = [];
    partChaseObstacles = [];
    partWorkers = [];
    partDayOnlyObjs = [];
    partBushes = [];
    partSightBlockers = [];
    partNightTorches = [];
    partNightSkyObjs = [];
    partSheep = [];
    partBasketObj = null;
    partPrincessObj = null;
    partMaidObjs = [];
    partOverseerObj = null;
    partHebrewVictimObj = null;
    partEscapeArchLabel = null;
    partBeaconGrp = null;
    partBurningBush = null;
    partDroppedSandals = null;
    partGodLightGroup = null;
    partBushPointLight = null;
    partBabyLight = null;
    cachedEgyptianColumnTex = null;
    partCutsceneTempActor = null;
    partExplorePromptRef = { _requireLeaveZone: false };
  }

  function spawnSparkleBurst(wx, wy, wz, colorHex = '#fde047', count = 10) {
    if (typeof worldGroup === 'undefined' || !worldGroup) return;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09 + Math.random() * 0.05, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? colorHex : '#ffffff' })
      );
      m.position.set(wx + (Math.random() - 0.5) * 0.6, wy + Math.random() * 0.4, wz + (Math.random() - 0.5) * 0.6);
      m.userData._noWallFade = true;
      worldGroup.add(m);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.2 + Math.random() * 1.9;
      partBursts.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 1.8 + Math.random() * 2.1,
        vz: Math.sin(a) * spd,
        life: 0.75 + Math.random() * 0.45
      });
    }
  }

  // -----------------------------------------------------------------------
  // 4. 시대별 플레이어 영웅 리그 (미리암 → 왕자 모세 → 목자 모세+탈착 샌들)
  // -----------------------------------------------------------------------
  function hasEp4TurnaroundRig() {
    return (
      typeof createTurnaroundDiscipleLeg === 'function' &&
      typeof createTurnaroundDiscipleArm === 'function' &&
      typeof getPleatedAlineSkirtGeo === 'function' &&
      typeof getAnatomicalUpperTorsoGeo === 'function' &&
      typeof getHeroBoyHeadGeo === 'function' &&
      typeof wrapUpperBodyWithTorsoPivot === 'function' &&
      typeof collectCharacterJointRig === 'function'
    );
  }

  function addStandardFaceToHead(head, skinHex, eyeHex, browHex, mouthHex, isFemale = false, opts = {}) {
    const isAngry = Boolean(opts && opts.expression === 'angry');
    const faceMesh = makeClayPart(getHeroBoyHeadGeo(), skinHex, 0, 0, 0, { roughness: 0.84, metalness: 0.02 });
    faceMesh.name = 'headBase';
    const eyeOpt = { roughness: 0.48, metalness: 0.05, castShadow: false };
    const eyeScale = isFemale ? 1.05 : 1.0;
    const eyeL = makeClayPart(getHeroEyeGeo(), eyeHex, -0.098, -0.020, 0.243, eyeOpt);
    eyeL.rotation.y = -0.11;
    eyeL.scale.setScalar(eyeScale);
    const eyeR = makeClayPart(getHeroEyeGeo(), eyeHex, 0.098, -0.020, 0.243, eyeOpt);
    eyeR.rotation.y = 0.11;
    eyeR.scale.setScalar(eyeScale);
    const browL = makeClayPart(getHeroBrowGeo(true), browHex, -0.102, 0.066, 0.244, { roughness: 0.86, metalness: 0.02, castShadow: false });
    browL.rotation.y = -0.11;
    const browR = makeClayPart(getHeroBrowGeo(false), browHex, 0.102, 0.066, 0.244, { roughness: 0.86, metalness: 0.02, castShadow: false });
    browR.rotation.y = 0.11;
    if (isFemale) {
      browL.scale.set(0.84, 0.72, 1.0);
      browR.scale.set(0.84, 0.72, 1.0);
    }
    const nose = makeClayPart(getSculptedNoseGeo(isFemale), skinHex, 0, -0.058, 0.249, { roughness: 0.84, metalness: 0.02, castShadow: false });
    nose.scale.set(0.84, 0.72, 0.68);
    const earL = makeClayPart(getSculptedEarGeo(true), skinHex, -0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    const earR = makeClayPart(getSculptedEarGeo(false), skinHex, 0.282, -0.042, -0.018, { roughness: 0.84, metalness: 0.02, castShadow: false });
    if (isAngry) {
      eyeL.scale.set(1.06, 0.74, 1.0);
      eyeR.scale.set(1.06, 0.74, 1.0);
      browL.position.set(-0.098, 0.046, 0.248);
      browL.rotation.set(0, -0.10, -0.38);
      browL.scale.set(1.18, 1.32, 1.15);
      browR.position.set(0.098, 0.046, 0.248);
      browR.rotation.set(0, 0.10, 0.38);
      browR.scale.set(1.18, 1.32, 1.15);
      const glabella = makeClayPart(new THREE.BoxGeometry(0.048, 0.018, 0.018), '#8a5536', 0, 0.028, 0.248, { castShadow: false });
      const angryMouth = makeClayPart(new THREE.BoxGeometry(0.11, 0.048, 0.032), '#451212', 0, -0.132, 0.236, { castShadow: false });
      const frownArch = makeClayPart(new THREE.TorusGeometry(0.056, 0.013, 5, 10, Math.PI), '#7f1d1d', 0, -0.128, 0.244, { castShadow: false });
      head.add(faceMesh, eyeL, eyeR, browL, browR, glabella, nose, angryMouth, frownArch, earL, earR);
    } else {
      const smile = makeClayPart(getHeroSmileGeo(), isFemale ? (mouthHex || '#d97777') : mouthHex, 0, -0.128, 0.236, { roughness: 0.78, metalness: 0.02, castShadow: false });
      smile.rotation.x = 0.26;
      head.add(faceMesh, eyeL, eyeR, browL, browR, nose, smile, earL, earR);
    }
    if (isFemale) {
      const blushL = makeClayPart(new THREE.DodecahedronGeometry(0.042, 0), '#f4a69e', -0.148, -0.068, 0.214, { castShadow: false });
      blushL.scale.set(1.15, 0.65, 0.35);
      const blushR = makeClayPart(new THREE.DodecahedronGeometry(0.042, 0), '#f4a69e', 0.148, -0.068, 0.214, { castShadow: false });
      blushR.scale.set(1.15, 0.65, 0.35);
      head.add(blushL, blushR);
      if (opts && opts.egyptianKohl) {
        const kohlL = makeClayPart(new THREE.BoxGeometry(0.046, 0.014, 0.018), '#111827', -0.132, -0.014, 0.242, { castShadow: false });
        kohlL.rotation.z = -0.18;
        const kohlR = makeClayPart(new THREE.BoxGeometry(0.046, 0.014, 0.018), '#111827', 0.132, -0.014, 0.242, { castShadow: false });
        kohlR.rotation.z = 0.18;
        head.add(kohlL, kohlR);
      }
    }
  }

  // PART 3 목자 모세 전용 탈착식 샌들 + 5발가락 맨발 다리 빌더
  function createMosesRemovableSandalLeg(isLeft, pal) {
    const legGrp = new THREE.Group();
    legGrp.name = isLeft ? 'lLeg' : 'rLeg';
    legGrp.position.set(isLeft ? -0.14 : 0.14, 0.72, 0);

    const thigh = makeClayPart(new THREE.CylinderGeometry(0.078, 0.068, 0.34, 8), pal.belt || '#4a2914', 0, -0.17, 0);
    const kneePivot = new THREE.Group();
    kneePivot.name = 'kneePivot';
    kneePivot.position.set(0, -0.32, 0);
    const kneeCap = makeClayPart(new THREE.DodecahedronGeometry(0.064, 0), pal.skin, 0, 0, 0.004, { castShadow: false });
    kneeCap.scale.set(0.96, 0.90, 0.96);
    const shin = makeClayPart(new THREE.CylinderGeometry(0.068, 0.060, 0.31, 8), pal.skin, 0, -0.135, 0);

    // 맨발 (발등 + 5발가락)
    const bareFootGrp = new THREE.Group();
    bareFootGrp.name = 'bareFoot';
    const footMesh = (typeof getHeroFootGeo === 'function')
      ? makeClayPart(getHeroFootGeo(), pal.skin, 0, -0.312, 0.048)
      : makeClayPart(new THREE.BoxGeometry(0.14, 0.09, 0.25), pal.skin, 0, -0.32, 0.05);
    bareFootGrp.add(footMesh);
    // 5개 발가락 디테일
    const sideSign = isLeft ? -1 : 1;
    const toeOffsets = [
      { x: -sideSign * 0.044, r: 0.022, z: 0.198 },
      { x: -sideSign * 0.018, r: 0.019, z: 0.201 },
      { x:  sideSign * 0.006, r: 0.017, z: 0.198 },
      { x:  sideSign * 0.028, r: 0.016, z: 0.192 },
      { x:  sideSign * 0.048, r: 0.014, z: 0.184 }
    ];
    toeOffsets.forEach(t => {
      const toe = makeClayPart(new THREE.DodecahedronGeometry(t.r, 0), pal.skin, t.x, -0.348, t.z, { castShadow: false });
      toe.scale.set(0.95, 0.78, 1.18);
      bareFootGrp.add(toe);
    });

    // 탈착식 가죽 샌들 그룹
    const sandalGrp = new THREE.Group();
    sandalGrp.name = 'removableSandal';
    const sole = (typeof getHeroSandalSoleGeo === 'function')
      ? makeClayPart(getHeroSandalSoleGeo(), pal.sandalSole, 0, -0.378, 0.048)
      : makeClayPart(new THREE.BoxGeometry(0.16, 0.04, 0.28), pal.sandalSole, 0, -0.378, 0.048);
    sandalGrp.add(sole);
    if (typeof getZacchaeusArchStrapGeo === 'function') {
      const fStrap = makeClayPart(getZacchaeusArchStrapGeo(0.084, 0.028, -0.024, 0.048, 0.016), pal.sandal, 0, -0.326, 0.160, { castShadow: false });
      fStrap.rotation.x = 0.26;
      const mStrap = makeClayPart(getZacchaeusArchStrapGeo(0.080, 0.048, -0.026, 0.050, 0.016), pal.sandal, 0, -0.312, 0.072, { castShadow: false });
      mStrap.rotation.x = 0.18;
      sandalGrp.add(fStrap, mStrap);
    } else {
      addBox(sandalGrp, 0.165, 0.028, 0.04, pal.sandal, 0, -0.31, 0.12, 0, 0, 0, { castShadow: false });
    }
    const heelStrap = makeClayPart(
      new THREE.CylinderGeometry(0.072, 0.076, 0.062, 8, 1, false, Math.PI * 0.56, Math.PI * 0.88),
      pal.sandal, 0, -0.326, -0.040, { castShadow: false }
    );
    const ankleCuff = makeClayPart(new THREE.CylinderGeometry(0.072, 0.070, 0.028, 8), pal.sandal, 0, -0.242, 0, { castShadow: false });
    sandalGrp.add(heelStrap, ankleCuff);

    const ankleParts = [bareFootGrp, sandalGrp];
    const anklePivot = (typeof wrapAnklePivot === 'function')
      ? wrapAnklePivot(ankleParts)
      : (() => {
          const ap = new THREE.Group();
          ap.name = 'anklePivot';
          ap.position.set(0, -0.30, 0);
          ap.add(bareFootGrp, sandalGrp);
          return ap;
        })();

    kneePivot.add(kneeCap, shin, anklePivot);
    legGrp.add(thigh, kneePivot);
    legGrp.userData.sandalGroup = sandalGrp;
    return legGrp;
  }

  function createMiriamHeroMesh() {
    const pal = {
      robe: '#d97706',
      innerTunic: '#fef3c7',
      veil: '#f5e1c0',
      veilBand: '#b45309',
      sash: '#92400e',
      skin: '#f5cca6',
      hair: '#2d1c12',
      eye: '#1c1917',
      brow: '#3f281a',
      mouth: '#d97777',
      sandal: '#6d4525',
      sandalSole: '#442914'
    };
    const gRoot = new THREE.Group();
    const lLeg = createTurnaroundDiscipleLeg(true, pal);
    const rLeg = createTurnaroundDiscipleLeg(false, pal);
    const hipPivot = new THREE.Group();
    hipPivot.name = 'hipPivot';
    hipPivot.position.set(0, 0.88, 0);
    const pelvisCore = makeClayPart(new THREE.IcosahedronGeometry(0.24, 1), pal.robe, 0, 0.04, 0, { nonCached: true });
    pelvisCore.scale.set(1.06, 0.78, 0.76);
    const upperSkirt = makeClayPart(createSculptedUpperHipGeo(0.242, 0.285, 0.325, 0.38, 0.83), pal.robe, 0, -0.28, 0, { nonCached: true });
    const hipSkirtBridge = makeClayPart(new THREE.IcosahedronGeometry(0.25, 1), pal.robe, 0, -0.16, -0.02, { nonCached: true, castShadow: false });
    hipSkirtBridge.scale.set(1.06, 0.75, 0.86);
    const upperPanel = makeClayPart(new THREE.BoxGeometry(0.14, 0.28, 0.04), pal.innerTunic, 0, -0.09, 0.21, { castShadow: false });
    const lowerSkirtPivot = new THREE.Group();
    lowerSkirtPivot.name = 'lowerSkirtPivot';
    lowerSkirtPivot.position.set(0, -0.22, 0);
    const lowerSkirt = makeClayPart(createSculptedPleatedLowerSkirtGeo(0.32, 0.45, 0.48, 0.84, 0.048, 0.09), pal.robe, 0, 0, 0, { nonCached: true });
    const lowerPanel = makeClayPart(new THREE.CylinderGeometry(0.13, 0.20, 0.46, 6), pal.innerTunic, 0, -0.24, 0.13, { castShadow: false });
    lowerPanel.scale.set(0.65, 1.0, 0.45);
    lowerSkirtPivot.add(lowerSkirt, lowerPanel);
    hipPivot.add(pelvisCore, upperSkirt, hipSkirtBridge, upperPanel, lowerSkirtPivot);
    const waistTuck = makeClayPart(new THREE.IcosahedronGeometry(0.224, 1), pal.robe, 0, 0.98, 0, { nonCached: true, castShadow: false });
    waistTuck.scale.set(1.04, 0.62, 0.74);
    const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0);
    const neck = makeClayPart(new THREE.CylinderGeometry(0.082, 0.10, 0.20, 8), pal.skin, 0, 1.59, 0, { castShadow: false });
    const belt = makeClayPart(new THREE.CylinderGeometry(0.25, 0.26, 0.10, 10), pal.sash, 0, 0.99, 0);
    belt.scale.set(1.06, 1.0, 0.76);
    const lArm = createTurnaroundDiscipleArm(true, pal);
    const rArm = createTurnaroundDiscipleArm(false, pal);

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    addStandardFaceToHead(head, pal.skin, pal.eye, pal.brow, pal.mouth, true);
    // 뒤쪽·옆쪽 분리형 머리 두건 + 등 뒤 땋은 머리 (턱·볼 앞 돌출 원천 차단!)
    const veilCap = makeClayPart(new THREE.IcosahedronGeometry(0.298, 1), pal.veil, 0, 0.11, -0.055);
    veilCap.scale.set(1.04, 0.82, 1.04);
    const veilBack = makeClayPart(new THREE.BoxGeometry(0.50, 0.54, 0.16), pal.veil, 0, -0.10, -0.21);
    const veilSideL = makeClayPart(new THREE.BoxGeometry(0.08, 0.42, 0.16), pal.veil, -0.255, -0.08, -0.11, { castShadow: false });
    const veilSideR = makeClayPart(new THREE.BoxGeometry(0.08, 0.42, 0.16), pal.veil, 0.255, -0.08, -0.11, { castShadow: false });
    const veilBand = makeClayPart(new THREE.TorusGeometry(0.292, 0.026, 6, 12), pal.veilBand, 0, 0.135, -0.015, { castShadow: false });
    veilBand.rotation.x = Math.PI * 0.5;
    const braid = makeClayPart(new THREE.CylinderGeometry(0.052, 0.036, 0.38, 6), pal.hair, 0.18, -0.18, -0.19, { castShadow: false });
    braid.rotation.set(0.18, 0, -0.14);
    head.add(veilCap, veilBack, veilSideL, veilSideR, veilBand, braid);

    gRoot.add(lLeg, rLeg, hipPivot);
    wrapUpperBodyWithTorsoPivot(gRoot, [waistTuck, bodice, neck, belt, lArm, rArm, head]);
    const scaleVal = 0.86;
    gRoot.scale.setScalar(scaleVal);
    gRoot.userData = collectCharacterJointRig(gRoot, {
      hipPivot,
      lowerSkirtPivot,
      pelvisCore,
      walkPhase: 0.2,
      role: 'miriam',
      baseScale: { x: scaleVal, y: scaleVal, z: scaleVal }
    });
    return gRoot;
  }

  // 자연스러운 다관절 허리·골반·의복 모델링 지오메트리 & 역학 연동 헬퍼
  function createSculptedUpperHipGeo(topR, midR, botR, height, zSquash = 0.76) {
    const radialSegs = 12;
    const profile = [
      { v: 0.0, r: botR, p: 0.025 },
      { v: 0.35, r: midR, p: 0.018 },
      { v: 0.72, r: topR * 1.03, p: 0.008 },
      { v: 0.92, r: topR * 0.95, p: 0.0 },
      { v: 1.0, r: topR * 0.76, p: 0.0 }
    ];
    const ringLen = radialSegs + 1;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let j = 0; j < profile.length; j++) {
      const pf = profile[j];
      const y = height * pf.v;
      for (let i = 0; i <= radialSegs; i++) {
        const ang = (i / radialSegs) * Math.PI * 2;
        const pleat = (i % 2 === 0 ? 1 : -1) * pf.p;
        const rad = pf.r * (1 + pleat);
        positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad * zSquash);
        uvs.push(i / radialSegs, pf.v);
      }
    }

    // 위(+Y) 방향으로 적층되므로 외향 법선을 위해 (a, c, d, a, d, b) 감기 순서 사용
    for (let j = 0; j < profile.length - 1; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * ringLen + i;
        const b = a + 1;
        const c = (j + 1) * ringLen + i;
        const d = c + 1;
        indices.push(a, c, d, a, d, b);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function createSculptedPleatedLowerSkirtGeo(topR, botR, height, zSquash = 0.76, pleatStrength = 0.045, topOverlap = 0.09) {
    const radialSegs = 12;
    const tSteps = [0.0, 0.35, 0.70, 1.0];
    const ringSpecs = [
      { y: topOverlap, r: topR * 0.80, pAmp: 0.008, uvV: 1.08, scallop: 0 }
    ];
    for (let j = 0; j < tSteps.length; j++) {
      const t = tSteps[j];
      ringSpecs.push({
        y: -height * t,
        r: topR + (botR - topR) * t,
        pAmp: 0.015 + t * pleatStrength,
        uvV: 1 - t,
        scallop: (t === 1.0) ? -0.010 : 0
      });
    }
    const ringLen = radialSegs + 1;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let j = 0; j < ringSpecs.length; j++) {
      const rs = ringSpecs[j];
      for (let i = 0; i <= radialSegs; i++) {
        const ang = (i / radialSegs) * Math.PI * 2;
        const stepParity = (i % 2 === 0 ? 1 : -1);
        const rad = rs.r * (1 + stepParity * rs.pAmp);
        const scallop = stepParity * rs.scallop;
        positions.push(Math.cos(ang) * rad, rs.y + scallop, Math.sin(ang) * rad * zSquash);
        uvs.push(i / radialSegs, rs.uvV);
      }
    }

    // 아래(-Y) 방향으로 내려가므로 외향 법선을 위해 (a, b, d, a, d, c) 감기 순서 사용
    for (let j = 0; j < ringSpecs.length - 1; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * ringLen + i;
        const b = a + 1;
        const c = (j + 1) * ringLen + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function resetNaturalMosesBend(heroRoot, rig) {
    if (!rig) return;
    if (rig.lLeg) rig.lLeg.position.set(-0.14, 0.72, 0);
    if (rig.rLeg) rig.rLeg.position.set(0.14, 0.72, 0);
    if (rig.hipPivot) {
      rig.hipPivot.position.set(0, 0.88, 0);
      rig.hipPivot.rotation.set(0, 0, 0);
    }
    if (rig.lowerSkirtPivot) {
      rig.lowerSkirtPivot.position.z = 0;
      rig.lowerSkirtPivot.rotation.set(0, 0, 0);
      rig.lowerSkirtPivot.scale.set(1, 1, 1);
    }
    if (rig.apronPivot) {
      rig.apronPivot.rotation.set(0, 0, 0);
    }
    if (rig.torsoPivot) {
      rig.torsoPivot.position.set(0, 0.96, 0);
    }
  }

  function applyNaturalMosesBend(heroRoot, rig, bendAmount, opts = {}) {
    if (!rig) return;
    const b = Math.max(0, Math.min(1, Number(bendAmount) || 0));
    const isSandal = (opts.mode === 'sandal');
    if (b <= 0.001) {
      resetNaturalMosesBend(heroRoot, rig);
      if (isSandal) {
        if (rig.lLeg) rig.lLeg.rotation.set(0, 0, 0);
        if (rig.rLeg) rig.rLeg.rotation.set(0, 0, 0);
        if (rig.lKnee) rig.lKnee.rotation.set(0, 0, 0);
        if (rig.rKnee) rig.rKnee.rotation.set(0, 0, 0);
        if (rig.lAnkle) rig.lAnkle.rotation.set(0, 0, 0);
        if (rig.rAnkle) rig.rAnkle.rotation.set(0, 0, 0);
        if (rig.lArm) rig.lArm.rotation.set(0, 0, 0);
        if (rig.rArm) rig.rArm.rotation.set(0, 0, 0);
        if (rig.lElbow) rig.lElbow.rotation.set(0, 0, 0);
        if (rig.rElbow) rig.rElbow.rotation.set(0, 0, 0);
        if (rig.head) rig.head.rotation.set(0, 0, 0);
      }
      return;
    }

    const L1 = 0.32;
    const L2 = 0.40;
    if (!isSandal) {
      const thighFlex = -0.50 * b;
      const kneeFlex = 0.96 * b;
      const ankleComp = -(thighFlex + kneeFlex);
      const hipDropY = L1 * (1 - Math.cos(thighFlex)) + L2 * (1 - Math.cos(thighFlex + kneeFlex));
      const hipBackZ = 0.065 * b;
      const hipPitch = 0.24 * b;
      const upperSpinePitch = 0.28 * b;

      if (rig.lLeg) { rig.lLeg.position.set(-0.14, 0.72 - hipDropY, -hipBackZ); rig.lLeg.rotation.x += thighFlex; }
      if (rig.rLeg) { rig.rLeg.position.set(0.14, 0.72 - hipDropY, -hipBackZ); rig.rLeg.rotation.x += thighFlex; }
      if (rig.lKnee) rig.lKnee.rotation.x += kneeFlex;
      if (rig.rKnee) rig.rKnee.rotation.x += kneeFlex;
      if (rig.lAnkle) rig.lAnkle.rotation.x += ankleComp;
      if (rig.rAnkle) rig.rAnkle.rotation.x += ankleComp;

      if (rig.hipPivot) {
        rig.hipPivot.position.set(0, 0.88 - hipDropY, -hipBackZ);
        rig.hipPivot.rotation.set(hipPitch, 0, 0);
      }
      if (rig.lowerSkirtPivot) {
        rig.lowerSkirtPivot.rotation.set(-0.48 * hipPitch, 0, 0);
        rig.lowerSkirtPivot.position.z = 0.03 * b;
        rig.lowerSkirtPivot.scale.set(1 + 0.08 * b, 1, 1 + 0.28 * b);
      }
      if (rig.apronPivot) {
        rig.apronPivot.rotation.set(-0.82 * hipPitch - 0.14 * b, 0, 0);
      }
      if (rig.torsoPivot) {
        const animBobY = rig.torsoPivot.position.y - 0.96;
        const waistY = (0.88 - hipDropY) + 0.08 * Math.cos(hipPitch);
        const waistZ = -hipBackZ + 0.08 * Math.sin(hipPitch);
        rig.torsoPivot.position.set(0, waistY + animBobY, waistZ);
        rig.torsoPivot.rotation.x += (hipPitch + upperSpinePitch);
      }
      if (rig.lArm) rig.lArm.rotation.x = THREE.MathUtils.lerp(rig.lArm.rotation.x, -0.44, 0.55 * b);
      if (rig.rArm) rig.rArm.rotation.x = THREE.MathUtils.lerp(rig.rArm.rotation.x, -0.44, 0.55 * b);
      if (rig.lElbow) rig.lElbow.rotation.x -= 0.58 * b;
      if (rig.rElbow) rig.rElbow.rotation.x -= 0.58 * b;
      if (rig.head) {
        rig.head.rotation.x -= 0.34 * b;
        if (opts.lookAround) {
          rig.head.rotation.y += Math.sin((opts.now || 0) * 0.0028) * 0.34 * b;
        }
      }
    } else {
      const thighFlex = -0.34 * b;
      const kneeFlex = 0.66 * b;
      const ankleComp = -(thighFlex + kneeFlex);
      const hipDropY = L1 * (1 - Math.cos(thighFlex)) + L2 * (1 - Math.cos(thighFlex + kneeFlex));
      const hipBackZ = 0.08 * b;
      const hipPitch = 0.30 * b;
      const upperSpinePitch = 0.40 * b;

      if (rig.lLeg) { rig.lLeg.position.set(-0.14, 0.72 - hipDropY, -hipBackZ); rig.lLeg.rotation.set(thighFlex, 0, 0); }
      if (rig.rLeg) { rig.rLeg.position.set(0.14, 0.72 - hipDropY, -hipBackZ); rig.rLeg.rotation.set(thighFlex, 0, 0); }
      if (rig.lKnee) rig.lKnee.rotation.set(kneeFlex, 0, 0);
      if (rig.rKnee) rig.rKnee.rotation.set(kneeFlex, 0, 0);
      if (rig.lAnkle) rig.lAnkle.rotation.set(ankleComp, 0, 0);
      if (rig.rAnkle) rig.rAnkle.rotation.set(ankleComp, 0, 0);

      if (rig.hipPivot) {
        rig.hipPivot.position.set(0, 0.88 - hipDropY, -hipBackZ);
        rig.hipPivot.rotation.set(hipPitch, 0, 0);
      }
      if (rig.lowerSkirtPivot) {
        rig.lowerSkirtPivot.rotation.set(-0.65 * hipPitch, 0, 0);
        rig.lowerSkirtPivot.position.z = 0.035 * b;
        rig.lowerSkirtPivot.scale.set(1 + 0.10 * b, 1, 1 + 0.26 * b);
      }
      if (rig.torsoPivot) {
        const waistY = (0.88 - hipDropY) + 0.08 * Math.cos(hipPitch);
        const waistZ = -hipBackZ + 0.08 * Math.sin(hipPitch);
        rig.torsoPivot.position.set(0, waistY, waistZ);
        rig.torsoPivot.rotation.set(hipPitch + upperSpinePitch, 0, 0);
      }
      if (rig.lArm) rig.lArm.rotation.set(-1.02 * b, 0, 0);
      if (rig.rArm) rig.rArm.rotation.set(-1.02 * b, 0, 0);
      if (rig.lElbow) rig.lElbow.rotation.set(-0.22 * b, 0, 0);
      if (rig.rElbow) rig.rElbow.rotation.set(-0.22 * b, 0, 0);
      if (rig.head) rig.head.rotation.set(0.20 * b, 0, 0);
    }
  }

  function createPrinceMosesHeroMesh() {
    const pal = {
      robe: '#f8fafc',
      innerTunic: '#e2e8f0',
      gold: '#facc15',
      lapis: '#0284c7',
      crimson: '#dc2626',
      skin: '#eab994',
      hair: '#1e1b18',
      eye: '#1c1917',
      brow: '#292524',
      mouth: '#b47461',
      sandal: '#a16207',
      sandalSole: '#451a03'
    };
    const gRoot = new THREE.Group();
    const lLeg = createTurnaroundDiscipleLeg(true, pal);
    const rLeg = createTurnaroundDiscipleLeg(false, pal);
    // 이집트 왕자 다관절 골반·2단 주름 세마포 킬트 + 중력 연동 황금/청금석 앞치마 패널
    const hipPivot = new THREE.Group();
    hipPivot.name = 'hipPivot';
    hipPivot.position.set(0, 0.88, 0);
    const pelvisCore = makeClayPart(new THREE.IcosahedronGeometry(0.24, 1), pal.robe, 0, 0.04, 0, { nonCached: true });
    pelvisCore.scale.set(1.06, 0.78, 0.76);
    const upperKilt = makeClayPart(createSculptedUpperHipGeo(0.245, 0.280, 0.305, 0.34, 0.84), pal.robe, 0, -0.24, 0, { nonCached: true });
    const hipSkirtBridge = makeClayPart(new THREE.IcosahedronGeometry(0.25, 1), pal.robe, 0, -0.15, -0.02, { nonCached: true, castShadow: false });
    hipSkirtBridge.scale.set(1.06, 0.75, 0.86);
    const lowerSkirtPivot = new THREE.Group();
    lowerSkirtPivot.name = 'lowerSkirtPivot';
    lowerSkirtPivot.position.set(0, -0.16, 0);
    const lowerKilt = makeClayPart(createSculptedPleatedLowerSkirtGeo(0.30, 0.39, 0.40, 0.85, 0.035, 0.09), pal.robe, 0, 0, 0, { nonCached: true });
    lowerSkirtPivot.add(lowerKilt);
    const apronPivot = new THREE.Group();
    apronPivot.name = 'apronPivot';
    apronPivot.position.set(0, 0.05, 0.175);
    const apron = makeClayPart(new THREE.BoxGeometry(0.20, 0.58, 0.045), pal.gold, 0, -0.29, 0.025, { castShadow: false });
    const apronStripe = makeClayPart(new THREE.BoxGeometry(0.08, 0.54, 0.052), pal.lapis, 0, -0.29, 0.028, { castShadow: false });
    const apronTrim = makeClayPart(new THREE.BoxGeometry(0.215, 0.055, 0.052), pal.lapis, 0, -0.56, 0.028, { castShadow: false });
    apronPivot.add(apron, apronStripe, apronTrim);
    hipPivot.add(pelvisCore, upperKilt, hipSkirtBridge, lowerSkirtPivot, apronPivot);
    const waistTuck = makeClayPart(new THREE.IcosahedronGeometry(0.225, 1), pal.robe, 0, 0.98, 0, { nonCached: true, castShadow: false });
    waistTuck.scale.set(1.04, 0.62, 0.74);
    const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0);
    const neck = makeClayPart(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), pal.skin, 0, 1.60, 0, { castShadow: false });
    // 이집트 넓은 목걸이(Usekh) — Z-파이팅 방지 단차 분리
    const collarGold = makeClayPart(new THREE.CylinderGeometry(0.215, 0.315, 0.095, 12), pal.gold, 0, 1.465, 0.01);
    collarGold.scale.set(1.06, 1.0, 0.80);
    const collarLapis = makeClayPart(new THREE.CylinderGeometry(0.208, 0.268, 0.048, 12), pal.lapis, 0, 1.495, 0.012, { castShadow: false });
    collarLapis.scale.set(1.09, 1.0, 0.84);
    const collarRed = makeClayPart(new THREE.CylinderGeometry(0.155, 0.205, 0.036, 12), pal.crimson, 0, 1.534, 0.012, { castShadow: false });
    collarRed.scale.set(1.07, 1.0, 0.83);
    // 황금 허리띠
    const belt = makeClayPart(new THREE.CylinderGeometry(0.255, 0.262, 0.11, 10), pal.gold, 0, 0.99, 0);
    belt.scale.set(1.06, 1.0, 0.78);
    const lArm = createTurnaroundDiscipleArm(true, pal);
    const rArm = createTurnaroundDiscipleArm(false, pal);
    // 양팔 황금 팔찌
    [lArm, rArm].forEach(arm => {
      const ep = arm.getObjectByName('elbowPivot');
      if (ep) {
        ep.add(makeClayPart(new THREE.CylinderGeometry(0.088, 0.084, 0.07, 8), pal.gold, 0, -0.05, 0, { castShadow: false }));
      }
    });

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    addStandardFaceToHead(head, pal.skin, pal.eye, pal.brow, pal.mouth, false);
    // 이집트 왕자 단정한 2단 가발 + 금색/청금석 디아뎀 (이마 뭉침·관통 ZERO!)
    const hairCap = makeClayPart(getEgyptianHeadwearCapGeo('duplex_wig'), pal.hair, 0, 0, 0);
    const hairBack = makeClayPart(new THREE.CylinderGeometry(0.24, 0.30, 0.34, 8), pal.hair, 0, -0.08, -0.14);
    hairBack.scale.set(1.04, 1.0, 0.54);
    const sideLockL = makeClayPart(new THREE.BoxGeometry(0.10, 0.30, 0.16), pal.hair, -0.258, -0.08, -0.05);
    sideLockL.rotation.z = -0.12;
    const sideLockR = makeClayPart(new THREE.BoxGeometry(0.10, 0.30, 0.16), pal.hair, 0.258, -0.08, -0.05);
    sideLockR.rotation.z = 0.12;
    addFittedHeadband(head, 0.168, 0.326, 0.322, 0.026, pal.gold, -0.007);
    addFittedHeadband(head, 0.168, 0.334, 0.330, 0.013, pal.lapis, -0.007);
    const royalGem = makeClayPart(new THREE.OctahedronGeometry(0.048, 0), pal.gold, 0, 0.192, 0.328, { castShadow: false });
    head.add(hairCap, hairBack, sideLockL, sideLockR, royalGem);

    gRoot.add(lLeg, rLeg, hipPivot);
    wrapUpperBodyWithTorsoPivot(gRoot, [waistTuck, bodice, neck, collarGold, collarLapis, collarRed, belt, lArm, rArm, head]);
    const scaleVal = 1.02;
    gRoot.scale.setScalar(scaleVal);
    gRoot.userData = collectCharacterJointRig(gRoot, {
      hipPivot,
      lowerSkirtPivot,
      apronPivot,
      pelvisCore,
      walkPhase: 0.2,
      role: 'moses_prince',
      baseScale: { x: scaleVal, y: scaleVal, z: scaleVal }
    });
    return gRoot;
  }

  function createShepherdMosesHeroMesh() {
    const pal = {
      robe: '#9a5b32',
      innerTunic: '#fef3c7',
      cloak: '#5c371c',
      belt: '#451a03',
      headcloth: '#f1e7d0',
      agal: '#3b2414',
      skin: '#e5b288',
      beard: '#4b3621',
      beardGray: '#78716c',
      eye: '#1c1917',
      brow: '#3f2e1f',
      mouth: '#a56958',
      staff: '#4a2c16',
      sandal: '#6d4525',
      sandalSole: '#3b1f0c'
    };
    const gRoot = new THREE.Group();
    const lLeg = createMosesRemovableSandalLeg(true, pal);
    const rLeg = createMosesRemovableSandalLeg(false, pal);
    const hipPivot = new THREE.Group();
    hipPivot.name = 'hipPivot';
    hipPivot.position.set(0, 0.88, 0);
    const pelvisCore = makeClayPart(new THREE.IcosahedronGeometry(0.245, 1), pal.robe, 0, 0.04, 0, { nonCached: true });
    pelvisCore.scale.set(1.06, 0.80, 0.76);
    const upperRobe = makeClayPart(createSculptedUpperHipGeo(0.248, 0.292, 0.335, 0.40, 0.85), pal.robe, 0, -0.30, 0, { nonCached: true });
    const hipSkirtBridge = makeClayPart(new THREE.IcosahedronGeometry(0.255, 1), pal.robe, 0, -0.16, -0.02, { nonCached: true, castShadow: false });
    hipSkirtBridge.scale.set(1.06, 0.76, 0.88);
    const upperInnerPanel = makeClayPart(new THREE.BoxGeometry(0.145, 0.30, 0.04), pal.innerTunic, 0, -0.09, 0.215, { castShadow: false });
    const lowerSkirtPivot = new THREE.Group();
    lowerSkirtPivot.name = 'lowerSkirtPivot';
    lowerSkirtPivot.position.set(0, -0.22, 0);
    const lowerRobe = makeClayPart(createSculptedPleatedLowerSkirtGeo(0.33, 0.47, 0.52, 0.86, 0.052, 0.09), pal.robe, 0, 0, 0, { nonCached: true });
    const lowerInnerPanel = makeClayPart(new THREE.CylinderGeometry(0.135, 0.205, 0.48, 6), pal.innerTunic, 0, -0.25, 0.135, { castShadow: false });
    lowerInnerPanel.scale.set(0.65, 1.0, 0.45);
    lowerSkirtPivot.add(lowerRobe, lowerInnerPanel);
    hipPivot.add(pelvisCore, upperRobe, hipSkirtBridge, upperInnerPanel, lowerSkirtPivot);
    const waistTuck = makeClayPart(new THREE.IcosahedronGeometry(0.228, 1), pal.robe, 0, 0.98, 0, { nonCached: true, castShadow: false });
    waistTuck.scale.set(1.04, 0.62, 0.74);
    const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), pal.robe, 0, 1.24, 0);
    const neck = makeClayPart(new THREE.CylinderGeometry(0.088, 0.108, 0.22, 10), pal.skin, 0, 1.60, 0, { castShadow: false });
    const mantle = makeClayPart(new THREE.CylinderGeometry(0.20, 0.37, 0.22, 8), pal.cloak, 0, 1.46, -0.015);
    mantle.scale.set(1.10, 1.0, 0.78);
    const belt = makeClayPart(new THREE.CylinderGeometry(0.258, 0.264, 0.11, 10), pal.belt, 0, 0.99, 0);
    belt.scale.set(1.06, 1.0, 0.76);
    const lArm = createTurnaroundDiscipleArm(true, pal);
    const rArm = createTurnaroundDiscipleArm(false, pal);
    const rGrip = rArm.getObjectByName('gripPoint');
    let staffMesh = null;
    if (rGrip) {
      const staffGrp = new THREE.Group();
      staffGrp.rotation.x = 0.22;
      const shaft = makeClayPart(new THREE.CylinderGeometry(0.032, 0.025, 2.05, 7), pal.staff, 0, 0.12, 0.02);
      const crook = makeClayPart(new THREE.TorusGeometry(0.11, 0.026, 6, 10, Math.PI * 1.15), pal.staff, 0, 1.15, 0.02, { castShadow: false });
      crook.rotation.y = Math.PI * 0.5;
      staffGrp.add(shaft, crook);
      rGrip.add(staffGrp);
      staffMesh = staffGrp;
    }

    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    addStandardFaceToHead(head, pal.skin, pal.eye, pal.brow, pal.mouth, false);
    // 목자 두건(케피예) + 어두운 머리끈(아갈) + 수염
    const hoodCap = makeClayPart(new THREE.IcosahedronGeometry(0.305, 1), pal.headcloth, 0, 0.08, -0.05);
    hoodCap.scale.set(1.06, 0.88, 1.06);
    const hoodBack = makeClayPart(new THREE.CylinderGeometry(0.28, 0.34, 0.44, 8), pal.headcloth, 0, -0.08, -0.11);
    hoodBack.scale.set(1.0, 1.0, 0.78);
    const agalBand = makeClayPart(new THREE.TorusGeometry(0.296, 0.028, 6, 14), pal.agal, 0, 0.145, -0.015, { castShadow: false });
    agalBand.rotation.x = Math.PI * 0.5;
    const beardGrp = new THREE.Group();
    const mainBeard = makeClayPart(new THREE.DodecahedronGeometry(0.20, 0), pal.beard, 0, -0.22, 0.145);
    mainBeard.scale.set(1.05, 1.08, 0.68);
    const tipBeard = makeClayPart(new THREE.ConeGeometry(0.135, 0.22, 6), pal.beardGray, 0, -0.33, 0.145);
    tipBeard.rotation.x = Math.PI;
    const stache = makeClayPart(new THREE.BoxGeometry(0.21, 0.05, 0.075), pal.beard, 0, -0.095, 0.232, { castShadow: false });
    beardGrp.add(mainBeard, tipBeard, stache);
    head.add(hoodCap, hoodBack, agalBand, beardGrp);

    gRoot.add(lLeg, rLeg, hipPivot);
    wrapUpperBodyWithTorsoPivot(gRoot, [waistTuck, bodice, neck, mantle, belt, lArm, rArm, head]);
    const scaleVal = 1.04;
    gRoot.scale.setScalar(scaleVal);
    const sandalGroups = [lLeg.userData.sandalGroup, rLeg.userData.sandalGroup].filter(Boolean);
    gRoot.userData = collectCharacterJointRig(gRoot, {
      hipPivot,
      lowerSkirtPivot,
      pelvisCore,
      walkPhase: 0.2,
      role: 'moses_shepherd',
      sandalGroups,
      staffMesh,
      baseScale: { x: scaleVal, y: scaleVal, z: scaleVal }
    });
    return gRoot;
  }

  function createExodusHiddenHeroMesh() {
    const role = (hs && hs.activeRole) ? hs.activeRole : 'miriam';
    let gRoot;
    if (hasEp4TurnaroundRig()) {
      if (role === 'moses_prince') gRoot = createPrinceMosesHeroMesh();
      else if (role === 'moses_shepherd') gRoot = createShepherdMosesHeroMesh();
      else gRoot = createMiriamHeroMesh();
    } else if (typeof createMiracleHeroMesh === 'function') {
      gRoot = createMiracleHeroMesh();
    } else {
      gRoot = new THREE.Group();
    }

    // core.js updateCarriedBlocksVisual() 호환용 빈 carriedBlockGroup 유지
    const cg = new THREE.Group();
    cg.position.set(0, 1.25, -0.45);
    gRoot.add(cg);
    if (typeof carriedBlockGroup !== 'undefined') carriedBlockGroup = cg;
    if (typeof playerLimbs !== 'undefined') playerLimbs = gRoot.userData || {};
    if (gRoot.userData && !gRoot.userData.baseScale) {
      gRoot.userData.baseScale = { x: gRoot.scale.x, y: gRoot.scale.y, z: gRoot.scale.z };
    }
    if (hs && role === 'moses_shepherd' && hs.isBarefoot) {
      applySandalsVisibilityOnHero(gRoot, false);
    }
    return gRoot;
  }

  function applySandalsVisibilityOnHero(heroGrp, visible) {
    if (!heroGrp || !heroGrp.userData || !Array.isArray(heroGrp.userData.sandalGroups)) return;
    heroGrp.userData.sandalGroups.forEach(sg => {
      if (sg) sg.visible = Boolean(visible);
    });
  }

  function setMosesBarefoot(barefoot) {
    if (hs) hs.isBarefoot = Boolean(barefoot);
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      applySandalsVisibilityOnHero(playerGroup, !barefoot);
    }
    if (partDroppedSandals) {
      partDroppedSandals.visible = Boolean(barefoot);
      if (barefoot && typeof playerPos !== 'undefined' && playerPos) {
        const py = getExodusHiddenGroundHeight(playerPos.x + 0.65, playerPos.z + 0.35);
        partDroppedSandals.position.set(playerPos.x + 0.65, py + 0.03, playerPos.z + 0.35);
        partDroppedSandals.rotation.set(0, (typeof playerFacing === 'number' ? playerFacing : 0) + 0.4, 0);
      }
    }
  }

  function swapPlayerRoleMesh(roleKey) {
    if (hs) hs.activeRole = roleKey;
    if (typeof rebuildPlayerAppearance === 'function') {
      rebuildPlayerAppearance();
    } else if (typeof scene !== 'undefined' && scene && typeof playerGroup !== 'undefined') {
      if (playerGroup) scene.remove(playerGroup);
      playerGroup = createExodusHiddenHeroMesh();
      scene.add(playerGroup);
    }
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
      const hideSenior = (typeof isEffectiveSeniorMode === 'function') ? isEffectiveSeniorMode(currentEpisode, currentMode) : false;
      guideArrowGroup.visible = !hideSenior && !window.exodusHiddenCutsceneActive;
    }
    if (window.ep4CharacterAnimator && typeof window.ep4CharacterAnimator.reset === 'function') {
      window.ep4CharacterAnimator.reset();
    }
  }

  // -----------------------------------------------------------------------
  // 5. 전용 소프트 로우 폴리 NPC · 건축물 · 자연물 에셋 빌더
  // -----------------------------------------------------------------------
  function createPapyrusWeaveTexture(withPitch = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#c9a96f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 가로로 촘촘히 감아 엮은 갈대 코일 줄무늬 + 세로 매듭
    const bandCount = 16;
    const bandH = canvas.height / bandCount;
    const tones = ['#cfb078', '#bfa066', '#d8ba84', '#b39055'];
    for (let r = 0; r < bandCount; r++) {
      const y0 = r * bandH;
      ctx.fillStyle = tones[r % tones.length];
      ctx.fillRect(0, y0, canvas.width, bandH);
      // 윗부분 은은한 햇빛 하이라이트
      ctx.fillStyle = 'rgba(255, 245, 218, 0.30)';
      ctx.fillRect(0, y0 + 1, canvas.width, Math.max(2, bandH * 0.28));
      // 아랫부분 엮임 홈 그림자
      ctx.fillStyle = 'rgba(58, 38, 16, 0.56)';
      ctx.fillRect(0, y0 + bandH - 2.6, canvas.width, 2.6);

      // 엇갈리는 세로 매듭 엮음
      const offset = (r % 2) * 7;
      for (let x = offset; x < canvas.width; x += 14) {
        const j = ((r * 7 + x * 3) % 5) - 2;
        ctx.fillStyle = 'rgba(66, 44, 18, 0.44)';
        ctx.fillRect(x, y0, 2.4, bandH - 1);
        ctx.fillStyle = 'rgba(244, 224, 182, 0.24)';
        ctx.fillRect(x + 2.4, y0 + 1, 1.8, Math.max(2, bandH + j * 0.4 - 3));
      }
    }

    // 하단 약 44%에 자연스럽게 번진 역청(방수 진) 코팅 (flipY=true 기준 canvas 하단 y=256이 UV v=0)
    if (withPitch) {
      const waveTop = (x) => 142 + Math.sin(x * 0.045) * 7 + Math.cos(x * 0.13) * 4;
      const grad = ctx.createLinearGradient(0, 134, 0, canvas.height);
      grad.addColorStop(0.0, 'rgba(36, 23, 15, 0.0)');
      grad.addColorStop(0.16, 'rgba(36, 23, 15, 0.78)');
      grad.addColorStop(0.55, 'rgba(20, 12, 7, 0.90)');
      grad.addColorStop(1.0, 'rgba(12, 7, 4, 0.94)');

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, canvas.height);
      for (let x = 0; x <= canvas.width; x += 8) {
        ctx.lineTo(x, waveTop(x));
      }
      ctx.lineTo(canvas.width, canvas.height);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // 경계선 위쪽 유기적 역청 번짐/물방울 얼룩
      for (let i = 0; i < 42; i++) {
        const bx = (i * 37) % canvas.width;
        const base = waveTop(bx);
        const by = base - 4 + ((i * 19) % 24);
        const rw = 5 + (i % 5) * 3.5;
        const rh = 3 + (i % 4) * 2.6;
        ctx.fillStyle = `rgba(22, 13, 8, ${0.42 + (i % 3) * 0.16})`;
        ctx.beginPath();
        ctx.ellipse(bx, by, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  function sampleRoundedRectRing(halfLen, halfWid, cornerR, cornerSegs = 4) {
    const r = Math.max(0.005, Math.min(cornerR, halfLen - 0.01, halfWid - 0.01));
    const hx = Math.max(0.01, halfLen - r);
    const hz = Math.max(0.01, halfWid - r);
    const raw = [];
    const pushArc = (cx, cz, a0, a1) => {
      for (let i = 0; i <= cornerSegs; i++) {
        const a = a0 + (a1 - a0) * (i / cornerSegs);
        raw.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
      }
    };
    // 위(+Y)에서 내려다본 반시계(CCW) 순서: +Z 정면 → +X 우측 → -Z 후면 → -X 좌측
    pushArc(hx, hz, Math.PI * 0.5, 0);
    pushArc(hx, -hz, 0, -Math.PI * 0.5);
    pushArc(-hx, -hz, -Math.PI * 0.5, -Math.PI);
    pushArc(-hx, hz, Math.PI, Math.PI * 0.5);
    raw.push({ x: raw[0].x, z: raw[0].z });

    let totalLen = 0;
    const dists = [0];
    for (let i = 1; i < raw.length; i++) {
      totalLen += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z);
      dists.push(totalLen);
    }
    const denom = Math.max(1e-5, totalLen);
    return raw.map((p, idx) => ({ x: p.x, z: p.z, u: dists[idx] / denom }));
  }

  function buildRoundedRectWallGeo(botHL, botHW, botR, topHL, topHW, topR, yBot, yTop, heightSegs = 6, inward = false, bulge = 0.03) {
    const positions = [];
    const uvs = [];
    const indices = [];
    let ringLen = 0;

    for (let j = 0; j <= heightSegs; j++) {
      const t = j / heightSegs;
      const b = Math.sin(t * Math.PI) * bulge;
      const hl = botHL + (topHL - botHL) * t + b;
      const hw = botHW + (topHW - botHW) * t + b;
      const cr = botR + (topR - botR) * t;
      const y = yBot + (yTop - yBot) * t;
      const ring = sampleRoundedRectRing(hl, hw, cr, 4);
      ringLen = ring.length;
      for (let i = 0; i < ring.length; i++) {
        positions.push(ring[i].x, y, ring[i].z);
        uvs.push(ring[i].u * 2.0, t);
      }
    }

    for (let j = 0; j < heightSegs; j++) {
      for (let i = 0; i < ringLen - 1; i++) {
        const a = j * ringLen + i;
        const b = a + 1;
        const c = (j + 1) * ringLen + i;
        const d = c + 1;
        if (!inward) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildRoundedRectCapGeo(halfLen, halfWid, cornerR, y, facingUp = true) {
    const ring = sampleRoundedRectRing(halfLen, halfWid, cornerR, 4);
    const positions = [0, y, 0];
    const uvs = [0.5, 0.5];
    const indices = [];
    for (let i = 0; i < ring.length; i++) {
      positions.push(ring[i].x, y, ring[i].z);
      uvs.push(0.5 + (ring[i].x / Math.max(0.1, halfLen * 2.0)), 0.5 + (ring[i].z / Math.max(0.1, halfWid * 2.0)));
    }
    for (let i = 1; i < ring.length; i++) {
      if (facingUp) indices.push(0, i, i + 1);
      else indices.push(0, i + 1, i);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildRoundedRectDomeGeo(halfLen, halfWid, cornerR, skirtH = 0.075, domeH = 0.17) {
    const profile = [
      { y: 0.0, s: 1.0, v: 0.0 },
      { y: skirtH, s: 1.0, v: 0.30 },
      { y: skirtH + (domeH - skirtH) * 0.42, s: 0.96, v: 0.54 },
      { y: skirtH + (domeH - skirtH) * 0.74, s: 0.80, v: 0.76 },
      { y: skirtH + (domeH - skirtH) * 0.93, s: 0.52, v: 0.91 },
      { y: domeH, s: 0.015, v: 1.0 }
    ];
    const positions = [];
    const uvs = [];
    const indices = [];
    let ringLen = 0;

    for (let j = 0; j < profile.length; j++) {
      const pf = profile[j];
      const ring = sampleRoundedRectRing(halfLen * pf.s, halfWid * pf.s, cornerR * pf.s, 4);
      ringLen = ring.length;
      for (let i = 0; i < ring.length; i++) {
        positions.push(ring[i].x, pf.y, ring[i].z);
        uvs.push(ring[i].u * 2.0, pf.v);
      }
    }

    for (let j = 0; j < profile.length - 1; j++) {
      for (let i = 0; i < ringLen - 1; i++) {
        const a = j * ringLen + i;
        const b = a + 1;
        const c = (j + 1) * ringLen + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function setBasketLidOpen(basketMesh, openRatio) {
    if (!basketMesh || !basketMesh.userData) return;
    const t = Math.max(0, Math.min(1, Number(openRatio) || 0));
    basketMesh.userData.lidOpen = t;
    const lidGrp = basketMesh.userData.lidGrp;
    if (!lidGrp) return;
    const liftArc = Math.sin(t * Math.PI) * 0.14;
    lidGrp.position.set(-0.04 * t, 0.48 + 0.16 * t + liftArc, -0.58 * t);
    lidGrp.rotation.set(0.36 * t, 0.08 * t, 0.09 * t);
  }

  function createPapyrusBasketWithBabyMesh() {
    const grp = new THREE.Group();
    const outerWallTex = createPapyrusWeaveTexture(true);
    const reedTex = createPapyrusWeaveTexture(false);

    // 1) 바깥쪽 역청 방수 갈대 벽 & 밑바닥
    const outerWallMat = new THREE.MeshPhongMaterial({
      color: outerWallTex ? 0xffffff : 0xb58445,
      map: outerWallTex || null,
      shininess: 6,
      specular: 0x1a1410,
      flatShading: false
    });
    const outerWall = new THREE.Mesh(
      buildRoundedRectWallGeo(0.59, 0.34, 0.16, 0.67, 0.40, 0.18, 0.0, 0.48, 6, false, 0.03),
      outerWallMat
    );
    outerWall.castShadow = true;
    outerWall.receiveShadow = true;
    grp.add(outerWall);

    const outerBottom = new THREE.Mesh(
      buildRoundedRectCapGeo(0.59, 0.34, 0.16, 0.01, false),
      makeMatteMat('#160e08', { nonCached: true })
    );
    grp.add(outerBottom);

    // 2) 속이 빈 안쪽 갈대 벽 & 바닥
    const innerWallMat = new THREE.MeshPhongMaterial({
      color: reedTex ? 0xebd7ae : 0xc9a86d,
      map: reedTex || null,
      shininess: 2,
      specular: 0x000000,
      flatShading: false
    });
    const innerWall = new THREE.Mesh(
      buildRoundedRectWallGeo(0.535, 0.285, 0.14, 0.615, 0.345, 0.16, 0.07, 0.47, 4, true, 0.018),
      innerWallMat
    );
    grp.add(innerWall);

    const innerFloor = new THREE.Mesh(
      buildRoundedRectCapGeo(0.54, 0.29, 0.14, 0.075, true),
      makeMatteMat('#b59156', { nonCached: true })
    );
    grp.add(innerFloor);

    // 3) 둥근 직사각형 엮은 상단 테두리 (브레이드 림)
    const rimRing = sampleRoundedRectRing(0.642, 0.372, 0.17, 4);
    const rimMat = makeMatteMat('#d6b47a', { nonCached: true });
    for (let i = 0; i < rimRing.length - 1; i++) {
      const p0 = rimRing[i];
      const p1 = rimRing[i + 1];
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.005) continue;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, segLen + 0.022, 7), rimMat);
      seg.position.set((p0.x + p1.x) * 0.5, 0.48, (p0.z + p1.z) * 0.5);
      seg.rotation.z = Math.PI * 0.5;
      seg.rotation.y = -Math.atan2(dz, dx);
      seg.castShadow = true;
      grp.add(seg);
    }

    // 4) 양쪽 끝단 아치형 밧줄 손잡이 2개 & 앞면 어두운 매듭 고리 2개
    const handleMat = makeMatteMat('#caa365', { nonCached: true });
    [-0.67, 0.67].forEach(hx => {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12, Math.PI), handleMat);
      handle.position.set(hx, 0.47, 0);
      handle.rotation.y = Math.PI * 0.5;
      handle.castShadow = true;
      grp.add(handle);
    });
    const claspMat = makeMatteMat('#2b1d13', { nonCached: true });
    [-0.22, 0.22].forEach(cx => {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), claspMat);
      clasp.position.set(cx, 0.42, 0.408);
      grp.add(clasp);
    });

    // 5) 바구니 안쪽 오트밀 리넨 쿠션 & 평온히 잠든 아기 모세
    const padA = makeClayPart(new THREE.DodecahedronGeometry(0.28, 1), '#ded4c1', -0.18, 0.18, 0.0, { nonCached: true, castShadow: false });
    padA.scale.set(1.42, 0.36, 0.94);
    const padB = makeClayPart(new THREE.DodecahedronGeometry(0.26, 1), '#e5dccb', 0.24, 0.21, -0.01, { nonCached: true, castShadow: false });
    padB.scale.set(1.18, 0.36, 0.96);
    const pillow = makeClayPart(new THREE.DodecahedronGeometry(0.21, 1), '#ebe3d4', 0.27, 0.27, -0.02, { nonCached: true, castShadow: false });
    pillow.scale.set(1.12, 0.38, 1.05);
    pillow.rotation.z = -0.10;
    grp.add(padA, padB, pillow);

    const babyGrp = new THREE.Group();
    const swaddleMesh = new THREE.Group();
    const swadCore = makeClayPart(new THREE.CylinderGeometry(0.17, 0.14, 0.52, 10), '#e7dfd0', -0.09, 0.27, 0.01, { nonCached: true, castShadow: false });
    swadCore.rotation.z = Math.PI * 0.5;
    swadCore.scale.set(0.86, 1.0, 1.06);
    const swadFold1 = makeClayPart(new THREE.TorusGeometry(0.155, 0.030, 5, 10), '#d7ccb7', -0.02, 0.28, 0.01, { nonCached: true, castShadow: false });
    swadFold1.rotation.y = Math.PI * 0.5;
    swadFold1.rotation.x = 0.28;
    const swadFold2 = makeClayPart(new THREE.TorusGeometry(0.145, 0.026, 5, 10), '#d7ccb7', -0.20, 0.26, 0.02, { nonCached: true, castShadow: false });
    swadFold2.rotation.y = Math.PI * 0.5;
    swadFold2.rotation.x = -0.22;
    const swadWrap = makeClayPart(new THREE.DodecahedronGeometry(0.18, 1), '#eae2d3', 0.11, 0.30, 0.03, { nonCached: true, castShadow: false });
    swadWrap.scale.set(0.95, 0.62, 1.12);
    swaddleMesh.add(swadCore, swadFold1, swadFold2, swadWrap);
    babyGrp.add(swaddleMesh);

    const babyHeadGrp = new THREE.Group();
    babyHeadGrp.position.set(0.28, 0.37, 0.01);
    babyHeadGrp.rotation.set(-0.26, -0.34, 0.10);
    const babyHead = makeClayPart(new THREE.DodecahedronGeometry(0.142, 2), '#f2c4a6', 0, 0, 0, { nonCached: true, castShadow: false });
    babyHead.scale.set(1.06, 0.96, 0.96);
    const babyHair = makeClayPart(new THREE.DodecahedronGeometry(0.125, 1), '#7c5338', 0.04, 0.055, -0.035, { nonCached: true, castShadow: false });
    babyHair.scale.set(1.0, 0.72, 0.92);
    const nose = makeClayPart(new THREE.DodecahedronGeometry(0.020, 0), '#e5ae8e', -0.02, -0.005, 0.135, { nonCached: true, castShadow: false });
    const mouth = makeClayPart(new THREE.BoxGeometry(0.044, 0.012, 0.016), '#d98276', -0.015, -0.052, 0.122, { nonCached: true, castShadow: false });
    const cheekL = makeClayPart(new THREE.CircleGeometry(0.028, 8), '#e89c8e', -0.072, -0.026, 0.114, { nonCached: true, castShadow: false, transparent: true, opacity: 0.55 });
    cheekL.rotation.y = -0.35;
    const cheekR = makeClayPart(new THREE.CircleGeometry(0.028, 8), '#e89c8e', 0.052, -0.026, 0.118, { nonCached: true, castShadow: false, transparent: true, opacity: 0.55 });
    cheekR.rotation.y = 0.25;
    const eyeMat = makeMatteMat('#3c2618', { nonCached: true });
    const eyeL = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 5, 8, Math.PI), eyeMat);
    eyeL.position.set(-0.052, 0.018, 0.122);
    eyeL.rotation.set(0.0, -0.25, Math.PI);
    const eyeR = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 5, 8, Math.PI), eyeMat);
    eyeR.position.set(0.028, 0.018, 0.126);
    eyeR.rotation.set(0.0, 0.18, Math.PI);
    babyHeadGrp.add(babyHead, babyHair, nose, mouth, cheekL, cheekR, eyeL, eyeR);
    babyGrp.add(babyHeadGrp);
    grp.add(babyGrp);
    grp.userData.babySwaddle = swaddleMesh;

    // 6) 돔형 갈대 엮임 뚜껑 (두 줄 삼베 끈·매듭·늘어진 끈 끝 포함)
    const lidGrp = new THREE.Group();
    const lidMat = new THREE.MeshPhongMaterial({
      color: reedTex ? 0xf5e5c4 : 0xd4b175,
      map: reedTex || null,
      shininess: 2,
      specular: 0x000000,
      flatShading: false
    });
    const lidDome = new THREE.Mesh(buildRoundedRectDomeGeo(0.68, 0.41, 0.19, 0.075, 0.17), lidMat);
    lidDome.castShadow = true;
    lidDome.receiveShadow = true;
    const lidUnder = new THREE.Mesh(
      buildRoundedRectCapGeo(0.66, 0.39, 0.18, 0.005, false),
      makeMatteMat('#ad884e', { nonCached: true })
    );
    lidGrp.add(lidDome, lidUnder);

    const ropeMat = makeMatteMat('#cbb287', { nonCached: true });
    [-0.26, 0.26].forEach(rx => {
      // 뚜껑 앞·위·뒤를 가로지르는 삼베 끈 2줄
      const frontRope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 6), ropeMat);
      frontRope.position.set(rx, 0.085, 0.395);
      frontRope.rotation.x = -0.32;
      const topRope = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.72), ropeMat);
      topRope.position.set(rx, 0.178, 0.0);
      const backRope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 6), ropeMat);
      backRope.position.set(rx, 0.085, -0.395);
      backRope.rotation.x = 0.32;
      const knot = makeClayPart(new THREE.DodecahedronGeometry(0.042, 0), '#bfa476', rx, 0.07, 0.39, { nonCached: true, castShadow: false });
      const tailL = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.11, 5), ropeMat);
      tailL.position.set(rx - 0.028, 0.022, 0.415);
      tailL.rotation.z = 0.42;
      const tailR = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.11, 5), ropeMat);
      tailR.position.set(rx + 0.028, 0.022, 0.415);
      tailR.rotation.z = -0.42;
      lidGrp.add(frontRope, topRope, backRope, knot, tailL, tailR);
    });
    grp.add(lidGrp);
    grp.userData.lidGrp = lidGrp;

    // 7) 부드러운 후광 고리 (강물 위 시인성 보조 — 건져 올릴 때 서서히 숨김)
    const glowRingMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.90, 1.18, 20), glowRingMat);
    glowRing.rotation.x = -Math.PI * 0.5;
    glowRing.position.y = 0.06;
    glowRing.userData._noWallFade = true;
    grp.add(glowRing);
    grp.userData.glowRing = glowRing;
    grp.userData.glowRingMat = glowRingMat;

    // 게임 시작 시 뚜껑은 100% 닫힌 상태!
    setBasketLidOpen(grp, 0);
    return grp;
  }

  const _egyptHeadwearCapCache = {};
  function getEgyptianHeadwearCapGeo(variant = 'royal_wig') {
    if (_egyptHeadwearCapCache[variant]) return _egyptHeadwearCapCache[variant];
    const isNemes = (variant === 'nemes');
    const isNubian = (variant === 'nubian_short');
    const isBob = (variant === 'bob_wig');
    const isDuplex = (variant === 'duplex_wig');
    const cols = 16;
    const rows = 6;
    const outerRings = [];
    const innerRings = [];
    const apexOut = isNemes
      ? [0, 0.370, -0.012]
      : (isNubian ? [0, 0.354, -0.010] : [0, 0.364, -0.012]);
    const apexIn = [0, 0.256, -0.008];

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
        const cornerBulge = Math.max(0, cosP) * Math.pow(Math.sin(phi * 2), 2) * 0.022;

        let thetaMax;
        if (isNemes) {
          thetaMax = 0.94 * frontMask + 2.26 * backMask + 1.72 * sideMask;
        } else if (isNubian) {
          thetaMax = 1.02 * frontMask + 2.12 * backMask + 1.56 * sideMask - earZone * 0.24;
        } else if (isBob) {
          thetaMax = 1.05 * frontMask + 2.22 * backMask + 1.82 * sideMask;
        } else if (isDuplex) {
          thetaMax = 1.04 * frontMask + 2.18 * backMask + 1.66 * sideMask;
        } else {
          // royal_wig
          thetaMax = 1.04 * frontMask + 2.24 * backMask + 1.76 * sideMask;
        }

        const theta = vFrac * thetaMax;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        let ridge = 0;
        if (isNubian) {
          ridge = 0.006 * Math.sin(vFrac * Math.PI * 5) + 0.004 * Math.cos(phi * 8);
        } else if (!isNemes) {
          ridge = 0.006 * Math.cos(phi * 10) * (1 - frontMask * 0.45);
        }
        const backVol = backMask * Math.sin(vFrac * Math.PI) * (isNemes ? 0.040 : (isNubian ? 0.032 : 0.048));
        const thick = (isNubian ? 0.030 : 0.036) * (0.82 + 0.24 * Math.sin(vFrac * Math.PI)) + ridge;
        const browLift = Math.sin(vFrac * Math.PI) * (0.018 * frontMask + 0.012 * sideMask);

        const rx = (isNemes ? 0.306 : (isNubian ? 0.304 : 0.310)) + thick + cornerBulge;
        const ry = (isNemes ? 0.318 : (isNubian ? 0.312 : 0.314)) + thick * 0.86;
        const rz = (isNemes ? 0.298 : (isNubian ? 0.296 : 0.300)) + thick + backVol + cornerBulge;
        const zOff = -0.007;

        let ox = sinP * sinT * (rx + browLift);
        const oy = cosT * ry + 0.018;
        let oz = cosP * sinT * (rz + browLift) + zOff;

        if (r === rows && backMask > 0.25) {
          ox *= isBob ? 0.94 : 0.90;
          oz += 0.016 * backMask;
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
    _egyptHeadwearCapCache[variant] = geo;
    return geo;
  }

  function addFittedHeadband(head, y, radiusX, radiusZ, tubeR, colorHex, zOff = -0.007) {
    const band = makeClayPart(new THREE.TorusGeometry(radiusX, tubeR, 6, 18), colorHex, 0, y, zOff, { castShadow: false });
    band.rotation.x = Math.PI * 0.5;
    band.scale.set(1.0, radiusZ / Math.max(0.01, radiusX), 1.0);
    head.add(band);
    return band;
  }

  function createLowPolyPersonVariant(opts) {
    if (!hasEp4TurnaroundRig()) {
      return (typeof createLowPolyPersonMesh === 'function')
        ? createLowPolyPersonMesh(opts.fallbackPreset || 'villager', 0)
        : new THREE.Group();
    }
    const g = new THREE.Group();
    const lLeg = createTurnaroundDiscipleLeg(true, opts);
    const rLeg = createTurnaroundDiscipleLeg(false, opts);
    const skirt = makeClayPart(getPleatedAlineSkirtGeo(), opts.robe, 0, 0.58, 0);
    const pelvisBridge = makeClayPart(new THREE.IcosahedronGeometry(0.238, 1), opts.robe, 0, 0.94, 0, { nonCached: true, castShadow: false });
    pelvisBridge.scale.set(1.05, 0.72, 0.74);
    g.add(pelvisBridge);
    const waistTuck = makeClayPart(new THREE.IcosahedronGeometry(0.222, 1), opts.bodice || opts.robe, 0, 0.98, 0, { nonCached: true, castShadow: false });
    waistTuck.scale.set(1.04, 0.60, 0.74);
    const bodice = makeClayPart(getAnatomicalUpperTorsoGeo(), opts.bodice || opts.robe, 0, 1.24, 0);
    const neck = makeClayPart(new THREE.CylinderGeometry(0.086, 0.104, 0.21, 8), opts.skin, 0, 1.59, 0, { castShadow: false });
    const belt = makeClayPart(new THREE.CylinderGeometry(0.252, 0.258, 0.10, 10), opts.belt || '#92400e', 0, 0.99, 0);
    belt.scale.set(1.06, 1.0, 0.76);
    const lArm = createTurnaroundDiscipleArm(true, opts);
    const rArm = createTurnaroundDiscipleArm(false, opts);
    const head = new THREE.Group();
    head.name = 'headPivot';
    head.position.set(0, 1.88, 0);
    addStandardFaceToHead(
      head,
      opts.skin,
      opts.eye || '#1c1917',
      opts.brow || opts.hair || '#292524',
      opts.mouth || (opts.isFemale ? '#d97777' : '#b9775e'),
      Boolean(opts.isFemale),
      { egyptianKohl: opts.headStyle === 'princess', expression: opts.expression || '' }
    );
    if (opts.withRod) {
      const rGrip = rArm.getObjectByName('gripPoint');
      if (rGrip) {
        const rod = makeClayPart(new THREE.CylinderGeometry(0.022, 0.018, 0.78, 6), '#5c371c', 0, -0.02, 0.28, { castShadow: false });
        rod.rotation.x = Math.PI * 0.42;
        rGrip.add(rod);
      }
    }

    const extras = [waistTuck, bodice, neck, belt, lArm, rArm, head];
    if (opts.headStyle === 'princess') {
      // 이집트 공주 전용 다층 황금·청록·청금석·산호빛 넓은 목걸이(Usekh) & 청록 허리 장식 리본 & 황금 팔찌 (Z-파이팅 방지 단차 분리)
      const colGold = makeClayPart(new THREE.CylinderGeometry(0.20, 0.34, 0.088, 12), '#facc15', 0, 1.455, 0.01);
      colGold.scale.set(1.06, 1.0, 0.80);
      const colTurq = makeClayPart(new THREE.CylinderGeometry(0.20, 0.30, 0.046, 12), '#06b6d4', 0, 1.488, 0.013, { castShadow: false });
      colTurq.scale.set(1.11, 1.0, 0.85);
      const colLapis = makeClayPart(new THREE.CylinderGeometry(0.185, 0.255, 0.038, 12), '#0284c7', 0, 1.514, 0.014, { castShadow: false });
      colLapis.scale.set(1.09, 1.0, 0.83);
      const colCoral = makeClayPart(new THREE.CylinderGeometry(0.155, 0.205, 0.034, 12), '#f43f5e', 0, 1.540, 0.014, { castShadow: false });
      colCoral.scale.set(1.07, 1.0, 0.81);
      const sashFront = makeClayPart(new THREE.BoxGeometry(0.14, 0.64, 0.05), '#06b6d4', 0, 0.62, 0.205, { castShadow: false });
      const sashTrim = makeClayPart(new THREE.BoxGeometry(0.165, 0.06, 0.06), '#facc15', 0, 0.32, 0.21, { castShadow: false });
      const sashGem = makeClayPart(new THREE.OctahedronGeometry(0.052, 0), '#facc15', 0, 0.99, 0.215, { castShadow: false });
      extras.push(colGold, colTurq, colLapis, colCoral, sashGem);
      g.add(sashFront, sashTrim);
      [lArm, rArm].forEach(arm => {
        const ep = arm.getObjectByName('elbowPivot');
        if (ep) {
          ep.add(makeClayPart(new THREE.CylinderGeometry(0.086, 0.082, 0.065, 8), '#facc15', 0, -0.05, 0, { castShadow: false }));
        }
      });
    } else if (opts.usekhGold) {
      const col = makeClayPart(new THREE.CylinderGeometry(0.18, 0.30, 0.11, 10), opts.usekhGold, 0, 1.48, 0.01);
      col.scale.set(1.05, 1.0, 0.80);
      extras.push(col);
    }

    if (opts.headStyle === 'princess') {
      // 이집트 공주: 신왕국 삼분 땋은 무거운 가발(Tripartite Wig) + 황금 세셋 디아뎀 + 우라에우스/연꽃 장식 + 황금 귀걸이
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('royal_wig'), '#181412', 0, 0, 0);
      const backHair = makeClayPart(new THREE.CylinderGeometry(0.24, 0.34, 0.56, 8), '#181412', 0, -0.14, -0.22);
      backHair.scale.set(1.06, 1.0, 0.34);
      const lockL = makeClayPart(new THREE.CylinderGeometry(0.072, 0.102, 0.52, 8), '#181412', -0.268, -0.15, -0.02);
      const lockR = makeClayPart(new THREE.CylinderGeometry(0.072, 0.102, 0.52, 8), '#181412', 0.268, -0.15, -0.02);
      const beadL1 = makeClayPart(new THREE.TorusGeometry(0.088, 0.016, 5, 10), '#facc15', -0.268, -0.14, -0.02, { castShadow: false });
      beadL1.rotation.x = Math.PI * 0.5;
      const beadR1 = makeClayPart(new THREE.TorusGeometry(0.088, 0.016, 5, 10), '#facc15', 0.268, -0.14, -0.02, { castShadow: false });
      beadR1.rotation.x = Math.PI * 0.5;
      const beadL2 = makeClayPart(new THREE.TorusGeometry(0.098, 0.016, 5, 10), '#06b6d4', -0.268, -0.32, -0.02, { castShadow: false });
      beadL2.rotation.x = Math.PI * 0.5;
      const beadR2 = makeClayPart(new THREE.TorusGeometry(0.098, 0.016, 5, 10), '#06b6d4', 0.268, -0.32, -0.02, { castShadow: false });
      beadR2.rotation.x = Math.PI * 0.5;
      const earRingL = makeClayPart(new THREE.TorusGeometry(0.048, 0.012, 5, 12), '#facc15', -0.288, -0.075, -0.02, { castShadow: false });
      earRingL.rotation.y = Math.PI * 0.5;
      const earRingR = makeClayPart(new THREE.TorusGeometry(0.048, 0.012, 5, 12), '#facc15', 0.288, -0.075, -0.02, { castShadow: false });
      earRingR.rotation.y = Math.PI * 0.5;
      addFittedHeadband(head, 0.175, 0.330, 0.326, 0.024, '#facc15', -0.007);
      const lotusGem = makeClayPart(new THREE.ConeGeometry(0.056, 0.14, 5), '#06b6d4', 0, 0.26, 0.295, { castShadow: false });
      const fanCrest = makeClayPart(new THREE.BoxGeometry(0.14, 0.055, 0.032), '#facc15', 0, 0.215, 0.300, { castShadow: false });
      const uraeusStem = makeClayPart(new THREE.CylinderGeometry(0.016, 0.022, 0.09, 6), '#facc15', 0, 0.24, 0.312, { castShadow: false });
      head.add(cap, backHair, lockL, lockR, beadL1, beadR1, beadL2, beadR2, earRingL, earRingR, lotusGem, fanCrest, uraeusStem);
    } else if (opts.headStyle === 'maid') {
      // 시녀 1번: 신왕국 사다리꼴 단발 가발(Enveloping Bob Wig) + 청록 리본 & 연꽃 봉오리 장식
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('bob_wig'), '#1c1917', 0, 0, 0);
      const backHair = makeClayPart(new THREE.CylinderGeometry(0.23, 0.33, 0.44, 8), '#1c1917', 0, -0.10, -0.21);
      backHair.scale.set(1.04, 1.0, 0.34);
      const panelL = makeClayPart(new THREE.BoxGeometry(0.11, 0.38, 0.20), '#1c1917', -0.255, -0.10, -0.06);
      panelL.rotation.z = -0.14;
      const panelR = makeClayPart(new THREE.BoxGeometry(0.11, 0.38, 0.20), '#1c1917', 0.255, -0.10, -0.06);
      panelR.rotation.z = 0.14;
      addFittedHeadband(head, 0.172, 0.328, 0.324, 0.020, '#38bdf8', -0.007);
      const lotusBud = makeClayPart(new THREE.ConeGeometry(0.036, 0.09, 5), '#fef9c3', 0.14, 0.195, 0.285, { castShadow: false });
      lotusBud.rotation.set(0.35, 0, -0.28);
      const budBase = makeClayPart(new THREE.CylinderGeometry(0.022, 0.016, 0.03, 6), '#facc15', 0.132, 0.165, 0.278, { castShadow: false });
      head.add(cap, backHair, panelL, panelR, lotusBud, budBase);
    } else if (opts.headStyle === 'maid_braid') {
      // 시녀 2번: 층진 땋은 중단발 가발 + 황금·상아색 머리띠 & 뒤 리본
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('royal_wig'), '#241c18', 0, 0, 0);
      const backHair = makeClayPart(new THREE.CylinderGeometry(0.22, 0.30, 0.48, 8), '#241c18', 0, -0.12, -0.21);
      backHair.scale.set(1.02, 1.0, 0.34);
      const braidL = makeClayPart(new THREE.CylinderGeometry(0.062, 0.078, 0.44, 7), '#241c18', -0.256, -0.13, -0.04);
      const braidR = makeClayPart(new THREE.CylinderGeometry(0.062, 0.078, 0.44, 7), '#241c18', 0.256, -0.13, -0.04);
      const tieL = makeClayPart(new THREE.TorusGeometry(0.074, 0.014, 5, 10), '#facc15', -0.256, -0.28, -0.04, { castShadow: false });
      tieL.rotation.x = Math.PI * 0.5;
      const tieR = makeClayPart(new THREE.TorusGeometry(0.074, 0.014, 5, 10), '#fef3c7', 0.256, -0.28, -0.04, { castShadow: false });
      tieR.rotation.x = Math.PI * 0.5;
      addFittedHeadband(head, 0.172, 0.328, 0.324, 0.018, '#facc15', -0.007);
      addFittedHeadband(head, 0.188, 0.324, 0.320, 0.012, '#38bdf8', -0.007);
      const tailL = makeClayPart(new THREE.BoxGeometry(0.036, 0.22, 0.018), '#38bdf8', -0.04, 0.06, -0.32, { castShadow: false });
      tailL.rotation.z = 0.16;
      const tailR = makeClayPart(new THREE.BoxGeometry(0.036, 0.22, 0.018), '#facc15', 0.04, 0.06, -0.32, { castShadow: false });
      tailR.rotation.z = -0.16;
      head.add(cap, backHair, braidL, braidR, tieL, tieR, tailL, tailR);
    } else if (opts.headStyle === 'official') {
      // 왕궁 서기관/고관: 2단 층진 이중 가발(Duplex Shoulder Wig) + 청금석·황금 서클릿
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('duplex_wig'), '#1b1715', 0, 0, 0);
      const backDrape = makeClayPart(new THREE.CylinderGeometry(0.24, 0.32, 0.42, 8), '#1b1715', 0, -0.10, -0.21);
      backDrape.scale.set(1.06, 1.0, 0.36);
      const lapL = makeClayPart(new THREE.BoxGeometry(0.125, 0.36, 0.20), '#1b1715', -0.258, -0.11, -0.05);
      lapL.rotation.z = -0.18;
      const lapR = makeClayPart(new THREE.BoxGeometry(0.125, 0.36, 0.20), '#1b1715', 0.258, -0.11, -0.05);
      lapR.rotation.z = 0.18;
      const upperFlareL = makeClayPart(new THREE.BoxGeometry(0.10, 0.20, 0.22), '#26201d', -0.272, 0.01, -0.06);
      upperFlareL.rotation.z = -0.10;
      const upperFlareR = makeClayPart(new THREE.BoxGeometry(0.10, 0.20, 0.22), '#26201d', 0.272, 0.01, -0.06);
      upperFlareR.rotation.z = 0.10;
      addFittedHeadband(head, 0.172, 0.326, 0.322, 0.018, '#0284c7', -0.007);
      addFittedHeadband(head, 0.186, 0.322, 0.318, 0.012, '#facc15', -0.007);
      head.add(cap, backDrape, lapL, lapR, upperFlareL, upperFlareR);
    } else if (opts.headStyle === 'shaven_royal') {
      // 왕실 타조 깃털 시종 좌측: 고증 삭발 두상 + 황금·청록 왕실 머리띠 & 목 뒤 리본
      addFittedHeadband(head, 0.155, 0.295, 0.268, 0.019, '#facc15', -0.004);
      addFittedHeadband(head, 0.155, 0.300, 0.273, 0.009, '#06b6d4', -0.004);
      const ribbonL = makeClayPart(new THREE.BoxGeometry(0.036, 0.26, 0.018), '#facc15', -0.036, 0.03, -0.255, { castShadow: false });
      ribbonL.rotation.z = 0.14;
      const ribbonR = makeClayPart(new THREE.BoxGeometry(0.036, 0.26, 0.018), '#06b6d4', 0.036, 0.03, -0.255, { castShadow: false });
      ribbonR.rotation.z = -0.14;
      head.add(ribbonL, ribbonR);
    } else if (opts.headStyle === 'nubian_wig') {
      // 왕실 타조 깃털 시종 우측: 짧은 누비안 곱슬 가발(Short Nubian Round Wig) + 황금·진홍 머리띠
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('nubian_short'), '#181513', 0, 0, 0);
      const napeRoll = makeClayPart(new THREE.BoxGeometry(0.36, 0.18, 0.14), '#181513', 0, -0.06, -0.22);
      addFittedHeadband(head, 0.168, 0.322, 0.318, 0.017, '#facc15', -0.007);
      addFittedHeadband(head, 0.182, 0.318, 0.314, 0.010, '#dc2626', -0.007);
      head.add(cap, napeRoll);
    } else if (opts.headStyle === 'shaven') {
      // 정원 관리인: 깔끔한 삭발 두상 + 실용적인 베이지/갈색 세마포 머리띠 & 매듭
      addFittedHeadband(head, 0.152, 0.295, 0.268, 0.020, '#d6c3a5', -0.004);
      addFittedHeadband(head, 0.152, 0.300, 0.273, 0.009, '#92400e', -0.004);
      const knot = makeClayPart(new THREE.DodecahedronGeometry(0.042, 0), '#d6c3a5', 0, 0.14, -0.262, { castShadow: false });
      const tail = makeClayPart(new THREE.BoxGeometry(0.055, 0.18, 0.022), '#c8b291', 0.02, 0.05, -0.270, { castShadow: false });
      tail.rotation.z = -0.18;
      head.add(knot, tail);
    } else if (opts.headStyle === 'pharaoh') {
      // 바로 왕: 청색·황금 부채꼴 네메스(Nemes) 두건 + 우라에우스 코브라 + 이중관(Pschent)
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('nemes'), '#0284c7', 0, 0, 0);
      const backCloth = makeClayPart(new THREE.CylinderGeometry(0.28, 0.24, 0.50, 8), '#0284c7', 0, -0.09, -0.22);
      backCloth.scale.set(1.12, 1.0, 0.34);
      const wingL = makeClayPart(new THREE.BoxGeometry(0.16, 0.36, 0.18), '#0284c7', -0.31, 0.02, -0.07);
      wingL.rotation.z = -0.28;
      const wingR = makeClayPart(new THREE.BoxGeometry(0.16, 0.36, 0.18), '#0284c7', 0.31, 0.02, -0.07);
      wingR.rotation.z = 0.28;
      const wingStripeL = makeClayPart(new THREE.BoxGeometry(0.17, 0.042, 0.19), '#facc15', -0.31, 0.04, -0.07, { castShadow: false });
      wingStripeL.rotation.z = -0.28;
      const wingStripeR = makeClayPart(new THREE.BoxGeometry(0.17, 0.042, 0.19), '#facc15', 0.31, 0.04, -0.07, { castShadow: false });
      wingStripeR.rotation.z = 0.28;
      const lappetL = makeClayPart(new THREE.BoxGeometry(0.11, 0.42, 0.13), '#facc15', -0.255, -0.15, 0.03);
      const lappetR = makeClayPart(new THREE.BoxGeometry(0.11, 0.42, 0.13), '#facc15', 0.255, -0.15, 0.03);
      const lappetBandL = makeClayPart(new THREE.BoxGeometry(0.118, 0.06, 0.138), '#0284c7', -0.255, -0.20, 0.03, { castShadow: false });
      const lappetBandR = makeClayPart(new THREE.BoxGeometry(0.118, 0.06, 0.138), '#0284c7', 0.255, -0.20, 0.03, { castShadow: false });
      addFittedHeadband(head, 0.188, 0.332, 0.326, 0.026, '#facc15', -0.007);
      const uraeus = makeClayPart(new THREE.CylinderGeometry(0.024, 0.036, 0.12, 6), '#facc15', 0, 0.23, 0.310, { castShadow: false });
      const uraeusHood = makeClayPart(new THREE.BoxGeometry(0.074, 0.056, 0.026), '#facc15', 0, 0.27, 0.312, { castShadow: false });
      const whiteCrown = makeClayPart(new THREE.CylinderGeometry(0.11, 0.20, 0.42, 8), '#f8fafc', 0, 0.38, -0.01, { castShadow: false });
      const redTrim = makeClayPart(new THREE.CylinderGeometry(0.22, 0.24, 0.12, 8), '#dc2626', 0, 0.24, -0.01, { castShadow: false });
      head.add(cap, backCloth, wingL, wingR, wingStripeL, wingStripeR, lappetL, lappetR, lappetBandL, lappetBandR, uraeus, uraeusHood, redTrim, whiteCrown);
    } else if (opts.headStyle === 'guard') {
      // 경비병·감독관: 단정한 카트(Khat) 전사 두건 + 전사 머리띠
      const hcColor = opts.headcloth || '#f8fafc';
      const cap = makeClayPart(getEgyptianHeadwearCapGeo('nemes'), hcColor, 0, 0, 0);
      const backCloth = makeClayPart(new THREE.CylinderGeometry(0.25, 0.33, 0.44, 8), hcColor, 0, -0.05, -0.17);
      backCloth.scale.set(1.04, 1.0, 0.56);
      const bandColor = (opts.expression === 'angry') ? '#b91c1c' : '#1d4ed8';
      addFittedHeadband(head, 0.184, 0.330, 0.324, 0.024, bandColor, -0.007);
      head.add(cap, backCloth);
      const rGrip = rArm.getObjectByName('gripPoint');
      if (rGrip && !opts.withRod) {
        const spear = new THREE.Group();
        spear.rotation.x = 0.20;
        addCylinder(spear, 0.024, 0.024, 2.25, 6, '#5c3a1e', 0, 0.22, 0.03);
        const tip = makeClayPart(new THREE.ConeGeometry(0.062, 0.28, 4), '#cbd5e1', 0, 1.44, 0.03, { castShadow: false });
        spear.add(tip);
        rGrip.add(spear);
      }
    } else if (opts.headStyle === 'hebrew') {
      const hc = makeClayPart(getEgyptianHeadwearCapGeo('nemes'), opts.headcloth || '#d6c3a5', 0, 0, 0);
      const hcBack = makeClayPart(new THREE.CylinderGeometry(0.24, 0.30, 0.38, 8), opts.headcloth || '#d6c3a5', 0, -0.05, -0.18);
      hcBack.scale.set(1.02, 1.0, 0.48);
      addFittedHeadband(head, 0.184, 0.328, 0.322, 0.022, '#78563a', -0.007);
      const beard = makeClayPart(new THREE.DodecahedronGeometry(0.17, 0), opts.hair || '#3f2e1f', 0, -0.20, 0.14);
      beard.scale.set(1.0, 0.95, 0.65);
      head.add(hc, hcBack, beard);
    } else {
      const hairCap = makeClayPart(getEgyptianHeadwearCapGeo('nubian_short'), opts.hair || '#292524', 0, 0, 0);
      head.add(hairCap);
    }

    g.add(lLeg, rLeg, skirt);
    wrapUpperBodyWithTorsoPivot(g, extras);
    const sc = opts.scale || 1.0;
    g.scale.setScalar(sc);
    g.userData = collectCharacterJointRig(g, { walkPhase: Math.random() * 4.0 });
    return g;
  }

  function mergeNonIndexedGeometries(geos) {
    if (!geos || geos.length === 0) return null;
    const normalized = [];
    let totalVerts = 0;
    for (let i = 0; i < geos.length; i++) {
      const src = geos[i];
      if (!src) continue;
      const g = src.index ? src.toNonIndexed() : src;
      const pos = g.attributes && g.attributes.position;
      if (pos && pos.count > 0) {
        normalized.push({ g, src, count: pos.count, arr: pos.array });
        totalVerts += pos.count;
      } else {
        if (g !== src) g.dispose();
        src.dispose();
      }
    }
    if (totalVerts === 0) return null;
    const out = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (let i = 0; i < normalized.length; i++) {
      const item = normalized[i];
      out.set(item.arr, offset);
      offset += item.count * 3;
      if (item.g !== item.src) item.g.dispose();
      item.src.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(out, 3));
    merged.computeVertexNormals();
    return merged;
  }

  function createTallReedCluster(x, z, scale = 1.0, opts = {}) {
    const grp = new THREE.Group();
    const y = getExodusHiddenGroundHeight(x, z);
    const enableFade = Boolean(opts && opts.enableFade);
    let seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
    const nextRand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const stalkDarkGeos = [];
    const stalkLightGeos = [];
    const cattailGeos = [];
    const papyrusGeos = [];

    const m4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3(1, 1, 1);

    // 하단 저층 수풀 덩어리 3개 (바닥 빈틈 차단)
    for (let t = 0; t < 3; t++) {
      const ang = (t / 3) * Math.PI * 2 + nextRand() * 0.65;
      const rad = (0.25 + nextRand() * 0.70) * scale;
      const tr = (0.42 + nextRand() * 0.14) * scale;
      const tuft = new THREE.IcosahedronGeometry(tr, 0);
      euler.set(0, nextRand() * Math.PI, 0);
      quat.setFromEuler(euler);
      pos.set(Math.cos(ang) * rad, 0.26 * scale, Math.sin(ang) * rad);
      scl.set(1.18, 0.56, 1.18);
      m4.compose(pos, quat, scl);
      tuft.applyMatrix4(m4);
      stalkLightGeos.push(tuft);
    }

    // 짙은 녹색 줄기 10가닥 + 부들(cattail) 이삭 10개
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + nextRand() * 0.42;
      const rad = (0.15 + nextRand() * 1.35) * scale;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      const h = (2.0 + nextRand() * 1.1) * scale;
      const leanMag = 0.08 + nextRand() * 0.16;
      const leanX = Math.sin(ang) * leanMag;
      const leanZ = -Math.cos(ang) * leanMag;
      const stalk = new THREE.CylinderGeometry(0.030 * scale, 0.056 * scale, h, 5);
      euler.set(leanX, ang, leanZ);
      quat.setFromEuler(euler);
      pos.set(sx, h * 0.48, sz);
      scl.set(1, 1, 1);
      m4.compose(pos, quat, scl);
      stalk.applyMatrix4(m4);
      stalkDarkGeos.push(stalk);

      const headOff = new THREE.Vector3(0, h * 0.39, 0).applyQuaternion(quat);
      const headGeo = new THREE.CylinderGeometry(0.068 * scale, 0.064 * scale, 0.38 * scale, 6);
      pos.set(sx + headOff.x, h * 0.48 + headOff.y, sz + headOff.z);
      m4.compose(pos, quat, scl);
      headGeo.applyMatrix4(m4);
      cattailGeos.push(headGeo);
    }

    // 밝은 올리브 줄기 10가닥 + 최상단 파피루스 우산형 깃털 이삭 7개
    for (let i = 0; i < 10; i++) {
      const ang = ((i + 0.5) / 10) * Math.PI * 2 + nextRand() * 0.45;
      const rad = (0.20 + nextRand() * 1.30) * scale;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      const h = (1.8 + nextRand() * 1.05) * scale;
      const leanMag = 0.09 + nextRand() * 0.15;
      const leanX = Math.sin(ang) * leanMag;
      const leanZ = -Math.cos(ang) * leanMag;
      const stalk = new THREE.CylinderGeometry(0.028 * scale, 0.050 * scale, h, 5);
      euler.set(leanX, ang, leanZ);
      quat.setFromEuler(euler);
      pos.set(sx, h * 0.48, sz);
      scl.set(1, 1, 1);
      m4.compose(pos, quat, scl);
      stalk.applyMatrix4(m4);
      stalkLightGeos.push(stalk);

      if (i < 7) {
        const topVec = new THREE.Vector3(0, h * 0.50, 0).applyQuaternion(quat);
        const tx = sx + topVec.x;
        const ty = h * 0.48 + topVec.y;
        const tz = sz + topVec.z;
        const crown = new THREE.DodecahedronGeometry(0.08 * scale, 0);
        m4.compose(new THREE.Vector3(tx, ty, tz), new THREE.Quaternion(), scl);
        crown.applyMatrix4(m4);
        papyrusGeos.push(crown);
        for (let b = 0; b < 5; b++) {
          const bAng = (b / 5) * Math.PI * 2 + nextRand() * 0.3;
          const bract = new THREE.BoxGeometry(0.035 * scale, 0.32 * scale, 0.024 * scale);
          const bractQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.78, bAng, 0, 'YXZ'));
          const off = new THREE.Vector3(0, 0.15 * scale, 0).applyQuaternion(bractQ);
          m4.compose(new THREE.Vector3(tx + off.x, ty + off.y, tz + off.z), bractQ, scl);
          bract.applyMatrix4(m4);
          papyrusGeos.push(bract);
        }
      }
    }

    // 활처럼 휘어지는 넓은 갈대 잎사귀 18장
    for (let l = 0; l < 18; l++) {
      const ang = (l / 18) * Math.PI * 2 + nextRand() * 0.35;
      const rad = (0.18 + nextRand() * 1.25) * scale;
      const bladeH = (0.78 + nextRand() * 0.65) * scale;
      const baseH = (0.40 + nextRand() * 1.05) * scale;
      const tilt = 0.35 + nextRand() * 0.47;
      const blade = new THREE.BoxGeometry(0.10 * scale, bladeH, 0.024 * scale);
      const bladeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ang, 0, 'YXZ'));
      pos.set(Math.cos(ang) * rad, baseH, Math.sin(ang) * rad);
      scl.set(1, 1, 1);
      m4.compose(pos, bladeQ, scl);
      blade.applyMatrix4(m4);
      stalkLightGeos.push(blade);
    }

    const buckets = [
      { geos: stalkDarkGeos, color: '#3f6212' },
      { geos: stalkLightGeos, color: '#65a30d' },
      { geos: cattailGeos, color: '#713f12' },
      { geos: papyrusGeos, color: '#84cc16' }
    ];
    const foliageMats = [];
    for (let b = 0; b < buckets.length; b++) {
      const merged = mergeNonIndexedGeometries(buckets[b].geos);
      if (!merged) continue;
      const mat = makeMatteMat(buckets[b].color, { nonCached: true });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData._noWallFade = true;
      grp.add(mesh);
      if (enableFade) foliageMats.push(mat);
    }

    grp.position.set(x, y, z);
    grp.userData._noWallFade = true;
    worldGroup.add(grp);
    return {
      grp,
      foliageMats,
      visualRadius: 1.78 * scale,
      baseY: y,
      topY: y + 3.15 * scale
    };
  }

  function createPart1ActionSpotMarker(wx, wz, baseColorHex) {
    const grp = new THREE.Group();
    const wy = getPart1Height(wx, wz);
    const slopeZ = Math.atan2(getPart1Height(wx + 1.2, wz) - getPart1Height(wx - 1.2, wz), 2.4);

    const ringPivot = new THREE.Group();
    ringPivot.position.y = 0.16;
    ringPivot.rotation.z = slopeZ;

    const ringMat = new THREE.MeshBasicMaterial({
      color: baseColorHex, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.32, 24), ringMat);
    ringMesh.rotation.x = -Math.PI * 0.5;
    ringMesh.userData._noWallFade = true;

    const discMat = new THREE.MeshBasicMaterial({
      color: baseColorHex, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
    });
    const discMesh = new THREE.Mesh(new THREE.CircleGeometry(0.90, 20), discMat);
    discMesh.rotation.x = -Math.PI * 0.5;
    discMesh.userData._noWallFade = true;
    ringPivot.add(ringMesh, discMesh);

    const arrowGrp = new THREE.Group();
    arrowGrp.position.y = 2.05;
    const arrowMat = makeMatteMat(baseColorHex, { nonCached: true, emissive: baseColorHex, emissiveIntensity: 0.35 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.58, 4), arrowMat);
    cone.rotation.x = Math.PI;
    cone.castShadow = false;
    cone.userData._noWallFade = true;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 14), arrowMat);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.y = 0.36;
    halo.castShadow = false;
    halo.userData._noWallFade = true;
    arrowGrp.add(cone, halo);

    grp.add(ringPivot, arrowGrp);
    grp.position.set(wx, wy, wz);
    grp.userData._noWallFade = true;
    worldGroup.add(grp);
    return { grp, ringPivot, ringMat, discMat, arrowGrp, arrowMat, baseColor: baseColorHex };
  }

  function updatePart1ActionSpotMarker(marker, now, visible, active) {
    if (!marker || !marker.grp) return;
    marker.grp.visible = Boolean(visible);
    if (!visible) return;
    const pulse = active
      ? (1.14 + Math.sin(now * 0.009) * 0.10)
      : (1.0 + Math.sin(now * 0.0042) * 0.08);
    marker.ringPivot.scale.set(pulse, 1, pulse);
    const colHex = active
      ? (marker.baseColor === 0xfbbf24 ? 0xfef08a : 0x4ade80)
      : marker.baseColor;
    marker.ringMat.color.setHex(colHex);
    marker.ringMat.opacity = active ? 0.96 : 0.72;
    marker.discMat.color.setHex(colHex);
    marker.discMat.opacity = active ? 0.34 : 0.16;
    marker.arrowMat.color.setHex(colHex);
    marker.arrowMat.emissive.setHex(colHex);
    marker.arrowMat.emissiveIntensity = active ? 0.65 : 0.30;
    marker.arrowGrp.position.y = (active ? 2.15 : 2.05) + Math.sin(now * (active ? 0.0095 : 0.0048)) * (active ? 0.24 : 0.16);
    marker.arrowGrp.rotation.y = now * (active ? 0.0032 : 0.0016);
    const aScale = active ? 1.18 : 1.0;
    marker.arrowGrp.scale.setScalar(aScale);
  }

  function updatePart1ReedOcclusionFade(dt, forceOpaque = false) {
    if (!partReeds || partReeds.length === 0) return;
    const hasCam = (typeof camera !== 'undefined' && camera && camera.position);
    const hasPlayer = (typeof playerPos !== 'undefined' && playerPos);
    const cam = hasCam ? camera.position : null;
    const px = hasPlayer ? playerPos.x : 0;
    const py = hasPlayer ? (playerPos.y + (hs && hs.p1Crouching ? 0.62 : 0.95)) : 0.8;
    const pz = hasPlayer ? playerPos.z : 0;
    const dxCP = hasCam ? (px - cam.x) : 0;
    const dzCP = hasCam ? (pz - cam.z) : 0;
    const lenSqXZ = dxCP * dxCP + dzCP * dzCP;
    const lerpAlpha = Math.min(1, Math.max(0.05, dt * 10));

    for (let i = 0; i < partReeds.length; i++) {
      const rd = partReeds[i];
      if (!rd || !rd.foliageMats || rd.foliageMats.length === 0) continue;
      let targetOp = 1.0;
      if (!forceOpaque && hasPlayer) {
        const distP = Math.hypot(rd.x - px, rd.z - pz);
        if (distP < 2.25) {
          targetOp = Math.min(targetOp, distP < 1.35 ? 0.30 : 0.36);
        }
        if (hasCam && lenSqXZ > 0.04) {
          const tRaw = ((rd.x - cam.x) * dxCP + (rd.z - cam.z) * dzCP) / lenSqXZ;
          if (tRaw >= 0.06 && tRaw <= 1.06) {
            const tClamped = Math.min(1, Math.max(0, tRaw));
            const closestX = cam.x + dxCP * tClamped;
            const closestZ = cam.z + dzCP * tClamped;
            const perpDist = Math.hypot(rd.x - closestX, rd.z - closestZ);
            const rayY = cam.y + (py - cam.y) * tClamped;
            const occR = (rd.visualR || 1.75) + 0.45;
            if (perpDist < occR && rayY <= (rd.topY || 3.2) + 0.55 && rayY >= (rd.baseY || 0) - 0.8) {
              targetOp = Math.min(targetOp, perpDist < occR * 0.55 ? 0.25 : 0.34);
            }
          }
        }
      }
      const prevOp = (typeof rd.curOpacity === 'number') ? rd.curOpacity : 1.0;
      let nextOp = prevOp + (targetOp - prevOp) * lerpAlpha;
      if (targetOp >= 0.99 && nextOp > 0.985) nextOp = 1.0;
      if (Math.abs(nextOp - prevOp) < 0.002 && targetOp === nextOp) continue;
      rd.curOpacity = nextOp;
      const wantTrans = nextOp < 0.985;
      const wantDepth = nextOp > 0.90;
      for (let m = 0; m < rd.foliageMats.length; m++) {
        const mat = rd.foliageMats[m];
        if (!mat) continue;
        let dirty = false;
        if (mat.transparent !== wantTrans) {
          mat.transparent = wantTrans;
          dirty = true;
        }
        if (mat.depthWrite !== wantDepth) {
          mat.depthWrite = wantDepth;
          dirty = true;
        }
        mat.opacity = nextOp;
        if (dirty) mat.needsUpdate = true;
      }
    }
  }

  function createLowPolyPalmMesh(x, z, scale = 1.0, registerCol = true) {
    const grp = new THREE.Group();
    const y = getExodusHiddenGroundHeight(x, z);
    const segs = 4;
    let curX = 0, curY = 0;
    for (let i = 0; i < segs; i++) {
      const h = 1.15 * scale;
      const rB = (0.34 - i * 0.05) * scale;
      const rT = (0.29 - i * 0.05) * scale;
      const lean = 0.08 * (i + 1) * scale;
      addCylinder(grp, rT, rB, h, 6, i % 2 === 0 ? '#925a2b' : '#7c481f', curX + lean * 0.4, curY + h * 0.5, 0, 0, 0, -0.07 * (i + 1));
      curX += lean * 0.85;
      curY += h * 0.92;
    }
    const crown = new THREE.Group();
    crown.position.set(curX, curY, 0);
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const frond = new THREE.Group();
      frond.rotation.y = ang;
      const leaf1 = makeClayPart(new THREE.BoxGeometry(0.62 * scale, 0.09 * scale, 1.85 * scale), f % 2 === 0 ? '#22a34a' : '#16a34a', 0, 0.25 * scale, 0.9 * scale, { castShadow: true });
      leaf1.rotation.x = 0.24;
      const leaf2 = makeClayPart(new THREE.ConeGeometry(0.32 * scale, 1.35 * scale, 4), '#4ade80', 0, -0.15 * scale, 2.0 * scale, { castShadow: false });
      leaf2.rotation.x = Math.PI * 0.5 + 0.55;
      leaf2.scale.set(1.0, 1.0, 0.26);
      frond.add(leaf1, leaf2);
      crown.add(frond);
    }
    grp.add(crown);
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    registerWallGroup(grp);
    if (registerCol) {
      registerWorldCollider(x - 0.55 * scale, x + 0.55 * scale, z - 0.55 * scale, z + 0.55 * scale);
    }
    return grp;
  }

  function createLowPolyCloud(x, y, z, scale = 1.0, colorHex = '#ffffff') {
    const grp = new THREE.Group();
    const specs = [
      { ox: 0, oy: 0, oz: 0, r: 2.2, sx: 1.5, sy: 0.65, sz: 1.1 },
      { ox: -2.0, oy: -0.2, oz: 0.3, r: 1.6, sx: 1.3, sy: 0.58, sz: 1.0 },
      { ox: 2.1, oy: -0.15, oz: -0.2, r: 1.7, sx: 1.3, sy: 0.60, sz: 1.0 }
    ];
    specs.forEach(s => {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(s.r, 1),
        makeMatteMat(colorHex, { nonCached: true })
      );
      m.position.set(s.ox, s.oy, s.oz);
      m.scale.set(s.sx, s.sy, s.sz);
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData._noWallFade = true;
      grp.add(m);
    });
    grp.position.set(x, y, z);
    grp.scale.setScalar(scale);
    worldGroup.add(grp);
    partClouds.push({ mesh: grp, speed: 0.45 + Math.random() * 0.45, baseX: x });
    return grp;
  }

  function drawEgyptianHieroglyphGlyph(ctx, glyphIdx, cx, cy, size) {
    const s = size * 0.48;
    const g = Math.abs(glyphIdx) % 8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (g === 0) {
      // 앙크(생명의 열쇠)
      ctx.strokeStyle = '#1c4e80';
      ctx.lineWidth = Math.max(2, s * 0.24);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.46, s * 0.30, s * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.04); ctx.lineTo(0, s * 0.90);
      ctx.moveTo(-s * 0.48, s * 0.14); ctx.lineTo(s * 0.48, s * 0.14);
      ctx.stroke();
    } else if (g === 1) {
      // 호루스의 눈 (우제트)
      ctx.strokeStyle = '#2c1a0e';
      ctx.lineWidth = Math.max(1.8, s * 0.17);
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.42);
      ctx.quadraticCurveTo(0, -s * 0.72, s * 0.82, -s * 0.32);
      ctx.stroke();
      ctx.fillStyle = '#f5ead2';
      ctx.beginPath();
      ctx.moveTo(-s * 0.78, -s * 0.02);
      ctx.quadraticCurveTo(0, -s * 0.48, s * 0.78, -s * 0.02);
      ctx.quadraticCurveTo(0, s * 0.40, -s * 0.78, -s * 0.02);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c4e80';
      ctx.beginPath(); ctx.arc(0, -s * 0.02, s * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.24); ctx.lineTo(-s * 0.42, s * 0.82);
      ctx.moveTo(s * 0.16, s * 0.26); ctx.quadraticCurveTo(s * 0.62, s * 0.56, s * 0.48, s * 0.84);
      ctx.stroke();
    } else if (g === 2) {
      // 나일강 물결 (무-이)
      ctx.strokeStyle = '#1c4e80';
      ctx.lineWidth = Math.max(2, s * 0.20);
      [-0.44, 0.0, 0.44].forEach(ry => {
        ctx.beginPath();
        for (let k = 0; k <= 4; k++) {
          const px = -s * 0.80 + (k / 4) * s * 1.60;
          const py = s * ry + (k % 2 === 0 ? -s * 0.14 : s * 0.14);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
    } else if (g === 3) {
      // 제드 기둥 (안정과 영원)
      ctx.fillStyle = '#1f7a75';
      ctx.strokeStyle = '#2c1a0e';
      ctx.lineWidth = Math.max(1.5, s * 0.10);
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.88);
      ctx.lineTo(-s * 0.16, -s * 0.82);
      ctx.lineTo(s * 0.16, -s * 0.82);
      ctx.lineTo(s * 0.34, s * 0.88);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      [-0.78, -0.52, -0.26, 0.0].forEach(by => {
        ctx.fillStyle = by === -0.52 ? '#cf9532' : '#1c4e80';
        ctx.fillRect(-s * 0.52, s * by, s * 1.04, s * 0.16);
        ctx.strokeRect(-s * 0.52, s * by, s * 1.04, s * 0.16);
      });
    } else if (g === 4) {
      // 태양 원반 & 뿔 (스카라브/라 모티프)
      ctx.fillStyle = '#b93822';
      ctx.strokeStyle = '#2c1a0e';
      ctx.lineWidth = Math.max(1.5, s * 0.12);
      ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a63a28';
      ctx.lineWidth = Math.max(2, s * 0.18);
      ctx.beginPath();
      ctx.arc(0, -s * 0.18, s * 0.68, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.fillStyle = '#cf9532';
      ctx.fillRect(-s * 0.48, s * 0.62, s * 0.96, s * 0.22);
    } else if (g === 5) {
      // 성스러운 매/따오기 측면
      ctx.fillStyle = '#2c1a0e';
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.48);
      ctx.quadraticCurveTo(-s * 0.18, -s * 0.25, s * 0.18, -s * 0.34);
      ctx.quadraticCurveTo(s * 0.42, -s * 0.72, s * 0.64, -s * 0.52);
      ctx.lineTo(s * 0.84, -s * 0.46);
      ctx.lineTo(s * 0.56, -s * 0.30);
      ctx.quadraticCurveTo(s * 0.52, s * 0.38, -s * 0.18, s * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2c1a0e';
      ctx.lineWidth = Math.max(1.6, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(s * 0.08, s * 0.46); ctx.lineTo(s * 0.02, s * 0.88);
      ctx.moveTo(s * 0.26, s * 0.42); ctx.lineTo(s * 0.34, s * 0.88);
      ctx.stroke();
    } else if (g === 6) {
      // 파피루스 줄기 & 꽃송이
      ctx.strokeStyle = '#2f6f3e';
      ctx.lineWidth = Math.max(2, s * 0.18);
      ctx.beginPath(); ctx.moveTo(0, s * 0.88); ctx.lineTo(0, -s * 0.20); ctx.stroke();
      ctx.fillStyle = '#1f7a75';
      ctx.strokeStyle = '#2c1a0e';
      ctx.lineWidth = Math.max(1.4, s * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.12);
      ctx.lineTo(-s * 0.52, -s * 0.76);
      ctx.quadraticCurveTo(0, -s * 0.96, s * 0.52, -s * 0.76);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // 와스 홀 & 제물 반원 빵
      ctx.strokeStyle = '#cf9532';
      ctx.lineWidth = Math.max(2, s * 0.20);
      ctx.beginPath();
      ctx.moveTo(-s * 0.30, s * 0.86); ctx.lineTo(-s * 0.30, -s * 0.72);
      ctx.lineTo(-s * 0.04, -s * 0.88);
      ctx.stroke();
      ctx.fillStyle = '#a63a28';
      ctx.strokeStyle = '#2c1a0e';
      ctx.lineWidth = Math.max(1.5, s * 0.10);
      ctx.beginPath();
      ctx.arc(s * 0.30, s * 0.42, s * 0.42, Math.PI, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawEgyptianWingedSun(ctx, cx, cy, halfSpan) {
    ctx.save();
    ctx.translate(cx, cy);
    [-1, 1].forEach(side => {
      ctx.save();
      ctx.scale(side, 1);
      // 3단 깃털 날개 (바깥 청금석 → 중간 청록 → 안쪽 테라코타)
      const layers = [
        { len: halfSpan, drop: 18, thick: 46, col: '#1c4e80', ribs: 15 },
        { len: halfSpan * 0.76, drop: 8, thick: 30, col: '#1f7a75', ribs: 12 },
        { len: halfSpan * 0.48, drop: 2, thick: 18, col: '#a63a28', ribs: 9 }
      ];
      layers.forEach((ly, li) => {
        ctx.fillStyle = ly.col;
        ctx.strokeStyle = '#2c1a0e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(22, -16 + li * 2);
        ctx.quadraticCurveTo(ly.len * 0.56, -24 + li * 4, ly.len, -10 + ly.drop);
        ctx.quadraticCurveTo(ly.len * 0.72, ly.thick - 10 + ly.drop * 0.35, 22, ly.thick * 0.56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(44, 26, 14, 0.72)';
        ctx.lineWidth = 1.4;
        for (let r = 1; r < ly.ribs; r++) {
          const t = r / ly.ribs;
          const xTop = 26 + (ly.len - 34) * t;
          const yTop = -14 + Math.sin(t * Math.PI) * -4 + ly.drop * t * 0.35;
          const xBot = 24 + (ly.len - 42) * t;
          const yBot = ly.thick * (0.52 + 0.30 * Math.sin(t * Math.PI)) - 6 + ly.drop * t * 0.4;
          ctx.beginPath();
          ctx.moveTo(xTop, yTop);
          ctx.lineTo(xBot, yBot);
          ctx.stroke();
        }
      });

      // 코브라 우라에우스
      ctx.strokeStyle = '#2c1a0e';
      ctx.fillStyle = '#cf9532';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, 6);
      ctx.quadraticCurveTo(44, 18, 42, -6);
      ctx.quadraticCurveTo(48, -22, 34, -22);
      ctx.quadraticCurveTo(28, -14, 34, 4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b93822';
      ctx.beginPath(); ctx.arc(37, -18, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 중앙 태양 원반
    ctx.fillStyle = '#cf9532';
    ctx.strokeStyle = '#2c1a0e';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b93822';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e3a73b';
    ctx.beginPath(); ctx.arc(-4, -5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEgyptianMuralFigure(ctx, x, y, opts = {}) {
    const scale = opts.scale || 1;
    const facing = opts.facing !== undefined ? opts.facing : 1;
    const role = opts.role || 'official';
    const seated = Boolean(opts.seated);
    const skin = opts.skin || '#b86239';
    const ink = '#2c1a0e';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 다리 & 발 (정통 이집트 측면 보법)
    ctx.fillStyle = skin;
    if (seated) {
      // 앉은 바로의 허벅지 & 종아리
      ctx.beginPath();
      ctx.moveTo(-12, -88);
      ctx.lineTo(44, -84);
      ctx.lineTo(46, -64);
      ctx.lineTo(40, -6);
      ctx.lineTo(62, -6);
      ctx.lineTo(60, 0);
      ctx.lineTo(24, 0);
      ctx.lineTo(26, -62);
      ctx.lineTo(-16, -64);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // 뒷다리
      ctx.beginPath();
      ctx.moveTo(-18, -90);
      ctx.lineTo(-26, -42);
      ctx.lineTo(-32, -8);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-40, 0);
      ctx.lineTo(-38, -42);
      ctx.lineTo(-28, -90);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 앞다리
      ctx.beginPath();
      ctx.moveTo(6, -90);
      ctx.lineTo(20, -42);
      ctx.lineTo(18, -8);
      ctx.lineTo(44, -6);
      ctx.lineTo(42, 0);
      ctx.lineTo(8, 0);
      ctx.lineTo(6, -44);
      ctx.lineTo(-4, -90);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // 흰 세마포 셰니트 킬트 + 황금 허리띠
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    if (seated) {
      ctx.moveTo(-22, -108);
      ctx.lineTo(24, -106);
      ctx.lineTo(46, -62);
      ctx.lineTo(-24, -62);
    } else {
      ctx.moveTo(-20, -108);
      ctx.lineTo(22, -108);
      ctx.lineTo(36, -62);
      ctx.lineTo(-30, -64);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 주름선
    ctx.strokeStyle = 'rgba(130, 96, 56, 0.52)';
    ctx.lineWidth = 1.4;
    for (let p = -18; p <= 22; p += 10) {
      ctx.beginPath(); ctx.moveTo(p * 0.7, -104); ctx.lineTo(p + 2, -64); ctx.stroke();
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    ctx.fillStyle = role === 'pharaoh' ? '#cf9532' : '#1c4e80';
    ctx.fillRect(-21, -116, 44, 10);
    ctx.strokeRect(-21, -116, 44, 10);

    // 넓은 역삼각형 상체 (이집트 정통 정면 어깨!)
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-21, -116);
    ctx.lineTo(22, -116);
    ctx.lineTo(32, -168);
    ctx.lineTo(-32, -168);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 다층 우세크(Usekh) 넓은 목걸이
    const collarBands = [
      { r: 28, c: '#cf9532' },
      { r: 22, c: '#1c4e80' },
      { r: 16, c: '#a63a28' },
      { r: 10, c: '#1f7a75' }
    ];
    collarBands.forEach(cb => {
      ctx.fillStyle = cb.c;
      ctx.beginPath();
      ctx.arc(0, -168, cb.r, 0, Math.PI);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });

    // 목 & 측면 프로필 얼굴 (이마·코·입·턱!)
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-9, -168);
    ctx.lineTo(9, -168);
    ctx.lineTo(10, -184);
    ctx.lineTo(18, -186);
    ctx.lineTo(16, -193);
    ctx.lineTo(24, -198);
    ctx.lineTo(15, -208);
    ctx.lineTo(14, -218);
    ctx.lineTo(-14, -218);
    ctx.lineTo(-14, -184);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 콜 아이라인 & 눈썹
    ctx.fillStyle = '#18110c';
    ctx.beginPath(); ctx.ellipse(9, -204, 5.2, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#18110c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -209); ctx.lineTo(14, -209);
    ctx.moveTo(14, -204); ctx.lineTo(-1, -202);
    ctx.stroke();

    // 역할별 머리장식 / 왕관
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    if (role === 'pharaoh') {
      // 바로의 이중 왕관(프솅트) & 네메스
      ctx.fillStyle = '#1c4e80';
      ctx.beginPath();
      ctx.moveTo(-18, -216); ctx.lineTo(16, -216); ctx.lineTo(20, -210);
      ctx.lineTo(-8, -172); ctx.lineTo(-26, -176); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cf9532';
      ctx.fillRect(-16, -218, 33, 6);
      ctx.fillStyle = '#f4ead2';
      ctx.beginPath();
      ctx.moveTo(-12, -218); ctx.quadraticCurveTo(-4, -264, 4, -266);
      ctx.quadraticCurveTo(10, -258, 12, -218); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b93822';
      ctx.beginPath();
      ctx.moveTo(-16, -218); ctx.lineTo(-20, -242); ctx.lineTo(-2, -236); ctx.lineTo(14, -218); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 턱수염
      ctx.fillStyle = '#1c4e80';
      ctx.fillRect(11, -186, 5, 18);
    } else {
      ctx.fillStyle = role === 'guard' ? '#1c4e80' : '#1b1410';
      ctx.beginPath();
      ctx.moveTo(-20, -214);
      ctx.quadraticCurveTo(0, -230, 16, -216);
      ctx.lineTo(18, -206);
      ctx.lineTo(2, -196);
      ctx.lineTo(2, -172);
      ctx.lineTo(-22, -172);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cf9532';
      ctx.fillRect(-18, -214, 34, 5);
    }

    // 팔 & 소품
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    ctx.fillStyle = skin;
    if (role === 'pharaoh') {
      // 오른팔 와스 홀 들고 앞으로
      ctx.beginPath();
      ctx.moveTo(24, -162); ctx.lineTo(44, -124); ctx.lineTo(54, -126);
      ctx.lineTo(36, -166); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#cf9532';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(52, -230); ctx.lineTo(52, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(46, -232); ctx.lineTo(58, -220); ctx.stroke();
    } else if (role === 'fanbearer') {
      // 타조 깃털 왕실 부채
      ctx.beginPath();
      ctx.moveTo(24, -162); ctx.lineTo(48, -138); ctx.lineTo(46, -128); ctx.lineTo(20, -152);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#cf9532';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(46, -16); ctx.lineTo(50, -208); ctx.stroke();
      ctx.fillStyle = '#f8f0dc';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(50, -216, 16, 26, -0.15, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else if (role === 'bearer') {
      // 황금 봉헌 단지 & 연꽃
      ctx.beginPath();
      ctx.moveTo(24, -162); ctx.lineTo(48, -136); ctx.lineTo(62, -148);
      ctx.lineTo(58, -158); ctx.lineTo(44, -146); ctx.lineTo(22, -170);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cf9532';
      ctx.beginPath();
      ctx.moveTo(52, -150); ctx.lineTo(68, -150); ctx.lineTo(64, -172); ctx.lineTo(56, -172);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1f7a75';
      ctx.beginPath(); ctx.moveTo(60, -172); ctx.lineTo(50, -190); ctx.lineTo(70, -190); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (role === 'guard') {
      ctx.beginPath();
      ctx.moveTo(24, -162); ctx.lineTo(46, -132); ctx.lineTo(42, -124); ctx.lineTo(20, -152);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#5c371c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(46, -246); ctx.lineTo(46, 0); ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.beginPath(); ctx.moveTo(46, -264); ctx.lineTo(52, -244); ctx.lineTo(40, -244); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a63a28';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, -156); ctx.quadraticCurveTo(-40, -154, -40, -124);
      ctx.lineTo(-40, -86); ctx.lineTo(-14, -86); ctx.lineTo(-14, -156); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // 경배하는 신하
      ctx.beginPath();
      ctx.moveTo(22, -162); ctx.lineTo(46, -142); ctx.lineTo(54, -166);
      ctx.lineTo(46, -170); ctx.lineTo(40, -152); ctx.lineTo(20, -170);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function createHieroglyphMuralTexture(variant = 0) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    // 1) 고대 석회암 회반죽 바탕 + 석재 블록 이음선 + 광물 질감
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, '#e3ca9e');
    bgGrad.addColorStop(0.5, '#d9ba86');
    bgGrad.addColorStop(1, '#caa56e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.strokeStyle = 'rgba(110, 74, 38, 0.14)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 6; row++) {
      const y = 64 + row * 68;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
      const off = (row % 2) * 96;
      for (let x = off; x < 1024; x += 192) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 68); ctx.stroke();
      }
    }
    for (let m = 0; m < 65; m++) {
      const mx = (m * 73) % 1024;
      const my = (m * 41) % 512;
      ctx.fillStyle = m % 2 === 0 ? 'rgba(255, 244, 214, 0.08)' : 'rgba(92, 58, 28, 0.07)';
      ctx.beginPath(); ctx.ellipse(mx, my, 24 + (m % 5) * 10, 12 + (m % 4) * 6, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 2) 상단 케케르(Kheker) 갈대 프리즈 & 청금석·테라코타 기하학 띠
    ctx.fillStyle = '#e7d2aa';
    ctx.fillRect(0, 0, 1024, 34);
    for (let kx = 16; kx < 1024; kx += 32) {
      ctx.fillStyle = '#2c1a0e';
      ctx.fillRect(kx - 2, 2, 4, 30);
      ctx.fillStyle = (Math.floor(kx / 32) % 3 === 0) ? '#a63a28' : ((Math.floor(kx / 32) % 3 === 1) ? '#1f7a75' : '#cf9532');
      ctx.beginPath();
      ctx.moveTo(kx, 4); ctx.lineTo(kx + 11, 20); ctx.lineTo(kx, 32); ctx.lineTo(kx - 11, 20);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    const blockColors = ['#1c4e80', '#a63a28', '#1f7a75', '#cf9532'];
    ctx.fillStyle = '#2c1a0e'; ctx.fillRect(0, 34, 1024, 3);
    ctx.fillStyle = '#2c1a0e'; ctx.fillRect(0, 58, 1024, 3);
    for (let bx = 0; bx < 1024; bx += 28) {
      ctx.fillStyle = blockColors[Math.floor(bx / 28) % blockColors.length];
      ctx.fillRect(bx, 37, 25, 21);
      ctx.fillStyle = '#f5ead2';
      ctx.fillRect(bx + 25, 37, 3, 21);
    }

    // 3) 하단 연꽃·파피루스 다도(Dado) 마감 띠
    ctx.fillStyle = '#2c1a0e'; ctx.fillRect(0, 430, 1024, 3);
    ctx.fillStyle = '#1c4e80'; ctx.fillRect(0, 488, 1024, 24);
    ctx.fillStyle = '#a63a28'; ctx.fillRect(0, 480, 1024, 8);
    for (let lx = 24; lx < 1024; lx += 48) {
      ctx.strokeStyle = '#2f6f3e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 480); ctx.lineTo(lx, 452); ctx.stroke();
      ctx.fillStyle = (Math.floor(lx / 48) % 2 === 0) ? '#1c4e80' : '#cf9532';
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx, 456); ctx.lineTo(lx - 14, 436); ctx.quadraticCurveTo(lx, 444, lx + 14, 436);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // 상·하단 레지스터 경계선
    ctx.fillStyle = '#2c1a0e'; ctx.fillRect(0, 174, 1024, 3);
    ctx.fillStyle = '#cf9532'; ctx.fillRect(0, 177, 1024, 5);
    ctx.fillStyle = '#2c1a0e'; ctx.fillRect(0, 182, 1024, 2);

    const drawCartouche = (cx, cy, w, h, seed) => {
      ctx.save();
      ctx.fillStyle = '#f2e4c4';
      ctx.strokeStyle = '#cf9532';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, w * 0.45) : ctx.rect(cx - w * 0.5, cy - h * 0.5, w, h);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#2c1a0e'; ctx.fillRect(cx - w * 0.58, cy + h * 0.5, w * 1.16, 6);
      drawEgyptianHieroglyphGlyph(ctx, 4 + seed, cx, cy - h * 0.24, 24);
      drawEgyptianHieroglyphGlyph(ctx, 0 + seed, cx, cy + h * 0.04, 22);
      drawEgyptianHieroglyphGlyph(ctx, 2, cx, cy + h * 0.28, 22);
      ctx.restore();
    };

    const drawHieroglyphColumns = (xs, yTop, yBot, seedOff) => {
      xs.forEach((cx, ci) => {
        ctx.strokeStyle = 'rgba(44, 26, 14, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx - 22, yTop); ctx.lineTo(cx - 22, yBot); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 22, yTop); ctx.lineTo(cx + 22, yBot); ctx.stroke();
        for (let r = 0; r < 3; r++) {
          const gy = yTop + 18 + r * 32;
          drawEgyptianHieroglyphGlyph(ctx, (ci + r * 2 + seedOff) % 8, cx, gy, 24);
        }
      });
    };

    if (variant === 0) {
      // variant 0: 나일강 파피루스·연꽃 & 봉헌 행렬 벽화
      drawEgyptianWingedSun(ctx, 512, 114, 220);
      drawHieroglyphColumns([64, 118, 172, 226, 798, 852, 906, 960], 68, 170, 1);

      // 나일강 물결 띠 & 파피루스 숲 배경
      ctx.fillStyle = '#1c4e80';
      ctx.fillRect(0, 404, 1024, 26);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 2;
      for (let wx = 0; wx < 1024; wx += 24) {
        ctx.beginPath(); ctx.moveTo(wx, 412); ctx.lineTo(wx + 12, 420); ctx.lineTo(wx + 24, 412); ctx.stroke();
      }
      for (let px = 40; px < 1000; px += 96) {
        ctx.strokeStyle = '#2f6f3e'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(px, 404); ctx.lineTo(px, 244 + (px % 3) * 14); ctx.stroke();
        ctx.fillStyle = '#1f7a75';
        ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, 250 + (px % 3) * 14);
        ctx.lineTo(px - 22, 214 + (px % 3) * 14);
        ctx.quadraticCurveTo(px, 200 + (px % 3) * 14, px + 22, 214 + (px % 3) * 14);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // 봉헌 시종 4명
      drawEgyptianMuralFigure(ctx, 185, 428, { role: 'bearer', facing: 1, scale: 0.90 });
      drawEgyptianMuralFigure(ctx, 370, 428, { role: 'official', facing: 1, scale: 0.90 });
      drawEgyptianMuralFigure(ctx, 650, 428, { role: 'official', facing: -1, scale: 0.90 });
      drawEgyptianMuralFigure(ctx, 835, 428, { role: 'bearer', facing: -1, scale: 0.90 });
      drawCartouche(512, 286, 62, 118, 0);
    } else if (variant === 1) {
      // variant 1: 태양신 날개 원반 & 왕실 시종·호위 행렬 벽화
      drawEgyptianWingedSun(ctx, 512, 116, 265);
      drawHieroglyphColumns([64, 118, 172, 852, 906, 960], 68, 170, 3);
      // 중앙 제단 & 쌍둥이 카르투슈
      drawCartouche(438, 252, 54, 100, 1);
      drawCartouche(586, 252, 54, 100, 2);
      ctx.fillStyle = '#cf9532';
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 2.4;
      ctx.fillRect(468, 356, 88, 72); ctx.strokeRect(468, 356, 88, 72);
      ctx.fillStyle = '#a63a28';
      ctx.beginPath(); ctx.arc(512, 354, 34, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

      drawEgyptianMuralFigure(ctx, 145, 428, { role: 'guard', facing: 1, scale: 0.90 });
      drawEgyptianMuralFigure(ctx, 315, 428, { role: 'fanbearer', facing: 1, scale: 0.92 });
      drawEgyptianMuralFigure(ctx, 710, 428, { role: 'fanbearer', facing: -1, scale: 0.92 });
      drawEgyptianMuralFigure(ctx, 880, 428, { role: 'guard', facing: -1, scale: 0.90 });
    } else {
      // variant 2: 옥좌 배면 대벽화 — 바로의 즉위·경배 장면
      drawEgyptianWingedSun(ctx, 512, 114, 290);
      drawHieroglyphColumns([56, 108, 160, 864, 916, 968], 68, 170, 5);
      // 옥좌 캐노피 & 단상
      ctx.fillStyle = '#cf9532';
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 2.4;
      ctx.fillRect(140, 200, 250, 16); ctx.strokeRect(140, 200, 250, 16);
      ctx.fillRect(156, 216, 10, 212); ctx.strokeRect(156, 216, 10, 212);
      ctx.fillRect(362, 216, 10, 212); ctx.strokeRect(362, 216, 10, 212);
      ctx.fillStyle = '#1c4e80';
      ctx.fillRect(204, 346, 94, 82); ctx.strokeRect(204, 346, 94, 82);
      ctx.fillStyle = '#a63a28';
      ctx.fillRect(216, 358, 70, 58); ctx.strokeRect(216, 358, 70, 58);

      drawEgyptianMuralFigure(ctx, 258, 428, { role: 'pharaoh', facing: 1, scale: 0.96, seated: true });
      drawCartouche(424, 258, 56, 106, 0);

      // 연꽃 공물 탁자
      ctx.fillStyle = '#cf9532';
      ctx.fillRect(468, 340, 74, 14); ctx.strokeRect(468, 340, 74, 14);
      ctx.fillRect(496, 354, 18, 74); ctx.strokeRect(496, 354, 18, 74);
      ctx.fillStyle = '#1f7a75';
      ctx.beginPath(); ctx.ellipse(505, 326, 26, 14, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

      // 경배하는 신하 & 공물 시종 & 호위병
      drawEgyptianMuralFigure(ctx, 635, 428, { role: 'official', facing: -1, scale: 0.91 });
      drawEgyptianMuralFigure(ctx, 775, 428, { role: 'bearer', facing: -1, scale: 0.90 });
      drawEgyptianMuralFigure(ctx, 905, 428, { role: 'guard', facing: -1, scale: 0.89 });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createEgyptianColumnReliefTexture() {
    if (cachedEgyptianColumnTex) return cachedEgyptianColumnTex;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#e5cb9d';
    ctx.fillRect(0, 0, 512, 512);
    // 미세 석재 결
    ctx.strokeStyle = 'rgba(110, 74, 38, 0.16)';
    ctx.lineWidth = 2;
    for (let y = 64; y < 512; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }
    // 상·하단 컬러 장식 띠 (청금석 · 테라코타 · 청록 · 황금)
    const bandColors = ['#1c4e80', '#cf9532', '#a63a28', '#1f7a75'];
    [28, 396].forEach(y0 => {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = bandColors[i];
        ctx.fillRect(0, y0 + i * 11, 512, 10);
      }
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(512, y0);
      ctx.moveTo(0, y0 + 44); ctx.lineTo(512, y0 + 44); ctx.stroke();
    });
    // 하단 연꽃잎 부조
    for (let lx = 24; lx < 512; lx += 48) {
      ctx.fillStyle = lx % 96 === 24 ? '#1f7a75' : '#cf9532';
      ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx - 18, 512); ctx.quadraticCurveTo(lx, 448, lx + 18, 512);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 4줄 세로 상형문자 부조
    [64, 192, 320, 448].forEach((cx, ci) => {
      ctx.strokeStyle = 'rgba(44, 26, 14, 0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 32, 82); ctx.lineTo(cx - 32, 386);
      ctx.moveTo(cx + 32, 82); ctx.lineTo(cx + 32, 386); ctx.stroke();
      for (let r = 0; r < 6; r++) {
        drawEgyptianHieroglyphGlyph(ctx, (ci * 2 + r) % 8, cx, 112 + r * 46, 30);
      }
    });

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    cachedEgyptianColumnTex = tex;
    return tex;
  }

  function createEgyptianColumnMesh(x, z, h = 6.2) {
    const grp = new THREE.Group();
    const y = getExodusHiddenGroundHeight(x, z);
    const colTex = createEgyptianColumnReliefTexture();
    addCylinder(grp, 0.92, 1.02, 0.45, 8, '#d6b685', 0, 0.22, 0);
    const shaftMat = new THREE.MeshPhongMaterial({
      color: colTex ? 0xffffff : 0xe8cfa4,
      map: colTex || null,
      shininess: 5,
      specular: 0x14100c,
      flatShading: false
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, h - 1.5, 12), shaftMat);
    shaft.position.set(0, 0.45 + (h - 1.5) * 0.5, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    grp.add(shaft);
    // 컬러 장식 밴드
    addCylinder(grp, 0.61, 0.61, 0.28, 10, '#1c4e80', 0, 2.0, 0, 0, 0, 0, { castShadow: false });
    addCylinder(grp, 0.61, 0.61, 0.16, 10, '#a63a28', 0, 2.26, 0, 0, 0, 0, { castShadow: false });
    addCylinder(grp, 0.61, 0.61, 0.22, 10, '#cf9532', 0, h - 1.35, 0, 0, 0, 0, { castShadow: false });
    // 파피루스 꽃봉오리 주두
    addCylinder(grp, 1.05, 0.56, 0.95, 10, '#c29a5e', 0, h - 0.58, 0);
    addBox(grp, 2.05, 0.32, 2.05, '#d6b685', 0, h + 0.04, 0);
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    registerWallGroup(grp);
    registerWorldCollider(x - 0.95, x + 0.95, z - 0.95, z + 0.95);
    return grp;
  }

  function createEgyptianObeliskMesh(x, z, h = 7.8) {
    const grp = new THREE.Group();
    const y = getExodusHiddenGroundHeight(x, z);
    addBox(grp, 2.1, 0.9, 2.1, '#c9a66b', 0, 0.45, 0);
    const shaft = makeClayPart(new THREE.CylinderGeometry(0.36, 0.72, h, 4), '#d8b47f', 0, 0.9 + h * 0.5, 0);
    shaft.rotation.y = Math.PI * 0.25;
    const cap = makeClayPart(new THREE.ConeGeometry(0.51, 0.95, 4), '#facc15', 0, 0.9 + h + 0.46, 0, { nonCached: true, emissive: 0x854d0e, emissiveIntensity: 0.22 });
    cap.rotation.y = Math.PI * 0.25;
    grp.add(shaft, cap);
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    registerWallGroup(grp);
    registerWorldCollider(x - 1.15, x + 1.15, z - 1.15, z + 1.15);
    return grp;
  }

  function createBeaconMesh() {
    const grp = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.85, 22, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 11;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.45, 18),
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

  function createDroppedSandalsPairMesh() {
    const grp = new THREE.Group();
    [-0.22, 0.22].forEach((ox, idx) => {
      const s = new THREE.Group();
      const sole = makeClayPart(new THREE.BoxGeometry(0.19, 0.04, 0.38), '#3b1f0c', 0, 0.02, 0, { castShadow: false });
      const strap1 = makeClayPart(new THREE.BoxGeometry(0.18, 0.05, 0.05), '#6d4525', 0, 0.055, 0.09, { castShadow: false });
      const strap2 = makeClayPart(new THREE.BoxGeometry(0.18, 0.05, 0.05), '#6d4525', 0, 0.055, -0.04, { castShadow: false });
      s.add(sole, strap1, strap2);
      s.position.set(ox, 0, idx === 0 ? 0.04 : -0.04);
      s.rotation.y = idx === 0 ? -0.18 : 0.22;
      grp.add(s);
    });
    grp.visible = false;
    worldGroup.add(grp);
    return grp;
  }

  // -----------------------------------------------------------------------
  // 6. 화자별 애니멀리즈 프로필 & 대화 래퍼 (향후 MP3 확장 슬롯 보관)
  // -----------------------------------------------------------------------
  const EXODUS_HIDDEN_ANIMALESE_PROFILES = {
    miriam:         { pitch: 1.28, charMs: 31, wave: 'sine',     bright: 3.4, vol: 0.052 },
    princess:       { pitch: 1.12, charMs: 36, wave: 'sine',     bright: 3.2, vol: 0.052 },
    moses_prince:   { pitch: 0.96, charMs: 33, wave: 'triangle', bright: 3.0, vol: 0.052 },
    palace_npc:     { pitch: 0.88, charMs: 35, wave: 'triangle', bright: 2.8, vol: 0.050 },
    hebrew:         { pitch: 0.80, charMs: 39, wave: 'triangle', bright: 2.5, vol: 0.052 },
    moses_shepherd: { pitch: 0.78, charMs: 37, wave: 'triangle', bright: 2.6, vol: 0.052 },
    god_voice:      { pitch: 0.62, charMs: 46, wave: 'sine',     bright: 2.0, vol: 0.056 },
    narrator:       { pitch: 0.92, charMs: 36, wave: 'sine',     bright: 2.9, vol: 0.048 },
    ending:         { pitch: 0.95, charMs: 38, wave: 'sine',     bright: 3.0, vol: 0.050 }
  };

  function openExodusDialogWithVoice(opts) {
    const safeOpts = Object.assign({}, opts);
    const profKey = safeOpts.profileKey || 'narrator';
    safeOpts.useAnimalese = true;
    safeOpts.animaleseProfile = safeOpts.animaleseProfile || EXODUS_HIDDEN_ANIMALESE_PROFILES[profKey] || EXODUS_HIDDEN_ANIMALESE_PROFILES.narrator;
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

  // -----------------------------------------------------------------------
  // 7. PART별 3D 구역 빌더 (PART 1 / PART 2 / PART 3)
  // -----------------------------------------------------------------------
  function configureSceneLighting(bgHex, fogHex, fogNear, fogFar, sunHex, sunInt, ambHex, ambInt, sunPos) {
    if (typeof scene !== 'undefined' && scene) {
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.Fog(fogHex, fogNear, fogFar);
    }
    if (window.coreAmbientLight) {
      window.coreAmbientLight.color.setHex(ambHex);
      window.coreAmbientLight.intensity = ambInt;
    }
    if (window.coreHemiLight) {
      window.coreHemiLight.color.setHex(bgHex);
      window.coreHemiLight.groundColor.setHex(0x8d6e4a);
      window.coreHemiLight.intensity = 0.22;
    }
    if (window.coreDirLight) {
      const dl = window.coreDirLight;
      dl.color.setHex(sunHex);
      dl.intensity = sunInt;
      dl.position.set(sunPos[0], sunPos[1], sunPos[2]);
      dl.castShadow = true;
      if (dl.shadow && dl.shadow.camera) {
        dl.shadow.camera.left = -46;
        dl.shadow.camera.right = 46;
        dl.shadow.camera.top = 46;
        dl.shadow.camera.bottom = -46;
        dl.shadow.camera.near = 1;
        dl.shadow.camera.far = 180;
        dl.shadow.camera.updateProjectionMatrix();
      }
      if (window.GamePerfManager && typeof window.GamePerfManager.syncShadowBias === 'function') {
        window.GamePerfManager.syncShadowBias(dl);
      }
    }
  }

  // ==================== PART 1. 강물 위의 아기 ====================
  // 2D 레이-AABB 차폐 판정 (기둥·벽 뒤 시야 부채꼴 클리핑 & 발각 차단)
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
    return hit < dist - 0.15;
  }

  function getPart1PavilionTopY() {
    return Math.max(getPart1Height(8.3, -25.0) + 0.06, getPart1Height(4.5, -25.0) + 0.44);
  }

  function getPart1VisionOverlayY(wx, wz, lift = 0.16) {
    return Math.max(getPart1Height(wx, wz), P1_RIVER_WATER_Y) + lift;
  }

  function createTerrainVisionCone(
    radius = P1_GUARD_SIGHT_RANGE,
    halfAngle = P1_GUARD_SIGHT_HALF_ANGLE,
    radialSegs = 8,
    angleSegs = 14,
    borderW = 0.18
  ) {
    // 1) 채움 극좌표 부채꼴 메시 (정점 0 = 경비병 원점)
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

    // 2) 외곽 테두리 리본 메시 (외곽 호 + 좌측 반경 변 + 우측 반경 변)
    const arcVertCount = (angleSegs + 1) * 2;
    const edgeVertCount = (radialSegs + 1) * 2;
    const borderPositions = new Float32Array((arcVertCount + edgeVertCount * 2) * 3);
    const borderIndices = [];
    const pushStripIndices = (baseIdx, segCount) => {
      for (let s = 0; s < segCount; s++) {
        const i0 = baseIdx + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        borderIndices.push(i0, i1, i3, i0, i3, i2);
      }
    };
    pushStripIndices(0, angleSegs);
    pushStripIndices(arcVertCount, radialSegs);
    pushStripIndices(arcVertCount + edgeVertCount, radialSegs);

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

  function updateTerrainVisionCone(coneObj, ox, oz, yaw, heightFn = null, sightBlockers = null) {
    if (!coneObj || !coneObj.fillGeo || !coneObj.borderGeo) return;
    const { radius, halfAngle, radialSegs, angleSegs, borderW, rayDists } = coneObj;
    const yFn = heightFn || getPart1VisionOverlayY;
    const hasBlockers = Boolean(sightBlockers && sightBlockers.length > 0);
    for (let ia = 0; ia <= angleSegs; ia++) {
      const theta = yaw - halfAngle + (ia / angleSegs) * (halfAngle * 2);
      rayDists[ia] = hasBlockers
        ? raycastAABB2D(ox, oz, Math.sin(theta), Math.cos(theta), radius, sightBlockers)
        : radius;
    }

    const fillAttr = coneObj.fillGeo.attributes.position;
    const fArr = fillAttr.array;

    // 채움 메시 제자리 갱신 (GC 할당 0)
    fArr[0] = ox;
    fArr[1] = yFn(ox, oz, 0.16);
    fArr[2] = oz;
    let fPtr = 3;
    for (let ir = 1; ir <= radialSegs; ir++) {
      const frac = ir / radialSegs;
      for (let ia = 0; ia <= angleSegs; ia++) {
        const theta = yaw - halfAngle + (ia / angleSegs) * (halfAngle * 2);
        const r = frac * rayDists[ia];
        const wx = ox + Math.sin(theta) * r;
        const wz = oz + Math.cos(theta) * r;
        fArr[fPtr++] = wx;
        fArr[fPtr++] = yFn(wx, wz, 0.16);
        fArr[fPtr++] = wz;
      }
    }
    fillAttr.needsUpdate = true;

    // 외곽 테두리 리본 제자리 갱신
    const borderAttr = coneObj.borderGeo.attributes.position;
    const bArr = borderAttr.array;
    let bPtr = 0;

    // 외곽 호 (차폐 거리에 밀착)
    for (let ia = 0; ia <= angleSegs; ia++) {
      const theta = yaw - halfAngle + (ia / angleSegs) * (halfAngle * 2);
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      const outerR = rayDists[ia];
      const innerR = Math.max(0.15, outerR - borderW);
      const ix = ox + s * innerR;
      const iz = oz + c * innerR;
      const ex = ox + s * outerR;
      const ez = oz + c * outerR;
      bArr[bPtr++] = ix;
      bArr[bPtr++] = yFn(ix, iz, 0.18);
      bArr[bPtr++] = iz;
      bArr[bPtr++] = ex;
      bArr[bPtr++] = yFn(ex, ez, 0.18);
      bArr[bPtr++] = ez;
    }

    // 좌측 반경 변 (안쪽 법선: (cos, -sin))
    const thetaL = yaw - halfAngle;
    const sL = Math.sin(thetaL), cL = Math.cos(thetaL);
    const inLX = cL * borderW, inLZ = -sL * borderW;
    const distL = rayDists[0];
    for (let ir = 0; ir <= radialSegs; ir++) {
      const r = (ir / radialSegs) * distL;
      const ex = ox + sL * r;
      const ez = oz + cL * r;
      const ix = ex + inLX;
      const iz = ez + inLZ;
      bArr[bPtr++] = ex;
      bArr[bPtr++] = yFn(ex, ez, 0.18);
      bArr[bPtr++] = ez;
      bArr[bPtr++] = ix;
      bArr[bPtr++] = yFn(ix, iz, 0.18);
      bArr[bPtr++] = iz;
    }

    // 우측 반경 변 (안쪽 법선: (-cos, sin))
    const thetaR = yaw + halfAngle;
    const sR = Math.sin(thetaR), cR = Math.cos(thetaR);
    const inRX = -cR * borderW, inRZ = sR * borderW;
    const distR = rayDists[angleSegs];
    for (let ir = 0; ir <= radialSegs; ir++) {
      const r = (ir / radialSegs) * distR;
      const ex = ox + sR * r;
      const ez = oz + cR * r;
      const ix = ex + inRX;
      const iz = ez + inRZ;
      bArr[bPtr++] = ex;
      bArr[bPtr++] = yFn(ex, ez, 0.18);
      bArr[bPtr++] = ez;
      bArr[bPtr++] = ix;
      bArr[bPtr++] = yFn(ix, iz, 0.18);
      bArr[bPtr++] = iz;
    }
    borderAttr.needsUpdate = true;
  }

  function setTerrainVisionConeAlert(coneObj, alerted) {
    if (!coneObj) return;
    if (alerted) {
      coneObj.fillMat.color.setHex(0xef4444);
      coneObj.fillMat.opacity = 0.62;
      coneObj.borderMat.color.setHex(0xfef2f2);
      coneObj.borderMat.opacity = 0.98;
    } else {
      coneObj.fillMat.color.setHex(0xf97316);
      coneObj.fillMat.opacity = 0.34;
      coneObj.borderMat.color.setHex(0xea580c);
      coneObj.borderMat.opacity = 0.86;
    }
  }

  function resetPart1ProgressAfterCaught(resumeEscort) {
    if (!hs) return;
    hs.phase = resumeEscort ? 'p1_escort_basket' : 'p1_find_basket';
    hs.p1BasketPaused = !resumeEscort;
    hs.p1BasketZ = P1_BASKET_START_Z;
    hs.p1CutsceneStep = 0;
    hs.p1CutsceneTimer = 0;
    if (partBasketObj) {
      partBasketObj.z = P1_BASKET_START_Z;
      if (partBasketObj.mesh) {
        partBasketObj.mesh.position.set(-2.4, -0.04, P1_BASKET_START_Z);
        partBasketObj.mesh.rotation.set(0, Math.PI * 0.5, 0);
        setBasketLidOpen(partBasketObj.mesh, 0);
        if (partBasketObj.mesh.userData && partBasketObj.mesh.userData.glowRingMat) {
          partBasketObj.mesh.userData.glowRingMat.opacity = 0.58;
        }
      }
    }
    if (partBabyLight) partBabyLight.intensity = 0;
    hs.p1ClearedSnags.clear();
    partSnags.forEach(sn => {
      sn.cleared = false;
      if (sn.mesh) sn.mesh.visible = true;
    });
    hs.p1HiddenInReeds = false;
    hs.p1InReedZone = false;
    hs.p1Crouching = false;
    hs.p1CrouchBlend = 0;
    hs.p1SafeSpot = { x: P1_START_POS.x, z: P1_START_POS.z };
    hs.p1ActiveActionKey = '';
    hs.p1SpotCooldown = 1.2;
    if (typeof playerLimbs !== 'undefined' && playerLimbs) {
      resetNaturalMosesBend(typeof playerGroup !== 'undefined' ? playerGroup : null, playerLimbs);
    }
    updateExodusCrouchButtonUI();

    const sy = getPart1Height(P1_START_POS.x, P1_START_POS.z);
    playerPos.set(P1_START_POS.x, sy, P1_START_POS.z);
    miriamWadeState.inWater = false;
    miriamWadeState.stepTimer = 0;
    miriamWadeState.idleRippleTimer = 0;
    miriamWadeState.lastX = P1_START_POS.x;
    miriamWadeState.lastZ = P1_START_POS.z;
    miriamWadeState.initialized = true;
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = sy;
    if (typeof playerVelY !== 'undefined') playerVelY = 0;
    playerFacing = Math.atan2(-2.4 - P1_START_POS.x, P1_BASKET_START_Z - P1_START_POS.z);
    cameraYaw = Math.PI * 0.22;
    cameraTargetYaw = cameraYaw;
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, playerFacing, 0);
    }
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();

    partGuards.forEach(g => {
      if (!g.wp || g.wp.length < 2) return;
      g.x = g.wp[0][0];
      g.z = g.wp[0][1];
      g.wpIdx = 1;
      g.yaw = Math.atan2(g.wp[1][0] - g.x, g.wp[1][1] - g.z);
      if (g.mesh) {
        g.mesh.position.set(g.x, getPart1Height(g.x, g.z), g.z);
        g.mesh.rotation.set(0, g.yaw, 0);
      }
      if (g.visionCone) {
        setTerrainVisionConeAlert(g.visionCone, false);
        updateTerrainVisionCone(g.visionCone, g.x, g.z, g.yaw);
      }
    });

    hs.p1CaughtResetting = false;
    window.exodusHiddenCutsceneActive = false;
    isPlaying = true;
    updateExodusHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
  }

  function triggerPart1GuardCaughtRestart(caughtGuard) {
    if (!hs || hs.p1CaughtResetting) return;
    const resumeEscort = (hs.phase === 'p1_escort_basket');
    hs.p1CaughtResetting = true;
    hs.p1SpotCooldown = 2.4;
    window.exodusHiddenCutsceneActive = true;
    isPlaying = false;
    hideContextActionButton();

    playSfx('wrong');
    flashDamageOverlay(0.58, 280);

    if (caughtGuard) {
      caughtGuard.yaw = Math.atan2(playerPos.x - caughtGuard.x, playerPos.z - caughtGuard.z);
      if (caughtGuard.mesh) {
        caughtGuard.mesh.rotation.set(0, caughtGuard.yaw, 0);
      }
      if (caughtGuard.visionCone) {
        setTerrainVisionConeAlert(caughtGuard.visionCone, true);
        updateTerrainVisionCone(caughtGuard.visionCone, caughtGuard.x, caughtGuard.z, caughtGuard.yaw);
      }
    }

    scheduleHiddenTimer(() => {
      setBlackFadeOverlay(1, '🚨', '경비병에게 들켰어요!', '갈대 뒤에 몸을 숨기며 처음부터 다시 도전해요!');
    }, 380);

    scheduleHiddenTimer(() => {
      resetPart1ProgressAfterCaught(resumeEscort);
      scheduleHiddenTimer(() => {
        setBlackFadeOverlay(0);
        if (typeof showToast === 'function') showToast('🌿 경비병 시야를 피해 갈대 뒤에 숨으며 처음부터 다시 시작해요!');
      }, 240);
    }, 1180);
  }

  function buildPart1NileRiverbank() {
    clearPartZoneGeometry();
    hs.activePart = 1;
    hs.phase = 'p1_find_basket';
    hs.p1ClearedSnags = new Set();
    hs.p1BasketWpIdx = 0;
    hs.p1BasketZ = P1_BASKET_START_Z;
    hs.p1BasketPaused = true;
    hs.p1HiddenInReeds = false;
    hs.p1InReedZone = false;
    hs.p1Crouching = false;
    hs.p1CrouchBlend = 0;
    hs.p1SafeSpot = { x: P1_START_POS.x, z: P1_START_POS.z };
    hs.p1ActiveActionKey = '';
    hs.p1SpotCooldown = 0;
    hs.p1CaughtResetting = false;
    hs.bgmVolumeScale = 1.0;

    swapPlayerRoleMesh('miriam');
    updateExodusCrouchButtonUI();
    configureSceneLighting(0x7dd3fc, 0xbae6fd, 36, 112, 0xfff7dc, 0.92, 0xffffff, 0.56, [24, 38, 22]);

    // 1) 다면체 나일강변 지형 (상·하류 원경 안개 너머까지 확장)
    const cSand = new THREE.Color('#e8cc8f');
    const cGrass = new THREE.Color('#74b457');
    const cLush = new THREE.Color('#4f8f3b');
    const cBed = new THREE.Color('#8a7248');
    const terrain = buildFacetedTerrainMesh(110, 280, 40, 96, getPart1Height, (x, y, z, out) => {
      if (x < -1.0 && x > -15.0) out.copy(cBed);
      else if (x >= -1.0 && x < 2.2) out.copy(cSand).lerp(cGrass, smoothstep(0.0, 2.2, x) * 0.4);
      else if (x >= 2.2 && x < 17.5) {
        out.copy(cGrass).lerp(cLush, smoothstep(2.2, 16.0, x) * 0.55);
        const farT = smoothstep(38.0, 74.0, Math.abs(z));
        if (farT > 0) out.lerp(cSand, farT * 0.85);
      }
      else out.copy(cSand);
    });
    worldGroup.add(terrain);

    // 2) 흐르는 청록빛 나일강 수면 & 잔물결 (상·하류 z = -140 .. +140)
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16.5, 280, 1, 1),
      makeMatteMat(0x0ea5a4, { transparent: true, opacity: 0.84, nonCached: true, shininess: 22 })
    );
    waterMesh.rotation.x = -Math.PI * 0.5;
    waterMesh.position.set(-8.0, P1_RIVER_WATER_Y, 0);
    waterMesh.userData._noWallFade = true;
    worldGroup.add(waterMesh);
    partWaterMeshes.push(waterMesh);

    for (let i = 0; i < 44; i++) {
      const rp = new THREE.Mesh(
        new THREE.BoxGeometry(0.45 + (i % 3) * 0.25, 0.04, 1.8 + (i % 2) * 1.1),
        new THREE.MeshBasicMaterial({ color: 0xccfbf1, transparent: true, opacity: 0.52 })
      );
      const rx = -13.0 + ((i * 2.9) % 10.5);
      const rz = -122 + (i / 44) * 244;
      rp.position.set(rx, -0.01, rz);
      rp.userData._noWallFade = true;
      worldGroup.add(rp);
      partRipples.push({ mesh: rp, x: rx, z: rz, speed: 1.4 + (i % 3) * 0.35 });
    }

    // 수련/연꽃 패드 (원경 포함)
    [
      [-3.2, 16], [-5.2, 4], [-3.0, -14], [-6.8, -22], [-10.5, 10],
      [-4.5, 36], [-9.2, 54], [-5.8, -38], [-10.0, -56]
    ].forEach(([lx, lz], i) => {
      const pad = makeClayPart(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 8), '#228b22', lx, -0.01, lz, { castShadow: false });
      worldGroup.add(pad);
      if (i % 2 === 0) {
        const flower = makeClayPart(new THREE.DodecahedronGeometry(0.18, 0), i === 0 ? '#fbcfe8' : '#fef9c3', lx, 0.09, lz, { castShadow: false });
        worldGroup.add(flower);
      }
    });

    // 3) 원경 피라미드 2기 (강 서쪽 너머 풍경) & 야자수 & 구름
    [[-34, -22, 14, 13], [-42, 6, 10, 9.5]].forEach(([px, pz, r, ph]) => {
      const py = getPart1Height(px, pz);
      const pyr = makeClayPart(new THREE.ConeGeometry(r, ph, 4), '#dfbf86', px, py + ph * 0.45, pz, { castShadow: false });
      pyr.rotation.y = Math.PI * 0.25;
      pyr.userData._noWallFade = true;
      worldGroup.add(pyr);
    });
    [[14, 24], [17, 6], [15, -14], [12, -30], [-19, 14], [-21, -8], [-18, -26]].forEach(([px, pz], i) => {
      createLowPolyPalmMesh(px, pz, 0.92 + (i % 3) * 0.14, px > 0 && px < 20);
    });
    // 상·하류 원경 강둑 야자수 (충돌 없음)
    [
      [11, 44], [15, 62], [12, 82], [-19, 42], [-22, 66], [-20, 88],
      [13, -44], [16, -64], [-19, -46], [-22, -70]
    ].forEach(([px, pz], i) => {
      createLowPolyPalmMesh(px, pz, 0.88 + (i % 3) * 0.15, false);
    });
    createLowPolyCloud(-18, 22, -34, 1.1);
    createLowPolyCloud(16, 25, -20, 0.95);
    createLowPolyCloud(-8, 24, 18, 1.0);

    // 4) 풍성한 갈대 숲 (동쪽 강변 39곳 — 허리 숙여 숨는 은신 구역 · 공주 단상 x∈[0.7,8.3], z∈[-28.5,-21.5] 회피)
    const reedCoords = [
      // 출발점 & 갈대상자 주변 (z = 21..28)
      [1.8, 27.6], [5.8, 27.4], [10.2, 26.8],
      [1.8, 23.0], [5.6, 24.4], [9.8, 22.8], [12.4, 24.8],
      // 상류 순찰 구간 (z = 12..19.5)
      [2.2, 19.2], [6.4, 19.0], [10.8, 19.2],
      [2.4, 16.0], [6.6, 15.6], [11.6, 15.8],
      [2.8, 12.6], [7.2, 12.6], [12.0, 12.2],
      // 첫 번째 장애물 & 중류 구간 (z = 0..9.5)
      [5.4, 9.2], [9.6, 9.0], [12.4, 7.6],
      [2.2, 6.8], [6.8, 5.4], [11.0, 4.6],
      [2.4, 2.2], [7.2, 1.8], [11.4, 1.0],
      // 두 번째 장애물 & 하류 순찰 구간 (z = -12..-1.5)
      [2.5, -1.8], [6.8, -2.0], [11.2, -3.2],
      [5.6, -6.2], [9.8, -6.8], [12.2, -8.8],
      [2.4, -10.2], [6.8, -10.6],
      // 공주 물가 직전 구간 (z = -19..-14)
      [2.8, -14.5], [7.2, -14.6], [11.2, -15.2],
      [2.6, -18.2], [7.4, -18.6], [11.4, -18.8]
    ];
    reedCoords.forEach(([rx, rz], idx) => {
      const sc = 0.96 + (idx % 3) * 0.08;
      const reedObj = createTallReedCluster(rx, rz, sc, { enableFade: true });
      partReeds.push({
        x: rx, z: rz, r: 2.65,
        baseY: reedObj.baseY, topY: reedObj.topY, visualR: reedObj.visualRadius,
        mesh: reedObj.grp, foliageMats: reedObj.foliageMats, curOpacity: 1.0
      });
    });
    // 강 서쪽 건너편 장식 갈대 무리 (은신 판정 제외 · 풍성한 나일강 습지 경관)
    [
      [-15.6, 26.0], [-16.2, 19.5], [-15.2, 13.0], [-16.4, 6.5], [-15.4, 0.5],
      [-16.2, -5.5], [-15.2, -12.0], [-16.4, -18.5], [-15.5, -24.0], [-16.0, -30.5]
    ].forEach(([wx, wz], idx) => {
      createTallReedCluster(wx, wz, 0.92 + (idx % 3) * 0.12, { enableFade: false });
    });

    // 5) 하류 바로의 딸 대리석 목욕 계단 & 이집트 천막 정자 (platforms 등록으로 잠김 방지!)
    const pavGrp = new THREE.Group();
    const pavTopY = getPart1PavilionTopY();
    addBox(pavGrp, 7.6, 1.2, 7.0, '#f3ebd8', 4.5, pavTopY - 0.6, -25.0);
    addBox(pavGrp, 2.0, 0.8, 3.2, '#e2d5b8', 0.0, pavTopY * 0.52 - 0.4, -25.0);
    addBox(pavGrp, 1.4, 0.6, 2.6, '#d6c7a5', -1.1, pavTopY * 0.22 - 0.3, -25.0);
    addBox(pavGrp, 5.4, 0.8, 1.2, '#e6dac0', 4.5, pavTopY * 0.54 - 0.4, -21.0);
    if (typeof platforms !== 'undefined') {
      platforms.push({ minX: 0.7, maxX: 8.3, minZ: -28.5, maxZ: -21.5, topY: pavTopY });
      platforms.push({ minX: -1.0, maxX: 1.0, minZ: -26.6, maxZ: -23.4, topY: pavTopY * 0.52 });
      platforms.push({ minX: -1.8, maxX: -0.4, minZ: -26.3, maxZ: -23.7, topY: pavTopY * 0.22 });
      platforms.push({ minX: 1.8, maxX: 7.2, minZ: -21.6, maxZ: -20.4, topY: pavTopY * 0.54 });
    }
    // 천막 기둥 4개 & 청/금 지붕
    [[1.6, -27.8], [7.4, -27.8], [1.6, -22.2], [7.4, -22.2]].forEach(([cx, cz]) => {
      addCylinder(pavGrp, 0.22, 0.26, 3.8, 8, '#e8cfa4', cx, pavTopY + 1.9, cz);
      registerWorldCollider(cx - 0.28, cx + 0.28, cz - 0.28, cz + 0.28);
    });
    addBox(pavGrp, 6.8, 0.34, 6.4, '#0284c7', 4.5, pavTopY + 3.85, -25.0);
    addBox(pavGrp, 7.1, 0.16, 6.7, '#facc15', 4.5, pavTopY + 3.65, -25.0, 0, 0, 0, { castShadow: false });
    worldGroup.add(pavGrp);
    registerWallGroup(pavGrp);

    // 6) 갈대상자 & 아기 모세 (강 위 출발점 — 뚜껑 닫힌 상태로 시작!)
    const basketMesh = createPapyrusBasketWithBabyMesh();
    basketMesh.position.set(-2.4, -0.04, P1_BASKET_START_Z);
    basketMesh.rotation.set(0, Math.PI * 0.5, 0);
    setBasketLidOpen(basketMesh, 0);
    worldGroup.add(basketMesh);
    // 물가 계단 뒤 장식 갈대 무리 (공주 발견 클로즈업 컷신 배경)
    createTallReedCluster(-1.9, -26.5, 0.85);
    createTallReedCluster(-2.85, -25.4, 0.92);
    partBasketObj = {
      mesh: basketMesh,
      x: -2.4,
      z: P1_BASKET_START_Z,
      spotMarker: createPart1ActionSpotMarker(1.8, P1_BASKET_START_Z, 0xfbbf24),
      label: createWorldLabelEl('🧺 아기 모세의 갈대상자', 'bg-amber-400 text-slate-950 border border-amber-700')
    };

    // 7) 물길 장애물 (갈대 엉킴 / 떠내려온 나뭇가지 2곳)
    const snagSpecs = [
      { id: 'snag1', z: 10.0, bx: -2.4, bankX: 1.4, name: '엉킨 갈대 치우기', shortName: '엉킨 갈대 더미', icon: '🌿' },
      { id: 'snag2', z: -6.0, bx: -2.4, bankX: 1.4, name: '통나무 치우기', shortName: '떠내려온 통나무', icon: '🪵' }
    ];
    snagSpecs.forEach(sp => {
      const grp = new THREE.Group();
      if (sp.id === 'snag1') {
        for (let k = 0; k < 5; k++) {
          const stick = makeClayPart(new THREE.CylinderGeometry(0.08, 0.10, 2.2, 5), '#65a30d', -0.4 + k * 0.25, 0.18, (k % 2) * 0.3, { nonCached: true });
          stick.rotation.set(0.3 + k * 0.15, k * 0.7, Math.PI * 0.45);
          grp.add(stick);
        }
      } else {
        const log = makeClayPart(new THREE.CylinderGeometry(0.24, 0.28, 3.0, 6), '#6b4226', 0, 0.16, 0, { nonCached: true });
        log.rotation.z = Math.PI * 0.5;
        grp.add(log);
      }
      grp.position.set(sp.bx, -0.02, sp.z);
      worldGroup.add(grp);
      partSnags.push({
        id: sp.id,
        z: sp.z,
        x: sp.bankX,
        bx: sp.bx,
        name: sp.name,
        shortName: sp.shortName,
        icon: sp.icon,
        mesh: grp,
        spotMarker: createPart1ActionSpotMarker(sp.bankX, sp.z, 0x34d399),
        cleared: false,
        label: createWorldLabelEl(`${sp.icon} ${sp.shortName}`, 'bg-emerald-950/90 text-emerald-100 border border-emerald-400')
      });
    });

    // 8) 바로의 딸 & 시녀 2명 (단상 위 정확한 높이 배치)
    const princessMesh = createLowPolyPersonVariant({
      robe: '#fffdf7', bodice: '#fffdf7', belt: '#facc15', skin: '#ecc29d',
      hair: '#1c1917', mouth: '#dc7c7c', usekhGold: '#facc15', headStyle: 'princess',
      sandal: '#facc15', sandalSole: '#854d0e', isFemale: true, scale: 1.0
    });
    princessMesh.position.set(3.2, pavTopY, -25.0);
    princessMesh.rotation.set(0, -Math.PI * 0.5, 0);
    worldGroup.add(princessMesh);
    partPrincessObj = {
      mesh: princessMesh,
      x: 3.2,
      z: -25.0,
      label: createWorldLabelEl('👑 바로의 딸 (공주)', 'bg-sky-900/90 text-amber-200 border border-amber-300')
    };

    [[5.2, -26.5], [5.2, -23.5]].forEach(([mx, mz], idx) => {
      const maid = createLowPolyPersonVariant({
        robe: idx === 0 ? '#e0f2fe' : '#fef9c3',
        belt: idx === 0 ? '#0284c7' : '#ca8a04',
        skin: '#ecc29d', hair: '#1c1917',
        mouth: '#d97777',
        headStyle: idx === 0 ? 'maid' : 'maid_braid',
        isFemale: true, scale: 0.94
      });
      maid.position.set(mx, pavTopY, mz);
      maid.rotation.set(0, -Math.PI * 0.5, 0);
      worldGroup.add(maid);
      partMaidObjs.push(maid);
    });

    // 9) 순찰하는 이집트 경비병 2명 + 지형 밀착형 부채꼴 시야 표시
    const guardRoutes = [
      { wp: [[10.0, 15.5], [10.0, 4.5], [4.2, 4.5], [4.2, 15.5]], speed: 2.35 },
      { wp: [[9.6, -2.0], [9.6, -13.0], [4.5, -13.0], [4.5, -2.0]], speed: 2.45 }
    ];
    guardRoutes.forEach((rt, idx) => {
      const gm = createLowPolyPersonVariant({
        robe: '#f8fafc', belt: '#ca8a04', skin: '#d4a373', hair: '#1c1917',
        headStyle: 'guard', headcloth: '#fef3c7', sandal: '#78350f', sandalSole: '#451a03', scale: 1.02
      });
      const sx = rt.wp[0][0], sz = rt.wp[0][1];
      const initYaw = Math.atan2(rt.wp[1][0] - sx, rt.wp[1][1] - sz);
      gm.position.set(sx, getPart1Height(sx, sz), sz);
      gm.rotation.set(0, initYaw, 0);
      worldGroup.add(gm);
      const visionCone = createTerrainVisionCone(P1_GUARD_SIGHT_RANGE, P1_GUARD_SIGHT_HALF_ANGLE);
      updateTerrainVisionCone(visionCone, sx, sz, initYaw);
      partGuards.push({
        id: `p1_g${idx}`,
        mesh: gm,
        visionCone,
        wp: rt.wp,
        wpIdx: 1,
        speed: rt.speed,
        x: sx,
        z: sz,
        yaw: initYaw
      });
    });

    partBeaconGrp = createBeaconMesh();
    currentMapRectBounds = P1_BOUNDS;

    const sx = P1_START_POS.x, sz = P1_START_POS.z;
    playerPos.set(sx, getPart1Height(sx, sz), sz);
    playerFacing = Math.atan2(-2.4 - sx, P1_BASKET_START_Z - sz);
    cameraYaw = Math.PI * 0.22;
    cameraTargetYaw = cameraYaw;
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();

    updateExodusHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
  }

  // ==================== PART 2. 이집트 왕궁의 모세 ====================
  function registerSightBlocker(minX, maxX, minZ, maxZ) {
    partSightBlockers.push({ minX, maxX, minZ, maxZ });
  }

  function getPart2VisionOverlayY(wx, wz, lift = 0.16) {
    return getPart2Height(wx, wz) + lift;
  }

  function createPalaceColossusStatue(x, z, yaw = 0) {
    const grp = new THREE.Group();
    // 석조 좌대 + 왕좌 + 거대한 바로 좌상
    addBox(grp, 3.0, 1.3, 3.6, '#c7a472', 0, 0.65, 0);
    addBox(grp, 2.3, 3.0, 1.4, '#d6b685', 0, 2.8, -0.75);
    addBox(grp, 1.75, 1.35, 1.75, '#e2c598', 0, 1.98, 0.45); // 앉은 다리
    addBox(grp, 1.9, 2.15, 1.15, '#e8cfa4', 0, 3.55, 0.05);  // 상체
    addBox(grp, 0.48, 0.9, 1.25, '#e2c598', -0.82, 2.75, 0.55); // 좌팔
    addBox(grp, 0.48, 0.9, 1.25, '#e2c598', 0.82, 2.75, 0.55);  // 우팔
    // 두상 & 네메스 두건 & 이중관
    addBox(grp, 1.05, 1.15, 1.05, '#e8cfa4', 0, 5.1, 0.12);
    addBox(grp, 1.65, 1.35, 1.12, '#0284c7', 0, 5.1, -0.22);
    addBox(grp, 1.70, 0.24, 1.16, '#facc15', 0, 5.55, -0.20, 0, 0, 0, { castShadow: false });
    addCylinder(grp, 0.18, 0.34, 1.1, 6, '#facc15', 0, 6.25, 0.08, 0, 0, 0, { castShadow: false });
    addBox(grp, 0.22, 0.72, 0.22, '#92400e', 0, 4.35, 0.62, 0, 0, 0, { castShadow: false });
    grp.position.set(x, getPart2Height(x, z), z);
    grp.rotation.y = yaw;
    worldGroup.add(grp);
    registerWallGroup(grp);
    registerWorldCollider(x - 1.65, x + 1.65, z - 1.95, z + 1.95);
    registerSightBlocker(x - 1.55, x + 1.55, z - 1.85, z + 1.85);
    return grp;
  }

  function createPalaceFlagpole(x, z, h = 13.5, colorHex = '#dc2626') {
    const grp = new THREE.Group();
    addCylinder(grp, 0.14, 0.20, h, 6, '#7c481f', 0, h * 0.5, 0);
    const finial = makeClayPart(new THREE.OctahedronGeometry(0.28, 0), '#facc15', 0, h + 0.18, 0, { nonCached: true, castShadow: false });
    grp.add(finial);
    const banner = makeClayPart(new THREE.BoxGeometry(0.08, 3.2, 1.9), colorHex, 0, h - 2.1, 1.0, { nonCached: true, castShadow: false });
    banner.userData._noWallFade = true;
    const stripe = makeClayPart(new THREE.BoxGeometry(0.10, 0.45, 1.95), '#facc15', 0, h - 3.3, 1.0, { nonCached: true, castShadow: false });
    stripe.userData._noWallFade = true;
    grp.add(banner, stripe);
    grp.position.set(x, getPart2Height(x, z), z);
    worldGroup.add(grp);
    return grp;
  }

  function createPalaceBrazier(x, z, y = 0, addPointLight = false) {
    const grp = new THREE.Group();
    addCylinder(grp, 0.36, 0.24, 1.1, 6, '#5c3a1e', 0, 0.55, 0, 0, 0, 0, { castShadow: false });
    addCylinder(grp, 0.62, 0.34, 0.36, 8, '#78350f', 0, 1.24, 0, 0, 0, 0, { castShadow: false });
    const ember = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.12, 8),
      new THREE.MeshBasicMaterial({ color: 0xea580c })
    );
    ember.position.y = 1.42;
    ember.userData._noWallFade = true;
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0.72, depthWrite: false
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.95, 5), flameMat);
    flame.position.y = 1.85;
    flame.userData._noWallFade = true;
    grp.add(ember, flame);
    let pLight = null;
    if (addPointLight) {
      pLight = new THREE.PointLight(0xff9b3d, 0, 28, 1.5);
      pLight.position.set(0, 2.5, 0);
      pLight.castShadow = false;
      grp.add(pLight);
    }
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    partNightTorches.push({ grp, flame, flameMat, light: pLight, phase: x * 0.7 + z * 0.4, baseScale: 0.65 });
    return grp;
  }

  function createHidingBushCluster(id, x, z) {
    const grp = new THREE.Group();
    const y = getPart2Height(x, z);
    const lobes = [
      { ox: 0.0,   oy: 1.28, oz: 0.0,   r: 1.48, sx: 1.16, sy: 1.04, sz: 1.16, col: '#166534' },
      { ox: -1.26, oy: 0.98, oz: 0.42,  r: 1.18, sx: 1.15, sy: 0.96, sz: 1.15, col: '#15803d' },
      { ox: 1.26,  oy: 1.02, oz: -0.34, r: 1.20, sx: 1.15, sy: 0.96, sz: 1.15, col: '#15803d' },
      { ox: -0.28, oy: 1.04, oz: -1.22, r: 1.16, sx: 1.14, sy: 0.96, sz: 1.14, col: '#22c55e' },
      { ox: 0.32,  oy: 0.96, oz: 1.24,  r: 1.14, sx: 1.14, sy: 0.95, sz: 1.14, col: '#16a34a' },
      { ox: -0.92, oy: 0.86, oz: -0.88, r: 0.98, sx: 1.12, sy: 0.92, sz: 1.12, col: '#14532d' },
      { ox: 0.90,  oy: 0.88, oz: 0.92,  r: 0.96, sx: 1.12, sy: 0.92, sz: 1.12, col: '#22c55e' }
    ];
    const foliageMats = [];
    lobes.forEach(lb => {
      const m = makeClayPart(new THREE.IcosahedronGeometry(lb.r, 0), lb.col, lb.ox, lb.oy, lb.oz, { nonCached: true, castShadow: false });
      m.scale.set(lb.sx, lb.sy, lb.sz);
      m.userData._noWallFade = true;
      if (m.material) foliageMats.push(m.material);
      grp.add(m);
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.85, 24), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.08;
    ring.visible = false;
    ring.userData._noWallFade = true;
    grp.add(ring);

    grp.position.set(x, y, z);
    worldGroup.add(grp);
    const bushObj = {
      id, x, z, r: 2.80,
      mesh: grp,
      foliageMats,
      _isTranslucent: false,
      ring, ringMat,
      cooldownTimer: 0,
      lastLeftAt: -999
    };
    partBushes.push(bushObj);
    return bushObj;
  }

  function createBrickCarryingWorker(ax, az, bx, bz, idx, speed = 1.65) {
    const hw = createLowPolyPersonVariant({
      robe: idx % 2 === 0 ? '#a88c6a' : '#9c7f5c',
      belt: '#5c4028',
      skin: '#d9a476',
      hair: '#3f2e1f',
      headStyle: 'hebrew',
      headcloth: idx % 2 === 0 ? '#d6c3a5' : '#c8b291',
      scale: 0.96
    });
    // 두 팔로 무거운 흙벽돌 묶음을 가슴·배 앞에 안고 가는 연출 (torsoPivot y=0.96 기준 로컬 0.22 → 월드 1.18)
    const brickGrp = new THREE.Group();
    addBox(brickGrp, 0.44, 0.22, 0.30, '#a16207', -0.14, 0, 0, 0, 0, 0, { castShadow: false });
    addBox(brickGrp, 0.44, 0.22, 0.30, '#854d0e', 0.16, 0.02, 0.04, 0, 0, 0, { castShadow: false });
    addBox(brickGrp, 0.46, 0.22, 0.30, '#92400e', 0.01, 0.22, 0.02, 0, 0, 0, { castShadow: false });
    brickGrp.position.set(0, 0.22, 0.36);
    const tp = hw.userData && hw.userData.torsoPivot;
    if (tp) tp.add(brickGrp);
    else hw.add(brickGrp);

    const startT = (idx * 0.27) % 1;
    const sx = ax + (bx - ax) * startT;
    const sz = az + (bz - az) * startT;
    hw.position.set(sx, getPart2Height(sx, sz), sz);
    worldGroup.add(hw);
    partDayOnlyObjs.push(hw);
    partWorkers.push({
      mesh: hw,
      kind: 'brick_worker',
      ax, az, bx, bz,
      x: sx, z: sz,
      goingToB: (idx % 2 === 0),
      speed,
      pauseTimer: 0,
      phase: idx * 1.3
    });
    return hw;
  }

  function buildPart2EgyptianPalace() {
    clearPartZoneGeometry();
    hs.activePart = 2;
    hs.phase = 'p2_balcony_overlook';
    hs.p2TalkedNpcIds = new Set();
    hs.p2NightMode = false;
    hs.p2NightCheckpointReached = false;
    hs.p2CaughtResetting = false;
    hs.p2SpotCooldown = 0;
    hs.p2HiddenInBush = false;
    hs.p2ActiveBushId = null;
    hs.p2BushHideRemaining = P2_BUSH_HIDE_MAX_SEC;
    hs.p2ShieldedByPillar = false;
    hs.p2BalconyLooked = false;
    hs.p2CrouchBlend = 0;
    hs.p2ChaseCaughtCooldown = 0;
    hs.bgmVolumeScale = 1.0;

    swapPlayerRoleMesh('moses_prince');
    updateExodusCrouchButtonUI();
    configureSceneLighting(0x60a5fa, 0xfde68a, 52, 165, 0xfff3d0, 0.96, 0xffffff, 0.58, [34, 48, 20]);

    // 1) 대형 확장 왕궁 · 대정원 · 노역장 · 사막 도주로 지형 (136×210, z ∈ [-87, +123])
    const cHall = new THREE.Color('#f3e4c3');
    const cStone = new THREE.Color('#ead4a8');
    const cGrass = new THREE.Color('#7ea852');
    const cSand = new THREE.Color('#d9a760');
    const cCliff = new THREE.Color('#b67942');
    const terrain = buildFacetedTerrainMesh(136, 210, 48, 72, getPart2Height, (x, y, z, out) => {
      const halfW = (z > 56) ? 24.0 : 36.5;
      if (Math.abs(x) > halfW || z < -57 || z > 93) out.copy(cCliff);
      else if (z < -24.5 && Math.abs(x) < 24.8) out.copy(cHall);
      else if (z >= -16 && z <= 16 && Math.abs(x) >= 18.5 && Math.abs(x) <= 33.5) out.copy(cGrass);
      else if (z >= -24.5 && z <= 23.5 && Math.abs(x) < 34.5) out.copy(cStone);
      else out.copy(cSand);
    }, 18);
    worldGroup.add(terrain);

    // 2) 1층 이집트 대강당 (옥좌의 전당: x ∈ [-24.2, +24.2], z ∈ [-53.5, -25.0], h = 10.5m)
    const muralTex0 = createHieroglyphMuralTexture(0);
    const muralTex1 = createHieroglyphMuralTexture(1);
    const muralTex2 = createHieroglyphMuralTexture(2);

    const hallGrp = new THREE.Group();
    // 북쪽 뒷벽 + 3종 대형 벽화
    addBox(hallGrp, 50.0, 10.5, 1.8, '#d8b47f', 0, 5.25, -53.5);
    addBox(hallGrp, 50.4, 0.55, 2.2, '#0284c7', 0, 10.2, -53.5, 0, 0, 0, { castShadow: false });
    addBox(hallGrp, 50.4, 0.35, 2.2, '#facc15', 0, 9.7, -53.5, 0, 0, 0, { castShadow: false });
    [[-15.0, muralTex0], [0.0, muralTex2], [15.0, muralTex1]].forEach(([mx, tex]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(14.0, 6.4),
        new THREE.MeshPhongMaterial({ map: tex, shininess: 4, specular: 0x1a1410, flatShading: false })
      );
      m.position.set(mx, 4.65, -52.52);
      m.receiveShadow = true;
      hallGrp.add(m);
    });
    registerWorldCollider(-25.2, 25.2, -54.5, -52.5);
    registerSightBlocker(-25.2, 25.2, -54.5, -52.5);

    // 서·동 대강당 측벽 + 벽화 + 상부 채광 격자창
    [-24.2, 24.2].forEach((wx, sideIdx) => {
      const sign = sideIdx === 0 ? 1 : -1;
      addBox(hallGrp, 1.8, 10.5, 29.0, '#d8b47f', wx, 5.25, -39.2);
      addBox(hallGrp, 2.1, 0.50, 29.4, '#0284c7', wx, 10.2, -39.2, 0, 0, 0, { castShadow: false });
      const sm = new THREE.Mesh(
        new THREE.PlaneGeometry(22.0, 5.8),
        new THREE.MeshPhongMaterial({ map: sideIdx === 0 ? muralTex1 : muralTex0, shininess: 4, specular: 0x1a1410, flatShading: false })
      );
      sm.position.set(wx + sign * 0.96, 4.0, -39.2);
      sm.rotation.y = sign * Math.PI * 0.5;
      sm.receiveShadow = true;
      hallGrp.add(sm);
      // 채광 격자창 (Clerestory Windows)
      [-47.0, -40.5, -34.0, -28.5].forEach(wz => {
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(4.2, 1.8),
          new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
        );
        win.position.set(wx + sign * 0.98, 8.4, wz);
        win.rotation.y = sign * Math.PI * 0.5;
        hallGrp.add(win);
      });
    });
    registerWorldCollider(-25.2, -23.2, -54.0, -24.5);
    registerSightBlocker(-25.2, -23.2, -54.0, -24.5);
    registerWorldCollider(23.2, 25.2, -54.0, -24.5);
    registerSightBlocker(23.2, 25.2, -54.0, -24.5);

    // 대강당 정면 벽 (z = -25.0 — 중앙 13m 포털 x ∈ [-6.5, +6.5] 개방!)
    addBox(hallGrp, 17.7, 10.4, 1.6, '#d8b47f', -15.35, 5.2, -25.0);
    addBox(hallGrp, 17.7, 10.4, 1.6, '#d8b47f', 15.35, 5.2, -25.0);
    addBox(hallGrp, 13.04, 4.3, 1.5, '#c9a369', 0, 7.55, -25.0);
    addBox(hallGrp, 49.0, 0.44, 2.08, '#0284c7', 0, 10.30, -25.0, 0, 0, 0, { castShadow: false });
    addBox(hallGrp, 49.0, 0.30, 2.02, '#facc15', 0, 9.72, -25.0, 0, 0, 0, { castShadow: false });
    // 정면 외벽 벽화 (1층·2층 분리 배치 — 2층 바닥·계단 참 y ∈ [4.65, 5.20] 관통 ZERO!)
    [[-15.4, muralTex2], [15.4, muralTex2]].forEach(([mx, tex]) => {
      const fm1 = new THREE.Mesh(
        new THREE.PlaneGeometry(11.0, 3.7),
        new THREE.MeshPhongMaterial({ map: tex, shininess: 4, specular: 0x1a1410, flatShading: false })
      );
      fm1.position.set(mx, 2.50, -24.16); // y ∈ [0.65, 4.35] (< 2층 바닥 하단 4.65)
      fm1.receiveShadow = true;
      hallGrp.add(fm1);
    });
    [[-15.4, muralTex0], [15.4, muralTex1]].forEach(([mx, tex]) => {
      const fm2 = new THREE.Mesh(
        new THREE.PlaneGeometry(10.6, 3.4),
        new THREE.MeshPhongMaterial({ map: tex, shininess: 4, specular: 0x1a1410, flatShading: false })
      );
      fm2.position.set(mx, 7.40, -24.16); // y ∈ [5.70, 9.10] (> 2층 바닥 5.20, < 처마 9.56)
      fm2.receiveShadow = true;
      hallGrp.add(fm2);
    });
    registerWorldCollider(-24.8, -6.5, -25.8, -24.2);
    registerSightBlocker(-24.8, -6.5, -25.8, -24.2);
    registerWorldCollider(6.5, 24.8, -25.8, -24.2);
    registerSightBlocker(6.5, 24.8, -25.8, -24.2);

    // 대강당 청색 별무늬 천장 들보 & 격자 천장 (카메라 투과 등록)
    [-48.0, -40.5, -33.0].forEach(bz => {
      addBox(hallGrp, 48.0, 0.65, 1.1, '#7c481f', 0, 9.55, bz, 0, 0, 0, { castShadow: false });
    });
    addBox(hallGrp, 48.2, 0.35, 28.0, '#1e3a8a', 0, 10.05, -39.2, 0, 0, 0, { castShadow: false });
    worldGroup.add(hallGrp);
    registerWallGroup(hallGrp);

    // 바닥 짜임 카펫 러너 (시야 투과 제외)
    [
      [0, -39.0, 6.4, 24.0, '#b45309'],
      [-11.8, -36.5, 3.2, 18.0, '#92400e'],
      [11.8, -36.5, 3.2, 18.0, '#92400e'],
      [0, 0.0, 6.8, 42.0, '#c29356']
    ].forEach(([rx, rz, rw, rd, col]) => {
      const mat = makeClayPart(new THREE.BoxGeometry(rw, 0.06, rd), col, rx, 0.03, rz, { nonCached: true, castShadow: false });
      mat.userData._noWallFade = true;
      worldGroup.add(mat);
    });

    // 바로의 황금 옥좌 단상 & 캐노피 (x = 0, z = -47.5)
    const throneGrp = new THREE.Group();
    addBox(throneGrp, 9.6, 0.35, 6.8, '#e2c598', 0, 0.175, -47.6);
    addBox(throneGrp, 8.0, 0.35, 5.4, '#d6b685', 0, 0.525, -48.0);
    addBox(throneGrp, 6.6, 0.35, 4.2, '#facc15', 0, 0.875, -48.3);
    // 황금 캐노피 기둥 4개 + 날개 태양 원반 처마
    [[-2.8, -49.8], [2.8, -49.8], [-2.8, -46.4], [2.8, -46.4]].forEach(([px, pz]) => {
      addCylinder(throneGrp, 0.18, 0.22, 4.6, 8, '#eab308', px, 3.3, pz);
    });
    addBox(throneGrp, 6.6, 0.55, 4.4, '#0369a1', 0, 5.75, -48.1);
    addBox(throneGrp, 7.0, 0.26, 4.8, '#facc15', 0, 5.42, -48.1, 0, 0, 0, { castShadow: false });
    addCylinder(throneGrp, 0.65, 0.65, 0.18, 12, '#facc15', 0, 6.15, -45.8, Math.PI * 0.5, 0, 0, { castShadow: false });
    // 황금 옥좌 의자
    addBox(throneGrp, 1.9, 0.72, 1.5, '#eab308', 0, 1.4, -48.6);
    addBox(throneGrp, 1.9, 2.2, 0.38, '#facc15', 0, 2.65, -49.25);
    addBox(throneGrp, 0.32, 0.55, 1.35, '#ca8a04', -0.95, 1.95, -48.55);
    addBox(throneGrp, 0.32, 0.55, 1.35, '#ca8a04', 0.95, 1.95, -48.55);
    worldGroup.add(throneGrp);
    registerWallGroup(throneGrp);
    registerWorldCollider(-5.2, 5.2, -51.8, -44.0);
    registerSightBlocker(-5.2, 5.2, -51.8, -44.0);

    // 낮에만 옥좌를 지키는 바로 왕 & 타조 깃털 시종 2명
    const pharaohMesh = createLowPolyPersonVariant({
      robe: '#f8fafc', bodice: '#f8fafc', belt: '#facc15', usekhGold: '#0284c7',
      skin: '#d9a476', headStyle: 'pharaoh', scale: 1.06
    });
    pharaohMesh.position.set(0, 1.05, -48.35);
    worldGroup.add(pharaohMesh);
    partDayOnlyObjs.push(pharaohMesh);

    [[-2.0, -47.8], [2.0, -47.8]].forEach(([fx, fz], idx) => {
      const fanM = createLowPolyPersonVariant({
        robe: '#fef3c7', belt: '#0284c7', skin: '#c68d5e', hair: '#1c1917',
        headStyle: idx === 0 ? 'shaven_royal' : 'nubian_wig',
        usekhGold: idx === 0 ? '#06b6d4' : '#facc15',
        scale: 0.96
      });
      fanM.position.set(fx, 0.72, fz);
      const shaft = makeClayPart(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5), '#eab308', 0.25, 1.4, 0.25, { castShadow: false });
      const plume = makeClayPart(new THREE.IcosahedronGeometry(0.45, 0), '#f8fafc', 0.25, 2.65, 0.25, { castShadow: false });
      plume.scale.set(1.2, 0.9, 0.28);
      fanM.add(shaft, plume);
      worldGroup.add(fanM);
      partDayOnlyObjs.push(fanM);
    });

    // 대강당 대형 채색 파피루스 원주 12기 (기둥 뒤 시야 차폐 — 시각 주초 반경 1.02m 일치!)
    [-16.0, -7.5, 7.5, 16.0].forEach(cx => {
      [-43.0, -35.0, -28.0].forEach(cz => {
        createEgyptianColumnMesh(cx, cz, 8.6);
        registerSightBlocker(cx - 1.02, cx + 1.02, cz - 1.02, cz + 1.02);
      });
    });

    // 북서쪽 왕실 석조 병풍 은신처 (밤의 탈출 시작 시 안전한 엄폐물 · 상단 Z-파이팅 방지 단차 분리)
    const nwScreenGrp = new THREE.Group();
    addBox(nwScreenGrp, 4.16, 2.22, 1.0, '#d8b47f', -11.8, 1.11, -45.0);
    addBox(nwScreenGrp, 4.32, 0.30, 1.12, '#c9a369', -11.8, 0.15, -45.0, 0, 0, 0, { castShadow: false });
    addBox(nwScreenGrp, 4.36, 0.24, 1.14, '#0284c7', -11.8, 2.28, -45.0, 0, 0, 0, { castShadow: false });
    addBox(nwScreenGrp, 4.40, 0.16, 1.16, '#facc15', -11.8, 1.96, -45.0, 0, 0, 0, { castShadow: false });
    addBox(nwScreenGrp, 0.40, 2.56, 1.22, '#e8cfa4', -13.94, 1.28, -45.0);
    addBox(nwScreenGrp, 0.40, 2.56, 1.22, '#e8cfa4', -9.66, 1.28, -45.0);
    worldGroup.add(nwScreenGrp);
    registerWallGroup(nwScreenGrp);
    registerWorldCollider(-13.9, -9.7, -45.5, -44.5);
    registerSightBlocker(-13.9, -9.7, -45.5, -44.5);

    // 3) 2층 왕실 오픈 테라스 발코니 ("발현의 창": x ∈ [-14.0, +14.0], z ∈ [-24.5, -16.5], y = 5.2)
    const balconyGrp = new THREE.Group();
    addBox(balconyGrp, 28.4, 0.55, 8.2, '#e2c598', 0, P2_BALCONY_Y - 0.275, -20.5);
    // 발코니 앞면 청색/황금 장식 띠
    addBox(balconyGrp, 28.6, 0.28, 8.4, '#0284c7', 0, P2_BALCONY_Y - 0.16, -20.5, 0, 0, 0, { castShadow: false });
    addBox(balconyGrp, 28.6, 0.18, 8.4, '#facc15', 0, P2_BALCONY_Y - 0.45, -20.5, 0, 0, 0, { castShadow: false });
    // 발코니 하부 지지 기둥 4기 (1층 지상 y=0..4.8)
    [-13.0, -7.2, 7.2, 13.0].forEach(bx => {
      addCylinder(balconyGrp, 0.56, 0.66, P2_BALCONY_Y - 0.35, 8, '#e8cfa4', bx, (P2_BALCONY_Y - 0.35) * 0.5, -17.2);
      addCylinder(balconyGrp, 0.62, 0.62, 0.24, 8, '#0284c7', bx, 2.2, -17.2, 0, 0, 0, { castShadow: false });
      registerWorldCollider(bx - 0.72, bx + 0.72, -17.92, -16.48);
      registerSightBlocker(bx - 0.72, bx + 0.72, -17.92, -16.48);
    });
    // 발코니 난간 (앞·서·동쪽 끝 코너 — 동쪽 계단 입구 z ∈ [-23.6, -18.8] 개방!)
    addBox(balconyGrp, 28.2, 0.85, 0.42, '#c9a369', 0, P2_BALCONY_Y + 0.42, -16.6);
    addBox(balconyGrp, 28.3, 0.18, 0.50, '#facc15', 0, P2_BALCONY_Y + 0.86, -16.6, 0, 0, 0, { castShadow: false });
    addBox(balconyGrp, 0.42, 0.85, 8.0, '#c9a369', -13.9, P2_BALCONY_Y + 0.42, -20.5);
    addBox(balconyGrp, 0.42, 0.85, 2.2, '#c9a369', 13.9, P2_BALCONY_Y + 0.42, -17.6);
    // 중앙은 하늘이 탁 트이게 개방! 좌·우 측면에만 왕실 캐노피 & 중앙 낮은 연꽃 기둥 장식
    [-13.0, -10.2, 10.2, 13.0].forEach(bx => {
      addCylinder(balconyGrp, 0.34, 0.40, 4.4, 8, '#e8cfa4', bx, P2_BALCONY_Y + 2.2, -16.85);
      addCylinder(balconyGrp, 0.56, 0.34, 0.48, 8, '#0284c7', bx, P2_BALCONY_Y + 4.15, -16.85, 0, 0, 0, { castShadow: false });
    });
    [-12.0, 12.0].forEach(sx => {
      addBox(balconyGrp, 4.4, 0.48, 8.2, '#d6b685', sx, P2_BALCONY_Y + 4.6, -20.5, 0, 0, 0, { castShadow: false });
      addBox(balconyGrp, 4.6, 0.28, 8.4, '#facc15', sx, P2_BALCONY_Y + 4.85, -20.5, 0, 0, 0, { castShadow: false });
    });
    [-3.8, 3.8].forEach(lx => {
      addCylinder(balconyGrp, 0.24, 0.28, 1.35, 8, '#e8cfa4', lx, P2_BALCONY_Y + 0.68, -16.6, 0, 0, 0, { castShadow: false });
      addCylinder(balconyGrp, 0.34, 0.20, 0.32, 8, '#facc15', lx, P2_BALCONY_Y + 1.48, -16.6, 0, 0, 0, { castShadow: false });
    });
    worldGroup.add(balconyGrp);
    registerWallGroup(balconyGrp);

    // 2층 발코니 물리 플랫폼 & 낙하 방지 난간 (모두 passUnderY: 3.4 → 1층 자유 통행!)
    if (typeof platforms !== 'undefined') {
      platforms.push({ minX: -14.0, maxX: 14.0, minZ: -24.5, maxZ: -16.5, topY: P2_BALCONY_Y, passUnderY: 3.4, ceilingBottomY: 4.55 });
      platforms.push({ minX: -14.2, maxX: 14.0, minZ: -16.8, maxZ: -16.0, topY: P2_BALCONY_Y + 1.6, wallOnly: true, passUnderY: 3.4 }); // 앞 난간
      platforms.push({ minX: -14.2, maxX: 14.0, minZ: -24.4, maxZ: -23.7, topY: P2_BALCONY_Y + 1.6, wallOnly: true, passUnderY: 3.4 }); // 뒤 난간 (정면 벽과 분리)
      platforms.push({ minX: -14.5, maxX: -13.7, minZ: -24.5, maxZ: -16.5, topY: P2_BALCONY_Y + 1.6, wallOnly: true, passUnderY: 3.4 }); // 서쪽 난간
      platforms.push({ minX: 13.7, maxX: 14.3, minZ: -18.6, maxZ: -16.5, topY: P2_BALCONY_Y + 1.6, wallOnly: true, passUnderY: 3.4 }); // 동-남 코너 난간
    }

    // 4) 대형 석조 계단 (2층 동쪽 x ∈ [14.0, 18.0] → 1층 대정원 z = -8.28 하강, 단차 0.433m)
    const stairGrp = new THREE.Group();
    // 상단 계단 참 (발코니 동쪽 끝 x=14.2와 공면 겹침 없이 맞닿음 · 물리 플랫폼은 13.8~18.2 유지)
    addBox(stairGrp, 4.0, 0.55, 5.6, '#e2c598', 16.2, P2_BALCONY_Y - 0.275, -21.4);
    addCylinder(stairGrp, 0.42, 0.48, P2_BALCONY_Y - 0.3, 8, '#d6b685', 17.6, (P2_BALCONY_Y - 0.3) * 0.5, -19.2);
    if (typeof platforms !== 'undefined') {
      platforms.push({ minX: 13.8, maxX: 18.2, minZ: -24.2, maxZ: -18.6, topY: P2_BALCONY_Y, passUnderY: 3.4, ceilingBottomY: 4.55 });
      platforms.push({ minX: 13.8, maxX: 18.3, minZ: -24.5, maxZ: -23.8, topY: P2_BALCONY_Y + 1.6, wallOnly: true, passUnderY: 3.4 });
      platforms.push({ minX: 17.9, maxX: 18.5, minZ: -24.2, maxZ: -18.6, topY: P2_BALCONY_Y + 1.6, wallOnly: true, passUnderY: 3.4 });
    }
    const stairStepCount = 11;
    const stairStepH = P2_BALCONY_Y / 12;
    for (let k = 1; k <= stairStepCount; k++) {
      const topY = P2_BALCONY_Y - k * stairStepH;
      const zStart = -18.8 + (k - 1) * 0.95;
      const stepD = 1.02;
      const zCenter = zStart + stepD * 0.5;
      addBox(stairGrp, 4.0, topY, stepD, k % 2 === 0 ? '#e8cfa4' : '#dfc292', 16.0, topY * 0.5, zCenter);
      addBox(stairGrp, 1.9, 0.04, stepD, '#b91c1c', 16.0, topY + 0.02, zCenter, 0, 0, 0, { castShadow: false });
      if (typeof platforms !== 'undefined') {
        platforms.push({ minX: 14.0, maxX: 18.0, minZ: zStart, maxZ: zStart + stepD, topY });
      }
    }
    // 계단 좌·우 장식 난간 턱
    addBox(stairGrp, 0.36, 0.9, 10.8, '#c9a369', 18.18, 2.55, -13.6, 0.41, 0, 0, { castShadow: false });
    addBox(stairGrp, 0.36, 0.9, 10.8, '#c9a369', 13.82, 2.55, -13.6, 0.41, 0, 0, { castShadow: false });
    worldGroup.add(stairGrp);
    registerWallGroup(stairGrp);

    // 5) 대정원 쌍둥이 연꽃 연못 & 외벽 성가퀴·망루
    const poolSpecs = [
      { x: -25.0, z: 0.0, w: 8.0, d: 16.0 },
      { x: 25.0, z: 3.0, w: 8.0, d: 14.0 }
    ];
    poolSpecs.forEach(ps => {
      const border = makeClayPart(new THREE.BoxGeometry(ps.w + 1.0, 0.42, ps.d + 1.0), '#d6b685', ps.x, 0.14, ps.z);
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(ps.w, ps.d),
        makeMatteMat(0x0ea5e9, { transparent: true, opacity: 0.85, nonCached: true, shininess: 24 })
      );
      water.rotation.x = -Math.PI * 0.5;
      water.position.set(ps.x, 0.32, ps.z);
      water.userData._noWallFade = true;
      worldGroup.add(border, water);
      partWaterMeshes.push(water);
      registerWorldCollider(ps.x - ps.w * 0.5 - 0.35, ps.x + ps.w * 0.5 + 0.35, ps.z - ps.d * 0.5 - 0.35, ps.z + ps.d * 0.5 + 0.35);
      for (let li = -1; li <= 1; li++) {
        const lx = ps.x + (li % 2 === 0 ? -1.4 : 1.5);
        const lz = ps.z + li * 3.8;
        worldGroup.add(makeClayPart(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 8), '#16a34a', lx, 0.34, lz, { castShadow: false }));
        worldGroup.add(makeClayPart(new THREE.DodecahedronGeometry(0.18, 0), li === 0 ? '#fef9c3' : '#fbcfe8', lx, 0.44, lz, { castShadow: false }));
      }
    });

    // 외벽 성가퀴 (x = ±34.5, z = -54..+22) & 4개 코너 망루
    [-34.5, 34.5].forEach(wx => {
      addBox(worldGroup, 2.2, 6.2, 76.0, '#c9a369', wx, 3.1, -16.0);
      for (let mz = -52; mz <= 20; mz += 4.5) {
        addBox(worldGroup, 2.5, 1.1, 2.1, '#d8b47f', wx, 6.75, mz, 0, 0, 0, { castShadow: false });
      }
      registerWorldCollider(wx - 1.3, wx + 1.3, -54.5, 22.5);
      registerSightBlocker(wx - 1.3, wx + 1.3, -54.5, 22.5);
    });
    [[-34.5, -53.5], [34.5, -53.5], [-34.5, 22.0], [34.5, 22.0]].forEach(([tx, tz]) => {
      addBox(worldGroup, 5.2, 9.6, 5.2, '#c7a472', tx, 4.8, tz);
      addBox(worldGroup, 5.8, 0.9, 5.8, '#d8b47f', tx, 9.9, tz, 0, 0, 0, { castShadow: false });
    });

    // 정원 회랑 기둥 (동쪽은 계단 출구 남쪽부터 배치!)
    [-14.0, -6.0, 2.0, 10.0].forEach(cz => {
      createEgyptianColumnMesh(-19.5, cz, 5.4);
      registerSightBlocker(-20.45, -18.55, cz - 0.95, cz + 0.95);
    });
    [-4.0, 4.0, 12.0].forEach(cz => {
      createEgyptianColumnMesh(19.5, cz, 5.4);
      registerSightBlocker(18.55, 20.45, cz - 0.95, cz + 0.95);
    });

    // 정원·성 밖 야자수
    [
      [-30.0, -11.0], [-30.0, 11.0], [30.0, -11.0], [30.0, 12.5],
      [-20.5, 16.5], [20.5, 16.5], [-19.0, 34.0], [19.0, 34.0],
      [-18.0, 56.0], [18.0, 56.0], [-16.0, 74.0], [16.0, 74.0]
    ].forEach(([px, pz], i) => {
      createLowPolyPalmMesh(px, pz, 0.95 + (i % 3) * 0.14, true);
    });
    createLowPolyCloud(-22, 32, -48, 1.35);
    createLowPolyCloud(24, 35, 10, 1.15);
    createLowPolyCloud(-10, 34, 52, 1.2);
    partClouds.forEach(cl => partDayOnlyObjs.push(cl.mesh));

    // 6) 기념비적 파일론 대정문 (z = +22.0, 중앙 13m x ∈ [-6.5, +6.5] 개방!)
    const gateGrp = new THREE.Group();
    addBox(gateGrp, 15.0, 10.8, 4.2, '#d8b47f', -14.0, 5.4, 22.0);
    addBox(gateGrp, 15.0, 10.8, 4.2, '#d8b47f', 14.0, 5.4, 22.0);
    addBox(gateGrp, 15.4, 0.65, 4.6, '#0284c7', -14.0, 10.55, 22.0, 0, 0, 0, { castShadow: false });
    addBox(gateGrp, 15.4, 0.65, 4.6, '#0284c7', 14.0, 10.55, 22.0, 0, 0, 0, { castShadow: false });
    addBox(gateGrp, 15.4, 0.35, 4.6, '#facc15', -14.0, 9.95, 22.0, 0, 0, 0, { castShadow: false });
    addBox(gateGrp, 15.4, 0.35, 4.6, '#facc15', 14.0, 9.95, 22.0, 0, 0, 0, { castShadow: false });
    // 파일론 양옆 연결 성벽
    addBox(gateGrp, 13.5, 6.2, 2.8, '#c9a369', -28.2, 3.1, 22.0);
    addBox(gateGrp, 13.5, 6.2, 2.8, '#c9a369', 28.2, 3.1, 22.0);
    // 중앙 대문 상인방 (파일론 탑과 Z-파이팅 방지 단차 분리)
    addBox(gateGrp, 13.04, 2.1, 3.8, '#c29a5e', 0, 8.55, 22.0);
    addBox(gateGrp, 13.04, 0.34, 4.0, '#0284c7', 0, 9.54, 22.0, 0, 0, 0, { castShadow: false });
    addBox(gateGrp, 13.04, 0.26, 4.0, '#facc15', 0, 7.42, 22.0, 0, 0, 0, { castShadow: false });
    worldGroup.add(gateGrp);
    registerWallGroup(gateGrp);
    registerWorldCollider(-35.5, -6.5, 19.8, 24.4);
    registerSightBlocker(-35.5, -6.5, 19.8, 24.4);
    registerWorldCollider(6.5, 35.5, 19.8, 24.4);
    registerSightBlocker(6.5, 35.5, 19.8, 24.4);

    // 4개 대형 깃대 · 쌍둥이 황금 오벨리스크 · 쌍둥이 바로 거석 좌상
    createPalaceFlagpole(-17.5, 24.4, 13.8, '#dc2626');
    createPalaceFlagpole(-9.5, 24.4, 13.8, '#0284c7');
    createPalaceFlagpole(9.5, 24.4, 13.8, '#0284c7');
    createPalaceFlagpole(17.5, 24.4, 13.8, '#dc2626');
    createEgyptianObeliskMesh(-11.2, 27.0, 11.5);
    createEgyptianObeliskMesh(11.2, 27.0, 11.5);
    registerSightBlocker(-12.4, -10.0, 25.8, 28.2);
    registerSightBlocker(10.0, 12.4, 25.8, 28.2);
    createPalaceColossusStatue(-7.8, 25.8, 0);
    createPalaceColossusStatue(7.8, 25.8, 0);

    // 7) 왕궁 NPC 2명 (낮 전용)
    const palaceSpecs = [
      {
        id: 'scribe', x: -5.5, z: -31.5, yaw: Math.PI * 0.5,
        label: '📜 왕궁 서기관',
        robe: '#fef3c7', belt: '#0284c7', skin: '#e5b288', hair: '#1e1b18',
        headStyle: 'official', usekhGold: '#eab308',
        dialogTitle: '📜 왕궁 서기관',
        dialogText: '모세 왕자님, 오늘도 학문을 훌륭히 익히셨군요. 왕궁 안은 평안하지만… 정문 밖 히브리 백성들이 무거운 벽돌 일을 하고 있답니다.'
      },
      {
        id: 'gardener', x: -14.5, z: 4.0, yaw: Math.PI * 0.5,
        label: '🌴 정원 관리인',
        robe: '#e2e8f0', belt: '#b45309', skin: '#d9a476', hair: '#292524',
        headStyle: 'shaven',
        dialogTitle: '🌴 정원 관리인',
        dialogText: '공주님께서 강가에서 왕자님을 데려오신 날이 아직도 선하답니다. 저 큰 파일론 정문 너머로 나가면 동족들이 일하는 모습을 보실 수 있을 거예요.'
      }
    ];
    palaceSpecs.forEach(sp => {
      const m = createLowPolyPersonVariant({
        robe: sp.robe, belt: sp.belt, skin: sp.skin, hair: sp.hair,
        headStyle: sp.headStyle, usekhGold: sp.usekhGold, scale: 0.98
      });
      m.position.set(sp.x, getPart2Height(sp.x, sp.z), sp.z);
      m.rotation.set(0, sp.yaw, 0);
      worldGroup.add(m);
      partDayOnlyObjs.push(m);
      partNpcs.push({
        id: sp.id, kind: 'palace', x: sp.x, z: sp.z, mesh: m,
        label: createWorldLabelEl(sp.label, 'bg-sky-900/90 text-amber-200 border border-amber-300'),
        dialogTitle: sp.dialogTitle, dialogText: sp.dialogText, talked: false
      });
    });

    // 8) 2층 발코니 바로 아래 하부 공사장 & 성문 밖 벽돌 노역장 (움직이는 백성들!)
    const brickStacks = [
      [-10.5, 1.5], [-10.5, 11.5], [10.5, 1.5], [10.5, 12.5],
      [-10.5, 36.0], [10.5, 36.0], [-11.0, 46.5], [11.0, 46.5]
    ];
    brickStacks.forEach(([bx, bz]) => {
      const stack = new THREE.Group();
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3 - r; c++) {
          addBox(stack, 1.05, 0.45, 0.65, (r + c) % 2 === 0 ? '#a16207' : '#854d0e', (c - (2 - r) * 0.5) * 1.12, 0.22 + r * 0.46, 0);
        }
      }
      stack.position.set(bx, getPart2Height(bx, bz), bz);
      worldGroup.add(stack);
      registerWorldCollider(bx - 1.8, bx + 1.8, bz - 0.6, bz + 0.6);
    });

    // 발코니에서 내려다보이는 하부 광장 벽돌 운반 백성 4명 + 감독관 1명
    createBrickCarryingWorker(-7.5, -2.5, -7.5, 13.5, 0, 1.65);
    createBrickCarryingWorker(-4.0, 13.0, -4.0, -2.0, 1, 1.50);
    createBrickCarryingWorker(4.2, -1.5, 4.2, 13.5, 2, 1.60);
    createBrickCarryingWorker(7.5, 12.0, 7.5, -2.0, 3, 1.55);

    const yardOverseer = createLowPolyPersonVariant({
      robe: '#f8fafc', belt: '#b91c1c', skin: '#c68d5e', hair: '#1c1917',
      headStyle: 'guard', headcloth: '#fee2e2', expression: 'angry', withRod: true, scale: 1.03
    });
    yardOverseer.position.set(0.0, 0, 6.0);
    worldGroup.add(yardOverseer);
    partDayOnlyObjs.push(yardOverseer);
    partWorkers.push({
      mesh: yardOverseer, kind: 'overseer',
      ax: -2.0, az: 2.0, bx: 2.0, bz: 10.5,
      x: 0, z: 6.0, goingToB: true, speed: 1.9, pauseTimer: 0.4, phase: 2.0
    });

    // 성문 밖 벽돌 노역장 벽돌 운반 백성 4명
    createBrickCarryingWorker(-7.5, 31.0, -7.5, 49.0, 4, 1.60);
    createBrickCarryingWorker(-4.5, 48.0, -4.5, 32.0, 5, 1.48);
    createBrickCarryingWorker(4.5, 32.0, 4.5, 49.0, 6, 1.58);
    createBrickCarryingWorker(7.5, 48.0, 7.5, 31.0, 7, 1.52);

    // 사건 중심 히브리 백성 & 감독관 (성문 밖 z = 41.0, 낮 전용)
    const victimMesh = createLowPolyPersonVariant({
      robe: '#bfa480', belt: '#5c4028', skin: '#d9a476', hair: '#3f2e1f',
      headStyle: 'hebrew', headcloth: '#d6c3a5', scale: 0.96
    });
    victimMesh.position.set(0.0, 0, 41.0);
    victimMesh.rotation.set(0, Math.PI * 0.45, 0);
    worldGroup.add(victimMesh);
    partDayOnlyObjs.push(victimMesh);
    partHebrewVictimObj = {
      id: 'hebrew_elder', kind: 'hebrew', x: 0.0, z: 41.0, mesh: victimMesh,
      label: createWorldLabelEl('😢 고통받는 히브리 백성', 'bg-amber-900/90 text-amber-100 border border-amber-400')
    };

    const overseerMesh = createLowPolyPersonVariant({
      robe: '#f8fafc', belt: '#b91c1c', skin: '#c68d5e', hair: '#1c1917',
      headStyle: 'guard', headcloth: '#fee2e2', expression: 'angry', withRod: true, scale: 1.05
    });
    overseerMesh.position.set(2.4, 0, 41.6);
    overseerMesh.rotation.set(0, -Math.PI * 0.62, 0);
    worldGroup.add(overseerMesh);
    partDayOnlyObjs.push(overseerMesh);
    partOverseerObj = { x: 2.4, z: 41.6, mesh: overseerMesh };

    // 9) 청동 화로 / 횃불 12기 (밤에 불꽃과 점광원 활성화!)
    [
      [-5.2, -43.0, true], [5.2, -43.0, false],
      [-5.2, -31.0, true], [5.2, -31.0, false],
      [-5.8, -16.0, false], [5.8, -16.0, false],
      [-5.8, 19.2, true], [5.8, 19.2, false],
      [-5.8, 25.0, false], [5.8, 25.0, false],
      [-5.2, P2_ESCAPE_ARCH_Z - 1.5, true], [5.2, P2_ESCAPE_ARCH_Z - 1.5, false]
    ].forEach(([bx, bz, hasLt]) => createPalaceBrazier(bx, bz, 0, hasLt));

    // 10) 밤하늘 초승달 & 별 45개 (낮에는 숨김)
    const moonGrp = new THREE.Group();
    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3, side: THREE.DoubleSide })
    );
    const moonMask = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 20),
      new THREE.MeshBasicMaterial({ color: 0x0b1530, side: THREE.DoubleSide })
    );
    moonMask.position.set(1.4, 0.8, 0.12);
    moonGrp.add(moonDisc, moonMask);
    moonGrp.position.set(-28, 42, 108);
    moonGrp.rotation.y = Math.PI;
    moonGrp.visible = false;
    worldGroup.add(moonGrp);
    partNightSkyObjs.push(moonGrp);

    for (let si = 0; si < 45; si++) {
      const ang = (si * 2.3999) % (Math.PI * 2);
      const rad = 32 + (si % 7) * 11;
      const sx = Math.cos(ang) * rad;
      const sz = 18 + Math.sin(ang) * rad * 1.15;
      const sy = 34 + (si % 5) * 4.5;
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28 + (si % 3) * 0.1, 0),
        new THREE.MeshBasicMaterial({ color: si % 3 === 0 ? 0xfef08a : 0xe0f2fe })
      );
      star.position.set(sx, sy, sz);
      star.visible = false;
      worldGroup.add(star);
      partNightSkyObjs.push(star);
    }

    // 11) 성문 밖 좌·우 우회 차단 자연 바위/담장 (|x| > 16.5 우회 방지!)
    [-18.8, 18.8].forEach((wx, sIdx) => {
      addBox(worldGroup, 4.2, 3.8, 58.0, '#b57b46', wx, 1.9, 58.0);
      for (let rz = 31.0; rz <= 85.0; rz += 6.5) {
        const bldr = makeClayPart(
          new THREE.DodecahedronGeometry(2.1 + ((Math.round(rz) + sIdx) % 2) * 0.45, 0),
          sIdx === 0 ? '#a86939' : '#965c32',
          wx + (sIdx === 0 ? 1.0 : -1.0), 1.4, rz
        );
        bldr.scale.set(1.15, 0.85, 1.25);
        worldGroup.add(bldr);
      }
    });
    registerWorldCollider(-36.0, -16.5, 29.0, 88.0);
    registerSightBlocker(-36.0, -16.5, 29.0, 88.0);
    registerWorldCollider(16.5, 36.0, 29.0, 88.0);
    registerSightBlocker(16.5, 36.0, 29.0, 88.0);

    // 11-B) 밤의 은신 수풀 22곳 (궁전 내부 z < -16.5에는 없음 · 핵심 이동 동선마다 전략 배치!)
    const bushCoords = [
      // 왕궁 뜰 & 정원 (10곳)
      [-11.5, -13.5], [11.5, -13.5], [-2.5, -6.0], [-14.0, -2.5], [14.0, -2.5],
      [2.5, 4.5], [-15.2, 11.5], [15.2, 11.5], [-8.5, 16.5], [8.5, 16.5],
      // 성문 밖 노역장 & 미디안 협곡 (12곳)
      [-10.5, 31.5], [10.5, 31.5], [0.0, 36.5], [-11.5, 42.5], [11.5, 42.5],
      [-1.0, 48.0], [-10.5, 54.5], [10.5, 54.5], [0.0, 61.5],
      [-10.0, 68.5], [10.0, 68.5], [0.0, 77.5]
    ];
    bushCoords.forEach(([bx, bz], idx) => createHidingBushCluster(`p2_b${idx}`, bx, bz));

    // 12) 미디안 광야 탈출구 아치 (z = 86.0)
    const archGrp = new THREE.Group();
    addBox(archGrp, 2.6, 7.2, 2.6, '#c2884f', -4.8, 3.6, P2_ESCAPE_ARCH_Z);
    addBox(archGrp, 2.6, 7.2, 2.6, '#c2884f', 4.8, 3.6, P2_ESCAPE_ARCH_Z);
    addBox(archGrp, 12.2, 1.8, 2.8, '#d99b52', 0, 7.4, P2_ESCAPE_ARCH_Z);
    const gateGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(7.0, 6.2),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    gateGlow.position.set(0, 3.2, P2_ESCAPE_ARCH_Z);
    gateGlow.userData._noWallFade = true;
    archGrp.add(gateGlow);
    worldGroup.add(archGrp);
    partEscapeArchPos = { x: 0, z: P2_ESCAPE_ARCH_Z };
    partEscapeArchLabel = createWorldLabelEl('🌙 미디안 광야 탈출구', 'bg-amber-400 text-slate-950 border border-amber-700');

    // 13) 밤의 경비병 17명 (순찰형 + 코너 회전 보초형 — 양옆 정원·구석·협곡 전면 커버!)
    const nightGuardSpecs = [
      // 왕궁 내부 (3명 — 기둥 사이 개방 통로 순찰, 기둥 엄폐 필수)
      { kind: 'patrol', wp: [[-4.5, -39.2], [4.5, -39.2], [4.5, -33.2], [-4.5, -33.2]], speed: 2.55, range: 9.2, pauseSec: 0.3 },
      { kind: 'patrol', wp: [[-20.5, -31.5], [20.5, -31.5]], speed: 2.90, range: 9.2, pauseSec: 0.45 },
      { kind: 'patrol', wp: [[-5.0, -26.4], [5.0, -26.4]], speed: 2.70, range: 9.4, pauseSec: 0.5 },
      // 왕궁 뜰 & 양쪽 연못 바깥 우회로 (6명)
      { kind: 'patrol', wp: [[-14.5, -10.5], [14.5, -10.5], [14.5, -1.5], [-14.5, -1.5]], speed: 2.85, range: 9.8, pauseSec: 0.3 },
      { kind: 'patrol', wp: [[15.0, 7.5], [-15.0, 7.5], [-15.0, 16.5], [15.0, 16.5]], speed: 2.95, range: 10.0, pauseSec: 0.3 },
      { kind: 'patrol', wp: [[-31.5, -16.0], [-31.5, 14.8], [-17.6, 14.8], [-17.6, -16.0]], speed: 2.85, range: 9.5, pauseSec: 0.35 },
      { kind: 'patrol', wp: [[31.5, 14.8], [31.5, -7.2], [17.6, -7.2], [17.6, 14.8]], speed: 2.85, range: 9.5, pauseSec: 0.35 },
      { kind: 'sentry', x: -9.5, z: 18.8, baseYaw: 2.35, sweepAmp: 0.72, sweepSpeed: 1.25, range: 9.6, phase: 0.0 },
      { kind: 'sentry', x: 9.5, z: 18.8, baseYaw: -2.35, sweepAmp: 0.72, sweepSpeed: 1.25, range: 9.6, phase: 1.8 },
      // 성문 밖 노역장 & 미디안 협곡 (8명)
      { kind: 'patrol', wp: [[-14.0, 33.0], [14.0, 33.0]], speed: 3.00, range: 10.2, pauseSec: 0.4 },
      { kind: 'patrol', wp: [[14.0, 42.5], [-14.0, 42.5], [-14.0, 51.0], [14.0, 51.0]], speed: 3.05, range: 10.2, pauseSec: 0.35 },
      { kind: 'sentry', x: -14.5, z: 38.0, baseYaw: 1.35, sweepAmp: 0.70, sweepSpeed: 1.30, range: 10.0, phase: 0.4 },
      { kind: 'sentry', x: 14.5, z: 46.5, baseYaw: -1.35, sweepAmp: 0.70, sweepSpeed: 1.30, range: 10.0, phase: 2.1 },
      { kind: 'patrol', wp: [[-13.5, 58.5], [13.5, 58.5], [13.5, 67.5], [-13.5, 67.5]], speed: 3.10, range: 10.4, pauseSec: 0.35 },
      { kind: 'patrol', wp: [[-12.0, 76.5], [12.0, 76.5]], speed: 3.00, range: 10.2, pauseSec: 0.45 },
      { kind: 'sentry', x: -10.5, z: 82.0, baseYaw: 2.55, sweepAmp: 0.62, sweepSpeed: 1.35, range: 9.8, phase: 0.9 },
      { kind: 'sentry', x: 10.5, z: 82.0, baseYaw: -2.55, sweepAmp: 0.62, sweepSpeed: 1.35, range: 9.8, phase: 2.5 }
    ];
    nightGuardSpecs.forEach((rt, idx) => {
      const gm = createLowPolyPersonVariant({
        robe: '#f8fafc', belt: rt.kind === 'sentry' ? '#7c2d12' : '#b91c1c', skin: '#d4a373', hair: '#1c1917',
        headStyle: 'guard', headcloth: rt.kind === 'sentry' ? '#fde68a' : '#fef3c7', sandal: '#78350f', sandalSole: '#451a03', scale: 1.03
      });
      // 왼손 횃불 소품
      const torchStick = makeClayPart(new THREE.CylinderGeometry(0.04, 0.03, 0.9, 5), '#5c3a1e', -0.45, 1.35, 0.32, { castShadow: false });
      const torchFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.36, 5),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      torchFlame.position.set(-0.45, 1.88, 0.32);
      torchFlame.userData._noWallFade = true;
      gm.add(torchStick, torchFlame);

      const isSentry = (rt.kind === 'sentry');
      const sx = isSentry ? rt.x : rt.wp[0][0];
      const sz = isSentry ? rt.z : rt.wp[0][1];
      const initYaw = isSentry ? rt.baseYaw : Math.atan2(rt.wp[1][0] - sx, rt.wp[1][1] - sz);
      gm.position.set(sx, 0, sz);
      gm.rotation.set(0, initYaw, 0);
      gm.visible = false;
      worldGroup.add(gm);

      const visionCone = createTerrainVisionCone(rt.range, P2_GUARD_SIGHT_HALF_ANGLE, 8, 28);
      visionCone.fillMesh.visible = false;
      visionCone.borderMesh.visible = false;
      partGuards.push({
        id: `p2_g${idx}`,
        kind: rt.kind,
        mesh: gm,
        visionCone,
        wp: rt.wp || null,
        wpIdx: 1,
        speed: rt.speed || 0,
        baseYaw: isSentry ? rt.baseYaw : initYaw,
        sweepAmp: rt.sweepAmp || 0,
        sweepSpeed: rt.sweepSpeed || 1.2,
        phase: rt.phase || 0,
        sightRange: rt.range,
        sightHalfAngle: P2_GUARD_SIGHT_HALF_ANGLE,
        pauseSec: rt.pauseSec || 0.3,
        pauseTimer: 0,
        homeX: sx,
        homeZ: sz,
        x: sx,
        z: sz,
        yaw: initYaw
      });
    });

    partBeaconGrp = createBeaconMesh();
    currentMapRectBounds = P2_BOUNDS;

    // 2층 왕실 발코니에서 아래 공사장을 내려다보며 시작!
    playerPos.set(P2_START_POS.x, P2_START_POS.y, P2_START_POS.z);
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = P2_START_POS.y;
    if (typeof playerVelY !== 'undefined') playerVelY = 0;
    playerFacing = 0;
    cameraYaw = Math.PI;
    cameraTargetYaw = Math.PI;
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();

    updateExodusHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
  }

  // ==================== PART 3. 불타는 떨기나무 ====================
  function buildBurningBushMonument() {
    const grp = new THREE.Group();
    grp.position.set(BUSH_POS.x, BUSH_POS.y, BUSH_POS.z);

    // 1) 타지 않는 아카시아 떨기나무 본체 (줄기와 초록/올리브 잎 그대로 보존!)
    const trunkBase = makeClayPart(new THREE.CylinderGeometry(0.24, 0.36, 1.35, 6), '#6b4423', 0, 0.65, 0, { nonCached: true });
    grp.add(trunkBase);
    [
      [-0.55, 1.25, 0.20, 0.55, -0.45],
      [ 0.58, 1.30, -0.15, -0.52, 0.42],
      [ 0.05, 1.45, 0.52, 0.15, 0.58],
      [-0.22, 1.38, -0.52, 0.35, -0.35]
    ].forEach(([bx, by, bz, rz, rx]) => {
      const br = makeClayPart(new THREE.CylinderGeometry(0.08, 0.16, 1.25, 5), '#5c371c', bx * 0.6, by * 0.72, bz * 0.6, { nonCached: true });
      br.rotation.set(rx, 0, rz);
      grp.add(br);
      const leaf = makeClayPart(new THREE.IcosahedronGeometry(0.68, 0), '#4d7c0f', bx, by + 0.25, bz, { nonCached: true });
      leaf.scale.set(1.18, 0.85, 1.12);
      grp.add(leaf);
    });
    const centerCrown = makeClayPart(new THREE.IcosahedronGeometry(0.92, 0), '#65a30d', 0, 1.72, 0, { nonCached: true });
    centerCrown.scale.set(1.22, 0.88, 1.16);
    grp.add(centerCrown);

    // 2) 다층 로우폴리 불꽃 (절대 나무를 태워 검게 만들지 않고 위·주변에서 흔들림)
    const flames = [];
    const flameSpecs = [
      { x:  0.00, y: 2.25, z:  0.00, r: 0.72, h: 1.95, col: 0xea580c, op: 0.78 },
      { x:  0.00, y: 2.38, z:  0.00, r: 0.52, h: 1.75, col: 0xf97316, op: 0.86 },
      { x:  0.00, y: 2.48, z:  0.00, r: 0.34, h: 1.45, col: 0xfef08a, op: 0.94 },
      { x: -0.68, y: 1.95, z:  0.22, r: 0.42, h: 1.28, col: 0xf97316, op: 0.82 },
      { x:  0.70, y: 2.02, z: -0.18, r: 0.40, h: 1.32, col: 0xfacc15, op: 0.84 },
      { x:  0.18, y: 2.00, z:  0.62, r: 0.36, h: 1.15, col: 0xea580c, op: 0.80 },
      { x: -0.25, y: 1.96, z: -0.58, r: 0.36, h: 1.12, col: 0xf97316, op: 0.80 }
    ];
    flameSpecs.forEach((fs, idx) => {
      const fMat = new THREE.MeshBasicMaterial({
        color: fs.col, transparent: true, opacity: fs.op, depthWrite: false
      });
      const fMesh = new THREE.Mesh(new THREE.ConeGeometry(fs.r, fs.h, 5), fMat);
      fMesh.position.set(fs.x, fs.y, fs.z);
      fMesh.userData._noWallFade = true;
      grp.add(fMesh);
      flames.push({ mesh: fMesh, baseY: fs.y, baseX: fs.x, baseZ: fs.z, phase: idx * 1.15 });
    });

    // 3) 떠오르는 불티 입자
    const embers = [];
    for (let i = 0; i < 18; i++) {
      const em = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.08 + (i % 3) * 0.03, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfef08a : 0xfb923c })
      );
      em.userData._noWallFade = true;
      grp.add(em);
      embers.push({
        mesh: em,
        angle: (i / 18) * Math.PI * 2,
        rad: 0.35 + (i % 4) * 0.32,
        yOff: (i / 18) * 3.8,
        speed: 1.2 + (i % 4) * 0.42
      });
    }

    // 4) 거룩한 땅 바닥 원형 빛 테두리
    const holyRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 28),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
    );
    holyRing.rotation.x = -Math.PI * 0.5;
    holyRing.position.y = 0.06;
    holyRing.userData._noWallFade = true;
    grp.add(holyRing);

    // 5) 하나님의 임재를 상징하는 순수한 황금 빛기둥 & 광륜 (절대 사람 형상 없음!)
    const godLightGrp = new THREE.Group();
    const outerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const innerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.6, 38, 16, 1, true), outerBeamMat);
    outerBeam.position.y = 19;
    const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.8, 38, 12, 1, true), innerBeamMat);
    innerBeam.position.y = 19;
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), haloMat);
    halo.position.set(0, 2.5, -0.35);
    godLightGrp.add(outerBeam, innerBeam, halo);
    godLightGrp.userData = { outerBeamMat, innerBeamMat, haloMat, halo, intensityTarget: 0.12, intensityCur: 0.12 };
    grp.add(godLightGrp);
    partGodLightGroup = godLightGrp;

    // 6) 따뜻한 흔들림 점광원 (모바일 성능 보호: 그림자 비활성)
    const bushLight = new THREE.PointLight(0xffa93a, 1.4, 22, 1.4);
    bushLight.position.set(0, 2.8, 0.5);
    bushLight.castShadow = false;
    grp.add(bushLight);
    partBushPointLight = bushLight;

    worldGroup.add(grp);
    registerWorldCollider(BUSH_POS.x - 1.2, BUSH_POS.x + 1.2, BUSH_POS.z - 1.2, BUSH_POS.z + 1.2);
    partBurningBush = {
      mesh: grp,
      flames,
      embers,
      holyRing,
      label: createWorldLabelEl('🔥 타지 않는 떨기나무', 'bg-amber-500 text-slate-950 border border-amber-200')
    };
  }

  function buildPart3MidianHoreb() {
    clearPartZoneGeometry();
    hs.activePart = 3;
    hs.phase = 'p3_herd_sheep';
    hs.p3FoundSheepCount = 0;
    hs.p3BushCutsceneStep = 0;
    hs.p3SandalAnimTimer = 0;
    hs.p3BendBlend = 0;
    hs.isBarefoot = false;
    hs.bgmVolumeScale = 1.0;

    swapPlayerRoleMesh('moses_shepherd');
    configureSceneLighting(0xf5b96b, 0xf7cfa0, 32, 118, 0xffe4ad, 0.96, 0xfff3e0, 0.50, [22, 30, 18]);

    // 1) 미디안 광야 & 호렙산 다면체 황토 지형
    const cOchre = new THREE.Color('#d99b52');
    const cRed = new THREE.Color('#b45b32');
    const cTrail = new THREE.Color('#e6c592');
    const cGrass = new THREE.Color('#7ca34a');
    const terrain = buildFacetedTerrainMesh(86, 116, 36, 44, getPart3Height, (x, y, z, out) => {
      const distTrail = Math.abs(x - getPart3TrailCenterX(z));
      if (z > 14 && distTrail < 6.5) out.copy(cGrass).lerp(cOchre, 0.35);
      else if (distTrail < 3.6 && z <= 14 && z >= -24) out.copy(cTrail);
      else if (y > 4.5 || Math.abs(x) > 16.0) out.copy(cRed).lerp(cOchre, 0.3);
      else out.copy(cOchre);
    }, -4);
    worldGroup.add(terrain);

    // 2) 바위·관목 자연물
    const rockSpots = [
      [-12, 26, 2.2], [12, 22, 2.0], [-14, 10, 2.8], [13, 12, 2.5],
      [-11, -2, 2.6], [12, -5, 2.9], [-9.5, -19, 3.0], [10.0, -21, 2.8],
      [-12, -31, 4.2], [12, -31, 4.0], [-7, -38, 5.2], [7, -38, 5.0]
    ];
    rockSpots.forEach(([rx, rz, rs], i) => {
      const ry = getPart3Height(rx, rz);
      const rock = makeClayPart(new THREE.DodecahedronGeometry(rs, 0), i % 2 === 0 ? '#a85d37' : '#8f4d2c', rx, ry + rs * 0.42, rz);
      rock.scale.set(1.25, 0.85, 1.05);
      worldGroup.add(rock);
      registerWorldCollider(rx - rs * 0.9, rx + rs * 0.9, rz - rs * 0.9, rz + rs * 0.9);
    });
    [[8, 28], [-8, 15], [7, 2], [-7, -11]].forEach(([bx, bz]) => {
      const by = getPart3Height(bx, bz);
      const bush = makeClayPart(new THREE.IcosahedronGeometry(0.75, 0), '#6b8e23', bx, by + 0.45, bz, { castShadow: false });
      bush.scale.set(1.15, 0.72, 1.15);
      worldGroup.add(bush);
    });
    createLowPolyCloud(-18, 28, -42, 1.25, '#fff3db');
    createLowPolyCloud(19, 30, -34, 1.05, '#ffe8c2');

    // 3) 불타는 떨기나무 & 벗어 둔 샌들
    buildBurningBushMonument();
    partDroppedSandals = createDroppedSandalsPairMesh();

    // 4) 양 떼 6마리 (동행 4마리 + 산기슭 길 잃은 양 2마리)
    const sheepSpecs = [
      { x: -1.8, z: 27.5, lost: false },
      { x:  1.9, z: 27.0, lost: false },
      { x: -2.6, z: 24.5, lost: false },
      { x:  2.4, z: 24.2, lost: false },
      { x: -10.5, z: 18.0, lost: true },
      { x:   9.8, z:  4.5, lost: true }
    ];
    sheepSpecs.forEach((sp, idx) => {
      const sMesh = (typeof createLowPolyAnimalMesh === 'function')
        ? createLowPolyAnimalMesh('sheep', 0.92 + (idx % 2) * 0.1)
        : makeClayPart(new THREE.DodecahedronGeometry(0.6, 0), '#f8fafc', 0, 0.5, 0);
      const sy = getPart3Height(sp.x, sp.z);
      sMesh.position.set(sp.x, sy, sp.z);
      worldGroup.add(sMesh);
      partSheep.push({
        id: `sh_${idx}`,
        mesh: sMesh,
        x: sp.x,
        z: sp.z,
        lost: sp.lost,
        found: !sp.lost,
        settled: false,
        phase: idx * 0.95,
        label: sp.lost ? createWorldLabelEl('🐑 길 잃은 양', 'bg-amber-300 text-slate-950 border border-amber-700') : null
      });
    });

    partBeaconGrp = createBeaconMesh();
    currentMapRectBounds = P3_BOUNDS;

    playerPos.set(0, getPart3Height(0, 29.5), 29.5);
    playerFacing = Math.PI; // -Z (호렙산 방향)
    cameraYaw = 0;
    cameraTargetYaw = 0;
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();

    updateExodusHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
  }

  // -----------------------------------------------------------------------
  // 8. PART 전환 & 컷신 시퀀스
  // -----------------------------------------------------------------------
  function transitionToPartWithCard(targetPart, icon, title, sub, buildFn) {
    window.exodusHiddenCutsceneActive = true;
    isPlaying = false;
    hideContextActionButton();
    setBlackFadeOverlay(1, icon, title, sub);
    scheduleHiddenTimer(() => {
      buildFn();
      window.exodusHiddenCutsceneActive = false;
      isPlaying = true;
      scheduleHiddenTimer(() => {
        setBlackFadeOverlay(0);
      }, 280);
    }, 2600);
  }

  function openPart1PrincessDiscoveryDialogs() {
    if (!hs || hs.phase !== 'p1_princess_cutscene') return;
    const pavTopY = getPart1PavilionTopY();
    openExodusDialogWithVoice({
      speaker: '👑 바로의 딸 (공주)',
      profileKey: 'princess',
      category: 'story',
      badgeLabel: '출애굽기 2:5~6 · 공주의 발견',
      badgeCls: 'bg-sky-200 text-sky-950',
      voiceKey: 'ep2h_p1_princess01',
      text: '어머, 갈대 사이에 작은 상자가 떠 있구나! 뚜껑을 열어 보니 히브리 아기가 곱게 잠들어 있어… 참 불쌍하고 사랑스럽구나. 내가 이 아기를 거두어 키워야겠어.',
      btnText: '공주님께 다가가기 ▶',
      hideCancel: true,
      onConfirm: () => {
        hs.p1CutsceneStep = 4;
        hs.p1CutsceneTimer = 0;
        if (typeof playerGroup !== 'undefined' && playerGroup) {
          playerPos.set(2.0, pavTopY, -23.1);
          if (typeof lastGroundedY !== 'undefined') lastGroundedY = pavTopY;
          playerFacing = Math.atan2(0.52 - 2.0, -24.68 - (-23.1));
          playerGroup.position.copy(playerPos);
          playerGroup.rotation.set(0, playerFacing, 0);
        }
        openExodusDialogWithVoice({
          speaker: '👧 어린 미리암',
          profileKey: 'miriam',
          category: 'story',
          badgeLabel: '출애굽기 2:7 · 미리암의 지혜',
          badgeCls: 'bg-amber-200 text-amber-950',
          voiceKey: 'ep2h_p1_miriam01',
          text: '공주님! 제가 가서 이 아기에게 젖을 먹여 줄 히브리 유모를 불러올까요?',
          btnText: '답변 듣기 ▶',
          hideCancel: true,
          onConfirm: () => {
            openExodusDialogWithVoice({
              speaker: '👑 바로의 딸 (공주)',
              profileKey: 'princess',
              category: 'word',
              badgeLabel: '출애굽기 2:10 · 모세의 이름',
              badgeCls: 'bg-amber-300 text-slate-950',
              voiceKey: 'ep2h_p1_princess02',
              text: '그래, 어서 다녀오렴! 물에서 건져냈으니 이 아이의 이름은 "모세"라 부르겠어.',
              btnText: 'PART 2로 이어가기 ▶',
              hideCancel: true,
              onConfirm: () => {
                if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
                transitionToPartWithCard(
                  2,
                  '🏛️',
                  'PART 2 · 세월이 흘러… 이집트 왕궁',
                  '하나님의 보호 속에서 모세는 이집트 왕궁의 왕자로 자랐어요',
                  buildPart2EgyptianPalace
                );
              }
            });
          }
        });
      }
    });
  }

  function startPart1EndingCutscene() {
    if (!hs || hs.phase === 'p1_princess_cutscene') return;
    hs.phase = 'p1_princess_cutscene';
    hs.p1CutsceneStep = 1;
    hs.p1CutsceneTimer = 0;
    hs.cutsceneTimer = 0;
    hs.p1Crouching = false;
    hs.p1CrouchBlend = 0;
    hs.p1InReedZone = false;
    hs.p1HiddenInReeds = false;
    if (typeof playerLimbs !== 'undefined' && playerLimbs) {
      resetNaturalMosesBend(typeof playerGroup !== 'undefined' ? playerGroup : null, playerLimbs);
    }
    window.exodusHiddenCutsceneActive = true;
    hideContextActionButton();
    updateExodusCrouchButtonUI();
    if (partBasketObj && partBasketObj.label) hideWorldLabel(partBasketObj.label);
    if (partBasketObj && partBasketObj.spotMarker) updatePart1ActionSpotMarker(partBasketObj.spotMarker, 0, false, false);
    partSnags.forEach(sn => {
      if (sn.spotMarker) updatePart1ActionSpotMarker(sn.spotMarker, 0, false, false);
      if (sn.label) hideWorldLabel(sn.label);
    });
    if (partPrincessObj && partPrincessObj.label) hideWorldLabel(partPrincessObj.label);
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);

    const pavTopY = getPart1PavilionTopY();
    if (partBasketObj && partBasketObj.mesh) {
      hs.p1BasketStartPos = {
        x: partBasketObj.mesh.position.x,
        y: partBasketObj.mesh.position.y,
        z: partBasketObj.mesh.position.z
      };
      setBasketLidOpen(partBasketObj.mesh, 0);
    } else {
      hs.p1BasketStartPos = { x: -2.4, y: -0.04, z: -24.0 };
    }

    // 공주·시녀·미리암을 물가 계단과 단상 위에 정확히 배치 (잠김 방지!)
    if (partPrincessObj && partPrincessObj.mesh) {
      partPrincessObj.mesh.position.set(0.52, pavTopY * 0.52, -24.68);
      partPrincessObj.mesh.rotation.set(0, Math.atan2(-0.56 - 0.52, -24.52 - (-24.68)), 0);
    }
    if (Array.isArray(partMaidObjs)) {
      const maidSpots = [[2.6, -26.4], [2.8, -23.5]];
      partMaidObjs.forEach((maid, idx) => {
        if (!maid || !maidSpots[idx]) return;
        const [mx, mz] = maidSpots[idx];
        maid.position.set(mx, pavTopY, mz);
        maid.rotation.set(0, Math.atan2(-0.56 - mx, -24.52 - mz), 0);
      });
    }
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerPos.set(3.4, pavTopY, -22.2);
      if (typeof lastGroundedY !== 'undefined') lastGroundedY = pavTopY;
      if (typeof playerVelY !== 'undefined') playerVelY = 0;
      playerFacing = Math.atan2(0.52 - 3.4, -24.68 - (-22.2));
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, playerFacing, 0);
    }

    // 아기 모세가 뚜껑 속에서 드러날 때 비추는 따뜻한 은은한 빛
    if (typeof worldGroup !== 'undefined' && worldGroup) {
      if (!partBabyLight) {
        partBabyLight = new THREE.PointLight(0xffe6b3, 0, 6.0);
        worldGroup.add(partBabyLight);
      }
      partBabyLight.position.set(-0.42, pavTopY * 0.52 + 1.25, -24.25);
      partBabyLight.intensity = 0;
    }

    if (typeof camera !== 'undefined' && camera) {
      camera.position.set(-1.65, pavTopY * 0.52 + 2.05, -20.5);
      camera.lookAt(-1.25, pavTopY * 0.52 + 0.42, -24.35);
    }
    updateExodusHiddenHudUI();
  }

  // -----------------------------------------------------------------------
  // 8-B. PART 2 그림자 실루엣 컷신 & 수풀 은신 타이머 UI & 밤의 잠입 탈출
  // -----------------------------------------------------------------------
  const SHADOW_SCENES = [
    { badge: '출애굽기 2:11 · 고통받는 동족 (1/4)', text: '어른이 된 모세가 성문 밖에 나갔을 때, 이집트 감독관이 힘없는 히브리 백성을 매질하며 괴롭히고 있었어요.' },
    { badge: '출애굽기 2:12 · 모세의 큰 실수 (2/4)', text: '화가 난 모세는 주위를 살핀 뒤, 달려들어 이집트 감독관을 쳐서 죽이고 말았어요.' },
    { badge: '출애굽기 2:12 · 모래 속에 숨김 (3/4)', text: '두려워진 모세는 쓰러진 감독관을 모래 속에 덮어 숨겼지만, 이 일은 곧 사람들에게 알려지고 말았어요.' },
    { badge: '출애굽기 2:15 · 바로의 분노와 밤의 추격 (4/4)', text: '소식을 들은 바로 왕이 모세를 잡으려 했어요! 모세는 그날 밤 경비병을 피해 미디안 광야로 도망쳐야 했어요.' }
  ];

  function ensureShadowCutsceneOverlay() {
    let el = document.getElementById('exodus-shadow-cutscene');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'exodus-shadow-cutscene';
    el.className = 'hidden fixed inset-0 z-[142] flex-col items-center justify-center bg-slate-950/96 pointer-events-auto overflow-hidden';
    el.style.height = '100dvh';
    el.style.boxSizing = 'border-box';
    el.style.padding = 'max(8px, env(safe-area-inset-top, 0px)) max(8px, env(safe-area-inset-right, 0px)) max(8px, env(safe-area-inset-bottom, 0px)) max(8px, env(safe-area-inset-left, 0px))';
    el.innerHTML = `
      <div id="exodus-shadow-card" class="w-full max-w-4xl h-full max-h-[680px] rounded-2xl sm:rounded-3xl overflow-hidden border-2 sm:border-4 border-amber-500/80 shadow-2xl bg-[#1a0f08] flex flex-col">
        <div id="exodus-shadow-header" class="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-slate-950/90 border-b border-amber-500/40">
          <span id="exodus-shadow-badge" class="font-jua text-xs sm:text-sm text-amber-300 truncate">출애굽기 2:11~15</span>
          <button id="exodus-shadow-skip-btn" type="button" class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-jua text-[11px] sm:text-xs">건너뛰기 ⏭</button>
        </div>
        <div id="exodus-shadow-stage" class="relative flex-1 min-h-0 w-full bg-black overflow-hidden">
          <canvas id="exodus-shadow-canvas" class="w-full h-full block"></canvas>
        </div>
        <div id="exodus-shadow-footer" class="shrink-0 px-3 py-2 sm:px-5 sm:py-3 bg-gradient-to-t from-slate-950 to-[#241309] flex flex-row items-center gap-2 sm:gap-3 justify-between">
          <p id="exodus-shadow-text" class="font-jua text-xs sm:text-base text-amber-50 leading-snug sm:leading-relaxed flex-1 min-w-0"></p>
          <button id="exodus-shadow-next-btn" type="button" class="shrink-0 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-jua text-xs sm:text-sm shadow whitespace-nowrap">다음 장면 ▶</button>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    return el;
  }

  function syncShadowCutsceneLayout() {
    const el = document.getElementById('exodus-shadow-cutscene');
    if (!el || el.classList.contains('hidden')) return;
    const card = document.getElementById('exodus-shadow-card');
    const header = document.getElementById('exodus-shadow-header');
    const footer = document.getElementById('exodus-shadow-footer');
    const textEl = document.getElementById('exodus-shadow-text');
    const stage = document.getElementById('exodus-shadow-stage');
    const canvas = document.getElementById('exodus-shadow-canvas');

    const vh = window.innerHeight || 720;
    const vw = window.innerWidth || 1280;
    const isShortLandscape = (vw > vh && vh <= 480);

    if (card) {
      card.style.maxHeight = isShortLandscape ? '100%' : 'min(100%, 720px)';
      card.style.borderRadius = isShortLandscape ? '14px' : '';
    }
    if (header) {
      header.style.padding = isShortLandscape ? '4px 10px' : '';
    }
    if (footer) {
      footer.style.padding = isShortLandscape ? '6px 10px' : '';
    }
    if (textEl) {
      textEl.style.fontSize = isShortLandscape ? '12px' : '';
      textEl.style.lineHeight = isShortLandscape ? '1.3' : '';
    }

    if (stage && canvas) {
      const cssW = Math.max(1, Math.round(stage.clientWidth || vw));
      const cssH = Math.max(1, Math.round(stage.clientHeight || vh * 0.65));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }
  }

  function stopShadowCutscene() {
    if (shadowCutsceneRaf) {
      cancelAnimationFrame(shadowCutsceneRaf);
      shadowCutsceneRaf = null;
    }
    if (shadowCutsceneResizeHandler) {
      window.removeEventListener('resize', shadowCutsceneResizeHandler);
      window.removeEventListener('orientationchange', shadowCutsceneResizeHandler);
      shadowCutsceneResizeHandler = null;
    }
    const el = document.getElementById('exodus-shadow-cutscene');
    if (el) {
      el.classList.add('hidden');
      el.classList.remove('flex');
    }
  }

  function drawTaperedLimb(ctx, x1, y1, x2, y2, r1, r2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) {
      ctx.beginPath();
      ctx.arc(x1, y1, Math.max(r1, r2), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const nx = -dy / dist;
    const ny = dx / dist;
    const aPos = Math.atan2(ny, nx);
    const aNeg = Math.atan2(-ny, -nx);
    ctx.beginPath();
    ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
    ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
    ctx.arc(x2, y2, r2, aPos, aNeg, true);
    ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
    ctx.arc(x1, y1, r1, aNeg, aPos, true);
    ctx.closePath();
    ctx.fill();
  }

  function drawProfileHeadPath(ctx, hx, hy, role, headTilt = 0) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(headTilt);

    // 1) 해부학적 측면 두상 & 얼굴 윤곽 (이마·눈썹뼈·콧날·입술·턱·목 — 어깨와 틈 없이 결합되도록 목 하단 y=10 확장)
    ctx.beginPath();
    ctx.moveTo(-7, 10);
    ctx.lineTo(-10, -14);
    ctx.quadraticCurveTo(-22, -26, -18, -42);
    ctx.quadraticCurveTo(-12, -56, 2, -54);
    ctx.quadraticCurveTo(13, -52, 15, -40);
    // 눈썹뼈 → 콧날 → 코끝 → 입술 → 턱선
    ctx.lineTo(18, -36);
    ctx.lineTo(24, -27);
    ctx.lineTo(19, -25);
    ctx.lineTo(21, -21);
    ctx.lineTo(18, -18);
    ctx.lineTo(20, -15);
    ctx.quadraticCurveTo(17, -10, 12, -10);
    ctx.lineTo(7, 10);
    ctx.closePath();
    ctx.fill();

    // 2) 역할별 머리장식 / 왕관 / 수염 실루엣
    if (role === 'moses') {
      // 왕자 모세: 날렵한 이집트 네메스 두건 + 이마 우라에우스 코브라
      ctx.beginPath();
      ctx.moveTo(-18, -44);
      ctx.quadraticCurveTo(0, -58, 16, -46);
      ctx.lineTo(16, -41);
      ctx.lineTo(2, -38);
      ctx.lineTo(-12, -10);
      ctx.lineTo(-28, -2);
      ctx.lineTo(-32, -14);
      ctx.quadraticCurveTo(-28, -32, -18, -44);
      ctx.closePath();
      ctx.fill();
      // 이마 우라에우스
      ctx.beginPath();
      ctx.moveTo(14, -46); ctx.quadraticCurveTo(22, -56, 17, -62);
      ctx.quadraticCurveTo(12, -56, 14, -46);
      ctx.closePath(); ctx.fill();
    } else if (role === 'pharaoh') {
      // 바로 왕: 이중 왕관(프솅트) + 긴 네메스 + 의식용 턱수염
      ctx.beginPath();
      ctx.moveTo(-20, -42); ctx.lineTo(16, -44);
      ctx.lineTo(-10, -2); ctx.lineTo(-34, -4); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, -44);
      ctx.quadraticCurveTo(-18, -86, -2, -92);
      ctx.quadraticCurveTo(8, -86, 12, -44);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, -46); ctx.lineTo(24, -68); ctx.lineTo(14, -62); ctx.lineTo(16, -46);
      ctx.closePath(); ctx.fill();
      // 굽은 의식용 수염
      ctx.beginPath();
      ctx.moveTo(14, -12); ctx.lineTo(19, 8); ctx.lineTo(14, 9); ctx.lineTo(10, -10);
      ctx.closePath(); ctx.fill();
    } else if (role === 'overseer') {
      // 이집트 감독관: 각진 두건 & 위압적인 턱
      ctx.beginPath();
      ctx.moveTo(-19, -42);
      ctx.quadraticCurveTo(-2, -57, 16, -45);
      ctx.lineTo(15, -40);
      ctx.lineTo(-4, -36);
      ctx.lineTo(-22, -16);
      ctx.lineTo(-26, -26);
      ctx.closePath();
      ctx.fill();
    } else if (role === 'hebrew') {
      // 히브리 백성: 묶인 두건 끝자락 & 짧은 턱수염
      ctx.beginPath();
      ctx.moveTo(-18, -42);
      ctx.quadraticCurveTo(-2, -57, 14, -44);
      ctx.lineTo(14, -39);
      ctx.lineTo(-10, -34);
      ctx.lineTo(-26, -12);
      ctx.lineTo(-34, -20);
      ctx.lineTo(-22, -32);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, -16); ctx.quadraticCurveTo(22, -10, 14, -4); ctx.lineTo(8, -10);
      ctx.closePath(); ctx.fill();
    } else if (role === 'guard') {
      // 경비병 투구 & 뒷날개 플랩
      ctx.beginPath();
      ctx.moveTo(-20, -44);
      ctx.quadraticCurveTo(-2, -62, 16, -46);
      ctx.lineTo(15, -40);
      ctx.lineTo(-4, -36);
      ctx.lineTo(-24, -10);
      ctx.lineTo(-30, -22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSilhouettePerson(ctx, x, y, opts = {}) {
    const scale = opts.scale || 1;
    const facing = opts.facing !== undefined ? opts.facing : 1;
    const role = opts.role || (opts.royal ? 'moses' : (opts.guard ? 'guard' : 'overseer'));
    const stance = opts.stance || (opts.fallen ? 'fallen' : (opts.kneel ? 'kneel' : 'stand'));
    const bodyCol = opts.color || '#060302';
    const lean = opts.lean || 0;
    const headTilt = opts.headTilt || 0;
    const sp = opts.stridePhase || 0;
    const flutter = opts.capeFlutter || 0;

    const drawFoot = (fx, fy, wFwd = 17, hBack = 6) => {
      ctx.beginPath();
      ctx.moveTo(fx - 5, fy - hBack);
      ctx.lineTo(fx + 5, fy - hBack);
      ctx.quadraticCurveTo(fx + wFwd * 0.68, fy - 4, fx + wFwd, fy - 1);
      ctx.lineTo(fx + wFwd, fy + 1);
      ctx.lineTo(fx - 6, fy + 1);
      ctx.closePath();
      ctx.fill();
    };

    const drawHand = (hx, hy, ang) => {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-ang);
      ctx.beginPath();
      ctx.moveTo(-4.4, -2);
      ctx.lineTo(4.4, -2);
      ctx.quadraticCurveTo(6.6, 3.5, 4.6, 9.5);
      ctx.quadraticCurveTo(1.8, 12.2, -1.8, 11.2);
      ctx.lineTo(-4.6, 6.2);
      ctx.quadraticCurveTo(-7.8, 4.0, -5.8, 1.0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawSolidLeg = (hx, hy, knee, foot, rHip, rKnee, rAnkle) => {
      drawTaperedLimb(ctx, hx, hy, knee[0], knee[1], rHip, rKnee);
      ctx.beginPath(); ctx.arc(knee[0], knee[1], rKnee + 0.4, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, knee[0], knee[1], foot[0], foot[1] - 4, rKnee, rAnkle);
      ctx.beginPath(); ctx.arc(foot[0], foot[1] - 4, rAnkle + 0.3, 0, Math.PI * 2); ctx.fill();
      drawFoot(foot[0], foot[1], 17, 6);
    };

    const drawArm = (shX, shY, pose, isFront) => {
      const a1 = pose && pose.sh !== undefined ? pose.sh : (isFront ? 0.45 : -0.35);
      const a2 = pose && pose.el !== undefined ? pose.el : (isFront ? -0.45 : -0.25);
      const len1 = 30, len2 = 28;
      const ex = shX + Math.sin(a1) * len1;
      const ey = shY + Math.cos(a1) * len1;
      const hx = ex + Math.sin(a1 + a2) * len2;
      const hy = ey + Math.cos(a1 + a2) * len2;
      ctx.beginPath(); ctx.arc(shX, shY, 8.8, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, shX, shY, ex, ey, 8.4, 6.4);
      ctx.beginPath(); ctx.arc(ex, ey, 6.6, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, ex, ey, hx, hy, 6.4, 4.4);
      drawHand(hx, hy, a1 + a2);
      return { hx, hy, ang: a1 + a2 };
    };

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = bodyCol;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stance === 'fallen') {
      // 솔리드하게 연결된 쓰러진 실루엣 (관절 틈 0%)
      drawTaperedLimb(ctx, -46, -14, -14, -22, 11.5, 9.0);
      ctx.beginPath(); ctx.arc(-14, -22, 9.0, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, -14, -22, 10, -8, 9.0, 6.6);
      drawFoot(10, -3, 15, 5);
      drawTaperedLimb(ctx, -56, -12, -26, -14, 12.0, 9.2);
      ctx.beginPath(); ctx.arc(-26, -14, 9.2, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, -26, -14, 2, -6, 9.2, 6.6);
      drawFoot(2, -1, 15, 5);
      // 골반·상체·어깨 솔리드 연결
      ctx.beginPath(); ctx.arc(-48, -14, 12.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-48, -24);
      ctx.quadraticCurveTo(-78, -30, -104, -18);
      ctx.quadraticCurveTo(-110, -6, -94, -3);
      ctx.lineTo(-42, -3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath(); ctx.arc(-94, -16, 11.2, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, -90, -16, -68, -32, 8.2, 6.2);
      ctx.beginPath(); ctx.arc(-68, -32, 6.4, 0, Math.PI * 2); ctx.fill();
      drawTaperedLimb(ctx, -68, -32, -42, -24, 6.2, 4.4);
      drawHand(-42, -24, 1.88);
      drawProfileHeadPath(ctx, -108, -14, role, -1.28);
      ctx.restore();
      return;
    }

    let hipX = 0, hipY = -74;
    let bKnee = [-10, -38], bFoot = [-14, 0];
    let fKnee = [10, -38], fFoot = [12, 0];
    let baseLean = lean;
    if (stance === 'kneel' || stance === 'cower') {
      hipX = -6; hipY = -44;
      bKnee = [-26, -6]; bFoot = [-52, -4];
      fKnee = [26, -34]; fFoot = [22, 0];
      baseLean = stance === 'cower' ? 0.56 + lean : 0.28 + lean;
    } else if (stance === 'lunge') {
      hipX = 0; hipY = -62;
      bKnee = [-26, -34]; bFoot = [-52, 0];
      fKnee = [30, -34]; fFoot = [28, 0];
      baseLean = 0.36 + lean;
    } else if (stance === 'stride' || stance === 'march') {
      const s = Math.sin(sp);
      hipY = -72 + Math.abs(s) * -3;
      bKnee = [-12 - s * 18, -38]; bFoot = [-18 - s * 32, -Math.max(0, -s) * 8];
      fKnee = [12 + s * 18, -38]; fFoot = [14 + s * 32, -Math.max(0, s) * 8];
      baseLean = 0.10 + lean;
    }

    // 뒷다리 + 골반 솔리드 브릿지 디스크 (허리/골반 관절 틈 0%)
    drawSolidLeg(hipX - 4, hipY, bKnee, bFoot, 11.4, 8.8, 6.0);
    ctx.beginPath(); ctx.arc(hipX, hipY, 13.5, 0, Math.PI * 2); ctx.fill();

    // 상체 축
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(baseLean);

    // 뒷팔 + 방패
    const bHand = drawArm(-5, -50, opts.backArm, false);
    if (opts.shield) {
      ctx.beginPath();
      ctx.moveTo(bHand.hx - 8, bHand.hy - 36);
      ctx.quadraticCurveTo(bHand.hx + 22, bHand.hy - 34, bHand.hx + 20, bHand.hy + 6);
      ctx.lineTo(bHand.hx + 16, bHand.hy + 30);
      ctx.lineTo(bHand.hx - 10, bHand.hy + 30);
      ctx.closePath(); ctx.fill();
    }

    // 흐르는 망토 / 왕자 허리띠 리본
    if (role === 'pharaoh') {
      ctx.beginPath();
      ctx.moveTo(-14, -56);
      ctx.quadraticCurveTo(-56, -24 + flutter * 10, -76, 46 + flutter * 14);
      ctx.lineTo(-42, 42 + flutter * 8);
      ctx.quadraticCurveTo(-24, -8, -10, -24);
      ctx.closePath(); ctx.fill();
    } else if (role === 'moses') {
      ctx.beginPath();
      ctx.moveTo(-13, 2);
      ctx.quadraticCurveTo(-36, 18 + flutter * 8, -48, 34 + flutter * 10);
      ctx.lineTo(-36, 36 + flutter * 8);
      ctx.quadraticCurveTo(-24, 18, -8, 6);
      ctx.closePath(); ctx.fill();
    }

    // 우아한 이집트 그림자극 상체 비율 (잘록한 허리 → 넓은 어깨, 하단 y=+8로 골반 디스크와 완전 밀착)
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.quadraticCurveTo(-15, -22, -22, -52);
    ctx.quadraticCurveTo(-18, -62, 0, -60);
    ctx.quadraticCurveTo(18, -62, 22, -48);
    ctx.quadraticCurveTo(15, -22, 13, 8);
    ctx.closePath();
    ctx.fill();

    // 주름 셰니트 킬트 / 옷자락
    ctx.beginPath();
    if (role === 'hebrew') {
      ctx.moveTo(-15, -2); ctx.lineTo(15, -2);
      ctx.lineTo(24, 34); ctx.lineTo(10, 30); ctx.lineTo(-4, 36); ctx.lineTo(-24, 32);
    } else {
      ctx.moveTo(-15, -2); ctx.lineTo(15, -2);
      ctx.lineTo(28, 34); ctx.lineTo(-24, 30);
    }
    ctx.closePath();
    ctx.fill();

    // 측면 프로필 두상 + 왕관/두건 (어깨 연결 필렛)
    ctx.beginPath(); ctx.arc(2, -55, 9.5, 0, Math.PI * 2); ctx.fill();
    drawProfileHeadPath(ctx, 2, -58, role, headTilt);

    // 앞팔 + 도구(나무 몽둥이/창/횃불 — 어색한 채찍 제거)
    const fHand = drawArm(7, -50, opts.frontArm, true);
    if (opts.rod) {
      ctx.save();
      ctx.translate(fHand.hx, fHand.hy);
      ctx.rotate(-fHand.ang + 0.48);
      drawTaperedLimb(ctx, 0, 14, 0, -82, 3.4, 2.4);
      ctx.restore();
    }
    if (opts.spear) {
      ctx.save();
      ctx.translate(fHand.hx, fHand.hy);
      ctx.rotate(-0.18);
      drawTaperedLimb(ctx, 0, 44, 0, -96, 2.8, 2.5);
      ctx.beginPath();
      ctx.moveTo(0, -118); ctx.lineTo(7, -94); ctx.lineTo(-7, -94); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (opts.torch) {
      ctx.save();
      ctx.translate(fHand.hx, fHand.hy);
      drawTaperedLimb(ctx, 0, 16, 4, -36, 3.4, 4.4);
      ctx.restore();
    }
    ctx.restore();

    // 앞다리 (관절 틈 0% 솔리드 마감)
    drawSolidLeg(hipX + 4, hipY, fKnee, fFoot, 11.6, 8.8, 6.2);
    ctx.restore();
  }

  function computeShadowStageViewport(pixW, pixH, sceneIdx) {
    const VW = 960;
    const VH = 540;
    const gY = VH * 0.80; // 432
    const safeW = sceneIdx === 0 ? 680 : (sceneIdx === 1 ? 740 : (sceneIdx === 2 ? 700 : 940));
    const safeCx = sceneIdx === 0 ? 480 : (sceneIdx === 1 ? 475 : (sceneIdx === 2 ? 535 : 490));
    const aspect = pixW / Math.max(1, pixH);
    let s, offsetX, offsetY;
    if (aspect >= VW / VH) {
      s = pixH / VH;
      offsetX = (pixW - VW * s) * 0.5;
      offsetY = 0;
    } else {
      s = Math.min(pixH / VH, pixW / safeW);
      offsetX = pixW * 0.5 - safeCx * s;
      offsetY = Math.max(0, pixH * 0.80 - gY * s);
    }
    const visMinX = -offsetX / s;
    const visMaxX = (pixW - offsetX) / s;
    const visMinY = -offsetY / s;
    const visMaxY = (pixH - offsetY) / s;
    return {
      VW, VH, gY, s, offsetX, offsetY,
      visMinX, visMaxX, visW: visMaxX - visMinX,
      visMinY, visMaxY, visH: visMaxY - visMinY
    };
  }

  function drawShadowBackdrop(ctx, w, h, isNight, nowMs, sceneIdx, view) {
    const vMinX = view ? view.visMinX : 0;
    const vMaxX = view ? view.visMaxX : w;
    const vW = vMaxX - vMinX;
    const vMinY = view ? view.visMinY : 0;
    const vMaxY = view ? view.visMaxY : h;
    const vH = vMaxY - vMinY;

    const grad = ctx.createLinearGradient(0, vMinY, 0, vMaxY);
    if (!isNight) {
      grad.addColorStop(0, '#361304');
      grad.addColorStop(0.32, '#9c3c0c');
      grad.addColorStop(0.66, '#e5881c');
      grad.addColorStop(0.84, '#f8cc54');
      grad.addColorStop(1, '#6b2b0a');
    } else {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.46, '#0f172a');
      grad.addColorStop(0.80, '#1e3a8a');
      grad.addColorStop(1, '#091124');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(vMinX, vMinY, vW, vH);

    // 횃불빛/노을 후광
    const gY = h * 0.80;
    const flicker = Math.sin(nowMs * 0.011) * 14;
    const glowR = Math.max(400, vW * 0.48, vH * 0.55) + flicker;
    const glow = ctx.createRadialGradient(w * 0.5, gY - 120, 26, w * 0.5, gY - 120, glowR);
    if (!isNight) {
      glow.addColorStop(0, 'rgba(254, 243, 199, 0.58)');
      glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.20)');
      glow.addColorStop(1, 'rgba(120, 53, 15, 0)');
    } else {
      glow.addColorStop(0, 'rgba(147, 197, 253, 0.28)');
      glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(vMinX, vMinY, vW, vH);

    const farCol = isNight ? '#0e1b38' : '#5e270b';
    const midCol = isNight ? '#070e20' : '#321406';

    // 원경 피라미드 3기 & 초광폭 연장 피라미드
    ctx.fillStyle = farCol;
    ctx.beginPath();
    ctx.moveTo(w * 0.04, gY); ctx.lineTo(w * 0.19, gY - 122); ctx.lineTo(w * 0.34, gY);
    ctx.moveTo(w * 0.26, gY); ctx.lineTo(w * 0.36, gY - 76); ctx.lineTo(w * 0.46, gY);
    ctx.moveTo(w * 0.66, gY); ctx.lineTo(w * 0.82, gY - 104); ctx.lineTo(w * 0.98, gY);
    if (vMinX < -20) {
      ctx.moveTo(-260, gY); ctx.lineTo(-125, gY - 94); ctx.lineTo(30, gY);
    }
    if (vMaxX > w + 20) {
      ctx.moveTo(w - 20, gY); ctx.lineTo(w + 135, gY - 86); ctx.lineTo(w + 275, gY);
    }
    ctx.closePath();
    ctx.fill();

    // 중경 파일론 신전 & 야자수 (장면 0~2) / 기둥 회랑 (장면 3)
    ctx.fillStyle = midCol;
    if (sceneIdx === 3) {
      const colFracs = vMinX < -10 ? [-0.20, -0.06, 0.08, 0.22, 0.36, 0.50, 0.64] : [0.08, 0.22, 0.36, 0.50, 0.64];
      colFracs.forEach(frac => {
        const cx = w * frac;
        ctx.fillRect(cx - 12, gY - 260, 24, 260);
        ctx.beginPath();
        ctx.moveTo(cx - 24, gY - 260); ctx.lineTo(cx + 24, gY - 260);
        ctx.lineTo(cx + 12, gY - 230); ctx.lineTo(cx - 12, gY - 230); ctx.closePath(); ctx.fill();
      });
      const lintelLeft = Math.min(0, vMinX);
      ctx.fillRect(lintelLeft, gY - 280, w * 0.72 - lintelLeft, 22);
    } else {
      // 파일론 신전 & 쌍둥이 오벨리스크
      ctx.beginPath();
      ctx.moveTo(w * 0.74, gY); ctx.lineTo(w * 0.76, gY - 98); ctx.lineTo(w * 0.82, gY - 98); ctx.lineTo(w * 0.84, gY);
      ctx.moveTo(w * 0.86, gY); ctx.lineTo(w * 0.88, gY - 98); ctx.lineTo(w * 0.94, gY - 98); ctx.lineTo(w * 0.96, gY);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(w * 0.81, gY - 56, w * 0.08, 16);
      // 흔들리는 야자수 실루엣
      const sway = Math.sin(nowMs * 0.002) * 5;
      [[w * 0.11, gY, 1.0], [w * 0.91, gY, 0.86]].forEach(([px, py, ps]) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(ps, ps);
        ctx.beginPath();
        ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-8, -70, 6 + sway * 0.5, -138);
        ctx.lineTo(14 + sway * 0.5, -138); ctx.quadraticCurveTo(4, -70, 8, 0); ctx.closePath(); ctx.fill();
        [-2.4, -1.8, -1.0, -0.3, 0.3, 0.9].forEach(ang => {
          ctx.save();
          ctx.translate(10 + sway * 0.5, -136);
          ctx.rotate(ang + sway * 0.01);
          ctx.beginPath();
          ctx.moveTo(0, 0); ctx.quadraticCurveTo(28, -16, 56, 12);
          ctx.quadraticCurveTo(24, -4, 0, 4); ctx.closePath(); ctx.fill();
          ctx.restore();
        });
        ctx.restore();
      });
    }

    // 떠다니는 모래 먼지 입자 (풀블리드 폭 대응)
    ctx.fillStyle = isNight ? 'rgba(186, 230, 253, 0.22)' : 'rgba(254, 240, 138, 0.30)';
    for (let i = 0; i < 18; i++) {
      const mx = vMinX + ((i * 67 + nowMs * (0.02 + (i % 3) * 0.008)) % Math.max(1, vW));
      const my = gY - 12 - ((i * 37) % 180) + Math.sin(nowMs * 0.003 + i) * 10;
      ctx.beginPath(); ctx.arc(mx, my, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2); ctx.fill();
    }

    // 낮 장면 하단 은은한 이집트 연꽃 봉오리 프리즈 문양 (풀블리드 폭 대응)
    if (!isNight) {
      ctx.save();
      ctx.fillStyle = 'rgba(130, 52, 8, 0.24)';
      const lxStart = Math.floor(vMinX / 52) * 52;
      const lxEnd = vMaxX + 52;
      for (let lx = lxStart; lx < lxEnd; lx += 52) {
        ctx.beginPath();
        ctx.moveTo(lx - 18, gY + 2);
        ctx.quadraticCurveTo(lx - 16, gY - 22, lx, gY - 28);
        ctx.quadraticCurveTo(lx + 16, gY - 22, lx + 18, gY + 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 굴곡진 지면 (좌우·하단 풀블리드 연장)
    ctx.beginPath();
    ctx.moveTo(vMinX, gY);
    ctx.quadraticCurveTo(w * 0.25, gY - 8, w * 0.50, gY + 2);
    ctx.quadraticCurveTo(w * 0.78, gY - 6, vMaxX, gY);
    ctx.lineTo(vMaxX, vMaxY);
    ctx.lineTo(vMinX, vMaxY);
    ctx.closePath();
    ctx.fillStyle = midCol;
    ctx.fill();

    return gY;
  }

  function drawShadowCutsceneFrame(ctx, pixW, pixH, sceneIdx, sceneT, nowMs) {
    const view = computeShadowStageViewport(pixW, pixH, sceneIdx);
    const w = view.VW;
    const h = view.VH;
    const isNight = sceneIdx === 3;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixW, pixH);
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.s, view.s);

    const gY = drawShadowBackdrop(ctx, w, h, isNight, nowMs, sceneIdx, view);

    if (sceneIdx === 0) {
      // 장면 1: 고통받는 히브리 백성(무릎 꿇고 머리 감싸기) & 감독관 나무 몽둥이 위협 (3D·장면 2와 소품 통일)
      const cyc = sceneT * 5.0;
      const strike = Math.sin(cyc);
      // 쌓인 흙벽돌 더미
      ctx.fillStyle = '#060302';
      ctx.fillRect(w * 0.24, gY - 22, 42, 22);
      ctx.fillRect(w * 0.28, gY - 40, 38, 18);
      ctx.fillRect(w * 0.44, gY - 18, 38, 18);

      drawSilhouettePerson(ctx, w * 0.39, gY, {
        scale: 1.06, facing: 1, role: 'hebrew', stance: 'cower',
        lean: Math.max(0, strike) * 0.14,
        headTilt: 0.28,
        frontArm: { sh: 1.48, el: -1.68 },
        backArm: { sh: 1.24, el: -1.52 },
        color: '#060302'
      });
      drawSilhouettePerson(ctx, w * 0.63, gY, {
        scale: 1.16, facing: -1, role: 'overseer', stance: 'stride',
        stridePhase: 0.4 + Math.sin(sceneT * 2.5) * 0.12,
        lean: -0.06 + strike * 0.16,
        headTilt: 0.06,
        frontArm: { sh: 1.55 - strike * 1.10, el: -0.22 - Math.max(0, -strike) * 0.30 },
        backArm: { sh: -0.55, el: -0.85 },
        rod: true,
        color: '#060302'
      });
      if (strike > 0.68) {
        const a = (strike - 0.68) / 0.32;
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 * a})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w * 0.48, gY - 78, 42 + a * 18, -Math.PI * 0.9, -Math.PI * 0.15);
        ctx.stroke();
      }
    } else if (sceneIdx === 1) {
      // 장면 2: 모세가 좌우를 살핀 뒤 역동적 런지로 감독관을 쓰러뜨리고 곧바로 고개 숙여 후회함
      const lookPhase = sceneT < 1.05;
      const hitT = Math.max(0, Math.min(1, (sceneT - 1.05) / 0.40));
      const fallT = Math.max(0, Math.min(1, (sceneT - 1.45) / 0.56));
      const remorseT = Math.max(0, Math.min(1, (sceneT - 2.15) / 0.65));

      // 좌측 벽돌 엄폐 더미
      ctx.fillStyle = '#060302';
      ctx.fillRect(w * 0.16, gY - 42, 46, 42);
      ctx.fillRect(w * 0.21, gY - 24, 38, 24);

      const mosesX = w * (0.26 + hitT * 0.25);
      const facing = lookPhase ? (Math.sin(sceneT * 6.0) >= 0 ? 1 : -1) : 1;
      drawSilhouettePerson(ctx, mosesX, gY, {
        scale: 1.18, facing, role: 'moses',
        stance: lookPhase ? 'kneel' : (remorseT > 0.3 ? 'stand' : 'lunge'),
        lean: lookPhase ? -0.10 : (remorseT > 0.3 ? 0.24 * remorseT : 0.26 * hitT),
        headTilt: lookPhase ? 0.0 : (remorseT > 0.3 ? 0.42 * remorseT : -0.05),
        frontArm: lookPhase
          ? { sh: 0.72, el: -1.10 }
          : (remorseT > 0.3 ? { sh: 0.12, el: -0.25 } : { sh: 1.55 - hitT * 0.25, el: -0.20 }),
        backArm: lookPhase
          ? { sh: 0.35, el: -0.85 }
          : { sh: -0.55 + remorseT * 0.6, el: -0.65 + remorseT * 0.4 },
        capeFlutter: hitT * (1 - remorseT),
        color: '#060302'
      });
      if (lookPhase) {
        ctx.fillStyle = 'rgba(254, 249, 195, 0.92)';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('좌우를 살피는 모세…', w * 0.27, gY - 196);
      }

      drawSilhouettePerson(ctx, w * 0.64 + fallT * 52, gY, {
        scale: 1.15, facing: -1, role: 'overseer',
        stance: fallT > 0.56 ? 'fallen' : 'stride',
        stridePhase: 0.3,
        lean: -fallT * 0.95,
        headTilt: -fallT * 0.45,
        frontArm: { sh: 0.4 + fallT * 1.6, el: -0.4 },
        backArm: { sh: -0.2 + fallT * 1.2, el: -0.3 },
        rod: fallT < 0.28,
        color: '#060302'
      });
      // 튕겨 날아가는 막대기
      if (fallT >= 0.28 && fallT < 0.98) {
        const ft = (fallT - 0.28) / 0.70;
        ctx.save();
        ctx.translate(w * 0.66 + ft * 115, gY - 102 - Math.sin(ft * Math.PI) * 76);
        ctx.rotate(ft * 6.5);
        ctx.fillStyle = '#060302';
        ctx.fillRect(-3, -34, 6, 68);
        ctx.restore();
      }
      if (sceneT >= 1.38 && sceneT <= 1.92) {
        const flashA = Math.max(0, 1 - (sceneT - 1.38) / 0.54);
        ctx.fillStyle = `rgba(220, 38, 38, ${flashA * 0.42})`;
        ctx.fillRect(view.visMinX, view.visMinY, view.visW, view.visH);
        ctx.strokeStyle = `rgba(254, 240, 138, ${flashA})`;
        ctx.lineWidth = 5;
        for (let r = 0; r < 10; r++) {
          const a = (r / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(w * 0.56 + Math.cos(a) * 18, gY - 92 + Math.sin(a) * 18);
          ctx.lineTo(w * 0.56 + Math.cos(a) * (88 + (1 - flashA) * 65), gY - 92 + Math.sin(a) * (88 + (1 - flashA) * 65));
          ctx.stroke();
        }
      }
    } else if (sceneIdx === 2) {
      // 장면 3: 한쪽 무릎을 꿇고 모래를 덮어 숨긴 뒤 뒤돌아보며 두려워하는 모세
      const bury = Math.min(1, sceneT / 2.2);
      const lookBack = sceneT > 2.25;
      const scoop = Math.sin(sceneT * 5.2);
      drawSilhouettePerson(ctx, w * 0.65, gY + 6, {
        scale: 1.12, facing: -1, role: 'overseer', stance: 'fallen', color: '#060302'
      });
      // 높아지는 모래 언덕
      ctx.fillStyle = '#241005';
      ctx.beginPath();
      ctx.moveTo(w * 0.46, gY + 4);
      ctx.quadraticCurveTo(w * 0.64, gY - 12 - bury * 54, w * 0.82, gY + 4);
      ctx.closePath();
      ctx.fill();
      drawSilhouettePerson(ctx, w * 0.37, gY, {
        scale: 1.16, facing: lookBack ? -1 : 1, role: 'moses',
        stance: lookBack ? 'stand' : 'kneel',
        lean: lookBack ? 0.14 : 0.30,
        headTilt: lookBack ? 0.18 : 0.36,
        frontArm: lookBack ? { sh: 0.25, el: -0.65 } : { sh: 0.92 + scoop * 0.34, el: -0.45 - scoop * 0.25 },
        backArm: lookBack ? { sh: -0.15, el: -0.35 } : { sh: 0.72 - scoop * 0.28, el: -0.58 },
        color: '#060302'
      });
      if (bury > 0.2 && !lookBack) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.38)';
        for (let p = 0; p < 16; p++) {
          const px = w * (0.45 + ((p * 0.025 + sceneT * 0.09) % 0.32));
          const py = gY - 18 - Math.abs(Math.sin(sceneT * 4.5 + p)) * 38;
          ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      // 장면 4: 달빛 아래 바로의 분노·추격 명령 + 행진하는 횃불 경비병 4명 + 달아나는 모세
      const moonX = Math.max(view.visMinX + 64, w * 0.16);
      const moonY = view.visMinY + Math.min(view.visH * 0.20, gY - view.visMinY - 320);
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(moonX, moonY, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#071127';
      ctx.beginPath(); ctx.arc(moonX + 24, moonY - 11, 28, 0, Math.PI * 2); ctx.fill();
      const starSpanX = Math.max(100, view.visW - 40);
      const starSpanY = Math.max(120, (gY - 220) - (view.visMinY + 16));
      for (let i = 0; i < 28; i++) {
        const sx = view.visMinX + 20 + ((i * 97) % starSpanX);
        const sy = view.visMinY + 16 + ((i * 53) % starSpanY);
        const tw = 0.5 + 0.5 * Math.sin(nowMs * 0.005 + i);
        ctx.fillStyle = `rgba(254, 249, 195, ${0.42 + tw * 0.52})`;
        ctx.fillRect(sx, sy, 2.8, 2.8);
      }
      // 바로 옥좌 단상
      ctx.fillStyle = '#04070e';
      ctx.fillRect(w * 0.08, gY - 46, 152, 46);
      ctx.fillRect(w * 0.10, gY - 62, 114, 16);
      drawSilhouettePerson(ctx, w * 0.16, gY - 62, {
        scale: 1.06, facing: 1, role: 'pharaoh', stance: 'stand',
        lean: 0.08, frontArm: { sh: 1.48, el: -0.10 }, backArm: { sh: -0.25, el: -0.55 },
        capeFlutter: Math.sin(nowMs * 0.004), color: '#04070e'
      });
      // 행진하는 횃불 경비병 4명
      for (let gi = 0; gi < 4; gi++) {
        const gx = w * (0.34 + gi * 0.115) + Math.sin(sceneT * 1.4) * 14;
        const sp = sceneT * 6.0 + gi * 1.1;
        drawSilhouettePerson(ctx, gx, gY, {
          scale: 0.94, facing: 1, role: 'guard', stance: 'march',
          stridePhase: sp,
          frontArm: { sh: 1.05, el: -0.45 },
          backArm: { sh: 0.42, el: -0.55 },
          spear: gi % 2 === 0,
          torch: gi % 2 === 1,
          shield: true,
          color: '#04070e'
        });
        if (gi % 2 === 1) {
          const tx = gx + 36, ty = gY - 122;
          const tg = ctx.createRadialGradient(tx, ty, 3, tx, ty, 44);
          tg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
          tg.addColorStop(0.45, 'rgba(249, 115, 22, 0.52)');
          tg.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = tg;
          ctx.beginPath(); ctx.arc(tx, ty, 44, 0, Math.PI * 2); ctx.fill();
        }
      }
      // 오른쪽 멀리 사막으로 도망치는 모세 실루엣
      drawSilhouettePerson(ctx, w * 0.89 + Math.sin(sceneT * 2.2) * 8, gY, {
        scale: 0.78, facing: 1, role: 'moses', stance: 'stride',
        stridePhase: sceneT * 9.5, lean: 0.34, headTilt: -0.10,
        frontArm: { sh: 0.85, el: -0.95 }, backArm: { sh: -0.65, el: -0.85 },
        capeFlutter: Math.sin(nowMs * 0.012), color: '#04070e'
      });
    }

    ctx.restore();

    // 시네마틱 가장자리 비네트 (실제 캔버스 픽셀 전체 기준)
    const vigR = Math.hypot(pixW, pixH) * 0.58;
    const vig = ctx.createRadialGradient(pixW * 0.5, pixH * 0.5, Math.min(pixW, pixH) * 0.30, pixW * 0.5, pixH * 0.5, vigR);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, pixW, pixH);
  }

  function ensureBushTimerOverlay() {
    let el = document.getElementById('exodus-bush-timer');
    const hud = document.getElementById('exodus-hidden-hud');
    if (el) {
      if (hud && el.parentNode !== hud) hud.appendChild(el);
      return el;
    }
    el = document.createElement('div');
    el.id = 'exodus-bush-timer';
    el.className = 'hidden mt-1 pt-1.5 rounded-xl bg-slate-900/92 border border-emerald-400/80 px-2 py-1.5 text-white space-y-1';
    el.innerHTML = `
      <div class="flex items-center justify-between gap-1 font-jua text-[11px] sm:text-xs leading-tight">
        <span id="exodus-bush-timer-label" class="text-emerald-300 truncate">🌿 수풀에 숨어 있어요</span>
      </div>
      <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
        <div id="exodus-bush-timer-bar" class="h-full bg-emerald-400 transition-all duration-75" style="width:100%;"></div>
      </div>
      <div id="exodus-bush-timer-hint" class="font-jua text-[9.5px] sm:text-[10.5px] text-slate-200 leading-snug"></div>
    `;
    if (hud) {
      hud.appendChild(el);
    } else {
      el.classList.add('fixed', 'top-14', 'left-3', 'z-30', 'pointer-events-none', 'w-[220px]');
      document.body.appendChild(el);
    }
    return el;
  }

  function updateBushTimerUI(visible, remainingSec = 0, maxSec = P2_BUSH_HIDE_MAX_SEC, canGoNow = false, cooldownMsg = '') {
    const el = document.getElementById('exodus-bush-timer');
    const stBadge = document.getElementById('exodus-hidden-status-badge');
    if (!visible) {
      if (el) el.classList.add('hidden');
      if (stBadge) stBadge.classList.toggle('hidden', !stBadge.textContent);
      return;
    }
    const box = el || ensureBushTimerOverlay();
    const isDocked = Boolean(box.parentNode && box.parentNode.id === 'exodus-hidden-hud');
    const basePos = isDocked ? '' : 'fixed top-14 left-3 z-30 pointer-events-none w-[220px] ';
    if (stBadge) stBadge.classList.add('hidden');

    const lbl = document.getElementById('exodus-bush-timer-label');
    const bar = document.getElementById('exodus-bush-timer-bar');
    const hint = document.getElementById('exodus-bush-timer-hint');

    if (cooldownMsg) {
      box.className = `${basePos}mt-1 pt-1.5 rounded-xl bg-rose-950/85 border border-rose-400/90 px-2 py-1.5 text-white space-y-1`;
      if (lbl) lbl.textContent = '⚠️ 은신이 풀렸어요!';
      if (bar) { bar.style.width = '100%'; bar.className = 'h-full bg-rose-500 transition-all duration-75'; }
      if (hint) hint.textContent = cooldownMsg;
      return;
    }

    const pct = Math.max(0, Math.min(100, (remainingSec / maxSec) * 100));
    const urgent = remainingSec <= 1.5;
    box.className = urgent
      ? `${basePos}mt-1 pt-1.5 rounded-xl bg-amber-950/85 border border-amber-400 px-2 py-1.5 text-white space-y-1 animate-pulse`
      : `${basePos}mt-1 pt-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/85 px-2 py-1.5 text-white space-y-1`;
    if (lbl) lbl.textContent = canGoNow ? '🏃 지금 빠져나가세요!' : (urgent ? '⚠️ 수풀이 흔들려요!' : '🌿 수풀에 숨어 있어요');
    if (bar) {
      bar.style.width = `${pct.toFixed(1)}%`;
      bar.className = urgent
        ? 'h-full bg-rose-400 transition-all duration-75'
        : (remainingSec <= 2.6 ? 'h-full bg-amber-400 transition-all duration-75' : 'h-full bg-emerald-400 transition-all duration-75');
    }
    if (hint) {
      hint.textContent = canGoNow
        ? '경비병 시선이 빗나갔어요! 지금 출발하세요!'
        : (urgent ? '곧 들킬 수 있어요! 나올 준비를 하세요!' : '경비병이 지나가는 순간을 노려 출발하세요.');
    }
  }

  function startPart2NightStealthEscape() {
    if (!hs || hs.activePart !== 2) return;
    hs.phase = 'p2_night_escape';
    hs.p2NightMode = true;
    hs.p2NightCheckpointReached = false;
    hs.p2CaughtResetting = false;
    hs.p2SpotCooldown = 1.0;
    hs.p2HiddenInBush = false;
    hs.p2ActiveBushId = null;
    hs.p2BushHideRemaining = P2_BUSH_HIDE_MAX_SEC;
    hs.p2ShieldedByPillar = false;

    configureSceneLighting(0x0b1530, 0x132247, 28, 108, 0x93c5fd, 0.44, 0x1e293b, 0.40, [-18, 36, -16]);

    // 낮 전용 오브젝트 및 라벨 숨김
    partDayOnlyObjs.forEach(o => { if (o) o.visible = false; });
    partNpcs.forEach(n => { if (n.label) hideWorldLabel(n.label); });
    if (partHebrewVictimObj && partHebrewVictimObj.label) hideWorldLabel(partHebrewVictimObj.label);

    // 밤하늘 · 화로 점광원 · 수풀 은신 링 활성화
    partNightSkyObjs.forEach(o => { if (o) o.visible = true; });
    partNightTorches.forEach(t => {
      t.baseScale = 1.08;
      if (t.flameMat) t.flameMat.opacity = 0.92;
      if (t.light) t.light.intensity = 1.85;
    });
    partBushes.forEach(b => {
      b.cooldownTimer = 0;
      b.lastLeftAt = -999;
      b._isTranslucent = false;
      if (Array.isArray(b.foliageMats)) {
        b.foliageMats.forEach(fm => { fm.transparent = false; fm.opacity = 1.0; fm.depthWrite = true; fm.needsUpdate = true; });
      }
      if (b.ring) b.ring.visible = true;
    });

    // 순찰 경비병 & 코너 회전 보초 공개 및 초기화
    partGuards.forEach(g => {
      g.x = g.homeX !== undefined ? g.homeX : g.wp[0][0];
      g.z = g.homeZ !== undefined ? g.homeZ : g.wp[0][1];
      g.wpIdx = 1;
      g.pauseTimer = 0;
      g.yaw = g.kind === 'sentry' ? g.baseYaw : Math.atan2(g.wp[1][0] - g.x, g.wp[1][1] - g.z);
      g.mesh.visible = true;
      g.mesh.position.set(g.x, getPart2Height(g.x, g.z), g.z);
      g.mesh.rotation.set(0, g.yaw, 0);
      if (g.visionCone) {
        g.visionCone.fillMesh.visible = true;
        g.visionCone.borderMesh.visible = true;
        setTerrainVisionConeAlert(g.visionCone, false);
        updateTerrainVisionCone(g.visionCone, g.x, g.z, g.yaw, getPart2VisionOverlayY, partSightBlockers);
      }
    });

    // 왕궁 1층 안쪽에서 밤의 탈출 시작
    const sy = getPart2Height(P2_NIGHT_START_POS.x, P2_NIGHT_START_POS.z);
    playerPos.set(P2_NIGHT_START_POS.x, sy, P2_NIGHT_START_POS.z);
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = sy;
    if (typeof playerVelY !== 'undefined') playerVelY = 0;
    playerFacing = 0;
    cameraYaw = Math.PI;
    cameraTargetYaw = Math.PI;
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, playerFacing, 0);
    }

    window.exodusHiddenCutsceneActive = false;
    isPlaying = true;
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    setBlackFadeOverlay(0);
    updateExodusHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
    if (typeof showToast === 'function') showToast('🌙 왕궁 안은 기둥 뒤로, 뜰과 바깥은 수풀에 숨어 경비병 시야를 피해 탈출하세요!');
  }

  function resetPart2NightEscapeToCheckpoint() {
    if (!hs) return;
    const spawn = hs.p2NightCheckpointReached ? P2_NIGHT_CHECKPOINT_POS : P2_NIGHT_START_POS;
    const sy = getPart2Height(spawn.x, spawn.z);
    playerPos.set(spawn.x, sy, spawn.z);
    if (typeof lastGroundedY !== 'undefined') lastGroundedY = sy;
    if (typeof playerVelY !== 'undefined') playerVelY = 0;
    playerFacing = 0;
    cameraYaw = Math.PI;
    cameraTargetYaw = Math.PI;
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, 0, 0);
    }
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();

    hs.p2HiddenInBush = false;
    hs.p2ActiveBushId = null;
    hs.p2BushHideRemaining = P2_BUSH_HIDE_MAX_SEC;
    hs.p2ShieldedByPillar = false;
    hs.p2SpotCooldown = 1.2;
    partBushes.forEach(b => {
      b.cooldownTimer = 0;
      b.lastLeftAt = -999;
      b._isTranslucent = false;
      if (Array.isArray(b.foliageMats)) {
        b.foliageMats.forEach(fm => { fm.transparent = false; fm.opacity = 1.0; fm.depthWrite = true; fm.needsUpdate = true; });
      }
    });
    partGuards.forEach(g => {
      g.x = g.homeX !== undefined ? g.homeX : g.wp[0][0];
      g.z = g.homeZ !== undefined ? g.homeZ : g.wp[0][1];
      g.wpIdx = 1;
      g.pauseTimer = 0;
      g.yaw = g.kind === 'sentry' ? g.baseYaw : Math.atan2(g.wp[1][0] - g.x, g.wp[1][1] - g.z);
      g.mesh.position.set(g.x, getPart2Height(g.x, g.z), g.z);
      g.mesh.rotation.set(0, g.yaw, 0);
      if (g.visionCone) {
        setTerrainVisionConeAlert(g.visionCone, false);
        updateTerrainVisionCone(g.visionCone, g.x, g.z, g.yaw, getPart2VisionOverlayY, partSightBlockers);
      }
    });

    hs.p2CaughtResetting = false;
    window.exodusHiddenCutsceneActive = false;
    isPlaying = true;
    updateBushTimerUI(false);
    updateExodusHiddenHudUI();
    if (typeof updateStageHUD === 'function') updateStageHUD();
  }

  function triggerPart2NightCaughtRestart(caughtGuard) {
    if (!hs || hs.p2CaughtResetting) return;
    hs.p2CaughtResetting = true;
    hs.p2SpotCooldown = 2.4;
    window.exodusHiddenCutsceneActive = true;
    isPlaying = false;
    hideContextActionButton();
    updateBushTimerUI(false);
    playSfx('wrong');
    flashDamageOverlay(0.58, 280);

    if (caughtGuard) {
      caughtGuard.yaw = Math.atan2(playerPos.x - caughtGuard.x, playerPos.z - caughtGuard.z);
      if (caughtGuard.mesh) caughtGuard.mesh.rotation.set(0, caughtGuard.yaw, 0);
      if (caughtGuard.visionCone) {
        setTerrainVisionConeAlert(caughtGuard.visionCone, true);
        updateTerrainVisionCone(caughtGuard.visionCone, caughtGuard.x, caughtGuard.z, caughtGuard.yaw, getPart2VisionOverlayY, partSightBlockers);
      }
    }

    const subText = hs.p2NightCheckpointReached
      ? '파일론 성문 체크포인트에서 다시 출발해요!'
      : '왕궁 안쪽 은신처에서 다시 시도해요!';
    scheduleHiddenTimer(() => {
      setBlackFadeOverlay(1, '🚨', '경비병에게 들켰어요!', subText);
    }, 380);
    scheduleHiddenTimer(() => {
      resetPart2NightEscapeToCheckpoint();
      scheduleHiddenTimer(() => {
        setBlackFadeOverlay(0);
        if (typeof showToast === 'function') showToast(`🌙 ${subText}`);
      }, 240);
    }, 1150);
  }

  function startPart2IncidentCutscene() {
    if (!hs || hs.phase === 'p2_incident_cutscene') return;
    hs.phase = 'p2_incident_cutscene';
    window.exodusHiddenCutsceneActive = true;
    isPlaying = false;
    hideContextActionButton();
    if (partHebrewVictimObj && partHebrewVictimObj.label) hideWorldLabel(partHebrewVictimObj.label);
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);

    const overlay = ensureShadowCutsceneOverlay();
    const canvas = document.getElementById('exodus-shadow-canvas');
    const badgeEl = document.getElementById('exodus-shadow-badge');
    const textEl = document.getElementById('exodus-shadow-text');
    const nextBtn = document.getElementById('exodus-shadow-next-btn');
    const skipBtn = document.getElementById('exodus-shadow-skip-btn');
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    syncShadowCutsceneLayout();
    if (shadowCutsceneResizeHandler) {
      window.removeEventListener('resize', shadowCutsceneResizeHandler);
      window.removeEventListener('orientationchange', shadowCutsceneResizeHandler);
    }
    shadowCutsceneResizeHandler = () => syncShadowCutsceneLayout();
    window.addEventListener('resize', shadowCutsceneResizeHandler);
    window.addEventListener('orientationchange', shadowCutsceneResizeHandler);

    let curIdx = 0;
    let sceneStartMs = performance.now();
    let strikeSfxPlayed = false;
    let finished = false;
    const ctx = canvas ? canvas.getContext('2d') : null;

    const finishToNight = () => {
      if (finished) return;
      finished = true;
      stopShadowCutscene();
      setBlackFadeOverlay(
        1,
        '🌙',
        '밤이 찾아왔어요… 미디안으로의 탈출',
        '왕궁 안은 기둥 뒤로, 뜰과 바깥은 수풀에 숨었다가 경비병이 돌아설 때 빠져나가세요!'
      );
      scheduleHiddenTimer(() => {
        startPart2NightStealthEscape();
      }, 1800);
    };

    const syncSceneText = () => {
      const sc = SHADOW_SCENES[curIdx] || SHADOW_SCENES[0];
      if (hs) hs.p2ShadowSceneIdx = curIdx;
      if (badgeEl) badgeEl.textContent = sc.badge;
      if (textEl) textEl.textContent = sc.text;
      if (nextBtn) nextBtn.textContent = (curIdx < SHADOW_SCENES.length - 1) ? '다음 장면 ▶' : '밤의 탈출 시작 🌙';
      syncExodusHiddenMp3Bgm();
    };
    syncSceneText();

    if (nextBtn) {
      nextBtn.onclick = () => {
        if (curIdx < SHADOW_SCENES.length - 1) {
          curIdx++;
          sceneStartMs = performance.now();
          syncSceneText();
        } else {
          finishToNight();
        }
      };
    }
    if (skipBtn) {
      skipBtn.onclick = () => finishToNight();
    }

    const renderLoop = (nowMs) => {
      if (finished || !hs || hs.activePart !== 2) return;
      const elapsedSec = (nowMs - sceneStartMs) / 1000;
      if (curIdx === 1 && !strikeSfxPlayed && elapsedSec >= 1.38) {
        strikeSfxPlayed = true;
        playSfx('wrong');
      }
      if (elapsedSec >= 3.25) {
        if (curIdx < SHADOW_SCENES.length - 1) {
          curIdx++;
          sceneStartMs = nowMs;
          syncSceneText();
        } else {
          finishToNight();
          return;
        }
      }
      if (ctx && canvas) {
        syncShadowCutsceneLayout();
        drawShadowCutsceneFrame(ctx, canvas.width, canvas.height, curIdx, (nowMs - sceneStartMs) / 1000, nowMs);
      }
      syncExodusHiddenMp3BgmThrottled(nowMs);
      shadowCutsceneRaf = requestAnimationFrame(renderLoop);
    };
    shadowCutsceneRaf = requestAnimationFrame(renderLoop);
  }

  function startPart3BurningBushCutscene() {
    if (!hs || hs.phase === 'p3_burning_bush_cutscene') return;
    hs.phase = 'p3_burning_bush_cutscene';
    hs.p3BushCutsceneStep = 1;
    hs.bgmVolumeScale = 0.0; // 광야 BGM 완전 정적
    hs.p1Crouching = false;
    hs.p1CrouchBlend = 0;
    hs.p1InReedZone = false;
    hs.p1HiddenInReeds = false;
    if (typeof playerLimbs !== 'undefined' && playerLimbs) {
      resetNaturalMosesBend(typeof playerGroup !== 'undefined' ? playerGroup : null, playerLimbs);
    }
    window.exodusHiddenCutsceneActive = true;
    hideContextActionButton();
    updateExodusCrouchButtonUI();
    if (partBurningBush && partBurningBush.label) hideWorldLabel(partBurningBush.label);
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) guideArrowGroup.visible = false;
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(false);

    // 모세를 떨기나무 앞 거룩한 땅에 경건히 배치
    const mx = 0.0, mz = -25.4;
    playerPos.set(mx, getPart3Height(mx, mz), mz);
    playerFacing = Math.PI; // -Z (떨기나무 정면)
    if (typeof playerGroup !== 'undefined' && playerGroup) {
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.set(0, playerFacing, 0);
    }
    if (partGodLightGroup) partGodLightGroup.userData.intensityTarget = 0.42;
    playSfx('dove');

    // Step B: "모세야, 모세야!"
    scheduleHiddenTimer(() => {
      openExodusDialogWithVoice({
        speaker: '✨ 하나님의 음성',
        profileKey: 'god_voice',
        category: 'word',
        badgeLabel: '출애굽기 3:4 · 떨기나무 가운데서의 부르심',
        badgeCls: 'bg-amber-300 text-slate-950',
        voiceKey: 'ep2h_p3_god01',
        text: '"모세야, 모세야!"',
        btnText: '대답하기 ▶',
        hideCancel: true,
        onConfirm: () => {
          openExodusDialogWithVoice({
            speaker: '🧔🏻 모세',
            profileKey: 'moses_shepherd',
            category: 'story',
            badgeLabel: '출애굽기 3:4',
            badgeCls: 'bg-amber-100 text-amber-950',
            voiceKey: 'ep2h_p3_moses01',
            text: '"내가 여기 있나이다."',
            btnText: '말씀 듣기 ▶',
            hideCancel: true,
            onConfirm: () => {
              // Step C: 신을 벗으라는 명령 + 직접 체험 버튼
              openExodusDialogWithVoice({
                speaker: '✨ 하나님의 음성',
                profileKey: 'god_voice',
                category: 'word',
                badgeLabel: '출애굽기 3:5 · 거룩한 땅',
                badgeCls: 'bg-amber-300 text-slate-950',
                voiceKey: 'ep2h_p3_god02',
                text: '"이리로 가까이 오지 말라. 네가 선 곳은 거룩한 땅이니, 네 발에서 신을 벗으라."',
                btnText: '👞 거룩한 땅 앞에서 신발 벗기',
                hideCancel: true,
                onConfirm: () => {
                  hs.p3BushCutsceneStep = 2; // 신발 벗기 애니메이션
                  hs.p3SandalAnimTimer = 0;
                  playSfx('rescue');
                  scheduleHiddenTimer(() => {
                    setMosesBarefoot(true);
                    spawnSparkleBurst(playerPos.x, playerPos.y + 0.35, playerPos.z, '#fef08a', 14);
                  }, 750);
                  scheduleHiddenTimer(() => {
                    hs.p3BushCutsceneStep = 3;
                    runPart3PromiseDialogs();
                  }, 1750);
                }
              });
            }
          });
        }
      });
    }, 950);
  }

  function runPart3PromiseDialogs() {
    if (partGodLightGroup) partGodLightGroup.userData.intensityTarget = 0.65;
    openExodusDialogWithVoice({
      speaker: '✨ 하나님의 음성',
      profileKey: 'god_voice',
      category: 'word',
      badgeLabel: '출애굽기 3:7~10 · 구원의 계획',
      badgeCls: 'bg-amber-300 text-slate-950',
      voiceKey: 'ep2h_p3_god03',
      text: '"내가 애굽에 있는 내 백성의 고통을 분명히 보고 그들의 부르짖음을 들었노라. 이제 내가 너를 바로에게 보내어 내 백성 이스라엘 자손을 애굽에서 인도하여 내게 하리라."',
      btnText: '모세의 대답 ▶',
      hideCancel: true,
      onConfirm: () => {
        openExodusDialogWithVoice({
          speaker: '🧔🏻 모세',
          profileKey: 'moses_shepherd',
          category: 'story',
          badgeLabel: '출애굽기 3:11 · 겸손한 망설임',
          badgeCls: 'bg-amber-100 text-amber-950',
          voiceKey: 'ep2h_p3_moses02',
          text: '"하나님… 제가 누구이기에 바로에게 가며, 이스라엘 자손을 애굽에서 인도하여 낼 수 있겠습니까?"',
          btnText: '하나님의 약속 듣기 ▶',
          hideCancel: true,
          onConfirm: () => {
            if (partGodLightGroup) partGodLightGroup.userData.intensityTarget = 0.92;
            playSfx('card_reveal');
            spawnSparkleBurst(BUSH_POS.x, BUSH_POS.y + 1.8, BUSH_POS.z, '#fef08a', 20);
            spawnSparkleBurst(playerPos.x, playerPos.y + 1.4, playerPos.z, '#fde047', 16);
            openExodusDialogWithVoice({
              speaker: '✨ 하나님의 음성',
              profileKey: 'god_voice',
              category: 'word',
              badgeLabel: '출애굽기 3:12 · 함께하심의 약속',
              badgeCls: 'bg-amber-400 text-slate-950',
              voiceKey: 'ep2h_p3_god04',
              text: '"내가 반드시 너와 함께 있으리라! 두려워하지 말라. 내가 너를 보냈노라."',
              btnText: '말씀을 마음에 새기기 ✨',
              hideCancel: true,
              onConfirm: () => {
                openExodusHiddenEndingModal();
              }
            });
          }
        });
      }
    });
  }

  function openExodusHiddenEndingModal() {
    if (hs && !hs.endedRecorded) {
      hs.endedRecorded = true;
      if (typeof window.recordHiddenStageClear === 'function') {
        window.recordHiddenStageClear('exodus');
      }
    }
    const modal = document.getElementById('exodus-hidden-ending-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    const endMsgEl = document.getElementById('exodus-hidden-ending-msg');
    const msg = '💛 "하나님은 모세가 태어나기 전부터 그를 지키셨고, 오랜 시간을 준비시켜 마침내 사명을 맡기셨어요."';
    if (endMsgEl && window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.start === 'function') {
      window.MiracleAnimaleseTyper.start(endMsgEl, msg, EXODUS_HIDDEN_ANIMALESE_PROFILES.ending);
    } else if (endMsgEl) {
      endMsgEl.textContent = msg;
    }
    playSfx('win');
  }

  window.closeExodusHiddenEndingToExplore = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('exodus-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    window.exodusHiddenCutsceneActive = false;
    isPlaying = true;
    if (hs) hs.phase = 'free_explore';
    if (hs) hs.p3BendBlend = 0;
    if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
      resetNaturalMosesBend(playerGroup, playerGroup.userData);
    }
    if (partGodLightGroup) partGodLightGroup.userData.intensityTarget = 0.28;
    if (typeof setInGameHudControlsVisible === 'function') setInGameHudControlsVisible(true);
    if (typeof guideArrowGroup !== 'undefined' && guideArrowGroup) {
      const hideSenior = (typeof isEffectiveSeniorMode === 'function') ? isEffectiveSeniorMode(currentEpisode, currentMode) : false;
      guideArrowGroup.visible = !hideSenior;
    }
    if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
    updateExodusHiddenHudUI();
    if (typeof showToast === 'function') showToast('⛰️ 거룩한 땅 호렙산과 불타는 떨기나무 주변을 자유롭게 둘러보세요!');
  };

  window.restartExodusHiddenStage = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('exodus-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    window.startExodusHiddenStage();
  };

  window.exitExodusHiddenToWorldMap = function () {
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    const modal = document.getElementById('exodus-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    if (typeof openScreen === 'function') openScreen('screen-map');
  };

  // -----------------------------------------------------------------------
  // 9. HUD · 내비게이터 · 빛기둥 위치 안내
  // -----------------------------------------------------------------------
  function getActiveObjective() {
    if (!hs) return null;
    if (hs.activePart === 1) {
      if (hs.phase === 'p1_find_basket') return { x: 2.0, z: 22.0, label: '갈대상자' };
      const nextSnag = partSnags.find(s => !s.cleared);
      if (nextSnag) return { x: nextSnag.x, z: nextSnag.z, label: nextSnag.name };
      if (hs.phase === 'p1_escort_basket') return { x: 2.4, z: -24.5, label: '공주의 물가' };
      return null;
    }
    if (hs.activePart === 2) {
      if (hs.phase === 'p2_balcony_overlook') {
        return { x: 0.0, z: -18.5, label: '2층 발코니 난간' };
      }
      if (hs.phase === 'p2_descend_palace') {
        return { x: 16.0, z: -18.8, label: '1층으로 가는 계단' };
      }
      if (hs.phase === 'p2_explore_palace') {
        return { x: 0.0, z: 22.0, label: '파일론 정문 밖 노역장' };
      }
      if (hs.phase === 'p2_witness_hebrews' && partHebrewVictimObj) {
        return { x: partHebrewVictimObj.x, z: partHebrewVictimObj.z, label: '고통받는 히브리 백성' };
      }
      if (hs.phase === 'p2_night_escape') {
        return hs.p2NightCheckpointReached
          ? { x: partEscapeArchPos.x, z: partEscapeArchPos.z, label: '미디안 광야 탈출구' }
          : { x: 0.0, z: 22.0, label: '파일론 성문 (체크포인트)' };
      }
      return null;
    }
    if (hs.activePart === 3) {
      if (hs.phase === 'p3_herd_sheep') {
        const lost = partSheep.find(s => s.lost && !s.found);
        if (lost) return { x: lost.x, z: lost.z, label: '길 잃은 양' };
        return { x: 0, z: -6.5, label: '산기슭 목초지' };
      }
      if (hs.phase === 'p3_approach_bush' || hs.phase === 'free_explore') {
        return { x: BUSH_POS.x, z: BUSH_POS.z, label: '불타는 떨기나무' };
      }
    }
    return null;
  }

  window.locateExodusHiddenTarget = function () {
    const obj = getActiveObjective();
    if (!obj || !partBeaconGrp) return;
    partBeaconGrp.position.set(obj.x, getExodusHiddenGroundHeight(obj.x, obj.z), obj.z);
    partBeaconGrp.visible = true;
    hs.beaconTimer = 4.2;
    playSfx('switch');
    if (typeof showToast === 'function') showToast(`🧭 [${obj.label}] 위치를 빛기둥으로 표시했어요!`);
  };

  function computeOverallProgressPct() {
    if (!hs) return 0;
    if (hs.phase === 'free_explore' || hs.endedRecorded) return 100;
    if (hs.activePart === 1) {
      if (hs.phase === 'p1_find_basket') return 8;
      if (hs.phase === 'p1_escort_basket') return 14 + hs.p1ClearedSnags.size * 9;
      return 34;
    }
    if (hs.activePart === 2) {
      if (hs.phase === 'p2_balcony_overlook') return 36;
      if (hs.phase === 'p2_descend_palace') return 41;
      if (hs.phase === 'p2_explore_palace') return 46 + Math.min(2, hs.p2TalkedNpcIds.size) * 2;
      if (hs.phase === 'p2_witness_hebrews') return 52;
      if (hs.phase === 'p2_incident_cutscene') return 57;
      return hs.p2NightCheckpointReached ? 66 : 61;
    }
    if (hs.phase === 'p3_herd_sheep') return 70 + hs.p3FoundSheepCount * 6;
    if (hs.phase === 'p3_approach_bush') return 88;
    return 96;
  }

  function getExodusHiddenGuideMissionText() {
    if (!hs) return '아기 모세의 갈대상자를 찾아보세요.';
    if (hs.activePart === 1) {
      if (hs.phase === 'p1_find_basket') return '🧺 갈대밭 사이 아기 모세의 갈대상자를 찾아 살펴보세요.';
      if (hs.phase === 'p1_escort_basket') return `🌿 갈대밭에서 [숙이기]를 눌러 숨으며 물길 장애물을 치워 주세요 (${hs.p1ClearedSnags.size}/2)`;
      return '👑 바로의 딸이 갈대밭에서 아기 모세를 발견하고 있어요.';
    }
    if (hs.activePart === 2) {
      if (hs.phase === 'p2_balcony_overlook' || hs.phase === 'p2_descend_palace' || hs.phase === 'p2_explore_palace' || hs.phase === 'p2_witness_hebrews') {
        return '🏛️ 1층 계단으로 내려가 성문 밖 고통받는 히브리 백성에게 가 보세요.';
      }
      if (hs.phase === 'p2_incident_cutscene') return '🎬 그림자 장면을 보며 모세에게 일어난 일을 살펴보세요.';
      if (hs.phase === 'p2_night_escape') {
        return hs.p2NightCheckpointReached
          ? '🌿 밤의 성문 밖! 수풀에 몸을 숨겼다가 경비병이 지나갈 때 미디안 광야 탈출구로 향하세요.'
          : '🌙 왕궁 안은 기둥 뒤로, 뜰에서는 수풀에 숨어 경비병 시야를 피해 파일론 성문으로 탈출하세요!';
      }
    }
    if (hs.phase === 'p3_herd_sheep') {
      return hs.p3FoundSheepCount < 2
        ? `🐑 길 잃은 양을 불러 호렙산으로 인도하세요 (${hs.p3FoundSheepCount}/2)`
        : '🐑 양 떼와 함께 산기슭 위 목초지로 올라가세요!';
    }
    if (hs.phase === 'p3_approach_bush') return '🔥 타지 않는 떨기나무의 신비로운 빛을 향해 가까이 다가가세요.';
    return '⛰️ 호렙산 거룩한 땅과 불타는 떨기나무 주변을 자유롭게 둘러보세요.';
  }

  function updateExodusHiddenHudUI(missionTextEl = null) {
    if (!hs) return;
    const hud = document.getElementById('exodus-hidden-hud');
    const partEl = document.getElementById('exodus-hidden-part-label');
    const pctEl = document.getElementById('exodus-hidden-pct');
    const barEl = document.getElementById('exodus-hidden-bar');
    const taskEl = document.getElementById('exodus-hidden-task-summary');
    const statusEl = document.getElementById('exodus-hidden-status-badge');
    const navEl = document.getElementById('miracle-mini-nav');

    const hideAll = Boolean(window.exodusHiddenCutsceneActive && hs.phase !== 'p3_burning_bush_cutscene');
    if (hud) hud.classList.toggle('hidden', hideAll || (hs.phase === 'p3_burning_bush_cutscene'));
    const pct = computeOverallProgressPct();
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;

    let partLabel = 'PART 1 · 강물 위의 아기';
    let taskText = '갈대밭 사이 아기 모세의 갈대상자를 찾아보세요.';
    let statusText = '';

    if (hs.activePart === 1) {
      if (hs.phase === 'p1_find_basket') {
        if (hs.p1HiddenInReeds) statusText = '🌿 갈대 속에 숨었어요! (안전)';
        else if (hs.p1InReedZone) statusText = '🙇 갈대밭! [숙이기]를 눌러 숨으세요!';
        else if (hs.p1Crouching) statusText = '🙇 몸을 숙여 이동 중';
      } else if (hs.phase === 'p1_escort_basket') {
        taskText = `경비병을 피해 물길 장애물을 치워 주세요 (${hs.p1ClearedSnags.size}/2)`;
        if (hs.p1HiddenInReeds) statusText = '🌿 갈대 속에 숨었어요! (안전)';
        else if (hs.p1InReedZone) statusText = '🙇 갈대밭! [숙이기]를 눌러 숨으세요!';
        else if (hs.p1Crouching) statusText = '🙇 몸을 숙여 이동 중';
        else statusText = '⚠️ 경비병 시야 주의!';
      } else if (hs.phase === 'p1_princess_cutscene') {
        taskText = '바로의 딸이 아기 모세를 발견하고 있어요.';
      }
    } else if (hs.activePart === 2) {
      partLabel = 'PART 2 · 이집트 대왕궁';
      if (hs.phase === 'p2_balcony_overlook') {
        taskText = '동쪽 계단으로 내려가 성문 밖 노역장으로 가세요.';
        statusText = '🏛️ 2층 왕실 발코니';
      } else if (hs.phase === 'p2_descend_palace') {
        taskText = '동쪽 계단을 따라 1층으로 내려가세요.';
        statusText = '🪜 1층으로 이동 중';
      } else if (hs.phase === 'p2_explore_palace') {
        taskText = '파일론 성문을 지나 밖의 히브리 백성에게 가세요.';
        statusText = '🏛️ 왕자 모세로 탐험 중';
      } else if (hs.phase === 'p2_witness_hebrews') {
        taskText = '고통받는 히브리 백성에게 다가가 살펴보세요.';
        statusText = '💭 선택의 순간';
      } else if (hs.phase === 'p2_night_escape') {
        partLabel = 'PART 2 · 밤의 탈출';
        taskText = hs.p2NightCheckpointReached
          ? '수풀에 숨었다가 경비병이 지나갈 때 미디안 관문으로 탈출하세요!'
          : '기둥과 수풀을 이용해 파일론 성문을 빠져나가세요!';
        if (hs.p2HiddenInBush) statusText = '🌿 수풀에 숨어 있어요!';
        else if (hs.p2ShieldedByPillar) statusText = '🛡️ 기둥·은신처 뒤에 엄폐 중';
        else statusText = hs.p2NightCheckpointReached ? '🚩 체크포인트 통과!' : '🌙 경비병 시야 주의!';
      }
    } else {
      partLabel = 'PART 3 · 불타는 떨기나무';
      if (hs.phase === 'p3_herd_sheep') {
        const totalSheep = 4 + hs.p3FoundSheepCount;
        taskText = hs.p3FoundSheepCount < 2
          ? `길 잃은 양을 불러 호렙산으로 인도하세요 (${hs.p3FoundSheepCount}/2)`
          : '양 떼와 함께 산기슭 위 목초지로 올라가세요!';
        statusText = `🐑 함께하는 양 ${totalSheep}/6마리`;
      } else if (hs.phase === 'p3_approach_bush') {
        taskText = '타지 않는 떨기나무 빛을 향해 가까이 다가가세요.';
        statusText = '🔥 신비로운 빛 발견!';
      } else if (hs.phase === 'free_explore') {
        taskText = '호렙산 거룩한 땅을 자유롭게 둘러보세요.';
        statusText = hs.isBarefoot ? '👞 맨발로 거룩한 땅에 섬' : '';
      }
    }

    if (partEl) partEl.textContent = partLabel;
    if (taskEl) taskEl.textContent = taskText;
    if (statusEl) {
      const bushBox = document.getElementById('exodus-bush-timer');
      const bushTimerActive = Boolean(bushBox && !bushBox.classList.contains('hidden'));
      statusEl.textContent = statusText;
      statusEl.classList.toggle('hidden', !statusText || bushTimerActive);
    }

    if (navEl) {
      const obj = getActiveObjective();
      navEl.classList.toggle('hidden', !obj || window.exodusHiddenCutsceneActive);
    }
    updateExodusCrouchButtonUI();

    const badge = document.getElementById('hud-stage-badge');
    const cIcon = document.getElementById('hud-counter-icon');
    const cText = document.getElementById('hud-counter-text');
    const mEl = missionTextEl || document.getElementById('hud-mission-text');
    const guideMsg = getExodusHiddenGuideMissionText();
    const badgeText = `모세 · ${partLabel.split(' · ')[0]}`;
    if (badge) badge.textContent = badgeText;
    if (cIcon) cIcon.textContent = hs.activePart === 1 ? '🧺' : (hs.activePart === 2 ? (hs.p2NightMode ? '🌙' : '🏛️') : '🔥');
    if (cText) cText.textContent = `${pct}%`;
    if (mEl) mEl.textContent = guideMsg;
    if (
      typeof window.MiracleGuideUI !== 'undefined' &&
      window.MiracleGuideUI &&
      typeof currentEpisode !== 'undefined' &&
      currentEpisode === 'exodus_hidden'
    ) {
      if (!window.MiracleGuideUI.activeStageInfo) {
        window.MiracleGuideUI.activeStageInfo = {
          key: `stage|exodus_hidden|${hs.phase}`,
          title: badgeText,
          text: guideMsg,
          badge: `${pct}%`
        };
      } else {
        window.MiracleGuideUI.activeStageInfo.title = badgeText;
        window.MiracleGuideUI.activeStageInfo.text = guideMsg;
        window.MiracleGuideUI.activeStageInfo.badge = `${pct}%`;
      }
    }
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
  function updateCommonVisuals(dt, now) {
    // 구름 이동
    partClouds.forEach(cl => {
      cl.mesh.position.x += dt * cl.speed;
      if (cl.mesh.position.x > 48) cl.mesh.position.x = -48;
    });
    // 버스트 파티클
    for (let i = partBursts.length - 1; i >= 0; i--) {
      const b = partBursts[i];
      b.life -= dt;
      b.vy -= 5.2 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.rotation.y += dt * 4;
      if (b.life <= 0) {
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        partBursts.splice(i, 1);
      }
    }
    // 비콘 타이머
    if (hs && hs.beaconTimer > 0 && partBeaconGrp) {
      hs.beaconTimer -= dt;
      partBeaconGrp.rotation.y += dt * 1.4;
      if (hs.beaconTimer <= 0) partBeaconGrp.visible = false;
    }
  }

  function updateBurningBushVisuals(dt, now) {
    if (!partBurningBush) return;
    partBurningBush.flames.forEach(fl => {
      const sway = Math.sin(now * 0.0085 + fl.phase);
      const pulse = 0.88 + Math.sin(now * 0.013 + fl.phase * 1.4) * 0.22;
      fl.mesh.scale.set(0.92 + Math.cos(now * 0.009 + fl.phase) * 0.1, pulse, 0.92 + sway * 0.08);
      fl.mesh.position.x = fl.baseX + sway * 0.05;
      fl.mesh.position.y = fl.baseY + (pulse - 1) * 0.28;
    });
    partBurningBush.embers.forEach(em => {
      em.yOff += em.speed * dt;
      if (em.yOff > 4.2) em.yOff = 0.4;
      const a = em.angle + now * 0.0012;
      em.mesh.position.set(Math.cos(a) * em.rad, 1.5 + em.yOff, Math.sin(a) * em.rad);
      em.mesh.rotation.y += dt * 3.5;
    });
    if (partGodLightGroup && partGodLightGroup.userData) {
      const gd = partGodLightGroup.userData;
      gd.intensityCur = THREE.MathUtils.lerp(gd.intensityCur, gd.intensityTarget, Math.min(1, dt * 1.8));
      gd.outerBeamMat.opacity = gd.intensityCur * 0.28;
      gd.innerBeamMat.opacity = gd.intensityCur * 0.42;
      gd.haloMat.opacity = gd.intensityCur * 0.55;
      if (gd.halo && typeof camera !== 'undefined' && camera) {
        gd.halo.quaternion.copy(camera.quaternion);
      }
    }
    if (partBushPointLight) {
      partBushPointLight.intensity = 1.35 + Math.sin(now * 0.009) * 0.28 + (partGodLightGroup ? partGodLightGroup.userData.intensityCur * 1.4 : 0);
    }
  }

  function updateExodusHiddenCutsceneFrame(dt, now) {
    if (!hs) return false;
    updateCommonVisuals(dt, now);
    if (hs.activePart === 3) updateBurningBushVisuals(dt, now);

    const endModal = document.getElementById('exodus-hidden-ending-modal');
    if (endModal && !endModal.classList.contains('hidden')) {
      syncExodusHiddenMp3BgmThrottled(now);
      // 엔딩 모달 배경: 불타는 떨기나무와 맨발 모세를 천천히 비춤
      if (typeof camera !== 'undefined' && camera) {
        const ang = now * 0.00022;
        camera.position.set(Math.sin(ang) * 7.8, BUSH_POS.y + 4.4, BUSH_POS.z + 11.2);
        camera.lookAt(0, BUSH_POS.y + 2.0, BUSH_POS.z + 1.8);
      }
      return true;
    }

    if (!window.exodusHiddenCutsceneActive) return false;
    syncExodusHiddenMp3BgmThrottled(now);

    if (hs.activePart === 1 && hs.phase === 'p1_princess_cutscene') {
      // 컷신 중에도 나일강 물결이 자연스럽게 흐르도록 유지
      partRipples.forEach(rp => {
        rp.z -= dt * rp.speed;
        if (rp.z < -124) rp.z = 124;
        rp.mesh.position.z = rp.z;
      });
      updateMiriamWaterInteraction(dt);
      updatePart1ReedOcclusionFade(dt, true);
      const pavTopY = getPart1PavilionTopY();
      const stepY = pavTopY * 0.52;
      const pu = (partPrincessObj && partPrincessObj.mesh) ? partPrincessObj.mesh.userData : null;
      const bMesh = (partBasketObj && partBasketObj.mesh) ? partBasketObj.mesh : null;
      const startPos = hs.p1BasketStartPos || { x: -2.4, y: -0.04, z: -24.0 };
      const tgtX = -0.56;
      const tgtY = stepY + 0.02;
      const tgtZ = -24.52;
      hs.p1CutsceneTimer = (hs.p1CutsceneTimer || 0) + dt;

      if (hs.p1CutsceneStep === 1) {
        // 1단계: 닫힌 갈대상자를 물가 계단 위로 건져 올림
        const u = smoothstep(0, 1.75, hs.p1CutsceneTimer);
        if (bMesh) {
          const arc = Math.sin(u * Math.PI) * 0.30;
          bMesh.position.set(
            startPos.x + (tgtX - startPos.x) * u,
            startPos.y + (tgtY - startPos.y) * u + arc,
            startPos.z + (tgtZ - startPos.z) * u
          );
          bMesh.rotation.set(0, lerpAngleLocal(Math.PI * 0.5, 0.36, u), 0);
          setBasketLidOpen(bMesh, 0);
          if (bMesh.userData && bMesh.userData.glowRingMat) {
            bMesh.userData.glowRingMat.opacity = 0.58 * (1 - u);
          }
        }
        if (pu) {
          if (pu.torsoPivot) pu.torsoPivot.rotation.x = 0.24 * u;
          if (pu.head) { pu.head.rotation.x = 0.20 * u; pu.head.rotation.y = 0; pu.head.rotation.z = 0; }
          if (pu.lArm) pu.lArm.rotation.x = -0.55 * u;
          if (pu.rArm) pu.rArm.rotation.x = -0.55 * u;
        }
        if (typeof camera !== 'undefined' && camera) {
          camera.position.lerp(new THREE.Vector3(-1.15, stepY + 1.38, -21.95), Math.min(1, dt * 3.0));
          camera.lookAt(-0.45, stepY + 0.42, -24.55);
        }
        if (hs.p1CutsceneTimer >= 1.75) {
          hs.p1CutsceneStep = 2;
          hs.p1CutsceneTimer = 0;
          playSfx('dove');
          spawnSparkleBurst(tgtX, tgtY + 0.52, tgtZ, '#fef08a', 10);
        }
      } else if (hs.p1CutsceneStep === 2) {
        // 2단계: 뚜껑이 열리며 평온히 잠든 아기 모세 클로즈업
        const u = smoothstep(0.15, 1.65, hs.p1CutsceneTimer);
        if (bMesh) {
          bMesh.position.set(tgtX, tgtY, tgtZ);
          bMesh.rotation.set(0, 0.36, 0);
          setBasketLidOpen(bMesh, u);
        }
        if (partBabyLight) partBabyLight.intensity = 1.15 * u;
        if (pu) {
          if (pu.torsoPivot) pu.torsoPivot.rotation.x = 0.24 + 0.12 * u;
          if (pu.head) { pu.head.rotation.x = 0.20 + 0.12 * u; pu.head.rotation.y = 0; pu.head.rotation.z = 0; }
          if (pu.lArm) pu.lArm.rotation.x = -0.55 + 0.07 * u;
          if (pu.rArm) pu.rArm.rotation.x = -0.55 + 0.07 * u;
          if (pu.lElbow) pu.lElbow.rotation.x = -0.45 * u;
          if (pu.rElbow) pu.rElbow.rotation.x = -0.45 * u;
        }
        if (typeof camera !== 'undefined' && camera) {
          camera.position.lerp(new THREE.Vector3(-0.78, stepY + 1.08, -22.55), Math.min(1, dt * 3.0));
          camera.lookAt(-0.32, stepY + 0.42, -24.56);
        }
        if (hs.p1CutsceneTimer >= 2.15) {
          if (bMesh) setBasketLidOpen(bMesh, 1);
          hs.p1CutsceneStep = 3;
          hs.p1CutsceneTimer = 0;
          openPart1PrincessDiscoveryDialogs();
        }
      } else if (hs.p1CutsceneStep === 3) {
        // 3단계: 공주가 열린 바구니 속 아기를 다정하게 바라봄 (대사 1)
        if (bMesh) {
          setBasketLidOpen(bMesh, 1);
          if (bMesh.userData && bMesh.userData.babySwaddle) {
            bMesh.userData.babySwaddle.scale.y = 1 + Math.sin(now * 0.0032) * 0.025;
          }
        }
        if (pu) {
          if (pu.torsoPivot) pu.torsoPivot.rotation.x = 0.36 + Math.sin(now * 0.0022) * 0.02;
          if (pu.head) {
            pu.head.rotation.x = 0.32 + Math.sin(now * 0.002) * 0.02;
            pu.head.rotation.y = THREE.MathUtils.lerp(pu.head.rotation.y, 0, Math.min(1, dt * 4));
            pu.head.rotation.z = 0.08;
          }
          if (pu.lArm) pu.lArm.rotation.x = -0.48;
          if (pu.rArm) pu.rArm.rotation.x = -0.48;
          if (pu.lElbow) pu.lElbow.rotation.x = -0.45;
          if (pu.rElbow) pu.rElbow.rotation.x = -0.45;
        }
        if (typeof camera !== 'undefined' && camera) {
          const camX = -0.62 + Math.sin(now * 0.00055) * 0.14;
          camera.position.lerp(new THREE.Vector3(camX, stepY + 1.48, -21.45), Math.min(1, dt * 2.4));
          camera.lookAt(0.04, stepY + 0.56, -24.62);
        }
      } else if (hs.p1CutsceneStep === 4) {
        // 4단계: 다가오는 미리암과 공주·열린 바구니 3인 구도 (대사 2~3)
        if (bMesh) {
          setBasketLidOpen(bMesh, 1);
          if (bMesh.userData && bMesh.userData.babySwaddle) {
            bMesh.userData.babySwaddle.scale.y = 1 + Math.sin(now * 0.0032) * 0.025;
          }
        }
        if (pu) {
          if (pu.torsoPivot) pu.torsoPivot.rotation.x = THREE.MathUtils.lerp(pu.torsoPivot.rotation.x, 0.12, Math.min(1, dt * 3.5));
          if (pu.head) {
            pu.head.rotation.x = THREE.MathUtils.lerp(pu.head.rotation.x, 0.08, Math.min(1, dt * 3.5));
            pu.head.rotation.y = THREE.MathUtils.lerp(pu.head.rotation.y, -0.42, Math.min(1, dt * 3.5));
            pu.head.rotation.z = THREE.MathUtils.lerp(pu.head.rotation.z, 0.0, Math.min(1, dt * 3.5));
          }
        }
        if (typeof camera !== 'undefined' && camera) {
          camera.position.lerp(new THREE.Vector3(4.25, pavTopY + 1.85, -19.8), Math.min(1, dt * 2.2));
          camera.lookAt(0.65, pavTopY + 0.35, -24.1);
        }
      }
      return true;
    }

    if (hs.activePart === 3 && hs.phase === 'p3_burning_bush_cutscene') {
      // 모세의 시선 카메라 전환 + 자연스러운 다관절 신발 벗기 애니메이션
      if (hs.p3BushCutsceneStep === 2) {
        hs.p3SandalAnimTimer += dt;
        const bend = Math.sin(Math.min(1, hs.p3SandalAnimTimer / 1.55) * Math.PI);
        hs.p3BendBlend = bend;
        if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
          applyNaturalMosesBend(playerGroup, playerGroup.userData, bend, { mode: 'sandal' });
        }
        if (typeof camera !== 'undefined' && camera) {
          camera.position.lerp(new THREE.Vector3(2.8, playerPos.y + 1.55, playerPos.z + 3.2), dt * 3.0);
          camera.lookAt(0, playerPos.y + 0.55, playerPos.z + 0.1);
        }
      } else {
        hs.p3BendBlend = THREE.MathUtils.lerp(hs.p3BendBlend || 0, 0, Math.min(1, dt * 5));
        if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.userData) {
          applyNaturalMosesBend(playerGroup, playerGroup.userData, hs.p3BendBlend, { mode: 'sandal' });
          if (hs.p3BendBlend <= 0.01 && playerGroup.userData.torsoPivot) {
            playerGroup.userData.torsoPivot.rotation.x = THREE.MathUtils.lerp(playerGroup.userData.torsoPivot.rotation.x, 0.04, dt * 4);
          }
        }
        if (typeof camera !== 'undefined' && camera) {
          const targetCam = new THREE.Vector3(1.15, playerPos.y + 2.35, playerPos.z + 3.6);
          camera.position.lerp(targetCam, Math.min(1, dt * 2.2));
          camera.lookAt(BUSH_POS.x, BUSH_POS.y + 2.1, BUSH_POS.z);
        }
      }
      return true;
    }

    return true;
  }

  function updateExodusHiddenStageFrame(dt, now) {
    if (!hs || typeof playerPos === 'undefined' || !playerPos) return;
    updateCommonVisuals(dt, now);
    syncExodusHiddenMp3BgmThrottled(now);

    let shownPrompt = false;

    // ==================== PART 1 UPDATE ====================
    if (hs.activePart === 1) {
      partRipples.forEach(rp => {
        rp.z -= dt * rp.speed;
        if (rp.z < -124) rp.z = 124;
        rp.mesh.position.z = rp.z;
      });
      updateMiriamWaterInteraction(dt);
      updatePart1ReedOcclusionFade(dt, false);
      if (partBasketObj && partBasketObj.mesh && hs.phase !== 'p1_princess_cutscene') {
        partBasketObj.mesh.position.y = -0.04 + Math.sin(now * 0.0028) * 0.05;
        partBasketObj.mesh.rotation.z = Math.sin(now * 0.0021) * 0.06;
        if (typeof updateWorldLabelPos === 'function' && partBasketObj.label) {
          const db = Math.hypot(playerPos.x - partBasketObj.x, playerPos.z - partBasketObj.z);
          updateWorldLabelPos(partBasketObj.label, partBasketObj.mesh.position, db < 28 && hs.phase !== 'p1_princess_cutscene', 1.5, 8);
        }
      }
      if (partPrincessObj && partPrincessObj.label && typeof updateWorldLabelPos === 'function') {
        const dp = Math.hypot(playerPos.x - partPrincessObj.x, playerPos.z - partPrincessObj.z);
        updateWorldLabelPos(partPrincessObj.label, partPrincessObj.mesh.position, dp < 30 && hs.phase !== 'p1_princess_cutscene', 2.4, 8);
      }

      // 미리암 허리 숙이기 (점프 시 자동 기립 · 자연스러운 다관절 웅크림 · 갈대밭+숙이기=완전 은신!)
      if (hs.p1Crouching && typeof playerVelY === 'number' && playerVelY > 1.2) {
        hs.p1Crouching = false;
        updateExodusCrouchButtonUI();
      }
      hs.p1CrouchBlend = THREE.MathUtils.lerp(hs.p1CrouchBlend || 0, hs.p1Crouching ? 1.0 : 0.0, Math.min(1, dt * 10));
      // 포즈 적용은 ep4CharacterAnimator 직후 applyExodusHiddenPostAnimPose(onAfterCharacterAnim)에서 수행

      // 은신 판정 (갈대밭 안에서 허리를 숙여야만 완전 은신!)
      const prevInReed = hs.p1InReedZone;
      const prevHid = hs.p1HiddenInReeds;
      hs.p1InReedZone = partReeds.some(rd => Math.hypot(playerPos.x - rd.x, playerPos.z - rd.z) < rd.r);
      hs.p1HiddenInReeds = Boolean(hs.p1InReedZone && hs.p1Crouching);
      if (hs.p1HiddenInReeds) {
        hs.p1SafeSpot = { x: playerPos.x, z: playerPos.z };
      }
      if (prevHid !== hs.p1HiddenInReeds || prevInReed !== hs.p1InReedZone) {
        updateExodusCrouchButtonUI();
        updateExodusHiddenHudUI();
      }

      // 경비병 순찰 & 시야 판정 (갈대 은신 시 안전! 발각 시 PART 1 처음부터 재시작)
      if (hs.p1SpotCooldown > 0) hs.p1SpotCooldown -= dt;
      const dialogOpen = (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
      for (let i = 0; i < partGuards.length; i++) {
        const g = partGuards[i];
        const tgt = g.wp[g.wpIdx];
        const dx = tgt[0] - g.x;
        const dz = tgt[1] - g.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const step = Math.min(dist, g.speed * dt);
          g.x += (dx / dist) * step;
          g.z += (dz / dist) * step;
          g.yaw = lerpAngleLocal(g.yaw, Math.atan2(dx, dz), dt * 6);
          g.mesh.position.set(g.x, getPart1Height(g.x, g.z), g.z);
          g.mesh.rotation.set(0, g.yaw, 0);
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(g.mesh, { isMoving: true, speed: g.speed }, dt);
          }
        } else {
          g.wpIdx = (g.wpIdx + 1) % g.wp.length;
        }
        if (g.visionCone) {
          updateTerrainVisionCone(g.visionCone, g.x, g.z, g.yaw);
        }
        if (
          (hs.phase === 'p1_find_basket' || hs.phase === 'p1_escort_basket') &&
          !hs.p1HiddenInReeds &&
          !dialogOpen &&
          !hs.p1CaughtResetting &&
          hs.p1SpotCooldown <= 0
        ) {
          const px = playerPos.x - g.x;
          const pz = playerPos.z - g.z;
          const pd = Math.hypot(px, pz);
          if (pd < P1_GUARD_SIGHT_RANGE) {
            const angToP = Math.atan2(px, pz);
            const diff = Math.abs(normalizeAngleRad(angToP - g.yaw));
            if (diff < P1_GUARD_SIGHT_HALF_ANGLE) {
              triggerPart1GuardCaughtRestart(g);
              return;
            }
          }
        }
      }

      let nextActionKey = '';
      if (hs.phase === 'p1_find_basket') {
        const dB = Math.hypot(playerPos.x - 2.0, playerPos.z - 22.0);
        const basketReady = (dB < 4.5);
        const runBasketAction = () => {
          openExodusDialogWithVoice({
            speaker: '👧 어린 미리암',
            profileKey: 'miriam',
            category: 'story',
            badgeLabel: '출애굽기 2:3~4 · 하나님의 보호',
            badgeCls: 'bg-amber-200 text-amber-950',
            voiceKey: 'ep2h_p1_start',
            text: '하나님께서 아기 동생을 지켜 주시길 기도해요! 갈대밭에 들어가 [숙이기]를 하며 경비병을 피하고, 물길의 장애물을 치워 공주님의 물가까지 안전하게 인도해요.',
            btnText: '갈대상자 지켜보기 ▶',
            hideCancel: true,
            onConfirm: () => {
              hs.phase = 'p1_escort_basket';
              hs.p1BasketPaused = false;
              hs.p1ActiveActionKey = '';
              updateExodusHiddenHudUI();
              if (typeof showToast === 'function') showToast('🌿 갈대밭에서 [숙이기]로 숨으며 장애물 2곳을 치워 주세요!');
            }
          });
        };
        if (partBasketObj && partBasketObj.spotMarker) {
          updatePart1ActionSpotMarker(partBasketObj.spotMarker, now, true, basketReady);
        }
        if (partBasketObj && partBasketObj.label) {
          setWorldLabelActionState(
            partBasketObj.label,
            basketReady,
            '🧺 아기 모세의 갈대상자',
            'bg-amber-400 text-slate-950 border border-amber-700',
            '✨ 🧺 갈대상자 살펴보기 ▶',
            'bg-amber-300 text-slate-950 border-2 border-white',
            runBasketAction
          );
        }
        partSnags.forEach(sn => {
          if (sn.spotMarker) updatePart1ActionSpotMarker(sn.spotMarker, now, false, false);
          if (sn.label) hideWorldLabel(sn.label);
        });
        if (basketReady) {
          shownPrompt = true;
          nextActionKey = 'basket';
          showExodusActionBanner('✨ 아기 모세의 갈대상자', '🧺 갈대상자 살펴보기 ▶', { x: -2.4, z: 22.0 }, runBasketAction, 'amber');
        }
      } else if (hs.phase === 'p1_escort_basket') {
        if (partBasketObj && partBasketObj.spotMarker) {
          updatePart1ActionSpotMarker(partBasketObj.spotMarker, now, false, false);
        }
        if (partBasketObj && partBasketObj.label) {
          setWorldLabelActionState(
            partBasketObj.label,
            false,
            '🧺 아기 모세의 갈대상자',
            'bg-amber-400 text-slate-950 border border-amber-700',
            '🧺 아기 모세의 갈대상자',
            'bg-amber-400 text-slate-950 border border-amber-700',
            null
          );
        }
        // 갈대상자 천천히 하류 이동 (장애물에서 일시 정지)
        const blockingSnag = partSnags.find(s => !s.cleared && hs.p1BasketZ <= s.z + 2.2);
        if (!blockingSnag && hs.p1BasketZ > -24.0) {
          hs.p1BasketZ = Math.max(-24.0, hs.p1BasketZ - dt * 1.9);
          partBasketObj.z = hs.p1BasketZ;
          partBasketObj.mesh.position.z = hs.p1BasketZ;
        }
        partSnags.forEach(sn => {
          const ds = Math.hypot(playerPos.x - sn.x, playerPos.z - sn.z);
          const snagReady = !sn.cleared && !shownPrompt && (ds < 3.8);
          const runSnagAction = () => {
            sn.cleared = true;
            sn.mesh.visible = false;
            if (sn.spotMarker) updatePart1ActionSpotMarker(sn.spotMarker, now, false, false);
            if (sn.label) hideWorldLabel(sn.label);
            hs.p1ClearedSnags.add(sn.id);
            hs.p1ActiveActionKey = '';
            playSfx('rescue');
            spawnSparkleBurst(sn.x - 1.5, 0.5, sn.z, '#fde047', 10);
            if (typeof showToast === 'function') showToast(`✨ ${sn.name} 완료! 갈대상자가 다시 흘러가요!`);
            updateExodusHiddenHudUI();
          };
          if (sn.spotMarker) {
            updatePart1ActionSpotMarker(sn.spotMarker, now, !sn.cleared, snagReady);
          }
          if (sn.label && typeof updateWorldLabelPos === 'function') {
            setWorldLabelActionState(
              sn.label,
              snagReady,
              `${sn.icon} ${sn.shortName || sn.name}`,
              'bg-emerald-950/90 text-emerald-100 border border-emerald-400',
              `✨ ${sn.icon} ${sn.name} ▶`,
              'bg-emerald-400 text-slate-950 border-2 border-white',
              runSnagAction
            );
            _tmpSnagLabelVec.set((sn.x + (sn.bx !== undefined ? sn.bx : -2.4)) * 0.5, getPart1Height(sn.x, sn.z), sn.z);
            updateWorldLabelPos(sn.label, _tmpSnagLabelVec, !sn.cleared && ds < 26, 1.45, 8);
          }
          if (snagReady) {
            shownPrompt = true;
            nextActionKey = sn.id;
            showExodusActionBanner('🌊 물길이 막혀 있어요', `${sn.icon} ${sn.name} ▶`, { x: sn.x, z: sn.z }, runSnagAction, 'emerald');
          }
        });
        if (hs.p1BasketZ <= -23.9 && hs.p1ClearedSnags.size >= 2) {
          startPart1EndingCutscene();
          return;
        }
      } else {
        if (partBasketObj && partBasketObj.spotMarker) updatePart1ActionSpotMarker(partBasketObj.spotMarker, now, false, false);
        partSnags.forEach(sn => {
          if (sn.spotMarker) updatePart1ActionSpotMarker(sn.spotMarker, now, false, false);
        });
      }
      if (nextActionKey && nextActionKey !== hs.p1ActiveActionKey) {
        playSfx('switch');
      }
      hs.p1ActiveActionKey = nextActionKey;
    }

    // ==================== PART 2 UPDATE ====================
    else if (hs.activePart === 2) {
      // 화로 불꽃 흔들림
      partNightTorches.forEach(t => {
        const s = t.baseScale + Math.sin(now * 0.011 + t.phase) * 0.16;
        if (t.flame) t.flame.scale.set(0.92 + Math.cos(now * 0.009 + t.phase) * 0.1, s, 0.92);
        if (t.light && hs.p2NightMode) t.light.intensity = 1.7 + Math.sin(now * 0.008 + t.phase) * 0.35;
      });

      const dialogOpen = (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);

      if (!hs.p2NightMode) {
        if (hs.p2CrouchBlend > 0) {
          hs.p2CrouchBlend = 0;
          if (typeof playerLimbs !== 'undefined' && playerLimbs) {
            resetNaturalMosesBend(typeof playerGroup !== 'undefined' ? playerGroup : null, playerLimbs);
          }
        }
        updateBushTimerUI(false);
        // 낮: 벽돌을 나르는 히브리 백성 & 감독관 순찰 애니메이션
        partWorkers.forEach(w => {
          const applyBrickCarryPose = () => {
            const u = w.mesh && w.mesh.userData;
            if (!u || w.kind !== 'brick_worker') return;
            if (u.lArm) { u.lArm.rotation.x = -0.82; u.lArm.rotation.z = -0.14; }
            if (u.rArm) { u.rArm.rotation.x = -0.82; u.rArm.rotation.z = 0.14; }
            if (u.lElbow) u.lElbow.rotation.x = -0.58;
            if (u.rElbow) u.rElbow.rotation.x = -0.58;
          };
          if (w.pauseTimer > 0) {
            w.pauseTimer -= dt;
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(w.mesh, { isMoving: false, speed: 0 }, dt);
            }
            if (w.kind === 'overseer' && w.mesh && w.mesh.userData) {
              const ou = w.mesh.userData;
              if (ou.rArm) ou.rArm.rotation.x = -1.1 + Math.sin(now * 0.012 + w.phase) * 0.35;
              if (ou.head) ou.head.rotation.y = Math.sin(now * 0.01 + w.phase) * 0.22;
            }
            applyBrickCarryPose();
            return;
          }
          const tx = w.goingToB ? w.bx : w.ax;
          const tz = w.goingToB ? w.bz : w.az;
          const dx = tx - w.x;
          const dz = tz - w.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.35) {
            const step = Math.min(dist, w.speed * dt);
            w.x += (dx / dist) * step;
            w.z += (dz / dist) * step;
            w.mesh.position.set(w.x, getPart2Height(w.x, w.z), w.z);
            w.mesh.rotation.set(0, lerpAngleLocal(w.mesh.rotation.y, Math.atan2(dx, dz), dt * 6), 0);
            const tp = w.mesh.userData && w.mesh.userData.torsoPivot;
            if (tp && w.kind === 'brick_worker') tp.rotation.x = 0.18 + Math.sin(now * 0.006 + w.phase) * 0.04;
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(w.mesh, { isMoving: true, speed: w.speed }, dt);
            }
            applyBrickCarryPose();
          } else {
            w.goingToB = !w.goingToB;
            w.pauseTimer = w.kind === 'brick_worker' ? 0.9 : 0.6;
            applyBrickCarryPose();
          }
        });

        // 성문 밖 감독관 혼내는 모션 & 히브리 백성 위축 반응
        if (partOverseerObj && partOverseerObj.mesh && partOverseerObj.mesh.userData) {
          const ou = partOverseerObj.mesh.userData;
          const sc = now * 0.0052;
          const swing = Math.sin(sc * 2.2);
          if (ou.torsoPivot) {
            ou.torsoPivot.rotation.x = 0.16 + Math.max(0, swing) * 0.12;
            ou.torsoPivot.rotation.y = Math.sin(sc * 1.1) * 0.14;
          }
          if (ou.head) {
            ou.head.rotation.x = 0.08 + Math.max(0, swing) * 0.10;
            ou.head.rotation.y = Math.sin(sc * 2.0) * 0.18;
          }
          if (ou.rArm) { ou.rArm.rotation.x = -1.22 + swing * 0.62; ou.rArm.rotation.z = 0.18; }
          if (ou.rElbow) ou.rElbow.rotation.x = -0.34 - swing * 0.26;
          if (ou.lArm) { ou.lArm.rotation.x = -0.52 + Math.cos(sc * 1.8) * 0.20; ou.lArm.rotation.z = -0.22; }
          if (ou.lElbow) ou.lElbow.rotation.x = -0.72;
        }
        if (partHebrewVictimObj && partHebrewVictimObj.mesh && partHebrewVictimObj.mesh.userData) {
          const vu = partHebrewVictimObj.mesh.userData;
          const flinch = Math.max(0, Math.sin(now * 0.0052 * 2.2));
          if (vu.torsoPivot) vu.torsoPivot.rotation.x = 0.32 + flinch * 0.08;
          if (vu.head) { vu.head.rotation.x = 0.20 + flinch * 0.08; vu.head.rotation.y = -0.15; }
          if (vu.lArm) { vu.lArm.rotation.x = -0.76 - flinch * 0.12; vu.lArm.rotation.z = -0.18; }
          if (vu.rArm) { vu.rArm.rotation.x = -0.76 - flinch * 0.12; vu.rArm.rotation.z = 0.18; }
          if (vu.lElbow) vu.lElbow.rotation.x = -0.84;
          if (vu.rElbow) vu.rElbow.rotation.x = -0.84;
        }

        partNpcs.forEach(n => {
          if (n.label && typeof updateWorldLabelPos === 'function') {
            const dn = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
            updateWorldLabelPos(n.label, n.mesh.position, dn < 24 && hs.phase === 'p2_explore_palace', 2.45, 8);
          }
          if (n.kind === 'palace' && hs.phase === 'p2_explore_palace' && !shownPrompt && Math.hypot(playerPos.x - n.x, playerPos.z - n.z) < 3.6) {
            shownPrompt = true;
            showContextActionButton('💬 이야기 나누기', { x: n.x, z: n.z }, () => {
              n.talked = true;
              hs.p2TalkedNpcIds.add(n.id);
              openExodusDialogWithVoice({
                speaker: n.dialogTitle,
                profileKey: 'palace_npc',
                category: 'story',
                badgeLabel: '출애굽기 2:10~11 · 이집트 대왕궁',
                badgeCls: 'bg-sky-200 text-sky-950',
                text: n.dialogText,
                btnText: '고마워요 ▶',
                hideCancel: true,
                onConfirm: () => updateExodusHiddenHudUI()
              });
            }, 'bg-sky-400');
          }
        });

        if (hs.phase === 'p2_balcony_overlook') {
          const openOverlook = () => {
            if (hs.p2BalconyLooked) return;
            hs.p2BalconyLooked = true;
            openExodusDialogWithVoice({
              speaker: '🧔🏻 왕자 모세',
              profileKey: 'moses_prince',
              category: 'story',
              badgeLabel: '출애굽기 2:11 · 왕궁 발코니에서',
              badgeCls: 'bg-amber-200 text-amber-950',
              text: '이집트 왕궁은 이렇게 크고 화려한데… 저 아래에서 무거운 흙벽돌을 나르는 사람들은 내 동족 히브리 백성이잖아. 1층으로 내려가 직접 가까이에서 봐야겠어.',
              btnText: '동쪽 계단으로 내려가기 ▶',
              hideCancel: true,
              onConfirm: () => {
                hs.phase = 'p2_descend_palace';
                updateExodusHiddenHudUI();
              }
            });
          };
          if (playerPos.y < 2.4) {
            hs.p2BalconyLooked = true;
            hs.phase = 'p2_explore_palace';
            updateExodusHiddenHudUI();
          } else if (!dialogOpen && !window.exodusHiddenCutsceneActive && !hs.p2BalconyLooked) {
            shownPrompt = true;
            showContextActionButton('👀 아래 노역장 내려다보기', { x: 0, z: -16.8 }, openOverlook, 'bg-amber-400');
          }
        } else if (hs.phase === 'p2_descend_palace') {
          if (playerPos.y <= 1.2) {
            hs.phase = 'p2_explore_palace';
            updateExodusHiddenHudUI();
          }
        } else if (hs.phase === 'p2_explore_palace' && playerPos.z > 24.5) {
          hs.phase = 'p2_witness_hebrews';
          updateExodusHiddenHudUI();
        }

        if (partHebrewVictimObj && partHebrewVictimObj.label && typeof updateWorldLabelPos === 'function') {
          const dh = Math.hypot(playerPos.x - partHebrewVictimObj.x, playerPos.z - partHebrewVictimObj.z);
          updateWorldLabelPos(partHebrewVictimObj.label, partHebrewVictimObj.mesh.position, dh < 28 && hs.phase === 'p2_witness_hebrews', 2.5, 8);
        }
        if (hs.phase === 'p2_witness_hebrews' && partHebrewVictimObj && Math.hypot(playerPos.x - partHebrewVictimObj.x, playerPos.z - partHebrewVictimObj.z) < 5.0) {
          shownPrompt = true;
          showContextActionButton('💭 지켜보며 고민하기', { x: partHebrewVictimObj.x, z: partHebrewVictimObj.z }, () => {
            openExodusDialogWithVoice({
              speaker: '🧔🏻 왕자 모세',
              profileKey: 'moses_prince',
              category: 'story',
              badgeLabel: '출애굽기 2:11 · 마음의 선택',
              badgeCls: 'bg-amber-200 text-amber-950',
              voiceKey: 'ep2h_p2_choice',
              text: '화려한 왕궁으로 돌아가 편히 지낼 수도 있지만, 내 동족 히브리 백성들이 너무 고통받고 있어… 어떻게 해야 할까?',
              btnText: '🤝 동족 곁으로 다가가기',
              replayText: '🏛️ 왕궁의 삶이 두려워 망설이기',
              hideCancel: true,
              onConfirm: () => startPart2IncidentCutscene(),
              onReplay: () => {
                openExodusDialogWithVoice({
                  speaker: '🧔🏻 왕자 모세',
                  profileKey: 'moses_prince',
                  category: 'story',
                  badgeLabel: '출애굽기 2:11 · 용기 있는 발걸음',
                  badgeCls: 'bg-amber-200 text-amber-950',
                  text: '마음이 무겁지만… 고통받는 형제들을 외면할 수 없어. 용기를 내어 다가가 보자!',
                  btnText: '다가가기 ▶',
                  hideCancel: true,
                  onConfirm: () => startPart2IncidentCutscene()
                });
              }
            });
          }, 'bg-amber-400');
        }
      }

      if (partEscapeArchLabel && typeof updateWorldLabelPos === 'function') {
        _tmpArchVec.set(partEscapeArchPos.x, getPart2Height(partEscapeArchPos.x, partEscapeArchPos.z), partEscapeArchPos.z);
        updateWorldLabelPos(partEscapeArchLabel, _tmpArchVec, hs.phase === 'p2_night_escape', 8.2, 12);
      }

      if (hs.phase === 'p2_night_escape') {
        if (hs.p2SpotCooldown > 0) hs.p2SpotCooldown -= dt;

        // 중간 체크포인트 (파일론 정문 통과 시점)
        if (!hs.p2NightCheckpointReached && playerPos.z >= 25.0) {
          hs.p2NightCheckpointReached = true;
          playSfx('rescue');
          spawnSparkleBurst(playerPos.x, playerPos.y + 1.1, playerPos.z, '#34d399', 12);
          if (typeof showToast === 'function') showToast('🚩 파일론 성문 통과! 여기서부터 체크포인트가 저장되었어요.');
          updateExodusHiddenHudUI();
          if (typeof updateStageHUD === 'function') updateStageHUD();
        }

        // 수풀 은신 타이머 (최대 4.5초, 소진 시 2.5초 쿨다운)
        let inBush = null;
        for (let bi = 0; bi < partBushes.length; bi++) {
          const b = partBushes[bi];
          if (b.cooldownTimer > 0) b.cooldownTimer = Math.max(0, b.cooldownTimer - dt);
          const d = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
          if (!inBush && d < b.r) inBush = b;
          if (b.ringMat) {
            if (b.cooldownTimer > 0) { b.ringMat.color.setHex(0xf43f5e); b.ringMat.opacity = 0.42; }
            else if (inBush === b) { b.ringMat.color.setHex(0xfef08a); b.ringMat.opacity = 0.85; }
            else { b.ringMat.color.setHex(0x34d399); b.ringMat.opacity = 0.50; }
          }
          const wantTranslucent = (inBush === b);
          if (b._isTranslucent !== wantTranslucent && Array.isArray(b.foliageMats)) {
            b._isTranslucent = wantTranslucent;
            for (let mi = 0; mi < b.foliageMats.length; mi++) {
              const fm = b.foliageMats[mi];
              fm.transparent = wantTranslucent;
              fm.opacity = wantTranslucent ? 0.56 : 1.0;
              fm.depthWrite = !wantTranslucent;
              fm.needsUpdate = true;
            }
          }
        }

        const prevHid = hs.p2HiddenInBush;
        if (inBush) {
          if (inBush.cooldownTimer > 0) {
            hs.p2HiddenInBush = false;
            hs.p2ActiveBushId = null;
            updateBushTimerUI(true, inBush.cooldownTimer, P2_BUSH_COOLDOWN_SEC, false, '다른 수풀로 이동하거나 잠시 기다려 주세요!');
          } else {
            if (hs.p2ActiveBushId !== inBush.id) {
              hs.p2ActiveBushId = inBush.id;
              hs.p2BushHideRemaining = P2_BUSH_HIDE_MAX_SEC;
            }
            hs.p2BushHideRemaining = Math.max(0, hs.p2BushHideRemaining - dt);
            if (hs.p2BushHideRemaining <= 0) {
              inBush.cooldownTimer = P2_BUSH_COOLDOWN_SEC;
              hs.p2HiddenInBush = false;
              hs.p2ActiveBushId = null;
              playSfx('switch');
              if (typeof showToast === 'function') showToast('⚠️ 수풀이 흔들려 은신이 풀렸어요! 지금 빠져나가세요!');
              updateBushTimerUI(true, inBush.cooldownTimer, P2_BUSH_COOLDOWN_SEC, false, '다른 수풀로 이동해 다시 숨으세요!');
            } else {
              hs.p2HiddenInBush = true;
              // 주변 15m 이내 경비병 시선이 모세를 비켜나 있으면 출발 권장 표시
              let watched = false;
              for (let gi = 0; gi < partGuards.length; gi++) {
                const g = partGuards[gi];
                const gdx = playerPos.x - g.x;
                const gdz = playerPos.z - g.z;
                const gd = Math.hypot(gdx, gdz);
                if (gd < 15.0) {
                  const diff = Math.abs(normalizeAngleRad(Math.atan2(gdx, gdz) - g.yaw));
                  if (diff < 0.95 && !isSightBlocked2D(g.x, g.z, playerPos.x, playerPos.z, partSightBlockers)) {
                    watched = true;
                    break;
                  }
                }
              }
              updateBushTimerUI(true, hs.p2BushHideRemaining, P2_BUSH_HIDE_MAX_SEC, !watched, '');
            }
          }
        } else {
          if (hs.p2ActiveBushId) {
            const oldB = partBushes.find(b => b.id === hs.p2ActiveBushId);
            if (oldB && oldB.cooldownTimer <= 0 && hs.p2BushHideRemaining < 2.2) {
              oldB.cooldownTimer = 1.5;
            }
          }
          hs.p2HiddenInBush = false;
          hs.p2ActiveBushId = null;
          hs.p2BushHideRemaining = P2_BUSH_HIDE_MAX_SEC;
          updateBushTimerUI(false);
        }

        // 왕궁 안쪽 기둥 엄폐 상태 HUD 표시 (다른 경비병의 시야가 뚫려 있으면 엄폐 표시 해제!)
        const prevShield = hs.p2ShieldedByPillar;
        let anyBlocked = false;
        let anyClearSight = false;
        if (!hs.p2HiddenInBush && playerPos.z < -18.0) {
          for (let gi = 0; gi < partGuards.length; gi++) {
            const g = partGuards[gi];
            const gd = Math.hypot(playerPos.x - g.x, playerPos.z - g.z);
            const blocked = isSightBlocked2D(g.x, g.z, playerPos.x, playerPos.z, partSightBlockers);
            if (gd < g.sightRange + 2.5 && blocked) anyBlocked = true;
            if (gd < g.sightRange && !blocked) anyClearSight = true;
          }
        }
        hs.p2ShieldedByPillar = anyBlocked && !anyClearSight;
        if (prevHid !== hs.p2HiddenInBush || prevShield !== hs.p2ShieldedByPillar) {
          updateExodusHiddenHudUI();
        }

        // 밤의 경비병 17명(순찰형 + 코너 회전 보초형) 이동 & 시야 차폐 부채꼴 & 발각 판정
        for (let i = 0; i < partGuards.length; i++) {
          const g = partGuards[i];
          if (g.kind === 'sentry') {
            g.yaw = g.baseYaw + Math.sin(now * 0.001 * g.sweepSpeed + (g.phase || 0)) * g.sweepAmp;
            g.mesh.rotation.set(0, g.yaw, 0);
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(g.mesh, { isMoving: false, speed: 0 }, dt);
            }
          } else if (g.pauseTimer > 0) {
            g.pauseTimer -= dt;
            if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(g.mesh, { isMoving: false, speed: 0 }, dt);
            }
          } else {
            const tgt = g.wp[g.wpIdx];
            const dx = tgt[0] - g.x;
            const dz = tgt[1] - g.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.3) {
              const step = Math.min(dist, g.speed * dt);
              g.x += (dx / dist) * step;
              g.z += (dz / dist) * step;
              g.yaw = lerpAngleLocal(g.yaw, Math.atan2(dx, dz), dt * 6);
              g.mesh.position.set(g.x, getPart2Height(g.x, g.z), g.z);
              g.mesh.rotation.set(0, g.yaw, 0);
              if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
                window.applyMiracleNpcLimbAnimation(g.mesh, { isMoving: true, speed: g.speed }, dt);
              }
            } else {
              g.wpIdx = (g.wpIdx + 1) % g.wp.length;
              g.pauseTimer = g.pauseSec || 0.3;
            }
          }
          if (g.visionCone && Math.abs(g.z - playerPos.z) < 44) {
            updateTerrainVisionCone(g.visionCone, g.x, g.z, g.yaw, getPart2VisionOverlayY, partSightBlockers);
          }
          if (!hs.p2HiddenInBush && !dialogOpen && !hs.p2CaughtResetting && hs.p2SpotCooldown <= 0 && playerPos.y < 3.0) {
            const px = playerPos.x - g.x;
            const pz = playerPos.z - g.z;
            const pd = Math.hypot(px, pz);
            const inSight = pd < 1.35 || (pd < g.sightRange && Math.abs(normalizeAngleRad(Math.atan2(px, pz) - g.yaw)) < g.sightHalfAngle);
            if (inSight && !isSightBlocked2D(g.x, g.z, playerPos.x, playerPos.z, partSightBlockers)) {
              triggerPart2NightCaughtRestart(g);
              return;
            }
          }
        }

        // 도망자 모세 자연스러운 다관절 웅크린 잠입 자세 (포즈 적용은 onAfterCharacterAnim에서 수행)
        const targetCrouch = hs.p2HiddenInBush ? 1.0 : (hs.p2ShieldedByPillar ? 0.92 : 0.80);
        hs.p2CrouchBlend = THREE.MathUtils.lerp(hs.p2CrouchBlend || 0, targetCrouch, Math.min(1, dt * 9));

        if (playerPos.z >= P2_ESCAPE_ARCH_Z - 1.8) {
          updateBushTimerUI(false);
          playSfx('clear');
          transitionToPartWithCard(
            3,
            '🐑',
            'PART 3 · 오랜 시간이 흘러… 미디안 광야',
            '미디안 광야에서 양을 치며 보낸 40년… 하나님은 그 시간에도 모세를 준비시키고 계셨어요',
            buildPart3MidianHoreb
          );
          return;
        }
      }
    }

    // ==================== PART 3 UPDATE ====================
    else if (hs.activePart === 3) {
      updateBurningBushVisuals(dt, now);

      // 떨기나무 접근에 따라 광야 BGM을 부드럽게 페이드아웃!
      const dBush = Math.hypot(playerPos.x - BUSH_POS.x, playerPos.z - BUSH_POS.z);
      if (hs.phase === 'p3_approach_bush') {
        hs.bgmVolumeScale = smoothstep(10.0, 32.0, dBush);
      } else if (hs.phase === 'p3_herd_sheep') {
        hs.bgmVolumeScale = 1.0;
      } else if (hs.phase === 'free_explore') {
        hs.bgmVolumeScale = 0.45;
      }

      if (partBurningBush && partBurningBush.label && typeof updateWorldLabelPos === 'function') {
        updateWorldLabelPos(partBurningBush.label, partBurningBush.mesh.position, dBush < 40 && hs.phase !== 'p3_herd_sheep', 3.9, 10);
      }

      // 양 떼 따라오기 / 길 잃은 양 찾기
      partSheep.forEach((sh, idx) => {
        if (sh.label && typeof updateWorldLabelPos === 'function') {
          const ds = Math.hypot(playerPos.x - sh.x, playerPos.z - sh.z);
          updateWorldLabelPos(sh.label, sh.mesh.position, sh.lost && !sh.found && ds < 28, 1.5, 8);
        }
        if (sh.lost && !sh.found) {
          const ds = Math.hypot(playerPos.x - sh.x, playerPos.z - sh.z);
          if (ds < 3.4) {
            sh.found = true;
            if (sh.label) hideWorldLabel(sh.label);
            hs.p3FoundSheepCount++;
            playSfx('rescue');
            spawnSparkleBurst(sh.x, getPart3Height(sh.x, sh.z) + 0.9, sh.z, '#fef08a', 8);
            if (typeof showToast === 'function') showToast(`🐑 길 잃은 양을 찾았어요! (${hs.p3FoundSheepCount}/2)`);
            updateExodusHiddenHudUI();
          }
        } else if (!sh.settled && hs.phase === 'p3_herd_sheep') {
          const followDist = 2.6 + (idx % 3) * 1.1;
          const ox = playerPos.x + Math.cos(idx * 1.4) * followDist;
          const oz = playerPos.z + Math.sin(idx * 1.4) * followDist + 1.8;
          const dx = ox - sh.x;
          const dz = oz - sh.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.2) {
            const sp = Math.min(d, 4.9 * dt);
            sh.x += (dx / d) * sp;
            sh.z += (dz / d) * sp;
            sh.mesh.rotation.set(0, lerpAngleLocal(sh.mesh.rotation.y, Math.atan2(dx, dz), dt * 6), 0);
            sh.mesh.position.set(sh.x, getPart3Height(sh.x, sh.z) + Math.abs(Math.sin(now * 0.01 + sh.phase)) * 0.08, sh.z);
          } else {
            sh.mesh.position.y = getPart3Height(sh.x, sh.z);
          }
        } else {
          sh.mesh.position.y = getPart3Height(sh.x, sh.z) + Math.sin(now * 0.002 + sh.phase) * 0.02;
        }
      });

      if (hs.phase === 'p3_herd_sheep' && hs.p3FoundSheepCount >= 2 && playerPos.z <= -6.0) {
        hs.phase = 'p3_approach_bush';
        partSheep.forEach(sh => { sh.settled = true; });
        playSfx('dove');
        if (typeof showToast === 'function') showToast('🔥 저기 산기슭 위 떨기나무에 불이 붙었는데 타지 않아요! 가까이 다가가 보세요.');
        updateExodusHiddenHudUI();
      }

      if (hs.phase === 'p3_approach_bush' && dBush < 8.5) {
        shownPrompt = true;
        showContextActionButton('🔥 불타는 떨기나무 바라보기', BUSH_POS, () => startPart3BurningBushCutscene(), 'bg-amber-400');
        if (dBush < 6.4) {
          startPart3BurningBushCutscene();
          return;
        }
      }

      if (hs.phase === 'free_explore' && dBush < 6.2) {
        shownPrompt = true;
        showContextActionButton('✨ 부르심의 말씀 다시 보기', BUSH_POS, () => openExodusHiddenEndingModal(), 'bg-amber-400');
      }
    }

    if (!shownPrompt) hideContextActionButton();
    updateNavigatorArrow(getActiveObjective());
  }

  // -----------------------------------------------------------------------
  // 11. 상황별 OGG/MP3 배경음 (기기별 자동 분기 · 크로스페이드 · 음성 덕킹 · 광야 페이드아웃) + Web Audio 자동 폴백
  // -----------------------------------------------------------------------
  const EXODUS_HIDDEN_BGM_TRACKS = {
    nile:       { basePath: 'assets/music/exodus_hidden_01_nile_cradle',       maxVol: 0.48 },
    palace:     { basePath: 'assets/music/exodus_hidden_02_palace_royal',      maxVol: 0.48 },
    chase:      { basePath: 'assets/music/exodus_hidden_03_night_escape',      maxVol: 0.46 },
    wilderness: { basePath: 'assets/music/exodus_hidden_04_midian_wilderness', maxVol: 0.48 },
    holy:       { basePath: 'assets/music/exodus_hidden_05_burning_bush',      maxVol: 0.50 }
  };

  const _exBgm = {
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

  function getDesiredExodusHiddenBgmKey() {
    if (!hs) return 'nile';
    if (hs.activePart === 2) {
      if (hs.phase === 'p2_night_escape' || (hs.phase === 'p2_incident_cutscene' && (hs.p2ShadowSceneIdx || 0) >= 3)) {
        return 'chase';
      }
      return 'palace';
    }
    if (hs.activePart === 3) {
      if (hs.phase === 'p3_burning_bush_cutscene' || hs.phase === 'free_explore') {
        return 'holy';
      }
      return 'wilderness';
    }
    return 'nile';
  }

  function getTrackEffectiveMaxVol(key) {
    const spec = EXODUS_HIDDEN_BGM_TRACKS[key];
    if (!spec) return 0.48;
    let proxScale = 1.0;
    if (key === 'wilderness' && hs && hs.phase === 'p3_approach_bush') {
      proxScale = Math.max(0, Math.min(1, hs.bgmVolumeScale));
    }
    return spec.maxVol * proxScale * _exBgm.duckScale;
  }

  function isExodusHiddenVoicePlaying() {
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

  function canPlayExodusHiddenMp3Bgm() {
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (window.__isBuildingOpeningPreview) return false;
    if (typeof currentEpisode !== 'undefined' && currentEpisode !== 'exodus_hidden') return false;
    if (typeof isMenuBgmActive !== 'undefined' && isMenuBgmActive) return false;
    if (typeof bgmEnabled !== 'undefined' && !bgmEnabled) return false;
    const endModal = document.getElementById('exodus-hidden-ending-modal');
    const endVisible = Boolean(endModal && !endModal.classList.contains('hidden'));
    if (typeof isPlaying !== 'undefined' && !isPlaying && !window.exodusHiddenCutsceneActive && !endVisible) return false;
    return true;
  }

  function getOrCreateExodusHiddenBgmAudio(key) {
    if (_exBgm.audios[key]) return _exBgm.audios[key];
    const spec = EXODUS_HIDDEN_BGM_TRACKS[key];
    if (!spec) return null;
    const candidates = typeof window.pickOptimalBgmSources === 'function'
      ? window.pickOptimalBgmSources(spec.basePath)
      : [spec.basePath + '.ogg', spec.basePath + '.mp3'];
    _exBgm.candidates[key] = candidates;
    _exBgm.candidateIdx[key] = 0;
    const aud = new Audio(candidates[0]);
    aud.loop = true;
    aud.preload = 'auto';
    aud.volume = 0;
    aud.addEventListener('error', () => {
      const list = _exBgm.candidates[key] || [];
      const nextIdx = (_exBgm.candidateIdx[key] || 0) + 1;
      if (nextIdx < list.length) {
        _exBgm.candidateIdx[key] = nextIdx;
        aud.src = list[nextIdx];
        if (_exBgm.activeKey === key && canPlayExodusHiddenMp3Bgm() && !_exBgm.bgPaused) {
          try {
            const p = aud.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_) {}
        }
        return;
      }
      _exBgm.failedKeys.add(key);
      if (_exBgm.activeKey === key) _exBgm.activeKey = null;
      if (typeof scheduleNextBgmBeat === 'function' && canPlayExodusHiddenMp3Bgm() && !bgmTimeout) {
        scheduleNextBgmBeat();
      }
    });
    _exBgm.audios[key] = aud;
    return aud;
  }

  function bindExodusHiddenBgmUnlock() {
    if (_exBgm.unlockBound || typeof window === 'undefined') return;
    _exBgm.unlockBound = true;
    const onUnlock = () => {
      if (canPlayExodusHiddenMp3Bgm()) syncExodusHiddenMp3Bgm();
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('touchstart', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
  }

  function clearExodusHiddenBgmFade() {
    if (_exBgm.fadeTimer) {
      clearInterval(_exBgm.fadeTimer);
      _exBgm.fadeTimer = null;
    }
  }

  function stopExodusHiddenBgmAudio(resetTime = false) {
    clearExodusHiddenBgmFade();
    _exBgm.bgPaused = false;
    Object.keys(_exBgm.audios).forEach(k => {
      const a = _exBgm.audios[k];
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
      _exBgm.activeKey = null;
    }
  }
  window.stopExodusHiddenBgmAudio = stopExodusHiddenBgmAudio;
  window.pauseExodusHiddenBgmForBackground = function () {
    let wasPlaying = false;
    clearExodusHiddenBgmFade();
    Object.keys(_exBgm.audios).forEach(k => {
      const a = _exBgm.audios[k];
      if (a && !a.paused) {
        wasPlaying = true;
        try { a.pause(); } catch (e) {}
      }
    });
    if (wasPlaying || (canPlayExodusHiddenMp3Bgm() && _exBgm.activeKey)) {
      _exBgm.bgPaused = true;
    }
  };
  window.resumeExodusHiddenBgmFromBackground = function () {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!_exBgm.bgPaused) return;
    _exBgm.bgPaused = false;
    if (canPlayExodusHiddenMp3Bgm()) {
      syncExodusHiddenMp3Bgm();
    }
  };

  function syncExodusHiddenMp3Bgm() {
    bindExodusHiddenBgmUnlock();
    if (!canPlayExodusHiddenMp3Bgm()) {
      if (_exBgm.activeKey || Object.keys(_exBgm.audios).length > 0) {
        stopExodusHiddenBgmAudio(false);
      }
      return false;
    }
    if (typeof window.stopMenuAdventureBgmAudio === 'function') {
      window.stopMenuAdventureBgmAudio(true);
    }

    const targetKey = getDesiredExodusHiddenBgmKey();
    if (_exBgm.failedKeys.has(targetKey)) return false;
    const targetAudio = getOrCreateExodusHiddenBgmAudio(targetKey);
    if (!targetAudio) return false;

    const wantDuck = isExodusHiddenVoicePlaying() ? 0.40 : 1.0;
    _exBgm.duckScale += (wantDuck - _exBgm.duckScale) * 0.25;

    if (_exBgm.activeKey === targetKey && !targetAudio.paused) {
      if (!_exBgm.fadeTimer) {
        targetAudio.volume = Math.max(0, Math.min(1, getTrackEffectiveMaxVol(targetKey)));
      }
      return true;
    }

    _exBgm.activeKey = targetKey;
    clearExodusHiddenBgmFade();

    const startVols = {};
    Object.keys(_exBgm.audios).forEach(k => {
      const a = _exBgm.audios[k];
      if (a) startVols[k] = a.volume || 0;
    });

    if (targetAudio.paused) {
      targetAudio.volume = Math.min(startVols[targetKey] || 0, getTrackEffectiveMaxVol(targetKey));
      targetAudio.play().catch(() => {});
    }

    const FADE_MS = (targetKey === 'chase') ? 800 : 1800;
    const STEP_MS = 50;
    const TOTAL_STEPS = Math.round(FADE_MS / STEP_MS);
    let step = 0;

    _exBgm.fadeTimer = setInterval(() => {
      if (!canPlayExodusHiddenMp3Bgm()) {
        stopExodusHiddenBgmAudio(false);
        return;
      }
      step++;
      const t = Math.min(1, step / TOTAL_STEPS);
      const duckNow = isExodusHiddenVoicePlaying() ? 0.40 : 1.0;
      _exBgm.duckScale += (duckNow - _exBgm.duckScale) * 0.28;

      Object.keys(_exBgm.audios).forEach(k => {
        const a = _exBgm.audios[k];
        if (!a) return;
        if (k === targetKey) {
          const goalVol = getTrackEffectiveMaxVol(k);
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

      if (t >= 1) clearExodusHiddenBgmFade();
    }, STEP_MS);

    return true;
  }

  function syncExodusHiddenMp3BgmThrottled(now) {
    const t = Number(now) || performance.now();
    if (t - (_exBgm.lastSyncMs || 0) < 160) return;
    _exBgm.lastSyncMs = t;
    syncExodusHiddenMp3Bgm();
  }

  const BGM_P1_NILE = [0, 4, 7, 9, 12, 9, 7, 4, 2, 4, 7, 9, 7, 4, 2, 0];
  const BGM_P2_PALACE = [0, 1, 4, 5, 7, 8, 7, 5, 4, 1, 0, -1, 0, 4, 7, 4];
  const BGM_P2_CHASE = [0, 3, 7, 8, 7, 3, 7, 12, 10, 8, 7, 5, 7, 3, 1, 0];
  const BGM_P3_WILDERNESS = [0, 7, 9, 7, 5, 4, 2, 0, 0, 5, 7, 12, 9, 7, 5, 2];
  const BGM_HOLY_GROUND = [0, 7, 12, 16, 12, 7, 0, 7];

  function scheduleExodusHiddenBgmBeat(ctx, step, _st, _mode, playing, _timeRem, toFreq) {
    if (syncExodusHiddenMp3Bgm()) return 700;
    if (!ctx || !hs || (!playing && !window.exodusHiddenCutsceneActive)) return 420;
    let notes = BGM_P1_NILE;
    let rootMidi = 64;
    let stepMs = 420;
    let vol = 0.032;
    let wave = 'triangle';

    if (hs.activePart === 2) {
      if (hs.phase === 'p2_night_escape') {
        notes = BGM_P2_CHASE; rootMidi = 55; stepMs = 265; vol = 0.036; wave = 'triangle';
      } else {
        notes = BGM_P2_PALACE; rootMidi = 57; stepMs = 390; vol = 0.034; wave = 'triangle';
      }
    } else if (hs.activePart === 3) {
      if (hs.phase === 'p3_burning_bush_cutscene') {
        notes = BGM_HOLY_GROUND; rootMidi = 60; stepMs = 680; vol = 0.020; wave = 'sine';
      } else {
        notes = BGM_P3_WILDERNESS; rootMidi = 62; stepMs = 460;
        vol = 0.030 * Math.max(0, Math.min(1, hs.bgmVolumeScale));
        wave = 'sine';
      }
    }

    if (vol <= 0.001) return stepMs;
    const idx = step % notes.length;
    const nowT = ctx.currentTime;
    const dur = (stepMs / 1000) * 1.4;
    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(toFreq(rootMidi + notes[idx]), nowT);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(wave === 'sawtooth' ? 1200 : 1800, nowT);
    g.gain.setValueAtTime(0.0005, nowT);
    g.gain.linearRampToValueAtTime(vol, nowT + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0005, nowT + dur);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(ctx.destination);
    osc.start(nowT);
    osc.stop(nowT + dur + 0.04);
    return stepMs;
  }

  function applyExodusHiddenPostAnimPose(_dt, now) {
    if (!hs || window.exodusHiddenCutsceneActive || typeof playerLimbs === 'undefined' || !playerLimbs) return;
    const heroRoot = (typeof playerGroup !== 'undefined') ? playerGroup : null;
    if (hs.activePart === 1) {
      if (hs.p1CrouchBlend > 0.01) {
        applyNaturalMosesBend(heroRoot, playerLimbs, hs.p1CrouchBlend, {
          mode: 'crouch',
          lookAround: Boolean(hs.p1HiddenInReeds),
          now
        });
      } else if (playerLimbs.hipPivot && Math.abs(playerLimbs.hipPivot.rotation.x) > 0.001) {
        resetNaturalMosesBend(heroRoot, playerLimbs);
      }
    } else if (hs.activePart === 2) {
      if (hs.p2NightMode && hs.phase === 'p2_night_escape' && hs.p2CrouchBlend > 0.01) {
        applyNaturalMosesBend(heroRoot, playerLimbs, hs.p2CrouchBlend, {
          mode: 'crouch',
          lookAround: Boolean(hs.p2HiddenInBush || hs.p2ShieldedByPillar),
          now
        });
      } else if (playerLimbs.hipPivot && Math.abs(playerLimbs.hipPivot.rotation.x) > 0.001) {
        resetNaturalMosesBend(heroRoot, playerLimbs);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 12. 초기화 · 정리 · 플러그인 등록
  // -----------------------------------------------------------------------
  function createInitialState() {
    return {
      activePart: 1,
      activeRole: 'miriam',
      phase: 'p1_find_basket',
      bgmVolumeScale: 1.0,
      beaconTimer: 0,
      cutsceneTimer: 0,
      isBarefoot: false,
      endedRecorded: false,
      p1ClearedSnags: new Set(),
      p1BasketZ: P1_BASKET_START_Z,
      p1BasketPaused: true,
      p1HiddenInReeds: false,
      p1InReedZone: false,
      p1Crouching: false,
      p1CrouchBlend: 0,
      p1SafeSpot: { x: P1_START_POS.x, z: P1_START_POS.z },
      p1SpotCooldown: 0,
      p1ActiveActionKey: '',
      p1CaughtResetting: false,
      p1CutsceneStep: 0,
      p1CutsceneTimer: 0,
      p1BasketStartPos: { x: -2.4, y: -0.04, z: -24.0 },
      p2TalkedNpcIds: new Set(),
      p2NightMode: false,
      p2NightCheckpointReached: false,
      p2CaughtResetting: false,
      p2SpotCooldown: 0,
      p2HiddenInBush: false,
      p2ActiveBushId: null,
      p2BushHideRemaining: P2_BUSH_HIDE_MAX_SEC,
      p2ShieldedByPillar: false,
      p2BalconyLooked: false,
      p2CrouchBlend: 0,
      p2ChaseCaughtCooldown: 0,
      p3FoundSheepCount: 0,
      p3BushCutsceneStep: 0,
      p3SandalAnimTimer: 0,
      p3BendBlend: 0
    };
  }

  function buildExodusHiddenWorld() {
    clearAllHiddenTimers();
    hs = createInitialState();
    window.exodusHiddenCutsceneActive = false;
    buildPart1NileRiverbank();
  }

  function cleanupExodusHiddenUiAndState() {
    clearAllHiddenTimers();
    stopShadowCutscene();
    updateBushTimerUI(false);
    window.exodusHiddenCutsceneActive = false;
    stopExodusHiddenBgmAudio(true);
    if (window.MiracleAnimaleseTyper && typeof window.MiracleAnimaleseTyper.stop === 'function') window.MiracleAnimaleseTyper.stop();
    setBlackFadeOverlay(0);
    setWhiteFadeOverlay(0);
    const df = document.getElementById('damage-flash');
    if (df) df.style.opacity = '0';
    const hud = document.getElementById('exodus-hidden-hud');
    if (hud) hud.classList.add('hidden');
    const modal = document.getElementById('exodus-hidden-ending-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    const navEl = document.getElementById('miracle-mini-nav');
    if (navEl) navEl.classList.add('hidden');
    hideContextActionButton();
    const crouchBtn = document.getElementById('exodus-crouch-btn');
    if (crouchBtn) crouchBtn.classList.add('hidden');
    const jumpBtn = document.getElementById('jump-action-btn');
    if (jumpBtn) jumpBtn.classList.remove('hidden');
    if (typeof window.resetCoreSceneLighting === 'function') window.resetCoreSceneLighting();
    partWaterMeshes = [];
    partRipples = [];
    clearMiriamWaterSplashEffects();
    partReeds = [];
    partSnags = [];
    partGuards = [];
    partNpcs = [];
    partClouds = [];
    partBirds = [];
    partBursts = [];
    partChaseObstacles = [];
    partWorkers = [];
    partDayOnlyObjs = [];
    partBushes = [];
    partSightBlockers = [];
    partNightTorches = [];
    partNightSkyObjs = [];
    partSheep = [];
    partBasketObj = null;
    partPrincessObj = null;
    partMaidObjs = [];
    partOverseerObj = null;
    partHebrewVictimObj = null;
    partEscapeArchLabel = null;
    partBeaconGrp = null;
    partBurningBush = null;
    partDroppedSandals = null;
    partGodLightGroup = null;
    partBushPointLight = null;
    partBabyLight = null;
    cachedEgyptianColumnTex = null;
    hs = null;
    if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.visible = true;
    if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
  }

  REGISTER_EPISODE('exodus_hidden', {
    locked: false,
    avatarIcon: '🔥',
    scripture: EXODUS_HIDDEN_SCRIPTURE,
    getBaseGroundHeight: function (x, z) {
      return getExodusHiddenGroundHeight(x, z);
    },
    getPlayerMoveSpeed: function (_st, baseSpeed) {
      let sp = baseSpeed;
      if (hs && hs.activePart === 1 && hs.p1Crouching) sp *= 0.82;
      if (hs && hs.activePart === 1 && miriamWadeState && miriamWadeState.inWater) sp *= 0.84;
      if (hs && hs.activePart === 2 && hs.phase === 'p2_night_escape' && hs.p2HiddenInBush) sp *= 0.85;
      return sp;
    },
    getCameraOffsets: function (_st, dist, height, isPortrait) {
      if (hs && hs.activePart === 2 && typeof playerPos !== 'undefined' && playerPos) {
        if (!hs.p2NightMode && playerPos.y > 3.5) {
          return { dist: isPortrait ? 5.2 : 4.4, height: isPortrait ? 3.5 : 2.8 };
        }
        if (playerPos.z < -38.5 && typeof cameraYaw === 'number') {
          const cosY = Math.cos(cameraYaw);
          if (cosY < -0.2) {
            const maxInsideDist = (-52.1 - playerPos.z) / cosY;
            if (maxInsideDist < dist) {
              const clampedDist = Math.max(4.6, maxInsideDist);
              const ratio = dist > 0.01 ? (clampedDist / dist) : 1;
              return { dist: clampedDist, height: Math.max(2.9, height * (0.72 + 0.28 * ratio)) };
            }
          }
        }
      }
      return null;
    },
    createHeroMesh: function () {
      return createExodusHiddenHeroMesh();
    },
    buildStage: function () {
      buildExodusHiddenWorld();
    },
    updateStageFrame: function (dt, now) {
      updateExodusHiddenStageFrame(dt, now);
    },
    onAfterCharacterAnim: function (dt, now) {
      applyExodusHiddenPostAnimPose(dt, now);
    },
    updateCutsceneFrame: function (dt, now) {
      return updateExodusHiddenCutsceneFrame(dt, now);
    },
    triggerContextAction: function (_st, tgt) {
      if (tgt && typeof tgt._runAction === 'function') tgt._runAction();
    },
    updateHUD: function (_st, _b, _ci, _ct, missionTextEl) {
      updateExodusHiddenHudUI(missionTextEl);
    },
    scheduleBgmBeat: function (ctx, step, st, mode, playing, timeRem, toFreq) {
      return scheduleExodusHiddenBgmBeat(ctx, step, st, mode, playing, timeRem, toFreq);
    },
    onCloseScreen: function () {
      cleanupExodusHiddenUiAndState();
    },
    clearState: function () {
      cleanupExodusHiddenUiAndState();
    }
  });

  window.startExodusHiddenStage = function () {
    if (typeof closeEpisodeStageSelectModal === 'function') closeEpisodeStageSelectModal();
    currentEpisode = 'exodus_hidden';
    if (typeof openScreen === 'function') openScreen(null);
    const modeToUse = (typeof currentMode !== 'undefined' && currentMode) ? currentMode : 'junior';
    if (typeof startVoxelGame === 'function') {
      startVoxelGame(modeToUse, 1, true);
    }
    const navEl = document.getElementById('miracle-mini-nav');
    if (navEl && !navEl.dataset.exodusHiddenClickBound) {
      navEl.addEventListener('click', function () {
        if (currentEpisode === 'exodus_hidden') window.locateExodusHiddenTarget();
      });
      navEl.dataset.exodusHiddenClickBound = '1';
    }
  };
})();
