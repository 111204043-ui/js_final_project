// 水窪關：畫面繪製（p5.js）

// ===== 6. 畫面 =====
function drawBackground(p){
  const d = dark;
  p.background(p.lerpColor(p.color(170,195,215), p.color(45,52,64), d));
  p.noStroke();
  for (let i = 0; i < 14; i++){                          // 遠景大樓（視差）
    const bx = ((i*130 - camX*0.4) % 1820 + 1820) % 1820 - 120;
    p.fill(p.lerpColor(p.color(120,135,150), p.color(30,36,46), d)); p.rect(bx, 90 + (i*37)%70, 110, GROUND);
  }
  for (let i = 0; i < 10; i++){                          // 近景店面
    const bx = ((i*200 - camX) % 2000 + 2000) % 2000 - 200;
    p.fill(p.lerpColor(p.color(150,140,130), p.color(55,52,50), d)); p.rect(bx, 150, 180, GROUND-150);
    p.fill(p.lerpColor(p.color(200,215,225), p.color(70,80,95), d)); p.rect(bx+20, 172, 60, 44); p.rect(bx+100, 172, 60, 44);
  }
  p.fill(p.lerpColor(p.color(150,152,155), p.color(70,72,76), d)); p.rect(0, GROUND, W, H-GROUND);   // 人行道
  p.fill(p.lerpColor(p.color(120,122,126), p.color(50,52,56), d)); p.rect(0, GROUND, W, 5);
  for (const pd of puddles){
    const sx = pd.x - camX; if (sx > W || sx + pd.w < 0) continue;
    p.fill(90,140,200,200); p.ellipse(sx + pd.w/2, GROUND+10, pd.w, 18);
    p.fill(180,210,240,120); p.ellipse(sx + pd.w/2 - pd.w*0.15, GROUND+7, pd.w*0.4, 5);
  }
  const hx = WORLD - 80 - camX;                           // 家
  if (hx < W + 200){ p.fill(220,120,70); p.rect(hx, 170, 150, GROUND-170); p.fill(90,60,50); p.triangle(hx-15,172,hx+75,110,hx+165,172); p.fill(60,40,30); p.rect(hx+20, 192, 40, 60); p.fill(255); p.textSize(18); p.textAlign(p.CENTER); p.text("家", hx+110, 215); }
}
function drawRain(p){
  const amt = {clear:0, light:40, warn:60, storm:200}[weather.phase];
  p.stroke(210,225,245, weather.phase === 'storm' ? 170 : 110); p.strokeWeight(weather.phase === 'storm' ? 1.6 : 1.1);
  for (let i = 0; i < amt; i++){ const d = drops[i]; p.line(d.x, d.y, d.x-3, d.y+d.l); d.y += d.v; d.x -= 1; if (d.y > H){ d.y = -20; d.x = p.random(W+40); } }
  p.noStroke();
}
function drawNPC(p, n){
  if (n.state === 'wait') return;
  const sx = n.x - camX; if (sx < -40 || sx > W + 40) return;
  p.push(); p.translate(sx, GROUND);
  if (n.state === 'slip') p.rotate(-1.3);
  p.stroke(30); p.strokeWeight(3);
  const k = Math.sin(p.millis()/120)*6;
  p.line(0,-30,-k,0); p.line(0,-30,k,0); p.line(0,-30,0,-60); p.line(0,-50,10,-40);
  p.noStroke(); p.fill(240,200,160); p.ellipse(0,-68,16);
  p.pop();
  if (n.state === 'up'){ p.fill(255); p.rect(sx-50, GROUND-115, 100, 26, 6); p.fill(20); p.textSize(13); p.textAlign(p.CENTER, p.CENTER); p.text('滑一下，沒事', sx, GROUND-102); }
}
function drawChair(p){
  const sx = pl.x - camX, a = action();
  const wob = scene === 'falling' ? Math.min(fallT*2.2, 1.7) : Math.sin(p.millis()/70) * pl.wobble/100 * 0.35;
  p.push(); p.translate(sx, GROUND); p.rotate(-wob);
  p.stroke(30); p.strokeWeight(3); p.noFill();
  p.ellipse(-6, -24, 48);                                 // 大輪
  for (let i = 0; i < 4; i++){ const t = pl.wheelA + i*Math.PI/4; p.line(-6 - Math.cos(t)*22, -24 - Math.sin(t)*22, -6 + Math.cos(t)*22, -24 + Math.sin(t)*22); }
  p.fill(30); p.ellipse(26, -6, 12);                      // 前小輪
  p.strokeWeight(4); p.line(-14,-40,22,-40); p.line(22,-40,26,-10); p.line(-14,-40,-18,-74);  // 骨架、椅背
  p.stroke(60,110,220); p.strokeWeight(9); p.line(-10,-46,16,-46); p.line(-10,-46,-12,-76);    // 身體
  p.line(16,-46,24,-26);                                  // 腿
  p.stroke(240,200,160); p.strokeWeight(5);
  if (a === 'umb'){ p.line(-10,-70,4,-96); }              // 手舉傘
  else if (a === 'push' || a === 'brake'){ p.line(-10,-70,-4,-40); }
  else p.line(-10,-70,4,-52);
  p.noStroke(); p.fill(240,200,160); p.ellipse(-10,-86,18);
  if (a === 'umb'){ p.stroke(40); p.strokeWeight(2); p.line(4,-96,4,-122); p.noStroke(); p.fill(220,70,70); p.arc(4,-118,80,46,Math.PI,0,p.CHORD); }
  p.pop();
  if (pl.wet > 30){ p.fill(120,180,255, (pl.wet-30)*2.5); for (let i = 0; i < 3; i++) p.ellipse(sx-14+i*10, GROUND-50+((p.millis()/8+i*20)%40), 4, 7); }
}
function bar(p, x, y, label, val, col){
  p.fill(0,150); p.rect(x, y, 200, 22, 4); p.fill(col); p.rect(x+2, y+2, 196*val/100, 18, 3);
  p.fill(255); p.textSize(13); p.textAlign(p.LEFT, p.CENTER); p.text(`${label} ${Math.round(val)}`, x+8, y+11);
}
function drawHUD(p){
  bar(p, 12, 12, '淋濕程度', pl.wet, p.color(80,160,255));
  if (pl.wobble > 0) bar(p, 12, 40, '晃動', pl.wobble, p.color(255,122,26));
  p.fill(0,150); p.rect(W-212, 12, 200, 22, 4);
  p.fill(255); p.rect(W-210, 14, 196*Math.min(1, pl.x/(WORLD-120)), 18, 3);
  p.fill(pl.x/(WORLD-120) > 0.5 ? 20 : 255); p.textAlign(p.CENTER, p.CENTER); p.textSize(13); p.text('離家', W-112, 23);
  p.fill(weather.phase === 'storm' || weather.phase === 'warn' ? p.color(255,122,26) : 255); p.textSize(15);
  p.text(PHASE_NAME[weather.phase], W-112, 50);
  if (msg.t > 0){ p.fill(255); p.textSize(22); p.text(msg.text, W/2, 90); }
}
function card(p, title, lines, tint){
  p.fill(0,180); p.rect(0, 0, W, H);
  p.fill(tint); p.rect(90, 30, W-180, H-60, 12);
  p.fill(255); p.textAlign(p.CENTER, p.CENTER);
  p.textSize(28); p.text(title, W/2, 66);
  p.textSize(14); lines.forEach((t, i) => p.text(t, W/2, 106 + i*22));
}
const minutes = () => (timeUsed / ((WORLD-200)/WALK_PX_PER_SEC) * 3).toFixed(1);
function endLines(){
  const tail = ['', '受訪者說：' + QUOTE, '', '點畫面或按 R 再玩一次'];
  if (ending === 'fall') return ['翻車了', ['輪椅在水窪裡翻覆，可能骨折、頭部撞擊，', '而且沒辦法自己爬回輪椅上，只能等人幫忙。', '剛剛那位路人滑了一跤，站起來就走了。', ...tail], [150,60,40]];
  if (ending === 'soaked') return ['全身濕透', ['雙手要推輪椅，就沒有手撐傘。', `淋了 ${minutes()} 分鐘的雨，還沒到家就濕透了。`, ...tail], [40,80,150]];
  return ['到家了', [`走路只要 3 分鐘，你花了 ${minutes()} 分鐘。`, `淋濕程度 ${Math.round(pl.wet)}／100`, ...tail], [40,110,80]];
}
