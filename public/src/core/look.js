import * as THREE from 'three';
// ============================================================
// look.js：主場景的「畫面風格」層（周湧秝 Joli 加的，給組員參考）
// ------------------------------------------------------------
// 只改「怎麼畫」，不動場景的幾何、碰撞、玩法，也不改 scene.js 等原本的檔。
// game.js 只多一行 applyLook(...) 呼叫它；刪掉那行就回到原本的畫面。
// 網址加 #orig 也可以暫時關掉，方便前後對照。
// 做的事：
//   1. 天色與光線：冷灰的雨後天空＋低角度暖色斜陽＋柔和環境光（騎樓下不會太黑）
//   2. 調色：整體降低飽和，避免 3D 範例常見的高飽和配色
//   3. 去塑膠感：用 shader 依世界座標加上斑駁、牆腳髒污、雨痕，
//      大面積的牆、人行道、柏油路、草地、屋頂各有自己的紋理
// 課堂語法：物件（LOOK 設定）、箭頭函式、callback（traverse）、Map/Set、樣板字串（shader 程式碼）
// ============================================================
const LOOKS = {
  // 雨停的傍晚：冷灰天＋低角度暖光＋去塑膠感材質
  rainyDusk: { sky: 0xc9c6c0, skyTop: 0x8f9cab, skyLow: 0xe6cfb4, fogNear: 45, fogFar: 200,
       hemi: [0xc6d1dc, 0x8a847c, 1.15], sun: [0xffd2a0, 1.75], sunPos: [-55, 24, 28], ambient: [0xf2ece4, 0.35],
       sat: 0.5, lift: 0.12, tile: true, warm: 0.0, exposure: 1.0, fov: 38, dist: 1.35, height: 1.45, grit: true },
};
// 去塑膠感：在原本的 Lambert 材質上，用世界座標算雜訊，加上
//  1. 表面深淺斑駁（水泥、油漆不會是一整塊純色）
//  2. 牆面下緣變暗（雨水、灰塵堆在牆腳）
//  3. 牆面直向雨痕
// 不改幾何、不換材質種類，所以組員的物件和程式都不受影響。
const GRIT_VERT = `
varying vec3 vWPos; varying vec3 vWN;`;
const GRIT_VERT_MAIN = `
  vec4 gw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    gw = instanceMatrix * gw;
  #endif
  vWPos = (modelMatrix * gw).xyz;
  vWN = normalize(mat3(modelMatrix) * objectNormal);`;
const GRIT_FRAG = `
varying vec3 vWPos; varying vec3 vWN;
float gH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(gH(i), gH(i+vec3(1,0,0)), f.x), mix(gH(i+vec3(0,1,0)), gH(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(gH(i+vec3(0,0,1)), gH(i+vec3(1,0,1)), f.x), mix(gH(i+vec3(0,1,1)), gH(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
const GRIT_FRAG_MAIN = `
  {
    vec3 wp = vWPos; float vert = 1.0 - abs(normalize(vWN).y);
    float blot = gN(wp * 0.35) * 0.6 + gN(wp * 1.7) * 0.3 + gN(wp * 9.0) * 0.1;   // 大塊斑駁＋細顆粒
    float k = mix(0.9, 1.05, blot);
    float foot = mix(0.78, 1.0, smoothstep(0.0, 1.2, wp.y));                       // 牆腳髒
    k *= mix(1.0, foot, vert);
    float streak = gN(vec3((wp.x + wp.z) * 0.9, wp.y * 0.18, 0.0));                 // 直向雨痕
    k *= mix(1.0, mix(0.94, 1.0, smoothstep(0.4, 0.8, streak)), vert);
    #ifdef GRIT_TILE
      // 大面積的面依「朝向、高度、顏色」分成五種紋理
      vec3 n = normalize(vWN);
      float bright = dot(diffuseColor.rgb, vec3(0.333));
      bool green = diffuseColor.g > diffuseColor.r * 1.08 && diffuseColor.g > diffuseColor.b * 1.08;
      // 磚縫小工具：回傳 0＝縫、1＝磚面
      #define SEAM(t, aa) (smoothstep(0.0, aa.x + 0.03, fract(t.x)) * smoothstep(0.0, aa.x + 0.03, 1.0 - fract(t.x)) * smoothstep(0.0, aa.y + 0.03, fract(t.y)) * smoothstep(0.0, aa.y + 0.03, 1.0 - fract(t.y)))
      if (green) {
        // 草地：細碎草叢＋大片深淺
        float tuft = gN(wp * 6.0) * 0.5 + gN(wp * 18.0) * 0.5;
        float patchG = gN(wp * 0.25);
        diffuseColor.rgb *= mix(0.82, 1.08, tuft) * mix(0.9, 1.06, patchG);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.02, 0.85), smoothstep(0.55, 0.8, patchG) * 0.6);  // 枯黃的一塊
      } else if (n.y > 0.5 && bright < 0.32 && wp.y < 0.4) {
        // 柏油路：粗顆粒＋補丁＋細裂縫
        float grain = gN(wp * 22.0) * 0.6 + gN(wp * 60.0) * 0.4;
        diffuseColor.rgb *= mix(0.85, 1.12, grain);
        float patchA = smoothstep(0.62, 0.66, gN(wp * 0.18 + 7.0));
        diffuseColor.rgb *= mix(1.0, 0.86, patchA);                                       // 重新鋪過的深色補丁
        float crack = abs(gN(wp * 0.9 + 3.0) - 0.5);
        float crackMask = smoothstep(0.68, 0.74, gN(wp * 0.06 + 5.0));                     // 只有少數路段有裂縫
        diffuseColor.rgb *= mix(1.0, mix(0.78, 1.0, smoothstep(0.0, 0.006 + fwidth(crack), crack)), crackMask);  // 裂縫
      } else if (n.y > 0.5 && wp.y > 2.5) {
        // 屋頂：大塊水泥板＋水漬
        vec2 t = wp.xz / 2.0; vec2 aa = fwidth(t) * 1.2;
        float far = clamp(max(aa.x, aa.y) * 2.0, 0.0, 1.0);
        diffuseColor.rgb *= mix(mix(0.88, 1.0, SEAM(t, aa)), 1.0, far);
        diffuseColor.rgb *= mix(0.86, 1.04, gN(wp * 0.5 + 11.0));
      } else if (bright > 0.32) {
        // 外牆二丁掛磁磚、人行道方形地磚，每塊磚深淺略不同
        vec2 uv; vec2 sz;
        if (abs(n.y) < 0.5) { uv = vec2(abs(n.x) > abs(n.z) ? wp.z : wp.x, wp.y); sz = vec2(0.45, 0.15); }
        else { uv = wp.xz; sz = vec2(0.6, 0.6); }
        vec2 t = uv / sz; vec2 aa = fwidth(t) * 1.2;
        float far = clamp(max(aa.x, aa.y) * 2.0, 0.0, 1.0);          // 遠處磚縫淡掉，避免閃爍
        float tint = 1.0 + (gH(vec3(floor(t), 3.0)) - 0.5) * 0.06;
        diffuseColor.rgb *= mix(0.9, 1.0, mix(SEAM(t, aa), 1.0, far)) * tint;
      }
    #endif
    diffuseColor.rgb *= k;
  }`;
function addGrit(m, tile = false){
  if (m.userData.gritDone || !m.isMeshLambertMaterial) return; m.userData.gritDone = true;
  if (tile) m.defines = Object.assign({}, m.defines, { GRIT_TILE: 1 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + GRIT_VERT)
      .replace('#include <project_vertex>', '#include <project_vertex>' + GRIT_VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + GRIT_FRAG)
      .replace('#include <color_fragment>', '#include <color_fragment>' + GRIT_FRAG_MAIN);
  };
  m.customProgramCacheKey = () => tile ? 'grit-tile' : 'grit';
  m.needsUpdate = true;
}
// 天空：上冷灰、地平線透一點暖光
function skyTexture(top, low){
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#' + new THREE.Color(top).getHexString());
  gr.addColorStop(0.75, '#' + new THREE.Color(low).getHexString());
  gr.addColorStop(1, '#' + new THREE.Color(low).getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function applyLook({ scene, renderer, camera, sun, followCam }) {
  if (location.hash === '#orig') return;   // 對照用：網址加 #orig 看原本的樣子
  const key = 'rainyDusk';
  const L = LOOKS[key];
  scene.background = L.skyTop ? skyTexture(L.skyTop, L.skyLow) : new THREE.Color(L.sky);
  scene.fog = new THREE.Fog(L.sky, L.fogNear, L.fogFar);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = L.exposure;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.traverse(o => {
    if (o.isHemisphereLight){ o.color.setHex(L.hemi[0]); o.groundColor.setHex(L.hemi[1]); o.intensity = L.hemi[2]; }
  });
  // 補一層均勻環境光：騎樓下、背光面才不會黑成一片
  if (L.ambient) scene.add(new THREE.AmbientLight(L.ambient[0], L.ambient[1]));
  sun.color.setHex(L.sun[0]); sun.intensity = L.sun[1]; sun.position.set(...L.sunPos);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  camera.fov = L.fov; camera.updateProjectionMatrix();
  if (followCam){ followCam.distance *= L.dist; followCam.height *= L.height; }
  // 調色：降低飽和、提亮暗部、整體往暖或冷偏一點；材質改成平滑（不要 flatShading 的碎面）
  const seen = new Set(), hsl = {};
  const regrade = m => {
    if (!m || seen.has(m) || !m.color) return; seen.add(m);
    m.color.getHSL(hsl);
    const s = hsl.s * L.sat, l = L.lift + (1 - L.lift) * hsl.l;
    m.color.setHSL((hsl.h + L.warm + 1) % 1, s, Math.min(0.95, l));
    if (L.grit){ const j = (hsl.h * 97.13) % 1 - 0.5; m.color.offsetHSL(0, 0, j * 0.04); addGrit(m); }
    if ('flatShading' in m){ m.flatShading = false; m.needsUpdate = true; }
  };
  // 紋理：只給場景裡的大面積物件（牆、人行道、路、草地、屋頂），車子、人物不加
  const tileCache = new Map();
  const tileIt = o => {
    if (!L.tile || o.userData.tiled || Array.isArray(o.material)) return;
    const g = o.geometry; if (!g) return;
    let p = o.parent, inStreet = false; while (p){ if (p.name === 'street') inStreet = true; p = p.parent; }
    if (!g.boundingBox) g.computeBoundingBox();
    const sz = new THREE.Vector3(); g.boundingBox.getSize(sz); sz.multiply(o.scale);
    if (!inStreet || Math.max(sz.x, sz.y, sz.z) < 2.5) return;
    o.userData.tiled = true;
    const m = o.material;
    if (!tileCache.has(m)){ const c = m.clone(); c.userData = {}; seen.add(c); addGrit(c, true); tileCache.set(m, c); }
    o.material = tileCache.get(m);
  };
  const fix = () => scene.traverse(o => { if (o.isMesh){ [].concat(o.material).forEach(regrade); tileIt(o); } });
  fix(); setInterval(fix, 1000);  // 車子、路人是之後才生出來的
  document.body.dataset.look = key;
}
