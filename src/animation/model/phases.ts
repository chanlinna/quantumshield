import { EXPECTED_SIZES } from "../../shared/constants";
import type { MethodName, MethodResult } from "../../shared/types";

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

export type ItemKey = "priv" | "pub" | "lock" | "sec" | "mail";

export const ITEMS: Record<ItemKey, { name: string; icon: "key" | "open" | "lock" | "mail"; bg: string; fg: string; packet?: string }> = {
  priv: { name: "private key", icon: "key", bg: "#E6E8EC", fg: "#12161C" },
  pub: { name: "public key", icon: "open", bg: "#EAF0FF", fg: "#1F4FD1", packet: "#2F5BDB" },
  lock: { name: "locked secret", icon: "lock", bg: "#F4EFFF", fg: "#5B21B6", packet: "#7C3AED" },
  sec: { name: "shared secret", icon: "key", bg: "#FFF1B8", fg: "#6B4E00" },
  mail: { name: "message", icon: "mail", bg: "#E7F5EC", fg: "#18794E", packet: "#18794E" },
};

export type Token = string | { verb: string } | { item: ItemKey; extra?: string };
export type Held = { item: ItemKey; isNew?: "made" | "received"; extra?: string };
/** copy: Eve copies it · hit: Eve changes it · mitm: Eve swaps it · replay: Eve resends it. */
export type PacketFx = "plain" | "copy" | "hit" | "mitm" | "replay";
export type Packet = {
  item: ItemKey;
  dir: "right" | "left";
  bytes: number;
  fx: PacketFx;
  drop?: boolean;
  label?: string;
};
export type Bubble = { text: string; ok: boolean; late?: boolean };

export type Scene = {
  line: Token[];
  quiet: boolean;
  packets: Packet[];
  bob: Held[];
  alice: Held[];
  active: { bob: boolean; alice: boolean };
  eve: boolean;
  eveNote: string;
  eveBubble?: Bubble;
  bobBubble?: Bubble;
  aliceBubble?: Bubble;
  eveCopied: number;
  eveHolds: Held[];
  eveOwn?: Held[];
};

export type BaseScene = Omit<Scene, "eve" | "eveNote" | "eveCopied" | "eveHolds">;

export const isKem = (method: MethodName): boolean => method !== "X25519";

export type WireKind = "publicKey" | "ciphertext" | "message";

/** Matches the labels written by runExchange in src/crypto/exchange.ts. */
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

export const delivered = (r: MethodResult): boolean => r.correct.tagValid && r.correct.plaintextMatches;

export const formatBytes = (b: number): string => `${b.toLocaleString("en-US")} B`;

/** Used by the attack theatre. */
export const sizeScale = (bytes: number): number => 0.7 + 0.7 * Math.min(1, bytes / 1184);

export const packetWidth = (bytes: number): number => Math.round(150 + Math.sqrt(bytes / 1184) * 110);

export const shortMessage = (m: string): string => (m.length > 22 ? `${m.slice(0, 21)}…` : m);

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

export function sceneFor(
  r: MethodResult,
  step: number,
  message: string,
  addEve?: (scene: BaseScene, step: number) => Omit<Scene, "eveCopied" | "eveHolds">,
): Scene {
  const build = (i: number): Omit<Scene, "eveCopied" | "eveHolds"> => {
    const base = baseScene(r, i, message);
    return addEve ? addEve(base, i) : { ...base, eve: false, eveNote: "" };
  };
  const s = Math.min(Math.max(step, 0), LAST_STEP);
  let eveCopied = 0;
  const holds = new Map<ItemKey, Held>();
  for (let i = 0; i <= s; i++) {
    build(i).packets.forEach((p) => {
      if (p.fx === "plain" || p.fx === "replay") return;
      eveCopied += p.bytes;
      const extra = p.fx === "hit" ? "changed" : p.fx === "mitm" ? "caught" : "copy";
      const had = holds.get(p.item);
      if (!had || extra !== "copy") holds.set(p.item, { item: p.item, extra, isNew: i === s ? "received" : undefined });
    });
  }
  const now = build(s);
  const before = s > 0 ? (build(s - 1).eveOwn ?? []) : [];
  for (const h of now.eveOwn ?? []) {
    const fresh = !before.some((b) => b.item === h.item && b.extra === h.extra);
    holds.set(h.item, { ...h, isNew: fresh ? "made" : undefined });
  }
  const order: ItemKey[] = ["priv", "pub", "lock", "sec", "mail"];
  const eveHolds = [...holds.values()].sort((x, y) => order.indexOf(x.item) - order.indexOf(y.item));
  return { ...now, eveCopied, eveHolds: now.eve ? eveHolds : [] };
}

export type RawValue = {
  bytes: number;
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

/** First 12 and last 4 bytes. */
export function hexPreview(hex: string): { head: string; skipped: number; tail: string } {
  const pairs = hex.match(/../g) ?? [];
  if (pairs.length <= 16) return { head: pairs.join(" "), skipped: 0, tail: "" };
  return { head: pairs.slice(0, 12).join(" "), skipped: pairs.length - 16, tail: pairs.slice(-4).join(" ") };
}
