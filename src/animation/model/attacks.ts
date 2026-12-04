import { runMitm, runReplay, runTamper } from "../../attacker";
import type { AttackOutcome, Evidence } from "../../attacker/types";
import type { MethodName, MethodResult } from "../../shared/types";
import {
  LAST_STEP,
  chip,
  formatBytes,
  isKem,
  shortMessage,
  v,
  type BaseScene,
  type ItemKey,
  type Packet,
  type Scene,
} from "./phases";

export type TamperTarget = "ciphertext" | "tag" | "iv" | "key-exchange";

export type Attack =
  | { kind: "eavesdropping" }
  | { kind: "tampering"; target: TamperTarget }
  | { kind: "mitm"; defended: boolean }
  | { kind: "replay"; defended: boolean };

/** runTamper returns its four cases in this order. */
const TAMPER_ORDER: TamperTarget[] = ["ciphertext", "tag", "iv", "key-exchange"];

/** Eavesdropping needs no run: Eve only copies. */
export async function runAttack(method: MethodName, attack: Attack, message: string): Promise<AttackOutcome | undefined> {
  switch (attack.kind) {
    case "eavesdropping":
      return undefined;
    case "tampering":
      return (await runTamper(method, message))[TAMPER_ORDER.indexOf(attack.target)];
    case "mitm":
      return runMitm(method, attack.defended, message);
    case "replay":
      return (await runReplay(method, message))[attack.defended ? 1 : 0];
  }
}

export const ATTACK_CHOICES: { group: string; options: { label: string; attack?: Attack }[] }[] = [
  { group: "", options: [{ label: "No attack" }, { label: "Eavesdropping", attack: { kind: "eavesdropping" } }] },
  {
    group: "Tampering",
    options: (["ciphertext", "tag", "iv", "key-exchange"] as const).map((target) => ({
      label: `Tampering · ${{ ciphertext: "ciphertext", tag: "authentication tag", iv: "nonce", "key-exchange": "key exchange value" }[target]}`,
      attack: { kind: "tampering", target },
    })),
  },
  {
    group: "Man-in-the-middle",
    options: [false, true].map((defended) => ({
      label: `Man-in-the-middle · ${defended ? "ML-DSA signature on" : "no defence"}`,
      attack: { kind: "mitm", defended },
    })),
  },
  {
    group: "Replay",
    options: [false, true].map((defended) => ({
      label: `Replay · ${defended ? "sequence number on" : "no defence"}`,
      attack: { kind: "replay", defended },
    })),
  },
];

export const attackKey = (a?: Attack) => JSON.stringify(a ?? null);

export function attackLabel(a?: Attack): string {
  if (!a) return "No attack";
  switch (a.kind) {
    case "eavesdropping":
      return "Eavesdropping";
    case "tampering":
      return `Tampering · ${a.target === "key-exchange" ? "key exchange value" : targetName(a.target, true)}`;
    case "mitm":
      return `Man-in-the-middle · ${a.defended ? "ML-DSA signature on" : "no defence"}`;
    case "replay":
      return `Replay · ${a.defended ? "sequence number on" : "no defence"}`;
  }
}

function targetName(t: TamperTarget, kem: boolean): string {
  return { ciphertext: "ciphertext", tag: "authentication tag", iv: "nonce", "key-exchange": kem ? "locked secret" : "public key" }[t];
}

export function attackEvidence(outcome: AttackOutcome): Evidence[] {
  const last = outcome.steps[outcome.steps.length - 1];
  return outcome.steps.filter((s) => s.actor === "Eve" || s === last).flatMap((s) => s.evidence ?? []);
}

const withFx = (packets: Packet[], fx: Packet["fx"]) => packets.map((p) => ({ ...p, fx }));

/** Adds Eve to one step. The ending comes from `outcome`, the real attack run. */
export function addEve(
  r: MethodResult,
  attack: Attack,
  outcome: AttackOutcome | undefined,
  message: string,
): (base: BaseScene, step: number) => Omit<Scene, "eveCopied" | "eveHolds"> {
  const kem = isKem(r.method);
  const msg = shortMessage(message);
  const succeeded = outcome?.attackSucceeded ?? false;

  return (base, step) => {
    const s: Omit<Scene, "eveCopied" | "eveHolds"> = { ...base, packets: withFx(base.packets, "copy"), eve: true, eveNote: "" };
    const sending = s.packets.length > 0;
    const last = step === LAST_STEP;

    switch (attack.kind) {
      case "eavesdropping": {
        if (sending) s.eveNote = "Eve copies it";
        if (last) {
          s.eveNote = kem
            ? "Eve copies it, but even a quantum computer can't open it"
            : "Eve copies it; a future quantum computer could break the key and read it";
          s.eveBubble = kem ? { text: "Can't open it 🔒", ok: true } : { text: "Keeps it for a quantum computer", ok: false };
        }
        return s;
      }

      case "tampering": {
        const kx = attack.target === "key-exchange";
        const hitStep = kx ? (kem ? 3 : 1) : LAST_STEP;
        const gotSecret = kem ? 4 : 2;
        if (step === hitStep) {
          s.packets = s.packets.map((p, i) => (i === 0 ? { ...p, fx: "hit" } : p));
          s.eveNote = `Eve flips one bit of the ${targetName(attack.target, kem)}`;
          s.eveBubble = { text: "Flipped 1 bit", ok: false };
        }
        if (kx && step >= gotSecret) {
          s.alice = s.alice.map((h) => (h.item === "sec" ? { ...h, extra: "≠ Bob's" } : h));
          if (step === gotSecret) s.aliceBubble = { text: "Gets a different secret", ok: false };
        }
        if (last) {
          s.aliceBubble = succeeded
            ? { text: "Accepts the changed message ✗", ok: false }
            : { text: `✗ Rejected: ${kx ? "secrets don't match" : attack.target === "tag" ? "tag doesn't match" : "tag check fails"}`, ok: true };
        }
        return s;
      }

      case "mitm": {
        if (attack.defended && !succeeded) return caughtSwap(s, step, kem, outcome);
        s.eveOwn = mitmOwn(step, kem, last && succeeded);
        if (sending) {
          s.packets = withFx(s.packets, "mitm");
          s.eveNote = last ? "Eve opens the message with her secret, reads it, passes it on" : "Eve catches it and sends her own instead";
          s.eveBubble = { text: last ? `Reads “${msg}”` : "Swapped it", ok: false };
        }
        if (last && succeeded) s.aliceBubble = { text: `Reads “${msg}”, unaware`, ok: false };
        return s;
      }

      case "replay": {
        if (!last) return s;
        const sent = outcome?.steps[0]?.move?.packet;
        const first: Packet = attack.defended && sent
          ? { ...s.packets[0], bytes: sent.bytes, label: "message #0" }
          : s.packets[0];
        s.packets = [first, { ...first, fx: "replay", drop: !succeeded }];
        s.eveOwn = [{ item: "mail", extra: "resent" }];
        if (attack.defended && sent) {
          s.line = ["Bob ", v("encrypts"), " the message with ", chip("sec"), " and ", v("sends"), " ", chip("mail", `#0 · ${formatBytes(sent.bytes)}`), " → Alice"];
        }
        s.eveNote = attack.defended ? "Eve resends her copy, but Alice has already seen #0" : "Eve keeps a copy and sends it again later";
        s.aliceBubble = succeeded
          ? { text: `Reads “${msg}” twice ✗`, ok: false, late: true }
          : { text: `Reads “${msg}” once ✓ · copy rejected`, ok: true, late: true };
        return s;
      }
    }
  };
}

function mitmOwn(step: number, kem: boolean, read: boolean) {
  const own: { item: ItemKey; extra: string }[] = [
    { item: "priv", extra: "hers" },
    { item: "pub", extra: step < 1 ? "hers" : kem ? "hers + Alice's" : "hers + both" },
  ];
  if (step >= (kem ? 3 : 2)) own.push({ item: "sec", extra: "one per side" });
  if (read) own.push({ item: "mail", extra: "read" });
  return own;
}

function caughtSwap(
  s: Omit<Scene, "eveCopied" | "eveHolds">,
  step: number,
  kem: boolean,
  outcome?: AttackOutcome,
): Omit<Scene, "eveCopied" | "eveHolds"> {
  const sig = outcome?.steps.find((x) => x.move?.packet.kind === "signature")?.move?.packet.bytes ?? 0;
  const bobHolds = kem ? [] : [{ item: "priv" as ItemKey }];
  const own = [
    { item: "priv" as ItemKey, extra: "hers" },
    { item: "pub" as ItemKey, extra: step >= 1 ? "rejected" : "hers" },
  ];
  const after = { ...s, bob: bobHolds, alice: [{ item: "priv" as ItemKey }], eveOwn: own };
  if (step === 1) {
    // Only Alice's key (the packet going left) carries a signature.
    const packets = s.packets.map((p) =>
      p.dir === "left" ? { ...p, bytes: p.bytes + sig, label: "public key + signature", fx: "mitm" as const, drop: true } : p,
    );
    const alicePk = s.packets.find((p) => p.dir === "left")?.bytes ?? 0;
    return {
      ...after,
      packets,
      line: kem
        ? ["Alice ", v("signs"), " and ", v("sends"), " ", chip("pub", `${formatBytes(alicePk)} + signature ${formatBytes(sig)}`), " → Bob"]
        : ["Bob and Alice ", v("swap"), " ", chip("pub", `${formatBytes(alicePk)} each`), "; Alice's carries a signature (+", formatBytes(sig), ")"],
      eveNote: "Eve swaps in her own key, but she can't sign it as Alice",
      eveBubble: { text: "Swap caught", ok: true },
      bobBubble: { text: "✗ Not signed by Alice: rejected", ok: true },
    };
  }
  if (step < 1) return { ...s, eveOwn: own };
  return {
    ...after,
    line: ["Stopped: the fake key was rejected, so no secret is shared"],
    quiet: true,
    packets: [],
    active: { bob: false, alice: false },
    aliceBubble: undefined,
  };
}

