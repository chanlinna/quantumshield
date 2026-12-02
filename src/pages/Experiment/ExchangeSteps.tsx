import { useState } from "react";
import LiveExchange from "../../animation/LiveExchange";
import type { MethodName, MethodResult } from "../../shared/types";
import { formatBytes } from "./comparison";
import { buildSteps } from "./steps";

/**
 * Method buttons (ML-KEM-512 / ML-KEM-768 / X25519) for the step list.
 * Hidden for now: they sat right under the animation, which shows all three methods at once,
 * so they looked like animation controls. Set to true to show them again.
 */
const SHOW_METHOD_TABS = false;

export default function ExchangeSteps({ results }: { results: MethodResult[] }) {
  const [chosen, setChosen] = useState<MethodName | null>(null);
  if (results.length === 0) return null;

  const result = results.find((r) => r.method === chosen) ?? results[0];
  const steps = buildSteps(result);
  const message = result.decryptedMessage ?? "";
  // Every Send makes new random keys, so their bytes identify the run: a new Send restarts the animation.
  const runId = results.map((r) => r.transmitted[0]?.hex ?? r.method).join("|");

  return (
    <section className="card">
      <h2>Step-by-step exchange</h2>
      {SHOW_METHOD_TABS && (
        <div className="segmented" role="group" aria-label="Method">
          {results.map((r) => (
            <button
              key={r.method}
              type="button"
              className="seg"
              aria-pressed={r.method === result.method}
              onClick={() => setChosen(r.method)}
            >
              {r.method}
            </button>
          ))}
        </div>
      )}

      {/* Role 1's animated view of the same Send as the steps below. */}
      <LiveExchange key={runId} results={results} message={message} />
      <p className="hint placeholder-note">
        Animated live exchange: a slowed-down replay of your last Send, with its real sizes. The steps below show the
        same exchange for one method at a time.
      </p>

      <ol className="steps">
        {steps.map((step, index) => (
          <li key={index} className="step">
            <span className={`who who-${step.who.toLowerCase()}`}>{step.who}</span>
            <div>
              <p>{step.text}</p>
              {step.sent.map((item) => (
                <p key={item.label} className="wire">
                  {item.from === "Bob" ? "Bob → Alice" : "Alice → Bob"}: {item.label} · {formatBytes(item.bytes)}
                </p>
              ))}
              {step.check && (
                <p className={step.check.ok ? "check-ok" : "check-fail"}>
                  {step.check.ok ? "✓" : "✗"} {step.check.label}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
