import * as THREE from 'three';
import {
  DISTRICT_1_ZONES,
  WORLD_HALF_SIZE,
  type GameTimeSnapshot,
  type ZoneDefinition
} from '@nusalife/shared';

export interface BuildingCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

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

    this.hemiLight = new THREE.HemisphereLight('#dff6ff', '#3a4f41', 0.75);
    this.scene.add(this.hemiLight);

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

    // Jalan utama Utara-Selatan & Timur-Barat
    const roadNS = new THREE.Mesh(new THREE.BoxGeometry(8, 0.04, groundSize - 10), roadMat);
    roadNS.position.set(0, 0.02, 0);
    roadNS.receiveShadow = true;

    const roadEW = new THREE.Mesh(new THREE.BoxGeometry(groundSize - 10, 0.04, 8), roadMat);
    roadEW.position.set(0, 0.021, 0);
    roadEW.receiveShadow = true;

    // Trotoar keliling Alun-Alun
    const plazaRing = new THREE.Mesh(new THREE.BoxGeometry(26, 0.06, 26), sidewalkMat);
    plazaRing.position.set(0, 0.03, 0);
    plazaRing.receiveShadow = true;

    this.scene.add(roadNS, roadEW, plazaRing);
  }

  private buildDistrictLandmarks(): void {
    const markerSpots: Record<string, [number, number]> = {
      masjid: [0, -20.5],
      kantor: [20.5, -2],
      warung: [-18.5, -2],
      kos: [0, 21],
      'alun-alun': [0, 8.5]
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
        ring.position.set(spot[0], 0.09, spot[1]);
        this.scene.add(ring);
      }
    }
  }

  private buildZoneStructure(zone: ZoneDefinition): void {
    const group = new THREE.Group();
    group.position.set(zone.center.x, 0, zone.center.z);

    if (zone.id === 'alun-alun') {
      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, 0.12, zone.size.depth),
        new THREE.MeshStandardMaterial({ color: '#2ea066', roughness: 0.9 })
      );
      grass.position.y = 0.06;
      grass.receiveShadow = true;

      // Monumen eco-pillar di tengah alun-alun
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.6, 0.6, 8),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 })
      );
      pedestal.position.y = 0.4;
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.65, 4.2, 6),
        new THREE.MeshStandardMaterial({ color: '#0f9d78', roughness: 0.5 })
      );
      pillar.position.y = 2.7;
      pillar.castShadow = true;

      group.add(grass, pedestal, pillar);
    } else if (zone.id === 'masjid') {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, 5.2, zone.size.depth),
        new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.75 })
      );
      wall.position.y = 2.6;
      wall.castShadow = true;
      wall.receiveShadow = true;

      // Atap tajug bertingkat modern + kubah aksen Nusantara
      const roofLower = new THREE.Mesh(
        new THREE.ConeGeometry(10.5, 2.4, 4),
        new THREE.MeshStandardMaterial({ color: '#0f9d78', roughness: 0.6 })
      );
      roofLower.rotation.y = Math.PI / 4;
      roofLower.position.y = 6.3;
      roofLower.castShadow = true;

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.45 })
      );
      dome.position.y = 7.1;
      dome.castShadow = true;

      const minaret = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 11.5, 1.8),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 })
      );
      minaret.position.set(7.2, 5.75, 5.2);
      minaret.castShadow = true;

      const door = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 3.2, 0.3),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
      );
      door.position.set(0, 1.6, zone.size.depth / 2 + 0.05);

      group.add(wall, roofLower, dome, minaret, door);
    } else if (zone.id === 'kantor') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, zone.size.height, zone.size.depth),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 })
      );
      body.position.y = zone.size.height / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      // Strip kaca gedung kantor
      for (let floor = 0; floor < 3; floor++) {
        const glassBand = new THREE.Mesh(
          new THREE.BoxGeometry(zone.size.width + 0.2, 1.8, zone.size.depth - 2),
          this.windowGlowMat
        );
        glassBand.position.y = 2.4 + floor * 3.4;
        group.add(glassBand);
      }

      // Panel surya atap eco
      const solar = new THREE.Mesh(
        new THREE.BoxGeometry(8, 0.3, 10),
        new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.35, metalness: 0.4 })
      );
      solar.position.set(0, zone.size.height + 0.25, 0);
      solar.rotation.z = 0.08;
      group.add(body, solar);
    } else if (zone.id === 'warung') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, zone.size.height, zone.size.depth),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.8 })
      );
      body.position.y = zone.size.height / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(10.2, 2.5, 4),
        new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.7 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = zone.size.height + 1.25;
      roof.castShadow = true;

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.2, 9),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.75 })
      );
      awning.position.set(zone.size.width / 2 + 1.4, 2.9, 0);
      awning.rotation.z = -0.15;
      awning.castShadow = true;

      group.add(body, roof, awning);
    } else if (zone.id === 'kos') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, zone.size.height, zone.size.depth),
        new THREE.MeshStandardMaterial({ color: '#ede9fe', roughness: 0.75 })
      );
      body.position.y = zone.size.height / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width + 1, 0.8, zone.size.depth + 1),
        new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.65 })
      );
      roof.position.y = zone.size.height + 0.4;
      roof.castShadow = true;

      const windowRow = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width - 2.4, 5.5, zone.size.depth + 0.16),
        this.windowGlowMat
      );
      windowRow.position.y = 5.4;

      group.add(body, roof, windowRow);
    }

    this.scene.add(group);
  }

  private buildInstancedEcoProps(): void {
    // Pohon Eco memakai InstancedMesh (1 draw call batang + 1 draw call tajuk)
    const treePositions: Array<[number, number]> = [
      [-15, -15],
      [15, -15],
      [-15, 15],
      [15, 15],
      [-20, -24],
      [20, -24],
      [-20, 22],
      [20, 22],
      [-38, -16],
      [-38, 12],
      [40, -18],
      [40, 14],
      [-12, 42],
      [12, 42],
      [-14, -42],
      [14, -42]
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.0, 6);
    trunkGeo.translate(0, 1.0, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    trunks.castShadow = true;

    const canopyGeo = new THREE.ConeGeometry(1.65, 3.3, 7);
    canopyGeo.translate(0, 3.2, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.85 });
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
    canopies.castShadow = true;

    const dummy = new THREE.Object3D();
    treePositions.forEach(([x, z], idx) => {
      const scale = 0.85 + ((idx * 17) % 35) / 100;
      dummy.position.set(x, 0, z);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);
      canopies.setMatrixAt(idx, dummy.matrix);
    });
    this.scene.add(trunks, canopies);

    // Lampu Jalan Tenaga Surya memakai InstancedMesh
    const lampPositions: Array<[number, number]> = [
      [-5.5, -18],
      [5.5, -18],
      [-5.5, 18],
      [5.5, 18],
      [-18, -5.5],
      [-18, 5.5],
      [18, -5.5],
      [18, 5.5]
    ];

    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6);
    poleGeo.translate(0, 2.1, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);

    const headGeo = new THREE.BoxGeometry(0.55, 0.2, 0.55);
    headGeo.translate(0, 4.25, 0);
    const heads = new THREE.InstancedMesh(headGeo, this.lampHeadMat, lampPositions.length);

    lampPositions.forEach(([x, z], idx) => {
      dummy.position.set(x, 0, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);
      heads.setMatrixAt(idx, dummy.matrix);
    });
    this.scene.add(poles, heads);
  }

  updateDayNight(gameTime: GameTimeSnapshot, playerPos: THREE.Vector3): void {
    const angle = (gameTime.normalizedDayProgress - 0.25) * Math.PI * 2;
    const sunX = Math.cos(angle) * 55;
    const sunY = Math.sin(angle) * 55;

    this.sunLight.position.set(playerPos.x + sunX, Math.max(10, Math.abs(sunY) + 8), playerPos.z + 22);
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    const daylight = Math.max(0, Math.min(1, (gameTime.sunElevation + 0.18) / 0.85));
    const twilight = Math.max(0, 1 - Math.abs(gameTime.sunElevation) * 4.2);

    const nightSky = new THREE.Color('#0b1326');
    const daySky = new THREE.Color('#7cc9f2');
    const duskSky = new THREE.Color('#f59e6c');

    this.skyColor.copy(nightSky).lerp(daySky, daylight).lerp(duskSky, twilight * 0.45);
    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.skyColor);
    }

    this.sunLight.intensity = gameTime.isNight ? 0.42 : 0.6 + daylight * 1.15;
    this.sunLight.color.set(gameTime.isNight ? '#93c5fd' : twilight > 0.35 ? '#fdba74' : '#fff5db');
    this.hemiLight.intensity = 0.28 + daylight * 0.65;

    const nightEmissive = gameTime.isNight ? 1.5 : 0.1;
    this.lampHeadMat.emissiveIntensity = nightEmissive;
    this.windowGlowMat.emissiveIntensity = gameTime.isNight ? 0.9 : 0.08;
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
