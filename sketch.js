// FAIRYLAB / 001 — MELT
// Performance Edition
let particles = [], ice = [], stars = [];
let particleCount = 10000, scatter = 0;
let iceLife = 20, iceSize = 1.1, iceCount = 5;
let time = 0, pointerX = 0;
let breathDuration = 4, starIntensity = 0.45, smallStarIntensity = 0.60;
function musicBreath(phase = 0) {
  const audio = document.getElementById('audio');
  const t = audio ? audio.currentTime : 0;
  return (1 - Math.cos(2 * Math.PI * t / breathDuration + phase)) / 2;
}
let bg, starLayer, typeLayer;
let sprites = [], reflection = [];
const LUT = 2048;
const fadeTable = new Float32Array(LUT + 1);
const spreadTable = new Float32Array(LUT + 1);

function setup() {
  pixelDensity(3);
  const canvas = createCanvas(540, 720);
  if (document.getElementById("stage")) canvas.parent("stage");
  bg = createGraphics(width, height);
  createBackground();
  starLayer = createGraphics(width, height);
  drawStar();
  typeLayer = createGraphics(width, height);
  drawTypography();
  for (let i = 0; i <= LUT; i++) {
    let t = i / LUT;
    fadeTable[i] = Math.pow(Math.sin(Math.PI * t), 0.65);
    spreadTable[i] = 0.12 * Math.pow(Math.abs(2 * t - 1), 3);
  }
  createSprites();
  for (let i = 0; i < particleCount; i++) particles.push(createParticle(true));
  for (let i = 0; i < 260; i++) stars.push({x: random(width), y: random(height), size: random(0.4, 2.4), phase: random(TWO_PI)});
  for (let k = 0; k < 24; k++) reflection.push(new Float32Array(81));
  const el = canvas.elt;
  el.style.touchAction = "pan-y";
  function position(e) {
    const r = el.getBoundingClientRect();
    pointerX = (e.clientX - r.left) * width / r.width;
  }
  el.addEventListener("pointermove", position);
  el.addEventListener("pointerdown", e => {
    position(e);
    melt();
    window.startMeltMusic?.();
  });
}

function draw() {
  let dt = Math.max(0, deltaTime / 1000);
  time += dt;
  image(bg, 0, 0);
  let target = constrain(pointerX / width, 0, 1);
  scatter = lerp(scatter, target, 1 - Math.pow(0.965, dt * 60));
  let active = [];
  for (let k = 0; k < 24; k++) {
    for (let i = 0; i <= 80; i++) reflection[k][i] = Math.sin(i * 0.07 + k + time * 0.3) * 1.7;
  }
  for (let z of ice) {
    z.age += dt;
    if (z.age >= 0 && z.age < z.life) {
      drawIce(z);
      let r = z.w + 25;
      active.push({x: z.x, y: z.y, amp: Math.sin(Math.PI * z.age / z.life), inv: 1 / (r * r), limit: 9 * r * r});
    }
  }
  ice = ice.filter(z => z.age < z.life);
  drawParticles(dt, active);
  const pulse = musicBreath();
  push();
  tint(255, 255 * (1 - starIntensity + starIntensity * pulse));
  image(starLayer, 0, 0);
  pop();
  const ctx = drawingContext;
  ctx.save();
  const radius = 65 + 65 * starIntensity * pulse;
  const halo = ctx.createRadialGradient(270, 126, 0, 270, 126, radius);
  halo.addColorStop(0, `rgba(255,231,195,${starIntensity * pulse * 0.5})`);
  halo.addColorStop(1, 'rgba(255,231,195,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(270-radius, 126-radius, radius*2, radius*2);
  ctx.restore();
  drawStars();
  image(typeLayer, 0, 0);
}

function createSprites() {
  const colors = ["#D6E8FF", "#FFE0B4"];
  for (const color of colors) {
    let group = [];
    for (let j = 0; j <= 12; j++) {
      let d = 0.5 + j * 0.25;
      let c = document.createElement("canvas");
      c.width = 12;
      c.height = 12;
      let ctx = c.getContext("2d");
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(6, 6, d, 0, Math.PI * 2);
      ctx.fill();
      group.push(c);
    }
    sprites.push(group);
  }
}

function createBackground() {
  let ctx = bg.drawingContext;
  let gradient = ctx.createLinearGradient(0, 0, 400, height);
  gradient.addColorStop(0, "#071329");
  gradient.addColorStop(0.55, "#233452");
  gradient.addColorStop(1, "#62536E");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  let light = ctx.createRadialGradient(270, 350, 0, 270, 350, 270);
  light.addColorStop(0, "rgba(127,164,225,0.15)");
  light.addColorStop(1, "rgba(127,164,225,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
}

function createParticle(initial = false) {
  let t = random();
  let w = (8 + 175 * t) * (0.8 + 0.2 * pow(sin(t * PI * 4), 2));
  let lifespan = random(4, 16);
  return {
    x: 270 + (random() + random() - 1) * w,
    y: 145 + t * 400,
    dx: random(-210, 210), dy: random(-170, 170),
    age: initial ? random(lifespan) : 0, life: lifespan,
    phase: random(TWO_PI), speed: random(0.2, 0.8),
    size: 0.5 + pow(random(), 3) * 3, alpha: random(0.25, 0.95),
    gold: random() < 0.28
  };
}

function drawParticles(dt, active) {
  const ctx = drawingContext;
  ctx.save();
  let links = [];
  for (let i = 0; i < particles.length; i++) {
    let p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles[i] = createParticle();
      continue;
    }
    let j = Math.min(LUT, Math.floor(p.age / p.life * LUT));
    let a = fadeTable[j] * p.alpha;
    let spread = scatter + spreadTable[j];
    let angle = time * p.speed + p.phase;
    let x = p.x + p.dx * spread + Math.sin(angle) * 5;
    let y = p.y + p.dy * spread + Math.cos(angle) * 5;
    let local = 0;
    for (let z of active) {
      let dx = x - z.x, dy = y - z.y;
      let d2 = dx * dx + dy * dy;
      if (d2 > z.limit) continue;
      let v = z.amp * Math.exp(-d2 * z.inv);
      if (v > local) local = v;
    }
    y += local * 40;
    a *= 1 - local * 0.65;
    ctx.globalAlpha = a;
    let spriteIndex = Math.max(0, Math.min(12, Math.round((p.size - 0.5) * 4)));
    let sprite = sprites[p.gold ? 1 : 0][spriteIndex];
    ctx.drawImage(sprite, x - 3, y - 3, 6, 6);
    if (i % 95 === 0) links.push({x, y});
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(218,232,255,0.0784)";
  ctx.lineWidth = 0.45;
  for (let i = 1; i < links.length; i++) {
    let p = links[i], q = links[i - 1];
    let dx = p.x - q.x, dy = p.y - q.y;
    if (dx * dx + dy * dy < 4225) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function melt() {
  for (let i = 0; i < iceCount; i++) {
    let t = random(0.04, 0.65);
    let lines = [];
    for (let j = 0; j < 24; j++) lines.push(random(-1, 1));
    ice.push({
      x: 270 + random(-1, 1) * (15 + 150 * t),
      y: 145 + t * 400 - 30,
      age: -random(0, 0.9),
      life: iceLife * random(0.8, 1.25),
      w: random(22, 55) * iceSize,
      len: random(115, 215) * iceSize,
      phase: random(TWO_PI),
      lines: lines
    });
  }
}

function drawIce(z) {
  let t = z.age / z.life;
  let m = min(1, t * 4);
  let fade = pow(sin(PI * t), 0.8);
  let wide = z.w * sqrt(m), len = z.len * m;
  if (wide <= 0 || len <= 0) return;
  let pts = [];
  for (let k = 0; k <= 80; k++) {
    let u = k / 80;
    let y = z.y + u * len + t * t * 20;
    let x = z.x + sin(u * 5 + z.phase + time * 0.3) * wide * 0.65 * u + sin(u * 11 + z.phase) * wide * 0.16;
    let w = wide * pow(sin(PI * u), 0.65) * (0.75 + 0.25 * sin(u * 17 + z.phase + time * 0.4));
    pts.push({x, y, w});
  }
  let ctx = drawingContext;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    let p = pts[i];
    if (i === 0) ctx.moveTo(p.x - p.w, p.y);
    else ctx.lineTo(p.x - p.w, p.y);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    let p = pts[i];
    ctx.lineTo(p.x + p.w, p.y);
  }
  ctx.closePath();
  let gradient = ctx.createLinearGradient(z.x - wide, z.y, z.x + wide, z.y + len * 0.25);
  gradient.addColorStop(0, "rgba(209,240,255,0.03)");
  gradient.addColorStop(0.17, "rgba(220,245,255,0.48)");
  gradient.addColorStop(0.24, "rgba(175,207,240,0.08)");
  gradient.addColorStop(0.47, "rgba(143,185,220,0.12)");
  gradient.addColorStop(0.67, "rgba(224,200,240,0.22)");
  gradient.addColorStop(0.83, "rgba(240,250,255,0.6)");
  gradient.addColorStop(1, "rgba(175,215,255,0.04)");
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.clip();
  for (let k = 0; k < z.lines.length; k++) {
    let f = z.lines[k];
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      let p = pts[i];
      let x = p.x + p.w * f + reflection[k][i];
      if (i === 0) ctx.moveTo(x, p.y);
      else ctx.lineTo(x, p.y);
    }
    if (k % 4 === 0) ctx.strokeStyle = "rgba(241,221,248,0.19)";
    else ctx.strokeStyle = "rgba(224,246,255,0.09)";
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar() {
  glow(270, 126, 65, 255, 231, 195, 0.32);
  glow(270, 126, 14, 255, 255, 239, 0.9);
  let ctx = starLayer.drawingContext;
  ctx.save();
  ctx.translate(270, 126);
  ctx.fillStyle = "#FFF8E5";
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.quadraticCurveTo(2, -3, 16, 0);
  ctx.quadraticCurveTo(2, 3, 0, 25);
  ctx.quadraticCurveTo(-2, 3, -16, 0);
  ctx.quadraticCurveTo(-2, -3, 0, -25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function glow(x, y, radius, r, g, b, a) {
  let ctx = starLayer.drawingContext;
  ctx.save();
  let gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${r},${g},${b},${a})`);
  gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawStars() {
  const ctx = drawingContext;
  ctx.save();
  ctx.fillStyle = "#E6EEFF";
  for (let p of stars) {
    ctx.globalAlpha = 0.10 + 0.30 * (1 - smallStarIntensity + smallStarIntensity * musicBreath(p.phase));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTypography() {
  let g = typeLayer;
  g.noStroke();
  g.fill("#E5E0E9");
  g.textAlign(CENTER, BASELINE);
  g.textFont("monospace");
  g.textSize(10);
  g.text("F A I R Y L A B   /   0 0 1", 270, 42);
  g.textFont("Baskerville");
  g.textSize(48);
  g.text("M E L T", 270, 650);
  g.textFont("monospace");
  g.textSize(10);
  g.text("DECEMBER 2026", 270, 685);
}

function keyPressed() {
  if (key === "s" || key === "S") saveCanvas("FAIRYLAB_MELT", "png");
}
