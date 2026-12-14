// 水窪關：遊戲邏輯（關卡、天氣、輪椅物理、碰撞偵測）
// 水窪、路人、暴雨觸發點都是「物件陣列」，用 filter / map / some 這些 callback 處理。

// ===== 3. 建立關卡 =====
function buildLevel(p){
  p.randomSeed(11);
  puddles = [];
  let x = 700;
  while (x < WORLD - 500){ const w = p.random(90, 200); puddles.push({x, w}); x += w + p.random(350, 650); }
  // 有幾灘水窪前面埋了「暴雨觸發點」，讓暴雨剛好在水窪前落下
  triggers = puddles.filter((_, i) => i % 2 === 1).map(pd => ({x: pd.x - 260, used: false}));
  npcs = [1, 4].filter(i => puddles[i]).map(i => ({pd: puddles[i], x: puddles[i].x - 160, state: 'wait', t: 0}));
  pl = {x: 80, v: 0, wet: 0, wobble: 0, wheelA: 0, inWater: false};
  weather = {phase: 'clear', t: 4};
  held.length = 0; timeUsed = 0; fallT = 0; flash = 0; dark = 0; msg = {text: '', t: 0};
}
// 碰撞偵測：輪椅的 x 座標有沒有落在任何一灘水窪的範圍內（左邊界 < x < 右邊界）
const inWater = x => puddles.some(pd => x > pd.x && x < pd.x + pd.w);
function say(text, t = 1.6){ msg = {text, t}; }

// ===== 4. 天氣節奏：雨停 → 小雨 →（打雷預告）→ 暴雨 → 小雨 → 雨停 =====
function setPhase(p, ph){
  weather.phase = ph;
  if (ph === 'clear') weather.t = p.random(5, 8);
  if (ph === 'light') weather.t = p.random(2, 4);
  if (ph === 'warn'){ weather.t = CONFIG.warnDur; flash = 1; say('轟隆——要下大雨了！'); }
  if (ph === 'storm') weather.t = CONFIG.stormDur;
}
function updateWeather(p, dt){
  weather.t -= dt;
  for (const tr of triggers){
    if (!tr.used && pl.x > tr.x && (weather.phase === 'clear' || weather.phase === 'light')){ tr.used = true; setPhase(p, 'warn'); }
  }
  if (weather.t <= 0){
    const next = {clear:'light', light: weather.last === 'storm' ? 'clear' : 'warn', warn:'storm', storm:'light'}[weather.phase];
    weather.last = weather.phase; setPhase(p, next);
  }
  const target = {clear:0, light:0.35, warn:0.75, storm:0.9}[weather.phase];
  dark += (target - dark) * Math.min(1, dt*2);
  if (weather.phase === 'storm' && Math.random() < dt*0.6) flash = 0.6;
  flash = Math.max(0, flash - dt*3);
}

// ===== 5. 輪椅與路人 =====
function update(p, dt){
  timeUsed += dt;
  updateWeather(p, dt);
  const a = action(), water = inWater(pl.x);
  const grip = water ? CONFIG.waterGrip : 1;
  if (a === 'push') pl.v += CONFIG.push * grip;
  if (a === 'brake'){
    if (pl.v > 0.05) pl.v = Math.max(0, pl.v - CONFIG.brake * grip);
    else pl.v = Math.max(-0.8, pl.v - 0.03);           // 停住後再按就往後退
    if (water && pl.v > CONFIG.wobbleSpeed) pl.wobble += CONFIG.wobbleRate*0.5*dt; // 水上急煞也會晃
  }
  pl.v *= water ? CONFIG.waterFriction : CONFIG.friction;
  if (a !== 'brake' && Math.abs(pl.v) < 0.02) pl.v = 0;
  pl.v = Math.min(pl.v, CONFIG.maxSpeed);
  pl.x = Math.max(40, pl.x + pl.v);
  pl.wheelA += pl.v / 26;

  if (water && !pl.inWater && pl.v > CONFIG.wobbleSpeed) say('好滑！');
  pl.inWater = water;
  if (water && pl.v > CONFIG.wobbleSpeed) pl.wobble += (pl.v - CONFIG.wobbleSpeed + 0.3) * CONFIG.wobbleRate * dt;
  else if (!water) pl.wobble = Math.max(0, pl.wobble - CONFIG.wobbleRecover*dt);

  // 淋雨：撐傘時不會濕
  if (a !== 'umb'){
    if (weather.phase === 'light' || weather.phase === 'warn') pl.wet += CONFIG.lightRain*dt;
    if (weather.phase === 'storm') pl.wet += CONFIG.stormRain*dt;
  }

  // 路人：走到同一灘水滑一下，站起來就走了
  for (const n of npcs){
    if (n.state === 'wait' && n.pd.x - camX < W + 100) n.state = 'walk';
    if (n.state === 'walk'){ n.x += 1.3; if (n.x > n.pd.x + n.pd.w/2){ n.state = 'slip'; n.t = 0; } }
    else if (n.state === 'slip'){ n.t += dt; if (n.t > 0.7){ n.state = 'up'; n.t = 0; } }
    else if (n.state === 'up'){ n.t += dt; if (n.t > 1.2) n.state = 'gone'; }
    else if (n.state === 'gone') n.x += 1.6;
  }

  if (msg.t > 0) msg.t -= dt;
  pl.wet = Math.min(pl.wet, 100);
  if (pl.wobble >= 100){ pl.wobble = 100; scene = 'falling'; ending = 'fall'; }
  else if (pl.wet >= 100){ scene = 'end'; ending = 'soaked'; }
  else if (pl.x >= WORLD - 120){ scene = 'end'; ending = 'home'; }
}
