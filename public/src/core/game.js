import * as THREE from 'three';
import { buildStreet } from '../lobby_street/scene.js';
import { Collision } from '../lobby_street/collision.js';
import { Player } from '../lobby_street/player.js';
import { FollowCamera } from '../lobby_street/camera.js';
import { Input } from './input.js';

// 階段 5：街道 + 輪椅玩家 + 跟隨攝影機 + 障礙與高低差。NPC、入口與狀態還原在後續階段加入。

const root = document.getElementById('game-root');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd3f0);
scene.fog = new THREE.Fog(0x9fd3f0, 90, 190);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
root.appendChild(renderer.domElement);

// 燈光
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
const followCam = new FollowCamera(camera, collision);

// 初始狀態：主幹道路口，面向北（支道方向）
const SPAWN = { x: 0, z: 3, heading: Math.PI };
player.place(SPAWN.x, collision.groundHeight(SPAWN.x, SPAWN.z), SPAWN.z, SPAWN.heading);
followCam.snapTo(player);

window.__dbg = { world, camera, player, followCam, input, collision }; // 除錯用，後續階段移除

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// 被擋住時的提示（同一原因 1.5 秒內不重複顯示）
const toastEl = document.getElementById('toast');
const BLOCK_TEXT = { step: '路緣太高，輪椅上不去', steep: '坡道太陡，無法通過' };
let toastUntil = 0;
let toastReason = null;
function showBlockHint(now) {
  const reason = player.blockReason;
  if (reason && BLOCK_TEXT[reason] && (reason !== toastReason || now > toastUntil)) {
    toastEl.textContent = BLOCK_TEXT[reason];
    toastEl.hidden = false;
    toastReason = reason;
    toastUntil = now + 1500;
  } else if (now > toastUntil && !toastEl.hidden) {
    toastEl.hidden = true;
    toastReason = null;
  }
}

const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  player.update(dt, input);
  followCam.update(dt, player);
  showBlockHint(performance.now());
  input.endFrame();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();
