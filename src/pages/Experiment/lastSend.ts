import type { MethodResult } from "../../shared/types";
import type { BenchmarkState } from "./BenchmarkSection";
import type { BenchmarkTimings } from "./runBenchmark";

export type LastSend = { bytes: number; results: MethodResult[] };

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function timingsForLastSend(
  benchmark: BenchmarkState,
  lastSentBytes: number | null,
): BenchmarkTimings {
  const sameMessage =
    benchmark.status === "done" && lastSentBytes !== null && benchmark.messageBytes === lastSentBytes;
  return sameMessage ? benchmark.byMethod : {};
}
