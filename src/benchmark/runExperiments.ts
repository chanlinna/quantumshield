import { decrypt, deriveKey, encrypt } from "../crypto/channel/channel";
import { runExchange } from "../crypto/exchange";
import { mlkemDecapsulate, mlkemEncapsulate, mlkemKeygen } from "../crypto/mlkem/mlkem";
import { x25519Keygen, x25519SharedSecret } from "../crypto/x25519/x25519";
import { EXPECTED_SIZES, METHODS } from "../shared/constants";
import type { MethodName, MethodResult, Timing } from "../shared/types";
import { benchmarkAsync, benchmarkSamplesYielding, summarize } from "./benchmark";

/* ───────────── Settings ───────────── */

export const MESSAGE_SIZES = [20, 200, 1000] as const;
export const DEFAULT_MESSAGE_BYTES = 200;

export type BenchSettings = { runs: number; batch: number; warmup: number };
export const DEFAULT_SETTINGS: BenchSettings = { runs: 30, batch: 100, warmup: 5 };

/** Must match HKDF_INFO in crypto/exchange.ts. */
const HKDF_INFO = "QuantumShield";

export const OPERATIONS: Record<MethodName, readonly string[]> = {
  "ML-KEM-512": ["keygen", "encaps", "decaps", "hkdf", "encrypt", "decrypt"],
  "ML-KEM-768": ["keygen", "encaps", "decaps", "hkdf", "encrypt", "decrypt"],
  X25519: ["keygen", "kex", "hkdf", "encrypt", "decrypt"],
};

/** Steps that never touch the message, so their time should not change with message size. */
export const MESSAGE_INDEPENDENT = ["keygen", "encaps", "decaps", "kex", "hkdf"] as const;

export type Progress = { done: number; total: number; label: string };
export type ProgressFn = (p: Progress) => void;

export function makeMessage(bytes: number): string {
  const text = "Transfer approved: 2,500 USD to account 4821. ";
  return text.repeat(Math.ceil(bytes / text.length)).slice(0, bytes);
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/* ───────────── Timing one method ───────────── */

/** HKDF and AES-GCM are Web Crypto (Promises), so they need benchmarkAsync. */
export async function measureMethod(
  method: MethodName,
  message: string,
  settings: BenchSettings = DEFAULT_SETTINGS,
  onStep?: (operation: string) => void,
): Promise<Record<string, Timing>> {
  const { runs, batch, warmup } = settings;
  // Synchronous steps yield between batches so clicks still work while the benchmark runs.
  const sync = async (op: () => unknown) => summarize(await benchmarkSamplesYielding(op, runs, batch, warmup));
  const async = (op: () => Promise<unknown>) => benchmarkAsync(op, runs, batch, warmup);

  let secret: Uint8Array;
  const ops: Record<string, () => Timing | Promise<Timing>> = {};

  if (method === "X25519") {
    const alice = x25519Keygen();
    const bob = x25519Keygen();
    secret = x25519SharedSecret(alice.secretKey, bob.publicKey);
    ops.keygen = () => sync(() => x25519Keygen());
    ops.kex = () => sync(() => x25519SharedSecret(alice.secretKey, bob.publicKey));
  } else {
    const alice = mlkemKeygen(method);
    const sent = mlkemEncapsulate(method, alice.publicKey);
    secret = sent.sharedSecret;
    ops.keygen = () => sync(() => mlkemKeygen(method));
    ops.encaps = () => sync(() => mlkemEncapsulate(method, alice.publicKey));
    ops.decaps = () => sync(() => mlkemDecapsulate(method, sent.cipherText, alice.secretKey));
  }

  const key = await deriveKey(secret, HKDF_INFO);
  const sealed = await encrypt(key, message);
  ops.hkdf = () => async(() => deriveKey(secret, HKDF_INFO));
  ops.encrypt = () => async(() => encrypt(key, message));
  ops.decrypt = () => async(() => decrypt(key, sealed));

  const timings: Record<string, Timing> = {};
  for (const op of OPERATIONS[method]) {
    onStep?.(op);
    await pause();
    timings[op] = await ops[op]();
  }
  return timings;
}

/** One full exchange. X25519 does keygen and kex on both sides; HKDF runs on both sides. */
export function totalUsFor(method: MethodName, t: Record<string, Timing>): number {
  const m = (op: string) => t[op]?.median ?? 0;
  const channel = 2 * m("hkdf") + m("encrypt") + m("decrypt");
  return method === "X25519"
    ? 2 * m("keygen") + 2 * m("kex") + channel
    : m("keygen") + m("encaps") + m("decaps") + channel;
}

/* ───────────── The "Run benchmark" button (Experiment page) ───────────── */

export type ExperimentOptions = {
  messageBytes?: number;
  settings?: BenchSettings;
  onProgress?: ProgressFn;
};

export async function runExperiments(options: ExperimentOptions = {}): Promise<MethodResult[]> {
  const message = makeMessage(options.messageBytes ?? DEFAULT_MESSAGE_BYTES);
  const settings = options.settings ?? DEFAULT_SETTINGS;
  const total = METHODS.reduce((a, m) => a + OPERATIONS[m].length, 0);
  let done = 0;

  const results: MethodResult[] = [];
  for (const method of METHODS) {
    const timings = await measureMethod(method, message, settings, (op) =>
      options.onProgress?.({ done: done++, total, label: `${method} ${op}` }),
    );
    const real = await runExchange(method, message);
    results.push({ ...real, timings, totalUs: totalUsFor(method, timings) });
  }
  options.onProgress?.({ done: total, total, label: "Done" });
  return results;
}

/* ───────────── The dataset (issue #8) ───────────── */

export type DatasetRow = {
  method: MethodName;
  operation: string;
  messageBytes: number;
  median: number;
  min: number;
  max: number;
};

export type SizeRow = {
  method: MethodName;
  messageBytes: number;
  publicKeyBytes: number;
  ciphertextBytes: number;
  sealedMessageBytes: number;
  totalBytes: number;
  matchesStandard: boolean;
};

export type Dataset = {
  settings: BenchSettings;
  timings: DatasetRow[];
  sizes: SizeRow[];
};

/** Bytes sent in one real exchange, checked against FIPS 203 / RFC 7748 (+12 B IV, +16 B tag). */
export function sizeRow(result: MethodResult, messageBytes: number): SizeRow {
  const sum = (match: (label: string) => boolean) =>
    result.transmitted.filter((t) => match(t.label)).reduce((a, t) => a + t.bytes, 0);
  const publicKeyBytes = sum((l) => l.endsWith("public key"));
  const ciphertextBytes = sum((l) => l === "ML-KEM ciphertext");
  const sealedMessageBytes = sum((l) => l.startsWith("AES-GCM"));
  const expected = EXPECTED_SIZES[result.method];
  const keysSent = result.method === "X25519" ? 2 : 1;
  const matchesStandard =
    publicKeyBytes === expected.pk * keysSent &&
    ciphertextBytes === (expected.ct ?? 0) &&
    sealedMessageBytes === 12 + messageBytes + 16;
  return {
    method: result.method,
    messageBytes,
    publicKeyBytes,
    ciphertextBytes,
    sealedMessageBytes,
    totalBytes: result.totalBytes,
    matchesStandard,
  };
}

export async function runDataset(
  options: { sizes?: readonly number[]; settings?: BenchSettings; onProgress?: ProgressFn } = {},
): Promise<Dataset> {
  const sizes = options.sizes ?? MESSAGE_SIZES;
  const settings = options.settings ?? DEFAULT_SETTINGS;
  const perSize = METHODS.reduce((a, m) => a + OPERATIONS[m].length, 0);
  const total = perSize * sizes.length;
  let done = 0;

  const timings: DatasetRow[] = [];
  const sizeRows: SizeRow[] = [];
  for (const messageBytes of sizes) {
    const message = makeMessage(messageBytes);
    for (const method of METHODS) {
      const t = await measureMethod(method, message, settings, (op) =>
        options.onProgress?.({ done: done++, total, label: `${method} ${op} · ${messageBytes} B message` }),
      );
      for (const operation of OPERATIONS[method]) {
        timings.push({ method, operation, messageBytes, ...t[operation] });
      }
      sizeRows.push(sizeRow(await runExchange(method, message), messageBytes));
    }
  }
  options.onProgress?.({ done: total, total, label: "Done" });
  return { settings, timings, sizes: sizeRows };
}

export const KEY_EXCHANGE_STEPS = ["keygen", "encaps", "decaps", "kex"] as const;

export type Spread = { step: string; operation: string; spreadPct: number };

/**
 * Message-independent steps are measured once per size, so their medians should agree.
 * Only key-exchange steps decide "stable"; HKDF is too short (browser overhead) and is only reported.
 */
export function stability(rows: DatasetRow[], limitPct = 10) {
  const groups = new Map<string, { operation: string; medians: number[] }>();
  for (const r of rows) {
    if (!(MESSAGE_INDEPENDENT as readonly string[]).includes(r.operation)) continue;
    const key = `${r.method} ${r.operation}`;
    const g = groups.get(key) ?? { operation: r.operation, medians: [] };
    g.medians.push(r.median);
    groups.set(key, g);
  }
  const spreads: Spread[] = [...groups.entries()]
    .filter(([, g]) => g.medians.length > 1)
    .map(([step, g]) => ({
      step,
      operation: g.operation,
      spreadPct: ((Math.max(...g.medians) - Math.min(...g.medians)) / Math.min(...g.medians)) * 100,
    }));
  const none: Spread = { step: "", operation: "", spreadPct: 0 };
  const worstOf = (list: Spread[]) => list.reduce((a, s) => (s.spreadPct > a.spreadPct ? s : a), none);
  const isKeyExchange = (s: Spread) => (KEY_EXCHANGE_STEPS as readonly string[]).includes(s.operation);

  const worst = worstOf(spreads.filter(isKeyExchange));
  const worstChannel = worstOf(spreads.filter((s) => !isKeyExchange(s)));
  return { spreads, worst, worstChannel, stable: worst.spreadPct <= limitPct };
}

/* ───────────── Machine details and CSV ───────────── */

export type Environment = Record<string, string>;

export function environment(extra: Environment = {}): Environment {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const memory = (nav as Navigator & { deviceMemory?: number } | undefined)?.deviceMemory;
  return {
    date: new Date().toISOString(),
    userAgent: nav?.userAgent ?? "unknown",
    platform: nav?.platform ?? "unknown",
    logicalCores: String(nav?.hardwareConcurrency ?? "unknown"),
    ...(memory ? { deviceMemoryGB: String(memory) } : {}),
    ...extra,
  };
}

const csvCell = (v: string | number | boolean) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvLine = (cells: (string | number | boolean)[]) => cells.map(csvCell).join(",");
const us = (n: number) => n.toFixed(2);

export function toCsv(data: Dataset, env: Environment): string {
  const { runs, batch, warmup } = data.settings;
  const stable = stability(data.timings);
  const lines = [
    "# QuantumShield benchmark dataset (issue #8)",
    ...Object.entries(env).map(([k, v]) => `# ${k}: ${v.replace(/\n/g, " ")}`),
    `# method: ${warmup} warm-up rounds discarded, ${runs} samples, each the average of ${batch} calls; times in microseconds per call`,
    `# stability (key-exchange steps, limit 10%): largest spread of medians across message sizes = ${stable.worst.spreadPct.toFixed(1)}% (${stable.worst.step || "n/a"}) -> ${stable.stable ? "stable" : "NOT stable"}`,
    `# stability (HKDF, for information): largest spread = ${stable.worstChannel.spreadPct.toFixed(1)}% (${stable.worstChannel.step || "n/a"})`,
    "",
    "# Timings",
    csvLine(["method", "operation", "message_bytes", "median_us", "min_us", "max_us", "runs", "batch"]),
    ...data.timings.map((r) =>
      csvLine([r.method, r.operation, r.messageBytes, us(r.median), us(r.min), us(r.max), runs, batch]),
    ),
    "",
    "# Bytes sent over the network (one real exchange per method and message size)",
    csvLine([
      "method",
      "message_bytes",
      "public_key_bytes",
      "ciphertext_bytes",
      "sealed_message_bytes",
      "total_bytes",
      "matches_standard",
    ]),
    ...data.sizes.map((s) =>
      csvLine([
        s.method,
        s.messageBytes,
        s.publicKeyBytes,
        s.ciphertextBytes,
        s.sealedMessageBytes,
        s.totalBytes,
        s.matchesStandard,
      ]),
    ),
  ];
  return lines.join("\n") + "\n";
}
