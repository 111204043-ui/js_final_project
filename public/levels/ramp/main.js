// =====================================================================
// main.js｜p5 主程式：把畫面組起來、介面、回饋特效、開場與結局、操作、音效
// ---------------------------------------------------------------------
// 每一格畫面（draw）的順序：
//   1. 更新遊戲規則 update()（在 logic.js）
//   2. 畫世界：烘焙好的場景 → 門 → 邊緣警告 → 灰塵 → 輪椅人物 → 撞擊圈
//   3. 日光調色 → 暗角
//   4. 介面：左上力氣計、中上路線、右上坡度圓章、左下 WASD 按鍵、中下警告
//   5. 開場／失敗／結局的字幕壓暗
//
// 介面設計原則：沿用水窪關（白膠囊＋深藍細框）；能用圖像表達的就不寫字。
// 回饋原則：用畫面裡的東西說話（灰塵、撞擊圈、人物發抖、輪子倒轉、震動、聲音）。
//
// 用到的課堂語法：p5.js 動畫（setup/draw、deltaTime）、物件與陣列（dust 灰塵、rings 撞擊圈）、
//   filter/forEach、箭頭函式、事件（keydown/keyup）、計時與狀態切換
// =====================================================================

let ready = false, camY = 0, shot = null;
// 會用到的所有中文字：先請瀏覽器下載這些字的字型，招牌才不會先出現預設字型再跳掉
const FONT_TEXT = '0123456789%'+'｜斜坡關的「設定檔」：參數與卡資料這個案只放，不動作。想調難度、搬障礙物位置要改裡字用到課堂語法・件（）都是名稱值陣列路段溝蓋濕滑直角彎線展開運算子複製一份可以些在遊戲中會被重新指內容發面板整座標說明跟畫樣先看懂＝沿著往上走了多遠底頂端門前半橫向；輪椅離左負右正碰邊緣就最後窄道世界判斷變成手感按住時每格加速少力氣充足高滾損耗越小快停也決下轉平台比較才得接撞牆近像冰倍率照全部兩陡低於始額外太慢煞車握圈減推秒消滿休息回磁磚抓地剩三五衝過安進縫隙幾素亮紅色警告文桿範圍大距實際讀恢復預再從抄來常水窪同套基準寬含超出心／長腳踏把當徑圓朝任何方建築入口條主固哪交處漸總般人約拉第緩又補曲～之間鼓去頭尾排行連點片很差摔＋起終結局引採訪原話尚未談留空串自略受使者繪圖工具箱植栽機施俯視函式責管規則給它和狀態計言場景微縮模型風本描階暗塊柔觸陰影桌顏表迴技巧層做沒有落糊側青灰旁身墊龍燈提示黃盲導代箭密歪淡痕易那種藍漬苔斑反光扶無官緊抖量叉架腿伸鞋骨背胎捲紋體橢肩膀臂髮特效形烘焙意思所次存好張需貼百灌木跑順疊清單找尺寸還活換適渡麼真收弧擴矩偵測某？目包己附投四探傳擺避免周括隨撒批封閉或窗誌戶凹暖洞達招牌社區白已經移深泥偏由為讓立擋但黑裝因然組見即央醒除其他怎缺陷勝東西生什事情呼叫播音分楚玩家合爬鬆靠撐而且二六垂鍵逐更統流程控制元穿現號失敗疲憊饋跳震理歸零保查詢踩教學遇完顯顆雜倒衰共各遲滯執邏輯乘電腦候弱你瞬繞乾別維輸拆摩擦退介操序塵擊日章幕壓膠囊細框能寫聲切請瀏覽器載掉等打玻璃灑籤浮翻閃掃剛吸！均　知登精竭今天花跌盡對應揚節奏喀支援送帶噪濾波頻鋸齒藏噠';

// ===== 1. p5 主程式 =====
function setup(){
  createCanvas(W, H).parent('game');
  pixelDensity(1); ctx = drawingContext; noLoop();
  textFont('Noto Sans TC');
  buildLevel();
  // 牆上的招牌有字，等字型下載好再烘焙場景（最多等 4 秒）
  const font = document.fonts ? document.fonts.load('700 20px "Noto Sans TC"', FONT_TEXT) : Promise.resolve();
  Promise.race([font, new Promise(r => setTimeout(r, 4000))]).then(() => { bakeWorld(); ready = true; loop(); });
}

// 計時器：introT 開場、outroT 結局、arriveT 進門動畫；doorK 門打開的程度（0~1）
let introT = 0, outroT = 0, arriveT = 0, doorK = 0, hitStop = 0, edgeK = 0;
// 緩動函式：讓動畫「慢慢停下來」而不是等速，t 從 0 到 1
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

// p5 每秒呼叫約 60 次
function draw(){
  if (!ready) return;
  const dt = Math.min(deltaTime/1000, 0.05);
  if (scene === 'ready'){ introT += dt; if (introT >= 2.2) scene = 'play'; }
  if (hitStop > 0) hitStop -= dt; else if (scene === 'play') update(dt);
  if (scene === 'falling'){ pl.fallT += dt; if (pl.fallT > 1.8) restartRun(); }
  else if (scene === 'end'){ scene = 'arrive'; arriveT = 0; input.w = input.a = input.s = input.d = false; }
  if (scene === 'arrive'){ arriveT += dt; pl.vs = 0; pl.vx = 0; if (arriveT > 2.6) startOutro(); }
  if (scene === 'outro') outroT += dt;
  updateFx(dt);
  camY = Math.max(0, Math.min(Math.round(pl.y - SCREEN_Y), WORLD_H - H));

  // 模型裡的世界
  push();
  if (shake > 0) translate((Math.random() - 0.5)*shake*24, (Math.random() - 0.5)*shake*24);
  drawWorld(camY);
  drawDoor(dt); drawEdgeWarn(); drawDust(); drawHero(); drawRings();
  pop();
  sunGrade();
  doorGlow(scene === 'arrive' ? ease(arriveT/2.2) : scene === 'outro' ? 1 : 0);
  vignette();
  if (scene === 'falling'){ const k = ease(pl.fallT/0.5); fill(201, 84, 63, 70*k); rect(0, 0, W, H); }

  const hudA = scene === 'ready' ? ease((introT - 1.6)/0.6) : scene === 'outro' ? 1 - ease(outroT/0.6) : scene === 'arrive' ? 1 - ease(arriveT/0.8) : scene === 'falling' ? 1 - ease((pl.fallT - 0.2)/0.4) : 1;
  drawHUD(hudA);
  overlay();
  document.body.classList.toggle('ended', scene === 'outro' && outroT > 2.2);
}

// ===== 2. 畫面元件：入口的門、輪椅人物、邊緣警告 =====
// 入口的自動門：玻璃門板平常關著，到了才滑開，暖光灑出來
function drawDoor(dt){
  const y1 = WALL_Y - camY; if (y1 < -50 || y1 > H + 300) return;
  doorK += ((scene === 'arrive' || scene === 'outro' ? 1 : 0) - doorK)*Math.min(1, dt*2.5);
  const x0 = CX - 84, w = 168, h = 144, top = y1 - h, pw = w/2*(1 - 0.86*doorK);
  [x0, x0 + w - pw].forEach((px, i) => {
    vgrad(px, top, pw, h, '#c3dadb', '#8fb3b6', 3); rr(px, top, pw, 5, C.teal, 2); rr(px + (i ? 0 : pw - 4), top, 4, h, C.tealDark, 1);
    fill(255, 255, 255, 80); quad(px + 6, top + h, px + 20, top, px + 30, top, px + 16, top + h);
  });
  if (doorK > 0.01){ ctx.save(); ctx.filter = 'blur(12px)'; fill(255, 214, 150, 120*doorK); quad(x0 + 6, y1, x0 + w - 6, y1, x0 + w + 80, y1 + 150, x0 - 80, y1 + 150); ctx.restore(); }
  // 目標標籤：白膠囊＋深藍框，浮在門的上方（門在畫面外時貼在上緣，提醒要往哪走）
  if (scene === 'play' || scene === 'ready'){
    const bob = Math.sin(frameCount*0.07)*4, py = Math.max(172, y1 - 250) + bob, lx = CX;
    soft(8, 'rgba(15,22,32,0.3)', 0, 3); fill(UI.cap); rect(lx - 34, py - 16, 68, 32, 16); noSoft();
    noFill(); stroke(UI.line); strokeWeight(1.5); rect(lx - 34, py - 16, 68, 32, 16); noStroke();
    fill(UI.cap); triangle(lx - 7, py - 15, lx + 7, py - 15, lx, py - 24);
    fill(UI.line); textSize(15); textStyle(BOLD); textAlign(CENTER, CENTER); text('入口', lx, py + 1);
  }
}
// 到達時的暖光：畫在調色之後，才不會被蓋掉
function doorGlow(zk){
  const cx = CX, cy = WALL_Y - camY - 60; if (cy < -300 || cy > H + 300) return;
  if (zk > 0){ const v = ctx.createRadialGradient(cx, cy, 120, cx, cy, 800); v.addColorStop(0, 'rgba(14,18,26,0)'); v.addColorStop(1, `rgba(14,18,26,${0.6*zk})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
  const k = 0.25 + 0.75*doorK, g = ctx.createRadialGradient(cx, cy, 10, cx, cy + 40, 160 + 220*doorK);
  g.addColorStop(0, `rgba(255,196,120,${0.5*k})`); g.addColorStop(0.5, `rgba(255,190,110,${0.2*k})`); g.addColorStop(1, 'rgba(255,190,110,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
let heroAng = 0;
function drawHero(){
  let x = pl.x, y = pl.y - camY;
  const pushing = input.w && pl.stuck <= 0 && scene === 'play', braking = input.s && !input.w && scene === 'play';
  const target = pushing ? 10 + Math.sin(pl.pushPh)*10 : braking ? 16 : 10;
  pl.handY += (target - pl.handY)*0.4; pl.grip += ((braking ? 1 : 0) - pl.grip)*0.3;
  const tire = pl.stam < 25 && scene === 'play' ? Math.sin(frameCount*1.7)*(25 - pl.stam)/25*1.6 : 0;
  heroAng += (pl.ang - heroAng)*0.25;                                  // 朝向慢慢轉過去（轉角時才看得出轉彎）
  let ang = heroAng, sc = 1, al = 1;
  if (scene === 'falling'){      // 輪子碰到邊緣：往外側翻出去、縮小、淡掉
    const k = ease(pl.fallT/1.0); x += pl.fallDir.x*(CHAIR_HW + 40)*k; y += pl.fallDir.y*(CHAIR_HW + 40)*k; ang += (pl.fallDir.x || 1)*1.35*k; sc = 1 - 0.3*k; al = 1 - ease((pl.fallT - 0.9)/0.7);
  }
  if (scene === 'arrive' || scene === 'outro'){ const k = ease((arriveT - 0.5)/1.4); y -= 70*k; sc = 1 - 0.2*k; al = 1 - k; }
  if (al <= 0.01) return;
  ctx.save(); ctx.globalAlpha = al; push(); translate(x, y); scale(sc); translate(-x, -y);
  wheelchairTop(x, y, {ang, wheelA: pl.wheelA, handY: pl.handY, grip: pl.grip, tremble: tire, lean: pushing ? 2 : 0});
  pop(); ctx.restore();
}
// 離邊緣太近：那一側的邊緣亮紅燈
function drawEdgeWarn(){
  edgeK += ((pl.edgeNear && scene === 'play' ? 1 : 0) - edgeK)*0.25;
  if (edgeK < 0.02) return;
  const pulse = 0.6 + 0.4*Math.sin(frameCount*0.5), near = 1 - Math.max(0, pl.margin)/CONFIG.edgeWarn;
  ctx.save(); ctx.filter = 'blur(3px)'; stroke(235, 70, 55, 255*edgeK*pulse*(0.5 + 0.5*near)); strokeWeight(8); strokeCap(ROUND); noFill();
  if (pl.mz){ circle(pl.x, pl.y - camY, CHAIR_RAD*2 + 14); }          // 窄道：整台車外面一圈紅光
  else {
    const side = Math.sign(pl.x - cxAt(pl.s)) || 1;
    beginShape(); for (let d = -170; d <= 170; d += 20){ const s = pl.s + d; vertex(cxAt(s) + side*widthAt(s)/2, yw(s) - camY); } endShape();
  }
  noStroke(); ctx.restore();
}
// ===== 3. 灰塵與撞擊圈 =====
let dust = [], rings = [];
function dustBurst(x, y, n, power = 1){ for (let i = 0; i < n; i++) dust.push({x: x + (Math.random() - 0.5)*40, y: y + (Math.random() - 0.5)*30, vx: (Math.random() - 0.5)*3*power, vy: (Math.random() - 0.5)*3*power, r: 4 + Math.random()*6, life: 1}); }
function drawDust(){ dust.forEach(d => { const r = d.r*(1.6 - 0.6*d.life); fill(235, 232, 224, 150*d.life); circle(d.x, d.y - camY, r*2); }); }
function drawRings(){ rings.forEach(r => { const k = r.t/0.5; noFill(); stroke(255, 255, 255, 200*(1 - k)); strokeWeight(4*(1 - k) + 1); circle(r.x, r.y - camY, 20 + k*110); noStroke(); }); }

// ===== 4. 介面（沿用水窪關：白膠囊＋深藍細框）=====
const UI = { ink: '#1f2a36', mute: '#6a7480', red: '#c9543f', line: '#2f4f86', water: '#5f86b5', cap: 'rgba(250,249,246,0.94)' };
function capsule(x, y, w, h, border = UI.line){
  soft(10, 'rgba(15,22,32,0.28)', 0, 4); fill(UI.cap); rect(x, y, w, h, h/2); noSoft();
  noFill(); stroke(border); strokeWeight(1.5); rect(x, y, w, h, h/2); noStroke();
}
function drawHUD(a = 1){
  if (a <= 0.01) return;
  ctx.globalAlpha = a;
  textFont('Noto Sans TC'); textStyle(BOLD);
  drawStamina(); drawRoute(); drawBadge(); drawKeys(); drawAlerts();
  ctx.globalAlpha = 1;
}
// 左上：力氣計（玻璃管，越推越少；紅色＝快沒力了）
let gaugeShown = 100;
function drawStamina(){
  const x = 28, y = 26, w = 268, h = 46, low = pl.stam < 25;
  gaugeShown += (pl.stam - gaugeShown)*0.15;
  capsule(x, y, w, h, low ? UI.red : UI.line);
  const ix = x + 26, iy = y + h/2, col = low ? color(UI.red) : color(UI.water);
  fill(low ? UI.red : UI.water); beginShape();   // 閃電圖示＝力氣
  vertex(ix + 3, iy - 14); vertex(ix - 8, iy + 2); vertex(ix - 1, iy + 2); vertex(ix - 4, iy + 14); vertex(ix + 8, iy - 3); vertex(ix + 1, iy - 3); endShape(CLOSE);
  const tx = x + 48, tw = 150, th = 16, ty = iy - th/2, lv = Math.min(1, gaugeShown/100);
  fill(205, 214, 224); rect(tx, ty, tw, th, th/2);
  if (lv > 0.01){
    const ww = Math.max(th, tw*lv);
    ctx.save(); ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, th/2); ctx.clip();
    fill(col); rect(tx, ty, ww, th); fill(lerpColor(col, color('#ffffff'), 0.4)); rect(tx, ty + 2, ww - 4, 3, 2);
    if (pl.resting && pl.stam < 99){ const sh = (frameCount*2) % (ww + 30); fill(255, 255, 255, 90); rect(tx + sh - 20, ty, 14, th); }   // 休息中：亮光掃過
    ctx.restore();
  }
  for (let i = 1; i < 5; i++) rr(tx + tw*i/5 - 0.5, ty + th - 5, 1, 5, 'rgba(40,50,62,0.35)');
  rr(tx + 8, ty + 2, tw - 16, 2, 'rgba(255,255,255,0.7)', 1);
  fill(low ? UI.red : UI.ink); textAlign(LEFT, CENTER); textSize(18); text(Math.round(pl.stam) + '%', tx + tw + 14, iy + 1);
  if (pl.resting && pl.stam < 99) btnLabel(x + 62, y + h + 24, '休息中', 1);
}
// 中上：爬坡路線（細線，不加框）；小圓點＝每一段上坡的起點
function drawRoute(){
  const x0 = W/2 - 190, x1 = W/2 + 170, cy = 49;
  const prog = Math.max(0, Math.min(1, (pl.s - START_S)/(LEVEL.length - START_S)));
  soft(6, 'rgba(15,22,32,0.45)', 0, 2); rr(x0, cy - 3, x1 - x0, 6, 'rgba(250,249,246,0.92)', 3); noSoft();
  rr(x0, cy - 3, (x1 - x0)*prog, 6, UI.line, 3);
  LEVEL.sections.slice(1).forEach((c, i) => {
    if (c.grade <= 0 || LEVEL.sections[i].grade > 0) return;
    const t = (c.a - START_S)/(LEVEL.length - START_S); fill(t < prog ? UI.line : 'rgba(250,249,246,0.95)'); circle(x0 + (x1 - x0)*t, cy, 10);
  });
  const hx = x1 + 24; soft(6, 'rgba(15,22,32,0.45)', 0, 2); fill(UI.cap); circle(hx, cy, 34); noSoft();
  noFill(); stroke(UI.line); strokeWeight(1.5); circle(hx, cy, 34); noStroke();
  fill(UI.line); triangle(hx - 9, cy, hx + 9, cy, hx, cy - 9); rect(hx - 6.5, cy, 13, 8, 1); fill(UI.cap); rect(hx - 1.5, cy + 3, 3, 5);
  const px = x0 + (x1 - x0)*prog; soft(6, 'rgba(15,22,32,0.4)', 0, 2); fill(UI.red); circle(px, cy, 18); noSoft(); fill('#fff'); circle(px, cy, 7);
}
// 右上：路段圓章——外圈＝這段有多陡（越滿越陡）；圖示＋關鍵字膠囊
let badgeShown = {tag: '平地', icon: 'flat', hot: false}, badgeFlip = 1;
function drawBadge(){
  const cx = W - 84, cy = 64, R = 44, now = tagNow();
  if (now.tag !== badgeShown.tag){ badgeFlip -= 0.14; if (badgeFlip <= -1){ badgeShown = now; badgeFlip = 1; } }
  else if (badgeFlip < 1) badgeFlip = Math.min(1, badgeFlip + 0.14);
  const hot = badgeShown.hot, col = hot ? UI.red : UI.line;
  textFont('Noto Sans TC'); textStyle(BOLD); textSize(18); const kwW = textWidth(badgeShown.tag) + 70;
  capsule(cx - kwW - 10, cy - 20, kwW + 20, 40, col);
  fill(hot ? UI.red : UI.ink); textAlign(LEFT, CENTER); text(badgeShown.tag, cx - kwW + 10, cy + 1);
  push(); translate(cx, cy);
  soft(12, 'rgba(15,22,32,0.4)', 0, 4); fill(UI.cap); circle(0, 0, R*2 + 14); noSoft();
  const grade = pl.gradeNow, lv = Math.max(0, Math.min(1, grade/0.05));
  noFill(); stroke('#dcdfe3'); strokeWeight(6); circle(0, 0, R*2 - 2);
  stroke(col); strokeCap(ROUND); if (lv > 0.01) arc(0, 0, R*2 - 2, R*2 - 2, -HALF_PI, -HALF_PI + TWO_PI*lv); noStroke();
  push(); scale(1.2, 1.2*Math.max(0.02, Math.abs(badgeFlip))); sectionIcon(badgeShown.icon, hot ? UI.red : UI.ink); pop();
  pop();
}
function sectionIcon(icon, c){
  fill(c); noStroke();
  if (icon === 'flat'){ rr(-15, 3, 30, 5, c, 2); circle(0, -4, 11); }
  else if (icon === 'slope'){ triangle(-15, 9, 15, 9, 15, -2); }
  else if (icon === 'steep'){ triangle(-13, 11, 14, 11, 14, -13); }
  else if (icon === 'cross'){ push(); rotate(0.28); rr(-16, 0, 32, 6, c, 2); pop(); triangle(8, -12, 8, -2, 18, -7); rr(-12, -9, 20, 3, c, 1); }
  else if (icon === 'narrow'){ beginShape(); vertex(-14, 12); vertex(-14, -10); vertex(2, -10); vertex(2, 0); vertex(14, 0); vertex(14, 12); vertex(6, 12); vertex(6, 6); vertex(-6, 6); vertex(-6, 12); endShape(CLOSE); }
  else if (icon === 'wet'){ beginShape(); vertex(0, -13); bezierVertex(4, -6, 9, -1, 9, 4); bezierVertex(9, 10, 5, 13, 0, 13); bezierVertex(-5, 13, -9, 10, -9, 4); bezierVertex(-9, -1, -4, -6, 0, -13); endShape(CLOSE); }
  else if (icon === 'grate'){ rr(-15, -10, 30, 20, c, 3); for (let x = -10; x <= 10; x += 7) rr(x - 1.5, -6, 3, 12, UI.cap, 1); }
}
// 左下：WASD 按鍵（按下時變深藍底白字）
function keycap(x, y, label, sub, down){
  const s = 56, dy = down ? 3 : 0;
  soft(8, 'rgba(15,22,32,0.3)', 0, down ? 1 : 4); fill(down ? UI.line : UI.cap); rect(x - s/2, y - s/2 + dy, s, s, 12); noSoft();
  noFill(); stroke(UI.line); strokeWeight(1.5); rect(x - s/2, y - s/2 + dy, s, s, 12); noStroke();
  fill(down ? '#ffffff' : UI.ink); textAlign(CENTER, CENTER); textSize(22); text(label, x, y - 6 + dy);
  textSize(12); fill(down ? 'rgba(255,255,255,0.85)' : UI.mute); text(sub, x, y + 14 + dy);
}
function drawKeys(){
  const cx = 120, cy = 640;
  keycap(cx, cy - 64, 'W', '推', input.w); keycap(cx - 64, cy, 'A', '左', input.a); keycap(cx, cy, 'S', '煞車', input.s); keycap(cx + 64, cy, 'D', '右', input.d);
  // 剛開始、還沒按過 W：W 鍵外面一圈呼吸光
  if (scene === 'play' && timeUsed < 6 && !stats.pressed){ const a = 0.5 + 0.5*Math.sin(frameCount*0.14); noFill(); stroke(255, 255, 255, 200*a); strokeWeight(4); rect(cx - 36, cy - 64 - 36, 72, 72, 16); noStroke(); }
}
// 中下：下滑／卡住的警告
function drawAlerts(){
  if (scene !== 'play') return;
  if (pl.stuck > 0){
    const a = 0.5 + 0.5*Math.sin(frameCount*0.3);
    capsule(W/2 - 150, 596, 300, 52, UI.red); fill(UI.red); textAlign(CENTER, CENTER); textSize(22); text(`連點 W ！還要 ${pl.stuck} 下`, W/2, 623);
    noFill(); stroke(201, 84, 63, 160*a); strokeWeight(3); rect(W/2 - 156, 590, 312, 64, 32); noStroke();
  } else if (pl.sliding){
    capsule(W/2 - 120, 596, 240, 52, UI.red);
    for (let i = 0; i < 3; i++){ const t = ((frameCount*0.08) + i*0.33) % 1; fill(201, 84, 63, 255*(1 - t)); const yy = 612 + t*14; [W/2 - 96, W/2 + 96].forEach(xx => triangle(xx - 9, yy - 6, xx + 9, yy - 6, xx, yy + 6)); }
    fill(UI.red); textAlign(CENTER, CENTER); textSize(22); text('下滑中', W/2, 623);
  }
  if (tip){ const a = Math.min(1, tip.t*2); ctx.save(); ctx.globalAlpha *= a; textSize(17); const w = textWidth(tip.text) + 44; capsule(W/2 - w/2, 100, w, 40); fill(UI.ink); textAlign(CENTER, CENTER); text(tip.text, W/2, 121); ctx.restore(); }
}
function btnLabel(x, y, t, a = 1){
  ctx.save(); ctx.globalAlpha *= a;
  textSize(15); textAlign(CENTER, CENTER); const w = textWidth(t) + 30;
  soft(8, 'rgba(15,22,32,0.3)', 0, 3); fill(UI.cap); rect(x - w/2, y - 15, w, 30, 15); noSoft();
  noFill(); stroke(UI.line); strokeWeight(1.5); rect(x - w/2, y - 15, w, 30, 15); noStroke();
  fill(UI.ink); text(t, x, y + 1); ctx.restore();
}

// ===== 5. 開場、失敗、結局：壓暗＋字（好跟其他關卡接）=====
function startOutro(){
  if (scene === 'outro') return;
  scene = 'outro'; outroT = 0;
}
// 摔出去之後：從起點重新出發（重來次數、統計都保留）
function restartRun(){
  buildLevel(false); scene = 'ready'; introT = 2.05; dust = []; rings = [];
  tip = {text: `第 ${fails + 1} 次出發，這次小心邊緣`, t: 3};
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
    fill(255, 255, 255, 150); textSize(15); text('14:30　社區活動中心', L + dx, y0);
    fill(255); textSize(56); text('斜坡關', L + dx - 3, y0 + 66);
    fill(255, 255, 255, 210); textSize(19); text('看起來合法的無障礙斜坡，爬起來才知道。', L + dx, y0 + 108);
    ctx.globalAlpha = 1; return;
  }
  if (scene === 'falling'){
    const a = ease((pl.fallT - 0.4)/0.5), fa = 1 - ease((pl.fallT - 1.4)/0.4); if (a < 0.01) return;
    shade(a*0.9*fa); ctx.globalAlpha = a*fa; textAlign(LEFT, BASELINE); const y0 = H - 190;
    fill(255, 255, 255, 150); textSize(15); text(`第 ${fails} 次失敗`, L, y0);
    fill(255); textSize(48); text('輪子碰到邊緣了', L - 3, y0 + 60);
    fill(255, 255, 255, 200); textSize(19); text('邊緣沒有任何緩衝，只能從坡底重新開始。', L, y0 + 100);
    ctx.globalAlpha = 1; return;
  }
  if (scene !== 'outro') return;
  shade(ease((outroT - 0.5)/1.0));
  const r = result(), A = t0 => ease((outroT - t0)/0.6), dx = t0 => (1 - A(t0))*-10;
  const y0 = 170; textAlign(LEFT, BASELINE);
  ctx.globalAlpha = A(1.1); fill(255, 255, 255, 150); textSize(15); text(`重來 ${r.fails} 次後登頂`, L + dx(1.1), y0);
  ctx.globalAlpha = A(1.3); fill(255); textSize(48); text({top: '上來了', weary: '上來了，但已經精疲力竭'}[ending], L + dx(1.3) - 3, y0 + 66);
  ctx.globalAlpha = A(1.6); textSize(22);
  const seg = (parts, y) => { let x = L + dx(1.6); parts.forEach(([t, big]) => { textSize(big ? 34 : 22); fill(big ? 255 : 'rgba(255,255,255,0.85)'); text(t, x, y); x += textWidth(t) + (big ? 6 : 0); }); };
  seg([[`一般人走上去只要 ${LEVEL.walkSec} 秒，今天花了 `, 0], [String(r.seconds), 1], ['秒。', 0]], y0 + 128);
  fill(255, 255, 255, 190); textSize(19); text(ending === 'weary' ? '跌了好幾次才爬上來；每一次都要從坡底重新開始。' : '每一段都得靠自己的力氣撐過去。', L + dx(1.6), y0 + 166);
  ctx.globalAlpha = A(2.0); fill(255, 255, 255, 140); textSize(15);
  text(`下滑 ${r.slides} 次　　卡進縫隙 ${r.stucks} 次　　差點撞牆 ${r.nearMiss} 次　　力氣耗盡 ${r.tired} 次`, L + dx(2.0), y0 + 222);
  if (QUOTE){
    ctx.globalAlpha = A(2.4); rr(L + dx(2.4), y0 + 262, 2, 46, 'rgba(255,255,255,0.5)');
    fill(255, 255, 255, 225); textSize(18); text(QUOTE, L + 18 + dx(2.4), y0 + 284);
    fill(255, 255, 255, 120); textSize(13); text(QUOTE_WHO, L + 18 + dx(2.4), y0 + 306);
  }
  ctx.globalAlpha = 1;
}

// ===== 6. 回饋（灰塵、撞擊圈、震動、聲音）=====
function vibrate(ms){ try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
// logic.js 呼叫 fx('事件') 時會進到這裡；一個事件對應一組回饋（特效＋音效＋手機震動）
window.onFx = (type, n) => {
  const hx = pl.x, hy = pl.y;
  if (type === 'rattle'){ dustBurst(hx, hy - 30, 10, 1.2); sfx.rattle(); vibrate(40); }
  if (type === 'stuckGrate'){ dustBurst(hx, hy - 30, 8, 0.8); rings.push({x: hx, y: hy - 34, t: 0}); hitStop = 0.1; sfx.thud(); sfx.creak(); vibrate([40, 30, 40]); }
  if (type === 'wiggle'){ dustBurst(hx, hy - 30, 3, 0.8); sfx.squeak(); vibrate(15); }
  if (type === 'unstuck'){ sfx.chime(); }
  if (type === 'slide'){ sfx.whoosh(); }
  if (type === 'wet'){ sfx.slosh(); }
  if (type === 'tired'){ sfx.creak(); vibrate(60); }
  if (type === 'edgeWarn'){ sfx.beep(); vibrate(20); }
  if (type === 'edge'){ shake = 1; hitStop = 0.1; sfx.thud(); sfx.fall(); vibrate(300); }
  if (type === 'home'){ sfx.chime(); }
};
let pushClock = 0;
function updateFx(dt){
  dust.forEach(d => { d.x += d.vx; d.y += d.vy; d.vx *= 0.94; d.vy *= 0.94; d.life -= dt*1.4; }); dust = dust.filter(d => d.life > 0);
  rings.forEach(r => r.t += dt); rings = rings.filter(r => r.t < 0.5);
  if (scene !== 'play'){ sfx.roll(0); return; }
  stats.pressed = stats.pressed || input.w;
  const hy = pl.y;
  // 下滑／在坡上煞車：輪子邊揚起灰塵
  if ((pl.sliding || (input.s && Math.abs(pl.vs) < 0.5 && pl.gradeNow > 0)) && Math.random() < 0.5) dustBurst(pl.x + (Math.random() < 0.5 ? -24 : 24), hy + 6, 1, 0.5);
  // 推的節奏：每推一下，輪圈「喀」一聲
  if (input.w && pl.stuck <= 0){ pushClock -= dt; if (pushClock <= 0){ sfx.push(); pushClock = 0.34/(0.5 + 0.5*fatigue()); } } else pushClock = 0;
  sfx.roll(Math.min(1, Math.abs(pl.vs)/CONFIG.maxSpeed));
}

// ===== 7. 操作：W 推、S 煞車、A/D 轉向（也支援方向鍵）=====
const $ = id => document.getElementById(id);
function resetToReady(){ buildLevel(true); scene = 'ready'; introT = 1.2; outroT = 0; arriveT = 0; doorK = 0; dust = []; rings = []; }
const KEYMAP = {KeyW: 'w', ArrowUp: 'w', KeyA: 'a', ArrowLeft: 'a', KeyS: 's', ArrowDown: 's', KeyD: 'd', ArrowRight: 'd'};
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = KEYMAP[e.code];
  if (k){
    e.preventDefault(); sfx.init();
    if (scene === 'ready'){ introT = 2.2; scene = 'play'; }
    if (!input[k]){ input[k] = true; if (k === 'w') tapW(); }      // 長按重複送出的 keydown 不算「連點」
  }
  if (e.code === 'KeyR' && scene !== 'outro') resetToReady();
});
window.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) input[k] = false; });
window.addEventListener('blur', () => { input.w = input.a = input.s = input.d = false; });
$('again').onclick = resetToReady;
// 玩完回主場景，把結局（top 到頂／weary 到頂但精疲力竭）帶回去
$('exit').onclick = () => LevelBridge.finish('ramp', ending);
$('giveup').onclick = () => LevelBridge.finish('ramp', 'giveup');

// ===== 8. 參數面板（開發用）=====
const box = $('params');
box.innerHTML = Object.keys(LABELS).map(k => { const [name, min, max, step] = LABELS[k];
  return `<div class="row"><label for="p-${k}">${name}</label><output id="o-${k}"></output><input type="range" id="p-${k}" min="${min}" max="${max}" step="${step}"></div>`; }).join('');
function syncParams(){ for (const k in LABELS){ $('p-'+k).value = CONFIG[k]; $('o-'+k).textContent = CONFIG[k]; } }
box.addEventListener('input', e => { const k = e.target.id.slice(2); CONFIG[k] = parseFloat(e.target.value); $('o-'+k).textContent = CONFIG[k]; });
$('reset').onclick = () => { Object.assign(CONFIG, DEFAULTS); syncParams(); };
syncParams();

// ===== 9. 音效：全部用 Web Audio 即時合成，不用載入音檔 =====
// 滾動聲＝白噪音經過濾波器，音量跟著速度；撞擊＝低頻衰減；摩擦＝鋸齒波
// 寫法是「立即執行的函式」(() => {...})()，把內部變數藏起來，只回傳要給外面用的方法
const sfx = (() => {
  let ac = null, noise = null, rollGain = null, on = true;
  function init(){
    if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    noise = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0.7;
    rollGain = ac.createGain(); rollGain.gain.value = 0; src.connect(f).connect(rollGain).connect(ac.destination); src.start();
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
    init, toggle(){ on = !on; if (rollGain) rollGain.gain.value = 0; return on; },
    roll(a){ if (rollGain && on) rollGain.gain.value += (a*0.07 - rollGain.gain.value)*0.1; },
    push(){ burst('bandpass', 420, 0.08, 0.2); },
    squeak(){ tone(1200, 700, 0.1, 0.1, 'triangle'); },
    thud(){ tone(110, 40, 0.35, 0.7); burst('lowpass', 300, 0.25, 0.5); },
    creak(){ tone(220, 180, 0.4, 0.08, 'sawtooth'); },
    chime(){ tone(660, 660, 0.18, 0.1); setTimeout(() => tone(880, 880, 0.25, 0.1), 120); },
    // 輪子壓過溝蓋：一串「噠噠噠」
    rattle(){ for (let i = 0; i < 5; i++) setTimeout(() => burst('bandpass', 900 + i*120, 0.05, 0.25), i*35); tone(160, 90, 0.2, 0.3); },
    whoosh(){ burst('lowpass', 900, 0.5, 0.12); },
    beep(){ tone(880, 880, 0.08, 0.07, 'triangle'); },
    slosh(){ if (!ac || !on) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(2000, t); f.frequency.exponentialRampToValueAtTime(350, t + 0.35);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + 0.6); },
    // 摔出邊緣：往下掉的音＋落地
    fall(){ tone(500, 70, 0.7, 0.18, 'sawtooth'); setTimeout(() => this.thud(), 600); },
  };
})();
$('sound').onclick = () => { sfx.init(); $('sound').textContent = sfx.toggle() ? '聲音：開' : '聲音：關'; };
