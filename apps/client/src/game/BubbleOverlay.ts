import * as THREE from 'three';
import type { WorldScene } from './WorldScene';

export type BubbleVariant = 'player' | 'emote' | 'npc' | 'dm';

interface OverlayEntity {
  id: string;
  label: string;
  isNpc: boolean;
  worldPos: THREE.Vector3;
  rootEl: HTMLDivElement;
  bubbleEl: HTMLDivElement;
  bubbleExpiresAtMs: number;
}

const MAX_OVERLAY_DISTANCE = 34;

export class BubbleOverlay {
  private readonly entities = new Map<string, OverlayEntity>();

  constructor(
    private readonly layer: HTMLElement,
    private readonly worldScene: WorldScene
  ) {}

  register(id: string, label: string, isNpc = false): void {
    if (this.entities.has(id)) return;
    const rootEl = document.createElement('div');
    rootEl.className = 'overlay-anchor';

    const bubbleEl = document.createElement('div');
    bubbleEl.className = 'chat-bubble hidden';

    const tagEl = document.createElement('div');
    tagEl.className = isNpc ? 'nametag nametag-npc' : 'nametag';
    if (isNpc) {
      const badge = document.createElement('span');
      badge.className = 'npc-badge';
      badge.textContent = 'NPC';
      tagEl.appendChild(badge);
    }
    tagEl.appendChild(document.createTextNode(label));

    rootEl.append(bubbleEl, tagEl);
    this.layer.appendChild(rootEl);

    this.entities.set(id, {
      id,
      label,
      isNpc,
      worldPos: new THREE.Vector3(),
      rootEl,
      bubbleEl,
      bubbleExpiresAtMs: 0
    });
  }

  unregister(id: string): void {
    const entry = this.entities.get(id);
    if (!entry) return;
    entry.rootEl.remove();
    this.entities.delete(id);
  }

  setPosition(id: string, x: number, y: number, z: number): void {
    const entry = this.entities.get(id);
    if (!entry) return;
    entry.worldPos.set(x, y, z);
  }

  showBubble(
    id: string,
    text: string,
    variant: BubbleVariant = 'player',
    durationMs = 4500
  ): void {
    const entry = this.entities.get(id);
    if (!entry) return;
    entry.bubbleEl.textContent = text;
    entry.bubbleEl.className = `chat-bubble variant-${variant}`;
    entry.bubbleExpiresAtMs = performance.now() + durationMs;
  }

  clearAll(): void {
    for (const id of Array.from(this.entities.keys())) {
      this.unregister(id);
    }
  }

  update(nowMs: number, focusPos: THREE.Vector3): void {
    for (const entry of this.entities.values()) {
      const dist = entry.worldPos.distanceTo(focusPos);
      if (dist > MAX_OVERLAY_DISTANCE) {
        entry.rootEl.style.display = 'none';
        continue;
      }

      const projected = this.worldScene.projectToScreen(entry.worldPos);
      if (!projected.visible) {
        entry.rootEl.style.display = 'none';
        continue;
      }

      const camDist = entry.worldPos.distanceTo(this.worldScene.camera.position);
      const hasBubble = entry.bubbleExpiresAtMs > nowMs;
      entry.rootEl.style.display = 'flex';
      entry.rootEl.style.left = `${projected.x}px`;
      entry.rootEl.style.top = `${projected.y}px`;
      entry.rootEl.style.zIndex = String(
        Math.max(1, Math.round(500 - camDist * 5) + (hasBubble ? 200 : 0))
      );

      if (entry.bubbleExpiresAtMs > 0 && nowMs > entry.bubbleExpiresAtMs) {
        entry.bubbleEl.classList.add('hidden');
        entry.bubbleExpiresAtMs = 0;
      }
    }
  }
}
