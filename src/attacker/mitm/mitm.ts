import type { MethodName } from "../../shared/types";
import { decrypt, deriveKey, encrypt } from "../../crypto/channel/channel";
import { createIdentity, signPublicKey, verifyPublicKey } from "./identity";
import { getKex } from "../common/kex";
import type { AttackOutcome, AttackStep } from "../types";

const INFO = 'quantumshield-mitm';

export async function runMitm(
    method: MethodName,
    authenticated: boolean,
    message = "Meet at Cosmo hall"
): Promise<AttackOutcome> {
    const kex = getKex(method);
    const steps: AttackStep[] = [];
    const base = { attack: 'mitm' as const, method };
    
    //Alice
    const alice = kex.keygen();
    const identity = createIdentity(); 
    const signature = authenticated ? signPublicKey(identity, alice.pk) : null;
    steps.push({
        actor: "Alice",
        text: authenticated
            ? "Sends her public key plus an ML-DSA signature over it."
            : "Sends her public key.",
    });

    // Eve intecepts
    const eveToBob = kex.keygen();
    steps.push({ actor: "Eve", text: "Intercepts Alice's public key and forwards her own instead." });

    // Bob's check
    if (authenticated && signature) {
        const valid = verifyPublicKey(identity.publicKey, eveToBob.pk, signature);
        steps.push({
            actor: "Bob",
            text: valid
                ? "Signature valid."
                : "Signature check FAILED: this key was not signed by Alice. Bob aborts.",
            ok: valid,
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

    // No defence: Bob accepts Eve's key and eve builds one session per side
    const bob = kex.encaps(eveToBob.pk); // Bob thinks this is Alice's key
    const keyBob = await deriveKey(bob.ss, INFO);
    const eveSsFromBob = kex.decaps(bob.reply, eveToBob.sk);
    const keyEveBob = await deriveKey(eveSsFromBob, INFO);
    steps.push({ actor: "Bob", text: "Accepts the key, derives a session key and encrypts a message." });

    const toAlice = kex.encaps(alice.pk); // Eve plays Bob to Alice
    const keyEveAlice = await deriveKey(toAlice.ss, INFO);
    const keyAlice = await deriveKey(kex.decaps(toAlice.reply, alice.sk), INFO);

    const sealedByBob = await encrypt(keyBob, message);
    const eveReads = await decrypt(keyEveBob, sealedByBob);
    const relayed = await encrypt(keyEveAlice, eveReads);
    const aliceReads = await decrypt(keyAlice, relayed);
    steps.push({ actor: "Eve", text: `Decrypts Bob's message ("${eveReads}"), re-encrypts it and relays it.` });
    steps.push({ actor: "Alice", text: "Decrypts successfully and notices nothing.", ok: aliceReads === message });

    return {
        ...base,
        defence: "none",
        attackSucceeded: eveReads === message && aliceReads === message,
        summary:
            "Eve read the whole conversation while both sides believed it was private. Encryption alone does not prove who you are talking to.",
        steps,
    };

}