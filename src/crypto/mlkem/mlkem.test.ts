import { describe, expect, it } from "vitest";
import { EXPECTED_SIZES } from "../../shared/constants";
import {
  MLKEM_VARIANTS,
  mlkemCheckSizes,
  mlkemDecapsulate,
  mlkemEncapsulate,
  mlkemKeygen,
  mlkemMeasureSizes,
} from "./mlkem";

describe.each(MLKEM_VARIANTS)("%s", (variant) => {
  const expected = EXPECTED_SIZES[variant];

  it("Alice and Bob derive the same shared secret", () => {
    const alice = mlkemKeygen(variant);
    const bob = mlkemEncapsulate(variant, alice.publicKey);
    const aliceSecret = mlkemDecapsulate(variant, bob.cipherText, alice.secretKey);

    expect(aliceSecret).toEqual(bob.sharedSecret);
    expect(aliceSecret.length).toBe(expected.ss);
  });

  it("public key, secret key and ciphertext have the FIPS 203 sizes", () => {
    const alice = mlkemKeygen(variant);
    const bob = mlkemEncapsulate(variant, alice.publicKey);

    expect(alice.publicKey.length).toBe(expected.pk);
    expect(alice.secretKey.length).toBe(expected.sk);
    expect(bob.cipherText.length).toBe(expected.ct);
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

  it("measured sizes match EXPECTED_SIZES", () => {
    const check = mlkemCheckSizes(variant);

    expect(check.measured).toEqual(check.expected);
    expect(check.ok).toBe(true);
  });
});

describe("ML-KEM-512 vs ML-KEM-768", () => {
  it("768 sends more bytes than 512", () => {
    const small = mlkemMeasureSizes("ML-KEM-512");
    const large = mlkemMeasureSizes("ML-KEM-768");

    expect(large.pk + large.ct).toBeGreaterThan(small.pk + small.ct);
    expect(small.ss).toBe(large.ss);
  });

  it("a 512 ciphertext cannot be opened with a 768 key", () => {
    const alice768 = mlkemKeygen("ML-KEM-768");
    const bob512 = mlkemEncapsulate("ML-KEM-512", mlkemKeygen("ML-KEM-512").publicKey);

    expect(() => mlkemDecapsulate("ML-KEM-768", bob512.cipherText, alice768.secretKey)).toThrow();
  });
});
