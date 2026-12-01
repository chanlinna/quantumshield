import type { MethodName } from "../../shared/types";

export type Era = "classical" | "quantum";
export type Verdict = { safe: boolean; headline: string; reason: string };

export function verdictDetail(method: MethodName, era: Era): Verdict {
    if (method === "X25519") {
        if (era === "classical") {
        return {
            safe: true,
            headline: "Eve cannot read the message",
            reason:
            "Recovering a private key from X25519 public keys needs the elliptic-curve discrete log, which no classical computer can solve.",
        };
        }
        return {
        safe: false,
        headline: "Eve can read the message",
        reason:
            "Shor's algorithm solves the elliptic-curve discrete log. From the captured public keys Eve computes the shared secret, derives the AES key and decrypts. Traffic stored today (harvest now, decrypt later) is exposed too.",
        };
    }
    return {
        safe: true,
        headline: "Eve cannot read the message",
        reason:
            era === "classical"
                ? "ML-KEM is built on the Module-LWE lattice problem. Eve sees the public key and ciphertext but cannot recover the shared secret."
                : "Shor's algorithm does not break lattice problems, and Grover's algorithm only halves AES-256's strength to about 128 bits. Eve still cannot read the message.",
    };
}

export function verdict(method: MethodName, era: Era): string {
    const v = verdictDetail(method, era);
    return `${v.headline}. ${v.reason}`;
}
