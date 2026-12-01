
import { describe, it, expect } from "vitest";
import { runExchange } from "./exchange";
import type { MethodName } from "../shared/types";

const methods: MethodName[] = [
  "ML-KEM-512",
  "ML-KEM-768",
  "X25519",
];

describe("Full key exchange", () => {
  for (const method of methods) {
    it(`${method}: establishes a secure channel and transfers a message`, async () => {
      const message = "Hello from Bob to Alice!";

      const result = await runExchange(method, message);

      expect(result.method).toBe(method);

      expect(result.correct.secretsMatch).toBe(true);
      expect(result.correct.tagValid).toBe(true);
      expect(result.correct.plaintextMatches).toBe(true);

      expect(result.transmitted.length).toBeGreaterThan(0);

      expect(result.totalBytes).toBe(
        result.transmitted.reduce(
          (total, item) => total + item.bytes,
          0,
        ),
      );

      expect(result.totalUs).toBeGreaterThan(0);
    });
  }
});
