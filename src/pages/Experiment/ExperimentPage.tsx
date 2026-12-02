import { useRef, useState } from "react";
import {
  runCorrectnessExperiment,
  type CorrectnessProgress,
  type CorrectnessSummary,
} from "../../crypto/correctness";
import { METHODS } from "../../shared/constants";
import type { MethodName } from "../../shared/types";
import { useRun } from "../../state/RunContext";
import BenchmarkSection, { type BenchmarkState } from "./BenchmarkSection";
import DatasetSection from "./Dataset/DatasetSection";
import ComparisonSection from "./ComparisonSection";
import CorrectnessTable from "./CorrectnessTable";
import DataBreakdown from "./DataBreakdown";
import ExchangeSteps from "./ExchangeSteps";
import { byteLength, timingsForLastSend, type LastSend } from "./lastSend";
import MethodCard from "./MethodCard";
import { runAll, type MethodState } from "./runAll";
import { runBenchmark, withTimings, type BenchmarkTimings } from "./runBenchmark";

type TestsState = {
  status: "idle" | "running" | "done" | "error";
  progress: CorrectnessProgress | null;
  summaries: CorrectnessSummary[] | null;
  error: string | null;
};

function idleMethods(): Record<MethodName, MethodState> {
  return {
    "ML-KEM-512": { status: "idle" },
    "ML-KEM-768": { status: "idle" },
    X25519: { status: "idle" },
  };
}

export default function ExperimentPage() {
  const { setResults } = useRun();

  const [message, setMessage] = useState("Hello Alice!");
  const [methods, setMethods] = useState<Record<MethodName, MethodState>>(idleMethods);
  const [tests, setTests] = useState<TestsState>({
    status: "idle",
    progress: null,
    summaries: null,
    error: null,
  });

  const [benchmark, setBenchmark] = useState<BenchmarkState>({ status: "idle" });
  const [animationDone, setAnimationDone] = useState(false);
  const [lastSent, setLastSent] = useState<LastSend | null>(null);
  const lastSentRef = useRef<LastSend | null>(null);
  const byMethod: BenchmarkTimings = timingsForLastSend(benchmark, lastSent?.bytes ?? null);

  const messageBytes = byteLength(message);
  const sending = METHODS.some((method) => methods[method].status === "running");
  const testing = tests.status === "running";

  async function handleSend() {
    const sentMessage = message;
    const successful = await runAll(sentMessage, (method, state) =>
      setMethods((previous) => ({ ...previous, [method]: state })),
    );
    if (successful.length > 0) {
      const sent: LastSend = { bytes: byteLength(sentMessage), results: successful };
      lastSentRef.current = sent;
      setLastSent(sent);
      const timings = timingsForLastSend(benchmark, sent.bytes);
      setResults(successful.map((r) => withTimings(r, timings)));
    }
  }

  async function handleRunBenchmark() {
    const sent = lastSentRef.current;
    if (!sent) return;
    setBenchmark({ status: "running", progress: null });
    const outcome = await runBenchmark({
      messageBytes: sent.bytes,
      onProgress: (progress) => setBenchmark({ status: "running", progress }),
    });
    setBenchmark(outcome);
    const latest = lastSentRef.current;
    if (outcome.status === "done" && latest && latest.bytes === outcome.messageBytes) {
      setResults(latest.results.map((r) => withTimings(r, outcome.byMethod)));
    }
  }

  async function handleRunTests() {
    const testedMessage = message;
    setTests({ status: "running", progress: null, summaries: null, error: null });
    try {
      const summaries = await runCorrectnessExperiment(testedMessage, (progress) =>
        setTests((previous) => ({ ...previous, progress })),
      );
      setTests({ status: "done", progress: null, summaries, error: null });
    } catch (error) {
      setTests({
        status: "error",
        progress: null,
        summaries: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const sendResults = METHODS.flatMap((method) => {
    const result = methods[method].result;
    return result ? [withTimings(result, byMethod)] : [];
  });
  const failedMethods = METHODS.filter((method) => methods[method].status === "error");

  const showResults = animationDone || (sendResults.length === 0 && failedMethods.length > 0);

  const { progress } = tests;
  const finishedRuns = progress
    ? METHODS.indexOf(progress.method) * progress.total + progress.completed
    : 0;
  const totalRuns = progress ? METHODS.length * progress.total : METHODS.length * 100;

  return (
    <section className="experiment">
      <h1>Experiment</h1>
      <p className="lead">Send one message and compare three key-exchange methods</p>

      <div className="card">
        <label htmlFor="message" className="field-label">
          Message from Bob to Alice
        </label>
        <textarea
          id="message"
          className="field"
          rows={3}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <p className="hint">
          {messageBytes} bytes · an empty message is allowed (it still gets a nonce and a tag)
        </p>
        <p className="hint">
          Bob → Alice · key exchange → HKDF-SHA256 → AES-256-GCM. Bob encrypts, Alice verifies the
          tag and decrypts.
        </p>
        <button type="button" className="btn btn-primary" onClick={handleSend} disabled={sending}>
          {sending ? "Sending…" : "Send"}
        </button>
      </div>

      {/* Empty state from the mockup, shown until the first successful Send. */}
      {lastSent === null && (
        <section className="preview">
          <h2>What you'll get</h2>
          <div className="preview-grid">
            <div>
              <b>A one-line answer</b>
              <br />
              Did it work, which is faster, which sends more data.
            </div>
            <div>
              <b>A comparison table and charts</b>
              <br />
              ML-KEM-512, ML-KEM-768 and X25519 side by side.
            </div>
            <div>
              <b>Step-by-step details</b>
              <br />
              Every step between Bob and Alice, if you want to dig in.
            </div>
          </div>
        </section>
      )}

      <ExchangeSteps results={sendResults} onFinishedChange={setAnimationDone} />

      {showResults && (
        <>
          <h2>Results</h2>
          <div className="method-grid">
            {METHODS.map((method) => (
              <MethodCard
                key={method}
                method={method}
                state={
                  methods[method].result
                    ? { ...methods[method], result: withTimings(methods[method].result, byMethod) }
                    : methods[method]
                }
              />
            ))}
          </div>

          <ComparisonSection results={sendResults} failed={failedMethods} byMethod={byMethod} />
          <BenchmarkSection
            state={benchmark}
            onRun={handleRunBenchmark}
            lastSentBytes={lastSent?.bytes ?? null}
          />
          <DatasetSection />
          <DataBreakdown results={sendResults} />

          <div className="card tests">
            <h2>100-run correctness test</h2>
            <p className="hint">
              Runs 100 full exchanges per method in this browser, and in each run flips one bit of the
              authentication tag to check that AES-GCM rejects it. This tests correctness only, not
              speed.
            </p>
            <button type="button" className="btn" onClick={handleRunTests} disabled={testing}>
              {testing ? "Running…" : "Run 100 Tests"}
            </button>

            {tests.status === "idle" && <p className="hint">Not run yet.</p>}

            {testing && (
              <div role="status" aria-live="polite">
                <p>
                  {progress
                    ? `${progress.method} · ${progress.completed} / ${progress.total} (method ${
                        METHODS.indexOf(progress.method) + 1
                      } of ${METHODS.length})`
                    : "Starting…"}
                </p>
                <progress className="progress" max={totalRuns} value={finishedRuns} />
              </div>
            )}

            {tests.status === "error" && (
              <p className="error-text" role="alert">
                The test could not finish: {tests.error}
              </p>
            )}

            {tests.status === "done" && tests.summaries && (
              <CorrectnessTable summaries={tests.summaries} />
            )}
          </div>
        </>
      )}
    </section>
  );
}