import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import type { MethodName, MethodResult } from "../../shared/types";

export type MethodState = {
  status: "idle" | "running" | "done" | "error";
  result?: MethodResult;
  error?: string;
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runAll(
  message: string,
  onUpdate: (method: MethodName, state: MethodState) => void,
): Promise<MethodResult[]> {
  const finished = new Map<MethodName, MethodResult>();

  await Promise.all(
    METHODS.map(async (method) => {
      onUpdate(method, { status: "running" });
      try {
        const result = await runExchange(method, message);
        finished.set(method, result);
        onUpdate(method, { status: "done", result });
      } catch (error) {
        onUpdate(method, { status: "error", error: errorText(error) });
      }
    }),
  );

  return METHODS.flatMap((method) => {
    const result = finished.get(method);
    return result ? [result] : [];
  });
}