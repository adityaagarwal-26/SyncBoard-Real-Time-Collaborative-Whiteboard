import { Server } from 'socket.io';
import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, ServerToClientEvents } from '@whiteboard/shared';
import type { BoardModel } from '../models/Board.js';
import type { SnapshotService } from '../services/snapshots.js';
import { PresenceManager } from './presence.js';
import { registerSocketHandlers } from './handlers.js';

export function attachRealtimeServer(
  httpServer: HttpServer,
  boardModel: BoardModel,
  snapshotService: SnapshotService,
  corsOrigin: string | string[] = '*'
): Server<ClientToServerEvents, ServerToClientEvents> {
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 1e6, // 1 MB payload cap
  });

  const presence = new PresenceManager();

  io.on('connection', (socket) => {
    registerSocketHandlers(io, socket, boardModel, snapshotService, presence);
  });

  return io;
}
