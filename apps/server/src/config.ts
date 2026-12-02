import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');

export interface ServerConfig {
  port: number;
  host: string;
  jwtSecret: string;
  dbPath: string;
  worldEpochMs: number;
  clientDistPath: string;
}

export function loadConfig(): ServerConfig {
  const defaultDbPath = path.join(serverRoot, 'data', 'nusalife.db');
  const defaultClientDistPath = path.resolve(serverRoot, '..', 'client', 'dist');
  const parsedPort = Number(process.env.PORT ?? 3001);
  const parsedEpoch = Number(process.env.WORLD_EPOCH_MS ?? Date.UTC(2026, 0, 1, 0, 0, 0));

  return {
    port: Number.isFinite(parsedPort) ? parsedPort : 3001,
    host: process.env.HOST ?? '0.0.0.0',
    jwtSecret: process.env.JWT_SECRET ?? 'nusalife-dev-secret-change-in-production',
    dbPath: process.env.DB_PATH ?? defaultDbPath,
    worldEpochMs: Number.isFinite(parsedEpoch) ? parsedEpoch : Date.UTC(2026, 0, 1, 0, 0, 0),
    clientDistPath: process.env.CLIENT_DIST_PATH ?? defaultClientDistPath
  };
}
