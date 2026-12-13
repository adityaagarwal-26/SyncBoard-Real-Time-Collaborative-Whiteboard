import React from 'react';
import {
  MousePointer2,
  Hand,
  Pencil,
  Square,
  Circle,
  Minus,
  ArrowUpRight,
  Type,
  Eraser,
  Undo2,
  Redo2,
} from 'lucide-react';
import { boardSync } from '../realtime/syncLogic.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore, type ToolType } from '../store/uiStore.js';

interface ToolDef {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const TOOLS: ToolDef[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: <MousePointer2 size={18} /> },
  { id: 'hand', label: 'Pan / Hand', shortcut: 'H', icon: <Hand size={18} /> },
  { id: 'pen', label: 'Pen', shortcut: 'P', icon: <Pencil size={18} /> },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: <Square size={18} /> },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: <Circle size={18} /> },
  { id: 'line', label: 'Line', shortcut: 'L', icon: <Minus size={18} /> },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: <ArrowUpRight size={18} /> },
  { id: 'text', label: 'Text', shortcut: 'T', icon: <Type size={18} /> },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: <Eraser size={18} /> },
];

export const Toolbar: React.FC = () => {
  const tool = useUIStore((s) => s.tool);
  const setTool = useUIStore((s) => s.setTool);
  const boardMeta = useSceneStore((s) => s.boardMeta);
  const canUndo = useSceneStore((s) => s.canUndo);
  const canRedo = useSceneStore((s) => s.canRedo);

  const isViewOnly = boardMeta?.mode === 'view';

  return (
    <aside
      aria-label="Drawing tools"
      style={{
        position: 'absolute',
        left: '14px',
        top: '50%',
        transform: 'translateY(-50%)',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        padding: '6px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-md)',
        zIndex: 30,
      }}
    >
      {TOOLS.map((t) => {
        const disabled = isViewOnly && t.id !== 'hand';
        return (
          <button
            key={t.id}
            type="button"
            disabled={disabled}
            onClick={() => setTool(t.id)}
            title={`${t.label} (${t.shortcut})`}
            aria-label={`${t.label} (${t.shortcut})`}
            className={`icon-btn ${tool === t.id ? 'active' : ''}`}
            style={{ position: 'relative' }}
          >
            {t.icon}
          </button>
        );
      })}

      <div
        style={{
          height: '1px',
          background: 'var(--border-color)',
          margin: '4px 2px',
        }}
      />

      <button
        type="button"
        disabled={isViewOnly || !canUndo}
        onClick={() => boardSync.undo()}
        title="Undo (Ctrl/Cmd+Z)"
        aria-label="Undo"
        className="icon-btn"
      >
        <Undo2 size={18} />
      </button>
      <button
        type="button"
        disabled={isViewOnly || !canRedo}
        onClick={() => boardSync.redo()}
        title="Redo (Ctrl/Cmd+Shift+Z)"
        aria-label="Redo"
        className="icon-btn"
      >
        <Redo2 size={18} />
      </button>
    </aside>
  );
};
