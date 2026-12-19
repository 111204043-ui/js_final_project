# 輪椅騎士｜JS 期末專題

一場輪椅使用者的無障礙街道體驗。Three.js 主場景（馬路困境）＋ 4 個子關卡（2 個 p5.js 小遊戲、2 段 p5.js 動畫）。

## 怎麼跑起來

```bash
npm install
npm start
```

打開 http://localhost:3000 。

| 網址 | 內容 | 負責 |
|---|---|---|
| `/` | 主場景（Three.js） | 王 |
| `/levels/rain/` | 水窪關：午後雷陣雨（p5.js 小遊戲，說明見 `public/levels/rain/README.md`） | 周 |

## 資料夾規則（請照這個放，大家才不會互相蓋掉檔案）

```
public/
├── index.html              主場景入口
├── shared/
│   └── level-bridge.js     關卡 ↔ 主場景的共用工具
└── levels/
    └── rain/               一關一個資料夾，只改自己的
```

- 每一關是一個獨立資料夾，裡面有自己的 `index.html`，可以單獨打開測試。
- 每關建議拆成：`config.js`（參數物件）、邏輯、繪圖、`main.js`（p5 主程式），老師問架構時好指。
- 共用的東西放 `public/shared/`，改之前先在群組講一聲。

## 關卡怎麼跟主場景溝通

每一關的 HTML 都載入 `/shared/level-bridge.js`：

```js
// 主場景：進入某一關
LevelBridge.goto('rain');

// 關卡：玩完回主場景，帶上結果
LevelBridge.finish('rain', 'home');   // → 回到 /?from=rain&result=home

// 主場景：讀剛剛玩完的關卡（沒有就是 null）
const last = LevelBridge.lastResult(); // {level: 'rain', result: 'home'}
```

各關的結果代號：

| 關卡 | result |
|---|---|
| rain | `home` 到家、`soaked` 到家但全身濕透、`fall` 翻車、`sick` 淋到感冒 |
