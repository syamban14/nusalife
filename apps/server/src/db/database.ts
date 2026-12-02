import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_AVATAR_CONFIG,
  DEFAULT_SPAWN,
  clampWorldCoord,
  detectZone,
  type AvatarConfig,
  type PublicPlayerInfo,
  type ZoneId
} from '@nusalife/shared';

export interface UserRecord {
  id: number;
  username: string;
  email: string;
  passwordHash: string;
}

export class NusaLifeDatabase {
  private readonly db: DatabaseSync;
  private isClosed = false;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS avatars (
        user_id INTEGER PRIMARY KEY,
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS player_states (
        user_id INTEGER PRIMARY KEY,
        x REAL NOT NULL,
        y REAL NOT NULL,
        z REAL NOT NULL,
        yaw REAL NOT NULL,
        zone TEXT NOT NULL,
        balance INTEGER NOT NULL DEFAULT 50000,
        hunger INTEGER NOT NULL DEFAULT 90,
        thirst INTEGER NOT NULL DEFAULT 90,
        energy INTEGER NOT NULL DEFAULT 95,
        spiritual INTEGER NOT NULL DEFAULT 85,
        mood INTEGER NOT NULL DEFAULT 90,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS inventories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        item_code TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        kind TEXT NOT NULL,
        amount INTEGER NOT NULL,
        note TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
  }

  createUserWithDefaults(input: {
    username: string;
    email: string;
    passwordHash: string;
    avatar?: Partial<AvatarConfig>;
  }): PublicPlayerInfo {
    const avatar: AvatarConfig = {
      ...DEFAULT_AVATAR_CONFIG,
      ...(input.avatar ?? {})
    };
    const spawnZone = detectZone(DEFAULT_SPAWN.x, DEFAULT_SPAWN.z);

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const insertUser = this.db.prepare(
        'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)'
      );
      const result = insertUser.run(input.username, input.email, input.passwordHash);
      const userId = Number(result.lastInsertRowid);

      this.db
        .prepare('INSERT INTO avatars (user_id, config_json) VALUES (?, ?)')
        .run(userId, JSON.stringify(avatar));

      this.db
        .prepare(
          `INSERT INTO player_states
           (user_id, x, y, z, yaw, zone, balance, hunger, thirst, energy, spiritual, mood)
           VALUES (?, ?, ?, ?, ?, ?, 50000, 90, 90, 95, 85, 90)`
        )
        .run(
          userId,
          DEFAULT_SPAWN.x,
          DEFAULT_SPAWN.y,
          DEFAULT_SPAWN.z,
          DEFAULT_SPAWN.yaw,
          spawnZone
        );

      this.db
        .prepare(
          'INSERT INTO transactions (user_id, kind, amount, note) VALUES (?, ?, ?, ?)'
        )
        .run(userId, 'starter_grant', 50000, 'Modal awal warga baru NusaLife');

      this.db.exec('COMMIT;');
      const profile = this.getPlayerProfileById(userId);
      if (!profile) {
        throw new Error('Gagal membaca profil warga setelah registrasi');
      }
      return profile;
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  findUserByEmailOrUsername(identifier: string): UserRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, username, email, password_hash
         FROM users
         WHERE username = ? OR email = ?
         LIMIT 1`
      )
      .get(identifier, identifier);

    if (!row) return null;
    return {
      id: Number(row.id),
      username: String(row.username),
      email: String(row.email),
      passwordHash: String(row.password_hash)
    };
  }

  getPlayerProfileById(userId: number): PublicPlayerInfo | null {
    const row = this.db
      .prepare(
        `SELECT u.id, u.username, a.config_json,
                s.x, s.y, s.z, s.yaw, s.zone, s.balance,
                s.hunger, s.thirst, s.energy, s.spiritual, s.mood
         FROM users u
         JOIN avatars a ON a.user_id = u.id
         JOIN player_states s ON s.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`
      )
      .get(userId);

    if (!row) return null;

    let avatar: AvatarConfig = DEFAULT_AVATAR_CONFIG;
    try {
      avatar = { ...DEFAULT_AVATAR_CONFIG, ...(JSON.parse(String(row.config_json)) as Partial<AvatarConfig>) };
    } catch {
      avatar = DEFAULT_AVATAR_CONFIG;
    }

    return {
      id: Number(row.id),
      username: String(row.username),
      avatar,
      state: {
        x: Number(row.x),
        y: Number(row.y),
        z: Number(row.z),
        yaw: Number(row.yaw),
        zone: String(row.zone) as ZoneId,
        balance: Number(row.balance),
        needs: {
          hunger: Number(row.hunger),
          thirst: Number(row.thirst),
          energy: Number(row.energy),
          spiritual: Number(row.spiritual),
          mood: Number(row.mood)
        }
      }
    };
  }

  updatePlayerPosition(userId: number, x: number, y: number, z: number, yaw: number): ZoneId {
    const safeX = clampWorldCoord(x);
    const safeZ = clampWorldCoord(z);
    const safeY = Math.max(0, Math.min(20, y));
    const zone = detectZone(safeX, safeZ);

    if (this.isClosed) return zone;

    this.db
      .prepare(
        `UPDATE player_states
         SET x = ?, y = ?, z = ?, yaw = ?, zone = ?, updated_at = datetime('now')
         WHERE user_id = ?`
      )
      .run(safeX, safeY, safeZ, yaw, zone, userId);

    return zone;
  }

  close(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.db.close();
  }
}
