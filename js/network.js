/**
 * BLADEBOUND v2.0 — Optional Co-op Multiplayer Client (WebSocket / JSON)
 *
 * Works seamlessly in Solo / Offline mode when no server URL is configured,
 * and connects cleanly to any compatible Bladebound co-op WebSocket server
 * (see `server/index.js`, deployable to Railway in one click).
 */
export class BladeboundNetwork {
  constructor({ onPlayers, onStatus, onEmote } = {}) {
    this.onPlayers = onPlayers || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onEmote = onEmote || (() => {});
    this.ws = null;
    this.connected = false;
    this.roomCode = null;
    this.playerId = `p_${Math.random().toString(36).slice(2, 8)}`;
    this.playerName = 'Warden';
    this.remotePlayers = new Map();
  }

  connect(serverUrl, roomCode, playerName = 'Warden') {
    this.disconnect();
    const url = String(serverUrl || '').trim();
    if (!url) {
      this.onStatus('Offline (Solo Mode)');
      return false;
    }
    this.playerName = String(playerName || 'Warden').slice(0, 14);
    this.roomCode = String(roomCode || 'GLOBAL').toUpperCase().slice(0, 8);
    try {
      const wsUrl = url.replace(/^http/i, 'ws');
      this.onStatus(`Connecting to ${this.roomCode}...`);
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      ws.addEventListener('open', () => {
        this.connected = true;
        this.onStatus(`Online · Room ${this.roomCode}`);
        ws.send(JSON.stringify({
          type: 'join',
          room: this.roomCode,
          id: this.playerId,
          name: this.playerName,
        }));
      });
      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'state' && Array.isArray(msg.players)) {
            this.remotePlayers.clear();
            for (const p of msg.players) {
              if (p.id !== this.playerId) this.remotePlayers.set(p.id, p);
            }
            this.onPlayers(this.remotePlayers);
          } else if (msg.type === 'emote') {
            this.onEmote(msg);
          }
        } catch { /* ignore malformed packet */ }
      });
      ws.addEventListener('close', () => {
        this.connected = false;
        this.remotePlayers.clear();
        this.onPlayers(this.remotePlayers);
        this.onStatus('Disconnected (Solo Mode)');
      });
      ws.addEventListener('error', () => {
        this.onStatus('Server unreachable (Solo Mode)');
      });
      return true;
    } catch {
      this.onStatus('Offline (Solo Mode)');
      return false;
    }
  }

  sendState(state) {
    if (!this.connected || !this.ws || this.ws.readyState !== 1) return;
    this.ws.send(JSON.stringify({
      type: 'update',
      room: this.roomCode,
      id: this.playerId,
      name: this.playerName,
      ...state,
    }));
  }

  disconnect() {
    if (this.ws) {
      try { this.ws.close(); } catch { /* ignore */ }
      this.ws = null;
    }
    this.connected = false;
    this.remotePlayers.clear();
    this.onPlayers(this.remotePlayers);
  }
}
