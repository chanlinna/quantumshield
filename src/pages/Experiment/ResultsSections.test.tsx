import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import BenchmarkSection from "./BenchmarkSection";
import ComparisonSection from "./ComparisonSection";
import DataBreakdown from "./DataBreakdown";
import ExchangeSteps from "./ExchangeSteps";
import TimingTable from "./TimingTable";

const results = await Promise.all(METHODS.map((m) => runExchange(m, "Hello Alice!")));

describe("BenchmarkSection", () => {
  it("shows the empty, running, waiting and error states", () => {
    const render = (state: Parameters<typeof BenchmarkSection>[0]["state"]) =>
      renderToStaticMarkup(<BenchmarkSection state={state} onRun={() => {}} />);

    expect(render({ status: "idle" })).toContain("Not run yet.");
    expect(render({ status: "running" })).toMatch(/<button[^>]*disabled[^>]*>Measuring…<\/button>/);
    expect(render({ status: "waiting" })).toContain("Waiting for the benchmark runner.");
    expect(render({ status: "error", message: "boom" })).toContain("Benchmark failed: boom");
  });
});

describe("TimingTable", () => {
  it("shows median with min–max, a dash for unmeasured cells, and the total", () => {

    const html = renderToStaticMarkup(
      <TimingTable
        byMethod={{
          X25519: { timings: { kex: { median: 40, min: 39, max: 41 }, custom: { median: 1, min: 1, max: 1 } }, totalUs: 90 },
          "ML-KEM-512": { timings: { encaps: { median: 12, min: 11, max: 13 } }, totalUs: null },
        }}
      />,
    );

    expect(html).toContain("40 µs");
    expect(html).toContain("39 µs – 41 µs");
    expect(html).toContain("custom"); 
    expect(html).toContain("—");
    expect(html).toContain("90 µs");
  });
});

describe("ComparisonSection", () => {
  it("asks for a Send before anything exists", () => {
    const html = renderToStaticMarkup(<ComparisonSection results={[]} failed={[]} byMethod={{}} />);
    expect(html).toContain("Send a message to compare");
  });

  it("shows real sizes, 'Not measured yet' for time, and a waiting time chart", () => {
    const html = renderToStaticMarkup(<ComparisonSection results={results} failed={[]} byMethod={{}} />);

    for (const r of results) expect(html).toContain(`${r.totalBytes.toLocaleString("en-US")} B`);
    expect(html).toContain("Not measured yet");
    expect(html).toContain("Waiting for benchmark timings");
  });

  it("lists a failed method as failed", () => {
    const html = renderToStaticMarkup(
      <ComparisonSection results={results.slice(1)} failed={["ML-KEM-512"]} byMethod={{}} />,
    );
    expect(html).toContain("✗ Failed");
  });
});

describe("DataBreakdown and ExchangeSteps", () => {
  it("shows every transmitted item with its direction and real size", () => {
    const html = renderToStaticMarkup(<DataBreakdown results={results} />);

    expect(html).toContain("ML-KEM ciphertext");
    expect(html).toContain("Bob public key");
    expect(html).toContain("Alice → Bob");
    expect(html).toContain("Bob → Alice");
    expect(html).toContain(`${results[0].totalBytes.toLocaleString("en-US")} B`);
  });

  it("renders the steps for the first method by default", () => {
    const html = renderToStaticMarkup(<ExchangeSteps results={results} />);

    expect(html).toContain("Alice generates an ML-KEM-512 key pair.");
    expect(html).toContain("Animated live exchange");
    expect(html).toContain("✓ Tag valid, message decrypted correctly");
  });

  it("render nothing before a Send", () => {
    expect(renderToStaticMarkup(<DataBreakdown results={[]} />)).toBe("");
    expect(renderToStaticMarkup(<ExchangeSteps results={[]} />)).toBe("");
  });
});
