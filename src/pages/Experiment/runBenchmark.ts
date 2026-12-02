import { DEFAULT_MESSAGE_BYTES, runExperiments, type ProgressFn } from "../../benchmark/runExperiments";
import { METHODS } from "../../shared/constants";
import type { MethodName, MethodResult, Timing } from "../../shared/types";

export type MethodTimings = {
  timings: Record<string, Timing>;
  totalUs: number | null; 
};

export type BenchmarkTimings = Partial<Record<MethodName, MethodTimings>>;

export type BenchmarkOutcome =
  | { status: "waiting" } 
  | { status: "done"; byMethod: BenchmarkTimings; problems: string[]; messageBytes: number }
  | { status: "error"; message: string };

function isPlaceholder(error: unknown): boolean {
  return error instanceof Error && error.message === "TODO";
}

function isTiming(value: unknown): value is Timing {
  if (!value || typeof value !== "object") return false;
  const { median, min, max } = value as Record<string, unknown>;
  return [median, min, max].every(
    (n) => typeof n === "number" && Number.isFinite(n) && n >= 0,
  );
}

export function extractTimings(output: unknown): {
  byMethod: BenchmarkTimings;
  problems: string[];
} {
  const byMethod: BenchmarkTimings = {};
  const problems: string[] = [];

  if (!Array.isArray(output)) {
    return { byMethod, problems: ["The benchmark did not return a list of results."] };
  }

  for (const method of METHODS) {
    const item = output.find(
      (entry) => entry && typeof entry === "object" && (entry as { method?: unknown }).method === method,
    ) as Partial<MethodResult> | undefined;

    if (!item) {
      problems.push(`${method}: no benchmark result.`);
      continue;
    }
    if (!item.timings || typeof item.timings !== "object") {
      problems.push(`${method}: no timings in the benchmark result.`);
      continue;
    }

    const timings: Record<string, Timing> = {};
    const badKeys: string[] = [];
    for (const [operation, timing] of Object.entries(item.timings)) {
      if (isTiming(timing)) timings[operation] = timing;
      else badKeys.push(operation);
    }

    if (badKeys.length > 0) {
      problems.push(`${method}: ignored malformed timings for ${badKeys.join(", ")}.`);
    }
    if (Object.keys(timings).length === 0) {
      problems.push(`${method}: no operations were measured.`);
      continue;
    }

    const total = item.totalUs;
    byMethod[method] = {
      timings,
      totalUs: typeof total === "number" && Number.isFinite(total) && total > 0 ? total : null,
    };
  }

  return { byMethod, problems };
}

export async function runBenchmark(
  options: { messageBytes?: number; onProgress?: ProgressFn } = {},
): Promise<BenchmarkOutcome> {
  const messageBytes = options.messageBytes ?? DEFAULT_MESSAGE_BYTES;
  let output: unknown;
  try {
    output = await runExperiments({ messageBytes, onProgress: options.onProgress });
  } catch (error) {
    if (isPlaceholder(error)) return { status: "waiting" };
    return { status: "error", message: error instanceof Error ? error.message : String(error) };
  }

  const { byMethod, problems } = extractTimings(output);
  if (Object.keys(byMethod).length === 0) {
    return { status: "error", message: problems.join(" ") || "The benchmark returned no timings." };
  }
  return { status: "done", byMethod, problems, messageBytes };
}

export function withTimings(result: MethodResult, byMethod: BenchmarkTimings): MethodResult {
  const measured = byMethod[result.method];
  if (!measured) return result;
  return { ...result, timings: measured.timings, totalUs: measured.totalUs ?? 0 };
}
