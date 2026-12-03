import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { runAllAttacks, runBreakAttempt, runMitm, runPassive } from "../../attacker";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import type { MethodName } from "../../shared/types";
import CapturedTable from "./CapturedTable";
import { EavesdroppingView } from "./EavesdroppingPage";
import Scoreboard from "./Scoreboard";
import SummaryTable from "./SummaryTable";
import AttackTheatre from "./theatre/AttackTheatre";
import VerdictCard from "./VerdictCard";

const MESSAGE = "Hello Alice!";
const noop = () => {};

describe("EavesdroppingView", () => {
    it("shows an empty state with a link to the Experiment page", () => {
        const html = renderToStaticMarkup(
            <MemoryRouter>
                <EavesdroppingView results={null} />
            </MemoryRouter>,
        );
        expect(html).toContain("Nothing captured yet");
        expect(html).toContain('href="/"');
    });

    it("uses the message from the last Send and shows the method and attack selectors", async () => {
        const results = await Promise.all(METHODS.map((m) => runExchange(m, "Meet at noon")));
        const html = renderToStaticMarkup(
            <MemoryRouter>
                <EavesdroppingView results={results} />
            </MemoryRouter>,
        );
        expect(html).toContain("Meet at noon");
        for (const m of METHODS) expect(html).toContain(m);
        for (const label of ["Passive listening", "Man-in-the-middle", "Tampering", "Replay"]) {
            expect(html).toContain(label);
        }
        expect(html).toContain("Today (classical computer)");
        expect(html).toContain("Future quantum computer");
        expect(html).toContain("AES-GCM ciphertext + tag");
    });
});

describe("CapturedTable", () => {
    it("lists each packet with its real byte size and says what Eve did not capture", async () => {
        const result = await runExchange("ML-KEM-768", "hi");
        const html = renderToStaticMarkup(<CapturedTable result={result} />);
        expect(html).toContain("ML-KEM ciphertext");
        expect(html).toContain("1088");
        expect(html).toContain(`captured ${result.totalBytes} bytes in total`);
        expect(html).toContain("Eve did not capture");
    });
});

describe("AttackTheatre", () => {
    it("opens on step 1 with Bob, Eve and Alice, the first packet's real size and Next/Back/Auto controls", async () => {
        const outcome = await runMitm("ML-KEM-768", false, MESSAGE);
        const html = renderToStaticMarkup(<AttackTheatre outcome={outcome} />);
        expect(html).toContain(`Step 1 of ${outcome.steps.length}`);
        expect(html).toContain(outcome.steps[0].text);
        for (const who of ["Bob", "Eve", "Alice"]) expect(html).toContain(`>${who}<`);
        expect(html).toContain(`${outcome.steps[0].move?.packet.bytes.toLocaleString("en-US")} B`);
        expect(html).toContain(outcome.steps[0].move!.packet.hex.slice(0, 8));
        expect(html).toContain("Next step");
        expect(html).toContain("Auto-play");
        expect(html).toContain("Back");
    });
});

describe("VerdictCard", () => {
    it("X25519 with a quantum computer shows what Eve really decrypted", async () => {
        const outcome = await runBreakAttempt("X25519", "quantum", MESSAGE);
        const html = renderToStaticMarkup(<VerdictCard outcome={outcome} era="quantum" />);
        expect(html).toContain("Broken");
        expect(html).toContain("is-unsafe");
        expect(html).toContain("Eve decrypted");
        expect(html).toContain(MESSAGE);
        expect(html).toContain("Quantum step simulated");
    });
    it("X25519 for a classical attacker reveals nothing", async () => {
        const outcome = await runBreakAttempt("X25519", "classical", MESSAGE);
        const html = renderToStaticMarkup(<VerdictCard outcome={outcome} era="classical" />);
        expect(html).toContain("Safe");
        expect(html).not.toContain(MESSAGE);
    });
    it("ML-KEM stays safe against a quantum attacker", async () => {
        const outcome = await runBreakAttempt("ML-KEM-512", "quantum", MESSAGE);
        const html = renderToStaticMarkup(<VerdictCard outcome={outcome} era="quantum" />);
        expect(html).toContain("Safe");
        expect(html).not.toContain("Eve decrypted");
    });
});

describe("SummaryTable", () => {
    it("fills 'readable' from real attempts: only X25519 with a quantum computer", async () => {
        const results = await Promise.all(METHODS.map((m) => runExchange(m, MESSAGE)));
        const entries = await Promise.all(METHODS.map(async (m) => [m, await runPassive(m, MESSAGE)] as const));
        const passive = Object.fromEntries(entries) as Record<MethodName, Awaited<ReturnType<typeof runPassive>>>;
        const html = renderToStaticMarkup(<SummaryTable results={results} passive={passive} />);
        for (const m of METHODS) expect(html).toContain(m);
        expect(html.match(/✗ Yes/g)).toHaveLength(1);
        expect(html.match(/✓ No/g)).toHaveLength(5);
    });
});

describe("Scoreboard", () => {
    it("has one row per run with a Watch button", async () => {
        const outcomes = await runAllAttacks("X25519", MESSAGE);
        const html = renderToStaticMarkup(<Scoreboard outcomes={outcomes} onWatch={noop} />);
        expect(html.match(/▶ Watch/g)).toHaveLength(outcomes.length);
        expect(html).toContain("Man-in-the-middle");
        expect(html).toContain("Ciphertext tampering");
        expect(html).toContain("Replay");
        expect(html).toContain("ML-DSA");
    });
});
