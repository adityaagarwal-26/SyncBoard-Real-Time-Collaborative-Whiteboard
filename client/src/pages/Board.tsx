import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getBoardMeta } from '../realtime/api.js';
import { boardSync } from '../realtime/syncLogic.js';
import { useSceneStore } from '../store/sceneStore.js';
import { useUIStore } from '../store/uiStore.js';
import { Canvas } from '../components/Canvas.js';
import { Cursors } from '../components/Cursors.js';
import { Toolbar } from '../components/Toolbar.js';
import { PropertiesPanel } from '../components/PropertiesPanel.js';
import { TopBar } from '../components/TopBar.js';
import { ZoomControls } from '../components/ZoomControls.js';
import { ShareDialog } from '../components/ShareDialog.js';
import { ExportDialog } from '../components/ExportDialog.js';
import { GuestNameModal } from '../components/GuestNameModal.js';
import { EmptyState } from '../components/EmptyState.js';

export const Board: React.FC = () => {
  const { id: boardId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token') ?? undefined;

  const displayName = useUIStore((s) => s.displayName);
  const setDisplayName = useUIStore((s) => s.setDisplayName);
  const guestId = useUIStore((s) => s.guestId);
  const user = useUIStore((s) => s.user);
  const elements = useSceneStore((s) => s.elements);

  const [tokens, setTokens] = useState<{ shareToken?: string; viewToken?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showExport, setShowExport] = useState(false);

  const effectiveUserId = user?.id || guestId;
  const effectiveName = displayName || user?.name || '';

  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;
    getBoardMeta(boardId, token)
      .then((res) => {
        if (cancelled) return;
        setTokens({
          shareToken: res.board.shareToken,
          viewToken: res.board.viewToken,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load board');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [boardId, token]);

  useEffect(() => {
    if (!boardId || !effectiveName || error) return;

    const disconnect = boardSync.connect(boardId, effectiveName, effectiveUserId, token, {
      onBoardDeleted: () => {
        navigate('/');
      },
      onError: (msg) => {
        setError(msg);
      },
    });

    return () => {
      disconnect();
    };
  }, [boardId, effectiveName, effectiveUserId, token, error, navigate]);

  if (error) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '14px',
        }}
      >
        <div style={{ fontSize: '18px', fontWeight: 600 }}>{error}</div>
        <button type="button" onClick={() => navigate('/')} className="btn btn-primary">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const isEmpty = Object.keys(elements).length === 0;

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <TopBar onOpenShare={() => setShowShare(true)} onOpenExport={() => setShowExport(true)} />
      <Toolbar />
      <PropertiesPanel />
      <Canvas />
      <Cursors />
      <ZoomControls />
      {isEmpty && <EmptyState />}

      {!effectiveName && (
        <GuestNameModal
          onSubmit={(name) => {
            setDisplayName(name);
          }}
        />
      )}

      {showShare && boardId && (
        <ShareDialog
          boardId={boardId}
          shareToken={tokens.shareToken}
          viewToken={tokens.viewToken}
          onClose={() => setShowShare(false)}
        />
      )}

      {showExport && <ExportDialog onClose={() => setShowExport(false)} />}
    </div>
  );
};
