import type {
  AccessMode,
  BoardElement,
  Participant,
  Point,
  StrokeProgressPayload,
} from './types.js';

export interface JoinBoardPayload {
  boardId: string;
  displayName: string;
  userId?: string;
  token?: string;
}

export interface BoardStatePayload {
  board: {
    id: string;
    title: string;
    mode: AccessMode;
    isOwner: boolean;
  };
  elements: BoardElement[];
  participants: Participant[];
  self: Participant;
}

export interface ElementAddPayload {
  element: BoardElement;
}

export interface ElementUpdatePayload {
  element: BoardElement;
}

export interface ElementRemovePayload {
  elementId: string;
  version: number;
  updatedAt: number;
  userId: string;
}

export interface CursorMovePayload {
  userId: string;
  displayName?: string;
  color?: string;
  x: number;
  y: number;
}

export interface PresenceUpdatePayload {
  participants: Participant[];
}

export interface UndoRedoOperation {
  opType: 'add' | 'update' | 'remove';
  element?: BoardElement;
  elementId?: string;
  version?: number;
  updatedAt?: number;
}

export interface UndoRedoPayload {
  operations: UndoRedoOperation[];
}

export interface ServerToClientEvents {
  'board-state': (payload: BoardStatePayload) => void;
  'element-add': (payload: ElementAddPayload) => void;
  'element-update': (payload: ElementUpdatePayload) => void;
  'element-remove': (payload: ElementRemovePayload) => void;
  'stroke-progress': (payload: StrokeProgressPayload) => void;
  'cursor-move': (payload: CursorMovePayload) => void;
  'presence-update': (payload: PresenceUpdatePayload) => void;
  'board-renamed': (payload: { title: string }) => void;
  'board-deleted': () => void;
  'error-message': (payload: { code: string; message: string }) => void;
}

export interface ClientToServerEvents {
  'join-board': (payload: JoinBoardPayload) => void;
  'element-add': (payload: ElementAddPayload) => void;
  'element-update': (payload: ElementUpdatePayload) => void;
  'element-remove': (payload: ElementRemovePayload) => void;
  'stroke-progress': (payload: {
    strokeId: string;
    color: string;
    strokeWidth: number;
    opacity?: number;
    points: Point[];
    done?: boolean;
  }) => void;
  'cursor-move': (payload: { x: number; y: number }) => void;
  'undo': (payload: UndoRedoPayload) => void;
  'redo': (payload: UndoRedoPayload) => void;
  'rename-board': (payload: { title: string }) => void;
}
