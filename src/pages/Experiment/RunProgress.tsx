import { RUN_STEPS } from "./testBench";

export type RunStage = { step: number; runsPct: number; benchPct: number } | { done: true; seconds: number };

/** The four parts of "Run all tests": done ones ticked, the current one with its percentage. */
export default function RunProgress({ stage, eveOff }: { stage: RunStage; eveOff: boolean }) {
  const done = "done" in stage;
  const benching = !done && stage.step === 3;
  return (
    <p className="tb-prog" role="status" aria-live="polite">
      {RUN_STEPS.map((name, i) => {
        const label = i === 1 && eveOff ? "Eve's attack (off)" : name;
        if (done || i < stage.step) {
          return (
            <span key={name} className="tb-prog-done">
              ✓ {label}
            </span>
          );
        }
        if (i === stage.step) {
          const pct = i === 2 ? ` · ${stage.runsPct}%` : i === 3 ? ` · ${stage.benchPct}%` : "…";
          return (
            <span key={name} className="tb-prog-now">
              <i className="tb-spin" aria-hidden="true" />
              {label}
              {pct}
            </span>
          );
        }
        return <span key={name}>{label}</span>;
      })}
      {done && <span className="tb-prog-total">Done in {stage.seconds.toFixed(1)} s</span>}
      {benching && <span className="tb-prog-warn">Keep this tab open: the browser slows down hidden tabs.</span>}
    </p>
  );
}
