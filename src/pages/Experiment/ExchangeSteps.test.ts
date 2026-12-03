import { describe, expect, it } from "vitest";
import { NO_EVE, runEveAttack, type EveSetup } from "./eveAttack";
import { toAttack, toOutcomes } from "./ExchangeSteps";

const setup = (s: Partial<EveSetup>): EveSetup => ({ ...NO_EVE, ...s });

describe("the Eve picker's choice reaches the animation", () => {
  it("maps every mode and option", () => {
    expect(toAttack(NO_EVE)).toBeUndefined();
    expect(toAttack(setup({ mode: "listen" }))).toEqual({ kind: "eavesdropping" });
    expect(toAttack(setup({ mode: "tamper", target: "nonce" }))).toEqual({ kind: "tampering", target: "iv" });
    expect(toAttack(setup({ mode: "tamper", target: "kx" }))).toEqual({ kind: "tampering", target: "key-exchange" });
    expect(toAttack(setup({ mode: "mitm", signed: true }))).toEqual({ kind: "mitm", defended: true });
    expect(toAttack(setup({ mode: "replay", sequence: false }))).toEqual({ kind: "replay", defended: false });
  });

  it("passes on the page's own attack run, picking the chosen tamper target", async () => {
    const eve = setup({ mode: "tamper", target: "kx" });
    const result = await runEveAttack(eve, "Hello Alice!");
    const outcomes = toOutcomes(eve, result)!;
    expect(outcomes["ML-KEM-768"]).toBe(result!.outcomes["ML-KEM-768"][3]);
    expect(outcomes.X25519?.steps[0].move?.packet.kind).toBe("publicKey");
  });

  it("ignores results from a different mode (the visual then runs the attack itself)", async () => {
    const result = await runEveAttack(setup({ mode: "replay" }), "Hi");
    expect(toOutcomes(setup({ mode: "mitm" }), result)).toBeUndefined();
    expect(toOutcomes(setup({ mode: "mitm" }), null)).toBeUndefined();
  });
});
