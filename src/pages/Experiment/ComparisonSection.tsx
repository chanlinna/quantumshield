import { lazy, Suspense } from "react";
import type { MethodName, MethodResult } from "../../shared/types";
import { allCorrect, formatBytes, formatUs, oneLineAnswer } from "./comparison";
import type { BenchmarkTimings } from "./runBenchmark";

const BarChartCard = lazy(() => import("./BarChartCard"));

function ChartLoading() {
  return <div className="card chart-card chart-empty hint">Loading chart…</div>;
}

export default function ComparisonSection({
  results,
  failed,
  byMethod,
}: {
  results: MethodResult[]; 
  failed: MethodName[]; 
  byMethod: BenchmarkTimings; 
}) {
  const answer = oneLineAnswer(results, failed, byMethod);

  if (answer === null) {
    return (
      <section className="card">
        <h2>Comparison</h2>
        <p className="hint">Send a message to compare ML-KEM-512, ML-KEM-768 and X25519 side by side.</p>
      </section>
    );
  }

  const timed = results.filter((r) => byMethod[r.method]?.totalUs);

  return (
    <section className="card">
      <h2>Comparison</h2>
      <p className="one-line">{answer}</p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>Correct</th>
              <th>Total data sent</th>
              <th>Total time (benchmark)</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const total = byMethod[r.method]?.totalUs;
              return (
                <tr key={r.method}>
                  <th scope="row">{r.method}</th>
                  <td className={allCorrect(r) ? "check-ok" : "check-fail"}>{allCorrect(r) ? "✓ Yes" : "✗ No"}</td>
                  <td>{formatBytes(r.totalBytes)}</td>
                  <td>{total ? formatUs(total) : <span className="hint">Not measured yet</span>}</td>
                </tr>
              );
            })}
            {failed.map((method) => (
              <tr key={method}>
                <th scope="row">{method}</th>
                <td className="check-fail">✗ Failed</td>
                <td>—</td>
                <td>—</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="chart-grid">
        <Suspense fallback={<ChartLoading />}>
          <BarChartCard
            title="Total data sent"
            note="(bytes, lower is less traffic)"
            unit="Bytes"
            data={results.map((r) => ({ name: r.method, value: r.totalBytes }))}
            format={formatBytes}
          />
        </Suspense>
        {timed.length > 0 ? (
          <Suspense fallback={<ChartLoading />}>
            <BarChartCard
              title="Total time"
              note="(µs from the benchmark, lower is faster)"
              unit="Microseconds (µs)"
              data={timed.map((r) => ({ name: r.method, value: byMethod[r.method]?.totalUs ?? 0 }))}
              format={formatUs}
            />
          </Suspense>
        ) : (
          <div className="card chart-card chart-empty">
            <strong>Total time</strong>
            <p className="hint">Waiting for benchmark timings. Run the benchmark below once it is available.</p>
          </div>
        )}
      </div>
    </section>
  );
}
