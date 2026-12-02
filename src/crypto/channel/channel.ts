
// Symmetric channel: HKDF-SHA256 key derivation + AES-256-GCM.

// What Bob sends: the 12-byte nonce (iv) and the AES-GCM output. Web Crypto
// appends the 16-byte authentication tag to the encrypted message, so the
// final 16 bytes of 'ciphertext' are the tag and the bytes before them are
// the encrypted message. An empty message gives exactly 16 bytes (tag only).
export type Sealed = {
  iv: Uint8Array;
  ciphertext: Uint8Array;
};

const AES_KEY_LENGTH = 256;
const IV_LENGTH = 12;
const TAG_LENGTH = 128;

// Derive a 32-byte AES key from a shared secret using HKDF-SHA256.
export async function deriveKey(
  sharedSecret: Uint8Array,
  info: string,
): Promise<CryptoKey> {
  if (sharedSecret.length !== 32) {
    throw new Error("Shared secret must be 32 bytes");
  }

  const inputKey = await crypto.subtle.importKey(
    "raw",
    toBufferSource(sharedSecret),
    "HKDF",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toBufferSource(new Uint8Array(32)),
      info: toBufferSource(new TextEncoder().encode(info)),
    },
    inputKey,
    {
      name: "AES-GCM",
      length: AES_KEY_LENGTH,
    },
    false,
    ["encrypt", "decrypt"],
  );
}

// Encrypt plaintext with AES-256-GCM.
export async function encrypt(
  key: CryptoKey,
  plaintext: string,
): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: toBufferSource(iv),
      tagLength: TAG_LENGTH,
    },
    key,
    encoded,
  );

  return {
    iv,
    ciphertext: new Uint8Array(encrypted),
  };
}

// Decrypt and verify an AES-256-GCM message.
export async function decrypt(
  key: CryptoKey,
  sealed: Sealed,
): Promise<string> {
  if (sealed.iv.length !== IV_LENGTH) {
    throw new Error("AES-GCM IV must be 12 bytes");
  }

  if (sealed.ciphertext.length < TAG_LENGTH / 8) {
    throw new Error("Invalid AES-GCM ciphertext");
  }

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: toBufferSource(sealed.iv),
      tagLength: TAG_LENGTH,
    },
    key,
    toBufferSource(sealed.ciphertext),
  );

  return new TextDecoder().decode(decrypted);
}

export function flipTagBit(sealed: Sealed): Sealed {
  const tagBytes = TAG_LENGTH / 8;

  if (sealed.ciphertext.length < tagBytes) {
    throw new Error("Invalid AES-GCM ciphertext");
  }

  const ciphertext = new Uint8Array(sealed.ciphertext);
  ciphertext[ciphertext.length - 1] ^= 1; // lowest bit of the last tag byte

  return { iv: new Uint8Array(sealed.iv), ciphertext };
}

// Make a copy backed by a regular ArrayBuffer for Web Crypto.
function toBufferSource(data: Uint8Array): ArrayBuffer {
  return new Uint8Array(data).buffer as ArrayBuffer;
}
