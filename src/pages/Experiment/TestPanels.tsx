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
  listNames,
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

function MethodRow({
  label,
  sub,
  cells,
  head = true,
}: {
  label: string;
  sub: string;
  cells: { ok: boolean; text: string }[];
  head?: boolean;
}) {
  return (
    <div className="tb-grid">
      {head && <span />}
      {head &&
        METHODS.map((m) => (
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

/* ───── 4. Attack Simulation ───── */

type AttackMode = EveResult["mode"];

const ATTACK_NAMES: Record<AttackMode, string> = {
  listen: "Passive eavesdropping",
  tamper: "Tampering",
  mitm: "Man-in-the-middle",
  replay: "Replay",
};

const ATTACK_QUESTIONS: Record<AttackMode, string> = {
  listen: "Can Eve read the message?",
  tamper: "Can Eve change the message?",
  mitm: "Can Eve pretend to be Alice?",
  replay: "Can Eve resend an old message?",
};

// what Eve tried, in the words of the chosen setup.
function attackAttempt(setup: EveSetup): string {
  switch (setup.mode) {
    case "listen":
      return "Copy every value Bob and Alice send, then try to decrypt the message: today, and with a future quantum computer.";
    case "tamper":
      return `Flip one bit of the ${TARGET_NAMES[setup.target]} and pass the changed copy on to Alice.`;
    case "mitm":
      return "Swap Alice's public key for her own, read Bob's message, then re-encrypt it for Alice.";
    default:
      return "Record Bob's encrypted message and send the same bytes to Alice again.";
  }
}

type Basis = { kind: "real" | "sim"; text: string };

// which parts of the result come from real cryptography and which are simulated.
function attackBasis(setup: EveSetup): Basis[] {
  switch (setup.mode) {
    case "listen":
      return [
        { kind: "real", text: "Each decryption attempt runs HKDF-SHA256 and AES-256-GCM. A wrong key fails the tag check." },
        { kind: "sim", text: "No key-recovery attack is implemented. Without the key, Eve tries a random 32-byte secret." },
        {
          kind: "sim",
          text: "Quantum attack on X25519: Eve is given Alice's private key in place of Shor's algorithm. The decryption after that is real.",
        },
      ];
    case "tamper":
      return [
        {
          kind: "real",
          text:
            setup.target === "kx"
              ? "Alice decapsulates the changed reply, gets a different shared secret, and the AES-256-GCM tag check fails."
              : "AES-256-GCM checks the authentication tag of the changed copy before decrypting anything.",
        },
        { kind: "sim", text: "Eve's place on the channel is simulated: the changed copy is handed to Alice in memory." },
      ];
    case "mitm":
      return setup.signed
        ? [
            { kind: "real", text: "Key generation and ML-DSA-65 signing and verification are real operations." },
            { kind: "sim", text: "The interception is simulated: Eve's key swap happens in memory, not on a network." },
            { kind: "sim", text: "Assumption: Bob already has Alice's ML-DSA-65 public key." },
          ]
        : [
            { kind: "real", text: "Both key exchanges and every AES-256-GCM encryption and decryption are real operations." },
            { kind: "sim", text: "The interception is simulated: Eve's key swap happens in memory, not on a network." },
          ];
    default:
      return [
        {
          kind: "real",
          text: setup.sequence
            ? "AES-256-GCM decrypts both copies (the bytes are genuine); the sequence-number check (ReplayGuard) rejects the second."
            : "AES-256-GCM decrypts both copies: the replayed bytes are genuine, so the tag check passes.",
        },
        { kind: "sim", text: "Simplified: one recorded packet is resent straight away, in the same run." },
      ];
  }
}

type ResultRow = { label: string; sub: string; cells: { ok: boolean; text: string }[] };

// one row per attempt, built from the attack outcomes. Green = blocked or detected, red = succeeded.
function attackRows(eve: EveResult, setup: EveSetup): { rows: ResultRow[]; succeeded: MethodName[] } {
  if (eve.mode === "listen") {
    const { classical, quantum } = readable(eve);
    const cells = (broken: MethodName[]) => METHODS.map((m) => ({ ok: !broken.includes(m), text: broken.includes(m) ? "Reads it" : "Cannot read" }));
    return {
      rows: [
        { label: "Today", sub: "classical computer", cells: cells(classical) },
        { label: "Later", sub: "quantum computer (simulated)", cells: cells(quantum) },
      ],
      succeeded: METHODS.filter((m) => classical.includes(m) || quantum.includes(m)),
    };
  }
  if (eve.mode === "tamper") {
    const detected = caught(eve, setup);
    return {
      rows: [
        {
          label: "Tampering",
          sub: `changed ${TARGET_NAMES[setup.target]}`,
          cells: METHODS.map((m) => ({ ok: detected.includes(m), text: detected.includes(m) ? "Detected" : "Accepted" })),
        },
      ],
      succeeded: METHODS.filter((m) => !detected.includes(m)),
    };
  }
  const worked = attackWorked(eve);
  const mitm = eve.mode === "mitm";
  return {
    rows: [
      {
        label: mitm ? "Key swap" : "Replay",
        sub: mitm ? (setup.signed ? "ML-DSA-65 signature on" : "no defence") : setup.sequence ? "sequence number on" : "no defence",
        cells: METHODS.map((m) => {
          const ok = !worked.includes(m);
          return { ok, text: ok ? (mitm ? "Blocked" : "Rejected") : mitm ? "Eve reads it" : "Accepted twice" };
        }),
      },
    ],
    succeeded: worked,
  };
}

export function AttackSimulationPanel({ eve, setup, results }: { eve: EveResult; setup: EveSetup; results: MethodResult[] }) {
  const { rows, succeeded } = attackRows(eve, setup);
  const pick = eve.mode === "tamper" ? TAMPER_ORDER.indexOf(setup.target) : 0;
  // The defence each attack run reports for itself (the same for all three methods).
  const defence = eve.outcomes[METHODS[0]][pick]?.defence;
  const answer = eve.mode === "listen" || eve.mode === "tamper" ? securityAnswer(eve, setup) : limitationsAnswer(eve);

  return (
    <>
      <PanelHead question={ATTACK_QUESTIONS[eve.mode]} tag={eve.mode === "listen" ? "sim" : "real"} />
      <p className="tb-answer">{answer}</p>

      <div className="tb-blocks">
        <section className="tb-block" aria-label="What Eve attempted">
          <h3>What Eve attempted</h3>
          <p>
            <b>{ATTACK_NAMES[eve.mode]}.</b> {attackAttempt(setup)}
          </p>
          {defence && <p className="tb-defence">Defence: {defence}</p>}
        </section>

        <section className="tb-block" aria-label="Result">
          <h3>
            Result
            <span className={succeeded.length === 0 ? "tb-tag tb-ok" : "tb-tag tb-bad"}>
              {succeeded.length === 0
                ? `Blocked ${METHODS.length} / ${METHODS.length}`
                : `Succeeded against ${listNames(succeeded)}`}
            </span>
          </h3>
          {rows.map((r, i) => (
            <MethodRow key={r.label} label={r.label} sub={r.sub} cells={r.cells} head={i === 0} />
          ))}
        </section>

        <section className="tb-block" aria-label="How this result was produced">
          <h3>How this result was produced</h3>
          <ul className="tb-basis">
            {attackBasis(setup).map((b) => (
              <li key={b.text}>
                <span className={`tb-tag tb-tag-${b.kind}`}>{b.kind === "real" ? "Real crypto" : "Simulated"}</span>
                <span>{b.text}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="tb-note">
        Each method is attacked on its own new exchange. Your main exchange (tests 1–3) is not changed.
      </p>

      <Details>
        {eve.mode === "listen" && (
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
        )}
        {eve.mode === "tamper" && (
          <>
            <p className="tb-note">All four targets are tested in every run. Your chosen target is in bold.</p>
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
          </>
        )}
        {(eve.mode === "mitm" || eve.mode === "replay") && (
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
        )}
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
