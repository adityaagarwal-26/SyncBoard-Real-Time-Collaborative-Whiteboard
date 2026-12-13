import type { BoardElement, Point, StrokeProgressPayload } from '@whiteboard/shared';
import type { Bounds } from './geometry.js';
import { getCombinedBounds, getElementBounds, getResizeHandles, rectsIntersect } from './geometry.js';
import { screenToWorld, type Viewport } from './transform.js';

export interface RenderOptions {
  selectedIds: Set<string>;
  marqueeRect: Bounds | null;
  activeElement: BoardElement | null;
  remoteStrokes: Map<string, StrokeProgressPayload>;
  editingTextId: string | null;
}

function drawSmoothStroke(ctx: CanvasRenderingContext2D, originX: number, originY: number, points: Point[]) {
  if (points.length === 0) return;
  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(originX + points[0].x, originY + points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
    return;
  }

  ctx.moveTo(originX + points[0].x, originY + points[0].y);
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(
      originX + points[i].x,
      originY + points[i].y,
      originX + midX,
      originY + midY
    );
  }
  const last = points[points.length - 1];
  ctx.lineTo(originX + last.x, originY + last.y);
  ctx.stroke();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = Math.max(10, strokeWidth * 3.5);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

export function drawElement(ctx: CanvasRenderingContext2D, el: BoardElement): void {
  const { properties: p, type } = el;
  ctx.save();
  ctx.globalAlpha = p.opacity ?? 1;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = p.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (type) {
    case 'stroke': {
      if (p.points && p.points.length > 0) {
        drawSmoothStroke(ctx, p.x, p.y, p.points);
      }
      break;
    }
    case 'rect': {
      const b = getElementBounds(el);
      if (p.fillColor && p.fillColor !== 'transparent') {
        ctx.fillStyle = p.fillColor;
        ctx.fillRect(b.x, b.y, b.width, b.height);
      }
      ctx.strokeRect(b.x, b.y, b.width, b.height);
      break;
    }
    case 'ellipse': {
      const b = getElementBounds(el);
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, b.width / 2), Math.max(1, b.height / 2), 0, 0, Math.PI * 2);
      if (p.fillColor && p.fillColor !== 'transparent') {
        ctx.fillStyle = p.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      break;
    }
    case 'line':
    case 'arrow': {
      const pts = p.points;
      const x1 = pts && pts.length >= 2 ? p.x + pts[0].x : p.x;
      const y1 = pts && pts.length >= 2 ? p.y + pts[0].y : p.y;
      const x2 = pts && pts.length >= 2 ? p.x + pts[1].x : p.x + p.width;
      const y2 = pts && pts.length >= 2 ? p.y + pts[1].y : p.y + p.height;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      if (type === 'arrow') {
        drawArrowHead(ctx, x1, y1, x2, y2, p.strokeWidth);
      }
      break;
    }
    case 'text': {
      const fontSize = p.fontSize ?? 20;
      ctx.font = `500 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.fillStyle = p.color;
      ctx.textBaseline = 'top';
      const lines = (p.text ?? '').split('\n');
      const lineHeight = fontSize * 1.25;
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], p.x, p.y + i * lineHeight);
      }
      break;
    }
  }

  ctx.restore();
}

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport
) {
  const step = 24;
  if (viewport.scale < 0.25) return;

  const topLeft = screenToWorld(0, 0, viewport);
  const bottomRight = screenToWorld(width, height, viewport);

  const startX = Math.floor(topLeft.x / step) * step;
  const startY = Math.floor(topLeft.y / step) * step;

  ctx.fillStyle = '#cbd5e1';
  const dotRadius = Math.max(0.75, 1.1 / viewport.scale);

  for (let x = startX; x <= bottomRight.x; x += step) {
    for (let y = startY; y <= bottomRight.y; y += step) {
      ctx.fillRect(x - dotRadius / 2, y - dotRadius / 2, dotRadius, dotRadius);
    }
  }
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elements: BoardElement[],
  viewport: Viewport,
  options: RenderOptions
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(viewport.offsetX, viewport.offsetY);
  ctx.scale(viewport.scale, viewport.scale);

  drawDotGrid(ctx, width, height, viewport);

  const topLeft = screenToWorld(0, 0, viewport);
  const bottomRight = screenToWorld(width, height, viewport);
  const viewBounds: Bounds = {
    x: topLeft.x - 100,
    y: topLeft.y - 100,
    width: bottomRight.x - topLeft.x + 200,
    height: bottomRight.y - topLeft.y + 200,
  };

  const sorted = [...elements].sort((a, b) => a.properties.zIndex - b.properties.zIndex);
  for (const el of sorted) {
    if (el.deleted || el.id === options.editingTextId) continue;
    const b = getElementBounds(el);
    if (!rectsIntersect(b, viewBounds)) continue;
    drawElement(ctx, el);
  }

  // Render remote in-progress strokes
  for (const stroke of options.remoteStrokes.values()) {
    ctx.save();
    ctx.globalAlpha = stroke.opacity ?? 1;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawSmoothStroke(ctx, 0, 0, stroke.points);
    ctx.restore();
  }

  // Render active local drawing element
  if (options.activeElement) {
    drawElement(ctx, options.activeElement);
  }

  // Render selection box and resize handles
  const selectedElements = sorted.filter((el) => options.selectedIds.has(el.id) && !el.deleted);
  const selBounds = getCombinedBounds(selectedElements);
  if (selBounds) {
    ctx.save();
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.5 / viewport.scale;
    ctx.setLineDash([5 / viewport.scale, 4 / viewport.scale]);
    ctx.strokeRect(
      selBounds.x - 4 / viewport.scale,
      selBounds.y - 4 / viewport.scale,
      selBounds.width + 8 / viewport.scale,
      selBounds.height + 8 / viewport.scale
    );
    ctx.setLineDash([]);

    const handles = getResizeHandles(selBounds);
    const size = 8 / viewport.scale;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.5 / viewport.scale;
    for (const pt of Object.values(handles)) {
      ctx.fillRect(pt.x - size / 2, pt.y - size / 2, size, size);
      ctx.strokeRect(pt.x - size / 2, pt.y - size / 2, size, size);
    }
    ctx.restore();
  }

  // Render marquee selection box
  if (options.marqueeRect) {
    ctx.save();
    ctx.fillStyle = 'rgba(79, 70, 229, 0.08)';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1 / viewport.scale;
    ctx.fillRect(
      options.marqueeRect.x,
      options.marqueeRect.y,
      options.marqueeRect.width,
      options.marqueeRect.height
    );
    ctx.strokeRect(
      options.marqueeRect.x,
      options.marqueeRect.y,
      options.marqueeRect.width,
      options.marqueeRect.height
    );
    ctx.restore();
  }

  ctx.restore();
}

export interface ExportOptions {
  scope: 'all' | 'viewport' | 'selection';
  background: 'white' | 'transparent';
  viewport: Viewport;
  canvasWidth: number;
  canvasHeight: number;
  selectedIds: Set<string>;
}

export async function exportBoardToPng(
  elements: BoardElement[],
  options: ExportOptions
): Promise<Blob | null> {
  const active = elements
    .filter((el) => !el.deleted)
    .sort((a, b) => a.properties.zIndex - b.properties.zIndex);

  let targetElements = active;
  if (options.scope === 'selection' && options.selectedIds.size > 0) {
    targetElements = active.filter((el) => options.selectedIds.has(el.id));
  }

  let bounds: Bounds | null = null;
  if (options.scope === 'viewport') {
    const tl = screenToWorld(0, 0, options.viewport);
    const br = screenToWorld(options.canvasWidth, options.canvasHeight, options.viewport);
    bounds = { x: tl.x, y: tl.y, width: br.x - tl.x, height: br.y - tl.y };
  } else {
    bounds = getCombinedBounds(targetElements);
  }

  if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
    bounds = { x: 0, y: 0, width: 800, height: 600 };
  }

  const padding = 32;
  const exportScale = 2;
  const outW = Math.min(8192, Math.max(100, Math.ceil((bounds.width + padding * 2) * exportScale)));
  const outH = Math.min(8192, Math.max(100, Math.ceil((bounds.height + padding * 2) * exportScale)));

  const offscreen = document.createElement('canvas');
  offscreen.width = outW;
  offscreen.height = outH;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  if (options.background === 'white') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.save();
  ctx.scale(exportScale, exportScale);
  ctx.translate(-bounds.x + padding, -bounds.y + padding);

  for (const el of targetElements) {
    drawElement(ctx, el);
  }
  ctx.restore();

  return new Promise((resolve) => {
    offscreen.toBlob((blob) => resolve(blob), 'image/png');
  });
}
