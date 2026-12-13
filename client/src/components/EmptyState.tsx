import React from 'react';

export const EmptyState: React.FC = () => {
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        textAlign: 'center',
        padding: '20px 28px',
        background: 'rgba(255, 255, 255, 0.85)',
        border: '1px dashed var(--border-strong)',
        borderRadius: 'var(--radius-lg)',
        maxWidth: '380px',
        zIndex: 10,
      }}
    >
      <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
        Start sketching on your shared canvas
      </div>
      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        Pick a tool on the left or use shortcuts:
        <br />
        <strong>P</strong> Pen · <strong>R</strong> Rect · <strong>O</strong> Ellipse ·{' '}
        <strong>T</strong> Text · <strong>V</strong> Select
        <br />
        <strong>Space + Drag</strong> Pan · <strong>Scroll</strong> Zoom ·{' '}
        <strong>Ctrl/Cmd+Z</strong> Undo
      </div>
    </div>
  );
};
