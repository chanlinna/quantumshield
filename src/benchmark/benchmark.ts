import type { Timing } from "../shared/types";

/**
 * Time `op` in microseconds: `warmup` discarded runs, then `runs` samples,
 * each sample averaging `batch` calls.
 */
export function benchmark(op: () => unknown, runs = 30, batch = 100, warmup = 5): Timing {
  void op;
  void runs;
  void batch;
  void warmup;
  throw new Error("TODO");
}
