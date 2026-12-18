# **Lobby Street — Level Integration API**

## **1\. 文件目的**

定義主場景與四個 p5.js 關卡之間的資料傳遞方式。

採用獨立網址跳轉。

主場景與關卡透過同一個網站來源及 sessionStorage 溝通。

## **2\. 固定關卡 ID**

| ID | 關卡名稱 |
| ----- | ----- |
| slope | 斜坡挑戰 |
| rain | 雨天挑戰 |
| restroom | 無障礙廁所 |
| bus | 公車搭乘 |

## **3\. 共用檔案**

所有頁面共用：

/shared/level-bridge.js

使用 JavaScript ES Modules。

主場景與關卡不得各自實作不同的跳轉邏輯。

## **4\. 主場景進入關卡**

呼叫：

LevelBridge.goto(levelId, snapshot)

參數：

### **levelId**

固定關卡 ID。

### **snapshot**

主場景狀態物件。

必要資料：

* player.position  
* player.rotation  
* camera.position

其他必要進度可以擴充。

執行時：

1. 驗證關卡 ID。  
2. 保存 snapshot。  
3. 記錄目前進入的關卡。  
4. 跳轉到指定關卡網址。

## **5\. 關卡返回主場景**

呼叫：

LevelBridge.finish(levelId, result)

參數：

### **levelId**

目前關卡 ID。

### **result**

關卡結果字串。

建議結果：

* completed  
* returned  
* failed

執行時：

1. 驗證關卡 ID。  
2. 驗證目前進入的關卡。  
3. 保存關卡結果。  
4. 更新關卡紀錄。  
5. 返回主場景。  
6. 將關卡 ID 與結果放入 URL Query。

返回網址範例：

/?from=rain\&result=completed

## **6\. 主場景讀取結果**

呼叫：

LevelBridge.lastResult()

回傳：

{ level: "rain", result: "completed" }

如果沒有返回資訊，回傳 null。

讀取後應呼叫：

LevelBridge.clearResult()

避免重新整理頁面時重複處理。

## **7\. 主場景恢復狀態**

呼叫：

LevelBridge.getSnapshot()

回傳進入關卡前保存的主場景資料。

如果沒有資料，回傳 null。

主場景負責依據資料恢復：

* 玩家位置。  
* 玩家方向。  
* 攝影機位置。  
* 攝影機狀態。  
* 必要進度。

## **8\. 關卡紀錄**

呼叫：

LevelBridge.getRecords()

取得目前瀏覽器工作階段中的關卡紀錄。

資料格式：

\[ { level: "rain", result: "completed", time: 123456789 } \]

呼叫：

LevelBridge.getCompletedLevels()

取得已完成關卡 ID。

不得單純將 returned 或 failed 當作 completed。

## **9\. 關卡生命週期**

### **進入關卡**

主場景保存狀態，跳轉到獨立關卡網址。

### **遊玩**

關卡自行管理遊戲畫面及邏輯。

### **返回**

關卡呼叫 finish()。

### **恢復**

主場景重新初始化並讀取 snapshot。

## **10\. 資料管理規則**

* 使用 sessionStorage。  
* 所有頁面必須同源。  
* 不使用 URL 傳遞完整玩家位置。  
* 不在 URL 放置敏感資料。  
* 主場景快照不可由關卡任意修改。  
* 返回結果必須驗證關卡 ID。  
* 已處理的 URL Query 必須清除。  
* sessionStorage 資料必須處理 JSON 解析錯誤。

## **11\. 交付要求**

每位關卡開發者必須提供：

1. 關卡 ID。  
2. 關卡 HTML。  
3. 關卡 JavaScript。  
4. 關卡 CSS。  
5. 所需圖片及音效。  
6. 使用 LevelBridge.finish() 的返回功能。  
7. 執行說明。  
8. 測試結果。

## **12\. 重要限制**

關卡不得：

* 重新初始化主場景。  
* 直接修改玩家位置。  
* 修改攝影機狀態。  
* 修改其他關卡的紀錄。  
* 自行改變固定網址。  
* 自行建立另一套場景切換系統。  
* 將 sessionStorage 當作跨瀏覽器或永久儲存。

主場景不得依賴關卡內部的遊戲程式。

雙方只透過 LevelBridge 與約定的資料格式溝通。

## **13\. 主場景專用：reset()**

LevelBridge.reset() 會清除快照、目前關卡與關卡紀錄，只供主場景的「重新開始」按鈕使用。

關卡不得呼叫。
