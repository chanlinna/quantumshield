import VisualiseExchange, { type Attack, type Outcomes } from "../../animation/VisualiseExchange";
import type { MethodResult } from "../../shared/types";
import { TAMPER_ORDER, type EveResult, type EveSetup } from "./eveAttack";

type Props = {
  results: MethodResult[];
  /** What was picked under "Eve on the network" for this run. Leave out for no attack. */
  eve?: EveSetup;
  /** The attack outcomes from runEveAttack, so the animation shows the same run as the results. */
  eveResult?: EveResult | null;
};

/** The Eve picker's choice, in the animation's words. */
export function toAttack(eve?: EveSetup): Attack | undefined {
  switch (eve?.mode) {
    case "listen":
      return { kind: "eavesdropping" };
    case "tamper":
      return { kind: "tampering", target: ({ ciphertext: "ciphertext", tag: "tag", nonce: "iv", kx: "key-exchange" } as const)[eve.target] };
    case "mitm":
      return { kind: "mitm", defended: eve.signed };
    case "replay":
      return { kind: "replay", defended: eve.sequence };
    default:
      return undefined;
  }
}

/** One outcome per method: tampering keeps the chosen target's run; MITM and replay have only one. */
export function toOutcomes(eve?: EveSetup, eveResult?: EveResult | null): Outcomes | undefined {
  if (!eve || !eveResult || eveResult.mode !== eve.mode || eve.mode === "listen") return undefined;
  const pick = eve.mode === "tamper" ? TAMPER_ORDER.indexOf(eve.target) : 0;
  return Object.fromEntries(Object.entries(eveResult.outcomes).map(([m, list]) => [m, list[pick]]));
}

/** The last run's exchange, step by step. Renders nothing before a run. */
export default function ExchangeSteps({ results, eve, eveResult }: Props) {
  if (results.length === 0) return null;
  return (
    <VisualiseExchange
      results={results}
      message={results[0].decryptedMessage ?? ""}
      attack={toAttack(eve)}
      outcomes={toOutcomes(eve, eveResult)}
    />
  );
}
