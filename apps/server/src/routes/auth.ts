import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ServerConfig } from '../config.js';
import type { NusaLifeDatabase } from '../db/database.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(20, 'Username maksimal 20 karakter')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username hanya boleh huruf, angka, dan underscore'),
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  avatar: z
    .object({
      skinColor: hexColorSchema.optional(),
      headwear: z.enum(['hair', 'hijab', 'peci']).optional(),
      hairColor: hexColorSchema.optional(),
      shirtColor: hexColorSchema.optional(),
      pantsColor: hexColorSchema.optional(),
      shoeColor: hexColorSchema.optional()
    })
    .optional()
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username atau email wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi')
});

const positionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  yaw: z.number().finite()
});

async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({ error: 'Sesi tidak valid atau telah berakhir' });
  }
}

export function registerAuthRoutes(
  app: FastifyInstance,
  db: NusaLifeDatabase,
  config: ServerConfig
): void {
  app.post('/api/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Data registrasi tidak valid'
      });
    }

    const { username, email, password, avatar } = parsed.data;
    if (db.findUserByEmailOrUsername(username) || db.findUserByEmailOrUsername(email)) {
      return reply.code(409).send({ error: 'Username atau email sudah terdaftar' });
    }

    const player = db.createUserWithDefaults({
      username,
      email,
      passwordHash: hashPassword(password),
      avatar
    });

    const token = app.jwt.sign({ sub: player.id, username: player.username });
    return reply.code(201).send({
      token,
      player,
      serverTimeMs: Date.now(),
      worldEpochMs: config.worldEpochMs
    });
  });

  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Data login tidak valid'
      });
    }

    const identifier = parsed.data.identifier.includes('@')
      ? parsed.data.identifier.toLowerCase()
      : parsed.data.identifier;
    const user = db.findUserByEmailOrUsername(identifier);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return reply.code(401).send({ error: 'Username/email atau password salah' });
    }

    const player = db.getPlayerProfileById(user.id);
    if (!player) {
      return reply.code(404).send({ error: 'Profil warga tidak ditemukan' });
    }

    const token = app.jwt.sign({ sub: player.id, username: player.username });
    return reply.code(200).send({
      token,
      player,
      serverTimeMs: Date.now(),
      worldEpochMs: config.worldEpochMs
    });
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (request, reply) => {
    const userId = Number(request.user.sub);
    db.applyPassiveNeedsDecay(userId);
    const player = db.getPlayerProfileById(userId);
    if (!player) {
      return reply.code(404).send({ error: 'Profil warga tidak ditemukan' });
    }
    return reply.code(200).send({
      player,
      serverTimeMs: Date.now(),
      worldEpochMs: config.worldEpochMs
    });
  });

  app.put('/api/player/position', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = positionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Koordinat posisi tidak valid' });
    }
    const userId = Number(request.user.sub);
    const zone = db.updatePlayerPosition(
      userId,
      parsed.data.x,
      parsed.data.y,
      parsed.data.z,
      parsed.data.yaw
    );
    return reply.code(200).send({ ok: true, zone });
  });
}
