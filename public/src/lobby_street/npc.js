import * as THREE from 'three';

// NPC 行人：Low-poly 模型、沿路線往返行走、與靜態障礙及其他角色碰撞，
// 前方有人（玩家或其他 NPC）時先等待，等太久就側身繞行。

const NPC_RADIUS = 0.4;
const WAIT_BEFORE_SIDESTEP = 1.2; // 秒
const SENSE_RANGE = 1.0;          // 除了兩者半徑之外的偵測距離
const STUCK_TIME = 2.5;           // 幾乎沒位移超過這麼久就掉頭

const mat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

function buildPedestrian({ shirt, pants, hair, skin = 0xf1c9a5, bag = null }) {
  const g = new THREE.Group();
  const add = (parent, geo, material, x, y, z) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const shirtM = mat(shirt);
  const pantsM = mat(pants);
  const skinM = mat(skin);

  add(g, new THREE.BoxGeometry(0.46, 0.6, 0.26), shirtM, 0, 1.15, 0);              // 軀幹
  add(g, new THREE.IcosahedronGeometry(0.2, 0), skinM, 0, 1.62, 0);                 // 頭
  add(g, new THREE.BoxGeometry(0.4, 0.14, 0.38), mat(hair), 0, 1.74, -0.02);        // 頭髮
  if (bag) add(g, new THREE.BoxGeometry(0.34, 0.4, 0.14), mat(bag), 0, 1.15, -0.2); // 背包

  const limb = (w, h, d, material, px, py, pz) => {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    add(pivot, new THREE.BoxGeometry(w, h, d), material, 0, -h / 2, 0);
    g.add(pivot);
    return pivot;
  };
  const legs = [limb(0.17, 0.85, 0.2, pantsM, -0.12, 0.85, 0), limb(0.17, 0.85, 0.2, pantsM, 0.12, 0.85, 0)];
  const arms = [limb(0.12, 0.58, 0.14, shirtM, -0.3, 1.43, 0), limb(0.12, 0.58, 0.14, shirtM, 0.3, 1.43, 0)];
  return { group: g, legs, arms };
}

export class Npc {
  /**
   * @param def { id, look, route: [{x,z},...], speed, idle?, heading? }
   *   route 長度 ≥ 2 時沿路線來回行走；idle 或 route 長度為 1 時原地站立。
   */
  constructor(def, collision) {
    this.id = def.id;
    this.collision = collision;
    this.route = def.route;
    this.idle = !!def.idle || def.route.length < 2;
    this.speed = def.speed ?? 1.2;
    this.radius = NPC_RADIUS;
    this.position = new THREE.Vector3(def.route[0].x, 0, def.route[0].z);
    this.position.y = collision.groundHeight(this.position.x, this.position.z);
    this.heading = def.heading ?? 0;
    this.active = true;

    this.target = this.route.length > 1 ? 1 : 0;
    this.dirStep = 1;
    this.waitT = 0;
    this.sidestep = 0; // -1 / 0 / +1：側身方向
    this.state = 'idle'; // 'walk' | 'wait' | 'sidestep' | 'idle'
    this.curSpeed = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.stuckT = 0;
    this.lastPos = this.position.clone();

    const built = buildPedestrian(def.look);
    this.object = new THREE.Object3D();
    this.object.add(built.group);
    this.legs = built.legs;
    this.arms = built.arms;
    this._sync();
  }

  update(dt) {
    if (!this.active) return;
    if (this.idle) {
      this.state = 'idle';
      this.curSpeed = 0;
      this._animate(dt);
      return;
    }

    const goal = this.route[this.target];
    let dx = goal.x - this.position.x;
    let dz = goal.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.3) {
      this._nextWaypoint();
      return;
    }
    dx /= dist;
    dz /= dist;

    // 前方有人？（玩家或其他 NPC）
    const blocker = this._blockerAhead(dx, dz);
    let moveX = dx;
    let moveZ = dz;
    let speed = this.speed;

    if (blocker) {
      this.waitT += dt;
      if (this.waitT < WAIT_BEFORE_SIDESTEP) {
        this.state = 'wait';
        speed = 0;
      } else {
        // 往遠離對方的那一側繞行（只在開始繞行時決定一次）
        if (this.sidestep === 0) {
          const cross = dx * blocker.dz - dz * blocker.dx;
          const away = cross > 0 ? -1 : 1; // 預設：遠離對方
          // 優先選側邊沒有牆或障礙的一側
          const awayFree = this._sideFree(dx, dz, away);
          const otherFree = this._sideFree(dx, dz, -away);
          this.sidestep = !awayFree && otherFree ? -away : away;
        }
        this.state = 'sidestep';
        moveX = dx - dz * this.sidestep * 1.1;
        moveZ = dz + dx * this.sidestep * 1.1;
        const l = Math.hypot(moveX, moveZ);
        moveX /= l;
        moveZ /= l;
        speed = this.speed * 0.7;
      }
    } else {
      this.waitT = 0;
      this.sidestep = 0;
      this.state = 'walk';
    }

    // 平滑加減速
    this.curSpeed += (speed - this.curSpeed) * Math.min(1, dt * 6);
    if (this.curSpeed > 0.02) {
      const nx = this.position.x + moveX * this.curSpeed * dt;
      const nz = this.position.z + moveZ * this.curSpeed * dt;
      const p = new THREE.Vector3(nx, 0, nz);
      this.collision.resolve(p, this.radius, this);
      this.position.x = p.x;
      this.position.z = p.z;
      // 轉向（沿最短弧度）
      const want = Math.atan2(moveX, moveZ);
      let d = want - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, dt * 8);
    }
    const gy = this.collision.groundHeight(this.position.x, this.position.z);
    this.position.y += (gy - this.position.y) * Math.min(1, dt * 12);

    // 卡住偵測：不是在等人卻幾乎沒位移，就掉頭
    if (this.state === 'wait') {
      this.stuckT = 0;
    } else {
      this.stuckT += dt;
      if (this.position.distanceTo(this.lastPos) > 0.2) {
        this.stuckT = 0;
        this.lastPos.copy(this.position);
      } else if (this.stuckT > STUCK_TIME) {
        this.dirStep *= -1;
        this._advanceTarget();
        this.stuckT = 0;
        this.lastPos.copy(this.position);
      }
    }

    this._animate(dt);
  }

  _blockerAhead(dx, dz) {
    for (const a of this.collision.agents) {
      if (a === this || a.active === false) continue;
      const ox = a.position.x - this.position.x;
      const oz = a.position.z - this.position.z;
      const d = Math.hypot(ox, oz);
      if (d > this.radius + a.radius + SENSE_RANGE || d < 1e-6) continue;
      const nx = ox / d;
      const nz = oz / d;
      if (nx * dx + nz * dz > 0.5) return { dx: nx, dz: nz };
    }
    return null;
  }

  /** 往 side（±1）側邊 0.9 公尺處是否沒有靜態障礙。 */
  _sideFree(dx, dz, side) {
    const px = this.position.x - dz * side * 0.9;
    const pz = this.position.z + dx * side * 0.9;
    const r = this.radius;
    const b = this.collision.bounds;
    if (px < b.minX + r || px > b.maxX - r || pz < b.minZ + r || pz > b.maxZ - r) return false;
    return !this.collision.colliders.some((c) => px > c.minX - r && px < c.maxX + r && pz > c.minZ - r && pz < c.maxZ + r);
  }

  _nextWaypoint() {
    this._advanceTarget();
  }

  _advanceTarget() {
    let next = this.target + this.dirStep;
    if (next < 0 || next >= this.route.length) {
      this.dirStep *= -1;
      next = this.target + this.dirStep;
    }
    this.target = next;
  }

  _animate(dt) {
    const walking = this.curSpeed > 0.05;
    if (walking) this.phase += this.curSpeed * dt * 5;
    const amt = Math.min(1, this.curSpeed / 1.2);
    const swing = Math.sin(this.phase) * 0.6 * amt;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.arms[0].rotation.x = -swing * 0.8;
    this.arms[1].rotation.x = swing * 0.8;
    this._sync();
  }

  _sync() {
    this.object.position.copy(this.position);
    this.object.rotation.y = this.heading;
  }
}

// ---------- NPC 配置 ----------
// 路線皆在已驗證可行走的平地或無障礙斜坡上（避開障礙物）。
const NPC_DEFS = [
  { // 北側人行道（區公所前），東西往返
    id: 'npc-north-walker',
    look: { shirt: 0x4aa3a0, pants: 0x38405a, hair: 0x2b2118, bag: 0x7a4a2b },
    route: [{ x: 13, z: -11 }, { x: 36, z: -11 }],
    speed: 1.3,
  },
  { // 騎樓下（寬度只有約 2.9 公尺），玩家與他會車時要禮讓或繞行
    id: 'npc-arcade-walker',
    look: { shirt: 0xd46a6a, pants: 0x4a4a4a, hair: 0x5a3a22 },
    route: [{ x: -36, z: 10.6 }, { x: -11, z: 10.6 }],
    speed: 1.1,
  },
  { // 橫越支道（x∈[-9, 9]、z=-22.5 的斑馬線）；支道沒有車，與下一位行人會在路口交會
    id: 'npc-crosswalk',
    look: { shirt: 0xe3c04a, pants: 0x2e4d7a, hair: 0x1d1d1d },
    route: [{ x: -9.3, z: -22.5 }, { x: 9.3, z: -22.5 }],
    speed: 1.4,
  },
  { // 支道西側人行道，往返公廁方向
    id: 'npc-side-road',
    look: { shirt: 0x8f6fcf, pants: 0x3a3a3a, hair: 0xb58a3c, bag: 0x2c2c2c },
    route: [{ x: -8.0, z: -14 }, { x: -8.0, z: -36 }],
    speed: 1.2,
  },
  { // 在公車站等車（站著不動）
    id: 'npc-bus-waiter',
    look: { shirt: 0x6bbf7a, pants: 0x5a4a3a, hair: 0x222222 },
    route: [{ x: -24.4, z: -7.3 }],
    idle: true,
    heading: 0,
  },
];

export class NpcSystem {
  constructor(scene, collision, defs = NPC_DEFS) {
    this.collision = collision;
    this.npcs = defs.map((d) => new Npc(d, collision));
    this.enabled = true;
    for (const n of this.npcs) {
      scene.add(n.object);
      collision.agents.push(n);
    }
  }

  update(dt) {
    if (!this.enabled) return;
    for (const n of this.npcs) n.update(dt);
  }

  /** 開關所有 NPC（測試用）：關閉時隱藏且不參與碰撞。 */
  setEnabled(on) {
    this.enabled = on;
    for (const n of this.npcs) {
      n.active = on;
      n.object.visible = on;
    }
  }
}
