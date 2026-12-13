export type ElementType = 'stroke' | 'rect' | 'ellipse' | 'line' | 'arrow' | 'text';

export interface Point {
  x: number;
  y: number;
}

export interface ElementProperties {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Points relative to (x, y) for stroke, line, and arrow elements */
  points?: Point[];
  color: string;
  fillColor?: string;
  opacity?: number;
  strokeWidth: number;
  text?: string;
  fontSize?: number;
  zIndex: number;
}

export interface BoardElement {
  id: string;
  boardId: string;
  type: ElementType;
  properties: ElementProperties;
  createdBy: string;
  version: number;
  updatedAt: number;
  deleted?: boolean;
}

export type AccessMode = 'edit' | 'view';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

export interface Board {
  id: string;
  title: string;
  ownerId: string;
  shareToken: string;
  viewToken: string;
  createdAt: number;
  updatedAt: number;
  thumbnailUrl?: string | null;
}

export interface BoardSnapshot {
  boardId: string;
  elements: BoardElement[];
  updatedAt: number;
}

export interface Participant {
  socketId: string;
  userId: string;
  displayName: string;
  color: string;
  mode: AccessMode;
}

export interface CursorPosition {
  userId: string;
  displayName: string;
  color: string;
  x: number;
  y: number;
  lastActive: number;
}

export interface StrokeProgressPayload {
  strokeId: string;
  userId: string;
  color: string;
  strokeWidth: number;
  opacity?: number;
  points: Point[];
  done?: boolean;
}

export interface OperationLogEntry {
  id: string;
  boardId: string;
  userId: string;
  opType: 'add' | 'update' | 'remove';
  payload: string;
  timestamp: number;
}
