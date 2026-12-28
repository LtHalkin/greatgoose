/** All music and sound is synthesised here with Web Audio. There are no audio files. */
type Track = { bpm: number; ch: string[]; lead: string; wave: OscillatorType; bass: OscillatorType; drums: 0 | 1 | 2; arp: boolean; gain?: number };
const N: Record<string, number> = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const freq = (s: string) => { const m = /^([A-G][b#]?)(\d)$/.exec(s)!; return 440 * 2 ** ((N[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12); };
const chord = (s: string): number[] => { const minor = s.endsWith('m'), r = N[minor ? s.slice(0, -1) : s]; return [r, r + (minor ? 3 : 4), r + 7]; };
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Eight bars of eighth notes each. "." rests, "-" holds the previous note.
const TRACKS: Record<string, Track> = {
  menu: { bpm: 104, ch: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C'], wave: 'triangle', bass: 'triangle', drums: 1, arp: true,
    lead: 'A4 - C5 - F5 - E5 C5 D5 - A4 - F4 - G4 A4 Bb4 - D5 - F5 - D5 Bb4 C5 - - - G4 - . . A4 - C5 - F5 - G5 A5 G5 - E5 - C5 - D5 E5 F5 - D5 - Bb4 - A4 G4 G4 - C5 - - - . .' },
  meadow: { bpm: 132, ch: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'], wave: 'square', bass: 'triangle', drums: 2, arp: true,
    lead: 'E5 . G5 E5 C5 . D5 E5 D5 . B4 . G4 . A4 B4 C5 . E5 C5 A4 . B4 C5 A4 - G4 - F4 . G4 A4 G4 . C5 . E5 . G5 - F5 E5 D5 . B4 . D5 . C5 . A4 . F5 E5 D5 A4 C5 - - . G4 . C5 .' },
  forest: { bpm: 124, ch: ['Dm', 'C', 'Bb', 'F', 'Dm', 'C', 'Bb', 'A'], wave: 'square', bass: 'triangle', drums: 2, arp: true,
    lead: 'D5 . F5 . A5 - G5 F5 E5 . C5 . G4 . C5 E5 D5 - Bb4 . F4 . Bb4 D5 C5 - A4 . F4 - . . A5 . G5 F5 D5 . F5 A5 G5 . E5 . C5 . E5 G5 F5 . D5 . Bb4 . D5 F5 E5 - C#5 - A4 - . .' },
  marsh: { bpm: 96, ch: ['Am', 'Am', 'F', 'E', 'Am', 'Dm', 'F', 'E'], wave: 'triangle', bass: 'sawtooth', drums: 1, arp: true,
    lead: 'A4 - . E5 - . Eb5 D5 C5 - . A4 - . . . F4 - . C5 - . B4 A4 G#4 - . B4 - . . . A4 - . E5 - . F5 E5 D5 - . F5 - . E5 D5 C5 - A4 - F4 - A4 C5 B4 - - - E4 - . .'.replace(/G#4/g, 'Ab4') },
  castle: { bpm: 138, ch: ['Em', 'C', 'D', 'B', 'Em', 'C', 'Am', 'B'], wave: 'sawtooth', bass: 'sawtooth', drums: 2, arp: true, gain: 0.6,
    lead: 'E5 . B4 . E5 F#5 G5 . G5 . E5 . C5 . E5 G5 F#5 . D5 . A4 . D5 F#5 Eb5 - B4 . F#4 . . . E5 . B4 . G5 F#5 E5 . C5 . G5 . E5 . C5 E5 A5 . G5 F#5 E5 . C5 . B4 - Eb5 - F#5 - . .' },
  boss: { bpm: 158, ch: ['Cm', 'Cm', 'Ab', 'G', 'Cm', 'Fm', 'Ab', 'G'], wave: 'sawtooth', bass: 'sawtooth', drums: 2, arp: true, gain: 0.62,
    lead: 'C5 C5 . Eb5 . C5 G5 . F#5 . G5 . Eb5 . C5 . Ab4 . C5 . Eb5 . Ab5 G5 G5 . D5 . B4 . G4 . C5 C5 . Eb5 . G5 C5 . Ab5 . G5 F5 Eb5 . F5 . Eb5 . C5 . Ab4 . Eb5 D5 D5 - B4 - G4 B4 D5 G5' },
  betrayal: { bpm: 76, ch: ['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Ab', 'Fm', 'G'], wave: 'triangle', bass: 'sawtooth', drums: 0, arp: false,
    lead: 'C5 - - - Eb5 - D5 - C5 - - - Ab4 - - - F4 - - - Ab4 - C5 - B4 - - - G4 - - - G5 - - - F5 - Eb5 - Eb5 - - - C5 - - - Ab4 - C5 - F5 - - - D5 - - - B4 - - -' },
  victory: { bpm: 140, ch: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'], wave: 'square', bass: 'triangle', drums: 2, arp: true,
    lead: 'G4 . C5 . E5 . G5 - A5 . F5 . C5 . F5 A5 B5 . G5 . D5 . G5 B5 C6 - - . G5 . E5 . A5 . E5 . C5 . E5 A5 A5 . G5 F5 C5 . F5 . D5 . G5 . B5 . A5 B5 C6 - G5 - C6 - . .' },
};

export type Sfx = keyof typeof SFX;
type S = [type: OscillatorType | 'noise', from: number, to: number, dur: number, gain: number, delay?: number];
const SFX = {
  jump: [['square', 260, 560, 0.14, 0.16]], djump: [['square', 380, 860, 0.16, 0.16]], land: [['noise', 300, 90, 0.07, 0.16]],
  coin: [['square', 988, 988, 0.06, 0.12], ['square', 1319, 1319, 0.16, 0.12, 0.06]], golden: [['triangle', 784, 784, 0.1, 0.24], ['triangle', 988, 988, 0.1, 0.24, 0.09], ['triangle', 1319, 1319, 0.1, 0.24, 0.18], ['triangle', 1568, 1568, 0.34, 0.26, 0.27]],
  power: [['square', 440, 440, 0.07, 0.13], ['square', 660, 660, 0.07, 0.13, 0.07], ['square', 880, 880, 0.18, 0.14, 0.14]], life: [['square', 523, 523, 0.09, 0.14], ['square', 784, 784, 0.09, 0.14, 0.1], ['square', 1047, 1047, 0.25, 0.14, 0.2]],
  swing: [['noise', 900, 2600, 0.1, 0.15]], spark: [['triangle', 1200, 640, 0.13, 0.22]], charge: [['sawtooth', 130, 420, 0.22, 0.14], ['noise', 500, 2000, 0.22, 0.16]], bridge: [['triangle', 660, 990, 0.12, 0.2], ['triangle', 990, 1480, 0.24, 0.18, 0.08]],
  hit: [['square', 220, 90, 0.09, 0.2], ['noise', 1400, 400, 0.06, 0.16]], clink: [['triangle', 2200, 1900, 0.1, 0.2]], armor: [['noise', 2400, 200, 0.26, 0.28], ['square', 300, 80, 0.2, 0.16]], poof: [['square', 420, 90, 0.18, 0.15], ['noise', 900, 200, 0.16, 0.14]],
  hurt: [['sawtooth', 420, 130, 0.24, 0.18]], die: [['square', 520, 110, 0.6, 0.18]], respawn: [['triangle', 330, 660, 0.24, 0.2]], shieldpop: [['triangle', 900, 260, 0.2, 0.24]], stomp: [['square', 170, 340, 0.12, 0.2]], reflect: [['square', 340, 900, 0.12, 0.17]],
  splash: [['noise', 1600, 260, 0.36, 0.24]], splat: [['noise', 700, 160, 0.13, 0.16]], fizz: [['noise', 3200, 1600, 0.05, 0.07]], spring: [['triangle', 180, 820, 0.25, 0.28]], crack: [['noise', 1100, 90, 0.4, 0.34], ['square', 110, 45, 0.3, 0.22]], crumble: [['noise', 420, 170, 0.22, 0.15]], crumbled: [['noise', 700, 80, 0.3, 0.2]],
  plate: [['square', 196, 262, 0.1, 0.16], ['triangle', 523, 523, 0.14, 0.18, 0.07]], crystal: [['triangle', 1047, 1047, 0.12, 0.22], ['triangle', 1568, 1568, 0.36, 0.2, 0.08]], gate: [['noise', 180, 120, 0.5, 0.26], ['sawtooth', 70, 110, 0.5, 0.12]],
  checkpoint: [['triangle', 523, 523, 0.11, 0.24], ['triangle', 659, 659, 0.11, 0.24, 0.1], ['triangle', 784, 784, 0.3, 0.26, 0.2]], arena: [['sawtooth', 110, 104, 0.6, 0.2], ['noise', 160, 70, 0.6, 0.26]], arenaclear: [['square', 523, 523, 0.1, 0.14], ['square', 659, 659, 0.1, 0.14, 0.1], ['square', 784, 784, 0.1, 0.14, 0.2], ['square', 1047, 1047, 0.4, 0.15, 0.3]],
  exit: [['triangle', 659, 659, 0.13, 0.24], ['triangle', 880, 880, 0.13, 0.24, 0.13], ['triangle', 1319, 1319, 0.5, 0.26, 0.26]], spit: [['square', 160, 420, 0.1, 0.15]], ribbit: [['sawtooth', 150, 210, 0.07, 0.1], ['sawtooth', 160, 250, 0.09, 0.1, 0.09]],
  croak: [['sawtooth', 80, 130, 0.16, 0.24], ['sawtooth', 90, 170, 0.22, 0.24, 0.19]], roar: [['sawtooth', 95, 42, 0.9, 0.3], ['noise', 500, 80, 0.9, 0.3]], slam: [['noise', 300, 40, 0.42, 0.42], ['sine', 110, 34, 0.42, 0.5]], tell: [['sawtooth', 210, 330, 0.24, 0.14]], tongue: [['triangle', 220, 1100, 0.14, 0.24]],
  blast: [['noise', 400, 5000, 0.5, 0.28], ['square', 220, 880, 0.4, 0.2], ['triangle', 1320, 440, 0.7, 0.26, 0.2]], shatter: [['noise', 5200, 900, 0.42, 0.26], ['triangle', 2400, 800, 0.3, 0.16]], honk: [['sawtooth', 330, 296, 0.13, 0.2], ['square', 396, 340, 0.2, 0.14, 0.15]], thunder: [['noise', 1200, 40, 1.3, 0.46]],
  click: [['triangle', 620, 760, 0.05, 0.18]], back: [['triangle', 540, 380, 0.07, 0.18]], ready: [['square', 523, 523, 0.07, 0.12], ['square', 784, 784, 0.13, 0.12, 0.07]], ooze: [['sawtooth', 60, 90, 1, 0.24], ['noise', 200, 400, 1, 0.24]], gameover: [['triangle', 392, 392, 0.22, 0.24], ['triangle', 330, 330, 0.22, 0.24, 0.24], ['triangle', 262, 250, 0.6, 0.26, 0.48]],
} satisfies Record<string, S[]>;

export class Audio {
  private ac: AudioContext | null = null; private mus!: GainNode; private sfx!: GainNode; private noise!: AudioBuffer;
  private track = ''; private step = 0; private next = 0; private leads: string[] = []; private timer = 0;
  music = 0.5; effects = 0.7;
  /** Browsers only allow sound after the visitor has clicked or pressed a key. */
  unlock() {
    if (this.ac) { if (this.ac.state === 'suspended') void this.ac.resume(); return; }
    try { this.ac = new AudioContext(); } catch { return; }
    const comp = this.ac.createDynamicsCompressor(); comp.connect(this.ac.destination);
    this.mus = this.ac.createGain(); this.sfx = this.ac.createGain(); this.mus.connect(comp); this.sfx.connect(comp); this.volumes();
    this.noise = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.next = this.ac.currentTime + 0.1; this.timer = window.setInterval(() => this.pump(), 60);
  }
  volumes() { if (this.ac) { this.mus.gain.value = this.music * 0.42; this.sfx.gain.value = this.effects; } }
  setTrack(t: string) { if (t === this.track) return; this.track = t; this.step = 0; this.leads = TRACKS[t]?.lead.split(/\s+/) ?? []; if (this.ac) this.next = this.ac.currentTime + 0.12; }
  mute(on: boolean) { if (this.ac) void (on ? this.ac.suspend() : this.ac.resume()); }

  private tone(type: OscillatorType, f0: number, f1: number, t: number, d: number, g: number, out: AudioNode, lp = 0) {
    const a = this.ac!, o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v);
    if (lp) { const q = a.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; v.connect(q); q.connect(out); } else v.connect(out); o.start(t); o.stop(t + d + 0.03);
  }
  private hiss(f0: number, f1: number, t: number, d: number, g: number, out: AudioNode, type: BiquadFilterType = 'bandpass') {
    const a = this.ac!, s = a.createBufferSource(), v = a.createGain(), q = a.createBiquadFilter(); s.buffer = this.noise; s.loop = true; q.type = type; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); q.Q.value = 0.8;
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(q); q.connect(v); v.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.03);
  }
  play(name: string, vol = 1) { const s = (SFX as Record<string, S[]>)[name]; if (!s || !this.ac || this.effects <= 0 || this.ac.state !== 'running') return; const t = this.ac.currentTime; for (const [ty, a, b, d, g, dl = 0] of s) if (ty === 'noise') this.hiss(a, b, t + dl, d, g * 1.6 * vol, this.sfx); else this.tone(ty, a, b, t + dl, d, g * vol, this.sfx); }
  /** Little speech blips, one voice per character. */
  blip(who: string) { if (!this.ac || this.effects <= 0 || this.ac.state !== 'running') return; const v: Record<string, [OscillatorType, number]> = { cian: ['triangle', 300], sarah: ['triangle', 440], fredo: ['sawtooth', 165], evil: ['sawtooth', 92], gooise: ['square', 350], pengiu: ['sine', 540], cora: ['triangle', 620], martin: ['sawtooth', 130], bowie: ['triangle', 720], will: ['triangle', 235], story: ['sine', 250] }; const [ty, f] = v[who] ?? v.story; const p = f * (0.9 + Math.random() * 0.24); this.tone(ty, p, p * 0.92, this.ac.currentTime, 0.06, ty === 'sine' || ty === 'triangle' ? 0.13 : 0.07, this.sfx, 2400); }

  private pump() {
    const a = this.ac!; if (a.state !== 'running') return; const T = TRACKS[this.track]; if (!T || this.music <= 0) { this.next = a.currentTime + 0.1; return; }
    if (this.next < a.currentTime - 0.3) this.next = a.currentTime + 0.05;
    const e = 60 / T.bpm / 2;
    while (this.next < a.currentTime + 0.22) {
      const i = this.step % 64, t = this.next, c = chord(T.ch[Math.floor(i / 8)]), b = i % 8, g = T.gain ?? 1;
      const n = this.leads[i]; if (n && n !== '.' && n !== '-') { let len = 1; while (this.leads[(i + len) % 64] === '-' && len < 8) len++; this.tone(T.wave, freq(n), freq(n), t, e * len * 0.96, (T.wave === 'triangle' ? 0.3 : 0.13) * g, this.mus, 3400); if (len > 2) this.tone('sine', freq(n) * 2, freq(n) * 2, t, e * len * 0.8, 0.03, this.mus); }
      const root = 36 + c[0]; if (T.drums === 0 ? b === 0 : [0, 3, 4, 6].includes(b)) this.tone(T.bass, midi(root + (b === 6 ? 7 : 0)), midi(root + (b === 6 ? 7 : 0)), t, e * (T.drums === 0 ? 7 : 1.3), T.bass === 'triangle' ? 0.42 : 0.17, this.mus, 620);
      if (T.arp) this.tone('triangle', midi(60 + c[[0, 1, 2, 1][b % 4]]), midi(60 + c[[0, 1, 2, 1][b % 4]]), t, e * 0.8, 0.085, this.mus); else if (b === 0) for (const q of c) this.tone('sine', midi(48 + q), midi(48 + q), t, e * 7.6, 0.13, this.mus);
      if (T.drums) { if (b === 0 || (T.drums === 2 && b === 4)) this.tone('sine', 140, 42, t, 0.16, 0.5, this.mus); if (b === (T.drums === 2 ? 2 : 4) || (T.drums === 2 && b === 6)) this.hiss(1900, 1100, t, 0.11, 0.2, this.mus); if (T.drums === 2 || b % 2 === 0) this.hiss(8000, 7000, t, 0.03, 0.07, this.mus, 'highpass'); }
      this.next += e; this.step++;
    }
  }
}
