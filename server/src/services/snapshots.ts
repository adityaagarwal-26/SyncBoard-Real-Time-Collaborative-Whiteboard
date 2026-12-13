import type { BoardElement } from '@whiteboard/shared';
import type { BoardModel } from '../models/Board.js';

interface ActiveBoardState {
  boardId: string;
  elements: Map<string, BoardElement>;
  dirty: boolean;
  saveTimer: NodeJS.Timeout | null;
}

export class SnapshotService {
  private activeBoards = new Map<string, ActiveBoardState>();
  private autosaveMs: number;

  constructor(private boardModel: BoardModel, autosaveMs = 2000) {
    this.autosaveMs = autosaveMs;
  }

  getOrLoadBoard(boardId: string): Map<string, BoardElement> | null {
    const existing = this.activeBoards.get(boardId);
    if (existing) {
      return existing.elements;
    }

    const board = this.boardModel.findById(boardId);
    if (!board) return null;

    const elementsMap = new Map<string, BoardElement>();
    for (const el of board.elements) {
      if (!el.deleted) {
        elementsMap.set(el.id, el);
      }
    }

    this.activeBoards.set(boardId, {
      boardId,
      elements: elementsMap,
      dirty: false,
      saveTimer: null,
    });

    return elementsMap;
  }

  getElementsArray(boardId: string): BoardElement[] {
    const map = this.getOrLoadBoard(boardId);
    if (!map) return [];
    return Array.from(map.values()).sort((a, b) => a.properties.zIndex - b.properties.zIndex);
  }

  applyAdd(boardId: string, element: BoardElement, userId: string): BoardElement | null {
    const map = this.getOrLoadBoard(boardId);
    if (!map) return null;

    const existing = map.get(element.id);
    if (existing && existing.version >= element.version) {
      return null;
    }

    const stored: BoardElement = { ...element, boardId, deleted: false };
    map.set(stored.id, stored);
    this.boardModel.appendOperation(boardId, userId, 'add', stored);
    this.markDirty(boardId);
    return stored;
  }

  applyUpdate(boardId: string, element: BoardElement, userId: string): BoardElement | null {
    const map = this.getOrLoadBoard(boardId);
    if (!map) return null;

    const existing = map.get(element.id);
    if (existing && element.version < existing.version) {
      // Last-write-wins: reject stale version
      return null;
    }
    if (existing && element.version === existing.version && element.updatedAt < existing.updatedAt) {
      return null;
    }

    const stored: BoardElement = { ...element, boardId, deleted: false };
    map.set(stored.id, stored);
    this.boardModel.appendOperation(boardId, userId, 'update', stored);
    this.markDirty(boardId);
    return stored;
  }

  applyRemove(
    boardId: string,
    elementId: string,
    version: number,
    updatedAt: number,
    userId: string
  ): boolean {
    const map = this.getOrLoadBoard(boardId);
    if (!map) return false;

    const existing = map.get(elementId);
    if (!existing) return false;
    if (version < existing.version) return false;

    map.delete(elementId);
    this.boardModel.appendOperation(boardId, userId, 'remove', {
      elementId,
      version,
      updatedAt,
    });
    this.markDirty(boardId);
    return true;
  }

  private markDirty(boardId: string): void {
    const state = this.activeBoards.get(boardId);
    if (!state) return;
    state.dirty = true;

    if (!state.saveTimer) {
      state.saveTimer = setTimeout(() => {
        state.saveTimer = null;
        this.flushBoard(boardId);
      }, this.autosaveMs);
    }
  }

  flushBoard(boardId: string): void {
    const state = this.activeBoards.get(boardId);
    if (!state) return;
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
      state.saveTimer = null;
    }
    if (!state.dirty) return;

    const elements = Array.from(state.elements.values());
    this.boardModel.saveSnapshot(boardId, elements);
    state.dirty = false;
  }

  unloadBoard(boardId: string): void {
    this.flushBoard(boardId);
    this.activeBoards.delete(boardId);
  }

  flushAll(): void {
    for (const boardId of this.activeBoards.keys()) {
      this.flushBoard(boardId);
    }
  }
}
