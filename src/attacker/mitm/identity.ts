import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

export type Identity = { publicKey: Uint8Array, secretKey: Uint8Array };

export function createIdentity():Identity {
    const { publicKey, secretKey } = ml_dsa65.keygen();
    return { publicKey, secretKey };
}

export function signPublicKey(identity: Identity, exchangePublicKey: Uint8Array): Uint8Array{
    return ml_dsa65.sign(exchangePublicKey, identity.secretKey)
}

export function verifyPublicKey(
    aliceVerifyKey: Uint8Array,
    exchangePublicKey: Uint8Array,
    signature: Uint8Array
): boolean {
    return ml_dsa65.verify(signature, exchangePublicKey, aliceVerifyKey);
}

function size(value: number | undefined, name: string): number {
    if (value === undefined) throw new Error(`ML-DSA-65 ${name} length is not exposed by the library`);
    return value;
}

export const ML_DSA_SIZES = {
    publicKey: size(ml_dsa65.lengths.publicKey, "public key"),
    signature: size(ml_dsa65.lengths.signature, "signature"),
} as const;