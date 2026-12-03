import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Layout from "../../components/layout/Layout";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import { RunProvider } from "../../state/RunContext";
import EvePicker from "./EvePicker";
import { NO_EVE, runEveAttack } from "./eveAttack";
import { LimitationsPanel, OverheadPanel, SecurityPanel } from "./TestPanels";

const MESSAGE = "Hello Alice!";
const results = await Promise.all(METHODS.map((m) => runExchange(m, MESSAGE)));

describe("Layout (mockup header)", () => {
  const html = renderToStaticMarkup(
    <RunProvider>
      <MemoryRouter>
        <Layout />
      </MemoryRouter>
    </RunProvider>,
  );

  it("shows the brand, the subtitle and a disabled Visualise button before any run", () => {
    expect(html).toContain("ML-KEM vs X25519 test bench");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Visualise exchange<\/button>/);
    expect(html).not.toContain("<dialog");
  });
});

describe("EvePicker", () => {
  it("shows the tampering targets only for Tampering", () => {
    const off = renderToStaticMarkup(<EvePicker setup={NO_EVE} onChange={() => {}} />);
    expect(off).not.toContain("Eve changes the");
    const tamper = renderToStaticMarkup(<EvePicker setup={{ ...NO_EVE, mode: "tamper", target: "tag" }} onChange={() => {}} />);
    expect(tamper).toContain("Eve changes the");
    expect(tamper).toMatch(/checked="" value="tag"/);
  });

  it("shows the defence for MITM and Replay", () => {
    const mitm = renderToStaticMarkup(<EvePicker setup={{ ...NO_EVE, mode: "mitm", signed: true }} onChange={() => {}} />);
    expect(mitm).toContain("ML-DSA signature on Alice&#x27;s key");
    expect(mitm).toMatch(/name="signed" checked="" value="1"/);
    const replay = renderToStaticMarkup(<EvePicker setup={{ ...NO_EVE, mode: "replay" }} onChange={() => {}} />);
    expect(replay).toContain("Sequence number");
  });
});

describe("panels with real results", () => {
  it("Overhead shows each method's real total bytes", () => {
    const html = renderToStaticMarkup(<OverheadPanel results={results} />);
    for (const r of results) expect(html).toContain(`${r.totalBytes.toLocaleString("en-US")} B`);
  });

  it("Security (eavesdropping) marks the quantum step as simulated and shows what Eve copied", async () => {
    const setup = { ...NO_EVE, mode: "listen" as const };
    const eve = (await runEveAttack(setup, MESSAGE))!;
    const html = renderToStaticMarkup(<SecurityPanel eve={eve} setup={setup} results={results} />);
    expect(html).toContain("Simulated quantum");
    expect(html).toContain("✗ Reads it");
    expect(html).toContain("What Eve copied");
  });

  it("Limitations (replay with a sequence number) shows the real extra bytes", async () => {
    const setup = { ...NO_EVE, mode: "replay" as const, sequence: true };
    const eve = (await runEveAttack(setup, MESSAGE))!;
    const html = renderToStaticMarkup(<LimitationsPanel eve={eve} setup={setup} message={MESSAGE} />);
    expect(html).toContain("cost +2 B per message"); // "0|" in front of the text
    expect(html).toContain("✓ Blocked");
  });
});
