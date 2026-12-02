import './styles/main.css';
import * as THREE from 'three';
import {
  EMOTE_META,
  RuleBasedDialogueProvider,
  computeGameTime,
  detectZone,
  getZoneLabel,
  type ChatChannel,
  type ChatMessagePayload,
  type EmoteId,
  type HeadwearStyle,
  type NpcDefinition,
  type PublicPlayerInfo,
  type RemotePlayerSnapshot
} from '@nusalife/shared';
import { AvatarMesh } from './game/AvatarMesh';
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
const btnCameraMode = document.getElementById('btn-camera-mode') as HTMLButtonElement;
const btnLogout = document.getElementById('btn-logout') as HTMLButtonElement;
const joystickZone = document.getElementById('joystick-zone') as HTMLElement;
const joystickThumb = document.getElementById('joystick-thumb') as HTMLElement;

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

const remotePlayers = new Map<number, RemoteAvatarEntry>();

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

function boostLocalMood(amount: number): void {
  if (!activePlayer) return;
  activePlayer.state.needs.mood = Math.min(100, activePlayer.state.needs.mood + amount);
  updateNeedsUi(activePlayer);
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
  if (localAvatar) {
    worldScene.scene.remove(localAvatar.group);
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

function updateNeedsUi(player: PublicPlayerInfo): void {
  const { hunger, thirst, energy, spiritual, mood } = player.state.needs;
  (document.getElementById('bar-hunger') as HTMLElement).style.width = `${hunger}%`;
  (document.getElementById('bar-thirst') as HTMLElement).style.width = `${thirst}%`;
  (document.getElementById('bar-energy') as HTMLElement).style.width = `${energy}%`;
  (document.getElementById('bar-spiritual') as HTMLElement).style.width = `${spiritual}%`;
  (document.getElementById('bar-mood') as HTMLElement).style.width = `${mood}%`;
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

  localAvatar = new AvatarMesh(player.avatar);
  worldScene.scene.add(localAvatar.group);
  localOverlayId = `local:${player.id}`;
  bubbleOverlay.register(localOverlayId, player.username, false);

  controller.setInitialTransform(
    player.state.x,
    player.state.y,
    player.state.z,
    player.state.yaw
  );

  hudUsername.textContent = player.username;
  hudBalance.textContent = `Rp ${player.state.balance.toLocaleString('id-ID')}`;
  hudZone.textContent = getZoneLabel(player.state.zone);
  updateNeedsUi(player);

  chatMessages.innerHTML = '';
  appendChatLine(
    'ch-system',
    '',
    'Selamat datang di Distrik 1! Dekati NPC lalu tekan E untuk ngobrol.'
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
  if (e.code === 'KeyE' && activePlayer && nearestNpc && !talkingNpc) {
    e.preventDefault();
    openNpcDialog(nearestNpc);
  } else if (e.code === 'Escape' && talkingNpc) {
    closeNpcDialog();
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

    const currentZone = detectZone(controller.position.x, controller.position.z);
    hudZone.textContent = getZoneLabel(currentZone);
    hudTime.textContent = gameTime.formattedClock;
    hudPhase.textContent = gameTime.phase;
    hudPrayer.textContent = `Berikutnya: ${gameTime.nextPrayer}`;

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

    // Cek NPC terdekat untuk tombol/prompt interaksi
    nearestNpc = npcManager.findNearestNpc(controller.position, 4.2);
    if (nearestNpc && !talkingNpc) {
      npcPromptLabel.textContent = `Ngobrol dengan ${nearestNpc.name}`;
      npcPromptBtn.classList.remove('hidden');
    } else {
      npcPromptBtn.classList.add('hidden');
    }

    // Tutup dialog otomatis bila pemain menjauh > 7.5m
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
