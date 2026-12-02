import { describe, expect, it } from "vitest";
import { METHODS } from "../../shared/constants";
import { flipBit } from "../common/bytes";
import { createIdentity, signPublicKey, verifyPublicKey } from "./identity";
import { runMitm } from "./mitm";

describe("ML-DSA identity", () => {
    it("accepts Alice's key and rejects a swapped one", () => {
        const id = createIdentity();
        const pk = new Uint8Array(32).fill(7);
        const sig = signPublicKey(id, pk);
        expect(verifyPublicKey(id.publicKey, pk, sig)).toBe(true);
        expect(verifyPublicKey(id.publicKey, flipBit(pk), sig)).toBe(false);
    });
});

describe.each(METHODS)("MITM: %s", (method) => {
    it("succeeds without authentication", async () => {
        expect((await runMitm(method, false)).attackSucceeded).toBe(true);
    });
    it("is stopped by ML-DSA", async () => {
        expect((await runMitm(method, true)).attackSucceeded).toBe(false);
    });
});
