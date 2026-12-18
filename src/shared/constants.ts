import type { MethodName } from "./types";

export const METHODS: readonly MethodName[] = ["ML-KEM-512", "ML-KEM-768", "X25519"] as const;

export type ExpectedSizes = { pk: number; sk: number; ct?: number; ss: number };

export const EXPECTED_SIZES: Record<MethodName, ExpectedSizes> = {
  "ML-KEM-512": { pk: 800, sk: 1632, ct: 768, ss: 32 },
  "ML-KEM-768": { pk: 1184, sk: 2400, ct: 1088, ss: 32 },
  X25519: { pk: 32, sk: 32, ss: 32 },
};
