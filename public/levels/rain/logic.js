// =====================================================================
// logic.js｜水窪關的「遊戲規則」：天氣、輪椅怎麼動、四種雨天困境、勝負判定
// ---------------------------------------------------------------------
// 這個檔案不畫任何東西，只決定「發生了什麼事」。
// 發生事情時呼叫 fx('事件名')，由 main.js 負責播音效、做特效（分工清楚）。
//
// 四種雨天困境（也是關卡想讓玩家體會的事）：
//   一、後方來車濺水：車開過路邊積水，水潑到身上（撐傘只擋一半）
//   二、手圈濕滑：越濕，推的時候越容易打滑推空
//   三、水窪藏坑：水窪看起來都一樣，有些底下藏著坑，衝太快會翻車
//   四、巷口斜坡：下坡越滑越快、坡底積水、上坡一放手就往後滑
//
// 用到的課堂語法：
//   ・陣列的高階函式（callback）：map 建立關卡、filter 篩選、find 找水窪、
//     some 判斷有沒有車、forEach 逐一更新
//   ・箭頭函式：const inside = (x, obj, pad = 0) => ...（含預設參數）
//   ・物件：pl（玩家狀態）、stats（統計）、weather（天氣）
//   ・流程控制：if / else if、三元運算子、for 迴圈
//   ・碰撞偵測（W12）：inside() 判斷輪椅的 x 有沒有落在水窪範圍裡
// =====================================================================

// scene＝現在在哪個階段：ready（開場）→ play（遊戲中）→ falling（翻車/感冒）或 end（到家）→ outro（結局畫面）
// ending＝結局代號：home（到家）、soaked（到家但濕透）、fall（翻車）、sick（感冒），會傳回主場景
let scene = 'ready', ending = '';
let pl, stats, puddles, splashes, cars, sprays, waves, weather, timeUsed, fallT, flash, dark, shake, msg, tip, wetFlash, firstPit, seen;
const held = [];                               // 正在按住的動作（目前只有 'umb' 撐傘）。用陣列是因為「最後按下的那個才算數」
const action = () => held[held.length-1] || null;
const START_X = 380;
let lastTap = -1;
// 回饋（音效、跳字、震動）交給 main.js 處理；這裡只負責說「發生了什麼事」
const fx = (type, n = 0) => { if (window.onFx) window.onFx(type, n); };

// ===== 1. 建立關卡 =====
function buildLevel(){
  puddles = LEVEL.puddles.map(p => ({...p, found: false}));
  // 巷口坡底的積水也算水窪（spread 複製一份再加進去）
  puddles = [...puddles, ...LEVEL.alleys.map(a => ({x: a.x + a.ramp, w: a.flat, deep: false, alley: true, found: false}))];
  splashes = LEVEL.splashes.map(s => ({...s, state: 'idle'}));
  cars = []; sprays = []; waves = [];
  pl = {x: START_X, strokeT: 0, v: 0, wet: 0, wobble: 0, wheelA: 0, handA: -1.4, stroke: 0, slip: false, slipT: 0, stuck: 0, tip: 0, inWater: false};
  stats = {slips: 0, splashed: 0, pits: 0, stormSec: 0, taps: 0};
  weather = {phase: 'calm', t: LEVEL.weather[0], i: 0};
  held.length = 0; timeUsed = 0; fallT = 0; flash = 0; dark = 0.15; shake = 0; wetFlash = 0;
  msg = {text: '', t: 0}; tip = null; firstPit = true; seen = {}; lastTap = -1;
}

// ===== 2. 碰撞偵測 =====
// 輪椅的 x 有沒有落在某個範圍內（左邊界 < x < 右邊界）
const inside = (x, obj, pad = 0) => x > obj.x - pad && x < obj.x + obj.w + pad;
const puddleAt = x => puddles.find(pd => inside(x, pd));
// say／teach：記錄當下的狀況文字。畫面目前不顯示（為了減少字），保留方便除錯與之後加字幕
function say(text, t = 1.6){ msg = {text, t}; }
// 指向按鈕的小提示：第一次遇到某件事才出現
function teach(key, text, btn, t = 3){ if (seen[key]) return; seen[key] = true; tip = {text, btn, t}; }

// ===== 3. 天氣：午後雷陣雨，一陣一陣 =====
// 雨小（快走）→ 打雷預告 → 暴雨（要撐傘）→ 雨小 …
function setPhase(ph){
  weather.phase = ph;
  if (ph === 'warn'){ weather.t = CONFIG.warnDur; flash = 1; fx('thunder'); say('打雷了，暴雨要來了', 1.8); teach('storm', '暴雨要來了，按住「撐傘」', 'umb', 4); }
  if (ph === 'storm'){ weather.t = CONFIG.stormDur; fx('storm'); }
  if (ph === 'calm'){ fx('clear'); weather.i++; weather.t = LEVEL.weather[weather.i % LEVEL.weather.length]; say('雨變小了，趁現在快走', 1.6); }
}
function updateWeather(dt){
  weather.t -= dt;
  if (weather.t <= 0) setPhase({calm: 'warn', warn: 'storm', storm: 'calm'}[weather.phase]);
  const target = {calm: 0, warn: 0.45, storm: 0.85}[weather.phase];
  dark += (target - dark) * Math.min(1, dt*2);
  if (weather.phase === 'storm' && Math.random() < dt*0.5) flash = 0.5;
  flash = Math.max(0, flash - dt*3);
}
const rainAmount = () => ({calm: 0, warn: 0.35, storm: 1}[weather.phase]);

// ===== 4. 困境一：後方來車濺水 =====
function updateSplashes(dt, camX){
  splashes.filter(s => s.state === 'idle' && pl.x > s.x - 420).forEach(s => {
    s.state = 'coming';
    cars.push({x: camX - 520, v: 15, target: s, done: false});
  });
  cars.forEach(c => {
    c.x += c.v * dt * 60;
    const s = c.target;
    if (!c.done && c.x + 120 > s.x + s.w/2){
      c.done = true; s.state = 'done'; shake = 0.5;
      waves.push({x: s.x + s.w/2, w: s.w + 120, t: 0});
      for (let i = 0; i < 70; i++) sprays.push({x: s.x + Math.random()*s.w, y: CURB + 20, vx: 1 + Math.random()*6, vy: -7 - Math.random()*12, r: 3 + Math.random()*6, life: 1});
      if (inside(pl.x, s, 110)){
        const hit = action() === 'umb' ? CONFIG.splashWet*0.5 : CONFIG.splashWet;
        pl.wet += hit; stats.splashed++; wetFlash = 1; fx('splash', hit);
        say(action() === 'umb' ? '傘擋不住從旁邊潑來的水' : '被車濺了一身', 2);
      } else { say('還好有停下來', 1.2); fx('dodge'); }
    }
  });
  cars = cars.filter(c => c.x - camX < W + 400);
  sprays.forEach(p => { p.x += p.vx * dt*60; p.y += p.vy * dt*60; p.vy += 0.6 * dt*60; p.life -= dt*1.2; });
  sprays = sprays.filter(p => p.life > 0);
  waves.forEach(w => w.t += dt); waves = waves.filter(w => w.t < 0.6);
  wetFlash = Math.max(0, wetFlash - dt*2);
}
// 有車正在靠近、還沒濺到 → 介面顯示「後方來車」
const carWarning = () => cars.some(c => !c.done);

// 輪子踩進水裡濺起的水花
function wheelSplash(n, power){
  for (let i = 0; i < n; i++) sprays.push({x: pl.x - 10 + Math.random()*30, y: LANE_Y + dipAt(pl.x) - 4, vx: -2 + Math.random()*4 + power*0.4, vy: -3 - Math.random()*power*1.6, r: 4 + Math.random()*5, life: 0.8});
}

// ===== 5. 每一格畫面都會執行一次的主邏輯 =====
// dt＝跟上一格差幾秒；乘上 k（以 60fps 為基準）讓快的電腦和慢的手機玩起來速度一樣
function update(dt, camX){
  const k = dt * 60;                           // 以 60fps 為基準的倍率
  timeUsed += dt;
  updateWeather(dt);
  updateSplashes(dt, camX);

  const a = action(), pd = puddleAt(pl.x), water = !!pd;
  // 困境二：手圈濕滑 —— 越濕、或輪子在水裡，推一下的效果就越差（grip＝抓地力，1 是正常）
  const grip = (water ? CONFIG.waterGrip : 1) * (1 - pl.wet/100*0.3);

  // 推的手部動畫：點一下，手沿著輪圈往前推，再收回來
  if (pl.strokeT > 0){ pl.strokeT = Math.max(0, pl.strokeT - dt); const k2 = 1 - pl.strokeT/0.28; pl.handA = k2 < 0.6 ? -2.1 + 1.6*(k2/0.6) : -0.5 - 1.6*((k2-0.6)/0.4); if (pl.slip) pl.handA += 0.6; }
  else pl.handA += (-1.4 - pl.handA) * Math.min(1, dt*10);
  pl.slipT = Math.max(0, pl.slipT - dt);

  // 困境四：巷口斜坡 —— 下坡越滑越快，上坡一放手就往後滑
  const grade = (dipAt(pl.x + 2) - dipAt(pl.x - 2)) / 4;
  if (grade > 0.01) pl.v += CONFIG.downhill * k;
  if (grade < -0.01) pl.v -= CONFIG.slope * k;

  pl.v *= Math.pow(water ? CONFIG.waterFriction : CONFIG.friction, k);
  if (Math.abs(pl.v) < 0.03 && Math.abs(grade) <= 0.01) pl.v = 0;
  if (pl.stuck > 0) pl.v = 0;
  pl.v = Math.max(-3, Math.min(pl.v, grade > 0.01 ? 8 : CONFIG.maxSpeed));
  pl.x = Math.max(START_X - 120, pl.x + pl.v * k);
  pl.wheelA += pl.v * k / 32;

  // 衝進水窪：太快會濺自己一身、重心不穩
  if (water && !pl.inWater){
    if (pl.v > CONFIG.wobbleSpeed){
      pl.wobble += (pl.v - CONFIG.wobbleSpeed) * CONFIG.wobbleHit;
      const w = 3 + pl.v; pl.wet += w; fx('wade', pl.v); fx('selfsplash', w); if (pl.wobble > 40) fx('danger');
      say(pl.wobble > 60 ? '衝太快了，差點翻車' : '衝太快，水濺了自己一身', 1.6);
    } else if (pl.v > 0.4) fx('wade', pl.v); else wheelSplash(6, 1);
  }
  // 困境三：水窪藏坑 —— 看起來都一樣，推到一半才知道
  if (pd && pd.deep && !pd.found && pl.x > pd.x + pd.w*0.45){
    pd.found = true; stats.pits++; fx('pit');
    // 第一次遇到坑只會差點翻車（讓玩家學到：水窪看不出深淺），之後就沒有容錯
    if (pl.v > CONFIG.pitFall && !firstPit){ pl.wobble = 100; say('水底下有坑！', 2); }
    else if (pl.v > CONFIG.pitSafe){ pl.wobble = Math.min(firstPit ? 85 : 100, pl.wobble + 55 + (pl.v - CONFIG.pitSafe)*40); pl.v *= 0.2; say('水底下有坑！差點翻車', 2); }
    else { pl.v = 0; pl.stuck = 0.9; say('前輪卡進水裡的坑，要用力推出來', 2.2); }
    firstPit = false;
  }
  pl.inWater = water;
  if (!water) pl.wobble = Math.max(0, pl.wobble - CONFIG.wobbleRecover*dt);

  // 淋雨：雨小時幾乎不會濕；暴雨沒撐傘濕得很快（傘也遮不到膝蓋）
  const rainWet = {calm: CONFIG.calmRain, warn: CONFIG.calmRain*2, storm: CONFIG.stormRain}[weather.phase];
  const rain = rainWet * dt * (a === 'umb' ? 0.12 : 1);
  pl.wet += rain; fx('rain', rain);
  if (weather.phase === 'storm') stats.stormSec += dt;
  pl.wet = Math.min(pl.wet, 100);

  if (msg.t > 0) msg.t -= dt;
  if (tip && (tip.t -= dt) <= 0) tip = null;
  shake = Math.max(0, shake - dt);
  if (pl.wobble >= 100){ pl.wobble = 100; scene = 'falling'; ending = 'fall'; say('', 0); tip = null; fx('fall'); }
  else if (pl.wet >= 100){ scene = 'falling'; ending = 'sick'; say('全身濕透了，好冷', 2.2); tip = null; fx('sick'); }
  else if (pl.x >= LEVEL.home){ scene = 'end'; ending = pl.wet >= 80 ? 'soaked' : 'home'; tip = null; say('', 0); fx('home'); }
}

// ===== 6. 推一下（玩家每點一次左邊按鈕就會呼叫）=====
// 真實推輪椅就是一下一下重複推；撐傘時兩隻手都沒空，點了也沒用
function tapPush(){
  if (scene !== 'play' || action() === 'umb') { if (scene === 'play') fx('busy'); return; }
  const now = timeUsed; if (now - lastTap < 0.08) return; lastTap = now;
  pl.strokeT = 0.28; stats.taps++;
  const pd = puddleAt(pl.x), grip = (pd ? CONFIG.waterGrip : 1) * (1 - pl.wet/100*0.3);
  // 困境二：手圈濕滑 —— 越濕越容易推空
  const chance = pl.wet > 15 ? CONFIG.slipChance * Math.pow(pl.wet/100, 1.1) : 0;
  pl.slip = Math.random() < chance;
  // 剛滑掉的那一下，手圈還是濕的：再點也只是空轉（推了但推不動）
  if (pl.slipT > 0.2){ pl.slip = true; pl.strokeT = 0.28; pl.v *= 0.9; fx('spin'); return; }
  if (pl.slip){ stats.slips++; pl.v *= 0.6; pl.slipT = 0.6; fx('slip'); return; }
  if (pl.stuck > 0){ pl.stuck -= 0.2; if (pl.stuck <= 0) fx('unstuck'); return; }
  pl.v += CONFIG.tapPush * grip;
  fx('push');
}

// ===== 7. 結算 =====
// 一般人走這段路的時間換算成遊戲秒數，用來說「走路只要 3 分鐘，你花了 X 分鐘」
const WALK_PX_PER_SEC = 300;
function result(){
  const walkSec = (LEVEL.home - START_X) / WALK_PX_PER_SEC;
  const minutes = timeUsed / walkSec * LEVEL.walkMinutes;
  const meters = Math.round(Math.max(0, Math.min(1, (pl.x - START_X) / (LEVEL.home - START_X))) * LEVEL.meters);
  return {minutes, meters, wet: Math.round(pl.wet), ...stats};
}
