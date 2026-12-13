import React from 'react';
import { worldToScreen } from '../canvas/transform.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';

export const Cursors: React.FC = () => {
  const cursors = useSceneStore((s) => s.cursors);
  const self = useSceneStore((s) => s.self);
  const viewport = useUIStore((s) => s.viewport);

  const now = Date.now();
  const entries = Object.values(cursors).filter((c) => !self || c.userId !== self.userId);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 25,
      }}
    >
      {entries.map((c) => {
        const pos = worldToScreen(c.x, c.y, viewport);
        const age = now - c.lastActive;
        const opacity = age > 3000 ? Math.max(0.2, 1 - (age - 3000) / 2000) : 1;

        return (
          <div
            key={c.userId}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate(${pos.x}px, ${pos.y}px)`,
              transition: 'transform 40ms linear, opacity 300ms ease',
              opacity,
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill={c.color}
              stroke="#ffffff"
              strokeWidth="1.5"
              style={{ display: 'block', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.2))' }}
            >
              <path d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87a.5.5 0 0 0 .35-.85L6.35 2.85a.5.5 0 0 0-.85.35Z" />
            </svg>
            <div
              style={{
                marginLeft: '14px',
                marginTop: '-4px',
                padding: '2px 7px',
                borderRadius: '999px',
                background: c.color,
                color: '#ffffff',
                fontSize: '11px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                boxShadow: '0 1px 4px rgba(0,0,0,0.18)',
              }}
            >
              {c.displayName}
            </div>
          </div>
        );
      })}
    </div>
  );
};
