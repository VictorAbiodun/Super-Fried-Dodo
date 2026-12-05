/* Super Dodo — a plantain space arcade game.
   Plain canvas, no libraries. Fixed 60 Hz simulation so it plays the same on 60/90/120 Hz phones. */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Save data
  // ---------------------------------------------------------------------------
  const SAVE_KEY = 'super_dodo_v2';
  const BOARD_CACHE_KEY = 'super_dodo_board_v1';
  const old = JSON.parse(localStorage.getItem('super_dodo_save') || 'null');
  const save = Object.assign(
    { best: 0, cowries: 0, unlocked: ['dodo'], skin: 'dodo', sound: true, haptics: true, runs: 0, username: '', pepperLvl: 0 },
    old ? { best: old.bestScore || 0, cowries: old.totalCowries || 0 } : {},
    JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
  );
  const PEPPER_COSTS = [35, 75, 140, 240, 400];
  const pepperMax = () => 300 + (save.pepperLvl || 0) * 120; // 5s -> 7s -> 9s -> 11s -> 13s -> 15s
  const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------------------
  // Content
  // ---------------------------------------------------------------------------
  const SKINS = [
    { id: 'dodo', name: 'Golden Dodo', desc: 'Classic sweet fried plantain.', cost: 0,
      core: '#ffe27a', mid: '#f5a524', rim: '#8a3a0a', trail: '#ffc23d', spots: 'rgba(150,60,8,0.55)' },
    { id: 'boli', name: 'Roasted Boli', desc: 'Charcoal-grilled, leaves embers.', cost: 15,
      core: '#f7cf7a', mid: '#cf7f2e', rim: '#3a1808', trail: '#ff6a1a', spots: 'rgba(30,12,4,0.7)', grill: true },
    { id: 'kpekere', name: 'Kpekere Chip', desc: 'Thin, crunchy and quick to spot.', cost: 30,
      core: '#fff3b8', mid: '#f0cf5e', rim: '#b27b1c', trail: '#fff07a', spots: 'rgba(170,110,20,0.45)', thin: true },
    { id: 'zobo', name: 'Zobo Glazed', desc: 'Hibiscus glaze with a red trail.', cost: 50,
      core: '#ffcf86', mid: '#e0673a', rim: '#7a0f24', trail: '#e5383b', spots: 'rgba(120,10,30,0.55)', glaze: true },
    { id: 'eagles', name: 'Green-White-Green', desc: 'Match-day dodo in national colours.', cost: 80,
      core: '#ffe27a', mid: '#f5a524', rim: '#0b6b3a', trail: '#1fa15a', spots: 'rgba(150,60,8,0.5)', flag: true },
    { id: 'ata', name: 'Ata Rodo Dodo', desc: 'Fried in pepper sauce. Very hot.', cost: 120,
      core: '#ffc46a', mid: '#e2541c', rim: '#5a1206', trail: '#ff3b2f', spots: 'rgba(200,20,10,0.75)', glaze: true },
    { id: 'ikire', name: 'Dodo Ikire', desc: 'Osun spicy caramelized cluster.', cost: 160,
      core: '#ffbe55', mid: '#b84a0c', rim: '#2b0d02', trail: '#ff7a1a', spots: 'rgba(40,10,2,0.8)' },
    { id: 'gizdodo', name: 'Gizdodo', desc: 'Party-style peppered dodo & gizzard.', cost: 240,
      core: '#ffd166', mid: '#d94814', rim: '#611008', trail: '#ff4d2e', spots: 'rgba(130,20,10,0.75)', glaze: true },
    { id: 'frittata', name: 'Plantain Frittata', desc: 'Golden brunch slice with bell pepper.', cost: 360,
      core: '#fff2a6', mid: '#f2b705', rim: '#218344', trail: '#ffe066', spots: 'rgba(220,45,35,0.7)' }
  ];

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
  function drawDodo(g, cx, cy, s, skin) {
    const rx = s * (skin.thin ? 0.82 : 0.64);
    const ry = s * (skin.thin ? 0.82 : 1.04);
    const traceSlice = (scale) => {
      g.beginPath();
      if (skin.grill) {
        // Roasted Boli: curved whole/halved plantain crescent
        const w = rx * 0.85 * scale, h = ry * 1.08 * scale;
        g.moveTo(-w * 0.25, -h);
        g.bezierCurveTo(w * 1.15, -h * 0.55, w * 1.15, h * 0.55, -w * 0.25, h);
        g.bezierCurveTo(-w * 0.75, h * 0.5, -w * 0.75, -h * 0.5, -w * 0.25, -h);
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
    g.rotate(skin.grill ? -0.25 : -0.35);

    // caramelized rim & outer glow
    g.shadowColor = skin.trail;
    g.shadowBlur = s * 0.55;
    g.fillStyle = skin.rim;
    traceSlice(1);
    g.fill();
    g.shadowBlur = 0;

    // golden-amber body
    const body = g.createRadialGradient(-rx * 0.18, -ry * 0.22, s * 0.05, 0, 0, ry);
    body.addColorStop(0, skin.core);
    body.addColorStop(0.62, skin.mid);
    body.addColorStop(1, skin.rim);
    g.fillStyle = body;
    traceSlice(0.89);
    g.fill();

    // 3-lobed plantain seed-pocket core
    g.strokeStyle = 'rgba(120,60,10,0.32)';
    g.lineWidth = s * 0.045;
    g.beginPath();
    g.ellipse(0, 0, rx * 0.28, ry * 0.3, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(110,50,8,0.45)';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - 0.5;
      g.beginPath();
      g.ellipse(Math.cos(a) * rx * 0.14, Math.sin(a) * ry * 0.15, s * 0.042, s * 0.028, a, 0, Math.PI * 2);
      g.fill();
    }

    // caramelised spots
    g.fillStyle = skin.spots;
    const spots = [[0.45, -0.5, 0.12], [-0.5, 0.35, 0.15], [0.3, 0.6, 0.09], [-0.35, -0.7, 0.08], [0.6, 0.15, 0.07]];
    for (const [x, y, r] of spots) {
      g.beginPath();
      g.ellipse(x * rx, y * ry, r * s, r * s * 0.7, 0.6, 0, Math.PI * 2);
      g.fill();
    }

    if (skin.grill) {
      g.strokeStyle = 'rgba(25,10,3,0.75)';
      g.lineWidth = s * 0.09;
      g.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(-rx * 0.75, i * ry * 0.42 - rx * 0.2);
        g.lineTo(rx * 0.75, i * ry * 0.42 + rx * 0.2);
        g.stroke();
      }
    }
    if (skin.glaze) {
      const gl = g.createLinearGradient(-rx, -ry, rx, ry);
      gl.addColorStop(0, 'rgba(229,56,59,0.0)');
      gl.addColorStop(0.5, 'rgba(229,56,59,0.38)');
      gl.addColorStop(1, 'rgba(122,15,36,0.5)');
      g.fillStyle = gl;
      g.beginPath();
      g.ellipse(0, 0, rx * 0.9, ry * 0.92, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (skin.flag) {
      g.save();
      g.beginPath();
      g.ellipse(0, 0, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
      g.ellipse(0, 0, rx * 0.86, ry * 0.88, 0, 0, Math.PI * 2, true);
      g.clip('evenodd');
      g.fillStyle = '#0b8a47';
      g.fillRect(-rx * 1.1, -ry * 1.1, rx * 2.2 / 3, ry * 2.2);
      g.fillStyle = '#f7f3e8';
      g.fillRect(-rx * 1.1 + rx * 2.2 / 3, -ry * 1.1, rx * 2.2 / 3, ry * 2.2);
      g.fillStyle = '#0b8a47';
      g.fillRect(-rx * 1.1 + rx * 4.4 / 3, -ry * 1.1, rx * 2.2 / 3, ry * 2.2);
      g.restore();
    }

    // highlight
    g.strokeStyle = 'rgba(255,255,230,0.55)';
    g.lineWidth = s * 0.07;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(0, 0, rx * 0.7, ry * 0.74, 0, Math.PI * 1.1, Math.PI * 1.45);
    g.stroke();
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
    // Real cowrie: egg-shaped (wider posterior, narrower anterior)
    g.beginPath();
    g.moveTo(0, -s * 0.92);
    g.bezierCurveTo(s * 0.54, -s * 0.72, s * 0.72, s * 0.25, 0, s * 0.9);
    g.bezierCurveTo(-s * 0.72, s * 0.25, -s * 0.54, -s * 0.72, 0, -s * 0.92);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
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
    const body = g.createLinearGradient(-s, -s, s, s);
    body.addColorStop(0, '#ffe58a');
    body.addColorStop(1, '#e08a14');
    g.fillStyle = body;
    roundRect(g, -s * 0.55, -s * 0.55, s * 1.1, s * 1.1, s * 0.3);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(140,60,8,0.7)';
    g.lineWidth = s * 0.12;
    roundRect(g, -s * 0.55, -s * 0.55, s * 1.1, s * 1.1, s * 0.3);
    g.stroke();
    g.fillStyle = 'rgba(255,255,240,0.6)';
    g.beginPath();
    g.arc(-s * 0.2, -s * 0.2, s * 0.13, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawCalabash(g, cx, cy, s) { // Palm Wine (Emu) gourd
    g.save();
    g.translate(cx, cy);
    g.shadowColor = 'rgba(255,244,210,0.85)';
    g.shadowBlur = s * 0.55;
    // wooden gourd bowl
    const bowl = g.createRadialGradient(-s * 0.2, s * 0.1, s * 0.05, 0, s * 0.15, s);
    bowl.addColorStop(0, '#d99a4e');
    bowl.addColorStop(0.7, '#9c5b1e');
    bowl.addColorStop(1, '#592e08');
    g.fillStyle = bowl;
    g.beginPath();
    g.ellipse(0, s * 0.16, s * 0.86, s * 0.68, 0, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    // frothy white palm wine rim
    g.fillStyle = '#fff9eb';
    g.beginPath();
    g.ellipse(0, -s * 0.22, s * 0.72, s * 0.28, 0, 0, Math.PI * 2);
    g.fill();
    // foam bubbles
    g.fillStyle = '#f2e2be';
    for (const [bx, by, br] of [[-0.25, -0.25, 0.1], [0.22, -0.2, 0.08], [0, -0.32, 0.07]]) {
      g.beginPath(); g.arc(bx * s, by * s, br * s, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function drawShieldItem(g, cx, cy, s) { // Banana-leaf / Enamel shield
    g.save();
    g.translate(cx, cy);
    g.shadowColor = 'rgba(46,196,182,0.9)';
    g.shadowBlur = s * 0.6;
    const sh = g.createRadialGradient(-s * 0.2, -s * 0.2, s * 0.1, 0, 0, s);
    sh.addColorStop(0, '#9bf6ec');
    sh.addColorStop(0.65, '#2ec4b6');
    sh.addColorStop(1, '#0b6b63');
    g.fillStyle = sh;
    g.beginPath();
    g.moveTo(0, -s * 0.9);
    g.bezierCurveTo(s * 0.8, -s * 0.75, s * 0.85, s * 0.1, 0, s * 0.92);
    g.bezierCurveTo(-s * 0.85, s * 0.1, -s * 0.8, -s * 0.75, 0, -s * 0.9);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#e0fffb';
    g.lineWidth = s * 0.1;
    g.stroke();
    g.restore();
  }

  function drawGarri(g, cx, cy, s) { // Ijebu Garri magnet bowl
    g.save();
    g.translate(cx, cy);
    g.shadowColor = 'rgba(255,215,100,0.85)';
    g.shadowBlur = s * 0.55;
    g.fillStyle = '#2ec4b6';
    g.beginPath();
    g.arc(0, s * 0.05, s * 0.82, 0, Math.PI);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    // garri granules mound
    g.fillStyle = '#ffe599';
    g.beginPath();
    g.ellipse(0, s * 0.05, s * 0.78, s * 0.34, 0, Math.PI, 0);
    g.fill();
    // groundnut specks
    g.fillStyle = '#9c5b1e';
    for (const [gx, gy] of [[-0.25, -0.05], [0.2, -0.1], [0, -0.18], [0.35, 0]]) {
      g.beginPath(); g.arc(gx * s, gy * s, s * 0.08, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function drawJollof(g, cx, cy, s) { // Party Jollof pot
    g.save();
    g.translate(cx, cy);
    g.shadowColor = 'rgba(255,106,26,0.9)';
    g.shadowBlur = s * 0.6;
    g.fillStyle = '#3b424c';
    g.beginPath();
    g.roundRect ? g.roundRect(-s * 0.76, -s * 0.25, s * 1.52, s * 0.95, s * 0.28) : roundRect(g, -s * 0.76, -s * 0.25, s * 1.52, s * 0.95, s * 0.28);
    g.fill();
    g.shadowBlur = 0;
    // jollof rice mound
    const r = g.createRadialGradient(0, -s * 0.3, s * 0.05, 0, -s * 0.25, s * 0.75);
    r.addColorStop(0, '#ff8a3d');
    r.addColorStop(1, '#c92a1d');
    g.fillStyle = r;
    g.beginPath();
    g.ellipse(0, -s * 0.24, s * 0.7, s * 0.3, 0, Math.PI, 0);
    g.fill();
    g.restore();
  }

  function drawNitro(g, cx, cy, s) { // Okada Nitro super boost (lightning bolt)
    g.save();
    g.translate(cx, cy);
    g.shadowColor = 'rgba(0,229,255,0.95)';
    g.shadowBlur = s * 0.7;
    const lg = g.createLinearGradient(-s, -s, s, s);
    lg.addColorStop(0, '#80f5ff');
    lg.addColorStop(0.55, '#00d4ff');
    lg.addColorStop(1, '#ffc23d');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(s * 0.15, -s * 0.95);
    g.lineTo(-s * 0.52, s * 0.05);
    g.lineTo(0, s * 0.05);
    g.lineTo(-s * 0.2, s * 0.95);
    g.lineTo(s * 0.56, -s * 0.08);
    g.lineTo(s * 0.04, -s * 0.08);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#ffffff';
    g.lineWidth = s * 0.07;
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

  function buildSprites() {
    const P = 22 * U;
    for (const s of SKINS) sprites['dodo_' + s.id] = spriteFrom(drawDodo, P, s);
    sprites.cowrie = spriteFrom(drawCowrie, 13 * U);
    sprites.pepper = spriteFrom(drawPepper, 15 * U);
    sprites.bite = spriteFrom(drawBite, 10 * U);
    sprites.emu = spriteFrom(drawCalabash, 15 * U);
    sprites.shield = spriteFrom(drawShieldItem, 14 * U);
    sprites.magnet = spriteFrom(drawGarri, 14 * U);
    sprites.jollof = spriteFrom(drawJollof, 14 * U);
    sprites.nitro = spriteFrom(drawNitro, 15 * U);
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
  // Audio (synthesised, no files)
  // ---------------------------------------------------------------------------
  let actx = null, noiseBuf = null;
  function audio() {
    if (!save.sound) return null;
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.6, actx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch { return null; }
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, type = 'sine', dur = 0.12, vol = 0.07, slide = 0) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), gn = a.createGain(), t = a.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    gn.gain.setValueAtTime(vol, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function sizzle(dur = 0.5, vol = 0.12) {
    const a = audio(); if (!a || !noiseBuf) return;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain(), t = a.currentTime;
    src.buffer = noiseBuf;
    f.type = 'highpass';
    f.frequency.value = 2500;
    gn.gain.setValueAtTime(vol, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(gn).connect(a.destination);
    src.start(t);
    src.stop(t + dur);
  }
  const buzz = (ms) => { if (save.haptics && navigator.vibrate) navigator.vibrate(ms); };

  // ---------------------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------------------
  let mode = 'title'; // title | play | paused | dying | over
  let player = null;
  let obstacles = [], pickups = [], particles = [], texts = [];
  let score = 0, combo = 1, comboTimer = 0, runCowries = 0;
  let distance = 0, speed = 0, zoneIdx = 0, prevZone = 0, zoneFade = 1;
  let spawnT = 0, pickupT = 0, streakT = 0, wormholeT = 0;
  let power = 0;
  let emuTimer = 0, shieldHits = 0, magnetTimer = 0, jollofTimer = 0, nitroTimer = 0, invulnTimer = 0;
  let inSecret = false, secretTimer = 0, secretZoneIdx = 0, secretStepT = 0;
  let drunkPopup = null;
  let shake = 0, flash = 0, dyingT = 0, deathCause = 'meteor';
  let timeAlive = 0;

  function newPlayer() {
    return { x: W / 2, y: H * 0.74, r: 17 * U, tilt: 0, vx: 0, trail: [] };
  }
  function clampPlayer() {
    const topLimit = 90 * U;
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(topLimit, Math.min(H - player.r - 16, player.y));
  }

  function baseSpeed() { return (H / 800) * (3.6 + Math.min(5.2, distance / 5200)); }

  function startRun() {
    audio();
    player = newPlayer();
    obstacles = []; pickups = []; particles = []; texts = [];
    score = 0; combo = 1; comboTimer = 0; runCowries = 0;
    distance = 0; zoneIdx = 0; prevZone = 0; zoneFade = 1;
    spawnT = 40; pickupT = 20; streakT = 900; wormholeT = 720;
    power = 0; emuTimer = 0; shieldHits = 0; magnetTimer = 0; jollofTimer = 0; nitroTimer = 0; invulnTimer = 0;
    inSecret = false; secretTimer = 0; secretZoneIdx = 0; secretStepT = 0; drunkPopup = null;
    shake = 0; flash = 0; timeAlive = 0;
    speed = baseSpeed();
    mode = 'play';
    show(null);
    hud.classList.remove('hidden');
    banner(ZONES[0].name, 'Zone 1');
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
      // Detty December VI: Danfo Cross-Traffic Headlight Sweep
      const fromLeft = Math.random() < 0.5;
      obstacles.push({
        type: 'danfo',
        x: fromLeft ? -45 * U : W + 45 * U,
        y: rand(H * 0.25, H * 0.72),
        w: 58 * U, h: 24 * U, r: 22 * U,
        dir: fromLeft ? 1 : -1,
        vx: (fromLeft ? 1 : -1) * rand(6.2, 8.0) * U,
        warn: 52, phase: 0, minD: Infinity, paid: false
      });
    } else if (z === 2) {
      // Abuja Suya Strip: Spinning Suya Skewer
      const len = rand(72, 105) * U;
      obstacles.push({
        type: 'skewer', x: rand(len * 0.6, W - len * 0.6), y: -len,
        len, r: 10 * U, vy: 0.9, rot: rand(0, 6.28),
        vrot: (Math.random() < 0.5 ? 1 : -1) * rand(0.025, 0.042),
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
    let kind = 'bite';
    if (roll > 0.965 && nitroTimer === 0) kind = 'nitro';
    else if (roll > 0.94 && power === 0) kind = 'pepper';
    else if (roll > 0.915 && emuTimer === 0) kind = 'emu';
    else if (roll > 0.89 && shieldHits === 0) kind = 'shield';
    else if (roll > 0.865 && magnetTimer === 0) kind = 'magnet';
    else if (roll > 0.84 && jollofTimer === 0) kind = 'jollof';
    else if (roll > 0.72) kind = 'cowrie';
    if (kind === 'bite' && Math.random() < 0.55) {
      // a short line of bites, like a trail to follow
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
      if (dyingT <= 0) gameOver();
      return;
    }
    if (mode !== 'play') return;

    timeAlive++;

    // keyboard
    const k = 7.5 * U;
    let kx = 0, ky = 0;
    if (keys.arrowleft || keys.a) kx -= k;
    if (keys.arrowright || keys.d) kx += k;
    if (keys.arrowup || keys.w) ky -= k;
    if (keys.arrowdown || keys.s) ky += k;
    if (kx || ky) { player.x += kx; player.y += ky; player.vx = kx; clampPlayer(); }

    // tilt follows sideways motion
    player.tilt += (Math.max(-0.6, Math.min(0.6, player.vx * 0.05)) - player.tilt) * 0.25;
    player.vx *= 0.6;

    // progression
    const speedMult = nitroTimer > 0 ? 2.75 : emuTimer > 0 ? 0.5 : 1;
    distance += (speed / sy);
    speed = baseSpeed() * speedMult;
    score += combo * (jollofTimer > 0 ? 2 : 1);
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

    if (inSecret) {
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
        tone(440, 'sine', 0.3, 0.08, -180);
        floatText(player.x, player.y - 30 * U, 'Pulled back!', '#ff4d8d');
      }
    } else {
      const z = Math.floor(distance / ZONE_LENGTH) % ZONES.length;
      if (z !== zoneIdx) {
        prevZone = zoneIdx; zoneIdx = z; zoneFade = 0;
        banner(ZONES[z].name, 'Zone ' + (Math.floor(distance / ZONE_LENGTH) + 1));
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

    // spawning (rate climbs with distance)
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
    if (--pickupT <= 0) { spawnPickup(); pickupT = Math.round(rand(30, 60)); }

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
    comboTimer = 200;
    const pts = 50 * combo;
    score += pts;
    const word = combo >= 4 ? `Odogwu! x${combo}` : combo > 2 ? `${CALLOUTS[combo % CALLOUTS.length]} x${combo}` : 'Sharp!';
    floatText(player.x, player.y - 34 * U, word, '#7ef0d0');
    tone(620 + combo * 45, 'sine', 0.09, 0.05);
    buzz(8);
  }

  function updateObstacles(sy) {
    const p = player;
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];

      if (o.type === 'streak') {
        if (o.warn > 0) { o.warn--; o.phase += 0.2; continue; } // warning flash at the top first
        o.y += speed * o.vy;
        o.phase += 0.3;
        const dy = Math.abs(p.y - o.y);
        const gl = o.x - o.gap / 2, gr = o.x + o.gap / 2;
        const inGap = p.x - p.r * 0.6 > gl && p.x + p.r * 0.6 < gr;
        if (dy < o.h / 2 + p.r * 0.6) {
          if (!inGap) {
            return hitHazard(o, i, 'streak') ? undefined : undefined;
          }
          o.minD = Math.min(o.minD, p.x - p.r - gl, gr - (p.x + p.r));
        }
        if (!o.paid && o.y > p.y + p.r) {
          o.paid = true;
          if (o.minD < 22 * U) payNearMiss(o);
        }
        if (o.y > H + 40) obstacles.splice(i, 1);
        continue;
      }

      if (o.type === 'danfo') {
        if (o.warn > 0) { o.warn--; o.phase += 0.35; continue; }
        o.x += o.vx;
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (d < o.r + p.r * 0.72) {
          hitHazard(o, i, 'danfo');
          if (mode !== 'play') return;
          continue;
        }
        o.minD = Math.min(o.minD, d - o.r - p.r * 0.72);
        if (!o.paid && ((o.dir > 0 && o.x > p.x + o.w) || (o.dir < 0 && o.x < p.x - o.w))) {
          o.paid = true;
          if (o.minD < 26 * U && o.minD > 0) payNearMiss(o);
        }
        if (o.x < -80 * U || o.x > W + 80 * U) obstacles.splice(i, 1);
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
        if (d < o.r + p.r * 0.68) {
          hitHazard(o, i, 'skewer');
          if (mode !== 'play') return;
          continue;
        }
        o.minD = Math.min(o.minD, d - o.r - p.r * 0.68);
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
          tone(320, 'sine', 0.35, 0.09, 540);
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
      if (d < hitR + p.r * 0.72) {
        hitHazard(o, i, o.type);
        if (mode !== 'play') return;
        continue;
      }
      o.minD = Math.min(o.minD, d - hitR - p.r * 0.72);
      if (!o.paid && o.y - (o.r) > p.y) {
        o.paid = true;
        if (o.minD < 24 * U && o.minD > 0) payNearMiss(o);
      }
      if (o.y > H + o.r * 3) obstacles.splice(i, 1);
    }
  }

  function hitHazard(o, i, cause) {
    if (nitroTimer > 0) {
      smash(o, i, o.x, o.y, 150, '#00d4ff');
      return true;
    }
    if (power > 0 && o.type !== 'vortex') {
      smash(o, i, o.x, o.y, 120, '#ff7a1a');
      return true;
    }
    if (invulnTimer > 0) return true;
    if (shieldHits > 0) {
      shieldHits--;
      invulnTimer = 75;
      shake = reducedMotion ? 0 : 8 * U;
      flash = 0.55;
      burst(player.x, player.y, '#2ec4b6', 24, 5.5);
      floatText(player.x, player.y - 26 * U, 'Shield saved you!', '#9bf6ec');
      tone(280, 'triangle', 0.22, 0.08, 180);
      buzz([25, 20, 25]);
      if (o.type !== 'streak') obstacles.splice(i, 1);
      return true;
    }
    die(cause);
    return false;
  }

  function smash(o, i, x, y, pts = 120, col = '#ff7a1a') {
    burst(x, y, col, 18, 5);
    burst(x, y, '#2a1408', 10, 3);
    floatText(x, y, '+' + pts, col);
    score += pts;
    tone(200, 'sawtooth', 0.12, 0.06, -100);
    buzz(15);
    shake = Math.max(shake, 5 * U);
    obstacles.splice(i, 1);
  }

  function updatePickups() {
    const p = player;
    const magnetR = magnetTimer > 0 ? Math.max(W, H) : power > 0 ? 120 * U : 0;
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
          score += 10 * combo * (jollofTimer > 0 ? 2 : 1);
          burst(c.x, c.y, '#ffc23d', 6, 2.5);
          tone(700 + (timeAlive % 5) * 60, 'triangle', 0.06, 0.04);
        } else if (c.kind === 'cowrie') {
          runCowries++; save.cowries++;
          score += 100 * (jollofTimer > 0 ? 2 : 1);
          burst(c.x, c.y, '#fff4e0', 12, 3.5);
          floatText(c.x, c.y - 10, '+1 cowrie', '#fff4e0');
          tone(988, 'sine', 0.08, 0.06); setTimeout(() => tone(1319, 'sine', 0.12, 0.05), 70);
          buzz(12);
        } else if (c.kind === 'pepper') {
          power = pepperMax();
          burst(c.x, c.y, '#e5383b', 18, 4.5);
          floatText(c.x, c.y - 10, 'Pepper power!', '#ff6b5c');
          sizzle(0.35, 0.08);
          tone(330, 'square', 0.25, 0.05, 330);
          buzz([10, 40, 10]);
          flash = 0.5;
        } else if (c.kind === 'emu') {
          emuTimer = 360;
          drunkPopup = { text: 'PALM WINE CHILL!', sub: '50% Slow-Mo', life: 1.0 };
          burst(c.x, c.y, '#fff9eb', 16, 4);
          tone(260, 'sine', 0.3, 0.07, -60);
          buzz(15);
        } else if (c.kind === 'shield') {
          shieldHits = 1;
          burst(c.x, c.y, '#2ec4b6', 16, 4);
          floatText(c.x, c.y - 10, 'Enamel Shield!', '#9bf6ec');
          tone(580, 'triangle', 0.2, 0.07, 180);
          buzz(15);
        } else if (c.kind === 'magnet') {
          magnetTimer = 480;
          burst(c.x, c.y, '#ffe599', 16, 4);
          floatText(c.x, c.y - 10, 'Garri Magnet!', '#ffe599');
          tone(660, 'sine', 0.22, 0.07, 240);
          buzz(15);
        } else if (c.kind === 'jollof') {
          jollofTimer = 480;
          comboTimer = Math.max(comboTimer, 200);
          burst(c.x, c.y, '#ff6a1a', 18, 4.5);
          floatText(c.x, c.y - 10, 'Party Jollof 2x!', '#ff9f43');
          tone(520, 'triangle', 0.25, 0.08, 320);
          buzz([15, 25, 15]);
        } else if (c.kind === 'nitro') {
          nitroTimer = 270;
          burst(c.x, c.y, '#00d4ff', 24, 5.5);
          floatText(c.x, c.y - 10, 'OKADA NITRO!', '#80f5ff');
          tone(400, 'sawtooth', 0.3, 0.08, 600);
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

  function die(cause) {
    deathCause = cause;
    mode = 'dying';
    dyingT = 50;
    drag = null;
    shake = reducedMotion ? 0 : 14 * U;
    flash = 0.8;
    burst(player.x, player.y, '#ffc23d', 26, 6);
    burst(player.x, player.y, '#3a1808', 18, 4);
    sizzle(0.7, 0.14);
    tone(180, 'sawtooth', 0.4, 0.09, -120);
    buzz([40, 30, 80]);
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

    const inRun = mode === 'play' || mode === 'dying' || mode === 'paused' || mode === 'over';
    if (inRun) {
      for (const c of pickups) {
        const bob = Math.sin(c.ph) * 3 * U;
        blit(sprites[c.kind], c.x, c.y + bob, c.kind === 'bite' ? c.ph * 0.5 : Math.sin(c.ph) * 0.2);
      }
      for (const o of obstacles) drawObstacle(o);
      if (mode !== 'dying' && mode !== 'over') drawPlayer();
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
      body.addColorStop(0, '#4a2a16');
      body.addColorStop(1, '#140a05');
      ctx.fillStyle = body;
      ctx.fill();
      // glowing cracks
      ctx.strokeStyle = '#ff7a1a';
      ctx.lineWidth = Math.max(1.2, o.r * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-o.r * 0.5, -o.r * 0.1); ctx.lineTo(-o.r * 0.1, o.r * 0.05); ctx.lineTo(o.r * 0.25, -o.r * 0.3);
      ctx.moveTo(-o.r * 0.1, o.r * 0.05); ctx.lineTo(o.r * 0.05, o.r * 0.5);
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
      if (o.warn > 0) {
        const a = 0.35 + Math.abs(Math.sin(o.phase)) * 0.6;
        const ex = o.dir > 0 ? 14 * U : W - 14 * U;
        ctx.fillStyle = `rgba(255,194,61,${a})`;
        ctx.beginPath(); ctx.arc(ex, o.y - 8 * U, 6 * U, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex, o.y + 8 * U, 6 * U, 0, Math.PI * 2); ctx.fill();
        return;
      }
      ctx.save();
      ctx.translate(o.x, o.y);
      // Yellow Danfo body + black stripe + twin headlights
      ctx.fillStyle = '#ffc23d';
      roundRect(ctx, -o.w / 2, -o.h / 2, o.w, o.h, 6 * U);
      ctx.fill();
      ctx.fillStyle = '#1a1108';
      ctx.fillRect(-o.w / 2, -3 * U, o.w, 6 * U);
      ctx.fillStyle = '#fff9d6';
      const hx = o.dir > 0 ? o.w / 2 : -o.w / 2;
      ctx.beginPath(); ctx.arc(hx, -6 * U, 3.5 * U, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx, 6 * U, 3.5 * U, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (o.type === 'skewer') {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      ctx.strokeStyle = '#d9e2ec';
      ctx.lineWidth = 3 * U;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-o.len * 0.55, 0); ctx.lineTo(o.len * 0.55, 0); ctx.stroke();
      for (let k = -2; k <= 2; k++) {
        ctx.fillStyle = k % 2 === 0 ? '#7a2510' : '#e5383b';
        ctx.beginPath(); ctx.arc(k * o.len * 0.18, 0, 7.5 * U, 0, Math.PI * 2); ctx.fill();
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
        ctx.fillStyle = p % 2 === 0 ? '#d7263d' : '#ff5964';
        ctx.beginPath();
        ctx.ellipse(0, -o.r * 0.52, o.r * 0.36, o.r * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffc23d';
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (o.type === 'wormhole') {
      // Pink & Burgundy Wormhole
      ctx.save();
      ctx.translate(o.x, o.y);
      const wg = ctx.createRadialGradient(0, 0, o.r * 0.25, 0, 0, o.r * 2.1);
      wg.addColorStop(0, '#1c030c');
      wg.addColorStop(0.45, 'rgba(107,15,43,0.9)');
      wg.addColorStop(0.75, 'rgba(255,77,141,0.55)');
      wg.addColorStop(1, 'rgba(255,77,141,0)');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.arc(0, 0, o.r * 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(o.rot);
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 4; arm++) {
        ctx.strokeStyle = arm % 2 ? '#ff4d8d' : '#a81847';
        ctx.lineWidth = 3.2 * U;
        ctx.beginPath();
        for (let t = 0; t < 1; t += 0.06) {
          const a = arm * (Math.PI / 2) + t * 4.5;
          const r = o.r * 0.35 + t * o.r * 1.15;
          const x = Math.cos(a) * r, y = Math.sin(a) * r;
          t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#140208';
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff9ec2';
      ctx.lineWidth = 2 * U;
      ctx.stroke();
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
    if (shieldHits > 0) {
      ctx.strokeStyle = 'rgba(46,196,182,0.85)';
      ctx.fillStyle = 'rgba(46,196,182,0.12)';
      ctx.lineWidth = 2.5 * U;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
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
    blit(sprites['dodo_' + skin.id], p.x, p.y, p.tilt);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------
  const hud = document.getElementById('hud');
  const elScore = document.getElementById('score');
  const elCombo = document.getElementById('combo');
  const elCow = document.getElementById('cowries');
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
    if (shieldHits > 0) tags.push('Shield');
    if (emuTimer > 0) tags.push('Slow-Mo');
    if (magnetTimer > 0) tags.push('Magnet');
    setText(elCombo, 'c', tags.join(' · '));
    setText(elCow, 'w', String(save.cowries));
    const on = power > 0 || nitroTimer > 0;
    if (last.p !== on) { last.p = on; powerBar.classList.toggle('hidden', !on); }
    if (on) {
      powerFill.style.background = nitroTimer > 0 ? '#00d4ff' : 'var(--red)';
      powerFill.style.width = ((nitroTimer > 0 ? nitroTimer / 270 : power / pepperMax()) * 100) + '%';
    }
  }

  // ---------------------------------------------------------------------------
  // Loop: fixed timestep
  // ---------------------------------------------------------------------------
  const STEP = 1000 / 60;
  let acc = 0, lastT = performance.now();
  function frame(now) {
    let dt = now - lastT;
    lastT = now;
    if (dt > 250) dt = 250; // tab was asleep
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) { step(); acc -= STEP; n++; }
    if (n === 6) acc = 0;
    draw();
    updateHud();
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
    over: document.getElementById('overScreen')
  };
  function show(name) {
    for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== name);
    if (name) {
      const btn = screens[name].querySelector('.btn-primary');
      if (btn && matchMedia('(pointer: fine)').matches) btn.focus({ preventScroll: true });
    }
  }

  function currentSkin() { return SKINS.find((s) => s.id === save.skin) || SKINS[0]; }

  function toTitle() {
    mode = 'title';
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
      document.getElementById('soundToggle').checked = save.sound;
      document.getElementById('hapticsToggle').checked = save.haptics;
      show('pause');
    } else if (mode === 'paused') {
      mode = 'play';
      show(null);
      lastT = performance.now();
    }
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
    document.getElementById('overCowries').textContent = '+' + runCowries;
    document.getElementById('newBest').classList.toggle('hidden', !(isBest && save.runs > 1));
    hud.classList.add('hidden');
    powerBar.classList.add('hidden');
    show('over');
    submitScore(score);
  }

  // Leaderboard & Username
  const usernameInput = document.getElementById('usernameInput');
  usernameInput.value = save.username || '';
  usernameInput.addEventListener('input', () => {
    save.username = usernameInput.value.trim().slice(0, 16);
    persist();
  });

  function mergeLocalScore(entries) {
    if (!save.username || save.best <= 0) return entries;
    const list = entries.slice();
    const idx = list.findIndex((e) => e.username.toLowerCase() === save.username.toLowerCase());
    if (idx >= 0) {
      if (save.best > list[idx].score) list[idx] = { username: save.username, score: save.best, skin: save.skin };
    } else {
      list.push({ username: save.username, score: save.best, skin: save.skin });
    }
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, 25);
  }

  async function submitScore(runScore) {
    const name = (save.username || '').trim();
    if (!name || runScore <= 0) return;
    try {
      const res = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: name, score: runScore, skin: save.skin })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.entries)) {
          localStorage.setItem(BOARD_CACHE_KEY, JSON.stringify(data.entries));
        }
      }
    } catch {}
  }

  function renderBoard(entries, note) {
    const list = document.getElementById('boardList');
    document.getElementById('boardNote').textContent = note;
    list.innerHTML = '';
    if (!entries.length) {
      list.innerHTML = '<div class="board-empty">No scores yet. Set your name and start a run!</div>';
      return;
    }
    entries.forEach((entry, i) => {
      const row = document.createElement('div');
      const isMe = save.username && entry.username.toLowerCase() === save.username.toLowerCase();
      row.className = 'board-row' + (isMe ? ' me' : '');
      const cnv = document.createElement('canvas');
      cnv.width = cnv.height = 64;
      const skin = SKINS.find((s) => s.id === entry.skin) || SKINS[0];
      paintPreview(cnv, 'dodo', skin);
      const rank = document.createElement('div');
      rank.className = 'board-rank';
      rank.textContent = String(i + 1);
      const nameEl = document.createElement('div');
      nameEl.className = 'board-name';
      nameEl.textContent = entry.username;
      const scoreEl = document.createElement('div');
      scoreEl.className = 'board-score';
      scoreEl.textContent = Number(entry.score || 0).toLocaleString();
      row.append(rank, cnv, nameEl, scoreEl);
      list.appendChild(row);
    });
  }

  async function openBoard() {
    mode = 'title';
    hud.classList.add('hidden');
    const cached = JSON.parse(localStorage.getItem(BOARD_CACHE_KEY) || '[]');
    renderBoard(mergeLocalScore(cached), 'Loading leaderboard...');
    show('board');
    try {
      const res = await fetch('/api/leaderboard');
      if (res.ok) {
        const data = await res.json();
        const merged = mergeLocalScore(data.entries || []);
        localStorage.setItem(BOARD_CACHE_KEY, JSON.stringify(merged));
        renderBoard(merged, data.shared
          ? 'Global leaderboard — top fried plantain flyers.'
          : 'Live demo leaderboard (cached locally on this device).');
        return;
      }
    } catch {}
    renderBoard(mergeLocalScore(cached), 'Offline — showing cached leaderboard.');
  }

  // Kitchen
  const upgradeBox = document.getElementById('upgradeBox');
  const skinGrid = document.getElementById('skinGrid');
  function renderKitchen() {
    document.getElementById('kitchenCowries').textContent = save.cowries;
    const lvl = save.pepperLvl || 0;
    const maxed = lvl >= PEPPER_COSTS.length;
    const nextCost = maxed ? 0 : PEPPER_COSTS[lvl];
    const secs = Math.round(pepperMax() / 60);

    upgradeBox.innerHTML = '';
    const uCard = document.createElement('button');
    uCard.type = 'button';
    uCard.className = 'upgrade-card' + (maxed ? ' maxed' : save.cowries < nextCost ? ' cant-afford' : '');
    uCard.innerHTML = `
      <div>
        <div class="upgrade-title">Extra Ata Rodo (Lv ${lvl}/${PEPPER_COSTS.length})</div>
        <div class="upgrade-sub">Pepper power lasts ${secs}s${maxed ? ' (Maxed)' : ` -> ${secs + 2}s`}</div>
      </div>
      <div class="upgrade-cost">${maxed ? 'Maxed' : `${nextCost} cowries`}</div>
    `;
    uCard.addEventListener('click', () => {
      if (maxed) return;
      if (save.cowries >= nextCost) {
        save.cowries -= nextCost;
        save.pepperLvl = lvl + 1;
        persist();
        renderKitchen();
        tone(784, 'triangle', 0.1, 0.06); setTimeout(() => tone(1175, 'triangle', 0.15, 0.06), 90);
        buzz(20);
      } else {
        uCard.classList.remove('shake'); void uCard.offsetWidth; uCard.classList.add('shake');
        tone(160, 'sawtooth', 0.12, 0.05);
        buzz(30);
      }
    });
    upgradeBox.appendChild(uCard);

    skinGrid.innerHTML = '';
    for (const s of SKINS) {
      const owned = save.unlocked.includes(s.id);
      const equipped = save.skin === s.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'skin-card' + (equipped ? ' equipped' : '') + (owned ? '' : ' locked') + (!owned && save.cowries < s.cost ? ' cant-afford' : '');
      const cnv = document.createElement('canvas');
      cnv.width = cnv.height = 144;
      paintPreview(cnv, 'dodo', s);
      card.appendChild(cnv);
      card.insertAdjacentHTML('beforeend',
        `<div class="skin-name">${s.name}</div><div class="skin-desc">${s.desc}</div>` +
        `<div class="skin-status">${equipped ? 'Equipped' : owned ? 'Tap to equip' : `Unlock for ${s.cost} cowries`}</div>`);
      card.addEventListener('click', () => {
        if (owned) {
          save.skin = s.id;
          tone(620, 'sine', 0.08, 0.05);
        } else if (save.cowries >= s.cost) {
          save.cowries -= s.cost;
          save.unlocked.push(s.id);
          save.skin = s.id;
          tone(784, 'triangle', 0.1, 0.06); setTimeout(() => tone(1175, 'triangle', 0.15, 0.06), 90);
          buzz(20);
        } else {
          card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
          tone(160, 'sawtooth', 0.12, 0.05);
          buzz(30);
          return;
        }
        persist();
        renderKitchen();
      });
      skinGrid.appendChild(card);
    }
  }
  function openKitchen() { mode = 'title'; hud.classList.add('hidden'); renderKitchen(); show('kitchen'); }

  // Buttons
  const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
  on('startBtn', startRun);
  on('retryBtn', startRun);
  on('kitchenStartBtn', startRun);
  on('kitchenBtn', openKitchen);
  on('overKitchenBtn', openKitchen);
  on('kitchenBackBtn', toTitle);
  on('boardBtn', openBoard);
  on('overBoardBtn', openBoard);
  on('boardStartBtn', startRun);
  on('boardBackBtn', toTitle);
  on('pauseBtn', togglePause);
  on('resumeBtn', togglePause);
  on('quitBtn', toTitle);
  document.getElementById('soundToggle').addEventListener('change', (e) => { save.sound = e.target.checked; persist(); });
  document.getElementById('hapticsToggle').addEventListener('change', (e) => { save.haptics = e.target.checked; persist(); if (save.haptics) buzz(15); });

  // Auto-pause when the app goes to the background
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') togglePause(); });
  addEventListener('blur', () => { if (mode === 'play') togglePause(); });

  // Install prompt (Android / desktop Chrome) and iOS hint
  let deferredPrompt = null;
  const installBtn = document.getElementById('installBtn');
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.classList.remove('hidden');
  });
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => {});
    deferredPrompt = null;
    installBtn.classList.add('hidden');
  });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (isIOS && !standalone) document.getElementById('iosHint').hidden = false;
  if (matchMedia('(pointer: coarse)').matches) document.querySelector('.controls-hint').textContent = 'Drag anywhere on the screen to steer.';

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  // Boot
  addEventListener('resize', resize);
  resize();
  player = newPlayer();
  document.querySelectorAll('canvas[data-sprite="cowrie"]').forEach((c) => paintPreview(c, 'cowrie'));
  toTitle();
  // fonts load after first paint; redraw canvases that use them
  if (document.fonts) document.fonts.ready.then(() => paintPreview(document.getElementById('titleArt'), 'dodo', currentSkin()));
  requestAnimationFrame(frame);

  // debug hook for automated checks
  window.__dodo = { get mode() { return mode; }, get score() { return score; }, startRun, die };
})();
