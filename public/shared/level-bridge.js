// LevelBridge — 主場景與四個關卡之間唯一的溝通介面。
// 介面規格：docs/LEVEL_INTEGRATION_API.md
// 本檔是「傳統 <script>」格式（無 export），載入後提供 window.LevelBridge：
//   關卡頁：<script src="../../shared/level-bridge.js"></script>
//   主場景（ES Module）：import { LevelBridge } from '../../shared/level-bridge-module.js'
// 路徑由 document.currentScript 推算（模組外殼會再以 setRoot 指定），部署在子路徑也能運作。
// 基礎行為沿用 level-bridge-og.js：goto → /levels/<id>/；finish → /?from=<id>&result=<result>。
(function () {
'use strict';
if (window.LevelBridge) return; // 避免重複載入

const LEVEL_IDS = Object.freeze(['ramp', 'rain', 'toilet', 'bus']);
const RESULTS = Object.freeze(['completed', 'returned', 'failed']);

const KEY = Object.freeze({
  snapshot: 'lobbystreet.snapshot',
  current: 'lobbystreet.currentLevel',
  records: 'lobbystreet.records',
});

// 正式關卡實際回報的結局 → API 規定的三種結果。
// ramp: top/weary/edge/giveup；rain: home/soaked/fall/sick；toilet: complete。
const RESULT_ALIASES = Object.freeze({
  top: 'completed', weary: 'completed', home: 'completed', soaked: 'completed', complete: 'completed',
  edge: 'failed', fall: 'failed', sick: 'failed',
  giveup: 'returned',
});
function normalizeResult(r) {
  if (typeof r !== 'string') return null;
  if (RESULTS.includes(r)) return r;
  return Object.prototype.hasOwnProperty.call(RESULT_ALIASES, r) ? RESULT_ALIASES[r] : null;
}

// 網站根目錄（含結尾 /）。classic 載入時由 currentScript 推算：.../shared/level-bridge.js → .../
let ROOT_URL = (() => {
  try {
    const src = document.currentScript && document.currentScript.src;
    if (src) return new URL('../', src);
  } catch (_) { /* ignore */ }
  return new URL('../', document.baseURI);
})();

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
const LevelBridge = {
  LEVEL_IDS,

  /** 模組外殼用：指定網站根目錄。 */
  setRoot(url) { ROOT_URL = new URL(url); },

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
    const normalized = normalizeResult(result);
    if (!normalized) {
      console.error(`[LevelBridge] 無效的結果：${result}`);
      return false;
    }
    result = normalized;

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

window.LevelBridge = LevelBridge;
})();
