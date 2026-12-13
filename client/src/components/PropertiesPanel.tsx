import React from 'react';
import { Trash2, ArrowUpToLine, ArrowDownToLine } from 'lucide-react';
import { boardSync } from '../realtime/syncLogic.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';

const STROKE_COLORS = [
  '#0f172a',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#10b981',
  '#3b82f6',
  '#6366f1',
  '#ec4899',
];

const FILL_COLORS = [
  'transparent',
  '#fee2e2',
  '#fef3c7',
  '#d1fae5',
  '#dbeafe',
  '#ede9fe',
  '#fce7f3',
  '#ffffff',
];

const STROKE_WIDTHS = [2, 4, 6, 10];
const FONT_SIZES = [14, 20, 28, 40];

export const PropertiesPanel: React.FC = () => {
  const boardMeta = useSceneStore((s) => s.boardMeta);
  const elements = useSceneStore((s) => s.elements);

  const tool = useUIStore((s) => s.tool);
  const color = useUIStore((s) => s.color);
  const fillColor = useUIStore((s) => s.fillColor);
  const opacity = useUIStore((s) => s.opacity);
  const strokeWidth = useUIStore((s) => s.strokeWidth);
  const fontSize = useUIStore((s) => s.fontSize);
  const selectedIds = useUIStore((s) => s.selectedIds);

  const setColor = useUIStore((s) => s.setColor);
  const setFillColor = useUIStore((s) => s.setFillColor);
  const setOpacity = useUIStore((s) => s.setOpacity);
  const setStrokeWidth = useUIStore((s) => s.setStrokeWidth);
  const setFontSize = useUIStore((s) => s.setFontSize);
  const setSelectedIds = useUIStore((s) => s.setSelectedIds);

  if (boardMeta?.mode === 'view') return null;

  const selectedElements = selectedIds.map((id) => elements[id]).filter(Boolean);
  const hasSelection = selectedElements.length > 0;

  const activeColor = hasSelection ? selectedElements[0].properties.color : color;
  const activeFill = hasSelection ? selectedElements[0].properties.fillColor || 'transparent' : fillColor;
  const activeStrokeWidth = hasSelection ? selectedElements[0].properties.strokeWidth : strokeWidth;
  const activeOpacity = hasSelection ? selectedElements[0].properties.opacity ?? 1 : opacity;
  const activeFontSize = hasSelection ? selectedElements[0].properties.fontSize ?? 20 : fontSize;

  const applyToSelected = (patch: Partial<import('@whiteboard/shared').ElementProperties>) => {
    if (!hasSelection) return;
    const after = selectedElements.map((el) => ({
      ...el,
      properties: { ...el.properties, ...patch },
      version: el.version + 1,
      updatedAt: Date.now(),
    }));
    boardSync.updateElements(selectedElements, after, true);
  };

  const handleBringToFront = () => {
    if (!hasSelection) return;
    const all = Object.values(elements);
    const maxZ = all.length > 0 ? Math.max(...all.map((e) => e.properties.zIndex)) : 1;
    const after = selectedElements.map((el, idx) => ({
      ...el,
      properties: { ...el.properties, zIndex: maxZ + 1 + idx },
      version: el.version + 1,
      updatedAt: Date.now(),
    }));
    boardSync.updateElements(selectedElements, after, true);
  };

  const handleSendToBack = () => {
    if (!hasSelection) return;
    const all = Object.values(elements);
    const minZ = all.length > 0 ? Math.min(...all.map((e) => e.properties.zIndex)) : 1;
    const after = selectedElements.map((el, idx) => ({
      ...el,
      properties: { ...el.properties, zIndex: minZ - selectedElements.length + idx },
      version: el.version + 1,
      updatedAt: Date.now(),
    }));
    boardSync.updateElements(selectedElements, after, true);
  };

  const handleDeleteSelected = () => {
    if (!hasSelection) return;
    boardSync.removeElements(selectedElements);
    setSelectedIds([]);
  };

  const showFill =
    tool === 'rect' ||
    tool === 'ellipse' ||
    selectedElements.some((el) => el.type === 'rect' || el.type === 'ellipse');

  const showFont = tool === 'text' || selectedElements.some((el) => el.type === 'text');

  return (
    <aside
      aria-label="Properties"
      style={{
        position: 'absolute',
        right: '14px',
        top: '72px',
        width: '216px',
        padding: '12px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-md)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        zIndex: 30,
        fontSize: '12px',
      }}
    >
      <div>
        <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
          Stroke Color
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {STROKE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                applyToSelected({ color: c });
              }}
              aria-label={`Color ${c}`}
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                background: c,
                border: activeColor === c ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
                outline: activeColor === c ? '2px solid #fff' : 'none',
                outlineOffset: '-3px',
              }}
            />
          ))}
          <input
            type="color"
            value={activeColor}
            onChange={(e) => {
              setColor(e.target.value);
              applyToSelected({ color: e.target.value });
            }}
            title="Custom color"
            style={{ width: '24px', height: '24px', padding: 0, border: 'none', background: 'none' }}
          />
        </div>
      </div>

      {showFill && (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
            Fill Color
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {FILL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setFillColor(c);
                  applyToSelected({ fillColor: c });
                }}
                aria-label={`Fill ${c}`}
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '6px',
                  background:
                    c === 'transparent'
                      ? 'linear-gradient(45deg, #fff 45%, #ef4444 45%, #ef4444 55%, #fff 55%)'
                      : c,
                  border:
                    activeFill === c ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
                }}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
          Stroke Width
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {STROKE_WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                setStrokeWidth(w);
                applyToSelected({ strokeWidth: w });
              }}
              className={`btn`}
              style={{
                flex: 1,
                height: '30px',
                padding: 0,
                background: activeStrokeWidth === w ? 'var(--accent-soft)' : undefined,
                borderColor: activeStrokeWidth === w ? 'var(--accent)' : undefined,
              }}
            >
              <span
                style={{
                  width: '14px',
                  height: `${Math.min(10, w)}px`,
                  borderRadius: '99px',
                  background: 'var(--text-primary)',
                }}
              />
            </button>
          ))}
        </div>
      </div>

      {showFont && (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
            Font Size
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {FONT_SIZES.map((fs) => (
              <button
                key={fs}
                type="button"
                onClick={() => {
                  setFontSize(fs);
                  applyToSelected({ fontSize: fs });
                }}
                className="btn"
                style={{
                  flex: 1,
                  height: '28px',
                  padding: 0,
                  fontSize: '11px',
                  background: activeFontSize === fs ? 'var(--accent-soft)' : undefined,
                  borderColor: activeFontSize === fs ? 'var(--accent)' : undefined,
                }}
              >
                {fs}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            marginBottom: '4px',
          }}
        >
          <span>Opacity</span>
          <span>{Math.round(activeOpacity * 100)}%</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={activeOpacity}
          onChange={(e) => {
            const val = Number(e.target.value);
            setOpacity(val);
            applyToSelected({ opacity: val });
          }}
          style={{ width: '100%' }}
        />
      </div>

      {hasSelection && (
        <div
          style={{
            borderTop: '1px solid var(--border-color)',
            paddingTop: '10px',
            display: 'flex',
            gap: '6px',
          }}
        >
          <button
            type="button"
            onClick={handleBringToFront}
            title="Bring to front"
            className="btn"
            style={{ flex: 1, height: '30px', padding: '0 6px' }}
          >
            <ArrowUpToLine size={14} />
          </button>
          <button
            type="button"
            onClick={handleSendToBack}
            title="Send to back"
            className="btn"
            style={{ flex: 1, height: '30px', padding: '0 6px' }}
          >
            <ArrowDownToLine size={14} />
          </button>
          <button
            type="button"
            onClick={handleDeleteSelected}
            title="Delete selected (Del)"
            className="btn btn-danger"
            style={{ flex: 1, height: '30px', padding: '0 6px' }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </aside>
  );
};
