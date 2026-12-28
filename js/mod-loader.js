/**
 * BLADEBOUND — Runtime Mod Loader
 *
 * Loads JSON mods & level definitions from `mods/`, supports live user overrides
 * saved in localStorage, URL `?mod=` overrides, and safe validation/merging so
 * custom mods can tweak stats, colors, weapons, or add whole custom levels.
 */
import { DEFAULT_PLAYER_MOD, clamp } from './physics.js';

const STORAGE_MOD_KEY = 'bladebound_active_mod_v1';
const STORAGE_CUSTOM_LEVEL_KEY = 'bladebound_custom_level_v1';

export const DEFAULT_VISUALS = {
  heroColor: '#28c7b7',
  cloakColor: '#d94e4e',
  bladeColor: '#7ef9ff',
  spellColor: '#5ad7ff',
  damageNumbers: true,
  screenShake: true,
};

export const DEFAULT_MOD = {
  id: 'vanilla-plus',
  name: 'Bladebound Standard',
  author: 'Gameverse Studio',
  description: 'Default balanced tuning for Bladebound.',
  player: { ...DEFAULT_PLAYER_MOD },
  visuals: { ...DEFAULT_VISUALS },
};

function sanitizeNumber(value, fallback, min, max) {
  const n = Number(value);
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
}

function sanitizeColor(value, fallback) {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

/** Safely merge any partial mod JSON on top of DEFAULT_MOD. */
export function normalizeMod(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const p = src.player && typeof src.player === 'object' ? src.player : {};
  const v = src.visuals && typeof src.visuals === 'object' ? src.visuals : {};
  return {
    id: typeof src.id === 'string' && src.id.trim() ? src.id.trim().slice(0, 48) : DEFAULT_MOD.id,
    name: typeof src.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 64) : DEFAULT_MOD.name,
    author: typeof src.author === 'string' ? src.author.trim().slice(0, 48) : DEFAULT_MOD.author,
    description: typeof src.description === 'string' ? src.description.trim().slice(0, 200) : DEFAULT_MOD.description,
    player: {
      maxHp: Math.round(sanitizeNumber(p.maxHp, DEFAULT_PLAYER_MOD.maxHp, 20, 999)),
      maxMp: Math.round(sanitizeNumber(p.maxMp, DEFAULT_PLAYER_MOD.maxMp, 10, 500)),
      moveSpeed: sanitizeNumber(p.moveSpeed, DEFAULT_PLAYER_MOD.moveSpeed, 4, 24),
      jumpForce: sanitizeNumber(p.jumpForce, DEFAULT_PLAYER_MOD.jumpForce, 8, 28),
      gravity: sanitizeNumber(p.gravity, DEFAULT_PLAYER_MOD.gravity, 12, 65),
      maxJumps: Math.round(sanitizeNumber(p.maxJumps, DEFAULT_PLAYER_MOD.maxJumps, 1, 6)),
      dashSpeed: sanitizeNumber(p.dashSpeed, DEFAULT_PLAYER_MOD.dashSpeed, 10, 45),
      dashDuration: sanitizeNumber(p.dashDuration, DEFAULT_PLAYER_MOD.dashDuration, 0.08, 0.45),
      dashCooldown: sanitizeNumber(p.dashCooldown, DEFAULT_PLAYER_MOD.dashCooldown, 0.15, 4),
      swordDamage: Math.round(sanitizeNumber(p.swordDamage, DEFAULT_PLAYER_MOD.swordDamage, 5, 250)),
      swordRange: sanitizeNumber(p.swordRange, DEFAULT_PLAYER_MOD.swordRange, 1.5, 6),
      swordCooldown: sanitizeNumber(p.swordCooldown, DEFAULT_PLAYER_MOD.swordCooldown, 0.08, 1),
      spellDamage: Math.round(sanitizeNumber(p.spellDamage, DEFAULT_PLAYER_MOD.spellDamage, 5, 300)),
      spellCost: Math.round(sanitizeNumber(p.spellCost, DEFAULT_PLAYER_MOD.spellCost, 0, 120)),
      spellSpeed: sanitizeNumber(p.spellSpeed, DEFAULT_PLAYER_MOD.spellSpeed, 6, 40),
      mpRegen: sanitizeNumber(p.mpRegen, DEFAULT_PLAYER_MOD.mpRegen, 0, 40),
    },
    visuals: {
      heroColor: sanitizeColor(v.heroColor, DEFAULT_VISUALS.heroColor),
      cloakColor: sanitizeColor(v.cloakColor, DEFAULT_VISUALS.cloakColor),
      bladeColor: sanitizeColor(v.bladeColor, DEFAULT_VISUALS.bladeColor),
      spellColor: sanitizeColor(v.spellColor, DEFAULT_VISUALS.spellColor),
      damageNumbers: v.damageNumbers !== false,
      screenShake: v.screenShake !== false,
    },
  };
}

/** Validate a level JSON before building geometry. */
export function validateLevel(level) {
  if (!level || typeof level !== 'object') {
    return { ok: false, error: 'Level JSON must be an object.' };
  }
  if (!Array.isArray(level.platforms) || level.platforms.length === 0) {
    return { ok: false, error: 'Level must define at least one platform in "platforms".' };
  }
  for (let i = 0; i < level.platforms.length; i++) {
    const p = level.platforms[i];
    if (![p?.x, p?.y, p?.w, p?.h].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      return { ok: false, error: `Platform ${i} is missing numeric x, y, w, or h.` };
    }
    if (p.w <= 0 || p.h <= 0) {
      return { ok: false, error: `Platform ${i} must have positive w and h.` };
    }
  }
  if (!level.spawn || typeof level.spawn.x !== 'number' || typeof level.spawn.y !== 'number') {
    return { ok: false, error: 'Level must define numeric spawn { x, y }.' };
  }
  return { ok: true, level };
}

export function loadSavedMod() {
  try {
    const raw = localStorage.getItem(STORAGE_MOD_KEY);
    if (!raw) return null;
    return normalizeMod(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveMod(mod) {
  const clean = normalizeMod(mod);
  try {
    localStorage.setItem(STORAGE_MOD_KEY, JSON.stringify(clean));
  } catch { /* ignore storage errors */ }
  return clean;
}

export function clearSavedMod() {
  try { localStorage.removeItem(STORAGE_MOD_KEY); } catch { /* ignore */ }
}

export function loadSavedCustomLevel() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_LEVEL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validateLevel(parsed).ok ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCustomLevel(level) {
  const check = validateLevel(level);
  if (!check.ok) return check;
  try {
    localStorage.setItem(STORAGE_CUSTOM_LEVEL_KEY, JSON.stringify(level));
  } catch { /* ignore */ }
  return check;
}

export function clearCustomLevel() {
  try { localStorage.removeItem(STORAGE_CUSTOM_LEVEL_KEY); } catch { /* ignore */ }
}

export async function loadManifestAndAssets() {
  const manifestRes = await fetch('mods/mod-manifest.json');
  if (!manifestRes.ok) throw new Error('Failed to load mods/mod-manifest.json');
  const manifest = await manifestRes.json();

  const levels = [];
  for (const url of manifest.levels || []) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load level: ${url}`);
    const data = await res.json();
    const check = validateLevel(data);
    if (!check.ok) throw new Error(`${url}: ${check.error}`);
    levels.push(data);
  }

  let baseMod = DEFAULT_MOD;
  if (manifest.defaultMod) {
    try {
      const modRes = await fetch(manifest.defaultMod);
      if (modRes.ok) baseMod = normalizeMod(await modRes.json());
    } catch { /* fall back to DEFAULT_MOD */ }
  }

  // Optional saved user mod override
  const saved = loadSavedMod();
  const activeMod = saved || baseMod;
  const customLevel = loadSavedCustomLevel();
  if (customLevel) {
    levels.push({ ...customLevel, isCustom: true });
  }

  return { manifest, levels, baseMod, activeMod };
}
