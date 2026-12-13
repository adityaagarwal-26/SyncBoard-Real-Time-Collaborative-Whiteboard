import { createWhiteboardApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4000);
const instance = createWhiteboardApp();

instance.httpServer.listen(PORT, () => {
  console.log(`Whiteboard server listening on http://localhost:${PORT}`);
});

const shutdown = async () => {
  await instance.close();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
