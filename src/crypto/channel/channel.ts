// Symmetric channel: HKDF-SHA256 key derivation + AES-256-GCM — placeholder, no crypto implemented yet.

export type Sealed = { iv: Uint8Array; ciphertext: Uint8Array };

/** Derive a 32-byte AES key from a shared secret using HKDF-SHA256. */
export async function deriveKey(sharedSecret: Uint8Array, info: string): Promise<CryptoKey> {
  void sharedSecret;
  void info;
  throw new Error("TODO");
}

/** Encrypt plaintext with AES-256-GCM. */
export async function encrypt(key: CryptoKey, plaintext: string): Promise<Sealed> {
  void key;
  void plaintext;
  throw new Error("TODO");
}

/** Decrypt and verify an AES-256-GCM message. */
export async function decrypt(key: CryptoKey, sealed: Sealed): Promise<string> {
  void key;
  void sealed;
  throw new Error("TODO");
}
