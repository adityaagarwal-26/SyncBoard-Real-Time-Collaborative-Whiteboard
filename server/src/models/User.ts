import type { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { nanoid } from 'nanoid';
import type { User } from '@whiteboard/shared';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-whiteboard-secret-change-in-prod';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: number;
}

export class UserModel {
  constructor(private db: DatabaseSync) {}

  async create(name: string, email: string, password: string): Promise<User> {
    const existing = this.findByEmail(email);
    if (existing) {
      throw new Error('EMAIL_EXISTS');
    }

    const id = `usr_${nanoid(16)}`;
    const passwordHash = await bcrypt.hash(password, 10);
    const createdAt = Date.now();

    const stmt = this.db.prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    stmt.run(id, name.trim(), email.trim().toLowerCase(), passwordHash, createdAt);

    return { id, name: name.trim(), email: email.trim().toLowerCase(), createdAt };
  }

  findByEmail(email: string): UserRow | undefined {
    const stmt = this.db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email.trim().toLowerCase()) as UserRow | undefined;
  }

  findById(id: string): User | undefined {
    const stmt = this.db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
    const row = stmt.get(id) as
      | { id: string; name: string; email: string; created_at: number }
      | undefined;
    if (!row) return undefined;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      createdAt: row.created_at,
    };
  }

  async verifyPassword(email: string, password: string): Promise<User | null> {
    const row = this.findByEmail(email);
    if (!row) return null;
    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      createdAt: row.created_at,
    };
  }

  signToken(user: User): string {
    return jwt.sign({ sub: user.id, name: user.name, email: user.email }, JWT_SECRET, {
      expiresIn: '7d',
    });
  }

  verifyToken(token: string): { sub: string; name: string; email: string } | null {
    try {
      return jwt.verify(token, JWT_SECRET) as { sub: string; name: string; email: string };
    } catch {
      return null;
    }
  }
}
