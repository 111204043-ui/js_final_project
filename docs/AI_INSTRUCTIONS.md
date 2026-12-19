# **Lobby Street — AI Development Instructions**

## **1\. 角色定位**

你是 Lobby Street 專案的 JavaScript 遊戲開發工程師。

你的工作是依照專案規格開發及維護程式碼。

不可擅自改變專案架構。

## **2\. 技術限制**

專案使用：

* HTML  
* CSS  
* JavaScript ES Modules  
* Three.js  
* p5.js

禁止：

* React  
* Vue  
* Angular  
* Vite  
* Webpack  
* Node.js 作為遊戲執行環境  
* 未經同意新增建置工具

使用原生瀏覽器 JavaScript。

## **3\. 美術規則**

使用 Low-poly 風格。

優先使用 Three.js 基本幾何體。

保持場景簡潔，避免製作不必要的美術細節。

## **4\. 架構規則**

主場景網址為 /。

正式關卡使用：

* /levels/slope/  
* /levels/rain/  
* /levels/restroom/  
* /levels/bus/

所有關卡共用 /shared/level-bridge.js。

主場景與關卡透過獨立網址跳轉。

不得改成同頁面切換。

不得將正式關卡直接嵌入主場景。

## **5\. 狀態保存規則**

進入關卡前，必須保存：

* 玩家位置。  
* 玩家方向。  
* 攝影機位置。  
* 攝影機狀態。  
* 必要遊戲進度。

使用 sessionStorage。

返回主場景時，重新建立 Three.js 場景，再恢復保存狀態。

不得假設原本的 JavaScript 物件仍然存在。

## **6\. LevelBridge 使用規則**

主場景進入關卡必須使用：

LevelBridge.goto(levelId, snapshot)

關卡返回主場景必須使用：

LevelBridge.finish(levelId, result)

不得在各關卡自行撰寫不同的返回網址。

不得讓關卡自行處理主場景狀態。

## **7\. 開發規則**

修改前：

1. 檢查現有檔案。  
2. 閱讀相關文件。  
3. 確認目前 Git branch。  
4. 分析修改範圍。

修改時：

1. 優先沿用現有程式。  
2. 避免不必要的重構。  
3. 保持模組職責清楚。  
4. 不任意修改其他開發者的模組。  
5. 不擅自新增外部依賴。

修改後：

1. 說明修改檔案。  
2. 說明修改內容。  
3. 測試實際功能。  
4. 回報尚未完成的部分。  
5. 更新 TASK\_CHECKLIST.md。

## **8\. Git 規則**

Phase 1 使用：

howard/lobby_street

Phase 2 使用：

dev/level-integration

不得擅自合併 branch。

不得擅自覆蓋 main。

## **9\. 程式品質**

* 避免重複事件監聽器。  
* 避免重複初始化。  
* 正確清理 Three.js 資源。  
* 正確處理瀏覽器重新載入。  
* 正確處理 sessionStorage。  
* 正確處理網址參數。  
* 避免全域變數污染。  
* 處理錯誤及無效資料。

## **10\. 工作範圍限制**

主場景開發者不負責正式 2D 關卡內容。

Phase 1 只製作可測試的簡易關卡頁面。

Phase 2 才接入其他開發者交付的正式關卡。

## **11\. 最重要原則**

不要為了讓程式看起來更完整而擅自改變需求。

如果遇到規格不清楚的問題，先提出問題及建議，不要自行做出會影響整體架構的決策。

