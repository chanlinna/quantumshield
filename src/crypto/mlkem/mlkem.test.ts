import { describe, expect, it } from "vitest";
import { EXPECTED_SIZES } from "../../shared/constants";
import { mlkemDecapsulate, mlkemEncapsulate, mlkemKeygen } from "./mlkem";

describe("ML-KEM-768", () => {
  const variant = "ML-KEM-768";

  it("Alice and Bob derive the same 32-byte shared secret", () => {
    const alice = mlkemKeygen(variant);
    const bob = mlkemEncapsulate(variant, alice.publicKey);
    const aliceSecret = mlkemDecapsulate(variant, bob.cipherText, alice.secretKey);

    expect(aliceSecret).toEqual(bob.sharedSecret);
    expect(aliceSecret.length).toBe(32);
  });

  it("public key and ciphertext have the FIPS 203 sizes", () => {
    const alice = mlkemKeygen(variant);
    const bob = mlkemEncapsulate(variant, alice.publicKey);

    expect(alice.publicKey.length).toBe(EXPECTED_SIZES[variant].pk);
    expect(bob.cipherText.length).toBe(EXPECTED_SIZES[variant].ct);
  });

  it("a different secret key does not recover Bob's secret", () => {
    const alice = mlkemKeygen(variant);
    const eve = mlkemKeygen(variant);
    const bob = mlkemEncapsulate(variant, alice.publicKey);
    const wrong = mlkemDecapsulate(variant, bob.cipherText, eve.secretKey);

    expect(wrong).not.toEqual(bob.sharedSecret);
  });

  it("each exchange produces a fresh secret", () => {
    const alice = mlkemKeygen(variant);
    const first = mlkemEncapsulate(variant, alice.publicKey);
    const second = mlkemEncapsulate(variant, alice.publicKey);

    expect(first.sharedSecret).not.toEqual(second.sharedSecret);
  });
});
