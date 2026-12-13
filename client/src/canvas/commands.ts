import type { BoardElement, UndoRedoOperation } from '@whiteboard/shared';

export interface UndoCommand {
  label: string;
  undo: () => UndoRedoOperation[];
  redo: () => UndoRedoOperation[];
}

export class CommandHistory {
  private undoStack: UndoCommand[] = [];
  private redoStack: UndoCommand[] = [];
  private maxSize: number;

  constructor(maxSize = 100) {
    this.maxSize = maxSize;
  }

  push(command: UndoCommand): void {
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(): UndoRedoOperation[] | null {
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    this.redoStack.push(cmd);
    return cmd.undo();
  }

  redo(): UndoRedoOperation[] | null {
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    this.undoStack.push(cmd);
    return cmd.redo();
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}

export function createAddCommand(elements: BoardElement[]): UndoCommand {
  const created = elements.map((el) => ({ ...el }));
  let currentVersions = created.map((el) => el.version);

  return {
    label: `Add ${created.length} element(s)`,
    undo: () =>
      created.map((el, idx) => {
        const nextVer = currentVersions[idx] + 1;
        currentVersions[idx] = nextVer;
        return {
          opType: 'remove',
          elementId: el.id,
          version: nextVer,
          updatedAt: Date.now(),
        };
      }),
    redo: () =>
      created.map((el, idx) => {
        const nextVer = currentVersions[idx] + 1;
        currentVersions[idx] = nextVer;
        return {
          opType: 'add',
          element: { ...el, version: nextVer, updatedAt: Date.now(), deleted: false },
        };
      }),
  };
}

export function createUpdateCommand(
  before: BoardElement[],
  after: BoardElement[]
): UndoCommand {
  const beforeSnap = before.map((el) => ({ ...el, properties: { ...el.properties } }));
  const afterSnap = after.map((el) => ({ ...el, properties: { ...el.properties } }));
  const versions = afterSnap.map((el) => el.version);

  return {
    label: `Update ${afterSnap.length} element(s)`,
    undo: () =>
      beforeSnap.map((el, idx) => {
        const nextVer = versions[idx] + 1;
        versions[idx] = nextVer;
        return {
          opType: 'update',
          element: { ...el, version: nextVer, updatedAt: Date.now() },
        };
      }),
    redo: () =>
      afterSnap.map((el, idx) => {
        const nextVer = versions[idx] + 1;
        versions[idx] = nextVer;
        return {
          opType: 'update',
          element: { ...el, version: nextVer, updatedAt: Date.now() },
        };
      }),
  };
}

export function createRemoveCommand(elements: BoardElement[]): UndoCommand {
  const removed = elements.map((el) => ({ ...el, properties: { ...el.properties } }));
  const versions = removed.map((el) => el.version + 1);

  return {
    label: `Remove ${removed.length} element(s)`,
    undo: () =>
      removed.map((el, idx) => {
        const nextVer = versions[idx] + 1;
        versions[idx] = nextVer;
        return {
          opType: 'add',
          element: { ...el, version: nextVer, updatedAt: Date.now(), deleted: false },
        };
      }),
    redo: () =>
      removed.map((el, idx) => {
        const nextVer = versions[idx] + 1;
        versions[idx] = nextVer;
        return {
          opType: 'remove',
          elementId: el.id,
          version: nextVer,
          updatedAt: Date.now(),
        };
      }),
  };
}
