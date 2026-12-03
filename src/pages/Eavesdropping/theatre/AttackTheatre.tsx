import { useEffect, useReducer } from "react";
import type { Actor, AttackOutcome, AttackStep, Packet } from "../../../attacker";
import { AliceAvatar, BobAvatar, EveAvatar } from "../../../components/avatars/Avatars";
import PropIcon from "../../../animation/PropIcon";
import { sizeScale, formatBytes } from "../../../animation/model/phases";
import "../../../animation/LiveExchange.css";
import "./theatre.css";
import {
    AUTO_GAP_MS,
    STEP_MS,
    atEnd,
    initialTheatre,
    theatreReducer,
    type TheatreAction,
    type TheatreState,
} from "./theatreReducer";


export default function AttackTheatre({ outcome }: { outcome: AttackOutcome }) {
    const steps = outcome.steps;
    const count = steps.length;
    const [s, dispatch] = useReducer((st: TheatreState, a: TheatreAction) => theatreReducer(st, a, count), initialTheatre);

  // One set of timers per run, as in the live exchange.
    useEffect(() => {
        const move = setTimeout(() => dispatch({ type: "move" }), 40);
        const settle = setTimeout(() => dispatch({ type: "settle" }), STEP_MS);
        return () => {
            clearTimeout(move);
            clearTimeout(settle);
        };
    }, [s.run]);

    useEffect(() => {
        if (!s.auto || s.stage !== "done") return;
        const t = setTimeout(() => dispatch({ type: "autoTick" }), atEnd(s, count) ? 0 : AUTO_GAP_MS);
        return () => clearTimeout(t);
    }, [s, count]);

    const step = steps[s.step];
    const done = s.stage === "done";
    const end = atEnd(s, count);

    return (
        <section className="lx at" aria-label={`Attack: ${outcome.summary}`}>
            <ol className="lx-dots at-dots" aria-label="Steps" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                {steps.map((st, i) => {
                    const isDone = i < s.step || (i === s.step && done);
                    const cls = isDone ? "lx-dot is-done" : i === s.step ? "lx-dot is-current" : "lx-dot";
                    return (
                        <li key={i} className={cls} aria-current={i === s.step ? "step" : undefined}>
                            <span className="lx-dot-bar" />
                            <span className="lx-dot-label">{st.actor}</span>
                        </li>
                    );
                })}
            </ol>

            <div className="lx-head">
                <div>
                    <div className="lx-phase-no">
                        Step {s.step + 1} of {count}
                    </div>
                    <h3 className="lx-title at-title" aria-live="polite">
                        {step.text}
                    </h3>
                </div>
                <Controls state={s} count={count} dispatch={dispatch} />
            </div>

            <div className="lx-lane at-lane">
                <div className="lx-stage" role="img" aria-label={step.text}>
                    <div className="lx-wire" />
                    <Person who="Bob" active={step.actor === "Bob"} />
                    <Person who="Eve" active={step.actor === "Eve"} />
                    <Person who="Alice" active={step.actor === "Alice"} />
                    {step.move && <MovingPacket key={`${s.run}`} move={step.move} stage={s.stage} />}
                </div>
            </div>

            {done && step.evidence && <EvidencePanel step={step} />}

            {end && (
                <div className={outcome.attackSucceeded ? "at-banner is-bad" : "at-banner is-good"} aria-live="polite">
                    <span className={outcome.attackSucceeded ? "badge badge-fail" : "badge badge-ok"}>
                        {outcome.attackSucceeded ? "Eve wins" : "Eve loses"}
                    </span>{" "}
                    {outcome.summary}
                </div>
            )}
        </section>
    );
}

function Controls({
    state: s,
    count,
    dispatch,
}: {
    state: TheatreState;
    count: number;
    dispatch: (a: TheatreAction) => void;
}) {
    const end = atEnd(s, count);
    return (
        <div className="lx-controls">
            <button type="button" className="lx-btn" onClick={() => dispatch({ type: "back" })} disabled={s.step === 0}>
                ◀ Back
            </button>
            <button
                type="button"
                className={`lx-btn lx-auto${s.auto ? " is-on" : ""}`}
                aria-pressed={s.auto}
                onClick={() => dispatch(!s.auto && end ? { type: "replay", auto: true } : { type: "toggleAuto" })}
            >
                {s.auto ? "❚❚ Pause" : end ? "↺ Replay auto-play" : "▶ Auto-play"}
            </button>
            <button
                type="button"
                className="lx-btn lx-primary"
                onClick={() => dispatch(end ? { type: "replay" } : { type: "next" })}
                disabled={!end && s.stage !== "done"}
            >
                {end ? "↺ Replay" : "Next step ▶"}
            </button>
        </div>
    );
}

function Person({ who, active }: { who: Actor; active: boolean }) {
  const cls = `lx-person ${who === "Bob" ? "lx-bob" : who === "Alice" ? "lx-alice" : "at-eve"}${active ? " is-active" : ""}`;
    return (
        <div className={cls}>
            {who === "Bob" ? <BobAvatar /> : who === "Alice" ? <AliceAvatar /> : <EveAvatar />}
            <span className={who === "Eve" ? "at-eve-name" : undefined}>{who}</span>
        </div>
    );
}


const LEFT = {
    Bob: "20%",
    Alice: "calc(80% - 36px)",
    eveLeft: "calc(50% - 86px)",
    eveRight: "calc(50% + 50px)",
} as const;

/** Where an actor stands for a move. Eve stands to the side the other person is on. */
function spot(actor: Actor, other: Actor): string {
    if (actor === "Eve") return other === "Bob" ? LEFT.eveLeft : LEFT.eveRight;
    return LEFT[actor];
}

const ICON: Record<Packet["kind"], "lock" | "box" | "env" | "seal"> = {
    publicKey: "lock",
    ciphertext: "box",
    message: "env",
    signature: "seal",
};

function MovingPacket({ move, stage }: { move: NonNullable<AttackStep["move"]>; stage: TheatreState["stage"] }) {
  const moved = stage !== "start";
  const left = moved ? spot(move.to, move.from) : spot(move.from, move.to);
  const icon = ICON[move.packet.kind];
    return (
        <div
            className={`lx-prop at-packet${move.tampered ? " is-tampered" : ""}`}
            style={{
                left,
                top: 36,
                transform: `scale(${sizeScale(move.packet.bytes)})`,
                transition: stage === "start" ? "none" : "left 1s ease-in-out, transform .45s ease",
            }}
        >
            {icon === "seal" ? <SealIcon /> : <PropIcon type={icon} color={move.from === "Alice" ? "var(--purple)" : move.from === "Bob" ? "var(--blue)" : "var(--eve)"} />}
            <span className="lx-prop-label mono">{formatBytes(move.packet.bytes)}</span>
            <span className="lx-prop-label mono at-packet-hex">{move.packet.hex.slice(0, 8)}…</span>
            {move.tampered && <span className="at-packet-flag">✗ not the original</span>}
        </div>
    );
}

function SealIcon() {
    return (
        <svg width={36} height={36} viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="#0f766e" />
            <circle cx="12" cy="12" r="6.2" fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="2 1.6" />
            <path d="M8.6 12.4l2.4 2.4 4.4-4.8" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}


function EvidencePanel({ step }: { step: AttackStep }) {
    return (
        <div className="at-evidence">
            <b>Real values from this step</b>
            <dl>
                {step.evidence?.map((e, i) => (
                    <div key={i} className={e.ok === undefined ? undefined : e.ok ? "is-good" : "is-bad"}>
                        <dt>{e.label}</dt>
                        <dd className="mono">{e.value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
