// =====================================================================
// draw.js｜繪圖工具箱：地面、植栽、機車、斜坡上的設施、輪椅人物（俯視）
// ---------------------------------------------------------------------
// 這些函式只負責「畫」，不管遊戲規則；給它位置和狀態，它就畫出來。
// 設計語言（跟水窪關、主場景同一套微縮模型風）：
//   基本幾何＋圓角、不描邊；每個物件兩階明暗（亮面＋暗面）＋頂面一條亮邊＋
//   底下一塊柔和的接觸陰影，看起來像放在桌上的模型。這一關改成「從正上方往下看」。
//
// 用到的課堂語法：p5.js 繪圖（rect、ellipse、arc、push/pop、translate、rotate）、
//   函式與預設參數（function rr(x,y,w,h,col,r=0)）、物件（顏色表 C、HERO）、for 迴圈
// 小技巧：ctx = drawingContext 是 p5 底層的 Canvas，用來做 p5 沒有的漸層和陰影
// =====================================================================

let ctx;
const C = { ink:'#24323f', wall:'#f4f2ed', wallShade:'#e9e6df', teal:'#6a9f96', tealTop:'#8db9b1', tealDark:'#3e8c80',
  frame:'#4f5d6c', concrete:'#d9d6cf', concreteD:'#cbc8c0', concreteL:'#e6e3dc', curb:'#b65a52', curbTop:'#ee8076',
  ground:'#9fb4ad', groundD:'#92a8a1', soil:'#8c6e58', soilD:'#6f5545', yellow:'#e6c24a', red:'#e0574c', steel:'#8d98a4' };
function vgrad(x,y,w,h,c1,c2,r=0){ const g=ctx.createLinearGradient(0,y,0,y+h); g.addColorStop(0,c1); g.addColorStop(1,c2); ctx.fillStyle=g; noStroke(); ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill(); }
function soft(blur,col,dx=0,dy=0){ ctx.shadowBlur=blur; ctx.shadowColor=col; ctx.shadowOffsetX=dx; ctx.shadowOffsetY=dy; }
function noSoft(){ ctx.shadowBlur=0; ctx.shadowColor='transparent'; ctx.shadowOffsetX=0; ctx.shadowOffsetY=0; }
function rr(x,y,w,h,col,r=0){ fill(col); noStroke(); rect(x,y,w,h,r); }
function contact(x,y,w,a=0.22){ soft(10,`rgba(30,40,55,${a})`); fill(`rgba(30,40,55,${a})`); ellipse(x,y,w,w*0.12); noSoft(); }
// 俯視的柔和落地陰影：一塊模糊的圓角方塊
function blob(x,y,w,h,a=0.28,r=14){ ctx.save(); ctx.filter='blur(7px)'; fill(`rgba(25,35,48,${a})`); noStroke(); rect(x,y,w,h,r); ctx.restore(); }
function bar(x1,y1,x2,y2,wd,col){ stroke(col); strokeWeight(wd); strokeCap(ROUND); line(x1,y1,x2,y2); noStroke(); }

// ---------- 地面與植栽 ----------
// 斜坡兩側的地面：青灰色的磚面＋接縫
function groundTiles(y0,y1){
  fill(C.ground); noStroke(); rect(0,y0,W,y1-y0);
  stroke('rgba(40,60,60,0.12)'); strokeWeight(1.5);
  for (let y = Math.floor(y0/90)*90; y < y1; y += 90) line(0,y,W,y);
  for (let x = 0; x <= W; x += 90) line(x,y0,x,y1);
  noStroke();
}
function bush(x,y,r){
  blob(x-r,y-r+8,r*2,r*2,0.3,r);
  fill('#5f927f'); circle(x,y,r*2); fill('#74a791'); circle(x-r*0.18,y-r*0.2,r*1.5); fill('#8dbca6'); circle(x-r*0.3,y-r*0.38,r*0.7);
  fill('rgba(255,255,255,0.18)'); ellipse(x-r*0.35,y-r*0.45,r*0.5,r*0.3);
}
function tree(x,y,r){
  blob(x-r*0.8,y-r*0.5,r*1.9,r*1.9,0.32,r);
  fill('#4f8470'); circle(x,y,r*2); fill('#62997f'); circle(x-r*0.15,y-r*0.18,r*1.6); fill('#79b095'); circle(x-r*0.3,y-r*0.34,r*1.05); fill('#98c8b0'); circle(x-r*0.42,y-r*0.5,r*0.5);
}
function planter(x,y,w,h){
  blob(x,y+6,w,h,0.3,8); rr(x,y,w,h,'#c9c4ba',8); rr(x+6,y+6,w-12,h-12,'#6f9a82',6); rr(x,y,w,4,'#e6e1d6',3);
  for (let i = 0; i < 5; i++){ fill(['#8dbca6','#b8d6a0','#e8b4b4'][i%3]); circle(x+14+i*(w-28)/4,y+h/2+((i*7)%9)-4,8); }
}
// 停在斜坡旁的機車（俯視）；ang 是車頭方向
function scooterTop(x,y,ang,col){
  const d = lerpColor(color(col),color('#000'),0.14);
  push(); translate(x,y); rotate(ang);
  blob(-18,-48,36,98,0.3,16);
  rr(-8,-44,16,12,'#2a2f36',5);                         // 前輪
  rr(-8,26,16,14,'#2a2f36',5);                          // 後輪
  rr(-15,-30,30,64,col,13); rr(-15,-30,10,64,d,10);     // 車身（亮面＋暗面）
  rr(-11,-6,22,34,'#2d333b',9); rr(-11,-6,22,3,'#4a525c',2);   // 座墊
  rr(-22,-34,44,7,'#2d333b',3); rr(-9,-26,18,10,'#ffe9a8',4);  // 龍頭＋車燈
  rr(-12,-30,24,3,'rgba(255,255,255,0.5)',2);
  pop();
}

// ---------- 斜坡上的設施 ----------
// 提示磚：坡頂坡底的黃色圓點（盲人導引，也代表「這裡坡度要變了」）
function tactileRow(cx,y,w){
  fill(C.yellow); for (let r = 0; r < 3; r++) for (let x = -w/2 + 10 + (r%2)*6; x < w/2 - 8; x += 12) circle(cx + x, y + r*10, 4.5);
  fill('rgba(255,255,255,0.45)'); for (let r = 0; r < 3; r++) for (let x = -w/2 + 10 + (r%2)*6; x < w/2 - 8; x += 12) circle(cx + x - 1, y + r*10 - 1, 1.6);
}
// 往上的人字箭頭：坡越陡，畫得越密（在路面上畫了「往上」的箭頭）
function chevron(cx,y,wd=36,a=0.55){ stroke(255,255,255,255*a); strokeWeight(5); strokeCap(ROUND); noFill(); line(cx-wd/2,y+10,cx,y-6); line(cx,y-6,cx+wd/2,y+10); noStroke(); }
// 橫向坡度：路面往旁邊歪，用淡淡的箭頭和水痕暗示
function driftArrow(cx,y,dir){ stroke(120,150,170,150); strokeWeight(4); strokeCap(ROUND); noFill();
  line(cx-16*dir,y,cx+16*dir,y); line(cx+16*dir,y,cx+8*dir,y-7); line(cx+16*dir,y,cx+8*dir,y+7); noStroke(); }
// 排水溝蓋：縫隙跟前進方向平行（輪子最容易卡的那種）
function grate(cx,y,w,len){
  const x0 = cx - w/2 + 10, ww = w - 20;
  blob(x0,y+2,ww,len,0.25,4);
  rr(x0,y,ww,len,'#59626d',3); rr(x0,y,ww,3,'#8d98a4',2); rr(x0,y+len-3,ww,3,'#3e4650',2);
  for (let x = x0 + 8; x < x0 + ww - 8; x += 11) rr(x,y+6,5,len-12,'#1f252c',2);
  rr(x0,y,5,len,'#8d98a4',2); rr(x0+ww-5,y,5,len,'#8d98a4',2);
}
// 濕滑磁磚：藍灰色水漬＋青苔斑點＋反光
function wetPatch(x0,y,w,len){
  ctx.save(); ctx.filter = 'blur(2px)'; fill('rgba(104,146,172,0.55)'); rect(x0,y,w,len,len*0.35); ctx.restore();
  fill('rgba(150,190,212,0.55)'); rect(x0+8,y+6,w-16,len-12,len*0.3);
  randomSeed(Math.floor(y)); for (let i = 0; i < 10; i++){ fill('rgba(100,150,110,0.55)'); ellipse(x0+10+random(w-20),y+8+random(len-16),random(6,14),random(4,9)); }
  fill('rgba(255,255,255,0.5)'); rect(x0+w*0.18,y+len*0.22,w*0.3,4,2); rect(x0+w*0.5,y+len*0.62,w*0.26,3,2);
}
// 扶手：只做了第一段的那種（左邊）
function railPost(x,y){ blob(x-5,y-3,10,10,0.3,5); fill('#7d8996'); circle(x,y,9); fill('#b8c2cc'); circle(x-1,y-1,5); }

// ---------- 角色 ----------
// 主角：模型小人（無五官），從正上方看
const HERO = { jacket:'#46699c', jacketS:'#37557f', pants:'#3a4a60', pantsS:'#2e3b4d', skin:'#e7c3a3', skinS:'#d4ab8a', hair:'#2a2523',
  frame:'#3b4757', frameL:'#566373', tire:'#262b31', rim:'#aeb7c0', rimS:'#8a949e', shoe:'#e8e6e1' };
// s = {ang:車身轉角, wheelA:輪子轉過的距離, handY:手在輪圈上的位置, grip:煞車握緊, tremble:發抖量, alpha}
function wheelchairTop(x, y, s){
  const H0 = HERO;
  push(); translate(x + (s.tremble||0), y); rotate(s.ang||0);
  // 落地陰影
  blob(-30,-36,60,84,0.34,16);
  // 前面的小輪＋叉架
  [-13,13].forEach(cx => { bar(cx,-14,cx,-24,5,H0.frame); fill(H0.tire); ellipse(cx,-27,9,14); fill(H0.rimS); circle(cx,-27,4); });
  // 腿（往前伸）＋腳踏板＋鞋
  rr(-15,-38,30,8,H0.frameL,3);
  rr(-13,-34,11,34,H0.pants,5); rr(2,-34,11,34,H0.pants,5); rr(-5,-34,3,34,H0.pantsS,2); rr(10,-34,3,34,H0.pantsS,2);
  rr(-14,-42,12,11,H0.shoe,5); rr(2,-42,12,11,H0.shoe,5); rr(-14,-42,12,3,'#ffffff',2); rr(2,-42,12,3,'#ffffff',2);
  // 座椅骨架＋椅背＋推把
  rr(-16,-4,32,32,H0.frame,7); rr(-14,-4,28,28,H0.frameL,6);
  rr(-19,24,38,7,H0.frame,3); rr(-19,28,8,9,'#2a2f36',3); rr(11,28,8,9,'#2a2f36',3);
  // 後輪：胎＋輪圈＋會捲動的胎紋
  [-1,1].forEach(sd => {
    const wx = sd < 0 ? -26 : 18;
    rr(wx,-12,8,44,H0.tire,4);
    const ox = sd < 0 ? wx+8 : wx-3;
    rr(ox,-8,3,36,H0.rim,1); rr(ox,-8,1.5,36,H0.rimS,1);
    for (let i = 0; i < 4; i++){ const ty = -12 + (((i*11 + (s.wheelA||0)) % 44) + 44) % 44; rr(wx+1,ty,6,2,'#3a424b',1); }
  });
  // 身體（正面看是橢圓的肩膀）
  const lean = s.lean || 0;
  rr(-19,2-lean,38,26,H0.jacket,13); rr(4,2-lean,15,26,H0.jacketS,8); rr(-15,3-lean,30,3,'rgba(255,255,255,0.25)',2);
  // 手臂：肩膀到輪圈上的手
  const hy = s.handY != null ? s.handY : 10, g = s.grip || 0;
  [-1,1].forEach(sd => {
    const hx = sd*(23 + g*1.5);
    bar(sd*15,10-lean,hx,hy,9,H0.jacketS); bar(sd*15,10-lean,hx,hy,5,H0.jacket);
    fill(H0.skinS); circle(hx,hy,10); fill(H0.skin); circle(hx-sd*0.8,hy-1,8);
  });
  // 頭（從上面看是頭髮）
  fill(H0.hair); circle(0,12-lean,24); fill('#3d3531'); ellipse(-3,8-lean,15,11); fill(H0.skinS); ellipse(0,1-lean,12,5);
  pop();
}

// ===== 光線與特效 =====
function sunGrade(){ blendMode(SCREEN); fill(255,214,150,34); rect(0,0,W,H); blendMode(BLEND);
  const g = ctx.createLinearGradient(W,0,W*0.3,H*0.8); g.addColorStop(0,'rgba(255,240,210,0.26)'); g.addColorStop(1,'rgba(255,240,210,0)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); }
function vignette(){ const g=ctx.createRadialGradient(W*0.5,H*0.55,H*0.3,W*0.5,H*0.5,H*0.95); g.addColorStop(0,'rgba(20,28,38,0)'); g.addColorStop(1,'rgba(20,28,38,0.28)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); }
