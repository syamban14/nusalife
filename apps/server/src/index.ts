import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import fastifyStatic from '@fastify/static';
import websocket from '@fastify/websocket';
import { fileURLToPath } from 'node:url';
import { loadConfig, type ServerConfig } from './config.js';
import { NusaLifeDatabase } from './db/database.js';
import { registerActivityRoutes } from './routes/activities.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerAvatarRoutes } from './routes/avatar.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerWorldSocket } from './ws/worldSocket.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: number; username: string };
    user: { sub: number; username: string };
  }
}

export interface ServerBundle {
  app: FastifyInstance;
  db: NusaLifeDatabase;
  config: ServerConfig;
}

export async function buildServer(overrides?: Partial<ServerConfig>): Promise<ServerBundle> {
  const config: ServerConfig = {
    ...loadConfig(),
    ...overrides
  };

  const app = Fastify({ logger: false });
  const db = new NusaLifeDatabase(config.dbPath);

  await app.register(cors, {
    origin: true,
    credentials: true
  });

  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: '7d' }
  });

  await app.register(websocket);

  registerHealthRoutes(app, config);
  registerAuthRoutes(app, db, config);
  const hub = registerWorldSocket(app, db, config);
  registerActivityRoutes(app, db, config, hub);
  registerAvatarRoutes(app, db, hub);

  if (fs.existsSync(config.clientDistPath)) {
    await app.register(fastifyStatic, {
      root: config.clientDistPath,
      prefix: '/',
      wildcard: false
    });

    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/') || request.url.startsWith('/ws')) {
        return reply.code(404).send({ error: 'Not Found' });
      }
      if (request.method === 'GET') {
        return reply.sendFile('index.html');
      }
      return reply.code(404).send({ error: 'Not Found' });
    });
  }

  app.addHook('onClose', async () => {
    db.close();
  });

  return { app, db, config };
}

const isEntryPoint =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  const { app, config } = await buildServer();
  try {
    await app.listen({ port: config.port, host: config.host });
    console.log(`[nusalife-server] listening on http://${config.host}:${config.port}`);
  } catch (err) {
    console.error('[nusalife-server] failed to start:', err);
    process.exit(1);
  }
}
