import { describe, expect, it } from "vitest";
import { flipBit } from "./bytes";

describe("bytes", () => {
    it("flipBit flips one bit and does not mutate its input", () => {
        const a = new Uint8Array([1, 2, 3]);
        expect(flipBit(a, -1)).toEqual(new Uint8Array([1, 2, 2]));
        expect(a).toEqual(new Uint8Array([1, 2, 3]));
    });
});
