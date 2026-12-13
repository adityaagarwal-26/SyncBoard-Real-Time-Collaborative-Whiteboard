import { describe, expect, it } from 'vitest';
import type { BoardElement } from '@whiteboard/shared';
import { applyResizeToBounds, hitTestElement, resizeElement } from '../geometry.js';

describe('geometry & hit testing', () => {
  it('hit tests rectangles and ellipses', () => {
    const rect: BoardElement = {
      id: 'r1',
      boardId: 'b1',
      type: 'rect',
      properties: { x: 10, y: 10, width: 100, height: 50, color: '#000', strokeWidth: 2, zIndex: 1 },
      createdBy: 'u1',
      version: 1,
      updatedAt: 1,
    };
    expect(hitTestElement(rect, 50, 30)).toBe(true);
    expect(hitTestElement(rect, 200, 200)).toBe(false);
  });

  it('hit tests strokes along segments', () => {
    const stroke: BoardElement = {
      id: 's1',
      boardId: 'b1',
      type: 'stroke',
      properties: {
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
        ],
        color: '#000',
        strokeWidth: 4,
        zIndex: 1,
      },
      createdBy: 'u1',
      version: 1,
      updatedAt: 1,
    };
    expect(hitTestElement(stroke, 50, 50)).toBe(true);
    expect(hitTestElement(stroke, 0, 90)).toBe(false);
  });

  it('resizes bounds and scales stroke points', () => {
    const orig = { x: 0, y: 0, width: 100, height: 100 };
    const next = applyResizeToBounds(orig, 'se', 100, 50);
    expect(next).toEqual({ x: 0, y: 0, width: 200, height: 150 });

    const stroke: BoardElement = {
      id: 's1',
      boardId: 'b1',
      type: 'stroke',
      properties: {
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
        ],
        color: '#000',
        strokeWidth: 2,
        zIndex: 1,
      },
      createdBy: 'u1',
      version: 1,
      updatedAt: 1,
    };
    const resized = resizeElement(stroke, orig, next);
    expect(resized.properties.points![1]).toEqual({ x: 200, y: 150 });
    expect(resized.version).toBe(2);
  });
});
