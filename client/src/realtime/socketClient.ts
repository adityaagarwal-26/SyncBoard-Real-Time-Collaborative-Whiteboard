import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@whiteboard/shared';

export type WhiteboardSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: WhiteboardSocket | null = null;

export function getSocket(): WhiteboardSocket {
  if (!socketInstance) {
    socketInstance = io('/', {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
  }
  return socketInstance;
}
