import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { exportBoardToPng } from '../canvas/renderer.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';

interface ExportDialogProps {
  onClose: () => void;
}

export const ExportDialog: React.FC<ExportDialogProps> = ({ onClose }) => {
  const [scope, setScope] = useState<'all' | 'viewport' | 'selection'>('all');
  const [background, setBackground] = useState<'white' | 'transparent'>('white');
  const [exporting, setExporting] = useState(false);

  const elements = useSceneStore((s) => s.elements);
  const boardMeta = useSceneStore((s) => s.boardMeta);
  const viewport = useUIStore((s) => s.viewport);
  const selectedIds = useUIStore((s) => s.selectedIds);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportBoardToPng(Object.values(elements), {
        scope,
        background,
        viewport,
        canvasWidth: window.innerWidth,
        canvasHeight: window.innerHeight,
        selectedIds: new Set(selectedIds),
      });
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeName = (boardMeta?.title || 'whiteboard')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-');
        a.href = url;
        a.download = `${safeName}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>Export as PNG</h2>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Area</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`btn ${scope === 'all' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
              >
                Entire board
              </button>
              <button
                type="button"
                onClick={() => setScope('viewport')}
                className={`btn ${scope === 'viewport' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
              >
                Visible area
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setScope('selection')}
                className={`btn ${scope === 'selection' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
              >
                Selection
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Background</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setBackground('white')}
                className={`btn ${background === 'white' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
              >
                White
              </button>
              <button
                type="button"
                onClick={() => setBackground('transparent')}
                className={`btn ${background === 'transparent' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
              >
                Transparent
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="btn btn-primary"
            style={{ marginTop: '4px', height: '40px' }}
          >
            <Download size={16} /> {exporting ? 'Exporting...' : 'Download PNG'}
          </button>
        </div>
      </div>
    </div>
  );
};
