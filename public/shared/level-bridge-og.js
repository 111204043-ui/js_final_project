// 關卡共用：關卡與主場景之間怎麼溝通
// 規則：每一關玩完呼叫 LevelBridge.finish('關卡代號', '結果')，
// 就會回到主場景，網址會帶上 ?from=關卡代號&result=結果，主場景讀網址就知道剛剛發生什麼事。
// 主場景要進入某一關：LevelBridge.goto('rain') → 開啟 /levels/rain/

const LevelBridge = {
  mainUrl: '/',
  goto(levelId){
    location.href = `/levels/${levelId}/`;
  },
  finish(levelId, result){
    const records = JSON.parse(sessionStorage.getItem('levelRecords') || '[]');
    records.push({level: levelId, result, time: Date.now()});
    sessionStorage.setItem('levelRecords', JSON.stringify(records));
    location.href = `${this.mainUrl}?from=${levelId}&result=${result}`;
  },
  // 主場景用：讀出剛剛玩完的關卡，沒有就回傳 null
  lastResult(){
    const q = new URLSearchParams(location.search);
    return q.get('from') ? {level: q.get('from'), result: q.get('result')} : null;
  },
};
