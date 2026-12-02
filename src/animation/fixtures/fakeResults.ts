import { EXPECTED_SIZES } from "../../shared/constants";
import type { MethodName, MethodResult, Timing, Transmitted } from "../../shared/types";

/**
 * FAKE data for building the animation before it is wired to real runs (issue #5).
 * Times are round made-up numbers, not measurements. Labels match runExchange in
 * src/crypto/exchange.ts. Replaced by real results in issue #6.
 */
const FAKE_US: Record<MethodName, Record<string, number>> = {
  "ML-KEM-512": { keygen: 500, encaps: 550, decaps: 700, hkdf: 20, encrypt: 30, decrypt: 30 },
  "ML-KEM-768": { keygen: 700, encaps: 800, decaps: 1050, hkdf: 20, encrypt: 30, decrypt: 30 },
  X25519: { keygen: 400, kex: 900, hkdf: 20, encrypt: 30, decrypt: 30 },
};

const AES_GCM_IV = 12;
const AES_GCM_TAG = 16;

const timing = (us: number): Timing => ({ median: us, min: us * 0.9, max: us * 1.3 });

const fakeHex = (bytes: number): string =>
  Array.from({ length: Math.min(bytes, 8) }, (_, i) => ((i * 47 + bytes) % 256).toString(16).padStart(2, "0")).join("");

const item = (label: string, from: "Bob" | "Alice", bytes: number): Transmitted => ({
  label,
  from,
  bytes,
  hex: fakeHex(bytes),
});

export function makeFakeResult(method: MethodName, message: string): MethodResult {
  const size = EXPECTED_SIZES[method];
  const sealed = [
    item("AES-GCM IV", "Bob", AES_GCM_IV),
    item("AES-GCM ciphertext + tag", "Bob", new TextEncoder().encode(message).length + AES_GCM_TAG),
  ];
  const transmitted: Transmitted[] =
    method === "X25519"
      ? [item("Alice public key", "Alice", size.pk), item("Bob public key", "Bob", size.pk), ...sealed]
      : [item("Alice public key", "Alice", size.pk), item("ML-KEM ciphertext", "Bob", size.ct ?? 0), ...sealed];
  const us = FAKE_US[method];
  const timings = Object.fromEntries(Object.entries(us).map(([op, v]) => [op, timing(v)]));
  return {
    method,
    correct: { secretsMatch: true, tagValid: true, plaintextMatches: true },
    decryptedMessage: message,
    transmitted,
    timings,
    totalUs: Object.values(us).reduce((a, b) => a + b, 0),
    totalBytes: transmitted.reduce((a, t) => a + t.bytes, 0),
  };
}

export function makeFakeResults(message: string): MethodResult[] {
  return (["ML-KEM-512", "ML-KEM-768", "X25519"] as const).map((m) => makeFakeResult(m, message));
}
