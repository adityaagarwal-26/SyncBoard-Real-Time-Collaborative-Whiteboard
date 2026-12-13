import type { BoardElement, Point } from '@whiteboard/shared';

export interface Viewport {
  offsetX: number;
  offsetY: number;
  scale: number;
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 5.0;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function screenToWorld(screenX: number, screenY: number, viewport: Viewport): Point {
  return {
    x: (screenX - viewport.offsetX) / viewport.scale,
    y: (screenY - viewport.offsetY) / viewport.scale,
  };
}

export function worldToScreen(worldX: number, worldY: number, viewport: Viewport): Point {
  return {
    x: worldX * viewport.scale + viewport.offsetX,
    y: worldY * viewport.scale + viewport.offsetY,
  };
}

export function zoomAtPoint(
  viewport: Viewport,
  nextScale: number,
  screenX: number,
  screenY: number
): Viewport {
  const clamped = clampScale(nextScale);
  const worldPoint = screenToWorld(screenX, screenY, viewport);
  return {
    scale: clamped,
    offsetX: screenX - worldPoint.x * clamped,
    offsetY: screenY - worldPoint.y * clamped,
  };
}

export function fitToContent(
  elements: BoardElement[],
  canvasWidth: number,
  canvasHeight: number,
  padding = 64
): Viewport {
  const active = elements.filter((el) => !el.deleted);
  if (active.length === 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return { offsetX: 0, offsetY: 0, scale: 1 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of active) {
    const { x, y, width, height } = el.properties;
    const x1 = Math.min(x, x + width);
    const y1 = Math.min(y, y + height);
    const x2 = Math.max(x, x + width);
    const y2 = Math.max(y, y + height);
    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
  }

  const contentW = Math.max(1, maxX - minX);
  const contentH = Math.max(1, maxY - minY);
  const availW = Math.max(100, canvasWidth - padding * 2);
  const availH = Math.max(100, canvasHeight - padding * 2);

  const scale = clampScale(Math.min(availW / contentW, availH / contentH, 1.5));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    scale,
    offsetX: canvasWidth / 2 - centerX * scale,
    offsetY: canvasHeight / 2 - centerY * scale,
  };
}
