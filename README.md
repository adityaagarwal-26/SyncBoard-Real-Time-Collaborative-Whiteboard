# SyncBoard — Real-Time Collaborative Whiteboard

A lightweight, link-based, real-time collaborative whiteboard built with React, TypeScript, HTML5 Canvas, Node.js, Express, Socket.IO, and SQLite.

## Features

- **Zero-friction joining**: Open any board link, enter a display name, and start drawing immediately.
- **Drawing & Editing Tools**: Freehand pen, rectangles, ellipses, lines, arrows, inline-editable text boxes, object-level eraser, select/move/resize/multi-select (marquee & Shift+click), fill colors, opacity, and z-order.
- **Real-Time Collaboration**: Live cursor positions with names and unique colors, live stroke streaming, active participant presence list, per-element last-write-wins conflict resolution, and automatic reconnect/resync.
- **Per-User Undo/Redo**: Command-pattern undo/redo stack scoped to each user's own actions (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`) and synchronized to all participants.
- **Zoom & Pan**: Local viewport zoom (10%–500% via wheel/pinch/controls), Space+drag / middle-mouse / Hand tool panning, and Fit-to-Content.
- **Persistence & Sharing**: Server-side SQLite persistence with debounced autosave, operation log, and immediate flush on disconnect. Shareable edit and view-only links, dashboard with recent boards, optional email/password accounts, and PNG export (entire board, visible area, or selection; white or transparent background).

## Project Structure

```
whiteboard/
├── client/          # React + TypeScript + Vite SPA
│   └── src/
│       ├── canvas/      # Transform math, geometry, renderer, commands
│       ├── components/  # Toolbar, Canvas, Cursors, ShareDialog, ExportDialog, etc.
│       ├── pages/       # Dashboard, Board
│       ├── realtime/    # Socket.IO client, sync logic, REST API client
│       └── store/       # Zustand sceneStore & uiStore
├── server/          # Node.js + Express + Socket.IO + SQLite
│   └── src/
│       ├── models/      # User, Board
│       ├── realtime/    # Rooms, handlers, presence
│       ├── routes/      # /api/auth, /api/boards
│       └── services/    # Persistence (SQLite), snapshots & autosave
└── shared/          # Shared TypeScript types and Socket.IO event contracts
```

## Quick Start

Requires **Node.js 22+** (uses built-in `node:sqlite`).

```bash
npm install
npm run build --workspace=shared
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API & WebSocket: `http://localhost:4000`

## Scripts

- `npm run dev` — Run both server and client in watch mode
- `npm run build` — Build `shared`, `server`, and `client`
- `npm test` — Run all unit and integration tests (Vitest)
- `npm run lint` — Typecheck all workspaces
