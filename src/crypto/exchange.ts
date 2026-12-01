import type { MethodName, MethodResult } from "../shared/types";

/** Run one full key exchange + encrypted message for the given method. */
export async function runExchange(method: MethodName, message: string): Promise<MethodResult> {
  void method;
  void message;
  throw new Error("TODO");
}
