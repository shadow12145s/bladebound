/**
 * BLADEBOUND v2.0 — Pure 3D Physics & Combat Math (zero DOM/Three.js deps)
 */

export const DEFAULT_PLAYER_MOD = {
  maxHp: 100,
  maxMp: 60,
  moveSpeed: 9.8,
  jumpForce: 14.8,
  gravity: 34,
  maxJumps: 2,
  dashSpeed: 23,
  dashDuration: 0.16,
  dashCooldown: 0.85,
  swordDamage: 24,
  swordRange: 3.1,
  swordCooldown: 0.23,
  spellDamage: 34,
  spellCost: 18,
  spellSpeed: 19,
  mpRegen: 5.0,
};

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function aabbOverlap(a, b) {
  const azMin = a.zMin != null ? a.zMin : -99;
  const azMax = a.zMax != null ? a.zMax : 99;
  const bzMin = b.zMin != null ? b.zMin : -99;
  const bzMax = b.zMax != null ? b.zMax : 99;
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y &&
    azMin < bzMax &&
    azMax > bzMin
  );
}

export function platformBox(p) {
  const pz = p.z || 0;
  const pd = p.d != null ? p.d : 9.0;
  return {
    x: p.x,
    y: p.y,
    w: p.w,
    h: p.h,
    zMin: pz - pd * 0.5,
    zMax: pz + pd * 0.5,
  };
}

export function entityBox(entity) {
  const ez = entity.z || 0;
  const halfD = (entity.d != null ? entity.d : entity.w) * 0.5;
  return {
    x: entity.x - entity.w * 0.5,
    y: entity.y,
    w: entity.w,
    h: entity.h,
    zMin: ez - halfD,
    zMax: ez + halfD,
  };
}

export function updateMovingPlatforms(platforms, time) {
  for (const p of platforms) {
    if (p.style !== 'moving') {
      p._dx = 0; p._dy = 0; p._dz = 0;
      continue;
    }
    const prevX = p.x;
    const prevY = p.y;
    const prevZ = p.z || 0;
    const s = Math.sin(time * (p.speed || 1.1) + (p.phase || 0)) * 0.5 + 0.5;
    p.x = p.baseX + (p.dx || 0) * s;
    p.y = p.baseY + (p.dy || 0) * s;
    p.z = (p.baseZ || 0) + (p.dz || 0) * s;
    p._dx = p.x - prevX;
    p._dy = p.y - prevY;
    p._dz = p.z - prevZ;
  }
}

export function getSwordHitbox(player, stats) {
  const range = stats.swordRange || 3.1;
  const angle = player.facingAngle != null
    ? player.facingAngle
    : (player.facing >= 0 ? 0 : Math.PI);
  const fx = Math.cos(angle);
  const fz = Math.sin(angle);
  const cx = player.x + fx * (range * 0.5);
  const cz = (player.z || 0) + fz * (range * 0.5);
  const halfX = Math.max(1.1, Math.abs(fx) * range * 0.55 + 0.85);
  const halfZ = Math.max(1.4, Math.abs(fz) * range * 0.55 + 1.1);
  return {
    x: cx - halfX,
    y: player.y + 0.1,
    w: halfX * 2,
    h: Math.max(1.8, player.h * 1.05),
    zMin: cz - halfZ,
    zMax: cz + halfZ,
  };
}

function moveToward(cur, target, maxDelta) {
  if (cur < target) return Math.min(target, cur + maxDelta);
  if (cur > target) return Math.max(target, cur - maxDelta);
  return cur;
}

export function stepPlayerPhysics(player, input, dt, platforms, stats) {
  const events = { jumped: false, doubleJumped: false, landed: false, dashed: false };

  if (player.z == null) player.z = 0;
  if (player.vz == null) player.vz = 0;
  if (player.facingAngle == null) player.facingAngle = player.facing >= 0 ? 0 : Math.PI;

  const prevGrounded = player.grounded;
  const prevY = player.y;

  player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  player.dashTimer = Math.max(0, player.dashTimer - dt);
  player.dashCooldownTimer = Math.max(0, player.dashCooldownTimer - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.attackCooldownTimer = Math.max(0, player.attackCooldownTimer - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  player.comboTimer = Math.max(0, player.comboTimer - dt);

  if (player.comboTimer <= 0) player.comboStep = 0;
  if (input.jumpPressed) player.jumpBufferTimer = 0.13;

  if (player.ridingPlatform) {
    player.x += player.ridingPlatform._dx || 0;
    player.y += player.ridingPlatform._dy || 0;
    player.z += player.ridingPlatform._dz || 0;
  }

  let moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let moveZ = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 1) { moveX /= mag; moveZ /= mag; }

  if (mag > 0.05 && player.dashTimer <= 0 && player.hurtTimer <= 0) {
    player.facingAngle = Math.atan2(moveZ, moveX);
    if (Math.abs(moveX) > 0.05) player.facing = moveX >= 0 ? 1 : -1;
  }

  if (input.dashPressed && player.dashCooldownTimer <= 0 && player.dashTimer <= 0) {
    player.dashTimer = stats.dashDuration;
    player.dashCooldownTimer = stats.dashCooldown;
    player.invulnTimer = Math.max(player.invulnTimer, stats.dashDuration + 0.06);
    player.vx = Math.cos(player.facingAngle) * stats.dashSpeed;
    player.vz = Math.sin(player.facingAngle) * stats.dashSpeed;
    player.vy = 0;
    events.dashed = true;
  }

  if (player.dashTimer > 0) {
    player.vx = Math.cos(player.facingAngle) * stats.dashSpeed;
    player.vz = Math.sin(player.facingAngle) * stats.dashSpeed;
    player.vy = 0;
  } else if (player.hurtTimer > 0) {
    const damp = Math.pow(0.08, dt);
    player.vx *= damp;
    player.vz *= damp;
  } else {
    const targetVx = moveX * stats.moveSpeed;
    const targetVz = moveZ * stats.moveSpeed * 0.88;
    const accel = player.grounded ? 56 : 34;
    player.vx = moveToward(player.vx, targetVx, accel * dt);
    player.vz = moveToward(player.vz, targetVz, accel * dt);
  }

  if (player.jumpBufferTimer > 0) {
    if (player.coyoteTimer > 0) {
      player.vy = stats.jumpForce;
      player.grounded = false;
      player.ridingPlatform = null;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.jumpsUsed = 1;
      events.jumped = true;
    } else if (player.jumpsUsed < (stats.maxJumps || 2)) {
      player.vy = stats.jumpForce * 0.92;
      player.grounded = false;
      player.ridingPlatform = null;
      player.jumpBufferTimer = 0;
      player.jumpsUsed += 1;
      events.doubleJumped = true;
    }
  }

  if (input.jumpReleased && player.vy > 5.5 && player.dashTimer <= 0) {
    player.vy *= 0.56;
  }

  if (player.dashTimer <= 0) {
    player.vy = Math.max(-28, player.vy - stats.gravity * dt);
  }

  player.x += player.vx * dt;
  const boxX = entityBox(player);
  for (const p of platforms) {
    if (p.oneWay) continue;
    const pb = platformBox(p);
    if (aabbOverlap(boxX, pb)) {
      if (player.vx > 0 && boxX.x + boxX.w - player.vx * dt <= pb.x + 0.22) {
        player.x = pb.x - player.w * 0.5;
        player.vx = 0;
      } else if (player.vx < 0 && boxX.x - player.vx * dt >= pb.x + pb.w - 0.22) {
        player.x = pb.x + pb.w + player.w * 0.5;
        player.vx = 0;
      }
      boxX.x = player.x - player.w * 0.5;
    }
  }

  player.z = clamp(player.z + player.vz * dt, -4.1, 4.1);

  player.y += player.vy * dt;
  player.grounded = false;
  player.ridingPlatform = null;
  const boxY = entityBox(player);
  for (const p of platforms) {
    const pb = platformBox(p);
    if (!aabbOverlap(boxY, pb)) continue;
    const platTop = pb.y + pb.h;
    const wasAbove = prevY >= platTop - 0.3 - Math.max(0, p._dy || 0);
    if (player.vy <= 0 && wasAbove) {
      player.y = platTop;
      player.vy = 0;
      player.grounded = true;
      player.coyoteTimer = 0.12;
      player.jumpsUsed = 0;
      player.ridingPlatform = p.style === 'moving' ? p : null;
      boxY.y = player.y;
    } else if (!p.oneWay && player.vy > 0 && prevY + player.h <= pb.y + 0.25) {
      player.y = pb.y - player.h;
      player.vy = 0;
      boxY.y = player.y;
    }
  }

  if (player.grounded && !prevGrounded) events.landed = true;
  player.mp = Math.min(stats.maxMp, player.mp + (stats.mpRegen || 5.0) * dt);

  return events;
}

export function comboDamage(stats, comboStep) {
  const mults = [1, 1.2, 1.52];
  const m = mults[clamp(comboStep, 0, mults.length - 1)];
  return Math.round(stats.swordDamage * m);
}
