import { describe, expect, it } from "vitest";
import type { MethodResult } from "../../shared/types";
import { capturedBytes, eveCapture } from "./eveCapture";
import { verdict, verdictDetail } from "./verdict";

const fakeResult: MethodResult = {
    method: "ML-KEM-768",
    correct: { secretsMatch: true, tagValid: true, plaintextMatches: true },
    transmitted: [
        { label: "Alice public key", from: "Alice", bytes: 1184, hex: "ab" },
        { label: "KEM ciphertext", from: "Bob", bytes: 1088, hex: "cd" },
        { label: "IV + encrypted message", from: "Bob", bytes: 40, hex: "ef" },
    ],
    timings: {},
    totalUs: 0,
    totalBytes: 2312,
};

describe("eavesdropping", () => {
    it("Eve captures only public data", () => {
        const captured = eveCapture(fakeResult);
        expect(captured).toHaveLength(3);
        expect(capturedBytes(captured)).toBe(2312);
        expect(captured.every((t) => !/secret|shared/i.test(t.label))).toBe(true);
        captured[0].label = "changed";
        expect(fakeResult.transmitted[0].label).toBe("Alice public key"); // copy, not alias
    });

    it("verdict: quantum breaks X25519 only", () => {
        expect(verdictDetail("X25519", "classical").safe).toBe(true);
        expect(verdictDetail("X25519", "quantum").safe).toBe(false);
        expect(verdictDetail("ML-KEM-512", "quantum").safe).toBe(true);
        expect(verdictDetail("ML-KEM-768", "quantum").safe).toBe(true);
        expect(verdict("X25519", "quantum")).toMatch(/Shor/);
    });
});
