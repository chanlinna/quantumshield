import type { ReactNode } from "react";
import { capturedBytes, eveCapture, encodeFrame, ML_DSA_SIZES } from "../../attacker";
import { DEFAULT_SETTINGS, environment, sizeRow, toCsv, type Dataset } from "../../benchmark/runExperiments";
import type { CorrectnessProgress, CorrectnessSummary } from "../../crypto/correctness";
import { EXPECTED_SIZES, METHODS } from "../../shared/constants";
import type { MethodName, MethodResult } from "../../shared/types";
import type { BenchmarkState } from "./BenchmarkSection";
import { allCorrect, formatBytes } from "./comparison";
import CorrectnessTable from "./CorrectnessTable";
import DataBreakdown from "./DataBreakdown";
import DatasetSection from "./Dataset/DatasetSection";
import { TAMPER_ORDER, TARGET_NAMES, type EveResult, type EveSetup } from "./eveAttack";
import { byteLength } from "./lastSend";
import MethodCard from "./MethodCard";
import type { MethodState } from "./runAll";
import type { BenchmarkTimings } from "./runBenchmark";
import {
  allRunsPassed,
  attackWorked,
  caught,
  correctnessAnswer,
  formatMs,
  limitationsAnswer,
  overheadAnswer,
  passedRuns,
  performanceAnswer,
  readable,
  securityAnswer,
} from "./testBench";
import TimingTable from "./TimingTable";

export type TestsState = {
  status: "idle" | "running" | "done" | "error";
  progress: CorrectnessProgress | null;
  summaries: CorrectnessSummary[] | null;
  error: string | null;
};

export type AttackState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; result: EveResult }
  | { status: "error"; message: string };

type Tag = "real" | "data" | "browser" | "sim";
const TAG_TEXT: Record<Tag, string> = {
  real: "Real crypto",
  data: "Our dataset",
  browser: "Measured on this device",
  sim: "Simulated quantum",
};

/* ───── Shared pieces ───── */

export function PanelHead({ question, tag }: { question: string; tag?: Tag }) {
  return (
    <div className="tb-q">
      <h2>{question}</h2>
      {tag && <span className={`tb-tag tb-tag-${tag}`}>{TAG_TEXT[tag]}</span>}
    </div>
  );
}

function Details({ children }: { children: ReactNode }) {
  return (
    <details className="tb-details">
      <summary>Show details</summary>
      <div>{children}</div>
    </details>
  );
}

/** Horizontal bars, one per method: purple for post-quantum, blue for classical. */
function Bars({ values, format }: { values: { method: MethodName; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(...values.map((v) => v.value), 1);
  return (
    <div className="tb-bars">
      {values.map(({ method, value }) => (
        <div className="tb-bar" key={method}>
          <b>{method}</b>
          <span className="tb-track">
            <i
              style={{ width: `${(value / max) * 100}%` }}
              className={method === "X25519" ? "tb-fill-classical" : "tb-fill-pq"}
            />
          </span>
          <span className="tb-value">{format(value)}</span>
        </div>
      ))}
    </div>
  );
}

/** A row of three result cells (one per method) under the method names. */
function MethodRow({ label, sub, cells }: { label: string; sub: string; cells: { ok: boolean; text: string }[] }) {
  return (
    <div className="tb-grid">
      <span />
      {METHODS.map((m) => (
        <span key={m} className="tb-grid-head">
          {m}
        </span>
      ))}
      <span className="tb-grid-label">
        {label}
        <small>{sub}</small>
      </span>
      {cells.map((c, i) => (
        <span key={METHODS[i]} className={c.ok ? "tb-cell tb-ok" : "tb-cell tb-bad"}>
          {c.ok ? "✓" : "✗"} {c.text}
        </span>
      ))}
    </div>
  );
}

const transmittedBytes = (r: MethodResult | undefined, label: string) =>
  r?.transmitted.find((t) => t.label === label)?.bytes;

/* ───── 1. Correctness ───── */

export function CorrectnessPanel({
  results,
  failed,
  message,
  methods,
  tests,
}: {
  results: MethodResult[];
  failed: MethodName[];
  message: string;
  methods: Record<MethodName, MethodState>;
  tests: TestsState;
}) {
  const byName = (m: MethodName) => results.find((r) => r.method === m);
  const sizeCell = (r: MethodResult | undefined, label: string, expected: number | undefined) => {
    const bytes = transmittedBytes(r, label);
    if (bytes === undefined || expected === undefined) return "—";
    return `${bytes === expected ? "✓" : "✗"} ${formatBytes(bytes)}`;
  };
  const runsLine = (m: MethodName) => {
    const s = tests.summaries?.find((x) => x.method === m);
    if (s) return allRunsPassed(s) ? `✓ ${s.runs} / ${s.runs} runs` : `✗ ${passedRuns(s)} / ${s.runs} runs`;
    if (tests.status === "error") return "Repeat check failed";
    const p = tests.progress;
    if (tests.status !== "running" || !p) return "Repeat check waiting";
    const at = METHODS.indexOf(p.method), mine = METHODS.indexOf(m);
    if (mine < at) return `Ran ${p.total} / ${p.total}`;
    return mine === at ? `Repeating… ${p.completed} / ${p.total}` : "Repeat check waiting";
  };
  const allDone = tests.status === "done" && (tests.summaries ?? []).every(allRunsPassed);
  const runsCell = (m: MethodName) => {
    const s = tests.summaries?.find((x) => x.method === m);
    if (!s) return tests.status === "running" ? "Running…" : "—";
    const ok = s.secretsMatched === s.runs && s.tagsValid === s.runs && s.plaintextMatched === s.runs
      && s.tamperRejected === s.runs && s.errors === 0;
    return `${ok ? "✓" : "✗"} ${s.plaintextMatched} / ${s.runs}`;
  };

  return (
    <>
      <PanelHead question="Does each method deliver the message, every time?" tag="real" />
      <p className="tb-answer">
        {correctnessAnswer(results, failed, message)}
        {tests.status === "running" && " Now repeating it 100 times…"}
        {allDone && " All passed 100 out of 100 repeated runs."}
      </p>
      <div className="tb-three">
        {METHODS.map((m) => {
          const r = byName(m);
          const ok = r !== undefined && allCorrect(r);
          return (
            <div key={m} className={ok ? "tb-res tb-ok" : "tb-res tb-bad"}>
              <span className="tb-res-method">{m}</span>
              {ok ? "✓ Delivered" : "✗ Not delivered"}
              <small className="tb-res-runs">{r?.correct.secretsMatch ? runsLine(m) : "secrets differ"}</small>
            </div>
          );
        })}
      </div>
      <Details>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Check</th>
                {METHODS.map((m) => (
                  <th key={m}>{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Public key size = standard</td>
                {METHODS.map((m) => (
                  <td key={m}>{sizeCell(byName(m), "Alice public key", EXPECTED_SIZES[m].pk)}</td>
                ))}
              </tr>
              <tr>
                <td>Ciphertext size = standard</td>
                {METHODS.map((m) => (
                  <td key={m}>{sizeCell(byName(m), "ML-KEM ciphertext", EXPECTED_SIZES[m].ct)}</td>
                ))}
              </tr>
              <tr>
                <td>100 repeated runs</td>
                {METHODS.map((m) => (
                  <td key={m}>{runsCell(m)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="method-grid">
          {METHODS.map((m) => (
            <MethodCard key={m} method={m} state={methods[m]} />
          ))}
        </div>
        {tests.status === "error" && (
          <p className="error-text" role="alert">
            The 100-run test could not finish: {tests.error}
          </p>
        )}
        {tests.summaries && <CorrectnessTable summaries={tests.summaries} />}
      </Details>
    </>
  );
}

/* ───── 2. Performance ───── */

/** This run's benchmark as a CSV in the same format as the team dataset files. */
function benchmarkCsv(byMethod: BenchmarkTimings, results: MethodResult[], messageBytes: number): string {
  const data: Dataset = {
    settings: DEFAULT_SETTINGS,
    timings: METHODS.flatMap((method) =>
      Object.entries(byMethod[method]?.timings ?? {}).map(([operation, t]) => ({ method, operation, messageBytes, ...t })),
    ),
    sizes: results.map((r) => sizeRow(r, messageBytes)),
  };
  return toCsv(data, environment());
}

function download(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `quantumshield-benchmark-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

const { runs, batch, warmup } = DEFAULT_SETTINGS;

export function PerformancePanel({
  benchmark,
  results,
  onRerun,
}: {
  benchmark: BenchmarkState;
  results: MethodResult[];
  onRerun: () => void;
}) {
  const question = "How long does one exchange take on this device?";

  if (benchmark.status === "running") {
    const p = benchmark.progress;
    const pct = p ? Math.round((p.done / p.total) * 100) : 0;
    return (
      <>
        <PanelHead question={question} tag="real" />
        <p className="tb-answer">Measuring on this device…</p>
        <div className="tb-measuring">
          <i className="tb-spin" aria-hidden="true" />
          <b>{pct}%</b>
          <progress className="tb-pbar" max={100} value={pct} />
          <span>{p && p.done < p.total ? p.label : ""}</span>
        </div>
      </>
    );
  }
  if (benchmark.status === "idle") {
    return <p className="tb-empty">Measuring starts after the 100 repeated runs.</p>;
  }
  if (benchmark.status === "waiting") {
    return <p className="tb-empty">The benchmark runner is not available yet, so there are no timings.</p>;
  }
  if (benchmark.status === "error") {
    return (
      <>
        <p className="error-text" role="alert">
          The speed benchmark failed: {benchmark.message} The other tests are not affected.
        </p>
        <button type="button" className="btn" onClick={onRerun}>
          Measure again
        </button>
      </>
    );
  }

  const answer = performanceAnswer(benchmark.byMethod);
  const totals = METHODS.flatMap((m) => {
    const total = benchmark.byMethod[m]?.totalUs;
    return total ? [{ method: m, value: total }] : [];
  });
  return (
    <>
      <PanelHead question={question} tag="browser" />
      {answer && <p className="tb-answer">{answer}</p>}
      <Bars values={totals} format={formatMs} />
      {benchmark.problems.map((problem) => (
        <p key={problem} className="error-text">
          {problem}
        </p>
      ))}
      <div className="tb-actions">
        <button
          type="button"
          className="btn"
          onClick={() => download(benchmarkCsv(benchmark.byMethod, results, benchmark.messageBytes))}
        >
          Download CSV
        </button>
      </div>
      <Details>
        <TimingTable byMethod={benchmark.byMethod} />
        <p className="tb-note">
          Each step runs {warmup} warm-up rounds, then {runs} samples of {batch} calls, and the median is kept. Measured
          with a {benchmark.messageBytes}-byte message; about 95% of the time is the key exchange, so message length
          barely changes it.
        </p>
        <div className="tb-actions">
          <button type="button" className="btn" onClick={onRerun}>
            Measure again
          </button>
        </div>
        <DatasetSection />
      </Details>
    </>
  );
}

/* ───── 3. Overhead ───── */

export function OverheadPanel({ results }: { results: MethodResult[] }) {
  const answer = overheadAnswer(results);
  return (
    <>
      <PanelHead question="How many bytes cross the network?" tag="real" />
      {answer && <p className="tb-answer">{answer}</p>}
      <Bars values={results.map((r) => ({ method: r.method, value: r.totalBytes }))} format={formatBytes} />
      <p className="tb-note">Key exchange + encrypted message. The encrypted message is the same size for every method.</p>
      <Details>
        <DataBreakdown results={results} />
      </Details>
    </>
  );
}

/* ───── 4. Security ───── */

export function SecurityPanel({ eve, setup, results }: { eve: EveResult; setup: EveSetup; results: MethodResult[] }) {
  if (eve.mode === "tamper") {
    const caughtBy = caught(eve, setup);
    return (
      <>
        <PanelHead question="Can Eve change the message?" tag="real" />
        <p className="tb-answer">{securityAnswer(eve, setup)}</p>
        <MethodRow
          label="Tampering"
          sub={`Eve flips one bit of the ${TARGET_NAMES[setup.target]}`}
          cells={METHODS.map((m) => ({ ok: caughtBy.includes(m), text: caughtBy.includes(m) ? "Caught" : "Accepted" }))}
        />
        <Details>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Eve changes…</th>
                  {METHODS.map((m) => (
                    <th key={m}>{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TAMPER_ORDER.map((target, i) => (
                  <tr key={target} className={target === setup.target ? "tb-row-current" : undefined}>
                    <td>{TARGET_NAMES[target]}</td>
                    {METHODS.map((m) => {
                      const accepted = eve.outcomes[m][i]?.attackSucceeded;
                      return <td key={m}>{accepted ? "✗ Accepted" : "✓ Rejected"}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Details>
      </>
    );
  }

  const { classical, quantum } = readable(eve);
  const cell = (broken: boolean) => ({ ok: !broken, text: broken ? "Reads it" : "Safe" });
  return (
    <>
      <PanelHead question="Can Eve read the message?" tag="sim" />
      <p className="tb-answer">{securityAnswer(eve, setup)}</p>
      <MethodRow label="Eavesdropping" sub="normal computer, today" cells={METHODS.map((m) => cell(classical.includes(m)))} />
      <MethodRow label="Eavesdropping" sub="quantum computer, later" cells={METHODS.map((m) => cell(quantum.includes(m)))} />
      <p className="tb-note">Harvest now, decrypt later. Simulated step: Shor's algorithm recovering the X25519 private key.</p>
      <Details>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>What Eve copied</th>
                {results.map((r) => (
                  <th key={r.method} className="tb-num">
                    {r.method}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Bytes</td>
                {results.map((r) => (
                  <td key={r.method} className="tb-num">
                    {formatBytes(capturedBytes(eveCapture(r)))}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Details>
    </>
  );
}

/* ───── 5. Limitations ───── */

export function LimitationsPanel({ eve, setup, message }: { eve: EveResult; setup: EveSetup; message: string }) {
  const worked = attackWorked(eve);
  const mitm = eve.mode === "mitm";
  const defenceOn = mitm ? setup.signed : setup.sequence;
  const defence = mitm ? "ML-DSA signature on Alice's key" : "Sequence number";
  // The real cost of the defence: the ML-DSA-65 signature size, or the bytes the sequence number adds.
  const cost = mitm
    ? `+${formatBytes(ML_DSA_SIZES.signature)} per key`
    : `+${formatBytes(byteLength(encodeFrame(0, message)) - byteLength(message))} per message`;

  return (
    <>
      <PanelHead
        question={mitm ? "Can Eve pretend to be Alice?" : "Can Eve resend an old message?"}
        tag="real"
      />
      <p className="tb-answer">{limitationsAnswer(eve)}</p>
      <MethodRow
        label={mitm ? "Man-in-the-middle" : "Replay"}
        sub={mitm ? "Eve swaps in her key" : "Eve resends an old message"}
        cells={METHODS.map((m) => {
          const ok = !worked.includes(m);
          return { ok, text: ok ? "Blocked" : mitm ? "Fooled" : "Accepted" };
        })}
      />
      <p className="tb-note">
        Defence: <b>{defenceOn ? defence : "none"}</b>
        {defenceOn ? ` · cost ${cost}` : ` · try "${defence}" next to the Eve picker`}
      </p>
      <Details>
        <div className="table-wrap">
          <table>
            <tbody>
              {METHODS.map((m) => (
                <tr key={m}>
                  <th scope="row">{m}</th>
                  <td>{eve.outcomes[m][0]?.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Details>
    </>
  );
}
