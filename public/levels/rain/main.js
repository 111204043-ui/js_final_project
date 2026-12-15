// =====================================================================
// main.js｜p5 主程式：把畫面組起來、介面、回饋特效、開場與結局、操作、音效
// ---------------------------------------------------------------------
// 每一格畫面（draw）的順序：
//   1. 更新遊戲規則 update()（在 logic.js）
//   2. 畫世界：街景 → 家門 → 水窪 → 車 → 輪椅人物 → 水花 → 身上滴水
//   3. 天氣調色（放晴偏暖、暴雨偏暗）→ 雨絲 → 閃電 → 暗角
//   4. 鏡頭上的水珠（會折射後面的畫面）
//   5. 介面：左上淋濕計、中上回家路線、右上天氣圓章、左下推、右下撐傘
//   6. 開場／結局的字幕壓暗
//
// 介面設計原則：下方只有兩個大按鈕；能用圖像表達的就不寫字。
// 回饋原則：用畫面裡的東西說話（水花、水珠、人物變濕發抖、輪圈空轉、震動、聲音）。
//
// 用到的課堂語法：p5.js 動畫（setup/draw、deltaTime）、物件與陣列（lens 水珠、resin 水花）、
//   filter/forEach、箭頭函式、事件（pointerdown/keydown）、計時與狀態切換
// =====================================================================

let ready = false, camX = 0, drops = [], shot = null, shotCtx = null;
// 會用到的所有中文字：先請瀏覽器下載這些字的字型，招牌才不會先出現預設字型再跳掉
const FONT_TEXT = SHOPS.map(s => s.n).join('') + '0123456789m%sTAXI+　、。《》「」一三上下不世中主久之乎乘也乾了事二五些交亮人什介以件份但位低住作你使來例依便個倍倒假偏做停偵傘像儀元先光克入內全兩公具再冒冠冷出分列利到前剩力加助動午半卡即去參又反受口只可右合同名向告和哪商四回困固圈圍圖在地坐坑坡型基場境墊增壓士外多夠大天太奏套好始子字存學完定家容實寫寬射小少就尺尾局居展左差己已巷帶常幕幫平幾底店度座建式張形影往很後得從復微心忙快恢想感慢應成戲房手才打把折拉拍招指按捲掉排接控推提換損搖撐撞擋操攝收改放效整數文斗料斜斷方旁早明易是時晃景晴暖暗暴更最會有服木本東板果柏某案桌條椅樓標模樣樹機檔檢次正段每比氣水沒油沿法洗洞涉淋淡深淺減測準滑滴滿漏漿潑濕濺灘為烘焙煞照燈燒爬牆片牌物特率王玩玻珠現理璃生用界留畫瘡發的直看真知碰示秒移程種稿積穩空窪立站第等筒算管箱節範築籤約紅結給經綠線緣縮罩置罰翻者耗聲能脂膝自與舉般花落著蓋藏藥處號行街衝衣表被補裡製複褲西要視角觸計訪設話誌說調請變讓豆負責貼資質走起趁超越跑跟路跳踩身車載輕輛輪輯辦近透這通速連進遇遊過道遠遮還邊邏那部都鄰重量金鈕銘錯鏡鐘門閃開間關降陣陰階隔際險隻雙離難雨零雷需震霧靠面音頂預頭顯風飲餐饋騎體高麼黑點！（）＋，／：；＝～';

// ===== 1. p5 主程式 =====
function setup(){
  createCanvas(W, H).parent('game');
  pixelDensity(1); ctx = drawingContext; noLoop();
  textFont('Noto Sans TC');
  drops = makeDrops(560);
  shot = document.createElement('canvas'); shot.width = W; shot.height = H; shotCtx = shot.getContext('2d');
  buildLevel();
  // 招牌上有字，等字型下載好再烘焙街景（最多等 4 秒）
  const font = document.fonts ? document.fonts.load('700 20px "Noto Sans TC"', FONT_TEXT) : Promise.resolve();
  Promise.race([font, new Promise(r => setTimeout(r, 4000))]).then(() => { bakeWorld(); ready = true; loop(); });
}

// 計時器：introT 開場、outroT 結局、arriveT 到家動畫；sunK 放晴暖光的強度、doorK 家門打開的程度（0~1）
let introT = 0, outroT = 0, sunK = 1, arriveT = 0, doorK = 0;
// 緩動函式：讓動畫「慢慢停下來」而不是等速，t 從 0 到 1
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeIO = t => { t = Math.min(1, Math.max(0, t)); return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2; };

// p5 每秒呼叫約 60 次
function draw(){
  if (!ready) return;
  const dt = Math.min(deltaTime/1000, 0.05);
  if (scene === 'ready'){ introT += dt; if (introT >= 2.2) scene = 'play'; }
  if (hitStop > 0) hitStop -= dt; else if (scene === 'play') update(dt, camX);
  if (scene === 'falling'){ fallT += dt; if (ending === 'fall') pl.tip = Math.min(1, fallT/0.9); if (fallT > (ending === 'sick' ? 2.2 : 1.6)) startOutro(); }
  else if (scene === 'end'){ scene = 'arrive'; arriveT = 0; held.length = 0; weather.phase = 'calm'; weather.t = 99; }
  if (scene === 'arrive'){ arriveT += dt; updateWeather(dt); pl.v = 0; pl.x += (LEVEL.home + 10 - pl.x)*Math.min(1, dt*3); pl.wheelA += 0.05*(1 - Math.min(1, arriveT)); if (arriveT > 2.6) startOutro(); }
  if (scene === 'outro') outroT += dt;
  if (scene === 'outro') updateWeather(dt);
  updateFx(dt);
  camX = Math.max(0, Math.min(pl.x - SCREEN_X, LEVEL.home + 260 - W));

  // 模型裡的世界
  push();
  if (shake > 0) translate((Math.random()-0.5)*shake*30, (Math.random()-0.5)*shake*20);
  const zk = scene === 'arrive' ? ease(arriveT/2.2) : scene === 'outro' ? 1 : 0;
  if (zk > 0){ const zx = sxOf(LEVEL.home - 25), zy = GROUND; translate(zx, zy); scale(1 + 0.12*zk); translate(-zx, -zy); }
  drawWorld(camX);
  drawDoor(dt); drawPuddles(); drawCars(); drawHero(); drawWake(); drawResin(); drawDrips();
  pop();
  weatherGrade();
  doorGlow(zk);
  drawRain(drops, rainAmount(), dt, weather.phase === 'storm' ? 2.2 : 1);
  if (flash > 0){ fill(255, 255*flash*0.55); rect(0, 0, W, H); }
  vignette();
  if (scene === 'falling' && ending === 'sick'){ const k = Math.min(1, fallT/1.5); fill(40, 48, 58, 150*k); rect(0, 0, W, H); }

  drawLens(dt);
  const hudA = scene === 'ready' ? ease((introT - 1.6)/0.6) : scene === 'outro' ? 1 - ease(outroT/0.6) : scene === 'arrive' ? 1 - ease(arriveT/0.8) : 1;
  drawHUD(hudA);
  overlay();
  document.body.classList.toggle('ended', scene === 'outro' && outroT > 2.2);
}

// ===== 2. 天氣的光線：放晴偏暖偏亮、暴雨又暗又冷 =====
function weatherGrade(){
  rainyGrade(dark);
  sunK += ((weather.phase === 'calm' ? 1 : 0) - sunK) * 0.04;
  if (sunK > 0.01){ blendMode(SCREEN); fill(255, 200, 130, 60*sunK); rect(0, 0, W, H); blendMode(BLEND);
    const g = ctx.createLinearGradient(W, 0, W*0.4, H*0.7); g.addColorStop(0, `rgba(255,236,200,${0.28*sunK})`); g.addColorStop(1, 'rgba(255,236,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (weather.phase === 'storm'){ fill(30, 40, 55, 50); rect(0, 0, W, H); }
}

// ===== 3. 畫面元件：家門、輪椅人物、水窪、車 =====
const sxOf = x => x - camX;
function drawPuddles(){
  puddles.filter(pd => sxOf(pd.x) < W + 50 && sxOf(pd.x + pd.w) > -50).forEach(pd => {
    const cx = sxOf(pd.x + pd.w/2), y = LANE_Y + (pd.alley ? DIP : 0) + 2;
    if (pd.deep && pd.found){ fill('rgba(30,40,55,0.55)'); ellipse(cx, y+1, pd.w*0.45, 12); }
    puddle(cx, y, pd.w);
    if (pd.deep && pd.found){ fill('rgba(20,30,45,0.45)'); ellipse(cx, y+1, pd.w*0.35, 7); }
    ripples(cx, y, pd.w);
  });
  // 路邊積水（車會開過的那幾灘）
  splashes.filter(s => sxOf(s.x) < W + 50 && sxOf(s.x + s.w) > -50).forEach(s => {
    const cx = sxOf(s.x + s.w/2);
    fill('rgba(90,130,170,0.8)'); ellipse(cx, CURB + 26, s.w, 18); fill('rgba(150,185,215,0.7)'); ellipse(cx - s.w*0.1, CURB + 24, s.w*0.6, 7);
    ripples(cx, CURB + 26, s.w);
  });
}
function ripples(cx, y, w){
  noFill(); stroke(235, 245, 255, 150); strokeWeight(1.2);
  const n = Math.round(w / 50 * rainAmount());
  for (let i = 0; i < n; i++){ const t = (frameCount*0.03 + i*0.37) % 1; ellipse(cx + (((i*97) % 100)/100 - 0.5)*w*0.7, y + (i%3) - 1, 6 + t*20, 2 + t*5); }
  noStroke();
}
function drawCars(){
  cars.forEach(c => {
    const x = sxOf(c.x);
    // 車燈照在濕地上
    ctx.save(); ctx.filter = 'blur(10px)'; fill(255, 240, 190, 70); quad(x+130, ROAD_END-50, x+420, ROAD_END-80, x+420, ROAD_END-10, x+130, ROAD_END-30); ctx.restore();
    taxi(x, ROAD_END - 8);
  });
}
function heroState(){ return {pose: action() === 'umb' && scene === 'play' ? 'umb' : (pl.strokeT > 0 ? 'push' : 'idle'), wheelA: pl.wheelA, handA: pl.handA, wet: pl.wet}; }
// 到家的暖光：畫在調色之後，才不會被雨天的灰蓋掉
function doorGlow(zk){
  const zx = sxOf(LEVEL.home - 25); if (zx < -300 || zx > W + 300) return;
  const sc = 1 + 0.12*zk, cx = zx, cy = GROUND - 70*sc;
  const k = 0.3 + 0.7*doorK;
  // 聚焦：門以外慢慢變暗
  if (zk > 0){ const v = ctx.createRadialGradient(cx, cy, 120, cx, cy, 900); v.addColorStop(0, 'rgba(14,18,26,0)'); v.addColorStop(1, `rgba(14,18,26,${0.6*zk})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy + 30, 200 + 200*doorK);
  g.addColorStop(0, `rgba(255,196,120,${0.6*k})`); g.addColorStop(0.5, `rgba(255,190,110,${0.25*k})`); g.addColorStop(1, 'rgba(255,190,110,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; const c = ctx.createRadialGradient(cx, cy, 5, cx, cy, 140); c.addColorStop(0, `rgba(120,80,30,${0.5*doorK})`); c.addColorStop(1, 'rgba(120,80,30,0)'); ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
}
// 家門：門口燈一直亮著當目標；到家時門打開、暖光灑出來
function drawDoor(dt){
  const dx = LEVEL.home - 40, x0 = sxOf(dx - 40), top = ARC_TOP + 60, h = GROUND - top, w = 110;
  if (x0 > W + 200 || x0 < -300) return;
  doorK += ((scene === 'arrive' || scene === 'outro' ? 1 : 0) - doorK) * Math.min(1, dt*2.5);
  // 門口燈
  const lx = x0 + w/2, ly = top - 14, pulse = 0.8 + 0.2*Math.sin(frameCount*0.08);
  ctx.save(); ctx.filter = 'blur(14px)'; fill(255, 214, 150, 120*pulse); circle(lx, ly, 70); ctx.restore();
  rr(lx - 16, ly - 6, 32, 12, '#fff1d6', 6); rr(lx - 16, ly - 6, 32, 3, '#ffffff', 3);
  if (doorK > 0.01){
    // 屋內暖光
    fill(255, 210, 150); rect(x0, top, w, h, 4);
    fill(255, 236, 200, 200); rect(x0 + 10, top + 10, w - 20, h - 10, 3);
    // 門板往內打開（變窄）
    const dw = w*(1 - 0.82*doorK);
    rr(x0, top, dw, h, '#3e8c80', 4); rr(x0 + dw - 4, top, 4, h, '#2f6f66', 2);
    // 光灑在人行道上
    ctx.save(); ctx.filter = 'blur(12px)'; fill(255, 214, 150, 110*doorK);
    quad(x0 + 6, GROUND, x0 + w - 6, GROUND, x0 + w + 90, CURB - 6, x0 - 70, CURB - 6); ctx.restore();
  }
  // 目標標籤：白膠囊＋深藍框
  if (scene === 'play' || scene === 'ready'){
    const bob = Math.sin(frameCount*0.07)*4, py = top - 70 + bob;
    soft(8, 'rgba(15,22,32,0.3)', 0, 3); fill(UI.cap); rect(lx - 30, py - 16, 60, 32, 16); noSoft();
    noFill(); stroke(UI.line); strokeWeight(1.5); rect(lx - 30, py - 16, 60, 32, 16); noStroke();
    fill(UI.cap); triangle(lx - 7, py + 15, lx + 7, py + 15, lx, py + 24);
    fill(UI.line); textSize(15); textStyle(BOLD); textAlign(CENTER, CENTER); text('家', lx, py + 1);
  }
}
function drawHero(){
  let x = sxOf(pl.x), g = LANE_Y + dipAt(pl.x);
  const grade = (dipAt(pl.x + 2) - dipAt(pl.x - 2)) / 4;
  const wob = Math.sin(frameCount*0.5) * pl.wobble/100 * 0.12;
  const lurch = pl.slipT > 0 ? Math.sin((0.5 - pl.slipT)*20) * 0.06 * pl.slipT*2 : 0;     // 手滑：身體往前一撲
  const tip = -pl.tip * 1.35 - flinch*0.14 - pl.wobble/100*0.16 + lurch;
  const cold = pl.wet > 70 && scene === 'play' ? Math.sin(frameCount*1.9)*(pl.wet - 70)/30*1.4 : 0;   // 越濕越冷，開始發抖
  const shiver = (scene === 'falling' && ending === 'sick' ? Math.sin(frameCount*1.7)*2.5 : 0) + cold;
  const st = heroState();
  if (scene === 'falling') st.pose = 'idle';
  // 到家：往門裡面移動、慢慢消失
  let sc = 1, al = 1;
  if (scene === 'arrive' || scene === 'outro'){ const k = ease((arriveT - 0.9)/1.3); g -= 50*k; sc = 1 - 0.16*k; al = 1 - k; }
  if (al <= 0.01) return;
  ctx.save(); ctx.globalAlpha = al;
  push(); ctx.beginPath(); ctx.rect(x-260, g, 520, CURB - g); ctx.clip(); ctx.globalAlpha = 0.16*al; translate(x, g); scale(sc, -sc); rotate(-(Math.atan(grade)*0.8 + wob)); wheelchair(0, 0, st); pop();
  ctx.globalAlpha = al;
  push(); translate(x - 46*pl.tip + shiver, g); scale(sc); rotate(Math.atan(grade)*0.8 + wob + tip); wheelchair(0, 0, st);
  // 被潑到：整個人身上掛著水、往下流
  if (soakT > 0){ for (let i = 0; i < 26; i++){ const sx = -60 + ((i*37) % 110), sy = -190 + ((i*53) % 160) + (1 - soakT)*60; fill(225, 238, 250, 230*soakT); ellipse(sx, sy, 5, 9 + (i%3)*4); }
    fill(200, 222, 245, 70*soakT); rect(-66, -200, 120, 190, 30); }
  // 手滑：手從輪圈上滑開，甩出水
  if (pl.slipT > 0.3){ const k = (pl.slipT - 0.3)/0.2; for (let i = 0; i < 7; i++){ fill(230, 242, 252, 230*k); circle(-10 + Math.cos(-0.6 + i*0.25)*(46 + (1 - k)*40), -36 + Math.sin(-0.6 + i*0.25)*(46 + (1 - k)*40) - 20, 6); } }
  pop();
  ctx.restore();
}
// 輪子在水裡：前面推出一道水、後面拖一條水痕
function drawWake(){
  if (!pl.inWater || Math.abs(pl.v) < 0.3 || scene !== 'play') return;
  const x = sxOf(pl.x), g = LANE_Y + dipAt(pl.x), k = Math.min(1, pl.v/4);
  fill(215, 232, 248, 200); ellipse(x + 50, g - 4, 30 + 40*k, 10 + 14*k); ellipse(x - 10, g - 4, 40 + 50*k, 10 + 16*k);
  fill(255, 255, 255, 220); ellipse(x + 54, g - 8, 16 + 20*k, 5 + 6*k); ellipse(x - 6, g - 9, 20 + 26*k, 5 + 7*k);
}
// ===== 4. 水花：圓潤的水柱＋水珠（像模型裡用透明樹脂做的水）=====
function crown(cx, base, w, h, a){
  if (h < 2) return;
  // 一整片往上翻的水幕：上緣是圓滑的波浪，不是尖角
  const n = 6, env = t => Math.sin(t*PI);
  const sheet = (sw, sh, col) => { fill(col); beginShape(); curveVertex(cx - sw/2, base); curveVertex(cx - sw/2, base);
    for (let i = 0; i <= n; i++){ const t = i/n; curveVertex(cx - sw/2 + sw*t + (t - 0.5)*sw*0.25, base - sh*(0.25 + 0.75*env(t))*(i % 2 ? 0.78 : 1)); }
    curveVertex(cx + sw/2, base); curveVertex(cx + sw/2, base); endShape(CLOSE); };
  sheet(w, h, color(165, 196, 224, 170*a));
  sheet(w*0.72, h*0.8, color(222, 236, 249, 200*a));
  fill(255, 255, 255, 120*a); ellipse(cx - w*0.12, base - h*0.5, w*0.08, h*0.35);
  // 幾顆從頂端分出去的小水珠
  for (let i = 0; i < 4; i++){ const t = (i + 0.7)/4.6, x = cx - w/2 + w*t + (t - 0.5)*w*0.4; fill(235, 245, 255, 230*a); ellipse(x, base - h*(0.9 + 0.25*env(t)) - 10, 7 + (i%2)*3, 9 + (i%2)*3); }
  fill(200, 222, 242, 170*a); ellipse(cx, base, w*1.05, 14);
}
function drawResin(){
  waves.forEach(w => { const k = w.t/0.6, h = Math.sin(Math.min(1, k*1.5) * PI) * 250; crown(sxOf(w.x), CURB + 24, w.w*(0.8 + 0.3*k), h, 1 - k*0.6); });
  resin.forEach(r => { const k = r.t/r.life, h = Math.sin(Math.min(1, k*1.4)*PI) * r.h; crown(sxOf(r.x), r.y, r.w*(0.7 + 0.4*k), h, 1 - k*0.5); });
  sprays.forEach(p => { const r = p.r*(0.6 + 0.4*p.life); fill(220, 236, 250, 230*p.life); ellipse(sxOf(p.x), p.y, r, r*1.15); fill(255, 255, 255, 230*p.life); circle(sxOf(p.x) - r*0.18, p.y - r*0.2, r*0.35); });
}
function drawDrips(){ drips.forEach(d => { fill(220, 234, 248, 230); ellipse(sxOf(d.x), d.y, 4, 7); }); }
// ===== 5. 介面：下方只有兩個大按鈕，其他資訊放在上方（沿用主場景白膠囊＋深藍細框）=====
const UI = { ink: '#1f2a36', mute: '#6a7480', red: '#c9543f', line: '#2f4f86', water: '#5f86b5', cap: 'rgba(250,249,246,0.94)' };
const RIM = {x: 124, y: 588, r: 72}, UMB = {x: 1156, y: 588};
let rimPress = 0, rimSpin = 0, umbPress = 0, gaugeSlosh = 0, gaugeShown = 0, capFlash = 0;
// 白膠囊（主場景介面同款）
function capsule(x, y, w, h, border = UI.line){
  soft(10, 'rgba(15,22,32,0.28)', 0, 4); fill(UI.cap); rect(x, y, w, h, h/2); noSoft();
  noFill(); stroke(border); strokeWeight(1.5); rect(x, y, w, h, h/2); noStroke();
}
function drawHUD(a = 1){
  if (a <= 0.01) return;
  ctx.globalAlpha = a;
  textFont('Noto Sans TC'); textStyle(BOLD);
  drawWetMeter(); drawRoute(); drawWeather(); drawRim(); drawUmbBtn();
  ctx.globalAlpha = 1;
}
// 左上：橫的雨量計（玻璃管裡的水，越濕越滿）
function drawWetMeter(){
  const x = 28, y = 26, w = 268, h = 46;
  gaugeShown += (pl.wet - gaugeShown) * 0.12; gaugeSlosh = Math.max(0, gaugeSlosh - 0.025);
  capsule(x, y, w, h, pl.wet >= 80 ? UI.red : UI.line);
  // 水滴圖示
  const ix = x + 26, iy = y + h/2;
  fill(pl.wet >= 80 ? UI.red : UI.water); beginShape(); vertex(ix, iy - 13); bezierVertex(ix + 4, iy - 6, ix + 9, iy - 1, ix + 9, iy + 4); bezierVertex(ix + 9, iy + 10, ix + 5, iy + 13, ix, iy + 13); bezierVertex(ix - 5, iy + 13, ix - 9, iy + 10, ix - 9, iy + 4); bezierVertex(ix - 9, iy - 1, ix - 4, iy - 6, ix, iy - 13); endShape(CLOSE);
  fill(255, 255, 255, 170); ellipse(ix - 3, iy + 3, 4, 7);
  // 玻璃管
  const tx = x + 48, tw = 150, th = 16, ty = iy - th/2, lv = Math.min(1, gaugeShown/100);
  fill(205, 214, 224); rect(tx, ty, tw, th, th/2);
  const col = pl.wet >= 80 ? color(UI.red) : color(UI.water);
  if (lv > 0.01){
    const ww = Math.max(th, tw*lv), sl = Math.sin(frameCount*0.35)*4*gaugeSlosh;
    ctx.save(); ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, th/2); ctx.clip();
    fill(col); beginShape(); vertex(tx, ty); vertex(tx + ww + sl, ty); vertex(tx + ww - sl, ty + th); vertex(tx, ty + th); endShape(CLOSE);
    fill(lerpColor(col, color('#ffffff'), 0.4)); rect(tx, ty + 2, ww - 4, 3, 2);
    // 水面的小泡泡
    for (let i = 0; i < 3; i++){ const bx = tx + ((frameCount*0.6 + i*41) % Math.max(10, ww - 8)); fill(255, 255, 255, 110); circle(bx, ty + th - 5 - (i%2)*4, 3); }
    ctx.restore();
  }
  // 刻度
  for (let i = 1; i < 5; i++) rr(tx + tw*i/5 - 0.5, ty + th - 5, 1, 5, 'rgba(40,50,62,0.35)');
  rr(tx + 8, ty + 2, tw - 16, 2, 'rgba(255,255,255,0.7)', 1);   // 玻璃反光
  fill(pl.wet >= 80 ? UI.red : UI.ink); textSize(16); textAlign(LEFT, CENTER);
  textSize(18); text(Math.round(pl.wet) + '%', tx + tw + 14, iy + 1);
}
// 中上：回家路線（細線，不加框）
function drawRoute(){
  const x0 = W/2 - 190, x1 = W/2 + 170, cy = 49;
  const prog = Math.max(0, Math.min(1, (pl.x - START_X)/(LEVEL.home - START_X)));
  soft(6, 'rgba(15,22,32,0.45)', 0, 2); rr(x0, cy - 3, x1 - x0, 6, 'rgba(250,249,246,0.92)', 3); noSoft();
  rr(x0, cy - 3, (x1 - x0)*prog, 6, UI.line, 3);
  LEVEL.alleys.forEach(a => { const t = (a.x - START_X)/(LEVEL.home - START_X); fill(t < prog ? UI.line : 'rgba(250,249,246,0.95)'); circle(x0 + (x1 - x0)*t, cy, 10); });
  // 家
  const hx = x1 + 24; soft(6, 'rgba(15,22,32,0.45)', 0, 2); fill(UI.cap); circle(hx, cy, 34); noSoft();
  noFill(); stroke(UI.line); strokeWeight(1.5); circle(hx, cy, 34); noStroke();
  fill(UI.line); triangle(hx - 9, cy, hx + 9, cy, hx, cy - 9); rect(hx - 6.5, cy, 13, 8, 1); fill(UI.cap); rect(hx - 1.5, cy + 3, 3, 5);
  const px = x0 + (x1 - x0)*prog; soft(6, 'rgba(15,22,32,0.4)', 0, 2); fill(UI.red); circle(px, cy, 18); noSoft(); fill('#fff'); circle(px, cy, 7);
}
// 右上：天氣圓章——外圈一條會縮短的環＝倒數；晴↔雨切換時圖示翻面
let wPhaseShown = 'calm', wFlip = 1, wShake = 0;
function drawWeather(){
  const cx = W - 84, cy = 64, R = 44, ph = weather.phase;
  if (ph !== wPhaseShown){ wFlip -= 0.12; if (wFlip <= -1){ wPhaseShown = ph; wFlip = 1; } }
  if (wFlip < 1 && ph === wPhaseShown) wFlip = Math.min(1, wFlip + 0.12);
  if (ph === 'warn') wShake = 1; wShake = Math.max(0, wShake - 0.02);
  const hot = ph !== 'calm', jx = ph === 'warn' ? Math.sin(frameCount*0.9)*2.5 : 0;
  // 關鍵字膠囊：從圓章左邊伸出來
  const kw = {calm: '快走', warn: '要下了', storm: '撐傘'}[wPhaseShown];
  textFont('Noto Sans TC'); textStyle(BOLD); textSize(18); const kwW = textWidth(kw) + 70;
  soft(10, 'rgba(15,22,32,0.3)', 0, 4); fill(UI.cap); rect(cx - kwW - 10, cy - 20, kwW + 20, 40, 20); noSoft();
  noFill(); stroke(hot ? UI.red : UI.line); strokeWeight(1.5); rect(cx - kwW - 10, cy - 20, kwW + 20, 40, 20); noStroke();
  fill(hot ? UI.red : UI.ink); textAlign(LEFT, CENTER); text(kw, cx - kwW + 10, cy + 1);
  push(); translate(cx + jx, cy);
  soft(12, 'rgba(15,22,32,0.4)', 0, 4); fill(UI.cap); circle(0, 0, R*2 + 14); noSoft();
  const total = ph === 'storm' ? CONFIG.stormDur : ph === 'warn' ? CONFIG.warnDur : LEVEL.weather[weather.i % LEVEL.weather.length];
  const left = Math.max(0, Math.min(1, weather.t/total));
  noFill(); stroke('#dcdfe3'); strokeWeight(6); circle(0, 0, R*2 - 2);
  stroke(hot ? UI.red : UI.line); strokeCap(ROUND); if (left > 0.01) arc(0, 0, R*2 - 2, R*2 - 2, -HALF_PI, -HALF_PI + TWO_PI*left); noStroke();
  // 倒數最後一秒：外圈閃一下
  if (weather.t < 1 && frameCount % 12 < 6){ noFill(); stroke(hot ? UI.red : UI.line); strokeWeight(2); circle(0, 0, R*2 + 14); noStroke(); }
  push(); scale(1.25, 1.25*Math.max(0.02, Math.abs(wFlip))); weatherIcon(0, 0, wPhaseShown); pop();
  pop();
}
function weatherIcon(cx, cy, ph){
  if (ph === 'calm'){
    push(); translate(cx, cy); rotate(frameCount*0.01);
    for (let i = 0; i < 8; i++){ push(); rotate(i*PI/4); rr(-2, -21, 4, 7, '#e0a33a', 2); pop(); }
    pop(); fill('#e0a33a'); circle(cx, cy, 24); fill('#f2c46a'); circle(cx - 3, cy - 3, 12);
  } else {
    const c = ph === 'storm' ? '#4e5966' : '#76818d';
    fill(c); circle(cx - 8, cy - 2, 18); circle(cx + 5, cy - 7, 22); rr(cx - 17, cy - 2, 33, 11, c, 5);
    fill(255, 255, 255, 60); circle(cx + 2, cy - 11, 8);
    if (ph === 'warn'){ fill('#e0a33a'); beginShape(); vertex(cx + 2, cy + 6); vertex(cx - 6, cy + 17); vertex(cx, cy + 17); vertex(cx - 3, cy + 26); vertex(cx + 8, cy + 13); vertex(cx + 2, cy + 13); endShape(CLOSE); }
    else for (let i = 0; i < 4; i++){ const t = (frameCount*0.09 + i*0.27) % 1; fill(UI.water); rr(cx - 13 + i*8 - t*3, cy + 10 + t*10, 3, 7, 1.5); }
  }
}
// 左下按鈕：手推圈（連點）
function drawRim(){
  const {x, y, r} = RIM, busy = action() === 'umb', s = 1 - rimPress*0.08, slip = pl.slipT > 0;
  rimSpin += (pl.v*0.03 + rimPress*0.25) + (slip ? 0.55*pl.slipT/0.6 : 0); rimPress = Math.max(0, rimPress - 0.12);
  contact(x, y + r + 8, r*2, 0.3);
  const jit = slip ? (Math.random() - 0.5)*10*pl.slipT : 0;
  push(); translate(x + jit, y + jit*0.4); scale(s);
  if (busy) ctx.globalAlpha *= 0.5;
  soft(14, 'rgba(10,16,24,0.35)', 0, 6); fill(HERO.tire); circle(0, 0, r*2); noSoft();
  fill(HERO.rim); circle(0, 0, r*2 - 18); fill(HERO.rimS); arc(0, 0, r*2 - 18, r*2 - 18, -QUARTER_PI, PI - QUARTER_PI, PIE);
  fill(HERO.rim); circle(0, 0, r*2 - 40);
  // 空轉：輻條糊成殘影
  const ghosts = slip ? 4 : 1;
  for (let gI = 0; gI < ghosts; gI++){ ctx.globalAlpha = (busy ? 0.5 : 1) * (gI ? 0.25 : 1); for (let k = 0; k < 3; k++){ push(); rotate(k*PI/3 + rimSpin - gI*0.18); rr(-r + 22, -3, (r - 22)*2, 6, HERO.rimS, 3); pop(); } }
  ctx.globalAlpha = busy ? 0.5 : 1;
  noFill(); stroke(HERO.frameL); strokeWeight(7); circle(0, 0, r*2 - 6); stroke('#e3e7eb'); strokeWeight(2); arc(0, 0, r*2 - 8, r*2 - 8, PI + 0.4, TWO_PI - 0.6); noStroke();
  if (pl.wet > 15) for (let i = 0; i < Math.round(pl.wet/12); i++){ const a = i*2.1 + rimSpin; fill(235, 244, 252, 210); ellipse(Math.cos(a)*(r - 4), Math.sin(a)*(r - 4), 5, 7); }
  fill(HERO.frame); circle(0, 0, 22); fill(HERO.rim); circle(0, 0, 8);
  // 手滑：手圈外甩出一圈水、加上空轉的弧線
  if (slip){ const k = pl.slipT/0.6;
    noFill(); stroke(255, 255, 255, 200*k); strokeWeight(3); strokeCap(ROUND);
    for (let i = 0; i < 3; i++){ const a0 = rimSpin*1.3 + i*TWO_PI/3; arc(0, 0, r*2 + 18, r*2 + 18, a0, a0 + 1.0); }
    noStroke(); for (let i = 0; i < 10; i++){ const a = i*0.63 + rimSpin, d = r + 10 + (1 - k)*50; fill(230, 242, 252, 230*k); ellipse(Math.cos(a)*d, Math.sin(a)*d, 6, 8); } }
  pop();
  btnLabel(x, y + r + 26, stats.taps > 3 ? '推' : '連點　推', 1);
  if (scene === 'play' && stats.taps === 0 && timeUsed > 0.4){ const a = 0.5 + 0.5*Math.sin(frameCount*0.14); noFill(); stroke(255, 255, 255, 180*a); strokeWeight(4); circle(x, y, r*2 + 16 + 8*a); noStroke(); }
}
// 右下按鈕：撐開的紅傘。按住＝傘撐高、雨打在傘面彈開
let umbUsed = 0, bounces = [];
function drawUmbBtn(){
  const {x, y} = UMB, on = action() === 'umb';
  umbPress += ((on ? 1 : 0) - umbPress) * 0.25;
  if (on) umbUsed = 1;
  const k = umbPress, w = 160 + 34*k, h = 80 + 26*k, lift = -14*k, tilt = -0.22*(1 - k) + Math.sin(frameCount*0.6)*0.02*k;
  const wig = weather.phase === 'warn' && !on ? Math.sin(frameCount*0.5)*0.12 : 0;
  // 影子：撐開時傘面變大，影子也變大變深
  contact(x, y + 82, 120 + 70*k, 0.22 + 0.15*k);
  push(); translate(x, y + 6 + lift); rotate(tilt + wig);
  soft(14, 'rgba(10,16,24,0.35)', 0, 6); bar(0, -20, 0, 62, 6, '#2a2f36'); noSoft();
  noFill(); stroke('#2a2f36'); strokeWeight(6); arc(-9, 62, 18, 18, 0, PI); noStroke();
  soft(16 + 10*k, 'rgba(10,16,24,0.38)', 0, 8 + 4*k); fill(HERO.umb); arc(0, -18, w, h, PI, TWO_PI, CHORD); noSoft();
  fill(HERO.umbL); arc(0, -18, w, h, PI, PI + 1.1, PIE);
  fill(HERO.umbS); arc(0, -18, w, h, TWO_PI - 0.7, TWO_PI, PIE);
  for (let i = 0; i < 6; i++){ fill(i % 2 ? HERO.umb : HERO.umbS); arc(-w/2 + w/12 + i*w/6, -18, w/6, 12, 0, PI, CHORD); }
  // 傘骨
  stroke(0, 0, 0, 30); strokeWeight(1.5); for (let i = 1; i < 6; i++){ const t = i/6; line(0, -18 - h/2, -w/2 + w*t, -18); } noStroke();
  rr(-3, -18 - h/2 - 10, 6, 12, '#2a2f36', 2);
  // 按住時：雨滴打在傘面上彈開
  if (k > 0.5 && rainAmount() > 0 && Math.random() < 0.6) bounces.push({x: random(-w*0.4, w*0.4), t: 0});
  bounces.forEach(b => b.t += 0.05); bounces = bounces.filter(b => b.t < 1);
  bounces.forEach(b => { const yy = -18 - h/2*Math.sqrt(Math.max(0, 1 - (b.x/(w/2))**2)); fill(240, 248, 255, 230*(1 - b.t)); circle(b.x + b.t*14*Math.sign(b.x || 1), yy - 6 - Math.sin(b.t*PI)*18, 4); });
  // 沒撐的時候：水從傘緣滴下
  if (k < 0.5) for (let i = 0; i < 3; i++){ const t = (frameCount*0.03 + i*0.33) % 1; fill(235, 244, 252, 200*(1 - t)); ellipse(-w/2 + 14 + i*(w - 28)/2, -10 + t*34, 4, 7); }
  pop();
  btnLabel(x, y + 98, umbUsed ? '撐傘' : '按住　撐傘', 1);
}
// （舊版：按鈕下的字只在還沒用過時出現；現在改成常駐，保留這個判斷給之後調整）
function labelA(which){
  if (scene !== 'play' && scene !== 'ready') return 0;
  const used = which === 'push' ? stats.taps > 3 : umbUsed;
  return used ? 0 : 1;
}
function btnLabel(x, y, t, target){
  const a = target;
  ctx.save(); ctx.globalAlpha *= a;
  textSize(15); textAlign(CENTER, CENTER); const w = textWidth(t) + 30;
  soft(8, 'rgba(15,22,32,0.3)', 0, 3); fill(UI.cap); rect(x - w/2, y - 15, w, 30, 15); noSoft();
  noFill(); stroke(UI.line); strokeWeight(1.5); rect(x - w/2, y - 15, w, 30, 15); noStroke();
  fill(UI.ink); text(t, x, y + 1); ctx.restore();
}

// ===== 6. 鏡頭上的水珠：真的會折射後面的畫面（水珠像小透鏡，畫面上下顛倒）=====
let lens = [];
function lensDrop(x, y, r){ lens.push({x, y, r, vy: 0, life: 1, trail: [], wob: Math.random()*6}); if (lens.length > 80) lens.shift(); }
function drawLens(dt){
  const rate = {calm: 0.2, warn: 3, storm: 12}[weather.phase] * (scene === 'outro' ? 0.4 : 1);
  if (Math.random() < rate*dt) lensDrop(random(W), random(-10, H*0.8), random(7, 22));
  lens.forEach(d => {
    if (d.r > 13){ d.vy = Math.min(4, d.vy + 0.03); d.y += d.vy; d.x += Math.sin(d.y*0.05 + d.wob)*0.3; if (frameCount % 3 === 0) d.trail.push([d.x, d.y]); if (d.trail.length > 30) d.trail.shift(); }
    d.life -= dt * (weather.phase === 'calm' ? 0.6 : 0.1);
  });
  // 合併：兩顆靠很近就變成一顆大的，然後開始往下流
  for (let i = 0; i < lens.length; i++) for (let j = i + 1; j < lens.length; j++){ const a = lens[i], b = lens[j]; if (a.life > 0 && b.life > 0 && dist(a.x, a.y, b.x, b.y) < (a.r + b.r)*0.6){ a.r = Math.min(30, Math.sqrt(a.r*a.r + b.r*b.r)); b.life = 0; } }
  lens = lens.filter(d => d.life > 0 && d.y < H + 40);
  if (!lens.length) return;
  shotCtx.drawImage(ctx.canvas, 0, 0);
  lens.forEach(d => {
    const a = Math.min(1, d.life*2), r = d.r;
    // 流過的水痕
    if (d.trail.length > 1){ noFill(); stroke(255, 255, 255, 18*a); strokeWeight(r*0.3); beginShape(); d.trail.forEach(p => vertex(p[0], p[1])); vertex(d.x, d.y); endShape(); noStroke(); }
    ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(d.x, d.y, r, r*1.08, 0, 0, TWO_PI); ctx.clip();
    // 把周圍放大的畫面倒過來塞進水珠裡
    ctx.translate(d.x, d.y); ctx.scale(-1, -1); const R = r*4.5;
    ctx.drawImage(shot, d.x - R, d.y - R, R*2, R*2, -r*1.1, -r*1.1, r*2.2, r*2.2);
    ctx.restore();
    noFill(); stroke(10, 18, 28, 35*a); strokeWeight(1.5); arc(d.x, d.y, r*2, r*2.16, PI + 0.2, TWO_PI - 0.2);
    stroke(255, 255, 255, 150*a); strokeWeight(2.5); arc(d.x, d.y, r*2 - 4, r*2.16 - 4, 0.4, PI - 0.4); noStroke();
    fill(255, 255, 255, 230*a); ellipse(d.x - r*0.35, d.y - r*0.4, r*0.42, r*0.32);
    contact(d.x + 2, d.y + r*1.05, r*1.6, 0.12*a);
  });
}

// ===== 7. 從主場景過來／回到主場景：壓暗＋字＋淡入淡出（好跟其他關卡接）=====
function startOutro(){
  if (scene === 'outro') return;
  scene = 'outro'; outroT = 0; held.length = 0;
}
function overlay(){
  textFont('Noto Sans TC'); textStyle(BOLD);
  const L = 96;
  // 左下往右上淡掉的暗部（像電影字幕的壓暗），不是整片平均變黑
  const shade = (a) => { const g = ctx.createLinearGradient(0, H, W*0.75, 0); g.addColorStop(0, `rgba(10,14,20,${0.92*a})`); g.addColorStop(0.55, `rgba(10,14,20,${0.6*a})`); g.addColorStop(1, `rgba(10,14,20,${0.15*a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  if (scene === 'ready'){
    const black = 1 - ease(introT/0.9); if (black > 0){ fill(10, 14, 20, 255*black); rect(0, 0, W, H); }
    shade(1 - ease((introT - 1.6)/0.8));
    const ta = ease((introT - 0.3)/0.6) * (1 - ease((introT - 1.7)/0.5)); if (ta < 0.01) return;
    ctx.globalAlpha = ta; textAlign(LEFT, BASELINE); const y0 = H - 190, dx = (1 - ta)*-10;
    fill(255, 255, 255, 150); textSize(15); text('16:10　午後雷陣雨', L + dx, y0);
    fill(255); textSize(56); text('水窪關', L + dx - 3, y0 + 66);
    fill(255, 255, 255, 210); textSize(19); text('騎樓停滿機車，只能淋雨回家。', L + dx, y0 + 108);
    ctx.globalAlpha = 1; return;
  }
  if (scene !== 'outro') return;
  shade(ease((outroT - 0.5)/1.0));
  const r = result(), A = t0 => ease((outroT - t0)/0.6), dx = t0 => (1 - A(t0))*-10;
  const clock = m => { const t = 16*60 + 10 + Math.round(m); return Math.floor(t/60) + ':' + String(t % 60).padStart(2, '0'); };
  const bad = ending === 'fall' || ending === 'sick';
  const y0 = 170; textAlign(LEFT, BASELINE);
  ctx.globalAlpha = A(1.1); fill(255, 255, 255, 150); textSize(15);
  text(bad ? clock(r.minutes) + '　還在路上' : clock(r.minutes) + '　到家', L + dx(1.1), y0);
  ctx.globalAlpha = A(1.3); fill(255); textSize(48);
  text({home: '到家了', soaked: '到家了，但全身發冷', fall: '翻車了', sick: '濕透，感冒了'}[ending], L + dx(1.3) - 3, y0 + 66);
  ctx.globalAlpha = A(1.6); textSize(22);
  const seg = (parts, y) => { let x = L + dx(1.6); parts.forEach(([t, big]) => { textSize(big ? 34 : 22); fill(big ? 255 : 'rgba(255,255,255,0.85)'); text(t, x, y); x += textWidth(t) + (big ? 6 : 0); }); };
  if (bad){
    seg([['離家還有 ', 0], [String(LEVEL.meters - r.meters), 1], ['公尺。', 0]], y0 + 128);
    fill(255, 255, 255, 190); textSize(19); text(ending === 'fall' ? '翻倒之後自己爬不起來，只能在雨裡等人經過。' : '濕衣服在路上沒辦法換，隔天發燒請假。', L + dx(1.6), y0 + 166);
  } else {
    seg([['走路三分鐘的路，今天推了 ', 0], [r.minutes.toFixed(1), 1], ['分鐘。', 0]], y0 + 128);
    fill(255, 255, 255, 190); textSize(19); text(`一路連點了 ${r.taps} 下。`, L + dx(1.6), y0 + 166);
  }
  ctx.globalAlpha = A(2.0); fill(255, 255, 255, 140); textSize(15);
  text(`淋濕 ${r.wet}%　　手滑 ${r.slips} 次　　被車潑 ${r.splashed} 次　　踩到坑 ${r.pits} 次`, L + dx(2.0), y0 + 222);
  ctx.globalAlpha = A(2.4); rr(L + dx(2.4), y0 + 262, 2, 46, 'rgba(255,255,255,0.5)');
  fill(255, 255, 255, 225); textSize(18); text(QUOTE, L + 18 + dx(2.4), y0 + 284);
  fill(255, 255, 255, 120); textSize(13); text('受訪的輪椅使用者', L + 18 + dx(2.4), y0 + 306);
  ctx.globalAlpha = 1;
}

// ===== 8. 回饋（水花、鏡頭水珠、人物身上、零件反應、聲音、震動）=====
let hitStop = 0, flinch = 0, drips = [], resin = [], soakT = 0;
function vibrate(ms){ try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
// logic.js 呼叫 fx('事件') 時會進到這裡；一個事件對應一組回饋（特效＋音效＋手機震動）
window.onFx = (type, n) => {
  const hx = sxOf(pl.x), g = LANE_Y + dipAt(pl.x);
  if (type === 'push'){ rimPress = 1; sfx.push(); }
  if (type === 'busy'){ rimPress = 0.4; sfx.squeak(); }
  if (type === 'splash'){ shake = 1.2; hitStop = 0.18; flinch = 1; soakT = 1; gaugeSlosh = 1; for (let i = 0; i < 28; i++) lensDrop(random(W*0.0, W*0.75), random(H*0.2, H*0.95), random(10, 28)); sfx.wash(); vibrate(160);  }
  if (type === 'wade'){   // 碾過水窪：越快水花越大、鏡頭越晃
    const k = Math.min(1.6, n/2.6);
    shake = Math.max(shake, 0.25 + 0.4*k); resin.push({x: pl.x + 30, y: g, w: 70 + 60*k, h: 40 + 90*k, t: 0, life: 0.5 + 0.15*k});
    wheelSplash(14 + Math.round(20*k), 1 + n); for (let i = 0; i < Math.round(3 + 8*k); i++) lensDrop(random(hx - 200, hx + 300), random(H*0.55, H*0.98), random(8, 18));
    sfx.slosh(0.4 + 0.5*k); vibrate(30 + 40*k);
  }
  if (type === 'selfsplash'){ flinch = 0.6; soakT = Math.max(soakT, 0.6); gaugeSlosh = 1; }
  if (type === 'danger'){ sfx.creak(); }
  if (type === 'pit'){ shake = 1; hitStop = 0.16; flinch = 1; resin.push({x: pl.x + 20, y: g, w: 100, h: 110, t: 0, life: 0.6}); sfx.thud(); sfx.slosh(0.8); vibrate([60, 40, 60]); }
  if (type === 'slip' || type === 'spin'){ sfx.slipSpin(); rimPress = 0.6; hitStop = 0.06; flinch = 0.35; vibrate([20, 20, 20]); for (let i = 0; i < 3; i++) lensDrop(random(40, 260), random(H*0.6, H*0.95), random(6, 12)); }
  if (type === 'thunder') sfx.thunder();
  if (type === 'storm'){ for (let i = 0; i < 14; i++) lensDrop(random(W), random(H*0.8), random(8, 18)); }
  if (type === 'dodge') sfx.chime();
  if (type === 'home'){ sfx.chime(); }
  if (type === 'fall'){ shake = 1; sfx.thud(); sfx.creak(); vibrate(300); }
  if (type === 'sick'){ sfx.thud(); vibrate(200); }
};
function updateFx(dt){
  flinch = Math.max(0, flinch - dt*3); shake = Math.max(0, shake - dt); soakT = Math.max(0, soakT - dt*0.7);
  resin.forEach(r => r.t += dt); resin = resin.filter(r => r.t < r.life);
  // 身上滴水：越濕滴越多
  const g = LANE_Y + dipAt(pl.x);
  if (scene === 'play' && Math.random() < pl.wet/100*0.9 + soakT) drips.push({x: pl.x - 40 + Math.random()*80, y: g - 60 - Math.random()*110, v: 0});
  drips.forEach(d => { d.v += 0.5; d.y += d.v; }); drips = drips.filter(d => d.y < LANE_Y + dipAt(d.x) + 4);
  // 輪子在水裡一直有水花
  if (scene === 'play' && pl.inWater && pl.v > 0.6 && Math.random() < 0.5) wheelSplash(2, pl.v);
  if (scene === 'play' && pl.inWater && pl.v > 0.6 && frameCount % 14 === 0) sfx.slosh(0.15 + pl.v*0.05);
  sfx.rain(scene === 'outro' ? rainAmount()*0.4 : rainAmount());
}

// ===== 9. 操作：左半邊連點＝推、右半邊按住＝撐傘 =====
const $ = id => document.getElementById(id);
function resetToReady(){ buildLevel(); scene = 'ready'; introT = 1.2; outroT = 0; arriveT = 0; doorK = 0; lens = []; umbUsed = 0; }
function onTap(){ sfx.init(); if (scene === 'ready'){ introT = 2.2; scene = 'play'; } tapPush(); }
function umbDown(){ sfx.init(); if (scene === 'ready'){ introT = 2.2; scene = 'play'; } if (scene === 'play' && !held.includes('umb')) held.push('umb'); }
function umbUp(){ const i = held.indexOf('umb'); if (i >= 0) held.splice(i, 1); }
const zp = $('zone-push'), zu = $('zone-umb');
zp.addEventListener('pointerdown', e => { e.preventDefault(); onTap(); });
zu.addEventListener('pointerdown', e => { e.preventDefault(); zu.setPointerCapture(e.pointerId); umbDown(); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => zu.addEventListener(ev, umbUp));
[zp, zu].forEach(z => z.addEventListener('contextmenu', e => e.preventDefault()));
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (['ArrowRight', 'KeyD', 'KeyJ'].includes(e.code)){ e.preventDefault(); if (!e.repeat) onTap(); }
  if (['Space', 'ArrowUp', 'KeyK'].includes(e.code)){ e.preventDefault(); if (!e.repeat) umbDown(); }
  if (e.code === 'KeyR') resetToReady();
});
window.addEventListener('keyup', e => { if (['Space', 'ArrowUp', 'KeyK'].includes(e.code)) umbUp(); });
window.addEventListener('blur', umbUp);
$('again').onclick = resetToReady;
// 玩完回主場景，把結局（home 到家／soaked 到家但發冷／fall 翻車／sick 濕透感冒）帶回去
$('exit').onclick = () => LevelBridge.finish('rain', ending);

// ===== 10. 參數面板（開發用）=====
const box = $('params');
box.innerHTML = Object.keys(LABELS).map(k => { const [name, min, max, step] = LABELS[k];
  return `<div class="row"><label for="p-${k}">${name}</label><output id="o-${k}"></output><input type="range" id="p-${k}" min="${min}" max="${max}" step="${step}"></div>`; }).join('');
function syncParams(){ for (const k in LABELS){ $('p-'+k).value = CONFIG[k]; $('o-'+k).textContent = CONFIG[k]; } }
box.addEventListener('input', e => { const k = e.target.id.slice(2); CONFIG[k] = parseFloat(e.target.value); $('o-'+k).textContent = CONFIG[k]; });
$('reset').onclick = () => { Object.assign(CONFIG, DEFAULTS); syncParams(); };
syncParams();

// ===== 11. 音效：全部用 Web Audio 即時合成，不用載入音檔 =====
// 雨聲＝白噪音經過濾波器；水聲＝雜訊＋往下掃的濾波（嘩）＋幾顆短音（水珠）；雷＝低頻雜訊
// 寫法是「立即執行的函式」(() => {...})()，把內部變數藏起來，只回傳要給外面用的方法
const sfx = (() => {
  let ac = null, noise = null, rainGain = null, on = true;
  function init(){
    if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    noise = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.6;
    rainGain = ac.createGain(); rainGain.gain.value = 0; src.connect(f).connect(rainGain).connect(ac.destination); src.start();
  }
  function burst(type, freq, dur, vol){
    if (!ac || !on) return; const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur);
  }
  function tone(f1, f2, dur, vol, type = 'sine'){
    if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  return {
    init, toggle(){ on = !on; if (rainGain) rainGain.gain.value = 0; return on; },
    rain(a){ if (rainGain && on) rainGain.gain.value += ((0.015 + a*0.11) - rainGain.gain.value) * 0.05; },
    thunder(){ burst('lowpass', 160, 2.2, 0.9); setTimeout(() => burst('lowpass', 90, 1.6, 0.6), 250); },
    splash(k){ this.slosh(k); },
    // 水聲：雜訊經過往下掃的濾波器（嘩），再加幾顆水珠的「啵」
    slosh(k){ if (!ac || !on) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(350, t + 0.35 + 0.2*k);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5*k + 0.05, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45 + 0.25*k);
      s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + 0.8);
      for (let i = 0; i < 2 + Math.round(3*k); i++) setTimeout(() => tone(700 + Math.random()*900, 1400 + Math.random()*900, 0.05, 0.05*k + 0.02), 40 + Math.random()*260); },
    // 被車潑：一大片水牆打過來
    wash(){ if (!ac || !on) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.5;
      f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.12); f.frequency.exponentialRampToValueAtTime(250, t + 1.1);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
      s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + 1.4); tone(90, 50, 0.5, 0.35);
      for (let i = 0; i < 8; i++) setTimeout(() => tone(600 + Math.random()*1200, 1300 + Math.random()*1000, 0.05, 0.05), 200 + Math.random()*700); },
    push(){ burst('bandpass', 380, 0.09, 0.22); },
    squeak(){ tone(1200, 700, 0.12, 0.12, 'triangle'); },
    // 手滑：濕橡膠在金屬上空轉的「吱——」＋輪子空轉的風切聲
    slipSpin(){ tone(1500, 900, 0.18, 0.1, 'sawtooth'); setTimeout(() => tone(1300, 1000, 0.12, 0.07, 'sawtooth'), 90); burst('highpass', 3000, 0.25, 0.18); },
    thud(){ tone(110, 40, 0.35, 0.7); burst('lowpass', 300, 0.25, 0.5); },
    creak(){ tone(220, 180, 0.4, 0.08, 'sawtooth'); },
    chime(){ tone(660, 660, 0.18, 0.1); setTimeout(() => tone(880, 880, 0.25, 0.1), 120); },
  };
})();
$('sound').onclick = () => { sfx.init(); $('sound').textContent = sfx.toggle() ? '聲音：開' : '聲音：關'; };
