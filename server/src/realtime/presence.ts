import type { AccessMode, Participant } from '@whiteboard/shared';

const CURSOR_PALETTE = [
  '#EF4444', // red
  '#3B82F6', // blue
  '#10B981', // emerald
  '#F59E0B', // amber
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
  '#6366F1', // indigo
  '#14B8A6', // teal
];

export class PresenceManager {
  private rooms = new Map<string, Map<string, Participant>>();

  addParticipant(
    boardId: string,
    socketId: string,
    userId: string,
    displayName: string,
    mode: AccessMode
  ): Participant {
    let room = this.rooms.get(boardId);
    if (!room) {
      room = new Map();
      this.rooms.set(boardId, room);
    }

    const usedColors = new Set(Array.from(room.values()).map((p) => p.color));
    const color =
      CURSOR_PALETTE.find((c) => !usedColors.has(c)) ??
      CURSOR_PALETTE[room.size % CURSOR_PALETTE.length];

    const participant: Participant = {
      socketId,
      userId,
      displayName: displayName.trim().slice(0, 40) || 'Guest',
      color,
      mode,
    };

    room.set(socketId, participant);
    return participant;
  }

  removeParticipant(boardId: string, socketId: string): { remaining: number } {
    const room = this.rooms.get(boardId);
    if (!room) return { remaining: 0 };

    room.delete(socketId);
    const remaining = room.size;
    if (remaining === 0) {
      this.rooms.delete(boardId);
    }
    return { remaining };
  }

  getParticipants(boardId: string): Participant[] {
    const room = this.rooms.get(boardId);
    if (!room) return [];
    return Array.from(room.values());
  }

  getParticipant(boardId: string, socketId: string): Participant | undefined {
    return this.rooms.get(boardId)?.get(socketId);
  }
}
