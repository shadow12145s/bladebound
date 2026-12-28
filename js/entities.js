/**
 * BLADEBOUND — Stylized Procedural 3D Entity Meshes (Three.js r160)
 */
import * as THREE from '../vendor/three.module.js';

export function buildHeroMesh(visuals = {}) {
  const heroColor = visuals.heroColor || '#28c7b7';
  const cloakColor = visuals.cloakColor || '#d94e4e';
  const bladeColor = visuals.bladeColor || '#7ef9ff';

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tunicMat = new THREE.MeshStandardMaterial({ color: heroColor, roughness: 0.42, metalness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b202d, roughness: 0.7, metalness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfb0, roughness: 0.65 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.55, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5c85c, roughness: 0.28, metalness: 0.85 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: bladeColor, emissive: bladeColor, emissiveIntensity: 0.75, roughness: 0.15, metalness: 0.9,
  });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.24, 0.56, 0.26);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(0, 0.28, -0.15);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0, 0.28, 0.15);
  rightLeg.castShadow = true;
  bodyGroup.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.54), tunicMat);
  torso.position.set(0, 0.88, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Gold belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.11, 0.57), goldMat);
  belt.position.set(0, 0.64, 0);
  bodyGroup.add(belt);

  // Flowing cloak
  const capePivot = new THREE.Group();
  capePivot.position.set(-0.22, 1.18, 0);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.92), cloakMat);
  cape.position.set(-0.2, -0.44, 0);
  cape.rotation.y = Math.PI * 0.5;
  cape.rotation.x = 0.18;
  capePivot.add(cape);
  bodyGroup.add(capePivot);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.48), skinMat);
  head.position.set(0, 1.48, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  // Hood / hair crest
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.54), darkMat);
  hair.position.set(-0.02, 1.66, 0);
  bodyGroup.add(hair);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 4), cloakMat);
  crest.position.set(-0.22, 1.62, 0);
  crest.rotation.z = 0.9;
  bodyGroup.add(crest);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.08), eyeMat);
  eyeL.position.set(0.22, 1.49, 0.12);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.08), eyeMat);
  eyeR.position.set(0.22, 1.49, -0.12);
  bodyGroup.add(eyeL, eyeR);

  // Sword arm pivot
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.18, 0.95, 0.34);
  const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.12), goldMat);
  hilt.position.set(0, 0, 0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.05), bladeMat);
  blade.position.set(0, 0.78, 0);
  swordPivot.add(hilt, blade);
  swordPivot.rotation.z = -0.35;
  bodyGroup.add(swordPivot);

  // Dynamic glowing slash arc
  const slashGeo = new THREE.RingGeometry(1.35, 2.2, 24, 1, -Math.PI * 0.36, Math.PI * 0.72);
  const slashMat = new THREE.MeshBasicMaterial({
    color: bladeColor, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.position.set(0.35, 0.98, 0.25);
  root.add(slashArc);

  root.userData = {
    bodyGroup, leftLeg, rightLeg, capePivot, swordPivot, slashArc, slashMat,
    tunicMat, cloakMat, bladeMat,
  };
  return root;
}

export function applyHeroVisuals(heroMesh, visuals = {}) {
  if (!heroMesh || !heroMesh.userData) return;
  const u = heroMesh.userData;
  if (visuals.heroColor && u.tunicMat) u.tunicMat.color.set(visuals.heroColor);
  if (visuals.cloakColor && u.cloakMat) u.cloakMat.color.set(visuals.cloakColor);
  if (visuals.bladeColor) {
    if (u.bladeMat) {
      u.bladeMat.color.set(visuals.bladeColor);
      u.bladeMat.emissive.set(visuals.bladeColor);
    }
    if (u.slashMat) u.slashMat.color.set(visuals.bladeColor);
  }
}

export function buildEnemyMesh(type) {
  const g = new THREE.Group();
  if (type === 'slime') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3ee082, emissive: 0x0b4b28, emissiveIntensity: 0.4,
      roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.9,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), mat);
    body.scale.set(1.1, 0.78, 1.0);
    body.position.y = 0.46;
    body.castShadow = true;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0c1410 });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    e1.position.set(0.45, 0.56, 0.18);
    const e2 = e1.clone();
    e2.position.z = -0.18;
    g.add(body, e1, e2);
    g.userData = { body, flashMats: [mat] };
    return g;
  }

  if (type === 'bat') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x5c368a, emissive: 0x1e0b36, roughness: 0.55 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff5e7e });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bodyMat);
    core.position.y = 0.4;
    const wingGeo = new THREE.BoxGeometry(0.1, 0.4, 0.95);
    const wingL = new THREE.Mesh(wingGeo, bodyMat);
    wingL.position.set(0, 0.46, 0.58);
    const wingR = new THREE.Mesh(wingGeo, bodyMat);
    wingR.position.set(0, 0.46, -0.58);
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eyeMat);
    e1.position.set(0.3, 0.46, 0.12);
    const e2 = e1.clone();
    e2.position.z = -0.12;
    g.add(core, wingL, wingR, e1, e2);
    g.userData = { wingL, wingR, flashMats: [bodyMat] };
    return g;
  }

  if (type === 'knight') {
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x62708a, roughness: 0.34, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xff5252, emissive: 0x5c0c14, emissiveIntensity: 0.5 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, 0.72), armorMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.55), armorMat);
    head.position.y = 1.82;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.4), trimMat);
    visor.position.set(0.24, 1.84, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.08), armorMat);
    blade.position.set(0.45, 1.35, 0.48);
    blade.rotation.z = -0.5;
    g.add(torso, head, visor, blade);
    g.userData = { weapon: blade, flashMats: [armorMat] };
    return g;
  }

  // Boss: The Gilded Warden
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0x3b2304, emissiveIntensity: 0.35, roughness: 0.22, metalness: 0.82,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x35284c, roughness: 0.48, metalness: 0.42 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4b6e });
  const legGeo = new THREE.BoxGeometry(0.56, 1.05, 0.56);
  const legL = new THREE.Mesh(legGeo, darkMat);
  legL.position.set(0, 0.525, 0.38);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.z = -0.38;
  const bootGeo = new THREE.BoxGeometry(0.68, 0.28, 0.64);
  const bootL = new THREE.Mesh(bootGeo, goldMat);
  bootL.position.set(0.06, 0.14, 0.38);
  const bootR = bootL.clone();
  bootR.position.z = -0.38;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 1.5), darkMat);
  body.position.y = 2.0;
  body.castShadow = true;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.92, 1.64), goldMat);
  chest.position.y = 2.3;
  const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), goldMat);
  pauldronL.position.set(0, 2.95, 1.05);
  const pauldronR = pauldronL.clone();
  pauldronR.position.z = -1.05;
  const helm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.0, 1.05), goldMat);
  helm.position.y = 3.45;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.85, 5), goldMat);
  crown.position.y = 4.25;
  const eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.24), eyeMat);
  eye1.position.set(0.5, 3.48, 0.25);
  const eye2 = eye1.clone();
  eye2.position.z = -0.25;
  const greatsword = new THREE.Group();
  greatsword.position.set(0.6, 2.15, 1.15);
  const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.14), new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0xff7b29, emissiveIntensity: 0.72, metalness: 0.85, roughness: 0.18,
  }));
  swordBlade.position.y = 1.4;
  greatsword.add(swordBlade);
  g.add(legL, legR, bootL, bootR, body, chest, pauldronL, pauldronR, helm, crown, eye1, eye2, greatsword);
  g.userData = { weapon: greatsword, pauldronL, pauldronR, flashMats: [goldMat, darkMat] };
  return g;
}

export function buildCrateMesh() {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.8 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x4d331f, roughness: 0.85 });
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), mat);
  box.position.y = 0.525;
  box.castShadow = true;
  box.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 1.12), trim);
  band.position.y = 0.525;
  g.add(box, band);
  return g;
}

export function buildPickupMesh(type) {
  const g = new THREE.Group();
  if (type === 'heart') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff4b73, emissive: 0xff1e4d, emissiveIntensity: 0.7, roughness: 0.2 });
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mat);
    mesh.scale.set(1, 1.15, 0.7);
    g.add(mesh);
    return g;
  }
  if (type === 'mana') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x49c6ff, emissive: 0x008cff, emissiveIntensity: 0.8, roughness: 0.15 });
    g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), mat));
    return g;
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffdc5e, emissive: 0xffa600, emissiveIntensity: 0.65, metalness: 0.85, roughness: 0.2 });
  g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), mat));
  return g;
}

export function buildShrineMesh(accent = '#5ce1e6') {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x5c6678, roughness: 0.8 });
  const crystal = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.9, roughness: 0.1 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.4), stone);
  base.position.y = 0.25;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 6), stone);
  col.position.y = 1.1;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystal);
  gem.position.y = 2.3;
  const light = new THREE.PointLight(accent, 2.2, 8);
  light.position.y = 2.4;
  g.add(base, col, gem, light);
  g.userData = { gem, light };
  return g;
}

export function buildPortalMesh(accent = '#5ce1e6') {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x3b4254, roughness: 0.72, metalness: 0.25 });
  const ringMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.8), stone);
  frameL.position.set(-1.1, 1.8, 0);
  const frameR = frameL.clone();
  frameR.position.x = 1.1;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 0.95), stone);
  cap.position.set(0, 3.7, 0);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), ringMat);
  swirl.position.set(0, 1.9, 0);
  const light = new THREE.PointLight(accent, 3.5, 12);
  light.position.set(0, 2, 0.8);
  g.add(frameL, frameR, cap, swirl, light);
  g.userData = { swirl, ringMat, light };
  return g;
}
