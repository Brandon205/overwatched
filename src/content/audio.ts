// Muffles, distorts and crackles YouTube's audio. level 0 leaves it untouched, 1 is the worst.

interface Chain {
  source: MediaElementAudioSourceNode;
  muffle: BiquadFilterNode;
  grit: WaveShaperNode;
  crackle: GainNode;
  active: boolean;
}

/** Two seconds of silence with random clicks, looped. */
function clicks(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    if (Math.random() < 0.0006) {
      const size = (Math.random() * 2 - 1) * Math.random();
      for (let j = 0; j < 40 && i + j < data.length; j++) data[i + j] = size * (1 - j / 40);
    }
  }
  return buffer;
}

/** Soft clipping that gets harsher with level. Quiet parts are boosted less than the drive suggests. */
function curve(level: number): Float32Array<ArrayBuffer> {
  const drive = 1 + level * 14;
  return Float32Array.from({ length: 1024 }, (_, i) => {
    const x = (i / 1023) * 2 - 1;
    return Math.tanh(x * drive) / Math.tanh(drive) / (1 + level);
  });
}

export class Crackle {
  private ctx: AudioContext | null = null;
  private chains = new Map<HTMLVideoElement, Chain>();
  private level = 0;

  /** Call about once a second with the playing video (if any). */
  update(video: HTMLVideoElement | null, level: number) {
    if (level !== this.level) {
      this.level = level;
      for (const chain of this.chains.values()) this.shape(chain);
    }
    if (level > 0 && video && !this.chains.has(video)) this.hook(video);
    for (const [element, chain] of this.chains) {
      // Clicks are our own sound, so follow the player: silent when paused or muted.
      const audible = !element.paused && !element.muted;
      chain.crackle.gain.value = audible ? this.level * element.volume * 0.5 : 0;
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  stop() {
    this.update(null, 0);
  }

  private hook(video: HTMLVideoElement) {
    // Once a video is routed through an AudioContext it can't be unrouted, and a context that isn't
    // running would silence it. So wait until Chrome will actually let the context run.
    if (!navigator.userActivation.hasBeenActive) return;
    const ctx = (this.ctx ??= new AudioContext());
    if (ctx.state !== 'running') return; // resume() is retried on the next update

    let source: MediaElementAudioSourceNode;
    try {
      source = ctx.createMediaElementSource(video);
    } catch {
      return; // another extension already has this video's audio
    }
    const muffle = ctx.createBiquadFilter();
    const grit = ctx.createWaveShaper();
    const crackle = ctx.createGain();
    const noise = ctx.createBufferSource();
    noise.buffer = clicks(ctx);
    noise.loop = true;
    noise.connect(crackle).connect(ctx.destination);
    noise.start();
    muffle.connect(grit).connect(ctx.destination);

    const chain: Chain = { source, muffle, grit, crackle, active: false };
    source.connect(ctx.destination);
    this.chains.set(video, chain);
    this.shape(chain);
  }

  private shape(chain: Chain) {
    const { source, muffle, grit } = chain;
    const active = this.level > 0;
    if (active) {
      muffle.frequency.value = 9000 - this.level * 7000;
      grit.curve = curve(this.level);
    }
    if (active !== chain.active) {
      chain.active = active;
      source.disconnect();
      source.connect(active ? muffle : source.context.destination);
    }
  }
}
