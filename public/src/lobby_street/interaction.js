import * as THREE from 'three';

// 關卡入口的視覺標示與靠近偵測。
// 每個入口：地面光圈 + 漂浮的菱形 + 名稱告示。完成的關卡光圈變綠。

const RING_COLOR_DONE = 0x4cc96a;

function makeLabel(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(20,30,40,0.82)';
  const r = 18;
  ctx.beginPath();
  ctx.moveTo(r, 4);
  ctx.arcTo(380, 4, 380, 92, r);
  ctx.arcTo(380, 92, 4, 92, r);
  ctx.arcTo(4, 92, 4, 4, r);
  ctx.arcTo(4, 4, 380, 4, r);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(3.6, 0.9, 1);
  return sprite;
}

export class Entrance {
  /** @param def { id, name, color, x, z, y, radius } */
  constructor(def, scene) {
    this.id = def.id;
    this.name = def.name;
    this.color = def.color;
    this.x = def.x;
    this.z = def.z;
    this.y = def.y;
    this.radius = def.radius;
    this.markerH = def.markerH ?? 2.6; // 漂浮標示的高度（騎樓下要放低）
    this.done = false;

    this.group = new THREE.Group();
    this.group.position.set(def.x, def.y, def.z);

    this.ringMat = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(def.radius * 0.55, def.radius * 0.7, 10), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.05;
    this.group.add(this.ring);

    this.gemMat = new THREE.MeshLambertMaterial({ color: def.color, flatShading: true, emissive: def.color, emissiveIntensity: 0.35 });
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), this.gemMat);
    this.gem.position.y = this.markerH;
    this.group.add(this.gem);

    this.label = makeLabel(def.name, def.color);
    this.label.position.y = this.markerH + 0.75;
    this.group.add(this.label);

    scene.add(this.group);
  }

  setDone(done) {
    this.done = done;
    const c = done ? RING_COLOR_DONE : this.color;
    this.ringMat.color.setHex(c);
    this.gemMat.color.setHex(c);
    this.gemMat.emissive.setHex(c);
  }

  update(time, near) {
    this.gem.rotation.y = time * 1.6;
    this.gem.position.y = this.markerH + Math.sin(time * 2.2) * 0.12;
    this.ringMat.opacity = near ? 1 : 0.55 + Math.sin(time * 3) * 0.15;
    const s = near ? 1.08 : 1;
    this.ring.scale.set(s, s, s);
  }

  /** 玩家（x, y, z）是否在互動範圍內。高度差用來避免站在平台下方也能觸發。 */
  isNear(px, py, pz) {
    return Math.hypot(px - this.x, pz - this.z) <= this.radius && Math.abs(py - this.y) < 0.25;
  }

  distanceTo(px, pz) {
    return Math.hypot(px - this.x, pz - this.z);
  }
}
