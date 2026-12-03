import { verdictDetail, type AttackOutcome, type Era } from "../../attacker";

export default function VerdictCard({ outcome, era }: { outcome: AttackOutcome; era: Era }) {
    const reason = verdictDetail(outcome.method, era).reason;
    const safe = !outcome.attackSucceeded;
    return (
        <div className={safe ? "card ev-verdict" : "card ev-verdict is-unsafe"}>
            <h3>
                <span className={safe ? "badge badge-ok" : "badge badge-fail"}>{safe ? "Safe" : "Broken"}</span>{" "}
                {safe ? "Eve cannot read the message" : "Eve can read the message"}
            </h3>
            <p>{reason}</p>
            {outcome.recovered !== undefined && (
                <p>
                    <code className="ev-recovered">Eve decrypted: "{outcome.recovered}"</code>{" "}
                    <span className="badge">Quantum step simulated</span>
                </p>
            )}
        </div>
    );
}
