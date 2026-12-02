import type { MethodName, MethodResult } from "../../shared/types";

/* ───────────── The 6 phases ───────────── */

export const PHASES = [
  {
    label: "Make keys",
    title: "Everyone makes their keys",
    explain:
      "ML-KEM: only Alice, the receiver, makes a key pair (padlock = public key, gold key = private key). X25519: both sides make one.",
  },
  {
    label: "Send public key",
    title: "Public keys travel over the network",
    explain:
      "Watch the padlock sizes. ML-KEM public keys are much bigger than X25519's two 32-byte keys. Eve copies everything.",
  },
  {
    label: "Create secret",
    title: "A shared secret is created",
    explain:
      "ML-KEM: Bob creates a secret (green gem) and locks it in a box with Alice's padlock. X25519: both combine keys and get the same gem.",
  },
  {
    label: "Send locked secret",
    title: "The locked secret travels to Alice",
    explain:
      "Only ML-KEM sends a locked box (ciphertext). Eve copies it, but she has no key to open it. X25519 skips this step.",
  },
  {
    label: "Unlock",
    title: "Alice unlocks the secret",
    explain:
      "Alice opens the box with her private key. Now every pair shares the same gem, and it never crossed the network.",
  },
  {
    label: "Encrypt & deliver",
    title: "Bob encrypts the message and delivers it",
    explain:
      "Identical for all three: the gem becomes an AES key, Bob seals the message in an envelope, Alice checks the seal and reads it.",
  },
] as const;

export const PHASE_COUNT = PHASES.length;
/** Phases are 1–6 on screen and 0–5 in code. */
export const LAST_PHASE = PHASE_COUNT - 1;

/* ───────────── Objects on a lane and how they move ───────────── */

export type PropType = "lock" | "key" | "gem" | "box" | "env";
export type Owner = "bob" | "alice";
/** Named horizontal spots on a lane, from Bob (left) to Alice (right). */
export type Spot =
  | "bobHand"
  | "bobFront"
  | "crossLeft"
  | "center"
  | "eveDrop"
  | "crossRight"
  | "aliceFront"
  | "aliceHand";
export type Row = "high" | "mid" | "low" | "eve";
export type Pos = { spot: Spot; row: Row };

/** One object, animated from `from` to `to`. */
export type Prop = {
  type: PropType;
  owner?: Owner;
  from: Pos;
  to: Pos;
  fromOpacity: number;
  toOpacity: number;
  scale: number;
  delay: number;
  label?: string;
};

const at = (spot: Spot, row: Row = "mid"): Pos => ({ spot, row });

/** Stays where it is. */
const still = (type: PropType, spot: Spot, owner?: Owner, row: Row = "mid"): Prop => ({
  type, owner, from: at(spot, row), to: at(spot, row), fromOpacity: 1, toOpacity: 1, scale: 1, delay: 0,
});
/** Fades in. */
const appear = (type: PropType, spot: Spot, delay: number, owner?: Owner): Prop => ({
  ...still(type, spot, owner), fromOpacity: 0, delay,
});
/** Fades out. */
const vanish = (type: PropType, spot: Spot, delay: number, owner?: Owner, row: Row = "mid"): Prop => ({
  ...still(type, spot, owner, row), toOpacity: 0, delay,
});
/** Bigger payloads are drawn bigger: 0.7× for tiny keys up to 1.4× for 1184 B and above. */
export const sizeScale = (bytes: number): number => 0.7 + 0.7 * Math.min(1, bytes / 1184);
/** Slides across the wire, labelled with its size. */
const travel = (type: PropType, from: Pos, to: Pos, bytes: number, owner?: Owner): Prop => ({
  type, owner, from, to, fromOpacity: 1, toOpacity: 1, scale: sizeScale(bytes), delay: 0,
  label: formatBytes(bytes),
});
/** A small copy dropping from the middle of the wire down to Eve. */
const eveCopy = (type: PropType, owner?: Owner, delay = 0.55): Prop => ({
  type, owner, from: at("center"), to: at("eveDrop", "eve"), fromOpacity: 0, toOpacity: 0.8, scale: 0.5, delay,
});

/* ───────────── Reading numbers from a MethodResult (nothing is typed in) ───────────── */

export const isKem = (method: MethodName): boolean => method !== "X25519";

export const medianUs = (r: MethodResult, op: string): number => r.timings[op]?.median ?? 0;

/**
 * True when every listed operation has a measured time. A real Send has no timings until the
 * benchmark has run (runExperiments), so the animation must not show 0 ms as if it were real.
 */
export const isTimed = (r: MethodResult, ...ops: string[]): boolean => ops.every((op) => r.timings[op] !== undefined);

/** Time for one step, done `times` times (X25519 does keygen and key agreement on both sides). */
const opTime = (r: MethodResult, op: string, times = 1) => ({ us: medianUs(r, op) * times, timed: isTimed(r, op) });

/** What a transmitted item is, for the animation: a padlock, a locked box, or part of the envelope. */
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

/** Phase 6 time: both sides derive the AES key (HKDF ×2), Bob encrypts, Alice decrypts. */
export const messageUs = (r: MethodResult): number =>
  medianUs(r, "hkdf") * 2 + medianUs(r, "encrypt") + medianUs(r, "decrypt");

export const messageTimed = (r: MethodResult): boolean => isTimed(r, "hkdf", "encrypt", "decrypt");

/** Every step this method uses has a measured time, so running totals can be shown. */
export const fullyTimed = (r: MethodResult): boolean =>
  isKem(r.method) ? isTimed(r, "keygen", "encaps", "decaps", "hkdf", "encrypt", "decrypt") : isTimed(r, "keygen", "kex", "hkdf", "encrypt", "decrypt");

/** The message arrived intact: the tag was valid and Alice read exactly what Bob sent. */
export const delivered = (r: MethodResult): boolean => r.correct.tagValid && r.correct.plaintextMatches;

/** 500 → "0.500 ms" */
export const formatMs = (us: number): string => `${(us / 1000).toFixed(3)} ms`;
/** 1184 → "1,184 B" */
export const formatBytes = (b: number): string => `${b.toLocaleString("en-US")} B`;

/* ───────────── The script: what happens on each lane in each phase ───────────── */

export type LaneKind = "op" | "net" | "skip";
export type Lane = {
  key: string;
  name: string;
  caption: string;
  /** op = a computation (timed), net = something crosses the wire (bytes), skip = not needed. */
  kind: LaneKind;
  us: number;
  /** For "op" lanes: false until the benchmark has measured this step. */
  timed: boolean;
  bytes: number;
  skipText?: string;
  props: Prop[];
};

/** ML-KEM: Alice makes keys, Bob locks a secret in a box, Alice unlocks it. */
function kemLane(r: MethodResult, phase: number): Lane {
  const base = { key: r.method, name: r.method, us: 0, timed: true, bytes: 0 };
  const pk = bytesSent(r, "publicKey");
  const ct = bytesSent(r, "ciphertext");
  switch (phase) {
    case 0:
      return { ...base, kind: "op", ...opTime(r, "keygen"),
        caption: "Alice makes a public/private key pair (KeyGen)",
        props: [appear("lock", "aliceHand", 0.1, "alice"), appear("key", "aliceFront", 0.5)] };
    case 1:
      return { ...base, kind: "net", bytes: pk,
        caption: "Alice sends her public key to Bob",
        props: [still("key", "aliceFront"), travel("lock", at("aliceHand"), at("bobFront"), pk, "alice"), eveCopy("lock", "alice")] };
    case 2:
      return { ...base, kind: "op", ...opTime(r, "encaps"),
        caption: "Bob creates a secret and locks it with Alice's padlock (Encapsulation)",
        props: [still("key", "aliceFront"), appear("gem", "bobHand", 0.1), vanish("lock", "bobFront", 0.7, "alice"), appear("box", "bobFront", 0.9)] };
    case 3:
      return { ...base, kind: "net", bytes: ct,
        caption: "Bob sends the locked box to Alice",
        props: [still("key", "aliceFront"), still("gem", "bobHand"), travel("box", at("bobFront"), at("aliceHand"), ct), eveCopy("box")] };
    default:
      return { ...base, kind: "op", ...opTime(r, "decaps"),
        caption: "Alice opens the box with her private key (Decapsulation)",
        props: [still("key", "aliceFront"), still("gem", "bobHand"), vanish("box", "aliceHand", 0.4), appear("gem", "aliceHand", 0.8)] };
  }
}

/** X25519: both make keys, swap padlocks, each computes the same gem. Phases 4–5 are not needed. */
function dhLane(r: MethodResult, phase: number): Lane {
  const base = { key: r.method, name: r.method, us: 0, timed: true, bytes: 0 };
  const keysBoth = [still("key", "bobHand"), still("key", "aliceHand")];
  switch (phase) {
    case 0:
      return { ...base, kind: "op", ...opTime(r, "keygen", 2),
        caption: "Bob and Alice each make a key pair",
        props: [appear("lock", "bobFront", 0.1, "bob"), appear("key", "bobHand", 0.5), appear("lock", "aliceFront", 0.1, "alice"), appear("key", "aliceHand", 0.5)] };
    case 1: {
      const pks = bytesSent(r, "publicKey");
      return { ...base, kind: "net", bytes: pks,
        caption: "They swap their public keys",
        props: [...keysBoth,
          travel("lock", at("bobFront"), at("crossRight", "high"), pks / 2, "bob"),
          travel("lock", at("aliceFront"), at("crossLeft", "low"), pks / 2, "alice"),
          eveCopy("lock", "bob")] };
    }
    case 2:
      return { ...base, kind: "op", ...opTime(r, "kex", 2),
        caption: "Each combines their private key with the other's padlock (Key agreement)",
        props: [...keysBoth, vanish("lock", "crossLeft", 0.4, "alice", "low"), vanish("lock", "crossRight", 0.4, "bob", "high"),
          appear("gem", "bobFront", 0.8), appear("gem", "aliceFront", 0.8)] };
    default:
      return { ...base, kind: "skip",
        caption: phase === 3 ? "No locked box to send" : "Nothing to unlock",
        skipText: phase === 3
          ? "X25519 has no ciphertext: both sides already computed the gem themselves."
          : "Bob and Alice already share the same gem.",
        props: [...keysBoth, still("gem", "bobFront"), still("gem", "aliceFront")] };
  }
}

/** The lane for one method in phases 1–5 (index 0–4). */
export function methodLane(r: MethodResult, phase: number): Lane {
  return isKem(r.method) ? kemLane(r, phase) : dhLane(r, phase);
}

/** Phase 6 (index 5): one shared lane, because this step is identical for every method. */
export function messageLane(results: MethodResult[]): Lane {
  const bytes = results.length ? bytesSent(results[0], "message") : 0;
  return {
    key: "all",
    name: `All ${results.length} methods`,
    caption: "Derive AES key (HKDF) → encrypt (AES-256-GCM) → send → check tag → decrypt",
    kind: "net",
    us: 0,
    timed: true,
    bytes,
    props: [still("gem", "bobHand"), still("gem", "aliceHand"), travel("env", at("bobFront"), at("aliceFront"), bytes), eveCopy("env")],
  };
}

export function lanesFor(results: MethodResult[], phase: number): Lane[] {
  return phase >= LAST_PHASE ? [messageLane(results)] : results.map((r) => methodLane(r, phase));
}

/* ───────────── Totals under the lanes ───────────── */

/** Rank of each measured lane in this phase (0 = fastest). Only when 2+ lanes have real times. */
export function speedRanks(lanes: Lane[]): Map<string, number> {
  const ops = lanes.filter((l) => l.kind === "op" && l.timed).sort((a, b) => a.us - b.us);
  return new Map(ops.length > 1 ? ops.map((l, i) => [l.key, i]) : []);
}

export type Total = {
  method: string;
  /** null when a finished step has no measured time yet. */
  us: number | null;
  bytes: number;
};

/** Running totals per method ("so far" boxes), counting every phase that has finished. */
export function soFar(results: MethodResult[], phase: number, phaseDone: boolean): Total[] {
  const finished = (i: number) => i < phase || (i === phase && phaseDone);
  return results.map((r) => {
    let us = 0;
    let bytes = 0;
    for (let i = 0; i < LAST_PHASE; i++) {
      if (!finished(i)) continue;
      const lane = methodLane(r, i);
      us += lane.us;
      bytes += lane.bytes;
    }
    if (finished(LAST_PHASE)) {
      us += messageUs(r);
      bytes += bytesSent(r, "message");
    }
    return { method: r.method, us: fullyTimed(r) ? us : null, bytes };
  });
}
