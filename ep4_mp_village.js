// =========================================================================
// [ep4_mp_village.js] 에피소드 4 온라인 마을 통합 모듈 (배포본 v5.2.1 · 상시 낮 버전)
// - CRDT 무충돌 방 동기화(contribs/{playerKey} + atomic POST news + footprints + decorations + farm + pull-before-push)
// - 1단계: 2층 계단/실내 진입 [반석 위의 집] · 4대 상점 건축 · 4탭 [마을 일지] · 중앙 게시판
// - 2단계: 갈릴리 낚시 · 우물 연동 5단계 농사 · 언덕 양떼 목장 · 상점 납품/NPC 손님 판매 · 5단계 성전 건축 · 마을 꾸미기
// =========================================================================
window.__GAME_BUILD_VERSIONS__ = window.__GAME_BUILD_VERSIONS__ || {};
window.__GAME_BUILD_VERSIONS__.ep4_mp_village = '1.1.2';

(function () {
  const MAX_NEWS_ITEMS = 40;
  const TEMPLE_TARGET_TALENTS = 3000;
  const TEMPLE_MAX_STAGE = 30;
  const TEMPLE_STEP_TALENTS = 100;
  const DORCAS_TARGET_TALENTS = 900;
  const DORCAS_RESPAWN_DAYS = 2; // 2 * 15분 = 약 30분 후 새 도르가 헌금 재시작
  const SEED_UNIT_COST = 3;
  const SEED_BUNDLE_COST = 8;
  const SEED_BUNDLE_QTY = 3;
  const FARM_GROW_DURATION_SEC = 120;
  const FEAST_INVITE_COST = 20;
  const FEAST_PARTY_DURATION_MS = 15 * 60 * 1000;
  const FEAST_GATE_POS = { x: 56.6, z: 33.8 };
  const STOCK_TARGET_PER_SHOP = 3;
  const RANDOM_EVENT_MIN_DAYS = 2;
  const RANDOM_EVENT_MAX_DAYS = 3;
  const SHEEP_SCATTER_FIRST_DELAY_MS = 150 * 1000;
  const SHEEP_SCATTER_DURATION_MS = 10 * 60 * 1000;
  const SHEEP_SCATTER_COOLDOWN_MIN_MS = 30 * 60 * 1000;
  const SHEEP_SCATTER_COOLDOWN_MAX_MS = 45 * 60 * 1000;
  const SHEEP_SCATTER_MAX_LEAD = 4;
  const SHEEP_SCATTER_FULL_REWARD = 150;
  const SHEEP_SCATTER_PARTIAL_UNIT_REWARD = 5;
  const RANDOM_EVENT_DEFS = {
    sheep_scatter: {
      id: 'sheep_scatter',
      icon: '🐑💨',
      name: '길 잃은 양 흩어짐 소동',
      dayOnly: false,
      fullReward: SHEEP_SCATTER_FULL_REWARD,
      partialUnitReward: SHEEP_SCATTER_PARTIAL_UNIT_REWARD,
      verseRef: '누가복음 15장 5~6절',
      verseText: '"또 찾아낸즉 즐거워 어깨에 메고 집에 와서 그 벗과 이웃을 불러 모으고 말하되 나와 함께 즐기자 나의 잃은 양을 찾아내었노라 하리라"'
    }
  };
  const SHEEP_SCATTER_SPOTS = [
    { x:  0.0,  z: -36.5, area: '북쪽 광장' },
    { x: -24.0, z: -33.0, area: '북서 초원' },
    { x:  24.0, z: -31.0, area: '동쪽 초원' },
    { x: -35.0, z: -26.0, area: '거목 길목' },
    { x: -25.0, z:  -5.0, area: '우물 옆길' },
    { x: -38.0, z:  16.0, area: '밭 남쪽 들판' },
    { x: -22.0, z:  24.0, area: '남서 마을길' },
    { x:   0.0, z:  29.0, area: '남쪽 광장' },
    { x:  18.0, z:  34.0, area: '여관 앞길' },
    { x:  32.0, z:  18.0, area: '동쪽 들판' },
    { x:  44.0, z:  28.0, area: '반석 집 앞길' },
    { x:  30.0, z:  -6.0, area: '동쪽 올리브길' },
    { x: -58.0, z: -22.0, area: '서쪽 언덕길' },
    { x: -64.0, z: -46.0, area: '갈릴리 해변 길목' },
    { x: -16.0, z:  46.0, area: '성전 서편 광장' },
    { x:  24.0, z:  48.0, area: '성전 동편 광장' }
  ];
  const VILLAGE_RATING_TIERS = [
    { minScore: 0,  stars: '★☆☆☆☆', title: '새싹 마을',       icon: '🌱' },
    { minScore: 20, stars: '★★☆☆☆', title: '정다운 마을',     icon: '🏡' },
    { minScore: 40, stars: '★★★☆☆', title: '활기찬 마을',     icon: '🌟' },
    { minScore: 60, stars: '★★★★☆', title: '은혜로운 마을',   icon: '🕊️' },
    { minScore: 80, stars: '★★★★★', title: '소문난 복된 마을', icon: '👑' }
  ];

  const PROJECTS = {
    rock_house: {
      id: 'rock_house',
      order: 0,
      kind: 'house',
      name: '반석 위의 집',
      icon: '🏗️',
      desc: '계단으로 2층까지 오르고 1·2층 실내에 들어갈 수 있는 대형 공동 회관',
      pos: { x: 63.0, z: 18.0 },
      teleportPos: { x: 56.5, z: 36.6 },
      yaw: 0,
      deliverRadius: 11.5,
      woodReq: 20,
      stoneReq: 20,
      stages: 5,
      awningColor: '#eab308',
      awningTrim: '#b45309',
      verseRef: '마태복음 7장 24~25절',
      verseText: '"그러므로 누구든지 나의 이 말을 듣고 행하는 자는 그 집을 반석 위에 지은 지혜로운 사람 같으리니 비가 내리고 창수가 나고 바람이 불어 그 집에 부딪치되 무너지지 아니하나니 이는 주추를 반석 위에 놓은 까닭이요"',
      note: '친구들과 힘을 모아 1층 교제실과 동쪽 계단, 2층 다락방까지 오를 수 있는 든든한 반석 위의 집을 완성했어요!',
      stage2Hint: '1층 회관과 2층 다락방을 자유롭게 구경하며 친구들과 교제해 보세요!'
    },
    shop_milk: {
      id: 'shop_milk',
      order: 1,
      kind: 'shop',
      name: '양젖 가게',
      icon: '🥛',
      signSymbol: 'milk',
      desc: '신선한 양젖과 치즈를 나누는 마을 첫 번째 가게',
      pos: { x: -8.3, z: -17.6 },
      teleportPos: { x: -3.4, z: -17.6 },
      yaw: Math.PI * 0.5,
      deliverRadius: 6.2,
      woodReq: 8,
      stoneReq: 6,
      stages: 3,
      awningColor: '#38bdf8',
      awningTrim: '#0284c7',
      shopkeeperPreset: 'woman',
      shopkeeperIdx: 12,
      verseRef: '베드로전서 2장 2절',
      verseText: '"갓난 아기들 같이 순전하고 신령한 젖을 사모하라 이는 그로 말미암아 너희로 구원에 이르도록 자라게 하려 함이라"',
      note: '사랑과 정성으로 양젖 가게를 완공했어요!',
      stage2Hint: '갈릴리 양떼 목장에서 🥛 양젖을 짜서 양젖 가게에 납품할 수 있어요!'
    },
    shop_fish: {
      id: 'shop_fish',
      order: 2,
      kind: 'shop',
      name: '생선 가게',
      icon: '🐟',
      signSymbol: 'fish',
      desc: '갈릴리 바다의 싱싱한 물고기를 나누는 가게',
      pos: { x: 8.3, z: -17.6 },
      teleportPos: { x: 3.4, z: -17.6 },
      yaw: -Math.PI * 0.5,
      deliverRadius: 6.2,
      woodReq: 8,
      stoneReq: 6,
      stages: 3,
      awningColor: '#0284c7',
      awningTrim: '#0369a1',
      shopkeeperPreset: 'peter',
      shopkeeperIdx: 0,
      verseRef: '마태복음 4장 19절',
      verseText: '"말씀하시되 나를 따라오라 내가 너희를 사람을 낚는 어부가 되게 하리라 하시니"',
      note: '기쁜 마음으로 갈릴리 생선 가게를 완공했어요!',
      stage2Hint: '갈릴리 선착장 낚시터가 해금되었어요! 잡은 🐟 물고기를 가게에 납품해 보세요!'
    },
    shop_grain: {
      id: 'shop_grain',
      order: 3,
      kind: 'shop',
      name: '곡물 가게',
      icon: '🌾',
      signSymbol: 'grain',
      desc: '정성껏 키운 황금 밀과 따뜻한 빵을 나누는 가게',
      pos: { x: -8.3, z: 8.0 },
      teleportPos: { x: -3.4, z: 8.0 },
      yaw: Math.PI * 0.5,
      deliverRadius: 6.2,
      woodReq: 8,
      stoneReq: 6,
      stages: 3,
      awningColor: '#d97706',
      awningTrim: '#92400e',
      shopkeeperPreset: 'villager',
      shopkeeperIdx: 15,
      verseRef: '요한복음 6장 35절',
      verseText: '"예수께서 이르시되 나는 생명의 떡이니 내게 오는 자는 결코 주리지 아니할 터이요 나를 믿는 자는 영원히 목마르지 아니하리라"',
      note: '풍성한 곡식을 나누는 곡물 가게를 함께 지었어요!',
      stage2Hint: '야곱의 우물 연동 5단계 농사가 해금되었어요! 수확한 🌾 밀단을 납품해 보세요!'
    },
    shop_cloth: {
      id: 'shop_cloth',
      order: 4,
      kind: 'shop',
      name: '옷가게',
      icon: '👕',
      signSymbol: 'cloth',
      desc: '포근한 양털로 고운 옷을 지어 입히는 가게',
      pos: { x: 8.3, z: 8.0 },
      teleportPos: { x: 3.4, z: 8.0 },
      yaw: -Math.PI * 0.5,
      deliverRadius: 6.2,
      woodReq: 8,
      stoneReq: 6,
      stages: 3,
      awningColor: '#e11d48',
      awningTrim: '#9f1239',
      shopkeeperPreset: 'female_1',
      shopkeeperIdx: 1,
      verseRef: '골로새서 3장 12절',
      verseText: '"그러므로 너희는 하나님이 택하사 거룩하고 사랑 받는 자처럼 긍휼과 자비와 겸손과 온유와 오래 참음을 옷 입고"',
      note: '이웃에게 따뜻한 옷을 지어 줄 옷가게를 완공했어요!',
      stage2Hint: '갈릴리 양떼 목장에서 포근한 🧶 양털을 깎아 옷가게에 납품해 보세요!'
    }
  };

  // 추후 확장 상점 4종(3칸 연접 2층 복합 블록 내 빈틈없이 결합, 추후 자원 건축으로 전환 가능)
  const FUTURE_SHOP_SLOTS = [
    {
      id: 'future_oil', kind: 'shop', active: false, name: '올리브유 가게', icon: '🫒', signSymbol: 'oil',
      pos: { x: -8.3, z: -11.2 }, teleportPos: { x: -3.4, z: -11.2 }, yaw: Math.PI * 0.5,
      deliverRadius: 6.2, woodReq: 8, stoneReq: 6, stages: 3, awningTone: 0
    },
    {
      id: 'future_bakery', kind: 'shop', active: false, name: '빵·과일 가게', icon: '🥖', signSymbol: 'bakery',
      pos: { x: 8.3, z: 1.6 }, teleportPos: { x: 3.4, z: 1.6 }, yaw: -Math.PI * 0.5,
      deliverRadius: 6.2, woodReq: 8, stoneReq: 6, stages: 3, awningTone: 1
    },
    {
      id: 'future_pottery', kind: 'shop', active: false, name: '토기 공방', icon: '🏺', signSymbol: 'pottery',
      pos: { x: -8.3, z: 14.4 }, teleportPos: { x: -3.4, z: 14.4 }, yaw: Math.PI * 0.5,
      deliverRadius: 6.2, woodReq: 8, stoneReq: 6, stages: 3, awningTone: 2
    },
    {
      id: 'future_spice', kind: 'shop', active: false, name: '향신료 가게', icon: '🌿', signSymbol: 'spice',
      pos: { x: 8.3, z: 14.4 }, teleportPos: { x: 3.4, z: 14.4 }, yaw: -Math.PI * 0.5,
      deliverRadius: 6.2, woodReq: 8, stoneReq: 6, stages: 3, awningTone: 3
    }
  ];

  // 기능 없는 1세기 2층 연접 석조 가옥(전열 4채 블록 완성 + 후열 배경 스카이라인 4채)
  const DECORATIVE_STREET_BUILDINGS = [
    { x: -8.3, z: -24.0, yaw:  Math.PI * 0.5, w: 6.4, h: 4.1, d: 5.0, twoStory: true, variant: 0, ladder: true },
    { x:  8.3, z: -24.0, yaw: -Math.PI * 0.5, w: 6.4, h: 4.1, d: 5.0, twoStory: true, variant: 1, ladder: false },
    { x:  8.3, z: -11.2, yaw: -Math.PI * 0.5, w: 6.4, h: 4.1, d: 5.0, twoStory: true, variant: 2, ladder: true, craftShop: true },
    { x: -8.3, z:   1.6, yaw:  Math.PI * 0.5, w: 6.4, h: 4.1, d: 5.0, twoStory: true, variant: 0, ladder: false },
    { x: -19.5, z: -20.5, yaw:  Math.PI * 0.5, w: 6.2, h: 4.8, d: 4.8, twoStory: true, variant: 1, ladder: false, backRow: true },
    { x:  19.5, z: -20.5, yaw: -Math.PI * 0.5, w: 6.2, h: 4.7, d: 4.8, twoStory: true, variant: 2, ladder: false, backRow: true },
    { x: -19.5, z:  11.5, yaw:  Math.PI * 0.5, w: 6.2, h: 4.6, d: 4.8, twoStory: true, variant: 0, ladder: true,  backRow: true },
    { x:  19.5, z:  10.5, yaw: -Math.PI * 0.5, w: 6.2, h: 4.6, d: 4.8, twoStory: true, variant: 1, ladder: false, backRow: true }
  ];

  // 1세기 유대 마을 실명 주민 손님 NPC 명단 (좁은 골목 보행 기준 좌표)
  const VILLAGER_CUSTOMERS = [
    { name: '마르다',   preset: 'woman',    idx: 5,  hx: -2.0, hz: -19.0 },
    { name: '나사로',   preset: 'villager', idx: 11, hx:  2.0, hz: -15.5 },
    { name: '요안나',   preset: 'female_1', idx: 3,  hx: -1.9, hz:  -5.5 },
    { name: '바디매오', preset: 'villager', idx: 14, hx:  2.1, hz:   2.5 },
    { name: '수산나',   preset: 'woman',    idx: 9,  hx: -2.0, hz:   7.5 },
    { name: '글로바',   preset: 'villager', idx: 16, hx:  2.0, hz:  12.0 },
    { name: '살로메',   preset: 'female_1', idx: 6,  hx: -2.1, hz: -24.0 },
    { name: '시몬',     preset: 'child',    idx: 2,  hx:  1.9, hz: -23.0 }
  ];

  function _withSubjectParticle(name) {
    const s = String(name || '').trim();
    if (!s) return '가';
    const ch = s.charCodeAt(s.length - 1);
    if (ch >= 0xAC00 && ch <= 0xD7A3) {
      return ((ch - 0xAC00) % 28 !== 0) ? '이' : '가';
    }
    return '가';
  }

  const PROJECT_ORDER = ['rock_house', 'shop_milk', 'shop_fish', 'shop_grain', 'shop_cloth'];
  const SHOPS_ORDER = ['shop_milk', 'shop_fish', 'shop_grain', 'shop_cloth'];
  const BULLETIN_POS = { x: 0.0, z: -29.8, teleportPos: { x: 0.0, z: -34.2 } };

  const GOODS_META = {
    milk:  { id: 'milk',  shopId: 'shop_milk',  name: '양젖',   icon: '🥛', price: 12, nightPrice: 12, maxCarry: 8 },
    fish:  { id: 'fish',  shopId: 'shop_fish',  name: '물고기', icon: '🐟', price: 22, nightPrice: 22, maxCarry: 8 },
    wheat: { id: 'wheat', shopId: 'shop_grain', name: '밀단',   icon: '🌾', price: 45, nightPrice: 45, maxCarry: 8 },
    wool:  { id: 'wool',  shopId: 'shop_cloth', name: '양털',   icon: '🧶', price: 14, nightPrice: 14, maxCarry: 8 }
  };
  const GOODS_ORDER = ['milk', 'fish', 'wheat', 'wool'];
  const SHOP_TO_GOOD = {
    shop_milk: 'milk',
    shop_fish: 'fish',
    shop_grain: 'wheat',
    shop_cloth: 'wool'
  };

  const ACTIVITY_SPOTS = {
    fishing: {
      id: 'fishing',
      name: '갈릴리 선착장 낚시터',
      icon: '🎣',
      reqShop: 'shop_fish',
      pos: { x: -94.0, z: -68.0 },
      teleportPos: { x: -86.0, z: -68.0 }
    },
    farm: {
      id: 'farm',
      name: '우물 연동 5단계 농사 밭',
      icon: '🌱',
      reqShop: 'shop_grain',
      pos: { x: -32.0, z: 4.0 },
      teleportPos: { x: -25.5, z: 4.0 }
    },
    well: {
      id: 'well',
      name: '야곱의 우물 (물 긷기)',
      icon: '💧',
      reqShop: 'shop_grain',
      pos: { x: -32.0, z: -12.0 },
      teleportPos: { x: -27.5, z: -12.0 }
    },
    seed_bush: {
      id: 'seed_bush',
      name: '들판 씨앗 수풀',
      icon: '🌾',
      reqShop: 'shop_grain',
      positions: [{ x: -38.0, z: 1.5 }, { x: -26.0, z: 1.5 }]
    },
    pasture: {
      id: 'pasture',
      name: '양떼 목장 · 돌담 양 우리',
      icon: '🐑',
      reqShop: 'shop_milk',
      pos: { x: -50.0, z: 38.0 },
      penPos: { x: -50.0, z: 38.0 },
      gatePos: { x: -50.0, z: 30.6 },
      hillPos: { x: -68.0, z: 12.0 },
      teleportPos: { x: -50.0, z: 26.5 }
    },
    temple: {
      id: 'temple',
      name: '예루살렘 대성전 건축 터',
      icon: '⛪',
      pos: { x: 0.0, z: 72.0 },
      offerPos: { x: 0.0, z: 40.6 },
      teleportPos: { x: 0.0, z: 38.4 }
    },
    craft_shop: {
      id: 'craft_shop',
      name: '마을살림 공방',
      icon: '🪑',
      pos: { x: 8.3, z: -11.2 },
      interactPos: { x: 4.6, z: -11.2 },
      teleportPos: { x: 3.4, z: -11.2 }
    },
    dorcas: {
      id: 'dorcas',
      name: '여리고 여관 · 도르가 헌금함',
      icon: '💝',
      pos: { x: 21.4, z: 28.9 },
      bedPos: { x: 25.15, z: 23.65 },
      teleportPos: { x: 23.8, z: 31.8 }
    }
  };

  const TEMPLE_META = {
    id: 'temple',
    name: '예루살렘 성전',
    icon: '⛪',
    targetTalents: TEMPLE_TARGET_TALENTS,
    verseRef: '학개 1장 8절',
    verseText: '"너희는 산에 올라가서 나무를 가져다가 성전을 건축하라 그리하면 내가 그것으로 말미암아 기뻐하고 또 영광을 얻으리라 여호와가 말하였느니라"',
    note: '우리 방 친구들이 상점에서 일하고 정성껏 모은 달란트 헌금으로 아름다운 예루살렘 성전을 완공했어요!'
  };

  const DORCAS_META = {
    id: 'dorcas',
    name: '도르가 사랑 헌금',
    icon: '💝',
    targetTalents: DORCAS_TARGET_TALENTS,
    verseRef: '사도행전 9장 36절',
    verseText: '"욥바에 다비다라 하는 여제자가 있으니 그 이름을 번역하면 도르가라 선행과 구제하는 일이 심히 많더니"',
    note: '여리고 여관의 다친 이웃을 위해 900 달란트 도르가 사랑 헌금을 모아 건강하게 일으켜 세웠어요!'
  };

  const DECORATIONS = {
    decor_flowers: {
      id: 'decor_flowers',
      order: 0,
      name: '갈릴리 테라코타 꽃길',
      icon: '🌺',
      cost: 40,
      unitCost: 5,
      maxSteps: 8,
      steps: [
        { label: '1번 아네모네 화분', cost: 5 },
        { label: '2번 우슬초 화분', cost: 5 },
        { label: '3번 아네모네 화분', cost: 5 },
        { label: '4번 우슬초 화분', cost: 5 },
        { label: '5번 아네모네 화분', cost: 5 },
        { label: '6번 우슬초 화분', cost: 5 },
        { label: '7번 우슬초 화분', cost: 5 },
        { label: '8번 아네모네 화분', cost: 5 }
      ],
      desc: '로우 폴리 테라코타 화분에 아네모네·우슬초를 심은 꽃길 8기 (1개씩 🪙5 설치)',
      locatePos: { x: 0.0, z: -18.0 },
      teleportPos: { x: 0.0, z: -32.0 },
      verseRef: '마태복음 6장 28~29절',
      verseText: '"들의 백합화가 어떻게 자라는가 생각하여 보라 수고도 아니하고 길쌈도 아니하느니라 그러나 내가 너희에게 말하노니 솔로몬의 모든 영광으로도 입은 것이 이 꽃 하나만 같지 못하였느니라"',
      note: '붉은 아네모네와 보랏빛 우슬초 테라코타 화분 꽃길 8기를 아름답게 완성했어요!'
    },
    decor_landmark_tree: {
      id: 'decor_landmark_tree',
      order: 1,
      name: '은혜의 거목 랜드마크',
      icon: '🌳',
      cost: 70,
      maxSteps: 6,
      steps: [
        { label: '1단 돌벤치', cost: 10 },
        { label: '2단 돌벤치', cost: 10 },
        { label: '고대 거목', cost: 20 },
        { label: '천막 1 (남측)', cost: 10 },
        { label: '천막 2 (서측)', cost: 10 },
        { label: '천막 3 (북측)', cost: 10 }
      ],
      desc: '서북쪽 넓은 평지 광장 (-50, -28)에 1·2단 돌벤치 · 초대형 고대 거목 · 3개 아마포 천막을 세우는 마을 랜드마크',
      locatePos: { x: -50.0, z: -28.0 },
      teleportPos: { x: -38.0, z: -28.0 },
      verseRef: '시편 1편 3절',
      verseText: '"그는 시냇가에 심은 나무가 철을 따라 열매를 맺으며 그 잎사귀가 마르지 아니함 같으니 그가 하는 모든 일이 다 형통하리로다"',
      note: '1·2단 돌벤치와 웅장한 초대형 고대 거목, 세 개의 높은 그늘 천막이 어우러진 마을 랜드마크를 함께 완성했어요!'
    },
    decor_feast_courtyard: {
      id: 'decor_feast_courtyard',
      order: 2,
      category: 'feast',
      reqBuild: 'rock_house',
      name: '잔치집 앞마당 증축',
      icon: '🎉',
      cost: 110,
      maxSteps: 8,
      steps: [
        { label: '벽 1 (서측 안뜰 외벽 & 바닥)', cost: 15 },
        { label: '벽 2 (북서·동남 연결 벽)', cost: 15 },
        { label: '돌담 (정면 담장 & 대문)', cost: 15 },
        { label: '천막 (안뜰 그늘 천막 3기)', cost: 20 },
        { label: '돗자리 (갈대 돗자리 & 방석)', cost: 10 },
        { label: '밥상 (잔치 밥상 & 음식)', cost: 15 },
        { label: '포도주 항아리 (대야 & 항아리)', cost: 10 },
        { label: '문 밖 물 항아리 (흰색 6개)', cost: 10 }
      ],
      desc: '반석 위의 집 앞마당에 담장·천막·돗자리·밥상·항아리를 완성한 뒤 동네 이웃들을 잔치에 초청해요! (벽1→물항아리→이웃 초청)',
      locatePos: { x: 58.5, z: 28.5 },
      teleportPos: { x: 56.5, z: 36.6 },
      verseRef: '요한복음 2장 6~11절',
      verseText: '"거기에 유대인의 정결 예식을 따라 두세 통 드는 돌항아리 여섯이 놓였는지라 ... 예수께서 이 첫 표적을 갈릴리 가나에서 행하여 그의 영광을 나타내시매 제자들이 그를 믿으니라"',
      note: '반석 위의 집 앞마당에 담장과 천막, 정겨운 밥상, 흰 돌항아리 여섯이 어우러진 잔치집을 완성했어요!'
    },
    decor_house_interior: {
      id: 'decor_house_interior',
      order: 3,
      category: 'interior',
      reqBuild: 'rock_house',
      name: '반석 위의 집 실내 가구',
      icon: '🛋️',
      cost: 70,
      maxSteps: 6,
      steps: [
        { label: '1층 직조 양탄자 & 방석', cost: 10 },
        { label: '1층 긴 교제 식탁 & 벤치', cost: 15 },
        { label: '1층 토기 선반 & 저장 항아리', cost: 10 },
        { label: '1층 청동 등잔대 & 악기 코너', cost: 10 },
        { label: '2층 다락방 말씀 책상 & 책장', cost: 15 },
        { label: '2층 테라스 벤치 & 미니 화분', cost: 10 }
      ],
      desc: '반석 위의 집 1층 교제실과 2층 다락방·테라스를 아늑하게 채우는 로우 폴리 실내 가구',
      locatePos: { x: 63.0, z: 18.0 },
      teleportPos: { x: 63.0, z: 24.5 },
      verseRef: '로마서 12장 13절',
      verseText: '"성도들의 쓸 것을 공급하며 손 대접하기를 힘쓰라"',
      note: '반석 위의 집 1층과 2층 다락방까지 따뜻한 양탄자, 식탁, 말씀 책장, 테라스 벤치로 정성껏 꾸몄어요!'
    }
  };
  const DECOR_ORDER = ['decor_flowers', 'decor_landmark_tree', 'decor_feast_courtyard', 'decor_house_interior'];

  const FOOTPRINT_ORDER = [
    'rock_house', 'shop_milk', 'shop_fish', 'shop_grain', 'shop_cloth',
    'temple', 'dorcas',
    'decor_flowers', 'decor_landmark_tree',
    'decor_feast_courtyard', 'decor_house_interior'
  ];

  const FARM_ROCK_POINTS = [
    [-3.1, -2.0], [0.2, -1.9], [3.0, -2.0],
    [-2.5,  0.1], [-1.4, 2.0], [2.2,  2.0]
  ];
  const FARM_ROCK_PICK_RADIUS = 2.05;

  const FARM_VINE_POINTS = [
    { x: -3.1, z: -2.0, variant: 'bramble', name: '가시넝쿨', particleHex: '#6d3b2c' },
    { x:  0.3, z: -2.0, variant: 'burnet',  name: '가시버넷', particleHex: '#8d8070' },
    { x:  3.0, z: -1.9, variant: 'thistle', name: '들엉겅퀴', particleHex: '#a855f7' },
    { x: -2.4, z:  0.1, variant: 'thistle', name: '들엉겅퀴', particleHex: '#a855f7' },
    { x:  1.6, z:  0.0, variant: 'burnet',  name: '가시버넷', particleHex: '#8d8070' },
    { x: -0.8, z:  2.0, variant: 'bramble', name: '가시넝쿨', particleHex: '#4d5d2b' }
  ];
  const FARM_VINE_CLEAR_RADIUS = 2.05;

  const FARM_STEPS = [
    { step: 0, key: 'clear_rocks',   label: '1단계: 돌 골라내기',         icon: '🪨', reqHits: FARM_ROCK_POINTS.length },
    { step: 1, key: 'clear_vines',   label: '2단계: 넝쿨 치우기',         icon: '🌿', reqHits: FARM_VINE_POINTS.length },
    { step: 2, key: 'plant_seeds',   label: '3단계: 곡물가게 씨앗 심기',  icon: '🌱', reqHits: 3 },
    { step: 3, key: 'water_crops',   label: '4단계: 우물 물주기',         icon: '💧', reqHits: 3 },
    { step: 4, key: 'harvest_wheat', label: '5단계: 곡식 자람(2분) · 수확', icon: '🌾', reqHits: 1 }
  ];

  const PRAISE_BADGES = [
    {
      id: 'architect_1',
      icon: '🏗️',
      title: '든든한 건축가',
      desc: '반석과 상점에 나무·돌 재료를 1회 이상 쌓았어요!',
      check: (st) => (st.actions.build || 0) >= 1
    },
    {
      id: 'architect_2',
      icon: '🏛️',
      title: '지혜로운 반석 장인',
      desc: '반석과 마을 건물에 10번 넘게 정성껏 재료를 쌓았어요!',
      check: (st) => (st.actions.build || 0) >= 10
    },
    {
      id: 'market_pioneer',
      icon: '🏪',
      title: '따뜻한 시장 개척자',
      desc: '양젖·생선·곡물·옷가게 중 1곳 이상 건축에 참여했어요!',
      check: (st) => st.shopBuildContribCount >= 1
    },
    {
      id: 'village_helper',
      icon: '🤝',
      title: '다정한 마을 일꾼',
      desc: '우리 방 친구들을 위해 부지런히 5회 이상 섬겼어요!',
      check: (st) => st.totalActions >= 5
    },
    {
      id: 'stage2_farmer',
      icon: '🌾',
      title: '부지런한 농부',
      desc: '우물 연동 5단계 정성으로 밀 농사를 돕고 수확했어요!',
      check: (st) => (st.actions.farm || 0) >= 1
    },
    {
      id: 'stage2_fisher',
      icon: '🎣',
      title: '갈릴리 어부',
      desc: '갈릴리 선착장에서 싱싱한 물고기를 낚아 올렸어요!',
      check: (st) => (st.actions.fish || 0) >= 1
    },
    {
      id: 'stage2_shepherd',
      icon: '🐑',
      title: '다정한 목자',
      desc: '양떼 목장에서 양젖짜기나 양털깎기로 양들을 돌보았어요!',
      check: (st) => (st.actions.livestock || 0) >= 1
    },
    {
      id: 'stage2_merchant',
      icon: '🛒',
      title: '기쁨의 상인',
      desc: '완공된 상점에 자원을 납품해 손님들에게 나누었어요!',
      check: (st) => (st.actions.deliver || 0) >= 1
    },
    {
      id: 'temple_offerer',
      icon: '⛪',
      title: '성전 건축 헌금자',
      desc: '모은 공동기금 달란트를 예루살렘 성전 건축에 봉헌했어요!',
      check: (st) => (st.actions.offer || 0) >= 1
    },
    {
      id: 'village_decorator',
      icon: '🎨',
      title: '마을 꾸미기 디자이너',
      desc: '공동기금으로 화로·테라코타 꽃길·거목 랜드마크 꾸미기에 함께했어요!',
      check: (st) => (st.actions.decor || 0) >= 1
    }
  ];

  const WINE_JAR_OPTS = { liquidHex: '#7c1434', liquidHighlightHex: '#be185d', wideMouth: true };
  const _villageWineMatCache = Object.create(null);
  function _getVillageWineMat(hex, specHex) {
    const key = `${hex}|${specHex || hex}`;
    if (!_villageWineMatCache[key] && typeof THREE !== 'undefined') {
      const m = new THREE.MeshPhongMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.15,
        specular: specHex || '#f472b6',
        shininess: 96,
        flatShading: true
      });
      m.userData = { _cached: true };
      _villageWineMatCache[key] = m;
    }
    return _villageWineMatCache[key] || null;
  }

  function _buildWineBasinAssembly(targetGrp, bx, by, bz, mkMesh, mkSlabFn, seedBase) {
    [[-0.36, -0.28], [0.36, -0.28], [-0.36, 0.28], [0.36, 0.28]].forEach(([lx, lz]) => {
      targetGrp.add(mkMesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 6), '#5c2d0c', bx + lx, by + 0.36, bz + lz, false));
    });
    const basinBody = mkMesh(new THREE.CylinderGeometry(0.54, 0.34, 0.52, 8), '#b85d2e', bx, by + 0.98, bz, true);
    const basinRim = mkMesh(new THREE.TorusGeometry(0.515, 0.044, 5, 10), '#9a4822', bx, by + 1.24, bz, false);
    basinRim.rotation.x = Math.PI / 2;

    const wineMat = _getVillageWineMat('#7c1434', '#f472b6');
    const sheenMat = _getVillageWineMat('#be185d', '#ffffff');
    const wineDisc = wineMat
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.495, 0.45, 0.055, 10), wineMat)
      : mkMesh(new THREE.CylinderGeometry(0.495, 0.45, 0.055, 10), '#7c1434', bx, by + 1.252, bz, false);
    wineDisc.position.set(bx, by + 1.252, bz);
    wineDisc.userData = { isLiquidSurface: true, isWineBasinLiquid: true };

    const wineSheen = sheenMat
      ? new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 4, 10), sheenMat)
      : mkMesh(new THREE.TorusGeometry(0.28, 0.022, 4, 10), '#be185d', bx, by + 1.284, bz, false);
    wineSheen.rotation.x = Math.PI / 2;
    wineSheen.position.set(bx, by + 1.284, bz);
    wineSheen.userData = { isLiquidSheen: true };

    targetGrp.add(
      mkSlabFn(0.88, 0.08, 0.74, '#78350f', bx, by + 0.70, bz, seedBase),
      basinBody,
      basinRim,
      wineDisc,
      wineSheen
    );

    const ladleGrp = new THREE.Group();
    ladleGrp.position.set(bx + 0.22, by + 1.50, bz + 0.08);
    ladleGrp.rotation.z = -0.58;
    const ladleHandle = mkMesh(new THREE.CylinderGeometry(0.035, 0.04, 0.68, 5), '#9a6533', 0, 0, 0, false);
    const ladleCup = mkMesh(new THREE.CylinderGeometry(0.095, 0.065, 0.08, 7), '#9a6533', 0, -0.34, 0, false);
    const ladleWine = sheenMat
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.025, 7), sheenMat)
      : mkMesh(new THREE.CylinderGeometry(0.08, 0.07, 0.025, 7), '#be185d', 0, -0.305, 0, false);
    ladleWine.position.set(0, -0.305, 0);
    ladleGrp.add(ladleHandle, ladleCup, ladleWine);
    targetGrp.add(ladleGrp);
  }

  function _disposeObjSafe(obj) {
    if (!obj) return;
    if (typeof disposeObject3DResources === 'function') {
      try { disposeObject3DResources(obj); return; } catch (e) {}
    }
    if (typeof obj.traverse === 'function') {
      obj.traverse(ch => {
        if (!ch || !ch.isMesh) return;
        if (ch.geometry && !(ch.geometry.userData && ch.geometry.userData._cached) && typeof ch.geometry.dispose === 'function') {
          try { ch.geometry.dispose(); } catch (e) {}
        }
      });
    }
  }

  function _drawCanvasLabelTexture(titleText, subText, opts = {}) {
    if (typeof document === 'undefined' || typeof THREE === 'undefined' || typeof THREE.CanvasTexture !== 'function') return null;
    try {
      const cv = document.createElement('canvas');
      cv.width = opts.width || 256;
      cv.height = opts.height || 128;
      const ctx = cv.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = opts.bg || '#5c3317';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = opts.border || '#fbbf24';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, cv.width - 8, cv.height - 8);
      ctx.textAlign = 'center';
      ctx.fillStyle = opts.titleColor || '#fef3c7';
      ctx.font = opts.titleFont || 'bold 34px "Malgun Gothic", sans-serif';
      ctx.fillText(String(titleText || ''), cv.width * 0.5, cv.height * 0.48);
      if (subText) {
        ctx.fillStyle = opts.subColor || '#fde68a';
        ctx.font = opts.subFont || 'bold 20px "Malgun Gothic", sans-serif';
        ctx.fillText(String(subText), cv.width * 0.5, cv.height * 0.78);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      return tex;
    } catch (e) {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // 1세기 유대 석회암 벽돌 텍스처 · 거친 황마 천막 · 상징 그림 간판 팩토리 (캐시 공유)
  // -------------------------------------------------------------------------
  let _rawLimestoneStoneMat = null;
  function _getRawLimestoneStoneMaterial() {
    if (_rawLimestoneStoneMat) return _rawLimestoneStoneMat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const S = 512;
      const cv = document.createElement('canvas');
      cv.width = S;
      cv.height = S;
      const ctx = cv.getContext('2d');
      const bcv = document.createElement('canvas');
      bcv.width = S;
      bcv.height = S;
      const bctx = bcv.getContext('2d');

      const hash = (n) => {
        const s = Math.sin(n * 127.1 + 73.9) * 43758.5453;
        return s - Math.floor(s);
      };

      // 순수 예루살렘 석회암 암석 표면(벽돌 격자 없음 → 각 3D 돌블록이 vertexColor × 암석 질감으로 결합)
      ctx.fillStyle = '#ece5d6';
      ctx.fillRect(0, 0, S, S);
      bctx.fillStyle = 'rgb(150, 150, 150)';
      bctx.fillRect(0, 0, S, S);

      // 퇴적암 층리·큰 얼룩 패치 (심리스 래핑)
      for (let p = 0; p < 90; p++) {
        const px = hash(p * 11 + 1) * S;
        const py = hash(p * 17 + 2) * S;
        const rx = 20 + hash(p * 23 + 3) * 44;
        const ry = 10 + hash(p * 29 + 4) * 26;
        const rot = (hash(p * 31 + 5) - 0.5) * 0.5;
        const light = (p % 2 === 0);
        [-S, 0, S].forEach(ox => {
          [-S, 0, S].forEach(oy => {
            if (px + ox < -rx || px + ox > S + rx || py + oy < -ry || py + oy > S + ry) return;
            ctx.save();
            ctx.translate(px + ox, py + oy);
            ctx.rotate(rot);
            ctx.fillStyle = light ? 'rgba(255, 250, 238, 0.16)' : 'rgba(128, 102, 70, 0.13)';
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            bctx.save();
            bctx.translate(px + ox, py + oy);
            bctx.rotate(rot);
            bctx.fillStyle = light ? 'rgba(235, 235, 235, 0.22)' : 'rgba(72, 72, 72, 0.22)';
            bctx.beginPath();
            bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            bctx.fill();
            bctx.restore();
          });
        });
      }

      // 돌 표면 치즐 흔적 및 모래 입자
      for (let g = 0; g < 1800; g++) {
        const gx = hash(g * 13 + 7) * S;
        const gy = hash(g * 19 + 11) * S;
        const gw = 2 + hash(g * 23 + 13) * 7;
        const gh = 1.5 + hash(g * 29 + 17) * 3.2;
        const dark = (g % 3 !== 0);
        ctx.fillStyle = dark ? 'rgba(84, 62, 38, 0.16)' : 'rgba(255, 251, 240, 0.22)';
        ctx.fillRect(gx, gy, gw, gh);
        bctx.fillStyle = dark ? 'rgb(88, 88, 88)' : 'rgb(225, 225, 225)';
        bctx.fillRect(gx, gy, gw, gh);
      }

      // 풍화 암석 기공(구멍) & 미세 자연 균열
      for (let k = 0; k < 220; k++) {
        const kx = hash(k * 37 + 5) * S;
        const ky = hash(k * 41 + 9) * S;
        const kr = 1.4 + hash(k * 43 + 13) * 3.8;
        ctx.fillStyle = 'rgba(74, 54, 32, 0.22)';
        ctx.beginPath();
        ctx.arc(kx, ky, kr, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = 'rgb(42, 42, 42)';
        bctx.beginPath();
        bctx.arc(kx, ky, kr, 0, Math.PI * 2);
        bctx.fill();
      }
      ctx.strokeStyle = 'rgba(78, 58, 34, 0.18)';
      ctx.lineWidth = 1.4;
      bctx.strokeStyle = 'rgb(60, 60, 60)';
      bctx.lineWidth = 1.8;
      for (let cr = 0; cr < 28; cr++) {
        let cx0 = hash(cr * 53 + 1) * S;
        let cy0 = hash(cr * 59 + 2) * S;
        ctx.beginPath();
        bctx.beginPath();
        ctx.moveTo(cx0, cy0);
        bctx.moveTo(cx0, cy0);
        for (let st = 0; st < 4; st++) {
          cx0 += 12 + hash(cr * 11 + st * 7) * 18;
          cy0 += (hash(cr * 13 + st * 9) - 0.5) * 16;
          ctx.lineTo(cx0, cy0);
          bctx.lineTo(cx0, cy0);
        }
        ctx.stroke();
        bctx.stroke();
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      const bumpTex = new THREE.CanvasTexture(bcv);
      bumpTex.wrapS = THREE.RepeatWrapping;
      bumpTex.wrapT = THREE.RepeatWrapping;
      bumpTex.needsUpdate = true;
      _rawLimestoneStoneMat = new THREE.MeshPhongMaterial({
        map: tex,
        bumpMap: bumpTex,
        bumpScale: 0.14,
        vertexColors: true,
        flatShading: true,
        shininess: 2,
        specular: 0x111111
      });
    } else {
      _rawLimestoneStoneMat = new THREE.MeshPhongMaterial({ color: '#e6d8be', vertexColors: true, flatShading: true, shininess: 0, specular: 0x000000 });
    }
    return _rawLimestoneStoneMat;
  }

  let _cobbleStoneMat = null;
  function _getCobbleStoneMaterial() {
    if (_cobbleStoneMat) return _cobbleStoneMat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const S = 512;
      const cv = document.createElement('canvas');
      cv.width = S;
      cv.height = S;
      const ctx = cv.getContext('2d');
      const bcv = document.createElement('canvas');
      bcv.width = S;
      bcv.height = S;
      const bctx = bcv.getContext('2d');

      const hash = (n) => {
        const s = Math.sin(n * 97.3 + 41.7) * 43758.5453;
        return s - Math.floor(s);
      };

      // 발길에 마모된 길가 석회암 판석 표면
      ctx.fillStyle = '#e7dfd0';
      ctx.fillRect(0, 0, S, S);
      bctx.fillStyle = 'rgb(160, 160, 160)';
      bctx.fillRect(0, 0, S, S);

      for (let p = 0; p < 110; p++) {
        const px = hash(p * 17 + 3) * S;
        const py = hash(p * 23 + 7) * S;
        const rx = 18 + hash(p * 31 + 11) * 42;
        const ry = 14 + hash(p * 37 + 13) * 34;
        const bright = (p % 2 === 0);
        [-S, 0, S].forEach(ox => {
          [-S, 0, S].forEach(oy => {
            if (px + ox < -rx || px + ox > S + rx || py + oy < -ry || py + oy > S + ry) return;
            ctx.fillStyle = bright ? 'rgba(255, 250, 240, 0.16)' : 'rgba(130, 108, 78, 0.13)';
            ctx.beginPath();
            ctx.ellipse(px + ox, py + oy, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            bctx.fillStyle = bright ? 'rgba(230, 230, 230, 0.24)' : 'rgba(85, 85, 85, 0.22)';
            bctx.beginPath();
            bctx.ellipse(px + ox, py + oy, rx, ry, 0, 0, Math.PI * 2);
            bctx.fill();
          });
        });
      }

      for (let g = 0; g < 1500; g++) {
        const gx = hash(g * 19 + 5) * S;
        const gy = hash(g * 29 + 9) * S;
        const r = 1.2 + hash(g * 31 + 17) * 2.8;
        const dark = (g % 2 === 0);
        ctx.fillStyle = dark ? 'rgba(92, 72, 46, 0.17)' : 'rgba(255, 250, 238, 0.20)';
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = dark ? 'rgb(82, 82, 82)' : 'rgb(228, 228, 228)';
        bctx.beginPath();
        bctx.arc(gx, gy, r, 0, Math.PI * 2);
        bctx.fill();
      }

      ctx.strokeStyle = 'rgba(82, 64, 42, 0.22)';
      ctx.lineWidth = 1.6;
      bctx.strokeStyle = 'rgb(52, 52, 52)';
      bctx.lineWidth = 2.0;
      for (let cr = 0; cr < 34; cr++) {
        let cx0 = hash(cr * 61 + 3) * S;
        let cy0 = hash(cr * 67 + 5) * S;
        ctx.beginPath();
        bctx.beginPath();
        ctx.moveTo(cx0, cy0);
        bctx.moveTo(cx0, cy0);
        for (let st = 0; st < 4; st++) {
          cx0 += (hash(cr * 17 + st * 5) - 0.35) * 28;
          cy0 += (hash(cr * 23 + st * 11) - 0.35) * 28;
          ctx.lineTo(cx0, cy0);
          bctx.lineTo(cx0, cy0);
        }
        ctx.stroke();
        bctx.stroke();
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      const bumpTex = new THREE.CanvasTexture(bcv);
      bumpTex.wrapS = THREE.RepeatWrapping;
      bumpTex.wrapT = THREE.RepeatWrapping;
      bumpTex.needsUpdate = true;
      _cobbleStoneMat = new THREE.MeshPhongMaterial({
        map: tex,
        bumpMap: bumpTex,
        bumpScale: 0.16,
        vertexColors: true,
        flatShading: true,
        shininess: 3,
        specular: 0x141414
      });
    } else {
      _cobbleStoneMat = new THREE.MeshPhongMaterial({ color: '#dcd0b8', vertexColors: true, flatShading: true, shininess: 0, specular: 0x000000 });
    }
    return _cobbleStoneMat;
  }

  function _mergeTexturedStoneGroup(rootGrp, mat, opts = {}) {
    if (!rootGrp) return rootGrp;
    const uvScale = opts.uvScale || 1.65;
    const registerWall = Boolean(opts.registerWall);
    const castShadow = opts.castShadow !== false;
    const receiveShadow = opts.receiveShadow !== false;

    const getLocalMat = (obj) => {
      if (typeof obj.updateMatrix === 'function') {
        obj.updateMatrix();
        if (obj.matrix && obj.matrix.elements) return obj.matrix;
      }
      return new THREE.Matrix4();
    };
    const getDet3 = (m) => {
      if (typeof m.determinant === 'function') return m.determinant();
      const e = m.elements;
      return e[0] * (e[5] * e[10] - e[6] * e[9])
           - e[4] * (e[1] * e[10] - e[2] * e[9])
           + e[8] * (e[1] * e[6]  - e[2] * e[5]);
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
          if (!(ch.geometry.userData && ch.geometry.userData._cached)) {
            disposableGeos.add(ch.geometry);
          }
        }
        if (ch.children && ch.children.length > 0) walk(ch, relMat);
      }
    };
    walk(rootGrp, new THREE.Matrix4());
    if (items.length === 0) return rootGrp;

    let totalVerts = 0;
    const prepared = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const src = it.mesh.geometry;
      const g = (src.index && typeof src.toNonIndexed === 'function') ? src.toNonIndexed() : src;
      const pos = g.attributes && g.attributes.position;
      if (!pos || pos.count < 3) {
        if (g !== src && typeof g.dispose === 'function') g.dispose();
        continue;
      }
      totalVerts += pos.count;
      const seedVal = (it.mesh.userData && it.mesh.userData.uvSeed !== undefined) ? it.mesh.userData.uvSeed : (i + 1);
      prepared.push({ g, owned: (g !== src), mat: it.mat, relMat: it.relMat, flip: getDet3(it.relMat) < 0, seed: seedVal });
    }
    if (totalVerts < 3) return rootGrp;

    const positions = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const colors = new Float32Array(totalVerts * 3);
    const tmpCol = new THREE.Color();
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
    let vOff = 0, uOff = 0;

    for (let p = 0; p < prepared.length; p++) {
      const item = prepared[p];
      const posAttr = item.g.attributes.position;
      const colAttr = item.g.attributes.color;
      if (item.mat && item.mat.color) tmpCol.copy(item.mat.color);
      else tmpCol.setRGB(1, 1, 1);
      const mr = tmpCol.r, mg = tmpCol.g, mb = tmpCol.b;
      const cnt = posAttr.count;
      const m = item.relMat;
      // 돌마다 고유 랜덤 UV 오프셋을 주어 인접 돌이 같은 무늬로 보이지 않게 분산
      const su = Math.abs(Math.sin(item.seed * 12.9898) * 43758.5453) % 1;
      const sv = Math.abs(Math.sin(item.seed * 78.233) * 43758.5453) % 1;

      for (let v = 0; v + 2 < cnt; v += 3) {
        const i0 = v;
        const i1 = item.flip ? v + 2 : v + 1;
        const i2 = item.flip ? v + 1 : v + 2;
        p0.set(posAttr.getX(i0), posAttr.getY(i0), posAttr.getZ(i0)).applyMatrix4(m);
        p1.set(posAttr.getX(i1), posAttr.getY(i1), posAttr.getZ(i1)).applyMatrix4(m);
        p2.set(posAttr.getX(i2), posAttr.getY(i2), posAttr.getZ(i2)).applyMatrix4(m);
        e1.subVectors(p1, p0);
        e2.subVectors(p2, p0);
        nrm.crossVectors(e1, e2);
        const ax = Math.abs(nrm.x), ay = Math.abs(nrm.y), az = Math.abs(nrm.z);

        const triPts = [p0, p1, p2];
        const triIdxs = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
          const vp = triPts[k];
          const vi = triIdxs[k];
          positions[vOff]     = vp.x;
          positions[vOff + 1] = vp.y;
          positions[vOff + 2] = vp.z;
          if (ay >= ax && ay >= az) {
            uvs[uOff]     = vp.x / uvScale + su;
            uvs[uOff + 1] = vp.z / uvScale + sv;
          } else if (ax >= ay && ax >= az) {
            uvs[uOff]     = vp.z / uvScale + su;
            uvs[uOff + 1] = vp.y / uvScale + sv;
          } else {
            uvs[uOff]     = vp.x / uvScale + su;
            uvs[uOff + 1] = vp.y / uvScale + sv;
          }
          if (colAttr) {
            colors[vOff]     = colAttr.getX(vi) * mr;
            colors[vOff + 1] = colAttr.getY(vi) * mg;
            colors[vOff + 2] = colAttr.getZ(vi) * mb;
          } else {
            colors[vOff]     = mr;
            colors[vOff + 1] = mg;
            colors[vOff + 2] = mb;
          }
          vOff += 3;
          uOff += 2;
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
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    if (registerWall && Array.isArray(wallMeshes)) wallMeshes.push(mergedMesh);

    while (rootGrp.children.length > 0) rootGrp.remove(rootGrp.children[0]);
    disposableGeos.forEach(g => { try { if (typeof g.dispose === 'function') g.dispose(); } catch (e) {} });
    rootGrp.add(mergedMesh);
    return rootGrp;
  }

  function _createRoundedStoneBlockGeo(w, h, d, seed = 1, axis = 'z') {
    if (typeof THREE === 'undefined' || typeof THREE.Shape !== 'function' || typeof THREE.ExtrudeGeometry !== 'function') {
      return new THREE.BoxGeometry(w, h, d);
    }
    const faceW = (axis === 'x') ? d : w;
    const faceH = h;
    const extrudeD = (axis === 'x') ? w : d;
    const bevS = Math.min(0.048, faceW * 0.16, faceH * 0.18);
    const bevT = Math.min(0.052, extrudeD * 0.24);
    const innerW = Math.max(0.04, faceW - bevS * 2);
    const innerH = Math.max(0.04, faceH - bevS * 2);
    const coreD = Math.max(0.03, extrudeD - bevT * 2);
    const r = Math.min(innerW, innerH) * 0.24;
    const hw = innerW * 0.5, hh = innerH * 0.5;

    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: coreD,
      bevelEnabled: true,
      bevelThickness: bevT,
      bevelSize: bevS,
      bevelSegments: 1,
      curveSegments: 2
    });
    geo.translate(0, 0, -coreD * 0.5);
    if (axis === 'x') geo.rotateY(Math.PI * 0.5);

    const posAttr = geo.attributes && geo.attributes.position;
    if (posAttr) {
      const jAmt = Math.min(0.013, faceW * 0.032, faceH * 0.038, extrudeD * 0.045);
      const hashV = (vx, vy, vz, ch) => {
        const qx = Math.round(vx * 80);
        const qy = Math.round(vy * 80);
        const qz = Math.round(vz * 80);
        const n = qx * 374761393 + qy * 668265263 + qz * 2147483647 + seed * 91 + ch * 131;
        const s = Math.sin(n * 0.0017) * 43758.5453;
        return (s - Math.floor(s)) - 0.5;
      };
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        posAttr.setXYZ(
          i,
          vx + hashV(vx, vy, vz, 1) * jAmt,
          vy + hashV(vx, vy, vz, 2) * jAmt,
          vz + hashV(vx, vy, vz, 3) * jAmt
        );
      }
      posAttr.needsUpdate = true;
    }
    if (typeof geo.computeVertexNormals === 'function') geo.computeVertexNormals();
    return geo;
  }

  function _buildTexturedStoneBrickShell(stoneGrp, w, h, d, baseY, seed, opts = {}) {
    const stonePalette = ['#f1e2c6', '#e4cfa8', '#d7bc8e', '#cbb082', '#ebd9b8', '#c1a272', '#dfcba3'];
    const mortarCol = '#9b886c';
    const offsetX = opts.offsetX || 0;
    const offsetZ = opts.offsetZ || 0;
    const hash = (n) => {
      const s = Math.sin(n * 79.3 + seed * 17.1) * 43758.5453;
      return s - Math.floor(s);
    };
    const mkCore = (bw, bh, bd, col, x, y, z, sd) => {
      const m = createLowPolyMesh(new THREE.BoxGeometry(bw, bh, bd), col, x, y, z, true);
      m.userData.uvSeed = sd;
      return m;
    };
    const mkStone = (bw, bh, bd, col, x, y, z, sd, rotZ = 0, axis = 'z') => {
      const geo = _createRoundedStoneBlockGeo(bw, bh, bd, sd, axis);
      const m = createLowPolyMesh(geo, col, x, y, z, true);
      if (rotZ) m.rotation.z = rotZ;
      m.userData.uvSeed = sd;
      return m;
    };

    // 1) 속채움 회반죽 코어 (돌 사이 틈새로 자연스럽게 비침)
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

    // 2) 불균일 층고 계산 (전체 높이 h에 정확히 합산)
    const numCourses = Math.max(4, Math.round(h / 0.48));
    const rawH = [];
    let rawSum = 0;
    for (let r = 0; r < numCourses; r++) {
      const rh = 0.40 + hash(seed + r * 23) * 0.18;
      rawH.push(rh);
      rawSum += rh;
    }
    const courseHeights = rawH.map(v => (v / rawSum) * h);
    const courseBottoms = [0];
    for (let r = 0; r < numCourses; r++) courseBottoms.push(courseBottoms[r] + courseHeights[r]);

    const isCutout = (lx, ly, isZFace, sideSign) => {
      if (!(isZFace && sideSign === 1)) return false;
      if (opts.openFront && Math.abs(lx) < 1.94 && ly < 2.66) return true;
      if (opts.closedShop && Math.abs(lx) < 1.62 && ly < 2.56) return true;
      if (typeof opts.doorX === 'number' && Math.abs(lx - opts.doorX) < 0.80 && ly < 2.38) return true;
      if (opts.winCutout && Math.abs(lx - opts.winCutout.x) < 0.52 && Math.abs(ly - opts.winCutout.y) < 0.54) return true;
      return false;
    };

    const layFace = (spanLen, fixedHalf, isZFace, sideSign) => {
      const fAxis = isZFace ? 'z' : 'x';
      for (let row = 0; row < numCourses; row++) {
        const ch = courseHeights[row];
        const cyRel = courseBottoms[row] + ch * 0.5;
        const cy = baseY + cyRel;
        const stagger = (row % 2 === 1) ? 0.34 : 0.0;
        let cursor = -spanLen * 0.5;
        let colIdx = 0;

        if (stagger > 0.05) {
          const bw0 = 0.68 + hash(seed + row * 19 + sideSign) * 0.24;
          const bc0 = cursor + bw0 * 0.5;
          cursor += bw0 + 0.025;
          if (!isCutout(bc0, cyRel, isZFace, sideSign)) {
            const s0 = seed + row * 37 + (isZFace ? 11 : 29) + sideSign * 7;
            const bd0 = 0.24 + hash(s0 + 1) * 0.08;
            const col0 = stonePalette[Math.floor(hash(s0 + 2) * stonePalette.length) % stonePalette.length];
            const surf0 = fixedHalf - bd0 * 0.18;
            stoneGrp.add(mkStone(
              isZFace ? bw0 : bd0, ch * 0.92, isZFace ? bd0 : bw0, col0,
              offsetX + (isZFace ? bc0 : sideSign * surf0),
              cy,
              offsetZ + (isZFace ? sideSign * surf0 : bc0),
              s0, isZFace ? (hash(s0 + 3) - 0.5) * 0.035 : 0, fAxis
            ));
          }
        }

        while (cursor < spanLen * 0.5 - 0.14) {
          const s = seed + row * 61 + colIdx * 17 + (isZFace ? 100 : 400) + sideSign * 23;
          const remain = spanLen * 0.5 - cursor;
          const rawW = (colIdx === 0 || remain < 1.15) ? (0.64 + hash(s) * 0.34) : (0.48 + hash(s) * 0.64);
          const bw = (remain < 1.05) ? remain : Math.min(rawW, remain - 0.03);
          const bc = cursor + bw * 0.5;
          cursor += bw + 0.025;
          colIdx++;
          if (bw < 0.22 || isCutout(bc, cyRel, isZFace, sideSign)) continue;

          // ~22% 셀은 작은 납작 끼움돌 2개로 상하 분할
          if (ch >= 0.45 && bw >= 0.58 && hash(s + 11) < 0.22) {
            const rSplit = 0.45 + hash(s + 12) * 0.12;
            const hTop = ch * (1 - rSplit) * 0.90;
            const hBot = ch * rSplit * 0.90;
            [
              { yOff: (ch * rSplit) * 0.5, bh: hTop, subS: s * 3 + 1 },
              { yOff: -(ch * (1 - rSplit)) * 0.5, bh: hBot, subS: s * 3 + 2 }
            ].forEach(sub => {
              const bd = 0.22 + hash(sub.subS) * 0.09;
              const bCol = stonePalette[Math.floor(hash(sub.subS + 5) * stonePalette.length) % stonePalette.length];
              const surf = fixedHalf - bd * 0.18;
              stoneGrp.add(mkStone(
                isZFace ? bw : bd, sub.bh, isZFace ? bd : bw, bCol,
                offsetX + (isZFace ? bc : sideSign * surf),
                cy + sub.yOff + (hash(sub.subS + 7) - 0.5) * 0.015,
                offsetZ + (isZFace ? sideSign * surf : bc),
                sub.subS, isZFace ? (hash(sub.subS + 9) - 0.5) * 0.04 : 0, fAxis
              ));
            });
          } else {
            const bd = 0.22 + hash(s + 4) * 0.10;
            const bCol = stonePalette[Math.floor(hash(s + 5) * stonePalette.length) % stonePalette.length];
            const surf = fixedHalf - bd * 0.18;
            stoneGrp.add(mkStone(
              isZFace ? bw : bd, ch * (0.89 + hash(s + 6) * 0.09), isZFace ? bd : bw, bCol,
              offsetX + (isZFace ? bc : sideSign * surf),
              cy + (hash(s + 7) - 0.5) * 0.018,
              offsetZ + (isZFace ? sideSign * surf : bc),
              s, isZFace ? (hash(s + 8) - 0.5) * 0.04 : 0, fAxis
            ));
          }
        }
      }
    };

    layFace(w, d * 0.5, true,  1);
    layFace(w, d * 0.5, true, -1);
    if (!opts.skipLeft)  layFace(d, w * 0.5, false, -1);
    if (!opts.skipRight) layFace(d, w * 0.5, false,  1);

    // 3) 2층 전면 돌벽 파라펫 (2단 비정형 둥근 석재)
    if (!opts.skipParapet) {
      const pz = offsetZ + d * 0.5 - 0.17;
      for (let pr = 0; pr < 2; pr++) {
        let pxCur = -w * 0.5;
        let pc = 0;
        const py = baseY + h + 0.14 + pr * 0.28;
        while (pxCur < w * 0.5 - 0.12) {
          const ps = seed + 500 + pr * 41 + pc * 13;
          const rem = w * 0.5 - pxCur;
          const pw = (rem < 1.1) ? rem : Math.min(0.68 + hash(ps) * 0.45, rem - 0.03);
          const pCol = stonePalette[Math.floor(hash(ps + 3) * stonePalette.length) % stonePalette.length];
          stoneGrp.add(mkStone(pw, 0.26, 0.34 + (hash(ps + 4) - 0.5) * 0.04, pCol, offsetX + pxCur + pw * 0.5, py, pz, ps, (hash(ps + 5) - 0.5) * 0.03, 'z'));
          pxCur += pw + 0.025;
          pc++;
        }
      }
    }
  }

  function _createIrregularCobbleGeo(rx, rz, thickness, seed = 1) {
    const hash = (n) => {
      const s = Math.sin(n * 113.7 + seed * 29.3) * 43758.5453;
      return s - Math.floor(s);
    };
    const sides = 5 + (Math.abs(seed) % 3); // 5·6·7각형 비정형 자연 판석
    const shape = new THREE.Shape();
    const a0 = hash(1) * Math.PI * 2;
    for (let i = 0; i < sides; i++) {
      const ang = a0 + (i / sides) * Math.PI * 2 + (hash(10 + i) - 0.5) * (Math.PI / sides) * 0.65;
      const radMod = 0.74 + hash(30 + i) * 0.42;
      const px = Math.cos(ang) * rx * radMod;
      const py = Math.sin(ang) * rz * radMod;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.028,
      bevelSegments: 1,
      curveSegments: 1
    });
    geo.rotateX(-Math.PI * 0.5);
    return geo;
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
    const t = tones[key];
    let mat;
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = t.base;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 8) {
        ctx.fillStyle = (i % 16 === 0) ? t.warp : t.weft;
        ctx.globalAlpha = 0.34;
        ctx.fillRect(i, 0, 3, 256);
        ctx.fillRect(0, i, 256, 3);
      }
      ctx.globalAlpha = 1.0;
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      tex.needsUpdate = true;
      mat = new THREE.MeshPhongMaterial({
        map: tex,
        side: THREE.DoubleSide,
        flatShading: true,
        shininess: 0,
        specular: 0x000000
      });
    } else {
      mat = new THREE.MeshPhongMaterial({ color: t.base, side: THREE.DoubleSide, flatShading: true, shininess: 0 });
    }
    _burlapMatCache[key] = mat;
    return mat;
  }

  function _createDrapedCanopyMesh(w, d, mat, seed = 1, sagAmt = 0.12) {
    const geo = new THREE.PlaneGeometry(w, d, 6, 4);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const nx = vx / (w * 0.5);
      const nz = vz / (d * 0.5);
      const sag = (1 - Math.abs(nx) * 0.45) * (1 - nz * nz * 0.55) * sagAmt;
      const ripple = Math.sin(vx * 2.4 + vz * 1.9 + seed) * 0.025;
      pos.setY(i, -sag + ripple);
    }
    const nonIdx = geo.toNonIndexed();
    nonIdx.computeVertexNormals();
    geo.dispose();
    const m = new THREE.Mesh(nonIdx, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  const _emblemTexCache = {};
  function _drawShopEmblemTexture(symbolKey) {
    const key = String(symbolKey || 'milk');
    if (_emblemTexCache[key]) return _emblemTexCache[key];
    if (typeof document === 'undefined' || typeof THREE === 'undefined' || typeof THREE.CanvasTexture !== 'function') return null;
    try {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const ctx = cv.getContext('2d');
      // 1세기 낡은 목재 간판 판자(글자 없이 그림만!)
      ctx.fillStyle = '#6f4320';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#855228';
      ctx.fillRect(10, 10, 236, 236);
      ctx.strokeStyle = '#4a2a11';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 240, 240);
      // 판자 나뭇결 & 모서리 철못
      ctx.strokeStyle = 'rgba(60, 32, 12, 0.35)';
      ctx.lineWidth = 3;
      [68, 128, 188].forEach(y => { ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(244, y); ctx.stroke(); });
      [[24, 24], [232, 24], [24, 232], [232, 232]].forEach(([nx, ny]) => {
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.arc(nx, ny, 7, 0, Math.PI * 2); ctx.fill();
      });

      // 판매 물건 상징 그림만 중앙에 배치 (텍스트 없음)
      ctx.save();
      ctx.translate(128, 128);
      if (key === 'milk') {
        // 흰 도기 우유병 + 둥근 손잡이 + 우유 방울
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.ellipse(0, 26, 48, 56, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-22, -62, 44, 52);
        ctx.beginPath(); ctx.ellipse(0, -64, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.arc(38, -22, 22, -1.2, 1.3); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(-44, -18, 12, 0, Math.PI * 2); ctx.fill();
      } else if (key === 'fish') {
        // 갈릴리 바다 물고기
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(64, 0);
        ctx.quadraticCurveTo(10, -52, -52, -12);
        ctx.lineTo(-82, -38);
        ctx.lineTo(-74, 0);
        ctx.lineTo(-82, 38);
        ctx.lineTo(-52, 12);
        ctx.quadraticCurveTo(10, 52, 64, 0);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath(); ctx.ellipse(10, 12, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(34, -8, 7, 0, Math.PI * 2); ctx.fill();
      } else if (key === 'grain') {
        // 교차된 황금 밀 이삭 두 줄기
        [-0.35, 0.35].forEach(ang => {
          ctx.save(); ctx.rotate(ang);
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(0, -64); ctx.stroke();
          ctx.fillStyle = '#facc15';
          for (let i = -4; i <= 1; i++) {
            ctx.beginPath(); ctx.ellipse(-14, i * 15, 12, 6, -0.5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse( 14, i * 15, 12, 6,  0.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        });
        ctx.fillStyle = '#b45309'; ctx.fillRect(-20, 32, 40, 12);
      } else if (key === 'cloth') {
        // 1세기 유대 직물 두루마리 + 붉은 옷감
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-66, -24); ctx.lineTo(-28, -56); ctx.lineTo(28, -56); ctx.lineTo(66, -24);
        ctx.lineTo(48, 8); ctx.lineTo(32, -4); ctx.lineTo(32, 68); ctx.lineTo(-32, 68);
        ctx.lineTo(-32, -4); ctx.lineTo(-48, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.fillRect(-32, 16, 64, 14);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(-10, -56, 20, 12);
      } else if (key === 'oil') {
        // 토기 기름병 + 초록 올리브 가지
        ctx.fillStyle = '#c26533';
        ctx.beginPath(); ctx.ellipse(-12, 24, 42, 50, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-26, -46, 28, 36);
        ctx.fillStyle = '#a3e635';
        ctx.beginPath(); ctx.ellipse(42, -16, 18, 26, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4d7c0f';
        ctx.beginPath(); ctx.ellipse(48, 28, 16, 22, -0.3, 0, Math.PI * 2); ctx.fill();
      } else if (key === 'bakery') {
        // 구운 보리빵 2덩이 + 무화과/포도
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(-14, 18, 56, 36, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-40, 8); ctx.lineTo(-10, 28); ctx.moveTo(-10, 2); ctx.lineTo(18, 22); ctx.stroke();
        ctx.fillStyle = '#7e22ce';
        [[-36, -34], [-14, -44], [8, -32]].forEach(([px, py]) => {
          ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
        });
      } else if (key === 'pottery') {
        // 양손잡이 테라코타 암포라
        ctx.fillStyle = '#c26533';
        ctx.beginPath(); ctx.ellipse(0, 20, 44, 54, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-18, -56, 36, 36);
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(-28, -64, 56, 14);
        ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(-34, -22, 18, 1.4, 4.7); ctx.stroke();
        ctx.beginPath(); ctx.arc( 34, -22, 18, -1.6, 1.7); ctx.stroke();
      } else if (key === 'craft') {
        // 마을살림 공방: 목공 망치 + 도자기 항아리 + 금빛 장식
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-14, -8, 18, 62);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-44, -36, 74, 30);
        ctx.fillStyle = '#c26533';
        ctx.beginPath(); ctx.ellipse(26, 22, 22, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(14, -10, 24, 9);
      } else {
        // 향신료 절구 + 색색 향신료
        ctx.fillStyle = '#d6b68c';
        ctx.beginPath();
        ctx.moveTo(-54, -4); ctx.lineTo(54, -4); ctx.lineTo(38, 54); ctx.lineTo(-38, 54); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(-22, -10, 22, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc( 16, -12, 22, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#65a30d'; ctx.beginPath(); ctx.arc(  0, -24, 18, Math.PI, 0); ctx.fill();
      }
      ctx.restore();
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      _emblemTexCache[key] = tex;
      return tex;
    } catch (e) {
      return null;
    }
  }

  function _createHangingEmblemSign(symbolKey) {
    const sg = new THREE.Group();
    const wood = '#5c3114';
    const arm = createLowPolyMesh(new THREE.BoxGeometry(0.10, 0.10, 0.85), wood, 0, 0.48, 0.35, false);
    const brace = createLowPolyMesh(new THREE.BoxGeometry(0.08, 0.08, 0.56), wood, 0, 0.30, 0.16, false);
    brace.rotation.x = -0.68;
    const plaqueTex = _drawShopEmblemTexture(symbolKey);
    const plaqueMat = plaqueTex
      ? new THREE.MeshPhongMaterial({ map: plaqueTex, flatShading: true, shininess: 0 })
      : new THREE.MeshPhongMaterial({ color: 0x855228, flatShading: true });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.78, 0.78), plaqueMat);
    plaque.position.set(0, -0.02, 0.44);
    plaque.castShadow = true;
    sg.add(arm, brace, plaque);
    return sg;
  }

  function _createWallEmblemPlaque(symbolKey) {
    const pg = new THREE.Group();
    const frame = createLowPolyMesh(new THREE.BoxGeometry(1.04, 1.04, 0.06), '#5c3114', 0, 0, -0.02, false);
    const tex = _drawShopEmblemTexture(symbolKey);
    const mat = tex
      ? new THREE.MeshPhongMaterial({ map: tex, flatShading: true, shininess: 0 })
      : new THREE.MeshPhongMaterial({ color: 0x855228, flatShading: true });
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.08), mat);
    face.castShadow = true;
    pg.add(frame, face);
    return pg;
  }

  const MiracleMpVillage = {
    FUTURE_SHOP_SLOTS,
    DECORATIVE_STREET_BUILDINGS,
    VILLAGER_CUSTOMERS,
    _withSubjectParticle,
    PROJECTS,
    PROJECT_ORDER,
    SHOPS_ORDER,
    BULLETIN_POS,
    GOODS_META,
    GOODS_ORDER,
    SHOP_TO_GOOD,
    ACTIVITY_SPOTS,
    TEMPLE_TARGET_TALENTS,
    TEMPLE_MAX_STAGE,
    TEMPLE_STEP_TALENTS,
    TEMPLE_META,
    DORCAS_TARGET_TALENTS,
    DORCAS_RESPAWN_DAYS,
    DORCAS_META,
    RANDOM_EVENT_DEFS,
    SHEEP_SCATTER_MAX_LEAD,
    SEED_UNIT_COST,
    SEED_BUNDLE_COST,
    SEED_BUNDLE_QTY,
    FARM_GROW_DURATION_SEC,
    FEAST_INVITE_COST,
    FEAST_GATE_POS,
    VILLAGE_RATING_TIERS,
    DECORATIONS,
    DECOR_ORDER,
    FOOTPRINT_ORDER,
    FARM_STEPS,
    PRAISE_BADGES,

    roomId: '광릉내 어린이',
    resetEpoch: 0,
    adminBonusTalents: 0,
    firebaseHydrated: false,
    lastCloudSyncAt: 0,
    contribDirty: false,
    activeFocusBuildId: 'rock_house',
    currentJournalTab: 'coop',
    journalPageByTab: { coop: 0, footprints: 0, service: 0, news: 0 },
    _journalSinglePage: false,
    _journalFlipDir: '',
    selectedFootprintId: null,

    contribs: {},
    footprints: {},
    decorations: {},
    farm: { cycle: 0, step: 0, subProgress: 0, rockMask: 0, vineMask: 0, growStartAt: 0, matureNotifiedCycle: -1, updatedAt: 0 },
    feastParty: { resetEpoch: 0, inviteCount: 0, activeDayIndex: -1, extraWave: 0, lastInvitedAt: 0, lastInvitedBy: '', historyTs: [] },
    dorcas: { resetEpoch: 0, cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1, lastOfferedAt: 0, lastAlertedCycle: 1, updatedAt: 0 },
    randomEvent: { resetEpoch: 0, seq: 0, active: false, eventId: '', triggerDay: -1, triggerProgress: 0.25, nextTriggerDay: -1, nextTriggerProgress: 0.25, seed: 1, totalCount: 10, rescuedMap: {}, rewardedSeq: 0, completedCount: 0, totalRewardTalents: 0, lastAlertedSeq: 0, lastCelebratedSeq: 0, updatedAt: 0 },
    rating: { resetEpoch: 0, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, dorcasOfferCount: 0, offerEvents: [], lastGradeIndex: 0, updatedAt: 0 },
    news: [],
    treasury: { talents: 0, totalEarned: 0, offeredToTemple: 0, offeredToDorcas: 0, spentOnDecor: 0, spentOnSeeds: 0, spentOnFeast: 0 },

    bag: {
      wood: 0,
      stone: 0,
      fish: 0,
      wheat: 0,
      milk: 0,
      wool: 0,
      seed: 0,
      waterBucket: 0
    },
    harvestOrder: [],
    maxCarryWood: 8,
    maxCarryStone: 8,
    maxCarryGoods: 8,
    maxCarrySeed: 9,
    maxCarryWater: 3,
    fishingHits: 0,
    mpFishing: null,
    dorcasOfferDraft: 0,
    dorcasCutscene: null,
    dorcasBoxGroup: null,
    dorcasBeacon: null,
    dorcasLabel: null,
    _dorcasRespawnCheckAccum: 0,
    localLeadingSheepIds: [],
    _randomEventCheckAccum: 0,
    _scatterLabels: {},
    _scatterRings: {},
    _penDropoffRing: null,
    _randomEventAlertTimer: null,
    _mpFishHandledPointer: false,
    _mpFishKeyBound: false,

    // 3D 런타임 참조 & 동적 물리 추적 배열
    houseSiteGroup: null,
    houseGroup: null,
    houseRing: null,
    houseLabel: null,
    houseBuiltStage: -1,
    _houseDynPlatforms: [],
    _houseDynColliders: [],
    _houseDynWallMeshes: [],
    _houseDynLadders: [],

    shopRefs: {},
    _shopDynColliders: {},
    _shopDynPlatforms: {},
    _shopDynLadders: {},
    futureShopRefs: [],
    _futureShopDynColliders: [],
    _marketStreetGroup: null,
    _marketStreetDynColliders: [],
    _marketStreetDynPlatforms: [],
    _marketStreetDynLadders: [],

    bulletinGroup: null,
    bulletinBoards: [],
    bulletinLabel: null,
    bulletinTexture: null,
    bulletinCanvas: null,
    _bulletinSig: '',
    bulletinTasksCanvas: null,
    bulletinTasksTexture: null,
    _bulletinTasksSig: '',
    bulletinNewsCanvas: null,
    bulletinNewsTexture: null,
    _bulletinNewsSig: '',

    // 2단계 3D 런타임 참조
    fishingGroup: null,
    fishingBobber: null,
    fishingRing: null,
    fishingLabel: null,
    _fishingUnlockState: null,

    farmGroup: null,
    farmModelGroup: null,
    farmLabel: null,
    wellLabel: null,
    wellDrawAnim: { active: false, elapsed: 0, duration: 1.65, splashed: false, nextDropAt: 0.80, holdFilledTimer: 0 },
    seedBushes: [],
    _farmRenderSig: '',
    _farmWheatMeshes: [],
    _farmRockTargets: [],
    _farmVineTargets: [],

    pastureGroup: null,
    pastureSheep: [],
    pastureShepherd: null,
    pastureCampfire: null,
    pastureGateOpenRatio: 0.78,
    pastureLabel: null,
    _pastureSig: '',
    _lastPasturePhaseKey: '',
    _pastureWallColliders: [],

    customerNpcs: [],
    _customerSaleTimers: {},
    _activeShopperIdx: -1,
    _activeOuterBuyer: null,
    _nextShopperCooldown: 5.0,
    _nextShopperCursor: 0,
    _nextShopCursor: 0,
    _outerSyncAccum: 0,

    templeGroup: null,
    templeModelGroup: null,
    templeOfferBoxGroup: null,
    templeOfferRing: null,
    templeLabel: null,
    templeOfferLabel: null,
    templeBuiltStage: -1,
    templeOfferDraft: 0,
    _templeDynColliders: [],
    _templeDynPlatforms: [],
    _templeDynWallMeshes: [],
    _templeFireProps: [],

    decorRootGroup: null,
    decorBraziers: [],
    _decorDynColliders: [],
    _decorDynPlatforms: [],
    _decorDynWallMeshes: [],
    _shopDynWallMeshes: {},
    _marketStreetDynWallMeshes: [],
    _registeredBrazierLightSlots: null,
    _registeredFeastLightSlots: null,
    _registeredInteriorLightSlots: null,
    _landmarkTreeGroup: null,
    _landmarkTreeGrowAnim: null,
    _decorBuiltSig: '',
    _craftShopAutoZoneInside: false,
    _craftShopAutoWarmup: 1.0,
    _activeLocationPillar: null,
    feastGuestGroup: null,
    feastGuests: [],
    _feastGuestsActiveSig: '',
    _feastGuestsWasActive: false,
    _ratingTickAccum: 0,
    _ratingCloudSyncAccum: 0,
    _farmGrowingStalks: [],
    _farmMatureNotifiedKey: '',
    craftShopRef: null,
    currentCraftShopTab: 'flowers',
    craftShopPage: 0,
    craftShopSelectedIdx: 0,

    getDecorProgress(decorId) {
      const d = DECORATIONS[decorId];
      if (!d) {
        return {
          count: 0, maxSteps: 0, completed: false, pct: 0,
          spentCost: 0, totalCost: 0, nextStepIndex: -1, nextStepLabel: '', nextStepCost: 0
        };
      }
      const steps = Array.isArray(d.steps) && d.steps.length > 0 ? d.steps : [{ label: d.name, cost: d.cost || 0 }];
      const maxSteps = steps.length;
      const raw = this.decorations && this.decorations[decorId];
      let count = 0;
      if (raw) {
        if (typeof raw === 'object' && typeof raw.count === 'number') {
          count = Math.max(0, Math.min(maxSteps, Math.floor(raw.count)));
        } else if (typeof raw === 'number') {
          count = Math.max(0, Math.min(maxSteps, Math.floor(raw)));
        } else {
          count = maxSteps;
        }
      }
      let spentCost = 0;
      let totalCost = 0;
      for (let i = 0; i < maxSteps; i++) {
        const sc = Math.max(0, Number(steps[i].cost) || 0);
        totalCost += sc;
        if (i < count) spentCost += sc;
      }
      const completed = count >= maxSteps;
      const nextStepIndex = completed ? -1 : count;
      return {
        count,
        maxSteps,
        completed,
        pct: Math.round((count / Math.max(1, maxSteps)) * 100),
        spentCost,
        totalCost,
        nextStepIndex,
        nextStepLabel: completed ? '' : String(steps[nextStepIndex].label || `${nextStepIndex + 1}단계`),
        nextStepCost: completed ? 0 : Math.max(0, Number(steps[nextStepIndex].cost) || 0)
      };
    },

    _getDecorSig() {
      return DECOR_ORDER.map(d => `${d}:${this.getDecorProgress(d).count}`).join(',');
    },

    sanitizeFirebaseKey(raw) {
      const cleaned = String(raw || '').trim()
        .replace(/[.#$\[\]/\s]+/g, '_')
        .replace(/^_+|_+$/g, '');
      return cleaned.slice(0, 48) || 'anon_player';
    },

    getMyPlayerName() {
      if (typeof explorerDisplayName !== 'undefined' && explorerDisplayName) return String(explorerDisplayName).trim();
      if (window.explorerName) return String(window.explorerName).replace(/\([^)]*\)$/, '').trim() || String(window.explorerName);
      return '대원';
    },

    getMyPlayerKey() {
      const rawId = (window.explorerName && String(window.explorerName).trim())
        || (window.MiracleMultiplayer && window.MiracleMultiplayer.peerId)
        || 'player';
      return this.sanitizeFirebaseKey(rawId);
    },

    getRoomStorageKey() {
      return 'ep4_mp_village_v1_' + encodeURIComponent(this.roomId || 'default');
    },

    getBagStorageKey() {
      return 'ep4_mp_bag_v1_' + encodeURIComponent(this.roomId || 'default') + '_' + this.getMyPlayerKey();
    },

    _createEmptyContrib(name) {
      return {
        name: name || this.getMyPlayerName(),
        resetEpoch: this.resetEpoch,
        builds: {
          rock_house: { wood: 0, stone: 0 },
          shop_milk:  { wood: 0, stone: 0 },
          shop_fish:  { wood: 0, stone: 0 },
          shop_grain: { wood: 0, stone: 0 },
          shop_cloth: { wood: 0, stone: 0 }
        },
        delivered: { milk: 0, fish: 0, wheat: 0, wool: 0 },
        sold: { milk: 0, fish: 0, wheat: 0, wool: 0 },
        soldNight: { milk: 0, fish: 0, wheat: 0, wool: 0 },
        offeredTalents: 0,
        offeredDorcas: 0,
        spentOnSeeds: 0,
        spentOnFeast: 0,
        actions: { build: 0, farm: 0, fish: 0, livestock: 0, deliver: 0, offer: 0, decor: 0, dorcas: 0 },
        updatedAt: Date.now()
      };
    },

    _ensureContribRecord(key, displayName) {
      if (!this.contribs[key] || typeof this.contribs[key] !== 'object') {
        this.contribs[key] = this._createEmptyContrib(displayName || key);
      }
      const rec = this.contribs[key];
      if (!rec.builds || typeof rec.builds !== 'object') rec.builds = {};
      PROJECT_ORDER.forEach(pid => {
        if (!rec.builds[pid] || typeof rec.builds[pid] !== 'object') {
          rec.builds[pid] = { wood: 0, stone: 0 };
        }
        rec.builds[pid].wood = Math.max(0, Number(rec.builds[pid].wood) || 0);
        rec.builds[pid].stone = Math.max(0, Number(rec.builds[pid].stone) || 0);
      });
      if (!rec.delivered || typeof rec.delivered !== 'object') rec.delivered = {};
      if (!rec.sold || typeof rec.sold !== 'object') rec.sold = {};
      if (!rec.soldNight || typeof rec.soldNight !== 'object') rec.soldNight = {};
      GOODS_ORDER.forEach(gid => {
        rec.delivered[gid] = Math.max(0, Number(rec.delivered[gid]) || 0);
        rec.sold[gid] = Math.max(0, Number(rec.sold[gid]) || 0);
        rec.soldNight[gid] = Math.min(rec.sold[gid], Math.max(0, Number(rec.soldNight[gid]) || 0));
      });
      rec.offeredTalents = Math.max(0, Number(rec.offeredTalents) || 0);
      rec.offeredDorcas = Math.max(0, Number(rec.offeredDorcas) || 0);
      rec.spentOnSeeds = Math.max(0, Number(rec.spentOnSeeds) || 0);
      rec.spentOnFeast = Math.max(0, Number(rec.spentOnFeast) || 0);
      if (!rec.actions || typeof rec.actions !== 'object') rec.actions = {};
      ['build', 'farm', 'fish', 'livestock', 'deliver', 'offer', 'decor', 'dorcas'].forEach(ak => {
        rec.actions[ak] = Math.max(0, Number(rec.actions[ak]) || 0);
      });
      if (typeof rec.resetEpoch !== 'number') rec.resetEpoch = this.resetEpoch;
      if (displayName) rec.name = displayName;
      return rec;
    },

    _farmTupleVal(f) {
      if (!f || typeof f !== 'object') return 0;
      const c = Math.max(0, Number(f.cycle) || 0);
      const s = Math.max(0, Math.min(4, Number(f.step) || 0));
      const p = Math.max(0, Number(f.subProgress) || 0);
      return c * 100 + s * 10 + p;
    },

    _countBitMask(mask, maxBits = FARM_ROCK_POINTS.length) {
      let cnt = 0;
      const m = Number(mask) || 0;
      for (let i = 0; i < maxBits; i++) {
        if ((m & (1 << i)) !== 0) cnt++;
      }
      return cnt;
    },

    _getEffectiveFarmMask(farmObj, targetStep, maskKey, count) {
      const f = farmObj || this.farm || {};
      if ((Number(f.step) || 0) !== targetStep) return 0;
      const fullMask = (1 << count) - 1;
      let mask = (Math.max(0, Math.floor(Number(f[maskKey]) || 0))) & fullMask;
      if (mask === 0) {
        const legacySub = Math.max(0, Math.min(count, Math.floor(Number(f.subProgress) || 0)));
        if (legacySub > 0) {
          mask = (1 << legacySub) - 1;
        }
      }
      return mask;
    },

    _getEffectiveFarmRockMask(farmObj) {
      return this._getEffectiveFarmMask(farmObj, 0, 'rockMask', FARM_ROCK_POINTS.length);
    },

    _getEffectiveFarmVineMask(farmObj) {
      return this._getEffectiveFarmMask(farmObj, 1, 'vineMask', FARM_VINE_POINTS.length);
    },

    _findNearestFarmTarget(points, mask, px, pz) {
      const clearedCount = this._countBitMask(mask, points.length);
      const fm = ACTIVITY_SPOTS.farm.pos;
      let nearest = null;
      let bestDist = Infinity;
      for (let i = 0; i < points.length; i++) {
        if ((mask & (1 << i)) !== 0) continue;
        const pt = points[i];
        const rx = Array.isArray(pt) ? pt[0] : pt.x;
        const rz = Array.isArray(pt) ? pt[1] : pt.z;
        const wx = fm.x + rx;
        const wz = fm.z + rz;
        const dist = Math.hypot(px - wx, pz - wz);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = { idx: i, wx, wz, dist, meta: Array.isArray(pt) ? null : pt };
        }
      }
      return {
        mask,
        clearedCount,
        remainingCount: points.length - clearedCount,
        nearest
      };
    },

    _findNearestFarmRock(px, pz) {
      return this._findNearestFarmTarget(FARM_ROCK_POINTS, this._getEffectiveFarmRockMask(this.farm), px, pz);
    },

    _findNearestFarmVine(px, pz) {
      return this._findNearestFarmTarget(FARM_VINE_POINTS, this._getEffectiveFarmVineMask(this.farm), px, pz);
    },

    initRoom(roomId) {
      this.roomId = String(roomId || '광릉내 어린이').trim().slice(0, 16) || '광릉내 어린이';
      this.resetEpoch = 0;
      this.adminBonusTalents = 0;
      this.firebaseHydrated = false;
      this.lastCloudSyncAt = 0;
      this.contribDirty = false;
      this.contribs = {};
      this.footprints = {};
      this.decorations = {};
      this.farm = { cycle: 0, step: 0, subProgress: 0, rockMask: 0, vineMask: 0, growStartAt: 0, matureNotifiedCycle: -1, updatedAt: Date.now() };
      this.feastParty = { resetEpoch: 0, inviteCount: 0, activeDayIndex: -1, extraWave: 0, lastInvitedAt: 0, lastInvitedBy: '', historyTs: [] };
      this.dorcas = { resetEpoch: 0, cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1, lastOfferedAt: 0, lastAlertedCycle: 1, updatedAt: Date.now() };
      this.randomEvent = this._createDefaultRandomEventState(0);
      this.rating = { resetEpoch: 0, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, dorcasOfferCount: 0, offerEvents: [], lastGradeIndex: 0, updatedAt: Date.now() };
      this.news = [];
      this.treasury = { talents: 0, totalEarned: 0, offeredToTemple: 0, offeredToDorcas: 0, spentOnDecor: 0, spentOnSeeds: 0, spentOnFeast: 0 };
      this.bag = { wood: 0, stone: 0, fish: 0, wheat: 0, milk: 0, wool: 0, seed: 0, waterBucket: 0 };
      this.harvestOrder = [];
      this.bagUpdatedAt = 0;
      this.bagDirty = false;
      this._lastSavedBagSig = this._getBagSignature();
      this.fishingHits = 0;
      this.dorcasOfferDraft = 0;
      this.dorcasCutscene = null;
      this._dorcasRespawnCheckAccum = 0;
      this.localLeadingSheepIds = [];
      this._randomEventCheckAccum = 0;
      this.selectedFootprintId = null;
      this._customerSaleTimers = {};
      this._craftShopAutoZoneInside = false;
      this._craftShopAutoWarmup = 1.0;
      this._ratingTickAccum = 0;
      this._ratingCloudSyncAccum = 0;
      this._farmMatureNotifiedKey = '';
      this.wellDrawAnim = { active: false, elapsed: 0, duration: 1.65, splashed: false, nextDropAt: 0.80, holdFilledTimer: 0 };

      this.loadLocalState();
      this._ensureContribRecord(this.getMyPlayerKey(), this.getMyPlayerName());
      this.getEconomySummary();
      this._syncLegacyMpMissionFields();

      if (window.MiracleMultiplayer && window.MP_FIREBASE_DB_URL && typeof fetch === 'function') {
        this.hydrateFromFirebase();
      }
    },

    _getBagSignature() {
      const b = this.bag || {};
      const gParts = GOODS_ORDER.map(k => Math.max(0, Number(b[k]) || 0));
      const ho = Array.isArray(this.harvestOrder) ? this.harvestOrder.join(',') : '';
      return `${Math.max(0, Number(b.wood) || 0)}|${Math.max(0, Number(b.stone) || 0)}|${Math.max(0, Number(b.seed) || 0)}|${Math.max(0, Number(b.waterBucket) || 0)}|${gParts.join(',')}|${ho}`;
    },

    _applyBagSnapshot(bd) {
      if (!bd || typeof bd !== 'object') return;
      this.bag.wood = Math.min(this.maxCarryWood, Math.max(0, Number(bd.wood) || 0));
      this.bag.stone = Math.min(this.maxCarryStone, Math.max(0, Number(bd.stone) || 0));
      GOODS_ORDER.forEach(k => {
        this.bag[k] = Math.min(this.maxCarryGoods, Math.max(0, Number(bd[k]) || 0));
      });
      this.bag.seed = Math.min(this.maxCarrySeed, Math.max(0, Number(bd.seed) || 0));
      this.bag.waterBucket = Math.min(this.maxCarryWater, Math.max(0, Number(bd.waterBucket) || 0));
      this.harvestOrder = Array.isArray(bd.harvestOrder)
        ? bd.harvestOrder.filter(k => GOODS_ORDER.includes(k) && (Number(this.bag[k]) || 0) > 0)
        : [];
      this.bagUpdatedAt = Math.max(this.bagUpdatedAt || 0, Number(bd.updatedAt) || Date.now());
      this._lastSavedBagSig = this._getBagSignature();
      this._syncLegacyMpMissionFields();
    },

    loadLocalState() {
      try {
        const raw = localStorage.getItem(this.getRoomStorageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            this.resetEpoch = Math.max(0, Number(parsed.resetEpoch) || 0);
            this.adminBonusTalents = Number.isFinite(Number(parsed.adminBonusTalents)) ? Math.round(Number(parsed.adminBonusTalents)) : 0;
            if (parsed.contribs && typeof parsed.contribs === 'object') {
              Object.keys(parsed.contribs).forEach(ck => {
                const c = parsed.contribs[ck];
                if (!c || typeof c !== 'object') return;
                const rec = this._ensureContribRecord(ck, c.name);
                rec.resetEpoch = Number(c.resetEpoch) || 0;
                if (c.builds) {
                  PROJECT_ORDER.forEach(pid => {
                    if (c.builds[pid]) {
                      rec.builds[pid].wood = Math.max(0, Number(c.builds[pid].wood) || 0);
                      rec.builds[pid].stone = Math.max(0, Number(c.builds[pid].stone) || 0);
                    }
                  });
                }
                if (c.delivered) {
                  GOODS_ORDER.forEach(gid => {
                    rec.delivered[gid] = Math.max(0, Number(c.delivered[gid]) || 0);
                  });
                }
                if (c.sold) {
                  GOODS_ORDER.forEach(gid => {
                    rec.sold[gid] = Math.max(0, Number(c.sold[gid]) || 0);
                  });
                }
                if (c.soldNight) {
                  GOODS_ORDER.forEach(gid => {
                    rec.soldNight[gid] = Math.min(rec.sold[gid], Math.max(0, Number(c.soldNight[gid]) || 0));
                  });
                }
                rec.offeredTalents = Math.max(0, Number(c.offeredTalents) || 0);
                rec.offeredDorcas = Math.max(0, Number(c.offeredDorcas) || 0);
                rec.spentOnSeeds = Math.max(0, Number(c.spentOnSeeds) || 0);
                rec.spentOnFeast = Math.max(0, Number(c.spentOnFeast) || 0);
                if (c.actions) {
                  Object.keys(rec.actions).forEach(ak => {
                    rec.actions[ak] = Math.max(0, Number(c.actions[ak]) || 0);
                  });
                }
                rec.updatedAt = Number(c.updatedAt) || Date.now();
              });
            }
            if (parsed.footprints && typeof parsed.footprints === 'object') {
              this.footprints = Object.assign({}, parsed.footprints);
            }
            if (parsed.decorations && typeof parsed.decorations === 'object') {
              this.decorations = Object.assign({}, parsed.decorations);
            }
            if (parsed.farm && typeof parsed.farm === 'object') {
              const pStep = Math.max(0, Math.min(4, Number(parsed.farm.step) || 0));
              this.farm = {
                cycle: Math.max(0, Number(parsed.farm.cycle) || 0),
                step: pStep,
                subProgress: Math.max(0, Number(parsed.farm.subProgress) || 0),
                rockMask: pStep === 0 ? this._getEffectiveFarmRockMask(parsed.farm) : 0,
                vineMask: pStep === 1 ? this._getEffectiveFarmVineMask(parsed.farm) : 0,
                growStartAt: Math.max(0, Number(parsed.farm.growStartAt) || 0),
                matureNotifiedCycle: Number.isFinite(Number(parsed.farm.matureNotifiedCycle)) ? Number(parsed.farm.matureNotifiedCycle) : -1,
                updatedAt: Number(parsed.farm.updatedAt) || Date.now()
              };
            }
            if (parsed.feastParty && typeof parsed.feastParty === 'object') {
              const fp = parsed.feastParty;
              this.feastParty = {
                resetEpoch: Math.max(0, Number(fp.resetEpoch) || 0),
                inviteCount: Math.max(0, Number(fp.inviteCount) || 0),
                activeDayIndex: Number.isFinite(Number(fp.activeDayIndex)) ? Number(fp.activeDayIndex) : -1,
                extraWave: Math.max(0, Math.min(2, Number(fp.extraWave) || 0)),
                lastInvitedAt: Math.max(0, Number(fp.lastInvitedAt) || 0),
                lastInvitedBy: String(fp.lastInvitedBy || ''),
                historyTs: Array.isArray(fp.historyTs) ? fp.historyTs.map(Number).filter(n => n > 0).slice(0, 15) : []
              };
            }
            if (parsed.dorcas && typeof parsed.dorcas === 'object') {
              const dr = parsed.dorcas;
              this.dorcas = {
                resetEpoch: Math.max(0, Number(dr.resetEpoch) || 0),
                cycle: Math.max(1, Number(dr.cycle) || 1),
                status: (dr.status === 'healed') ? 'healed' : 'active',
                cycleStartOffered: Math.max(0, Number(dr.cycleStartOffered) || 0),
                completedCount: Math.max(0, Number(dr.completedCount) || 0),
                healedDayIndex: Number.isFinite(Number(dr.healedDayIndex)) ? Number(dr.healedDayIndex) : -1,
                nextTriggerDay: Number.isFinite(Number(dr.nextTriggerDay)) ? Number(dr.nextTriggerDay) : -1,
                lastOfferedAt: Math.max(0, Number(dr.lastOfferedAt) || 0),
                lastAlertedCycle: Math.max(1, Number(dr.lastAlertedCycle) || 1),
                updatedAt: Math.max(0, Number(dr.updatedAt) || Date.now())
              };
            }
            if (parsed.randomEvent && typeof parsed.randomEvent === 'object') {
              this.randomEvent = this._sanitizeRandomEventState(parsed.randomEvent, this.resetEpoch);
            }
            if (parsed.rating && typeof parsed.rating === 'object') {
              const rt = parsed.rating;
              this.rating = {
                resetEpoch: Math.max(0, Number(rt.resetEpoch) || 0),
                stockUptimeSec: Math.max(0, Number(rt.stockUptimeSec) || 0),
                stockEmptyStreakSec: Math.max(0, Number(rt.stockEmptyStreakSec) || 0),
                stockScore: Math.max(0, Math.min(30, Number(rt.stockScore) || 0)),
                dorcasOfferCount: Math.max(0, Number(rt.dorcasOfferCount) || 0),
                offerEvents: Array.isArray(rt.offerEvents) ? rt.offerEvents.map(Number).filter(n => n > 0).slice(0, 20) : [],
                lastGradeIndex: Math.max(0, Number(rt.lastGradeIndex) || 0),
                updatedAt: Math.max(0, Number(rt.updatedAt) || Date.now())
              };
            }
            if (Array.isArray(parsed.news)) {
              this.news = parsed.news.slice(0, MAX_NEWS_ITEMS);
            }
          }
        } else {
          // 구버전 ep4_mp_room_state_{roomId} 마이그레이션
          const legacyRaw = localStorage.getItem('ep4_mp_room_state_' + encodeURIComponent(this.roomId || 'default'));
          if (legacyRaw) {
            const ld = JSON.parse(legacyRaw);
            if (ld && (typeof ld.wood === 'number' || typeof ld.stone === 'number')) {
              const leg = this._ensureContribRecord('_legacy_rock', '초기 대원');
              leg.builds.rock_house.wood = Math.min(20, Math.max(0, ld.wood || 0));
              leg.builds.rock_house.stone = Math.min(20, Math.max(0, ld.stone || 0));
              if (leg.builds.rock_house.wood >= 20 && leg.builds.rock_house.stone >= 20) {
                this.footprints.rock_house = { id: 'rock_house', completedAt: ld.updatedAt || Date.now(), completedBy: '마을 친구들' };
              }
            }
          }
        }
      } catch (e) {}

      try {
        const bRaw = localStorage.getItem(this.getBagStorageKey());
        if (bRaw) {
          const bd = JSON.parse(bRaw);
          if (bd && typeof bd === 'object') {
            const bEpoch = (bd.resetEpoch === undefined) ? 0 : Math.max(0, Number(bd.resetEpoch) || 0);
            if ((bd.resetEpoch === undefined && this.resetEpoch === 0) || bEpoch === this.resetEpoch) {
              this._applyBagSnapshot(bd);
            }
          }
        }
      } catch (e) {}

      this.getEconomySummary();
      this._recomputeCompletedFootprintsLocal();
    },

    saveLocalState(opts = {}) {
      this.getEconomySummary();
      try {
        localStorage.setItem(this.getRoomStorageKey(), JSON.stringify({
          resetEpoch: this.resetEpoch,
          adminBonusTalents: this.adminBonusTalents || 0,
          contribs: this.contribs,
          footprints: this.footprints,
          decorations: this.decorations,
          farm: this.farm,
          feastParty: this.feastParty,
          dorcas: this.dorcas,
          randomEvent: this.randomEvent,
          rating: this.rating,
          news: this.news.slice(0, MAX_NEWS_ITEMS),
          treasury: this.treasury,
          updatedAt: Date.now()
        }));
      } catch (e) {}
      this.saveBagLocal(opts && opts.skipBagCloud ? { skipCloud: true, preserveTs: true } : undefined);

      // 하위 호환용 레거시 방 키 동기화
      const rh = this.getBuildProgress('rock_house');
      try {
        localStorage.setItem('ep4_mp_room_state_' + encodeURIComponent(this.roomId || 'default'), JSON.stringify({
          stone: rh.stone,
          wood: rh.wood,
          completed: rh.completed,
          updatedAt: Date.now()
        }));
      } catch (e) {}
    },

    saveBagLocal(opts = {}) {
      this._syncLegacyMpMissionFields();
      const curSig = this._getBagSignature();
      const bagChanged = (curSig !== this._lastSavedBagSig);
      if (!(opts && opts.preserveTs) && (bagChanged || !this.bagUpdatedAt)) {
        this.bagUpdatedAt = Date.now();
      }
      this._lastSavedBagSig = curSig;
      try {
        localStorage.setItem(this.getBagStorageKey(), JSON.stringify(Object.assign({
          resetEpoch: this.resetEpoch,
          updatedAt: this.bagUpdatedAt || Date.now(),
          harvestOrder: Array.isArray(this.harvestOrder) ? this.harvestOrder.slice() : []
        }, this.bag)));
      } catch (e) {}
      if (!(opts && opts.skipCloud) && bagChanged) {
        this.bagDirty = true;
        if (this.firebaseHydrated) {
          this._pushBagToCloud();
        }
      }
    },

    recordHarvestOrder(goodId) {
      if (!GOODS_ORDER.includes(goodId)) return;
      if (!Array.isArray(this.harvestOrder)) this.harvestOrder = [];
      this.harvestOrder = this.harvestOrder.filter(k => k !== goodId);
      if ((Number(this.bag && this.bag[goodId]) || 0) > 0) {
        this.harvestOrder.push(goodId);
      }
    },

    clearHarvestOrderForGood(goodId) {
      if (!Array.isArray(this.harvestOrder)) this.harvestOrder = [];
      this.harvestOrder = this.harvestOrder.filter(k => k !== goodId);
    },

    getActiveHarvestBagGood() {
      if (!this.bag) return null;
      if (Array.isArray(this.harvestOrder)) {
        for (let i = this.harvestOrder.length - 1; i >= 0; i--) {
          const gid = this.harvestOrder[i];
          if (GOODS_ORDER.includes(gid) && (Number(this.bag[gid]) || 0) > 0) {
            return gid;
          }
        }
      }
      for (let i = GOODS_ORDER.length - 1; i >= 0; i--) {
        const gid = GOODS_ORDER[i];
        if ((Number(this.bag[gid]) || 0) > 0) return gid;
      }
      return null;
    },

    _syncLegacyMpMissionFields() {
      if (!window.MiracleMultiplayer || !window.MiracleMultiplayer.mission) return;
      const m = window.MiracleMultiplayer.mission;
      const rh = this.getBuildProgress('rock_house');
      m.stoneDeposited = rh.stone;
      m.woodDeposited = rh.wood;
      m.completed = rh.completed;
      m.carryWood = this.bag.wood;
      m.carryStone = this.bag.stone;
      m.maxCarryEach = this.maxCarryWood;
    },

    getBuildProgress(buildId) {
      const proj = PROJECTS[buildId];
      if (!proj) return { wood: 0, stone: 0, woodReq: 1, stoneReq: 1, pct: 0, stage: 0, completed: false };
      let woodSum = 0;
      let stoneSum = 0;
      const ep = this.resetEpoch;
      Object.keys(this.contribs).forEach(ck => {
        const rec = this.contribs[ck];
        if (!rec || (Number(rec.resetEpoch) || 0) !== ep) return;
        const b = rec.builds && rec.builds[buildId];
        if (!b) return;
        woodSum += Math.max(0, Number(b.wood) || 0);
        stoneSum += Math.max(0, Number(b.stone) || 0);
      });
      const wood = Math.min(proj.woodReq, woodSum);
      const stone = Math.min(proj.stoneReq, stoneSum);
      const total = wood + stone;
      const totalReq = proj.woodReq + proj.stoneReq;
      const completed = (wood >= proj.woodReq && stone >= proj.stoneReq);
      const pct = Math.min(100, Math.round((total / totalReq) * 100));
      let stage = 0;
      if (proj.kind === 'house') {
        stage = completed ? 5 : (total >= 32 ? 4 : (total >= 22 ? 3 : (total >= 12 ? 2 : (total >= 4 ? 1 : 0))));
      } else {
        stage = completed ? 3 : (pct >= 68 ? 2 : (pct >= 22 ? 1 : 0));
      }
      return { wood, stone, woodReq: proj.woodReq, stoneReq: proj.stoneReq, pct, stage, completed };
    },

    getEconomySummary() {
      let totalEarned = 0;
      let rawOffered = 0;
      let rawDorcasOffered = 0;
      let spentOnSeeds = 0;
      let spentOnFeast = 0;
      const stockByShop = { shop_milk: 0, shop_fish: 0, shop_grain: 0, shop_cloth: 0 };
      const ep = this.resetEpoch;
      Object.keys(this.contribs).forEach(ck => {
        const rec = this.contribs[ck];
        if (!rec || (Number(rec.resetEpoch) || 0) !== ep) return;
        if (rec.delivered && rec.sold) {
          GOODS_ORDER.forEach(gid => {
            const meta = GOODS_META[gid];
            const del = Math.max(0, Number(rec.delivered[gid]) || 0);
            const sol = Math.min(del, Math.max(0, Number(rec.sold[gid]) || 0));
            totalEarned += sol * meta.price;
            stockByShop[meta.shopId] += (del - sol);
          });
        }
        rawOffered += Math.max(0, Number(rec.offeredTalents) || 0);
        rawDorcasOffered += Math.max(0, Number(rec.offeredDorcas) || 0);
        spentOnSeeds += Math.max(0, Number(rec.spentOnSeeds) || 0);
        spentOnFeast += Math.max(0, Number(rec.spentOnFeast) || 0);
      });

      let spentOnDecor = 0;
      DECOR_ORDER.forEach(did => {
        spentOnDecor += this.getDecorProgress(did).spentCost;
      });

      const offeredToTemple = Math.min(TEMPLE_TARGET_TALENTS, rawOffered);
      const extraThanksOffering = Math.max(0, rawOffered - TEMPLE_TARGET_TALENTS);
      const eventRewardTalents = Math.max(0, Number(this.randomEvent && this.randomEvent.totalRewardTalents) || 0);
      const adminBonusTalents = Number.isFinite(Number(this.adminBonusTalents)) ? Math.round(Number(this.adminBonusTalents)) : 0;
      totalEarned += eventRewardTalents;
      const availableTalents = Math.max(0, totalEarned + adminBonusTalents - rawOffered - rawDorcasOffered - spentOnDecor - spentOnSeeds - spentOnFeast);
      const templeStage = (offeredToTemple >= TEMPLE_TARGET_TALENTS)
        ? TEMPLE_MAX_STAGE
        : (offeredToTemple > 0 ? Math.min(TEMPLE_MAX_STAGE - 1, Math.floor(offeredToTemple / TEMPLE_STEP_TALENTS) + 1) : 0);
      const nextTempleMilestone = (offeredToTemple >= TEMPLE_TARGET_TALENTS)
        ? TEMPLE_TARGET_TALENTS
        : (templeStage === 0 ? 10 : Math.min(TEMPLE_TARGET_TALENTS, templeStage * TEMPLE_STEP_TALENTS));
      const templePct = Math.min(100, Math.round((offeredToTemple / TEMPLE_TARGET_TALENTS) * 100));
      const templeCompleted = (offeredToTemple >= TEMPLE_TARGET_TALENTS);

      const dr = this.dorcas || { cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1 };
      const dorcasHealed = dr.status === 'healed';
      const dorcasCycleOffered = dorcasHealed
        ? DORCAS_TARGET_TALENTS
        : Math.min(DORCAS_TARGET_TALENTS, Math.max(0, rawDorcasOffered - (Number(dr.cycleStartOffered) || 0)));
      const dorcasRemain = Math.max(0, DORCAS_TARGET_TALENTS - dorcasCycleOffered);
      const dorcasPct = Math.min(100, Math.round((dorcasCycleOffered / DORCAS_TARGET_TALENTS) * 100));
      const curDayIdx = (typeof this.getCurrentMpDayIndex === 'function') ? this.getCurrentMpDayIndex() : 0;
      const dorcasDaysLeft = (dorcasHealed && Number(dr.nextTriggerDay) > 0)
        ? Math.max(0, Number(dr.nextTriggerDay) - curDayIdx)
        : 0;

      this.treasury = {
        talents: availableTalents,
        totalEarned,
        adminBonusTalents,
        offeredToTemple,
        offeredToDorcas: dorcasCycleOffered,
        spentOnDecor,
        spentOnSeeds,
        spentOnFeast
      };

      return {
        totalEarned,
        adminBonusTalents,
        offeredToTemple,
        extraThanksOffering,
        rawOffered,
        rawDorcasOffered,
        dorcasCycleOffered,
        dorcasRemain,
        dorcasPct,
        dorcasTarget: DORCAS_TARGET_TALENTS,
        dorcasStatus: dorcasHealed ? 'healed' : 'active',
        dorcasCycle: Math.max(1, Number(dr.cycle) || 1),
        dorcasCompletedCount: Math.max(0, Number(dr.completedCount) || 0),
        dorcasDaysLeft,
        eventRewardTalents,
        spentOnDecor,
        spentOnSeeds,
        spentOnFeast,
        availableTalents,
        stockByShop,
        templeStage,
        templeMaxStage: TEMPLE_MAX_STAGE,
        nextTempleMilestone,
        templePct,
        templeCompleted
      };
    },

    isActivityUnlocked(kind) {
      if (kind === 'fishing' || kind === 'fish') return this.getBuildProgress('shop_fish').completed;
      if (kind === 'farm' || kind === 'well' || kind === 'seed_bush' || kind === 'wheat') return this.getBuildProgress('shop_grain').completed;
      if (kind === 'milk') return this.getBuildProgress('shop_milk').completed;
      if (kind === 'wool') return this.getBuildProgress('shop_cloth').completed;
      if (kind === 'pasture') return this.getBuildProgress('shop_milk').completed || this.getBuildProgress('shop_cloth').completed;
      return true;
    },

    _recomputeCompletedFootprintsLocal() {
      const newlyUnlocked = [];
      PROJECT_ORDER.forEach(pid => {
        const pr = this.getBuildProgress(pid);
        if (pr.completed && !this.footprints[pid]) {
          this.footprints[pid] = {
            id: pid,
            completedAt: Date.now(),
            completedBy: this.getMyPlayerName()
          };
          newlyUnlocked.push(pid);
        }
      });
      const econ = this.getEconomySummary();
      if (econ.templeCompleted && !this.footprints.temple) {
        this.footprints.temple = {
          id: 'temple',
          completedAt: Date.now(),
          completedBy: this.getMyPlayerName()
        };
        newlyUnlocked.push('temple');
      }
      DECOR_ORDER.forEach(did => {
        if (this.getDecorProgress(did).completed && !this.footprints[did]) {
          const rawD = this.decorations && this.decorations[did];
          this.footprints[did] = {
            id: did,
            completedAt: (rawD && rawD.unlockedAt) || Date.now(),
            completedBy: (rawD && rawD.unlockedBy) || this.getMyPlayerName()
          };
          newlyUnlocked.push(did);
        }
      });
      return newlyUnlocked;
    },

    getUnlockedFootprintCount() {
      return FOOTPRINT_ORDER.filter(fid => Boolean(this.footprints[fid])).length;
    },

    getTotalActiveFootprints() {
      return FOOTPRINT_ORDER.length;
    },

    areAllBuildsCompleted() {
      return PROJECT_ORDER.every(pid => this.getBuildProgress(pid).completed);
    },

    getNextIncompleteBuildId() {
      const cur = this.activeFocusBuildId;
      if (cur && PROJECTS[cur] && !this.getBuildProgress(cur).completed) return cur;
      for (let i = 0; i < PROJECT_ORDER.length; i++) {
        if (!this.getBuildProgress(PROJECT_ORDER[i]).completed) return PROJECT_ORDER[i];
      }
      return 'rock_house';
    },

    getMyStats() {
      const myKey = this.getMyPlayerKey();
      const rec = this._ensureContribRecord(myKey, this.getMyPlayerName());
      const ep = (Number(rec.resetEpoch) || 0) === this.resetEpoch;
      const act = ep ? rec.actions : { build: 0, farm: 0, fish: 0, livestock: 0, deliver: 0, offer: 0, dorcas: 0, decor: 0 };
      let shopBuildContribCount = 0;
      let totalWoodContrib = 0;
      let totalStoneContrib = 0;
      let totalGoodsDelivered = 0;
      let totalGoodsSold = 0;
      if (ep && rec.builds) {
        PROJECT_ORDER.forEach(pid => {
          const b = rec.builds[pid];
          if (!b) return;
          totalWoodContrib += Math.max(0, Number(b.wood) || 0);
          totalStoneContrib += Math.max(0, Number(b.stone) || 0);
          if (PROJECTS[pid].kind === 'shop' && ((b.wood || 0) > 0 || (b.stone || 0) > 0)) {
            shopBuildContribCount++;
          }
        });
        GOODS_ORDER.forEach(gid => {
          totalGoodsDelivered += Math.max(0, Number(rec.delivered && rec.delivered[gid]) || 0);
          totalGoodsSold += Math.max(0, Number(rec.sold && rec.sold[gid]) || 0);
        });
      }
      const totalActions = Object.keys(act).reduce((s, k) => s + (Number(act[k]) || 0), 0);
      return {
        name: this.getMyPlayerName(),
        actions: act,
        totalWoodContrib,
        totalStoneContrib,
        totalGoodsDelivered,
        totalGoodsSold,
        offeredTalents: ep ? (Number(rec.offeredTalents) || 0) : 0,
        offeredDorcas: ep ? (Number(rec.offeredDorcas) || 0) : 0,
        shopBuildContribCount,
        totalActions
      };
    },

    getSyncStatusText() {
      if (window.MP_FIREBASE_DB_URL && this.firebaseHydrated && this.lastCloudSyncAt > 0) {
        return '☁️ 방 클라우드 자동 저장됨';
      }
      return '💾 로컬 자동 저장됨';
    },

    async hydrateFromFirebase() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function') {
        this.firebaseHydrated = true;
        return;
      }
      const roomKey = encodeURIComponent(this.roomId);
      let cloudHasMyBag = false;
      try {
        const res = await fetch(`${base}/mp_rooms/${roomKey}.json`);
        if (res && res.ok) {
          const data = await res.json();
          this.firebaseHydrated = true;
          this.lastCloudSyncAt = Date.now();
          if (data) {
            cloudHasMyBag = Boolean(data.bags && typeof data.bags === 'object' && data.bags[this.getMyPlayerKey()]);
            this.applyRoomSnapshot(data, { fromCloud: true });
          }
        } else {
          this.firebaseHydrated = true;
        }
      } catch (e) {
        this.firebaseHydrated = true;
      }
      if (this.contribDirty) {
        this.syncMyContribToCloud();
      }
      const hasAnyBagItem = (this.bag.wood > 0 || this.bag.stone > 0 || this.bag.seed > 0 || this.bag.waterBucket > 0 || GOODS_ORDER.some(k => (this.bag[k] || 0) > 0));
      if (this.bagDirty || (!cloudHasMyBag && hasAnyBagItem && this.bagUpdatedAt > 0)) {
        this._pushBagToCloud();
      }
    },

    applyRoomSnapshot(data, opts = {}) {
      if (!data || typeof data !== 'object') return false;
      const fromCloud = Boolean(opts.fromCloud);
      if (fromCloud) {
        this.firebaseHydrated = true;
        this.lastCloudSyncAt = Date.now();
      }

      const prevStages = {};
      PROJECT_ORDER.forEach(pid => { prevStages[pid] = this.getBuildProgress(pid).stage; });
      const prevCompleted = {};
      PROJECT_ORDER.forEach(pid => { prevCompleted[pid] = this.getBuildProgress(pid).completed; });
      const prevEcon = this.getEconomySummary();
      const prevTempleStage = prevEcon.templeStage;
      const prevTempleDone = prevEcon.templeCompleted;
      const prevFarmSig = `${this.farm.cycle}|${this.farm.step}|${this.farm.subProgress}|${this.farm.rockMask || 0}|${this.farm.vineMask || 0}`;
      const prevDecorSig = this._getDecorSig();

      // 1) Epoch 확인 (높은 resetEpoch 우선)
      const incomingEpoch = (data.meta && typeof data.meta.resetEpoch === 'number')
        ? data.meta.resetEpoch
        : (typeof data.resetEpoch === 'number' ? data.resetEpoch : this.resetEpoch);

      let changed = false;
      if (incomingEpoch > this.resetEpoch) {
        this.resetEpoch = incomingEpoch;
        this.adminBonusTalents = 0;
        this.contribs = {};
        this.footprints = {};
        this.decorations = {};
        this.farm = { cycle: 0, step: 0, subProgress: 0, rockMask: 0, vineMask: 0, growStartAt: 0, matureNotifiedCycle: -1, updatedAt: Date.now() };
        this.feastParty = { resetEpoch: incomingEpoch, inviteCount: 0, activeDayIndex: -1, extraWave: 0, lastInvitedAt: 0, lastInvitedBy: '', historyTs: [] };
        this.dorcas = { resetEpoch: incomingEpoch, cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1, lastOfferedAt: 0, lastAlertedCycle: 1, updatedAt: Date.now() };
        this.randomEvent = this._createDefaultRandomEventState(incomingEpoch);
        this.localLeadingSheepIds = [];
        this.rating = { resetEpoch: incomingEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], dorcasOfferCount: 0, lastGradeIndex: 0, updatedAt: Date.now() };
        this.news = [];
        this.bag = { wood: 0, stone: 0, fish: 0, wheat: 0, milk: 0, wool: 0, seed: 0, waterBucket: 0 };
        this.harvestOrder = [];
        this.bagUpdatedAt = 0;
        this.bagDirty = false;
        this._lastSavedBagSig = this._getBagSignature();
        this.saveBagLocal({ skipCloud: true, preserveTs: true });
        this._ensureContribRecord(this.getMyPlayerKey(), this.getMyPlayerName());
        changed = true;
      } else if (incomingEpoch < this.resetEpoch) {
        // 오래된 스냅샷 무시
        return false;
      }

      if (data.meta && data.meta.adminBonusTalents !== undefined) {
        const incBonus = Number.isFinite(Number(data.meta.adminBonusTalents)) ? Math.round(Number(data.meta.adminBonusTalents)) : 0;
        if (incBonus !== (this.adminBonusTalents || 0)) {
          this.adminBonusTalents = incBonus;
          changed = true;
        }
      }

      // 2) 구버전 mission 필드 호환 마이그레이션 (epoch 0인 경우)
      if (this.resetEpoch === 0 && data.mission && !data.mission.reset && (typeof data.mission.stone === 'number' || typeof data.mission.wood === 'number')) {
        const leg = this._ensureContribRecord('_legacy_rock', '선발 대원');
        const nw = Math.min(20, Math.max(leg.builds.rock_house.wood, Number(data.mission.wood) || 0));
        const ns = Math.min(20, Math.max(leg.builds.rock_house.stone, Number(data.mission.stone) || 0));
        if (nw !== leg.builds.rock_house.wood || ns !== leg.builds.rock_house.stone) {
          leg.builds.rock_house.wood = nw;
          leg.builds.rock_house.stone = ns;
          changed = true;
        }
      }

      // 3) 참여자별 기여 원장 무손실 Math.max 병합 (1단계 건축 + 2단계 납품·판매·헌금)
      if (data.contribs && typeof data.contribs === 'object') {
        Object.keys(data.contribs).forEach(ck => {
          const inc = data.contribs[ck];
          if (!inc || typeof inc !== 'object') return;
          const incEp = Number(inc.resetEpoch) || 0;
          if (incEp !== this.resetEpoch) return;
          const rec = this._ensureContribRecord(ck, inc.name);
          if (inc.builds) {
            PROJECT_ORDER.forEach(pid => {
              const ib = inc.builds[pid];
              if (!ib) return;
              const mw = Math.max(rec.builds[pid].wood, Number(ib.wood) || 0);
              const ms = Math.max(rec.builds[pid].stone, Number(ib.stone) || 0);
              if (mw !== rec.builds[pid].wood || ms !== rec.builds[pid].stone) {
                rec.builds[pid].wood = mw;
                rec.builds[pid].stone = ms;
                changed = true;
              }
            });
          }
          if (inc.delivered) {
            GOODS_ORDER.forEach(gid => {
              const md = Math.max(rec.delivered[gid], Number(inc.delivered[gid]) || 0);
              if (md !== rec.delivered[gid]) {
                rec.delivered[gid] = md;
                changed = true;
              }
            });
          }
          if (inc.sold) {
            GOODS_ORDER.forEach(gid => {
              const ms = Math.max(rec.sold[gid], Number(inc.sold[gid]) || 0);
              if (ms !== rec.sold[gid]) {
                rec.sold[gid] = ms;
                changed = true;
              }
            });
          }
          if (inc.soldNight) {
            if (!rec.soldNight || typeof rec.soldNight !== 'object') rec.soldNight = { milk: 0, fish: 0, wheat: 0, wool: 0 };
            GOODS_ORDER.forEach(gid => {
              const msn = Math.min(rec.sold[gid], Math.max(rec.soldNight[gid] || 0, Number(inc.soldNight[gid]) || 0));
              if (msn !== (rec.soldNight[gid] || 0)) {
                rec.soldNight[gid] = msn;
                changed = true;
              }
            });
          }
          const mOff = Math.max(rec.offeredTalents, Number(inc.offeredTalents) || 0);
          if (mOff !== rec.offeredTalents) {
            rec.offeredTalents = mOff;
            changed = true;
          }
          const mDorcasOff = Math.max(rec.offeredDorcas || 0, Number(inc.offeredDorcas) || 0);
          if (mDorcasOff !== (rec.offeredDorcas || 0)) {
            rec.offeredDorcas = mDorcasOff;
            changed = true;
          }
          const mSeedSpend = Math.max(rec.spentOnSeeds || 0, Number(inc.spentOnSeeds) || 0);
          if (mSeedSpend !== (rec.spentOnSeeds || 0)) {
            rec.spentOnSeeds = mSeedSpend;
            changed = true;
          }
          const mFeastSpend = Math.max(rec.spentOnFeast || 0, Number(inc.spentOnFeast) || 0);
          if (mFeastSpend !== (rec.spentOnFeast || 0)) {
            rec.spentOnFeast = mFeastSpend;
            changed = true;
          }
          if (inc.actions) {
            Object.keys(rec.actions).forEach(ak => {
              const mv = Math.max(rec.actions[ak], Number(inc.actions[ak]) || 0);
              if (mv !== rec.actions[ak]) {
                rec.actions[ak] = mv;
                changed = true;
              }
            });
          }
          rec.updatedAt = Math.max(rec.updatedAt || 0, Number(inc.updatedAt) || 0);
        });
      }

      // 4) 발자취 합집합 병합
      if (data.footprints && typeof data.footprints === 'object') {
        Object.keys(data.footprints).forEach(fid => {
          const fp = data.footprints[fid];
          if (fp && typeof fp === 'object' && !this.footprints[fid]) {
            this.footprints[fid] = fp;
            changed = true;
          }
        });
      }

      // 5) 공동기금 마을 꾸미기 단조 합집합 병합 (Math.max(count))
      if (data.decorations && typeof data.decorations === 'object') {
        DECOR_ORDER.forEach(did => {
          const dc = data.decorations[did];
          if (!dc || typeof dc !== 'object') return;
          const dMeta = DECORATIONS[did];
          const maxS = (dMeta && dMeta.maxSteps) || (dMeta && Array.isArray(dMeta.steps) ? dMeta.steps.length : 1);
          const incCnt = (typeof dc.count === 'number') ? Math.max(0, Math.min(maxS, Math.floor(dc.count))) : maxS;
          const curCnt = this.getDecorProgress(did).count;
          if (incCnt > curCnt) {
            this.decorations[did] = Object.assign({}, dc, { id: did, count: incCnt, maxSteps: maxS });
            changed = true;
          }
        });
      }

      // 6) 농사 진행도 단조 병합 (cycle > step > subProgress + 1단계 돌 비트마스크 OR 병합 + 자연 성장 시작 시각 동기화)
      if (data.farm && typeof data.farm === 'object') {
        const incEp = (typeof data.farm.resetEpoch === 'number') ? data.farm.resetEpoch : this.resetEpoch;
        const incCycle = Math.max(0, Number(data.farm.cycle) || 0);
        const incStep = Math.max(0, Math.min(4, Number(data.farm.step) || 0));
        const curCycle = Math.max(0, Number(this.farm && this.farm.cycle) || 0);
        const curStep = Math.max(0, Math.min(4, Number(this.farm && this.farm.step) || 0));
        const incTuple = this._farmTupleVal(data.farm);
        const curTuple = this._farmTupleVal(this.farm);
        if (incEp === this.resetEpoch && incCycle === curCycle && incStep === 0 && curStep === 0) {
          const curMask = this._getEffectiveFarmRockMask(this.farm);
          const incMask = this._getEffectiveFarmRockMask(data.farm);
          const fullMask = (1 << FARM_ROCK_POINTS.length) - 1;
          const mergedMask = (curMask | incMask) & fullMask;
          const mergedCount = this._countBitMask(mergedMask, FARM_ROCK_POINTS.length);
          if (mergedCount >= FARM_ROCK_POINTS.length) {
            this.farm.step = 1;
            this.farm.subProgress = 0;
            this.farm.rockMask = 0;
            this.farm.vineMask = 0;
            this.farm.updatedAt = Math.max(this.farm.updatedAt || 0, Number(data.farm.updatedAt) || Date.now());
            changed = true;
          } else if (mergedMask !== (this.farm.rockMask || 0) || mergedCount > (this.farm.subProgress || 0)) {
            this.farm.rockMask = mergedMask;
            this.farm.subProgress = Math.max(mergedCount, Number(this.farm.subProgress) || 0, Number(data.farm.subProgress) || 0);
            this.farm.updatedAt = Math.max(this.farm.updatedAt || 0, Number(data.farm.updatedAt) || Date.now());
            changed = true;
          }
        } else if (incEp === this.resetEpoch && incCycle === curCycle && incStep === 1 && curStep === 1) {
          const curMask = this._getEffectiveFarmVineMask(this.farm);
          const incMask = this._getEffectiveFarmVineMask(data.farm);
          const fullMask = (1 << FARM_VINE_POINTS.length) - 1;
          const mergedMask = (curMask | incMask) & fullMask;
          const mergedCount = this._countBitMask(mergedMask, FARM_VINE_POINTS.length);
          if (mergedCount >= FARM_VINE_POINTS.length) {
            this.farm.step = 2;
            this.farm.subProgress = 0;
            this.farm.vineMask = 0;
            this.farm.updatedAt = Math.max(this.farm.updatedAt || 0, Number(data.farm.updatedAt) || Date.now());
            changed = true;
          } else if (mergedMask !== (this.farm.vineMask || 0) || mergedCount > (this.farm.subProgress || 0)) {
            this.farm.vineMask = mergedMask;
            this.farm.subProgress = Math.max(mergedCount, Number(this.farm.subProgress) || 0, Number(data.farm.subProgress) || 0);
            this.farm.updatedAt = Math.max(this.farm.updatedAt || 0, Number(data.farm.updatedAt) || Date.now());
            changed = true;
          }
        } else if (incEp === this.resetEpoch && incTuple > curTuple) {
          this.farm = {
            cycle: incCycle,
            step: incStep,
            subProgress: Math.max(0, Number(data.farm.subProgress) || 0),
            rockMask: incStep === 0 ? this._getEffectiveFarmRockMask(data.farm) : 0,
            vineMask: incStep === 1 ? this._getEffectiveFarmVineMask(data.farm) : 0,
            growStartAt: Math.max(0, Number(data.farm.growStartAt) || 0),
            matureNotifiedCycle: Number.isFinite(Number(data.farm.matureNotifiedCycle)) ? Number(data.farm.matureNotifiedCycle) : -1,
            updatedAt: Number(data.farm.updatedAt) || Date.now()
          };
          changed = true;
        } else if (incEp === this.resetEpoch && incTuple === curTuple && (Number(data.farm.growStartAt) || 0) > 0 && !(this.farm && this.farm.growStartAt)) {
          this.farm.growStartAt = Number(data.farm.growStartAt);
          changed = true;
        }
      }

      // 6-2) 잔치집 이웃 초청 상태 단조 병합
      if (data.feastParty && typeof data.feastParty === 'object') {
        const incFp = data.feastParty;
        const incEp = (typeof incFp.resetEpoch === 'number') ? incFp.resetEpoch : this.resetEpoch;
        if (incEp === this.resetEpoch) {
          const curFp = this.feastParty || (this.feastParty = { resetEpoch: this.resetEpoch, inviteCount: 0, activeDayIndex: -1, extraWave: 0, lastInvitedAt: 0, lastInvitedBy: '', historyTs: [] });
          const nextInv = Math.max(curFp.inviteCount || 0, Number(incFp.inviteCount) || 0);
          const incDay = Number.isFinite(Number(incFp.activeDayIndex)) ? Number(incFp.activeDayIndex) : -1;
          let nextDay = curFp.activeDayIndex;
          let nextWave = curFp.extraWave || 0;
          if (incDay > nextDay) {
            nextDay = incDay;
            nextWave = Math.max(0, Math.min(2, Number(incFp.extraWave) || 0));
          } else if (incDay === nextDay && incDay >= 0) {
            nextWave = Math.max(nextWave, Math.max(0, Math.min(2, Number(incFp.extraWave) || 0)));
          }
          const tsSet = new Set([...(Array.isArray(curFp.historyTs) ? curFp.historyTs : []), ...(Array.isArray(incFp.historyTs) ? incFp.historyTs : [])].map(Number).filter(n => n > 0));
          const mergedTs = Array.from(tsSet).sort((a, b) => b - a).slice(0, 15);
          if (nextInv !== curFp.inviteCount || nextDay !== curFp.activeDayIndex || nextWave !== curFp.extraWave || mergedTs.length !== (curFp.historyTs || []).length) {
            curFp.inviteCount = nextInv;
            curFp.activeDayIndex = nextDay;
            curFp.extraWave = nextWave;
            curFp.historyTs = mergedTs;
            if ((Number(incFp.lastInvitedAt) || 0) > (curFp.lastInvitedAt || 0)) {
              curFp.lastInvitedAt = Number(incFp.lastInvitedAt);
              curFp.lastInvitedBy = String(incFp.lastInvitedBy || curFp.lastInvitedBy || '');
            }
            changed = true;
          }
        }
      }

      // 6-2B) 도르가 헌금(여리고 여관) 상태 병합
      if (data.dorcas && typeof data.dorcas === 'object') {
        const incDr = data.dorcas;
        const incEp = (typeof incDr.resetEpoch === 'number') ? incDr.resetEpoch : this.resetEpoch;
        if (incEp === this.resetEpoch) {
          const curDr = this.dorcas || (this.dorcas = { resetEpoch: this.resetEpoch, cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1, lastOfferedAt: 0, lastAlertedCycle: 1, updatedAt: Date.now() });
          const incCycle = Math.max(1, Number(incDr.cycle) || 1);
          const curCycle = Math.max(1, Number(curDr.cycle) || 1);
          const incHealed = (incDr.status === 'healed');
          const curHealed = (curDr.status === 'healed');
          const incDone = Math.max(0, Number(incDr.completedCount) || 0);
          const curDone = Math.max(0, Number(curDr.completedCount) || 0);
          const shouldTake = (incCycle > curCycle) ||
            (incCycle === curCycle && ((incHealed && !curHealed) || incDone > curDone || (Number(incDr.cycleStartOffered) || 0) > (curDr.cycleStartOffered || 0)));
          if (shouldTake) {
            const wasHealed = curHealed;
            curDr.cycle = incCycle;
            curDr.status = incHealed ? 'healed' : 'active';
            curDr.cycleStartOffered = Math.max(curDr.cycleStartOffered || 0, Number(incDr.cycleStartOffered) || 0);
            curDr.completedCount = Math.max(curDone, incDone);
            curDr.healedDayIndex = Number.isFinite(Number(incDr.healedDayIndex)) ? Number(incDr.healedDayIndex) : -1;
            curDr.nextTriggerDay = Number.isFinite(Number(incDr.nextTriggerDay)) ? Number(incDr.nextTriggerDay) : -1;
            curDr.lastOfferedAt = Math.max(curDr.lastOfferedAt || 0, Number(incDr.lastOfferedAt) || 0);
            curDr.updatedAt = Math.max(curDr.updatedAt || 0, Number(incDr.updatedAt) || 0);
            if (wasHealed !== incHealed && typeof this.syncDorcasPatientVisuals === 'function') {
              this.syncDorcasPatientVisuals();
            }
            if (incCycle > (curDr.lastAlertedCycle || 1) && !incHealed) {
              curDr.lastAlertedCycle = incCycle;
              if (typeof this.syncDorcasPatientVisuals === 'function') this.syncDorcasPatientVisuals();
              if (typeof this.showDorcasHelpAlert === 'function' && fromCloud) this.showDorcasHelpAlert();
            }
            changed = true;
          }
        }
      }

      // 6-2C) 랜덤 이벤트(길 잃은 양 흩어짐 등) CRDT 병합
      if (data.randomEvent && typeof data.randomEvent === 'object') {
        const incRe = this._sanitizeRandomEventState(data.randomEvent, this.resetEpoch);
        if (incRe.resetEpoch === this.resetEpoch) {
          const curRe = this.randomEvent || (this.randomEvent = this._createDefaultRandomEventState(this.resetEpoch));
          const prevActive = Boolean(curRe.active);
          const prevSeq = curRe.seq || 0;
          let reChanged = false;

          if (incRe.seq > curRe.seq) {
            curRe.seq = incRe.seq;
            curRe.active = incRe.active;
            curRe.eventId = incRe.eventId;
            curRe.startedAt = incRe.startedAt;
            curRe.nextTriggerAt = incRe.nextTriggerAt;
            curRe.triggerDay = incRe.triggerDay;
            curRe.triggerProgress = incRe.triggerProgress;
            curRe.nextTriggerDay = incRe.nextTriggerDay;
            curRe.nextTriggerProgress = incRe.nextTriggerProgress;
            curRe.seed = incRe.seed;
            curRe.totalCount = incRe.totalCount;
            curRe.rescuedMap = Object.assign({}, incRe.rescuedMap || {});
            reChanged = true;
          } else if (incRe.seq === curRe.seq) {
            if (!incRe.active && curRe.active && incRe.rewardedSeq >= curRe.seq) {
              curRe.active = false;
              reChanged = true;
            }
            if ((curRe.nextTriggerAt || 0) <= 0 && incRe.nextTriggerAt > 0) {
              curRe.nextTriggerAt = incRe.nextTriggerAt;
              reChanged = true;
            }
            if (curRe.nextTriggerDay <= 0 && incRe.nextTriggerDay > 0) {
              curRe.nextTriggerDay = incRe.nextTriggerDay;
              curRe.nextTriggerProgress = incRe.nextTriggerProgress;
              reChanged = true;
            }
            const curMap = curRe.rescuedMap || (curRe.rescuedMap = {});
            const incMap = incRe.rescuedMap || {};
            Object.keys(incMap).forEach(sk => {
              if (!curMap[sk]) {
                curMap[sk] = incMap[sk];
                reChanged = true;
              }
            });
          }

          if (incRe.rewardedSeq > (curRe.rewardedSeq || 0)) {
            curRe.rewardedSeq = incRe.rewardedSeq;
            reChanged = true;
          }
          if (incRe.completedCount > (curRe.completedCount || 0)) {
            curRe.completedCount = incRe.completedCount;
            reChanged = true;
          }
          if (incRe.totalRewardTalents > (curRe.totalRewardTalents || 0)) {
            curRe.totalRewardTalents = incRe.totalRewardTalents;
            reChanged = true;
          }
          if (incRe.updatedAt > (curRe.updatedAt || 0)) {
            curRe.updatedAt = incRe.updatedAt;
          }

          if (reChanged) {
            if (Array.isArray(this.localLeadingSheepIds) && this.localLeadingSheepIds.length > 0) {
              this.localLeadingSheepIds = this.localLeadingSheepIds.filter(sid => !(curRe.rescuedMap && curRe.rescuedMap[sid]) && curRe.active);
            }
            if (curRe.active && curRe.seq > (curRe.lastAlertedSeq || 0)) {
              curRe.lastAlertedSeq = curRe.seq;
              if (typeof this.syncSheepScatterVisuals === 'function') this.syncSheepScatterVisuals(true);
              if (fromCloud && typeof this.showRandomEventAlert === 'function') this.showRandomEventAlert(curRe.eventId);
            } else if (prevActive !== curRe.active || prevSeq !== curRe.seq) {
              if (typeof this.syncSheepScatterVisuals === 'function') this.syncSheepScatterVisuals(curRe.active);
            }
            if (!curRe.active && curRe.rewardedSeq > (curRe.lastCelebratedSeq || 0)) {
              curRe.lastCelebratedSeq = curRe.rewardedSeq;
            }
            changed = true;
          }
        }
      }

      // 6-3) 우리 마을 평가 상태 병합
      if (data.rating && typeof data.rating === 'object') {
        const incRt = data.rating;
        const incEp = (typeof incRt.resetEpoch === 'number') ? incRt.resetEpoch : this.resetEpoch;
        if (incEp === this.resetEpoch) {
          const curRt = this.rating || (this.rating = { resetEpoch: this.resetEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], dorcasOfferCount: 0, lastGradeIndex: 0, updatedAt: Date.now() });
          const nextUp = Math.max(curRt.stockUptimeSec || 0, Number(incRt.stockUptimeSec) || 0);
          const evSet = new Set([...(Array.isArray(curRt.offerEvents) ? curRt.offerEvents : []), ...(Array.isArray(incRt.offerEvents) ? incRt.offerEvents : [])].map(Number).filter(n => n > 0));
          const mergedEv = Array.from(evSet).sort((a, b) => b - a).slice(0, 20);
          const nextDorcasCnt = Math.max(curRt.dorcasOfferCount || 0, Number(incRt.dorcasOfferCount) || 0);
          const incUpd = Number(incRt.updatedAt) || 0;
          let nextStockScore = curRt.stockScore || 0;
          if (incUpd > (curRt.updatedAt || 0) && Number.isFinite(Number(incRt.stockScore))) {
            nextStockScore = Math.max(0, Math.min(30, Number(incRt.stockScore)));
            curRt.stockEmptyStreakSec = Math.max(0, Number(incRt.stockEmptyStreakSec) || 0);
            curRt.updatedAt = incUpd;
          }
          const nextGrade = Math.max(curRt.lastGradeIndex || 0, Number(incRt.lastGradeIndex) || 0);
          if (nextUp !== curRt.stockUptimeSec || nextStockScore !== curRt.stockScore || mergedEv.length !== (curRt.offerEvents || []).length || nextDorcasCnt !== (curRt.dorcasOfferCount || 0) || nextGrade !== curRt.lastGradeIndex) {
            curRt.stockUptimeSec = nextUp;
            curRt.stockScore = nextStockScore;
            curRt.offerEvents = mergedEv;
            curRt.dorcasOfferCount = nextDorcasCnt;
            curRt.lastGradeIndex = nextGrade;
            changed = true;
          }
        }
      }

      // 7) 뉴스 병합 (id 기준 중복 제거, 시간순 최신 20건 유지)
      const incomingNewsList = Array.isArray(data.news)
        ? data.news
        : (data.news && typeof data.news === 'object' ? Object.values(data.news) : []);
      if (incomingNewsList.length > 0) {
        const byId = new Map();
        this.news.forEach(it => { if (it && it.id) byId.set(it.id, it); });
        let addedNews = false;
        incomingNewsList.forEach(it => {
          if (it && it.id && !byId.has(it.id)) {
            byId.set(it.id, it);
            addedNews = true;
          }
        });
        if (addedNews) {
          this.news = Array.from(byId.values())
            .sort((a, b) => (b.ts || 0) - (a.ts || 0))
            .slice(0, MAX_NEWS_ITEMS);
          changed = true;
        }
      }

      // 8) 내 가방(미납품 소지 자원) 클라우드 스냅샷 병합
      if (fromCloud && data.bags && typeof data.bags === 'object') {
        const incBag = data.bags[this.getMyPlayerKey()];
        if (incBag && typeof incBag === 'object' && (Number(incBag.resetEpoch) || 0) === this.resetEpoch) {
          const incTs = Number(incBag.updatedAt) || 0;
          if (incTs > (this.bagUpdatedAt || 0)) {
            this._applyBagSnapshot(incBag);
            this.bagDirty = false;
            this.saveBagLocal({ skipCloud: true, preserveTs: true });
            changed = true;
          }
        }
      }

      const afterEcon = this.getEconomySummary();
      const newFp = this._recomputeCompletedFootprintsLocal();
      if (newFp.length > 0) changed = true;

      if (changed) {
        this._syncLegacyMpMissionFields();
        this.saveLocalState({ skipBagCloud: true });
        this.rebuildAllVisualsIfStageChanged(prevStages, prevTempleStage, prevDecorSig, prevFarmSig);
        if (typeof this.syncFeastGuestsVisuals === 'function') this.syncFeastGuestsVisuals();
        this.updateBulletinBoardTexture();
        if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
          window.MiracleMultiplayer.syncHUD();
        }
        if (typeof updateMiracleNotebookHudBadge === 'function') {
          updateMiracleNotebookHudBadge();
        }
        this.refreshOpenModalsIfVisible();

        PROJECT_ORDER.forEach(pid => {
          if (!prevCompleted[pid] && this.getBuildProgress(pid).completed) {
            const p = PROJECTS[pid];
            if (typeof showToast === 'function') showToast(`🎉 ${p.icon} ${p.name}이(가) 모두의 협력으로 완공되었어요!`);
          }
        });
        if (!prevTempleDone && afterEcon.templeCompleted) {
          if (typeof showToast === 'function') showToast('⛪✨ 예루살렘 성전이 모두의 헌금으로 마침내 완공되었어요!');
        }
      }
      return changed;
    },

    async syncMyContribToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      const myKey = this.getMyPlayerKey();
      const rec = this._ensureContribRecord(myKey, this.getMyPlayerName());
      rec.resetEpoch = this.resetEpoch;
      rec.updatedAt = Date.now();
      this.contribDirty = false;
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/contribs/${myKey}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rec)
        });
        this.lastCloudSyncAt = Date.now();
      } catch (e) {
        this.contribDirty = true;
      }
    },

    async _pushContribKeyToCloud(contribKey) {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      const rec = contribKey && this.contribs ? this.contribs[contribKey] : null;
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated || !rec) return;
      const roomKey = encodeURIComponent(this.roomId);
      rec.resetEpoch = this.resetEpoch;
      rec.updatedAt = Date.now();
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/contribs/${encodeURIComponent(contribKey)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rec)
        });
        this.lastCloudSyncAt = Date.now();
      } catch (e) {}
    },

    async _pushFootprintToCloud(fpId, fpObj) {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/footprints/${encodeURIComponent(fpId)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fpObj)
        });
      } catch (e) {}
    },

    async _pushDecorationToCloud(decorId, obj) {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/decorations/${encodeURIComponent(decorId)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(obj)
        });
      } catch (e) {}
    },

    async _pushFarmToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/farm.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.farm))
        });
      } catch (e) {}
    },

    async _pushFeastPartyToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/feastParty.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.feastParty))
        });
      } catch (e) {}
    },

    async _pushRatingToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/rating.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.rating))
        });
      } catch (e) {}
    },

    async _pushDorcasToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/dorcas.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.dorcas))
        });
      } catch (e) {}
    },

    async _pushRandomEventToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/randomEvent.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.randomEvent))
        });
      } catch (e) {}
    },

    async _pushBagToCloud() {
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (!base || typeof fetch !== 'function' || !this.firebaseHydrated) return;
      const roomKey = encodeURIComponent(this.roomId);
      const myKey = this.getMyPlayerKey();
      this.bagDirty = false;
      const payload = Object.assign({
        resetEpoch: this.resetEpoch,
        updatedAt: this.bagUpdatedAt || Date.now(),
        harvestOrder: Array.isArray(this.harvestOrder) ? this.harvestOrder.slice() : []
      }, this.bag);
      try {
        await fetch(`${base}/mp_rooms/${roomKey}/bags/${encodeURIComponent(myKey)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        this.lastCloudSyncAt = Date.now();
      } catch (e) {
        this.bagDirty = true;
      }
    },

    postNewsItem(icon, text, actorOverride) {
      const item = {
        id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        ts: Date.now(),
        actor: actorOverride || this.getMyPlayerName(),
        icon: icon || '💬',
        text: String(text || '')
      };
      this.news.unshift(item);
      if (this.news.length > MAX_NEWS_ITEMS) this.news.length = MAX_NEWS_ITEMS;
      this.saveLocalState();
      this.updateBulletinBoardTexture();
      this.refreshOpenModalsIfVisible();

      if (window.MiracleMultiplayer && window.MiracleMultiplayer.active) {
        window.MiracleMultiplayer.broadcastMessage({
          type: 'village_news',
          peerId: window.MiracleMultiplayer.peerId,
          item
        });
      }

      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (base && typeof fetch === 'function') {
        const roomKey = encodeURIComponent(this.roomId);
        try {
          fetch(`${base}/mp_rooms/${roomKey}/news.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item)
          }).catch(() => {});
        } catch (e) {}
      }
      return item;
    },

    recordDeposit(buildId, rawWood, rawStone) {
      const proj = PROJECTS[buildId];
      if (!proj) return { addWood: 0, addStone: 0, justCompleted: false };
      const curProg = this.getBuildProgress(buildId);
      const addWood = Math.min(Math.max(0, rawWood || 0), Math.max(0, proj.woodReq - curProg.wood));
      const addStone = Math.min(Math.max(0, rawStone || 0), Math.max(0, proj.stoneReq - curProg.stone));
      if (addWood <= 0 && addStone <= 0) {
        return { addWood: 0, addStone: 0, justCompleted: false };
      }

      const wasCompleted = curProg.completed;
      const myKey = this.getMyPlayerKey();
      const myName = this.getMyPlayerName();
      const rec = this._ensureContribRecord(myKey, myName);
      rec.resetEpoch = this.resetEpoch;
      rec.builds[buildId].wood += addWood;
      rec.builds[buildId].stone += addStone;
      rec.actions.build = (rec.actions.build || 0) + 1;
      rec.updatedAt = Date.now();

      this.bag.wood = Math.max(0, this.bag.wood - addWood);
      this.bag.stone = Math.max(0, this.bag.stone - addStone);
      this.activeFocusBuildId = buildId;

      const afterProg = this.getBuildProgress(buildId);
      const justCompleted = (!wasCompleted && afterProg.completed);
      if (justCompleted && !this.footprints[buildId]) {
        const fpObj = { id: buildId, completedAt: Date.now(), completedBy: myName };
        this.footprints[buildId] = fpObj;
        this._pushFootprintToCloud(buildId, fpObj);
      }

      this._syncLegacyMpMissionFields();
      this.saveLocalState();
      this.contribDirty = true;

      // 소식 등록
      const matParts = [];
      if (addWood > 0) matParts.push(`🪵나무 ${addWood}개`);
      if (addStone > 0) matParts.push(`🪨돌 ${addStone}개`);
      this.postNewsItem(proj.icon, `${myName}님이 ${proj.name}에 ${matParts.join(' · ')}를 쌓았어요!`, myName);
      if (justCompleted) {
        this.postNewsItem('🎉', `${proj.icon} [${proj.name}]이(가) 모두의 힘으로 완공되었어요!`, myName);
      }

      // 3D 비주얼 즉시 갱신
      if (buildId === 'rock_house') {
        this.rebuildGrandRockHouseVisuals();
      } else {
        this.rebuildShopVisuals(buildId);
        if (justCompleted) {
          if (buildId === 'shop_fish') this.rebuildFishingSpotVisuals();
          if (buildId === 'shop_grain') this.rebuildFarmVisuals();
          if (buildId === 'shop_milk' || buildId === 'shop_cloth') this.rebuildPastureVisuals();
        }
      }
      this._syncAfterLocalMutation({ footprints: this.footprints });

      if (justCompleted) {
        this.showCompletionVerseDialog(buildId);
      }
      return { addWood, addStone, justCompleted };
    },

    _syncAfterLocalMutation(extraBroadcast = {}) {
      this._syncLegacyMpMissionFields();
      this.saveLocalState();
      this.updateAllWorldLabels();
      this.updateBulletinBoardTexture();
      const myKey = this.getMyPlayerKey();
      const rec = this._ensureContribRecord(myKey, this.getMyPlayerName());
      if (window.MiracleMultiplayer && window.MiracleMultiplayer.active) {
        window.MiracleMultiplayer.broadcastMessage(Object.assign({
          type: 'village_sync',
          peerId: window.MiracleMultiplayer.peerId,
          resetEpoch: this.resetEpoch,
          contribs: { [myKey]: rec },
          footprints: this.footprints
        }, extraBroadcast));
        window.MiracleMultiplayer.syncHUD();
      }
      if (typeof updateMiracleNotebookHudBadge === 'function') {
        updateMiracleNotebookHudBadge();
      }
      this.syncMyContribToCloud();
      this.refreshOpenModalsIfVisible();
    },

    showVerseDialogCard(opts) {
      if (typeof playSfx === 'function') playSfx('clear');
      if (typeof openMiracleDialog === 'function') {
        openMiracleDialog({
          speaker: opts.speaker || '📖 말씀',
          category: 'word',
          badgeLabel: opts.badgeLabel || `📖 완료 말씀 · ${opts.verseRef}`,
          text: `${opts.verseText} (${opts.verseRef})${opts.extraHint ? '\n\n💡 ' + opts.extraHint : ''}`,
          voiceKey: opts.voiceKey || null,
          audioUrl: opts.audioUrl || null,
          btnText: opts.btnText || '🙌 아멘!'
        });
      }
    },

    showCompletionVerseDialog(buildId) {
      const proj = PROJECTS[buildId];
      if (!proj) return;
      if (buildId === 'rock_house') {
        const safeX = proj.teleportPos.x, safeZ = proj.teleportPos.z;
        const dist = (typeof playerPos !== 'undefined' && playerPos) ? Math.hypot(playerPos.x - proj.pos.x, playerPos.z - proj.pos.z) : 99;
        if (dist < 7.5 && typeof playerPos !== 'undefined' && playerPos) {
          const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(safeX, safeZ) : 0.25;
          playerPos.set(safeX, sy, safeZ);
          if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
          if (typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
        }
      }
      this.showVerseDialogCard({
        speaker: `${proj.icon} ${proj.name} 완공!`,
        badgeLabel: `📖 협동 건축 완료 말씀 · ${proj.verseRef}`,
        verseRef: proj.verseRef,
        verseText: proj.verseText,
        voiceKey: proj.voiceKey || `mp_${buildId}_01`,
        extraHint: proj.stage2Hint,
        btnText: buildId === 'rock_house' ? '🙌 아멘! 2층 반석의 집 둘러보기' : `🙌 아멘! ${proj.name} 활동 시작!`
      });
    },

    isNightTimeNow() {
      return false;
    },

    getGoodUnitPrice(goodId) {
      const meta = GOODS_META[goodId];
      if (!meta) return 0;
      return meta.price;
    },

    // =========================================================================
    // 2단계 액션 (갈릴리 낚시 · 우물 5단계 농사 · 목축 · 납품 · NPC 구매 · 성전 헌금 · 꾸미기)
    // =========================================================================
    performFishingAction() {
      if (!this.isActivityUnlocked('fishing')) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🔒 먼저 마을의 [🐟 생선 가게]를 완공해야 낚시가 열려요!');
        return { ok: false, reason: 'locked' };
      }
      if (this.bag.fish >= GOODS_META.fish.maxCarry) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🎒 물고기를 가득(${GOODS_META.fish.maxCarry}마리) 잡았어요! 생선 가게에 납품해 보세요!`);
        return { ok: false, reason: 'bag_full' };
      }
      const reqHits = 3;
      this.fishingHits = (Number(this.fishingHits) || 0) + 1;
      if (this.fishingHits < reqHits) {
        if (typeof playSfx === 'function') playSfx('switch');
        if (typeof showToast === 'function') showToast(`🎣 찌가 흔들려요! (${this.fishingHits}/${reqHits})`);
        return { ok: true, caught: false, hits: this.fishingHits };
      }
      this.fishingHits = 0;
      const gain = Math.min(1, Math.max(0, GOODS_META.fish.maxCarry - (Number(this.bag.fish) || 0)));
      this.bag.fish = (Number(this.bag.fish) || 0) + gain;
      if (gain > 0) this.recordHarvestOrder('fish');
      const rec = this._ensureContribRecord(this.getMyPlayerKey(), this.getMyPlayerName());
      rec.resetEpoch = this.resetEpoch;
      rec.actions.fish = (rec.actions.fish || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;
      this._syncAfterLocalMutation();
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') {
        showToast(`🐟 싱싱한 갈릴리 물고기 ${gain}마리 낚시 성공! (가방 🐟${this.bag.fish}/${GOODS_META.fish.maxCarry})`);
      }
      return { ok: true, caught: true, gained: gain, fish: this.bag.fish };
    },

    performWellWaterAction() {
      if (!this.isActivityUnlocked('well')) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🔒 먼저 [🌾 곡물 가게]를 완공하면 농사용 우물 물을 길을 수 있어요!');
        return { ok: false, reason: 'locked' };
      }
      if (this.bag.waterBucket >= this.maxCarryWater) {
        if (typeof showToast === 'function') showToast(`💧 이미 양동이에 물이 가득(${this.maxCarryWater}통) 담겨 있어요! 밭으로 가보세요!`);
        return { ok: false, reason: 'full' };
      }
      if (this.wellDrawAnim && this.wellDrawAnim.active) {
        if (typeof showToast === 'function') showToast('💧 두레박으로 우물 물을 끌어올리고 있어요!');
        return { ok: false, reason: 'busy' };
      }
      this.wellDrawAnim = {
        active: true,
        elapsed: 0,
        duration: 1.65,
        splashed: false,
        nextDropAt: 0.80,
        holdFilledTimer: 0
      };
      if (typeof playSfx === 'function') playSfx('switch');
      if (typeof showToast === 'function') showToast('💧 두레박을 내려 야곱의 우물 물을 끌어올려요!');
      return { ok: true, started: true, duration: 1.65 };
    },

    updateWellDrawAnimation(dt, now) {
      const anim = this.wellDrawAnim;
      const rig = (typeof window !== 'undefined' && window.miracleJacobWellRig) ? window.miracleJacobWellRig : null;
      const wp = ACTIVITY_SPOTS.well.pos;
      const wy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(wp.x, wp.z) : 0.25;
      const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.1);

      if (!anim || !anim.active) {
        if (anim && anim.holdFilledTimer > 0) {
          anim.holdFilledTimer = Math.max(0, anim.holdFilledTimer - safeDt);
          if (anim.holdFilledTimer <= 0 && rig && rig.bucketWater) {
            rig.bucketWater.visible = false;
          }
        }
        if (rig && rig.wellRipple && rig.wellRipple.material) {
          const tSec = (now || performance.now()) * 0.001;
          const sc = 1.0 + Math.sin(tSec * 2.2) * 0.08;
          rig.wellRipple.scale.set(sc, sc, 1);
          rig.wellRipple.material.opacity = 0.34 + Math.sin(tSec * 2.2) * 0.08;
        }
        return;
      }

      anim.elapsed += safeDt;
      const t = Math.min(anim.elapsed, anim.duration);
      const restY = rig ? rig.restY : 1.62;
      const dipY = rig ? rig.dipY : 0.94;
      const topY = rig ? rig.topY : 2.04;
      const smooth = (u) => {
        const c = Math.max(0, Math.min(1, u));
        return c * c * (3 - 2 * c);
      };

      let bucketY = restY;
      let rollerX = 0;
      let swayZ = 0;
      let rippleSc = 1.0;
      let rippleOp = 0.42;

      if (t < 0.40) {
        // 1단계: 물레를 풀어 빈 두레박을 우물 수면까지 내리기
        const u = smooth(t / 0.40);
        bucketY = restY + (dipY - restY) * u;
        rollerX = u * 4.2;
        swayZ = Math.sin(u * Math.PI) * 0.06;
        if (rig && rig.bucketWater) rig.bucketWater.visible = false;
      } else if (t < 0.65) {
        // 2단계: 수면 첨벙 + 물 채우기 + 파문 확산
        const u = (t - 0.40) / 0.25;
        bucketY = dipY - Math.sin(u * Math.PI) * 0.05;
        rollerX = 4.2;
        swayZ = Math.sin(u * Math.PI * 2) * 0.05;
        if (!anim.splashed) {
          anim.splashed = true;
          if (rig && rig.bucketWater) rig.bucketWater.visible = true;
          if (typeof playSfx === 'function') playSfx('switch');
          if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.spawnHitParticles === 'function') {
            window.MiracleMultiplayer.spawnHitParticles(wp.x, wy + 0.96, wp.z, '#38bdf8');
          }
        }
        rippleSc = 1.0 + u * 1.15;
        rippleOp = 0.85 - u * 0.50;
      } else if (t < 1.45) {
        // 3단계: 물레를 감아 물이 가득 찬 두레박 끌어올리기
        const u = smooth((t - 0.65) / 0.80);
        bucketY = dipY + (topY - dipY) * u;
        rollerX = 4.2 - u * 11.4;
        swayZ = Math.sin(t * 14.0) * 0.09 * (1.0 - u * 0.4);
        rippleSc = 1.0 + (1.0 - u) * 0.65;
        rippleOp = 0.50 - u * 0.15;
        if (t >= anim.nextDropAt && anim.nextDropAt < 1.40) {
          anim.nextDropAt += 0.34;
          if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.spawnHitParticles === 'function') {
            window.MiracleMultiplayer.spawnHitParticles(wp.x, wy + bucketY - 0.15, wp.z, '#7dd3fc');
          }
        }
      } else {
        // 4단계: 상단 정점(topY)에서 기본 위치(restY)로 부드럽게 안착
        const u = smooth((t - 1.45) / Math.max(0.05, anim.duration - 1.45));
        bucketY = topY + (restY - topY) * u;
        rollerX = -7.2 + u * 0.92;
        swayZ = Math.sin(t * 12.0) * 0.04 * (1.0 - u);
      }

      if (rig) {
        if (rig.rollerPivot) rig.rollerPivot.rotation.x = rollerX;
        if (rig.bucketPivot) {
          rig.bucketPivot.position.y = bucketY;
          rig.bucketPivot.rotation.z = swayZ;
        }
        if (rig.ropeMesh) {
          rig.ropeMesh.scale.y = Math.max(0.18, rig.ropeAnchorY - (bucketY + rig.bailOffsetY));
        }
        if (rig.wellRipple) {
          rig.wellRipple.scale.set(rippleSc, rippleSc, 1);
          if (rig.wellRipple.material) rig.wellRipple.material.opacity = rippleOp;
        }
      }

      if (anim.elapsed >= anim.duration) {
        anim.active = false;
        anim.holdFilledTimer = 2.6;
        if (rig) {
          if (rig.bucketPivot) {
            rig.bucketPivot.position.y = restY;
            rig.bucketPivot.rotation.z = 0;
          }
          if (rig.ropeMesh) {
            rig.ropeMesh.scale.y = Math.max(0.18, rig.ropeAnchorY - (restY + rig.bailOffsetY));
          }
          if (rig.bucketWater) rig.bucketWater.visible = true;
        }
        this.bag.waterBucket = this.maxCarryWater;
        this.saveBagLocal();
        this.refreshOpenModalsIfVisible();
        this.updateAllWorldLabels();
        if (typeof playSfx === 'function') playSfx('rescue');
        if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.spawnHitParticles === 'function') {
          window.MiracleMultiplayer.spawnHitParticles(wp.x, wy + 1.85, wp.z, '#38bdf8');
        }
        if (typeof showToast === 'function') {
          showToast(`💧 야곱의 우물에서 맑은 물 ${this.maxCarryWater}통을 끌어올렸어요!`);
        }
        if (window.MiracleMultiplayer) {
          if (typeof window.MiracleMultiplayer.syncHUD === 'function') window.MiracleMultiplayer.syncHUD();
          if (typeof window.MiracleMultiplayer.updateHarvestButtonUI === 'function') window.MiracleMultiplayer.updateHarvestButtonUI();
        }
      }
    },

    purchaseFarmSeeds(qty = 1, isStarterFree = false) {
      if (!this.isActivityUnlocked('farm')) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🔒 먼저 [🌾 곡물 가게]를 완공해야 씨앗을 구입할 수 있어요!');
        return { ok: false, reason: 'locked' };
      }
      if ((this.bag.seed || 0) >= this.maxCarrySeed) {
        if (typeof showToast === 'function') showToast(`🌱 이미 밀 씨앗을 가득(${this.bag.seed}/${this.maxCarrySeed}개) 가지고 있어요!`);
        return { ok: false, reason: 'full' };
      }
      const econ = this.getEconomySummary();
      const myName = this.getMyPlayerName();
      const myKey = this.getMyPlayerKey();
      const rec = this._ensureContribRecord(myKey, myName);
      rec.resetEpoch = this.resetEpoch;

      let addQty = 1;
      let cost = SEED_UNIT_COST;
      if (isStarterFree) {
        if (econ.availableTalents >= SEED_UNIT_COST || (this.bag.seed || 0) > 0) {
          if (typeof showToast === 'function') showToast('💡 공동기금이 있을 때는 달란트로 씨앗을 구입해 주세요!');
          return { ok: false, reason: 'not_eligible' };
        }
        addQty = Math.min(3, this.maxCarrySeed - (this.bag.seed || 0));
        cost = 0;
      } else {
        const want = Math.max(1, Math.floor(Number(qty) || 1));
        if (want >= SEED_BUNDLE_QTY) {
          addQty = Math.min(SEED_BUNDLE_QTY, this.maxCarrySeed - (this.bag.seed || 0));
          cost = SEED_BUNDLE_COST;
        } else {
          addQty = Math.min(want, this.maxCarrySeed - (this.bag.seed || 0));
          cost = addQty * SEED_UNIT_COST;
        }
        if (econ.availableTalents < cost) {
          if (typeof playSfx === 'function') playSfx('wrong');
          if (typeof showToast === 'function') showToast(`🪙 밀 씨앗 구입에 ${cost} 달란트가 필요해요! (현재 ${econ.availableTalents} 달란트)`);
          return { ok: false, reason: 'no_talents' };
        }
      }

      if (cost > 0) {
        rec.spentOnSeeds = (rec.spentOnSeeds || 0) + cost;
        rec.updatedAt = Date.now();
        this.contribDirty = true;
      }
      this.bag.seed = Math.min(this.maxCarrySeed, (this.bag.seed || 0) + addQty);
      this.saveBagLocal();
      this.saveLocalState();
      if (cost > 0) {
        this.postNewsItem('🌱', `${myName}님이 곡물 가게에서 🪙${cost} 달란트로 밀 씨앗 ${addQty}개를 구입했어요!`, myName);
      }
      this._syncAfterLocalMutation();
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') {
        showToast(cost === 0
          ? `🌱 첫 농사 지원 밀 씨앗 ${addQty}개를 무료로 받았어요! 서쪽 밭으로 가보세요!`
          : `🌱 밀 씨앗 ${addQty}개 구입 완료! (보유 ${this.bag.seed}/${this.maxCarrySeed}개)`);
      }
      return { ok: true, seed: this.bag.seed, added: addQty, cost };
    },

    getFarmGrowthInfo() {
      const f = this.farm || {};
      const step = f.step || 0;
      if (step !== 4) {
        return { isGrowing: false, isRipe: false, progress: 0, pct: 0, remainSec: FARM_GROW_DURATION_SEC };
      }
      const durMs = FARM_GROW_DURATION_SEC * 1000;
      const startAt = Number(f.growStartAt) || 0;
      const elapsedMs = startAt > 0 ? Math.max(0, Date.now() - startAt) : durMs;
      const progress = Math.max(0, Math.min(1, elapsedMs / Math.max(1000, durMs)));
      const remainMs = Math.max(0, durMs - elapsedMs);
      return {
        isGrowing: progress < 1,
        isRipe: progress >= 1,
        progress,
        pct: Math.min(100, Math.round(progress * 100)),
        remainSec: Math.ceil(remainMs / 1000)
      };
    },

    performFarmAction(targetInfo = null) {
      if (!this.isActivityUnlocked('farm')) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🔒 먼저 [🌾 곡물 가게]를 완공해야 5단계 농사가 열려요!');
        return { ok: false, reason: 'locked' };
      }
      const myName = this.getMyPlayerName();
      const rec = this._ensureContribRecord(this.getMyPlayerKey(), myName);
      rec.resetEpoch = this.resetEpoch;
      const step = this.farm.step || 0;

      if (step === 0) {
        // 1단계 돌 골라내기: 실제 돌 위치 가까이(<= FARM_ROCK_PICK_RADIUS) 이동해 1개씩 골라내기
        if (typeof playerPos === 'undefined' || !playerPos) {
          return { ok: false, reason: 'no_player' };
        }
        const fm = ACTIVITY_SPOTS.farm.pos;
        const rInfo = this._findNearestFarmRock(playerPos.x, playerPos.z);
        let chosen = null;
        if (targetInfo && Number.isInteger(targetInfo.rockIdx) && targetInfo.rockIdx >= 0 && targetInfo.rockIdx < FARM_ROCK_POINTS.length && (rInfo.mask & (1 << targetInfo.rockIdx)) === 0) {
          const [rx, rz] = FARM_ROCK_POINTS[targetInfo.rockIdx];
          const wx = fm.x + rx;
          const wz = fm.z + rz;
          const d = Math.hypot(playerPos.x - wx, playerPos.z - wz);
          if (d <= FARM_ROCK_PICK_RADIUS + 0.35) {
            chosen = { idx: targetInfo.rockIdx, wx, wz, dist: d };
          }
        }
        if (!chosen && rInfo.nearest && rInfo.nearest.dist <= FARM_ROCK_PICK_RADIUS) {
          chosen = rInfo.nearest;
        }
        if (!chosen) {
          if (typeof playSfx === 'function') playSfx('switch');
          if (typeof showToast === 'function') showToast('🪨 밭 안에 있는 돌 가까이 다가가서 골라내 주세요!');
          return { ok: false, reason: 'too_far_from_rock' };
        }

        const nextMask = rInfo.mask | (1 << chosen.idx);
        const nextSub = this._countBitMask(nextMask, FARM_ROCK_POINTS.length);
        this.farm.updatedAt = Date.now();
        if (nextSub >= FARM_ROCK_POINTS.length) {
          this.farm.step = 1;
          this.farm.subProgress = 0;
          this.farm.rockMask = 0;
          this.farm.vineMask = 0;
          if (typeof playSfx === 'function') playSfx('boost');
          if (typeof showToast === 'function') {
            showToast('🪨 밭의 돌을 모두 골라냈어요! 다음은 🌿 가시 넝쿨을 치워 볼까요?');
          }
        } else {
          this.farm.rockMask = nextMask;
          this.farm.subProgress = nextSub;
          if (typeof playSfx === 'function') playSfx('hammer');
          if (typeof showToast === 'function') {
            showToast(`🪨 밭 돌 골라내기 (${nextSub}/${FARM_ROCK_POINTS.length})`);
          }
        }
        this.rebuildFarmVisuals();
        this.updateAllWorldLabels();
        this._syncAfterLocalMutation({ farm: Object.assign({ resetEpoch: this.resetEpoch }, this.farm) });
        this._pushFarmToCloud();
        return { ok: true, step: this.farm.step, subProgress: this.farm.subProgress, rockIdx: chosen.idx, rockPos: { x: chosen.wx, z: chosen.wz } };
      }

      if (step === 1) {
        // 2단계 넝쿨 치우기: 실제 가시 식물 가까이(<= FARM_VINE_CLEAR_RADIUS) 이동해 1그루씩 치우기
        if (typeof playerPos === 'undefined' || !playerPos) {
          return { ok: false, reason: 'no_player' };
        }
        this.farm.rockMask = 0;
        const fm = ACTIVITY_SPOTS.farm.pos;
        const vInfo = this._findNearestFarmVine(playerPos.x, playerPos.z);
        let chosen = null;
        if (targetInfo && Number.isInteger(targetInfo.vineIdx) && targetInfo.vineIdx >= 0 && targetInfo.vineIdx < FARM_VINE_POINTS.length && (vInfo.mask & (1 << targetInfo.vineIdx)) === 0) {
          const vp = FARM_VINE_POINTS[targetInfo.vineIdx];
          const wx = fm.x + vp.x;
          const wz = fm.z + vp.z;
          const d = Math.hypot(playerPos.x - wx, playerPos.z - wz);
          if (d <= FARM_VINE_CLEAR_RADIUS + 0.35) {
            chosen = { idx: targetInfo.vineIdx, wx, wz, dist: d, meta: vp };
          }
        }
        if (!chosen && vInfo.nearest && vInfo.nearest.dist <= FARM_VINE_CLEAR_RADIUS) {
          chosen = vInfo.nearest;
        }
        if (!chosen) {
          if (typeof playSfx === 'function') playSfx('switch');
          if (typeof showToast === 'function') showToast('🌿 밭 안의 가시덤불 가까이 다가가서 치워 주세요!');
          return { ok: false, reason: 'too_far_from_vine' };
        }

        const nextMask = vInfo.mask | (1 << chosen.idx);
        const nextSub = this._countBitMask(nextMask, FARM_VINE_POINTS.length);
        const vMeta = chosen.meta || FARM_VINE_POINTS[chosen.idx] || {};
        const vName = vMeta.name || '가시넝쿨';
        this.farm.updatedAt = Date.now();
        if (nextSub >= FARM_VINE_POINTS.length) {
          this.farm.step = 2;
          this.farm.subProgress = 0;
          this.farm.vineMask = 0;
          if (typeof playSfx === 'function') playSfx('boost');
          if (typeof showToast === 'function') {
            showToast('🌿 가시넝쿨과 가시덤불을 깔끔히 치웠어요! 이제 🌾 곡물 가게에서 🌱 씨앗을 구입해 심어 주세요!');
          }
        } else {
          this.farm.vineMask = nextMask;
          this.farm.subProgress = nextSub;
          if (typeof playSfx === 'function') playSfx('axe');
          if (typeof showToast === 'function') {
            showToast(`🌿 ${vName} 치우기 (${nextSub}/${FARM_VINE_POINTS.length})`);
          }
        }
        this.rebuildFarmVisuals();
        this.updateAllWorldLabels();
        this._syncAfterLocalMutation({ farm: Object.assign({ resetEpoch: this.resetEpoch }, this.farm) });
        this._pushFarmToCloud();
        return {
          ok: true,
          step: this.farm.step,
          subProgress: this.farm.subProgress,
          vineIdx: chosen.idx,
          vineName: vName,
          vinePos: { x: chosen.wx, z: chosen.wz },
          particleHex: vMeta.particleHex || '#4d7c0f'
        };
      }

      if (step === 2) {
        // 3단계 공방에서 구입한 씨앗 심기
        if (this.bag.seed <= 0) {
          if (typeof playSfx === 'function') playSfx('wrong');
          if (typeof showToast === 'function') showToast('🪑 먼저 [마을살림 공방] 🌱 씨앗 구매 탭에서 밀 씨앗을 구입해 와 주세요!');
          return { ok: false, reason: 'need_seed' };
        }
        this.bag.seed = Math.max(0, this.bag.seed - 1);
        this.farm.subProgress = (this.farm.subProgress || 0) + 1;
        this.farm.updatedAt = Date.now();
        if (this.farm.subProgress >= 3) {
          this.farm.step = 3;
          this.farm.subProgress = 0;
          if (typeof playSfx === 'function') playSfx('boost');
          if (typeof showToast === 'function') showToast('🌱 고랑마다 씨앗을 모두 심었어요! 이제 💧 야곱의 우물에서 물을 길어 와 주세요!');
        } else {
          if (typeof playSfx === 'function') playSfx('count');
          if (typeof showToast === 'function') showToast(`🌱 밭에 씨앗 심기 (${this.farm.subProgress}/3)`);
        }
        this.rebuildFarmVisuals();
        this._syncAfterLocalMutation({ farm: Object.assign({ resetEpoch: this.resetEpoch }, this.farm) });
        this._pushFarmToCloud();
        return { ok: true, step: this.farm.step, subProgress: this.farm.subProgress };
      }

      if (step === 3) {
        // 4단계 우물 물주기 → 완료 시 2분(120초) 자연 성장 시작!
        if (this.bag.waterBucket <= 0) {
          if (typeof playSfx === 'function') playSfx('wrong');
          if (typeof showToast === 'function') showToast('💧 우물 물이 부족해요! 북쪽 [-32, -12] 야곱의 우물에서 물을 길어 오세요!');
          return { ok: false, reason: 'need_water' };
        }
        this.bag.waterBucket = Math.max(0, this.bag.waterBucket - 1);
        this.farm.subProgress = (this.farm.subProgress || 0) + 1;
        this.farm.updatedAt = Date.now();
        if (this.farm.subProgress >= 3) {
          this.farm.step = 4;
          this.farm.subProgress = 0;
          this.farm.growStartAt = Date.now();
          this.farm.matureNotifiedCycle = -1;
          this.postNewsItem('💧', `${myName}님이 야곱의 우물 물을 듬뿍 주었어요! (2분 뒤 황금 밀 수확 가능)`, myName);
          if (typeof playSfx === 'function') playSfx('boost');
          if (typeof showToast === 'function') showToast('💧 우물 물을 모두 주었어요! 2분 동안 곡식이 쑥쑥 자라 노랗게 변하면 수확해 주세요!');
        } else {
          if (typeof playSfx === 'function') playSfx('switch');
          if (typeof showToast === 'function') showToast(`💧 밭에 우물 물주기 (${this.farm.subProgress}/3)`);
        }
        this.rebuildFarmVisuals();
        this._syncAfterLocalMutation({ farm: Object.assign({ resetEpoch: this.resetEpoch }, this.farm) });
        this._pushFarmToCloud();
        return { ok: true, step: this.farm.step, subProgress: this.farm.subProgress, actionKind: 'water' };
      }

      // 5단계 자연 성장(2분) 확인 및 황금빛 수확 (step === 4)
      const gInfo = this.getFarmGrowthInfo();
      if (!gInfo.isRipe) {
        if (typeof playSfx === 'function') playSfx('switch');
        if (typeof showToast === 'function') {
          showToast(`🌱 곡식이 천천히 자라고 있어요! (${gInfo.pct}% · 약 ${gInfo.remainSec}초 뒤 노랗게 익으면 수확)`);
        }
        return { ok: false, reason: 'growing', pct: gInfo.pct, remainSec: gInfo.remainSec };
      }
      if (this.bag.wheat >= GOODS_META.wheat.maxCarry) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🎒 밀단이 가득(${GOODS_META.wheat.maxCarry}단) 찼어요! 곡물 가게에 먼저 납품해 주세요!`);
        return { ok: false, reason: 'bag_full' };
      }
      const gain = Math.min(3, GOODS_META.wheat.maxCarry - this.bag.wheat);
      this.bag.wheat += gain;
      if (gain > 0) this.recordHarvestOrder('wheat');
      rec.actions.farm = (rec.actions.farm || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;

      this.farm.cycle = (this.farm.cycle || 0) + 1;
      this.farm.step = 0;
      this.farm.subProgress = 0;
      this.farm.rockMask = 0;
      this.farm.vineMask = 0;
      this.farm.growStartAt = 0;
      this.farm.matureNotifiedCycle = -1;
      this.farm.updatedAt = Date.now();

      this.postNewsItem('🌾', `${myName}님이 노랗게 익은 황금 밀단 ${gain}단을 정성껏 수확했어요!`, myName);
      this.rebuildFarmVisuals();
      this._syncAfterLocalMutation({ farm: Object.assign({ resetEpoch: this.resetEpoch }, this.farm) });
      this._pushFarmToCloud();
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') showToast(`🌾 황금빛 밀단 ${gain}단 수확 완료! 곡물 가게에 납품하면 🪙 달란트가 모여요!`);
      return { ok: true, harvested: gain, wheat: this.bag.wheat };
    },

    performPastureAction(sheepObj) {
      const sheep = sheepObj || (this.pastureSheep && this.pastureSheep[0]);
      if (!sheep) return { ok: false, reason: 'none' };
      const kind = (sheep.careKind === 'wool') ? 'wool' : 'milk';
      if (!this.isActivityUnlocked(kind)) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') {
          showToast(kind === 'milk'
            ? '🔒 먼저 [🥛 양젖 가게]를 완공해야 양젖짜기가 열려요!'
            : '🔒 먼저 [👕 옷가게]를 완공해야 양털깎기가 열려요!');
        }
        return { ok: false, reason: 'locked' };
      }
      if ((sheep.cooldown || 0) > 0) {
        if (typeof showToast === 'function') {
          showToast(`🐑 양이 잠깐 쉬고 있어요 (${Math.ceil(sheep.cooldown)}초 뒤 다시 가능)!`);
        }
        return { ok: false, reason: 'cooldown' };
      }
      const meta = GOODS_META[kind];
      if (this.bag[kind] >= meta.maxCarry) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🎒 ${meta.name}이 가득(${meta.maxCarry}개) 찼어요! ${PROJECTS[meta.shopId].name}에 납품해 주세요!`);
        return { ok: false, reason: 'bag_full' };
      }

      this.bag[kind] += 1;
      this.recordHarvestOrder(kind);
      const cdMax = (kind === 'milk') ? 10.0 : 14.0;
      sheep.cooldown = cdMax;
      sheep.cooldownMax = cdMax;
      if (kind === 'wool') {
        this._setSheepWoolFullness(sheep, 0.0);
      }

      const rec = this._ensureContribRecord(this.getMyPlayerKey(), this.getMyPlayerName());
      rec.resetEpoch = this.resetEpoch;
      rec.actions.livestock = (rec.actions.livestock || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;
      this._syncAfterLocalMutation();
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') {
        showToast(kind === 'milk'
          ? `🥛 신선한 양젖 1병을 짰어요! (가방 🥛${this.bag.milk}/${meta.maxCarry})`
          : `🧶 포근한 양털 1뭉치를 깎았어요! (가방 🧶${this.bag.wool}/${meta.maxCarry})`);
      }
      return { ok: true, kind, qty: this.bag[kind], nightSlow: false };
    },

    deliverGoodsToShop(shopId) {
      const goodId = SHOP_TO_GOOD[shopId];
      const meta = GOODS_META[goodId];
      const proj = PROJECTS[shopId];
      if (!meta || !proj || !this.getBuildProgress(shopId).completed) {
        return { ok: false, qty: 0, reason: 'not_built' };
      }
      const qty = Math.max(0, Number(this.bag[goodId]) || 0);
      if (qty <= 0) {
        if (typeof showToast === 'function') showToast(`🎒 납품할 ${meta.icon} ${meta.name}이(가) 가방에 없어요!`);
        return { ok: false, qty: 0, reason: 'empty' };
      }

      const myName = this.getMyPlayerName();
      const rec = this._ensureContribRecord(this.getMyPlayerKey(), myName);
      rec.resetEpoch = this.resetEpoch;
      rec.delivered[goodId] = (rec.delivered[goodId] || 0) + qty;
      rec.actions.deliver = (rec.actions.deliver || 0) + 1;
      rec.updatedAt = Date.now();
      this.bag[goodId] = 0;
      this.clearHarvestOrderForGood(goodId);
      this.contribDirty = true;

      this.postNewsItem(meta.icon, `${myName}님이 ${proj.name}에 ${meta.name} ${qty}개를 정성껏 진열했어요!`, myName);
      this._syncAfterLocalMutation();
      if (typeof playSfx === 'function') playSfx('build');
      if (typeof showToast === 'function') {
        showToast(`🛒 ${proj.name}에 ${meta.icon} ${meta.name} ${qty}개 납품 완료! 곧 마을 손님들이 사러 올 거예요!`);
      }
      return { ok: true, qty, goodId };
    },

    processNpcShopPurchase(shopId, customerName) {
      const goodId = SHOP_TO_GOOD[shopId];
      const meta = GOODS_META[goodId];
      const proj = PROJECTS[shopId];
      if (!meta || !proj || !this.getBuildProgress(shopId).completed) return { sold: false };
      const myName = this.getMyPlayerName();
      const myKey = this.getMyPlayerKey();
      const myRec = this._ensureContribRecord(myKey, myName);

      // 방 전체 원장에서 미판매 재고(delivered > sold) 보유 원장을 우선 본인 -> 타 대원 순으로 탐색
      let targetKey = null;
      let targetRec = null;
      const myDel = Math.max(0, Number(myRec.delivered && myRec.delivered[goodId]) || 0);
      const mySol = Math.max(0, Number(myRec.sold && myRec.sold[goodId]) || 0);
      if (myDel > mySol) {
        targetKey = myKey;
        targetRec = myRec;
      } else {
        const ep = this.resetEpoch;
        const keys = Object.keys(this.contribs || {});
        for (let i = 0; i < keys.length; i++) {
          const ck = keys[i];
          const cRec = this.contribs[ck];
          if (!cRec || (Number(cRec.resetEpoch) || 0) !== ep) continue;
          const cDel = Math.max(0, Number(cRec.delivered && cRec.delivered[goodId]) || 0);
          const cSol = Math.max(0, Number(cRec.sold && cRec.sold[goodId]) || 0);
          if (cDel > cSol) {
            targetKey = ck;
            targetRec = cRec;
            break;
          }
        }
      }
      if (!targetRec) return { sold: false };

      const unitPrice = this.getGoodUnitPrice(goodId);
      if (!targetRec.sold || typeof targetRec.sold !== 'object') targetRec.sold = {};
      const curSol = Math.max(0, Number(targetRec.sold[goodId]) || 0);
      targetRec.resetEpoch = this.resetEpoch;
      targetRec.sold[goodId] = curSol + 1;
      targetRec.updatedAt = Date.now();
      if (targetKey === myKey) {
        this.contribDirty = true;
      } else {
        this._pushContribKeyToCloud(targetKey);
      }

      const cName = customerName || (VILLAGER_CUSTOMERS[0] && VILLAGER_CUSTOMERS[0].name) || '마르다';
      const priceLabel = `+${unitPrice} 달란트`;
      this.postNewsItem('🪙', `${cName}님이 ${proj.name}에서 ${meta.name} 1개를 사갔어요! (${priceLabel})`, cName);
      this._syncAfterLocalMutation();
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') {
        showToast(`🛍️ ${cName}님이 ${proj.icon} ${proj.name}에서 ${meta.name}을 사갔어요! (${priceLabel} · 공동기금 ${this.treasury.talents})`);
      }
      return { sold: true, earned: unitPrice, isNight: false, availableTalents: this.treasury.talents, customerName: cName };
    },

    offerTalentsToTemple(maxAmount) {
      const econ = this.getEconomySummary();
      const remainingNeed = Math.max(0, TEMPLE_TARGET_TALENTS - econ.offeredToTemple);
      const isThanksOffering = (remainingNeed <= 0);
      if (econ.availableTalents <= 0) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🪙 성전에 헌금할 공동기금 달란트가 부족해요! 상점에 물건을 납품해 보세요!');
        return { offered: 0, reason: 'no_talents' };
      }
      const cap = (typeof maxAmount === 'number' && maxAmount > 0) ? Math.floor(maxAmount) : econ.availableTalents;
      const offerAmt = isThanksOffering
        ? Math.min(econ.availableTalents, cap)
        : Math.min(econ.availableTalents, remainingNeed, cap);
      if (offerAmt <= 0) return { offered: 0 };

      const prevStage = econ.templeStage;
      const myName = this.getMyPlayerName();
      const rec = this._ensureContribRecord(this.getMyPlayerKey(), myName);
      rec.resetEpoch = this.resetEpoch;
      rec.offeredTalents = (rec.offeredTalents || 0) + offerAmt;
      rec.actions.offer = (rec.actions.offer || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;

      this.recordTempleOfferForRating(Date.now());
      const afterEcon = this.getEconomySummary();
      const justCompleted = !isThanksOffering && afterEcon.templeCompleted;
      if (justCompleted && !this.footprints.temple) {
        const fpObj = { id: 'temple', completedAt: Date.now(), completedBy: myName };
        this.footprints.temple = fpObj;
        this._pushFootprintToCloud('temple', fpObj);
      }

      if (isThanksOffering) {
        this.postNewsItem('🙏', `${myName}님이 완공된 성전에 감사 헌금 🪙${offerAmt} 달란트를 봉헌했어요!`, myName);
      } else {
        this.postNewsItem('⛪', `${myName}님이 성전 건축 헌금으로 🪙${offerAmt} 달란트를 봉헌했어요! (${afterEcon.offeredToTemple.toLocaleString()}/${TEMPLE_TARGET_TALENTS.toLocaleString()})`, myName);
      }
      if (justCompleted) {
        this.postNewsItem('👑', '⛪✨ 모두의 정성으로 30공정 예루살렘 대성전이 마침내 완공되었어요!', myName);
      }

      this.rebuildTempleVisuals();
      this._checkVillageRatingGradeUp();
      this._pushRatingToCloud();
      this._syncAfterLocalMutation({ footprints: this.footprints, rating: this.rating });

      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.spawnHitParticles === 'function') {
        const op = ACTIVITY_SPOTS.temple.offerPos;
        const oy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(op.x, op.z) : 0.25;
        window.MiracleMultiplayer.spawnHitParticles(op.x, oy + 1.2, op.z, '#facc15');
      }

      if (justCompleted) {
        this.showVerseDialogCard({
          speaker: '⛪ 예루살렘 대성전 완공!',
          badgeLabel: `📖 성전 건축 완료 말씀 · ${TEMPLE_META.verseRef}`,
          verseRef: TEMPLE_META.verseRef,
          verseText: TEMPLE_META.verseText,
          voiceKey: TEMPLE_META.voiceKey || 'mp_temple_01',
          extraHint: '웅장한 성전산 돌계단을 올라 안뜰과 황금 성소 앞까지 직접 걸어가 구경해 보세요!',
          btnText: '🙌 아멘! 대성전 계단 오르기'
        });
      } else if (isThanksOffering) {
        if (typeof playSfx === 'function') playSfx('rescue');
        if (typeof showToast === 'function') showToast(`🙏 감사 헌금 🪙${offerAmt} 달란트 봉헌 완료! 우리 마을 평가도 함께 높아졌어요!`);
      } else if (afterEcon.templeStage > prevStage) {
        if (typeof playSfx === 'function') playSfx('boost');
        if (typeof showToast === 'function') showToast(`⛪ 성전 건축 ${afterEcon.templeStage}/${TEMPLE_MAX_STAGE}공정 올라갔어요! (${afterEcon.offeredToTemple.toLocaleString()}/${TEMPLE_TARGET_TALENTS.toLocaleString()} 달란트)`);
      } else {
        if (typeof playSfx === 'function') playSfx('build');
        if (typeof showToast === 'function') showToast(`🪙 성전 건축에 ${offerAmt} 달란트를 기쁨으로 봉헌했어요!`);
      }
      return { offered: offerAmt, offeredTotal: afterEcon.offeredToTemple, templeStage: afterEcon.templeStage, justCompleted, isThanksOffering };
    },

    recordDorcasOfferForRating(nowMs) {
      if (!this.rating || typeof this.rating !== 'object') {
        this.rating = { resetEpoch: this.resetEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], dorcasOfferCount: 0, lastGradeIndex: 0, updatedAt: Date.now() };
      }
      this.rating.dorcasOfferCount = (Number(this.rating.dorcasOfferCount) || 0) + 1;
      this.rating.updatedAt = nowMs || Date.now();
    },

    offerTalentsToDorcas(maxAmount) {
      const econ = this.getEconomySummary();
      if (econ.dorcasStatus === 'healed') {
        const dLeft = Math.max(1, econ.dorcasDaysLeft || DORCAS_RESPAWN_DAYS);
        const minLeft = dLeft * 15;
        if (typeof playSfx === 'function') playSfx('switch');
        if (typeof showToast === 'function') showToast(`💝 도르가 헌금으로 다친 이웃이 이미 건강해졌어요! (약 ${minLeft}분 뒤 새 도움이 열려요)`);
        return { offered: 0, reason: 'already_healed', daysLeft: dLeft };
      }
      if (econ.availableTalents <= 0) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🪙 도르가 헌금에 넣을 공동기금 달란트가 부족해요! 상점에 물건을 납품해 보세요!');
        return { offered: 0, reason: 'no_talents' };
      }
      const cap = (typeof maxAmount === 'number' && maxAmount > 0) ? Math.floor(maxAmount) : econ.availableTalents;
      const offerAmt = Math.min(econ.availableTalents, econ.dorcasRemain, cap);
      if (offerAmt <= 0) return { offered: 0 };

      const myName = this.getMyPlayerName();
      const rec = this._ensureContribRecord(this.getMyPlayerKey(), myName);
      rec.resetEpoch = this.resetEpoch;
      rec.offeredDorcas = (rec.offeredDorcas || 0) + offerAmt;
      if (!rec.actions) rec.actions = {};
      rec.actions.dorcas = (rec.actions.dorcas || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;

      this.recordDorcasOfferForRating(Date.now());
      const afterEcon = this.getEconomySummary();
      const justCompleted = (afterEcon.dorcasCycleOffered >= DORCAS_TARGET_TALENTS);

      if (!this.dorcas || typeof this.dorcas !== 'object') {
        this.dorcas = { resetEpoch: this.resetEpoch, cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1, lastOfferedAt: 0, lastAlertedCycle: 1, updatedAt: Date.now() };
      }
      if (justCompleted) {
        const curDay = this.getCurrentMpDayIndex();
        this.dorcas.status = 'healed';
        this.dorcas.completedCount = (Number(this.dorcas.completedCount) || 0) + 1;
        this.dorcas.healedDayIndex = curDay;
        this.dorcas.nextTriggerDay = curDay + DORCAS_RESPAWN_DAYS;
        this.dorcas.lastOfferedAt = Date.now();
        this.dorcas.updatedAt = Date.now();
        if (!this.footprints.dorcas) {
          const fpObj = { id: 'dorcas', completedAt: Date.now(), completedBy: myName };
          this.footprints.dorcas = fpObj;
          this._pushFootprintToCloud('dorcas', fpObj);
        }
        this.postNewsItem('💝', `${myName}님의 마지막 🪙${offerAmt} 달란트 정성으로 도르가 헌금 900 달란트가 완성되어 다친 이웃이 건강해졌어요!`, myName);
      } else {
        this.dorcas.lastOfferedAt = Date.now();
        this.dorcas.updatedAt = Date.now();
        this.postNewsItem('💝', `${myName}님이 도르가 헌금으로 🪙${offerAmt} 달란트를 내어 이웃을 도왔어요! (${afterEcon.dorcasCycleOffered.toLocaleString()}/${DORCAS_TARGET_TALENTS.toLocaleString()})`, myName);
      }

      this._checkVillageRatingGradeUp();
      this._pushRatingToCloud();
      this._pushDorcasToCloud();
      this._syncAfterLocalMutation({ footprints: this.footprints, dorcas: this.dorcas, rating: this.rating });
      this.updateAllWorldLabels();

      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.spawnHitParticles === 'function') {
        const dp = ACTIVITY_SPOTS.dorcas.pos;
        const dy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(dp.x, dp.z) : 0.25;
        window.MiracleMultiplayer.spawnHitParticles(dp.x, dy + 1.2, dp.z, '#f472b6');
      }

      if (justCompleted) {
        if (typeof this.startDorcasHealingCutscene === 'function') {
          this.startDorcasHealingCutscene();
        }
      } else {
        if (typeof playSfx === 'function') playSfx('build');
        if (typeof showToast === 'function') showToast(`💝 도르가 헌금 🪙${offerAmt} 달란트 봉헌! (${afterEcon.dorcasCycleOffered}/${DORCAS_TARGET_TALENTS}) 마을 평가도 올라갔어요!`);
      }
      const rSum = this.getVillageRatingSummary();
      return {
        offered: offerAmt,
        cycleOffered: afterEcon.dorcasCycleOffered,
        justCompleted,
        dorcasScore: rSum.dorcasScore,
        totalScore: rSum.totalScore
      };
    },

    checkDorcasRespawn(opts = {}) {
      if (!this.dorcas || this.dorcas.status !== 'healed') return false;
      const curDay = this.getCurrentMpDayIndex();
      const nextDay = Number(this.dorcas.nextTriggerDay);
      if (!Number.isFinite(nextDay) || nextDay <= 0 || curDay < nextDay) return false;

      let rawDorcasOffered = 0;
      const ep = this.resetEpoch;
      Object.keys(this.contribs || {}).forEach(ck => {
        const rec = this.contribs[ck];
        if (rec && (Number(rec.resetEpoch) || 0) === ep) {
          rawDorcasOffered += Math.max(0, Number(rec.offeredDorcas) || 0);
        }
      });

      const nextCycle = (Number(this.dorcas.cycle) || 1) + 1;
      this.dorcas.cycle = nextCycle;
      this.dorcas.status = 'active';
      this.dorcas.cycleStartOffered = rawDorcasOffered;
      this.dorcas.healedDayIndex = -1;
      this.dorcas.nextTriggerDay = -1;
      this.dorcas.lastAlertedCycle = nextCycle;
      this.dorcas.updatedAt = Date.now();

      if (typeof this.syncDorcasPatientVisuals === 'function') this.syncDorcasPatientVisuals();
      this.postNewsItem('🚑', '다친 사람이 있어요. 도와주세요! 여리고 여관에 새 도르가 헌금(900 달란트)이 시작되었어요!', '마을 안내');
      this._pushDorcasToCloud();
      this._syncAfterLocalMutation({ dorcas: this.dorcas });
      this.updateAllWorldLabels();
      this.refreshOpenModalsIfVisible();
      if (!opts.silent && typeof this.showDorcasHelpAlert === 'function') {
        this.showDorcasHelpAlert();
      }
      return true;
    },

    getCurrentMpDayIndex() {
      const mp = window.MiracleMultiplayer;
      const offset = (mp && mp._hasServerTimeOffset && Number.isFinite(mp._serverTimeOffsetMs)) ? mp._serverTimeOffsetMs : 0;
      const cfg = window.EP4_MP_DAY_NIGHT_CONFIG || { FULL_DAY_SECONDS: 900 };
      const fullMs = Math.max(1000, (Number(cfg.FULL_DAY_SECONDS) || 900) * 1000);
      return Math.floor((Date.now() + offset) / fullMs);
    },

    _createDefaultRandomEventState(resetEpoch = 0) {
      return {
        resetEpoch: Math.max(0, Number(resetEpoch) || 0),
        seq: 0,
        active: false,
        eventId: '',
        startedAt: 0,
        nextTriggerAt: 0,
        triggerDay: -1,
        triggerProgress: 0.25,
        nextTriggerDay: -1,
        nextTriggerProgress: 0.25,
        seed: 1,
        totalCount: 10,
        rescuedMap: {},
        rewardedSeq: 0,
        completedCount: 0,
        totalRewardTalents: 0,
        lastAlertedSeq: 0,
        lastCelebratedSeq: 0,
        updatedAt: Date.now()
      };
    },

    _sanitizeRandomEventState(raw, fallbackEpoch = 0) {
      const d = this._createDefaultRandomEventState(fallbackEpoch);
      if (!raw || typeof raw !== 'object') return d;
      d.resetEpoch = Math.max(0, Number.isFinite(Number(raw.resetEpoch)) ? Number(raw.resetEpoch) : fallbackEpoch);
      d.seq = Math.max(0, Number(raw.seq) || 0);
      d.active = Boolean(raw.active);
      d.eventId = String(raw.eventId || '');
      d.startedAt = Math.max(0, Number(raw.startedAt) || 0);
      d.nextTriggerAt = Math.max(0, Number(raw.nextTriggerAt) || 0);
      d.triggerDay = Number.isFinite(Number(raw.triggerDay)) ? Number(raw.triggerDay) : -1;
      d.triggerProgress = Number.isFinite(Number(raw.triggerProgress)) ? Math.max(0.05, Math.min(0.85, Number(raw.triggerProgress))) : 0.25;
      d.nextTriggerDay = Number.isFinite(Number(raw.nextTriggerDay)) ? Number(raw.nextTriggerDay) : -1;
      d.nextTriggerProgress = Number.isFinite(Number(raw.nextTriggerProgress)) ? Math.max(0.05, Math.min(0.85, Number(raw.nextTriggerProgress))) : 0.25;
      d.seed = Math.max(1, Number(raw.seed) || 1);
      d.totalCount = Math.max(1, Number(raw.totalCount) || 10);
      if (raw.rescuedMap && typeof raw.rescuedMap === 'object') {
        Object.keys(raw.rescuedMap).forEach(k => {
          const entry = raw.rescuedMap[k];
          if (entry && typeof entry === 'object') {
            d.rescuedMap[String(k)] = { by: String(entry.by || '대원'), ts: Number(entry.ts) || Date.now() };
          }
        });
      }
      d.rewardedSeq = Math.max(0, Number(raw.rewardedSeq) || 0);
      d.completedCount = Math.max(0, Number(raw.completedCount) || 0);
      d.totalRewardTalents = Math.max(0, Number(raw.totalRewardTalents) || 0);
      d.lastAlertedSeq = Math.max(0, Number(raw.lastAlertedSeq) || 0);
      d.lastCelebratedSeq = Math.max(0, Number(raw.lastCelebratedSeq) || 0);
      d.updatedAt = Math.max(0, Number(raw.updatedAt) || Date.now());
      return d;
    },

    _randEventSeeded(seed) {
      let s = (Math.floor(Number(seed) || 1) % 2147483647);
      if (s <= 0) s += 2147483646;
      return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
    },

    isSheepScatterActive() {
      const re = this.randomEvent;
      return Boolean(re && re.active && re.eventId === 'sheep_scatter');
    },

    isSheepRescuedInEvent(sheepId) {
      const re = this.randomEvent;
      return Boolean(re && re.rescuedMap && re.rescuedMap[sheepId]);
    },

    getSheepScatterSummary() {
      const re = this.randomEvent || this._createDefaultRandomEventState(this.resetEpoch);
      const total = Math.max(1, Number(re.totalCount) || (this.pastureSheep ? this.pastureSheep.length : 10) || 10);
      const rescued = re.rescuedMap ? Object.keys(re.rescuedMap).length : 0;
      const curDay = this.getCurrentMpDayIndex();
      const nextDaysLeft = (Number(re.nextTriggerDay) > 0) ? Math.max(0, Number(re.nextTriggerDay) - curDay) : 0;
      return {
        active: Boolean(re.active && re.eventId === 'sheep_scatter'),
        eventId: re.eventId || 'sheep_scatter',
        seq: re.seq || 0,
        rescued: Math.min(total, rescued),
        total,
        leading: Array.isArray(this.localLeadingSheepIds) ? this.localLeadingSheepIds.length : 0,
        maxLead: SHEEP_SCATTER_MAX_LEAD,
        completedCount: re.completedCount || 0,
        totalRewardTalents: re.totalRewardTalents || 0,
        nextDaysLeft
      };
    },

    _ensureRandomEventBanner() {
      let banner = document.getElementById('mp-random-event-banner');
      if (!banner && document.body) {
        banner = document.createElement('div');
        banner.id = 'mp-random-event-banner';
        banner.style.zIndex = '139';
        banner.className = 'hidden pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 w-[min(92vw,540px)] rounded-2xl bg-gradient-to-r from-amber-500/95 via-orange-500/95 to-yellow-500/95 border-2 border-white text-slate-950 px-4 py-2.5 shadow-2xl flex items-center justify-between gap-2.5';
        banner.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span id="mp-re-banner-icon" class="text-2xl shrink-0">🐑💨</span>
            <div class="min-w-0">
              <div id="mp-re-banner-title" class="font-jua text-sm sm:text-base text-slate-950 leading-tight">깜짝 소동! 양들이 사방으로 흩어졌어요!</div>
              <div id="mp-re-banner-sub" class="text-[11px] font-bold text-slate-900 truncate">10분 안에 길 잃은 양을 불러 언덕 위 목자에게 데려다 주면 +150 달란트!</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="window.MiracleMpVillage.locateNearestScatteredSheep(); document.getElementById('mp-random-event-banner').classList.add('hidden');"
                    class="mc-btn px-2.5 py-1 rounded-xl bg-white hover:bg-amber-100 text-slate-950 font-jua text-xs">🔭 찾기</button>
            <button type="button" onclick="document.getElementById('mp-random-event-banner').classList.add('hidden')"
                    class="mc-btn px-2 py-1 rounded-xl bg-slate-900/15 hover:bg-slate-900/25 text-slate-950 font-jua text-xs">✕</button>
          </div>
        `;
        document.body.appendChild(banner);
      }
      return banner;
    },

    _syncRandomEventStatusPill() {
      const existing = document.getElementById('mp-random-event-pill');
      const isActive = this.isSheepScatterActive();
      if (!isActive || !(window.MiracleMultiplayer && window.MiracleMultiplayer.active)) {
        if (existing) existing.classList.add('hidden');
        return;
      }
      let pill = existing;
      if (!pill && document.body) {
        pill = document.createElement('button');
        pill.id = 'mp-random-event-pill';
        pill.type = 'button';
        pill.style.zIndex = '24';
        pill.className = 'pointer-events-auto mc-btn fixed top-14 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-amber-300/95 hover:bg-amber-200 border-2 border-white text-slate-950 font-jua text-xs shadow-lg whitespace-nowrap';
        pill.onclick = () => {
          if (this.localLeadingSheepIds && this.localLeadingSheepIds.length >= SHEEP_SCATTER_MAX_LEAD) {
            this.locateBuilding('pasture');
          } else {
            this.locateNearestScatteredSheep();
          }
        };
        document.body.appendChild(pill);
      }
      if (pill) {
        const s = this.getSheepScatterSummary();
        pill.classList.remove('hidden');
        pill.textContent = s.leading > 0
          ? `🐑 양 모으기 ${s.rescued}/${s.total} · 인솔 ${s.leading}/${s.maxLead} (터치: 안내)`
          : `🐑💨 길 잃은 양 모으기 ${s.rescued}/${s.total} (터치: 가까운 양 찾기)`;
      }
    },

    showRandomEventAlert(eventId = 'sheep_scatter') {
      const def = RANDOM_EVENT_DEFS[eventId] || RANDOM_EVENT_DEFS.sheep_scatter;
      const banner = this._ensureRandomEventBanner();
      if (banner) {
        const iconEl = document.getElementById('mp-re-banner-icon');
        const titleEl = document.getElementById('mp-re-banner-title');
        const subEl = document.getElementById('mp-re-banner-sub');
        if (iconEl) iconEl.textContent = def.icon || '🐑💨';
        if (titleEl) titleEl.textContent = '깜짝 소동! 양들이 사방으로 흩어졌어요!';
        if (subEl) subEl.textContent = `10분 안에 양 ${this.getSheepScatterSummary().total}마리를 언덕 위 목자에게 모으면 +${SHEEP_SCATTER_FULL_REWARD} 달란트!`;
        banner.classList.remove('hidden');
        if (this._randomEventAlertTimer) clearTimeout(this._randomEventAlertTimer);
        this._randomEventAlertTimer = setTimeout(() => {
          const el = document.getElementById('mp-random-event-banner');
          if (el) el.classList.add('hidden');
        }, 8500);
      }
      this._syncRandomEventStatusPill();
      if (typeof playSfx === 'function') playSfx('boost');
      if (typeof showToast === 'function') {
        showToast('🐑💨 깜짝 소동! 놀란 양들이 사방으로 흩어졌어요! 제한 시간(10분) 안에 불러서 언덕 위 목자에게 데려다 주세요!');
      }
    },

    cleanupRandomEventUiAndProps() {
      if (this._scatterLabels) {
        Object.keys(this._scatterLabels).forEach(k => {
          try { if (this._scatterLabels[k]) this._scatterLabels[k].remove(); } catch (e) {}
        });
      }
      this._scatterLabels = {};
      if (this._scatterRings) {
        Object.keys(this._scatterRings).forEach(k => {
          const r = this._scatterRings[k];
          if (r && r.parent) r.parent.remove(r);
        });
      }
      this._scatterRings = {};
      if (this._penDropoffRing && this._penDropoffRing.parent) {
        this._penDropoffRing.parent.remove(this._penDropoffRing);
      }
      this._penDropoffRing = null;
      const banner = document.getElementById('mp-random-event-banner');
      if (banner) banner.classList.add('hidden');
      const pill = document.getElementById('mp-random-event-pill');
      if (pill) pill.classList.add('hidden');
      if (this._randomEventAlertTimer) {
        clearTimeout(this._randomEventAlertTimer);
        this._randomEventAlertTimer = null;
      }
    },

    syncSheepScatterVisuals(reposition = false) {
      if (!this.isSheepScatterActive()) {
        this.cleanupRandomEventUiAndProps();
        this._syncRandomEventStatusPill();
        return;
      }
      const re = this.randomEvent;
      const sheepList = Array.isArray(this.pastureSheep) ? this.pastureSheep : [];
      if (sheepList.length === 0) return;

      // 시드 기반 결정론적 셔플 → 방 전체 모든 대원 화면에 동일한 흩어짐 위치 보장
      const rng = this._randEventSeeded(re.seed || 1);
      const pool = SHEEP_SCATTER_SPOTS.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
      }

      if (!this._scatterLabels) this._scatterLabels = {};
      if (!this._scatterRings) this._scatterRings = {};

      sheepList.forEach((sh, idx) => {
        if (!sh || !sh.mesh) return;
        const rawSpot = pool[idx % pool.length];
        const safePt = (typeof window.findSafeOpenWorldOutdoorPoint === 'function')
          ? window.findSafeOpenWorldOutdoorPoint(rawSpot.x, rawSpot.z, 0.9)
          : { x: rawSpot.x, z: rawSpot.z };
        sh.scatterHomeX = safePt.x;
        sh.scatterHomeZ = safePt.z;
        sh.scatterArea = rawSpot.area || '마을 들판';

        const rescued = this.isSheepRescuedInEvent(sh.id);
        if (rescued) {
          if (reposition) {
            const gy = (typeof getMiracleOpenWorldGroundHeight === 'function')
              ? getMiracleOpenWorldGroundHeight(sh.hillHomeX, sh.hillHomeZ) : 0.25;
            sh.mesh.position.set(sh.hillHomeX, gy, sh.hillHomeZ);
            sh.targetX = sh.hillHomeX;
            sh.targetZ = sh.hillHomeZ;
          }
          if (this._scatterLabels[sh.id]) {
            try { this._scatterLabels[sh.id].remove(); } catch (e) {}
            delete this._scatterLabels[sh.id];
          }
          if (this._scatterRings[sh.id]) {
            if (this._scatterRings[sh.id].parent) this._scatterRings[sh.id].parent.remove(this._scatterRings[sh.id]);
            delete this._scatterRings[sh.id];
          }
        } else {
          if (reposition) {
            const gy = (typeof getMiracleOpenWorldGroundHeight === 'function')
              ? getMiracleOpenWorldGroundHeight(safePt.x, safePt.z) : 0.25;
            sh.mesh.position.set(safePt.x, gy, safePt.z);
            sh.targetX = safePt.x + (rng() - 0.5) * 2.4;
            sh.targetZ = safePt.z + (rng() - 0.5) * 2.4;
            sh.waitTimer = 1.0 + rng() * 2.0;
          }
          if (!this._scatterLabels[sh.id] && typeof createWorldLabel === 'function') {
            this._scatterLabels[sh.id] = createWorldLabel('🐑 길 잃은 양!');
          }
          if (!this._scatterRings[sh.id] && typeof worldGroup !== 'undefined' && worldGroup) {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.72, 0.98, 20),
              new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
            );
            ring.rotation.x = -Math.PI * 0.5;
            worldGroup.add(ring);
            this._scatterRings[sh.id] = ring;
          }
        }
      });

      // 낮 언덕 위 목자 곁 반납 안내 초록 링
      if (!this._penDropoffRing && typeof worldGroup !== 'undefined' && worldGroup) {
        const drop = this._getSheepScatterDropoffPos();
        const dy = (typeof getMiracleOpenWorldGroundHeight === 'function')
          ? getMiracleOpenWorldGroundHeight(drop.x, drop.z) : 0.29;
        const pRing = new THREE.Mesh(
          new THREE.RingGeometry(2.2, 2.8, 28),
          new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
        );
        pRing.rotation.x = -Math.PI * 0.5;
        pRing.position.set(drop.x, dy + 0.10, drop.z);
        worldGroup.add(pRing);
        this._penDropoffRing = pRing;
      }
      this._syncRandomEventStatusPill();
    },

    _getSheepScatterDropoffPos() {
      if (this.pastureShepherd && this.pastureShepherd.mesh) {
        return { x: this.pastureShepherd.mesh.position.x, z: this.pastureShepherd.mesh.position.z };
      }
      const sp = ACTIVITY_SPOTS.pasture || {};
      return sp.hillPos ? { x: sp.hillPos.x, z: sp.hillPos.z } : { x: -68.0, z: 12.0 };
    },

    locateNearestScatteredSheep() {
      if (!this.isSheepScatterActive()) {
        return this.locateBuilding('pasture');
      }
      const list = Array.isArray(this.pastureSheep) ? this.pastureSheep : [];
      const leadSet = new Set(this.localLeadingSheepIds || []);
      let best = null;
      let bestDist = Infinity;
      const px = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.x : 0;
      const pz = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.z : 0;
      list.forEach(sh => {
        if (!sh || !sh.mesh || this.isSheepRescuedInEvent(sh.id) || leadSet.has(sh.id)) return;
        const d = Math.hypot(sh.mesh.position.x - px, sh.mesh.position.z - pz);
        if (d < bestDist) {
          bestDist = d;
          best = sh;
        }
      });
      if (!best) {
        return this.locateBuilding('pasture');
      }
      const pos = { x: best.mesh.position.x, z: best.mesh.position.z };
      const dx = pos.x - px;
      const dz = pos.z - pz;
      if (Math.hypot(dx, dz) > 0.4) {
        const aimYaw = Math.atan2(-dx, -dz);
        if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = aimYaw;
        if (typeof playerFacing !== 'undefined') playerFacing = Math.atan2(dx, dz);
      }
      this.spawnLocationLightPillar(pos, 0xfacc15);
      this.closeJournalModal();
      if (typeof showToast === 'function') {
        showToast(`🔭 가장 가까운 길 잃은 양(${best.scatterArea || '마을 들판'}, 약 ${Math.round(bestDist)}m)을 빛기둥으로 비췄어요!`);
      }
      return best;
    },

    startRandomEvent(eventId = 'sheep_scatter', opts = {}) {
      const def = RANDOM_EVENT_DEFS[eventId] || RANDOM_EVENT_DEFS.sheep_scatter;
      const curDay = this.getCurrentMpDayIndex();
      const sched = this.getPastureScheduleState();
      const curRe = this.randomEvent || this._createDefaultRandomEventState(this.resetEpoch);
      const nextSeq = (Number(curRe.seq) || 0) + 1;
      const sheepTotal = Math.max(1, (Array.isArray(this.pastureSheep) && this.pastureSheep.length) ? this.pastureSheep.length : 10);
      const nowTs = Date.now();

      this.randomEvent = Object.assign({}, curRe, {
        resetEpoch: this.resetEpoch,
        seq: nextSeq,
        active: true,
        eventId: def.id,
        startedAt: nowTs,
        triggerDay: Number.isFinite(Number(opts.triggerDay)) ? Number(opts.triggerDay) : curDay,
        triggerProgress: Number.isFinite(Number(opts.triggerProgress)) ? Number(opts.triggerProgress) : sched.progress,
        seed: Math.floor((nowTs + nextSeq * 977) % 1000000) + 17,
        totalCount: sheepTotal,
        rescuedMap: {},
        lastAlertedSeq: nextSeq,
        updatedAt: nowTs
      });
      this.localLeadingSheepIds = [];

      this.syncSheepScatterVisuals(true);
      this.postNewsItem('🐑', '깜짝 소동! 놀란 양 10마리가 언덕에서 사방으로 흩어졌어요! 제한 시간 안에 언덕 위 목자에게 데려다 주세요!', '목자 안내');
      this._pushRandomEventToCloud();
      this.saveLocalState();
      this.showRandomEventAlert(def.id);
      this.refreshOpenModalsIfVisible();
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
      return { ok: true, seq: nextSeq, eventId: def.id };
    },

    triggerRandomEventNow(eventId = 'sheep_scatter', opts = {}) {
      if (this.isSheepScatterActive()) {
        if (typeof showToast === 'function') showToast('🐑 이미 길 잃은 양 모으기 이벤트가 진행 중이에요!');
        return { ok: false, reason: 'already_active' };
      }
      return this.startRandomEvent(eventId, Object.assign({ force: Boolean(opts.force) }, opts));
    },

    catchScatteredSheep(sheepObj) {
      if (!this.isSheepScatterActive()) return { ok: false, reason: 'not_active' };
      if (!sheepObj || !sheepObj.id) return { ok: false, reason: 'invalid_sheep' };
      if (this.isSheepRescuedInEvent(sheepObj.id)) {
        if (typeof showToast === 'function') showToast('🐑 이 양은 이미 안전하게 언덕 위 목자 곁으로 돌아갔어요!');
        return { ok: false, reason: 'already_rescued' };
      }
      if (!Array.isArray(this.localLeadingSheepIds)) this.localLeadingSheepIds = [];
      if (this.localLeadingSheepIds.includes(sheepObj.id)) {
        return { ok: false, reason: 'already_leading' };
      }
      if (this.localLeadingSheepIds.length >= SHEEP_SCATTER_MAX_LEAD) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') {
          showToast(`🐑 한 번에 최대 ${SHEEP_SCATTER_MAX_LEAD}마리까지 인솔할 수 있어요! 먼저 언덕 위 목자에게 데려다 주세요!`);
        }
        return { ok: false, reason: 'lead_limit' };
      }

      this.localLeadingSheepIds.push(sheepObj.id);
      this._syncRandomEventStatusPill();
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') {
        showToast(`🐑 길 잃은 양이 뒤를 따라오기 시작했어요! (인솔 중 ${this.localLeadingSheepIds.length}/${SHEEP_SCATTER_MAX_LEAD} · 언덕 위 목자에게 안내하세요!)`);
      }
      return { ok: true, leading: this.localLeadingSheepIds.length };
    },

    deliverLeadingSheepToPen() {
      if (!this.isSheepScatterActive()) return { ok: false, count: 0 };
      const leadIds = Array.isArray(this.localLeadingSheepIds) ? this.localLeadingSheepIds.slice() : [];
      if (leadIds.length === 0) return { ok: false, count: 0 };

      const re = this.randomEvent;
      if (!re.rescuedMap || typeof re.rescuedMap !== 'object') re.rescuedMap = {};
      const myName = this.getMyPlayerName();
      const myKey = this.getMyPlayerKey();
      const rec = this._ensureContribRecord(myKey, myName);
      rec.resetEpoch = this.resetEpoch;

      let addedCount = 0;
      const nowTs = Date.now();
      leadIds.forEach(sid => {
        if (!re.rescuedMap[sid]) {
          re.rescuedMap[sid] = { by: myName, ts: nowTs };
          addedCount++;
        }
        const sh = (this.pastureSheep || []).find(item => item && item.id === sid);
        if (sh && sh.mesh) {
          const gy = (typeof getMiracleOpenWorldGroundHeight === 'function')
            ? getMiracleOpenWorldGroundHeight(sh.hillHomeX, sh.hillHomeZ) : 0.25;
          sh.mesh.position.set(sh.hillHomeX, gy, sh.hillHomeZ);
          sh.targetX = sh.hillHomeX;
          sh.targetZ = sh.hillHomeZ;
        }
        if (this._scatterLabels && this._scatterLabels[sid]) {
          try { this._scatterLabels[sid].remove(); } catch (e) {}
          delete this._scatterLabels[sid];
        }
        if (this._scatterRings && this._scatterRings[sid]) {
          if (this._scatterRings[sid].parent) this._scatterRings[sid].parent.remove(this._scatterRings[sid]);
          delete this._scatterRings[sid];
        }
      });

      this.localLeadingSheepIds = [];
      re.updatedAt = nowTs;
      if (addedCount > 0) {
        rec.actions.livestock = (rec.actions.livestock || 0) + addedCount;
        rec.updatedAt = nowTs;
        this.contribDirty = true;
      }

      const rescuedTotal = Object.keys(re.rescuedMap).length;
      const total = Math.max(1, Number(re.totalCount) || 10);
      this._syncRandomEventStatusPill();

      if (rescuedTotal >= total) {
        this.finishSheepScatterEvent({ completed: true, actorName: myName });
        return { ok: true, count: addedCount, completed: true, rescuedTotal, total };
      }

      if (addedCount > 0) {
        this.postNewsItem('🐑', `${myName}님이 길 잃은 양 ${addedCount}마리를 언덕 위 목자에게 안전하게 데려다 주었어요! (${rescuedTotal}/${total})`, myName);
      }
      this._pushRandomEventToCloud();
      this._syncAfterLocalMutation({ randomEvent: this.randomEvent });
      if (typeof playSfx === 'function') playSfx('clear');
      if (typeof showToast === 'function') {
        showToast(`🐑✨ 양 ${addedCount || leadIds.length}마리를 언덕 위 목자에게 데려다 주었어요! (${rescuedTotal}/${total}마리 완료)`);
      }
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
      this.refreshOpenModalsIfVisible();
      return { ok: true, count: addedCount, completed: false, rescuedTotal, total };
    },

    finishSheepScatterEvent(opts = {}) {
      const re = this.randomEvent;
      if (!re) return false;
      if (re.rewardedSeq >= re.seq && !re.active) return false;

      const completed = Boolean(opts.completed);
      const rescuedCnt = re.rescuedMap ? Object.keys(re.rescuedMap).length : 0;
      const total = Math.max(1, Number(re.totalCount) || 10);
      const curDay = this.getCurrentMpDayIndex();
      const reward = (re.rewardedSeq < re.seq)
        ? (completed ? SHEEP_SCATTER_FULL_REWARD : (rescuedCnt * SHEEP_SCATTER_PARTIAL_UNIT_REWARD))
        : 0;

      const nowTs = Date.now();
      re.active = false;
      re.rewardedSeq = Math.max(re.rewardedSeq || 0, re.seq || 0);
      if (completed) {
        re.completedCount = (re.completedCount || 0) + 1;
        re.lastCelebratedSeq = re.seq;
      }
      re.totalRewardTalents = (re.totalRewardTalents || 0) + reward;
      const nextGap = RANDOM_EVENT_MIN_DAYS + Math.floor(Math.random() * (RANDOM_EVENT_MAX_DAYS - RANDOM_EVENT_MIN_DAYS + 1));
      re.nextTriggerDay = curDay + nextGap;
      re.nextTriggerProgress = 0.10 + Math.random() * 0.52;
      re.nextTriggerAt = nowTs + SHEEP_SCATTER_COOLDOWN_MIN_MS + Math.random() * (SHEEP_SCATTER_COOLDOWN_MAX_MS - SHEEP_SCATTER_COOLDOWN_MIN_MS);
      re.updatedAt = nowTs;

      this.localLeadingSheepIds = [];
      this.cleanupRandomEventUiAndProps();
      this.getEconomySummary();

      if (completed) {
        this.postNewsItem('🎉', `모두의 협력으로 길 잃은 양 ${total}마리를 전부 언덕 위 목자에게 모았어요! 공동기금 +${reward} 달란트 보상!`, opts.actorName || this.getMyPlayerName());
      } else if (rescuedCnt > 0) {
        this.postNewsItem('🐏', `제한 시간이 지나 목자가 남은 양들을 언덕으로 모았어요. (${rescuedCnt}/${total}마리 구출 · 격려 보상 +${reward} 달란트)`, '목자 안내');
      } else {
        this.postNewsItem('🐏', '제한 시간이 지나 목자가 흩어진 양들을 모두 언덕으로 데려왔어요.', '목자 안내');
      }

      this._pushRandomEventToCloud();
      this._syncAfterLocalMutation({ randomEvent: this.randomEvent });
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
      this.refreshOpenModalsIfVisible();

      if (completed) {
        const def = RANDOM_EVENT_DEFS.sheep_scatter;
        if (typeof playSfx === 'function') playSfx('clear');
        if (typeof openMiracleDialog === 'function') {
          openMiracleDialog({
            speaker: `🎉 ${def.name} 완료!`,
            category: 'word',
            badgeLabel: `🪙 공동기금 +${reward} 달란트 보상 · ${def.verseRef}`,
            text: def.verseText,
            extraHint: `흩어진 양 ${total}마리를 모두 언덕 위 목자에게 안전하게 데려다 주었어요!`,
            btnText: '🙌 감사해요! 마을로 돌아가기'
          });
        } else if (typeof showToast === 'function') {
          showToast(`🎉 길 잃은 양 ${total}마리 전원 구출 완료! 공동기금 +${reward} 달란트 지급!`);
        }
      } else if (typeof showToast === 'function') {
        showToast(reward > 0
          ? `🐏 제한 시간이 끝나 목자가 남은 양을 모았어요! (구출 ${rescuedCnt}마리 격려 보상 +${reward} 달란트)`
          : '🐏 제한 시간이 끝나 목자가 흩어진 양들을 모두 언덕으로 데려왔어요!');
      }
      return true;
    },

    tickRandomEvents(dt, pastureSched) {
      if (!(window.MiracleMultiplayer && window.MiracleMultiplayer.active)) return;
      this._randomEventCheckAccum = (this._randomEventCheckAccum || 0) + (dt || 0);
      if (this._randomEventCheckAccum < 1.0) return;
      this._randomEventCheckAccum = 0;

      if (window.MP_FIREBASE_DB_URL && !this.firebaseHydrated) return;

      const re = this.randomEvent || (this.randomEvent = this._createDefaultRandomEventState(this.resetEpoch));
      const nowTs = Date.now();

      // 1) 진행 중인 양 흩어짐 소동이 제한 시간(10분)을 넘기면 목자가 안전 회수
      if (re.active && re.eventId === 'sheep_scatter') {
        if ((Number(re.startedAt) || 0) <= 0) {
          re.startedAt = nowTs;
        }
        if ((nowTs - Number(re.startedAt)) >= SHEEP_SCATTER_DURATION_MS) {
          this.finishSheepScatterEvent({ completed: false, reason: 'timeout' });
        }
        return;
      }

      // 2) 다음 랜덤 이벤트 일정 초기화 (신규 방은 ~2.5분 내 빠른 첫 체험, 이후 30~45분 주기)
      if (!Number.isFinite(Number(re.nextTriggerAt)) || re.nextTriggerAt <= 0) {
        re.nextTriggerAt = nowTs + SHEEP_SCATTER_FIRST_DELAY_MS;
        re.updatedAt = nowTs;
        this.saveLocalState();
        this._pushRandomEventToCloud();
        return;
      }

      // 3) 예약된 시각 도달 시 발동!
      if (nowTs >= re.nextTriggerAt) {
        this.startRandomEvent('sheep_scatter', {});
      }
    },

    isFeastPartyActiveNow() {
      if (this.getDecorProgress('decor_feast_courtyard').count < 8) return false;
      const fp = this.feastParty;
      if (!fp || (Number(fp.inviteCount) || 0) <= 0) return false;
      const lastAt = Number(fp.lastInvitedAt) || 0;
      return (lastAt > 0 && (Date.now() - lastAt) < FEAST_PARTY_DURATION_MS);
    },

    inviteFeastNeighbors() {
      const feastProg = this.getDecorProgress('decor_feast_courtyard');
      if (feastProg.count < 8) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🔒 먼저 잔치집 증축 8단계(벽1~물항아리)를 모두 완성해야 이웃을 초청할 수 있어요!');
        return { ok: false, reason: 'req_feast_steps' };
      }
      const econ = this.getEconomySummary();
      if (econ.availableTalents < FEAST_INVITE_COST) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🪙 잔치집 이웃 초청에는 ${FEAST_INVITE_COST} 달란트가 필요해요! (현재 ${econ.availableTalents} 달란트)`);
        return { ok: false, reason: 'no_talents' };
      }

      const myName = this.getMyPlayerName();
      const myKey = this.getMyPlayerKey();
      const rec = this._ensureContribRecord(myKey, myName);
      rec.resetEpoch = this.resetEpoch;
      rec.spentOnFeast = (rec.spentOnFeast || 0) + FEAST_INVITE_COST;
      rec.actions.decor = (rec.actions.decor || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;

      const curDay = this.getCurrentMpDayIndex();
      if (!this.feastParty) {
        this.feastParty = { resetEpoch: this.resetEpoch, inviteCount: 0, activeDayIndex: -1, extraWave: 0, lastInvitedAt: 0, lastInvitedBy: '', historyTs: [] };
      }
      const isEncore = this.isFeastPartyActiveNow();
      this.feastParty.resetEpoch = this.resetEpoch;
      this.feastParty.activeDayIndex = curDay;
      this.feastParty.extraWave = isEncore ? Math.min(2, (Number(this.feastParty.extraWave) || 0) + 1) : 0;
      this.feastParty.inviteCount = (Number(this.feastParty.inviteCount) || 0) + 1;
      this.feastParty.lastInvitedAt = Date.now();
      this.feastParty.lastInvitedBy = myName;
      const hist = Array.isArray(this.feastParty.historyTs) ? this.feastParty.historyTs.slice() : [];
      hist.unshift(Date.now());
      this.feastParty.historyTs = hist.slice(0, 15);

      this.postNewsItem('🎊', `${myName}님이 🪙${FEAST_INVITE_COST} 달란트로 잔치집에 이웃 사람들을 ${isEncore ? '추가 ' : ''}초청했어요! (${this.feastParty.inviteCount}회차)`, myName);
      this.syncFeastGuestsVisuals();
      this._checkVillageRatingGradeUp();
      this._pushFeastPartyToCloud();
      this._pushRatingToCloud();
      this._syncAfterLocalMutation({ feastParty: this.feastParty, rating: this.rating });

      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.spawnHitParticles === 'function') {
        const gy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(58.5, 28.5) : 0.25;
        window.MiracleMultiplayer.spawnHitParticles(58.5, gy + 1.4, 28.5, '#facc15');
      }
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') {
        showToast(isEncore
          ? '🎊✨ 더 많은 이웃들이 잔치집 마당으로 반갑게 합류했어요! (15분간 함께 즐거워합니다)'
          : '🎊✨ 반석 위의 집 잔치마당에 동네 이웃들이 모였어요! (15분간 함께 교제해요)');
      }
      return { ok: true, isEncore, inviteCount: this.feastParty.inviteCount, extraWave: this.feastParty.extraWave };
    },

    clearFeastGuestsVisuals() {
      if (Array.isArray(this.feastGuests)) {
        this.feastGuests.forEach(g => {
          if (g && g.label) try { g.label.remove(); } catch (e) {}
        });
      }
      this.feastGuests = [];
      this._feastGuestsActiveSig = '';
      if (this.feastGuestGroup) {
        if (this.feastGuestGroup.parent) this.feastGuestGroup.parent.remove(this.feastGuestGroup);
        _disposeObjSafe(this.feastGuestGroup);
        this.feastGuestGroup = null;
      }
    },

    _applySeatedFeastPose(mesh) {
      if (!mesh || !mesh.userData) return;
      const u = mesh.userData;
      // 1) 양반다리 착석 포즈: 고관절을 앞으로 벌려 들고 무릎을 안쪽으로 접어 방석 위 좌식 자세 구성
      if (u.lLeg && u.lLeg.rotation) u.lLeg.rotation.set(-1.42, 0.42, -0.36);
      if (u.rLeg && u.rLeg.rotation) u.rLeg.rotation.set(-1.42, -0.42, 0.36);
      if (u.lKnee && u.lKnee.rotation) u.lKnee.rotation.set(1.55, 0, 0.58);
      if (u.rKnee && u.rKnee.rotation) u.rKnee.rotation.set(1.55, 0, -0.58);
      if (u.lAnkle && u.lAnkle.rotation) u.lAnkle.rotation.x = 0.22;
      if (u.rAnkle && u.rAnkle.rotation) u.rAnkle.rotation.x = 0.22;

      // 2) 하의 로브/치마가 방석 아래 땅을 뚫지 않도록 무릎·방석 위로 자연스럽게 덮이도록 보정
      const poseRoot = u.bodyRoot || (mesh.isLOD && Array.isArray(mesh.levels) && mesh.levels[0] && mesh.levels[0].object) || mesh;
      if (poseRoot && Array.isArray(poseRoot.children)) {
        const skirtMesh = poseRoot.children.find(ch => ch && ch.isMesh && ch !== u.lLeg && ch !== u.rLeg && ch !== u.torsoPivot);
        if (skirtMesh) {
          skirtMesh.scale.set(1.18, 0.52, 1.32);
          skirtMesh.position.set(0, 0.78, 0.12);
          if (skirtMesh.rotation) skirtMesh.rotation.x = -0.32;
        }
      }

      // 3) 원거리 LOD 실루엣으로 전환될 때 서 있는 자세로 튀지 않도록 전환 거리 확장
      if (mesh.isLOD && Array.isArray(mesh.levels) && mesh.levels[1]) {
        mesh.levels[1].distance = 120;
      }

      // 4) 잔치상을 향한 편안한 식사·교제 팔 자세
      if (u.lArm && u.lArm.rotation) u.lArm.rotation.set(-0.78, 0, -0.14);
      if (u.rArm && u.rArm.rotation) u.rArm.rotation.set(-0.88, 0, 0.14);
      if (u.lElbow && u.lElbow.rotation) u.lElbow.rotation.x = -0.68;
      if (u.rElbow && u.rElbow.rotation) u.rElbow.rotation.x = -0.78;
      u._isSeatedFeastGuest = true;
    },

    syncFeastGuestsVisuals() {
      const active = this.isFeastPartyActiveNow();
      if (!active) {
        if (this._feastGuestsWasActive) {
          this._feastGuestsWasActive = false;
          if (typeof playerPos !== 'undefined' && playerPos && Math.hypot(playerPos.x - 58.5, playerPos.z - 28.5) < 42) {
            if (typeof showToast === 'function') showToast('🎊 잔치에 왔던 이웃들이 감사 인사를 남기고 집으로 돌아갔어요.');
          }
        }
        this.clearFeastGuestsVisuals();
        return;
      }

      this._feastGuestsWasActive = true;
      const extraWave = Math.max(0, Math.min(2, Number(this.feastParty && this.feastParty.extraWave) || 0));
      const targetCount = 14 + extraWave * 2;
      const sig = `on|${targetCount}`;
      if (sig === this._feastGuestsActiveSig && this.feastGuestGroup) return;

      this.clearFeastGuestsVisuals();
      this._feastGuestsActiveSig = sig;
      if (typeof worldGroup === 'undefined' || !worldGroup) return;

      const root = new THREE.Group();
      worldGroup.add(root);
      this.feastGuestGroup = root;

      const guestSpecs = [
        // 중앙 둥근 손잡이 춤 모임 6명
        { kind: 'circle', angle: 0.0,            name: '마리아', preset: 'woman',    idx: 2 },
        { kind: 'circle', angle: Math.PI / 3,    name: '빌립',   preset: 'villager', idx: 4 },
        { kind: 'circle', angle: Math.PI * 2/3,  name: '리브가', preset: 'female_1', idx: 5 },
        { kind: 'circle', angle: Math.PI,        name: '도마',   preset: 'villager', idx: 8 },
        { kind: 'circle', angle: Math.PI * 4/3,  name: '미리암', preset: 'child',    idx: 1 },
        { kind: 'circle', angle: Math.PI * 5/3,  name: '야곱',   preset: 'villager', idx: 12 },
        // 잔치상 3곳 앞 방석 착석 손님 기본 8명 (플레이어 여유 4석 유지)
        { kind: 'seated', bayX: 50.9, bayZ: 24.6, x: 49.79, z: 23.76, lookX: 50.9, lookZ: 24.6, name: '한나',     preset: 'woman',    idx: 7 },
        { kind: 'seated', bayX: 50.9, bayZ: 24.6, x: 52.01, z: 23.76, lookX: 50.9, lookZ: 24.6, name: '바돌로매', preset: 'villager', idx: 10 },
        { kind: 'seated', bayX: 50.9, bayZ: 24.6, x: 52.01, z: 25.44, lookX: 50.9, lookZ: 24.6, name: '마르다',   preset: 'female_1', idx: 2 },
        { kind: 'seated', bayX: 50.9, bayZ: 28.8, x: 49.79, z: 27.96, lookX: 50.9, lookZ: 28.8, name: '안드레',   preset: 'villager', idx: 9 },
        { kind: 'seated', bayX: 50.9, bayZ: 28.8, x: 52.01, z: 27.96, lookX: 50.9, lookZ: 28.8, name: '나사로',   preset: 'villager', idx: 6 },
        { kind: 'seated', bayX: 50.9, bayZ: 28.8, x: 52.01, z: 29.64, lookX: 50.9, lookZ: 28.8, name: '에스더',   preset: 'woman',    idx: 1 },
        { kind: 'seated', bayX: 67.3, bayZ: 28.8, x: 66.19, z: 27.96, lookX: 67.3, lookZ: 28.8, name: '다윗',     preset: 'child',    idx: 3 },
        { kind: 'seated', bayX: 67.3, bayZ: 28.8, x: 66.19, z: 29.64, lookX: 67.3, lookZ: 28.8, name: '레위',     preset: 'villager', idx: 12 },
        // 추가 초청(encore 1~2회차) 합류 시 남은 4석 방석 만석 채움
        { kind: 'seated', bayX: 50.9, bayZ: 24.6, x: 49.79, z: 25.44, lookX: 50.9, lookZ: 24.6, name: '사라',     preset: 'female_1', idx: 4 },
        { kind: 'seated', bayX: 50.9, bayZ: 28.8, x: 49.79, z: 29.64, lookX: 50.9, lookZ: 28.8, name: '요셉',     preset: 'child',    idx: 0 },
        { kind: 'seated', bayX: 67.3, bayZ: 28.8, x: 68.41, z: 27.96, lookX: 67.3, lookZ: 28.8, name: '수산나',   preset: 'woman',    idx: 5 },
        { kind: 'seated', bayX: 67.3, bayZ: 28.8, x: 68.41, z: 29.64, lookX: 67.3, lookZ: 28.8, name: '바나바',   preset: 'villager', idx: 14 }
      ].slice(0, targetCount);

      guestSpecs.forEach((gs, gi) => {
        const ix = gs.kind === 'circle' ? (58.5 + Math.cos(gs.angle) * 2.25) : gs.x;
        const iz = gs.kind === 'circle' ? (28.2 + Math.sin(gs.angle) * 2.25) : gs.z;
        const mesh = (typeof window.createLowPolyPersonMesh === 'function')
          ? window.createLowPolyPersonMesh(gs.preset, gs.idx)
          : new THREE.Group();
        const sc = (mesh.scale && Number.isFinite(mesh.scale.y) && mesh.scale.y > 0) ? mesh.scale.y : 1.0;

        if (gs.kind === 'seated') {
          this._applySeatedFeastPose(mesh);
          const seatGround = (typeof getMiracleOpenWorldGroundHeight === 'function')
            ? getMiracleOpenWorldGroundHeight(gs.bayX || ix, gs.bayZ || iz)
            : 0.25;
          const seatTopY = seatGround + 0.29;
          mesh.position.set(ix, seatTopY - 0.54 * sc, iz);
          mesh.rotation.y = Math.atan2(gs.lookX - ix, gs.lookZ - iz);
        } else {
          const iy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(ix, iz) + 0.10 : 0.35;
          mesh.position.set(ix, iy, iz);
        }
        root.add(mesh);
        const lbl = (typeof createWorldLabel === 'function') ? createWorldLabel(`🎊 ${gs.name}`) : null;
        if (lbl) lbl.style.opacity = '0';
        this.feastGuests.push({
          kind: gs.kind,
          name: gs.name,
          baseAngle: gs.angle || 0,
          baseX: ix,
          baseZ: iz,
          bayX: gs.bayX || ix,
          bayZ: gs.bayZ || iz,
          seatScale: sc,
          lookX: gs.lookX || 58.5,
          lookZ: gs.lookZ || 28.2,
          mesh,
          label: lbl,
          phase: gi * 0.9
        });
      });
    },

    updateFeastGuests(dt, now) {
      this.syncFeastGuestsVisuals();
      if (!this.feastGuestGroup || !Array.isArray(this.feastGuests) || this.feastGuests.length === 0) return;
      const tSec = (now || Date.now()) * 0.001;
      this.feastGuests.forEach((fg) => {
        if (!fg || !fg.mesh) return;
        let wx = fg.baseX;
        let wz = fg.baseZ;
        let yaw = Math.atan2(fg.lookX - wx, fg.lookZ - wz);

        if (fg.kind === 'seated') {
          const seatGround = (typeof getMiracleOpenWorldGroundHeight === 'function')
            ? getMiracleOpenWorldGroundHeight(fg.bayX || wx, fg.bayZ || wz)
            : 0.25;
          const seatTopY = seatGround + 0.29;
          const sc = fg.seatScale || 1.0;
          fg.mesh.position.set(wx, seatTopY - 0.54 * sc, wz);
          fg.mesh.rotation.y = yaw;

          const u = fg.mesh.userData;
          if (u) {
            if (u.lLeg && u.lLeg.rotation) u.lLeg.rotation.set(-1.42, 0.42, -0.36);
            if (u.rLeg && u.rLeg.rotation) u.rLeg.rotation.set(-1.42, -0.42, 0.36);
            if (u.lKnee && u.lKnee.rotation) u.lKnee.rotation.set(1.55, 0, 0.58);
            if (u.rKnee && u.rKnee.rotation) u.rKnee.rotation.set(1.55, 0, -0.58);
            if (u.torsoPivot && u.torsoPivot.rotation) {
              u.torsoPivot.rotation.set(
                0.08 + Math.sin(tSec * 1.8 + fg.phase) * 0.035,
                Math.sin(tSec * 1.1 + fg.phase) * 0.12,
                Math.sin(tSec * 0.9 + fg.phase) * 0.03
              );
            }
            if (u.head && u.head.rotation) {
              u.head.rotation.x = 0.06 + Math.sin(tSec * 2.2 + fg.phase) * 0.06;
              u.head.rotation.y = Math.sin(tSec * 0.95 + fg.phase * 1.3) * 0.24;
            }
            if (u.lArm && u.lArm.rotation) {
              u.lArm.rotation.set(-0.78 + Math.sin(tSec * 1.9 + fg.phase) * 0.12, 0, -0.14);
            }
            if (u.rArm && u.rArm.rotation) {
              u.rArm.rotation.set(-0.90 + Math.sin(tSec * 2.4 + fg.phase + 1.1) * 0.20, 0, 0.14);
            }
            if (u.lElbow && u.lElbow.rotation) u.lElbow.rotation.x = -0.68;
            if (u.rElbow && u.rElbow.rotation) {
              u.rElbow.rotation.x = -0.80 + Math.sin(tSec * 2.4 + fg.phase) * 0.10;
            }
          }
          if (fg.label && typeof updateWorldLabelPos === 'function' && typeof playerPos !== 'undefined' && playerPos) {
            const d = Math.hypot(playerPos.x - wx, playerPos.z - wz);
            updateWorldLabelPos(fg.label, new THREE.Vector3(wx, seatTopY + 1.55 * sc, wz), d < 4.5);
          }
          return;
        }

        let bounce = 0;
        if (fg.kind === 'circle') {
          const ang = fg.baseAngle + tSec * 0.48;
          wx = 58.5 + Math.cos(ang) * 2.25;
          wz = 28.2 + Math.sin(ang) * 2.25;
          yaw = Math.atan2(58.5 - wx, 28.2 - wz);
          bounce = Math.abs(Math.sin(tSec * 4.4 + fg.phase)) * 0.14;
        } else {
          bounce = Math.abs(Math.sin(tSec * 3.1 + fg.phase)) * 0.06;
        }
        const gy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(wx, wz) + 0.10 : 0.35;
        fg.mesh.position.set(wx, gy + bounce, wz);
        fg.mesh.rotation.y = yaw;

        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(fg.mesh, {
            speed: fg.kind === 'circle' ? 1.45 : 0.0,
            isMoving: fg.kind === 'circle',
            strideFactor: 1.3,
            legAmp: fg.kind === 'circle' ? 0.36 : 0.0,
            armAmp: 0.45
          }, dt);
        }
        if (fg.label && typeof updateWorldLabelPos === 'function' && typeof playerPos !== 'undefined' && playerPos) {
          const d = Math.hypot(playerPos.x - wx, playerPos.z - wz);
          updateWorldLabelPos(fg.label, new THREE.Vector3(wx, gy + 2.25, wz), d < 4.5);
        }
      });
    },

    recordTempleOfferForRating(nowMs) {
      if (!this.rating || typeof this.rating !== 'object') {
        this.rating = { resetEpoch: this.resetEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], lastGradeIndex: 0, updatedAt: nowMs || Date.now() };
      }
      const now = nowMs || Date.now();
      const ev = Array.isArray(this.rating.offerEvents) ? this.rating.offerEvents.slice() : [];
      const latest = ev.length > 0 ? Number(ev[0]) : 0;
      if (latest <= 0 || (now - latest) >= 60000) {
        ev.unshift(now);
        this.rating.offerEvents = ev.slice(0, 20);
        this.rating.updatedAt = now;
      }
    },

    getVillageRatingSummary() {
      const econ = this.getEconomySummary();
      const now = Date.now();
      const fp = this.feastParty || {};
      const rt = this.rating || {};
      const inviteCount = Math.max(0, Number(fp.inviteCount) || 0);
      const lastInvAt = Number(fp.lastInvitedAt) || 0;
      const recentFeast = (lastInvAt > 0 && (now - lastInvAt) <= 30 * 60 * 1000) ? 6 : 0;
      const feastScore = Math.min(25, inviteCount * 7 + recentFeast);

      const evList = Array.isArray(rt.offerEvents) ? rt.offerEvents : [];
      const latestOffer = evList.length > 0 ? Number(evList[0]) : 0;
      const recentOffer = (latestOffer > 0 && (now - latestOffer) <= 20 * 60 * 1000) ? 4 : 0;
      const periodicCnt = evList.length;
      const offerScore = Math.min(25, periodicCnt * 5 + recentOffer + (econ.templeCompleted ? 8 : 0));

      let completedShops = 0;
      let totalStock = 0;
      let fillSum = 0;
      SHOPS_ORDER.forEach(sid => {
        if (this.getBuildProgress(sid).completed) {
          completedShops++;
          const st = Math.max(0, Number(econ.stockByShop[sid]) || 0);
          totalStock += st;
          fillSum += Math.min(1, st / STOCK_TARGET_PER_SHOP);
        }
      });
      const stockTargetScore = completedShops > 0 ? Math.round((fillSum / completedShops) * 30) : 0;
      const stockScore = Math.round(Math.max(0, Math.min(30, Number(rt.stockScore) || 0)));

      const dorcasOfferCount = Math.max(0, Number(rt.dorcasOfferCount) || 0);
      const dorcasCompletedCount = Math.max(0, Number(this.dorcas && this.dorcas.completedCount) || 0);
      const dorcasScore = Math.min(20, dorcasOfferCount * 2 + dorcasCompletedCount * 6);

      const totalScore = Math.max(0, Math.min(100, feastScore + offerScore + stockScore + dorcasScore));

      let gradeIdx = 0;
      for (let i = VILLAGE_RATING_TIERS.length - 1; i >= 0; i--) {
        if (totalScore >= VILLAGE_RATING_TIERS[i].minScore) {
          gradeIdx = i;
          break;
        }
      }
      const tier = VILLAGE_RATING_TIERS[gradeIdx];
      const nextTier = (gradeIdx + 1 < VILLAGE_RATING_TIERS.length) ? VILLAGE_RATING_TIERS[gradeIdx + 1] : null;
      return {
        totalScore,
        feastScore,
        offerScore,
        stockScore,
        dorcasScore,
        dorcasOfferCount,
        dorcasCompletedCount,
        stockTargetScore,
        completedShops,
        totalStock,
        inviteCount,
        periodicOfferCount: periodicCnt,
        stockUptimeMin: Math.floor((Number(rt.stockUptimeSec) || 0) / 60),
        gradeIdx,
        stars: tier.stars,
        title: tier.title,
        icon: tier.icon,
        nextNeed: nextTier ? Math.max(1, nextTier.minScore - totalScore) : 0,
        nextTitle: nextTier ? nextTier.title : ''
      };
    },

    _checkVillageRatingGradeUp() {
      const rSum = this.getVillageRatingSummary();
      if (!this.rating) {
        this.rating = { resetEpoch: this.resetEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], lastGradeIndex: 0, updatedAt: Date.now() };
      }
      if (rSum.gradeIdx > (Number(this.rating.lastGradeIndex) || 0)) {
        this.rating.lastGradeIndex = rSum.gradeIdx;
        this.rating.updatedAt = Date.now();
        this.postNewsItem('⭐', `우리 마을 평가가 [${rSum.icon} ${rSum.title} (${rSum.totalScore}점)] 등급으로 올라갔어요!`);
        if (typeof showToast === 'function' && this.active !== false) {
          showToast(`⭐✨ 축하합니다! 우리 마을 평가가 [${rSum.icon} ${rSum.title}]로 승급했어요!`);
        }
      }
    },

    _isRatingLeader() {
      const mp = window.MiracleMultiplayer;
      if (!mp || !mp.active) return false;
      const myPeer = String(mp.peerId || '');
      if (myPeer && mp.remotePlayers && typeof mp.remotePlayers.forEach === 'function') {
        let smallest = myPeer;
        mp.remotePlayers.forEach((_, pid) => {
          const s = String(pid || '');
          if (s && s < smallest) smallest = s;
        });
        if (smallest !== myPeer) return false;
      }
      return true;
    },

    tickVillageRating(dt) {
      if (!dt || dt <= 0) return;
      if (!window.MiracleMultiplayer || !window.MiracleMultiplayer.active) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this._isRatingLeader()) return;

      if (!this.rating) {
        this.rating = { resetEpoch: this.resetEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], lastGradeIndex: 0, updatedAt: Date.now() };
      }
      const safeDt = Math.min(dt, 1.0);
      this._ratingTickAccum = (this._ratingTickAccum || 0) + safeDt;
      this._ratingCloudSyncAccum = (this._ratingCloudSyncAccum || 0) + safeDt;
      if (this._ratingTickAccum < 10.0) return;
      this._ratingTickAccum = 0;

      const econ = this.getEconomySummary();
      let completedShops = 0;
      let fillSum = 0;
      SHOPS_ORDER.forEach(sid => {
        if (this.getBuildProgress(sid).completed) {
          completedShops++;
          const st = Math.max(0, Number(econ.stockByShop[sid]) || 0);
          fillSum += Math.min(1, st / STOCK_TARGET_PER_SHOP);
        }
      });

      let dirty = false;
      if (completedShops > 0) {
        const avgFill = fillSum / completedShops;
        const targetScore = Math.round(avgFill * 30 * 100) / 100;
        const prevS = Math.max(0, Math.min(30, Number(this.rating.stockScore) || 0));

        if (avgFill > 0 && prevS < targetScore - 0.001) {
          this.rating.stockUptimeSec = (this.rating.stockUptimeSec || 0) + 10 * avgFill;
          this.rating.stockEmptyStreakSec = 0;
          const nextS = Math.round(Math.min(targetScore, prevS + 1.0 * avgFill) * 100) / 100;
          if (Math.abs(nextS - prevS) > 0.001) {
            this.rating.stockScore = nextS;
          }
          dirty = true;
        } else if (avgFill > 0 && prevS <= targetScore + 0.001) {
          this.rating.stockUptimeSec = (this.rating.stockUptimeSec || 0) + 10 * avgFill;
          this.rating.stockEmptyStreakSec = 0;
          dirty = true;
        } else {
          this.rating.stockEmptyStreakSec = (this.rating.stockEmptyStreakSec || 0) + 10;
          if (this.rating.stockEmptyStreakSec >= 30) {
            const nextS = Math.round(Math.max(targetScore, prevS - 0.75) * 100) / 100;
            if (Math.abs(nextS - prevS) > 0.001) {
              this.rating.stockScore = nextS;
              dirty = true;
            }
          }
        }
      }

      if (dirty) {
        this.rating.updatedAt = Date.now();
        this._checkVillageRatingGradeUp();
        this.saveLocalState();
        this.updateBulletinBoardTexture();
        this.refreshOpenModalsIfVisible();
        if (this._ratingCloudSyncAccum >= 30.0) {
          this._ratingCloudSyncAccum = 0;
          this._pushRatingToCloud();
          if (window.MiracleMultiplayer && window.MiracleMultiplayer.active) {
            window.MiracleMultiplayer.broadcastMessage({
              type: 'village_sync',
              peerId: window.MiracleMultiplayer.peerId,
              resetEpoch: this.resetEpoch,
              rating: this.rating
            });
          }
        }
      }
    },

    purchaseDecoration(decorId) {
      const decor = DECORATIONS[decorId];
      if (!decor) return { ok: false, reason: 'invalid' };
      if (decor.reqBuild && !this.getBuildProgress(decor.reqBuild).completed) {
        const reqProj = PROJECTS[decor.reqBuild];
        const reqName = reqProj ? reqProj.name : '반석 위의 집';
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🔒 먼저 [${reqName}] 건축을 완공해야 구입할 수 있어요!`);
        return { ok: false, reason: 'req_build' };
      }
      const prog = this.getDecorProgress(decorId);
      if (prog.completed) {
        if (typeof showToast === 'function') showToast(`✅ [${decor.name}]은(는) 이미 ${prog.maxSteps}단계 모두 완성되었어요!`);
        return { ok: false, reason: 'already_unlocked' };
      }
      const stepCost = prog.nextStepCost;
      const stepLabel = prog.nextStepLabel || `${prog.count + 1}단계`;
      const econ = this.getEconomySummary();
      if (econ.availableTalents < stepCost) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🪙 [${decor.name} · ${stepLabel}] 설치에 ${stepCost} 달란트가 필요해요! (현재 ${econ.availableTalents} 달란트)`);
        return { ok: false, reason: 'no_talents' };
      }

      const myName = this.getMyPlayerName();
      const nextCount = prog.count + 1;
      const justCompleted = nextCount >= prog.maxSteps;
      const obj = {
        id: decorId,
        count: nextCount,
        maxSteps: prog.maxSteps,
        lastStepLabel: stepLabel,
        lastCost: stepCost,
        unlockedAt: Date.now(),
        unlockedBy: myName
      };
      this.decorations[decorId] = obj;
      if (decorId === 'decor_landmark_tree' && nextCount === 3) {
        this._landmarkTreeGrowAnim = { elapsed: 0, duration: 1.2 };
      }
      if (justCompleted && !this.footprints[decorId]) {
        const fpObj = { id: decorId, completedAt: obj.unlockedAt, completedBy: myName };
        this.footprints[decorId] = fpObj;
        this._pushFootprintToCloud(decorId, fpObj);
      }
      const rec = this._ensureContribRecord(this.getMyPlayerKey(), myName);
      rec.resetEpoch = this.resetEpoch;
      rec.actions.decor = (rec.actions.decor || 0) + 1;
      rec.updatedAt = Date.now();
      this.contribDirty = true;

      this.postNewsItem(decor.icon, `${myName}님이 🪙${stepCost} 달란트로 [${decor.name} · ${stepLabel}]을(를) 설치했어요! (${nextCount}/${prog.maxSteps})`, myName);
      this.rebuildDecorationsVisuals();
      this._pushDecorationToCloud(decorId, obj);
      this._syncAfterLocalMutation({ decorations: this.decorations, footprints: this.footprints });
      this.refreshOpenModalsIfVisible();

      if (justCompleted) {
        this.showVerseDialogCard({
          speaker: `${decor.icon} ${decor.name} 완성!`,
          badgeLabel: `📖 마을 꾸미기 말씀 · ${decor.verseRef}`,
          verseRef: decor.verseRef,
          verseText: decor.verseText,
          voiceKey: decor.voiceKey || `mp_${decorId}_01`,
          extraHint: '우리 방 친구들 모두의 화면에 완성된 꾸미기가 함께 나타났어요!',
          btnText: '🙌 아멘! 마을 구경하기'
        });
      } else {
        if (typeof playSfx === 'function') playSfx('build');
        if (typeof showToast === 'function') showToast(`${decor.icon} [${decor.name} · ${stepLabel}] 설치 완료! (${nextCount}/${prog.maxSteps})`);
      }
      return { ok: true, decorId, count: nextCount, maxSteps: prog.maxSteps, justCompleted, availableTalents: this.treasury.talents };
    },

    resetRoomVillage() {
      this.resetEpoch = (Number(this.resetEpoch) || 0) + 1;
      this.adminBonusTalents = 0;
      this.contribs = {};
      this.footprints = {};
      this.decorations = {};
      this.farm = { cycle: 0, step: 0, subProgress: 0, rockMask: 0, vineMask: 0, growStartAt: 0, matureNotifiedCycle: -1, updatedAt: Date.now() };
      this.feastParty = { resetEpoch: this.resetEpoch, inviteCount: 0, activeDayIndex: -1, extraWave: 0, lastInvitedAt: 0, lastInvitedBy: '', historyTs: [] };
      this.dorcas = { resetEpoch: this.resetEpoch, cycle: 1, status: 'active', cycleStartOffered: 0, completedCount: 0, healedDayIndex: -1, nextTriggerDay: -1, lastOfferedAt: 0, lastAlertedCycle: 1, updatedAt: Date.now() };
      this.randomEvent = this._createDefaultRandomEventState(this.resetEpoch);
      this.localLeadingSheepIds = [];
      this._randomEventCheckAccum = 0;
      if (typeof this.cleanupRandomEventUiAndProps === 'function') this.cleanupRandomEventUiAndProps();
      this.rating = { resetEpoch: this.resetEpoch, stockUptimeSec: 0, stockEmptyStreakSec: 0, stockScore: 0, offerEvents: [], dorcasOfferCount: 0, lastGradeIndex: 0, updatedAt: Date.now() };
      this.news = [];
      this.treasury = { talents: 0, totalEarned: 0, offeredToTemple: 0, offeredToDorcas: 0, spentOnDecor: 0, spentOnSeeds: 0, spentOnFeast: 0 };
      this.bag = { wood: 0, stone: 0, fish: 0, wheat: 0, milk: 0, wool: 0, seed: 0, waterBucket: 0 };
      this.harvestOrder = [];
      this.bagUpdatedAt = 0;
      this.bagDirty = false;
      this._lastSavedBagSig = this._getBagSignature();
      this.fishingHits = 0;
      this._ratingTickAccum = 0;
      this._ratingCloudSyncAccum = 0;
      this._dorcasRespawnCheckAccum = 0;
      this.dorcasCutscene = null;
      this._farmMatureNotifiedKey = '';
      if (typeof this.clearFeastGuestsVisuals === 'function') this.clearFeastGuestsVisuals();
      const myKey = this.getMyPlayerKey();
      this._ensureContribRecord(myKey, this.getMyPlayerName());
      this._syncLegacyMpMissionFields();
      this.saveLocalState({ skipBagCloud: true });
      this.rebuildGrandRockHouseVisuals();
      SHOPS_ORDER.forEach(sid => this.rebuildShopVisuals(sid));
      this.rebuildTempleVisuals();
      if (typeof this.syncDorcasPatientVisuals === 'function') this.syncDorcasPatientVisuals();
      this.rebuildDecorationsVisuals();
      this.rebuildFarmVisuals();
      this.rebuildFishingSpotVisuals();
      this.rebuildPastureVisuals();
      this.updateAllWorldLabels();
      this.updateBulletinBoardTexture();
      if (typeof updateMiracleNotebookHudBadge === 'function') updateMiracleNotebookHudBadge();
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
      this.refreshOpenModalsIfVisible();

      if (window.MiracleMultiplayer && window.MiracleMultiplayer.active) {
        window.MiracleMultiplayer.broadcastMessage({
          type: 'village_sync',
          peerId: window.MiracleMultiplayer.peerId,
          resetEpoch: this.resetEpoch,
          contribs: this.contribs,
          footprints: {},
          decorations: {},
          farm: this.farm,
          feastParty: this.feastParty,
          dorcas: this.dorcas,
          randomEvent: this.randomEvent,
          rating: this.rating,
          news: []
        });
      }
      const base = String(window.MP_FIREBASE_DB_URL || '').replace(/\/+$/, '');
      if (base && typeof fetch === 'function') {
        const roomKey = encodeURIComponent(this.roomId);
        try {
          fetch(`${base}/mp_rooms/${roomKey}/meta.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ resetEpoch: this.resetEpoch, adminBonusTalents: 0, ts: Date.now() })
          }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/footprints.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/decorations.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/farm.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.farm)) }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/feastParty.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.feastParty)) }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/dorcas.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.dorcas)) }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/randomEvent.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.randomEvent)) }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/rating.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ resetEpoch: this.resetEpoch }, this.rating)) }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/bags.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
          fetch(`${base}/mp_rooms/${roomKey}/news.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
        } catch (e) {}
        this.syncMyContribToCloud();
      }
      if (typeof showToast === 'function') showToast('🔄 온라인 마을 건축·경제 미션을 새로 시작해요!');
    },

    // =========================================================================
    // 3D 건축물 & 동적 플랫폼/벽체/충돌체 관리
    // =========================================================================
    _clearColliderList(list) {
      if (typeof colliders !== 'undefined' && Array.isArray(colliders) && Array.isArray(list) && list.length) {
        list.forEach(item => {
          const idx = colliders.indexOf(item);
          if (idx >= 0) colliders.splice(idx, 1);
        });
      }
      if (Array.isArray(list)) list.length = 0;
    },

    _clearLadderList(list) {
      if (typeof window !== 'undefined' && Array.isArray(window.miracleClimbableLadders) && Array.isArray(list) && list.length) {
        list.forEach(item => {
          const idx = window.miracleClimbableLadders.indexOf(item);
          if (idx >= 0) window.miracleClimbableLadders.splice(idx, 1);
        });
      }
      if (Array.isArray(list)) list.length = 0;
    },

    _buildAndRegisterLadder(targetGroup, bucketArr, opts) {
      if (!targetGroup || !opts) return null;
      const woodCol = opts.woodCol || '#6b4226';
      const rungCol = opts.rungCol || '#7c4722';
      const railSpan = Number(opts.railSpan) || 0.28;
      const localBottomY = Number(opts.localBottomY) || 0;
      const localTopY = Number(opts.localTopY) || 4.0;
      const height = Math.max(1.2, localTopY - localBottomY);
      const topExtend = (opts.topExtend !== undefined) ? Number(opts.topExtend) : 0.36;
      const totalH = height + topExtend;

      const lnx = Number(opts.localNormalX) || 0;
      const lnz = (opts.localNormalZ !== undefined) ? Number(opts.localNormalZ) : 1;
      const nLen = Math.hypot(lnx, lnz) || 1;
      const uLx = lnx / nLen, uLz = lnz / nLen;
      // Local right vector perpendicular to wall normal (so rungs run parallel to wall)
      const rLx = -uLz, rLz = uLx;

      const wallLx = Number(opts.localX) || 0;
      const wallLz = Number(opts.localZ) || 0;
      const railOffset = (opts.railOffset !== undefined) ? Number(opts.railOffset) : 0.22;
      const railBaseX = wallLx + uLx * railOffset;
      const railBaseZ = wallLz + uLz * railOffset;
      const railMidY = localBottomY + totalH * 0.5;

      const lGrp = new THREE.Group();
      [-railSpan, railSpan].forEach((rs) => {
        const rail = createLowPolyMesh(
          new THREE.CylinderGeometry(0.048, 0.054, totalH, 5),
          woodCol,
          railBaseX + rLx * rs,
          railMidY,
          railBaseZ + rLz * rs,
          false
        );
        lGrp.add(rail);
      });

      // Wall anchor tie-bars near top and bottom so ladder reads physically fastened
      [localBottomY + 0.45, localTopY - 0.18].forEach((ty) => {
        [-railSpan, railSpan].forEach((rs) => {
          const tie = createLowPolyMesh(
            new THREE.CylinderGeometry(0.028, 0.028, Math.max(0.18, railOffset + 0.08), 5),
            woodCol,
            wallLx + uLx * (railOffset * 0.5) + rLx * rs,
            ty,
            wallLz + uLz * (railOffset * 0.5) + rLz * rs,
            false
          );
          tie.rotation.set(uLz * Math.PI * 0.5, 0, -uLx * Math.PI * 0.5);
          lGrp.add(tie);
        });
      });

      const rungSpacing = 0.48;
      const rungCount = Math.max(3, Math.floor((height - 0.28) / rungSpacing));
      const actualStep = (height - 0.24) / Math.max(1, rungCount);
      for (let r = 0; r <= rungCount; r++) {
        const ry = localBottomY + 0.34 + r * actualStep;
        if (ry > localTopY + 0.12) break;
        const rung = createLowPolyMesh(
          new THREE.CylinderGeometry(0.034, 0.034, railSpan * 2 + 0.08, 5),
          rungCol,
          railBaseX,
          ry,
          railBaseZ,
          false
        );
        // Align cylinder Y axis with right vector (rLx, 0, rLz)
        rung.rotation.set(0, 0, -Math.PI * 0.5);
        if (Math.abs(rLx) < 0.7) {
          rung.rotation.set(Math.PI * 0.5, 0, 0);
        }
        lGrp.add(rung);
      }
      targetGroup.add(lGrp);

      // Compute world transform (Three.js Y rotation maps local (x, z) -> (x*cosY + z*sinY, -x*sinY + z*cosY))
      const yaw = Number(opts.yaw) || 0;
      const ox = Number(opts.originX) || 0;
      const oy = Number(opts.originY) || 0;
      const oz = Number(opts.originZ) || 0;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const toWorldX = (lx, lz) => ox + lx * cosY + lz * sinY;
      const toWorldZ = (lx, lz) => oz - lx * sinY + lz * cosY;

      const normalX = uLx * cosY + uLz * sinY;
      const normalZ = -uLx * sinY + uLz * cosY;
      const wallX = toWorldX(wallLx, wallLz);
      const wallZ = toWorldZ(wallLx, wallLz);
      const hangOffset = (opts.hangOffset !== undefined) ? Number(opts.hangOffset) : 0.36;
      const dismountDepth = (opts.dismountDepth !== undefined) ? Number(opts.dismountDepth) : 0.92;
      const bottomExitDist = (opts.bottomExitDist !== undefined) ? Number(opts.bottomExitDist) : 0.72;

      const rec = {
        id: String(opts.id || ('ladder_' + Math.round(wallX * 10) + '_' + Math.round(wallZ * 10) + '_' + Math.round((oy + localBottomY) * 10))),
        kind: String(opts.kind || 'rooftop'),
        x: wallX + normalX * hangOffset,
        z: wallZ + normalZ * hangOffset,
        wallX,
        wallZ,
        normalX,
        normalZ,
        facingYaw: Math.atan2(-normalX, -normalZ),
        bottomY: oy + localBottomY,
        topY: oy + localTopY,
        dismountX: wallX - normalX * dismountDepth,
        dismountZ: wallZ - normalZ * dismountDepth,
        bottomExitX: wallX + normalX * bottomExitDist,
        bottomExitZ: wallZ + normalZ * bottomExitDist,
        halfWidth: Number(opts.halfWidth) || 0.75
      };

      if (typeof window !== 'undefined') {
        if (!Array.isArray(window.miracleClimbableLadders)) window.miracleClimbableLadders = [];
        window.miracleClimbableLadders.push(rec);
      }
      if (Array.isArray(bucketArr)) bucketArr.push(rec);
      return rec;
    },

    _clearHouseDynamicPhysics() {
      if (typeof platforms !== 'undefined' && Array.isArray(platforms) && this._houseDynPlatforms.length) {
        this._houseDynPlatforms.forEach(item => {
          const idx = platforms.indexOf(item);
          if (idx >= 0) platforms.splice(idx, 1);
        });
      }
      this._houseDynPlatforms = [];
      this._clearColliderList(this._houseDynColliders);
      this._clearLadderList(this._houseDynLadders);

      if (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes) && this._houseDynWallMeshes.length) {
        this._houseDynWallMeshes.forEach(item => {
          const idx = wallMeshes.indexOf(item);
          if (idx >= 0) wallMeshes.splice(idx, 1);
        });
      }
      this._houseDynWallMeshes = [];
    },

    _clearPlatformList(list) {
      if (typeof platforms !== 'undefined' && Array.isArray(platforms) && Array.isArray(list) && list.length) {
        list.forEach(item => {
          const idx = platforms.indexOf(item);
          if (idx >= 0) platforms.splice(idx, 1);
        });
      }
      if (Array.isArray(list)) list.length = 0;
    },

    _registerWallMeshBucketFrom(startIdx, bucketArr) {
      if (typeof wallMeshes === 'undefined' || !Array.isArray(wallMeshes) || !Array.isArray(bucketArr)) return;
      for (let i = Math.max(0, startIdx); i < wallMeshes.length; i++) {
        if (!bucketArr.includes(wallMeshes[i])) bucketArr.push(wallMeshes[i]);
      }
    },

    _registerObjectWallMeshes(obj, bucketArr) {
      if (!obj || typeof wallMeshes === 'undefined' || !Array.isArray(wallMeshes)) return;
      obj.traverse(ch => {
        if (ch && ch.isMesh) {
          if (!wallMeshes.includes(ch)) wallMeshes.push(ch);
          if (Array.isArray(bucketArr) && !bucketArr.includes(ch)) bucketArr.push(ch);
        }
      });
    },

    _clearWallMeshBucket(bucketArr) {
      if (!Array.isArray(bucketArr) || !bucketArr.length) {
        if (Array.isArray(bucketArr)) bucketArr.length = 0;
        return;
      }
      if (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) {
        bucketArr.forEach(item => {
          const idx = wallMeshes.indexOf(item);
          if (idx >= 0) wallMeshes.splice(idx, 1);
        });
      }
      bucketArr.length = 0;
    },

    _placeShopChestBox(targetGroup, pushPlatFn, localBoxToWorldFn, sx, sy, sz, cosY, sinY, opts) {
      if (typeof window.createAncientWoodenChestGroup !== 'function') return null;
      const open = Boolean(opts.open);
      const s = Number(opts.scale) || 1.0;
      const lx = Number(opts.localX) || 0;
      const ly = Number(opts.localY) || 0;
      const lz = Number(opts.localZ) || 0;
      const chest = window.createAncientWoodenChestGroup({ open, scale: s, seed: opts.seed || 601 });
      chest.position.set(lx, ly, lz);
      if (opts.localRotY) chest.rotation.y = opts.localRotY;
      targetGroup.add(chest);

      const chH = (chest.userData && chest.userData._ancientChest ? chest.userData._ancientChest.height : 0.84 * s);
      const halfW = ((chest.userData && chest.userData._ancientChest ? chest.userData._ancientChest.width : 1.18 * s) * 0.5) + 0.08;
      const halfD = ((chest.userData && chest.userData._ancientChest ? chest.userData._ancientChest.depth : 0.78 * s) * 0.5) + 0.08;
      const swapAxes = Math.abs(Math.sin(opts.localRotY || 0)) > 0.7;
      const rx = swapAxes ? halfD : halfW;
      const rz = swapAxes ? halfW : halfD;
      const topY = sy + ly + chH + 0.02;
      let plat = null;
      if (!opts.noPlat) {
        plat = localBoxToWorldFn(lx - rx, lx + rx, lz - rz, lz + rz, Object.assign({ topY }, opts.passUnderY !== undefined ? { passUnderY: opts.passUnderY } : {}));
        pushPlatFn(plat);

        if (!opts.skipChestMeta) {
          if (!Array.isArray(this._placedChestMeta)) this._placedChestMeta = [];
          const wx = sx + lx * cosY + lz * sinY;
          const wz = sz - lx * sinY + lz * cosY;
          this._placedChestMeta.push({ kind: opts.kind || 'online_chest', open, wx, wz, baseY: sy + ly, topY });
        }
      }
      return { chest, topY, plat };
    },

    _clearShopDynamicColliders(shopId) {
      this._clearColliderList(this._shopDynColliders[shopId]);
      this._shopDynColliders[shopId] = [];
      this._clearPlatformList(this._shopDynPlatforms[shopId]);
      this._shopDynPlatforms[shopId] = [];
      if (!this._shopDynLadders) this._shopDynLadders = {};
      this._clearLadderList(this._shopDynLadders[shopId]);
      this._shopDynLadders[shopId] = [];
      if (!this._shopDynWallMeshes) this._shopDynWallMeshes = {};
      if (Array.isArray(this._shopDynWallMeshes[shopId])) {
        this._clearWallMeshBucket(this._shopDynWallMeshes[shopId]);
      }
      this._shopDynWallMeshes[shopId] = [];
    },

    _clearTempleDynamicColliders() {
      this._clearColliderList(this._templeDynColliders);
      this._templeDynColliders = [];
      this._clearPlatformList(this._templeDynPlatforms);
      this._templeDynPlatforms = [];
      if (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes) && this._templeDynWallMeshes.length) {
        this._templeDynWallMeshes.forEach(item => {
          const idx = wallMeshes.indexOf(item);
          if (idx >= 0) wallMeshes.splice(idx, 1);
        });
      }
      this._templeDynWallMeshes = [];
    },

    _clearDecorDynamicColliders() {
      this._clearColliderList(this._decorDynColliders);
      this._decorDynColliders = [];
      if (typeof platforms !== 'undefined' && Array.isArray(platforms) && Array.isArray(this._decorDynPlatforms) && this._decorDynPlatforms.length) {
        this._decorDynPlatforms.forEach(item => {
          const idx = platforms.indexOf(item);
          if (idx >= 0) platforms.splice(idx, 1);
        });
      }
      this._decorDynPlatforms = [];
      this._clearWallMeshBucket(this._decorDynWallMeshes);
    },

    onOpenWorldBuilt() {
      if (typeof window !== 'undefined') {
        window.miracleClimbableLadders = [];
        window.__ep4LadderState = null;
        window.__ep4LadderCooldown = 0;
      }
      this._houseDynPlatforms = [];
      this._houseDynColliders = [];
      this._houseDynWallMeshes = [];
      this._houseDynLadders = [];
      this.houseBuiltStage = -1;
      this.shopRefs = {};
      this._shopDynColliders = {};
      this._shopDynPlatforms = {};
      this._shopDynWallMeshes = {};
      this._shopDynLadders = {};
      if (Array.isArray(this.futureShopRefs)) {
        this.futureShopRefs.forEach(fr => { if (fr && fr.label) try { fr.label.remove(); } catch (e) {} });
      }
      if (this.craftShopRef && this.craftShopRef.label) {
        try { this.craftShopRef.label.remove(); } catch (e) {}
      }
      this.craftShopRef = null;
      this.futureShopRefs = [];
      this._futureShopDynColliders = [];
      this._marketStreetGroup = null;
      this._marketStreetDynColliders = [];
      this._marketStreetDynPlatforms = [];
      this._marketStreetDynWallMeshes = [];
      this._marketStreetDynLadders = [];
      this._placedChestMeta = [];
      this._landmarkCanopyRopes = [];
      this._templeDynColliders = [];
      this._templeDynPlatforms = [];
      this._templeDynWallMeshes = [];
      this._templeFireProps = [];
      this.templeBuiltStage = -1;
      this._decorDynColliders = [];
      this._decorDynPlatforms = [];
      this._decorDynWallMeshes = [];
      this.decorBraziers = [];
      this._registeredBrazierLightSlots = new Set();
      this._registeredFeastLightSlots = new Set();
      this._registeredInteriorLightSlots = new Set();
      this._landmarkTreeGroup = null;
      this._landmarkTreeGrowAnim = null;
      this._decorBuiltSig = '';
      this._farmRenderSig = '';
      this._farmWheatMeshes = [];
      this._farmGrowingStalks = [];
      this.seedBushes = [];
      this._craftShopAutoZoneInside = false;
      this._craftShopAutoWarmup = 1.0;
      this._activeLocationPillar = null;
      this.feastGuestGroup = null;
      this.feastGuests = [];
      this._feastGuestsActiveSig = '';
      this._feastGuestsWasActive = false;
      this._pastureSig = '';
      this._lastPasturePhaseKey = '';
      this.localLeadingSheepIds = [];
      this._randomEventCheckAccum = 0;
      if (typeof this.cleanupRandomEventUiAndProps === 'function') this.cleanupRandomEventUiAndProps();
      if (typeof this._clearPastureWallColliders === 'function') this._clearPastureWallColliders();
      this.pastureSheep = [];
      if (this.pastureShepherd && this.pastureShepherd.label) {
        try { this.pastureShepherd.label.remove(); } catch (e) {}
      }
      this.pastureShepherd = null;
      this.pastureCampfire = null;
      this._fishingUnlockState = null;
      if (Array.isArray(this.customerNpcs)) {
        this.customerNpcs.forEach(cn => { if (cn && cn.label) try { cn.label.remove(); } catch (e) {} });
      }
      this.customerNpcs = [];
      this._customerSaleTimers = {};
      this._activeShopperIdx = -1;
      this._nextShopperCooldown = 5.0;
      this._nextShopperCursor = 0;
      this._nextShopCursor = 0;

      if (Array.isArray(this.bulletinBoards)) {
        this.bulletinBoards.forEach(b => { if (b && b.label) try { b.label.remove(); } catch (e) {} });
      }
      this.bulletinBoards = [];
      if (this.bulletinLabel) {
        try { this.bulletinLabel.remove(); } catch (e) {}
      }
      this.bulletinLabel = null;
      if (this.bulletinTasksTexture && typeof this.bulletinTasksTexture.dispose === 'function') {
        try { this.bulletinTasksTexture.dispose(); } catch (e) {}
      }
      if (this.bulletinNewsTexture && typeof this.bulletinNewsTexture.dispose === 'function') {
        try { this.bulletinNewsTexture.dispose(); } catch (e) {}
      }
      if (this.bulletinTexture && typeof this.bulletinTexture.dispose === 'function') {
        try { this.bulletinTexture.dispose(); } catch (e) {}
      }
      this.bulletinTasksTexture = null;
      this.bulletinTasksCanvas = null;
      this._bulletinTasksSig = '';
      this.bulletinNewsTexture = null;
      this.bulletinNewsCanvas = null;
      this._bulletinNewsSig = '';
      this.bulletinTexture = null;
      this.bulletinCanvas = null;
      this._bulletinSig = '';

      this.buildGrandRockHouseSite();
      SHOPS_ORDER.forEach(sid => this.buildShopSite(sid));
      this.buildMarketStreet();
      this.buildVillageBulletinBoard();
      this.buildFishingSpot();
      this.buildFarmSite();
      this.buildPastureSite();
      this.buildCustomerNpcs();
      this.buildTempleSite();
      this.dorcasBoxGroup = null;
      this.dorcasBeacon = null;
      this.dorcasCutscene = null;
      this._dorcasRespawnCheckAccum = 0;
      if (this.dorcasLabel) { try { this.dorcasLabel.remove(); } catch (e) {} this.dorcasLabel = null; }
      this.buildDorcasSite();
      this.buildDecorationsRoot();
      this.syncFeastGuestsVisuals();
      this.checkDorcasRespawn({ silent: false });
      if (this.isSheepScatterActive && this.isSheepScatterActive()) {
        this.syncSheepScatterVisuals(true);
      }
      this.updateAllWorldLabels();
      this.updateBulletinBoardTexture();
    },

    rebuildAllVisualsIfStageChanged(prevStages, prevTempleStage, prevDecorSig, prevFarmSig) {
      let shopDoneChanged = false;
      if (!prevStages || prevStages.rock_house !== this.getBuildProgress('rock_house').stage) {
        this.rebuildGrandRockHouseVisuals();
      }
      SHOPS_ORDER.forEach(sid => {
        const curSt = this.getBuildProgress(sid).stage;
        if (!prevStages || prevStages[sid] !== curSt) {
          this.rebuildShopVisuals(sid);
          shopDoneChanged = true;
        }
      });
      if (shopDoneChanged) {
        this.rebuildFishingSpotVisuals();
        this.rebuildFarmVisuals();
        this.rebuildPastureVisuals();
      }
      if (typeof prevTempleStage !== 'number' || prevTempleStage !== this.getEconomySummary().templeStage) {
        this.rebuildTempleVisuals();
      }
      const curDecorSig = this._getDecorSig();
      if (prevDecorSig !== curDecorSig) {
        this.rebuildDecorationsVisuals();
      }
      const curFarmSig = `${this.farm.cycle}|${this.farm.step}|${this.farm.subProgress}|${this.farm.rockMask || 0}|${this.farm.vineMask || 0}`;
      if (prevFarmSig !== curFarmSig) {
        this.rebuildFarmVisuals();
      }
      this.updateAllWorldLabels();
    },

    buildGrandRockHouseSite() {
      const proj = PROJECTS.rock_house;
      const cx = proj.pos.x, cz = proj.pos.z;
      const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(cx, cz) : 0.25;

      const siteGrp = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(7.2, 8.0, 32),
        new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.80 })
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.86;
      siteGrp.add(ring);

      const houseGrp = new THREE.Group();
      houseGrp.position.y = 0.80; // createWideBedrockFormation 상단 대지 높이와 정확히 정합!
      siteGrp.add(houseGrp);

      siteGrp.position.set(cx, by, cz);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(siteGrp);

      if (this.houseLabel) {
        try { this.houseLabel.remove(); } catch (e) {}
      }
      const lbl = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;

      this.houseSiteGroup = siteGrp;
      this.houseGroup = houseGrp;
      this.houseRing = ring;
      this.houseLabel = lbl;
      this.houseBuiltStage = -1;

      this.rebuildGrandRockHouseVisuals();
    },

    rebuildGrandRockHouseVisuals() {
      const hGrp = this.houseGroup;
      if (!hGrp) return;
      const pr = this.getBuildProgress('rock_house');
      const stage = pr.stage;
      if (stage === this.houseBuiltStage) return;
      const prevStage = this.houseBuiltStage;
      this.houseBuiltStage = stage;

      this._clearHouseDynamicPhysics();
      while (hGrp.children.length > 0) {
        const ch = hGrp.children[0];
        hGrp.remove(ch);
        _disposeObjSafe(ch);
      }

      const proj = PROJECTS.rock_house;
      const cx = proj.pos.x, cz = proj.pos.z;
      const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(cx, cz) : 0.25;
      const yBase = by + 0.80; // 반석 상단 대지 Y (world coords)

      const w = 11.2, d = 8.4, h1 = 4.0, wallT = 0.62;
      const doorHalfW = 1.6;
      const sideW = (w * 0.5) - doorHalfW;
      const floor1H = 0.25;
      const floor1Y = yBase + floor1H; // 1층 실내 바닥 높이 = by + 1.05
      const ceilLocalY = floor1H + h1; // 4.25m above bedrock plateau
      const y2 = yBase + ceilLocalY;   // 2층 테라스/다락 바닥 높이 = by + 5.05

      const seed = 910;
      const wallCol = '#ead8b8';
      const trimCol = '#caa06c';
      const brickCol1 = '#d5a870';
      const brickCol2 = '#c09058';
      const woodCol = '#6b4226';

      const mkOrg = (bw, bh, bd, col, x, y, z, sd, cast = true) => {
        const geo = (typeof createOrganicBoxGeo === 'function')
          ? createOrganicBoxGeo(bw, bh, bd, sd, 0.045, 0.98, 2)
          : new THREE.BoxGeometry(bw, bh, bd);
        return createLowPolyMesh(geo, col, x, y, z, cast);
      };

      const pushDynPlatform = (pObj) => {
        if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
          platforms.push(pObj);
          this._houseDynPlatforms.push(pObj);
        }
      };

      // Stage 0: 반석 위 빈 건축 터 표시 + 1세기 음각 나무 표지판
      if (stage === 0) {
        const markerPts = [[-5.0, -3.6], [5.0, -3.6], [-5.0, 3.6], [5.0, 3.6]];
        markerPts.forEach(([mx, mz], i) => {
          const stake = createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.14, 1.35, 6), woodCol, mx, 0.68, mz, true);
          const cap = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#facc15', mx, 1.42, mz, false);
          hGrp.add(stake, cap);
        });
        const rockSign = (typeof window.createCarvedWoodenSignpostMesh === 'function')
          ? window.createCarvedWoodenSignpostMesh('반석 위의 집 터', '말씀 위에 세울 공동체의 집', { width: 2.30, height: 0.96, postHeight: 1.55, seed: 902 })
          : createLowPolyMesh(createOrganicBoxGeo(2.8, 0.72, 0.14, 902, 0.04, 0.98, 1), '#7c4722', 0, 1.15, d * 0.5 + 0.3, false);
        if (rockSign && rockSign.userData && rockSign.userData.signpostStyle) {
          rockSign.position.set(0, 0, d * 0.5 + 0.55);
          rockSign.userData.isPreBuildSign = true;
        }
        hGrp.add(rockSign);
        return;
      }

      // Stage 1+: 넓은 석조 바닥 기단 + 남측 진입 계단 + 4모서리 석조 기둥
      const staticGrp = new THREE.Group();
      staticGrp.add(mkOrg(w + 0.3, floor1H + 0.15, d + 0.3, '#b8a993', 0, floor1H * 0.5, 0, seed + 1));
      staticGrp.add(mkOrg(3.4, 0.14, 0.90, '#c6aa80', 0, 0.07, d * 0.5 + 0.45, seed + 2));
      [[-w * 0.48, -d * 0.46], [w * 0.48, -d * 0.46], [-w * 0.48, d * 0.46], [w * 0.48, d * 0.46]].forEach(([px, pz], i) => {
        staticGrp.add(mkOrg(0.86, 2.6, 0.86, trimCol, px, floor1H + 1.3, pz, seed + 10 + i));
      });
      pushDynPlatform({
        minX: cx - w * 0.5,
        maxX: cx + w * 0.5,
        minZ: cz - d * 0.5,
        maxZ: cz + d * 0.5,
        topY: floor1Y
      });
      pushDynPlatform({
        minX: cx - 1.7,
        maxX: cx + 1.7,
        minZ: cz + d * 0.5,
        maxZ: cz + d * 0.5 + 0.95,
        topY: yBase + 0.14
      });

      // Stage 2+: 1층 대형 개방형 회관 실내 (남쪽 3.2m 아치 출입구 개방 · 실내 판석 · 양탄자 · 화덕 · 긴 식탁)
      if (stage >= 2) {
        // 북 / 서 / 동 외벽
        staticGrp.add(
          mkOrg(w, h1, wallT, wallCol, 0, floor1H + h1 * 0.5, -d * 0.5 + wallT * 0.5, seed + 20),
          mkOrg(wallT, h1, d, wallCol, -w * 0.5 + wallT * 0.5, floor1H + h1 * 0.5, 0, seed + 21),
          mkOrg(wallT, h1, d, wallCol,  w * 0.5 - wallT * 0.5, floor1H + h1 * 0.5, 0, seed + 22)
        );
        // 남쪽 정면벽: 중앙 3.2m(x in [-1.6, +1.6]) 완전 개방 + 좌/우 벽체 + 아치 상인방
        staticGrp.add(
          mkOrg(sideW, h1, wallT, wallCol, -(doorHalfW + sideW * 0.5), floor1H + h1 * 0.5, d * 0.5 - wallT * 0.5, seed + 23),
          mkOrg(sideW, h1, wallT, wallCol,  (doorHalfW + sideW * 0.5), floor1H + h1 * 0.5, d * 0.5 - wallT * 0.5, seed + 24),
          mkOrg(doorHalfW * 2 + 0.4, h1 - 2.95, wallT + 0.10, trimCol, 0, floor1H + 2.95 + (h1 - 2.95) * 0.5, d * 0.5 - wallT * 0.5, seed + 25),
          mkOrg(0.36, 3.05, wallT + 0.24, trimCol, -doorHalfW, floor1H + 1.52, d * 0.5 - wallT * 0.42, seed + 26),
          mkOrg(0.36, 3.05, wallT + 0.24, trimCol,  doorHalfW, floor1H + 1.52, d * 0.5 - wallT * 0.42, seed + 27)
        );
        // 정면 아치 홍예석 + 따뜻한 창문
        for (let i = 0; i < 5; i++) {
          const ang = Math.PI * (0.14 + (i / 4) * 0.72);
          const archSt = mkOrg(0.62, 0.28, 0.34, brickCol2, Math.cos(ang) * (doorHalfW + 0.06), floor1H + 2.76 + Math.sin(ang) * 0.56, d * 0.5 + 0.06, seed + 30 + i, false);
          archSt.rotation.z = ang - Math.PI * 0.5;
          staticGrp.add(archSt);
        }
        [-w * 0.34, w * 0.34].forEach((wx, wi) => {
          const pane = createLowPolyMesh(new THREE.BoxGeometry(1.05, 1.05, 0.20), '#f59e0b', wx, floor1H + 2.25, d * 0.5 + 0.04, false);
          pane.userData._emissiveGlow = true;
          staticGrp.add(pane, mkOrg(1.36, 0.18, 0.28, woodCol, wx, floor1H + 2.84, d * 0.5 + 0.08, seed + 40 + wi, false));
        });

        // 북벽 화덕 (z = -3.15 — 1층 양탄자·식탁·항아리 등 가구는 마을살림 공방 '실내 가구'로 분리 구매)
        const hz = -d * 0.5 + wallT + 0.42;
        staticGrp.add(
          mkOrg(1.8, 0.34, 0.85, '#b89872', 0, floor1H + 0.18, hz, seed + 55, false),
          mkOrg(0.32, 1.25, 0.72, '#d6b68c', -0.68, floor1H + 0.92, hz, seed + 56, false),
          mkOrg(0.32, 1.25, 0.72, '#d6b68c',  0.68, floor1H + 0.92, hz, seed + 57, false),
          mkOrg(1.85, 0.48, 0.80, trimCol,   0, floor1H + 1.72, hz, seed + 58, false)
        );
        const hCoal = createLowPolyMesh(new THREE.DodecahedronGeometry(0.32, 0), '#f97316', 0, floor1H + 0.46, hz + 0.06, false);
        hCoal.scale.set(1.4, 0.45, 0.95);
        hCoal.userData._emissiveGlow = true;
        staticGrp.add(hCoal);
        pushDynPlatform({ minX: cx - 0.96, maxX: cx + 0.96, minZ: cz - d * 0.5 + wallT - 0.05, maxZ: cz - d * 0.5 + wallT + 0.88, topY: floor1Y + 2.00, wallOnly: true });

        // 1층 외벽 충돌 등록 (남쪽 출입구 [cx - 1.6, cx + 1.6]은 열려 있음! 동측 외부 계단 통과 안 막도록 동벽 maxX=cx+5.50)
        const wallTop1 = y2 - 0.08;
        [
          { minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5 - 0.05, maxZ: cz - d * 0.5 + wallT + 0.05, topY: wallTop1, wallOnly: true },
          { minX: cx - w * 0.5 - 0.05, maxX: cx - w * 0.5 + wallT + 0.05, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, topY: wallTop1, wallOnly: true },
          { minX: cx + w * 0.5 - wallT - 0.05, maxX: cx + w * 0.5 - 0.10, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, topY: wallTop1, wallOnly: true },
          { minX: cx - w * 0.5, maxX: cx - doorHalfW - 0.05, minZ: cz + d * 0.5 - wallT - 0.05, maxZ: cz + d * 0.5 + 0.05, topY: wallTop1, wallOnly: true },
          { minX: cx + doorHalfW + 0.05, maxX: cx + w * 0.5 - 0.10, minZ: cz + d * 0.5 - wallT - 0.05, maxZ: cz + d * 0.5 + 0.05, topY: wallTop1, wallOnly: true }
        ].forEach(wp => pushDynPlatform(wp));
      }

      // Stage 3+: 동측(+X) 9단 외부 돌계단 (걸어서 2층 등반!) + 2층 바닥 테라스 + 난간
      if (stage >= 3) {
        const stairW = 2.05;
        const stairLocalX = w * 0.5 + 1.15; // cx + 6.75 (x: +5.72 ~ +7.78 — 동벽과 겹침 0!)
        const railLocalX = stairLocalX + stairW * 0.5 + 0.10;
        const stepCount = 9;
        const stairSpanD = d * 0.84; // 7.056m
        const stepDepth = stairSpanD / stepCount; // ~0.784m

        for (let s = 1; s <= stepCount; s++) {
          const sh = (ceilLocalY / stepCount) * s; // 4.25 / 9 = 0.472m per step
          const sz = (d * 0.46) - (s - 0.5) * stepDepth;
          staticGrp.add(
            mkOrg(stairW, sh, stepDepth + 0.08, s % 2 === 0 ? '#c6aa80' : '#d6b98c', stairLocalX, sh * 0.5, sz, seed + 80 + s),
            mkOrg(0.24, sh + 0.48, stepDepth + 0.08, trimCol, railLocalX, (sh + 0.48) * 0.5, sz, seed + 100 + s, false)
          );
          const halfDepth = stepDepth * 0.56;
          const stepMinZ = (s === stepCount)
            ? Math.min(cz + sz - halfDepth, cz - d * 0.5 + 1.15)
            : (cz + sz - halfDepth);
          const stepMaxZ = cz + sz + halfDepth;
          pushDynPlatform({
            minX: cx + stairLocalX - stairW * 0.52,
            maxX: cx + stairLocalX + stairW * 0.48,
            minZ: stepMinZ,
            maxZ: stepMaxZ,
            topY: yBase + sh
          });
          if (s >= 2) {
            pushDynPlatform({
              minX: cx + stairLocalX - stairW * 0.52,
              maxX: cx + stairLocalX + stairW * 0.48,
              minZ: cz - d * 0.5 - 0.10,
              maxZ: stepMaxZ - 0.08,
              topY: yBase + (ceilLocalY / stepCount) * (s - 1) - 0.05,
              wallOnly: true
            });
          }
          pushDynPlatform({
            minX: cx + railLocalX - 0.13,
            maxX: cx + railLocalX + 0.13,
            minZ: stepMinZ,
            maxZ: stepMaxZ,
            topY: yBase + sh + 0.48,
            wallOnly: true
          });
        }
        // 계단 최상단 → 2층 테라스 연결 착지 패드 (Step 8 위치와 겹치지 않도록 북측 d*0.5+1.25까지만 등록)
        staticGrp.add(mkOrg(stairW + 0.5, 0.30, 1.7, trimCol, stairLocalX - 0.25, ceilLocalY - 0.15, -d * 0.5 + 0.58, seed + 120));
        pushDynPlatform({
          minX: cx + w * 0.5 - 0.4,
          maxX: cx + stairLocalX + stairW * 0.55,
          minZ: cz - d * 0.5 - 0.15,
          maxZ: cz - d * 0.5 + 1.25,
          topY: y2
        });

        // 2층 테라스 남쪽/동남 난간 (북동쪽 계단 진입부는 개방!)
        staticGrp.add(
          mkOrg(w, 0.68, 0.30, wallCol, 0, ceilLocalY + 0.34, d * 0.5 - 0.15, seed + 125),
          mkOrg(0.30, 0.68, d * 0.58, wallCol, w * 0.5 - 0.15, ceilLocalY + 0.34, d * 0.21, seed + 126)
        );
        pushDynPlatform({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz + d * 0.5 - 0.38, maxZ: cz + d * 0.5 + 0.05, topY: y2 + 0.72, passUnderY: y2 - 0.35, wallOnly: true });
        pushDynPlatform({ minX: cx + w * 0.5 - 0.38, maxX: cx + w * 0.5 + 0.05, minZ: cz - d * 0.08, maxZ: cz + d * 0.5 + 0.05, topY: y2 + 0.72, passUnderY: y2 - 0.35, wallOnly: true });
        // 1층 천장(=2층 바닥) 별도 그룹으로 병합해 1층 실내 진입 시 자동 반투명 투과!
        const roof1Grp = new THREE.Group();
        roof1Grp.add(mkOrg(w + 0.36, 0.30, d + 0.36, trimCol, 0, ceilLocalY - 0.12, 0, seed + 130));
        for (let b = -4; b <= 4; b++) {
          const beam = createLowPolyMesh(new THREE.CylinderGeometry(0.12, 0.13, d + 0.4, 5), woodCol, b * 1.22, ceilLocalY - 0.34, 0, false);
          beam.rotation.x = Math.PI * 0.5;
          roof1Grp.add(beam);
        }
        const wallStart1 = Array.isArray(wallMeshes) ? wallMeshes.length : 0;
        if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
          mergeStaticLowPolyGroupToVertexColor(roof1Grp, { registerWall: true, castShadow: true });
        }
        if (Array.isArray(wallMeshes)) {
          for (let wi = wallStart1; wi < wallMeshes.length; wi++) {
            this._houseDynWallMeshes.push(wallMeshes[wi]);
          }
        }
        hGrp.add(roof1Grp);

        // 2층 바닥 플랫폼 (passUnderY 지정 → 1층에서는 통과, 2층 테라스에서는 단단히 착지 · 1층 실내 천장 관통 차단!)
        pushDynPlatform({
          minX: cx - w * 0.5 - 0.2,
          maxX: cx + w * 0.5 + 0.2,
          minZ: cz - d * 0.5 - 0.2,
          maxZ: cz + d * 0.5 + 0.2,
          topY: y2,
          passUnderY: y2 - 0.72,
          ceilingBottomY: y2 - 0.30,
          ceilingBounds: { minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5 }
        });
      }

      // Stage 4+: 2층 개방형 다락방 실내 (동쪽 테라스 방향 2.8m 출입구 개방 + 아마포 차양 + 2층 지붕 투과)
      if (stage >= 4) {
        const rCx = -1.6;
        const rW = 7.0, rH = 3.2, rD = 6.2, rT = 0.50;
        const doorHalfZ = 1.4;
        const sideZ = (rD * 0.5) - doorHalfZ;
        staticGrp.add(
          mkOrg(rW, rH, rT, '#f3e5cb', rCx, ceilLocalY + rH * 0.5, -rD * 0.5 + rT * 0.5, seed + 140),
          mkOrg(rW, rH, rT, '#f3e5cb', rCx, ceilLocalY + rH * 0.5,  rD * 0.5 - rT * 0.5, seed + 141),
          mkOrg(rT, rH, rD, '#f3e5cb', rCx - rW * 0.5 + rT * 0.5, ceilLocalY + rH * 0.5, 0, seed + 142),
          mkOrg(rT, rH, sideZ, '#f3e5cb', rCx + rW * 0.5 - rT * 0.5, ceilLocalY + rH * 0.5, -(doorHalfZ + sideZ * 0.5), seed + 143),
          mkOrg(rT, rH, sideZ, '#f3e5cb', rCx + rW * 0.5 - rT * 0.5, ceilLocalY + rH * 0.5,  (doorHalfZ + sideZ * 0.5), seed + 144),
          mkOrg(rT + 0.14, rH - 2.35, doorHalfZ * 2 + 0.24, trimCol, rCx + rW * 0.5 - rT * 0.5, ceilLocalY + 2.35 + (rH - 2.35) * 0.5, 0, seed + 145)
        );
        // 2층 테라스 아마포 차양 (러그·좌식 탁자·테라스 벤치는 마을살림 공방 '실내 가구'로 분리 구매)
        if (typeof createOrganicLinenAwningGroup === 'function') {
          const awn = createOrganicLinenAwningGroup(3.2, 2.2, { main: '#f3e7d0', trim: '#b45309' }, woodCol, seed + 155, 0.18, true, 2.3);
          awn.position.set(rCx + rW * 0.5 + 1.4, ceilLocalY + 2.55, 0.6);
          staticGrp.add(awn);
        }

        // 2층 외벽 플랫폼 (passUnderY 지정 → 1층 및 2층 문 [cz-1.4, cz+1.4] 방해 안 함!)
        const wPass2 = y2 - 0.35;
        const wTop2 = y2 + rH - 0.05;
        const rMinX = cx + rCx - rW * 0.5, rMaxX = cx + rCx + rW * 0.5;
        const rMinZ = cz - rD * 0.5, rMaxZ = cz + rD * 0.5;
        [
          { minX: rMinX, maxX: rMaxX, minZ: rMinZ - 0.05, maxZ: rMinZ + rT, topY: wTop2, wallOnly: true, passUnderY: wPass2 },
          { minX: rMinX, maxX: rMaxX, minZ: rMaxZ - rT, maxZ: rMaxZ + 0.05, topY: wTop2, wallOnly: true, passUnderY: wPass2 },
          { minX: rMinX - 0.05, maxX: rMinX + rT, minZ: rMinZ, maxZ: rMaxZ, topY: wTop2, wallOnly: true, passUnderY: wPass2 },
          { minX: rMaxX - rT, maxX: rMaxX + 0.05, minZ: rMinZ, maxZ: cz - doorHalfZ - 0.05, topY: wTop2, wallOnly: true, passUnderY: wPass2 },
          { minX: rMaxX - rT, maxX: rMaxX + 0.05, minZ: cz + doorHalfZ + 0.05, maxZ: rMaxZ, topY: wTop2, wallOnly: true, passUnderY: wPass2 }
        ].forEach(wp => pushDynPlatform(wp));

        // 2층 지붕 그룹 (wallMeshes 자동 투과)
        const roof2Grp = new THREE.Group();
        roof2Grp.add(mkOrg(rW + 0.36, 0.28, rD + 0.36, trimCol, rCx, ceilLocalY + rH + 0.12, 0, seed + 165));
        if (stage >= 5) {
          roof2Grp.add(mkOrg(rW + 0.56, 0.24, rD + 0.56, '#eab308', rCx, ceilLocalY + rH + 0.34, 0, seed + 170));
        }
        const wallStart2 = Array.isArray(wallMeshes) ? wallMeshes.length : 0;
        if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
          mergeStaticLowPolyGroupToVertexColor(roof2Grp, { registerWall: true, castShadow: true });
        }
        if (Array.isArray(wallMeshes)) {
          for (let wi = wallStart2; wi < wallMeshes.length; wi++) {
            this._houseDynWallMeshes.push(wallMeshes[wi]);
          }
        }
        hGrp.add(roof2Grp);

        pushDynPlatform({
          minX: rMinX,
          maxX: rMaxX,
          minZ: rMinZ,
          maxZ: rMaxZ,
          topY: y2 + rH + 0.26,
          passUnderY: y2 + rH - 0.65,
          ceilingBottomY: y2 + rH - 0.08,
          ceilingBounds: { minX: rMinX + 0.05, maxX: rMaxX - 0.05, minZ: rMinZ + 0.05, maxZ: rMaxZ - 0.05 }
        });

        // 2층 테라스 북동쪽 → 2층 다락방 옥상 등반용 목재 사다리 (문[cz-1.4..+1.4]과 방해 없음 · 등반 모션 연동)
        this._buildAndRegisterLadder(staticGrp, this._houseDynLadders, {
          id: 'rock_house_attic_ladder',
          kind: 'attic',
          originX: cx,
          originY: yBase,
          originZ: cz,
          yaw: 0,
          localX: rCx + rW * 0.5,
          localZ: -2.25,
          localNormalX: 1,
          localNormalZ: 0,
          localBottomY: ceilLocalY,
          localTopY: ceilLocalY + rH + 0.26,
          railOffset: 0.32,
          hangOffset: 0.48,
          dismountDepth: 0.90,
          bottomExitDist: 0.82,
          woodCol,
          rungCol: '#7c4722'
        });
      }

      // Stage 5: 완공 장식(정면 화분 · 횃불 기둥 · 황금 바닥 링)
      if (stage >= 5) {
        [-3.6, 3.6].forEach((lx) => {
          staticGrp.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.48, 6), '#b86232', lx, 0.24, d * 0.5 + 0.55, false),
            createLowPolyMesh(new THREE.DodecahedronGeometry(0.45, 0), '#4d7c0f', lx, 0.70, d * 0.5 + 0.55, false)
          );
        });
        if (this.houseRing && this.houseRing.material) {
          this.houseRing.material.color.setHex(0xfacc15);
        }
      } else if (this.houseRing && this.houseRing.material) {
        this.houseRing.material.color.setHex(0x34d399);
      }

      // staticGrp 병합 및 벽 반투명 투과 등록 (시야 가림 방지)
      const wallStartHouseStatic = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
      if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
        mergeStaticLowPolyGroupToVertexColor(staticGrp, { registerWall: true, castShadow: true });
      }
      this._registerWallMeshBucketFrom(wallStartHouseStatic, this._houseDynWallMeshes);
      hGrp.add(staticGrp);
      if (prevStage >= 0 && stage > prevStage && typeof resolvePlayerAntiStuckPushOut === 'function') {
        resolvePlayerAntiStuckPushOut();
      }
    },

    buildShopSite(shopId) {
      const proj = PROJECTS[shopId];
      if (!proj) return;
      const sx = proj.pos.x, sz = proj.pos.z;
      const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sx, sz) : 0.25;

      const root = new THREE.Group();
      root.position.set(sx, sy, sz);
      root.rotation.y = proj.yaw || 0;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(3.4, 3.85, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(0, 0.08, 1.3);
      root.add(ring);

      const modelGrp = new THREE.Group();
      root.add(modelGrp);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);

      const lbl = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      const labelOffX = (proj.yaw || 0) > 0 ? 2.0 : -2.0;
      this.shopRefs[shopId] = { root, ring, modelGrp, label: lbl, builtStage: -1, pos: new THREE.Vector3(sx + labelOffX, sy + 5.65, sz), npc: null };
      this._shopDynColliders[shopId] = [];
      this._shopDynPlatforms[shopId] = [];
      this.rebuildShopVisuals(shopId);
    },

    rebuildShopVisuals(shopId) {
      const ref = this.shopRefs[shopId];
      const proj = PROJECTS[shopId];
      if (!ref || !proj) return;
      const pr = this.getBuildProgress(shopId);
      const stage = pr.stage;
      if (stage === ref.builtStage) return;
      const prevStage = ref.builtStage;
      ref.builtStage = stage;

      this._clearShopDynamicColliders(shopId);
      while (ref.modelGrp.children.length > 0) {
        const ch = ref.modelGrp.children[0];
        ref.modelGrp.remove(ch);
        _disposeObjSafe(ch);
      }
      ref.npc = null;

      const grp = ref.modelGrp;
      const woodCol = '#6b4226';
      const yaw = proj.yaw || 0;
      const sx = proj.pos.x, sz = proj.pos.z;
      const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sx, sz) : 0.25;

      const pushShopPlat = (pObj) => {
        if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
          platforms.push(pObj);
          this._shopDynPlatforms[shopId].push(pObj);
        }
      };

      const mkOrg = (bw, bh, bd, col, x, y, z, sd, cast = true) => {
        const geo = (typeof createOrganicBoxGeo === 'function')
          ? createOrganicBoxGeo(bw, bh, bd, sd, 0.045, 0.96, 1)
          : new THREE.BoxGeometry(bw, bh, bd);
        return createLowPolyMesh(geo, col, x, y, z, cast);
      };

      const w = 6.4, d = 5.0;

      // Stage 0: 1세기 석재 다짐 바닥 터 + 목재 말뚝 4개 + 로프 + 음각 나무 표지판
      if (stage === 0) {
        const lotGrp = new THREE.Group();
        lotGrp.add(mkOrg(w - 0.1, 0.14, d - 0.1, '#c8b392', 0, 0.07, 0, 300 + proj.order * 10, false));
        [[-2.9, -2.1], [2.9, -2.1], [-2.9, 2.1], [2.9, 2.1]].forEach(([px, pz]) => {
          lotGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.09, 0.12, 1.15, 6), woodCol, px, 0.58, pz, true));
        });
        lotGrp.add(
          mkOrg(5.8, 0.06, 0.06, '#a16207', 0, 0.92, 2.1, 305 + proj.order * 10, false),
          mkOrg(5.8, 0.06, 0.06, '#a16207', 0, 0.92, -2.1, 306 + proj.order * 10, false),
          mkOrg(0.06, 0.06, 4.2, '#a16207', -2.9, 0.92, 0, 307 + proj.order * 10, false),
          mkOrg(0.06, 0.06, 4.2, '#a16207', 2.9, 0.92, 0, 308 + proj.order * 10, false)
        );
        if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
          mergeStaticLowPolyGroupToVertexColor(lotGrp, { registerWall: false, castShadow: true });
        }
        grp.add(lotGrp);
        if (typeof window.createCarvedWoodenSignpostMesh === 'function') {
          const shopSubMap = {
            shop_milk: '목장의 신선한 젖을 나눌 터',
            shop_fish: '갈릴리 물고기를 나눌 터',
            shop_grain: '고운 밀과 떡을 나눌 터',
            shop_cloth: '이웃의 따뜻한 옷을 지을 터'
          };
          const shopSign = window.createCarvedWoodenSignpostMesh(
            `${proj.name} 터`,
            shopSubMap[shopId] || '온 마을이 함께 세울 터',
            { width: 2.05, height: 0.88, postHeight: 1.46, seed: 330 + (proj.order || 0) * 17 }
          );
          shopSign.position.set(0, 0.08, d * 0.5 + 0.12);
          shopSign.userData.isPreBuildSign = true;
          grp.add(shopSign);
        }
        if (ref.ring && ref.ring.material) ref.ring.material.color.setHex(0x38bdf8);
        return;
      }

      // Stage 1+: 실제 3D 둥근 모서리 비정형 돌 + 석회암 텍스처 기초 단상·모서리 돌기둥·카운터 뼈대
      const wallBucket = (!this._shopDynWallMeshes) ? (this._shopDynWallMeshes = {}, this._shopDynWallMeshes[shopId] = []) : (this._shopDynWallMeshes[shopId] || (this._shopDynWallMeshes[shopId] = []));
      if (!this._shopDynLadders) this._shopDynLadders = {};
      if (!Array.isArray(this._shopDynLadders[shopId])) this._shopDynLadders[shopId] = [];
      const built = this._populateShopStages(shopId, proj, grp, {
        stage,
        sx,
        sy,
        sz,
        yaw,
        skipSideWalls: true,
        pushShopPlat,
        ladderBucket: this._shopDynLadders[shopId],
        ladderIdPrefix: '',
        wallBucket,
        skipChestMeta: false
      });
      ref.npc = built.keeper;
      if (stage >= 3) {
        if (ref.ring && ref.ring.material) ref.ring.material.color.setHex(0xfacc15);
      } else if (ref.ring && ref.ring.material) {
        ref.ring.material.color.setHex(0x34d399);
      }

      // Stage 1 미완공 골조만 1층 충돌 박스 유지 (Stage 2+는 높이 기반 platforms로 1층 차단 & 2층 앞 테라스 자유 통행)
      const ac = Math.abs(Math.cos(yaw)), as = Math.abs(Math.sin(yaw));
      const shopHw = (w * 0.5) * ac + (d * 0.5) * as;
      const shopHd = (w * 0.5) * as + (d * 0.5) * ac;
      if (stage === 1 && typeof colliders !== 'undefined' && Array.isArray(colliders)) {
        const colBox = { minX: proj.pos.x - shopHw, maxX: proj.pos.x + shopHw, minZ: proj.pos.z - shopHd, maxZ: proj.pos.z + shopHd };
        colliders.push(colBox);
        this._shopDynColliders[shopId].push(colBox);
      }
      if (prevStage === 0 && typeof playerPos !== 'undefined' && playerPos && playerPos.y < sy + 3.0) {
        if (
          playerPos.x >= sx - shopHw - 0.25 && playerPos.x <= sx + shopHw + 0.25 &&
          playerPos.z >= sz - shopHd - 0.25 && playerPos.z <= sz + shopHd + 0.25
        ) {
          const frontDist = d * 0.5 + 1.05;
          playerPos.x = sx + Math.sin(yaw) * frontDist;
          playerPos.z = sz + Math.cos(yaw) * frontDist;
          if (typeof playerGroup !== 'undefined' && playerGroup) {
            playerGroup.position.copy(playerPos);
          }
        }
      }
      if (prevStage >= 0 && stage > prevStage && typeof resolvePlayerAntiStuckPushOut === 'function') {
        resolvePlayerAntiStuckPushOut();
      }
    },

    _populateShopStages(shopId, proj, grp, opts = {}) {
      const stage = Number(opts.stage) || 3;
      const sx = Number(opts.sx) || 0;
      const sy = Number(opts.sy) || 0;
      const sz = Number(opts.sz) || 0;
      const yaw = Number(opts.yaw) || 0;
      const skipSideWalls = opts.skipSideWalls !== false;
      const skipChestMeta = Boolean(opts.skipChestMeta);
      const ladderIdPrefix = String(opts.ladderIdPrefix || '');
      const ladderBucket = Array.isArray(opts.ladderBucket) ? opts.ladderBucket : null;
      const wallBucket = Array.isArray(opts.wallBucket) ? opts.wallBucket : null;
      const pushShopPlat = (typeof opts.pushShopPlat === 'function')
        ? opts.pushShopPlat
        : (pObj) => { if (typeof platforms !== 'undefined' && Array.isArray(platforms)) platforms.push(pObj); };

      const woodCol = '#6b4226';
      const woodMid = '#854d0e';
      const stoneTrim = '#cbb591';
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const localBoxToWorldPlat = (lxMin, lxMax, lzMin, lzMax, extra = {}) => {
        const pts = [
          [lxMin, lzMin], [lxMax, lzMin], [lxMin, lzMax], [lxMax, lzMax]
        ].map(([lx, lz]) => ({
          wx: sx + lx * cosY + lz * sinY,
          wz: sz - lx * sinY + lz * cosY
        }));
        return Object.assign({
          minX: Math.min(...pts.map(p => p.wx)),
          maxX: Math.max(...pts.map(p => p.wx)),
          minZ: Math.min(...pts.map(p => p.wz)),
          maxZ: Math.max(...pts.map(p => p.wz))
        }, extra);
      };
      const mkOrg = (bw, bh, bd, col, x, y, z, sd, cast = true) => {
        const geo = (typeof createOrganicBoxGeo === 'function')
          ? createOrganicBoxGeo(bw, bh, bd, sd, 0.045, 0.96, 1)
          : new THREE.BoxGeometry(bw, bh, bd);
        return createLowPolyMesh(geo, col, x, y, z, cast);
      };
      const mkStoneUnit = (bw, bh, bd, col, x, y, z, sd) => {
        const geo = _createRoundedStoneBlockGeo(bw, bh, bd, sd, 'z');
        const m = createLowPolyMesh(geo, col, x, y, z, true);
        m.userData.uvSeed = sd;
        return m;
      };

      const w = 6.4, h = 4.1, d = 5.0;
      const floorY = 0.24;
      const staticShop = new THREE.Group();
      const stoneShopGrp = new THREE.Group();
      let keeper = null;

      stoneShopGrp.add(mkStoneUnit(w + 0.16, floorY + 0.08, d + 0.16, '#cbb48e', 0, (floorY + 0.08) * 0.5 - 0.04, 0, 400 + proj.order));
      [[-w * 0.5 + 0.37, -d * 0.5 + 0.37], [w * 0.5 - 0.37, -d * 0.5 + 0.37], [-w * 0.5 + 0.37, d * 0.5 - 0.37], [w * 0.5 - 0.37, d * 0.5 - 0.37]].forEach(([px, pz], ci) => {
        for (let b = 0; b < 4; b++) {
          stoneShopGrp.add(mkStoneUnit(0.76, 0.44, 0.76, b % 2 === 0 ? '#e6d3b1' : '#d2b68a', px, floorY + 0.22 + b * 0.44, pz, 405 + proj.order * 13 + ci * 7 + b));
        }
      });
      staticShop.add(mkOrg(3.4, 0.92, 0.78, '#7c4722', 0, floorY + 0.46, 1.85, 405 + proj.order * 20));

      // Stage 2+: 3D 둥근 모서리 돌벽돌 1층 상점 외벽(온라인 연접 블록은 좌우 생략, 싱글 독립 배치는 4면 전부 조적) + 2층 바닥 테라스
      if (stage >= 2) {
        _buildTexturedStoneBrickShell(stoneShopGrp, w, h, d, floorY, 410 + proj.order * 37, { openFront: true, skipLeft: skipSideWalls, skipRight: skipSideWalls });
        stoneShopGrp.add(mkStoneUnit(w + 0.08, 0.26, d + 0.08, '#decba8', 0, floorY + h - 0.05, 0, 440 + proj.order));

        staticShop.add(
          mkOrg(4.25, 0.28, 0.72, '#5c3114', 0, floorY + 2.66, d * 0.5 - 0.31, 441),
          mkOrg(w + 0.08, 0.16, 0.20, stoneTrim, 0, floorY + h + 0.62, d * 0.5 - 0.14, 442, false)
        );
        // 1층 처마 목재 서까래 끝단 돌출
        [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75].forEach((rx) => {
          staticShop.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, 0.14, 0.46), woodCol, rx, floorY + h - 0.06, d * 0.5 + 0.16, false));
        });
        // 실내 목재 바닥 + 3단 뒷선반(안쪽 공간) + 카운터
        staticShop.add(
          mkOrg(5.3, 0.08, 3.9, '#4a2b13', 0, floorY + 0.04, -0.1, 444, false),
          mkOrg(3.6, 2.2, 0.08, '#3d220e', 0, floorY + 1.15, -1.85, 445, false)
        );
        [floorY + 0.85, floorY + 1.48, floorY + 2.08].forEach((sY, si) => {
          staticShop.add(mkOrg(3.45, 0.09, 0.48, woodMid, 0, sY, -1.62, 446 + si, false));
        });
        [-1.65, 1.65].forEach(sxPos => {
          staticShop.add(mkOrg(0.12, 2.25, 0.46, '#5c3114', sxPos, floorY + 1.15, -1.62, 449, false));
        });
        staticShop.add(mkOrg(3.65, 0.13, 0.90, '#9a5b25', 0, floorY + 0.96, 1.85, 452));

        // 2층 걸어 다닐 수 있는 옥상 발판(1층은 차단 · 2층 앞쪽 테라스 전 구간 자유 통행) + 골목 쪽 파라펫 안전 벽 등록
        pushShopPlat(localBoxToWorldPlat(-w * 0.5, w * 0.5, -d * 0.5, d * 0.5, { topY: sy + floorY + h + 0.06 }));
        pushShopPlat(localBoxToWorldPlat(-w * 0.5 - 0.10, w * 0.5 + 0.10, -d * 0.5, d * 0.5, { topY: sy + floorY + h + 0.06, passUnderY: sy + floorY + h - 0.55 }));
        pushShopPlat(localBoxToWorldPlat(-w * 0.5, w * 0.5, d * 0.5 - 0.34, d * 0.5, { topY: sy + floorY + h + 0.78, passUnderY: sy + floorY + h - 0.55, wallOnly: true }));
      }

      // Stage 3: 완공 (3D 비정형 돌벽돌 2층 다락방 · 벽 밀착 & 지면 접지 천막 · 실내 상인 · 벽부착 명판)
      if (stage >= 3) {
        const uW = w * 0.92, uH = 2.70, uD = d * 0.54;
        const uZ = -d * 0.5 + uD * 0.5 + 0.08;
        _buildTexturedStoneBrickShell(stoneShopGrp, uW, uH, uD, floorY + h + 0.08, 495 + proj.order * 19, {
          offsetZ: uZ,
          skipParapet: true,
          winCutout: { x: 1.0, y: 1.38 }
        });
        stoneShopGrp.add(mkStoneUnit(uW + 0.14, 0.22, uD + 0.14, '#decba8', 0, floorY + h + uH + 0.16, uZ, 497 + proj.order));
        [-2.2, -1.1, 0, 1.1, 2.2].forEach(rx => {
          staticShop.add(createLowPolyMesh(new THREE.BoxGeometry(0.12, 0.12, 0.40), woodCol, rx, floorY + h + uH + 0.10, uZ + uD * 0.5 + 0.12, false));
        });
        if (typeof createOrganicWindowGroup === 'function') {
          const uw = createOrganicWindowGroup(0.86, 0.98, '#cfa876', stoneTrim, '#23170f', 498 + proj.order);
          uw.position.set(1.0, floorY + h + 1.38, uZ + uD * 0.5 + 0.05);
          staticShop.add(uw);
        }
        staticShop.add(mkOrg(1.5, 0.05, 1.2, '#b91c1c', -1.5, floorY + h + 0.12, 1.3, 499 + proj.order, false));
        const roofTopY3 = sy + floorY + h + uH + 0.24;
        pushShopPlat(localBoxToWorldPlat(-uW * 0.5 - 0.10, uW * 0.5 + 0.10, uZ - uD * 0.5 - 0.08, uZ + uD * 0.5 + 0.08, { topY: roofTopY3, passUnderY: sy + floorY + h - 0.55 }));
        this._buildAndRegisterLadder(staticShop, ladderBucket, {
          id: `${ladderIdPrefix}${shopId}_attic_ladder`,
          kind: 'attic',
          originX: sx,
          originY: sy,
          originZ: sz,
          yaw,
          localX: -1.65,
          localZ: uZ + uD * 0.5,
          localNormalX: 0,
          localNormalZ: 1,
          localBottomY: floorY + h + 0.06,
          localTopY: floorY + h + uH + 0.24,
          railOffset: 0.22,
          hangOffset: 0.36,
          dismountDepth: 0.85,
          bottomExitDist: 0.72,
          woodCol,
          rungCol: '#7c4722'
        });

        // 1) 건물 앞 황마 경사 천막 — 뒷단을 외벽 받침보 안으로 고정하고 앞 기둥은 지면 아래(-0.06m)까지 완전히 박아 띄움 제거
        const canopyMat = _getBurlapAwningMaterial(proj.order || 0);
        const canopyMesh = _createDrapedCanopyMesh(6.0, 2.10, canopyMat, 420 + proj.order, 0.10);
        canopyMesh.position.set(0, floorY + 2.86, d * 0.5 + 0.94);
        canopyMesh.rotation.x = 0.24;
        grp.add(canopyMesh);
        this._registerObjectWallMeshes(canopyMesh, wallBucket);

        // 벽 고정 수평 받침보 + 경사 서까래 + 벽 부착 대각선 목재 브래킷 + 지면 매립 앞 기둥
        staticShop.add(mkOrg(6.1, 0.16, 0.18, '#5c3114', 0, floorY + 3.08, d * 0.5 + 0.02, 439));
        const poleH = floorY + 2.66;
        [-2.72, 2.72].forEach((px) => {
          staticShop.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.085, 0.105, poleH, 6), woodCol, px, poleH * 0.5 - 0.06, d * 0.5 + 1.92, true)
          );
          const corbel = createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 5), woodCol, px, floorY + 2.58, d * 0.5 + 0.36, false);
          corbel.rotation.x = Math.PI * 0.24;
          staticShop.add(corbel);
        });
        [-2.7, -0.9, 0.9, 2.7].forEach(rx => {
          const raf = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.065, 2.18, 5), woodCol, rx, floorY + 2.81, d * 0.5 + 0.92, false);
          raf.rotation.x = Math.PI * 0.5 + 0.24;
          staticShop.add(raf);
        });
        const frontTie = createLowPolyMesh(new THREE.CylinderGeometry(0.065, 0.075, 5.9, 5), woodCol, 0, floorY + 2.52, d * 0.5 + 1.92, false);
        frontTie.rotation.z = Math.PI * 0.5;
        staticShop.add(frontTie);

        pushShopPlat(localBoxToWorldPlat(-2.95, 2.95, d * 0.5 + 0.05, d * 0.5 + 2.05, {
          topY: sy + floorY + 2.66,
          passUnderY: sy + floorY + 2.00
        }));

        // 상점 옥상 아래 우측 전면 밟고 올라가는 목재 보관함 세트 & 2층 다락방 아래 보관함
        this._placeShopChestBox(staticShop, pushShopPlat, localBoxToWorldPlat, sx, sy, sz, cosY, sinY, {
          kind: `${shopId}_front_closed`, open: false, scale: 1.0, seed: 610 + proj.order * 11,
          localX: 2.15, localY: 0, localZ: d * 0.5 + 1.62, skipChestMeta
        });
        this._placeShopChestBox(staticShop, pushShopPlat, localBoxToWorldPlat, sx, sy, sz, cosY, sinY, {
          kind: `${shopId}_front_open`, open: true, scale: 0.96, seed: 615 + proj.order * 11,
          localX: 2.18, localY: 0, localZ: d * 0.5 + 0.68, skipChestMeta
        });
        this._placeShopChestBox(staticShop, pushShopPlat, localBoxToWorldPlat, sx, sy, sz, cosY, sinY, {
          kind: `${shopId}_terrace_2f`, open: false, scale: 1.0, seed: 620 + proj.order * 11,
          localX: 2.05, localY: floorY + h + 0.06, localZ: uZ + uD * 0.5 + 0.52,
          passUnderY: sy + floorY + h - 0.55, skipChestMeta
        });

        // 2) 카운터 천 보자기 + 좌측 보조 진열 탁자 + 대형 암포라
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
          const jarR = createBuildingAmphoraProp(1.05, '#c26533', '#8f471e', WINE_JAR_OPTS);
          jarR.position.set(1.38, floorY, d * 0.5 + 0.42);
          const jarL = createBuildingAmphoraProp(0.82, '#b86232', '#7c3a18', WINE_JAR_OPTS);
          jarL.position.set(-2.35, floorY, d * 0.5 + 1.46);
          staticShop.add(jarR, jarL);
        }

        // 3) 실내 3단 뒷선반 토기·항아리 채움
        [-1.15, -0.42, 0.38, 1.12].forEach((sX, si) => {
          staticShop.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.13, 0.16, 0.34, 6), si % 2 === 0 ? '#c26533' : '#d6b68c', sX, floorY + 1.07, -1.60, false),
            createLowPolyMesh(new THREE.IcosahedronGeometry(0.18, 0), si % 2 === 0 ? '#b86232' : '#e5cfa7', sX * 0.9, floorY + 1.72, -1.60, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.10, 0.26, 6), '#9a4f25', -sX, floorY + 2.26, -1.60, false)
          );
        });

        // 4) 상점별 테마 3D 진열 상품
        if (shopId === 'shop_milk') {
          [-1.0, -0.35, 0.30].forEach((jx, ji) => {
            staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.21, 0.42, 7), '#f8fafc', jx, floorY + 1.24, 1.85, false));
            staticShop.add(createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 8), '#fde047', 1.0 + ji * 0.04, floorY + 1.10 + ji * 0.15, 1.85, false));
          });
          staticShop.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.22, 7), '#c48334', -1.98, floorY + 0.84, d * 0.5 + 0.74, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 7), '#fef08a', -1.98, floorY + 0.96, d * 0.5 + 0.74, false)
          );
        } else if (shopId === 'shop_fish') {
          staticShop.add(mkOrg(2.6, 0.20, 0.72, '#38bdf8', -0.1, floorY + 1.12, 1.85, 470, false));
          for (let fi = 0; fi < 5; fi++) {
            const fishMesh = (typeof window.createLowPolyFishMesh === 'function')
              ? window.createLowPolyFishMesh(fi % 2 === 0 ? '#38bdf8' : '#93c5fd', 0.52, fi)
              : createLowPolyMesh(new THREE.DodecahedronGeometry(0.16, 0), '#60a5fa', 0, 0, 0, false);
            fishMesh.position.set(-1.15 + fi * 0.54, floorY + 1.30, 1.82 + (fi % 2) * 0.12);
            fishMesh.rotation.y = fi * 0.5;
            grp.add(fishMesh);
          }
          staticShop.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 7), '#b45309', -1.98, floorY + 0.85, d * 0.5 + 0.74, false),
            createLowPolyMesh(new THREE.DodecahedronGeometry(0.22, 0), '#d6c19d', -2.25, floorY + 1.85, d * 0.5 + 1.75, false)
          );
        } else if (shopId === 'shop_grain') {
          [-1.1, -0.35, 0.4].forEach((gx, gi) => {
            const sack = createLowPolyMesh(new THREE.IcosahedronGeometry(0.28, 0), gi % 2 === 0 ? '#eab308' : '#d6bc90', gx, floorY + 1.22, 1.85, false);
            sack.scale.set(1.0, 0.85, 1.0);
            staticShop.add(sack);
          });
          for (let bi = 0; bi < 3; bi++) {
            const bread = createLowPolyMesh(new THREE.DodecahedronGeometry(0.20, 0), '#d97706', 1.1 + (bi - 1) * 0.24, floorY + 1.14, 1.85, false);
            bread.scale.set(1.1, 0.55, 1.3);
            staticShop.add(bread);
          }
          staticShop.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.34, 0.25, 0.22, 7), '#c48334', -1.98, floorY + 0.84, d * 0.5 + 0.74, false),
            createLowPolyMesh(new THREE.ConeGeometry(0.26, 0.24, 6), '#eab308', -1.98, floorY + 1.02, d * 0.5 + 0.74, false),
            createLowPolyMesh(new THREE.IcosahedronGeometry(0.34, 0), '#cbb692', -1.35, floorY + 0.34, d * 0.5 + 0.78, true)
          );
        } else if (shopId === 'shop_cloth') {
          const clothCols = ['#ef4444', '#3b82f6', '#facc15', '#10b981', '#a855f7'];
          clothCols.forEach((cc, ci) => {
            const roll = createLowPolyMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 7), cc, -1.2 + ci * 0.60, floorY + 1.16, 1.85, false);
            roll.rotation.z = Math.PI * 0.5;
            staticShop.add(roll);
          });
          ['#dc2626', '#1d4ed8', '#eab308'].forEach((cc, ci) => {
            staticShop.add(mkOrg(0.36, 1.15, 0.08, cc, -2.0 + ci * 0.42, floorY + 1.85, d * 0.5 + 1.82, 480 + ci, false));
          });
        }

        // 5) 돌출형 간판 완전 제거 · 벽면 밀착 상징 그림 명판만 부착 (글자 없음)
        const wallPlaque = _createWallEmblemPlaque(proj.signSymbol || 'milk');
        wallPlaque.position.set(0, floorY + 3.56, d * 0.5 + 0.08);
        grp.add(wallPlaque);
        this._registerObjectWallMeshes(wallPlaque, wallBucket);

        // 6) 건물 안쪽 카운터 뒤 상인 NPC
        if (typeof window.createLowPolyPersonMesh === 'function') {
          keeper = window.createLowPolyPersonMesh(proj.shopkeeperPreset || 'villager', proj.shopkeeperIdx || 1);
          keeper.position.set(0, floorY + 0.04, 0.62);
          grp.add(keeper);
        }
      }

      const shopWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
      if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
        mergeStaticLowPolyGroupToVertexColor(staticShop, { registerWall: true, castShadow: true });
      }
      _mergeTexturedStoneGroup(stoneShopGrp, _getRawLimestoneStoneMaterial(), { registerWall: true, castShadow: true, receiveShadow: true, uvScale: 1.65 });
      if (wallBucket) this._registerWallMeshBucketFrom(shopWallStart, wallBucket);
      grp.add(stoneShopGrp);
      grp.add(staticShop);
      return { keeper, wallPlaque: null };
    },

    buildStandaloneCompletedShop(shopId, opts = {}) {
      const proj = PROJECTS[shopId];
      if (!proj) return null;
      const sx = Number(opts.x) || 0;
      const sz = Number(opts.z) || 0;
      const yaw = Number(opts.yaw) || 0;
      const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sx, sz) : 0.25;

      const root = new THREE.Group();
      root.position.set(sx, sy, sz);
      root.rotation.y = yaw;
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);

      const built = this._populateShopStages(shopId, proj, root, {
        stage: 3,
        sx,
        sy,
        sz,
        yaw,
        skipSideWalls: Boolean(opts.skipSideWalls),
        ladderBucket: null,
        ladderIdPrefix: 'sp_',
        wallBucket: null,
        skipChestMeta: true
      });
      if (Array.isArray(window.miracleBuildingBounds)) {
        const wShop = 6.4, dShop = 5.0;
        const cY = Math.cos(yaw), sY = Math.sin(yaw);
        const toW = (lx, lz) => ({ wx: sx + lx * cY + lz * sY, wz: sz - lx * sY + lz * cY });
        const corners = [
          toW(-wShop * 0.5 - 0.35, -dShop * 0.5 - 0.35),
          toW( wShop * 0.5 + 0.35, -dShop * 0.5 - 0.35),
          toW(-wShop * 0.5 - 0.35,  dShop * 0.5 + 1.95),
          toW( wShop * 0.5 + 0.35,  dShop * 0.5 + 1.95)
        ];
        window.miracleBuildingBounds.push({
          minX: Math.min(corners[0].wx, corners[1].wx, corners[2].wx, corners[3].wx),
          maxX: Math.max(corners[0].wx, corners[1].wx, corners[2].wx, corners[3].wx),
          minZ: Math.min(corners[0].wz, corners[1].wz, corners[2].wz, corners[3].wz),
          maxZ: Math.max(corners[0].wz, corners[1].wz, corners[2].wz, corners[3].wz),
          cx: sx,
          cz: sz
        });
      }
      return { root, npc: built.keeper, shopId, pos: { x: sx, y: sy, z: sz }, yaw };
    },

    buildMarketStreet() {
      const mGrp = new THREE.Group();
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(mGrp);
      this._marketStreetGroup = mGrp;
      if (this.craftShopRef && this.craftShopRef.label) {
        try { this.craftShopRef.label.remove(); } catch (e) {}
      }
      this.craftShopRef = null;
      this.futureShopRefs = [];
      this._futureShopDynColliders = [];
      this._marketStreetDynColliders = [];
      this._marketStreetDynPlatforms = [];
      this._placedChestMeta = Array.isArray(this._placedChestMeta)
        ? this._placedChestMeta.filter(m => m && !String(m.kind || '').startsWith('street_'))
        : [];
      if (!this._marketStreetDynLadders) this._marketStreetDynLadders = [];
      this._clearLadderList(this._marketStreetDynLadders);
      if (!this._marketStreetDynWallMeshes) this._marketStreetDynWallMeshes = [];
      this._clearWallMeshBucket(this._marketStreetDynWallMeshes);

      const pushCol = (cBox) => {
        if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
          colliders.push(cBox);
          this._marketStreetDynColliders.push(cBox);
        }
      };
      const pushPlat = (pObj) => {
        if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
          platforms.push(pObj);
          this._marketStreetDynPlatforms.push(pObj);
        }
      };

      const woodCol = '#6b4226';
      const trimCol = '#cbb591';
      const darkVoid = '#23170f';

      // 1) 다각형(5·6·7각형) 비정형 돌바닥 + 마모된 석재 텍스처 + 그림자 정상 투영
      const paveGrp = new THREE.Group();
      const paverCols = ['#e6dac3', '#d9c8aa', '#ceb996', '#efe4cf', '#c4ae8a', '#dfd0b4', '#d4c19f'];
      const hashP = (v) => {
        const s = Math.sin(v * 91.7 + 157.3) * 43758.5453;
        return s - Math.floor(s);
      };
      const addPolyCobble = (px, pz, rx, rz, seed) => {
        const gy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(px, pz) : 0.25;
        const gx1 = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(px + 0.6, pz) : gy;
        const gz1 = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(px, pz + 0.6) : gy;
        const col = paverCols[Math.floor(hashP(seed) * paverCols.length) % paverCols.length];
        const geo = _createIrregularCobbleGeo(rx, rz, 0.09, seed);
        const slab = createLowPolyMesh(geo, col, px, gy - 0.100 + (hashP(seed + 1) - 0.5) * 0.010, pz, false);
        slab.rotation.y = hashP(seed + 2) * Math.PI * 2;
        slab.rotation.z = Math.atan2(gx1 - gy, 0.6) * 0.62;
        slab.rotation.x = -Math.atan2(gz1 - gy, 0.6) * 0.62;
        slab.userData.uvSeed = seed;
        paveGrp.add(slab);
      };
      let cSeed = 31;
      let rIdx = 0;
      for (let gz = -36.5; gz <= 26.5; gz += 1.24, rIdx++) {
        const inCross = (gz >= -8.0 && gz <= -1.6);
        const inPlaza = (gz < -27.5 || gz > 18.0);
        const xSpan = inCross ? 10.8 : (inPlaza ? 6.4 : 5.6);
        const stag = (rIdx % 2 === 1) ? 0.64 : 0.0;
        for (let gx = -xSpan + stag; gx <= xSpan - 0.3; gx += 1.32) {
          const rx = 0.52 + hashP(cSeed) * 0.28;
          const rz = 0.44 + hashP(cSeed + 3) * 0.24;
          const cx = gx + (hashP(cSeed + 5) - 0.5) * 0.38;
          const cz = gz + (hashP(cSeed + 7) - 0.5) * 0.34;
          addPolyCobble(cx, cz, rx, rz, cSeed);
          // 돌 사이 빈 틈에 작은 다각형 끼움돌 추가
          if (hashP(cSeed + 9) < 0.58) {
            const fx = cx + (hashP(cSeed + 11) - 0.5) * 0.95;
            const fz = cz + 0.55 + (hashP(cSeed + 13) - 0.5) * 0.32;
            addPolyCobble(fx, fz, 0.20 + hashP(cSeed + 15) * 0.14, 0.18 + hashP(cSeed + 17) * 0.12, cSeed + 19);
          }
          cSeed += 11;
        }
      }
      _mergeTexturedStoneGroup(paveGrp, _getCobbleStoneMaterial(), { registerWall: false, castShadow: false, receiveShadow: true, uvScale: 1.85 });
      paveGrp.traverse(ch => {
        if (ch.isMesh) {
          ch.castShadow = false;
          ch.receiveShadow = true;
        }
      });
      paveGrp.userData._isGroundSurface = true;
      mGrp.add(paveGrp);

      // 2) 북측(z = -27.2) · 남측(z = +17.6) 완전 반원형 1세기 석조 거리 아치문 — 스팬드럴 코어 + 3D 비정형 돌 적층 + 13개 홍예석 + 석회암 텍스처
      [-27.2, 17.6].forEach((az, ai) => {
        const ay = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(0, az) : 0.25;
        const archGrp = new THREE.Group();
        archGrp.position.set(0, ay, az);
        const halfW = 5.85, archR = 3.10, springY = 2.55, topY = 7.05, archDepth = 2.26;
        const archShape = new THREE.Shape();
        archShape.moveTo(-halfW, 0);
        archShape.lineTo(-archR, 0);
        archShape.lineTo(-archR, springY);
        archShape.absarc(0, springY, archR, Math.PI, 0, true);
        archShape.lineTo(archR, 0);
        archShape.lineTo(halfW, 0);
        archShape.lineTo(halfW, topY);
        archShape.lineTo(-halfW, topY);
        archShape.closePath();

        const extGeo = new THREE.ExtrudeGeometry(archShape, {
          depth: archDepth,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.03,
          bevelSegments: 1,
          curveSegments: 18
        });
        extGeo.translate(0, 0, -archDepth * 0.5);
        const archStoneGrp = new THREE.Group();
        const archCore = createLowPolyMesh(extGeo, '#9b886c', 0, 0, 0, true);
        archCore.userData.uvSeed = 600 + ai;
        archStoneGrp.add(archCore);

        // 좌우 기둥(지면~아치 상단 차단) + 중앙 상부 아치 다리(하부 거리 통행 개방, 상단 보행 가능)
        const archTopDeckY = ay + topY + 0.28; // 코핑 상단 실측 높이(ay + 7.33)
        pushPlat({ minX: -5.85, maxX: -3.10, minZ: az - 1.25, maxZ: az + 1.25, topY: archTopDeckY });
        pushPlat({ minX:  3.10, maxX:  5.85, minZ: az - 1.25, maxZ: az + 1.25, topY: archTopDeckY });
        pushPlat({ minX: -3.25, maxX:  3.25, minZ: az - 1.25, maxZ: az + 1.25, topY: archTopDeckY, passUnderY: ay + 5.30 });

        const aCols = ['#efe0c3', '#e2cca4', '#d5b98b', '#cbb082', '#e7d6b6', '#c2a474'];
        const hashA = (n) => {
          const s = Math.sin(n * 83.1 + ai * 29.7) * 43758.5453;
          return s - Math.floor(s);
        };
        const mkArchStone = (bw, bh, bd, col, x, y, z, sd, rotZ = 0) => {
          const geo = _createRoundedStoneBlockGeo(bw, bh, bd, sd, 'z');
          const m = createLowPolyMesh(geo, col, x, y, z, true);
          if (rotZ) m.rotation.z = rotZ;
          m.userData.uvSeed = sd;
          return m;
        };

        // 아치 앞/뒤 면 3D 비정형 돌 적층 (반원 개구부는 비움)
        const aCourses = 14;
        const aCourseH = topY / aCourses;
        [-1, 1].forEach(zSign => {
          const fz = zSign * (archDepth * 0.5 + 0.02);
          for (let r = 0; r < aCourses; r++) {
            const cy = (r + 0.5) * aCourseH;
            let cx = -halfW + (r % 2 === 1 ? 0.32 : 0.0);
            let colIdx = 0;
            while (cx < halfW - 0.15) {
              const s = 610 + ai * 300 + r * 47 + colIdx * 13 + (zSign > 0 ? 500 : 0);
              const bw = Math.min(0.56 + hashA(s) * 0.44, halfW - cx);
              const bx = cx + bw * 0.5;
              cx += bw + 0.025;
              colIdx++;
              const inOpening = (cy < springY + 0.14)
                ? (Math.abs(bx) < archR + 0.16 + bw * 0.42)
                : (Math.hypot(bx, cy - springY) < archR + 0.34 + bw * 0.30);
              if (!inOpening && bw > 0.24) {
                const bd = 0.22 + hashA(s + 2) * 0.08;
                archStoneGrp.add(mkArchStone(bw, aCourseH * 0.90, bd, aCols[Math.floor(hashA(s + 3) * aCols.length)], bx, cy, fz, s, (hashA(s + 4) - 0.5) * 0.035));
              }
            }
          }
        });

        // 반원 곡선 전체를 빈틈없이 감싸는 13개 쐐기 홍예석(Voussoirs) + 중앙 쐐기돌(Keystone)
        for (let k = 0; k <= 12; k++) {
          const theta = Math.PI * (k / 12);
          const isKey = (k === 6);
          const rPos = archR + 0.24;
          const vx = Math.cos(theta) * rPos;
          const vy = springY + Math.sin(theta) * rPos;
          archStoneGrp.add(mkArchStone(
            isKey ? 0.68 : 0.62, isKey ? 0.64 : 0.48, archDepth + (isKey ? 0.32 : 0.22),
            isKey ? '#eee0c4' : ((k % 2 === 0) ? '#e2d2b5' : '#cfb892'),
            vx, vy, 0, 620 + ai * 30 + k, theta - Math.PI * 0.5
          ));
        }
        // 기둥 임포스트 받침돌 & 상단 불규칙 파라펫 코핑
        [-4.48, 4.48].forEach((ix, ii) => {
          archStoneGrp.add(mkArchStone(2.85, 0.26, archDepth + 0.26, '#d8c29a', ix, springY, 0, 650 + ai * 10 + ii));
        });
        for (let ci = -4; ci <= 4; ci++) {
          archStoneGrp.add(mkArchStone(1.18, 0.28, archDepth + 0.20, (ci % 2 === 0) ? '#e4d1af' : '#cfb790', ci * 1.24, topY + 0.14, 0, 680 + ai * 20 + ci));
        }
        const archWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
        _mergeTexturedStoneGroup(archStoneGrp, _getRawLimestoneStoneMaterial(), { registerWall: true, castShadow: true, receiveShadow: true, uvScale: 1.7 });
        this._registerWallMeshBucketFrom(archWallStart, this._marketStreetDynWallMeshes);
        archGrp.add(archStoneGrp);
        mGrp.add(archGrp);
      });

      // 3) 양쪽 2층 석조 벽체에 직접 매립되는 상공 가로 차양 천막 4기 (허공 막대·임시 기둥 제거, 벽 고정 코벨 브래킷 추가!)
      [-20.8, -14.4, 4.8, 11.2].forEach((sz, si) => {
        const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(0, sz) : 0.25;
        const shadeGrp = new THREE.Group();
        shadeGrp.position.set(0, sy + 4.48, sz);
        // 막대기 양끝(x = ±6.05)을 좌우 건물 석조 벽(x = ±5.80) 속으로 완전히 매립
        const beam1 = createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.09, 12.10, 5), woodCol, 0, 0.10, -1.0, true);
        beam1.rotation.z = Math.PI * 0.5;
        const beam2 = createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.09, 12.10, 5), woodCol, 0, 0.10, 1.0, true);
        beam2.rotation.z = Math.PI * 0.5;
        shadeGrp.add(beam1, beam2);
        // 양쪽 벽면(x = ±5.80) 막대기 하단에 레퍼런스 스타일 목재 벽 코벨 브래킷 결합
        [-1.0, 1.0].forEach(bz => {
          [-1, 1].forEach(side => {
            const wallPad = createLowPolyMesh(new THREE.BoxGeometry(0.24, 0.22, 0.20), woodCol, side * 5.74, 0.08, bz, false);
            const strut = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.065, 0.88, 5), woodCol, side * 5.56, -0.24, bz, false);
            strut.rotation.z = side * Math.PI * 0.25;
            shadeGrp.add(wallPad, strut);
          });
        });
        const cloth = _createDrapedCanopyMesh(11.90, 2.45, _getBurlapAwningMaterial(si), 700 + si, 0.20);
        shadeGrp.add(cloth);
        this._registerObjectWallMeshes(cloth, this._marketStreetDynWallMeshes);
        mGrp.add(shadeGrp);
      });

      // 공용 1세기 2층 연접 석조 가옥 빌더 (실제 3D 비정형 돌 외벽 + 석회암 텍스처 + 벽 밀착 천막 + 2층 옥상 테라스/다락방)
      const buildLimestoneBuildingShell = (opts) => {
        const {
          x, z, yaw, w, h, d, variant = 0, twoStory = true, ladder = false,
          closedShopSymbol = null, craftShop = false, awningTone = 0, openSideSeam = true, backRow = false
        } = opts;
        const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(x, z) : 0.25;
        const bGrp = new THREE.Group();
        bGrp.position.set(x, by, z);
        bGrp.rotation.y = yaw || 0;
        const cyaw = yaw || 0;
        const sinY = Math.sin(cyaw), cosY = Math.cos(cyaw);
        const toWorldRect = (lx0, lx1, lz0, lz1, extra) => {
          const pts = [[lx0, lz0], [lx1, lz0], [lx0, lz1], [lx1, lz1]].map(([lx, lz]) => ({
            wx: x + lx * cosY + lz * sinY,
            wz: z - lx * sinY + lz * cosY
          }));
          return Object.assign({
            minX: Math.min(...pts.map(p => p.wx)),
            maxX: Math.max(...pts.map(p => p.wx)),
            minZ: Math.min(...pts.map(p => p.wz)),
            maxZ: Math.max(...pts.map(p => p.wz))
          }, extra);
        };

        const uW = w * 0.90;
        const uH = 2.70;
        const uD = d * 0.54;
        const uZ = -d * 0.5 + uD * 0.5 + 0.08;
        const bSeed = Math.abs(Math.round(x * 13 + z * 19)) + variant * 17;

        const bStoneGrp = new THREE.Group();
        const mkBSlab = (bw, bh, bd, col, lx, ly, lz, sd) => {
          const geo = (typeof createOrganicBoxGeo === 'function')
            ? createOrganicBoxGeo(bw, bh, bd, sd, 0.04, 0.98, 1)
            : new THREE.BoxGeometry(bw, bh, bd);
          const m = createLowPolyMesh(geo, col, lx, ly, lz, true);
          m.userData.uvSeed = sd;
          return m;
        };
        _buildTexturedStoneBrickShell(bStoneGrp, w, h, d, 0, bSeed, {
          openFront: Boolean(craftShop),
          closedShop: Boolean(closedShopSymbol),
          doorX: (closedShopSymbol || craftShop) ? null : -0.9
        });
        bStoneGrp.add(mkBSlab(w + 0.08, 0.24, d + 0.08, '#decba8', 0, h + 0.04, 0, bSeed + 40));

        const decStatic = new THREE.Group();
        const mkDec = (bw, bh, bd, col, lx, ly, lz, sd) => {
          const geo = (typeof createOrganicBoxGeo === 'function')
            ? createOrganicBoxGeo(bw, bh, bd, sd, 0.04, 0.96, 1)
            : new THREE.BoxGeometry(bw, bh, bd);
          return createLowPolyMesh(geo, col, lx, ly, lz, false);
        };

        // 1층 처마 목재 서까래 돌출
        [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75].forEach(rx => {
          decStatic.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, 0.14, 0.44), woodCol, rx, h - 0.02, d * 0.5 + 0.15, false));
        });

        if (twoStory) {
          const uWinX = 1.0;
          _buildTexturedStoneBrickShell(bStoneGrp, uW, uH, uD, h + 0.12, bSeed + 99, {
            offsetZ: uZ,
            skipParapet: true,
            winCutout: { x: uWinX, y: 1.30 }
          });
          bStoneGrp.add(mkBSlab(uW + 0.14, 0.22, uD + 0.14, '#decba8', 0, h + uH + 0.20, uZ, bSeed + 120));
          [-1.6, -0.6, 0.6, 1.6].forEach(rx => {
            if (Math.abs(rx) < uW * 0.45) {
              decStatic.add(createLowPolyMesh(new THREE.BoxGeometry(0.12, 0.12, 0.38), woodCol, rx, h + uH + 0.14, uZ + uD * 0.5 + 0.12, false));
            }
          });
          if (typeof createOrganicWindowGroup === 'function') {
            const uw = createOrganicWindowGroup(0.84, 0.96, '#cfa876', trimCol, darkVoid, Math.abs(Math.round(x + z)) + 51);
            uw.position.set(uWinX, h + 1.42, -d * 0.5 + uD + 0.14);
            decStatic.add(uw);
          }
        }
        const bWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
        _mergeTexturedStoneGroup(bStoneGrp, _getRawLimestoneStoneMaterial(), { registerWall: true, castShadow: true, receiveShadow: true, uvScale: 1.65 });
        this._registerWallMeshBucketFrom(bWallStart, this._marketStreetDynWallMeshes);
        bGrp.add(bStoneGrp);

        if (closedShopSymbol) {
          // 추후 개장 예정 상점: 닫힌 목재 상점 덧문 + 벽 고정 경사 천막(벽 받침보+서까래+코벨) + 벽부착 명판
          decStatic.add(
            mkDec(3.2, 2.55, 0.22, darkVoid, 0, 1.32, d * 0.5 + 0.04, 801),
            mkDec(1.48, 2.42, 0.14, '#7c4722', -0.78, 1.28, d * 0.5 + 0.12, 802),
            mkDec(1.48, 2.42, 0.14, '#703e1d',  0.78, 1.28, d * 0.5 + 0.12, 803),
            mkDec(3.8, 0.28, 0.42, '#5c3114', 0, 2.72, d * 0.5 + 0.14, 804),
            mkDec(5.3, 0.14, 0.18, '#5c3114', 0, 3.12, d * 0.5 + 0.02, 805)
          );
          const foldedCloth = _createDrapedCanopyMesh(5.2, 1.05, _getBurlapAwningMaterial(awningTone), 810, 0.08);
          foldedCloth.position.set(0, 2.90, d * 0.5 + 0.44);
          foldedCloth.rotation.x = 0.48;
          bGrp.add(foldedCloth);
          this._registerObjectWallMeshes(foldedCloth, this._marketStreetDynWallMeshes);
          [-2.25, 0, 2.25].forEach((rx, ri) => {
            const raf = createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.055, 1.05, 5), woodCol, rx, 2.86, d * 0.5 + 0.44, false);
            raf.rotation.x = Math.PI * 0.5 + 0.48;
            decStatic.add(raf);
            if (ri !== 1) {
              const cor = createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.78, 5), woodCol, rx, 2.56, d * 0.5 + 0.26, false);
              cor.rotation.x = Math.PI * 0.25;
              decStatic.add(cor);
            }
          });
          if (typeof createBuildingAmphoraProp === 'function') {
            const j1 = createBuildingAmphoraProp(0.95, '#c26533', '#8f471e', WINE_JAR_OPTS);
            j1.position.set(-2.25, 0, d * 0.5 + 0.65);
            const j2 = createBuildingAmphoraProp(0.80, '#b86232', '#7c3a18', WINE_JAR_OPTS);
            j2.position.set(-1.35, 0, d * 0.5 + 0.58);
            decStatic.add(j1, j2);
          }
          const wallPlaque = _createWallEmblemPlaque(closedShopSymbol);
          wallPlaque.position.set(0, 3.52, d * 0.5 + 0.10);
          bGrp.add(wallPlaque);
          this._registerObjectWallMeshes(wallPlaque, this._marketStreetDynWallMeshes);
        } else if (craftShop) {
          // 마을살림 공방 (상시 영업 · openFront 개방형 목공/도자기 공방 노점)
          decStatic.add(
            mkDec(5.3, 0.08, 3.9, '#4a2b13', 0, 0.04, -0.1, 830, false),
            mkDec(4.25, 0.28, 0.72, '#5c3114', 0, 2.66, d * 0.5 - 0.31, 831),
            mkDec(3.6, 2.2, 0.08, '#3d220e', 0, 1.15, -1.85, 832, false),
            mkDec(6.1, 0.16, 0.18, '#5c3114', 0, 3.08, d * 0.5 + 0.02, 834),
            mkDec(3.8, 0.88, 0.92, '#7c4722', 0, 0.46, 1.85, 835),
            mkDec(4.0, 0.16, 1.06, '#a16207', 0, 0.98, 1.85, 836)
          );
          [0.85, 1.48, 2.08].forEach((sY, si) => {
            decStatic.add(mkDec(3.45, 0.09, 0.48, woodCol, 0, sY, -1.62, 837 + si, false));
          });
          [-1.65, 1.65].forEach((sxPos, si) => {
            decStatic.add(mkDec(0.12, 2.25, 0.46, '#5c3114', sxPos, 1.15, -1.62, 840 + si, false));
          });
          [-1.1, -0.35, 0.4, 1.1].forEach((sX, si) => {
            decStatic.add(
              createLowPolyMesh(new THREE.CylinderGeometry(0.13, 0.16, 0.34, 6), si % 2 === 0 ? '#f1ece1' : '#c26533', sX, 1.07, -1.60, false),
              createLowPolyMesh(new THREE.IcosahedronGeometry(0.16, 0), si % 2 === 0 ? '#b86232' : '#e5cfa7', sX * 0.9, 1.72, -1.60, false)
            );
          });
          const craftCanopy = _createDrapedCanopyMesh(5.3, 1.85, _getBurlapAwningMaterial(3), 835, 0.14);
          craftCanopy.position.set(0, 2.95, d * 0.5 + 0.88);
          craftCanopy.rotation.x = 0.22;
          bGrp.add(craftCanopy);
          this._registerObjectWallMeshes(craftCanopy, this._marketStreetDynWallMeshes);
          [-2.35, 0, 2.35].forEach(rx => {
            const raf = createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.06, 1.82, 5), woodCol, rx, 2.90, d * 0.5 + 0.86, false);
            raf.rotation.x = Math.PI * 0.5 + 0.22;
            decStatic.add(raf);
          });
          [-2.35, 2.35].forEach(px => {
            decStatic.add(createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.10, 2.75, 6), woodCol, px, 1.35, d * 0.5 + 1.72, true));
            const corbel = createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.02, 5), woodCol, px, 2.58, d * 0.5 + 0.36, false);
            corbel.rotation.x = Math.PI * 0.24;
            decStatic.add(corbel);
          });
          const frontTie = createLowPolyMesh(new THREE.CylinderGeometry(0.065, 0.075, 5.1, 5), woodCol, 0, 2.58, d * 0.5 + 1.72, false);
          frontTie.rotation.z = Math.PI * 0.5;
          decStatic.add(frontTie);
          // 공방 진열 소품 (목공 망치 · 천 뭉치 · 미니어처 벤치 · 흰/적갈색 항아리)
          decStatic.add(
            createLowPolyMesh(new THREE.BoxGeometry(0.46, 0.16, 0.22), '#78350f', -1.25, 1.24, 1.85, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 5), '#9a6533', -1.25, 1.12, 1.85, false)
          );
          ['#dc2626', '#facc15', '#0ea5e9'].forEach((cc, ci) => {
            const roll = createLowPolyMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 6), cc, -0.35 + ci * 0.34, 1.15, 1.86, false);
            roll.rotation.z = Math.PI * 0.5;
            decStatic.add(roll);
          });
          decStatic.add(
            createLowPolyMesh(new THREE.BoxGeometry(0.68, 0.10, 0.38), '#854d0e', 1.15, 1.26, 1.85, false),
            createLowPolyMesh(new THREE.BoxGeometry(0.10, 0.22, 0.34), '#5c2d0c', 0.90, 1.14, 1.85, false),
            createLowPolyMesh(new THREE.BoxGeometry(0.10, 0.22, 0.34), '#5c2d0c', 1.40, 1.14, 1.85, false)
          );
          if (typeof createBuildingAmphoraProp === 'function') {
            const cwJar = createBuildingAmphoraProp(0.92, '#f1ece1', '#d6cbb8');
            cwJar.position.set(-2.0, 0, d * 0.5 + 0.92);
            const crJar = createBuildingAmphoraProp(0.84, '#c26533', '#8f471e', WINE_JAR_OPTS);
            crJar.position.set(1.42, 0, d * 0.5 + 0.42);
            decStatic.add(cwJar, crJar);
          }
          const craftPlaque = _createWallEmblemPlaque('craft');
          craftPlaque.position.set(0, 3.56, d * 0.5 + 0.10);
          bGrp.add(craftPlaque);
          this._registerObjectWallMeshes(craftPlaque, this._marketStreetDynWallMeshes);

          let artisanNpc = null;
          if (typeof window.createLowPolyPersonMesh === 'function') {
            artisanNpc = window.createLowPolyPersonMesh('villager', 7);
            artisanNpc.position.set(0, 0.04, 0.72);
            bGrp.add(artisanNpc);
          }
          const csIp = (ACTIVITY_SPOTS.craft_shop && ACTIVITY_SPOTS.craft_shop.interactPos) || { x: 4.6, z: -11.2 };
          const ringY = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(csIp.x, csIp.z) : by;
          const craftRing = new THREE.Mesh(
            new THREE.RingGeometry(1.15, 1.48, 22),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
          );
          craftRing.rotation.x = -Math.PI * 0.5;
          craftRing.position.set(csIp.x, ringY + 0.06, csIp.z);
          mGrp.add(craftRing);

          const craftLabel = (typeof createWorldLabel === 'function')
            ? createWorldLabel('🪑 [마을살림 공방] 마을·잔치집·실내 꾸미기')
            : null;
          const offX = (yaw || 0) > 0 ? 2.0 : -2.0;
          this.craftShopRef = {
            label: craftLabel,
            npc: artisanNpc,
            ring: craftRing,
            pos: new THREE.Vector3(x + offX, by + 5.65, z),
            yaw: yaw || 0
          };
        } else {
          // 장식용 1세기 석조 가옥: 아치형 목재 출입문 + 나무 덧문 창 + 옥상 사다리/항아리
          decStatic.add(
            mkDec(1.55, 2.35, 0.18, darkVoid, -0.9, 1.18, d * 0.5 + 0.04, 820),
            mkDec(1.32, 2.22, 0.12, '#6b3d1e', -0.9, 1.14, d * 0.5 + 0.10, 821),
            mkDec(1.95, 0.24, 0.34, trimCol, -0.9, 2.46, d * 0.5 + 0.10, 822),
            mkDec(0.92, 0.96, 0.14, '#7c4318', 1.4, 2.25, d * 0.5 + 0.08, 823),
            mkDec(1.18, 0.16, 0.26, '#5c3114', 1.4, 2.78, d * 0.5 + 0.10, 824)
          );
          if (ladder) {
            this._buildAndRegisterLadder(decStatic, this._marketStreetDynLadders, {
              id: `street_1f_${Math.round(x * 10)}_${Math.round(z * 10)}`,
              kind: '1f_roof',
              originX: x,
              originY: by,
              originZ: z,
              yaw: yaw || 0,
              localX: 2.15,
              localZ: d * 0.5,
              localNormalX: 0,
              localNormalZ: 1,
              localBottomY: 0,
              localTopY: h + 0.16,
              railOffset: 0.24,
              hangOffset: 0.38,
              dismountDepth: 0.90,
              bottomExitDist: 0.75,
              woodCol,
              rungCol: '#7c4722'
            });
          }
          if (typeof createBuildingAmphoraProp === 'function') {
            const dj = createBuildingAmphoraProp(0.90, '#c26533', '#8f471e');
            dj.position.set(0.3, 0, d * 0.5 + 0.52);
            decStatic.add(dj);
          }
        }
        // 2층 다락방 옥상 등반용 목재 사다리 & 옥상/상가 밟기용 목재 보관함 배치
        if (twoStory && (!backRow || ladder)) {
          this._buildAndRegisterLadder(decStatic, this._marketStreetDynLadders, {
            id: `street_attic_${Math.round(x * 10)}_${Math.round(z * 10)}`,
            kind: 'attic',
            originX: x,
            originY: by,
            originZ: z,
            yaw: yaw || 0,
            localX: -2.12,
            localZ: uZ + uD * 0.5,
            localNormalX: 0,
            localNormalZ: 1,
            localBottomY: h + 0.16,
            localTopY: h + uH + 0.24,
            railOffset: 0.22,
            hangOffset: 0.36,
            dismountDepth: 0.85,
            bottomExitDist: 0.72,
            woodCol,
            rungCol: '#7c4722'
          });
        }
        if (!backRow || ladder) {
          if (closedShopSymbol) {
            pushPlat(toWorldRect(-2.65, 2.65, d * 0.5 + 0.04, d * 0.5 + 1.02, { topY: by + 2.86, passUnderY: by + 2.15 }));
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_closed_open_${Math.round(x)}_${Math.round(z)}`, open: true, scale: 1.0, seed: bSeed + 701,
              localX: 2.15, localY: 0, localZ: d * 0.5 + 1.44
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              open: false, scale: 1.0, seed: bSeed + 702, localX: 2.35, localY: 0, localZ: d * 0.5 + 0.56, noPlat: true
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_closed_top2_${Math.round(x)}_${Math.round(z)}`, open: false, scale: 1.0, seed: bSeed + 703,
              localX: 2.35, localY: 0.84, localZ: d * 0.5 + 0.56
            });
          } else if (craftShop) {
            pushPlat(toWorldRect(-2.65, 2.65, d * 0.5 + 0.04, d * 0.5 + 1.85, { topY: by + 2.86, passUnderY: by + 2.15 }));
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_craft_open_${Math.round(x)}_${Math.round(z)}`, open: true, scale: 1.0, seed: bSeed + 711,
              localX: 2.15, localY: 0, localZ: d * 0.5 + 1.56
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              open: false, scale: 1.0, seed: bSeed + 712, localX: 2.32, localY: 0, localZ: d * 0.5 + 0.68, noPlat: true
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_craft_top2_${Math.round(x)}_${Math.round(z)}`, open: false, scale: 1.0, seed: bSeed + 713,
              localX: 2.32, localY: 0.84, localZ: d * 0.5 + 0.68
            });
          } else if (!backRow && !ladder) {
            // 사다리 없는 전열 상가 가옥: 3단 계단식 나무 보관함으로 2층 옥상 등반 가능
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_house_step1_${Math.round(x)}_${Math.round(z)}`, open: true, scale: 1.0, seed: bSeed + 721,
              localX: 2.25, localY: 0, localZ: d * 0.5 + 1.46
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              open: false, scale: 1.0, seed: bSeed + 722, localX: 2.48, localY: 0, localZ: d * 0.5 + 0.56, noPlat: true
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_house_step2_${Math.round(x)}_${Math.round(z)}`, open: false, scale: 1.0, seed: bSeed + 723,
              localX: 2.48, localY: 0.84, localZ: d * 0.5 + 0.56
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              open: false, scale: 1.0, seed: bSeed + 724, localX: 1.36, localY: 0, localZ: d * 0.5 + 0.56, noPlat: true
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              open: false, scale: 1.0, seed: bSeed + 725, localX: 1.36, localY: 0.84, localZ: d * 0.5 + 0.56, noPlat: true
            });
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_house_step3_${Math.round(x)}_${Math.round(z)}`, open: false, scale: 1.0, seed: bSeed + 726,
              localX: 1.36, localY: 1.68, localZ: d * 0.5 + 0.56
            });
          }
          if (twoStory) {
            this._placeShopChestBox(decStatic, pushPlat, toWorldRect, x, by, z, cosY, sinY, {
              kind: `street_2f_chest_${Math.round(x)}_${Math.round(z)}`, open: false, scale: 1.0, seed: bSeed + 731,
              localX: 2.10, localY: h + 0.16, localZ: uZ + uD * 0.5 + 0.52,
              passUnderY: by + h - 0.55
            });
          }
        }
        if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
          const decWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
          mergeStaticLowPolyGroupToVertexColor(decStatic, { registerWall: true, castShadow: true });
          this._registerWallMeshBucketFrom(decWallStart, this._marketStreetDynWallMeshes);
        }
        bGrp.add(decStatic);
        mGrp.add(bGrp);

        if (backRow && !ladder) {
          const ac = Math.abs(Math.cos(cyaw)), as = Math.abs(Math.sin(cyaw));
          const hw = (w * 0.5) * ac + (d * 0.5) * as;
          const hd = (w * 0.5) * as + (d * 0.5) * ac;
          pushCol({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
        }

        if (!backRow || ladder) {
          // 1층은 높이 기반 platforms로 차단하고, 2층 앞쪽 테라스 전 구간 + 2층 옥상 자유 보행 허용
          pushPlat(toWorldRect(-w * 0.5, w * 0.5, -d * 0.5, d * 0.5, { topY: by + h + 0.16 }));
          pushPlat(toWorldRect(-w * 0.5 - 0.10, w * 0.5 + 0.10, -d * 0.5, d * 0.5, { topY: by + h + 0.16, passUnderY: by + h - 0.55 }));
          pushPlat(toWorldRect(-w * 0.5, w * 0.5, d * 0.5 - 0.34, d * 0.5, { topY: by + h + 0.78, passUnderY: by + h - 0.55, wallOnly: true }));
          if (twoStory) {
            const roof2Y = by + h + uH + 0.24;
            pushPlat(toWorldRect(-uW * 0.5 - 0.10, uW * 0.5 + 0.10, uZ - uD * 0.5 - 0.08, uZ + uD * 0.5 + 0.08, { topY: roof2Y, passUnderY: by + h - 0.55 }));
          }
        }
        return { by, group: bGrp };
      };

      // 4) 추후 개장 예정 상점 건물 4채 선배치 + 건물 위 캡슐안내문
      FUTURE_SHOP_SLOTS.forEach((fs, idx) => {
        const res = buildLimestoneBuildingShell({
          x: fs.pos.x,
          z: fs.pos.z,
          yaw: fs.yaw,
          w: 6.4,
          h: 4.1,
          d: 5.0,
          twoStory: true,
          variant: idx % 3,
          closedShopSymbol: fs.signSymbol,
          awningTone: fs.awningTone
        });
        const lbl = (typeof createWorldLabel === 'function')
          ? createWorldLabel(`⏳ ${fs.icon} ${fs.name} (추후 개장 예정)`)
          : null;
        const offX = fs.yaw > 0 ? 2.0 : -2.0;
        this.futureShopRefs.push({
          id: fs.id,
          slot: fs,
          label: lbl,
          pos: new THREE.Vector3(fs.pos.x + offX, res.by + 5.65, fs.pos.z)
        });
      });

      // 5) 거리 조성용 무기능 1세기 2층 석조 가옥 8채(전열 4 + 후열 스카이라인 4)
      DECORATIVE_STREET_BUILDINGS.forEach(db => {
        buildLimestoneBuildingShell(db);
      });

      // 6) 상점 건물 2층 등반용 외부 9단 돌계단 4기 (석회암 질감 적용 · 외벽 난간 일체형)
      const stairConfigs = [
        { sideX: -1, zCenter: -7.25 },
        { sideX:  1, zCenter: -7.25 },
        { sideX: -1, zCenter: -2.35 },
        { sideX:  1, zCenter: -2.35 }
      ];
      const alleySignForZ = (zc) => (zc < -5.0 ? -1 : 1);
      stairConfigs.forEach((sc, sci) => {
        const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sc.sideX * 8.3, sc.zCenter) : 0.25;
        const stGrp = new THREE.Group();
        const stStatic = new THREE.Group();
        const stepCount = 9;
        const stepW = 1.45;
        const xStart = sc.sideX * 6.0;
        const xEnd = sc.sideX * 10.6;
        const spanX = Math.abs(xEnd - xStart);
        const stepRun = spanX / stepCount;
        const totalRise = 4.16;
        const outerDirZ = -alleySignForZ(sc.zCenter);

        for (let s = 1; s <= stepCount; s++) {
          const sh = (totalRise / stepCount) * s;
          const sxPos = sc.sideX * (6.0 + (s - 0.5) * stepRun);
          const geo = (typeof createOrganicBoxGeo === 'function')
            ? createOrganicBoxGeo(stepRun + 0.05, sh, stepW, 910 + sci * 30 + s, 0.04, 0.97, 1)
            : new THREE.BoxGeometry(stepRun + 0.05, sh, stepW);
          const stM = createLowPolyMesh(geo, (s % 2 === 0) ? '#dfd0b4' : '#cfb892', sxPos, by + sh * 0.5, sc.zCenter, true);
          stM.userData.uvSeed = 910 + sci * 30 + s;
          stStatic.add(stM);
          const railH = sh + 0.44;
          const railGeo = (typeof createOrganicBoxGeo === 'function')
            ? createOrganicBoxGeo(stepRun + 0.06, railH, 0.22, 950 + sci * 30 + s, 0.04, 0.97, 1)
            : new THREE.BoxGeometry(stepRun + 0.06, railH, 0.22);
          const rM = createLowPolyMesh(railGeo, '#c6ae87', sxPos, by + railH * 0.5, sc.zCenter + outerDirZ * (stepW * 0.5 - 0.10), false);
          rM.userData.uvSeed = 950 + sci * 30 + s;
          stStatic.add(rM);

          const halfRun = stepRun * 0.56;
          const treadMinX = (sc.sideX < 0)
            ? ((s === stepCount) ? -10.70 : (sxPos - halfRun))
            : (sxPos - halfRun);
          const treadMaxX = (sc.sideX > 0)
            ? ((s === stepCount) ?  10.70 : (sxPos + halfRun))
            : (sxPos + halfRun);
          const treadMinZ = (outerDirZ < 0) ? (sc.zCenter - stepW * 0.50 + 0.18) : (sc.zCenter - stepW * 0.50);
          const treadMaxZ = (outerDirZ > 0) ? (sc.zCenter + stepW * 0.50 - 0.18) : (sc.zCenter + stepW * 0.50);
          pushPlat({
            minX: treadMinX,
            maxX: treadMaxX,
            minZ: treadMinZ,
            maxZ: treadMaxZ,
            topY: by + sh
          });
          if (s >= 2) {
            pushPlat({
              minX: (sc.sideX < 0) ? -10.70 : (treadMinX + 0.08),
              maxX: (sc.sideX > 0) ?  10.70 : (treadMaxX - 0.08),
              minZ: treadMinZ,
              maxZ: treadMaxZ,
              topY: by + (totalRise / stepCount) * (s - 1) - 0.05,
              wallOnly: true
            });
          }
          const railCenterZ = sc.zCenter + outerDirZ * (stepW * 0.5 - 0.10);
          pushPlat({
            minX: treadMinX,
            maxX: treadMaxX,
            minZ: railCenterZ - 0.12,
            maxZ: railCenterZ + 0.12,
            topY: by + railH,
            wallOnly: true
          });
        }
        const topX = sc.sideX * 10.6;
        const connZ0 = (sc.zCenter < -5.0) ? -9.2 : -3.1;
        const connZ1 = (sc.zCenter < -5.0) ? -6.5 : -0.4;
        pushPlat({
          minX: Math.min(sc.sideX * 9.0, topX) - 0.3,
          maxX: Math.max(sc.sideX * 9.0, topX) + 0.3,
          minZ: connZ0,
          maxZ: connZ1,
          topY: by + totalRise,
          passUnderY: by + totalRise - 0.75
        });
        const stWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
        _mergeTexturedStoneGroup(stStatic, _getRawLimestoneStoneMaterial(), { registerWall: true, castShadow: true, receiveShadow: true, uvScale: 1.7 });
        this._registerWallMeshBucketFrom(stWallStart, this._marketStreetDynWallMeshes);
        stGrp.add(stStatic);
        mGrp.add(stGrp);
      });
    },

    _createWallBulletinBoard(kind, faceTexture, seed = 720) {
      const grp = new THREE.Group();
      const hash = (n) => {
        const s = Math.sin(n * 73.1 + seed * 19.7) * 43758.5453;
        return s - Math.floor(s);
      };

      // 1) 하단 2단 둥근 석회암 기단 (레퍼런스 3면도 기반)
      const plinthStoneGrp = new THREE.Group();
      const lowerCols = ['#dfd0b4', '#e9dcc2', '#d5c09b'];
      const upperCols = ['#e6d7bb', '#d8c4a0', '#ebe0ca'];
      [-1.03, 0, 1.03].forEach((bx, bi) => {
        const geoLo = _createRoundedStoneBlockGeo(1.02, 0.22, 0.88, seed + bi * 7, 'z');
        const mLo = createLowPolyMesh(geoLo, lowerCols[bi % lowerCols.length], bx, 0.11, 0.44, true);
        mLo.userData.uvSeed = seed + bi * 7;
        plinthStoneGrp.add(mLo);

        const geoHi = _createRoundedStoneBlockGeo(0.98, 0.24, 0.56, seed + 30 + bi * 7, 'z');
        const mHi = createLowPolyMesh(geoHi, upperCols[bi % upperCols.length], bx * 0.96, 0.34, 0.28, true);
        mHi.userData.uvSeed = seed + 30 + bi * 7;
        plinthStoneGrp.add(mHi);
      });
      if (!this._marketStreetDynWallMeshes) this._marketStreetDynWallMeshes = [];
      const plWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
      _mergeTexturedStoneGroup(plinthStoneGrp, _getRawLimestoneStoneMaterial(), {
        registerWall: true, castShadow: true, receiveShadow: true, uvScale: 1.6
      });
      this._registerWallMeshBucketFrom(plWallStart, this._marketStreetDynWallMeshes);
      grp.add(plinthStoneGrp);

      // 2) 경사 목재 지붕 처마 + 백회칠 가로 나무판자 + 항아리·바구니 소품
      const detailGrp = new THREE.Group();
      const woodDark = '#6b472b';
      const woodMid = '#855b37';
      const roofCols = ['#8c633d', '#7d5633', '#976e47', '#6e4a2b'];
      const plankCols = ['#e8dfd0', '#ddd3c2', '#e3dac9', '#d6cbb7'];

      // 벽 고정 세로 기둥 · 상부 팔걸이 · 대각선 코벨 브래킷 (정직하게 +Z 방향으로 뻗음)
      [-1.28, 1.28].forEach((sx) => {
        detailGrp.add(
          createLowPolyMesh(new THREE.BoxGeometry(0.13, 0.88, 0.14), woodDark, sx, 2.66, 0.08, true),
          createLowPolyMesh(new THREE.BoxGeometry(0.13, 0.13, 0.92), woodDark, sx, 3.04, 0.50, true)
        );
        const corbel = createLowPolyMesh(new THREE.BoxGeometry(0.11, 0.88, 0.11), '#5c3b21', sx, 2.72, 0.39, true);
        corbel.rotation.x = Math.PI * 0.25;
        detailGrp.add(corbel);
      });
      detailGrp.add(
        createLowPolyMesh(new THREE.BoxGeometry(3.04, 0.14, 0.14), woodDark, 0, 3.35, 0.07, true),
        createLowPolyMesh(new THREE.BoxGeometry(3.04, 0.13, 0.13), woodDark, 0, 3.00, 0.88, true)
      );
      [-1.28, -0.43, 0.43, 1.28].forEach((rx) => {
        const raf = createLowPolyMesh(new THREE.BoxGeometry(0.10, 0.10, 1.08), woodDark, rx, 3.21, 0.52, true);
        raf.rotation.x = 0.34;
        detailGrp.add(raf);
      });
      for (let pi = 0; pi < 11; pi++) {
        const px = -1.35 + pi * 0.27;
        const pj = (hash(pi + 5) - 0.5) * 0.03;
        const plank = createLowPolyMesh(
          new THREE.BoxGeometry(0.25, 0.06, 1.10 + (hash(pi + 19) - 0.5) * 0.08),
          roofCols[pi % roofCols.length],
          px, 3.28 + pj, 0.54, true
        );
        plank.rotation.x = 0.34;
        plank.rotation.z = (hash(pi + 31) - 0.5) * 0.025;
        detailGrp.add(plank);
      }

      // 게시판 뒷면 세로 쐐기목 2개 + 백회칠 가로 판자 6장 + 두루마리 3D 돌출 봉
      [-0.92, 0.92].forEach((cx) => {
        detailGrp.add(createLowPolyMesh(new THREE.BoxGeometry(0.14, 1.76, 0.07), '#cfc1ad', cx, 1.98, 0.05, true));
      });
      for (let r = 0; r < 6; r++) {
        const py = 1.32 + r * 0.264;
        const pw = 2.60 + (hash(r + 51) - 0.5) * 0.14;
        const pxOff = (hash(r + 61) - 0.5) * 0.05;
        detailGrp.add(createLowPolyMesh(new THREE.BoxGeometry(pw, 0.22, 0.06), plankCols[r % plankCols.length], pxOff, py, 0.10, true));
      }
      // 좌측/상단 입체 두루마리 막대 장식
      if (kind === 'news') {
        [2.36, 1.62].forEach((ry) => {
          const rod = createLowPolyMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 6), woodMid, -0.78, ry, 0.155, false);
          rod.rotation.z = Math.PI * 0.5;
          detailGrp.add(rod);
        });
      }

      // 기단 위 좌측 토기 항아리 2개 · 우측 엮은 바구니 + 토기 항아리 1개
      if (typeof createBuildingAmphoraProp === 'function') {
        const jarL1 = createBuildingAmphoraProp(0.92, '#c56b3a', '#91461f');
        jarL1.position.set(-1.24, 0.46, 0.33);
        const jarL2 = createBuildingAmphoraProp(0.68, '#be6434', '#863e1a');
        jarL2.position.set(-0.82, 0.46, 0.35);
        const jarR = createBuildingAmphoraProp(0.88, '#c56b3a', '#91461f');
        jarR.position.set(1.26, 0.46, 0.33);
        detailGrp.add(jarL1, jarL2, jarR);
      }
      const basketBody = createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.19, 0.34, 8), '#b8945e', 0.86, 0.63, 0.35, true);
      const basketRim = createLowPolyMesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 8), '#8f6d3d', 0.86, 0.79, 0.35, false);
      const basketDark = createLowPolyMesh(new THREE.CylinderGeometry(0.225, 0.205, 0.07, 8), '#7a5a2f', 0.86, 0.60, 0.35, false);
      detailGrp.add(basketBody, basketRim, basketDark);

      if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
        const dtWallStart = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
        mergeStaticLowPolyGroupToVertexColor(detailGrp, { registerWall: true, castShadow: true });
        this._registerWallMeshBucketFrom(dtWallStart, this._marketStreetDynWallMeshes);
      }
      grp.add(detailGrp);

      // 3) 실시간 캔버스 게시면 (밤에도 주변 환경과 어우러지게 어두워지는 광원 반응 재질 적용)
      const faceMat = faceTexture
        ? new THREE.MeshPhongMaterial({ map: faceTexture, shininess: 0, specular: 0x000000 })
        : new THREE.MeshPhongMaterial({ color: 0xf6e9c8, shininess: 0, specular: 0x000000 });
      const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 1.48), faceMat);
      faceMesh.position.set(0, 1.98, 0.145);
      faceMesh.receiveShadow = true;
      grp.add(faceMesh);
      this._registerObjectWallMeshes(faceMesh, this._marketStreetDynWallMeshes);

      return grp;
    },

    buildVillageBulletinBoard() {
      const grp = new THREE.Group();

      const createSharedCanvasTex = () => {
        const cv = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
        let tex = null;
        if (cv) {
          cv.width = 640;
          cv.height = 384;
          if (typeof THREE.CanvasTexture === 'function') {
            tex = new THREE.CanvasTexture(cv);
          }
        }
        return { cv, tex };
      };

      const tasksPair = createSharedCanvasTex();
      this.bulletinTasksCanvas = tasksPair.cv;
      this.bulletinTasksTexture = tasksPair.tex;

      const newsPair = createSharedCanvasTex();
      this.bulletinNewsCanvas = newsPair.cv;
      this.bulletinNewsTexture = newsPair.tex;

      // 하위 호환 별칭
      this.bulletinCanvas = this.bulletinNewsCanvas;
      this.bulletinTexture = this.bulletinNewsTexture;

      if (Array.isArray(this.bulletinBoards)) {
        this.bulletinBoards.forEach(b => { if (b && b.label) try { b.label.remove(); } catch (e) {} });
      }
      this.bulletinBoards = [];
      if (this.bulletinLabel) {
        try { this.bulletinLabel.remove(); } catch (e) {}
        this.bulletinLabel = null;
      }

      // 북쪽 아치문 양쪽 벽면 + 상점 거리 중간 골목 밖 서·동 외벽 총 6기 (2인 1조 분리 게시)
      const specs = [
        { id: 'north_tasks', kind: 'tasks', x:  8.25, z: -27.33, rotY:  Math.PI,       col: { minX:  6.69, maxX:  9.81, minZ: -28.24, maxZ: -27.24 }, interactPos: { x:  8.25, z: -28.85 } },
        { id: 'north_news',  kind: 'news',  x: -8.25, z: -27.33, rotY:  Math.PI,       col: { minX: -9.81, maxX: -6.69, minZ: -28.24, maxZ: -27.24 }, interactPos: { x: -8.25, z: -28.85 } },
        { id: 'west_tasks',  kind: 'tasks', x: -10.92, z: -11.20, rotY: -Math.PI * 0.5, col: { minX: -11.82, maxX: -10.82, minZ: -12.76, maxZ: -9.64 }, interactPos: { x: -12.45, z: -11.20 } },
        { id: 'west_news',   kind: 'news',  x: -10.92, z:   1.60, rotY: -Math.PI * 0.5, col: { minX: -11.82, maxX: -10.82, minZ:   0.04, maxZ:  3.16 }, interactPos: { x: -12.45, z:   1.60 } },
        { id: 'east_tasks',  kind: 'tasks', x:  10.92, z: -11.20, rotY:  Math.PI * 0.5, col: { minX:  10.82, maxX:  11.82, minZ: -12.76, maxZ: -9.64 }, interactPos: { x:  12.45, z: -11.20 } },
        { id: 'east_news',   kind: 'news',  x:  10.92, z:   1.60, rotY:  Math.PI * 0.5, col: { minX:  10.82, maxX:  11.82, minZ:   0.04, maxZ:  3.16 }, interactPos: { x:  12.45, z:   1.60 } }
      ];

      specs.forEach((sp, idx) => {
        const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sp.x, sp.z) : 0.25;
        const tex = (sp.kind === 'tasks') ? this.bulletinTasksTexture : this.bulletinNewsTexture;
        const boardMesh = this._createWallBulletinBoard(sp.kind, tex, 720 + idx * 17);
        boardMesh.position.set(sp.x, by, sp.z);
        boardMesh.rotation.y = sp.rotY;
        grp.add(boardMesh);

        if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
          colliders.push(sp.col);
        }

        const lbl = (typeof createWorldLabel === 'function')
          ? createWorldLabel(sp.kind === 'tasks' ? '📋 마을 공동 과업 게시판' : '💬 현재 마을 소식 게시판')
          : null;
        if (lbl) lbl.style.opacity = '0';

        this.bulletinBoards.push({
          id: sp.id,
          kind: sp.kind,
          x: sp.x,
          y: by,
          z: sp.z,
          interactPos: sp.interactPos,
          labelPos: new THREE.Vector3(
            sp.x + Math.sin(sp.rotY) * 0.45,
            by + 3.85,
            sp.z + Math.cos(sp.rotY) * 0.45
          ),
          label: lbl
        });
      });

      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(grp);
      this.bulletinGroup = grp;
    },

    // =========================================================================
    // 2단계 3D 현장 빌더 (갈릴리 낚시 · 우물 5단계 농사 · 양떼 목장 · 손님 NPC · 성전 5단계 · 꾸미기 4종)
    // =========================================================================
    buildFishingSpot() {
      const sp = ACTIVITY_SPOTS.fishing;
      const fx = sp.pos.x, fz = sp.pos.z;
      const grp = new THREE.Group();
      grp.position.set(fx, 0, fz);

      // 선착장 위 나무 낚시 거치대 & 어망 바구니
      const py = 0.36;
      const rack = createLowPolyMesh(new THREE.BoxGeometry(1.1, 0.14, 0.45), '#78350f', 1.2, py + 0.58, 1.35, true);
      const post1 = createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 5), '#5c3114', 0.8, py + 0.31, 1.35, true);
      const post2 = createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 5), '#5c3114', 1.6, py + 0.31, 1.35, true);
      const basket = createLowPolyMesh(new THREE.CylinderGeometry(0.36, 0.28, 0.42, 7), '#b45309', 2.2, py + 0.21, 1.15, true);
      const rod = createLowPolyMesh(new THREE.CylinderGeometry(0.025, 0.045, 3.2, 5), '#92400e', -0.4, py + 1.05, 0.85, false);
      rod.rotation.z = 0.85;

      // 물 위 낚시 찌 & 파동 링
      const bobber = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#ef4444', -2.8, -0.34, 0.0, false);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.82 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.35, 24), ringMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(-2.8, -0.36, 0.0);

      grp.add(rack, post1, post2, basket, rod, bobber, ring);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(grp);

      if (this.fishingLabel) {
        try { this.fishingLabel.remove(); } catch (e) {}
      }
      this.fishingLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      this.fishingGroup = grp;
      this.fishingBobber = bobber;
      this.fishingRing = ring;
      this._fishingUnlockState = null;
      this.rebuildFishingSpotVisuals();
    },

    rebuildFishingSpotVisuals() {
      const unlocked = this.isActivityUnlocked('fishing');
      if (this._fishingUnlockState === unlocked) return;
      this._fishingUnlockState = unlocked;
      if (this.fishingRing && this.fishingRing.material) {
        this.fishingRing.material.color.setHex(unlocked ? 0xfacc15 : 0x64748b);
        this.fishingRing.material.opacity = unlocked ? 0.88 : 0.45;
      }
      if (this.fishingBobber && this.fishingBobber.material) {
        this.fishingBobber.material.color.setHex(unlocked ? 0xf97316 : 0x94a3b8);
      }
    },

    buildFarmSite() {
      if (this.farmGroup && typeof worldGroup !== 'undefined' && worldGroup) {
        worldGroup.remove(this.farmGroup);
        _disposeObjSafe(this.farmGroup);
        this.farmGroup = null;
      }
      if (Array.isArray(this.seedBushes)) {
        this.seedBushes.forEach(sb => {
          if (sb && sb.group && typeof worldGroup !== 'undefined' && worldGroup) {
            worldGroup.remove(sb.group);
            _disposeObjSafe(sb.group);
          }
        });
      }
      const sp = ACTIVITY_SPOTS.farm;
      const fx = sp.pos.x, fz = sp.pos.z;
      const fy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(fx, fz) : 0.25;

      const root = new THREE.Group();
      root.position.set(fx, fy, fz);

      // 밭 테두리 나무 울타리 낮음 (보행 막지 않음)
      const railCol = '#78350f';
      const soil = createLowPolyMesh(new THREE.BoxGeometry(9.4, 0.14, 7.0), '#6b4226', 0, 0.05, 0, false);
      const borderN = createLowPolyMesh(new THREE.BoxGeometry(9.7, 0.20, 0.22), railCol, 0, 0.14, -3.55, true);
      const borderS = createLowPolyMesh(new THREE.BoxGeometry(9.7, 0.20, 0.22), railCol, 0, 0.14,  3.55, true);
      const borderW = createLowPolyMesh(new THREE.BoxGeometry(0.22, 0.20, 7.2), railCol, -4.75, 0.14, 0, true);
      const borderE = createLowPolyMesh(new THREE.BoxGeometry(0.22, 0.20, 7.2), railCol,  4.75, 0.14, 0, true);
      root.add(soil, borderN, borderS, borderW, borderE);

      const modelGrp = new THREE.Group();
      root.add(modelGrp);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);

      // 밭 양쪽 씨앗 수풀 2곳
      this.seedBushes = [];
      ACTIVITY_SPOTS.seed_bush.positions.forEach((bp, idx) => {
        const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(bp.x, bp.z) : 0.25;
        const bGrp = new THREE.Group();
        bGrp.position.set(bp.x, by, bp.z);
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const leaf = createLowPolyMesh(new THREE.DodecahedronGeometry(0.48, 0), i % 2 === 0 ? '#15803d' : '#16a34a', Math.cos(ang) * 0.35, 0.36, Math.sin(ang) * 0.35, true);
          bGrp.add(leaf);
        }
        const berry = createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#facc15', 0, 0.65, 0, false);
        const sRing = new THREE.Mesh(
          new THREE.RingGeometry(1.15, 1.50, 20),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
        );
        sRing.rotation.x = -Math.PI * 0.5;
        sRing.position.y = 0.09;
        bGrp.add(berry, sRing);
        if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(bGrp);
        this.seedBushes.push({ group: bGrp, ring: sRing, x: bp.x, z: bp.z, idx });
      });

      if (this.farmLabel) try { this.farmLabel.remove(); } catch (e) {}
      if (this.wellLabel) try { this.wellLabel.remove(); } catch (e) {}
      this.farmLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      this.wellLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      this.farmGroup = root;
      this.farmModelGroup = modelGrp;
      this._farmRenderSig = '';
      this.rebuildFarmVisuals();
    },

    rebuildFarmVisuals() {
      const mGrp = this.farmModelGroup;
      if (!mGrp) return;
      const unlocked = this.isActivityUnlocked('farm');
      const step = this.farm.step || 0;
      const sub = this.farm.subProgress || 0;
      const rockMask = step === 0 ? this._getEffectiveFarmRockMask(this.farm) : 0;
      const vineMask = step === 1 ? this._getEffectiveFarmVineMask(this.farm) : 0;
      const gStart = Number(this.farm.growStartAt) || 0;
      const sig = `${unlocked}|${step}|${sub}|${rockMask}|${vineMask}|${this.farm.cycle}|${gStart}`;
      if (sig === this._farmRenderSig) return;
      this._farmRenderSig = sig;

      while (mGrp.children.length > 0) {
        const ch = mGrp.children[0];
        mGrp.remove(ch);
        _disposeObjSafe(ch);
      }
      this._farmWheatMeshes = [];
      this._farmGrowingStalks = [];
      this._farmRockTargets = [];
      this._farmVineTargets = [];

      // 이랑 3줄 바탕 (물 준 고랑은 촉촉한 짙은 흙으로 표현)
      [-2.0, 0, 2.0].forEach((rz, fi) => {
        let furrowCol = '#78350f';
        if (step === 2) {
          furrowCol = '#451a03';
        } else if (step === 3) {
          furrowCol = (fi < sub) ? '#261206' : '#451a03';
        } else if (step >= 4) {
          furrowCol = '#261206';
        }
        mGrp.add(createLowPolyMesh(new THREE.BoxGeometry(8.2, 0.10, 0.95), furrowCol, 0, 0.14, rz, false));
      });

      if (step === 0) {
        // 1단계: 돌 골라내기 (개별 돌 비트마스크 제거 + 바닥 유도 링)
        const fm = ACTIVITY_SPOTS.farm.pos;
        for (let i = 0; i < FARM_ROCK_POINTS.length; i++) {
          if ((rockMask & (1 << i)) !== 0) continue;
          const [rx, rz] = FARM_ROCK_POINTS[i];
          const geo = (typeof createIrregularFieldstoneGeo === 'function')
            ? createIrregularFieldstoneGeo(0.85, 0.56, 0.72, 200 + i * 17)
            : new THREE.DodecahedronGeometry(0.45, 0);
          const rockMesh = createLowPolyMesh(geo, i % 2 === 0 ? '#94a3b8' : '#78716c', rx, 0.34, rz, true);
          mGrp.add(rockMesh);

          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: unlocked ? 0.45 : 0.0
          });
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.74, 18), ringMat);
          ring.rotation.x = -Math.PI * 0.5;
          ring.position.set(rx, 0.16, rz);
          mGrp.add(ring);

          this._farmRockTargets.push({
            idx: i,
            mesh: rockMesh,
            ring,
            ringMat,
            wx: fm.x + rx,
            wz: fm.z + rz
          });
        }
      } else if (step === 1) {
        // 2단계: 1세기 이스라엘 가시 식물 3종(가시넝쿨·가시버넷·들엉겅퀴) 개별 근접 제거 + 바닥 유도 링
        const fm = ACTIVITY_SPOTS.farm.pos;
        for (let i = 0; i < FARM_VINE_POINTS.length; i++) {
          if ((vineMask & (1 << i)) !== 0) continue;
          const vp = FARM_VINE_POINTS[i];
          let floraMesh;
          if (typeof window.createIsraelThornyFloraMesh === 'function') {
            floraMesh = window.createIsraelThornyFloraMesh(vp.variant, 610 + i * 37, 0.96);
            floraMesh.position.set(vp.x, 0.16, vp.z);
          } else {
            floraMesh = createLowPolyMesh(new THREE.TorusGeometry(0.44, 0.11, 5, 7), i % 2 === 0 ? '#166534' : '#3f6212', vp.x, 0.28, vp.z, false);
            floraMesh.rotation.x = Math.PI * 0.45;
            floraMesh.rotation.z = i * 0.8;
          }
          mGrp.add(floraMesh);

          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: unlocked ? 0.45 : 0.0
          });
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.80, 18), ringMat);
          ring.rotation.x = -Math.PI * 0.5;
          ring.position.set(vp.x, 0.165, vp.z);
          mGrp.add(ring);

          this._farmVineTargets.push({
            idx: i,
            variant: vp.variant,
            name: vp.name,
            particleHex: vp.particleHex,
            mesh: floraMesh,
            ring,
            ringMat,
            wx: fm.x + vp.x,
            wz: fm.z + vp.z
          });
        }
      } else if (step === 2) {
        // 3단계: 공방에서 산 씨앗 심기 진행 표식
        const seededRows = Math.min(3, sub);
        for (let r = 0; r < seededRows; r++) {
          const rz = -2.0 + r * 2.0;
          for (let k = -3; k <= 3; k++) {
            mGrp.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.11, 0), '#fde047', k * 1.1, 0.24, rz, false));
          }
        }
      } else if (step === 3) {
        // 4단계: 우물 물주기 — 물주기 중에는 삼각뿔 새싹 없이 심은 씨앗 + 물 준 고랑 촉촉한 물기만 표시 (3/3 완료 시 5단계 새싹 등장)
        const wateredRows = Math.min(3, sub);
        for (let r = 0; r < 3; r++) {
          const rz = -2.0 + r * 2.0;
          for (let k = -3; k <= 3; k++) {
            mGrp.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.11, 0), '#fde047', k * 1.1, 0.24, rz, false));
          }
          if (r < wateredRows) {
            for (let p = -2; p <= 2; p++) {
              mGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.28, 0.025, 6), '#38bdf8', p * 1.55, 0.205, rz, false));
            }
          }
        }
      } else if (step === 4) {
        // 5단계: 물주기 완료 직후 싱글 게임과 동일한 24그루 로우 폴리 새싹 → 2분간 황금빛 곡식으로 성장!
        [-2.0, 0, 2.0].forEach((rz, fi) => {
          for (let c = 0; c < 8; c++) {
            const sx = -3.5 + c * 1.0 + ((fi % 2) * 0.12 - 0.06);
            const sz = rz + ((c % 2) * 0.10 - 0.05);
            const stalkGrp = new THREE.Group();
            stalkGrp.position.set(sx, 0.18, sz);

            const stemMat = new THREE.MeshPhongMaterial({ color: 0x84cc16, flatShading: true, shininess: 0, specular: 0x000000 });
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 1.05, 5), stemMat);
            stem.position.y = 0.52;

            const leafMat = new THREE.MeshPhongMaterial({ color: 0x4ade80, flatShading: true, shininess: 0, specular: 0x000000 });
            const leafL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 4), leafMat);
            leafL.position.set(-0.14, 0.46, 0);
            leafL.rotation.z = 0.72;
            const leafR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 4), leafMat);
            leafR.position.set(0.14, 0.56, 0.06);
            leafR.rotation.z = -0.68;

            const earMat = new THREE.MeshPhongMaterial({ color: 0xfacc15, flatShading: true, shininess: 0, specular: 0x000000 });
            const ear = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), earMat);
            ear.position.set(0, 1.08, 0);
            ear.scale.set(0.75, 1.85, 0.75);
            ear.visible = false;

            stalkGrp.add(stem, leafL, leafR, ear);
            stalkGrp.scale.set(0.26, 0.20, 0.26);
            mGrp.add(stalkGrp);

            this._farmGrowingStalks.push({
              group: stalkGrp,
              stemMat,
              leafMat,
              ear,
              earMat,
              phase: fi * 1.1 + c * 0.65,
              heightVar: 0.88 + ((fi * 7 + c * 3) % 5) * 0.08
            });
          }
        });
        this.updateFarmGrowthVisuals(0.016, typeof performance !== 'undefined' ? performance.now() : Date.now());
      }
    },

    updateFarmGrowthVisuals(dt, now) {
      if ((this.farm.step || 0) !== 4 || !Array.isArray(this._farmGrowingStalks) || this._farmGrowingStalks.length === 0) {
        return;
      }
      const gInfo = this.getFarmGrowthInfo();
      const g = gInfo.progress;
      const tSec = (now || Date.now()) * 0.001;
      if (!this._farmGrowColors) {
        this._farmGrowColors = {
          colSprout: new THREE.Color('#84cc16'),
          colGreen:  new THREE.Color('#22c55e'),
          colGold:   new THREE.Color('#eab308'),
          colRipe:   new THREE.Color('#facc15')
        };
      }
      const { colSprout, colGreen, colGold, colRipe } = this._farmGrowColors;

      for (let i = 0; i < this._farmGrowingStalks.length; i++) {
        const st = this._farmGrowingStalks[i];
        if (!st || !st.group) continue;
        const sx = 0.26 + g * 0.84;
        const sy = (0.20 + g * 1.12) * (st.heightVar || 1.0);
        st.group.scale.set(sx, sy, sx);

        const swayAmp = 0.04 + g * 0.10;
        st.group.rotation.z = Math.sin(tSec * 2.1 + st.phase) * swayAmp;
        st.group.rotation.x = Math.cos(tSec * 1.7 + st.phase) * swayAmp * 0.6;

        if (g < 0.55) {
          const u = g / 0.55;
          st.stemMat.color.copy(colSprout).lerp(colGreen, u);
          st.leafMat.color.copy(colSprout).lerp(colGreen, u);
          if (st.ear) st.ear.visible = false;
        } else {
          const ripen = Math.min(1, (g - 0.55) / 0.45);
          st.stemMat.color.copy(colGreen).lerp(colGold, ripen);
          st.leafMat.color.copy(colGreen).lerp(colGold, ripen * 0.82);
          if (st.ear) {
            st.ear.visible = true;
            const es = 0.25 + ripen * 0.95;
            st.ear.scale.set(0.75 * es, 1.85 * es, 0.75 * es);
            st.earMat.color.copy(colGreen).lerp(colRipe, ripen);
          }
        }
      }

      if (gInfo.isRipe) {
        const key = `${this.resetEpoch}|${this.farm.cycle || 0}`;
        if (this._farmMatureNotifiedKey !== key) {
          this._farmMatureNotifiedKey = key;
          this.updateAllWorldLabels();
          if (typeof showToast === 'function' && this.active !== false) {
            showToast('🌾✨ 밭의 곡식이 노랗게 무르익었어요! 지금 바로 수확할 수 있어요!');
          }
        }
      }
    },

    _getSheepSleepZzzMaterial() {
      if (this._sheepSleepZzzMat) return this._sheepSleepZzzMat;
      let tex = null;
      if (typeof document !== 'undefined' && typeof THREE !== 'undefined' && typeof THREE.CanvasTexture === 'function') {
        try {
          const cv = document.createElement('canvas');
          cv.width = 128;
          cv.height = 64;
          const ctx = cv.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = 'bold 34px "Jua", "Malgun Gothic", sans-serif';
            ctx.lineWidth = 6;
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.strokeText('Zzz', 64, 34);
            ctx.fillStyle = '#bae6fd';
            ctx.fillText('Zzz', 64, 34);
            tex = new THREE.CanvasTexture(cv);
          }
        } catch (e) {}
      }
      this._sheepSleepZzzMat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      return this._sheepSleepZzzMat;
    },

    _clearPastureWallColliders() {
      if (Array.isArray(this._pastureWallColliders) && typeof colliders !== 'undefined' && Array.isArray(colliders)) {
        this._pastureWallColliders.forEach(c => {
          const idx = colliders.indexOf(c);
          if (idx >= 0) colliders.splice(idx, 1);
        });
      }
      this._pastureWallColliders = [];
    },

    getPastureHerdingRoute() {
      return [
        { x: -50.0, z: 37.5 },
        { x: -50.0, z: 30.4 },
        { x: -49.2, z: 26.8 },
        { x: -46.6, z: 22.0 },
        { x: -47.8, z: 15.2 },
        { x: -56.8, z: 13.0 },
        { x: -68.0, z: 12.0 }
      ];
    },

    _samplePastureRoute(u01) {
      const pts = this.getPastureHerdingRoute();
      const segLens = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
        segLens.push(len);
        total += len;
      }
      const u = Math.max(0, Math.min(1, Number(u01) || 0));
      let dist = u * total;
      for (let i = 0; i < segLens.length; i++) {
        const len = segLens[i] || 0.001;
        if (dist <= len || i === segLens.length - 1) {
          const t = Math.max(0, Math.min(1, dist / len));
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dz = b.z - a.z;
          const dNorm = Math.hypot(dx, dz) || 1;
          return {
            x: a.x + dx * t,
            z: a.z + dz * t,
            dirX: dx / dNorm,
            dirZ: dz / dNorm
          };
        }
        dist -= len;
      }
      const last = pts[pts.length - 1];
      return { x: last.x, z: last.z, dirX: -1, dirZ: 0 };
    },

    getPastureScheduleState() {
      return { mode: 'day', progress: 0.35 };
    },

    getCurrentPastureFocusPos() {
      const sp = ACTIVITY_SPOTS.pasture;
      return sp.hillPos;
    },

    _computeSheepHerdingPose(sh, sched) {
      const sp = ACTIVITY_SPOTS.pasture;
      if (sched.mode === 'day') {
        return { x: sh.hillHomeX, z: sh.hillHomeZ, yaw: sh.phase || 0, inPen: false, walking: false };
      }
      if (sched.mode === 'night') {
        return { x: sh.penHomeX, z: sh.penHomeZ, yaw: sh.phase || 0, inPen: true, walking: false };
      }
      const p = sched.progress;
      if (sched.mode === 'sunset') {
        const uSheep = 1.0 - Math.max(0, Math.min(1, (p - sh.herdLag) / 0.82));
        if (p >= 0.86 + sh.herdLag * 0.45 || uSheep <= 0.02) {
          return { x: sh.penHomeX, z: sh.penHomeZ, yaw: 0, inPen: true, walking: false };
        }
        const pt = this._samplePastureRoute(uSheep);
        const gateTaper = Math.max(0, Math.min(1, (uSheep - 0.10) / 0.24)) * Math.max(0, Math.min(1, (0.94 - uSheep) / 0.16));
        const perpX = -pt.dirZ;
        const perpZ = pt.dirX;
        return {
          x: pt.x + perpX * sh.herdSideOffset * gateTaper,
          z: pt.z + perpZ * sh.herdSideOffset * gateTaper,
          yaw: Math.atan2(-pt.dirX, -pt.dirZ),
          inPen: false,
          walking: true
        };
      }
      // dawn: 양 우리 대문 -> 등반로 -> 십자가 옆 언덕
      const uSheep = Math.max(0, Math.min(1, (p - 0.08 - sh.herdLag) / 0.78));
      if (p < 0.08 + sh.herdLag * 0.4) {
        return { x: sh.penHomeX, z: sh.penHomeZ, yaw: Math.PI, inPen: true, walking: false };
      }
      if (uSheep >= 0.98) {
        return { x: sh.hillHomeX, z: sh.hillHomeZ, yaw: sh.phase || 0, inPen: false, walking: false };
      }
      const pt = this._samplePastureRoute(uSheep);
      const gateTaper = Math.max(0, Math.min(1, (uSheep - 0.10) / 0.24)) * Math.max(0, Math.min(1, (0.94 - uSheep) / 0.16));
      const perpX = -pt.dirZ;
      const perpZ = pt.dirX;
      return {
        x: pt.x + perpX * sh.herdSideOffset * gateTaper,
        z: pt.z + perpZ * sh.herdSideOffset * gateTaper,
        yaw: Math.atan2(pt.dirX, pt.dirZ),
        inPen: false,
        walking: true
      };
    },

    _computeShepherdPose(sched) {
      const sp = ACTIVITY_SPOTS.pasture;
      const p = sched.progress;
      if (sched.mode === 'day') {
        return { x: sp.hillPos.x + 2.8, z: sp.hillPos.z + 2.2, yaw: Math.atan2(-2.8, -2.2), walking: false, phaseMode: 'day' };
      }
      if (sched.mode === 'night') {
        return { x: sp.gatePos.x + 2.35, z: sp.gatePos.z - 0.85, yaw: Math.atan2(-0.4, -1.0), walking: false, phaseMode: 'night' };
      }
      if (sched.mode === 'sunset') {
        const uShep = 1.0 - Math.max(0, Math.min(1, p / 0.76));
        if (uShep <= 0.01) {
          return { x: sp.gatePos.x + 2.35, z: sp.gatePos.z - 0.85, yaw: Math.atan2(-0.4, -1.0), walking: false, phaseMode: 'sunset_guard' };
        }
        const pt = this._samplePastureRoute(uShep);
        return { x: pt.x, z: pt.z, yaw: Math.atan2(-pt.dirX, -pt.dirZ), walking: true, phaseMode: 'sunset' };
      }
      // dawn
      if (p < 0.08) {
        return { x: sp.gatePos.x + 2.35, z: sp.gatePos.z - 0.85, yaw: Math.atan2(-1.0, 0.2), walking: false, phaseMode: 'dawn_open' };
      }
      const uShep = Math.max(0, Math.min(1, (p - 0.08) / 0.80));
      if (uShep >= 0.99) {
        return { x: sp.hillPos.x + 2.8, z: sp.hillPos.z + 2.2, yaw: Math.atan2(-2.8, -2.2), walking: false, phaseMode: 'dawn_arrived' };
      }
      const pt = this._samplePastureRoute(uShep);
      return { x: pt.x, z: pt.z, yaw: Math.atan2(pt.dirX, pt.dirZ), walking: true, phaseMode: 'dawn' };
    },

    _pickShepherdPatrolTarget(spPasture) {
      const hill = (spPasture && spPasture.hillPos) ? spPasture.hillPos : { x: -68.0, z: 12.0 };
      const sheepList = Array.isArray(this.pastureSheep) ? this.pastureSheep : [];
      let bestX = hill.x + 2.8;
      let bestZ = hill.z + 2.2;
      let bestClear = -1;
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 2.6 + Math.random() * 4.0;
        const cx = hill.x + Math.cos(ang) * rad;
        const cz = hill.z + Math.sin(ang) * rad;
        let minDist = 999;
        for (let j = 0; j < sheepList.length; j++) {
          const sh = sheepList[j];
          if (!sh || !sh.mesh) continue;
          const dCur = Math.hypot(cx - sh.mesh.position.x, cz - sh.mesh.position.z);
          const dHome = (typeof sh.hillHomeX === 'number') ? Math.hypot(cx - sh.hillHomeX, cz - sh.hillHomeZ) : 999;
          minDist = Math.min(minDist, dCur, dHome);
        }
        if (minDist > bestClear) {
          bestClear = minDist;
          bestX = cx;
          bestZ = cz;
        }
        if (minDist >= 1.85) break;
      }
      return { x: bestX, z: bestZ };
    },

    buildPastureSite() {
      this._clearPastureWallColliders();
      if (this.pastureGroup && typeof worldGroup !== 'undefined' && worldGroup) {
        worldGroup.remove(this.pastureGroup);
        _disposeObjSafe(this.pastureGroup);
        this.pastureGroup = null;
      }
      if (this.pastureShepherd) {
        if (this.pastureShepherd.label) try { this.pastureShepherd.label.remove(); } catch (e) {}
        if (this.pastureShepherd.mesh && typeof worldGroup !== 'undefined' && worldGroup) {
          worldGroup.remove(this.pastureShepherd.mesh);
          _disposeObjSafe(this.pastureShepherd.mesh);
        }
        this.pastureShepherd = null;
      }
      this.pastureCampfire = null;
      if (Array.isArray(this.pastureSheep)) {
        this.pastureSheep.forEach(sh => {
          if (sh && sh.mesh && typeof worldGroup !== 'undefined' && worldGroup) {
            worldGroup.remove(sh.mesh);
            _disposeObjSafe(sh.mesh);
          }
        });
      }

      const sp = ACTIVITY_SPOTS.pasture;
      const px = sp.penPos.x, pz = sp.penPos.z;
      const py = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(px, pz) : 0.29;
      const hx = sp.hillPos.x, hz = sp.hillPos.z;

      const root = new THREE.Group();
      root.position.set(px, py, pz);

      // (배포본 상시 낮 전용: 밤 원형 돌담 양 우리 및 모닥불 제외 — 언덕 목장 상시 운영)
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);
      this.pastureGroup = root;

      // 3) 턴어라운드 레퍼런스 기반 목자 NPC 스폰
      const sched = this.getPastureScheduleState();
      const shepInit = this._computeShepherdPose(sched);
      const shepY = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(shepInit.x, shepInit.z) : py;
      const shepMesh = (typeof window.createLowPolyPersonMesh === 'function')
        ? window.createLowPolyPersonMesh('shepherd', 0)
        : new THREE.Group();
      shepMesh.position.set(shepInit.x, shepY, shepInit.z);
      shepMesh.rotation.y = shepInit.yaw;
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(shepMesh);
      const shepLbl = (typeof createWorldLabel === 'function') ? createWorldLabel('🧑‍🌾 목자') : null;
      if (shepLbl) shepLbl.style.opacity = '0';
      this.pastureShepherd = {
        mesh: shepMesh,
        label: shepLbl,
        patrolTimer: 2.5,
        patrolTargetX: sp.hillPos.x + 2.8,
        patrolTargetZ: sp.hillPos.z + 2.2,
        patrolState: 'idle',
        idleYaw: shepInit.yaw,
        avoidSide: 1,
        avoidHoldTimer: 0,
        heading: shepInit.yaw,
        phase: 0.3
      };

      // 4) 양 10마리 (젖양 5 · 털양 5) — 낮 언덕 방목 자리 & 밤 양 우리 내 자리 + 일몰/일출 대열 오프셋
      this.pastureSheep = [];
      const sheepSpecs = [
        { careKind: 'milk', hx: -5.2, hz: -3.2, px: -3.4, pz:  2.2, collar: '#38bdf8' },
        { careKind: 'milk', hx: -1.8, hz: -4.4, px: -1.2, pz:  3.0, collar: '#38bdf8' },
        { careKind: 'milk', hx:  2.2, hz: -3.4, px:  1.4, pz:  2.8, collar: '#38bdf8' },
        { careKind: 'milk', hx:  5.0, hz: -0.6, px:  3.5, pz:  1.6, collar: '#38bdf8' },
        { careKind: 'milk', hx:  0.8, hz:  0.8, px:  0.2, pz:  0.4, collar: '#38bdf8' },
        { careKind: 'wool', hx: -5.4, hz:  1.2, px: -3.6, pz: -1.2, collar: '#f43f5e' },
        { careKind: 'wool', hx: -2.4, hz:  3.6, px: -1.5, pz: -2.5, collar: '#f43f5e' },
        { careKind: 'wool', hx:  1.8, hz:  4.2, px:  1.6, pz: -2.4, collar: '#f43f5e' },
        { careKind: 'wool', hx:  4.8, hz:  2.8, px:  3.4, pz: -1.0, collar: '#f43f5e' },
        { careKind: 'wool', hx: -2.2, hz: -0.6, px: -0.8, pz: -0.2, collar: '#f43f5e' }
      ];
      const zzzMat = this._getSheepSleepZzzMaterial();
      sheepSpecs.forEach((ss, idx) => {
        const hillHomeX = hx + ss.hx;
        const hillHomeZ = hz + ss.hz;
        const penHomeX = px + ss.px;
        const penHomeZ = pz + ss.pz;

        const sm = (typeof createLowPolyAnimalMesh === 'function')
          ? createLowPolyAnimalMesh('sheep', 1.05)
          : ((typeof window.createLowPolyAnimalMesh === 'function')
            ? window.createLowPolyAnimalMesh('sheep', 1.05)
            : new THREE.Group());
        const collar = createLowPolyMesh(new THREE.TorusGeometry(0.24, 0.05, 5, 8), ss.collar, 0, 0.78, 0.45, false);
        const sleepMark = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.36), zzzMat);
        sleepMark.position.set(0, 1.35, 0.42);
        sleepMark.visible = false;
        sm.add(collar, sleepMark);

        const sheepEntry = {
          id: `sheep_${idx}`,
          idx,
          careKind: ss.careKind,
          mesh: sm,
          collarMesh: collar,
          sleepMark,
          homeX: hillHomeX,
          homeZ: hillHomeZ,
          hillHomeX,
          hillHomeZ,
          penHomeX,
          penHomeZ,
          herdLag: 0.045 + idx * 0.012,
          herdSideOffset: ((idx % 3) - 1) * 1.18,
          targetX: hillHomeX,
          targetZ: hillHomeZ,
          cooldown: 0,
          cooldownMax: 14.0,
          sleepBlend: 0.0,
          woolFullness: 1.0,
          waitTimer: idx * 0.55,
          phase: idx * 1.15
        };

        const initPose = this._computeSheepHerdingPose(sheepEntry, sched);
        const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(initPose.x, initPose.z) : py;
        sm.position.set(initPose.x, sy, initPose.z);
        sm.rotation.y = initPose.yaw;
        sheepEntry.targetX = initPose.x;
        sheepEntry.targetZ = initPose.z;
        if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(sm);
        if (ss.careKind === 'wool') {
          this._setSheepWoolFullness(sheepEntry, 1.0);
        }
        this.pastureSheep.push(sheepEntry);
      });

      this.pastureGateOpenRatio = sched.mode === 'night' ? 0.0 : 0.78;
      if (root.userData && root.userData.sheepfold && typeof root.userData.sheepfold.setGateOpenRatio === 'function') {
        root.userData.sheepfold.setGateOpenRatio(this.pastureGateOpenRatio);
      }

      if (this.pastureLabel) try { this.pastureLabel.remove(); } catch (e) {}
      this.pastureLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      this._pastureSig = '';
      this._lastPasturePhaseKey = sched.mode;
      this.rebuildPastureVisuals();
    },

    rebuildPastureVisuals() {
      const mOk = this.isActivityUnlocked('milk');
      const wOk = this.isActivityUnlocked('wool');
      const sig = `${mOk}|${wOk}`;
      this._pastureSig = sig;
    },

    buildCustomerNpcs() {
      if (Array.isArray(this.customerNpcs)) {
        this.customerNpcs.forEach(cn => { if (cn && cn.label) try { cn.label.remove(); } catch (e) {} });
      }
      this.customerNpcs = [];
      this._activeShopperIdx = -1;
      this._activeOuterBuyer = null;
      this._nextShopperCooldown = 5.0;
      this._nextShopperCursor = 0;
      this._nextShopCursor = 0;
      this._outerSyncAccum = 0;

      VILLAGER_CUSTOMERS.forEach((sp, i) => {
        const gy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(sp.hx, sp.hz) : 0.25;
        const mesh = (typeof window.createLowPolyPersonMesh === 'function')
          ? window.createLowPolyPersonMesh(sp.preset, sp.idx)
          : new THREE.Group();
        mesh.position.set(sp.hx, gy, sp.hz);
        if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(mesh);
        const lbl = (typeof createWorldLabel === 'function') ? createWorldLabel(`🙂 ${sp.name}`) : null;
        if (lbl) lbl.style.opacity = '0';
        this.customerNpcs.push({
          name: sp.name,
          mesh,
          label: lbl,
          homeX: sp.hx,
          homeZ: sp.hz,
          state: 'strolling',
          targetShopId: null,
          browseTimer: 0,
          hopTimer: 0,
          waitTimer: 1.0 + i * 0.4,
          wanderX: sp.hx,
          wanderZ: sp.hz,
          waypoints: [],
          outerTimer: 0,
          excursionCooldown: 8.0 + i * 3.5,
          outerAnchorX: sp.hx,
          outerAnchorZ: sp.hz,
          laneX: ((i % 2 === 0) ? -1 : 1) * (0.65 + (i % 3) * 0.55),
          heading: 0,
          _stuckTimer: 0,
          phase: i * 1.37
        });
      });
    },

    isInMarketStreetBounds(x, z) {
      return Math.abs(x) <= 4.2 && z >= -26.2 && z <= 16.6;
    },

    getMarketCrowdTargets(totalStock = 0) {
      const s = Math.max(0, Number(totalStock) || 0);
      const fastPace = s >= 10;
      const shopperCooldownMin = fastPace ? 8.0 : 12.0;
      const shopperCooldownMax = fastPace ? 11.0 : 15.0;
      if (s === 0) {
        return { targetOuterVisitors: 1, maxMarketExcursions: 4, shopperCooldownMin, shopperCooldownMax };
      }
      if (s <= 5) {
        return { targetOuterVisitors: 4, maxMarketExcursions: 2, shopperCooldownMin, shopperCooldownMax };
      }
      if (s <= 14) {
        return { targetOuterVisitors: 8, maxMarketExcursions: 0, shopperCooldownMin, shopperCooldownMax };
      }
      return { targetOuterVisitors: 12, maxMarketExcursions: 0, shopperCooldownMin, shopperCooldownMax };
    },

    _pickSafeOuterExcursionSpot(idx, now) {
      const spots = [
        { name: 'north_plaza',    x:   0.0, z: -36.5 },
        { name: 'landmark_tree',  x: -35.0, z: -28.0 },
        { name: 'east_meadow',    x:  24.0, z: -31.0 },
        { name: 'south_plaza',    x:   0.0, z:  31.0 },
        { name: 'west_well_road', x: -25.0, z:  22.0 },
        { name: 'east_rock_road', x:  26.0, z:  22.0 }
      ];
      const pick = spots[(idx + Math.floor((now || 0) * 0.001)) % spots.length] || spots[0];
      if (typeof window.findSafeOpenWorldOutdoorPoint === 'function') {
        const safe = window.findSafeOpenWorldOutdoorPoint(pick.x, pick.z, 1.0);
        return { name: pick.name, x: safe.x, z: safe.z };
      }
      return { name: pick.name, x: pick.x, z: pick.z };
    },

    _buildArchRoute(fromX, fromZ, toX, toZ, direction, laneX = 0) {
      const lx = Math.max(-2.1, Math.min(2.1, Number(laneX) || 0));
      const pts = [];
      if (direction === 'enter') {
        const arch = (fromZ <= -5.0) ? 'north' : 'south';
        if (arch === 'south' && fromZ > 38.0 && Math.abs(fromX) < 34.0) {
          const sideX = fromX < 0 ? -24.5 : 24.5;
          if (fromZ > 56.0) pts.push({ x: sideX, z: 54.0 });
          pts.push({ x: sideX, z: 36.0 }, { x: sideX, z: 25.0 });
        } else if (Math.abs(fromX) > 10.5 && fromZ > -31.5 && fromZ < 21.5) {
          pts.push({
            x: fromX < 0 ? -19.0 : 19.0,
            z: arch === 'north' ? -34.0 : 24.5
          });
        }
        if (arch === 'north') {
          pts.push({ x: lx, z: -32.2 }, { x: lx, z: -27.2 }, { x: lx, z: -24.2 });
        } else {
          pts.push({ x: lx, z: 22.2 }, { x: lx, z: 17.6 }, { x: lx, z: 14.6 });
        }
        pts.push({ x: toX, z: toZ });
        return pts;
      }

      const arch = (toZ <= -5.0) ? 'north' : 'south';
      if (arch === 'north') {
        pts.push({ x: lx, z: -24.2 }, { x: lx, z: -27.2 }, { x: lx, z: -32.2 });
      } else {
        pts.push({ x: lx, z: 14.6 }, { x: lx, z: 17.6 }, { x: lx, z: 22.2 });
      }
      if (arch === 'south' && toZ > 38.0 && Math.abs(toX) < 34.0) {
        const sideX = toX < 0 ? -24.5 : 24.5;
        pts.push({ x: sideX, z: 25.0 }, { x: sideX, z: 36.0 });
        if (toZ > 56.0) pts.push({ x: sideX, z: 54.0 });
      } else if (Math.abs(toX) > 10.5 && toZ > -31.5 && toZ < 21.5) {
        pts.push({
          x: toX < 0 ? -19.0 : 19.0,
          z: arch === 'north' ? -34.0 : 24.5
        });
      }
      pts.push({ x: toX, z: toZ });
      return pts;
    },

    _stepNpcAlongWaypoints(npcOrActor, pos, waypoints, moveSpeed, dt, checkOuterCollision = true) {
      if (!Array.isArray(waypoints) || waypoints.length === 0) {
        return { arrived: true, movedDist: 0, desiredYaw: null };
      }
      while (waypoints.length > 0) {
        const wp = waypoints[0];
        if (Math.hypot(wp.x - pos.x, wp.z - pos.z) <= 0.48) {
          waypoints.shift();
        } else {
          break;
        }
      }
      if (waypoints.length === 0) {
        return { arrived: true, movedDist: 0, desiredYaw: null };
      }
      const target = waypoints[0];
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const step = Math.min(d, moveSpeed * dt);
      let nx = pos.x + (dx / d) * step;
      let nz = pos.z + (dz / d) * step;

      if (
        checkOuterCollision &&
        !this.isInMarketStreetBounds(nx, nz) &&
        !(Math.abs(nx) <= 2.5 && ((nz >= -33.0 && nz <= -23.5) || (nz >= 14.0 && nz <= 23.0))) &&
        typeof window.isMiracleNpcPointClear === 'function'
      ) {
        const clear = window.isMiracleNpcPointClear(nx, nz, 0.42);
        if (!clear) {
          const px = -dz / d;
          const pz = dx / d;
          const tryLeftX = pos.x + (dx / d + px * 0.85) * step;
          const tryLeftZ = pos.z + (dz / d + pz * 0.85) * step;
          const tryRightX = pos.x + (dx / d - px * 0.85) * step;
          const tryRightZ = pos.z + (dz / d - pz * 0.85) * step;
          if (window.isMiracleNpcPointClear(tryLeftX, tryLeftZ, 0.35)) {
            nx = tryLeftX;
            nz = tryLeftZ;
          } else if (window.isMiracleNpcPointClear(tryRightX, tryRightZ, 0.35)) {
            nx = tryRightX;
            nz = tryRightZ;
          } else {
            npcOrActor._stuckTimer = (npcOrActor._stuckTimer || 0) + dt;
            if (npcOrActor._stuckTimer > 1.2) {
              npcOrActor._stuckTimer = 0;
              if (waypoints.length > 1) waypoints.shift();
              else return { arrived: true, movedDist: 0, desiredYaw: Math.atan2(dx, dz) };
            }
          }
        } else {
          npcOrActor._stuckTimer = 0;
        }
      } else {
        npcOrActor._stuckTimer = 0;
      }

      const ny = (typeof getMiracleOpenWorldGroundHeight === 'function')
        ? getMiracleOpenWorldGroundHeight(nx, nz)
        : pos.y;
      const moved = ny >= -0.25;
      if (moved) {
        pos.x = nx;
        pos.z = nz;
      }
      if (waypoints.length > 0 && Math.hypot(waypoints[0].x - pos.x, waypoints[0].z - pos.z) <= 0.48) {
        waypoints.shift();
      }
      return {
        arrived: waypoints.length === 0,
        movedDist: moved ? step : 0,
        desiredYaw: Math.atan2(dx, dz)
      };
    },

    getMarketCrowdSummary() {
      const econ = this.getEconomySummary();
      const stockedShops = SHOPS_ORDER.filter(sid => (econ.stockByShop[sid] || 0) > 0 && this.getBuildProgress(sid).completed);
      const totalStock = stockedShops.reduce((acc, sid) => acc + Math.max(0, Number(econ.stockByShop[sid]) || 0), 0);
      const targets = this.getMarketCrowdTargets(totalStock);

      let marketNpcsInside = 0;
      let marketNpcsOutside = 0;
      (this.customerNpcs || []).forEach(npc => {
        if (!npc || !npc.mesh) return;
        if (this.isInMarketStreetBounds(npc.mesh.position.x, npc.mesh.position.z)) marketNpcsInside++;
        else marketNpcsOutside++;
      });

      let outerVisitorsActive = 0;
      let outerVisitorsInside = 0;
      const actors = Array.isArray(window.miracleWanderingActors) ? window.miracleWanderingActors : [];
      actors.forEach(a => {
        if (!a || a.kind !== 'person' || !a.mesh) return;
        if (a.marketState && a.marketState !== 'home') outerVisitorsActive++;
        if (this.isInMarketStreetBounds(a.mesh.position.x, a.mesh.position.z)) outerVisitorsInside++;
      });

      return {
        totalStock,
        stockedShopCount: stockedShops.length,
        targetOuterVisitors: targets.targetOuterVisitors,
        maxMarketExcursions: targets.maxMarketExcursions,
        shopperCooldownRange: [targets.shopperCooldownMin, targets.shopperCooldownMax],
        marketNpcsInside,
        marketNpcsOutside,
        outerVisitorsActive,
        outerVisitorsInside,
        totalPeopleInMarket: marketNpcsInside + outerVisitorsInside
      };
    },

    syncOuterVisitorAssignments(dt, now) {
      if (!window.isMiracleMultiplayerMode) return;
      const actors = Array.isArray(window.miracleWanderingActors) ? window.miracleWanderingActors : [];
      if (actors.length === 0) return;

      const econ = this.getEconomySummary();
      const stockedShops = SHOPS_ORDER.filter(sid => (econ.stockByShop[sid] || 0) > 0 && this.getBuildProgress(sid).completed);
      const totalStock = stockedShops.reduce((acc, sid) => acc + Math.max(0, Number(econ.stockByShop[sid]) || 0), 0);
      const crowd = this.getMarketCrowdTargets(totalStock);

      const outerHumans = [];
      const activeVisitors = [];
      const idleCandidates = [];

      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (!a || a.kind !== 'person' || !a.mesh) continue;
        outerHumans.push(a);
        if (a.marketRevisitCooldown > 0 && (!a.marketState || a.marketState === 'home')) {
          a.marketRevisitCooldown = Math.max(0, a.marketRevisitCooldown - dt);
        }
        if (a.marketState && a.marketState !== 'home') {
          activeVisitors.push(a);
        } else if ((a.marketRevisitCooldown || 0) <= 0 || totalStock >= 6) {
          idleCandidates.push(a);
        }
      }

      if (activeVisitors.length < crowd.targetOuterVisitors && idleCandidates.length > 0) {
        idleCandidates.sort((a, b) => {
          const da = Math.hypot(a.mesh.position.x, a.mesh.position.z + 5.0);
          const db = Math.hypot(b.mesh.position.x, b.mesh.position.z + 5.0);
          return da - db;
        });
        const need = Math.min(idleCandidates.length, crowd.targetOuterVisitors - activeVisitors.length);
        for (let k = 0; k < need; k++) {
          const a = idleCandidates[k];
          let chosenShopId = null;
          let destX = (Math.random() - 0.5) * 4.4;
          let destZ = -22.0 + Math.random() * 34.0;
          if (stockedShops.length > 0) {
            chosenShopId = stockedShops[(k + Math.floor((now || 0) * 0.001)) % stockedShops.length];
            const sp = PROJECTS[chosenShopId];
            if (sp && sp.pos) {
              destX = (sp.pos.x > 0 ? 2.45 : -2.45) + (Math.random() - 0.5) * 0.65;
              destZ = Math.max(-23.5, Math.min(14.0, sp.pos.z + (Math.random() - 0.5) * 3.8));
            }
          }
          a.marketState = 'to_market';
          a.marketTargetShopId = chosenShopId;
          a.marketStayTimer = (totalStock >= 15 ? 48.0 : (totalStock >= 6 ? 34.0 : 20.0)) + Math.random() * 20.0;
          a.marketWanderX = destX;
          a.marketWanderZ = destZ;
          a.marketWaitTimer = 0.6 + Math.random() * 1.4;
          a.isActiveBuyer = false;
          a._stuckTimer = 0;
          a.marketWaypoints = this._buildArchRoute(a.mesh.position.x, a.mesh.position.z, destX, destZ, 'enter', a.marketLaneX);
        }
      } else if (activeVisitors.length > crowd.targetOuterVisitors) {
        let excess = activeVisitors.length - crowd.targetOuterVisitors;
        for (let k = 0; k < activeVisitors.length && excess > 0; k++) {
          const a = activeVisitors[k];
          if (a.marketState === 'in_market' && !a.isActiveBuyer) {
            a.marketStayTimer = Math.min(a.marketStayTimer || 0, 1.5);
            excess--;
          }
        }
      }
    },

    updateOuterHumanMarketAI(actor, dt, now, stopNearPlayerDist = 3.2) {
      const m = actor && actor.mesh;
      if (!m) return;

      const u = m.userData || {};
      const curX = m.position.x;
      const curZ = m.position.z;
      const hasPlayer = (typeof playerPos !== 'undefined' && playerPos);
      const dToPlayer = hasPlayer ? Math.hypot(playerPos.x - curX, playerPos.z - curZ) : 999;
      const shouldAnimateLimbs = dToPlayer <= 38.0;

      if (actor.marketHopTimer > 0) actor.marketHopTimer = Math.max(0, actor.marketHopTimer - dt);

      const nf = 0;
      const lampLit = Boolean(actor.oilLamp && nf > 0.15);
      if (actor.oilLamp) {
        actor.oilLamp.group.visible = lampLit;
        if (lampLit) actor.oilLamp.setLit(true, now, actor.phase || 0);
      }

      if (actor.manageWalkLabel && actor.label && typeof updateWorldLabelPos === 'function' && hasPlayer) {
        const dy = Math.abs(playerPos.y - m.position.y);
        if (dToPlayer < 5.0 && dy < 2.8) {
          updateWorldLabelPos(actor.label, new THREE.Vector3(curX, m.position.y + 2.25, curZ), true);
        } else if (actor.label.style.opacity !== '0') {
          actor.label.style.opacity = '0';
        }
      }

      const gyBase = (typeof getMiracleOpenWorldGroundHeight === 'function')
        ? getMiracleOpenWorldGroundHeight(curX, curZ)
        : m.position.y;
      const hopOffset = actor.marketHopTimer > 0 ? Math.abs(Math.sin(actor.marketHopTimer * Math.PI * 3.0)) * 0.35 : 0;

      if (actor.marketState === 'to_market') {
        const spd = Math.max(2.05, actor.speed || 1.9);
        const res = this._stepNpcAlongWaypoints(actor, m.position, actor.marketWaypoints, spd, dt, true);
        if (res.desiredYaw !== null) {
          actor.heading = (typeof lerpAngle === 'function') ? lerpAngle(actor.heading || res.desiredYaw, res.desiredYaw, dt * 8.5) : res.desiredYaw;
          m.rotation.y = actor.heading;
        }
        m.position.y = ((typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(m.position.x, m.position.z) : gyBase) + hopOffset;
        if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, {
            speed: res.arrived ? 0 : spd,
            isMoving: !res.arrived,
            strideFactor: 1.55,
            rArmX: lampLit ? (-0.76 + Math.sin(now * 0.012 + (actor.phase || 0)) * 0.08) : undefined
          }, dt);
        }
        if (res.arrived) {
          actor.marketState = 'in_market';
          actor.marketWaitTimer = 0.8 + Math.random() * 1.4;
        }
        return;
      }

      if (actor.marketState === 'browsing_shop' && actor.marketTargetShopId && PROJECTS[actor.marketTargetShopId]) {
        const sp = PROJECTS[actor.marketTargetShopId].pos;
        m.rotation.y = Math.atan2(sp.x - curX, sp.z - curZ);
        m.position.y = gyBase + hopOffset;
        actor.marketBrowseTimer -= dt;
        if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, {
            speed: 0, isMoving: false, rArmX: lampLit ? -0.76 : undefined
          }, dt);
        }
        if (actor.marketBrowseTimer <= 0) {
          const saleRes = this.processNpcShopPurchase(actor.marketTargetShopId, actor.name);
          if (saleRes && saleRes.sold) actor.marketHopTimer = 0.65;
          actor.isActiveBuyer = false;
          if (this._activeOuterBuyer === actor) this._activeOuterBuyer = null;
          actor.marketState = 'in_market';
          actor.marketStayTimer = Math.min(actor.marketStayTimer || 12.0, 12.0);
          const econNow = this.getEconomySummary();
          const stockedNow = SHOPS_ORDER.filter(sid => (econNow.stockByShop[sid] || 0) > 0 && this.getBuildProgress(sid).completed);
          const totalNow = stockedNow.reduce((acc, sid) => acc + Math.max(0, Number(econNow.stockByShop[sid]) || 0), 0);
          const targets = this.getMarketCrowdTargets(totalNow);
          this._nextShopperCooldown = targets.shopperCooldownMin + Math.random() * (targets.shopperCooldownMax - targets.shopperCooldownMin);
        }
        return;
      }

      if (actor.marketState === 'returning_home') {
        const spd = Math.max(1.9, actor.speed || 1.85);
        const res = this._stepNpcAlongWaypoints(actor, m.position, actor.marketWaypoints, spd, dt, true);
        if (res.desiredYaw !== null) {
          actor.heading = (typeof lerpAngle === 'function') ? lerpAngle(actor.heading || res.desiredYaw, res.desiredYaw, dt * 8.5) : res.desiredYaw;
          m.rotation.y = actor.heading;
        }
        m.position.y = ((typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(m.position.x, m.position.z) : gyBase) + hopOffset;
        if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, {
            speed: res.arrived ? 0 : spd,
            isMoving: !res.arrived,
            strideFactor: 1.55,
            rArmX: lampLit ? (-0.76 + Math.sin(now * 0.012 + (actor.phase || 0)) * 0.08) : undefined
          }, dt);
        }
        if (res.arrived) {
          actor.marketState = 'home';
          actor.isActiveBuyer = false;
          if (this._activeOuterBuyer === actor) this._activeOuterBuyer = null;
          actor.targetX = actor.homeX;
          actor.targetZ = actor.homeZ;
          actor.waitTimer = 1.2 + Math.random() * 1.4;
          actor.marketRevisitCooldown = 14.0 + Math.random() * 14.0;
        }
        return;
      }

      // 'in_market': active shopper goes up to counter; casual visitors browse around stocked shops/alley
      actor.marketStayTimer -= dt;
      if (actor.isActiveBuyer && actor.marketTargetShopId && PROJECTS[actor.marketTargetShopId]) {
        const sp = PROJECTS[actor.marketTargetShopId];
        const tgtX = sp.pos.x > 0 ? 3.3 : -3.3;
        const tgtZ = sp.pos.z;
        const dx = tgtX - curX;
        const dz = tgtZ - curZ;
        const d = Math.hypot(dx, dz);
        if (d > 0.44) {
          const moveSpd = 2.05;
          m.position.x += (dx / d) * Math.min(d, moveSpd * dt);
          m.position.z += (dz / d) * Math.min(d, moveSpd * dt);
          actor.heading = Math.atan2(dx, dz);
          m.rotation.y = actor.heading;
          m.position.y = ((typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(m.position.x, m.position.z) : gyBase) + hopOffset;
          if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(m, {
              speed: moveSpd, isMoving: true, strideFactor: 1.45,
              rArmX: lampLit ? (-0.76 + Math.sin(now * 0.012 + (actor.phase || 0)) * 0.08) : undefined
            }, dt);
          }
        } else {
          actor.marketState = 'browsing_shop';
          actor.marketBrowseTimer = 3.2;
          m.position.y = gyBase + hopOffset;
        }
        return;
      }

      if (actor.marketStayTimer <= 0 && !actor.isActiveBuyer) {
        actor.marketState = 'returning_home';
        actor._stuckTimer = 0;
        actor.marketWaypoints = this._buildArchRoute(curX, curZ, actor.homeX, actor.homeZ, 'exit', actor.marketLaneX);
        m.position.y = gyBase + hopOffset;
        return;
      }

      if (dToPlayer < stopNearPlayerDist) {
        actor.heading = (typeof lerpAngle === 'function')
          ? lerpAngle(actor.heading || 0, Math.atan2(playerPos.x - curX, playerPos.z - curZ), dt * 8.0)
          : Math.atan2(playerPos.x - curX, playerPos.z - curZ);
        m.rotation.y = actor.heading;
        m.position.y = gyBase + hopOffset;
        if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, { speed: 0, isMoving: false, rArmX: lampLit ? -0.76 : undefined }, dt);
        }
        return;
      }

      actor.marketWaitTimer -= dt;
      if (actor.marketWaitTimer <= 0) {
        actor.marketWaitTimer = 2.6 + Math.random() * 2.8;
        const shopRef = (actor.marketTargetShopId && PROJECTS[actor.marketTargetShopId]) ? PROJECTS[actor.marketTargetShopId].pos : null;
        if (shopRef) {
          actor.marketWanderX = Math.max(-2.8, Math.min(2.8, (shopRef.x > 0 ? 2.1 : -2.1) + (Math.random() - 0.5) * 1.4));
          actor.marketWanderZ = Math.max(-24.5, Math.min(14.5, shopRef.z + (Math.random() - 0.5) * 5.0));
        } else {
          actor.marketWanderX = (Math.random() - 0.5) * 4.8;
          actor.marketWanderZ = -24.0 + Math.random() * 38.0;
        }
      }

      const dx = actor.marketWanderX - curX;
      const dz = actor.marketWanderZ - curZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.42) {
        const walkSpd = 1.2;
        m.position.x = Math.max(-3.3, Math.min(3.3, curX + (dx / d) * Math.min(d, walkSpd * dt)));
        m.position.z = Math.max(-25.2, Math.min(15.2, curZ + (dz / d) * Math.min(d, walkSpd * dt)));
        actor.heading = Math.atan2(dx, dz);
        m.rotation.y = actor.heading;
        if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(m, {
            speed: walkSpd, isMoving: true, strideFactor: 1.4,
            rArmX: lampLit ? (-0.76 + Math.sin(now * 0.012 + (actor.phase || 0)) * 0.08) : undefined
          }, dt);
        }
      } else {
        if (actor.marketTargetShopId && PROJECTS[actor.marketTargetShopId]) {
          const spPos = PROJECTS[actor.marketTargetShopId].pos;
          m.rotation.y = Math.atan2(spPos.x - curX, spPos.z - curZ);
        }
        if (shouldAnimateLimbs) {
          if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(m, { speed: 0, isMoving: false, rArmX: lampLit ? -0.76 : undefined }, dt);
          }
          if (u.headGroup) u.headGroup.rotation.y = Math.sin(now * 0.003 + (actor.phase || 0)) * 0.25;
        }
      }
      m.position.y = ((typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(m.position.x, m.position.z) : gyBase) + hopOffset;
    },

    updateCustomerNpcs(dt, now) {
      if (!Array.isArray(this.customerNpcs) || this.customerNpcs.length === 0) return;
      const econ = this.getEconomySummary();
      const stockedShops = SHOPS_ORDER.filter(sid => (econ.stockByShop[sid] || 0) > 0 && this.getBuildProgress(sid).completed);
      const totalStock = stockedShops.reduce((acc, sid) => acc + Math.max(0, Number(econ.stockByShop[sid]) || 0), 0);
      const crowd = this.getMarketCrowdTargets(totalStock);

      // 외곽 사람 NPC의 상점 거리 방문 배정 동기화 (약 0.35초 주기, 프레임당 O(1))
      this._outerSyncAccum = (this._outerSyncAccum || 0) + dt;
      if (this._outerSyncAccum >= 0.35) {
        const syncDt = this._outerSyncAccum;
        this._outerSyncAccum = 0;
        this.syncOuterVisitorAssignments(syncDt, now);
      }

      // 1) 전역 순차 방문 스케줄러 (상점 거리 내 주민 + 입장한 외곽 방문객 모두 후보로 순환)
      if (this._activeShopperIdx < 0 && !this._activeOuterBuyer) {
        if (stockedShops.length > 0) {
          this._nextShopperCooldown -= dt;
          if (this._nextShopperCooldown <= 0) {
            const candidates = [];
            this.customerNpcs.forEach((cn, ci) => {
              if (cn && cn.mesh && cn.state === 'strolling') {
                candidates.push({ kind: 'customer', idx: ci, actor: cn });
              }
            });
            const actors = Array.isArray(window.miracleWanderingActors) ? window.miracleWanderingActors : [];
            for (let ai = 0; ai < actors.length; ai++) {
              const a = actors[ai];
              if (a && a.kind === 'person' && a.mesh && a.marketState === 'in_market' && !a.isActiveBuyer) {
                candidates.push({ kind: 'outer', actor: a });
              }
            }
            if (candidates.length > 0) {
              const picked = candidates[this._nextShopperCursor % candidates.length];
              this._nextShopperCursor = (this._nextShopperCursor + 1) % Math.max(1, candidates.length);
              const shopId = stockedShops[this._nextShopCursor % stockedShops.length];
              this._nextShopCursor = (this._nextShopCursor + 1) % stockedShops.length;
              if (picked.kind === 'customer') {
                picked.actor.state = 'walking_to_shop';
                picked.actor.targetShopId = shopId;
                picked.actor.browseTimer = 0;
                this._activeShopperIdx = picked.idx;
              } else {
                picked.actor.isActiveBuyer = true;
                picked.actor.marketTargetShopId = shopId;
                picked.actor.marketBrowseTimer = 0;
                picked.actor.marketStayTimer = Math.max(picked.actor.marketStayTimer || 0, 14.0);
                this._activeOuterBuyer = picked.actor;
              }
            } else {
              this._nextShopperCooldown = 2.0;
            }
          }
        } else {
          this._nextShopperCooldown = Math.max(this._nextShopperCooldown, 3.0);
        }
      } else if (this._activeShopperIdx >= 0) {
        const activeNpc = this.customerNpcs[this._activeShopperIdx];
        if (!activeNpc || !activeNpc.targetShopId || (econ.stockByShop[activeNpc.targetShopId] || 0) <= 0) {
          if (activeNpc) {
            activeNpc.state = 'strolling';
            activeNpc.targetShopId = null;
          }
          this._activeShopperIdx = -1;
          this._nextShopperCooldown = 4.0;
        }
      } else if (this._activeOuterBuyer) {
        const ob = this._activeOuterBuyer;
        if (
          !ob.marketTargetShopId ||
          (ob.marketState !== 'in_market' && ob.marketState !== 'browsing_shop') ||
          (econ.stockByShop[ob.marketTargetShopId] || 0) <= 0
        ) {
          ob.isActiveBuyer = false;
          this._activeOuterBuyer = null;
          this._nextShopperCooldown = 4.0;
        }
      }

      let currentExcursionCount = 0;
      for (let i = 0; i < this.customerNpcs.length; i++) {
        const st = this.customerNpcs[i] && this.customerNpcs[i].state;
        if (st === 'excursion_out' || st === 'outer_stroll' || st === 'excursion_return') {
          currentExcursionCount++;
        }
      }

      const hasPlayer = (typeof playerPos !== 'undefined' && playerPos);

      // 2) 각 1세기 주민 이동 · 상점 구경 · 구매 확정 · 골목/외곽 왕복 산책 애니메이션
      this.customerNpcs.forEach((npc, idx) => {
        if (!npc || !npc.mesh) return;
        const curX = npc.mesh.position.x;
        const curZ = npc.mesh.position.z;
        const gyBase = (typeof getMiracleOpenWorldGroundHeight === 'function')
          ? getMiracleOpenWorldGroundHeight(curX, curZ)
          : 0.25;
        const pDist = hasPlayer ? Math.hypot(playerPos.x - curX, playerPos.z - curZ) : 999;
        const shouldAnimateLimbs = pDist <= 38.0;

        if (npc.hopTimer > 0) npc.hopTimer = Math.max(0, npc.hopTimer - dt);

        if (npc.state === 'excursion_out') {
          const res = this._stepNpcAlongWaypoints(npc, npc.mesh.position, npc.waypoints, 1.65, dt, true);
          if (res.desiredYaw !== null) npc.mesh.rotation.y = res.desiredYaw;
          if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(npc.mesh, {
              speed: res.arrived ? 0 : 1.65, isMoving: !res.arrived, strideFactor: 1.45, legAmp: 0.58, armAmp: 0.50
            }, dt);
          }
          if (res.arrived) {
            npc.state = 'outer_stroll';
            npc.outerTimer = 16.0 + Math.random() * 14.0;
            npc.waitTimer = 0.5;
            npc.wanderX = npc.outerAnchorX;
            npc.wanderZ = npc.outerAnchorZ;
          }
        } else if (npc.state === 'outer_stroll') {
          npc.outerTimer -= dt;
          if (currentExcursionCount > crowd.maxMarketExcursions) {
            npc.outerTimer = Math.min(npc.outerTimer, 1.2);
          }
          if (npc.outerTimer <= 0) {
            npc.state = 'excursion_return';
            npc._stuckTimer = 0;
            npc.waypoints = this._buildArchRoute(curX, curZ, npc.homeX, npc.homeZ, 'enter', npc.laneX);
          } else {
            npc.waitTimer -= dt;
            if (npc.waitTimer <= 0) {
              npc.waitTimer = 2.8 + Math.random() * 2.6;
              const ang = Math.random() * Math.PI * 2;
              const rad = 1.5 + Math.random() * 3.0;
              const candX = npc.outerAnchorX + Math.cos(ang) * rad;
              const candZ = npc.outerAnchorZ + Math.sin(ang) * rad;
              if (typeof window.isMiracleNpcPointClear !== 'function' || window.isMiracleNpcPointClear(candX, candZ, 0.55)) {
                npc.wanderX = candX;
                npc.wanderZ = candZ;
              }
            }
            const dx = npc.wanderX - curX;
            const dz = npc.wanderZ - curZ;
            const d = Math.hypot(dx, dz);
            if (d > 0.42) {
              const spd = 1.15;
              const nx = curX + (dx / d) * Math.min(d, spd * dt);
              const nz = curZ + (dz / d) * Math.min(d, spd * dt);
              const clear = (typeof window.isMiracleNpcPointClear !== 'function') || window.isMiracleNpcPointClear(nx, nz, 0.45);
              if (clear) {
                npc.mesh.position.x = nx;
                npc.mesh.position.z = nz;
                npc.mesh.rotation.y = Math.atan2(dx, dz);
                if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
                  window.applyMiracleNpcLimbAnimation(npc.mesh, { speed: spd, isMoving: true, strideFactor: 1.4, legAmp: 0.58, armAmp: 0.50 }, dt);
                }
              } else {
                npc.waitTimer = 0;
                if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
                  window.applyMiracleNpcLimbAnimation(npc.mesh, { speed: 0, isMoving: false, strideFactor: 1.4, legAmp: 0.58, armAmp: 0.50 }, dt);
                }
              }
            } else if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(npc.mesh, { speed: 0, isMoving: false, strideFactor: 1.4, legAmp: 0.58, armAmp: 0.50 }, dt);
            }
          }
        } else if (npc.state === 'excursion_return') {
          const res = this._stepNpcAlongWaypoints(npc, npc.mesh.position, npc.waypoints, 1.85, dt, true);
          if (res.desiredYaw !== null) npc.mesh.rotation.y = res.desiredYaw;
          if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
            window.applyMiracleNpcLimbAnimation(npc.mesh, {
              speed: res.arrived ? 0 : 1.85, isMoving: !res.arrived, strideFactor: 1.45, legAmp: 0.58, armAmp: 0.50
            }, dt);
          }
          if (res.arrived) {
            npc.state = 'strolling';
            npc.excursionCooldown = 18.0 + Math.random() * 14.0;
            npc.waitTimer = 1.2 + Math.random() * 1.8;
          }
        } else {
          let tgtX = npc.homeX;
          let tgtZ = npc.homeZ;
          let moveSpeed = 1.05;
          let shouldMove = false;

          if (npc.state === 'walking_to_shop' && npc.targetShopId && PROJECTS[npc.targetShopId]) {
            const sp = PROJECTS[npc.targetShopId];
            tgtX = sp.pos.x > 0 ? 3.4 : -3.4;
            tgtZ = sp.pos.z;
            moveSpeed = 2.05;
            shouldMove = true;
          } else if (npc.state === 'browsing' && npc.targetShopId && PROJECTS[npc.targetShopId]) {
            const sp = PROJECTS[npc.targetShopId].pos;
            npc.mesh.rotation.y = Math.atan2(sp.x - curX, sp.z - curZ);
            npc.browseTimer -= dt;
            if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
              window.applyMiracleNpcLimbAnimation(npc.mesh, { speed: 0, isMoving: false, strideFactor: 1.4, legAmp: 0.58, armAmp: 0.50 }, dt);
            }
            if (npc.browseTimer <= 0) {
              const saleRes = this.processNpcShopPurchase(npc.targetShopId, npc.name);
              if (saleRes && saleRes.sold) npc.hopTimer = 0.65;
              npc.state = 'leaving';
              npc.targetShopId = null;
              this._activeShopperIdx = -1;
              this._nextShopperCooldown = crowd.shopperCooldownMin + Math.random() * (crowd.shopperCooldownMax - crowd.shopperCooldownMin);
            }
          } else if (npc.state === 'leaving') {
            tgtX = npc.homeX;
            tgtZ = npc.homeZ;
            moveSpeed = 1.65;
            shouldMove = true;
          } else {
            // 'strolling': 재고/정원에 따라 주기적으로 아치문을 넘어 외곽 마을 광장 산책 시작
            npc.excursionCooldown -= dt;
            if (npc.excursionCooldown <= 0) {
              if (currentExcursionCount < crowd.maxMarketExcursions) {
                const spot = this._pickSafeOuterExcursionSpot(idx, now);
                npc.outerAnchorX = spot.x;
                npc.outerAnchorZ = spot.z;
                npc.waypoints = this._buildArchRoute(curX, curZ, spot.x, spot.z, 'exit', npc.laneX);
                npc.state = 'excursion_out';
                npc._stuckTimer = 0;
                currentExcursionCount++;
              } else {
                npc.excursionCooldown = 6.0 + Math.random() * 5.0;
              }
            }
            if (npc.state === 'strolling') {
              npc.waitTimer -= dt;
              if (npc.waitTimer <= 0) {
                npc.waitTimer = 3.2 + Math.random() * 3.0;
                npc.wanderX = Math.max(-2.7, Math.min(2.7, npc.homeX + (Math.random() - 0.5) * 2.2));
                npc.wanderZ = Math.max(-25.0, Math.min(15.0, npc.homeZ + (Math.random() - 0.5) * 4.5));
              }
              tgtX = npc.wanderX;
              tgtZ = npc.wanderZ;
              moveSpeed = 1.05;
              shouldMove = true;
            }
          }

          if (shouldMove) {
            const dx = tgtX - curX;
            const dz = tgtZ - curZ;
            const d = Math.hypot(dx, dz);
            if (d > 0.42) {
              npc.mesh.position.x += (dx / d) * Math.min(d, moveSpeed * dt);
              npc.mesh.position.z += (dz / d) * Math.min(d, moveSpeed * dt);
              npc.mesh.rotation.y = Math.atan2(dx, dz);
              if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
                window.applyMiracleNpcLimbAnimation(npc.mesh, { speed: moveSpeed, isMoving: true, strideFactor: 1.4, legAmp: 0.58, armAmp: 0.50 }, dt);
              }
            } else {
              if (npc.state === 'walking_to_shop') {
                npc.state = 'browsing';
                npc.browseTimer = 3.2;
              } else if (npc.state === 'leaving') {
                npc.state = 'strolling';
              }
              if (shouldAnimateLimbs && typeof window.applyMiracleNpcLimbAnimation === 'function') {
                window.applyMiracleNpcLimbAnimation(npc.mesh, { speed: 0, isMoving: false, strideFactor: 1.4, legAmp: 0.58, armAmp: 0.50 }, dt);
              }
            }
          }
        }

        const hopOffset = npc.hopTimer > 0 ? Math.abs(Math.sin(npc.hopTimer * Math.PI * 3.0)) * 0.35 : 0;
        const postGy = (typeof getMiracleOpenWorldGroundHeight === 'function')
          ? getMiracleOpenWorldGroundHeight(npc.mesh.position.x, npc.mesh.position.z)
          : gyBase;
        npc.mesh.position.y = postGy + hopOffset;

        if (npc.label && typeof updateWorldLabelPos === 'function' && hasPlayer) {
          const curPDist = Math.hypot(playerPos.x - npc.mesh.position.x, playerPos.z - npc.mesh.position.z);
          const dy = Math.abs(playerPos.y - npc.mesh.position.y);
          if (curPDist < 5.0 && dy < 2.8) {
            updateWorldLabelPos(npc.label, new THREE.Vector3(npc.mesh.position.x, npc.mesh.position.y + 2.25, npc.mesh.position.z), true);
          } else if (npc.label.style.opacity !== '0') {
            npc.label.style.opacity = '0';
          }
        }
      });
    },

    buildDorcasSite() {
      const dp = ACTIVITY_SPOTS.dorcas.pos;
      const dx = dp.x;
      const dz = dp.z;
      const dy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(dx, dz) : 0.25;
      const boxGrp = new THREE.Group();
      boxGrp.position.set(dx, dy, dz);
      if (typeof window.createTempleOfferingBoxMesh === 'function') {
        const dorcasVessel = window.createTempleOfferingBoxMesh({ scale: 0.92, seed: 752, variant: 'dorcas' });
        boxGrp.add(dorcasVessel);
        boxGrp.userData.offeringBoxStyle = 'shofar_bronze_v1';
      } else {
        const ped = createLowPolyMesh(new THREE.BoxGeometry(1.15, 0.78, 0.90), '#f3e8ff', 0, 0.39, 0, true);
        const chest = createLowPolyMesh(new THREE.BoxGeometry(0.84, 0.48, 0.62), '#be185d', 0, 1.02, 0, true);
        const trim = createLowPolyMesh(new THREE.BoxGeometry(0.90, 0.12, 0.68), '#fbcfe8', 0, 1.24, 0, false);
        const emblem = createLowPolyMesh(new THREE.BoxGeometry(0.28, 0.28, 0.10), '#facc15', 0, 1.05, 0.32, false);
        boxGrp.add(ped, chest, trim, emblem);
      }
      const oRing = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.65, 24),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      oRing.rotation.x = -Math.PI * 0.5;
      oRing.position.y = 0.08;
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: 0xf472b6 })
      );
      beacon.position.y = 2.15;
      boxGrp.add(oRing, beacon);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(boxGrp);
      if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
        colliders.push({ minX: dx - 0.65, maxX: dx + 0.65, minZ: dz - 0.55, maxZ: dz + 0.55 });
      }

      if (this.dorcasLabel) try { this.dorcasLabel.remove(); } catch (e) {}
      this.dorcasLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      this.dorcasBoxGroup = boxGrp;
      this.dorcasBeacon = beacon;
      this.dorcasOfferRing = oRing;
      this.syncDorcasPatientVisuals();
    },

    syncDorcasPatientVisuals() {
      if (this.dorcasCutscene && this.dorcasCutscene.active) return;
      const econ = this.getEconomySummary();
      const healed = (econ.dorcasStatus === 'healed');
      if (this.dorcasBeacon && this.dorcasBeacon.material && this.dorcasBeacon.material.color) {
        this.dorcasBeacon.material.color.set(healed ? 0x34d399 : 0xf472b6);
      }
      if (this.dorcasOfferRing && this.dorcasOfferRing.material) {
        if (this.dorcasOfferRing.material.color) this.dorcasOfferRing.material.color.set(healed ? 0x34d399 : 0xf472b6);
        this.dorcasOfferRing.material.opacity = healed ? 0.38 : 0.85;
      }
      const inn = (typeof window !== 'undefined') ? window.miracleJerichoInnInfo : null;
      if (!inn || !inn.patientWrap) return;
      if (healed) {
        inn.patientWrap.visible = false;
        return;
      }
      const bl = inn.bedLocalPos || { x: 1.75, y: 0.78, z: -1.25 };
      inn.patientWrap.visible = true;
      inn.patientWrap.position.set(bl.x, bl.y, bl.z);
      inn.patientWrap.rotation.set(0, -Math.PI * 0.5, 0);
      inn.patientWrap.scale.set(1, 1, 1);
      if (inn.patient) {
        inn.patient.rotation.set(-Math.PI * 0.5, 0, 0);
        inn.patient.position.set(0, 0.12, 0.90);
        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(inn.patient, { speed: 0, isMoving: false, strideFactor: 1, legAmp: 0, armAmp: 0 }, 0.016);
        }
      }
      if (inn.bandage) inn.bandage.visible = true;
    },

    _ensureDorcasUiBanners() {
      let cBanner = document.getElementById('mp-dorcas-cutscene-banner');
      if (!cBanner && document.body) {
        cBanner = document.createElement('div');
        cBanner.id = 'mp-dorcas-cutscene-banner';
        cBanner.style.zIndex = '148';
        cBanner.className = 'hidden pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 w-[min(92vw,540px)] rounded-2xl bg-slate-950/90 border-2 border-pink-300 text-white px-4 py-3 shadow-2xl flex items-center justify-between gap-3';
        cBanner.innerHTML = `
          <div class="min-w-0">
            <div class="font-jua text-xs sm:text-sm text-pink-200">💝 도르가 사랑 헌금 900 달란트 달성!</div>
            <div id="mp-dorcas-cutscene-sub" class="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">다친 이웃이 건강을 되찾아 자리에서 일어나고 있어요!</div>
          </div>
          <button type="button" onclick="window.MiracleMpVillage.finishDorcasHealingCutscene()"
                  class="mc-btn px-3 py-1.5 rounded-xl bg-pink-300 hover:bg-pink-200 text-slate-950 font-jua text-xs shrink-0">건너뛰기 →</button>
        `;
        document.body.appendChild(cBanner);
      }
      let hBanner = document.getElementById('mp-dorcas-help-banner');
      if (!hBanner && document.body) {
        hBanner = document.createElement('div');
        hBanner.id = 'mp-dorcas-help-banner';
        hBanner.style.zIndex = '139';
        hBanner.className = 'hidden pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 w-[min(92vw,520px)] rounded-2xl bg-gradient-to-r from-rose-600/95 via-pink-600/95 to-amber-500/95 border-2 border-yellow-200 text-white px-4 py-2.5 shadow-2xl flex items-center justify-between gap-2.5';
        hBanner.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-2xl shrink-0">🚑</span>
            <div class="min-w-0">
              <div class="font-jua text-sm sm:text-base text-yellow-100 leading-tight">다친 사람이 있어요. 도와주세요!</div>
              <div class="text-[11px] font-bold text-white/95 truncate">여리고 여관에서 도르가 헌금(0 / 900 달란트)이 시작되었어요!</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="window.MiracleMpVillage.locateBuilding('dorcas'); document.getElementById('mp-dorcas-help-banner').classList.add('hidden');"
                    class="mc-btn px-2.5 py-1 rounded-xl bg-yellow-300 hover:bg-yellow-200 text-slate-950 font-jua text-xs">📍 이동</button>
            <button type="button" onclick="document.getElementById('mp-dorcas-help-banner').classList.add('hidden')"
                    class="mc-btn px-2 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white font-jua text-xs">✕</button>
          </div>
        `;
        document.body.appendChild(hBanner);
      }
      return { cBanner, hBanner };
    },

    showDorcasHelpAlert() {
      const { hBanner } = this._ensureDorcasUiBanners();
      if (hBanner) {
        hBanner.classList.remove('hidden');
        if (this._dorcasHelpTimer) clearTimeout(this._dorcasHelpTimer);
        this._dorcasHelpTimer = setTimeout(() => {
          const el = document.getElementById('mp-dorcas-help-banner');
          if (el) el.classList.add('hidden');
        }, 7000);
      }
      if (typeof playSfx === 'function') playSfx('boost');
      if (typeof showToast === 'function') showToast('🚑 다친 사람이 있어요. 도와주세요! 여리고 여관에서 도르가 헌금이 시작되었어요!');
    },

    startDorcasHealingCutscene() {
      if (typeof this.closeDorcasOfferModal === 'function') this.closeDorcasOfferModal();
      if (typeof this.closeJournalModal === 'function') this.closeJournalModal();
      if (typeof joyX !== 'undefined') joyX = 0;
      if (typeof joyY !== 'undefined') joyY = 0;
      if (typeof keys !== 'undefined' && keys) Object.keys(keys).forEach(k => { keys[k] = false; });

      const inn = (typeof window !== 'undefined') ? window.miracleJerichoInnInfo : null;
      this.dorcasCutscene = {
        active: true,
        elapsed: 0,
        duration: 6.0,
        phase: 0,
        inn: inn || null,
        sparkleTimer: 0
      };
      if (inn && inn.patientWrap) {
        const bl = inn.bedLocalPos || { x: 1.75, y: 0.78, z: -1.25 };
        inn.patientWrap.visible = true;
        inn.patientWrap.position.set(bl.x, bl.y, bl.z);
        inn.patientWrap.rotation.set(0, -Math.PI * 0.5, 0);
        inn.patientWrap.scale.set(1, 1, 1);
        if (inn.patient) {
          inn.patient.rotation.set(-Math.PI * 0.5, 0, 0);
          inn.patient.position.set(0, 0.12, 0.90);
        }
        if (inn.bandage) inn.bandage.visible = false;
      }
      const { cBanner } = this._ensureDorcasUiBanners();
      if (cBanner) {
        cBanner.classList.remove('hidden');
        const sub = document.getElementById('mp-dorcas-cutscene-sub');
        if (sub) sub.textContent = '🩹 붕대가 풀리고 다친 이웃이 침상에서 일어나고 있어요!';
      }
      if (typeof playSfx === 'function') playSfx('rescue');
      if (typeof showToast === 'function') showToast('💝✨ 도르가 헌금 900 달란트 달성! 다친 이웃이 치유되었어요!');
    },

    updateDorcasCutscene(dt, tNow) {
      const cs = this.dorcasCutscene;
      if (!cs || !cs.active) return;
      const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.1);
      cs.elapsed += safeDt;
      const el = cs.elapsed;
      const inn = cs.inn || ((typeof window !== 'undefined') ? window.miracleJerichoInnInfo : null);
      const subEl = document.getElementById('mp-dorcas-cutscene-sub');

      if (inn && inn.patientWrap) {
        const bl = inn.bedLocalPos || { x: 1.75, y: 0.78, z: -1.25 };
        const pw = inn.patientWrap;
        const pm = inn.patient;
        const ic = inn.innCenter || { x: 24, y: 0.25, z: 24 };
        let moving = false;

        // 컷신 전 구간 캐릭터 본래 크기(1.0) 고정 — 축소 없이 카메라 시야 밖으로 걸어 나가며 퇴장
        pw.scale.set(1, 1, 1);

        if (el < 1.3) {
          const p = Math.min(1, el / 1.3);
          const ease = 1 - Math.pow(1 - p, 2);
          pw.position.set(bl.x + (0.35 - bl.x) * ease, bl.y + (0.08 - bl.y) * ease, bl.z + (-0.45 - bl.z) * ease);
          pw.rotation.y = -Math.PI * 0.5 * (1 - ease);
          if (pm) {
            pm.rotation.x = -Math.PI * 0.5 * (1 - ease);
            pm.position.set(0, 0.12 * (1 - ease), 0.90 * (1 - ease));
          }
          if (subEl) subEl.textContent = '🩹 붕대가 풀리고 다친 이웃이 침상에서 일어나고 있어요!';
          if (typeof camera !== 'undefined' && camera && camera.position) {
            camera.position.set(ic.x, ic.y + 2.35, ic.z + 6.8);
            if (typeof camera.lookAt === 'function') {
              camera.lookAt(ic.x + pw.position.x, ic.y + pw.position.y + 1.0, ic.z + pw.position.z);
            }
          }
        } else if (el < 2.1) {
          const p = Math.min(1, (el - 1.3) / 0.8);
          const hop = Math.abs(Math.sin((el - 1.3) * 8.5)) * 0.22;
          pw.position.set(0.35, 0.08 + hop, -0.45);
          pw.rotation.y = 0;
          if (pm) {
            pm.rotation.x = 0;
            pm.position.set(0, 0, 0);
          }
          if (subEl) subEl.textContent = '🙌 "도르가 사랑 헌금으로 건강해졌어요! 정말 감사해요!"';
          if (typeof camera !== 'undefined' && camera && camera.position) {
            const easeCam = 1 - Math.pow(1 - p, 2);
            const camX = ic.x + (-3.8) * easeCam;
            const camY = ic.y + 2.35 + (0.10 * easeCam);
            const camZ = ic.z + 6.8 + (1.0 * easeCam);
            camera.position.set(camX, camY, camZ);
            if (typeof camera.lookAt === 'function') {
              const lx = ic.x + pw.position.x * (1 - easeCam);
              const ly = ic.y + 1.15;
              const lz = ic.z + pw.position.z + (5.0 - pw.position.z) * easeCam;
              camera.lookAt(lx, ly, lz);
            }
          }
        } else if (el < 4.2) {
          moving = true;
          const p = Math.min(1, (el - 2.1) / 2.1);
          pw.position.set(0.35 * (1 - p), 0.08, -0.45 + (6.5 - (-0.45)) * p);
          pw.rotation.y = 0;
          if (subEl) subEl.textContent = '🚶‍♂️ 건강해진 이웃이 여리고 여관 문 밖으로 힘차게 걸어 나가요!';
          if (typeof camera !== 'undefined' && camera && camera.position) {
            camera.position.set(ic.x - 3.8, ic.y + 2.45, ic.z + 7.8);
            if (typeof camera.lookAt === 'function') {
              camera.lookAt(ic.x, ic.y + 1.15, ic.z + 5.0);
            }
          }
        } else {
          moving = true;
          const p = Math.min(1, (el - 4.2) / 1.8);
          const offX = 8.5 * p;
          const offZ = 6.5 + 10.0 * p;
          pw.position.set(offX, 0.08, offZ);
          pw.rotation.y = Math.atan2(8.5, 10.0);
          if (subEl) subEl.textContent = '✨ 감사 인사를 전하며 새 삶을 향해 힘차게 걸어 나갔어요!';
          if (typeof camera !== 'undefined' && camera && camera.position) {
            camera.position.set(ic.x - 3.8, ic.y + 2.45, ic.z + 7.8);
            if (typeof camera.lookAt === 'function') {
              camera.lookAt(ic.x, ic.y + 1.15, ic.z + 5.0);
            }
          }
        }

        if (pm && typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(pm, {
            speed: moving ? 2.6 : 0,
            isMoving: moving,
            strideFactor: 1.4,
            legAmp: moving ? 0.52 : 0,
            armAmp: moving ? 0.46 : 0.42
          }, safeDt);
        }
      }

      if (cs.elapsed >= cs.duration) {
        this.finishDorcasHealingCutscene();
      }
    },

    finishDorcasHealingCutscene() {
      if (!this.dorcasCutscene) return;
      this.dorcasCutscene = null;
      const cBanner = document.getElementById('mp-dorcas-cutscene-banner');
      if (cBanner) cBanner.classList.add('hidden');
      const inn = (typeof window !== 'undefined') ? window.miracleJerichoInnInfo : null;
      if (inn && inn.patientWrap) inn.patientWrap.visible = false;
      this.syncDorcasPatientVisuals();
      this.updateAllWorldLabels();
      this.refreshOpenModalsIfVisible();

      this.showVerseDialogCard({
        speaker: '💝 도르가 헌금 완료! 다친 이웃이 치유되었어요!',
        badgeLabel: `📖 도르가 사랑 나눔 말씀 · ${DORCAS_META.verseRef}`,
        verseRef: DORCAS_META.verseRef,
        verseText: DORCAS_META.verseText,
        voiceKey: 'mp_dorcas_01',
        extraHint: `모두의 섬김으로 900 달란트를 모아 이웃이 건강히 퇴원했어요! (${Math.max(1, DORCAS_RESPAWN_DAYS * 15)}분 뒤 새 도움이 열려요)`,
        btnText: '🙌 아멘! 마을로 돌아가기'
      });
    },

    buildTempleSite() {
      const cx = 0.0, cz = 72.0;
      const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(cx, cz) : 0.25;
      const root = new THREE.Group();
      root.position.set(cx, by, cz);
      const modelGrp = new THREE.Group();
      root.add(modelGrp);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);

      // 상설 [예루살렘 성전 건축 헌금함] (1세기 청동 나팔형 헌금함, x=0, z=40.6)
      const ox = ACTIVITY_SPOTS.temple.offerPos.x;
      const oz = ACTIVITY_SPOTS.temple.offerPos.z;
      const oy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(ox, oz) : 0.25;
      const boxGrp = new THREE.Group();
      boxGrp.position.set(ox, oy, oz);
      if (typeof window.createTempleOfferingBoxMesh === 'function') {
        const templeVessel = window.createTempleOfferingBoxMesh({ scale: 1.05, seed: 781, variant: 'bronze' });
        boxGrp.add(templeVessel);
        boxGrp.userData.offeringBoxStyle = 'shofar_bronze_v1';
      } else {
        const ped = createLowPolyMesh(new THREE.BoxGeometry(1.45, 0.95, 1.05), '#d6cfc2', 0, 0.47, 0, true);
        const chest = createLowPolyMesh(new THREE.BoxGeometry(0.95, 0.56, 0.68), '#78350f', 0, 1.22, 0, true);
        const trim = createLowPolyMesh(new THREE.BoxGeometry(1.02, 0.14, 0.74), '#facc15', 0, 1.48, 0, false);
        boxGrp.add(ped, chest, trim);
      }
      const oRing = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.05, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      oRing.rotation.x = -Math.PI * 0.5;
      oRing.position.y = 0.09;
      boxGrp.add(oRing);
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(boxGrp);
      if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
        colliders.push({ minX: ox - 0.9, maxX: ox + 0.9, minZ: oz - 0.7, maxZ: oz + 0.7 });
      }

      if (this.templeLabel) try { this.templeLabel.remove(); } catch (e) {}
      if (this.templeOfferLabel) try { this.templeOfferLabel.remove(); } catch (e) {}
      this.templeLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;
      this.templeOfferLabel = (typeof createWorldLabel === 'function') ? createWorldLabel('') : null;

      this.templeGroup = root;
      this.templeModelGroup = modelGrp;
      this.templeOfferBoxGroup = boxGrp;
      this.templeOfferRing = oRing;
      this.templeBuiltStage = -1;
      this.rebuildTempleVisuals();
    },

    rebuildTempleVisuals() {
      const mGrp = this.templeModelGroup;
      if (!mGrp) return;
      const econ = this.getEconomySummary();
      const stage = econ.templeStage;
      if (stage === this.templeBuiltStage) return;
      this.templeBuiltStage = stage;

      this._clearTempleDynamicColliders();
      this._templeFireProps = [];
      while (mGrp.children.length > 0) {
        const ch = mGrp.children[0];
        mGrp.remove(ch);
        _disposeObjSafe(ch);
      }

      const cSandBase   = '#e3ccb0';
      const cSandMid    = '#d7bc92';
      const cSandDark   = '#c7a471';
      const cCourtWall  = '#eedbb9';
      const cWhiteWarm  = '#f8f5ee';
      const cWhiteShade = '#e8dfd1';
      const cGoldMain   = '#eab308';
      const cGoldBright = '#facc15';
      const cBronze     = '#92400e';
      const cCrimson    = '#991b1b';
      const cDarkVoid   = '#23170f';

      const mkOrg = (target, w, h, d, col, x, y, z, seed, cast = true) => {
        const geo = (typeof createOrganicBoxGeo === 'function')
          ? createOrganicBoxGeo(w, h, d, seed, 0.028, 0.97, 2)
          : new THREE.BoxGeometry(w, h, d);
        const m = createLowPolyMesh(geo, col, x, y, z, cast);
        target.add(m);
        return m;
      };
      const pushCol = (cBox) => {
        if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
          colliders.push(cBox);
          this._templeDynColliders.push(cBox);
        }
      };
      const pushPlat = (pObj) => {
        if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
          platforms.push(pObj);
          this._templeDynPlatforms.push(pObj);
        }
      };

      // Stage 0 (0 달란트): 거대 성전산 부지 측량 말뚝 & 헌금함 옆 1세기 음각 나무 표지판
      if (stage === 0) {
        [[-18.2, -21.5], [18.2, -21.5], [-18.2, 11.5], [18.2, 11.5], [-7.5, -28.0], [7.5, -28.0]].forEach(([px, pz]) => {
          mGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.15, 0.20, 1.65, 6), '#a16207', px, 0.82, pz, true));
          mGrp.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.26, 0), cGoldBright, px, 1.75, pz, false));
        });
        const ox = ACTIVITY_SPOTS.temple.offerPos.x;
        const oz = ACTIVITY_SPOTS.temple.offerPos.z;
        const signWX = ox + 2.45;
        const signWZ = oz;
        const byRef = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(0, 72) : 0.25;
        const signWY = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(signWX, signWZ) : byRef;
        if (typeof window.createCarvedWoodenSignpostMesh === 'function') {
          const templeSign = window.createCarvedWoodenSignpostMesh(
            '예루살렘 성전 터',
            '온 마을의 정성으로 세울 거룩한 전',
            { width: 2.35, height: 1.02, postHeight: 1.65, seed: 790 }
          );
          templeSign.position.set(signWX - 0.0, signWY - byRef, signWZ - 72.0);
          templeSign.rotation.y = Math.PI - 0.14;
          templeSign.userData.isPreBuildSign = true;
          templeSign.userData.isTemplePreBuildSign = true;
          mGrp.add(templeSign);
          pushCol({ minX: signWX - 1.25, maxX: signWX + 1.25, minZ: signWZ - 0.45, maxZ: signWZ + 0.45 });
        }
        return;
      }

      const by = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(0, 72) : 0.25;
      const staticGrp = new THREE.Group();
      const retainingGrp = new THREE.Group();
      const ashlarGrp = new THREE.Group();
      const sanctuaryGrp = new THREE.Group();
      const cHerodWall = '#f4ead6';
      const cHerodTrim = '#dec69c';
      const cHerodBoss = '#e8d9bd';
      const cHerodMarble = '#faf7f0';
      const mkBrickBox = (target, w, h, d, col, x, y, z, cast = true) => {
        const m = createLowPolyMesh(new THREE.BoxGeometry(w, h, d), col, x, y, z, cast);
        target.add(m);
        return m;
      };
      const mountW = 39.0, mountD = 35.0, mountZ = -5.0, mountH = 3.60;

      // [공정 1~4] 하부 거대 성전산 3단 헤롯식 돋을새김 마름돌 옹벽 & 상부 마당 데크 (39m × 35m, 높이 3.60m)
      // - 1공정 (10~99🪙): 기초 초석 8개 · 바닥 기단 판석
      mkBrickBox(retainingGrp, mountW + 0.36, 0.24, mountD + 0.36, cSandDark, 0, 0.12, mountZ);
      [[-19.0, -22.0], [19.0, -22.0], [-19.0, 12.0], [19.0, 12.0], [-11.8, -22.0], [-3.2, -22.0], [3.2, -22.0], [11.8, -22.0]].forEach(([cx, cz]) => {
        mkBrickBox(retainingGrp, 0.98, 0.44, 0.98, cHerodBoss, cx, 0.34, cz);
      });
      if (stage >= 2) {
        // - 2공정: 헤롯식 마름돌 옹벽 1단 (1.20m) + 하단 기단 돌림띠
        mkBrickBox(retainingGrp, mountW, 1.20, mountD, cHerodBoss, 0, 0.60, mountZ);
        mkBrickBox(retainingGrp, mountW + 0.24, 0.22, mountD + 0.24, cSandDark, 0, 0.18, mountZ);
      }
      if (stage >= 3) {
        // - 3공정: 헤롯식 마름돌 옹벽 2단 (2.40m) + 중간 수평 돌림띠
        mkBrickBox(retainingGrp, mountW - 0.12, 1.20, mountD - 0.12, cSandBase, 0, 1.80, mountZ);
        mkBrickBox(retainingGrp, mountW + 0.14, 0.16, mountD + 0.14, cSandDark, 0, 1.22, mountZ);
      }
      if (stage >= 4) {
        // - 4공정: 성전산 옹벽 3단 및 상부 데크 돌출 코니스 마감 (3.60m) + 4모서리 입체 코너 마름돌
        mkBrickBox(retainingGrp, mountW - 0.20, 1.20, mountD - 0.20, cHerodBoss, 0, 3.00, mountZ);
        mkBrickBox(retainingGrp, mountW + 0.22, 0.22, mountD + 0.22, cSandDark, 0, mountH - 0.08, mountZ);
        for (let q = 0; q < 5; q++) {
          const qy = 0.45 + q * 0.68;
          const qw = (q % 2 === 0) ? 0.85 : 0.62;
          const qd = (q % 2 === 0) ? 0.62 : 0.85;
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
            mkBrickBox(retainingGrp, qw, 0.42, qd, cHerodTrim, sx * (mountW * 0.5 - qw * 0.46), qy, mountZ + sz * (mountD * 0.5 - qd * 0.46), false);
          });
        }
      }
      const curDeckH = (stage >= 4) ? mountH : (stage >= 3 ? 2.40 : (stage >= 2 ? 1.20 : 0.24));
      pushPlat({ minX: -19.65, maxX: 19.65, minZ: 49.40, maxZ: 84.65, topY: by + curDeckH });

      // - 5공정+: 전면 쌍둥이 대형 돌계단 2기 (z=43.2..49.5, 좌 x=[-11.8,-3.2], 우 x=[+3.2,+11.8], 각 10단 점프 없이 도보 등반!)
      if (stage >= 5) {
        [-7.5, 7.5].forEach((sx) => {
          const steps = 10;
          const run = 6.3 / steps; // 0.63m
          const rise = mountH / steps; // 0.36m
          for (let s = 1; s <= steps; s++) {
            const sh = s * rise;
            const lz = -28.8 + (s - 0.5) * run;
            const wz = 72.0 + lz;
            mkBrickBox(ashlarGrp, 8.6, sh, run + 0.08, s % 2 === 0 ? cHerodWall : cHerodBoss, sx, sh * 0.5, lz);
            pushPlat({
              minX: sx - 4.3,
              maxX: sx + 4.3,
              minZ: wz - run * 0.58,
              maxZ: (s === steps) ? 50.1 : (wz + run * 0.58),
              topY: by + sh
            });
            if (s >= 2) {
              pushPlat({
                minX: sx - 4.3,
                maxX: sx + 4.3,
                minZ: wz - run * 0.58 + 0.08,
                maxZ: 50.1,
                topY: by + (s - 1) * rise - 0.05,
                wallOnly: true
              });
            }
          }
          // 계단 양옆 헤롯식 석재 턱 벽(cheek walls) + 상단 덮개석
          [sx - 4.65, sx + 4.65].forEach((wx) => {
            mkBrickBox(ashlarGrp, 0.72, mountH + 0.55, 6.45, cHerodBoss, wx, (mountH + 0.55) * 0.5, -25.65);
            mkBrickBox(ashlarGrp, 0.86, 0.18, 6.58, cHerodTrim, wx, mountH + 0.58, -25.65, false);
            pushPlat({ minX: wx - 0.44, maxX: wx + 0.44, minZ: 43.05, maxZ: 49.65, topY: by + mountH + 0.67 });
          });
        });
      }

      // - 6공정+: 전면 성문 망루 3기 + 상부 여장 연속 성가퀴 (계단 상부 x=[-11.8,-3.2],[3.2,11.8]은 완전 개방!)
      if (stage >= 6) {
        const addTowerHelper = (typeof window.addHerodWatchtower === 'function') ? window.addHerodWatchtower : null;
        const mkHerodTower = (tx, tz, baseH, w, hTotal) => {
          if (addTowerHelper) {
            addTowerHelper(ashlarGrp, staticGrp, {
              x: tx, z: tz, baseY: baseH,
              width: w, depth: w, height: hTotal,
              color: cHerodWall, trimColor: cHerodTrim, quoinColor: cHerodBoss, voidColor: cDarkVoid,
              addQuoins: true, addWindows: true, windowFaces: ['N', 'S', 'E', 'W'], merlonsPerSide: 3, merlonH: 0.44
            });
          } else {
            mkBrickBox(ashlarGrp, w, hTotal, w, cHerodWall, tx, baseH + hTotal * 0.5, tz);
          }
        };
        // 중앙 망루 & 외측 계단 망루 2기 (입체 코너 마름돌·이중 코니스·쌍창 개구부·8성가퀴)
        mkHerodTower(0, -22.2, 0, 3.2, mountH + 2.8);
        mkHerodTower(-13.4, -22.2, 0, 2.7, mountH + 2.6);
        mkHerodTower(13.4, -22.2, 0, 2.7, mountH + 2.6);
        pushPlat({ minX:  -1.70, maxX:   1.70, minZ: 48.15, maxZ: 51.45, topY: by + mountH + 3.45 });
        pushPlat({ minX: -14.85, maxX: -11.95, minZ: 48.35, maxZ: 51.25, topY: by + mountH + 3.25 });
        pushPlat({ minX:  11.95, maxX:  14.85, minZ: 48.35, maxZ: 51.25, topY: by + mountH + 3.25 });

        // 외곽 둘레 여장 & 연속 사각 성가퀴 (계단 출입구 제외)
        const addBattlementRun = (x0, x1, z0, z1) => {
          if (typeof window.addHerodAshlarWallRun === 'function') {
            window.addHerodAshlarWallRun(ashlarGrp, staticGrp, {
              x0, x1, z0: z0 - 72.0, z1: z1 - 72.0,
              baseY: mountH, wallH: 0.94,
              color: cHerodWall, trimColor: cHerodTrim, merlonColor: cHerodWall,
              addPlinth: false, addCornice: true, addMerlons: true, merlonStep: 1.15, merlonW: 0.48, merlonH: 0.42
            });
          } else {
            mkBrickBox(ashlarGrp, x1 - x0, 0.94, z1 - z0, cHerodWall, (x0 + x1) * 0.5, mountH + 0.47, (z0 + z1) * 0.5 - 72.0);
          }
          pushPlat({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, topY: by + mountH + 1.15, passUnderY: by + 2.8, wallOnly: true });
        };
        addBattlementRun(-19.4, -14.7, 49.6, 50.4);
        addBattlementRun(14.7, 19.4, 49.6, 50.4);
        addBattlementRun(-19.4, -18.6, 50.4, 84.4);
        addBattlementRun(18.6, 19.4, 50.4, 84.4);
        addBattlementRun(-18.6, 18.6, 83.6, 84.4);
      }

      // [공정 7~11] 외곽 4모서리 망루 · 외벽 버팀기둥(필라스터)/후면 계단 · 동쪽 저수조 · 로열 주랑 · 2단 중앙 계단
      if (stage >= 7) {
        [[-18.3, -21.2], [18.3, -21.2], [-18.3, 11.2], [18.3, 11.2]].forEach(([cx, cz]) => {
          if (typeof window.addHerodWatchtower === 'function') {
            window.addHerodWatchtower(ashlarGrp, staticGrp, {
              x: cx, z: cz, baseY: 0,
              width: 3.1, depth: 3.1, height: mountH + 3.4,
              color: cHerodWall, trimColor: cHerodTrim, quoinColor: cHerodBoss, voidColor: cDarkVoid,
              addQuoins: true, addWindows: true, windowFaces: ['N', 'S', 'E', 'W'], merlonsPerSide: 3, merlonH: 0.46
            });
          }
          pushPlat({ minX: cx - 1.68, maxX: cx + 1.68, minZ: 72.0 + cz - 1.68, maxZ: 72.0 + cz + 1.68, topY: by + mountH + 3.65 });
        });
      }
      if (stage >= 8) {
        // 사방 하단 옹벽 헤롯식 수직 버팀기둥(필라스터) & 남서 후면 계단 부조(레퍼런스 전경/우측면 반영)
        [-19.58, 19.58].forEach((wx) => {
          for (let rz = -17.5; rz <= 8.5; rz += 5.2) {
            mkBrickBox(retainingGrp, 0.56, mountH - 0.18, 0.96, cSandDark, wx, (mountH - 0.18) * 0.5, rz);
          }
        });
        [-16.2, -2.2, 2.2, 16.2].forEach((fx) => {
          mkBrickBox(retainingGrp, 0.96, mountH - 0.18, 0.56, cSandDark, fx, (mountH - 0.18) * 0.5, -22.58);
        });
        [-14.4, -9.6, 4.8, 9.6, 14.4].forEach((bx) => {
          mkBrickBox(retainingGrp, 0.96, mountH - 0.18, 0.56, cSandDark, bx, (mountH - 0.18) * 0.5, 12.58);
        });
        for (let r = 0; r < 6; r++) {
          const sx = -4.5 + r * 0.52;
          const sh = (6 - r) * 0.52;
          mkBrickBox(ashlarGrp, 0.55, sh, 2.2, cSandDark, sx, sh * 0.5, 13.0);
          pushPlat({ minX: (r === 0) ? -4.82 : (sx - 0.32), maxX: sx + 0.34, minZ: 83.85, maxZ: 86.15, topY: by + sh });
          if (r <= 4) {
            pushPlat({ minX: -4.82, maxX: sx + 0.26, minZ: 83.85, maxZ: 86.15, topY: by + (5 - r) * 0.52 - 0.05, wallOnly: true });
          }
        }
      }
      if (stage >= 9) {
        // 동쪽 마당 석조 저수조/구획 테두리 (x=+15.6, localZ=-13..-1, 3개 구획)
        [-11.5, -6.5, -1.5].forEach((cz) => {
          mkBrickBox(ashlarGrp, 3.8, 0.36, 0.38, cHerodTrim, 15.6, mountH + 0.18, cz - 2.0);
          mkBrickBox(ashlarGrp, 3.8, 0.36, 0.38, cHerodTrim, 15.6, mountH + 0.18, cz + 2.0);
          mkBrickBox(ashlarGrp, 0.38, 0.36, 4.0, cHerodTrim, 13.7, mountH + 0.18, cz);
          mkBrickBox(staticGrp, 3.3, 0.08, 3.5, '#7c6548', 15.6, mountH + 0.05, cz, false);
        });
      }
      if (stage >= 10) {
        // 외곽 서·남 로열 주랑 열주 기둥 (주초 + 원기둥 + 주두)
        for (let kz = -17.0; kz <= 7.0; kz += 3.0) {
          staticGrp.add(
            createLowPolyMesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), cHerodTrim, -15.6, mountH + 0.12, kz, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.28, 2.8, 8), cHerodWall, -15.6, mountH + 1.56, kz, true),
            createLowPolyMesh(new THREE.BoxGeometry(0.68, 0.26, 0.68), cGoldMain, -15.6, mountH + 2.98, kz, false)
          );
          pushPlat({ minX: -15.98, maxX: -15.22, minZ: 72.0 + kz - 0.38, maxZ: 72.0 + kz + 0.38, topY: by + mountH + 3.40, passUnderY: by + mountH - 0.50 });
        }
        for (let kx = -13.0; kx <= 13.0; kx += 3.25) {
          staticGrp.add(
            createLowPolyMesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), cHerodTrim, kx, mountH + 0.12, 10.6, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.28, 2.8, 8), cHerodWall, kx, mountH + 1.56, 10.6, true),
            createLowPolyMesh(new THREE.BoxGeometry(0.68, 0.26, 0.68), cGoldMain, kx, mountH + 2.98, 10.6, false)
          );
          pushPlat({ minX: kx - 0.38, maxX: kx + 0.38, minZ: 82.22, maxZ: 82.98, topY: by + mountH + 3.40, passUnderY: by + mountH - 0.50 });
        }
      }
      if (stage >= 11) {
        // 로열 주랑 지붕 들보·엔타블러처 + 황금 띠 · 2단 안뜰 중앙 3단 계단 (worldZ = 56.4 -> 58.2, x=[-4.6,+4.6], +3.60 -> +4.50)
        mkBrickBox(ashlarGrp, 3.0, 0.42, 26.8, cHerodWall, -16.8, mountH + 3.28, -4.5);
        mkBrickBox(ashlarGrp, 28.4, 0.42, 3.0, cHerodWall, 0, mountH + 3.28, 10.9);
        staticGrp.add(
          createLowPolyMesh(new THREE.BoxGeometry(3.16, 0.16, 27.0), cGoldMain, -16.8, mountH + 3.55, -4.5, false),
          createLowPolyMesh(new THREE.BoxGeometry(28.6, 0.16, 3.16), cGoldMain, 0, mountH + 3.55, 10.9, false)
        );
        pushPlat({ minX: -18.38, maxX: -15.22, minZ: 54.0, maxZ: 81.0, topY: by + mountH + 3.63, passUnderY: by + mountH + 2.60, ceilingBottomY: by + mountH + 3.42 });
        pushPlat({ minX: -14.30, maxX:  14.30, minZ: 81.32, maxZ: 84.48, topY: by + mountH + 3.63, passUnderY: by + mountH + 2.60, ceilingBottomY: by + mountH + 3.42 });
        for (let s = 1; s <= 3; s++) {
          const sh = mountH + s * 0.30;
          const lz = -15.6 + (s - 0.5) * 0.60;
          const wz = 72.0 + lz;
          mkBrickBox(ashlarGrp, 9.2, s * 0.30, 0.64, s % 2 === 0 ? cHerodWall : cHerodBoss, 0, mountH + s * 0.15, lz);
          pushPlat({ minX: -4.6, maxX: 4.6, minZ: wz - 0.36, maxZ: (s === 3 ? 58.6 : wz + 0.36), topY: by + sh });
          if (s >= 2) {
            pushPlat({ minX: -4.6, maxX: 4.6, minZ: wz - 0.36 + 0.08, maxZ: 58.6, topY: by + mountH + (s - 1) * 0.30 - 0.05, wallOnly: true });
          }
        }
      }

      // [공정 12~18] 2단 안뜰 테라스(4.50m) · 안뜰 마름돌 4면 성벽(연속 성가퀴/돌림띠) & 3개 측면 소문 · 안뜰 4망루 · 내부 회랑 · 니카노르 계단(5.10m)
      const innerH = 4.50;
      if (stage >= 12) {
        mkBrickBox(retainingGrp, 22.4, 0.90, 22.0, cHerodBoss, 0, mountH + 0.45, -2.8);
        mkBrickBox(retainingGrp, 22.8, 0.22, 22.4, cSandDark, 0, innerH - 0.08, -2.8);
        pushPlat({ minX: -11.2, maxX: 11.2, minZ: 58.2, maxZ: 80.2, topY: by + innerH });
      }
      if (stage >= 13) {
        // 안뜰 정면(북쪽) 마름돌 벽체 (중앙 x=[-2.2,+2.2] 4.4m 통로 완전 개방!) & 후면 성벽 — 둘레 연속 돌림띠 + 성가퀴
        const iwH = 2.85;
        if (typeof window.addHerodAshlarWallRun === 'function') {
          window.addHerodAshlarWallRun(ashlarGrp, staticGrp, {
            x0: -11.2, x1: -2.2, z0: -13.8, z1: -12.9,
            baseY: innerH, wallH: iwH, color: cHerodWall, trimColor: cHerodTrim, merlonColor: cHerodWall,
            addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.42
          });
          window.addHerodAshlarWallRun(ashlarGrp, staticGrp, {
            x0: 2.2, x1: 11.2, z0: -13.8, z1: -12.9,
            baseY: innerH, wallH: iwH, color: cHerodWall, trimColor: cHerodTrim, merlonColor: cHerodWall,
            addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.42
          });
          window.addHerodAshlarWallRun(ashlarGrp, staticGrp, {
            x0: -11.2, x1: 11.2, z0: 7.3, z1: 8.2,
            baseY: innerH, wallH: iwH, color: cHerodWall, trimColor: cHerodTrim, merlonColor: cHerodWall,
            addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.42
          });
        }
        if (typeof window.addHerodPortalGate === 'function') {
          window.addHerodPortalGate(ashlarGrp, staticGrp, {
            x: 0, z: -13.35, baseY: innerH, openW: 4.4, openH: iwH, thick: 1.0, axis: 'z',
            color: cHerodWall, trimColor: cHerodTrim, pierW: 0.72, goldAccent: false
          });
        } else {
          mkBrickBox(ashlarGrp, 5.2, 0.96, 1.15, cSandDark, 0, innerH + 3.25, -13.35);
        }
        pushPlat({ minX: -11.2, maxX: -2.2, minZ: 58.1, maxZ: 59.3, topY: by + innerH + 3.6, passUnderY: by + 3.2, wallOnly: true });
        pushPlat({ minX:   2.2, maxX: 11.2, minZ: 58.1, maxZ: 59.3, topY: by + innerH + 3.6, passUnderY: by + 3.2, wallOnly: true });
        pushPlat({ minX: -11.2, maxX: 11.2, minZ: 79.2, maxZ: 80.3, topY: by + innerH + 3.6, passUnderY: by + 3.2, wallOnly: true });
      }
      if (stage >= 14) {
        // 안뜰 좌·우 마름돌 성벽(연속 돌림띠·성가퀴) + 외벽 3개 계단형 측면 소문(석재 인방·문설주·어두운 개구부)
        const iwH = 2.85;
        if (typeof window.addHerodAshlarWallRun === 'function') {
          window.addHerodAshlarWallRun(ashlarGrp, staticGrp, {
            x0: -11.2, x1: -10.3, z0: -13.35, z1: 7.75,
            baseY: innerH, wallH: iwH, color: cHerodWall, trimColor: cHerodTrim, merlonColor: cHerodWall,
            addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.42
          });
          window.addHerodAshlarWallRun(ashlarGrp, staticGrp, {
            x0: 10.3, x1: 11.2, z0: -13.35, z1: 7.75,
            baseY: innerH, wallH: iwH, color: cHerodWall, trimColor: cHerodTrim, merlonColor: cHerodWall,
            addPlinth: true, addCornice: true, addMerlons: true, merlonStep: 1.12, merlonW: 0.46, merlonH: 0.42
          });
        }
        pushPlat({ minX: -11.3, maxX: -10.2, minZ: 58.2, maxZ: 80.2, topY: by + innerH + 3.6, passUnderY: by + 3.2, wallOnly: true });
        pushPlat({ minX:  10.2, maxX:  11.3, minZ: 58.2, maxZ: 80.2, topY: by + innerH + 3.6, passUnderY: by + 3.2, wallOnly: true });
        [-11.3, 11.3].forEach((gx, gsi) => {
          const outSign = (gsi === 0) ? -1 : 1;
          const wallX = (gsi === 0) ? -10.75 : 10.75;
          [-9.0, -4.0, 1.0].forEach((gz) => {
            mkBrickBox(ashlarGrp, 0.72, 0.45, 1.55, cSandDark, gx + outSign * 0.35, mountH + 0.22, gz);
            mkBrickBox(ashlarGrp, 0.85, 0.45, 1.55, cHerodBoss, gx + outSign * 0.15, mountH + 0.65, gz);
            if (typeof window.addHerodOpenStoneGateway === 'function') {
              window.addHerodOpenStoneGateway(ashlarGrp, staticGrp, {
                x: wallX, z: gz, baseY: innerH, width: 1.24, height: 1.98, depth: 0.90,
                axis: 'x', outSign: outSign, arched: true,
                frameColor: cHerodWall, trimColor: cHerodTrim, voidColor: cDarkVoid
              });
            }
            const gwz = 72.0 + gz;
            const xOuter = gx + outSign * 0.35;
            const xInner = gx + outSign * 0.15;
            pushPlat({ minX: xOuter - 0.40, maxX: xOuter + 0.40, minZ: gwz - 0.80, maxZ: gwz + 0.80, topY: by + mountH + 0.45 });
            pushPlat({ minX: xInner - 0.46, maxX: xInner + 0.46, minZ: gwz - 0.80, maxZ: gwz + 0.80, topY: by + mountH + 0.90 });
          });
        });
      }
      if (stage >= 15) {
        // 안뜰 4모서리 방형 마름돌 망대 (첨부 이미지 중앙 4대 망대 실루엣)
        [[-10.4, -13.0], [10.4, -13.0], [-10.4, 7.4], [10.4, 7.4]].forEach(([tx, tz]) => {
          if (typeof window.addHerodWatchtower === 'function') {
            window.addHerodWatchtower(ashlarGrp, staticGrp, {
              x: tx, z: tz, baseY: innerH,
              width: 2.45, depth: 2.45, height: 3.95,
              color: cHerodWall, trimColor: cHerodTrim, quoinColor: cHerodBoss, voidColor: cDarkVoid,
              addQuoins: true, addWindows: true, windowFaces: ['N', 'S', 'E', 'W'], merlonsPerSide: 3, merlonH: 0.44
            });
          } else {
            mkBrickBox(ashlarGrp, 2.35, 3.85, 2.35, cHerodWall, tx, innerH + 1.92, tz);
          }
          pushPlat({ minX: tx - 1.30, maxX: tx + 1.30, minZ: 72.0 + tz - 1.30, maxZ: 72.0 + tz + 1.30, topY: by + innerH + 4.40, passUnderY: by + 3.20 });
        });
      }
      if (stage >= 16) {
        // 안뜰 내부 좌·우 사각 회랑(여인의 뜰 골목 열주)
        [-8.4, -6.2, 6.2, 8.4].forEach((kx) => {
          for (let kz = -11.4; kz <= -5.4; kz += 2.0) {
            staticGrp.add(createLowPolyMesh(new THREE.CylinderGeometry(0.18, 0.21, 2.55, 6), cWhiteWarm, kx, innerH + 1.28, kz, true));
            pushPlat({ minX: kx - 0.26, maxX: kx + 0.26, minZ: 72.0 + kz - 0.26, maxZ: 72.0 + kz + 0.26, topY: by + innerH + 2.85, passUnderY: by + 3.50 });
          }
        });
        mkBrickBox(ashlarGrp, 3.2, 0.32, 7.2, cHerodTrim, -7.3, innerH + 2.68, -8.4);
        mkBrickBox(ashlarGrp, 3.2, 0.32, 7.2, cHerodTrim,  7.3, innerH + 2.68, -8.4);
        pushPlat({ minX: -8.95, maxX: -5.65, minZ: 60.0, maxZ: 67.2, topY: by + innerH + 2.85, passUnderY: by + innerH + 2.20, ceilingBottomY: by + innerH + 2.52 });
        pushPlat({ minX:  5.65, maxX:  8.95, minZ: 60.0, maxZ: 67.2, topY: by + innerH + 2.85, passUnderY: by + innerH + 2.20, ceilingBottomY: by + innerH + 2.52 });
      }
      if (stage >= 17) {
        // 니카노르 성문 반원형 돌계단 2단 (worldZ = 65.2..66.8, +4.50 -> +5.10) + 마름돌 석재 기둥/인방보 현관
        for (let ns = 1; ns <= 2; ns++) {
          const sh = innerH + ns * 0.30;
          const lz = -6.8 + (ns - 0.5) * 0.80;
          const wz = 72.0 + lz;
          mkBrickBox(ashlarGrp, 6.4 - ns * 0.4, ns * 0.30, 0.86, ns === 1 ? cHerodWall : cWhiteShade, 0, innerH + ns * 0.15, lz);
          pushPlat({ minX: -3.2, maxX: 3.2, minZ: wz - 0.48, maxZ: (ns === 2 ? 67.2 : wz + 0.48), topY: by + sh });
          if (ns === 2) {
            pushPlat({ minX: -3.2, maxX: 3.2, minZ: wz - 0.48 + 0.08, maxZ: 67.2, topY: by + innerH + 0.30 - 0.05, wallOnly: true });
          }
        }
        if (typeof window.addHerodNicanorGatehouse === 'function') {
          window.addHerodNicanorGatehouse(ashlarGrp, staticGrp, {
            x: 0, z: -5.2, baseY: innerH, width: 6.8, height: 3.55, depth: 1.55, openW: 3.8,
            color: cHerodWall, trimColor: cHerodTrim, bronzeColor: '#6b5328', goldColor: cGoldMain,
            voidColor: cDarkVoid, walkableOpen: true
          });
        } else {
          mkBrickBox(ashlarGrp, 1.5, 3.1, 1.4, cHerodWall, -2.65, innerH + 1.55, -5.2);
          mkBrickBox(ashlarGrp, 1.5, 3.1, 1.4, cHerodWall,  2.65, innerH + 1.55, -5.2);
          mkBrickBox(ashlarGrp, 7.0, 0.85, 1.65, cHerodBoss, 0, innerH + 3.40, -5.2);
        }
        pushPlat({ minX: -3.45, maxX: -1.90, minZ: 65.72, maxZ: 67.62, topY: by + innerH + 3.85, passUnderY: by + 3.50 });
        pushPlat({ minX:  1.90, maxX:  3.45, minZ: 65.72, maxZ: 67.62, topY: by + innerH + 3.85, passUnderY: by + 3.50 });
      }
      const sBaseY = 5.10;
      if (stage >= 18) {
        // 성소 본관 앞마당 & 대리석 마름돌 기단 (worldZ = 66.8..79.0, y = by + 5.10)
        mkBrickBox(sanctuaryGrp, 14.4, 0.60, 12.2, cWhiteShade, 0, innerH + 0.30, 0.9);
        pushPlat({ minX: -7.2, maxX: 7.2, minZ: 66.8, maxZ: 79.0, topY: by + sBaseY });
      }

      // [공정 19~30] 순백색 대리석 마름돌 + 황금 예루살렘 대성전 본관 (높이 9.2m, 최고 y = by + 14.30m!)
      const sancH = 9.20;
      if (stage >= 19) {
        // 19공정: 성소 1층 백색 대리석 마름돌 벽 + 내부 벽체 충돌(앞마당 66.8~70.1m는 보행 개방!)
        mkBrickBox(sanctuaryGrp, 11.2, 3.20, 3.4, cHerodMarble, 0, sBaseY + 1.60, 0.10);
        mkBrickBox(sanctuaryGrp,  9.8, 3.20, 5.4, cHerodMarble, 0, sBaseY + 1.60, 3.80);
        pushPlat({ minX: -5.8, maxX: 5.8, minZ: 70.1, maxZ: 78.7, topY: by + sBaseY + sancH + 1.5, passUnderY: by + 3.2 });
      }
      if (stage >= 20) {
        mkBrickBox(sanctuaryGrp, 11.2, 3.00, 3.4, cHerodMarble, 0, sBaseY + 4.70, 0.10);
        mkBrickBox(sanctuaryGrp,  9.8, 3.00, 5.4, cHerodMarble, 0, sBaseY + 4.70, 3.80);
      }
      if (stage >= 21) {
        mkBrickBox(sanctuaryGrp, 11.2, 3.00, 3.4, cHerodMarble, 0, sBaseY + 7.70, 0.10);
        mkBrickBox(sanctuaryGrp,  9.8, 3.00, 5.4, cHerodMarble, 0, sBaseY + 7.70, 3.80);
      }
      if (stage >= 22) {
        // 22공정: 순백색 성소 전·측면 수직 조각 기둥(필라스터)
        [-4.9, -3.1, 3.1, 4.9].forEach((px) => {
          mkBrickBox(sanctuaryGrp, 0.56, sancH - 0.4, 0.46, cWhiteShade, px, sBaseY + (sancH - 0.4) * 0.5, -1.62);
        });
        [-5.02, 5.02].forEach((sx) => {
          for (let pz = 0.2; pz <= 6.2; pz += 1.5) {
            mkBrickBox(sanctuaryGrp, 0.44, sancH - 0.4, 0.52, cWhiteShade, sx, sBaseY + (sancH - 0.4) * 0.5, pz);
          }
        });
      }
      if (stage >= 23) {
        // 23공정: 문짝 없는 3단 계단식 음각 사각 대리석 개방 포털 & 깊은 어두운 현관 내실 (사진 고증)
        if (typeof window.addHerodSteppedSanctuaryPortal === 'function') {
          window.addHerodSteppedSanctuaryPortal(sanctuaryGrp, staticGrp, {
            x: 0, z: -1.62, baseY: sBaseY, outerW: 4.8, outerH: 6.3, faceDir: -1,
            marbleColor: cHerodMarble, shadeColor: cWhiteShade, voidColor: cDarkVoid
          });
        } else {
          staticGrp.add(createLowPolyMesh(new THREE.BoxGeometry(3.3, 5.4, 0.22), cDarkVoid, 0, sBaseY + 2.72, -1.86, false));
        }
        pushPlat({ minX: -2.45, maxX: 2.45, minZ: 69.70, maxZ: 70.40, topY: by + sBaseY + 6.50, passUnderY: by + 3.20 });
      }
      if (stage >= 24) {
        // 24공정: 정면 4대 코린트 석조·청동금 기둥 (내측 포털 좌우 ±2.75 + 외곽 모서리 ±4.85, 닫힌 휘장 없음)
        const frontColH = sancH - 1.35;
        [-4.85, -2.75, 2.75, 4.85].forEach((px, ci) => {
          const isInner = (ci === 1 || ci === 2);
          staticGrp.add(
            createLowPolyMesh(new THREE.BoxGeometry(0.84, 0.48, 0.84), cWhiteShade, px, sBaseY + 0.24, -2.14, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.28, 0.34, frontColH, 8), isInner ? '#9a7438' : '#b89b6a', px, sBaseY + 0.48 + frontColH * 0.5, -2.14, true),
            createLowPolyMesh(new THREE.CylinderGeometry(0.50, 0.30, 0.64, 8), cGoldBright, px, sBaseY + 0.48 + frontColH + 0.22, -2.14, true)
          );
          pushPlat({ minX: px - 0.48, maxX: px + 0.48, minZ: 69.40, maxZ: 70.32, topY: by + sBaseY + sancH, passUnderY: by + 3.20 });
        });
      }
      const topY = sBaseY + sancH;
      if (stage >= 25) {
        // 25공정: 필라스터 황금 주두 & 하부 황금 프리즈 띠
        [-4.9, -3.1, 3.1, 4.9].forEach((px) => {
          mkBrickBox(staticGrp, 0.68, 0.55, 0.56, cGoldMain, px, topY - 1.25, -1.64, false);
        });
        mkBrickBox(staticGrp, 11.7, 0.62, 3.85, cGoldMain, 0, topY - 0.65, 0.10);
        mkBrickBox(staticGrp, 10.3, 0.62, 5.85, cGoldMain, 0, topY - 0.65, 3.80);
      }
      if (stage >= 26) {
        // 26공정: 상단 밝은 황금 처마 & 순백 옥상 파라펫
        mkBrickBox(staticGrp, 12.0, 0.36, 4.15, cGoldBright, 0, topY + 0.18, 0.10);
        mkBrickBox(staticGrp, 10.6, 0.36, 6.15, cGoldBright, 0, topY + 0.18, 3.80);
        mkBrickBox(sanctuaryGrp, 11.4, 0.38, 3.60, cHerodMarble,  0, topY + 0.52, 0.10);
        mkBrickBox(sanctuaryGrp, 10.0, 0.38, 5.60, cHerodMarble,  0, topY + 0.52, 3.80);
      }
      if (stage >= 27) {
        // 27공정: 사방 지붕 황금 왕관 뿔(레퍼런스 이미지 스타일)
        const spikeGeo = new THREE.ConeGeometry(0.26, 0.84, 4);
        for (let i = -5; i <= 5; i++) {
          [-1.58, 6.45].forEach(sz => {
            const sp = createLowPolyMesh(spikeGeo, cGoldBright, i * 0.96, topY + 1.02, sz, false);
            sp.rotation.y = Math.PI * 0.25;
            staticGrp.add(sp);
          });
        }
        for (let rz = -0.8; rz <= 5.8; rz += 1.1) {
          [-5.05, 5.05].forEach(sx => {
            const sp = createLowPolyMesh(spikeGeo, cGoldBright, sx, topY + 1.02, rz, false);
            sp.rotation.y = Math.PI * 0.25;
            staticGrp.add(sp);
          });
        }
      }
      if (stage >= 28) {
        // 28공정: 정문 망루·안뜰 정문·니카노르 문루 상단 황금 프리즈 장식 띠
        staticGrp.add(
          createLowPolyMesh(new THREE.BoxGeometry(3.38, 0.18, 3.38), cGoldMain, 0, mountH + 2.66, -22.2, false),
          createLowPolyMesh(new THREE.BoxGeometry(5.2, 0.18, 1.32), cGoldBright, 0, innerH + 3.45, -13.35, false),
          createLowPolyMesh(new THREE.BoxGeometry(6.9, 0.18, 1.72), cGoldBright, 0, innerH + 3.48, -5.2, false)
        );
      }
      if (stage >= 29) {
        // 29공정: 청동 화로 6기 (계단 앞 2 + 상부 안뜰 입구 2 + 성소 앞마당 2) & 30공정: 성스러운 불꽃 점화!
        [
          { lx: -2.4, ly: 0.22,        lz: -29.2, wx: -2.4, wy: by + 0.22,        wz: 42.8 },
          { lx:  2.4, ly: 0.22,        lz: -29.2, wx:  2.4, wy: by + 0.22,        wz: 42.8 },
          { lx: -3.8, ly: mountH + .22, lz: -16.4, wx: -3.8, wy: by + mountH + .22, wz: 55.6 },
          { lx:  3.8, ly: mountH + .22, lz: -16.4, wx:  3.8, wy: by + mountH + .22, wz: 55.6 },
          { lx: -4.2, ly: sBaseY + .22, lz: -3.2,  wx: -4.2, wy: by + sBaseY + .22, wz: 68.8 },
          { lx:  4.2, ly: sBaseY + .22, lz: -3.2,  wx:  4.2, wy: by + sBaseY + .22, wz: 68.8 }
        ].forEach((b) => {
          const bowl = createLowPolyMesh(new THREE.CylinderGeometry(0.40, 0.25, 0.48, 7), cBronze, b.lx, b.ly, b.lz, false);
          staticGrp.add(bowl);
          if (b.ly < 1.0) {
            pushPlat({ minX: b.wx - 0.42, maxX: b.wx + 0.42, minZ: b.wz - 0.42, maxZ: b.wz + 0.42, topY: by + 0.90 });
          } else {
            pushPlat({ minX: b.wx - 0.42, maxX: b.wx + 0.42, minZ: b.wz - 0.42, maxZ: b.wz + 0.42, topY: by + b.ly + 0.72, passUnderY: by + b.ly - 0.55 });
          }
        });
      }

      const wallStartT = (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) ? wallMeshes.length : 0;
      const mergeHerod = (typeof window.mergeTexturedHerodStoneGroup === 'function') ? window.mergeTexturedHerodStoneGroup : null;
      if (retainingGrp.children.length > 0) {
        const retMat = (typeof window.getHerodRetainingWallMaterial === 'function') ? window.getHerodRetainingWallMaterial() : null;
        if (mergeHerod && retMat) mergeHerod(retainingGrp, retMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 3.8, uvScaleV: 3.0, baseY: 0 });
        else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(retainingGrp, { registerWall: true, castShadow: true });
        mGrp.add(retainingGrp);
      }
      if (ashlarGrp.children.length > 0) {
        const ashMat = (typeof window.getHerodAshlarWallMaterial === 'function') ? window.getHerodAshlarWallMaterial() : null;
        if (mergeHerod && ashMat) mergeHerod(ashlarGrp, ashMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 2.8, uvScaleV: 2.3, baseY: 0 });
        else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(ashlarGrp, { registerWall: true, castShadow: true });
        mGrp.add(ashlarGrp);
      }
      if (sanctuaryGrp.children.length > 0) {
        const marMat = (typeof window.getHerodSanctuaryMarbleMaterial === 'function') ? window.getHerodSanctuaryMarbleMaterial() : null;
        if (mergeHerod && marMat) mergeHerod(sanctuaryGrp, marMat, { registerWall: true, castShadow: true, receiveShadow: true, uvScaleU: 3.2, uvScaleV: 2.8, baseY: 5.10 });
        else if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') mergeStaticLowPolyGroupToVertexColor(sanctuaryGrp, { registerWall: true, castShadow: true });
        mGrp.add(sanctuaryGrp);
      }
      if (staticGrp.children.length > 0) {
        if (typeof mergeStaticLowPolyGroupToVertexColor === 'function') {
          mergeStaticLowPolyGroupToVertexColor(staticGrp, { registerWall: true, castShadow: true });
        }
        mGrp.add(staticGrp);
      }
      if (typeof wallMeshes !== 'undefined' && Array.isArray(wallMeshes)) {
        for (let wi = wallStartT; wi < wallMeshes.length; wi++) {
          this._templeDynWallMeshes.push(wallMeshes[wi]);
        }
      }

      // 성전산 내부에 있던 플레이어가 새 공정으로 솟은 기단/계단 속에 끼지 않도록 안전 리프트
      if (typeof playerPos !== 'undefined' && playerPos && playerPos.x >= -19.8 && playerPos.x <= 19.8 && playerPos.z >= 49.0 && playerPos.z <= 85.0) {
        const liftY = (typeof getSupportHeight === 'function')
          ? getSupportHeight(playerPos.x, playerPos.z, playerPos.y + 4.5)
          : (by + curDeckH);
        if (playerPos.y < liftY) {
          playerPos.y = liftY;
          if (typeof lastGroundedY !== 'undefined') lastGroundedY = liftY;
          if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
        }
      }
    },

    _createLowPolyTerracottaFlowerPot(kind = 'anemone', seed = 701) {
      const grp = new THREE.Group();
      const bodyCol = (seed % 2 === 0) ? '#c26533' : '#b85d2e';
      const potBody = createLowPolyMesh(new THREE.CylinderGeometry(0.42, 0.28, 0.48, 8), bodyCol, 0, 0.24, 0, true);
      const potRim = createLowPolyMesh(new THREE.CylinderGeometry(0.47, 0.44, 0.11, 8), '#a55125', 0, 0.46, 0, true);
      const potBand = createLowPolyMesh(new THREE.CylinderGeometry(0.39, 0.37, 0.06, 8), '#96471f', 0, 0.30, 0, false);
      const soil = createLowPolyMesh(new THREE.CylinderGeometry(0.39, 0.39, 0.05, 8), '#4a321d', 0, 0.45, 0, false);
      grp.add(potBody, potRim, potBand, soil);

      if (kind === 'hyssop' && typeof window.createIsraelHyssopShrubGroup === 'function') {
        const fl = window.createIsraelHyssopShrubGroup(0.82, seed);
        fl.position.y = 0.44;
        grp.add(fl);
      } else if (kind === 'anemone' && typeof window.createIsraelAnemoneClusterGroup === 'function') {
        const fl = window.createIsraelAnemoneClusterGroup(0.95, seed);
        fl.position.y = 0.44;
        grp.add(fl);
      } else if (typeof window.createIsraelAnemoneClusterGroup === 'function') {
        const fl = window.createIsraelAnemoneClusterGroup(0.92, seed);
        fl.position.y = 0.44;
        grp.add(fl);
      } else {
        grp.add(createLowPolyMesh(new THREE.IcosahedronGeometry(0.24, 0), '#15803d', 0, 0.56, 0, false));
        grp.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.12, 0), '#ef4444', 0, 0.78, 0, false));
      }
      return grp;
    },

    _createRadialDrapedCanopyMesh(rInner, rOuter, yInner, yOuter, angStart, angEnd, colorHex, sagAmt = 0.28, seed = 801, flapDrop = 0.24) {
      if (typeof THREE === 'undefined') return new THREE.Group();
      const radSegs = 6;
      const angSegs = 5;
      const posList = [];
      const pt = (ir, ia) => {
        const u = ir / radSegs;
        const v = ia / angSegs;
        const ang = angStart + (angEnd - angStart) * v;
        const r = rInner + (rOuter - rInner) * u;
        const baseH = yInner + (yOuter - yInner) * u;
        const sag = Math.sin(u * Math.PI) * (0.45 + Math.sin(v * Math.PI) * 0.55) * sagAmt;
        const ripple = Math.sin(u * 5.2 + v * 4.5 + seed) * 0.025;
        return [Math.cos(ang) * r, baseH - sag + ripple, Math.sin(ang) * r];
      };
      const pushTri = (a, b, c) => {
        posList.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      };
      for (let ir = 0; ir < radSegs; ir++) {
        for (let ia = 0; ia < angSegs; ia++) {
          const p00 = pt(ir, ia);
          const p10 = pt(ir + 1, ia);
          const p11 = pt(ir + 1, ia + 1);
          const p01 = pt(ir, ia + 1);
          pushTri(p00, p10, p11);
          pushTri(p00, p11, p01);
        }
      }
      // 외곽 호 드리워진 처마 플랩 (부드러운 톱니 스캘럽)
      for (let ia = 0; ia < angSegs; ia++) {
        const v0 = ia / angSegs;
        const v1 = (ia + 1) / angSegs;
        const a0 = angStart + (angEnd - angStart) * v0;
        const a1 = angStart + (angEnd - angStart) * v1;
        const top0 = [Math.cos(a0) * rOuter, yOuter, Math.sin(a0) * rOuter];
        const top1 = [Math.cos(a1) * rOuter, yOuter, Math.sin(a1) * rOuter];
        const d0 = flapDrop + (ia % 2) * (flapDrop * 0.28);
        const d1 = flapDrop + ((ia + 1) % 2) * (flapDrop * 0.28);
        const bot0 = [Math.cos(a0) * (rOuter + 0.08), yOuter - d0, Math.sin(a0) * (rOuter + 0.08)];
        const bot1 = [Math.cos(a1) * (rOuter + 0.08), yOuter - d1, Math.sin(a1) * (rOuter + 0.08)];
        pushTri(top0, bot0, bot1);
        pushTri(top0, bot1, top1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    },

    _createTautRopeMesh(p1, p2, radius = 0.052, colorHex = '#a68358', sag = 0.10, segs = 8) {
      const grp = new THREE.Group();
      if (typeof THREE === 'undefined') return grp;
      const up = new THREE.Vector3(0, 1, 0);
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        pts.push(new THREE.Vector3(
          p1.x + (p2.x - p1.x) * t,
          p1.y + (p2.y - p1.y) * t - Math.sin(t * Math.PI) * sag,
          p1.z + (p2.z - p1.z) * t
        ));
      }
      for (let i = 0; i < segs; i++) {
        const a = pts[i], b = pts[i + 1];
        const dir = new THREE.Vector3().subVectors(b, a);
        const len = dir.length();
        if (len < 0.001) continue;
        const segMesh = createLowPolyMesh(
          new THREE.CylinderGeometry(radius, radius, len + 0.012, 5),
          colorHex,
          (a.x + b.x) * 0.5,
          (a.y + b.y) * 0.5,
          (a.z + b.z) * 0.5,
          false
        );
        segMesh.quaternion.setFromUnitVectors(up, dir.normalize());
        grp.add(segMesh);
      }
      grp.userData._tautRope = {
        p1: { x: p1.x, y: p1.y, z: p1.z },
        p2: { x: p2.x, y: p2.y, z: p2.z },
        sag,
        points: pts.map(pt => ({ x: pt.x, y: pt.y, z: pt.z }))
      };
      return grp;
    },

    _createStraightTimberMesh(p1, p2, rBottom = 0.10, rTop = 0.095, colorHex = '#7a5230') {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = Math.max(0.01, dir.length());
      const m = createLowPolyMesh(
        new THREE.CylinderGeometry(rTop, rBottom, len + 0.04, 6),
        colorHex,
        (p1.x + p2.x) * 0.5,
        (p1.y + p2.y) * 0.5,
        (p1.z + p2.z) * 0.5,
        true
      );
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      m.userData._straightTimber = {
        p1: { x: p1.x, y: p1.y, z: p1.z },
        p2: { x: p2.x, y: p2.y, z: p2.z }
      };
      return m;
    },

    buildDecorationsRoot() {
      if (this.decorRootGroup && typeof worldGroup !== 'undefined' && worldGroup) {
        worldGroup.remove(this.decorRootGroup);
      }
      const root = new THREE.Group();
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(root);
      this.decorRootGroup = root;
      this._decorBuiltSig = '';
      this.rebuildDecorationsVisuals();
    },

    rebuildDecorationsVisuals() {
      const root = this.decorRootGroup;
      if (!root) return;
      const sig = this._getDecorSig();
      if (sig === this._decorBuiltSig) return;
      this._decorBuiltSig = sig;

      this._clearDecorDynamicColliders();
      this.decorBraziers = [];
      this._landmarkTreeGroup = null;
      this._landmarkCanopyRopes = [];
      if (!this._registeredBrazierLightSlots) this._registeredBrazierLightSlots = new Set();
      while (root.children.length > 0) {
        const ch = root.children[0];
        root.remove(ch);
        _disposeObjSafe(ch);
      }

      const pushDecorCol = (cBox) => {
        if (typeof colliders !== 'undefined' && Array.isArray(colliders)) {
          colliders.push(cBox);
          this._decorDynColliders.push(cBox);
        }
      };
      const pushDecorPlat = (pObj) => {
        if (typeof platforms !== 'undefined' && Array.isArray(platforms)) {
          platforms.push(pObj);
          this._decorDynPlatforms.push(pObj);
        }
      };

      // 1) 갈릴리 테라코타 꽃길 (1기씩 최대 8기 · 로우 폴리 테라코타 화분 + 외곽 붉은 아네모네/우슬초 에셋)
      // (배포본 상시 낮 전용: 밤 화로 거리 제외)
      const flowerSpots = [
        [-4.6, -34.2, 'anemone'], [4.6, -34.2, 'hyssop'],
        [-4.6, -30.2, 'hyssop'],  [4.6, -30.2, 'anemone'],
        [-4.6,  20.6, 'anemone'], [4.6,  20.6, 'hyssop'],
        [-6.4,  26.8, 'hyssop'],  [6.4,  26.8, 'anemone']
      ];
      const flowerCnt = this.getDecorProgress('decor_flowers').count;
      if (flowerCnt > 0) {
        const fGrp = new THREE.Group();
        for (let i = 0; i < Math.min(flowerCnt, flowerSpots.length); i++) {
          const [fx, fz, kind] = flowerSpots[i];
          const fy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(fx, fz) : 0.25;
          const pot = this._createLowPolyTerracottaFlowerPot(kind, 710 + i * 29);
          pot.position.set(fx, fy, fz);
          pot.rotation.y = (i * 0.85) % (Math.PI * 2);
          fGrp.add(pot);
          pushDecorCol({ minX: fx - 0.44, maxX: fx + 0.44, minZ: fz - 0.44, maxZ: fz + 0.44 });
        }
        root.add(fGrp);
      }

      // 3) 은혜의 거목 랜드마크 (서북쪽 넓은 평지 x=-50.0, z=-28.0 · 1단 돌벤치 -> 2단 돌벤치 -> 초대형 거목 -> 높은 천막 1~3)
      const lmCnt = this.getDecorProgress('decor_landmark_tree').count;
      if (lmCnt > 0) {
        const lx = -50.0, lz = -28.0;
        const ly = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(lx, lz) : 0.15;
        const lmRoot = new THREE.Group();
        lmRoot.position.set(lx, ly, lz);

        const stoneRingGrp = new THREE.Group();
        const stoneCols = ['#efe3ca', '#e3d0ae', '#d5be95', '#e8d8b9', '#cbb286'];
        const lHash = (n) => {
          const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
          return v - Math.floor(v);
        };
        const mkRoundStone = (bw, bh, bd, colHex, x, y, z, ry, sd) => {
          const geo = _createRoundedStoneBlockGeo(bw, bh, bd, sd, 'z');
          const m = createLowPolyMesh(geo, colHex, x, y, z, true);
          m.rotation.y = ry;
          m.userData.uvSeed = sd;
          return m;
        };
        // 원형 거목 기단·벤치·줄기·뿌리 구역에 빈틈없는 원판형 보행 플랫폼 및 충돌체를 생성
        const pushCircularDiscPlats = (radius, topY, segs = 24) => {
          const dz = (2 * radius) / segs;
          for (let i = 0; i < segs; i++) {
            const z0 = -radius + i * dz;
            const z1 = z0 + dz;
            const zInner = (z0 > 0) ? z0 : ((z1 < 0) ? z1 : 0);
            const halfX = Math.sqrt(Math.max(0.04, radius * radius - zInner * zInner));
            pushDecorPlat({
              minX: lx - halfX,
              maxX: lx + halfX,
              minZ: lz + z0 - 0.06,
              maxZ: lz + z1 + 0.06,
              topY
            });
          }
        };
        const pushCircularDiscCols = (radius) => {
          // 얇은 띠 분할은 anti-stuck 탈출 시 인접 띠로 밀릴 수 있어, 원을 360° 감싸는 5개의 동심 박스 조합 사용
          const rRatio = radius / 3.05;
          [
            [2.25, 2.25],
            [2.72, 1.75],
            [1.75, 2.72],
            [3.00, 1.05],
            [1.05, 3.00]
          ].forEach(([hx, hz]) => {
            pushDecorCol({
              minX: lx - hx * rRatio,
              maxX: lx + hx * rRatio,
              minZ: lz - hz * rRatio,
              maxZ: lz + hz * rRatio
            });
          });
        };

        // 1단계: 초대형 원형 모래기단(지름 18m) + 1단 돌벤치(내부 석판 포함) + 동쪽(+X) 3단 돌계단 + 항아리/바구니/발판 소품
        if (lmCnt >= 1) {
          const basePad = createLowPolyMesh(new THREE.CylinderGeometry(8.95, 9.25, 0.44, 24), '#dfd0b1', 0, -0.02, 0, true);
          basePad.receiveShadow = true;
          const innerRim = createLowPolyMesh(new THREE.CylinderGeometry(6.95, 7.15, 0.14, 24), '#d2be98', 0, 0.21, 0, false);
          innerRim.receiveShadow = true;
          const tier1Terrace = createLowPolyMesh(new THREE.CylinderGeometry(5.32, 5.46, 0.48, 24), '#dfd0b1', 0, 0.48, 0, true);
          tier1Terrace.receiveShadow = true;
          lmRoot.add(basePad, innerRim, tier1Terrace);

          // 원형 기단 2겹 + 1단 테라스 전체 빈틈없는 원판형 보행 플랫폼
          pushCircularDiscPlats(9.10, ly + 0.20, 24);
          pushCircularDiscPlats(7.05, ly + 0.28, 24);
          pushCircularDiscPlats(6.00, ly + 0.72, 24);

          // 외측 1단 석조 원형 벤치 (2단 엇갈림 조적 · 동쪽 +X 마을/우물 방향 출입 계단부 개방)
          const r1 = 5.40;
          const cnt1 = 32;
          for (let row = 0; row < 2; row++) {
            const cY = 0.28 + row * 0.29;
            const cH = 0.28;
            for (let i = 0; i < cnt1; i++) {
              const ang = ((i + (row === 1 ? 0.5 : 0)) / cnt1) * Math.PI * 2;
              const diffPosX = Math.atan2(Math.sin(ang), Math.cos(ang));
              if (Math.abs(diffPosX) < 0.38) continue;
              const sd = 800 + row * 41 + i * 7;
              const col = stoneCols[Math.floor(lHash(sd) * stoneCols.length) % stoneCols.length];
              stoneRingGrp.add(mkRoundStone(1.10, cH, 1.18, col, Math.cos(ang) * r1, cY, Math.sin(ang) * r1, -ang + Math.PI * 0.5, sd));
            }
          }
          // 동쪽(+X) 3단 넓은 돌계단 (시각 메쉬와 플랫폼 상단·겹침 1:1 정렬, 1단 테라스 top=+0.72m까지 연속 등반)
          [
            { sx: 6.90, minX: 6.40, maxX: 7.40, topY: 0.36, wZ: 4.20, dX: 0.86, sd: 851 },
            { sx: 6.14, minX: 5.64, maxX: 6.60, topY: 0.54, wZ: 3.98, dX: 0.86, sd: 852 },
            { sx: 5.38, minX: 4.70, maxX: 5.88, topY: 0.72, wZ: 3.76, dX: 0.90, sd: 853 }
          ].forEach((st, si) => {
            stoneRingGrp.add(mkRoundStone(st.dX, 0.26, st.wZ, stoneCols[si % stoneCols.length], st.sx, st.topY - 0.13, 0, 0, st.sd));
            pushDecorPlat({
              minX: lx + st.minX,
              maxX: lx + st.maxX,
              minZ: lz - st.wZ * 0.5,
              maxZ: lz + st.wZ * 0.5,
              topY: ly + st.topY
            });
          });

          // 광장 주변 소품 (대형 테라코타 암포라 2 · 엮은 바구니 2 · 낮은 나무 발판 1 · 조약돌 & 풀포기)
          if (typeof createBuildingAmphoraProp === 'function') {
            const jar1 = createBuildingAmphoraProp(1.25, '#c26533', '#8f471e');
            jar1.position.set(4.20, 0.20, -5.80);
            const jar2 = createBuildingAmphoraProp(1.15, '#b86232', '#7c3a18');
            jar2.position.set(-4.10, 0.20, 5.75);
            lmRoot.add(jar1, jar2);
          }
          [[5.05, -5.15], [-5.15, -4.60]].forEach(([bx, bz], bi) => {
            lmRoot.add(createLowPolyMesh(new THREE.CylinderGeometry(0.36, 0.28, 0.50, 7), bi === 0 ? '#a4753d' : '#946735', bx, 0.45, bz, true));
          });
          lmRoot.add(
            createLowPolyMesh(new THREE.BoxGeometry(0.62, 0.12, 1.65), '#7a4d28', 6.35, 0.56, 3.65, true),
            createLowPolyMesh(new THREE.BoxGeometry(0.54, 0.36, 0.14), '#5c3618', 6.35, 0.34, 3.05, false),
            createLowPolyMesh(new THREE.BoxGeometry(0.54, 0.36, 0.14), '#5c3618', 6.35, 0.34, 4.25, false)
          );
          for (let p = 0; p < 14; p++) {
            const pa = (p / 14) * Math.PI * 2 + 0.25;
            if (Math.abs(Math.atan2(Math.sin(pa), Math.cos(pa))) < 0.38) continue;
            const pr = 7.35 + lHash(900 + p) * 1.10;
            lmRoot.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.22, 0), p % 2 === 0 ? '#b7ad9c' : '#658347', Math.cos(pa) * pr, 0.26, Math.sin(pa) * pr, false));
          }
        }

        // 2단계: 2단 돌벤치 + 초대형 내측 흙 화단 + 전면(+X) 연결 중간 계단
        if (lmCnt >= 2) {
          const r2 = 3.65;
          const cnt2 = 24;
          for (let row = 0; row < 2; row++) {
            const cY = 0.92 + row * 0.29;
            const cH = 0.28;
            for (let i = 0; i < cnt2; i++) {
              const ang = ((i + (row === 1 ? 0.5 : 0)) / cnt2) * Math.PI * 2;
              const diffPosX = Math.atan2(Math.sin(ang), Math.cos(ang));
              if (Math.abs(diffPosX) < 0.42) continue;
              const sd = 920 + row * 37 + i * 9;
              const col = stoneCols[Math.floor(lHash(sd) * stoneCols.length) % stoneCols.length];
              stoneRingGrp.add(mkRoundStone(1.00, cH, 1.04, col, Math.cos(ang) * r2, cY, Math.sin(ang) * r2, -ang + Math.PI * 0.5, sd));
            }
          }
          // 1단에서 2단 앞턱으로 오르는 중간 돌계단 (+X 정면 · 1단/2단 테라스와 완전 겹침 연결)
          stoneRingGrp.add(mkRoundStone(1.25, 0.26, 2.95, stoneCols[1], 3.95, 0.91, 0, 0, 965));

          const planterSoil = createLowPolyMesh(new THREE.CylinderGeometry(2.98, 3.12, 1.05, 18), '#5c432c', 0, 0.62, 0, true);
          const planterTop = createLowPolyMesh(new THREE.CylinderGeometry(2.90, 2.98, 0.16, 18), '#4b3623', 0, 1.12, 0, false);
          lmRoot.add(planterSoil, planterTop);

          // 2단 벤치 · 화단 전체 빈틈없는 원판형 보행 플랫폼 (topY = ly + 1.36)
          pushCircularDiscPlats(4.20, ly + 1.36, 24);
          // 전면 1단 → 2단 연결 중간 턱 플랫폼 (topY = ly + 1.04)
          pushDecorPlat({ minX: lx + 3.20, maxX: lx + 4.85, minZ: lz - 1.65, maxZ: lz + 1.65, topY: ly + 1.04 });
        }

        if (stoneRingGrp.children.length > 0) {
          _mergeTexturedStoneGroup(stoneRingGrp, _getRawLimestoneStoneMaterial(), { registerWall: false, castShadow: true, receiveShadow: true, uvScale: 1.55 });
          lmRoot.add(stoneRingGrp);
        }

        // 3단계: 랜드마크 초대형 고대 로우 폴리 거목 (총 높이 ~20m, 수관 폭 ~21m · 뿌리 8 · 주가지 6 · 다면체 수관 26)
        if (lmCnt >= 3) {
          const treeGrp = new THREE.Group();
          treeGrp.position.set(0, 1.12, 0);

          const barkMain = '#6e5339';
          const barkDark = '#59412b';
          const mkSeg = (a, b, r0, r1, col, sd, flare) => (typeof createBranchSegmentMesh === 'function')
            ? createBranchSegmentMesh(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Vector3(b[0], b[1], b[2]), r0, r1, col, sd, flare)
            : createLowPolyMesh(new THREE.CylinderGeometry(r1, r0, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 6), col, (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5, true);

          // 8개 웅장한 뿌리 지지대
          for (let rIdx = 0; rIdx < 8; rIdx++) {
            const ra = (rIdx / 8) * Math.PI * 2 + 0.22;
            treeGrp.add(mkSeg(
              [Math.cos(ra) * 0.85, 2.95, Math.sin(ra) * 0.85],
              [Math.cos(ra) * 2.72, -0.18, Math.sin(ra) * 2.72],
              0.68, 0.30, rIdx % 2 === 0 ? barkMain : barkDark, 610 + rIdx, false
            ));
          }

          // 중심 거대 뒤틀린 고목 줄기
          if (typeof window.createOrganicWoodTrunkGeo === 'function') {
            const trunkGeo = window.createOrganicWoodTrunkGeo(
              [[0, -0.15, 0], [0.22, 2.35, -0.15], [-0.20, 4.85, 0.18], [0.14, 7.15, -0.10], [0.0, 8.85, 0.04]],
              [1.92, 1.56, 1.38, 1.24, 1.02], 8, 777, true
            );
            treeGrp.add(createLowPolyMesh(trunkGeo, barkMain, 0, 0, 0, true));
          } else {
            treeGrp.add(mkSeg([0, -0.15, 0], [0.0, 8.85, 0.04], 1.88, 1.02, barkMain, 777, true));
          }

          // 6개 굵은 주 가지 + 12개 넓게 뻗은 잔가지 (모두 천막 매듭 y=6.20m 위쪽에서 뻗어 나옴)
          const boughs = [
            { from: [ 0.08, 6.80, -0.04], mid: [-3.40,  9.60, -1.60], tip: [-6.90, 12.20, -3.10], side: [-5.10, 11.75,  1.25] },
            { from: [ 0.08, 7.05,  0.04], mid: [ 3.55,  9.85, -1.35], tip: [ 7.10, 12.40, -2.40], side: [ 4.90, 12.10,  1.80] },
            { from: [ 0.04, 7.30,  0.08], mid: [ 0.90, 10.10,  3.80], tip: [ 1.85, 12.60,  7.10], side: [-2.35, 12.15,  5.60] },
            { from: [-0.08, 7.15, -0.08], mid: [-2.70, 10.25,  3.10], tip: [-5.60, 12.90,  5.30], side: [-4.45, 13.05, -0.65] },
            { from: [ 0.10, 7.65, -0.04], mid: [ 0.45, 11.40, -3.45], tip: [ 0.80, 14.30, -5.80], side: [-2.10, 14.20, -2.80] },
            { from: [-0.04, 8.15,  0.04], mid: [ 2.60, 11.75,  2.75], tip: [ 5.45, 14.10,  5.20], side: [ 0.25, 15.10,  0.40] }
          ];
          boughs.forEach((bg, bi) => {
            treeGrp.add(
              mkSeg(bg.from, bg.mid, 0.78, 0.50, bi % 2 === 0 ? barkMain : barkDark, 810 + bi * 11, false),
              mkSeg(bg.mid, bg.tip, 0.50, 0.24, barkMain, 815 + bi * 11, false),
              mkSeg(bg.mid, bg.side, 0.42, 0.20, barkDark, 819 + bi * 11, false)
            );
          });

          // 26개 풍성한 다면체 올리브·세이지 그린 수관 + 바깥 잔잎 클러스터 (지름 ~21m, 최고 높이 ~20m)
          const leafCols = ['#768e50', '#869e5d', '#647b42', '#93ab6a', '#596e3a'];
          const crownPods = [
            [ 0.00, 16.20,  0.00, 3.60, 2.65, 3.50],
            [-3.20, 14.80, -1.55, 3.10, 2.35, 3.00],
            [ 3.35, 14.65, -1.40, 3.15, 2.40, 3.05],
            [ 0.70, 14.50,  3.55, 3.15, 2.35, 3.10],
            [-2.95, 14.30,  3.10, 2.95, 2.25, 2.90],
            [-6.75, 12.30, -2.95, 2.75, 2.10, 2.70],
            [ 6.95, 12.40, -2.35, 2.80, 2.15, 2.75],
            [ 1.80, 12.60,  6.90, 2.70, 2.08, 2.68],
            [-5.45, 12.90,  5.15, 2.65, 2.05, 2.60],
            [ 5.30, 13.80,  4.95, 2.65, 2.05, 2.60],
            [-5.05, 11.75,  1.20, 2.45, 1.95, 2.45],
            [-2.30, 12.15,  5.55, 2.50, 1.98, 2.50],
            [ 0.75, 14.50, -5.65, 2.75, 2.15, 2.70],
            [-0.55, 16.55,  0.75, 2.85, 2.30, 2.80],
            [ 3.15, 15.60,  2.05, 2.65, 2.10, 2.65],
            [-2.65, 15.70,  1.35, 2.68, 2.12, 2.65],
            [-7.95, 10.65,  0.30, 2.10, 1.65, 2.10],
            [ 7.85, 10.80, -0.35, 2.15, 1.68, 2.15],
            [ 4.25, 10.70,  5.95, 2.05, 1.62, 2.05],
            [-3.95, 13.90, -5.45, 2.40, 1.88, 2.38],
            [ 4.35, 13.75, -5.15, 2.45, 1.90, 2.42],
            [ 0.25, 11.40,  8.10, 2.05, 1.60, 2.05],
            [-0.45, 11.80, -7.85, 2.15, 1.68, 2.12],
            [-7.35, 11.45, -4.60, 1.95, 1.55, 1.95],
            [ 7.40, 11.35,  3.25, 1.98, 1.56, 1.98],
            [ 2.10, 16.05, -2.10, 2.55, 2.05, 2.50]
          ];
          crownPods.forEach(([px, py, pz, rx, ry, rz], ci) => {
            const pod = createLowPolyMesh(new THREE.IcosahedronGeometry(1.0, 0), leafCols[(ci * 3) % leafCols.length], px, py, pz, true);
            pod.scale.set(rx, ry, rz);
            pod.rotation.set(lHash(ci + 10) * 0.5, ci * 0.85, lHash(ci + 30) * 0.4);
            treeGrp.add(pod);
            // 바깥쪽 작은 잎 악센트
            const ang = ci * 1.45;
            const twig = createLowPolyMesh(
              new THREE.DodecahedronGeometry(0.46, 0),
              ci % 2 === 0 ? '#a4ba7a' : '#8da563',
              px + Math.cos(ang) * rx * 0.88, py + 0.35, pz + Math.sin(ang) * rz * 0.88, false
            );
            treeGrp.add(twig);
          });

          if (this._landmarkTreeGrowAnim && this._landmarkTreeGrowAnim.elapsed < this._landmarkTreeGrowAnim.duration) {
            const p = this._landmarkTreeGrowAnim.elapsed / this._landmarkTreeGrowAnim.duration;
            treeGrp.scale.setScalar(0.15 + 0.85 * p);
          }
          lmRoot.add(treeGrp);
          this._landmarkTreeGroup = treeGrp;
          // 거목 중심 줄기 + 8개 뿌리 전체(r <= 2.95m)를 360° 빈틈없이 보호해 기둥·뿌리 속 빠짐 차단
          pushCircularDiscCols(3.05, 18);
        }

        // 4~6단계: 거목 줄기(y=6.20m)에서 뻗어 나오는 캐릭터 키(2.23m)보다 훨씬 높은 대형 방사형 천막 3기 (남·서·북, 처마 하단 ≥ 3.86m)
        if (lmCnt >= 4) {
          const collar = createLowPolyMesh(new THREE.TorusGeometry(1.48, 0.11, 6, 14), '#8d6c46', 0, 6.20, 0, false);
          collar.rotation.x = Math.PI * 0.5;
          lmRoot.add(collar);

          const canopySpecs = [
            { angStart: Math.PI * 0.24, angEnd: Math.PI * 0.74, col: '#e4d4b5', seed: 821 },
            { angStart: Math.PI * 0.78, angEnd: Math.PI * 1.24, col: '#c9925b', seed: 852 },
            { angStart: Math.PI * 1.28, angEnd: Math.PI * 1.78, col: '#d8c49e', seed: 883 }
          ];
          const canopyShow = Math.min(3, lmCnt - 3);
          for (let ci = 0; ci < canopyShow; ci++) {
            const cs = canopySpecs[ci];
            const canopyMesh = this._createRadialDrapedCanopyMesh(1.44, 8.45, 6.26, 4.32, cs.angStart, cs.angEnd, cs.col, 0.46, cs.seed, 0.36);
            lmRoot.add(canopyMesh);

            const poleR = 8.08;
            const poleH = 4.72;
            const pAngles = [cs.angStart, cs.angEnd];
            const polePts = pAngles.map(pa => {
              const px = Math.cos(pa) * poleR;
              const pz = Math.sin(pa) * poleR;
              const pole = createLowPolyMesh(new THREE.CylinderGeometry(0.16, 0.21, poleH, 7), '#6b4628', px, poleH * 0.5 - 0.08, pz, true);
              const wrap = createLowPolyMesh(new THREE.TorusGeometry(0.22, 0.065, 5, 8), '#a68358', px, 4.26, pz, false);
              wrap.rotation.x = Math.PI * 0.5;
              lmRoot.add(pole, wrap);
              pushDecorCol({ minX: lx + px - 0.52, maxX: lx + px + 0.52, minZ: lz + pz - 0.52, maxZ: lz + pz + 0.52 });

              // 나무 줄기 매듭 -> 기둥 상단 밧줄 (좌우 꼬임 없이 팽팽하게, 자연스러운 미세 처짐만 적용)
              const ropeStart = new THREE.Vector3(Math.cos(pa) * 1.42, 6.24, Math.sin(pa) * 1.42);
              const ropeEnd = new THREE.Vector3(px, 4.30, pz);
              const ropeMesh = this._createTautRopeMesh(ropeStart, ropeEnd, 0.052, '#a68358', 0.10, 8);
              lmRoot.add(ropeMesh);
              this._landmarkCanopyRopes.push(ropeMesh);
              return [px, 4.28, pz];
            });
            // 두 기둥을 잇는 외곽 가로목 (일직선 목재 들보)
            const angMid = (cs.angStart + cs.angEnd) * 0.5;
            const midPt = [Math.cos(angMid) * (poleR + 0.16), 4.28, Math.sin(angMid) * (poleR + 0.16)];
            lmRoot.add(
              this._createStraightTimberMesh(new THREE.Vector3(...polePts[0]), new THREE.Vector3(...midPt), 0.105, 0.095, '#7a5230'),
              this._createStraightTimberMesh(new THREE.Vector3(...midPt), new THREE.Vector3(...polePts[1]), 0.095, 0.105, '#7a5230')
            );
          }
        }

        root.add(lmRoot);
      }

      // 4) 잔치집 앞마당 증축 (8단계 순차 조립: 벽1 → 벽2 → 돌담/대문 → 천막 → 돗자리 → 밥상 → 포도주 항아리 → 문 밖 흰 물항아리 6개)
      const feastCnt = this.getDecorProgress('decor_feast_courtyard').count;
      if (feastCnt > 0) {
        if (!this._registeredFeastLightSlots) this._registeredFeastLightSlots = new Set();
        if (!this._decorDynWallMeshes) this._decorDynWallMeshes = [];
        const fcRoot = new THREE.Group();
        const fcWallsGrp = new THREE.Group();
        const getGroundY = (wx, wz) => (typeof getMiracleOpenWorldGroundHeight === 'function')
          ? getMiracleOpenWorldGroundHeight(wx, wz) : 0.25;
        const fcBaseY = getGroundY(59.0, 29.0);
        const mkFSlab = (bw, bh, bd, col, wx, wy, wz, sd, cast = true) => {
          const geo = (typeof createOrganicBoxGeo === 'function')
            ? createOrganicBoxGeo(bw, bh, bd, sd, 0.04, 0.96, 1)
            : new THREE.BoxGeometry(bw, bh, bd);
          const m = createLowPolyMesh(geo, col, wx, wy, wz, cast);
          return m;
        };
        const buildRoundedWallCourse = (grp, x0, x1, z0, z1, wallH, wallThick, seedBase) => {
          const dx = x1 - x0, dz = z1 - z0;
          const span = Math.hypot(dx, dz);
          const rows = Math.max(2, Math.round(wallH / 0.44));
          const cols = Math.max(2, Math.round(span / 0.88));
          const rowH = wallH / rows;
          const blkL = span / cols;
          const angY = Math.atan2(dx, dz);
          const wAxis = (Math.abs(dx) >= Math.abs(dz)) ? 'x' : 'z';
          const stCols = ['#e6d5b8', '#d9c5a2', '#cbb58f', '#dfd0b2', '#ceb995'];
          for (let r = 0; r < rows; r++) {
            const stagger = (r % 2 === 1) ? 0.35 : 0;
            for (let c = 0; c < cols; c++) {
              const t = Math.min(0.98, Math.max(0.02, (c + 0.5 + (stagger - 0.17) * (c === 0 || c === cols - 1 ? 0 : 1)) / cols));
              const wx = x0 + dx * t;
              const wz = z0 + dz * t;
              const gy = getGroundY(wx, wz);
              const bw = (wAxis === 'x') ? Math.max(0.45, blkL * 0.95) : wallThick;
              const bd = (wAxis === 'z') ? Math.max(0.45, blkL * 0.95) : wallThick;
              const geo = (typeof _createRoundedStoneBlockGeo === 'function')
                ? _createRoundedStoneBlockGeo(bw, rowH * 0.95, bd, seedBase + r * 31 + c * 7, (wAxis === 'x') ? 'z' : 'x')
                : new THREE.BoxGeometry(bw, rowH * 0.95, bd);
              const blk = createLowPolyMesh(geo, stCols[(r + c) % stCols.length], wx, gy + r * rowH + rowH * 0.5, wz, true);
              if (Math.abs(dx) > 0.1 && Math.abs(dz) > 0.1) blk.rotation.y = angY;
              grp.add(blk);
            }
          }
          // 상단 마감 캡석
          const midX = (x0 + x1) * 0.5, midZ = (z0 + z1) * 0.5;
          const midY = getGroundY(midX, midZ);
          const capW = (Math.abs(dx) >= Math.abs(dz)) ? span + 0.14 : wallThick + 0.14;
          const capD = (Math.abs(dz) > Math.abs(dx)) ? span + 0.14 : wallThick + 0.14;
          grp.add(mkFSlab(capW, 0.22, capD, '#decba8', midX, midY + wallH + 0.08, midZ, seedBase + 99, true));
        };

        // [1단계] 벽 1 (서측 안뜰 외벽 + 판석 바닥 + 촛불 니치 2개)
        const floorTiles = new THREE.Group();
        const paveCols = ['#cbbba0', '#d6c7ad', '#c0af93', '#d0c0a5'];
        for (let ix = 0; ix < 6; ix++) {
          for (let iz = 0; iz < 3; iz++) {
            const px = 50.2 + ix * 3.55;
            const pz = 25.7 + iz * 2.85;
            const py = getGroundY(px, pz);
            floorTiles.add(mkFSlab(3.38, 0.16, 2.68, paveCols[(ix + iz) % paveCols.length], px, py + 0.04, pz, 1100 + ix * 11 + iz, false));
          }
        }
        fcRoot.add(floorTiles);
        pushDecorPlat({ minX: 48.5, maxX: 71.25, minZ: 24.3, maxZ: 33.1, topY: fcBaseY + 0.12 });

        buildRoundedWallCourse(fcWallsGrp, 48.4, 48.4, 21.6, 33.1, 3.15, 0.68, 1200);
        // 벽 1 안쪽 아치형 감실(니치) 2개
        [26.2, 29.8].forEach((nz, ni) => {
          const ny = getGroundY(48.8, nz);
          fcWallsGrp.add(
            mkFSlab(0.28, 0.92, 0.78, '#7c5c3e', 48.72, ny + 1.48, nz, 1250 + ni, false),
            mkFSlab(0.42, 0.16, 0.88, '#b8a07a', 48.82, ny + 1.02, nz, 1255 + ni, false)
          );
        });
        pushDecorCol({ minX: 47.95, maxX: 48.85, minZ: 21.4, maxZ: 33.4 });

        // [2단계] 벽 2 (북서 연결 벽 + 동남 보조 벽 — 동쪽 2층 계단 통로 z <= 24.5 방해 안 함!)
        if (feastCnt >= 2) {
          buildRoundedWallCourse(fcWallsGrp, 48.4, 57.5, 21.6, 21.6, 3.15, 0.68, 1300);
          // 북서 벽 목재 출입문 & 나무 덧문 장식
          const nwY = getGroundY(52.2, 21.95);
          fcWallsGrp.add(
            mkFSlab(1.28, 2.15, 0.24, '#6b3d1e', 51.8, nwY + 1.08, 21.92, 1340, false),
            mkFSlab(1.56, 0.24, 0.34, '#caa06c', 51.8, nwY + 2.26, 21.92, 1341, false),
            mkFSlab(0.88, 0.92, 0.20, '#7c4722', 54.8, nwY + 1.72, 21.90, 1342, false)
          );
          pushDecorCol({ minX: 48.4, maxX: 57.5, minZ: 21.15, maxZ: 22.05 });

          buildRoundedWallCourse(fcWallsGrp, 71.30, 71.30, 19.6, 33.1, 2.65, 0.66, 1360);
          pushDecorCol({ minX: 70.96, maxX: 71.68, minZ: 19.4, maxZ: 33.4 });
        }

        // [3단계] 돌담 (정면 허리높이 담장 z = 33.1 + 중앙 대문 x in [54.6, 58.6] 4m 개방!)
        if (feastCnt >= 3) {
          buildRoundedWallCourse(fcWallsGrp, 48.4, 54.5, 33.1, 33.1, 1.25, 0.66, 1400);
          buildRoundedWallCourse(fcWallsGrp, 58.7, 71.30, 33.1, 33.1, 1.25, 0.66, 1430);
          // 대문 좌우 석조 문기둥 & 바닥 문지방 디딤돌
          [54.5, 58.7].forEach((px, pi) => {
            const py = getGroundY(px, 33.1);
            fcWallsGrp.add(
              mkFSlab(0.94, 1.72, 0.90, '#d9c5a2', px, py + 0.86, 33.1, 1460 + pi, true),
              mkFSlab(1.06, 0.24, 1.02, '#e8d7ba', px, py + 1.82, 33.1, 1464 + pi, true)
            );
          });
          fcRoot.add(mkFSlab(3.6, 0.14, 1.15, '#cbb58f', 56.6, getGroundY(56.6, 33.1) + 0.05, 33.1, 1470, false));
          pushDecorCol({ minX: 48.2, maxX: 54.9, minZ: 32.65, maxZ: 33.55 });
          pushDecorCol({ minX: 58.3, maxX: 71.55, minZ: 32.65, maxZ: 33.55 });
        }

        // [4단계] 천막 (안뜰 그늘 천막 3기 · 지면 밀착 나무 기둥)
        if (feastCnt >= 4) {
          const fcCanopies = [
            { cx: 51.0, cz: 24.6, w: 4.4, d: 3.1, poleX: 52.95, tiltDir: 1,  tone: 0, sd: 1500 },
            { cx: 51.0, cz: 28.8, w: 4.4, d: 3.1, poleX: 52.95, tiltDir: 1,  tone: 1, sd: 1515 },
            { cx: 67.3, cz: 28.8, w: 4.8, d: 3.8, poleX: 65.15, tiltDir: -1, tone: 2, sd: 1530 }
          ];
          fcCanopies.forEach(cn => {
            const cy = getGroundY(cn.cx, cn.cz) + 0.10;
            const cMesh = _createDrapedCanopyMesh(cn.d, cn.w, _getBurlapAwningMaterial(cn.tone), cn.sd, 0.18);
            cMesh.rotation.y = cn.tiltDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
            cMesh.rotation.z = cn.tiltDir * -0.10;
            cMesh.position.set(cn.cx, cy + 2.55, cn.cz);
            fcWallsGrp.add(cMesh);

            [-cn.d * 0.44, cn.d * 0.44].forEach(dz => {
              const py = getGroundY(cn.poleX, cn.cz + dz);
              const pole = createLowPolyMesh(new THREE.CylinderGeometry(0.085, 0.105, 2.65, 6), '#6b4226', cn.poleX, py + 1.32, cn.cz + dz, true);
              fcRoot.add(pole);
              pushDecorCol({ minX: cn.poleX - 0.18, maxX: cn.poleX + 0.18, minZ: cn.cz + dz - 0.18, maxZ: cn.cz + dz + 0.18 });
            });
            const beam = createLowPolyMesh(new THREE.CylinderGeometry(0.075, 0.085, cn.d + 0.25, 6), '#5c3114', cn.poleX, cy + 2.52, cn.cz, true);
            beam.rotation.x = Math.PI * 0.5;
            fcRoot.add(beam);
          });
        }

        const feastBayCenters = [
          { x: 50.9, z: 24.6, rot: Math.PI * 0.5, sd: 1600 },
          { x: 50.9, z: 28.8, rot: Math.PI * 0.5, sd: 1630 },
          { x: 67.3, z: 28.8, rot: Math.PI * 0.5, sd: 1660 }
        ];

        // [5단계] 돗자리 (갈대 돗자리 3기 & 색색 방석 12개)
        if (feastCnt >= 5) {
          const cushCols = ['#b91c1c', '#1d4ed8', '#d97706', '#15803d'];
          feastBayCenters.forEach((bay, bi) => {
            const byMat = getGroundY(bay.x, bay.z) + 0.12;
            const matBase = createLowPolyMesh(new THREE.BoxGeometry(3.2, 0.05, 2.7), '#ceb27a', bay.x, byMat + 0.02, bay.z, false);
            const matTrim = createLowPolyMesh(new THREE.BoxGeometry(2.6, 0.055, 2.1), '#a67b43', bay.x, byMat + 0.025, bay.z, false);
            fcRoot.add(matBase, matTrim);
            [[-1.05, -0.78], [1.05, -0.78], [-1.05, 0.78], [1.05, 0.78]].forEach(([ox, oz], ci) => {
              const cush = createLowPolyMesh(new THREE.BoxGeometry(0.56, 0.14, 0.52), cushCols[(bi + ci) % cushCols.length], bay.x + ox, byMat + 0.10, bay.z + oz, false);
              cush.rotation.y = (ci % 2 === 0 ? 0.08 : -0.08);
              fcRoot.add(cush);
            });
          });
        }

        // [6단계] 밥상 (잔치 밥상 3기 & 빵 · 포도 · 로스트 접시 · 잔)
        if (feastCnt >= 6) {
          feastBayCenters.forEach((bay, bi) => {
            const btY = getGroundY(bay.x, bay.z) + 0.12;
            fcRoot.add(mkFSlab(1.85, 0.10, 1.05, '#854d0e', bay.x, btY + 0.44, bay.z, 1700 + bi * 10, true));
            [[-0.78, -0.38], [0.78, -0.38], [-0.78, 0.38], [0.78, 0.38]].forEach(([lx, lz]) => {
              fcRoot.add(createLowPolyMesh(new THREE.CylinderGeometry(0.05, 0.065, 0.42, 6), '#5c2d0c', bay.x + lx, btY + 0.21, bay.z + lz, false));
            });
            // 나무 쟁반 + 빵 덩어리 + 포도 + 금빛 잔 2개
            fcRoot.add(
              createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.28, 0.06, 7), '#c29058', bay.x, btY + 0.52, bay.z, false),
              createLowPolyMesh(new THREE.DodecahedronGeometry(0.18, 0), '#d97706', bay.x - 0.52, btY + 0.56, bay.z - 0.12, false),
              createLowPolyMesh(new THREE.IcosahedronGeometry(0.14, 0), '#7e22ce', bay.x + 0.48, btY + 0.55, bay.z + 0.12, false),
              createLowPolyMesh(new THREE.CylinderGeometry(0.075, 0.055, 0.18, 6), '#facc15', bay.x - 0.42, btY + 0.58, bay.z + 0.24, false),
              createLowPolyMesh(new THREE.CylinderGeometry(0.064, 0.064, 0.022, 6), '#9d174d', bay.x - 0.42, btY + 0.675, bay.z + 0.24, false),
              createLowPolyMesh(new THREE.CylinderGeometry(0.075, 0.055, 0.18, 6), '#facc15', bay.x + 0.42, btY + 0.58, bay.z - 0.24, false),
              createLowPolyMesh(new THREE.CylinderGeometry(0.064, 0.064, 0.022, 6), '#9d174d', bay.x + 0.42, btY + 0.675, bay.z - 0.24, false)
            );
            pushDecorCol({ minX: bay.x - 0.96, maxX: bay.x + 0.96, minZ: bay.z - 0.56, maxZ: bay.z + 0.56 });
          });
        }

        // [7단계] 포도주 항아리 (나무 삼각대 위 포도주 대야 + 국자 + 적갈색 포도주 항아리 4기)
        if (feastCnt >= 7) {
          const kx = 61.6, kz = 32.0;
          const ky = getGroundY(kx, kz) + 0.12;
          _buildWineBasinAssembly(
            fcRoot, kx, ky, kz,
            createLowPolyMesh,
            (w, h, d, col, x, y, z, s) => mkFSlab(w, h, d, col, x, y, z, s, false),
            1780
          );
          pushDecorCol({ minX: kx - 0.58, maxX: kx + 0.58, minZ: kz - 0.52, maxZ: kz + 0.52 });

          [
            { x: 60.2, z: 32.15, sc: 0.92 },
            { x: 62.9, z: 32.15, sc: 0.96 },
            { x: 63.9, z: 32.25, sc: 0.85 },
            { x: 64.9, z: 32.10, sc: 0.78 }
          ].forEach((wj, wi) => {
            const wy = getGroundY(wj.x, wj.z) + 0.12;
            if (typeof createBuildingAmphoraProp === 'function') {
              const amph = createBuildingAmphoraProp(wj.sc, wi % 2 === 0 ? '#b85d2e' : '#c26533', '#7c3a18', WINE_JAR_OPTS);
              amph.position.set(wj.x, wy, wj.z);
              fcRoot.add(amph);
            } else {
              fcRoot.add(createLowPolyMesh(new THREE.CylinderGeometry(0.28 * wj.sc, 0.22 * wj.sc, 0.78 * wj.sc, 7), '#c26533', wj.x, wy + 0.38 * wj.sc, wj.z, true));
            }
          });
        }

        // [8단계] 문 밖 물 항아리 (흰색 정결 예식 돌항아리 6개 + 놋대야 2개 + 접힌 흰 수건)
        if (feastCnt >= 8) {
          const whiteJarSpots = [
            { x: 50.8, z: 34.05, sc: 1.08 },
            { x: 51.9, z: 34.25, sc: 0.94 },
            { x: 53.0, z: 34.02, sc: 1.12 },
            { x: 53.9, z: 34.35, sc: 0.88 },
            { x: 59.5, z: 34.08, sc: 1.05 },
            { x: 60.5, z: 34.22, sc: 0.92 }
          ];
          whiteJarSpots.forEach((js, ji) => {
            const jy = getGroundY(js.x, js.z);
            const bodyCol = (ji % 2 === 0) ? '#f1ece1' : '#e6dfd1';
            const rimCol = '#d5ccbc';
            if (typeof createBuildingAmphoraProp === 'function') {
              const jar = createBuildingAmphoraProp(js.sc, bodyCol, rimCol);
              jar.position.set(js.x, jy, js.z);
              fcRoot.add(jar);
            } else {
              fcRoot.add(
                createLowPolyMesh(new THREE.CylinderGeometry(0.26 * js.sc, 0.34 * js.sc, 0.68 * js.sc, 7), bodyCol, js.x, jy + 0.34 * js.sc, js.z, true),
                createLowPolyMesh(new THREE.CylinderGeometry(0.18 * js.sc, 0.24 * js.sc, 0.24 * js.sc, 7), rimCol, js.x, jy + 0.76 * js.sc, js.z, true)
              );
            }
            pushDecorCol({ minX: js.x - 0.38, maxX: js.x + 0.38, minZ: js.z - 0.38, maxZ: js.z + 0.38 });
          });
          // 문 앞 놋대야 2개 + 대문 동측 문기둥 위 접힌 흰 수건
          [
            { x: 51.4, z: 34.95 },
            { x: 59.9, z: 34.90 }
          ].forEach((bs, bi) => {
            const byB = getGroundY(bs.x, bs.z);
            fcRoot.add(
              createLowPolyMesh(new THREE.CylinderGeometry(0.36, 0.24, 0.22, 8), '#b45309', bs.x, byB + 0.11, bs.z, true),
              createLowPolyMesh(new THREE.CylinderGeometry(0.30, 0.30, 0.04, 8), '#38bdf8', bs.x, byB + 0.19, bs.z, false)
            );
          });
          const towelY = getGroundY(58.7, 33.1) + 1.98;
          fcRoot.add(
            mkFSlab(0.56, 0.08, 0.44, '#f8fafc', 58.7, towelY, 33.1, 1890, false),
            mkFSlab(0.52, 0.08, 0.40, '#e2e8f0', 58.7, towelY + 0.08, 33.1, 1891, false)
          );
        }

        fcRoot.add(fcWallsGrp);
        this._registerObjectWallMeshes(fcWallsGrp, this._decorDynWallMeshes);
        root.add(fcRoot);
      }

      // 5) 반석 위의 집 실내 가구 (6단계: 1층 양탄자 · 1층 식탁 · 1층 토기 선반 · 1층 등잔대&악기 · 2층 다락 책상/책장 · 2층 테라스 벤치&화분)
      const intCnt = this.getDecorProgress('decor_house_interior').count;
      if (intCnt > 0) {
        if (!this._registeredInteriorLightSlots) this._registeredInteriorLightSlots = new Set();
        const intRoot = new THREE.Group();
        const rProj = PROJECTS.rock_house;
        const hcx = rProj.pos.x, hcz = rProj.pos.z;
        const hBy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(hcx, hcz) : 0.25;
        const hBaseY = hBy + 0.80;
        const f1Y = hBaseY + 0.25;  // 1층 실내 바닥 높이 (by + 1.05)
        const f2Y = hBaseY + 4.25;  // 2층 다락/테라스 바닥 높이 (by + 5.05)
        const hw = 11.2, hd = 8.4, wallT = 0.62, rCx = -1.6;
        const mkISlab = (bw, bh, bd, col, wx, wy, wz, sd, cast = true) => {
          const geo = (typeof createOrganicBoxGeo === 'function')
            ? createOrganicBoxGeo(bw, bh, bd, sd, 0.03, 0.97, 1)
            : new THREE.BoxGeometry(bw, bh, bd);
          return createLowPolyMesh(geo, col, wx, wy, wz, cast);
        };

        // [1단계] 1층 직조 양탄자 & 방석
        intRoot.add(
          mkISlab(4.8, 0.05, 3.6, '#9a3412', hcx + 0.1, f1Y + 0.03, hcz + 0.4, 2100, false),
          mkISlab(3.8, 0.06, 2.7, '#d97706', hcx + 0.1, f1Y + 0.04, hcz + 0.4, 2101, false),
          mkISlab(2.2, 0.06, 1.4, '#fde68a', hcx + 0.1, f1Y + 0.05, hcz + 0.4, 2102, false)
        );
        [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]].forEach(([ox, oz], ci) => {
          const cols = ['#b91c1c', '#1e40af', '#15803d', '#ca8a04'];
          intRoot.add(createLowPolyMesh(new THREE.BoxGeometry(0.54, 0.14, 0.50), cols[ci % cols.length], hcx + 0.1 + ox, f1Y + 0.10, hcz + 0.4 + oz, false));
        });

        // [2단계] 1층 긴 교제 식탁 & 벤치 (서측 벽 곁)
        if (intCnt >= 2) {
          const tx = hcx - 3.55, tz = hcz;
          intRoot.add(mkISlab(1.20, 0.16, 3.6, '#854d0e', tx, f1Y + 0.78, tz, 2200, true));
          [[-0.45, -1.4], [0.45, -1.4], [-0.45, 1.4], [0.45, 1.4]].forEach(([lx, lz]) => {
            intRoot.add(createLowPolyMesh(new THREE.CylinderGeometry(0.06, 0.075, 0.76, 6), '#5c2d0c', tx + lx, f1Y + 0.38, tz + lz, false));
          });
          const loaf = createLowPolyMesh(new THREE.DodecahedronGeometry(0.24, 0), '#d97706', tx, f1Y + 0.96, tz - 0.5, false);
          loaf.scale.set(1.1, 0.55, 1.45);
          const chalice = createLowPolyMesh(new THREE.CylinderGeometry(0.10, 0.07, 0.28, 6), '#facc15', tx, f1Y + 1.00, tz + 0.45, false);
          intRoot.add(loaf, chalice);
          // 1층 나무 벤치 2개
          [tx + 0.95, tx - 0.92].forEach((bxPos, bi) => {
            intRoot.add(
              mkISlab(0.42, 0.08, 2.8, '#7c4722', bxPos, f1Y + 0.42, tz, 2210 + bi, false),
              createLowPolyMesh(new THREE.BoxGeometry(0.32, 0.38, 0.12), '#5c2d0c', bxPos, f1Y + 0.20, tz - 1.15, false),
              createLowPolyMesh(new THREE.BoxGeometry(0.32, 0.38, 0.12), '#5c2d0c', bxPos, f1Y + 0.20, tz + 1.15, false)
            );
          });
          pushDecorPlat({ minX: tx - 0.66, maxX: tx + 0.66, minZ: tz - 1.85, maxZ: tz + 1.85, topY: f1Y + 0.88 });
        }

        // [3단계] 1층 토기 선반 & 저장 항아리 (동측 벽 곁)
        if (intCnt >= 3) {
          const sx = hcx + hw * 0.5 - wallT - 0.48;
          intRoot.add(
            mkISlab(0.68, 1.65, 0.14, '#6b4226', sx, f1Y + 0.82, hcz - 3.05, 2300, false),
            mkISlab(0.68, 1.65, 0.14, '#6b4226', sx, f1Y + 0.82, hcz - 1.35, 2301, false),
            mkISlab(0.70, 0.10, 1.85, '#854d0e', sx, f1Y + 0.78, hcz - 2.20, 2302, false),
            mkISlab(0.70, 0.10, 1.85, '#854d0e', sx, f1Y + 1.48, hcz - 2.20, 2303, false)
          );
          if (typeof createBuildingAmphoraProp === 'function') {
            const amp1 = createBuildingAmphoraProp(0.92, '#c26533', '#8f471e');
            amp1.position.set(sx, f1Y, hcz + 0.45);
            const amp2 = createBuildingAmphoraProp(0.78, '#d97706', '#92400e');
            amp2.position.set(sx - 0.1, f1Y, hcz + 1.55);
            intRoot.add(amp1, amp2);
          }
          intRoot.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.14, 0.10, 0.34, 6), '#b45309', sx, f1Y + 1.00, hcz - 2.55, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.16, 0.12, 0.30, 6), '#f1ece1', sx, f1Y + 1.68, hcz - 1.85, false)
          );
          pushDecorPlat({ minX: sx - 0.40, maxX: sx + 0.40, minZ: hcz - 3.18, maxZ: hcz - 1.22, topY: f1Y + 1.68, wallOnly: true });
        }

        // [4단계] 1층 청동 등잔대(장식 소품) & 악기 코너
        if (intCnt >= 4) {
          [-1.55, 1.55].forEach((lxOff) => {
            const lx = hcx + lxOff, lz = hcz - hd * 0.5 + wallT + 0.65;
            intRoot.add(
              createLowPolyMesh(new THREE.CylinderGeometry(0.14, 0.22, 0.12, 6), '#92400e', lx, f1Y + 0.06, lz, false),
              createLowPolyMesh(new THREE.CylinderGeometry(0.055, 0.075, 1.38, 6), '#b45309', lx, f1Y + 0.75, lz, false),
              createLowPolyMesh(new THREE.CylinderGeometry(0.20, 0.12, 0.14, 7), '#d97706', lx, f1Y + 1.46, lz, false)
            );
          });
          // 남동 실내 스툴 + 나무 하프(키노르) & 소고
          const mx = hcx + 3.6, mz = hcz + 2.4;
          intRoot.add(
            createLowPolyMesh(new THREE.CylinderGeometry(0.32, 0.28, 0.42, 6), '#7c4722', mx, f1Y + 0.21, mz, false),
            createLowPolyMesh(new THREE.BoxGeometry(0.46, 0.14, 0.10), '#b45309', mx, f1Y + 0.48, mz, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 5), '#9a6533', mx - 0.18, f1Y + 0.78, mz, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 5), '#9a6533', mx + 0.18, f1Y + 0.78, mz, false),
            createLowPolyMesh(new THREE.BoxGeometry(0.44, 0.08, 0.08), '#d97706', mx, f1Y + 1.08, mz, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), '#e8d7ba', mx - 0.65, f1Y + 0.05, mz - 0.2, false)
          );
        }

        // [5단계] 2층 다락방 양탄자 · 말씀 책상 · 두루마리 책장
        if (intCnt >= 5) {
          const ux = hcx + rCx;
          intRoot.add(
            createLowPolyMesh(new THREE.BoxGeometry(3.8, 0.05, 3.4), '#1d4ed8', ux - 0.1, f2Y + 0.04, hcz, false),
            createLowPolyMesh(new THREE.BoxGeometry(2.6, 0.055, 2.2), '#facc15', ux - 0.1, f2Y + 0.045, hcz, false),
            mkISlab(1.1, 0.42, 2.8, '#6b4226', ux - 1.8, f2Y + 0.24, hcz, 2500, true),
            // 말씀 두루마리 2개
            createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.56, 6), '#fef3c7', ux - 1.8, f2Y + 0.50, hcz - 0.4, false),
            createLowPolyMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.48, 6), '#fde68a', ux - 1.8, f2Y + 0.50, hcz + 0.5, false),
            // 북측 2층 말씀 책장
            mkISlab(2.4, 1.85, 0.48, '#5c3114', ux + 0.2, f2Y + 0.94, hcz - 2.35, 2510, true),
            mkISlab(2.1, 0.08, 0.42, '#854d0e', ux + 0.2, f2Y + 0.72, hcz - 2.30, 2511, false),
            mkISlab(2.1, 0.08, 0.42, '#854d0e', ux + 0.2, f2Y + 1.28, hcz - 2.30, 2512, false)
          );
          for (let sr = 0; sr < 5; sr++) {
            const scroll = createLowPolyMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 6), sr % 2 === 0 ? '#fef3c7' : '#e4d4b5', ux - 0.5 + sr * 0.36, f2Y + 0.84, hcz - 2.28, false);
            scroll.rotation.x = Math.PI * 0.5;
            intRoot.add(scroll);
          }
          pushDecorPlat({ minX: ux - 2.38, maxX: ux - 1.22, minZ: hcz - 1.44, maxZ: hcz + 1.44, topY: f2Y + 0.50, passUnderY: f2Y - 0.35 });
          pushDecorPlat({ minX: ux - 1.04, maxX: ux + 1.44, minZ: hcz - 2.60, maxZ: hcz - 2.07, topY: f2Y + 1.90, passUnderY: f2Y - 0.35, wallOnly: true });
        }

        // [6단계] 2층 테라스 벤치 & 미니 화분
        if (intCnt >= 6) {
          if (typeof createOrganicTerraceBench === 'function') {
            const tb = createOrganicTerraceBench('#6b4226', 2600);
            tb.rotation.y = Math.PI * 0.5;
            tb.position.set(hcx + hw * 0.5 - 0.9, f2Y, hcz + hd * 0.24);
            intRoot.add(tb);
          } else {
            intRoot.add(mkISlab(0.65, 0.46, 1.85, '#6b4226', hcx + hw * 0.5 - 0.9, f2Y + 0.23, hcz + hd * 0.24, 2601, true));
          }
          [hcz - 2.9, hcz + 3.1].forEach((pz, pi) => {
            const pot = this._createLowPolyTerracottaFlowerPot(pi % 2 === 0 ? 'anemone' : 'hyssop', 2620 + pi);
            pot.scale.setScalar(0.72);
            pot.position.set(hcx + hw * 0.5 - 0.95, f2Y, pz);
            intRoot.add(pot);
          });
        }

        root.add(intRoot);
      }
    },

    updateBulletinBoardTexture() {
      const doneCnt = this.getUnlockedFootprintCount();
      const totalCnt = this.getTotalActiveFootprints();
      const econ = this.getEconomySummary();

      const drawWoodPlankBg = (ctx, titleLeft, titleRight) => {
        // 백회칠 가로 나무 판자 바탕 + 판자 이음선·나무결
        ctx.fillStyle = '#ddd3c0';
        ctx.fillRect(0, 0, 640, 384);
        const pCols = ['#eae2d3', '#dfd5c3', '#e5dccb', '#d9ceb9', '#e7dfd0', '#dbd0bc'];
        for (let r = 0; r < 6; r++) {
          const y0 = r * 64;
          ctx.fillStyle = pCols[r % pCols.length];
          ctx.fillRect(0, y0, 640, 61);
          ctx.fillStyle = 'rgba(110, 82, 52, 0.24)';
          ctx.fillRect(0, y0 + 61, 640, 3);
          ctx.fillStyle = 'rgba(130, 98, 64, 0.09)';
          for (let g = 0; g < 3; g++) {
            ctx.fillRect(28 + ((r * 73 + g * 191) % 210), y0 + 14 + g * 15, 160, 2);
          }
        }
        // 상단 나무 띠 배너
        ctx.fillStyle = '#5f3b21';
        ctx.fillRect(14, 12, 612, 46);
        ctx.strokeStyle = '#c59657';
        ctx.lineWidth = 3;
        ctx.strokeRect(15.5, 13.5, 609, 43);

        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 23px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(titleLeft, 28, 43);

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(titleRight, 610, 42);
      };

      const drawPinnedParchment = (ctx, x, y, w, h, hasScrollRods) => {
        ctx.fillStyle = 'rgba(62, 42, 24, 0.25)';
        ctx.fillRect(x + 4, y + 5, w, h);
        ctx.fillStyle = '#f8ecd0';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#c2a472';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, w, h);
        if (hasScrollRods) {
          ctx.fillStyle = '#6d472a';
          ctx.fillRect(x - 10, y - 6, w + 20, 12);
          ctx.fillRect(x - 10, y + h - 6, w + 20, 12);
        }
        ctx.fillStyle = '#8b5e34';
        ctx.beginPath(); ctx.arc(x + 14, y + 14, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + w - 14, y + 14, 4.5, 0, Math.PI * 2); ctx.fill();
      };

      // 1) 📋 마을 공동 과업 게시판 캔버스
      const tasksCv = this.bulletinTasksCanvas;
      if (tasksCv) {
        const rSum = this.getVillageRatingSummary();
        const buildSig = PROJECT_ORDER.map(pid => {
          const p = this.getBuildProgress(pid);
          return `${pid}:${p.wood}/${p.stone}/${p.stage}`;
        }).join(',');
        const decorSig = this._getDecorSig();
        const stockSig = SHOPS_ORDER.map(sid => econ.stockByShop[sid] || 0).join(',');
        const tasksSig = `${this.roomId}|${doneCnt}|${econ.availableTalents}|${econ.offeredToTemple}|${econ.templePct}|${rSum.totalScore}|${buildSig}|${decorSig}|${stockSig}`;
        if (tasksSig !== this._bulletinTasksSig) {
          this._bulletinTasksSig = tasksSig;
          const ctx = tasksCv.getContext('2d');
          if (ctx) {
            drawWoodPlankBg(ctx, `📋 [${this.roomId}] 마을 공동 과업`, `${rSum.stars} ${rSum.totalScore}점 · 완공 ${doneCnt}/${totalCnt} · 🪙${econ.availableTalents}`);

            // 좌측 양피지: 반석 위의 집 + 상점 4곳
            drawPinnedParchment(ctx, 20, 72, 294, 294, false);
            ctx.textAlign = 'left';
            ctx.fillStyle = '#5c3114';
            ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
            ctx.fillText('🏗️ 마을 건축 · 상점 4종', 34, 102);

            const leftList = [
              { id: 'rock_house', short: '🏠 반석 집' },
              { id: 'shop_milk',  short: '🥛 양젖가게' },
              { id: 'shop_fish',  short: '🐟 생선가게' },
              { id: 'shop_grain', short: '🌾 곡물가게' },
              { id: 'shop_cloth', short: '🧶 옷가게' }
            ];
            leftList.forEach((it, idx) => {
              const pr = this.getBuildProgress(it.id);
              const ry = 132 + idx * 45;
              ctx.fillStyle = pr.completed ? '#e6f5ea' : '#f1e3c3';
              ctx.fillRect(32, ry - 20, 270, 36);
              ctx.fillStyle = '#291a0d';
              ctx.font = 'bold 16px "Malgun Gothic", sans-serif';
              ctx.textAlign = 'left';
              ctx.fillText(it.short, 40, ry + 4);
              ctx.textAlign = 'right';
              if (pr.completed) {
                ctx.fillStyle = '#047857';
                const stk = (it.id === 'rock_house') ? '✅ 완공' : `✅ 진열 ${econ.stockByShop[it.id] || 0}`;
                ctx.fillText(stk, 294, ry + 4);
              } else {
                ctx.fillStyle = '#92400e';
                ctx.fillText(`🪵${pr.wood}/${pr.woodReq} 🪨${pr.stone}/${pr.stoneReq}`, 294, ry + 4);
              }
            });

            // 우측 양피지: 예루살렘 성전 + 마을·잔치집·실내 꾸미기 5종
            drawPinnedParchment(ctx, 326, 72, 294, 294, false);
            ctx.textAlign = 'left';
            ctx.fillStyle = '#5c3114';
            ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
            ctx.fillText('⛪ 성전 · 공방 꾸미기', 340, 100);

            ctx.fillStyle = econ.templeCompleted ? '#e6f5ea' : '#fef3c7';
            ctx.fillRect(338, 108, 270, 44);
            ctx.fillStyle = '#291a0d';
            ctx.font = 'bold 15px "Malgun Gothic", sans-serif';
            ctx.fillText('⛪ 예루살렘 성전', 346, 127);
            ctx.textAlign = 'right';
            ctx.fillStyle = econ.templeCompleted ? '#047857' : '#b45309';
            ctx.fillText(econ.templeCompleted ? '✅ 완공!' : `${econ.templeStage}/${TEMPLE_MAX_STAGE} · ${econ.templePct}%`, 600, 127);
            ctx.fillStyle = '#d6c3a1';
            ctx.fillRect(346, 136, 252, 9);
            ctx.fillStyle = econ.templeCompleted ? '#10b981' : '#d97706';
            ctx.fillRect(346, 136, Math.round(252 * Math.min(100, econ.templePct || 0) / 100), 9);

            DECOR_ORDER.forEach((did, di) => {
              const d = DECORATIONS[did];
              const prog = this.getDecorProgress(did);
              const ry = 176 + di * 37;
              ctx.fillStyle = prog.completed ? '#e6f5ea' : '#f1e3c3';
              ctx.fillRect(338, ry - 15, 270, 31);
              ctx.textAlign = 'left';
              ctx.fillStyle = '#291a0d';
              ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
              const dLabel = `${d.icon} ${d.name}`;
              ctx.fillText(dLabel.length > 13 ? dLabel.slice(0, 12) + '…' : dLabel, 346, ry + 5);
              ctx.textAlign = 'right';
              ctx.fillStyle = prog.completed ? '#047857' : '#92400e';
              ctx.fillText(prog.completed ? '✅ 완료' : `${prog.count}/${prog.maxSteps} · 🪙${prog.nextStepCost}`, 600, ry + 5);
            });

            if (this.bulletinTasksTexture) this.bulletinTasksTexture.needsUpdate = true;
          }
        }
      }

      // 2) 💬 현재 마을 소식 게시판 캔버스
      const newsCv = this.bulletinNewsCanvas;
      if (newsCv) {
        const topNews = this.news.slice(0, 4);
        const newsSig = `${this.roomId}|${econ.availableTalents}|${topNews.map(n => `${n.id}:${n.ts || 0}`).join(',')}`;
        if (newsSig !== this._bulletinNewsSig) {
          this._bulletinNewsSig = newsSig;
          this._bulletinSig = newsSig;
          const ctx = newsCv.getContext('2d');
          if (ctx) {
            drawWoodPlankBg(ctx, `💬 [${this.roomId}] 현재 마을 소식`, `실시간 기록 · 🪙${econ.availableTalents}`);
            drawPinnedParchment(ctx, 26, 76, 588, 286, true);

            const fmtAge = (ts) => {
              if (!ts) return '방금';
              const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
              if (diffSec < 60) return '방금';
              if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
              return `${Math.floor(diffSec / 3600)}시간 전`;
            };

            ctx.textAlign = 'left';
            if (topNews.length === 0) {
              ctx.fillStyle = '#5c3114';
              ctx.font = 'bold 21px "Malgun Gothic", sans-serif';
              ctx.fillText('🌿 아직 기록된 마을 소식이 없어요.', 50, 148);
              ctx.fillStyle = '#475569';
              ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
              ctx.fillText('🧱 친구들과 반석 위의 집·상점 4곳을 지어 보세요!', 50, 198);
              ctx.fillText('🛍️ 상점에 물건을 채우면 마르다·나사로가 찾아옵니다!', 50, 240);
              ctx.fillStyle = '#0369a1';
              ctx.fillText('📜 모든 거래와 건축 소식이 이곳에 실시간 기록됩니다.', 50, 290);
            } else {
              topNews.forEach((n, idx) => {
                const ry = 122 + idx * 62;
                ctx.fillStyle = idx % 2 === 0 ? '#f3e4c3' : '#ece0ca';
                ctx.fillRect(42, ry - 26, 556, 50);
                ctx.fillStyle = '#2c1b0e';
                ctx.font = 'bold 18px "Malgun Gothic", sans-serif';
                ctx.textAlign = 'left';
                const line = `${n.icon || '💬'} ${n.text || ''}`;
                ctx.fillText(line.length > 29 ? line.slice(0, 28) + '…' : line, 54, ry + 5);
                ctx.fillStyle = '#7c5633';
                ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
                ctx.textAlign = 'right';
                ctx.fillText(fmtAge(n.ts), 584, ry + 4);
              });
            }
            if (this.bulletinNewsTexture) this.bulletinNewsTexture.needsUpdate = true;
          }
        }
      }
    },

    updateAllWorldLabels() {
      const econ = this.getEconomySummary();
      if (this.houseLabel) {
        const pr = this.getBuildProgress('rock_house');
        this.houseLabel.innerHTML = pr.completed
          ? '🏠✨ [완공] 대형 2층 반석 위의 집 (계단·실내 입장!)'
          : `🏗️ [협동] 반석 위의 집 (🪨${pr.stone}/${pr.stoneReq} · 🪵${pr.wood}/${pr.woodReq})`;
      }
      SHOPS_ORDER.forEach(sid => {
        const ref = this.shopRefs[sid];
        const proj = PROJECTS[sid];
        if (!ref || !ref.label || !proj) return;
        const pr = this.getBuildProgress(sid);
        const goodId = SHOP_TO_GOOD[sid];
        const good = GOODS_META[goodId];
        const unitPrice = this.getGoodUnitPrice(goodId);
        const stock = econ.stockByShop[sid] || 0;
        const priceTxt = `개당 🪙${unitPrice}`;
        ref.label.innerHTML = pr.completed
          ? `✅ ${proj.icon} ${proj.name} · 진열 ${good.icon}${stock}개 (${priceTxt})`
          : `🏗️ [${proj.name} 터] 🪵${pr.wood}/${pr.woodReq} · 🪨${pr.stone}/${pr.stoneReq}`;
      });
      if (this.fishingLabel) {
        if (!this.isActivityUnlocked('fishing')) {
          this.fishingLabel.innerHTML = '🔒 [갈릴리 낚시터] 생선 가게 완공 시 해금';
        } else {
          this.fishingLabel.innerHTML = '🎣 [갈릴리 낚시터] 물고기 낚기!';
        }
      }
      if (this.farmLabel) {
        const stepNow = this.farm.step || 0;
        const stInfo = FARM_STEPS[stepNow] || FARM_STEPS[0];
        if (!this.isActivityUnlocked('farm')) {
          this.farmLabel.innerHTML = '🔒 [5단계 농사 밭] 곡물 가게 완공 시 해금';
        } else if (stepNow === 4) {
          const gi = this.getFarmGrowthInfo();
          this.farmLabel.innerHTML = gi.isRipe
            ? '🌾✨ [농사 밭] 황금 밀 완숙! 수확하기!'
            : `🌱 [농사 밭] 곡식 자라는 중 (${gi.pct}% · ${gi.remainSec}초 남음)`;
        } else if (stepNow === 0) {
          const rSub = this._countBitMask(this._getEffectiveFarmRockMask(this.farm), FARM_ROCK_POINTS.length);
          this.farmLabel.innerHTML = `🌱 [마을 5단계 농사] ${stInfo.icon} ${stInfo.label} (${rSub}/${FARM_ROCK_POINTS.length} · 돌 가까이 이동!)`;
        } else if (stepNow === 1) {
          const vSub = this._countBitMask(this._getEffectiveFarmVineMask(this.farm), FARM_VINE_POINTS.length);
          this.farmLabel.innerHTML = `🌱 [마을 5단계 농사] ${stInfo.icon} ${stInfo.label} (${vSub}/${FARM_VINE_POINTS.length} · 덤불 가까이 이동!)`;
        } else {
          this.farmLabel.innerHTML = `🌱 [마을 5단계 농사] ${stInfo.icon} ${stInfo.label}`;
        }
      }
      if (this.wellLabel) {
        this.wellLabel.innerHTML = this.isActivityUnlocked('well')
          ? `💧 [야곱의 우물] 농사 물 긷기 (보유 ${this.bag.waterBucket}/${this.maxCarryWater})`
          : '💧 야곱의 우물';
      }
      if (this.pastureLabel) {
        const mOk = this.isActivityUnlocked('milk');
        const wOk = this.isActivityUnlocked('wool');
        if (!mOk && !wOk) {
          this.pastureLabel.innerHTML = '🔒 [양떼 목장] 양젖/옷가게 완공 시 해금';
        } else {
          this.pastureLabel.innerHTML = `🐑 [언덕 목장] ${mOk ? '🥛양젖 ' : ''}${wOk ? '🧶양털' : ''} 채집 가능!`;
        }
      }
      if (this.templeLabel) {
        this.templeLabel.innerHTML = econ.templeCompleted
          ? `⛪✨ [완공] 예루살렘 대성전 (${TEMPLE_MAX_STAGE}/${TEMPLE_MAX_STAGE}공정)`
          : `⛪ [예루살렘 성전 ${econ.templeStage}/${TEMPLE_MAX_STAGE}공정] 🪙${econ.offeredToTemple.toLocaleString()}/${TEMPLE_TARGET_TALENTS.toLocaleString()}`;
      }
      if (this.templeOfferLabel) {
        this.templeOfferLabel.innerHTML = econ.templeCompleted
          ? `⛪✨ [성전 감사 헌금함] 평가 높이기 (보유 🪙${econ.availableTalents})`
          : `🪙 [성전 헌금함] 보기 눌러 헌금하기 (보유 🪙${econ.availableTalents})`;
      }
      if (this.dorcasLabel) {
        const dorcasMinLeft = Math.max(1, (econ.dorcasDaysLeft || DORCAS_RESPAWN_DAYS) * 15);
        this.dorcasLabel.innerHTML = (econ.dorcasStatus === 'healed')
          ? `💝✅ [도르가 헌금 완료] 이웃 퇴원! (약 ${dorcasMinLeft}분 뒤 새 도움)`
          : `💝 [도르가 헌금함] 🪙${econ.dorcasCycleOffered.toLocaleString()}/${DORCAS_TARGET_TALENTS.toLocaleString()} · 다친 이웃 돕기!`;
      }
    },

    _setSheepWoolFullness(sheepObj, fullness = 1.0, breathScale = 1.0) {
      if (!sheepObj || !sheepObj.mesh) return;
      const wg = (sheepObj.mesh.userData && sheepObj.mesh.userData.woolGroup)
        ? sheepObj.mesh.userData.woolGroup
        : (sheepObj.mesh.children && sheepObj.mesh.children[0]);
      if (!wg) return;
      const f = Math.max(0, Math.min(1, fullness));
      sheepObj.woolFullness = f;
      // 양털이 풍성할 때 기본 몸통 부피에서 더 부풀어 오르고, 깎으면 원래 기본 몸통(1.0)으로 복귀
      wg.scale.set(
        (1.0 + f * 0.26) * breathScale,
        (1.0 + f * 0.22) * breathScale,
        (1.0 + f * 0.16) * breathScale
      );
    },

    findNearestActionTarget() {
      if (typeof playerPos === 'undefined' || !playerPos) return null;
      // 1) 벽면 게시판 (마을 공동 과업 / 현재 마을 소식, 각 정면 2.8m 이내)
      if (Array.isArray(this.bulletinBoards) && this.bulletinBoards.length > 0) {
        let bestBoard = null;
        let bestBDist = 2.8;
        for (let i = 0; i < this.bulletinBoards.length; i++) {
          const b = this.bulletinBoards[i];
          if (!b || !b.interactPos) continue;
          const dy = Math.abs(playerPos.y - (b.y || 0.25));
          if (dy > 2.5) continue;
          const d = Math.hypot(playerPos.x - b.interactPos.x, playerPos.z - b.interactPos.z);
          if (d < bestBDist) {
            bestBDist = d;
            bestBoard = { kind: 'bulletin', boardKind: b.kind, boardId: b.id, dist: d };
          }
        }
        if (bestBoard) return bestBoard;
      }
      // 1-2) 마을살림 공방 전용 상호작용 (마을·잔치집·실내 꾸미기·씨앗 구입)
      if (ACTIVITY_SPOTS.craft_shop && ACTIVITY_SPOTS.craft_shop.interactPos) {
        const csIp = ACTIVITY_SPOTS.craft_shop.interactPos;
        const csy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(csIp.x, csIp.z) : 0.25;
        if (Math.abs(playerPos.y - csy) < 2.2) {
          const d = Math.hypot(playerPos.x - csIp.x, playerPos.z - csIp.z);
          if (d < 3.6) return { kind: 'craft_shop', spot: ACTIVITY_SPOTS.craft_shop, dist: d };
        }
      }
      // 1-3) 잔치집 대문 앞 이웃 초청 (잔치집 증축 8단계 완료 후 가능)
      if (this.getDecorProgress('decor_feast_courtyard').count >= 8) {
        const dFeast = Math.hypot(playerPos.x - FEAST_GATE_POS.x, playerPos.z - FEAST_GATE_POS.z);
        if (dFeast < 3.2) {
          return { kind: 'feast_invite', isNight: false, activeNow: this.isFeastPartyActiveNow(), cost: FEAST_INVITE_COST, dist: dFeast };
        }
      }
      // 2) 미완공 1단계 건물 건축 재료 전달
      if (this.bag.wood > 0 || this.bag.stone > 0) {
        let bestBuild = null;
        let bestBD = Infinity;
        for (let i = 0; i < PROJECT_ORDER.length; i++) {
          const pid = PROJECT_ORDER[i];
          const proj = PROJECTS[pid];
          const pr = this.getBuildProgress(pid);
          if (pr.completed) continue;
          const canAddWood = this.bag.wood > 0 && pr.wood < pr.woodReq;
          const canAddStone = this.bag.stone > 0 && pr.stone < pr.stoneReq;
          if (!canAddWood && !canAddStone) continue;
          const d = Math.hypot(playerPos.x - proj.pos.x, playerPos.z - proj.pos.z);
          const deliverMaxD = pid === 'rock_house' ? 10.2 : 6.2;
          if (d < Math.min(proj.deliverRadius || 7.0, deliverMaxD) && d < bestBD) {
            bestBD = d;
            bestBuild = { kind: 'deliver_build', buildId: pid, project: proj, dist: d };
          }
        }
        if (bestBuild) return bestBuild;
      }
      // 3) 완공된 상점 앞 상품 납품 (양젖/물고기/밀단/양털)
      for (let i = 0; i < SHOPS_ORDER.length; i++) {
        const sid = SHOPS_ORDER[i];
        const proj = PROJECTS[sid];
        const pr = this.getBuildProgress(sid);
        const goodId = SHOP_TO_GOOD[sid];
        const qty = this.bag[goodId] || 0;
        if (!pr.completed) continue;
        if (sid !== 'shop_grain' && qty <= 0) continue;
        const d = Math.hypot(playerPos.x - proj.pos.x, playerPos.z - proj.pos.z);
        if (d < Math.min(proj.deliverRadius || 6.6, 6.2)) {
          return {
            kind: sid === 'shop_grain' ? 'grain_shop' : 'deliver_goods',
            shopId: sid,
            goodId,
            project: proj,
            good: GOODS_META[goodId],
            unitPrice: this.getGoodUnitPrice(goodId),
            isNight: false,
            qty,
            dist: d
          };
        }
      }
      // 4) 예루살렘 성전 헌금함 (0, 54) — 완공 후에도 감사 헌금으로 마을 평가 상승 가능
      const oPos = ACTIVITY_SPOTS.temple.offerPos;
      const dOffer = Math.hypot(playerPos.x - oPos.x, playerPos.z - oPos.z);
      if (dOffer < 3.2) {
        const econ = this.getEconomySummary();
        return {
          kind: 'offer_temple',
          availableTalents: econ.availableTalents,
          templeCompleted: econ.templeCompleted,
          canOffer: econ.availableTalents > 0,
          dist: dOffer
        };
      }
      // 4-2) 여리고 여관 도르가 헌금함 (21.4, 28.9) 및 여관 병상 (25.15, 23.65)
      if (ACTIVITY_SPOTS.dorcas) {
        const dPos = ACTIVITY_SPOTS.dorcas.pos;
        const bPos = ACTIVITY_SPOTS.dorcas.bedPos;
        const distBox = Math.hypot(playerPos.x - dPos.x, playerPos.z - dPos.z);
        const distBed = bPos ? Math.hypot(playerPos.x - bPos.x, playerPos.z - bPos.z) : Infinity;
        const dDorcas = Math.min(distBox, distBed);
        if (dDorcas < 3.4) {
          const econ = this.getEconomySummary();
          return {
            kind: 'offer_dorcas',
            availableTalents: econ.availableTalents,
            status: econ.dorcasStatus,
            offered: econ.dorcasCycleOffered,
            target: econ.dorcasTarget || DORCAS_TARGET_TALENTS,
            daysLeft: econ.dorcasDaysLeft,
            dorcasStatus: econ.dorcasStatus,
            dorcasCycleOffered: econ.dorcasCycleOffered,
            dorcasRemain: econ.dorcasRemain,
            dorcasDaysLeft: econ.dorcasDaysLeft,
            canOffer: econ.dorcasStatus === 'active' && econ.availableTalents > 0,
            dist: dDorcas
          };
        }
      }
      // 5) 갈릴리 선착장 낚시터 (-94, -68)
      const fPos = ACTIVITY_SPOTS.fishing.pos;
      const dFish = Math.hypot(playerPos.x - fPos.x, playerPos.z - fPos.z);
      if (dFish < 3.4) {
        return { kind: 'fish_spot', unlocked: this.isActivityUnlocked('fishing'), hits: this.fishingHits || 0, isNight: false, dist: dFish };
      }
      // 6) 야곱의 우물 물 긷기 (-32, -12)
      const wPos = ACTIVITY_SPOTS.well.pos;
      const dWell = Math.hypot(playerPos.x - wPos.x, playerPos.z - wPos.z);
      if (dWell < 3.1) {
        return { kind: 'draw_water', unlocked: this.isActivityUnlocked('well'), dist: dWell };
      }
      // 7) 5단계 농사 밭 (-32, 4 — 1·2단계는 돌/가시덤불 근접, 그 외는 밭 외곽선 기준 1.45m 이내)
      const fmPos = ACTIVITY_SPOTS.farm.pos;
      const farmEdgeDx = Math.max(0, Math.abs(playerPos.x - fmPos.x) - 4.7);
      const farmEdgeDz = Math.max(0, Math.abs(playerPos.z - fmPos.z) - 3.5);
      const dFarmEdge = Math.hypot(farmEdgeDx, farmEdgeDz);
      const farmUnlocked = this.isActivityUnlocked('farm');
      const farmStep = this.farm.step || 0;
      if (farmUnlocked && farmStep === 0) {
        const rInfo = this._findNearestFarmRock(playerPos.x, playerPos.z);
        if (rInfo.nearest && rInfo.nearest.dist <= FARM_ROCK_PICK_RADIUS) {
          return {
            kind: 'farm_plot',
            unlocked: true,
            step: 0,
            subProgress: rInfo.clearedCount,
            reqHits: FARM_ROCK_POINTS.length,
            rockIdx: rInfo.nearest.idx,
            rockPos: { x: rInfo.nearest.wx, z: rInfo.nearest.wz },
            needCloserRock: false,
            dist: rInfo.nearest.dist
          };
        }
        if (dFarmEdge < 1.45) {
          return {
            kind: 'farm_plot',
            unlocked: true,
            step: 0,
            subProgress: rInfo.clearedCount,
            reqHits: FARM_ROCK_POINTS.length,
            needCloserRock: true,
            nearestRockDist: rInfo.nearest ? rInfo.nearest.dist : Infinity,
            dist: dFarmEdge
          };
        }
      } else if (farmUnlocked && farmStep === 1) {
        const vInfo = this._findNearestFarmVine(playerPos.x, playerPos.z);
        if (vInfo.nearest && vInfo.nearest.dist <= FARM_VINE_CLEAR_RADIUS) {
          const vMeta = vInfo.nearest.meta || {};
          return {
            kind: 'farm_plot',
            unlocked: true,
            step: 1,
            subProgress: vInfo.clearedCount,
            reqHits: FARM_VINE_POINTS.length,
            vineIdx: vInfo.nearest.idx,
            vinePos: { x: vInfo.nearest.wx, z: vInfo.nearest.wz },
            vineName: vMeta.name || '가시넝쿨',
            vineVariant: vMeta.variant || 'bramble',
            particleHex: vMeta.particleHex || '#4d7c0f',
            needCloserVine: false,
            dist: vInfo.nearest.dist
          };
        }
        if (dFarmEdge < 1.45) {
          return {
            kind: 'farm_plot',
            unlocked: true,
            step: 1,
            subProgress: vInfo.clearedCount,
            reqHits: FARM_VINE_POINTS.length,
            needCloserVine: true,
            nearestVineDist: vInfo.nearest ? vInfo.nearest.dist : Infinity,
            dist: dFarmEdge
          };
        }
      } else if (dFarmEdge < 1.45) {
        return { kind: 'farm_plot', unlocked: farmUnlocked, step: farmStep, subProgress: this.farm.subProgress || 0, dist: dFarmEdge };
      }
      // 9) 랜덤 이벤트: 길 잃은 양 모으기 (언덕 위 목자에게 반납 & 사방 흩어진 양 부르기 우선)
      if (this.isSheepScatterActive()) {
        const spP = ACTIVITY_SPOTS.pasture || {};
        const hillP = spP.hillPos || { x: -68.0, z: 12.0 };
        const dropP = this._getSheepScatterDropoffPos();
        if (Array.isArray(this.localLeadingSheepIds) && this.localLeadingSheepIds.length > 0) {
          const dDrop = Math.hypot(playerPos.x - dropP.x, playerPos.z - dropP.z);
          const dHill = Math.hypot(playerPos.x - hillP.x, playerPos.z - hillP.z);
          if (dDrop < 5.8 || dHill < 7.0) {
            return { kind: 'sheep_scatter_dropoff', count: this.localLeadingSheepIds.length, dist: Math.min(dDrop, dHill) };
          }
        }
        const leadSet = new Set(this.localLeadingSheepIds || []);
        let bestLost = null;
        let bestLD = 2.65;
        for (let i = 0; i < this.pastureSheep.length; i++) {
          const sh = this.pastureSheep[i];
          if (!sh || !sh.mesh) continue;
          if (this.isSheepRescuedInEvent(sh.id) || leadSet.has(sh.id)) continue;
          const d = Math.hypot(playerPos.x - sh.mesh.position.x, playerPos.z - sh.mesh.position.z);
          if (d < bestLD) {
            bestLD = d;
            bestLost = {
              kind: 'sheep_scatter_catch',
              sheep: sh,
              leadingCount: leadSet.size,
              maxLead: SHEEP_SCATTER_MAX_LEAD,
              dist: d
            };
          }
        }
        if (bestLost) return bestLost;
      }

      // 10) 양떼 목장 양 돌보기 (양 바로 옆 2.05m 이내로 다가가야 표시! 흩어짐 소동 중 미구출 양 제외)
      let bestSheep = null;
      let bestSD = 2.05;
      const scatterOn = this.isSheepScatterActive();
      for (let i = 0; i < this.pastureSheep.length; i++) {
        const sh = this.pastureSheep[i];
        if (!sh || !sh.mesh) continue;
        if (scatterOn && !this.isSheepRescuedInEvent(sh.id)) continue;
        const d = Math.hypot(playerPos.x - sh.mesh.position.x, playerPos.z - sh.mesh.position.z);
        if (d < bestSD) {
          bestSD = d;
          bestSheep = {
            kind: 'sheep_care',
            sheep: sh,
            careKind: sh.careKind,
            unlocked: this.isActivityUnlocked(sh.careKind),
            isNight: false,
            nightHits: 0,
            nightWait: false,
            dist: d
          };
        }
      }
      if (bestSheep) return bestSheep;
      return null;
    },

    updateFrame(dt, now) {
      if (typeof playerPos === 'undefined' || !playerPos) return;
      if (this.dorcasCutscene && this.dorcasCutscene.active) {
        this.updateDorcasCutscene(dt, now || 0);
      }
      if (this.mpFishing && this.mpFishing.active) {
        this.updateFishingFrame(dt, now);
      }
      const tNow = now || 0;
      if (this.houseLabel && typeof updateWorldLabelPos === 'function') {
        const p = PROJECTS.rock_house.pos;
        const sy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(p.x, p.z) : 0.25;
        const dist = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
        updateWorldLabelPos(this.houseLabel, new THREE.Vector3(p.x, sy + 2.6, p.z), dist < 34.0);
      }
      SHOPS_ORDER.forEach(sid => {
        const ref = this.shopRefs[sid];
        if (!ref) return;
        const dist = Math.hypot(playerPos.x - ref.pos.x, playerPos.z - ref.pos.z);
        if (ref.label && typeof updateWorldLabelPos === 'function') {
          updateWorldLabelPos(ref.label, ref.pos, dist < 24.0);
        }
        if (ref.npc && dist < 8.5) {
          const ang = Math.atan2(playerPos.x - ref.pos.x, playerPos.z - ref.pos.z) - (PROJECTS[sid].yaw || 0);
          ref.npc.rotation.y = (typeof lerpAngle === 'function') ? lerpAngle(ref.npc.rotation.y, ang, dt * 6.0) : ang;
        }
      });
      if (Array.isArray(this.futureShopRefs)) {
        this.futureShopRefs.forEach(fr => {
          if (!fr || !fr.label || typeof updateWorldLabelPos !== 'function') return;
          const dist = Math.hypot(playerPos.x - fr.pos.x, playerPos.z - fr.pos.z);
          updateWorldLabelPos(fr.label, fr.pos, dist < 22.0);
        });
      }
      if (this.craftShopRef) {
        const cr = this.craftShopRef;
        const dist = Math.hypot(playerPos.x - cr.pos.x, playerPos.z - cr.pos.z);
        if (cr.label && typeof updateWorldLabelPos === 'function') {
          updateWorldLabelPos(cr.label, cr.pos, dist < 24.0);
        }
        if (cr.npc && dist < 8.5) {
          const ang = Math.atan2(playerPos.x - cr.pos.x, playerPos.z - cr.pos.z) - (cr.yaw || 0);
          cr.npc.rotation.y = (typeof lerpAngle === 'function') ? lerpAngle(cr.npc.rotation.y, ang, dt * 6.0) : ang;
        }
      }
      // [마을살림 공방 영역 진입 시 자동 창 열기 · 히스테리시스 재열림 방지]
      if (ACTIVITY_SPOTS.craft_shop && ACTIVITY_SPOTS.craft_shop.interactPos) {
        this._craftShopAutoWarmup = Math.max(0, (this._craftShopAutoWarmup || 0) - dt);
        const csIp = ACTIVITY_SPOTS.craft_shop.interactPos;
        const csy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(csIp.x, csIp.z) : 0.25;
        const sameFloor = Math.abs(playerPos.y - csy) < 1.8;
        const dCraft = Math.hypot(playerPos.x - csIp.x, playerPos.z - csIp.z);
        if (!sameFloor || dCraft > 3.2) {
          this._craftShopAutoZoneInside = false;
        } else if (dCraft < 2.2 && !this._craftShopAutoZoneInside && this._craftShopAutoWarmup <= 0) {
          const anyModalOpen = ['mp-village-journal-modal', 'mp-bulletin-modal', 'mp-temple-offer-modal', 'mp-dorcas-offer-modal', 'mp-craft-shop-modal']
            .some(id => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); });
          const dialogBusy = Boolean(typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active);
          const fishBusy = Boolean(this.mpFishing && this.mpFishing.active);
          const dorcasBusy = Boolean(this.dorcasCutscene && this.dorcasCutscene.active);
          if (!anyModalOpen && !dialogBusy && !fishBusy && !dorcasBusy) {
            this._craftShopAutoZoneInside = true;
            if (typeof joyX !== 'undefined') joyX = 0;
            if (typeof joyY !== 'undefined') joyY = 0;
            if (typeof keys !== 'undefined' && keys) Object.keys(keys).forEach(k => { keys[k] = false; });
            this.openCraftShopModal();
          }
        }
      }
      if (Array.isArray(this.bulletinBoards) && typeof updateWorldLabelPos === 'function') {
        this.bulletinBoards.forEach(b => {
          if (!b || !b.label || !b.labelPos) return;
          const dist = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
          const sameFloor = Math.abs(playerPos.y - (b.y || 0.25)) < 3.0;
          updateWorldLabelPos(b.label, b.labelPos, dist < 16.0 && sameFloor);
        });
      }

      // 낚시터 찌 찰랑임 & 라벨
      if (this.fishingBobber) {
        this.fishingBobber.position.y = -0.34 + Math.sin(tNow * 0.004) * 0.05;
      }
      if (this.fishingLabel && typeof updateWorldLabelPos === 'function') {
        const fp = ACTIVITY_SPOTS.fishing.pos;
        const dist = Math.hypot(playerPos.x - fp.x, playerPos.z - fp.z);
        updateWorldLabelPos(this.fishingLabel, new THREE.Vector3(fp.x - 1.0, 2.1, fp.z), dist < 24.0);
      }

      // 5단계 밭 · 씨앗 수풀 반짝임 · 야곱의 우물 라벨
      if (this.farmLabel && typeof updateWorldLabelPos === 'function') {
        const fm = ACTIVITY_SPOTS.farm.pos;
        const fy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(fm.x, fm.z) : 0.25;
        const dist = Math.hypot(playerPos.x - fm.x, playerPos.z - fm.z);
        updateWorldLabelPos(this.farmLabel, new THREE.Vector3(fm.x, fy + 2.5, fm.z), dist < 26.0);
      }
      if (this.wellLabel && typeof updateWorldLabelPos === 'function') {
        const wp = ACTIVITY_SPOTS.well.pos;
        const wy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(wp.x, wp.z) : 0.25;
        const dist = Math.hypot(playerPos.x - wp.x, playerPos.z - wp.z);
        updateWorldLabelPos(this.wellLabel, new THREE.Vector3(wp.x, wy + 3.8, wp.z), dist < 22.0);
      }
      this.seedBushes.forEach(sb => {
        if (sb.ring && sb.ring.material) {
          sb.ring.material.opacity = 0.0;
        }
      });
      this._farmWheatMeshes.forEach(wm => {
        if (wm && wm.mesh) wm.mesh.rotation.z = Math.sin(tNow * 0.003 + wm.phase) * 0.08;
      });
      const farmStepNow = this.farm.step || 0;
      const activeFarmTargets = (farmStepNow === 0) ? this._farmRockTargets : ((farmStepNow === 1) ? this._farmVineTargets : null);
      if (Array.isArray(activeFarmTargets) && activeFarmTargets.length > 0) {
        const farmUnlocked = this.isActivityUnlocked('farm');
        const pickRad = (farmStepNow === 0) ? FARM_ROCK_PICK_RADIUS : FARM_VINE_CLEAR_RADIUS;
        let activeRt = null;
        let bestRtDist = pickRad;
        if (farmUnlocked && typeof playerPos !== 'undefined' && playerPos) {
          for (let i = 0; i < activeFarmTargets.length; i++) {
            const rt = activeFarmTargets[i];
            const d = Math.hypot(playerPos.x - rt.wx, playerPos.z - rt.wz);
            if (d <= bestRtDist) {
              bestRtDist = d;
              activeRt = rt;
            }
          }
        }
        for (let i = 0; i < activeFarmTargets.length; i++) {
          const rt = activeFarmTargets[i];
          if (!rt || !rt.ring || !rt.ringMat) continue;
          if (!farmUnlocked) {
            rt.ringMat.opacity = 0.0;
          } else if (rt === activeRt) {
            rt.ringMat.color.setHex(0x34d399);
            rt.ringMat.opacity = 0.88;
            const sc = 1.10 + Math.sin(tNow * 0.008) * 0.08;
            rt.ring.scale.set(sc, sc, 1);
          } else {
            rt.ringMat.color.setHex(0xfbbf24);
            rt.ringMat.opacity = 0.36 + Math.sin(tNow * 0.0045 + rt.idx) * 0.12;
            const sc = 0.96 + Math.sin(tNow * 0.0045 + rt.idx) * 0.05;
            rt.ring.scale.set(sc, sc, 1);
          }
        }
      }
      this.updateFarmGrowthVisuals(dt, tNow);
      this.updateWellDrawAnimation(dt, tNow);

      // 양떼 목장 언덕 방목 · 목자 순찰 · 쿨다운/양털 복구 · 랜덤 양 흩어짐 소동
      const pastureSched = this.getPastureScheduleState();
      this.tickRandomEvents(dt || 0.016, pastureSched);
      const scatterActive = this.isSheepScatterActive();
      this._syncRandomEventStatusPill();
      const spPasture = ACTIVITY_SPOTS.pasture;
      const focusPos = this.getCurrentPastureFocusPos();
      const tSec = tNow * 0.001;
      const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.1);

      if (this.pastureLabel && typeof updateWorldLabelPos === 'function') {
        const fy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(focusPos.x, focusPos.z) : 0.25;
        const dist = (typeof playerPos !== 'undefined' && playerPos) ? Math.hypot(playerPos.x - focusPos.x, playerPos.z - focusPos.z) : 999;
        updateWorldLabelPos(this.pastureLabel, new THREE.Vector3(focusPos.x, fy + 3.0, focusPos.z), dist < 32.0);
      }

      // 목자 NPC 언덕 순찰 (양 충돌 떨림 방지 상태 머신 적용)
      if (this.pastureShepherd && this.pastureShepherd.mesh) {
        const shp = this.pastureShepherd;
        const sm = shp.mesh;
        const pose = this._computeShepherdPose(pastureSched);
        let gx = pose.x, gz = pose.z, gYaw = pose.yaw, isWalk = pose.walking;

        if (pastureSched.mode === 'day') {
          if (shp.patrolState === 'walk') {
            const distPat = Math.hypot(shp.patrolTargetX - sm.position.x, shp.patrolTargetZ - sm.position.z);
            let targetOccupied = false;
            if (distPat < 1.8 && Array.isArray(this.pastureSheep)) {
              for (let si = 0; si < this.pastureSheep.length; si++) {
                const shItem = this.pastureSheep[si];
                if (!shItem || !shItem.mesh) continue;
                if (Math.hypot(shp.patrolTargetX - shItem.mesh.position.x, shp.patrolTargetZ - shItem.mesh.position.z) < 1.05) {
                  targetOccupied = true;
                  break;
                }
              }
            }
            if (distPat <= 0.40 || targetOccupied) {
              shp.patrolState = 'idle';
              shp.patrolTimer = 3.0 + Math.random() * 2.5;
              shp.idleYaw = Math.atan2(spPasture.hillPos.x - sm.position.x, spPasture.hillPos.z - sm.position.z);
              gx = sm.position.x;
              gz = sm.position.z;
              gYaw = shp.idleYaw;
              isWalk = false;
            } else {
              gx = shp.patrolTargetX;
              gz = shp.patrolTargetZ;
              isWalk = true;
              gYaw = Math.atan2(gx - sm.position.x, gz - sm.position.z);
            }
          } else {
            gx = sm.position.x;
            gz = sm.position.z;
            gYaw = (typeof shp.idleYaw === 'number') ? shp.idleYaw : pose.yaw;
            isWalk = false;
            shp.patrolTimer -= safeDt;
            if (shp.patrolTimer <= 0) {
              const nextPt = this._pickShepherdPatrolTarget(spPasture);
              shp.patrolTargetX = nextPt.x;
              shp.patrolTargetZ = nextPt.z;
              shp.patrolState = 'walk';
              shp.patrolTimer = 3.2 + Math.random() * 2.4;
            }
          }
        } else {
          shp.patrolState = 'idle';
        }

        shp.avoidHoldTimer = Math.max(0, (shp.avoidHoldTimer || 0) - safeDt);
        const dxS = gx - sm.position.x;
        const dzS = gz - sm.position.z;
        const dS = Math.hypot(dxS, dzS);
        const moveStopThresh = pose.walking ? 0.06 : 0.14;
        let spdS = 0;
        if (dS > 9.5) {
          sm.position.x = gx;
          sm.position.z = gz;
          sm.rotation.y = gYaw;
          isWalk = false;
        } else if (dS > moveStopThresh) {
          let desiredYaw = Math.atan2(dxS, dzS);
          const fx = dxS / dS;
          const fz = dzS / dS;

          // 전방 양 근접 시 방향 잠금 접선 우회 (양옆 떨림 원천 차단)
          if (Array.isArray(this.pastureSheep) && this.pastureSheep.length > 0) {
            let bestSheepDist = 1.25;
            let bestDxSh = 0;
            let bestDzSh = 0;
            for (let si = 0; si < this.pastureSheep.length; si++) {
              const shItem = this.pastureSheep[si];
              if (!shItem || !shItem.mesh) continue;
              const dxSh = shItem.mesh.position.x - sm.position.x;
              const dzSh = shItem.mesh.position.z - sm.position.z;
              const distSh = Math.hypot(dxSh, dzSh);
              if (distSh < bestSheepDist && (dxSh * fx + dzSh * fz) > 0.15) {
                bestSheepDist = distSh;
                bestDxSh = dxSh;
                bestDzSh = dzSh;
              }
            }
            if (bestSheepDist < 1.25) {
              if (shp.avoidHoldTimer <= 0) {
                const cross = fx * bestDzSh - fz * bestDxSh;
                shp.avoidSide = (cross >= 0) ? -1 : 1;
                shp.avoidHoldTimer = 0.65;
              }
              const avoidAngle = Math.min(0.60, (1.25 - bestSheepDist) * 0.65);
              desiredYaw += shp.avoidSide * avoidAngle;
            }
          }

          const moveSpd = (pastureSched.mode === 'day')
            ? 1.55
            : Math.min(4.2, Math.max(0.85, dS * 3.6));
          const step = Math.min(dS, moveSpd * safeDt);
          sm.position.x += Math.sin(desiredYaw) * step;
          sm.position.z += Math.cos(desiredYaw) * step;
          spdS = step / safeDt;
          sm.rotation.y = lerpAngle ? lerpAngle(sm.rotation.y, desiredYaw, Math.min(1, safeDt * 7.5)) : desiredYaw;
          isWalk = true;
        } else {
          sm.rotation.y = lerpAngle ? lerpAngle(sm.rotation.y, gYaw, Math.min(1, safeDt * 5.0)) : gYaw;
          isWalk = false;
        }
        sm.position.y = (typeof getMiracleOpenWorldGroundHeight === 'function')
          ? getMiracleOpenWorldGroundHeight(sm.position.x, sm.position.z)
          : 0.25;

        if (typeof window.applyMiracleNpcLimbAnimation === 'function') {
          window.applyMiracleNpcLimbAnimation(sm, {
            speed: isWalk ? Math.max(1.4, spdS) : 0,
            isMoving: isWalk && spdS > 0.15,
            rArmX: isWalk ? (-0.34 + Math.sin(tSec * 4.5) * 0.12) : -0.32,
            rArmZ: 0.08,
            strideFactor: 1.7,
            legAmp: 0.52,
            armAmp: 0.45,
            dampRate: 12
          }, safeDt);
        }
        if (shp.label && typeof updateWorldLabelPos === 'function') {
          const dP = (typeof playerPos !== 'undefined' && playerPos) ? Math.hypot(playerPos.x - sm.position.x, playerPos.z - sm.position.z) : 999;
          updateWorldLabelPos(shp.label, new THREE.Vector3(sm.position.x, sm.position.y + 2.35, sm.position.z), dP < 14.0);
        }
      }

      // 랜덤 이벤트: 낮 언덕 위 목자에게 반납 체크 & 원격 플레이어 인솔 맵 구성
      const remoteLeaderBySheep = {};
      if (scatterActive) {
        const dropP = this._getSheepScatterDropoffPos();
        const hillP = spPasture.hillPos || { x: -68.0, z: 12.0 };
        if (Array.isArray(this.localLeadingSheepIds) && this.localLeadingSheepIds.length > 0) {
          const dDrop = Math.hypot(playerPos.x - dropP.x, playerPos.z - dropP.z);
          const dHill = Math.hypot(playerPos.x - hillP.x, playerPos.z - hillP.z);
          if (dDrop < 4.6 || dHill < 5.6) {
            this.deliverLeadingSheepToPen();
          }
        }
        if (this._penDropoffRing) {
          this._penDropoffRing.visible = Array.isArray(this.localLeadingSheepIds) && this.localLeadingSheepIds.length > 0;
          if (this._penDropoffRing.visible) {
            const dy = (typeof getMiracleOpenWorldGroundHeight === 'function')
              ? getMiracleOpenWorldGroundHeight(dropP.x, dropP.z) : 0.29;
            this._penDropoffRing.position.set(dropP.x, dy + 0.10, dropP.z);
            if (this._penDropoffRing.material) {
              this._penDropoffRing.material.opacity = 0.55 + Math.sin(tSec * 5.0) * 0.25;
            }
          }
        }
        if (window.MiracleMultiplayer && window.MiracleMultiplayer.remotePlayers) {
          window.MiracleMultiplayer.remotePlayers.forEach(rp => {
            if (!rp || !rp.mesh || !Array.isArray(rp.leadingSheepIds)) return;
            rp.leadingSheepIds.forEach((sid, rIdx) => {
              if (!remoteLeaderBySheep[sid]) {
                remoteLeaderBySheep[sid] = { pos: rp.mesh.position, yaw: rp.rotY || 0, slotIdx: rIdx };
              }
            });
          });
        }
      }

      // 양 10마리 이동 · 언덕 목장 배회 · 흩어짐 소동 뒤따라오기
      const sheepSleepAllowed = false;
      const localLeadList = Array.isArray(this.localLeadingSheepIds) ? this.localLeadingSheepIds : [];
      this.pastureSheep.forEach(sh => {
        if (sh.cooldown > 0) {
          sh.cooldown = Math.max(0, sh.cooldown - safeDt);
          if (sh.careKind === 'wool') {
            const cdDenom = sh.cooldownMax || 14.0;
            const growRatio = sh.cooldown <= 0 ? 1.0 : Math.max(0, 1.0 - sh.cooldown / cdDenom);
            sh.woolFullness = growRatio;
          }
        }

        if (scatterActive && sh.mesh) {
          const u = sh.mesh.userData || {};
          sh.sleepBlend = 0;
          sh.mesh.rotation.z = 0;
          if (u.headGroup) { u.headGroup.position.y = 0.88; u.headGroup.rotation.set(0, 0, 0); }
          if (sh.collarMesh) sh.collarMesh.position.y = 0.78;
          if (sh.sleepMark) sh.sleepMark.visible = false;
          const woolRatio = (sh.careKind === 'wool') ? (typeof sh.woolFullness === 'number' ? sh.woolFullness : 1.0) : 0.0;
          if (sh.careKind === 'wool') this._setSheepWoolFullness(sh, woolRatio, 1.0);
          else if (u.woolGroup) u.woolGroup.scale.set(1, 1, 1);

          const rescued = this.isSheepRescuedInEvent(sh.id);
          const localIdx = localLeadList.indexOf(sh.id);
          const remoteLead = (!rescued && localIdx < 0) ? remoteLeaderBySheep[sh.id] : null;
          const lbl = this._scatterLabels ? this._scatterLabels[sh.id] : null;
          const ring = this._scatterRings ? this._scatterRings[sh.id] : null;

          if (rescued) {
            if (lbl) lbl.style.opacity = '0';
            if (ring) ring.visible = false;
            const dx = sh.hillHomeX - sh.mesh.position.x;
            const dz = sh.hillHomeZ - sh.mesh.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.25) {
              const step = Math.min(d, 5.5 * safeDt);
              sh.mesh.position.x += (dx / d) * step;
              sh.mesh.position.z += (dz / d) * step;
              sh.mesh.rotation.y = Math.atan2(dx, dz);
              const sw = Math.sin(tNow * 0.012 + sh.phase) * 0.40;
              if (u.flLeg) u.flLeg.rotation.x = sw;
              if (u.frLeg) u.frLeg.rotation.x = -sw;
              if (u.blLeg) u.blLeg.rotation.x = -sw;
              if (u.brLeg) u.brLeg.rotation.x = sw;
            } else {
              if (u.flLeg) u.flLeg.rotation.x *= 0.85;
              if (u.frLeg) u.frLeg.rotation.x *= 0.85;
              if (u.blLeg) u.blLeg.rotation.x *= 0.85;
              if (u.brLeg) u.brLeg.rotation.x *= 0.85;
            }
            const gy = (typeof getMiracleOpenWorldGroundHeight === 'function')
              ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z) : 0.25;
            sh.mesh.position.y = gy;
            return;
          }

          if (localIdx >= 0 || remoteLead) {
            const leaderPos = (localIdx >= 0) ? playerPos : remoteLead.pos;
            const leaderYaw = (localIdx >= 0) ? (typeof playerFacing === 'number' ? playerFacing : 0) : remoteLead.yaw;
            const slot = (localIdx >= 0) ? localIdx : (remoteLead.slotIdx || 0);
            const followDist = 1.75 + slot * 1.05;
            const sideOff = (slot === 0) ? 0 : ((slot % 2 === 1 ? 1 : -1) * 0.65);
            const tgtX = leaderPos.x - Math.sin(leaderYaw) * followDist + Math.cos(leaderYaw) * sideOff;
            const tgtZ = leaderPos.z - Math.cos(leaderYaw) * followDist - Math.sin(leaderYaw) * sideOff;
            const dx = tgtX - sh.mesh.position.x;
            const dz = tgtZ - sh.mesh.position.z;
            const d = Math.hypot(dx, dz);
            let hopY = 0;
            if (d > 14.0) {
              sh.mesh.position.x = tgtX;
              sh.mesh.position.z = tgtZ;
            } else if (d > 0.28) {
              const spd = Math.min(8.2, 4.8 + d * 1.15);
              const step = Math.min(d, spd * safeDt);
              sh.mesh.position.x += (dx / d) * step;
              sh.mesh.position.z += (dz / d) * step;
              sh.mesh.rotation.y = Math.atan2(dx, dz);
              const sw = Math.sin(tNow * 0.016 + sh.phase) * 0.52;
              if (u.flLeg) u.flLeg.rotation.x = sw;
              if (u.frLeg) u.frLeg.rotation.x = -sw;
              if (u.blLeg) u.blLeg.rotation.x = -sw;
              if (u.brLeg) u.brLeg.rotation.x = sw;
              hopY = Math.abs(Math.sin(tNow * 0.012 + sh.phase)) * 0.12;
            } else {
              sh.mesh.rotation.y = leaderYaw;
              if (u.flLeg) u.flLeg.rotation.x *= 0.85;
              if (u.frLeg) u.frLeg.rotation.x *= 0.85;
              if (u.blLeg) u.blLeg.rotation.x *= 0.85;
              if (u.brLeg) u.brLeg.rotation.x *= 0.85;
            }
            const gy = (typeof getMiracleOpenWorldGroundHeight === 'function')
              ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z) : 0.25;
            sh.mesh.position.y = gy + hopY;
            if (ring) ring.visible = false;
            if (lbl) {
              lbl.innerHTML = (localIdx >= 0) ? '🐑 따라오는 중!' : '🐑 친구가 인솔 중!';
              if (typeof updateWorldLabelPos === 'function') {
                updateWorldLabelPos(lbl, new THREE.Vector3(sh.mesh.position.x, gy + 1.55, sh.mesh.position.z), true);
              }
            }
            return;
          }

          // 흩어진 상태: 자기 흩어짐 지점 주변 4.2m 이내에서 두리번거리며 배회
          const sHomeX = (typeof sh.scatterHomeX === 'number') ? sh.scatterHomeX : sh.hillHomeX;
          const sHomeZ = (typeof sh.scatterHomeZ === 'number') ? sh.scatterHomeZ : sh.hillHomeZ;
          const dx = sh.targetX - sh.mesh.position.x;
          const dz = sh.targetZ - sh.mesh.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 8.5) {
            sh.mesh.position.x = sHomeX;
            sh.mesh.position.z = sHomeZ;
            sh.targetX = sHomeX;
            sh.targetZ = sHomeZ;
          } else if (d > 0.22) {
            const step = Math.min(d, 1.35 * safeDt);
            sh.mesh.position.x += (dx / d) * step;
            sh.mesh.position.z += (dz / d) * step;
            sh.mesh.rotation.y = Math.atan2(dx, dz);
            const sw = Math.sin(tNow * 0.009 + sh.phase) * 0.38;
            if (u.flLeg) u.flLeg.rotation.x = sw;
            if (u.frLeg) u.frLeg.rotation.x = -sw;
            if (u.blLeg) u.blLeg.rotation.x = -sw;
            if (u.brLeg) u.brLeg.rotation.x = sw;
          } else {
            if (u.flLeg) u.flLeg.rotation.x *= 0.85;
            if (u.frLeg) u.frLeg.rotation.x *= 0.85;
            if (u.blLeg) u.blLeg.rotation.x *= 0.85;
            if (u.brLeg) u.brLeg.rotation.x *= 0.85;
            sh.waitTimer -= safeDt;
            if (sh.waitTimer <= 0) {
              sh.waitTimer = 1.6 + Math.random() * 2.2;
              sh.targetX = sHomeX + (Math.random() - 0.5) * 4.0;
              sh.targetZ = sHomeZ + (Math.random() - 0.5) * 4.0;
            }
          }
          const gy = (typeof getMiracleOpenWorldGroundHeight === 'function')
            ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z) : 0.25;
          sh.mesh.position.y = gy;
          if (ring) {
            ring.visible = true;
            ring.position.set(sh.mesh.position.x, gy + 0.08, sh.mesh.position.z);
            if (ring.material) ring.material.opacity = 0.55 + Math.sin(tSec * 4.2 + sh.phase) * 0.22;
          }
          if (lbl && typeof updateWorldLabelPos === 'function') {
            lbl.innerHTML = '🐑 길 잃은 양!';
            const pDist = Math.hypot(playerPos.x - sh.mesh.position.x, playerPos.z - sh.mesh.position.z);
            updateWorldLabelPos(lbl, new THREE.Vector3(sh.mesh.position.x, gy + 1.55, sh.mesh.position.z), pDist < 36.0);
          }
          return;
        }

        const schedPose = this._computeSheepHerdingPose(sh, pastureSched);
        const isAtNightSleep = sheepSleepAllowed && schedPose.inPen && Math.hypot(schedPose.x - sh.mesh.position.x, schedPose.z - sh.mesh.position.z) < 0.85;
        sh.sleepBlend = isAtNightSleep
          ? Math.min(1.0, (sh.sleepBlend || 0) + safeDt * 2.2)
          : Math.max(0.0, (sh.sleepBlend || 0) - safeDt * 2.8);

        if (sh.mesh) {
          const u = sh.mesh.userData || {};
          const sb = sh.sleepBlend || 0;
          const woolRatio = (sh.careKind === 'wool') ? (typeof sh.woolFullness === 'number' ? sh.woolFullness : 1.0) : 0.0;

          if (isAtNightSleep || sb > 0.02) {
            const baseY = (typeof getMiracleOpenWorldGroundHeight === 'function')
              ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z)
              : 0.25;
            sh.mesh.position.y = baseY - sb * 0.34;
            const sideSign = ((sh.idx || 0) % 2 === 0) ? 1 : -1;
            sh.mesh.rotation.z = sb * sideSign * 0.14;
            if (u.flLeg) u.flLeg.rotation.x = 1.35 * sb;
            if (u.frLeg) u.frLeg.rotation.x = 1.35 * sb;
            if (u.blLeg) u.blLeg.rotation.x = -1.30 * sb;
            if (u.brLeg) u.brLeg.rotation.x = -1.30 * sb;
            if (u.headGroup) {
              u.headGroup.position.y = 0.88 - sb * 0.24;
              u.headGroup.rotation.x = sb * (0.48 + Math.sin(tSec * 1.4 + sh.phase) * 0.05);
              u.headGroup.rotation.y = sb * sideSign * 0.26;
            }
            if (sh.collarMesh) sh.collarMesh.position.y = 0.78 - sb * 0.16;
            const breath = 1.0 + Math.sin(tSec * 1.6 + sh.phase) * 0.038 * sb;
            if (sh.careKind === 'wool') {
              this._setSheepWoolFullness(sh, woolRatio, breath);
            } else if (u.woolGroup) {
              u.woolGroup.scale.set(breath, breath, breath);
            }
            if (sh.sleepMark) {
              sh.sleepMark.visible = sb > 0.50;
              if (sh.sleepMark.visible) {
                const floatCycle = (tSec * 0.45 + sh.phase) % 1.0;
                sh.sleepMark.position.set(
                  Math.sin(tSec * 1.8 + sh.phase) * 0.08,
                  1.18 + floatCycle * 0.42,
                  0.45
                );
                if (typeof cameraYaw === 'number') {
                  sh.sleepMark.rotation.y = cameraYaw - sh.mesh.rotation.y;
                }
              }
            }
          } else {
            sh.mesh.rotation.z = 0;
            if (u.headGroup) {
              u.headGroup.position.y = 0.88;
              u.headGroup.rotation.set(0, 0, 0);
            }
            if (sh.collarMesh) sh.collarMesh.position.y = 0.78;
            if (sh.sleepMark) sh.sleepMark.visible = false;
            if (sh.careKind === 'wool') {
              this._setSheepWoolFullness(sh, woolRatio, 1.0);
            } else if (u.woolGroup) {
              u.woolGroup.scale.set(1, 1, 1);
            }

            if (pastureSched.mode === 'day') {
              // 낮: 십자가 언덕 옆 언덕(-68, 12) 위에서 자유 배회
              const dx = sh.targetX - sh.mesh.position.x;
              const dz = sh.targetZ - sh.mesh.position.z;
              const d = Math.hypot(dx, dz);
              if (d > 9.5) {
                sh.mesh.position.x = sh.hillHomeX;
                sh.mesh.position.z = sh.hillHomeZ;
                sh.targetX = sh.hillHomeX;
                sh.targetZ = sh.hillHomeZ;
                sh.mesh.position.y = (typeof getMiracleOpenWorldGroundHeight === 'function')
                  ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z)
                  : 0.25;
              } else if (d > 0.22) {
                sh.mesh.position.x += (dx / d) * Math.min(d, 0.95 * safeDt);
                sh.mesh.position.z += (dz / d) * Math.min(d, 0.95 * safeDt);
                sh.mesh.position.y = (typeof getMiracleOpenWorldGroundHeight === 'function')
                  ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z)
                  : 0.25;
                sh.mesh.rotation.y = Math.atan2(dx, dz);
                const sw = Math.sin(tNow * 0.008 + sh.phase) * 0.35;
                if (u.flLeg) u.flLeg.rotation.x = sw;
                if (u.frLeg) u.frLeg.rotation.x = -sw;
                if (u.blLeg) u.blLeg.rotation.x = -sw;
                if (u.brLeg) u.brLeg.rotation.x = sw;
              } else {
                if (u.flLeg) u.flLeg.rotation.x *= 0.85;
                if (u.frLeg) u.frLeg.rotation.x *= 0.85;
                if (u.blLeg) u.blLeg.rotation.x *= 0.85;
                if (u.brLeg) u.brLeg.rotation.x *= 0.85;
                sh.waitTimer -= safeDt;
                if (sh.waitTimer <= 0) {
                  sh.waitTimer = 2.0 + Math.random() * 2.5;
                  const candX = sh.hillHomeX + (Math.random() - 0.5) * 3.0;
                  const candZ = sh.hillHomeZ + (Math.random() - 0.5) * 2.8;
                  const hDx = candX - spPasture.hillPos.x;
                  const hDz = candZ - spPasture.hillPos.z;
                  const hRad = Math.hypot(hDx, hDz);
                  if (hRad > 8.6) {
                    sh.targetX = spPasture.hillPos.x + (hDx / hRad) * 8.6;
                    sh.targetZ = spPasture.hillPos.z + (hDz / hRad) * 8.6;
                  } else {
                    sh.targetX = candX;
                    sh.targetZ = candZ;
                  }
                }
              }
            } else {
              // 일출/일몰/밤 진입: 목자를 따라 이동 경로(or 우리 내부 자리)로 정밀 이동
              const dx = schedPose.x - sh.mesh.position.x;
              const dz = schedPose.z - sh.mesh.position.z;
              const d = Math.hypot(dx, dz);
              if (d > 9.5) {
                sh.mesh.position.x = schedPose.x;
                sh.mesh.position.z = schedPose.z;
                sh.mesh.rotation.y = schedPose.yaw;
              } else if (d > 0.15) {
                const step = Math.min(d, 5.2 * safeDt);
                sh.mesh.position.x += (dx / d) * step;
                sh.mesh.position.z += (dz / d) * step;
                sh.mesh.rotation.y = Math.atan2(dx, dz);
                const sw = Math.sin(tNow * 0.012 + sh.phase) * 0.42;
                if (u.flLeg) u.flLeg.rotation.x = sw;
                if (u.frLeg) u.frLeg.rotation.x = -sw;
                if (u.blLeg) u.blLeg.rotation.x = -sw;
                if (u.brLeg) u.brLeg.rotation.x = sw;
              } else {
                sh.mesh.rotation.y = schedPose.yaw;
                if (u.flLeg) u.flLeg.rotation.x *= 0.85;
                if (u.frLeg) u.frLeg.rotation.x *= 0.85;
                if (u.blLeg) u.blLeg.rotation.x *= 0.85;
                if (u.brLeg) u.brLeg.rotation.x *= 0.85;
              }
              sh.mesh.position.y = (typeof getMiracleOpenWorldGroundHeight === 'function')
                ? getMiracleOpenWorldGroundHeight(sh.mesh.position.x, sh.mesh.position.z)
                : 0.25;
            }
          }
        }
      });

      // 성전 & 헌금함 라벨 & 성전 화로 불꽃
      if (this.templeLabel && typeof updateWorldLabelPos === 'function') {
        const tp = ACTIVITY_SPOTS.temple.pos;
        const ty = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(tp.x, tp.z) : 0.25;
        const dist = Math.hypot(playerPos.x - tp.x, playerPos.z - tp.z);
        const stNow = this.templeBuiltStage || 0;
        const lH = stNow >= 19 ? 15.8 : (stNow >= 12 ? 9.2 : (stNow >= 4 ? 7.6 : 4.2));
        updateWorldLabelPos(this.templeLabel, new THREE.Vector3(tp.x, ty + lH, tp.z), dist < 56.0);
      }
      if (this.templeOfferLabel && typeof updateWorldLabelPos === 'function') {
        const op = ACTIVITY_SPOTS.temple.offerPos;
        const oy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(op.x, op.z) : 0.25;
        const dist = Math.hypot(playerPos.x - op.x, playerPos.z - op.z);
        updateWorldLabelPos(this.templeOfferLabel, new THREE.Vector3(op.x, oy + 2.55, op.z), dist < 24.0);
      }
      if (this.dorcasBeacon) {
        this.dorcasBeacon.rotation.y += dt * 1.8;
        this.dorcasBeacon.position.y = 2.15 + Math.sin(tNow * 0.004) * 0.14;
      }
      if (this.dorcasLabel && typeof updateWorldLabelPos === 'function' && ACTIVITY_SPOTS.dorcas) {
        const dp = ACTIVITY_SPOTS.dorcas.pos;
        const dy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(dp.x, dp.z) : 0.25;
        const dist = Math.hypot(playerPos.x - dp.x, playerPos.z - dp.z);
        updateWorldLabelPos(this.dorcasLabel, new THREE.Vector3(dp.x, dy + 2.5, dp.z), dist < 24.0);
      }
      this._dorcasRespawnCheckAccum = (this._dorcasRespawnCheckAccum || 0) + safeDt;
      if (this._dorcasRespawnCheckAccum >= 2.0) {
        this._dorcasRespawnCheckAccum = 0;
        if (typeof this.checkDorcasRespawn === 'function') this.checkDorcasRespawn({ silent: false });
      }
      if (this._landmarkTreeGrowAnim && this._landmarkTreeGroup) {
        this._landmarkTreeGrowAnim.elapsed += dt;
        const p = Math.min(1.0, this._landmarkTreeGrowAnim.elapsed / Math.max(0.1, this._landmarkTreeGrowAnim.duration));
        const eased = 1.0 - Math.pow(1.0 - p, 3.0);
        const s = 0.15 + 0.85 * eased + (p < 1.0 ? Math.sin(p * Math.PI) * 0.06 : 0.0);
        this._landmarkTreeGroup.scale.setScalar(p >= 1.0 ? 1.0 : s);
        if (p >= 1.0) this._landmarkTreeGrowAnim = null;
      }

      // 잔치집 이웃 모임 동기화
      this.updateFeastGuests(dt, tNow);

      // 위치 확인 빛기둥 원기둥 애니메이션
      if (this._activeLocationPillar) {
        const lp = this._activeLocationPillar;
        lp.life -= dt;
        const age = lp.maxLife - lp.life;
        if (lp.life <= 0) {
          if (lp.group && lp.group.parent) lp.group.parent.remove(lp.group);
          _disposeObjSafe(lp.group);
          this._activeLocationPillar = null;
        } else {
          const rise = Math.min(1, age / 0.45);
          const fade = Math.min(1, lp.life / 1.5);
          const pulse = 0.90 + Math.sin(tNow * 0.008) * 0.10;
          if (lp.beamGroup) {
            lp.beamGroup.scale.set(0.95 + Math.sin(tNow * 0.006) * 0.08, Math.max(0.02, rise), 0.95 + Math.sin(tNow * 0.006) * 0.08);
            lp.beamGroup.rotation.y += dt * 0.9;
          }
          if (lp.coreMat) lp.coreMat.opacity = 0.72 * fade * pulse;
          if (lp.auraMat) lp.auraMat.opacity = 0.34 * fade * pulse;
          if (lp.haloRing && lp.haloMat) {
            const rs = 1.0 + Math.sin(tNow * 0.007) * 0.22;
            lp.haloRing.scale.setScalar(rs);
            lp.haloMat.opacity = 0.84 * fade;
          }
          if (Array.isArray(lp.motes)) {
            lp.motes.forEach((m) => {
              const p = ((age * 0.42 + m.phase) % 1);
              const a = m.angle + age * 2.2;
              const rad = 0.65 + Math.sin(p * Math.PI) * 0.55;
              m.mesh.position.set(Math.cos(a) * rad, p * 26.0, Math.sin(a) * rad);
              m.mesh.rotation.y += dt * 4.0;
              m.mat.opacity = Math.sin(p * Math.PI) * 0.90 * fade;
            });
          }
        }
      }

      // 접속 기준 상점 재고 꾸준 유지 등 우리 마을 평가 주기 업데이트
      this.tickVillageRating(dt);

      // 마을 손님 NPC 구매 루프
      this.updateCustomerNpcs(dt, tNow);
    },

    spawnLocationLightPillar(pos, colorHex = 0xfacc15) {
      if (!pos || typeof worldGroup === 'undefined' || !worldGroup) return null;
      if (this._activeLocationPillar && this._activeLocationPillar.group) {
        if (this._activeLocationPillar.group.parent) {
          this._activeLocationPillar.group.parent.remove(this._activeLocationPillar.group);
        }
        _disposeObjSafe(this._activeLocationPillar.group);
        this._activeLocationPillar = null;
      }
      const gx = Number(pos.x) || 0;
      const gz = Number(pos.z) || 0;
      const gy = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(gx, gz) : 0.25;
      const pillarH = 55.0;

      const grp = new THREE.Group();
      grp.position.set(gx, gy, gz);

      const beamGroup = new THREE.Group();
      const coreGeo = new THREE.CylinderGeometry(0.34, 0.62, pillarH, 12, 1, true);
      coreGeo.translate(0, pillarH * 0.5, 0);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);

      const auraGeo = new THREE.CylinderGeometry(0.95, 1.55, pillarH, 14, 1, true);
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
      const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 2.05, 24), haloMat);
      haloRing.rotation.x = -Math.PI * 0.5;
      haloRing.position.y = 0.20;

      const motes = [];
      const moteGeo = new THREE.OctahedronGeometry(0.22, 0);
      for (let i = 0; i < 8; i++) {
        const mMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.90, depthWrite: false });
        const mMesh = new THREE.Mesh(moteGeo, mMat);
        grp.add(mMesh);
        motes.push({ mesh: mMesh, mat: mMat, phase: i / 8, angle: (i / 8) * Math.PI * 2 });
      }

      grp.add(beamGroup, haloRing);
      worldGroup.add(grp);
      this._activeLocationPillar = {
        group: grp,
        beamGroup,
        coreMat,
        auraMat,
        haloMat,
        haloRing,
        motes,
        targetPos: { x: gx, y: gy, z: gz },
        life: 10.0,
        maxLife: 10.0
      };
      return this._activeLocationPillar;
    },

    locateBuilding(targetId) {
      const target = (targetId === 'bulletin')
        ? Object.assign({ name: '마을 게시판', icon: '📋' }, BULLETIN_POS)
        : (PROJECTS[targetId] || ACTIVITY_SPOTS[targetId] || DECORATIONS[targetId]);
      if (!target) return null;
      if (PROJECTS[targetId]) this.activeFocusBuildId = targetId;

      const pos = (targetId === 'pasture' && typeof this.getCurrentPastureFocusPos === 'function')
        ? this.getCurrentPastureFocusPos()
        : (target.locatePos || target.pos || target.offerPos || target.interactPos || target.teleportPos || { x: 0, z: -12 });
      const colorMap = {
        rock_house: 0x34d399,
        temple: 0xfacc15,
        dorcas: 0xec4899,
        craft_shop: 0xf59e0b,
        shop_milk: 0x38bdf8,
        shop_fish: 0x0284c7,
        shop_grain: 0xf59e0b,
        shop_cloth: 0xec4899,
        well: 0x06b6d4,
        fishing: 0x38bdf8,
        farm: 0x84cc16,
        pasture: 0xfbbf24,
        decor_feast_courtyard: 0xfb7185,
        decor_landmark_tree: 0x22c55e
      };
      const colorHex = colorMap[targetId] || 0xfacc15;

      let dist = 0;
      if (typeof playerPos !== 'undefined' && playerPos) {
        const dx = pos.x - playerPos.x;
        const dz = pos.z - playerPos.z;
        dist = Math.hypot(dx, dz);
        if (dist > 0.4) {
          const aimYaw = Math.atan2(-dx, -dz);
          if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = aimYaw;
          if (typeof playerFacing !== 'undefined') playerFacing = Math.atan2(dx, dz);
        }
      }

      this.spawnLocationLightPillar(pos, colorHex);
      this.closeJournalModal();
      this.closeBulletinModal();
      this.closeTempleOfferModal();
      if (typeof this.closeDorcasOfferModal === 'function') this.closeDorcasOfferModal();
      this.closeCraftShopModal();
      if (typeof this.closeGrainShopModal === 'function') this.closeGrainShopModal();

      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
      if (typeof playSfx === 'function') playSfx('boost');
      if (typeof showToast === 'function') {
        showToast(targetId === 'bulletin'
          ? `🔭 [📋 마을 게시판] 방향을 비추었어요! (약 ${Math.round(dist)}m · 하늘 빛기둥 확인!)`
          : `🔭 [${target.icon || '📌'} ${target.name}] 방향을 비추었어요! (약 ${Math.round(dist)}m · 솟아오른 빛기둥을 따라가 보세요!)`);
      }
      return { ok: true, targetId, pos, dist };
    },

    locateDirectPosition(pos, opts = {}) {
      if (!pos || !Number.isFinite(Number(pos.x)) || !Number.isFinite(Number(pos.z))) return null;
      const targetPos = { x: Number(pos.x), z: Number(pos.z) };
      const colorHex = Number(opts.colorHex) || 0xfacc15;
      const label = String(opts.label || '목표 지점');

      let dist = 0;
      if (typeof playerPos !== 'undefined' && playerPos) {
        const dx = targetPos.x - playerPos.x;
        const dz = targetPos.z - playerPos.z;
        dist = Math.hypot(dx, dz);
        if (dist > 0.4) {
          const aimYaw = Math.atan2(-dx, -dz);
          if (typeof cameraTargetYaw !== 'undefined') cameraTargetYaw = aimYaw;
          if (typeof playerFacing !== 'undefined') playerFacing = Math.atan2(dx, dz);
        }
      }

      this.spawnLocationLightPillar(targetPos, colorHex);
      this.closeJournalModal();
      this.closeBulletinModal();
      this.closeTempleOfferModal();
      if (typeof this.closeDorcasOfferModal === 'function') this.closeDorcasOfferModal();
      this.closeCraftShopModal();
      if (typeof this.closeGrainShopModal === 'function') this.closeGrainShopModal();

      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
      if (typeof playSfx === 'function') playSfx('boost');
      if (typeof showToast === 'function') {
        showToast(`🔭 [${label}] 방향을 비추었어요! (약 ${Math.round(dist)}m · 솟아오른 빛기둥을 따라가 보세요!)`);
      }
      return { ok: true, pos: targetPos, dist };
    },

    teleportToActivity(targetId) {
      return this.locateBuilding(targetId);
    },

    teleportToProject(targetId) {
      return this.locateBuilding(targetId);
    },

    // =========================================================================
    // [마을 일지 전용 동화책풍 인라인 SVG 일러스트 라이브러리 (WebGL 미지원 시 폴백)]
    // =========================================================================
    getJournalIllustrationSvg(key, extraClass = '') {
      const uid = (this._svgUid = (this._svgUid || 0) + 1);
      const wrap = (inner, vb = '0 0 80 64') =>
        `<span class="mp-jn-illus ${extraClass}" aria-hidden="true"><svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${inner}</svg></span>`;
      const wrapFramed = (inner, opts) => {
        const x = opts.x, y = opts.y, w = opts.w, h = opts.h, rx = opts.rx;
        const clipId = `mpJnClip_${uid}`;
        return `<span class="mp-jn-illus ${extraClass}" aria-hidden="true"><svg viewBox="${opts.vb}" xmlns="http://www.w3.org/2000/svg"><defs>${opts.defs || ''}<clipPath id="${clipId}"><rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${Math.max(1, rx - 0.5)}"/></clipPath></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${opts.fill}"/><g clip-path="url(#${clipId})">${inner}</g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="${opts.stroke}" stroke-width="${opts.strokeWidth || 2}"/></svg></span>`;
      };
      const svgs = {
        temple: () => wrapFramed(`
          <path d="M2 74 Q45 64 80 72 Q120 62 158 74 L158 94 L2 94 Z" fill="#d9c08c"/>
          <ellipse cx="22" cy="58" rx="7" ry="15" fill="#4d7c3f" stroke="#2f5226" stroke-width="1.4"/>
          <ellipse cx="138" cy="56" rx="7" ry="16" fill="#4d7c3f" stroke="#2f5226" stroke-width="1.4"/>
          <rect x="34" y="54" width="92" height="22" rx="2" fill="#efe2c4" stroke="#6b4423" stroke-width="1.8"/>
          <rect x="44" y="34" width="72" height="22" rx="2" fill="#f7ebd2" stroke="#6b4423" stroke-width="1.8"/>
          <rect x="58" y="16" width="44" height="22" rx="2" fill="#fde68a" stroke="#78350f" stroke-width="2"/>
          <rect x="55" y="12" width="50" height="5" rx="2" fill="#f59e0b" stroke="#78350f" stroke-width="1.5"/>
          <rect x="72" y="22" width="16" height="16" rx="1.5" fill="#78350f"/>
          <rect x="64" y="60" width="32" height="16" fill="#e2cda4" stroke="#6b4423" stroke-width="1.4"/>
          <line x1="64" y1="65" x2="96" y2="65" stroke="#6b4423" stroke-width="1.2"/>
          <line x1="64" y1="70" x2="96" y2="70" stroke="#6b4423" stroke-width="1.2"/>
          <rect x="116" y="48" width="6" height="12" fill="#b45309"/>
          <path d="M115 47 Q119 39 123 47 Z" fill="#f97316"/>
          <rect x="38" y="48" width="6" height="12" fill="#b45309"/>
          <path d="M37 47 Q41 39 45 47 Z" fill="#f97316"/>
          <g transform="translate(8,68)">
            <rect x="0" y="6" width="22" height="6" rx="2" fill="#a16207" stroke="#5c3410" stroke-width="1.2"/>
            <rect x="2" y="1" width="22" height="6" rx="2" fill="#b45309" stroke="#5c3410" stroke-width="1.2"/>
          </g>
          <g transform="translate(128,70)">
            <ellipse cx="10" cy="10" rx="10" ry="6" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/>
            <ellipse cx="19" cy="12" rx="7" ry="4.5" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
          </g>
        `, {
          vb: '0 0 160 96', x: 2, y: 2, w: 156, h: 92, rx: 10,
          fill: `url(#jnSkyT_${uid})`, stroke: '#c2955a', strokeWidth: 2,
          defs: `<linearGradient id="jnSkyT_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#bae6fd"/><stop offset="100%" stop-color="#fef3c7"/></linearGradient>`
        }),
        dorcas: () => wrapFramed(`
          <path d="M12 68 L108 68 L108 82 L12 82 Z" fill="#e9d5b5" stroke="#78350f" stroke-width="1.5"/>
          <rect x="16" y="42" width="44" height="28" rx="4" fill="#fff1f2" stroke="#9d174d" stroke-width="1.8"/>
          <rect x="18" y="46" width="14" height="10" rx="3" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
          <path d="M32 50 Q45 45 58 51 L58 65 L32 65 Z" fill="#f9a8d4" stroke="#be185d" stroke-width="1.4"/>
          <circle cx="26" cy="41" r="6.5" fill="#fde0c2" stroke="#78350f" stroke-width="1.4"/>
          <rect x="20" y="37" width="12" height="3.5" rx="1.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
          <g transform="translate(68,36)">
            <rect x="0" y="14" width="34" height="22" rx="3" fill="#be185d" stroke="#831843" stroke-width="1.6"/>
            <rect x="-2" y="10" width="38" height="6" rx="2" fill="#f472b6" stroke="#831843" stroke-width="1.4"/>
            <path d="M17 28 C11 23 9 18 13 15 C15.5 13 17 15.5 17 15.5 C17 15.5 18.5 13 21 15 C25 18 23 23 17 28 Z" fill="#fef08a"/>
            <circle cx="17" cy="4" r="4.5" fill="#facc15" stroke="#a16207" stroke-width="1.2"/>
          </g>
          <path d="M52 24 C45 18 42 12 47 8 C50 6 52 9 52 9 C52 9 54 6 57 8 C62 12 59 18 52 24 Z" fill="#ec4899" stroke="#9d174d" stroke-width="1.3"/>
        `, {
          vb: '0 0 120 92', x: 2, y: 2, w: 116, h: 88, rx: 10,
          fill: `url(#jnBgD_${uid})`, stroke: '#db2777', strokeWidth: 2,
          defs: `<linearGradient id="jnBgD_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fdf2f8"/><stop offset="100%" stop-color="#fef3c7"/></linearGradient>`
        }),
        village_celebration: () => wrapFramed(`
          <path d="M2 74 Q70 65 140 72 Q210 64 278 74 L278 94 L2 94 Z" fill="#d9e5b2"/>
          <path d="M10 18 Q75 30 140 16 Q205 30 270 18" fill="none" stroke="#9a3412" stroke-width="1.4"/>
          <polygon points="34,21 40,30 46,22" fill="#f43f5e"/><polygon points="62,24 68,33 74,25" fill="#3b82f6"/>
          <polygon points="92,22 98,31 104,22" fill="#eab308"/><polygon points="172,22 178,31 184,22" fill="#10b981"/>
          <polygon points="204,24 210,33 216,23" fill="#f97316"/><polygon points="236,21 242,30 248,20" fill="#8b5cf6"/>
          <g transform="translate(14,32)">
            <rect x="4" y="14" width="38" height="32" rx="2" fill="#fde68a" stroke="#6b4423" stroke-width="1.6"/>
            <path d="M0 14 L46 14 L42 6 L4 6 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.4"/>
            <rect x="17" y="26" width="12" height="20" rx="6" fill="#78350f"/>
          </g>
          <g transform="translate(74,22)">
            <rect x="4" y="20" width="54" height="36" rx="2" fill="#f5e6c8" stroke="#6b4423" stroke-width="1.8"/>
            <rect x="14" y="6" width="34" height="16" rx="2" fill="#fde68a" stroke="#78350f" stroke-width="1.6"/>
            <rect x="24" y="34" width="14" height="22" rx="7" fill="#78350f"/>
          </g>
          <g transform="translate(146,34)">
            <rect x="2" y="12" width="44" height="30" rx="2" fill="#f5e1b9" stroke="#6b4423" stroke-width="1.6"/>
            <path d="M-2 12 L50 12 L46 4 L2 4 Z" fill="#f59e0b" stroke="#92400e" stroke-width="1.4"/>
            <rect x="18" y="24" width="12" height="18" fill="#78350f"/>
          </g>
          <g transform="translate(206,36)">
            <rect x="4" y="12" width="46" height="28" rx="2" fill="#fef3c7" stroke="#6b4423" stroke-width="1.6"/>
            <path d="M0 12 L54 12 L50 4 L4 4 Z" fill="#ec4899" stroke="#9d174d" stroke-width="1.4"/>
            <rect x="20" y="22" width="12" height="18" fill="#78350f"/>
          </g>
          <circle cx="116" cy="64" r="5" fill="#fde68a" stroke="#78350f" stroke-width="1.2"/><rect x="111" y="69" width="10" height="12" rx="3" fill="#0ea5e9" stroke="#0369a1" stroke-width="1.2"/>
          <circle cx="138" cy="63" r="5" fill="#fed7aa" stroke="#78350f" stroke-width="1.2"/><rect x="133" y="68" width="10" height="13" rx="3" fill="#ef4444" stroke="#991b1b" stroke-width="1.2"/>
          <circle cx="162" cy="65" r="5" fill="#fde68a" stroke="#78350f" stroke-width="1.2"/><rect x="157" y="70" width="10" height="11" rx="3" fill="#22c55e" stroke="#166534" stroke-width="1.2"/>
        `, {
          vb: '0 0 280 96', x: 2, y: 2, w: 276, h: 92, rx: 12,
          fill: `url(#jnSkyC_${uid})`, stroke: '#c2955a', strokeWidth: 2,
          defs: `<linearGradient id="jnSkyC_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#dbeafe"/><stop offset="100%" stop-color="#fef9c3"/></linearGradient>`
        }),
        decor_flowers: () => wrap(`
          <path d="M24 38 L56 38 L50 56 L30 56 Z" fill="#d97706" stroke="#78350f" stroke-width="1.8"/>
          <rect x="21" y="34" width="38" height="6" rx="2" fill="#f59e0b" stroke="#78350f" stroke-width="1.6"/>
          <path d="M30 34 Q26 22 33 18 M40 34 Q40 20 40 14 M50 34 Q54 22 48 18" stroke="#15803d" stroke-width="2.4" fill="none"/>
          <circle cx="31" cy="17" r="6" fill="#fb7185" stroke="#be123c" stroke-width="1.4"/><circle cx="31" cy="17" r="2.2" fill="#fde047"/>
          <circle cx="40" cy="13" r="6.5" fill="#c084fc" stroke="#6b21a8" stroke-width="1.4"/><circle cx="40" cy="13" r="2.4" fill="#fde047"/>
          <circle cx="49" cy="18" r="5.5" fill="#f43f5e" stroke="#9f1239" stroke-width="1.4"/><circle cx="49" cy="18" r="2" fill="#fde047"/>
        `),
        decor_landmark_tree: () => wrap(`
          <ellipse cx="40" cy="54" rx="28" ry="6" fill="#a3e635" stroke="#4d7c0f" stroke-width="1.5"/>
          <path d="M35 53 L37 30 L43 30 L45 53 Z" fill="#854d0e" stroke="#451a03" stroke-width="1.8"/>
          <circle cx="40" cy="23" r="15" fill="#22c55e" stroke="#166534" stroke-width="1.8"/>
          <circle cx="28" cy="28" r="10" fill="#4ade80" stroke="#166534" stroke-width="1.6"/>
          <circle cx="52" cy="28" r="10" fill="#16a34a" stroke="#14532d" stroke-width="1.6"/>
          <path d="M12 46 L26 38 L29 50 L15 50 Z" fill="#fef3c7" stroke="#92400e" stroke-width="1.4"/>
        `),
        decor_feast_courtyard: () => wrap(`
          <rect x="14" y="24" width="52" height="28" rx="4" fill="#fef3c7" stroke="#b45309" stroke-width="1.6"/>
          <path d="M10 24 L70 24 L64 14 L16 14 Z" fill="#f43f5e" stroke="#9f1239" stroke-width="1.6"/>
          <rect x="22" y="34" width="36" height="8" rx="2" fill="#b45309" stroke="#5c3410" stroke-width="1.4"/>
          <ellipse cx="32" cy="33" rx="5" ry="2.5" fill="#fde68a"/><ellipse cx="48" cy="33" rx="5" ry="2.5" fill="#fde68a"/>
          <rect x="15" y="42" width="7" height="11" rx="2" fill="#38bdf8" stroke="#0369a1" stroke-width="1.2"/>
          <rect x="58" y="42" width="7" height="11" rx="2" fill="#38bdf8" stroke="#0369a1" stroke-width="1.2"/>
        `),
        decor_house_interior: () => wrap(`
          <rect x="12" y="14" width="56" height="40" rx="5" fill="#fef3c7" stroke="#78350f" stroke-width="1.8"/>
          <ellipse cx="40" cy="46" rx="20" ry="6" fill="#fb7185" stroke="#9f1239" stroke-width="1.4"/>
          <rect x="18" y="30" width="24" height="13" rx="3" fill="#d97706" stroke="#78350f" stroke-width="1.5"/>
          <rect x="48" y="20" width="14" height="24" rx="2" fill="#b45309" stroke="#78350f" stroke-width="1.5"/>
          <line x1="50" y1="27" x2="60" y2="27" stroke="#fef3c7" stroke-width="2"/>
          <line x1="50" y1="34" x2="60" y2="34" stroke="#fef3c7" stroke-width="2"/>
        `),
        fishing: () => wrapFramed(`
          <path d="M4 42 Q22 36 38 42 Q54 48 76 41 L76 60 L4 60 Z" fill="#38bdf8"/>
          <path d="M4 42 Q22 36 38 42 Q54 48 76 41" fill="none" stroke="#0284c7" stroke-width="1.4"/>
          <path d="M18 46 Q30 10 56 16" fill="none" stroke="#92400e" stroke-width="2.6" stroke-linecap="round"/>
          <line x1="56" y1="16" x2="54" y2="34" stroke="#475569" stroke-width="1.3"/>
          <ellipse cx="49" cy="34" rx="10" ry="5.5" fill="#60a5fa" stroke="#1e40af" stroke-width="1.5"/>
          <polygon points="58,34 66,29 66,39" fill="#3b82f6" stroke="#1e40af" stroke-width="1.3"/>
          <circle cx="44" cy="33" r="1.4" fill="#0f172a"/>
        `, { vb: '0 0 80 64', x: 4, y: 4, w: 72, h: 56, rx: 10, fill: '#e0f2fe', stroke: '#7dd3fc', strokeWidth: 1.6 }),
        farm: () => wrapFramed(`
          <path d="M4 45 Q40 39 76 45 L76 60 L4 60 Z" fill="#84cc16"/>
          <g stroke="#b45309" stroke-width="2">
            <line x1="28" y1="48" x2="26" y2="22"/><line x1="36" y1="48" x2="36" y2="18"/><line x1="44" y1="48" x2="46" y2="22"/>
          </g>
          <ellipse cx="25" cy="21" rx="4.5" ry="8" fill="#facc15" stroke="#a16207" stroke-width="1.4" transform="rotate(-10 25 21)"/>
          <ellipse cx="36" cy="17" rx="4.8" ry="9" fill="#fde047" stroke="#a16207" stroke-width="1.4"/>
          <ellipse cx="47" cy="21" rx="4.5" ry="8" fill="#facc15" stroke="#a16207" stroke-width="1.4" transform="rotate(10 47 21)"/>
          <rect x="52" y="35" width="14" height="13" rx="2" fill="#92400e" stroke="#451a03" stroke-width="1.4"/>
          <ellipse cx="59" cy="35" rx="7" ry="2.6" fill="#38bdf8" stroke="#0369a1" stroke-width="1.2"/>
        `, { vb: '0 0 80 64', x: 4, y: 4, w: 72, h: 56, rx: 10, fill: '#ecfccb', stroke: '#bef264', strokeWidth: 1.6 }),
        pasture: () => wrapFramed(`
          <path d="M4 42 Q40 36 76 42 L76 60 L4 60 Z" fill="#4ade80"/>
          <rect x="29" y="42" width="4" height="10" rx="1" fill="#334155"/><rect x="45" y="42" width="4" height="10" rx="1" fill="#334155"/>
          <circle cx="32" cy="34" r="10" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
          <circle cx="43" cy="34" r="10" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
          <circle cx="38" cy="29" r="9" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
          <ellipse cx="52" cy="31" rx="7" ry="6" fill="#475569" stroke="#1e293b" stroke-width="1.4"/>
          <circle cx="54" cy="30" r="1.3" fill="#ffffff"/>
        `, { vb: '0 0 80 64', x: 4, y: 4, w: 72, h: 56, rx: 10, fill: '#dcfce7', stroke: '#86efac', strokeWidth: 1.6 }),
        rock_house: () => wrap(`
          <path d="M6 52 Q24 41 40 43 Q60 41 74 52 Z" fill="#94a3b8" stroke="#475569" stroke-width="1.6"/>
          <rect x="16" y="20" width="48" height="27" rx="3" fill="#fde68a" stroke="#78350f" stroke-width="1.8"/>
          <path d="M12 20 L68 20 L62 11 L18 11 Z" fill="#eab308" stroke="#854d0e" stroke-width="1.6"/>
          <rect x="33" y="30" width="14" height="17" rx="7" fill="#78350f"/>
          <rect x="21" y="25" width="8" height="8" rx="1" fill="#93c5fd" stroke="#78350f" stroke-width="1.2"/>
          <rect x="51" y="25" width="8" height="8" rx="1" fill="#93c5fd" stroke="#78350f" stroke-width="1.2"/>
        `),
        shop_milk: () => wrap(`
          <rect x="14" y="22" width="52" height="32" rx="3" fill="#fffbeb" stroke="#78350f" stroke-width="1.8"/>
          <path d="M10 22 L70 22 L65 12 L15 12 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.6"/>
          <rect x="34" y="29" width="12" height="19" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.5"/>
          <rect x="36" y="25" width="8" height="4" rx="1" fill="#f8fafc" stroke="#0284c7" stroke-width="1.2"/>
        `),
        shop_fish: () => wrap(`
          <rect x="14" y="22" width="52" height="32" rx="3" fill="#f0f9ff" stroke="#78350f" stroke-width="1.8"/>
          <path d="M10 22 L70 22 L65 12 L15 12 Z" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.6"/>
          <ellipse cx="38" cy="39" rx="11" ry="6" fill="#60a5fa" stroke="#1e3a8a" stroke-width="1.5"/>
          <polygon points="48,39 55,34 55,44" fill="#3b82f6" stroke="#1e3a8a" stroke-width="1.3"/>
        `),
        shop_grain: () => wrap(`
          <rect x="14" y="22" width="52" height="32" rx="3" fill="#fef9c3" stroke="#78350f" stroke-width="1.8"/>
          <path d="M10 22 L70 22 L65 12 L15 12 Z" fill="#f59e0b" stroke="#92400e" stroke-width="1.6"/>
          <ellipse cx="40" cy="40" rx="14" ry="8" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <path d="M34 36 L37 40 M41 35 L43 40 M46 37 L48 41" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
        `),
        shop_cloth: () => wrap(`
          <rect x="14" y="22" width="52" height="32" rx="3" fill="#fdf2f8" stroke="#78350f" stroke-width="1.8"/>
          <path d="M10 22 L70 22 L65 12 L15 12 Z" fill="#ec4899" stroke="#9d174d" stroke-width="1.6"/>
          <path d="M27 30 L34 27 Q40 31 46 27 L53 30 L50 36 L47 35 L47 47 L33 47 L33 35 L30 36 Z" fill="#f9a8d4" stroke="#9d174d" stroke-width="1.5"/>
        `),
        wood: () => wrap(`
          <rect x="14" y="28" width="46" height="12" rx="5" fill="#b45309" stroke="#5c3410" stroke-width="1.8"/>
          <rect x="20" y="18" width="46" height="12" rx="5" fill="#d97706" stroke="#5c3410" stroke-width="1.8"/>
          <circle cx="62" cy="24" r="5" fill="#fde68a" stroke="#5c3410" stroke-width="1.4"/>
        `),
        stone: () => wrap(`
          <polygon points="18,46 24,24 44,18 62,30 58,48 24,50" fill="#94a3b8" stroke="#475569" stroke-width="1.8"/>
          <polygon points="44,18 62,30 58,48 42,42" fill="#cbd5e1" opacity="0.7"/>
        `),
        fish: () => wrap(`
          <ellipse cx="36" cy="32" rx="16" ry="9.5" fill="#60a5fa" stroke="#1e40af" stroke-width="1.8"/>
          <polygon points="51,32 64,23 64,41" fill="#3b82f6" stroke="#1e40af" stroke-width="1.6"/>
          <circle cx="26" cy="30" r="2" fill="#0f172a"/>
        `),
        wheat: () => wrap(`
          <line x1="28" y1="52" x2="36" y2="18" stroke="#a16207" stroke-width="2.5"/>
          <line x1="40" y1="52" x2="40" y2="14" stroke="#a16207" stroke-width="2.5"/>
          <line x1="52" y1="52" x2="44" y2="18" stroke="#a16207" stroke-width="2.5"/>
          <ellipse cx="36" cy="18" rx="4.5" ry="9" fill="#facc15" stroke="#92400e" stroke-width="1.4" transform="rotate(-12 36 18)"/>
          <ellipse cx="40" cy="14" rx="4.8" ry="9.5" fill="#fde047" stroke="#92400e" stroke-width="1.4"/>
          <ellipse cx="44" cy="18" rx="4.5" ry="9" fill="#facc15" stroke="#92400e" stroke-width="1.4" transform="rotate(12 44 18)"/>
        `),
        milk: () => wrap(`
          <rect x="27" y="20" width="26" height="32" rx="5" fill="#f8fafc" stroke="#0284c7" stroke-width="1.8"/>
          <rect x="31" y="13" width="18" height="7" rx="2" fill="#38bdf8" stroke="#0284c7" stroke-width="1.6"/>
          <rect x="28" y="33" width="24" height="12" fill="#bae6fd"/>
        `),
        wool: () => wrap(`
          <circle cx="34" cy="34" r="12" fill="#ffffff" stroke="#64748b" stroke-width="1.6"/>
          <circle cx="46" cy="34" r="12" fill="#f8fafc" stroke="#64748b" stroke-width="1.6"/>
          <circle cx="40" cy="25" r="11" fill="#ffffff" stroke="#64748b" stroke-width="1.6"/>
          <path d="M31 28 Q40 22 49 30 M29 36 Q40 42 50 36" fill="none" stroke="#94a3b8" stroke-width="1.4"/>
        `),
        seed: () => wrap(`
          <path d="M22 48 Q40 42 58 48 Z" fill="#92400e"/>
          <line x1="40" y1="45" x2="40" y2="26" stroke="#15803d" stroke-width="2.6"/>
          <ellipse cx="32" cy="26" rx="8" ry="5" fill="#4ade80" stroke="#166534" stroke-width="1.5" transform="rotate(-22 32 26)"/>
          <ellipse cx="48" cy="24" rx="8" ry="5" fill="#22c55e" stroke="#166534" stroke-width="1.5" transform="rotate(22 48 24)"/>
        `),
        waterBucket: () => wrap(`
          <path d="M26 22 Q40 8 54 22" fill="none" stroke="#475569" stroke-width="2.4"/>
          <path d="M24 24 L56 24 L51 50 L29 50 Z" fill="#b45309" stroke="#5c3410" stroke-width="1.8"/>
          <ellipse cx="40" cy="25" rx="15" ry="4" fill="#38bdf8" stroke="#0284c7" stroke-width="1.4"/>
        `),
        feast: () => wrap(`
          <path d="M12 22 L68 22 L62 12 L18 12 Z" fill="#fb7185" stroke="#9f1239" stroke-width="1.6"/>
          <rect x="20" y="34" width="40" height="10" rx="3" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <ellipse cx="32" cy="32" rx="6" ry="3" fill="#fde68a"/><ellipse cx="48" cy="32" rx="6" ry="3" fill="#fde68a"/>
        `),
        offer: () => wrap(`
          <rect x="18" y="24" width="44" height="26" rx="4" fill="#b45309" stroke="#451a03" stroke-width="1.8"/>
          <rect x="16" y="18" width="48" height="8" rx="3" fill="#d97706" stroke="#451a03" stroke-width="1.8"/>
          <circle cx="34" cy="18" r="6" fill="#fde047" stroke="#a16207" stroke-width="1.4"/>
          <circle cx="46" cy="16" r="6" fill="#facc15" stroke="#a16207" stroke-width="1.4"/>
        `),
        stock: () => wrap(`
          <rect x="18" y="28" width="44" height="22" rx="3" fill="#d97706" stroke="#78350f" stroke-width="1.8"/>
          <circle cx="30" cy="24" r="6" fill="#fef3c7" stroke="#0284c7" stroke-width="1.4"/>
          <circle cx="41" cy="23" r="6" fill="#60a5fa" stroke="#1e40af" stroke-width="1.4"/>
          <circle cx="51" cy="25" r="6" fill="#facc15" stroke="#a16207" stroke-width="1.4"/>
        `)
      };
      return svgs[key] ? svgs[key]() : svgs.rock_house();
    },

    getNewsIllustrationKey(item) {
      const txt = `${(item && item.text) || ''} ${(item && item.icon) || ''}`;
      if (txt.includes('밀단') || txt.includes('수확') || txt.includes('황금 밀')) return 'wheat';
      if (txt.includes('씨앗')) return 'seed';
      if (txt.includes('우물') || txt.includes('물주기')) return 'waterBucket';
      if (txt.includes('생선') || txt.includes('물고기') || txt.includes('낚시')) return 'fish';
      if (txt.includes('양젖') || txt.includes('치즈')) return 'milk';
      if (txt.includes('양털') || txt.includes('옷가게')) return 'wool';
      if (txt.includes('도르가') || txt.includes('다친') || txt.includes('여관') || txt.includes('주막')) return 'dorcas';
      if (txt.includes('성전') || txt.includes('헌금')) return 'temple';
      if (txt.includes('거목')) return 'decor_landmark_tree';
      if (txt.includes('꽃길')) return 'decor_flowers';
      if (txt.includes('잔치') || txt.includes('이웃')) return 'feast';
      if (txt.includes('공방') || txt.includes('가구')) return 'decor_house_interior';
      if (txt.includes('반석')) return 'rock_house';
      return 'offer';
    },

    // =========================================================================
    // [마을살림 공방 · 곡물 가게 전용 상품 메타데이터 & 커스텀 SVG 일러스트]
    // =========================================================================
    getCraftShopCategories() {
      return [
        { id: 'flowers', decorId: 'decor_flowers', icon: '🌺', fullLabel: '테라코타 꽃길', shortLabel: '꽃길' },
        { id: 'landmark', decorId: 'decor_landmark_tree', icon: '🌳', fullLabel: '은혜의 거목', shortLabel: '거목' },
        { id: 'feast', decorId: 'decor_feast_courtyard', icon: '🎉', fullLabel: '잔치집 증축', shortLabel: '잔치' },
        { id: 'interior', decorId: 'decor_house_interior', icon: '🛋️', fullLabel: '실내 가구', shortLabel: '가구' }
      ];
    },

    getCraftShopItemMeta(decorId, stepIdx) {
      const idx = Math.max(0, Number(stepIdx) || 0);
      const d = DECORATIONS[decorId];
      const steps = (d && Array.isArray(d.steps)) ? d.steps : [];
      const rawStep = steps[idx];
      const fullLabel = rawStep ? String(rawStep.label) : (d ? d.name : '');

      if (decorId === 'decor_flowers') {
        const isAnemone = [0, 2, 4, 7].includes(idx);
        const fName = isAnemone ? '아네모네' : '우슬초';
        return {
          shortLabel: `${idx + 1}번 ${fName}`,
          fullLabel: `${idx + 1}번 ${fName} 테라코타 화분`,
          placeTag: idx < 4 ? '상점 거리 북쪽 입구' : '상점 거리 남쪽 광장',
          detailDesc: isAnemone
            ? '붉고 선명한 아네모네 꽃이 가득 핀 테라코타 화분으로 상점 거리를 화사하게 꾸며요.'
            : '보랏빛 우슬초 꽃이 탐스럽게 피어난 테라코타 화분으로 갈릴리 거리에 향기를 더해요.'
        };
      }
      if (decorId === 'decor_landmark_tree') {
        const meta = [
          { shortLabel: '1단 돌벤치', fullLabel: '1단 원형 돌벤치', placeTag: '서북쪽 평지 (-50, -28)', detailDesc: '은혜의 거목 광장 바깥쪽에 놓이는 넓고 아늑한 1단 원형 돌벤치예요.' },
          { shortLabel: '2단 돌벤치', fullLabel: '2단 원형 돌벤치', placeTag: '서북쪽 평지 (-50, -28)', detailDesc: '1단 안쪽에 한 층 높게 쌓아 올려 친구들이 둘러앉을 수 있는 2단 돌벤치예요.' },
          { shortLabel: '초대형 거목', fullLabel: '은혜의 초대형 고대 거목', placeTag: '서북쪽 평지 중앙', detailDesc: '시냇가 나무처럼 웅장한 그늘을 드리우는 마을의 상징 초대형 고대 거목이에요!' },
          { shortLabel: '천막 1 (남측)', fullLabel: '남측 아마포 그늘 천막', placeTag: '거목 광장 남쪽', detailDesc: '거목 광장 남쪽에서 시원한 그늘을 만들어 주는 아마포 천막이에요.' },
          { shortLabel: '천막 2 (서측)', fullLabel: '서측 아마포 그늘 천막', placeTag: '거목 광장 서쪽', detailDesc: '거목 광장 서쪽 쉼터에 세우는 높은 아마포 그늘 천막이에요.' },
          { shortLabel: '천막 3 (북측)', fullLabel: '북측 아마포 그늘 천막', placeTag: '거목 광장 북쪽', detailDesc: '거목 광장 북쪽에서 바람을 맞으며 쉬어 가는 높은 그늘 천막이에요.' }
        ];
        return meta[idx] || { shortLabel: fullLabel, fullLabel, placeTag: '거목 광장', detailDesc: d ? d.desc : '' };
      }
      if (decorId === 'decor_feast_courtyard') {
        const meta = [
          { shortLabel: '벽 1 (외벽·바닥)', fullLabel: '벽 1 · 서측 안뜰 외벽 & 판석 바닥', placeTag: '반석 위의 집 앞마당', detailDesc: '앞마당 전체에 고운 판석 바닥을 깔고 촛불 감실이 달린 서측 돌담 외벽을 세워요.' },
          { shortLabel: '벽 2 (연결벽·문)', fullLabel: '벽 2 · 북서·동남 연결 벽 & 출입문', placeTag: '잔치집 북서·동남', detailDesc: '나무 출입문과 덧문 창이 달린 북서 벽과 동남 보조 벽을 이어 아늑한 마당을 만들어요.' },
          { shortLabel: '돌담 & 대문', fullLabel: '정면 허리 돌담 & 중앙 대문', placeTag: '잔치집 정면 입구', detailDesc: '정면 허리 높이 돌담과 석조 문기둥을 세워 손님을 맞이하는 넓은 대문을 열어요.' },
          { shortLabel: '안뜰 천막 3기', fullLabel: '안뜰 그늘 천막 3기', placeTag: '잔치집 안뜰 좌·우', detailDesc: '햇빛을 가려 주는 세 개의 넓은 아마포 천막을 잔치 마당 양쪽에 펼쳐요.' },
          { shortLabel: '돗자리 & 방석', fullLabel: '갈대 돗자리 3기 & 색색 방석', placeTag: '잔치집 천막 아래', detailDesc: '천막 아래 포근한 갈대 돗자리와 알록달록한 손님 방석 12개를 깔아요.' },
          { shortLabel: '잔치 밥상 & 음식', fullLabel: '잔치 밥상 3기 & 빵·포도·금잔', placeTag: '잔치집 돗자리 위', detailDesc: '따뜻한 빵과 달콤한 포도, 황금 잔이 차려진 정겨운 잔치 밥상을 놓아요.' },
          { shortLabel: '포도주 항아리', fullLabel: '포도주 대야 & 토기 항아리', placeTag: '잔치집 마당 안쪽', detailDesc: '나무 받침대 위의 큰 포도주 대야와 국자, 적갈색 항아리 4기를 준비해요.' },
          { shortLabel: '흰 물항아리 6개', fullLabel: '문 밖 정결 흰 돌항아리 6개', placeTag: '잔치집 대문 밖', detailDesc: '가나의 혼인잔치처럼 대문 밖에 흰 돌항아리 여섯과 놋대야·수건을 배치해요.' },
          { shortLabel: '이웃 초청하기', fullLabel: '🎊 이웃 사람들 잔치에 초청하기', placeTag: '잔치집 마당', detailDesc: '잔치집이 완성되었어요! 🪙20 달란트로 동네 이웃들을 잔치에 초대해 함께 기뻐해요.' }
        ];
        return meta[idx] || { shortLabel: fullLabel, fullLabel, placeTag: '잔치집 앞마당', detailDesc: d ? d.desc : '' };
      }
      if (decorId === 'decor_house_interior') {
        const meta = [
          { shortLabel: '1층 양탄자·방석', fullLabel: '1층 직조 양탄자 & 색색 방석', placeTag: '반석 위의 집 1층 중앙', detailDesc: '1층 교제실 한가운데 붉고 황금빛이 어우러진 직조 양탄자와 포근한 방석을 깔아요.' },
          { shortLabel: '1층 식탁·벤치', fullLabel: '1층 긴 교제 식탁 & 나무 벤치', placeTag: '반석 위의 집 1층 서측', detailDesc: '친구들과 나란히 앉아 빵과 잔을 나누며 이야기할 수 있는 긴 원목 식탁을 놓아요.' },
          { shortLabel: '1층 토기 선반', fullLabel: '1층 토기 선반 & 저장 항아리', placeTag: '반석 위의 집 1층 동측', detailDesc: '동쪽 벽 곁에 2단 목재 선반과 생활 그릇, 고운 저장 항아리를 가지런히 진열해요.' },
          { shortLabel: '1층 등잔대·악기', fullLabel: '1층 청동 등잔대 & 하프·소고', placeTag: '반석 위의 집 1층 실내', detailDesc: '1층 실내를 환히 비추는 청동 등잔대 두 기와 찬양용 하프(키노르)·소고 코너를 꾸며요.' },
          { shortLabel: '2층 말씀 책상', fullLabel: '2층 다락방 말씀 책상 & 책장', placeTag: '반석 위의 집 2층 다락', detailDesc: '2층 다락에 푸른 양탄자와 두루마리 말씀 책상, 성경 두루마리 책장을 채워요.' },
          { shortLabel: '2층 테라스 벤치', fullLabel: '2층 테라스 벤치 & 미니 화분', placeTag: '반석 위의 집 2층 야외', detailDesc: '시원한 마을 풍경이 내려다보이는 2층 옥상 테라스에 원목 벤치와 미니 화분을 놓아요.' }
        ];
        return meta[idx] || { shortLabel: fullLabel, fullLabel, placeTag: '반석 위의 집 실내', detailDesc: d ? d.desc : '' };
      }
      return { shortLabel: fullLabel, fullLabel, placeTag: '마을', detailDesc: d ? d.desc : '' };
    },

    getShopItemSvg(decorId, stepIdx) {
      const idx = Math.max(0, Number(stepIdx) || 0);
      const uid = (this._svgUid = (this._svgUid || 0) + 1);
      const clipId = `mpShopClip_${uid}`;
      const wrap = (inner, bg = '#fffbeb', stroke = '#eab308') => `
        <svg viewBox="0 0 96 76" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <clipPath id="${clipId}"><rect x="4" y="4" width="88" height="68" rx="9"/></clipPath>
          </defs>
          <rect x="2" y="2" width="92" height="72" rx="11" fill="${bg}"/>
          <g clip-path="url(#${clipId})">${inner}</g>
          <rect x="2" y="2" width="92" height="72" rx="11" fill="none" stroke="${stroke}" stroke-width="1.6"/>
        </svg>
      `;

      if (decorId === 'decor_flowers') {
        const isAnemone = [0, 2, 4, 7].includes(idx);
        const bg = isAnemone ? '#fff1f2' : '#faf5ff';
        const brd = isAnemone ? '#fb7185' : '#c084fc';
        const blooms = isAnemone
          ? `
            <g transform="translate(34,25)">
              <circle cx="0" cy="-5" r="5" fill="#f43f5e"/><circle cx="5" cy="0" r="5" fill="#fb7185"/><circle cx="0" cy="5" r="5" fill="#e11d48"/><circle cx="-5" cy="0" r="5" fill="#fb7185"/>
              <circle cx="0" cy="0" r="3.2" fill="#fde047"/>
            </g>
            <g transform="translate(49,19)">
              <circle cx="0" cy="-5.5" r="5.5" fill="#e11d48"/><circle cx="5.5" cy="0" r="5.5" fill="#f43f5e"/><circle cx="0" cy="5.5" r="5.5" fill="#be123c"/><circle cx="-5.5" cy="0" r="5.5" fill="#f43f5e"/>
              <circle cx="0" cy="0" r="3.5" fill="#fde047"/>
            </g>
            <g transform="translate(63,27)">
              <circle cx="0" cy="-4.5" r="4.5" fill="#fb7185"/><circle cx="4.5" cy="0" r="4.5" fill="#f43f5e"/><circle cx="0" cy="4.5" r="4.5" fill="#e11d48"/><circle cx="-4.5" cy="0" r="4.5" fill="#f43f5e"/>
              <circle cx="0" cy="0" r="2.8" fill="#fde047"/>
            </g>
          `
          : `
            <g fill="#a855f7" stroke="#6b21a8" stroke-width="1">
              <ellipse cx="35" cy="25" rx="4" ry="8" transform="rotate(-12 35 25)"/>
              <ellipse cx="48" cy="18" rx="4.6" ry="10"/>
              <ellipse cx="61" cy="25" rx="4" ry="8" transform="rotate(12 61 25)"/>
            </g>
            <g fill="#e9d5ff">
              <circle cx="48" cy="14" r="2"/><circle cx="48" cy="20" r="2.2"/><circle cx="35" cy="23" r="1.8"/><circle cx="61" cy="23" r="1.8"/>
            </g>
          `;
        return wrap(`
          <ellipse cx="48" cy="65" rx="26" ry="5" fill="#d9f99d"/>
          <path d="M35 42 Q32 30 35 24 M48 42 Q48 27 48 18 M61 42 Q64 30 61 25" stroke="#15803d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <path d="M37 42 Q26 35 28 43 Z M59 42 Q70 35 68 43 Z" fill="#22c55e" stroke="#166534" stroke-width="1.2"/>
          ${blooms}
          <path d="M31 44 L65 44 L58 65 L38 65 Z" fill="#d97706" stroke="#78350f" stroke-width="1.8"/>
          <rect x="28" y="39" width="40" height="7" rx="2.5" fill="#f59e0b" stroke="#78350f" stroke-width="1.6"/>
          <rect x="7" y="8" width="20" height="13" rx="6" fill="#ffffff" stroke="${brd}" stroke-width="1.3"/>
          <text x="17" y="17.5" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#451a03">#${idx + 1}</text>
        `, bg, brd);
      }

      if (decorId === 'decor_landmark_tree') {
        if (idx === 0) {
          return wrap(`
            <path d="M4 54 Q48 46 92 54 L92 72 L4 72 Z" fill="#bbf7d0"/>
            <ellipse cx="48" cy="52" rx="34" ry="12" fill="#e3d0ae" stroke="#78350f" stroke-width="1.6"/>
            <ellipse cx="48" cy="48" rx="32" ry="10" fill="#efe3ca" stroke="#92400e" stroke-width="1.6"/>
            <ellipse cx="48" cy="48" rx="19" ry="5.5" fill="#bbf7d0" stroke="#92400e" stroke-width="1.4"/>
            <text x="48" y="23" text-anchor="middle" font-size="10" font-weight="bold" fill="#78350f">1단 원형 돌벤치</text>
          `, '#f0fdf4', '#4ade80');
        }
        if (idx === 1) {
          return wrap(`
            <path d="M4 54 Q48 46 92 54 L92 72 L4 72 Z" fill="#bbf7d0"/>
            <ellipse cx="48" cy="54" rx="35" ry="12" fill="#d5be95" stroke="#78350f" stroke-width="1.5"/>
            <ellipse cx="48" cy="49" rx="32" ry="10" fill="#efe3ca" stroke="#92400e" stroke-width="1.5"/>
            <ellipse cx="48" cy="43" rx="22" ry="8" fill="#cbb286" stroke="#78350f" stroke-width="1.5"/>
            <ellipse cx="48" cy="39" rx="20" ry="6.5" fill="#f5ead4" stroke="#92400e" stroke-width="1.5"/>
            <ellipse cx="48" cy="39" rx="10" ry="3.5" fill="#bbf7d0" stroke="#92400e" stroke-width="1.2"/>
            <text x="48" y="19" text-anchor="middle" font-size="10" font-weight="bold" fill="#78350f">2단 돌벤치</text>
          `, '#f0fdf4', '#22c55e');
        }
        if (idx === 2) {
          return wrap(`
            <path d="M4 58 Q48 51 92 58 L92 72 L4 72 Z" fill="#86efac"/>
            <ellipse cx="48" cy="60" rx="32" ry="7" fill="#e3d0ae" stroke="#92400e" stroke-width="1.4"/>
            <path d="M41 59 L43 32 L53 32 L55 59 Z" fill="#854d0e" stroke="#451a03" stroke-width="1.8"/>
            <circle cx="48" cy="24" r="17" fill="#22c55e" stroke="#166534" stroke-width="1.8"/>
            <circle cx="31" cy="30" r="12" fill="#4ade80" stroke="#166534" stroke-width="1.6"/>
            <circle cx="65" cy="30" r="12" fill="#16a34a" stroke="#14532d" stroke-width="1.6"/>
            <circle cx="48" cy="17" r="11" fill="#4ade80"/>
          `, '#ecfccb', '#16a34a');
        }
        const dir = idx === 3 ? '남측' : (idx === 4 ? '서측' : '북측');
        const col = idx === 3 ? '#fef3c7' : (idx === 4 ? '#fde68a' : '#f5e6c8');
        return wrap(`
          <path d="M4 58 L92 58 L92 72 L4 72 Z" fill="#bbf7d0"/>
          <line x1="22" y1="26" x2="22" y2="62" stroke="#78350f" stroke-width="2.6"/>
          <line x1="74" y1="26" x2="74" y2="62" stroke="#78350f" stroke-width="2.6"/>
          <line x1="48" y1="18" x2="48" y2="60" stroke="#92400e" stroke-width="2.2"/>
          <path d="M14 28 Q48 14 82 28 L76 42 Q48 34 20 42 Z" fill="${col}" stroke="#b45309" stroke-width="1.8"/>
          <path d="M16 32 Q48 22 80 32" fill="none" stroke="#d97706" stroke-width="1.3" stroke-dasharray="3 2"/>
          <rect x="64" y="7" width="24" height="13" rx="6" fill="#fde68a" stroke="#b45309" stroke-width="1.2"/>
          <text x="76" y="16.5" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#78350f">${dir}</text>
        `, '#fffbeb', '#d97706');
      }

      if (decorId === 'decor_feast_courtyard') {
        const scenes = [
          () => wrap(`
            <path d="M4 52 L92 52 L92 72 L4 72 Z" fill="#cbbba0"/>
            <line x1="4" y1="52" x2="92" y2="52" stroke="#92400e" stroke-width="1.2"/>
            <line x1="34" y1="52" x2="28" y2="70" stroke="#a89474" stroke-width="1.4"/>
            <line x1="62" y1="52" x2="68" y2="70" stroke="#a89474" stroke-width="1.4"/>
            <rect x="14" y="16" width="68" height="36" rx="2" fill="#e6d5b8" stroke="#78350f" stroke-width="1.8"/>
            <rect x="12" y="13" width="72" height="5" rx="2" fill="#decba8" stroke="#78350f" stroke-width="1.4"/>
            <rect x="28" y="25" width="12" height="16" rx="6" fill="#7c5c3e" stroke="#5c3410" stroke-width="1.3"/>
            <rect x="56" y="25" width="12" height="16" rx="6" fill="#7c5c3e" stroke="#5c3410" stroke-width="1.3"/>
          `, '#fefce8', '#d97706'),
          () => wrap(`
            <path d="M4 54 L92 54 L92 72 L4 72 Z" fill="#d6c7ad"/>
            <rect x="12" y="16" width="72" height="38" rx="2" fill="#d9c5a2" stroke="#78350f" stroke-width="1.8"/>
            <rect x="22" y="24" width="18" height="30" rx="2" fill="#6b3d1e" stroke="#451a03" stroke-width="1.6"/>
            <rect x="19" y="20" width="24" height="5" rx="1.5" fill="#caa06c" stroke="#78350f" stroke-width="1.2"/>
            <rect x="54" y="26" width="16" height="14" rx="2" fill="#7c4722" stroke="#451a03" stroke-width="1.5"/>
            <line x1="62" y1="26" x2="62" y2="40" stroke="#caa06c" stroke-width="1.4"/>
          `, '#fefce8', '#d97706'),
          () => wrap(`
            <path d="M4 56 L92 56 L92 72 L4 72 Z" fill="#cbb58f"/>
            <rect x="8" y="34" width="24" height="22" rx="2" fill="#d9c5a2" stroke="#78350f" stroke-width="1.6"/>
            <rect x="64" y="34" width="24" height="22" rx="2" fill="#d9c5a2" stroke="#78350f" stroke-width="1.6"/>
            <rect x="28" y="20" width="11" height="36" rx="2" fill="#e8d7ba" stroke="#78350f" stroke-width="1.7"/>
            <rect x="57" y="20" width="11" height="36" rx="2" fill="#e8d7ba" stroke="#78350f" stroke-width="1.7"/>
            <rect x="39" y="51" width="18" height="6" rx="2" fill="#bfa782" stroke="#78350f" stroke-width="1.2"/>
          `, '#fffbeb', '#b45309'),
          () => wrap(`
            <path d="M4 56 L92 56 L92 72 L4 72 Z" fill="#e5d5b5"/>
            <line x1="18" y1="24" x2="18" y2="58" stroke="#78350f" stroke-width="2"/>
            <line x1="48" y1="20" x2="48" y2="58" stroke="#78350f" stroke-width="2"/>
            <line x1="78" y1="24" x2="78" y2="58" stroke="#78350f" stroke-width="2"/>
            <path d="M10 24 L36 18 L36 30 L10 34 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5"/>
            <path d="M35 18 L61 15 L61 28 L35 30 Z" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>
            <path d="M60 18 L86 24 L86 34 L60 30 Z" fill="#f5e6c8" stroke="#b45309" stroke-width="1.5"/>
          `, '#fffbeb', '#d97706'),
          () => wrap(`
            <rect x="14" y="20" width="68" height="40" rx="6" fill="#ceb27a" stroke="#78350f" stroke-width="1.8"/>
            <rect x="21" y="25" width="54" height="30" rx="4" fill="#a67b43" stroke="#78350f" stroke-width="1.2"/>
            <rect x="24" y="28" width="14" height="10" rx="3" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1.2"/>
            <rect x="58" y="28" width="14" height="10" rx="3" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/>
            <rect x="24" y="42" width="14" height="10" rx="3" fill="#d97706" stroke="#92400e" stroke-width="1.2"/>
            <rect x="58" y="42" width="14" height="10" rx="3" fill="#15803d" stroke="#14532d" stroke-width="1.2"/>
          `, '#fefce8', '#ca8a04'),
          () => wrap(`
            <rect x="14" y="37" width="68" height="11" rx="3" fill="#854d0e" stroke="#451a03" stroke-width="1.8"/>
            <rect x="20" y="48" width="7" height="14" rx="2" fill="#5c2d0c"/>
            <rect x="69" y="48" width="7" height="14" rx="2" fill="#5c2d0c"/>
            <ellipse cx="48" cy="36" rx="18" ry="4.5" fill="#c29058" stroke="#78350f" stroke-width="1.2"/>
            <ellipse cx="35" cy="32" rx="8" ry="5" fill="#d97706" stroke="#78350f" stroke-width="1.3"/>
            <circle cx="57" cy="31" r="4" fill="#7e22ce"/><circle cx="62" cy="33" r="3.5" fill="#9333ea"/><circle cx="55" cy="35" r="3.5" fill="#6b21a8"/>
            <rect x="44" y="25" width="6" height="9" rx="2" fill="#facc15" stroke="#a16207" stroke-width="1.2"/>
            <rect x="69" y="26" width="6" height="9" rx="2" fill="#facc15" stroke="#a16207" stroke-width="1.2"/>
          `, '#fff7ed', '#ea580c'),
          () => wrap(`
            <line x1="25" y1="44" x2="22" y2="62" stroke="#5c2d0c" stroke-width="2.5"/>
            <line x1="47" y1="44" x2="50" y2="62" stroke="#5c2d0c" stroke-width="2.5"/>
            <rect x="20" y="40" width="32" height="5" rx="2" fill="#78350f"/>
            <path d="M22 22 L50 22 L45 40 L27 40 Z" fill="#b85d2e" stroke="#7c2d12" stroke-width="1.6"/>
            <ellipse cx="36" cy="22.5" rx="12.5" ry="4" fill="#9d174d" stroke="#be185d" stroke-width="1.1"/>
            <line x1="41" y1="24" x2="51" y2="12" stroke="#9a6533" stroke-width="2.4" stroke-linecap="round"/>
            <ellipse cx="69" cy="48" rx="9" ry="13" fill="#c26533" stroke="#7c3a18" stroke-width="1.6"/>
            <rect x="63" y="30" width="12" height="7" rx="2" fill="#b85d2e" stroke="#7c3a18" stroke-width="1.4"/>
            <ellipse cx="69" cy="30.5" rx="5.2" ry="2.2" fill="#9d174d" stroke="#f472b6" stroke-width="0.9"/>
          `, '#fff1f2', '#e11d48'),
          () => wrap(`
            <path d="M4 56 L92 56 L92 72 L4 72 Z" fill="#e2e8f0"/>
            ${[18, 30, 42, 54, 66, 78].map((jx, ji) => `
              <ellipse cx="${jx}" cy="${47 - (ji % 2) * 2}" rx="5.5" ry="9" fill="#f1ece1" stroke="#94a3b8" stroke-width="1.3"/>
              <rect x="${jx - 3}" y="${35 - (ji % 2) * 2}" width="6" height="4" rx="1" fill="#d5ccbc" stroke="#94a3b8" stroke-width="1"/>
            `).join('')}
            <path d="M35 54 L61 54 L57 62 L39 62 Z" fill="#b45309" stroke="#78350f" stroke-width="1.3"/>
            <ellipse cx="48" cy="54" rx="11" ry="2.6" fill="#38bdf8"/>
          `, '#f8fafc', '#64748b'),
          () => wrap(`
            <path d="M4 52 L92 52 L92 72 L4 72 Z" fill="#bbf7d0"/>
            <path d="M8 14 Q48 24 88 14" fill="none" stroke="#9a3412" stroke-width="1.5"/>
            <polygon points="18,16 24,24 30,17" fill="#f43f5e"/><polygon points="36,18 42,26 48,18" fill="#eab308"/><polygon points="54,18 60,26 66,18" fill="#3b82f6"/><polygon points="72,16 78,24 84,15" fill="#10b981"/>
            <circle cx="29" cy="37" r="6" fill="#fed7aa" stroke="#78350f" stroke-width="1.3"/><rect x="22" y="43" width="14" height="15" rx="4" fill="#fb7185" stroke="#be123c" stroke-width="1.3"/>
            <circle cx="48" cy="34" r="6.5" fill="#fde68a" stroke="#78350f" stroke-width="1.3"/><rect x="41" y="41" width="14" height="17" rx="4" fill="#38bdf8" stroke="#0369a1" stroke-width="1.3"/>
            <circle cx="67" cy="37" r="6" fill="#fed7aa" stroke="#78350f" stroke-width="1.3"/><rect x="60" y="43" width="14" height="15" rx="4" fill="#4ade80" stroke="#15803d" stroke-width="1.3"/>
          `, '#fff1f2', '#f43f5e')
        ];
        return (scenes[idx] || scenes[0])();
      }

      if (decorId === 'decor_house_interior') {
        const scenes = [
          () => wrap(`
            <rect x="12" y="16" width="72" height="44" rx="5" fill="#9a3412" stroke="#451a03" stroke-width="1.8"/>
            <rect x="19" y="22" width="58" height="32" rx="4" fill="#d97706" stroke="#78350f" stroke-width="1.3"/>
            <rect x="29" y="29" width="38" height="18" rx="3" fill="#fde68a"/>
            <rect x="15" y="19" width="12" height="9" rx="2.5" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1.1"/>
            <rect x="69" y="19" width="12" height="9" rx="2.5" fill="#1e40af" stroke="#1e3a8a" stroke-width="1.1"/>
            <rect x="15" y="48" width="12" height="9" rx="2.5" fill="#15803d" stroke="#14532d" stroke-width="1.1"/>
            <rect x="69" y="48" width="12" height="9" rx="2.5" fill="#ca8a04" stroke="#713f12" stroke-width="1.1"/>
          `, '#fff7ed', '#c2410c'),
          () => wrap(`
            <rect x="14" y="51" width="68" height="9" rx="2" fill="#7c4722" stroke="#451a03" stroke-width="1.4"/>
            <rect x="16" y="34" width="64" height="10" rx="3" fill="#854d0e" stroke="#451a03" stroke-width="1.8"/>
            <rect x="23" y="44" width="6" height="14" fill="#5c2d0c"/><rect x="67" y="44" width="6" height="14" fill="#5c2d0c"/>
            <ellipse cx="38" cy="30" rx="10" ry="5" fill="#d97706" stroke="#78350f" stroke-width="1.4"/>
            <rect x="55" y="22" width="7" height="12" rx="2" fill="#facc15" stroke="#a16207" stroke-width="1.3"/>
          `, '#fffbeb', '#b45309'),
          () => wrap(`
            <rect x="15" y="14" width="36" height="48" rx="3" fill="#6b4226" stroke="#451a03" stroke-width="1.6"/>
            <rect x="17" y="29" width="32" height="4" fill="#854d0e"/>
            <rect x="17" y="45" width="32" height="4" fill="#854d0e"/>
            <rect x="22" y="20" width="9" height="9" rx="2" fill="#b45309"/><rect x="35" y="21" width="9" height="8" rx="2" fill="#f1ece1"/>
            <rect x="23" y="36" width="10" height="9" rx="2" fill="#d97706"/>
            <ellipse cx="64" cy="48" rx="9" ry="13" fill="#c26533" stroke="#7c3a18" stroke-width="1.6"/>
            <rect x="60" y="31" width="8" height="6" rx="1.5" fill="#8f471e"/>
            <ellipse cx="79" cy="51" rx="7" ry="10" fill="#d97706" stroke="#92400e" stroke-width="1.5"/>
          `, '#fefce8', '#a16207'),
          () => wrap(`
            <rect x="4" y="4" width="88" height="68" rx="9" fill="#1e293b"/>
            <rect x="27" y="56" width="14" height="5" rx="2" fill="#92400e"/>
            <rect x="32" y="27" width="4" height="30" fill="#b45309"/>
            <path d="M25 23 L43 23 L39 28 L29 28 Z" fill="#d97706"/>
            <path d="M34 11 C38 16 38 21 34 23 C30 21 30 16 34 11 Z" fill="#fde047"/>
            <rect x="56" y="46" width="18" height="7" rx="2" fill="#b45309" stroke="#78350f" stroke-width="1.2"/>
            <line x1="59" y1="24" x2="59" y2="46" stroke="#d97706" stroke-width="2.2"/>
            <line x1="71" y1="24" x2="71" y2="46" stroke="#d97706" stroke-width="2.2"/>
            <rect x="57" y="21" width="16" height="4" rx="1.5" fill="#f59e0b"/>
            <line x1="63" y1="25" x2="63" y2="46" stroke="#fef3c7" stroke-width="1"/><line x1="67" y1="25" x2="67" y2="46" stroke="#fef3c7" stroke-width="1"/>
          `, '#fff7ed', '#f59e0b'),
          () => wrap(`
            <rect x="10" y="44" width="76" height="20" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.4"/>
            <rect x="20" y="48" width="56" height="12" rx="3" fill="#facc15"/>
            <rect x="14" y="34" width="32" height="14" rx="2" fill="#6b4226" stroke="#451a03" stroke-width="1.5"/>
            <rect x="19" y="29" width="10" height="5" rx="2" fill="#fef3c7" stroke="#b45309" stroke-width="1"/>
            <rect x="32" y="29" width="10" height="5" rx="2" fill="#fde68a" stroke="#b45309" stroke-width="1"/>
            <rect x="54" y="13" width="28" height="34" rx="2" fill="#5c3114" stroke="#451a03" stroke-width="1.6"/>
            <rect x="57" y="23" width="22" height="3" fill="#854d0e"/>
            <rect x="57" y="34" width="22" height="3" fill="#854d0e"/>
            <circle cx="62" cy="19" r="2.5" fill="#fef3c7"/><circle cx="69" cy="19" r="2.5" fill="#fde68a"/><circle cx="76" cy="19" r="2.5" fill="#fef3c7"/>
          `, '#eff6ff', '#3b82f6'),
          () => wrap(`
            <rect x="4" y="4" width="88" height="44" rx="9" fill="#bae6fd"/>
            <path d="M4 46 L92 46 L92 72 L4 72 Z" fill="#e5d5b5"/>
            <rect x="20" y="38" width="56" height="9" rx="2.5" fill="#854d0e" stroke="#451a03" stroke-width="1.6"/>
            <rect x="24" y="47" width="6" height="13" fill="#5c2d0c"/><rect x="66" y="47" width="6" height="13" fill="#5c2d0c"/>
            <path d="M10 47 L20 47 L18 59 L12 59 Z" fill="#d97706" stroke="#78350f" stroke-width="1.2"/><circle cx="15" cy="43" r="4.5" fill="#fb7185"/>
            <path d="M76 47 L86 47 L84 59 L78 59 Z" fill="#d97706" stroke="#78350f" stroke-width="1.2"/><circle cx="81" cy="43" r="4.5" fill="#22c55e"/>
          `, '#f0f9ff', '#38bdf8')
        ];
        return (scenes[idx] || scenes[0])();
      }
      return this.getJournalIllustrationSvg(decorId);
    },

    getGrainShopSvg(key) {
      const uid = (this._svgUid = (this._svgUid || 0) + 1);
      const clipId = `mpGrainClip_${uid}`;
      const wrap = (inner, bg = '#fefce8', stroke = '#eab308') => `
        <svg viewBox="0 0 96 76" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <clipPath id="${clipId}"><rect x="4" y="4" width="88" height="68" rx="9"/></clipPath>
          </defs>
          <rect x="2" y="2" width="92" height="72" rx="11" fill="${bg}"/>
          <g clip-path="url(#${clipId})">${inner}</g>
          <rect x="2" y="2" width="92" height="72" rx="11" fill="none" stroke="${stroke}" stroke-width="1.6"/>
        </svg>
      `;
      if (key === 'wheat_deliver') {
        return wrap(`
          <line x1="25" y1="60" x2="34" y2="20" stroke="#a16207" stroke-width="2.6"/>
          <line x1="38" y1="60" x2="38" y2="14" stroke="#a16207" stroke-width="2.6"/>
          <line x1="51" y1="60" x2="42" y2="20" stroke="#a16207" stroke-width="2.6"/>
          <ellipse cx="33" cy="20" rx="5" ry="10" fill="#facc15" stroke="#92400e" stroke-width="1.4" transform="rotate(-14 33 20)"/>
          <ellipse cx="38" cy="15" rx="5.2" ry="10.5" fill="#fde047" stroke="#92400e" stroke-width="1.4"/>
          <ellipse cx="43" cy="20" rx="5" ry="10" fill="#facc15" stroke="#92400e" stroke-width="1.4" transform="rotate(14 43 20)"/>
          <rect x="28" y="42" width="20" height="5" rx="2" fill="#b45309"/>
          <circle cx="71" cy="39" r="14" fill="#fde047" stroke="#b45309" stroke-width="2"/>
          <text x="71" y="43" text-anchor="middle" font-size="11" font-weight="bold" fill="#78350f">45</text>
        `, '#fffbeb', '#eab308');
      }
      if (key === 'seed_single') {
        return wrap(`
          <ellipse cx="48" cy="60" rx="22" ry="5" fill="#d9f99d"/>
          <path d="M35 28 C27 37 28 57 48 57 C68 57 69 37 61 28 L57 20 L39 20 Z" fill="#e6d0a7" stroke="#854d0e" stroke-width="1.8"/>
          <rect x="37" y="24" width="22" height="4" rx="2" fill="#b45309"/>
          <line x1="48" y1="48" x2="48" y2="33" stroke="#15803d" stroke-width="2.4"/>
          <ellipse cx="42" cy="33" rx="6.5" ry="4" fill="#4ade80" stroke="#166534" stroke-width="1.3" transform="rotate(-24 42 33)"/>
          <ellipse cx="54" cy="32" rx="6.5" ry="4" fill="#22c55e" stroke="#166534" stroke-width="1.3" transform="rotate(24 54 32)"/>
        `, '#f7fee7', '#65a30d');
      }
      if (key === 'seed_bundle') {
        return wrap(`
          <ellipse cx="48" cy="62" rx="30" ry="5" fill="#d9f99d"/>
          ${[28, 48, 68].map((bx, bi) => `
            <path d="M${bx - 9} 30 C${bx - 14} 38 ${bx - 13} 56 ${bx} 56 C${bx + 13} 56 ${bx + 14} 38 ${bx + 9} 30 L${bx + 6} 22 L${bx - 6} 22 Z" fill="${bi === 1 ? '#fde68a' : '#e6d0a7'}" stroke="#854d0e" stroke-width="1.6"/>
            <rect x="${bx - 7}" y="25" width="14" height="3.5" rx="1.5" fill="#b45309"/>
            <ellipse cx="${bx - 4}" cy="40" rx="4" ry="2.6" fill="#4ade80" stroke="#166534" stroke-width="1.1" transform="rotate(-20 ${bx - 4} 40)"/>
            <ellipse cx="${bx + 4}" cy="39" rx="4" ry="2.6" fill="#22c55e" stroke="#166534" stroke-width="1.1" transform="rotate(20 ${bx + 4} 39)"/>
          `).join('')}
          <rect x="6" y="7" width="34" height="13" rx="6" fill="#fef08a" stroke="#ca8a04" stroke-width="1.2"/>
          <text x="23" y="16.5" text-anchor="middle" font-size="8" font-weight="bold" fill="#713f12">3개 묶음</text>
        `, '#fefce8', '#eab308');
      }
      return wrap(`
        <rect x="22" y="28" width="52" height="32" rx="6" fill="#38bdf8" stroke="#0369a1" stroke-width="1.8"/>
        <rect x="20" y="23" width="56" height="9" rx="3" fill="#7dd3fc" stroke="#0369a1" stroke-width="1.6"/>
        <rect x="45" y="23" width="6" height="37" fill="#fef08a"/>
        <ellipse cx="48" cy="17" rx="8" ry="5" fill="#fde047" stroke="#ca8a04" stroke-width="1.3"/>
      `, '#f0f9ff', '#0284c7');
    },

    // =========================================================================
    // [2.5D 아이소메트릭 상점 이미지 스튜디오 · 실제 게임 3D 에셋 기반 오프스크린 렌더러]
    // =========================================================================
    _disposeShopPreviewGroup(root) {
      if (!root || typeof root.traverse !== 'function') return;
      root.traverse(ch => {
        if (!ch || !ch.isMesh) return;
        if (ch.geometry && !(ch.geometry.userData && ch.geometry.userData._cached) && typeof ch.geometry.dispose === 'function') {
          try { ch.geometry.dispose(); } catch (e) {}
        }
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        mats.forEach(m => {
          if (m && m.userData && m.userData._shopPreviewOwned && typeof m.dispose === 'function') {
            if (m.map && m.map.userData && m.map.userData._shopPreviewOwned && typeof m.map.dispose === 'function') {
              try { m.map.dispose(); } catch (e) {}
            }
            try { m.dispose(); } catch (e) {}
          }
        });
      });
    },

    _makeShopPreviewMat(hexColor, opts = {}) {
      const m = new THREE.MeshPhongMaterial({
        color: hexColor,
        flatShading: opts.flatShading !== false,
        shininess: opts.shininess || 0,
        specular: opts.specular || 0x000000,
        emissive: opts.emissive || 0x000000,
        emissiveIntensity: opts.emissiveIntensity || 0,
        side: opts.side || THREE.FrontSide
      });
      m.userData = { _shopPreviewOwned: true };
      return m;
    },

    _makeShopPreviewMesh(geo, hexColor, x = 0, y = 0, z = 0, opts = {}) {
      let m;
      if (!opts.ownedMat && typeof createLowPolyMesh === 'function') {
        m = createLowPolyMesh(geo, hexColor, x, y, z, false);
      } else {
        m = new THREE.Mesh(geo, this._makeShopPreviewMat(hexColor, opts));
        m.position.set(x, y, z);
      }
      return m;
    },

    _renderShop25DSnapshot(cacheKey, buildFn, viewOpts = {}) {
      this._shop25DCache = this._shop25DCache || {};
      if (this._shop25DCache[cacheKey]) return this._shop25DCache[cacheKey];

      const activeRenderer = (typeof renderer !== 'undefined' && renderer)
        || (typeof window !== 'undefined' && window.renderer)
        || null;
      if (typeof THREE === 'undefined' || !activeRenderer || typeof THREE.WebGLRenderTarget !== 'function') {
        return null;
      }
      if (typeof webglContextLostFlag !== 'undefined' && webglContextLostFlag) return null;

      const capW = Number(viewOpts.capW) || 576;
      const capH = Number(viewOpts.capH) || 456;
      const outW = Number(viewOpts.outW) || 320;
      const outH = Number(viewOpts.outH) || 253;
      const bufKey = `${capW}x${capH}_${outW}x${outH}`;

      let studioScene = null;
      try {
        this._shop25DBuffers = this._shop25DBuffers || {};
        let buf = this._shop25DBuffers[bufKey];
        if (!buf) {
          const flipCanvas = document.createElement('canvas');
          flipCanvas.width = capW;
          flipCanvas.height = capH;
          const outCanvas = document.createElement('canvas');
          outCanvas.width = outW;
          outCanvas.height = outH;
          buf = {
            rt: new THREE.WebGLRenderTarget(capW, capH, {
              minFilter: THREE.LinearFilter,
              magFilter: THREE.LinearFilter,
              format: THREE.RGBAFormat,
              depthBuffer: true,
              stencilBuffer: false
            }),
            pixels: new Uint8Array(capW * capH * 4),
            flipCanvas,
            outCanvas
          };
          this._shop25DBuffers[bufKey] = buf;
        }

        const modelGrp = buildFn();
        if (!modelGrp) return null;

        studioScene = new THREE.Scene();
        const isNight = Boolean(viewOpts.isNight);
        const hemi = new THREE.HemisphereLight(
          isNight ? 0x94a3b8 : 0xfffaf0,
          isNight ? 0x1e293b : 0x8d6e4c,
          isNight ? 0.48 : 0.56
        );
        const keyLight = new THREE.DirectionalLight(
          isNight ? 0xffd7a8 : 0xfff6e0,
          isNight ? 0.52 : 0.66
        );
        keyLight.position.set(isNight ? 6 : 7, 10, isNight ? 7 : 8);
        const rimLight = new THREE.DirectionalLight(
          isNight ? 0x60a5fa : 0xffe0b2,
          isNight ? 0.36 : 0.22
        );
        rimLight.position.set(-7, isNight ? 5 : 4, -6);
        studioScene.add(hemi, keyLight, rimLight);
        if (isNight) {
          const glow = new THREE.PointLight(0xff8c24, 1.35, 16);
          glow.position.set(0, 1.6, 0.8);
          studioScene.add(glow);
        }

        const stageGrp = new THREE.Group();
        modelGrp.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(modelGrp);
        const rawSize = new THREE.Vector3();
        const rawCenter = new THREE.Vector3();
        rawBox.getSize(rawSize);
        rawBox.getCenter(rawCenter);
        if (!Number.isFinite(rawSize.x) || !Number.isFinite(rawSize.y) || !Number.isFinite(rawSize.z)) {
          this._disposeShopPreviewGroup(modelGrp);
          return null;
        }
        modelGrp.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
        stageGrp.add(modelGrp);

        // 2.5D 미니어처 디오라마 팔각 기단 추가
        const baseStyle = viewOpts.baseStyle || 'sand';
        if (baseStyle !== 'none') {
          const spanXZ = Math.max(0.55, Math.hypot(rawSize.x, rawSize.z) * 0.44);
          const baseR = Math.max(0.52, spanXZ * 1.02);
          const baseH = Math.max(0.08, Math.min(0.36, Math.max(rawSize.y, spanXZ) * 0.09));
          const palette = {
            sand:  { top: '#dfc69c', side: '#b08b57' },
            grass: { top: '#78c850', side: '#4d7c0f' },
            stone: { top: '#cbd5e1', side: '#7e8fa3' },
            wood:  { top: '#c4965c', side: '#7c4722' },
            night: { top: '#334155', side: '#1e293b' }
          }[baseStyle] || { top: '#dfc69c', side: '#b08b57' };

          const pedBody = this._makeShopPreviewMesh(
            new THREE.CylinderGeometry(baseR, baseR * 1.06, baseH, 8),
            palette.side,
            0, -baseH * 0.5 - 0.01, 0,
            { ownedMat: true }
          );
          const pedTop = this._makeShopPreviewMesh(
            new THREE.CylinderGeometry(baseR * 0.96, baseR * 0.98, Math.max(0.03, baseH * 0.34), 8),
            palette.top,
            0, -0.005, 0,
            { ownedMat: true }
          );
          stageGrp.add(pedBody, pedTop);
        }

        studioScene.add(stageGrp);
        stageGrp.updateMatrixWorld(true);
        const fullBox = new THREE.Box3().setFromObject(stageGrp);
        const fCenter = new THREE.Vector3();
        const fSize = new THREE.Vector3();
        fullBox.getCenter(fCenter);
        fullBox.getSize(fSize);
        const radius = Math.max(0.5, fSize.length() * 0.5);

        const az = ((Number(viewOpts.azimuthDeg) || 40) * Math.PI) / 180;
        const el = ((Number(viewOpts.elevationDeg) || 29) * Math.PI) / 180;
        const camDir = new THREE.Vector3(
          Math.cos(el) * Math.sin(az),
          Math.sin(el),
          Math.cos(el) * Math.cos(az)
        ).normalize();
        const camDist = Math.max(12, radius * 4.5);

        const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, camDist * 2 + radius * 4);
        orthoCam.position.copy(fCenter).addScaledVector(camDir, camDist);
        orthoCam.up.set(0, 1, 0);
        orthoCam.lookAt(fCenter);
        orthoCam.updateMatrixWorld(true);

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        const invMat = orthoCam.matrixWorldInverse;
        const _vTmp = new THREE.Vector3();
        const _mTmp = new THREE.Matrix4();
        stageGrp.traverse(ch => {
          if (!ch || !ch.isMesh || !ch.geometry || !ch.geometry.attributes || !ch.geometry.attributes.position) return;
          const posAttr = ch.geometry.attributes.position;
          const count = posAttr.count || 0;
          if (!count) return;
          _mTmp.multiplyMatrices(invMat, ch.matrixWorld);
          const step = count > 600 ? Math.ceil(count / 600) : 1;
          for (let i = 0; i < count; i += step) {
            _vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(_mTmp);
            if (_vTmp.x < minX) minX = _vTmp.x;
            if (_vTmp.x > maxX) maxX = _vTmp.x;
            if (_vTmp.y < minY) minY = _vTmp.y;
            if (_vTmp.y > maxY) maxY = _vTmp.y;
            if (_vTmp.z < minZ) minZ = _vTmp.z;
            if (_vTmp.z > maxZ) maxZ = _vTmp.z;
          }
        });
        if (!Number.isFinite(minX) || minX === Infinity) {
          const corners = [
            new THREE.Vector3(fullBox.min.x, fullBox.min.y, fullBox.min.z),
            new THREE.Vector3(fullBox.min.x, fullBox.min.y, fullBox.max.z),
            new THREE.Vector3(fullBox.min.x, fullBox.max.y, fullBox.min.z),
            new THREE.Vector3(fullBox.min.x, fullBox.max.y, fullBox.max.z),
            new THREE.Vector3(fullBox.max.x, fullBox.min.y, fullBox.min.z),
            new THREE.Vector3(fullBox.max.x, fullBox.min.y, fullBox.max.z),
            new THREE.Vector3(fullBox.max.x, fullBox.max.y, fullBox.min.z),
            new THREE.Vector3(fullBox.max.x, fullBox.max.y, fullBox.max.z)
          ];
          corners.forEach(c => {
            c.applyMatrix4(invMat);
            if (c.x < minX) minX = c.x;
            if (c.x > maxX) maxX = c.x;
            if (c.y < minY) minY = c.y;
            if (c.y > maxY) maxY = c.y;
            if (c.z < minZ) minZ = c.z;
            if (c.z > maxZ) maxZ = c.z;
          });
        }

        const pad = Number(viewOpts.pad) || 1.08;
        const aspect = capW / capH;
        const wSpan = Math.max(0.2, (maxX - minX) * pad);
        const hSpan = Math.max(0.2, (maxY - minY) * pad);
        let halfW, halfH;
        if (wSpan / hSpan > aspect) {
          halfW = wSpan * 0.5;
          halfH = halfW / aspect;
        } else {
          halfH = hSpan * 0.5;
          halfW = halfH * aspect;
        }
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        orthoCam.left = cx - halfW;
        orthoCam.right = cx + halfW;
        orthoCam.bottom = cy - halfH;
        orthoCam.top = cy + halfH;
        orthoCam.near = Math.max(0.1, -maxZ - 2.0);
        orthoCam.far = Math.max(orthoCam.near + 10, -minZ + 2.0);
        orthoCam.updateProjectionMatrix();

        const prevRt = activeRenderer.getRenderTarget();
        const prevClearCol = new THREE.Color();
        activeRenderer.getClearColor(prevClearCol);
        const prevClearAlpha = activeRenderer.getClearAlpha();
        const prevShadow = activeRenderer.shadowMap.enabled;
        const prevShadowAuto = activeRenderer.shadowMap.autoUpdate;
        const prevAutoClear = activeRenderer.autoClear;

        try {
          activeRenderer.shadowMap.enabled = false;
          activeRenderer.shadowMap.autoUpdate = false;
          activeRenderer.autoClear = true;
          activeRenderer.setRenderTarget(buf.rt);
          activeRenderer.setClearColor(0x000000, 0);
          activeRenderer.clear(true, true, true);
          activeRenderer.render(studioScene, orthoCam);
          activeRenderer.readRenderTargetPixels(buf.rt, 0, 0, capW, capH, buf.pixels);
        } finally {
          activeRenderer.setRenderTarget(prevRt);
          activeRenderer.setClearColor(prevClearCol, prevClearAlpha);
          activeRenderer.shadowMap.enabled = prevShadow;
          activeRenderer.shadowMap.autoUpdate = prevShadowAuto;
          activeRenderer.autoClear = prevAutoClear;
        }

        const flipCtx = buf.flipCanvas.getContext('2d');
        const outCtx = buf.outCanvas.getContext('2d');
        if (!flipCtx || !outCtx) return null;

        const imgData = flipCtx.createImageData(capW, capH);
        const rowBytes = capW * 4;
        const pixels = buf.pixels;
        for (let y = 0; y < capH; y++) {
          const srcY = capH - 1 - y;
          imgData.data.set(pixels.subarray(srcY * rowBytes, (srcY + 1) * rowBytes), y * rowBytes);
        }
        flipCtx.putImageData(imgData, 0, 0);
        outCtx.clearRect(0, 0, outW, outH);
        outCtx.imageSmoothingEnabled = true;
        outCtx.imageSmoothingQuality = 'high';
        outCtx.drawImage(buf.flipCanvas, 0, 0, outW, outH);

        const dataUrl = buf.outCanvas.toDataURL('image/png');
        if (dataUrl && dataUrl.startsWith('data:image/png')) {
          this._shop25DCache[cacheKey] = dataUrl;
          return dataUrl;
        }
        return null;
      } catch (e) {
        return null;
      } finally {
        if (studioScene) this._disposeShopPreviewGroup(studioScene);
      }
    },

    _buildShopPreviewModel(decorId, stepKey) {
      const grp = new THREE.Group();
      const idx = (stepKey === 'feast_invite') ? 9 : Math.max(0, Number(stepKey) || 0);
      const mk = (geo, col, x = 0, y = 0, z = 0, opts = {}) => this._makeShopPreviewMesh(geo, col, x, y, z, opts);
      const mkSlab = (bw, bh, bd, col, x, y, z, sd = 1) => {
        const geo = (typeof createOrganicBoxGeo === 'function')
          ? createOrganicBoxGeo(bw, bh, bd, sd, 0.03, 0.97, 1)
          : new THREE.BoxGeometry(bw, bh, bd);
        return mk(geo, col, x, y, z);
      };
      const mkRoundStone = (bw, bh, bd, col, x, y, z, ry, sd) => {
        const geo = _createRoundedStoneBlockGeo(bw, bh, bd, sd, 'z');
        const m = mk(geo, col, x, y, z);
        m.rotation.y = ry;
        m.userData.uvSeed = sd;
        return m;
      };

      if (decorId === 'decor_braziers') {
        if (typeof window.createTempleBrazierProp === 'function') {
          const br = window.createTempleBrazierProp(1.0);
          if (typeof br.setLit === 'function') br.setLit(true, 0, idx * 0.9);
          grp.add(br.group);
        } else {
          grp.add(
            mk(new THREE.CylinderGeometry(0.32, 0.42, 0.85, 6), '#d6cbb5', 0, 0.42, 0),
            mk(new THREE.CylinderGeometry(0.45, 0.28, 0.30, 6), '#78350f', 0, 0.96, 0),
            mk(new THREE.ConeGeometry(0.24, 0.56, 5), '#f97316', 0, 1.32, 0, { ownedMat: true, emissive: 0xff7700, emissiveIntensity: 0.7 })
          );
        }
        return { model: grp, viewOpts: { isNight: true, baseStyle: 'night', azimuthDeg: 34 + (idx % 3) * 14, elevationDeg: 28 } };
      }

      if (decorId === 'decor_flowers') {
        const isAnemone = [0, 2, 4, 7].includes(idx);
        const pot = this._createLowPolyTerracottaFlowerPot(isAnemone ? 'anemone' : 'hyssop', 710 + idx * 29);
        grp.add(pot);
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 32 + (idx % 4) * 18, elevationDeg: 28, pad: 1.18 } };
      }

      if (decorId === 'decor_landmark_tree') {
        const stoneCols = ['#efe3ca', '#e3d0ae', '#d5be95', '#e8d8b9', '#cbb286'];
        if (idx === 0 || idx === 1) {
          const stGrp = new THREE.Group();
          grp.add(mk(new THREE.CylinderGeometry(3.2, 3.35, 0.22, 18), '#dfd0b1', 0, 0.11, 0));
          const cnt1 = 16;
          for (let i = 0; i < cnt1; i++) {
            const ang = (i / cnt1) * Math.PI * 2;
            if (Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < 0.38) continue;
            stGrp.add(mkRoundStone(0.92, 0.42, 0.88, stoneCols[i % stoneCols.length], Math.cos(ang) * 2.45, 0.36, Math.sin(ang) * 2.45, -ang + Math.PI * 0.5, 800 + i));
          }
          // 동쪽 3단 돌계단
          [
            { x: 2.95, y: 0.20, wZ: 1.85 },
            { x: 2.45, y: 0.36, wZ: 1.65 },
            { x: 1.95, y: 0.50, wZ: 1.45 }
          ].forEach((st, si) => {
            stGrp.add(mkRoundStone(0.68, 0.24, st.wZ, stoneCols[si % stoneCols.length], st.x, st.y, 0, 0, 850 + si));
          });
          if (idx === 1) {
            grp.add(mk(new THREE.CylinderGeometry(1.75, 1.85, 0.48, 16), '#5c432c', 0, 0.46, 0));
            const cnt2 = 12;
            for (let i = 0; i < cnt2; i++) {
              const ang = (i / cnt2) * Math.PI * 2;
              if (Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < 0.44) continue;
              stGrp.add(mkRoundStone(0.84, 0.40, 0.78, stoneCols[(i + 2) % stoneCols.length], Math.cos(ang) * 1.68, 0.78, Math.sin(ang) * 1.68, -ang + Math.PI * 0.5, 920 + i));
            }
          }
          if (typeof createBuildingAmphoraProp === 'function') {
            const j1 = createBuildingAmphoraProp(0.68, '#c26533', '#8f471e');
            j1.position.set(1.85, 0.22, -2.05);
            grp.add(j1);
          }
          _mergeTexturedStoneGroup(stGrp, _getRawLimestoneStoneMaterial(), { registerWall: false, castShadow: false, receiveShadow: false, uvScale: 1.55 });
          grp.add(stGrp);
          return { model: grp, viewOpts: { baseStyle: 'grass', azimuthDeg: 38, elevationDeg: 34, pad: 1.15 } };
        }
        if (idx === 2) {
          grp.add(mk(new THREE.CylinderGeometry(2.6, 2.8, 0.35, 14), '#5c432c', 0, 0.17, 0));
          const treeGrp = new THREE.Group();
          treeGrp.position.set(0, 0.30, 0);
          const barkMain = '#6e5339';
          const barkDark = '#59412b';
          const mkSeg = (a, b, r0, r1, col, sd) => (typeof createBranchSegmentMesh === 'function')
            ? createBranchSegmentMesh(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Vector3(b[0], b[1], b[2]), r0, r1, col, sd, false)
            : mk(new THREE.CylinderGeometry(r1, r0, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 6), col, (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
          for (let rIdx = 0; rIdx < 6; rIdx++) {
            const ra = (rIdx / 6) * Math.PI * 2 + 0.2;
            treeGrp.add(mkSeg([Math.cos(ra) * 0.7, 2.2, Math.sin(ra) * 0.7], [Math.cos(ra) * 2.1, -0.1, Math.sin(ra) * 2.1], 0.52, 0.24, rIdx % 2 === 0 ? barkMain : barkDark, 610 + rIdx));
          }
          if (typeof window.createOrganicWoodTrunkGeo === 'function') {
            const tGeo = window.createOrganicWoodTrunkGeo([[0, -0.1, 0], [0.18, 2.0, -0.12], [-0.15, 4.1, 0.12], [0.08, 6.2, 0]], [1.55, 1.25, 1.08, 0.85], 8, 777, true);
            treeGrp.add(mk(tGeo, barkMain, 0, 0, 0));
          } else {
            treeGrp.add(mkSeg([0, -0.1, 0], [0, 6.2, 0], 1.5, 0.85, barkMain, 777));
          }
          const leafCols = ['#768e50', '#869e5d', '#647b42', '#93ab6a'];
          [
            [0, 8.8, 0, 3.3, 2.3, 3.2],
            [-2.6, 7.6, -1.2, 2.7, 2.0, 2.6],
            [2.7, 7.5, -1.1, 2.7, 2.0, 2.6],
            [0.6, 7.8, 2.8, 2.6, 1.9, 2.5],
            [-1.8, 7.9, 2.3, 2.5, 1.9, 2.4],
            [0.2, 9.7, -1.3, 2.4, 1.8, 2.3]
          ].forEach(([px, py, pz, rx, ry, rz], ci) => {
            const pod = mk(new THREE.IcosahedronGeometry(1.0, 0), leafCols[ci % leafCols.length], px, py, pz);
            pod.scale.set(rx, ry, rz);
            pod.rotation.set(0.2 * ci, 0.7 * ci, 0.15 * ci);
            treeGrp.add(pod);
          });
          grp.add(treeGrp);
          return { model: grp, viewOpts: { baseStyle: 'grass', azimuthDeg: 40, elevationDeg: 26, pad: 1.14 } };
        }
        // 3,4,5: 방사형 아마포 천막
        const specs = [
          { angStart: Math.PI * 0.24, angEnd: Math.PI * 0.74, col: '#e4d4b5', seed: 821, az: 38 },
          { angStart: Math.PI * 0.78, angEnd: Math.PI * 1.24, col: '#c9925b', seed: 852, az: 52 },
          { angStart: Math.PI * 1.28, angEnd: Math.PI * 1.78, col: '#d8c49e', seed: 883, az: 26 }
        ];
        const cs = specs[(idx - 3) % specs.length];
        grp.add(mk(new THREE.CylinderGeometry(0.85, 1.05, 5.2, 7), '#6e5339', 0, 2.6, 0));
        grp.add(this._createRadialDrapedCanopyMesh(0.95, 5.2, 4.9, 3.2, cs.angStart, cs.angEnd, cs.col, 0.32, cs.seed, 0.28));
        [cs.angStart, cs.angEnd].forEach(pa => {
          const px = Math.cos(pa) * 4.95;
          const pz = Math.sin(pa) * 4.95;
          grp.add(mk(new THREE.CylinderGeometry(0.13, 0.17, 3.45, 7), '#6b4628', px, 1.72, pz));
          grp.add(this._createTautRopeMesh(new THREE.Vector3(Math.cos(pa) * 0.92, 4.88, Math.sin(pa) * 0.92), new THREE.Vector3(px, 3.22, pz), 0.045, '#a68358', 0.08, 6));
        });
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: cs.az, elevationDeg: 28, pad: 1.14 } };
      }

      if (decorId === 'decor_feast_courtyard') {
        const stCols = ['#e6d5b8', '#d9c5a2', '#cbb58f', '#dfd0b2'];
        const addStoneWall = (targetGrp, x0, x1, z0, z1, h, t, sdBase) => {
          const dx = x1 - x0, dz = z1 - z0;
          const span = Math.hypot(dx, dz);
          const rows = Math.max(2, Math.round(h / 0.45));
          const cols = Math.max(2, Math.round(span / 0.85));
          const rowH = h / rows;
          const blkL = span / cols;
          const wAxis = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z';
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const frac = (c + 0.5) / cols;
              const wx = x0 + dx * frac;
              const wz = z0 + dz * frac;
              const bw = wAxis === 'x' ? blkL * 0.94 : t;
              const bd = wAxis === 'z' ? blkL * 0.94 : t;
              targetGrp.add(mkRoundStone(bw, rowH * 0.94, bd, stCols[(r + c) % stCols.length], wx, r * rowH + rowH * 0.5, wz, 0, sdBase + r * 19 + c));
            }
          }
          targetGrp.add(mkSlab(wAxis === 'x' ? span + 0.12 : t + 0.12, 0.18, wAxis === 'z' ? span + 0.12 : t + 0.12, '#decba8', (x0 + x1) * 0.5, h + 0.06, (z0 + z1) * 0.5, sdBase + 99));
        };

        if (idx === 0) {
          // 벽 1 + 판석 + 촛불 감실 2개
          const wGrp = new THREE.Group();
          for (let ix = 0; ix < 3; ix++) {
            for (let iz = 0; iz < 2; iz++) {
              grp.add(mkSlab(1.6, 0.12, 1.8, ix % 2 === iz % 2 ? '#cbbba0' : '#d6c7ad', -0.7 + ix * 1.7, 0.06, -1.0 + iz * 1.9, 1100 + ix * 7 + iz));
            }
          }
          addStoneWall(wGrp, -1.6, -1.6, -2.1, 2.1, 2.35, 0.52, 1200);
          [-0.85, 0.85].forEach((nz, ni) => {
            wGrp.add(mkSlab(0.22, 0.78, 0.62, '#7c5c3e', -1.32, 1.25, nz, 1250 + ni));
          });
          _mergeTexturedStoneGroup(wGrp, _getRawLimestoneStoneMaterial(), { registerWall: false, castShadow: false, receiveShadow: false, uvScale: 1.6 });
          grp.add(wGrp);
          return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 52, elevationDeg: 28, pad: 1.16 } };
        }
        if (idx === 1) {
          // 벽 2 + 목재 출입문 + 덧문 창
          const wGrp = new THREE.Group();
          addStoneWall(wGrp, -2.6, 2.6, 0, 0, 2.4, 0.54, 1300);
          _mergeTexturedStoneGroup(wGrp, _getRawLimestoneStoneMaterial(), { registerWall: false, castShadow: false, receiveShadow: false, uvScale: 1.6 });
          grp.add(wGrp);
          grp.add(
            mkSlab(1.12, 1.78, 0.20, '#6b3d1e', -1.05, 0.89, 0.25, 1340),
            mkSlab(1.38, 0.20, 0.28, '#caa06c', -1.05, 1.86, 0.25, 1341),
            mkSlab(0.84, 0.82, 0.18, '#7c4722', 1.15, 1.38, 0.24, 1342)
          );
          return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 28, elevationDeg: 26, pad: 1.16 } };
        }
        if (idx === 2) {
          // 정면 돌담 & 대문
          const wGrp = new THREE.Group();
          addStoneWall(wGrp, -2.9, -0.95, 0, 0, 1.05, 0.52, 1400);
          addStoneWall(wGrp, 0.95, 2.9, 0, 0, 1.05, 0.52, 1430);
          [-0.95, 0.95].forEach((px, pi) => {
            wGrp.add(
              mkSlab(0.76, 1.52, 0.74, '#d9c5a2', px, 0.76, 0, 1460 + pi),
              mkSlab(0.88, 0.20, 0.86, '#e8d7ba', px, 1.60, 0, 1464 + pi)
            );
          });
          _mergeTexturedStoneGroup(wGrp, _getRawLimestoneStoneMaterial(), { registerWall: false, castShadow: false, receiveShadow: false, uvScale: 1.6 });
          grp.add(wGrp);
          grp.add(mkSlab(1.85, 0.12, 0.95, '#cbb58f', 0, 0.06, 0, 1470));
          return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 26, elevationDeg: 28, pad: 1.16 } };
        }
        if (idx === 3) {
          // 안뜰 그늘 천막 3기
          [[-1.85, -0.7, 0], [-1.85, 1.25, 1], [1.75, 0.35, 2]].forEach(([cx, cz, tone]) => {
            const cm = _createDrapedCanopyMesh(2.2, 2.6, _getBurlapAwningMaterial(tone), 1500 + tone * 11, 0.16);
            cm.position.set(cx, 2.1, cz);
            cm.rotation.z = cx < 0 ? -0.10 : 0.10;
            grp.add(cm);
            [-0.9, 0.9].forEach(oz => {
              grp.add(mk(new THREE.CylinderGeometry(0.08, 0.10, 2.15, 6), '#6b4628', cx + (cx < 0 ? 1.0 : -1.0), 1.05, cz + oz));
            });
          });
          return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 38, elevationDeg: 32, pad: 1.16 } };
        }
        if (idx === 4) {
          // 갈대 돗자리 & 4색 방석
          grp.add(
            mk(new THREE.BoxGeometry(3.1, 0.08, 2.5), '#ceb27a', 0, 0.04, 0),
            mk(new THREE.BoxGeometry(2.5, 0.09, 1.9), '#a67b43', 0, 0.05, 0)
          );
          const cushCols = ['#b91c1c', '#1d4ed8', '#d97706', '#15803d'];
          [[-0.95, -0.68], [0.95, -0.68], [-0.95, 0.68], [0.95, 0.68]].forEach(([ox, oz], ci) => {
            const c = mk(new THREE.BoxGeometry(0.58, 0.18, 0.54), cushCols[ci], ox, 0.16, oz);
            c.rotation.y = ci % 2 === 0 ? 0.1 : -0.1;
            grp.add(c);
          });
          return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 38, elevationDeg: 40, pad: 1.16 } };
        }
        if (idx === 5) {
          // 잔치 밥상 & 음식
          grp.add(mkSlab(2.1, 0.12, 1.25, '#854d0e', 0, 0.52, 0, 1700));
          [[-0.85, -0.45], [0.85, -0.45], [-0.85, 0.45], [0.85, 0.45]].forEach(([lx, lz]) => {
            grp.add(mk(new THREE.CylinderGeometry(0.06, 0.075, 0.50, 6), '#5c2d0c', lx, 0.25, lz));
          });
          grp.add(
            mk(new THREE.CylinderGeometry(0.38, 0.34, 0.07, 7), '#c29058', 0, 0.61, 0),
            mk(new THREE.DodecahedronGeometry(0.22, 0), '#d97706', -0.58, 0.66, -0.12),
            mk(new THREE.IcosahedronGeometry(0.18, 0), '#7e22ce', 0.54, 0.65, 0.14),
            mk(new THREE.CylinderGeometry(0.09, 0.065, 0.22, 6), '#facc15', -0.45, 0.68, 0.28),
            mk(new THREE.CylinderGeometry(0.076, 0.076, 0.026, 6), '#9d174d', -0.45, 0.795, 0.28),
            mk(new THREE.CylinderGeometry(0.09, 0.065, 0.22, 6), '#facc15', 0.45, 0.68, -0.28),
            mk(new THREE.CylinderGeometry(0.076, 0.076, 0.026, 6), '#9d174d', 0.45, 0.795, -0.28)
          );
          return { model: grp, viewOpts: { baseStyle: 'wood', azimuthDeg: 38, elevationDeg: 32, pad: 1.18 } };
        }
        if (idx === 6) {
          // 포도주 항아리 & 대야
          _buildWineBasinAssembly(grp, -0.55, 0, 0, (geo, col, x, y, z) => mk(geo, col, x, y, z), mkSlab, 1780);
          [{ x: 0.75, z: 0.15, sc: 1.05 }, { x: 1.45, z: -0.25, sc: 0.88 }].forEach((wj, wi) => {
            if (typeof createBuildingAmphoraProp === 'function') {
              const amph = createBuildingAmphoraProp(wj.sc, wi === 0 ? '#b85d2e' : '#c26533', '#7c3a18', WINE_JAR_OPTS);
              amph.position.set(wj.x, 0, wj.z);
              grp.add(amph);
            } else {
              grp.add(mk(new THREE.CylinderGeometry(0.28 * wj.sc, 0.22 * wj.sc, 0.8 * wj.sc, 7), '#c26533', wj.x, 0.4 * wj.sc, wj.z));
            }
          });
          return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 38, elevationDeg: 28, pad: 1.18 } };
        }
        if (idx === 7) {
          // 문 밖 흰 물항아리 6개 + 놋대야
          const spots = [
            { x: -1.65, z: -0.35, sc: 0.96 },
            { x: -0.95, z: 0.15, sc: 0.88 },
            { x: -0.30, z: -0.45, sc: 1.02 },
            { x: 0.45, z: -0.42, sc: 0.84 },
            { x: 1.10, z: 0.10, sc: 0.95 },
            { x: 1.75, z: -0.30, sc: 0.88 }
          ];
          spots.forEach((js, ji) => {
            const bCol = ji % 2 === 0 ? '#f1ece1' : '#e6dfd1';
            if (typeof createBuildingAmphoraProp === 'function') {
              const jar = createBuildingAmphoraProp(js.sc, bCol, '#d5ccbc');
              jar.position.set(js.x, 0, js.z);
              grp.add(jar);
            } else {
              grp.add(mk(new THREE.CylinderGeometry(0.24 * js.sc, 0.30 * js.sc, 0.72 * js.sc, 7), bCol, js.x, 0.36 * js.sc, js.z));
            }
          });
          grp.add(
            mk(new THREE.CylinderGeometry(0.38, 0.25, 0.24, 8), '#b45309', 0.05, 0.12, 0.78),
            mk(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8), '#38bdf8', 0.05, 0.21, 0.78)
          );
          return { model: grp, viewOpts: { baseStyle: 'stone', azimuthDeg: 34, elevationDeg: 30, pad: 1.18 } };
        }
        // 'feast_invite': 이웃 사람들 초청하기 디오라마
        const cm = _createDrapedCanopyMesh(3.4, 2.2, _getBurlapAwningMaterial(0), 1540, 0.16);
        cm.position.set(0, 2.35, -0.35);
        grp.add(cm);
        grp.add(
          mk(new THREE.CylinderGeometry(0.08, 0.10, 2.38, 6), '#6b4628', -1.5, 1.19, -1.2),
          mk(new THREE.CylinderGeometry(0.08, 0.10, 2.38, 6), '#6b4628', 1.5, 1.19, -1.2),
          mkSlab(1.85, 0.10, 0.95, '#854d0e', 0, 0.48, 0.45, 1790),
          mk(new THREE.CylinderGeometry(0.08, 0.06, 0.20, 6), '#facc15', -0.35, 0.62, 0.45),
          mk(new THREE.DodecahedronGeometry(0.18, 0), '#d97706', 0.30, 0.60, 0.45)
        );
        if (typeof window.createLowPolyPersonMesh === 'function') {
          [
            { preset: 'woman', idx: 5, x: -0.95, z: -0.35, ry: 0.35 },
            { preset: 'villager', idx: 11, x: 0.05, z: -0.55, ry: 0.0 },
            { preset: 'child', idx: 2, x: 1.00, z: -0.25, ry: -0.4 }
          ].forEach(p => {
            const npc = window.createLowPolyPersonMesh(p.preset, p.idx);
            npc.position.set(p.x, 0, p.z);
            npc.rotation.y = p.ry;
            grp.add(npc);
          });
        }
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 32, elevationDeg: 26, pad: 1.16 } };
      }

      if (decorId === 'decor_house_interior') {
        if (idx === 0) {
          grp.add(
            mkSlab(3.2, 0.07, 2.5, '#9a3412', 0, 0.04, 0, 2100),
            mkSlab(2.4, 0.08, 1.8, '#d97706', 0, 0.05, 0, 2101),
            mkSlab(1.4, 0.09, 1.0, '#fde68a', 0, 0.06, 0, 2102)
          );
          const cols = ['#b91c1c', '#1e40af', '#15803d', '#ca8a04'];
          [[-1.1, -0.78], [1.1, -0.78], [-1.1, 0.78], [1.1, 0.78]].forEach(([ox, oz], ci) => {
            grp.add(mk(new THREE.BoxGeometry(0.48, 0.16, 0.45), cols[ci], ox, 0.14, oz));
          });
          return { model: grp, viewOpts: { baseStyle: 'stone', azimuthDeg: 38, elevationDeg: 42, pad: 1.18 } };
        }
        if (idx === 1) {
          grp.add(mkSlab(1.15, 0.15, 2.8, '#854d0e', 0, 0.78, 0, 2200));
          [[-0.42, -1.1], [0.42, -1.1], [-0.42, 1.1], [0.42, 1.1]].forEach(([lx, lz]) => {
            grp.add(mk(new THREE.CylinderGeometry(0.055, 0.07, 0.76, 6), '#5c2d0c', lx, 0.38, lz));
          });
          const loaf = mk(new THREE.DodecahedronGeometry(0.24, 0), '#d97706', 0, 0.94, -0.42);
          loaf.scale.set(1.1, 0.55, 1.45);
          grp.add(loaf, mk(new THREE.CylinderGeometry(0.10, 0.07, 0.28, 6), '#facc15', 0, 0.98, 0.42));
          [-0.92, 0.92].forEach((bx, bi) => {
            grp.add(
              mkSlab(0.42, 0.08, 2.3, '#7c4722', bx, 0.42, 0, 2210 + bi),
              mk(new THREE.BoxGeometry(0.32, 0.38, 0.12), '#5c2d0c', bx, 0.20, -0.9),
              mk(new THREE.BoxGeometry(0.32, 0.38, 0.12), '#5c2d0c', bx, 0.20, 0.9)
            );
          });
          return { model: grp, viewOpts: { baseStyle: 'wood', azimuthDeg: 38, elevationDeg: 30, pad: 1.16 } };
        }
        if (idx === 2) {
          grp.add(
            mkSlab(0.68, 1.65, 0.14, '#6b4226', -0.4, 0.82, -0.85, 2300),
            mkSlab(0.68, 1.65, 0.14, '#6b4226', -0.4, 0.82, 0.85, 2301),
            mkSlab(0.70, 0.10, 1.85, '#854d0e', -0.4, 0.78, 0, 2302),
            mkSlab(0.70, 0.10, 1.85, '#854d0e', -0.4, 1.48, 0, 2303),
            mk(new THREE.CylinderGeometry(0.14, 0.10, 0.34, 6), '#b45309', -0.4, 1.00, -0.35),
            mk(new THREE.CylinderGeometry(0.16, 0.12, 0.30, 6), '#f1ece1', -0.4, 1.68, 0.35)
          );
          if (typeof createBuildingAmphoraProp === 'function') {
            const a1 = createBuildingAmphoraProp(0.95, '#c26533', '#8f471e');
            a1.position.set(0.55, 0, -0.35);
            const a2 = createBuildingAmphoraProp(0.80, '#d97706', '#92400e');
            a2.position.set(0.45, 0, 0.65);
            grp.add(a1, a2);
          }
          return { model: grp, viewOpts: { baseStyle: 'wood', azimuthDeg: 42, elevationDeg: 28, pad: 1.18 } };
        }
        if (idx === 3) {
          [-0.75, 0.75].forEach((lx) => {
            grp.add(
              mk(new THREE.CylinderGeometry(0.14, 0.22, 0.12, 6), '#92400e', lx, 0.06, -0.45),
              mk(new THREE.CylinderGeometry(0.055, 0.075, 1.38, 6), '#b45309', lx, 0.75, -0.45),
              mk(new THREE.CylinderGeometry(0.20, 0.12, 0.14, 7), '#d97706', lx, 1.46, -0.45),
              mk(new THREE.ConeGeometry(0.12, 0.30, 5), '#facc15', lx, 1.66, -0.45, { ownedMat: true, emissive: 0xff9a1f, emissiveIntensity: 1.1 })
            );
          });
          grp.add(
            mk(new THREE.CylinderGeometry(0.32, 0.28, 0.42, 6), '#7c4722', 0.1, 0.21, 0.55),
            mk(new THREE.BoxGeometry(0.46, 0.14, 0.10), '#b45309', 0.1, 0.48, 0.55),
            mk(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 5), '#9a6533', -0.08, 0.78, 0.55),
            mk(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 5), '#9a6533', 0.28, 0.78, 0.55),
            mk(new THREE.BoxGeometry(0.44, 0.08, 0.08), '#d97706', 0.1, 1.08, 0.55),
            mk(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), '#e8d7ba', -0.55, 0.05, 0.45)
          );
          return { model: grp, viewOpts: { isNight: true, baseStyle: 'night', azimuthDeg: 34, elevationDeg: 28, pad: 1.18 } };
        }
        if (idx === 4) {
          grp.add(
            mk(new THREE.BoxGeometry(2.8, 0.05, 2.4), '#1d4ed8', 0, 0.03, 0),
            mk(new THREE.BoxGeometry(1.9, 0.06, 1.6), '#facc15', 0, 0.04, 0),
            mkSlab(0.85, 0.42, 1.8, '#6b4226', -0.75, 0.24, 0.15, 2500),
            mk(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 6), '#fef3c7', -0.75, 0.50, -0.25),
            mk(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 6), '#fde68a', -0.75, 0.50, 0.45),
            mkSlab(1.9, 1.65, 0.46, '#5c3114', 0.35, 0.84, -0.85, 2510),
            mkSlab(1.68, 0.08, 0.40, '#854d0e', 0.35, 0.65, -0.80, 2511),
            mkSlab(1.68, 0.08, 0.40, '#854d0e', 0.35, 1.15, -0.80, 2512)
          );
          for (let sr = 0; sr < 4; sr++) {
            const sc = mk(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 6), sr % 2 === 0 ? '#fef3c7' : '#e4d4b5', -0.18 + sr * 0.34, 0.76, -0.78);
            sc.rotation.x = Math.PI * 0.5;
            grp.add(sc);
          }
          return { model: grp, viewOpts: { baseStyle: 'wood', azimuthDeg: 32, elevationDeg: 30, pad: 1.18 } };
        }
        // 5: 2층 테라스 벤치 & 미니 화분
        if (typeof createOrganicTerraceBench === 'function') {
          const tb = createOrganicTerraceBench('#6b4226', 2600);
          grp.add(tb);
        } else {
          grp.add(mkSlab(1.85, 0.46, 0.65, '#6b4226', 0, 0.23, 0, 2601));
        }
        [-1.35, 1.35].forEach((px, pi) => {
          const pot = this._createLowPolyTerracottaFlowerPot(pi % 2 === 0 ? 'anemone' : 'hyssop', 2620 + pi);
          pot.scale.setScalar(0.75);
          pot.position.set(px, 0, 0.15);
          grp.add(pot);
        });
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.18 } };
      }

      return null;
    },

    _buildGrainPreviewModel(key) {
      const grp = new THREE.Group();
      const mk = (geo, col, x = 0, y = 0, z = 0, opts = {}) => this._makeShopPreviewMesh(geo, col, x, y, z, opts);
      const mkSeedSack = (sx, sy, sz, sackCol = '#d6bc90', sc = 1.0) => {
        const sg = new THREE.Group();
        sg.position.set(sx, sy, sz);
        sg.scale.setScalar(sc);
        const body = mk(new THREE.IcosahedronGeometry(0.36, 0), sackCol, 0, 0.32, 0);
        body.scale.set(1.0, 0.95, 0.92);
        const tie = mk(new THREE.CylinderGeometry(0.19, 0.22, 0.08, 7), '#92400e', 0, 0.60, 0);
        const collar = mk(new THREE.CylinderGeometry(0.25, 0.16, 0.16, 7), sackCol, 0, 0.70, 0);
        const seedsTop = mk(new THREE.DodecahedronGeometry(0.15, 0), '#fde047', 0, 0.72, 0);
        seedsTop.scale.set(1.0, 0.55, 1.0);
        sg.add(body, tie, collar, seedsTop);
        return sg;
      };
      const mkSprout = (sx, sy, sz, sc = 1.0) => {
        const sp = new THREE.Group();
        sp.position.set(sx, sy, sz);
        sp.scale.setScalar(sc);
        sp.add(mk(new THREE.CylinderGeometry(0.032, 0.045, 0.34, 5), '#15803d', 0, 0.17, 0));
        const l1 = mk(new THREE.ConeGeometry(0.11, 0.30, 4), '#4ade80', -0.11, 0.32, 0);
        l1.rotation.z = 0.85;
        const l2 = mk(new THREE.ConeGeometry(0.11, 0.30, 4), '#22c55e', 0.11, 0.34, 0.03);
        l2.rotation.z = -0.82;
        sp.add(l1, l2);
        return sp;
      };

      if (key === 'wheat_deliver') {
        const bundle = new THREE.Group();
        bundle.position.set(-0.24, 0, 0);
        bundle.rotation.z = 0.14;
        for (let i = 0; i < 9; i++) {
          const ang = ((i - 1) / 8) * Math.PI * 2;
          const r = i === 0 ? 0 : 0.19;
          const ox = Math.cos(ang) * r;
          const oz = Math.sin(ang) * r;
          const stem = mk(new THREE.CylinderGeometry(0.036, 0.050, 1.08, 5), '#b45309', ox, 0.54, oz);
          stem.rotation.set(Math.sin(ang) * 0.14, 0, -Math.cos(ang) * 0.14);
          const ear = mk(new THREE.DodecahedronGeometry(0.145, 0), i % 2 === 0 ? '#eab308' : '#f59e0b', ox * 1.48, 1.16, oz * 1.48);
          ear.scale.set(0.84, 1.95, 0.84);
          bundle.add(stem, ear);
        }
        bundle.add(mk(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 8), '#9a3412', 0, 0.44, 0));
        const coinGrp = new THREE.Group();
        coinGrp.position.set(0.56, 0.42, 0.22);
        coinGrp.rotation.y = 0.48;
        const coin = mk(new THREE.CylinderGeometry(0.38, 0.38, 0.13, 14), '#eab308', 0, 0, 0);
        coin.rotation.x = Math.PI * 0.5;
        const coinRim = mk(new THREE.TorusGeometry(0.36, 0.065, 6, 14), '#92400e', 0, 0, 0);
        coinGrp.add(coin, coinRim);
        grp.add(bundle, coinGrp);
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.08 } };
      }

      if (key === 'seed_single') {
        grp.add(mkSeedSack(0, 0, 0, '#d6bc90', 1.15));
        grp.add(mkSprout(0, 0.74, 0.04, 1.15));
        [[-0.45, 0.08, 0.32], [0.46, 0.08, 0.28], [0.35, 0.08, -0.35]].forEach(([gx, gy, gz]) => {
          const g = mk(new THREE.DodecahedronGeometry(0.09, 0), '#fde047', gx, gy, gz);
          g.scale.set(1.2, 0.7, 0.85);
          grp.add(g);
        });
        return { model: grp, viewOpts: { baseStyle: 'grass', azimuthDeg: 34, elevationDeg: 28, pad: 1.18 } };
      }

      if (key === 'seed_bundle') {
        grp.add(mk(new THREE.BoxGeometry(1.75, 0.10, 1.15), '#854d0e', 0, 0.05, 0));
        grp.add(mkSeedSack(-0.52, 0.08, 0.14, '#d6bc90', 0.92));
        grp.add(mkSeedSack(0.0, 0.08, -0.14, '#eab308', 1.05));
        grp.add(mkSeedSack(0.52, 0.08, 0.14, '#cbb286', 0.92));
        grp.add(mkSprout(-0.52, 0.74, 0.14, 0.85));
        grp.add(mkSprout(0.0, 0.84, -0.14, 1.05));
        grp.add(mkSprout(0.52, 0.74, 0.14, 0.85));
        return { model: grp, viewOpts: { baseStyle: 'grass', azimuthDeg: 32, elevationDeg: 30, pad: 1.16 } };
      }

      // seed_free
      if (typeof window.createAncientWoodenChestGroup === 'function') {
        const chest = window.createAncientWoodenChestGroup({ open: true, scale: 0.95, seed: 301 });
        grp.add(chest);
      } else {
        grp.add(mk(new THREE.BoxGeometry(1.1, 0.65, 0.75), '#0284c7', 0, 0.32, 0));
      }
      grp.add(mkSeedSack(-0.22, 0.32, 0.04, '#fde68a', 0.62));
      grp.add(mkSeedSack(0.22, 0.32, 0.04, '#d6bc90', 0.62));
      grp.add(mkSprout(0, 0.66, 0.06, 0.95));
      return { model: grp, viewOpts: { baseStyle: 'stone', azimuthDeg: 36, elevationDeg: 30, pad: 1.18 } };
    },

    getShopItemArtHtml(decorId, stepKey) {
      const isInvite = (stepKey === 'feast_invite');
      const idx = isInvite ? 8 : Math.max(0, Number(stepKey) || 0);
      const cacheKey = `shop:${decorId}:${stepKey}`;
      const pngUrl = this._renderShop25DSnapshot(cacheKey, () => {
        const built = this._buildShopPreviewModel(decorId, stepKey);
        return built ? built.model : null;
      }, (() => {
        if (decorId === 'decor_braziers') return { isNight: true, baseStyle: 'night', azimuthDeg: 34 + (idx % 3) * 14, elevationDeg: 28, pad: 1.08 };
        if (decorId === 'decor_flowers') return { baseStyle: 'sand', azimuthDeg: 32 + (idx % 4) * 18, elevationDeg: 28, pad: 1.09 };
        if (decorId === 'decor_landmark_tree') {
          if (idx <= 1) return { baseStyle: 'grass', azimuthDeg: 38, elevationDeg: 34, pad: 1.08 };
          if (idx === 2) return { baseStyle: 'grass', azimuthDeg: 40, elevationDeg: 26, pad: 1.07 };
          return { baseStyle: 'sand', azimuthDeg: [38, 52, 26][(idx - 3) % 3], elevationDeg: 28, pad: 1.07 };
        }
        if (decorId === 'decor_feast_courtyard') {
          if (idx === 0) return { baseStyle: 'sand', azimuthDeg: 52, elevationDeg: 28, pad: 1.08 };
          if (idx === 1 || idx === 2) return { baseStyle: 'sand', azimuthDeg: 27, elevationDeg: 27, pad: 1.08 };
          if (idx === 4) return { baseStyle: 'sand', azimuthDeg: 38, elevationDeg: 40, pad: 1.08 };
          return { baseStyle: 'sand', azimuthDeg: 35, elevationDeg: 28, pad: 1.08 };
        }
        if (decorId === 'decor_house_interior') {
          if (idx === 0) return { baseStyle: 'stone', azimuthDeg: 38, elevationDeg: 42, pad: 1.09 };
          if (idx === 3) return { isNight: true, baseStyle: 'night', azimuthDeg: 34, elevationDeg: 28, pad: 1.09 };
          return { baseStyle: idx >= 5 ? 'sand' : 'wood', azimuthDeg: 35, elevationDeg: 29, pad: 1.09 };
        }
        return {};
      })());

      if (!pngUrl) return this.getShopItemSvg(decorId, idx);

      const isNightStage = (decorId === 'decor_braziers')
        || (decorId === 'decor_house_interior' && idx === 3);

      let chip = '';
      if (decorId === 'decor_braziers') {
        chip = ['북서', '북동', '서편', '동편', '남서', '남동'][idx] || '';
      } else if (decorId === 'decor_flowers') {
        const isAnemone = [0, 2, 4, 7].includes(idx);
        chip = `#${idx + 1} ${isAnemone ? '아네모네' : '우슬초'}`;
      } else if (decorId === 'decor_landmark_tree' && idx >= 3) {
        chip = ['남측', '서측', '북측'][idx - 3] || '';
      } else if (decorId === 'decor_feast_courtyard') {
        if (isInvite) chip = '초청';
        else if (idx === 7) chip = '6개';
      } else if (decorId === 'decor_house_interior') {
        chip = idx <= 3 ? '1층' : '2층';
      }

      return `
        <div class="mp-shop-art-stage ${isNightStage ? 'is-night-stage' : ''}">
          <img class="mp-shop-art-img" src="${pngUrl}" alt="" draggable="false" />
          ${chip ? `<span class="mp-shop-art-chip">${chip}</span>` : ''}
        </div>
      `;
    },

    getGrainShopArtHtml(key) {
      const cacheKey = `grain:${key}`;
      const viewMap = {
        wheat_deliver: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.08 },
        seed_single:   { baseStyle: 'grass', azimuthDeg: 34, elevationDeg: 28, pad: 1.09 },
        seed_bundle:   { baseStyle: 'grass', azimuthDeg: 32, elevationDeg: 30, pad: 1.08 },
        seed_free:     { baseStyle: 'stone', azimuthDeg: 36, elevationDeg: 30, pad: 1.09 }
      };
      const pngUrl = this._renderShop25DSnapshot(cacheKey, () => {
        const built = this._buildGrainPreviewModel(key);
        return built ? built.model : null;
      }, viewMap[key] || {});

      if (!pngUrl) return this.getGrainShopSvg(key);

      const chipMap = {
        wheat_deliver: '',
        seed_single: '1개',
        seed_bundle: '3개 묶음',
        seed_free: '무료'
      };
      const stageCls = (key === 'seed_free') ? 'is-free-stage' : 'is-grain-stage';
      const chip = chipMap[key] || '';
      return `
        <div class="mp-shop-art-stage ${stageCls}">
          <img class="mp-shop-art-img" src="${pngUrl}" alt="" draggable="false" />
          ${chip ? `<span class="mp-shop-art-chip">${chip}</span>` : ''}
        </div>
      `;
    },

    _buildJournalPreviewModel(key) {
      const grp = new THREE.Group();
      const mk = (geo, col, x = 0, y = 0, z = 0, opts = {}) => this._makeShopPreviewMesh(geo, col, x, y, z, opts);
      const mkSlab = (bw, bh, bd, col, x, y, z, sd = 1) => {
        const geo = (typeof createOrganicBoxGeo === 'function')
          ? createOrganicBoxGeo(bw, bh, bd, sd, 0.03, 0.97, 1)
          : new THREE.BoxGeometry(bw, bh, bd);
        return mk(geo, col, x, y, z);
      };
      const mkWheatSheaf = (wx = 0, wy = 0, wz = 0, sc = 1.0, stalks = 9) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.scale.setScalar(sc);
        for (let i = 0; i < stalks; i++) {
          const ang = i === 0 ? 0 : ((i - 1) / Math.max(1, stalks - 1)) * Math.PI * 2;
          const r = i === 0 ? 0 : 0.19;
          const ox = Math.cos(ang) * r;
          const oz = Math.sin(ang) * r;
          const stem = mk(new THREE.CylinderGeometry(0.036, 0.050, 1.08, 5), '#b45309', ox, 0.54, oz);
          stem.rotation.set(Math.sin(ang) * 0.14, 0, -Math.cos(ang) * 0.14);
          const ear = mk(new THREE.DodecahedronGeometry(0.145, 0), i % 2 === 0 ? '#eab308' : '#f59e0b', ox * 1.48, 1.16, oz * 1.48);
          ear.scale.set(0.84, 1.95, 0.84);
          wg.add(stem, ear);
        }
        wg.add(mk(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 8), '#9a3412', 0, 0.44, 0));
        return wg;
      };
      const mkMiniShop = (awningCol, shopType, sx = 0, sy = 0, sz = 0, sc = 1.0) => {
        const sg = new THREE.Group();
        sg.position.set(sx, sy, sz);
        sg.scale.setScalar(sc);
        sg.add(
          mkSlab(2.15, 1.45, 1.65, '#ead9b7', 0, 0.72, 0, 101),
          mkSlab(2.30, 0.16, 1.80, '#cbb58f', 0, 1.50, 0, 102),
          mkSlab(2.15, 0.26, 0.18, '#d9c5a2', 0, 1.70, -0.74, 103),
          mkSlab(2.15, 0.26, 0.18, '#d9c5a2', 0, 1.70, 0.74, 104),
          mkSlab(0.18, 0.26, 1.65, '#d9c5a2', -0.98, 1.70, 0, 105),
          mkSlab(0.18, 0.26, 1.65, '#d9c5a2', 0.98, 1.70, 0, 106),
          mk(new THREE.BoxGeometry(0.62, 1.02, 0.16), '#5c3114', 0, 0.51, 0.80),
          mk(new THREE.BoxGeometry(0.36, 0.36, 0.14), '#93c5fd', -0.68, 0.96, 0.78),
          mk(new THREE.BoxGeometry(0.36, 0.36, 0.14), '#93c5fd', 0.68, 0.96, 0.78)
        );
        const awning = mkSlab(2.26, 0.10, 0.95, awningCol, 0, 1.26, 1.18, 107);
        awning.rotation.x = 0.24;
        sg.add(
          awning,
          mk(new THREE.CylinderGeometry(0.055, 0.065, 1.16, 6), '#6b4226', -0.96, 0.58, 1.56),
          mk(new THREE.CylinderGeometry(0.055, 0.065, 1.16, 6), '#6b4226', 0.96, 0.58, 1.56),
          mkSlab(0.76, 0.44, 0.48, '#854d0e', -0.52, 0.22, 1.28, 108)
        );
        if (shopType === 'shop_milk') {
          sg.add(
            mk(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 7), '#f8fafc', -0.65, 0.62, 1.28),
            mk(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 7), '#38bdf8', -0.65, 0.78, 1.28),
            mk(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 8), '#fef08a', -0.32, 0.52, 1.30)
          );
        } else if (shopType === 'shop_fish') {
          sg.add(
            mk(new THREE.BoxGeometry(0.66, 0.08, 0.40), '#a16207', -0.52, 0.48, 1.28),
            mk(new THREE.DodecahedronGeometry(0.14, 0), '#60a5fa', -0.64, 0.58, 1.28),
            mk(new THREE.DodecahedronGeometry(0.13, 0), '#3b82f6', -0.38, 0.58, 1.26)
          );
        } else if (shopType === 'shop_grain') {
          sg.add(
            mk(new THREE.IcosahedronGeometry(0.22, 0), '#d6bc90', -0.64, 0.62, 1.28),
            mk(new THREE.DodecahedronGeometry(0.14, 0), '#facc15', -0.34, 0.56, 1.30)
          );
        } else if (shopType === 'shop_cloth') {
          sg.add(
            mk(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 8), '#f472b6', -0.66, 0.56, 1.28),
            mk(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 8), '#60a5fa', -0.38, 0.56, 1.28)
          );
          sg.children[sg.children.length - 1].rotation.z = Math.PI * 0.5;
          sg.children[sg.children.length - 2].rotation.z = Math.PI * 0.5;
        }
        return sg;
      };
      const mkFishMesh = (sc = 1.0) => {
        const fg = new THREE.Group();
        fg.scale.setScalar(sc);
        const body = mk(new THREE.IcosahedronGeometry(0.42, 0), '#60a5fa', -0.06, 0, 0);
        body.scale.set(1.38, 0.82, 0.58);
        const belly = mk(new THREE.IcosahedronGeometry(0.30, 0), '#bae6fd', -0.04, -0.10, 0);
        belly.scale.set(1.22, 0.45, 0.52);
        const tail = mk(new THREE.ConeGeometry(0.26, 0.40, 4), '#2563eb', 0.62, 0, 0);
        tail.rotation.z = Math.PI * 0.5;
        tail.scale.set(1.0, 1.0, 0.35);
        const fin = mk(new THREE.ConeGeometry(0.14, 0.26, 4), '#1d4ed8', -0.04, 0.32, 0);
        fin.rotation.z = -0.35;
        const eye = mk(new THREE.IcosahedronGeometry(0.06, 0), '#0f172a', -0.40, 0.08, 0.18);
        fg.add(body, belly, tail, fin, eye);
        fg.rotation.set(0.12, -0.32, 0.16);
        return fg;
      };
      const mkSheep = (sx, sy, sz, ry = 0, sc = 1.0) => {
        const sh = new THREE.Group();
        sh.position.set(sx, sy, sz);
        sh.rotation.y = ry;
        sh.scale.setScalar(sc);
        sh.add(
          mk(new THREE.IcosahedronGeometry(0.32, 0), '#ffffff', 0, 0.34, 0),
          mk(new THREE.IcosahedronGeometry(0.24, 0), '#f8fafc', -0.14, 0.34, 0.10),
          mk(new THREE.IcosahedronGeometry(0.24, 0), '#f1f5f9', 0.14, 0.34, -0.08),
          mk(new THREE.IcosahedronGeometry(0.17, 0), '#475569', 0.28, 0.40, 0),
          mk(new THREE.BoxGeometry(0.07, 0.22, 0.07), '#334155', -0.14, 0.11, 0.12),
          mk(new THREE.BoxGeometry(0.07, 0.22, 0.07), '#334155', 0.14, 0.11, 0.12),
          mk(new THREE.BoxGeometry(0.07, 0.22, 0.07), '#334155', -0.14, 0.11, -0.12),
          mk(new THREE.BoxGeometry(0.07, 0.22, 0.07), '#334155', 0.14, 0.11, -0.12)
        );
        return sh;
      };

      // Group A: 공방·곡물 에셋 재사용
      if (key === 'decor_braziers') return this._buildShopPreviewModel('decor_braziers', 0);
      if (key === 'decor_flowers') {
        const p1 = this._createLowPolyTerracottaFlowerPot('anemone', 710);
        p1.position.set(-0.52, 0, 0.08);
        const p2 = this._createLowPolyTerracottaFlowerPot('hyssop', 739);
        p2.position.set(0.52, 0, -0.08);
        grp.add(p1, p2);
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.09 } };
      }
      if (key === 'decor_landmark_tree') return this._buildShopPreviewModel('decor_landmark_tree', 2);
      if (key === 'decor_feast_courtyard') return this._buildShopPreviewModel('decor_feast_courtyard', 'feast_invite');
      if (key === 'decor_house_interior') return this._buildShopPreviewModel('decor_house_interior', 1);
      if (key === 'feast') return this._buildShopPreviewModel('decor_feast_courtyard', 5);
      if (key === 'wheat') {
        grp.add(mkWheatSheaf(0, 0, 0, 1.12, 9));
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 34, elevationDeg: 26, pad: 1.05 } };
      }
      if (key === 'seed') {
        const single = this._buildGrainPreviewModel('seed_single');
        return { model: single.model, viewOpts: { baseStyle: 'none', azimuthDeg: 34, elevationDeg: 28, pad: 1.05 } };
      }
      if (key === 'stock') {
        grp.add(
          mkSlab(1.85, 0.56, 1.25, '#854d0e', 0, 0.28, 0, 301),
          mkSlab(1.65, 0.12, 1.05, '#a16207', 0, 0.56, 0, 302),
          mk(new THREE.CylinderGeometry(0.16, 0.22, 0.50, 7), '#f8fafc', -0.52, 0.82, 0.14),
          mk(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 7), '#38bdf8', -0.52, 1.06, 0.14),
          mk(new THREE.IcosahedronGeometry(0.18, 0), '#60a5fa', 0.0, 0.78, 0.22),
          mkWheatSheaf(0.46, 0.56, -0.10, 0.52, 5),
          mkSlab(0.46, 0.16, 0.38, '#f472b6', -0.05, 0.72, -0.26, 303)
        );
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 30, pad: 1.05 } };
      }

      // Group B: 건축물 · 대형 배너
      if (key === 'temple') {
        grp.add(
          mkSlab(6.8, 0.72, 4.6, '#d9c5a2', 0, 0.36, 0, 401),
          mkSlab(2.4, 0.24, 0.85, '#e8d7ba', 0, 0.12, 2.45, 402),
          mkSlab(2.2, 0.24, 0.55, '#efe3ca', 0, 0.34, 2.25, 403),
          mkSlab(2.0, 0.24, 0.35, '#f5ebd6', 0, 0.56, 2.05, 404),
          mkSlab(5.4, 0.92, 3.5, '#ead9b7', 0, 1.18, -0.05, 405),
          mkSlab(3.8, 0.78, 2.5, '#d5be95', 0, 1.48, 0.05, 406)
        );
        [[-2.55, -1.65], [2.55, -1.65], [-2.55, 1.55], [2.55, 1.55]].forEach(([tx, tz], ti) => {
          grp.add(
            mkSlab(0.74, 1.45, 0.74, '#e6d5b8', tx, 1.45, tz, 410 + ti),
            mkSlab(0.84, 0.18, 0.84, '#f5ebd6', tx, 2.22, tz, 420 + ti)
          );
        });
        grp.add(
          mkSlab(2.25, 1.75, 1.75, '#f8fafc', 0, 2.45, -0.35, 430),
          mkSlab(2.42, 0.24, 1.92, '#f59e0b', 0, 3.40, -0.35, 431),
          mk(new THREE.BoxGeometry(0.72, 1.15, 0.20), '#451a03', 0, 2.22, 0.48)
        );
        [-0.86, -0.44, 0.44, 0.86].forEach(cx => {
          grp.add(mk(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 7), '#fef3c7', cx, 2.42, 0.54));
        });
        [-1.45, 1.45].forEach(bx => {
          grp.add(
            mk(new THREE.CylinderGeometry(0.16, 0.20, 0.42, 6), '#92400e', bx, 0.92, 1.38),
            mk(new THREE.ConeGeometry(0.15, 0.34, 5), '#f97316', bx, 1.24, 1.38, { ownedMat: true, emissive: 0xff7700, emissiveIntensity: 0.75 })
          );
        });
        [-3.05, 3.05].forEach((tx, ti) => {
          grp.add(
            mk(new THREE.CylinderGeometry(0.10, 0.12, 0.45, 5), '#6b4226', tx, 0.94, 0.85),
            mk(new THREE.ConeGeometry(0.38, 1.35, 6), ti === 0 ? '#4d7c3f' : '#3f6212', tx, 1.68, 0.85)
          );
        });
        return { model: grp, viewOpts: { capW: 640, capH: 384, outW: 320, outH: 192, baseStyle: 'sand', azimuthDeg: 30, elevationDeg: 25, pad: 1.06 } };
      }

      if (key === 'dorcas') {
        grp.add(
          mkSlab(2.7, 0.14, 1.9, '#e9d5b5', 0, 0.07, 0, 440),
          mkSlab(2.7, 1.45, 0.18, '#fff1f2', 0, 0.78, -0.86, 441),
          mkSlab(1.18, 0.34, 0.78, '#78350f', -0.58, 0.31, -0.20, 442),
          mkSlab(0.86, 0.14, 0.72, '#f472b6', -0.44, 0.51, -0.20, 443),
          mkSlab(0.28, 0.16, 0.56, '#ffffff', -0.96, 0.53, -0.20, 444),
          mk(new THREE.IcosahedronGeometry(0.18, 0), '#fde0c2', -0.96, 0.72, -0.20)
        );
        if (typeof window.createTempleOfferingBoxMesh === 'function') {
          const box = window.createTempleOfferingBoxMesh({ scale: 0.72, seed: 752, variant: 'dorcas' });
          box.position.set(0.68, 0.14, 0.16);
          grp.add(box);
        } else {
          grp.add(
            mkSlab(0.74, 0.52, 0.58, '#be185d', 0.68, 0.40, 0.16, 445),
            mk(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), '#facc15', 0.68, 0.72, 0.16)
          );
        }
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.07 } };
      }

      if (key === 'village_celebration') {
        grp.add(
          mk(new THREE.BoxGeometry(11.4, 0.28, 3.8), '#86c95a', 0, 0.14, 0),
          mk(new THREE.BoxGeometry(11.2, 0.06, 1.55), '#d8bf92', 0, 0.29, 0.85)
        );
        const tPod = mk(new THREE.IcosahedronGeometry(0.95, 0), '#768e50', -4.75, 2.05, -0.45);
        tPod.scale.set(1.25, 0.85, 1.05);
        grp.add(mk(new THREE.CylinderGeometry(0.28, 0.38, 1.75, 7), '#6e5339', -4.75, 1.15, -0.45), tPod);
        grp.add(mkMiniShop('#38bdf8', 'shop_milk', -3.05, 0.28, -0.45, 0.64));
        grp.add(
          mkSlab(2.3, 1.35, 1.65, '#f5e6c8', -0.95, 0.96, -0.50, 460),
          mkSlab(1.35, 0.88, 1.15, '#fde68a', -0.95, 2.02, -0.50, 461),
          mk(new THREE.BoxGeometry(0.56, 0.92, 0.16), '#78350f', -0.95, 0.74, 0.28)
        );
        grp.add(mkMiniShop('#0284c7', 'shop_fish', 1.15, 0.28, -0.45, 0.64));
        grp.add(mkMiniShop('#f59e0b', 'shop_grain', 2.95, 0.28, -0.45, 0.64));
        grp.add(mkMiniShop('#ec4899', 'shop_cloth', 4.65, 0.28, -0.45, 0.64));
        const flagCols = ['#f43f5e', '#3b82f6', '#eab308', '#10b981', '#f97316', '#8b5cf6'];
        [-4.2, 4.9].forEach(px => grp.add(mk(new THREE.CylinderGeometry(0.05, 0.06, 2.75, 5), '#6b4226', px, 1.65, 1.15)));
        flagCols.forEach((fc, fi) => {
          const fx = -3.4 + fi * 1.48;
          const f = mk(new THREE.ConeGeometry(0.24, 0.38, 3), fc, fx, 2.75 - Math.sin((fi / 5) * Math.PI) * 0.25, 1.15);
          f.rotation.x = Math.PI;
          grp.add(f);
        });
        if (typeof window.createLowPolyPersonMesh === 'function') {
          [
            { preset: 'woman', idx: 4, x: -1.75, z: 0.92 },
            { preset: 'villager', idx: 9, x: -0.25, z: 1.05 },
            { preset: 'child', idx: 1, x: 1.55, z: 0.90 }
          ].forEach(p => {
            const npc = window.createLowPolyPersonMesh(p.preset, p.idx);
            npc.scale.setScalar(0.72);
            npc.position.set(p.x, 0.30, p.z);
            grp.add(npc);
          });
        }
        return { model: grp, viewOpts: { capW: 780, capH: 268, outW: 520, outH: 178, baseStyle: 'none', azimuthDeg: 14, elevationDeg: 20, pad: 1.04 } };
      }

      if (key === 'rock_house') {
        const rock = mk(new THREE.DodecahedronGeometry(1.75, 0), '#788496', 0, 0.32, 0);
        rock.scale.set(1.38, 0.44, 1.18);
        grp.add(
          rock,
          mkSlab(2.35, 1.38, 1.75, '#f5e6c8', 0, 1.12, 0, 470),
          mkSlab(2.50, 0.16, 1.90, '#d9c5a2', 0, 1.88, 0, 471),
          mkSlab(1.35, 0.92, 1.20, '#fde68a', -0.25, 2.40, -0.15, 472),
          mkSlab(1.50, 0.14, 1.32, '#eab308', -0.25, 2.90, -0.15, 473),
          mk(new THREE.BoxGeometry(0.62, 0.96, 0.18), '#78350f', 0, 0.92, 0.84),
          mk(new THREE.BoxGeometry(0.42, 0.42, 0.16), '#93c5fd', -0.70, 1.24, 0.82),
          mk(new THREE.BoxGeometry(0.42, 0.42, 0.16), '#93c5fd', 0.70, 1.24, 0.82)
        );
        return { model: grp, viewOpts: { baseStyle: 'stone', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 } };
      }

      if (key === 'shop_milk' || key === 'shop_fish' || key === 'shop_grain' || key === 'shop_cloth') {
        const colMap = { shop_milk: '#38bdf8', shop_fish: '#0284c7', shop_grain: '#f59e0b', shop_cloth: '#ec4899' };
        grp.add(mkMiniShop(colMap[key], key, 0, 0, 0, 1.0));
        return { model: grp, viewOpts: { baseStyle: 'sand', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 } };
      }

      // Group C: 채집 · 생활 활동 씬
      if (key === 'fishing') {
        grp.add(
          mk(new THREE.CylinderGeometry(1.45, 1.52, 0.24, 8), '#0369a1', 0, 0.12, 0),
          mk(new THREE.CylinderGeometry(1.40, 1.42, 0.08, 8), '#0ea5e9', 0, 0.24, 0),
          mkSlab(0.95, 0.16, 1.35, '#854d0e', -0.78, 0.36, 0.22, 480),
          mk(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 5), '#5c2d0c', -0.45, 0.18, 0.72),
          mk(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 5), '#5c2d0c', -1.05, 0.18, 0.72)
        );
        const pole = mk(new THREE.CylinderGeometry(0.025, 0.045, 1.85, 5), '#92400e', -0.15, 0.98, 0.05);
        pole.rotation.z = -0.68;
        const line = mk(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 4), '#e2e8f0', 0.54, 1.02, 0.05);
        const fish = mkFishMesh(0.75);
        fish.position.set(0.56, 0.55, 0.08);
        grp.add(pole, line, fish);
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 30, pad: 1.06 } };
      }

      if (key === 'farm') {
        [-0.45, 0, 0.45].forEach((rz, ri) => {
          grp.add(mkSlab(1.85, 0.16, 0.34, '#7c4722', -0.25, 0.08, rz, 490 + ri));
        });
        grp.add(mkWheatSheaf(-0.32, 0.12, 0, 0.92, 6));
        grp.add(
          mk(new THREE.CylinderGeometry(0.46, 0.52, 0.58, 8), '#94a3b8', 0.85, 0.29, 0.18),
          mk(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 8), '#38bdf8', 0.85, 0.55, 0.18)
        );
        return { model: grp, viewOpts: { baseStyle: 'grass', azimuthDeg: 36, elevationDeg: 30, pad: 1.07 } };
      }

      if (key === 'pasture') {
        const hill = mk(new THREE.DodecahedronGeometry(1.35, 0), '#4ade80', 0, -0.05, 0);
        hill.scale.set(1.32, 0.24, 1.15);
        grp.add(hill, mkSheep(-0.42, 0.20, 0.12, 0.42, 1.08), mkSheep(0.46, 0.20, -0.18, -0.65, 0.88));
        const staff = mk(new THREE.CylinderGeometry(0.032, 0.040, 1.15, 5), '#854d0e', -1.02, 0.72, -0.25);
        staff.rotation.z = 0.18;
        grp.add(staff);
        return { model: grp, viewOpts: { baseStyle: 'grass', azimuthDeg: 34, elevationDeg: 28, pad: 1.07 } };
      }

      // Group D: 가방 · 소식 초소형 아이콘 (기단 없이 타이트 프레이밍)
      if (key === 'wood') {
        [
          { x: -0.22, y: 0.18, z: 0.18 },
          { x: 0.22, y: 0.18, z: -0.14 },
          { x: 0.0, y: 0.52, z: 0.02 }
        ].forEach(lp => {
          const log = mk(new THREE.CylinderGeometry(0.20, 0.21, 1.35, 7), '#92400e', lp.x, lp.y, lp.z);
          log.rotation.z = Math.PI * 0.5;
          const end1 = mk(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 7), '#fde68a', lp.x + 0.67, lp.y, lp.z);
          end1.rotation.z = Math.PI * 0.5;
          grp.add(log, end1);
        });
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 } };
      }

      if (key === 'stone') {
        const s1 = mk(new THREE.DodecahedronGeometry(0.56, 0), '#94a3b8', -0.15, 0.42, 0.06);
        s1.scale.set(1.18, 0.88, 1.02);
        const s2 = mk(new THREE.DodecahedronGeometry(0.40, 0), '#cbd5e1', 0.42, 0.30, 0.22);
        s2.scale.set(1.1, 0.82, 0.95);
        const s3 = mk(new THREE.DodecahedronGeometry(0.32, 0), '#64748b', 0.24, 0.26, -0.36);
        grp.add(s1, s2, s3);
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 } };
      }

      if (key === 'fish') {
        grp.add(mkFishMesh(1.18));
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 26, elevationDeg: 22, pad: 1.04 } };
      }

      if (key === 'milk') {
        grp.add(
          mk(new THREE.CylinderGeometry(0.26, 0.36, 0.68, 8), '#f8fafc', -0.10, 0.34, 0),
          mk(new THREE.CylinderGeometry(0.28, 0.30, 0.18, 8), '#38bdf8', -0.10, 0.42, 0),
          mk(new THREE.CylinderGeometry(0.22, 0.18, 0.18, 8), '#e0f2fe', -0.10, 0.76, 0),
          mk(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8), '#fef08a', 0.38, 0.11, 0.24)
        );
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 } };
      }

      if (key === 'wool') {
        grp.add(
          mk(new THREE.IcosahedronGeometry(0.34, 0), '#ffffff', -0.22, 0.30, 0.10),
          mk(new THREE.IcosahedronGeometry(0.34, 0), '#f8fafc', 0.22, 0.30, -0.06),
          mk(new THREE.IcosahedronGeometry(0.30, 0), '#ffffff', 0.0, 0.56, 0.04),
          mk(new THREE.TorusGeometry(0.36, 0.045, 5, 10), '#92400e', 0, 0.36, 0)
        );
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 } };
      }

      if (key === 'waterBucket') {
        grp.add(
          mk(new THREE.CylinderGeometry(0.46, 0.34, 0.68, 8), '#b45309', 0, 0.34, 0),
          mk(new THREE.CylinderGeometry(0.41, 0.41, 0.08, 8), '#38bdf8', 0, 0.62, 0),
          mk(new THREE.TorusGeometry(0.40, 0.04, 5, 12, Math.PI), '#475569', 0, 0.66, 0)
        );
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 32, pad: 1.04 } };
      }

      if (key === 'offer') {
        if (typeof window.createTempleOfferingBoxMesh === 'function') {
          grp.add(window.createTempleOfferingBoxMesh({ scale: 0.95, seed: 781, variant: 'bronze' }));
        } else {
          grp.add(
            mkSlab(0.95, 0.62, 0.68, '#b45309', 0, 0.31, 0, 510),
            mk(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), '#fde047', -0.18, 0.66, 0),
            mk(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), '#facc15', 0.18, 0.72, 0.06)
          );
        }
        return { model: grp, viewOpts: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 } };
      }

      return this._buildJournalPreviewModel('rock_house');
    },

    getJournalIllustration(key, extraClass = '') {
      const safeKey = key || 'rock_house';
      const viewCfg = {
        temple: { capW: 640, capH: 384, outW: 320, outH: 192, baseStyle: 'sand', azimuthDeg: 30, elevationDeg: 25, pad: 1.06 },
        dorcas: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.07 },
        village_celebration: { capW: 780, capH: 268, outW: 520, outH: 178, baseStyle: 'none', azimuthDeg: 14, elevationDeg: 20, pad: 1.04 },
        decor_braziers: { isNight: true, baseStyle: 'night', azimuthDeg: 34, elevationDeg: 28, pad: 1.08 },
        decor_flowers: { baseStyle: 'sand', azimuthDeg: 34, elevationDeg: 28, pad: 1.09 },
        decor_landmark_tree: { baseStyle: 'grass', azimuthDeg: 40, elevationDeg: 26, pad: 1.07 },
        decor_feast_courtyard: { baseStyle: 'sand', azimuthDeg: 32, elevationDeg: 26, pad: 1.08 },
        decor_house_interior: { baseStyle: 'wood', azimuthDeg: 38, elevationDeg: 30, pad: 1.08 },
        feast: { baseStyle: 'sand', azimuthDeg: 38, elevationDeg: 32, pad: 1.08 },
        fishing: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 30, pad: 1.06 },
        farm: { baseStyle: 'grass', azimuthDeg: 36, elevationDeg: 30, pad: 1.07 },
        pasture: { baseStyle: 'grass', azimuthDeg: 34, elevationDeg: 28, pad: 1.07 },
        rock_house: { baseStyle: 'stone', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 },
        shop_milk: { baseStyle: 'sand', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 },
        shop_fish: { baseStyle: 'sand', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 },
        shop_grain: { baseStyle: 'sand', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 },
        shop_cloth: { baseStyle: 'sand', azimuthDeg: 36, elevationDeg: 28, pad: 1.08 },
        wheat: { baseStyle: 'none', azimuthDeg: 34, elevationDeg: 26, pad: 1.05 },
        seed: { baseStyle: 'none', azimuthDeg: 34, elevationDeg: 28, pad: 1.05 },
        stock: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 30, pad: 1.05 },
        wood: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 },
        stone: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 },
        fish: { baseStyle: 'none', azimuthDeg: 26, elevationDeg: 22, pad: 1.04 },
        milk: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 },
        wool: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 },
        waterBucket: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 32, pad: 1.04 },
        offer: { baseStyle: 'none', azimuthDeg: 36, elevationDeg: 28, pad: 1.04 }
      };

      const pngUrl = this._renderShop25DSnapshot(`jn:${safeKey}`, () => {
        const built = this._buildJournalPreviewModel(safeKey);
        return built ? built.model : null;
      }, viewCfg[safeKey] || { baseStyle: 'sand', azimuthDeg: 36, elevationDeg: 28, pad: 1.07 });

      if (!pngUrl) return this.getJournalIllustrationSvg(safeKey, extraClass);

      const stageCls = {
        temple: 'mp-jn-stage-temple',
        dorcas: 'mp-jn-stage-dorcas',
        village_celebration: 'mp-jn-stage-banner',
        fishing: 'mp-jn-stage-fishing',
        farm: 'mp-jn-stage-farm',
        pasture: 'mp-jn-stage-pasture',
        decor_braziers: 'mp-jn-stage-night'
      }[safeKey] || '';

      return `<span class="mp-jn-illus mp-jn-illus-25d ${stageCls} ${extraClass}" aria-hidden="true"><img class="mp-jn-illus-img" src="${pngUrl}" alt="" draggable="false" /></span>`;
    },

    // =========================================================================
    // [마을 일지] 4탭 공유 모달 & 중앙 게시판 모달
    // =========================================================================
    ensureModals() {
      let jModal = document.getElementById('mp-village-journal-modal');
      if (!jModal) {
        jModal = document.createElement('div');
        jModal.id = 'mp-village-journal-modal';
        jModal.style.zIndex = '142';
        jModal.className = 'hidden pointer-events-auto';
        jModal.innerHTML = `
          <div class="mp-jn-shell">
            <div class="mp-jn-topbar">
              <div class="mp-jn-title-wrap">
                <div class="mp-jn-title-row">
                  <span class="mp-jn-title-text">마을 일지 📖</span>
                </div>
                <p class="mp-journal-sub mp-jn-title-sub">방 친구들이 함께 지어가는 우리 성경 마을의 실시간 공동 기록판이에요!</p>
              </div>
              <div class="mp-jn-status-wrap">
                <span id="mp-journal-room-pill" class="mp-jn-pill mp-jn-pill-room">🏠 광릉내 어린이</span>
                <span id="mp-journal-rating-pill" class="mp-jn-pill mp-jn-pill-rate">🌱 새싹 마을 0점</span>
                <span id="mp-journal-prog-pill" class="mp-jn-pill mp-jn-pill-prog">🏆 0 / 11 완공</span>
                <span id="mp-journal-talents-pill" class="mp-jn-pill mp-jn-pill-talents">🪙 0 달란트</span>
                <span id="mp-journal-save-pill" class="mp-jn-pill mp-jn-pill-save">☁️ 자동 저장</span>
              </div>
              <button type="button" onclick="window.MiracleMpVillage.closeJournalModal()"
                      class="mp-jn-close-btn" aria-label="마을 일지 닫기">닫기 ✕</button>
            </div>

            <div class="mp-jn-tabs-row">
              <div id="mp-journal-tabs" class="mp-journal-tabs mp-jn-tabs" role="tablist" aria-label="마을 일지 목차 탭">
                <button type="button" role="tab" data-vtab="coop" onclick="window.MiracleMpVillage.openJournalModal('coop')" class="mp-jn-tab"><span>🤝 오늘의 협동</span></button>
                <button type="button" role="tab" data-vtab="footprints" onclick="window.MiracleMpVillage.openJournalModal('footprints')" class="mp-jn-tab"><span>🏘️ 마을 발자취</span></button>
                <button type="button" role="tab" data-vtab="service" onclick="window.MiracleMpVillage.openJournalModal('service')" class="mp-jn-tab"><span>🎒 나의 섬김</span></button>
                <button type="button" role="tab" data-vtab="news" onclick="window.MiracleMpVillage.openJournalModal('news')" class="mp-jn-tab"><span>💬 실시간 마을 소식</span></button>
              </div>
              <div class="mp-jn-deco-flags" aria-hidden="true">
                <span class="mp-jn-flag mp-jn-flag-orange"></span>
                <span class="mp-jn-flag mp-jn-flag-purple"></span>
              </div>
            </div>

            <div class="mp-jn-book">
              <span class="mp-jn-book-corner mp-jn-corner-tl" aria-hidden="true"></span>
              <span class="mp-jn-book-corner mp-jn-corner-tr" aria-hidden="true"></span>
              <span class="mp-jn-book-corner mp-jn-corner-bl" aria-hidden="true"></span>
              <span class="mp-jn-book-corner mp-jn-corner-br" aria-hidden="true"></span>
              <button id="mp-journal-edge-prev" type="button" onclick="window.MiracleMpVillage.turnJournalPage(-1)"
                      class="mp-jn-edge-btn mp-jn-edge-prev" aria-label="이전 쪽으로 넘기기">‹</button>
              <button id="mp-journal-edge-next" type="button" onclick="window.MiracleMpVillage.turnJournalPage(1)"
                      class="mp-jn-edge-btn mp-jn-edge-next" aria-label="다음 쪽으로 넘기기">›</button>
              <div class="mp-jn-paper-frame">
                <div id="mp-journal-body" class="mp-jn-body text-left"></div>
              </div>
              <div id="mp-journal-fp-overlay"
                   onclick="if(event.target===this && window.MiracleMpVillage) window.MiracleMpVillage.closeFootprintDetail();"
                   class="mp-jn-fp-overlay hidden" role="dialog" aria-modal="true" aria-label="마을 발자취 성경 말씀 상세"></div>
              <div class="mp-jn-pager">
                <button id="mp-journal-prev-btn" type="button" onclick="window.MiracleMpVillage.turnJournalPage(-1)" class="mp-jn-page-btn">◀ 이전 쪽</button>
                <div class="mp-jn-pager-center">
                  <div id="mp-journal-page-dots" class="mp-jn-page-dots" role="tablist" aria-label="쪽 선택"></div>
                  <span id="mp-journal-page-indicator" class="mp-jn-page-ind">📖 1 / 1 쪽</span>
                </div>
                <button id="mp-journal-next-btn" type="button" onclick="window.MiracleMpVillage.turnJournalPage(1)" class="mp-jn-page-btn">다음 쪽 ▶</button>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(jModal);

        // 터치 좌우 스와이프로 페이지 넘김 (말씀 상세 팝오버 열림 시에는 비활성화)
        const bookEl = jModal.querySelector('.mp-jn-book');
        if (bookEl && !bookEl._jnSwipeBound) {
          bookEl._jnSwipeBound = true;
          let sx = 0, sy = 0, tracking = false;
          bookEl.addEventListener('touchstart', (e) => {
            if (this.selectedFootprintId) return;
            if (!e.touches || e.touches.length !== 1) return;
            sx = e.touches[0].clientX;
            sy = e.touches[0].clientY;
            tracking = true;
          }, { passive: true });
          bookEl.addEventListener('touchend', (e) => {
            if (!tracking || this.selectedFootprintId || !e.changedTouches || e.changedTouches.length !== 1) return;
            tracking = false;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              this.turnJournalPage(dx < 0 ? 1 : -1);
            }
          }, { passive: true });
        }
      }

      if (!this._journalLayoutBound && typeof window !== 'undefined') {
        this._journalLayoutBound = true;
        const onResize = () => {
          if (this._journalResizeRaf) cancelAnimationFrame(this._journalResizeRaf);
          this._journalResizeRaf = (typeof requestAnimationFrame === 'function')
            ? requestAnimationFrame(() => {
                this._journalResizeRaf = 0;
                this.updateJournalLayout();
              })
            : 0;
          if (!this._journalResizeRaf) this.updateJournalLayout();
        };
        window.addEventListener('resize', onResize, { passive: true });
        window.addEventListener('orientationchange', onResize, { passive: true });
        if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
          window.visualViewport.addEventListener('resize', onResize, { passive: true });
        }
      }
      if (!this._journalKeyBound && typeof document !== 'undefined') {
        this._journalKeyBound = true;
        document.addEventListener('keydown', (e) => {
          const jm = document.getElementById('mp-village-journal-modal');
          if (!jm || jm.classList.contains('hidden')) return;
          const tag = document.activeElement && document.activeElement.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          if (e.key === 'Escape') {
            e.preventDefault();
            if (this.selectedFootprintId) {
              this.closeFootprintDetail();
              return;
            }
            this.closeJournalModal();
          } else if (!this.selectedFootprintId && e.key === 'ArrowRight') {
            e.preventDefault();
            this.turnJournalPage(1);
          } else if (!this.selectedFootprintId && e.key === 'ArrowLeft') {
            e.preventDefault();
            this.turnJournalPage(-1);
          }
        });
      }

      let bModal = document.getElementById('mp-bulletin-modal');
      if (!bModal) {
        bModal = document.createElement('div');
        bModal.id = 'mp-bulletin-modal';
        bModal.style.zIndex = '143';
        bModal.className = 'hidden pointer-events-auto fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4';
        bModal.innerHTML = `
          <div class="mc-card modal-scroll w-full max-w-xl rounded-3xl p-4 sm:p-5 flex flex-col gap-3 max-h-[88dvh] overflow-hidden">
            <div class="flex items-center justify-between gap-2 border-b-2 border-amber-300 pb-2 shrink-0">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-xl">📌</span>
                  <h2 class="font-jua text-base sm:text-xl text-amber-950 truncate">마을 중앙 게시판</h2>
                  <span id="mp-bulletin-talents-pill" class="px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 font-jua text-[11px]">🪙 0 달란트</span>
                </div>
                <p id="mp-bulletin-sub" class="text-[11px] text-slate-600 mt-0.5 truncate">마을 친구들의 따끈한 소식과 공동 목표 현황판이에요!</p>
              </div>
              <button type="button" onclick="window.MiracleMpVillage.closeBulletinModal()"
                      class="mc-btn px-3 py-1 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-jua text-xs shrink-0">닫기 ✕</button>
            </div>
            <div id="mp-bulletin-body" class="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2 text-left"></div>
            <div class="flex items-center justify-between gap-2 pt-1 shrink-0">
              <span id="mp-bulletin-save-text" class="text-[11px] font-bold text-sky-800">💾 자동 저장됨</span>
              <button type="button" onclick="window.MiracleMpVillage.closeBulletinModal(); window.MiracleMpVillage.openJournalModal('coop');"
                      class="mc-btn px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-jua text-xs sm:text-sm">📖 마을 일지 전체 열기</button>
            </div>
          </div>
        `;
        document.body.appendChild(bModal);
      }

      let oModal = document.getElementById('mp-temple-offer-modal');
      if (!oModal) {
        oModal = document.createElement('div');
        oModal.id = 'mp-temple-offer-modal';
        oModal.style.zIndex = '145';
        oModal.className = 'hidden pointer-events-auto fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4';
        oModal.innerHTML = `
          <div class="mc-card modal-scroll w-full max-w-md rounded-3xl p-4 sm:p-5 flex flex-col gap-3 max-h-[88dvh] overflow-y-auto">
            <div class="flex items-center justify-between gap-2 border-b-2 border-amber-300 pb-2 shrink-0">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-xl">⛪</span>
                <h2 class="font-jua text-base sm:text-lg text-amber-950 truncate">예루살렘 대성전 건축 헌금함</h2>
              </div>
              <button type="button" onclick="window.MiracleMpVillage.closeTempleOfferModal()"
                      class="mc-btn px-3 py-1 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-jua text-xs shrink-0">닫기 ✕</button>
            </div>
            <div id="mp-offer-progress-box" class="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-1.5 text-left"></div>
            <div class="p-3 rounded-2xl bg-white border-2 border-amber-300 space-y-2.5 text-center">
              <div class="text-xs font-bold text-slate-600">원하는 금액 보기를 눌러 이번 헌금액을 올려 보세요!</div>
              <div id="mp-offer-draft-box" class="py-2 px-3 rounded-2xl bg-gradient-to-r from-yellow-100 to-amber-100 border-2 border-amber-400">
                <div id="mp-offer-draft-val" class="font-jua text-2xl text-amber-950">🪙 0 달란트</div>
                <div id="mp-offer-draft-preview" class="text-[11px] font-bold text-emerald-800 mt-0.5">보기를 눌러 금액을 선택해 주세요</div>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <button type="button" data-offer-preset="10" onclick="window.MiracleMpVillage.adjustTempleOfferDraft(10)"
                        class="mc-btn py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 font-jua text-sm">+10 🪙</button>
                <button type="button" data-offer-preset="50" onclick="window.MiracleMpVillage.adjustTempleOfferDraft(50)"
                        class="mc-btn py-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-amber-950 font-jua text-sm">+50 🪙</button>
                <button type="button" data-offer-preset="100" onclick="window.MiracleMpVillage.adjustTempleOfferDraft(100)"
                        class="mc-btn py-2 rounded-xl bg-yellow-300 hover:bg-yellow-200 text-slate-950 font-jua text-sm">+100 🪙</button>
                <button type="button" data-offer-preset="150" onclick="window.MiracleMpVillage.adjustTempleOfferDraft(150)"
                        class="mc-btn py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-jua text-sm">+150 🪙</button>
                <button type="button" data-offer-preset="300" onclick="window.MiracleMpVillage.adjustTempleOfferDraft(300)"
                        class="mc-btn py-2 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 font-jua text-sm">+300 🪙</button>
                <button type="button" data-offer-preset="all" onclick="window.MiracleMpVillage.adjustTempleOfferDraft('all')"
                        class="mc-btn py-2 rounded-xl bg-sky-200 hover:bg-sky-300 text-sky-950 font-jua text-sm">전액 넣기</button>
              </div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" data-offer-preset="-10" onclick="window.MiracleMpVillage.adjustTempleOfferDraft(-10)"
                        class="mc-btn px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-jua text-xs">-10 🪙</button>
                <button type="button" data-offer-preset="reset" onclick="window.MiracleMpVillage.adjustTempleOfferDraft('reset')"
                        class="mc-btn px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 font-jua text-xs">↺ 초기화</button>
              </div>
            </div>
            <button id="mp-offer-confirm-btn" type="button" onclick="window.MiracleMpVillage.confirmTempleOfferDraft()"
                    class="mc-btn w-full py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-jua text-base shadow-xl">
              🙌 0 달란트 헌금하고 성전 쌓기!
            </button>
          </div>
        `;
        document.body.appendChild(oModal);
      }
      let cModal = document.getElementById('mp-craft-shop-modal');
      if (!cModal) {
        cModal = document.createElement('div');
        cModal.id = 'mp-craft-shop-modal';
        cModal.style.zIndex = '145';
        cModal.className = 'hidden pointer-events-auto';
        cModal.innerHTML = `
          <div class="mp-shop-shell" role="dialog" aria-modal="true" aria-label="마을살림 공방">
            <div class="mp-shop-awning" aria-hidden="true"></div>
            <div class="mp-shop-header">
              <div class="mp-shop-brand">
                <div class="mp-shop-brand-icon" aria-hidden="true">🪑</div>
                <div class="min-w-0">
                  <h2 class="mp-shop-title">마을살림 공방</h2>
                  <p class="mp-shop-sub">그림 카드를 눌러 마을 꾸미기 · 잔치집 증축 · 실내 가구를 살펴보고 구입해요!</p>
                </div>
              </div>
              <div class="mp-shop-header-right">
                <div id="mp-craft-shop-summary" class="mp-shop-summary-pills"></div>
                <button type="button" onclick="window.MiracleMpVillage.closeCraftShopModal()"
                        class="mc-btn mp-shop-close-btn" aria-label="마을살림 공방 닫기">닫기 ✕</button>
              </div>
            </div>
            <div id="mp-craft-shop-tabs" class="mp-shop-tabs" role="tablist" aria-label="공방 상품 분류"></div>
            <div class="mp-shop-body">
              <div id="mp-craft-shop-shelf" class="mp-shop-shelf-pane">
                <div id="mp-craft-shop-grid" class="mp-shop-grid"></div>
                <div id="mp-craft-shop-pager" class="mp-shop-pager"></div>
              </div>
              <div id="mp-craft-shop-detail" class="mp-shop-detail-pane"></div>
            </div>
          </div>
        `;
        cModal.addEventListener('click', (e) => {
          if (e.target === cModal) this.closeCraftShopModal();
        });
        document.body.appendChild(cModal);

        const shelfEl = cModal.querySelector('#mp-craft-shop-shelf');
        if (shelfEl && !shelfEl._shopSwipeBound) {
          shelfEl._shopSwipeBound = true;
          let sx = 0, sy = 0, tracking = false;
          shelfEl.addEventListener('touchstart', (e) => {
            if (!e.touches || e.touches.length !== 1) return;
            sx = e.touches[0].clientX;
            sy = e.touches[0].clientY;
            tracking = true;
          }, { passive: true });
          shelfEl.addEventListener('touchend', (e) => {
            if (!tracking || !e.changedTouches || e.changedTouches.length !== 1) return;
            tracking = false;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
              this.turnCraftShopPage(dx < 0 ? 1 : -1);
            }
          }, { passive: true });
        }
      }
      let gModal = document.getElementById('mp-grain-shop-modal');
      if (!gModal) {
        gModal = document.createElement('div');
        gModal.id = 'mp-grain-shop-modal';
        gModal.style.zIndex = '145';
        gModal.className = 'hidden pointer-events-auto';
        gModal.innerHTML = `
          <div class="mp-shop-shell mp-grain-shell" role="dialog" aria-modal="true" aria-label="곡물 가게">
            <div class="mp-shop-awning mp-shop-awning-grain" aria-hidden="true"></div>
            <div class="mp-shop-header">
              <div class="mp-shop-brand">
                <div class="mp-shop-brand-icon" aria-hidden="true">🌾</div>
                <div class="min-w-0">
                  <h2 class="mp-shop-title">곡물 가게</h2>
                  <p class="mp-shop-sub">수확한 황금 밀단을 납품하고, 갈릴리 옥토 밀 씨앗도 바로 구입해요!</p>
                </div>
              </div>
              <div class="mp-shop-header-right">
                <div id="mp-grain-shop-summary" class="mp-shop-summary-pills"></div>
                <button type="button" onclick="window.MiracleMpVillage.closeGrainShopModal()"
                        class="mc-btn mp-shop-close-btn" aria-label="곡물 가게 닫기">닫기 ✕</button>
              </div>
            </div>
            <div id="mp-grain-shop-body" class="mp-grain-body"></div>
          </div>
        `;
        gModal.addEventListener('click', (e) => {
          if (e.target === gModal) this.closeGrainShopModal();
        });
        document.body.appendChild(gModal);
      }

      if (!this._craftShopLayoutBound && typeof window !== 'undefined') {
        this._craftShopLayoutBound = true;
        const onShopResize = () => {
          if (this._craftShopResizeRaf) cancelAnimationFrame(this._craftShopResizeRaf);
          this._craftShopResizeRaf = (typeof requestAnimationFrame === 'function')
            ? requestAnimationFrame(() => {
                this._craftShopResizeRaf = 0;
                this.updateCraftShopLayout();
              })
            : 0;
          if (!this._craftShopResizeRaf) this.updateCraftShopLayout();
        };
        window.addEventListener('resize', onShopResize, { passive: true });
        window.addEventListener('orientationchange', onShopResize, { passive: true });
        if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
          window.visualViewport.addEventListener('resize', onShopResize, { passive: true });
        }
      }
      if (!this._craftShopKeyBound && typeof document !== 'undefined') {
        this._craftShopKeyBound = true;
        document.addEventListener('keydown', (e) => {
          const gm = document.getElementById('mp-grain-shop-modal');
          if (gm && !gm.classList.contains('hidden')) {
            if (e.key === 'Escape') {
              e.preventDefault();
              this.closeGrainShopModal();
            }
            return;
          }
          const cm = document.getElementById('mp-craft-shop-modal');
          if (!cm || cm.classList.contains('hidden')) return;
          const tag = document.activeElement && document.activeElement.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          if (e.key === 'Escape') {
            e.preventDefault();
            this.closeCraftShopModal();
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            this.turnCraftShopPage(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this.turnCraftShopPage(-1);
          }
        });
      }
      let dModal = document.getElementById('mp-dorcas-offer-modal');
      if (!dModal) {
        dModal = document.createElement('div');
        dModal.id = 'mp-dorcas-offer-modal';
        dModal.style.zIndex = '145';
        dModal.className = 'hidden pointer-events-auto fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4';
        dModal.innerHTML = `
          <div class="mc-card modal-scroll w-full max-w-md rounded-3xl p-4 sm:p-5 flex flex-col gap-3 max-h-[88dvh] overflow-y-auto">
            <div class="flex items-center justify-between gap-2 border-b-2 border-pink-300 pb-2 shrink-0">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-xl">💝</span>
                <h2 class="font-jua text-base sm:text-lg text-pink-950 truncate">여리고 여관 · 도르가 사랑 헌금함</h2>
              </div>
              <button type="button" onclick="window.MiracleMpVillage.closeDorcasOfferModal()"
                      class="mc-btn px-3 py-1 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-jua text-xs shrink-0">닫기 ✕</button>
            </div>
            <div id="mp-dorcas-progress-box" class="p-3 rounded-2xl bg-pink-50 border-2 border-pink-300 space-y-1.5 text-left"></div>
            <div class="p-3 rounded-2xl bg-white border-2 border-pink-300 space-y-2.5 text-center">
              <div class="text-xs font-bold text-slate-600">다친 이웃을 돕기 위해 헌금할 금액을 선택해 주세요!</div>
              <div id="mp-dorcas-draft-box" class="py-2 px-3 rounded-2xl bg-gradient-to-r from-pink-100 to-rose-100 border-2 border-pink-400">
                <div id="mp-dorcas-draft-val" class="font-jua text-2xl text-pink-950">🪙 0 달란트</div>
                <div id="mp-dorcas-draft-preview" class="text-[11px] font-bold text-rose-800 mt-0.5">보기를 눌러 금액을 선택해 주세요</div>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <button type="button" data-dorcas-preset="10" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft(10)"
                        class="mc-btn py-2 rounded-xl bg-pink-200 hover:bg-pink-300 text-pink-950 font-jua text-sm">+10 🪙</button>
                <button type="button" data-dorcas-preset="50" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft(50)"
                        class="mc-btn py-2 rounded-xl bg-pink-300 hover:bg-pink-200 text-pink-950 font-jua text-sm">+50 🪙</button>
                <button type="button" data-dorcas-preset="100" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft(100)"
                        class="mc-btn py-2 rounded-xl bg-rose-300 hover:bg-rose-200 text-slate-950 font-jua text-sm">+100 🪙</button>
                <button type="button" data-dorcas-preset="150" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft(150)"
                        class="mc-btn py-2 rounded-xl bg-rose-400 hover:bg-rose-300 text-slate-950 font-jua text-sm">+150 🪙</button>
                <button type="button" data-dorcas-preset="300" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft(300)"
                        class="mc-btn py-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-jua text-sm">+300 🪙</button>
                <button type="button" data-dorcas-preset="all" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft('all')"
                        class="mc-btn py-2 rounded-xl bg-sky-200 hover:bg-sky-300 text-sky-950 font-jua text-sm">전액 넣기</button>
              </div>
              <div class="flex items-center justify-center gap-2">
                <button type="button" data-dorcas-preset="-10" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft(-10)"
                        class="mc-btn px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-jua text-xs">-10 🪙</button>
                <button type="button" data-dorcas-preset="reset" onclick="window.MiracleMpVillage.adjustDorcasOfferDraft('reset')"
                        class="mc-btn px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 font-jua text-xs">↺ 초기화</button>
              </div>
            </div>
            <button id="mp-dorcas-confirm-btn" type="button" onclick="window.MiracleMpVillage.confirmDorcasOfferDraft()"
                    class="mc-btn w-full py-3 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-jua text-base shadow-xl">
              💝 0 달란트 도르가 헌금하기!
            </button>
          </div>
        `;
        document.body.appendChild(dModal);
      }
      return { jModal, bModal, oModal, dModal, cModal, gModal };
    },

    updateJournalLayout(opts = {}) {
      const jModal = document.getElementById('mp-village-journal-modal');
      if (!jModal) return;
      const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1024;
      const vh = (typeof window !== 'undefined')
        ? ((window.visualViewport && window.visualViewport.height) || window.innerHeight || 720)
        : 720;
      const isSingle = (vw < 700 && vh > vw) || vw < 540;
      const isMobileLand = !isSingle && vh <= 480;
      const isCompact = (vh <= 560 || vw <= 860);
      const isUltraCompact = (vh <= 420);
      const isLarge = !isSingle && vw >= 1120 && vh >= 660;
      const isXl = !isSingle && vw >= 1420 && vh >= 820;
      const jnScale = isSingle
        ? Math.max(0.84, Math.min(1.02, vw / 410))
        : (isMobileLand
          ? Math.max(0.66, Math.min(0.86, Math.min(vw / 1060, vh / 500)))
          : Math.max(0.70, Math.min(1.28, Math.min(vw / 1040, vh / 640))));

      const prevSingle = Boolean(this._journalSinglePage);
      const prevMobileLand = Boolean(this._journalMobileLand);
      this._journalSinglePage = isSingle;
      this._journalMobileLand = isMobileLand;

      jModal.style.setProperty('--jn-s', jnScale.toFixed(3));
      jModal.classList.toggle('mp-jn-single', isSingle);
      jModal.classList.toggle('mp-jn-mobile-land', isMobileLand);
      jModal.classList.toggle('mp-jn-compact', isCompact);
      jModal.classList.toggle('mp-jn-ultra-compact', isUltraCompact);
      jModal.classList.toggle('mp-jn-large', isLarge);
      jModal.classList.toggle('mp-jn-xl', isXl);

      const layoutSig = `${isSingle ? 1 : 0}:${isMobileLand ? 1 : 0}:${isUltraCompact ? 1 : 0}:${Math.round(vw / 24)}:${Math.round(vh / 16)}`;
      const sigChanged = (layoutSig !== this._lastJournalLayoutSig);
      this._lastJournalLayoutSig = layoutSig;

      const bodyEl = document.getElementById('mp-journal-body');
      let boxChanged = false;
      if (bodyEl && bodyEl.clientWidth > 0 && bodyEl.clientHeight > 0 && this._lastMeasuredBodyBox) {
        boxChanged = (Math.abs(bodyEl.clientWidth - this._lastMeasuredBodyBox.w) >= 12 ||
                      Math.abs(bodyEl.clientHeight - this._lastMeasuredBodyBox.h) >= 10);
      }

      if (!opts.skipRender && !jModal.classList.contains('hidden') && (prevSingle !== isSingle || prevMobileLand !== isMobileLand || sigChanged || boxChanged)) {
        this.renderJournalContent();
      }
    },

    _getJournalPageMetrics(jModal, bodyEl, isSingle, isMobileLand) {
      const scrollEl = bodyEl ? bodyEl.querySelector('.mp-jn-page-scroll') : null;
      if (scrollEl && scrollEl.clientWidth >= 140 && scrollEl.clientHeight >= 90) {
        return { pageW: scrollEl.clientWidth, pageH: scrollEl.clientHeight };
      }
      const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1024;
      const vh = (typeof window !== 'undefined')
        ? ((window.visualViewport && window.visualViewport.height) || window.innerHeight || 720)
        : 720;
      const bw = (bodyEl && bodyEl.clientWidth >= 200) ? bodyEl.clientWidth : Math.max(280, vw - (isMobileLand ? 42 : 76));
      const bh = (bodyEl && bodyEl.clientHeight >= 120) ? bodyEl.clientHeight : Math.max(180, vh - (isMobileLand ? 112 : 168));
      const padX = isMobileLand ? 32 : (isSingle ? 32 : 44);
      const chromeY = isMobileLand ? 34 : (isSingle ? 58 : 66);
      return {
        pageW: Math.max(180, (isSingle ? bw : Math.floor(bw / 2)) - padX),
        pageH: Math.max(140, bh - chromeY)
      };
    },

    _ensureJournalMeasureScroll(jModal, pageW) {
      let host = document.getElementById('mp-journal-measure-host');
      if (!host) {
        host = document.createElement('div');
        host.id = 'mp-journal-measure-host';
        host.className = 'mp-jn-measure-host';
        host.setAttribute('aria-hidden', 'true');
        host.innerHTML = '<div class="mp-jn-page-scroll"></div>';
        jModal.appendChild(host);
      }
      host.style.width = `${Math.max(160, Math.floor(pageW))}px`;
      return host.querySelector('.mp-jn-page-scroll');
    },

    _paginateJournalUnits(units, jModal, pageW, pageH) {
      const measureEl = this._ensureJournalMeasureScroll(jModal, pageW);
      const maxH = Math.max(120, Math.floor(pageH) - 4);
      const fitsHtml = (html) => {
        if (!measureEl) return true;
        measureEl.innerHTML = html;
        return Math.ceil(measureEl.scrollHeight) <= maxH;
      };

      const rawPages = [];
      let curPage = null;
      const flushCur = () => {
        if (curPage && curPage.parts.length > 0) {
          rawPages.push({
            title: curPage.title,
            sub: curPage.sub || '',
            html: curPage.parts.join('')
          });
        }
        curPage = null;
      };

      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u) continue;
        if (u.kind === 'block') {
          if (curPage && u.combineWithPrev !== false && fitsHtml(curPage.parts.join('') + u.html)) {
            curPage.parts.push(u.html);
            if (u.shortTitle && curPage.title.indexOf(u.shortTitle) === -1) {
              curPage.title = `${curPage.title} · ${u.shortTitle}`;
            }
          } else {
            flushCur();
            curPage = {
              title: u.title,
              sub: u.sub || '',
              parts: [u.html]
            };
          }
        } else if (u.kind === 'collection') {
          flushCur();
          const items = Array.isArray(u.items) ? u.items : [];
          if (items.length === 0) {
            rawPages.push({
              title: u.title,
              sub: u.sub || '',
              html: u.emptyHtml || ''
            });
            continue;
          }
          const chunks = [];
          let chunk = [];
          for (let j = 0; j < items.length; j++) {
            const candidateChunk = chunk.concat([items[j]]);
            const candidateHtml = u.renderChunk(candidateChunk, false, chunks.length);
            if (chunk.length === 0 || fitsHtml(candidateHtml)) {
              chunk = candidateChunk;
            } else {
              chunks.push(chunk);
              chunk = [items[j]];
            }
          }
          if (chunk.length > 0) chunks.push(chunk);

          let trailingHtml = '';
          let attachFooterToLast = false;
          if (u.footerHtml) {
            const lastIdx = chunks.length - 1;
            const lastWithFooter = u.renderChunk(chunks[lastIdx], true, lastIdx);
            if (fitsHtml(lastWithFooter)) {
              attachFooterToLast = true;
            } else {
              trailingHtml = u.footerHtml;
            }
          }

          for (let ci = 0; ci < chunks.length; ci++) {
            const isLastChunk = (ci === chunks.length - 1);
            const html = u.renderChunk(chunks[ci], isLastChunk && attachFooterToLast, ci);
            rawPages.push({
              title: chunks.length > 1 ? `${u.title} (${ci + 1}/${chunks.length})` : u.title,
              sub: typeof u.getSub === 'function' ? u.getSub(ci, chunks.length) : (u.sub || ''),
              html
            });
          }
          if (trailingHtml) {
            rawPages.push({
              title: u.footerTitle || u.title,
              sub: u.sub || '',
              html: trailingHtml
            });
          }
        }
      }
      flushCur();
      if (measureEl) measureEl.innerHTML = '';
      return rawPages;
    },

    getJournalPageCount() {
      const tab = this.currentJournalTab || 'coop';
      if (this._journalViewCountByTab && typeof this._journalViewCountByTab[tab] === 'number' && this._journalViewCountByTab[tab] >= 1) {
        return this._journalViewCountByTab[tab];
      }
      const isSingle = Boolean(this._journalSinglePage);
      let logicalPages = 2;
      if (tab === 'coop') logicalPages = 4;
      else if (tab === 'news') logicalPages = Math.max(2, Math.ceil(((this.news && this.news.length) || 0) / 6));
      if (!isSingle && (logicalPages % 2 !== 0)) logicalPages += 1;
      return isSingle ? logicalPages : Math.max(1, Math.ceil(logicalPages / 2));
    },

    setJournalPage(viewIdx) {
      const tab = this.currentJournalTab || 'coop';
      if (!this.journalPageByTab || typeof this.journalPageByTab !== 'object') {
        this.journalPageByTab = { coop: 0, footprints: 0, service: 0, news: 0 };
      }
      this.closeFootprintDetail({ silent: true });
      const totalViews = this.getJournalPageCount();
      const clampedView = Math.max(0, Math.min(totalViews - 1, Math.floor(Number(viewIdx) || 0)));
      const prevLogical = Math.max(0, Number(this.journalPageByTab[tab]) || 0);
      const nextLogical = this._journalSinglePage ? clampedView : clampedView * 2;
      this.journalPageByTab[tab] = nextLogical;
      this._journalFlipDir = nextLogical > prevLogical ? 'next' : (nextLogical < prevLogical ? 'prev' : '');
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderJournalContent();
      this._journalFlipDir = '';
    },

    turnJournalPage(delta) {
      const tab = this.currentJournalTab || 'coop';
      const rawLogical = Math.max(0, Number((this.journalPageByTab && this.journalPageByTab[tab]) || 0));
      const curView = this._journalSinglePage ? rawLogical : Math.floor(rawLogical / 2);
      const totalViews = this.getJournalPageCount();
      const targetView = curView + (Number(delta) || 0);
      if (targetView < 0 || targetView >= totalViews) return;
      this.setJournalPage(targetView);
    },

    openJournalModal(tabKey) {
      const mapped = (tabKey === 'all' || !tabKey) ? (this.currentJournalTab || 'coop') : tabKey;
      const nextTab = ['coop', 'footprints', 'service', 'news'].includes(mapped) ? mapped : 'coop';
      const tabChanged = (nextTab !== this.currentJournalTab);
      if (tabChanged) this.closeFootprintDetail({ silent: true });
      this.currentJournalTab = nextTab;
      if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
      const { jModal } = this.ensureModals();
      if (!jModal) return;
      if (typeof playSfx === 'function') playSfx('switch');
      jModal.classList.remove('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
      this.updateJournalLayout({ skipRender: true });
      if (tabChanged) this._journalFlipDir = 'next';
      this.renderJournalContent();
      this._journalFlipDir = '';
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => this.updateJournalLayout());
      }
    },

    closeJournalModal() {
      this.closeFootprintDetail({ silent: true });
      const jModal = document.getElementById('mp-village-journal-modal');
      if (jModal) jModal.classList.add('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    },

    openBulletinModal() {
      if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
      const { bModal } = this.ensureModals();
      if (!bModal) return;
      if (typeof playSfx === 'function') playSfx('switch');
      bModal.classList.remove('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
      this.renderBulletinContent();
    },

    closeBulletinModal() {
      const bModal = document.getElementById('mp-bulletin-modal');
      if (bModal) bModal.classList.add('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    },

    openTempleOfferModal() {
      if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
      const { oModal } = this.ensureModals();
      if (!oModal) return;
      this.templeOfferDraft = 0;
      if (typeof playSfx === 'function') playSfx('switch');
      oModal.classList.remove('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
      this.renderTempleOfferModal();
    },

    closeTempleOfferModal() {
      const oModal = document.getElementById('mp-temple-offer-modal');
      if (oModal) oModal.classList.add('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    },

    openDorcasOfferModal() {
      if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
      const { dModal } = this.ensureModals();
      if (!dModal) return;
      this.dorcasOfferDraft = 0;
      if (typeof playSfx === 'function') playSfx('switch');
      dModal.classList.remove('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
      this.renderDorcasOfferModal();
    },

    closeDorcasOfferModal() {
      const dModal = document.getElementById('mp-dorcas-offer-modal');
      if (dModal) dModal.classList.add('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    },

    _normalizeCraftShopTab(tabKey) {
      if (tabKey === 'village') return 'flowers';
      const cats = this.getCraftShopCategories();
      if (tabKey && cats.some(c => c.id === tabKey)) return tabKey;
      return cats.some(c => c.id === this.currentCraftShopTab) ? this.currentCraftShopTab : 'flowers';
    },

    _getCraftShopItems(tabId) {
      const cat = this.getCraftShopCategories().find(c => c.id === tabId) || this.getCraftShopCategories()[0];
      const did = cat.decorId;
      const d = DECORATIONS[did];
      const prog = this.getDecorProgress(did);
      const reqDone = !d || !d.reqBuild || this.getBuildProgress(d.reqBuild).completed;
      const steps = (d && Array.isArray(d.steps)) ? d.steps : [];
      const items = steps.map((st, idx) => {
        const meta = this.getCraftShopItemMeta(did, idx);
        const isDone = idx < prog.count;
        const isNext = reqDone && idx === prog.count;
        return {
          idx,
          decorId: did,
          kind: 'step',
          cost: Number(st.cost) || 0,
          isDone,
          isNext,
          reqDone,
          shortLabel: meta.shortLabel,
          fullLabel: meta.fullLabel,
          placeTag: meta.placeTag,
          detailDesc: meta.detailDesc
        };
      });
      if (did === 'decor_feast_courtyard') {
        const meta = this.getCraftShopItemMeta(did, 8);
        items.push({
          idx: 8,
          decorId: did,
          kind: 'feast_invite',
          cost: FEAST_INVITE_COST,
          isDone: false,
          isNext: reqDone && prog.completed,
          reqDone: reqDone && prog.completed,
          shortLabel: meta.shortLabel,
          fullLabel: meta.fullLabel,
          placeTag: meta.placeTag,
          detailDesc: meta.detailDesc
        });
      }
      return { cat, decor: d, prog, reqDone, items };
    },

    _getDefaultCraftSelection(tabId) {
      const { prog, reqDone, items } = this._getCraftShopItems(tabId);
      if (tabId === 'feast' && reqDone && prog.completed && items.length > 8) return 8;
      if (reqDone && !prog.completed) return Math.min(prog.count, Math.max(0, items.length - 1));
      return 0;
    },

    updateCraftShopLayout(opts = {}) {
      const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1024;
      const vh = (typeof window !== 'undefined')
        ? ((window.visualViewport && window.visualViewport.height) || window.innerHeight || 720)
        : 720;
      const isPort = (vw < 640 && vh >= vw) || vw < 520;
      const isLand = !isPort && (vh < 520 || vw < 860);
      const isUltra = isLand && vh <= 405;
      const mode = isPort ? 'mobile-port' : (isLand ? 'mobile-land' : 'desktop');
      const perPage = (mode === 'desktop') ? 6 : 4;

      const changed = (this._craftShopLayoutMode !== mode || this._craftShopPerPage !== perPage);
      this._craftShopLayoutMode = mode;
      this._craftShopPerPage = perPage;

      ['mp-craft-shop-modal', 'mp-grain-shop-modal'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle('mp-shop-desktop', mode === 'desktop');
        el.classList.toggle('mp-shop-mobile-land', mode === 'mobile-land');
        el.classList.toggle('mp-shop-mobile-port', mode === 'mobile-port');
        el.classList.toggle('mp-shop-ultra-compact', isUltra);
      });

      if (!opts.skipRender) {
        const cModal = document.getElementById('mp-craft-shop-modal');
        if (cModal && !cModal.classList.contains('hidden') && changed) {
          const { items } = this._getCraftShopItems(this._normalizeCraftShopTab(this.currentCraftShopTab));
          const sel = Math.max(0, Math.min(items.length - 1, Number(this.craftShopSelectedIdx) || 0));
          this.craftShopSelectedIdx = sel;
          this.craftShopPage = Math.floor(sel / perPage);
          this.renderCraftShopModal();
        }
        const gModal = document.getElementById('mp-grain-shop-modal');
        if (gModal && !gModal.classList.contains('hidden') && changed) {
          this.renderGrainShopModal();
        }
      }
      return { mode, perPage, isUltra };
    },

    openCraftShopModal(tabKey) {
      if (tabKey === 'seeds') {
        this.openGrainShopModal();
        return;
      }
      const mapped = this._normalizeCraftShopTab(tabKey);
      this.currentCraftShopTab = mapped;
      if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
      const { cModal } = this.ensureModals();
      if (!cModal) return;
      const { perPage } = this.updateCraftShopLayout({ skipRender: true });
      const defIdx = this._getDefaultCraftSelection(mapped);
      this.craftShopSelectedIdx = defIdx;
      this.craftShopPage = Math.floor(defIdx / perPage);
      if (typeof playSfx === 'function') playSfx('switch');
      cModal.classList.remove('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
      this.renderCraftShopModal();
    },

    closeCraftShopModal() {
      const cModal = document.getElementById('mp-craft-shop-modal');
      if (cModal) cModal.classList.add('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    },

    selectCraftShopTab(tabId) {
      const mapped = this._normalizeCraftShopTab(tabId);
      this.currentCraftShopTab = mapped;
      const { perPage } = this.updateCraftShopLayout({ skipRender: true });
      const defIdx = this._getDefaultCraftSelection(mapped);
      this.craftShopSelectedIdx = defIdx;
      this.craftShopPage = Math.floor(defIdx / perPage);
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderCraftShopModal();
    },

    selectCraftShopItem(itemIdx) {
      const tabId = this._normalizeCraftShopTab(this.currentCraftShopTab);
      const { items } = this._getCraftShopItems(tabId);
      const idx = Math.max(0, Math.min(items.length - 1, Number(itemIdx) || 0));
      this.craftShopSelectedIdx = idx;
      const perPage = Math.max(1, Number(this._craftShopPerPage) || 6);
      this.craftShopPage = Math.floor(idx / perPage);
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderCraftShopModal();
    },

    turnCraftShopPage(delta) {
      const tabId = this._normalizeCraftShopTab(this.currentCraftShopTab);
      const { items } = this._getCraftShopItems(tabId);
      const perPage = Math.max(1, Number(this._craftShopPerPage) || 6);
      const totalPages = Math.max(1, Math.ceil(items.length / perPage));
      const next = Math.max(0, Math.min(totalPages - 1, (Number(this.craftShopPage) || 0) + Number(delta || 0)));
      if (next === (Number(this.craftShopPage) || 0)) return;
      this.craftShopPage = next;
      const start = next * perPage;
      const end = Math.min(items.length, start + perPage);
      if (this.craftShopSelectedIdx < start || this.craftShopSelectedIdx >= end) {
        this.craftShopSelectedIdx = start;
      }
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderCraftShopModal();
    },

    buyCraftShopSelected(decorId) {
      const res = this.purchaseDecoration(decorId);
      if (res && res.ok) {
        const tabId = this._normalizeCraftShopTab(this.currentCraftShopTab);
        const { prog, items } = this._getCraftShopItems(tabId);
        const perPage = Math.max(1, Number(this._craftShopPerPage) || 6);
        let nextSel = prog.completed ? Math.max(0, items.length - 1) : Math.min(prog.count, items.length - 1);
        if (decorId === 'decor_feast_courtyard' && prog.completed && items.length > 8) nextSel = 8;
        this.craftShopSelectedIdx = nextSel;
        this.craftShopPage = Math.floor(nextSel / perPage);
        this.renderCraftShopModal();
      }
    },

    renderCraftShopModal() {
      const cModal = document.getElementById('mp-craft-shop-modal');
      if (!cModal) return;
      const econ = this.getEconomySummary();
      const { perPage } = this.updateCraftShopLayout({ skipRender: true });
      const tab = this._normalizeCraftShopTab(this.currentCraftShopTab);
      this.currentCraftShopTab = tab;

      const sumEl = document.getElementById('mp-craft-shop-summary');
      if (sumEl) {
        const rockDone = this.getBuildProgress('rock_house').completed;
        sumEl.innerHTML = `
          <span class="mp-shop-pill mp-shop-pill-gold">🪙 ${econ.availableTalents.toLocaleString()} 달란트</span>
          <span class="mp-shop-pill mp-shop-pill-rock ${rockDone ? 'mp-shop-pill-ok' : 'mp-shop-pill-lock'}">
            ${rockDone ? '🏠 반석 집 완공' : '🔒 반석 집 필요'}
          </span>
        `;
      }

      const tabsEl = document.getElementById('mp-craft-shop-tabs');
      if (tabsEl) {
        const cats = this.getCraftShopCategories();
        tabsEl.innerHTML = cats.map(c => {
          const prog = this.getDecorProgress(c.decorId);
          const d = DECORATIONS[c.decorId];
          const reqDone = !d || !d.reqBuild || this.getBuildProgress(d.reqBuild).completed;
          const isAct = c.id === tab;
          const badgeTxt = !reqDone ? '🔒' : (prog.completed ? '✓' : `${prog.count}/${prog.maxSteps}`);
          const badgeCls = !reqDone ? 'is-lock' : (prog.completed ? 'is-done' : '');
          return `
            <button type="button" role="tab" aria-selected="${isAct ? 'true' : 'false'}"
                    data-ctab="${c.id}" onclick="window.MiracleMpVillage.selectCraftShopTab('${c.id}')"
                    class="mp-shop-tab ${isAct ? 'is-active' : ''}">
              <span class="mp-shop-tab-full">${c.icon} ${c.fullLabel}</span>
              <span class="mp-shop-tab-short">${c.icon} ${c.shortLabel}</span>
              <span class="mp-shop-tab-badge ${badgeCls}">${badgeTxt}</span>
            </button>
          `;
        }).join('');
      }

      const { cat, decor, prog, reqDone, items } = this._getCraftShopItems(tab);
      const totalPages = Math.max(1, Math.ceil(items.length / perPage));
      const curPage = Math.max(0, Math.min(totalPages - 1, Number(this.craftShopPage) || 0));
      this.craftShopPage = curPage;
      const selIdx = Math.max(0, Math.min(items.length - 1, Number(this.craftShopSelectedIdx) || 0));
      this.craftShopSelectedIdx = selIdx;

      const startIdx = curPage * perPage;
      const pageItems = items.slice(startIdx, startIdx + perPage);
      const gridEl = document.getElementById('mp-craft-shop-grid');
      if (gridEl) {
        gridEl.innerHTML = pageItems.map(it => {
          const stateCls = it.isDone ? 'is-done' : (it.isNext ? 'is-buyable' : 'is-locked');
          const selCls = (it.idx === selIdx) ? 'is-selected' : '';
          let tagTxt = `🪙 ${it.cost}`;
          if (it.kind === 'feast_invite') tagTxt = it.reqDone ? `🪙 ${it.cost}` : '🔒 잠김';
          else if (it.isDone) tagTxt = '✅ 완료';
          else if (!it.reqDone) tagTxt = '🔒 잠김';
          else if (it.isNext) tagTxt = `🪙 ${it.cost}`;
          return `
            <button type="button" data-shop-item-idx="${it.idx}"
                    onclick="window.MiracleMpVillage.selectCraftShopItem(${it.idx})"
                    class="mp-shop-card ${stateCls} ${selCls}">
              <div class="mp-shop-card-top">
                <span class="mp-shop-card-step">${it.kind === 'feast_invite' ? '🎊' : `${it.idx + 1}단계`}</span>
                <span class="mp-shop-card-tag ${stateCls}">${tagTxt}</span>
              </div>
              <div class="mp-shop-card-art">${this.getShopItemArtHtml(it.decorId, it.kind === 'feast_invite' ? 'feast_invite' : it.idx)}</div>
              <div class="mp-shop-card-name">${it.shortLabel}</div>
            </button>
          `;
        }).join('');
      }

      const pagerEl = document.getElementById('mp-craft-shop-pager');
      if (pagerEl) {
        const dots = Array.from({ length: totalPages }, (_, pi) => `
          <button type="button" onclick="window.MiracleMpVillage.turnCraftShopPage(${pi - curPage})"
                  aria-label="${pi + 1}쪽 보기" class="mp-shop-dot ${pi === curPage ? 'is-active' : ''}"></button>
        `).join('');
        pagerEl.innerHTML = `
          <button type="button" onclick="window.MiracleMpVillage.turnCraftShopPage(-1)"
                  ${curPage <= 0 ? 'disabled' : ''} class="mp-shop-page-btn">◀ 이전</button>
          <div class="mp-shop-page-center">
            ${totalPages > 1 ? `<div class="mp-shop-page-dots">${dots}</div>` : ''}
            <span class="mp-shop-page-ind">${curPage + 1} / ${totalPages} 쪽</span>
          </div>
          <button type="button" onclick="window.MiracleMpVillage.turnCraftShopPage(1)"
                  ${curPage >= totalPages - 1 ? 'disabled' : ''} class="mp-shop-page-btn">다음 ▶</button>
        `;
      }

      const detailEl = document.getElementById('mp-craft-shop-detail');
      if (detailEl && items[selIdx]) {
        const item = items[selIdx];
        const stateCls = item.isDone ? 'is-done' : (item.isNext ? 'is-buyable' : 'is-locked');
        let statusText = '';
        let actionHtml = '';
        let extraDesc = item.detailDesc;

        if (item.kind === 'feast_invite') {
          const fp = this.feastParty || {};
          const invCnt = Number(fp.inviteCount) || 0;
          const partyOn = this.isFeastPartyActiveNow();
          const canInvite = reqDone && prog.completed && econ.availableTalents >= FEAST_INVITE_COST;
          statusText = !prog.completed
            ? '🔒 잔치집 8단계 완공 후 열림'
            : `🎊 개최 가능 (누적 ${invCnt}회)`;
          if (!prog.completed) {
            extraDesc = '잔치집 앞마당 증축 8단계를 모두 완성하면 동네 이웃들을 잔치에 초청할 수 있어요!';
            actionHtml = `<button type="button" onclick="window.MiracleMpVillage.selectCraftShopItem(${Math.min(prog.count, 7)})" class="mc-btn mp-shop-buy-btn bg-amber-300 hover:bg-amber-200 text-slate-950">👉 ${prog.count + 1}단계 보러 가기</button>`;
          } else {
            extraDesc = partyOn
              ? '지금 마당에서 이웃들이 함께 기뻐하고 있어요! 추가 초청으로 더 많은 이웃을 부를 수 있어요.'
              : '준비 완료! 🪙20 달란트로 동네 이웃들을 잔치집 앞마당에 초청해 보세요! (15분간 함께 교제)';
            actionHtml = `<button type="button" data-feast-invite="1" onclick="window.MiracleMpVillage.inviteFeastNeighbors()" class="mc-btn mp-shop-buy-btn ${canInvite ? 'bg-rose-400 hover:bg-rose-300 text-slate-950' : 'bg-slate-200 text-slate-500'}">🪙 ${FEAST_INVITE_COST} · ${partyOn ? '이웃 추가 초청' : '이웃 초청하기'}</button>`;
          }
        } else if (!reqDone) {
          const rName = (decor && decor.reqBuild && PROJECTS[decor.reqBuild] && PROJECTS[decor.reqBuild].name) || '반석 위의 집';
          statusText = `🔒 ${rName} 완공 필요`;
          actionHtml = `<button type="button" onclick="window.MiracleMpVillage.locateBuilding('${(decor && decor.reqBuild) || 'rock_house'}')" class="mc-btn mp-shop-buy-btn bg-rose-200 hover:bg-rose-100 text-rose-950">🔒 ${rName} 먼저 짓기</button>`;
        } else if (item.isDone) {
          statusText = `✅ ${item.idx + 1}단계 설치 완료`;
          if (!prog.completed) {
            actionHtml = `<button type="button" onclick="window.MiracleMpVillage.selectCraftShopItem(${prog.count})" class="mc-btn mp-shop-buy-btn bg-amber-300 hover:bg-amber-200 text-slate-950">👉 다음 ${prog.count + 1}단계 보기</button>`;
          } else {
            actionHtml = `<button type="button" disabled class="mc-btn mp-shop-buy-btn bg-emerald-200 text-emerald-950">✨ 모두 설치 완료!</button>`;
          }
        } else if (item.isNext) {
          const canBuy = econ.availableTalents >= item.cost;
          statusText = canBuy ? `🛒 지금 구입 가능 (${item.idx + 1}단계)` : `🪙 ${item.cost - econ.availableTalents} 달란트 부족`;
          actionHtml = `<button type="button" data-craft-buy="${item.decorId}" onclick="window.MiracleMpVillage.buyCraftShopSelected('${item.decorId}')" class="mc-btn mp-shop-buy-btn ${canBuy ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950' : 'bg-slate-200 text-slate-500'}">🪙 ${item.cost} · 구입하기</button>`;
        } else {
          statusText = `⬜ ${prog.count + 1}단계 설치 후 열림`;
          actionHtml = `<button type="button" onclick="window.MiracleMpVillage.selectCraftShopItem(${prog.count})" class="mc-btn mp-shop-buy-btn bg-amber-300 hover:bg-amber-200 text-slate-950">👉 지금 살 수 있는 ${prog.count + 1}단계 보기</button>`;
        }

        detailEl.innerHTML = `
          <div class="mp-shop-detail-top">
            <span class="mp-shop-detail-status ${stateCls}">${statusText}</span>
            <span class="mp-shop-detail-place">${item.placeTag}</span>
          </div>
          <div class="mp-shop-detail-art">${this.getShopItemArtHtml(item.decorId, item.kind === 'feast_invite' ? 'feast_invite' : item.idx)}</div>
          <div class="mp-shop-detail-info">
            <div class="mp-shop-detail-title">${item.fullLabel}</div>
            <p class="mp-shop-detail-desc">${extraDesc}</p>
          </div>
          <div class="mp-shop-detail-prog">
            <div class="mp-shop-detail-prog-row">
              <span>${cat.icon} ${cat.fullLabel} 진행도</span>
              <span>${prog.count}/${prog.maxSteps} (${prog.pct}%)</span>
            </div>
            <div class="mp-shop-detail-bar">
              <div class="${prog.completed ? 'bg-emerald-500' : 'bg-amber-400'}" style="width:${prog.pct}%"></div>
            </div>
          </div>
          <div class="mp-shop-detail-actions">
            <button type="button" data-locate-target="${item.decorId}" onclick="window.MiracleMpVillage.locateBuilding('${item.decorId}')"
                    class="mc-btn mp-shop-locate-btn">🔭 위치</button>
            ${actionHtml}
          </div>
        `;
      }
    },

    openGrainShopModal() {
      if (typeof setHudMenuOpen === 'function') setHudMenuOpen(false);
      const { gModal } = this.ensureModals();
      if (!gModal) return;
      this.updateCraftShopLayout({ skipRender: true });
      if (typeof playSfx === 'function') playSfx('switch');
      gModal.classList.remove('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
      this.renderGrainShopModal();
    },

    closeGrainShopModal() {
      const gModal = document.getElementById('mp-grain-shop-modal');
      if (gModal) gModal.classList.add('hidden');
      if (typeof window.syncOverlayModalBodyClass === 'function') window.syncOverlayModalBodyClass();
    },

    deliverWheatFromGrainShop() {
      const res = this.deliverGoodsToShop('shop_grain');
      if (res && res.ok) {
        if (window.MiracleMultiplayer) {
          if (typeof window.MiracleMultiplayer.spawnHitParticles === 'function' && PROJECTS.shop_grain) {
            const p = PROJECTS.shop_grain.pos;
            const py = (typeof getMiracleOpenWorldGroundHeight === 'function') ? getMiracleOpenWorldGroundHeight(p.x, p.z) : 0.25;
            window.MiracleMultiplayer.spawnHitParticles(p.x, py + 1.0, p.z, '#34d399');
          }
          if (typeof window.MiracleMultiplayer.syncHUD === 'function') window.MiracleMultiplayer.syncHUD();
          if (typeof window.MiracleMultiplayer.updateHarvestButtonUI === 'function') window.MiracleMultiplayer.updateHarvestButtonUI();
        }
        this.renderGrainShopModal();
      }
    },

    renderGrainShopModal() {
      const gModal = document.getElementById('mp-grain-shop-modal');
      if (!gModal) return;
      this.updateCraftShopLayout({ skipRender: true });
      const econ = this.getEconomySummary();
      const sumEl = document.getElementById('mp-grain-shop-summary');
      if (sumEl) {
        sumEl.innerHTML = `<span class="mp-shop-pill mp-shop-pill-gold">🪙 ${econ.availableTalents.toLocaleString()} 달란트</span>`;
      }

      const bodyEl = document.getElementById('mp-grain-shop-body');
      if (!bodyEl) return;
      const farmUnlocked = this.isActivityUnlocked('farm');
      const curWheat = this.bag.wheat || 0;
      const maxWheat = GOODS_META.wheat.maxCarry;
      const unitPrice = this.getGoodUnitPrice('wheat');
      const shopStock = (econ.stockByShop && econ.stockByShop.shop_grain) || 0;
      const curSeed = this.bag.seed || 0;
      const space = Math.max(0, this.maxCarrySeed - curSeed);
      const canBuyOne = farmUnlocked && space >= 1 && econ.availableTalents >= SEED_UNIT_COST;
      const canBuyBundle = farmUnlocked && space >= 1 && econ.availableTalents >= SEED_BUNDLE_COST;
      const canStarterFree = farmUnlocked && curSeed === 0 && econ.availableTalents < SEED_UNIT_COST;

      const stepNow = this.farm.step || 0;
      const stInfo = FARM_STEPS[stepNow] || FARM_STEPS[0];
      const gInfo = this.getFarmGrowthInfo();
      const farmStatusTxt = !farmUnlocked
        ? '🔒 [🌾 곡물 가게] 완공 필요'
        : (stepNow === 4
          ? (gInfo.isRipe ? '🌾 황금 밀 수확 대기 중!' : `🌱 자라는 중 (${gInfo.pct}% · ${gInfo.remainSec}초)`)
          : `${stInfo.icon} ${stInfo.label}`);

      bodyEl.innerHTML = `
        <div class="mp-grain-deliver-bar">
          <div class="mp-grain-deliver-left">
            <div class="mp-grain-deliver-art">${this.getGrainShopArtHtml('wheat_deliver')}</div>
            <div class="min-w-0">
              <div class="font-jua text-sm sm:text-base text-amber-950 truncate">🌾 수확한 밀단 납품 (단당 🪙${unitPrice})</div>
              <div class="text-[11px] font-bold text-slate-700 truncate">
                내 가방: <b>${curWheat} / ${maxWheat}단</b> · 진열 재고: <b>${shopStock}개</b>
              </div>
              <div class="text-[11px] font-bold text-emerald-800 truncate">${farmStatusTxt}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="window.MiracleMpVillage.locateBuilding('farm')"
                    class="mc-btn px-2.5 py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 font-jua text-xs">🔭 밭 위치</button>
            <button type="button" data-grain-deliver="1" onclick="window.MiracleMpVillage.deliverWheatFromGrainShop()"
                    class="mc-btn px-3 py-2 rounded-xl font-jua text-xs sm:text-sm ${curWheat > 0 ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950' : 'bg-slate-200 text-slate-500'}">
              ${curWheat > 0 ? `🌾 ${curWheat}단 납품 (+🪙${curWheat * unitPrice})` : '🌾 납품할 밀단 없음'}
            </button>
          </div>
        </div>

        <div class="mp-grain-seed-section">
          <div class="mp-grain-seed-bar">
            <span class="font-jua text-sm text-emerald-950">🌱 갈릴리 옥토 밀 씨앗 판매대</span>
            <span class="px-2.5 py-0.5 rounded-full bg-white border border-lime-400 font-jua text-xs text-emerald-900">
              🎒 내 가방 씨앗: ${curSeed} / ${this.maxCarrySeed}개
            </span>
          </div>
          <div class="mp-grain-seed-grid ${canStarterFree ? 'has-three' : ''}">
            <div class="mp-grain-seed-card">
              <div class="mp-grain-seed-card-art">${this.getGrainShopArtHtml('seed_single')}</div>
              <div class="mp-grain-seed-card-foot flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-jua text-sm text-slate-900 truncate">🌱 밀 씨앗 1개</div>
                  <div class="text-[11px] font-bold text-slate-600 truncate">부족할 때 낱개 구입</div>
                </div>
                <button type="button" data-craft-buy-seed="1" onclick="window.MiracleMpVillage.purchaseFarmSeeds(1)"
                        class="mc-btn px-3 py-1.5 rounded-xl font-jua text-xs sm:text-sm shrink-0 ${canBuyOne ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950' : 'bg-slate-200 text-slate-500'}">
                  🪙 ${SEED_UNIT_COST} 구입
                </button>
              </div>
            </div>

            <div class="mp-grain-seed-card">
              <div class="mp-grain-seed-card-art">${this.getGrainShopArtHtml('seed_bundle')}</div>
              <div class="mp-grain-seed-card-foot flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-jua text-sm text-slate-900 truncate">🌾 밀 씨앗 3개 묶음</div>
                  <div class="text-[11px] font-bold text-amber-800 truncate">1회 파종분 · 🪙1 절약!</div>
                </div>
                <button type="button" data-craft-buy-seed="3" onclick="window.MiracleMpVillage.purchaseFarmSeeds(3)"
                        class="mc-btn px-3 py-1.5 rounded-xl font-jua text-xs sm:text-sm shrink-0 ${canBuyBundle ? 'bg-amber-300 hover:bg-amber-200 text-slate-950' : 'bg-slate-200 text-slate-500'}">
                  🪙 ${SEED_BUNDLE_COST} 구입
                </button>
              </div>
            </div>

            ${canStarterFree ? `
              <div class="mp-grain-seed-card is-free-card">
                <div class="mp-grain-seed-card-art">${this.getGrainShopArtHtml('seed_free')}</div>
                <div class="mp-grain-seed-card-foot flex items-center justify-between gap-2 flex-1 min-w-0">
                  <div class="min-w-0">
                    <div class="font-jua text-sm text-sky-950 truncate">🎁 첫 농사 무료 지원</div>
                    <div class="text-[11px] font-bold text-sky-800 truncate">기금 부족 시 3개 무료 지원</div>
                  </div>
                  <button type="button" data-craft-buy-seed="starter" onclick="window.MiracleMpVillage.purchaseFarmSeeds(3, true)"
                          class="mc-btn px-3 py-1.5 rounded-xl bg-sky-300 hover:bg-sky-200 text-slate-950 font-jua text-xs sm:text-sm shrink-0">
                    무료 받기
                  </button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    },

    adjustTempleOfferDraft(delta) {
      const econ = this.getEconomySummary();
      const remain = Math.max(0, TEMPLE_TARGET_TALENTS - econ.offeredToTemple);
      const maxAllow = remain > 0 ? Math.min(econ.availableTalents, remain) : econ.availableTalents;
      if (delta === 'reset') {
        this.templeOfferDraft = 0;
      } else if (delta === 'all') {
        this.templeOfferDraft = maxAllow;
      } else {
        const cur = Math.max(0, Number(this.templeOfferDraft) || 0);
        this.templeOfferDraft = Math.max(0, Math.min(maxAllow, cur + Number(delta || 0)));
      }
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderTempleOfferModal();
    },

    confirmTempleOfferDraft() {
      const econ = this.getEconomySummary();
      const remain = Math.max(0, TEMPLE_TARGET_TALENTS - econ.offeredToTemple);
      if (econ.availableTalents <= 0) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🪙 성전에 헌금할 공동기금이 부족해요! 상점에 물건을 납품해 보세요!');
        return;
      }
      const maxAllow = remain > 0 ? Math.min(econ.availableTalents, remain) : econ.availableTalents;
      const amt = Math.min(maxAllow, Math.max(0, Math.floor(Number(this.templeOfferDraft) || 0)));
      if (amt <= 0) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🪙 먼저 +10, +50, +100, +150 보기를 눌러 헌금할 금액을 올려 주세요!');
        return;
      }
      const res = this.offerTalentsToTemple(amt);
      this.templeOfferDraft = 0;
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
        window.MiracleMultiplayer.updateHarvestButtonUI();
      }
      if (res && res.justCompleted) {
        this.closeTempleOfferModal();
      } else {
        this.renderTempleOfferModal();
      }
    },

    renderTempleOfferModal() {
      const oModal = document.getElementById('mp-temple-offer-modal');
      if (!oModal) return;
      const econ = this.getEconomySummary();
      const remain = Math.max(0, TEMPLE_TARGET_TALENTS - econ.offeredToTemple);
      const maxAllow = remain > 0 ? Math.min(econ.availableTalents, remain) : econ.availableTalents;
      const draft = Math.max(0, Math.min(maxAllow, Math.floor(Number(this.templeOfferDraft) || 0)));
      this.templeOfferDraft = draft;

      const progBox = document.getElementById('mp-offer-progress-box');
      if (progBox) {
        const nextNeed = econ.templeCompleted ? 0 : Math.max(1, econ.nextTempleMilestone - econ.offeredToTemple);
        progBox.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="font-jua text-sm text-amber-950">${econ.templeCompleted ? '✅ 대성전 완공 완료! (감사 헌금 가능)' : `현재 건축 공정: ${econ.templeStage} / ${TEMPLE_MAX_STAGE}공정`}</span>
            <span class="px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 font-jua text-[11px]">${econ.templePct}%</span>
          </div>
          <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div class="h-full bg-gradient-to-r from-amber-400 to-yellow-500" style="width:${econ.templePct}%"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-bold text-slate-700">
            <span>누적 헌금: 🪙${econ.offeredToTemple.toLocaleString()} / ${TEMPLE_TARGET_TALENTS.toLocaleString()}${econ.extraThanksOffering > 0 ? ` (+감사 🪙${econ.extraThanksOffering.toLocaleString()})` : ''}</span>
            <span>공동기금 보유: 🪙${econ.availableTalents.toLocaleString()}</span>
          </div>
          <div class="text-[11px] text-amber-800 font-bold">
            ${econ.templeCompleted
              ? '🎉 대성전 완공! 성전산 계단을 올라가고, 주기적 감사 헌금으로 마을 평가도 높일 수 있어요!'
              : (econ.templeStage === 0
                  ? '🧱 첫 10달란트를 헌금하면 성전 기초 착공(1공정)이 시작됩니다!'
                  : `🏗️ 다음 ${econ.templeStage + 1}공정까지 🪙${nextNeed.toLocaleString()} 달란트 남음`)}
          </div>
        `;
      }

      const valEl = document.getElementById('mp-offer-draft-val');
      const prevEl = document.getElementById('mp-offer-draft-preview');
      const btnEl = document.getElementById('mp-offer-confirm-btn');
      if (valEl) valEl.textContent = `🪙 ${draft.toLocaleString()} 달란트`;

      const simOffered = Math.min(TEMPLE_TARGET_TALENTS, econ.offeredToTemple + draft);
      const simStage = (simOffered >= TEMPLE_TARGET_TALENTS)
        ? TEMPLE_MAX_STAGE
        : (simOffered > 0 ? Math.min(TEMPLE_MAX_STAGE - 1, Math.floor(simOffered / TEMPLE_STEP_TALENTS) + 1) : 0);
      const dStages = Math.max(0, simStage - econ.templeStage);
      if (prevEl) {
        if (econ.availableTalents <= 0) prevEl.textContent = '🛍️ 상점에 물건을 납품해 달란트를 먼저 모아 주세요!';
        else if (draft <= 0) prevEl.textContent = '👆 아래 보기(+10, +50, +100, +150...)를 눌러 헌금액을 올리세요';
        else if (remain <= 0) prevEl.textContent = `🙏 🪙${draft.toLocaleString()} 감사 헌금으로 우리 마을 평가 점수가 올라가요!`;
        else if (simStage >= TEMPLE_MAX_STAGE) prevEl.textContent = '🎉 이번 헌금으로 30/30공정 예루살렘 대성전이 완공돼요!';
        else if (dStages > 0) prevEl.textContent = `✨ 이번 헌금 시 ${econ.templeStage} → ${simStage}공정 (+${dStages}단계 건축 상승!)`;
        else prevEl.textContent = `🧱 누적 🪙${simOffered.toLocaleString()} 달란트 (성전 건축 기금 누적)`;
      }
      if (btnEl) {
        btnEl.textContent = (draft > 0)
          ? (remain <= 0 ? `🙏 🪙 ${draft.toLocaleString()} 달란트 감사 헌금하기!` : `🙌 🪙 ${draft.toLocaleString()} 달란트 헌금하고 성전 쌓기!`)
          : '🪙 헌금할 금액을 선택해 주세요';
        btnEl.className = (draft > 0)
          ? 'mc-btn w-full py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-jua text-base shadow-xl'
          : 'mc-btn w-full py-3 rounded-2xl bg-slate-200 text-slate-500 font-jua text-base';
      }
    },

    refreshOpenModalsIfVisible() {
      const jModal = document.getElementById('mp-village-journal-modal');
      if (jModal && !jModal.classList.contains('hidden')) this.renderJournalContent();
      const bModal = document.getElementById('mp-bulletin-modal');
      if (bModal && !bModal.classList.contains('hidden')) this.renderBulletinContent();
      const oModal = document.getElementById('mp-temple-offer-modal');
      if (oModal && !oModal.classList.contains('hidden')) this.renderTempleOfferModal();
      const dModal = document.getElementById('mp-dorcas-offer-modal');
      if (dModal && !dModal.classList.contains('hidden')) this.renderDorcasOfferModal();
      const cModal = document.getElementById('mp-craft-shop-modal');
      if (cModal && !cModal.classList.contains('hidden')) this.renderCraftShopModal();
      const gModal = document.getElementById('mp-grain-shop-modal');
      if (gModal && !gModal.classList.contains('hidden')) this.renderGrainShopModal();
    },

    adjustDorcasOfferDraft(delta) {
      const econ = this.getEconomySummary();
      const maxAllow = econ.dorcasStatus === 'healed' ? 0 : Math.min(econ.availableTalents, econ.dorcasRemain);
      if (delta === 'reset') {
        this.dorcasOfferDraft = 0;
      } else if (delta === 'all') {
        this.dorcasOfferDraft = maxAllow;
      } else {
        const cur = Math.max(0, Number(this.dorcasOfferDraft) || 0);
        this.dorcasOfferDraft = Math.max(0, Math.min(maxAllow, cur + Number(delta || 0)));
      }
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderDorcasOfferModal();
    },

    confirmDorcasOfferDraft() {
      const econ = this.getEconomySummary();
      if (econ.dorcasStatus === 'healed') {
        if (typeof showToast === 'function') showToast(`💝 이웃이 이미 건강히 퇴원했어요! (${Math.max(1, econ.dorcasDaysLeft)}일 뒤 다시 도움을 요청해요)`);
        return;
      }
      if (econ.availableTalents <= 0) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🪙 도르가 헌금에 넣을 공동기금이 부족해요! 상점에 물건을 납품해 보세요!');
        return;
      }
      const maxAllow = Math.min(econ.availableTalents, econ.dorcasRemain);
      const amt = Math.min(maxAllow, Math.max(0, Math.floor(Number(this.dorcasOfferDraft) || 0)));
      if (amt <= 0) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🪙 먼저 +10, +50, +100, +150 보기를 눌러 헌금할 금액을 올려 주세요!');
        return;
      }
      const res = this.offerTalentsToDorcas(amt);
      this.dorcasOfferDraft = 0;
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
        window.MiracleMultiplayer.updateHarvestButtonUI();
      }
      if (res && res.justCompleted) {
        this.closeDorcasOfferModal();
      } else {
        this.renderDorcasOfferModal();
      }
    },

    renderDorcasOfferModal() {
      const dModal = document.getElementById('mp-dorcas-offer-modal');
      if (!dModal) return;
      const econ = this.getEconomySummary();
      const healed = (econ.dorcasStatus === 'healed');
      const maxAllow = healed ? 0 : Math.min(econ.availableTalents, econ.dorcasRemain);
      const draft = Math.max(0, Math.min(maxAllow, Math.floor(Number(this.dorcasOfferDraft) || 0)));
      this.dorcasOfferDraft = draft;

      const progBox = document.getElementById('mp-dorcas-progress-box');
      if (progBox) {
        progBox.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="font-jua text-sm text-pink-950">${healed ? '✅ 다친 이웃 치유 완료! 🎉' : `💝 도르가 사랑 헌금 ${econ.dorcasCycle}회차`}</span>
            <span class="px-2 py-0.5 rounded-full bg-pink-200 text-pink-950 font-jua text-[11px]">${econ.dorcasPct}%</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <div class="h-full bg-gradient-to-r from-pink-400 to-rose-500" style="width:${econ.dorcasPct}%"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-bold text-slate-700">
            <span>모금 현황: 🪙${econ.dorcasCycleOffered.toLocaleString()} / ${DORCAS_TARGET_TALENTS.toLocaleString()}</span>
            <span>공동기금 보유: 🪙${econ.availableTalents.toLocaleString()}</span>
          </div>
          <div class="text-[11px] text-rose-800 font-bold">
            ${healed
              ? `🌿 이웃이 건강히 퇴원했어요! 약 ${Math.max(1, (econ.dorcasDaysLeft || DORCAS_RESPAWN_DAYS) * 15)}분 뒤 도움이 필요한 새 이웃이 찾아와요!`
              : `🌟 헌금을 낼 때마다 마을 평가 점수가 바로 올라가고, 900 달란트 달성 시 치유 컷신이 열려요!`}
          </div>
        `;
      }

      const valEl = document.getElementById('mp-dorcas-draft-val');
      const prevEl = document.getElementById('mp-dorcas-draft-preview');
      const btnEl = document.getElementById('mp-dorcas-confirm-btn');
      if (valEl) valEl.textContent = `🪙 ${draft.toLocaleString()} 달란트`;
      const simTotal = Math.min(DORCAS_TARGET_TALENTS, econ.dorcasCycleOffered + draft);
      if (prevEl) {
        if (healed) prevEl.textContent = `⏳ 다음 도움이 열릴 때까지 약 ${Math.max(1, (econ.dorcasDaysLeft || DORCAS_RESPAWN_DAYS) * 15)}분 기다려 주세요!`;
        else if (econ.availableTalents <= 0) prevEl.textContent = '🛍️ 상점에 물건을 납품해 달란트를 먼저 모아 주세요!';
        else if (draft <= 0) prevEl.textContent = '👆 아래 보기(+10, +50, +100, +150...)를 눌러 헌금액을 올리세요';
        else if (simTotal >= DORCAS_TARGET_TALENTS) prevEl.textContent = '🎉 이번 헌금으로 900 달란트 달성! 다친 이웃이 일어나 걸어 나가요!';
        else prevEl.textContent = `💝 누적 🪙${simTotal.toLocaleString()} / ${DORCAS_TARGET_TALENTS} 달란트 · 마을 평가 즉시 상승!`;
      }
      if (btnEl) {
        btnEl.disabled = healed || draft <= 0;
        btnEl.textContent = healed
          ? `✅ 치유 완료 (${Math.max(1, (econ.dorcasDaysLeft || DORCAS_RESPAWN_DAYS) * 15)}분 뒤 새 도움)`
          : (draft > 0 ? `💝 🪙 ${draft.toLocaleString()} 달란트 도르가 헌금하기!` : '🪙 헌금할 금액을 선택해 주세요');
        btnEl.className = (!healed && draft > 0)
          ? 'mc-btn w-full py-3 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-jua text-base shadow-xl'
          : 'mc-btn w-full py-3 rounded-2xl bg-slate-200 text-slate-500 font-jua text-base';
      }
    },

    renderJournalContent() {
      const jModal = document.getElementById('mp-village-journal-modal');
      if (!jModal || this._isRenderingJournal) return;
      this._isRenderingJournal = true;
      try {
        const econ = this.getEconomySummary();
        const rSum = this.getVillageRatingSummary();
        const roomPill = document.getElementById('mp-journal-room-pill');
        const ratePill = document.getElementById('mp-journal-rating-pill');
        const progPill = document.getElementById('mp-journal-prog-pill');
        const talPill = document.getElementById('mp-journal-talents-pill');
        const savePill = document.getElementById('mp-journal-save-pill');
        const tabsEl = document.getElementById('mp-journal-tabs');
        const bodyEl = document.getElementById('mp-journal-body');

        if (roomPill) roomPill.textContent = `🏠 ${this.roomId}`;
        if (ratePill) ratePill.textContent = `${rSum.stars} ${rSum.title} (${rSum.totalScore}점)`;
        if (progPill) progPill.textContent = `🏆 ${this.getUnlockedFootprintCount()} / ${this.getTotalActiveFootprints()} 완공`;
        if (talPill) talPill.textContent = `🪙 ${econ.availableTalents} 달란트`;
        if (savePill) savePill.textContent = this.getSyncStatusText();

        if (tabsEl) {
          Array.from(tabsEl.querySelectorAll('button[data-vtab]')).forEach(btn => {
            const isAct = btn.dataset.vtab === this.currentJournalTab;
            btn.classList.toggle('is-active', isAct);
            btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
          });
        }
        if (!bodyEl) return;

        const tab = this.currentJournalTab || 'coop';
        if (!this.journalPageByTab || typeof this.journalPageByTab !== 'object') {
          this.journalPageByTab = { coop: 0, footprints: 0, service: 0, news: 0 };
        }
        if (!this._journalViewCountByTab || typeof this._journalViewCountByTab !== 'object') {
          this._journalViewCountByTab = { coop: 1, footprints: 1, service: 1, news: 1 };
        }
        const isSingle = Boolean(this._journalSinglePage);
        const isMobileLand = Boolean(this._journalMobileLand);

        // 같은 탭/쪽 내 실시간 재렌더링 시 스크롤 위치 유지
        const prevScrolls = Array.from(bodyEl.querySelectorAll('.mp-jn-page-scroll')).map(el => el.scrollTop || 0);
        const sigNow = `${tab}:${isSingle ? '1' : '2'}:${this.journalPageByTab[tab] || 0}`;
        const sameView = (this._lastRenderedJournalSig === sigNow);
        this._lastRenderedJournalSig = sigNow;

        const metrics = this._getJournalPageMetrics(jModal, bodyEl, isSingle, isMobileLand);
        if (bodyEl.clientWidth > 0 && bodyEl.clientHeight > 0) {
          this._lastMeasuredBodyBox = { w: bodyEl.clientWidth, h: bodyEl.clientHeight };
        }

        let units = [];

        if (tab === 'coop') {
          const ratingCard = `
            <div class="mp-jn-card space-y-1.5 bg-gradient-to-br from-purple-50/90 via-amber-50/90 to-emerald-50/90">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="mp-jn-card-title text-purple-950">${rSum.icon} 우리 마을 평가 · ${rSum.title}</span>
                  <span class="px-2 py-0.5 rounded-full bg-purple-200 text-purple-950 font-jua mp-jn-card-meta">${rSum.stars} ${rSum.totalScore} / 100점</span>
                </div>
                <span class="mp-jn-card-meta font-bold text-amber-900">
                  ${rSum.nextNeed > 0 ? `다음 [${rSum.nextTitle}]까지 +${rSum.nextNeed}점` : '👑 최고 등급 달성!'}
                </span>
              </div>
              <div class="mp-jn-rate-grid mp-jn-card-sub">
                <div class="mp-jn-rate-item p-1.5 rounded-xl bg-white/95 border border-rose-200">
                  <div class="mp-jn-illus-rate">${this.getJournalIllustration('feast')}</div>
                  <div class="mp-jn-rate-info">
                    <div class="font-jua text-rose-950 leading-tight">🎊 잔치 초청 <span class="text-rose-700">${rSum.feastScore}/25</span></div>
                    <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden"><div class="h-full bg-rose-400" style="width:${Math.round((rSum.feastScore / 25) * 100)}%"></div></div>
                    <div class="mp-jn-card-meta text-slate-500">누적 ${rSum.inviteCount}회</div>
                  </div>
                </div>
                <div class="mp-jn-rate-item p-1.5 rounded-xl bg-white/95 border border-amber-200">
                  <div class="mp-jn-illus-rate">${this.getJournalIllustration('offer')}</div>
                  <div class="mp-jn-rate-info">
                    <div class="font-jua text-amber-950 leading-tight">⛪ 성전 헌금 <span class="text-amber-700">${rSum.offerScore}/25</span></div>
                    <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden"><div class="h-full bg-amber-400" style="width:${Math.round((rSum.offerScore / 25) * 100)}%"></div></div>
                    <div class="mp-jn-card-meta text-slate-500">주기 봉헌 ${rSum.periodicOfferCount}회</div>
                  </div>
                </div>
                <div class="mp-jn-rate-item p-1.5 rounded-xl bg-white/95 border border-emerald-200">
                  <div class="mp-jn-illus-rate">${this.getJournalIllustration('stock')}</div>
                  <div class="mp-jn-rate-info">
                    <div class="font-jua text-emerald-950 leading-tight">🛍️ 상점 재고 <span class="text-emerald-700">${rSum.stockScore}/30</span></div>
                    <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden"><div class="h-full bg-emerald-400" style="width:${Math.round((rSum.stockScore / 30) * 100)}%"></div></div>
                    <div class="mp-jn-card-meta text-slate-500">${rSum.completedShops > 0 ? `진열 ${rSum.totalStock}개 · 유지 ${rSum.stockUptimeMin}분` : '상점 완공 후 집계'}</div>
                  </div>
                </div>
                <div class="mp-jn-rate-item p-1.5 rounded-xl bg-white/95 border border-pink-200">
                  <div class="mp-jn-illus-rate">${this.getJournalIllustration('dorcas')}</div>
                  <div class="mp-jn-rate-info">
                    <div class="font-jua text-pink-950 leading-tight">💝 도르가 헌금 <span class="text-pink-700">${rSum.dorcasScore}/20</span></div>
                    <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden"><div class="h-full bg-pink-400" style="width:${Math.round((rSum.dorcasScore / 20) * 100)}%"></div></div>
                    <div class="mp-jn-card-meta text-slate-500">기부 ${rSum.dorcasOfferCount}회 · 치유 ${rSum.dorcasCompletedCount}회</div>
                  </div>
                </div>
              </div>
            </div>
          `;

          const templeCard = `
            <div class="mp-jn-card ${econ.templeCompleted ? 'border-amber-400 bg-amber-50/90' : 'bg-gradient-to-br from-amber-50/95 to-yellow-50/95'} space-y-1.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="mp-jn-card-title text-amber-950">⛪ 예루살렘 대성전 건축</span>
                <span class="px-2 py-0.5 rounded-full ${econ.templeCompleted ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-300 text-amber-950'} font-jua mp-jn-card-meta">
                  ${econ.templeCompleted ? `✅ ${TEMPLE_MAX_STAGE}/${TEMPLE_MAX_STAGE}공정 완공!` : `${econ.templeStage}/${TEMPLE_MAX_STAGE}공정 · ${econ.templePct}%`}
                </span>
              </div>
              <div class="flex items-center gap-2.5">
                <div class="mp-jn-illus-temple rounded-xl overflow-hidden shadow-sm">${this.getJournalIllustration('temple')}</div>
                <div class="flex-1 min-w-0 space-y-1">
                  <div class="w-full h-2.5 rounded-full bg-amber-100 border border-amber-300 overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-amber-400 to-yellow-500" style="width:${econ.templePct}%"></div>
                  </div>
                  <div class="font-jua mp-jn-card-sub text-amber-950">🪙 ${econ.offeredToTemple.toLocaleString()} / ${TEMPLE_TARGET_TALENTS.toLocaleString()} 헌금</div>
                  <div class="mp-jn-card-meta text-slate-600">공동기금 🪙<b>${econ.availableTalents} 달란트</b> · 성전 앞 헌금함 참여</div>
                  <button type="button" data-locate-target="temple" onclick="window.MiracleMpVillage.locateBuilding('temple')"
                          class="mc-btn mp-jn-btn w-full bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm">📍 성전으로 가기 →</button>
                </div>
              </div>
            </div>
          `;

          const dorcasHealed = (econ.dorcasStatus === 'healed');
          const dorcasMinLeft = Math.max(1, (econ.dorcasDaysLeft || DORCAS_RESPAWN_DAYS) * 15);
          const dorcasCard = `
            <div class="mp-jn-card ${dorcasHealed ? 'border-emerald-400 bg-emerald-50/85' : 'bg-gradient-to-br from-pink-50/95 to-rose-50/95 border-pink-300'} space-y-1.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="mp-jn-card-title text-pink-950">💝 여리고 여관 · 도르가 사랑 헌금</span>
                <span class="px-2 py-0.5 rounded-full ${dorcasHealed ? 'bg-emerald-200 text-emerald-950' : 'bg-pink-200 text-pink-950'} font-jua mp-jn-card-meta">
                  ${dorcasHealed ? `✅ 치유 완료 · ${dorcasMinLeft}분 후 재시작` : `${econ.dorcasCycle}회차 진행 ${econ.dorcasPct}%`}
                </span>
              </div>
              <div class="flex items-center gap-2.5">
                <div class="mp-jn-illus-dorcas rounded-xl overflow-hidden shadow-sm">${this.getJournalIllustration('dorcas')}</div>
                <div class="flex-1 min-w-0 space-y-1">
                  <div class="w-full h-2.5 rounded-full bg-pink-100 border border-pink-300 overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-pink-400 to-rose-500" style="width:${econ.dorcasPct}%"></div>
                  </div>
                  <div class="font-jua mp-jn-card-sub text-pink-950">🪙 ${econ.dorcasCycleOffered.toLocaleString()} / ${DORCAS_TARGET_TALENTS.toLocaleString()} 헌금</div>
                  <div class="mp-jn-card-meta text-slate-600">
                    ${dorcasHealed
                      ? `🌿 다친 이웃이 건강히 퇴원했어요! (${dorcasMinLeft}분 뒤 새 도움)`
                      : '🌟 900달란트 달성 시 치유 컷신 · 마을 평판 즉시 상승!'}
                  </div>
                  <button type="button" data-locate-target="dorcas" onclick="window.MiracleMpVillage.locateBuilding('dorcas')"
                          class="mc-btn mp-jn-btn w-full bg-pink-400 hover:bg-pink-300 text-slate-950 shadow-sm">📍 여관 헌금함으로 가기 →</button>
                </div>
              </div>
            </div>
          `;

          const decorCardItems = DECOR_ORDER.map(did => {
            const d = DECORATIONS[did];
            const prog = this.getDecorProgress(did);
            const reqDone = !d.reqBuild || this.getBuildProgress(d.reqBuild).completed;
            const shortName = d.name.replace(' 거리', '').replace(' 실내', '');
            const stTxt = !reqDone ? '🔒 잠금' : (prog.completed ? `✅ ${prog.maxSteps}/${prog.maxSteps}` : `${prog.count}/${prog.maxSteps}`);
            return `
              <div class="p-1.5 rounded-xl border ${prog.completed ? 'bg-emerald-50/90 border-emerald-400' : 'bg-white border-amber-200'} flex flex-col items-center text-center gap-1">
                <div class="mp-jn-illus-decor">${this.getJournalIllustration(did)}</div>
                <div class="font-jua mp-jn-card-meta text-amber-950 leading-tight line-clamp-1">${shortName}</div>
                <div class="mp-jn-card-meta font-jua ${prog.completed ? 'text-emerald-700' : 'text-amber-700'}">${stTxt}</div>
                <button type="button" data-locate-target="${did}" onclick="window.MiracleMpVillage.locateBuilding('${did}')"
                        class="mc-btn mp-jn-btn w-full bg-amber-300 hover:bg-amber-200 text-slate-950">📍 이동</button>
              </div>
            `;
          });

          const stepNow = this.farm.step || 0;
          const farmStepInfo = FARM_STEPS[stepNow] || FARM_STEPS[0];
          const gInfo = this.getFarmGrowthInfo();
          const farmTxt = !this.isActivityUnlocked('farm')
            ? '🔒 곡물가게 필요'
            : (stepNow === 4 ? (gInfo.isRipe ? '🌾 수확 가능!' : `🌱 ${gInfo.pct}% (${gInfo.remainSec}초)`) : farmStepInfo.label.replace(/^\d단계:\s*/, ''));
          const marketPriceHtml = GOODS_ORDER.map(gid => {
            const gm = GOODS_META[gid];
            const curP = this.getGoodUnitPrice(gid);
            return `<span class="px-1.5 py-0.5 rounded-full border font-jua mp-jn-card-meta bg-white text-slate-800 border-amber-200">${gm.icon} 🪙${curP}</span>`;
          }).join('');

          const gatheringSection = `
            <div class="mp-jn-card bg-sky-50/80 border-sky-300 space-y-1.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="mp-jn-card-title text-sky-950">🌾 자원 채집 &amp; 상점 진열</span>
                <span class="mp-jn-card-meta font-bold text-amber-900">🪙 상점 시세 · 수익 🪙${econ.totalEarned}</span>
              </div>
              <div class="flex items-center gap-1 flex-wrap">${marketPriceHtml}</div>
              <div class="mp-jn-gather-grid">
                <div class="p-1.5 rounded-xl bg-white border border-sky-200 flex flex-col items-center text-center gap-1">
                  <div class="mp-jn-illus-gather">${this.getJournalIllustration('fishing')}</div>
                  <div class="font-jua mp-jn-card-sub text-sky-950">선착장 낚시</div>
                  <div class="mp-jn-card-meta text-slate-600">${this.isActivityUnlocked('fishing') ? `진열 🐟${econ.stockByShop.shop_fish}개` : '🔒 생선가게 필요'}</div>
                  <button type="button" data-locate-target="fishing" onclick="window.MiracleMpVillage.locateBuilding('fishing')" class="mc-btn mp-jn-btn w-full bg-sky-200 hover:bg-sky-300 text-sky-950">📍 낚시하러 가기</button>
                </div>
                <div class="p-1.5 rounded-xl bg-white border border-emerald-200 flex flex-col items-center text-center gap-1">
                  <div class="mp-jn-illus-gather">${this.getJournalIllustration('farm')}</div>
                  <div class="font-jua mp-jn-card-sub text-emerald-950">5단계 농사</div>
                  <div class="mp-jn-card-meta text-slate-600 truncate w-full">${farmTxt}</div>
                  <button type="button" data-locate-target="farm" onclick="window.MiracleMpVillage.locateBuilding('farm')" class="mc-btn mp-jn-btn w-full bg-emerald-200 hover:bg-emerald-300 text-emerald-950">📍 밭으로 가기</button>
                </div>
                <div class="p-1.5 rounded-xl bg-white border border-amber-200 flex flex-col items-center text-center gap-1">
                  <div class="mp-jn-illus-gather">${this.getJournalIllustration('pasture')}</div>
                  <div class="font-jua mp-jn-card-sub text-amber-950">양떼 목장</div>
                  <div class="mp-jn-card-meta text-slate-600">${this.isActivityUnlocked('pasture') ? `🥛${econ.stockByShop.shop_milk} · 🧶${econ.stockByShop.shop_cloth}` : '🔒 양젖/옷가게'}</div>
                  <button type="button" data-locate-target="pasture" onclick="window.MiracleMpVillage.locateBuilding('pasture')" class="mc-btn mp-jn-btn w-full bg-amber-200 hover:bg-amber-300 text-amber-950">📍 목장으로 가기</button>
                </div>
              </div>
            </div>
          `;

          const renderBuildCard = (pid) => {
            const proj = PROJECTS[pid];
            const pr = this.getBuildProgress(pid);
            return `
              <div class="mp-jn-card ${pr.completed ? 'bg-emerald-50/90 border-emerald-400' : 'bg-white border-amber-300'} flex items-center gap-2.5">
                <div class="mp-jn-illus-build rounded-xl bg-amber-50/90 border border-amber-200 p-1">${this.getJournalIllustration(pid)}</div>
                <div class="flex-1 min-w-0 space-y-1">
                  <div class="flex items-center justify-between gap-1 flex-wrap">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="mp-jn-card-title text-amber-950 truncate">${proj.icon} ${proj.name}</span>
                      <span class="px-1.5 py-0.5 rounded-full font-jua mp-jn-card-meta ${pr.completed ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-200 text-amber-950'}">${pr.completed ? '완공 완료! 🎉' : `진행 ${pr.pct}%`}</span>
                    </div>
                    <button type="button" data-locate-target="${pid}" onclick="window.MiracleMpVillage.locateBuilding('${pid}')"
                            class="mc-btn mp-jn-btn bg-amber-400 hover:bg-amber-300 text-slate-950 shrink-0">📍 위치 확인 →</button>
                  </div>
                  <p class="mp-jn-card-meta text-slate-600 truncate">${proj.desc}</p>
                  <div class="flex items-center gap-2 mp-jn-card-meta font-jua">
                    <span class="text-amber-800">🪵 나무 ${pr.wood}/${pr.woodReq}</span>
                    <span class="text-slate-700">🪨 돌 ${pr.stone}/${pr.stoneReq}</span>
                    <div class="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden"><div class="h-full ${pr.completed ? 'bg-emerald-500' : 'bg-amber-400'}" style="width:${pr.pct}%"></div></div>
                  </div>
                </div>
              </div>
            `;
          };

          const buildCardsList = ['rock_house', 'shop_milk', 'shop_fish', 'shop_grain', 'shop_cloth'].map(renderBuildCard);

          const allBuilt = this.areAllBuildsCompleted();
          const celebrationBanner = `
            <div class="mp-jn-card bg-gradient-to-b from-amber-50/95 to-emerald-50/90 border-amber-300 text-center space-y-1">
              <div class="mp-jn-card-title text-amber-950">
                ${allBuilt ? '🎉 축하해요! 모든 공동 건물이 완공되었어요!' : '🙌 친구들과 재료를 모아 우리 마을 건물을 완성해 보세요!'}
              </div>
              <div class="mp-jn-illus-banner rounded-xl overflow-hidden">${this.getJournalIllustration('village_celebration')}</div>
              <p class="mp-jn-card-sub text-slate-700 font-bold">
                ${allBuilt ? '함께 섬겨서 더 살기 좋은 우리 성경 마을이 되었어요! ✨' : '반석 위의 집과 상점 4곳을 지으면 낚시·농사·목장이 열려요!'}
              </p>
            </div>
          `;

          const scatterSum = this.getSheepScatterSummary();
          const randomEventCard = scatterSum.active ? `
            <div class="mp-jn-card bg-gradient-to-r from-amber-100/95 via-orange-50 to-yellow-100/95 border-2 border-amber-400 space-y-1">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="mp-jn-card-title text-amber-950">🐑💨 깜짝 소동! 길 잃은 양 모으기</span>
                <span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-jua mp-jn-card-meta">${scatterSum.rescued}/${scatterSum.total} 마리 · 보상 +${SHEEP_SCATTER_FULL_REWARD}🪙</span>
              </div>
              <p class="mp-jn-card-meta text-slate-800 font-bold">10분 안에 흩어진 양을 불러(최대 ${scatterSum.maxLead}마리 동시 인솔) 언덕 위 목자에게 데려다 주세요!</p>
              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" onclick="window.MiracleMpVillage.locateNearestScatteredSheep()"
                        class="mc-btn mp-jn-btn bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm">🔭 가까운 양 찾기</button>
                <button type="button" data-locate-target="pasture" onclick="window.MiracleMpVillage.locateBuilding('pasture')"
                        class="mc-btn mp-jn-btn bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-sm">🧑‍🌾 언덕 목자에게 가기</button>
              </div>
            </div>
          ` : '';

          if (randomEventCard) {
            units.push({
              kind: 'block',
              title: '🐑 깜짝 협동 소동',
              shortTitle: '깜짝 소동',
              sub: '흩어진 양을 언덕 위 목자에게 함께 인도해요!',
              html: randomEventCard,
              combineWithPrev: false
            });
          }
          units.push(
            {
              kind: 'block',
              title: '👑 우리 마을 평가',
              shortTitle: '우리 마을 평가',
              sub: '잔치·헌금·상점 재고·도르가 섬김으로 마을 등급이 올라가요!',
              html: ratingCard,
              combineWithPrev: Boolean(randomEventCard)
            },
            {
              kind: 'block',
              title: '⛪ 예루살렘 대성전 건축',
              shortTitle: '성전',
              sub: '성전 앞 헌금함에서 공동기금을 모아 대성전을 세워요!',
              html: templeCard,
              combineWithPrev: true
            },
            {
              kind: 'block',
              title: '💝 도르가 사랑 헌금',
              shortTitle: '도르가 헌금',
              sub: '여리고 여관의 다친 이웃을 사랑으로 도울 수 있어요!',
              html: dorcasCard,
              combineWithPrev: true
            },
            {
              kind: 'collection',
              title: '🎨 마을 꾸미기 현황',
              sub: '공방에서 마을 꾸미기·잔치 증축·실내 가구를 구입해요!',
              items: decorCardItems,
              renderChunk: (chunk) => `
                <div class="mp-jn-card bg-amber-50/80 space-y-1.5">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="mp-jn-card-title text-amber-950">🎨 마을 꾸미기 (공동기금 🪙${econ.availableTalents})</span>
                    <button type="button" data-locate-target="craft_shop" onclick="window.MiracleMpVillage.locateBuilding('craft_shop')"
                            class="mc-btn mp-jn-btn bg-amber-300 hover:bg-amber-200 text-slate-950">🪑 공방 위치</button>
                  </div>
                  <div class="mp-jn-decor-grid">${chunk.join('')}</div>
                </div>
              `
            },
            {
              kind: 'block',
              title: '🌾 자원 채집 & 상점 진열',
              shortTitle: '자원 채집',
              sub: '낚시·농사·목축 자원을 모아 상점에 진열하고 수익을 얻어요!',
              html: gatheringSection,
              combineWithPrev: true
            },
            {
              kind: 'collection',
              title: '🏠 마을 공동 건물 완공 현황',
              sub: '반석 위의 집과 상점 4곳 완공 상태를 확인해 보세요!',
              items: buildCardsList,
              renderChunk: (chunk, withFooter) => `${chunk.join('')}${withFooter ? celebrationBanner : ''}`,
              footerHtml: celebrationBanner,
              footerTitle: '🎉 우리 마을 공동 건물 완공 기념'
            }
          );
        } else if (tab === 'footprints') {
          const allFootprintIds = [
            'rock_house', 'shop_milk', 'shop_fish', 'shop_grain', 'shop_cloth',
            'temple', 'dorcas',
            'decor_flowers', 'decor_landmark_tree', 'decor_feast_courtyard', 'decor_house_interior'
          ];
          const renderFpCard = (fid) => {
            const item = PROJECTS[fid] || (fid === 'temple' ? TEMPLE_META : (fid === 'dorcas' ? DORCAS_META : DECORATIONS[fid]));
            if (!item) return '';
            const fp = this.footprints[fid];
            const illusHtml = `<div class="mp-jn-illus-fp rounded-lg bg-white/90 border border-amber-200 p-0.5">${this.getJournalIllustration(fid)}</div>`;
            if (fp) {
              const isSelected = (this.selectedFootprintId === fid);
              return `
                <button type="button" data-fp-card="${fid}" onclick="window.MiracleMpVillage.selectFootprint('${fid}')"
                        class="w-full text-left p-2 rounded-2xl bg-amber-50/95 hover:bg-amber-100/90 border-2 ${isSelected ? 'border-emerald-500 ring-2 ring-emerald-300' : 'border-amber-300'} shadow-sm transition">
                  <div class="flex items-center gap-2">
                    ${illusHtml}
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center justify-between gap-1.5 flex-wrap">
                        <span class="mp-jn-card-title text-amber-950 truncate">${item.icon} ${item.name}</span>
                        <span class="px-1.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950 font-jua mp-jn-card-meta shrink-0">📖 ${item.verseRef}</span>
                      </div>
                      <div class="flex items-center justify-between gap-2 mt-0.5">
                        <p class="mp-jn-card-meta text-slate-700 truncate flex-1">${item.note}</p>
                        <span class="px-1.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-jua mp-jn-card-meta shrink-0">📜 말씀 보기 ›</span>
                      </div>
                    </div>
                  </div>
                </button>
              `;
            }
            return `
              <div class="p-2 rounded-2xl bg-slate-100/90 border-2 border-slate-300 opacity-85 flex items-center gap-2">
                <div class="mp-jn-illus-fp rounded-lg bg-white/70 border border-slate-300 p-0.5 grayscale opacity-70">${this.getJournalIllustration(fid)}</div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-1.5">
                    <span class="mp-jn-card-title text-slate-600 truncate">🔒 ${item.icon} ${item.name}</span>
                    <span class="px-1.5 py-0.5 rounded-full bg-slate-300 text-slate-700 font-jua mp-jn-card-meta shrink-0">함께 도전 중</span>
                  </div>
                  <p class="mp-jn-card-meta text-slate-500 mt-0.5 truncate">친구들과 완성하면 성경 말씀 카드가 열려요!</p>
                </div>
              </div>
            `;
          };

          const fpItems = allFootprintIds.map(renderFpCard).filter(Boolean);
          units.push({
            kind: 'collection',
            title: '🏘️ 마을 발자취 · 말씀 기념 카드',
            sub: '완공한 카드를 터치하면 성경 말씀 팝업이 열려요!',
            items: fpItems,
            renderChunk: (chunk) => chunk.join('')
          });
        } else if (tab === 'service') {
          const st = this.getMyStats();
          const bagItems = [
            { key: 'wood', name: '나무', val: `${this.bag.wood}/${this.maxCarryWood}` },
            { key: 'stone', name: '돌', val: `${this.bag.stone}/${this.maxCarryStone}` },
            { key: 'fish', name: '물고기', val: `${this.bag.fish}/${this.maxCarryGoods}` },
            { key: 'wheat', name: '밀단', val: `${this.bag.wheat}/${this.maxCarryGoods}` },
            { key: 'milk', name: '양젖', val: `${this.bag.milk}/${this.maxCarryGoods}` },
            { key: 'wool', name: '양털', val: `${this.bag.wool}/${this.maxCarryGoods}` },
            { key: 'seed', name: '씨앗', val: `${this.bag.seed}/${this.maxCarrySeed}` },
            { key: 'waterBucket', name: '우물물', val: `${this.bag.waterBucket}/${this.maxCarryWater}` }
          ];
          const bagHtml = bagItems.map(bi => `
            <div class="p-1.5 rounded-xl bg-amber-50/95 border border-amber-300 flex flex-col items-center text-center gap-0.5">
              <div class="mp-jn-illus-bag">${this.getJournalIllustration(bi.key)}</div>
              <div class="font-jua mp-jn-card-meta text-amber-950 leading-tight">${bi.name}</div>
              <div class="font-jua mp-jn-card-meta text-emerald-800 leading-tight">${bi.val}</div>
            </div>
          `).join('');

          const serviceStatsCard = `
            <div class="mp-jn-card bg-emerald-50/90 border-emerald-300 space-y-1">
              <div class="mp-jn-card-title text-emerald-950">🙌 ${st.name}님의 섬김 기록</div>
              <div class="grid grid-cols-2 gap-1 mp-jn-card-sub text-slate-800">
                <div>🏗️ 건축 <b>${st.actions.build}회</b> (🪵${st.totalWoodContrib} · 🪨${st.totalStoneContrib})</div>
                <div>🎣 낚시 <b>${st.actions.fish}회</b> · 🌱 농사 <b>${st.actions.farm}회</b></div>
                <div>🐑 목축 <b>${st.actions.livestock}회</b> · 🛒 납품 <b>${st.totalGoodsDelivered}개</b></div>
                <div>⛪ 성전헌금 <b>${st.offeredTalents.toLocaleString()} 달란트</b></div>
                <div class="col-span-2">💝 도르가 사랑 헌금 <b>${(st.offeredDorcas || 0).toLocaleString()} 달란트</b></div>
              </div>
              <div class="mp-jn-card-meta text-emerald-800 font-bold">친구들과 함께 성경 마을을 부지런히 가꾸었어요! ✨</div>
            </div>
          `;

          const earnedCnt = PRAISE_BADGES.filter(pb => pb.check(st)).length;
          const praiseItems = PRAISE_BADGES.map(pb => {
            const earned = Boolean(pb.check(st));
            return `
              <div class="p-2 rounded-2xl border-2 ${earned ? 'bg-amber-50/95 border-amber-400' : 'bg-slate-100/90 border-slate-200 opacity-75'}">
                <div class="flex items-center justify-between gap-1">
                  <span class="mp-jn-card-title text-amber-950 truncate">${pb.icon} ${pb.title}</span>
                  <span class="px-1.5 py-0.5 rounded-full font-jua mp-jn-card-meta shrink-0 ${earned ? 'bg-emerald-200 text-emerald-950' : 'bg-slate-200 text-slate-600'}">
                    ${earned ? '획득! ✨' : '도전 가능'}
                  </span>
                </div>
                <p class="mp-jn-card-meta text-slate-600 mt-0.5 leading-snug">${pb.desc}</p>
              </div>
            `;
          });
          const badgeAllFooter = (earnedCnt >= PRAISE_BADGES.length)
            ? '<div class="mp-jn-card bg-amber-100/90 border-amber-400 text-center mp-jn-card-title text-amber-950">🎉 축하해요! 10개 칭찬 배지를 모두 획득했어요! 🏅</div>'
            : '';

          units.push(
            {
              kind: 'block',
              title: '🎒 내 가방 · 모은 자원',
              sub: '마을 건축과 섬김에 필요한 소중한 재료들이에요!',
              html: `<div class="mp-jn-bag-grid">${bagHtml}</div>`,
              combineWithPrev: false
            },
            {
              kind: 'block',
              title: `🙌 ${st.name}님의 섬김 기록`,
              shortTitle: '섬김 기록',
              sub: '내가 참여한 건축·채집·헌금 누적 기록이에요!',
              html: serviceStatsCard,
              combineWithPrev: true
            },
            {
              kind: 'collection',
              title: `🏅 나의 분야별 칭찬 배지 (${earnedCnt} / ${PRAISE_BADGES.length})`,
              sub: earnedCnt >= PRAISE_BADGES.length ? '마을을 도우며 칭찬 배지를 모두 모았어요! 🎉' : '다양한 섬김에 참여해 배지를 모두 모아 보세요!',
              items: praiseItems,
              renderChunk: (chunk, withFooter) => `<div class="mp-jn-badges-grid">${chunk.join('')}</div>${withFooter ? badgeAllFooter : ''}`,
              footerHtml: badgeAllFooter,
              footerTitle: '🏅 칭찬 배지 10종 모두 달성!'
            }
          );
        } else {
          const list = Array.isArray(this.news) ? this.news : [];
          const mySt = this.getMyStats();
          const newsRows = list.map((n, idx) => {
            const isLatest = (idx === 0);
            const ik = this.getNewsIllustrationKey(n);
            return `
              <div class="mp-jn-news-item ${isLatest ? 'is-latest' : ''}">
                <span class="mp-jn-news-dot" aria-hidden="true"></span>
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <div class="mp-jn-illus-news rounded-lg bg-amber-50/90 border border-amber-200 p-0.5">${this.getJournalIllustration(ik)}</div>
                  <span class="mp-jn-card-sub font-bold text-slate-800 leading-snug">${n.text || ''}</span>
                </div>
                <span class="mp-jn-card-meta text-slate-500 whitespace-nowrap shrink-0 font-jua">${this._formatRelativeTime(n.ts)}</span>
              </div>
            `;
          });
          const emptyNewsHtml = `
            <div class="mp-jn-card bg-amber-50/90 text-center py-5 space-y-1.5">
              <div class="w-14 h-12 mx-auto">${this.getJournalIllustration('offer')}</div>
              <div class="mp-jn-card-title text-amber-950">💬 아직 소식이 없어요!</div>
              <p class="mp-jn-card-sub text-slate-600">나무·돌을 쌓거나 물건을 납품해 첫 소식을 만들어 보세요!</p>
            </div>
          `;
          const summaryFooter = list.length > 0
            ? `<div class="mt-1 p-2 rounded-xl bg-amber-100/80 border border-amber-300 text-center font-jua mp-jn-card-sub text-amber-950">📊 기록 누적: 총 소식 ${list.length}건 · 내 섬김 ${mySt.totalActions}회 · 보유 🪙${econ.availableTalents} 달란트 🌟</div>`
            : '';

          units.push({
            kind: 'collection',
            title: '📢 실시간 마을 소식 (LIVE)',
            sub: '🔴 실시간 LIVE · 친구들이 마을을 위해 어떤 일을 했는지 볼 수 있어요!',
            getSub: (ci) => (ci === 0 ? '🔴 실시간 LIVE · 새 소식이 실시간으로 올라와요!' : '친구들이 마을을 위해 어떤 일을 했는지 이어서 볼 수 있어요!'),
            items: newsRows,
            emptyHtml: emptyNewsHtml,
            renderChunk: (chunk, withFooter) => `<div class="mp-jn-news-list">${chunk.join('')}</div>${withFooter ? summaryFooter : ''}`,
            footerHtml: summaryFooter,
            footerTitle: '📊 실시간 마을 소식 요약'
          });
        }

        let pages = this._paginateJournalUnits(units, jModal, metrics.pageW, metrics.pageH);
        if (pages.length === 0) {
          pages = [{ title: '📖 마을 일지', sub: '함께 세워가는 우리 성경 마을!', html: '' }];
        }
        if (!isSingle && (pages.length % 2 !== 0)) {
          pages.push({ title: '📖 여백 메모', sub: '함께 세워가는 우리 성경 마을!', html: '' });
        }

        const totalViews = isSingle ? pages.length : Math.max(1, Math.ceil(pages.length / 2));
        this._journalViewCountByTab[tab] = totalViews;

        const rawLogical = Math.max(0, Number(this.journalPageByTab[tab]) || 0);
        const curView = Math.max(0, Math.min(totalViews - 1, isSingle ? rawLogical : Math.floor(rawLogical / 2)));
        this.journalPageByTab[tab] = isSingle ? curView : curView * 2;
        this._lastRenderedJournalSig = `${tab}:${isSingle ? '1' : '2'}:${this.journalPageByTab[tab]}`;

        const renderPageEl = (pageObj, sideCls) => `
          <section class="mp-jn-page ${sideCls}">
            <header class="mp-jn-page-hdr">
              <div class="min-w-0">
                <div class="mp-jn-page-title">${pageObj ? pageObj.title : ''}</div>
                ${pageObj && pageObj.sub ? `<div class="mp-jn-page-sub">${pageObj.sub}</div>` : ''}
              </div>
            </header>
            <div class="mp-jn-page-scroll">${pageObj ? pageObj.html : ''}</div>
          </section>
        `;

        const flipCls = this._journalFlipDir === 'next' ? 'is-flip-next' : (this._journalFlipDir === 'prev' ? 'is-flip-prev' : '');
        const hasNextSpread = (curView < totalViews - 1);
        if (isSingle) {
          const pObj = pages[curView];
          bodyEl.innerHTML = `
            <div class="mp-jn-spread ${flipCls}">
              <span class="mp-jn-ribbon" aria-hidden="true"></span>
              ${renderPageEl(pObj, 'mp-jn-page-left')}
            </div>
          `;
        } else {
          const leftObj = pages[curView * 2];
          const rightObj = pages[curView * 2 + 1];
          bodyEl.innerHTML = `
            <div class="mp-jn-spread ${flipCls}">
              <span class="mp-jn-ribbon" aria-hidden="true"></span>
              ${renderPageEl(leftObj, 'mp-jn-page-left')}
              ${renderPageEl(rightObj, `mp-jn-page-right${hasNextSpread ? ' has-next-page' : ''}`)}
            </div>
          `;
        }

        if (sameView && prevScrolls.length > 0) {
          const newScrolls = bodyEl.querySelectorAll('.mp-jn-page-scroll');
          newScrolls.forEach((el, idx) => {
            if (typeof prevScrolls[idx] === 'number' && prevScrolls[idx] > 0) el.scrollTop = prevScrolls[idx];
          });
        }

        const prevBtn = document.getElementById('mp-journal-prev-btn');
        const nextBtn = document.getElementById('mp-journal-next-btn');
        const edgePrev = document.getElementById('mp-journal-edge-prev');
        const edgeNext = document.getElementById('mp-journal-edge-next');
        const dotsEl = document.getElementById('mp-journal-page-dots');
        const indEl = document.getElementById('mp-journal-page-indicator');

        const atFirst = (curView <= 0);
        const atLast = (curView >= totalViews - 1);
        if (prevBtn) prevBtn.disabled = atFirst;
        if (nextBtn) nextBtn.disabled = atLast;
        if (edgePrev) {
          edgePrev.disabled = atFirst;
          edgePrev.classList.toggle('is-hidden', atFirst);
        }
        if (edgeNext) {
          edgeNext.disabled = atLast;
          edgeNext.classList.toggle('is-hidden', atLast);
        }
        if (dotsEl) {
          if (totalViews <= 1) {
            dotsEl.innerHTML = '';
          } else {
            const maxDots = 10;
            let start = 0;
            let end = totalViews;
            if (totalViews > maxDots) {
              start = Math.max(0, Math.min(totalViews - maxDots, curView - Math.floor(maxDots / 2)));
              end = start + maxDots;
            }
            const dotBtns = [];
            for (let vi = start; vi < end; vi++) {
              const actCls = (vi === curView) ? ' is-active' : '';
              dotBtns.push(
                `<button type="button" role="tab" aria-selected="${vi === curView ? 'true' : 'false'}" aria-label="${vi + 1}쪽 보기" onclick="window.MiracleMpVillage.setJournalPage(${vi})" class="mp-jn-page-dot${actCls}"></button>`
              );
            }
            dotsEl.innerHTML = dotBtns.join('');
          }
        }
        if (indEl) {
          indEl.textContent = isSingle
            ? `📖 ${curView + 1} / ${totalViews} 쪽`
            : `📖 ${curView + 1} / ${totalViews} 펼침`;
        }
        this.renderFootprintDetailOverlay();
      } finally {
        this._isRenderingJournal = false;
      }
    },

    renderFootprintDetailOverlay() {
      const overlay = document.getElementById('mp-journal-fp-overlay');
      if (!overlay) return;
      const fid = this.selectedFootprintId;
      const fp = fid && this.footprints ? this.footprints[fid] : null;
      const item = fid ? (PROJECTS[fid] || (fid === 'temple' ? TEMPLE_META : (fid === 'dorcas' ? DORCAS_META : DECORATIONS[fid]))) : null;
      if (!fid || !fp || !item) {
        overlay.classList.add('hidden');
        overlay.innerHTML = '';
        return;
      }
      const canLocate = Boolean(PROJECTS[fid] || fid === 'temple' || fid === 'dorcas' || DECORATIONS[fid]);
      overlay.innerHTML = `
        <div class="mp-jn-fp-dialog space-y-2.5 text-left">
          <div class="flex items-start justify-between gap-2 border-b border-amber-300 pb-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-12 h-10 rounded-xl bg-white border border-amber-300 p-1 shrink-0">${this.getJournalIllustration(fid)}</div>
              <div class="min-w-0">
                <div class="font-jua text-base sm:text-lg text-amber-950 truncate">${item.icon} ${item.name}</div>
                <span class="inline-block px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-950 font-jua text-[11px]">📖 ${item.verseRef}</span>
              </div>
            </div>
            <button type="button" onclick="window.MiracleMpVillage.closeFootprintDetail()"
                    class="mc-btn px-2.5 py-1 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 font-jua text-xs shrink-0">닫기 ✕</button>
          </div>
          <p class="text-xs sm:text-[13px] font-bold text-slate-700 leading-snug">${item.note}</p>
          <div class="p-3 rounded-2xl bg-white/95 border-2 border-amber-300 space-y-1 shadow-inner">
            <div class="font-jua text-xs sm:text-sm text-emerald-800">📜 ${item.verseRef}</div>
            <div class="text-xs sm:text-sm text-slate-800 leading-relaxed">${item.verseText}</div>
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <span class="text-[11px] font-bold text-amber-900">🙌 [${this.roomId}] 친구들과 함께 달성 (${fp.completedBy || '우리 방'})</span>
            ${canLocate ? `
              <button type="button" onclick="window.MiracleMpVillage.closeFootprintDetail({ silent: true }); window.MiracleMpVillage.locateBuilding('${fid}');"
                      class="mc-btn px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-jua text-xs shadow-sm">📍 현장으로 가기 →</button>
            ` : ''}
          </div>
        </div>
      `;
      overlay.classList.remove('hidden');
    },

    closeFootprintDetail(opts = {}) {
      const hadOpen = Boolean(this.selectedFootprintId);
      this.selectedFootprintId = null;
      const overlay = document.getElementById('mp-journal-fp-overlay');
      if (overlay) {
        overlay.classList.add('hidden');
        overlay.innerHTML = '';
      }
      if (hadOpen && !opts.silent) {
        if (typeof playSfx === 'function') playSfx('switch');
        const activeBtn = document.querySelector('#mp-journal-body [data-fp-card].ring-2');
        if (activeBtn) {
          activeBtn.classList.remove('border-emerald-500', 'ring-2', 'ring-emerald-300');
          activeBtn.classList.add('border-amber-300');
        }
      }
    },

    selectFootprint(pid) {
      this.selectedFootprintId = (this.selectedFootprintId === pid) ? null : pid;
      if (typeof playSfx === 'function') playSfx('switch');
      this.renderFootprintDetailOverlay();
      if (this.currentJournalTab === 'footprints') {
        const cards = document.querySelectorAll('#mp-journal-body [data-fp-card]');
        cards.forEach(btn => {
          const isSel = (btn.dataset.fpCard === this.selectedFootprintId);
          btn.classList.toggle('border-emerald-500', isSel);
          btn.classList.toggle('ring-2', isSel);
          btn.classList.toggle('ring-emerald-300', isSel);
          btn.classList.toggle('border-amber-300', !isSel);
        });
      }
    },

    _formatRelativeTime(ts) {
      if (!ts) return '방금 전';
      const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diff < 15) return '방금 전';
      if (diff < 60) return `${diff}초 전`;
      const mins = Math.floor(diff / 60);
      if (mins < 60) return `${mins}분 전`;
      return `${Math.floor(mins / 60)}시간 전`;
    },

    renderBulletinContent() {
      const econ = this.getEconomySummary();
      const tPill = document.getElementById('mp-bulletin-talents-pill');
      const sTxt = document.getElementById('mp-bulletin-save-text');
      const body = document.getElementById('mp-bulletin-body');
      if (tPill) tPill.textContent = `🪙 ${econ.availableTalents} 달란트 (누적 ${econ.totalEarned})`;
      if (sTxt) sTxt.textContent = this.getSyncStatusText();
      if (!body) return;

      const buildChips = PROJECT_ORDER.map(pid => {
        const p = PROJECTS[pid], pr = this.getBuildProgress(pid);
        return `<span class="px-2 py-0.5 rounded-full text-[11px] font-jua ${pr.completed ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-100 text-amber-950'}">${p.icon} ${p.name} ${pr.completed ? '완료' : pr.pct + '%'}</span>`;
      }).join('');
      const templeChip = `<span class="px-2 py-0.5 rounded-full text-[11px] font-jua ${econ.templeCompleted ? 'bg-yellow-300 text-amber-950' : 'bg-sky-100 text-sky-950'}">⛪ 성전 ${econ.templeStage}/${TEMPLE_MAX_STAGE}공정 (${econ.templePct}%)</span>`;
      const decorChips = DECOR_ORDER.map(did => {
        const d = DECORATIONS[did];
        const prog = this.getDecorProgress(did);
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-jua ${prog.completed ? 'bg-emerald-200 text-emerald-950' : 'bg-slate-200 text-slate-700'}">${d.icon} ${prog.completed ? '완성' : `${prog.count}/${prog.maxSteps}`}</span>`;
      }).join('');

      const newsList = (this.news.length === 0)
        ? '<div class="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-center text-xs font-jua text-amber-900">🌿 아직 등록된 마을 소식이 없어요. 건축·낚시·농사·납품으로 첫 소식을 만들어 보세요!</div>'
        : this.news.map(n => `
          <div class="p-2 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-800">${n.icon || '💬'} ${n.text}</span>
            <span class="text-[10px] text-slate-500 shrink-0">${this._formatRelativeTime(n.ts)}</span>
          </div>
        `).join('');

      body.innerHTML = `
        <div class="p-2.5 rounded-2xl bg-amber-50/90 border border-amber-300 flex flex-wrap gap-1.5">${buildChips}${templeChip}${decorChips}</div>
        <div class="space-y-1.5">${newsList}</div>
      `;
    },

    // =========================================================================
    // [온라인 멀티플레이 갈릴리 선착장 낚시 미니게임] (아침식사 미션 낚시 방식 이식)
    // - 힘 조절 투척(길게 눌러 멀리 던지기 → 빠른 입질) + 랜덤 초록 구간 타이밍 캐치
    // - 가방이 꽉 차거나 [✕ 그만하기] 클릭 시 즉시 선착장으로 복귀
    // =========================================================================
    ensureMpFishingUI() {
      let ui = document.getElementById('mp-fishing-ui');
      if (ui) return ui;

      ui = document.createElement('div');
      ui.id = 'mp-fishing-ui';
      ui.className = 'hidden fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[92%] max-w-[360px] bg-slate-900/90 border-2 border-sky-300 rounded-2xl p-3 text-white shadow-2xl backdrop-blur-sm flex flex-col gap-2';
      ui.innerHTML = `
        <div class="mp-fish-head flex items-center justify-between gap-2">
          <span id="mp-fish-phase" class="font-jua text-xs sm:text-sm text-sky-300 truncate">🎣 갈릴리 선착장 낚시</span>
          <div class="flex items-center gap-1.5 shrink-0">
            <span id="mp-fish-count" class="px-2 py-0.5 rounded-full bg-sky-400 text-slate-950 font-jua text-[11px]">🐟 0 / 8</span>
            <button type="button" onclick="if(window.MiracleMpVillage) window.MiracleMpVillage.stopFishingMinigame();"
                    class="px-2 py-0.5 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-100 font-jua text-[11px]">✕ 그만하기</button>
          </div>
        </div>
        <p id="mp-fish-hint" class="text-[11px] sm:text-xs text-slate-100 leading-snug text-center">버튼을 길게 누를수록 멀리 던져 물고기가 더 빨리 잡혀요!</p>

        <div id="mp-fish-cast-wrap" class="flex flex-col gap-1">
          <div class="mp-fish-cast-track w-full h-4 rounded-full bg-slate-800 border border-slate-500 overflow-hidden relative">
            <div id="mp-fish-power-bar" class="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-400" style="width: 0%;"></div>
            <span id="mp-fish-power-label" class="absolute inset-0 flex items-center justify-center font-jua text-[10px] text-white drop-shadow">투척 힘 0%</span>
          </div>
          <div class="mp-fish-sub-hint flex justify-between text-[10px] text-slate-300 px-1">
            <span>가까이 (느린 입질)</span>
            <span class="text-amber-300 font-bold">멀리 던질수록 잘 잡혀요! 🌊</span>
          </div>
        </div>

        <div id="mp-fish-bite-wrap" class="hidden flex flex-col gap-1">
          <div class="mp-fish-bite-track w-full h-6 rounded-full bg-slate-800 border-2 border-amber-300 overflow-hidden relative">
            <div id="mp-fish-zone" class="absolute top-0 bottom-0 bg-emerald-400/85 border-x-2 border-white" style="left: 35%; width: 24%;"></div>
            <div id="mp-fish-needle" class="absolute top-0 bottom-0 w-2 -ml-1 bg-rose-500 border border-white rounded-full shadow" style="left: 10%;"></div>
          </div>
          <div class="mp-fish-sub-hint text-[10px] text-center text-emerald-300 font-jua">⚡ 빨간 바늘이 초록 구간에 들어왔을 때 버튼을 누르세요!</div>
        </div>

        <button id="mp-fish-action-btn" type="button"
                onpointerdown="if(window.MiracleMpVillage) window.MiracleMpVillage.mpFishingPointerDown(event);"
                onpointerup="if(window.MiracleMpVillage) window.MiracleMpVillage.mpFishingPointerUp(event);"
                onpointercancel="if(window.MiracleMpVillage) window.MiracleMpVillage.mpFishingPointerUp(event);"
                onclick="if(window.MiracleMpVillage) window.MiracleMpVillage.mpFishingClickFallback(event);"
                class="mc-btn w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none">
          🎣 꾹 눌러서 낚시줄 던지기
        </button>
      `;
      document.body.appendChild(ui);

      if (!this._mpFishKeyBound) {
        this._mpFishKeyBound = true;
        window.addEventListener('keydown', (e) => {
          if (e.code !== 'Space' || e.repeat) return;
          if (!this.mpFishing || !this.mpFishing.active) return;
          if (typeof miracleDialogState !== 'undefined' && miracleDialogState && miracleDialogState.active) return;
          e.preventDefault();
          if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
          if (this.mpFishing.phase === 'cast_ready') this.mpFishingCastStart();
          else this.mpFishingAction();
        }, true);
        window.addEventListener('keyup', (e) => {
          if (e.code !== 'Space') return;
          if (!this.mpFishing || !this.mpFishing.active) return;
          if (this.mpFishing.phase === 'charging') {
            e.preventDefault();
            this.mpFishingCastRelease();
          }
        }, true);
      }
      return ui;
    },

    syncMpFishingUI() {
      const ui = document.getElementById('mp-fishing-ui');
      const fs = this.mpFishing;
      if (!ui) return;
      if (!fs || !fs.active) {
        ui.classList.add('hidden');
        return;
      }
      ui.classList.remove('hidden');

      const phaseEl = document.getElementById('mp-fish-phase');
      const countEl = document.getElementById('mp-fish-count');
      const hintEl = document.getElementById('mp-fish-hint');
      const castWrap = document.getElementById('mp-fish-cast-wrap');
      const biteWrap = document.getElementById('mp-fish-bite-wrap');
      const powerBar = document.getElementById('mp-fish-power-bar');
      const powerLbl = document.getElementById('mp-fish-power-label');
      const zoneEl = document.getElementById('mp-fish-zone');
      const needleEl = document.getElementById('mp-fish-needle');
      const btn = document.getElementById('mp-fish-action-btn');

      if (countEl) countEl.textContent = `🐟 ${this.bag.fish || 0} / ${GOODS_META.fish.maxCarry}`;
      const isCastPhase = (fs.phase !== 'bite_timing');
      const isBitePhase = (fs.phase === 'bite_timing');
      if (castWrap) castWrap.classList.toggle('hidden', !isCastPhase);
      if (biteWrap) biteWrap.classList.toggle('hidden', !isBitePhase);

      if (isCastPhase) {
        const pPct = Math.round(Math.max(0, Math.min(1, fs.power)) * 100);
        if (powerBar) powerBar.style.width = `${pPct}%`;
        if (powerLbl) {
          powerLbl.textContent = (fs.phase === 'waiting_bite')
            ? `🌊 ${fs.castDist.toFixed(1)}m 투척 완료! 입질 기다리는 중...`
            : `투척 힘 ${pPct}% (${(6 + fs.power * 16).toFixed(1)}m)`;
        }
      }

      if (fs.phase === 'cast_ready') {
        if (phaseEl) phaseEl.textContent = '🎣 갈릴리 선착장 낚시';
        if (hintEl) {
          hintEl.textContent = '버튼을 길게 누를수록 멀리 던져 물고기가 더 빨리·잘 잡혀요!';
        }
        if (btn) {
          btn.disabled = false;
          btn.textContent = '🎣 꾹 눌러서 낚시줄 던지기';
          btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none';
        }
      } else if (fs.phase === 'charging') {
        if (phaseEl) phaseEl.textContent = '💪 투척 힘 모으는 중...';
        if (hintEl) hintEl.textContent = '게이지가 높을 때 버튼에서 손을 떼어 멀리 던지세요!';
        if (btn) {
          btn.disabled = false;
          btn.textContent = '🌊 지금 떼어서 던지기!';
          btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-amber-400 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none';
        }
      } else if (fs.phase === 'casting' || fs.phase === 'waiting_bite') {
        if (phaseEl) phaseEl.textContent = '🌊 입질 기다리는 중...';
        if (hintEl) {
          hintEl.textContent = (fs.power >= 0.72
            ? `✨ ${fs.castDist.toFixed(1)}m 깊은 바다에 투척! 대어가 곧 물어요!`
            : `🌊 ${fs.castDist.toFixed(1)}m 지점에서 찌가 흔들리기를 기다리는 중...`);
        }
        if (btn) {
          btn.disabled = true;
          btn.textContent = '⏳ 찌가 흔들리길 기다리는 중...';
          btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-slate-600 border-2 border-slate-400 text-slate-200 font-jua text-sm sm:text-base shadow select-none touch-none opacity-80';
        }
      } else if (fs.phase === 'bite_timing') {
        if (phaseEl) phaseEl.textContent = '❗ 입질이다!! 타이밍을 맞추세요!';
        if (hintEl) hintEl.textContent = '움직이는 바늘이 초록 구간 안에 들어올 때 버튼을 누르세요!';
        if (zoneEl) {
          zoneEl.style.left = `${fs.zoneLeft.toFixed(1)}%`;
          zoneEl.style.width = `${fs.zoneWidth.toFixed(1)}%`;
        }
        if (needleEl) needleEl.style.left = `${fs.needlePos.toFixed(1)}%`;
        if (btn) {
          btn.disabled = false;
          btn.textContent = '⚡ 지금 당기기! (물고기 잡기)';
          btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 border-2 border-white text-slate-950 font-jua text-sm sm:text-base shadow-lg select-none touch-none animate-pulse';
        }
      } else if (fs.phase === 'fish_caught') {
        const caughtQty = fs.lastCaughtQty || 1;
        if (phaseEl) phaseEl.textContent = '🐟✨ 월척! 물고기를 잡았어요!';
        if (hintEl) {
          hintEl.textContent = `갈릴리 물고기 ${caughtQty}마리 획득! (가방 ${this.bag.fish || 0}/${GOODS_META.fish.maxCarry})`;
        }
        if (btn) {
          btn.disabled = true;
          btn.textContent = caughtQty > 1 ? `🎉 물고기 ${caughtQty}마리 획득!` : '🎉 물고기 획득!';
          btn.className = 'mc-btn w-full py-2.5 rounded-xl bg-emerald-500 border-2 border-amber-200 text-white font-jua text-sm sm:text-base shadow select-none touch-none';
        }
      }
    },

    startFishingMinigame() {
      if (!this.isActivityUnlocked('fishing')) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast('🔒 먼저 마을의 [🐟 생선 가게]를 완공해야 낚시가 열려요!');
        return { ok: false, reason: 'locked' };
      }
      if ((this.bag.fish || 0) >= GOODS_META.fish.maxCarry) {
        if (typeof playSfx === 'function') playSfx('wrong');
        if (typeof showToast === 'function') showToast(`🎒 물고기를 가득(${GOODS_META.fish.maxCarry}마리) 잡았어요! 생선 가게에 납품해 보세요!`);
        return { ok: false, reason: 'bag_full' };
      }
      if (this.mpFishing && this.mpFishing.active) return { ok: true, already: true };

      this.ensureMpFishingUI();
      const savedCameraViewMode = (typeof window.globalCameraViewMode === 'string') ? window.globalCameraViewMode : 'default';
      if (typeof window.setGlobalCameraViewMode === 'function') {
        window.setGlobalCameraViewMode('default');
      }
      if (typeof window.setPlayerMeshVisibilityForCamera === 'function') {
        window.setPlayerMeshVisibilityForCamera(false);
      }

      const fp = ACTIVITY_SPOTS.fishing.pos;
      const standX = fp.x - 0.5;
      const standZ = fp.z - 0.4;
      const standY = 0.36;
      const returnPos = (typeof playerPos !== 'undefined' && playerPos) ? playerPos.clone() : new THREE.Vector3(fp.x + 2.5, standY, fp.z);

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
      const harvWrap = document.getElementById('mp-harvest-btn-wrap');
      if (harvWrap) harvWrap.classList.add('hidden');

      if (typeof joyX !== 'undefined') joyX = 0;
      if (typeof joyY !== 'undefined') joyY = 0;
      if (typeof currentMoveSpeed !== 'undefined') currentMoveSpeed = 0;
      if (typeof keys !== 'undefined' && keys) Object.keys(keys).forEach(k => { keys[k] = false; });

      if (typeof playerPos !== 'undefined' && playerPos) {
        playerPos.set(standX, standY, standZ);
      }
      if (typeof playerFacing !== 'undefined') playerFacing = -Math.PI * 0.5;
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.position.set(standX, standY, standZ);
        playerGroup.rotation.y = -Math.PI * 0.5;
      }

      const rodMesh = (typeof createFishingRodMesh === 'function')
        ? createFishingRodMesh(0.95)
        : createLowPolyMesh(new THREE.CylinderGeometry(0.03, 0.05, 3.2, 5), '#92400e', 0, 1.6, 0, false);
      rodMesh.position.set(0.02, -0.45, 0.14);
      rodMesh.rotation.x = 0.85;
      if (typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.rArm) {
        playerLimbs.rArm.add(rodMesh);
        playerLimbs.rArm.rotation.x = -0.85;
      } else if (typeof worldGroup !== 'undefined' && worldGroup) {
        rodMesh.position.set(standX - 0.5, standY + 1.2, standZ);
        rodMesh.rotation.z = Math.PI * 0.35;
        worldGroup.add(rodMesh);
      }
      const rodTipNode = (rodMesh.userData && rodMesh.userData.tipNode) ? rodMesh.userData.tipNode : rodMesh;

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
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(bobberGrp);

      const lineMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 1.0, 4),
        new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
      );
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(lineMesh);

      const leapFish = (typeof window.createLowPolyFishMesh === 'function')
        ? window.createLowPolyFishMesh(null, 1.05, 1)
        : (() => {
            const g = new THREE.Group();
            g.add(createLowPolyMesh(new THREE.DodecahedronGeometry(0.28, 0), '#38bdf8', 0, 0, 0, false));
            return g;
          })();
      leapFish.visible = false;
      if (typeof worldGroup !== 'undefined' && worldGroup) worldGroup.add(leapFish);

      if (this.fishingBobber) this.fishingBobber.visible = false;
      if (this.fishingRing) this.fishingRing.visible = false;

      this.mpFishing = {
        active: true,
        phase: 'cast_ready',
        power: 0,
        powerDir: 1,
        isCharging: false,
        castDist: 0,
        castTargetX: standX - 10,
        castTargetZ: standZ,
        castAnimTimer: 0,
        biteWaitTimer: 0,
        zoneLeft: 35,
        zoneWidth: 24,
        needlePos: 15,
        needleDir: 1,
        needleSpeed: 84,
        biteTimeout: 0,
        catchAnimTimer: 0,
        standPos: new THREE.Vector3(standX, standY, standZ),
        returnPos,
        savedCameraViewMode,
        savedHud,
        rodMesh,
        rodTipNode,
        bobberGrp,
        bobRipple,
        lineMesh,
        leapFish
      };
      this.syncMpFishingUI();
      if (typeof playSfx === 'function') playSfx('switch');
      if (typeof showToast === 'function') showToast('🎣 갈릴리 선착장에서 낚시를 시작해요! 버튼을 길게 눌러 힘차게 던져 보세요!');
      return { ok: true };
    },

    stopFishingMinigame(opts = {}) {
      const fs = this.mpFishing;
      if (!fs) return;
      const restoreCamMode = fs.savedCameraViewMode || null;
      fs.active = false;
      this.mpFishing = null;
      if (fs.rodMesh && fs.rodMesh.parent) fs.rodMesh.parent.remove(fs.rodMesh);
      if (fs.bobberGrp && fs.bobberGrp.parent) fs.bobberGrp.parent.remove(fs.bobberGrp);
      if (fs.lineMesh && fs.lineMesh.parent) fs.lineMesh.parent.remove(fs.lineMesh);
      if (fs.leapFish && fs.leapFish.parent) fs.leapFish.parent.remove(fs.leapFish);
      if (this.fishingBobber) this.fishingBobber.visible = true;
      if (this.fishingRing) this.fishingRing.visible = true;

      if (typeof playerLimbs !== 'undefined' && playerLimbs) {
        if (playerLimbs.rArm) { playerLimbs.rArm.rotation.x = 0; playerLimbs.rArm.rotation.z = 0; }
        if (playerLimbs.lArm) { playerLimbs.lArm.rotation.x = 0; playerLimbs.lArm.rotation.z = 0; }
        if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = 0;
        if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = 0;
      }

      if (fs.savedHud) {
        const joyEl = document.getElementById('joystick-zone');
        const camBar = document.getElementById('cam-bottom-bar');
        const actEl = document.getElementById('action-zone');
        if (joyEl) joyEl.style.display = fs.savedHud.joy || 'block';
        if (camBar) camBar.style.display = fs.savedHud.camBar || 'flex';
        if (actEl) actEl.style.display = fs.savedHud.act || 'flex';
      }
      if (!opts.skipReposition && fs.returnPos && typeof playerPos !== 'undefined' && playerPos) {
        playerPos.copy(fs.returnPos);
        if (typeof playerGroup !== 'undefined' && playerGroup) playerGroup.position.copy(playerPos);
      }
      const ui = document.getElementById('mp-fishing-ui');
      if (ui) ui.classList.add('hidden');
      if (restoreCamMode && typeof window.setGlobalCameraViewMode === 'function') {
        window.setGlobalCameraViewMode(restoreCamMode);
      }
      if (!opts.skipCamSnap && typeof snapCameraToPlayer === 'function') snapCameraToPlayer();
      if (window.MiracleMultiplayer && typeof window.MiracleMultiplayer.syncHUD === 'function') {
        window.MiracleMultiplayer.syncHUD();
      }
    },

    mpFishingCastStart() {
      const fs = this.mpFishing;
      if (!fs || !fs.active || fs.phase !== 'cast_ready') return;
      fs.phase = 'charging';
      fs.isCharging = true;
      fs.power = 0.06;
      fs.powerDir = 1;
      if (typeof playSfx === 'function') playSfx('switch');
      this.syncMpFishingUI();
    },

    mpFishingCastRelease(forcedPower) {
      const fs = this.mpFishing;
      if (!fs || !fs.active || (fs.phase !== 'charging' && forcedPower === undefined)) return;
      fs.isCharging = false;
      if (typeof forcedPower === 'number') {
        fs.power = Math.max(0.05, Math.min(1.0, forcedPower));
      }
      fs.castDist = 6.0 + fs.power * 16.0;
      fs.castTargetX = fs.standPos.x - fs.castDist;
      fs.castTargetZ = fs.standPos.z + (Math.random() - 0.5) * 2.4;
      fs.castAnimTimer = 0;
      fs.phase = 'casting';

      if (fs.power >= 0.72) {
        fs.biteWaitTimer = 0.95 + Math.random() * 0.95;
      } else if (fs.power >= 0.38) {
        fs.biteWaitTimer = 2.0 + Math.random() * 1.3;
      } else {
        fs.biteWaitTimer = 3.6 + Math.random() * 1.8;
      }
      if (typeof playSfx === 'function') playSfx('jump');
      this.syncMpFishingUI();
    },

    mpFishingAction() {
      const fs = this.mpFishing;
      if (!fs || !fs.active) return;
      if (fs.phase === 'bite_timing') {
        const inZone = (fs.needlePos >= fs.zoneLeft && fs.needlePos <= (fs.zoneLeft + fs.zoneWidth));
        if (inZone) {
          const remainCap = Math.max(0, GOODS_META.fish.maxCarry - (Number(this.bag.fish) || 0));
          const caughtQty = Math.min(1, remainCap);
          this.bag.fish = (Number(this.bag.fish) || 0) + caughtQty;
          if (caughtQty > 0) this.recordHarvestOrder('fish');
          fs.lastCaughtQty = caughtQty;
          const rec = this._ensureContribRecord(this.getMyPlayerKey(), this.getMyPlayerName());
          rec.resetEpoch = this.resetEpoch;
          rec.actions.fish = (rec.actions.fish || 0) + 1;
          rec.updatedAt = Date.now();
          this.contribDirty = true;
          this._syncAfterLocalMutation();

          fs.phase = 'fish_caught';
          fs.catchAnimTimer = 0;
          if (fs.bobberGrp) fs.bobberGrp.visible = false;
          if (fs.lineMesh) fs.lineMesh.visible = false;
          if (fs.leapFish) {
            fs.leapFish.visible = true;
            fs.leapFish.position.set(fs.castTargetX, -0.25, fs.castTargetZ);
          }
          if (typeof playSfx === 'function') playSfx('rescue');
          if (typeof showToast === 'function') {
            showToast(`🐟✨ 싱싱한 갈릴리 물고기 ${caughtQty}마리 낚시 성공! (가방 🐟${this.bag.fish}/${GOODS_META.fish.maxCarry})`);
          }
          this.syncMpFishingUI();
        } else {
          if (typeof playSfx === 'function') playSfx('wrong');
          fs.phase = 'cast_ready';
          fs.power = 0;
          if (fs.bobberGrp) fs.bobberGrp.visible = false;
          if (fs.lineMesh) fs.lineMesh.visible = false;
          if (typeof showToast === 'function') showToast('💨 앗, 바늘이 초록 구간을 벗어나 물고기가 도망쳤어요! 다시 던져 보세요!');
          this.syncMpFishingUI();
        }
      }
    },

    mpFishingPointerDown(ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      this._mpFishHandledPointer = true;
      const fs = this.mpFishing;
      if (!fs || !fs.active) return;
      if (fs.phase === 'cast_ready') {
        this.mpFishingCastStart();
      } else {
        this.mpFishingAction();
      }
    },

    mpFishingPointerUp(ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      const fs = this.mpFishing;
      if (fs && fs.active && fs.phase === 'charging') {
        this.mpFishingCastRelease();
      }
    },

    mpFishingClickFallback() {
      if (this._mpFishHandledPointer) {
        this._mpFishHandledPointer = false;
        return;
      }
      const fs = this.mpFishing;
      if (!fs || !fs.active) return;
      if (fs.phase === 'cast_ready') {
        this.mpFishingCastStart();
        this.mpFishingCastRelease(0.65);
      } else if (fs.phase === 'charging') {
        this.mpFishingCastRelease();
      } else {
        this.mpFishingAction();
      }
    },

    updateFishingFrame(rawDt, now) {
      const fs = this.mpFishing;
      if (!fs || !fs.active) return;
      const dt = Math.min(Math.max(rawDt || 0.016, 0.001), 0.05);
      const tSec = (now || performance.now()) * 0.001;

      if (typeof playerPos !== 'undefined' && playerPos) playerPos.copy(fs.standPos);
      if (typeof playerFacing !== 'undefined') playerFacing = -Math.PI * 0.5;
      if (typeof playerGroup !== 'undefined' && playerGroup) {
        playerGroup.position.copy(fs.standPos);
        playerGroup.rotation.y = -Math.PI * 0.5;
      }
      if (typeof window.setPlayerMeshVisibilityForCamera === 'function' && typeof playerLimbs !== 'undefined' && playerLimbs && playerLimbs.torso && !playerLimbs.torso.visible) {
        window.setPlayerMeshVisibilityForCamera(false);
      }
      window.__ep4SkipArmAnimThisFrame = true;

      const setArms = (rArmX, lArmX = -0.40, rElbowX = -0.25, lElbowX = -0.20) => {
        if (typeof playerLimbs === 'undefined' || !playerLimbs) return;
        if (playerLimbs.rArm) { playerLimbs.rArm.rotation.x = rArmX; playerLimbs.rArm.rotation.z = 0; }
        if (playerLimbs.lArm) { playerLimbs.lArm.rotation.x = lArmX; playerLimbs.lArm.rotation.z = 0; }
        if (playerLimbs.rElbow) playerLimbs.rElbow.rotation.x = rElbowX;
        if (playerLimbs.lElbow) playerLimbs.lElbow.rotation.x = lElbowX;
      };

      const getLiveTipPos = () => {
        if (typeof playerGroup !== 'undefined' && playerGroup && typeof playerGroup.updateMatrixWorld === 'function') {
          playerGroup.updateMatrixWorld(true);
        }
        const tipV = new THREE.Vector3(fs.standPos.x - 2.35, fs.standPos.y + 3.4, fs.standPos.z);
        if (fs.rodTipNode && typeof fs.rodTipNode.getWorldPosition === 'function') {
          fs.rodTipNode.getWorldPosition(tipV);
        }
        return tipV;
      };

      const syncLine = (bobX, bobY, bobZ) => {
        if (!fs.lineMesh) return;
        const tipV = getLiveTipPos();
        const targetY = bobY + 0.14;
        const dx = bobX - tipV.x, dy = targetY - tipV.y, dz = bobZ - tipV.z;
        const len = Math.max(0.15, Math.hypot(dx, dy, dz));
        fs.lineMesh.visible = true;
        fs.lineMesh.position.set((tipV.x + bobX) * 0.5, (tipV.y + targetY) * 0.5, (tipV.z + bobZ) * 0.5);
        fs.lineMesh.scale.set(1, len, 1);
        fs.lineMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
      };

      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const isLandscape = aspect >= 1.15;
      if (typeof camera !== 'undefined' && camera) {
        const camTarget = isLandscape
          ? new THREE.Vector3(fs.standPos.x + 6.6, fs.standPos.y + 4.9, fs.standPos.z + 9.2)
          : new THREE.Vector3(fs.standPos.x + 6.8, fs.standPos.y + 5.6, fs.standPos.z + 7.2);
        const lookX = (fs.phase === 'waiting_bite' || fs.phase === 'bite_timing')
          ? (isLandscape ? (fs.standPos.x - Math.min(7.8, fs.castDist * 0.42)) : (fs.standPos.x + fs.castTargetX) * 0.5)
          : (isLandscape ? (fs.standPos.x - 4.2) : (fs.standPos.x - 6.0));
        const lookY = isLandscape
          ? ((fs.phase === 'waiting_bite' || fs.phase === 'bite_timing') ? (fs.standPos.y + 0.65) : (fs.standPos.y + 0.85))
          : (fs.standPos.y + 0.6);
        camera.position.lerp(camTarget, Math.min(1, dt * 4.5));
        camera.lookAt(lookX, lookY, fs.standPos.z);
      }

      if (fs.phase === 'cast_ready') {
        setArms(-0.88 + Math.sin(tSec * 2.2) * 0.03, -0.46, -0.22, -0.18);
        const tipV = getLiveTipPos();
        const hx = tipV.x - 0.15;
        const hy = Math.max(-0.22, tipV.y - 1.55 + Math.sin(tSec * 2.5) * 0.05);
        const hz = tipV.z + Math.cos(tSec * 2.0) * 0.06;
        if (fs.bobberGrp) { fs.bobberGrp.visible = true; fs.bobberGrp.position.set(hx, hy, hz); }
        syncLine(hx, hy, hz);
      } else if (fs.phase === 'charging') {
        fs.power += fs.powerDir * dt * 1.15;
        if (fs.power >= 1.0) { fs.power = 1.0; fs.powerDir = -1; }
        else if (fs.power <= 0.05) { fs.power = 0.05; fs.powerDir = 1; }
        setArms(-0.88 - fs.power * 1.18, -0.50 - fs.power * 0.38, -0.35 - fs.power * 0.25, -0.22);
        const tipV = getLiveTipPos();
        const hx = tipV.x + 0.25 * fs.power;
        const hy = Math.max(-0.15, tipV.y - 1.25);
        if (fs.bobberGrp) { fs.bobberGrp.visible = true; fs.bobberGrp.position.set(hx, hy, tipV.z); }
        syncLine(hx, hy, tipV.z);
      } else if (fs.phase === 'casting') {
        fs.castAnimTimer += dt;
        const u = Math.min(1, fs.castAnimTimer / 0.55);
        const easeU = 1 - Math.pow(1 - u, 3);
        setArms(
          THREE.MathUtils.lerp(-2.02, -0.45, easeU),
          THREE.MathUtils.lerp(-0.85, -0.35, easeU),
          THREE.MathUtils.lerp(-0.55, -0.15, easeU),
          -0.18
        );
        const tipV = getLiveTipPos();
        const bx = THREE.MathUtils.lerp(tipV.x, fs.castTargetX, u);
        const bz = THREE.MathUtils.lerp(tipV.z, fs.castTargetZ, u);
        const by = THREE.MathUtils.lerp(tipV.y, -0.34, u) + Math.sin(u * Math.PI) * (1.8 + fs.power * 2.2);
        if (fs.bobberGrp) { fs.bobberGrp.visible = true; fs.bobberGrp.position.set(bx, by, bz); }
        syncLine(bx, by, bz);
        if (u >= 1) {
          fs.phase = 'waiting_bite';
          if (typeof playSfx === 'function') playSfx('step');
        }
      } else if (fs.phase === 'waiting_bite') {
        setArms(-0.78 + Math.sin(tSec * 2.1) * 0.04, -0.42, -0.24, -0.18);
        fs.biteWaitTimer -= dt;
        const bobY = -0.34 + Math.sin(tSec * 3.8) * 0.06;
        if (fs.bobberGrp) { fs.bobberGrp.visible = true; fs.bobberGrp.position.set(fs.castTargetX, bobY, fs.castTargetZ); }
        if (fs.bobRipple) {
          const rs = 0.9 + ((tSec * 0.8) % 1.0) * 1.4;
          fs.bobRipple.scale.set(rs, rs, 1);
        }
        syncLine(fs.castTargetX, bobY, fs.castTargetZ);
        if (fs.biteWaitTimer <= 0) {
          fs.zoneWidth = 24;
          fs.zoneLeft = 10 + Math.random() * (80 - fs.zoneWidth);
          fs.needleSpeed = 72 + Math.random() * 44;
          fs.needlePos = Math.random() < 0.5 ? 4 : 96;
          fs.needleDir = fs.needlePos < 50 ? 1 : -1;
          fs.biteTimeout = 7.5;
          fs.phase = 'bite_timing';
          if (typeof playSfx === 'function') playSfx('clock');
          if (typeof showToast === 'function') {
            showToast('❗ 입질이 왔어요!! 초록 구간에 바늘이 올 때 당기세요!');
          }
        }
      } else if (fs.phase === 'bite_timing') {
        setArms(-0.86 + Math.sin(tSec * 24.0) * 0.16, -0.52 + Math.cos(tSec * 20.0) * 0.08, -0.30, -0.22);
        fs.biteTimeout -= dt;
        fs.needlePos += fs.needleDir * fs.needleSpeed * dt;
        if (fs.needlePos >= 98) { fs.needlePos = 98; fs.needleDir = -1; }
        else if (fs.needlePos <= 2) { fs.needlePos = 2; fs.needleDir = 1; }
        const plungeY = -0.48 + Math.sin(tSec * 22.0) * 0.14;
        if (fs.bobberGrp) fs.bobberGrp.position.set(fs.castTargetX, plungeY, fs.castTargetZ);
        if (fs.bobRipple) {
          const rs = 1.2 + Math.abs(Math.sin(tSec * 8)) * 1.5;
          fs.bobRipple.scale.set(rs, rs, 1);
        }
        syncLine(fs.castTargetX, plungeY, fs.castTargetZ);
        if (fs.biteTimeout <= 0) {
          if (typeof playSfx === 'function') playSfx('wrong');
          fs.phase = 'cast_ready';
          fs.power = 0;
          if (fs.bobberGrp) fs.bobberGrp.visible = false;
          if (fs.lineMesh) fs.lineMesh.visible = false;
          if (typeof showToast === 'function') showToast('💨 물고기가 미끼만 먹고 도망쳤어요! 다시 던져 보세요!');
        }
      } else if (fs.phase === 'fish_caught') {
        fs.catchAnimTimer += dt;
        const u = Math.min(1, fs.catchAnimTimer / 1.05);
        const liftU = Math.min(1, u * 2.2);
        setArms(
          THREE.MathUtils.lerp(-0.86, -1.92, liftU),
          THREE.MathUtils.lerp(-0.52, -1.10, liftU),
          -0.36, -0.25
        );
        if (fs.leapFish) {
          const fx = THREE.MathUtils.lerp(fs.castTargetX, fs.standPos.x, u);
          const fz = THREE.MathUtils.lerp(fs.castTargetZ, fs.standPos.z, u);
          const fy = THREE.MathUtils.lerp(-0.2, fs.standPos.y + 1.2, u) + Math.sin(u * Math.PI) * 3.4;
          fs.leapFish.position.set(fx, fy, fz);
          fs.leapFish.rotation.z = Math.sin(tSec * 16) * 0.4;
          fs.leapFish.rotation.y += dt * 5;
        }
        if (u >= 1) {
          if (fs.leapFish) fs.leapFish.visible = false;
          if ((this.bag.fish || 0) >= GOODS_META.fish.maxCarry) {
            if (typeof showToast === 'function') showToast(`🎒 물고기를 가득(${GOODS_META.fish.maxCarry}마리) 잡았어요! 생선 가게에 납품해 보세요!`);
            this.stopFishingMinigame();
            return;
          }
          fs.phase = 'cast_ready';
          fs.power = 0;
          setArms(-0.88, -0.46, -0.22, -0.18);
        }
      }
      this.syncMpFishingUI();
    }
  };

  window.MiracleMpVillage = MiracleMpVillage;
})();
