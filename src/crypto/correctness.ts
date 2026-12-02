import { METHODS } from "../shared/constants";
import type { MethodName } from "../shared/types";
import { runExchangeWithTamperCheck } from "./exchange";

export const RUNS_PER_METHOD = 100;

export type CorrectnessProgress = {
  method: MethodName;
  completed: number; 
  total: number; 
};

export type CorrectnessSummary = {
  method: MethodName;
  runs: number;
  secretsMatched: number;
  tagsValid: number;
  plaintextMatched: number;
  tamperRejected: number; 
  tamperAccepted: number; 
  errors: number; 
  firstError?: string;
};

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function runCorrectnessExperiment(
  message: string,
  onProgress?: (progress: CorrectnessProgress) => void,
): Promise<CorrectnessSummary[]> {
  const summaries: CorrectnessSummary[] = [];

  for (const method of METHODS) {
    const summary: CorrectnessSummary = {
      method,
      runs: RUNS_PER_METHOD,
      secretsMatched: 0,
      tagsValid: 0,
      plaintextMatched: 0,
      tamperRejected: 0,
      tamperAccepted: 0,
      errors: 0,
    };

    const recordError = (text: string) => {
      summary.errors += 1;
      summary.firstError ??= text;
    };

    for (let run = 1; run <= RUNS_PER_METHOD; run++) {
      try {
        const { result, tamper } = await runExchangeWithTamperCheck(
          method,
          message,
        );

        if (result.correct.secretsMatch) summary.secretsMatched += 1;
        if (result.correct.tagValid) summary.tagsValid += 1;
        if (result.correct.plaintextMatches) summary.plaintextMatched += 1;

        if (!tamper.attempted || tamper.error) {
          recordError(tamper.error ?? "Tamper check did not run");
        } else if (tamper.rejected && tamper.originalStillDecrypts) {
          summary.tamperRejected += 1;
        } else if (tamper.rejected) {
    
          recordError("Original message did not decrypt during tamper check");
        } else {
          summary.tamperAccepted += 1;
        }
      } catch (error) {
        recordError(error instanceof Error ? error.message : String(error));
      }

      onProgress?.({ method, completed: run, total: RUNS_PER_METHOD });
      await yieldToBrowser();
    }

    summaries.push(summary);
  }

  return summaries;
}