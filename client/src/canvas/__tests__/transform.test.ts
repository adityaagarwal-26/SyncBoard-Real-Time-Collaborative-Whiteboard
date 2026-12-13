import { describe, expect, it } from 'vitest';
import type { BoardElement } from '@whiteboard/shared';
import {
  clampScale,
  fitToContent,
  MAX_SCALE,
  MIN_SCALE,
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
} from '../transform.js';

describe('transform math', () => {
  it('converts screen to world and back accurately', () => {
    const vp = { offsetX: 120, offsetY: -40, scale: 1.5 };
    const world = screenToWorld(270, 110, vp);
    expect(world.x).toBeCloseTo(100);
    expect(world.y).toBeCloseTo(100);

    const screen = worldToScreen(world.x, world.y, vp);
    expect(screen.x).toBeCloseTo(270);
    expect(screen.y).toBeCloseTo(110);
  });

  it('clamps scale between 10% and 500%', () => {
    expect(clampScale(0.01)).toBe(MIN_SCALE);
    expect(clampScale(10)).toBe(MAX_SCALE);
    expect(clampScale(1.25)).toBe(1.25);
  });

  it('keeps the world point under cursor fixed when zooming', () => {
    const vp = { offsetX: 50, offsetY: 50, scale: 1 };
    const cursorX = 300;
    const cursorY = 200;
    const beforeWorld = screenToWorld(cursorX, cursorY, vp);

    const nextVp = zoomAtPoint(vp, 2.0, cursorX, cursorY);
    const afterWorld = screenToWorld(cursorX, cursorY, nextVp);

    expect(afterWorld.x).toBeCloseTo(beforeWorld.x);
    expect(afterWorld.y).toBeCloseTo(beforeWorld.y);
    expect(nextVp.scale).toBe(2.0);
  });

  it('fits viewport to content bounds', () => {
    const elements: BoardElement[] = [
      {
        id: '1',
        boardId: 'b1',
        type: 'rect',
        properties: {
          x: 100,
          y: 100,
          width: 200,
          height: 100,
          color: '#000',
          strokeWidth: 2,
          zIndex: 1,
        },
        createdBy: 'u1',
        version: 1,
        updatedAt: 1,
      },
    ];
    const vp = fitToContent(elements, 1000, 800);
    const center = worldToScreen(200, 150, vp);
    expect(center.x).toBeCloseTo(500);
    expect(center.y).toBeCloseTo(400);
  });
});
