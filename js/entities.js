/**
 * BLADEBOUND v2.0 — Aesthetic Stylized 3D Character, Boss & World Entities
 */
import * as THREE from '../vendor/three.module.js';
import { getWoodTextures, getContactShadowTexture, getGlowSpriteTexture } from './textures.js';

function addContactShadow(parent, radius = 0.72) {
  const tex = getContactShadowTexture();
  const s = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false })
  );
  s.rotation.x = -Math.PI * 0.5;
  s.position.y = 0.025;
  parent.add(s);
  return s;
}

export function buildHeroMesh(visuals = {}, nameLabel = null) {
  const heroColor = visuals.heroColor || '#28c7b7';
  const cloakColor = visuals.cloakColor || '#d94e4e';
  const bladeColor = visuals.bladeColor || '#7ef9ff';

  const root = new THREE.Group();
  addContactShadow(root, 0.74);
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tunicMat = new THREE.MeshStandardMaterial({ color: heroColor, roughness: 0.34, metalness: 0.28 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.24, metalness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.58, metalness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfb2, roughness: 0.55 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.5, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x3b2406, emissiveIntensity: 0.28, roughness: 0.22, metalness: 0.85 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: bladeColor, emissive: bladeColor, emissiveIntensity: 0.85, roughness: 0.14, metalness: 0.9,
  });

  // Boots + articulated legs
  const legGeo = new THREE.CapsuleGeometry(0.115, 0.36, 4, 8);
  const bootGeo = new THREE.BoxGeometry(0.26, 0.18, 0.22);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(0, 0.58, -0.14);
  const lMesh = new THREE.Mesh(legGeo, darkMat); lMesh.position.y = -0.24; lMesh.castShadow = true;
  const lBoot = new THREE.Mesh(bootGeo, armorMat); lBoot.position.set(0.05, -0.49, 0);
  leftLeg.add(lMesh, lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0, 0.58, 0.14);
  const rMesh = new THREE.Mesh(legGeo, darkMat); rMesh.position.y = -0.24; rMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, armorMat); rBoot.position.set(0.05, -0.49, 0);
  rightLeg.add(rMesh, rBoot);
  bodyGroup.add(leftLeg, rightLeg);

  // Armored tunic + chestplate + core gem + gold belt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.72, 8), tunicMat);
  torso.position.set(0, 0.92, 0); torso.scale.set(0.86, 1, 1.05); torso.castShadow = true;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.54), armorMat);
  chestPlate.position.set(0.04, 1.04, 0); chestPlate.castShadow = true;
  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), bladeMat);
  chestGem.position.set(0.26, 1.06, 0);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.56), goldMat);
  belt.position.set(0, 0.65, 0);
  bodyGroup.add(torso, chestPlate, chestGem, belt);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.2, 10, 8);
  const pL = new THREE.Mesh(pauldronGeo, armorMat);
  pL.position.set(0, 1.24, -0.34); pL.scale.set(1.05, 0.72, 0.95);
  const pR = pL.clone(); pR.position.z = 0.34;
  bodyGroup.add(pL, pR);

  // Two-segment flowing scarf & cloak
  const capePivot = new THREE.Group();
  capePivot.position.set(-0.22, 1.22, 0);
  const capeTop = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.55), cloakMat);
  capeTop.position.set(-0.14, -0.25, 0); capeTop.rotation.y = Math.PI * 0.5; capeTop.rotation.x = 0.25;
  const capeTail = new THREE.Group();
  capeTail.position.set(-0.26, -0.5, 0);
  const capeBot = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.52), cloakMat);
  capeBot.position.set(-0.12, -0.24, 0); capeBot.rotation.y = Math.PI * 0.5; capeBot.rotation.x = 0.35;
  capeTail.add(capeBot);
  capePivot.add(capeTop, capeTail);
  bodyGroup.add(capePivot);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.085, 8, 16), cloakMat);
  scarf.rotation.x = Math.PI * 0.5; scarf.position.set(0, 1.28, 0);
  bodyGroup.add(scarf);

  // Sculpted head + golden circlet + stylized hair crest
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), skinMat);
  head.position.set(0, 1.54, 0); head.scale.set(1, 1.04, 1.0); head.castShadow = true;
  const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.032, 6, 16), goldMat);
  circlet.rotation.x = Math.PI * 0.5; circlet.position.set(0, 1.62, 0);
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b2436, roughness: 0.65 });
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairCap.position.set(-0.02, 1.58, 0); hairCap.rotation.z = 0.25;
  const hairSpike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 5), hairMat);
  hairSpike.position.set(-0.24, 1.64, 0); hairSpike.rotation.z = 1.1;
  bodyGroup.add(head, circlet, hairCap, hairSpike);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.075), eyeMat);
  eyeL.position.set(0.22, 1.54, 0.1);
  const eyeR = eyeL.clone(); eyeR.position.z = -0.1;
  bodyGroup.add(eyeL, eyeR);

  // Enchanted Runeblade
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.14, 0.96, 0.36);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 6), darkMat);
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), goldMat); pommel.position.y = -0.2;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.42), goldMat); guard.position.y = 0.18;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.38, 0.045), bladeMat); blade.position.y = 0.88;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 4), bladeMat); tip.position.y = 1.72; tip.rotation.y = Math.PI * 0.25;
  swordPivot.add(grip, pommel, guard, blade, tip);
  swordPivot.rotation.z = -0.35;
  bodyGroup.add(swordPivot);

  // Sweeping slash arc
  const slashGeo = new THREE.RingGeometry(1.4, 2.35, 28, 1, -Math.PI * 0.38, Math.PI * 0.76);
  const slashMat = new THREE.MeshBasicMaterial({
    color: bladeColor, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.position.set(0.35, 1.0, 0.25);
  root.add(slashArc);

  if (nameLabel && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(8,14,22,0.72)';
    ctx.fillRect(16, 12, 224, 40);
    ctx.strokeStyle = heroColor; ctx.lineWidth = 3;
    ctx.strokeRect(16, 12, 224, 40);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(nameLabel).slice(0, 14), 128, 40);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    sp.position.set(0, 2.45, 0); sp.scale.set(2.2, 0.55, 1);
    root.add(sp);
  }

  root.userData = {
    bodyGroup, leftLeg, rightLeg, capePivot, capeTail, swordPivot, slashArc, slashMat,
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
    if (u.bladeMat) { u.bladeMat.color.set(visuals.bladeColor); u.bladeMat.emissive.set(visuals.bladeColor); }
    if (u.slashMat) u.slashMat.color.set(visuals.bladeColor);
  }
}

export function buildEnemyMesh(type) {
  const g = new THREE.Group();
  if (type === 'slime') {
    addContactShadow(g, 0.65);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x3ef08e, emissive: 0x0a4f28, emissiveIntensity: 0.45,
      roughness: 0.14, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.1,
      transparent: true, opacity: 0.92,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 14), mat);
    body.scale.set(1.12, 0.8, 1.02); body.position.y = 0.48; body.castShadow = true;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xb6ffcf }));
    core.position.set(0, 0.45, 0);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0b1610 });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat); e1.position.set(0.46, 0.58, 0.18);
    const e2 = e1.clone(); e2.position.z = -0.18;
    g.add(body, core, e1, e2);
    g.userData = { body, flashMats: [mat] };
    return g;
  }

  if (type === 'bat') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x7042ab, emissive: 0x260c45, emissiveIntensity: 0.5, roughness: 0.45 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff5e7e });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bodyMat); core.position.y = 0.4;
    const wingGeo = new THREE.BoxGeometry(0.1, 0.42, 1.05);
    const wingL = new THREE.Mesh(wingGeo, bodyMat); wingL.position.set(0, 0.46, 0.6);
    const wingR = new THREE.Mesh(wingGeo, bodyMat); wingR.position.set(0, 0.46, -0.6);
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), eyeMat); e1.position.set(0.3, 0.46, 0.12);
    const e2 = e1.clone(); e2.position.z = -0.12;
    g.add(core, wingL, wingR, e1, e2);
    g.userData = { wingL, wingR, flashMats: [bodyMat] };
    return g;
  }

  if (type === 'knight') {
    addContactShadow(g, 0.78);
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x8294b2, roughness: 0.28, metalness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xff5252, emissive: 0x8a101b, emissiveIntensity: 0.75 });
    const legGeo = new THREE.BoxGeometry(0.26, 0.62, 0.26);
    const lL = new THREE.Mesh(legGeo, armorMat); lL.position.set(0, 0.31, -0.2);
    const lR = lL.clone(); lR.position.z = 0.2;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.96, 0.72), armorMat); torso.position.y = 1.08; torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.55), armorMat); head.position.y = 1.82;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.4), trimMat); visor.position.set(0.24, 1.84, 0);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 5), trimMat); plume.position.set(-0.08, 2.22, 0); plume.rotation.z = 0.4;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.08), armorMat); blade.position.set(0.48, 1.38, 0.48); blade.rotation.z = -0.5;
    g.add(lL, lR, torso, head, visor, plume, blade);
    g.userData = { weapon: blade, flashMats: [armorMat] };
    return g;
  }

  // Boss: The Gilded Warden
  addContactShadow(g, 1.65);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0x4b2e06, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.86,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c57, roughness: 0.42, metalness: 0.48 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4b6e });
  const legGeo = new THREE.BoxGeometry(0.58, 1.05, 0.58);
  const legL = new THREE.Mesh(legGeo, darkMat); legL.position.set(0, 0.525, 0.38); legL.castShadow = true;
  const legR = legL.clone(); legR.position.z = -0.38;
  const bootGeo = new THREE.BoxGeometry(0.7, 0.28, 0.66);
  const bootL = new THREE.Mesh(bootGeo, goldMat); bootL.position.set(0.06, 0.14, 0.38);
  const bootR = bootL.clone(); bootR.position.z = -0.38;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.1, 1.52), darkMat); body.position.y = 2.0; body.castShadow = true;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.94, 1.66), goldMat); chest.position.y = 2.3;
  const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), goldMat); pauldronL.position.set(0, 2.95, 1.08);
  const pauldronR = pauldronL.clone(); pauldronR.position.z = -1.08;
  const helm = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.0, 1.06), goldMat); helm.position.y = 3.45;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.88, 5), goldMat); crown.position.y = 4.28;
  const eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.24), eyeMat); eye1.position.set(0.51, 3.48, 0.25);
  const eye2 = eye1.clone(); eye2.position.z = -0.25;
  const greatsword = new THREE.Group();
  greatsword.position.set(0.65, 2.15, 1.18);
  const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.3, 0.14), new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0xff7b29, emissiveIntensity: 0.8, metalness: 0.85, roughness: 0.18,
  }));
  swordBlade.position.y = 1.45;
  greatsword.add(swordBlade);
  g.add(legL, legR, bootL, bootR, body, chest, pauldronL, pauldronR, helm, crown, eye1, eye2, greatsword);
  g.userData = { weapon: greatsword, pauldronL, pauldronR, flashMats: [goldMat, darkMat] };
  return g;
}

export function buildCrateMesh() {
  const { map, bumpMap } = getWoodTextures();
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.04, roughness: 0.82 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.65, metalness: 0.2 });
  const g = new THREE.Group();
  addContactShadow(g, 0.68);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), mat);
  box.position.y = 0.525; box.castShadow = true; box.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 1.12), trim);
  band.position.y = 0.525;
  g.add(box, band);
  return g;
}

export function buildPickupMesh(type) {
  const g = new THREE.Group();
  let col = 0xffdc5e;
  if (type === 'heart') col = 0xff4b73;
  else if (type === 'mana') col = 0x49c6ff;
  const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.78, metalness: 0.7, roughness: 0.18 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(type === 'heart' ? 0.36 : 0.32, 0), mat);
  if (type === 'heart') gem.scale.set(1, 1.15, 0.7);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(), color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.set(1.45, 1.45, 1);
  g.add(gem, halo);
  return g;
}

export function buildShrineMesh(accent = '#5ce1e6') {
  const g = new THREE.Group();
  addContactShadow(g, 1.0);
  const stone = new THREE.MeshStandardMaterial({ color: 0x5c6678, roughness: 0.7 });
  const crystal = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.0, roughness: 0.1 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.45, 8), stone); base.position.y = 0.225;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.45, 6), stone); col.position.y = 1.1;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystal); gem.position.y = 2.32;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(), color: accent, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.y = 2.32; halo.scale.set(2.4, 2.4, 1);
  const light = new THREE.PointLight(accent, 2.8, 10); light.position.y = 2.4;
  g.add(base, col, gem, halo, light);
  g.userData = { gem, light, halo };
  return g;
}

export function buildPortalMesh(accent = '#5ce1e6') {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x454e63, roughness: 0.65, metalness: 0.35 });
  const ringMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 3.7, 0.84), stone); frameL.position.set(-1.15, 1.85, 0);
  const frameR = frameL.clone(); frameR.position.x = 1.15;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.6, 1.0), stone); cap.position.set(0, 3.8, 0);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.18, 28), ringMat); swirl.position.set(0, 1.95, 0);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(), color: accent, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.set(0, 1.95, 0.2); halo.scale.set(4.2, 4.2, 1);
  const light = new THREE.PointLight(accent, 3.8, 14); light.position.set(0, 2, 0.9);
  g.add(frameL, frameR, cap, swirl, halo, light);
  g.userData = { swirl, ringMat, light };
  return g;
}
