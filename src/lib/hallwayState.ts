const HALLWAY_ANGLE_KEY = "radarme.hallway.th";
const HALLWAY_ITEM_KEY = "radarme.hallway.lastItemId";

export function loadHallwayMemory(): { th: number | null; lastItemId: string | null } {
  if (typeof window === "undefined") return { th: null, lastItemId: null };
  try {
    const rawTh = window.sessionStorage.getItem(HALLWAY_ANGLE_KEY);
    const th = rawTh !== null ? Number.parseFloat(rawTh) : null;
    const lastItemId = window.sessionStorage.getItem(HALLWAY_ITEM_KEY);
    return {
      th: th !== null && Number.isFinite(th) ? th : null,
      lastItemId: lastItemId || null,
    };
  } catch {
    return { th: null, lastItemId: null };
  }
}

export function saveHallwayMemory(th: number, lastItemId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(HALLWAY_ANGLE_KEY, String(th));
    if (lastItemId !== undefined) {
      if (lastItemId) window.sessionStorage.setItem(HALLWAY_ITEM_KEY, lastItemId);
      else window.sessionStorage.removeItem(HALLWAY_ITEM_KEY);
    }
  } catch {
    /* ignore storage failures */
  }
}
