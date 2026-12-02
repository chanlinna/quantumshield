import type { CorrectnessSummary } from "../../crypto/correctness";

function passed(s: CorrectnessSummary): boolean {
  return (
    s.secretsMatched === s.runs &&
    s.tagsValid === s.runs &&
    s.plaintextMatched === s.runs &&
    s.tamperRejected === s.runs &&
    s.tamperAccepted === 0 &&
    s.errors === 0
  );
}

export default function CorrectnessTable({ summaries }: { summaries: CorrectnessSummary[] }) {
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>Secrets matched</th>
              <th>Tags valid</th>
              <th>Plaintext matched</th>
              <th>Tampered messages rejected</th>
              <th>Errors</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {summaries.map((s) => (
              <tr key={s.method}>
                <th scope="row">{s.method}</th>
                <td>{s.secretsMatched} / {s.runs}</td>
                <td>{s.tagsValid} / {s.runs}</td>
                <td>{s.plaintextMatched} / {s.runs}</td>
                <td>{s.tamperRejected} / {s.runs}</td>
                <td>{s.errors}</td>
                <td className={passed(s) ? "check-ok" : "check-fail"}>
                  {passed(s) ? "✓ Pass" : "✗ Fail"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {summaries.map((s) => (
        <p key={s.method} className="error-text">
          {s.tamperAccepted > 0 &&
            `${s.method}: ${s.tamperAccepted} tampered message(s) were wrongly accepted. `}
          {s.firstError && `${s.method}: first error: ${s.firstError}`}
        </p>
      ))}
    </>
  );
}