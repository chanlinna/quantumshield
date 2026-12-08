# AI Usage Acknowledgement (Code)

This file records how AI tools were used during the code development of the **QuantumShield** project, as required by the CSG10Y4T1-SE-QC AI Usage Policy 2026.

## Usage record

Source files are located under `src/`; paths are relative to the project repository root. AI tools and model versions are based on the available usage records. Some entries do not specify the exact tool or model version.

| # | File/area | Tool | AI help | Use and extent | Checked by | Can explain |
|---|---|---|---|---|---|---|
| 1 | ML-KEM module (`src/crypto/`) | Claude (Opus 5.5) | Drafted ML-KEM wrapper and unit tests | Reviewed, renamed, and adjusted | Code review, 12 tests passed, sizes checked against FIPS 203 | Yes |
| 2 | `src/crypto/x25519/x25519.ts` | Claude (Opus 5.5) | Code suggestions and implementation explanations | Suggestions reviewed and adapted during implementation | Reviewed by the responsible member | Yes |
| 3 | `src/crypto/channel/channel.ts` | Claude (Opus 5.5) | Code suggestions and implementation explanations | Suggestions reviewed and adapted during implementation | Reviewed by the responsible member | Yes |
| 4 | `src/crypto/exchange.ts` | Tool not recorded | Exchange-flow analysis and code suggestions | Reviewed and adapted to the intended flow | Reviewed by the responsible member | Yes |
| 5 | `src/crypto/correctness.ts` | Tool not recorded | Correctness logic analysis and code suggestions | Reviewed and adapted to the intended flow | Reviewed by the responsible member | Partly |
| 6 | `x25519.test.ts`, `channel.test.ts`, `exchange.test.ts`, `correctness.test.ts` | Claude (model not recorded) | Generated test cases | Reviewed and adjusted | Test execution details to confirm | Partly |
| 7 | `src/benchmark/benchmark.ts` | Tool not recorded | Suggested timing methods and drafted code | Reviewed and tested | Chrome and Safari testing | Yes |
| 8 | `src/benchmark/runExperiment.ts` | Tool not recorded | Drafted benchmark runner and CSV export | Reviewed and used to collect benchmark datasets | Ran experiments and collected datasets | Yes |
| 9 | `src/animation/` | Tool not recorded | Created exchange animation and attack scenarios | Revised through multiple versions based on feedback | Reviewed against actual run data | Partly |
| 10 | `src/pages/Experiment/` | Tool not recorded | UI review, diagnosis, and component implementation | Suggestions reviewed and UI adjusted | Reviewed by the team | Partly |
| 11 | `src/components/layout/Layout.tsx`, `src/styles/theme.css`, `index.html` | Tool not recorded | Modified layout, styling, and interface structure | Reviewed and adjusted | Reviewed by the team | Partly |
| 12 | `src/attacker/common/` | Claude (Sonnet 5.5) | Explained required files and module structure; provided coding assistance | Member reviewed explanations and manually wrote code | Reviewed against application flow | Yes |
| 13 | `src/attacker/eavesdropping/`, `src/attacker/mitm/`, `src/attacker/tempering/`, `src/attacker/replay/` | Tool not recorded | Assisted with code, message strings, and attack-flow analysis | Reviewed and manually revised during development | Reviewed against application flow | Partly |
| 14 | Attacker module test files | Tool not recorded | Generated test cases | Reviewed and adjusted | Test execution details not recorded | Partly |
| 15 | `src/attacker/attackTable.ts`, `src/attacker/index.ts`, `src/attacker/types.ts`, `src/attacker/useAsync.ts` | Tool not recorded | Syntax assistance and code explanations | Suggestions reviewed and code written or adjusted by the member | Reviewed by the member | Yes |
| 16 | `src/pages/Eavesdropping/` | Tool not recorded | UI review, refactoring, and syntax assistance | Suggestions reviewed and selected changes applied | Reviewed by the member | Partly |
| 17 | `vercel.json` | No AI assistance recorded | Deployment configuration | Configured independently by a team member | Not applicable | Yes |

## Prompts

The following are examples of prompts recorded in the code usage tracker:

1. "Asked for code suggestions based on my implementation requirements."
2. "Asked AI to analyze whether the implementation followed my intended flow and requirements."
3. "According to the docs containing the flow of the application, can you help me with the code"
4. "Asked Claude to generate test cases."
5. "Provided my UI design file and asked Claude to inspect and diagnose the interface."
6. "Help with the code based on the documented application flow."

Some prompts above are recorded as descriptions of the requests rather than exact original wording.

## Verification

AI-assisted code was reviewed by team members during development. The verification methods recorded include:

- Reviewing the X25519 and secure communication implementation.
- Checking the ML-KEM implementation and parameter sizes against FIPS 203.
- Running unit tests for the ML-KEM implementation, with 12 tests passing.
- Testing benchmark timing implementation in Chrome and Safari.
- Running benchmark experiments and collecting datasets.
- Reviewing implementation logic against the documented application flow.
- Reviewing UI changes and animation behavior against actual run data.

Testing and verification details were not fully recorded for every AI-assisted module.

## Acknowledgement Statement

For the code, ChatGPT (GPT-6), Claude (Opus 5.5), and Claude (Sonnet 5.5) were used to explain and suggest code, assist with cryptographic modules, benchmark implementation, attacker modules, UI development, testing, debugging, and code documentation.

The students, CHUM Chanlinna, IN Chanaliza, and SAR Sovannita acknowledge the use of AI assistance during code development and take responsibility for reviewing the implementation and the final submitted source code in accordance with CADT policies.