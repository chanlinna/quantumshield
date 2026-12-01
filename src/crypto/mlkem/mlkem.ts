// ML-KEM (FIPS 203) key encapsulation — placeholder, no crypto implemented yet.

export type MlkemVariant = "ML-KEM-512" | "ML-KEM-768";
export type MlkemKeyPair = { publicKey: Uint8Array; secretKey: Uint8Array };
export type MlkemEncapsulation = { cipherText: Uint8Array; sharedSecret: Uint8Array };

export function mlkemKeygen(variant: MlkemVariant): MlkemKeyPair {
  void variant;
  throw new Error("TODO");
}

export function mlkemEncapsulate(variant: MlkemVariant, publicKey: Uint8Array): MlkemEncapsulation {
  void variant;
  void publicKey;
  throw new Error("TODO");
}

export function mlkemDecapsulate(
  variant: MlkemVariant,
  cipherText: Uint8Array,
  secretKey: Uint8Array,
): Uint8Array {
  void variant;
  void cipherText;
  void secretKey;
  throw new Error("TODO");
}
