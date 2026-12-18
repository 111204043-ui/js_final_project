// LevelBridge — 主場景與四個關卡之間唯一的溝通介面。
// 介面規格：docs/LEVEL_INTEGRATION_API.md
// 路徑皆由本檔 import.meta.url 推算，因此部署在子路徑也能運作。

const LEVEL_IDS = Object.freeze(['slope', 'rain', 'restroom', 'bus']);
const RESULTS = Object.freeze(['completed', 'returned', 'failed']);

const KEY = Object.freeze({
  snapshot: 'lobbystreet.snapshot',
  current: 'lobbystreet.currentLevel',
  records: 'lobbystreet.records',
});

const ROOT_URL = new URL('../', import.meta.url); // 網站根目錄（含結尾 /）

// ---------- sessionStorage 安全存取 ----------
function readJSON(key, fallback = null) {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[LevelBridge] 讀取 ${key} 失敗，已忽略。`, err);
    try { sessionStorage.removeItem(key); } catch (_) { /* ignore */ }
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[LevelBridge] 寫入 ${key} 失敗。`, err);
    return false;
  }
}

function removeKey(key) {
  try { sessionStorage.removeItem(key); } catch (_) { /* ignore */ }
}

// ---------- 驗證 ----------
function isLevelId(id) {
  return typeof id === 'string' && LEVEL_IDS.includes(id);
}

function isVec3(v) {
  return !!v && [v.x, v.y, v.z].every(Number.isFinite);
}

// 快照必要欄位：player.position、player.rotation、camera.position
function isValidSnapshot(s) {
  return !!s
    && typeof s === 'object'
    && !!s.player && isVec3(s.player.position) && Number.isFinite(s.player.rotation)
    && !!s.camera && isVec3(s.camera.position);
}

function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function levelUrl(levelId) {
  return new URL(`levels/${levelId}/`, ROOT_URL);
}

function navigate(url) {
  window.location.assign(url.href);
}

// ---------- 公開 API ----------
export const LevelBridge = {
  LEVEL_IDS,

  isValidLevel: isLevelId,

  /** 主場景進入關卡：驗證 → 保存快照 → 記錄目前關卡 → 跳轉。 */
  goto(levelId, snapshot) {
    if (!isLevelId(levelId)) {
      console.error(`[LevelBridge] 無效的關卡 ID：${levelId}`);
      return false;
    }
    if (!isValidSnapshot(snapshot)) {
      console.error('[LevelBridge] 快照缺少 player.position / player.rotation / camera.position。');
      return false;
    }
    const ok = writeJSON(KEY.snapshot, { ...deepCopy(snapshot), savedAt: Date.now() })
      && writeJSON(KEY.current, levelId);
    if (!ok) return false; // sessionStorage 不可用時不跳轉，避免遺失狀態
    navigate(levelUrl(levelId));
    return true;
  },

  /** 關卡返回主場景：驗證 → 保存結果 → 更新紀錄 → 返回 /?from=&result= */
  finish(levelId, result) {
    if (!isLevelId(levelId)) {
      console.error(`[LevelBridge] 無效的關卡 ID：${levelId}`);
      return false;
    }
    if (typeof result !== 'string' || !RESULTS.includes(result)) {
      console.error(`[LevelBridge] 無效的結果：${result}`);
      return false;
    }

    const current = readJSON(KEY.current);
    const backUrl = new URL(ROOT_URL.href);

    if (current !== levelId) {
      // 直接開啟關卡網址（沒經過主場景）或 ID 不符：不寫入紀錄，只返回大廳。
      console.warn(`[LevelBridge] 目前進入的關卡為 ${current}，與 ${levelId} 不符；不記錄結果。`);
      navigate(backUrl);
      return false;
    }

    const records = readJSON(KEY.records, []);
    const list = Array.isArray(records) ? records : [];
    list.push({ level: levelId, result, time: Date.now() });
    writeJSON(KEY.records, list);
    removeKey(KEY.current);

    backUrl.searchParams.set('from', levelId);
    backUrl.searchParams.set('result', result);
    navigate(backUrl);
    return true;
  },

  /** 主場景讀取進入關卡前的快照；無資料或損毀回傳 null。回傳的是複本。 */
  getSnapshot() {
    const s = readJSON(KEY.snapshot);
    if (!isValidSnapshot(s)) return null;
    return deepCopy(s);
  },

  /** 讀取 URL 中的返回結果：{ level, result } 或 null。 */
  lastResult() {
    const params = new URL(window.location.href).searchParams;
    const level = params.get('from');
    const result = params.get('result');
    if (!isLevelId(level) || !RESULTS.includes(result)) return null;
    return { level, result };
  },

  /** 清除已處理的 URL Query，避免重新整理後重複處理。 */
  clearResult() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('from') && !url.searchParams.has('result')) return;
    url.searchParams.delete('from');
    url.searchParams.delete('result');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  },

  /** 目前瀏覽器工作階段的關卡紀錄（複本）。 */
  getRecords() {
    const records = readJSON(KEY.records, []);
    if (!Array.isArray(records)) return [];
    return deepCopy(records.filter(r => r && isLevelId(r.level) && RESULTS.includes(r.result)));
  },

  /** 清除本工作階段的所有遊戲資料（快照、目前關卡、關卡紀錄）。只供主場景「重新開始」使用。 */
  reset() {
    removeKey(KEY.snapshot);
    removeKey(KEY.current);
    removeKey(KEY.records);
  },

  /** 已完成的關卡 ID；只有 result === 'completed' 才算。 */
  getCompletedLevels() {
    const done = new Set(this.getRecords().filter(r => r.result === 'completed').map(r => r.level));
    return LEVEL_IDS.filter(id => done.has(id));
  },
};

export default LevelBridge;
