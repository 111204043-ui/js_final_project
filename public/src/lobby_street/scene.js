import * as THREE from 'three';

// Lobby Street 街道場景（Low-poly，全部使用基本幾何體）。
//
// 座標：x 向東、z 向南、y 向上，單位約為公尺。
// 佈局（T 字路口）：
//   主幹道  東西向  z ∈ [-6, 6]
//   支道    向北    x ∈ [-6, 6]，z ∈ [-40, -6]
//   人行道  寬 6（高出路面 0.15），主幹道南北兩側與支道兩側
//   西北街區：住宅、公廁    東北街區：公共建築（區公所）
//   南側街區：騎樓商店與公寓
//   公車站：北側人行道西段
//
// buildStreet() 回傳 world：
//   colliders  會擋住玩家的 AABB（minX,maxX,minZ,maxZ,height,tag）
//   cameraBlockers  只擋攝影機的方塊（騎樓上層）
//   surfaces   可行走地面的高度（minX,maxX,minZ,maxZ,y,tag），後面階段用於高低差
//   bounds     場景邊界
//   anchors    後續階段（入口、障礙、NPC）使用的定位點

export const SIDEWALK_H = 0.15;

const PALETTE = {
  grass: 0x8fbf6a,
  road: 0x4a4e57,
  sidewalk: 0xc9c4b8,
  curb: 0xe0dccf,
  marking: 0xf2f2f2,
  yellow: 0xf1c232,
  glass: 0x7fb7d6,
  wall: [0xf2d7b6, 0xe9b8a0, 0xc9dfc3, 0xf4e6a8, 0xb9cbe8],
  roofRed: 0xb5533c,
  roofGray: 0x6b7280,
  white: 0xf5f5f0,
  dark: 0x2b2f36,
  wood: 0x8a6a45,
  leaf: 0x4f9d4f,
  trunk: 0x6b4b2e,
  metal: 0x9aa3ab,
  blue: 0x3b7ddd,
};

export function buildStreet(scene) {
  const world = {
    group: new THREE.Group(),
    colliders: [],
    cameraBlockers: [], // 不擋玩家、但擋攝影機的方塊（騎樓上層）：minX,maxX,minZ,maxZ,minY,maxY
    surfaces: [],
    bounds: { minX: -38, maxX: 38, minZ: -38, maxZ: 11.8 },
    anchors: {},
  };
  world.group.name = 'street';
  scene.add(world.group);

  const matCache = new Map();
  const mat = (color) => {
    if (!matCache.has(color)) {
      matCache.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
    }
    return matCache.get(color);
  };

  // ---------- 基本工具 ----------
  // 以「範圍 + 底部高度」建立方塊。x0..x1、z0..z1 為水平範圍，y0 為底部，h 為高度。
  function block(x0, x1, z0, z1, y0, h, color, opts = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), mat(color));
    mesh.position.set((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = true;
    (opts.parent || world.group).add(mesh);
    if (opts.collide) {
      world.colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, height: y0 + h, tag: opts.collide });
    }
    return mesh;
  }

  function surface(x0, x1, z0, z1, y, tag) {
    world.surfaces.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, y, tag });
  }

  // 沿著建築立面排窗戶。dir = +1 表示立面朝 +z，-1 朝 -z。
  function windows(x0, x1, zFace, dir, y0, rows, rowH, color = PALETTE.glass, w = 1.1, h = 1.2, gap = 2.2) {
    const count = Math.max(1, Math.floor((x1 - x0) / gap));
    const step = (x1 - x0) / count;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < count; i++) {
        const cx = x0 + step * (i + 0.5);
        block(cx - w / 2, cx + w / 2, zFace + (dir > 0 ? 0 : -0.1), zFace + (dir > 0 ? 0.1 : 0),
          y0 + r * rowH + (rowH - h) / 2, h, color, { cast: false });
      }
    }
  }

  function pyramidRoof(x0, x1, z0, z1, y, h, color) {
    const geo = new THREE.ConeGeometry(1, h, 4);
    geo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(geo, mat(color));
    roof.scale.set((x1 - x0 + 1) / Math.SQRT2, 1, (z1 - z0 + 1) / Math.SQRT2);
    roof.position.set((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);
    roof.castShadow = true;
    world.group.add(roof);
  }

  function tree(x, z) {
    block(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0, 1.6, PALETTE.trunk, { collide: 'tree' });
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), mat(PALETTE.leaf));
    leaf.position.set(x, 2.7, z);
    leaf.castShadow = true;
    world.group.add(leaf);
  }

  function lamp(x, z) {
    block(x - 0.1, x + 0.1, z - 0.1, z + 0.1, 0, 4.2, PALETTE.metal, { collide: 'lamp' });
    block(x - 0.5, x + 0.5, z - 0.25, z + 0.25, 4.2, 0.2, PALETTE.yellow, { cast: false });
  }

  // ---------- 地面、馬路、人行道 ----------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(480, 480), mat(PALETTE.grass));
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -0.2, -10);
  base.receiveShadow = true;
  world.group.add(base);

  // 馬路（頂面 y = 0）
  const roads = [
    [-110, 110, -6, 6, 'road-main'],
    [-6, 6, -40, -6, 'road-side'],
  ];
  for (const [x0, x1, z0, z1, tag] of roads) {
    block(x0, x1, z0, z1, -0.15, 0.15, PALETTE.road, { cast: false });
    surface(x0, x1, z0, z1, 0, tag);
  }

  // ---------- 矩形工具、斜坡 ----------
  function subtractRect(rect, hole) {
    const ix0 = Math.max(rect.x0, hole.x0);
    const ix1 = Math.min(rect.x1, hole.x1);
    const iz0 = Math.max(rect.z0, hole.z0);
    const iz1 = Math.min(rect.z1, hole.z1);
    if (ix0 >= ix1 || iz0 >= iz1) return [rect];
    const out = [];
    if (rect.z0 < iz0) out.push({ x0: rect.x0, x1: rect.x1, z0: rect.z0, z1: iz0 });
    if (iz1 < rect.z1) out.push({ x0: rect.x0, x1: rect.x1, z0: iz1, z1: rect.z1 });
    if (rect.x0 < ix0) out.push({ x0: rect.x0, x1: ix0, z0: iz0, z1: iz1 });
    if (ix1 < rect.x1) out.push({ x0: ix1, x1: rect.x1, z0: iz0, z1: iz1 });
    return out;
  }

  // 斜坡：axis 方向上，高度由 yMin（座標較小端）線性變化到 yMax（較大端）。
  // 同時建立斜面網格與行走高度資料。
  function ramp(r, color, tag) {
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const geo = new THREE.BoxGeometry(w, 1, d);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) {
        const t = r.axis === 'x' ? (pos.getX(i) + w / 2) / w : (pos.getZ(i) + d / 2) / d;
        pos.setY(i, r.yMin + (r.yMax - r.yMin) * t);
      } else {
        pos.setY(i, -0.15);
      }
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat(color));
    mesh.position.set((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    world.group.add(mesh);
    const len = r.axis === 'x' ? w : d;
    world.surfaces.push({
      minX: r.x0, maxX: r.x1, minZ: r.z0, maxZ: r.z1,
      ramp: true, axis: r.axis, yMin: r.yMin, yMax: r.yMax, tag,
      grade: Math.abs(r.yMax - r.yMin) / len,
    });
  }

  // 平板（人行道、街區腹地）：頂面 y，底部固定在 -0.15
  function slab(rect, y, color, tag) {
    block(rect.x0, rect.x1, rect.z0, rect.z1, -0.15, y + 0.15, color, { cast: false });
    surface(rect.x0, rect.x1, rect.z0, rect.z1, y, tag);
  }

  // 路緣斜坡缺口（坡度 0.15 / 1.8 ≈ 1:12）。北側 yMin 在人行道端、南側反之。
  const CUT = 1.8;
  const CURB_RAMP_COLOR = 0xe6d9a0;
  const curbRamps = [];
  for (const cx of [-17, 9, 24]) {              // 主幹道三處過街點
    curbRamps.push({ x0: cx, x1: cx + 3, z0: -6 - CUT, z1: -6, axis: 'z', yMin: SIDEWALK_H, yMax: 0, tag: `cut-n-${cx}` });
    curbRamps.push({ x0: cx, x1: cx + 3, z0: 6, z1: 6 + CUT, axis: 'z', yMin: 0, yMax: SIDEWALK_H, tag: `cut-s-${cx}` });
  }
  for (const [z0, z1] of [[-10.5, -8], [-24, -21]]) { // 支道兩處過街點
    curbRamps.push({ x0: -6 - CUT, x1: -6, z0, z1, axis: 'x', yMin: SIDEWALK_H, yMax: 0, tag: `cut-w-${z0}` });
    curbRamps.push({ x0: 6, x1: 6 + CUT, z0, z1, axis: 'x', yMin: 0, yMax: SIDEWALK_H, tag: `cut-e-${z0}` });
  }

  world.crosswalks = [-17, 9, 24].map((cx) => ({ x0: cx, x1: cx + 3 })); // 主幹道斑馬線（車輛禮讓用）

  // 人行道（頂面 y = SIDEWALK_H），在缺口處挖空後放斜坡。
  const sidewalks = [
    [-40, -6, -12, -6, 'sw-main-nw'],
    [6, 40, -12, -6, 'sw-main-ne'],
    [-12, -6, -40, -12, 'sw-side-w'],
    [6, 12, -40, -12, 'sw-side-e'],
    [-40, 40, 6, 12, 'sw-main-s'],
  ];
  for (const [x0, x1, z0, z1, tag] of sidewalks) {
    let pieces = [{ x0, x1, z0, z1 }];
    for (const r of curbRamps) pieces = pieces.flatMap((pc) => subtractRect(pc, r));
    pieces.forEach((pc) => slab(pc, SIDEWALK_H, PALETTE.sidewalk, tag));
  }
  for (const r of curbRamps) ramp(r, CURB_RAMP_COLOR, r.tag);

  // 街區腹地（與人行道同高，方便從人行道直接走進住宅區與區公所前廣場）
  slab({ x0: -40, x1: -12, z0: -40, z1: -12 }, SIDEWALK_H, PALETTE.grass, 'lot-nw');
  slab({ x0: 12, x1: 40, z0: -40, z1: -12 }, SIDEWALK_H, PALETTE.grass, 'lot-ne');

  // 緣石線（人行道邊緣的淺色細條）
  const curbs = [[-40, -6, -6.15, -6], [6, 40, -6.15, -6], [-40, 40, 6, 6.15]];
  for (const [x0, x1, z0, z1] of curbs) {
    let pieces = [{ x0, x1, z0, z1 }];
    for (const r of curbRamps) pieces = pieces.flatMap((pc) => subtractRect(pc, { ...r, z0: r.z0 - 0.3, z1: r.z1 + 0.3 }));
    pieces.forEach((pc) => block(pc.x0, pc.x1, pc.z0, pc.z1, SIDEWALK_H, 0.02, PALETTE.curb, { cast: false }));
  }

  // 路面標線
  for (let x = -108; x < -8; x += 4) block(x, x + 2, -0.1, 0.1, 0, 0.02, PALETTE.yellow, { cast: false });
  for (let x = 8; x < 108; x += 4) block(x, x + 2, -0.1, 0.1, 0, 0.02, PALETTE.yellow, { cast: false });
  for (let z = -38; z < -12; z += 4) block(-0.1, 0.1, z, z + 2, 0, 0.02, PALETTE.yellow, { cast: false });
  // 斑馬線：橫越主幹道三處、支道兩處（與路緣缺口位置一致）
  for (const cx of [-17, 9, 24]) {
    for (let z = -5.2; z < 5.5; z += 1.2) block(cx, cx + 3, z, z + 0.6, 0, 0.035, PALETTE.marking, { cast: false });
  }
  for (const [z0, z1] of [[-10.5, -8], [-24, -21]]) {
    for (let x = -5.2; x < 5.5; x += 1.2) block(x, x + 0.6, z0, z1, 0, 0.035, PALETTE.marking, { cast: false });
  }

  // ---------- 西北街區：住宅與公廁 ----------
  const FENCE_GAPS = [[-36, -33], [-18.2, -16]]; // 前院圍籬缺口
  const houses = [
    { x0: -38, x1: -27, z0: -27, z1: -15, color: PALETTE.wall[0], roof: PALETTE.roofRed },
    { x0: -25, x1: -15, z0: -24, z1: -15, color: PALETTE.wall[2], roof: PALETTE.roofGray },
  ];
  houses.forEach((hs, i) => {
    block(hs.x0, hs.x1, hs.z0, hs.z1, 0, 5, hs.color, { collide: 'house' });
    pyramidRoof(hs.x0, hs.x1, hs.z0, hs.z1, 5, 2.6, hs.roof);
    world.cameraBlockers.push({ minX: hs.x0 - 0.5, maxX: hs.x1 + 0.5, minZ: hs.z0 - 0.5, maxZ: hs.z1 + 0.5, minY: 5, maxY: 7.6 }); // 屋頂體積：攝影機不可進入
    windows(hs.x0 + 1, hs.x1 - 1, hs.z1, 1, 0.9, 2, 2.2, PALETTE.glass, 1.0, 1.1, 3);
    const dx = hs.x1 - 1.2; // 門靠右側，避開置中的窗戶
    block(dx - 0.5, dx + 0.5, hs.z1, hs.z1 + 0.16, SIDEWALK_H, 2.0, PALETTE.wood, { cast: false }); // 門
    block(dx - 1.2, dx + 1.2, hs.z1, hs.z1 + 1.2, 0, SIDEWALK_H + 0.05, PALETTE.curb, { cast: false }); // 門階（高於前院 5 公分）
    // 前院圍籬（在 FENCE_GAPS 處留缺口，形成沿著住宅前方的前院通道）
    let runs = [[hs.x0, hs.x1]];
    for (const [g0, g1] of FENCE_GAPS) {
      runs = runs.flatMap(([a, b]) => (g1 <= a || g0 >= b ? [[a, b]] : [[a, Math.max(a, g0)], [Math.min(b, g1), b]].filter(([u, v]) => v - u > 0.05)));
    }
    for (const [a, b] of runs) block(a, b, -12.6, -12.45, 0, 0.9, PALETTE.white, { collide: 'fence' });
    void i;
  });

  // 公廁（restroom 入口用）
  block(-20, -13, -38, -30, 0, 3.4, PALETTE.wall[4], { collide: 'restroom-building' });
  block(-20.2, -12.8, -38.2, -29.8, 3.4, 0.4, PALETTE.roofGray, { cast: true });
  block(-17.4, -15.6, -30, -29.88, SIDEWALK_H, 2.2, PALETTE.blue, { cast: false }); // 門（朝外突出牆面）
  block(-19, -14, -30, -29.86, 2.6, 0.5, PALETTE.white, { cast: false });           // 招牌
  world.anchors.restroom = { x: -16.5, z: -28.5 };
  // 腹地東側綠籬（與支道人行道之間）。留一個入口 z∈[-29,-27]，入口前被變電箱擋住。
  block(-12.5, -12, -38, -29, SIDEWALK_H, 0.9, PALETTE.leaf, { collide: 'hedge' });
  block(-12.5, -12, -27, -12.6, SIDEWALK_H, 0.9, PALETTE.leaf, { collide: 'hedge' });

  // ---------- 東北街區：公共建築（區公所） ----------
  const pb = { x0: 14, x1: 36, z0: -34, z1: -16 };
  block(pb.x0, pb.x1, pb.z0, pb.z1, 0, 8, PALETTE.wall[3], { collide: 'public-building' });
  block(pb.x0 - 0.4, pb.x1 + 0.4, pb.z0 - 0.4, pb.z1 + 0.4, 8, 0.6, PALETTE.roofGray);
  windows(pb.x0 + 1.5, pb.x1 - 1.5, pb.z1, 1, 1.2, 2, 3.4, PALETTE.glass, 1.6, 1.8, 3.4);
  // 入口平台（高 0.45，比前廣場高 0.30）、台階、過陡坡道與無障礙坡道
  const PLAT = 0.45;
  block(20, 30, -16, -13.4, 0, PLAT, PALETTE.white);
  surface(20, 30, -16, -13.4, PLAT, 'public-platform');
  block(22, 28, pb.z1, pb.z1 + 0.2, PLAT, 2.55, PALETTE.dark, { cast: false });    // 大門
  block(21, 29, pb.z1, pb.z1 + 2.5, 3.2, 0.3, PALETTE.white);                      // 門廊頂
  block(21, 21.4, -13.9, -13.5, PLAT, 2.75, PALETTE.white, { collide: 'public-column' });
  block(28.6, 29, -13.9, -13.5, PLAT, 2.75, PALETTE.white, { collide: 'public-column' });
  block(24.4, 25.6, pb.z1, pb.z1 + 0.3, 4.2, 1, PALETTE.blue, { cast: false });
  block(22.4, 26, -13.4, -12.9, 0, 0.3, PALETTE.curb, { collide: 'public-stairs' });  // 台階（輪椅無法通行）
  // 前方的短坡道：坡度 0.30 / 1.4 ≈ 0.21，過陡，輪椅上不去
  ramp({ x0: 26.4, x1: 28.4, z0: -13.4, z1: -12, axis: 'z', yMin: PLAT, yMax: SIDEWALK_H }, 0xd9825b, 'ramp-steep');
  // 西側 L 形長坡道（無障礙）：從建築西面中間（z = -25）進入，沿西牆往南，
  // 在西南角轉彎，再沿正面往東接到入口平台。全長約 17.6 公尺，坡度約 1:60。
  //   第 1 段：x∈[11, 14]、z∈[-25, -16]，高度 0.15 → 0.30（沿西牆）
  //   轉彎平台：x∈[11, 14]、z∈[-16, -13.4]，高度 0.30（平坦，寬 3 × 2.6 公尺，足夠輪椅轉向）
  //   第 2 段：x∈[14, 20]、z∈[-16, -13.4]，高度 0.30 → 0.45（沿正面）
  ramp({ x0: 11, x1: 14, z0: -25, z1: -16, axis: 'z', yMin: SIDEWALK_H, yMax: 0.3 }, 0xc9e0b4, 'ramp-long-1');
  block(11, 14, -16, -13.4, -0.15, 0.45, 0xc9e0b4);
  surface(11, 14, -16, -13.4, 0.3, 'ramp-landing');
  ramp({ x0: 14, x1: 20, z0: -16, z1: -13.4, axis: 'x', yMin: 0.3, yMax: PLAT }, 0xc9e0b4, 'ramp-long-2');
  // 東側無障礙坡道：0.30 / 3.6 ≈ 1:12，坡底被機車佔用
  ramp({ x0: 30, x1: 33.6, z0: -16, z1: -13.4, axis: 'x', yMin: PLAT, yMax: SIDEWALK_H }, 0xc9e0b4, 'ramp-accessible');
  // 坡道護欄（矮牆；也避免從側邊跨上坡道）
  block(11, 20, -13.46, -13.36, SIDEWALK_H, 0.5, PALETTE.metal, { collide: 'ramp-rail' });   // 南側護欄（轉彎平台 + 第 2 段）
  block(10.9, 11, -25, -13.36, SIDEWALK_H, 0.5, PALETTE.metal, { collide: 'ramp-rail' });   // 西側護欄（第 1 段 + 轉彎平台）
  block(30, 33.6, -13.46, -13.36, SIDEWALK_H, 0.5, PALETTE.metal, { collide: 'ramp-rail' });
  // 旗桿
  block(37.1, 37.3, -14.6, -14.4, 0, 7, PALETTE.metal, { collide: 'flagpole' });
  block(35.8, 37.1, -14.6, -14.4, 5.6, 1, PALETTE.roofRed, { cast: false });
  world.anchors.slope = { x: 25, z: -14.7 };

  // ---------- 南側街區：騎樓商店與公寓 ----------
  // 每個單位：地面層縮在 z ∈ [12, 26]，上層向前挑出到 z = 8.6，形成騎樓（z ∈ [8.6, 12]）。
  const FRONT = 8.6;
  const units = [
    { x0: -38, x1: -24, floors: 2, color: PALETTE.wall[1], sign: PALETTE.roofRed, kind: 'shop' },
    { x0: -24, x1: -10, floors: 2, color: PALETTE.wall[3], sign: PALETTE.blue, kind: 'shop' },
    { x0: -10, x1: 4, floors: 2, color: PALETTE.wall[2], sign: PALETTE.yellow, kind: 'shop' },
    { x0: 4, x1: 18, floors: 4, color: PALETTE.wall[4], sign: null, kind: 'apartment' },
    { x0: 18, x1: 32, floors: 2, color: PALETTE.wall[0], sign: PALETTE.roofRed, kind: 'shop' },
    { x0: 32, x1: 38, floors: 2, color: PALETTE.wall[1], sign: null, kind: 'house' },
  ];
  const groundH = 3.4;
  const upperRow = 3.0;
  units.forEach((u) => {
    const x0 = u.x0 + 0.05;
    const x1 = u.x1 - 0.05;
    // 地面層（會擋住玩家）
    block(x0, x1, 12, 26, 0, groundH, u.color, { collide: `${u.kind}-ground` });
    // 上層（挑出騎樓，不阻擋行走）
    const upperH = (u.floors - 1) * upperRow;
    block(x0, x1, FRONT, 26, groundH, upperH + 0.3, u.color);
    world.cameraBlockers.push({ minX: x0, maxX: x1, minZ: FRONT, maxZ: 26, minY: groundH, maxY: groundH + upperH + 0.7 });
    block(x0 - 0.1, x1 + 0.1, FRONT - 0.2, 26.2, groundH + upperH + 0.3, 0.4, PALETTE.roofGray);
    windows(x0 + 1, x1 - 1, FRONT, -1, groundH + 0.3, u.floors - 1, upperRow, PALETTE.glass, 1.3, 1.3, 2.8);

    // 騎樓前緣的柱子
    block(x0, x0 + 0.5, FRONT, FRONT + 0.5, 0, groundH, PALETTE.white, { collide: 'arcade-column' });

    if (u.kind === 'shop') {
      block(x0 + 1.3, x1 - 1.5, 11.95, 12, 0.3, 2.3, PALETTE.glass, { cast: false });  // 櫥窗
      block(x0 + 1, x1 - 1, 11.8, 12, 2.7, 0.55, u.sign, { cast: false });             // 招牌
      block(x0 + 1.5, x0 + 2.7, 11.88, 12, 0, 2.2, PALETTE.wood, { cast: false });     // 門
    } else if (u.kind === 'apartment') {
      block((x0 + x1) / 2 - 1, (x0 + x1) / 2 + 1, 11.9, 12, 0, 2.4, PALETTE.dark, { cast: false });
    } else {
      block((x0 + x1) / 2 - 0.6, (x0 + x1) / 2 + 0.6, 11.9, 12, 0, 2.2, PALETTE.wood, { cast: false });
    }
  });
  // 最後一根柱子
  block(37.5, 38, FRONT, FRONT + 0.5, 0, groundH, PALETTE.white, { collide: 'arcade-column' });
  world.anchors.arcade = { x0: -38, x1: 38, z0: FRONT, z1: 12 };

  // ---------- 公車站（北側人行道西段） ----------
  const bs = { x0: -30, x1: -23, z0: -11.8, z1: -9.8 };
  block(bs.x0, bs.x1, bs.z0, bs.z0 + 0.12, SIDEWALK_H + 0.2, 2.2, PALETTE.glass, { collide: 'bus-stop-back', cast: false }); // 背板
  block(bs.x0 - 0.2, bs.x1 + 0.2, bs.z0 - 0.2, bs.z1, SIDEWALK_H + 2.4, 0.25, PALETTE.blue);                                   // 頂棚
  block(bs.x0, bs.x0 + 0.2, bs.z1 - 0.2, bs.z1, SIDEWALK_H, 2.4, PALETTE.metal, { collide: 'bus-stop-post' });
  block(bs.x1 - 0.2, bs.x1, bs.z1 - 0.2, bs.z1, SIDEWALK_H, 2.4, PALETTE.metal, { collide: 'bus-stop-post' });
  block(bs.x0 + 1.5, bs.x1 - 1.5, bs.z0 + 0.4, bs.z0 + 1.2, SIDEWALK_H + 0.4, 0.15, PALETTE.wood, { collide: 'bus-stop-bench' }); // 長椅
  block(bs.x0 + 1.5, bs.x1 - 1.5, bs.z0 + 0.4, bs.z0 + 0.5, SIDEWALK_H + 0.4, 0.8, PALETTE.wood, { cast: false });
  // 站牌
  block(bs.x1 + 1.4, bs.x1 + 1.6, -8.6, -8.4, SIDEWALK_H, 3.4, PALETTE.metal, { collide: 'bus-sign' });
  block(bs.x1 + 0.9, bs.x1 + 2.1, -8.7, -8.3, SIDEWALK_H + 3.4, 0.8, PALETTE.blue, { cast: false });
  world.anchors.busStop = { x: (bs.x0 + bs.x1) / 2, z: -8 };

  // 停靠中的公車（車身在馬路上，只作為場景美術與碰撞）
  const busX0 = -32;
  const busX1 = -20;
  block(busX0, busX1, -5.6, -3.2, 0.4, 2.6, PALETTE.yellow, { collide: 'bus' });
  block(busX0 + 0.1, busX1 - 0.1, -5.65, -5.55, 1.4, 1.1, PALETTE.glass, { cast: false });
  block(busX0, busX1, -5.6, -3.2, 3.0, 0.2, PALETTE.white);
  for (const wx of [busX0 + 2, busX1 - 2]) {
    block(wx - 0.5, wx + 0.5, -5.9, -5.45, 0, 0.9, PALETTE.dark, { cast: false });   // 靠人行道側輪子（外面突出車身 0.3）
    block(wx - 0.5, wx + 0.5, -3.35, -2.9, 0, 0.9, PALETTE.dark, { cast: false });   // 另一側
  }

  // ---------- 街道設施 ----------
  for (const x of [-36, -11, 16, 34]) lamp(x, -6.6);
  for (const x of [-34, -2, 20]) lamp(x, 6.6);
  for (const x of [-34, -18.2, 20, 36]) tree(x, -7.6);
  for (const x of [-30, 8]) tree(x, 7.4);
  for (const z of [-34, -20]) { lamp(-6.6, z); lamp(6.6, z); }

  // ---------- 障礙物 ----------
  const OBST = {
    transformer: 0x5f8f6a, clutterBox: 0xb58a55, bag: 0x2a2d33, bin: 0x3f6f8f,
    moto: [0xc0392b, 0x2f6fbf, 0x2e2e2e, 0xe0a030],
  };

  // 變電箱：碰撞範圍即箱體
  function transformer(x0, x1, z0, z1, y0 = SIDEWALK_H) {
    block(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, y0, 0.12, PALETTE.metal, { cast: false });
    block(x0, x1, z0, z1, y0 + 0.12, 1.5, OBST.transformer, { collide: 'transformer' });
    block(x0 - 0.08, x1 + 0.08, z0 - 0.08, z1 + 0.08, y0 + 1.62, 0.12, PALETTE.metal);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    block(mx - 0.02, mx + 0.02, z0 - 0.03, z1 + 0.03, y0 + 0.2, 1.3, PALETTE.dark, { cast: false });   // 門縫（z 向）
    block(x0 - 0.03, x1 + 0.03, mz - 0.02, mz + 0.02, y0 + 0.2, 1.3, PALETTE.dark, { cast: false });   // 門縫（x 向）
    block(x0 - 0.07, x1 + 0.07, z0 - 0.07, z1 + 0.07, y0 + 0.5, 0.18, PALETTE.yellow, { cast: false }); // 警示條
  }

  // 機車：沿 z 軸停放（rot = 0 或 π）或沿 x 軸停放（rot = ±π/2）。碰撞範圍為停放佔地。
  function motorcycle(cx, cz, rot, color, y0 = SIDEWALK_H) {
    const g = new THREE.Group();
    const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 8);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wz of [-0.65, 0.65]) {
      const w = new THREE.Mesh(wheelGeo, mat(PALETTE.dark));
      w.position.set(0, 0.3, wz);
      w.castShadow = true;
      g.add(w);
    }
    const part = (sx, sy, sz, px, py, pz, c) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(c));
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
    };
    part(0.34, 0.4, 0.9, 0, 0.6, 0, color);            // 車身
    part(0.3, 0.12, 0.55, 0, 0.88, -0.2, PALETTE.dark);  // 座墊
    part(0.6, 0.06, 0.06, 0, 1.08, 0.55, PALETTE.metal); // 把手
    part(0.08, 0.6, 0.08, 0, 0.7, 0.6, PALETTE.metal);   // 前叉
    part(0.2, 0.14, 0.1, 0, 0.95, 0.68, PALETTE.yellow); // 車燈
    part(0.4, 0.1, 0.35, 0, 0.78, -0.75, color);         // 後擋
    g.position.set(cx, y0, cz);
    g.rotation.y = rot;
    world.group.add(g);
    const alongX = Math.abs(Math.sin(rot)) > 0.5;
    const hw = alongX ? 0.95 : 0.35;
    const hd = alongX ? 0.35 : 0.95;
    world.colliders.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd, height: y0 + 1.1, tag: 'motorcycle' });
  }

  // 雜物堆：紙箱、垃圾袋與垃圾桶。碰撞範圍為整個矩形。
  function clutter(x0, x1, z0, z1, y0 = SIDEWALK_H) {
    const w = x1 - x0;
    const d = z1 - z0;
    block(x0, x0 + w * 0.5, z0, z0 + d * 0.5, y0, 0.8, OBST.clutterBox, {});
    block(x0 + 0.05, x0 + w * 0.5 - 0.1, z0 + 0.05, z0 + d * 0.5 - 0.1, y0 + 0.8, 0.6, 0xc99a63, {});
    block(x0 + w * 0.5, x1, z0, z0 + d * 0.45, y0, 0.55, OBST.clutterBox, {});
    for (const [fx, fz] of [[0.25, 0.8], [0.6, 0.75]]) {
      const bag = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), mat(OBST.bag));
      bag.position.set(x0 + w * fx, y0 + 0.35, z0 + d * fz);
      bag.castShadow = true;
      world.group.add(bag);
    }
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.9, 8), mat(OBST.bin));
    bin.position.set(x1 - 0.4, y0 + 0.45, z1 - 0.4);
    bin.castShadow = true;
    world.group.add(bin);
    world.colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, height: y0 + 1.4, tag: 'clutter' });
  }

  // 無障礙標誌（藍底白框的告示牌）
  function accessSign(x, z, y0 = SIDEWALK_H) {
    block(x - 0.05, x + 0.05, z - 0.05, z + 0.05, y0, 2.2, PALETTE.metal, { collide: 'access-sign' });
    block(x - 0.4, x + 0.4, z - 0.07, z + 0.07, y0 + 2.2, 0.8, PALETTE.blue, { cast: false });
    block(x - 0.25, x + 0.25, z - 0.12, z + 0.12, y0 + 2.35, 0.5, PALETTE.white, { cast: false });
  }

  // 南側騎樓人行道
  //   通行寬度：開放帶 z∈[6, 8.6]，騎樓帶 z∈[9.1, 12]
  transformer(-4.6, -2.8, 6.4, 8.4);                                                // 變電箱：只擋開放帶，可從騎樓帶繞過
  [-8.25, -7.35, -6.45].forEach((x, i) => motorcycle(x, 10.85, 0, OBST.moto[i]));    // 機車佔滿騎樓帶：改走開放帶
  clutter(14, 15.6, 9.4, 11.8);                                                     // 雜物堵住騎樓帶
  // 完全堵死的路段：改走馬路（透過缺口下去再從另一缺口上來）
  transformer(19.6, 21.4, 6.4, 8.4);
  clutter(19.4, 21.6, 8.4, 11.9);
  // 無障礙缺口（x∈[9,12] 南側）被機車佔用：請改用 x∈[-17,-14] 或 x∈[24,27]
  [9.45, 10.45, 11.45].forEach((x, i) => motorcycle(x, 6.95, Math.PI, OBST.moto[(i + 1) % 4], 0.05));
  accessSign(8.6, 6.3);
  world.anchors.occupiedCut = { x: 10.5, z: 7 };

  // 北側與支道：較輕微的障礙（仍可通行）
  clutter(-14.2, -12.6, -10.4, -8.8);
  motorcycle(15.0, -9.0, 0, OBST.moto[2]);
  motorcycle(15.9, -9.0, 0, OBST.moto[3]);

  // ---------- 出生區（南側人行道東端）：需要在兩條通道間切換才出得去 ----------
  transformer(31.6, 33.4, 6.4, 8.4);   // 擋開放帶 → 走騎樓帶
  clutter(28.4, 30, 9.4, 11.8);        // 擋騎樓帶 → 切回開放帶

  // ---------- 區公所：東側無障礙坡道坡底被機車佔用（改走西側 L 形長坡道） ----------
  [-15.5, -14.7, -13.9].forEach((z, i) => motorcycle(34.7, z, Math.PI / 2, OBST.moto[i]));

  // ---------- 公廁腹地：南側缺口被機車擋住、東側入口被變電箱擋住，只剩前院通道 ----------
  [-14.65, -13.8, -12.95].forEach((x, i) => motorcycle(x, -14, 0, OBST.moto[(i + 2) % 4]));
  transformer(-11.7, -9.9, -29.2, -26.8);

  // ---------- 公車站：東側整條人行道被堵住（雜物 + 變電箱 + 機車），改走住宅前院通道繞到西側 ----------
  transformer(-21, -19.4, -11.9, -10.1);
  clutter(-21, -19.4, -10.1, -8.0);
  [-7.6, -6.8].forEach((z, i) => motorcycle(-20.2, z, Math.PI / 2, OBST.moto[(i + 1) % 4]));

  // ---------- 騎樓積水區：沿著開放帶與騎樓帶的接縫擺花箱，只能從西端進入 ----------
  function planter(x0, x1) {
    block(x0, x1, 8.75, 9.2, SIDEWALK_H, 0.6, PALETTE.wood, { collide: 'planter' });
    block(x0 + 0.05, x1 - 0.05, 8.8, 9.15, SIDEWALK_H + 0.6, 0.3, PALETTE.leaf, { cast: false });
  }
  planter(-23.4, -9.95);
  planter(-9.45, -6.1);

  // ---------- 雨天入口：騎樓下的一灘積水（互動物件） ----------
  // 低多邊形的不規則水窪：兩層疊加，下層深、上層淺，貼在地面上方約 1~2 公分。
  function puddle(cx, cz, y0 = SIDEWALK_H) {
    const layers = [[1.25, 0.95, 0x3f86b8, 0.85, 0.012, 0], [0.8, 0.55, 0x8cc4e6, 0.8, 0.02, 0.15]];
    for (const [rx, rz, color, opacity, dy, dx] of layers) {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(1, 7),
        new THREE.MeshLambertMaterial({ color, transparent: true, opacity, flatShading: true }),
      );
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = 0.4;
      m.scale.set(rx, rz, 1);
      m.position.set(cx + dx, y0 + dy, cz);
      m.receiveShadow = true;
      world.group.add(m);
    }
  }
  puddle(-18, 10.3);
  world.anchors.rain = { x: -18, z: 10.3 };

  return world;
}
