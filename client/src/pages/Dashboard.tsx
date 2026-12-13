import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Pencil, LogIn, LogOut, LayoutGrid, ArrowRight } from 'lucide-react';
import {
  createBoard,
  deleteBoardApi,
  listBoards,
  renameBoardApi,
  type BoardListItem,
} from '../realtime/api.js';
import { useUIStore } from '../store/uiStore.js';
import { AuthModal } from '../components/AuthModal.js';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const user = useUIStore((s) => s.user);
  const setAuth = useUIStore((s) => s.setAuth);

  const [boards, setBoards] = useState<BoardListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [showAuth, setShowAuth] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listBoards();
      setBoards(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const board = await createBoard(newTitle.trim() || 'Untitled Board');
    navigate(`/board/${board.id}`);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;
    try {
      if (raw.startsWith('http://') || raw.startsWith('https://')) {
        const url = new URL(raw);
        navigate(url.pathname + url.search);
        return;
      }
    } catch {
      // treat as board id
    }
    navigate(`/board/${raw}`);
  };

  const handleDelete = async (id: string) => {
    await deleteBoardApi(id);
    setBoards((prev) => prev.filter((b) => b.id !== id));
  };

  const commitRename = async (id: string) => {
    const trimmed = renameDraft.trim();
    setRenamingId(null);
    if (!trimmed) return;
    await renameBoardApi(id, trimmed);
    setBoards((prev) => prev.map((b) => (b.id === id ? { ...b, title: trimmed } : b)));
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)' }}>
      {/* Header */}
      <header
        style={{
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-color)',
          padding: '14px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              background: 'var(--accent)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <LayoutGrid size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '16px' }}>SyncBoard</div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Real-Time Collaborative Whiteboard
            </div>
          </div>
        </div>

        <div>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '13px', fontWeight: 500 }}>Signed in as {user.name}</span>
              <button
                type="button"
                onClick={() => setAuth(null, null)}
                className="btn"
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setShowAuth(true)} className="btn">
              <LogIn size={14} /> Sign In / Register
            </button>
          )}
        </div>
      </header>

      <main style={{ maxWidth: '980px', margin: '0 auto', padding: '32px 20px' }}>
        {/* Action bar: Create + Join */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '16px',
            marginBottom: '32px',
          }}
        >
          <form
            onSubmit={handleCreate}
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <h2 style={{ margin: '0 0 10px', fontSize: '16px' }}>Create a New Board</h2>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Board title (optional)"
                style={{
                  flex: 1,
                  height: '38px',
                  padding: '0 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  fontSize: '13px',
                }}
              />
              <button type="submit" className="btn btn-primary" style={{ height: '38px' }}>
                <Plus size={16} /> New Board
              </button>
            </div>
          </form>

          <form
            onSubmit={handleJoin}
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <h2 style={{ margin: '0 0 10px', fontSize: '16px' }}>Join via Link or ID</h2>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Paste board URL or ID"
                style={{
                  flex: 1,
                  height: '38px',
                  padding: '0 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  fontSize: '13px',
                }}
              />
              <button type="submit" className="btn" style={{ height: '38px' }}>
                Join <ArrowRight size={15} />
              </button>
            </div>
          </form>
        </div>

        {/* Recent Boards */}
        <h3 style={{ margin: '0 0 14px', fontSize: '15px', color: 'var(--text-secondary)' }}>
          Recent Boards
        </h3>

        {loading ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Loading boards...</div>
        ) : boards.length === 0 ? (
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px dashed var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              padding: '40px 20px',
              textAlign: 'center',
              color: 'var(--text-secondary)',
              fontSize: '14px',
            }}
          >
            No boards yet. Create your first whiteboard above to start collaborating!
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
              gap: '16px',
            }}
          >
            {boards.map((b) => (
              <div
                key={b.id}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-sm)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  onClick={() => navigate(`/board/${b.id}`)}
                  style={{
                    height: '120px',
                    background:
                      'radial-gradient(#cbd5e1 1px, transparent 1px) 0 0 / 16px 16px, #f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderBottom: '1px solid var(--border-color)',
                  }}
                >
                  {b.thumbnailUrl ? (
                    <img
                      src={b.thumbnailUrl}
                      alt={b.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Open Canvas</span>
                  )}
                </div>

                <div style={{ padding: '12px 14px' }}>
                  {renamingId === b.id ? (
                    <input
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => commitRename(b.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(b.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      style={{
                        width: '100%',
                        fontSize: '14px',
                        fontWeight: 600,
                        padding: '2px 6px',
                        border: '1.5px solid var(--accent)',
                        borderRadius: '4px',
                      }}
                    />
                  ) : (
                    <div
                      onClick={() => navigate(`/board/${b.id}`)}
                      style={{
                        fontWeight: 600,
                        fontSize: '14px',
                        cursor: 'pointer',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {b.title}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: '8px',
                    }}
                  >
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {new Date(b.updatedAt).toLocaleString()}
                    </span>

                    {b.isOwner && (
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(b.id);
                            setRenameDraft(b.title);
                          }}
                          title="Rename board"
                          className="icon-btn"
                          style={{ width: '28px', height: '28px' }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b.id)}
                          title="Delete board"
                          className="icon-btn"
                          style={{ width: '28px', height: '28px', color: 'var(--danger)' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </div>
  );
};
