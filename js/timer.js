/**
 * Wall-clock accurate Rest Timer with Web Audio notification & vibration.
 * - Keeps Settings defaultDurationSec strictly separate from activeDurationSec
 *   so one-off preset taps never overwrite the user's saved default.
 * - Unlocks Web Audio (including iOS Safari silent-buffer unlock) on timer start.
 */

class RestTimer {
  constructor() {
    this.defaultDurationSec = 90;
    this.activeDurationSec = 90;
    this.remainingMs = 0;
    this.endTime = null;
    this.running = false;
    this.finished = false;
    this.soundEnabled = true;
    this.vibrateEnabled = true;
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
      this.defaultDurationSec = Math.round(defaultRestSeconds);
      if (!this.running) {
        this.activeDurationSec = this.defaultDurationSec;
      }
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
    const totalMs = Math.max(1000, this.activeDurationSec * 1000);
    const progress = this.running || this.remainingMs > 0
      ? Math.max(0, Math.min(1, 1 - this.remainingMs / totalMs))
      : 0;
    return {
      running: this.running,
      finished: this.finished,
      defaultDurationSec: this.defaultDurationSec,
      activeDurationSec: this.activeDurationSec,
      durationSec: this.defaultDurationSec,
      remainingSec,
      progress
    };
  }

  /**
   * Call synchronously inside a user tap/click handler so iOS Safari & mobile Chrome
   * unlock Web Audio before any async storage work runs.
   */
  unlockAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this._audioCtx) this._audioCtx = new Ctx();
      const ctx = this._audioCtx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      // Play a 1-sample silent buffer to reliably unlock audio output on iOS Safari
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore audio unlock errors
    }
  }

  start(seconds = this.defaultDurationSec) {
    const sec = Math.max(5, Math.round(Number(seconds) || this.defaultDurationSec));
    // Only update activeDurationSec for this rest session; defaultDurationSec stays untouched
    this.activeDurationSec = sec;
    this.remainingMs = sec * 1000;
    this.endTime = Date.now() + this.remainingMs;
    this.running = true;
    this.finished = false;
    this.unlockAudio();
    this._startLoop();
    this._emit();
  }

  adjust(deltaSec) {
    if (!this.running || !this.endTime) return;
    const deltaMs = deltaSec * 1000;
    this.endTime = Math.max(Date.now() + 1000, this.endTime + deltaMs);
    this.remainingMs = this.endTime - Date.now();
    this.activeDurationSec = Math.max(this.activeDurationSec, Math.ceil(this.remainingMs / 1000));
    this._emit();
  }

  stop() {
    this.running = false;
    this.finished = false;
    this.remainingMs = 0;
    this.endTime = null;
    this.activeDurationSec = this.defaultDurationSec;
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

  _notifyFinished() {
    if (this.vibrateEnabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([200, 100, 200, 100, 300]);
      } catch {
        // ignore unsupported vibration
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

      // Louder three-note alert through a compressor, so it stays clear
      // in a noisy gym without harsh clipping at near-full volume.
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 12;
      compressor.ratio.value = 12;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.18;
      const master = ctx.createGain();
      master.gain.value = 0.95;
      compressor.connect(master);
      master.connect(ctx.destination);

      const notes = [1046.5, 1318.51, 1567.98];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gain = ctx.createGain();
        const harmonicGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        harmonic.type = 'sine';
        harmonic.frequency.value = freq * 2;
        harmonicGain.gain.value = 0.28;
        const start = ctx.currentTime + i * 0.24;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.9, start + 0.015);
        gain.gain.setValueAtTime(0.9, start + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.23);
        osc.connect(gain);
        harmonic.connect(harmonicGain);
        harmonicGain.connect(gain);
        gain.connect(compressor);
        osc.start(start);
        harmonic.start(start);
        osc.stop(start + 0.24);
        harmonic.stop(start + 0.24);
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
