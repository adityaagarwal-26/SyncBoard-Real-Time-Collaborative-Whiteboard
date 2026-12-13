import type { DatabaseSync } from 'node:sqlite';
import { nanoid } from 'nanoid';
import type { AccessMode, Board, BoardElement } from '@whiteboard/shared';

interface BoardRow {
  id: string;
  title: string;
  owner_id: string;
  share_token: string;
  view_token: string;
  created_at: number;
  updated_at: number;
  thumbnail_url: string | null;
  snapshot: string;
}

export class BoardModel {
  constructor(private db: DatabaseSync) {}

  create(ownerId: string, title = 'Untitled Board'): Board {
    const id = nanoid(21);
    const shareToken = nanoid(24);
    const viewToken = nanoid(24);
    const now = Date.now();

    const stmt = this.db.prepare(`
      INSERT INTO boards (id, title, owner_id, share_token, view_token, created_at, updated_at, thumbnail_url, snapshot)
      VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '[]')
    `);
    stmt.run(id, title.trim() || 'Untitled Board', ownerId, shareToken, viewToken, now, now);

    return {
      id,
      title: title.trim() || 'Untitled Board',
      ownerId,
      shareToken,
      viewToken,
      createdAt: now,
      updatedAt: now,
      thumbnailUrl: null,
    };
  }

  findById(id: string): (Board & { elements: BoardElement[] }) | undefined {
    const stmt = this.db.prepare('SELECT * FROM boards WHERE id = ?');
    const row = stmt.get(id) as BoardRow | undefined;
    if (!row) return undefined;

    let elements: BoardElement[] = [];
    try {
      elements = JSON.parse(row.snapshot) as BoardElement[];
    } catch {
      elements = [];
    }

    return {
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      shareToken: row.share_token,
      viewToken: row.view_token,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      thumbnailUrl: row.thumbnail_url,
      elements,
    };
  }

  listByOwner(ownerId: string): Board[] {
    const stmt = this.db.prepare(`
      SELECT id, title, owner_id, share_token, view_token, created_at, updated_at, thumbnail_url
      FROM boards
      WHERE owner_id = ?
      ORDER BY updated_at DESC
      LIMIT 50
    `);
    const rows = stmt.all(ownerId) as unknown as Omit<BoardRow, 'snapshot'>[];
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      shareToken: row.share_token,
      viewToken: row.view_token,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      thumbnailUrl: row.thumbnail_url,
    }));
  }

  listByIds(ids: string[]): Board[] {
    if (ids.length === 0) return [];
    const placeholders = ids.map(() => '?').join(',');
    const stmt = this.db.prepare(`
      SELECT id, title, owner_id, share_token, view_token, created_at, updated_at, thumbnail_url
      FROM boards
      WHERE id IN (${placeholders})
      ORDER BY updated_at DESC
      LIMIT 50
    `);
    const rows = stmt.all(...ids) as unknown as Omit<BoardRow, 'snapshot'>[];
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      shareToken: row.share_token,
      viewToken: row.view_token,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      thumbnailUrl: row.thumbnail_url,
    }));
  }

  rename(id: string, title: string): boolean {
    const stmt = this.db.prepare('UPDATE boards SET title = ?, updated_at = ? WHERE id = ?');
    const result = stmt.run(title.trim() || 'Untitled Board', Date.now(), id);
    return result.changes > 0;
  }

  updateThumbnail(id: string, thumbnailUrl: string): boolean {
    const stmt = this.db.prepare('UPDATE boards SET thumbnail_url = ?, updated_at = ? WHERE id = ?');
    const result = stmt.run(thumbnailUrl, Date.now(), id);
    return result.changes > 0;
  }

  saveSnapshot(id: string, elements: BoardElement[]): boolean {
    const stmt = this.db.prepare('UPDATE boards SET snapshot = ?, updated_at = ? WHERE id = ?');
    const result = stmt.run(JSON.stringify(elements), Date.now(), id);
    return result.changes > 0;
  }

  delete(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM boards WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  appendOperation(
    boardId: string,
    userId: string,
    opType: 'add' | 'update' | 'remove',
    payload: unknown
  ): void {
    const stmt = this.db.prepare(`
      INSERT INTO operation_log (id, board_id, user_id, op_type, payload, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(nanoid(16), boardId, userId, opType, JSON.stringify(payload), Date.now());
  }

  resolveAccess(board: Board, token?: string, requesterId?: string): AccessMode | null {
    if (requesterId && board.ownerId === requesterId) {
      return 'edit';
    }
    if (!token) {
      // Allow direct URL edit if no token is provided only when someone visits the bare /board/:id?
      // Wait: PRD FR-6 says "Board access modes: view-only link vs edit link".
      // If token matches viewToken -> 'view'.
      // If token matches shareToken -> 'edit'.
      // If no token provided -> 'edit' for zero-friction joining via /board/:id (FR-2), unless ?mode=view or viewToken is used.
      return 'edit';
    }
    if (token === board.viewToken) {
      return 'view';
    }
    if (token === board.shareToken) {
      return 'edit';
    }
    return null;
  }
}
