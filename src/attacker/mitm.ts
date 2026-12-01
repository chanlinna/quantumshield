import type { MethodName } from "../shared/types";

/** Simulate an active man-in-the-middle, with or without authenticated keys. */
export function runMitm(method: MethodName, authenticated: boolean): unknown {
  void method;
  void authenticated;
  throw new Error("TODO");
}
