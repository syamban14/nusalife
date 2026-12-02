import * as THREE from 'three';
import type { AvatarConfig } from '@nusalife/shared';
import { getAvatarTemplate } from './AssetLoader';

export class AvatarMesh {
  readonly group = new THREE.Group();
  private readonly leftArm: THREE.Object3D;
  private readonly rightArm: THREE.Object3D;
  private readonly leftLeg: THREE.Object3D;
  private readonly rightLeg: THREE.Object3D;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private walkPhase = 0;

  constructor(config: AvatarConfig) {
    const template = getAvatarTemplate();
    if (template) {
      const root = template.clone(true);
      const colorTable: Array<[string, string]> = [
        ['MAT_Avatar_Skin', config.skinColor],
        ['MAT_Avatar_Headwear', config.hairColor],
        ['MAT_Avatar_Shirt', config.shirtColor],
        ['MAT_Avatar_Pants', config.pantsColor],
        ['MAT_Avatar_Shoe', config.shoeColor]
      ];
      const clonedMats = new Map<string, THREE.MeshStandardMaterial>();

      const resolveCustomMat = (mat: THREE.Material): THREE.Material => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) {
          return mat;
        }
        const matched = colorTable.find(
          ([prefix]) => mat.name === prefix || mat.name.startsWith(prefix)
        );
        if (!matched) {
          return mat;
        }
        const [key, hex] = matched;
        let instanceMat = clonedMats.get(key);
        if (!instanceMat) {
          instanceMat = mat.clone();
          instanceMat.color.set(hex);
          clonedMats.set(key, instanceMat);
          this.ownedMaterials.push(instanceMat);
        }
        return instanceMat;
      };

      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(resolveCustomMat);
          } else if (obj.material) {
            obj.material = resolveCustomMat(obj.material);
          }
        }
      });

      const hairNode = root.getObjectByName('Headwear_Hair');
      const hijabNode = root.getObjectByName('Headwear_Hijab');
      const peciNode = root.getObjectByName('Headwear_Peci');
      if (hairNode) hairNode.visible = config.headwear === 'hair';
      if (hijabNode) hijabNode.visible = config.headwear === 'hijab';
      if (peciNode) peciNode.visible = config.headwear === 'peci';

      this.leftArm = root.getObjectByName('Avatar_Arm_L') ?? new THREE.Object3D();
      this.rightArm = root.getObjectByName('Avatar_Arm_R') ?? new THREE.Object3D();
      this.leftLeg = root.getObjectByName('Avatar_Leg_L') ?? new THREE.Object3D();
      this.rightLeg = root.getObjectByName('Avatar_Leg_R') ?? new THREE.Object3D();

      this.group.add(root);
      return;
    }

    // Fallback prosedural sebelum avatar_modular.glb selesai dimuat
    const skinMat = new THREE.MeshStandardMaterial({ color: config.skinColor, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.85 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirtColor, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: config.pantsColor, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: config.shoeColor, roughness: 0.9 });
    this.ownedMaterials.push(skinMat, hairMat, shirtMat, pantsMat, shoeMat);

    // Kaki kiri & kanan (pivot di pinggul y = 0.72)
    const legGeo = new THREE.BoxGeometry(0.18, 0.62, 0.2);
    legGeo.translate(0, -0.31, 0);
    this.ownedGeometries.push(legGeo);

    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.12, 0.72, 0);
    leftLeg.castShadow = true;

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.12, 0.72, 0);
    rightLeg.castShadow = true;

    const shoeGeo = new THREE.BoxGeometry(0.19, 0.1, 0.26);
    this.ownedGeometries.push(shoeGeo);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(0, -0.67, 0.03);
    leftLeg.add(leftShoe);

    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0, -0.67, 0.03);
    rightLeg.add(rightShoe);

    this.leftLeg = leftLeg;
    this.rightLeg = rightLeg;

    // Badan
    const torsoGeo = new THREE.BoxGeometry(0.48, 0.62, 0.26);
    this.ownedGeometries.push(torsoGeo);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 1.03, 0);
    torso.castShadow = true;

    // Lengan kiri & kanan (pivot di bahu y = 1.3)
    const armGeo = new THREE.BoxGeometry(0.15, 0.56, 0.16);
    armGeo.translate(0, -0.26, 0);
    this.ownedGeometries.push(armGeo);

    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.33, 1.3, 0);
    leftArm.castShadow = true;

    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.33, 1.3, 0);
    rightArm.castShadow = true;

    this.leftArm = leftArm;
    this.rightArm = rightArm;

    // Kepala
    const headGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    this.ownedGeometries.push(headGeo);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, 1.54, 0);
    head.castShadow = true;

    // Headwear (rambut / hijab / peci) mengikuti config.hairColor
    if (config.headwear === 'hijab') {
      const hijabMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.75 });
      const hijabWrapGeo = new THREE.BoxGeometry(0.41, 0.4, 0.4);
      const hijabDrapeGeo = new THREE.BoxGeometry(0.42, 0.22, 0.34);
      this.ownedMaterials.push(hijabMat);
      this.ownedGeometries.push(hijabWrapGeo, hijabDrapeGeo);

      const hijabWrap = new THREE.Mesh(hijabWrapGeo, hijabMat);
      hijabWrap.position.set(0, 1.55, -0.02);
      hijabWrap.castShadow = true;
      const hijabDrape = new THREE.Mesh(hijabDrapeGeo, hijabMat);
      hijabDrape.position.set(0, 1.31, -0.02);
      this.group.add(hijabWrap, hijabDrape);
    } else if (config.headwear === 'peci') {
      const hairSideMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.85 });
      const peciMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.85 });
      const hairSideGeo = new THREE.BoxGeometry(0.38, 0.14, 0.38);
      const peciGeo = new THREE.BoxGeometry(0.34, 0.14, 0.35);
      this.ownedMaterials.push(hairSideMat, peciMat);
      this.ownedGeometries.push(hairSideGeo, peciGeo);

      const hairSide = new THREE.Mesh(hairSideGeo, hairSideMat);
      hairSide.position.set(0, 1.66, -0.01);
      const peci = new THREE.Mesh(peciGeo, peciMat);
      peci.position.set(0, 1.77, 0);
      peci.castShadow = true;
      this.group.add(hairSide, peci);
    } else {
      const hairTopGeo = new THREE.BoxGeometry(0.39, 0.14, 0.39);
      this.ownedGeometries.push(hairTopGeo);
      const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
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
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;

    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
  }
}
