import { useState } from "react";
import { Link } from "react-router-dom";
import { runAllAttacks, type AttackOutcome, type Era } from "../../attacker";
import { EveAvatar } from "../../components/avatars/Avatars";
import type { MethodName, MethodResult } from "../../shared/types";
import { useRun } from "../../state/RunContext";
import ActiveAttack from "./ActiveAttack";
import AttackTable from "./AttackTable";
import CapturedTable from "./CapturedTable";
import SummaryTable from "./SummaryTable";
import VerdictCard from "./VerdictCard";
import "./eavesdropping.css";

type AttackTab = "passive" | "mitm" | "tampering" | "replay";

const TABS: { key: AttackTab; label: string }[] = [
  { key: "passive", label: "Passive listening" },
  { key: "mitm", label: "Man-in-the-middle" },
  { key: "tampering", label: "Tampering" },
  { key: "replay", label: "Replay" },
];

export default function EavesdroppingPage() {
  const { results } = useRun();
  return <EavesdroppingView results={results} />;
}

export function EavesdroppingView({ results }: { results: MethodResult[] | null }) {
  const [selected, setSelected] = useState<MethodName | null>(null);
  const [tab, setTab] = useState<AttackTab>("passive");
  const [era, setEra] = useState<Era>("classical");
  const [all, setAll] = useState<AttackOutcome[] | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const result = results?.find((r) => r.method === selected) ?? results?.[0];

  async function handleRunAll() {
    if (!result) return;
    setRunning(true);
    setError(null);
    try {
      setAll(await runAllAttacks(result.method));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="eavesdropping">
      <h1>Eavesdropping</h1>
      <p className="lead">See what Eve can and cannot do with your last message</p>

      {!results || !result ? (
        <section className="preview">
          <h2>Nothing captured yet</h2>
          <p>
            Eve has nothing to look at yet. <Link to="/">Send a message on the Experiment page</Link>{" "}
            first, then come back to see what she captured.
          </p>
        </section>
      ) : (
        <>
          <div className="ev-toolbar">
            <div className="segmented" role="group" aria-label="Method">
              {results.map((r) => (
                <button
                  key={r.method}
                  type="button"
                  className="seg"
                  aria-pressed={r.method === result.method}
                  onClick={() => {
                    setSelected(r.method);
                    setAll(null);
                  }}
                >
                  {r.method}
                </button>
              ))}
            </div>
            <div className="segmented" role="group" aria-label="Attack">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="seg"
                  aria-pressed={tab === t.key}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {tab === "passive" ? (
            <>
              <h2 className="ev-heading">
                <EveAvatar size={32} /> What Eve captured
              </h2>
              <CapturedTable result={result} />

              <h2>Can Eve read the message?</h2>
              <div className="segmented" role="group" aria-label="When">
                <button
                  type="button"
                  className="seg"
                  aria-pressed={era === "classical"}
                  onClick={() => setEra("classical")}
                >
                  Today (classical computer)
                </button>
                <button
                  type="button"
                  className="seg"
                  aria-pressed={era === "quantum"}
                  onClick={() => setEra("quantum")}
                >
                  Future quantum computer
                </button>
              </div>
              <VerdictCard method={result.method} era={era} message={result.decryptedMessage} />
              <p className="hint">
                Why this matters: harvest now, decrypt later. Traffic recorded today can be decrypted
                once a large quantum computer exists.
              </p>

              <SummaryTable results={results} />
            </>
          ) : (
            <ActiveAttack key={`${result.method}-${tab}`} method={result.method} kind={tab} />
          )}

          <h2>All attacks at a glance</h2>
          <p className="hint">
            Runs every attack for {result.method}, with and without its defence.
          </p>
          <button type="button" className="btn btn-primary" onClick={handleRunAll} disabled={running}>
            {running ? "Running…" : "Run all attack simulations"}
          </button>
          {error && (
            <p className="error-text" role="alert">
              The simulations could not finish: {error}
            </p>
          )}
          {all && <AttackTable attacks={all} />}
        </>
      )}
    </section>
  );
}
