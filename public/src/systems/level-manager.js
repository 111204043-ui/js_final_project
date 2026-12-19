import { Entrance } from '../lobby_street/interaction.js';
import { LevelBridge } from '../../shared/level-bridge-module.js';

// 四個關卡入口的管理：建立標示、偵測靠近、按 E 進入關卡。
// 進入關卡一律經由 LevelBridge.goto(levelId, snapshot)，這裡不直接改網址。

// 關卡 ID 固定，不得修改。anchor 對應 scene.js 的 world.anchors。
export const LEVELS = [
  { id: 'ramp', name: '斜坡挑戰', color: 0xe0873a, anchor: 'ramp' },
  { id: 'rain', name: '雨天挑戰', color: 0x3f9ad6, anchor: 'rain', markerH: 1.7 }, // 騎樓天花板只有 3.4 公尺
  { id: 'toilet', name: '無障礙廁所', color: 0x9b6fd6, anchor: 'toilet' },
  { id: 'bus', name: '公車搭乘', color: 0xe0c13a, anchor: 'busStop' },
];

export const INTERACT_RADIUS = 1.8;

export class LevelManager {
  constructor({ scene, world, collision }) {
    this.entrances = LEVELS.map((lv) => {
      const a = world.anchors[lv.anchor];
      if (!a) throw new Error(`[LevelManager] 缺少入口定位點：${lv.anchor}`);
      const y = collision.groundHeight(a.x, a.z);
      return new Entrance({ ...lv, x: a.x, z: a.z, y, radius: INTERACT_RADIUS }, scene);
    });
    this.current = null;   // 目前靠近的入口
    this.entering = false; // 已按 E 正在跳轉，避免重複觸發
    this.refreshCompleted();
  }

  /** 依 LevelBridge 的紀錄更新已完成標示。 */
  refreshCompleted() {
    const done = new Set(LevelBridge.getCompletedLevels());
    for (const e of this.entrances) e.setDone(done.has(e.id));
  }

  get completedCount() {
    return this.entrances.filter((e) => e.done).length;
  }

  nameOf(levelId) {
    return LEVELS.find((l) => l.id === levelId)?.name ?? levelId;
  }

  update(time, player) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.entrances) {
      const near = !this.entering && e.isNear(player.position.x, player.groundY, player.position.z);
      e.update(time, near);
      if (near) {
        const d = e.distanceTo(player.position.x, player.position.z);
        if (d < bestD) { best = e; bestD = d; }
      }
    }
    this.current = best;
    return best;
  }

  /**
   * 進入目前靠近的關卡。
   * @param buildSnapshot () => snapshot，在跳轉前呼叫以取得最新狀態
   * @param onEnter (levelId) => void，記錄進度（必須在建立快照前呼叫，才會一起被保存）
   * @returns 是否成功送出跳轉
   */
  enterCurrent(buildSnapshot, onEnter) {
    if (!this.current || this.entering) return false;
    const id = this.current.id;
    if (onEnter) onEnter(id);
    const snapshot = buildSnapshot();
    this.entering = true;
    const ok = LevelBridge.goto(id, snapshot);
    if (!ok) this.entering = false; // 保存失敗不會跳轉，允許再試
    return ok;
  }
}
