import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { fetchMe } from './realtime/api.js';
import { useUIStore } from './store/uiStore.js';
import { Dashboard } from './pages/Dashboard.js';
import { Board } from './pages/Board.js';

export const App: React.FC = () => {
  const authToken = useUIStore((s) => s.authToken);
  const setAuth = useUIStore((s) => s.setAuth);

  useEffect(() => {
    if (!authToken) return;
    fetchMe().then((user) => {
      if (user) {
        setAuth(user, authToken);
      } else {
        setAuth(null, null);
      }
    });
  }, [authToken, setAuth]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/board/:id" element={<Board />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
