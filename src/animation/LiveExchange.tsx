import { useEffect, useReducer, type Dispatch } from "react";
import type { MethodResult } from "../shared/types";
import { AliceAvatar, BobAvatar, EveAvatar } from "../components/avatars/Avatars";
import PropIcon from "./PropIcon";
import {
  LAST_PHASE,
  PHASES,
  PHASE_COUNT,
  formatBytes,
  formatMs,
  delivered,
  lanesFor,
  messageTimed,
  messageUs,
  soFar,
  speedRanks,
  type Lane,
  type Total,
  type Pos,
  type Prop,
  type Row,
  type Spot,
} from "./model/phases";
import {
  AUTO_GAP_MS,
  PHASE_MS,
  atEnd,
  initialLive,
  liveReducer,
  type AnimStage,
  type LiveAction,
  type LiveState,
} from "./model/liveReducer";
import "./LiveExchange.css";

type Props = {
  results: MethodResult[];
  message: string;
  /** true after "Show results" on phase 6 or Skip; false again on Replay. */
  onFinishedChange?: (finished: boolean) => void;
};

/** The live 6-phase exchange. Logic lives in model/; this file only draws and runs the timers. */
export default function LiveExchange({ results, message, onFinishedChange }: Props) {
  const [s, dispatch] = useReducer(liveReducer, initialLive);

  // One set of timers per run. Depending on `stage` here would cancel the settle timer
  // as soon as the stage changed to "moving", leaving the phase stuck on "Working…".
  useEffect(() => {
    if (s.finished) return;
    const move = setTimeout(() => dispatch({ type: "move" }), 40);
    const settle = setTimeout(() => dispatch({ type: "settle" }), PHASE_MS);
    return () => {
      clearTimeout(move);
      clearTimeout(settle);
    };
  }, [s.run, s.finished]);

  // Auto-play: after a phase settles, wait a moment and go on (stops on phase 6).
  useEffect(() => {
    if (!s.auto || s.stage !== "done" || s.finished) return;
    const t = setTimeout(() => dispatch({ type: "autoTick" }), atEnd(s) ? 0 : AUTO_GAP_MS);
    return () => clearTimeout(t);
  }, [s]);

  useEffect(() => {
    onFinishedChange?.(s.finished);
  }, [s.finished, onFinishedChange]);

  if (s.finished) {
    return (
      <section className="lx lx-finished" aria-label="Live exchange">
        <p>Live exchange finished.</p>
        <button type="button" className="lx-btn" onClick={() => dispatch({ type: "go", phase: 0 })}>
          ↺ Replay live exchange
        </button>
      </section>
    );
  }

  const done = s.stage === "done";
  const lanes = lanesFor(results, s.phase);
  const ranks = speedRanks(lanes);
  const info = PHASES[s.phase];
  const allTimed = results.every(messageTimed);
  const deliveredNote = allTimed
    ? results.map((r) => `${r.method} ${formatMs(messageUs(r))}`).join(" · ")
    : "time not measured yet";
  const allDelivered = results.every(delivered);

  return (
    <section className="lx" aria-label="Live exchange">
      <PhaseDots phase={s.phase} phaseDone={done} />

      <div className="lx-head">
        <div>
          <div className="lx-phase-no">
            Phase {s.phase + 1} of {PHASE_COUNT}
          </div>
          <h2 className="lx-title">{info.title}</h2>
        </div>
        <Controls state={s} dispatch={dispatch} />
      </div>

      <div className="lx-explain" aria-live="polite">
        <b>What to notice:</b> {info.explain}
      </div>

      <div className="lx-lanes">
        {lanes.map((lane) => (
          <LaneView
            key={lane.key}
            lane={lane}
            stage={s.stage}
            rank={ranks.get(lane.key)}
            isMessage={s.phase === LAST_PHASE}
            message={message}
            deliveredNote={deliveredNote}
            allDelivered={allDelivered}
          />
        ))}
      </div>

      <SoFar totals={soFar(results, s.phase, done)} />

      <div className="lx-foot">
        <span>
          {allTimed
            ? "Your last Send, slowed down to watch. Sizes are real; times are medians from the benchmark."
            : "Your last Send, slowed down to watch. Sizes are real; times appear after you run the benchmark."}
        </span>
        <button type="button" className="lx-link" onClick={() => dispatch({ type: "skip" })}>
          Skip to results →
        </button>
      </div>
    </section>
  );
}

/* ───────────── Progress bar ───────────── */

function PhaseDots({ phase, phaseDone }: { phase: number; phaseDone: boolean }) {
  return (
    <ol className="lx-dots" aria-label="Phases">
      {PHASES.map((p, i) => {
        const done = i < phase || (i === phase && phaseDone);
        const cls = done ? "lx-dot is-done" : i === phase ? "lx-dot is-current" : "lx-dot";
        return (
          <li key={p.label} className={cls} aria-current={i === phase ? "step" : undefined}>
            <span className="lx-dot-bar" />
            <span className="lx-dot-label">{p.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────── Back · Auto-play · Next ───────────── */

function Controls({ state: s, dispatch }: { state: LiveState; dispatch: Dispatch<LiveAction> }) {
  const end = atEnd(s);
  return (
    <div className="lx-controls">
      <button type="button" className="lx-btn" onClick={() => dispatch({ type: "back" })} disabled={s.phase === 0}>
        ◀ Back
      </button>
      <button
        type="button"
        className={`lx-btn lx-auto${s.auto ? " is-on" : ""}`}
        aria-pressed={s.auto}
        onClick={() => dispatch({ type: !s.auto && end ? "replayAuto" : "toggleAuto" })}
      >
        {s.auto ? "❚❚ Pause" : end ? "↺ Replay auto-play" : "▶ Auto-play"}
      </button>
      <button
        type="button"
        className="lx-btn lx-primary"
        onClick={() => dispatch({ type: "next" })}
        disabled={s.stage !== "done"}
      >
        {s.phase < LAST_PHASE ? "Next phase ▶" : "Show results ▶"}
      </button>
    </div>
  );
}

/* ───────────── One method's lane: Bob — wire — Alice, Eve underneath ───────────── */

const RANK = ["1st", "2nd", "3rd"];

type LaneViewProps = {
  lane: Lane;
  stage: AnimStage;
  /** 0 = fastest in this phase; undefined when not ranked. */
  rank?: number;
  /** Phase 6: the shared "encrypt & deliver" lane. */
  isMessage: boolean;
  message: string;
  deliveredNote: string;
  /** Every method's tag was valid and Alice read exactly what Bob sent. */
  allDelivered: boolean;
};

function LaneView({ lane, stage, rank, isMessage, message, deliveredNote, allDelivered }: LaneViewProps) {
  const done = stage === "done";
  const sent = lane.kind === "net" && done;
  return (
    <div className={`lx-lane is-${lane.kind}${isMessage ? " is-message" : ""}`}>
      <div className="lx-lane-head">
        <div className="lx-lane-name">
          <b>{lane.name}</b>
          <span>{lane.caption}</span>
        </div>
        <span className={`lx-status ${statusClass(lane, done, rank, isMessage, allDelivered)}`}>
          {statusText(lane, done, rank, isMessage, deliveredNote, allDelivered)}
        </span>
      </div>

      <div className="lx-stage" role="img" aria-label={lane.caption}>
        <div className="lx-wire" />
        <div className="lx-person lx-bob">
          <BobAvatar />
          <span>Bob</span>
        </div>
        <div className="lx-person lx-alice">
          <AliceAvatar />
          <span>Alice</span>
        </div>
        <div className="lx-eve">
          <EveAvatar />
          <span className={`lx-eve-chip${sent ? " is-hit" : ""}`}>
            Eve: {sent ? `+${formatBytes(lane.bytes)} copied${isMessage ? ", still sealed" : ""}` : "listening…"}
          </span>
        </div>

        {lane.props.map((p, i) => (
          <MovingProp key={`${lane.key}-${i}-${p.type}`} prop={p} stage={stage} />
        ))}

        {isMessage && done && (
          <div className={`lx-bubble${allDelivered ? "" : " is-failed"}`}>
            {allDelivered ? `“${message}” ✓` : "✗ Tag rejected: nothing was decrypted"}
          </div>
        )}
        {lane.kind === "skip" && (
          <div className="lx-skip">
            <b>Not needed.</b> {lane.skipText}
          </div>
        )}
      </div>
    </div>
  );
}

function statusText(
  lane: Lane,
  done: boolean,
  rank: number | undefined,
  isMessage: boolean,
  deliveredNote: string,
  allDelivered: boolean,
) {
  if (lane.kind === "skip") return "Skipped";
  if (!done) return lane.kind === "net" ? "Sending…" : "Working…";
  if (isMessage) return allDelivered ? `✓ Delivered · ${deliveredNote}` : "✗ Not delivered";
  if (lane.kind === "net") return `✓ Sent ${formatBytes(lane.bytes)}`;
  if (!lane.timed) return "✓ Done · time not measured yet";
  return `✓ ${formatMs(lane.us)}${rank === undefined ? "" : ` · ${RANK[rank]} fastest`}`;
}

function statusClass(lane: Lane, done: boolean, rank: number | undefined, isMessage: boolean, allDelivered: boolean) {
  if (lane.kind === "skip") return "is-skip";
  if (!done) return "is-working";
  if (isMessage) return allDelivered ? "is-best" : "is-failed";
  return rank === 0 ? "is-best" : "is-done";
}

/* ───────────── One moving object ───────────── */

/** Where each named spot and row sits on the 150 px-tall lane. */
const SPOT_LEFT: Record<Spot, string> = {
  bobHand: "13%",
  bobFront: "20%",
  crossLeft: "30%",
  center: "calc(50% - 18px)",
  eveDrop: "calc(50% + 30px)",
  crossRight: "calc(70% - 36px)",
  aliceFront: "calc(80% - 36px)",
  aliceHand: "calc(87% - 36px)",
};
const ROW_TOP: Record<Row, number> = { high: 18, mid: 36, low: 58, eve: 100 };
const OWNER_COLOR = { bob: "var(--blue)", alice: "var(--purple)" } as const;

/** Drawn at `from`, then CSS transitions slide/fade it to `to`. */
function MovingProp({ prop, stage }: { prop: Prop; stage: AnimStage }) {
  const moved = stage !== "start";
  const pos: Pos = moved ? prop.to : prop.from;
  const d = prop.delay;
  return (
    <div
      className="lx-prop"
      style={{
        left: SPOT_LEFT[pos.spot],
        top: ROW_TOP[pos.row],
        opacity: moved ? prop.toOpacity : prop.fromOpacity,
        transform: `scale(${prop.scale})`,
        transition:
          stage === "start"
            ? "none"
            : `left 1s ease-in-out ${d}s, top .7s ease ${d}s, opacity .45s ease ${d}s, transform .45s ease ${d}s`,
      }}
    >
      <PropIcon type={prop.type} color={prop.owner ? OWNER_COLOR[prop.owner] : undefined} />
      {prop.label && <span className="lx-prop-label mono">{prop.label}</span>}
    </div>
  );
}

/* ───────────── Running totals ───────────── */

function SoFar({ totals }: { totals: Total[] }) {
  return (
    <div className="lx-sofar">
      {totals.map((t) => (
        <div key={t.method} className="lx-sofar-col">
          <b>{t.method} so far</b>
          <span className="mono">
            {t.us === null ? "time not measured" : formatMs(t.us)} · {formatBytes(t.bytes)} sent
          </span>
          <span className="mono lx-eve-text">Eve copied {formatBytes(t.bytes)}</span>
        </div>
      ))}
    </div>
  );
}
