import type { MethodName } from "../../shared/types";
import { decrypt, deriveKey, encrypt, type Sealed } from "../../crypto/channel/channel";
import { getKex } from "../common/kex";
import type { AttackOutcome } from "../types";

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
    accept(seq: number): boolean {
        if (seq <= this.last) return false;
        this.last = seq;
        return true;
    }
}

export async function runReplay(method: MethodName, message = "Transfer 100 dollars"): Promise<AttackOutcome[]> {
    const kex = getKex(method);
    const alice = kex.keygen();
    const bob = kex.encaps(alice.pk);
    const keyAlice = await deriveKey(kex.decaps(bob.reply, alice.sk), INFO);
    const keyBob = await deriveKey(bob.ss, INFO);

    const recorded: Sealed = await encrypt(keyBob, message);
    const first = await decrypt(keyAlice, recorded);
    const second = await decrypt(keyAlice, { iv: recorded.iv.slice(), ciphertext: recorded.ciphertext.slice() });
    const baseline: AttackOutcome = {
        attack: "replay",
        method,
        defence: "none (AES-GCM only)",
        attackSucceeded: second === first,
        summary:
            "The replayed message was accepted a second time. AES-GCM proves a message is genuine, not that it is new.",
        steps: [
            { actor: "Bob", text: `Sends "${message}" (encrypted).` },
            { actor: "Alice", text: "Accepts the message.", ok: true },
            { actor: "Eve", text: "Recorded the packet and sends the identical packet again." },
            { actor: "Alice", text: second === first ? "Accepts it again. The action happens twice." : "Rejects it.", ok: second !== first },
        ],
    };

    const guard = new ReplayGuard();
    const sealedFrame = await encrypt(keyBob, encodeFrame(0, message));
    const f1 = decodeFrame(await decrypt(keyAlice, sealedFrame));
    const firstOk = guard.accept(f1.seq);
    const f2 = decodeFrame(await decrypt(keyAlice, { iv: sealedFrame.iv.slice(), ciphertext: sealedFrame.ciphertext.slice() }));
    const replayAccepted = guard.accept(f2.seq);
    const protectedRun: AttackOutcome = {
        attack: "replay",
        method,
        defence: "Sequence number inside the encrypted payload",
        attackSucceeded: replayAccepted,
        summary: "The copy carried an old sequence number, so Alice rejected it as a replay.",
        steps: [
            { actor: "Bob", text: "Sends message #0 (sequence number is encrypted with the text)." },
            { actor: "Alice", text: "Accepts message #0.", ok: firstOk },
            { actor: "Eve", text: "Sends the recorded packet again." },
            { actor: "Alice", text: replayAccepted ? "Accepts it again." : "Sequence 0 was already seen. Rejected.", ok: !replayAccepted },
        ],
    };

    return [baseline, protectedRun];
}