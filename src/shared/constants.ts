import type { MethodName } from "./types";

/** The three key-exchange methods compared in the experiment. */
export const METHODS: readonly MethodName[] = ["ML-KEM-512", "ML-KEM-768", "X25519"] as const;

/**
 * Expected sizes in bytes, used as sanity checks against what is actually transmitted.
 * pk = public key, ct = ciphertext (KEM only).
 */
export const EXPECTED_SIZES: Record<MethodName, { pk: number; ct?: number }> = {
  "ML-KEM-512": { pk: 800, ct: 768 },
  "ML-KEM-768": { pk: 1184, ct: 1088 },
  X25519: { pk: 32 },
};
