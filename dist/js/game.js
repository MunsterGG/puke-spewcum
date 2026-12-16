/* Puke Spewcum - side scrolling belly brawler */

export const VIEW_H = 576;
export const GROUND_Y = 470;
const WORLD_W = 12000;
const GRAV = 2200;
const RUN = 300;
const JUMP_V = -800;
const BELLY_V = -1140; // about twice the normal jump height (295 px of lift)
const BELLY_DIVE_T = 0.16;
const BELLY_SPLAT_T = 0.09;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FOODS = {
  apple: { fill: 8, points: 10, name: "Apple" },
  banana: { fill: 7, points: 10, name: "Banana" },
  donut: { fill: 12, points: 20, name: "Donut" },
  sushi: { fill: 9, points: 20, name: "Sushi" },
  soda: { fill: 7, points: 15, name: "Soda" },
  icecream: { fill: 15, points: 30, name: "Ice Cream" },
  hotdog: { fill: 14, points: 25, name: "Hot Dog" },
  taco: { fill: 17, points: 30, name: "Taco" },
  cheeseburger: { fill: 24, points: 50, name: "Cheeseburger" },
  pizza: { fill: 28, points: 60, name: "Pizza" },
  cake: { fill: 26, points: 55, name: "Cake" },
};

const UPGRADES = {
  ironbelly: { name: "IRON BELLY", desc: "Max health up", color: "#ff6b8a", glyph: "\u2665" },
  spice: { name: "SPICY SAUCE", desc: "Puke hits harder", color: "#ff8b3d", glyph: "\u2736" },
  boots: { name: "BOUNCE BOOTS", desc: "Higher belly bounce", color: "#7ae0ff", glyph: "\u2191" },
  gut: { name: "BIG GUT", desc: "Bigger stomach", color: "#b6ff5c", glyph: "\u25cf" },
};

const ENEMY_TYPES = {
  influencer: {
    hp: 3, speed: 108, dmg: 10, h: 74, w: 30,
    skin: "#efb389", outfit: "#ff5fa2", pants: "#2b2f4a", label: "FITFLUENCER", score: 120,
  },
  bodybuilder: {
    hp: 5, speed: 70, dmg: 15, h: 84, w: 46,
    skin: "#c98a53", outfit: "#141a26", pants: "#2f6dd0", label: "BODYBUILDER", score: 220,
  },
  trainer: {
    hp: 4, speed: 138, dmg: 12, h: 78, w: 34,
    skin: "#f2cba3", outfit: "#35d07f", pants: "#1e2436", label: "HEAD TRAINER", score: 170,
  },
};

function makePlayer(x) {
  return {
    x, y: GROUND_Y, prevY: GROUND_Y, vx: 0, vy: 0,
    w: 46, h: 120,
    grounded: true, facing: 1, anim: 0,
    fill: 55, maxFill: 100,
    hp: 100, maxHp: 100,
    damage: 1, bouncePower: 1,
    invuln: 0, hurtTimer: 0, jumpBuffer: 0, jumping: false,
    airBounces: 0, bounceCd: 0,
    streaming: false, streamTimer: 0,
    squash: 0, bellyPop: 0, spitAnim: 0, eatAnim: 0,
    bellyState: null, bellyTimer: 0, bellyCd: 0, bellyAir: false, legPhase: 0,
    inPuddle: false, sludgeTick: 0, standPlat: null,
  };
}

function makeEnemy(kind, x, y, bounds) {
  const type = ENEMY_TYPES[kind];
  return {
    kind, x, y, prevY: y, w: type.w, h: type.h,
    vx: 0, vy: 0, grounded: true, dir: -1,
    hp: type.hp, maxHp: type.hp, speed: type.speed, dmg: type.dmg,
    stun: 0, hitFlash: 0, anim: Math.random() * 6, dead: false,
    bounds: bounds || null, style: type, score: type.score,
  };
}

function buildLevel() {
  const rng = mulberry32(0x5eed77);
  const platforms = [];
  const foods = [];
  const enemies = [];
  const upgrades = [];
  const hazards = [];
  const light = ["apple", "banana", "donut", "sushi", "soda", "icecream", "hotdog"];
  const heavy = ["cheeseburger", "pizza", "cake", "taco"];
  const upgradeKeys = ["ironbelly", "spice", "boots", "gut"];
  let upgradeIndex = 0;

  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const addFood = (x, y, kind) => foods.push({ x, y, kind, r: 15, bob: rng() * 6.28, eaten: false });
  const addUpgrade = (x, y) => {
    upgrades.push({ x, y, kind: upgradeKeys[upgradeIndex++ % upgradeKeys.length], bob: rng() * 6.28, taken: false });
  };
  const addPlat = (kind, x, y, w, h, extra) => {
    const pl = Object.assign({ x, y, w, h, kind }, extra || {});
    platforms.push(pl);
    return pl;
  };
  const addHazard = (type, x, w) => hazards.push({ type, x, w });

  // --- hand placed opening so the first seconds teach the moves ---
  addPlat("ledge", 380, GROUND_Y - 92, 150, 22);
  addFood(455, GROUND_Y - 118, "apple");
  addFood(480, GROUND_Y - 44, "soda");

  addPlat("thin", 760, GROUND_Y - 170, 140, 14);
  addFood(830, GROUND_Y - 196, "hotdog");

  // highest ledge of the opening: needs the belly jump (about 295 px of lift)
  addPlat("high", 1010, GROUND_Y - 258, 150, 22);
  addFood(1085, GROUND_Y - 284, "cheeseburger");
  addUpgrade(1250, GROUND_Y - 232);

  enemies.push(makeEnemy("influencer", 680, GROUND_Y, null));
  enemies.push(makeEnemy("bodybuilder", 1420, GROUND_Y, null));

  // first hazards, with a wide safe run up so they are easy to clear
  addHazard("pit", 1600, 120);
  addHazard("spikes", 1850, 70);

  // --- chunk builders ---
  // Low platforms sit 90-138 px up (normal jump peaks at about 145 px).
  // High platforms sit 170-268 px up: they need the belly jump (peak about 295 px)
  // or a normal-jump climb from a lower platform.
  function chunkLedges(cx) {
    addPlat("small", cx + 30, GROUND_Y - 96, 88, 20);
    addFood(cx + 74, GROUND_Y - 120, pick(light));
    addPlat("ledge", cx + 210, GROUND_Y - 128, 170, 22);
    addFood(cx + 295, GROUND_Y - 152, pick(light));
    addPlat("high", cx + 440, GROUND_Y - 238, 132, 22);
    addFood(cx + 506, GROUND_Y - 262, pick(heavy));
    addFood(cx + 390, GROUND_Y - 200, pick(heavy));
    addUpgrade(cx + 550, GROUND_Y - 272);
    addHazard("spikes", cx + 640, 74);
    enemies.push(makeEnemy(rng() < 0.5 ? "influencer" : "trainer", cx + 130, GROUND_Y, null));
    enemies.push(makeEnemy("influencer", cx + 295, GROUND_Y - 128, [cx + 228, cx + 362]));
    return 860;
  }

  function chunkLong(cx) {
    addPlat("long", cx + 20, GROUND_Y - 90, 330, 24);
    addFood(cx + 90, GROUND_Y - 114, pick(light));
    addFood(cx + 185, GROUND_Y - 114, pick(heavy));
    addFood(cx + 280, GROUND_Y - 114, pick(light));
    addUpgrade(cx + 312, GROUND_Y - 124);
    addPlat("thin", cx + 400, GROUND_Y - 176, 110, 14);
    addFood(cx + 455, GROUND_Y - 200, "cake");
    addPlat("high", cx + 560, GROUND_Y - 262, 140, 22);
    addFood(cx + 630, GROUND_Y - 286, "pizza");
    addHazard("puddle", cx + 760, 150);
    enemies.push(makeEnemy("influencer", cx + 140, GROUND_Y - 90, [cx + 38, cx + 332]));
    return 980;
  }

  function chunkMover(cx) {
    addHazard("pit", cx + 60, 132);
    addPlat("moving", cx + 66, GROUND_Y - 118, 118, 20, {
      baseX: cx + 66, range: 150, speed: 74, phase: 0, dx: 0, prevX: cx + 66,
    });
    addPlat("ledge", cx + 300, GROUND_Y - 134, 160, 22);
    addFood(cx + 360, GROUND_Y - 158, pick(light));
    addFood(cx + 420, GROUND_Y - 158, pick(light));
    addPlat("small", cx + 520, GROUND_Y - 104, 86, 20);
    addFood(cx + 563, GROUND_Y - 128, pick(light));
    addPlat("high", cx + 650, GROUND_Y - 226, 126, 22);
    addFood(cx + 713, GROUND_Y - 250, pick(heavy));
    addHazard("spikes", cx + 830, 70);
    enemies.push(makeEnemy("bodybuilder", cx + 470, GROUND_Y, null));
    return 980;
  }

  function chunkClimb(cx) {
    addPlat("ledge", cx + 30, GROUND_Y - 92, 150, 22);
    addFood(cx + 105, GROUND_Y - 116, pick(light));
    addPlat("thin", cx + 230, GROUND_Y - 172, 96, 14);
    addFood(cx + 278, GROUND_Y - 196, pick(heavy));
    addPlat("high", cx + 390, GROUND_Y - 246, 136, 22);
    addFood(cx + 458, GROUND_Y - 270, pick(["pizza", "cake", "cheeseburger"]));
    addUpgrade(cx + 500, GROUND_Y - 280);
    addHazard("puddle", cx + 610, 150);
    enemies.push(makeEnemy("trainer", cx + 790, GROUND_Y, null));
    return 900;
  }

  function chunkBridges(cx) {
    addPlat("small", cx + 40, GROUND_Y - 112, 84, 20);
    addFood(cx + 82, GROUND_Y - 136, pick(light));
    addPlat("thin", cx + 200, GROUND_Y - 132, 150, 14);
    addFood(cx + 275, GROUND_Y - 156, pick(light));
    addPlat("ledge", cx + 430, GROUND_Y - 202, 130, 22);
    addFood(cx + 495, GROUND_Y - 226, "taco");
    addPlat("high", cx + 620, GROUND_Y - 268, 124, 22);
    addFood(cx + 682, GROUND_Y - 292, "cheeseburger");
    addHazard("pit", cx + 800, 130);
    enemies.push(makeEnemy("trainer", cx + 570, GROUND_Y, null));
    enemies.push(makeEnemy("influencer", cx + 495, GROUND_Y - 202, [cx + 448, cx + 542]));
    return 990;
  }

  function chunkTwin(cx) {
    addPlat("ledge", cx + 30, GROUND_Y - 116, 150, 22);
    addFood(cx + 105, GROUND_Y - 140, pick(light));
    addPlat("small", cx + 250, GROUND_Y - 126, 112, 20);
    addFood(cx + 306, GROUND_Y - 150, pick(heavy));
    addPlat("high", cx + 420, GROUND_Y - 230, 140, 22);
    addFood(cx + 490, GROUND_Y - 254, pick(heavy));
    addFood(cx + 370, GROUND_Y - 196, pick(heavy));
    addUpgrade(cx + 530, GROUND_Y - 264);
    addHazard("spikes", cx + 665, 76);
    enemies.push(makeEnemy(rng() < 0.5 ? "bodybuilder" : "trainer", cx + 590, GROUND_Y, null));
    enemies.push(makeEnemy("influencer", cx + 306, GROUND_Y - 126, [cx + 268, cx + 344]));
    return 880;
  }

  const chunkPlan = [
    [chunkLedges, 860],
    [chunkMover, 980],
    [chunkClimb, 900],
    [chunkLong, 980],
    [chunkTwin, 880],
    [chunkBridges, 990],
  ];
  let cx = 1980;
  for (let i = 0; i < 40; i++) {
    const [fn, span] = chunkPlan[i % chunkPlan.length];
    if (cx + span > 9500) break;
    fn(cx);
    cx += span;
  }

  // --- finale stretch: a long run, a last high shelf and four enemies ---
  addPlat("long", 9600, GROUND_Y - 92, 300, 24);
  addFood(9680, GROUND_Y - 116, pick(light));
  addFood(9765, GROUND_Y - 116, "taco");
  addFood(9850, GROUND_Y - 116, pick(light));
  addPlat("high", 10010, GROUND_Y - 264, 132, 22);
  addFood(10076, GROUND_Y - 288, "cake");
  addUpgrade(10112, GROUND_Y - 298);
  const fin = WORLD_W - 620;
  addPlat("ledge", fin - 680, GROUND_Y - 200, 170, 22);
  addFood(fin - 595, GROUND_Y - 226, "pizza");
  addUpgrade(fin - 380, GROUND_Y - 120);
  for (let i = 0; i < 4; i++) {
    enemies.push(makeEnemy(i % 2 === 0 ? "bodybuilder" : "trainer", WORLD_W - 1150 + i * 170, GROUND_Y, null));
  }

  // ground enemies stay on safe ground between hazards
  const groundBounds = (x) => {
    let lo = 60;
    let hi = WORLD_W - 60;
    for (const hz of hazards) {
      if (hz.x + hz.w < x) lo = Math.max(lo, hz.x + hz.w + 26);
      else if (hz.x > x) hi = Math.min(hi, hz.x - 26);
    }
    return [lo, hi];
  };
  for (const e of enemies) {
    if (!e.bounds && e.y >= GROUND_Y - 1) e.bounds = groundBounds(e.x);
  }

  return { platforms, foods, enemies, upgrades, hazards };
}

/* ---------- drawing helpers ---------- */
function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.fill();
}

function drawFood(ctx, kind, x, y, t, bob) {
  const lift = Math.sin(t * 2.6 + bob) * 3;
  ctx.save();
  ctx.translate(x, y + lift);

  // glow pad
  ctx.fillStyle = "rgba(255, 240, 150, 0.12)";
  ctx.beginPath();
  ctx.ellipse(0, 16, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  switch (kind) {
    case "apple":
      circle(ctx, 0, 0, 12, "#e8433f");
      circle(ctx, -4, -3, 3.4, "rgba(255,255,255,0.55)");
      ctx.strokeStyle = "#6b3b1e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(2, -18);
      ctx.stroke();
      ctx.fillStyle = "#4fc24a";
      ctx.beginPath();
      ctx.ellipse(8, -17, 7, 4, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "banana":
      ctx.strokeStyle = "#f7d64a";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, -6, 13, Math.PI * 0.15, Math.PI * 0.9);
      ctx.stroke();
      ctx.fillStyle = "#5b4813";
      circle(ctx, 12, -7, 2.2, "#5b4813");
      break;
    case "donut":
      ctx.strokeStyle = "#d8955b";
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#f48ac0";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 5; i++) {
        const a = i * 1.9;
        ctx.fillRect(Math.cos(a) * 10 - 1.4, Math.sin(a) * 10 - 1.4, 2.8, 2.8);
      }
      break;
    case "sushi":
      ctx.fillStyle = "#f4ecdc";
      roundRect(ctx, -13, -7, 26, 15, 5);
      ctx.fillStyle = "#ff7d7d";
      roundRect(ctx, -11, -7, 22, 7, 3);
      ctx.fillStyle = "#243024";
      ctx.fillRect(-4, -8, 8, 17);
      break;
    case "soda":
      ctx.fillStyle = "#eef4ff";
      ctx.beginPath();
      ctx.moveTo(-9, -12);
      ctx.lineTo(9, -12);
      ctx.lineTo(7, 14);
      ctx.lineTo(-7, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#7ecbff";
      ctx.fillRect(-8, -2, 16, 15);
      ctx.fillStyle = "#ff5f9e";
      ctx.fillRect(-9, -15, 18, 5);
      ctx.strokeStyle = "#ff5f9e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(3, -15);
      ctx.lineTo(8, -24);
      ctx.stroke();
      break;
    case "icecream":
      ctx.fillStyle = "#d9a05b";
      ctx.beginPath();
      ctx.moveTo(-9, -1);
      ctx.lineTo(9, -1);
      ctx.lineTo(0, 18);
      ctx.closePath();
      ctx.fill();
      circle(ctx, -5, -6, 8, "#bfe7ff");
      circle(ctx, 5, -7, 8, "#ffc0dd");
      circle(ctx, 0, -14, 8, "#fff3a6");
      break;
    case "hotdog":
      ctx.fillStyle = "#e0a95f";
      roundRect(ctx, -15, -8, 30, 16, 8);
      ctx.fillStyle = "#a8542e";
      roundRect(ctx, -14, -4, 28, 8, 4);
      ctx.strokeStyle = "#f6d94a";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-13, -1);
      for (let i = -13; i < 13; i += 4) ctx.lineTo(i + 2, i % 8 === 0 ? 2 : -4);
      ctx.stroke();
      break;
    case "taco":
      ctx.fillStyle = "#f0b23a";
      ctx.beginPath();
      ctx.arc(0, 2, 15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#6dbb3c";
      ctx.beginPath();
      ctx.arc(0, 2, 15, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#b8482f";
      for (let i = -1; i <= 1; i++) circle(ctx, i * 7, 0, 3, "#b8482f");
      break;
    case "cheeseburger":
      ctx.fillStyle = "#e0a95f";
      ctx.beginPath();
      ctx.ellipse(0, 8, 15, 7, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = "#8a4a25";
      roundRect(ctx, -15, -1, 30, 7, 3);
      ctx.fillStyle = "#ffd23c";
      ctx.beginPath();
      ctx.moveTo(-15, -2);
      ctx.lineTo(-7, 3);
      ctx.lineTo(0, -2);
      ctx.lineTo(8, 3);
      ctx.lineTo(15, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#56b13f";
      ctx.fillRect(-14, -5, 28, 3);
      ctx.fillStyle = "#e8a95f";
      ctx.beginPath();
      ctx.ellipse(0, -6, 15, 9, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff2c8";
      for (let i = -1; i <= 1; i++) circle(ctx, i * 6, -11, 1.6, "#fff2c8");
      break;
    case "pizza":
      ctx.fillStyle = "#f2c14a";
      ctx.beginPath();
      ctx.moveTo(-15, -9);
      ctx.lineTo(15, -9);
      ctx.lineTo(0, 17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#d9a13a";
      roundRect(ctx, -15, -13, 30, 6, 3);
      ctx.fillStyle = "#d23f2e";
      circle(ctx, -3, -3, 3.4, "#d23f2e");
      circle(ctx, 5, 1, 3, "#d23f2e");
      circle(ctx, 0, 9, 2.6, "#d23f2e");
      break;
    case "cake":
      ctx.fillStyle = "#f4c6dd";
      roundRect(ctx, -14, -6, 28, 15, 4);
      ctx.fillStyle = "#fff2f8";
      ctx.fillRect(-14, -6, 28, 5);
      ctx.fillStyle = "#ff7aa8";
      ctx.beginPath();
      ctx.ellipse(0, -6, 14, 5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      circle(ctx, 0, -13, 4, "#e02f52");
      break;
    default:
      circle(ctx, 0, 0, 12, "#ddd");
  }
  ctx.restore();
}

function drawUpgrade(ctx, up, t) {
  const lift = Math.sin(t * 2.2 + up.bob) * 4;
  const color = UPGRADES[up.kind].color;
  ctx.save();
  ctx.translate(up.x, up.y + lift);
  const pulse = 1 + Math.sin(t * 5 + up.bob) * 0.07;
  ctx.scale(pulse, pulse);
  ctx.globalAlpha = 0.28;
  circle(ctx, 0, 0, 24, color);
  ctx.globalAlpha = 1;
  circle(ctx, 0, 0, 16, "#121828");
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (up.kind === "ironbelly") {
    circle(ctx, -4, -3, 5, color);
    circle(ctx, 4, -3, 5, color);
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();
  } else if (up.kind === "spice") {
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.bezierCurveTo(6, -4, 9, 1, 6, 6);
    ctx.bezierCurveTo(4, 10, -4, 10, -6, 5);
    ctx.bezierCurveTo(-9, 0, -4, -3, -2, -7);
    ctx.bezierCurveTo(-1, -3, 2, -1, 2, -5);
    ctx.closePath();
    ctx.fill();
  } else if (up.kind === "boots") {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(0, -11);
    ctx.lineTo(7, -2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
    circle(ctx, 0, 0, 3.2, color);
  }
  ctx.restore();
}

/* ---------- game ---------- */
export class Game {
  constructor(canvas, audio, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.audio = audio;
    this.input = input;
    this.state = "title";
    this.onEnd = null;
    this.onPauseChange = null;

    this.time = 0;
    this.camX = 0;
    this.shake = 0;
    this.score = 0;
    this.kills = 0;
    this.viewW = 1024;
    this.scale = 1;
    this.dpr = 1;
    this.bg = this.buildBg();

    this.level = null;
    this.player = null;
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.finishX = WORLD_W - 620;

    this.hud = {
      fillBar: document.getElementById("fillBar"),
      fillText: document.getElementById("fillText"),
      hpBar: document.getElementById("hpBar"),
      hpText: document.getElementById("hpText"),
      scoreText: document.getElementById("scoreText"),
      goalText: document.getElementById("goalText"),
      lowTag: document.getElementById("lowTag"),
      attackBtn: document.getElementById("btnAttack"),
    };

    this.reset();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => setTimeout(() => this.resize(), 120));
  }

  buildBg() {
    const rng = mulberry32(4242);
    const buildings = [];
    let x = -300;
    while (x < 14000) {
      const w = 70 + rng() * 130;
      const h = 70 + rng() * 210;
      buildings.push({ x, w, h, tone: rng(), gym: rng() < 0.22 });
      x += w + 18 + rng() * 50;
    }
    const clouds = [];
    for (let i = 0; i < 26; i++) clouds.push({ x: rng() * 14000, y: 30 + rng() * 160, s: 0.6 + rng() * 0.9 });
    return { buildings, clouds };
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    const s = h / VIEW_H;
    this.viewW = clamp(w / s, 640, 1600);
    // one virtual unit maps to this many canvas pixels
    this.scale = (w * this.dpr) / this.viewW;
  }

  reset() {
    this.level = buildLevel();
    this.player = makePlayer(200);
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.score = 0;
    this.kills = 0;
    this.time = 0;
    this.shake = 0;
    this.camX = 0;
    this.lastSafe = { x: 200, y: GROUND_Y };
    this.state = "ready";
    this.input.reset();
    this.audio.stopStream();
  }

  start() {
    this.reset();
    this.state = "playing";
    this.audio.unlock();
    this.audio.startMusic();
    this.input.reset();
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.audio.stopStream();
      return "paused";
    }
    if (this.state === "paused") {
      this.state = "playing";
      return "playing";
    }
    return this.state;
  }

  /* ---------------- update ---------------- */
  update(dt) {
    if (this.state === "playing") {
      this.time += dt;
      this.updatePlatforms();
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
    }
    this.updateParticles(dt);
    this.updateCamera(dt);
    this.shake = Math.max(0, this.shake - dt * 42);
  }

  updatePlatforms() {
    const p = this.player;
    for (const pl of this.level.platforms) {
      if (pl.kind !== "moving") continue;
      const omega = (pl.speed * 2) / pl.range;
      pl.x = pl.baseX + pl.range * 0.5 * (1 + Math.sin(this.time * omega + pl.phase - Math.PI / 2));
      pl.dx = pl.x - pl.prevX;
      pl.prevX = pl.x;
      if (p && p.grounded && p.standPlat === pl) p.x += pl.dx;
    }
  }

  mouthPos(p) {
    const fillN = clamp(p.fill / p.maxFill, 0, 1);
    const bellyR = 18 + fillN * 14;
    return { x: p.x + p.facing * 8, y: p.y - 46 - bellyR * 0.45 - bellyR - 14 };
  }

  updatePlayer(dt) {
    const p = this.player;
    const inp = this.input;
    p.anim += dt;
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.bounceCd = Math.max(0, p.bounceCd - dt);
    p.bellyCd = Math.max(0, p.bellyCd - dt);
    p.squash = Math.max(0, p.squash - dt * 4.5);
    p.bellyPop = Math.max(0, p.bellyPop - dt * 2.4);
    p.spitAnim = Math.max(0, p.spitAnim - dt * 4);
    p.eatAnim = Math.max(0, p.eatAnim - dt * 3.2);

    const onStreet = p.grounded && p.y >= GROUND_Y - 0.5;
    p.inPuddle = onStreet && !!this.hazardAt(p.x, 8, "puddle");

    let ax = 0;
    if (inp.left) ax -= 1;
    if (inp.right) ax += 1;
    if (p.bellyState === null && ax !== 0 && p.hurtTimer <= 0) p.facing = ax;

    const speed = RUN * (p.streaming ? 0.7 : 1) * (p.inPuddle ? 0.55 : 1);
    if (p.hurtTimer <= 0 && p.bellyState === null) {
      p.vx = ax * speed;
    }
    if (ax !== 0 && p.grounded && Math.random() < 0.18) {
      this.addParticles(p.x - p.facing * 12, p.y - 2, 1, {
        spread: 60, up: 30, life: 0.35, size: 3, color: "rgba(200,215,255,0.7)", grav: 300,
      });
    }

    if (inp.consumeJump()) {
      p.jumpBuffer = 0.14;
    }
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    if (p.jumpBuffer > 0 && p.grounded && p.bellyState === null) {
      p.vy = JUMP_V;
      p.grounded = false;
      p.jumping = true;
      p.jumpBuffer = 0;
      this.audio.jump();
      this.addParticles(p.x, p.y, 5, { spread: 90, up: 40, life: 0.35, size: 4, color: "rgba(220,235,255,0.8)", grav: 500 });
    }

    // ---- belly jump: flop onto the belly, then spring up twice as high as a jump ----
    if (inp.consumeBelly() && p.grounded && p.bellyState === null && p.bellyCd <= 0) {
      p.bellyState = "dive";
      p.bellyTimer = BELLY_DIVE_T;
      p.streaming = false;
      p.jumping = false;
      p.bellyCd = 0.85;
    }
    if (p.bellyState === "dive") {
      p.bellyTimer -= dt;
      p.vx = p.facing * 140;
      if (p.bellyTimer <= 0) {
        p.bellyState = "splat";
        p.bellyTimer = BELLY_SPLAT_T;
        p.squash = 1;
        this.audio.bellyBounce(1);
        this.shake = Math.max(this.shake, 8);
        this.rings.push({ x: p.x + p.facing * 24, y: p.y - 6, r: 16, max: 130, life: 0.32, color: "#ffb347" });
        this.addParticles(p.x + p.facing * 26, p.y, 10, { spread: 220, up: 40, life: 0.4, size: 4, color: ["#ffb347", "#ffe6b0", "#c98a2b"], grav: 600 });
      }
    } else if (p.bellyState === "splat") {
      p.bellyTimer -= dt;
      p.vx = 0;
      if (p.bellyTimer <= 0) {
        p.bellyState = null;
        this.launchBellyJump();
      }
    }
    if (p.bellyAir) p.legPhase += dt * 26;

    // ---- attack / vomit / belly bounce ----
    if (inp.consumeAttack()) {
      if (!p.grounded) {
        this.airBounce();
      } else if (p.fill < 5) {
        this.groundBounce();
      } else {
        p.streaming = true;
        p.streamTimer = 0;
      }
    }
    if (!inp.attack && p.streaming) {
      p.streaming = false;
    }

    if (p.streaming) {
      if (!p.grounded || p.fill <= 0.2) {
        p.streaming = false;
      } else {
        p.streamTimer -= dt;
        let guard = 0;
        while (p.streamTimer <= 0 && guard++ < 6) {
          p.streamTimer += 0.07;
          this.spawnPuke(true);
          p.fill = Math.max(0, p.fill - 2.2);
        }
      }
    }

    if (p.streaming) this.audio.startStream();
    else this.audio.stopStream();

    const wasGrounded = p.grounded;
    const fallSpeed = p.vy;
    this.moveBody(p, dt, 44);

    if (!wasGrounded && p.grounded) {
      p.jumping = false;
      p.airBounces = 0;
      if (fallSpeed > 420) {
        p.squash = 0.9;
        this.audio.land();
        this.addParticles(p.x, p.y, 6, { spread: 120, up: 20, life: 0.35, size: 4, color: "rgba(220,235,255,0.75)", grav: 600 });
      }
    }
    if (p.grounded) p.bellyAir = false;

    // ---- pitfalls and hazards ----
    if (p.y > GROUND_Y + 56) {
      this.pitHit();
      return;
    }
    if (p.grounded && p.y >= GROUND_Y - 0.5) {
      if (this.hazardAt(p.x, 8, "puddle")) {
        p.sludgeTick -= dt;
        if (p.sludgeTick <= 0) {
          p.sludgeTick = 0.7;
          p.hp -= 5;
          this.addPopup(p.x, p.y - 128, "-5 SLUDGE", "#9dff5c");
          this.addParticles(p.x, p.y - 8, 6, { spread: 120, up: 70, life: 0.45, size: 4, color: ["#8de04a", "#3fbf3a", "#c9f05a"], grav: 500 });
        }
      } else {
        p.sludgeTick = 0;
      }
      if (p.invuln <= 0) {
        const spikes = this.hazardAt(p.x, 16, "spikes");
        if (spikes) this.hurtHazard(spikes, 12, "SPIKES!");
      }
      if (!this.hazardNear(p.x, 46)) {
        this.lastSafe.x = p.x;
        this.lastSafe.y = GROUND_Y;
      }
    }

    p.fill = clamp(p.fill, 0, p.maxFill);

    // eat food
    const bellyR = 18 + clamp(p.fill / p.maxFill, 0, 1) * 14;
    for (const f of this.level.foods) {
      if (f.eaten) continue;
      const cy = p.y - 55;
      const dx = f.x - p.x;
      const dy = f.y - cy;
      if (dx * dx + dy * dy < (bellyR + 26) * (bellyR + 26)) {
        this.eat(f);
      }
    }
    for (const up of this.level.upgrades) {
      if (up.taken) continue;
      const cy = p.y - 55;
      const dx = up.x - p.x;
      const dy = up.y - cy;
      if (dx * dx + dy * dy < 48 * 48) {
        this.takeUpgrade(up);
      }
    }

    if (p.x > this.finishX + 60) this.finish(true);

    if (p.hp <= 0) {
      p.hp = 0;
      this.finish(false);
    }
  }

  eat(food) {
    const p = this.player;
    const def = FOODS[food.kind];
    food.eaten = true;
    p.fill = clamp(p.fill + def.fill, 0, p.maxFill);
    p.bellyPop = 1;
    p.eatAnim = 1;
    p.hp = Math.min(p.maxHp, p.hp + 2);
    this.score += def.points;
    this.audio.eat();
    this.addParticles(food.x, food.y, 8, {
      spread: 150, up: 80, life: 0.5, size: 4, color: ["#ffd23c", "#ff8ac0", "#b6ff5c", "#fff2c8"], grav: 900,
    });
    this.addPopup(food.x, food.y - 20, `NOM +${def.points}`, "#ffe14d");
    if (p.fill >= p.maxFill) {
      this.addPopup(p.x, p.y - 130, "STUFFED!", "#b6ff5c");
    }
  }

  takeUpgrade(up) {
    const p = this.player;
    up.taken = true;
    const def = UPGRADES[up.kind];
    if (up.kind === "ironbelly") {
      p.maxHp += 25;
      p.hp = p.maxHp;
      p.fill = Math.min(p.maxFill, p.fill + 20);
    } else if (up.kind === "spice") {
      p.damage += 1;
    } else if (up.kind === "boots") {
      p.bouncePower += 0.22;
    } else if (up.kind === "gut") {
      p.maxFill += 25;
      p.fill = Math.min(p.maxFill, p.fill + 25);
    }
    this.score += 150;
    this.audio.upgradeGet();
    this.addParticles(up.x, up.y, 16, { spread: 220, up: 60, life: 0.7, size: 5, color: [def.color, "#fff"], grav: 200 });
    this.addPopup(up.x, up.y - 30, def.name, def.color);
    this.shake = Math.max(this.shake, 6);
    this.rings.push({ x: up.x, y: up.y, r: 10, max: 110, life: 0.5, color: def.color });
  }

  groundBounce() {
    const p = this.player;
    if (p.bounceCd > 0) return;
    p.bounceCd = 0.55;
    p.squash = 1;
    p.vy = -260;
    p.grounded = false;
    p.jumping = false;
    this.audio.bellyBounce(1);
    this.shake = Math.max(this.shake, 12);
    this.rings.push({ x: p.x, y: p.y - 8, r: 20, max: 180, life: 0.4, color: "#b6ff5c" });
    this.addParticles(p.x, p.y, 14, { spread: 260, up: 60, life: 0.5, size: 5, color: ["#b6ff5c", "#e9ffb0", "#7db83c"], grav: 700 });
    this.bounceBlast(p.x, p.y - 40, 165, 520, 1.2);
    this.addPopup(p.x, p.y - 140, "BELLY BOUNCE!", "#b6ff5c");
  }

  airBounce() {
    const p = this.player;
    if (p.bounceCd > 0 || p.airBounces >= 1) return;
    p.airBounces++;
    p.bounceCd = 0.22;
    const full = p.fill >= p.maxFill * 0.45;
    p.vy = -900 * p.bouncePower * (full ? 1.15 : 0.9);
    p.vx *= 0.7;
    p.jumping = false;
    p.squash = 1;
    p.fill = Math.max(0, p.fill - 4);
    this.audio.bellyJump();
    this.shake = Math.max(this.shake, 9);
    this.rings.push({ x: p.x, y: p.y - 30, r: 14, max: 120, life: 0.38, color: "#7ae0ff" });
    this.addParticles(p.x, p.y - 14, 10, { spread: 200, up: 30, life: 0.45, size: 4, color: ["#7ae0ff", "#d8f8ff"], grav: 500 });
    this.bounceBlast(p.x, p.y - 30, 115, 430, 0.7);
  }

  hazardAt(x, pad, type) {
    if (!this.level || !this.level.hazards) return null;
    for (const hz of this.level.hazards) {
      if (type && hz.type !== type) continue;
      if (x + pad > hz.x && x - pad < hz.x + hz.w) return hz;
    }
    return null;
  }

  hazardNear(x, pad) {
    if (!this.level || !this.level.hazards) return false;
    for (const hz of this.level.hazards) {
      if (x + pad > hz.x && x - pad < hz.x + hz.w) return true;
    }
    return false;
  }

  overPit(x) {
    if (!this.level || !this.level.hazards) return false;
    for (const hz of this.level.hazards) {
      if (hz.type === "pit" && x > hz.x + 4 && x < hz.x + hz.w - 4) return true;
    }
    return false;
  }

  groundBounds(x) {
    let lo = 60;
    let hi = WORLD_W - 60;
    const hz = this.level.hazards || [];
    for (const h of hz) {
      if (h.x + h.w < x) lo = Math.max(lo, h.x + h.w + 26);
      else if (h.x > x) hi = Math.min(hi, h.x - 26);
    }
    return [lo, hi];
  }

  launchBellyJump() {
    const p = this.player;
    p.vy = BELLY_V;
    p.grounded = false;
    p.jumping = false;
    p.bellyAir = true;
    p.airBounces = 0;
    p.legPhase = 0;
    this.audio.bellyJump();
    this.shake = Math.max(this.shake, 10);
    this.rings.push({ x: p.x, y: p.y - 6, r: 18, max: 170, life: 0.38, color: "#ffb347" });
    this.addParticles(p.x, p.y, 14, { spread: 240, up: 70, life: 0.45, size: 5, color: ["#ffb347", "#ffe6b0", "#c98a2b"], grav: 650 });
    this.addPopup(p.x, p.y - 150, "BELLY JUMP!", "#ffb347");
  }

  pitHit() {
    const p = this.player;
    p.hp -= 15;
    p.invuln = 1.3;
    p.hurtTimer = 0.35;
    p.streaming = false;
    p.bellyState = null;
    p.bellyAir = false;
    p.bellyCd = 0;
    p.grounded = true;
    p.vx = 0;
    p.vy = 0;
    p.x = this.lastSafe.x;
    p.y = this.lastSafe.y;
    p.prevY = p.y;
    this.audio.stopStream();
    this.audio.hurt();
    this.shake = Math.max(this.shake, 13);
    this.addPopup(p.x, p.y - 132, "-15 PIT!", "#ff5c7a");
    this.addParticles(p.x, p.y - 40, 12, { spread: 200, up: 90, life: 0.45, size: 4, color: ["#ff5c7a", "#c9d4ff", "#8a94b8"], grav: 700 });
    if (p.hp <= 0) {
      p.hp = 0;
      this.finish(false);
    }
  }

  hurtHazard(hz, dmg, label) {
    const p = this.player;
    p.hp -= dmg;
    p.invuln = 1.2;
    p.hurtTimer = 0.3;
    p.streaming = false;
    p.bellyState = null;
    p.bellyAir = false;
    const dir = Math.sign(p.x - (hz.x + hz.w * 0.5)) || 1;
    p.vx = dir * 300;
    p.vy = -420;
    p.grounded = false;
    this.audio.stopStream();
    this.audio.hurt();
    this.shake = Math.max(this.shake, 12);
    this.addPopup(p.x, p.y - 132, `-${dmg} ${label}`, "#ff5c7a");
    this.addParticles(p.x, p.y - 10, 8, { spread: 180, up: 70, life: 0.4, size: 4, color: ["#ff5c7a", "#dfe7ff"], grav: 700 });
    if (p.hp <= 0) {
      p.hp = 0;
      this.finish(false);
    }
  }

  bounceBlast(x, y, radius, force, damage) {
    for (const e of this.level.enemies) {
      if (e.dead) continue;
      const dx = e.x - x;
      const dy = e.y - 30 - y;
      if (Math.abs(dx) > radius || Math.abs(dy) > radius * 0.9) continue;
      const dir = Math.sign(dx) || 1;
      e.stun = 0.55;
      e.vx = dir * force;
      e.vy = -240;
      e.grounded = false;
      e.bounds = null;
      this.damageEnemy(e, damage, dir, 0);
    }
  }

  spawnPuke(stream) {
    const p = this.player;
    const mouth = this.mouthPos(p);
    const dir = p.facing;
    p.spitAnim = 1;
    if (!stream) this.audio.vomit();
    this.projectiles.push({
      x: mouth.x,
      y: mouth.y,
      vx: dir * (stream ? rnd(420, 550) : rnd(500, 640)) + p.vx * 0.25,
      vy: stream ? rnd(-130, -20) : rnd(-260, -170),
      r: stream ? rnd(5, 8) : rnd(8, 12),
      dmg: (stream ? 0.42 : 1.15) * p.damage,
      life: stream ? 0.62 : 1.25,
      grav: stream ? 900 : 1250,
      color: Math.random() < 0.62 ? "#8de04a" : "#e8e04a",
      hit: false,
    });
  }

  damageEnemy(e, dmg, dir, knock) {
    e.hp -= dmg;
    e.hitFlash = 0.12;
    e.stun = Math.max(e.stun, 0.16);
    if (knock) {
      e.vx = dir * knock;
      e.vy = Math.min(e.vy, -180);
      e.grounded = false;
      e.bounds = null;
    }
    if (e.hp <= 0) {
      e.dead = true;
      this.kills++;
      this.score += e.score;
      this.audio.enemyDown();
      this.addParticles(e.x, e.y - e.h * 0.5, 18, {
        spread: 260, up: 160, life: 0.7, size: 5,
        color: ["#8de04a", "#e8e04a", "#b6ff5c", "#ffe14d"], grav: 1000,
      });
      this.addPopup(e.x, e.y - e.h - 16, `+${e.score}`, "#ffe14d");
      this.shake = Math.max(this.shake, 5);
    } else {
      this.audio.enemyHit();
    }
  }

  hurtPlayer(e) {
    const p = this.player;
    if (p.invuln > 0) return;
    p.hp -= e.dmg;
    p.invuln = 1.15;
    p.hurtTimer = 0.3;
    const dir = Math.sign(p.x - e.x) || 1;
    p.vx = dir * 260;
    p.vy = -330;
    p.grounded = false;
    p.streaming = false;
    this.audio.stopStream();
    this.audio.hurt();
    this.shake = Math.max(this.shake, 14);
    this.addPopup(p.x, p.y - 133, `-${e.dmg}`, "#ff5c7a");
    this.addParticles(p.x, p.y - 60, 8, { spread: 180, up: 60, life: 0.4, size: 4, color: "#ff5c7a", grav: 700 });
  }

  updateEnemies(dt) {
    const p = this.player;
    for (const e of this.level.enemies) {
      if (e.dead) continue;
      e.anim += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.stun > 0) {
        e.stun -= dt;
        e.vx *= Math.pow(0.02, dt);
      } else {
        const dx = p.x - e.x;
        const dist = Math.abs(dx);
        if (dist < 640) {
          e.dir = dx > 0 ? 1 : -1;
          e.vx = e.speed * e.dir;
        } else {
          e.vx = e.speed * 0.35 * e.dir;
        }
        if (e.bounds) {
          if (e.x < e.bounds[0]) {
            e.x = e.bounds[0];
            if (e.vx < 0) {
              e.dir = 1;
              e.vx = Math.abs(e.vx);
            }
          } else if (e.x > e.bounds[1]) {
            e.x = e.bounds[1];
            if (e.vx > 0) {
              e.dir = -1;
              e.vx = -Math.abs(e.vx);
            }
          }
        }
      }
      if (e.stun <= 0 && !e.bounds && e.grounded && e.y >= GROUND_Y - 1) {
        e.bounds = this.groundBounds(e.x);
      }
      this.moveBody(e, dt, 30, true);
      if (e.y > GROUND_Y + 140) {
        e.dead = true;
        continue;
      }

      // contact with the player
      if (
        Math.abs(e.x - p.x) < e.w * 0.5 + 30 &&
        Math.abs(e.y - p.y) < 96 &&
        e.stun <= 0 &&
        p.invuln <= 0 &&
        this.state === "playing"
      ) {
        this.hurtPlayer(e);
      }
    }
  }

  moveBody(o, dt, inset = 0, isEnemy = false) {
    o.prevY = o.y;
    o.vy = Math.min(o.vy + GRAV * dt, 1600);
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.grounded = false;
    o.standPlat = null;

    const halfW = (o.w || 40) * 0.5;
    for (const pl of this.level.platforms) {
      if (o.x + halfW < pl.x || o.x - halfW > pl.x + pl.w) continue;
      if (o.vy >= 0 && o.prevY <= pl.y + 2 && o.y >= pl.y) {
        o.y = pl.y;
        o.vy = 0;
        o.grounded = true;
        o.standPlat = pl;
      }
    }
    if (!this.overPit(o.x) && o.y >= GROUND_Y) {
      o.y = GROUND_Y;
      o.vy = 0;
      o.grounded = true;
    }
    if (isEnemy) {
      o.x = clamp(o.x, 40, WORLD_W - 40);
    } else {
      o.x = clamp(o.x, 40, WORLD_W - 40);
    }
    if (inset && o.x < inset) o.x = inset;
  }

  updateProjectiles(dt) {
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.vy += pr.grav * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      for (const e of this.level.enemies) {
        if (e.dead) continue;
        if (
          Math.abs(pr.x - e.x) < e.w * 0.7 + pr.r &&
          pr.y > e.y - e.h - 6 &&
          pr.y < e.y + 8
        ) {
          this.damageEnemy(e, pr.dmg, Math.sign(pr.vx) || 1, e.stun > 0 ? 0 : 60);
          this.audio.splat();
          this.addParticles(pr.x, pr.y, 6, {
            spread: 190, up: 60, life: 0.4, size: 4, color: ["#8de04a", "#e8e04a", "#c9f05a"], grav: 900,
          });
          pr.life = 0;
          break;
        }
      }

      if (pr.life > 0) {
        let hitGround = pr.y > GROUND_Y - 2;
        for (const pl of this.level.platforms) {
          if (pr.x > pl.x && pr.x < pl.x + pl.w && pr.y > pl.y && pr.y < pl.y + 30) {
            hitGround = true;
            break;
          }
        }
        if (hitGround) {
          pr.life = 0;
          this.addParticles(pr.x, pr.y, 4, {
            spread: 120, up: 40, life: 0.3, size: 3, color: ["#8de04a", "#e8e04a"], grav: 800,
          });
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0);
    if (this.projectiles.length > 90) this.projectiles.splice(0, this.projectiles.length - 90);
  }

  addParticles(x, y, n, opts = {}) {
    for (let i = 0; i < n; i++) {
      const life = (opts.life || 0.5) * rnd(0.6, 1.2);
      this.particles.push({
        x: x + rnd(-4, 4),
        y: y + rnd(-4, 4),
        vx: rnd(-1, 1) * (opts.spread || 180),
        vy: -Math.random() * (opts.up || 60) + rnd(-40, 40),
        life,
        max: life,
        size: (opts.size || 4) * rnd(0.6, 1.4),
        color: Array.isArray(opts.color) ? opts.color[Math.floor(Math.random() * opts.color.length)] : opts.color || "#8de04a",
        grav: opts.grav ?? 1000,
      });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  addPopup(x, y, text, color) {
    this.popups.push({ x, y, text, color: color || "#fff", life: 1, max: 1 });
    if (this.popups.length > 24) this.popups.shift();
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const r of this.rings) {
      r.life -= dt;
      r.r = lerp(r.r, r.max, 1 - Math.pow(0.001, dt));
    }
    this.rings = this.rings.filter((r) => r.life > 0);

    for (const pop of this.popups) {
      pop.life -= dt;
      pop.y -= 42 * dt;
    }
    this.popups = this.popups.filter((pop) => pop.life > 0);
  }

  updateCamera(dt) {
    const p = this.player;
    if (!p) return;
    const targetX = p.x - this.viewW * 0.42 + p.facing * 70;
    const clamped = clamp(targetX, 0, Math.max(0, WORLD_W - this.viewW));
    this.camX = lerp(this.camX, clamped, 1 - Math.pow(0.0008, dt));
  }

  finish(won) {
    if (this.state !== "playing") return;
    this.state = won ? "won" : "dead";
    this.audio.stopStream();
    this.audio.stopMusic();
    if (won) this.audio.win();
    else this.audio.lose();
    if (this.onEnd) this.onEnd(won);
  }

  /* ---------------- render ---------------- */
  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, this.viewW, VIEW_H);
    this.drawSky(ctx);

    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;

    ctx.save();
    ctx.translate(sx, sy);
    this.drawFarBack(ctx);
    ctx.save();
    ctx.translate(-this.camX, 0);
    this.drawGround(ctx);
    this.drawHazards(ctx);
    this.drawPlatforms(ctx);
    this.drawFinish(ctx);
    for (const f of this.level.foods) if (!f.eaten) drawFood(ctx, f.kind, f.x, f.y, this.time, f.bob);
    for (const up of this.level.upgrades) if (!up.taken) drawUpgrade(ctx, up, this.time);
    for (const e of this.level.enemies) if (!e.dead) this.drawEnemy(ctx, e);
    this.drawProjectiles(ctx);
    this.drawPlayer(ctx);
    this.drawParticles(ctx);
    this.drawPopups(ctx);
    ctx.restore();
    ctx.restore();
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, "#101a3a");
    g.addColorStop(0.42, "#2a3f78");
    g.addColorStop(0.72, "#8b4f83");
    g.addColorStop(1, "#ffab63");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.viewW, VIEW_H);

    ctx.globalAlpha = 0.55;
    circle(ctx, this.viewW * 0.78 - this.camX * 0.05, 120, 46, "#ffd479");
    ctx.globalAlpha = 1;
  }

  drawFarBack(ctx) {
    const cam = this.camX;
    // clouds
    ctx.globalAlpha = 0.25;
    for (const c of this.bg.clouds) {
      const x = c.x - cam * 0.15;
      if (x < -200 || x > this.viewW + 200) continue;
      ctx.fillStyle = "#dbe6ff";
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 30 * c.s, c.y - 8 * c.s, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // skyline
    for (const b of this.bg.buildings) {
      const x = b.x - cam * 0.45;
      if (x + b.w < -80 || x > this.viewW + 80) continue;
      const top = GROUND_Y + 30 - b.h;
      ctx.fillStyle = b.tone > 0.5 ? "#1b2748" : "#22305a";
      ctx.fillRect(x, top, b.w, b.h);
      ctx.fillStyle = "rgba(255, 220, 140, 0.5)";
      for (let wy = top + 16; wy < top + b.h - 18; wy += 22) {
        for (let wx = x + 10; wx < x + b.w - 14; wx += 20) {
          if (((wx + wy) | 0) % 3 === 0) ctx.fillRect(wx, wy, 8, 11);
        }
      }
      if (b.gym) {
        ctx.fillStyle = "#ff5fa2";
        ctx.fillRect(x + 6, top + 8, b.w - 12, 16);
        ctx.fillStyle = "#12182a";
        ctx.font = "bold 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("GYM", x + b.w / 2, top + 17);
      }
    }
  }

  drawGround(ctx) {
    const left = this.camX - 40;
    const width = this.viewW + 80;
    ctx.fillStyle = "#241a34";
    ctx.fillRect(left, GROUND_Y, width, VIEW_H - GROUND_Y + 20);
    ctx.fillStyle = "#3a2b52";
    ctx.fillRect(left, GROUND_Y, width, 8);
    ctx.fillStyle = "rgba(140, 255, 90, 0.25)";
    for (let x = Math.floor(left / 70) * 70; x < left + width; x += 70) {
      ctx.fillRect(x, GROUND_Y + 14, 34, 4);
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(left, GROUND_Y + 32, width, 2);
  }

  drawHazards(ctx) {
    const t = this.time;
    for (const hz of this.level.hazards || []) {
      if (hz.x + hz.w < this.camX - 80 || hz.x > this.camX + this.viewW + 80) continue;
      if (hz.type === "pit") {
        const x = hz.x;
        const w = hz.w;
        const g = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
        g.addColorStop(0, "#0b0714");
        g.addColorStop(0.55, "#1a0f24");
        g.addColorStop(1, "#3d1020");
        ctx.fillStyle = g;
        ctx.fillRect(x, GROUND_Y, w, VIEW_H - GROUND_Y + 40);
        // jagged broken walls
        ctx.fillStyle = "#3a2b52";
        for (let i = 0; i < 5; i++) {
          const y = GROUND_Y + 12 + i * 20;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 8, y + 6);
          ctx.lineTo(x, y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x + w, y + 4);
          ctx.lineTo(x + w - 8, y + 10);
          ctx.lineTo(x + w, y + 16);
          ctx.closePath();
          ctx.fill();
        }
        // red danger spikes at the bottom
        ctx.fillStyle = "rgba(255, 70, 100, 0.6)";
        for (let sx = x + 10; sx < x + w - 12; sx += 16) {
          ctx.beginPath();
          ctx.moveTo(sx, VIEW_H - 10);
          ctx.lineTo(sx + 7, VIEW_H - 40);
          ctx.lineTo(sx + 14, VIEW_H - 10);
          ctx.closePath();
          ctx.fill();
        }
        // warning stripes on both rims
        this.drawStripe(ctx, x - 18, GROUND_Y - 6, 18);
        this.drawStripe(ctx, x + w, GROUND_Y - 6, 18);
      } else if (hz.type === "spikes") {
        const x = hz.x;
        const w = hz.w;
        const n = Math.max(3, Math.floor(w / 15));
        const step = w / n;
        for (let i = 0; i < n; i++) {
          const bx = x + i * step;
          ctx.fillStyle = "#d7e0f2";
          ctx.beginPath();
          ctx.moveTo(bx + 1, GROUND_Y - 4);
          ctx.lineTo(bx + step * 0.5, GROUND_Y - 30);
          ctx.lineTo(bx + step - 1, GROUND_Y - 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#8e9ab8";
          ctx.beginPath();
          ctx.moveTo(bx + step * 0.5, GROUND_Y - 30);
          ctx.lineTo(bx + step - 1, GROUND_Y - 4);
          ctx.lineTo(bx + step * 0.62, GROUND_Y - 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ff4d6d";
          circle(ctx, bx + step * 0.5, GROUND_Y - 27, 2.4, "#ff4d6d");
        }
        ctx.fillStyle = "#2a2438";
        roundRect(ctx, x - 6, GROUND_Y - 6, w + 12, 10, 4);
        this.drawStripe(ctx, x - 6, GROUND_Y + 5, w + 12);
      } else if (hz.type === "puddle") {
        const x = hz.x;
        const w = hz.w;
        // toxic sludge puddle with floating trash
        ctx.fillStyle = "#1f5c2a";
        ctx.beginPath();
        ctx.ellipse(x + w * 0.5, GROUND_Y + 5, w * 0.54, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#57c93f";
        ctx.beginPath();
        ctx.ellipse(x + w * 0.5, GROUND_Y + 2, w * 0.5, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d6ff8a";
        for (let i = 0; i < 4; i++) {
          const bx = x + w * (0.16 + i * 0.22);
          const rise = (t * 22 + i * 17) % 26;
          ctx.globalAlpha = 0.75 - rise / 40;
          circle(ctx, bx + Math.sin(t * 3 + i) * 4, GROUND_Y - 4 - rise * 0.6, 3.2, "#d6ff8a");
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#6b5a3a";
        roundRect(ctx, x + w * 0.25, GROUND_Y - 11, 16, 9, 3);
        ctx.fillStyle = "#8a8f9f";
        ctx.fillRect(x + w * 0.62, GROUND_Y - 17, 10, 17);
        ctx.fillStyle = "#e0e4ee";
        ctx.fillRect(x + w * 0.62, GROUND_Y - 19, 10, 4);
        // warning sign
        ctx.fillStyle = "#2b2338";
        ctx.fillRect(x + w - 16, GROUND_Y - 46, 4, 44);
        ctx.fillStyle = "#ffe14d";
        roundRect(ctx, x + w - 30, GROUND_Y - 62, 30, 20, 4);
        ctx.fillStyle = "#1a1420";
        ctx.font = "bold 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", x + w - 15, GROUND_Y - 51);
      }
    }
  }

  drawStripe(ctx, x, y, w) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, 8);
    ctx.clip();
    ctx.fillStyle = "#ffcf33";
    ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = "#1a1420";
    for (let i = -10; i < w + 10; i += 10) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + 8);
      ctx.lineTo(x + i + 5, y + 8);
      ctx.lineTo(x + i + 13, y);
      ctx.lineTo(x + i + 8, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawPlatforms(ctx) {
    for (const pl of this.level.platforms) {
      const kind = pl.kind || "ledge";
      let body = "#2f4a6e";
      let top = "#6fd4ff";
      if (kind === "high") {
        body = "#3b2b6b";
        top = "#8f7bff";
      } else if (kind === "moving") {
        body = "#7a4a2a";
        top = "#ffb347";
      } else if (kind === "thin") {
        body = "#245a52";
        top = "#7ff0d0";
      } else if (kind === "small") {
        body = "#3a4466";
        top = "#a9c8ff";
      } else if (kind === "long") {
        body = "#2c3f66";
        top = "#6fd4ff";
      }
      const extra = kind === "thin" ? 4 : 8;
      ctx.fillStyle = body;
      roundRect(ctx, pl.x, pl.y, pl.w, pl.h + extra, 8);
      ctx.fillStyle = top;
      roundRect(ctx, pl.x, pl.y, pl.w, kind === "thin" ? 5 : 6, 4);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(pl.x + 8, pl.y + pl.h - 2, pl.w - 16, 3);
      if (kind === "moving") {
        // hover flames plus moving chevrons so it reads as a moving platform
        const t = this.time;
        for (const fx of [pl.x + 24, pl.x + pl.w - 24]) {
          const fl = 14 + Math.sin(t * 22 + fx) * 5;
          ctx.fillStyle = "rgba(255, 180, 60, 0.9)";
          ctx.beginPath();
          ctx.moveTo(fx - 9, pl.y + pl.h + 6);
          ctx.lineTo(fx, pl.y + pl.h + 6 + fl);
          ctx.lineTo(fx + 9, pl.y + pl.h + 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = "rgba(40, 20, 8, 0.6)";
        for (let i = 0; i < 3; i++) {
          const ax = pl.x + 14 + i * ((pl.w - 30) / 2.2);
          ctx.beginPath();
          ctx.moveTo(ax, pl.y + 15);
          ctx.lineTo(ax + 8, pl.y + 20);
          ctx.lineTo(ax, pl.y + 25);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // little support legs
        ctx.fillStyle = "rgba(20, 16, 36, 0.55)";
        const legY = pl.y + pl.h + extra - 2;
        ctx.fillRect(pl.x + 12, legY, 8, kind === "thin" ? 8 : 12);
        ctx.fillRect(pl.x + pl.w - 20, legY, 8, kind === "thin" ? 8 : 12);
      }
    }
  }

  drawFinish(ctx) {
    const x = this.finishX;
    ctx.save();
    ctx.fillStyle = "#2b2f4a";
    ctx.fillRect(x - 8, GROUND_Y - 180, 12, 180);
    ctx.fillRect(x + 108, GROUND_Y - 180, 12, 180);
    // banner
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#fff" : "#1a2030";
      ctx.fillRect(x - 8 + i * 15, GROUND_Y - 180, 15, 34);
    }
    ctx.fillStyle = "#ffe14d";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FINISH", x + 56, GROUND_Y - 208);
    ctx.restore();
  }

  drawProjectiles(ctx) {
    for (const pr of this.projectiles) {
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, pr.r * 1.15, pr.r * 0.85, Math.atan2(pr.vy, pr.vx), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      circle(ctx, pr.x - pr.r * 0.25, pr.y - pr.r * 0.3, pr.r * 0.3, "rgba(255,255,255,0.4)");
    }
  }

  drawParticles(ctx) {
    for (const pt of this.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const r of this.rings) {
      ctx.globalAlpha = clamp(r.life * 1.8, 0, 0.8);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 6 * clamp(r.life * 3, 0.2, 1);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawPopups(ctx) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of this.popups) {
      ctx.globalAlpha = clamp(pop.life * 1.6, 0, 1);
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(8, 10, 20, 0.85)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  drawPlayer(ctx) {
    const p = this.player;
    const t = this.time;
    const fillN = clamp(p.fill / p.maxFill, 0, 1);
    const bellyR = (18 + fillN * 14) * (1 + p.bellyPop * 0.14);

    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && Math.floor(t * 18) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.scale(1 + p.squash * 0.14, 1 - p.squash * 0.18);
    ctx.scale(p.facing, 1);

    // belly flop and belly jump poses
    if (p.bellyState === "dive") {
      const prog = clamp(1 - p.bellyTimer / BELLY_DIVE_T, 0, 1);
      ctx.translate(10 * prog, -Math.sin(prog * Math.PI) * 34);
      ctx.rotate(prog * 1.35);
    } else if (p.bellyState === "splat") {
      ctx.translate(-26, -22);
      ctx.rotate(1.5);
    } else if (p.bellyAir) {
      ctx.rotate(-0.1 + Math.sin(t * 10) * 0.045);
    }

    const moving = p.grounded && Math.abs(p.vx) > 20;
    const walkPhase = p.anim * 12;
    const swing = moving ? Math.sin(walkPhase) * 9 : 0;
    const bob = moving ? Math.abs(Math.sin(walkPhase)) * 2.5 : Math.sin(t * 3) * 1.4;

    const bellyCY = -46 - bellyR * 0.45 + bob * 0.3;
    const bellyRY = bellyR;
    const bellyRX = bellyR * 1.06;
    const chestY = bellyCY - bellyRY - 1;
    const headY = chestY - 22;
    const skin = "#efb98e";
    const skinDark = "#d79b71";
    const armOut = p.streaming || p.spitAnim > 0 ? 1 : 0;
    const armSwing = moving ? Math.sin(walkPhase) * 5 : 0;

    // far arm, behind the belly
    limb(ctx, -12, chestY + 5, -bellyRX * 0.66, chestY + 20 + armSwing, 9, skinDark);
    limb(ctx, -bellyRX * 0.66, chestY + 20 + armSwing, -bellyRX * 0.84, chestY + 31 + armSwing, 8, skinDark);
    circle(ctx, -bellyRX * 0.84, chestY + 31 + armSwing, 4.8, skinDark);

    // legs
    if (p.bellyAir) {
      // airborne after a belly jump: legs kick back and forth in a fast run cycle
      const kick = Math.sin(p.legPhase);
      const hipY = -40;
      const kickLeg = (hipX, tc) => {
        const footX = hipX + tc * 20;
        const footY = -12 - Math.max(0, tc) * 26 - Math.max(0, -tc) * 8;
        const kneeX = (hipX + footX) * 0.5 + 9;
        const kneeY = (hipY + footY) * 0.5 + 3;
        limb(ctx, hipX, hipY, kneeX, kneeY, 12, skinDark);
        limb(ctx, kneeX, kneeY, footX, footY, 10, skinDark);
        ctx.fillStyle = "#20232f";
        ctx.beginPath();
        ctx.ellipse(footX + 3, footY - 1, 13, 6.5, tc * 0.45, 0, Math.PI * 2);
        ctx.fill();
      };
      kickLeg(10, kick);
      kickLeg(-10, -kick);
    } else {
      limb(ctx, -10, -38, -10 + swing, -7, 12, skinDark);
      limb(ctx, 10, -38, 10 - swing, -7, 12, skinDark);
      // shoes
      ctx.fillStyle = "#20232f";
      ctx.beginPath();
      ctx.ellipse(-10 + swing, -4, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(10 - swing, -4, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // shorts
    ctx.fillStyle = "#2f6dd0";
    roundRect(ctx, -18, -48, 36, 20, 8);

    // belly
    const bg = ctx.createRadialGradient(-bellyRX * 0.3, bellyCY - bellyRY * 0.35, 4, 0, bellyCY, bellyRX * 1.15);
    bg.addColorStop(0, "#ffd9b8");
    bg.addColorStop(0.55, skin);
    bg.addColorStop(1, skinDark);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, bellyCY, bellyRX, bellyRY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(150,90,55,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, bellyCY, bellyRX, bellyRY, 0, 0, Math.PI * 2);
    ctx.stroke();
    // navel
    ctx.fillStyle = "rgba(150,90,55,0.5)";
    ctx.beginPath();
    ctx.ellipse(bellyRX * 0.05, bellyCY + bellyRY * 0.35, 3.6, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // chest
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, chestY + 2, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // near arm, in front of the belly
    const armsFwd = p.bellyAir || p.bellyState === "dive";
    const elbowX = armsFwd ? bellyRX * 0.8 + 6 : bellyRX * 0.68 + armOut * 7;
    const elbowY = armsFwd ? chestY + 8 : chestY + 22 - armOut * 4 + armSwing;
    const handX = armsFwd ? bellyRX + 20 : bellyRX * 0.95 + armOut * 15;
    const handY = armsFwd ? chestY + 1 : chestY + 33 - armOut * 15 + armSwing;
    limb(ctx, 12, chestY + 5, elbowX, elbowY, 10, skin);
    limb(ctx, elbowX, elbowY, handX, handY, 8.5, skin);
    circle(ctx, handX, handY, 5.4, skin);

    // neck
    ctx.fillStyle = skinDark;
    roundRect(ctx, -6, chestY - 12, 12, 14, 4);

    // head
    circle(ctx, 0, headY, 13.5, skin);
    // hair
    ctx.fillStyle = "#3a2a1d";
    ctx.beginPath();
    ctx.arc(0, headY - 2, 13.8, Math.PI * 1.03, Math.PI * 1.97);
    ctx.fill();
    // ear
    circle(ctx, -12, headY + 2, 3.6, skinDark);
    // stubble
    ctx.fillStyle = "rgba(90, 60, 40, 0.2)";
    ctx.beginPath();
    ctx.ellipse(3, headY + 9, 9, 4.6, 0, 0, Math.PI);
    ctx.fill();

    // face
    const eyeY = headY - 1;
    ctx.fillStyle = "#fff";
    circle(ctx, 5, eyeY, 3.6, "#fff");
    circle(ctx, -4, eyeY, 3.6, "#fff");
    ctx.fillStyle = "#182030";
    circle(ctx, 6.4, eyeY, 1.9, "#182030");
    circle(ctx, -2.6, eyeY, 1.9, "#182030");
    // angry brows
    ctx.strokeStyle = "#33231a";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(1, eyeY - 7);
    ctx.lineTo(9, eyeY - 3);
    ctx.moveTo(-8, eyeY - 3);
    ctx.lineTo(-1, eyeY - 7);
    ctx.stroke();
    // nose
    circle(ctx, 11, headY + 3, 3, skinDark);

    // mouth
    const spitting = p.spitAnim > 0 || p.streaming;
    ctx.fillStyle = "#7a2f3a";
    if (spitting) {
      ctx.beginPath();
      ctx.ellipse(7, headY + 9, 5.2, 4.4, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8de04a";
      ctx.beginPath();
      ctx.ellipse(10, headY + 10, 3.6, 2.6, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.bellyAir || p.bellyState !== null) {
      ctx.beginPath();
      ctx.ellipse(5, headY + 9, 5.6, 4.6, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff8a9a";
      ctx.beginPath();
      ctx.ellipse(5, headY + 11.5, 3.6, 2.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(4, headY + 9, 4.2, 1.9, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    // sweat drop when low stomach
    if (p.fill < 5) {
      ctx.fillStyle = "rgba(140, 220, 255, 0.9)";
      ctx.beginPath();
      ctx.ellipse(-13, headY - 6 + Math.sin(t * 4) * 2, 2.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawEnemy(ctx, e) {
    const h = e.h;
    const w = e.w;
    const st = e.style;
    const swing = Math.sin(e.anim * 12) * 8;

    ctx.fillStyle = "rgba(0,0,0,0.26)";
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 2, w * 0.62, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.hitFlash > 0) ctx.globalAlpha = 0.65;
    ctx.scale(e.dir, 1);

    const hipY = -h * 0.42;
    const shoulderY = -h * 0.84;
    const headY = -h * 0.93;

    // legs
    limb(ctx, -w * 0.22, hipY, -w * 0.22 + swing, -5, w * 0.26, st.pants);
    limb(ctx, w * 0.22, hipY, w * 0.22 - swing, -5, w * 0.26, st.pants);
    ctx.fillStyle = "#20232f";
    ctx.beginPath();
    ctx.ellipse(-w * 0.22 + swing, -4, w * 0.2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.22 - swing, -4, w * 0.2, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // torso
    if (e.kind === "bodybuilder") {
      ctx.fillStyle = st.skin;
      ctx.beginPath();
      ctx.moveTo(-w * 0.62, shoulderY);
      ctx.lineTo(w * 0.62, shoulderY);
      ctx.lineTo(w * 0.34, hipY + 4);
      ctx.lineTo(-w * 0.34, hipY + 4);
      ctx.closePath();
      ctx.fill();
      // pecs
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.ellipse(-7, shoulderY + 11, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(7, shoulderY + 11, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // tank top straps
      ctx.fillStyle = st.outfit;
      ctx.fillRect(-w * 0.28, hipY - 2, w * 0.56, 8);
    } else if (e.kind === "influencer") {
      ctx.fillStyle = st.skin;
      roundRect(ctx, -w * 0.32, hipY - 2, w * 0.64, Math.abs(hipY - shoulderY) - 2, 8);
      ctx.fillStyle = st.outfit;
      roundRect(ctx, -w * 0.36, shoulderY + 6, w * 0.72, 12, 5);
      // ponytail
      ctx.fillStyle = "#4a2a19";
      ctx.beginPath();
      ctx.ellipse(-w * 0.5, headY + 4, 5, 11, 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = st.skin;
      roundRect(ctx, -w * 0.36, hipY - 2, w * 0.72, Math.abs(hipY - shoulderY) - 2, 9);
      ctx.fillStyle = st.outfit;
      roundRect(ctx, -w * 0.4, shoulderY + 8, w * 0.8, 14, 6);
    }

    // arms
    const armW = e.kind === "bodybuilder" ? w * 0.26 : w * 0.18;
    limb(ctx, -w * 0.45, shoulderY + 6, -w * 0.62, shoulderY + 26, armW, st.skin);
    limb(ctx, w * 0.45, shoulderY + 6, w * 0.66, shoulderY + 24, armW, st.skin);
    if (e.kind === "bodybuilder") {
      circle(ctx, -w * 0.58, shoulderY + 12, w * 0.2, st.skin);
      circle(ctx, w * 0.58, shoulderY + 12, w * 0.2, st.skin);
    }

    // head
    circle(ctx, 0, headY, h * 0.125, st.skin);
    // hair / cap
    if (e.kind === "influencer") {
      ctx.fillStyle = "#4a2a19";
      ctx.beginPath();
      ctx.arc(0, headY - 1, h * 0.13, Math.PI * 1.02, Math.PI * 2.02);
      ctx.fill();
    } else if (e.kind === "trainer") {
      ctx.fillStyle = "#35d07f";
      ctx.beginPath();
      ctx.arc(0, headY - 1, h * 0.132, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0, headY - 3, h * 0.17, 4);
    } else {
      ctx.fillStyle = "#2b1d14";
      ctx.beginPath();
      ctx.arc(0, headY - 1, h * 0.13, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
    }

    // face - smug grin
    ctx.fillStyle = "#1a1420";
    circle(ctx, 4, headY - 1, 1.8, "#1a1420");
    circle(ctx, -3, headY - 1, 1.8, "#1a1420");
    ctx.strokeStyle = "#6b2a2a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(2, headY + 4, 3.4, 0.15, Math.PI - 0.3);
    ctx.stroke();

    ctx.restore();

    // health bar
    if (e.hp < e.maxHp) {
      const bw = 34;
      const bx = e.x - bw / 2;
      const by = e.y - e.h - 14;
      ctx.fillStyle = "rgba(8, 10, 20, 0.75)";
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = "#ff5f6d";
      ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
    }
  }

  syncHUD() {
    const p = this.player;
    const hud = this.hud;
    if (!p || !hud.fillBar) return;
    const pct = Math.round((p.fill / p.maxFill) * 100);
    hud.fillBar.style.width = `${clamp((p.fill / p.maxFill) * 100, 0, 100)}%`;
    hud.fillText.textContent = `${pct}%`;
    hud.hpBar.style.width = `${clamp((p.hp / p.maxHp) * 100, 0, 100)}%`;
    if (hud.hpText) hud.hpText.textContent = `${Math.max(0, Math.round(p.hp))}`;
    hud.scoreText.textContent = `${Math.round(this.score)}`;
    hud.goalText.textContent = `${Math.min(99, Math.round((p.x / this.finishX) * 100))}%`;
    hud.lowTag.classList.toggle("hidden", !(p.fill < 5 && p.grounded));
    hud.attackBtn.classList.toggle("low", p.fill < 5);
  }
}
