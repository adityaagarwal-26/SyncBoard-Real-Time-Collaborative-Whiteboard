import type { BoardElement, Point } from '@whiteboard/shared';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export function getElementBounds(el: BoardElement): Bounds {
  const { x, y, width, height } = el.properties;
  return {
    x: Math.min(x, x + width),
    y: Math.min(y, y + height),
    width: Math.abs(width),
    height: Math.abs(height),
  };
}

export function getCombinedBounds(elements: BoardElement[]): Bounds | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function rectsIntersect(a: Bounds, b: Bounds): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestElement(el: BoardElement, wx: number, wy: number, tolerance = 8): boolean {
  const pad = Math.max(tolerance, el.properties.strokeWidth / 2 + 4);
  const b = getElementBounds(el);

  if (
    wx < b.x - pad ||
    wx > b.x + b.width + pad ||
    wy < b.y - pad ||
    wy > b.y + b.height + pad
  ) {
    return false;
  }

  switch (el.type) {
    case 'rect':
    case 'text': {
      return true;
    }
    case 'ellipse': {
      const rx = Math.max(1, b.width / 2 + pad);
      const ry = Math.max(1, b.height / 2 + pad);
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const norm = ((wx - cx) / rx) ** 2 + ((wy - cy) / ry) ** 2;
      return norm <= 1;
    }
    case 'line':
    case 'arrow': {
      const pts = el.properties.points;
      if (pts && pts.length >= 2) {
        const p1 = { x: el.properties.x + pts[0].x, y: el.properties.y + pts[0].y };
        const p2 = { x: el.properties.x + pts[1].x, y: el.properties.y + pts[1].y };
        return distToSegment(wx, wy, p1.x, p1.y, p2.x, p2.y) <= pad;
      }
      return distToSegment(
        wx,
        wy,
        el.properties.x,
        el.properties.y,
        el.properties.x + el.properties.width,
        el.properties.y + el.properties.height
      ) <= pad;
    }
    case 'stroke': {
      const pts = el.properties.points;
      if (!pts || pts.length === 0) return false;
      if (pts.length === 1) {
        return Math.hypot(wx - (el.properties.x + pts[0].x), wy - (el.properties.y + pts[0].y)) <= pad;
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = el.properties.x + pts[i].x;
        const y1 = el.properties.y + pts[i].y;
        const x2 = el.properties.x + pts[i + 1].x;
        const y2 = el.properties.y + pts[i + 1].y;
        if (distToSegment(wx, wy, x1, y1, x2, y2) <= pad) {
          return true;
        }
      }
      return false;
    }
    default:
      return false;
  }
}

export function getResizeHandles(bounds: Bounds): Record<ResizeHandle, Point> {
  const { x, y, width, height } = bounds;
  return {
    nw: { x, y },
    n: { x: x + width / 2, y },
    ne: { x: x + width, y },
    e: { x: x + width, y: y + height / 2 },
    se: { x: x + width, y: y + height },
    s: { x: x + width / 2, y: y + height },
    sw: { x, y: y + height },
    w: { x, y: y + height / 2 },
  };
}

export function hitTestResizeHandle(
  bounds: Bounds,
  wx: number,
  wy: number,
  scale: number
): ResizeHandle | null {
  const handles = getResizeHandles(bounds);
  const radius = 8 / scale;
  for (const [key, pt] of Object.entries(handles) as [ResizeHandle, Point][]) {
    if (Math.hypot(wx - pt.x, wy - pt.y) <= radius) {
      return key;
    }
  }
  return null;
}

export function applyResizeToBounds(
  original: Bounds,
  handle: ResizeHandle,
  dx: number,
  dy: number
): Bounds {
  let { x, y, width, height } = original;

  if (handle.includes('e')) {
    width = Math.max(8, original.width + dx);
  }
  if (handle.includes('s')) {
    height = Math.max(8, original.height + dy);
  }
  if (handle.includes('w')) {
    const newW = Math.max(8, original.width - dx);
    x = original.x + (original.width - newW);
    width = newW;
  }
  if (handle.includes('n')) {
    const newH = Math.max(8, original.height - dy);
    y = original.y + (original.height - newH);
    height = newH;
  }

  return { x, y, width, height };
}

export function resizeElement(
  el: BoardElement,
  originalBounds: Bounds,
  nextBounds: Bounds
): BoardElement {
  const scaleX = originalBounds.width > 0 ? nextBounds.width / originalBounds.width : 1;
  const scaleY = originalBounds.height > 0 ? nextBounds.height / originalBounds.height : 1;

  const props = { ...el.properties };

  if (props.points && props.points.length > 0) {
    props.points = props.points.map((p) => ({
      x: (el.properties.x + p.x - originalBounds.x) * scaleX,
      y: (el.properties.y + p.y - originalBounds.y) * scaleY,
    }));
    props.x = nextBounds.x;
    props.y = nextBounds.y;
    props.width = nextBounds.width;
    props.height = nextBounds.height;
  } else {
    props.x = nextBounds.x;
    props.y = nextBounds.y;
    props.width = nextBounds.width;
    props.height = nextBounds.height;
  }

  return {
    ...el,
    properties: props,
    version: el.version + 1,
    updatedAt: Date.now(),
  };
}

export function normalizeWorldPoints(points: Point[]): {
  x: number;
  y: number;
  width: number;
  height: number;
  points: Point[];
} {
  if (points.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0, points: [] };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    points: points.map((p) => ({ x: p.x - minX, y: p.y - minY })),
  };
}
