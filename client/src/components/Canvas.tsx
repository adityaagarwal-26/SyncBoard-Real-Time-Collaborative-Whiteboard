import React, { useEffect, useRef, useState, useCallback } from 'react';
import { nanoid } from 'nanoid';
import type { BoardElement, Point } from '@whiteboard/shared';
import {
  applyResizeToBounds,
  getCombinedBounds,
  getElementBounds,
  hitTestElement,
  hitTestResizeHandle,
  normalizeWorldPoints,
  rectsIntersect,
  resizeElement,
  type Bounds,
  type ResizeHandle,
} from '../canvas/geometry.js';
import { renderScene } from '../canvas/renderer.js';
import { screenToWorld, worldToScreen, zoomAtPoint } from '../canvas/transform.js';
import { boardSync } from '../realtime/syncLogic.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore, type ToolType } from '../store/uiStore.js';

interface InteractionState {
  mode: 'none' | 'pan' | 'draw' | 'move' | 'resize' | 'marquee' | 'erase';
  startScreen: Point;
  startWorld: Point;
  lastWorld: Point;
  startViewport: { offsetX: number; offsetY: number; scale: number };
  activeElement: BoardElement | null;
  strokePoints: Point[];
  resizeHandle: ResizeHandle | null;
  originalBounds: Bounds | null;
  beforeElements: BoardElement[];
  marqueeRect: Bounds | null;
  erasedIds: Set<string>;
}

export const Canvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);

  const elements = useSceneStore((s) => s.elements);
  const boardMeta = useSceneStore((s) => s.boardMeta);
  const remoteStrokes = useSceneStore((s) => s.remoteStrokes);
  const self = useSceneStore((s) => s.self);

  const tool = useUIStore((s) => s.tool);
  const color = useUIStore((s) => s.color);
  const fillColor = useUIStore((s) => s.fillColor);
  const opacity = useUIStore((s) => s.opacity);
  const strokeWidth = useUIStore((s) => s.strokeWidth);
  const fontSize = useUIStore((s) => s.fontSize);
  const selectedIds = useUIStore((s) => s.selectedIds);
  const viewport = useUIStore((s) => s.viewport);
  const editingTextId = useUIStore((s) => s.editingTextId);
  const guestId = useUIStore((s) => s.guestId);

  const setTool = useUIStore((s) => s.setTool);
  const setSelectedIds = useUIStore((s) => s.setSelectedIds);
  const setViewport = useUIStore((s) => s.setViewport);
  const setEditingTextId = useUIStore((s) => s.setEditingTextId);

  const [spacePressed, setSpacePressed] = useState(false);
  const [textDraft, setTextDraft] = useState<{
    id: string;
    worldX: number;
    worldY: number;
    value: string;
    isNew: boolean;
    beforeElement?: BoardElement;
  } | null>(null);

  const interactionRef = useRef<InteractionState>({
    mode: 'none',
    startScreen: { x: 0, y: 0 },
    startWorld: { x: 0, y: 0 },
    lastWorld: { x: 0, y: 0 },
    startViewport: { offsetX: 0, offsetY: 0, scale: 1 },
    activeElement: null,
    strokePoints: [],
    resizeHandle: null,
    originalBounds: null,
    beforeElements: [],
    marqueeRect: null,
    erasedIds: new Set(),
  });

  const isViewOnly = boardMeta?.mode === 'view';

  const getNextZIndex = useCallback(() => {
    const vals = Object.values(useSceneStore.getState().elements);
    if (vals.length === 0) return 1;
    return Math.max(...vals.map((e) => e.properties.zIndex)) + 1;
  }, []);

  // Render loop
  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const rect = container.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.floor(rect.width * dpr);
        const targetH = Math.floor(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderScene(
            ctx,
            rect.width,
            rect.height,
            Object.values(useSceneStore.getState().elements),
            useUIStore.getState().viewport,
            {
              selectedIds: new Set(useUIStore.getState().selectedIds),
              marqueeRect: interactionRef.current.marqueeRect,
              activeElement: interactionRef.current.activeElement,
              remoteStrokes: useSceneStore.getState().remoteStrokes,
              editingTextId: useUIStore.getState().editingTextId,
            }
          );
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [elements, viewport, selectedIds, remoteStrokes, editingTextId]);

  const commitTextDraft = useCallback(() => {
    if (!textDraft) return;
    const trimmed = textDraft.value.trim();
    const userId = self?.userId || guestId;
    const boardId = boardMeta?.id || '';

    if (trimmed.length > 0) {
      const lines = trimmed.split('\n');
      const lineHeight = fontSize * 1.25;
      const estWidth = Math.max(80, Math.max(...lines.map((l) => l.length)) * fontSize * 0.62);
      const estHeight = Math.max(fontSize * 1.3, lines.length * lineHeight);

      if (textDraft.isNew) {
        const el: BoardElement = {
          id: textDraft.id,
          boardId,
          type: 'text',
          properties: {
            x: textDraft.worldX,
            y: textDraft.worldY,
            width: estWidth,
            height: estHeight,
            color,
            opacity,
            strokeWidth: 1,
            text: trimmed,
            fontSize,
            zIndex: getNextZIndex(),
          },
          createdBy: userId,
          version: 1,
          updatedAt: Date.now(),
        };
        boardSync.addElements([el]);
      } else if (textDraft.beforeElement) {
        const updated: BoardElement = {
          ...textDraft.beforeElement,
          properties: {
            ...textDraft.beforeElement.properties,
            text: trimmed,
            width: estWidth,
            height: estHeight,
          },
          version: textDraft.beforeElement.version + 1,
          updatedAt: Date.now(),
        };
        boardSync.updateElements([textDraft.beforeElement], [updated]);
      }
    } else if (!textDraft.isNew && textDraft.beforeElement) {
      boardSync.removeElements([textDraft.beforeElement]);
    }

    setTextDraft(null);
    setEditingTextId(null);
  }, [textDraft, self, guestId, boardMeta, fontSize, color, opacity, getNextZIndex, setEditingTextId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        if (e.key === 'Escape' && textDraft) {
          e.preventDefault();
          commitTextDraft();
        }
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (isViewOnly) return;
        if (e.shiftKey) {
          boardSync.redo();
        } else {
          boardSync.undo();
        }
        return;
      }

      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (!isViewOnly) boardSync.redo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !isViewOnly) {
        const ids = useUIStore.getState().selectedIds;
        if (ids.length > 0) {
          e.preventDefault();
          const all = useSceneStore.getState().elements;
          const toDelete = ids.map((id) => all[id]).filter(Boolean);
          boardSync.removeElements(toDelete);
          setSelectedIds([]);
        }
        return;
      }

      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const vp = useUIStore.getState().viewport;
          setViewport(zoomAtPoint(vp, vp.scale * 1.15, rect.width / 2, rect.height / 2));
        }
        return;
      }

      if (e.key === '-') {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const vp = useUIStore.getState().viewport;
          setViewport(zoomAtPoint(vp, vp.scale / 1.15, rect.width / 2, rect.height / 2));
        }
        return;
      }

      if (isViewOnly) return;

      const shortcutMap: Record<string, ToolType> = {
        v: 'select',
        h: 'hand',
        p: 'pen',
        r: 'rect',
        o: 'ellipse',
        l: 'line',
        a: 'arrow',
        t: 'text',
        e: 'eraser',
      };
      const mapped = shortcutMap[e.key.toLowerCase()];
      if (mapped && !isMod) {
        setTool(mapped);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isViewOnly, setTool, setSelectedIds, setViewport, textDraft, commitTextDraft]);

  useEffect(() => {
    if (textDraft && textAreaRef.current) {
      textAreaRef.current.focus();
    }
  }, [textDraft]);

  const getLocalCoords = (e: React.PointerEvent | React.WheelEvent): Point => {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (textDraft) {
      commitTextDraft();
      return;
    }

    const screen = getLocalCoords(e);
    const vp = useUIStore.getState().viewport;
    const world = screenToWorld(screen.x, screen.y, vp);
    const state = interactionRef.current;

    e.currentTarget.setPointerCapture(e.pointerId);

    // Panning (middle mouse, space+drag, hand tool, or view-only mode)
    if (e.button === 1 || spacePressed || tool === 'hand' || isViewOnly) {
      state.mode = 'pan';
      state.startScreen = screen;
      state.startViewport = { ...vp };
      return;
    }

    if (e.button !== 0) return;

    const userId = self?.userId || guestId;
    const boardId = boardMeta?.id || '';
    const allElements = Object.values(useSceneStore.getState().elements).sort(
      (a, b) => b.properties.zIndex - a.properties.zIndex
    );

    if (tool === 'text') {
      const hit = allElements.find((el) => el.type === 'text' && hitTestElement(el, world.x, world.y));
      if (hit) {
        setEditingTextId(hit.id);
        setTextDraft({
          id: hit.id,
          worldX: hit.properties.x,
          worldY: hit.properties.y,
          value: hit.properties.text || '',
          isNew: false,
          beforeElement: hit,
        });
      } else {
        const id = nanoid(12);
        setEditingTextId(id);
        setTextDraft({
          id,
          worldX: world.x,
          worldY: world.y,
          value: '',
          isNew: true,
        });
      }
      return;
    }

    if (tool === 'eraser') {
      state.mode = 'erase';
      state.erasedIds = new Set();
      const hit = allElements.find((el) => hitTestElement(el, world.x, world.y));
      if (hit) {
        state.erasedIds.add(hit.id);
        boardSync.removeElements([hit]);
      }
      return;
    }

    if (tool === 'select') {
      // Check resize handles first
      const currentSelected = selectedIds
        .map((id) => useSceneStore.getState().elements[id])
        .filter(Boolean);
      const selBounds = getCombinedBounds(currentSelected);
      if (selBounds) {
        const handle = hitTestResizeHandle(selBounds, world.x, world.y, vp.scale);
        if (handle) {
          state.mode = 'resize';
          state.resizeHandle = handle;
          state.startWorld = world;
          state.originalBounds = selBounds;
          state.beforeElements = currentSelected.map((el) => ({
            ...el,
            properties: { ...el.properties },
          }));
          return;
        }
      }

      const hit = allElements.find((el) => hitTestElement(el, world.x, world.y));
      if (hit) {
        let nextSel = [...selectedIds];
        if (e.shiftKey) {
          if (nextSel.includes(hit.id)) {
            nextSel = nextSel.filter((id) => id !== hit.id);
          } else {
            nextSel.push(hit.id);
          }
          setSelectedIds(nextSel);
        } else if (!nextSel.includes(hit.id)) {
          nextSel = [hit.id];
          setSelectedIds(nextSel);
        }

        const movingEls = nextSel
          .map((id) => useSceneStore.getState().elements[id])
          .filter(Boolean);
        state.mode = 'move';
        state.startWorld = world;
        state.lastWorld = world;
        state.beforeElements = movingEls.map((el) => ({
          ...el,
          properties: { ...el.properties },
        }));
      } else {
        if (!e.shiftKey) setSelectedIds([]);
        state.mode = 'marquee';
        state.startWorld = world;
        state.marqueeRect = { x: world.x, y: world.y, width: 0, height: 0 };
      }
      return;
    }

    // Drawing tools: pen, rect, ellipse, line, arrow
    setSelectedIds([]);
    state.mode = 'draw';
    state.startWorld = world;
    state.lastWorld = world;
    const id = nanoid(12);
    const zIndex = getNextZIndex();

    if (tool === 'pen') {
      state.strokePoints = [world];
      state.activeElement = {
        id,
        boardId,
        type: 'stroke',
        properties: {
          x: world.x,
          y: world.y,
          width: 1,
          height: 1,
          points: [{ x: 0, y: 0 }],
          color,
          opacity,
          strokeWidth,
          zIndex,
        },
        createdBy: userId,
        version: 1,
        updatedAt: Date.now(),
      };
      boardSync.emitStrokeProgress(id, color, strokeWidth, opacity, world, false);
    } else {
      const type = tool as 'rect' | 'ellipse' | 'line' | 'arrow';
      state.activeElement = {
        id,
        boardId,
        type,
        properties: {
          x: world.x,
          y: world.y,
          width: 0,
          height: 0,
          points:
            type === 'line' || type === 'arrow'
              ? [
                  { x: 0, y: 0 },
                  { x: 0, y: 0 },
                ]
              : undefined,
          color,
          fillColor: type === 'rect' || type === 'ellipse' ? fillColor : undefined,
          opacity,
          strokeWidth,
          zIndex,
        },
        createdBy: userId,
        version: 1,
        updatedAt: Date.now(),
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screen = getLocalCoords(e);
    const vp = useUIStore.getState().viewport;
    const world = screenToWorld(screen.x, screen.y, vp);
    const state = interactionRef.current;

    boardSync.emitCursor(world.x, world.y);

    if (state.mode === 'pan') {
      setViewport({
        ...state.startViewport,
        offsetX: state.startViewport.offsetX + (screen.x - state.startScreen.x),
        offsetY: state.startViewport.offsetY + (screen.y - state.startScreen.y),
      });
      return;
    }

    if (state.mode === 'erase') {
      const allElements = Object.values(useSceneStore.getState().elements);
      const hits = allElements.filter(
        (el) => !state.erasedIds.has(el.id) && hitTestElement(el, world.x, world.y)
      );
      if (hits.length > 0) {
        hits.forEach((h) => state.erasedIds.add(h.id));
        boardSync.removeElements(hits);
      }
      return;
    }

    if (state.mode === 'marquee') {
      state.marqueeRect = {
        x: Math.min(state.startWorld.x, world.x),
        y: Math.min(state.startWorld.y, world.y),
        width: Math.abs(world.x - state.startWorld.x),
        height: Math.abs(world.y - state.startWorld.y),
      };
      return;
    }

    if (state.mode === 'move') {
      const dx = world.x - state.startWorld.x;
      const dy = world.y - state.startWorld.y;
      const updated = state.beforeElements.map((orig) => ({
        ...orig,
        properties: {
          ...orig.properties,
          x: orig.properties.x + dx,
          y: orig.properties.y + dy,
        },
        version: orig.version + 1,
        updatedAt: Date.now(),
      }));
      for (const u of updated) {
        useSceneStore.getState().upsertElement(u);
      }
      return;
    }

    if (state.mode === 'resize' && state.resizeHandle && state.originalBounds) {
      const dx = world.x - state.startWorld.x;
      const dy = world.y - state.startWorld.y;
      const nextBounds = applyResizeToBounds(state.originalBounds, state.resizeHandle, dx, dy);
      const updated = state.beforeElements.map((orig) =>
        resizeElement(orig, state.originalBounds!, nextBounds)
      );
      for (const u of updated) {
        useSceneStore.getState().upsertElement(u);
      }
      return;
    }

    if (state.mode === 'draw' && state.activeElement) {
      const el = state.activeElement;
      if (el.type === 'stroke') {
        const last = state.strokePoints[state.strokePoints.length - 1];
        if (!last || Math.hypot(world.x - last.x, world.y - last.y) >= 2 / vp.scale) {
          state.strokePoints.push(world);
          const norm = normalizeWorldPoints(state.strokePoints);
          state.activeElement = {
            ...el,
            properties: {
              ...el.properties,
              x: norm.x,
              y: norm.y,
              width: norm.width,
              height: norm.height,
              points: norm.points,
            },
          };
          boardSync.emitStrokeProgress(el.id, color, strokeWidth, opacity, world, false);
        }
      } else if (el.type === 'line' || el.type === 'arrow') {
        const norm = normalizeWorldPoints([state.startWorld, world]);
        state.activeElement = {
          ...el,
          properties: {
            ...el.properties,
            x: norm.x,
            y: norm.y,
            width: norm.width,
            height: norm.height,
            points: norm.points,
          },
        };
      } else {
        const x = Math.min(state.startWorld.x, world.x);
        const y = Math.min(state.startWorld.y, world.y);
        const width = Math.abs(world.x - state.startWorld.x);
        const height = Math.abs(world.y - state.startWorld.y);
        state.activeElement = {
          ...el,
          properties: {
            ...el.properties,
            x,
            y,
            width,
            height,
          },
        };
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = interactionRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (state.mode === 'marquee' && state.marqueeRect) {
      const rect = state.marqueeRect;
      if (rect.width > 4 || rect.height > 4) {
        const hits = Object.values(useSceneStore.getState().elements)
          .filter((el) => !el.deleted && rectsIntersect(getElementBounds(el), rect))
          .map((el) => el.id);
        setSelectedIds(hits);
      }
      state.marqueeRect = null;
    } else if (state.mode === 'move' || state.mode === 'resize') {
      const storeEls = useSceneStore.getState().elements;
      const after = state.beforeElements.map((b) => storeEls[b.id]).filter(Boolean);
      const changed = after.some((a, i) => {
        const b = state.beforeElements[i];
        return (
          a.properties.x !== b.properties.x ||
          a.properties.y !== b.properties.y ||
          a.properties.width !== b.properties.width ||
          a.properties.height !== b.properties.height
        );
      });
      if (changed) {
        boardSync.updateElements(state.beforeElements, after, true);
      }
    } else if (state.mode === 'draw' && state.activeElement) {
      const el = state.activeElement;
      if (el.type === 'stroke') {
        boardSync.flushStrokeProgress(el.id, color, strokeWidth, opacity);
        boardSync.addElements([el]);
      } else if (el.properties.width >= 3 || el.properties.height >= 3) {
        boardSync.addElements([el]);
      }
      state.activeElement = null;
      state.strokePoints = [];
    }

    state.mode = 'none';
    state.beforeElements = [];
    state.resizeHandle = null;
    state.originalBounds = null;
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isViewOnly) return;
    const rect = containerRef.current!.getBoundingClientRect();
    const world = screenToWorld(
      e.clientX - rect.left,
      e.clientY - rect.top,
      useUIStore.getState().viewport
    );
    const allElements = Object.values(useSceneStore.getState().elements).sort(
      (a, b) => b.properties.zIndex - a.properties.zIndex
    );
    const hit = allElements.find((el) => el.type === 'text' && hitTestElement(el, world.x, world.y));
    if (hit) {
      setEditingTextId(hit.id);
      setTextDraft({
        id: hit.id,
        worldX: hit.properties.x,
        worldY: hit.properties.y,
        value: hit.properties.text || '',
        isNew: false,
        beforeElement: hit,
      });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const screen = getLocalCoords(e);
    const vp = useUIStore.getState().viewport;

    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      // Zoom centered at cursor
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      setViewport(zoomAtPoint(vp, vp.scale * zoomFactor, screen.x, screen.y));
    } else {
      setViewport({
        ...vp,
        offsetX: vp.offsetX - e.deltaX,
        offsetY: vp.offsetY - e.deltaY,
      });
    }
  };

  const cursorStyle =
    spacePressed || tool === 'hand' || isViewOnly
      ? 'grab'
      : tool === 'select'
        ? 'default'
        : tool === 'text'
          ? 'text'
          : 'crosshair';

  const textScreenPos = textDraft
    ? worldToScreen(textDraft.worldX, textDraft.worldY, viewport)
    : null;

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        touchAction: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          cursor: cursorStyle,
        }}
      />

      {textDraft && textScreenPos && (
        <textarea
          ref={textAreaRef}
          value={textDraft.value}
          onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
          onBlur={commitTextDraft}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
              e.preventDefault();
              commitTextDraft();
            }
          }}
          placeholder="Type text..."
          style={{
            position: 'absolute',
            left: `${textScreenPos.x}px`,
            top: `${textScreenPos.y}px`,
            minWidth: '160px',
            minHeight: '40px',
            padding: '4px 6px',
            background: 'rgba(255,255,255,0.9)',
            border: '1.5px solid var(--accent)',
            borderRadius: '4px',
            outline: 'none',
            resize: 'both',
            color,
            fontSize: `${fontSize * viewport.scale}px`,
            lineHeight: 1.25,
            fontWeight: 500,
            zIndex: 40,
          }}
        />
      )}
    </div>
  );
};
