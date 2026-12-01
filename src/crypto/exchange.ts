
import type { MethodName, MethodResult, Transmitted } from "../shared/types";
import {
  mlkemEncapsulate,
  mlkemKeygen,
  mlkemDecapsulate,
} from "./mlkem/mlkem";
import { x25519Keygen, x25519SharedSecret } from "./x25519/x25519";
import { deriveKey, encrypt, decrypt } from "./channel/channel";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function transmitted(
  label: string,
  from: "Bob" | "Alice",
  bytes: Uint8Array,
): Transmitted {
  return {
    label,
    from,
    bytes: bytes.length,
    hex: toHex(bytes),
  };
}

function singleTiming(microseconds: number) {
  return {
    median: microseconds,
    min: microseconds,
    max: microseconds,
  };
}

/** Run one full key exchange + encrypted message for the given method. */
export async function runExchange(
  method: MethodName,
  message: string,
): Promise<MethodResult> {
  const transmittedData: Transmitted[] = [];

  let bobSharedSecret: Uint8Array;
  let aliceSharedSecret: Uint8Array;

  // X25519 exchange
  if (method === "X25519") {
    const totalStart = performance.now();

    const keygenStart = performance.now();

    // Alice and Bob each generate an X25519 key pair.
    const alice = x25519Keygen();
    const bob = x25519Keygen();

    const keygenEnd = performance.now();

    transmittedData.push(
      transmitted("Alice public key", "Alice", alice.publicKey),
      transmitted("Bob public key", "Bob", bob.publicKey),
    );

    const kexStart = performance.now();

    // Both sides independently calculate the same shared secret.
    bobSharedSecret = x25519SharedSecret(
      bob.secretKey,
      alice.publicKey,
    );

    aliceSharedSecret = x25519SharedSecret(
      alice.secretKey,
      bob.publicKey,
    );

    const kexEnd = performance.now();

    const hkdfStart = performance.now();

    const bobKey = await deriveKey(bobSharedSecret, "QuantumShield");
    const aliceKey = await deriveKey(aliceSharedSecret, "QuantumShield");

    const hkdfEnd = performance.now();

    const encryptStart = performance.now();

    // Bob encrypts the message for Alice.
    const sealed = await encrypt(bobKey, message);

    const encryptEnd = performance.now();

    transmittedData.push(
      transmitted("AES-GCM IV", "Bob", sealed.iv),
      transmitted("AES-GCM ciphertext + tag", "Bob", sealed.ciphertext),
    );

    const decryptStart = performance.now();

    let plaintext = "";
    let tagValid = true;

    try {
      plaintext = await decrypt(aliceKey, sealed);
    } catch {
      tagValid = false;
    }

    const decryptEnd = performance.now();
    const totalEnd = performance.now();

    return {
      method,
      correct: {
        secretsMatch: toHex(bobSharedSecret) === toHex(aliceSharedSecret),
        tagValid,
        plaintextMatches: plaintext === message,
      },
      transmitted: transmittedData,
      timings: {
        keygen: singleTiming((keygenEnd - keygenStart) * 1000),
        kex: singleTiming((kexEnd - kexStart) * 1000),
        hkdf: singleTiming((hkdfEnd - hkdfStart) * 1000),
        encrypt: singleTiming((encryptEnd - encryptStart) * 1000),
        decrypt: singleTiming((decryptEnd - decryptStart) * 1000),
      },
      totalUs: (totalEnd - totalStart) * 1000,
      totalBytes: transmittedData.reduce(
        (total, item) => total + item.bytes,
        0,
      ),
    };
  }

  // ML-KEM exchange
  const totalStart = performance.now();

  const kemKeygenStart = performance.now();

  // Alice generates her ML-KEM key pair.
  const alice = mlkemKeygen(method);

  const kemKeygenEnd = performance.now();

  transmittedData.push(
    transmitted("Alice public key", "Alice", alice.publicKey),
  );

  const encapsStart = performance.now();

  // Bob encapsulates a shared secret using Alice's public key.
  const encapsulated = mlkemEncapsulate(method, alice.publicKey);

  const encapsEnd = performance.now();

  bobSharedSecret = encapsulated.sharedSecret;

  transmittedData.push(
    transmitted("ML-KEM ciphertext", "Bob", encapsulated.cipherText),
  );

  const decapsStart = performance.now();

  // Alice recovers the shared secret.
  aliceSharedSecret = mlkemDecapsulate(
    method,
    encapsulated.cipherText,
    alice.secretKey,
  );

  const decapsEnd = performance.now();

  const hkdfStart = performance.now();

  const bobKey = await deriveKey(bobSharedSecret, "QuantumShield");
  const aliceKey = await deriveKey(aliceSharedSecret, "QuantumShield");

  const hkdfEnd = performance.now();

  const encryptStart = performance.now();

  // Bob encrypts the message for Alice.
  const sealed = await encrypt(bobKey, message);

  const encryptEnd = performance.now();

  transmittedData.push(
    transmitted("AES-GCM IV", "Bob", sealed.iv),
    transmitted("AES-GCM ciphertext + tag", "Bob", sealed.ciphertext),
  );

  const decryptStart = performance.now();

  let plaintext = "";
  let tagValid = true;

  try {
    plaintext = await decrypt(aliceKey, sealed);
  } catch {
    tagValid = false;
  }

  const decryptEnd = performance.now();
  const totalEnd = performance.now();

  return {
    method,
    correct: {
      secretsMatch: toHex(bobSharedSecret) === toHex(aliceSharedSecret),
      tagValid,
      plaintextMatches: plaintext === message,
    },
    transmitted: transmittedData,
    timings: {
      keygen: singleTiming((kemKeygenEnd - kemKeygenStart) * 1000),
      encaps: singleTiming((encapsEnd - encapsStart) * 1000),
      decaps: singleTiming((decapsEnd - decapsStart) * 1000),
      hkdf: singleTiming((hkdfEnd - hkdfStart) * 1000),
      encrypt: singleTiming((encryptEnd - encryptStart) * 1000),
      decrypt: singleTiming((decryptEnd - decryptStart) * 1000),
    },
    totalUs: (totalEnd - totalStart) * 1000,
    totalBytes: transmittedData.reduce(
      (total, item) => total + item.bytes,
      0,
    ),
  };
}
