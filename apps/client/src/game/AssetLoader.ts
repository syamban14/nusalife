import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export type ModelKey =
  | 'masjid'
  | 'kantor'
  | 'warung'
  | 'kos'
  | 'alun_alun_props'
  | 'road_kit'
  | 'parking_kit'
  | 'traffic_kit'
  | 'avatar';

export const MODEL_PATHS: Record<ModelKey, string> = {
  masjid: '/models/masjid_nusantara.glb',
  kantor: '/models/kantor_eco.glb',
  warung: '/models/warung_kafe.glb',
  kos: '/models/kos_hijau.glb',
  alun_alun_props: '/models/alun_alun_props.glb',
  road_kit: '/models/road_kit.glb',
  parking_kit: '/models/parking_and_vehicles.glb',
  traffic_kit: '/models/traffic_and_signs.glb',
  avatar: '/models/avatar_modular.glb'
};

export interface LoadedWorldAssets {
  masjid: THREE.Group;
  kantor: THREE.Group;
  warung: THREE.Group;
  kos: THREE.Group;
  alunAlunProps: THREE.Group;
  roadKit: THREE.Group;
  parkingKit: THREE.Group;
  trafficKit: THREE.Group;
  avatar: THREE.Group;
}

const templateCache = new Map<ModelKey, THREE.Group>();
let cachedWorldAssets: LoadedWorldAssets | null = null;
let preloadPromise: Promise<LoadedWorldAssets> | null = null;

/**
 * Mengambil template avatar hasil preload bila sudah tersedia di memori.
 */
export function getAvatarTemplate(): THREE.Group | null {
  return templateCache.get('avatar') ?? null;
}

/**
 * Memuat seluruh model Draco .glb Distrik 1 secara paralel menggunakan decoder lokal /draco/.
 */
export function preloadAllAssets(): Promise<LoadedWorldAssets> {
  if (cachedWorldAssets) {
    return Promise.resolve(cachedWorldAssets);
  }
  if (preloadPromise) {
    return preloadPromise;
  }

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const loadOne = async (key: ModelKey): Promise<[ModelKey, THREE.Group]> => {
    const gltf = await gltfLoader.loadAsync(MODEL_PATHS[key]);
    templateCache.set(key, gltf.scene);
    return [key, gltf.scene];
  };

  const keys: ModelKey[] = [
    'masjid',
    'kantor',
    'warung',
    'kos',
    'alun_alun_props',
    'road_kit',
    'parking_kit',
    'traffic_kit',
    'avatar'
  ];

  preloadPromise = Promise.all(keys.map(loadOne))
    .then((entries) => {
      const map = new Map<ModelKey, THREE.Group>(entries);
      cachedWorldAssets = {
        masjid: map.get('masjid')!,
        kantor: map.get('kantor')!,
        warung: map.get('warung')!,
        kos: map.get('kos')!,
        alunAlunProps: map.get('alun_alun_props')!,
        roadKit: map.get('road_kit')!,
        parkingKit: map.get('parking_kit')!,
        trafficKit: map.get('traffic_kit')!,
        avatar: map.get('avatar')!
      };
      return cachedWorldAssets;
    })
    .catch((err) => {
      preloadPromise = null;
      throw err;
    })
    .finally(() => {
      dracoLoader.dispose();
    });

  return preloadPromise;
}
