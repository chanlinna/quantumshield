import { Fragment } from "react";
import TermLink from "../Glossary/TermLink";
import { mlkemSteps, type Column, type Part, type StepRow } from "./mlkemStepsData";
import "./MlkemSteps.css";

const COLUMNS: { key: Column; label: string }[] = [
  { key: "bob", label: "Bob" },
  { key: "net", label: "Network (Eve sees this)" },
  { key: "alice", label: "Alice" },
];

/** "ML-KEM in 5 steps": Bob / Network / Alice diagram plus a plain-language explanation. */
export default function MlkemSteps() {
  const rows = mlkemSteps("ML-KEM-768");

  return (
    <section className="card mk" aria-labelledby="mlkem-steps-title">
      <h2 id="mlkem-steps-title">ML-KEM in 5 steps</h2>
      <p className="lead">
        Alice, the receiver, makes the keys. Bob locks a secret for her. Only she can unlock it.
      </p>

      <div className="mk-grid" role="table" aria-label="ML-KEM-768 exchange between Bob and Alice">
        <div className="mk-row mk-head" role="row">
          {COLUMNS.map((c) => (
            <div key={c.key} className={`mk-cell mk-${c.key}`} role="columnheader">
              {c.label}
            </div>
          ))}
        </div>
        {rows.map((row) => (
          <StepLine key={row.n} row={row} />
        ))}
      </div>

      <details className="mk-more">
        <summary>
          <span className="mk-more-closed">Read more: in plain words</span>
          <span className="mk-more-open">Show less</span>
        </summary>
        <div className="mk-more-body">
          <h3>In plain words</h3>
          <p>
            Think of a padlock. Alice makes a padlock (her <TermLink term="g-keys">public key</TermLink>) and keeps the
            only key that opens it (her private key). She sends the open padlock to Bob. Bob puts a random secret in a
            box, snaps Alice's padlock shut on it, and sends the box back. Only Alice's key opens it, so now both of them
            have the same secret, and the secret itself never crossed the network.
          </p>
          <p>
            Eve can copy the padlock and the locked box, but neither helps her open the box. Getting the secret from
            them means solving a maths problem called <TermLink term="g-mlwe">Module-LWE</TermLink>, which is believed
            to be hard even for a quantum computer. That is the difference from X25519, whose maths a large quantum
            computer could break.
          </p>
        </div>
      </details>
    </section>
  );
}

function StepLine({ row }: { row: StepRow }) {
  return (
    <div className="mk-row" role="row">
      {COLUMNS.map((c) => {
        const main = row.column === c.key;
        const aside = row.aside?.column === c.key;
        const label = c.key === "net" ? arrowLabel(row) : c.label;
        return (
          <div
            key={c.key}
            role="cell"
            className={`mk-cell mk-${c.key}${main ? " is-main" : ""}${aside ? " is-aside" : ""}${
              !main && !aside ? " is-empty" : ""
            }`}
            data-label={label}
          >
            {main && (
              <>
                {c.key === "net" && row.direction === "toBob" && <span aria-hidden="true">← </span>}
                <b className="mk-n">{row.n}.</b> <Text parts={row.text} />
                {c.key === "net" && row.direction === "toAlice" && <span aria-hidden="true"> →</span>}
              </>
            )}
            {aside && row.aside && <Text parts={row.aside.text} />}
          </div>
        );
      })}
    </div>
  );
}

function arrowLabel(row: StepRow): string {
  if (row.direction === "toBob") return "Alice → Bob (Eve sees this)";
  if (row.direction === "toAlice") return "Bob → Alice (Eve sees this)";
  return "Network";
}

function Text({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>{typeof p === "string" ? p : <TermLink term={p.term}>{p.text}</TermLink>}</Fragment>
      ))}
    </>
  );
}
