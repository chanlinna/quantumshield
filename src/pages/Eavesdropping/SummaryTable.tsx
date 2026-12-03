import { capturedBytes, eveCapture, verdictDetail } from "../../attacker";
import type { MethodResult } from "../../shared/types";

export default function SummaryTable({ results }: { results: MethodResult[] }) {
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
                        {results.map((r) => (
                            <tr key={r.method}>
                                <th scope="row">{r.method}</th>
                                <td>{capturedBytes(eveCapture(r))} B</td>
                                <td>
                                    <Readable readable={!verdictDetail(r.method, "classical").safe} />
                                </td>
                                <td>
                                    <Readable readable={!verdictDetail(r.method, "quantum").safe} />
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
    return (
        <span className={readable ? "badge badge-fail" : "badge badge-ok"}>
            {readable ? "✗ Yes" : "✓ No"}
        </span>
    );
}
