import type { MethodName } from "../../shared/types";
import { deriveKey, encrypt } from "../../crypto/channel/channel";
import { concatBytes, makePacket, shortHex } from "../common/bytes";
import { getKex } from "../common/kex";
import { tryDecrypt } from "../tampering/tamper";
import type { AttackOutcome, AttackStep } from "../types";
import type { Era } from "./verdict";

const INFO = "quantumshield-eavesdrop";

/**
 * Eve copies every packet of a real exchange, then tries to read the message.
 *
 * Classical attacker: she has no way to turn public data into the secret, so she can only guess a key,
 * and the AES-GCM tag check really fails.
 *
 * Quantum attacker, X25519: the one simulated step is that Shor's algorithm turns Alice's public key
 * into her private key. We hand Eve that key. Everything after it is real: she computes the shared
 * secret, derives the AES key and decrypts the packets she copied.
 *
 * Quantum attacker, ML-KEM: Shor's algorithm does not apply to lattice problems, so she gets no key
 * and her decryption attempt really fails.
 */
export async function runBreakAttempt(
  method: MethodName,
  era: Era,
  message = "Hello Alice!",
): Promise<AttackOutcome> {
  const kex = getKex(method);
  const kemLike = method !== "X25519";
  const alice = kex.keygen();
  const bob = kex.encaps(alice.pk);
  const sealed = await encrypt(await deriveKey(bob.ss, INFO), message);
  const envelope = concatBytes(sealed.iv, sealed.ciphertext);

  const steps: AttackStep[] = [
    {
      actor: "Alice",
      text: "Alice sends her public key. Eve copies it.",
      move: { from: "Alice", to: "Eve", packet: makePacket("Alice's public key", "publicKey", alice.pk) },
      evidence: [{ label: "Eve now holds", value: `Alice's key, starts with ${shortHex(alice.pk)}` }],
    },
    {
      actor: "Bob",
      text: kemLike
        ? "Bob sends the locked secret. Eve copies it."
        : "Bob sends his public key. Eve copies it.",
      move: {
        from: "Bob",
        to: "Eve",
        packet: makePacket(kemLike ? "Bob's locked secret" : "Bob's public key", kemLike ? "ciphertext" : "publicKey", bob.reply),
      },
      evidence: [{ label: "Eve now holds", value: `Bob's reply, starts with ${shortHex(bob.reply)}` }],
    },
    {
      actor: "Bob",
      text: "Bob sends the encrypted message. Eve copies it.",
      move: { from: "Bob", to: "Eve", packet: makePacket("Encrypted message", "message", envelope) },
      evidence: [{ label: "Eve now holds", value: `Encrypted message, starts with ${shortHex(envelope)}` }],
    },
  ];

  let recovered: string | undefined;

  if (era === "quantum" && method === "X25519") {
    steps.push({
      actor: "Eve",
      text: "A quantum computer runs Shor's algorithm on Alice's public key and gets her private key.",
      evidence: [
        { label: "Simulated step", value: "the app hands Eve Alice's private key; a real quantum computer would compute it" },
      ],
    });
    const eveSecret = kex.decaps(bob.reply, alice.sk);
    const read = await tryDecrypt(await deriveKey(eveSecret, INFO), sealed);
    recovered = read.ok ? read.text : undefined;
    steps.push({
      actor: "Eve",
      text: "Eve combines that key with Bob's public key, derives the AES key and decrypts the packets she copied.",
      ok: false,
      evidence: [
        { label: "AES-GCM tag check", value: read.ok ? "passed, Eve's key is right" : `failed (${read.error})`, ok: !read.ok },
        { label: "Eve decrypts", value: read.ok ? `"${read.text}"` : "nothing", ok: !read.ok },
      ],
    });
  } else {
    steps.push({
      actor: "Eve",
      text:
        era === "quantum"
          ? "A quantum computer runs Shor's algorithm. It finds no way into the lattice problem behind ML-KEM, so Eve gets no key."
          : "Eve has only public data. No known classical method turns it into the secret key.",
      evidence: [
        {
          label: era === "quantum" ? "Simulated step" : "Known attack",
          value: era === "quantum" ? "no known quantum algorithm recovers an ML-KEM secret" : "none that is faster than guessing",
        },
      ],
    });
    const guess = crypto.getRandomValues(new Uint8Array(32));
    const read = await tryDecrypt(await deriveKey(guess, INFO), sealed);
    recovered = read.ok ? read.text : undefined;
    steps.push({
      actor: "Eve",
      text: "All Eve can do is guess a key and try it on the message she copied.",
      ok: true,
      evidence: [
        { label: "AES-GCM tag check", value: read.ok ? "passed" : `failed (${read.error})`, ok: !read.ok },
        { label: "Eve decrypts", value: read.ok ? `"${read.text}"` : "nothing", ok: !read.ok },
      ],
    });
  }

  const succeeded = recovered === message;
  return {
    attack: "eavesdropping",
    method,
    defence: "key exchange + AES-256-GCM",
    attackSucceeded: succeeded,
    recovered: succeeded ? recovered : undefined,
    summary: succeeded
      ? "Eve decrypted the message from the packets she copied."
      : "Eve copied every packet but could not read the message.",
    steps,
  };
}
