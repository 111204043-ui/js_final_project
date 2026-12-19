import * as THREE from 'three';

// 第三人稱跟隨攝影機。
// 狀態可序列化（getState / setState），供進入關卡前保存、返回後還原。

const DEFAULTS = { distance: 9, height: 5, lookHeight: 1.0, lookAhead: 2.0, coveredHeight: 2.2, minDistance: 1.2 };

export class FollowCamera {
  constructor(camera, collision) {
    this.camera = camera;
    this.collision = collision;
    this.distance = DEFAULTS.distance;
    this.height = DEFAULTS.height;
    this.yaw = 0; // 攝影機跟隨的（平滑後）朝向
    this.target = new THREE.Vector3();
  }

  /** 直接貼到玩家後方（出生用，沒有平滑）。 */
  snapTo(player) {
    this.yaw = player.heading;
    this._compute(player, 1);
  }

  update(dt, player) {
    // 朝向平滑：沿最短弧度趕上玩家朝向
    let d = player.heading - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 3.5);
    this._compute(player, Math.min(1, dt * 8));
  }

  _compute(player, k) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const px = player.position.x;
    const pz = player.position.z;
    const baseY = player.position.y;

    // 看向玩家稍前方
    const tx = px + sin * DEFAULTS.lookAhead;
    const tz = pz + cos * DEFAULTS.lookAhead;
    const ty = baseY + DEFAULTS.lookHeight;
    this.target.x += (tx - this.target.x) * k;
    this.target.y += (ty - this.target.y) * k;
    this.target.z += (tz - this.target.z) * k;

    // 攝影機位置：玩家後方；若被建築擋住就逐步拉近
    // 在騎樓下方時降低高度，避免鑽進上層樓板
    const covered = this.collision.isCovered(px, pz, baseY);
    let camY = baseY + (covered ? DEFAULTS.coveredHeight : this.height);
    let dist = this._freeDistance(px, pz, sin, cos, camY);
    // 高處被擋得太近時（例如面向馬路、背後是騎樓上層），改用較低的高度退得更遠
    if (!covered && dist < 5) {
      const lowY = baseY + DEFAULTS.coveredHeight;
      const lowDist = this._freeDistance(px, pz, sin, cos, lowY);
      if (lowDist > dist + 1) { camY = lowY; dist = lowDist; }
    }
    const cx = px - sin * dist;
    const cz = pz - cos * dist;
    this.camera.position.x += (cx - this.camera.position.x) * k;
    this.camera.position.y += (camY - this.camera.position.y) * k;
    this.camera.position.z += (cz - this.camera.position.z) * k;
    this.camera.lookAt(this.target);
  }

  /** 由遠到近找出不會鑽進建築的最大攝影機距離。 */
  _freeDistance(px, pz, sin, cos, camY) {
    let dist = this.distance;
    while (dist > DEFAULTS.minDistance && this.collision.pointInsideBlock(px - sin * dist, camY, pz - cos * dist, 0.4)) {
      dist -= 0.5;
    }
    return dist;
  }

  getState() {
    const p = this.camera.position;
    const t = this.target;
    return {
      position: { x: p.x, y: p.y, z: p.z },
      target: { x: t.x, y: t.y, z: t.z },
      yaw: this.yaw,
      distance: this.distance,
      height: this.height,
    };
  }

  setState(s) {
    if (!s) return;
    const ok = (v) => v && [v.x, v.y, v.z].every(Number.isFinite);
    if (ok(s.position)) this.camera.position.set(s.position.x, s.position.y, s.position.z);
    if (ok(s.target)) this.target.set(s.target.x, s.target.y, s.target.z);
    if (Number.isFinite(s.yaw)) this.yaw = s.yaw;
    if (Number.isFinite(s.distance)) this.distance = s.distance;
    if (Number.isFinite(s.height)) this.height = s.height;
    this.camera.lookAt(this.target);
  }
}
