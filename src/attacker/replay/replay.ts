import type { MethodName } from "../../shared/types";
import { decrypt, deriveKey, encrypt, type Sealed } from "../../crypto/channel/channel";
import { concatBytes, equalBytes, makePacket, shortHex } from "../common/bytes";
import { getKex } from "../common/kex";
import type { AttackOutcome, AttackStep } from "../types";

const INFO = "quantumshield-replay";

export function encodeFrame(seq: number, text: string): string {
    return `${seq}|${text}`;
}

export function decodeFrame(frame: string): { seq: number; text: string } {
    const i = frame.indexOf("|");
    const seq = Number(frame.slice(0, i));
    if (i < 1 || !Number.isInteger(seq)) throw new Error("bad frame");
    return { seq, text: frame.slice(i + 1) };
}

export class ReplayGuard {
    private last = -1;

    get highestSeen(): number {
        return this.last;
    }

    accept(seq: number): boolean {
        if (seq <= this.last) return false;
        this.last = seq;
        return true;
    }
}

const envelopeOf = (s: Sealed) => concatBytes(s.iv, s.ciphertext);
const copyOf = (s: Sealed): Sealed => ({ iv: s.iv.slice(), ciphertext: s.ciphertext.slice() });


export async function runReplay(method: MethodName, message = "Transfer 100 dollars"): Promise<AttackOutcome[]> {
    const kex = getKex(method);
    const alice = kex.keygen();
    const bob = kex.encaps(alice.pk);
    const keyAlice = await deriveKey(kex.decaps(bob.reply, alice.sk), INFO);
    const keyBob = await deriveKey(bob.ss, INFO);

    const recorded = await encrypt(keyBob, message);
    const packet = makePacket("Encrypted message", "message", envelopeOf(recorded));
    const first = await decrypt(keyAlice, recorded);
    const replayCopy = copyOf(recorded);
    const second = await decrypt(keyAlice, replayCopy);
    const baselineSteps: AttackStep[] = [
        {
            actor: "Bob",
            text: `Bob sends "${message}" to Alice. Eve records the packet.`,
            move: { from: "Bob", to: "Eve", packet },
            evidence: [{ label: "Packet starts with", value: shortHex(envelopeOf(recorded)) }],
        },
        {
            actor: "Alice",
            text: "Eve forwards it. Alice accepts the message.",
            ok: true,
            move: { from: "Eve", to: "Alice", packet },
            evidence: [{ label: "Alice decrypts", value: `"${first}"` }],
        },
        {
            actor: "Eve",
            text: "Later, Eve sends the very same packet again.",
            move: { from: "Eve", to: "Alice", packet, tampered: true },
            evidence: [
                {
                    label: "Identical to the first packet?",
                    value: equalBytes(envelopeOf(recorded), envelopeOf(replayCopy)) ? "yes, byte for byte" : "no",
                    ok: false,
                },
            ],
        },
        {
            actor: "Alice",
            text: second === first ? "Alice accepts it again. The action happens twice." : "Alice rejects it.",
            ok: second !== first,
            evidence: [
                { label: "AES-GCM tag check", value: "passed, it is a genuine packet", ok: false },
                { label: "Alice decrypts", value: `"${second}"`, ok: false },
            ],
        },
    ];
    const baseline: AttackOutcome = {
        attack: "replay",
        method,
        defence: "none (AES-GCM only)",
        attackSucceeded: second === first,
        summary: "The replayed message was accepted a second time. AES-GCM proves a message is genuine, not that it is new.",
        steps: baselineSteps,
    };

    const guard = new ReplayGuard();
    const sealedFrame = await encrypt(keyBob, encodeFrame(0, message));
    const framePacket = makePacket("Encrypted message #0", "message", envelopeOf(sealedFrame));
    const f1 = decodeFrame(await decrypt(keyAlice, sealedFrame));
    const firstOk = guard.accept(f1.seq);
    const f2 = decodeFrame(await decrypt(keyAlice, copyOf(sealedFrame)));
    const seenBefore = guard.highestSeen;
    const replayAccepted = guard.accept(f2.seq);
    const protectedRun: AttackOutcome = {
        attack: "replay",
        method,
        defence: "Sequence number inside the encrypted payload",
        attackSucceeded: replayAccepted,
        summary: "The copy carried an old sequence number, so Alice rejected it as a replay.",
        steps: [
            {
                actor: "Bob",
                text: `Bob sends "${message}" as message #0. The number is encrypted with the text. Eve records the packet.`,
                move: { from: "Bob", to: "Eve", packet: framePacket },
                evidence: [{ label: "Packet starts with", value: shortHex(envelopeOf(sealedFrame)) }],
            },
            {
                actor: "Alice",
                text: "Eve forwards it. Alice accepts message #0.",
                ok: firstOk,
                move: { from: "Eve", to: "Alice", packet: framePacket },
                evidence: [
                    { label: "Sequence number inside", value: String(f1.seq) },
                    { label: "Alice decrypts", value: `"${f1.text}"` },
                ],
            },
            {
                actor: "Eve",
                text: "Later, Eve sends the very same packet again.",
                move: { from: "Eve", to: "Alice", packet: framePacket, tampered: true },
                evidence: [{ label: "Identical to the first packet?", value: "yes, byte for byte", ok: false }],
            },
            {
                actor: "Alice",
                text: replayAccepted ? "Alice accepts it again." : "Alice already saw sequence number 0, so she rejects the copy.",
                ok: !replayAccepted,
                evidence: [
                    { label: "AES-GCM tag check", value: "passed, it is a genuine packet" },
                    { label: "Sequence number inside", value: String(f2.seq) },
                    { label: "Highest number Alice has seen", value: String(seenBefore) },
                    { label: "Accepted?", value: replayAccepted ? "yes" : "no, replay", ok: !replayAccepted },
                ],
            },
        ],
    };

    return [baseline, protectedRun];
}
