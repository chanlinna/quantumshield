
import { x25519 } from "@noble/curves/ed25519.js";

export type X25519KeyPair = {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
};

// Generate an X25519 public and secret key pair.
export function x25519Keygen(): X25519KeyPair {
  const { publicKey, secretKey } = x25519.keygen();

  return { publicKey, secretKey };
}

// Derive a shared secret using our secret key and the other party's public key.
export function x25519SharedSecret(
  secretKey: Uint8Array,
  peerPublicKey: Uint8Array,
): Uint8Array {
  if (secretKey.length !== 32) {
    throw new Error("X25519 secret key must be 32 bytes");
  }

  if (peerPublicKey.length !== 32) {
    throw new Error("X25519 public key must be 32 bytes");
  }

  return x25519.getSharedSecret(secretKey, peerPublicKey);
}
