let audioContext: AudioContext | null = null;
let unlocked = false;

function getContext(): AudioContext | null {
  const Ctor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContext) audioContext = new Ctor();
  return audioContext;
}

export async function unlockAudio(): Promise<void> {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (!unlocked) {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    unlocked = true;
  }
}

function tone(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  gainValue: number,
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export async function playSuccessChime(muted: boolean): Promise<void> {
  if (muted) return;
  await unlockAudio();
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  tone(ctx, 523.25, now, 0.16, 0.12);
  tone(ctx, 659.25, now + 0.12, 0.16, 0.12);
  tone(ctx, 783.99, now + 0.24, 0.28, 0.14);
}

export async function playTryAgainTone(muted: boolean): Promise<void> {
  if (muted) return;
  await unlockAudio();
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  tone(ctx, 392, now, 0.14, 0.08);
  tone(ctx, 349.23, now + 0.12, 0.18, 0.08);
}

export async function playMiniGameSound(
  kind: 'jump' | 'star' | 'shoot' | 'hit' | 'unlock',
  muted: boolean,
): Promise<void> {
  if (muted) return;
  await unlockAudio();
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  if (kind === 'jump') tone(ctx, 520, now, 0.1, 0.08);
  if (kind === 'star') {
    tone(ctx, 784, now, 0.1, 0.09);
    tone(ctx, 988, now + 0.08, 0.12, 0.09);
  }
  if (kind === 'shoot') tone(ctx, 660, now, 0.06, 0.05);
  if (kind === 'hit') tone(ctx, 220, now, 0.16, 0.08);
  if (kind === 'unlock') {
    tone(ctx, 523.25, now, 0.12, 0.1);
    tone(ctx, 659.25, now + 0.1, 0.12, 0.1);
    tone(ctx, 783.99, now + 0.2, 0.2, 0.12);
  }
}
