export type HapticPattern =
  | 'tap'
  | 'flip'
  | 'select'
  | 'success'
  | 'combo'
  | 'freeze'
  | 'error'
  | 'rating'
  | 'complete';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  flip: [7, 18, 10],
  select: 10,
  success: [10, 24, 18],
  combo: [12, 20, 14, 20, 22],
  freeze: [15, 30, 15],
  error: [22, 28, 22],
  rating: 14,
  complete: [12, 24, 12, 24, 28],
};

let audioCtx: AudioContext | null = null;

function playTactileClick(pattern: HapticPattern, comboCount = 1) {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    if (pattern === 'error') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.065);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (pattern === 'freeze') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (pattern === 'combo' || pattern === 'success') {
      const pitchBoost = Math.min(8, Math.max(0, comboCount - 1)) * 38;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 + pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime(780 + pitchBoost, now + 0.06);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (pattern === 'complete') {
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        if (!audioCtx) return;
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now + idx * 0.055);
        g.gain.setValueAtTime(0.03, now + idx * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(now + idx * 0.055);
        o.stop(now + idx * 0.055 + 0.17);
      });
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pattern === 'flip' ? 380 : 440, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.02);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.026);
    }
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function triggerHaptic(
  pattern: HapticPattern,
  options: { hapticsEnabled: boolean; soundEnabled: boolean; comboCount?: number }
) {
  if (options.hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(PATTERNS[pattern]);
    } catch {
      // Ignore unsupported vibration calls
    }
  }
  if (options.soundEnabled) {
    playTactileClick(pattern, options.comboCount);
  }
}
