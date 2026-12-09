# RADARMe Offline App-Shell Caching

RADARMe registers `/radarme-sw.js` after the initial render during an idle period. Registration is an enhancement and is intentionally not on the critical rendering path.

The service worker precaches a small app shell during installation: the root
document, manifest, icons, and the primary background. It does not precache the
retired Framer opening or hero images. Current room imagery remains owned by
the room components and is loaded normally (or through the app resource cache
where explicitly configured).

Requests for those app-shell assets use a cache-first strategy. If an asset is
not yet cached, the service worker fetches it from the network, returns it
immediately, and stores a clone for the next visit. Other application requests
are not intercepted.

The cache is versioned as `radarme-app-v7`. Updating the version in
`public/radarme-sw.js` invalidates older app-shell caches during activation.
The worker calls `skipWaiting()` and `clients.claim()` so an updated cache
becomes active without requiring a second browser session.

Service workers require a secure context in production, which includes HTTPS. Localhost is treated as secure for development. Users can disable service workers or browser storage, in which case the homepage continues to work normally through its network and image fallbacks.
