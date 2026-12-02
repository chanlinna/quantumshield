import type { BenchmarkOutcome } from "./runBenchmark";
import TimingTable from "./TimingTable";

export type BenchmarkState = { status: "idle" } | { status: "running" } | BenchmarkOutcome;

export default function BenchmarkSection({
  state,
  onRun,
}: {
  state: BenchmarkState;
  onRun: () => void;
}) {
  const running = state.status === "running";

  return (
    <div className="card benchmark">
      <h2>Performance benchmark</h2>
      <p className="hint">
        Timings are measured by the team's benchmark runner (warm-up, batching, median, min and
        max). This is separate from Send and from the 100-run correctness test, and results depend
        on this device and browser.
      </p>
      <button type="button" className="btn" onClick={onRun} disabled={running}>
        {running ? "Measuring…" : "Run benchmark"}
      </button>

      {state.status === "idle" && <p className="hint">Not run yet.</p>}

      {running && (
        <p role="status" aria-live="polite">
          Measuring… this can take a few seconds.
        </p>
      )}

      {state.status === "waiting" && (
        <div className="notice" role="status">
          <strong>Waiting for the benchmark runner.</strong> <code>runExperiments()</code> in{" "}
          <code>src/benchmark/runExperiments.ts</code> is not implemented yet, so there are no
          timings to show. Nothing is estimated in the meantime.
        </div>
      )}

      {state.status === "error" && (
        <p className="error-text" role="alert">
          Benchmark failed: {state.message} Your Send results and the 100-run test are not affected.
        </p>
      )}

      {state.status === "done" && (
        <>
          <TimingTable byMethod={state.byMethod} />
          {state.problems.map((problem) => (
            <p key={problem} className="error-text">
              {problem}
            </p>
          ))}
        </>
      )}
    </div>
  );
}
