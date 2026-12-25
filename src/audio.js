// ============================================================================
// 꼬룡이 픽셀 플로우 3D — V3.0.0 Calm Focus Ambient BGM + Clean 1-Tap ASMR Audio
// (집중을 깨는 3겹 잡음 제거 · Voice Cap 적용 · 86 BPM 미니멀 펠트 피아노/칼림바 BGM)
// ============================================================================
(function () {
  "use strict";

  // Gentle warm musical pentatonic pitch steps for calm addictive 1-tap ASMR
  const ASMR_POP_RATES = [
    0.92, 0.98, 1.04, 1.10, 1.17, 1.24,
    1.31, 1.39, 1.47, 1.56, 1.65, 1.74,
  ];
  const PENTATONIC_HZ = [
    440.0, 493.88, 554.37, 659.25, 739.99,
    880.0, 987.77, 1108.73, 1318.51, 1479.98,
    1760.0, 1975.53,
  ];

  class KPFAudio {
    constructor(audioCfg = {}, juiceCfg = {}) {
      this.audioCfg = audioCfg || {};
      this.juiceCfg = juiceCfg || {};
      this.enabled = this.audioCfg.enabled !== false;
      this.bgmEnabled = this.audioCfg.bgmEnabled !== false;
      this.sfxEnabled = this.audioCfg.sfxEnabled !== false;
      this.masterVolume = this.audioCfg.masterVolume != null ? this.audioCfg.masterVolume : 0.78;
      this.bgmVolume = this.audioCfg.bgmVolume != null ? this.audioCfg.bgmVolume : 0.22;
      this.bgmDuckVolume = this.audioCfg.bgmDuckVolume != null ? this.audioCfg.bgmDuckVolume : 0.07;
      this.assetUrls = this.audioCfg.assets || {};
      this.vols = this.juiceCfg.sfxVolumes || {};
      this.maxPops = this.juiceCfg.maxSimultaneousPops != null ? this.juiceCfg.maxSimultaneousPops : 4;

      this.bgmMuted = false;
      this.sfxMuted = false;
      this.muted = false;
      this.ctx = null;
      this.sfxGain = null;
      this.bgmGain = null;
      this.bgmSource = null;
      this.bgmPlaying = false;
      this.activeBgmKey = "puzzle_bgm_focus";
      this.buffers = new Map();
      this.loadingStarted = false;
      this.activePopVoices = 0;

      this.lastPopMs = 0;
      this.lastImpactMs = 0;
      this.lastShootMs = 0;
      this.lastRevealMs = 0;
      this.lastHapticMs = 0;
      this.dangerLevel = 0;
    }

    _vol(key, fallback) {
      const v = this.vols[key] != null ? this.vols[key] : fallback;
      return Math.max(0, Math.min(1.6, v));
    }

    unlock() {
      if (!this.enabled) return;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
          this.ctx = new AC();
          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = (this.sfxMuted || this.muted) ? 0 : this.masterVolume;
          this.sfxGain.connect(this.ctx.destination);

          this.bgmGain = this.ctx.createGain();
          this.bgmGain.gain.value = (this.bgmMuted || this.muted) ? 0 : this.bgmVolume * this.masterVolume;
          this.bgmGain.connect(this.ctx.destination);
        } catch (_) {
          return;
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.loadingStarted) {
        this.loadingStarted = true;
        this._preloadAssets();
      } else if (this.bgmEnabled && !this.bgmPlaying && this.buffers.has(this.activeBgmKey)) {
        this._startBgm(this.activeBgmKey);
      }
    }

    _preloadAssets() {
      if (!this.ctx) return;
      for (const [key, url] of Object.entries(this.assetUrls)) {
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
          .then((buf) => {
            if (!buf) return;
            this.buffers.set(key, buf);
            if (key === this.activeBgmKey && this.bgmEnabled && !this.bgmPlaying) {
              this._startBgm(this.activeBgmKey);
            }
          })
          .catch(() => {});
      }
    }

    setWorldBgm() {
      // V3.0.0: Keep steady serene minimal focus BGM across all worlds so thinking is never interrupted!
      if (this.bgmEnabled && this.ctx && !this.bgmPlaying && this.buffers.has(this.activeBgmKey)) {
        this._startBgm(this.activeBgmKey);
      }
    }

    _startBgm(key = "puzzle_bgm_focus") {
      if (!this.ctx || !this.bgmGain) return;
      const buf = this.buffers.get(key) || this.buffers.get("puzzle_bgm_focus");
      if (!buf) return;
      try {
        if (this.bgmSource) {
          try { this.bgmSource.stop(); } catch (_) {}
          this.bgmSource = null;
          this.bgmPlaying = false;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(this.bgmGain);
        const now = this.ctx.currentTime;
        const targetVol = (this.bgmMuted || this.muted) ? 0 : this.bgmVolume * this.masterVolume;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(0.001, now);
        this.bgmGain.gain.linearRampToValueAtTime(targetVol, now + 0.9);
        src.start(now);
        this.bgmSource = src;
        this.bgmPlaying = true;
      } catch (_) {}
    }

    _duckBgm(holdSec = 1.0) {
      if (!this.ctx || !this.bgmGain || !this.bgmPlaying || this.bgmMuted || this.muted) return;
      const now = this.ctx.currentTime;
      const full = this.bgmVolume * this.masterVolume;
      const duck = this.bgmDuckVolume * this.masterVolume;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
      this.bgmGain.gain.linearRampToValueAtTime(duck, now + 0.08);
      this.bgmGain.gain.setValueAtTime(duck, now + holdSec);
      this.bgmGain.gain.linearRampToValueAtTime(full, now + holdSec + 0.6);
    }

    _syncGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.sfxGain) {
        this.sfxGain.gain.cancelScheduledValues(now);
        this.sfxGain.gain.setValueAtTime((this.sfxMuted || this.muted) ? 0 : this.masterVolume, now);
      }
      if (this.bgmGain) {
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime((this.bgmMuted || this.muted) ? 0 : this.bgmVolume * this.masterVolume, now);
      }
    }

    toggleBgm() {
      this.bgmMuted = !this.bgmMuted;
      this._syncGains();
      return this.bgmMuted;
    }

    toggleSfx() {
      this.sfxMuted = !this.sfxMuted;
      this._syncGains();
      return this.sfxMuted;
    }

    toggleMute() {
      this.muted = !this.muted;
      this.bgmMuted = this.muted;
      this.sfxMuted = this.muted;
      this._syncGains();
      return this.muted;
    }

    _canPlaySfx() {
      return this.enabled && this.sfxEnabled && !this.sfxMuted && !this.muted && this.ctx && this.ctx.state === "running";
    }

    _haptic(pattern) {
      if (!this.juiceCfg.hapticEnabled) return;
      if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
      const ms = performance.now();
      if (typeof pattern === "number" && ms - this.lastHapticMs < 35) return;
      this.lastHapticMs = ms;
      try { navigator.vibrate(pattern); } catch (_) {}
    }

    _playBuffer(key, gainVal, rate = 1.0, delaySec = 0, isPopVoice = false) {
      if (gainVal <= 0.001) return true;
      const buf = this.buffers.get(key);
      if (!buf || !this.ctx || !this.sfxGain) return false;
      if (isPopVoice && this.activePopVoices >= this.maxPops) return true;
      const now = this.ctx.currentTime + delaySec;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(Math.max(0.5, Math.min(2.2, rate)), now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, now);
      src.connect(g).connect(this.sfxGain);
      if (isPopVoice) {
        this.activePopVoices += 1;
        src.onended = () => { this.activePopVoices = Math.max(0, this.activePopVoices - 1); };
      }
      src.start(now);
      return true;
    }

    playLaunch() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("launch", 0.34);
      if (v <= 0.001) return;
      this._haptic(8);
      this._playBuffer("asmr_pop_clean", v, 1.22);
    }

    playBoarding() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("boarding", 0.32);
      if (v <= 0.001) return;
      this._playBuffer("boarding_chime", v, 1.0);
    }

    setDangerLevel(level = 0) {
      const next = level >= 5 ? 5 : level >= 4 ? 4 : 0;
      if (this.dangerLevel === next) return;
      this.dangerLevel = next;
      if (!this.ctx || !this.bgmSource || !this.bgmPlaying) return;
      const r4 = this.audioCfg.bgmDangerRate4 != null ? this.audioCfg.bgmDangerRate4 : 1.06;
      const r5 = this.audioCfg.bgmDangerRate5 != null ? this.audioCfg.bgmDangerRate5 : 1.12;
      const targetRate = next === 5 ? r5 : next === 4 ? r4 : 1.0;
      try {
        const now = this.ctx.currentTime;
        this.bgmSource.playbackRate.cancelScheduledValues(now);
        this.bgmSource.playbackRate.setValueAtTime(this.bgmSource.playbackRate.value, now);
        this.bgmSource.playbackRate.linearRampToValueAtTime(targetRate, now + 0.35);
      } catch (_) {}
    }

    playShoot() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("shoot", 0.22);
      if (v <= 0.001) return;
      const ms = performance.now();
      if (ms - this.lastShootMs < 30) return;
      this.lastShootMs = ms;
      if (this._playBuffer("shoot_toy", v, 1.24 + Math.random() * 0.14)) return;
      // Crisp WebAudio "슝/탁" fallback pluck
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
      gain.gain.setValueAtTime(v * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    playHitImpact(comboStep = 0) {
      if (!this._canPlaySfx()) return;
      const v = this._vol("impact", 0.0);
      if (v <= 0.001) return; // V3.0.0: Clean single-pop clarity instead of 3-layer overlapping clutter!
      const ms = performance.now();
      if (ms - this.lastImpactMs < 30) return;
      this.lastImpactMs = ms;
      this._playBuffer("hit_wood", v, 0.96 + Math.min(8, comboStep) * 0.03);
    }

    // Juicy viral ASMR pop ("팡/촥 — 따-다-다-닥!") with pitch escalation + warm combo harmonic shimmer!
    playPixelPop(comboStep = 0) {
      if (!this._canPlaySfx()) return;
      const ms = performance.now();
      const minGap = this.juiceCfg.hitMinGapMs != null ? this.juiceCfg.hitMinGapMs : 18;
      if (ms - this.lastPopMs < Math.max(14, minGap)) return;
      this.lastPopMs = ms;

      const v = this._vol("pop", 0.66);
      const maxSteps = this.juiceCfg.hitMaxPitchSteps != null ? this.juiceCfg.hitMaxPitchSteps : 12;
      const clampedStep = Math.min(maxSteps, Math.max(0, comboStep));
      const idx = Math.min(ASMR_POP_RATES.length - 1, clampedStep);
      const stepPitch = this.juiceCfg.hitPitchStep != null ? this.juiceCfg.hitPitchStep : 0.055;
      const rate = 0.94 + clampedStep * stepPitch;
      const gainBoost = Math.min(1.24, 1.0 + clampedStep * 0.022);
      this._haptic(this.juiceCfg.hapticHitMs != null ? this.juiceCfg.hapticHitMs : 7);

      const played = this._playBuffer("asmr_pop_clean", v * gainBoost, rate, 0, true)
        || this._playBuffer("pop_jelly", v * 0.85 * gainBoost, rate, 0, true);

      // Subtle ascending crystalline harmonic shimmer on 3+ combos (pure ASMR dopamine!)
      const shimmerBase = this.juiceCfg.comboShimmerGain != null ? this.juiceCfg.comboShimmerGain : 0.16;
      if (!played || (clampedStep >= 2 && shimmerBase > 0.001)) {
        const now = this.ctx.currentTime;
        const freq = PENTATONIC_HZ[idx];
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        const gPeak = played ? v * shimmerBase * Math.min(1.4, 0.7 + clampedStep * 0.08) : v * 0.38;
        gain.gain.setValueAtTime(gPeak, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.12);
      }
    }

    // Sparkling "짠/반짝" reward chime when inner layer pops open!
    playLayerReveal() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("layerReveal", 0.44);
      if (v <= 0.001) return;
      const ms = performance.now();
      const gap = this.juiceCfg.revealChimeMinGapMs != null ? this.juiceCfg.revealChimeMinGapMs : 180;
      if (ms - this.lastRevealMs < gap) return;
      this.lastRevealMs = ms;
      const now = this.ctx.currentTime;
      [880, 1318.51].forEach((freq, i) => {
        const t = now + i * 0.045;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(v * 0.24, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.20);
      });
    }

    playIceCrack() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("iceCrack", 0.58);
      this._haptic(12);
      if (this._playBuffer("ice_crack", v, 0.96 + Math.random() * 0.12)) return;
      this.playPixelPop(4);
    }

    playKeyUnlock() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("keyUnlock", 0.66);
      this._haptic([14, 30, 22]);
      this._duckBgm(0.75);
      if (this._playBuffer("key_unlock", v, 1.0)) return;
      this.playBooster();
    }

    playCoverPeel() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("iceCrack", 0.56);
      this._haptic(10);
      if (this._playBuffer("asmr_pop_clean", v * 1.05, 1.38)) return;
      this.playPixelPop(5);
    }

    playBombExplode() {
      if (!this._canPlaySfx()) return;
      this._haptic([40, 35, 65]);
      this._duckBgm(1.1);
      this._playBuffer("line_clear_boom", this._vol("lineBoom", 0.65), 0.72);
    }

    playSpreadGrow() {
      if (!this._canPlaySfx()) return;
      this._haptic([14, 24, 14]);
      this._playBuffer("oops_boing", this._vol("oops", 0.40), 0.85);
    }

    playSpecialBlast() {
      if (!this._canPlaySfx()) return;
      this._haptic(20);
      this._playBuffer("firework_pop", this._vol("firework", 0.55), 1.05);
    }

    playBossHit() {
      if (!this._canPlaySfx()) return;
      this._haptic(12);
      this._playBuffer("hit_wood", this._vol("iceCrack", 0.54), 0.86 + Math.random() * 0.12);
    }

    playLineClear() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("lineBoom", 0.52);
      this._haptic(this.juiceCfg.hapticLineClearMs != null ? this.juiceCfg.hapticLineClearMs : 22);
      this._duckBgm(0.8);
      this._playBuffer("line_clear_boom", v, 1.0);
    }

    playDangerBeep(isCritical = false) {
      if (!this._canPlaySfx()) return;
      const v = this._vol("dangerBeep", 0.36) * (isCritical ? 1.15 : 0.85);
      if (this._playBuffer("danger_beep", v, isCritical ? 1.14 : 1.0)) {
        if (isCritical) this._playBuffer("danger_beep", v * 0.85, 1.24, 0.12);
      }
    }

    playUnitClear() {
      if (!this._canPlaySfx()) return;
      const v = this._vol("unitClear", 0.34);
      this._playBuffer("boarding_chime", v, 1.18);
    }

    playSlotPark(isDanger = false) {
      if (!this._canPlaySfx()) return;
      if (isDanger) {
        this.playDangerBeep(false);
        return;
      }
      this._playBuffer("hit_wood", this._vol("slotPark", 0.28), 0.78);
    }

    playOops() {
      if (!this._canPlaySfx()) return;
      this._duckBgm(0.7);
      this._playBuffer("oops_boing", this._vol("oops", 0.44), 1.0);
    }

    playError() {
      if (!this._canPlaySfx()) return;
      this._playBuffer("hit_wood", this._vol("oops", 0.26) * 0.65, 0.65);
    }

    playBooster() {
      if (!this._canPlaySfx()) return;
      this._playBuffer("key_unlock", this._vol("booster", 0.46), 1.08);
    }

    playFirework() {
      if (!this._canPlaySfx()) return;
      this._playBuffer("firework_pop", this._vol("firework", 0.48), 0.94 + Math.random() * 0.2);
    }

    playVictory() {
      if (!this._canPlaySfx()) return;
      this.setDangerLevel(0);
      this._haptic(this.juiceCfg.hapticVictoryPattern || [18, 45, 28, 45, 42]);
      this._duckBgm(2.2);
      const v = this._vol("victory", 0.68);
      this._playBuffer("victory_fanfare", v, 1.0);
      // Warm lush Major-9th satisfaction chord layered cleanly under the fanfare!
      const now = this.ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66]; // Cmaj9
      chord.forEach((freq, i) => {
        const t = now + i * 0.04;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(v * 0.14, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.88);
      });
    }

    getDebugStatus() {
      return {
        unlocked: !!(this.ctx && this.ctx.state === "running"),
        ctxState: this.ctx ? this.ctx.state : "none",
        loadedCount: this.buffers.size,
        loadedKeys: Array.from(this.buffers.keys()).sort(),
        bgmPlaying: this.bgmPlaying,
        activeBgmKey: this.activeBgmKey,
        bgmMuted: this.bgmMuted,
        sfxMuted: this.sfxMuted,
        muted: this.muted,
      };
    }
  }

  window.KPFAudio = KPFAudio;
})();
