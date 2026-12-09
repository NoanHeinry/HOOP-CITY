/**
 * Sons et musique fabriqués dans le navigateur (Web Audio) : aucun fichier, donc rien à télécharger
 * et aucun droit d'auteur à gérer. Tout reste discret et léger pour le processeur.
 */

export type Sfx = 'click' | 'build' | 'level' | 'demolish' | 'error' | 'win' | 'loss' | 'achievement' | 'unlock' | 'draft';

const SFX_KEY = 'hoop-city-sfx';
const MUSIC_KEY = 'hoop-city-music';

const readFlag = (key: string, fallback: boolean): boolean => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'on';
  } catch {
    return fallback;
  }
};
const writeFlag = (key: string, on: boolean): void => {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    /* réglage non mémorisé */
  }
};

/** Fréquence d'une note MIDI (69 = la 440 Hz). */
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// Progression douce en la mineur / do majeur : Am9, Fmaj7, Cmaj7, G6 (notes MIDI).
const CHORDS = [
  [57, 60, 64, 67, 71],
  [53, 57, 60, 64, 69],
  [48, 55, 59, 64, 67],
  [55, 59, 62, 64, 69],
];
const PENTA = [69, 72, 74, 76, 79, 81, 84];
const BPM = 84;

export class Sound {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private echo: DelayNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer = 0;
  private nextBeat = 0;
  private beat = 0;
  sfxOn = readFlag(SFX_KEY, true);
  musicOn = readFlag(MUSIC_KEY, true);

  /** Le navigateur n'autorise le son qu'après un geste : appelé au premier clic ou touche. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && document.visibilityState === 'visible') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0.8;
    // Un compresseur doux évite les pics quand plusieurs sons se superposent.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxOn ? 0.55 : 0;
    this.sfxBus.connect(master);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(master);
    // Écho léger pour la mélodie de la musique.
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = (60 / BPM) * 0.75;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createBiquadFilter();
    wet.type = 'lowpass';
    wet.frequency.value = 2200;
    this.echo.connect(fb).connect(this.echo);
    this.echo.connect(wet).connect(this.musicBus);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.visibilityState === 'hidden') void this.ctx.suspend();
      else void this.ctx.resume();
    });
    if (this.musicOn) this.startMusic();
  }

  setSfx(on: boolean): void {
    this.sfxOn = on;
    writeFlag(SFX_KEY, on);
    if (this.ctx && this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05);
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    writeFlag(MUSIC_KEY, on);
    if (!this.ctx) return;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  // ---------- Effets ----------

  play(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOn || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.01;
    switch (name) {
      case 'click':
        this.tone(1250, t, 0.035, 0.12, 'sine');
        break;
      case 'build':
        this.thud(t, 0.5, 140);
        this.tone(hz(72), t + 0.05, 0.16, 0.22, 'triangle');
        this.tone(hz(79), t + 0.12, 0.22, 0.2, 'triangle');
        break;
      case 'level':
        [72, 76, 79, 84].forEach((n, i) => this.tone(hz(n), t + i * 0.06, 0.18, 0.2, 'triangle'));
        break;
      case 'demolish':
        this.thud(t, 0.8, 90);
        this.hiss(t, 0.25, 0.25, 900);
        break;
      case 'error':
        this.tone(160, t, 0.08, 0.16, 'square', 600);
        this.tone(140, t + 0.11, 0.1, 0.16, 'square', 600);
        break;
      case 'win':
        this.buzzer(t);
        this.crowd(t + 0.1, 1.8, 0.35);
        break;
      case 'loss':
        this.tone(hz(64), t, 0.3, 0.16, 'triangle');
        this.tone(hz(60), t + 0.22, 0.45, 0.16, 'triangle');
        break;
      case 'achievement':
        [84, 88, 91, 96].forEach((n, i) => this.tone(hz(n), t + i * 0.08, 0.5, 0.14, 'sine'));
        this.tone(hz(72), t, 0.6, 0.1, 'triangle');
        break;
      case 'unlock':
        [67, 72, 76, 79, 84].forEach((n, i) => this.tone(hz(n), t + i * 0.07, 0.4, 0.17, 'triangle'));
        this.crowd(t + 0.2, 1.2, 0.18);
        break;
      case 'draft':
        this.tone(hz(76), t, 0.12, 0.18, 'triangle');
        this.tone(hz(83), t + 0.1, 0.25, 0.18, 'triangle');
        break;
    }
  }

  private tone(freq: number, t: number, dur: number, vol: number, type: OscillatorType, cutoff?: number, out: AudioNode | null = this.sfxBus): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = osc;
    if (cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff;
      node = node.connect(f);
    }
    node.connect(g).connect(out!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Coup sourd (pose d'un bâtiment, démolition) : sinus qui descend vite. */
  private thud(t: number, vol: number, from: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g).connect(this.sfxBus!);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  private hiss(t: number, dur: number, vol: number, freq: number, out: AudioNode | null = this.sfxBus, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  /** Buzzer de fin de match. */
  private buzzer(t: number): void {
    const ctx = this.ctx!;
    for (const f of [220, 223]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
      g.gain.setValueAtTime(0.09, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(lp).connect(g).connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.65);
    }
  }

  /** Foule qui applaudit : bruit filtré qui monte puis retombe. */
  private crowd(t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.25);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.45, dur * 0.25);
    // Petites variations : des applaudissements plutôt qu'un souffle régulier.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = vol * 0.35;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(bp).connect(g).connect(this.sfxBus!);
    src.start(t, Math.random() * 0.5);
    lfo.start(t);
    src.stop(t + dur + 0.5);
    lfo.stop(t + dur + 0.5);
  }

  // ---------- Musique : boucle lo-fi générée à la volée ----------

  private startMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || this.timer) return;
    this.musicBus.gain.cancelScheduledValues(ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(0.32, ctx.currentTime, 1.5);
    this.nextBeat = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 120);
  }

  private stopMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    window.clearInterval(this.timer);
    this.timer = 0;
  }

  /** Prépare les notes des 0,4 prochaines secondes (planification à l'avance, sans à-coups). */
  private schedule(): void {
    const ctx = this.ctx!;
    if (ctx.state !== 'running') return;
    const step = 60 / BPM / 2; // croches
    while (this.nextBeat < ctx.currentTime + 0.4) {
      this.note(this.beat, this.nextBeat, step);
      this.beat++;
      this.nextBeat += step;
    }
  }

  private note(i: number, t: number, step: number): void {
    const bar = Math.floor(i / 8);
    const inBar = i % 8;
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
    const out = this.musicBus!;
    // Nappe : l'accord tenu, deux mesures.
    if (inBar === 0 && bar % 2 === 0) for (const n of chord.slice(1)) this.pad(hz(n), t, step * 16);
    // Basse : la fondamentale sur les temps 1 et 3.
    if (inBar === 0 || inBar === 4) this.tone(hz(chord[0] - 12), t, step * 3.5, 0.2, 'sine', undefined, out);
    // Batterie très douce : grosse caisse, caisse claire « brossée », charleston.
    if (inBar === 0 || inBar === 5) this.kick(t);
    if (inBar === 2 || inBar === 6) this.hiss(t, 0.16, 0.05, 1800, out);
    if (inBar % 2 === 1) this.hiss(t, 0.04, 0.025, 7000, out, 'highpass');
    // Mélodie : quelques notes de la gamme, au hasard mais dans l'accord, avec écho.
    if (Math.random() < (inBar % 2 === 0 ? 0.32 : 0.16)) {
      const n = PENTA[Math.floor(Math.random() * PENTA.length)];
      this.tone(hz(n), t, step * 1.6, 0.06, 'sine', undefined, this.echo);
      this.tone(hz(n), t, step * 1.6, 0.07, 'triangle', 2600, out);
    }
  }

  private pad(freq: number, t: number, dur: number): void {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 850;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.035, t + 1.2);
    g.gain.setValueAtTime(0.035, t + dur - 1.2);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(this.musicBus!);
    for (const detune of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  private kick(t: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g).connect(this.musicBus!);
    osc.start(t);
    osc.stop(t + 0.22);
  }
}
