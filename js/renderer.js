import { WORLD } from "./model.js";

const TAU = Math.PI * 2;
const SOURCE_SIZE = 512;

const ASSET_PATHS = Object.freeze({
  master: "./assets/catopuss/catopuss_v2_master.png",
  body: "./assets/catopuss/catopuss_v2_motion_body_base.png",
  glow: "./assets/catopuss/catopuss_v2_motion_body_glow.png",
  eyes: "./assets/catopuss/catopuss_v2_motion_eyes_base.png",
  pupils: "./assets/catopuss/catopuss_v2_motion_pupils.png",
  left: "./assets/catopuss/catopuss_v2_motion_tentacles_left.png",
  right: "./assets/catopuss/catopuss_v2_motion_tentacles_right.png"
});

const PALETTES = Object.freeze({
  standard: {
    waterTop: "#26376a",
    waterMid: "#182952",
    waterDeep: "#0b122d",
    distant: "#28355d",
    distantLine: "#0a0d1d",
    sand: "#806e8f",
    sandLight: "#a893af",
    rock: "#3c4166",
    rockLight: "#5e648a",
    outline: "#070918",
    kelp: "#176d73",
    kelpLight: "#3cb9a5",
    coral: "#b64f7e",
    coralLight: "#ef8c9c",
    cyan: "#62e6dd",
    violet: "#9a7cff",
    amber: "#f4c867",
    cream: "#fff7d5",
    white: "#f7f8ff",
    shadow: "rgba(3,5,16,0.52)"
  },
  highContrast: {
    waterTop: "#2a3d78",
    waterMid: "#101d46",
    waterDeep: "#050818",
    distant: "#26315e",
    distantLine: "#000000",
    sand: "#8f7a9c",
    sandLight: "#c1acc8",
    rock: "#394165",
    rockLight: "#7882ad",
    outline: "#000000",
    kelp: "#087f7b",
    kelpLight: "#6affdf",
    coral: "#c74378",
    coralLight: "#ff9ca7",
    cyan: "#79fff3",
    violet: "#b5a1ff",
    amber: "#ffe477",
    cream: "#ffffff",
    white: "#ffffff",
    shadow: "rgba(0,0,0,0.72)"
  }
});

const ARM_FIELDS = Object.freeze([
  { side: -1, root: [0.46, 0.54], tip: [0.13, 0.61], width: 0.12 },
  { side: -1, root: [0.47, 0.59], tip: [0.18, 0.82], width: 0.13 },
  { side: -1, root: [0.49, 0.64], tip: [0.34, 0.95], width: 0.12 },
  { side: -1, root: [0.50, 0.67], tip: [0.46, 0.98], width: 0.11 },
  { side: 1, root: [0.50, 0.67], tip: [0.54, 0.98], width: 0.11 },
  { side: 1, root: [0.51, 0.64], tip: [0.66, 0.95], width: 0.12 },
  { side: 1, root: [0.53, 0.59], tip: [0.82, 0.82], width: 0.13 },
  { side: 1, root: [0.54, 0.54], tip: [0.87, 0.61], width: 0.12 }
]);

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load required asset: ${url}`));
    image.src = url;
  });
}

export async function loadCatopussAssets() {
  const entries = await Promise.all(
    Object.entries(ASSET_PATHS).map(async ([key, path]) => [key, await loadImage(path)])
  );
  const assets = Object.fromEntries(entries);
  for (const [name, image] of Object.entries(assets)) {
    if (image.naturalWidth !== 512 || image.naturalHeight !== 512) {
      throw new Error(`${name} must be a registered 512 × 512 PNG layer.`);
    }
  }
  return assets;
}

function createCanvas(size = SOURCE_SIZE) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function triangleMatrix(s0, s1, s2, d0, d1, d2) {
  const denom = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
  if (Math.abs(denom) < 0.00001) return null;
  return {
    a: (d0.x * (s1.y - s2.y) + d1.x * (s2.y - s0.y) + d2.x * (s0.y - s1.y)) / denom,
    b: (d0.y * (s1.y - s2.y) + d1.y * (s2.y - s0.y) + d2.y * (s0.y - s1.y)) / denom,
    c: (d0.x * (s2.x - s1.x) + d1.x * (s0.x - s2.x) + d2.x * (s1.x - s0.x)) / denom,
    d: (d0.y * (s2.x - s1.x) + d1.y * (s0.x - s2.x) + d2.y * (s1.x - s0.x)) / denom,
    e: (d0.x * (s1.x * s2.y - s2.x * s1.y) + d1.x * (s2.x * s0.y - s0.x * s2.y) + d2.x * (s0.x * s1.y - s1.x * s0.y)) / denom,
    f: (d0.y * (s1.x * s2.y - s2.x * s1.y) + d1.y * (s2.x * s0.y - s0.x * s2.y) + d2.y * (s0.x * s1.y - s1.x * s0.y)) / denom
  };
}

function drawTriangle(ctx, image, s0, s1, s2, d0, d1, d2) {
  const matrix = triangleMatrix(s0, s1, s2, d0, d1, d2);
  if (!matrix) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.lineTo(d2.x, d2.y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

function drawWarpedImage(ctx, image, warp, grid) {
  const step = SOURCE_SIZE / grid;
  for (let row = 0; row < grid; row += 1) {
    for (let column = 0; column < grid; column += 1) {
      const x0 = column * step;
      const y0 = row * step;
      const x1 = (column + 1) * step;
      const y1 = (row + 1) * step;
      const s00 = { x: x0, y: y0 };
      const s10 = { x: x1, y: y0 };
      const s01 = { x: x0, y: y1 };
      const s11 = { x: x1, y: y1 };
      const d00 = warp(x0, y0);
      const d10 = warp(x1, y0);
      const d01 = warp(x0, y1);
      const d11 = warp(x1, y1);
      drawTriangle(ctx, image, s00, s10, s11, d00, d10, d11);
      drawTriangle(ctx, image, s00, s11, s01, d00, d11, d01);
    }
  }
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const denom = abx * abx + aby * aby || 1;
  const t = clamp((apx * abx + apy * aby) / denom);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return { distance: Math.hypot(px - cx, py - cy), t, tangentX: abx, tangentY: aby };
}

function armWarpFunction(state, side) {
  const time = state.time;
  const movement = Math.hypot(state.cat.vx, state.cat.vy);
  const reduced = state.settings.reducedMotion;
  const maxShift = reduced ? 6 : 18;

  return (x, y) => {
    const nx = x / SOURCE_SIZE;
    const ny = y / SOURCE_SIZE;
    let dx = 0;
    let dy = 0;

    for (const field of ARM_FIELDS) {
      if (field.side !== side) continue;
      const arm = state.cat.arms[ARM_FIELDS.indexOf(field)];
      const ax = field.root[0];
      const ay = field.root[1];
      const bx = field.tip[0];
      const by = field.tip[1];
      const sample = distanceToSegment(nx, ny, ax, ay, bx, by);
      const influence = Math.exp(-Math.pow(sample.distance / field.width, 2) * 2.4) * smoothstep(sample.t);
      if (influence < 0.002) continue;

      const tangentLength = Math.hypot(sample.tangentX, sample.tangentY) || 1;
      const tx = sample.tangentX / tangentLength;
      const ty = sample.tangentY / tangentLength;
      const px = -ty;
      const py = tx;
      const role = arm.role;
      const phase = arm.phase + sample.t * 3.4;
      const wave = Math.sin(phase + time * (role === "push" ? 1.8 : 1.05));
      const asymmetry = 0.72 + arm.id * 0.035;
      const activity = arm.activity * asymmetry;

      let lateral = wave * (4 + 10 * activity) * (0.25 + sample.t * 0.75);
      let longitudinal = Math.sin(phase * 0.65) * arm.reach * 11 * sample.t;

      if (role === "probe") {
        longitudinal += arm.reach * 19 * sample.t * sample.t;
        lateral *= 0.58;
      } else if (role === "anchor") {
        lateral *= 1 - sample.t * 0.78;
        longitudinal -= arm.contact * 7 * (1 - sample.t);
      } else if (role === "push") {
        longitudinal += arm.contact * 14 * (1 - sample.t) - arm.contact * 5 * sample.t;
        lateral *= 0.62;
      } else if (role === "curl" || role === "groom") {
        lateral += Math.sin(phase * 1.4 + arm.id) * arm.curl * 16 * sample.t * sample.t;
        longitudinal -= arm.curl * 8 * sample.t;
      } else if (role === "trail") {
        lateral += Math.sin(phase + movement * 0.006) * Math.min(11, movement * 0.035) * sample.t;
        longitudinal -= Math.min(10, movement * 0.025) * sample.t;
      } else if (role === "hold") {
        lateral *= 0.45;
        longitudinal += arm.reach * 10 * sample.t;
      }

      dx += (px * lateral + tx * longitudinal) * influence;
      dy += (py * lateral + ty * longitudinal) * influence;
    }

    const rootBreath = Math.sin(time * 1.35 + nx * 5.2) * 1.2 * (1 - ny);
    return {
      x: x + clamp(dx + rootBreath, -maxShift, maxShift),
      y: y + clamp(dy + Math.sin(time * 1.1 + nx * 4) * 0.8, -maxShift, maxShift)
    };
  };
}

function bodyWarpFunction(state) {
  const time = state.time;
  const ear = state.cat.earTwitch;
  const earPulse = ear > 0 ? Math.sin(Math.PI * ear) : 0;
  const reduced = state.settings.reducedMotion;
  return (x, y) => {
    const nx = x / SOURCE_SIZE;
    const ny = y / SOURCE_SIZE;
    let dx = Math.sin(time * 1.2 + ny * 2.5) * (reduced ? 0.35 : 1.1) * (1 - ny);
    let dy = Math.sin(time * 1.45 + nx * 2.2) * (reduced ? 0.3 : 0.9) * (1 - ny * 0.65);

    const leftEar = Math.exp(-((nx - 0.34) ** 2 + (ny - 0.18) ** 2) / 0.012);
    const rightEar = Math.exp(-((nx - 0.66) ** 2 + (ny - 0.18) ** 2) / 0.012);
    dx += (-leftEar + rightEar) * earPulse * (reduced ? 1.5 : 5.5);
    dy -= (leftEar + rightEar) * earPulse * (reduced ? 1.2 : 4.2);
    return { x: x + dx, y: y + dy };
  };
}

function drawRoundedPolygon(ctx, points, fill, stroke, width = 5) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export class ReefRenderer {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!this.ctx) throw new Error("Canvas 2D is unavailable on this device.");
    this.assets = assets;
    this.leftCanvas = createCanvas();
    this.rightCanvas = createCanvas();
    this.bodyCanvas = createCanvas();
    this.camera = { x: 930, y: 820, zoom: 1 };
    this.viewport = { width: 1, height: 1, dpr: 1 };
    this.lastWidth = 0;
    this.lastHeight = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (width === this.lastWidth && height === this.lastHeight) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.lastWidth = width;
    this.lastHeight = height;
    this.viewport = { width: rect.width, height: rect.height, dpr };
  }

  worldToScreen(x, y, parallax = 1) {
    return {
      x: this.viewport.width / 2 + (x - this.camera.x * parallax) * this.camera.zoom,
      y: this.viewport.height / 2 + (y - this.camera.y * parallax) * this.camera.zoom
    };
  }

  screenToWorld(x, y) {
    return {
      x: (x - this.viewport.width / 2) / this.camera.zoom + this.camera.x,
      y: (y - this.viewport.height / 2) / this.camera.zoom + this.camera.y
    };
  }

  updateCamera(state, dt) {
    const targetX = clamp(state.cat.x + state.cat.vx * 0.55, this.viewport.width / 4, WORLD.width - this.viewport.width / 4);
    const targetY = clamp(state.cat.y - 40 + state.cat.vy * 0.28, 340, WORLD.height - 250);
    const response = 1 - Math.exp(-2.2 * dt);
    this.camera.x = mix(this.camera.x, targetX, response);
    this.camera.y = mix(this.camera.y, targetY, response);
    const targetZoom = clamp(Math.min(this.viewport.width / 980, this.viewport.height / 730), 0.58, 1.02);
    this.camera.zoom = mix(this.camera.zoom, targetZoom, 1 - Math.exp(-1.8 * dt));
  }

  render(state, dt = 1 / 60) {
    this.resize();
    this.updateCamera(state, dt);
    const ctx = this.ctx;
    const dpr = this.viewport.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    const palette = state.settings.highContrast ? PALETTES.highContrast : PALETTES.standard;

    this.drawWater(ctx, state, palette);
    this.drawDistantReef(ctx, state, palette);
    this.drawTerrain(ctx, state, palette);
    this.drawWorldObjects(ctx, state, palette, false);
    this.drawEffects(ctx, state, palette, false);
    this.drawCatopuss(ctx, state, palette);
    this.drawWorldObjects(ctx, state, palette, true);
    this.drawEffects(ctx, state, palette, true);
    this.drawForeground(ctx, state, palette);
  }

  drawWater(ctx, state, p) {
    ctx.fillStyle = p.waterDeep;
    ctx.fillRect(0, 0, this.viewport.width, this.viewport.height);

    const bands = [p.waterTop, p.waterMid, p.waterDeep];
    for (let i = 0; i < 3; i += 1) {
      const top = (this.viewport.height / 3) * i;
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, top, this.viewport.width, this.viewport.height / 3 + 2);
    }

    ctx.save();
    ctx.globalAlpha = state.settings.reducedGlow ? 0.08 : 0.14;
    ctx.strokeStyle = p.cyan;
    ctx.lineWidth = 3;
    for (let i = -2; i < 8; i += 1) {
      const y = 60 + i * 100 + Math.sin(state.time * 0.4 + i) * 18;
      ctx.beginPath();
      for (let x = -20; x <= this.viewport.width + 20; x += 32) {
        const waveY = y + Math.sin(x * 0.014 + state.time * 0.6 + i) * 10;
        if (x < 0) ctx.moveTo(x, waveY); else ctx.lineTo(x, waveY);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDistantReef(ctx, state, p) {
    const baseY = this.viewport.height * 0.73;
    for (let layer = 0; layer < 2; layer += 1) {
      const parallax = layer === 0 ? 0.34 : 0.55;
      const offset = -(this.camera.x * parallax * this.camera.zoom) % 420;
      ctx.fillStyle = layer === 0 ? p.distant : p.rock;
      ctx.strokeStyle = p.distantLine;
      ctx.lineWidth = layer === 0 ? 4 : 5;
      ctx.beginPath();
      ctx.moveTo(-100, this.viewport.height + 20);
      for (let i = -1; i < 9; i += 1) {
        const x = offset + i * 420;
        const peak = baseY - layer * 35 - (i % 3) * 42;
        ctx.lineTo(x, baseY + 80);
        ctx.quadraticCurveTo(x + 90, peak, x + 190, baseY + 35);
        ctx.quadraticCurveTo(x + 290, peak - 30, x + 420, baseY + 75);
      }
      ctx.lineTo(this.viewport.width + 100, this.viewport.height + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  drawTerrain(ctx, state, p) {
    const left = this.screenToWorld(-120, 0).x;
    const right = this.screenToWorld(this.viewport.width + 120, 0).x;
    const step = 120;
    const points = [];
    for (let x = Math.floor(left / step) * step; x <= right + step; x += step) {
      const y = 1320 + Math.sin(x * 0.0042) * 55 + Math.sin(x * 0.011) * 22;
      const screen = this.worldToScreen(x, y);
      points.push([screen.x, screen.y]);
    }
    points.push([this.viewport.width + 80, this.viewport.height + 80], [-80, this.viewport.height + 80]);
    drawRoundedPolygon(ctx, points, p.sand, p.outline, 6);

    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = p.sandLight;
    ctx.lineWidth = 3;
    for (let x = Math.floor(left / 180) * 180; x < right; x += 180) {
      const worldY = 1340 + Math.sin(x * 0.0042) * 55;
      const s = this.worldToScreen(x, worldY);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 38 * this.camera.zoom, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWorldObjects(ctx, state, p, foreground) {
    for (const object of state.objects) {
      const isForeground = object.type === "arch" || object.type === "coral";
      if (foreground !== isForeground) continue;
      const s = this.worldToScreen(object.x, object.y);
      const radius = object.radius * this.camera.zoom;
      if (s.x < -radius * 2 || s.x > this.viewport.width + radius * 2 || s.y < -radius * 2 || s.y > this.viewport.height + radius * 2) continue;
      this.drawObject(ctx, state, p, object, s.x, s.y, radius, foreground);
    }
  }

  drawObject(ctx, state, p, object, x, y, r, foreground) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, 6 * this.camera.zoom);
    ctx.strokeStyle = p.outline;

    if (object.type === "coral") {
      ctx.fillStyle = foreground ? p.coral : p.coralLight;
      const branches = [-0.72, -0.42, -0.1, 0.22, 0.58];
      for (let i = 0; i < branches.length; i += 1) {
        const bx = x + branches[i] * r * 0.68;
        const height = r * (0.65 + (i % 3) * 0.15);
        ctx.beginPath();
        ctx.moveTo(bx - r * 0.12, y + r * 0.35);
        ctx.quadraticCurveTo(bx - r * 0.15, y - height * 0.45, bx, y - height);
        ctx.quadraticCurveTo(bx + r * 0.16, y - height * 0.35, bx + r * 0.11, y + r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx, y - height * 0.56);
        ctx.lineTo(bx + (i % 2 ? -1 : 1) * r * 0.25, y - height * 0.72);
        ctx.stroke();
      }
    } else if (object.type === "bubblePlant") {
      ctx.fillStyle = p.kelp;
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.2, r * 0.65, r * 0.38, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 5; i += 1) {
        const angle = -Math.PI * 0.85 + i * 0.42;
        const bx = x + Math.cos(angle) * r * 0.58;
        const by = y - r * (0.1 + (i % 2) * 0.18);
        ctx.fillStyle = i % 2 ? p.cyan : p.cream;
        ctx.beginPath();
        ctx.arc(bx, by, r * (0.12 + (i % 3) * 0.025), 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    } else if (object.type === "shell") {
      ctx.fillStyle = p.amber;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.75, y + r * 0.3);
      ctx.quadraticCurveTo(x - r * 0.65, y - r * 0.8, x + r * 0.15, y - r * 0.72);
      ctx.quadraticCurveTo(x + r * 0.85, y - r * 0.4, x + r * 0.65, y + r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = Math.max(2, 4 * this.camera.zoom);
      ctx.beginPath();
      for (let a = 0; a < TAU * 2.4; a += 0.16) {
        const rr = r * 0.04 + a * r * 0.025;
        const px = x + Math.cos(a) * rr;
        const py = y - r * 0.12 + Math.sin(a) * rr * 0.74;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (object.type === "chime") {
      ctx.fillStyle = p.violet;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.58, y - r * 0.15);
      ctx.quadraticCurveTo(x, y - r * 0.92, x + r * 0.58, y - r * 0.15);
      ctx.lineTo(x + r * 0.38, y + r * 0.42);
      ctx.lineTo(x - r * 0.38, y + r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + r * 0.36);
      ctx.lineTo(x, y + r * 0.7);
      ctx.stroke();
      ctx.fillStyle = p.amber;
      ctx.beginPath();
      ctx.arc(x, y + r * 0.78, r * 0.13, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (object.type === "perch") {
      ctx.fillStyle = p.rock;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.95, y + r * 0.3);
      ctx.lineTo(x - r * 0.48, y - r * 0.28);
      ctx.lineTo(x + r * 0.38, y - r * 0.44);
      ctx.lineTo(x + r * 0.92, y + r * 0.2);
      ctx.lineTo(x + r * 0.62, y + r * 0.55);
      ctx.lineTo(x - r * 0.7, y + r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.rockLight;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.48, y - r * 0.28);
      ctx.lineTo(x + r * 0.38, y - r * 0.44);
      ctx.lineTo(x + r * 0.6, y - r * 0.05);
      ctx.lineTo(x - r * 0.22, y + r * 0.05);
      ctx.closePath();
      ctx.fill();
    } else if (object.type === "crystal") {
      const crystals = [-0.62, -0.25, 0.1, 0.45, 0.72];
      for (let i = 0; i < crystals.length; i += 1) {
        const cx = x + crystals[i] * r;
        const h = r * (0.75 + (i % 3) * 0.28);
        ctx.fillStyle = i % 2 ? p.cyan : p.violet;
        ctx.beginPath();
        ctx.moveTo(cx, y - h);
        ctx.lineTo(cx + r * 0.22, y + r * 0.4);
        ctx.lineTo(cx - r * 0.2, y + r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = p.cream;
        ctx.lineWidth = Math.max(1.5, 2.5 * this.camera.zoom);
        ctx.beginPath();
        ctx.moveTo(cx, y - h * 0.82);
        ctx.lineTo(cx + r * 0.06, y + r * 0.25);
        ctx.stroke();
        ctx.strokeStyle = p.outline;
        ctx.lineWidth = Math.max(3, 6 * this.camera.zoom);
      }
    } else if (object.type === "grotto") {
      ctx.fillStyle = p.rock;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0, Math.PI, TAU);
      ctx.lineTo(x + r, y + r * 0.25);
      ctx.lineTo(x - r, y + r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.waterDeep;
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.1, r * 0.55, r * 0.42, 0, Math.PI, TAU);
      ctx.lineTo(x + r * 0.55, y + r * 0.28);
      ctx.lineTo(x - r * 0.55, y + r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = p.rockLight;
      ctx.lineWidth = Math.max(2, 4 * this.camera.zoom);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * r * 0.25, y - r * 0.48);
        ctx.lineTo(x + i * r * 0.3, y - r * 0.32);
        ctx.stroke();
      }
    } else if (object.type === "arch") {
      ctx.fillStyle = p.coral;
      ctx.beginPath();
      ctx.arc(x, y, r, Math.PI, TAU);
      ctx.lineTo(x + r, y + r * 0.62);
      ctx.lineTo(x + r * 0.62, y + r * 0.62);
      ctx.arc(x, y + r * 0.12, r * 0.52, TAU, Math.PI, true);
      ctx.lineTo(x - r, y + r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = p.coralLight;
      ctx.lineWidth = Math.max(2, 4 * this.camera.zoom);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * r * 0.28, y - r * 0.42);
        ctx.lineTo(x + i * r * 0.18, y - r * 0.18);
        ctx.stroke();
      }
    } else if (object.type === "current") {
      ctx.strokeStyle = p.cyan;
      ctx.lineWidth = Math.max(3, 5 * this.camera.zoom);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        for (let j = 0; j <= 8; j += 1) {
          const px = x - r + j * (r * 2 / 8);
          const py = y + i * r * 0.22 + Math.sin(j * 0.9 + state.time * 1.4 + i) * r * 0.09;
          if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  renderCharacterLayers(state) {
    const grid = state.settings.reducedMotion ? 4 : 7;
    const leftCtx = this.leftCanvas.getContext("2d");
    const rightCtx = this.rightCanvas.getContext("2d");
    const bodyCtx = this.bodyCanvas.getContext("2d");
    leftCtx.clearRect(0, 0, SOURCE_SIZE, SOURCE_SIZE);
    rightCtx.clearRect(0, 0, SOURCE_SIZE, SOURCE_SIZE);
    bodyCtx.clearRect(0, 0, SOURCE_SIZE, SOURCE_SIZE);

    drawWarpedImage(leftCtx, this.assets.left, armWarpFunction(state, -1), grid);
    drawWarpedImage(rightCtx, this.assets.right, armWarpFunction(state, 1), grid);
    drawWarpedImage(bodyCtx, this.assets.body, bodyWarpFunction(state), state.settings.reducedMotion ? 3 : 5);

    bodyCtx.save();
    const glowAlpha = state.settings.reducedGlow ? state.cat.glow * 0.25 : state.cat.glow * 0.62;
    bodyCtx.globalAlpha = glowAlpha;
    bodyCtx.drawImage(this.assets.glow, 0, 0);
    bodyCtx.restore();

    const blinkPhase = state.cat.blink > 0 ? Math.sin(Math.PI * state.cat.blink) : 0;
    const eyeScale = 1 - blinkPhase * 0.84;
    bodyCtx.save();
    bodyCtx.translate(SOURCE_SIZE / 2, SOURCE_SIZE * 0.38);
    bodyCtx.scale(1, Math.max(0.12, eyeScale));
    bodyCtx.translate(-SOURCE_SIZE / 2, -SOURCE_SIZE * 0.38);
    bodyCtx.drawImage(this.assets.eyes, 0, 0);
    bodyCtx.restore();

    bodyCtx.save();
    bodyCtx.globalAlpha = Math.max(0.15, eyeScale);
    bodyCtx.translate(state.cat.gazeX * 6, state.cat.gazeY * 4);
    bodyCtx.translate(SOURCE_SIZE / 2, SOURCE_SIZE * 0.38);
    bodyCtx.scale(1, Math.max(0.18, eyeScale));
    bodyCtx.translate(-SOURCE_SIZE / 2, -SOURCE_SIZE * 0.38);
    bodyCtx.drawImage(this.assets.pupils, 0, 0);
    bodyCtx.restore();
  }

  drawCatopuss(ctx, state, p) {
    this.renderCharacterLayers(state);
    const c = state.cat;
    const s = this.worldToScreen(c.x, c.y + c.bodyBob);
    const worldSize = 360;
    const scale = worldSize * this.camera.zoom / SOURCE_SIZE;
    const turning = c.turnProgress < 1 ? Math.sin(Math.PI * c.turnProgress) : 0;
    const compression = 1 - turning * (state.settings.reducedMotion ? 0.12 : 0.29);
    const verticalStretch = 1 + Math.min(0.035, Math.hypot(c.vx, c.vy) / 8000);
    const rotation = c.lean * (state.settings.reducedMotion ? 0.025 : 0.065);

    ctx.save();
    ctx.translate(s.x, s.y + worldSize * this.camera.zoom * 0.34);
    ctx.scale(1, 0.34);
    ctx.fillStyle = p.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 0, worldSize * this.camera.zoom * 0.33, worldSize * this.camera.zoom * 0.18, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    const drawLayer = (canvas, alpha = 1) => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(rotation);
      ctx.scale(c.facing * scale * compression, scale * verticalStretch);
      ctx.globalAlpha = alpha;
      ctx.drawImage(canvas, -SOURCE_SIZE / 2, -SOURCE_SIZE / 2);
      ctx.restore();
    };

    const far = c.facing > 0 ? this.leftCanvas : this.rightCanvas;
    const near = c.facing > 0 ? this.rightCanvas : this.leftCanvas;
    drawLayer(far, 0.92);
    drawLayer(this.bodyCanvas, 1);
    drawLayer(near, 1);

    if (c.camouflage > 0.02) {
      ctx.save();
      ctx.globalAlpha = c.camouflage * 0.34;
      ctx.fillStyle = p.kelp;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 20 * this.camera.zoom, worldSize * this.camera.zoom * 0.34, worldSize * this.camera.zoom * 0.28, rotation, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEffects(ctx, state, p, foreground) {
    for (const effect of state.effects) {
      const isForeground = ["invitation", "discovery"].includes(effect.type);
      if (foreground !== isForeground) continue;
      const s = this.worldToScreen(effect.x, effect.y);
      const life = clamp(effect.life / 2);
      ctx.save();
      if (effect.type === "bubble") {
        ctx.globalAlpha = clamp(effect.life / 1.2);
        ctx.fillStyle = "rgba(247,248,255,0.12)";
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, effect.radius * this.camera.zoom, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else if (effect.type === "ring") {
        const radius = (1 - life) * 150 * this.camera.zoom + 20;
        ctx.globalAlpha = life;
        ctx.strokeStyle = p.amber;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, radius, 0, TAU);
        ctx.stroke();
      } else if (effect.type === "invitation") {
        const radius = (1 - life) * 70 + 18;
        ctx.globalAlpha = life;
        ctx.translate(s.x, s.y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 5;
        ctx.strokeRect(-radius / 2, -radius / 2, radius, radius);
      } else if (effect.type === "discovery") {
        ctx.globalAlpha = clamp(effect.life);
        ctx.fillStyle = p.amber;
        ctx.strokeStyle = p.outline;
        ctx.lineWidth = 4;
        const width = Math.max(130, effect.label.length * 9);
        ctx.beginPath();
        ctx.roundRect(s.x - width / 2, s.y - 28, width, 42, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.outline;
        ctx.font = "800 14px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(`Discovered: ${effect.label}`, s.x, s.y - 2);
      }
      ctx.restore();
    }

    if (foreground && state.invitation && state.time - state.invitation.createdAt < 7) {
      const s = this.worldToScreen(state.invitation.x, state.invitation.y);
      const pulse = 1 + Math.sin(state.time * 4.2) * 0.15;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.PI / 4);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = p.cream;
      ctx.lineWidth = 3;
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.restore();
    }
  }

  drawForeground(ctx, state, p) {
    const leftWorld = this.screenToWorld(-100, 0).x;
    const rightWorld = this.screenToWorld(this.viewport.width + 100, 0).x;
    ctx.save();
    ctx.lineCap = "round";
    for (let x = Math.floor(leftWorld / 260) * 260; x <= rightWorld; x += 260) {
      const base = this.worldToScreen(x, 1490);
      const height = (190 + ((x / 260) % 3) * 45) * this.camera.zoom;
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = Math.max(10, 22 * this.camera.zoom);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y + 40);
      ctx.quadraticCurveTo(base.x + Math.sin(state.time * 0.6 + x) * 25, base.y - height * 0.5, base.x + Math.sin(state.time * 0.45 + x) * 34, base.y - height);
      ctx.stroke();
      ctx.strokeStyle = p.kelp;
      ctx.lineWidth = Math.max(6, 14 * this.camera.zoom);
      ctx.stroke();
      ctx.strokeStyle = p.kelpLight;
      ctx.lineWidth = Math.max(2, 4 * this.camera.zoom);
      ctx.stroke();
    }
    ctx.restore();
  }
}
