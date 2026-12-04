/**
 * Service worker registration + stale-chunk recovery.
 *
 * `vite:preloadError` fires when a dynamic `import()` of a build chunk fails —
 * typically because the browser is holding an HTML document (or a service
 * worker cache entry) from a previous deploy, so it requests hashed chunk
 * filenames that no longer exist. Safari surfaces this to the user as
 * "Importing a module script failed".
 *
 * The only correct recovery is a single hard reload, which fetches the current
 * document and therefore the current chunk names. The sessionStorage flag stops
 * a reload loop if the chunk is genuinely missing (a broken deploy) — in that
 * case we let the error surface instead of reloading forever.
 */

const RELOAD_FLAG = "radarme:chunk-reload";

let preloadErrorHandlerInstalled = false;

export function installPreloadErrorRecovery() {
  if (typeof window === "undefined" || preloadErrorHandlerInstalled) return;
  preloadErrorHandlerInstalled = true;

  window.addEventListener("vite:preloadError", (event) => {
    // Prevent Vite's default behaviour of rethrowing into the console.
    event.preventDefault();

    try {
      if (sessionStorage.getItem(RELOAD_FLAG) === "1") {
        // Already reloaded once for this session: the chunk is really gone.
        // Clear the flag so a later deploy can recover, and let it fail loudly.
        sessionStorage.removeItem(RELOAD_FLAG);
        console.error("[RADARMe] A build chunk failed to load twice; not reloading again.");
        return;
      }
      sessionStorage.setItem(RELOAD_FLAG, "1");
    } catch {
      // sessionStorage can throw in private mode; reloading once is still safe.
    }

    window.location.reload();
  });

  // A successful boot means the chunks resolved, so clear the guard.
  window.addEventListener("load", () => {
    try {
      sessionStorage.removeItem(RELOAD_FLAG);
    } catch {
      // ignore
    }
  });
}

export function registerRadarMeServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  const register = () => {
    void navigator.serviceWorker
      .register("/radarme-sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Offline caching is an enhancement; a registration failure must not affect the app.
      });
  };

  const idleWindow = window as Window & {
    requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  };

  if (idleWindow.requestIdleCallback) {
    idleWindow.requestIdleCallback(register, { timeout: 2500 });
  } else {
    window.setTimeout(register, 1);
  }
}
