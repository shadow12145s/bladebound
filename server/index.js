/**
 * BLADEBOUND v2.0 — Lightweight Co-op Room WebSocket Server
 *
 * Deployable to Railway, Fly.io, or any Node 18+ host.
 * Syncs room members' 3D positions, facing angles, levels, and slash animations.
 */
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8080);
const rooms = new Map(); // roomCode -> Map<playerId, { ws, state }>

const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url === '/api/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'bladebound-coop', rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { 'content-type': 'text/plain' });
  res.end('BLADEBOUND Co-op Server running. Connect via WebSocket.');
});

const wss = new WebSocketServer({ server });

function broadcastRoom(code) {
  const room = rooms.get(code);
  if (!room) return;
  const players = [];
  for (const [, entry] of room) players.push(entry.state);
  const payload = JSON.stringify({ type: 'state', players });
  for (const [, entry] of room) {
    if (entry.ws.readyState === 1) entry.ws.send(payload);
  }
}

wss.on('connection', (ws) => {
  let currentRoom = null;
  let playerId = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'join') {
      const code = String(msg.room || 'GLOBAL').toUpperCase().slice(0, 8);
      const id = String(msg.id || '').slice(0, 16);
      if (!id) return;
      currentRoom = code;
      playerId = id;
      if (!rooms.has(code)) rooms.set(code, new Map());
      rooms.get(code).set(id, {
        ws,
        state: { id, name: String(msg.name || 'Warden').slice(0, 14), x: 2, y: 2, z: 0, facingAngle: 0, levelIndex: 0, attacking: false },
      });
      broadcastRoom(code);
      return;
    }

    if (msg.type === 'update' && currentRoom && playerId) {
      const room = rooms.get(currentRoom);
      const entry = room?.get(playerId);
      if (!entry) return;
      entry.state = {
        ...entry.state,
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        z: Number(msg.z) || 0,
        facingAngle: Number(msg.facingAngle) || 0,
        levelIndex: Number(msg.levelIndex) || 0,
        attacking: !!msg.attacking,
      };
      broadcastRoom(currentRoom);
    }
  });

  ws.on('close', () => {
    if (!currentRoom || !playerId) return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    room.delete(playerId);
    if (room.size === 0) rooms.delete(currentRoom);
    else broadcastRoom(currentRoom);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`BLADEBOUND Co-op Server listening on :${PORT}`);
});
