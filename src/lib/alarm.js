const NOTES = [523.25, 659.25, 783.99, 1046.5];
const NOTE_OFFSETS = [0, 0.44, 0.88, 1.36];
const CYCLES = 4;
const CYCLE_GAP = 4.8;

export function createChime() {
  let audio = null;
  let master = null;
  let timers = [];
  let stopped = false;

  function ensureContext() {
    if (audio) return audio;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    audio = new AudioCtor();
    master = audio.createGain();
    master.gain.value = 0.85;
    master.connect(audio.destination);
    return audio;
  }

  function tone(frequency, startAt, duration, peak) {
    const osc = audio.createOscillator();
    const shimmer = audio.createOscillator();
    const shimmerGain = audio.createGain();
    const envelope = audio.createGain();

    osc.type = 'sine';
    osc.frequency.value = frequency;
    shimmer.type = 'triangle';
    shimmer.frequency.value = frequency * 2;
    shimmerGain.gain.value = 0.08;

    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(peak, startAt + 0.05);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(envelope);
    shimmer.connect(shimmerGain).connect(envelope);
    envelope.connect(master);

    osc.start(startAt);
    shimmer.start(startAt);
    osc.stop(startAt + duration + 0.08);
    shimmer.stop(startAt + duration + 0.08);
  }

  async function unlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') await ctx.resume();
    } catch {
      // The alarm will try again when the browser allows audio.
    }
  }

  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  }

  function ring() {
    const ctx = ensureContext();
    if (!ctx) return;
    stopped = false;
    clearTimers();
    unlock();
    if (master) master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.04);

    for (let cycle = 0; cycle < CYCLES; cycle += 1) {
      const id = window.setTimeout(() => {
        if (stopped || !audio) return;
        const start = audio.currentTime + 0.04;
        NOTES.forEach((frequency, index) => {
          tone(frequency, start + NOTE_OFFSETS[index], 2.6, index === 3 ? 0.1 : 0.13);
        });
      }, cycle * CYCLE_GAP * 1000);
      timers.push(id);
    }
  }

  function stop() {
    stopped = true;
    clearTimers();
    if (audio && master) {
      master.gain.cancelScheduledValues(audio.currentTime);
      master.gain.setTargetAtTime(0.0001, audio.currentTime, 0.05);
    }
  }

  function dispose() {
    stop();
    if (audio) {
      audio.close().catch(() => {});
      audio = null;
      master = null;
    }
  }

  return { unlock, ring, stop, dispose };
}
