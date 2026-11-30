let sharedAudioContext = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

/**
 * Memainkan bunyi chime dua nada yang lembut menggunakan Web Audio API.
 * Aman terhadap batasan autoplay browser (tidak melempar error ke console).
 */
export function playNotificationChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, startOffset: 0, duration: 0.16 }, // D5
      { freq: 880.0, startOffset: 0.11, duration: 0.24 }, // A5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = now + note.startOffset;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.06, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startAt);
      osc.stop(startAt + note.duration + 0.02);
    }
  } catch {
    // Abaikan pembatasan autoplay atau browser yang belum mendukung Web Audio API.
  }
}
