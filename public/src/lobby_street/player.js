import * as THREE from 'three';
import { MAX_GRADE, FOOTPRINT_R } from './collision.js';

// 輪椅玩家：Low-poly 模型 + 移動。
// 朝向 heading（弧度）：0 面向 +z（南），正值 = 左轉；前進向量 = (sin h, cos h)。

const MAX_FORWARD = 2.5;   // m/s（原 4.5；放慢後地圖距離才有感覺）
const MAX_BACKWARD = 1.0;
const ACCEL = 5;
const BRAKE = 8;           // 放開按鍵的減速
const TURN_RATE = 1.9;     // rad/s
const WHEEL_R = 0.42;

export const PLAYER_RADIUS = 0.6;


const mats = {
  frame: new THREE.MeshLambertMaterial({ color: 0x2f343b, flatShading: true }),
  seat: new THREE.MeshLambertMaterial({ color: 0x3b7ddd, flatShading: true }),
  tire: new THREE.MeshLambertMaterial({ color: 0x1b1d21, flatShading: true }),
  rim: new THREE.MeshLambertMaterial({ color: 0xb8c0c8, flatShading: true }),
  skin: new THREE.MeshLambertMaterial({ color: 0xf1c9a5, flatShading: true }),
  shirt: new THREE.MeshLambertMaterial({ color: 0xe8a33d, flatShading: true }),
  pants: new THREE.MeshLambertMaterial({ color: 0x3e4a6b, flatShading: true }),
  hair: new THREE.MeshLambertMaterial({ color: 0x3a2a1e, flatShading: true }),
};

function mesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function buildWheelchair() {
  const g = new THREE.Group();
  const wheels = [];

  // 座椅與椅背
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.1, 0.7), mats.seat, 0, 0.55, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.75, 0.1), mats.seat, 0, 0.95, -0.35));
  // 扶手
  for (const sx of [-0.38, 0.38]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), mats.frame, sx, 0.9, -0.05));
  // 推把
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.06, 0.06), mats.frame, 0, 1.4, -0.42));
  // 車架
  for (const sx of [-0.33, 0.33]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.8), mats.frame, sx, 0.42, 0.05));

  // 大輪（後）
  for (const sx of [-0.47, 0.47]) {
    const wheel = new THREE.Group();
    wheel.position.set(sx, WHEEL_R, -0.12);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.07, 10), mats.tire);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R * 0.72, WHEEL_R * 0.72, 0.09, 10), mats.rim);
    rim.rotation.z = Math.PI / 2;
    // 輪輻標記，讓旋轉看得出來
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.13, WHEEL_R * 1.6, 0.05), mats.frame);
    wheel.add(tire, rim, spoke);
    g.add(wheel);
    wheels.push(wheel);
  }
  // 小輪（前）
  for (const sx of [-0.3, 0.3]) {
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), mats.tire);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(sx, 0.12, 0.5);
    caster.castShadow = true;
    g.add(caster);
  }
  // 腳踏板
  g.add(mesh(new THREE.BoxGeometry(0.55, 0.05, 0.25), mats.frame, 0, 0.22, 0.62));

  // 乘坐者
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.6, 0.3), mats.shirt, 0, 1.0, -0.15));          // 身體
  const head = mesh(new THREE.IcosahedronGeometry(0.22, 0), mats.skin, 0, 1.5, -0.12);
  g.add(head);
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.14, 0.4), mats.hair, 0, 1.64, -0.14));        // 頭髮
  for (const sx of [-0.15, 0.15]) {
    g.add(mesh(new THREE.BoxGeometry(0.17, 0.15, 0.55), mats.pants, sx, 0.68, 0.28));    // 大腿
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.45, 0.15), mats.pants, sx, 0.45, 0.58));    // 小腿
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.4, 0.14), mats.shirt, sx * 2.4, 1.05, -0.05)); // 手臂
  }
  return { group: g, wheels };
}

export class Player {
  constructor(collision) {
    this.collision = collision;
    this.position = new THREE.Vector3(0, 0, 0);
    this.radius = PLAYER_RADIUS; // 供 Collision 的動態角色使用
    this.heading = 0;
    this.speed = 0; // 沿朝向的速度（可為負）
    this.stuck = false; // 這一幀是否被擋住
    this.groundY = 0;   // 腳下地面高度（高低差判定用）
    this.footDh = 0;    // 目前接地範圍的最大高差
    this.blockReason = null; // 被擋住的原因：'wall' | 'step' | 'steep' | null

    const { group, wheels } = buildWheelchair();
    this.object = new THREE.Object3D();
    this.model = group;
    this.wheels = wheels;
    this.object.add(group);
  }

  addTo(scene) {
    scene.add(this.object);
    this._sync();
  }

  get forward() {
    return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  /** 直接設定位置與方向（出生、還原快照用）。 */
  place(x, y, z, heading) {
    this.position.set(x, y, z);
    this.groundY = this.collision.groundHeight(x, z);
    this.footDh = this.collision.footprintDh(x, z);
    this.heading = heading;
    this.speed = 0;
    this._sync();
  }

  update(dt, input) {
    // 轉向：有速度或原地都可轉，原地稍慢
    const turn = input.turn;
    const moving = Math.min(1, Math.abs(this.speed) / 1.5);
    const rate = TURN_RATE * (0.55 + 0.45 * moving);
    // 倒車時左右對調，符合真實輪椅的直覺
    this.heading += turn * rate * dt * (this.speed < -0.1 ? -1 : 1);

    // 速度
    const throttle = input.throttle;
    if (throttle !== 0) {
      const target = throttle > 0 ? MAX_FORWARD : -MAX_BACKWARD;
      const diff = target - this.speed;
      // 反向輸入時用煞車的減速度，比較俐落
      const opposing = this.speed !== 0 && Math.sign(this.speed) !== Math.sign(target);
      const step = (opposing ? BRAKE : ACCEL) * dt;
      this.speed += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
    } else {
      const step = BRAKE * dt;
      this.speed = Math.abs(this.speed) <= step ? 0 : this.speed - Math.sign(this.speed) * step;
    }

    // 位移：先試完整位移，被高低差擋住時再試單軸（沿著路緣滑動）
    const dx = Math.sin(this.heading) * this.speed * dt;
    const dz = Math.cos(this.heading) * this.speed * dt;
    const before = this.position.clone();
    const full = this._tryMove(dx, dz);
    const moved = full.ok ? full : [this._tryMove(dx, 0), this._tryMove(0, dz)].find((r) => r.ok) || full;
    if (moved.ok) {
      this.position.x = moved.p.x;
      this.position.z = moved.p.z;
      this.groundY = moved.gy;
      this.footDh = moved.foot;
    }
    this.stuck = !moved.ok || moved.hit || !full.ok;
    this.blockReason = !full.ok ? full.reason : (moved.hit ? 'wall' : null);

    // 被擋住時，速度依實際位移縮減（避免貼牆還在「加速」）
    const dist = this.position.distanceTo(before);
    const wanted = Math.abs(this.speed) * dt;
    if (this.stuck && wanted > 1e-6) this.speed *= Math.min(1, dist / wanted);

    // 視覺高度緩動，避免上下坡時抖動
    this.position.y += (this.groundY - this.position.y) * Math.min(1, dt * 18);

    // 輪子隨速度旋轉
    for (const w of this.wheels) w.rotation.x += (this.speed * dt) / WHEEL_R;

    this._sync();
  }

  /**
   * 嘗試位移 (dx, dz)：先處理碰撞，再依坡度判定能否通行。
   * 回傳 { ok, p, gy, hit, reason }；ok=false 表示因高低差被擋住。
   */
  _tryMove(dx, dz) {
    const p = this.position.clone();
    p.x += dx;
    p.z += dz;
    const hit = this.collision.resolve(p, PLAYER_RADIUS, this);
    const gy = this.collision.groundHeight(p.x, p.z);
    const dist = Math.hypot(p.x - this.position.x, p.z - this.position.z);
    const dh = gy - this.groundY;
    const foot = this.collision.footprintDh(p.x, p.z);
    // 中心點移動的坡度，或接地範圍的高差，任一超標就擋住。
    // 若目前已處於超標狀態（例如剛還原位置），允許往不更糟的方向移動。
    const centerBad = this.collision.stepBlocked(dh, dist);
    const footBad = foot > 0.004 && foot / FOOTPRINT_R > MAX_GRADE && foot > this.footDh + 1e-4;
    if (centerBad || footBad) {
      return { ok: false, reason: Math.max(Math.abs(dh), foot) > 0.06 ? 'step' : 'steep' };
    }
    return { ok: true, p, gy, hit, foot };
  }

  _sync() {
    this.object.position.copy(this.position);
    this.object.rotation.y = this.heading;
  }
}
