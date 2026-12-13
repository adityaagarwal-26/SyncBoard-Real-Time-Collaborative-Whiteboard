import { describe, expect, it } from 'vitest';
import type { BoardElement } from '@whiteboard/shared';
import {
  CommandHistory,
  createAddCommand,
  createRemoveCommand,
  createUpdateCommand,
} from '../commands.js';

const makeRect = (id: string, x = 0): BoardElement => ({
  id,
  boardId: 'b1',
  type: 'rect',
  properties: {
    x,
    y: 10,
    width: 50,
    height: 40,
    color: '#000',
    strokeWidth: 2,
    zIndex: 1,
  },
  createdBy: 'u1',
  version: 1,
  updatedAt: 100,
});

describe('CommandHistory (undo/redo)', () => {
  it('undoes and redoes add command with incrementing versions', () => {
    const history = new CommandHistory();
    const el = makeRect('r1');
    history.push(createAddCommand([el]));

    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    const undoOps = history.undo();
    expect(undoOps).toHaveLength(1);
    expect(undoOps![0].opType).toBe('remove');
    expect(undoOps![0].elementId).toBe('r1');
    expect(undoOps![0].version).toBe(2);

    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(true);

    const redoOps = history.redo();
    expect(redoOps).toHaveLength(1);
    expect(redoOps![0].opType).toBe('add');
    expect(redoOps![0].element?.version).toBe(3);
  });

  it('undoes and redoes update command and clears redo stack on new push', () => {
    const history = new CommandHistory();
    const before = makeRect('r1', 0);
    const after = { ...before, properties: { ...before.properties, x: 100 }, version: 2 };

    history.push(createUpdateCommand([before], [after]));
    const undoOps = history.undo();
    expect(undoOps![0].opType).toBe('update');
    expect(undoOps![0].element?.properties.x).toBe(0);
    expect(undoOps![0].element?.version).toBe(3);

    // New action clears redo
    history.push(createRemoveCommand([before]));
    expect(history.canRedo()).toBe(false);
  });
});
