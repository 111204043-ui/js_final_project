// =====================================================================
// draw.js｜繪圖工具箱：建築、機車、計程車、水窪、輪椅人物、雨
// ---------------------------------------------------------------------
// 這些函式只負責「畫」，不管遊戲規則；給它位置和狀態，它就畫出來。
// 設計語言（沿用組員主場景的微縮模型風）：
//   基本幾何＋圓角、不描邊；每個物件兩階明暗（亮面＋暗面）＋頂面一條亮邊＋
//   底下一塊柔和的接觸陰影 contact()，看起來像放在桌上的模型。
//
// 用到的課堂語法：p5.js 繪圖（rect、ellipse、arc、push/pop、translate、rotate）、
//   函式與預設參數（function rr(x,y,w,h,col,r=0)）、物件（顏色表 C、HERO）、for 迴圈
// 小技巧：ctx = drawingContext 是 p5 底層的 Canvas，用來做 p5 沒有的漸層和陰影
// =====================================================================

let ctx;
const C={ ink:'#24323f', wall:'#f4f2ed', wallShade:'#e9e6df', tile:'#e4e0d8', teal:'#6a9f96', tealTop:'#8db9b1', tealDark:'#3e8c80',
  frame:'#4f5d6c', glassA:'#b9c6d3', glassB:'#93a4b6', pillar:'#f1efea', pillarBase:'#9fabb8', side:'#dedcd6', sideTop:'#ebe9e4',
  road:'#4a525d', roadTop:'#555e6a', red:'#e0574c', soil:'#8c6e58', soilD:'#6f5545' };
function vgrad(x,y,w,h,c1,c2,r=0){ const g=ctx.createLinearGradient(0,y,0,y+h); g.addColorStop(0,c1); g.addColorStop(1,c2); ctx.fillStyle=g; noStroke(); ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill(); }
function soft(blur,col,dx=0,dy=0){ ctx.shadowBlur=blur; ctx.shadowColor=col; ctx.shadowOffsetX=dx; ctx.shadowOffsetY=dy; }
function noSoft(){ ctx.shadowBlur=0; ctx.shadowColor='transparent'; ctx.shadowOffsetX=0; ctx.shadowOffsetY=0; }
function rr(x,y,w,h,col,r=0){ fill(col); noStroke(); rect(x,y,w,h,r); }
function contact(x,y,w,a=0.22){ soft(10,`rgba(30,40,55,${a})`); fill(`rgba(30,40,55,${a})`); ellipse(x,y,w,w*0.12); noSoft(); }
function sky(){ vgrad(0,0,W,ARC_TOP+40,'#8e9cab','#bcc6d0');
  // 扁平雲朵：亮面＋暗底
  const cloud=(x,y,s)=>{ fill('#c4ced8'); ellipse(x,y+8*s,180*s,46*s); fill('#e7ecf1'); ellipse(x-40*s,y,90*s,56*s); ellipse(x+10*s,y-14*s,110*s,74*s); ellipse(x+60*s,y,90*s,52*s); fill('#f3f6f9'); ellipse(x+4*s,y-22*s,60*s,30*s); };
  noStroke(); cloud(180,70,1); cloud(720,50,1.2); cloud(1150,90,0.9);
}
function farCity(){ // 遠景：低對比、偏藍，做出景深
  randomSeed(4); let x=-20;
  while(x<W){ const w=random(70,130),h=random(150,250); rr(x,ARC_TOP+20-h,w,h+20,'#aab5c1',3); rr(x,ARC_TOP+20-h,w,4,'#b7c1cc',2);
    for(let yy=ARC_TOP+36-h;yy<ARC_TOP;yy+=26) for(let xx=x+10;xx<x+w-14;xx+=22) rr(xx,yy,12,14,'#9ba7b4',2);
    x+=w+random(6,18); }
}
function building(x,w,i,s,step){
  const floors=[2,3,2,3,2][i%5], fh=92, top=ARC_TOP-floors*fh, g=GROUND-step;
  // 樓上外牆：磁磚＋上亮下暗
  vgrad(x,top,w,ARC_TOP-top+6,'#f7f5f1','#ece9e3');
  // 雨水流下的水痕（讓牆面不要太乾淨）
  for(let k=0;k<5;k++){ const sx=x+20+((i*53+k*67)%(w-40)); rr(sx,top+30+(k*37)%60,3,60+(k*29)%90,'rgba(90,100,110,0.07)',2); }
  rr(x+w-3,top,3,ARC_TOP-top,'rgba(0,0,0,0.05)');            // 建築之間的接縫
  // 女兒牆（頂面亮邊）
  rr(x-2,top-14,w+4,16,'#f9f8f5',3); rr(x-2,top-14,w+4,4,'#ffffff',2); rr(x-2,top,w+4,4,'rgba(0,0,0,0.06)');
  // 頂樓：水塔或鐵皮加蓋
  if(i%2===0) tank(x+w-70,top-14,i===0?'#2f6fe0':'#b9c1c9');
  if(i%5===3) tinRoof(x+30,top-14);
  // 窗戶
  for(let f=0;f<floors;f++){ const wy=top+20+f*fh;
    [[30,w/2-56],[w/2+26,w/2-56]].forEach(([dx,ww],k)=>{ windowUnit(x+dx,wy,ww,56,(i*3+f+k)%7===0); });
    if((i+f)%3===0) acUnit(x+(f%2?w-34:6),wy+44);
  }
  // 直立招牌
  if(i%5===1) vSign(x+8,top+40,s);
  // ---- 一樓騎樓 ----
  vgrad(x,ARC_TOP,w,g-ARC_TOP,'#cfd5db','#e2e5e8');                     // 騎樓深處（比較暗）
  shopFront(x+14,ARC_TOP+30,w-28,g-ARC_TOP-30,i);
  vgrad(x,ARC_TOP,w,34,'rgba(40,55,70,0.35)','rgba(40,55,70,0)');      // 天花板陰影
  // 橫招牌（燈箱）
  signBox(x+18,ARC_TOP-4,w-36,40,s);
  // 柱子
  pillar(x+w-24,ARC_TOP,g);
  // 騎樓地板（每家高度不同）：正面＋頂面亮邊
  rr(x,g,w,SW_TOP-g+2,'#e8e6e1'); rr(x,g,w,3,'#f6f5f2');
  if(step>0){ rr(x,g,2,SW_TOP-g,'rgba(0,0,0,0.12)'); }
}
function windowUnit(x,y,w,h,grille){
  soft(6,'rgba(30,40,55,0.18)',0,3); rr(x-4,y-4,w+8,h+8,C.frame,4); noSoft();
  vgrad(x,y,w,h,C.glassA,C.glassB,2);
  fill(255,255,255,70); quad(x+8,y+h,x+30,y,x+44,y,x+22,y+h);        // 玻璃反光
  rr(x+w/2-1.5,y,3,h,C.frame);
  if(grille){ stroke('#8d98a4'); strokeWeight(1.5); for(let k=1;k<8;k++) line(x+k*w/8,y-2,x+k*w/8,y+h+2); noStroke(); rr(x-6,y+h+2,w+12,4,'#8d98a4',2); }
  // 青綠雨遮：正面＋亮頂邊＋下方陰影
  soft(8,'rgba(30,60,60,0.25)',0,5); rr(x-10,y-18,w+20,12,C.teal,3); noSoft(); rr(x-10,y-18,w+20,4,C.tealTop,2);
}
function acUnit(x,y){ soft(6,'rgba(30,40,55,0.2)',0,3); rr(x,y,30,22,'#f7f7f5',4); noSoft(); rr(x,y,30,3,'#ffffff',2);
  fill('#c9cfd6'); circle(x+11,y+11,14); fill('#e9ecef'); circle(x+11,y+11,6); for(let k=0;k<3;k++) rr(x+21,y+5+k*5,6,2,'#c9cfd6',1);
  rr(x+26,y+22,2,14,'#c9cfd6',1); }
function tank(x,y,col){ const d=lerpColor(color(col),color('#000'),0.15);
  rr(x+6,y-24,3,24,'#2a3440'); rr(x+37,y-24,3,24,'#2a3440'); rr(x+4,y-26,38,3,'#2a3440');
  soft(6,'rgba(30,40,55,0.2)',0,3); rr(x,y-74,46,50,col,10); noSoft(); rr(x+30,y-74,16,50,d,8); fill(col); ellipse(x+23,y-72,46,16); rr(x+8,y-66,6,36,'rgba(255,255,255,0.35)',3); }
function tinRoof(x,y){ rr(x,y-58,120,58,'#7fb8a8',2); stroke('#6aa596'); strokeWeight(2); for(let k=6;k<120;k+=8) line(x+k,y-54,x+k,y); noStroke();
  rr(x+40,y-44,30,22,'#c9dbee',2); soft(6,'rgba(0,0,0,0.2)',0,3); rr(x-8,y-66,136,10,'#3e8c80',3); noSoft(); rr(x-8,y-66,136,3,'#5bb3a4',2); }
function vSign(x,y,s){ soft(6,'rgba(30,40,55,0.25)',2,3); rr(x,y,30,130,'#ffffff',4); noSoft(); rr(x,y,30,4,'#ffffff',2);
  rr(x+3,y+4,4,122,s.fg||s.bg,2); fill(s.fg||s.bg); textAlign(CENTER,CENTER); textStyle(BOLD); textSize(17); [...s.n.slice(0,4)].forEach((ch,k)=>text(ch,x+17,y+20+k*29)); }
function signBox(x,y,w,h,s){ soft(10,'rgba(30,40,55,0.28)',0,5); rr(x,y,w,h,s.bg,5); noSoft();
  rr(x,y,w,4,'rgba(255,255,255,0.45)',3); rr(x,y+h-5,w,5,'rgba(0,0,0,0.1)',3);
  if(s.stripe){ rr(x,y+h-9,w,4,'#f2994a'); rr(x+w-48,y+8,40,h-20,'#f2994a',3); fill('#fff'); textSize(13); textStyle(BOLD); textAlign(CENTER,CENTER); text('24H',x+w-28,y+h/2-3); }
  fill(s.fg||'#ffffff'); textStyle(BOLD); textSize(20); textAlign(CENTER,CENTER); text(s.n,x+(s.stripe?w/2-24:w/2),y+h/2-1); }
function shopFront(x,y,w,h,i){
  rr(x,y,w,h,'#f6f4ef');
  rr(x+10,y,w-20,14,'#aab4bf',2); for(let k=0;k<3;k++) rr(x+10,y+3+k*4,w-20,1,'#93a0ac');   // 捲起的鐵捲門
  const gx=x+16, gy=y+22, gw=w-32, gh=h-22;
  vgrad(gx,gy,gw,gh,'#fbf3df','#efe3c7',2);                         // 店內暖光
  // 店內貨架剪影
  const cols=['#e0a96d','#9cc3b5','#e8b4b4','#a9c0de'];
  rr(gx,gy,gw,gh,'rgba(255,255,255,0.18)',2);
  rr(gx+gw/2-1.5,gy,3,gh,C.frame); rr(gx,gy,3,gh,C.frame); rr(gx+gw-3,gy,3,gh,C.frame);
  fill(255,255,255,90); quad(gx+20,gy+gh,gx+56,gy,gx+70,gy,gx+34,gy+gh);
}
function pillar(x,y0,g){ soft(10,'rgba(30,40,55,0.2)',4,0); rr(x,y0,24,g-y0,C.pillar); noSoft();
  stroke('#e2dfd8'); strokeWeight(1); for(let y=y0+10;y<g-20;y+=10) line(x,y,x+24,y); noStroke();
  rr(x+18,y0,6,g-y0,'rgba(0,0,0,0.05)'); rr(x-2,g-22,28,22,C.pillarBase,2); rr(x-2,g-22,28,3,'#b9c3cd',2); }
// ---------- 地面 ----------
function scooter(x,g,col){ const d=lerpColor(color(col),color('#000'),0.12);
  contact(x,g,100);
  fill('#2a2f36'); circle(x-32,g-15,30); circle(x+34,g-15,30); fill('#d3d8dd'); circle(x-32,g-15,12); circle(x+34,g-15,12);
  soft(4,'rgba(0,0,0,0.15)',0,2); rr(x-52,g-44,82,22,col,11); noSoft(); rr(x-52,g-44,82,4,'rgba(255,255,255,0.6)',3); rr(x-48,g-28,74,6,d,3);
  rr(x-46,g-56,50,13,'#2d333b',7); rr(x-44,g-56,46,3,'#4a525c',2);
  fill(col); quad(x+22,g-42,x+36,g-42,x+48,g-86,x+34,g-86); rr(x+30,g-92,30,7,'#2d333b',3); rr(x+44,g-88,8,6,'#ffe9a8',2); }
function trafficCone(x,g){ contact(x,g,44); rr(x-20,g-6,40,6,'#d9622a',2); fill('#ff7a2f'); quad(x-13,g-6,x+13,g-6,x+5,g-52,x-5,g-52); fill('#fff'); quad(x-9,g-22,x+9,g-22,x+7,g-31,x-7,g-31); }
function puddle(x,y,w){ fill('rgba(110,160,205,0.85)'); ellipse(x,y,w,16); fill('rgba(170,205,235,0.9)'); ellipse(x-w*0.08,y-2,w*0.7,8); rr(x-w*0.3,y-3,w*0.22,2,'rgba(255,255,255,0.8)',1);
  noFill(); stroke(235,245,255,210); strokeWeight(1.3); [[-0.25,1],[0.1,-1],[0.3,2]].forEach(([a,b])=>ellipse(x+a*w,y+b,18,5)); noStroke(); }
function taxi(x,g){ contact(x+10,g,250,0.3);
  soft(6,'rgba(0,0,0,0.2)',0,3); rr(x-110,g-62,240,46,'#d9bf5a',16); noSoft(); rr(x-110,g-62,240,6,'#e6d07a',8);
  fill('#d9bf5a'); beginShape(); vertex(x-60,g-60); vertex(x-36,g-104); vertex(x+56,g-104); vertex(x+84,g-60); endShape(CLOSE);
  fill('#2b3542'); beginShape(); vertex(x-48,g-64); vertex(x-30,g-98); vertex(x+6,g-98); vertex(x+6,g-64); endShape(CLOSE);
  beginShape(); vertex(x+12,g-64); vertex(x+12,g-98); vertex(x+52,g-98); vertex(x+74,g-64); endShape(CLOSE);
  rr(x-10,g-118,34,14,'#ffffff',3); fill('#2b3542'); textSize(9); textStyle(BOLD); textAlign(CENTER,CENTER); text('TAXI',x+7,g-111);
  rr(x-110,g-34,240,6,'#c2a84a',3); rr(x+120,g-56,10,10,'#fff3c4',3); rr(x-110,g-54,8,10,'#e0574c',3);
  for(const dx of [-64,82]){ fill('#252a31'); circle(x+dx,g-14,40); fill('#cfd5db'); circle(x+dx,g-14,16); } }
// ---------- 角色 ----------

// ===== 主角：模型小人（無五官），輪椅跟機車、計程車同一套畫法 =====
const HERO = { jacket:'#46699c', jacketS:'#37557f', pants:'#3a4a60', pantsS:'#2e3b4d', skin:'#e7c3a3', skinS:'#d4ab8a', hair:'#2a2523',
  frame:'#3b4757', frameL:'#566373', tire:'#262b31', rim:'#aeb7c0', rimS:'#8a949e', shoe:'#e8e6e1', umb:'#c9543f', umbL:'#dc6a52', umbS:'#a8432f' };
function bar(x1,y1,x2,y2,wd,col){ stroke(col); strokeWeight(wd); strokeCap(ROUND); line(x1,y1,x2,y2); noStroke(); }
// s = {pose:'umb'|'push'|'brake'|'idle', wheelA:輪子轉角, handA:手在輪圈上的角度, wet:0~100}
function wheelchair(x, g, s){
  const H0 = HERO, wx = x-10, wy = g-36, R = 36;
  const wetK = (s.wet||0)/100*0.75;
  const jacket = lerpColor(color(H0.jacket), color('#1d2c44'), wetK), jacketS = lerpColor(color(H0.jacketS), color('#17233a'), wetK);
  const pants = lerpColor(color(H0.pants), color('#1c2433'), wetK);
  const hand = [wx + Math.cos(s.handA)*(R-3), wy + Math.sin(s.handA)*(R-3)];
  contact(x+4, g, 150, 0.30);
  // 收起來的傘：掛在推把上
  if (s.pose !== 'umb'){ bar(x-50,g-146,x-49,g-58,9,H0.umbS); bar(x-50,g-146,x-49,g-92,6,H0.umb); noFill(); stroke('#2a2f36'); strokeWeight(3); arc(x-44,g-148,12,12,PI,TWO_PI); noStroke(); bar(x-49,g-58,x-49,g-50,3,'#2a2f36'); }
  // 推把＋椅背
  bar(x-40,g-142,x-34,g-74,6,H0.frame); bar(x-40,g-142,x-54,g-142,6,H0.frame);
  rr(x-44,g-138,12,52,H0.frameL,4);
  // 骨架、踏板、前輪
  bar(x-36,g-74,x+30,g-74,6,H0.frame); bar(x+30,g-74,x+40,g-28,6,H0.frame); bar(x+40,g-28,x+42,g-14,4,H0.frame);
  rr(x+30,g-26,28,6,H0.frameL,3);
  fill(H0.tire); circle(x+44,g-9,18); fill(H0.rimS); circle(x+44,g-9,6);
  // 遠側的手（推輪椅時也在輪圈上）
  if (s.pose !== 'umb'){ bar(x-12,g-140,hand[0]+6,hand[1]-2,13,jacketS); fill(H0.skinS); circle(hand[0]+6,hand[1]-2,12); }
  // 腿
  rr(x-30,g-94,70,22,pants,10); rr(x-30,g-80,70,8,H0.pantsS,4);
  rr(x+24,g-88,18,60,pants,8); rr(x+34,g-88,8,60,H0.pantsS,4);
  rr(x+22,g-34,34,12,H0.shoe,6); rr(x+22,g-26,34,4,'#cfcbc3',2);
  // 身體（推的時候身體往前傾一點）
  const lean = s.pose === 'push' ? 4 : 0;
  rr(x-34+lean,g-152,44,66,jacket,14); rr(x-4+lean,g-152,14,66,jacketS,8);
  // 撐傘的手＋傘
  if (s.pose === 'umb'){
    rr(x-30,g-200,14,60,jacket,7); fill(H0.skin); circle(x-23,g-204,13);
    bar(x-23,g-206,x-23,g-290,3,'#2a2f36'); noFill(); stroke('#2a2f36'); strokeWeight(3); arc(x-29,g-198,12,12,0,PI); noStroke();
    fill(H0.umb); arc(x-23,g-282,184,96,PI,TWO_PI,CHORD);
    fill(H0.umbL); arc(x-23,g-282,184,96,PI,PI+1.1,PIE);
    fill(H0.umbS); arc(x-23,g-282,184,96,TWO_PI-0.7,TWO_PI,PIE);
    rr(x-115,g-285,184,4,H0.umbS,2); rr(x-25,g-336,4,10,'#2a2f36',2);
  }
  // 頭（無五官）
  rr(x-12+lean,g-166,12,14,H0.skinS,4);
  fill(H0.skin); circle(x-6+lean,g-178,38); fill(H0.skinS); arc(x-6+lean,g-178,38,38,-HALF_PI,HALF_PI,PIE); fill(H0.skin); arc(x-6+lean,g-178,30,38,-HALF_PI,HALF_PI,PIE);
  fill(H0.hair); arc(x-8+lean,g-182,42,40,PI,TWO_PI,CHORD); rr(x-29+lean,g-184,14,20,H0.hair,6);
  // 後輪：胎＋輪框兩階＋會轉的輻條
  fill(H0.tire); circle(wx,wy,R*2); fill(H0.rim); circle(wx,wy,R*2-12); fill(H0.rimS); arc(wx,wy,R*2-12,R*2-12,-QUARTER_PI,PI-QUARTER_PI,PIE);
  fill(H0.rim); circle(wx,wy,R*2-26);
  for (let k=0;k<3;k++){ push(); translate(wx,wy); rotate(k*PI/3 + s.wheelA); rr(-R+14,-1.5,(R-14)*2,3,H0.rimS,1); pop(); }
  noFill(); stroke(H0.frameL); strokeWeight(3); circle(wx,wy,R*2-4); noStroke();
  fill(H0.frame); circle(wx,wy,12); fill(H0.rim); circle(wx,wy,4);
  rr(x-36,g-100,52,6,H0.frame,3);
  // 近側的手：撐傘時扶在輪圈，推的時候沿著輪圈移動
  const sh = [x-15+lean, g-138];
  bar(sh[0],sh[1],hand[0],hand[1],14,jacketS); fill(H0.skin); circle(hand[0],hand[1],13);
}

// ===== 天氣與特效 =====
function makeDrops(n){ return Array.from({length:n}, () => ({x: random(-60, W+60), y: random(H), v: random(16, 24), l: random(18, 30), near: random() < 0.1})); }
function drawRain(drops, amount, dt, wind = 1){
  const n = Math.floor(drops.length * amount); strokeCap(ROUND);
  for (let i = 0; i < n; i++){ const d = drops[i];
    d.y += d.v * dt * 60 * (d.near ? 1.5 : 1) * (0.8 + wind*0.3); d.x -= d.v * dt * 12 * wind;
    if (d.y > H){ d.y = -40; d.x = random(-60, W + 260); }
    const sx = 5*wind;
    if (d.near){ stroke(240,244,248,80); strokeWeight(2.6); line(d.x, d.y, d.x - sx*2.4, d.y + d.l*2.8); }
    else { stroke(235,240,246,130); strokeWeight(1.4); line(d.x, d.y, d.x - sx, d.y + d.l*(0.9 + wind*0.2)); }
  }
  noStroke();
}
function rainyGrade(dark){ blendMode(MULTIPLY); fill(lerpColor(color('#d8dee5'), color('#8f99a6'), dark)); rect(0,0,W,H); blendMode(BLEND); }
function vignette(){ const g=ctx.createRadialGradient(W*0.4,H*0.55,H*0.3,W*0.5,H*0.5,H*0.95); g.addColorStop(0,'rgba(20,28,38,0)'); g.addColorStop(1,'rgba(20,28,38,0.28)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); }

