/**
 * BLADEBOUND — Pure 2.5D Physics & Combat Math (zero DOM/Three.js deps)
 *
 * Coordinate system:
 *  - +X right, +Y up
 *  - Platforms are axis-aligned boxes defined by bottom-left { x, y, w, h }
 *    so the top walkable surface is `p.y + p.h`.
 *  - Entities use { x, y, w, h } centered horizontally on `x` and bottom at `y`.
 */

export const DEFAULT_PLAYER_MOD = {
  maxHp: 100,
  maxMp: 60,
  moveSpeed: 9.5,
  jumpForce: 14.8,
  gravity: 34,
  maxJumps: 2,
  dashSpeed: 22,
  dashDuration: 0.16,
  dashCooldown: 0.9,
  swordDamage: 22,
  swordRange: 2.8,
  swordCooldown: 0.24,
  spellDamage: 32,
  spellCost: 18,
  spellSpeed: 18,
  mpRegen: 4.5,
};

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function aabbOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function entityBox(entity) {
  return {
    x: entity.x - entity.w * 0.5,
    y: entity.y,
    w: entity.w,
    h: entity.h,
  };
}

/** Update moving platforms in place and return displacement deltas. */
export function updateMovingPlatforms(platforms, time) {
  for (const p of platforms) {
    if (p.style !== 'moving') {
      p.vx = 0;
      p.vy = 0;
      p._dx = 0;
      p._dy = 0;
      continue;
    }
    const prevX = p.x;
    const prevY = p.y;
    const s = Math.sin(time * (p.speed || 1.1) + (p.phase || 0)) * 0.5 + 0.5;
    p.x = p.baseX + (p.dx || 0) * s;
    p.y = p.baseY + (p.dy || 0) * s;
    p._dx = p.x - prevX;
    p._dy = p.y - prevY;
  }
}

/** Compute sword attack hitbox in front of the player. */
export function getSwordHitbox(player, stats) {
  const range = stats.swordRange || 2.8;
  const facing = player.facing >= 0 ? 1 : -1;
  return {
    x: facing > 0 ? player.x - 0.25 : player.x - range + 0.25,
    y: player.y + 0.15,
    w: range,
    h: Math.max(1.5, player.h * 0.95),
  };
}

/** Step player physics, coyote time, jump buffering, dash, and platform resolution. */
export function stepPlayerPhysics(player, input, dt, platforms, stats) {
  const events = {
    jumped: false,
    doubleJumped: false,
    landed: false,
    dashed: false,
  };

  const prevGrounded = player.grounded;
  const prevY = player.y;

  // Timers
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

  if (input.jumpPressed) {
    player.jumpBufferTimer = 0.13;
  }

  // Carry player with the moving platform they stood on last tick
  if (player.ridingPlatform) {
    player.x += player.ridingPlatform._dx || 0;
    player.y += player.ridingPlatform._dy || 0;
  }

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0 && player.dashTimer <= 0 && player.hurtTimer <= 0) {
    player.facing = moveDir;
  }

  // Dash initiation
  if (input.dashPressed && player.dashCooldownTimer <= 0 && player.dashTimer <= 0) {
    player.dashTimer = stats.dashDuration;
    player.dashCooldownTimer = stats.dashCooldown;
    player.invulnTimer = Math.max(player.invulnTimer, stats.dashDuration + 0.06);
    player.vx = (player.facing >= 0 ? 1 : -1) * stats.dashSpeed;
    player.vy = 0;
    events.dashed = true;
  }

  // Horizontal velocity
  if (player.dashTimer > 0) {
    player.vx = (player.facing >= 0 ? 1 : -1) * stats.dashSpeed;
    player.vy = 0;
  } else if (player.hurtTimer > 0) {
    player.vx *= Math.pow(0.08, dt);
  } else {
    const targetVx = moveDir * stats.moveSpeed;
    const accel = player.grounded ? 55 : 32;
    if (player.vx < targetVx) player.vx = Math.min(targetVx, player.vx + accel * dt);
    else if (player.vx > targetVx) player.vx = Math.max(targetVx, player.vx - accel * dt);
  }

  // Jump (coyote + buffered + double jump)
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

  // Variable jump height cut when player releases jump early
  if (input.jumpReleased && player.vy > 5.5 && player.dashTimer <= 0) {
    player.vy *= 0.56;
  }

  // Gravity
  if (player.dashTimer <= 0) {
    player.vy = Math.max(-28, player.vy - stats.gravity * dt);
  }

  // Move X & resolve walls
  player.x += player.vx * dt;
  const boxX = entityBox(player);
  for (const p of platforms) {
    if (p.oneWay) continue;
    if (aabbOverlap(boxX, p)) {
      if (player.vx > 0 && boxX.x + boxX.w - player.vx * dt <= p.x + 0.2) {
        player.x = p.x - player.w * 0.5;
        player.vx = 0;
      } else if (player.vx < 0 && boxX.x - player.vx * dt >= p.x + p.w - 0.2) {
        player.x = p.x + p.w + player.w * 0.5;
        player.vx = 0;
      }
      boxX.x = player.x - player.w * 0.5;
    }
  }

  // Move Y & resolve floors/ceilings
  player.y += player.vy * dt;
  player.grounded = false;
  player.ridingPlatform = null;
  const boxY = entityBox(player);
  for (const p of platforms) {
    if (!aabbOverlap(boxY, p)) continue;
    const platTop = p.y + p.h;
    const wasAbove = prevY >= platTop - 0.28 - Math.max(0, p._dy || 0);
    if (player.vy <= 0 && wasAbove) {
      player.y = platTop;
      player.vy = 0;
      player.grounded = true;
      player.coyoteTimer = 0.12;
      player.jumpsUsed = 0;
      player.ridingPlatform = p.style === 'moving' ? p : null;
      boxY.y = player.y;
    } else if (!p.oneWay && player.vy > 0 && prevY + player.h <= p.y + 0.25) {
      player.y = p.y - player.h;
      player.vy = 0;
      boxY.y = player.y;
    }
  }

  if (player.grounded && !prevGrounded) events.landed = true;

  // Mana regen
  player.mp = Math.min(stats.maxMp, player.mp + (stats.mpRegen || 4.5) * dt);

  return events;
}

/** Compute damage multiplier for 3-hit sword combo. */
export function comboDamage(stats, comboStep) {
  const mults = [1, 1.18, 1.48];
  const m = mults[clamp(comboStep, 0, mults.length - 1)];
  return Math.round(stats.swordDamage * m);
}
