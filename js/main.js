/**
 * BLADEBOUND v2.0 — Boot, UI, 3D Input, Missions, Co-op, OTA Updater & Mod Studio
 */
import { BladeboundEngine } from './engine.js';
import { BladeboundNetwork } from './network.js';
import {
  loadManifestAndAssets, normalizeMod, saveMod, clearSavedMod,
  saveCustomLevel, clearCustomLevel,
} from './mod-loader.js';
import {
  checkForOtaUpdate, applyOtaPatch, getInstalledVersion, registerServiceWorker,
} from './updater.js';
import { unlockAudio, startMusic, stopMusic, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);

let engine = null;
let network = null;
let levels = [];
let baseMod = null;
let activeMod = null;
let selectedLevelIdx = 0;
let inGame = false;
let pendingUpdate = null;

const isTouch = () => window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

function showOverlay(id) {
  for (const ov of ['title-overlay', 'pause-overlay', 'end-overlay', 'mod-modal', 'coop-modal', 'update-modal']) {
    $(ov)?.classList.toggle('hidden', ov !== id);
  }
}

function hideAllOverlays() {
  for (const ov of ['title-overlay', 'pause-overlay', 'end-overlay', 'mod-modal', 'coop-modal', 'update-modal']) {
    $(ov)?.classList.add('hidden');
  }
}

function setModStatus(msg, isErr = false) {
  const el = $('mod-status');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('err', isErr);
}

function showMissionBanner(text) {
  const el = $('mission-toast');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function renderLevelButtons() {
  const wrap = $('level-select');
  if (!wrap) return;
  wrap.innerHTML = '';
  levels.forEach((lvl, idx) => {
    const btn = document.createElement('button');
    btn.className = 'lvl-btn' + (idx === selectedLevelIdx ? ' active' : '');
    btn.textContent = lvl.isCustom ? `★ ${lvl.name || 'Custom Level'}` : `${idx + 1}. ${lvl.name}`;
    btn.addEventListener('click', () => {
      selectedLevelIdx = idx;
      renderLevelButtons();
      engine.loadLevel(idx);
    });
    wrap.appendChild(btn);
  });
}

function populateModStudio() {
  if (!activeMod) return;
  $('m-name').value = activeMod.name;
  $('m-hp').value = activeMod.player.maxHp;
  $('m-mp').value = activeMod.player.maxMp;
  $('m-speed').value = activeMod.player.moveSpeed;
  $('m-jump').value = activeMod.player.jumpForce;
  $('m-gravity').value = activeMod.player.gravity;
  $('m-jumps').value = activeMod.player.maxJumps;
  $('m-sword').value = activeMod.player.swordDamage;
  $('m-spell').value = activeMod.player.spellDamage;
  $('m-cost').value = activeMod.player.spellCost;
  $('m-hero-col').value = activeMod.visuals.heroColor;
  $('m-cloak-col').value = activeMod.visuals.cloakColor;
  $('m-blade-col').value = activeMod.visuals.bladeColor;
  $('m-spell-col').value = activeMod.visuals.spellColor;
  $('mod-json-area').value = JSON.stringify(activeMod, null, 2);
  $('level-json-area').value = JSON.stringify(levels[selectedLevelIdx] || levels[0], null, 2);
}

function updateHud(h) {
  $('hp-fill').style.width = `${Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100))}%`;
  $('hp-text').textContent = String(h.hp);
  $('mp-fill').style.width = `${Math.max(0, Math.min(100, (h.mp / Math.max(1, h.maxMp)) * 100))}%`;
  $('mp-text').textContent = String(h.mp);
  $('shard-count').textContent = String(h.shards);
  const dashChip = $('dash-chip');
  dashChip.textContent = h.dashReady ? 'DASH READY' : 'DASH...';
  dashChip.classList.toggle('off', !h.dashReady);
  $('mod-chip').textContent = h.modName;
  $('level-label').textContent = h.levelName;

  const mBox = $('mission-box');
  if (mBox && Array.isArray(h.missions) && h.missions.length) {
    mBox.classList.remove('hidden');
    mBox.innerHTML = h.missions.map((m) =>
      `<div class="m-item ${m.done ? 'done' : ''}">${m.done ? '✓' : '○'} ${m.title} <span>${m.current || 0}/${m.target || 1}</span></div>`
    ).join('');
  } else if (mBox) {
    mBox.classList.add('hidden');
  }

  const bossHud = $('boss-hud');
  if (h.boss) {
    bossHud.classList.remove('hidden');
    $('boss-name').textContent = h.boss.name;
    $('boss-fill').style.width = `${Math.max(0, (h.boss.hp / Math.max(1, h.boss.maxHp)) * 100)}%`;
  } else {
    bossHud.classList.add('hidden');
  }
}

function spawnDamageText(x, y, text, color) {
  const layer = $('damage-layer');
  if (!layer) return;
  const el = document.createElement('div');
  el.className = 'dmg-pop';
  el.style.left = `${x}px`; el.style.top = `${y}px`; el.style.color = color;
  el.textContent = text;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 750);
}

function startGame(levelIdx = selectedLevelIdx) {
  unlockAudio();
  startMusic();
  inGame = true;
  selectedLevelIdx = levelIdx;
  engine.loadLevel(levelIdx);
  engine.setPaused(false);
  engine.start();
  hideAllOverlays();
  $('hud').classList.remove('hidden');
  $('touch-controls').classList.toggle('hidden', !isTouch());
}

function openOverlayPaused(id) {
  if (id === 'mod-modal') { populateModStudio(); setModStatus(''); }
  engine.setPaused(true);
  showOverlay(id);
}

function closeModal() {
  if (inGame) showOverlay('pause-overlay');
  else showOverlay('title-overlay');
}

function showUpdatePopup(info) {
  pendingUpdate = info;
  $('update-title').textContent = `Update v${info.remoteVersion} Ready`;
  $('update-sub').textContent = `Current: v${info.currentVersion} → New: v${info.remoteVersion}. Patches install live without reinstalling the APK.`;
  const list = $('update-notes');
  list.innerHTML = (info.notes || []).map((n) => `<li>${n}</li>`).join('');
  $('update-progress-wrap').classList.add('hidden');
  $('update-progress-text').textContent = '';
  $('btn-update-now').disabled = false;
  showOverlay('update-modal');
}

function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      document.body.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {});
    } else {
      document.exitFullscreen?.()?.catch?.(() => {});
    }
  } catch { /* ignore */ }
}

function bindTouchHold(el, onDown, onUp) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); unlockAudio(); el.classList.add('active'); onDown();
  });
  const end = (e) => {
    e.preventDefault(); el.classList.remove('active'); if (onUp) onUp();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
}

function setupControls() {
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyF') { toggleFullscreen(); return; }
    if (e.code === 'KeyM') { setMuted(!isMuted()); return; }
    if (e.code === 'Escape' && inGame) {
      if (!$('mod-modal').classList.contains('hidden') || !$('coop-modal').classList.contains('hidden')) { closeModal(); return; }
      const paused = !engine.paused;
      engine.setPaused(paused);
      if (paused) showOverlay('pause-overlay'); else hideAllOverlays();
      return;
    }
    if (!inGame || engine.paused || e.repeat) return;
    unlockAudio();
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': engine.input.left = true; break;
      case 'ArrowRight': case 'KeyD': engine.input.right = true; break;
      case 'ArrowUp': case 'KeyW': engine.input.up = true; break;
      case 'ArrowDown': case 'KeyS': engine.input.down = true; break;
      case 'Space': engine.input.jumpPressed = true; break;
      case 'KeyJ': case 'KeyZ': engine.input.attackPressed = true; break;
      case 'KeyK': case 'KeyX': engine.input.spellPressed = true; break;
      case 'KeyL': case 'ShiftLeft': case 'ShiftRight': engine.input.dashPressed = true; break;
    }
  });

  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': engine.input.left = false; break;
      case 'ArrowRight': case 'KeyD': engine.input.right = false; break;
      case 'ArrowUp': case 'KeyW': engine.input.up = false; break;
      case 'ArrowDown': case 'KeyS': engine.input.down = false; break;
      case 'Space': engine.input.jumpReleased = true; break;
    }
  });

  bindTouchHold($('t-left'), () => { engine.input.left = true; }, () => { engine.input.left = false; });
  bindTouchHold($('t-right'), () => { engine.input.right = true; }, () => { engine.input.right = false; });
  bindTouchHold($('t-up'), () => { engine.input.up = true; }, () => { engine.input.up = false; });
  bindTouchHold($('t-down'), () => { engine.input.down = true; }, () => { engine.input.down = false; });
  bindTouchHold($('t-jump'), () => { engine.input.jumpPressed = true; }, () => { engine.input.jumpReleased = true; });
  bindTouchHold($('t-attack'), () => { engine.input.attackPressed = true; });
  bindTouchHold($('t-spell'), () => { engine.input.spellPressed = true; });
  bindTouchHold($('t-dash'), () => { engine.input.dashPressed = true; });
}

function setupUi() {
  $('btn-play').addEventListener('click', () => startGame(selectedLevelIdx));
  $('btn-mods-title').addEventListener('click', () => openOverlayPaused('mod-modal'));
  $('btn-mods-hud').addEventListener('click', () => openOverlayPaused('mod-modal'));
  $('btn-mods-pause').addEventListener('click', () => openOverlayPaused('mod-modal'));
  $('btn-mod-close').addEventListener('click', closeModal);

  $('btn-coop-title').addEventListener('click', () => openOverlayPaused('coop-modal'));
  $('btn-coop-hud').addEventListener('click', () => openOverlayPaused('coop-modal'));
  $('btn-coop-pause').addEventListener('click', () => openOverlayPaused('coop-modal'));
  $('btn-coop-close').addEventListener('click', closeModal);

  $('btn-coop-connect').addEventListener('click', () => {
    const ok = network.connect($('coop-url').value, $('coop-room').value, $('coop-name').value);
    if (!ok) $('coop-status').textContent = 'Enter a ws:// or wss:// server URL (see server/index.js).';
  });
  $('btn-coop-disconnect').addEventListener('click', () => network.disconnect());

  $('btn-check-update').addEventListener('click', async () => {
    $('version-badge').textContent = `v${getInstalledVersion()} · Checking...`;
    const res = await checkForOtaUpdate();
    $('version-badge').textContent = `v${getInstalledVersion()}`;
    if (res.available) showUpdatePopup(res);
    else showMissionBanner(`Up to date (v${getInstalledVersion()})`);
  });

  $('btn-update-later').addEventListener('click', closeModal);
  $('btn-update-now').addEventListener('click', async () => {
    if (!pendingUpdate) return;
    $('btn-update-now').disabled = true;
    $('update-progress-wrap').classList.remove('hidden');
    await applyOtaPatch(pendingUpdate, (pct, file) => {
      $('update-progress-fill').style.width = `${pct}%`;
      $('update-progress-text').textContent = `Downloading patch ${pct}% (${file})`;
    });
    $('update-progress-text').textContent = 'Patch installed! Reloading...';
    setTimeout(() => location.reload(), 650);
  });

  $('btn-pause').addEventListener('click', () => { if (inGame) { engine.setPaused(true); showOverlay('pause-overlay'); } });
  $('btn-resume').addEventListener('click', () => { engine.setPaused(false); hideAllOverlays(); });
  $('btn-restart').addEventListener('click', () => startGame(selectedLevelIdx));
  $('btn-home').addEventListener('click', () => {
    inGame = false; stopMusic(); engine.setPaused(true);
    $('hud').classList.add('hidden'); $('touch-controls').classList.add('hidden'); showOverlay('title-overlay');
  });
  $('btn-mute').addEventListener('click', () => { setMuted(!isMuted()); $('btn-mute').textContent = isMuted() ? '✕' : '♪'; });
  $('btn-fullscreen').addEventListener('click', toggleFullscreen);
  $('btn-fs-pause').addEventListener('click', toggleFullscreen);
  $('btn-end-home').addEventListener('click', () => {
    inGame = false; stopMusic(); $('hud').classList.add('hidden'); $('touch-controls').classList.add('hidden'); showOverlay('title-overlay');
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active'); $(`tab-${btn.dataset.tab}`)?.classList.add('active');
    });
  });

  $('btn-mod-apply').addEventListener('click', () => {
    activeMod = saveMod({
      ...activeMod,
      name: $('m-name').value || 'Custom Mod',
      player: {
        ...activeMod.player,
        maxHp: Number($('m-hp').value), maxMp: Number($('m-mp').value),
        moveSpeed: Number($('m-speed').value), jumpForce: Number($('m-jump').value),
        gravity: Number($('m-gravity').value), maxJumps: Number($('m-jumps').value),
        swordDamage: Number($('m-sword').value), spellDamage: Number($('m-spell').value),
        spellCost: Number($('m-cost').value),
      },
      visuals: {
        ...activeMod.visuals,
        heroColor: $('m-hero-col').value, cloakColor: $('m-cloak-col').value,
        bladeColor: $('m-blade-col').value, spellColor: $('m-spell-col').value,
      },
    });
    engine.setMod(activeMod); populateModStudio();
    setModStatus(`Applied & saved mod "${activeMod.name}".`);
  });

  $('btn-mod-reset').addEventListener('click', () => {
    clearSavedMod(); activeMod = normalizeMod(baseMod);
    engine.setMod(activeMod); populateModStudio();
    setModStatus('Reset to default Bladebound Standard.');
  });

  $('btn-json-apply').addEventListener('click', () => {
    try {
      activeMod = saveMod(JSON.parse($('mod-json-area').value));
      engine.setMod(activeMod); populateModStudio();
      setModStatus(`Imported mod JSON "${activeMod.name}".`);
    } catch (e) { setModStatus(`Invalid JSON: ${e.message}`, true); }
  });

  $('btn-json-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('mod-json-area').value); setModStatus('Mod JSON copied.'); }
    catch { setModStatus('Select the text and copy manually.', true); }
  });

  $('btn-level-save').addEventListener('click', () => {
    try {
      const parsed = JSON.parse($('level-json-area').value);
      const res = saveCustomLevel(parsed);
      if (!res.ok) { setModStatus(res.error, true); return; }
      const existingIdx = levels.findIndex((l) => l.isCustom);
      if (existingIdx >= 0) levels[existingIdx] = { ...parsed, isCustom: true };
      else levels.push({ ...parsed, isCustom: true });
      selectedLevelIdx = levels.length - 1;
      engine.levels = levels; renderLevelButtons(); engine.loadLevel(selectedLevelIdx);
      setModStatus(`Custom level "${parsed.name || 'Custom'}" loaded!`);
    } catch (e) { setModStatus(`Invalid level JSON: ${e.message}`, true); }
  });

  $('btn-level-clear').addEventListener('click', () => {
    clearCustomLevel(); levels = levels.filter((l) => !l.isCustom);
    selectedLevelIdx = Math.min(selectedLevelIdx, levels.length - 1);
    engine.levels = levels; renderLevelButtons(); engine.loadLevel(selectedLevelIdx);
    setModStatus('Custom level removed.');
  });
}

async function boot() {
  registerServiceWorker();
  $('version-badge').textContent = `v${getInstalledVersion()}`;

  const data = await loadManifestAndAssets();
  levels = data.levels; baseMod = data.baseMod; activeMod = data.activeMod;

  network = new BladeboundNetwork({
    onPlayers: (map) => engine?.syncRemotePlayers(map),
    onStatus: (msg) => {
      if ($('coop-status')) $('coop-status').textContent = msg;
      if ($('net-chip')) $('net-chip').textContent = network?.connected ? `CO-OP (${network.roomCode})` : 'SOLO';
    },
  });

  engine = new BladeboundEngine({
    canvas: $('game-canvas'),
    network,
    onHud: updateHud,
    onDamageText: spawnDamageText,
    onMissionBanner: showMissionBanner,
    onLevelComplete: (nextIdx) => { selectedLevelIdx = nextIdx; engine.loadLevel(nextIdx); },
    onVictory: (shards) => {
      $('end-eyebrow').textContent = 'QUEST COMPLETE';
      $('end-title').textContent = 'The Warden Falls!';
      $('end-desc').textContent = `You conquered the Citadel Spire with ${shards} soul shards collected.`;
      $('btn-end-primary').textContent = 'PLAY AGAIN';
      $('btn-end-primary').onclick = () => { engine.shards = 0; startGame(0); };
      showOverlay('end-overlay');
    },
    onGameOver: () => {
      $('end-eyebrow').textContent = 'FALLEN';
      $('end-title').textContent = 'Try Again';
      $('end-desc').textContent = 'Tip: Open the Mod Studio anytime to tune speed, jumps, or blade damage.';
      $('btn-end-primary').textContent = 'RETRY LEVEL';
      $('btn-end-primary').onclick = () => startGame(selectedLevelIdx);
      showOverlay('end-overlay');
    },
  });

  engine.levels = levels; engine.setMod(activeMod); engine.loadLevel(0);
  engine.setPaused(true); engine.start();

  window.BLADEBOUND = {
    engine, network,
    getMod: () => activeMod,
    applyMod: (m) => { activeMod = saveMod(m); engine.setMod(activeMod); },
    showUpdatePopup,
  };

  renderLevelButtons();
  setupControls();
  setupUi();

  // Silent background OTA patch check (shows popup automatically if a newer patch is live)
  checkForOtaUpdate().then((res) => {
    if (res.available && !inGame) showUpdatePopup(res);
  }).catch(() => {});
}

boot().catch((err) => {
  console.error('BLADEBOUND boot failed:', err);
  document.body.innerHTML = `<div style="color:#fff;padding:24px;font-family:sans-serif">Failed to load BLADEBOUND: ${err.message}</div>`;
});
