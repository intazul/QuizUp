export type HapticPattern =
  | 'tap'
  | 'flip'
  | 'select'
  | 'success'
  | 'combo'
  | 'freeze'
  | 'error'
  | 'rating'
  | 'complete'
  | 'fever'
  | 'chest'
  | 'wheel'
  | 'bossHit'
  | 'shield';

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
  fever: [14, 18, 14, 18, 30],
  chest: [15, 30, 20, 30, 35],
  wheel: [8, 15, 8],
  bossHit: [18, 20, 24],
  shield: [12, 25, 18],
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
    } else if (pattern === 'freeze' || pattern === 'shield') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (pattern === 'bossHit') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (pattern === 'combo' || pattern === 'success' || pattern === 'fever') {
      const pitchBoost = Math.min(10, Math.max(0, comboCount - 1)) * 38;
      osc.type = 'sine';
      osc.frequency.setValueAtTime((pattern === 'fever' ? 660 : 520) + pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime((pattern === 'fever' ? 990 : 780) + pitchBoost, now + 0.08);
      gain.gain.setValueAtTime(0.038, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (pattern === 'complete' || pattern === 'chest') {
      const notes = pattern === 'chest' ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        if (!audioCtx) return;
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now + idx * 0.055);
        g.gain.setValueAtTime(0.032, now + idx * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(now + idx * 0.055);
        o.stop(now + idx * 0.055 + 0.19);
      });
    } else if (pattern === 'wheel') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.035);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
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
