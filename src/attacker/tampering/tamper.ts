import type { MethodName } from "../../shared/types";
import { decrypt, deriveKey, encrypt, type Sealed } from "../../crypto/channel/channel";
import { flipBit } from "../common/bytes";
import { getKex } from "../common/kex";
import type { AttackOutcome, AttackStep } from "../types";

const INFO = "quantumshield-tamper";

export type TamperTarget = "ciphertext" | "tag" | "iv" | "key-exchange";

export async function tryDecrypt(key: CryptoKey, sealed: Sealed): Promise<{ ok: boolean;  text?:string}> {
    try {
        return { ok: true, text: await decrypt(key, sealed) };
    } catch {
        return { ok: false };
    }
}

export async function runTamper(method:MethodName, message = "Pay bob 10 dollar") {
    const kex = getKex(method);
    const alice = kex.keygen();
    const bob = kex.encaps(alice.pk);
    const keyAlice = await deriveKey(kex.decaps(bob.reply, alice.sk), INFO);
    const keyBob = await deriveKey(bob.ss, INFO);
    const sealed = await encrypt(keyBob, message);

    const cases: { target: TamperTarget; label: string; run: () => Promise<{ ok: boolean; text?: string }> }[] = [
        {
            target: "ciphertext",
            label: "one bit of the encrypted message",
            run: () => tryDecrypt(keyAlice, { ...sealed, ciphertext: flipBit(sealed.ciphertext, 0) }),
        },
        {
            target: "tag",
            label: "one bit of the GCM authentication tag",
            run: () => tryDecrypt(keyAlice, { ...sealed, ciphertext: flipBit(sealed.ciphertext, -1) }),
        },
        {
            target: "iv",
            label: "one bit of the IV",
            run: () => tryDecrypt(keyAlice, { ...sealed, iv: flipBit(sealed.iv, 0) }),
        },
        {
            target: "key-exchange",
            label: method === "X25519" ? "Bob's public key" : "the KEM ciphertext",
            run: async () => {
                const wrongSecret = kex.decaps(flipBit(bob.reply, 0), alice.sk);
                return tryDecrypt(await deriveKey(wrongSecret, INFO), sealed);
            },
        },
    ];

    const outcomes: AttackOutcome[] = [];
    for (const c of cases) {
        const r = await c.run();
        const steps: AttackStep[] = [
            { actor: "Bob", text: `Sends "${message}" encrypted with AES-256-GCM.` },
            { actor: "Eve", text: `Flips ${c.label}.` },
            {
                actor: "Alice",
                text: r.ok ? "Accepts the modified data." : "Authentication fails. Message rejected.",
                ok: !r.ok,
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
