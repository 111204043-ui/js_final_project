// 水窪關：參數設定（物件）
// 所有手感參數集中在 CONFIG 物件，調整遊戲難度只要改這裡。

// ===== 1. 可調參數 =====
const DEFAULTS = {
  push: 0.07,         // 推一下的加速度
  maxSpeed: 3.2,      // 最高速度
  friction: 0.985,    // 乾地滑行損耗（越小越快停）
  waterFriction: 0.997,// 水上滑行損耗（越接近 1 越停不下來）
  brake: 0.12,        // 煞車力道
  waterGrip: 0.35,    // 水上推／煞的效果（手滑）
  wobbleSpeed: 1.6,   // 水上超過這個速度就開始晃
  wobbleRate: 70,     // 晃動累積速度
  wobbleRecover: 40,  // 離開水窪後晃動恢復
  lightRain: 2.2,     // 小雨每秒濕度
  stormRain: 14,      // 暴雨每秒濕度
  stormDur: 3,        // 暴雨秒數
  warnDur: 1.8,       // 打雷預告秒數
};
const LABELS = {
  push:['推力',0.02,0.2,0.005], maxSpeed:['最高速度',1,6,0.1], friction:['乾地滑行損耗',0.95,0.999,0.001],
  waterFriction:['水上滑度',0.98,1,0.001], brake:['煞車力道',0.02,0.4,0.01], waterGrip:['水上手滑（推／煞效果）',0.05,1,0.01],
  wobbleSpeed:['開始晃的速度',0.3,4,0.1], wobbleRate:['晃動累積',0,200,5], wobbleRecover:['晃動恢復',0,120,5],
  lightRain:['小雨濕度/秒',0,8,0.1], stormRain:['暴雨濕度/秒',0,40,0.5], stormDur:['暴雨秒數',1,8,0.5], warnDur:['打雷預告秒數',0.5,4,0.1],
};
const CONFIG = {...DEFAULTS};

// ===== 2. 常數 =====
const W = 640, H = 360, GROUND = 252, WORLD = 5200, SCREEN_X = 270;
const WALK_PX_PER_SEC = 240;   // 一般人走路的速度，用來換算「走路只要 3 分鐘」
const QUOTE = '「車車需雙手操控，都直接淋雨」';
const PHASE_NAME = {clear:'雨停', light:'小雨', warn:'要下大雨了', storm:'暴雨'};

let scene = 'title', ending = '';
let pl, puddles, npcs, triggers, weather, drops, camX, timeUsed, fallT, flash, dark, msg;
const held = [];               // 正在按住的動作，最後按的那個才算數（一次只能做一件事）
const action = () => held[held.length-1] || null;
