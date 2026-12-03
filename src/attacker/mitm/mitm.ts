import type { MethodName } from "../../shared/types";
import { decrypt, deriveKey, encrypt } from "../../crypto/channel/channel";
import { concatBytes, equalBytes, fingerprint, makePacket, shortHex } from "../common/bytes";
import { getKex } from "../common/kex";
import type { AttackOutcome, AttackStep } from "../types";
import { createIdentity, signPublicKey, verifyPublicKey } from "./identity";

const INFO = "quantumshield-mitm";

export async function runMitm(
    method: MethodName,
    authenticated: boolean,
    message = "Meet at Cosmo hall",
): Promise<AttackOutcome> {
    const kex = getKex(method);
    const steps: AttackStep[] = [];
    const base = { attack: "mitm" as const, method };
    const kemLike = method !== "X25519";

    const alice = kex.keygen();
    const eve = kex.keygen();
    const identity = createIdentity();
    const signature = authenticated ? signPublicKey(identity, alice.pk) : null;

    steps.push({
        actor: "Alice",
        text: "Alice sends her public key to Bob. Eve is on the wire.",
        move: { from: "Alice", to: "Eve", packet: makePacket("Alice's public key", "publicKey", alice.pk) },
        evidence: [{ label: "Alice's key starts with", value: shortHex(alice.pk) }],
    });

    if (signature) {
        steps.push({
            actor: "Alice",
            text: "She also sends an ML-DSA signature over that key, made with her identity key.",
            move: { from: "Alice", to: "Eve", packet: makePacket("ML-DSA signature", "signature", signature) },
            evidence: [{ label: "Signature size", value: `${signature.length.toLocaleString("en-US")} B` }],
        });
    }

    steps.push({
        actor: "Eve",
        text: "Eve keeps Alice's key and forwards her own to Bob instead.",
        move: { from: "Eve", to: "Bob", packet: makePacket("Eve's public key", "publicKey", eve.pk), tampered: true },
        evidence: [
            { label: "Alice's key starts with", value: shortHex(alice.pk) },
            { label: "The key Bob receives starts with", value: shortHex(eve.pk) },
            { label: "Same key?", value: equalBytes(alice.pk, eve.pk) ? "yes" : "no, it was swapped", ok: false },
        ],
    });

    if (signature) {
        const valid = verifyPublicKey(identity.publicKey, eve.pk, signature);
        steps.push({
            actor: "Bob",
            text: valid
                ? "Bob checks the signature against Alice's ML-DSA key. It matches."
                : "Bob checks the signature against Alice's ML-DSA key. It does not match the key he received, so he aborts and sends nothing.",
            ok: !valid,
            evidence: [
                {
                    label: "Is the key Bob received signed by Alice?",
                    value: valid ? "yes" : "no, so Bob stops",
                    ok: !valid,
                },
            ],
        });
        if (!valid) {
            return {
                ...base,
                defence: "ML-DSA signature on Alice's public key",
                attackSucceeded: false,
                summary: "Bob rejected the swapped key, so Eve could not get between Alice and Bob.",
                steps,
            };
        }
    }

    const bob = kex.encaps(eve.pk);
    const keyBob = await deriveKey(bob.ss, INFO);
    const eveSecretBob = kex.decaps(bob.reply, eve.sk);
    const keyEveBob = await deriveKey(eveSecretBob, INFO);
    steps.push({
        actor: "Bob",
        text: kemLike
            ? "Bob locks a secret with the key he received and sends it back. Eve opens it with her private key."
            : "Bob sends his public key back and computes the secret with the key he received. Eve does the same with hers.",
        move: {
            from: "Bob",
            to: "Eve",
            packet: makePacket(kemLike ? "Bob's locked secret" : "Bob's public key", kemLike ? "ciphertext" : "publicKey", bob.reply),
        },
        evidence: [
            { label: "Bob's secret", value: await fingerprint(bob.ss) },
            { label: "Eve's secret (from Bob's side)", value: await fingerprint(eveSecretBob), ok: false },
        ],
    });

    const toAlice = kex.encaps(alice.pk);
    const keyEveAlice = await deriveKey(toAlice.ss, INFO);
    const aliceSecret = kex.decaps(toAlice.reply, alice.sk);
    const keyAlice = await deriveKey(aliceSecret, INFO);
    steps.push({
        actor: "Eve",
        text: "Eve runs a second exchange with Alice, pretending to be Bob.",
        move: {
            from: "Eve",
            to: "Alice",
            packet: makePacket(kemLike ? "Eve's locked secret" : "Eve's public key", kemLike ? "ciphertext" : "publicKey", toAlice.reply),
            tampered: true,
        },
        evidence: [
            { label: "Alice's secret", value: await fingerprint(aliceSecret) },
            { label: "Eve's secret (Alice's side)", value: await fingerprint(toAlice.ss), ok: false },
            {
                label: "Do Alice and Bob share a secret?",
                value: (await fingerprint(aliceSecret)) === (await fingerprint(bob.ss)) ? "yes" : "no, but both think they do",
                ok: false,
            },
        ],
    });

  const sealedByBob = await encrypt(keyBob, message);
  const eveReads = await decrypt(keyEveBob, sealedByBob);
    steps.push({
        actor: "Bob",
        text: "Bob encrypts his message. Eve decrypts it with her key.",
        move: {
            from: "Bob",
            to: "Eve",
            packet: makePacket("Encrypted message", "message", concatBytes(sealedByBob.iv, sealedByBob.ciphertext)),
        },
        evidence: [{ label: "Eve decrypts", value: `"${eveReads}"`, ok: false }],
    });

    const relayed = await encrypt(keyEveAlice, eveReads);
    const aliceReads = await decrypt(keyAlice, relayed);
    steps.push({
        actor: "Eve",
        text: "Eve encrypts it again for Alice and passes it on. Alice notices nothing.",
        ok: false,
        move: {
            from: "Eve",
            to: "Alice",
            packet: makePacket("Re-encrypted message", "message", concatBytes(relayed.iv, relayed.ciphertext)),
            tampered: true,
        },
        evidence: [{ label: "Alice decrypts", value: `"${aliceReads}"`, ok: false }],
    });

    return {
        ...base,
        defence: "none",
        attackSucceeded: eveReads === message && aliceReads === message,
        summary:
            "Eve read the whole conversation while both sides believed it was private. Encryption alone does not prove who you are talking to.",
        steps,
    };
}
