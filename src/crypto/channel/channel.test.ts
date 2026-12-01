
import { describe, expect, it } from "vitest";
import {
  deriveKey,
  encrypt,
  decrypt,
} from "./channel";

describe("channel (HKDF-SHA256 + AES-256-GCM)", () => {
  const sharedSecret = new Uint8Array(32).fill(1);

  it("encrypts and decrypts a message", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Hello Alice");

    const plaintext = await decrypt(key, sealed);

    expect(plaintext).toBe("Hello Alice");
  });

  it("supports empty messages", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "");

    expect(await decrypt(key, sealed)).toBe("");
    expect(sealed.ciphertext).toHaveLength(16);
  });

  it("supports Unicode messages", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const message = "Hello សួស្តី 👋";

    const sealed = await encrypt(key, message);

    expect(await decrypt(key, sealed)).toBe(message);
  });

  it("generates a fresh IV for each encryption", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");

    const first = await encrypt(key, "Hello");
    const second = await encrypt(key, "Hello");

    expect(first.iv).toHaveLength(12);
    expect(second.iv).toHaveLength(12);
    expect(first.iv).not.toEqual(second.iv);
  });

  it("derives different keys from different secrets", async () => {
    const otherSecret = new Uint8Array(32).fill(2);

    const firstKey = await deriveKey(sharedSecret, "quantumshield");
    const secondKey = await deriveKey(otherSecret, "quantumshield");

    const sealed = await encrypt(firstKey, "Secret message");

    await expect(decrypt(secondKey, sealed)).rejects.toThrow();
  });

  it("rejects modified ciphertext", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    sealed.ciphertext[0] ^= 1;

    await expect(decrypt(key, sealed)).rejects.toThrow();
  });

  it("rejects a modified authentication tag", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    const modified = {
      iv: sealed.iv,
      ciphertext: new Uint8Array(sealed.ciphertext),
    };

    modified.ciphertext[modified.ciphertext.length - 1] ^= 1;

    await expect(decrypt(key, modified)).rejects.toThrow();
  });

  it("rejects a modified IV", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    const modified = {
      iv: new Uint8Array(sealed.iv),
      ciphertext: sealed.ciphertext,
    };

    modified.iv[0] ^= 1;

    await expect(decrypt(key, modified)).rejects.toThrow();
  });

  it("rejects an invalid shared secret length", async () => {
    await expect(
      deriveKey(new Uint8Array(16), "quantumshield"),
    ).rejects.toThrow();
  });
});