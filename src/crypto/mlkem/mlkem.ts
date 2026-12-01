import { ml_kem512, ml_kem768 } from "@noble/post-quantum/ml-kem.js";

export type MlkemVariant = "ML-KEM-512" | "ML-KEM-768";
export type MlkemKeyPair = { publicKey: Uint8Array; secretKey: Uint8Array };
export type MlkemEncapsulation = { cipherText: Uint8Array; sharedSecret: Uint8Array };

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
