/**
 * AudioNarrator
 * Reliable pre-recorded M4A narration playback with autoplay-unlock,
 * replay/mute controls, and graceful speechSynthesis fallback.
 */

export class AudioNarrator {
  constructor({ onStateChange } = {}) {
    this.onStateChange = onStateChange || (() => {});
    this.audio = new Audio();
    this.audio.preload = 'auto';

    this.isMuted = false;
    this.isPlaying = false;
    this.hasFinished = true;
    this.currentSrc = null;
    this._loadedSrc = null;
    this.currentFallbackText = '';
    this.unlocked = false;
    this._playToken = 0;

    this.audio.addEventListener('playing', () => {
      this.isPlaying = true;
      this.hasFinished = false;
      this._emit();
    });

    this.audio.addEventListener('ended', () => {
      this.isPlaying = false;
      this.hasFinished = true;
      this._emit();
    });

    this.audio.addEventListener('pause', () => {
      if (!this.audio.ended) {
        this.isPlaying = false;
        this._emit();
      }
    });

    this.audio.addEventListener('error', () => {
      this.isPlaying = false;
      // Fall back to speechSynthesis if M4A fails to load
      if (this.currentFallbackText && !this.isMuted) {
        this._speakFallback(this.currentFallbackText);
      } else {
        this.hasFinished = true;
        this._emit();
      }
    });
  }

  _emit() {
    this.onStateChange({
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      hasFinished: this.hasFinished
    });
  }

  /**
   * Call inside a user click/tap handler so subsequent hands-free audio.play()
   * calls are permitted by browser autoplay policies (Safari/iOS/Chrome).
   */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      // Silent 1-frame WAV data URI prime
      const prevMuted = this.audio.muted;
      this.audio.muted = true;
      this.audio.src =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      const p = this.audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.audio.pause();
          this.audio.muted = prevMuted;
        }).catch(() => {
          this.audio.muted = prevMuted;
        });
      } else {
        this.audio.muted = prevMuted;
      }
    } catch {
      // Ignore unlock errors
    }
  }

  async play(src, fallbackText = '') {
    this.stop();
    const token = ++this._playToken;
    this.currentSrc = src;
    this.currentFallbackText = fallbackText;

    if (this.isMuted) {
      this.isPlaying = false;
      this.hasFinished = true;
      this._emit();
      return;
    }

    if (!src) {
      this._speakFallback(fallbackText);
      return;
    }

    this.hasFinished = false;
    this.isPlaying = true;
    this._emit();

    try {
      this.audio.muted = false;
      if (this._loadedSrc === src && this.audio.readyState >= 1) {
        this.audio.currentTime = 0;
      } else {
        this._loadedSrc = src;
        this.audio.src = src;
      }
      await this.audio.play();
      if (token !== this._playToken) {
        this.audio.pause();
      }
    } catch {
      if (token !== this._playToken) return;
      this._speakFallback(fallbackText);
    }
  }

  replay() {
    if (!this.currentSrc && !this.currentFallbackText) return;
    if (this.isMuted) {
      this.isMuted = false;
    }
    this.play(this.currentSrc, this.currentFallbackText);
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stop(true);
    } else if (this.currentSrc || this.currentFallbackText) {
      this.play(this.currentSrc, this.currentFallbackText);
    } else {
      this._emit();
    }
    return this.isMuted;
  }

  stop(markFinished = true) {
    this._playToken++;
    try {
      this.audio.pause();
      this.audio.currentTime = 0;
    } catch {
      // Ignore
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.isPlaying = false;
    if (markFinished) {
      this.hasFinished = true;
    }
    this._emit();
  }

  _speakFallback(text) {
    if (!text || this.isMuted || typeof window === 'undefined' || !window.speechSynthesis) {
      this.isPlaying = false;
      this.hasFinished = true;
      this._emit();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-IN';
      utter.rate = 0.96;

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        this.isPlaying = false;
        this.hasFinished = true;
        this._emit();
      };

      const safetyTimer = setTimeout(finish, 16000);

      utter.onstart = () => {
        if (settled) return;
        this.isPlaying = true;
        this.hasFinished = false;
        this._emit();
      };
      utter.onend = finish;
      utter.onerror = finish;

      this.isPlaying = true;
      this.hasFinished = false;
      this._emit();
      window.speechSynthesis.speak(utter);
    } catch {
      this.isPlaying = false;
      this.hasFinished = true;
      this._emit();
    }
  }
}
