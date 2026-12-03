import { useEffect, useState } from "react";
import { runMitm, runReplay, runTamper, type AttackOutcome } from "../../attacker";
import type { MethodName } from "../../shared/types";
import AttackTable from "./AttackTable";

export type ActiveKind = "mitm" | "tampering" | "replay";

export default function ActiveAttack({ method, kind }: { method: MethodName; kind: ActiveKind }) {
    const [authenticated, setAuthenticated] = useState(false);
    const [outcomes, setOutcomes] = useState<AttackOutcome[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const run =
            kind === "mitm"
                ? runMitm(method, authenticated).then((o) => [o])
                : kind === "tampering"
                    ? runTamper(method)
                    : runReplay(method);
        run
            .then((o) => {
                if (!cancelled) {
                    setOutcomes(o);
                    setError(null);
                }
            })
            .catch((e: unknown) => {
                if (!cancelled) setError(e instanceof Error ? e.message : String(e));
            });
        return () => {
            cancelled = true;
        };
    }, [method, kind, authenticated]);

    if (error) {
        return (
            <p className="error-text" role="alert">
                The simulation could not finish: {error}
            </p>
        );
    }
    if (!outcomes) return <p className="hint">Running the simulation…</p>;

    return kind === "mitm" ? (
        <MitmView
            outcome={outcomes[0]}
            authenticated={authenticated}
            onAuthenticatedChange={setAuthenticated}
        />
    ) : (
        <AttackTable attacks={outcomes} />
    );
}

export function MitmView({
    outcome,
    authenticated,
    onAuthenticatedChange,
}: {
    outcome: AttackOutcome;
    authenticated: boolean;
    onAuthenticatedChange: (value: boolean) => void;
}) {
    return (
        <div className="card">
            <p>
                In a man-in-the-middle attack, Eve does not just listen. She sits between Bob and Alice and
                swaps public keys.
            </p>
            <label className="ev-check">
                <input
                    type="checkbox"
                    checked={authenticated}
                    onChange={(e) => onAuthenticatedChange(e.target.checked)}
                />
                Alice signs her public key (ML-DSA) and Bob verifies it
            </label>
            <ol className="ev-mitm-steps">
                {outcome.steps.map((step, i) => (
                    <li key={i} className={step.actor === "Eve" ? "is-eve" : undefined}>
                        <b>{step.actor}</b> {step.text}
                    </li>
                ))}
            </ol>
            <div className={outcome.attackSucceeded ? "ev-banner is-bad" : "ev-banner is-good"} aria-live="polite">
                <b>
                    {outcome.attackSucceeded
                        ? "Attack succeeds against every method, including ML-KEM"
                        : "Attack detected. Authentication stops man-in-the-middle"}
                </b>
                <p>
                    {outcome.attackSucceeded
                        ? "Key exchange gives secrecy, not identity. Without a signature, Bob can't tell Eve's key from Alice's."
                        : "The signature proves the public key really is Alice's. Using a quantum-safe signature like ML-DSA keeps this protection in the quantum era."}
                </p>
            </div>
        </div>
    );
}
