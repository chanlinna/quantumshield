import type { MethodName } from "../../shared/types";
import { mlkemDecapsulate, mlkemEncapsulate, mlkemKeygen } from "../../crypto/mlkem/mlkem";
import { x25519Keygen, x25519SharedSecret } from "../../crypto/x25519/x25519";

export type Kex = {
    keygen(): { pk: Uint8Array, sk: Uint8Array };
    encaps(pk: Uint8Array): { reply: Uint8Array, ss: Uint8Array };
    decaps(reply: Uint8Array, sk: Uint8Array): Uint8Array;
};

export function getKex(method: MethodName): Kex{
    if (method == 'X25519') {
        return {
            keygen: () => {
                const k = x25519Keygen();
                return { pk: k.publicKey, sk: k.secretKey };
            },
            encaps: (pk) => {
                const bob = x25519Keygen();
                return { reply: bob.publicKey, ss: x25519SharedSecret(bob.secretKey, pk) };
            },
            decaps: (reply, sk) => x25519SharedSecret(sk, reply),
        };
    }
    return {
        keygen: () => {
            const k = mlkemKeygen(method);
            return { pk: k.publicKey, sk: k.secretKey }
        },
        encaps: (pk) => {
            const e = mlkemEncapsulate(method, pk);
            return { reply: e.cipherText, ss: e.sharedSecret };
        },
        decaps: (reply, sk) => mlkemDecapsulate(method, reply, sk),
    };
}