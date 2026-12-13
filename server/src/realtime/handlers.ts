import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import type {
  BoardElement,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@whiteboard/shared';
import type { BoardModel } from '../models/Board.js';
import type { SnapshotService } from '../services/snapshots.js';
import type { PresenceManager } from './presence.js';

const pointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

const elementSchema = z.object({
  id: z.string().min(1).max(64),
  boardId: z.string().min(1).max(64),
  type: z.enum(['stroke', 'rect', 'ellipse', 'line', 'arrow', 'text']),
  properties: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    width: z.number().finite(),
    height: z.number().finite(),
    points: z.array(pointSchema).max(20000).optional(),
    color: z.string().min(1).max(40),
    fillColor: z.string().max(40).optional(),
    opacity: z.number().min(0).max(1).optional(),
    strokeWidth: z.number().min(0.5).max(100),
    text: z.string().max(10000).optional(),
    fontSize: z.number().min(6).max(200).optional(),
    zIndex: z.number().finite(),
  }),
  createdBy: z.string().min(1).max(80),
  version: z.number().int().min(1),
  updatedAt: z.number().finite(),
  deleted: z.boolean().optional(),
});

const joinSchema = z.object({
  boardId: z.string().min(1).max(64),
  displayName: z.string().min(1).max(40),
  userId: z.string().max(80).optional(),
  token: z.string().max(80).optional(),
});

const removeSchema = z.object({
  elementId: z.string().min(1).max(64),
  version: z.number().int().min(1),
  updatedAt: z.number().finite(),
  userId: z.string().min(1).max(80),
});

const strokeProgressSchema = z.object({
  strokeId: z.string().min(1).max(64),
  color: z.string().min(1).max(40),
  strokeWidth: z.number().min(0.5).max(100),
  opacity: z.number().min(0).max(1).optional(),
  points: z.array(pointSchema).max(5000),
  done: z.boolean().optional(),
});

const cursorSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

const undoRedoSchema = z.object({
  operations: z
    .array(
      z.object({
        opType: z.enum(['add', 'update', 'remove']),
        element: elementSchema.optional(),
        elementId: z.string().min(1).max(64).optional(),
        version: z.number().int().min(1).optional(),
        updatedAt: z.number().finite().optional(),
      })
    )
    .max(200),
});

interface SocketSession {
  boardId: string;
  userId: string;
  displayName: string;
  color: string;
  mode: 'edit' | 'view';
  eventCount: number;
  windowStart: number;
}

const MAX_EVENTS_PER_SEC = 180;

function checkRateLimit(session: SocketSession): boolean {
  const now = Date.now();
  if (now - session.windowStart >= 1000) {
    session.windowStart = now;
    session.eventCount = 1;
    return true;
  }
  session.eventCount += 1;
  return session.eventCount <= MAX_EVENTS_PER_SEC;
}

export function registerSocketHandlers(
  io: Server<ClientToServerEvents, ServerToClientEvents>,
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
  boardModel: BoardModel,
  snapshotService: SnapshotService,
  presence: PresenceManager
): void {
  let session: SocketSession | null = null;

  const leaveCurrentRoom = () => {
    if (!session) return;
    const { boardId } = session;
    socket.leave(boardId);
    const { remaining } = presence.removeParticipant(boardId, socket.id);
    if (remaining === 0) {
      snapshotService.unloadBoard(boardId);
    } else {
      io.to(boardId).emit('presence-update', {
        participants: presence.getParticipants(boardId),
      });
    }
    session = null;
  };

  socket.on('join-board', (rawPayload) => {
    const parsed = joinSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit('error-message', { code: 'INVALID_PAYLOAD', message: 'Invalid join payload' });
      return;
    }

    const { boardId, displayName, token } = parsed.data;
    const userId = parsed.data.userId || `guest_${nanoid(12)}`;

    const board = boardModel.findById(boardId);
    if (!board) {
      socket.emit('error-message', { code: 'BOARD_NOT_FOUND', message: 'Board not found' });
      return;
    }

    const mode = boardModel.resolveAccess(board, token, userId);
    if (!mode) {
      socket.emit('error-message', { code: 'UNAUTHORIZED', message: 'Invalid board access token' });
      return;
    }

    if (session) {
      leaveCurrentRoom();
    }

    const participant = presence.addParticipant(boardId, socket.id, userId, displayName, mode);
    session = {
      boardId,
      userId,
      displayName: participant.displayName,
      color: participant.color,
      mode,
      eventCount: 0,
      windowStart: Date.now(),
    };

    socket.join(boardId);

    const elements = snapshotService.getElementsArray(boardId);
    const participants = presence.getParticipants(boardId);

    socket.emit('board-state', {
      board: {
        id: board.id,
        title: board.title,
        mode,
        isOwner: board.ownerId === userId,
      },
      elements,
      participants,
      self: participant,
    });

    socket.to(boardId).emit('presence-update', { participants });
  });

  socket.on('element-add', (rawPayload) => {
    if (!session || session.mode !== 'edit' || !checkRateLimit(session)) return;
    const parsed = z.object({ element: elementSchema }).safeParse(rawPayload);
    if (!parsed.success) return;

    const stored = snapshotService.applyAdd(
      session.boardId,
      parsed.data.element as BoardElement,
      session.userId
    );
    if (stored) {
      socket.to(session.boardId).emit('element-add', { element: stored });
    }
  });

  socket.on('element-update', (rawPayload) => {
    if (!session || session.mode !== 'edit' || !checkRateLimit(session)) return;
    const parsed = z.object({ element: elementSchema }).safeParse(rawPayload);
    if (!parsed.success) return;

    const stored = snapshotService.applyUpdate(
      session.boardId,
      parsed.data.element as BoardElement,
      session.userId
    );
    if (stored) {
      socket.to(session.boardId).emit('element-update', { element: stored });
    }
  });

  socket.on('element-remove', (rawPayload) => {
    if (!session || session.mode !== 'edit' || !checkRateLimit(session)) return;
    const parsed = removeSchema.safeParse(rawPayload);
    if (!parsed.success) return;

    const { elementId, version, updatedAt, userId } = parsed.data;
    const removed = snapshotService.applyRemove(
      session.boardId,
      elementId,
      version,
      updatedAt,
      userId
    );
    if (removed) {
      socket.to(session.boardId).emit('element-remove', {
        elementId,
        version,
        updatedAt,
        userId,
      });
    }
  });

  socket.on('stroke-progress', (rawPayload) => {
    if (!session || session.mode !== 'edit' || !checkRateLimit(session)) return;
    const parsed = strokeProgressSchema.safeParse(rawPayload);
    if (!parsed.success) return;

    socket.to(session.boardId).emit('stroke-progress', {
      ...parsed.data,
      userId: session.userId,
    });
  });

  socket.on('cursor-move', (rawPayload) => {
    if (!session || !checkRateLimit(session)) return;
    const parsed = cursorSchema.safeParse(rawPayload);
    if (!parsed.success) return;

    socket.to(session.boardId).emit('cursor-move', {
      userId: session.userId,
      displayName: session.displayName,
      color: session.color,
      x: parsed.data.x,
      y: parsed.data.y,
    });
  });

  const handleUndoRedo = (rawPayload: unknown) => {
    if (!session || session.mode !== 'edit' || !checkRateLimit(session)) return;
    const parsed = undoRedoSchema.safeParse(rawPayload);
    if (!parsed.success) return;

    for (const op of parsed.data.operations) {
      if (op.opType === 'add' && op.element) {
        const stored = snapshotService.applyAdd(
          session.boardId,
          op.element as BoardElement,
          session.userId
        );
        if (stored) {
          socket.to(session.boardId).emit('element-add', { element: stored });
        }
      } else if (op.opType === 'update' && op.element) {
        const stored = snapshotService.applyUpdate(
          session.boardId,
          op.element as BoardElement,
          session.userId
        );
        if (stored) {
          socket.to(session.boardId).emit('element-update', { element: stored });
        }
      } else if (op.opType === 'remove' && op.elementId && op.version !== undefined) {
        const updatedAt = op.updatedAt ?? Date.now();
        const removed = snapshotService.applyRemove(
          session.boardId,
          op.elementId,
          op.version,
          updatedAt,
          session.userId
        );
        if (removed) {
          socket.to(session.boardId).emit('element-remove', {
            elementId: op.elementId,
            version: op.version,
            updatedAt,
            userId: session.userId,
          });
        }
      }
    }
  };

  socket.on('undo', handleUndoRedo);
  socket.on('redo', handleUndoRedo);

  socket.on('rename-board', (rawPayload) => {
    if (!session || session.mode !== 'edit') return;
    const parsed = z.object({ title: z.string().min(1).max(120) }).safeParse(rawPayload);
    if (!parsed.success) return;

    const cleanTitle = parsed.data.title.trim() || 'Untitled Board';
    boardModel.rename(session.boardId, cleanTitle);
    io.to(session.boardId).emit('board-renamed', { title: cleanTitle });
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
  });
}
