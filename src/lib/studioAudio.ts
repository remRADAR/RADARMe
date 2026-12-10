/**
 * RADARMe — Studio Background Music & Room Spatial Ducking Engine
 * ===============================================================
 *
 * Plays curated studio tracks automatically in the hallway (`/`) and smoothly
 * ducks the mix (attenuated volume + warm low-pass rolloff) when the visitor
 * steps inside any studio room or twin-door wing, restoring full presence on
 * return to the gallery.
 *
 * The primary source is the owner-supplied Top10RADAR YouTube playlist.
 * A small Web Audio synth remains as a graceful fallback when the YouTube
 * player cannot load, while the same hallway/room spatial mix is preserved.
 */

export interface StudioTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  rootMidi: number;
  chords: number[][];
}

export const STUDIO_PLAYLIST: StudioTrack[] = [
  {
    id: "lagos-after-dark",
    title: "Lagos After Dark",
    artist: "remRADAR Session",
    bpm: 94,
    rootMidi: 50, // D3 minor9 Afro-lounge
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
    rootMidi: 48, // C3 lush midnight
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
    rootMidi: 52, // E3 warm twilight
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
    rootMidi: 45, // A2 dub pad
    chords: [
      [45, 48, 52, 55, 59],
      [43, 47, 50, 53, 57],
      [41, 45, 48, 52, 55],
      [40, 43, 47, 50, 55],
    ],
  },
];

export type AudioEnvironment = "hallway" | "room" | "muted";

export interface AudioMixTargets {
  environment: AudioEnvironment;
  gain: number;
  filterHz: number;
}

/**
 * Pure computation of spatial audio mix targets based on whether the visitor
 * is standing in the main open hallway or stepped inside a room/wing.
 */
export function computeAudioMixTargets(options: {
  inHallway: boolean;
  muted: boolean;
}): AudioMixTargets {
  if (options.muted) {
    return { environment: "muted", gain: 0, filterHz: 420 };
  }
  if (options.inHallway) {
    return { environment: "hallway", gain: 0.28, filterHz: 12000 };
  }
  return { environment: "room", gain: 0.065, filterHz: 620 };
}

export function stepTrackIndex(current: number, delta: 1 | -1, length: number): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/* ------------------------------------------------------------------ */
/* Web Audio Synthesizer & Playlist Scheduler (Browser-only)           */
/* ------------------------------------------------------------------ */

export interface StudioAudioSnapshot {
  trackIndex: number;
  track: StudioTrack;
  playing: boolean;
  muted: boolean;
  ducked: boolean;
  unlocked: boolean;
  source: "top10radar" | "fallback";
}

type Listener = (snapshot: StudioAudioSnapshot) => void;

class StudioAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private timerId: number | null = null;
  private barStep = 0;

  private trackIndex = 0;
  private playing = true;
  private muted = false;
  private inHallway = true;
  private unlocked = false;
  private gestureAttached = false;
  private visibilityAttached = false;
  private youtubeFrame: HTMLIFrameElement | null = null;
  private youtubeReady = false;
  private youtubeLoadTimer: number | null = null;
  private source: "top10radar" | "fallback" = "top10radar";
  private listeners = new Set<Listener>();

  private readonly youtubePlaylistId = "PLZ_5O41VO5Mk";

  getSnapshot(): StudioAudioSnapshot {
    return {
      trackIndex: this.trackIndex,
      track: STUDIO_PLAYLIST[this.trackIndex],
      playing: this.playing,
      muted: this.muted,
      ducked: !this.inHallway,
      unlocked: this.unlocked,
      source: this.source,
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

  /**
   * Called from AppShell whenever pathname or wing/map overlay state updates.
   * Smoothly opens up the filter & volume in the hallway, and tucks music into
   * the room background when the visitor enters a room or twin-door wing.
   */
  setLocation(inHallway: boolean) {
    if (this.inHallway === inHallway) return;
    this.inHallway = inHallway;
    this.youtubeCommand("setVolume", [this.muted ? 0 : inHallway ? 100 : 24]);
    this.applyMixTargets();
    this.emit();
  }

  /**
   * Attempt auto-playback in the hallway; if the browser's autoplay gate holds
   * AudioContext suspended, arm a silent one-shot unlock on first user input.
   */
  initAutoPlay() {
    if (typeof window === "undefined") return;
    // Do NOT mount the YouTube iframe here. The playlist embed is a large
    // third-party payload (its own JS, player, ad and thumbnail requests) and
    // mounting it at page load competed with the hallway's WebGL scene and its
    // artwork textures for bandwidth and main-thread time — measured at ~13s
    // for a single request. The iframe is now created on the first real user
    // gesture (or on an explicit audio control use), which is also the moment
    // browsers lift the autoplay gate, so nothing audible is lost.
    if (!this.gestureAttached) {
      this.gestureAttached = true;
      const unlock = () => {
        this.ensureYouTubeFrame();
        this.unlocked = true;
        this.playing = true;
        this.muted = false;
        this.youtubeCommand("unMute");
        this.youtubeCommand("playVideo");
        this.startFallbackIfNeeded();
        this.applyMixTargets();
        this.emit();
        window.removeEventListener("pointerdown", unlock, true);
        window.removeEventListener("keydown", unlock, true);
        window.removeEventListener("wheel", unlock, true);
      };
      window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
      window.addEventListener("keydown", unlock, { capture: true, passive: true });
      window.addEventListener("wheel", unlock, { capture: true, passive: true });
    }

    if (!this.visibilityAttached && typeof document !== "undefined") {
      this.visibilityAttached = true;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.youtubeCommand("pauseVideo");
          this.stopLoop();
        } else if (!this.muted && this.playing) {
          this.youtubeCommand("playVideo");
          if (this.source === "fallback") this.startFallbackIfNeeded();
        }
      });
    }
  }

  toggleMute() {
    this.ensureYouTubeFrame();
    this.unlocked = true;
    this.muted = !this.muted;
    this.playing = true;
    this.youtubeCommand(this.muted ? "mute" : "unMute");
    this.youtubeCommand("setVolume", [this.muted ? 0 : this.inHallway ? 100 : 24]);
    this.youtubeCommand("playVideo");
    this.startFallbackIfNeeded();
    this.applyMixTargets();
    this.emit();
  }

  togglePlay() {
    this.ensureYouTubeFrame();
    this.unlocked = true;
    this.playing = !this.playing;
    if (this.playing) {
      this.muted = false;
      this.youtubeCommand("playVideo");
      this.startFallbackIfNeeded();
    } else {
      this.youtubeCommand("pauseVideo");
      this.stopLoop();
    }
    this.applyMixTargets();
    this.emit();
  }

  nextTrack(delta: 1 | -1 = 1) {
    this.trackIndex = stepTrackIndex(this.trackIndex, delta, STUDIO_PLAYLIST.length);
    this.barStep = 0;
    this.unlocked = true;
    this.ensureYouTubeFrame();
    this.youtubeCommand(delta > 0 ? "nextVideo" : "previousVideo");
    if (this.playing) this.startFallbackIfNeeded();
    this.emit();
  }

  private ensureYouTubeFrame() {
    if (typeof document === "undefined" || this.youtubeFrame) return;
    const frame = document.createElement("iframe");
    frame.title = "Top10RADAR background playlist";
    frame.allow = "autoplay; encrypted-media";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.position = "fixed";
    frame.style.width = "1px";
    frame.style.height = "1px";
    frame.style.opacity = "0.01";
    frame.style.pointerEvents = "none";
    frame.style.border = "0";
    frame.src = `https://www.youtube.com/embed?listType=playlist&list=${this.youtubePlaylistId}&enablejsapi=1&autoplay=1&mute=1&playsinline=1&controls=0&rel=0&origin=${encodeURIComponent(window.location.origin)}`;
    frame.addEventListener("load", () => {
      this.youtubeReady = true;
      if (this.youtubeLoadTimer !== null) {
        window.clearTimeout(this.youtubeLoadTimer);
        this.youtubeLoadTimer = null;
      }
      this.youtubeCommand("setVolume", [100]);
      if (this.unlocked && this.playing && !this.muted) {
        this.youtubeCommand("unMute");
        this.youtubeCommand("playVideo");
      }
      // The synth is only a load-time fallback. Never layer it under YouTube.
      this.stopLoop();
      this.source = "top10radar";
      this.emit();
    });
    document.body.appendChild(frame);
    this.youtubeFrame = frame;
    this.youtubeLoadTimer = window.setTimeout(() => {
      if (!this.youtubeReady) this.source = "fallback";
      this.emit();
    }, 7000);
  }

  private youtubeCommand(func: string, args: unknown[] = []) {
    const win = this.youtubeFrame?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: "command", func, args }), "https://www.youtube.com");
  }

  private startFallbackIfNeeded() {
    if (this.youtubeReady) {
      this.source = "top10radar";
      this.stopLoop();
      return;
    }
    this.source = "fallback";
    this.ensureContext();
    if (this.ctx?.state === "suspended") void this.ctx.resume();
    this.startLoop();
  }

  private ensureContext() {
    if (this.ctx || typeof window === "undefined") return;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    const ctx = new AudioCtor();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.7;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    filter.connect(master);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.lowPass = filter;
    this.masterGain = master;
    this.applyMixTargets(true);
  }

  private applyMixTargets(immediate = false) {
    if (!this.ctx || !this.masterGain || !this.lowPass) return;
    const targets = computeAudioMixTargets({
      inHallway: this.inHallway,
      muted: this.muted || !this.playing,
    });
    const now = this.ctx.currentTime;
    const tau = immediate ? 0.02 : 0.22;
    this.masterGain.gain.cancelScheduledValues(now);
    this.lowPass.frequency.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, targets.gain), now, tau);
    this.lowPass.frequency.setTargetAtTime(targets.filterHz, now, tau);
  }

  private startLoop() {
    if (this.timerId !== null || typeof window === "undefined") return;
    if (this.ctx?.state === "running") {
      this.triggerStep();
    }
    const tickMs = () => Math.round((60 / STUDIO_PLAYLIST[this.trackIndex].bpm) * 1000 * 0.5);
    const schedule = () => {
      this.timerId = window.setTimeout(() => {
        this.timerId = null;
        if (!this.playing) return;
        if (this.ctx?.state === "running") {
          this.triggerStep();
        }
        schedule();
      }, tickMs());
    };
    schedule();
  }

  private stopLoop() {
    if (this.timerId !== null && typeof window !== "undefined") {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private triggerStep() {
    if (!this.ctx || !this.lowPass) return;
    const ctx = this.ctx;
    const dest = this.lowPass;
    const track = STUDIO_PLAYLIST[this.trackIndex];
    const beatMs = 60 / track.bpm;
    const now = ctx.currentTime;
    const step = this.barStep % 16;
    const chord = track.chords[Math.floor(step / 4) % track.chords.length];

    // Warm Rhodes chord on downbeat of each 4-step bar
    if (step % 4 === 0) {
      const hold = beatMs * 2.1;
      chord.forEach((midi, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(midiToHz(midi), now);

        const peak = idx === 0 ? 0.14 : 0.085;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(peak, now + 0.045 + idx * 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, now + hold);

        osc.connect(g);
        g.connect(dest);
        osc.onended = () => {
          osc.disconnect();
          g.disconnect();
        };
        osc.start(now);
        osc.stop(now + hold + 0.06);
      });

      // Soft sub bass anchor
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(midiToHz(chord[0] - 12), now);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + beatMs * 1.4);
      subOsc.connect(subGain);
      subGain.connect(dest);
      subOsc.onended = () => {
        subOsc.disconnect();
        subGain.disconnect();
      };
      subOsc.start(now);
      subOsc.stop(now + beatMs * 1.5);
    }

    // Subtle syncopated kalimba/rhodes bell pluck on off-beats
    if (step % 2 === 1 && (step % 4 === 1 || step % 8 === 7)) {
      const topNote = chord[(step + 1) % chord.length] + 12;
      const bell = ctx.createOscillator();
      const g = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(midiToHz(topNote), now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.05, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + beatMs * 0.65);
      bell.connect(g);
      g.connect(dest);
      bell.onended = () => {
        bell.disconnect();
        g.disconnect();
      };
      bell.start(now);
      bell.stop(now + beatMs * 0.7);
    }

    this.barStep++;
    if (this.barStep >= 64) {
      this.barStep = 0;
      this.trackIndex = stepTrackIndex(this.trackIndex, 1, STUDIO_PLAYLIST.length);
      this.emit();
    }
  }
}

export const studioAudio = new StudioAudioController();
