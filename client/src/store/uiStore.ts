import { create } from 'zustand';
import { nanoid } from 'nanoid';
import type { User } from '@whiteboard/shared';
import type { Viewport } from '../canvas/transform.js';

export type ToolType =
  | 'select'
  | 'hand'
  | 'pen'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'text'
  | 'eraser';

export type ConnectionStatus = 'connected' | 'reconnecting' | 'offline';
export type SaveStatus = 'saved' | 'saving';

function getOrCreateGuestId(): string {
  const key = 'syncboard_guest_id';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created = `guest_${nanoid(12)}`;
  localStorage.setItem(key, created);
  return created;
}

interface UIState {
  tool: ToolType;
  color: string;
  fillColor: string;
  opacity: number;
  strokeWidth: number;
  fontSize: number;
  selectedIds: string[];
  viewport: Viewport;
  connectionStatus: ConnectionStatus;
  saveStatus: SaveStatus;
  editingTextId: string | null;

  displayName: string;
  guestId: string;
  authToken: string | null;
  user: User | null;

  setTool: (tool: ToolType) => void;
  setColor: (color: string) => void;
  setFillColor: (fillColor: string) => void;
  setOpacity: (opacity: number) => void;
  setStrokeWidth: (strokeWidth: number) => void;
  setFontSize: (fontSize: number) => void;
  setSelectedIds: (ids: string[]) => void;
  setViewport: (viewport: Viewport) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setSaveStatus: (status: SaveStatus) => void;
  setEditingTextId: (id: string | null) => void;
  setDisplayName: (name: string) => void;
  setAuth: (user: User | null, token: string | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  tool: 'pen',
  color: '#0f172a',
  fillColor: 'transparent',
  opacity: 1,
  strokeWidth: 3,
  fontSize: 20,
  selectedIds: [],
  viewport: { offsetX: 0, offsetY: 0, scale: 1 },
  connectionStatus: 'offline',
  saveStatus: 'saved',
  editingTextId: null,

  displayName: localStorage.getItem('syncboard_display_name') || '',
  guestId: getOrCreateGuestId(),
  authToken: localStorage.getItem('syncboard_auth_token'),
  user: null,

  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  setFillColor: (fillColor) => set({ fillColor }),
  setOpacity: (opacity) => set({ opacity }),
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
  setFontSize: (fontSize) => set({ fontSize }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  setViewport: (viewport) => set({ viewport }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setEditingTextId: (editingTextId) => set({ editingTextId }),

  setDisplayName: (displayName) => {
    localStorage.setItem('syncboard_display_name', displayName);
    set({ displayName });
  },

  setAuth: (user, authToken) => {
    if (authToken) {
      localStorage.setItem('syncboard_auth_token', authToken);
    } else {
      localStorage.removeItem('syncboard_auth_token');
    }
    set({ user, authToken });
  },
}));
