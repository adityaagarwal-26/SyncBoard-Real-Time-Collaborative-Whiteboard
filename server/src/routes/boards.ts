import { Router, type Request } from 'express';
import { z } from 'zod';
import type { Server } from 'socket.io';
import type { BoardModel } from '../models/Board.js';
import type { UserModel } from '../models/User.js';
import type { SnapshotService } from '../services/snapshots.js';
import type { ClientToServerEvents, ServerToClientEvents } from '@whiteboard/shared';

const createBoardSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  ownerId: z.string().min(1).max(80).optional(),
});

const patchBoardSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  thumbnailUrl: z.string().max(500_000).optional(),
});

function getRequesterId(req: Request, userModel: UserModel): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const payload = userModel.verifyToken(authHeader.slice(7));
    if (payload) return payload.sub;
  }
  const guestId = req.headers['x-guest-id'];
  if (typeof guestId === 'string' && guestId.length > 0 && guestId.length <= 80) {
    return guestId;
  }
  return undefined;
}

export function createBoardsRouter(
  boardModel: BoardModel,
  userModel: UserModel,
  snapshotService: SnapshotService,
  io?: Server<ClientToServerEvents, ServerToClientEvents>
): Router {
  const router = Router();

  router.post('/', (req, res) => {
    const parsed = createBoardSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid board payload' });
      return;
    }

    const requesterId = getRequesterId(req, userModel) || parsed.data.ownerId || 'anonymous';
    const board = boardModel.create(requesterId, parsed.data.title);
    res.status(201).json({ board });
  });

  router.get('/', (req, res) => {
    const requesterId = getRequesterId(req, userModel);
    const idsParam = typeof req.query.ids === 'string' ? req.query.ids : '';
    const extraIds = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length <= 40)
      .slice(0, 30);

    const ownedBoards = requesterId ? boardModel.listByOwner(requesterId) : [];
    const recentBoards = extraIds.length > 0 ? boardModel.listByIds(extraIds) : [];

    const mergedMap = new Map<string, ReturnType<BoardModel['listByOwner']>[number]>();
    for (const b of ownedBoards) mergedMap.set(b.id, b);
    for (const b of recentBoards) {
      if (!mergedMap.has(b.id)) mergedMap.set(b.id, b);
    }

    const boards = Array.from(mergedMap.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((b) => ({
        id: b.id,
        title: b.title,
        ownerId: b.ownerId,
        isOwner: requesterId ? b.ownerId === requesterId : false,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
        thumbnailUrl: b.thumbnailUrl,
        shareToken: requesterId && b.ownerId === requesterId ? b.shareToken : undefined,
        viewToken: requesterId && b.ownerId === requesterId ? b.viewToken : undefined,
      }));

    res.json({ boards });
  });

  router.get('/:id', (req, res) => {
    const board = boardModel.findById(req.params.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }

    const requesterId = getRequesterId(req, userModel);
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;
    const mode = boardModel.resolveAccess(board, token, requesterId);

    if (!mode) {
      res.status(403).json({ error: 'Invalid access token for this board' });
      return;
    }

    const isOwner = requesterId ? board.ownerId === requesterId : false;

    res.json({
      board: {
        id: board.id,
        title: board.title,
        createdAt: board.createdAt,
        updatedAt: board.updatedAt,
        thumbnailUrl: board.thumbnailUrl,
        shareToken: mode === 'edit' ? board.shareToken : undefined,
        viewToken: mode === 'edit' ? board.viewToken : undefined,
      },
      mode,
      isOwner,
    });
  });

  router.patch('/:id', (req, res) => {
    const board = boardModel.findById(req.params.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }

    const parsed = patchBoardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload' });
      return;
    }

    const requesterId = getRequesterId(req, userModel);
    if (parsed.data.title !== undefined) {
      // Owner or edit-token holder can rename, or owner-only if strict
      const token = typeof req.query.token === 'string' ? req.query.token : undefined;
      const mode = boardModel.resolveAccess(board, token, requesterId);
      if (mode !== 'edit') {
        res.status(403).json({ error: 'Only editors can rename this board' });
        return;
      }
      boardModel.rename(board.id, parsed.data.title);
      io?.to(board.id).emit('board-renamed', { title: parsed.data.title.trim() || 'Untitled Board' });
    }

    if (parsed.data.thumbnailUrl !== undefined) {
      boardModel.updateThumbnail(board.id, parsed.data.thumbnailUrl);
    }

    const updated = boardModel.findById(board.id);
    res.json({
      board: updated
        ? {
            id: updated.id,
            title: updated.title,
            createdAt: updated.createdAt,
            updatedAt: updated.updatedAt,
            thumbnailUrl: updated.thumbnailUrl,
          }
        : null,
    });
  });

  router.delete('/:id', (req, res) => {
    const board = boardModel.findById(req.params.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }

    const requesterId = getRequesterId(req, userModel);
    if (!requesterId || board.ownerId !== requesterId) {
      res.status(403).json({ error: 'Only the board owner can delete this board' });
      return;
    }

    io?.to(board.id).emit('board-deleted');
    snapshotService.unloadBoard(board.id);
    boardModel.delete(board.id);
    res.json({ deleted: true });
  });

  return router;
}
