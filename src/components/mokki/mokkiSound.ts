// Tiny synthesized sound effects for the mökki. Muted along with the betting sounds.
import { isSoundEnabled } from "@/lib/sound";

let ctx: AudioContext | null = null;

/** Shared audio context (null when sound is muted or unsupported). */
export function mokkiAudio(): AudioContext | null {
  return audio();
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !isSoundEnabled()) return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = ctx ?? new Ctor();
  return ctx;
}

function knock(ac: AudioContext, at: number) {
  // Low wooden thump
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(220, at);
  osc.frequency.exponentialRampToValueAtTime(70, at + 0.12);
  gain.gain.setValueAtTime(0.5, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
  osc.connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + 0.17);

  // Short noise click for the hammer head
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.04), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const noise = ac.createBufferSource();
  noise.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1800;
  const ng = ac.createGain();
  ng.gain.value = 0.35;
  noise.connect(filter).connect(ng).connect(ac.destination);
  noise.start(at);
}

/** Three hammer knocks: a piece of the mökki is finished. */
export function playHammer() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime + 0.02;
  [0, 0.22, 0.44].forEach((d) => knock(ac, now + d));
}

/** Soft hiss of löyly hitting the kiuas. */
export function playLoyly() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime + 0.02;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.4), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 2500;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.25, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(now);
}

function tone(ac: AudioContext, freq: number, at: number, length: number, type: OscillatorType, volume: number) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** A two-bar humppa jingle: oom-pah bass and chords under a little accordion tune (Humppapommi). */
export function playHumppa() {
  const ac = audio();
  if (!ac) return;
  if (ac.state === "suspended") void ac.resume();
  const beat = 0.2;
  const now = ac.currentTime + 0.05;
  // C – G7 – C, oom on the beat, pah off it
  const bass = [130.81, 98.0, 130.81, 98.0, 98.0, 123.47, 130.81, 130.81];
  const chords = [
    [261.63, 329.63, 392.0],
    [261.63, 329.63, 392.0],
    [246.94, 293.66, 392.0],
    [261.63, 329.63, 392.0],
  ];
  bass.forEach((f, i) => {
    tone(ac, f, now + i * beat * 2, beat * 0.9, "triangle", 0.28);
    chords[Math.floor(i / 2)].forEach((c) => tone(ac, c, now + i * beat * 2 + beat, beat * 0.6, "square", 0.035));
  });
  const tune = [523.25, 587.33, 659.25, 523.25, 783.99, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 698.46, 659.25, 587.33, 523.25];
  tune.forEach((f, i) => tone(ac, f, now + i * beat, beat * 0.85, "sawtooth", 0.05));
}
