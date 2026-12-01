
import { describe, expect, it } from "vitest";
import {
  x25519Keygen,
  x25519SharedSecret,
} from "./x25519";

describe("X25519", () => {
  it("generates 32-byte public and secret keys", () => {
    const alice = x25519Keygen();

    expect(alice.publicKey).toHaveLength(32);
    expect(alice.secretKey).toHaveLength(32);
  });

  it("generates a fresh key pair each time", () => {
    const first = x25519Keygen();
    const second = x25519Keygen();

    expect(first.publicKey).not.toEqual(second.publicKey);
    expect(first.secretKey).not.toEqual(second.secretKey);
  });

  it("both parties derive the same shared secret", () => {
    const alice = x25519Keygen();
    const bob = x25519Keygen();

    const aliceSecret = x25519SharedSecret(
      alice.secretKey,
      bob.publicKey,
    );

    const bobSecret = x25519SharedSecret(
      bob.secretKey,
      alice.publicKey,
    );

    expect(aliceSecret).toEqual(bobSecret);
    expect(aliceSecret).toHaveLength(32);
  });

  it("a third party derives a different shared secret", () => {
    const alice = x25519Keygen();
    const bob = x25519Keygen();
    const eve = x25519Keygen();

    const aliceSecret = x25519SharedSecret(
      alice.secretKey,
      bob.publicKey,
    );

    const eveSecret = x25519SharedSecret(
      eve.secretKey,
      bob.publicKey,
    );

    expect(eveSecret).not.toEqual(aliceSecret);
  });

  it("rejects invalid key lengths", () => {
    const alice = x25519Keygen();

    expect(() =>
      x25519SharedSecret(new Uint8Array(16), alice.publicKey),
    ).toThrow();

    expect(() =>
      x25519SharedSecret(alice.secretKey, new Uint8Array(16)),
    ).toThrow();
  });
});
