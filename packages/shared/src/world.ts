export const WORLD_HALF_SIZE = 56;

export type ZoneId = 'alun-alun' | 'masjid' | 'kantor' | 'warung' | 'kos' | 'jalan';

export interface ZoneDefinition {
  id: Exclude<ZoneId, 'jalan'>;
  name: string;
  description: string;
  center: { x: number; z: number };
  size: { width: number; depth: number; height: number };
  accentColor: string;
  hasBuildingCollider: boolean;
  interactRadius: number;
}

export const DISTRICT_1_ZONES: ReadonlyArray<ZoneDefinition> = [
  {
    id: 'alun-alun',
    name: 'Alun-Alun Eco Nusantara',
    description: 'Ruang berkumpul warga, taman hijau, dan plaza solar-eco.',
    center: { x: 0, z: 0 },
    size: { width: 22, depth: 22, height: 0.2 },
    accentColor: '#2ea066',
    hasBuildingCollider: false,
    interactRadius: 12
  },
  {
    id: 'masjid',
    name: 'Masjid Modern Nusantara',
    description: 'Pusat ibadah 5 waktu, wudhu, dan kajian komunitas.',
    center: { x: 0, z: -30 },
    size: { width: 16, depth: 14, height: 8 },
    accentColor: '#0f9d78',
    hasBuildingCollider: true,
    interactRadius: 12
  },
  {
    id: 'kantor',
    name: 'Kantor & Coworking Eco',
    description: 'Pusat kerja warga untuk memperoleh penghasilan harian.',
    center: { x: 30, z: 0 },
    size: { width: 14, depth: 18, height: 12 },
    accentColor: '#2563eb',
    hasBuildingCollider: true,
    interactRadius: 12
  },
  {
    id: 'warung',
    name: 'Foodcourt Nusantara',
    description: 'Foodcourt terbuka untuk membeli makan, minum, dan bersantai bersama warga.',
    center: { x: -31, z: 0 },
    size: { width: 13.5, depth: 16, height: 6 },
    accentColor: '#d97706',
    hasBuildingCollider: false,
    interactRadius: 11
  },
  {
    id: 'kos',
    name: 'Kos & Apartemen Hijau',
    description: 'Hunian istirahat/tidur untuk memulihkan energi warga.',
    center: { x: 0, z: 30 },
    size: { width: 18, depth: 12, height: 10 },
    accentColor: '#7c3aed',
    hasBuildingCollider: true,
    interactRadius: 12
  }
];

export const DEFAULT_SPAWN = {
  x: 0,
  y: 0,
  z: 8,
  yaw: Math.PI
};

export function clampWorldCoord(value: number): number {
  const limit = WORLD_HALF_SIZE - 1.5;
  return Math.max(-limit, Math.min(limit, value));
}

export function detectZone(x: number, z: number): ZoneId {
  for (const zone of DISTRICT_1_ZONES) {
    const dx = Math.abs(x - zone.center.x);
    const dz = Math.abs(z - zone.center.z);
    const pad = zone.id === 'alun-alun' ? 0 : zone.id === 'warung' ? 3.5 : 5;
    const halfW = zone.size.width / 2 + pad;
    const halfD = zone.size.depth / 2 + pad;
    if (dx <= halfW && dz <= halfD) {
      return zone.id;
    }
  }
  return 'jalan';
}

export function getZoneLabel(zoneId: ZoneId): string {
  const found = DISTRICT_1_ZONES.find((z) => z.id === zoneId);
  return found ? found.name : 'Jalan Distrik 1';
}
