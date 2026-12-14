// 水窪關：p5 主程式、操作、參數面板

// ===== 7. p5 主程式 =====
new p5(p => {
  p.setup = () => {
    p.createCanvas(W, H).parent('game');
    p.textFont('Noto Sans TC, system-ui, sans-serif');
    drops = Array.from({length: 200}, () => ({x: p.random(W+40), y: p.random(H), v: p.random(10,15), l: p.random(10,18)}));
    buildLevel(p); camX = 0;
  };
  p.draw = () => {
    const dt = Math.min(p.deltaTime/1000, 0.05);
    if (scene === 'play') update(p, dt);
    if (scene === 'falling'){ fallT += dt; if (fallT > 1) scene = 'end'; }
    camX = Math.max(0, Math.min(pl.x - SCREEN_X, WORLD - W));
    drawBackground(p);
    npcs.forEach(n => drawNPC(p, n));
    drawChair(p); drawRain(p);
    if (flash > 0){ p.fill(255, 255*flash*0.7); p.rect(0, 0, W, H); }
    if (scene !== 'title') drawHUD(p);
    if (scene === 'title') card(p, '水窪關', ['午後雷陣雨，你沒帶雨衣，要在淋濕前回到家。', '', '左手邊：按住「推」前進、「煞車」減速或後退', '右手邊：按住「撐傘」擋雨', '但你只有兩隻手，一次只能做一件事。', '', '打雷就是暴雨預告，水窪推太快會翻車。', '', '點畫面或按空白鍵開始'], p.color(50,60,75));
    if (scene === 'end'){ const [t, l, c] = endLines(); card(p, t, l, p.color(...c)); }
    document.getElementById('b-exit').hidden = scene !== 'end';
  };
  window.startOrRestart = () => { if (scene === 'title') scene = 'play'; else if (scene === 'end'){ buildLevel(p); scene = 'play'; } };
  window.restartGame = () => { buildLevel(p); scene = 'play'; };
  document.getElementById('game').addEventListener('pointerdown', () => window.startOrRestart());
});

// ===== 8. 操作：按鈕＋鍵盤，一次只算一個 =====
function press(k){ if (scene !== 'play'){ window.startOrRestart(); } if (!held.includes(k)) held.push(k); refresh(); }
function release(k){ const i = held.indexOf(k); if (i >= 0) held.splice(i, 1); refresh(); }
function refresh(){ const a = action(); for (const [id, k] of [['b-push','push'],['b-brake','brake'],['b-umb','umb']]) document.getElementById(id).classList.toggle('on', a === k); }
for (const [id, k] of [['b-push','push'],['b-brake','brake'],['b-umb','umb']]){
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(k); });
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev => b.addEventListener(ev, () => release(k)));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
const keyMap = {ArrowRight:'push', KeyD:'push', ArrowLeft:'brake', KeyA:'brake', Space:'umb', ArrowUp:'umb', KeyW:'umb'};
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (keyMap[e.code]){ e.preventDefault(); if (!e.repeat) press(keyMap[e.code]); }
  if (e.code === 'KeyR') window.restartGame();
});
window.addEventListener('keyup', e => { if (keyMap[e.code]) release(keyMap[e.code]); });
window.addEventListener('blur', () => { held.length = 0; refresh(); });

// ===== 9. 參數面板 =====
const box = document.getElementById('params');
box.innerHTML = Object.keys(LABELS).map(k => { const [name,min,max,step] = LABELS[k];
  return `<div class="row"><label for="p-${k}">${name}</label><output id="o-${k}"></output><input type="range" id="p-${k}" min="${min}" max="${max}" step="${step}"></div>`; }).join('');
function syncParams(){ for (const k in LABELS){ document.getElementById('p-'+k).value = CONFIG[k]; document.getElementById('o-'+k).textContent = CONFIG[k]; } }
box.addEventListener('input', e => { const k = e.target.id.slice(2); CONFIG[k] = parseFloat(e.target.value); document.getElementById('o-'+k).textContent = CONFIG[k]; });
document.getElementById('reset').onclick = () => { Object.assign(CONFIG, DEFAULTS); syncParams(); };
document.getElementById('restart').onclick = () => window.restartGame();
// 玩完回主場景，把結局（home 到家／soaked 濕透／fall 翻車）帶回去
document.getElementById('b-exit').onclick = () => LevelBridge.finish('rain', ending);
syncParams();
