import * as THREE from 'three';
import type { AvatarConfig } from '@nusalife/shared';

export class AvatarMesh {
  readonly group = new THREE.Group();
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private walkPhase = 0;

  constructor(config: AvatarConfig) {
    const skinMat = new THREE.MeshStandardMaterial({ color: config.skinColor, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.85 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirtColor, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: config.pantsColor, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: config.shoeColor, roughness: 0.9 });

    // Kaki kiri & kanan (pivot di pinggul y = 0.72)
    const legGeo = new THREE.BoxGeometry(0.18, 0.62, 0.2);
    legGeo.translate(0, -0.31, 0);

    this.leftLeg = new THREE.Mesh(legGeo, pantsMat);
    this.leftLeg.position.set(-0.12, 0.72, 0);
    this.leftLeg.castShadow = true;

    this.rightLeg = new THREE.Mesh(legGeo, pantsMat);
    this.rightLeg.position.set(0.12, 0.72, 0);
    this.rightLeg.castShadow = true;

    const shoeGeo = new THREE.BoxGeometry(0.19, 0.1, 0.26);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(0, -0.67, 0.03);
    this.leftLeg.add(leftShoe);

    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0, -0.67, 0.03);
    this.rightLeg.add(rightShoe);

    // Badan
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.26), shirtMat);
    torso.position.set(0, 1.03, 0);
    torso.castShadow = true;

    // Lengan kiri & kanan (pivot di bahu y = 1.3)
    const armGeo = new THREE.BoxGeometry(0.15, 0.56, 0.16);
    armGeo.translate(0, -0.26, 0);

    this.leftArm = new THREE.Mesh(armGeo, shirtMat);
    this.leftArm.position.set(-0.33, 1.3, 0);
    this.leftArm.castShadow = true;

    this.rightArm = new THREE.Mesh(armGeo, shirtMat);
    this.rightArm.position.set(0.33, 1.3, 0);
    this.rightArm.castShadow = true;

    // Kepala
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), skinMat);
    head.position.set(0, 1.54, 0);
    head.castShadow = true;

    // Headwear (rambut / hijab / peci) mengikuti config.hairColor
    if (config.headwear === 'hijab') {
      const hijabMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.75 });
      const hijabWrap = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.4, 0.4), hijabMat);
      hijabWrap.position.set(0, 1.55, -0.02);
      hijabWrap.castShadow = true;
      const hijabDrape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.34), hijabMat);
      hijabDrape.position.set(0, 1.31, -0.02);
      this.group.add(hijabWrap, hijabDrape);
    } else if (config.headwear === 'peci') {
      const hairSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.14, 0.38),
        new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.85 })
      );
      hairSide.position.set(0, 1.66, -0.01);
      const peciMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.85 });
      const peci = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.35), peciMat);
      peci.position.set(0, 1.77, 0);
      peci.castShadow = true;
      this.group.add(hairSide, peci);
    } else {
      const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.14, 0.39), hairMat);
      hairTop.position.set(0, 1.7, -0.01);
      hairTop.castShadow = true;
      this.group.add(hairTop);
    }

    this.group.add(this.leftLeg, this.rightLeg, torso, this.leftArm, this.rightArm, head);
  }

  updateAnimation(dt: number, isMoving: boolean): void {
    if (isMoving) {
      this.walkPhase += dt * 10;
      const swing = Math.sin(this.walkPhase) * 0.55;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.8;
      this.rightArm.rotation.x = swing * 0.8;
    } else {
      this.leftLeg.rotation.x *= 0.8;
      this.rightLeg.rotation.x *= 0.8;
      this.leftArm.rotation.x *= 0.8;
      this.rightArm.rotation.x *= 0.8;
    }
  }

  dispose(): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!disposedMats.has(mat)) {
            mat.dispose();
            disposedMats.add(mat);
          }
        }
      }
    });
  }
}
