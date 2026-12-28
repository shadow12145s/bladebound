import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PLAYER_MOD,
  stepPlayerPhysics,
  updateMovingPlatforms,
  getSwordHitbox,
  comboDamage,
  aabbOverlap,
} from '../js/physics.js';
import { normalizeMod, validateLevel } from '../js/mod-loader.js';
import { compareSemver } from '../js/updater.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makePlayer(x = 0, y = 2) {
  return {
    x, y, vx: 0, vy: 0, w: 0.9, h: 1.75, facing: 1,
    grounded: false, ridingPlatform: null,
    coyoteTimer: 0, jumpBufferTimer: 0, jumpsUsed: 0,
    dashTimer: 0, dashCooldownTimer: 0,
    attackTimer: 0, attackCooldownTimer: 0,
    invulnTimer: 0, hurtTimer: 0,
    comboTimer: 0, comboStep: 0,
    hp: DEFAULT_PLAYER_MOD.maxHp, mp: DEFAULT_PLAYER_MOD.maxMp,
  };
}

test('physics: gravity lands player on platform and allows coyote + double jump', () => {
  const player = makePlayer(2, 2.5);
  const platforms = [{ x: -2, y: 0, w: 10, h: 1, style: 'grass' }];
  const empty = { left: false, right: false, jumpPressed: false, jumpReleased: false, dashPressed: false };
  for (let i = 0; i < 60; i++) stepPlayerPhysics(player, empty, 1 / 60, platforms, DEFAULT_PLAYER_MOD);
  assert.equal(player.grounded, true);
  assert.equal(Math.round(player.y * 100) / 100, 1);

  const ev1 = stepPlayerPhysics(player, { ...empty, jumpPressed: true }, 1 / 60, platforms, DEFAULT_PLAYER_MOD);
  assert.equal(ev1.jumped, true);
  assert.equal(player.grounded, false);
  assert.equal(player.jumpsUsed, 1);

  const ev2 = stepPlayerPhysics(player, { ...empty, jumpPressed: true }, 1 / 60, platforms, DEFAULT_PLAYER_MOD);
  assert.equal(ev2.doubleJumped, true);
  assert.equal(player.jumpsUsed, 2);

  const ev3 = stepPlayerPhysics(player, { ...empty, jumpPressed: true }, 1 / 60, platforms, DEFAULT_PLAYER_MOD);
  assert.equal(ev3.doubleJumped, false, 'third jump blocked when maxJumps=2');
});

test('physics: dash grants horizontal burst and brief invulnerability', () => {
  const player = makePlayer(0, 1);
  player.grounded = true;
  const platforms = [{ x: -5, y: 0, w: 40, h: 1, style: 'stone' }];
  const ev = stepPlayerPhysics(player, { right: true, dashPressed: true }, 1 / 60, platforms, DEFAULT_PLAYER_MOD);
  assert.equal(ev.dashed, true);
  assert.ok(player.vx >= DEFAULT_PLAYER_MOD.dashSpeed - 0.1);
  assert.ok(player.invulnTimer > 0);
});

test('physics: moving platforms carry the standing player', () => {
  const p = { x: 0, y: 0, w: 6, h: 1, style: 'moving', baseX: 0, baseY: 0, dx: 5, dy: 0, speed: 1, phase: 0 };
  updateMovingPlatforms([p], 0);
  const player = makePlayer(3, 1);
  player.grounded = true;
  player.ridingPlatform = p;
  const startX = player.x;
  updateMovingPlatforms([p], 0.5);
  stepPlayerPhysics(player, {}, 1 / 60, [p], DEFAULT_PLAYER_MOD);
  assert.ok(player.x > startX, 'player should move right with platform');
});

test('combat: sword hitbox tracks facing direction and combo damage scales', () => {
  const player = makePlayer(10, 1);
  player.facing = 1;
  const rightHit = getSwordHitbox(player, DEFAULT_PLAYER_MOD);
  player.facing = -1;
  const leftHit = getSwordHitbox(player, DEFAULT_PLAYER_MOD);
  assert.ok(rightHit.x > leftHit.x);
  assert.ok(aabbOverlap(rightHit, { x: 11.5, y: 1, w: 1, h: 1.5 }));
  assert.equal(aabbOverlap(leftHit, { x: 11.5, y: 1, w: 1, h: 1.5 }), false);
  assert.ok(comboDamage(DEFAULT_PLAYER_MOD, 2) > comboDamage(DEFAULT_PLAYER_MOD, 1));
  assert.ok(comboDamage(DEFAULT_PLAYER_MOD, 1) > comboDamage(DEFAULT_PLAYER_MOD, 0));
});

test('mod loader: clamps invalid values and preserves hex colors', () => {
  const mod = normalizeMod({
    name: 'God Blade',
    player: { maxHp: 99999, gravity: -5, swordDamage: 120, maxJumps: 4 },
    visuals: { heroColor: '#ff00aa', cloakColor: 'not-a-color' },
  });
  assert.equal(mod.player.maxHp, 999);
  assert.equal(mod.player.gravity, 12);
  assert.equal(mod.player.swordDamage, 120);
  assert.equal(mod.player.maxJumps, 4);
  assert.equal(mod.visuals.heroColor, '#ff00aa');
  assert.equal(mod.visuals.cloakColor, '#d94e4e');
});

test('levels: all bundled JSON levels pass schema validation', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'mods/mod-manifest.json'), 'utf8'));
  assert.ok(manifest.levels.length >= 3);
  for (const rel of manifest.levels) {
    const level = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    const res = validateLevel(level);
    assert.equal(res.ok, true, `${rel}: ${res.error || ''}`);
    assert.ok(level.portal, `${rel} must define a portal`);
    assert.ok(Array.isArray(level.missions) && level.missions.length >= 1, `${rel} must define missions`);
  }
});

test('3D physics: player moves along Z depth lane and clamps cleanly', () => {
  const player = makePlayer(2, 1);
  player.z = 0; player.vz = 0; player.grounded = true;
  const platforms = [{ x: -4, y: 0, w: 20, h: 1, d: 9, style: 'grass' }];
  for (let i = 0; i < 30; i++) {
    stepPlayerPhysics(player, { down: true }, 1 / 60, platforms, DEFAULT_PLAYER_MOD);
  }
  assert.ok(player.z > 1.5, `expected positive Z movement, got ${player.z}`);
  assert.ok(player.z <= 4.1, 'Z lane should stay clamped inside arena');
});

test('OTA updater: compareSemver accurately detects patch/minor/major updates', () => {
  assert.equal(compareSemver('2.0.1', '2.0.0'), 1);
  assert.equal(compareSemver('2.1.0', '2.0.9'), 1);
  assert.equal(compareSemver('3.0.0', '2.9.9'), 1);
  assert.equal(compareSemver('2.0.0', '2.0.0'), 0);
  assert.equal(compareSemver('1.9.9', '2.0.0'), -1);
});
