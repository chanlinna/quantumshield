import { runMitm, runPassive, runReplay, runTamper, type AttackOutcome } from "../../attacker";
import { METHODS } from "../../shared/constants";
import type { MethodName } from "../../shared/types";

export type EveMode = "off" | "listen" | "tamper" | "mitm" | "replay";
export type TamperTarget = "ciphertext" | "tag" | "nonce" | "kx";

/** What the user picked under "Eve on the network". */
export type EveSetup = {
  mode: EveMode;
  target: TamperTarget; // tampering: which value Eve changes
  signed: boolean; // MITM defence: ML-DSA signature on Alice's key
  sequence: boolean; // replay defence: sequence number in the message
};

export const NO_EVE: EveSetup = { mode: "off", target: "ciphertext", signed: false, sequence: false };

export const TARGET_NAMES: Record<TamperTarget, string> = {
  ciphertext: "ciphertext",
  tag: "authentication tag",
  nonce: "nonce",
  kx: "key exchange value",
};

/** runTamper() returns one outcome per target, in this order: ciphertext, tag, IV (nonce), key exchange. */
export const TAMPER_ORDER: TamperTarget[] = ["ciphertext", "tag", "nonce", "kx"];

/**
 * The outcomes of Role 3's attack code, per method:
 * - listen: [classical attacker, quantum attacker]
 * - tamper: one outcome per target, in TAMPER_ORDER
 * - mitm and replay: one outcome, for the chosen defence
 */
export type EveResult = { mode: Exclude<EveMode, "off">; outcomes: Record<MethodName, AttackOutcome[]> };

async function attackOne(setup: EveSetup, method: MethodName, message: string): Promise<AttackOutcome[]> {
  switch (setup.mode) {
    case "listen":
      return runPassive(method, message);
    case "tamper":
      return runTamper(method, message);
    case "mitm":
      return [await runMitm(method, setup.signed, message)];
    case "replay": {
      const [withoutSequence, withSequence] = await runReplay(method, message);
      return [setup.sequence ? withSequence : withoutSequence];
    }
    default:
      return [];
  }
}

/** Runs the selected attack for all three methods. Returns null when Eve is off. */
export async function runEveAttack(setup: EveSetup, message: string): Promise<EveResult | null> {
  if (setup.mode === "off") return null;
  const lists = await Promise.all(METHODS.map((method) => attackOne(setup, method, message)));
  const outcomes = Object.fromEntries(METHODS.map((method, i) => [method, lists[i]])) as Record<
    MethodName,
    AttackOutcome[]
  >;
  return { mode: setup.mode, outcomes };
}
