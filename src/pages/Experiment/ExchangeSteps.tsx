import { useState } from "react";
import LiveExchange from "../../animation/LiveExchange";
import type { MethodName, MethodResult } from "../../shared/types";
import { formatBytes } from "./comparison";
import { buildSteps } from "./steps";

export default function ExchangeSteps({ results }: { results: MethodResult[] }) {
  const [chosen, setChosen] = useState<MethodName | null>(null);
  if (results.length === 0) return null;

  const result = results.find((r) => r.method === chosen) ?? results[0];
  const steps = buildSteps(result);

  return (
    <section className="card">
      <h2>Step-by-step exchange</h2>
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

      {/* Role 1's animated view. It renders nothing until Role 1 implements it. */}
      <LiveExchange />
      <p className="hint placeholder-note">
        Animated live exchange: provided by the ML-KEM team member (LiveExchange), not available yet. The steps
        below use the real values from your last Send.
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
