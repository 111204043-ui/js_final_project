// 碰撞與地面查詢。
// 玩家以圓形（半徑 radius）在水平面上與 AABB 碰撞；高低差規則在階段 5 擴充。

// 可通行的最大坡度（rise / run）。無障礙標準約 1:12 ≈ 0.083，留一點容許值。
export const MAX_GRADE = 0.1;
// 輪椅的接地範圍半徑：這個範圍內的地面高差不能超過 MAX_GRADE 的坡度，
// 因此車身不會懸在路緣或平台邊緣外，也不會「爬」上過陡的坡。
export const FOOTPRINT_R = 0.45;
// 小於這個高差的接縫（約 3 公分，例如斜坡邊緣的收邊）輪椅可以直接壓過去。
export const STEP_TOLERANCE = 0.03;

export class Collision {
  /** @param world buildStreet() 的回傳值 */
  constructor(world) {
    this.colliders = world.colliders;
    this.cameraBlockers = world.cameraBlockers || [];
    this.surfaces = world.surfaces;
    this.bounds = world.bounds;
    // 動態角色（玩家與 NPC）：需有 position(x,z) 與 radius。彼此不能重疊。
    this.agents = [];
  }

  /** (x, z) 處的地面高度；斜坡優先於平面；不在任何地面範圍內（草地）為 0。 */
  groundHeight(x, z) {
    let y = 0;
    for (const s of this.surfaces) {
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      if (s.ramp) {
        const t = s.axis === 'x' ? (x - s.minX) / (s.maxX - s.minX) : (z - s.minZ) / (s.maxZ - s.minZ);
        return s.yMin + (s.yMax - s.yMin) * t;
      }
      if (s.y > y) y = s.y;
    }
    return y;
  }

  /**
   * 以 (x, z) 為中心，回傳接地範圍（8 個取樣點）內相對中心的最大高差。
   */
  footprintDh(x, z) {
    const g = this.groundHeight(x, z);
    let worst = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const d = Math.abs(this.groundHeight(x + Math.cos(a) * FOOTPRINT_R, z + Math.sin(a) * FOOTPRINT_R) - g);
      if (d > worst) worst = d;
    }
    return worst;
  }

  /** 從高度差 dh、水平位移 dist 的一步移動，是否因高低差而被擋住。 */
  stepBlocked(dh, dist) {
    const a = Math.abs(dh);
    return dist > 1e-5 && a > STEP_TOLERANCE && a / dist > MAX_GRADE;
  }

  /** 此處是否因高低差/坡度無法站立（供路徑檢查使用）。 */
  footprintBlocked(x, z) {
    const w = this.footprintDh(x, z);
    return w > 0.004 && w / FOOTPRINT_R > MAX_GRADE;
  }

  /**
   * 將圓形（pos.x, pos.z, radius）推出所有 AABB，並限制在場景邊界內。
   * 就地修改 pos，回傳是否發生碰撞。
   */
  resolve(pos, radius, self = null) {
    let hit = false;
    // 多跑幾輪，處理同時貼著兩個方塊（例如牆角）的情況
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.colliders) {
        if (this._pushOut(pos, radius, c)) { moved = true; hit = true; }
      }
      for (const a of this.agents) {
        if (a === self || a.active === false) continue;
        if (this._pushOutCircle(pos, radius, a.position.x, a.position.z, a.radius)) { moved = true; hit = true; }
      }
      if (!moved) break;
    }
    const b = this.bounds;
    const cx = Math.min(Math.max(pos.x, b.minX + radius), b.maxX - radius);
    const cz = Math.min(Math.max(pos.z, b.minZ + radius), b.maxZ - radius);
    if (cx !== pos.x || cz !== pos.z) hit = true;
    pos.x = cx;
    pos.z = cz;
    return hit;
  }

  _pushOutCircle(pos, r, cx, cz, cr) {
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const min = r + cr;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) return false;
    const d = Math.sqrt(d2);
    if (d < 1e-6) { pos.x = cx + min; return true; }
    pos.x = cx + (dx / d) * min;
    pos.z = cz + (dz / d) * min;
    return true;
  }

  _pushOut(pos, r, c) {
    const nx = Math.min(Math.max(pos.x, c.minX), c.maxX);
    const nz = Math.min(Math.max(pos.z, c.minZ), c.maxZ);
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;

    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      pos.x = nx + (dx / d) * r;
      pos.z = nz + (dz / d) * r;
    } else {
      // 圓心落在方塊內：沿最近的邊推出
      const left = pos.x - c.minX;
      const right = c.maxX - pos.x;
      const up = pos.z - c.minZ;
      const down = c.maxZ - pos.z;
      const m = Math.min(left, right, up, down);
      if (m === left) pos.x = c.minX - r;
      else if (m === right) pos.x = c.maxX + r;
      else if (m === up) pos.z = c.minZ - r;
      else pos.z = c.maxZ + r;
    }
    return true;
  }

  /** 點是否在會擋攝影機的方塊內（建築本體或騎樓上層）。 */
  pointInsideBlock(x, y, z, margin = 0) {
    for (const c of this.colliders) {
      if (y < c.height && x > c.minX - margin && x < c.maxX + margin
        && z > c.minZ - margin && z < c.maxZ + margin) return true;
    }
    for (const c of this.cameraBlockers) {
      if (y > c.minY - margin && y < c.maxY + margin && x > c.minX - margin && x < c.maxX + margin
        && z > c.minZ - margin && z < c.maxZ + margin) return true;
    }
    return false;
  }

  /** 玩家頭上是否有遮蔽物（騎樓下）。 */
  isCovered(x, z, y = 0) {
    return this.cameraBlockers.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.minY > y);
  }
}
