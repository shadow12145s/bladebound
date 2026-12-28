/**
 * BLADEBOUND v2.0 — Core 3D Action-Adventure Engine (Three.js r160)
 */
import * as THREE from '../vendor/three.module.js';
import {
  aabbOverlap, entityBox, getSwordHitbox, stepPlayerPhysics,
  updateMovingPlatforms, comboDamage, clamp,
} from './physics.js';
import {
  buildHeroMesh, applyHeroVisuals, buildEnemyMesh, buildCrateMesh,
  buildPickupMesh, buildShrineMesh, buildPortalMesh,
} from './entities.js';
import { buildLevelWorld } from './world.js';
import {
  sfxJump, sfxLand, sfxSlash, sfxHit, sfxHurt, sfxSpell,
  sfxDash, sfxCoin, sfxHeal, sfxBossRoar, sfxVictory,
} from './audio.js';

export class BladeboundEngine {
  constructor({ canvas, onHud, onLevelComplete, onVictory, onGameOver, onDamageText, onMissionBanner, network }) {
    this.canvas = canvas;
    this.onHud = onHud || (() => {});
    this.onLevelComplete = onLevelComplete || (() => {});
    this.onVictory = onVictory || (() => {});
    this.onGameOver = onGameOver || (() => {});
    this.onDamageText = onDamageText || (() => {});
    this.onMissionBanner = onMissionBanner || (() => {});
    this.network = network || null;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 240);
    this.camera.position.set(2, 7.5, 19.5);

    this.input = {
      left: false, right: false, up: false, down: false,
      jumpPressed: false, jumpReleased: false,
      dashPressed: false, attackPressed: false, spellPressed: false,
    };

    this.levels = [];
    this.levelIndex = 0;
    this.level = null;
    this.mod = null;
    this.world = null;
    this.heroMesh = null;
    this.remoteMeshes = new Map();
    this.player = null;
    this.enemies = [];
    this.crates = [];
    this.pickups = [];
    this.shrines = [];
    this.portal = null;
    this.projectiles = [];
    this.particles = [];
    this.shards = 0;
    this.missionStats = { kills: 0, shards: 0, shrines: 0, bossDefeated: false };
    this.missions = [];

    this.running = false;
    this.paused = false;
    this.time = 0;
    this.hitstop = 0;
    this.shake = 0;
    this._raf = null;
    this._lastTs = 0;
    this._hudAcc = 0;
    this._netAcc = 0;
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = Math.max(1, (parent && parent.clientWidth) || window.innerWidth || 640);
    const h = Math.max(1, (parent && parent.clientHeight) || window.innerHeight || 360);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setMod(mod) {
    this.mod = mod;
    if (this.player) {
      this.player.hp = Math.min(this.player.hp, mod.player.maxHp);
      this.player.mp = Math.min(this.player.mp, mod.player.maxMp);
    }
    if (this.heroMesh) applyHeroVisuals(this.heroMesh, mod.visuals);
    this.emitHud();
  }

  syncRemotePlayers(remoteMap) {
    const keep = new Set();
    if (remoteMap && this.scene) {
      for (const [id, rp] of remoteMap.entries()) {
        if (rp.levelIndex != null && rp.levelIndex !== this.levelIndex) continue;
        keep.add(id);
        let mesh = this.remoteMeshes.get(id);
        if (!mesh) {
          mesh = buildHeroMesh({ heroColor: '#8d7aff', cloakColor: '#ffd166', bladeColor: '#ff7b9c' }, rp.name || 'Ally');
          this.scene.add(mesh);
          this.remoteMeshes.set(id, mesh);
        }
        mesh.position.set(rp.x || 0, rp.y || 0, rp.z || 0);
        mesh.rotation.y = -(rp.facingAngle || 0);
        const u = mesh.userData;
        if (u && u.slashMat) u.slashMat.opacity = rp.attacking ? 0.52 : 0;
      }
    }
    for (const [id, mesh] of this.remoteMeshes.entries()) {
      if (!keep.has(id)) {
        this.scene.remove(mesh);
        this.remoteMeshes.delete(id);
      }
    }
  }

  loadLevel(index) {
    if (!this.levels.length) return;
    this.levelIndex = clamp(index, 0, this.levels.length - 1);
    this.level = this.levels[this.levelIndex];
    this._clearScene();

    this.world = buildLevelWorld(this.scene, this.level, this.renderer);
    this.heroMesh = buildHeroMesh(this.mod.visuals);
    this.scene.add(this.heroMesh);

    const sx = this.level.spawn.x;
    const sy = this.level.spawn.y;
    const sz = this.level.spawn.z || 0;
    this.checkpoint = { x: sx, y: sy, z: sz };
    this.player = {
      x: sx, y: sy, z: sz, vx: 0, vy: 0, vz: 0,
      w: 0.86, h: 1.72, facing: 1, facingAngle: 0,
      grounded: false, ridingPlatform: null,
      coyoteTimer: 0, jumpBufferTimer: 0, jumpsUsed: 0,
      dashTimer: 0, dashCooldownTimer: 0,
      attackTimer: 0, attackCooldownTimer: 0,
      invulnTimer: 0, hurtTimer: 0,
      comboTimer: 0, comboStep: 0,
      hitIdsThisSwing: new Set(),
      hp: this.mod.player.maxHp,
      mp: this.mod.player.maxMp,
    };

    // Chapter mission tracker
    this.missionStats = { kills: 0, shards: 0, shrines: 0, bossDefeated: false };
    this.missions = (this.level.missions || []).map((m) => ({ ...m, done: false }));

    this.enemies = (this.level.enemies || []).map((raw, idx) => {
      const mesh = buildEnemyMesh(raw.type);
      const ez = raw.z || 0;
      mesh.position.set(raw.x, raw.y, ez);
      this.scene.add(mesh);
      const isBoss = !!raw.boss || raw.type === 'warden';
      return {
        id: idx, type: raw.type, isBoss,
        name: isBoss ? 'THE GILDED WARDEN' : raw.type.toUpperCase(),
        x: raw.x, y: raw.y, z: ez, baseX: raw.x, baseY: raw.y, baseZ: ez,
        w: isBoss ? 1.9 : (raw.type === 'knight' ? 0.95 : 1.05),
        h: isBoss ? 3.8 : (raw.type === 'knight' ? 2.0 : 0.9),
        vx: 0, vy: 0, facing: -1, patrol: raw.patrol || 4,
        hp: raw.hp || (isBoss ? 320 : 40),
        maxHp: raw.hp || (isBoss ? 320 : 40),
        damage: isBoss ? 22 : (raw.type === 'knight' ? 16 : 11),
        hurtTimer: 0, aiTimer: 1.4, phase: 1, state: 'patrol', alive: true, mesh,
      };
    });

    this.crates = (this.level.crates || []).map((raw) => {
      const mesh = buildCrateMesh();
      const cz = raw.z || 0;
      mesh.position.set(raw.x, raw.y, cz);
      this.scene.add(mesh);
      return { x: raw.x, y: raw.y, z: cz, w: 1.05, h: 1.05, loot: raw.loot || 'shard', broken: false, mesh };
    });

    this.pickups = (this.level.pickups || []).map((raw) => this._createPickup(raw.x, raw.y, raw.type || 'shard', raw.z || 0));

    this.shrines = (this.level.shrines || []).map((raw) => {
      const mesh = buildShrineMesh(this.level.accentColor || '#5ce1e6');
      const sz2 = raw.z || 0;
      mesh.position.set(raw.x, raw.y, sz2);
      this.scene.add(mesh);
      return { x: raw.x, y: raw.y, z: sz2, w: 1.6, h: 2.2, used: false, mesh };
    });

    if (this.level.portal) {
      const pm = buildPortalMesh(this.level.accentColor || '#5ce1e6');
      const pz = this.level.portal.z || 0;
      pm.position.set(this.level.portal.x, this.level.portal.y, pz);
      this.scene.add(pm);
      this.portal = { ...this.level.portal, z: pz, w: 2.4, h: 3.6, mesh: pm };
    } else {
      this.portal = null;
    }

    this.camera.position.set(sx + 2, sy + 5.6, sz + 19.2);
    this.emitHud();
  }

  _createPickup(x, y, type, z = 0) {
    const mesh = buildPickupMesh(type);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    return { x, y, z, baseY: y, w: 0.9, h: 0.9, type, collected: false, mesh };
  }

  _clearScene() {
    if (this.world?.envHandle?.dispose) {
      try { this.world.envHandle.dispose(); } catch { /* ignore */ }
    }
    if (this.world?.skyTex?.dispose) {
      try { this.world.skyTex.dispose(); } catch { /* ignore */ }
    }
    while (this.scene.children.length > 0) this.scene.remove(this.scene.children[0]);
    this.remoteMeshes.clear();
    this.enemies = [];
    this.crates = [];
    this.pickups = [];
    this.shrines = [];
    this.projectiles = [];
    this.particles = [];
    this.portal = null;
    this.world = null;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this._lastTs = performance.now();
    const tick = (ts) => {
      if (!this.running) return;
      this._raf = requestAnimationFrame(tick);
      const rawDt = (ts - this._lastTs) / 1000;
      this._lastTs = ts;
      const dt = clamp(rawDt, 0.001, 0.05);
      if (!this.paused) this.update(dt);
      this.render();
    };
    this._raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
  }

  setPaused(flag) {
    this.paused = !!flag;
    if (this.paused) {
      this.input.left = this.input.right = this.input.up = this.input.down = false;
      this.input.jumpPressed = this.input.dashPressed = this.input.attackPressed = this.input.spellPressed = false;
    }
  }

  _checkMissions() {
    for (const m of this.missions) {
      if (m.done) continue;
      let progress = 0;
      if (m.type === 'kills') progress = this.missionStats.kills;
      else if (m.type === 'shards') progress = this.missionStats.shards;
      else if (m.type === 'shrines') progress = this.missionStats.shrines;
      else if (m.type === 'boss') progress = this.missionStats.bossDefeated ? 1 : 0;
      m.current = Math.min(m.target || 1, progress);
      if (progress >= (m.target || 1)) {
        m.done = true;
        sfxHeal();
        this.shards += m.reward || 25;
        this.onMissionBanner(`MISSION COMPLETE: ${m.title} (+${m.reward || 25} ◆)`);
      }
    }
  }

  spawnParticles(x, y, color, count = 10, speed = 6, z = 0) {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.set(x, y, z + (Math.random() - 0.5) * 0.8);
      const ang = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.75) * speed;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: Math.cos(ang) * mag, vy: Math.sin(ang) * mag + 2, vz: (Math.random() - 0.5) * 3, life: 0.35 + Math.random() * 0.25, maxLife: 0.6 });
    }
  }

  _projectToScreen(x, y, z = 0) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height };
  }

  _damagePopup(x, y, text, color = '#fff27a', z = 0) {
    if (!this.mod.visuals.damageNumbers) return;
    const pt = this._projectToScreen(x, y, z);
    this.onDamageText(pt.x, pt.y, text, color);
  }

  _triggerAttack() {
    const p = this.player;
    const s = this.mod.player;
    if (p.attackCooldownTimer > 0) return;
    p.attackTimer = 0.2;
    p.attackCooldownTimer = s.swordCooldown;
    p.hitIdsThisSwing.clear();
    p.comboStep = p.comboTimer > 0 ? (p.comboStep + 1) % 3 : 0;
    p.comboTimer = 0.72;
    sfxSlash(p.comboStep);
  }

  _triggerSpell() {
    const p = this.player;
    const s = this.mod.player;
    if (p.mp < s.spellCost) return;
    p.mp -= s.spellCost;
    const fx = Math.cos(p.facingAngle || 0);
    const fz = Math.sin(p.facingAngle || 0);
    const col = this.mod.visuals.spellColor || '#5ad7ff';
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), new THREE.MeshBasicMaterial({ color: col }));
    mesh.add(new THREE.PointLight(col, 2.8, 8));
    mesh.position.set(p.x + fx * 0.9, p.y + 1.05, p.z + fz * 0.9);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh, x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
      vx: fx * s.spellSpeed, vy: 0, vz: fz * s.spellSpeed,
      life: 1.5, damage: s.spellDamage, color: col,
    });
    sfxSpell();
  }

  _hurtPlayer(amount, sourceX) {
    const p = this.player;
    if (p.invulnTimer > 0) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.95;
    p.hurtTimer = 0.24;
    p.vy = 8.5;
    p.vx = (p.x >= sourceX ? 1 : -1) * 7.5;
    if (this.mod.visuals.screenShake) this.shake = 0.36;
    sfxHurt();
    this._damagePopup(p.x, p.y + 2.0, `-${amount}`, '#ff5d7a', p.z);
    if (p.hp <= 0) {
      this.onGameOver();
      this.paused = true;
    }
  }

  _damageEnemy(enemy, amount, fromX) {
    if (!enemy.alive) return;
    enemy.hp -= amount;
    enemy.hurtTimer = 0.16;
    if (!enemy.isBoss) enemy.vx = (enemy.x >= fromX ? 1 : -1) * 6.5;
    this.hitstop = enemy.isBoss ? 0.032 : 0.042;
    if (this.mod.visuals.screenShake) this.shake = Math.max(this.shake, enemy.isBoss ? 0.28 : 0.18);
    sfxHit();
    this.spawnParticles(enemy.x, enemy.y + enemy.h * 0.55, enemy.isBoss ? '#ffd166' : '#8ef5ff', 8, 7, enemy.z);
    this._damagePopup(enemy.x, enemy.y + enemy.h + 0.3, String(amount), enemy.isBoss ? '#ffd166' : '#ffffff', enemy.z);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.scene.remove(enemy.mesh);
      this.missionStats.kills += 1;
      if (enemy.isBoss) this.missionStats.bossDefeated = true;
      this._checkMissions();
      this.spawnParticles(enemy.x, enemy.y + enemy.h * 0.5, '#ffe066', enemy.isBoss ? 36 : 16, enemy.isBoss ? 12 : 8, enemy.z);
      if (enemy.isBoss) {
        sfxVictory();
        for (let i = 0; i < 6; i++) this.pickups.push(this._createPickup(enemy.x + (i - 2.5) * 1.1, enemy.y + 1.8, 'shard', enemy.z));
      } else {
        this.pickups.push(this._createPickup(enemy.x, enemy.y + 0.8, Math.random() < 0.25 ? 'heart' : 'shard', enemy.z));
      }
    }
  }

  update(dt) {
    if (!this.world || !this.player) return;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    this.time += dt;

    updateMovingPlatforms(this.world.platforms, this.time);
    for (const pm of this.world.platformMeshes) {
      pm.mesh.position.set(pm.data.x, pm.data.y, pm.data.z || 0);
    }

    if (this.input.attackPressed) this._triggerAttack();
    if (this.input.spellPressed) this._triggerSpell();
    const events = stepPlayerPhysics(this.player, this.input, dt, this.world.platforms, this.mod.player);
    this.input.jumpPressed = this.input.jumpReleased = this.input.dashPressed = this.input.attackPressed = this.input.spellPressed = false;

    const p = this.player;
    if (events.jumped) { sfxJump(false); this.spawnParticles(p.x, p.y + 0.1, '#cdeeff', 6, 4, p.z); }
    if (events.doubleJumped) { sfxJump(true); this.spawnParticles(p.x, p.y + 0.1, '#7ef9ff', 10, 5.5, p.z); }
    if (events.landed) sfxLand();
    if (events.dashed) { sfxDash(); this.spawnParticles(p.x, p.y + 0.8, this.mod.visuals.bladeColor, 10, 6, p.z); }

    if (p.y < (this.level.killY ?? -14)) {
      p.x = this.checkpoint.x; p.y = this.checkpoint.y + 1; p.z = this.checkpoint.z || 0;
      p.vx = 0; p.vy = 0; p.vz = 0;
      this._hurtPlayer(15, this.checkpoint.x);
    }

    if (p.attackTimer > 0) {
      const hitBox = getSwordHitbox(p, this.mod.player);
      const dmg = comboDamage(this.mod.player, p.comboStep);
      for (const enemy of this.enemies) {
        if (!enemy.alive || p.hitIdsThisSwing.has(enemy.id)) continue;
        if (aabbOverlap(hitBox, entityBox(enemy))) {
          p.hitIdsThisSwing.add(enemy.id);
          this._damageEnemy(enemy, dmg, p.x);
        }
      }
      for (const crate of this.crates) {
        if (!crate.broken && aabbOverlap(hitBox, entityBox(crate))) this._breakCrate(crate);
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.z += (proj.vz || 0) * dt;
      proj.mesh.position.set(proj.x, proj.y, proj.z);
      proj.mesh.rotation.z += dt * 10;
      let hit = false;
      const box = { x: proj.x - 0.45, y: proj.y - 0.45, w: 0.9, h: 0.9, zMin: proj.z - 0.5, zMax: proj.z + 0.5 };
      for (const enemy of this.enemies) {
        if (enemy.alive && aabbOverlap(box, entityBox(enemy))) { this._damageEnemy(enemy, proj.damage, proj.x); hit = true; break; }
      }
      if (!hit) {
        for (const crate of this.crates) {
          if (!crate.broken && aabbOverlap(box, entityBox(crate))) { this._breakCrate(crate); hit = true; break; }
        }
      }
      if (hit || proj.life <= 0) {
        this.spawnParticles(proj.x, proj.y, proj.color, 7, 5, proj.z);
        this.scene.remove(proj.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    const pBox = entityBox(p);
    for (const h of this.world.hazards) {
      if (aabbOverlap(pBox, h)) this._hurtPlayer(14, h.x + h.w * 0.5);
    }

    for (const pk of this.pickups) {
      if (pk.collected) continue;
      pk.mesh.rotation.y += dt * 2.4;
      pk.mesh.position.y = pk.baseY + Math.sin(this.time * 3.5 + pk.x) * 0.2;
      if (aabbOverlap(pBox, entityBox(pk))) {
        pk.collected = true;
        this.scene.remove(pk.mesh);
        if (pk.type === 'heart') {
          p.hp = Math.min(this.mod.player.maxHp, p.hp + 25);
          sfxHeal();
          this._damagePopup(p.x, p.y + 1.9, '+25 HP', '#ff6f91', p.z);
        } else if (pk.type === 'mana') {
          p.mp = Math.min(this.mod.player.maxMp, p.mp + 30);
          sfxCoin();
          this._damagePopup(p.x, p.y + 1.9, '+30 MP', '#5cd6ff', p.z);
        } else {
          this.shards += 10;
          this.missionStats.shards += 1;
          this._checkMissions();
          sfxCoin();
          this._damagePopup(p.x, p.y + 1.9, '+10', '#ffe066', p.z);
        }
      }
    }

    for (const sh of this.shrines) {
      sh.mesh.userData.gem.rotation.y += dt * 1.8;
      if (aabbOverlap(pBox, entityBox(sh)) && !sh.used) {
        sh.used = true;
        this.checkpoint = { x: sh.x, y: sh.y + 0.5, z: sh.z || 0 };
        p.hp = this.mod.player.maxHp; p.mp = this.mod.player.maxMp;
        this.missionStats.shrines += 1;
        this._checkMissions();
        sfxHeal();
        this.spawnParticles(sh.x, sh.y + 2, this.level.accentColor || '#5ce1e6', 20, 7, sh.z || 0);
        this._damagePopup(sh.x, sh.y + 2.6, 'SHRINE RESTORED', '#7ef9ff', sh.z || 0);
      }
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
      const distX = p.x - enemy.x;
      if (enemy.isBoss) {
        this._updateBoss(enemy, dt, distX);
      } else if (enemy.type === 'bat') {
        const patrolX = enemy.baseX + Math.sin(this.time * 1.6 + enemy.id) * enemy.patrol;
        enemy.facing = patrolX >= enemy.x ? 1 : -1;
        enemy.x = patrolX;
        enemy.y = enemy.baseY + Math.sin(this.time * 3.1 + enemy.id) * 1.25;
        enemy.mesh.userData.wingL.rotation.x = Math.sin(this.time * 14) * 0.65;
        enemy.mesh.userData.wingR.rotation.x = -Math.sin(this.time * 14) * 0.65;
      } else {
        const speed = enemy.type === 'knight' ? 3.2 : 2.3;
        if (Math.abs(distX) < (enemy.type === 'knight' ? 9.5 : 6.8) && enemy.hurtTimer <= 0) {
          enemy.facing = distX >= 0 ? 1 : -1;
          enemy.vx = enemy.facing * speed * 1.2;
          enemy.z += clamp(p.z - enemy.z, -1, 1) * speed * 0.55 * dt;
        } else if (enemy.hurtTimer <= 0) {
          if (enemy.x > enemy.baseX + enemy.patrol) enemy.facing = -1;
          if (enemy.x < enemy.baseX - enemy.patrol) enemy.facing = 1;
          enemy.vx = enemy.facing * speed;
        }
        enemy.x = clamp(enemy.x + enemy.vx * dt, enemy.baseX - enemy.patrol - 1.5, enemy.baseX + enemy.patrol + 1.5);
        enemy.z = clamp(enemy.z, -3.8, 3.8);
        if (enemy.hurtTimer > 0) enemy.vx *= Math.pow(0.05, dt);
      }
      enemy.mesh.position.set(enemy.x, enemy.y, enemy.z);
      enemy.mesh.rotation.y = enemy.facing >= 0 ? 0 : Math.PI;
      if (enemy.mesh.userData.flashMats) {
        const hit = enemy.hurtTimer > 0;
        for (const m of enemy.mesh.userData.flashMats) {
          if (m.emissive) m.emissive.setHex(hit ? 0xffffff : (enemy.isBoss ? 0x4b2e06 : (enemy.type === 'slime' ? 0x0a4f28 : 0x100c14)));
        }
      }
      if (aabbOverlap(pBox, entityBox(enemy))) this._hurtPlayer(enemy.damage, enemy.x);
    }

    if (this.portal) {
      this.portal.mesh.userData.swirl.rotation.z += dt * 1.9;
      const bossAlive = this.enemies.some((e) => e.isBoss && e.alive);
      this.portal.mesh.userData.ringMat.opacity = (this.portal.requiresBossDefeat && bossAlive) ? 0.18 : 0.85;
      if (aabbOverlap(pBox, entityBox(this.portal)) && !(this.portal.requiresBossDefeat && bossAlive)) {
        sfxVictory();
        if (this.portal.targetLevel === -1 || this.portal.targetLevel >= this.levels.length) {
          this.paused = true;
          this.onVictory(this.shards);
        } else {
          this.onLevelComplete(this.portal.targetLevel);
        }
        return;
      }
    }

    this._animateHero(dt);

    for (const f of this.world.flames) {
      f.flame.scale.y = 0.85 + Math.sin(this.time * 12 + f.flame.position.x) * 0.2;
      f.light.intensity = 2.4 + Math.sin(this.time * 9) * 0.4;
    }
    if (this.world.motes) this.world.motes.position.y = Math.sin(this.time * 0.7) * 0.8;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt; pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += (pt.vz || 0) * dt;
      const s = Math.max(0.01, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(s);
      pt.mesh.material.opacity = s;
      if (pt.life <= 0) { this.scene.remove(pt.mesh); pt.mesh.material.dispose(); this.particles.splice(i, 1); }
    }

    // Smooth 3D cinematic chase camera with Z tracking & shake
    const lookX = p.x + Math.cos(p.facingAngle || 0) * 2.1;
    const lookY = p.y + 3.4;
    const targetCamZ = p.z + 18.8;
    const k = 1 - Math.exp(-5.8 * dt);
    this.camera.position.x += (lookX - this.camera.position.x) * k;
    this.camera.position.y += ((p.y + 5.6) - this.camera.position.y) * k;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * k;
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    this.shake = Math.max(0, this.shake - dt * 1.4);
    this.camera.lookAt(this.camera.position.x + sx, lookY - 1.55 + sy, p.z * 0.65);

    this._netAcc += dt;
    if (this.network && this.network.connected && this._netAcc >= 0.08) {
      this._netAcc = 0;
      this.network.sendState({
        levelIndex: this.levelIndex,
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        facingAngle: Math.round((p.facingAngle || 0) * 100) / 100,
        attacking: p.attackTimer > 0,
      });
    }

    this._hudAcc += dt;
    if (this._hudAcc >= 0.06) { this._hudAcc = 0; this.emitHud(); }
  }

  _updateBoss(boss, dt, distX) {
    if (boss.hp <= boss.maxHp * 0.5 && boss.phase === 1) {
      boss.phase = 2;
      sfxBossRoar();
      this.shake = 0.44;
      this.spawnParticles(boss.x, boss.y + 2.5, '#ff6b35', 26, 10, boss.z);
    }
    boss.aiTimer -= dt;
    boss.facing = distX >= 0 ? 1 : -1;
    const speed = boss.phase === 2 ? 7.8 : 5.2;
    if (boss.aiTimer <= 0) {
      boss.state = boss.state === 'lunge' ? 'recover' : 'lunge';
      boss.aiTimer = boss.state === 'lunge' ? 1.15 : (boss.phase === 2 ? 0.9 : 1.35);
      if (boss.state === 'lunge') sfxBossRoar();
    }
    if (boss.state === 'lunge') {
      boss.x += boss.facing * speed * dt;
      boss.z += clamp(this.player.z - boss.z, -1, 1) * 3.2 * dt;
      boss.mesh.userData.weapon.rotation.z = -1.3 + Math.sin(this.time * 12) * 0.5;
    } else {
      boss.mesh.userData.weapon.rotation.z = 0.2;
    }
    boss.x = clamp(boss.x, boss.baseX - boss.patrol, boss.baseX + boss.patrol * 0.55);
    boss.z = clamp(boss.z, -3.5, 3.5);
  }

  _breakCrate(crate) {
    crate.broken = true;
    this.scene.remove(crate.mesh);
    sfxHit();
    this.spawnParticles(crate.x, crate.y + 0.5, '#b07b4f', 10, 6, crate.z || 0);
    this.pickups.push(this._createPickup(crate.x, crate.y + 0.6, crate.loot || 'shard', crate.z || 0));
  }

  _animateHero(dt) {
    const p = this.player;
    const u = this.heroMesh.userData;
    this.heroMesh.position.set(p.x, p.y, p.z);
    this.heroMesh.rotation.y = -(p.facingAngle || 0);
    const speed = Math.hypot(p.vx, p.vz);
    const moving = speed > 0.6 && p.grounded;
    u.leftLeg.rotation.z = moving ? Math.sin(this.time * 16) * 0.65 : 0;
    u.rightLeg.rotation.z = moving ? -Math.sin(this.time * 16) * 0.65 : 0;
    u.capePivot.rotation.z = 0.14 + Math.min(0.85, speed * 0.06) + Math.sin(this.time * 7) * 0.08;
    if (u.capeTail) u.capeTail.rotation.z = 0.18 + Math.sin(this.time * 9 + 0.7) * 0.16;
    u.bodyGroup.visible = p.invulnTimer <= 0 || Math.floor(p.invulnTimer * 18) % 2 === 0;
    if (p.attackTimer > 0) {
      const t = 1 - p.attackTimer / 0.2;
      u.swordPivot.rotation.z = -1.9 + t * 2.2;
      u.slashMat.opacity = Math.max(0, (1 - t) * 0.62);
      u.slashArc.rotation.z = p.comboStep === 1 ? 0.35 : -0.15;
    } else {
      u.swordPivot.rotation.z += (-0.35 - u.swordPivot.rotation.z) * Math.min(1, dt * 16);
      u.slashMat.opacity = 0;
    }
  }

  emitHud() {
    if (!this.player || !this.level) return;
    const boss = this.enemies.find((e) => e.isBoss && e.alive) || null;
    this.onHud({
      hp: Math.round(this.player.hp), maxHp: this.mod.player.maxHp,
      mp: Math.round(this.player.mp), maxMp: this.mod.player.maxMp,
      shards: this.shards,
      dashReady: this.player.dashCooldownTimer <= 0,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle || `Level ${this.levelIndex + 1}`,
      modName: this.mod.name,
      missions: this.missions,
      boss: boss ? { name: boss.name, hp: Math.max(0, Math.round(boss.hp)), maxHp: boss.maxHp } : null,
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this._clearScene();
    this.renderer.dispose();
  }
}
