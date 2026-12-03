import type { MethodName } from "../../shared/types";
import { decrypt, deriveKey, encrypt, type Sealed } from "../../crypto/channel/channel";
import { bitsDifferent, concatBytes, fingerprint, flipBit, makePacket, toHex } from "../common/bytes";
import { getKex } from "../common/kex";
import type { AttackOutcome, AttackStep, PacketKind } from "../types";

const INFO = "quantumshield-tamper";
const IV_LENGTH = 12;

export type TamperTarget = "ciphertext" | "tag" | "iv" | "key-exchange";

export async function tryDecrypt(
    key: CryptoKey,
    sealed: Sealed,
): Promise<{ ok: boolean; text?: string; error?: string }> {
    try {
        return { ok: true, text: await decrypt(key, sealed) };
    } catch (e) {
        return { ok: false, error: e instanceof Error ? e.name : "error" };
    }
}

const split = (envelope: Uint8Array): Sealed => ({
    iv: envelope.slice(0, IV_LENGTH),
    ciphertext: envelope.slice(IV_LENGTH),
});


export async function runTamper(method: MethodName, message = "Pay bob 10 dollar"): Promise<AttackOutcome[]> {
    const kex = getKex(method);
    const alice = kex.keygen();
    const bob = kex.encaps(alice.pk);
    const aliceSecret = kex.decaps(bob.reply, alice.sk);
    const keyAlice = await deriveKey(aliceSecret, INFO);
    const keyBob = await deriveKey(bob.ss, INFO);
    const sealed = await encrypt(keyBob, message);
    const envelope = concatBytes(sealed.iv, sealed.ciphertext);
    const kemLike = method !== "X25519";

    type Case = {
        target: TamperTarget;
        label: string;
        sent: { label: string; kind: PacketKind; bytes: Uint8Array };
        flipIndex: number;
        run: (tampered: Uint8Array) => Promise<{ ok: boolean; text?: string; error?: string; extra?: AttackStep["evidence"] }>;
    };

    const onEnvelope = async (tampered: Uint8Array) => tryDecrypt(keyAlice, split(tampered));
    const cases: Case[] = [
        {
            target: "ciphertext",
            label: "one bit of the encrypted message",
            sent: { label: "Encrypted message", kind: "message", bytes: envelope },
            flipIndex: IV_LENGTH,
            run: onEnvelope,
        },
        {
            target: "tag",
            label: "one bit of the GCM authentication tag",
            sent: { label: "Encrypted message", kind: "message", bytes: envelope },
            flipIndex: -1,
            run: onEnvelope,
        },
        {
            target: "iv",
            label: "one bit of the IV",
            sent: { label: "Encrypted message", kind: "message", bytes: envelope },
            flipIndex: 0,
            run: onEnvelope,
        },
        {
            target: "key-exchange",
            label: kemLike ? "the KEM ciphertext" : "Bob's public key",
            sent: {
                label: kemLike ? "Bob's locked secret" : "Bob's public key",
                kind: kemLike ? "ciphertext" : "publicKey",
                bytes: bob.reply,
            },
            flipIndex: 0,
            run: async (tampered) => {
                const wrongSecret = kex.decaps(tampered, alice.sk);
                const r = await tryDecrypt(await deriveKey(wrongSecret, INFO), sealed);
                return {
                    ...r,
                    extra: [
                        { label: "Bob's secret", value: await fingerprint(bob.ss) },
                        { label: "Alice's secret now", value: await fingerprint(wrongSecret), ok: true },
                    ],
                };
            },
        },
    ];

    const outcomes: AttackOutcome[] = [];
    for (const c of cases) {
            const at = c.flipIndex < 0 ? c.sent.bytes.length + c.flipIndex : c.flipIndex;
            const tampered = flipBit(c.sent.bytes, c.flipIndex);
            const r = await c.run(tampered);
        const steps: AttackStep[] = [
            {
                actor: "Bob",
                text: `Bob sends "${message}" to Alice. Eve is on the wire.`,
                move: { from: "Bob", to: "Eve", packet: makePacket(c.sent.label, c.sent.kind, c.sent.bytes) },
                evidence: [
                    { label: "Packet starts with", value: toHex(c.sent.bytes.slice(0, 6)) + "…" },
                    { label: "Packet size", value: `${c.sent.bytes.length.toLocaleString("en-US")} B` },
                ],
            },
            {
                actor: "Eve",
                text: `Eve flips ${c.label} and sends the changed packet on.`,
                move: { from: "Eve", to: "Alice", packet: makePacket(c.sent.label, c.sent.kind, tampered), tampered: true },
                evidence: [
                    {
                        label: `Byte ${at.toLocaleString("en-US")}`,
                        value: `0x${c.sent.bytes[at].toString(16).padStart(2, "0")} → 0x${tampered[at].toString(16).padStart(2, "0")}`,
                        ok: false,
                    },
                    { label: "Bits changed", value: `${bitsDifferent(c.sent.bytes, tampered)} of ${(c.sent.bytes.length * 8).toLocaleString("en-US")}` },
                ],
            },
            {
                actor: "Alice",
                text: r.ok ? "Alice accepts the modified data." : "Alice's check fails. The message is rejected.",
                ok: !r.ok,
                evidence: [
                    ...(r.extra ?? []),
                    {
                        label: "AES-GCM tag check",
                        value: r.ok ? "passed, the change went unnoticed" : `failed (${r.error})`,
                        ok: !r.ok,
                    },
                ],
            },
        ];
        outcomes.push({
            attack: "tampering",
            method,
            defence: "AES-256-GCM authentication tag",
            attackSucceeded: r.ok,
            summary: r.ok
                ? `Modified ${c.label} was accepted.`
                : `Changing ${c.label} was detected and the message was rejected.`,
            steps,
        });
    }
    return outcomes;
}
