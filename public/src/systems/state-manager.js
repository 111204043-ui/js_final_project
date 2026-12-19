// 主場景狀態的保存（建立快照）與還原。
// 快照格式遵守 LEVEL_INTEGRATION_API.md：必要欄位為
//   player.position / player.rotation / camera.position，其餘為擴充。

const SNAPSHOT_VERSION = 1;

/** 建立目前主場景的快照（純資料，可 JSON 序列化）。 */
export function createSnapshot({ player, followCam, gameState }) {
  const p = player.position;
  return {
    version: SNAPSHOT_VERSION,
    player: {
      position: { x: p.x, y: p.y, z: p.z },
      rotation: player.heading,
    },
    camera: followCam.getState(),
    progress: gameState.serialize(),
  };
}

/**
 * 將快照套用到重新建立的場景。
 * 位置若不合法（超出邊界、卡在牆內、資料壞掉），回傳 { restored: false } 讓呼叫端改用初始狀態。
 */
export function restoreSnapshot(snapshot, { player, followCam, collision, gameState }) {
  if (!snapshot) return { restored: false, reason: 'no-snapshot' };

  const { position, rotation } = snapshot.player;
  const b = collision.bounds;
  const inBounds = position.x > b.minX && position.x < b.maxX && position.z > b.minZ && position.z < b.maxZ;
  if (!inBounds) return { restored: false, reason: 'out-of-bounds' };

  // 位置不能落在靜態障礙內（以半徑推擠後仍需在原地）
  const test = { x: position.x, z: position.z };
  collision.resolve(test, player.radius, player);
  if (Math.hypot(test.x - position.x, test.z - position.z) > 0.05) {
    return { restored: false, reason: 'blocked-position' };
  }

  player.place(position.x, position.y, position.z, rotation);
  // place() 會把 groundY 重算；保留儲存的 y，避免還原瞬間跳動
  player.position.y = position.y;
  player.object.position.y = position.y;

  if (snapshot.camera && snapshot.camera.target) {
    followCam.setState(snapshot.camera);
  } else {
    followCam.snapTo(player);
  }
  if (gameState) gameState.load(snapshot.progress);
  return { restored: true };
}
