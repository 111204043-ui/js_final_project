import * as THREE from 'three';

// 主幹道上的來車。
// 規則：
//   - 南側車道往東（+x）、北側車道往西（-x），車輛沿車道行駛，彼此保持車距。
//   - 玩家在斑馬線（含兩端斜坡）上時，來車會在停止線前停下禮讓；不在斑馬線上就不會讓。
//   - 玩家在馬路上被車輛撞到，會觸發 onHit，由呼叫端決定處置。
// 這是 Phase 1 的簡化版：車輛不與 NPC 互動，NPC 也不在主幹道上行走。

const LANE_LENGTH = 110;   // 車輛在 x ∈ [-LANE_LENGTH, LANE_LENGTH] 內循環
const STOP_MARGIN = 2.0;   // 停止線距離斑馬線的距離
const YIELD_RANGE_Z = 7.8; // 玩家在斑馬線 z 範圍（含兩端斜坡）內才算「正在過馬路」
const BRAKE_DECEL = 7;
const ACCEL = 3.5;

const CAR_COLORS = [0xc0392b, 0x2f6fbf, 0xe0e0e0, 0x2e2e2e, 0xe0a030, 0x3f9d6a];

const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const MATS = {
  glass: mat(0x2b3a4a), tire: mat(0x1b1d21), light: mat(0xfff2b0), tail: mat(0xd33a2c), skin: mat(0xf1c9a5),
};

function box(parent, w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// 模型朝向 +z（長度沿 z 軸）。
function buildCar(color) {
  const g = new THREE.Group();
  const body = mat(color);
  box(g, 1.8, 0.7, 4.2, body, 0, 0.65, 0);            // 車身
  box(g, 1.6, 0.6, 2.2, body, 0, 1.25, -0.2);          // 車廂
  box(g, 1.62, 0.42, 2.0, MATS.glass, 0, 1.28, -0.2);  // 車窗（比車廂略寬，視覺上形成窗帶）
  box(g, 1.7, 0.05, 2.25, body, 0, 1.58, -0.2);        // 車頂
  for (const sx of [-0.65, 0.65]) {
    box(g, 0.35, 0.18, 0.06, MATS.light, sx, 0.7, 2.12); // 車頭燈
    box(g, 0.35, 0.18, 0.06, MATS.tail, sx, 0.7, -2.12); // 尾燈
  }
  for (const [wx, wz] of [[-0.92, 1.3], [0.92, 1.3], [-0.92, -1.3], [0.92, -1.3]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 8), MATS.tire);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    w.castShadow = true;
    g.add(w);
  }
  return g;
}

function buildScooter(color) {
  const g = new THREE.Group();
  const body = mat(color);
  for (const wz of [-0.6, 0.6]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 8), MATS.tire);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.28, wz);
    g.add(w);
  }
  box(g, 0.34, 0.4, 0.9, body, 0, 0.58, 0);
  box(g, 0.3, 0.12, 0.5, MATS.tire, 0, 0.85, -0.2);
  box(g, 0.55, 0.06, 0.06, MATS.glass, 0, 1.05, 0.5);
  box(g, 0.2, 0.14, 0.08, MATS.light, 0, 0.9, 0.66);
  box(g, 0.34, 0.55, 0.24, mat(0x3b7ddd), 0, 1.2, -0.25);      // 騎士身體
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), mat(0xe8e8e8)); // 安全帽
  head.position.set(0, 1.65, -0.22);
  g.add(head);
  return g;
}

export class Traffic {
  /**
   * @param opts { crosswalks: [{x0,x1}], onHit: (vehicle) => void }
   */
  constructor(scene, collision, { crosswalks, onHit }) {
    this.collision = collision;
    this.crosswalks = crosswalks;
    this.onHit = onHit;
    this.enabled = true;
    this.vehicles = [];
    // 南側車道往東、北側車道往西。每道 6 輛，起始位置錯開。
    this._spawnLane(scene, +1, 3.0, 6);
    this._spawnLane(scene, -1, -3.0, 6);
  }

  _spawnLane(scene, dir, zCenter, count) {
    const spacing = (2 * LANE_LENGTH) / count;
    for (let i = 0; i < count; i++) {
      const scooter = (i % 3) === 2;
      const v = {
        dir,
        zCenter,
        scooter,
        len: scooter ? 1.9 : 4.2,
        hw: scooter ? 0.9 : 1.3,                  // 判定半寬（比車身寬，涵蓋貼著車身行走的位置）
        vmax: scooter ? 7.0 : 8.5,
        speed: 0,
        x: -LANE_LENGTH + spacing * i + (dir > 0 ? 0 : spacing * 0.5),
        z: zCenter,
        object: new THREE.Object3D(),
      };
      this._rerollLane(v);
      v.speed = v.vmax;
      v.object.add(scooter ? buildScooter(CAR_COLORS[(i * 2) % CAR_COLORS.length]) : buildCar(CAR_COLORS[(i + (dir > 0 ? 0 : 3)) % CAR_COLORS.length]));
      v.object.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; // 模型朝 +z，轉成朝行進方向
      scene.add(v.object);
      this.vehicles.push(v);
    }
  }

  /**
   * 每輛車每一圈在車道內隨機選一個橫向位置，讓車道（含靠路邊）都有可能被車占到。
   * 北側車道要避開停靠在路邊的公車（z ∈ [-5.6, -3.2]），所以範圍比較靠中線。
   */
  _rerollLane(v) {
    const range = v.dir > 0
      ? (v.scooter ? [3.6, 5.6] : [1.7, 4.3])
      : (v.scooter ? [-2.6, -1.0] : [-2.2, -0.8]);
    v.z = range[0] + Math.random() * (range[1] - range[0]);
  }

  /** 玩家是否正在某條斑馬線上（含兩端斜坡），回傳該斑馬線。 */
  _crosswalkOf(player) {
    const px = player.position.x;
    const pz = player.position.z;
    if (Math.abs(pz) > YIELD_RANGE_Z) return null;
    return this.crosswalks.find((c) => px >= c.x0 - 0.3 && px <= c.x1 + 0.3) || null;
  }

  update(dt, player) {
    if (!this.enabled) return;
    const cw = this._crosswalkOf(player);

    for (const v of this.vehicles) {
      let target = v.vmax;

      // 1) 前車：保持車距
      let leaderGap = Infinity;
      let leaderSpeed = v.vmax;
      for (const o of this.vehicles) {
        if (o === v || o.dir !== v.dir) continue;
        const ahead = (o.x - v.x) * v.dir;
        if (ahead <= 0) continue;
        const gap = ahead - (v.len + o.len) / 2;
        if (gap < leaderGap) { leaderGap = gap; leaderSpeed = o.speed; }
      }
      if (leaderGap < 9) target = Math.min(target, leaderSpeed * Math.max(0, Math.min(1, (leaderGap - 2) / 7)));

      // 2) 禮讓斑馬線上的玩家：在停止線前停下
      if (cw) {
        const stopX = v.dir > 0 ? cw.x0 - STOP_MARGIN : cw.x1 + STOP_MARGIN;
        const front = v.x + (v.dir * v.len) / 2;
        const dist = (stopX - front) * v.dir;
        if (dist >= -0.3 && dist < 40) {
          target = Math.min(target, Math.sqrt(2 * BRAKE_DECEL * Math.max(0, dist - 0.3)));
        }
      }

      // 加減速
      if (v.speed < target) v.speed = Math.min(target, v.speed + ACCEL * dt);
      else v.speed = Math.max(target, v.speed - BRAKE_DECEL * 1.4 * dt);

      v.x += v.dir * v.speed * dt;
      if (v.x * v.dir > LANE_LENGTH) { // 駛離後從另一端重新進場
        v.x = -v.dir * LANE_LENGTH;
        this._rerollLane(v);
      }
      v.object.position.set(v.x, 0, v.z);
    }

    this._checkHit(player);
  }

  _checkHit(player) {
    if (player.groundY > 0.1) return; // 在人行道或斜坡上不會被撞
    const R = player.radius * 0.7;
    for (const v of this.vehicles) {
      if (Math.abs(player.position.x - v.x) < v.len / 2 + R && Math.abs(player.position.z - v.z) < v.hw + R) {
        this.onHit(v);
        return;
      }
    }
  }

  setEnabled(on) {
    this.enabled = on;
    for (const v of this.vehicles) v.object.visible = on;
  }
}
