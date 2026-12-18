# QuantumShield

An ML-KEM-Based Secure Communication Simulator.

## Overview

QuantumShield is an educational web application that demonstrates how Post-Quantum Cryptography (PQC) can be used to establish secure communication between two parties, Alice and Bob, and how it compares to classical cryptography.

The system compares **ML-KEM-512**, **ML-KEM-768** (post-quantum) and **X25519** (classical) for shared-secret establishment. All three use HKDF-SHA256 for session key derivation and AES-256-GCM for message encryption and authentication. An eavesdropper, Eve, shows what an attacker can and cannot do, today and with a future quantum computer.

All cryptography runs in the browser using standard-compliant libraries. There is no backend.

## Main Features

- ML-KEM-512 and ML-KEM-768 key generation, encapsulation and decapsulation
- X25519 key agreement as a classical baseline
- Shared-secret establishment between Alice and Bob
- HKDF-SHA256 session key derivation
- AES-256-GCM message encryption, decryption and tamper detection
- Live phase-by-phase visualisation of the exchange
- Performance evaluation: timing (median, min, max) and data size for each method
- Attack simulations:
  - Passive eavesdropping, today and with a simulated quantum computer
  - Tampering with the ciphertext, authentication tag, nonce or key-exchange value
  - Man-in-the-middle, with and without ML-DSA authentication
  - Replay, with and without a replay guard
- 100-run correctness test for each method
- Explanations of harvest-now-decrypt-later, each algorithm, and a glossary

## Technology Stack

- React, Vite, TypeScript
- `@noble/post-quantum` (ML-KEM, ML-DSA)
- `@noble/curves` (X25519)
- Web Crypto API (HKDF-SHA256, AES-256-GCM)
- React Router
- Vitest
- Vercel (HTTPS hosting)

## Getting Started

Requirements: Node.js and npm.

```
npm install
npm run dev      # start the app locally
```

Other commands:

```
npm test         # run the tests (Vitest)
npm run build    # type-check and build for production
npm run lint     # check the code (Oxlint)
```

## How to Use

1. Open the Experiment page and type a message from Bob to Alice.
2. Choose whether Eve is on the network: Off, Eavesdropping, Tampering, Man-in-the-middle or Replay.
3. Click **Run all tests**. The app runs the exchange, Eve's attack, the 100-run correctness test and the benchmark for ML-KEM-512, ML-KEM-768 and X25519.
4. Read the result cards: Correctness, Performance, Overhead, and (when Eve is on) Attack Simulation and Limitations.
5. Click **Visualise exchange** to watch the exchange step by step.

The Eavesdropping page (`/eavesdropping`) and How it works page (`/how-it-works`) give more detail on the attacks and the algorithms.

## Live Demo

[_Add the Vercel link here._](https://drive.google.com/file/d/1RcyRK1r1kA2BhTo1lckbtFN5jVBal3PU/view?usp=share_link)

## Project Structure

```
src/
├─ shared/          Shared types and constants
├─ crypto/
│  ├─ mlkem/        ML-KEM-512 / 768
│  ├─ x25519/       X25519 key agreement
│  ├─ channel/      HKDF-SHA256 + AES-256-GCM (nonce, tag, tamper check)
│  ├─ exchange.ts   Full Alice ↔ Bob exchange for one method
│  └─ correctness.ts  100-run correctness experiment
├─ benchmark/       Timing harness and experiment runner (CSV export)
├─ attacker/
│  ├─ common/       Shared key-exchange and byte helpers
│  ├─ eavesdropping/  Passive eavesdropping (today and simulated quantum)
│  ├─ tampering/    Ciphertext, tag, nonce and key-exchange tampering
│  ├─ mitm/         Man-in-the-middle with and without ML-DSA
│  └─ replay/       Replay attack and replay guard
├─ pages/
│  ├─ Experiment/   Test bench: Run All Tests, Eve picker, result panels, dataset
│  ├─ Eavesdropping/  Step-by-step attack page
│  └─ HowItWorks/   ML-KEM steps, attack summary, glossary
├─ animation/       Exchange visualisation (opened from the Experiment page)
├─ components/      Layout and avatars
├─ state/           Run results shared across pages (RunContext)
└─ styles/          Theme
docs/               Benchmark interface notes and benchmark datasets (CSV)
vercel.json         Vercel routing for client-side pages
AI_USAGE_ACKNOWLEDGEMENT.md  AI usage record
```

## Testing

```
npm test
```

The tests cover X25519 key agreement, HKDF-SHA256 key derivation, AES-256-GCM encryption and decryption, tamper detection, the full Alice ↔ Bob exchange, the 100-run correctness test, the benchmark, the attack simulations and parts of the user interface.

## Deployment

The app is a static site hosted on Vercel. `vercel.json` sends every route to `index.html`, so pages such as `/eavesdropping` work when opened directly.

The app must be served over HTTPS (or `localhost`), because the browser's Web Crypto API, used for HKDF and AES-GCM, only works in a secure context.

## Team

| Role | Member | Responsibilities |
| --- | --- | --- |
| Post-quantum key exchange & measurement | In Chanaliza | ML-KEM, benchmark, measurements, live visualisation |
| Classical baseline & secure channel | Chum Chanlinna | X25519, HKDF + AES-GCM, Experiment page, app shell, hosting |
| Attacker & security analysis | Sar Sovannita | Eavesdropping, ML-DSA man-in-the-middle, Eavesdropping page |

## Standards

- FIPS 203: ML-KEM
- FIPS 204: ML-DSA
- RFC 7748: X25519
- RFC 5869: HKDF
- NIST SP 800-38D: AES-GCM

## Limitations

- The quantum attack is a simulation for educational purposes. No real quantum computer or Shor's algorithm is used; for X25519, Eve is given the private key to show what a quantum computer could do.
- Timings depend on the device and browser; methods are compared on the same machine.
- The simulator demonstrates how the methods behave. It does not prove real-world security.

## AI Usage

AI tools were used during development. See [AI_USAGE_ACKNOWLEDGEMENT.md](AI_USAGE_ACKNOWLEDGEMENT.md) for which parts of the code were AI-assisted and how.
