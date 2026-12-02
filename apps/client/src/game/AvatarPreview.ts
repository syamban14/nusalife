import * as THREE from 'three';
import type { AvatarConfig } from '@nusalife/shared';
import { AvatarMesh } from './AvatarMesh';

export class AvatarPreview {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private mesh: AvatarMesh | null = null;
  private rafId: number | null = null;
  private yaw = 0.35;
  private isDragging = false;
  private lastX = 0;

  constructor(canvas: HTMLCanvasElement) {
    const width = 220;
    const height = 240;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 20);
    this.camera.position.set(0, 1.15, 3.1);
    this.camera.lookAt(0, 0.95, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    const hemi = new THREE.HemisphereLight('#ffffff', '#334155', 0.95);
    const key = new THREE.DirectionalLight('#fff8eb', 1.35);
    key.position.set(2.5, 4, 3);
    const fill = new THREE.DirectionalLight('#bae6fd', 0.55);
    fill.position.set(-2.5, 2, -2);
    this.scene.add(hemi, key, fill);

    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.75, 0.06, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
    );
    floorDisc.position.y = -0.03;
    this.scene.add(floorDisc);

    canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.yaw += dx * 0.015;
    });
    const endDrag = () => {
      this.isDragging = false;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  start(config: AvatarConfig): void {
    this.setConfig(config);
    if (this.rafId !== null) return;
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      if (this.mesh) {
        if (!this.isDragging) {
          this.yaw += 0.008;
        }
        this.mesh.group.rotation.y = this.yaw;
      }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  setConfig(config: AvatarConfig): void {
    if (this.mesh) {
      this.scene.remove(this.mesh.group);
      this.mesh.dispose();
    }
    this.mesh = new AvatarMesh(config);
    this.mesh.group.rotation.y = this.yaw;
    this.scene.add(this.mesh.group);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
