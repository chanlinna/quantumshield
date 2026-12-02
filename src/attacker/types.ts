import type { MethodName } from "../shared/types";

export type AttackName = 'eavesdropping' | 'mitm' | 'tampering' | 'replay';
export type Actor = 'Alice' | 'Bob' | 'Eve';
export type AttackStep = { actor: Actor, text: string, ok?: boolean };

export type AttackOutcome = {
    attack: AttackName;
    method: MethodName;
    defence: string;
    attackSucceeded: boolean;
    summary: string;
    steps: AttackStep[]
};
