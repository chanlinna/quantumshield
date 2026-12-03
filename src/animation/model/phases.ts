import { EXPECTED_SIZES } from "../../shared/constants";
import type { MethodName, MethodResult } from "../../shared/types";

/* ───────────── The 6 steps ───────────── */

export const STEPS = [
  "Make keys",
  "Share public key",
  "Create secret",
  "Send locked secret",
  "Same secret",
  "Send message",
] as const;

export const STEP_COUNT = STEPS.length;
/** Steps are 1–6 on screen and 0–5 in code. */
export const LAST_STEP = STEP_COUNT - 1;

/* ───────────── Items Bob and Alice make, send and hold ───────────── */

export type ItemKey = "priv" | "pub" | "lock" | "sec" | "mail";

export const ITEMS: Record<ItemKey, { name: string; icon: "key" | "open" | "lock" | "mail"; bg: string; fg: string; packet?: string }> = {
  priv: { name: "private key", icon: "key", bg: "#E6E8EC", fg: "#12161C" },
  pub: { name: "public key", icon: "open", bg: "#EAF0FF", fg: "#1F4FD1", packet: "#2F5BDB" },
  lock: { name: "locked secret", icon: "lock", bg: "#F4EFFF", fg: "#5B21B6", packet: "#7C3AED" },
  sec: { name: "shared secret", icon: "key", bg: "#FFF1B8", fg: "#6B4E00" },
  mail: { name: "message", icon: "mail", bg: "#E7F5EC", fg: "#18794E", packet: "#18794E" },
};

/** Line text: plain words, a bold verb, or an item chip. */
export type Token = string | { verb: string } | { item: ItemKey; extra?: string };
/** Something a person holds. `isNew` makes it pop in: "made" early, "received" after the packet lands. */
export type Held = { item: ItemKey; isNew?: "made" | "received"; extra?: string };
/**
 * How a packet moves. copy = flies across while Eve takes a copy; hit = Eve changes it on the way;
 * mitm = Eve catches it and sends her own; replay = Eve sends her old copy again.
 */
export type PacketFx = "plain" | "copy" | "hit" | "mitm" | "replay";
export type Packet = {
  item: ItemKey;
  dir: "right" | "left";
  bytes: number;
  fx: PacketFx;
  /** Rejected on arrival: fades out instead of landing. */
  drop?: boolean;
  label?: string;
};
/** ok = good for Bob and Alice (green). late = shown after a replayed copy arrives. */
export type Bubble = { text: string; ok: boolean; late?: boolean };

export type Scene = {
  line: Token[];
  /** The line is a quiet "nothing happens" note. */
  quiet: boolean;
  packets: Packet[];
  bob: Held[];
  alice: Held[];
  active: { bob: boolean; alice: boolean };
  /** Eve is drawn only when an attack is chosen. */
  eve: boolean;
  eveNote: string;
  eveBubble?: Bubble;
  bobBubble?: Bubble;
  aliceBubble?: Bubble;
  /** Everything Eve has copied up to and including this step. */
  eveCopied: number;
};

/** The parts of a scene that come from the exchange itself, before any attack. */
export type BaseScene = Omit<Scene, "eve" | "eveNote" | "eveCopied">;

/* ───────────── Reading numbers from a MethodResult (nothing is typed in) ───────────── */

export const isKem = (method: MethodName): boolean => method !== "X25519";

/** What a transmitted item is: a public key, the ML-KEM ciphertext, or part of the sealed message. */
export type WireKind = "publicKey" | "ciphertext" | "message";

/**
 * Recognises the labels runExchange writes (src/crypto/exchange.ts):
 * "Alice public key", "Bob public key", "ML-KEM ciphertext", "AES-GCM IV", "AES-GCM ciphertext + tag".
 */
export function wireKind(label: string): WireKind | null {
  if (/public key$/i.test(label)) return "publicKey";
  if (/^ML-KEM ciphertext$/i.test(label)) return "ciphertext";
  if (/^AES-GCM/i.test(label)) return "message";
  return null;
}

export const bytesSent = (r: MethodResult, kind: WireKind): number =>
  r.transmitted.filter((t) => wireKind(t.label) === kind).reduce((a, t) => a + t.bytes, 0);

const keyFrom = (r: MethodResult, from: "Bob" | "Alice") =>
  r.transmitted.find((t) => wireKind(t.label) === "publicKey" && t.from === from);

/** The message arrived intact: the tag was valid and Alice read exactly what Bob sent. */
export const delivered = (r: MethodResult): boolean => r.correct.tagValid && r.correct.plaintextMatches;

/** 1184 → "1,184 B" */
export const formatBytes = (b: number): string => `${b.toLocaleString("en-US")} B`;

/** Used by the attack theatre: 0.7× for tiny keys up to 1.4× for 1184 B and above. */
export const sizeScale = (bytes: number): number => 0.7 + 0.7 * Math.min(1, bytes / 1184);

/** Packet length grows with its size: 150 px for nothing, 260 px at 1,184 B. */
export const packetWidth = (bytes: number): number => Math.round(150 + Math.sqrt(bytes / 1184) * 110);

/** Long messages are cut so bubbles stay on one line. */
export const shortMessage = (m: string): string => (m.length > 22 ? `${m.slice(0, 21)}…` : m);

/* ───────────── The script: what happens on each lane at each step ───────────── */

export const chip = (item: ItemKey, extra?: string): Token => ({ item, extra });
export const v = (verb: string): Token => ({ verb });

function kemScene(r: MethodResult, step: number): BaseScene {
  const pk = keyFrom(r, "Alice")?.bytes ?? bytesSent(r, "publicKey");
  const ct = bytesSent(r, "ciphertext");
  const mail = bytesSent(r, "message");
  const lines: Token[][] = [
    ["Alice ", v("makes"), " ", chip("priv"), " ", chip("pub")],
    ["Alice ", v("sends"), " ", chip("pub", formatBytes(pk)), " → Bob"],
    ["Bob ", v("makes"), " ", chip("sec"), " and locks it with Alice's public key → ", chip("lock")],
    ["Bob ", v("sends"), " ", chip("lock", formatBytes(ct)), " → Alice"],
    ["Alice ", v("opens"), " ", chip("lock"), " with her ", chip("priv"), " → ", chip("sec")],
    ["Bob ", v("encrypts"), " the message with ", chip("sec"), " and ", v("sends"), " ", chip("mail", formatBytes(mail)), " → Alice"],
  ];
  const packets: Packet[] =
    step === 1 ? [{ item: "pub", dir: "left", bytes: pk, fx: "plain" }] :
    step === 3 ? [{ item: "lock", dir: "right", bytes: ct, fx: "plain" }] :
    step === 5 ? [{ item: "mail", dir: "right", bytes: mail, fx: "plain" }] : [];
  const alice: Held[] = [
    { item: "priv" },
    ...(step === 0 ? [{ item: "pub", isNew: "made" } as Held] : []),
    ...(step >= 4 ? [{ item: "sec", isNew: step === 4 ? "made" : undefined } as Held] : []),
  ];
  const bob: Held[] = [
    ...(step === 1 || step === 2 ? [{ item: "pub", isNew: step === 1 ? "received" : undefined, extra: "from Alice" } as Held] : []),
    ...(step >= 2 ? [{ item: "sec", isNew: step === 2 ? "made" : undefined } as Held] : []),
    ...(step === 2 ? [{ item: "lock", isNew: "made" } as Held] : []),
  ];
  const who = ["a", "a", "b", "b", "a", "b"][step];
  return { line: lines[step], quiet: false, packets, bob, alice, active: { bob: who === "b", alice: who === "a" } };
}

function dhScene(r: MethodResult, step: number): BaseScene {
  const bobPk = keyFrom(r, "Bob")?.bytes ?? 0;
  const alicePk = keyFrom(r, "Alice")?.bytes ?? 0;
  const mail = bytesSent(r, "message");
  const each = bobPk === alicePk ? `${formatBytes(bobPk)} each` : `${formatBytes(bobPk)} / ${formatBytes(alicePk)}`;
  const lines: Token[][] = [
    ["Bob and Alice each ", v("make"), " ", chip("priv"), " ", chip("pub")],
    ["Bob and Alice ", v("swap"), " ", chip("pub", each)],
    ["Each ", v("mixes"), " own ", chip("priv"), " + the other's public key → ", chip("sec")],
    ["Nothing to send: X25519 needs no locked secret"],
    ["Nothing to do: both already have the ", chip("sec")],
    ["Bob ", v("encrypts"), " the message with ", chip("sec"), " and ", v("sends"), " ", chip("mail", formatBytes(mail)), " → Alice"],
  ];
  const packets: Packet[] =
    step === 1 ? [{ item: "pub", dir: "right", bytes: bobPk, fx: "plain" }, { item: "pub", dir: "left", bytes: alicePk, fx: "plain" }] :
    step === 5 ? [{ item: "mail", dir: "right", bytes: mail, fx: "plain" }] : [];
  const side = (other: string): Held[] => [
    { item: "priv" },
    ...(step === 0 ? [{ item: "pub", isNew: "made" } as Held] :
      step <= 2 ? [{ item: "pub", isNew: step === 1 ? "received" : undefined, extra: `from ${other}` } as Held] : []),
    ...(step >= 2 ? [{ item: "sec", isNew: step === 2 ? "made" : undefined } as Held] : []),
  ];
  const busy = step <= 2;
  return {
    line: lines[step],
    quiet: step === 3 || step === 4,
    packets,
    bob: side("Alice"),
    alice: side("Bob"),
    active: { bob: busy || step === 5, alice: busy },
  };
}

/** The exchange without Eve: what Bob and Alice do, and whether the message arrived. */
export function baseScene(r: MethodResult, step: number, message: string): BaseScene {
  const s = Math.min(Math.max(step, 0), LAST_STEP);
  const kem = isKem(r.method);
  const scene = kem ? kemScene(r, s) : dhScene(r, s);
  if (!r.correct.secretsMatch && s >= (kem ? 4 : 2)) {
    scene.alice = scene.alice.map((h) => (h.item === "sec" ? { ...h, extra: "≠ Bob's" } : h));
  }
  if (s === LAST_STEP) {
    scene.aliceBubble = delivered(r)
      ? { text: `Reads “${shortMessage(message)}” ✓`, ok: true }
      : { text: "✗ Rejected: tag check failed", ok: false };
  }
  return scene;
}

/**
 * One lane at one step. `addEve` draws Eve's attack on top of the plain exchange;
 * leave it out for a run with no attack.
 */
export function sceneFor(
  r: MethodResult,
  step: number,
  message: string,
  addEve?: (scene: BaseScene, step: number) => Omit<Scene, "eveCopied">,
): Scene {
  const build = (i: number): Omit<Scene, "eveCopied"> => {
    const base = baseScene(r, i, message);
    return addEve ? addEve(base, i) : { ...base, eve: false, eveNote: "" };
  };
  const s = Math.min(Math.max(step, 0), LAST_STEP);
  let eveCopied = 0;
  for (let i = 0; i <= s; i++) {
    build(i).packets.forEach((p) => {
      if (p.fx !== "plain" && p.fx !== "replay") eveCopied += p.bytes;
    });
  }
  return { ...build(s), eveCopied };
}

/* ───────────── Click-to-reveal: the real bytes from this run ───────────── */

export type RawValue = {
  bytes: number;
  /** One or more hex strings, labelled. Empty when the value never left its owner. */
  parts: { who: string; hex: string }[];
  note: string;
};

const sum = (parts: { hex: string }[]) => parts.reduce((a, p) => a + p.hex.length / 2, 0);

export function rawValue(r: MethodResult, item: ItemKey, message: string): RawValue {
  const kem = isKem(r.method);
  const size = EXPECTED_SIZES[r.method];
  switch (item) {
    case "priv":
      return { bytes: size.sk, parts: [], note: "Never sent. It stays with its owner, so Eve never sees it." };
    case "sec":
      return {
        bytes: size.ss,
        parts: [],
        note: r.correct.secretsMatch
          ? "✓ Same secret on both sides. It never crossed the network."
          : "✗ Different secrets: the message will be rejected.",
      };
    case "pub": {
      const keys = (kem ? [keyFrom(r, "Alice")] : [keyFrom(r, "Bob"), keyFrom(r, "Alice")]).filter((t) => t !== undefined);
      const parts = keys.map((t) => ({ who: kem ? "Alice" : t.from, hex: t.hex }));
      return { bytes: sum(parts), parts, note: "Sent in the open. Anyone on the network can copy it." };
    }
    case "lock": {
      const parts = r.transmitted.filter((t) => wireKind(t.label) === "ciphertext").map((t) => ({ who: "Bob", hex: t.hex }));
      return { bytes: sum(parts), parts, note: "Sent in the open. Only Alice's private key can open it." };
    }
    case "mail": {
      const parts = r.transmitted
        .filter((t) => wireKind(t.label) === "message")
        .map((t) => ({ who: /IV/.test(t.label) ? "Nonce" : "Ciphertext + tag", hex: t.hex }));
      return {
        bytes: sum(parts),
        parts,
        note: delivered(r) ? `Alice decrypts it to “${shortMessage(message)}”` : "Alice's tag check failed, so she reads nothing.",
      };
    }
  }
}

/** "a1b2c3…" → "a1 b2 c3 … 2,368 more bytes … 7f 00" (first 12, last 4). */
export function hexPreview(hex: string): { head: string; skipped: number; tail: string } {
  const pairs = hex.match(/../g) ?? [];
  if (pairs.length <= 16) return { head: pairs.join(" "), skipped: 0, tail: "" };
  return { head: pairs.slice(0, 12).join(" "), skipped: pairs.length - 16, tail: pairs.slice(-4).join(" ") };
}
