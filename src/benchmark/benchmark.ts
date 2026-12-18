import type { Timing } from "../shared/types";

let sink: unknown;

export function consumed(): unknown {
  return sink;
}

export function median(values: number[]): number {
  if (values.length === 0) throw new Error("median of empty list");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarize(samples: number[]): Timing {
  return { median: median(samples), min: Math.min(...samples), max: Math.max(...samples) };
}

function checkArgs(runs: number, batch: number, warmup: number): void {
  if (!Number.isInteger(runs) || runs < 1) throw new Error("runs must be an integer ≥ 1");
  if (!Number.isInteger(batch) || batch < 1) throw new Error("batch must be an integer ≥ 1");
  if (!Number.isInteger(warmup) || warmup < 0) throw new Error("warmup must be an integer ≥ 0");
}

function timeBatch(op: () => unknown, batch: number): number {
  const start = performance.now();
  for (let i = 0; i < batch; i++) sink = op();
  const end = performance.now();
  return ((end - start) * 1000) / batch;
}

async function timeBatchAsync(op: () => Promise<unknown>, batch: number): Promise<number> {
  const start = performance.now();
  for (let i = 0; i < batch; i++) sink = await op();
  const end = performance.now();
  return ((end - start) * 1000) / batch;
}

export function benchmarkSamples(op: () => unknown, runs = 30, batch = 100, warmup = 5): number[] {
  checkArgs(runs, batch, warmup);
  for (let w = 0; w < warmup; w++) timeBatch(op, batch);
  const samples: number[] = [];
  for (let r = 0; r < runs; r++) samples.push(timeBatch(op, batch));
  return samples;
}

export function yieldToBrowser(): Promise<void> {
  if (typeof MessageChannel === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

export async function benchmarkSamplesYielding(op: () => unknown, runs = 30, batch = 100, warmup = 5): Promise<number[]> {
  checkArgs(runs, batch, warmup);
  for (let w = 0; w < warmup; w++) {
    timeBatch(op, batch);
    await yieldToBrowser();
  }
  const samples: number[] = [];
  for (let r = 0; r < runs; r++) {
    samples.push(timeBatch(op, batch));
    await yieldToBrowser();
  }
  return samples;
}

export function benchmark(op: () => unknown, runs = 30, batch = 100, warmup = 5): Timing {
  return summarize(benchmarkSamples(op, runs, batch, warmup));
}

export async function benchmarkSamplesAsync(
  op: () => Promise<unknown>,
  runs = 30,
  batch = 100,
  warmup = 5,
): Promise<number[]> {
  checkArgs(runs, batch, warmup);
  for (let w = 0; w < warmup; w++) await timeBatchAsync(op, batch);
  const samples: number[] = [];
  for (let r = 0; r < runs; r++) samples.push(await timeBatchAsync(op, batch));
  return samples;
}

export async function benchmarkAsync(
  op: () => Promise<unknown>,
  runs = 30,
  batch = 100,
  warmup = 5,
): Promise<Timing> {
  return summarize(await benchmarkSamplesAsync(op, runs, batch, warmup));
}
