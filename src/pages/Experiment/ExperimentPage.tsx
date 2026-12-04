import { useRef, useState, type CSSProperties } from "react";
import { runCorrectnessExperiment } from "../../crypto/correctness";
import { METHODS } from "../../shared/constants";
import type { MethodName } from "../../shared/types";
import { useRun } from "../../state/RunContext";
import type { BenchmarkState } from "./BenchmarkSection";
import EvePicker from "./EvePicker";
import { NO_EVE, runEveAttack, TARGET_NAMES, type EveSetup } from "./eveAttack";
import { byteLength, timingsForLastSend, type LastSend } from "./lastSend";
import { runAll, type MethodState } from "./runAll";
import { runBenchmark, withTimings } from "./runBenchmark";
import RunProgress, { type RunStage } from "./RunProgress";
import {
  CorrectnessPanel,
  LimitationsPanel,
  OverheadPanel,
  PerformancePanel,
  SecurityPanel,
  type AttackState,
  type TestsState,
} from "./TestPanels";
import {
  correctnessShort,
  LIMITATIONS,
  limitationsShort,
  overheadShort,
  performanceShort,
  runsPercent,
  runsShort,
  SECURITY,
  securityShort,
  TESTS,
  testUsesEve,
  visibleTests,
} from "./testBench";
import "./testBench.css";

function idleMethods(): Record<MethodName, MethodState> {
  return {
    "ML-KEM-512": { status: "idle" },
    "ML-KEM-768": { status: "idle" },
    X25519: { status: "idle" },
  };
}

const IDLE_TESTS: TestsState = { status: "idle", progress: null, summaries: null, error: null };

/** The text under the Eve picker for the attack that is selected now. */
function setupHint(setup: EveSetup): string {
  switch (setup.mode) {
    case "listen":
      return "Eavesdropping: Eve copies everything.";
    case "tamper":
      return `Tampering: Eve changes one bit of the ${TARGET_NAMES[setup.target]}.`;
    case "mitm":
      return `Man-in-the-middle: Eve swaps in her own key. Defence: ${setup.signed ? "ML-DSA signature" : "none"}.`;
    case "replay":
      return `Replay: Eve resends an old message. Defence: ${setup.sequence ? "sequence number" : "none"}.`;
    default:
      return "Sends the message with ML-KEM-512, ML-KEM-768 and X25519, then tests each one. Pick an Eve attack to test security too.";
  }
}

export default function ExperimentPage() {
  const { setResults, setAttack: setRunAttack } = useRun();

  const [message, setMessage] = useState("Hello Alice!");
  const [eveSetup, setEveSetup] = useState<EveSetup>(NO_EVE);
  const [methods, setMethods] = useState<Record<MethodName, MethodState>>(idleMethods);
  const [tests, setTests] = useState<TestsState>(IDLE_TESTS);
  const [benchmark, setBenchmark] = useState<BenchmarkState>({ status: "idle" });
  const [attack, setAttack] = useState<AttackState>({ status: "idle" });

  // What the last "Run all tests" used. Changing the inputs afterwards does not change the shown results.
  const [ran, setRan] = useState<{ message: string; eve: EveSetup } | null>(null);
  const [step, setStep] = useState<number | null>(null); // which part of the run is going now (0–3)
  const [seconds, setSeconds] = useState<number | null>(null); // how long the last full run took
  const [tab, setTab] = useState(0);

  const [lastSent, setLastSent] = useState<LastSend | null>(null);
  const lastSentRef = useRef<LastSend | null>(null);
  const liveTimings = timingsForLastSend(benchmark, lastSent?.bytes ?? null);

  async function sendMessage(sentMessage: string) {
    setMethods(idleMethods());
    lastSentRef.current = null; // so the benchmark never times an older message
    const successful = await runAll(sentMessage, (method, state) =>
      setMethods((previous) => ({ ...previous, [method]: state })),
    );
    if (successful.length > 0) {
      const sent: LastSend = { bytes: byteLength(sentMessage), results: successful };
      lastSentRef.current = sent;
      setLastSent(sent);
      setResults(successful);
    }
  }

  async function runAttack(setup: EveSetup, sentMessage: string) {
    setRunAttack(setup.mode === "off" ? null : { eve: setup, eveResult: null });
    if (setup.mode === "off") {
      setAttack({ status: "idle" });
      return;
    }
    setAttack({ status: "running" });
    try {
      const result = await runEveAttack(setup, sentMessage);
      setAttack(result ? { status: "done", result } : { status: "idle" });
      setRunAttack({ eve: setup, eveResult: result });
    } catch (error) {
      setAttack({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }

  async function runTests(testedMessage: string) {
    setTests({ ...IDLE_TESTS, status: "running" });
    try {
      const summaries = await runCorrectnessExperiment(testedMessage, (progress) =>
        setTests((previous) => ({ ...previous, progress })),
      );
      setTests({ status: "done", progress: null, summaries, error: null });
    } catch (error) {
      setTests({ ...IDLE_TESTS, status: "error", error: error instanceof Error ? error.message : String(error) });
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

  /** One button: the exchange, Eve's attack, the 100-run test and the benchmark, in that order. */
  async function handleRunAll() {
    const sentMessage = message;
    const setup = eveSetup;
    setRan({ message: sentMessage, eve: setup });
    setTests(IDLE_TESTS);
    setBenchmark({ status: "idle" });
    if (setup.mode === "listen" || setup.mode === "tamper") setTab(SECURITY);
    else if (setup.mode !== "off") setTab(LIMITATIONS);

    const start = performance.now();
    setSeconds(null);
    setStep(0);
    await sendMessage(sentMessage);
    setStep(1);
    await runAttack(setup, sentMessage);
    setStep(2);
    await runTests(sentMessage);
    setStep(3);
    setTab((t) => (t === 0 ? 1 : t)); // show the benchmark while it runs
    await handleRunBenchmark();
    setStep(null);
    setSeconds((performance.now() - start) / 1000);
  }

  const results = METHODS.flatMap((method) => {
    const result = methods[method].result;
    return result ? [withTimings(result, liveTimings)] : [];
  });
  const failed = METHODS.filter((method) => methods[method].status === "error");

  const eve = ran?.eve ?? NO_EVE;
  const eveResult = attack.status === "done" ? attack.result : null;
  const shown = visibleTests(ran ? eve : eveSetup);
  const active = tab < shown ? tab : 0;
  const runsPct = runsPercent(tests.progress);
  const benchPct =
    benchmark.status === "running" && benchmark.progress
      ? Math.round((benchmark.progress.done / benchmark.progress.total) * 100)
      : 0;
  const stage: RunStage | null =
    step !== null ? { step, runsPct, benchPct } : seconds !== null ? { done: true, seconds } : null;

  function cardValue(test: number): { text: string; dim: boolean; sub?: string; ok?: boolean } {
    if (!ran) return { text: "—", dim: true };
    if (!testUsesEve(test, eve)) return { text: eve.mode === "off" ? "Eve off" : "Not tested", dim: true };
    if (test === SECURITY || test === LIMITATIONS) {
      if (!eveResult) return { text: attack.status === "error" ? "Error" : "Running…", dim: true };
      return { text: test === SECURITY ? securityShort(eveResult, eve) : limitationsShort(eveResult), dim: false };
    }
    if (results.length === 0) return { text: failed.length > 0 ? "Failed" : "Running…", dim: true };
    if (test === 0) {
      const text = correctnessShort(results);
      if (tests.summaries) {
        const sub = runsShort(tests.summaries);
        return { text, dim: false, sub, ok: sub.endsWith("✓") };
      }
      if (tests.status === "running") return { text, dim: false, sub: `100-run check ${runsPct}%` };
      if (tests.status === "error") return { text, dim: false, sub: "100-run check failed" };
      return { text, dim: false, sub: "100-run check next" };
    }
    if (test === 1) {
      if (benchmark.status === "running") return { text: `Measuring ${benchPct}%`, dim: true };
      if (benchmark.status === "done") return { text: performanceShort(benchmark.byMethod) ?? "—", dim: false };
      if (benchmark.status === "error") return { text: "Error", dim: true };
      return { text: benchmark.status === "waiting" ? "Not available" : "Waiting", dim: true };
    }
    return { text: overheadShort(results) ?? "—", dim: false };
  }

  function panel() {
    if (!ran) {
      return (
        <p className="tb-empty">
          Press <b>Run all tests</b> to see the result.
        </p>
      );
    }
    if (!testUsesEve(active, eve)) {
      const pick = active === SECURITY ? "Eavesdropping or Tampering" : "Man-in-the-middle or Replay";
      return (
        <p className="tb-empty">
          This test needs an attacker. Pick <b>{pick}</b> under Eve, then run again.
        </p>
      );
    }
    if (active === SECURITY || active === LIMITATIONS) {
      if (attack.status === "error") return <p className="error-text" role="alert">Eve's attack failed: {attack.message}</p>;
      if (!eveResult) return <p className="tb-empty">Running Eve's attack…</p>;
      return active === SECURITY ? (
        <SecurityPanel eve={eveResult} setup={eve} results={results} />
      ) : (
        <LimitationsPanel eve={eveResult} setup={eve} message={ran.message} />
      );
    }
    if (results.length === 0) {
      return failed.length > 0 ? (
        <p className="error-text" role="alert">
          No method finished: {failed.map((m) => `${m}: ${methods[m].error}`).join(" · ")}
        </p>
      ) : (
        <p className="tb-empty">Sending the message…</p>
      );
    }
    if (active === 0) {
      return <CorrectnessPanel results={results} failed={failed} message={ran.message} methods={methods} tests={tests} />;
    }
    if (active === 1) {
      return <PerformancePanel benchmark={benchmark} results={results} onRerun={handleRunBenchmark} />;
    }
    return <OverheadPanel results={results} />;
  }

  return (
    <section className="tb">
      <div className="tb-run">
        <div className="tb-input">
          <label htmlFor="message">Message from Bob to Alice</label>
          <input id="message" value={message} autoComplete="off" onChange={(e) => setMessage(e.target.value)} />
        </div>
        <button type="button" className="btn btn-primary" onClick={handleRunAll} disabled={step !== null}>
          {step === 3 ? `Measuring · ${benchPct}%` : step !== null ? `Running · ${step + 1} of 4` : ran ? "Run again" : "Run all tests"}
        </button>
      </div>

      <EvePicker setup={eveSetup} onChange={setEveSetup} />
      <p className="tb-runhint">
        {eveSetup.mode === "off" ? setupHint(eveSetup) : `${setupHint(eveSetup)} Tests 1–3 always use a clean run.`}
      </p>
      {stage && <RunProgress stage={stage} eveOff={eve.mode === "off"} />}

      <div className="tb-crit" role="tablist" aria-label="Tests" style={{ "--tb-cols": shown } as CSSProperties}>
        {TESTS.slice(0, shown).map((label, i) => {
          const value = cardValue(i);
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={active === i}
              className="tb-card"
              onClick={() => setTab(i)}
            >
              <span>
                {i + 1}. {label}
              </span>
              <b className={value.dim ? "tb-dim" : undefined}>{value.text}</b>
              {value.sub && <small className={value.ok ? "tb-card-ok" : undefined}>{value.sub}</small>}
            </button>
          );
        })}
      </div>

      <section className="tb-panel" role="tabpanel" aria-label={TESTS[active]}>
        {panel()}
      </section>
    </section>
  );
}
