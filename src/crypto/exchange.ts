import type { MethodName, MethodResult, Transmitted } from "../shared/types";
import {
  mlkemDecapsulate,
  mlkemEncapsulate,
  mlkemKeygen,
} from "./mlkem/mlkem";
import { x25519Keygen, x25519SharedSecret } from "./x25519/x25519";
import {
  decrypt,
  deriveKey,
  encrypt,
  flipTagBit,
  type Sealed,
} from "./channel/channel";

const HKDF_INFO = "QuantumShield";

export type TamperStatus = {
  attempted: boolean; 
  rejected: boolean;
  originalStillDecrypts: boolean; 
  error?: string;
};

export type ExchangeWithTamperCheck = {
  result: MethodResult;
  tamper: TamperStatus;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function transmitted(
  label: string,
  from: "Bob" | "Alice",
  bytes: Uint8Array,
): Transmitted {
  return { label, from, bytes: bytes.length, hex: toHex(bytes) };
}

function establishSecrets(method: MethodName) {
  const sent: Transmitted[] = [];

  if (method === "X25519") {
    const alice = x25519Keygen();
    const bob = x25519Keygen();

    sent.push(
      transmitted("Alice public key", "Alice", alice.publicKey),
      transmitted("Bob public key", "Bob", bob.publicKey),
    );

    return {
      aliceSecret: x25519SharedSecret(alice.secretKey, bob.publicKey),
      bobSecret: x25519SharedSecret(bob.secretKey, alice.publicKey),
      sent,
    };
  }

  const alice = mlkemKeygen(method);
  const encapsulated = mlkemEncapsulate(method, alice.publicKey);

  sent.push(
    transmitted("Alice public key", "Alice", alice.publicKey),
    transmitted("ML-KEM ciphertext", "Bob", encapsulated.cipherText),
  );

  return {
    aliceSecret: mlkemDecapsulate(
      method,
      encapsulated.cipherText,
      alice.secretKey,
    ),
    bobSecret: encapsulated.sharedSecret,
    sent,
  };
}

async function runCore(method: MethodName, message: string) {
  const { aliceSecret, bobSecret, sent } = establishSecrets(method);

  const bobKey = await deriveKey(bobSecret, HKDF_INFO);
  const aliceKey = await deriveKey(aliceSecret, HKDF_INFO);

  const sealed = await encrypt(bobKey, message);
  sent.push(
    transmitted("AES-GCM IV", "Bob", sealed.iv),
    transmitted("AES-GCM ciphertext + tag", "Bob", sealed.ciphertext),
  );

  let plaintext = "";
  let tagValid = true;
  try {
    plaintext = await decrypt(aliceKey, sealed);
  } catch {
    tagValid = false;
  }

  const result: MethodResult = {
    method,
    correct: {
      secretsMatch: sameBytes(aliceSecret, bobSecret),
      tagValid,
      plaintextMatches: tagValid && plaintext === message,
    },
    decryptedMessage: plaintext,
    transmitted: sent,
    // Not measured here: timing belongs to Role 1's benchmark runner. Until that
    // is integrated, `timings: {}` and `totalUs: 0` mean "not measured yet"
    // (team decision; both fields stay required in the shared type).
    timings: {},
    totalUs: 0,
    totalBytes: sent.reduce((total, item) => total + item.bytes, 0),
  };

  return { result, aliceKey, sealed };
}

export async function runExchange(
  method: MethodName,
  message: string,
): Promise<MethodResult> {
  const { result } = await runCore(method, message);
  return result;
}

function isAuthenticationFailure(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === "OperationError";
}

export async function runExchangeWithTamperCheck(
  method: MethodName,
  message: string,
): Promise<ExchangeWithTamperCheck> {
  const { result, aliceKey, sealed } = await runCore(method, message);

  const tamper: TamperStatus = {
    attempted: false,
    rejected: false,
    originalStillDecrypts: false,
  };

  try {
    const tampered: Sealed = flipTagBit(sealed);
    tamper.attempted = true;

    try {
      await decrypt(aliceKey, tampered);
    } catch (error) {
      if (isAuthenticationFailure(error)) {
        tamper.rejected = true;
      } else {
        tamper.error = error instanceof Error ? error.message : String(error);
      }
    }

    tamper.originalStillDecrypts = (await decrypt(aliceKey, sealed)) === message;
  } catch (error) {
    tamper.error = error instanceof Error ? error.message : String(error);
  }

  return { result, tamper };
}