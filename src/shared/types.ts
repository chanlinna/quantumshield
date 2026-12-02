export type MethodName = "ML-KEM-512" | "ML-KEM-768" | "X25519";
export type Transmitted = { label: string; from: "Bob" | "Alice"; bytes: number; hex: string };
export type Timing = { median: number; min: number; max: number }; // microseconds
export type MethodResult = {
  method: MethodName;
  correct: { secretsMatch: boolean; tagValid: boolean; plaintextMatches: boolean };
  decryptedMessage: "Hello Alice!",
  transmitted: Transmitted[];
  timings: Record<string, Timing>; // keygen, encaps, decaps, kex, hkdf, encrypt, decrypt
  totalUs: number;
  totalBytes: number;
};
