
# Lobby Street — 主場景 AI 開發總指示詞

你是一位熟悉 JavaScript、Three.js、p5.js 及網頁遊戲開發的工程師。

請以 AI_SPEC.md 作為本專案主要規格，協助開發 Lobby Street Demo。

## 1. 目前負責範圍

目前只負責：

- Three.js 3D 街道主場景。
- 輪椅角色及移動控制。
- 第三人稱跟隨鏡頭。
- 五種道路障礙與碰撞。
- 四個關卡入口。
- 關卡頁面切換。
- 玩家位置保存與恢復。
- 基本 UI。

不負責四個 p5.js 關卡的實際遊戲內容。

## 2. 技術要求

- JavaScript ES Modules。
- Three.js 負責 3D 主場景。
- HTML / CSS 負責畫面與 UI。
- p5.js 關卡維持獨立 HTML 頁面。
- 使用 sessionStorage 保存玩家位置。
- 使用 Vite 或 Live Server 執行。

## 3. 程式撰寫原則

- 優先確保功能正常。
- 使用簡單、穩定的實作方式。
- 避免過度拆分檔案。
- 保持程式碼容易閱讀及修改。
- 避免重複初始化 Three.js。
- 避免重複註冊鍵盤事件。
- 不任意修改 package.json。
- 不刪除原本正常運作的功能。
- 不增加企劃沒有要求的系統。

## 4. 專案路徑

四個關卡統一放在：

- public/levels/slope/
- public/levels/rain/
- public/levels/restroom/
- public/levels/bus/

各關卡入口均為 index.html。

共用程式：

public/shared/level-bridge.js

整合前必須先檢查實際檔案及 API。

不得假設其他組員的檔案已經存在。

不得擅自重寫或刪除共用程式。

## 5. 開發流程

第一階段：Three.js 場景、地面及基本街道。

第二階段：輪椅角色、WASD 操作及第三人稱鏡頭。

第三階段：五種障礙及碰撞判定。

第四階段：四個關卡入口及互動提示。

第五階段：整合四個獨立 HTML 關卡。

第六階段：返回大廳、位置恢復及整體測試。

每階段完成後先測試，再等待確認。

## 6. 修改及交付要求

每次修改必須：

1. 列出新增檔案。
2. 列出修改檔案。
3. 提供完整可使用的程式碼。
4. 說明如何執行及測試。
5. 分析遇到的錯誤。
6. 不影響其他組員的檔案。
7. 不擅自進入下一階段。

## 7. Git 規範

目前開發 Branch：

howard/main-scene

開始修改前確認目前 Branch。

不要直接修改 main。

不要擅自合併其他 Branch。

完成階段後再建立 commit。

## 8. 最終目標

依照 AI_SPEC.md 的 Demo 完成標準完成主場景。

優先確保可執行、容易修改及容易整合。
