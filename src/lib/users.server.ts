/**
 * User accounts — the server API.
 * ===============================
 *
 * The rest of the server talks to this module, never to a store directly. It
 * resolves one store per isolate:
 *
 * - On Cloudflare Workers (and in miniflare dev) the D1 binding `DB` from
 *   `wrangler.json` backs the table. Nitro's cloudflare handler exposes the
 *   request environment on `globalThis.__env__`; with `nodejs_compat` the same
 *   bindings also appear on `process.env`. Both are checked.
 * - On Node — `vite dev`, the contract tests, the seed CLI — the
 *   better-sqlite3 file store is used, exactly as before this file existed.
 *
 * The Node store must never reach the production worker bundle (workerd
 * cannot load a native addon), so its import sits behind
 * `import.meta.env.DEV`: Vite compiles that to `false` for builds and
 * tree-shakes the branch, the native addon and this file's Node path away.
 * The esbuild-based contract runner and seed CLI define
 * `import.meta.env.DEV` as `true` so they keep using the Node store.
 *
 * Unlike the pre-D1 API, every function is async: D1 is an async API, and the
 * callers (server functions, tests, CLI) await these calls.
 */

import type {
  CreateUserInput,
  CreateUserResult,
  ProfilePatch,
  PublicUser,
  UpdateProfileResult,
  UserStore,
} from "./users.core";

import { createD1Store, type D1DatabaseLike } from "./users.store";

let cachedStore: UserStore | undefined;
let nodeStorePromise: Promise<UserStore> | undefined;

/** The per-request Workers environment Nitro's cloudflare handler exposes. */
function cloudflareEnv(): Record<string, unknown> | undefined {
  const g = globalThis as { __env__?: Record<string, unknown> };
  return g.__env__;
}

function isWorkersRuntime(): boolean {
  return (
    typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers"
  );
}

async function getD1Binding(): Promise<D1DatabaseLike | null> {
  const fromGlobal = cloudflareEnv()?.DB;
  if (fromGlobal) return fromGlobal as D1DatabaseLike;

  // With nodejs_compat, secrets and vars are populated onto process.env.
  if (typeof process !== "undefined") {
    const fromProcess = (process.env as Record<string, unknown> | undefined)?.DB;
    if (fromProcess) return fromProcess as D1DatabaseLike;
  }

  return null;
}

/** Dev/CLI-only: the Node store, loaded lazily. Never bundled for Workers. */
async function loadNodeStore(): Promise<UserStore> {
  if (!nodeStorePromise) {
    nodeStorePromise = import("./users.store.node").then((m) => m.createNodeStore());
  }
  return nodeStorePromise;
}

async function store(): Promise<UserStore> {
  if (cachedStore) return cachedStore;

  const d1 = await getD1Binding();
  if (d1) {
    cachedStore = createD1Store(async () => d1);
    return cachedStore;
  }

  if (isWorkersRuntime()) {
    throw new Error(
      "[RADARMe] The D1 binding `DB` was not found in the Workers environment. " +
        "Add a d1_databases binding to wrangler.json; the deploy workflow " +
        "resolves the database id automatically.",
    );
  }

  if (import.meta.env.DEV) {
    cachedStore = await loadNodeStore();
    return cachedStore;
  }

  throw new Error(
    "[RADARMe] No user store is available: no D1 binding, and the Node " +
      "(better-sqlite3) store is only compiled into development builds.",
  );
}

/**
 * Parse the stored genre JSON... lives in `users.core`; this module re-exports
 * only the async account API.
 */

export async function findUserByEmail(email: string): Promise<PublicUser | null> {
  return (await store()).findUserByEmail(email);
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  return (await store()).findUserById(id);
}

export async function countUsers(): Promise<number> {
  return (await store()).countUsers();
}

export async function createUser(input: CreateUserInput): Promise<CreateUserResult> {
  return (await store()).createUser(input);
}

/**
 * Create an account from a pre-computed hash.
 *
 * The seed CLI uses this so a password never has to be passed on a command
 * line (where it would land in shell history and in the process list).
 */
export async function createUserWithHash(input: {
  email: string;
  passwordHash: string;
  displayName?: string;
  role?: "artist" | "admin";
}): Promise<CreateUserResult> {
  return (await store()).createUserWithHash(input);
}

/**
 * Check an email/password pair.
 *
 * Returns the user on success and null on any failure. An unknown email still
 * pays the cost of a scrypt verification, so the two failure modes are not
 * distinguishable by timing.
 */
export async function authenticate(email: string, password: string): Promise<PublicUser | null> {
  return (await store()).authenticate(email, password);
}

/** Replace a user's password. Returns false when the user does not exist. */
export async function setPassword(userId: string, password: string): Promise<boolean> {
  return (await store()).setPassword(userId, password);
}

/**
 * Update the artist's own profile fields.
 *
 * Only the fields present in `patch` are written. `username` is validated by
 * the store; the UNIQUE index is the real guard, so two artists racing for
 * the same handle produce a clean "taken" answer, not a 500.
 */
export async function updateProfile(
  userId: string,
  patch: ProfilePatch,
): Promise<UpdateProfileResult> {
  return (await store()).updateProfile(userId, patch);
}

/** Mark the account's email as verified. Returns false when it does not exist. */
export async function markEmailVerified(userId: string): Promise<boolean> {
  return (await store()).markEmailVerified(userId);
}

/** Record that onboarding finished. Returns false when the account is gone. */
export async function markOnboarded(userId: string): Promise<boolean> {
  return (await store()).markOnboarded(userId);
}

/**
 * Close the underlying handle when there is one (Node only; D1 needs no
 * close). Used by the contract tests and the seed CLI.
 */
export async function closeDb(): Promise<void> {
  if (nodeStorePromise) {
    const node = await import("./users.store.node");
    node.closeDb();
  }
}
