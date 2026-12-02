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
    return ml_dsa65.verify(aliceVerifyKey, exchangePublicKey, signature);
}