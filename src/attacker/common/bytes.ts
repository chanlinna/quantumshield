export function flipBit(bytes: Uint8Array, byteIndex = 0):Uint8Array {
    const copy = bytes.slice();
    const i = byteIndex < 0 ? copy.length + byteIndex : byteIndex;
    copy[i] ^= 0x01;
    
    return copy;
}