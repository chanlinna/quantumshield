import type { AttackName, AttackOutcome } from "../../attacker";

const ATTACK_LABEL: Record<AttackName, string> = {
    eavesdropping: "Passive eavesdropping",
    mitm: "Man-in-the-middle",
    tampering: "Ciphertext tampering",
    replay: "Replay",
};

export default function AttackTable({ attacks }: { attacks: AttackOutcome[] }) {
    return (
        <div className="card">
            <div className="table-wrap ev-attacks">
                <table>
                    <thead>
                        <tr>
                            <th>Attack</th>
                            <th>Defence</th>
                            <th>Eve wins?</th>
                            <th>What happened</th>
                        </tr>
                    </thead>
                    <tbody>
                        {attacks.map((attack, i) => (
                            <tr key={i}>
                                <th scope="row">{ATTACK_LABEL[attack.attack]}</th>
                                <td>{attack.defence}</td>
                                <td>
                                    <span className={attack.attackSucceeded ? "badge badge-fail" : "badge badge-ok"}>
                                        {attack.attackSucceeded ? "Yes" : "No"}
                                    </span>
                                </td>
                                <td>
                                    {attack.summary}
                                    <details>
                                        <summary>Steps</summary>
                                        <ol className="ev-steps">
                                            {attack.steps.map((step, j) => (
                                                <li key={j}>
                                                    <span className={`actor-${step.actor}`}>{step.actor}:</span> {step.text}
                                                </li>
                                            ))}
                                        </ol>
                                    </details>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
