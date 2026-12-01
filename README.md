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
  - Man-in-the-middle, with and without ML-DSA authentication
- Explanations of harvest-now-decrypt-later, each algorithm, and a glossary

## Technology Stack

- React, Vite, TypeScript
- `@noble/post-quantum` (ML-KEM, ML-DSA)
- `@noble/curves` (X25519)
- Web Crypto API (HKDF-SHA256, AES-256-GCM)
- React Router, Recharts
- Vitest
- Vercel / Netlify (HTTPS hosting)

## Project Structure

```
src/
├─ shared/          Shared types and constants
├─ crypto/
│  ├─ mlkem/        ML-KEM-512 / 768
│  ├─ x25519/       X25519 key agreement
│  ├─ channel/      HKDF-SHA256 + AES-256-GCM
│  └─ exchange.ts   Full Alice ↔ Bob exchange for one method
├─ benchmark/       Timing harness and experiment runner
├─ attacker/        Eavesdropping and man-in-the-middle simulations
├─ pages/           Experiment, Eavesdropping, How it works
├─ animation/       Live exchange visualisation
├─ components/      Layout and avatars
├─ state/           Latest results shared across pages
└─ styles/          Theme
docs/               Results, charts and report material
```

## Team

| Role | Member | Responsibilities |
| --- | --- | --- |
| Post-quantum key exchange & measurement | In Chanaliza | ML-KEM, benchmark, measurements, live visualisation |
| Classical baseline & secure channel | Chum Chanlinna | X25519, HKDF + AES-GCM, Experiment page, app shell |
| Attacker & security analysis | Sar Sovannita | Eavesdropping, ML-DSA man-in-the-middle, Eavesdropping page, hosting |

## Standards

- FIPS 203: ML-KEM
- FIPS 204: ML-DSA
- RFC 7748: X25519
- RFC 5869: HKDF
- NIST SP 800-38D: AES-GCM

## Notes

- The quantum attack is a simulation for educational purposes.
- Timings depend on the device and browser; methods are compared on the same machine.

