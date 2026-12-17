import { beforeEach, vi } from "vitest";

// crypto.randomUUID polyfill (jsdom doesn't always expose it)
if (!globalThis.crypto?.randomUUID) {
  const g = globalThis as unknown as { crypto: Crypto };
  const randomUUID = (() =>
    "00000000-0000-4000-8000-" +
    Math.random().toString(16).slice(2, 14).padEnd(12, "0")) as Crypto["randomUUID"];
  g.crypto = { ...g.crypto, randomUUID } as Crypto;
}

// Node >= 25 exposes an experimental global `localStorage` that is unusable
// without --localstorage-file and shadows jsdom's working Storage. Swap in
// jsdom's implementation when the global one is broken.
{
  const g = globalThis as unknown as { localStorage?: Storage; jsdom?: { window: Window } };
  let usable = false;
  try {
    g.localStorage?.setItem("__probe__", "1");
    g.localStorage?.removeItem("__probe__");
    usable = Boolean(g.localStorage);
  } catch {
    usable = false;
  }
  if (!usable && g.jsdom?.window?.localStorage) {
    Object.defineProperty(globalThis, "localStorage", { value: g.jsdom.window.localStorage, configurable: true });
  }
}

// Fresh cookies + storage before each test so nothing leaks between cases.
beforeEach(() => {
  vi.restoreAllMocks();
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
  document.cookie
    .split(";")
    .map((c) => c.split("=")[0].trim())
    .filter(Boolean)
    .forEach((name) => {
      document.cookie = `${name}=; Max-Age=0; path=/`;
    });
});
