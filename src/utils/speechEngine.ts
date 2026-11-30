export type VoiceAccent = 'en-US' | 'en-GB';
export type SpeechSpeed = 1.0 | 0.7 | 0.65;

export interface SpeakOptions {
  text: string;
  accent: VoiceAccent;
  rate: SpeechSpeed;
  voiceURI?: string | null;
  repeatTwice?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI?: string;
  localService?: boolean;
}

const KNOWN_MALE_VOICE_PATTERN =
  /\b(male|guy|andrew|brian|christopher|eric|davis|david|mark|steffan|roger|ryan|george|thomas|daniel|alex|arthur|oliver|malcolm|aaron|fred|ralph|bruce|reed|matthew|joey|justin|tom|evan|nathan|jamie|gordon|lee|rishi|james|william|liam|connor|wayne|sam|jacob|tony|brandon|jason)\b/i;

const KNOWN_FEMALE_VOICE_PATTERN =
  /\b(female|samantha|victoria|karen|fiona|moira|tessa|zira|hazel|susan|aria|jenny|michelle|sara|ava|allison|sonia|libby|mia|serena|kate|martha|kathy|nicky|emily|claire|natasha|clara|emma|olivia|cora|elizabeth|jane|nancy|monica|google us english)\b/i;

const HIGH_QUALITY_PATTERN = /\b(natural|neural|online|enhanced|premium|google)\b/i;

/**
 * Pure ranking function that strongly prioritizes genuine male English voices
 * matching the requested accent, then any male English voice, and actively
 * penalizes female voices so speech consistently uses a male speaker.
 */
export function scoreMaleVoice(voice: VoiceLike, preferredAccent: VoiceAccent): number {
  const lang = voice.lang.toLowerCase().replace('_', '-');
  if (!lang.startsWith('en')) {
    return -1000;
  }

  const name = voice.name;
  const isMale = KNOWN_MALE_VOICE_PATTERN.test(name);
  const isFemale = KNOWN_FEMALE_VOICE_PATTERN.test(name) && !/\bmale\b/i.test(name);
  const isExactAccent = lang === preferredAccent.toLowerCase();
  const isHighQuality = HIGH_QUALITY_PATTERN.test(name);

  let score = 0;

  if (isMale) {
    score += 500;
  } else if (isFemale) {
    score -= 400;
  } else {
    // Unknown gender English voice
    score += 20;
  }

  if (isExactAccent) {
    score += 120;
  } else if (lang === 'en-gb' || lang === 'en-us') {
    score += 60;
  }

  if (isHighQuality) {
    score += 45;
  }

  if (voice.localService) {
    score += 10;
  }

  return score;
}

export function isConfirmedMaleVoice(voice: VoiceLike | null | undefined): boolean {
  if (!voice) return false;
  return KNOWN_MALE_VOICE_PATTERN.test(voice.name) &&
    !(KNOWN_FEMALE_VOICE_PATTERN.test(voice.name) && !/\bmale\b/i.test(voice.name));
}

export function pickBestMaleVoiceFromList<T extends VoiceLike>(
  voices: readonly T[],
  accent: VoiceAccent,
  preferredVoiceURI?: string | null
): T | null {
  if (voices.length === 0) return null;

  if (preferredVoiceURI) {
    const explicit = voices.find(
      (v) => v.voiceURI === preferredVoiceURI || v.name === preferredVoiceURI
    );
    if (explicit) return explicit;
  }

  const englishVoices = voices.filter((v) =>
    v.lang.toLowerCase().replace('_', '-').startsWith('en')
  );
  if (englishVoices.length === 0) return voices[0] ?? null;

  let best = englishVoices[0];
  let bestScore = scoreMaleVoice(best, accent);

  for (let i = 1; i < englishVoices.length; i += 1) {
    const candidate = englishVoices[i];
    const candidateScore = scoreMaleVoice(candidate, accent);
    if (candidateScore > bestScore) {
      best = candidate;
      bestScore = candidateScore;
    }
  }

  return best;
}

class SpeechEngine {
  private activeSessionId = 0;
  private activeTimer: number | null = null;
  private voicesCache: SpeechSynthesisVoice[] = [];
  private listeners = new Set<() => void>();
  private unlocked = false;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.refreshVoices();
      });
    }
  }

  private refreshVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loaded = window.speechSynthesis.getVoices();
    if (loaded.length > 0) {
      this.voicesCache = loaded;
      this.listeners.forEach((cb) => cb());
    }
  }

  public subscribeVoices(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  private getVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    return this.voicesCache.length > 0
      ? this.voicesCache
      : window.speechSynthesis.getVoices();
  }

  public getAvailableMaleVoices(): SpeechSynthesisVoice[] {
    const voices = this.getVoices();
    return voices
      .filter((v) => v.lang.toLowerCase().startsWith('en') && isConfirmedMaleVoice(v))
      .sort((a, b) => scoreMaleVoice(b, 'en-US') - scoreMaleVoice(a, 'en-US'));
  }

  public pickBestVoice(
    accent: VoiceAccent,
    preferredVoiceURI?: string | null
  ): SpeechSynthesisVoice | null {
    return pickBestMaleVoiceFromList(this.getVoices(), accent, preferredVoiceURI);
  }

  /**
   * Unlocks window.speechSynthesis on mobile browsers (iOS Safari / Android Chrome)
   * on the first user tap/gesture without producing audible output.
   */
  public unlock(): void {
    if (this.unlocked || !this.isSupported()) return;
    this.unlocked = true;
    try {
      this.refreshVoices();
      window.speechSynthesis.resume();
      if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
        const primer = new SpeechSynthesisUtterance('');
        primer.volume = 0;
        primer.rate = 10;
        primer.lang = 'en-US';
        window.speechSynthesis.speak(primer);
      }
    } catch {
      // Ignore unlock failures on restricted/headless environments
    }
  }

  public cancel(): void {
    this.activeSessionId += 1;
    if (this.activeTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors in restricted environments
      }
    }
  }

  public speak(options: SpeakOptions): void {
    const {
      text,
      accent,
      rate,
      voiceURI = null,
      repeatTwice = false,
      onStart,
      onEnd,
    } = options;
    this.cancel();

    const sessionId = this.activeSessionId;
    const totalPlays = repeatTwice ? 2 : 1;

    const finish = () => {
      if (this.activeSessionId !== sessionId) return;
      onEnd?.();
    };

    const estimatedDurationMs = Math.max(
      900,
      Math.min(5500, Math.round((text.length * 68) / rate))
    );

    const playIteration = (iteration: number) => {
      if (this.activeSessionId !== sessionId) return;

      const scheduleNextOrDone = () => {
        if (this.activeSessionId !== sessionId) return;
        if (iteration + 1 < totalPlays) {
          this.activeTimer = window.setTimeout(() => {
            playIteration(iteration + 1);
          }, 550);
        } else {
          finish();
        }
      };

      if (!this.isSupported()) {
        if (iteration === 0) onStart?.();
        this.activeTimer = window.setTimeout(scheduleNextOrDone, estimatedDurationMs);
        return;
      }

      let settled = false;
      const settleOnce = () => {
        if (settled || this.activeSessionId !== sessionId) return;
        settled = true;
        if (this.activeTimer !== null) {
          window.clearTimeout(this.activeTimer);
          this.activeTimer = null;
        }
        scheduleNextOrDone();
      };

      try {
        const utterance = new SpeechSynthesisUtterance(text);
        const chosenVoice = this.pickBestVoice(accent, voiceURI);

        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang || accent;
        } else {
          utterance.lang = accent;
        }

        utterance.rate = rate;
        // Natural resonant male pitch for confirmed male voices; deeper pitch shift
        // if a constrained browser only exposes a generic/female fallback voice.
        utterance.pitch = isConfirmedMaleVoice(chosenVoice) ? 0.92 : 0.76;

        utterance.onstart = () => {
          if (this.activeSessionId === sessionId && iteration === 0) {
            onStart?.();
          }
        };
        utterance.onend = settleOnce;
        utterance.onerror = settleOnce;

        if (iteration === 0) {
          onStart?.();
        }

        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utterance);

        // Safety timeout in case a headless browser never fires onend
        this.activeTimer = window.setTimeout(settleOnce, estimatedDurationMs + 1400);
      } catch {
        if (iteration === 0) onStart?.();
        this.activeTimer = window.setTimeout(settleOnce, estimatedDurationMs);
      }
    };

    playIteration(0);
  }
}

export const speechEngine = new SpeechEngine();
