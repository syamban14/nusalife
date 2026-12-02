import './styles/main.css';
import * as THREE from 'three';
import {
  computeGameTime,
  detectZone,
  getZoneLabel,
  type HeadwearStyle,
  type PublicPlayerInfo,
  type RemotePlayerSnapshot
} from '@nusalife/shared';
import { AvatarMesh } from './game/AvatarMesh';
import { NetworkClient } from './game/NetworkClient';
import { PlayerController } from './game/PlayerController';
import { WorldScene } from './game/WorldScene';

interface RemoteAvatarEntry {
  snapshot: RemotePlayerSnapshot;
  mesh: AvatarMesh;
  targetPos: THREE.Vector3;
  targetYaw: number;
  tagEl: HTMLDivElement;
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

const worldScene = new WorldScene(canvas);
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
let localTagEl: HTMLDivElement | null = null;
let worldEpochMs = Date.UTC(2026, 0, 1, 0, 0, 0);
let serverTimeOffsetMs = 0;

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

function createTagElement(label: string): HTMLDivElement {
  const tag = document.createElement('div');
  tag.className = 'nametag';
  tag.textContent = label;
  nametagsLayer.appendChild(tag);
  return tag;
}

function addOrUpdateRemotePlayer(snapshot: RemotePlayerSnapshot): void {
  if (remotePlayers.has(snapshot.id)) return;
  const mesh = new AvatarMesh(snapshot.avatar);
  mesh.group.position.set(snapshot.x, snapshot.y, snapshot.z);
  mesh.group.rotation.y = snapshot.yaw;
  worldScene.scene.add(mesh.group);

  const tagEl = createTagElement(snapshot.username);
  remotePlayers.set(snapshot.id, {
    snapshot,
    mesh,
    targetPos: new THREE.Vector3(snapshot.x, snapshot.y, snapshot.z),
    targetYaw: snapshot.yaw,
    tagEl
  });
}

function removeRemotePlayer(id: number): void {
  const entry = remotePlayers.get(id);
  if (!entry) return;
  worldScene.scene.remove(entry.mesh.group);
  entry.tagEl.remove();
  remotePlayers.delete(id);
}

function clearWorldSession(): void {
  if (localAvatar) {
    worldScene.scene.remove(localAvatar.group);
    localAvatar = null;
  }
  if (localTagEl) {
    localTagEl.remove();
    localTagEl = null;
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
  localTagEl = createTagElement(player.username);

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

function updateTagPosition(tagEl: HTMLDivElement, worldPos: THREE.Vector3): void {
  const pos = worldScene.projectToScreen(worldPos);
  if (!pos.visible) {
    tagEl.style.display = 'none';
    return;
  }
  tagEl.style.display = 'block';
  tagEl.style.left = `${pos.x}px`;
  tagEl.style.top = `${pos.y}px`;
}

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

  const gameTime = computeGameTime(worldEpochMs, Date.now() + serverTimeOffsetMs);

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

    if (localTagEl) {
      updateTagPosition(
        localTagEl,
        new THREE.Vector3(controller.position.x, controller.position.y + 2.1, controller.position.z)
      );
    }

    for (const entry of remotePlayers.values()) {
      entry.mesh.group.position.lerp(entry.targetPos, Math.min(1, dt * 10));
      entry.mesh.group.rotation.y = entry.targetYaw;
      entry.mesh.updateAnimation(dt, entry.snapshot.anim === 'walk');
      updateTagPosition(
        entry.tagEl,
        new THREE.Vector3(
          entry.mesh.group.position.x,
          entry.mesh.group.position.y + 2.1,
          entry.mesh.group.position.z
        )
      );
    }

    worldScene.updateDayNight(gameTime, controller.position);
  } else {
    // Kamera preview berputar lembut di atas Alun-Alun saat di modal auth
    const orbitAngle = nowMs * 0.00018;
    worldScene.camera.position.set(Math.cos(orbitAngle) * 34, 20, Math.sin(orbitAngle) * 34);
    worldScene.camera.lookAt(0, 2, 0);
    worldScene.updateDayNight(gameTime, new THREE.Vector3(0, 0, 0));
  }

  worldScene.render();
}

requestAnimationFrame(animate);
