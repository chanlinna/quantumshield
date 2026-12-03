import { useRef, useState } from "react";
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
import { datasetTimings, TEAM_DATASETS } from "./teamDataset";
import {
  CorrectnessPanel,
  LimitationsPanel,
  OverheadPanel,
  PerformancePanel,
  SecurityPanel,
  type AttackState,
  type PerfSource,
  type TestsState,
} from "./TestPanels";
import {
  correctnessShort,
  LIMITATIONS,
  limitationsShort,
  overheadShort,
  performanceShort,
  SECURITY,
  securityShort,
  TESTS,
  testUsesEve,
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
  const { setResults } = useRun();

  const [message, setMessage] = useState("Hello Alice!");
  const [eveSetup, setEveSetup] = useState<EveSetup>(NO_EVE);
  const [methods, setMethods] = useState<Record<MethodName, MethodState>>(idleMethods);
  const [tests, setTests] = useState<TestsState>(IDLE_TESTS);
  const [benchmark, setBenchmark] = useState<BenchmarkState>({ status: "idle" });
  const [attack, setAttack] = useState<AttackState>({ status: "idle" });

  // What the last "Run all tests" used. Changing the inputs afterwards does not change the shown results.
  const [ran, setRan] = useState<{ message: string; eve: EveSetup } | null>(null);
  const [running, setRunning] = useState<string | null>(null); // the step that is running now
  const [tab, setTab] = useState(0);
  const [perfSourceId, setPerfSourceId] = useState("chrome");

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
    if (setup.mode === "off") {
      setAttack({ status: "idle" });
      return;
    }
    setAttack({ status: "running" });
    try {
      const result = await runEveAttack(setup, sentMessage);
      setAttack(result ? { status: "done", result } : { status: "idle" });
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
      setPerfSourceId("browser");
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

    setRunning("Sending the message");
    await sendMessage(sentMessage);
    setRunning("Running Eve's attack");
    await runAttack(setup, sentMessage);
    setRunning("Running 100 repeated runs");
    await runTests(sentMessage);
    setRunning("Measuring performance");
    await handleRunBenchmark();
    setRunning(null);
  }

  const results = METHODS.flatMap((method) => {
    const result = methods[method].result;
    return result ? [withTimings(result, liveTimings)] : [];
  });
  const failed = METHODS.filter((method) => methods[method].status === "error");
  const sentBytes = lastSent?.bytes ?? byteLength(message);

  // Performance can show this browser's benchmark or one of the team's committed datasets.
  const perfSources: PerfSource[] = [
    ...(benchmark.status === "done"
      ? [
          {
            id: "browser",
            label: "This browser",
            tag: "browser" as const,
            byMethod: liveTimings,
            note: `Median of 30 samples, this browser, ${benchmark.messageBytes}-byte message.`,
          },
        ]
      : []),
    ...TEAM_DATASETS.map((d) => {
      const { byMethod, sizeUsed } = datasetTimings(d.rows, sentBytes);
      return {
        id: d.id,
        label: `Team dataset · ${d.browser}`,
        tag: "data" as const,
        byMethod,
        note: `Median of 30 samples, ${d.browser} on a ${d.machine}, ${sizeUsed}-byte message, ${d.date}.`,
      };
    }),
  ];

  const eve = ran?.eve ?? NO_EVE;
  const eveResult = attack.status === "done" ? attack.result : null;

  function cardValue(test: number): { text: string; dim: boolean } {
    if (!ran) return { text: "—", dim: true };
    if (!testUsesEve(test, eve)) return { text: eve.mode === "off" ? "Eve off" : "Not tested", dim: true };
    if (test === SECURITY || test === LIMITATIONS) {
      if (!eveResult) return { text: attack.status === "error" ? "Error" : "Running…", dim: true };
      return { text: test === SECURITY ? securityShort(eveResult, eve) : limitationsShort(eveResult), dim: false };
    }
    if (results.length === 0) return { text: failed.length > 0 ? "Failed" : "Running…", dim: true };
    if (test === 0) return { text: correctnessShort(results), dim: false };
    if (test === 1) {
      const source = perfSources.find((s) => s.id === perfSourceId) ?? perfSources[0];
      return { text: performanceShort(source.byMethod) ?? "Measuring…", dim: false };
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
    if (!testUsesEve(tab, eve)) {
      const pick = tab === SECURITY ? "Eavesdropping or Tampering" : "Man-in-the-middle or Replay";
      return (
        <p className="tb-empty">
          This test needs an attacker. Pick <b>{pick}</b> under Eve, then run again.
        </p>
      );
    }
    if (tab === SECURITY || tab === LIMITATIONS) {
      if (attack.status === "error") return <p className="error-text" role="alert">Eve's attack failed: {attack.message}</p>;
      if (!eveResult) return <p className="tb-empty">Running Eve's attack…</p>;
      return tab === SECURITY ? (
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
    if (tab === 0) {
      return <CorrectnessPanel results={results} failed={failed} message={ran.message} methods={methods} tests={tests} />;
    }
    if (tab === 1) {
      return (
        <PerformancePanel
          sources={perfSources}
          sourceId={perfSourceId}
          onSource={setPerfSourceId}
          benchmark={benchmark}
          onRerun={handleRunBenchmark}
          lastSentBytes={lastSent?.bytes ?? null}
        />
      );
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
        <button type="button" className="btn btn-primary" onClick={handleRunAll} disabled={running !== null}>
          {running ? "Running…" : ran ? "Run again" : "Run all tests"}
        </button>
      </div>

      <EvePicker setup={eveSetup} onChange={setEveSetup} />
      <p className="tb-runhint" role="status" aria-live="polite">
        {running
          ? `${running}…`
          : eveSetup.mode === "off"
            ? setupHint(eveSetup)
            : `${setupHint(eveSetup)} Tests 1–3 always use a clean run.`}
      </p>

      <div className="tb-crit" role="tablist" aria-label="Tests">
        {TESTS.map((label, i) => {
          const value = cardValue(i);
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={tab === i}
              className="tb-card"
              onClick={() => setTab(i)}
            >
              <span>
                {i + 1}. {label}
              </span>
              <b className={value.dim ? "tb-dim" : undefined}>{value.text}</b>
            </button>
          );
        })}
      </div>

      <section className="tb-panel" role="tabpanel" aria-label={TESTS[tab]}>
        {panel()}
      </section>
    </section>
  );
}
