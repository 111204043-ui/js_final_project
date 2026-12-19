// Phase 1 測試關卡共用骨架：p5.js 畫布 + 關卡名稱 + 返回按鈕。
// Phase 2 以正式關卡的 level.js 取代各關卡的呼叫即可，主場景不受影響。
import { LevelBridge } from './level-bridge-module.js';

export function startTestLevel({ id, name, bg, note }) {
  document.title = `${name} — Lobby Street`;
  document.getElementById('level-name').textContent = name;
  document.getElementById('level-note').textContent = note;

  document.getElementById('btn-return').addEventListener('click', () => {
    LevelBridge.finish(id, 'returned');
  });
  document.getElementById('btn-complete').addEventListener('click', () => {
    LevelBridge.finish(id, 'completed');
  });

  const holder = document.getElementById('canvas-holder');
  const sketch = (p) => {
    p.setup = () => {
      p.createCanvas(holder.clientWidth, holder.clientHeight);
    };
    p.windowResized = () => p.resizeCanvas(holder.clientWidth, holder.clientHeight);
    p.draw = () => {
      p.background(bg);
      p.noStroke();
      p.fill(255, 255, 255, 60);
      for (let i = 0; i < 6; i++) {
        const x = (p.frameCount * (0.4 + i * 0.15) + i * 200) % (p.width + 200) - 100;
        p.circle(x, 80 + i * 60, 60 + i * 12);
      }
      p.fill(0, 0, 0, 70);
      p.rect(0, p.height * 0.8, p.width, p.height * 0.2);
      p.fill(255);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(Math.max(28, p.width / 18));
      p.text(name, p.width / 2, p.height / 2);
    };
  };
  return new window.p5(sketch, holder);
}
