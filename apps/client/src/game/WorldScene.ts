import * as THREE from 'three';
import {
  DISTRICT_1_ZONES,
  WORLD_HALF_SIZE,
  type GameTimeSnapshot,
  type ZoneDefinition
} from '@nusalife/shared';
import type { LoadedWorldAssets } from './AssetLoader';

export interface BuildingCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface TrafficSignalMats {
  red: THREE.MeshStandardMaterial | null;
  yellow: THREE.MeshStandardMaterial | null;
  green: THREE.MeshStandardMaterial | null;
}

// Koordinat pepohonan Distrik 1 dalam Three.js (z = -y_blender)
const TREE_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [-8.4, -8.4],
  [8.4, 8.4],
  [-9.4, -26.0],
  [9.4, -26.0],
  [-9.4, 26.0],
  [9.4, 26.0],
  [-26.0, -9.4],
  [-26.0, 9.4],
  [26.0, -9.4],
  [26.0, 9.4],
  [-41.5, 21.5],
  [-41.5, 30.0],
  [-41.5, 38.5],
  [-30.0, 41.5],
  [-22.5, 41.5],
  [-24.0, -24.0],
  [-36.0, -24.0],
  [-24.0, -36.0],
  [-36.0, -36.0],
  [24.0, 24.0],
  [36.0, 24.0],
  [24.0, 36.0],
  [36.0, 36.0]
];

const LAMP_PLACEMENTS: ReadonlyArray<readonly [number, number, number]> = [
  [-10.2, -20.8, 0],
  [10.2, -20.8, 0],
  [-10.2, 20.8, Math.PI],
  [10.2, 20.8, Math.PI],
  [-20.8, 10.2, Math.PI / 2],
  [-20.8, -10.2, Math.PI / 2],
  [20.8, 10.2, -Math.PI / 2],
  [20.8, -10.2, -Math.PI / 2],
  [-18.4, -26.0, Math.PI / 2],
  [18.4, -26.0, -Math.PI / 2],
  [-18.4, 22.0, Math.PI / 2],
  [18.4, 22.0, -Math.PI / 2],
  [-26.0, -18.4, 0],
  [26.0, -18.4, 0],
  [-26.0, 18.4, Math.PI],
  [26.0, 18.4, Math.PI]
];

export class WorldScene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly skyColor = new THREE.Color('#87ceeb');
  private readonly lampHeadMat: THREE.MeshStandardMaterial;
  private readonly windowGlowMat: THREE.MeshStandardMaterial;
  private readonly colliders: BuildingCollider[] = [];
  private readonly greyboxGroup = new THREE.Group();
  private assetsGroup: THREE.Group | null = null;
  private readonly glowMaterials = new Set<THREE.MeshStandardMaterial>();
  private readonly nightPointLights: THREE.PointLight[] = [];
  private readonly signTextures: THREE.CanvasTexture[] = [];
  private readonly signMaterials: THREE.MeshBasicMaterial[] = [];
  private signalGroupA: TrafficSignalMats = { red: null, yellow: null, green: null };
  private signalGroupB: TrafficSignalMats = { red: null, yellow: null, green: null };
  private lastTrafficBucket = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      240
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene.background = this.skyColor;
    this.scene.fog = new THREE.Fog('#87ceeb', 55, 165);

    this.hemiLight = new THREE.HemisphereLight('#dff6ff', '#486152', 0.75);
    this.scene.add(this.hemiLight);

    // 6 titik cahaya hangat ringan untuk malam (tanpa shadow map ekstra)
    const pointConfigs: ReadonlyArray<readonly [string, number, number, number, number]> = [
      ['#fde68a', 32, 0, 5.2, 0],
      ['#ffdfa0', 26, -14, 5.4, -14],
      ['#ffdfa0', 26, 14, 5.4, -14],
      ['#ffdfa0', 26, -14, 5.4, 14],
      ['#ffdfa0', 26, 14, 5.4, 14],
      ['#ffe4a8', 24, -30.5, 3.6, 0]
    ];
    for (const [hex, dist, px, py, pz] of pointConfigs) {
      const pl = new THREE.PointLight(hex, 0, dist, 1.5);
      pl.position.set(px, py, pz);
      pl.castShadow = false;
      this.scene.add(pl);
      this.nightPointLights.push(pl);
    }

    this.sunLight = new THREE.DirectionalLight('#fff5db', 1.4);
    this.sunLight.position.set(28, 42, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.lampHeadMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.15,
      roughness: 0.3
    });

    this.windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      emissive: '#fde68a',
      emissiveIntensity: 0.1,
      roughness: 0.2,
      metalness: 0.3
    });

    this.scene.add(this.greyboxGroup);
    this.buildGroundAndRoads();
    this.buildDistrictLandmarks();
    this.buildInstancedEcoProps();

    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private buildGroundAndRoads(): void {
    const groundSize = WORLD_HALF_SIZE * 2;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(groundSize, groundSize),
      new THREE.MeshStandardMaterial({ color: '#4d7c59', roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(groundSize, 56, '#3b5f45', '#3f6749');
    grid.position.y = 0.01;
    (grid.material as THREE.Material).opacity = 0.25;
    (grid.material as THREE.Material).transparent = true;
    this.scene.add(grid);

    const roadMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9 });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });

    const ringN = new THREE.Mesh(new THREE.BoxGeometry(36, 0.04, 8), roadMat);
    ringN.position.set(0, 0.02, -14);
    const ringS = new THREE.Mesh(new THREE.BoxGeometry(36, 0.04, 8), roadMat);
    ringS.position.set(0, 0.02, 14);
    const ringW = new THREE.Mesh(new THREE.BoxGeometry(8, 0.04, 36), roadMat);
    ringW.position.set(-14, 0.021, 0);
    const ringE = new THREE.Mesh(new THREE.BoxGeometry(8, 0.04, 36), roadMat);
    ringE.position.set(14, 0.021, 0);

    const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(20, 0.06, 20), sidewalkMat);
    plazaPad.position.set(0, 0.03, 0);

    this.greyboxGroup.add(ringN, ringS, ringW, ringE, plazaPad);
  }

  private buildDistrictLandmarks(): void {
    const markerSpots: Record<string, [number, number]> = {
      masjid: [0, -21.2],
      kantor: [21.5, 0],
      warung: [-26.2, 0],
      kos: [0, 21.8],
      'alun-alun': [0, 7.5]
    };

    for (const zone of DISTRICT_1_ZONES) {
      this.buildZoneStructure(zone);
      if (zone.hasBuildingCollider) {
        this.colliders.push({
          id: zone.id,
          minX: zone.center.x - zone.size.width / 2,
          maxX: zone.center.x + zone.size.width / 2,
          minZ: zone.center.z - zone.size.depth / 2,
          maxZ: zone.center.z + zone.size.depth / 2
        });
      }

      const spot = markerSpots[zone.id];
      if (spot) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 1.55, 24),
          new THREE.MeshBasicMaterial({
            color: zone.accentColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(spot[0], 0.21, spot[1]);
        this.scene.add(ring);
      }
    }

    // Collider booth belakang Foodcourt agar area makan depan terbuka bebas dimasuki pemain
    this.colliders.push({
      id: 'foodcourt-stalls',
      minX: -37.8,
      maxX: -33.6,
      minZ: -7.8,
      maxZ: 7.8
    });

    // Collider pos gate parkir SW
    this.colliders.push({
      id: 'parking-gate',
      minX: -22.5,
      maxX: -20.7,
      minZ: 29.2,
      maxZ: 30.8
    });
  }

  private buildZoneStructure(zone: ZoneDefinition): void {
    const group = new THREE.Group();
    group.position.set(zone.center.x, 0, zone.center.z);

    if (zone.id === 'alun-alun') {
      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(20, 0.12, 20),
        new THREE.MeshStandardMaterial({ color: '#2ea066', roughness: 0.9 })
      );
      grass.position.y = 0.06;
      group.add(grass);
    } else {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, zone.size.height, zone.size.depth),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 })
      );
      body.position.y = zone.size.height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
    }

    this.greyboxGroup.add(group);
  }

  private buildInstancedEcoProps(): void {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.0, 6);
    trunkGeo.translate(0, 1.0, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_POSITIONS.length);

    const canopyGeo = new THREE.ConeGeometry(1.65, 3.3, 7);
    canopyGeo.translate(0, 3.2, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.85 });
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, TREE_POSITIONS.length);

    const dummy = new THREE.Object3D();
    TREE_POSITIONS.forEach(([x, z], idx) => {
      const scale = 0.85 + ((idx * 17) % 35) / 100;
      dummy.position.set(x, 0, z);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);
      canopies.setMatrixAt(idx, dummy.matrix);
    });
    this.greyboxGroup.add(trunks, canopies);
  }

  private disposeGroupResources(group: THREE.Group): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();

    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !geos.has(obj.geometry)) {
          obj.geometry.dispose();
          geos.add(obj.geometry);
        }
        const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of matList) {
          if (mat && !mats.has(mat)) {
            mat.dispose();
            mats.add(mat);
          }
        }
      }
    });
  }

  private prepareNode(
    obj: THREE.Object3D,
    castShadow: boolean,
    receiveShadow: boolean
  ): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;
        const matList = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of matList) {
          if (
            mat instanceof THREE.MeshStandardMaterial &&
            mat.name.startsWith('MAT_NusaLife_Glow')
          ) {
            this.glowMaterials.add(mat);
          }
        }
      }
    });
  }

  private createSignalMaterialsFromTemplate(template: THREE.Object3D): TrafficSignalMats {
    const result: TrafficSignalMats = { red: null, yellow: null, green: null };
    template.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        if (m.name.startsWith('MAT_Traffic_Red') && !result.red) {
          result.red = m.clone();
          result.red.emissive.set('#ef4444');
        } else if (m.name.startsWith('MAT_Traffic_Yellow') && !result.yellow) {
          result.yellow = m.clone();
          result.yellow.emissive.set('#f59e0b');
        } else if (m.name.startsWith('MAT_Traffic_Green') && !result.green) {
          result.green = m.clone();
          result.green.emissive.set('#22c55e');
        }
      }
    });
    return result;
  }

  private applySignalMaterials(obj: THREE.Object3D, mats: TrafficSignalMats): void {
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const swap = (m: THREE.Material): THREE.Material => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        if (m.name.startsWith('MAT_Traffic_Red') && mats.red) return mats.red;
        if (m.name.startsWith('MAT_Traffic_Yellow') && mats.yellow) return mats.yellow;
        if (m.name.startsWith('MAT_Traffic_Green') && mats.green) return mats.green;
        return m;
      };
      if (Array.isArray(child.material)) {
        child.material = child.material.map(swap);
      } else if (child.material) {
        child.material = swap(child.material);
      }
    });
  }

  private createSignLabelMesh(text: string): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f764a';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, 248, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 33, 232);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.signTextures.push(tex);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    this.signMaterials.push(mat);
    return new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.28), mat);
  }

  applyLoadedAssets(assets: LoadedWorldAssets): void {
    if (this.greyboxGroup.parent) {
      this.scene.remove(this.greyboxGroup);
      this.disposeGroupResources(this.greyboxGroup);
      this.greyboxGroup.clear();
    }

    if (this.assetsGroup) {
      this.scene.remove(this.assetsGroup);
      this.assetsGroup.clear();
    }
    for (const t of this.signTextures) t.dispose();
    this.signTextures.length = 0;
    for (const m of this.signMaterials) m.dispose();
    this.signMaterials.length = 0;

    this.glowMaterials.clear();
    const root = new THREE.Group();

    // 1. 4 Bangunan Hero Distrik 1 (Foodcourt terbuka menggantikan Warung)
    const buildingPlacements: Array<[THREE.Group, number, number, number]> = [
      [assets.masjid, 0, -30, 0],
      [assets.kos, 0, 30, Math.PI],
      [assets.warung, -31, 0, Math.PI / 2],
      [assets.kantor, 30, 0, -Math.PI / 2]
    ];
    for (const [template, x, z, rotY] of buildingPlacements) {
      const node = template.clone(true);
      node.position.set(x, 0, z);
      node.rotation.set(0, rotY, 0);
      this.prepareNode(node, true, true);
      root.add(node);
    }

    // 2. Ring Road Mengelilingi Alun-Alun + 8 Boulevard Terusan
    const plazaTileTpl = assets.roadKit.getObjectByName('Plaza_Paving_Tile');
    const roadCrosswalkTpl = assets.roadKit.getObjectByName('Road_Crosswalk');
    const roadStraightTpl = assets.roadKit.getObjectByName('Road_Straight');
    const roadIntersectTpl = assets.roadKit.getObjectByName('Road_Intersection');
    const sidewalkTileTpl = assets.roadKit.getObjectByName('Sidewalk_Eco_Tile');

    const placeRoadPiece = (
      tpl: THREE.Object3D | undefined,
      x: number,
      z: number,
      rotY: number,
      scaleX = 1,
      scaleZ = 1
    ): void => {
      if (!tpl) return;
      const clone = tpl.clone(true);
      clone.position.set(x, 0, z);
      clone.rotation.set(0, rotY, 0);
      clone.scale.set(scaleX, 1, scaleZ);
      this.prepareNode(clone, false, true);
      root.add(clone);
    };

    // Plaza Alun-Alun 5x5 ([-10..10] x [-10..10])
    const plazaGrid = [-8, -4, 0, 4, 8];
    for (const gx of plazaGrid) {
      for (const gz of plazaGrid) {
        placeRoadPiece(plazaTileTpl, gx, gz, 0);
      }
    }

    // 4 Persimpangan Sudut Ring Road
    for (const ix of [-14, 14]) {
      for (const iz of [-14, 14]) {
        placeRoadPiece(roadIntersectTpl, ix, iz, 0);
      }
    }

    // Sisi Ring Road Utara & Selatan (z = ±14, orientasi Timur-Barat)
    for (const rz of [-14, 14]) {
      placeRoadPiece(roadCrosswalkTpl, 0, rz, Math.PI / 2);
      for (const rx of [-8, -4, 4, 8]) {
        placeRoadPiece(roadStraightTpl, rx, rz, Math.PI / 2);
      }
    }

    // Sisi Ring Road Barat & Timur (x = ±14, orientasi Utara-Selatan)
    for (const rx of [-14, 14]) {
      placeRoadPiece(roadCrosswalkTpl, rx, 0, 0);
      for (const rz of [-8, -4, 4, 8]) {
        placeRoadPiece(roadStraightTpl, rx, rz, 0);
      }
    }

    // 8 Boulevard Terusan (Zero Jalan Menembus Bangunan)
    const extCoords = [-48, -44, -40, -36, -32, -28, -24, -20, 20, 24, 28, 32, 36, 40, 44, 48];
    for (const rx of [-14, 14]) {
      for (const ez of extCoords) {
        const isCw = ez === -28 || ez === 22;
        placeRoadPiece(isCw ? roadCrosswalkTpl : roadStraightTpl, rx, ez, 0);
      }
    }
    for (const rz of [-14, 14]) {
      for (const ex of extCoords) {
        const isCw = Math.abs(ex) === 28;
        placeRoadPiece(isCw ? roadCrosswalkTpl : roadStraightTpl, ex, rz, Math.PI / 2);
      }
    }

    // 3. Parkir Pinggir Jalan (Road_Parking_Bay) + Trotoar Akses Tanpa Overlap
    const parkingLotTpl = assets.parkingKit.getObjectByName('Parking_Lot_Eco');
    const parkingBayTpl = assets.parkingKit.getObjectByName('Road_Parking_Bay');
    const carMintTpl = assets.parkingKit.getObjectByName('Car_Eco_Mint');
    const carAmberTpl = assets.parkingKit.getObjectByName('Car_Eco_Amber');
    const carSkyTpl = assets.parkingKit.getObjectByName('Car_Eco_Sky');
    const scooterTpl = assets.parkingKit.getObjectByName('Scooter_Eco');

    const bayPlacements: ReadonlyArray<readonly [number, number, number]> = [
      [-19.25, 6.0, Math.PI],
      [-19.25, -6.0, Math.PI],
      [19.25, 6.0, 0],
      [19.25, -6.0, 0],
      [-6.0, -19.25, Math.PI / 2],
      [6.0, -19.25, Math.PI / 2],
      [-6.0, 19.25, -Math.PI / 2],
      [6.0, 19.25, -Math.PI / 2],
      [19.25, -22.0, 0],
      [19.25, -34.0, 0]
    ];
    for (const [bx, bz, brot] of bayPlacements) {
      if (!parkingBayTpl) continue;
      const bay = parkingBayTpl.clone(true);
      bay.position.set(bx, 0, bz);
      bay.rotation.set(0, brot, 0);
      this.prepareNode(bay, true, true);
      root.add(bay);
    }

    // Pelataran tengah sejajar crosswalk + pelataran sayap di belakang bay parkir
    placeRoadPiece(sidewalkTileTpl, 0, -20.5, Math.PI / 2, 1.25, 1);
    for (const ox of [-8, -4, 4, 8]) {
      placeRoadPiece(sidewalkTileTpl, ox, -21.75, Math.PI / 2, 0.625, 1);
    }
    placeRoadPiece(sidewalkTileTpl, 0, 21.0, -Math.PI / 2, 1.5, 1);
    for (const ox of [-8, -4, 4, 8]) {
      placeRoadPiece(sidewalkTileTpl, ox, 22.25, -Math.PI / 2, 0.875, 1);
    }
    placeRoadPiece(sidewalkTileTpl, -21.0, 0, Math.PI, 1.5, 1);
    for (const oz of [-8, -4, 4, 8]) {
      placeRoadPiece(sidewalkTileTpl, -22.25, oz, Math.PI, 0.875, 1);
    }
    placeRoadPiece(sidewalkTileTpl, 20.6, 0, 0, 1.3, 1);
    for (const oz of [-8, -4, 4, 8]) {
      placeRoadPiece(sidewalkTileTpl, 21.85, oz, 0, 0.675, 1);
    }

    // 4. Lahan Parkir Khusus SW (-30, +30) & Kendaraan Demo
    if (parkingLotTpl) {
      const lot = parkingLotTpl.clone(true);
      lot.position.set(-30, 0, 30);
      lot.rotation.set(0, 0, 0);
      this.prepareNode(lot, true, true);
      root.add(lot);
    }

    const placeVehicle = (
      tpl: THREE.Object3D | undefined,
      x: number,
      y: number,
      z: number,
      rotY: number
    ): void => {
      if (!tpl) return;
      const v = tpl.clone(true);
      v.position.set(x, y, z);
      v.rotation.set(0, rotY, 0);
      this.prepareNode(v, true, true);
      root.add(v);
    };

    placeVehicle(carMintTpl, -36.0, 0.06, 36.1, 0);
    placeVehicle(carAmberTpl, -30.4, 0.06, 36.1, Math.PI);
    placeVehicle(carSkyTpl, -33.2, 0.06, 23.9, Math.PI);
    for (const sx of [-27.2, -26.0, -24.8, -23.6]) {
      placeVehicle(scooterTpl, sx, 0.06, 23.8, Math.PI);
    }
    placeVehicle(carAmberTpl, -19.25, 0.045, -4.0, Math.PI);
    placeVehicle(carMintTpl, -19.25, 0.045, 8.0, 0);
    placeVehicle(carSkyTpl, 19.25, 0.045, -8.0, Math.PI);
    placeVehicle(carMintTpl, 4.0, 0.045, -19.25, Math.PI / 2);
    placeVehicle(carAmberTpl, -8.0, 0.045, 19.25, -Math.PI / 2);

    // 5. Properti Alun-Alun + 2 Pocket Park Sudut + Pohon + Lampu Surya
    const monumentTpl = assets.alunAlunProps.getObjectByName('Monumen_Eco');
    const gazeboTpl = assets.alunAlunProps.getObjectByName('Gazebo_Eco');
    const benchTpl = assets.alunAlunProps.getObjectByName('Bench_Eco');
    const treeATpl = assets.alunAlunProps.getObjectByName('Tree_Tropical_A');
    const treeBTpl = assets.alunAlunProps.getObjectByName('Tree_Tropical_B');
    const lampTpl = assets.alunAlunProps.getObjectByName('Solar_Lamp');

    const placeProp = (
      tpl: THREE.Object3D | undefined,
      x: number,
      z: number,
      rotY: number,
      scale = 1
    ): void => {
      if (!tpl) return;
      const clone = tpl.clone(true);
      clone.position.set(x, 0, z);
      clone.rotation.set(0, rotY, 0);
      clone.scale.setScalar(scale);
      this.prepareNode(clone, true, true);
      root.add(clone);
    };

    placeProp(monumentTpl, 0, 0, 0);
    placeProp(gazeboTpl, -7.4, 7.4, 0);
    placeProp(gazeboTpl, 7.4, -7.4, Math.PI / 2);

    const benchSpots: ReadonlyArray<readonly [number, number, number]> = [
      [-4.2, -4.2, (-3 * Math.PI) / 4],
      [4.2, -4.2, (3 * Math.PI) / 4],
      [-4.2, 4.2, -Math.PI / 4],
      [4.2, 4.2, Math.PI / 4]
    ];
    for (const [bx, bz, rotY] of benchSpots) {
      placeProp(benchTpl, bx, bz, rotY);
    }

    // 2 Pocket Park NW (-30, -30) & SE (30, 30)
    for (const [px, pz] of [
      [-30, -30],
      [30, 30]
    ] as const) {
      for (const gx of [-4, 0, 4]) {
        for (const gz of [-4, 0, 4]) {
          placeRoadPiece(plazaTileTpl, px + gx, pz + gz, 0);
        }
      }
      placeProp(gazeboTpl, px, pz, Math.PI / 4);
      placeProp(benchTpl, px - 4.2, pz - 4.2, (-3 * Math.PI) / 4);
      placeProp(benchTpl, px + 4.2, pz + 4.2, Math.PI / 4);
    }

    TREE_POSITIONS.forEach(([tx, tz], idx) => {
      const scale = 0.88 + ((idx * 13) % 28) / 100;
      const yaw = (idx * 1.15) % (Math.PI * 2);
      placeProp(idx % 2 === 0 ? treeATpl : treeBTpl, tx, tz, yaw, scale);
    });

    for (const [lx, lz, rotY] of LAMP_PLACEMENTS) {
      placeProp(lampTpl, lx, lz, rotY);
    }

    // 6. 8 Lampu Merah Animasi di 4 Persimpangan Sudut Ring Road
    const trafficPoleTpl = assets.trafficKit.getObjectByName('Traffic_Light_Pole');
    if (trafficPoleTpl) {
      this.signalGroupA = this.createSignalMaterialsFromTemplate(trafficPoleTpl);
      this.signalGroupB = this.createSignalMaterialsFromTemplate(trafficPoleTpl);
      this.lastTrafficBucket = -1;

      const trafficConfigs: ReadonlyArray<readonly [number, number, number, 'A' | 'B']> = [
        [9.7, -9.7, 0, 'A'],
        [-9.7, 9.7, Math.PI, 'A'],
        [18.4, 18.4, Math.PI, 'A'],
        [-18.4, -18.4, 0, 'A'],
        [-9.7, -9.7, Math.PI / 2, 'B'],
        [9.7, 9.7, -Math.PI / 2, 'B'],
        [18.4, -18.4, -Math.PI / 2, 'B'],
        [-18.4, 18.4, Math.PI / 2, 'B']
      ];
      for (const [tx, tz, rotY, grp] of trafficConfigs) {
        const pole = trafficPoleTpl.clone(true);
        pole.position.set(tx, 0, tz);
        pole.rotation.set(0, rotY, 0);
        this.applySignalMaterials(pole, grp === 'A' ? this.signalGroupA : this.signalGroupB);
        this.prepareNode(pole, true, true);
        root.add(pole);
      }
    }

    // 7. 5 Rambu Petunjuk Arah Jalan Indonesia (Bilah Hijau-Putih + Label Terbaca)
    const signPostTpl = assets.trafficKit.getObjectByName('Street_Sign_Post');
    if (signPostTpl) {
      const signConfigs: ReadonlyArray<readonly [number, number, number, string, string]> = [
        [-3.2, -9.4, 0, '↑ MASJID', '→ KANTOR ECO'],
        [3.2, 9.4, Math.PI, '↓ KOS HIJAU', '← FOODCOURT'],
        [-9.4, 3.2, Math.PI / 2, '← FOODCOURT', '↓ PARKIR ECO (P)'],
        [9.4, -3.2, -Math.PI / 2, '→ KANTOR ECO', '↑ ALUN-ALUN'],
        [-18.6, 25.4, Math.PI / 2, '← PARKIR ECO (P)', '↑ FOODCOURT']
      ];
      for (const [sx, sz, rotY, topLabel, bottomLabel] of signConfigs) {
        const signObj = signPostTpl.clone(true);
        signObj.position.set(sx, 0, sz);
        signObj.rotation.set(0, rotY, 0);
        this.prepareNode(signObj, true, true);

        // Label bilah atas (lokal +X di y = 3.05, hadap depan +Z dan belakang -Z)
        const topFront = this.createSignLabelMesh(topLabel);
        topFront.position.set(0.45, 3.05, 0.052);
        const topBack = this.createSignLabelMesh(topLabel);
        topBack.position.set(0.45, 3.05, -0.052);
        topBack.rotation.y = Math.PI;

        // Label bilah bawah (lokal +Z di y = 2.55, hadap +X dan -X)
        const botRight = this.createSignLabelMesh(bottomLabel);
        botRight.position.set(0.052, 2.55, 0.45);
        botRight.rotation.y = Math.PI / 2;
        const botLeft = this.createSignLabelMesh(bottomLabel);
        botLeft.position.set(-0.052, 2.55, 0.45);
        botLeft.rotation.y = -Math.PI / 2;

        signObj.add(topFront, topBack, botRight, botLeft);
        root.add(signObj);
      }
    }

    this.assetsGroup = root;
    this.scene.add(root);
  }

  updateTrafficLights(serverNowMs: number): void {
    const cycleSec = ((serverNowMs / 1000) % 16 + 16) % 16;
    const bucket = cycleSec < 6 ? 0 : cycleSec < 8 ? 1 : cycleSec < 14 ? 2 : 3;
    if (bucket === this.lastTrafficBucket) return;
    this.lastTrafficBucket = bucket;

    const setState = (grp: TrafficSignalMats, phase: 'G' | 'Y' | 'R'): void => {
      if (grp.green) grp.green.emissiveIntensity = phase === 'G' ? 2.6 : 0.08;
      if (grp.yellow) grp.yellow.emissiveIntensity = phase === 'Y' ? 2.6 : 0.08;
      if (grp.red) grp.red.emissiveIntensity = phase === 'R' ? 2.6 : 0.08;
    };

    if (bucket === 0) {
      setState(this.signalGroupA, 'G');
      setState(this.signalGroupB, 'R');
    } else if (bucket === 1) {
      setState(this.signalGroupA, 'Y');
      setState(this.signalGroupB, 'R');
    } else if (bucket === 2) {
      setState(this.signalGroupA, 'R');
      setState(this.signalGroupB, 'G');
    } else {
      setState(this.signalGroupA, 'R');
      setState(this.signalGroupB, 'Y');
    }
  }

  updateDayNight(gameTime: GameTimeSnapshot, playerPos: THREE.Vector3): void {
    const angle = (gameTime.normalizedDayProgress - 0.25) * Math.PI * 2;
    const sunX = Math.cos(angle) * 55;
    const sunY = Math.sin(angle) * 55;

    this.sunLight.position.set(
      playerPos.x + sunX,
      Math.max(10, Math.abs(sunY) + 8),
      playerPos.z + 22
    );
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    const daylight = Math.max(0, Math.min(1, (gameTime.sunElevation + 0.18) / 0.85));
    const twilight = Math.max(0, 1 - Math.abs(gameTime.sunElevation) * 4.2);

    const nightSky = new THREE.Color('#162340');
    const daySky = new THREE.Color('#7cc9f2');
    const duskSky = new THREE.Color('#f59e6c');

    this.skyColor.copy(nightSky).lerp(daySky, daylight).lerp(duskSky, twilight * 0.45);
    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.skyColor);
    }

    this.sunLight.intensity = gameTime.isNight ? 0.78 : 0.65 + daylight * 1.15;
    this.sunLight.color.set(
      gameTime.isNight ? '#b8d4ff' : twilight > 0.35 ? '#fdba74' : '#fff5db'
    );
    this.hemiLight.intensity = 0.56 + daylight * 0.42;

    const lampFactor = gameTime.isNight ? 1 : twilight > 0.25 ? (twilight - 0.25) / 0.75 : 0;
    this.nightPointLights.forEach((pl, idx) => {
      pl.intensity = lampFactor * (idx === 0 ? 3.4 : 2.5);
    });

    const nightEmissive = gameTime.isNight ? 1.5 : 0.1;
    this.lampHeadMat.emissiveIntensity = nightEmissive;
    this.windowGlowMat.emissiveIntensity = gameTime.isNight ? 0.9 : 0.08;

    const glowIntensity = gameTime.isNight ? 2.0 : 0.15;
    for (const mat of this.glowMaterials) {
      mat.emissiveIntensity = glowIntensity;
    }
  }

  getBuildingColliders(): ReadonlyArray<BuildingCollider> {
    return this.colliders;
  }

  projectToScreen(worldPos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const projected = worldPos.clone().project(this.camera);
    const visible = projected.z >= -1 && projected.z <= 1;
    return {
      x: (projected.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projected.y * 0.5 + 0.5) * window.innerHeight,
      visible
    };
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
