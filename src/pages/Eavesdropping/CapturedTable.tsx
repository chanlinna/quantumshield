import { capturedBytes, eveCapture } from "../../attacker";
import type { MethodResult } from "../../shared/types";

export default function CapturedTable({ result }: { result: MethodResult }) {
    const captured = eveCapture(result);
    return (
        <div className="card">
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Packet</th>
                            <th>From</th>
                            <th>Bytes</th>
                            <th>Data (first 32 hex characters)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {captured.map((packet) => (
                            <tr key={packet.label}>
                                <th scope="row">{packet.label}</th>
                                <td>{packet.from}</td>
                                <td>{packet.bytes}</td>
                                <td>
                                    <code className="ev-hex">{packet.hex.slice(0, 32)}…</code>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="hint">Eve captured {capturedBytes(captured)} bytes in total.</p>
            <p className="notice">
                <b>Eve did not capture:</b> private keys, the shared secret, the AES key. They never leave
                Bob's or Alice's device.
            </p>
        </div>
    );
}
