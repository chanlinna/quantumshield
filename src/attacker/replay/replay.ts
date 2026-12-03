export function encodeFrame(seq: number, text: string): string {
    return `${seq}|${text}`;
}

export function decodeFrame(frame: string): { seq: number; text: string } {
    const i = frame.indexOf("|");
    const seq = Number(frame.slice(0, i));
    if (i < 1 || !Number.isInteger(seq)) throw new Error("bad frame");
    return { seq, text: frame.slice(i + 1) };
}

export class ReplayGuard {
    private last = -1;
    accept(seq: number): boolean {
        if (seq <= this.last) return false;
        this.last = seq;
        return true;
    }
}
