import { describe, expect, it } from "vitest";
import { METHODS } from "../../shared/constants";
import { ReplayGuard, decodeFrame, encodeFrame, runReplay } from "./replay";

describe("replay helpers", () => {
    it("guard accepts only increasing sequence numbers", () => {
        const g = new ReplayGuard();
        expect(g.accept(0)).toBe(true);
        expect(g.accept(0)).toBe(false);
        expect(g.accept(1)).toBe(true);
    });
    it("frame codec round-trips", () => {
        expect(decodeFrame(encodeFrame(5, "a|b"))).toEqual({ seq: 5, text: "a|b" });
    });
});

describe.each(METHODS)("replay: %s", (method) => {
    it("works on plain GCM and fails with a sequence number", async () => {
        const [baseline, guarded] = await runReplay(method);
        expect(baseline.attackSucceeded).toBe(true);
        expect(guarded.attackSucceeded).toBe(false);
    });
});
