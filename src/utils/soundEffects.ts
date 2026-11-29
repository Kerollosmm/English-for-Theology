/**
 * Synthesized Web Audio API sound effects for Smart Memorize arcade feedback.
 * Zero external audio assets required; safely no-ops in headless or restricted contexts.
 */

export const SFX_MUTED_STORAGE_KEY = 'st250-arcade-sfx-muted';

export function readSavedSfxMuted(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(SFX_MUTED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private muted = readSavedSfxMuted();

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore browser autoplay gate
      });
    }

    return this.ctx;
  }

  unlock() {
    this.getContext();
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startOffsetSec: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    peakGain = 0.08
  ) {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playTileTap() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, 540, 0, 0.055, 'triangle', 0.045);
  }

  playCorrect(comboMultiplier = 1) {
    const ctx = this.getContext();
    if (!ctx) return;
    const pitchLift = 1 + Math.min(3, Math.max(0, comboMultiplier - 1)) * 0.08;
    this.playTone(ctx, 523.25 * pitchLift, 0, 0.11, 'triangle', 0.075);
    this.playTone(ctx, 659.25 * pitchLift, 0.065, 0.16, 'sine', 0.08);
  }

  playComboLevelUp() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, 523.25, 0, 0.11, 'triangle', 0.07);
    this.playTone(ctx, 659.25, 0.075, 0.12, 'triangle', 0.075);
    this.playTone(ctx, 783.99, 0.15, 0.16, 'triangle', 0.08);
    this.playTone(ctx, 1046.5, 0.23, 0.24, 'sine', 0.09);
  }

  playWrong() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, 210, 0, 0.13, 'sawtooth', 0.055);
    this.playTone(ctx, 165, 0.09, 0.19, 'sawtooth', 0.05);
  }

  playRoundWin() {
    const ctx = this.getContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(ctx, freq, i * 0.085, 0.22, 'triangle', 0.08);
    });
  }

  /**
   * Subtle positive pop/ding for individual correct Quick Quiz answers.
   */
  playQuizCorrectPop() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, 587.33, 0, 0.08, 'triangle', 0.055); // D5 soft pop
    this.playTone(ctx, 880.0, 0.045, 0.15, 'sine', 0.06); // A5 bright ding
  }

  /**
   * 100% Perfect Score victory fanfare: bright C5 - E5 - G5 - C6 arpeggio
   * resolving into a warm harmonic major chord decay.
   */
  playQuizPerfectFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    const arpeggio = [
      { freq: 523.25, offset: 0, dur: 0.22 }, // C5
      { freq: 659.25, offset: 0.095, dur: 0.24 }, // E5
      { freq: 783.99, offset: 0.19, dur: 0.26 }, // G5
      { freq: 1046.5, offset: 0.29, dur: 0.62 }, // C6
    ];
    for (const note of arpeggio) {
      this.playTone(ctx, note.freq, note.offset, note.dur, 'triangle', 0.075);
      this.playTone(ctx, note.freq * 2, note.offset + 0.01, note.dur * 0.65, 'sine', 0.022);
    }
    // Warm sustained C-major chord shimmer at resolution
    this.playTone(ctx, 523.25, 0.3, 0.64, 'sine', 0.045);
    this.playTone(ctx, 659.25, 0.3, 0.64, 'sine', 0.04);
    this.playTone(ctx, 783.99, 0.3, 0.64, 'sine', 0.04);
  }

  /**
   * Score > 50% passed chime: crisp, positive two-tone success chime.
   */
  playQuizPassChime() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, 659.25, 0, 0.17, 'triangle', 0.065); // E5
    this.playTone(ctx, 987.77, 0.11, 0.36, 'sine', 0.075); // B5
    this.playTone(ctx, 1318.51, 0.12, 0.32, 'sine', 0.025); // E6 gentle overtone
  }

  /**
   * Score <= 50% supportive neutral tone: gentle, soft warm cadence.
   */
  playQuizRetryTone() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, 329.63, 0, 0.2, 'sine', 0.05); // E4
    this.playTone(ctx, 293.66, 0.13, 0.28, 'sine', 0.045); // D4
  }
}

export const soundEffects = new SoundEffectsEngine();
