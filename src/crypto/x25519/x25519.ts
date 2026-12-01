// X25519 Diffie–Hellman — placeholder, no crypto implemented yet.

export type X25519KeyPair = { publicKey: Uint8Array; secretKey: Uint8Array };

export function x25519Keygen(): X25519KeyPair {
  throw new Error("TODO");
}

export function x25519SharedSecret(secretKey: Uint8Array, peerPublicKey: Uint8Array): Uint8Array {
  void secretKey;
  void peerPublicKey;
  throw new Error("TODO");
}
