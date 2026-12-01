/**
 * RADARMe — Mochi figure loader
 * =============================
 *
 * The figure is a Framer component published at a versioned CDN URL. It is
 * browser-only (it touches WebGL and window), so it is imported at runtime in
 * the browser and never resolved by the SSR bundle.
 *
 * `@vite-ignore` keeps Vite from trying to bundle the remote URL; the import
 * happens in the browser, where an https specifier is valid.
 */

export const MOCHI_URL =
  "https://framerusercontent.com/modules/p5r3bpZJHtFIf4Se6dxj/S48SNr4rvJaiRVaz0TUl/Mochi.js";

let cached = null;

export async function loadMochi() {
  if (cached) return cached;
  const mod = await import(/* @vite-ignore */ MOCHI_URL);
  cached = mod.default ?? mod;
  return cached;
}

export default loadMochi;
