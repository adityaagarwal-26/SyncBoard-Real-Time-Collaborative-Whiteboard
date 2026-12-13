import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type {
  BoardElement,
  BoardStatePayload,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@whiteboard/shared';
import { createWhiteboardApp, type WhiteboardApp } from '../app.js';

function waitForEvent<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

describe('Realtime collaboration & persistence integration', () => {
  let appInstance: WhiteboardApp | null = null;
  const sockets: Socket<ServerToClientEvents, ClientToServerEvents>[] = [];

  afterEach(async () => {
    for (const s of sockets) {
      s.disconnect();
    }
    sockets.length = 0;
    if (appInstance) {
      await appInstance.close();
      appInstance = null;
    }
  });

  it('syncs elements, LWW conflicts, undo/redo, view-only mode, and persists across room teardown', async () => {
    appInstance = createWhiteboardApp({ dbPath: ':memory:', autosaveMs: 50 });
    await new Promise<void>((resolve) => {
      appInstance!.httpServer.listen(0, () => resolve());
    });
    const addr = appInstance.httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const url = `http://localhost:${port}`;

    const board = appInstance.boardModel.create('owner_1', 'Test Sprint');

    const c1: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(url);
    const c2: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(url);
    const cView: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(url);
    sockets.push(c1, c2, cView);

    const state1P = waitForEvent<BoardStatePayload>(c1, 'board-state');
    c1.emit('join-board', {
      boardId: board.id,
      displayName: 'Alice',
      userId: 'u1',
      token: board.shareToken,
    });
    const state1 = await state1P;
    expect(state1.board.title).toBe('Test Sprint');
    expect(state1.board.mode).toBe('edit');

    const state2P = waitForEvent<BoardStatePayload>(c2, 'board-state');
    c2.emit('join-board', {
      boardId: board.id,
      displayName: 'Bob',
      userId: 'u2',
      token: board.shareToken,
    });
    const state2 = await state2P;
    expect(state2.participants).toHaveLength(2);

    // Client 1 adds an element -> Client 2 receives it
    const rect: BoardElement = {
      id: 'el_1',
      boardId: board.id,
      type: 'rect',
      properties: {
        x: 50,
        y: 60,
        width: 120,
        height: 80,
        color: '#ef4444',
        strokeWidth: 3,
        zIndex: 1,
      },
      createdBy: 'u1',
      version: 1,
      updatedAt: Date.now(),
    };

    const c2AddP = waitForEvent<{ element: BoardElement }>(c2, 'element-add');
    c1.emit('element-add', { element: rect });
    const c2Added = await c2AddP;
    expect(c2Added.element.id).toBe('el_1');

    // Client 2 updates to version 2 -> Client 1 receives it
    const updatedV2: BoardElement = {
      ...rect,
      properties: { ...rect.properties, x: 200 },
      version: 2,
      updatedAt: Date.now(),
    };
    const c1UpdP = waitForEvent<{ element: BoardElement }>(c1, 'element-update');
    c2.emit('element-update', { element: updatedV2 });
    const c1Updated = await c1UpdP;
    expect(c1Updated.element.properties.x).toBe(200);

    // Stale version 1 update from Client 1 is rejected by LWW
    c1.emit('element-update', { element: { ...rect, properties: { ...rect.properties, x: 999 }, version: 1 } });

    // View-only client joins and attempts to add an element (should be ignored)
    const stateViewP = waitForEvent<BoardStatePayload>(cView, 'board-state');
    cView.emit('join-board', {
      boardId: board.id,
      displayName: 'Viewer',
      userId: 'u3',
      token: board.viewToken,
    });
    const stateView = await stateViewP;
    expect(stateView.board.mode).toBe('view');
    expect(stateView.elements).toHaveLength(1);
    expect(stateView.elements[0].properties.x).toBe(200);

    cView.emit('element-add', {
      element: { ...rect, id: 'el_forbidden', version: 1 },
    });

    // Undo from Client 1 removes el_1 and syncs to Client 2
    const c2RemP = waitForEvent<{ elementId: string }>(c2, 'element-remove');
    c1.emit('undo', {
      operations: [{ opType: 'remove', elementId: 'el_1', version: 3, updatedAt: Date.now() }],
    });
    const removed = await c2RemP;
    expect(removed.elementId).toBe('el_1');

    // Redo from Client 1 restores el_1
    const c2RedoP = waitForEvent<{ element: BoardElement }>(c2, 'element-add');
    c1.emit('redo', {
      operations: [{ opType: 'add', element: { ...updatedV2, version: 4 } }],
    });
    const redone = await c2RedoP;
    expect(redone.element.id).toBe('el_1');

    // Disconnect all clients -> room unloads & flushes to SQLite
    c1.disconnect();
    c2.disconnect();
    cView.disconnect();
    await new Promise((r) => setTimeout(r, 80));

    // New client joins and restores exact persisted state
    const cRestore: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(url);
    sockets.push(cRestore);
    const restoreP = waitForEvent<BoardStatePayload>(cRestore, 'board-state');
    cRestore.emit('join-board', {
      boardId: board.id,
      displayName: 'Returning User',
      userId: 'u4',
    });
    const restored = await restoreP;
    expect(restored.elements).toHaveLength(1);
    expect(restored.elements[0].id).toBe('el_1');
    expect(restored.elements[0].properties.x).toBe(200);
  });
});
