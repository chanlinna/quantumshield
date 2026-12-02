# Benchmark interface (Issue #16)

How the Experiment page uses the benchmark runner. The runner and every measurement
belong to Role 1 (`src/benchmark/`); the page only calls it and displays the result
(`src/pages/Experiment/runBenchmark.ts`). This note describes the code as it is, not a plan.

## `runExperiments()`

`src/benchmark/runExperiments.ts`

```ts
runExperiments(options?: {
  messageBytes?: number;   
  settings?: { runs: number; batch: number; warmup: number }; // default 30 / 100 / 5
  onProgress?: (p: { done: number; total: number; label: string }) => void;
}): Promise<MethodResult[]>
```

- **Message.** `makeMessage(messageBytes)` repeats a fixed ASCII sentence and cuts it to
  exactly `messageBytes` bytes. Only the size matches the user's message, not the text.
- **Output.** One `MethodResult` per method, in the order ML-KEM-512, ML-KEM-768, X25519.
  `timings` and `totalUs` come from the measurements. `correct`, `transmitted`,
  `totalBytes` and `decryptedMessage` come from one real `runExchange()` with the same
  generated message.
- **Progress.** `onProgress` is called before each operation is timed (`label` such as
  `"X25519 kex"`), 17 operations in total, and once more with `label: "Done"`.

## Timing keys

| Method | Keys in `timings` |
|---|---|
| ML-KEM-512 | `keygen`, `encaps`, `decaps`, `hkdf`, `encrypt`, `decrypt` |
| ML-KEM-768 | `keygen`, `encaps`, `decaps`, `hkdf`, `encrypt`, `decrypt` |
| X25519 | `keygen`, `kex`, `hkdf`, `encrypt`, `decrypt` |

Each value is a `Timing`: `{ median, min, max }`.

## Units and what median, min and max mean

`src/benchmark/benchmark.ts`. All values are **microseconds per call**.

1. **Warm-up:** `warmup` rounds of `batch` calls are run and thrown away.
2. **Samples:** `runs` samples are taken. Each sample times `batch` calls in a row and
   divides by `batch`, giving the average time of one call.
3. **median** is the middle of the `runs` samples. **min** and **max** are the fastest and
   slowest sample. Each sample is itself an average over `batch` calls, so min and max
   are not single calls.

Default configuration (`DEFAULT_SETTINGS`): **30 samples, each the average of 100 calls,
after 5 warm-up rounds.**

Synchronous operations (X25519, ML-KEM) use `benchmark()`. HKDF and AES-GCM use Web
Crypto, which returns Promises, so they use `benchmarkAsync()`, which awaits each call.

## What each operation times

Keys, the shared secret, the AES key and one encrypted message are prepared once per
method; each operation is then timed on its own:

- `keygen`: generating one key pair.
- `encaps` / `decaps` (ML-KEM): encapsulating to Alice's public key / decapsulating that ciphertext.
- `kex` (X25519): computing the shared secret from a secret key and the other public key.
- `hkdf`: deriving the AES-256 key from the shared secret (`info` = `"QuantumShield"`, the same as `exchange.ts`).
- `encrypt` / `decrypt`: AES-256-GCM on the generated message.

## `totalUs`

`totalUsFor()` adds up the **medians** for one full exchange:

- ML-KEM-512 / 768: `keygen + encaps + decaps + 2 × hkdf + encrypt + decrypt`
- X25519: `2 × keygen + 2 × kex + 2 × hkdf + encrypt + decrypt` (both sides make a key
  pair and compute the secret)

HKDF is counted twice because Bob and Alice each derive the key. `totalUs` is a sum of
separately timed operations, not one end-to-end stopwatch reading.

## Real implementations

The runner imports the project's own crypto: `x25519Keygen` / `x25519SharedSecret`,
`mlkemKeygen` / `mlkemEncapsulate` / `mlkemDecapsulate`, and `deriveKey` / `encrypt` /
`decrypt` from `src/crypto/`, plus `runExchange()`. Nothing is simulated or estimated.
Results depend on the device and browser; example datasets are in this folder
(`quantumshield-dataset-*.csv`, made with Role 1's `runDataset()` at 20, 200 and 1000 bytes).

## Benchmark vs. correctness test

| | Benchmark ("Run benchmark") | Correctness test ("Run 100 Tests") |
|---|---|---|
| Code | `runExperiments()` (Role 1) | `runCorrectnessExperiment()` in `src/crypto/correctness.ts` (Role 2) |
| Question | How long does each step take? | Does every exchange work, and is a tampered tag rejected? |
| Output | `timings`, `totalUs` per method | Counts out of 100 per method |
| Timing | Yes | None |

Both are separate from Send and from each other.

## How the Experiment page uses it

- "Run benchmark" calls `runBenchmark({ messageBytes, onProgress })`, which calls
  `runExperiments()` with the **byte size of the last successful Send**. Editing the
  message box afterwards does not change it.
- Only `timings` and `totalUs` are read (`extractTimings()` drops malformed values and
  reports them). Correctness and sizes on the page always come from the user's own Send.
- Timings are shown next to a Send's byte counts only when they were measured with the
  same message size. Otherwise the comparison shows "Not measured yet" and the benchmark
  section explains why.
- If the runner throws, the page shows "Benchmark failed" in the benchmark section; the
  Send results and the 100-run test are not affected.
