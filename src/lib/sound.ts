// Subtle synthesized Web Audio chimes — zero external audio files, offline-safe

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function getAudioContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') {
    return null;
  }
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) {
    return null;
  }
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Ignore autoplay restrictions
    });
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  durationSec: number,
  volume = 0.045,
  delaySec = 0,
  type: OscillatorType = 'sine'
) {
  if (!soundEnabled) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Silent fallback
  }
}

export function playListenStartChime() {
  playTone(520, 0.11, 0.032, 0);
  playTone(680, 0.12, 0.028, 0.06);
}

export function playSaveSuccessChime(isIncome = false) {
  if (isIncome) {
    playTone(523.25, 0.14, 0.04, 0);
    playTone(659.25, 0.14, 0.04, 0.07);
    playTone(783.99, 0.22, 0.045, 0.14);
  } else {
    playTone(587.33, 0.13, 0.04, 0);
    playTone(880, 0.2, 0.038, 0.075);
  }
}

export function playUndoChime() {
  playTone(460, 0.12, 0.03, 0);
  playTone(340, 0.16, 0.028, 0.07);
}
