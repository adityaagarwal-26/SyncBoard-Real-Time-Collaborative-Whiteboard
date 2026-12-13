import { create } from 'zustand';
import type {
  AccessMode,
  BoardElement,
  CursorPosition,
  Participant,
  StrokeProgressPayload,
  UndoRedoOperation,
} from '@whiteboard/shared';

export interface BoardMeta {
  id: string;
  title: string;
  mode: AccessMode;
  isOwner: boolean;
}

interface SceneState {
  boardMeta: BoardMeta | null;
  elements: Record<string, BoardElement>;
  participants: Participant[];
  self: Participant | null;
  cursors: Record<string, CursorPosition>;
  remoteStrokes: Map<string, StrokeProgressPayload>;
  canUndo: boolean;
  canRedo: boolean;

  setBoardState: (
    meta: BoardMeta,
    elements: BoardElement[],
    participants: Participant[],
    self: Participant
  ) => void;
  setBoardTitle: (title: string) => void;
  setParticipants: (participants: Participant[]) => void;
  upsertElement: (element: BoardElement) => void;
  removeElement: (elementId: string, version: number) => void;
  applyOperations: (ops: UndoRedoOperation[]) => void;
  updateCursor: (cursor: CursorPosition) => void;
  pruneCursors: (maxAgeMs?: number) => void;
  updateRemoteStroke: (payload: StrokeProgressPayload) => void;
  setUndoRedoFlags: (canUndo: boolean, canRedo: boolean) => void;
  clearScene: () => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  boardMeta: null,
  elements: {},
  participants: [],
  self: null,
  cursors: {},
  remoteStrokes: new Map(),
  canUndo: false,
  canRedo: false,

  setBoardState: (boardMeta, elementsList, participants, self) => {
    const elements: Record<string, BoardElement> = {};
    for (const el of elementsList) {
      if (!el.deleted) {
        elements[el.id] = el;
      }
    }
    set({
      boardMeta,
      elements,
      participants,
      self,
      remoteStrokes: new Map(),
    });
  },

  setBoardTitle: (title) =>
    set((state) => ({
      boardMeta: state.boardMeta ? { ...state.boardMeta, title } : null,
    })),

  setParticipants: (participants) =>
    set((state) => {
      const activeIds = new Set(participants.map((p) => p.userId));
      const nextCursors: Record<string, CursorPosition> = {};
      for (const [uid, c] of Object.entries(state.cursors)) {
        if (activeIds.has(uid)) {
          nextCursors[uid] = c;
        }
      }
      return { participants, cursors: nextCursors };
    }),

  upsertElement: (element) =>
    set((state) => {
      const existing = state.elements[element.id];
      if (existing && element.version < existing.version) {
        return state;
      }
      if (existing && element.version === existing.version && element.updatedAt < existing.updatedAt) {
        return state;
      }
      return {
        elements: {
          ...state.elements,
          [element.id]: element,
        },
      };
    }),

  removeElement: (elementId, version) =>
    set((state) => {
      const existing = state.elements[elementId];
      if (!existing || version < existing.version) {
        return state;
      }
      const next = { ...state.elements };
      delete next[elementId];
      return { elements: next };
    }),

  applyOperations: (ops) =>
    set((state) => {
      const next = { ...state.elements };
      for (const op of ops) {
        if ((op.opType === 'add' || op.opType === 'update') && op.element) {
          const existing = next[op.element.id];
          if (!existing || op.element.version >= existing.version) {
            next[op.element.id] = op.element;
          }
        } else if (op.opType === 'remove' && op.elementId && op.version !== undefined) {
          const existing = next[op.elementId];
          if (existing && op.version >= existing.version) {
            delete next[op.elementId];
          }
        }
      }
      return { elements: next };
    }),

  updateCursor: (cursor) =>
    set((state) => ({
      cursors: {
        ...state.cursors,
        [cursor.userId]: cursor,
      },
    })),

  pruneCursors: (maxAgeMs = 5000) =>
    set((state) => {
      const now = Date.now();
      let changed = false;
      const next: Record<string, CursorPosition> = {};
      for (const [uid, c] of Object.entries(state.cursors)) {
        if (now - c.lastActive <= maxAgeMs) {
          next[uid] = c;
        } else {
          changed = true;
        }
      }
      return changed ? { cursors: next } : state;
    }),

  updateRemoteStroke: (payload) =>
    set((state) => {
      const next = new Map(state.remoteStrokes);
      if (payload.done) {
        next.delete(payload.strokeId);
      } else {
        const existing = next.get(payload.strokeId);
        if (existing) {
          next.set(payload.strokeId, {
            ...payload,
            points: [...existing.points, ...payload.points],
          });
        } else {
          next.set(payload.strokeId, payload);
        }
      }
      return { remoteStrokes: next };
    }),

  setUndoRedoFlags: (canUndo, canRedo) => set({ canUndo, canRedo }),

  clearScene: () =>
    set({
      boardMeta: null,
      elements: {},
      participants: [],
      self: null,
      cursors: {},
      remoteStrokes: new Map(),
      canUndo: false,
      canRedo: false,
    }),
}));
