// Lantern Tide — one quiet day of fishing from a wooden dock.
// Hold to charge the cast, release to throw. Wait for the bobber, strike on the bite,
// then reel in bursts: holding pulls the fish closer but raises line tension, and a
// fish that surges while the line is red will snap it. Sell the catch, buy better
// bait and gear, fill the logbook before the lanterns come on at dusk.
// ?seed=N fixes the day. ?shot=cover|cast|reel|log stages a scene for screenshots.
const W = 1280, H = 800, WATER = 470;
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam >>> 0 : (Math.random() * 4294967296) >>> 0;
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; }
const rr = (a, b) => a + rnd() * (b - a);
const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const SPECIES = [
  { name: 'Puddle Minnow', kg: [0.05, 0.3], price: 4, rar: 0, col: '#9fc6d8', belly: '#e8f4f8', zone: 0 },
  { name: 'Reed Perch', kg: [0.2, 0.9], price: 9, rar: 0, col: '#7fae6a', belly: '#e6efc8', zone: 0 },
  { name: 'Dock Bream', kg: [0.4, 1.6], price: 14, rar: 0, col: '#b8a05e', belly: '#f2e6c4', zone: 0 },
  { name: 'Silver Dace', kg: [0.15, 0.6], price: 16, rar: 1, col: '#c9d6e2', belly: '#ffffff', zone: 1 },
  { name: 'Amber Trout', kg: [0.5, 2.2], price: 30, rar: 1, col: '#c47b4a', belly: '#f6ddba', zone: 1 },
  { name: 'Moss Catfish', kg: [1.2, 4.5], price: 42, rar: 1, col: '#5e7263', belly: '#cfd8c2', zone: 1 },
  { name: 'Lantern Koi', kg: [0.8, 3.0], price: 85, rar: 2, col: '#e8873a', belly: '#ffe9c9', zone: 1 },
  { name: 'Glass Eel', kg: [0.3, 1.1], price: 95, rar: 2, col: '#8fd8d2', belly: '#eafffb', zone: 2 },
  { name: 'Storm Pike', kg: [1.8, 6.5], price: 130, rar: 2, col: '#4a6b8a', belly: '#d4e4f0', zone: 2 },
  { name: 'Moon Sturgeon', kg: [3, 11], price: 260, rar: 3, col: '#6a6f9e', belly: '#e2e4f6', zone: 2 },
  { name: 'Ember Arowana', kg: [1, 3.4], price: 420, rar: 3, col: '#c23b4e', belly: '#ffd9c9', zone: 2 },
  { name: 'The Old Lanternfish', kg: [6, 14], price: 900, rar: 4, col: '#e8b93a', belly: '#fff3c9', zone: 2 },
];
const RARITY = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const RARCOL = ['#b8c4cc', '#7fd08a', '#5ab0e8', '#c07fe8', '#ffc93a'];
const BAITS = [
  { name: 'Bread Crumb', cost: 0, luck: 0, desc: 'free, humble' },
  { name: 'Worm Tin', cost: 15, luck: 0.12, desc: 'better bites' },
  { name: 'Glow Shrimp', cost: 45, luck: 0.26, desc: 'rare fish notice' },
  { name: 'Moon Moth', cost: 110, luck: 0.42, desc: 'legends stir' },
];
const GEAR = [
  { name: 'Bamboo Rod', cost: 0, power: 1, safe: 0.72 },
  { name: 'Cedar Rod', cost: 60, power: 1.25, safe: 0.78 },
  { name: 'Lantern Rod', cost: 160, power: 1.55, safe: 0.85 },
];
const WEATHER = [
  { name: 'Clear', sky: ['#8ec9e8', '#dff2fa'], bite: 1, luck: 0 },
  { name: 'Breeze', sky: ['#7fb8d8', '#d2ecf6'], bite: 0.9, luck: 0.03 },
  { name: 'Drizzle', sky: ['#6a8aa8', '#bccfd8'], bite: 0.75, luck: 0.09 },
  { name: 'Golden Hour', sky: ['#e8a86a', '#fbe3b8'], bite: 0.85, luck: 0.06 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr); canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize); resize();

const S = {
  screen: 'title', phase: 'idle', t: 0, day: 1, clock: 0, dayLen: 240,
  coins: 20, caught: 0, earned: 0, best: null, log: {}, basket: [],
  bait: 0, baitOwned: [true, false, false, false], gear: 0,
  weather: WEATHER[0], power: 0, powerDir: 1, bobber: null, biteAt: 0, biteWindow: 0,
  fish: null, dist: 0, tension: 0, stamina: 0, surge: 0, surgeAt: 0,
  msg: '', msgT: 0, card: null, cardT: 0, ripples: [], splashes: [], birds: [],
  held: false, pressed: false, shopSel: 0, showLog: false, paused: false,
  rodBend: 0, castAnim: 0, totalScore: 0,
};
for (let i = 0; i < 5; i++) S.birds.push({ x: rr(0, W), y: rr(60, 200), v: rr(12, 30), ph: rr(0, 6) });

function say(m) { S.msg = m; S.msgT = 3.2; statusEl.textContent = m; }
function zoneOf(x) { return x < 640 ? 0 : x < 940 ? 1 : 2; }
function rollFish(zone) {
  const luck = BAITS[S.bait].luck + S.weather.luck + zone * 0.05;
  let pool = SPECIES.filter((s) => s.zone <= zone);
  let weights = pool.map((s) => Math.pow(0.42, s.rar) * (1 + luck * s.rar * 2.2) * (s.zone === zone ? 1.5 : 0.7));
  let sum = weights.reduce((a, b) => a + b, 0), roll = rnd() * sum, sp = pool[0];
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) { sp = pool[i]; break; } }
  const kg = rr(sp.kg[0], sp.kg[1]) * rr(0.85, 1.25);
  const value = Math.max(1, Math.round(sp.price * (0.5 + kg / sp.kg[1])));
  return { sp, kg, value, strength: 0.35 + sp.rar * 0.28 + kg * 0.05 };
}
function newDay() {
  S.clock = 0; S.weather = pick(WEATHER); S.phase = 'idle'; S.fish = null; S.bobber = null;
  say(`Day ${S.day} — ${S.weather.name}. Hold SPACE or mouse to cast.`);
}
function startGame() {
  S.screen = 'play'; S.day = 1; S.coins = 20; S.caught = 0; S.earned = 0;
  S.log = {}; S.basket = []; S.bait = 0; S.baitOwned = [true, false, false, false];
  S.gear = 0; S.best = null; S.totalScore = 0; newDay();
}
function cast() {
  const p = S.power;
  const x = 360 + p * 820 + rr(-14, 14);
  S.bobber = { x, y: WATER + 6, bob: rr(0, 6) };
  S.phase = 'wait'; S.castAnim = 1;
  const zone = zoneOf(x);
  S.biteAt = S.t + rr(1.6, 5.2) * S.weather.bite * (1 - BAITS[S.bait].luck * 0.4);
  S.ripples.push({ x, y: WATER + 8, r: 4, a: 0.8 });
  say(zone === 2 ? 'Deep water… something big lives out there.' : zone === 1 ? 'A good cast into the reeds.' : 'A short cast by the dock.');
}
function strike() {
  const zone = zoneOf(S.bobber.x);
  S.fish = rollFish(zone);
  S.dist = 26 + zone * 16 + rr(0, 10);
  S.stamina = 1; S.tension = 0.25; S.phase = 'reel';
  S.surgeAt = S.t + rr(1.2, 2.6); S.surge = 0;
  say('Hooked! Hold to reel — ease off when the line turns red.');
}
function landFish() {
  const f = S.fish;
  S.caught++; S.basket.push(f);
  S.log[f.sp.name] = (S.log[f.sp.name] || 0) + 1;
  if (!S.best || f.value > S.best.value) S.best = f;
  S.card = f; S.cardT = 3.4; S.phase = 'idle'; S.fish = null; S.bobber = null;
  for (let i = 0; i < 26; i++) S.splashes.push({ x: 330 + rr(-30, 30), y: WATER, vx: rr(-90, 90), vy: rr(-260, -60), life: rr(0.4, 0.9) });
  say(`${f.sp.name} — ${f.kg.toFixed(2)} kg, worth ${f.value} coins.`);
}
function loseFish(why) {
  S.phase = 'idle'; S.fish = null; S.bobber = null;
  say(why);
}
function sellBasket() {
  if (!S.basket.length) { say('Basket is empty — catch something first.'); return; }
  const sum = S.basket.reduce((a, f) => a + f.value, 0);
  S.coins += sum; S.earned += sum; S.basket = [];
  say(`Sold the day's catch for ${sum} coins.`);
}
function endDay() {
  sellBasketSilent();
  S.totalScore = S.earned + S.caught * 10 + Object.keys(S.log).length * 60 + (S.best ? S.best.value : 0);
  S.screen = 'over';
}
function sellBasketSilent() {
  const sum = S.basket.reduce((a, f) => a + f.value, 0);
  S.coins += sum; S.earned += sum; S.basket = [];
}

function update(dt) {
  S.t += dt;
  if (S.msgT > 0) S.msgT -= dt;
  if (S.cardT > 0) S.cardT -= dt;
  if (S.castAnim > 0) S.castAnim -= dt * 2.2;
  for (const b of S.birds) { b.x += b.v * dt; if (b.x > W + 40) { b.x = -40; b.y = rr(50, 210); } }
  S.ripples = S.ripples.filter((r) => (r.r += dt * 46, r.a -= dt * 0.55, r.a > 0));
  S.splashes = S.splashes.filter((p) => (p.x += p.vx * dt, p.y += p.vy * dt, p.vy += 620 * dt, p.life -= dt, p.life > 0));
  if (S.screen !== 'play' || S.paused || S.showLog) return;
  S.clock += dt;
  if (S.clock >= S.dayLen) { endDay(); return; }
  if (rnd() < dt * 0.5 && S.bobber) S.ripples.push({ x: S.bobber.x + rr(-8, 8), y: WATER + 8, r: 3, a: 0.5 });
  if (S.phase === 'charging') {
    S.power += S.powerDir * dt * 1.15;
    if (S.power > 1) { S.power = 1; S.powerDir = -1; }
    if (S.power < 0) { S.power = 0; S.powerDir = 1; }
    if (!S.held) cast();
  } else if (S.phase === 'wait') {
    if (S.t >= S.biteAt && S.biteWindow <= 0) {
      S.biteWindow = 0.85;
      S.ripples.push({ x: S.bobber.x, y: WATER + 8, r: 6, a: 1 });
      say('Bite! Click / SPACE now!');
    }
    if (S.biteWindow > 0) {
      S.biteWindow -= dt;
      if (S.biteWindow <= 0) { S.biteAt = S.t + rr(2, 5); say('It slipped away… wait for the next bite.'); }
    }
    if (S.pressed && S.biteWindow > 0) { S.biteWindow = 0; strike(); }
    else if (S.pressed) { S.phase = 'idle'; S.bobber = null; say('Reeled in empty. Cast again.'); }
  } else if (S.phase === 'reel') {
    const gear = GEAR[S.gear], f = S.fish;
    if (S.t >= S.surgeAt) { S.surge = rr(0.7, 1.4); S.surgeAt = S.t + rr(1.6, 3.2) / (0.6 + f.strength); }
    if (S.surge > 0) S.surge -= dt;
    const surging = S.surge > 0;
    if (S.held) {
      S.tension += dt * (0.55 + f.strength * 0.5 + (surging ? 0.55 : 0)) / gear.power;
      const pull = (S.tension < gear.safe ? 7.5 : 3.2) * gear.power;
      S.dist -= pull * dt; S.stamina -= dt * 0.055 * gear.power;
    } else {
      S.tension -= dt * 0.85;
      S.dist += dt * (surging ? 4.6 * f.strength : 1.1);
      S.stamina -= dt * 0.012;
    }
    S.tension = clamp(S.tension, 0, 1.15);
    S.rodBend = lerp(S.rodBend, S.tension, dt * 8);
    if (rnd() < dt * 6) S.ripples.push({ x: 340 + S.dist * 9, y: WATER + 10, r: 5, a: 0.7 });
    if (S.tension >= 1) loseFish('Snap! The line broke — ease off in the red.');
    else if (S.dist >= 78) loseFish('It shook the hook and vanished into the deep.');
    else if (S.dist <= 0 || S.stamina <= 0) landFish();
  } else {
    S.rodBend = lerp(S.rodBend, 0.08, dt * 5);
    if (S.pressed && S.phase === 'idle') { S.phase = 'charging'; S.power = 0; S.powerDir = 1; }
  }
  S.pressed = false;
}

function rr2(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, col, align = 'left', bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}
function drawFishShape(x, y, len, sp, flip = 1, wiggle = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1); ctx.rotate(Math.sin(wiggle) * 0.08);
  const h = len * 0.36;
  ctx.fillStyle = sp.col;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(-len * 0.1, -h, len * 0.32, -h * 0.55);
  ctx.quadraticCurveTo(len / 2, 0, len * 0.32, h * 0.55);
  ctx.quadraticCurveTo(-len * 0.1, h, -len / 2, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0); ctx.lineTo(-len * 0.78, -h * 0.8); ctx.lineTo(-len * 0.72, 0); ctx.lineTo(-len * 0.78, h * 0.8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = sp.belly;
  ctx.beginPath(); ctx.ellipse(len * 0.05, h * 0.32, len * 0.34, h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-len * 0.15 + i * len * 0.16, -h * 0.1, len * 0.05, h * 0.5, 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = sp.col;
  ctx.beginPath(); ctx.moveTo(-len * 0.05, -h * 0.72); ctx.lineTo(len * 0.12, -h * 1.25); ctx.lineTo(len * 0.22, -h * 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#10222e';
  ctx.beginPath(); ctx.arc(len * 0.34, -h * 0.14, Math.max(2, len * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,46,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(len * 0.44, h * 0.12, len * 0.07, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}
function drawScene() {
  const dayT = clamp(S.clock / S.dayLen, 0, 1);
  const dusk = clamp((dayT - 0.72) / 0.28, 0, 1);
  const sky = ctx.createLinearGradient(0, 0, 0, WATER);
  sky.addColorStop(0, S.weather.sky[0]); sky.addColorStop(1, S.weather.sky[1]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER);
  if (dusk > 0) { ctx.fillStyle = `rgba(232,110,60,${dusk * 0.34})`; ctx.fillRect(0, 0, W, WATER); }
  const sunX = lerp(180, 1090, dayT), sunY = 330 - Math.sin(dayT * Math.PI) * 230;
  ctx.fillStyle = 'rgba(255,236,170,0.55)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath(); ctx.arc(sunX, sunY, 36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + S.t * (4 + i)) % (W + 260)) - 130, cy = 66 + (i % 3) * 52;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 26]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,50,66,0.75)'; ctx.lineWidth = 2.4;
  for (const b of S.birds) {
    const f = Math.sin(S.t * 7 + b.ph) * 6;
    ctx.beginPath(); ctx.moveTo(b.x - 13, b.y + f); ctx.quadraticCurveTo(b.x, b.y - 5, b.x + 2, b.y);
    ctx.quadraticCurveTo(b.x + 8, b.y - 5, b.x + 18, b.y + f); ctx.stroke();
  }
  ctx.fillStyle = '#5d7d6a';
  ctx.beginPath(); ctx.moveTo(0, WATER);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, WATER - 58 - Math.sin(x * 0.008 + 2) * 42 - Math.sin(x * 0.021) * 16);
  ctx.lineTo(W, WATER); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#47634f';
  for (let i = 0; i < 26; i++) {
    const tx = (i * 173) % W, ty = WATER - 66 - Math.sin(tx * 0.008 + 2) * 42;
    ctx.beginPath(); ctx.moveTo(tx, ty - 44); ctx.lineTo(tx - 13, ty + 6); ctx.lineTo(tx + 13, ty + 6); ctx.closePath(); ctx.fill();
  }
  const wat = ctx.createLinearGradient(0, WATER, 0, H);
  wat.addColorStop(0, '#3d8fae'); wat.addColorStop(0.35, '#2a6d8c'); wat.addColorStop(1, '#123c55');
  ctx.fillStyle = wat; ctx.fillRect(0, WATER, W, H - WATER);
  if (dusk > 0) { ctx.fillStyle = `rgba(40,30,80,${dusk * 0.3})`; ctx.fillRect(0, WATER, W, H - WATER); }
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const y = WATER + 18 + i * 14, off = Math.sin(S.t * 1.4 + i * 1.7) * 26;
    ctx.beginPath();
    for (let x = 300; x < W; x += 90) ctx.moveTo(x + off + (i % 3) * 22, y), ctx.lineTo(x + off + 44 + (i % 3) * 22, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,237,176,0.35)';
  for (let i = 0; i < 12; i++) {
    const y = WATER + 14 + i * 24, wdt = 26 + i * 9 + Math.sin(S.t * 3 + i) * 12;
    ctx.fillRect(sunX - wdt / 2, y, wdt, 4);
  }
  for (const r of S.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${clamp(r.a, 0, 1)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (const p of S.splashes) {
    ctx.fillStyle = 'rgba(220,245,255,0.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (S.weather.name === 'Drizzle') {
    ctx.strokeStyle = 'rgba(220,238,248,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 149 + S.t * 260) % W, y = (i * 97 + S.t * 520) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
  drawDock(dusk);
}
function drawDock(dusk) {
  ctx.fillStyle = '#6b4a2f';
  for (let i = 0; i < 7; i++) ctx.fillRect(0, WATER + 42 + i * 3, 330, 2);
  ctx.fillStyle = '#8a6238'; ctx.fillRect(0, WATER + 34, 336, 16);
  ctx.fillStyle = '#75522e';
  for (let x = 8; x < 336; x += 46) ctx.fillRect(x, WATER + 34, 4, 16);
  ctx.fillStyle = '#5d4023';
  ctx.fillRect(36, WATER + 50, 16, 120); ctx.fillRect(268, WATER + 50, 16, 120);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(52, WATER - 2, 54, 36);
  ctx.strokeStyle = '#5d4023'; ctx.lineWidth = 3; ctx.strokeRect(52, WATER - 2, 54, 36);
  text('FISH', 79, WATER + 16, 15, '#f2dfba', 'center', true);
  if (S.basket.length) drawFishShape(79, WATER - 8, 62, S.basket[S.basket.length - 1].sp, 1, S.t * 4);
  const lx = 292, ly = WATER - 96;
  ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(lx, WATER + 36); ctx.lineTo(lx, ly); ctx.lineTo(lx + 34, ly); ctx.stroke();
  const glow = 0.25 + dusk * 0.75;
  ctx.fillStyle = `rgba(255,196,80,${glow * 0.35})`;
  ctx.beginPath(); ctx.arc(lx + 34, ly + 20, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a18'; ctx.fillRect(lx + 24, ly + 4, 20, 30);
  ctx.fillStyle = `rgba(255,214,110,${0.45 + glow * 0.55})`; ctx.fillRect(lx + 27, ly + 8, 14, 22);
  const ax = 238, ay = WATER + 34;
  ctx.strokeStyle = '#2e4250'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax - 14, ay); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax + 20, ay); ctx.stroke();
  ctx.fillStyle = '#c65b3a'; rr2(ax - 17, ay - 104, 36, 56, 10); ctx.fill();
  ctx.fillStyle = '#f0c297'; ctx.beginPath(); ctx.arc(ax + 1, ay - 122, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(ax + 1, ay - 134, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ax + 1, ay - 136, 16, Math.PI, 0); ctx.fill();
  const bend = S.rodBend, charge = S.phase === 'charging' ? S.power : 0;
  const tipX = ax + 196 - bend * 56 - charge * 70, tipY = ay - 238 + bend * 92 + charge * 46;
  ctx.strokeStyle = '#2e4250'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(ax + 8, ay - 88); ctx.lineTo(ax + 52, ay - 104); ctx.stroke();
  ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(ax + 34, ay - 92);
  ctx.quadraticCurveTo(ax + 140, ay - 196 + bend * 40, tipX, tipY); ctx.stroke();
  let endX = tipX, endY = tipY + 26 + Math.sin(S.t * 2) * 4;
  if (S.bobber && S.phase !== 'reel') { endX = S.bobber.x; endY = S.bobber.y + Math.sin(S.t * 2.4 + S.bobber.bob) * 3 - (S.biteWindow > 0 ? 9 : 0); }
  if (S.phase === 'reel' && S.fish) { endX = 340 + S.dist * 9; endY = WATER + 26 + Math.sin(S.t * 6) * 8; }
  ctx.strokeStyle = S.tension > GEAR[S.gear].safe && S.phase === 'reel' ? 'rgba(255,90,70,0.95)' : 'rgba(240,248,252,0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + endX) / 2, Math.max(tipY, endY) + (S.phase === 'reel' ? 6 : 42), endX, endY);
  ctx.stroke();
  if (S.bobber && S.phase !== 'reel') {
    ctx.fillStyle = '#e84a3a'; ctx.beginPath(); ctx.arc(endX, endY - 4, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(endX, endY - 4, 8, 0, Math.PI); ctx.fill();
    if (S.biteWindow > 0) text('!', endX, endY - 44, 44, '#ffd93a', 'center', true);
  }
  if (S.phase === 'reel' && S.fish) {
    const len = 70 + S.fish.kg * 13;
    drawFishShape(endX, endY + 16, len, S.fish.sp, -1, S.t * 9);
    if (S.surge > 0) text('SURGE!', endX, endY - 52, 26, '#ff7a5c', 'center', true);
  }
}

function panel(x, y, w, h, a = 0.82) {
  ctx.fillStyle = `rgba(10,32,46,${a})`; rr2(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.55)'; ctx.lineWidth = 2; rr2(x, y, w, h, 14); ctx.stroke();
}
function bar(x, y, w, h, frac, col, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr2(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = col; rr2(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fill();
  if (label) text(label, x + 10, y + h / 2 + 1, 15, '#ffffff', 'left', true);
}
function drawHUD() {
  panel(18, 16, 470, 96);
  const mins = Math.max(0, S.dayLen - S.clock);
  const hh = 6 + Math.floor((S.clock / S.dayLen) * 13), mm = Math.floor(((S.clock / S.dayLen) * 13 % 1) * 60);
  text(`Day ${S.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${S.weather.name}`, 38, 42, 24, '#ffe9bb', 'left', true);
  text(`Coins ${S.coins}   Caught ${S.caught}   Basket ${S.basket.length} (${S.basket.reduce((a, f) => a + f.value, 0)}c)`, 38, 74, 20, '#dff2fa');
  bar(38, 90, 420, 10, S.clock / S.dayLen, '#ffc93a');
  panel(906, 16, 356, 96);
  text(`Bait: ${BAITS[S.bait].name}  [1-4]`, 926, 42, 20, '#ffe9bb', 'left', true);
  text(`${GEAR[S.gear].name}   Log ${Object.keys(S.log).length}/${SPECIES.length} species [L]`, 926, 74, 19, '#dff2fa');
  text('S sell · B buy bait/gear · P pause', 926, 98, 16, '#a8c8d8');
  if (S.phase === 'charging') {
    panel(440, 636, 400, 74);
    text('CAST POWER — release to throw', 640, 658, 19, '#ffe9bb', 'center', true);
    const g = ctx.createLinearGradient(470, 0, 810, 0);
    g.addColorStop(0, '#7fd08a'); g.addColorStop(0.62, '#ffd93a'); g.addColorStop(1, '#ff7a5c');
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr2(470, 676, 340, 18, 9); ctx.fill();
    ctx.fillStyle = g; rr2(470, 676, Math.max(18, 340 * S.power), 18, 9); ctx.fill();
    text('dock · reeds · deep', 640, 716, 15, '#a8c8d8', 'center');
  }
  if (S.phase === 'reel' && S.fish) {
    panel(390, 618, 500, 110);
    const safe = GEAR[S.gear].safe;
    text(S.held ? 'REELING — watch the line!' : 'Hold SPACE / mouse to reel', 640, 642, 20, '#ffe9bb', 'center', true);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr2(430, 660, 420, 20, 10); ctx.fill();
    ctx.fillStyle = '#7fd08a'; rr2(430, 660, 420 * safe, 20, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,90,70,0.75)'; ctx.fillRect(430 + 420 * safe, 660, 420 * (1 - safe), 20);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(430 + 420 * clamp(S.tension, 0, 1) - 3, 654, 6, 32);
    text('tension', 430, 698, 15, '#a8c8d8');
    bar(540, 690, 310, 14, 1 - S.dist / 78, '#5ab0e8', 'fish');
  }
  if (S.msgT > 0 && S.msg) {
    ctx.font = '600 23px Georgia, serif';
    const w = ctx.measureText(S.msg).width + 48;
    panel(640 - w / 2, 128, w, 46, 0.78);
    text(S.msg, 640, 152, 23, '#ffffff', 'center');
  }
  if (S.card && S.cardT > 0) {
    const f = S.card;
    panel(856, 470, 392, 196, 0.92);
    text('CAUGHT!', 1052, 502, 26, '#ffd93a', 'center', true);
    drawFishShape(1052, 552, 150, f.sp, 1, S.t * 5);
    text(f.sp.name, 1052, 606, 27, '#ffffff', 'center', true);
    text(`${RARITY[f.sp.rar]} · ${f.kg.toFixed(2)} kg · ${f.value} coins`, 1052, 638, 20, RARCOL[f.sp.rar], 'center', true);
  }
  if (S.phase === 'idle' && !S.card) text('Hold SPACE or mouse to charge your cast', 640, 742, 22, 'rgba(255,255,255,0.92)', 'center', true);
  if (S.phase === 'wait' && S.biteWindow <= 0) text('Waiting… click to reel in empty', 640, 742, 20, 'rgba(255,255,255,0.85)', 'center');
}
function drawLog() {
  panel(290, 92, 700, 616, 0.95);
  text('Lantern Tide Logbook', 640, 140, 38, '#ffe9bb', 'center', true);
  text(`Caught ${S.caught} fish · earned ${S.earned} coins · best: ${S.best ? S.best.sp.name + ' (' + S.best.value + 'c)' : '—'}`, 640, 182, 20, '#dff2fa', 'center');
  SPECIES.forEach((sp, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 336 + col * 340, y = 238 + row * 72;
    const n = S.log[sp.name] || 0;
    ctx.fillStyle = n ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    rr2(x - 14, y - 30, 322, 60, 10); ctx.fill();
    if (n) drawFishShape(x + 52, y, 92, sp, 1, i);
    else text('? ? ?', x + 52, y, 24, '#5a7484', 'center', true);
    text(n ? sp.name : 'Undiscovered', x + 112, y - 12, 19, n ? '#ffffff' : '#7a94a4', 'left', true);
    text(n ? `${RARITY[sp.rar]} × ${n}` : RARITY[sp.rar], x + 112, y + 14, 16, RARCOL[sp.rar]);
  });
  text('Press L or click to close', 640, 676, 18, '#a8c8d8', 'center');
}
function drawShop() {
  panel(330, 120, 620, 560, 0.96);
  text('Dockside Stall', 640, 168, 38, '#ffe9bb', 'center', true);
  text(`You have ${S.coins} coins — basket sells with S`, 640, 206, 20, '#dff2fa', 'center');
  const items = [
    ...BAITS.map((b, i) => ({ label: `Bait ${i + 1}: ${b.name}`, sub: b.desc, cost: S.baitOwned[i] ? 0 : b.cost, owned: S.baitOwned[i], act: () => { if (!S.baitOwned[i]) { if (S.coins < b.cost) return 'Not enough coins.'; S.coins -= b.cost; S.baitOwned[i] = true; } S.bait = i; return `Bait set: ${b.name}.`; } })),
    ...GEAR.slice(1).map((g, i) => ({ label: g.name, sub: 'stronger pull, wider safe zone', cost: g.cost, owned: S.gear >= i + 1, act: () => { if (S.gear >= i + 1) return 'Already yours.'; if (S.coins < g.cost) return 'Not enough coins.'; S.coins -= g.cost; S.gear = i + 1; return `${g.name} equipped!`; } })),
  ];
  S.shopItems = items;
  items.forEach((it, i) => {
    const y = 252 + i * 62;
    ctx.fillStyle = i === S.shopSel ? 'rgba(255,201,58,0.2)' : 'rgba(255,255,255,0.06)';
    rr2(380, y - 26, 520, 54, 10); ctx.fill();
    text(`${i === S.shopSel ? '› ' : ''}${it.label}`, 404, y - 8, 21, '#ffffff', 'left', true);
    text(it.sub, 404, y + 16, 16, '#a8c8d8');
    text(it.owned ? 'owned' : `${it.cost}c`, 876, y, 20, it.owned ? '#7fd08a' : '#ffd93a', 'right', true);
  });
  text('↑↓ choose · ENTER buy/use · B or ESC close', 640, 650, 18, '#a8c8d8', 'center');
}
function drawTitle() {
  panel(316, 128, 648, 470, 0.88);
  text('LANTERN TIDE', 640, 212, 72, '#ffe9bb', 'center', true);
  text('one quiet day of fishing', 640, 264, 26, '#bfe0ee', 'center');
  drawFishShape(640, 338, 230, SPECIES[6], 1, S.t * 3);
  const lines = [
    'Hold SPACE / mouse — charge the cast, release to throw',
    'Strike the moment the bobber dips and the ! appears',
    'Reel in bursts: keep tension out of the red, survive surges',
    'Farther casts reach rarer fish. Sell, upgrade, fill the logbook.',
    'Keys 1–4 bait · S sell · B stall · L logbook · P pause',
  ];
  lines.forEach((l, i) => text(l, 640, 416 + i * 34, 21, '#eaf6fb', 'center'));
  text('Click or press SPACE to start the day', 640, 624, 26, '#ffd93a', 'center', true);
}
function drawOver() {
  panel(316, 140, 648, 500, 0.94);
  text('The lanterns come on…', 640, 214, 44, '#ffe9bb', 'center', true);
  if (S.best) { drawFishShape(640, 300, 220, S.best.sp, 1, S.t * 3); text(`Best catch: ${S.best.sp.name} · ${S.best.kg.toFixed(2)} kg · ${S.best.value}c`, 640, 362, 24, '#ffffff', 'center', true); }
  const rows = [
    ['Fish caught', S.caught], ['Coins earned', S.earned],
    ['Species discovered', `${Object.keys(S.log).length} / ${SPECIES.length}`],
    ['Coins in pocket', S.coins], ['DAY SCORE', S.totalScore],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 440, 420 + i * 42, 23, '#bfe0ee');
    text(String(v), 840, 420 + i * 42, 23, i === 4 ? '#ffd93a' : '#ffffff', 'right', true);
  });
  text('Click or press SPACE to fish another day', 640, 656, 24, '#ffd93a', 'center', true);
}
function draw() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b2233'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  drawScene();
  if (S.screen === 'title') drawTitle();
  else if (S.screen === 'over') drawOver();
  else {
    drawHUD();
    if (S.showLog) drawLog();
    if (S.shop) drawShop();
    if (S.paused) { panel(490, 330, 300, 110, 0.92); text('Paused', 640, 372, 38, '#ffe9bb', 'center', true); text('P to resume', 640, 412, 20, '#dff2fa', 'center'); }
  }
}

function press() {
  S.held = true; S.pressed = true;
  if (S.screen === 'title' || S.screen === 'over') { startGame(); S.pressed = false; }
  else if (S.showLog) { S.showLog = false; S.pressed = false; }
  else if (S.shop) { S.pressed = false; }
}
function release() { S.held = false; }
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
addEventListener('pointerup', release);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    e.preventDefault();
    if (S.shop && k === 'enter') { say(S.shopItems[S.shopSel].act()); return; }
    press();
  } else if (k >= '1' && k <= '4') {
    const i = Number(k) - 1;
    if (S.baitOwned[i]) { S.bait = i; say(`Bait: ${BAITS[i].name}.`); }
    else say(`${BAITS[i].name} costs ${BAITS[i].cost}c — visit the stall (B).`);
  } else if (k === 's' && S.screen === 'play') sellBasket();
  else if (k === 'l' && S.screen === 'play') S.showLog = !S.showLog;
  else if (k === 'b' && S.screen === 'play') S.shop = !S.shop;
  else if (k === 'escape') { S.shop = false; S.showLog = false; }
  else if (k === 'p' && S.screen === 'play') S.paused = !S.paused;
  else if (k === 'arrowdown' && S.shop) S.shopSel = Math.min(5, S.shopSel + 1);
  else if (k === 'arrowup' && S.shop) S.shopSel = Math.max(0, S.shopSel - 1);
});
addEventListener('keyup', (e) => { if (e.key === ' ') release(); });

function stageShot(name) {
  startGame();
  S.clock = 90; S.coins = 148; S.caught = 7; S.earned = 212;
  S.bait = 2; S.baitOwned = [true, true, true, false]; S.gear = 1;
  S.log = { 'Puddle Minnow': 3, 'Reed Perch': 2, 'Amber Trout': 1, 'Lantern Koi': 1 };
  S.basket = [rollFish(1), rollFish(1)];
  if (name === 'cover' || name === 'cast') {
    S.phase = 'wait'; S.bobber = { x: 760, y: WATER + 6, bob: 1 }; S.biteWindow = 0.6;
    S.card = { sp: SPECIES[6], kg: 2.14, value: 74 }; S.cardT = 3;
    say('Bite! Click / SPACE now!');
  } else if (name === 'reel') {
    S.phase = 'reel'; S.fish = { sp: SPECIES[8], kg: 4.6, value: 118, strength: 1.15 };
    S.dist = 30; S.tension = 0.58; S.rodBend = 0.58; S.surge = 0.8; S.held = true;
    say('Hooked! Hold to reel — ease off when the line turns red.');
  } else if (name === 'log') {
    S.showLog = true;
    S.log = { 'Puddle Minnow': 5, 'Reed Perch': 4, 'Dock Bream': 2, 'Silver Dace': 2, 'Amber Trout': 3, 'Moss Catfish': 1, 'Lantern Koi': 2, 'Storm Pike': 1 };
    S.best = { sp: SPECIES[6], kg: 2.14, value: 74 };
  } else if (name === 'title') {
    S.screen = 'title';
  }
}
const shot = params.get('shot');
if (shot) {
  stageShot(shot);
  let painted = 0;
  const paint = () => { S.t += 0.016; draw(); if (++painted < 3) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
  };
  statusEl.textContent = 'Lantern Tide. Press Space or click to start fishing.';
  requestAnimationFrame(frame);
}
