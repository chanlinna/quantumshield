import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import type { MethodResult } from "../../shared/types";
import BenchmarkSection, { type BenchmarkState } from "./BenchmarkSection";
import ComparisonSection from "./ComparisonSection";
import { formatBytes, formatUs } from "./comparison";
import { byteLength, timingsForLastSend, type LastSend } from "./lastSend";
import type { BenchmarkTimings } from "./runBenchmark";

async function send(message: string): Promise<LastSend> {
  const results = await Promise.all(METHODS.map((m) => runExchange(m, message)));
  return { bytes: byteLength(message), results };
}

function benchmarkDone(messageBytes: number): BenchmarkState {
  const byMethod: BenchmarkTimings = {};
  METHODS.forEach((method, i) => {
    byMethod[method] = { timings: { keygen: { median: 100 + i, min: 99, max: 120 } }, totalUs: 500 + i };
  });
  return { status: "done", byMethod, problems: [], messageBytes };
}

function comparison(lastSend: LastSend, benchmark: BenchmarkState): string {
  const byMethod = timingsForLastSend(benchmark, lastSend.bytes);
  return renderToStaticMarkup(<ComparisonSection results={lastSend.results} failed={[]} byMethod={byMethod} />);
}

function rows(html: string): string[] {
  const table = html.slice(0, html.indexOf("</table>"));
  return [...table.matchAll(/<tr><th scope="row">(.*?)<\/tr>/g)].map((m) => m[1]);
}

function expectSameMessage(html: string, sent: LastSend, timed: boolean) {
  const shown = rows(html);
  expect(shown).toHaveLength(METHODS.length);
  sent.results.forEach((result: MethodResult, i) => {
    expect(shown[i]).toContain(formatBytes(result.totalBytes));
    if (timed) expect(shown[i]).toContain(formatUs(500 + i));
    else expect(shown[i]).toContain("Not measured yet");
  });
}

describe("benchmark timings always match the last successful Send", () => {
  it("send a short message, run the benchmark, then edit the box without sending: timings stay", async () => {
    const lastSend = await send("Hi");
    const benchmark = benchmarkDone(lastSend.bytes); // the page times lastSend.bytes = 2

    const editedBox = "This text was typed after Send and never sent";
    expect(byteLength(editedBox)).not.toBe(lastSend.bytes);

    expectSameMessage(comparison(lastSend, benchmark), lastSend, true);
  });

  it("send a different message after benchmarking: timings are withheld, not mixed", async () => {
    const first = await send("Hi");
    const benchmark = benchmarkDone(first.bytes);
    const second = await send("x".repeat(1000));

    const html = comparison(second, benchmark);

    expectSameMessage(html, second, false);
    expect(html).not.toContain(formatUs(500));
    expect(html).toContain("Speed is not compared yet");
  });

  it("send, then clear the box: the last Send and its timings are unchanged", async () => {
    const lastSend = await send("Hello Alice!");
    const benchmark = benchmarkDone(lastSend.bytes);

    const clearedBox = "";
    expect(byteLength(clearedBox)).toBe(0);

    expectSameMessage(comparison(lastSend, benchmark), lastSend, true);
  });

  it("send an empty message, then run the benchmark: a 0-byte measurement is shown", async () => {
    const lastSend = await send("");
    expect(lastSend.bytes).toBe(0);

    expectSameMessage(comparison(lastSend, benchmarkDone(0)), lastSend, true);
    expectSameMessage(comparison(lastSend, benchmarkDone(12)), lastSend, false);
  });

  it("shows timings only when the measured size equals the last Send's size", () => {
    for (const measured of [0, 2, 12, 1000]) {
      for (const sent of [0, 2, 12, 1000, null]) {
        const timings = timingsForLastSend(benchmarkDone(measured), sent);
        expect(Object.keys(timings).length > 0).toBe(sent === measured);
      }
    }
    expect(timingsForLastSend({ status: "idle" }, 2)).toEqual({});
    expect(timingsForLastSend({ status: "running", progress: null }, 2)).toEqual({});
  });
});

describe("BenchmarkSection explains which message it times", () => {
  const render = (state: BenchmarkState, lastSentBytes: number | null) =>
    renderToStaticMarkup(<BenchmarkSection state={state} onRun={() => {}} lastSentBytes={lastSentBytes} />);

  it("says which size it will time before running", () => {
    expect(render({ status: "idle" }, 2)).toContain("It will time a 2-byte test message, the size of your last Send.");
  });

  it("explains a measurement that no longer matches the last Send", () => {
    const html = render(benchmarkDone(2), 1000);

    expect(html).toContain("measured with a 2-byte message, but your last Send was 1000 bytes");
    expect(html).toContain("Measured with a 2-byte test message.");
  });

  it("shows no warning when the sizes match", () => {
    expect(render(benchmarkDone(12), 12)).not.toContain("but your last Send was");
  });
});
