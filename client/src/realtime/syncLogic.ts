import type { BoardElement, Point } from '@whiteboard/shared';
import {
  CommandHistory,
  createAddCommand,
  createRemoveCommand,
  createUpdateCommand,
} from '../canvas/commands.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';
import { getSocket, type WhiteboardSocket } from './socketClient.js';

class BoardSyncController {
  private history = new CommandHistory(100);
  private socket: WhiteboardSocket | null = null;
  private activeBoardId: string | null = null;
  private activeToken: string | undefined = undefined;
  private saveTimer: number | null = null;
  private lastCursorEmit = 0;
  private lastStrokeEmit = 0;
  private pendingStrokePoints: Point[] = [];
  private onBoardDeletedCallback: (() => void) | null = null;
  private onErrorCallback: ((message: string) => void) | null = null;

  connect(
    boardId: string,
    displayName: string,
    userId: string,
    token?: string,
    callbacks?: {
      onBoardDeleted?: () => void;
      onError?: (message: string) => void;
    }
  ): () => void {
    this.activeBoardId = boardId;
    this.activeToken = token;
    this.onBoardDeletedCallback = callbacks?.onBoardDeleted ?? null;
    this.onErrorCallback = callbacks?.onError ?? null;
    this.history.clear();
    useSceneStore.getState().setUndoRedoFlags(false, false);

    const socket = getSocket();
    this.socket = socket;

    const emitJoin = () => {
      socket.emit('join-board', {
        boardId,
        displayName,
        userId,
        token,
      });
    };

    const onConnect = () => {
      useUIStore.getState().setConnectionStatus('connected');
      emitJoin();
    };

    const onDisconnect = () => {
      useUIStore.getState().setConnectionStatus('reconnecting');
    };

    const onConnectError = () => {
      useUIStore.getState().setConnectionStatus('offline');
    };

    const onBoardState = (payload: Parameters<NonNullable<Parameters<WhiteboardSocket['on']>[1]>>[0]) => {
      const p = payload as unknown as {
        board: { id: string; title: string; mode: 'edit' | 'view'; isOwner: boolean };
        elements: BoardElement[];
        participants: import('@whiteboard/shared').Participant[];
        self: import('@whiteboard/shared').Participant;
      };
      useSceneStore.getState().setBoardState(p.board, p.elements, p.participants, p.self);
    };

    const onElementAdd = ({ element }: { element: BoardElement }) => {
      useSceneStore.getState().upsertElement(element);
    };

    const onElementUpdate = ({ element }: { element: BoardElement }) => {
      useSceneStore.getState().upsertElement(element);
    };

    const onElementRemove = ({
      elementId,
      version,
    }: {
      elementId: string;
      version: number;
    }) => {
      useSceneStore.getState().removeElement(elementId, version);
    };

    const onStrokeProgress = (payload: import('@whiteboard/shared').StrokeProgressPayload) => {
      useSceneStore.getState().updateRemoteStroke(payload);
    };

    const onCursorMove = (payload: {
      userId: string;
      displayName?: string;
      color?: string;
      x: number;
      y: number;
    }) => {
      useSceneStore.getState().updateCursor({
        userId: payload.userId,
        displayName: payload.displayName || 'Guest',
        color: payload.color || '#6366f1',
        x: payload.x,
        y: payload.y,
        lastActive: Date.now(),
      });
    };

    const onPresenceUpdate = ({
      participants,
    }: {
      participants: import('@whiteboard/shared').Participant[];
    }) => {
      useSceneStore.getState().setParticipants(participants);
    };

    const onBoardRenamed = ({ title }: { title: string }) => {
      useSceneStore.getState().setBoardTitle(title);
    };

    const onBoardDeleted = () => {
      this.onBoardDeletedCallback?.();
    };

    const onErrorMessage = ({ message }: { code: string; message: string }) => {
      this.onErrorCallback?.(message);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('board-state', onBoardState);
    socket.on('element-add', onElementAdd);
    socket.on('element-update', onElementUpdate);
    socket.on('element-remove', onElementRemove);
    socket.on('stroke-progress', onStrokeProgress);
    socket.on('cursor-move', onCursorMove);
    socket.on('presence-update', onPresenceUpdate);
    socket.on('board-renamed', onBoardRenamed);
    socket.on('board-deleted', onBoardDeleted);
    socket.on('error-message', onErrorMessage);

    useUIStore.getState().setConnectionStatus(socket.connected ? 'connected' : 'reconnecting');
    if (socket.connected) {
      emitJoin();
    } else {
      socket.connect();
    }

    const pruneInterval = window.setInterval(() => {
      useSceneStore.getState().pruneCursors(5000);
    }, 1000);

    return () => {
      window.clearInterval(pruneInterval);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('board-state', onBoardState);
      socket.off('element-add', onElementAdd);
      socket.off('element-update', onElementUpdate);
      socket.off('element-remove', onElementRemove);
      socket.off('stroke-progress', onStrokeProgress);
      socket.off('cursor-move', onCursorMove);
      socket.off('presence-update', onPresenceUpdate);
      socket.off('board-renamed', onBoardRenamed);
      socket.off('board-deleted', onBoardDeleted);
      socket.off('error-message', onErrorMessage);
      socket.disconnect();
      useSceneStore.getState().clearScene();
      this.activeBoardId = null;
      this.activeToken = undefined;
    };
  }

  private markSavingBriefly() {
    useUIStore.getState().setSaveStatus('saving');
    if (this.saveTimer) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      useUIStore.getState().setSaveStatus('saved');
    }, 900);
  }

  private syncUndoFlags() {
    useSceneStore
      .getState()
      .setUndoRedoFlags(this.history.canUndo(), this.history.canRedo());
  }

  addElements(elements: BoardElement[]): void {
    if (elements.length === 0) return;
    const store = useSceneStore.getState();
    for (const el of elements) {
      store.upsertElement(el);
      this.socket?.emit('element-add', { element: el });
    }
    this.history.push(createAddCommand(elements));
    this.syncUndoFlags();
    this.markSavingBriefly();
  }

  updateElements(before: BoardElement[], after: BoardElement[], recordHistory = true): void {
    if (after.length === 0) return;
    const store = useSceneStore.getState();
    for (const el of after) {
      store.upsertElement(el);
      this.socket?.emit('element-update', { element: el });
    }
    if (recordHistory) {
      this.history.push(createUpdateCommand(before, after));
      this.syncUndoFlags();
    }
    this.markSavingBriefly();
  }

  removeElements(elements: BoardElement[]): void {
    if (elements.length === 0) return;
    const store = useSceneStore.getState();
    const userId = store.self?.userId || useUIStore.getState().guestId;
    const now = Date.now();
    for (const el of elements) {
      const nextVersion = el.version + 1;
      store.removeElement(el.id, nextVersion);
      this.socket?.emit('element-remove', {
        elementId: el.id,
        version: nextVersion,
        updatedAt: now,
        userId,
      });
    }
    this.history.push(createRemoveCommand(elements));
    this.syncUndoFlags();
    this.markSavingBriefly();
  }

  undo(): void {
    const ops = this.history.undo();
    if (!ops || ops.length === 0) return;
    useSceneStore.getState().applyOperations(ops);
    this.socket?.emit('undo', { operations: ops });
    this.syncUndoFlags();
    this.markSavingBriefly();
  }

  redo(): void {
    const ops = this.history.redo();
    if (!ops || ops.length === 0) return;
    useSceneStore.getState().applyOperations(ops);
    this.socket?.emit('redo', { operations: ops });
    this.syncUndoFlags();
    this.markSavingBriefly();
  }

  emitCursor(x: number, y: number): void {
    const now = performance.now();
    if (now - this.lastCursorEmit < 22) return; // ~45 fps
    this.lastCursorEmit = now;
    this.socket?.emit('cursor-move', { x, y });
  }

  emitStrokeProgress(
    strokeId: string,
    color: string,
    strokeWidth: number,
    opacity: number,
    point: Point,
    done = false
  ): void {
    this.pendingStrokePoints.push(point);
    const now = performance.now();
    if (!done && now - this.lastStrokeEmit < 25) return;
    this.lastStrokeEmit = now;

    const batch = this.pendingStrokePoints;
    this.pendingStrokePoints = [];
    this.socket?.emit('stroke-progress', {
      strokeId,
      color,
      strokeWidth,
      opacity,
      points: batch,
      done,
    });
  }

  flushStrokeProgress(
    strokeId: string,
    color: string,
    strokeWidth: number,
    opacity: number
  ): void {
    const batch = this.pendingStrokePoints;
    this.pendingStrokePoints = [];
    this.socket?.emit('stroke-progress', {
      strokeId,
      color,
      strokeWidth,
      opacity,
      points: batch,
      done: true,
    });
  }

  renameBoard(title: string): void {
    if (!this.activeBoardId) return;
    useSceneStore.getState().setBoardTitle(title);
    this.socket?.emit('rename-board', { title });
  }
}

export const boardSync = new BoardSyncController();
