import React, { useState } from 'react';

interface GuestNameModalProps {
  initialName?: string;
  onSubmit: (name: string) => void;
}

export const GuestNameModal: React.FC<GuestNameModalProps> = ({ initialName = '', onSubmit }) => {
  const [name, setName] = useState(initialName);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <h2 style={{ margin: '0 0 8px', fontSize: '20px' }}>Join Whiteboard</h2>
        <p style={{ margin: '0 0 18px', fontSize: '13px', color: 'var(--text-secondary)' }}>
          Enter your display name so collaborators can see your cursor and edits.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            autoFocus
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
            maxLength={40}
            required
            style={{
              height: '40px',
              padding: '0 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              fontSize: '14px',
            }}
          />
          <button type="submit" className="btn btn-primary" style={{ height: '40px' }}>
            Start Drawing
          </button>
        </form>
      </div>
    </div>
  );
};
