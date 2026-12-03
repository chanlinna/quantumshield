import { Fragment } from "react";
import TermLink from "../Glossary/TermLink";
import type { Column, Part, StepRow } from "../Mlkem/mlkemStepsData";
import "../Mlkem/MlkemSteps.css";
import { x25519Steps } from "./x25519StepsData";

const COLUMNS: { key: Column; label: string }[] = [
    { key: "bob", label: "Bob" },
    { key: "net", label: "Network (Eve sees this)" },
    { key: "alice", label: "Alice" },
];

export default function X25519Steps() {
    return (
        <section className="card mk" aria-labelledby="x25519-steps-title">
            <h2 id="x25519-steps-title">X25519 in 5 steps (for comparison)</h2>
            <p className="lead">
                Both sides make keys and swap public halves. Each computes the same secret without sending it.
            </p>
            <div className="mk-grid" role="table" aria-label="X25519 exchange between Bob and Alice">
                <div className="mk-row mk-head" role="row">
                    {COLUMNS.map((c) => (
                        <div key={c.key} className={`mk-cell mk-${c.key}`} role="columnheader">
                            {c.label}
                        </div>
                    ))}
                </div>
                {x25519Steps().map((row) => (
                    <Line key={row.n} row={row} />
                ))}
            </div>
            <p>
                Eve can copy both public keys, but the maths that hides the secret is the elliptic-curve discrete log. A
                large quantum computer running <TermLink term="g-shor">Shor's algorithm</TermLink> solves it, which is why
                X25519 is the method that breaks in the quantum case.
            </p>
        </section>
    );
}

function Line({ row }: { row: StepRow }) {
    return (
        <div className="mk-row" role="row">
            {COLUMNS.map((c) => {
                const main = row.column === c.key;
                const aside = row.aside?.column === c.key;
                const label =
                    c.key === "net"
                        ? row.direction === "toBob"
                            ? "Alice → Bob (Eve sees this)"
                            : row.direction === "toAlice"
                                ? "Bob → Alice (Eve sees this)"
                                : "Network"
                        : c.label;
                return (
                    <div
                        key={c.key}
                        role="cell"
                        className={`mk-cell mk-${c.key}${main ? " is-main" : ""}${aside ? " is-aside" : ""}${!main && !aside ? " is-empty" : ""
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

function Text({ parts }: { parts: Part[] }) {
    return (
        <>
            {parts.map((p, i) => (
                <Fragment key={i}>{typeof p === "string" ? p : <TermLink term={p.term}>{p.text}</TermLink>}</Fragment>
            ))}
        </>
    );
}
