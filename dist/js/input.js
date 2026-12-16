/* Touch buttons for Android plus a keyboard fallback for desktop. */

export class Input {
  constructor() {
    this.left = false;
    this.right = false;
    this.attack = false;
    this.jump = false;
    this.belly = false;
    this._jumpQ = 0;
    this._attackQ = 0;
    this._bellyQ = 0;
    this._bindKeyboard();
    this._bindTouch();
  }

  _bindKeyboard() {
    const down = (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") this.left = true;
      else if (k === "arrowright" || k === "d") this.right = true;
      else if (k === " " || k === "arrowup" || k === "w") {
        this.jump = true;
        this._jumpQ++;
      } else if (k === "j" || k === "k" || k === "x" || k === "e") {
        this.attack = true;
        this._attackQ++;
      } else if (k === "s" || k === "arrowdown") {
        this.belly = true;
        this._bellyQ++;
      }
      if (k === " " || k === "arrowup" || k === "arrowdown" || k === "arrowleft" || k === "arrowright") {
        e.preventDefault();
      }
    };
    const up = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") this.left = false;
      else if (k === "arrowright" || k === "d") this.right = false;
      else if (k === " " || k === "arrowup" || k === "w") this.jump = false;
      else if (k === "j" || k === "k" || k === "x" || k === "e") this.attack = false;
      else if (k === "s" || k === "arrowdown") this.belly = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", () => {
      this.left = this.right = this.attack = this.jump = this.belly = false;
    });
  }

  _hold(el, onDown, onUp) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch (err) {
        /* not supported */
      }
      el.classList.add("pressed");
      onDown();
    };
    const up = (e) => {
      if (e.cancelable) e.preventDefault();
      el.classList.remove("pressed");
      onUp();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  _bindTouch() {
    this._hold(
      document.getElementById("btnLeft"),
      () => { this.left = true; },
      () => { this.left = false; }
    );
    this._hold(
      document.getElementById("btnRight"),
      () => { this.right = true; },
      () => { this.right = false; }
    );
    this._hold(
      document.getElementById("btnJump"),
      () => { this.jump = true; this._jumpQ++; },
      () => { this.jump = false; }
    );
    this._hold(
      document.getElementById("btnAttack"),
      () => { this.attack = true; this._attackQ++; },
      () => { this.attack = false; }
    );
    this._hold(
      document.getElementById("btnBelly"),
      () => { this.belly = true; this._bellyQ++; },
      () => { this.belly = false; }
    );
  }

  consumeJump() {
    if (this._jumpQ > 0) {
      this._jumpQ = 0;
      return true;
    }
    return false;
  }

  consumeAttack() {
    if (this._attackQ > 0) {
      this._attackQ = 0;
      return true;
    }
    return false;
  }

  consumeBelly() {
    if (this._bellyQ > 0) {
      this._bellyQ = 0;
      return true;
    }
    return false;
  }

  reset() {
    this.left = this.right = this.attack = this.jump = this.belly = false;
    this._jumpQ = 0;
    this._attackQ = 0;
    this._bellyQ = 0;
  }
}
