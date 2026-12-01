import type { MethodResult, Transmitted } from "../../shared/types";

export function eveCapture(result: MethodResult): Transmitted[] {
    return result.transmitted.map((t) => ({ ...t }));
}

export function capturedBytes(captured: Transmitted[]): number {
    return captured.reduce((sum, t) => sum + t.bytes, 0);
}