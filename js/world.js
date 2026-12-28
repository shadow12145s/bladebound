/**
 * BLADEBOUND v2.0 — Procedural 3D Biome & Level Geometry Builder (Three.js r160)
 */
import * as THREE from '../vendor/three.module.js';
import { getGrassTextures, getStoneTextures, getGlowSpriteTexture, buildSkyEnvMap } from './textures.js';

function makeSkyTexture(topHex, horizonHex) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex || '#1b3b5a');
  g.addColorStop(0.65, horizonHex || '#7fb8c9');
  g.addColorStop(1, '#10141c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeProp(prop, level) {
  const g = new THREE.Group();
  g.position.set(prop.x, prop.y, prop.z != null ? prop.z : -3.4);

  if (prop.type === 'tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.5, 7),
      new THREE.MeshStandardMaterial({ color: 0x5c4030, roughness: 0.9 })
    );
    trunk.position.y = 1.25; trunk.castShadow = true;
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f8a4b, roughness: 0.72 });
    const leafTopMat = new THREE.MeshStandardMaterial({ color: 0x4db364, roughness: 0.68 });
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.3, 7), leafMat); c1.position.y = 2.7; c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.9, 7), leafTopMat); c2.position.y = 3.9; c2.castShadow = true;
    g.add(trunk, c1, c2);
    return g;
  }

  if (prop.type === 'brazier') {
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.22, 1.35, 6),
      new THREE.MeshStandardMaterial({ color: 0x3f4352, metalness: 0.72, roughness: 0.32 })
    );
    stand.position.y = 0.675;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.72, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    flame.position.y = 1.62;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getGlowSpriteTexture(), color: 0xff9f45, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.y = 1.7; halo.scale.set(2.4, 2.4, 1);
    const light = new THREE.PointLight(0xff9f45, 2.8, 13); light.position.set(0, 1.9, 1.0);
    g.add(stand, flame, halo, light);
    g.userData = { flame, light };
    return g;
  }

  if (prop.type === 'arch') {
    const { map, bumpMap } = getStoneTextures(level.biome === 'spire' ? '#5c4c76' : '#566075', level.accentColor);
    const stone = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.05, roughness: 0.72 });
    const rune = new THREE.MeshBasicMaterial({ color: level.accentColor || '#5ce1e6' });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.68, 4.5, 0.9), stone); l.position.set(-1.9, 2.25, 0);
    const r = l.clone(); r.position.x = 1.9;
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.75, 1.1), stone); top.position.set(0, 4.6, 0);
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.5, 0.94), rune); stripL.position.set(-1.9, 2.05, 0);
    const stripR = stripL.clone(); stripR.position.x = 1.9;
    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), rune); keystone.position.set(0, 4.6, 0.62);
    g.add(l, r, top, stripL, stripR, keystone);
    return g;
  }

  const { map, bumpMap } = getStoneTextures(level.biome === 'spire' ? '#5c4b75' : '#515b6d', level.accentColor);
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.04, roughness: 0.75 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.6, 0.8), mat); shaft.position.y = 2.3;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.36, 1.12), mat); cap.position.y = 4.66;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.86), new THREE.MeshBasicMaterial({ color: level.accentColor || '#5ce1e6' }));
  band.position.y = 3.2;
  g.add(shaft, cap, band);
  return g;
}

export function buildLevelWorld(scene, level, renderer = null) {
  const group = new THREE.Group();
  const skyTex = makeSkyTexture(level.skyTop, level.skyHorizon);
  scene.background = skyTex;
  const envHandle = buildSkyEnvMap(renderer, level.skyTop, level.skyHorizon, level.accentColor);
  scene.environment = envHandle.texture;
  scene.fog = new THREE.Fog(level.fogColor || '#5386a0', level.fogNear || 26, level.fogFar || 96);

  const hemi = new THREE.HemisphereLight(level.ambientColor || '#b8e4f5', level.groundColor || '#263038', 1.15);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(level.sunColor || '#ffe7b3', 1.68);
  sun.position.set(22, 34, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -48; sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 36; sun.shadow.camera.bottom = -28;
  group.add(sun);

  const rim = new THREE.DirectionalLight(level.accentColor || '#7ef9ff', 0.58);
  rim.position.set(-20, 14, -14);
  group.add(rim);

  const orb = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(), color: level.sunColor || '#fff2c2',
    transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  orb.position.set(42, 24, -44); orb.scale.set(22, 22, 1);
  group.add(orb);

  const mountainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(level.skyHorizon || '#466a7d').multiplyScalar(0.45),
    roughness: 0.95, metalness: 0.05,
  });
  for (let i = 0; i < 18; i++) {
    const h = 18 + (i % 4) * 8;
    const r = 10 + (i % 3) * 5;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mountainMat);
    peak.position.set(i * 11 - 24, h * 0.34 - 8, -24 - (i % 3) * 9);
    peak.rotation.y = i * 0.5;
    group.add(peak);
  }

  const grassTex = getGrassTextures(level.topColor || '#4a9e52');
  const stoneTex = getStoneTextures(level.groundColor || '#445063', level.accentColor || '#5ce1e6');
  const baseMat = new THREE.MeshStandardMaterial({ map: stoneTex.map, bumpMap: stoneTex.bumpMap, bumpScale: 0.055, roughness: 0.84 });
  const topMat = new THREE.MeshStandardMaterial({ map: grassTex.map, bumpMap: grassTex.bumpMap, bumpScale: 0.04, roughness: 0.74 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x6f7e99, roughness: 0.55, metalness: 0.2 });
  const movingMat = new THREE.MeshStandardMaterial({
    color: level.accentColor || '#5ce1e6', emissive: level.accentColor || '#5ce1e6', emissiveIntensity: 0.32,
    roughness: 0.28, metalness: 0.65,
  });

  const platformMeshes = [];
  const platforms = (level.platforms || []).map((raw) => {
    const d = raw.d != null ? raw.d : (raw.style === 'moving' ? 6.5 : 9.0);
    const z = raw.z != null ? raw.z : 0;
    const p = { ...raw, z, d, baseX: raw.x, baseY: raw.y, baseZ: z, _dx: 0, _dy: 0, _dz: 0 };
    const pg = new THREE.Group();
    const mat = p.style === 'moving' ? movingMat : baseMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, d), mat);
    body.position.set(p.w * 0.5, p.h * 0.5, 0);
    body.receiveShadow = true; body.castShadow = true;
    pg.add(body);
    if (p.style === 'grass') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.18, 0.32, d + 0.18), topMat);
      cap.position.set(p.w * 0.5, p.h - 0.1, 0); cap.receiveShadow = true;
      pg.add(cap);
    } else if (p.style === 'stone') {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.14, 0.22, d + 0.14), trimMat);
      trim.position.set(p.w * 0.5, p.h - 0.08, 0); trim.receiveShadow = true;
      pg.add(trim);
    }
    pg.position.set(p.x, p.y, z);
    group.add(pg);
    platformMeshes.push({ data: p, mesh: pg });
    return p;
  });

  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f5, metalness: 0.9, roughness: 0.2 });
  const hazards = (level.hazards || []).map((h) => {
    const hg = new THREE.Group();
    const hz = h.z != null ? h.z : 0;
    const hd = h.d != null ? h.d : 2.6;
    const cols = Math.max(2, Math.floor((h.w || 2) / 0.6));
    const rows = Math.max(1, Math.floor(hd / 1.1));
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < cols; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.74, 5), spikeMat);
        cone.position.set(
          h.x + (i + 0.5) * ((h.w || 2) / cols),
          h.y + 0.37,
          hz - hd * 0.5 + (r + 0.5) * (hd / rows)
        );
        hg.add(cone);
      }
    }
    group.add(hg);
    return { x: h.x, y: h.y, w: h.w || 2, h: 0.68, zMin: hz - hd * 0.5, zMax: hz + hd * 0.5, type: h.type || 'spikes' };
  });

  const flames = [];
  for (const prop of level.props || []) {
    const pm = makeProp(prop, level);
    group.add(pm);
    if (pm.userData && pm.userData.flame) flames.push(pm.userData);
  }

  const moteCount = 110;
  const pos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    pos[i * 3] = Math.random() * 145 - 12;
    pos[i * 3 + 1] = Math.random() * 16;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 20;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: getGlowSpriteTexture(), color: level.accentColor || '#fff2b8',
    size: 0.58, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  scene.add(group);
  return { group, skyTex, envHandle, sun, platforms, platformMeshes, hazards, flames, motes };
}
