import * as THREE from 'three';
import { clampWorldCoord } from '@nusalife/shared';
import type { BuildingCollider } from './WorldScene';

export type CameraMode = 'third-person' | 'orbit';

export class PlayerController {
  readonly position = new THREE.Vector3();
  yaw = Math.PI;
  isMoving = false;
  cameraMode: CameraMode = 'third-person';

  private cameraYaw = 0;
  private cameraPitch = 0.42;
  private cameraDistance = 8.5;

  private readonly keys = new Set<string>();
  private joyVec = { x: 0, y: 0 };
  private isDraggingCamera = false;
  private dragPointerId: number | null = null;
  private lastPointer = { x: 0, y: 0 };
  private joyPointerId: number | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly joystickZone: HTMLElement,
    private readonly joystickThumb: HTMLElement,
    private readonly colliders: ReadonlyArray<BuildingCollider>
  ) {
    this.bindInputs();
  }

  setInitialTransform(x: number, y: number, z: number, yaw: number): void {
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.cameraYaw = yaw + Math.PI;
  }

  toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'third-person' ? 'orbit' : 'third-person';
    if (this.cameraMode === 'orbit') {
      this.cameraPitch = 0.85;
      this.cameraDistance = 24;
    } else {
      this.cameraPitch = 0.42;
      this.cameraDistance = 8.5;
    }
    return this.cameraMode;
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDraggingCamera = true;
      this.dragPointerId = e.pointerId;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDraggingCamera || e.pointerId !== this.dragPointerId) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };

      this.cameraYaw -= dx * 0.0065;
      const minPitch = this.cameraMode === 'orbit' ? 0.35 : 0.12;
      const maxPitch = this.cameraMode === 'orbit' ? 1.32 : 1.1;
      this.cameraPitch = Math.max(minPitch, Math.min(maxPitch, this.cameraPitch + dy * 0.005));
    });

    const endDrag = (e: PointerEvent) => {
      if (e.pointerId === this.dragPointerId) {
        this.isDraggingCamera = false;
        this.dragPointerId = null;
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const minDist = this.cameraMode === 'orbit' ? 10 : 4;
        const maxDist = this.cameraMode === 'orbit' ? 52 : 16;
        this.cameraDistance = Math.max(
          minDist,
          Math.min(maxDist, this.cameraDistance + e.deltaY * 0.01)
        );
      },
      { passive: false }
    );

    // Virtual Joystick (Mobile & Mouse friendly)
    const updateJoy = (clientX: number, clientY: number) => {
      const rect = this.joystickZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxRadius = 38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joystickThumb.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joyVec = { x: dx / maxRadius, y: dy / maxRadius };
    };

    this.joystickZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      this.joystickZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      updateJoy(e.clientX, e.clientY);
    });

    const resetJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyVec = { x: 0, y: 0 };
      this.joystickThumb.style.transform = 'translate(0px, 0px)';
    };
    this.joystickZone.addEventListener('pointerup', resetJoy);
    this.joystickZone.addEventListener('pointercancel', resetJoy);
  }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    let moveRight = this.joyVec.x;
    let moveForward = -this.joyVec.y;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const mag = Math.hypot(moveRight, moveForward);
    this.isMoving = mag > 0.08;

    if (this.isMoving) {
      const normR = moveRight / Math.max(1, mag);
      const normF = moveForward / Math.max(1, mag);
      const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 10.5 : 6.5;

      // Arah kamera ke depan pada bidang XZ
      const forwardX = -Math.sin(this.cameraYaw);
      const forwardZ = -Math.cos(this.cameraYaw);
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      const dirX = forwardX * normF + rightX * normR;
      const dirZ = forwardZ * normF + rightZ * normR;

      const nextX = clampWorldCoord(this.position.x + dirX * speed * dt);
      const nextZ = clampWorldCoord(this.position.z + dirZ * speed * dt);

      if (!this.collides(nextX, this.position.z)) {
        this.position.x = nextX;
      }
      if (!this.collides(this.position.x, nextZ)) {
        this.position.z = nextZ;
      }

      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 12);
    }

    const focusY = this.cameraMode === 'orbit' ? 1.0 : 1.5;
    const horiz = Math.cos(this.cameraPitch) * this.cameraDistance;
    const vert = Math.sin(this.cameraPitch) * this.cameraDistance;

    camera.position.set(
      this.position.x + Math.sin(this.cameraYaw) * horiz,
      this.position.y + focusY + vert,
      this.position.z + Math.cos(this.cameraYaw) * horiz
    );
    camera.lookAt(this.position.x, this.position.y + focusY, this.position.z);
  }

  private collides(x: number, z: number): boolean {
    const r = 0.55;
    for (const box of this.colliders) {
      if (x + r > box.minX && x - r < box.maxX && z + r > box.minZ && z - r < box.maxZ) {
        return true;
      }
    }
    return false;
  }
}
