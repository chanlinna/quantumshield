import { useEffect, useReducer, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { MethodName, MethodResult } from "../shared/types";
import type { AttackOutcome } from "../attacker/types";
import { useAsync } from "../attacker/useAsync";
import { AliceAvatar, BobAvatar, EveAvatar } from "../components/avatars/Avatars";
import {
  ITEMS,
  LAST_STEP,
  STEPS,
  formatBytes,
  hexPreview,
  isKem,
  packetWidth,
  rawValue,
  sceneFor,
  type Held,
  type ItemKey,
  type Packet,
  type Token,
} from "./model/phases";
import { ATTACK_CHOICES, addEve, attackEvidence, attackKey, runAttack, type Attack } from "./model/attacks";
import { STEP_MS, initialLive, liveReducer } from "./model/liveReducer";
import "./VisualExchange.css";

export type { Attack, TamperTarget } from "./model/attacks";

type Props = {
  /** The last run's results (runExchange), one per method. */
  results: MethodResult[];
  message: string;
  /** Eve's attack from the input screen; the menu in the header starts on it. Leave it out for no attack. */
  attack?: Attack;
  /**
   * The attack's real outcome per method, when the page has already run it. Without it, the
   * visual runs the attack itself.
   */
  outcomes?: Outcomes;
};

type Show = (method: MethodName, item: ItemKey) => void;
export type Outcomes = Partial<Record<MethodName, AttackOutcome>>;

/**
 * The 6-step exchange: one post-quantum lane and one X25519 lane. It starts on step 1, paused,
 * each time it mounts. Logic lives in model/.
 */
export default function VisualiseExchange({ results, message, attack: ranAttack, outcomes: ranOutcomes }: Props) {
  const [s, dispatch] = useReducer(liveReducer, initialLive);
  // The attack being shown. The page's outcomes only belong to the attack that was run.
  const [attack, setAttack] = useState<Attack | undefined>(ranAttack);
  const outcomes = attackKey(attack) === attackKey(ranAttack) ? ranOutcomes : undefined;
  const kems = results.filter((r) => isKem(r.method));
  const classic = results.find((r) => !isKem(r.method));
  const [pqName, setPqName] = useState<MethodName | undefined>(
    (kems.find((r) => r.method === "ML-KEM-768") ?? kems[0])?.method,
  );
  const [raw, setRaw] = useState<{ method: MethodName; item: ItemKey } | null>(null);

  useEffect(() => {
    if (!s.playing) return;
    const t = setTimeout(() => dispatch({ type: "tick" }), STEP_MS);
    return () => clearTimeout(t);
  }, [s.playing, s.step]);

  // Runs Eve's attack for real (src/attacker) only if the page didn't pass its outcomes.
  const needsRun = !outcomes && attack !== undefined && attack.kind !== "eavesdropping";
  const runs = useAsync<Outcomes>(
    async () => {
      if (!needsRun) return {};
      const pairs = await Promise.all(results.map(async (r) => [r.method, await runAttack(r.method, attack, message)] as const));
      return Object.fromEntries(pairs);
    },
    [needsRun ? 1 : 0, JSON.stringify(attack), message, results.map((r) => r.method).join()],
  );
  const outcomeFor = (m: MethodName) => (outcomes ?? runs.data ?? {})[m];
  const waiting = needsRun && runs.data === null;

  const shown = [kems.find((r) => r.method === pqName) ?? kems[0], classic].filter((r) => r !== undefined);
  const show: Show = (method, item) => {
    dispatch({ type: "pause" });
    setRaw({ method, item });
  };
  const rawResult = raw && results.find((r) => r.method === raw.method);

  return (
    <section className="vx" aria-labelledby="vx-title">
      <div className="vx-head">
        <h2 id="vx-title">Visualise exchange</h2>
        {kems.length > 1 && (
          <span className="vx-pick" role="group" aria-label="Post-quantum method">
            {kems.map((r) => (
              <button key={r.method} type="button" aria-pressed={r.method === pqName} onClick={() => setPqName(r.method)}>
                {r.method}
              </button>
            ))}
          </span>
        )}
        <label className={`vx-attack${attack ? " is-on" : ""}`}>
          Eve
          <select
            value={attackKey(attack)}
            onChange={(e) => {
              setAttack(JSON.parse(e.target.value) ?? undefined);
              setRaw(null);
              dispatch({ type: "go", step: 0 });
            }}
          >
            {ATTACK_CHOICES.map(({ group, options }) => {
              const items = options.map((o) => (
                <option key={o.label} value={attackKey(o.attack)}>
                  {o.label}
                  {attackKey(o.attack) === attackKey(ranAttack) ? " (your run)" : ""}
                </option>
              ));
              return group ? (
                <optgroup key={group} label={group}>
                  {items}
                </optgroup>
              ) : (
                items
              );
            })}
          </select>
        </label>
      </div>

      <ol className="vx-steps" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i === s.step ? "is-current" : i < s.step ? "is-done" : undefined}
            aria-current={i === s.step ? "step" : undefined}
          >
            <i />
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {runs.error && <p className="vx-error">Eve's attack could not run: {runs.error}</p>}
      {waiting && !runs.error && <p className="vx-waiting">Running Eve's attack…</p>}
      {!waiting &&
        shown.map((r) => (
          <Lane
            key={`${r.method}-${s.step}`}
            result={r}
            step={s.step}
            message={message}
            attack={attack}
            outcome={outcomeFor(r.method)}
            onShow={show}
          />
        ))}

      {raw && rawResult && (
        <RawPanel
          key={`${raw.method}-${raw.item}`}
          result={rawResult}
          item={raw.item}
          message={message}
          attack={attack}
          outcome={outcomeFor(raw.method)}
          onClose={() => setRaw(null)}
        />
      )}

      <div className="vx-controls">
        <button type="button" className="btn" onClick={() => dispatch({ type: "back" })} disabled={s.step === 0}>
          Back
        </button>
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "togglePlay" })} disabled={waiting}>
          {s.playing ? "Pause" : s.step === LAST_STEP ? "Replay" : "Play"}
        </button>
        <button type="button" className="btn" onClick={() => dispatch({ type: "next" })} disabled={s.step === LAST_STEP}>
          Next
        </button>
        <span className="vx-legend">
          {(["priv", "pub", "lock", "sec", "mail"] as const).map((k) => (
            <ItemChip key={k} item={k} />
          ))}
          <span>packet length = bytes · click any item to see its bytes</span>
        </span>
      </div>
    </section>
  );
}

/* ───────────── One method's lane ───────────── */

type LaneProps = {
  result: MethodResult;
  step: number;
  message: string;
  attack?: Attack;
  outcome?: AttackOutcome;
  onShow: Show;
};

function Lane({ result: r, step, message, attack, outcome, onShow }: LaneProps) {
  const sc = sceneFor(r, step, message, attack && addEve(r, attack, outcome, message));
  const show = (item: ItemKey) => onShow(r.method, item);
  const flying = sc.packets.filter((p) => p.fx !== "replay");
  const y = (i: number) => (flying.length > 1 ? (i ? 92 : 48) : 70);
  const caught = sc.packets.some((p) => p.fx === "mitm");
  const delay = (d: number): CSSProperties => ({ "--d": `${d}s` }) as CSSProperties;
  return (
    <div className="vx-lane">
      <h3>
        {r.method}
        <small>{isKem(r.method) ? "post-quantum" : "classical"}</small>
      </h3>
      <p className={`vx-line${sc.quiet ? " is-quiet" : ""}`}>
        {sc.line.map((t, i) => (
          <TokenView key={i} token={t} onShow={show} />
        ))}
      </p>
      {sc.eve && <p className="vx-eve-note">{sc.eveNote || " "}</p>}

      <div className={`vx-scene${sc.eve ? "" : " is-short"}`}>
        <span className="vx-wire" />
        {sc.packets.length === 0 && <span className="vx-idle">no packet</span>}
        <Person who="bob" active={sc.active.bob} />
        <Person who="alice" active={sc.active.alice} />
        <Holds side="bob" items={sc.bob} onShow={show} />
        <Holds side="alice" items={sc.alice} onShow={show} />

        {sc.eve && (
          <div className="vx-person vx-eve">
            <span className="vx-dot">
              <EveAvatar size={56} />
            </span>
            Eve
            {sc.eveCopied > 0 && (
              <span className={`vx-copied${flying.length ? " vx-fadein" : ""}`} style={delay(1.2)}>
                copied {formatBytes(sc.eveCopied)}
              </span>
            )}
          </div>
        )}

        {sc.packets.map((p, i) => (
          <PacketView key={i} packet={p} y={p.fx === "replay" ? y(0) : y(i)} onShow={show} />
        ))}

        {sc.eveBubble && (
          <span className={`vx-bubble vx-bubble-eve ${sc.eveBubble.ok ? "is-ok" : "is-bad"} vx-fadein`} style={delay(1.3)}>
            {sc.eveBubble.text}
          </span>
        )}
        {sc.bobBubble && (
          <span className={`vx-bubble vx-bubble-bob ${sc.bobBubble.ok ? "is-ok" : "is-bad"} vx-fadein`} style={delay(2.7)}>
            {sc.bobBubble.text}
          </span>
        )}
        {sc.aliceBubble && (
          <span
            className={`vx-bubble vx-bubble-alice ${sc.aliceBubble.ok ? "is-ok" : "is-bad"} vx-fadein`}
            style={delay(sc.aliceBubble.late ? 3.3 : caught ? 2.7 : 1.5)}
          >
            {sc.aliceBubble.text}
          </span>
        )}
      </div>
    </div>
  );
}

function Person({ who, active }: { who: "bob" | "alice"; active: boolean }) {
  return (
    <div className={`vx-person vx-${who}${active ? " is-active" : ""}`}>
      <span className="vx-dot">{who === "bob" ? <BobAvatar size={66} /> : <AliceAvatar size={66} />}</span>
      {who === "bob" ? "Bob" : "Alice"}
    </div>
  );
}

function Holds({ side, items, onShow }: { side: "bob" | "alice"; items: Held[]; onShow: (item: ItemKey) => void }) {
  return (
    <div className={`vx-holds vx-holds-${side}`}>
      <span className="vx-holds-label">holds</span>
      {items.length === 0 && <span className="vx-nothing">nothing yet</span>}
      {items.map((h) => (
        <ItemChip
          key={h.item}
          item={h.item}
          extra={h.extra}
          isNew={h.isNew !== undefined}
          delay={h.isNew === "received" ? 1.4 : 0.2}
          onShow={onShow}
        />
      ))}
    </div>
  );
}

function TokenView({ token, onShow }: { token: Token; onShow: (item: ItemKey) => void }) {
  if (typeof token === "string") return <>{token}</>;
  if ("verb" in token) return <b>{token.verb}</b>;
  return <ItemChip item={token.item} extra={token.extra} onShow={onShow} />;
}

/* ───────────── Items and packets ───────────── */

const ICON_PATHS: Record<(typeof ITEMS)[ItemKey]["icon"], string[]> = {
  open: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 7.6-1.8"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"],
  mail: ["M3 5h18v14H3z", "m3 7 9 6 9-6"],
  key: ["M12 15a4 4 0 1 1-8 0 4 4 0 0 1 8 0z", "m10.8 12.2 8.2-8.2M16 7l3 3"],
};

function ItemIcon({ item }: { item: ItemKey }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[ITEMS[item].icon].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Opens the raw-bytes panel on click, Enter or Space. */
const clickable = (open?: () => void) =>
  open
    ? {
        role: "button",
        tabIndex: 0,
        title: "Show the bytes",
        onClick: open,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        },
      }
    : {};

type ChipProps = { item: ItemKey; extra?: string; isNew?: boolean; delay?: number; onShow?: (item: ItemKey) => void };

function ItemChip({ item, extra, isNew, delay = 0, onShow }: ChipProps) {
  const it = ITEMS[item];
  return (
    <span
      className={`vx-item${isNew ? " is-new" : ""}${onShow ? " is-clickable" : ""}`}
      style={{ background: it.bg, color: it.fg, "--d": `${delay}s` } as CSSProperties}
      {...clickable(onShow && (() => onShow(item)))}
    >
      <ItemIcon item={item} />
      {it.name}
      {extra ? ` · ${extra}` : ""}
    </span>
  );
}

/** Which CSS animation each kind of packet gets (see VisualExchange.css). */
const FX_CLASS: Record<Packet["fx"], string> = {
  plain: "is-flying",
  copy: "is-flying",
  hit: "is-flying is-hit",
  mitm: "is-into-eve",
  replay: "is-replayed",
};

function PacketView({ packet: p, y, onShow }: { packet: Packet; y: number; onShow: (item: ItemKey) => void }) {
  const w = packetWidth(p.bytes);
  const left = `calc(5% + 46px + ${w / 2}px)`;
  const right = `calc(95% - 46px - ${w / 2}px)`;
  const [a, b] = p.dir === "right" ? [left, right] : [right, left];
  const colour = p.fx === "replay" ? "var(--eve)" : ITEMS[p.item].packet;
  const style = {
    "--a": a,
    "--b": b,
    "--y": `${y}px`,
    "--c": colour,
    left: p.fx === "replay" ? "50%" : a,
    top: y,
    width: w,
    background: colour,
  } as CSSProperties;
  const body = (
    <>
      <ItemIcon item={p.item} />
      {p.label ?? ITEMS[p.item].name} · {formatBytes(p.bytes)}
    </>
  );
  const drop = p.drop ? " is-dropped" : "";
  return (
    <>
      <span className={`vx-packet ${FX_CLASS[p.fx]}${p.fx === "replay" ? drop : ""}`} style={style} {...clickable(() => onShow(p.item))}>
        {body}
      </span>
      {p.fx === "copy" && (
        <span className="vx-packet is-ghost" style={{ ...style, background: "var(--eve)" }} aria-hidden="true">
          {body}
        </span>
      )}
      {p.fx === "mitm" && (
        <span className={`vx-packet is-from-eve${drop}`} style={{ ...style, background: "var(--eve)" }} aria-hidden="true">
          {body}
        </span>
      )}
    </>
  );
}

/* ───────────── Raw bytes, shown on click ───────────── */

/** Items whose panel also shows what Eve's attack run did to them. */
function attackedItems(attack: Attack | undefined, kem: boolean): ItemKey[] {
  switch (attack?.kind) {
    case "tampering":
      return attack.target === "key-exchange" ? [kem ? "lock" : "pub", "sec", "mail"] : ["mail"];
    case "mitm":
      return ["pub", "sec", "mail"];
    case "replay":
      return ["mail"];
    default:
      return [];
  }
}

type RawProps = {
  result: MethodResult;
  item: ItemKey;
  message: string;
  attack?: Attack;
  outcome?: AttackOutcome;
  onClose: () => void;
};

function RawPanel({ result, item, message, attack, outcome, onClose }: RawProps) {
  const v = rawValue(result, item, message);
  const [copied, setCopied] = useState(false);
  const full = v.parts.map((p) => p.hex).join("");
  const evidence = outcome && attackedItems(attack, isKem(result.method)).includes(item) ? attackEvidence(outcome) : [];
  return (
    <div className="vx-raw" role="dialog" aria-label={`${ITEMS[item].name} bytes`}>
      <div className="vx-raw-head">
        <ItemChip item={item} />
        <span>{result.method}</span>
        <span className="vx-muted">· {formatBytes(v.bytes)}</span>
        <button type="button" className="vx-raw-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      {v.parts.map((p) => {
        const h = hexPreview(p.hex);
        return (
          <div key={p.who} className="vx-raw-part">
            {v.parts.length > 1 && <b>{p.who}</b>}
            <div className="vx-hex">
              {h.head}
              {h.skipped > 0 && (
                <>
                  {" "}
                  <span className="vx-muted">… {h.skipped.toLocaleString("en-US")} more bytes …</span> {h.tail}
                </>
              )}
            </div>
          </div>
        );
      })}
      {/* The note describes the Send without Eve; the attack run below replaces it. */}
      {evidence.length === 0 && <p className="vx-raw-note">{v.note}</p>}
      {evidence.length > 0 && (
        <div className="vx-evidence">
          <b>Eve's attack (a real run with its own keys)</b>
          {evidence.map((e, i) => (
            <div key={i} className="vx-evidence-row">
              <span>{e.label}</span>
              <span className={`vx-hexish${e.ok === true ? " is-ok" : e.ok === false ? " is-bad" : ""}`}>{e.value}</span>
            </div>
          ))}
        </div>
      )}
      {full && (
        <div className="vx-raw-row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              void navigator.clipboard?.writeText(full);
              setCopied(true);
            }}
          >
            {copied ? "Copied ✓" : "Copy full value"}
          </button>
          <span className="vx-muted">Real bytes from your last run</span>
        </div>
      )}
    </div>
  );
}
