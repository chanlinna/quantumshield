import { METHODS } from "../shared/constants";
import type { MethodName } from "../shared/types";
import { runMitm } from "./mitm/mitm";
import { runReplay } from "./replay/replay";
import { runTamper } from "./tampering/tamper";
import type { AttackOutcome } from "./types";

export async function runAllAttacks(method: MethodName): Promise<AttackOutcome[]> {
    const [mitmOpen, mitmSigned, tamper, replay] = await Promise.all([
        runMitm(method, false),
        runMitm(method, true),
        runTamper(method),
        runReplay(method),
    ]);
    return [mitmOpen, mitmSigned, ...tamper, ...replay];
}

export async function runAttackTable(): Promise<Record<MethodName, AttackOutcome[]>> {
    const entries = await Promise.all(METHODS.map(async (m) => [m, await runAllAttacks(m)] as const));
    return Object.fromEntries(entries) as Record<MethodName, AttackOutcome[]>;
}