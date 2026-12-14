/**
 * Wall-clock accurate Rest Timer with Web Audio notification & vibration
 * Works reliably even when mobile Safari/Chrome throttles intervals or sleeps.
 */

class RestTimer {
  constructor() {
    this.durationSec = 90;
    this.remainingMs = 0;
    this.endTime = null;
    this.running = false;
    this.finished = false;
    this.soundEnabled = true;
    this.vibrateEnabled = true;
    this._raf = null;
    this._interval = null;
    this._listeners = new Set();
    this._audioCtx = null;

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.running) {
        this._tick();
      }
    });
  }

  configure({ defaultRestSeconds, restTimerSound, restTimerVibrate }) {
    if (Number.isFinite(defaultRestSeconds) && defaultRestSeconds >= 10) {
      this.durationSec = Math.round(defaultRestSeconds);
    }
    if (typeof restTimerSound === 'boolean') this.soundEnabled = restTimerSound;
    if (typeof restTimerVibrate === 'boolean') this.vibrateEnabled = restTimerVibrate;
    this._emit();
  }

  subscribe(fn) {
    this._listeners.add(fn);
    fn(this.getState());
    return () => this._listeners.delete(fn);
  }

  getState() {
    const remainingSec = Math.max(0, Math.ceil(this.remainingMs / 1000));
    const totalMs = Math.max(1000, this.durationSec * 1000);
    const progress = this.running || this.remainingMs > 0
      ? Math.max(0, Math.min(1, 1 - this.remainingMs / totalMs))
      : 0;
    return {
      running: this.running,
      finished: this.finished,
      durationSec: this.durationSec,
      remainingSec,
      progress
    };
  }

  start(seconds = this.durationSec) {
    const sec = Math.max(5, Math.round(Number(seconds) || this.durationSec));
    this.durationSec = sec;
    this.remainingMs = sec * 1000;
    this.endTime = Date.now() + this.remainingMs;
    this.running = true;
    this.finished = false;
    this._unlockAudio();
    this._startLoop();
    this._emit();
  }

  adjust(deltaSec) {
    if (!this.running && this.remainingMs <= 0) {
      this.durationSec = Math.max(15, Math.min(600, this.durationSec + deltaSec));
      this._emit();
      return;
    }
    const deltaMs = deltaSec * 1000;
    if (this.running && this.endTime) {
      this.endTime = Math.max(Date.now() + 1000, this.endTime + deltaMs);
      this.remainingMs = this.endTime - Date.now();
      this.durationSec = Math.max(this.durationSec, Math.ceil(this.remainingMs / 1000));
    } else {
      this.remainingMs = Math.max(0, this.remainingMs + deltaMs);
    }
    this._emit();
  }

  stop() {
    this.running = false;
    this.finished = false;
    this.remainingMs = 0;
    this.endTime = null;
    this._stopLoop();
    this._emit();
  }

  _startLoop() {
    this._stopLoop();
    this._interval = setInterval(() => this._tick(), 250);
  }

  _stopLoop() {
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
    }
  }

  _tick() {
    if (!this.running || !this.endTime) return;
    const left = this.endTime - Date.now();
    if (left <= 0) {
      this.remainingMs = 0;
      this.running = false;
      this.finished = true;
      this.endTime = null;
      this._stopLoop();
      this._notifyFinished();
      this._emit();
      return;
    }
    this.remainingMs = left;
    this._emit();
  }

  _unlockAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this._audioCtx) this._audioCtx = new Ctx();
      if (this._audioCtx.state === 'suspended') {
        this._audioCtx.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  _notifyFinished() {
    if (this.vibrateEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([180, 90, 180, 90, 260]);
      } catch {
        // ignore
      }
    }
    if (this.soundEnabled) {
      this._playBeep();
    }
  }

  _playBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this._audioCtx) this._audioCtx = new Ctx();
      const ctx = this._audioCtx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const notes = [880, 1174.66];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.17);
      });
    } catch {
      // ignore audio playback restrictions
    }
  }

  _emit() {
    const state = this.getState();
    for (const fn of this._listeners) fn(state);
  }
}

export function formatSeconds(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const restTimer = new RestTimer();
