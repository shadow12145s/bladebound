/**
 * BLADEBOUND v2.0 — In-Game OTA Patch Updater
 *
 * Checks remote `version.json` on GitHub Pages, compares semver against the
 * installed client version, and displays a sleek in-game patch popup. Clicking
 * "UPDATE NOW" fetches the updated patch files into Cache Storage via the
 * Service Worker and applies the update immediately without reinstalling the APK.
 */

export const LOCAL_VERSION = '2.0.0';
const INSTALLED_VERSION_KEY = 'bladebound_installed_version';
const DEFAULT_MANIFEST_URL = 'https://shadow12145s.github.io/bladebound/version.json';

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

export function getInstalledVersion() {
  try {
    return localStorage.getItem(INSTALLED_VERSION_KEY) || LOCAL_VERSION;
  } catch {
    return LOCAL_VERSION;
  }
}

export async function checkForOtaUpdate(manifestUrl = DEFAULT_MANIFEST_URL) {
  try {
    const res = await fetch(`${manifestUrl}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { available: false, error: `HTTP ${res.status}` };
    const remote = await res.json();
    const current = getInstalledVersion();
    const newer = compareSemver(remote.version, current) > 0;
    return {
      available: newer,
      currentVersion: current,
      remoteVersion: remote.version,
      notes: Array.isArray(remote.notes) ? remote.notes : [],
      patchFiles: Array.isArray(remote.patchFiles) ? remote.patchFiles : [],
      apkUrl: remote.apkUrl || null,
      manifest: remote,
    };
  } catch (err) {
    return { available: false, error: err?.message || 'Offline' };
  }
}

export async function applyOtaPatch(updateInfo, onProgress = () => {}) {
  const files = updateInfo.patchFiles || [];
  const cacheName = `bladebound-ota-${updateInfo.remoteVersion}`;
  let done = 0;
  let cache = null;
  try {
    if (typeof caches !== 'undefined') cache = await caches.open(cacheName);
  } catch { /* ignore if Cache API unavailable */ }

  for (const rel of files) {
    try {
      const res = await fetch(`${rel}?ota=${encodeURIComponent(updateInfo.remoteVersion)}`, { cache: 'no-store' });
      if (cache && res.ok) await cache.put(rel, res.clone());
    } catch { /* continue best-effort */ }
    done += 1;
    onProgress(Math.round((done / Math.max(1, files.length)) * 100), rel);
  }

  try {
    localStorage.setItem(INSTALLED_VERSION_KEY, updateInfo.remoteVersion);
  } catch { /* ignore */ }

  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'OTA_ACTIVATED', version: updateInfo.remoteVersion });
  }
  onProgress(100, 'Complete');
  return true;
}

export function registerServiceWorker() {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
