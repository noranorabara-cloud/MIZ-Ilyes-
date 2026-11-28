import type { OstTrack, WeaponId } from '../types';

export type MusicMode = 'title' | 'combat' | 'boss' | 'silent';

export interface OstPlaybackStatus {
  mode: 'builtin' | 'custom';
  isPlaying: boolean;
  loading: boolean;
  track: OstTrack | null;
  error: string | null;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Electric Guitar Amp & 4x12 Cabinet Rig
  private guitarPreEq: BiquadFilterNode | null = null;
  private guitarMidBoost: BiquadFilterNode | null = null;
  private guitarDrive: WaveShaperNode | null = null;
  private guitarCabLowpass: BiquadFilterNode | null = null;
  private guitarCabWarmth: BiquadFilterNode | null = null;
  private leadEchoDelay: DelayNode | null = null;
  private leadEchoFeedback: GainNode | null = null;
  private leadEchoMix: GainNode | null = null;

  // Pre-rendered pick transient buffer for authentic guitar string attack
  private pickNoiseBuffer: AudioBuffer | null = null;

  private musicVolume = 0.55;
  private sfxVolume = 0.78;
  private muted = false;
  private currentMode: MusicMode = 'silent';
  private musicTimer: number | null = null;
  private stepIndex = 0;

  // Custom Internet OST Audio Element
  private ostAudio: HTMLAudioElement | null = null;
  private ostMode: 'builtin' | 'custom' = 'builtin';
  private customMainTrack: OstTrack | null = null;
  private customBossTrack: OstTrack | null = null;
  private activeCustomTrack: OstTrack | null = null;
  private ostLoading = false;
  private ostPlaying = false;
  private ostError: string | null = null;
  private ostStatusListeners = new Set<(status: OstPlaybackStatus) => void>();

  private makeTubeSaturationCurve(drive = 140): Float32Array<ArrayBuffer> {
    const samples = 4096;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Asymmetric vacuum-tube clipping for rich even+odd electric guitar harmonics
      const shifted = x + 0.08;
      curve[i] = Math.tanh(shifted * (1 + drive / 28)) - Math.tanh(0.08);
    }
    return curve;
  }

  private buildPickNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.025);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.pickNoiseBuffer = this.buildPickNoiseBuffer(this.ctx);

      const now = this.ctx.currentTime;

      // === High-Gain Electric Guitar Rig ===
      // 1. Tight low-cut (removes sub mud before distortion so palm-mutes stay tight)
      this.guitarPreEq = this.ctx.createBiquadFilter();
      this.guitarPreEq.type = 'highpass';
      this.guitarPreEq.frequency.setValueAtTime(105, now);

      // 2. Tube screamer mid-hump boost before amp gain
      this.guitarMidBoost = this.ctx.createBiquadFilter();
      this.guitarMidBoost.type = 'peaking';
      this.guitarMidBoost.frequency.setValueAtTime(1350, now);
      this.guitarMidBoost.Q.setValueAtTime(1.1, now);
      this.guitarMidBoost.gain.setValueAtTime(6.5, now);

      // 3. Asymmetric High-Gain Tube Saturation
      this.guitarDrive = this.ctx.createWaveShaper();
      this.guitarDrive.curve = this.makeTubeSaturationCurve(145);
      this.guitarDrive.oversample = '4x';

      // 4. 4x12 Guitar Speaker Cabinet Modeling
      this.guitarCabLowpass = this.ctx.createBiquadFilter();
      this.guitarCabLowpass.type = 'lowpass';
      this.guitarCabLowpass.frequency.setValueAtTime(3250, now);
      this.guitarCabLowpass.Q.setValueAtTime(1.4, now);

      this.guitarCabWarmth = this.ctx.createBiquadFilter();
      this.guitarCabWarmth.type = 'peaking';
      this.guitarCabWarmth.frequency.setValueAtTime(195, now);
      this.guitarCabWarmth.Q.setValueAtTime(1.2, now);
      this.guitarCabWarmth.gain.setValueAtTime(4.0, now);

      // 5. Subtle Arena Reverb/Delay for Lead Guitar sustain
      this.leadEchoDelay = this.ctx.createDelay(0.5);
      this.leadEchoDelay.delayTime.setValueAtTime(0.19, now);
      this.leadEchoFeedback = this.ctx.createGain();
      this.leadEchoFeedback.gain.setValueAtTime(0.28, now);
      this.leadEchoMix = this.ctx.createGain();
      this.leadEchoMix.gain.setValueAtTime(0.24, now);

      this.guitarPreEq.connect(this.guitarMidBoost);
      this.guitarMidBoost.connect(this.guitarDrive);
      this.guitarDrive.connect(this.guitarCabWarmth);
      this.guitarCabWarmth.connect(this.guitarCabLowpass);
      this.guitarCabLowpass.connect(this.musicGain);

      this.leadEchoDelay.connect(this.leadEchoFeedback);
      this.leadEchoFeedback.connect(this.leadEchoDelay);
      this.leadEchoDelay.connect(this.leadEchoMix);
      this.leadEchoMix.connect(this.musicGain);

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setVolumes(music: number, sfx: number, muted: boolean): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.56, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.88, now, 0.03);
    if (this.ostAudio) {
      this.ostAudio.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.musicVolume));
      this.ostAudio.muted = this.muted;
    }
  }

  private ensureOstAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.ostAudio) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.muted ? 0 : this.musicVolume;
      audio.muted = this.muted;
      audio.addEventListener('playing', () => {
        this.ostLoading = false;
        this.ostPlaying = true;
        this.ostError = null;
        this.notifyOstStatus();
      });
      audio.addEventListener('waiting', () => {
        this.ostLoading = true;
        this.notifyOstStatus();
      });
      audio.addEventListener('pause', () => {
        this.ostPlaying = false;
        this.ostLoading = false;
        this.notifyOstStatus();
      });
      audio.addEventListener('error', () => {
        this.ostLoading = false;
        this.ostPlaying = false;
        this.ostError = 'Unable to stream this track. Try another track or source.';
        this.notifyOstStatus();
      });
      this.ostAudio = audio;
    }
    return this.ostAudio;
  }

  public subscribeOstStatus(listener: (status: OstPlaybackStatus) => void): () => void {
    this.ostStatusListeners.add(listener);
    listener(this.getOstStatus());
    return () => {
      this.ostStatusListeners.delete(listener);
    };
  }

  public getOstStatus(): OstPlaybackStatus {
    return {
      mode: this.ostMode,
      isPlaying: this.ostPlaying,
      loading: this.ostLoading,
      track: this.activeCustomTrack,
      error: this.ostError,
    };
  }

  private notifyOstStatus(): void {
    const snap = this.getOstStatus();
    for (const listener of this.ostStatusListeners) {
      listener(snap);
    }
  }

  public setCustomOstConfig(config: {
    mode: 'builtin' | 'custom';
    activeTrack: OstTrack | null;
    bossTrack: OstTrack | null;
  }): void {
    this.ostMode = config.mode;
    this.customMainTrack = config.activeTrack;
    this.customBossTrack = config.bossTrack;
    this.ostError = null;
    this.syncMusicPlayback(true);
  }

  public async playTrackNow(track: OstTrack): Promise<boolean> {
    this.unlock();
    this.ostMode = 'custom';
    this.customMainTrack = track;
    if (this.currentMode === 'silent') {
      this.currentMode = 'title';
    }
    return this.playCustomStream(track, true);
  }

  public toggleCustomPause(): void {
    if (!this.ostAudio || this.ostMode !== 'custom') return;
    if (this.ostAudio.paused) {
      void this.ostAudio.play().catch(() => {
        this.ostError = 'Click Play again to start audio.';
        this.notifyOstStatus();
      });
    } else {
      this.ostAudio.pause();
    }
  }

  private async playCustomStream(track: OstTrack, forceReload = false): Promise<boolean> {
    const audio = this.ensureOstAudio();
    if (!audio) return false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    const isSame = this.activeCustomTrack?.streamUrl === track.streamUrl && audio.src === track.streamUrl;
    this.activeCustomTrack = track;
    this.ostError = null;

    if (!isSame || forceReload) {
      this.ostLoading = true;
      this.notifyOstStatus();
      audio.src = track.streamUrl;
      audio.load();
    }
    audio.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.musicVolume));
    audio.muted = this.muted;
    try {
      await audio.play();
      return true;
    } catch {
      this.ostLoading = false;
      this.ostPlaying = false;
      this.ostError = 'Playback blocked or stream unavailable. Try another track.';
      this.notifyOstStatus();
      return false;
    }
  }

  private syncMusicPlayback(forceCheck = false): void {
    if (this.currentMode === 'silent') {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      if (this.ostAudio && !this.ostAudio.paused) {
        this.ostAudio.pause();
      }
      return;
    }

    const customTarget =
      this.ostMode === 'custom'
        ? this.currentMode === 'boss' && this.customBossTrack
          ? this.customBossTrack
          : this.customMainTrack
        : null;

    if (customTarget) {
      if (
        forceCheck ||
        !this.ostPlaying ||
        this.activeCustomTrack?.streamUrl !== customTarget.streamUrl
      ) {
        void this.playCustomStream(customTarget, false);
      }
      return;
    }

    // Revert to built-in electric metal guitar rig
    if (this.ostAudio && !this.ostAudio.paused) {
      this.ostAudio.pause();
    }
    this.activeCustomTrack = null;
    this.ostPlaying = false;
    this.ostLoading = false;
    this.notifyOstStatus();

    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.stepIndex = 0;
    const intervalMs = this.currentMode === 'boss' ? 86 : this.currentMode === 'combat' ? 102 : 185;
    this.musicTimer = window.setInterval(() => {
      this.playMusicStep();
    }, intervalMs);
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.currentMode === mode) return;
    this.currentMode = mode;
    this.syncMusicPlayback(false);
  }

  private playMusicStep(): void {
    if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const step = this.stepIndex++;

    // Drop-D / D Phrygian Heavy Metal Tuning (D2=73.42, Eb2=77.78, F2=87.31, G2=98, A2=110, Bb2=116.54, C3=130.81)
    if (this.currentMode === 'title') {
      // Gothic Doom Metal Electric Guitar Arpeggio + Heavy Open Power Chords
      const riff = [73.42, 0, 73.42, 110.0, 116.54, 0, 98.0, 87.31, 77.78, 0, 73.42, 0, 65.41, 73.42, 87.31, 77.78];
      const root = riff[step % riff.length];
      if (root > 0) {
        const palmMute = step % 4 !== 0;
        this.synthElectricPowerChord(root, palmMute ? 0.14 : 0.34, palmMute ? 0.28 : 0.36, palmMute, now);
        this.synthElectricBass(root * 0.5, palmMute ? 0.15 : 0.34, 0.28, now);
      }
      if (step % 4 === 0) this.synthMetalKick(now, 0.44);
      if (step % 8 === 4) this.synthMetalSnare(now, 0.34);
      if (step % 2 === 0) this.synthMetalHat(now, step % 8 === 0 ? 0.16 : 0.06);

      // Haunting sustained guitar solo melody on every 2nd pass
      if (step % 32 >= 16 && step % 2 === 0) {
        const solo = [293.66, 311.13, 349.23, 440.0, 466.16, 440.0, 349.23, 293.66];
        this.synthElectricLeadGuitar(solo[Math.floor((step % 16) / 2) % solo.length], 0.32, 0.2, true, now);
      }
      return;
    }

    if (this.currentMode === 'combat') {
      // Driving Thrash / Modern Metal Guitar Chugs + Harmony Twin-Lead Riffs
      const barStep = step % 32;
      const roots = [
        73.42, 73.42, 73.42, 116.54, 73.42, 73.42, 110.0, 77.78,
        73.42, 73.42, 87.31, 73.42, 98.0, 77.78, 73.42, 65.41,
      ];
      // Classic metal gallop rhythm: chug-chug-CHUG
      const chugMask = [1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1];
      const root = roots[Math.floor(barStep / 2) % roots.length];

      if (chugMask[barStep % 16]) {
        const openRing = barStep % 8 === 0 || barStep % 16 === 6;
        this.synthElectricPowerChord(
          root,
          openRing ? 0.19 : 0.085,
          openRing ? 0.36 : 0.27,
          !openRing,
          now
        );
        this.synthElectricBass(root * 0.5, openRing ? 0.19 : 0.09, 0.3, now);
      }

      const kickHits = [0, 2, 3, 6, 8, 9, 10, 13, 14];
      if (kickHits.includes(barStep % 16)) {
        this.synthMetalKick(now, 0.5);
      }
      if (barStep % 8 === 4) {
        this.synthMetalSnare(now, 0.44);
      }
      if (barStep % 2 === 0) {
        this.synthMetalHat(now, barStep % 16 === 0 ? 0.2 : 0.08);
      }

      // Twin-harmony electric lead guitar riff on alternating phrases
      if (step % 64 >= 32 && step % 2 === 0) {
        const leadNotes = [293.66, 311.13, 349.23, 440.0, 466.16, 440.0, 392.0, 311.13];
        const note = leadNotes[Math.floor((step % 32) / 2) % leadNotes.length];
        this.synthElectricLeadGuitar(note, 0.18, 0.21, barStep % 8 === 6, now);
      }
      return;
    }

    if (this.currentMode === 'boss') {
      // Blistering Speed Metal / Symphonic Guitar Shred Boss Theme
      const barStep = step % 32;
      const bossRoots = [
        65.41, 65.41, 69.3, 73.42, 65.41, 98.0, 77.78, 73.42,
        65.41, 65.41, 87.31, 98.0, 103.83, 98.0, 77.78, 69.3,
      ];
      const root = bossRoots[Math.floor(barStep / 2) % bossRoots.length];
      const openAccent = barStep % 4 === 0;
      this.synthElectricPowerChord(root, openAccent ? 0.15 : 0.075, 0.36, !openAccent, now);
      this.synthElectricBass(root * 0.5, 0.1, 0.32, now);

      if (barStep % 2 === 0 || barStep % 8 === 5) {
        this.synthMetalKick(now, 0.54);
      }
      if (barStep % 8 === 4 || barStep % 16 === 14) {
        this.synthMetalSnare(now, 0.48);
      }
      this.synthMetalHat(now, barStep % 8 === 0 ? 0.24 : 0.09);

      // Sweeping neo-classical electric guitar shred solo
      const shred = [
        587.33, 554.37, 466.16, 440.0, 392.0, 440.0, 466.16, 554.37,
        587.33, 622.25, 698.46, 622.25, 587.33, 554.37, 440.0, 349.23,
      ];
      const leadFreq = shred[step % shred.length];
      this.synthElectricLeadGuitar(leadFreq, 0.11, 0.22, step % 4 === 0, now);
    }
  }

  private triggerGuitarPickTransient(freq: number, vol: number, when: number): void {
    if (!this.ctx || !this.guitarPreEq || !this.pickNoiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pickNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(4200, Math.max(1200, freq * 6)), when);
    bp.Q.setValueAtTime(2.2, when);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * 0.42, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.024);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.guitarPreEq);
    src.start(when);
  }

  private synthElectricPowerChord(
    root: number,
    dur: number,
    vol: number,
    palmMute: boolean,
    when: number
  ): void {
    if (!this.ctx || !this.guitarPreEq) return;

    this.triggerGuitarPickTransient(root, vol, when);

    // Per-chord palm-mute damper filter (closes fast for chunky metal chugs)
    const stringFilter = this.ctx.createBiquadFilter();
    stringFilter.type = 'lowpass';
    if (palmMute) {
      stringFilter.frequency.setValueAtTime(2100, when);
      stringFilter.frequency.exponentialRampToValueAtTime(420, when + 0.055);
      stringFilter.Q.setValueAtTime(2.4, when);
    } else {
      stringFilter.frequency.setValueAtTime(4600, when);
      stringFilter.frequency.exponentialRampToValueAtTime(2400, when + dur);
    }
    stringFilter.connect(this.guitarPreEq);

    // Root + Fifth + Octave stacked dual-detuned humbuckers
    const partials = [
      { ratio: 1, detune: -6, amp: vol * 0.72 },
      { ratio: 1, detune: 6, amp: vol * 0.68 },
      { ratio: 1.498, detune: -4, amp: vol * 0.5 },
      { ratio: 2, detune: 5, amp: vol * 0.34 },
    ];

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(root * p.ratio, when);
      osc.detune.setValueAtTime(p.detune, when);

      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(p.amp, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);

      osc.connect(g);
      g.connect(stringFilter);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  }

  private synthElectricLeadGuitar(
    freq: number,
    dur: number,
    vol: number,
    bendIn: boolean,
    when: number
  ): void {
    if (!this.ctx || !this.guitarPreEq) return;

    this.triggerGuitarPickTransient(freq, vol * 0.9, when);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc2.detune.setValueAtTime(7, when);

    const startFreq = bendIn ? freq * 0.944 : freq;
    osc1.frequency.setValueAtTime(startFreq, when);
    osc2.frequency.setValueAtTime(startFreq, when);
    if (bendIn) {
      osc1.frequency.exponentialRampToValueAtTime(freq, when + 0.055);
      osc2.frequency.exponentialRampToValueAtTime(freq, when + 0.055);
    }

    // String vibrato LFO
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(5.8, when);
    lfoGain.gain.setValueAtTime(freq * 0.012, when);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur + 0.06);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.guitarPreEq);
    if (this.leadEchoDelay) {
      gain.connect(this.leadEchoDelay);
    }

    lfo.start(when);
    osc1.start(when);
    osc2.start(when);
    lfo.stop(when + dur + 0.08);
    osc1.stop(when + dur + 0.08);
    osc2.stop(when + dur + 0.08);
  }

  private synthElectricBass(freq: number, dur: number, vol: number, when: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, when);
    lp.Q.setValueAtTime(1.5, when);

    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private synthMetalKick(when: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, when);
    osc.frequency.exponentialRampToValueAtTime(38, when + 0.085);
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.11);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + 0.12);
  }

  private synthMetalSnare(when: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, when);
    body.frequency.exponentialRampToValueAtTime(112, when + 0.08);
    bodyGain.gain.setValueAtTime(vol * 0.72, when);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
    body.connect(bodyGain);
    bodyGain.connect(this.musicGain);
    body.start(when);
    body.stop(when + 0.1);

    const dur = 0.11;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, when);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, when);
    nGain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.musicGain);
    noise.start(when);
  }

  private synthMetalHat(when: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const dur = vol > 0.15 ? 0.14 : 0.045;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200, when);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);
    noise.start(when);
  }

  // === SFX ===
  public playSwing(weapon: WeaponId, heavy = false): void {
    if (weapon === 'twin_pistols') {
      this.playGunshot(heavy);
      return;
    }
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = weapon === 'scythe' ? 0.22 : weapon === 'dual_blades' ? 0.09 : 0.14;
    const baseFreq = weapon === 'scythe' ? 260 : weapon === 'dual_blades' ? 780 : 480;

    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.5, now);
    filter.frequency.setValueAtTime(heavy ? baseFreq * 0.7 : baseFreq * 1.3, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 0.4, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playHit(heavy = false, crit = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(crit ? 360 : heavy ? 190 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.14 : 0.09));

    gain.gain.setValueAtTime(heavy ? 0.45 : 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.15 : 0.1));

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);

    if (crit) {
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(1180, now);
      shimmer.frequency.exponentialRampToValueAtTime(1760, now + 0.08);
      sGain.gain.setValueAtTime(0.22, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      shimmer.connect(sGain);
      sGain.connect(this.sfxGain);
      shimmer.start(now);
      shimmer.stop(now + 0.13);
    }
  }

  public playParry(perfect: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = perfect ? [987.77, 1479.98, 2217.46] : [620, 880];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(perfect ? 0.34 : 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (perfect ? 0.42 : 0.18));
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  public playDodge(perfect: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(perfect ? 660 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(perfect ? 220 : 120, now + 0.16);
    gain.gain.setValueAtTime(perfect ? 0.32 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playStagger(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [220, 330, 440, 880].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.02);
      gain.gain.setValueAtTime(0.18, now + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.32);
    });
  }

  public playPlayerHit(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playTelegraph(parryable: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(parryable ? 1046.5 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(parryable ? 1568 : 260, now + 0.09);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playUiClick(confirm = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(confirm ? 680 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(confirm ? 920 : 360, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playGunshot(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = heavy ? 0.19 : 0.12;

    // Punchy low-end slide kick
    const punch = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(heavy ? 310 : 420, now);
    punch.frequency.exponentialRampToValueAtTime(52, now + dur * 0.75);
    pGain.gain.setValueAtTime(heavy ? 0.5 : 0.36, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);
    punch.connect(pGain);
    pGain.connect(this.sfxGain);
    punch.start(now);
    punch.stop(now + dur);

    // Crisp transient crack noise
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2.4);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(heavy ? 1850 : 2600, now);
    hp.Q.setValueAtTime(1.1, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.44 : 0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playVortexPull(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playIceFreeze(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1320, 1760, 2349].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + 0.26);
      g.gain.setValueAtTime(0.16, now + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.3);
    });
  }

  public playFireBurst(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.28;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.3);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);

    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(160, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    bGain.gain.setValueAtTime(0.32, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    boom.connect(bGain);
    bGain.connect(this.sfxGain);
    boom.start(now);
    boom.stop(now + 0.26);
  }

  public playOrePickup(isCore = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isCore ? [880, 1318, 1760] : [740, 1108];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      g.gain.setValueAtTime(0.14, now + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.18);
    });
  }
}

export const soundEngine = new SoundEngine();
