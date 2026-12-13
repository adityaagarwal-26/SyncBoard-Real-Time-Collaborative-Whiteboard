import React, { useState } from 'react';
import { Check, Copy, X, Edit3, Eye } from 'lucide-react';

interface ShareDialogProps {
  boardId: string;
  shareToken?: string;
  viewToken?: string;
  onClose: () => void;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  boardId,
  shareToken,
  viewToken,
  onClose,
}) => {
  const [mode, setMode] = useState<'edit' | 'view'>('edit');
  const [copied, setCopied] = useState(false);

  const origin = window.location.origin;
  const editUrl = shareToken
    ? `${origin}/board/${boardId}?token=${shareToken}`
    : `${origin}/board/${boardId}`;
  const viewUrl = viewToken
    ? `${origin}/board/${boardId}?token=${viewToken}`
    : `${origin}/board/${boardId}`;

  const activeUrl = mode === 'edit' ? editUrl : viewUrl;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>Share Board</h2>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
          Anyone with the link can join immediately without signing up.
        </p>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`btn ${mode === 'edit' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
          >
            <Edit3 size={14} /> Can edit
          </button>
          <button
            type="button"
            onClick={() => setMode('view')}
            disabled={!viewToken}
            className={`btn ${mode === 'view' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
          >
            <Eye size={14} /> View only
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            readOnly
            value={activeUrl}
            onClick={(e) => e.currentTarget.select()}
            style={{
              flex: 1,
              height: '36px',
              padding: '0 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              fontSize: '12px',
              background: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button type="button" onClick={handleCopy} className="btn btn-primary">
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
};
