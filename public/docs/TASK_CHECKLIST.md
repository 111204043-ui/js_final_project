# **Lobby Street — Development Checklist**

## **Phase 1：主場景開發**

### **A. 專案初始化**

* [x] 建立 Git branch howard/lobby_street。  
* [x] 建立 index.html。  
* [x] 建立 stylesheets。  
* [x] 建立 JavaScript ES Modules。  
* [x] 建立 shared/level-bridge.js。  
* [x] 載入 Three.js。  
* [x] 載入 p5.js。  
* [x] 確認 HTTP Server 正常運作。

### **B. 3D 街道**

* [x] 建立 Scene。  
* [x] 建立 Renderer。  
* [x] 建立 Camera。  
* [x] 建立 Lighting。  
* [x] 建立 Animation Loop。  
* [x] 建立 Resize Handler。  
* [x] 建立 Low-poly 馬路。  
* [x] 建立人行道。  
* [x] 建立騎樓。  
* [x] 建立商店。  
* [x] 建立住宅。  
* [x] 建立公共建築。  
* [x] 建立公車站。

### **C. 玩家系統**

* [x] 建立輪椅模型。  
* [x] 玩家移動。  
* [x] 玩家轉向。  
* [x] 攝影機跟隨。  
* [x] 場景邊界限制。

### **D. 道路障礙**

* [x] 變電箱碰撞。  
* [x] 雜物碰撞。  
* [x] 機車碰撞。  
* [x] 建築物碰撞。  
* [x] 人行道高低差。  
* [x] 過陡坡道。  
* [x] 無障礙通道遭佔用。  
* [x] 替代路線測試。

### **E. NPC**

* NPC 模型。  
* NPC 移動。  
* NPC 碰撞。  
* NPC 等待或繞行。

### **F. 關卡入口**

* Slope 入口。  
* Rain 入口。  
* Restroom 入口。  
* Bus 入口。  
* 靠近提示。  
* E 鍵互動。  
* 入口 ID 正確。

### **G. LevelBridge**

* [x] goto()。  
* [x] finish()。  
* [x] getSnapshot()。  
* [x] lastResult()。  
* [x] clearResult()。  
* [x] getRecords()。  
* [x] getCompletedLevels()。  
* [x] 關卡 ID 驗證。  
* [x] sessionStorage 錯誤處理。

### **H. 四個測試關卡**

* [x] /levels/slope/。  
* [x] /levels/rain/。  
* [x] /levels/restroom/。  
* [x] /levels/bus/。  
* [x] 四個 p5.js 畫布。  
* [x] 四個返回按鈕。  
* [x] 四個頁面使用共用 LevelBridge。

### **I. 狀態保存與恢復**

* 保存玩家 X/Y/Z。  
* 保存玩家方向。  
* 保存攝影機位置。  
* 保存攝影機朝向。  
* 保存必要遊戲進度。  
* 進入關卡前保存。  
* 返回主場景後恢復。  
* 沒有快照時使用初始狀態。

### **J. Phase 1 整合測試**

* 四個關卡均可進入。  
* 四個關卡均可返回。  
* 玩家位置正確。  
* 攝影機狀態正確。  
* 關卡結果正確。  
* [x] 可連續進入不同關卡。  
* [x] 可重複進入同一關卡。  
* [x] 重新整理主場景不會重複處理結果。  
* [x] 直接開啟關卡網址不會造成錯誤。  
* 瀏覽器重新載入後資料正常。  
* 正式部署路徑正常。

### **Phase 1 完成**

* 所有必要項目通過。  
* 更新文件。  
* Git Commit。  
* 建立 Phase 1 穩定版本。

---

## **Phase 2：正式關卡整合**

### **A. 整合準備**

* 建立 dev/level-integration。  
* 檢查 Phase 1。  
* 收集四個正式關卡。  
* 檢查正式關卡資源。  
* 檢查 LevelBridge 相容性。  
* 檢查 HTML、CSS、JavaScript 路徑。

### **B. 正式關卡接入**

* Slope。  
* Rain。  
* Restroom。  
* Bus。

### **C. 整合測試**

* 正式關卡可獨立開啟。  
* 正式關卡可正常返回。  
* 玩家位置正常保存。  
* 攝影機正常保存。  
* 關卡結果正常傳遞。  
* 完成狀態正常記錄。  
* 關卡素材正常載入。  
* 不會破壞其他關卡。  
* 不會破壞主場景。

### **Phase 2 完成**

* 所有必要項目通過。  
* 完整遊戲測試。  
* 更新文件。  
* Git Commit。  
* 合併至 main。  
* 建立最終穩定版本。

---

## **問題紀錄**

| 日期 | 問題 | 解決方式 | 狀態 |
| ----- | ----- | ----- | ----- |
|  |  |  |  |

## **備註**

只有實際測試通過的項目才能勾選完成。

每次 AI 修改程式後，必須同步更新 Checklist。

