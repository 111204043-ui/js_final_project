// =====================================================================
// logic.js｜斜坡關的「遊戲規則」：輪椅怎麼動、下滑、力氣、設施缺陷、碰撞、勝負
// ---------------------------------------------------------------------
// 這個檔案不畫任何東西，只決定「發生了什麼事」。
// 發生事情時呼叫 fx('事件名')，由 main.js 負責播音效、做特效（分工清楚）。
//
// 這關想讓玩家體會的事：看起來「合法」的無障礙斜坡，爬起來處處都是設計缺陷——
//   一、坡太陡：一鬆手就往下滑，得靠手握輪圈（煞車）撐住，而且很耗力氣
//   二、濕滑磁磚：抓地力只剩三成多，推不動、煞不住
//   三、橫向坡度：路面往旁邊歪，一直被拉向沒有擋緣的邊緣
//   四、溝蓋縫隙：太慢前輪會卡進去，要連點 W 才拉得出來
//   五、直角窄道：走道又窄、全是 90 度直角彎，轉彎前不減速就會撞牆
//   六、扶手只裝了第一段
//
// 兩種移動模式（pl.mz 決定用哪一種）：
//   ・直路（pl.mz = false）：用 s（沿坡距離）和 rel（離中線多遠）算，W 一定是往上推
//   ・直角窄道（pl.mz = true）：用世界座標 (x, y) 算。W/A/S/D 就是上／左／下／右，
//     「推」是順著這一段的上坡方向、反方向是煞車、垂直的兩個鍵是轉向
//
// 用到的課堂語法：
//   ・陣列的高階函式（callback）：map 建立關卡、filter／some／find 找設施、forEach 逐一更新
//   ・箭頭函式（含預設參數）：const fatigue = () => ...、function buildLevel(full = true)
//   ・物件：pl（玩家狀態）、input（按鍵）、stats（統計）
//   ・流程控制：if / else if、三元運算子、for 迴圈
//   ・碰撞偵測（W12）：直路看 |rel| + 輪椅半寬 ≥ 斜坡半寬；窄道把輪椅當圓、走道當矩形；溝蓋看前輪穿越
// =====================================================================

// scene＝現在在哪個階段：ready（開場）→ play（遊戲中）→ falling（碰到邊緣）→ 自動重來
//                       或 end（到頂）→ arrive（進門動畫）→ outro（結局畫面）
// ending＝結局代號：top（到頂）、weary（到頂，但重來了三次以上）、edge（碰到邊緣，只在失敗時用），會傳回主場景
let scene = 'ready', ending = '';
let pl, stats, grates, timeUsed = 0, fails = 0, tip, seen, shake = 0, prevFront;
const input = {w: false, a: false, s: false, d: false};     // 目前按住哪些鍵
const START_S = 140;
const WEARY_FAILS = 3;                                      // 重來幾次以上，結局算「疲憊」
// 回饋（音效、跳字、震動）交給 main.js 處理；這裡只負責說「發生了什麼事」
const fx = (type, n = 0) => { if (window.onFx) window.onFx(type, n); };

// ===== 1. 建立關卡 =====
// full＝true 是整個重來（統計歸零）；false 是碰到邊緣後重新出發（統計和重來次數保留）
function buildLevel(full = true){
  grates = LEVEL.grates.map(g => ({...g, hit: false}));          // 展開運算子：複製一份有「卡過沒」狀態的溝蓋
  // s,x,vs,vx 是直路用的；y,vy,seg 是窄道用的；ang 是輪椅朝向（畫面用）
  pl = {s: START_S, x: CX, y: yw(START_S), vs: 0, vx: 0, vy: 0, mz: false, seg: 0, ang: 0, gradeNow: 0,
        stam: 100, stuck: 0, wheelA: 0, pushPh: 0, handY: 10, grip: 0, tremble: 0,
        sliding: false, edgeNear: false, margin: 99, wet: false, fallT: 0, fallDir: {x: 1, y: 0}, resting: false};
  if (full){ stats = {slides: 0, stucks: 0, rattles: 0, tired: 0, nearMiss: 0}; timeUsed = 0; fails = 0; seen = {}; }
  tip = null; shake = 0; prevFront = START_S + CHAIR_F;
  input.w = input.a = input.s = input.d = false;
}

// ===== 2. 碰撞偵測與查詢 =====
// 輪椅有沒有踩在濕滑磁磚上：前後範圍重疊，而且左右也有碰到那一半
const onWetPatch = (rel) => LEVEL.wets.some(w =>
  pl.s + CHAIR_F > w.s && pl.s - CHAIR_R < w.s + w.len &&
  (w.side === 0 || (w.side < 0 ? rel - CHAIR_HW < 15 : rel + CHAIR_HW > -15)));
// 往前看 ahead 這麼遠，有沒有某個設施（教學提示用）
const ahead = (arr, key = 's', d = 280) => arr.some(o => o[key] > pl.s && o[key] < pl.s + d);
// 提示：第一次遇到某件事才出現一次
function teach(key, text, t = 4){ if (seen[key]) return; seen[key] = true; tip = {text, t}; }
// 力氣越少，推的力量越小（40 以上完全正常）
const fatigue = () => 0.2 + 0.8*Math.min(1, Math.max(0, pl.stam/40));
// 畫面上方「現在這段」的關鍵字：前方有濕滑／溝蓋就先提醒，不然顯示這段的名字
function tagNow(){
  if (!pl.mz){
    const w = LEVEL.wets.find(w => pl.s + 240 > w.s && pl.s < w.s + w.len);
    if (w) return {tag: '濕滑', icon: 'wet', hot: true};
    const g = LEVEL.grates.find(g => pl.s + 200 > g.s && pl.s < g.s + g.len);
    if (g) return {tag: '縫隙', icon: 'grate', hot: true};
  }
  const c = sectionAt(pl.s);
  return {tag: c.tag, icon: c.icon, hot: c.grade > 0.03 || !!c.cross || c.icon === 'narrow'};
}
// 按鍵 ↔ 方向（畫面座標：上是 y 變小）。窄道裡每個方向都有一顆鍵
const KEY_DIR = {w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0]};
const keyOf = (dx, dy) => Object.keys(KEY_DIR).find(k => KEY_DIR[k][0] === dx && KEY_DIR[k][1] === dy);

// 每一格都要做的雜事：提示倒數、震動衰減、邊緣警告、摔出去。回傳 true＝這格摔出去了
function endFrame(dt, margin, out){
  if (tip && (tip.t -= dt) <= 0) tip = null;
  shake = Math.max(0, shake - dt);
  pl.margin = margin;
  const near = margin < CONFIG.edgeWarn;
  if (near && !pl.edgeNear){ stats.nearMiss++; fx('edgeWarn'); }
  pl.edgeNear = near;
  if (margin <= 0){
    scene = 'falling'; ending = 'edge'; pl.fallDir = out; pl.fallT = 0; fails++; tip = null;
    fx('edge'); return true;
  }
  return false;
}
// 力氣與休息：兩種模式共用。pushing／braking／flat 由各自的模式算出來
function staminaStep(dt, pushing, braking, flat, grade, speed){
  if (pushing){ pl.stam -= CONFIG.drain*(0.6 + grade*20)*dt; pl.pushPh += dt*8*(0.5 + 0.5*fatigue()); }
  if (braking && !flat) pl.stam -= CONFIG.brakeDrain*dt;
  // 休息：只有在平台上、手離開輪圈才會回力氣
  pl.resting = flat && !pushing && pl.stuck <= 0 && speed < 0.3;
  if (pl.resting) pl.stam += CONFIG.rest*dt*(braking ? 0.5 : 1);
  pl.stam = Math.max(0, Math.min(100, pl.stam));
  if (pl.stam < 25 && pl.stam > 0) teach('tired', '力氣快沒了，到平台上放開按鍵休息', 5);
  if (pl.stam <= 0 && !pl.exhausted){ pl.exhausted = true; stats.tired++; fx('tired'); }
  if (pl.stam > 30) pl.exhausted = false;
}
// 下滑偵測（加一點遲滯，避免在邊界上一直重複觸發）；v 是沿著上坡方向的速度
function slideCheck(v){
  const sliding = v < (pl.sliding ? -0.05 : -0.25);
  if (sliding && !pl.sliding){ stats.slides++; fx('slide'); teach('slide', '太慢會往下滑，按住 S 用手握住輪圈煞車', 5); }
  pl.sliding = sliding;
}

// ===== 3. 每一格畫面都會執行一次的主邏輯 =====
// dt＝跟上一格差幾秒；乘上 k（以 60fps 為基準）讓快的電腦和慢的手機玩起來速度一樣
function update(dt){ if (pl.mz) updateMaze(dt); else updateRamp(dt); }

// ---------- 3-1. 直路（s／rel 座標）----------
function updateRamp(dt){
  const k = dt*60;
  timeUsed += dt;
  const sec = sectionAt(pl.s), grade = sec.grade*CONFIG.gravityK, cross = sec.cross || 0;
  const rel = pl.x - cxAt(pl.s);
  const wet = onWetPatch(rel), grip = wet ? CONFIG.wetGrip : 1;      // grip＝抓地力，1 是正常
  const flat = grade < 0.005, f = fatigue();
  const pushing = input.w && pl.stuck <= 0, braking = input.s && !input.w;
  if (wet && !pl.wet) fx('wet');
  pl.wet = wet; pl.gradeNow = grade;

  // ---- 前後：重力往下拉、推往上加速、煞車握住輪圈 ----
  let acc = -grade;                                                  // 坡越陡，往下拉越用力
  if (grade > 0 && pl.vs < CONFIG.slideBelow) acc -= CONFIG.slideExtra*grade/0.03;   // 太慢：額外往下滑（越慢越難爬）
  if (pushing && pl.vs < CONFIG.maxSpeed*f) acc += CONFIG.push*f*grip;   // 力氣少、地面滑，推出來的力就少
  pl.vs += acc*k;
  if (braking){
    const b = CONFIG.brake*grip*k;                                   // 濕的時候手握不住，煞車也變弱
    pl.vs = pl.vs < 0 ? Math.min(0, pl.vs + b) : Math.max(0, pl.vs - b*2.5);
  }
  pl.vs *= Math.pow(CONFIG.friction, k);
  if (Math.abs(pl.vs) < 0.02 && flat && !input.w) pl.vs = 0;
  if (pl.stuck > 0) pl.vs = 0;                                       // 卡住：動不了，也不會滑
  pl.vs = Math.max(-6, Math.min(pl.vs, CONFIG.maxSpeed*1.1));
  staminaStep(dt, pushing, braking, flat, grade, Math.abs(pl.vs));

  // ---- 左右：A/D 轉向（越慢越難轉）、橫坡一直把你往旁邊拉 ----
  const dir = (input.d ? 1 : 0) - (input.a ? 1 : 0);
  const steerK = (wet ? 0.5 : 1)*(0.45 + 0.55*Math.min(1, Math.abs(pl.vs)/1.2));
  pl.vx += (dir*CONFIG.steer*steerK + cross)*k;
  pl.vx *= Math.pow(wet ? 0.965 : CONFIG.sideFriction, k);

  // ---- 移動 ----
  pl.s += pl.vs*k; pl.x += pl.vx*k;
  if (pl.s <= 0){ pl.s = 0; pl.vs = Math.max(0, pl.vs); }
  pl.wheelA += pl.vs*k;
  slideCheck(pl.vs);
  pl.ang = Math.max(-0.4, Math.min(0.4, pl.vx*0.12));              // 朝向：跟著橫向速度微微轉

  // ---- 設施：溝蓋。前輪穿越溝蓋的那一瞬間判斷速度 ----
  const front = pl.s + CHAIR_F - 8;
  grates.forEach(g => {
    if (front < g.s - 30) g.hit = false;
    if (!g.hit && prevFront < g.s && front >= g.s && pl.vs > 0){
      g.hit = true;
      if (pl.vs >= CONFIG.grateSafe){ pl.vs *= 0.7; pl.stam -= 2; stats.rattles++; shake = Math.max(shake, 0.4); fx('rattle'); }
      else { pl.vs = 0; pl.vx *= 0.3; pl.stuck = 4; pl.s = g.s - CHAIR_F + 8; stats.stucks++; fx('stuckGrate'); teach('stuck', '前輪卡進縫隙了，連點 W 拉出來', 6); }
    }
  });
  prevFront = pl.s + CHAIR_F - 8;
  pl.y = yw(pl.s);

  // ---- 教學提示：第一次碰到才出現一次 ----
  if (timeUsed > 0.3) teach('start', '按住 W 往上推，A / D 轉向', 5);
  if (ahead(LEVEL.grates)) teach('grate', '前面有排水溝蓋，要衝過去（太慢會卡住）');
  if (ahead(LEVEL.wets)) teach('wet', '濕滑的磁磚，繞開走乾的那一邊');
  if (cross) teach('cross', '路面往右歪，按住 A 頂回來，別靠近右邊邊緣');
  if (pl.s > MAZE_A - 320) teach('mazeSoon', '前面是直角窄道：先在平台上把力氣休息滿', 5);

  // ---- 進入直角窄道：圓心過了窄道入口線，就換成窄道的二維移動 ----
  if (pl.y < MAZE.y0){
    pl.mz = true; pl.seg = 0; pl.vy = -pl.vs; pl.vs = 0;
    teach('maze', '直角窄道：W A S D 就是上下左右，轉彎前先減速（S 煞車），別撞牆', 7);
    return updateMazeEdge(dt);
  }
  // ---- 邊緣：輪子碰到斜坡邊緣就摔出去（輸了，從頭來）----
  let margin = widthAt(pl.s)/2 - CHAIR_HW - Math.abs(pl.x - cxAt(pl.s));
  // 窄道入口前面：平台上緣除了入口都是牆，太靠近牆的話圓心要在入口寬度裡
  if (pl.y < MAZE.y0 + CHAIR_RAD) margin = Math.min(margin, MAZE_M - Math.abs(pl.x - CX));
  endFrame(dt, margin, {x: Math.sign(pl.x - cxAt(pl.s)) || 1, y: 0});
}

// ---------- 3-2. 直角窄道（世界座標 x, y）----------
// 以「這一段的上坡方向 t」為準：推＝按 t 方向的鍵；煞車＝按反方向的鍵；其他兩個鍵＝轉向
function updateMaze(dt){
  const k = dt*60;
  timeUsed += dt;
  pl.seg = mazeSegAt(pl.x, pl.y, pl.seg);
  const g = MAZE.segs[pl.seg], flat = mazeFlat(pl.x, pl.y);
  const grade = flat ? 0 : LEVEL.maze.grade*CONFIG.gravityK, f = fatigue();
  pl.gradeNow = grade;
  const pushing = input[keyOf(g.tx, g.ty)], braking = input[keyOf(-g.tx, -g.ty)] && !pushing;
  const dir = (input[keyOf(g.nx, g.ny)] ? 1 : 0) - (input[keyOf(-g.nx, -g.ny)] ? 1 : 0);

  // 速度拆成「沿著走道」va 和「垂直走道」vc 兩個分量，各自用各自的規則
  let va = pl.vx*g.tx + pl.vy*g.ty, vc = pl.vx*g.nx + pl.vy*g.ny;
  let acc = -grade;
  if (grade > 0 && va < CONFIG.slideBelow) acc -= CONFIG.slideExtra*grade/0.03;
  if (pushing && va < CONFIG.maxSpeed*f) acc += CONFIG.push*f;
  va += acc*k;
  if (braking){ const b = CONFIG.brake*k; va = va < 0 ? Math.min(0, va + b) : Math.max(0, va - b*2.5); }
  va *= Math.pow(flat ? CONFIG.cornerFriction : CONFIG.friction, k);   // 轉角平台摩擦大一點：停得住
  if (Math.abs(va) < 0.02 && flat && !pushing) va = 0;
  va = Math.max(-6, Math.min(va, CONFIG.maxSpeed*1.1));
  const steerK = 0.45 + 0.55*Math.min(1, Math.abs(va)/1.2);
  vc += dir*CONFIG.steer*steerK*k;
  vc *= Math.pow(CONFIG.sideFriction, k);
  pl.vx = va*g.tx + vc*g.nx; pl.vy = va*g.ty + vc*g.ny;
  staminaStep(dt, pushing, braking, flat, grade, Math.hypot(va, vc));

  pl.x += pl.vx*k; pl.y += pl.vy*k;
  pl.wheelA += va*k;
  slideCheck(va);
  pl.ang = g.ang + Math.max(-0.35, Math.min(0.35, vc*0.15));       // 朝向：順著這一段的方向（轉彎時會跟著轉）

  // ---- 退回平台：整台車滑出窄道入口，換回直路模式 ----
  if (pl.y > MAZE.y0 && Math.abs(pl.x - CX) <= MAZE_M + 1){
    pl.mz = false; pl.s = YTOP - pl.y; pl.vs = -pl.vy; pl.vy = 0; prevFront = pl.s + CHAIR_F - 8; pl.ang = 0;
    return;
  }
  updateMazeEdge(dt);
}
// 窄道的邊緣與到頂判斷
function updateMazeEdge(dt){
  pl.s = mazeS(pl.x, pl.y, MAZE.segs[pl.seg]);
  // 撞到牆：圓心不在任何一段走道裡
  if (!mazeAllowed(pl.x, pl.y)) return endFrame(dt, 0, mazeOut(pl.x, pl.y));
  if (endFrame(dt, mazeMargin(pl.x, pl.y, CONFIG.edgeWarn), mazeOut(pl.x, pl.y))) return;
  // ---- 到頂：車頭碰到入口 ----
  if (pl.y - CHAIR_F <= WALL_Y + 4){ scene = 'end'; ending = fails >= WEARY_FAILS ? 'weary' : 'top'; tip = null; fx('home'); }
}

// ===== 4. 連點 W（只在被溝蓋卡住時有用）=====
// 每按一下就把前輪拉出來一點；按住不放（長按重複）不算，所以要「連點」
function tapW(){
  if (scene !== 'play' || pl.stuck <= 0) return;
  pl.stuck--; pl.stam = Math.max(0, pl.stam - 2); fx('wiggle');
  if (pl.stuck <= 0){ pl.vs = 0.9; fx('unstuck'); }
}

// ===== 5. 結算 =====
function result(){
  return {seconds: Math.round(timeUsed), fails, ...stats};
}
