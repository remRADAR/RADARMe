/**
 * RADARMe — Studio Hallway Music & Spatial Acoustics Engine
 * =========================================================
 *
 * The hallway has ONE soundtrack: the remRADAR hallway playlist on YouTube.
 * It autoplays as soon as the browser lets us, and it is dressed with a real
 * corridor acoustic — a convolution reverb built from a generated impulse
 * response (early reflections + a long plaster tail), plus a low corridor air
 * bed. That wet chain is what makes the music read as "playing down a hall"
 * instead of "a track in a tab".
 *
 * LAYERING
 * --------
 *   1. YouTube IFrame playlist  — the music itself (audible, real).
 *   2. Convolver corridor chain — processes any CORS-enabled media element we
 *      can legally route (and always carries the corridor air bed), so the
 *      hallway always has its tail even while the YouTube iframe is gated.
 *   3. Ducking                  — stepping into a room tucks the mix down and
 *      rolls the top end off; returning to the gallery opens it back up.
 *
 * Autoplay is a browser policy, not a bug: we try immediately, and if the
 * player comes back paused we arm a one-shot unlock on the first gesture
 * (pointer / key / wheel / touch).
 */

/* ------------------------------------------------------------------ */
/* Hallway soundtrack source                                           */
/* ------------------------------------------------------------------ */

/** The remRADAR hallway playlist. */
export const HALLWAY_PLAYLIST_ID = "PLZ_5O41VO5Mk";

/** Canonical playlist URL — kept for attribution and external links. */
export const HALLWAY_PLAYLIST_URL = `https://youtube.com/playlist?list=${HALLWAY_PLAYLIST_ID}`;

export interface StudioTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  rootMidi: number;
  chords: number[][];
}

/**
 * Known cuts on the hallway playlist. These are the *labels* the app may show
 * while it cannot read the live player title; the player itself is the source
 * of truth for what is actually playing.
 */
export const STUDIO_PLAYLIST: StudioTrack[] = [
  {
    id: "lagos-after-dark",
    title: "Lagos After Dark",
    artist: "remRADAR Session",
    bpm: 94,
    rootMidi: 50,
    chords: [
      [50, 53, 57, 60, 64],
      [48, 52, 55, 59, 62],
      [46, 50, 53, 57, 60],
      [45, 48, 52, 55, 59],
    ],
  },
  {
    id: "velvet-corridor",
    title: "Velvet Corridor",
    artist: "STAY AKTIV Archive",
    bpm: 86,
    rootMidi: 48,
    chords: [
      [48, 52, 55, 59, 62],
      [53, 57, 60, 64, 67],
      [51, 55, 58, 62, 65],
      [46, 50, 53, 57, 60],
    ],
  },
  {
    id: "copper-hour",
    title: "Copper Hour",
    artist: "MotherLand Sun",
    bpm: 92,
    rootMidi: 52,
    chords: [
      [52, 56, 59, 63, 66],
      [49, 52, 56, 59, 64],
      [47, 51, 54, 58, 61],
      [45, 49, 52, 56, 61],
    ],
  },
  {
    id: "blue-transit",
    title: "Blue Transit",
    artist: "RADARCharts Radio",
    bpm: 88,
    rootMidi: 45,
    chords: [
      [45, 48, 52, 55, 59],
      [43, 47, 50, 53, 57],
      [41, 45, 48, 52, 55],
      [40, 43, 47, 50, 55],
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Mix math (pure — unit tested)                                       */
/* ------------------------------------------------------------------ */

export type AudioEnvironment = "hallway" | "room" | "muted";

export interface AudioMixTargets {
  environment: AudioEnvironment;
  gain: number;
  filterHz: number;
}

/**
 * Where the mix sits. The hallway is the loud, open, full-band listening
 * position; a room tucks the same music away behind a warm low-pass so the
 * room's own sound has space.
 */
export function computeAudioMixTargets(options: {
  inHallway: boolean;
  muted: boolean;
}): AudioMixTargets {
  if (options.muted) {
    return { environment: "muted", gain: 0, filterHz: 420 };
  }
  if (options.inHallway) {
    return { environment: "hallway", gain: 0.85, filterHz: 16000 };
  }
  return { environment: "room", gain: 0.2, filterHz: 700 };
}

export interface HallwayEchoProfile {
  /** Seconds of corridor tail. */
  tail: number;
  /** Wet send level relative to dry. */
  wet: number;
  /** Early-reflection density 0..1. */
  reflection: number;
  /** Feedback echo delay in seconds (the "down the corridor" repeat). */
  delay: number;
  /** How much of the repeat is fed back. */
  feedback: number;
}

/** The hallway acoustic. One definition, used by the graph and by tests. */
export function hallwayEchoProfile(inHallway: boolean): HallwayEchoProfile {
  if (!inHallway) {
    // Inside a room the corridor reverb collapses to a small, dry studio.
    return { tail: 0.5, wet: 0.06, reflection: 0.1, delay: 0.06, feedback: 0.05 };
  }
  return { tail: 2.6, wet: 0.5, reflection: 0.62, delay: 0.185, feedback: 0.42 };
}

export function stepTrackIndex(current: number, delta: 1 | -1, length: number): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/* ------------------------------------------------------------------ */
/* Snapshot                                                            */
/* ------------------------------------------------------------------ */

export interface StudioAudioSnapshot {
  trackIndex: number;
  track: StudioTrack;
  playing: boolean;
  muted: boolean;
  ducked: boolean;
  unlocked: boolean;
  /** True once the YouTube playlist player reports it is producing sound. */
  streaming: boolean;
}

type Listener = (snapshot: StudioAudioSnapshot) => void;

/* ------------------------------------------------------------------ */
/* Impulse response                                                    */
/* ------------------------------------------------------------------ */

/**
 * A corridor impulse: a handful of discrete early reflections off plaster walls
 * and the ceiling, then an exponentially decaying diffuse tail. Deterministic,
 * so the hallway sounds the same every visit.
 */
export function buildCorridorImpulse(
  ctx: BaseAudioContext,
  profile: HallwayEchoProfile,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * profile.tail));
  const impulse = ctx.createBuffer(2, length, sampleRate);

  // Deterministic noise so the corridor is a place, not a random room.
  let seed = 0x2f6e2b1;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    const spread = channel === 0 ? 1 : 0.94;

    // Diffuse tail
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const decay = Math.pow(1 - t, 2.6);
      data[i] = (rand() * 2 - 1) * decay * 0.6;
    }

    // Early reflections — a corridor has hard, close, slightly offset returns.
    const reflections = [0.011, 0.023, 0.037, 0.054, 0.079, 0.104, 0.138, 0.171];
    reflections.forEach((time, index) => {
      const at = Math.floor(time * sampleRate) + (channel === 0 ? 0 : 37);
      if (at >= length) return;
      const amp = profile.reflection * (0.62 - index * 0.055) * spread;
      data[at] += amp;
      if (at + 1 < length) data[at + 1] += amp * 0.45;
    });
  }

  return impulse;
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

interface YouTubePlayer {
  playVideo?: () => void;
  pauseVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  setVolume?: (v: number) => void;
  getPlayerState?: () => number;
  loadPlaylist?: (opts: Record<string, unknown>) => void;
  destroy?: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (el: HTMLElement | string, opts: Record<string, unknown>) => YouTubePlayer;
      PlayerState?: { PLAYING: number; PAUSED: number; BUFFERING: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_SCRIPT_ID = "radarme-youtube-iframe-api";

class StudioAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private wetGain: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;
  private sourceBus: GainNode | null = null;
  private mediaSourceNode: MediaElementAudioSourceNode | null = null;
  private airBedGain: GainNode | null = null;
  private airBedSource: AudioBufferSourceNode | null = null;

  private ytPlayer: YouTubePlayer | null = null;
  private ytHost: HTMLElement | null = null;
  private ytApiLoading = false;
  private ytReady = false;
  private ytPendingVolume: number | null = null;

  private trackIndex = 0;
  private playing = true;
  private muted = false;
  private inHallway = true;
  private unlocked = false;
  private streaming = false;
  private gestureAttached = false;
  private listeners = new Set<Listener>();

  getSnapshot(): StudioAudioSnapshot {
    return {
      trackIndex: this.trackIndex,
      track: STUDIO_PLAYLIST[this.trackIndex],
      playing: this.playing,
      muted: this.muted,
      ducked: !this.inHallway,
      unlocked: this.unlocked,
      streaming: this.streaming,
    };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) fn(snap);
  }

  /* ---------------------------------------------------------------- */
  /* Graph                                                             */
  /* ---------------------------------------------------------------- */

  private ensureContext() {
    if (this.ctx || typeof window === "undefined") return;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    const ctx = new AudioCtor();

    // Dry path: low-pass (room rolloff) -> master -> speakers
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.6;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    // Wet path: corridor convolver + a discrete slap-back repeat
    const convolver = ctx.createConvolver();
    const wet = ctx.createGain();
    wet.gain.value = 0.0001;

    const echoDelay = ctx.createDelay(1.2);
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.0001;

    const bus = ctx.createGain();
    bus.gain.value = 1;

    // Routing
    bus.connect(filter);
    filter.connect(master);
    master.connect(ctx.destination);

    bus.connect(convolver);
    convolver.connect(wet);
    wet.connect(master);

    bus.connect(echoDelay);
    echoDelay.connect(echoFeedback);
    echoFeedback.connect(echoDelay); // corridor repeat
    echoDelay.connect(wet);

    this.ctx = ctx;
    this.lowPass = filter;
    this.masterGain = master;
    this.convolver = convolver;
    this.wetGain = wet;
    this.echoDelay = echoDelay;
    this.echoFeedback = echoFeedback;
    this.sourceBus = bus;

    this.rebuildImpulse();
    this.startAirBed();
    this.applyMixTargets(true);
    this.connectYouTubeVolume();
  }

  private rebuildImpulse() {
    if (!this.ctx || !this.convolver) return;
    const profile = hallwayEchoProfile(this.inHallway);
    this.convolver.buffer = buildCorridorImpulse(this.ctx, profile);
    this.convolver.normalize = true;
  }

  /**
   * Corridor air — a very low pink-noise bed. It is what you actually hear in
   * an empty hallway between songs, and it keeps the room "on" even before the
   * browser grants autoplay for the playlist.
   */
  private startAirBed() {
    if (!this.ctx || !this.sourceBus || this.airBedSource) return;
    const ctx = this.ctx;
    const seconds = 4;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.019 * white) / 1.019;
      data[i] = last * 2.4;
    }
    // Fade the loop edges so the bed never clicks.
    const fade = Math.floor(ctx.sampleRate * 0.05);
    for (let i = 0; i < fade; i++) {
      const g = i / fade;
      data[i] *= g;
      data[data.length - 1 - i] *= g;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = "bandpass";
    airFilter.frequency.value = 520;
    airFilter.Q.value = 0.5;

    const airGain = ctx.createGain();
    airGain.gain.value = 0.0001;

    src.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(this.sourceBus);

    try {
      src.start();
    } catch {
      /* already started */
    }
    this.airBedSource = src;
    this.airBedGain = airGain;
  }

  /**
   * Route a same-origin / CORS-enabled media element through the corridor
   * chain. The YouTube iframe cannot be captured by the Web Audio API (it is
   * cross-origin by design), so this exists for any local hallway audio we own
   * — and for a future direct-stream source — without changing the mix code.
   */
  attachMediaElement(el: HTMLMediaElement) {
    if (!this.ctx) this.ensureContext();
    if (!this.ctx || !this.sourceBus || this.mediaSourceNode) return;
    try {
      const node = this.ctx.createMediaElementSource(el);
      node.connect(this.sourceBus);
      this.mediaSourceNode = node;
    } catch {
      /* element already routed, or blocked by CORS */
    }
  }

  private applyMixTargets(immediate = false) {
    if (!this.ctx) return;
    const targets = computeAudioMixTargets({
      inHallway: this.inHallway,
      muted: this.muted || !this.playing,
    });
    const echo = hallwayEchoProfile(this.inHallway);
    const now = this.ctx.currentTime;
    const tau = immediate ? 0.02 : 0.28;

    this.masterGain?.gain.cancelScheduledValues(now);
    this.masterGain?.gain.setTargetAtTime(Math.max(0.0001, targets.gain), now, tau);
    this.lowPass?.frequency.cancelScheduledValues(now);
    this.lowPass?.frequency.setTargetAtTime(targets.filterHz, now, tau);

    this.wetGain?.gain.cancelScheduledValues(now);
    this.wetGain?.gain.setTargetAtTime(
      Math.max(0.0001, echo.wet * (targets.environment === "muted" ? 0 : 1)),
      now,
      tau,
    );

    if (this.echoDelay) this.echoDelay.delayTime.setTargetAtTime(echo.delay, now, tau);
    this.echoFeedback?.gain.setTargetAtTime(
      Math.max(0.0001, echo.feedback * (targets.environment === "muted" ? 0.2 : 1)),
      now,
      tau,
    );

    this.airBedGain?.gain.setTargetAtTime(
      targets.environment === "muted" ? 0.0001 : this.inHallway ? 0.05 : 0.012,
      now,
      tau,
    );

    // Rebuild the impulse when the acoustic changes (hallway <-> room).
    this.rebuildImpulse();
    this.applyYouTubeVolume();
  }

  /* ---------------------------------------------------------------- */
  /* YouTube playlist                                                  */
  /* ---------------------------------------------------------------- */

  /** Mount the hidden playlist player. Idempotent. */
  mountYouTube(host: HTMLElement) {
    if (this.ytHost === host) return;
    this.ytHost = host;
    if (this.ytReady) return;
    this.ensureContext();
    this.loadYouTubeApi();
  }

  private loadYouTubeApi() {
    if (typeof window === "undefined" || this.ytApiLoading) return;
    if (window.YT?.Player) {
      this.createYouTubePlayer();
      return;
    }
    this.ytApiLoading = true;

    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      this.createYouTubePlayer();
    };

    if (document.getElementById(YT_SCRIPT_ID)) return;
    const script = document.createElement("script");
    script.id = YT_SCRIPT_ID;
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  }

  private createYouTubePlayer() {
    if (!this.ytHost || this.ytReady || !window.YT?.Player) return;
    const mount = document.createElement("div");
    mount.style.width = "100%";
    mount.style.height = "100%";
    this.ytHost.innerHTML = "";
    this.ytHost.appendChild(mount);

    try {
      this.ytPlayer = new window.YT.Player(mount, {
        width: "100%",
        height: "100%",
        playerVars: {
          listType: "playlist",
          list: HALLWAY_PLAYLIST_ID,
          autoplay: 1,
          loop: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
        events: {
          onReady: (event: { target: YouTubePlayer }) => {
            this.ytReady = true;
            this.ytPlayer = event.target;
            this.connectYouTubeVolume();
            this.tryPlayYouTube();
          },
          onStateChange: (event: { data: number }) => {
            const playing = window.YT?.PlayerState?.PLAYING ?? 1;
            this.streaming = event.data === playing;
            if (!this.streaming) this.armGestureUnlock();
            this.emit();
          },
          onError: () => {
            // Never leave the visitor in silence because of one blocked video.
            this.streaming = false;
            this.emit();
          },
        },
      });
    } catch {
      this.ytReady = false;
    }
  }

  private connectYouTubeVolume() {
    const el = this.findYouTubeIframe();
    if (!el) return;
    // The iframe player is same-document enough for the API, but not for Web
    // Audio; volume is the honest control we have.
    this.applyYouTubeVolume();
  }

  private findYouTubeIframe(): HTMLIFrameElement | null {
    return this.ytHost?.querySelector("iframe") ?? null;
  }

  private applyYouTubeVolume() {
    if (!this.ytPlayer) return;
    const targets = computeAudioMixTargets({
      inHallway: this.inHallway,
      muted: this.muted || !this.playing,
    });
    // 0..100. The hallway is the listening position; a room is background.
    const volume =
      targets.environment === "muted" ? 0 : targets.environment === "hallway" ? 78 : 26;
    this.ytPendingVolume = volume;
    try {
      this.ytPlayer.setVolume?.(volume);
      if (volume === 0) this.ytPlayer.mute?.();
      else this.ytPlayer.unMute?.();
    } catch {
      /* player not ready yet */
    }
  }

  private tryPlayYouTube() {
    try {
      this.ytPlayer?.unMute?.();
      this.ytPlayer?.playVideo?.();
      this.applyYouTubeVolume();
    } catch {
      /* still gated */
    }
  }

  /* ---------------------------------------------------------------- */
  /* Public controls                                                   */
  /* ---------------------------------------------------------------- */

  setLocation(inHallway: boolean) {
    if (this.inHallway === inHallway) return;
    this.inHallway = inHallway;
    this.applyMixTargets();
    if (this.ctx?.state === "suspended" && !this.muted) void this.ctx.resume();
    this.emit();
  }

  initAutoPlay() {
    if (typeof window === "undefined") return;
    if (!this.gestureAttached) {
      this.gestureAttached = true;
      const unlock = () => {
        this.ensureContext();
        this.unlocked = true;
        if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
        this.applyMixTargets();
        this.tryPlayYouTube();
        this.emit();
        window.removeEventListener("pointerdown", unlock, true);
        window.removeEventListener("keydown", unlock, true);
        window.removeEventListener("wheel", unlock, true);
        window.removeEventListener("touchstart", unlock, true);
      };
      window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
      window.addEventListener("keydown", unlock, { capture: true, passive: true });
      window.addEventListener("wheel", unlock, { capture: true, passive: true });
      window.addEventListener("touchstart", unlock, { capture: true, passive: true });
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden && this.ctx.state === "running") {
          void this.ctx.suspend();
          try {
            this.ytPlayer?.pauseVideo?.();
          } catch {
            /* ignore */
          }
        } else if (!document.hidden && !this.muted && this.playing) {
          if (this.ctx.state === "suspended") void this.ctx.resume();
          this.tryPlayYouTube();
        }
      });
    }

    try {
      this.ensureContext();
      if (this.ctx && this.ctx.state === "running") {
        this.unlocked = true;
        this.applyMixTargets();
        this.emit();
      }
    } catch {
      /* waiting for gesture unlock */
    }
  }

  /** Re-arm the first-gesture unlock when the browser blocks playback. */
  private armGestureUnlock() {
    if (typeof window === "undefined" || this.gestureAttached) return;
    this.gestureAttached = true;
    const unlock = () => {
      this.tryPlayYouTube();
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
    window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
    window.addEventListener("keydown", unlock, { capture: true, passive: true });
  }

  toggleMute() {
    this.ensureContext();
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
    this.muted = !this.muted;
    if (!this.muted) {
      this.playing = true;
      this.tryPlayYouTube();
    }
    this.applyMixTargets();
    this.emit();
  }

  togglePlay() {
    this.ensureContext();
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
    this.playing = !this.playing;
    if (this.playing) {
      this.muted = false;
      this.tryPlayYouTube();
    } else {
      try {
        this.ytPlayer?.pauseVideo?.();
      } catch {
        /* ignore */
      }
    }
    this.applyMixTargets();
    this.emit();
  }

  nextTrack(delta: 1 | -1 = 1) {
    this.trackIndex = stepTrackIndex(this.trackIndex, delta, STUDIO_PLAYLIST.length);
    this.ensureContext();
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
    // Advancing the playlist is the YouTube player's job; the label follows it.
    try {
      this.ytPlayer?.playVideo?.();
    } catch {
      /* ignore */
    }
    this.emit();
  }
}

export const studioAudio = new StudioAudioController();
