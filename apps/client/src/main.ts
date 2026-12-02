import './styles/main.css';
import * as THREE from 'three';
import {
  AVATAR_PRESETS,
  EMOTE_META,
  RuleBasedDialogueProvider,
  computeGameTime,
  detectZone,
  getActivitiesForZone,
  getZoneLabel,
  type ActivityDefinition,
  type ActivityId,
  type AvatarConfig,
  type ChatChannel,
  type ChatMessagePayload,
  type EmoteId,
  type HeadwearStyle,
  type NpcDefinition,
  type PlayerNeeds,
  type PublicPlayerInfo,
  type RemotePlayerSnapshot,
  type ZoneId
} from '@nusalife/shared';
import { preloadAllAssets } from './game/AssetLoader';
import { AvatarMesh } from './game/AvatarMesh';
import { AvatarPreview } from './game/AvatarPreview';
import { BubbleOverlay } from './game/BubbleOverlay';
import { NetworkClient } from './game/NetworkClient';
import { NpcManager } from './game/NpcManager';
import { PlayerController } from './game/PlayerController';
import { WorldScene } from './game/WorldScene';

interface RemoteAvatarEntry {
  snapshot: RemotePlayerSnapshot;
  mesh: AvatarMesh;
  targetPos: THREE.Vector3;
  targetYaw: number;
  overlayId: string;
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const nametagsLayer = document.getElementById('nametags-layer') as HTMLDivElement;
const hudEl = document.getElementById('hud') as HTMLDivElement;
const authOverlay = document.getElementById('auth-overlay') as HTMLDivElement;

const tabLogin = document.getElementById('tab-login') as HTMLButtonElement;
const tabRegister = document.getElementById('tab-register') as HTMLButtonElement;
const registerFields = document.getElementById('register-fields') as HTMLDivElement;
const loginFields = document.getElementById('login-fields') as HTMLDivElement;
const authForm = document.getElementById('auth-form') as HTMLFormElement;
const authError = document.getElementById('auth-error') as HTMLDivElement;
const authSubmit = document.getElementById('auth-submit') as HTMLButtonElement;

const inputUsername = document.getElementById('input-username') as HTMLInputElement;
const inputEmail = document.getElementById('input-email') as HTMLInputElement;
const inputIdentifier = document.getElementById('input-identifier') as HTMLInputElement;
const inputPassword = document.getElementById('input-password') as HTMLInputElement;
const inputHeadwear = document.getElementById('input-headwear') as HTMLSelectElement;
const inputShirt = document.getElementById('input-shirt') as HTMLInputElement;

const hudUsername = document.getElementById('hud-username') as HTMLElement;
const hudZone = document.getElementById('hud-zone') as HTMLElement;
const hudBalance = document.getElementById('hud-balance') as HTMLElement;
const hudTime = document.getElementById('hud-time') as HTMLElement;
const hudPhase = document.getElementById('hud-phase') as HTMLElement;
const hudPrayer = document.getElementById('hud-prayer') as HTMLElement;
const hudWsStatus = document.getElementById('hud-ws-status') as HTMLElement;
const hudFps = document.getElementById('hud-fps') as HTMLElement;
const hudToast = document.getElementById('hud-toast') as HTMLDivElement;
const btnAvatarEditor = document.getElementById('btn-avatar-editor') as HTMLButtonElement;
const btnCameraMode = document.getElementById('btn-camera-mode') as HTMLButtonElement;
const btnLogout = document.getElementById('btn-logout') as HTMLButtonElement;
const joystickZone = document.getElementById('joystick-zone') as HTMLElement;
const joystickThumb = document.getElementById('joystick-thumb') as HTMLElement;

const zoneActivityPrompt = document.getElementById('zone-activity-prompt') as HTMLButtonElement;
const zonePromptLabel = document.getElementById('zone-prompt-label') as HTMLElement;
const activityModal = document.getElementById('activity-modal') as HTMLDivElement;
const activityZoneTitle = document.getElementById('activity-zone-title') as HTMLElement;
const activityZoneBalance = document.getElementById('activity-zone-balance') as HTMLElement;
const activityList = document.getElementById('activity-list') as HTMLDivElement;
const activityHistory = document.getElementById('activity-history') as HTMLDivElement;
const btnKosAvatar = document.getElementById('btn-kos-avatar') as HTMLButtonElement;
const btnToggleHistory = document.getElementById('btn-toggle-history') as HTMLButtonElement;
const activityModalClose = document.getElementById('activity-modal-close') as HTMLButtonElement;

const avatarModal = document.getElementById('avatar-modal') as HTMLDivElement;
const avatarPreviewCanvas = document.getElementById('avatar-preview-canvas') as HTMLCanvasElement;
const avatarModalClose = document.getElementById('avatar-modal-close') as HTMLButtonElement;
const btnAvatarCancel = document.getElementById('btn-avatar-cancel') as HTMLButtonElement;
const btnAvatarSave = document.getElementById('btn-avatar-save') as HTMLButtonElement;
const btnAvatarRandom = document.getElementById('btn-avatar-random') as HTMLButtonElement;
const headwearBtns = document.querySelectorAll<HTMLButtonElement>('#avatar-headwear-tabs .hw-btn');

const avSkinPicker = document.getElementById('av-skin-picker') as HTMLInputElement;
const avHairPicker = document.getElementById('av-hair-picker') as HTMLInputElement;
const avShirtPicker = document.getElementById('av-shirt-picker') as HTMLInputElement;
const avPantsPicker = document.getElementById('av-pants-picker') as HTMLInputElement;
const avShoePicker = document.getElementById('av-shoe-picker') as HTMLInputElement;

const avSkinSwatches = document.getElementById('av-skin-swatches') as HTMLDivElement;
const avHairSwatches = document.getElementById('av-hair-swatches') as HTMLDivElement;
const avShirtSwatches = document.getElementById('av-shirt-swatches') as HTMLDivElement;
const avPantsSwatches = document.getElementById('av-pants-swatches') as HTMLDivElement;
const avShoeSwatches = document.getElementById('av-shoe-swatches') as HTMLDivElement;

const npcPromptBtn = document.getElementById('npc-interact-prompt') as HTMLButtonElement;
const npcPromptLabel = document.getElementById('npc-prompt-label') as HTMLElement;
const npcDialogModal = document.getElementById('npc-dialog-modal') as HTMLDivElement;
const npcDialogName = document.getElementById('npc-dialog-name') as HTMLElement;
const npcDialogRole = document.getElementById('npc-dialog-role') as HTMLElement;
const npcDialogText = document.getElementById('npc-dialog-text') as HTMLElement;
const npcDialogOptions = document.getElementById('npc-dialog-options') as HTMLDivElement;
const npcDialogClose = document.getElementById('npc-dialog-close') as HTMLButtonElement;

const chatChannelBtns = document.querySelectorAll<HTMLButtonElement>('.chat-ch-btn');
const btnChatToggle = document.getElementById('btn-chat-toggle') as HTMLButtonElement;
const chatBody = document.getElementById('chat-body') as HTMLDivElement;
const chatMessages = document.getElementById('chat-messages') as HTMLDivElement;
const chatForm = document.getElementById('chat-form') as HTMLFormElement;
const chatDmTarget = document.getElementById('chat-dm-target') as HTMLInputElement;
const chatInput = document.getElementById('chat-input') as HTMLInputElement;
const emoteBtns = document.querySelectorAll<HTMLButtonElement>('.emote-btn');

const worldScene = new WorldScene(canvas);
const bubbleOverlay = new BubbleOverlay(nametagsLayer, worldScene);
const npcManager = new NpcManager(worldScene.scene, bubbleOverlay);
const dialogueProvider = new RuleBasedDialogueProvider();
const avatarPreview = new AvatarPreview(avatarPreviewCanvas);
const controller = new PlayerController(
  canvas,
  joystickZone,
  joystickThumb,
  worldScene.getBuildingColliders()
);
const network = new NetworkClient();

let authMode: 'login' | 'register' = 'login';
let activePlayer: PublicPlayerInfo | null = null;
let localAvatar: AvatarMesh | null = null;
let localOverlayId: string | null = null;
let worldEpochMs = Date.UTC(2026, 0, 1, 0, 0, 0);
let serverTimeOffsetMs = 0;

let activeChannel: ChatChannel = 'proximity';
let chatCollapsed = false;
let nearestNpc: NpcDefinition | null = null;
let talkingNpc: NpcDefinition | null = null;
let activeZone: ZoneId = 'alun-alun';
let openActivityZone: ZoneId | null = null;
let isAvatarModalOpen = false;
let draftAvatar: AvatarConfig | null = null;
let toastTimerId: number | null = null;

const activityCooldowns = new Map<ActivityId, number>();
const remotePlayers = new Map<number, RemoteAvatarEntry>();

preloadAllAssets()
  .then((assets) => {
    worldScene.applyLoadedAssets(assets);
    npcManager.refreshMeshes();
    if (activePlayer) {
      rebuildLocalAvatar(activePlayer.avatar);
    }
    for (const entry of remotePlayers.values()) {
      const oldPos = entry.mesh.group.position.clone();
      const oldYaw = entry.mesh.group.rotation.y;
      worldScene.scene.remove(entry.mesh.group);
      entry.mesh.dispose();
      const nextMesh = new AvatarMesh(entry.snapshot.avatar);
      nextMesh.group.position.copy(oldPos);
      nextMesh.group.rotation.y = oldYaw;
      worldScene.scene.add(nextMesh.group);
      entry.mesh = nextMesh;
    }
    if (isAvatarModalOpen && draftAvatar) {
      avatarPreview.setConfig(draftAvatar);
    }
  })
  .catch((err) => {
    console.error('Gagal memuat aset 3D Blender, tetap memakai fallback:', err);
  });

function setAuthMode(mode: 'login' | 'register'): void {
  authMode = mode;
  tabLogin.classList.toggle('active', mode === 'login');
  tabRegister.classList.toggle('active', mode === 'register');
  registerFields.classList.toggle('hidden', mode === 'login');
  loginFields.classList.toggle('hidden', mode === 'register');
  authSubmit.textContent = mode === 'login' ? 'Masuk ke Distrik 1' : 'Daftar & Masuk Kota';
  authError.classList.add('hidden');
}

tabLogin.addEventListener('click', () => setAuthMode('login'));
tabRegister.addEventListener('click', () => setAuthMode('register'));

function showToast(text: string, isError = false): void {
  if (toastTimerId !== null) {
    window.clearTimeout(toastTimerId);
  }
  hudToast.textContent = text;
  hudToast.className = isError ? 'hud-toast toast-error' : 'hud-toast';
  toastTimerId = window.setTimeout(() => {
    hudToast.classList.add('hidden');
    toastTimerId = null;
  }, 3200);
}

function appendChatLine(cssClass: string, tag: string, text: string): void {
  const line = document.createElement('div');
  line.className = `chat-line ${cssClass}`;
  if (tag) {
    const tagSpan = document.createElement('strong');
    tagSpan.className = 'chat-tag';
    tagSpan.textContent = `${tag}: `;
    line.appendChild(tagSpan);
  }
  line.appendChild(document.createTextNode(text));
  chatMessages.appendChild(line);
  while (chatMessages.children.length > 60) {
    chatMessages.firstElementChild?.remove();
  }
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function applyNeedsToDom(balance: number, needs: PlayerNeeds): void {
  if (activePlayer) {
    activePlayer.state.balance = balance;
    activePlayer.state.needs = needs;
  }

  const formattedBal = `Rp ${balance.toLocaleString('id-ID')}`;
  hudBalance.textContent = formattedBal;
  activityZoneBalance.textContent = formattedBal;

  const entries: Array<[keyof PlayerNeeds, string, string]> = [
    ['hunger', 'bar-hunger', 'mob-hunger'],
    ['thirst', 'bar-thirst', 'mob-thirst'],
    ['energy', 'bar-energy', 'mob-energy'],
    ['spiritual', 'bar-spiritual', 'mob-spiritual'],
    ['mood', 'bar-mood', 'mob-mood']
  ];

  for (const [key, barId, mobId] of entries) {
    const val = Math.round(needs[key]);
    const barEl = document.getElementById(barId);
    if (barEl) {
      barEl.style.width = `${val}%`;
      barEl.className = val < 25 ? 'need-crit' : val < 50 ? 'need-warn' : '';
    }
    const mobEl = document.getElementById(mobId);
    if (mobEl) {
      mobEl.textContent = String(val);
    }
  }
}

function boostLocalMood(amount: number): void {
  if (!activePlayer) return;
  const nextNeeds: PlayerNeeds = {
    ...activePlayer.state.needs,
    mood: Math.min(100, activePlayer.state.needs.mood + amount)
  };
  applyNeedsToDom(activePlayer.state.balance, nextNeeds);
}

function rebuildLocalAvatar(config: AvatarConfig): void {
  if (localAvatar) {
    worldScene.scene.remove(localAvatar.group);
    localAvatar.dispose();
  }
  localAvatar = new AvatarMesh(config);
  localAvatar.group.position.copy(controller.position);
  localAvatar.group.rotation.y = controller.yaw;
  worldScene.scene.add(localAvatar.group);
}

function renderSwatchGroup(
  container: HTMLDivElement,
  colors: ReadonlyArray<string>,
  selectedColor: string,
  onSelect: (hex: string) => void
): void {
  container.innerHTML = '';
  for (const hex of colors) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = hex.toLowerCase() === selectedColor.toLowerCase() ? 'swatch-btn active' : 'swatch-btn';
    btn.style.backgroundColor = hex;
    btn.title = hex;
    btn.addEventListener('click', () => onSelect(hex));
    container.appendChild(btn);
  }
}

function syncAvatarEditorControls(): void {
  if (!draftAvatar) return;
  const draft = draftAvatar;

  headwearBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.headwear === draft.headwear);
  });

  avSkinPicker.value = draft.skinColor;
  avHairPicker.value = draft.hairColor;
  avShirtPicker.value = draft.shirtColor;
  avPantsPicker.value = draft.pantsColor;
  avShoePicker.value = draft.shoeColor;

  renderSwatchGroup(avSkinSwatches, AVATAR_PRESETS.skin, draft.skinColor, (hex) => {
    draft.skinColor = hex;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draft);
  });
  renderSwatchGroup(avHairSwatches, AVATAR_PRESETS.hair, draft.hairColor, (hex) => {
    draft.hairColor = hex;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draft);
  });
  renderSwatchGroup(avShirtSwatches, AVATAR_PRESETS.shirt, draft.shirtColor, (hex) => {
    draft.shirtColor = hex;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draft);
  });
  renderSwatchGroup(avPantsSwatches, AVATAR_PRESETS.pants, draft.pantsColor, (hex) => {
    draft.pantsColor = hex;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draft);
  });
  renderSwatchGroup(avShoeSwatches, AVATAR_PRESETS.shoe, draft.shoeColor, (hex) => {
    draft.shoeColor = hex;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draft);
  });
}

function openAvatarModal(): void {
  if (!activePlayer) return;
  closeNpcDialog();
  closeActivityModal();
  draftAvatar = { ...activePlayer.avatar };
  isAvatarModalOpen = true;
  syncAvatarEditorControls();
  avatarModal.classList.remove('hidden');
  avatarPreview.start(draftAvatar);
}

function closeAvatarModal(): void {
  isAvatarModalOpen = false;
  draftAvatar = null;
  avatarPreview.stop();
  avatarModal.classList.add('hidden');
}

function formatEffectsSummary(act: ActivityDefinition): string {
  const labels: Record<keyof PlayerNeeds, string> = {
    hunger: 'Lapar',
    thirst: 'Haus',
    energy: 'Energi',
    spiritual: 'Ibadah',
    mood: 'Mood'
  };
  const parts: string[] = [];
  if (act.reward > 0) parts.push(`+Rp ${act.reward.toLocaleString('id-ID')}`);
  if (act.cost > 0) parts.push(`Biaya Rp ${act.cost.toLocaleString('id-ID')}`);

  for (const key of Object.keys(act.effects) as Array<keyof PlayerNeeds>) {
    const delta = act.effects[key];
    if (typeof delta === 'number' && delta !== 0) {
      parts.push(`${labels[key]} ${delta > 0 ? '+' : ''}${delta}`);
    }
  }
  return parts.join(' • ');
}

function closeActivityModal(): void {
  openActivityZone = null;
  activityModal.classList.add('hidden');
  activityHistory.classList.add('hidden');
}

function renderActivityCards(zone: ZoneId): void {
  const list = getActivitiesForZone(zone);
  activityList.innerHTML = '';

  const nowMs = Date.now();
  for (const act of list) {
    const card = document.createElement('div');
    card.className = 'activity-card';

    const info = document.createElement('div');
    info.className = 'activity-card-info';

    const title = document.createElement('div');
    title.className = 'activity-card-title';
    title.textContent = act.title;

    const desc = document.createElement('div');
    desc.className = 'activity-card-desc';
    desc.textContent = act.description;

    const meta = document.createElement('div');
    meta.className = 'activity-card-meta';
    meta.textContent = formatEffectsSummary(act);

    info.append(title, desc, meta);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-act-run';

    const readyAt = activityCooldowns.get(act.id) ?? 0;
    const remainSec = Math.max(0, Math.ceil((readyAt - nowMs) / 1000));
    if (remainSec > 0) {
      btn.disabled = true;
      btn.textContent = `Tunggu ${remainSec}s`;
    } else {
      btn.textContent = act.cost > 0 ? 'Beli' : act.reward > 0 ? 'Kerja' : 'Lakukan';
    }

    btn.addEventListener('click', async () => {
      const token = network.getSavedToken();
      if (!token || !activePlayer) return;
      btn.disabled = true;
      try {
        const res = await network.performActivity(
          token,
          act.id,
          controller.position.x,
          controller.position.z
        );
        activityCooldowns.set(act.id, res.cooldownUntilMs);
        applyNeedsToDom(res.balance, res.needs);
        showToast(res.message);
        if (openActivityZone) {
          renderActivityCards(openActivityZone);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Aktivitas gagal', true);
        if (openActivityZone) {
          renderActivityCards(openActivityZone);
        }
      }
    });

    card.append(info, btn);
    activityList.appendChild(card);
  }
}

function openActivityModal(zone: ZoneId): void {
  const list = getActivitiesForZone(zone);
  if (list.length === 0) return;
  closeNpcDialog();
  closeAvatarModal();
  openActivityZone = zone;
  activityZoneTitle.textContent = getZoneLabel(zone);
  btnKosAvatar.classList.toggle('hidden', zone !== 'kos');
  if (activePlayer) {
    activityZoneBalance.textContent = `Rp ${activePlayer.state.balance.toLocaleString('id-ID')}`;
  }
  activityHistory.classList.add('hidden');
  renderActivityCards(zone);
  zoneActivityPrompt.classList.add('hidden');
  activityModal.classList.remove('hidden');
}

function handleIncomingChat(msg: ChatMessagePayload): void {
  const tagPrefix =
    msg.channel === 'global'
      ? `[Global] ${msg.senderName}`
      : msg.channel === 'dm'
        ? `[DM ${msg.senderName} → ${msg.targetName ?? ''}]`
        : msg.senderName;
  appendChatLine(`ch-${msg.channel}`, tagPrefix, msg.text);

  if (msg.channel === 'proximity' || msg.channel === 'dm') {
    const variant = msg.channel === 'dm' ? 'dm' : 'player';
    if (activePlayer && msg.senderId === activePlayer.id && localOverlayId) {
      bubbleOverlay.showBubble(localOverlayId, msg.text, variant, 4800);
    } else if (remotePlayers.has(msg.senderId)) {
      bubbleOverlay.showBubble(`player:${msg.senderId}`, msg.text, variant, 4800);
    }
  }
}

function addOrUpdateRemotePlayer(snapshot: RemotePlayerSnapshot): void {
  if (remotePlayers.has(snapshot.id)) return;
  const mesh = new AvatarMesh(snapshot.avatar);
  mesh.group.position.set(snapshot.x, snapshot.y, snapshot.z);
  mesh.group.rotation.y = snapshot.yaw;
  worldScene.scene.add(mesh.group);

  const overlayId = `player:${snapshot.id}`;
  bubbleOverlay.register(overlayId, snapshot.username, false);
  bubbleOverlay.setPosition(overlayId, snapshot.x, snapshot.y + 2.1, snapshot.z);

  remotePlayers.set(snapshot.id, {
    snapshot,
    mesh,
    targetPos: new THREE.Vector3(snapshot.x, snapshot.y, snapshot.z),
    targetYaw: snapshot.yaw,
    overlayId
  });
}

function removeRemotePlayer(id: number): void {
  const entry = remotePlayers.get(id);
  if (!entry) return;
  worldScene.scene.remove(entry.mesh.group);
  entry.mesh.dispose();
  bubbleOverlay.unregister(entry.overlayId);
  remotePlayers.delete(id);
}

function closeNpcDialog(): void {
  talkingNpc = null;
  npcManager.setTalkingNpc(null);
  npcDialogModal.classList.add('hidden');
}

function openNpcDialog(npc: NpcDefinition): void {
  if (!activePlayer) return;
  closeActivityModal();
  closeAvatarModal();
  talkingNpc = npc;
  npcManager.setTalkingNpc(npc.id);

  const gameTime = computeGameTime(worldEpochMs, Date.now() + serverTimeOffsetMs);
  const turn = dialogueProvider.getGreeting({
    npc,
    playerName: activePlayer.username,
    playerZone: detectZone(controller.position.x, controller.position.z),
    playerNeeds: activePlayer.state.needs,
    gameTime
  });

  npcDialogName.textContent = npc.name;
  npcDialogRole.textContent = npc.roleLabel;
  npcDialogText.textContent = turn.greeting;
  npcDialogOptions.innerHTML = '';

  npcManager.showNpcBubble(npc.id, turn.greeting, 4600);

  for (const opt of turn.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'npc-opt-btn';
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      npcDialogText.textContent = opt.reply;
      if (localOverlayId) {
        bubbleOverlay.showBubble(localOverlayId, opt.label, 'player', 3400);
      }
      npcManager.showNpcBubble(npc.id, opt.reply, 4800);
      boostLocalMood(2);
    });
    npcDialogOptions.appendChild(btn);
  }

  npcPromptBtn.classList.add('hidden');
  npcDialogModal.classList.remove('hidden');
}

function clearWorldSession(): void {
  closeNpcDialog();
  closeActivityModal();
  closeAvatarModal();
  if (localAvatar) {
    worldScene.scene.remove(localAvatar.group);
    localAvatar.dispose();
    localAvatar = null;
  }
  if (localOverlayId) {
    bubbleOverlay.unregister(localOverlayId);
    localOverlayId = null;
  }
  for (const id of Array.from(remotePlayers.keys())) {
    removeRemotePlayer(id);
  }
  activePlayer = null;
  network.disconnectSocket();
}

function enterWorld(
  player: PublicPlayerInfo,
  token: string,
  serverTimeMs: number,
  epochMs: number
): void {
  clearWorldSession();
  activePlayer = player;
  worldEpochMs = epochMs;
  serverTimeOffsetMs = serverTimeMs - Date.now();

  controller.setInitialTransform(
    player.state.x,
    player.state.y,
    player.state.z,
    player.state.yaw
  );
  rebuildLocalAvatar(player.avatar);
  localOverlayId = `local:${player.id}`;
  bubbleOverlay.register(localOverlayId, player.username, false);

  hudUsername.textContent = player.username;
  hudZone.textContent = getZoneLabel(player.state.zone);
  applyNeedsToDom(player.state.balance, player.state.needs);

  chatMessages.innerHTML = '';
  appendChatLine(
    'ch-system',
    '',
    'Selamat datang! Klik Avatar di atas untuk ubah gaya, F untuk aktivitas zona, E untuk ngobrol NPC.'
  );

  authOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');

  network.connectSocket(token, {
    onStatusChange: (online) => {
      hudWsStatus.textContent = online ? 'Online' : 'Offline';
      hudWsStatus.className = `ws-pill ${online ? 'online' : 'offline'}`;
    },
    onClockSync: (srvMs, epMs) => {
      worldEpochMs = epMs;
      serverTimeOffsetMs = srvMs - Date.now();
    },
    onWorldPlayers: (players) => {
      for (const peer of players) {
        addOrUpdateRemotePlayer(peer);
      }
    },
    onPlayerJoined: (peer) => {
      addOrUpdateRemotePlayer(peer);
    },
    onPlayerMoved: (msg) => {
      const entry = remotePlayers.get(msg.id);
      if (!entry) return;
      entry.targetPos.set(msg.x, msg.y, msg.z);
      entry.targetYaw = msg.yaw;
      entry.snapshot.anim = msg.anim;
    },
    onPlayerLeft: (id) => {
      removeRemotePlayer(id);
    },
    onChatReceive: (msg) => {
      handleIncomingChat(msg);
    },
    onChatError: (errText) => {
      appendChatLine('ch-system', '', errText);
    },
    onPlayerEmote: (msg) => {
      const bubbleText = EMOTE_META[msg.emote]?.bubble;
      if (!bubbleText) return;
      if (activePlayer && msg.id === activePlayer.id && localOverlayId) {
        bubbleOverlay.showBubble(localOverlayId, bubbleText, 'emote', 3600);
      } else if (remotePlayers.has(msg.id)) {
        bubbleOverlay.showBubble(`player:${msg.id}`, bubbleText, 'emote', 3600);
      }
    },
    onPlayerState: (balance, needs) => {
      applyNeedsToDom(balance, needs);
    },
    onPlayerAction: (msg) => {
      if (activePlayer && msg.id === activePlayer.id && localOverlayId) {
        bubbleOverlay.showBubble(localOverlayId, msg.bubbleText, 'emote', 4200);
      } else if (remotePlayers.has(msg.id)) {
        bubbleOverlay.showBubble(`player:${msg.id}`, msg.bubbleText, 'emote', 4200);
      }
    },
    onPlayerAvatar: (id, avatar) => {
      const entry = remotePlayers.get(id);
      if (!entry) return;
      entry.snapshot.avatar = avatar;
      const oldPos = entry.mesh.group.position.clone();
      const oldYaw = entry.mesh.group.rotation.y;
      worldScene.scene.remove(entry.mesh.group);
      entry.mesh.dispose();
      const nextMesh = new AvatarMesh(avatar);
      nextMesh.group.position.copy(oldPos);
      nextMesh.group.rotation.y = oldYaw;
      worldScene.scene.add(nextMesh.group);
      entry.mesh = nextMesh;
    }
  });
}

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.classList.add('hidden');
  authSubmit.disabled = true;

  try {
    if (authMode === 'register') {
      const res = await network.register({
        username: inputUsername.value.trim(),
        email: inputEmail.value.trim(),
        password: inputPassword.value,
        avatar: {
          headwear: inputHeadwear.value as HeadwearStyle,
          shirtColor: inputShirt.value
        }
      });
      enterWorld(res.player, res.token, res.serverTimeMs, res.worldEpochMs);
    } else {
      const res = await network.login({
        identifier: inputIdentifier.value.trim(),
        password: inputPassword.value
      });
      enterWorld(res.player, res.token, res.serverTimeMs, res.worldEpochMs);
    }
  } catch (err) {
    authError.textContent = err instanceof Error ? err.message : 'Terjadi kesalahan';
    authError.classList.remove('hidden');
  } finally {
    authSubmit.disabled = false;
  }
});

btnAvatarEditor.addEventListener('click', () => {
  if (isAvatarModalOpen) {
    closeAvatarModal();
  } else {
    openAvatarModal();
  }
});

btnKosAvatar.addEventListener('click', () => {
  openAvatarModal();
});

avatarModalClose.addEventListener('click', () => closeAvatarModal());
btnAvatarCancel.addEventListener('click', () => closeAvatarModal());

headwearBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!draftAvatar) return;
    draftAvatar.headwear = btn.dataset.headwear as HeadwearStyle;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draftAvatar);
  });
});

const bindColorInput = (
  el: HTMLInputElement,
  key: 'skinColor' | 'hairColor' | 'shirtColor' | 'pantsColor' | 'shoeColor'
): void => {
  el.addEventListener('input', () => {
    if (!draftAvatar) return;
    draftAvatar[key] = el.value;
    syncAvatarEditorControls();
    avatarPreview.setConfig(draftAvatar);
  });
};

bindColorInput(avSkinPicker, 'skinColor');
bindColorInput(avHairPicker, 'hairColor');
bindColorInput(avShirtPicker, 'shirtColor');
bindColorInput(avPantsPicker, 'pantsColor');
bindColorInput(avShoePicker, 'shoeColor');

btnAvatarRandom.addEventListener('click', () => {
  const pick = <T>(arr: ReadonlyArray<T>): T => arr[Math.floor(Math.random() * arr.length)]!;
  const headwears: ReadonlyArray<HeadwearStyle> = ['hair', 'hijab', 'peci'];
  draftAvatar = {
    headwear: pick(headwears),
    skinColor: pick(AVATAR_PRESETS.skin),
    hairColor: pick(AVATAR_PRESETS.hair),
    shirtColor: pick(AVATAR_PRESETS.shirt),
    pantsColor: pick(AVATAR_PRESETS.pants),
    shoeColor: pick(AVATAR_PRESETS.shoe)
  };
  syncAvatarEditorControls();
  avatarPreview.setConfig(draftAvatar);
});

btnAvatarSave.addEventListener('click', async () => {
  const token = network.getSavedToken();
  if (!token || !activePlayer || !draftAvatar) return;
  btnAvatarSave.disabled = true;
  try {
    const res = await network.updateAvatar(token, draftAvatar);
    activePlayer.avatar = res.avatar;
    rebuildLocalAvatar(res.avatar);
    closeAvatarModal();
    showToast('Tampilan avatar disimpan!');
    if (localOverlayId) {
      bubbleOverlay.showBubble(localOverlayId, '✨ Tampilan baru!', 'emote', 3600);
    }
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Gagal menyimpan avatar', true);
  } finally {
    btnAvatarSave.disabled = false;
  }
});

btnCameraMode.addEventListener('click', () => {
  const mode = controller.toggleCameraMode();
  btnCameraMode.textContent = mode === 'third-person' ? 'Kamera: Third-Person' : 'Kamera: Orbit';
});

btnLogout.addEventListener('click', async () => {
  const token = network.getSavedToken();
  if (token && activePlayer) {
    try {
      await network.savePosition(
        token,
        controller.position.x,
        controller.position.y,
        controller.position.z,
        controller.yaw
      );
    } catch {
      // abaikan gagal simpan saat logout
    }
  }
  network.clearToken();
  clearWorldSession();
  hudEl.classList.add('hidden');
  authOverlay.classList.remove('hidden');
});

zoneActivityPrompt.addEventListener('click', () => {
  if (activeZone !== 'jalan') {
    openActivityModal(activeZone);
  }
});

activityModalClose.addEventListener('click', () => {
  closeActivityModal();
});

btnToggleHistory.addEventListener('click', async () => {
  if (!activityHistory.classList.contains('hidden')) {
    activityHistory.classList.add('hidden');
    return;
  }
  const token = network.getSavedToken();
  if (!token) return;
  activityHistory.textContent = 'Memuat riwayat...';
  activityHistory.classList.remove('hidden');
  try {
    const data = await network.getTransactions(token);
    applyNeedsToDom(data.balance, data.needs);
    activityHistory.innerHTML = '';
    if (data.transactions.length === 0) {
      activityHistory.textContent = 'Belum ada riwayat transaksi.';
      return;
    }
    for (const tx of data.transactions) {
      const row = document.createElement('div');
      row.className = 'tx-row';
      const note = document.createElement('span');
      note.textContent = tx.note;
      const amt = document.createElement('span');
      amt.className = tx.amount >= 0 ? 'tx-pos' : 'tx-neg';
      amt.textContent = `${tx.amount >= 0 ? '+' : '-'}Rp ${Math.abs(tx.amount).toLocaleString('id-ID')}`;
      row.append(note, amt);
      activityHistory.appendChild(row);
    }
  } catch (err) {
    activityHistory.textContent = err instanceof Error ? err.message : 'Gagal memuat riwayat';
  }
});

npcPromptBtn.addEventListener('click', () => {
  if (nearestNpc) {
    openNpcDialog(nearestNpc);
  }
});

npcDialogClose.addEventListener('click', () => {
  closeNpcDialog();
});

window.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
  ) {
    return;
  }
  if (e.code === 'KeyE' && activePlayer && nearestNpc && !talkingNpc && !isAvatarModalOpen) {
    e.preventDefault();
    openNpcDialog(nearestNpc);
  } else if (
    e.code === 'KeyF' &&
    activePlayer &&
    activeZone !== 'jalan' &&
    !openActivityZone &&
    !isAvatarModalOpen
  ) {
    e.preventDefault();
    openActivityModal(activeZone);
  } else if (e.code === 'Escape') {
    if (talkingNpc) closeNpcDialog();
    if (openActivityZone) closeActivityModal();
    if (isAvatarModalOpen) closeAvatarModal();
  }
});

chatChannelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const ch = btn.dataset.channel as ChatChannel;
    activeChannel = ch;
    chatChannelBtns.forEach((b) => b.classList.toggle('active', b === btn));
    chatDmTarget.classList.toggle('hidden', ch !== 'dm');
  });
});

btnChatToggle.addEventListener('click', () => {
  chatCollapsed = !chatCollapsed;
  chatBody.classList.toggle('hidden', chatCollapsed);
  btnChatToggle.textContent = chatCollapsed ? 'Buka Chat' : 'Sembunyikan';
});

emoteBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const emote = btn.dataset.emote as EmoteId;
    if (!activePlayer || !emote) return;
    network.sendEmote(emote);
    boostLocalMood(1);
  });
});

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!activePlayer) return;
  const text = chatInput.value.trim();
  if (!text) return;

  if (activeChannel === 'dm') {
    const target = chatDmTarget.value.trim();
    if (!target) {
      appendChatLine('ch-system', '', 'Isi username tujuan DM terlebih dahulu.');
      return;
    }
    network.sendChat('dm', text, target);
  } else {
    network.sendChat(activeChannel, text);
  }

  chatInput.value = '';
  boostLocalMood(1);
});

// Auto-login bila token tersimpan masih valid
const savedToken = network.getSavedToken();
if (savedToken) {
  network
    .me(savedToken)
    .then((res) => {
      enterWorld(res.player, savedToken, res.serverTimeMs, res.worldEpochMs);
    })
    .catch(() => {
      network.clearToken();
    });
}

let lastFrameMs = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;
let wasMovingLastFrame = false;
let lastCooldownRefreshMs = 0;

function animate(nowMs: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  fpsAccum += dt;
  fpsFrames += 1;
  if (fpsAccum >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAccum);
    hudFps.textContent = `${fps} FPS`;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  const serverNowMs = Date.now() + serverTimeOffsetMs;
  const gameTime = computeGameTime(worldEpochMs, serverNowMs);
  worldScene.updateTrafficLights(serverNowMs);

  if (activePlayer && localAvatar) {
    controller.update(dt, worldScene.camera);
    localAvatar.group.position.copy(controller.position);
    localAvatar.group.rotation.y = controller.yaw;
    localAvatar.updateAnimation(dt, controller.isMoving);

    if (controller.isMoving || wasMovingLastFrame) {
      network.sendMove(
        controller.position.x,
        controller.position.y,
        controller.position.z,
        controller.yaw,
        controller.isMoving ? 'walk' : 'idle'
      );
    }
    wasMovingLastFrame = controller.isMoving;

    activeZone = detectZone(controller.position.x, controller.position.z);
    hudZone.textContent = getZoneLabel(activeZone);
    hudTime.textContent = gameTime.formattedClock;
    hudPhase.textContent = gameTime.phase;
    hudPrayer.textContent = `Berikutnya: ${gameTime.nextPrayer}`;

    // Prompt aktivitas zona [F]
    const zoneActivities = getActivitiesForZone(activeZone);
    if (zoneActivities.length > 0 && !openActivityZone && !talkingNpc && !isAvatarModalOpen) {
      zonePromptLabel.textContent = `Aktivitas: ${getZoneLabel(activeZone)}`;
      zoneActivityPrompt.classList.remove('hidden');
    } else {
      zoneActivityPrompt.classList.add('hidden');
    }

    if (openActivityZone && openActivityZone !== activeZone) {
      closeActivityModal();
    } else if (openActivityZone && nowMs - lastCooldownRefreshMs >= 1000) {
      lastCooldownRefreshMs = nowMs;
      renderActivityCards(openActivityZone);
    }

    if (localOverlayId) {
      bubbleOverlay.setPosition(
        localOverlayId,
        controller.position.x,
        controller.position.y + 2.1,
        controller.position.z
      );
    }

    for (const entry of remotePlayers.values()) {
      entry.mesh.group.position.lerp(entry.targetPos, Math.min(1, dt * 10));
      entry.mesh.group.rotation.y = entry.targetYaw;
      entry.mesh.updateAnimation(dt, entry.snapshot.anim === 'walk');
      bubbleOverlay.setPosition(
        entry.overlayId,
        entry.mesh.group.position.x,
        entry.mesh.group.position.y + 2.1,
        entry.mesh.group.position.z
      );
    }

    npcManager.update(dt, nowMs, worldEpochMs, serverNowMs, controller.position);

    nearestNpc = npcManager.findNearestNpc(controller.position, 4.2);
    if (nearestNpc && !talkingNpc && !openActivityZone && !isAvatarModalOpen) {
      npcPromptLabel.textContent = `Ngobrol dengan ${nearestNpc.name}`;
      npcPromptBtn.classList.remove('hidden');
    } else {
      npcPromptBtn.classList.add('hidden');
    }

    if (talkingNpc) {
      const stillNear = npcManager.findNearestNpc(controller.position, 7.5);
      if (!stillNear || stillNear.id !== talkingNpc.id) {
        closeNpcDialog();
      }
    }

    bubbleOverlay.update(nowMs, controller.position);
    worldScene.updateDayNight(gameTime, controller.position);
  } else {
    const orbitAngle = nowMs * 0.00018;
    const focus = new THREE.Vector3(0, 0, 0);
    worldScene.camera.position.set(Math.cos(orbitAngle) * 34, 20, Math.sin(orbitAngle) * 34);
    worldScene.camera.lookAt(0, 2, 0);
    npcManager.update(dt, nowMs, worldEpochMs, serverNowMs, focus);
    bubbleOverlay.update(nowMs, focus);
    worldScene.updateDayNight(gameTime, focus);
  }

  worldScene.render();
}

requestAnimationFrame(animate);
