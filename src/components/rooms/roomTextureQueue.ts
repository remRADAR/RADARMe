/**
 * Bounded, priority-ordered texture loading for the room stages.
 *
 * The hallway already streams its 24 wall pieces through a bounded queue
 * (see StudioHallway3D.tsx). The rooms did not: every wall-mounted exhibit
 * fired its own `TextureLoader.load()` in the same tick, so a room with a
 * dozen brand marks opened a dozen sockets at once and competed with the
 * scene build for bandwidth and main-thread time.
 *
 * This mirrors the hallway policy exactly:
 *   - at most `concurrency` requests in flight,
 *   - the `priorityCount` exhibits nearest the visitor resolve first,
 *   - everything else streams in behind the already-visible scene,
 *   - a hard `readyTimeoutMs` ceiling so one stalled request can never hold
 *     the reveal.
 */

export const ROOM_TEXTURE_CONCURRENCY = 4;
export const ROOM_TEXTURE_PRIORITY_COUNT = 4;
export const ROOM_TEXTURE_READY_TIMEOUT_MS = 2500;

export interface RoomTextureTask {
  /** Stable key, used to dedupe and to report which task settled. */
  key: string;
  /** Distance from the visitor's resting eye position; smaller loads first. */
  distance: number;
  /** Kick off the actual load. Must call `done()` exactly once. */
  start: (done: () => void) => void;
}

export interface RoomTextureQueue {
  /** Queue a task. Safe to call after `cancel()` — it is then ignored. */
  enqueue: (task: RoomTextureTask) => void;
  /** Fires once the priority lane has settled, or at the ceiling. */
  onReady: (cb: () => void) => void;
  /** Stop everything: queued tasks never start, in-flight ones are ignored. */
  cancel: () => void;
  /** Live counters, for tests and diagnostics. */
  stats: () => { queued: number; active: number; settled: number; peakActive: number };
}

export function createRoomTextureQueue(options?: {
  concurrency?: number;
  priorityCount?: number;
  readyTimeoutMs?: number;
}): RoomTextureQueue {
  const concurrency = options?.concurrency ?? ROOM_TEXTURE_CONCURRENCY;
  const priorityCount = options?.priorityCount ?? ROOM_TEXTURE_PRIORITY_COUNT;
  const readyTimeoutMs = options?.readyTimeoutMs ?? ROOM_TEXTURE_READY_TIMEOUT_MS;

  const priorityQueue: RoomTextureTask[] = [];
  const backgroundQueue: RoomTextureTask[] = [];
  const seen = new Set<string>();

  let active = 0;
  let settled = 0;
  let peakActive = 0;
  let cancelled = false;
  let readyFired = false;
  let priorityOutstanding = 0;
  let readyCb: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const fireReady = () => {
    if (readyFired) return;
    readyFired = true;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    readyCb?.();
  };

  const pump = () => {
    if (cancelled) return;
    while (active < concurrency) {
      const task = priorityQueue.shift() ?? backgroundQueue.shift();
      if (!task) break;
      active += 1;
      if (active > peakActive) peakActive = active;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        active -= 1;
        settled += 1;
        if (priorityOutstanding > 0) {
          priorityOutstanding -= 1;
          if (priorityOutstanding === 0) fireReady();
        }
        pump();
      };
      try {
        task.start(finish);
      } catch {
        // A throwing loader must not wedge the pool.
        finish();
      }
    }
  };

  return {
    enqueue(task) {
      if (cancelled || seen.has(task.key)) return;
      seen.add(task.key);
      // Priority lane is the nearest N exhibits; the rest stream behind.
      if (priorityQueue.length + backgroundQueue.length < priorityCount) {
        priorityQueue.push(task);
        // Nearest first, so the wall the visitor opens on completes first.
        priorityQueue.sort((a, b) => a.distance - b.distance);
        priorityOutstanding += 1;
      } else {
        backgroundQueue.push(task);
        backgroundQueue.sort((a, b) => a.distance - b.distance);
      }
      pump();
    },
    onReady(cb) {
      readyCb = cb;
      if (priorityOutstanding === 0) {
        fireReady();
        return;
      }
      // Safety net: never let a hung request hold the reveal.
      timer = setTimeout(fireReady, readyTimeoutMs);
    },
    cancel() {
      cancelled = true;
      priorityQueue.length = 0;
      backgroundQueue.length = 0;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
    stats() {
      return {
        queued: priorityQueue.length + backgroundQueue.length,
        active,
        settled,
        peakActive,
      };
    },
  };
}
