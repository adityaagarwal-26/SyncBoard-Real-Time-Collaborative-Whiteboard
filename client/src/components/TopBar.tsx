import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Share2,
  Download,
  Wifi,
  WifiOff,
  CheckCircle2,
  Loader2,
  Eye,
} from 'lucide-react';
import { boardSync } from '../realtime/syncLogic.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';

interface TopBarProps {
  onOpenShare: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenShare, onOpenExport }) => {
  const navigate = useNavigate();
  const boardMeta = useSceneStore((s) => s.boardMeta);
  const participants = useSceneStore((s) => s.participants);
  const connectionStatus = useUIStore((s) => s.connectionStatus);
  const saveStatus = useUIStore((s) => s.saveStatus);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const isViewOnly = boardMeta?.mode === 'view';

  const startRename = () => {
    if (isViewOnly || !boardMeta) return;
    setTitleDraft(boardMeta.title);
    setEditingTitle(true);
  };

  const commitRename = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && boardMeta && trimmed !== boardMeta.title) {
      boardSync.renameBoard(trimmed);
    }
  };

  return (
    <header
      style={{
        position: 'absolute',
        top: '12px',
        left: '14px',
        right: '14px',
        height: '48px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        pointerEvents: 'none',
        zIndex: 35,
      }}
    >
      {/* Left: Back + Title + Status */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 10px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-md)',
          pointerEvents: 'auto',
        }}
      >
        <button
          type="button"
          onClick={() => navigate('/')}
          title="Back to Dashboard"
          aria-label="Back to Dashboard"
          className="icon-btn"
          style={{ width: '32px', height: '32px' }}
        >
          <ArrowLeft size={16} />
        </button>

        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setEditingTitle(false);
            }}
            style={{
              fontSize: '14px',
              fontWeight: 600,
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1.5px solid var(--accent)',
              outline: 'none',
              width: '180px',
            }}
          />
        ) : (
          <button
            type="button"
            onClick={startRename}
            title={isViewOnly ? 'View-only mode' : 'Click to rename board'}
            style={{
              border: 'none',
              background: 'transparent',
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              padding: '4px 6px',
              borderRadius: '6px',
              maxWidth: '220px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {boardMeta?.title || 'Loading...'}
          </button>
        )}

        {isViewOnly && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: '999px',
              background: '#fef3c7',
              color: '#92400e',
            }}
          >
            <Eye size={12} /> View only
          </span>
        )}

        <div
          style={{
            width: '1px',
            height: '20px',
            background: 'var(--border-color)',
            margin: '0 2px',
          }}
        />

        {/* Connection indicator */}
        <span
          title={`Connection: ${connectionStatus}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            fontWeight: 500,
            color:
              connectionStatus === 'connected'
                ? 'var(--success)'
                : connectionStatus === 'reconnecting'
                  ? 'var(--warning)'
                  : 'var(--danger)',
          }}
        >
          {connectionStatus === 'connected' ? <Wifi size={13} /> : <WifiOff size={13} />}
          <span style={{ textTransform: 'capitalize' }}>{connectionStatus}</span>
        </span>

        {/* Save indicator */}
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            color: 'var(--text-muted)',
            marginLeft: '4px',
          }}
        >
          {saveStatus === 'saving' ? (
            <>
              <Loader2 size={12} /> Saving...
            </>
          ) : (
            <>
              <CheckCircle2 size={12} /> Saved
            </>
          )}
        </span>
      </div>

      {/* Right: Presence + Share + Export */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 10px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-md)',
          pointerEvents: 'auto',
        }}
      >
        {/* Presence avatars */}
        <div style={{ display: 'flex', alignItems: 'center', marginRight: '4px' }}>
          {participants.slice(0, 6).map((p, idx) => (
            <div
              key={p.socketId}
              title={`${p.displayName} (${p.mode})`}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                background: p.color,
                color: '#ffffff',
                border: '2px solid #ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                fontWeight: 700,
                marginLeft: idx === 0 ? 0 : '-8px',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              {p.displayName.slice(0, 2).toUpperCase()}
            </div>
          ))}
          {participants.length > 6 && (
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                background: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
                border: '2px solid #ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                fontWeight: 600,
                marginLeft: '-8px',
              }}
            >
              +{participants.length - 6}
            </div>
          )}
        </div>

        <button type="button" onClick={onOpenExport} className="btn" style={{ height: '32px' }}>
          <Download size={14} /> Export
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="btn btn-primary"
          style={{ height: '32px' }}
        >
          <Share2 size={14} /> Share
        </button>
      </div>
    </header>
  );
};
