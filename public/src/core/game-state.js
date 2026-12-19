// 遊戲進度（會放進快照）。
// 關卡「完成」紀錄以 LevelBridge.getCompletedLevels() 為準，這裡不重複保存，
// 只保存主場景自己需要的進度：進入各關卡的次數與遊玩時間。

import { LevelBridge } from '../../shared/level-bridge-module.js';

export class GameState {
  constructor() {
    this.visits = Object.fromEntries(LevelBridge.LEVEL_IDS.map((id) => [id, 0]));
    this.playTime = 0; // 秒，跨關卡累計
    this.lastLevel = null;
  }

  tick(dt) {
    this.playTime += dt;
  }

  recordEnter(levelId) {
    if (levelId in this.visits) this.visits[levelId] += 1;
    this.lastLevel = levelId;
  }

  get completedLevels() {
    return LevelBridge.getCompletedLevels();
  }

  serialize() {
    return {
      visits: { ...this.visits },
      playTime: this.playTime,
      lastLevel: this.lastLevel,
    };
  }

  /** 從快照還原；欄位缺漏或型別錯誤時忽略該欄位。 */
  load(data) {
    if (!data || typeof data !== 'object') return;
    if (data.visits && typeof data.visits === 'object') {
      for (const id of Object.keys(this.visits)) {
        const n = data.visits[id];
        if (Number.isInteger(n) && n >= 0) this.visits[id] = n;
      }
    }
    if (Number.isFinite(data.playTime) && data.playTime >= 0) this.playTime = data.playTime;
    if (LevelBridge.isValidLevel(data.lastLevel)) this.lastLevel = data.lastLevel;
  }
}
