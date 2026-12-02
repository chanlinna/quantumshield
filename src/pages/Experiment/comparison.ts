import type { MethodName, MethodResult } from "../../shared/types";
import type { BenchmarkTimings } from "./runBenchmark";

export function formatUs(us: number): string {
  return `${us.toLocaleString("en-US", { maximumFractionDigits: us < 10 ? 2 : 1 })} µs`;
}

export function formatBytes(bytes: number): string {
  return `${bytes.toLocaleString("en-US")} B`;
}

export function allCorrect(result: MethodResult): boolean {
  const { secretsMatch, tagValid, plaintextMatches } = result.correct;
  return secretsMatch && tagValid && plaintextMatches;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function oneLineAnswer(
  results: MethodResult[],
  failed: MethodName[],
  byMethod: BenchmarkTimings,
): string | null {
  if (results.length === 0 && failed.length === 0) return null;

  const worked = results.filter(allCorrect).map((r) => r.method);
  const problems = [...results.filter((r) => !allCorrect(r)).map((r) => r.method), ...failed];

  const parts: string[] = [];
  if (problems.length === 0) {
    parts.push(`All ${worked.length} methods worked: Alice decrypted Bob's message correctly.`);
  } else if (worked.length === 0) {
    parts.push(`None of the methods worked (${listNames(problems)}).`);
  } else {
    parts.push(`${listNames(worked)} worked; ${listNames(problems)} did not.`);
  }

  if (results.length >= 2) {
    const bySize = [...results].sort((a, b) => a.totalBytes - b.totalBytes);
    const least = bySize[0];
    const most = bySize[bySize.length - 1];
    if (least.totalBytes !== most.totalBytes) {
      parts.push(
        `${least.method} sends the least data (${formatBytes(least.totalBytes)}) and ${most.method} the most (${formatBytes(most.totalBytes)}).`,
      );
    }
  }

  const timed = results
    .map((r) => ({ method: r.method, totalUs: byMethod[r.method]?.totalUs ?? null }))
    .filter((t): t is { method: MethodName; totalUs: number } => t.totalUs !== null);

  if (timed.length >= 2) {
    const fastest = timed.reduce((best, t) => (t.totalUs < best.totalUs ? t : best));
    parts.push(`${fastest.method} had the lowest total time in the benchmark (${formatUs(fastest.totalUs)}).`);
  } else {
    parts.push("Speed is not compared yet: there are no benchmark timings.");
  }

  return parts.join(" ");
}
