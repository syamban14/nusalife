import type { FastifyInstance } from 'fastify';
import { computeGameTime } from '@nusalife/shared';
import type { ServerConfig } from '../config.js';

export function registerHealthRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/health', async () => {
    const serverTimeMs = Date.now();
    return {
      status: 'ok',
      service: 'nusalife-server',
      serverTimeMs,
      worldEpochMs: config.worldEpochMs,
      gameTime: computeGameTime(config.worldEpochMs, serverTimeMs)
    };
  });
}
