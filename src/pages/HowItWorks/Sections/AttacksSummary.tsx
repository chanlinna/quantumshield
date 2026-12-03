import { Link } from "react-router-dom";
import { runAllAttacks, type AttackOutcome } from "../../../attacker";
import { useAsync } from "../../../attacker/useAsync";
import { METHODS } from "../../../shared/constants";
import type { MethodName } from "../../../shared/types";
import "./howItWorks.css";

const ATTACKS = [
    { attack: "Man-in-the-middle", defence: "None", eve: "Swaps Alice's public key for her own and relays everything", rows: [0] },
    { attack: "Man-in-the-middle", defence: "ML-DSA signature on Alice's public key", eve: "Same attempt", rows: [1] },
    { attack: "Ciphertext tampering", defence: "AES-GCM authentication tag", eve: "Flips one bit of the message, tag, IV or key exchange", rows: [2, 3, 4, 5] },
    { attack: "Replay", defence: "None (AES-GCM only)", eve: "Sends a recorded valid message again", rows: [6] },
    { attack: "Replay", defence: "Sequence number inside the message", eve: "Same attempt", rows: [7] },
] as const;

const SAMPLE_MESSAGE = "Hello Alice!";

export default function AttacksSummary() {
    const runs = useAsync(
        async () => {
            const entries = await Promise.all(METHODS.map(async (m) => [m, await runAllAttacks(m, SAMPLE_MESSAGE)] as const));
            return Object.fromEntries(entries) as Record<MethodName, AttackOutcome[]>;
        },
        [],
    );

    return (
        <section className="card hw" aria-labelledby="attacks-title">
            <h2 id="attacks-title">What each attack showed</h2>
            <p className="hint">These results are computed in your browser when the page opens, not typed in.</p>
            {runs.error && (
                <p className="error-text" role="alert">
                    The attacks could not run: {runs.error}
                </p>
            )}
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Attack</th>
                            <th>Defence</th>
                            {METHODS.map((m) => (
                                <th key={m}>Eve wins on {m}?</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {ATTACKS.map((a) => (
                            <tr key={`${a.attack}-${a.defence}`}>
                                <th scope="row">
                                    {a.attack}
                                    <div className="hint">{a.eve}</div>
                                </th>
                                <td>{a.defence}</td>
                                {METHODS.map((m) => (
                                    <td key={m}>
                                        <Result outcomes={runs.data?.[m]} rows={a.rows} />
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p>
                Watch each one step by step on the <Link to="/eavesdropping">Eavesdropping page</Link>.
            </p>
        </section>
    );
}

function Result({ outcomes, rows }: { outcomes: AttackOutcome[] | undefined; rows: readonly number[] }) {
    if (!outcomes) return <span className="hint">Running…</span>;
    const wins = rows.filter((i) => outcomes[i].attackSucceeded).length;
    if (wins === 0) return <span className="badge badge-ok">No{rows.length > 1 ? ` (0 of ${rows.length})` : ""}</span>;
    return <span className="badge badge-fail">Yes{rows.length > 1 ? ` (${wins} of ${rows.length})` : ""}</span>;
}
