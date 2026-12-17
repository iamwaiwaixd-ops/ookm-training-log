/**
 * Wall-clock accurate Rest Timer with Web Audio notification & vibration.
 * - Keeps Settings defaultDurationSec strictly separate from activeDurationSec
 *   so one-off preset taps never overwrite the user's saved default.
 * - Unlocks Web Audio (including iOS Safari silent-buffer unlock) on timer start.
 */

export const TIMER_SOUND_TYPES = ['gym-bell', 'classic-beep', 'whistle', 'chime', 'alarm'];

export function normalizeTimerSoundType(value) {
  return TIMER_SOUND_TYPES.includes(value) ? value : 'gym-bell';
}

class RestTimer {
  constructor() {
    this.defaultDurationSec = 90;
    this.activeDurationSec = 90;
    this.remainingMs = 0;
    this.endTime = null;
    this.running = false;
    this.finished = false;
    this.soundEnabled = true;
    this.soundType = 'gym-bell';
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

  configure({ defaultRestSeconds, restTimerSound, restTimerSoundType, restTimerVibrate }) {
    if (Number.isFinite(defaultRestSeconds) && defaultRestSeconds >= 10) {
      this.defaultDurationSec = Math.round(defaultRestSeconds);
      if (!this.running) {
        this.activeDurationSec = this.defaultDurationSec;
      }
    }
    if (typeof restTimerSound === 'boolean') this.soundEnabled = restTimerSound;
    if (restTimerSoundType) this.soundType = normalizeTimerSoundType(restTimerSoundType);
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

  previewSound(soundType = this.soundType) {
    this.unlockAudio();
    this._playBeep(normalizeTimerSoundType(soundType));
  }

  async _playBeep(soundType = this.soundType) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this._audioCtx) this._audioCtx = new Ctx();
      const ctx = this._audioCtx;
      if (ctx.state !== 'running') await ctx.resume().catch(() => {});

      // Compressor keeps every alert loud and clear without harsh clipping.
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

      const tone = ({ freq, endFreq, at = 0, duration = 0.22, type = 'triangle', volume = 0.9, harmonic = 0.28 }) => {
        const start = ctx.currentTime + at;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
        gain.gain.setValueAtTime(volume, start + Math.max(0.02, duration - 0.09));
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        gain.connect(compressor);

        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
        osc.connect(gain);
        osc.start(start);
        osc.stop(start + duration + 0.02);

        if (harmonic > 0) {
          const overtone = ctx.createOscillator();
          const overtoneGain = ctx.createGain();
          overtone.type = 'sine';
          overtone.frequency.setValueAtTime(freq * 2, start);
          if (endFreq) overtone.frequency.exponentialRampToValueAtTime(endFreq * 2, start + duration);
          overtoneGain.gain.value = harmonic;
          overtone.connect(overtoneGain);
          overtoneGain.connect(gain);
          overtone.start(start);
          overtone.stop(start + duration + 0.02);
        }
      };

      const type = normalizeTimerSoundType(soundType);
      if (type === 'classic-beep') {
        [0, 0.22, 0.44].forEach((at) => tone({ freq: 880, at, duration: 0.17, type: 'square', volume: 0.55, harmonic: 0 }));
      } else if (type === 'whistle') {
        tone({ freq: 1650, endFreq: 2350, at: 0, duration: 0.28, type: 'sine', volume: 0.8, harmonic: 0.12 });
        tone({ freq: 1900, endFreq: 2600, at: 0.34, duration: 0.42, type: 'sine', volume: 0.85, harmonic: 0.12 });
      } else if (type === 'chime') {
        [1318.51, 1567.98, 1975.53, 2637.02].forEach((freq, i) => {
          tone({ freq, at: i * 0.16, duration: 0.55, type: 'sine', volume: 0.72, harmonic: 0.35 });
        });
      } else if (type === 'alarm') {
        [740, 988, 740, 988, 740, 1174.66].forEach((freq, i) => {
          tone({ freq, at: i * 0.19, duration: 0.17, type: 'square', volume: 0.52, harmonic: 0.08 });
        });
      } else {
        [1046.5, 1318.51, 1567.98].forEach((freq, i) => {
          tone({ freq, at: i * 0.24, duration: 0.24, type: 'triangle', volume: 0.9, harmonic: 0.28 });
        });
      }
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
