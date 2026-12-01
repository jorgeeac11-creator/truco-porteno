import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import {
  GameMode,
  TeamId,
  TrucoAction,
  TrucoGameState,
  applyTrucoAction,
  createInitialMatch,
  sanitizeStateForSeat,
  seatCountForMode,
} from './src/shared/trucoEngine.js';
import { decideBotAction, getActiveBotSeat } from './src/shared/trucoBot.js';

interface RoomMember {
  socketId: string;
  userId: string;
  name: string;
  photoURL?: string;
  seatIndex: number;
  team: TeamId;
  ready: boolean;
  connected: boolean;
  disconnectedAt?: number;
  disconnectTimer?: ReturnType<typeof setTimeout>;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  team?: TeamId;
  channel: 'table' | 'team' | 'signal';
  text: string;
  signalCode?: string;
  timestamp: number;
}

interface TrucoRoom {
  code: string;
  name: string;
  mode: GameMode;
  targetPoints: 15 | 30;
  withFlor: boolean;
  isPrivate: boolean;
  hostSocketId: string;
  hostUserId: string;
  status: 'WAITING' | 'IN_GAME';
  members: RoomMember[];
  chat: ChatMessage[];
  gameState: TrucoGameState | null;
  createdAt: number;
  botTimer?: ReturnType<typeof setTimeout>;
}

const RECONNECT_GRACE_MS = 60_000;
const rooms = new Map<string, TrucoRoom>();
const socketToRoom = new Map<string, string>();

const SPECIAL_EVENTS = [
  {
    id: 'copa-portena-dic',
    title: 'Copa Porteña de Diciembre',
    subtitle: 'Torneo Mensual Global · Doble puntaje ELO',
    startsAt: new Date(Date.now() + 1000 * 60 * 45).toISOString(),
    mode: '1v1 & 2v2',
    prize: 'Mazo Edición Oro + Insignia Campeón + 1er Puesto Mensual',
    active: true,
  },
  {
    id: 'noche-pica-pica',
    title: 'Noche de Pica-Pica 3v3',
    subtitle: 'Mesas de 6 jugadores con Flor habilitada',
    startsAt: new Date(Date.now() + 1000 * 60 * 60 * 5).toISOString(),
    mode: '3v3',
    prize: 'Medalla Gallo de Plata + 500 pts de Temporada',
    active: false,
  },
  {
    id: 'domingo-de-bodegon',
    title: 'Domingo de Bodegón',
    subtitle: 'Maratón amistosa con salas privadas abiertas',
    startsAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    mode: 'Todos los modos',
    prize: 'Insignia Mate & Naipes + 300 pts de Temporada',
    active: false,
  },
];

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `TRK${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function publicRoomSummary(room: TrucoRoom) {
  return {
    code: room.code,
    name: room.name,
    mode: room.mode,
    targetPoints: room.targetPoints,
    withFlor: room.withFlor,
    isPrivate: room.isPrivate,
    status: room.status,
    playerCount: room.members.length,
    maxPlayers: seatCountForMode(room.mode),
    createdAt: room.createdAt,
  };
}

function getPublicRoomList() {
  return Array.from(rooms.values())
    .filter((r) => !r.isPrivate)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30)
    .map(publicRoomSummary);
}

function emitRoomState(io: SocketIOServer, room: TrucoRoom) {
  const pausedForReconnect = room.members.some((m) => !m.connected);
  const lobbyPayload = {
    code: room.code,
    name: room.name,
    mode: room.mode,
    targetPoints: room.targetPoints,
    withFlor: room.withFlor,
    isPrivate: room.isPrivate,
    status: room.status,
    hostSocketId: room.hostSocketId,
    maxPlayers: seatCountForMode(room.mode),
    pausedForReconnect,
    members: room.members.map((m) => ({
      socketId: m.socketId,
      userId: m.userId,
      name: m.name,
      photoURL: m.photoURL,
      seatIndex: m.seatIndex,
      team: m.team,
      ready: m.ready,
      connected: m.connected,
    })),
    chat: room.chat.slice(-50),
  };

  for (const member of room.members) {
    if (!member.connected) continue;
    const personalizedGame = room.gameState
      ? sanitizeStateForSeat(room.gameState, member.seatIndex)
      : null;

    const visibleChat = lobbyPayload.chat.filter(
      (msg) => msg.channel === 'table' || msg.team === member.team
    );

    io.to(member.socketId).emit('room:update', {
      room: {
        ...lobbyPayload,
        chat: visibleChat,
      },
      mySeatIndex: member.seatIndex,
      gameState: personalizedGame,
    });
  }
}

function scheduleBotIfNeeded(io: SocketIOServer, room: TrucoRoom) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = undefined;
  }
  if (!room.gameState) return;
  // Pause bot turns and automatic hand deals while a human player is reconnecting (60s window)
  if (room.members.some((m) => !m.connected)) return;

  if (room.gameState.phase === 'HAND_ENDED') {
    room.botTimer = setTimeout(() => {
      if (!room.gameState || room.gameState.phase !== 'HAND_ENDED') return;
      if (room.members.some((m) => !m.connected)) return;
      const res = applyTrucoAction(room.gameState, 0, { type: 'NEXT_HAND' });
      room.gameState = res.state;
      emitRoomState(io, room);
      scheduleBotIfNeeded(io, room);
    }, 3300);
    return;
  }

  const botSeat = getActiveBotSeat(room.gameState);
  if (botSeat === null) return;

  const isFreshTrickStart =
    room.gameState.phase === 'PLAYING' &&
    room.gameState.trickIndex > 0 &&
    (room.gameState.tricks[room.gameState.trickIndex]?.length ?? 0) === 0;

  room.botTimer = setTimeout(() => {
    if (!room.gameState) return;
    if (room.members.some((m) => !m.connected)) return;
    const action = decideBotAction(room.gameState, botSeat);
    if (!action) return;
    const res = applyTrucoAction(room.gameState, botSeat, action);
    if (!res.error) {
      room.gameState = res.state;
      emitRoomState(io, room);
      scheduleBotIfNeeded(io, room);
    }
  }, isFreshTrickStart ? 1650 : 850);
}

function finalizeMemberRemoval(
  io: SocketIOServer,
  room: TrucoRoom,
  leaving: RoomMember,
  reason: 'leave' | 'timeout'
) {
  if (leaving.disconnectTimer) {
    clearTimeout(leaving.disconnectTimer);
    leaving.disconnectTimer = undefined;
  }
  if (socketToRoom.get(leaving.socketId) === room.code) {
    socketToRoom.delete(leaving.socketId);
  }

  room.members = room.members.filter((m) => m.userId !== leaving.userId);

  if (room.members.length === 0) {
    if (room.botTimer) clearTimeout(room.botTimer);
    rooms.delete(room.code);
    io.emit('rooms:list', getPublicRoomList());
    return;
  }

  if (room.hostUserId === leaving.userId || room.hostSocketId === leaving.socketId) {
    const nextHost = room.members.find((m) => m.connected) ?? room.members[0];
    room.hostSocketId = nextHost.socketId;
    room.hostUserId = nextHost.userId;
  }

  room.chat.push({
    id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    senderId: 'system',
    senderName: 'Mesa',
    channel: 'table',
    text:
      reason === 'timeout'
        ? `${leaving.name} no volvió tras 60s y dejó la mesa.`
        : `${leaving.name} abandonó la partida.`,
    timestamp: Date.now(),
  });

  // If game in progress, convert departed player's seat to a bot so remaining players can finish
  if (room.gameState) {
    room.gameState = {
      ...room.gameState,
      seats: room.gameState.seats.map((s) =>
        s.seatIndex === leaving.seatIndex
          ? {
              ...s,
              isBot: true,
              connected: false,
              name: s.name.endsWith('(Bot)') ? s.name : `${s.name} (Bot)`,
            }
          : s
      ),
    };
    scheduleBotIfNeeded(io, room);
  }

  emitRoomState(io, room);
  io.emit('rooms:list', getPublicRoomList());
}

function leaveCurrentRoom(io: SocketIOServer, socket: Socket) {
  const code = socketToRoom.get(socket.id);
  if (!code) return;
  socketToRoom.delete(socket.id);
  socket.leave(code);

  const room = rooms.get(code);
  if (!room) return;

  const leaving = room.members.find((m) => m.socketId === socket.id);
  if (!leaving) return;

  finalizeMemberRemoval(io, room, leaving, 'leave');
}

function pauseMemberOnDisconnect(io: SocketIOServer, socket: Socket) {
  const code = socketToRoom.get(socket.id);
  if (!code) return;
  socketToRoom.delete(socket.id);

  const room = rooms.get(code);
  if (!room) return;

  const member = room.members.find((m) => m.socketId === socket.id);
  if (!member) return;

  member.connected = false;
  member.disconnectedAt = Date.now();
  if (member.disconnectTimer) {
    clearTimeout(member.disconnectTimer);
  }

  // Pause bot activity and mark seat disconnected (keep hand, score, and turn intact for 60s)
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = undefined;
  }

  if (room.gameState) {
    room.gameState = {
      ...room.gameState,
      seats: room.gameState.seats.map((s) =>
        s.seatIndex === member.seatIndex ? { ...s, connected: false } : s
      ),
    };
  }

  room.chat.push({
    id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    senderId: 'system',
    senderName: 'Mesa',
    channel: 'table',
    text: `${member.name} se desconectó. Su lugar y cartas quedan en pausa 60 segundos...`,
    timestamp: Date.now(),
  });

  member.disconnectTimer = setTimeout(() => {
    member.disconnectTimer = undefined;
    const currentRoom = rooms.get(code);
    if (!currentRoom) return;
    const stillOffline = currentRoom.members.find(
      (m) => m.userId === member.userId && !m.connected
    );
    if (!stillOffline) return;
    finalizeMemberRemoval(io, currentRoom, stillOffline, 'timeout');
  }, RECONNECT_GRACE_MS);

  emitRoomState(io, room);
}

function reconnectExistingMember(
  io: SocketIOServer,
  socket: Socket,
  room: TrucoRoom,
  existing: RoomMember,
  playerName?: string,
  photoURL?: string
) {
  const wasDisconnected = !existing.connected;
  if (existing.disconnectTimer) {
    clearTimeout(existing.disconnectTimer);
    existing.disconnectTimer = undefined;
  }
  if (existing.socketId !== socket.id && socketToRoom.get(existing.socketId) === room.code) {
    socketToRoom.delete(existing.socketId);
  }

  existing.socketId = socket.id;
  existing.connected = true;
  existing.disconnectedAt = undefined;
  if (playerName) existing.name = playerName;
  if (photoURL) existing.photoURL = photoURL;

  if (room.hostUserId === existing.userId) {
    room.hostSocketId = socket.id;
  }

  socketToRoom.set(socket.id, room.code);
  socket.join(room.code);

  if (room.gameState) {
    room.gameState = {
      ...room.gameState,
      seats: room.gameState.seats.map((s) =>
        s.seatIndex === existing.seatIndex
          ? { ...s, connected: true, isBot: false, name: existing.name }
          : s
      ),
    };
  }

  if (wasDisconnected) {
    room.chat.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      senderId: 'system',
      senderName: 'Mesa',
      channel: 'table',
      text: `${existing.name} se reconectó a la mesa.`,
      timestamp: Date.now(),
    });
  }

  emitRoomState(io, room);
  scheduleBotIfNeeded(io, room);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/events', (_req, res) => {
    res.json({ events: SPECIAL_EVENTS });
  });

  // Lightweight per-IP rate limiter for YouTube Data API v3 search quota protection
  const ytSearchRateMap = new Map<string, { count: number; resetAt: number }>();
  const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
  const decodeBasicEntities = (str: string) =>
    str
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');

  app.get('/api/youtube-search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
    const q = sanitizeText(rawQ, 100);
    if (!q) {
      res.status(400).json({ error: 'INVALID_QUERY', message: 'Escribí el nombre de una canción o artista.' });
      return;
    }

    const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'YOUTUBE_API_KEY_MISSING',
        message: 'Todavía no configuraste YOUTUBE_API_KEY en Secrets. Igual podés pegar un link de YouTube acá mismo.',
      });
      return;
    }

    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const now = Date.now();
    const bucket = ytSearchRateMap.get(clientIp);
    if (!bucket || now > bucket.resetAt) {
      ytSearchRateMap.set(clientIp, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 20) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Demasiadas búsquedas seguidas. Esperá unos segundos o pegá un link directo.',
      });
      return;
    } else {
      bucket.count += 1;
    }

    try {
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: '5',
        q,
        key: apiKey,
      });

      const ytRes = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        }
      );

      if (!ytRes.ok) {
        res.status(502).json({
          error: 'YOUTUBE_API_ERROR',
          message: 'YouTube no respondió a la búsqueda (revisá tu API Key o cuota). Podés pegar un link directo.',
        });
        return;
      }

      const data = (await ytRes.json()) as {
        items?: Array<{
          id?: { videoId?: string };
          snippet?: {
            title?: string;
            channelTitle?: string;
            thumbnails?: { default?: { url?: string } };
          };
        }>;
      };

      const items = (Array.isArray(data.items) ? data.items : [])
        .map((item) => {
          const videoId = typeof item?.id?.videoId === 'string' ? item.id.videoId : '';
          if (!YT_VIDEO_ID_RE.test(videoId)) return null;
          const title = decodeBasicEntities(sanitizeText(item?.snippet?.title, 120) || 'Video de YouTube');
          const channel = decodeBasicEntities(sanitizeText(item?.snippet?.channelTitle, 80) || 'YouTube');
          const rawThumb = item?.snippet?.thumbnails?.default?.url;
          const thumbnail =
            typeof rawThumb === 'string' && rawThumb.startsWith('https://')
              ? rawThumb.slice(0, 240)
              : undefined;
          return { videoId, title, channel, thumbnail };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 5);

      res.json({ items });
    } catch {
      res.status(504).json({
        error: 'YOUTUBE_TIMEOUT',
        message: 'No se pudo conectar con YouTube. Probá de nuevo o pegá un link directo.',
      });
    }
  });

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    path: '/socket.io',
    destroyUpgrade: false,
    cors: {
      origin: false, // Same-origin in AI Studio / browser
    },
  });

  io.on('connection', (socket) => {
    socket.emit('rooms:list', getPublicRoomList());

    socket.on('rooms:get', () => {
      socket.emit('rooms:list', getPublicRoomList());
    });

    socket.on(
      'room:create',
      (
        payload: {
          name?: string;
          mode?: GameMode;
          targetPoints?: 15 | 30;
          withFlor?: boolean;
          isPrivate?: boolean;
          player?: { id?: string; name?: string; photoURL?: string };
        },
        ack?: (res: { ok: boolean; code?: string; error?: string }) => void
      ) => {
        leaveCurrentRoom(io, socket);

        const mode: GameMode =
          payload?.mode === '2v2' || payload?.mode === '3v3' ? payload.mode : '1v1';
        const targetPoints: 15 | 30 = payload?.targetPoints === 15 ? 15 : 30;
        const withFlor = Boolean(payload?.withFlor);
        const isPrivate = Boolean(payload?.isPrivate);
        const playerName = sanitizeText(payload?.player?.name, 28) || 'Jugador';
        const playerId = sanitizeText(payload?.player?.id, 64) || socket.id;
        const photoURL =
          typeof payload?.player?.photoURL === 'string' &&
          payload.player.photoURL.startsWith('https://')
            ? payload.player.photoURL.slice(0, 300)
            : undefined;
        const roomName = sanitizeText(payload?.name, 40) || `Mesa de ${playerName}`;

        const code = generateRoomCode();
        const room: TrucoRoom = {
          code,
          name: roomName,
          mode,
          targetPoints,
          withFlor,
          isPrivate,
          hostSocketId: socket.id,
          hostUserId: playerId,
          status: 'WAITING',
          members: [
            {
              socketId: socket.id,
              userId: playerId,
              name: playerName,
              photoURL,
              seatIndex: 0,
              team: 'A',
              ready: true,
              connected: true,
            },
          ],
          chat: [
            {
              id: `sys_${Date.now()}`,
              senderId: 'system',
              senderName: 'Mesa',
              channel: 'table',
              text: `${playerName} abrió la mesa (${mode} · a ${targetPoints} pts${withFlor ? ' · con Flor' : ''}).`,
              timestamp: Date.now(),
            },
          ],
          gameState: null,
          createdAt: Date.now(),
        };

        rooms.set(code, room);
        socketToRoom.set(socket.id, code);
        socket.join(code);

        emitRoomState(io, room);
        io.emit('rooms:list', getPublicRoomList());
        ack?.({ ok: true, code });
      }
    );

    socket.on(
      'room:join',
      (
        payload: {
          code?: string;
          player?: { id?: string; name?: string; photoURL?: string };
        },
        ack?: (res: { ok: boolean; code?: string; reconnected?: boolean; error?: string }) => void
      ) => {
        const code = sanitizeText(payload?.code, 10).toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Sala no encontrada. Verificá el código.' });
          return;
        }

        const playerName = sanitizeText(payload?.player?.name, 28) || 'Jugador';
        const playerId = sanitizeText(payload?.player?.id, 64) || socket.id;
        const photoURL =
          typeof payload?.player?.photoURL === 'string' &&
          payload.player.photoURL.startsWith('https://')
            ? payload.player.photoURL.slice(0, 300)
            : undefined;

        // If this player already belongs to this room (e.g., reloading page), reconnect seamlessly
        const existingMember = room.members.find((m) => m.userId === playerId);
        if (existingMember) {
          const prevCode = socketToRoom.get(socket.id);
          if (prevCode && prevCode !== code) {
            leaveCurrentRoom(io, socket);
          }
          reconnectExistingMember(io, socket, room, existingMember, playerName, photoURL);
          ack?.({ ok: true, code: room.code, reconnected: true });
          return;
        }

        const maxPlayers = seatCountForMode(room.mode);
        if (room.status === 'IN_GAME') {
          ack?.({ ok: false, error: 'La partida ya comenzó.' });
          return;
        }
        if (room.members.length >= maxPlayers) {
          ack?.({ ok: false, error: 'La mesa está completa.' });
          return;
        }

        leaveCurrentRoom(io, socket);

        const usedSeats = new Set(room.members.map((m) => m.seatIndex));
        let seatIndex = 0;
        for (let i = 0; i < maxPlayers; i++) {
          if (!usedSeats.has(i)) {
            seatIndex = i;
            break;
          }
        }

        room.members.push({
          socketId: socket.id,
          userId: playerId,
          name: playerName,
          photoURL,
          seatIndex,
          team: seatIndex % 2 === 0 ? 'A' : 'B',
          ready: true,
          connected: true,
        });

        room.chat.push({
          id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          senderId: 'system',
          senderName: 'Mesa',
          channel: 'table',
          text: `${playerName} se sentó en la mesa.`,
          timestamp: Date.now(),
        });

        socketToRoom.set(socket.id, code);
        socket.join(code);

        emitRoomState(io, room);
        io.emit('rooms:list', getPublicRoomList());
        ack?.({ ok: true, code: room.code });
      }
    );

    socket.on(
      'room:reconnect',
      (
        payload: {
          code?: string;
          allowJoinIfWaiting?: boolean;
          player?: { id?: string; name?: string; photoURL?: string };
        },
        ack?: (res: {
          ok: boolean;
          code?: string;
          reconnected?: boolean;
          expired?: boolean;
          error?: string;
        }) => void
      ) => {
        const code = sanitizeText(payload?.code, 10).toUpperCase();
        const playerId = sanitizeText(payload?.player?.id, 64);
        const playerName = sanitizeText(payload?.player?.name, 28) || 'Jugador';
        const photoURL =
          typeof payload?.player?.photoURL === 'string' &&
          payload.player.photoURL.startsWith('https://')
            ? payload.player.photoURL.slice(0, 300)
            : undefined;

        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, expired: true, error: 'La sala ya no está disponible.' });
          return;
        }

        const existingMember = playerId
          ? room.members.find((m) => m.userId === playerId)
          : undefined;

        if (existingMember) {
          const prevCode = socketToRoom.get(socket.id);
          if (prevCode && prevCode !== code) {
            leaveCurrentRoom(io, socket);
          }
          reconnectExistingMember(io, socket, room, existingMember, playerName, photoURL);
          ack?.({ ok: true, code: room.code, reconnected: true });
          return;
        }

        // If arrived via shared invite URL (?sala=CODE) and room is still waiting, seat them cleanly
        const maxPlayers = seatCountForMode(room.mode);
        if (payload?.allowJoinIfWaiting && room.status === 'WAITING' && room.members.length < maxPlayers) {
          leaveCurrentRoom(io, socket);
          const usedSeats = new Set(room.members.map((m) => m.seatIndex));
          let seatIndex = 0;
          for (let i = 0; i < maxPlayers; i++) {
            if (!usedSeats.has(i)) {
              seatIndex = i;
              break;
            }
          }
          room.members.push({
            socketId: socket.id,
            userId: playerId || socket.id,
            name: playerName,
            photoURL,
            seatIndex,
            team: seatIndex % 2 === 0 ? 'A' : 'B',
            ready: true,
            connected: true,
          });
          room.chat.push({
            id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            senderId: 'system',
            senderName: 'Mesa',
            channel: 'table',
            text: `${playerName} se sentó en la mesa.`,
            timestamp: Date.now(),
          });
          socketToRoom.set(socket.id, code);
          socket.join(code);
          emitRoomState(io, room);
          io.emit('rooms:list', getPublicRoomList());
          ack?.({ ok: true, code: room.code, reconnected: false });
          return;
        }

        ack?.({
          ok: false,
          expired: true,
          error: room.status === 'IN_GAME' ? 'La partida ya está en curso.' : 'No se pudo reconectar a la mesa.',
        });
      }
    );

    socket.on('room:leave', () => {
      leaveCurrentRoom(io, socket);
    });

    socket.on('room:switch_seat', (payload: { seatIndex?: number }) => {
      const code = socketToRoom.get(socket.id);
      if (!code) return;
      const room = rooms.get(code);
      if (!room || room.status !== 'WAITING') return;
      const targetSeat = Number(payload?.seatIndex);
      const maxPlayers = seatCountForMode(room.mode);
      if (!Number.isInteger(targetSeat) || targetSeat < 0 || targetSeat >= maxPlayers) return;
      if (room.members.some((m) => m.seatIndex === targetSeat)) return;

      const member = room.members.find((m) => m.socketId === socket.id);
      if (!member) return;
      member.seatIndex = targetSeat;
      member.team = targetSeat % 2 === 0 ? 'A' : 'B';
      emitRoomState(io, room);
    });

    socket.on(
      'room:start',
      (
        payload: { fillWithBots?: boolean },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = socketToRoom.get(socket.id);
        if (!code) return;
        const room = rooms.get(code);
        if (!room) return;
        if (room.hostSocketId !== socket.id) {
          ack?.({ ok: false, error: 'Solo el anfitrión puede iniciar la partida.' });
          return;
        }
        const maxPlayers = seatCountForMode(room.mode);
        if (!payload?.fillWithBots && room.members.length < maxPlayers) {
          ack?.({ ok: false, error: 'Faltan jugadores o activá completar con bots.' });
          return;
        }

        const botNames = ['Don Osvaldo', 'La Tana', 'El Paisano', 'Cacho', 'Marita', 'Tito'];
        const seatsInput = [];
        for (let i = 0; i < maxPlayers; i++) {
          const human = room.members.find((m) => m.seatIndex === i);
          if (human) {
            seatsInput.push({
              id: human.userId,
              name: human.name,
              photoURL: human.photoURL,
              isBot: false,
            });
          } else {
            seatsInput.push({
              id: `bot_${room.code}_${i}`,
              name: `${botNames[i % botNames.length]} (Bot)`,
              isBot: true,
            });
          }
        }

        room.status = 'IN_GAME';
        room.gameState = createInitialMatch({
          matchId: `${room.code}_${Date.now()}`,
          mode: room.mode,
          targetPoints: room.targetPoints,
          withFlor: room.withFlor,
          players: seatsInput,
        });

        emitRoomState(io, room);
        io.emit('rooms:list', getPublicRoomList());
        scheduleBotIfNeeded(io, room);
        ack?.({ ok: true });
      }
    );

    socket.on(
      'game:action',
      (action: TrucoAction, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const code = socketToRoom.get(socket.id);
        if (!code) return;
        const room = rooms.get(code);
        if (!room || !room.gameState) return;
        if (room.members.some((m) => !m.connected)) {
          ack?.({ ok: false, error: 'Partida en pausa: esperando reconexión de un jugador...' });
          return;
        }

        const member = room.members.find((m) => m.socketId === socket.id);
        if (!member) return;

        const result = applyTrucoAction(room.gameState, member.seatIndex, action);
        if (result.error) {
          ack?.({ ok: false, error: result.error });
          return;
        }

        room.gameState = result.state;
        emitRoomState(io, room);
        scheduleBotIfNeeded(io, room);
        ack?.({ ok: true });
      }
    );

    socket.on('game:rematch', () => {
      const code = socketToRoom.get(socket.id);
      if (!code) return;
      const room = rooms.get(code);
      if (!room || !room.gameState) return;
      if (room.hostSocketId !== socket.id && room.gameState.phase !== 'MATCH_ENDED') return;

      room.gameState = createInitialMatch({
        matchId: `${room.code}_${Date.now()}`,
        mode: room.mode,
        targetPoints: room.targetPoints,
        withFlor: room.withFlor,
        players: room.gameState.seats.map((s) => ({
          id: s.id,
          name: s.name,
          photoURL: s.photoURL,
          isBot: s.isBot,
        })),
      });
      emitRoomState(io, room);
      scheduleBotIfNeeded(io, room);
    });

    socket.on(
      'chat:send',
      (payload: { text?: string; channel?: 'table' | 'team' | 'signal'; signalCode?: string }) => {
        const code = socketToRoom.get(socket.id);
        if (!code) return;
        const room = rooms.get(code);
        if (!room) return;
        const member = room.members.find((m) => m.socketId === socket.id);
        if (!member) return;

        const text = sanitizeText(payload?.text, 220);
        if (!text) return;
        const channel: 'table' | 'team' | 'signal' =
          payload?.channel === 'team' || payload?.channel === 'signal' ? payload.channel : 'table';

        const msg: ChatMessage = {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: member.userId,
          senderName: member.name,
          team: member.team,
          channel,
          text,
          signalCode: sanitizeText(payload?.signalCode, 32) || undefined,
          timestamp: Date.now(),
        };

        room.chat = [...room.chat.slice(-80), msg];

        for (const target of room.members) {
          if (!target.connected) continue;
          if (channel === 'table' || target.team === member.team) {
            io.to(target.socketId).emit('chat:message', msg);
          }
        }
      }
    );

    socket.on('disconnect', () => {
      pauseMemberOnDisconnect(io, socket);
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Truco Porteño server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Truco Porteño server:', err);
  process.exit(1);
});
