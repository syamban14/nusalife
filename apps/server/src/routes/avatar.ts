import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { NusaLifeDatabase } from '../db/database.js';
import type { WorldSocketHub } from '../ws/worldSocket.js';

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Format warna harus #RRGGBB');

const avatarSchema = z.object({
  skinColor: hexColorSchema,
  headwear: z.enum(['hair', 'hijab', 'peci']),
  hairColor: hexColorSchema,
  shirtColor: hexColorSchema,
  pantsColor: hexColorSchema,
  shoeColor: hexColorSchema
});

async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({ error: 'Sesi tidak valid atau telah berakhir' });
  }
}

export function registerAvatarRoutes(
  app: FastifyInstance,
  db: NusaLifeDatabase,
  hub: WorldSocketHub
): void {
  app.put('/api/player/avatar', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = avatarSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Konfigurasi avatar tidak valid'
      });
    }

    const userId = Number(request.user.sub);
    const saved = db.updatePlayerAvatar(userId, parsed.data);
    hub.broadcastAvatarUpdate(userId, saved);

    return reply.code(200).send({ ok: true, avatar: saved });
  });
}
