import type { MethodResult, Transmitted } from "../shared/types";

/** Everything a passive eavesdropper (Eve) sees on the wire. */
export function eveCapture(result: MethodResult): Transmitted[] {
  void result;
  throw new Error("TODO");
}
