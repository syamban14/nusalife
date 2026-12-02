import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  computeGameTime,
  detectZone,
  getActivityById,
  getZoneLabel,
  isPrayerPhaseActive,
  type ActivityPerformResponse,
  type PlayerNeeds
} from '@nusalife/shared';
import type { ServerConfig } from '../config.js';
import type { NusaLifeDatabase } from '../db/database.js';
import type { WorldSocketHub } from '../ws/worldSocket.js';

const performSchema = z.object({
  activityId: z.string().min(1),
  x: z.number().finite(),
  z: z.number().finite()
});

async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({ error: 'Sesi tidak valid atau telah berakhir' });
  }
}

export function registerActivityRoutes(
  app: FastifyInstance,
  db: NusaLifeDatabase,
  config: ServerConfig,
  hub: WorldSocketHub
): void {
  const cooldowns = new Map<string, number>();

  app.post('/api/activities/perform', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = performSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Permintaan aktivitas tidak valid.' });
    }

    const activity = getActivityById(parsed.data.activityId);
    if (!activity) {
      return reply.code(404).send({ error: 'Aktivitas tidak ditemukan.' });
    }

    const currentZone = detectZone(parsed.data.x, parsed.data.z);
    if (currentZone !== activity.zone) {
      return reply.code(400).send({
        error: `Kamu harus berada di zona ${getZoneLabel(activity.zone)} terlebih dahulu.`
      });
    }

    const userId = Number(request.user.sub);
    const nowMs = Date.now();
    const cdKey = `${userId}:${activity.id}`;
    const readyAtMs = cooldowns.get(cdKey) ?? 0;
    if (nowMs < readyAtMs) {
      const waitSec = Math.ceil((readyAtMs - nowMs) / 1000);
      return reply.code(429).send({
        error: `Tunggu ${waitSec} detik lagi sebelum mengulangi aktivitas ini.`,
        cooldownUntilMs: readyAtMs
      });
    }

    let bonusApplied = false;
    const combinedDeltas: Partial<PlayerNeeds> = { ...activity.effects };

    if (activity.id === 'pray-wajib' && activity.prayerBonusEffects) {
      const gameTime = computeGameTime(config.worldEpochMs, nowMs);
      if (isPrayerPhaseActive(gameTime.phase)) {
        bonusApplied = true;
        for (const key of Object.keys(activity.prayerBonusEffects) as Array<keyof PlayerNeeds>) {
          const bonusVal = activity.prayerBonusEffects[key] ?? 0;
          combinedDeltas[key] = (combinedDeltas[key] ?? 0) + bonusVal;
        }
      }
    }

    const result = db.executeActivity({
      userId,
      cost: activity.cost,
      reward: activity.reward,
      minNeeds: activity.minNeeds,
      deltas: combinedDeltas,
      txKind: activity.id,
      txNote: activity.title
    });

    if (!result.ok) {
      return reply.code(result.statusCode).send({ error: result.error });
    }

    const nextCooldownUntilMs = nowMs + activity.cooldownMs;
    cooldowns.set(cdKey, nextCooldownUntilMs);

    hub.broadcastAction(userId, activity.bubbleText);
    hub.pushPlayerState(userId, result.balance, result.needs);

    const summary =
      activity.reward > 0
        ? `+Rp ${activity.reward.toLocaleString('id-ID')} • ${activity.title} selesai!`
        : activity.cost > 0
          ? `-Rp ${activity.cost.toLocaleString('id-ID')} • ${activity.title} selesai!`
          : bonusApplied
            ? `${activity.title} selesai (Bonus Waktu Sholat)!`
            : `${activity.title} selesai!`;

    const response: ActivityPerformResponse = {
      ok: true,
      activityId: activity.id,
      message: summary,
      bonusApplied,
      balance: result.balance,
      needs: result.needs,
      cooldownUntilMs: nextCooldownUntilMs
    };
    return reply.code(200).send(response);
  });

  app.get('/api/player/transactions', { preHandler: requireAuth }, async (request, reply) => {
    const userId = Number(request.user.sub);
    const latest = db.applyPassiveNeedsDecay(userId);
    if (!latest) {
      return reply.code(404).send({ error: 'Profil warga tidak ditemukan.' });
    }
    const transactions = db.getRecentTransactions(userId, 10);
    return reply.code(200).send({
      balance: latest.balance,
      needs: latest.needs,
      transactions
    });
  });
}
