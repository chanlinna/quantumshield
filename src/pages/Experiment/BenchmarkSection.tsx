import { DEFAULT_SETTINGS, type Progress } from "../../benchmark/runExperiments";
import type { BenchmarkOutcome } from "./runBenchmark";
import TimingTable from "./TimingTable";

export type BenchmarkState =
  | { status: "idle" }
  | { status: "running"; progress?: Progress | null }
  | BenchmarkOutcome;

const { runs, batch, warmup } = DEFAULT_SETTINGS;

export default function BenchmarkSection({
  state,
  onRun,
  lastSentBytes = null,
}: {
  state: BenchmarkState;
  onRun: () => void;
  lastSentBytes?: number | null;
}) {
  const running = state.status === "running";
  const stale = state.status === "done" && lastSentBytes !== null && state.messageBytes !== lastSentBytes;

  return (
    <div className="card benchmark">
      <h2>Performance benchmark</h2>
      <p className="hint">
        Timings come from the team's benchmark runner: {warmup} warm-up rounds are discarded, then{" "}
        {runs} samples are taken, each the average of {batch} calls. This is separate from Send and
        from the 100-run correctness test, and results depend on this device and browser.
      </p>
      <button type="button" className="btn" onClick={onRun} disabled={running}>
        {running ? "Measuring…" : "Run benchmark"}
      </button>

      {state.status === "idle" && (
        <p className="hint">
          Not run yet.
          {lastSentBytes !== null &&
            ` It will time a ${lastSentBytes}-byte test message, the size of your last Send.`}
        </p>
      )}

      {state.status === "running" && (
        <div role="status" aria-live="polite">
          <p>
            {state.progress && state.progress.done < state.progress.total
              ? `Measuring ${state.progress.label} · step ${state.progress.done + 1} of ${state.progress.total}`
              : "Measuring… this can take a few seconds."}
          </p>
          {state.progress && (
            <progress className="progress" max={state.progress.total} value={state.progress.done} />
          )}
        </div>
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
          {stale && (
            <div className="notice" role="status">
              These timings were measured with a {state.messageBytes}-byte message, but your last
              Send was {lastSentBytes} bytes, so the comparison shows “Not measured yet”. Run the
              benchmark again to time this message size.
            </div>
          )}
          <p className="hint">
            Measured with a {state.messageBytes}-byte test message. Total is one full exchange, from
            the medians: ML-KEM counts key generation, encapsulation and decapsulation once; X25519
            counts key generation and key agreement twice (both sides); every method adds HKDF on
            both sides, one encryption and one decryption.
          </p>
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
