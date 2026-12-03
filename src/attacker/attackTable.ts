import { METHODS } from "../shared/constants";
import type { MethodName } from "../shared/types";
import { runBreakAttempt } from "./eavesdropping/breakAttempt";
import { runMitm } from "./mitm/mitm";
import { runReplay } from "./replay/replay";
import { runTamper } from "./tampering/tamper";
import type { AttackOutcome } from "./types";

export async function runAllAttacks(method: MethodName, message?: string): Promise<AttackOutcome[]> {
    const [mitmOpen, mitmSigned, tamper, replay] = await Promise.all([
        runMitm(method, false, message),
        runMitm(method, true, message),
        runTamper(method, message),
        runReplay(method, message),
    ]);
    return [mitmOpen, mitmSigned, ...tamper, ...replay];
}

export async function runPassive(method: MethodName, message?: string): Promise<AttackOutcome[]> {
    return Promise.all([runBreakAttempt(method, "classical", message), runBreakAttempt(method, "quantum", message)]);
}

export async function runAttackTable(message?: string): Promise<Record<MethodName, AttackOutcome[]>> {
    const entries = await Promise.all(METHODS.map(async (m) => [m, await runAllAttacks(m, message)] as const));
    return Object.fromEntries(entries) as Record<MethodName, AttackOutcome[]>;
}
