import type { MethodName } from "../shared/types";

export type Era = "today" | "quantum";

/** What Eve can do with captured traffic for a method, now vs. with a quantum computer. */
export function verdict(method: MethodName, era: Era): string {
  void method;
  void era;
  throw new Error("TODO");
}
