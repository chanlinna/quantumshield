import { ml_kem512, ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { EXPECTED_SIZES } from "../../shared/constants";

export type MlkemVariant = "ML-KEM-512" | "ML-KEM-768";
export type MlkemKeyPair = { publicKey: Uint8Array; secretKey: Uint8Array };
export type MlkemEncapsulation = { cipherText: Uint8Array; sharedSecret: Uint8Array };
export type MlkemSizes = { pk: number; sk: number; ct: number; ss: number };
export type MlkemSizeCheck = {
  variant: MlkemVariant;
  measured: MlkemSizes;
  expected: MlkemSizes;
  ok: boolean;
};

export const MLKEM_VARIANTS: readonly MlkemVariant[] = ["ML-KEM-512", "ML-KEM-768"];

const KEM = {
  "ML-KEM-512": ml_kem512,
  "ML-KEM-768": ml_kem768,
} as const;

/** Alice: generate a key pair. */
export function mlkemKeygen(variant: MlkemVariant): MlkemKeyPair {
  const { publicKey, secretKey } = KEM[variant].keygen();
  return { publicKey, secretKey };
}

/** Bob: create a random shared secret and lock it with Alice's public key. */
export function mlkemEncapsulate(variant: MlkemVariant, publicKey: Uint8Array): MlkemEncapsulation {
  const { cipherText, sharedSecret } = KEM[variant].encapsulate(publicKey);
  return { cipherText, sharedSecret };
}

/** Alice: unlock the ciphertext with her secret key to recover the shared secret. */
export function mlkemDecapsulate(
  variant: MlkemVariant,
  cipherText: Uint8Array,
  secretKey: Uint8Array,
): Uint8Array {
  return KEM[variant].decapsulate(cipherText, secretKey);
}

/** Run a real exchange and measure every value's length in bytes. */
export function mlkemMeasureSizes(variant: MlkemVariant): MlkemSizes {
  const { publicKey, secretKey } = mlkemKeygen(variant);
  const { cipherText, sharedSecret } = mlkemEncapsulate(variant, publicKey);
  return {
    pk: publicKey.length,
    sk: secretKey.length,
    ct: cipherText.length,
    ss: sharedSecret.length,
  };
}

/** Compare measured sizes with EXPECTED_SIZES. */
export function mlkemCheckSizes(variant: MlkemVariant): MlkemSizeCheck {
  const measured = mlkemMeasureSizes(variant);
  const { pk, sk, ct, ss } = EXPECTED_SIZES[variant];
  const expected = { pk, sk, ct: ct ?? 0, ss };
  const ok =
    measured.pk === expected.pk &&
    measured.sk === expected.sk &&
    measured.ct === expected.ct &&
    measured.ss === expected.ss;
  return { variant, measured, expected, ok };
}
