import type { CorrectnessProgress, CorrectnessSummary } from "../../crypto/correctness";
import { METHODS } from "../../shared/constants";
import type { MethodName, MethodResult } from "../../shared/types";
import { allCorrect } from "./comparison";
import { TAMPER_ORDER, TARGET_NAMES, type EveResult, type EveSetup } from "./eveAttack";
import type { BenchmarkTimings } from "./runBenchmark";


export const TESTS = ["Correctness", "Performance", "Overhead", "Attack Simulation", "Limitations"] as const;
export const ATTACK_SIM = 3;
export const LIMITATIONS = 4;

/** With Eve off, only the first three tests have something to show. */
export const visibleTests = (setup: EveSetup) => (setup.mode === "off" ? 3 : TESTS.length);

/** The four parts of "Run all tests", in order. */
export const RUN_STEPS = ["Send your message", "Eve's attack", "100 repeated runs (reliability)", "Speed benchmark on this device"] as const;

/** Attack Simulation needs any Eve mode; Limitations needs MITM or Replay. */
export function testUsesEve(test: number, setup: EveSetup): boolean {
  if (test === ATTACK_SIM) return setup.mode !== "off";
  if (test === LIMITATIONS) return setup.mode === "mitm" || setup.mode === "replay";
  return true;
}

export function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export const formatMs = (us: number) => `${(us / 1000).toFixed(2)} ms`;

/* ───── 1. Correctness ───── */

export function correctnessShort(results: MethodResult[]): string {
  return `${results.filter(allCorrect).length} / ${METHODS.length} delivered`;
}

/** A method passes a repeated run when everything matched and the changed message was rejected. */
export const passedRuns = (s: CorrectnessSummary) =>
  Math.min(s.secretsMatched, s.tagsValid, s.plaintextMatched, s.tamperRejected);

export const allRunsPassed = (s: CorrectnessSummary) => passedRuns(s) === s.runs && s.errors === 0;

/** How far the 100-run test is, 0–100, over all three methods. */
export function runsPercent(progress: CorrectnessProgress | null): number {
  if (!progress) return 0;
  const before = METHODS.indexOf(progress.method);
  return Math.round(((before * progress.total + progress.completed) / (METHODS.length * progress.total)) * 100);
}

/** Small line under the Correctness card. */
export function runsShort(summaries: CorrectnessSummary[]): string {
  const passed = summaries.reduce((a, s) => a + (s.errors === 0 ? passedRuns(s) : 0), 0);
  const total = summaries.reduce((a, s) => a + s.runs, 0);
  return `${passed} / ${total} runs ${passed === total ? "✓" : "✗"}`;
}

export function correctnessAnswer(results: MethodResult[], failed: MethodName[], message: string): string {
  const worked = results.filter(allCorrect).map((r) => r.method);
  const problems = [...results.filter((r) => !allCorrect(r)).map((r) => r.method), ...failed];
  const what = message === "" ? "the empty message" : `“${message}”`;
  if (problems.length === 0) return `Yes. All ${worked.length} delivered ${what} exactly.`;
  if (worked.length === 0) return `No. ${listNames(problems)} did not deliver the message.`;
  return `${listNames(worked)} delivered the message; ${listNames(problems)} did not.`;
}

/* ───── 2. Performance: ML-KEM-768 vs X25519, total time for one exchange ───── */

function pair(byMethod: BenchmarkTimings) {
  const kem = byMethod["ML-KEM-768"]?.totalUs;
  const classic = byMethod.X25519?.totalUs;
  return kem && classic ? { kem, classic } : null;
}

export function performanceShort(byMethod: BenchmarkTimings): string | null {
  const p = pair(byMethod);
  return p ? `${(p.kem / p.classic).toFixed(2)}× of X25519` : null;
}

export function performanceAnswer(byMethod: BenchmarkTimings): string | null {
  const p = pair(byMethod);
  if (!p) return null;
  return p.kem < p.classic
    ? `ML-KEM-768 is faster than X25519: ${formatMs(p.kem)} vs ${formatMs(p.classic)}.`
    : `X25519 is faster than ML-KEM-768: ${formatMs(p.classic)} vs ${formatMs(p.kem)}.`;
}

/* ───── 3. Overhead: bytes on the network ───── */

function sizes(results: MethodResult[]) {
  const kem = results.find((r) => r.method === "ML-KEM-768")?.totalBytes;
  const classic = results.find((r) => r.method === "X25519")?.totalBytes;
  return kem && classic ? { kem, classic, ratio: Math.round(kem / classic) } : null;
}

export function overheadShort(results: MethodResult[]): string | null {
  const s = sizes(results);
  return s ? `${s.ratio}× more bytes` : null;
}

export function overheadAnswer(results: MethodResult[]): string | null {
  const s = sizes(results);
  if (!s) return null;
  const fmt = (n: number) => `${n.toLocaleString("en-US")} B`;
  return `ML-KEM-768 sends ${s.ratio}× more bytes: ${fmt(s.kem)} vs ${fmt(s.classic)}.`;
}

/* ───── 4. Attack Simulation: any Eve mode ───── */

/** The Attack Simulation card: reuses the eavesdropping/tampering and MITM/replay short answers. */
export function attackShort(eve: EveResult, setup: EveSetup): string {
  return eve.mode === "listen" || eve.mode === "tamper" ? securityShort(eve, setup) : limitationsShort(eve);
}

/** Eavesdropping: which methods Eve could read, as a classical and as a quantum attacker. */
export function readable(eve: EveResult) {
  const classical = METHODS.filter((m) => eve.outcomes[m][0]?.attackSucceeded);
  const quantum = METHODS.filter((m) => eve.outcomes[m][1]?.attackSucceeded);
  return { classical, quantum };
}

/** Tampering: the methods whose check caught Eve's change of the chosen value. */
export function caught(eve: EveResult, setup: EveSetup): MethodName[] {
  const index = TAMPER_ORDER.indexOf(setup.target);
  return METHODS.filter((m) => eve.outcomes[m][index] && !eve.outcomes[m][index].attackSucceeded);
}

export function securityShort(eve: EveResult, setup: EveSetup): string {
  if (eve.mode === "tamper") return `${caught(eve, setup).length} / ${METHODS.length} caught`;
  const { quantum } = readable(eve);
  return quantum.length === 0 ? `${METHODS.length} / ${METHODS.length} safe` : `${listNames(quantum)} broken`;
}

export function securityAnswer(eve: EveResult, setup: EveSetup): string {
  if (eve.mode === "tamper") {
    const target = TARGET_NAMES[setup.target];
    const missed = METHODS.filter((m) => !caught(eve, setup).includes(m));
    return missed.length === 0
      ? `No. Eve changed the ${target}, and every method caught it.`
      : `Yes, with ${listNames(missed)}: the changed ${target} was accepted.`;
  }
  const { classical, quantum } = readable(eve);
  const safe = METHODS.filter((m) => !quantum.includes(m));
  const today = classical.length === 0 ? "Today, no one can." : `Today, Eve reads ${listNames(classical)}.`;
  const later =
    quantum.length === 0
      ? "Not even with a quantum computer."
      : `With a quantum computer, Eve reads ${listNames(quantum)}${safe.length ? `, but not ${listNames(safe)}` : ""}.`;
  return `${today} ${later}`;
}

/* ───── 5. Limitations: man-in-the-middle or replay ───── */

/** Methods where the attack worked (Eve fooled Bob, or Alice accepted the replayed copy). */
export function attackWorked(eve: EveResult): MethodName[] {
  return METHODS.filter((m) => eve.outcomes[m][0]?.attackSucceeded);
}

export function limitationsShort(eve: EveResult): string {
  const worked = attackWorked(eve).length;
  if (worked === 0) return "Blocked";
  return `${eve.mode === "mitm" ? "Fooled" : "Accepted"} ${worked} / ${METHODS.length}`;
}

export function limitationsAnswer(eve: EveResult): string {
  const worked = attackWorked(eve);
  const blocked = METHODS.filter((m) => !worked.includes(m));
  if (eve.mode === "mitm") {
    if (worked.length === METHODS.length) return "Yes. All three accept Eve's key, so she reads everything.";
    if (blocked.length === METHODS.length) return "No. With an ML-DSA signature on Alice's key, all three reject Eve's key.";
    return `${listNames(worked)} accepted Eve's key; ${listNames(blocked)} rejected it.`;
  }
  if (worked.length === METHODS.length) return "Yes. All three accept the same message twice.";
  if (blocked.length === METHODS.length) return "No. With a sequence number, all three reject the old copy.";
  return `${listNames(worked)} accepted the copy; ${listNames(blocked)} rejected it.`;
}
