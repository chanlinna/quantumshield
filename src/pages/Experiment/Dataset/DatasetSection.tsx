import { useState } from "react";
import {
  DEFAULT_SETTINGS,
  MESSAGE_SIZES,
  environment,
  runDataset,
  stability,
  toCsv,
  type Dataset,
  type Progress,
} from "../../../benchmark/runExperiments";
import "./DatasetSection.css";

type State =
  | { status: "idle" }
  | { status: "running"; progress: Progress | null }
  | { status: "done"; data: Dataset; seconds: number }
  | { status: "error"; message: string };

/**
 * Issue #8: time every step for all three methods at three message sizes, then download
 * the results (with machine and browser details) as a CSV for docs/.
 */
export default function DatasetSection() {
  const [state, setState] = useState<State>({ status: "idle" });
  const [machine, setMachine] = useState("");
  const running = state.status === "running";

  async function run() {
    setState({ status: "running", progress: null });
    const start = performance.now();
    try {
      const data = await runDataset({
        onProgress: (progress) => setState({ status: "running", progress }),
      });
      setState({ status: "done", data, seconds: (performance.now() - start) / 1000 });
    } catch (error) {
      setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }

  function download(data: Dataset) {
    const csv = toCsv(data, environment(machine.trim() ? { machine: machine.trim() } : {}));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `quantumshield-dataset-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const { runs, batch, warmup } = DEFAULT_SETTINGS;

  return (
    <div className="card dataset">
      <h2>Benchmark dataset</h2>
      <p className="hint">
        Times every step of all three methods with messages of {MESSAGE_SIZES.join(", ")} bytes: {warmup} warm-up
        rounds, then {runs} samples of {batch} calls each. It takes one to two minutes; keep this tab open and in front,
        and the laptop plugged in, so the numbers are comparable.
      </p>

      <label htmlFor="dataset-machine" className="field-label">
        Machine details <span className="dataset-optional">(saved in the CSV)</span>
      </label>
      <input
        id="dataset-machine"
        className="field"
        value={machine}
        onChange={(e) => setMachine(e.target.value)}
        placeholder="e.g. MacBook Pro 2019, Intel Core i9-9880H, 16 GB, macOS 15, plugged in"
        disabled={running}
      />
      <p className="hint">The browser, operating system and number of cores are added automatically.</p>

      <button type="button" className="btn" onClick={run} disabled={running}>
        {running ? "Measuring…" : state.status === "done" ? "Run again" : "Run full dataset"}
      </button>

      {state.status === "idle" && <p className="hint">Not run yet.</p>}

      {state.status === "running" && (
        <div role="status" aria-live="polite" className="dataset-progress">
          <p>{state.progress ? `Measuring ${state.progress.label}` : "Starting…"}</p>
          <progress className="progress" max={state.progress?.total ?? 1} value={state.progress?.done ?? 0} />
        </div>
      )}

      {state.status === "error" && (
        <p className="error-text" role="alert">
          The dataset could not finish: {state.message}
        </p>
      )}

      {state.status === "done" && <Summary data={state.data} seconds={state.seconds} onDownload={download} />}
    </div>
  );
}

function Summary({ data, seconds, onDownload }: { data: Dataset; seconds: number; onDownload: (d: Dataset) => void }) {
  const stable = stability(data.timings);
  const sizesOk = data.sizes.every((s) => s.matchesStandard);
  return (
    <div className="dataset-summary">
      <ul className="dataset-checks">
        <li className="is-ok">
          ✓ {data.timings.length} timings measured in {Math.round(seconds)} s
        </li>
        <li className={stable.stable ? "is-ok" : "is-warn"}>
          {stable.stable ? "✓" : "!"} Medians stable: key-exchange steps differ by at most{" "}
          {stable.worst.spreadPct.toFixed(1)}% across message sizes ({stable.worst.step})
          {stable.stable ? "" : ". Over 10%: close other apps, plug in the laptop and run again"}
        </li>
        <li className="is-info">
          HKDF (same for every method) differs by up to {stable.worstChannel.spreadPct.toFixed(1)}%. It is a very
          short browser call, so it is noisier.
        </li>
        <li className={sizesOk ? "is-ok" : "is-fail"}>
          {sizesOk ? "✓ Byte sizes match FIPS 203 / RFC 7748" : "✗ Some byte sizes do not match the standard"}
        </li>
      </ul>
      <button type="button" className="btn btn-primary" onClick={() => onDownload(data)}>
        Download CSV
      </button>
      <p className="hint">Save the file into the project's docs/ folder.</p>
    </div>
  );
}
