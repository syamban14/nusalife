import * as THREE from 'three';
import {
  DISTRICT_1_NPCS,
  computeGameTime,
  computeNpcPose,
  pickAmbientNpcExchange,
  type NpcDefinition
} from '@nusalife/shared';
import { AvatarMesh } from './AvatarMesh';
import type { BubbleOverlay } from './BubbleOverlay';

interface NpcRuntime {
  def: NpcDefinition;
  mesh: AvatarMesh;
  overlayId: string;
  cooldownUntilMs: number;
}

const AMBIENT_CHECK_INTERVAL_MS = 2500;
const GLOBAL_AMBIENT_INTERVAL_MS = 6000;
const AMBIENT_NPC_PAIR_DISTANCE = 4.8;
const AMBIENT_CAMERA_RANGE = 32;
const AMBIENT_COOLDOWN_MS = 18000;

export class NpcManager {
  private readonly npcs: NpcRuntime[] = [];
  private talkingNpcId: string | null = null;
  private lastAmbientCheckMs = 0;
  private lastGlobalAmbientMs = 0;
  private lastAmbientLine = '';
  private pendingTimers: number[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly overlay: BubbleOverlay
  ) {
    for (const def of DISTRICT_1_NPCS) {
      const mesh = new AvatarMesh(def.avatar);
      const overlayId = `npc:${def.id}`;
      this.scene.add(mesh.group);
      this.overlay.register(overlayId, def.name, true);
      this.npcs.push({
        def,
        mesh,
        overlayId,
        cooldownUntilMs: 0
      });
    }
  }

  setTalkingNpc(npcId: string | null): void {
    this.talkingNpcId = npcId;
  }

  refreshMeshes(): void {
    for (const entry of this.npcs) {
      const oldPos = entry.mesh.group.position.clone();
      const oldYaw = entry.mesh.group.rotation.y;
      this.scene.remove(entry.mesh.group);
      entry.mesh.dispose();

      const nextMesh = new AvatarMesh(entry.def.avatar);
      nextMesh.group.position.copy(oldPos);
      nextMesh.group.rotation.y = oldYaw;
      this.scene.add(nextMesh.group);
      entry.mesh = nextMesh;
    }
  }

  showNpcBubble(npcId: string, text: string, durationMs = 4500): void {
    this.overlay.showBubble(`npc:${npcId}`, text, 'npc', durationMs);
  }

  findNearestNpc(playerPos: THREE.Vector3, maxDist = 4.2): NpcDefinition | null {
    let best: NpcDefinition | null = null;
    let bestDist = maxDist;
    for (const entry of this.npcs) {
      const dist = entry.mesh.group.position.distanceTo(playerPos);
      if (dist <= bestDist) {
        bestDist = dist;
        best = entry.def;
      }
    }
    return best;
  }

  update(
    dt: number,
    nowPerfMs: number,
    worldEpochMs: number,
    serverNowMs: number,
    playerPos: THREE.Vector3
  ): void {
    for (const entry of this.npcs) {
      if (this.talkingNpcId === entry.def.id) {
        // Berhenti dan menghadap ke pemain saat diajak bicara
        const dx = playerPos.x - entry.mesh.group.position.x;
        const dz = playerPos.z - entry.mesh.group.position.z;
        entry.mesh.group.rotation.y = Math.atan2(dx, dz);
        entry.mesh.updateAnimation(dt, false);
      } else {
        const pose = computeNpcPose(entry.def, worldEpochMs, serverNowMs);
        entry.mesh.group.position.set(pose.x, pose.y, pose.z);
        entry.mesh.group.rotation.y = pose.yaw;
        entry.mesh.updateAnimation(dt, pose.anim === 'walk');
      }

      this.overlay.setPosition(
        entry.overlayId,
        entry.mesh.group.position.x,
        entry.mesh.group.position.y + 2.1,
        entry.mesh.group.position.z
      );
    }

    if (
      nowPerfMs - this.lastAmbientCheckMs >= AMBIENT_CHECK_INTERVAL_MS &&
      nowPerfMs - this.lastGlobalAmbientMs >= GLOBAL_AMBIENT_INTERVAL_MS
    ) {
      this.lastAmbientCheckMs = nowPerfMs;
      this.tryTriggerAmbientChatter(nowPerfMs, worldEpochMs, serverNowMs, playerPos);
    }
  }

  private tryTriggerAmbientChatter(
    nowPerfMs: number,
    worldEpochMs: number,
    serverNowMs: number,
    playerPos: THREE.Vector3
  ): void {
    for (let i = 0; i < this.npcs.length; i++) {
      const a = this.npcs[i]!;
      if (a.def.id === this.talkingNpcId || nowPerfMs < a.cooldownUntilMs) continue;
      if (a.mesh.group.position.distanceTo(playerPos) > AMBIENT_CAMERA_RANGE) continue;

      for (let j = i + 1; j < this.npcs.length; j++) {
        const b = this.npcs[j]!;
        if (b.def.id === this.talkingNpcId || nowPerfMs < b.cooldownUntilMs) continue;

        const pairDist = a.mesh.group.position.distanceTo(b.mesh.group.position);
        if (pairDist <= AMBIENT_NPC_PAIR_DISTANCE) {
          const gameTime = computeGameTime(worldEpochMs, serverNowMs);
          let bucketSeed = Math.floor(serverNowMs / 10000) + i * 7 + j * 13;
          let [lineA, lineB] = pickAmbientNpcExchange(a.def, b.def, gameTime, bucketSeed);
          if (lineA === this.lastAmbientLine) {
            bucketSeed += 1;
            [lineA, lineB] = pickAmbientNpcExchange(a.def, b.def, gameTime, bucketSeed);
          }

          a.cooldownUntilMs = nowPerfMs + AMBIENT_COOLDOWN_MS;
          b.cooldownUntilMs = nowPerfMs + AMBIENT_COOLDOWN_MS;
          this.lastGlobalAmbientMs = nowPerfMs;
          this.lastAmbientLine = lineA;

          this.overlay.showBubble(a.overlayId, lineA, 'npc', 4200);
          const timerId = window.setTimeout(() => {
            this.overlay.showBubble(b.overlayId, lineB, 'npc', 4200);
          }, 2400);
          this.pendingTimers.push(timerId);
          return;
        }
      }
    }
  }

  dispose(): void {
    for (const timerId of this.pendingTimers) {
      window.clearTimeout(timerId);
    }
    this.pendingTimers = [];
    for (const entry of this.npcs) {
      this.scene.remove(entry.mesh.group);
      entry.mesh.dispose();
      this.overlay.unregister(entry.overlayId);
    }
    this.npcs.length = 0;
  }
}
