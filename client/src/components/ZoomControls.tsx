import React from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { fitToContent, zoomAtPoint } from '../canvas/transform.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';

export const ZoomControls: React.FC = () => {
  const viewport = useUIStore((s) => s.viewport);
  const setViewport = useUIStore((s) => s.setViewport);
  const elements = useSceneStore((s) => s.elements);

  const zoomCenter = (factor: number) => {
    setViewport(
      zoomAtPoint(viewport, viewport.scale * factor, window.innerWidth / 2, window.innerHeight / 2)
    );
  };

  const resetZoom = () => {
    setViewport(zoomAtPoint(viewport, 1, window.innerWidth / 2, window.innerHeight / 2));
  };

  const handleFit = () => {
    setViewport(fitToContent(Object.values(elements), window.innerWidth, window.innerHeight));
  };

  return (
    <div
      style={{
        position: 'absolute',
        right: '14px',
        bottom: '14px',
        display: 'flex',
        alignItems: 'center',
        gap: '2px',
        padding: '4px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-md)',
        zIndex: 30,
      }}
    >
      <button
        type="button"
        onClick={() => zoomCenter(0.85)}
        title="Zoom out (-)"
        aria-label="Zoom out"
        className="icon-btn"
        style={{ width: '30px', height: '30px' }}
      >
        <ZoomOut size={16} />
      </button>
      <button
        type="button"
        onClick={resetZoom}
        title="Reset zoom to 100%"
        style={{
          minWidth: '52px',
          height: '30px',
          border: 'none',
          background: 'transparent',
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--text-primary)',
        }}
      >
        {Math.round(viewport.scale * 100)}%
      </button>
      <button
        type="button"
        onClick={() => zoomCenter(1.15)}
        title="Zoom in (+)"
        aria-label="Zoom in"
        className="icon-btn"
        style={{ width: '30px', height: '30px' }}
      >
        <ZoomIn size={16} />
      </button>
      <button
        type="button"
        onClick={handleFit}
        title="Fit to content"
        aria-label="Fit to content"
        className="icon-btn"
        style={{ width: '30px', height: '30px' }}
      >
        <Maximize2 size={15} />
      </button>
    </div>
  );
};
