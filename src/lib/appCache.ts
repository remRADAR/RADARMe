/**
 * RADARMe — Stability Cache & Room Preloader
 * ==========================================
 *
 * Keeps room assets warm, bounds in-memory caches (preventing memory leaks or
 * lag across long corridor-to-room sessions), and guards localStorage writes
 * against quota overflow or corrupt JSON.
 */

const ROOM_MEDIA_MAP: Record<string, string[]> = {
  "/radarmusic": [
    "/media/radarmusic/radar-moon-landing.png",
    "/media/radarmusic/radar-moon-ticker.png",
  ],
  "/media": [
    "/media/framer-home/ticker-logo-01.png",
    "/media/framer-home/ticker-logo-02.png",
    "/media/framer-home/ticker-logo-03.png",
  ],
  "/market": ["/media/brand/stay-aktiv-mark.webp"],
  "/hub": ["/media/brand/stay-aktiv-mark.webp"],
  "/motherland": ["/media/brand/stay-aktiv-mark.webp"],
  "/distribution": ["/media/brand/stay-aktiv-mark.webp"],
};

export class BoundedCache<K, V> {
  private readonly maxEntries: number;
  private readonly store = new Map<K, V>();

  constructor(maxEntries = 32) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  get(key: K): V | undefined {
    const val = this.store.get(key);
    if (val === undefined) return undefined;
    // Refresh recency
    this.store.delete(key);
    this.store.set(key, val);
    return val;
  }

  set(key: K, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
  }

  has(key: K): boolean {
    return this.store.has(key);
  }

  get size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }
}

const warmedUrls = new BoundedCache<string, true>(48);
const imageWarmups = new Map<string, Promise<void>>();

/** Resolve after browser image decoding completes, without blocking forever. */
function warmImage(url: string): Promise<void> {
  const existing = imageWarmups.get(url);
  if (existing) return existing;
  const promise = new Promise<void>((resolve) => {
    if (typeof window === "undefined" || typeof Image === "undefined") {
      resolve();
      return;
    }
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      void img
        .decode()
        .catch(() => undefined)
        .finally(resolve);
    };
    img.onerror = () => resolve();
    img.src = url;
  });
  imageWarmups.set(url, promise);
  return promise;
}

/** Warm the initial hallway art and brand marks before the scene opens. */
export function warmHallwayResources(frameUrls: string[]): Promise<void> {
  const urls = [
    "/media/brand/stay-aktiv-mark.webp",
    "/media/brand/stay-aktiv-wordmark.svg",
    ...new Set(frameUrls),
  ];
  return Promise.all(urls.map(warmImage)).then(() => undefined);
}

/**
 * Safely warm critical images for an opened or upcoming room without ever
 * throwing or spamming duplicate network requests.
 */
export function warmRoomResources(route?: string): string[] {
  const urls = route ? (ROOM_MEDIA_MAP[route] ?? []) : ["/media/brand/stay-aktiv-mark.webp"];
  if (typeof window === "undefined" || typeof Image === "undefined") {
    return urls;
  }
  for (const url of urls) {
    if (warmedUrls.has(url)) continue;
    warmedUrls.set(url, true);
    void warmImage(url);
  }
  return urls;
}

export function safeStorageRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeStorageWrite(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  const serialized = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, serialized);
    return true;
  } catch {
    // Attempt recovering quota by clearing non-essential room customization/cache entries
    try {
      const keys = Object.keys(window.localStorage);
      for (const k of keys) {
        if (k.startsWith("radarme.cache.") && k !== key) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.setItem(key, serialized);
      return true;
    } catch {
      return false;
    }
  }
}
