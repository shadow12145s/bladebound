/**
 * BLADEBOUND v2.0 — Procedural PBR Texture Generator (zero external downloads)
 *
 * Generates stylized diffuse + bump CanvasTextures for stone masonry, meadow
 * grass, citadel marble, wood crates, gold filigree, and soft radial sprites.
 */
import * as THREE from '../vendor/three.module.js';

const cache = new Map();

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getGrassTextures(topHex = '#4a9e52') {
  const key = `grass:${topHex}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 256);
  const b = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  const rand = seeded(101);

  ctx.fillStyle = topHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Soft mossy patches
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256, y = rand() * 256, r = 10 + rand() * 26;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const bright = rand() > 0.5;
    g.addColorStop(0, bright ? 'rgba(130, 224, 118, 0.28)' : 'rgba(26, 78, 36, 0.30)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Crisp grass blade flecks + wildflowers
  for (let i = 0; i < 320; i++) {
    const x = rand() * 256, y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(154,238,130,0.36)' : 'rgba(24,72,30,0.32)';
    ctx.fillRect(x, y, 2, 6 + rand() * 6);
    bctx.fillStyle = rand() > 0.5 ? '#c0c0c0' : '#4a4a4a';
    bctx.fillRect(x, y, 2, 6);
  }
  for (let i = 0; i < 14; i++) {
    const x = rand() * 256, y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? '#fff3a8' : '#b8f4ff';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const out = {
    map: finalizeTex(c, { repeatX: 2, repeatY: 2 }),
    bumpMap: finalizeTex(b, { repeatX: 2, repeatY: 2, srgb: false }),
  };
  cache.set(key, out);
  return out;
}

export function getStoneTextures(baseHex = '#4b5668', accentHex = '#5ce1e6') {
  const key = `stone:${baseHex}:${accentHex}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 256);
  const b = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  const rand = seeded(209);

  ctx.fillStyle = '#1b202b';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#222222';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;
  const baseCol = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset + 3;
      const y = r * bh + 3;
      const w = bw - 6;
      const h = bh - 6;
      const tint = 0.88 + rand() * 0.24;
      const cr = Math.min(255, Math.round(baseCol.r * 255 * tint));
      const cg = Math.min(255, Math.round(baseCol.g * 255 * tint));
      const cb = Math.min(255, Math.round(baseCol.b * 255 * tint));
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x, y, w, h);

      // Top highlight bevel
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, w, 4);
      // Bottom shade bevel
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y + h - 4, w, 4);

      bctx.fillStyle = '#b8b8b8';
      bctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
  }

  // Fine mineral grain
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256, y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  const out = {
    map: finalizeTex(c, { repeatX: 2, repeatY: 1 }),
    bumpMap: finalizeTex(b, { repeatX: 2, repeatY: 1, srgb: false }),
  };
  cache.set(key, out);
  return out;
}

export function getWoodTextures() {
  const key = 'wood';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(128, 128);
  const b = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  const rand = seeded(313);

  ctx.fillStyle = '#7e5233';
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 4; i++) {
    const y = i * 32;
    ctx.fillStyle = `rgba(0,0,0,0.35)`;
    ctx.fillRect(0, y, 128, 2);
    bctx.fillStyle = '#242424';
    bctx.fillRect(0, y, 128, 3);
    for (let j = 0; j < 28; j++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,210,165,0.09)' : 'rgba(40,18,6,0.12)';
      ctx.fillRect(0, y + 2 + rand() * 28, 128, 1 + rand() * 2);
    }
  }
  const out = {
    map: finalizeTex(c),
    bumpMap: finalizeTex(b, { srgb: false }),
  };
  cache.set(key, out);
  return out;
}

export function getGlowSpriteTexture() {
  const key = 'glow';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getContactShadowTexture() {
  const key = 'shadow';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** Generate a rich equirectangular sky/studio environment map for PBR metals. */
export function buildSkyEnvMap(renderer, skyTop = '#1b3b5a', skyHorizon = '#7fb8c9', accent = '#5ce1e6') {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, skyTop);
  g.addColorStop(0.45, skyHorizon);
  g.addColorStop(0.52, '#ffffff');
  g.addColorStop(0.58, accent);
  g.addColorStop(1.0, '#10141c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Soft overhead studio glow strips
  const s = ctx.createRadialGradient(84, 34, 4, 84, 34, 52);
  s.addColorStop(0, 'rgba(255,250,225,0.95)');
  s.addColorStop(1, 'rgba(255,250,225,0)');
  ctx.fillStyle = s;
  ctx.fillRect(32, 0, 104, 86);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (renderer && typeof THREE.PMREMGenerator === 'function') {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const rt = pmrem.fromEquirectangular(tex);
      tex.dispose();
      pmrem.dispose();
      return { texture: rt.texture, dispose: () => rt.dispose() };
    } catch { /* fallback to raw equirectangular */ }
  }
  return { texture: tex, dispose: () => tex.dispose() };
}
