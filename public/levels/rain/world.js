// =====================================================================
// world.js｜街景：建築、騎樓、人行道、巷口斜坡、家門
// ---------------------------------------------------------------------
// 「烘焙」的意思：街景不會動，所以開場先畫一次、存成好幾張 1280 寬的圖片（strips），
// 遊戲中每一格只要把需要的那一兩張貼上去，不用每格重畫幾百個窗戶，手機也跑得順。
// 鏡頭往右移時，用 camX（鏡頭位置）決定要貼哪幾張、貼在哪裡。
//
// 用到的課堂語法：陣列＋物件（SHOPS 店家清單）、find（找輪椅在不在巷口）、
//   箭頭函式、for 迴圈、p5 的 createGraphics（畫在看不見的畫布上再當圖片用）
// =====================================================================

const SHOPS = [
  {n:'豆漿大王', bg:'#c98a52'}, {n:'好鄰居便利超商', bg:'#e9e8e3', fg:'#4b8a6c', stripe:true}, {n:'五金行', bg:'#4d6f9e'},
  {n:'手搖飲', bg:'#6a9a90'}, {n:'藥局', bg:'#b0645c'}, {n:'自助洗衣', bg:'#7d8fb0'}, {n:'早餐店', bg:'#c9a24f'},
  {n:'機車行', bg:'#5d6b7a'}, {n:'文具行', bg:'#8a7bb0'}, {n:'自助餐', bg:'#b07a52'},
];
const SCOOTER_COLS = ['#d9dcdf', '#8fb8ae', '#c48d96', '#9fb2cc', '#e3d6b8'];
const SEG = W;                  // 一張烘焙圖的寬度
let strips = [], farImg = null, blocks = [];

// ===== 地形：巷口的斜坡（陣列 + find）=====
const alleyEnd = a => a.x + a.ramp*2 + a.flat;
function dipAt(x){
  const a = LEVEL.alleys.find(a => x > a.x && x < alleyEnd(a));
  if (!a) return 0;
  const t = x - a.x;
  if (t < a.ramp) return DIP * t / a.ramp;                       // 下坡
  if (t < a.ramp + a.flat) return DIP;                            // 坡底
  return DIP * (alleyEnd(a) - x) / a.ramp;                        // 上坡
}

// ===== 排建築：遇到巷口就留空 =====
function layoutBlocks(){
  blocks = []; randomSeed(7);
  const widths = [290, 320, 270, 310, 300], steps = [0, 10, 0, 16, 4, 8, 0, 12];
  let x = -320, i = 0;
  while (x < LEVEL.home + W){
    const w = widths[i % widths.length];
    const hit = LEVEL.alleys.find(a => x + w > a.x - 20 && x < alleyEnd(a) + 20);
    if (hit){ x = alleyEnd(hit) + 20; continue; }
    const home = LEVEL.home > x && LEVEL.home < x + w;
    blocks.push({x, w, i, step: home ? 0 : steps[i % steps.length], shop: SHOPS[i % SHOPS.length], home,
                 scooters: home ? 0 : 2 + (i % 3)});
    x += w; i++;
  }
}

// ===== 遠景：天空＋遠處樓房（視差捲動）=====
function drawFar(width){
  vgrad(0, 0, width, ARC_TOP+40, '#8e9cab', '#bcc6d0');
  const cloud=(x,y,s)=>{ fill('#c4ced8'); ellipse(x,y+8*s,180*s,46*s); fill('#e7ecf1'); ellipse(x-40*s,y,90*s,56*s); ellipse(x+10*s,y-14*s,110*s,74*s); ellipse(x+60*s,y,90*s,52*s); fill('#f3f6f9'); ellipse(x+4*s,y-22*s,60*s,30*s); };
  noStroke(); for (let cx = 180; cx < width; cx += 520) cloud(cx, 60 + (cx % 3)*20, 0.9 + (cx % 5)*0.08);
  randomSeed(4); let x = -20;
  while (x < width){ const w = random(70,130), h = random(150,250);
    rr(x,ARC_TOP+20-h,w,h+20,'#aab5c1',3); rr(x,ARC_TOP+20-h,w,4,'#b7c1cc',2);
    for (let yy=ARC_TOP+36-h; yy<ARC_TOP; yy+=26) for (let xx=x+10; xx<x+w-14; xx+=22) rr(xx,yy,12,14,'#9ba7b4',2);
    x += w + random(6,18); }
}

// ===== 一段街景（世界座標，外面已經平移好）=====
function drawAlleyBack(a){
  const x0 = a.x - 20, x1 = alleyEnd(a) + 20;
  vgrad(x0, 120, x1-x0, GROUND-120, '#7d8996', '#9aa5b0');                 // 巷子深處
  rr(x0+40, 200, x1-x0-80, GROUND-200, '#a9b3bd', 4);                        // 巷底的樓
  for (let yy = 230; yy < GROUND-60; yy += 70) for (let xx = x0+70; xx < x1-90; xx += 80) rr(xx, yy, 40, 36, '#8f9aa6', 3);
  rr(x1-70, 260, 6, GROUND-260, '#5b6672', 3); rr(x1-90, 254, 40, 8, '#5b6672', 4); rr(x1-86, 262, 30, 4, '#f3e2b0', 2);   // 路燈
  vgrad(x0, GROUND-10, x1-x0, SW_TOP-GROUND+12, '#5f6873', '#4f5862');      // 巷子路面
}
function drawStreet(k){
  const left = k*SEG - 400, right = k*SEG + SEG + 400;
  const vis = blocks.filter(b => b.x + b.w > left && b.x < right);
  LEVEL.alleys.filter(a => alleyEnd(a) > left && a.x < right).forEach(drawAlleyBack);
  vis.forEach(b => {
    building(b.x, b.w, b.i, b.shop, b.step);
    for (let s = 0; s < b.scooters; s++) scooter(b.x + 70 + s*86, GROUND - b.step, SCOOTER_COLS[(b.i + s) % SCOOTER_COLS.length]);
    if (b.home) drawHome(b);
  });
}
function drawHome(b){
  const dx = LEVEL.home - 40, g = GROUND;
  rr(dx-60, ARC_TOP+38, 150, g-ARC_TOP-38, '#e9e6df', 4);
  soft(8,'rgba(30,40,55,0.25)',0,4); rr(dx-40, ARC_TOP+60, 110, g-ARC_TOP-60, '#3e8c80', 6); noSoft();
  rr(dx-40, ARC_TOP+60, 110, 5, '#5bb3a4', 3); rr(dx+12, ARC_TOP+60, 3, g-ARC_TOP-60, '#2f6f66');
  rr(dx+48, ARC_TOP+120, 12, 4, '#d9c58a', 2);
  rr(dx-56, ARC_TOP+50, 40, 22, '#fbfaf7', 4); fill('#2f4f86'); textSize(13); textStyle(BOLD); textAlign(CENTER,CENTER); text('12 號', dx-36, ARC_TOP+61);
}
function drawGround(k){
  const left = k*SEG - 100, right = k*SEG + SEG + 100;
  vgrad(left, SW_TOP, right-left, CURB-SW_TOP, '#8b939c', '#7a828c'); rr(left, SW_TOP, right-left, 3, '#a7aeb6');
  stroke('rgba(60,68,78,0.35)'); strokeWeight(1);
  for (let x = Math.floor(left/64)*64; x < right; x += 64) line(x, SW_TOP+3, x-14, CURB);
  line(left, SW_TOP+34, right, SW_TOP+34); noStroke();
  // 巷口：人行道斷掉，路面降低，前後是斜坡
  LEVEL.alleys.forEach(a => {
    const x0 = a.x, x1 = alleyEnd(a), y = LANE_Y;
    vgrad(x0+a.ramp, SW_TOP, a.flat, CURB-SW_TOP, '#565f6a', '#4b535d');
    fill('#9aa2ab'); quad(x0, SW_TOP, x0+a.ramp, SW_TOP+DIP, x0+a.ramp, CURB, x0, CURB);
    quad(x1-a.ramp, SW_TOP+DIP, x1, SW_TOP, x1, CURB, x1-a.ramp, CURB);
    fill('#59626d'); quad(x0, SW_TOP, x0+a.ramp, SW_TOP, x0+a.ramp, SW_TOP+DIP, x0, SW_TOP);
    quad(x1-a.ramp, SW_TOP, x1, SW_TOP, x1, SW_TOP, x1-a.ramp, SW_TOP+DIP);
    stroke('rgba(255,255,255,0.25)'); strokeWeight(2);
    for (let t = 10; t < a.ramp; t += 14){ line(x0+t, SW_TOP+DIP*t/a.ramp+6, x0+t, CURB-6); line(x1-t, SW_TOP+DIP*t/a.ramp+6, x1-t, CURB-6); }
    noStroke();
  });
  // 路緣、柏油、模型底座
  rr(left, CURB, right-left, 12, '#b65a52'); rr(left, CURB, right-left, 3, '#ee8076'); rr(left, CURB+12, right-left, 3, 'rgba(0,0,0,0.2)');
  vgrad(left, CURB+12, right-left, ROAD_END-CURB-12, '#454c56', '#3a4049');
  for (let x = Math.floor(left/80)*80; x < right; x += 80){ rr(x, CURB+52, 48, 3, '#e9c24a'); }
  rr(left, ROAD_END, right-left, 26, C.soil); rr(left, ROAD_END, right-left, 3, '#a08470'); rr(left, ROAD_END+18, right-left, 8, C.soilD);
  // 濕地面倒影：店裡的燈拉成直條
  ctx.save(); ctx.filter = 'blur(6px)';
  blocks.filter(b => b.x + b.w > left && b.x < right).forEach(b => { fill(255,214,150,55); rect(b.x+40, SW_TOP+4, b.w-80, 46); fill(255,255,255,25); rect(b.x+30, SW_TOP+4, b.w-60, 6); });
  ctx.restore();
}
function haze(){
  const g = ctx.createLinearGradient(0,0,0,SW_TOP); g.addColorStop(0,'rgba(158,170,184,0.68)'); g.addColorStop(1,'rgba(146,158,172,0.42)');
  ctx.fillStyle = g; ctx.fillRect(0,0,W,SW_TOP);
  randomSeed(2); stroke(230,236,242,70); strokeWeight(1); for (let i=0;i<500;i++){ const x=random(W),y=random(SW_TOP); line(x,y,x-3,y+12);} noStroke();
}
function shopGlow(k){   // 店內暖光（在雨霧外面補回來）
  blendMode(SCREEN);
  blocks.filter(b => !b.home).forEach(b => { fill(60,42,15,80); rect(b.x+30, ARC_TOP+52, b.w-60, GROUND-b.step-ARC_TOP-52, 2); });
  blendMode(BLEND);
}

// ===== 烘焙：一段一段畫好存成圖片 =====
function bakeWorld(){
  layoutBlocks();
  const n = Math.ceil((LEVEL.home + W) / SEG) + 1;
  strips = [];
  for (let k = 0; k < n; k++){
    clear();
    push(); translate(-k*SEG, 0); drawStreet(k); pop();
    haze();
    push(); translate(-k*SEG, 0); shopGlow(k); drawGround(k); pop();
    strips.push(get());
  }
  // 遠景：視差 0.15，寬度夠捲完整關
  const farW = Math.ceil(LEVEL.home*0.15) + W + 40;
  const farParts = [];
  for (let k = 0; k*SEG < farW; k++){ clear(); push(); translate(-k*SEG, 0); drawFar(farW); pop(); farParts.push(get()); }
  farImg = farParts;
  clear();
}
function drawWorld(camX){
  const fx = camX*0.15;
  farImg.forEach((img, k) => { const sx = k*SEG - fx; if (sx < W && sx + SEG > 0) image(img, sx, 0); });
  strips.forEach((img, k) => { const sx = k*SEG - camX; if (sx < W && sx + SEG > 0) image(img, sx, 0); });
}
