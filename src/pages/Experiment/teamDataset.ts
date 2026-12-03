import { totalUsFor, type DatasetRow } from "../../benchmark/runExperiments";
import { METHODS } from "../../shared/constants";
import type { MethodName, Timing } from "../../shared/types";
import type { BenchmarkTimings } from "./runBenchmark";
// The team's measured datasets, committed in docs/ (made with "Run full dataset" on the Experiment page).
import chromeCsv from "../../../docs/quantumshield-dataset-2026-12-02-chrome.csv?raw";
import safariCsv from "../../../docs/quantumshield-dataset-2026-12-02-safari.csv?raw";

export type ParsedDataset = {
  info: Record<string, string>; // the "# key: value" lines at the top (date, machine, userAgent, ...)
  rows: DatasetRow[];
};

/** Reads the CSV written by toCsv(): the header comments and the "# Timings" table. */
export function parseDatasetCsv(text: string): ParsedDataset {
  const info: Record<string, string> = {};
  const rows: DatasetRow[] = [];
  let inTimings = false;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (line === "# Timings") {
      inTimings = true;
      continue;
    }
    if (inTimings) {
      if (line === "") break; // the timings table ends at the first blank line
      if (line.startsWith("method,")) continue; // column names
      const [method, operation, bytes, median, min, max] = line.split(",");
      if (!METHODS.includes(method as MethodName)) continue;
      rows.push({
        method: method as MethodName,
        operation,
        messageBytes: Number(bytes),
        median: Number(median),
        min: Number(min),
        max: Number(max),
      });
      continue;
    }
    const match = /^# ([^:]+): (.*)$/.exec(line);
    if (match) info[match[1]] = match[2];
  }
  return { info, rows };
}

/**
 * Timings for one message size, in the same shape as the live benchmark.
 * The dataset only has a few message sizes, so we use the one closest to `messageBytes`.
 */
export function datasetTimings(
  rows: DatasetRow[],
  messageBytes: number,
): { byMethod: BenchmarkTimings; sizeUsed: number | null } {
  const sizes = [...new Set(rows.map((r) => r.messageBytes))];
  if (sizes.length === 0) return { byMethod: {}, sizeUsed: null };
  const sizeUsed = sizes.reduce((best, s) =>
    Math.abs(s - messageBytes) < Math.abs(best - messageBytes) ? s : best,
  );

  const byMethod: BenchmarkTimings = {};
  for (const method of METHODS) {
    const timings: Record<string, Timing> = {};
    for (const r of rows) {
      if (r.method === method && r.messageBytes === sizeUsed) {
        timings[r.operation] = { median: r.median, min: r.min, max: r.max };
      }
    }
    if (Object.keys(timings).length > 0) {
      byMethod[method] = { timings, totalUs: totalUsFor(method, timings) };
    }
  }
  return { byMethod, sizeUsed };
}

export type TeamDataset = { id: "chrome" | "safari"; browser: string; machine: string; date: string; rows: DatasetRow[] };

function load(id: TeamDataset["id"], browser: string, csv: string): TeamDataset {
  const { info, rows } = parseDatasetCsv(csv);
  return { id, browser, machine: info.machine ?? "unknown machine", date: (info.date ?? "").slice(0, 10), rows };
}

export const TEAM_DATASETS: TeamDataset[] = [load("chrome", "Chrome", chromeCsv), load("safari", "Safari", safariCsv)];
