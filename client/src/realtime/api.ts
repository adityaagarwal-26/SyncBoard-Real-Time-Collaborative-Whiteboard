import type { AccessMode, User } from '@whiteboard/shared';
import { useUIStore } from '../store/uiStore.js';

const RECENT_BOARDS_KEY = 'syncboard_recent_boards';

export interface BoardListItem {
  id: string;
  title: string;
  ownerId: string;
  isOwner: boolean;
  createdAt: number;
  updatedAt: number;
  thumbnailUrl?: string | null;
  shareToken?: string;
  viewToken?: string;
}

export function getRecentBoardIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_BOARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentBoardId(boardId: string): void {
  const existing = getRecentBoardIds().filter((id) => id !== boardId);
  const next = [boardId, ...existing].slice(0, 30);
  localStorage.setItem(RECENT_BOARDS_KEY, JSON.stringify(next));
}

function getHeaders(): Record<string, string> {
  const { authToken, guestId } = useUIStore.getState();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-guest-id': guestId,
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  return headers;
}

export async function fetchMe(): Promise<User | null> {
  const { authToken } = useUIStore.getState();
  if (!authToken) return null;
  const res = await fetch('/api/auth/me', { headers: getHeaders() });
  if (!res.ok) return null;
  const data = (await res.json()) as { user: User };
  return data.user;
}

export async function loginAccount(
  email: string,
  password: string
): Promise<{ user: User; token: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Login failed');
  return data;
}

export async function registerAccount(
  name: string,
  email: string,
  password: string
): Promise<{ user: User; token: string }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Registration failed');
  return data;
}

export async function createBoard(title?: string): Promise<BoardListItem> {
  const res = await fetch('/api/boards', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ title }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create board');
  recordRecentBoardId(data.board.id);
  return { ...data.board, isOwner: true };
}

export async function listBoards(): Promise<BoardListItem[]> {
  const recentIds = getRecentBoardIds();
  const query = recentIds.length > 0 ? `?ids=${encodeURIComponent(recentIds.join(','))}` : '';
  const res = await fetch(`/api/boards${query}`, {
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load boards');
  return data.boards;
}

export async function getBoardMeta(
  boardId: string,
  token?: string
): Promise<{
  board: {
    id: string;
    title: string;
    shareToken?: string;
    viewToken?: string;
  };
  mode: AccessMode;
  isOwner: boolean;
}> {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  const res = await fetch(`/api/boards/${encodeURIComponent(boardId)}${query}`, {
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load board');
  recordRecentBoardId(boardId);
  return data;
}

export async function renameBoardApi(
  boardId: string,
  title: string,
  token?: string
): Promise<void> {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  const res = await fetch(`/api/boards/${encodeURIComponent(boardId)}${query}`, {
    method: 'PATCH',
    headers: getHeaders(),
    body: JSON.stringify({ title }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to rename board');
  }
}

export async function updateBoardThumbnail(boardId: string, thumbnailUrl: string): Promise<void> {
  await fetch(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: 'PATCH',
    headers: getHeaders(),
    body: JSON.stringify({ thumbnailUrl }),
  });
}

export async function deleteBoardApi(boardId: string): Promise<void> {
  const res = await fetch(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Failed to delete board');
  }
}
