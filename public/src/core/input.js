// 鍵盤輸入。使用 event.code，因此與輸入法 / 鍵盤配置無關。
// 只註冊一次監聽器；dispose() 可完整移除。

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

export class Input {
  constructor(target = window) {
    this.target = target;
    this.down = new Set();
    this.pressed = new Set(); // 本幀剛按下，endFrame() 清除

    this._onKeyDown = (e) => {
      if (!GAME_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    };
    this._onKeyUp = (e) => this.down.delete(e.code);
    this._onBlur = () => this.down.clear(); // 視窗失焦時避免卡鍵

    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  /** 前進 / 後退軸：-1 ~ 1 */
  get throttle() {
    return (this._any('KeyW', 'ArrowUp') ? 1 : 0) - (this._any('KeyS', 'ArrowDown') ? 1 : 0);
  }

  /** 轉向軸：+1 = 左轉（逆時針，從上往下看）。 */
  get turn() {
    return (this._any('KeyA', 'ArrowLeft') ? 1 : 0) - (this._any('KeyD', 'ArrowRight') ? 1 : 0);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
  }

  _any(...codes) {
    return codes.some((c) => this.down.has(c));
  }

  dispose() {
    this.target.removeEventListener('keydown', this._onKeyDown);
    this.target.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
