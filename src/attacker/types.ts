import type { MethodName } from "../shared/types";

export type AttackName = "eavesdropping" | "mitm" | "tampering" | "replay";
export type Actor = "Alice" | "Bob" | "Eve";

export type PacketKind = "publicKey" | "ciphertext" | "message" | "signature";
export type Packet = { label: string; kind: PacketKind; bytes: number; hex: string };

export type Evidence = {
    label: string;
    value: string;
    ok?: boolean;
};

export type AttackStep = {
    actor: Actor;
    text: string;
    ok?: boolean;
    move?: { from: Actor; to: Actor; packet: Packet; tampered?: boolean };
    evidence?: Evidence[];
};

export type AttackOutcome = {
    attack: AttackName;
    method: MethodName;
    defence: string;
    attackSucceeded: boolean;
    summary: string;
    steps: AttackStep[];
    recovered?: string;
};
