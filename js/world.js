/**
 * BLADEBOUND — Procedural 2.5D Biome & Level Geometry Builder (Three.js r160)
 */
import * as THREE from '../vendor/three.module.js';

function makeSkyTexture(topHex, horizonHex) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex || '#1b3b5a');
  g.addColorStop(0.68, horizonHex || '#7fb8c9');
  g.addColorStop(1, '#10141c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeProp(prop, level) {
  const g = new THREE.Group();
  g.position.set(prop.x, prop.y, -1.7);

  if (prop.type === 'tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 2.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x5c4030, roughness: 0.9 })
    );
    trunk.position.y = 1.2;
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d47, roughness: 0.8 });
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), leafMat);
    c1.position.y = 3.1;
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), leafMat);
    c2.position.set(0.7, 2.6, 0.3);
    g.add(trunk, c1, c2);
    return g;
  }

  if (prop.type === 'brazier') {
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.22, 1.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b3e47, metalness: 0.7, roughness: 0.35 })
    );
    stand.position.y = 0.65;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.7, 6),
      new THREE.MeshBasicMaterial({ color: 0xffa63d })
    );
    flame.position.y = 1.55;
    const light = new THREE.PointLight(0xff9f45, 2.2, 11);
    light.position.set(0, 1.8, 0.8);
    g.add(stand, flame, light);
    g.userData = { flame, light };
    return g;
  }

  if (prop.type === 'arch') {
    const stone = new THREE.MeshStandardMaterial({ color: level.biome === 'spire' ? 0x5c4c76 : 0x566075, roughness: 0.72 });
    const rune = new THREE.MeshBasicMaterial({ color: level.accentColor || '#5ce1e6' });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.4, 0.82), stone);
    l.position.set(-1.8, 2.2, -0.5);
    const r = l.clone();
    r.position.x = 1.8;
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.7, 1.04), stone);
    top.position.set(0, 4.5, -0.5);
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.4, 0.86), rune);
    stripL.position.set(-1.8, 2.0, -0.5);
    const stripR = stripL.clone();
    stripR.position.x = 1.8;
    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), rune);
    keystone.position.set(0, 4.5, 0.1);
    g.add(l, r, top, stripL, stripR, keystone);
    return g;
  }

  // Pillar
  const mat = new THREE.MeshStandardMaterial({ color: level.biome === 'spire' ? 0x5c4b75 : 0x515b6d, roughness: 0.75 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.6, 0.75), mat);
  shaft.position.y = 2.3;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.35, 1.05), mat);
  cap.position.y = 4.65;
  g.add(shaft, cap);
  return g;
}

export function buildLevelWorld(scene, level) {
  const group = new THREE.Group();
  const skyTex = makeSkyTexture(level.skyTop, level.skyHorizon);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = skyTex;
  // Give metallic armor, gold, spikes and blades real sky-colored reflections
  scene.environment = skyTex;
  scene.fog = new THREE.Fog(level.fogColor || '#5386a0', level.fogNear || 26, level.fogFar || 92);

  // Lights
  const hemi = new THREE.HemisphereLight(level.ambientColor || '#b8e4f5', level.groundColor || '#263038', 1.15);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(level.sunColor || '#ffe7b3', 1.65);
  sun.position.set(22, 34, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 35;
  sun.shadow.camera.bottom = -25;
  group.add(sun);

  const rim = new THREE.DirectionalLight(level.accentColor || '#7ef9ff', 0.55);
  rim.position.set(-18, 14, -12);
  group.add(rim);

  // Parallax mountain silhouettes in background
  const mountainMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(level.skyHorizon || '#466a7d').multiplyScalar(0.45),
    transparent: true, opacity: 0.72,
  });
  for (let i = 0; i < 16; i++) {
    const h = 16 + (i % 4) * 7;
    const r = 10 + (i % 3) * 5;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), mountainMat);
    peak.position.set(i * 12 - 20, h * 0.32 - 8, -26 - (i % 3) * 8);
    peak.rotation.y = Math.PI * 0.25;
    group.add(peak);
  }

  // Platforms
  const platformMeshes = [];
  const baseMat = new THREE.MeshStandardMaterial({ color: level.groundColor || '#3b483d', roughness: 0.88 });
  const topMat = new THREE.MeshStandardMaterial({ color: level.topColor || '#4f9b53', roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b5568, roughness: 0.76, metalness: 0.12 });
  const movingMat = new THREE.MeshStandardMaterial({
    color: level.accentColor || '#5ce1e6', emissive: level.accentColor || '#5ce1e6', emissiveIntensity: 0.25,
    roughness: 0.35, metalness: 0.6,
  });

  const platforms = (level.platforms || []).map((raw) => {
    const p = { ...raw, baseX: raw.x, baseY: raw.y, _dx: 0, _dy: 0 };
    const pg = new THREE.Group();
    const depth = p.style === 'moving' ? 3.4 : 4.2;
    const mat = p.style === 'moving' ? movingMat : (p.style === 'stone' ? stoneMat : baseMat);
    const body = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, depth), mat);
    body.position.set(p.w * 0.5, p.h * 0.5, 0);
    body.receiveShadow = true;
    body.castShadow = true;
    pg.add(body);

    if (p.style === 'grass') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.16, 0.28, depth + 0.16), topMat);
      cap.position.set(p.w * 0.5, p.h - 0.1, 0);
      cap.receiveShadow = true;
      pg.add(cap);
    } else if (p.style === 'stone') {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(p.w + 0.1, 0.2, depth + 0.1),
        new THREE.MeshStandardMaterial({ color: 0x6c7991, roughness: 0.6 })
      );
      trim.position.set(p.w * 0.5, p.h - 0.08, 0);
      pg.add(trim);
    }

    pg.position.set(p.x, p.y, 0);
    group.add(pg);
    platformMeshes.push({ data: p, mesh: pg });
    return p;
  });

  // Hazards (spikes)
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xcfd6e4, metalness: 0.85, roughness: 0.25 });
  const hazards = (level.hazards || []).map((h) => {
    const hg = new THREE.Group();
    const count = Math.max(2, Math.floor((h.w || 2) / 0.55));
    for (let i = 0; i < count; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), spikeMat);
      cone.position.set(h.x + (i + 0.5) * ((h.w || 2) / count), h.y + 0.36, 0);
      hg.add(cone);
    }
    group.add(hg);
    return { x: h.x, y: h.y, w: h.w || 2, h: 0.68, type: h.type || 'spikes' };
  });

  // Props (animated flames returned)
  const flames = [];
  for (const prop of level.props || []) {
    const pm = makeProp(prop, level);
    group.add(pm);
    if (pm.userData && pm.userData.flame) flames.push(pm.userData);
  }

  // Ambient floating dust motes / fireflies
  const moteCount = 90;
  const pos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    pos[i * 3] = Math.random() * 140 - 10;
    pos[i * 3 + 1] = Math.random() * 16;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: level.accentColor || '#fff2b8', size: 0.22, transparent: true, opacity: 0.7, depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  scene.add(group);
  return { group, skyTex, sun, platforms, platformMeshes, hazards, flames, motes };
}
