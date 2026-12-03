import { METHODS } from "../../shared/constants";
import type { AttackOutcome } from "../../attacker";
import { capturedBytes, eveCapture } from "../../attacker";
import type { MethodName, MethodResult } from "../../shared/types";

type Props = {
    results: MethodResult[];
    passive: Record<MethodName, AttackOutcome[]>;
};

export default function SummaryTable({ results, passive }: Props) {
    return (
        <div className="card">
            <div className="table-wrap">
                <table>
                    <caption className="table-caption">All methods</caption>
                    <thead>
                        <tr>
                            <th>Method</th>
                            <th>Eve captured</th>
                            <th>Readable today</th>
                            <th>Readable with a quantum computer</th>
                        </tr>
                    </thead>
                    <tbody>
                        {results
                            .filter((r) => METHODS.includes(r.method))
                            .map((r) => (
                                <tr key={r.method}>
                                    <th scope="row">{r.method}</th>
                                    <td>{capturedBytes(eveCapture(r))} B</td>
                                    <td>
                                        <Readable readable={passive[r.method][0].attackSucceeded} />
                                    </td>
                                    <td>
                                        <Readable readable={passive[r.method][1].attackSucceeded} />
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function Readable({ readable }: { readable: boolean }) {
    return <span className={readable ? "badge badge-fail" : "badge badge-ok"}>{readable ? "✗ Yes" : "✓ No"}</span>;
}
