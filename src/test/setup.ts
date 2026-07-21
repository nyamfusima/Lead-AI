import { beforeEach, vi } from "vitest";

// crypto.randomUUID polyfill (jsdom doesn't always expose it)
if (!globalThis.crypto?.randomUUID) {
  const g = globalThis as unknown as { crypto: Crypto };
  const randomUUID = (() =>
    "00000000-0000-4000-8000-" +
    Math.random().toString(16).slice(2, 14).padEnd(12, "0")) as Crypto["randomUUID"];
  g.crypto = { ...g.crypto, randomUUID } as Crypto;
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
