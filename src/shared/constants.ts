import type { MethodName } from "./types";

/** The three key-exchange methods compared in the experiment. */
export const METHODS: readonly MethodName[] = ["ML-KEM-512", "ML-KEM-768", "X25519"] as const;

export type ExpectedSizes = { pk: number; sk: number; ct?: number; ss: number };

/**
 * Expected sizes in bytes (FIPS 203 Table 3, RFC 7748), used only as sanity checks
 * against measured values. pk = public key, sk = secret key, ct = ciphertext (KEM only),
 * ss = shared secret.
 */
export const EXPECTED_SIZES: Record<MethodName, ExpectedSizes> = {
  "ML-KEM-512": { pk: 800, sk: 1632, ct: 768, ss: 32 },
  "ML-KEM-768": { pk: 1184, sk: 2400, ct: 1088, ss: 32 },
  X25519: { pk: 32, sk: 32, ss: 32 },
};
