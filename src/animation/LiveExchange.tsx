import { useEffect, useReducer, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { MethodName, MethodResult } from "../shared/types";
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
import { STEP_MS, initialLive, liveReducer } from "./model/liveReducer";
import "./VisualExchange.css";

type Props = {
  results: MethodResult[];
  message: string;
  /** true after "Show results" on step 6 or Skip; false again on Replay. */
  onFinishedChange?: (finished: boolean) => void;
};

type Show = (method: MethodName, item: ItemKey) => void;

/** The 6-step exchange: one post-quantum lane and one X25519 lane. Logic lives in model/. */
export default function LiveExchange({ results, message, onFinishedChange }: Props) {
  const [s, dispatch] = useReducer(liveReducer, initialLive);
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

  useEffect(() => {
    onFinishedChange?.(s.finished);
  }, [s.finished, onFinishedChange]);

  if (s.finished) {
    return (
      <section className="vx vx-finished" aria-label="Visualise exchange">
        <p>Exchange finished.</p>
        <button type="button" className="btn" onClick={() => dispatch({ type: "go", step: 0 })}>
          ↺ Watch again
        </button>
      </section>
    );
  }

  const shown = [kems.find((r) => r.method === pqName) ?? kems[0], classic].filter((r) => r !== undefined);
  const show: Show = (method, item) => {
    dispatch({ type: "pause" });
    setRaw({ method, item });
  };
  const rawResult = raw && results.find((r) => r.method === raw.method);

  return (
    <section className="vx" aria-label="Visualise exchange">
      <div className="vx-head">
        <h2>Visualise exchange</h2>
        {kems.length > 1 && (
          <span className="vx-pick" role="group" aria-label="Post-quantum method">
            {kems.map((r) => (
              <button key={r.method} type="button" aria-pressed={r.method === pqName} onClick={() => setPqName(r.method)}>
                {r.method}
              </button>
            ))}
          </span>
        )}
        <span className="vx-eve-tag">Eve is listening</span>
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

      {shown.map((r) => (
        <Lane key={`${r.method}-${s.step}`} result={r} step={s.step} message={message} onShow={show} />
      ))}

      {raw && rawResult && (
        <RawPanel key={`${raw.method}-${raw.item}`} result={rawResult} item={raw.item} message={message} onClose={() => setRaw(null)} />
      )}

      <div className="vx-controls">
        <button type="button" className="btn" onClick={() => dispatch({ type: "back" })} disabled={s.step === 0}>
          Back
        </button>
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "togglePlay" })}>
          {s.playing ? "Pause" : s.step === LAST_STEP ? "Replay" : "Play"}
        </button>
        <button type="button" className="btn" onClick={() => dispatch({ type: "next" })}>
          {s.step < LAST_STEP ? "Next" : "Show results"}
        </button>
        <button type="button" className="vx-link" onClick={() => dispatch({ type: "skip" })}>
          Skip to results →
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

function Lane({ result: r, step, message, onShow }: { result: MethodResult; step: number; message: string; onShow: Show }) {
  const sc = sceneFor(r, step, message);
  const show = (item: ItemKey) => onShow(r.method, item);
  const y = (i: number) => (sc.packets.length > 1 ? (i ? 92 : 48) : 70);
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
      <p className="vx-eve-note">{sc.eveNote || " "}</p>

      <div className="vx-scene">
        <span className="vx-wire" />
        {sc.packets.length === 0 && <span className="vx-idle">no packet</span>}
        <Person who="bob" active={sc.active.bob} />
        <Person who="alice" active={sc.active.alice} />
        <Holds side="bob" items={sc.bob} onShow={show} />
        <Holds side="alice" items={sc.alice} onShow={show} />

        <div className="vx-person vx-eve">
          <span className="vx-dot">
            <EveAvatar size={56} />
          </span>
          Eve
          {sc.eveCopied > 0 && (
            <span className={`vx-copied${sc.packets.length ? " vx-fadein" : ""}`} style={{ "--d": "1.2s" } as CSSProperties}>
              copied {formatBytes(sc.eveCopied)}
            </span>
          )}
        </div>

        {sc.packets.map((p, i) => (
          <PacketView key={i} packet={p} y={y(i)} onShow={show} />
        ))}

        {sc.eveBubble && (
          <span className={`vx-bubble vx-bubble-eve ${sc.eveBubble.ok ? "is-ok" : "is-bad"} vx-fadein`} style={{ "--d": "1.3s" } as CSSProperties}>
            {sc.eveBubble.text}
          </span>
        )}
        {sc.aliceBubble && (
          <span className={`vx-bubble vx-bubble-alice ${sc.aliceBubble.ok ? "is-ok" : "is-bad"} vx-fadein`} style={{ "--d": "1.5s" } as CSSProperties}>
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

function PacketView({ packet: p, y, onShow }: { packet: Packet; y: number; onShow: (item: ItemKey) => void }) {
  const w = packetWidth(p.bytes);
  const left = `calc(5% + 46px + ${w / 2}px)`;
  const right = `calc(95% - 46px - ${w / 2}px)`;
  const [a, b] = p.dir === "right" ? [left, right] : [right, left];
  const style = {
    "--a": a,
    "--b": b,
    "--y": `${y}px`,
    left: a,
    top: y,
    width: w,
    background: ITEMS[p.item].packet,
  } as CSSProperties;
  const body = (
    <>
      <ItemIcon item={p.item} />
      {ITEMS[p.item].name} · {formatBytes(p.bytes)}
    </>
  );
  return (
    <>
      <span className="vx-packet is-flying" style={style} {...clickable(() => onShow(p.item))}>
        {body}
      </span>
      <span className="vx-packet is-ghost" style={{ ...style, background: "var(--eve)" }} aria-hidden="true">
        {body}
      </span>
    </>
  );
}

/* ───────────── Raw bytes, shown on click ───────────── */

function RawPanel({ result, item, message, onClose }: { result: MethodResult; item: ItemKey; message: string; onClose: () => void }) {
  const v = rawValue(result, item, message);
  const [copied, setCopied] = useState(false);
  const full = v.parts.map((p) => p.hex).join("");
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
      <p className="vx-raw-note">{v.note}</p>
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
          <span className="vx-muted">Real bytes from your last Send</span>
        </div>
      )}
    </div>
  );
}
