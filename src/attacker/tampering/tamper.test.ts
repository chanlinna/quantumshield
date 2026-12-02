import { describe, expect, it } from "vitest";
import { METHODS } from "../../shared/constants";
import { runTamper } from "./tamper";

describe.each(METHODS)("tampering: %s", (method) => {
    it("rejects every tampered target", async () => {
        const results = await runTamper(method);
        expect(results).toHaveLength(4);
        expect(results.every((r) => !r.attackSucceeded)).toBe(true);
    });
});
