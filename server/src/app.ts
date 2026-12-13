import http from 'node:http';
import express from 'express';
import cors from 'cors';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from './services/persistence.js';
import { UserModel } from './models/User.js';
import { BoardModel } from './models/Board.js';
import { SnapshotService } from './services/snapshots.js';
import { attachRealtimeServer } from './realtime/rooms.js';
import { createAuthRouter } from './routes/auth.js';
import { createBoardsRouter } from './routes/boards.js';

export interface AppOptions {
  dbPath?: string;
  autosaveMs?: number;
  corsOrigin?: string | string[];
}

export interface WhiteboardApp {
  app: express.Express;
  httpServer: http.Server;
  db: DatabaseSync;
  snapshotService: SnapshotService;
  boardModel: BoardModel;
  userModel: UserModel;
  close: () => Promise<void>;
}

export function createWhiteboardApp(options: AppOptions = {}): WhiteboardApp {
  const db = createDatabase(options.dbPath);
  const userModel = new UserModel(db);
  const boardModel = new BoardModel(db);
  const snapshotService = new SnapshotService(boardModel, options.autosaveMs ?? 2000);

  const app = express();
  const corsOrigin = options.corsOrigin ?? process.env.CLIENT_ORIGIN ?? '*';

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  const httpServer = http.createServer(app);
  const io = attachRealtimeServer(httpServer, boardModel, snapshotService, corsOrigin);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  app.use('/api/auth', createAuthRouter(userModel));
  app.use('/api/boards', createBoardsRouter(boardModel, userModel, snapshotService, io));

  const close = async () => {
    snapshotService.flushAll();
    await new Promise<void>((resolve) => {
      io.close(() => {
        httpServer.close(() => resolve());
      });
    });
    db.close();
  };

  return {
    app,
    httpServer,
    db,
    snapshotService,
    boardModel,
    userModel,
    close,
  };
}
