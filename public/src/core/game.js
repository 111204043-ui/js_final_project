import * as THREE from 'three';
import { buildStreet } from '../lobby_street/scene.js';
import { Collision } from '../lobby_street/collision.js';
import { Player } from '../lobby_street/player.js';
import { FollowCamera } from '../lobby_street/camera.js';
import { NpcSystem } from '../lobby_street/npc.js';
import { Traffic } from '../lobby_street/traffic.js';
import { Input } from './input.js';
import { GameState } from './game-state.js';
import { LevelManager } from '../systems/level-manager.js';
import { createSnapshot, restoreSnapshot } from '../systems/state-manager.js';
import { LevelBridge } from '../../shared/level-bridge-module.js';
import { applyLook } from './look.js'; // 畫面風格層（雨停的傍晚＋去塑膠感），刪掉這行和下面 applyLook 那行就回到原本畫面

// 主場景入口。每次載入（含從關卡返回）都會完整重新初始化 Three.js，
// 再從 LevelBridge 讀取快照與關卡結果，不依賴任何跳轉前的 JavaScript 物件。

// ---------- 1. 初始化 Three.js ----------
const root = document.getElementById('game-root');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd3f0);
scene.fog = new THREE.Fog(0x9fd3f0, 90, 190);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 250); // near 取 0.3：提高深度精度，減少共面閃爍

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
root.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f7a, 0.85));
const sun = new THREE.DirectionalLight(0xfff2d6, 1.0);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 140 });
scene.add(sun);

const world = buildStreet(scene);
const collision = new Collision(world);
const input = new Input();
const player = new Player(collision);
player.addTo(scene);
collision.agents.push(player);
const npcs = new NpcSystem(scene, collision);
const followCam = new FollowCamera(camera, collision);
const gameState = new GameState();
const levels = new LevelManager({ scene, world, collision });
applyLook({ scene, renderer, camera, sun, followCam });

// 被車撞到：回到最近一次站在人行道上的位置
const lastSafe = { x: 0, y: 0, z: 0, heading: 0 };
let invulnerableUntil = 0;
const flashEl = document.getElementById('flash');
function onVehicleHit() {
  const now = performance.now();
  if (now < invulnerableUntil) return;
  invulnerableUntil = now + 1500;
  player.place(lastSafe.x, lastSafe.y, lastSafe.z, lastSafe.heading);
  followCam.snapTo(player);
  flashEl.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => flashEl.classList.remove('on')));
  showMessage('被車撞到了！馬路上很危險，請從斑馬線過馬路', 3500);
}
const traffic = new Traffic(scene, collision, { crosswalks: world.crosswalks, onHit: onVehicleHit });

// ---------- 2. 初始位置（沒有快照時使用）：南側人行道東端（騎樓下），面向西 ----------
const SPAWN = { x: 35, z: 10.2, heading: -Math.PI / 2 };
function rememberSafe(force = false) {
  // 站在人行道上（地面 ≥ 0.14 且接地範圍平坦，排除斜坡）時，記為「安全位置」
  if (force || (player.groundY > 0.14 && player.footDh < 0.005)) {
    lastSafe.x = player.position.x;
    lastSafe.y = player.position.y;
    lastSafe.z = player.position.z;
    lastSafe.heading = player.heading;
  }
}
function spawn() {
  player.place(SPAWN.x, collision.groundHeight(SPAWN.x, SPAWN.z), SPAWN.z, SPAWN.heading);
  followCam.snapTo(player);
  rememberSafe(true);
}

// ---------- 3. 提示 / 訊息 ----------
const promptEl = document.getElementById('prompt');
const toastEl = document.getElementById('toast');
const progressEl = document.getElementById('hud-progress');

let messageUntil = 0; // 關卡結果等重要訊息的顯示截止時間
function showMessage(text, ms = 3500) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  messageUntil = performance.now() + ms;
}

const BLOCK_TEXT = { step: '路緣太高，輪椅上不去', steep: '坡道太陡，無法通過' };
let hintUntil = 0;
let hintReason = null;
function showBlockHint(now) {
  if (now < messageUntil) return; // 重要訊息顯示中，不蓋掉
  const reason = player.blockReason;
  if (reason && BLOCK_TEXT[reason] && (reason !== hintReason || now > hintUntil)) {
    toastEl.textContent = BLOCK_TEXT[reason];
    toastEl.hidden = false;
    hintReason = reason;
    hintUntil = now + 1500;
  } else if (now > hintUntil && !toastEl.hidden) {
    toastEl.hidden = true;
    hintReason = null;
  }
}

function refreshProgress() {
  levels.refreshCompleted();
  progressEl.textContent = `已完成關卡：${levels.completedCount} / ${levels.entrances.length}`;
}

// ---------- 4. 還原主場景（規格第八節的 1~9 步） ----------
// 步驟 1（重新初始化 Three.js）已在上方完成。
function restoreFromBridge() {
  // 2~6：讀取快照，恢復玩家位置、方向、攝影機與遊戲進度
  const snapshot = LevelBridge.getSnapshot();
  const res = restoreSnapshot(snapshot, { player, followCam, collision, gameState });
  if (!res.restored) {
    if (snapshot) console.warn(`[Lobby] 快照無法使用（${res.reason}），改用初始位置。`);
    spawn();
  } else {
    rememberSafe(player.groundY > 0.14);
    if (player.groundY <= 0.14) { lastSafe.x = SPAWN.x; lastSafe.y = collision.groundHeight(SPAWN.x, SPAWN.z); lastSafe.z = SPAWN.z; lastSafe.heading = SPAWN.heading; }
  }

  // 7~9：讀取並處理關卡結果，最後清除 URL 參數，避免重新整理時重複處理
  const result = LevelBridge.lastResult();
  refreshProgress();
  if (result) {
    const name = levels.nameOf(result.level);
    if (result.result === 'completed') showMessage(`完成「${name}」！`);
    else if (result.result === 'failed') showMessage(`「${name}」挑戰失敗，可以再試一次`);
    else showMessage(`已從「${name}」返回大廳`);
    LevelBridge.clearResult();
  }
}
restoreFromBridge();

// ---------- 4.5 開始頁面與重新開始 ----------
// 「已開始」旗標存在 sessionStorage：同一個分頁內，從關卡返回或重新整理不會再出現開始頁面；
// 按「重新開始」會清除所有遊戲資料與這個旗標，回到開始頁面。
const STARTED_KEY = 'lobbystreet.started';
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('btn-start');
const restartBtn = document.getElementById('btn-restart');
let paused = false;
try { paused = sessionStorage.getItem(STARTED_KEY) !== '1'; } catch (_) { paused = false; }
startScreen.hidden = !paused;

startBtn.addEventListener('click', () => {
  try { sessionStorage.setItem(STARTED_KEY, '1'); } catch (_) { /* 無法儲存時仍可遊玩，只是重新整理會再看到開始頁面 */ }
  paused = false;
  startScreen.hidden = true;
  startBtn.blur();
});

restartBtn.addEventListener('click', () => {
  restartBtn.blur();
  if (!window.confirm('確定要重新開始嗎？\n玩家會回到出生點，關卡完成進度會被清除。')) return;
  LevelBridge.reset();
  try { sessionStorage.removeItem(STARTED_KEY); } catch (_) { /* ignore */ }
  window.location.reload(); // 主場景網址本身不含任何參數（結果參數載入後即清除），直接重新載入即可
});

// ---------- 5. 進入關卡 ----------
function tryEnterLevel() {
  const ok = levels.enterCurrent(
    () => createSnapshot({ player, followCam, gameState }),
    (id) => gameState.recordEnter(id),
  );
  if (!ok && levels.current) showMessage('無法保存進度，暫時不能進入關卡', 2500);
}

// ---------- 6. 主迴圈 ----------
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// 瀏覽器「上一頁」可能直接從 bfcache 還原舊頁面；重新載入以確保走完整的還原流程。
window.addEventListener('pageshow', (e) => {
  if (e.persisted) window.location.reload();
});

const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();

  if (!levels.entering && !paused) {
    player.update(dt, input);
    npcs.update(dt);
    traffic.update(dt, player);
    rememberSafe();
    gameState.tick(dt);
  }
  followCam.update(dt, player);

  const near = levels.update(now / 1000, player);
  if (near) {
    promptEl.textContent = `按 E 進入：${near.name}`;
    promptEl.hidden = false;
    if (!paused && input.wasPressed('KeyE')) tryEnterLevel();
  } else {
    promptEl.hidden = true;
  }

  showBlockHint(now);
  if (now >= messageUntil && messageUntil !== 0 && !toastEl.hidden && now > hintUntil) {
    toastEl.hidden = true;
    messageUntil = 0;
  }

  input.endFrame();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

// 除錯 / 自動化測試用：在 sessionStorage 設定 lobbystreet.debug=1 才會暴露內部物件。
try {
  if (sessionStorage.getItem('lobbystreet.debug') === '1') {
    window.__dbg = { world, camera, player, followCam, input, collision, npcs, levels, gameState, traffic };
  }
} catch (_) { /* sessionStorage 不可用時忽略 */ }
