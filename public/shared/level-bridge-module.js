// ES Module 外殼：讓主場景以 import 取得 level-bridge.js（傳統腳本）提供的 LevelBridge。
import './level-bridge.js';

export const LevelBridge = window.LevelBridge;
LevelBridge.setRoot(new URL('../', import.meta.url));
export default LevelBridge;
