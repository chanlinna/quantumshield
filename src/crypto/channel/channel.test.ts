
import { describe, expect, it } from "vitest";
import {
  deriveKey,
  encrypt,
  decrypt,
  flipTagBit,
} from "./channel";
import { METHODS } from "../../shared/constants";
import type { MethodName } from "../../shared/types";
import { mlkemDecapsulate, mlkemEncapsulate, mlkemKeygen } from "../mlkem/mlkem";
import { x25519Keygen, x25519SharedSecret } from "../x25519/x25519";

// Alice's and Bob's shared secrets for one method, made with the real key exchange code.
function sharedSecrets(method: MethodName): { alice: Uint8Array; bob: Uint8Array } {
  if (method === "X25519") {
    const alice = x25519Keygen();
    const bob = x25519Keygen();
    return {
      alice: x25519SharedSecret(alice.secretKey, bob.publicKey),
      bob: x25519SharedSecret(bob.secretKey, alice.publicKey),
    };
  }
  const alice = mlkemKeygen(method);
  const { cipherText, sharedSecret } = mlkemEncapsulate(method, alice.publicKey);
  return { alice: mlkemDecapsulate(method, cipherText, alice.secretKey), bob: sharedSecret };
}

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

  it("derives different keys from the same secret with a different info", async () => {
    const keyA = await deriveKey(sharedSecret, "quantumshield-a");
    const keyB = await deriveKey(sharedSecret, "quantumshield-b");
    const sameAsA = await deriveKey(sharedSecret, "quantumshield-a");

    const sealed = await encrypt(keyA, "Secret message");

    await expect(decrypt(keyB, sealed)).rejects.toThrow();
    expect(await decrypt(sameAsA, sealed)).toBe("Secret message");
  });

  it.each([
    { name: "0 bytes", message: "" },
    { name: "1 byte", message: "a" },
    { name: "15 bytes", message: "a".repeat(15) },
    { name: "16 bytes", message: "a".repeat(16) },
    { name: "100 bytes", message: "a".repeat(100) },
    { name: "5000 bytes", message: "a".repeat(5000) },
    { name: "Unicode", message: "Hello សួស្តី 👋" },
  ])("ciphertext is plaintext length + 16 bytes ($name)", async ({ message }) => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const plaintextBytes = new TextEncoder().encode(message).length;

    const sealed = await encrypt(key, message);

    expect(sealed.ciphertext).toHaveLength(plaintextBytes + 16);
  });

  it("rejects a ciphertext shorter than the 16-byte tag with a clear error", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    const truncated = { iv: sealed.iv, ciphertext: sealed.ciphertext.slice(0, 10) };

    await expect(decrypt(key, truncated)).rejects.toThrow("Invalid AES-GCM ciphertext");
  });

  it("rejects a ciphertext with its last byte cut off", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    const truncated = { iv: sealed.iv, ciphertext: sealed.ciphertext.slice(0, -1) };

    await expect(decrypt(key, truncated)).rejects.toThrow();
  });

  it.each(METHODS)("works with real %s shared secrets (Bob encrypts, Alice decrypts)", async (method) => {
    const secrets = sharedSecrets(method);
    const bobKey = await deriveKey(secrets.bob, "QuantumShield");
    const aliceKey = await deriveKey(secrets.alice, "QuantumShield");

    const sealed = await encrypt(bobKey, "Hello Alice!");

    expect(await decrypt(aliceKey, sealed)).toBe("Hello Alice!");
  });
});

describe("flipTagBit", () => {
  const sharedSecret = new Uint8Array(32).fill(1);

  function differingBits(a: Uint8Array, b: Uint8Array): number[] {
    const positions: number[] = [];
    for (let i = 0; i < a.length; i++) {
      for (let bit = 0; bit < 8; bit++) {
        if (((a[i] ^ b[i]) >> bit) & 1) positions.push(i * 8 + bit);
      }
    }
    return positions;
  }

  it("returns a new object and does not change the original", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");
    const ivBefore = new Uint8Array(sealed.iv);
    const ciphertextBefore = new Uint8Array(sealed.ciphertext);

    const tampered = flipTagBit(sealed);

    expect(tampered).not.toBe(sealed);
    expect(tampered.ciphertext).not.toBe(sealed.ciphertext);
    expect(sealed.iv).toEqual(ivBefore);
    expect(sealed.ciphertext).toEqual(ciphertextBefore);
  });

  it("flips exactly one bit, inside the last 16 bytes (the tag)", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    const tampered = flipTagBit(sealed);
    const bits = differingBits(sealed.ciphertext, tampered.ciphertext);

    expect(tampered.iv).toEqual(sealed.iv);
    expect(tampered.ciphertext).toHaveLength(sealed.ciphertext.length);
    expect(bits).toHaveLength(1);
    expect(bits[0]).toBeGreaterThanOrEqual((sealed.ciphertext.length - 16) * 8);
  });

  it("leaves the encrypted message bytes unchanged", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");
    const messagePart = sealed.ciphertext.length - 16;

    const tampered = flipTagBit(sealed);

    expect(tampered.ciphertext.slice(0, messagePart)).toEqual(
      sealed.ciphertext.slice(0, messagePart),
    );
  });

  it("makes decrypt reject the message, while the original still opens", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "Secret message");

    await expect(decrypt(key, flipTagBit(sealed))).rejects.toThrow();
    expect(await decrypt(key, sealed)).toBe("Secret message");
  });

  it("works for an empty message (the ciphertext is only the tag)", async () => {
    const key = await deriveKey(sharedSecret, "quantumshield");
    const sealed = await encrypt(key, "");

    await expect(decrypt(key, flipTagBit(sealed))).rejects.toThrow();
  });

  it("rejects input shorter than a tag", () => {
    expect(() =>
      flipTagBit({ iv: new Uint8Array(12), ciphertext: new Uint8Array(8) }),
    ).toThrow();
  });
});