// =====================================================================
// world.js｜場景：斜坡的形狀、兩側植栽、頂端的建築
// ---------------------------------------------------------------------
// 「烘焙」的意思：場景不會動，所以開場先畫一次、存成好幾張 1280×720 的圖片（strips），
// 遊戲中每一格只要把畫面需要的那一兩張貼上去，不用每格重畫幾百個磚縫和灌木，手機也跑得順。
// 這一關往上捲動，所以是「一張一張往上疊」（水窪關是往右疊）。
//
// 用到的課堂語法：陣列＋物件（scenery 植栽清單）、find／reduce（找路段、算彎曲）、
//   箭頭函式、for 迴圈、p5 的 get()（把畫好的畫面存成圖片）
// =====================================================================

// 直角窄道的尺寸：MAZE_HW 是走道半寬；MAZE_M 是「輪椅圓心」離牆還剩多少可以活動（半寬 − 輪椅半徑）
const MAZE_A = LEVEL.maze.a, MAZE_HW = LEVEL.maze.width/2, MAZE_M = MAZE_HW - CHAIR_RAD;
const MAZE_RISE = LEVEL.maze.turns.filter(t => t[0] === 'U').reduce((sum, t) => sum + t[1], 0);   // 往上的段落加起來有多高
const YTOP = WALL_Y + MAZE_A + MAZE_RISE;   // 世界座標：坡底 s=0 在 y=YTOP，往上 y 越小（跟畫面一樣）
const WORLD_H = YTOP + 320;             // 整個世界有多高（坡底下面多留一些地面）
const yw = s => YTOP - s;               // 把「沿坡距離 s」換成世界的 y（只適用直路 s ≤ MAZE_A）
let strips = [], scenery = [];

// ===== 地形：每個位置的路段、寬度、中線（find / reduce）=====
const sstep = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3 - 2*t); };      // 平滑過渡 0→1
const sectionAt = s => LEVEL.sections.find(c => s >= c.a && s < c.b) || (s < 0 ? LEVEL.sections[0] : LEVEL.sections[LEVEL.sections.length - 1]);
// 寬度：進入新路段時，在 TAPER 這麼長的距離內慢慢變寬／變窄（像真的施工收邊）
function widthAt(s){
  const i = LEVEL.sections.indexOf(sectionAt(s)), c = LEVEL.sections[i], prev = LEVEL.sections[i - 1];
  return prev ? prev.width + (c.width - prev.width)*sstep((s - c.a)/TAPER) : c.width;
}
// 中線：每一段 bends 是一個「鼓出去」的弧，頭尾平滑接回直線
const bendAt = s => LEVEL.bends.reduce((sum, b) => (s > b.a && s < b.b) ? sum + b.amp*(1 - Math.cos(TWO_PI*(s - b.a)/(b.b - b.a)))/2 : sum, 0);
const cxAt = s => CX + bendAt(s);

// ===== 直角窄道：把 turns 變成一段一段的線段（陣列 + forEach）=====
// 每一段有起點(x1,y1)終點(x2,y2)、前進方向(tx,ty)＝這段的「上坡方向」、橫向(nx,ny)、沿路線的距離範圍 sa～sb
const DIRS = {U: [0, -1], R: [1, 0], L: [-1, 0]};
const MAZE = (() => {
  let x = CX, y = yw(MAZE_A), s = MAZE_A;
  const segs = [], verts = [{x, y}];
  LEVEL.maze.turns.forEach(([d, len]) => {
    const [tx, ty] = DIRS[d], g = {x1: x, y1: y, x2: x + tx*len, y2: y + ty*len, tx, ty, nx: -ty, ny: tx, len, sa: s, sb: s + len, ang: Math.atan2(tx, -ty)};
    segs.push(g); x = g.x2; y = g.y2; s += len; verts.push({x, y});
  });
  return {segs, verts, y0: yw(MAZE_A)};
})();
// 一段線段向外擴 m 像素的矩形（碰撞用 m＝MAZE_M，畫圖用 m＝走道半寬）
const segRect = (g, m) => ({x0: Math.min(g.x1, g.x2) - m, x1: Math.max(g.x1, g.x2) + m, y0: Math.min(g.y1, g.y2) - m, y1: Math.max(g.y1, g.y2) + m});
const inRect = (x, y, r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
// 碰撞偵測：輪椅圓心在不在「某一段走道（縮進去一個輪椅半徑）」裡；轉角處兩段重疊，所以轉角是方形的
const mazeAllowed = (x, y, m = MAZE_M) => MAZE.segs.some(g => inRect(x, y, segRect(g, m)));
// 在哪一段？先看目前這一段還在不在裡面（不換來換去），離開了才換到包含自己的那一段
function mazeSegAt(x, y, cur){
  if (inRect(x, y, segRect(MAZE.segs[cur], MAZE_M))) return cur;
  const i = MAZE.segs.findIndex(g => inRect(x, y, segRect(g, MAZE_M)));
  return i >= 0 ? i : cur;
}
// 轉角（頂點）附近是平的平台：離任何一個頂點 MAZE_HW 以內都不會下滑
const mazeFlat = (x, y) => MAZE.verts.some(v => Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) < MAZE_HW);
// 沿路線走了多遠（投影到這一段的中線上）
const mazeS = (x, y, g) => g.sa + Math.max(0, Math.min(g.len, (x - g.x1)*g.tx + (y - g.y1)*g.ty));
// 離牆還有多遠（往四個方向探測，探到牆就回傳距離；超過 maxD 就當作很安全）
function mazeMargin(x, y, maxD){
  for (let d = 2; d <= maxD; d += 2) if ([[d, 0], [-d, 0], [0, d], [0, -d]].some(([dx, dy]) => !mazeAllowed(x + dx, y + dy))) return d - 2;
  return maxD + 1;
}
// 摔出去的方向：從最近的中線往外
function mazeOut(x, y){
  let best = null;
  MAZE.segs.forEach(g => { const px = Math.max(Math.min(g.x1, g.x2), Math.min(Math.max(g.x1, g.x2), x)), py = Math.max(Math.min(g.y1, g.y2), Math.min(Math.max(g.y1, g.y2), y)), d = Math.hypot(x - px, y - py);
    if (!best || d < best.d) best = {d, dx: x - px, dy: y - py}; });
  const L = Math.hypot(best.dx, best.dy) || 1; return {x: best.dx/L, y: best.dy/L};
}
// 到斜坡的距離（負值＝在斜坡上）：擺植栽用，避免長到斜坡上
function rampDist(x, y){
  let d = 1e9;
  if (y > MAZE.y0 - 40){ const s = Math.min(MAZE_A, YTOP - y); d = Math.abs(x - cxAt(s)) - widthAt(s)/2; }
  MAZE.segs.forEach(g => { const r = segRect(g, MAZE_HW); d = Math.min(d, Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1))); });
  return d;
}

// ===== 植栽與停在旁邊的機車 =====
function layoutScenery(){
  scenery = []; randomSeed(11);
  for (let s = 40; s < MAZE_A; s += random(90, 150)){
    [-1, 1].forEach(sd => {
      const r = random(18, 34), x = cxAt(s) + sd*(widthAt(s)/2 + r + 36 + random(0, 160));
      if (x < 30 || x > W - 30) return;
      scenery.push({type: random() < 0.35 ? 'tree' : 'bush', x, y: yw(s) + random(-20, 20), r});
    });
  }
  // 直角窄道四周（包括被走道圍起來的空地）：隨機撒灌木，離斜坡太近的不要
  for (let i = 0, n = 0; i < 160 && n < 46; i++){
    const r = random(16, 30), x = random(30, W - 30), y = random(WALL_Y + 40, MAZE.y0 - 30);
    if (rampDist(x, y) > r + 26){ scenery.push({type: random() < 0.3 ? 'tree' : 'bush', x, y, r}); n++; }
  }
  // 坡底下面的空地：停了幾台機車（跟水窪關同一批）
  [[190, 90, 0.15, '#d9dcdf'], [292, 128, -0.06, '#8fb8ae'], [1010, 100, 0.1, '#c48d96'], [1106, 140, -0.12, '#9fb2cc']]
    .forEach(([x, dy, ang, col]) => scenery.push({type: 'scooter', x, y: YTOP + dy, ang, col}));
}

// ===== 斜坡的外形（畫成一個封閉的多邊形，用 inset 往內縮或往外擴）=====
const sampleS = (sa, sb) => { const a = []; for (let s = sa; s < sb; s += 8) a.push(s); a.push(sb); return a; };
function pathRamp(sa, sb, inset = 0){
  const pts = sampleS(sa, sb);
  ctx.beginPath();
  pts.forEach((s, i) => { const x = cxAt(s) - widthAt(s)/2 + inset; i ? ctx.lineTo(x, yw(s)) : ctx.moveTo(x, yw(s)); });
  pts.slice().reverse().forEach(s => ctx.lineTo(cxAt(s) + widthAt(s)/2 - inset, yw(s)));
  ctx.closePath();
}
// 沿著邊緣畫一條線：side −1 左、1 右；inset 往內縮多少
function edgeLine(sa, sb, side, inset, wd, col, dash = []){
  ctx.beginPath();
  sampleS(sa, sb).forEach((s, i) => { const x = cxAt(s) + side*(widthAt(s)/2 - inset); i ? ctx.lineTo(x, yw(s)) : ctx.moveTo(x, yw(s)); });
  ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]);
}

// ===== 頂端的建築：牆面、窗、入口、無障礙標誌 =====
function drawWall(){
  const y1 = WALL_Y;
  vgrad(0, 0, W, y1, '#f7f5f1', '#e6e3dc');
  for (let k = 0; k < 14; k++) rr(40 + k*96 + (k*37)%30, 10 + (k*53)%60, 3, 50 + (k*29)%80, 'rgba(90,100,110,0.06)', 2);   // 水痕
  rr(0, y1 - 18, W, 18, '#cfd5db'); rr(0, y1 - 18, W, 3, '#e8ebee');                                                       // 牆腳
  // 窗戶兩排（入口兩側）
  for (let x = 60; x < W - 60; x += 160){
    [[34, 64], [128, 70]].forEach(([wy, wh], row) => {
      if (row === 1 && Math.abs(x + 40 - CX) < 150) return;
      soft(6, 'rgba(30,40,55,0.18)', 0, 3); rr(x - 4, wy - 4, 88, wh + 8, C.frame, 4); noSoft();
      vgrad(x, wy, 80, wh, '#b9c6d3', '#93a4b6', 2); rr(x + 39, wy, 3, wh, C.frame);
      fill(255, 255, 255, 70); quad(x + 8, wy + wh, x + 26, wy, x + 38, wy, x + 20, wy + wh);
      soft(8, 'rgba(30,60,60,0.25)', 0, 5); rr(x - 10, wy - 16, 100, 11, C.teal, 3); noSoft(); rr(x - 10, wy - 16, 100, 4, C.tealTop, 2);
    });
  }
  // 入口：凹進去的暖光門洞（門板在 main.js 動態畫，到達時會滑開）
  rr(CX - 96, y1 - 154, 192, 154, '#d3cfc6', 5); rr(CX - 84, y1 - 144, 168, 144, '#fff1d6', 3);
  soft(8, 'rgba(30,60,60,0.3)', 0, 5); rr(CX - 112, y1 - 176, 224, 16, C.teal, 4); noSoft(); rr(CX - 112, y1 - 176, 224, 5, C.tealTop, 3);
  // 招牌
  soft(10, 'rgba(30,40,55,0.28)', 0, 5); rr(CX - 100, y1 - 224, 200, 38, '#6a9a90', 5); noSoft();
  rr(CX - 100, y1 - 224, 200, 4, 'rgba(255,255,255,0.45)', 3);
  fill('#ffffff'); textStyle(BOLD); textSize(20); textAlign(CENTER, CENTER); text('社區活動中心', CX, y1 - 205);
  // 無障礙標誌（藍底白色輪椅圖示）
  const sx = CX + 168, sy = y1 - 116;
  soft(6, 'rgba(30,40,55,0.25)', 0, 3); rr(sx, sy, 46, 46, '#2f6fe0', 6); noSoft();
  fill('#fff'); circle(sx + 20, sy + 11, 7); stroke('#fff'); strokeWeight(4); strokeCap(ROUND); noFill();
  line(sx + 20, sy + 18, sx + 20, sy + 29); line(sx + 20, sy + 29, sx + 32, sy + 29); line(sx + 20, sy + 22, sx + 30, sy + 22);
  arc(sx + 20, sy + 31, 22, 22, HALF_PI*0.9, PI + 0.9); noStroke();
}

// ===== 畫一段世界（座標是世界座標，外面已經平移好）=====
function drawWorldStrip(y0, y1){
  groundTiles(y0 - 4, y1 + 4);
  scenery.filter(o => o.y > y0 - 80 && o.y < y1 + 80).forEach(o => {
    if (o.type === 'tree') tree(o.x, o.y, o.r); else if (o.type === 'bush') bush(o.x, o.y, o.r); else scooterTop(o.x, o.y, o.ang, o.col);
  });
  if (y0 < WALL_Y + 30) drawWall();
  const sa = Math.max(0, YTOP - y1 - 60), sb = Math.min(MAZE_A, YTOP - y0 + 60);
  if (sa < sb) drawOldRamp(sa, sb);       // 前半段：直的斜坡
  drawMaze(y0, y1);                       // 最後一段：直角窄道
}
// ===== 前半段：直的斜坡（s 從 sa 到 sb）=====
function drawOldRamp(sa, sb){
  // 1) 斜坡側面（比路面深的一圈）＋落在地上的陰影，看起來像一塊墊高的水泥板
  ctx.save(); soft(30, 'rgba(25,35,48,0.5)', 0, 14); ctx.fillStyle = '#8a949d'; pathRamp(sa, sb, -9); ctx.fill(); ctx.restore(); noSoft();
  // 2) 路面：每個路段一個底色，坡越陡越偏暖，由下往上略為變暗
  ctx.save(); pathRamp(sa, sb); ctx.clip();
  LEVEL.sections.filter(c => c.b > sa - 10 && c.a < sb + 10).forEach(c => {
    const top = yw(c.b), h = c.b - c.a, hot = Math.min(1, c.grade/0.05);
    const c1 = lerpColor(color(C.concrete), color('#d6b99c'), hot*0.8), c2 = lerpColor(color(C.concreteL), color('#e6cdb2'), hot*0.8);
    const g = ctx.createLinearGradient(0, top, 0, top + h); g.addColorStop(0, c1.toString()); g.addColorStop(1, c2.toString());
    ctx.fillStyle = g; ctx.fillRect(0, top - 1, W, h + 2);
  });
  // 路面磁磚接縫（每 100 一條）
  stroke('rgba(60,68,78,0.16)'); strokeWeight(1.5);
  for (let s = Math.ceil(sa/100)*100; s <= sb; s += 100) line(cxAt(s) - widthAt(s)/2, yw(s), cxAt(s) + widthAt(s)/2, yw(s));
  noStroke();
  // 左側陰影（讓路面有點立體）
  edgeLine(sa, sb, -1, 14, 28, 'rgba(255,255,255,0.10)'); edgeLine(sa, sb, 1, 14, 28, 'rgba(30,40,55,0.07)');
  ctx.restore();

  // 3) 路面上的標線與設施
  LEVEL.sections.filter(c => c.b > sa && c.a < sb).forEach(c => {
    if (c.grade > 0){   // 往上的人字箭頭
      const gap = 150 - c.grade*2000;
      for (let s = c.a + 80; s < c.b - 50; s += gap) chevron(cxAt(s), yw(s), 34, 0.4 + c.grade*8);
    }
    if (c.cross){       // 橫坡：往旁邊歪的箭頭
      const dir = Math.sign(c.cross);
      for (let s = c.a + 90; s < c.b - 50; s += 130){ driftArrow(cxAt(s) - 55, yw(s), dir); driftArrow(cxAt(s) + 55, yw(s) - 65, dir); }
    }
  });
  // 坡頂坡底的提示磚
  LEVEL.sections.slice(1).forEach((c, i) => {
    const p = LEVEL.sections[i], b = c.a;
    if ((p.grade > 0) === (c.grade > 0)) return;
    const w = (b >= MAZE_A ? LEVEL.maze.width : Math.min(widthAt(b - 4), widthAt(b + 4))) - 36, flatBelow = p.grade === 0;     // 平地在下面（上坡前）還是上面（上坡後）
    tactileRow(cxAt(b), flatBelow ? yw(b) + 12 : yw(b) - 42, w);
  });
  LEVEL.grates.forEach(g => grate(cxAt(g.s), yw(g.s + g.len), widthAt(g.s), g.len));
  LEVEL.wets.forEach(w => {
    const mid = w.s + w.len/2, hw = widthAt(mid)/2, c = cxAt(mid);
    const x0 = w.side < 0 ? c - hw + 6 : w.side > 0 ? c - 16 : c - hw + 6, x1 = w.side < 0 ? c + 16 : c + hw - 6;
    wetPatch(x0, yw(w.s + w.len), x1 - x0, w.len);
  });

  // 4) 邊緣：左邊紅色擋緣；右邊也有擋緣，但橫坡那段沒做，只畫了黃黑警示線
  edgeLine(sa, sb, -1, 6, 12, C.curb); edgeLine(sa, sb, -1, 3, 3, C.curbTop); edgeLine(sa, sb, -1, 12, 2, 'rgba(0,0,0,0.14)');
  LEVEL.sections.filter(c => c.b > sa && c.a < sb).forEach(c => {
    const a = Math.max(sa, c.a), b = Math.min(sb, c.b);
    if (c.cross){ edgeLine(a, b, 1, 5, 9, '#3a424b'); edgeLine(a, b, 1, 5, 8, C.yellow, [14, 14]); }
    else { edgeLine(a, b, 1, 6, 12, C.curb); edgeLine(a, b, 1, 3, 3, C.curbTop); edgeLine(a, b, 1, 12, 2, 'rgba(0,0,0,0.14)'); }
  });
  // 5) 扶手：只裝了第一段（左邊）
  LEVEL.sections.filter(c => c.rail && c.b > sa && c.a < sb).forEach(c => {
    edgeLine(c.a + 30, c.b - 30, -1, 22, 4, '#9aa5b0');
    for (let s = c.a + 30; s <= c.b - 30; s += 70) railPost(cxAt(s) - widthAt(s)/2 + 22, yw(s));
  });
}

// ===== 最後一段：直角窄道 =====
// 畫法：先把每一段走道「向外擴」畫成矩形疊起來——最外圈是紅色擋緣，往內是路面。
// 因為是矩形疊在一起，轉角自然就是直角（跟碰撞偵測用同一組矩形，所見即所得）。
function drawMaze(y0, y1){
  const segs = MAZE.segs, n = segs.length;
  // 矩形：d＝向外擴多少；第一段的下緣貼在平台上不外擴、最後一段的上緣貼在牆上不外擴
  const box = (g, d, i, bottomExt = 0) => { const r = segRect(g, d); let ya = r.y0, yb = r.y1;
    if (i === 0) yb = g.y1 + bottomExt; if (i === n - 1) ya = g.y2; return [r.x0, ya, r.x1 - r.x0, yb - ya]; };
  if (!segs.some((g, i) => { const [, ya, , h] = box(g, MAZE_HW + 40, i); return ya < y1 && ya + h > y0; })) return;
  const all = (d, bottomExt) => segs.forEach((g, i) => ctx.fillRect(...box(g, d, i, bottomExt)));
  // 1) 側面＋陰影
  ctx.save(); soft(30, 'rgba(25,35,48,0.5)', 0, 14); ctx.fillStyle = '#8a949d'; all(MAZE_HW + 9, 0); ctx.restore(); noSoft();
  // 2) 擋緣：最外 3px 亮邊、往內 9px 紅色，再一條暗線，然後才是路面
  ctx.fillStyle = C.curbTop; all(MAZE_HW, 0); ctx.fillStyle = C.curb; all(MAZE_HW - 3, 0);
  ctx.fillStyle = 'rgba(80,40,36,1)'; all(MAZE_HW - 12, 0); ctx.fillStyle = C.concrete; all(MAZE_HW - 14, 12);
  // 3) 路面：每一段沿著上坡方向由亮到暗（坡越陡越偏暖）；轉角是平的，比較亮
  segs.forEach((g, i) => {
    const hot = Math.min(1, LEVEL.maze.grade/0.05);
    const c1 = lerpColor(color(C.concreteL), color('#e6cdb2'), hot*0.8), c2 = lerpColor(color(C.concrete), color('#d6b99c'), hot*0.8);
    const gr = ctx.createLinearGradient(g.x1, g.y1, g.x2, g.y2); gr.addColorStop(0, c1.toString()); gr.addColorStop(1, c2.toString());
    ctx.fillStyle = gr; ctx.fillRect(...box(g, MAZE_HW - 14, i, 12));
  });
  ctx.fillStyle = C.concreteL;
  MAZE.verts.forEach((v, i) => { const h = MAZE_HW - 14, ya = i === n ? v.y : v.y - h, yb = i === 0 ? v.y + 12 : v.y + h; ctx.fillRect(v.x - h, ya, 2*h, yb - ya); });
  // 轉角平台中央的小圓點（提醒這裡可以停下來休息）
  MAZE.verts.slice(1, n).forEach(v => { fill('rgba(60,68,78,0.16)'); circle(v.x, v.y, 10); });
  // 4) 往上的人字箭頭：沿著每一段的上坡方向（轉角平台上不畫）
  segs.forEach(g => {
    for (let d = MAZE_HW + 36; d < g.len - MAZE_HW - 14; d += 150 - LEVEL.maze.grade*2000){
      push(); translate(g.x1 + g.tx*d, g.y1 + g.ty*d); rotate(g.ang); chevron(0, 0, 30, 0.7); pop();
    }
  });
  // 5) 平台頂端的牆：除了窄道入口，其他地方都是擋緣
  const hwP = widthAt(MAZE_A - 1)/2, y = MAZE.y0;
  [[CX - hwP, hwP - MAZE_HW], [CX + MAZE_HW, hwP - MAZE_HW]].forEach(([x, wd]) => { rr(x, y, wd, 14, C.curb); rr(x, y, wd, 3, C.curbTop, 2); });
}

// ===== 烘焙：一張一張畫好存成圖片 =====
function bakeWorld(){
  layoutScenery();
  strips = [];
  for (let k = 0; k < Math.ceil(WORLD_H/H); k++){
    clear();
    push(); translate(0, -k*H); drawWorldStrip(k*H, (k + 1)*H); pop();
    strips.push(get());
  }
  clear();
}
function drawWorld(camY){
  strips.forEach((img, k) => { const sy = k*H - camY; if (sy < H && sy + H > 0) image(img, 0, sy); });
}
