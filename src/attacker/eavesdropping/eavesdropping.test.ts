import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import { capturedBytes, eveCapture } from "./eveCapture";
import { verdict, verdictDetail } from "./verdict";

describe.each(METHODS)("eavesdropping: %s", (method) => {
    it("Eve captures exactly what was transmitted, and only public data", async () => {
        const result = await runExchange(method, "hello Bob");
        const captured = eveCapture(result);

        expect(captured).toHaveLength(result.transmitted.length);
        expect(capturedBytes(captured)).toBe(result.totalBytes);
        expect(captured.every((t) => !/secret|private/i.test(t.label))).toBe(true);
        expect(captured.some((t) => t.label.includes("ciphertext"))).toBe(true);

        const plaintextHex = Array.from(new TextEncoder().encode("hello Bob"), (b) =>
            b.toString(16).padStart(2, "0"),
        ).join("");
        expect(captured.every((t) => !t.hex.includes(plaintextHex))).toBe(true);
    });

    it("returns copies, not references", async () => {
        const result = await runExchange(method, "hi");
        const captured = eveCapture(result);
        captured[0].label = "changed";
        expect(result.transmitted[0].label).not.toBe("changed");
    });
});

describe("verdict", () => {
    it("quantum breaks X25519 only", () => {
        expect(verdictDetail("X25519", "classical").safe).toBe(true);
        expect(verdictDetail("X25519", "quantum").safe).toBe(false);
        expect(verdictDetail("ML-KEM-512", "classical").safe).toBe(true);
        expect(verdictDetail("ML-KEM-512", "quantum").safe).toBe(true);
        expect(verdictDetail("ML-KEM-768", "classical").safe).toBe(true);
        expect(verdictDetail("ML-KEM-768", "quantum").safe).toBe(true);
        expect(verdict("X25519", "quantum")).toMatch(/Shor/);
    });
});
