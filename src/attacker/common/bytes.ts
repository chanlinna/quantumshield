import type { Packet, PacketKind } from "../types";

/** Copy of `bytes` with one bit flipped. Never changes the original. Negative index counts from the end. */
export function flipBit(bytes: Uint8Array, byteIndex = 0): Uint8Array {
    const copy = bytes.slice();
    const i = byteIndex < 0 ? copy.length + byteIndex : byteIndex;
    copy[i] ^= 0x01;
    return copy;
}

export function toHex(bytes: Uint8Array): string {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function shortHex(bytes: Uint8Array, count = 6): string {
    return toHex(bytes.slice(0, count)) + (bytes.length > count ? "…" : "");
}

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
    return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
    const out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
}

export async function fingerprint(bytes: Uint8Array): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
    return toHex(new Uint8Array(digest).slice(0, 4));
}

export function makePacket(label: string, kind: PacketKind, bytes: Uint8Array): Packet {
    return { label, kind, bytes: bytes.length, hex: toHex(bytes) };
}

export function bitsDifferent(a: Uint8Array, b: Uint8Array): number {
    let count = 0;
    a.forEach((byte, i) => {
        let diff = byte ^ b[i];
        while (diff) {
        count += diff & 1;
        diff >>= 1;
        }
    });
    return count;
}
