import type { MethodResult, Transmitted } from "../../shared/types";


export type Step = {
  who: "Alice" | "Bob" | "Both";
  text: string;
  sent: Transmitted[]; 
  check?: { ok: boolean; label: string };
};

function sent(result: MethodResult, ...labels: string[]): Transmitted[] {
  return labels.flatMap((label) => result.transmitted.filter((item) => item.label === label));
}

export function buildSteps(result: MethodResult): Step[] {
  const { correct } = result;
  const keySteps: Step[] =
    result.method === "X25519"
      ? [
          { who: "Both", text: "Alice and Bob each generate an X25519 key pair.", sent: [] },
          { who: "Alice", text: "Alice sends her public key to Bob.", sent: sent(result, "Alice public key") },
          { who: "Bob", text: "Bob sends his public key to Alice.", sent: sent(result, "Bob public key") },
          {
            who: "Both",
            text: "Each combines their own private key with the other's public key to get the shared secret. The secret itself is never sent.",
            sent: [],
            check: { ok: correct.secretsMatch, label: correct.secretsMatch ? "Shared secrets match" : "Shared secrets differ" },
          },
        ]
      : [
          { who: "Alice", text: `Alice generates an ${result.method} key pair.`, sent: [] },
          { who: "Alice", text: "Alice sends her public key to Bob.", sent: sent(result, "Alice public key") },
          {
            who: "Bob",
            text: "Bob encapsulates: he creates a shared secret, locks it with Alice's public key and sends the ciphertext.",
            sent: sent(result, "ML-KEM ciphertext"),
          },
          {
            who: "Alice",
            text: "Alice decapsulates the ciphertext with her private key and recovers the same shared secret.",
            sent: [],
            check: { ok: correct.secretsMatch, label: correct.secretsMatch ? "Shared secrets match" : "Shared secrets differ" },
          },
        ];

  const decrypted = correct.tagValid
    ? correct.plaintextMatches
      ? "Tag valid, message decrypted correctly"
      : "Tag valid, but the decrypted message differs"
    : "Tag rejected, nothing decrypted";

  return [
    ...keySteps,
    { who: "Both", text: "Both derive the same 256-bit AES key from the shared secret with HKDF-SHA256.", sent: [] },
    {
      who: "Bob",
      text: "Bob encrypts the message with AES-256-GCM and sends the nonce and the ciphertext with its 16-byte tag.",
      sent: sent(result, "AES-GCM IV", "AES-GCM ciphertext + tag"),
    },
    {
      who: "Alice",
      text: "Alice checks the authentication tag and decrypts the message.",
      sent: [],
      check: { ok: correct.tagValid && correct.plaintextMatches, label: decrypted },
    },
  ];
}
