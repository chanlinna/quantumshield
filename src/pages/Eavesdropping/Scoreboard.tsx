import type { AttackName, AttackOutcome } from "../../attacker";

const ATTACK_LABEL: Record<AttackName, string> = {
    eavesdropping: "Passive eavesdropping",
    mitm: "Man-in-the-middle",
    tampering: "Ciphertext tampering",
    replay: "Replay",
};

type Props = {
    outcomes: AttackOutcome[];
    onWatch: (index: number) => void;
};

export default function Scoreboard({ outcomes, onWatch }: Props) {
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
                            <th>
                                <span className="sr-only">Watch</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {outcomes.map((o, i) => (
                            <tr key={i}>
                                <th scope="row">{ATTACK_LABEL[o.attack]}</th>
                                <td>{o.defence}</td>
                                <td>
                                    <span className={o.attackSucceeded ? "badge badge-fail" : "badge badge-ok"}>
                                        {o.attackSucceeded ? "Yes" : "No"}
                                    </span>
                                </td>
                                <td>{o.summary}</td>
                                <td>
                                    <button type="button" className="btn ev-watch" onClick={() => onWatch(i)}>
                                        ▶ Watch
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
