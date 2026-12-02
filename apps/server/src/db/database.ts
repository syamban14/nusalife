import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_AVATAR_CONFIG,
  DEFAULT_SPAWN,
  applyPassiveDecay,
  clampNeed,
  clampWorldCoord,
  detectZone,
  type AvatarConfig,
  type PlayerNeeds,
  type PlayerTransactionRecord,
  type PublicPlayerInfo,
  type ZoneId
} from '@nusalife/shared';

function parseSqliteUtc(ts: unknown): number {
  if (typeof ts !== 'string' || !ts.trim()) return Date.now();
  const iso = ts.includes('T') ? ts : `${ts.replace(' ', 'T')}Z`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : Date.now();
}

const NEED_LABELS: Record<keyof PlayerNeeds, string> = {
  hunger: 'Lapar',
  thirst: 'Haus',
  energy: 'Energi',
  spiritual: 'Ibadah',
  mood: 'Mood'
};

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

  private readStateRow(userId: number): {
    balance: number;
    needs: PlayerNeeds;
    updatedAtMs: number;
  } | null {
    const row = this.db
      .prepare(
        `SELECT balance, hunger, thirst, energy, spiritual, mood, updated_at
         FROM player_states
         WHERE user_id = ?
         LIMIT 1`
      )
      .get(userId);
    if (!row) return null;
    return {
      balance: Number(row.balance),
      needs: {
        hunger: Number(row.hunger),
        thirst: Number(row.thirst),
        energy: Number(row.energy),
        spiritual: Number(row.spiritual),
        mood: Number(row.mood)
      },
      updatedAtMs: parseSqliteUtc(row.updated_at)
    };
  }

  applyPassiveNeedsDecay(userId: number): { balance: number; needs: PlayerNeeds } | null {
    if (this.isClosed) return null;
    const state = this.readStateRow(userId);
    if (!state) return null;

    const elapsedMs = Date.now() - state.updatedAtMs;
    if (elapsedMs < 15_000) {
      return { balance: state.balance, needs: state.needs };
    }

    const nextNeeds = applyPassiveDecay(state.needs, elapsedMs);
    this.db
      .prepare(
        `UPDATE player_states
         SET hunger = ?, thirst = ?, energy = ?, spiritual = ?, mood = ?, updated_at = datetime('now')
         WHERE user_id = ?`
      )
      .run(
        nextNeeds.hunger,
        nextNeeds.thirst,
        nextNeeds.energy,
        nextNeeds.spiritual,
        nextNeeds.mood,
        userId
      );

    return { balance: state.balance, needs: nextNeeds };
  }

  boostPlayerMood(userId: number, delta: number): { balance: number; needs: PlayerNeeds } | null {
    if (this.isClosed) return null;
    const state = this.readStateRow(userId);
    if (!state) return null;

    const nextMood = clampNeed(state.needs.mood + delta);
    this.db
      .prepare('UPDATE player_states SET mood = ? WHERE user_id = ?')
      .run(nextMood, userId);

    return {
      balance: state.balance,
      needs: { ...state.needs, mood: nextMood }
    };
  }

  executeActivity(input: {
    userId: number;
    cost: number;
    reward: number;
    minNeeds?: Partial<PlayerNeeds>;
    deltas: Partial<PlayerNeeds>;
    txKind: string;
    txNote: string;
  }):
    | { ok: true; balance: number; needs: PlayerNeeds }
    | { ok: false; statusCode: number; error: string } {
    if (this.isClosed) {
      return { ok: false, statusCode: 503, error: 'Server sedang menutup koneksi database.' };
    }

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const state = this.readStateRow(input.userId);
      if (!state) {
        this.db.exec('ROLLBACK;');
        return { ok: false, statusCode: 404, error: 'Profil warga tidak ditemukan.' };
      }

      const elapsedMs = Date.now() - state.updatedAtMs;
      const baseNeeds =
        elapsedMs >= 15_000 ? applyPassiveDecay(state.needs, elapsedMs) : state.needs;

      if (input.cost > 0 && state.balance < input.cost) {
        this.db.exec('ROLLBACK;');
        return {
          ok: false,
          statusCode: 400,
          error: `Saldo tidak cukup (butuh Rp ${input.cost.toLocaleString('id-ID')}).`
        };
      }

      if (input.minNeeds) {
        for (const key of Object.keys(input.minNeeds) as Array<keyof PlayerNeeds>) {
          const minRequired = input.minNeeds[key];
          if (typeof minRequired === 'number' && baseNeeds[key] < minRequired) {
            this.db.exec('ROLLBACK;');
            return {
              ok: false,
              statusCode: 400,
              error: `${NEED_LABELS[key]} terlalu rendah (< ${minRequired}%), penuhi dulu di kota.`
            };
          }
        }
      }

      const nextBalance = Math.max(0, state.balance - input.cost + input.reward);
      const nextNeeds: PlayerNeeds = {
        hunger: clampNeed(baseNeeds.hunger + (input.deltas.hunger ?? 0)),
        thirst: clampNeed(baseNeeds.thirst + (input.deltas.thirst ?? 0)),
        energy: clampNeed(baseNeeds.energy + (input.deltas.energy ?? 0)),
        spiritual: clampNeed(baseNeeds.spiritual + (input.deltas.spiritual ?? 0)),
        mood: clampNeed(baseNeeds.mood + (input.deltas.mood ?? 0))
      };

      this.db
        .prepare(
          `UPDATE player_states
           SET balance = ?, hunger = ?, thirst = ?, energy = ?, spiritual = ?, mood = ?, updated_at = datetime('now')
           WHERE user_id = ?`
        )
        .run(
          nextBalance,
          nextNeeds.hunger,
          nextNeeds.thirst,
          nextNeeds.energy,
          nextNeeds.spiritual,
          nextNeeds.mood,
          input.userId
        );

      const netAmount = input.reward - input.cost;
      if (input.cost > 0 || input.reward > 0) {
        this.db
          .prepare('INSERT INTO transactions (user_id, kind, amount, note) VALUES (?, ?, ?, ?)')
          .run(input.userId, input.txKind, netAmount, input.txNote);
      }

      this.db.exec('COMMIT;');
      return { ok: true, balance: nextBalance, needs: nextNeeds };
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  getRecentTransactions(userId: number, limit = 10): PlayerTransactionRecord[] {
    if (this.isClosed) return [];
    const rows = this.db
      .prepare(
        `SELECT id, kind, amount, note, created_at
         FROM transactions
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(userId, limit);

    return rows.map((r) => ({
      id: Number(r.id),
      kind: String(r.kind),
      amount: Number(r.amount),
      note: String(r.note),
      createdAt: String(r.created_at)
    }));
  }

  updatePlayerAvatar(userId: number, avatar: AvatarConfig): AvatarConfig {
    const normalized: AvatarConfig = { ...DEFAULT_AVATAR_CONFIG, ...avatar };
    if (this.isClosed) return normalized;

    this.db
      .prepare(
        `UPDATE avatars
         SET config_json = ?, updated_at = datetime('now')
         WHERE user_id = ?`
      )
      .run(JSON.stringify(normalized), userId);

    return normalized;
  }

  close(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.db.close();
  }
}
