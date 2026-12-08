/* Super Dodo — a plantain space arcade game.
   Plain canvas, no libraries. Fixed 60 Hz simulation so it plays the same on 60/90/120 Hz phones. */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Save data
  // ---------------------------------------------------------------------------
  const SAVE_KEY = 'super_dodo_v2';
  const old = JSON.parse(localStorage.getItem('super_dodo_save') || 'null');
  const save = Object.assign(
    {
      best: 0, cubes: 0, cowries: 0,
      unlocked: ['dodo'], skin: 'dodo',
      skinLevels: {},
      attachments: [], loadout: [],
      sound: true, haptics: true, runs: 0,
      gyro: false, gyroSens: 'med', gyroInvert: false,
      username: '', pin: '',
      pepperLvl: 0, emuLvl: 0, partyLvl: 0,
      economyVersion: 1
    },
    old ? { best: old.bestScore || 0, cowries: old.totalCowries || 0 } : {},
    JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
  );
  if (!Array.isArray(save.unlocked)) save.unlocked = ['dodo'];
  if (!save.skinLevels || typeof save.skinLevels !== 'object') save.skinLevels = {};
  if (!Array.isArray(save.attachments)) save.attachments = [];
  if (!Array.isArray(save.loadout)) save.loadout = [];
  save.cubes = Math.max(0, Math.floor(Number(save.cubes) || 0));
  save.cowries = Math.max(0, Math.floor(Number(save.cowries) || 0));
  if (typeof save.gyro !== 'boolean') save.gyro = false;
  if (!['low', 'med', 'high'].includes(save.gyroSens)) save.gyroSens = 'med';
  if (typeof save.gyroInvert !== 'boolean') save.gyroInvert = false;
  if (typeof save.tutDone !== 'boolean') {
    save.tutDone = Boolean(save.runs > 0 || save.best > 0);
  }
  // Economy v2 reset: revert all pre-rebalance purchases while keeping wallet (Cubes & Cowries) and scores
  const ECONOMY_VERSION = 2;
  if ((Number(save.economyVersion) || 1) < ECONOMY_VERSION) {
    save.unlocked = ['dodo'];
    save.skin = 'dodo';
    save.skinLevels = {};
    save.attachments = [];
    save.loadout = [];
    save.pepperLvl = 0;
    save.emuLvl = 0;
    save.partyLvl = 0;
    save.economyVersion = ECONOMY_VERSION;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }
  // One-time rollback of Doma's pre-rebalance 70,846 multi-shield score back to 47,732
  if ((save.username || '').trim().toLowerCase() === 'doma' && save.best === 70846) {
    save.best = 47732;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }

  // Everyday Power-Up upgrades are bought with Dodo Cubes (Coins)
  const PEPPER_COSTS = [1500, 3800, 8000, 15000, 28000];
  const EMU_COSTS = [1800, 4400, 9200, 17000, 32000];
  const PARTY_COSTS = [2200, 5200, 11000, 20000, 36000];
  const pepperMax = () => 300 + (save.pepperLvl || 0) * 120; // 5s -> 15s
  const emuMax = () => 360 + (save.emuLvl || 0) * 96;       // 6s -> 14s
  const partyMax = () => 480 + (save.partyLvl || 0) * 96;   // 8s -> 16s
  const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------------------
  // Content: 18 Upgradeable Plantain Ships (Lv. 1 -> Lv. 3 Long-Term Progression)
  // ---------------------------------------------------------------------------
  const SKINS = [
    {
      id: 'dodo', name: 'Golden Dodo', tag: 'Street Classic',
      desc: 'Classic sweet fried plantain with a lucky golden crust.',
      cost: 0, currency: 'cubes',
      levels: [
        { slots: 1, cubeBonusChance: 0.05, label: '+5% bonus Dodo Cube chance' },
        { slots: 1, cubeBonusChance: 0.15, label: '+15% bonus Dodo Cube chance' },
        { slots: 1, cubeBonusChance: 0.28, scoreMult: 1.05, label: '+28% bonus Cubes & +5% score' }
      ],
      upCosts: [
        { cost: 1800, currency: 'cubes' },
        { cost: 4500, currency: 'cubes' }
      ],
      core: '#ffe27a', mid: '#f5a524', rim: '#8a3a0a', trail: '#ffc23d', spots: 'rgba(150,60,8,0.55)'
    },
    {
      id: 'boli', name: 'Roasted Boli', tag: 'Smoky Charcoal',
      desc: 'Charcoal-grilled crescent that burns hot on Nitro & smashes.',
      cost: 1500, currency: 'cubes',
      levels: [
        { nitroBonus: 45, smashMult: 1.10, slots: 1, label: '+0.75s Nitro & +10% smash pts' },
        { nitroBonus: 90, smashMult: 1.22, slots: 1, label: '+1.5s Nitro & +22% smash pts' },
        { nitroBonus: 150, smashMult: 1.35, slots: 1, label: '+2.5s Nitro & +35% smash pts' }
      ],
      upCosts: [
        { cost: 3200, currency: 'cubes' },
        { cost: 7500, currency: 'cubes' }
      ],
      core: '#f7cf7a', mid: '#cf7f2e', rim: '#3a1808', trail: '#ff6a1a', spots: 'rgba(30,12,4,0.7)', grill: true
    },
    {
      id: 'kpekere', name: 'Kpekere Chip', tag: 'Crispy Chip',
      desc: 'Thin, crunchy wavy-cut plantain chip.',
      cost: 2800, currency: 'cubes',
      levels: [
        { hitboxScale: 0.92, slots: 1, label: 'Razor Thin: 8% smaller hitbox' },
        { hitboxScale: 0.86, slots: 1, label: 'Razor Thin: 14% smaller hitbox' },
        { hitboxScale: 0.80, slots: 1, label: 'Razor Thin: 20% smaller hitbox' }
      ],
      upCosts: [
        { cost: 4500, currency: 'cubes' },
        { cost: 9500, currency: 'cubes' }
      ],
      core: '#fff3b8', mid: '#f0cf5e', rim: '#b27b1c', trail: '#fff07a', spots: 'rgba(170,110,20,0.45)', thin: true
    },
    {
      id: 'zobo', name: 'Zobo Glazed', tag: 'Hibiscus Glaze',
      desc: 'Glossy crimson hibiscus glaze & red trail.',
      cost: 4800, currency: 'cubes',
      levels: [
        { magnetR: 65, slots: 1, label: 'Sweet Pull: light Cube magnet' },
        { magnetR: 95, slots: 1, label: 'Sweet Pull: medium Cube magnet' },
        { magnetR: 135, slots: 1, label: 'Sweet Pull: strong Cube magnet' }
      ],
      upCosts: [
        { cost: 6200, currency: 'cubes' },
        { cost: 13000, currency: 'cubes' }
      ],
      core: '#ffcf86', mid: '#e0673a', rim: '#7a0f24', trail: '#e5383b', spots: 'rgba(120,10,30,0.55)', glaze: true
    },
    {
      id: 'eagles', name: 'Green-White-Green', tag: 'Match Day',
      desc: 'Match-day dodo trimmed in national colours.',
      cost: 7500, currency: 'cubes',
      levels: [
        { comboMult: 1.25, slots: 1, label: '+25% near-miss combo time' },
        { comboMult: 1.45, slots: 1, label: '+45% near-miss combo time' },
        { comboMult: 1.70, slots: 2, label: '+70% combo time & 2 Loadout Slots' }
      ],
      upCosts: [
        { cost: 8500, currency: 'cubes' },
        { cost: 16500, currency: 'cubes' }
      ],
      core: '#ffe27a', mid: '#f5a524', rim: '#0b6b3a', trail: '#1fa15a', spots: 'rgba(150,60,8,0.5)', flag: true
    },
    {
      id: 'ata', name: 'Ata Rodo Dodo', tag: 'Pepper Sauce',
      desc: 'Tossed in fiery scotch-bonnet sauce.',
      cost: 11000, currency: 'cubes',
      levels: [
        { pepperBonus: 90, smashMult: 1.15, slots: 1, label: '+1.5s Pepper & +15% smash pts' },
        { pepperBonus: 165, smashMult: 1.32, slots: 1, label: '+2.75s Pepper & +32% smash pts' },
        { pepperBonus: 255, smashMult: 1.55, slots: 2, label: '+4.25s Pepper, +55% smash & 2 Slots' }
      ],
      upCosts: [
        { cost: 11000, currency: 'cubes' },
        { cost: 22000, currency: 'cubes' }
      ],
      core: '#ffc46a', mid: '#e2541c', rim: '#5a1206', trail: '#ff3b2f', spots: 'rgba(200,20,10,0.75)', glaze: true
    },
    {
      id: 'ikire', name: 'Dodo Ikire', tag: 'Osun Delicacy',
      desc: 'Deeply caramelized over-ripe spicy dodo.',
      cost: 30, currency: 'cowries',
      levels: [
        { cubeBonusChance: 0.30, slots: 1, label: '+30% bonus Dodo Cube chance' },
        { cubeBonusChance: 0.60, slots: 1, label: '+60% bonus Dodo Cube chance' },
        { cubeMult: 2, slots: 2, label: '2x Dodo Cubes & 2 Loadout Slots' }
      ],
      upCosts: [
        { cost: 14000, currency: 'cubes' },
        { cost: 35, currency: 'cowries' }
      ],
      core: '#ffbe55', mid: '#b84a0c', rim: '#2b0d02', trail: '#ff7a1a', spots: 'rgba(40,10,2,0.8)'
    },
    {
      id: 'gizdodo', name: 'Gizdodo', tag: 'Party Legend',
      desc: 'Small-chops favourite in rich pepper glaze.',
      cost: 45, currency: 'cowries',
      levels: [
        { scoreMult: 1.08, slots: 1, label: '+8% score multiplier' },
        { scoreMult: 1.15, slots: 1, label: '+15% score multiplier' },
        { startShield: 1, scoreMult: 1.20, slots: 2, label: 'Start shielded, +20% score & 2 Slots' }
      ],
      upCosts: [
        { cost: 16500, currency: 'cubes' },
        { cost: 45, currency: 'cowries' }
      ],
      core: '#ffd166', mid: '#d94814', rim: '#611008', trail: '#ff4d2e', spots: 'rgba(130,20,10,0.75)', glaze: true
    },
    {
      id: 'frittata', name: 'Plantain Frittata', tag: 'Brunch Crown',
      desc: 'Baked golden slice crowned with bell peppers. First 2-Shield ship.',
      cost: 65, currency: 'cowries',
      levels: [
        { maxShields: 1, scoreMult: 1.10, slots: 2, label: '+10% score & 2 Loadout Slots' },
        { maxShields: 1, magnetR: 80, scoreMult: 1.15, slots: 2, label: 'Magnet, +15% score & 2 Slots' },
        { maxShields: 2, magnetR: 95, scoreMult: 1.20, slots: 2, label: 'Carry 2 Shields, Magnet & +20% score' }
      ],
      upCosts: [
        { cost: 20000, currency: 'cubes' },
        { cost: 60, currency: 'cowries' }
      ],
      core: '#fff2a6', mid: '#f2b705', rim: '#218344', trail: '#ffe066', spots: 'rgba(220,45,35,0.7)'
    },
    {
      id: 'masa', name: 'Plantain Masa', tag: 'Northern Puff',
      desc: 'Fluffy golden plantain cake that stretches Palm Wine slow-mo.',
      cost: 16000, currency: 'cubes',
      levels: [
        { emuBonus: 90, hitboxScale: 0.94, slots: 1, label: '+1.5s Palm Wine & 6% smaller hitbox' },
        { emuBonus: 165, hitboxScale: 0.90, slots: 2, label: '+2.75s Palm Wine, 10% slim & 2 Slots' },
        { emuBonus: 240, hitboxScale: 0.86, slots: 2, label: '+4s Palm Wine, 14% slim & 2 Slots' }
      ],
      upCosts: [
        { cost: 18000, currency: 'cubes' },
        { cost: 32000, currency: 'cubes' }
      ],
      core: '#fff0b3', mid: '#e8a838', rim: '#7c4712', trail: '#ffd966', spots: 'rgba(130,70,15,0.55)', masa: true
    },
    {
      id: 'suya', name: 'Suya-Spiced Dodo', tag: 'Yaji Skewer',
      desc: 'Dusted in fiery yaji spice for explosive Pepper & Nitro bursts.',
      cost: 24000, currency: 'cubes',
      levels: [
        { pepperBonus: 120, nitroBonus: 60, slots: 2, label: '+2s Pepper, +1s Nitro & 2 Slots' },
        { pepperBonus: 180, nitroBonus: 105, smashMult: 1.30, slots: 2, label: '+3s Pepper, +1.75s Nitro & +30% smash' },
        { pepperBonus: 270, nitroBonus: 150, smashMult: 1.60, slots: 2, label: '+4.5s Pepper, +2.5s Nitro & +60% smash' }
      ],
      upCosts: [
        { cost: 24000, currency: 'cubes' },
        { cost: 42000, currency: 'cubes' }
      ],
      core: '#ffb84d', mid: '#b84214', rim: '#3d1004', trail: '#ff5722', spots: 'rgba(210,55,15,0.8)', suya: true
    },
    {
      id: 'efo', name: 'Efo-Glazed Dodo', tag: 'Emerald Stew',
      desc: 'Tossed in rich emerald efo riro that extends Party power-ups.',
      cost: 80, currency: 'cowries',
      levels: [
        { partyBonus: 90, magnetR: 75, slots: 2, label: '+1.5s Jollof/Garri & light Magnet' },
        { partyBonus: 165, magnetR: 110, slots: 2, label: '+2.75s Jollof/Garri & med Magnet' },
        { partyBonus: 240, magnetR: 145, scoreMult: 1.15, slots: 2, label: '+4s Party, strong Magnet & +15% score' }
      ],
      upCosts: [
        { cost: 26000, currency: 'cubes' },
        { cost: 70, currency: 'cowries' }
      ],
      core: '#ffe88a', mid: '#c48f1d', rim: '#0d4a26', trail: '#2ec474', spots: 'rgba(15,110,55,0.75)', efo: true
    },
    {
      id: 'coconut', name: 'Coconut Fried Dodo', tag: 'Coastal Crisp',
      desc: 'Toasted coconut crust blessed with coastal Cowrie fortune.',
      cost: 100, currency: 'cowries',
      levels: [
        { cowrieLuck: 0.20, cubeBonusChance: 0.35, slots: 2, label: '+20% Cowrie luck & +35% bonus Cubes' },
        { cowrieLuck: 0.35, cubeBonusChance: 0.65, slots: 2, label: '+35% Cowrie luck & +65% bonus Cubes' },
        { cowrieLuck: 0.50, cubeMult: 2, magnetR: 90, slots: 2, label: '+50% Cowrie luck, 2x Cubes & Magnet' }
      ],
      upCosts: [
        { cost: 30000, currency: 'cubes' },
        { cost: 85, currency: 'cowries' }
      ],
      core: '#fffaf0', mid: '#e8c47a', rim: '#7a4f1b', trail: '#fff0c2', spots: 'rgba(255,250,240,0.85)', coconut: true
    },
    {
      id: 'honey', name: 'Honey-Balsamic Dodo', tag: 'Amber Reserve',
      desc: 'Velvet dark-amber glaze built for massive combo score multipliers.',
      cost: 125, currency: 'cowries',
      levels: [
        { scoreMult: 1.16, comboMult: 1.30, slots: 2, label: '+16% score & +30% combo time' },
        { scoreMult: 1.24, comboMult: 1.50, slots: 2, label: '+24% score & +50% combo time' },
        { scoreMult: 1.32, comboMult: 1.75, partyBonus: 120, slots: 2, label: '+32% score, +75% combo & +2s Party' }
      ],
      upCosts: [
        { cost: 35000, currency: 'cubes' },
        { cost: 105, currency: 'cowries' }
      ],
      core: '#ffd97d', mid: '#9e4710', rim: '#2a0b04', trail: '#f4a261', spots: 'rgba(255,200,80,0.65)', honey: true
    },
    {
      id: 'abacha', name: 'Abacha Medley', tag: 'Enugu Street',
      desc: 'Ultra-nimble palm-oil street racer with 3 Loadout Slots at max.',
      cost: 150, currency: 'cowries',
      levels: [
        { hitboxScale: 0.86, nitroBonus: 90, slots: 2, label: '14% smaller hitbox & +1.5s Nitro' },
        { hitboxScale: 0.82, nitroBonus: 135, comboMult: 1.35, slots: 2, label: '18% slim, +2.25s Nitro & +35% combo' },
        { hitboxScale: 0.78, nitroBonus: 180, comboMult: 1.50, slots: 3, label: '22% slim, +3s Nitro & 3 Loadout Slots' }
      ],
      upCosts: [
        { cost: 40000, currency: 'cubes' },
        { cost: 125, currency: 'cowries' }
      ],
      core: '#ffe07d', mid: '#e85d04', rim: '#6a1204', trail: '#ff8811', spots: 'rgba(255,235,160,0.7)', abacha: true
    },
    {
      id: 'jollof_dodo', name: 'Party Jollof Dodo', tag: 'Smoky Pot',
      desc: 'Bottom-pot smoky legend that multiplies Cubes, Party time & score.',
      cost: 180, currency: 'cowries',
      levels: [
        { cubeMult: 2, partyBonus: 120, slots: 2, label: '2x Dodo Cubes & +2s Jollof/Garri' },
        { cubeMult: 2, partyBonus: 180, scoreMult: 1.18, slots: 2, label: '2x Cubes, +3s Party & +18% score' },
        { cubeMult: 2, cubeBonusChance: 0.40, partyBonus: 240, scoreMult: 1.28, slots: 3, label: '2.4x Cubes, +4s Party, +28% score & 3 Slots' }
      ],
      upCosts: [
        { cost: 48000, currency: 'cubes' },
        { cost: 150, currency: 'cowries' }
      ],
      core: '#ffc86b', mid: '#d63b14', rim: '#540d04', trail: '#ff4d24', spots: 'rgba(180,25,10,0.8)', jollof: true
    },
    {
      id: 'asun', name: 'Royal Asun Dodo', tag: 'Peppered Crown',
      desc: 'Charred peppered powerhouse with armor, slow-mo & heavy smashes.',
      cost: 215, currency: 'cowries',
      levels: [
        { startShield: 1, pepperBonus: 150, smashMult: 1.40, slots: 2, label: 'Start shielded, +2.5s Pepper & +40% smash' },
        { startShield: 1, maxShields: 2, pepperBonus: 210, smashMult: 1.60, slots: 3, label: '2 Shield cap, Start shielded & 3 Slots' },
        { startShield: 1, maxShields: 2, pepperBonus: 300, emuBonus: 150, smashMult: 1.80, scoreMult: 1.25, slots: 3, label: '2 Shields, +5s Pepper, +2.5s Emu & 3 Slots' }
      ],
      upCosts: [
        { cost: 56000, currency: 'cubes' },
        { cost: 180, currency: 'cowries' }
      ],
      core: '#ffd166', mid: '#8f2408', rim: '#1c0502', trail: '#ff3d00', spots: 'rgba(255,95,20,0.8)', asun: true
    },
    {
      id: 'oba', name: "Oba's Golden Plantain", tag: 'Sovereign Crown',
      desc: 'Imperial endgame relic — the only ship that natively carries 3 Shields when maxed.',
      cost: 260, currency: 'cowries',
      levels: [
        { maxShields: 2, startShield: 1, scoreMult: 1.22, magnetR: 95, slots: 2, label: '2 Shields, Start shielded, Magnet & +22% score' },
        { maxShields: 2, startShield: 1, scoreMult: 1.30, magnetR: 120, cowrieLuck: 0.25, slots: 3, label: '2 Shields, 3 Slots, +30% score & Cowrie luck' },
        { maxShields: 3, startShield: 1, scoreMult: 1.40, magnetR: 145, cowrieLuck: 0.40, slots: 3, label: '3 Shields, Start shielded, +40% score & 3 Slots' }
      ],
      upCosts: [
        { cost: 75000, currency: 'cubes' },
        { cost: 240, currency: 'cowries' }
      ],
      core: '#fff6b8', mid: '#f5b800', rim: '#6b3600', trail: '#ffd700', spots: 'rgba(215,38,61,0.75)', crown: true
    }
  ];

  // Race-the-Sun style modular attachments (custom game SVG & Cowrie art — zero emojis)
  const ATTACHMENTS = [
    { id: 'cube_magnet', name: 'Garri Pull', svgKey: 'magnet', desc: 'Passive magnet pulls nearby Cubes & Cowries', cost: 4500, currency: 'cubes' },
    { id: 'score_boost', name: 'Jollof Turbo', svgKey: 'jollof', desc: '+12% score bonus on every run', cost: 7500, currency: 'cubes' },
    { id: 'shield_bay', name: 'Shield Bay', svgKey: 'shield', desc: '+1 Max Shield capacity (up to 3 max)', cost: 14000, currency: 'cubes' },
    { id: 'start_shield', name: 'Leaf Armor', svgKey: 'shielded', desc: 'Start every run with 1 Enamel Shield', cost: 45, currency: 'cowries' },
    { id: 'headstart', name: 'Okada Launch', svgKey: 'nitro', desc: '3s invincible Nitro boost at run start', cost: 60, currency: 'cowries' },
    { id: 'cowrie_luck', name: 'Cowrie Sense', curIcon: 'cowries', desc: '+45% Cowrie drop chance during runs', cost: 80, currency: 'cowries' }
  ];

  function skinLevel(id) {
    return Math.max(1, Math.min(3, Math.floor(Number((save.skinLevels && save.skinLevels[id]) || 1))));
  }
  function skinStats(s, lvlOverride) {
    const lvl = lvlOverride || skinLevel(s.id);
    const tier = s.levels[Math.min(s.levels.length - 1, Math.max(0, lvl - 1))];
    return { lvl, ...tier };
  }
  function activeLoadout() {
    const st = skinStats(currentSkin());
    return (save.loadout || []).filter((id) => save.attachments.includes(id)).slice(0, st.slots || 1);
  }
  function hasAttachment(id) { return activeLoadout().includes(id); }
  function maxShields() {
    const st = skinStats(currentSkin());
    return Math.min(3, (st.maxShields || 1) + (hasAttachment('shield_bay') ? 1 : 0));
  }
  function passiveMagnetR() {
    const st = skinStats(currentSkin());
    return ((st.magnetR || 0) + (hasAttachment('cube_magnet') ? 95 : 0)) * U;
  }
  function scoreBoostMult() {
    const st = skinStats(currentSkin());
    return (st.scoreMult || 1) + (hasAttachment('score_boost') ? 0.12 : 0);
  }
  function comboDuration() { return Math.round(200 * (skinStats(currentSkin()).comboMult || 1)); }
  function startingShields() {
    const st = skinStats(currentSkin());
    return Math.min(maxShields(), (st.startShield || 0) + (hasAttachment('start_shield') ? 1 : 0));
  }
  function pepperRunMax() { return pepperMax() + (skinStats(currentSkin()).pepperBonus || 0); }
  function emuRunMax() { return emuMax() + (skinStats(currentSkin()).emuBonus || 0); }
  function partyRunMax() { return partyMax() + (skinStats(currentSkin()).partyBonus || 0); }
  function nitroRunMax() { return 270 + (skinStats(currentSkin()).nitroBonus || 0); }
  function cowrieBonusMult() {
    const st = skinStats(currentSkin());
    return 1 + (st.cowrieLuck || 0) + (hasAttachment('cowrie_luck') ? 0.45 : 0);
  }
  function walletOf(cur) { return cur === 'cowries' ? save.cowries : save.cubes; }
  function spendCurrency(cur, amt) {
    if (cur === 'cowries') save.cowries = Math.max(0, save.cowries - amt);
    else save.cubes = Math.max(0, save.cubes - amt);
  }

  const ZONES = [
    { name: 'Eko Third Mainland', top: '#24130a', bot: '#0b0503', neb: ['rgba(232,147,12,0.30)', 'rgba(180,70,10,0.22)'], star: '255,226,170' },
    { name: 'Detty December VI', top: '#06202a', bot: '#03090c', neb: ['rgba(46,196,182,0.24)', 'rgba(255,194,61,0.14)'], star: '220,245,240' },
    { name: 'Abuja Suya Strip', top: '#2a0d07', bot: '#0d0302', neb: ['rgba(229,87,46,0.30)', 'rgba(140,30,10,0.25)'], star: '255,210,180' },
    { name: 'Northern Harmattan', top: '#2e2012', bot: '#120a04', neb: ['rgba(242,193,78,0.22)', 'rgba(200,150,90,0.20)'], star: '255,240,210' },
    { name: 'Calabar Carnival', top: '#2c0611', bot: '#0e0205', neb: ['rgba(215,38,61,0.28)', 'rgba(31,161,90,0.16)'], star: '255,215,215' }
  ];
  const SECRET_ZONES = [
    { name: 'Zik & Balewa Dawn', top: '#0e2918', bot: '#040d07', neb: ['rgba(31,161,90,0.28)', 'rgba(255,194,61,0.18)'], star: '235,255,240' },
    { name: 'OBJ Reform Belt', top: '#2b0914', bot: '#0c0306', neb: ['rgba(215,38,61,0.28)', 'rgba(255,194,61,0.16)'], star: '255,225,230' },
    { name: 'Yar\'Adua Calm', top: '#0c2420', bot: '#040a09', neb: ['rgba(46,196,182,0.24)', 'rgba(255,244,224,0.12)'], star: '220,255,245' },
    { name: 'GEJ Riverine', top: '#0a1f2c', bot: '#03080d', neb: ['rgba(40,165,210,0.26)', 'rgba(245,165,36,0.15)'], star: '220,240,255' },
    { name: 'Buhari Next Level', top: '#1d2212', bot: '#070904', neb: ['rgba(120,165,50,0.24)', 'rgba(255,194,61,0.12)'], star: '240,250,220' },
    { name: 'Tinubu Renewed Hope', top: '#2a0718', bot: '#0d0207', neb: ['rgba(255,77,141,0.26)', 'rgba(255,194,61,0.20)'], star: '255,220,240' }
  ];
  const ZONE_LENGTH = 4200; // distance units per zone

  const CAUSES = {
    meteor: 'Your plantain hit a burnt meteor.',
    vortex: 'Your plantain fell into a boiling oil vortex.',
    streak: 'Your plantain touched a hot-oil streak.',
    bubble: 'Your plantain popped in a hot palm-oil bubble.',
    danfo: 'Your plantain got clipped by a Lagos Danfo sweep.',
    skewer: 'Your plantain hit a spinning suya skewer.',
    bloom: 'Your plantain tangled in a carnival bloom.'
  };

  // ---------------------------------------------------------------------------
  // Canvas and scale
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });
  let W = 0, H = 0, DPR = 1, U = 1; // U = 1 "unit" scaled to the screen

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    U = Math.max(0.8, Math.min(1.5, Math.min(W / 400, H / 720)));
    buildSprites();
    buildBackgrounds();
    initStars();
    if (player) clampPlayer();
  }

  // ---------------------------------------------------------------------------
  // Sprites (drawn once into offscreen canvases)
  // ---------------------------------------------------------------------------
  const sprites = {};

  function makeCanvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size);
    return c;
  }

  // Fried plantain slice: real diagonal slant-cut (or curved roasted Boli crescent)
  // Plantain sprites matching Plaintain.svg: dark outline, multi-stop glossy gradient, specular arc & sparkles
  function drawDodo(g, cx, cy, s, skin) {
    const rx = s * (skin.thin ? 0.84 : skin.masa ? 0.82 : 0.66);
    const ry = s * (skin.thin ? 0.84 : skin.masa ? 0.82 : 1.04);
    const traceSlice = (scale) => {
      g.beginPath();
      if (skin.grill) {
        // Roasted Boli: curved whole/halved plantain crescent
        const w = rx * 0.85 * scale, h = ry * 1.08 * scale;
        g.moveTo(-w * 0.25, -h);
        g.bezierCurveTo(w * 1.15, -h * 0.55, w * 1.15, h * 0.55, -w * 0.25, h);
        g.bezierCurveTo(-w * 0.75, h * 0.5, -w * 0.75, -h * 0.5, -w * 0.25, -h);
      } else if (skin.thin) {
        // Kpekere Chip: wavy-edged crisp round chip
        const r = rx * scale;
        for (let i = 0; i <= 36; i++) {
          const a = (i / 36) * Math.PI * 2;
          const wr = r * (1 + Math.sin(a * 7) * 0.055);
          const x = Math.cos(a) * wr, y = Math.sin(a) * wr;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
      } else if (skin.masa) {
        // Plantain Masa: plump fluffy round cake
        g.ellipse(0, 0, rx * scale, ry * 0.94 * scale, 0, 0, Math.PI * 2);
      } else {
        // Real slant-cut dodo: asymmetric elongated diagonal slice
        const w = rx * scale, h = ry * scale;
        g.moveTo(0, -h);
        g.bezierCurveTo(w * 1.12, -h * 0.65, w * 0.96, h * 0.45, -w * 0.08, h);
        g.bezierCurveTo(-w * 1.08, h * 0.68, -w * 0.92, -h * 0.48, 0, -h);
      }
      g.closePath();
    };

    g.save();
    g.translate(cx, cy);
    g.rotate(skin.grill ? -0.25 : skin.masa ? 0 : -0.35);

    // Caramelized end-nubs (like Plaintain.svg)
    if (!skin.thin && !skin.grill && !skin.masa) {
      g.fillStyle = '#2a0800';
      g.strokeStyle = skin.trail;
      g.lineWidth = s * 0.03;
      g.beginPath(); g.ellipse(0, -ry * 1.04, s * 0.09, s * 0.14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(-rx * 0.08, ry * 1.04, s * 0.09, s * 0.14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    // Magic outer glow + multi-stop glossy body
    g.shadowColor = skin.trail;
    g.shadowBlur = s * (skin.crown ? 0.85 : 0.6);
    const body = g.createLinearGradient(-rx, -ry, rx, ry);
    body.addColorStop(0, skin.core);
    body.addColorStop(0.48, skin.mid);
    body.addColorStop(1, skin.rim);
    g.fillStyle = body;
    traceSlice(1);
    g.fill();
    g.shadowBlur = 0;

    // Crisp dark outline matching Plaintain.svg
    g.strokeStyle = skin.flag ? '#0b6b3a' : skin.efo ? '#0d5e31' : skin.crown ? '#8a4f00' : '#4a0e00';
    g.lineWidth = s * 0.095;
    g.lineJoin = 'round';
    traceSlice(1);
    g.stroke();

    // Dish-specific overlays
    if (skin.grill) {
      g.strokeStyle = '#1f0802';
      g.lineWidth = s * 0.09;
      g.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(-rx * 0.65, i * ry * 0.42 - rx * 0.18);
        g.lineTo(rx * 0.72, i * ry * 0.42 + rx * 0.18);
        g.stroke();
      }
      g.strokeStyle = 'rgba(255,111,0,0.65)';
      g.lineWidth = s * 0.03;
      g.stroke();
    }
    if (skin.glaze) {
      const gl = g.createLinearGradient(-rx * 0.5, -ry * 0.5, rx, ry);
      gl.addColorStop(0, 'rgba(229,56,59,0)');
      gl.addColorStop(0.55, 'rgba(229,56,59,0.42)');
      gl.addColorStop(1, 'rgba(122,15,36,0.65)');
      g.fillStyle = gl;
      traceSlice(0.95);
      g.fill();
    }
    if (skin.flag) {
      g.save();
      traceSlice(1.02);
      traceSlice(0.84);
      g.clip('evenodd');
      g.fillStyle = '#0b8a47';
      g.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4 / 3, ry * 2.4);
      g.fillStyle = '#f7f3e8';
      g.fillRect(-rx * 1.2 + rx * 2.4 / 3, -ry * 1.2, rx * 2.4 / 3, ry * 2.4);
      g.fillStyle = '#0b8a47';
      g.fillRect(-rx * 1.2 + rx * 4.8 / 3, -ry * 1.2, rx * 2.4 / 3, ry * 2.4);
      g.restore();
    }
    if (skin.suya || skin.asun) {
      // Yaji spice & smoky char dusting
      g.fillStyle = skin.asun ? 'rgba(255,61,0,0.75)' : 'rgba(180,35,10,0.72)';
      const specks = [[-0.35, -0.25], [0.22, -0.52], [0.35, 0.12], [-0.18, 0.42], [0.08, -0.05], [-0.42, 0.08]];
      for (const [sx, sy] of specks) {
        g.beginPath();
        g.arc(sx * rx, sy * ry, s * 0.055, 0, Math.PI * 2);
        g.fill();
      }
      if (skin.asun) {
        g.strokeStyle = 'rgba(255,215,0,0.65)';
        g.lineWidth = s * 0.045;
        traceSlice(0.78);
        g.stroke();
      }
    }
    if (skin.efo) {
      // Emerald spinach leaf flecks
      g.fillStyle = 'rgba(20,145,70,0.72)';
      const leaves = [[-0.32, -0.35], [0.28, -0.15], [-0.18, 0.35], [0.2, 0.48]];
      for (const [lx, ly] of leaves) {
        g.beginPath();
        g.ellipse(lx * rx, ly * ry, s * 0.12, s * 0.055, 0.8, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (skin.coconut) {
      // Crisp white toasted coconut flakes
      g.fillStyle = 'rgba(255,253,245,0.9)';
      const flakes = [[-0.38, -0.28], [0.32, -0.4], [0.25, 0.25], [-0.28, 0.45], [0.05, 0.05]];
      for (const [fx, fy] of flakes) {
        g.beginPath();
        g.ellipse(fx * rx, fy * ry, s * 0.1, s * 0.04, -0.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (skin.honey || skin.jollof) {
      const hg = g.createLinearGradient(-rx * 0.4, -ry * 0.6, rx * 0.8, ry * 0.8);
      hg.addColorStop(0, 'rgba(255,220,120,0.35)');
      hg.addColorStop(0.6, skin.jollof ? 'rgba(220,55,15,0.42)' : 'rgba(130,45,8,0.45)');
      hg.addColorStop(1, 'rgba(50,12,4,0.65)');
      g.fillStyle = hg;
      traceSlice(0.94);
      g.fill();
    }
    if (skin.abacha) {
      // Cassava & palm-oil diagonal ribbons
      g.strokeStyle = 'rgba(255,240,175,0.85)';
      g.lineWidth = s * 0.05;
      g.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(-rx * 0.48, i * ry * 0.34 - ry * 0.08);
        g.quadraticCurveTo(0, i * ry * 0.34 + ry * 0.08, rx * 0.48, i * ry * 0.34 - ry * 0.06);
        g.stroke();
      }
    }
    if (skin.crown) {
      // Imperial Oba coral-bead rim + golden mini-crown at top
      g.strokeStyle = '#ffd700';
      g.lineWidth = s * 0.06;
      traceSlice(0.84);
      g.stroke();
      g.fillStyle = '#d7263d';
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.arc(i * rx * 0.22, -ry * 0.72 + Math.abs(i) * ry * 0.08, s * 0.05, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#fff6b8';
      g.strokeStyle = '#8a4f00';
      g.lineWidth = s * 0.04;
      g.beginPath();
      g.moveTo(-rx * 0.42, -ry * 0.88);
      g.lineTo(-rx * 0.32, -ry * 1.24);
      g.lineTo(-rx * 0.1, -ry * 1.0);
      g.lineTo(0, -ry * 1.32);
      g.lineTo(rx * 0.1, -ry * 1.0);
      g.lineTo(rx * 0.32, -ry * 1.24);
      g.lineTo(rx * 0.42, -ry * 0.88);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // Caramelised spots
    g.fillStyle = skin.spots;
    const spots = [[0.42, -0.45, 0.11], [-0.45, 0.35, 0.13], [0.28, 0.56, 0.085], [-0.32, -0.62, 0.075]];
    for (const [x, y, r] of spots) {
      g.beginPath();
      g.ellipse(x * rx, y * ry, r * s, r * s * 0.65, 0.5, 0, Math.PI * 2);
      g.fill();
    }

    // Bright glossy top-left highlight & inner neon pulse line (Plaintain.svg style)
    g.strokeStyle = 'rgba(255,255,255,0.92)';
    g.lineWidth = s * 0.075;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-rx * 0.42, -ry * 0.52);
    g.quadraticCurveTo(0, -ry * 0.62, rx * 0.38, -ry * 0.18);
    g.stroke();

    g.strokeStyle = 'rgba(255,245,157,0.65)';
    g.lineWidth = s * 0.04;
    g.beginPath();
    g.moveTo(-rx * 0.2, -ry * 0.25);
    g.quadraticCurveTo(rx * 0.15, 0, rx * 0.18, ry * 0.48);
    g.stroke();

    // Small star sparkle
    g.fillStyle = '#fff9c4';
    g.beginPath();
    g.arc(-rx * 0.18, -ry * 0.38, s * 0.045, 0, Math.PI * 2);
    g.arc(rx * 0.25, ry * 0.15, s * 0.032, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  function drawCowrie(g, cx, cy, s) {
    g.save();
    g.translate(cx, cy);
    g.rotate(0.35);
    g.shadowColor = 'rgba(255,240,200,0.8)';
    g.shadowBlur = s * 0.5;
    const body = g.createRadialGradient(-s * 0.18, -s * 0.28, s * 0.08, 0, 0, s);
    body.addColorStop(0, '#fffaf0');
    body.addColorStop(0.68, '#efdcb6');
    body.addColorStop(1, '#c9a874');
    g.fillStyle = body;
    // Real cowrie: egg-shaped with crisp dark outline & glossy rim highlight
    g.beginPath();
    g.moveTo(0, -s * 0.92);
    g.bezierCurveTo(s * 0.54, -s * 0.72, s * 0.72, s * 0.25, 0, s * 0.9);
    g.bezierCurveTo(-s * 0.72, s * 0.25, -s * 0.54, -s * 0.72, 0, -s * 0.92);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#3d2208';
    g.lineWidth = s * 0.08;
    g.lineJoin = 'round';
    g.stroke();
    // glossy top-left highlight
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = s * 0.07;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-s * 0.34, -s * 0.42);
    g.quadraticCurveTo(-s * 0.44, -s * 0.05, -s * 0.28, s * 0.32);
    g.stroke();
    // aperture slit
    g.strokeStyle = '#5c3d19';
    g.lineWidth = s * 0.11;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -s * 0.64);
    g.bezierCurveTo(s * 0.1, -s * 0.2, -s * 0.1, s * 0.2, 0, s * 0.64);
    g.stroke();
    // tooth-like ridges along both lips
    g.lineWidth = s * 0.05;
    for (let i = -4; i <= 4; i++) {
      const y = i * s * 0.13;
      g.beginPath();
      g.moveTo(-s * 0.04, y);
      g.lineTo(-s * 0.17, y);
      g.moveTo(s * 0.04, y);
      g.lineTo(s * 0.17, y);
      g.stroke();
    }
    g.restore();
  }

  function drawPepper(g, cx, cy, s) {
    g.save();
    g.translate(cx, cy + s * 0.12);
    g.shadowColor = 'rgba(229,56,59,0.9)';
    g.shadowBlur = s * 0.6;
    const body = g.createRadialGradient(-s * 0.25, -s * 0.15, s * 0.05, 0, 0, s);
    body.addColorStop(0, '#ff7a5c');
    body.addColorStop(0.58, '#e5262b');
    body.addColorStop(1, '#8e0c12');
    g.fillStyle = body;
    // Ata rodo: squashed 4-lobed bonnet / tam-o'-shanter wider than tall
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const lobe = 1 + Math.sin(a * 4) * 0.1;
      const x = Math.cos(a) * s * 0.88 * lobe;
      const y = Math.sin(a) * s * 0.62 * lobe + (Math.sin(a) < -0.5 ? s * 0.08 : 0);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#4a0608';
    g.lineWidth = s * 0.08;
    g.lineJoin = 'round';
    g.stroke();
    // star-shaped green calyx & curved stem in top dimple
    g.fillStyle = '#2f8f3a';
    g.beginPath();
    g.ellipse(0, -s * 0.5, s * 0.3, s * 0.12, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2f8f3a';
    g.lineWidth = s * 0.12;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -s * 0.52);
    g.quadraticCurveTo(s * 0.05, -s * 0.86, s * 0.28, -s * 0.92);
    g.stroke();
    // glossy skin highlight
    g.fillStyle = 'rgba(255,255,255,0.48)';
    g.beginPath();
    g.ellipse(-s * 0.36, -s * 0.16, s * 0.11, s * 0.2, 0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawBite(g, cx, cy, s) { // small dodo cube pickup
    g.save();
    g.translate(cx, cy);
    g.rotate(0.6);
    g.shadowColor = 'rgba(255,194,61,0.9)';
    g.shadowBlur = s * 0.6;
    // glossy linear body + dark outline + sparkle matching Plaintain.svg
    const body = g.createLinearGradient(-s * 0.55, -s * 0.55, s * 0.55, s * 0.55);
    body.addColorStop(0, '#fff176');
    body.addColorStop(0.45, '#ffb300');
    body.addColorStop(1, '#e65100');
    g.fillStyle = body;
    roundRect(g, -s * 0.55, -s * 0.55, s * 1.1, s * 1.1, s * 0.3);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#5d1000';
    g.lineWidth = s * 0.12;
    roundRect(g, -s * 0.55, -s * 0.55, s * 1.1, s * 1.1, s * 0.3);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = s * 0.09;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-s * 0.3, -s * 0.28);
    g.lineTo(-s * 0.05, -s * 0.34);
    g.stroke();
    g.restore();
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function spriteFrom(drawFn, size, ...args) {
    const pad = size * 0.9;
    const px = (size * 2 + pad * 2) * DPR;
    const c = makeCanvas(px);
    const g = c.getContext('2d');
    g.scale(DPR, DPR);
    drawFn(g, size + pad, size + pad, size, ...args);
    c.half = size + pad; // in CSS px
    return c;
  }

  const SVG_FILES = {
    dodo: 'Plaintain.svg',
    shielded: 'Shielded Plantain Character.svg',
    shield: 'Enamel  Banana-Leaf Shield.svg',
    magnet: 'Ijebu Garri Magnet.svg',
    danfo: 'Lagos Danfo Bus Obstacle.svg',
    nitro: 'Okada Nitro — Super Boost.svg',
    emu: 'Palm Wine Chill — Emu Calabash.svg',
    jollof: 'Party Jollof Fever — 2× Multiplier.svg',
    wormhole: 'Pink & Burgundy Wormhole — Secret Presidential Realm.svg',
    suya1: 'Suya 1.svg',
    suya2: 'Suya 2.svg'
  };
  const skinThumbCache = {};
  const curThumbCache = {};
  const thumbCnv = document.createElement('canvas');
  thumbCnv.width = thumbCnv.height = 96;

  function getSkinThumb(skinId) {
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    if (skinThumbCache[skin.id]) return skinThumbCache[skin.id];
    paintPreview(thumbCnv, 'dodo', skin);
    const url = thumbCnv.toDataURL('image/png');
    skinThumbCache[skin.id] = url;
    return url;
  }

  function getCurrencyThumb(cur) {
    const key = cur === 'cowries' ? 'cowries' : 'cubes';
    if (curThumbCache[key]) return curThumbCache[key];
    paintPreview(thumbCnv, key === 'cowries' ? 'cowrie' : 'bite');
    curThumbCache[key] = thumbCnv.toDataURL('image/png');
    return curThumbCache[key];
  }

  function priceHtml(cost, cur) {
    const src = getCurrencyThumb(cur);
    return `<span class="price-inline"><img class="cur-ic" src="${src}" alt="" /><span>${Number(cost).toLocaleString()}</span></span>`;
  }

  function getAttachmentIcon(att) {
    if (att.svgKey && SVG_FILES[att.svgKey]) return '/' + encodeURIComponent(SVG_FILES[att.svgKey]);
    return getCurrencyThumb(att.curIcon || 'cubes');
  }

  const svgImgs = {};
  for (const [key, file] of Object.entries(SVG_FILES)) {
    const img = new Image();
    img.src = '/' + encodeURIComponent(file);
    img.onload = () => {
      if (key === 'dodo') {
        delete skinThumbCache.dodo;
        if (mode === 'title') paintPreview(document.getElementById('titleArt'), 'dodo', currentSkin());
      }
    };
    svgImgs[key] = img;
  }
  const svgReady = (key) => svgImgs[key] && svgImgs[key].complete && svgImgs[key].naturalWidth > 0;

  function buildSprites() {
    const P = 25 * U;
    for (const s of SKINS) sprites['dodo_' + s.id] = spriteFrom(drawDodo, P, s);
    sprites.cowrie = spriteFrom(drawCowrie, 13 * U);
    sprites.pepper = spriteFrom(drawPepper, 15 * U);
    sprites.bite = spriteFrom(drawBite, 10 * U);
  }

  function blit(sprite, x, y, rot = 0, scale = 1, alpha = 1) {
    const h = sprite.half;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.drawImage(sprite, -h, -h, h * 2, h * 2);
    ctx.restore();
  }

  // Small DOM previews (title art, kitchen cards, HUD chip)
  function paintPreview(cnv, kind, skin) {
    const g = cnv.getContext('2d');
    const size = cnv.width;
    g.clearRect(0, 0, size, size);
    if (kind === 'cowrie') drawCowrie(g, size / 2, size / 2, size * 0.34);
    else if (kind === 'bite') drawBite(g, size / 2, size / 2, size * 0.34);
    else if (skin && skin.id === 'dodo' && svgReady('dodo')) g.drawImage(svgImgs.dodo, size * 0.08, size * 0.08, size * 0.84, size * 0.84);
    else drawDodo(g, size / 2, size / 2, size * 0.3, skin);
  }

  // ---------------------------------------------------------------------------
  // Backgrounds
  // ---------------------------------------------------------------------------
  const bgCache = [];
  const bgSecretCache = [];
  function renderZoneBg(z, seedBase) {
    const scale = 0.5;
    const c = makeCanvas(1);
    c.width = Math.ceil(W * scale);
    c.height = Math.ceil(H * scale);
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, c.height);
    grad.addColorStop(0, z.top);
    grad.addColorStop(1, z.bot);
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    let seed = seedBase;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 6; i++) {
      const x = rnd() * c.width, y = rnd() * c.height;
      const r = (0.35 + rnd() * 0.45) * Math.max(c.width, c.height);
      const ng = g.createRadialGradient(x, y, 0, x, y, r);
      ng.addColorStop(0, z.neb[i % 2]);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = ng;
      g.fillRect(0, 0, c.width, c.height);
    }
    return c;
  }
  function buildBackgrounds() {
    bgCache.length = 0;
    bgSecretCache.length = 0;
    ZONES.forEach((z, zi) => bgCache.push(renderZoneBg(z, 1234 + zi * 99)));
    SECRET_ZONES.forEach((z, zi) => bgSecretCache.push(renderZoneBg(z, 7777 + zi * 131)));
  }

  let stars = [];
  let flora = [];
  function initStars() {
    const n = Math.round((W * H) / 9000);
    stars = Array.from({ length: Math.min(160, Math.max(50, n)) }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      z: Math.random() * 0.8 + 0.2, // depth: parallax + size
      tw: Math.random() * Math.PI * 2
    }));
    // Cosmic plantain leaves & Ankara/Nsibidi rings drifting in deep parallax
    flora = Array.from({ length: 7 }, (_, i) => ({
      kind: i % 2 === 0 ? 'leaf' : 'ring',
      x: Math.random() * W,
      y: Math.random() * H,
      s: (0.65 + Math.random() * 0.65) * U,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.004,
      z: 0.22 + Math.random() * 0.2
    }));
  }

  // ---------------------------------------------------------------------------
  // Audio (real recorded MP3s via Web Audio API + synth fallback for UI)
  // ---------------------------------------------------------------------------
  const SFX_FILES = {
    horn2: 'danfo-horn-2.mp3',
    horn3: 'danfo-horn-3.mp3',
    sizzle: 'frying-sizzle-2.mp3',
    p1: 'powerup-1.mp3',
    p2: 'powerup-2.mp3',
    p3: 'powerup-3.mp3',
    p4: 'powerup-4.mp3',
    coin: 'coin-2.mp3',
    hit: 'collision-2.mp3',
    whoosh1: 'whoosh-1.mp3',
    whoosh2: 'whoosh-2.mp3',
    warp1: 'wormhole-1.mp3',
    warp2: 'wormhole-2.mp3'
  };
  const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const sfxRaw = {};
  const sfxBufs = {};
  let sfxFetching = false;
  let actx = null, noiseBuf = null;
  let masterComp = null, sfxMasterGain = null;
  let bgmSceneFilter = null, bgmMasterGain = null;
  const SFX_MIX_GAIN = 0.34; // Keeps SFX crisp underneath the louder BGM mix
  let audioNeedsVerify = false, audioDeadlocked = false;
  let audioWatchdogT = 0;

  // Web Audio BGM state (smooth tempo wave: 98 -> 104 -> 122 -> 134 -> 122 -> 104, never jumping >1 tier)
  const BGM_FILES = ['98 BPM.mp3', '104 BPM.mp3', '122 BPM.mp3', '134 BPM.mp3'];
  const BGM_WAVE = [0, 1, 2, 3, 2, 1];
  const bgmPos = [0, 0, 0, 0];
  const bgmRawCache = [null, null, null, null];
  const bgmRawInFlight = [null, null, null, null];
  let bgmWaveIdx = 0;
  let bgmDesiredIdx = -1;
  let bgmLoadingIdx = -1;
  let bgmLoadToken = 0;
  let bgmPredecoded = null; // { ctx, idx, buf } ready-to-play next track (at most 1)
  let bgmCurrent = null;  // { idx, src, filter, gain, startedAt, offset, dur, fadingOut }
  let bgmOutgoing = null; // outgoing track finishing its warm filter melt-out
  let bgmLastSwitchAt = 0;
  let bgmCurMaster = -1;
  let bgmCurFilter = -1;

  // Tiny valid 0.5s silent 8kHz 8-bit mono PCM WAV data URI.
  // Playing this non-muted silent anchor on iOS forces AVAudioSession into Playback mode
  // so Web Audio plays reliably on iPhone Home Screen PWAs even when the hardware Silent switch is ON.
  function makeSilentWavDataUri() {
    const sampleRate = 8000, dataLen = 4000;
    const buf = new Uint8Array(44 + dataLen);
    const v = new DataView(buf.buffer);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
    writeStr(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate, true);
    v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    writeStr(36, 'data'); v.setUint32(40, dataLen, true);
    buf.fill(0x80, 44); // 0x80 is digital zero in unsigned 8-bit PCM
    let bin = '';
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    return 'data:audio/wav;base64,' + btoa(bin);
  }

  let iosAnchor = null;
  if (IS_IOS) {
    try {
      iosAnchor = document.createElement('audio');
      iosAnchor.src = makeSilentWavDataUri();
      iosAnchor.loop = true;
      iosAnchor.playsInline = true;
      iosAnchor.setAttribute('playsinline', '');
      iosAnchor.setAttribute('webkit-playsinline', '');
      iosAnchor.preload = 'auto';
    } catch { iosAnchor = null; }
  }

  function setAudioSessionPlayback() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch {}
  }

  // Safari/WebKit compatible Promise wrapper for decodeAudioData
  function decodeBuf(ctx, arrayBuf) {
    return new Promise((resolve, reject) => {
      let done = false;
      const ok = (b) => { if (!done) { done = true; resolve(b); } };
      const fail = (e) => { if (!done) { done = true; reject(e); } };
      try {
        const p = ctx.decodeAudioData(arrayBuf.slice(0), ok, fail);
        if (p && typeof p.then === 'function') p.then(ok, fail);
      } catch (e) { fail(e); }
    });
  }

  // Fetch MP3 bytes immediately on load so SFX are ready on first tap
  function prefetchSfx() {
    if (sfxFetching) return;
    sfxFetching = true;
    for (const [k, file] of Object.entries(SFX_FILES)) {
      fetch('/sounds/' + file)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((buf) => {
          if (!buf) return;
          sfxRaw[k] = buf;
          if (actx && actx.state !== 'closed') decodeOne(k, buf);
        })
        .catch(() => {});
    }
  }

  function decodeOne(k, buf) {
    if (!actx || actx.state === 'closed' || sfxBufs[k]) return;
    const ctxRef = actx;
    decodeBuf(ctxRef, buf).then((decoded) => {
      if (decoded && actx === ctxRef) sfxBufs[k] = decoded;
    }).catch(() => {});
  }

  function primeSilentPulse(ctx) {
    try {
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    } catch {}
  }

  function initAudioGraph() {
    setAudioSessionPlayback();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      actx = new Ctx();
      noiseBuf = actx.createBuffer(1, Math.round(actx.sampleRate * 0.6), actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

      masterComp = actx.createDynamicsCompressor();
      masterComp.threshold.value = -8;
      masterComp.knee.value = 12;
      masterComp.ratio.value = 4;
      masterComp.attack.value = 0.005;
      masterComp.release.value = 0.15;
      masterComp.connect(actx.destination);

      sfxMasterGain = actx.createGain();
      sfxMasterGain.gain.value = SFX_MIX_GAIN;
      sfxMasterGain.connect(masterComp);

      bgmSceneFilter = actx.createBiquadFilter();
      bgmSceneFilter.type = 'lowpass';
      bgmSceneFilter.frequency.value = 20000;
      bgmSceneFilter.Q.value = 0.7;

      bgmMasterGain = actx.createGain();
      bgmMasterGain.gain.value = 0;
      bgmSceneFilter.connect(bgmMasterGain).connect(masterComp);
      bgmCurMaster = -1;
      bgmCurFilter = -1;

      const ctxRef = actx;
      actx.onstatechange = () => {
        if (actx !== ctxRef) return;
        if (ctxRef.state === 'running' && save.sound && !document.hidden) {
          audioDeadlocked = false;
          if (bgmDesiredIdx >= 0 && !bgmCurrent && bgmLoadingIdx < 0) {
            startBgmTrack(bgmDesiredIdx, false);
          }
        }
      };

      for (const [k, buf] of Object.entries(sfxRaw)) decodeOne(k, buf);
      return actx;
    } catch {
      actx = null;
      return null;
    }
  }

  function rebuildAudioContext(fromGesture = false) {
    saveBgmPosition();
    stopAllBgm(true);
    bgmPredecoded = null;
    for (const k of Object.keys(sfxBufs)) delete sfxBufs[k];
    if (actx) {
      const old = actx;
      actx = null;
      masterComp = null;
      sfxMasterGain = null;
      bgmSceneFilter = null;
      bgmMasterGain = null;
      try { old.onstatechange = null; old.close().catch(() => {}); } catch {}
    }
    audioDeadlocked = false;
    audioNeedsVerify = false;
    if (!save.sound || document.hidden) return null;
    const a = initAudioGraph();
    if (!a) return null;
    if (fromGesture && IS_IOS && iosAnchor && iosAnchor.paused) {
      iosAnchor.play().catch(() => {});
    }
    try { a.resume().catch(() => {}); } catch {}
    if (fromGesture) primeSilentPulse(a);
    if (bgmDesiredIdx >= 0) startBgmTrack(bgmDesiredIdx, false);
    return a;
  }

  function unlockAudio(fromGesture = false) {
    if (!save.sound || document.hidden) return null;
    setAudioSessionPlayback();
    if (fromGesture && IS_IOS && iosAnchor && iosAnchor.paused) {
      iosAnchor.play().catch(() => {});
    }
    if (audioDeadlocked && fromGesture) {
      return rebuildAudioContext(true);
    }
    if (!actx || actx.state === 'closed') {
      initAudioGraph();
    }
    if (!actx) return null;

    if (actx.state !== 'running') {
      // Handles both 'suspended' and WebKit's non-standard 'interrupted' state
      try { actx.resume().catch(() => {}); } catch {}
      if (fromGesture) {
        primeSilentPulse(actx);
        const ctxRef = actx;
        clearTimeout(audioWatchdogT);
        audioWatchdogT = setTimeout(() => {
          if (actx === ctxRef && !document.hidden && save.sound && ctxRef.state !== 'running') {
            audioDeadlocked = true;
          }
        }, 550);
      }
    } else if (fromGesture && audioNeedsVerify) {
      // Verify CoreAudio clock is actually advancing after iOS background return
      audioNeedsVerify = false;
      const ctxRef = actx;
      const t0 = ctxRef.currentTime;
      setTimeout(() => {
        if (actx === ctxRef && !document.hidden && save.sound && ctxRef.currentTime === t0) {
          audioDeadlocked = true;
        }
      }, 380);
    }

    if (fromGesture && bgmDesiredIdx >= 0 && !bgmCurrent && bgmLoadingIdx < 0) {
      startBgmTrack(bgmDesiredIdx, false);
    } else if (fromGesture && bgmDesiredIdx < 0 && !bgmCurrent) {
      predecodeBgm(BGM_WAVE[0]);
    }
    return actx;
  }

  function onUserGesture() {
    if (!save.sound || document.hidden) return;
    if (audioDeadlocked) {
      rebuildAudioContext(true);
      return;
    }
    const needWake = !actx || actx.state !== 'running' || audioNeedsVerify ||
      (IS_IOS && iosAnchor && iosAnchor.paused) ||
      (bgmDesiredIdx >= 0 && !bgmCurrent && bgmLoadingIdx < 0);
    if (needWake) unlockAudio(true);
  }

  // Permanent lightweight gesture listeners (never one-shot, so iOS PWA recovers after interruptions/lock screen)
  ['touchend', 'pointerdown', 'click', 'keydown'].forEach((ev) => {
    addEventListener(ev, onUserGesture, { passive: true });
  });
  prefetchSfx();

  function audio() {
    if (!save.sound) return null;
    if (!actx || actx.state === 'closed') initAudioGraph();
    if (!actx) return null;
    if (actx.state !== 'running') {
      setAudioSessionPlayback();
      try { actx.resume().catch(() => {}); } catch {}
    }
    return actx;
  }

  function playSfx(key, vol = 0.55, maxDur = 0) {
    if (!save.sound || document.hidden) return false;
    const a = audio();
    if (!a) return false;
    if (sfxBufs[key]) {
      try {
        const src = a.createBufferSource();
        src.buffer = sfxBufs[key];
        const gn = a.createGain();
        const t = a.currentTime;
        gn.gain.setValueAtTime(Math.max(0.0001, vol), t);
        if (maxDur > 0 && maxDur < src.buffer.duration) {
          gn.gain.setValueAtTime(Math.max(0.0001, vol), t + Math.max(0, maxDur - 0.25));
          gn.gain.exponentialRampToValueAtTime(0.001, t + maxDur);
        }
        src.connect(gn).connect(sfxMasterGain || a.destination);
        src.start(t);
        if (maxDur > 0) src.stop(t + maxDur + 0.02);
        return true;
      } catch { return false; }
    }
    if (sfxRaw[key]) decodeOne(key, sfxRaw[key]);
    return false;
  }

  function pickSfx(keys, vol = 0.55, maxDur = 0) {
    return playSfx(keys[Math.floor(Math.random() * keys.length)], vol, maxDur);
  }

  function tone(freq, type = 'sine', dur = 0.12, vol = 0.07, slide = 0) {
    if (!save.sound || document.hidden) return;
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), gn = a.createGain(), t = a.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    gn.gain.setValueAtTime(Math.max(0.0001, vol * 0.75), t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(sfxMasterGain || a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function sizzle(dur = 1.2, vol = 0.45) {
    if (playSfx('sizzle', vol, dur)) return;
    const a = audio(); if (!a || !noiseBuf) return;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain(), t = a.currentTime;
    src.buffer = noiseBuf;
    f.type = 'highpass';
    f.frequency.value = 2500;
    gn.gain.setValueAtTime(0.12, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(gn).connect(sfxMasterGain || a.destination);
    src.start(t);
    src.stop(t + dur);
  }

  // Web Audio BGM engine (real GainNode fades on iOS + lazy single-track decode + warm filter-dip transitions)
  function prefetchBgmRaw(idx) {
    if (idx < 0 || idx >= BGM_FILES.length) return Promise.resolve(null);
    if (bgmRawCache[idx]) return Promise.resolve(bgmRawCache[idx]);
    if (bgmRawInFlight[idx]) return bgmRawInFlight[idx];
    const p = fetch('/sounds/' + encodeURIComponent(BGM_FILES[idx]))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((buf) => {
        bgmRawInFlight[idx] = null;
        if (buf) bgmRawCache[idx] = buf;
        return buf;
      })
      .catch(() => {
        bgmRawInFlight[idx] = null;
        return null;
      });
    bgmRawInFlight[idx] = p;
    return p;
  }

  // Prefetch the opening track shortly after page load so Zone 1 starts cleanly without delay
  setTimeout(() => prefetchBgmRaw(BGM_WAVE[0]), 450);

  function saveBgmPosition() {
    if (!bgmCurrent || !actx) return;
    const elapsed = Math.max(0, actx.currentTime - bgmCurrent.startedAt);
    const pos = bgmCurrent.offset + elapsed;
    if (pos >= bgmCurrent.dur - 14) {
      bgmPos[bgmCurrent.idx] = 0;
    } else {
      bgmPos[bgmCurrent.idx] = pos % bgmCurrent.dur;
    }
  }

  function releaseTrack(t) {
    if (!t) return;
    try { t.src.onended = null; t.src.stop(); } catch {}
    try { t.src.disconnect(); } catch {}
    try { t.filter.disconnect(); } catch {}
    try { t.gain.disconnect(); } catch {}
    t.src = null; t.filter = null; t.gain = null;
  }

  function stopAllBgm(immediate = false) {
    bgmLoadToken++;
    bgmLoadingIdx = -1;
    if (immediate || !actx || !bgmMasterGain) {
      releaseTrack(bgmOutgoing); bgmOutgoing = null;
      releaseTrack(bgmCurrent); bgmCurrent = null;
      return;
    }
    const t = actx.currentTime;
    bgmCurMaster = 0;
    bgmMasterGain.gain.setTargetAtTime(0, t, 0.05);
    const oldOut = bgmOutgoing, oldCur = bgmCurrent;
    bgmOutgoing = null; bgmCurrent = null;
    setTimeout(() => {
      releaseTrack(oldOut);
      releaseTrack(oldCur);
    }, 220);
  }

  function predecodeBgm(idx) {
    if (idx < 0 || idx >= BGM_FILES.length || !save.sound || document.hidden) return;
    const a = actx;
    if (!a || a.state === 'closed') return;
    if (bgmPredecoded && bgmPredecoded.ctx === a && bgmPredecoded.idx === idx) return;
    if (bgmCurrent && bgmCurrent.idx === idx && !bgmCurrent.fadingOut) return;
    prefetchBgmRaw(idx).then((raw) => {
      if (!raw || actx !== a || a.state === 'closed' || !save.sound) return null;
      if (bgmPredecoded && bgmPredecoded.ctx === a && bgmPredecoded.idx === idx) return null;
      return decodeBuf(a, raw).then((decoded) => {
        bgmRawCache[idx] = null;
        if (decoded && actx === a && a.state !== 'closed') {
          bgmPredecoded = { ctx: a, idx, buf: decoded };
        }
      });
    }).catch(() => {});
  }

  function startBgmTrack(idx, isTransition = false) {
    if (idx < 0 || idx >= BGM_FILES.length) return;
    bgmDesiredIdx = idx;
    if (!save.sound || document.hidden) return;
    if (bgmCurrent && bgmCurrent.idx === idx && !bgmCurrent.fadingOut) return;
    if (bgmLoadingIdx === idx) return;

    const a = audio();
    if (!a || a.state === 'closed' || !bgmSceneFilter) return;

    const token = ++bgmLoadToken;
    bgmLoadingIdx = idx;

    const bufPromise = (bgmPredecoded && bgmPredecoded.ctx === a && bgmPredecoded.idx === idx)
      ? Promise.resolve(bgmPredecoded.buf).then((b) => { bgmPredecoded = null; return b; })
      : prefetchBgmRaw(idx).then((raw) => {
          if (!raw || token !== bgmLoadToken || actx !== a || a.state === 'closed' || !save.sound || document.hidden) {
            return null;
          }
          return decodeBuf(a, raw).then((decoded) => {
            // Drop raw ArrayBuffer after decoding so mobile RAM stays low (browser HTTP cache keeps the file)
            bgmRawCache[idx] = null;
            return decoded;
          });
        });

    bufPromise.then((buf) => {
      if (token !== bgmLoadToken) return;
      bgmLoadingIdx = -1;
      if (!buf || actx !== a || a.state === 'closed' || !save.sound || document.hidden) return;

      const now = a.currentTime;
      let startOffset = bgmPos[idx] || 0;
      // Ensure at least 30s of groove remain before wrapping back to 0:00
      if (startOffset < 0 || buf.duration - startOffset < 30) startOffset = 0;

      const src = a.createBufferSource();
      src.buffer = buf;
      src.loop = false;

      const filter = a.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.8;

      const gain = a.createGain();
      src.connect(filter).connect(gain).connect(bgmSceneFilter);

      if (bgmCurrent && !bgmCurrent.fadingOut && isTransition) {
        // Warm DJ filter-dip transition: melt outgoing highs & volume first, then bloom incoming track
        // so mismatched BPM kick drums never clash on top of each other.
        releaseTrack(bgmOutgoing);
        const old = bgmCurrent;
        old.fadingOut = true;
        const oldElapsed = Math.max(0, now - old.startedAt) + 1.5;
        const oldPos = old.offset + oldElapsed;
        bgmPos[old.idx] = (oldPos >= old.dur - 15) ? 0 : (oldPos % old.dur);

        old.filter.frequency.cancelScheduledValues(now);
        old.filter.frequency.setValueAtTime(Math.max(400, old.filter.frequency.value), now);
        old.filter.frequency.exponentialRampToValueAtTime(380, now + 1.45);
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), now);
        old.gain.gain.linearRampToValueAtTime(0.0001, now + 1.5);
        try { old.src.stop(now + 1.58); } catch {}
        old.fadeOutEnd = now + 1.65;
        bgmOutgoing = old;

        const inAt = now + 1.05;
        filter.frequency.setValueAtTime(380, now);
        filter.frequency.setValueAtTime(380, inAt);
        filter.frequency.exponentialRampToValueAtTime(20000, inAt + 1.7);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.setValueAtTime(0.0001, inAt);
        gain.gain.linearRampToValueAtTime(1.0, inAt + 1.65);

        src.start(inAt, startOffset);
        bgmCurrent = { idx, src, filter, gain, startedAt: inAt, offset: startOffset, dur: buf.duration, fadingOut: false };
      } else {
        // Clean fresh fade-in (first start or resume after pause/mute)
        releaseTrack(bgmOutgoing); bgmOutgoing = null;
        releaseTrack(bgmCurrent); bgmCurrent = null;

        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(20000, now + 1.1);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(1.0, now + 1.1);

        src.start(now, startOffset);
        bgmCurrent = { idx, src, filter, gain, startedAt: now, offset: startOffset, dur: buf.duration, fadingOut: false };
      }
      bgmLastSwitchAt = performance.now();
    }).catch(() => {
      if (token === bgmLoadToken) bgmLoadingIdx = -1;
    });
  }

  function ensureBgmPlaying() {
    if (bgmDesiredIdx < 0) bgmDesiredIdx = BGM_WAVE[bgmWaveIdx];
    if (!save.sound || document.hidden) return;
    // Keep the current track rolling seamlessly across retries without cutting or restarting it
    if ((bgmCurrent && !bgmCurrent.fadingOut) || bgmLoadingIdx >= 0) return;
    startBgmTrack(bgmDesiredIdx, false);
  }

  function advanceBgmWave(force = false) {
    if (!force && performance.now() - bgmLastSwitchAt < 10000) return;
    bgmWaveIdx = (bgmWaveIdx + 1) % BGM_WAVE.length;
    const nextIdx = BGM_WAVE[bgmWaveIdx];
    bgmDesiredIdx = nextIdx;
    if (!save.sound || document.hidden) return;
    startBgmTrack(nextIdx, true);
  }

  function tickBgm(now) {
    if (!actx || !bgmMasterGain || !bgmSceneFilter || actx.state === 'closed') return;
    const t = actx.currentTime;

    // Release finished outgoing track so its decoded AudioBuffer is freed promptly
    if (bgmOutgoing && t >= bgmOutgoing.fadeOutEnd) {
      releaseTrack(bgmOutgoing);
      bgmOutgoing = null;
    }

    let targetGain = 0;
    let targetFreq = 4200;
    let targetQ = 0.7;
    if (!save.sound || document.hidden) {
      targetGain = 0;
      targetFreq = 1200;
    } else if (mode === 'play' && inSecret) {
      // Subtle cosmic low-pass inside Secret Presidential Realm instead of frantic song jumping
      targetGain = 0.74;
      targetFreq = 2400;
      targetQ = 1.5;
    } else if (mode === 'play') {
      targetGain = 0.82;
      targetFreq = 20000;
    } else {
      targetGain = 0.36;
      targetFreq = 4200;
    }

    if (targetGain !== bgmCurMaster) {
      bgmCurMaster = targetGain;
      bgmMasterGain.gain.setTargetAtTime(targetGain, t, 0.14);
    }
    if (targetFreq !== bgmCurFilter) {
      bgmCurFilter = targetFreq;
      bgmSceneFilter.frequency.setTargetAtTime(targetFreq, t, 0.25);
      bgmSceneFilter.Q.setTargetAtTime(targetQ, t, 0.25);
    }

    // Monitor natural end of the active track so it rolls smoothly into the next song in the wave
    if (bgmCurrent && !bgmCurrent.fadingOut && actx.state === 'running' && save.sound && !document.hidden) {
      const elapsed = Math.max(0, t - bgmCurrent.startedAt);
      const rem = bgmCurrent.dur - (bgmCurrent.offset + elapsed);
      if (rem <= 14 && rem > 6) {
        prefetchBgmRaw(BGM_WAVE[(bgmWaveIdx + 1) % BGM_WAVE.length]);
      } else if (rem <= 6 && rem > 2.2) {
        predecodeBgm(BGM_WAVE[(bgmWaveIdx + 1) % BGM_WAVE.length]);
      }
      if (rem <= 2.2 && bgmLoadingIdx < 0) {
        bgmPos[bgmCurrent.idx] = 0;
        if (rem <= 0) {
          releaseTrack(bgmCurrent);
          bgmCurrent = null;
        }
        advanceBgmWave(true);
      }
    }
  }
  // Haptics: phone vibrate + Xbox/PlayStation/Stadia dual-rumble controller feedback
  function rumblePad(ms) {
    if (!save.haptics || !navigator.getGamepads) return;
    const total = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : Number(ms) || 0;
    if (total <= 0) return;
    const dur = Math.max(35, Math.min(260, total * 1.4));
    const strong = total >= 100 ? 0.85 : total >= 45 ? 0.45 : 0.14;
    const weak = total >= 100 ? 0.9 : total >= 45 ? 0.6 : 0.3;
    try {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (!gp || !gp.connected) continue;
        if (gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
          gp.vibrationActuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: dur,
            weakMagnitude: weak,
            strongMagnitude: strong
          }).catch(() => {});
          break;
        } else if (gp.hapticActuators && gp.hapticActuators[0] && typeof gp.hapticActuators[0].pulse === 'function') {
          gp.hapticActuators[0].pulse(weak, dur).catch(() => {});
          break;
        }
      }
    } catch {}
  }

  const buzz = (ms) => {
    if (!save.haptics) return;
    if (navigator.vibrate) navigator.vibrate(ms);
    rumblePad(ms);
  };

  // ---------------------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------------------
  let mode = 'title'; // title | play | paused | dying | revive | over
  let player = null;
  let obstacles = [], pickups = [], particles = [], texts = [];
  let score = 0, scoreCarry = 0, combo = 1, comboTimer = 0, runCubes = 0, runCowries = 0;
  let revivesUsed = 0, reviveTimer = 0;
  const REVIVE_FRAMES = 5 * 60; // 5-second Save Me countdown
  const reviveCost = () => (revivesUsed === 0 ? 1 : 3); // Balanced: max 2 revives per run (1 -> 3 Cowries)
  const ZONE_FRAMES = 80 * 60; // 1 minute 20 seconds per zone & song at 60 Hz
  let distance = 0, speed = 0, zoneIdx = 0, prevZone = 0, zoneFade = 1, zoneFrame = 0, zoneNumber = 1;
  let spawnT = 0, pickupT = 0, streakT = 0, wormholeT = 0, cowrieCooldown = 0;
  let power = 0;
  let emuTimer = 0, shieldHits = 0, magnetTimer = 0, jollofTimer = 0, nitroTimer = 0, invulnTimer = 0;
  let inSecret = false, secretTimer = 0, secretZoneIdx = 0, secretStepT = 0;
  let drunkPopup = null;
  let shake = 0, flash = 0, dyingT = 0, deathCause = 'meteor';
  let timeAlive = 0;

  // Live Interactive Tutorial (Subway Surfers style: teaches by doing on first run)
  const tutCard = document.getElementById('tutCard');
  const tutDots = document.getElementById('tutDots');
  const tutIcon = document.getElementById('tutIcon');
  const tutTitle = document.getElementById('tutTitle');
  const tutSub = document.getElementById('tutSub');
  const overKitchenTip = document.getElementById('overKitchenTip');

  let tutActive = false, tutStage = 0, tutTicks = 0;
  let tutMoved = 0, tutCollected = 0, tutDodged = 0;
  let tutShieldPicked = false, tutShieldBlocked = false;
  let tutMeteor2Spawned = false, tutShieldMeteorSpawned = false;

  function spawnTutMeteor(x) {
    const r = 27 * U;
    const cx = Math.max(r + 18 * U, Math.min(W - r - 18 * U, x));
    const pts = [];
    for (let i = 0; i < 9; i++) pts.push(r * rand(0.82, 1.08));
    obstacles.push({
      type: 'meteor', x: cx, y: -r * 2.2, r,
      vx: 0, vy: 0.88, rot: rand(0, 6.28), vrot: 0.025, pts,
      minD: Infinity, paid: false, tut: true
    });
  }

  function setTutStage(stage) {
    tutStage = stage;
    tutTicks = 0;
    const isTouch = matchMedia('(pointer: coarse)').matches;
    const dots = tutDots.children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].className = 'tut-dot' + (i < stage ? ' done' : i === stage ? ' active' : '');
    }
    tutIcon.className = 'tut-icon';
    if (stage === 0) {
      tutIcon.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16" fill="none" stroke="#ffc23d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      if (isGyroSteeringActive()) {
        tutTitle.textContent = gyroSource === 'phone' ? 'Tilt phone to steer' : 'Tilt controller to steer';
        tutSub.textContent = gyroSource === 'phone'
          ? 'Tilt left & right smoothly to dodge obstacles.'
          : `Tilt left & right cleanly · L3/R3 recenter · ${gpBrand.back} skip.`;
      } else if (gpActive) {
        tutTitle.textContent = 'Left Stick or D-Pad to steer';
        tutSub.textContent = `Move left & right cleanly. Press ${gpBrand.back} to skip anytime.`;
      } else {
        tutTitle.textContent = isTouch ? 'Drag to steer' : 'Drag or use Arrow keys';
        tutSub.textContent = isTouch ? 'Slide your finger anywhere on screen to move.' : 'Drag anywhere or press Arrows / WASD to move.';
      }
    } else if (stage === 1) {
      tutIcon.className = 'tut-icon dual';
      tutIcon.innerHTML = `<img src="${getCurrencyThumb('cubes')}" alt="" /><img src="${getCurrencyThumb('cowries')}" alt="" />`;
      tutTitle.textContent = 'Collect Cubes & Cowries';
      tutSub.textContent = 'Cubes buy upgrades & skins. Cowries revive you!';
      // Spawn a clean welcoming trail of 6 Dodo Cubes ending in 1 gleaming Cowrie
      const baseX = Math.max(60 * U, Math.min(W - 60 * U, W * 0.5));
      for (let i = 0; i < 6; i++) {
        const cx = baseX + Math.sin(i * 0.65) * 42 * U;
        pickups.push({ kind: 'bite', x: Math.max(32, Math.min(W - 32, cx)), y: -30 - i * 40 * U, ph: i * 0.5, tut: true });
      }
      pickups.push({ kind: 'cowrie', x: baseX, y: -30 - 6 * 40 * U - 16 * U, ph: 0, tut: true });
    } else if (stage === 2) {
      tutIcon.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 3l9 16H3L12 3Zm0 6v4m0 3.2h.01" fill="none" stroke="#ff7a1a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      tutTitle.textContent = 'Dodge burnt meteors';
      tutSub.textContent = 'Slide around hazards — pass close for Combo x2!';
      tutMeteor2Spawned = false;
      spawnTutMeteor(player.x);
    } else if (stage === 3) {
      tutIcon.innerHTML = `<img src="/${encodeURIComponent(SVG_FILES.shield)}" alt="" />`;
      tutTitle.textContent = 'Grab the Enamel Shield';
      tutSub.textContent = 'Blocks a hit! Upgrade plantains in The Kitchen.';
      tutShieldPicked = false;
      tutShieldBlocked = false;
      tutShieldMeteorSpawned = false;
      const sx = Math.max(W * 0.28, Math.min(W * 0.72, player.x));
      pickups.push({ kind: 'shield', x: sx, y: -32 * U, ph: 0, tut: true });
    }
    tutCard.classList.remove('hidden');
  }

  function finishTutorial(skipped = false) {
    if (!tutActive) return;
    tutActive = false;
    save.tutDone = true;
    persist();
    tutCard.classList.add('hidden');
    zoneFrame = 0;
    spawnT = 50;
    pickupT = 25;
    streakT = 900;
    wormholeT = 720;
    if (skipped) {
      obstacles = [];
      banner(ZONES[0].name, 'Zone 1');
    } else {
      burst(player.x, player.y, '#ffc23d', 24, 5.5);
      burst(player.x, player.y, '#2ec4b6', 18, 4.5);
      tone(660, 'triangle', 0.12, 0.06);
      setTimeout(() => tone(880, 'triangle', 0.16, 0.06), 100);
      banner(ZONES[0].name, "You're Ready · Zone 1");
    }
  }

  function stepTutorial() {
    tutTicks++;
    if (tutStage === 0) {
      if (tutMoved >= 85 * U && tutTicks >= 24) {
        floatText(player.x, player.y - 38 * U, 'Nice!', '#7ef0d0');
        tone(660, 'triangle', 0.1, 0.05);
        setTutStage(1);
      }
    } else if (tutStage === 1) {
      const remainingTutPickups = pickups.some((c) => c.tut);
      if (tutCollected >= 4 || (tutCollected >= 1 && !remainingTutPickups) || tutTicks >= 310) {
        floatText(player.x, player.y - 38 * U, 'Sweet!', '#ffc23d');
        tone(740, 'triangle', 0.1, 0.05);
        setTutStage(2);
      }
    } else if (tutStage === 2) {
      if (!tutMeteor2Spawned && tutTicks >= 78) {
        tutMeteor2Spawned = true;
        const altX = player.x < W * 0.5 ? W * 0.68 : W * 0.32;
        spawnTutMeteor(altX);
      }
      for (const o of obstacles) {
        if (o.tut && !o.tutCounted && o.y - o.r > player.y + player.r) {
          o.tutCounted = true;
          tutDodged++;
        }
      }
      if (tutDodged >= 2 || (tutDodged >= 1 && obstacles.length === 0 && tutTicks >= 165) || tutTicks >= 360) {
        floatText(player.x, player.y - 38 * U, 'Sharp!', '#7ef0d0');
        tone(780, 'triangle', 0.1, 0.05);
        setTutStage(3);
      }
    } else if (tutStage === 3) {
      if (!tutShieldMeteorSpawned && (tutShieldPicked || tutTicks >= 120)) {
        tutShieldMeteorSpawned = true;
        spawnTutMeteor(player.x);
      }
      if (tutShieldBlocked || (tutShieldMeteorSpawned && obstacles.length === 0 && tutTicks >= 150) || tutTicks >= 340) {
        finishTutorial(false);
      }
    }
  }

  function drawTutorialGuide() {
    if (!tutActive || mode !== 'play') return;
    ctx.save();
    if (tutStage === 0) {
      // Animated horizontal drag pill + sliding touch indicator beneath plantain
      const gy = Math.min(H - 54 * U, player.y + 62 * U);
      const span = 56 * U;
      const slide = Math.sin(timeAlive * 0.085) * span;
      ctx.strokeStyle = 'rgba(255, 194, 61, 0.45)';
      ctx.lineWidth = 2.5 * U;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(W / 2 - span, gy);
      ctx.lineTo(W / 2 + span, gy);
      ctx.stroke();

      // Sliding golden touch dot
      ctx.fillStyle = 'rgba(255, 194, 61, 0.25)';
      ctx.beginPath(); ctx.arc(W / 2 + slide, gy, 15 * U, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc23d';
      ctx.beginPath(); ctx.arc(W / 2 + slide, gy, 6.5 * U, 0, Math.PI * 2); ctx.fill();
    } else if (tutStage === 1) {
      for (const c of pickups) {
        if (c.kind === 'cowrie') {
          const pulse = 1 + Math.sin(timeAlive * 0.16) * 0.16;
          ctx.strokeStyle = 'rgba(255, 244, 224, 0.72)';
          ctx.lineWidth = 2 * U;
          ctx.beginPath(); ctx.arc(c.x, c.y, 24 * U * pulse, 0, Math.PI * 2); ctx.stroke();
        }
      }
    } else if (tutStage === 2) {
      // Subtle dodge cue pointing away from closest incoming meteor above the player
      for (const o of obstacles) {
        if (o.y > 0 && o.y < player.y && Math.abs(o.x - player.x) < 75 * U) {
          const goRight = o.x < W * 0.5;
          const ax = player.x + (goRight ? 46 * U : -46 * U);
          const ay = player.y;
          const dir = goRight ? 1 : -1;
          const bob = Math.sin(timeAlive * 0.25) * 4 * U;
          ctx.strokeStyle = 'rgba(126, 240, 208, 0.9)';
          ctx.lineWidth = 3 * U;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - dir * 6 * U + bob * dir, ay - 9 * U);
          ctx.lineTo(ax + dir * 6 * U + bob * dir, ay);
          ctx.lineTo(ax - dir * 6 * U + bob * dir, ay + 9 * U);
          ctx.stroke();
          break;
        }
      }
    } else if (tutStage === 3) {
      for (const c of pickups) {
        if (c.kind === 'shield') {
          const pulse = 1 + Math.sin(timeAlive * 0.18) * 0.18;
          ctx.strokeStyle = 'rgba(100, 255, 218, 0.85)';
          ctx.lineWidth = 2.4 * U;
          ctx.beginPath(); ctx.arc(c.x, c.y, 28 * U * pulse, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function addScore(rawPts) {
    scoreCarry += rawPts * scoreBoostMult();
    const whole = Math.floor(scoreCarry);
    if (whole > 0) {
      score += whole;
      scoreCarry -= whole;
    }
  }

  function newPlayer() {
    return { x: W / 2, y: H * 0.74, r: 17 * U, tilt: 0, vx: 0, trail: [] };
  }
  function clampPlayer() {
    const topLimit = 90 * U;
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(topLimit, Math.min(H - player.r - 16, player.y));
  }

  function baseSpeed() { return (H / 800) * (3.6 + Math.min(5.2, distance / 5200)); }

  function startRun(forceTutorial = false) {
    unlockAudio(true);
    const runTut = forceTutorial === true || !save.tutDone;
    player = newPlayer();
    obstacles = []; pickups = []; particles = []; texts = [];
    score = 0; scoreCarry = 0; combo = 1; comboTimer = 0; runCubes = 0; runCowries = 0;
    revivesUsed = 0; reviveTimer = 0;
    distance = 0; zoneIdx = 0; prevZone = 0; zoneFade = 1; zoneFrame = 0; zoneNumber = 1;
    spawnT = 40; pickupT = 20; streakT = 900; wormholeT = 720; cowrieCooldown = 300;
    power = 0; emuTimer = 0; magnetTimer = 0; jollofTimer = 0; invulnTimer = 0;
    shieldHits = runTut ? 0 : startingShields();
    nitroTimer = runTut ? 0 : (hasAttachment('headstart') ? 180 : 0); // 3s Okada Launch headstart
    inSecret = false; secretTimer = 0; secretZoneIdx = 0; secretStepT = 0; drunkPopup = null;
    shake = 0; flash = 0; timeAlive = 0; dieSubmitted = false; justPostedName = '';
    speed = baseSpeed();
    mode = 'play';
    show(null);
    hud.classList.remove('hidden');

    if (runTut) {
      tutActive = true;
      tutMoved = 0; tutCollected = 0; tutDodged = 0;
      tutShieldPicked = false; tutShieldBlocked = false;
      zoneBanner.classList.remove('show');
      setTutStage(0);
    } else {
      tutActive = false;
      tutCard.classList.add('hidden');
      banner(ZONES[0].name, 'Zone 1');
      if (shieldHits > 0) floatText(player.x, player.y - 38 * U, shieldHits > 1 ? `Shield x${shieldHits} ready!` : 'Shield ready!', '#9bf6ec');
      if (nitroTimer > 0) {
        floatText(player.x, player.y - 62 * U, 'OKADA LAUNCH!', '#80f5ff');
        pickSfx(['p2', 'whoosh2'], 0.58);
      }
    }
    if (isGyroSteeringActive()) recenterGyro(false);
    ensureBgmPlaying();
    tone(440, 'triangle', 0.15, 0.07, 220);
    if (navigator.userAgent.includes('Android') && document.documentElement.requestFullscreen && !matchMedia('(display-mode: standalone)').matches) {
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
  }

  // ---------------------------------------------------------------------------
  // Spawning
  // ---------------------------------------------------------------------------
  const rand = (a, b) => a + Math.random() * (b - a);

  function spawnMeteor() {
    // Super Starfish-style dramatic size variety: small, medium, and occasional giant boulders
    const roll = Math.random();
    const giant = roll > 0.82;
    const r = (giant ? rand(48, 72) : roll < 0.3 ? rand(14, 21) : rand(24, 36)) * U;
    const pts = [];
    const n = giant ? 12 : 9;
    for (let i = 0; i < n; i++) pts.push(r * rand(0.76, 1.12));
    obstacles.push({
      type: 'meteor', x: rand(r, W - r), y: -r * 2.2, r,
      vx: rand(-0.5, 0.5) * U, vy: giant ? rand(0.75, 0.95) : rand(0.95, 1.25),
      rot: rand(0, 6.28), vrot: giant ? rand(-0.018, 0.018) : rand(-0.045, 0.045), pts,
      minD: Infinity, paid: false
    });
  }
  function spawnVortex() {
    const mega = Math.random() > 0.72;
    const r = (mega ? rand(36, 46) : rand(24, 30)) * U;
    obstacles.push({
      type: 'vortex', x: rand(W * 0.22, W * 0.78), y: -r * 4, r, pull: r * (mega ? 5.2 : 4.5),
      vx: 0, vy: 0.85, rot: 0, minD: Infinity, paid: false
    });
  }
  function spawnStreak() {
    const gap = Math.max(player.r * 6.2, W * 0.3);
    const gx = rand(gap / 2 + 10, W - gap / 2 - 10);
    obstacles.push({
      type: 'streak', x: gx, y: -30 * U, gap, h: 10 * U, vy: 0.9,
      warn: 70, minD: Infinity, paid: false, phase: 0
    });
  }

  function spawnZoneHazard(z) {
    if (z === 0) {
      // Eko Third Mainland: Popping Palm-Oil Bubble
      const r = rand(22, 32) * U;
      obstacles.push({
        type: 'bubble', x: rand(r + 12, W - r - 12), y: -r * 2, r,
        vx: rand(-0.35, 0.35) * U, vy: 0.88, fuse: rand(80, 140), minD: Infinity, paid: false
      });
    } else if (z === 1) {
      // Detty December VI: Eko Expressway Danfo Sweep
      const fromLeft = Math.random() < 0.5;
      const w = 132 * U, h = 62 * U;
      obstacles.push({
        type: 'danfo',
        x: fromLeft ? -w * 0.75 : W + w * 0.75,
        y: rand(H * 0.22, H * 0.66),
        w, h, r: 30 * U,
        dir: fromLeft ? 1 : -1,
        vx: (fromLeft ? 1 : -1) * rand(7.4, 9.0) * U,
        warn: 64, phase: 0, minD: Infinity, paid: false
      });
      pickSfx(['horn2', 'horn3'], 0.5);
    } else if (z === 2) {
      // Abuja Suya Strip: Spinning Suya Skewer
      const len = rand(72, 105) * U;
      obstacles.push({
        type: 'skewer', x: rand(len * 0.6, W - len * 0.6), y: -len,
        len, r: 10 * U, vy: 0.9, rot: rand(0, 6.28),
        vrot: (Math.random() < 0.5 ? 1 : -1) * rand(0.025, 0.042),
        variant: Math.random() < 0.5 ? 'suya1' : 'suya2',
        minD: Infinity, paid: false
      });
    } else if (z === 3) {
      // Northern Harmattan: Crosswind Gust Band
      const dir = Math.random() < 0.5 ? 1 : -1;
      obstacles.push({
        type: 'wind', x: W / 2, y: -60 * U, bandH: 110 * U, dir,
        vy: 0.85, phase: 0, minD: Infinity, paid: false
      });
    } else {
      // Calabar Carnival: Swaying Hibiscus / Carnival Bloom
      const r = rand(26, 36) * U;
      obstacles.push({
        type: 'bloom', baseX: rand(W * 0.25, W * 0.75), x: W / 2, y: -r * 2,
        r, amp: rand(45, 85) * U, phase: rand(0, 6.28), vy: 0.88, rot: 0,
        minD: Infinity, paid: false
      });
    }
  }

  function spawnPickup() {
    const roll = Math.random();
    const capShields = maxShields();
    let kind = 'bite';
    if (roll > 0.965 && nitroTimer === 0) kind = 'nitro';
    else if (roll > 0.94 && power === 0) kind = 'pepper';
    else if (roll > 0.915 && emuTimer === 0) kind = 'emu';
    else if (roll > 0.885 && shieldHits < capShields) kind = 'shield';
    else if (roll > 0.86 && magnetTimer === 0) kind = 'magnet';
    else if (roll > 0.835 && jollofTimer === 0) kind = 'jollof';
    else if (cowrieCooldown <= 0) {
      // Independent scarce Cowrie roll (~10-12 Cowries by Zone 3; never inflated by active power-ups)
      const mult = cowrieBonusMult();
      if (Math.random() < 0.075 * mult) {
        kind = 'cowrie';
        cowrieCooldown = mult > 1 ? 480 : 600; // 8-10s minimum gap between Cowries
      }
    }
    if (kind === 'bite' && Math.random() < 0.55) {
      // a short line of Dodo Cubes (Coins), like a trail to follow
      const x0 = rand(40 * U, W - 40 * U), dx = rand(-14, 14) * U;
      for (let i = 0; i < 5; i++) pickups.push({ kind, x: Math.max(20, Math.min(W - 20, x0 + dx * i)), y: -20 - i * 34 * U, ph: i * 0.6 });
      return;
    }
    pickups.push({ kind, x: rand(30 * U, W - 30 * U), y: -24, ph: rand(0, 6) });
  }

  function spawnWormhole() {
    const r = 34 * U;
    obstacles.push({
      type: 'wormhole', x: rand(r + 24, W - r - 24), y: -r * 2.5, r,
      vy: 0.75, rot: 0, minD: Infinity, paid: true
    });
  }

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------
  function burst(x, y, color, n = 12, sp = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(0.4, 1) * sp * U;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.5, 3.8) * U, color, life: 1, decay: rand(0.02, 0.04) });
    }
  }
  function floatText(x, y, t, color = '#ffc23d') { texts.push({ x, y, t, color, life: 1 }); }

  const zoneBanner = document.getElementById('zoneBanner');
  let bannerTimer = 0;
  function banner(name, label) {
    zoneBanner.innerHTML = `<small>${label}</small>${name}`;
    zoneBanner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => zoneBanner.classList.remove('show'), 2200);
  }

  // ---------------------------------------------------------------------------
  // Input: relative drag (finger never covers the plantain), mouse, keyboard
  // ---------------------------------------------------------------------------
  const keys = {};
  let drag = null;
  const SENS = 1.25;

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play') return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || mode !== 'play') return;
    const dx = (e.clientX - drag.x) * SENS, dy = (e.clientY - drag.y) * SENS;
    player.x += dx; player.y += dy;
    player.vx = dx;
    if (tutActive) tutMoved += Math.hypot(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
    clampPlayer();
  });
  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if ((e.key === 'Escape' || e.key === 'p') && (mode === 'play' || mode === 'paused')) togglePause();
    if ((e.key === ' ' || e.key === 'Enter') && (mode === 'title' || mode === 'over') && document.activeElement === document.body) startRun();
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // ---------------------------------------------------------------------------
  // Gamepad / Controller Support (Google Stadia, PS4/PS5, Xbox, Switch, Mobile Pads)
  // ---------------------------------------------------------------------------
  const padToast = document.getElementById('padToast');
  let padToastTimer = 0;
  let gpActive = false;
  let gpIndex = -1;
  let gpBrand = { name: 'Controller', ok: 'A', back: 'B', upg: 'X', opt: 'Start', lb: 'LB', rb: 'RB' };
  let gpSteerX = 0, gpSteerY = 0;
  let gpPrevBtns = [];
  let gpNavDir = '';
  let gpNavNextAt = 0;
  let gpFocusIdx = 0;
  let gpFocusedEl = null;

  function detectPadBrand(id) {
    const s = String(id || '');
    if (/xbox|xinput|045e/i.test(s)) {
      return { name: 'Xbox Controller', ok: 'A', back: 'B', upg: 'X', opt: 'Menu', lb: 'LB', rb: 'RB' };
    }
    if (/stadia|18d1/i.test(s)) {
      return { name: 'Stadia Controller', ok: 'A', back: 'B', upg: 'X', opt: 'Menu', lb: 'L1', rb: 'R1' };
    }
    if (/nintendo|pro controller|joy-con|057e/i.test(s)) {
      return { name: 'Switch Controller', ok: 'B', back: 'A', upg: 'Y', opt: '+', lb: 'L', rb: 'R' };
    }
    if (/playstation|dualshock|dualsense|054c|^wireless controller\b/i.test(s)) {
      return { name: 'PlayStation Controller', ok: '✕', back: '○', upg: '□', opt: 'Options', lb: 'L1', rb: 'R1' };
    }
    return { name: 'Game Controller', ok: 'A', back: 'B', upg: 'X', opt: 'Start', lb: 'LB', rb: 'RB' };
  }

  function hidePadToast() {
    if (!padToast) return;
    clearTimeout(padToastTimer);
    padToast.classList.remove('show', 'above-dock');
  }

  function showPadToast(msg, aboveDock = false) {
    if (!padToast) return;
    padToast.textContent = msg;
    padToast.classList.toggle('above-dock', aboveDock);
    padToast.classList.add('show');
    clearTimeout(padToastTimer);
    padToastTimer = setTimeout(() => padToast.classList.remove('show', 'above-dock'), 3200);
  }

  function updateControlsHintText() {
    const el = document.querySelector('.controls-hint');
    if (!el) return;
    if (gpActive && isGyroSteeringActive()) {
      el.textContent = `${gpBrand.name} + Gyro: Tilt or Stick to steer · L3/R3 recenter · ${gpBrand.opt} pause.`;
    } else if (isGyroSteeringActive()) {
      el.textContent = gyroSource === 'phone'
        ? 'Tilt Gyro active: tilt your phone left & right to steer.'
        : 'Pad Gyro active: tilt your controller left & right to steer.';
    } else if (gpActive) {
      el.textContent = `${gpBrand.name}: Stick / D-Pad to steer · ${gpBrand.ok} select · ${gpBrand.opt} pause.`;
    } else if (matchMedia('(pointer: coarse)').matches) {
      el.textContent = 'Drag anywhere on the screen to steer.';
    } else {
      el.textContent = 'Drag anywhere to steer. Keyboard: arrows or WASD.';
    }
  }

  function clearGpFocus() {
    if (gpFocusedEl) {
      gpFocusedEl.classList.remove('gp-focus');
      gpFocusedEl = null;
    }
  }

  function setGpFocusEl(el) {
    if (gpFocusedEl === el) return;
    clearGpFocus();
    if (el) {
      gpFocusedEl = el;
      el.classList.add('gp-focus');
      if (typeof el.scrollIntoView === 'function') {
        try { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
      }
    }
  }

  // Clear controller focus ring if the player touches or uses a mouse
  ['pointerdown', 'touchstart'].forEach((ev) => {
    addEventListener(ev, clearGpFocus, { passive: true });
  });

  function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    let pads;
    try { pads = navigator.getGamepads(); } catch { return null; }
    if (!pads) return null;
    if (gpIndex >= 0 && pads[gpIndex] && pads[gpIndex].connected) return pads[gpIndex];
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        gpIndex = i;
        return pads[i];
      }
    }
    return null;
  }

  addEventListener('gamepadconnected', (e) => {
    const gp = e.gamepad;
    gpIndex = gp.index;
    gpActive = true;
    gpBrand = detectPadBrand(gp.id);
    gpPrevBtns = [];
    updateGyroUI();
    showPadToast(`${gpBrand.name} connected · ${gpBrand.ok} to start`);
    if (tutActive && tutStage === 0) setTutStage(0);
  });

  addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad && e.gamepad.index === gpIndex) gpIndex = -1;
    const other = getActiveGamepad();
    if (!other) {
      gpActive = false;
      gpSteerX = 0; gpSteerY = 0;
      gpPrevBtns = [];
      clearGpFocus();
      updateGyroUI();
      if (mode === 'play') togglePause();
      showPadToast('Controller disconnected');
    }
  });

  function readStickVector(ax, ay) {
    const dead = 0.16;
    const mag = Math.hypot(ax, ay);
    if (mag <= dead) return [0, 0];
    const norm = Math.min(1, (mag - dead) / (1 - dead));
    const curved = Math.pow(norm, 1.35);
    return [(ax / mag) * curved, (ay / mag) * curved];
  }

  function gpMenuItems(screenName) {
    if (screenName === 'title') {
      return ['startBtn', 'kitchenBtn', 'boardBtn', 'tutBtn', 'gyroBtn', 'installBtn']
        .map((id) => document.getElementById(id))
        .filter((el) => el && !el.classList.contains('hidden'));
    }
    if (screenName === 'pause') {
      const list = [
        document.getElementById('resumeBtn'),
        document.getElementById('pauseTutBtn'),
        document.getElementById('quitBtn'),
        document.getElementById('soundToggle')?.closest('.toggle'),
        document.getElementById('hapticsToggle')?.closest('.toggle'),
        document.getElementById('gyroToggle')?.closest('.toggle')
      ];
      const gpPanel = document.getElementById('gyroPanel');
      if (gpPanel && !gpPanel.classList.contains('hidden')) {
        list.push(
          document.getElementById('gyroPairBtn'),
          document.getElementById('gyroCenterBtn'),
          document.getElementById('gyroSensBtn'),
          document.getElementById('gyroInvertBtn')
        );
      }
      return list.filter((el) => el && !el.classList.contains('hidden'));
    }
    if (screenName === 'over') {
      return ['retryBtn', 'overKitchenBtn', 'overBoardBtn']
        .map((id) => document.getElementById(id))
        .filter((el) => el && !el.classList.contains('hidden'));
    }
    if (screenName === 'revive') {
      return ['reviveBtn', 'reviveSkipBtn']
        .map((id) => document.getElementById(id))
        .filter((el) => el && !el.classList.contains('hidden'));
    }
    if (screenName === 'kitchen') {
      if (currentShopTab === 'loadout') return Array.from(loadoutListEl.querySelectorAll('.upgrade-card'));
      if (currentShopTab === 'upgrades') return Array.from(upgradeBox.querySelectorAll('.upgrade-card'));
    }
    return [];
  }

  function handleGamepadNav(dir) {
    const scr = activeScreen;
    if (!scr) return;
    if (scr === 'kitchen' && currentShopTab === 'skins') {
      if (dir === 'left') previewIdx = (previewIdx - 1 + SKINS.length) % SKINS.length;
      else if (dir === 'right') previewIdx = (previewIdx + 1) % SKINS.length;
      else if (dir === 'up') previewIdx = (previewIdx - 3 + SKINS.length) % SKINS.length;
      else if (dir === 'down') previewIdx = (previewIdx + 3) % SKINS.length;
      tone(520, 'sine', 0.05, 0.04);
      renderKitchen();
      return;
    }
    if (scr === 'board') {
      const delta = dir === 'up' ? -110 : dir === 'down' ? 110 : 0;
      if (delta) boardList.scrollBy({ top: delta, behavior: 'smooth' });
      return;
    }
    const items = gpMenuItems(scr);
    if (!items.length) return;
    const stepDir = (dir === 'down' || dir === 'right') ? 1 : -1;
    gpFocusIdx = (gpFocusIdx + stepDir + items.length) % items.length;
    setGpFocusEl(items[gpFocusIdx]);
    tone(520, 'sine', 0.04, 0.03);
  }

  function handleGamepadAction(action) {
    unlockAudio(true);
    if (document.activeElement && document.activeElement.tagName === 'INPUT') {
      if (action === 'back') document.activeElement.blur();
      return;
    }
    if (mode === 'play') {
      if (action === 'start') togglePause();
      else if (action === 'back' && tutActive) finishTutorial(true);
      else if (action === 'recenter' && isGyroSteeringActive()) recenterGyro(true);
      return;
    }
    const scr = activeScreen;
    if (scr === 'revive') {
      if (action === 'back') { declineRevive(); return; }
      if (action === 'ok') {
        const items = gpMenuItems('revive');
        const target = gpFocusedEl && items.includes(gpFocusedEl) ? gpFocusedEl : document.getElementById('reviveBtn');
        if (target) target.click();
      }
      return;
    }
    if (scr === 'pause') {
      if (action === 'back' || action === 'start') { togglePause(); return; }
      if (action === 'ok') {
        const items = gpMenuItems('pause');
        const target = gpFocusedEl && items.includes(gpFocusedEl) ? gpFocusedEl : document.getElementById('resumeBtn');
        if (target) target.click();
      }
      return;
    }
    if (scr === 'title') {
      if (action === 'start') { startRun(false); return; }
      if (action === 'y') { openKitchen(); return; }
      if (action === 'x') { openBoard(false); return; }
      if (action === 'ok') {
        const items = gpMenuItems('title');
        const target = gpFocusedEl && items.includes(gpFocusedEl) ? gpFocusedEl : document.getElementById('startBtn');
        if (target) target.click();
      }
      return;
    }
    if (scr === 'over') {
      if (action === 'start') { startRun(false); return; }
      if (action === 'y') { openKitchen(); return; }
      if (action === 'x') { openBoard(false); return; }
      if (action === 'back') { toTitle(); return; }
      if (action === 'ok') {
        const items = gpMenuItems('over');
        const target = gpFocusedEl && items.includes(gpFocusedEl) ? gpFocusedEl : document.getElementById('retryBtn');
        if (target) target.click();
      }
      return;
    }
    if (scr === 'kitchen') {
      if (action === 'back') { toTitle(); return; }
      if (action === 'start') { startRun(false); return; }
      if (action === 'lb' || action === 'rb') {
        const tabs = ['skins', 'loadout', 'upgrades'];
        const nextIdx = (tabs.indexOf(currentShopTab) + (action === 'rb' ? 1 : -1) + tabs.length) % tabs.length;
        setShopTab(tabs[nextIdx]);
        tone(520, 'sine', 0.05, 0.04);
        gpFocusIdx = 0;
        const items = gpMenuItems('kitchen');
        setGpFocusEl(currentShopTab === 'skins' ? skinGrid.children[previewIdx] : (items[0] || null));
        return;
      }
      if (currentShopTab === 'skins') {
        if (action === 'ok') stageActionBtn.click();
        else if (action === 'x' && !stageUpgradeBtn.classList.contains('hidden')) stageUpgradeBtn.click();
      } else if (action === 'ok') {
        const items = gpMenuItems('kitchen');
        const target = gpFocusedEl && items.includes(gpFocusedEl) ? gpFocusedEl : items[0];
        if (target) target.click();
      }
      return;
    }
    if (scr === 'board') {
      if (action === 'back') { toTitle(); return; }
      if (action === 'x') { openBoard(true); return; }
      if (action === 'ok' || action === 'start') { startRun(false); return; }
    }
  }

  function pollGamepad(now) {
    const gp = getActiveGamepad();
    if (!gp) {
      gpSteerX = 0; gpSteerY = 0;
      return;
    }
    if (!gpActive) {
      gpActive = true;
      gpBrand = detectPadBrand(gp.id);
      updateControlsHintText();
    }

    const btns = gp.buttons || [];
    const down = (i) => Boolean(btns[i] && (btns[i].pressed || btns[i].value > 0.5));
    const justPressed = (i) => down(i) && !gpPrevBtns[i];

    // Analog steering: Left Stick (0,1), falling back to Right Stick (2,3) + D-Pad (12..15)
    let [sx, sy] = readStickVector(gp.axes?.[0] || 0, gp.axes?.[1] || 0);
    if (sx === 0 && sy === 0 && gp.axes && gp.axes.length >= 4) {
      [sx, sy] = readStickVector(gp.axes[2] || 0, gp.axes[3] || 0);
    }
    let dUp = down(12), dDown = down(13), dLeft = down(14), dRight = down(15);
    if (gp.mapping !== 'standard' && !dUp && !dDown && !dLeft && !dRight && gp.axes && gp.axes.length >= 8) {
      if (gp.axes[6] < -0.5) dLeft = true;
      else if (gp.axes[6] > 0.5) dRight = true;
      if (gp.axes[7] < -0.5) dUp = true;
      else if (gp.axes[7] > 0.5) dDown = true;
    }
    let dx = sx, dy = sy;
    if (dLeft) dx = -1;
    else if (dRight) dx = 1;
    if (dUp) dy = -1;
    else if (dDown) dy = 1;
    // Normalize diagonal D-Pad input so diagonal isn't faster than cardinal
    if ((dLeft || dRight) && (dUp || dDown)) { dx *= 0.7071; dy *= 0.7071; }
    gpSteerX = dx;
    gpSteerY = dy;

    // Edge-triggered button actions (standard W3C Gamepad mapping: Stadia / PS4 / PS5 / Xbox)
    if (justPressed(0)) handleGamepadAction('ok');       // A / Cross
    else if (justPressed(1)) handleGamepadAction('back'); // B / Circle
    else if (justPressed(2)) handleGamepadAction('x');    // X / Square
    else if (justPressed(3)) handleGamepadAction('y');    // Y / Triangle
    else if (justPressed(4)) handleGamepadAction('lb');   // LB / L1
    else if (justPressed(5)) handleGamepadAction('rb');   // RB / R1
    else if (justPressed(9) || justPressed(8)) handleGamepadAction('start'); // Start / Options / Menu
    else if (justPressed(10) || justPressed(11)) handleGamepadAction('recenter'); // L3 / R3 recenter gyro

    // Optional standard Gamepad API pose fallback when no WebHID IMU device is attached
    if (save.gyro && !hidDevice && gp.pose) {
      readGamepadPose(gp.pose);
    }

    // Menu directional navigation with crisp repeat delay
    if (mode !== 'play') {
      let dir = '';
      if (dUp || sy < -0.55) dir = 'up';
      else if (dDown || sy > 0.55) dir = 'down';
      else if (dLeft || sx < -0.55) dir = 'left';
      else if (dRight || sx > 0.55) dir = 'right';

      if (dir) {
        if (dir !== gpNavDir) {
          gpNavDir = dir;
          gpNavNextAt = now + 310;
          handleGamepadNav(dir);
        } else if (now >= gpNavNextAt) {
          gpNavNextAt = now + 135;
          handleGamepadNav(dir);
        }
      } else {
        gpNavDir = '';
      }
    } else {
      gpNavDir = '';
    }

    // Snapshot button states for next frame's edge detection
    const len = btns.length;
    if (gpPrevBtns.length !== len) gpPrevBtns = new Array(len).fill(false);
    for (let i = 0; i < len; i++) gpPrevBtns[i] = down(i);
  }

  // ---------------------------------------------------------------------------
  // Controller Gyroscope Steering (WebHID PS4/PS5/Switch + GamepadPose + Phone Tilt)
  // ---------------------------------------------------------------------------
  const HID_GYRO_FILTERS = [
    { vendorId: 0x054c, productId: 0x05c4 }, // Sony DualShock 4 v1
    { vendorId: 0x054c, productId: 0x09cc }, // Sony DualShock 4 v2
    { vendorId: 0x054c, productId: 0x0ba0 }, // Sony DualShock 4 USB Wireless Adaptor
    { vendorId: 0x054c, productId: 0x0ce6 }, // Sony DualSense (PS5)
    { vendorId: 0x054c, productId: 0x0df2 }, // Sony DualSense Edge (PS5)
    { vendorId: 0x057e, productId: 0x2009 }, // Nintendo Switch Pro Controller
    { vendorId: 0x057e, productId: 0x2006 }, // Nintendo Joy-Con (L)
    { vendorId: 0x057e, productId: 0x2007 }, // Nintendo Joy-Con (R)
    { vendorId: 0x057e, productId: 0x200e }  // Nintendo Joy-Con Charging Grip
  ];
  const GYRO_SENS_MAP = { low: 0.72, med: 1.0, high: 1.45 };
  const GYRO_SENS_LABEL = { low: 'Low', med: 'Med', high: 'High' };

  let hidDevice = null;
  let hidDevKind = '';
  let hidTransport = '';
  let hidDevLabel = '';
  let gyroSource = 'none'; // 'none' | 'hid' | 'pose' | 'phone'
  let gyroHasSample = false;
  let gyroRoll = 0, gyroPitch = 0;
  let gyroZeroRoll = 0, gyroZeroPitch = 0;
  let gyroRateX = 0;
  let gyroSteerX = 0, gyroSteerY = 0;
  let gyroLastAt = 0;
  let phoneGyroBound = false;

  const gyroBtnEl = document.getElementById('gyroBtn');
  const gyroToggleEl = document.getElementById('gyroToggle');
  const gyroPanelEl = document.getElementById('gyroPanel');
  const gyroStatusEl = document.getElementById('gyroStatus');
  const gyroMeterDotEl = document.getElementById('gyroMeterDot');
  const gyroPairBtnEl = document.getElementById('gyroPairBtn');
  const gyroCenterBtnEl = document.getElementById('gyroCenterBtn');
  const gyroSensBtnEl = document.getElementById('gyroSensBtn');
  const gyroInvertBtnEl = document.getElementById('gyroInvertBtn');

  function hasWebHid() {
    return typeof navigator !== 'undefined' && Boolean(navigator.hid && typeof navigator.hid.requestDevice === 'function');
  }

  function isGyroSteeringActive() {
    return Boolean(save.gyro && gyroSource !== 'none');
  }

  function hidKindOf(dev) {
    if (!dev) return '';
    if (dev.vendorId === 0x054c) {
      if (dev.productId === 0x0ce6 || dev.productId === 0x0df2) return 'dualsense';
      return 'ds4';
    }
    if (dev.vendorId === 0x057e) return 'switch';
    return '';
  }

  function hidNameOf(dev, kind) {
    if (kind === 'dualsense') return dev.productId === 0x0df2 ? 'DualSense Edge' : 'DualSense (PS5)';
    if (kind === 'ds4') return 'DualShock 4 (PS4)';
    if (kind === 'switch') {
      if (dev.productId === 0x2006) return 'Joy-Con (L)';
      if (dev.productId === 0x2007) return 'Joy-Con (R)';
      return 'Switch Pro';
    }
    return dev.productName || 'Controller Gyro';
  }

  function applyGyroCurve(val, dead, maxAng) {
    const abs = Math.abs(val);
    if (abs <= dead) return 0;
    const norm = Math.min(1, (abs - dead) / Math.max(0.05, maxAng - dead));
    return Math.sign(val) * Math.pow(norm, 1.25);
  }

  function updateGyroSteer() {
    if (!save.gyro || !gyroHasSample) {
      gyroSteerX = 0;
      gyroSteerY = 0;
      if (gyroMeterDotEl) gyroMeterDotEl.style.transform = 'translateX(0px)';
      return;
    }
    const sens = GYRO_SENS_MAP[save.gyroSens] || 1.0;
    const inv = save.gyroInvert ? -1 : 1;
    const dx = (gyroRoll - gyroZeroRoll) * inv;
    const dy = (gyroPitch - gyroZeroPitch);
    let nx = applyGyroCurve(dx, 0.055, 0.38 / sens);
    if (Math.abs(gyroRateX) > 0.03) {
      nx = Math.max(-1, Math.min(1, nx + gyroRateX * 0.24 * inv * sens));
    }
    const ny = applyGyroCurve(dy, 0.085, 0.46 / sens) * 0.72;
    gyroSteerX = nx;
    gyroSteerY = ny;
    if (gyroMeterDotEl && activeScreen === 'pause') {
      gyroMeterDotEl.style.transform = `translateX(${(nx * 32).toFixed(1)}px)`;
    }
  }

  function feedImuSample(ax, ay, az, gxDeg, gyDeg, gzDeg, src) {
    gyroSource = src;
    gyroLastAt = performance.now();
    const mag = Math.hypot(ax, ay, az);
    if (mag > 0.45 && mag < 2.3) {
      const accRoll = Math.atan2(ax, Math.hypot(ay, az));
      const accPitch = Math.atan2(az, Math.abs(ay) + 0.01);
      if (!gyroHasSample) {
        gyroRoll = accRoll;
        gyroPitch = accPitch;
        gyroZeroRoll = accRoll;
        gyroZeroPitch = accPitch;
        gyroHasSample = true;
      } else {
        gyroRoll += (accRoll - gyroRoll) * 0.24;
        gyroPitch += (accPitch - gyroPitch) * 0.24;
      }
    }
    // Instant angular-velocity lead for crisp micro-dodges (decayed every frame)
    const rate = ((-gzDeg) - gyDeg * 0.45) / 180;
    if (Number.isFinite(rate)) {
      gyroRateX = Math.max(-0.45, Math.min(0.45, gyroRateX * 0.5 + rate * 0.5));
    }
    updateGyroSteer();
  }

  function readGamepadPose(pose) {
    if (!pose) return;
    if (pose.orientation && pose.orientation.length >= 4) {
      const [qx, qy, qz, qw] = pose.orientation;
      if (qx || qy || qz || qw) {
        gyroSource = 'pose';
        gyroLastAt = performance.now();
        const sinr = 2 * (qw * qz + qx * qy);
        const cosr = 1 - 2 * (qy * qy + qz * qz);
        const roll = -Math.atan2(sinr, cosr);
        const sinp = Math.max(-1, Math.min(1, 2 * (qw * qx - qy * qz)));
        const pitch = Math.asin(sinp);
        if (!gyroHasSample) {
          gyroRoll = roll; gyroPitch = pitch;
          gyroZeroRoll = roll; gyroZeroPitch = pitch;
          gyroHasSample = true;
        } else {
          gyroRoll += (roll - gyroRoll) * 0.28;
          gyroPitch += (pitch - gyroPitch) * 0.28;
        }
        updateGyroSteer();
      }
    }
  }

  function recenterGyro(notify = false) {
    if (gyroHasSample) {
      gyroZeroRoll = gyroRoll;
      gyroZeroPitch = gyroPitch;
      gyroRateX = 0;
      updateGyroSteer();
    }
    if (notify) {
      buzz(14);
      showPadToast('Gyro recentered');
    }
  }

  function onHidInputReport(e) {
    const { reportId, data } = e;
    if (!data || data.byteLength < 24) return;
    let gx = 0, gy = 0, gz = 0, ax = 0, ay = 0, az = 0;

    const prevTransport = hidTransport;
    if (hidDevKind === 'dualsense') {
      let off = -1;
      if (reportId === 0x01 && data.byteLength >= 27) { off = 15; hidTransport = 'USB'; }
      else if (reportId === 0x31 && data.byteLength >= 28) { off = 16; hidTransport = 'BT'; }
      if (off < 0) return;
      gx = data.getInt16(off, true) / 16.384;
      gy = data.getInt16(off + 2, true) / 16.384;
      gz = data.getInt16(off + 4, true) / 16.384;
      ax = data.getInt16(off + 6, true) / 8192;
      ay = data.getInt16(off + 8, true) / 8192;
      az = data.getInt16(off + 10, true) / 8192;
      feedImuSample(ax, ay, az, gx, gy, gz, 'hid');
    } else if (hidDevKind === 'ds4') {
      let off = -1;
      if (reportId === 0x01 && data.byteLength >= 24) { off = 12; hidTransport = 'USB'; }
      else if (reportId === 0x11 && data.byteLength >= 26) { off = 14; hidTransport = 'BT'; }
      if (off < 0) return;
      gx = data.getInt16(off, true) / 16.384;
      gy = data.getInt16(off + 2, true) / 16.384;
      gz = data.getInt16(off + 4, true) / 16.384;
      ax = data.getInt16(off + 6, true) / 8192;
      ay = data.getInt16(off + 8, true) / 8192;
      az = data.getInt16(off + 10, true) / 8192;
      feedImuSample(ax, ay, az, gx, gy, gz, 'hid');
    } else if (hidDevKind === 'switch') {
      if (reportId !== 0x30 || data.byteLength < 48) return;
      hidTransport = 'IMU';
      // Report 0x30 carries 3 consecutive 12-byte IMU sub-samples starting at byte 12 (after stripped reportId)
      let rawAx = 0, rawAy = 0, rawAz = 0, rawGx = 0, rawGy = 0, rawGz = 0;
      for (let i = 0; i < 3; i++) {
        const b = 12 + i * 12;
        rawAx += data.getInt16(b, true);
        rawAy += data.getInt16(b + 2, true);
        rawAz += data.getInt16(b + 4, true);
        rawGx += data.getInt16(b + 6, true);
        rawGy += data.getInt16(b + 8, true);
        rawGz += data.getInt16(b + 10, true);
      }
      rawAx /= (3 * 4096); rawAy /= (3 * 4096); rawAz /= (3 * 4096);
      rawGx /= (3 * 16.384); rawGy /= (3 * 16.384); rawGz /= (3 * 16.384);
      // Map Switch (+X forward, +Y left, +Z up) into unified PlayStation frame (+X right tilt, +Y up, +Z back)
      feedImuSample(-rawAy, rawAz, -rawAx, -rawGy, rawGz, -rawGx, 'hid');
    }
    if (hidTransport && hidTransport !== prevTransport) updateGyroUI();
  }

  async function detachHidDevice() {
    if (!hidDevice) return;
    try { hidDevice.removeEventListener('inputreport', onHidInputReport); } catch {}
    hidDevice = null;
    hidDevKind = '';
    hidTransport = '';
    hidDevLabel = '';
    if (gyroSource === 'hid') {
      gyroSource = phoneGyroBound && save.gyro ? 'phone' : 'none';
      gyroHasSample = false;
      gyroSteerX = 0; gyroSteerY = 0;
    }
    updateGyroUI();
  }

  async function attachHidDevice(dev, silent = false) {
    const kind = hidKindOf(dev);
    if (!kind) return false;
    if (hidDevice && hidDevice !== dev) await detachHidDevice();
    try {
      if (!dev.opened) await dev.open();
    } catch {
      if (!silent) showPadToast('Could not open controller gyro — close DS4Windows/Steam and retry');
      return false;
    }
    hidDevice = dev;
    hidDevKind = kind;
    hidDevLabel = hidNameOf(dev, kind);
    hidTransport = '';
    gyroSource = 'hid';
    gyroHasSample = false;
    gyroRateX = 0;

    dev.addEventListener('inputreport', onHidInputReport);

    // Wake up full Bluetooth IMU stream when needed (harmless over USB)
    try {
      if (kind === 'ds4' && typeof dev.receiveFeatureReport === 'function') {
        await dev.receiveFeatureReport(0x02);
      } else if (kind === 'dualsense' && typeof dev.receiveFeatureReport === 'function') {
        await dev.receiveFeatureReport(0x05);
      } else if (kind === 'switch' && typeof dev.sendReport === 'function') {
        const sendSub = async (pkt, sub, arg) => {
          const buf = new Uint8Array(48);
          buf[0] = pkt & 0x0f;
          buf.set([0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40], 1);
          buf[9] = sub;
          buf[10] = arg;
          await dev.sendReport(0x01, buf);
        };
        await sendSub(0, 0x03, 0x30); // Standard Full Input Report 0x30
        await new Promise((r) => setTimeout(r, 25));
        await sendSub(1, 0x40, 0x01); // Enable 6-axis IMU
      }
    } catch {}

    updateGyroUI();
    if (!silent) showPadToast(`${hidDevLabel} gyro ready · Tilt to steer`);
    if (tutActive && tutStage === 0) setTutStage(0);
    return true;
  }

  async function requestPadGyro() {
    if (!hasWebHid()) {
      return enablePhoneGyro();
    }
    try {
      const devs = await navigator.hid.requestDevice({ filters: HID_GYRO_FILTERS });
      if (!devs || !devs.length) {
        if (gpActive && /xbox|stadia/i.test(gpBrand.name)) {
          showPadToast('PS4, PS5 & Switch pads have built-in gyro (Xbox/Stadia do not)');
        }
        return false;
      }
      save.gyro = true;
      persist();
      const ok = await attachHidDevice(devs[0], false);
      updateGyroUI();
      return ok;
    } catch {
      return false;
    }
  }

  function onDeviceOrientation(e) {
    if (!save.gyro || hidDevice) return;
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;
    const rad = Math.PI / 180;
    const roll = Math.max(-75, Math.min(75, e.gamma)) * rad;
    const pitch = Math.max(-75, Math.min(75, e.beta - 45)) * rad;
    gyroSource = 'phone';
    gyroLastAt = performance.now();
    if (!gyroHasSample) {
      gyroRoll = roll; gyroPitch = pitch;
      gyroZeroRoll = roll; gyroZeroPitch = pitch;
      gyroHasSample = true;
    } else {
      gyroRoll += (roll - gyroRoll) * 0.25;
      gyroPitch += (pitch - gyroPitch) * 0.25;
    }
    updateGyroSteer();
  }

  async function enablePhoneGyro() {
    if (typeof DeviceOrientationEvent === 'undefined') {
      showPadToast('No gyroscope found — use Chrome/Edge with PS4, PS5 or Switch pad');
      return false;
    }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          showPadToast('Motion sensor permission denied');
          return false;
        }
      }
    } catch {
      showPadToast('Tap Gyro steer directly to allow phone tilt');
      return false;
    }
    if (!phoneGyroBound) {
      addEventListener('deviceorientation', onDeviceOrientation, true);
      phoneGyroBound = true;
    }
    gyroSource = 'phone';
    gyroHasSample = false;
    save.gyro = true;
    persist();
    updateGyroUI();
    showPadToast('Tilt Gyro on · Tilt left & right to steer');
    if (tutActive && tutStage === 0) setTutStage(0);
    return true;
  }

  async function autoAttachPairedHid() {
    if (!hasWebHid()) return;
    try {
      const devs = await navigator.hid.getDevices();
      const match = devs.find((d) => hidKindOf(d));
      if (match) await attachHidDevice(match, true);
    } catch {}
    navigator.hid.addEventListener('connect', (e) => {
      if (e.device && hidKindOf(e.device) && !hidDevice) attachHidDevice(e.device, false);
    });
    navigator.hid.addEventListener('disconnect', (e) => {
      if (e.device && e.device === hidDevice) {
        detachHidDevice();
        showPadToast('Controller gyro disconnected');
      }
    });
  }

  function updateGyroUI() {
    const canHid = hasWebHid();
    const canPhone = typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    if (gyroToggleEl) gyroToggleEl.checked = save.gyro;
    if (gyroSensBtnEl) gyroSensBtnEl.textContent = `Sens: ${GYRO_SENS_LABEL[save.gyroSens] || 'Med'}`;
    if (gyroInvertBtnEl) gyroInvertBtnEl.textContent = `Flip: ${save.gyroInvert ? 'On' : 'Off'}`;

    if (gyroPanelEl) {
      const showPanel = save.gyro || Boolean(hidDevice);
      gyroPanelEl.classList.toggle('hidden', !showPanel);
    }
    if (gyroPairBtnEl) {
      const needPair = canHid && !hidDevice;
      gyroPairBtnEl.classList.toggle('hidden', !needPair);
      gyroPairBtnEl.classList.toggle('accent', needPair && save.gyro);
    }
    if (gyroStatusEl) {
      if (hidDevice) {
        const modeTag = hidTransport ? ` (${hidTransport})` : '';
        gyroStatusEl.textContent = save.gyro
          ? `${hidDevLabel}${modeTag} · L3/R3 recenter`
          : `${hidDevLabel} paired (toggle Gyro on)`;
      } else if (gyroSource === 'pose' && save.gyro) {
        gyroStatusEl.textContent = 'Gamepad Gyro active · L3/R3 recenter';
      } else if (gyroSource === 'phone' && save.gyro) {
        gyroStatusEl.textContent = 'Phone Tilt Gyro active · Tilt to steer';
      } else if (canHid) {
        gyroStatusEl.textContent = 'Tap Connect pad for PS4, PS5 or Switch gyro';
      } else {
        gyroStatusEl.textContent = 'Tilt device left & right to steer';
      }
    }
    if (gyroBtnEl) {
      const visible = canHid || canPhone || gpActive || save.gyro;
      gyroBtnEl.classList.toggle('hidden', !visible);
      gyroBtnEl.classList.toggle('gyro-on', isGyroSteeringActive());
      if (hidDevice && save.gyro) gyroBtnEl.textContent = 'Pad Gyro: On';
      else if (gyroSource === 'phone' && save.gyro) gyroBtnEl.textContent = 'Tilt Gyro: On';
      else if (canHid) gyroBtnEl.textContent = hidDevice ? 'Pad Gyro: Off' : 'Connect Pad Gyro';
      else gyroBtnEl.textContent = save.gyro ? 'Tilt Gyro: On' : 'Tilt Gyro: Off';
    }
    updateControlsHintText();
  }

  async function toggleGyroFromUser() {
    if (save.gyro && (hidDevice || gyroSource === 'phone' || gyroSource === 'pose')) {
      save.gyro = false;
      gyroSteerX = 0; gyroSteerY = 0;
      persist();
      updateGyroUI();
      showPadToast('Gyro steering off');
      return;
    }
    if (hasWebHid()) {
      if (hidDevice) {
        save.gyro = true;
        persist();
        recenterGyro(false);
        updateGyroUI();
        showPadToast(`${hidDevLabel} gyro on · Tilt to steer`);
      } else {
        await requestPadGyro();
      }
    } else {
      await enablePhoneGyro();
    }
  }

  // ---------------------------------------------------------------------------
  // Update (one fixed 1/60 s step)
  // ---------------------------------------------------------------------------
  function step() {
    const sy = H / 800; // vertical speed scale
    const scroll = mode === 'play' ? speed : (mode === 'dying' ? speed * 0.15 : 1.2 * sy);

    for (const s of stars) {
      s.y += scroll * s.z * 0.45;
      if (s.y > H) { s.y = -2; s.x = Math.random() * W; }
      s.tw += 0.04;
    }
    for (const f of flora) {
      f.y += scroll * f.z * 0.32;
      f.rot += f.vrot;
      if (f.y > H + 120 * U) { f.y = -120 * U; f.x = Math.random() * W; }
    }
    if (zoneFade < 1) zoneFade = Math.min(1, zoneFade + 0.012);

    updateParticles();

    if (mode === 'dying') {
      dyingT--;
      if (shake > 0) shake *= 0.9;
      if (dyingT <= 0) {
        if (canOfferRevive()) openRevive();
        else gameOver();
      }
      return;
    }
    if (mode === 'revive') {
      reviveTimer--;
      const pct = Math.max(0, (reviveTimer / REVIVE_FRAMES) * 100);
      reviveFillEl.style.width = pct + '%';
      const secs = Math.max(0, Math.ceil(reviveTimer / 60));
      setText(reviveCountEl, 'rv', secs + 's');
      if (reviveTimer <= 0) declineRevive();
      return;
    }
    if (mode !== 'play') return;

    timeAlive++;

    // keyboard + gamepad analog/D-pad + controller gyroscope steering
    const k = 7.5 * U;
    let kx = 0, ky = 0;
    if (keys.arrowleft || keys.a) kx -= k;
    if (keys.arrowright || keys.d) kx += k;
    if (keys.arrowup || keys.w) ky -= k;
    if (keys.arrowdown || keys.s) ky += k;
    if (gpSteerX || gpSteerY) {
      const gpSp = 9.0 * U;
      kx += gpSteerX * gpSp;
      ky += gpSteerY * gpSp;
    } else if (isGyroSteeringActive() && (gyroSteerX || gyroSteerY)) {
      const gySp = 9.2 * U;
      kx += gyroSteerX * gySp;
      ky += gyroSteerY * gySp;
    }
    if (kx || ky) {
      player.x += kx; player.y += ky; player.vx = kx;
      if (tutActive) tutMoved += Math.hypot(kx, ky);
      clampPlayer();
    }

    // tilt follows sideways motion
    player.tilt += (Math.max(-0.6, Math.min(0.6, player.vx * 0.05)) - player.tilt) * 0.25;
    player.vx *= 0.6;

    // progression
    let speedMult = nitroTimer > 0 ? 2.75 : emuTimer > 0 ? 0.5 : 1;
    if (tutActive) {
      // Gentle Subway-Surfers-style slow-mo assist when a tutorial meteor approaches the player
      const closeMeteor = tutStage === 2 && obstacles.some((o) => o.y > H * 0.25 && o.y < player.y - 20 * U && Math.abs(o.x - player.x) < 62 * U);
      speedMult = closeMeteor ? 0.58 : 0.82;
    }
    distance += (speed / sy);
    speed = (tutActive ? (H / 800) * 3.4 : baseSpeed()) * speedMult;
    addScore(combo * (jollofTimer > 0 ? 2 : 1));
    if (jollofTimer === 0 && comboTimer > 0 && --comboTimer === 0) combo = 1;
    if (power > 0) power--;
    if (emuTimer > 0) emuTimer--;
    if (magnetTimer > 0) magnetTimer--;
    if (jollofTimer > 0) jollofTimer--;
    if (nitroTimer > 0) nitroTimer--;
    if (invulnTimer > 0) invulnTimer--;
    if (drunkPopup) {
      drunkPopup.life -= 0.014;
      if (drunkPopup.life <= 0) drunkPopup = null;
    }
    if (shake > 0) shake *= 0.88;
    if (flash > 0) flash -= 0.05;

    if (tutActive) {
      stepTutorial();
    } else if (inSecret) {
      if (--secretStepT <= 0) {
        secretStepT = 175;
        prevZone = secretZoneIdx;
        secretZoneIdx = (secretZoneIdx + 1) % SECRET_ZONES.length;
        zoneFade = 0;
        banner(SECRET_ZONES[secretZoneIdx].name, 'Secret Era');
        tone(640, 'triangle', 0.2, 0.06, 200);
      }
      if (--secretTimer <= 0) {
        // Randomly pull player back to normal game
        inSecret = false;
        obstacles = [];
        invulnTimer = 75;
        zoneFade = 0;
        flash = 0.7;
        banner(ZONES[zoneIdx].name, 'Returned to Lagos Space');
        playSfx('whoosh1', 0.58);
        floatText(player.x, player.y - 30 * U, 'Pulled back!', '#ff4d8d');
      }
    } else {
      zoneFrame++;
      if (zoneFrame === ZONE_FRAMES - 12 * 60) {
        // Quietly prefetch next song ~12s before the 1:20 zone boundary
        prefetchBgmRaw(BGM_WAVE[(bgmWaveIdx + 1) % BGM_WAVE.length]);
      } else if (zoneFrame === ZONE_FRAMES - 5 * 60) {
        // Pre-decode ~5s before the 1:20 zone boundary so the transition fires with 0ms delay
        predecodeBgm(BGM_WAVE[(bgmWaveIdx + 1) % BGM_WAVE.length]);
      }
      if (zoneFrame >= ZONE_FRAMES) {
        zoneFrame = 0;
        zoneNumber++;
        prevZone = zoneIdx;
        zoneIdx = (zoneIdx + 1) % ZONES.length;
        zoneFade = 0;
        banner(ZONES[zoneIdx].name, 'Zone ' + zoneNumber);
        advanceBgmWave();
        tone(520, 'triangle', 0.25, 0.06, 260);
      }
      if (distance > 1600 && --wormholeT <= 0) {
        spawnWormhole();
        wormholeT = Math.round(rand(850, 1450));
      }
    }

    // trail
    const skin = currentSkin();
    player.trail.push({ x: player.x, y: player.y, life: 1 });
    if (player.trail.length > 18) player.trail.shift();
    for (const t of player.trail) { t.y += speed * 0.9; t.life -= 0.055; }
    if (skin.id === 'boli' && Math.random() < 0.4) particles.push({ x: player.x + rand(-6, 6) * U, y: player.y + 10 * U, vx: rand(-0.5, 0.5), vy: speed * 0.5, r: rand(1, 2.4) * U, color: '#ff7a1a', life: 1, decay: 0.03 });

    // spawning (paused during interactive tutorial so only scripted lessons appear)
    if (!tutActive) {
      const difficulty = Math.min(1, distance / 30000);
      if (--spawnT <= 0) {
        const r = Math.random();
        if (r < 0.28) spawnZoneHazard(inSecret ? (secretZoneIdx % ZONES.length) : zoneIdx);
        else if (distance > 2500 && r < 0.4) spawnVortex();
        else spawnMeteor();
        spawnT = Math.round(rand(34, 56) * (1 - difficulty * 0.5));
      }
      if (distance > 1800 && --streakT <= 0) {
        spawnStreak();
        streakT = Math.round(rand(420, 620) * (1 - difficulty * 0.4));
        spawnT = Math.max(spawnT, 50); // breathing room around a streak
      }
      if (cowrieCooldown > 0) cowrieCooldown--;
      if (--pickupT <= 0) { spawnPickup(); pickupT = Math.round(rand(30, 60)); }
    }

    updateObstacles(sy);
    if (mode !== 'play') return;
    updatePickups();

    for (let i = texts.length - 1; i >= 0; i--) {
      texts[i].y -= 0.9 * U; texts[i].life -= 0.022;
      if (texts[i].life <= 0) texts.splice(i, 1);
    }
  }

  const CALLOUTS = ['Sharp!', 'Too sweet!', 'Odogwu!', 'Chai, close!'];
  function payNearMiss(o) {
    combo = Math.min(10, combo + 1);
    comboTimer = comboDuration();
    const pts = 50 * combo;
    addScore(pts);
    const word = combo >= 4 ? `Odogwu! x${combo}` : combo > 2 ? `${CALLOUTS[combo % CALLOUTS.length]} x${combo}` : 'Sharp!';
    floatText(player.x, player.y - 34 * U, word, '#7ef0d0');
    tone(620 + combo * 45, 'sine', 0.09, 0.05);
    buzz(8);
  }

  function updateObstacles(sy) {
    const p = player;
    const pr = p.r * (skinStats(currentSkin()).hitboxScale || 1);
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];

      if (o.type === 'streak') {
        if (o.warn > 0) { o.warn--; o.phase += 0.2; continue; } // warning flash at the top first
        o.y += speed * o.vy;
        o.phase += 0.3;
        const dy = Math.abs(p.y - o.y);
        const gl = o.x - o.gap / 2, gr = o.x + o.gap / 2;
        const inGap = p.x - pr * 0.6 > gl && p.x + pr * 0.6 < gr;
        if (dy < o.h / 2 + pr * 0.6) {
          if (!inGap) {
            return hitHazard(o, i, 'streak') ? undefined : undefined;
          }
          o.minD = Math.min(o.minD, p.x - pr - gl, gr - (p.x + pr));
        }
        if (!o.paid && o.y > p.y + pr) {
          o.paid = true;
          if (o.minD < 22 * U) payNearMiss(o);
        }
        if (o.y > H + 40) obstacles.splice(i, 1);
        continue;
      }

      if (o.type === 'danfo') {
        o.y += speed * 0.22;
        if (o.warn > 0) { o.warn--; o.phase += 0.32; continue; }
        o.x += o.vx;
        o.phase += 0.35;
        const adx = Math.abs(p.x - o.x), ady = Math.abs(p.y - o.y);
        const hitW = o.w * 0.41 + pr * 0.5, hitH = o.h * 0.33 + pr * 0.5;
        if (adx < hitW && ady < hitH) {
          hitHazard(o, i, 'danfo');
          if (mode !== 'play') return;
          continue;
        }
        const edgeD = Math.hypot(Math.max(0, adx - hitW), Math.max(0, ady - hitH));
        o.minD = Math.min(o.minD, edgeD);
        if (!o.paid && ((o.dir > 0 && o.x > p.x + o.w * 0.6) || (o.dir < 0 && o.x < p.x - o.w * 0.6))) {
          o.paid = true;
          if (o.minD < 28 * U && o.minD > 0) payNearMiss(o);
        }
        if (o.x < -o.w || o.x > W + o.w || o.y > H + o.h) obstacles.splice(i, 1);
        continue;
      }

      if (o.type === 'wind') {
        o.y += speed * o.vy;
        o.phase += 0.18;
        if (Math.abs(p.y - o.y) < o.bandH * 0.5) {
          p.x += o.dir * 2.3 * U;
          clampPlayer();
        }
        if (o.y > H + o.bandH) obstacles.splice(i, 1);
        continue;
      }

      if (o.type === 'skewer') {
        o.y += speed * o.vy;
        o.rot += o.vrot;
        // Distance from player to rotating skewer segment
        const hx = Math.cos(o.rot) * (o.len * 0.5), hy = Math.sin(o.rot) * (o.len * 0.5);
        const ax = o.x - hx, ay = o.y - hy, bx = o.x + hx, by = o.y + hy;
        const abx = bx - ax, aby = by - ay;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * abx + (p.y - ay) * aby) / (abx * abx + aby * aby || 1)));
        const cx = ax + t * abx, cy = ay + t * aby;
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < o.r + pr * 0.68) {
          hitHazard(o, i, 'skewer');
          if (mode !== 'play') return;
          continue;
        }
        o.minD = Math.min(o.minD, d - o.r - pr * 0.68);
        if (!o.paid && o.y - o.len * 0.5 > p.y) {
          o.paid = true;
          if (o.minD < 24 * U && o.minD > 0) payNearMiss(o);
        }
        if (o.y > H + o.len) obstacles.splice(i, 1);
        continue;
      }

      if (o.type === 'wormhole') {
        o.y += speed * o.vy;
        o.rot += 0.08;
        const dw = Math.hypot(p.x - o.x, p.y - o.y);
        if (dw < o.r + p.r * 0.8) {
          // Warp into Secret Presidential Realm
          inSecret = true;
          secretTimer = Math.round(rand(450, 880));
          secretStepT = 175;
          secretZoneIdx = Math.floor(Math.random() * SECRET_ZONES.length);
          prevZone = secretZoneIdx;
          zoneFade = 0;
          obstacles = [];
          invulnTimer = 60;
          flash = 0.85;
          burst(p.x, p.y, '#ff4d8d', 28, 6);
          burst(p.x, p.y, '#6b0f2b', 18, 4);
          banner(SECRET_ZONES[secretZoneIdx].name, 'Secret Era');
          playSfx('warp2', 0.6);
          buzz([20, 30, 40]);
          return;
        }
        if (o.y > H + o.r * 3) obstacles.splice(i, 1);
        continue;
      }
      if (o.type === 'bubble') {
        o.x += o.vx;
        o.y += speed * o.vy;
        if (o.y > H * 0.15 && --o.fuse <= 0) {
          // Pop into 4 small fast oil droplets
          burst(o.x, o.y, '#ffc23d', 14, 4);
          tone(520, 'sine', 0.08, 0.04, -180);
          for (let k = 0; k < 4; k++) {
            const a = k * (Math.PI / 2) + 0.4;
            obstacles.push({
              type: 'meteor', x: o.x, y: o.y, r: 9 * U,
              vx: Math.cos(a) * 2.2 * U, vy: 1.05 + Math.sin(a) * 0.35,
              rot: 0, vrot: 0.06, pts: Array.from({ length: 7 }, () => 9 * U * rand(0.8, 1.1)),
              minD: Infinity, paid: true
            });
          }
          obstacles.splice(i, 1);
          continue;
        }
      } else if (o.type === 'bloom') {
        o.y += speed * o.vy;
        o.phase += 0.045;
        o.x = Math.max(o.r, Math.min(W - o.r, o.baseX + Math.sin(o.phase) * o.amp));
        o.rot += 0.025;
      } else {
        o.x += o.vx;
        o.y += speed * o.vy;
        o.rot += o.type === 'vortex' ? 0.06 : o.vrot;
      }

      const dx = p.x - o.x, dy = p.y - o.y;
      const d = Math.hypot(dx, dy);

      if (o.type === 'vortex' && d < o.pull && d > 1) {
        const f = (1 - d / o.pull) * 2.6 * U;
        p.x -= (dx / d) * f; p.y -= (dy / d) * f;
        clampPlayer();
      }

      const hitR = o.type === 'vortex' ? o.r * 0.55 : o.r * 0.82;
      if (d < hitR + pr * 0.72) {
        hitHazard(o, i, o.type);
        if (mode !== 'play') return;
        continue;
      }
      o.minD = Math.min(o.minD, d - hitR - pr * 0.72);
      if (!o.paid && o.y - (o.r) > p.y) {
        o.paid = true;
        if (o.minD < 24 * U && o.minD > 0) payNearMiss(o);
      }
      if (o.y > H + o.r * 3) obstacles.splice(i, 1);
    }
  }

  function hitHazard(o, i, cause) {
    const smMult = skinStats(currentSkin()).smashMult || 1;
    if (nitroTimer > 0) {
      smash(o, i, o.x, o.y, Math.round(150 * smMult), '#00d4ff');
      return true;
    }
    if (power > 0 && o.type !== 'vortex') {
      smash(o, i, o.x, o.y, Math.round(120 * smMult), '#ff7a1a');
      return true;
    }
    if (invulnTimer > 0) return true;
    if (shieldHits > 0) {
      shieldHits--;
      invulnTimer = 75;
      shake = reducedMotion ? 0 : 8 * U;
      flash = 0.55;
      burst(player.x, player.y, '#2ec4b6', 24, 5.5);
      const msg = shieldHits > 0 ? `Shield saved you! (${shieldHits} left)` : 'Shield saved you!';
      floatText(player.x, player.y - 26 * U, msg, '#9bf6ec');
      playSfx('warp1', 0.65);
      buzz([25, 20, 25]);
      if (tutActive && tutStage === 3) tutShieldBlocked = true;
      if (o.type !== 'streak') obstacles.splice(i, 1);
      return true;
    }
    // Never die during the interactive tutorial — gently bounce and let the player retry the move
    if (tutActive) {
      invulnTimer = 50;
      shake = reducedMotion ? 0 : 5 * U;
      burst(o.x, o.y, '#ffc23d', 16, 4);
      floatText(player.x, player.y - 30 * U, 'Slide around it!', '#ffc23d');
      tone(220, 'triangle', 0.14, 0.06, -60);
      obstacles.splice(i, 1);
      if (tutStage === 2 && tutDodged === 0) spawnTutMeteor(player.x);
      return true;
    }
    die(cause);
    return false;
  }

  function smash(o, i, x, y, pts = 120, col = '#ff7a1a') {
    burst(x, y, col, 18, 5);
    burst(x, y, '#2a1408', 10, 3);
    floatText(x, y, '+' + pts, col);
    addScore(pts);
    playSfx('hit', 0.42, 0.7);
    buzz(15);
    shake = Math.max(shake, 5 * U);
    obstacles.splice(i, 1);
  }

  function updatePickups() {
    const p = player;
    const baseMag = passiveMagnetR();
    const magnetR = magnetTimer > 0 ? Math.max(W, H) : Math.max(baseMag, power > 0 ? 120 * U : 0);
    const st = skinStats(currentSkin());
    for (let i = pickups.length - 1; i >= 0; i--) {
      const c = pickups[i];
      c.y += speed * 0.95;
      c.ph += 0.07;
      const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      if (magnetR && d < magnetR && (c.kind === 'bite' || c.kind === 'cowrie')) {
        const pullSp = magnetTimer > 0 ? 0.18 : 0.12;
        c.x += dx * pullSp; c.y += dy * pullSp;
      }
      if (d < p.r + 14 * U) {
        if (c.kind === 'bite') {
          let gained = st.cubeMult || 1;
          if (st.cubeBonusChance && Math.random() < st.cubeBonusChance) gained += 1;
          runCubes += gained;
          save.cubes += gained;
          if (tutActive) tutCollected++;
          addScore(10 * combo * (jollofTimer > 0 ? 2 : 1));
          burst(c.x, c.y, '#ffc23d', 6, 2.5);
          if (gained > 1) floatText(c.x, c.y - 10, `+${gained} cubes`, '#ffc23d');
        } else if (c.kind === 'cowrie') {
          runCowries++; save.cowries++;
          if (tutActive) tutCollected += 2;
          addScore(100 * (jollofTimer > 0 ? 2 : 1));
          burst(c.x, c.y, '#fff4e0', 12, 3.5);
          floatText(c.x, c.y - 10, '+1 Cowrie', '#fff4e0');
          playSfx('coin', 0.55);
          buzz(12);
        } else if (c.kind === 'pepper') {
          power = pepperRunMax();
          burst(c.x, c.y, '#e5383b', 18, 4.5);
          floatText(c.x, c.y - 10, 'Pepper power!', '#ff6b5c');
          sizzle(1.2, 0.5);
          buzz([10, 40, 10]);
          flash = 0.5;
        } else if (c.kind === 'emu') {
          emuTimer = emuRunMax();
          drunkPopup = { text: 'PALM WINE CHILL!', sub: '50% Slow-Mo', life: 1.0 };
          burst(c.x, c.y, '#fff9eb', 16, 4);
          playSfx('p3', 0.55);
          buzz(15);
        } else if (c.kind === 'shield') {
          const cap = maxShields();
          shieldHits = Math.min(cap, shieldHits + 1);
          if (tutActive) tutShieldPicked = true;
          burst(c.x, c.y, '#2ec4b6', 16, 4);
          floatText(c.x, c.y - 10, shieldHits > 1 ? `Enamel Shield x${shieldHits}!` : 'Enamel Shield!', '#9bf6ec');
          playSfx('warp1', 0.6);
          buzz(15);
        } else if (c.kind === 'magnet') {
          magnetTimer = partyRunMax();
          burst(c.x, c.y, '#ffe599', 16, 4);
          floatText(c.x, c.y - 10, 'Garri Magnet!', '#ffe599');
          playSfx('p4', 0.55);
          buzz(15);
        } else if (c.kind === 'jollof') {
          jollofTimer = partyRunMax();
          comboTimer = Math.max(comboTimer, comboDuration());
          burst(c.x, c.y, '#ff6a1a', 18, 4.5);
          floatText(c.x, c.y - 10, 'Party Jollof 2x!', '#ff9f43');
          playSfx('p1', 0.55);
          buzz([15, 25, 15]);
        } else if (c.kind === 'nitro') {
          nitroTimer = nitroRunMax();
          burst(c.x, c.y, '#00d4ff', 24, 5.5);
          floatText(c.x, c.y - 10, 'OKADA NITRO!', '#80f5ff');
          pickSfx(['p2', 'whoosh2'], 0.58);
          buzz([20, 30, 20]);
          flash = 0.65;
        }
        pickups.splice(i, 1);
        continue;
      }
      if (c.y > H + 30) pickups.splice(i, 1);
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.x += q.vx; q.y += q.vy; q.vx *= 0.97; q.vy *= 0.97;
      q.life -= q.decay;
      if (q.life <= 0) particles.splice(i, 1);
    }
  }

  function canOfferRevive() {
    return revivesUsed < 2 && save.cowries >= reviveCost();
  }

  function die(cause) {
    deathCause = cause;
    mode = 'dying';
    const offerRevive = canOfferRevive();
    dyingT = offerRevive ? 34 : 50;
    drag = null;
    shake = reducedMotion ? 0 : 14 * U;
    flash = 0.8;
    burst(player.x, player.y, '#ffc23d', 26, 6);
    burst(player.x, player.y, '#3a1808', 18, 4);
    playSfx('hit', 0.65);
    sizzle(1.4, 0.45);
    buzz([40, 30, 80]);
    // Register score immediately only when no Save Me revive will be offered
    if (!offerRevive) {
      dieSubmitted = true;
      submitScore(score, zoneNumber);
    }
  }

  // ---------------------------------------------------------------------------
  // Draw
  // ---------------------------------------------------------------------------
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // background with cross-fade between zones (or Secret Presidential Realm)
    const activeCache = inSecret ? bgSecretCache : bgCache;
    const activeIdx = inSecret ? secretZoneIdx : zoneIdx;
    if (activeCache.length) {
      if (zoneFade < 1 && activeCache[prevZone]) ctx.drawImage(activeCache[prevZone], 0, 0, W, H);
      ctx.globalAlpha = zoneFade;
      ctx.drawImage(activeCache[activeIdx], 0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    ctx.save();
    if (emuTimer > 0 && !reducedMotion) {
      // Subtle tipsy sway when Palm Wine Chill is active
      ctx.translate(W / 2, H / 2);
      ctx.rotate(Math.sin(timeAlive * 0.05) * 0.025);
      ctx.translate(-W / 2, -H / 2);
    }
    if (shake > 0.3 && !reducedMotion) ctx.translate(rand(-shake, shake), rand(-shake, shake));

    // Cosmic plantain leaves & Afrofuturist geometric rings
    drawFlora();

    // stars
    const sc = (inSecret ? SECRET_ZONES[secretZoneIdx] : ZONES[zoneIdx]).star;
    for (const s of stars) {
      const a = (0.35 + Math.sin(s.tw) * 0.2) * s.z + 0.15;
      ctx.fillStyle = `rgba(${sc},${a})`;
      const r = s.z * 1.8 * U;
      if (mode === 'play' && speed > 6 * (H / 800)) {
        ctx.fillRect(s.x - r / 2, s.y, r, r * 3 * s.z); // speed streaks later on
      } else {
        ctx.fillRect(s.x - r / 2, s.y - r / 2, r, r);
      }
    }

    const inRun = mode === 'play' || mode === 'dying' || mode === 'paused' || mode === 'revive' || mode === 'over';
    if (inRun) {
      for (const c of pickups) {
        const bob = Math.sin(c.ph) * 3 * U;
        const rot = c.kind === 'bite' ? c.ph * 0.5 : Math.sin(c.ph) * 0.2;
        if (svgReady(c.kind)) {
          const sz = 36 * U;
          ctx.save();
          ctx.translate(c.x, c.y + bob);
          ctx.rotate(rot);
          ctx.drawImage(svgImgs[c.kind], -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        } else if (sprites[c.kind]) {
          blit(sprites[c.kind], c.x, c.y + bob, rot);
        }
      }
      for (const o of obstacles) drawObstacle(o);
      if (mode !== 'dying' && mode !== 'revive' && mode !== 'over') drawPlayer();
      if (tutActive) drawTutorialGuide();
    }

    for (const q of particles) {
      ctx.globalAlpha = Math.max(0, q.life);
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.round(15 * U)}px Unbounded, system-ui, sans-serif`;
    for (const t of texts) {
      ctx.globalAlpha = Math.max(0, t.life);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(t.t, t.x, t.y + 2);
      ctx.fillStyle = t.color;
      ctx.fillText(t.t, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (flash > 0 && !reducedMotion) {
      ctx.fillStyle = nitroTimer > 0 ? `rgba(0,212,255,${flash * 0.28})`
        : power > 0 ? `rgba(229,56,59,${flash * 0.25})`
        : `rgba(255,220,160,${flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (drunkPopup) {
      // Drunk Palm Wine pop-up with wobbly tilt
      ctx.save();
      const wobble = reducedMotion ? 0 : Math.sin(timeAlive * 0.14) * 0.14;
      const sc = 0.9 + Math.sin((1 - drunkPopup.life) * Math.PI) * 0.2;
      ctx.globalAlpha = Math.min(1, drunkPopup.life * 2.2);
      ctx.translate(W / 2, H * 0.34);
      ctx.rotate(wobble);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(18, 10, 5, 0.86)';
      roundRect(ctx, -138 * U, -36 * U, 276 * U, 72 * U, 18 * U);
      ctx.fill();
      ctx.strokeStyle = '#fff9eb';
      ctx.lineWidth = 2.5 * U;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffc23d';
      ctx.font = `800 ${Math.round(17 * U)}px Unbounded, system-ui, sans-serif`;
      ctx.fillText(drunkPopup.text, 0, -4 * U);
      ctx.fillStyle = '#fff9eb';
      ctx.font = `700 ${Math.round(12 * U)}px system-ui, sans-serif`;
      ctx.fillText(drunkPopup.sub, 0, 18 * U);
      ctx.restore();
    }
    if (power > 0 || nitroTimer > 0) { // edge vignette while powered
      const col = nitroTimer > 0 ? '0,212,255' : '229,56,59';
      const rem = nitroTimer > 0 ? nitroTimer : power;
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, `rgba(${col},0)`);
      v.addColorStop(1, `rgba(${col},${0.22 * Math.min(1, rem / 60)})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawObstacle(o) {
    if (o.type === 'meteor') {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      // ember glow
      const eg = ctx.createRadialGradient(0, 0, o.r * 0.6, 0, 0, o.r * 1.6);
      eg.addColorStop(0, 'rgba(255,106,26,0.35)');
      eg.addColorStop(1, 'rgba(255,106,26,0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(0, 0, o.r * 1.6, 0, Math.PI * 2); ctx.fill();
      // charred plantain chunk
      ctx.beginPath();
      o.pts.forEach((r, k) => {
        const a = (k / o.pts.length) * Math.PI * 2;
        k ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      });
      ctx.closePath();
      const body = ctx.createRadialGradient(-o.r * 0.3, -o.r * 0.3, 1, 0, 0, o.r);
      body.addColorStop(0, '#5a2810');
      body.addColorStop(0.55, '#2a0800');
      body.addColorStop(1, '#140200');
      ctx.fillStyle = body;
      ctx.fill();
      ctx.strokeStyle = '#0a0200';
      ctx.lineWidth = Math.max(2, o.r * 0.08);
      ctx.lineJoin = 'round';
      ctx.stroke();
      // glowing molten cracks + white-hot core
      ctx.strokeStyle = '#ff6f00';
      ctx.lineWidth = Math.max(2, o.r * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-o.r * 0.5, -o.r * 0.1); ctx.lineTo(-o.r * 0.1, o.r * 0.05); ctx.lineTo(o.r * 0.25, -o.r * 0.3);
      ctx.moveTo(-o.r * 0.1, o.r * 0.05); ctx.lineTo(o.r * 0.05, o.r * 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#fff176';
      ctx.lineWidth = Math.max(1, o.r * 0.035);
      ctx.stroke();
      ctx.restore();
    } else if (o.type === 'vortex') {
      ctx.save();
      ctx.translate(o.x, o.y);
      const g = ctx.createRadialGradient(0, 0, o.r * 0.3, 0, 0, o.pull);
      g.addColorStop(0, 'rgba(255,170,40,0.55)');
      g.addColorStop(0.35, 'rgba(200,90,10,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, o.pull, 0, Math.PI * 2); ctx.fill();
      // spiral oil arms
      ctx.rotate(o.rot);
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 3; arm++) {
        ctx.strokeStyle = arm % 2 ? 'rgba(255,200,80,0.75)' : 'rgba(232,120,12,0.8)';
        ctx.lineWidth = 3 * U;
        ctx.beginPath();
        for (let t = 0; t < 1; t += 0.05) {
          const a = arm * (Math.PI * 2 / 3) + t * 4.2;
          const r = o.r * 0.5 + t * o.r * 1.6;
          const x = Math.cos(a) * r, y = Math.sin(a) * r;
          t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#0d0603';
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,70,0.9)';
      ctx.lineWidth = 2 * U;
      ctx.stroke();
      ctx.restore();
    } else if (o.type === 'streak') {
      const gl = o.x - o.gap / 2, gr = o.x + o.gap / 2;
      if (o.warn > 0) {
        // warning markers at the top edge where the streak will enter
        const a = 0.35 + Math.abs(Math.sin(o.phase)) * 0.5;
        ctx.fillStyle = `rgba(255,122,26,${a})`;
        const y = 78 * U;
        ctx.fillRect(0, y, gl, 4 * U);
        ctx.fillRect(gr, y, W - gr, 4 * U);
        return;
      }
      const h = o.h;
      for (const [x0, x1] of [[0, gl], [gr, W]]) {
        if (x1 - x0 < 1) continue;
        const g = ctx.createLinearGradient(0, o.y - h * 2, 0, o.y + h * 2);
        g.addColorStop(0, 'rgba(255,122,26,0)');
        g.addColorStop(0.5, 'rgba(255,170,50,0.45)');
        g.addColorStop(1, 'rgba(255,122,26,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x0, o.y - h * 2, x1 - x0, h * 4);
        ctx.fillStyle = '#ffd36b';
        ctx.fillRect(x0, o.y - h / 2, x1 - x0, h);
        // bubbles
        ctx.fillStyle = 'rgba(255,240,190,0.9)';
        for (let bx = x0 + ((o.phase * 6) % 18); bx < x1; bx += 18 * U) {
          ctx.beginPath();
          ctx.arc(bx, o.y + Math.sin(bx * 0.3 + o.phase) * h * 0.4, 1.6 * U, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Suya skewer end caps
      ctx.fillStyle = '#d9e2ec';
      if (gl > 0) {
        ctx.beginPath(); ctx.arc(gl, o.y, h * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff4d2e'; ctx.beginPath(); ctx.arc(gl, o.y, h * 0.35, 0, Math.PI * 2); ctx.fill();
      }
      if (gr < W) {
        ctx.fillStyle = '#d9e2ec';
        ctx.beginPath(); ctx.arc(gr, o.y, h * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff4d2e'; ctx.beginPath(); ctx.arc(gr, o.y, h * 0.35, 0, Math.PI * 2); ctx.fill();
      }
    } else if (o.type === 'bubble') {
      ctx.save();
      ctx.translate(o.x, o.y);
      const pulse = 1 + (o.fuse < 35 ? Math.sin(o.fuse * 0.6) * 0.14 : 0);
      ctx.scale(pulse, pulse);
      const bg = ctx.createRadialGradient(-o.r * 0.3, -o.r * 0.3, o.r * 0.1, 0, 0, o.r);
      bg.addColorStop(0, 'rgba(255,228,140,0.45)');
      bg.addColorStop(0.7, 'rgba(245,140,20,0.55)');
      bg.addColorStop(1, 'rgba(229,56,59,0.75)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2 * U; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,240,0.65)';
      ctx.beginPath(); ctx.arc(-o.r * 0.32, -o.r * 0.32, o.r * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (o.type === 'danfo') {
      // Cosmic Eko Expressway lane underneath the Danfo bus
      const laneH = o.h * 0.92;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 12, 6, 0.58)';
      ctx.fillRect(0, o.y - laneH / 2, W, laneH);
      ctx.strokeStyle = 'rgba(255, 225, 53, 0.35)';
      ctx.lineWidth = 1.6 * U;
      ctx.beginPath();
      ctx.moveTo(0, o.y - laneH / 2); ctx.lineTo(W, o.y - laneH / 2);
      ctx.moveTo(0, o.y + laneH / 2); ctx.lineTo(W, o.y + laneH / 2);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([18 * U, 14 * U]);
      ctx.lineDashOffset = -o.phase * 8 * o.dir;
      ctx.strokeStyle = 'rgba(255, 225, 53, 0.28)';
      ctx.beginPath(); ctx.moveTo(0, o.y); ctx.lineTo(W, o.y); ctx.stroke();
      ctx.restore();

      if (o.warn > 0) {
        const a = 0.4 + Math.abs(Math.sin(o.phase)) * 0.55;
        const fromLeft = o.dir > 0;
        const ex = fromLeft ? 0 : W;
        const beamG = ctx.createLinearGradient(ex, o.y, ex + (fromLeft ? 130 * U : -130 * U), o.y);
        beamG.addColorStop(0, `rgba(255, 241, 118, ${a * 0.75})`);
        beamG.addColorStop(1, 'rgba(255, 179, 0, 0)');
        ctx.fillStyle = beamG;
        ctx.beginPath();
        ctx.moveTo(ex, o.y - laneH * 0.36);
        ctx.lineTo(ex + (fromLeft ? 130 * U : -130 * U), o.y - laneH * 0.7);
        ctx.lineTo(ex + (fromLeft ? 130 * U : -130 * U), o.y + laneH * 0.7);
        ctx.lineTo(ex, o.y + laneH * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(255, 225, 53, ${a})`;
        ctx.font = `800 ${Math.round(11 * U)}px Unbounded, system-ui, sans-serif`;
        ctx.textAlign = fromLeft ? 'left' : 'right';
        ctx.fillText(fromLeft ? 'DANFO >>' : '<< DANFO', fromLeft ? 12 * U : W - 12 * U, o.y + 4 * U);
        ctx.restore();
        return;
      }

      // Speed streaks trailing behind rear bumper
      ctx.strokeStyle = 'rgba(255, 200, 60, 0.45)';
      ctx.lineWidth = 2 * U;
      for (let s = -1; s <= 1; s++) {
        const sy = o.y + s * o.h * 0.24;
        const rearX = o.x - o.dir * o.w * 0.48;
        ctx.beginPath();
        ctx.moveTo(rearX, sy);
        ctx.lineTo(rearX - o.dir * 38 * U, sy);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(o.x, o.y);
      if (svgReady('danfo')) {
        // Lagos Danfo Bus Obstacle.svg faces LEFT natively; flip when driving right (dir > 0)
        if (o.dir > 0) ctx.scale(-1, 1);
        ctx.drawImage(svgImgs.danfo, -o.w / 2, -o.h / 2, o.w, o.h);
        if (o.dir > 0) {
          // Un-mirror the "OSHODI - OKE" route sign when flipped
          ctx.scale(-1, 1);
          const sx = -o.w * 0.225, sy = o.h * 0.167, sw = o.w * 0.29, sh = o.h * 0.096;
          ctx.fillStyle = '#141414';
          ctx.strokeStyle = '#ffe135';
          ctx.lineWidth = Math.max(1, o.w * 0.004);
          roundRect(ctx, sx - sw / 2, sy - sh / 2, sw, sh, 1.5 * U);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffe135';
          ctx.font = `800 ${Math.max(6, Math.round(o.h * 0.064))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('OSHODI - OKE', sx, sy + 0.5);
          ctx.textBaseline = 'alphabetic';
        }
      } else {
        ctx.fillStyle = '#ffc23d';
        roundRect(ctx, -o.w * 0.45, -o.h * 0.4, o.w * 0.9, o.h * 0.8, 6 * U);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    } else if (o.type === 'skewer') {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      const skKey = o.variant || 'suya1';
      if (svgReady(skKey)) {
        const sw = o.len * 1.15, sh = sw * (120 / 820);
        ctx.drawImage(svgImgs[skKey], -sw / 2, -sh / 2, sw, sh);
      } else {
        ctx.strokeStyle = '#d9e2ec';
        ctx.lineWidth = 3 * U;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-o.len * 0.55, 0); ctx.lineTo(o.len * 0.55, 0); ctx.stroke();
      }
      ctx.restore();
    } else if (o.type === 'wind') {
      ctx.save();
      ctx.fillStyle = 'rgba(242,193,78,0.08)';
      ctx.fillRect(0, o.y - o.bandH * 0.5, W, o.bandH);
      ctx.strokeStyle = 'rgba(255,226,170,0.35)';
      ctx.lineWidth = 2 * U;
      for (let s = 0; s < 5; s++) {
        const sy = o.y - o.bandH * 0.36 + s * (o.bandH * 0.18);
        const sx = ((o.phase * 28 * o.dir + s * 95) % (W + 120) + (W + 120)) % (W + 120) - 60;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 55 * U * o.dir, sy); ctx.stroke();
      }
      ctx.restore();
    } else if (o.type === 'bloom') {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      for (let p = 0; p < 5; p++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.fillStyle = p % 2 === 0 ? '#ff4d8d' : '#b81d5b';
        ctx.beginPath();
        ctx.ellipse(0, -o.r * 0.52, o.r * 0.36, o.r * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4a081e';
        ctx.lineWidth = 2 * U;
        ctx.stroke();
      }
      ctx.fillStyle = '#fff176';
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5d1000';
      ctx.lineWidth = 1.8 * U;
      ctx.stroke();
      ctx.restore();
    } else if (o.type === 'wormhole') {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      if (svgReady('wormhole')) {
        const ws = o.r * 2.8;
        ctx.drawImage(svgImgs.wormhole, -ws / 2, -ws / 2, ws, ws);
      } else {
        ctx.fillStyle = '#6b0f2b';
        ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFlora() {
    const accent = zoneIdx === 1 ? 'rgba(46,196,182,0.13)' : zoneIdx === 4 ? 'rgba(229,56,59,0.12)' : 'rgba(255,194,61,0.11)';
    const vein = zoneIdx === 1 ? 'rgba(46,196,182,0.22)' : 'rgba(255,194,61,0.20)';
    for (const f of flora) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.scale(f.s, f.s);
      if (f.kind === 'leaf') {
        // Bioluminescent plantain leaf silhouette with central rib & veins
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(0, -68);
        ctx.bezierCurveTo(36, -42, 34, 34, 0, 68);
        ctx.bezierCurveTo(-34, 34, -36, -42, 0, -68);
        ctx.fill();
        ctx.strokeStyle = vein;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -62); ctx.lineTo(0, 66);
        for (let y = -40; y <= 38; y += 16) {
          ctx.moveTo(0, y); ctx.quadraticCurveTo(14, y - 6, 22, y - 12);
          ctx.moveTo(0, y); ctx.quadraticCurveTo(-14, y - 6, -22, y - 12);
        }
        ctx.stroke();
      } else {
        // Afrofuturist Nsibidi-inspired concentric ring
        ctx.strokeStyle = vein;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(-10, 0); ctx.lineTo(0, -10); ctx.lineTo(10, 0); ctx.lineTo(0, 10); ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Fitted Shield Bubble layers (matches Shielded Plantain Character.svg for ALL plantain types)
  function drawShieldBack(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    const aura = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r * 1.24);
    aura.addColorStop(0, 'rgba(0,229,204,0)');
    aura.addColorStop(0.7, 'rgba(0,191,165,0.28)');
    aura.addColorStop(1, 'rgba(100,255,218,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2); ctx.fill();

    const fill = ctx.createRadialGradient(-r * 0.28, -r * 0.35, r * 0.08, 0, 0, r);
    fill.addColorStop(0, 'rgba(167,255,235,0.32)');
    fill.addColorStop(0.55, 'rgba(0,191,165,0.16)');
    fill.addColorStop(0.86, 'rgba(0,105,92,0.48)');
    fill.addColorStop(1, 'rgba(100,255,218,0.85)');
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(100,255,218,0.22)';
    ctx.lineWidth = 1.1 * U;
    for (const ang of [-0.56, 0.56]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.94, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawShieldFront(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    // Enamel rim
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, '#ffffff');
    rim.addColorStop(0.45, '#64ffda');
    rim.addColorStop(0.8, '#00897b');
    rim.addColorStop(1, '#a7ffeb');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.4 * U;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

    // Rotating dashed inner ring
    ctx.save();
    ctx.rotate(timeAlive * 0.02);
    ctx.strokeStyle = 'rgba(167,255,235,0.82)';
    ctx.lineWidth = 1.2 * U;
    ctx.setLineDash([10 * U, 4 * U, 3 * U, 4 * U]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Two banana-leaf accents on opposite sides of the rim
    for (const [lx, ly] of [[-r * 0.74, r * 0.62], [r * 0.74, -r * 0.62]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(0.66);
      ctx.fillStyle = '#43a047';
      ctx.strokeStyle = '#a7ffeb';
      ctx.lineWidth = 1 * U;
      ctx.beginPath();
      ctx.moveTo(-9 * U, 0);
      ctx.bezierCurveTo(-4 * U, -4.5 * U, 4.5 * U, -4.5 * U, 10 * U, 0);
      ctx.bezierCurveTo(4.5 * U, 4 * U, -4 * U, 4 * U, -9 * U, 0);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#dcedc8';
      ctx.beginPath(); ctx.moveTo(-7.5 * U, 0); ctx.lineTo(8.5 * U, 0); ctx.stroke();
      ctx.restore();
    }

    // Curved white top-left glare highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.8 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, Math.PI * 1.08, Math.PI * 1.44);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const skin = currentSkin();
    const p = player;
    // trail
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      if (t.life <= 0) continue;
      ctx.globalAlpha = t.life * 0.45;
      ctx.fillStyle = nitroTimer > 0 ? '#00d4ff' : power > 0 ? '#e5383b' : skin.trail;
      ctx.beginPath();
      ctx.arc(t.x, t.y, p.r * 0.55 * t.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (nitroTimer > 0) {
      const pulse = 1 + Math.sin(timeAlive * 0.45) * 0.1;
      ctx.strokeStyle = 'rgba(0,212,255,0.92)';
      ctx.lineWidth = 3.5 * U;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.75 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    } else if (power > 0) {
      const pulse = 1 + Math.sin(timeAlive * 0.3) * 0.08;
      ctx.strokeStyle = power < 60 && Math.floor(power / 6) % 2 ? 'rgba(229,56,59,0.3)' : 'rgba(229,56,59,0.9)';
      ctx.lineWidth = 3 * U;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.65 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (invulnTimer > 0 && Math.floor(invulnTimer / 4) % 2) ctx.globalAlpha = 0.45;

    if (shieldHits > 0) {
      const bR = (skin.thin ? 31 : skin.grill ? 36 : 34) * U;
      if (skin.id === 'dodo' && svgReady('shielded')) {
        const sz = 80 * U;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.tilt);
        ctx.drawImage(svgImgs.shielded, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      } else {
        // Fitted shield bubble sized snugly to the equipped plantain shape
        drawShieldBack(p.x, p.y, bR);
        blit(sprites['dodo_' + skin.id], p.x, p.y, p.tilt);
        drawShieldFront(p.x, p.y, bR);
      }
      // Extra concentric glowing rings + charge pips for Multi-Shield (e.g. Roasted Boli / Shield Bay)
      if (shieldHits > 1) {
        ctx.save();
        for (let layer = 1; layer < shieldHits; layer++) {
          ctx.strokeStyle = layer === 1 ? 'rgba(100,255,218,0.68)' : 'rgba(255,194,61,0.72)';
          ctx.lineWidth = 1.9 * U;
          ctx.setLineDash([8 * U, 5 * U]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, bR + layer * 5.5 * U, timeAlive * 0.03 * (layer % 2 ? 1 : -1), timeAlive * 0.03 * (layer % 2 ? 1 : -1) + Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        const gap = 9 * U;
        const startX = p.x - ((shieldHits - 1) * gap) / 2;
        const pipY = p.y + bR + 8 * U;
        for (let k = 0; k < shieldHits; k++) {
          ctx.fillStyle = '#64ffda';
          ctx.strokeStyle = '#083b36';
          ctx.lineWidth = 1.2 * U;
          ctx.beginPath();
          ctx.arc(startX + k * gap, pipY, 3.2 * U, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (skin.id === 'dodo' && svgReady('dodo')) {
      const sz = 68 * U;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.tilt);
      ctx.drawImage(svgImgs.dodo, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    } else {
      blit(sprites['dodo_' + skin.id], p.x, p.y, p.tilt);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------
  const hud = document.getElementById('hud');
  const elScore = document.getElementById('score');
  const elCombo = document.getElementById('combo');
  const elCubes = document.getElementById('cubes');
  const elCow = document.getElementById('cowries');
  const reviveFillEl = document.getElementById('reviveFill');
  const reviveCountEl = document.getElementById('reviveCount');
  const powerBar = document.getElementById('powerBar');
  const powerFill = document.getElementById('powerFill');
  const last = {};
  function setText(el, key, v) { if (last[key] !== v) { last[key] = v; el.textContent = v; } }
  function updateHud() {
    if (mode !== 'play' && mode !== 'dying') return;
    setText(elScore, 's', score.toLocaleString());
    const tags = [];
    if (combo > 1) tags.push(`Combo x${combo}`);
    if (jollofTimer > 0) tags.push('2x Jollof');
    if (shieldHits > 0) tags.push(shieldHits > 1 ? `Shield x${shieldHits}` : 'Shield');
    if (emuTimer > 0) tags.push('Slow-Mo');
    if (magnetTimer > 0) tags.push('Magnet');
    setText(elCombo, 'c', tags.join(' · '));
    setText(elCubes, 'cb', save.cubes.toLocaleString());
    setText(elCow, 'w', String(save.cowries));
    const on = power > 0 || nitroTimer > 0;
    if (last.p !== on) { last.p = on; powerBar.classList.toggle('hidden', !on); }
    if (on) {
      powerFill.style.background = nitroTimer > 0 ? '#00d4ff' : 'var(--red)';
      powerFill.style.width = (Math.min(1, nitroTimer > 0 ? nitroTimer / nitroRunMax() : power / pepperRunMax()) * 100) + '%';
    }
  }

  // ---------------------------------------------------------------------------
  // Loop: fixed timestep
  // ---------------------------------------------------------------------------
  const STEP = 1000 / 60;
  let acc = 0, lastT = performance.now();
  function frame(now) {
    pollGamepad(now);
    if (gyroRateX) {
      gyroRateX *= 0.84;
      if (Math.abs(gyroRateX) < 0.005) gyroRateX = 0;
      updateGyroSteer();
    }
    let dt = now - lastT;
    lastT = now;
    if (dt > 250) dt = 250; // tab was asleep
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) { step(); acc -= STEP; n++; }
    if (n === 6) acc = 0;
    draw();
    updateHud();
    tickBgm(now);
    if (!screens.kitchen.classList.contains('hidden')) drawStagePreview(now);
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------------
  // Screens
  // ---------------------------------------------------------------------------
  const screens = {
    title: document.getElementById('titleScreen'),
    kitchen: document.getElementById('kitchenScreen'),
    board: document.getElementById('boardScreen'),
    pause: document.getElementById('pauseScreen'),
    revive: document.getElementById('reviveScreen'),
    over: document.getElementById('overScreen')
  };
  let activeScreen = 'title';
  function show(name) {
    if (activeScreen === 'kitchen' && name !== 'kitchen') hidePadToast();
    activeScreen = name || null;
    gpFocusIdx = 0;
    clearGpFocus();
    for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== name);
    if (name) {
      const btn = screens[name].querySelector('.btn-primary');
      if (btn && matchMedia('(pointer: fine)').matches) btn.focus({ preventScroll: true });
      if (gpActive) {
        const items = gpMenuItems(name);
        if (name === 'kitchen' && currentShopTab === 'skins') setGpFocusEl(skinGrid.children[previewIdx]);
        else if (items[0]) setGpFocusEl(items[0]);
      }
    }
  }

  function currentSkin() { return SKINS.find((s) => s.id === save.skin) || SKINS[0]; }

  function toTitle() {
    mode = 'title';
    tutActive = false;
    tutCard.classList.add('hidden');
    hud.classList.add('hidden');
    powerBar.classList.add('hidden');
    obstacles = []; pickups = []; texts = [];
    document.getElementById('titleBest').textContent = save.best.toLocaleString();
    paintPreview(document.getElementById('titleArt'), 'dodo', currentSkin());
    show('title');
  }

  function togglePause() {
    if (mode === 'play') {
      mode = 'paused';
      drag = null;
      tutCard.classList.add('hidden');
      document.getElementById('soundToggle').checked = save.sound;
      document.getElementById('hapticsToggle').checked = save.haptics;
      updateGyroUI();
      show('pause');
    } else if (mode === 'paused') {
      mode = 'play';
      show(null);
      if (tutActive) tutCard.classList.remove('hidden');
      lastT = performance.now();
      if (save.sound) unlockAudio(true);
    }
  }

  function openRevive() {
    mode = 'revive';
    reviveTimer = REVIVE_FRAMES;
    const cost = reviveCost();
    document.getElementById('reviveMeta').textContent = `Zone ${zoneNumber} · ${score.toLocaleString()} pts`;
    document.getElementById('reviveCause').textContent = CAUSES[deathCause];
    document.getElementById('reviveCostNum').textContent = String(cost);
    document.getElementById('reviveWallet').textContent = `You have ${save.cowries} ${save.cowries === 1 ? 'Cowrie' : 'Cowries'}`;
    reviveFillEl.style.width = '100%';
    last.rv = '';
    setText(reviveCountEl, 'rv', '5s');
    hud.classList.add('hidden');
    powerBar.classList.add('hidden');
    show('revive');
  }

  function doRevive() {
    if (mode !== 'revive') return;
    const cost = reviveCost();
    if (save.cowries < cost) { declineRevive(); return; }
    save.cowries -= cost;
    revivesUsed++;
    persist();
    syncProfile();
    obstacles = [];
    player.x = W / 2;
    player.y = H * 0.72;
    player.vx = 0;
    player.tilt = 0;
    invulnTimer = 150; // 2.5s safe grace window after revive
    flash = 0.75;
    burst(player.x, player.y, '#2ec4b6', 30, 6.5);
    burst(player.x, player.y, '#ffc23d', 20, 5);
    floatText(player.x, player.y - 34 * U, 'SAVED! Keep flying!', '#7ef0d0');
    playSfx('p4', 0.65);
    buzz([20, 25, 40]);
    mode = 'play';
    show(null);
    hud.classList.remove('hidden');
    lastT = performance.now();
    if (save.sound) unlockAudio(true);
  }

  function declineRevive() {
    if (mode !== 'revive') return;
    gameOver();
  }

  function gameOver() {
    mode = 'over';
    save.runs++;
    const isBest = score > save.best;
    if (isBest) save.best = score;
    persist();
    document.getElementById('overTitle').textContent = isBest && save.runs > 1 ? 'New best!' : 'Omo, burnt!';
    document.getElementById('overCause').textContent = CAUSES[deathCause];
    document.getElementById('overScore').textContent = score.toLocaleString();
    document.getElementById('overBest').textContent = save.best.toLocaleString();
    document.getElementById('overCubes').textContent = '+' + runCubes.toLocaleString();
    document.getElementById('overCowries').textContent = '+' + runCowries;
    document.getElementById('newBest').classList.toggle('hidden', !(isBest && save.runs > 1));
    overKitchenTip.classList.toggle('hidden', !(save.runs <= 2 && save.cubes >= 80));
    tutActive = false;
    tutCard.classList.add('hidden');
    hud.classList.add('hidden');
    powerBar.classList.add('hidden');
    show('over');
    if (!dieSubmitted) {
      dieSubmitted = true;
      submitScore(score, zoneNumber);
    }
    updateOverRankUI();
    syncProfile();
  }

  // Leaderboard, Username & PIN-Protected Cloud Account Sync (100% hosted on Vercel, zero localStorage board cache)
  const usernameInput = document.getElementById('usernameInput');
  const pinInput = document.getElementById('pinInput');
  const overRankBox = document.getElementById('overRankBox');
  const overRankStatus = document.getElementById('overRankStatus');
  const overClaimForm = document.getElementById('overClaimForm');
  const overNameInput = document.getElementById('overNameInput');
  const boardPodium = document.getElementById('boardPodium');
  const boardList = document.getElementById('boardList');
  const boardNote = document.getElementById('boardNote');
  const boardYouCard = document.getElementById('boardYouCard');
  const boardRefreshBtn = document.getElementById('boardRefreshBtn');

  let dieSubmitted = false;
  let pendingBoardSubmit = null;
  let lastBoardPayload = null;
  let lastBoardFetchedAt = 0;
  let lastSubmitState = 'idle'; // idle | syncing | done | error | need-name
  let lastSubmitScore = 0;
  let lastSubmitZone = 1;
  let justPostedName = '';
  let boardReqSeq = 0;

  usernameInput.value = save.username || '';
  pinInput.value = save.pin || '';
  let restoreTimer = 0;
  function queueRestore() {
    clearTimeout(restoreTimer);
    if ((save.username || '').length >= 2 && (save.pin || '').length >= 4) {
      restoreTimer = setTimeout(() => restoreProfile(save.username, save.pin), 500);
    }
  }
  usernameInput.addEventListener('input', () => {
    save.username = usernameInput.value.trim().slice(0, 16);
    persist();
    queueRestore();
  });
  pinInput.addEventListener('input', () => {
    save.pin = pinInput.value.trim().slice(0, 6);
    persist();
    queueRestore();
  });

  overClaimForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const clean = overNameInput.value.trim().slice(0, 16);
    if (!clean) { overNameInput.focus(); return; }
    save.username = clean;
    usernameInput.value = clean;
    persist();
    submitScore(Math.max(lastSubmitScore, save.best), lastSubmitZone);
    syncProfile();
  });

  async function fetchJson(url, opts = {}, timeoutMs = 7000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...opts, signal: ctrl.signal, cache: 'no-store' });
      const data = await res.json().catch(() => null);
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: null };
    } finally {
      clearTimeout(timer);
    }
  }

  function formatAgo(ts) {
    if (!ts) return '';
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  }

  function updateOverRankUI() {
    if (score <= 0 && lastSubmitScore <= 0) {
      overRankBox.classList.add('hidden');
      return;
    }
    overRankBox.classList.remove('hidden');
    overClaimForm.classList.add('hidden');
    overRankStatus.className = 'over-rank-status';

    if (lastSubmitState === 'need-name') {
      overRankStatus.textContent = 'Set a player name to post this score globally';
      overClaimForm.classList.remove('hidden');
      overNameInput.value = save.username || '';
      return;
    }
    if (lastSubmitState === 'syncing') {
      overRankStatus.classList.add('is-syncing');
      overRankStatus.innerHTML = '<span class="rank-dot"></span><span>Registering score on leaderboard...</span>';
      return;
    }
    if (lastSubmitState === 'error') {
      overRankStatus.classList.add('is-error');
      overRankStatus.innerHTML = '<span>Could not register score</span>';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'rank-retry-btn';
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => submitScore(lastSubmitScore, lastSubmitZone));
      overRankStatus.appendChild(retry);
      return;
    }
    if (lastSubmitState === 'done' && lastBoardPayload && lastBoardPayload.me && lastBoardPayload.me.rank) {
      const me = lastBoardPayload.me;
      const total = lastBoardPayload.totalPlayers || lastBoardPayload.entries.length;
      const frag = document.createDocumentFragment();
      const label = document.createElement('span');
      label.textContent = me.rank === 1
        ? `Global #1 of ${total}`
        : `Global #${me.rank} of ${total}`;
      frag.appendChild(label);

      if (me.rank === 1) {
        const pill = document.createElement('span');
        pill.className = 'rank-pill';
        pill.textContent = me.improved ? 'New #1 Crown!' : 'Top Flyer';
        frag.appendChild(pill);
      } else if (me.rankDelta > 0) {
        const pill = document.createElement('span');
        pill.className = 'rank-pill up';
        pill.textContent = `▲ +${me.rankDelta}`;
        frag.appendChild(pill);
      } else if (me.improved) {
        const pill = document.createElement('span');
        pill.className = 'rank-pill up';
        pill.textContent = me.isNewEntry ? 'Ranked!' : 'New PB!';
        frag.appendChild(pill);
      } else if (me.above) {
        const gap = document.createElement('span');
        gap.className = 'rank-pill';
        gap.textContent = `${me.above.gap.toLocaleString()} pts to #${me.above.rank}`;
        frag.appendChild(gap);
      }
      overRankStatus.textContent = '';
      overRankStatus.appendChild(frag);
      return;
    }
    overRankBox.classList.add('hidden');
  }

  async function syncProfile() {
    const name = (save.username || '').trim();
    const pin = (save.pin || '').trim();
    if (!name || pin.length < 4) return;
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: name,
          pin,
          best: save.best,
          cubes: save.cubes,
          cowries: save.cowries,
          unlocked: save.unlocked,
          skin: save.skin,
          skinLevels: save.skinLevels,
          attachments: save.attachments,
          loadout: save.loadout,
          pepperLvl: save.pepperLvl || 0,
          emuLvl: save.emuLvl || 0,
          partyLvl: save.partyLvl || 0,
          runs: save.runs || 0,
          economyVersion: ECONOMY_VERSION
        })
      });
    } catch {}
  }

  async function restoreProfile(name, pin) {
    const clean = (name || '').trim();
    const cleanPin = (pin || '').trim();
    if (!clean || cleanPin.length < 4) return;
    try {
      const res = await fetch('/api/profile?username=' + encodeURIComponent(clean) + '&pin=' + encodeURIComponent(cleanPin));
      if (!res.ok) return;
      const data = await res.json();
      const prof = data.profile;
      if (!prof) return;
      // Restore cloud progress if local save is empty or behind (ignore pre-rebalance v1 purchases)
      const isV2 = (Number(prof.economyVersion) || 1) >= ECONOMY_VERSION;
      let changed = false;
      if ((prof.best || 0) > save.best) { save.best = prof.best; changed = true; }
      if (save.runs === 0 && (prof.cubes || 0) > save.cubes) { save.cubes = prof.cubes; changed = true; }
      if (save.runs === 0 && (prof.cowries || 0) > save.cowries) { save.cowries = prof.cowries; changed = true; }
      if (isV2 && Array.isArray(prof.unlocked)) {
        for (const id of prof.unlocked) {
          if (!save.unlocked.includes(id)) { save.unlocked.push(id); changed = true; }
        }
      }
      if (isV2 && prof.skinLevels && typeof prof.skinLevels === 'object') {
        for (const [id, lv] of Object.entries(prof.skinLevels)) {
          const cleanLv = Math.max(1, Math.min(3, Math.floor(Number(lv) || 1)));
          if (cleanLv > (save.skinLevels[id] || 1)) { save.skinLevels[id] = cleanLv; changed = true; }
        }
      }
      if (isV2 && Array.isArray(prof.attachments)) {
        for (const id of prof.attachments) {
          if (!save.attachments.includes(id)) { save.attachments.push(id); changed = true; }
        }
      }
      if (isV2 && save.runs === 0 && Array.isArray(prof.loadout) && prof.loadout.length) {
        save.loadout = prof.loadout.filter((id) => save.attachments.includes(id)).slice(0, 3);
        changed = true;
      }
      if (isV2 && save.runs === 0 && prof.skin && save.unlocked.includes(prof.skin)) {
        save.skin = prof.skin;
        changed = true;
      }
      if (isV2 && (prof.pepperLvl || 0) > (save.pepperLvl || 0)) { save.pepperLvl = prof.pepperLvl; changed = true; }
      if (isV2 && (prof.emuLvl || 0) > (save.emuLvl || 0)) { save.emuLvl = prof.emuLvl; changed = true; }
      if (isV2 && (prof.partyLvl || 0) > (save.partyLvl || 0)) { save.partyLvl = prof.partyLvl; changed = true; }
      if ((prof.runs || 0) > save.runs) { save.runs = prof.runs; changed = true; }
      if (changed) {
        persist();
        document.getElementById('titleBest').textContent = save.best.toLocaleString();
        paintPreview(document.getElementById('titleArt'), 'dodo', currentSkin());
      }
    } catch {}
  }

  function submitScore(runScore, runZone = 1) {
    const cleanScore = Math.floor(Number(runScore) || 0);
    const cleanZone = Math.max(1, Math.floor(Number(runZone) || 1));
    lastSubmitScore = cleanScore;
    lastSubmitZone = cleanZone;
    const name = (save.username || '').trim();
    if (cleanScore <= 0) {
      lastSubmitState = 'idle';
      updateOverRankUI();
      return Promise.resolve(null);
    }
    if (!name) {
      lastSubmitState = 'need-name';
      updateOverRankUI();
      return Promise.resolve(null);
    }

    lastSubmitState = 'syncing';
    updateOverRankUI();

    const payload = JSON.stringify({
      username: name,
      score: cleanScore,
      skin: save.skin,
      zone: cleanZone
    });

    const job = (async () => {
      let result = await fetchJson('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }, 7000);

      // One automatic retry on transient network or 5xx hiccup
      if (!result.ok && (result.status === 0 || result.status >= 500)) {
        await new Promise((r) => setTimeout(r, 650));
        result = await fetchJson('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        }, 7000);
      }

      if (result.ok && result.data && Array.isArray(result.data.entries)) {
        lastBoardPayload = result.data;
        lastBoardFetchedAt = performance.now();
        lastSubmitState = 'done';
        justPostedName = name.toLowerCase();
        updateOverRankUI();
        if (!screens.board.classList.contains('hidden')) {
          renderBoardPayload(result.data, true);
        }
        return result.data;
      }

      lastSubmitState = 'error';
      updateOverRankUI();
      return null;
    })();

    pendingBoardSubmit = job;
    job.finally(() => {
      if (pendingBoardSubmit === job) pendingBoardSubmit = null;
    });
    return job;
  }

  function showBoardSkeleton(statusText = 'Loading Top 20...') {
    boardNote.textContent = statusText;
    boardPodium.classList.remove('empty');
    boardPodium.innerHTML = '<div class="podium-skel"></div><div class="podium-skel tall"></div><div class="podium-skel"></div>';
    boardList.innerHTML = '<div class="board-skel"></div><div class="board-skel"></div><div class="board-skel"></div><div class="board-skel"></div>';
    boardYouCard.classList.add('hidden');
  }

  function renderBoardYouCard(data) {
    const me = data.me;
    const myName = (save.username || '').trim();
    boardYouCard.innerHTML = '';

    if (me && me.rank) {
      boardYouCard.classList.remove('hidden');
      const row = document.createElement('div');
      row.className = 'board-you-row';

      const r = document.createElement('div');
      r.className = 'board-you-rank';
      r.textContent = '#' + me.rank;

      const img = document.createElement('img');
      img.className = 'board-avatar';
      img.src = getSkinThumb(me.skin || save.skin);
      img.alt = '';

      const info = document.createElement('div');
      info.className = 'board-you-info';
      const title = document.createElement('div');
      title.className = 'board-you-title';
      title.textContent = me.username;
      const gap = document.createElement('div');
      gap.className = 'board-you-gap';
      if (me.rank === 1) {
        gap.textContent = 'Top flyer in Lagos Space — defend the crown!';
      } else if (me.inTop20 && me.above) {
        gap.textContent = `+${me.above.gap.toLocaleString()} pts to pass #${me.above.rank} (${me.above.username})`;
      } else if (data.cutoffScore > 0) {
        const need = Math.max(1, data.cutoffScore - me.score + 1);
        gap.textContent = `+${need.toLocaleString()} pts to break into Top 20`;
      } else {
        gap.textContent = `Global #${me.rank} of ${data.totalPlayers}`;
      }
      info.append(title, gap);

      const sc = document.createElement('div');
      sc.className = 'board-score';
      sc.textContent = Number(me.score || 0).toLocaleString();

      row.append(r, img, info, sc);
      boardYouCard.appendChild(row);
      return;
    }

    if (myName && save.best > 0) {
      boardYouCard.classList.remove('hidden');
      const row = document.createElement('div');
      row.className = 'board-you-row';
      const img = document.createElement('img');
      img.className = 'board-avatar';
      img.src = getSkinThumb(save.skin);
      img.alt = '';
      const info = document.createElement('div');
      info.className = 'board-you-info';
      info.innerHTML = `<div class="board-you-title"></div><div class="board-you-gap">Best ${save.best.toLocaleString()} not on the board yet</div>`;
      info.firstChild.textContent = myName;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary board-you-cta';
      btn.textContent = 'Post best';
      btn.addEventListener('click', () => {
        btn.disabled = true;
        btn.textContent = 'Posting...';
        submitScore(save.best, 1);
      });
      row.append(img, info, btn);
      boardYouCard.appendChild(row);
      return;
    }

    if (!myName) {
      boardYouCard.classList.remove('hidden');
      const form = document.createElement('form');
      form.className = 'over-claim';
      form.style.marginTop = '0';
      const inp = document.createElement('input');
      inp.className = 'name-input over-name-input';
      inp.type = 'text';
      inp.maxLength = 16;
      inp.placeholder = save.best > 0 ? `Enter name to post ${save.best.toLocaleString()}` : 'Enter player name to compete';
      const btn = document.createElement('button');
      btn.type = 'submit';
      btn.className = 'btn btn-primary over-claim-btn';
      btn.textContent = save.best > 0 ? 'Post' : 'Save';
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const clean = inp.value.trim().slice(0, 16);
        if (!clean) { inp.focus(); return; }
        save.username = clean;
        usernameInput.value = clean;
        persist();
        if (save.best > 0) submitScore(save.best, 1);
        else openBoard(true);
      });
      form.append(inp, btn);
      boardYouCard.appendChild(form);
      return;
    }

    boardYouCard.classList.add('hidden');
  }

  function renderBoardPayload(data, animateMe = false) {
    const entries = Array.isArray(data?.entries) ? data.entries.slice(0, 20) : [];
    const total = data?.totalPlayers || entries.length;
    const myLower = (save.username || '').trim().toLowerCase();

    boardNote.textContent = total > 0
      ? `Top 20 · ${total} global ${total === 1 ? 'flyer' : 'flyers'}`
      : 'Top 20 global flyers';

    boardPodium.innerHTML = '';
    boardList.innerHTML = '';

    if (!entries.length) {
      boardPodium.classList.add('empty');
      boardList.innerHTML = '<div class="board-empty">No scores yet. Set your name and claim #1!</div>';
      renderBoardYouCard(data || { entries: [], totalPlayers: 0, cutoffScore: 0, me: null });
      return;
    }

    // Top 3 arcade podium (ordered visually: #2 left, #1 elevated center, #3 right when 3 exist)
    const top3 = entries.slice(0, 3);
    const podiumOrder = top3.length === 3 ? [1, 0, 2] : top3.map((_, i) => i);
    boardPodium.classList.remove('empty');
    boardPodium.style.gridTemplateColumns = top3.length === 3
      ? '1fr 1.12fr 1fr'
      : `repeat(${top3.length}, minmax(0, 1fr))`;

    const podFrag = document.createDocumentFragment();
    for (const rankIdx of podiumOrder) {
      const entry = top3[rankIdx];
      const rankNum = rankIdx + 1;
      const isMe = myLower && entry.username.toLowerCase() === myLower;
      const card = document.createElement('div');
      card.className = `podium-card p${rankNum}`
        + (isMe ? ' me' : '')
        + (animateMe && isMe ? ' just-posted' : '');

      const badge = document.createElement('div');
      badge.className = 'podium-badge';
      badge.textContent = rankNum === 1 ? '★ #1' : `#${rankNum}`;

      const avatar = document.createElement('img');
      avatar.className = 'podium-avatar';
      avatar.src = getSkinThumb(entry.skin);
      avatar.alt = '';

      const nameEl = document.createElement('div');
      nameEl.className = 'podium-name';
      nameEl.textContent = entry.username;

      const scoreEl = document.createElement('div');
      scoreEl.className = 'podium-score';
      scoreEl.textContent = Number(entry.score || 0).toLocaleString();

      card.append(badge, avatar, nameEl, scoreEl);
      podFrag.appendChild(card);
    }
    boardPodium.appendChild(podFrag);

    // Ranked rows #4 - #20 using cached avatar images in one DocumentFragment paint
    const rest = entries.slice(3);
    let myRowEl = null;
    if (rest.length) {
      const listFrag = document.createDocumentFragment();
      rest.forEach((entry, idx) => {
        const rankNum = idx + 4;
        const isMe = myLower && entry.username.toLowerCase() === myLower;
        const row = document.createElement('div');
        row.className = 'board-row'
          + (isMe ? ' me' : '')
          + (animateMe && isMe ? ' just-posted' : '');

        const rankEl = document.createElement('div');
        rankEl.className = 'board-rank';
        rankEl.textContent = '#' + rankNum;

        const avatar = document.createElement('img');
        avatar.className = 'board-avatar';
        avatar.src = getSkinThumb(entry.skin);
        avatar.alt = '';

        const ident = document.createElement('div');
        ident.className = 'board-identity';
        const nameLine = document.createElement('div');
        nameLine.className = 'board-name-line';
        const nameEl = document.createElement('span');
        nameEl.className = 'board-name';
        nameEl.textContent = entry.username;
        nameLine.appendChild(nameEl);
        if (isMe) {
          const tag = document.createElement('span');
          tag.className = 'board-you-tag';
          tag.textContent = 'You';
          nameLine.appendChild(tag);
        }
        ident.appendChild(nameLine);

        const metaParts = [];
        if (entry.zone > 1) metaParts.push('Zone ' + entry.zone);
        const ago = formatAgo(entry.ts);
        if (ago) metaParts.push(ago);
        if (metaParts.length) {
          const sub = document.createElement('div');
          sub.className = 'board-sub';
          sub.textContent = metaParts.join(' · ');
          ident.appendChild(sub);
        }

        const scoreEl = document.createElement('div');
        scoreEl.className = 'board-score';
        scoreEl.textContent = Number(entry.score || 0).toLocaleString();

        row.append(rankEl, avatar, ident, scoreEl);
        listFrag.appendChild(row);
        if (isMe) myRowEl = row;
      });
      boardList.appendChild(listFrag);
    }

    renderBoardYouCard(data);
    if (animateMe && myRowEl) {
      requestAnimationFrame(() => myRowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  }

  async function openBoard(forceRefresh = false) {
    const force = forceRefresh === true;
    const reqId = ++boardReqSeq;
    mode = 'title';
    hud.classList.add('hidden');
    show('board');
    boardRefreshBtn.classList.add('spinning');

    // Never race ahead of an in-flight score submission from a run that just ended
    if (pendingBoardSubmit) {
      if (!lastBoardPayload) showBoardSkeleton('Registering your score...');
      else boardNote.textContent = 'Registering your score...';
      await pendingBoardSubmit;
      if (reqId !== boardReqSeq) return;
    }

    // If POST just returned a fresh Vercel snapshot moments ago, render it with 0ms wait
    const ageMs = performance.now() - lastBoardFetchedAt;
    if (!force && lastBoardPayload && ageMs < 4500) {
      const shouldPulse = Boolean(justPostedName);
      justPostedName = '';
      renderBoardPayload(lastBoardPayload, shouldPulse);
      boardRefreshBtn.classList.remove('spinning');
      return;
    }

    if (lastBoardPayload) {
      renderBoardPayload(lastBoardPayload, false);
      boardNote.textContent = 'Refreshing leaderboard...';
    } else {
      showBoardSkeleton('Loading Top 20...');
    }

    const q = save.username ? ('?username=' + encodeURIComponent(save.username)) : '';
    const result = await fetchJson('/api/leaderboard' + q, {}, 7000);
    if (reqId !== boardReqSeq) return;
    boardRefreshBtn.classList.remove('spinning');

    if (result.ok && result.data && Array.isArray(result.data.entries)) {
      lastBoardPayload = result.data;
      lastBoardFetchedAt = performance.now();
      const shouldPulse = Boolean(justPostedName);
      justPostedName = '';
      renderBoardPayload(result.data, shouldPulse);
      return;
    }

    if (!lastBoardPayload) {
      boardPodium.classList.add('empty');
      boardNote.textContent = 'Connection issue';
      boardList.innerHTML = '<div class="board-empty">Could not reach the leaderboard right now. Tap refresh to try again.</div>';
    } else {
      boardNote.textContent = 'Showing last synced board · tap refresh';
    }
  }

  // Kitchen (Full-Viewport Arcade Hangar + Lv.1-3 Ship Upgrades + Race-the-Sun Loadout)
  const upgradeBox = document.getElementById('upgradeBox');
  const loadoutSlotsEl = document.getElementById('loadoutSlots');
  const loadoutListEl = document.getElementById('loadoutList');
  const skinGrid = document.getElementById('skinGrid');
  const stageCanvas = document.getElementById('stageCanvas');
  const stageLvlBadge = document.getElementById('stageLvlBadge');
  const stageName = document.getElementById('stageName');
  const stageSlots = document.getElementById('stageSlots');
  const stageDesc = document.getElementById('stageDesc');
  const stagePerk = document.getElementById('stagePerk');
  const stageNextPerk = document.getElementById('stageNextPerk');
  const stageLvlBars = document.getElementById('stageLvlBars');
  const stageUpgradeBtn = document.getElementById('stageUpgradeBtn');
  const stageActionBtn = document.getElementById('stageActionBtn');
  const tabSkins = document.getElementById('tabSkins');
  const tabLoadout = document.getElementById('tabLoadout');
  const tabUpgrades = document.getElementById('tabUpgrades');
  const skinsPane = document.getElementById('skinsPane');
  const loadoutPane = document.getElementById('loadoutPane');
  const upgradesPane = document.getElementById('upgradesPane');

  let previewIdx = 0;
  let currentShopTab = 'skins';

  function setShopTab(tab) {
    currentShopTab = tab;
    const map = [
      ['skins', tabSkins, skinsPane],
      ['loadout', tabLoadout, loadoutPane],
      ['upgrades', tabUpgrades, upgradesPane]
    ];
    for (const [k, btn, pane] of map) {
      const on = tab === k;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
      pane.classList.toggle('hidden', !on);
    }
  }

  function drawStagePreview(now) {
    const s = SKINS[previewIdx] || SKINS[0];
    const g = stageCanvas.getContext('2d');
    const S = stageCanvas.width;
    g.clearRect(0, 0, S, S);
    const t = reducedMotion ? 0 : now * 0.0028;
    const bob = Math.sin(t) * S * 0.032;
    const tilt = Math.sin(t * 0.7) * 0.1;

    g.save();
    for (let i = 0; i < 6; i++) {
      const a = i * (Math.PI / 3) + t * 0.35;
      const r = S * 0.36 + Math.sin(t + i) * S * 0.025;
      const sx = S / 2 + Math.cos(a) * r, sy = S / 2 + Math.sin(a) * r * 0.75;
      g.fillStyle = s.trail;
      g.globalAlpha = 0.35 + Math.abs(Math.sin(t * 1.5 + i)) * 0.5;
      g.beginPath(); g.arc(sx, sy, 3.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    g.save();
    g.translate(S / 2, S * 0.48 + bob);
    g.rotate(tilt);
    if (s.id === 'dodo' && svgReady('dodo')) {
      const sz = S * 0.72;
      g.drawImage(svgImgs.dodo, -sz / 2, -sz / 2, sz, sz);
    } else {
      drawDodo(g, 0, 0, S * 0.27, s);
    }
    g.restore();
  }

  function updateStageMeta() {
    const s = SKINS[previewIdx] || SKINS[0];
    const owned = save.unlocked.includes(s.id);
    const equipped = save.skin === s.id;
    const lvl = skinLevel(s.id);
    const st = skinStats(s, lvl);
    const nextTier = lvl < 3 ? skinStats(s, lvl + 1) : null;
    const upCost = lvl < 3 ? s.upCosts[lvl - 1] : null;
    const cur = s.currency || 'cubes';
    const bal = walletOf(cur);

    stageLvlBadge.textContent = owned ? `Lv. ${lvl}/3` : 'Locked';
    stageName.textContent = s.name;
    stageSlots.textContent = `${st.slots || 1} ${(st.slots || 1) === 1 ? 'Slot' : 'Slots'}`;
    stageDesc.textContent = s.desc;
    stagePerk.textContent = st.label;
    stageNextPerk.textContent = nextTier ? `Lv.${lvl + 1}: ${nextTier.label}` : 'Max level reached';
    stageLvlBars.innerHTML = [1, 2, 3].map((n) =>
      `<span class="hero-lv-seg${owned && n <= lvl ? (lvl === 3 ? ' maxed' : ' filled') : ''}"></span>`
    ).join('');
    stageCanvas.classList.toggle('locked', !owned);

    // Upgrade button (shown when owned so players upgrade Plantains Lv.1 -> Lv.2 -> Lv.3)
    stageUpgradeBtn.className = 'btn stage-upgrade';
    if (!owned) {
      stageUpgradeBtn.classList.add('hidden');
    } else if (!upCost) {
      stageUpgradeBtn.classList.add('maxed');
      stageUpgradeBtn.textContent = 'Maxed';
    } else {
      const upBal = walletOf(upCost.currency);
      if (upBal < upCost.cost) stageUpgradeBtn.classList.add('cant-afford');
      stageUpgradeBtn.innerHTML = `<span>Lv.${lvl + 1}</span>${priceHtml(upCost.cost, upCost.currency)}`;
    }

    // Equip / Unlock button
    stageActionBtn.className = 'btn stage-action';
    if (equipped) {
      stageActionBtn.classList.add('is-equipped');
      stageActionBtn.textContent = 'Equipped';
    } else if (owned) {
      stageActionBtn.classList.add('is-equip');
      stageActionBtn.textContent = 'Equip';
    } else {
      stageActionBtn.classList.add('is-unlock');
      if (bal < s.cost) stageActionBtn.classList.add('cant-afford');
      stageActionBtn.innerHTML = `<span>Unlock</span>${priceHtml(s.cost, cur)}`;
    }
    drawStagePreview(performance.now());
  }

  function renderLoadout() {
    const ship = currentSkin();
    const st = skinStats(ship);
    const slotCap = st.slots || 1;
    const equippedIds = activeLoadout();

    const slotChips = Array.from({ length: slotCap }, (_, i) => {
      const aid = equippedIds[i];
      const att = aid ? ATTACHMENTS.find((a) => a.id === aid) : null;
      if (att) {
        return `<div class="slot-chip filled"><img class="slot-chip-ic" src="${getAttachmentIcon(att)}" alt="" /><span>${att.name}</span></div>`;
      }
      return `<div class="slot-chip">Slot ${i + 1} empty</div>`;
    }).join('');
    loadoutSlotsEl.innerHTML = `
      <div class="loadout-head">
        <span class="loadout-ship-name">${ship.name} · Lv.${st.lvl}</span>
        <span class="loadout-slot-count">${equippedIds.length}/${slotCap} ${slotCap === 1 ? 'Slot' : 'Slots'}</span>
      </div>
      <div class="loadout-ship-perk">${st.label}</div>
      <div class="slot-chips">${slotChips}</div>
    `;

    loadoutListEl.innerHTML = '';
    for (const att of ATTACHMENTS) {
      const owned = save.attachments.includes(att.id);
      const equipped = equippedIds.includes(att.id);
      const bal = walletOf(att.currency);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card'
        + (equipped ? ' is-equipped' : owned ? ' is-owned' : bal < att.cost ? ' cant-afford' : '');

      const iconWrap = document.createElement('div');
      iconWrap.className = 'upgrade-icon-box';
      const iconImg = document.createElement('img');
      iconImg.className = 'upgrade-icon';
      iconImg.src = getAttachmentIcon(att);
      iconImg.alt = '';
      iconWrap.appendChild(iconImg);

      const body = document.createElement('div');
      body.className = 'upgrade-body';
      body.innerHTML = `
        <div class="upgrade-title">${att.name}</div>
        <div class="upgrade-sub">${att.desc}</div>
      `;

      const costEl = document.createElement('div');
      costEl.className = 'upgrade-cost' + (!owned && att.currency === 'cowries' ? ' cowrie-cost' : '');
      if (equipped) costEl.textContent = 'Equipped';
      else if (owned) costEl.textContent = 'Equip';
      else costEl.innerHTML = priceHtml(att.cost, att.currency);

      card.append(iconWrap, body, costEl);
      card.addEventListener('click', () => {
        if (owned) {
          let curList = activeLoadout();
          if (equipped) {
            curList = curList.filter((id) => id !== att.id);
            tone(420, 'sine', 0.06, 0.04);
          } else {
            if (curList.length >= slotCap) curList.shift();
            curList.push(att.id);
            tone(660, 'triangle', 0.09, 0.05);
          }
          save.loadout = curList;
          persist();
          syncProfile();
          renderKitchen();
        } else if (bal >= att.cost) {
          spendCurrency(att.currency, att.cost);
          save.attachments.push(att.id);
          const curList = activeLoadout();
          if (curList.length >= slotCap) curList.shift();
          curList.push(att.id);
          save.loadout = curList;
          persist();
          syncProfile();
          renderKitchen();
          tone(784, 'triangle', 0.1, 0.06); setTimeout(() => tone(1175, 'triangle', 0.15, 0.06), 90);
          buzz(20);
        } else {
          card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
          tone(160, 'sawtooth', 0.12, 0.05);
          buzz(30);
        }
      });
      loadoutListEl.appendChild(card);
    }
  }

  function renderUpgrades() {
    upgradeBox.innerHTML = '';
    const defs = [
      {
        key: 'pepperLvl',
        title: 'Extra Ata Rodo',
        costs: PEPPER_COSTS,
        curS: Math.round(pepperMax() / 60),
        stepS: 2,
        unit: 'Pepper smash',
        iconSvg: null
      },
      {
        key: 'emuLvl',
        title: 'Fresh Tap Emu',
        costs: EMU_COSTS,
        curS: Math.round(emuMax() / 60),
        stepS: 1.6,
        unit: 'Palm Wine slow-mo',
        iconSvg: SVG_FILES.emu
      },
      {
        key: 'partyLvl',
        title: 'Party Jollof & Garri',
        costs: PARTY_COSTS,
        curS: Math.round(partyMax() / 60),
        stepS: 1.6,
        unit: '2x Score & Magnet',
        iconSvg: SVG_FILES.jollof
      }
    ];

    for (const u of defs) {
      const lvl = save[u.key] || 0;
      const maxed = lvl >= u.costs.length;
      const nextCost = maxed ? 0 : u.costs[lvl];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card' + (maxed ? ' maxed' : save.cubes < nextCost ? ' cant-afford' : '');

      const iconWrap = document.createElement('div');
      iconWrap.className = 'upgrade-icon-box';
      if (u.iconSvg) {
        const iconEl = document.createElement('img');
        iconEl.className = 'upgrade-icon';
        iconEl.src = '/' + encodeURIComponent(u.iconSvg);
        iconEl.alt = '';
        iconWrap.appendChild(iconEl);
      } else {
        const iconEl = document.createElement('canvas');
        iconEl.width = iconEl.height = 80;
        iconEl.className = 'upgrade-icon';
        drawPepper(iconEl.getContext('2d'), 40, 40, 26);
        iconWrap.appendChild(iconEl);
      }

      const pips = Array.from({ length: u.costs.length }, (_, i) =>
        `<span class="upgrade-pip${i < lvl ? ' filled' : ''}"></span>`
      ).join('');

      const nextTxt = maxed ? `${u.curS}s (Maxed)` : `${u.curS}s to ${Math.round(u.curS + u.stepS)}s`;
      const body = document.createElement('div');
      body.className = 'upgrade-body';
      body.innerHTML = `
        <div class="upgrade-title">${u.title}</div>
        <div class="upgrade-sub">${u.unit}: ${nextTxt}</div>
        <div class="upgrade-pips">${pips}</div>
      `;

      const costEl = document.createElement('div');
      costEl.className = 'upgrade-cost';
      if (maxed) costEl.textContent = 'Maxed';
      else costEl.innerHTML = priceHtml(nextCost, 'cubes');

      card.append(iconWrap, body, costEl);
      card.addEventListener('click', () => {
        if (maxed) return;
        if (save.cubes >= nextCost) {
          save.cubes -= nextCost;
          save[u.key] = lvl + 1;
          persist();
          syncProfile();
          renderKitchen();
          tone(784, 'triangle', 0.1, 0.06); setTimeout(() => tone(1175, 'triangle', 0.15, 0.06), 90);
          buzz(20);
        } else {
          card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
          tone(160, 'sawtooth', 0.12, 0.05);
          buzz(30);
        }
      });
      upgradeBox.appendChild(card);
    }
  }

  function renderKitchen() {
    document.getElementById('kitchenCubes').textContent = save.cubes.toLocaleString();
    document.getElementById('kitchenCowries').textContent = String(save.cowries);
    renderLoadout();
    renderUpgrades();

    const frag = document.createDocumentFragment();
    SKINS.forEach((s, idx) => {
      const owned = save.unlocked.includes(s.id);
      const equipped = save.skin === s.id;
      const isPrev = idx === previewIdx;
      const cur = s.currency || 'cubes';
      const bal = walletOf(cur);
      const lvl = skinLevel(s.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'skin-card'
        + (isPrev ? ' previewing' : '')
        + (equipped ? ' equipped' : '')
        + (owned ? '' : ' locked')
        + (!owned && bal < s.cost ? ' cant-afford' : '');

      if (equipped) {
        const dot = document.createElement('span');
        dot.className = 'skin-equipped-dot';
        card.appendChild(dot);
      }

      const img = document.createElement('img');
      img.className = 'skin-thumb';
      img.src = getSkinThumb(s.id);
      img.alt = '';
      card.appendChild(img);

      const nm = document.createElement('span');
      nm.className = 'skin-card-name';
      nm.textContent = s.name;
      card.appendChild(nm);

      const sub = document.createElement('span');
      sub.className = 'skin-card-sub';
      if (owned) {
        sub.innerHTML = `<span class="skin-pips">${[1, 2, 3].map((n) => `<span class="skin-pip${n <= lvl ? ' on' : ''}"></span>`).join('')}</span>`;
      } else {
        sub.innerHTML = priceHtml(s.cost, cur);
      }
      card.appendChild(sub);

      card.addEventListener('click', () => {
        previewIdx = idx;
        tone(540, 'sine', 0.06, 0.04);
        renderKitchen();
      });
      frag.appendChild(card);
    });
    skinGrid.innerHTML = '';
    skinGrid.appendChild(frag);

    updateStageMeta();
    if (gpActive && activeScreen === 'kitchen') {
      if (currentShopTab === 'skins') {
        setGpFocusEl(skinGrid.children[previewIdx] || null);
      } else {
        const items = gpMenuItems('kitchen');
        if (items.length) {
          gpFocusIdx = Math.min(gpFocusIdx, items.length - 1);
          setGpFocusEl(items[gpFocusIdx]);
        }
      }
    }
  }

  stageUpgradeBtn.addEventListener('click', () => {
    const s = SKINS[previewIdx] || SKINS[0];
    if (!save.unlocked.includes(s.id)) return;
    const lvl = skinLevel(s.id);
    if (lvl >= 3) return;
    const up = s.upCosts[lvl - 1];
    if (!up) return;
    if (walletOf(up.currency) >= up.cost) {
      spendCurrency(up.currency, up.cost);
      save.skinLevels[s.id] = lvl + 1;
      persist();
      syncProfile();
      renderKitchen();
      tone(784, 'triangle', 0.1, 0.06); setTimeout(() => tone(1175, 'triangle', 0.15, 0.06), 90);
      buzz(20);
    } else {
      stageUpgradeBtn.classList.remove('shake'); void stageUpgradeBtn.offsetWidth; stageUpgradeBtn.classList.add('shake');
      tone(160, 'sawtooth', 0.12, 0.05);
      buzz(30);
    }
  });

  stageActionBtn.addEventListener('click', () => {
    const s = SKINS[previewIdx] || SKINS[0];
    const owned = save.unlocked.includes(s.id);
    const cur = s.currency || 'cubes';
    if (save.skin === s.id) return;
    if (owned) {
      save.skin = s.id;
      tone(620, 'sine', 0.08, 0.05);
    } else if (walletOf(cur) >= s.cost) {
      spendCurrency(cur, s.cost);
      save.unlocked.push(s.id);
      if (!save.skinLevels[s.id]) save.skinLevels[s.id] = 1;
      save.skin = s.id;
      tone(784, 'triangle', 0.1, 0.06); setTimeout(() => tone(1175, 'triangle', 0.15, 0.06), 90);
      buzz(20);
    } else {
      stageActionBtn.classList.remove('shake'); void stageActionBtn.offsetWidth; stageActionBtn.classList.add('shake');
      tone(160, 'sawtooth', 0.12, 0.05);
      buzz(30);
      return;
    }
    persist();
    syncProfile();
    renderKitchen();
  });

  tabSkins.addEventListener('click', () => { setShopTab('skins'); tone(520, 'sine', 0.05, 0.04); });
  tabLoadout.addEventListener('click', () => { setShopTab('loadout'); tone(520, 'sine', 0.05, 0.04); });
  tabUpgrades.addEventListener('click', () => { setShopTab('upgrades'); tone(520, 'sine', 0.05, 0.04); });

  function openKitchen() {
    mode = 'title';
    hud.classList.add('hidden');
    previewIdx = Math.max(0, SKINS.findIndex((s) => s.id === save.skin));
    setShopTab('skins');
    renderKitchen();
    show('kitchen');
    if (gpActive) {
      showPadToast(`${gpBrand.lb}/${gpBrand.rb} tabs · ${gpBrand.ok} equip · ${gpBrand.upg} upgrade · ${gpBrand.opt} play`, true);
    }
  }

  // Buttons
  const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
  on('startBtn', () => startRun(false));
  on('retryBtn', () => startRun(false));
  on('kitchenStartBtn', () => startRun(false));
  on('tutBtn', () => startRun(true));
  on('pauseTutBtn', () => startRun(true));
  on('tutSkipBtn', () => finishTutorial(true));
  on('kitchenBtn', openKitchen);
  on('overKitchenBtn', openKitchen);
  on('kitchenBackBtn', toTitle);
  on('boardBtn', () => openBoard(false));
  on('overBoardBtn', () => openBoard(false));
  on('boardRefreshBtn', () => openBoard(true));
  on('boardStartBtn', () => startRun(false));
  on('boardBackBtn', toTitle);
  on('pauseBtn', togglePause);
  on('resumeBtn', togglePause);
  on('quitBtn', toTitle);
  on('reviveBtn', doRevive);
  on('reviveSkipBtn', declineRevive);
  document.getElementById('soundToggle').addEventListener('change', (e) => {
    save.sound = e.target.checked;
    persist();
    if (!save.sound) {
      saveBgmPosition();
      stopAllBgm(false);
      if (iosAnchor && !iosAnchor.paused) iosAnchor.pause();
    } else {
      unlockAudio(true);
      if (isGyroSteeringActive()) recenterGyro(false);
    ensureBgmPlaying();
    }
  });
  document.getElementById('hapticsToggle').addEventListener('change', (e) => { save.haptics = e.target.checked; persist(); if (save.haptics) buzz(15); });
  if (gyroBtnEl) gyroBtnEl.addEventListener('click', toggleGyroFromUser);
  if (gyroToggleEl) gyroToggleEl.addEventListener('change', async (e) => {
    const want = e.target.checked;
    if (!want) {
      save.gyro = false;
      gyroSteerX = 0; gyroSteerY = 0;
      persist();
      updateGyroUI();
      return;
    }
    if (hasWebHid()) {
      if (hidDevice) {
        save.gyro = true;
        persist();
        recenterGyro(false);
        updateGyroUI();
      } else {
        const ok = await requestPadGyro();
        if (!ok) {
          save.gyro = false;
          persist();
          updateGyroUI();
        }
      }
    } else {
      const ok = await enablePhoneGyro();
      if (!ok) {
        save.gyro = false;
        persist();
        updateGyroUI();
      }
    }
  });
  if (gyroPairBtnEl) gyroPairBtnEl.addEventListener('click', requestPadGyro);
  if (gyroCenterBtnEl) gyroCenterBtnEl.addEventListener('click', () => recenterGyro(true));
  if (gyroSensBtnEl) gyroSensBtnEl.addEventListener('click', () => {
    const order = ['low', 'med', 'high'];
    save.gyroSens = order[(order.indexOf(save.gyroSens) + 1) % order.length];
    persist();
    updateGyroSteer();
    updateGyroUI();
    tone(560, 'sine', 0.05, 0.04);
  });
  if (gyroInvertBtnEl) gyroInvertBtnEl.addEventListener('click', () => {
    save.gyroInvert = !save.gyroInvert;
    persist();
    updateGyroSteer();
    updateGyroUI();
    tone(520, 'sine', 0.05, 0.04);
  });

  // Auto-pause & cleanly suspend/recover audio when the PWA goes to background/foreground (critical for iOS Home Screen)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (mode === 'play') togglePause();
      saveBgmPosition();
      if (iosAnchor && !iosAnchor.paused) iosAnchor.pause();
      if (actx && actx.state === 'running') {
        try { actx.suspend().catch(() => {}); } catch {}
      }
    } else {
      audioNeedsVerify = true;
      if (save.sound) {
        setAudioSessionPlayback();
        if (actx && actx.state !== 'running' && actx.state !== 'closed') {
          try { actx.resume().catch(() => {}); } catch {}
        }
      }
    }
  });
  addEventListener('blur', () => { if (mode === 'play') togglePause(); });

  // Install prompt (Android / desktop Chrome) and iOS / Android fallback hints
  let deferredPrompt = null;
  const installBtn = document.getElementById('installBtn');
  const androidHint = document.getElementById('androidHint');
  const isIOS = IS_IOS;
  const isAndroid = /android/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;

  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!standalone) {
      installBtn.classList.remove('hidden');
      androidHint.hidden = true;
    }
  });
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice.catch(() => null);
    if (choice && choice.outcome === 'accepted') {
      installBtn.classList.add('hidden');
      androidHint.hidden = true;
    }
    deferredPrompt = null;
  });
  addEventListener('appinstalled', () => {
    installBtn.classList.add('hidden');
    androidHint.hidden = true;
    deferredPrompt = null;
  });
  if (isIOS && !standalone) document.getElementById('iosHint').hidden = false;
  if (isAndroid && !standalone && !deferredPrompt) androidHint.hidden = false;
  if (save.gyro && !hasWebHid() && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    addEventListener('deviceorientation', onDeviceOrientation, true);
    phoneGyroBound = true;
    gyroSource = 'phone';
  }
  updateGyroUI();
  autoAttachPairedHid();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  // Boot
  addEventListener('resize', resize);
  resize();
  player = newPlayer();
  document.querySelectorAll('canvas[data-sprite="cowrie"]').forEach((c) => paintPreview(c, 'cowrie'));
  document.querySelectorAll('canvas[data-sprite="bite"]').forEach((c) => paintPreview(c, 'bite'));
  toTitle();
  // fonts load after first paint; redraw canvases that use them
  if (document.fonts) document.fonts.ready.then(() => paintPreview(document.getElementById('titleArt'), 'dodo', currentSkin()));
  requestAnimationFrame(frame);

  // debug hook for automated checks
  window.__dodo = {
    get mode() { return mode; },
    get score() { return score; },
    get cubes() { return save.cubes; },
    get cowries() { return save.cowries; },
    get shields() { return shieldHits; },
    get maxShields() { return maxShields(); },
    get skin() { return save.skin; },
    get skinLevel() { return skinLevel(save.skin); },
    get loadout() { return activeLoadout(); },
    get tutorial() { return { active: tutActive, stage: tutStage, done: save.tutDone }; },
    get gamepad() { return { active: gpActive, brand: gpBrand.name, steerX: gpSteerX, steerY: gpSteerY }; },
    get gyro() {
      return {
        enabled: save.gyro,
        active: isGyroSteeringActive(),
        source: gyroSource,
        device: hidDevLabel,
        transport: hidTransport,
        sens: save.gyroSens,
        invert: save.gyroInvert,
        steerX: Number(gyroSteerX.toFixed(3)),
        steerY: Number(gyroSteerY.toFixed(3))
      };
    },
    get playerPos() { return player ? { x: Math.round(player.x), y: Math.round(player.y) } : null; },
    get bgm() {
      return {
        waveIdx: bgmWaveIdx,
        desired: bgmDesiredIdx,
        playing: bgmCurrent ? bgmCurrent.idx : -1,
        loading: bgmLoadingIdx,
        state: actx ? actx.state : 'none'
      };
    },
    startRun,
    die,
    doRevive,
    declineRevive,
    advanceBgmWave,
    _grant(cubes, cowries) { save.cubes += cubes; save.cowries += cowries; persist(); },
    _giveShield() { shieldHits = Math.min(maxShields(), shieldHits + 1); }
  };
})();
