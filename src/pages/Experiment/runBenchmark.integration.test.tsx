import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OPERATIONS, runExperiments, totalUsFor } from "../../benchmark/runExperiments";
import { METHODS } from "../../shared/constants";
import { extractTimings } from "./runBenchmark";
import TimingTable from "./TimingTable";

describe("Role 1's real runExperiments output", () => {
  it("is read without problems, with every operation and Role 1's total", async () => {
    const output = await runExperiments({ messageBytes: 20, settings: { runs: 3, batch: 2, warmup: 1 } });

    const { byMethod, problems } = extractTimings(output);

    expect(problems).toEqual([]);
    for (const method of METHODS) {
      const measured = byMethod[method];
      expect(Object.keys(measured?.timings ?? {}).sort()).toEqual([...OPERATIONS[method]].sort());
      expect(measured?.totalUs).toBe(totalUsFor(method, measured?.timings ?? {}));
      expect(measured?.totalUs).toBeGreaterThan(0);
    }

    const html = renderToStaticMarkup(<TimingTable byMethod={byMethod} />);
    for (const operation of new Set(METHODS.flatMap((m) => OPERATIONS[m]))) {
      expect(html).toContain(`<th scope="row">${operation}</th>`);
    }
  }, 60_000);

  it("also works for the 0-byte message of an empty Send", async () => {
    const output = await runExperiments({ messageBytes: 0, settings: { runs: 3, batch: 2, warmup: 1 } });

    const { byMethod, problems } = extractTimings(output);

    expect(problems).toEqual([]);
    for (const method of METHODS) expect(byMethod[method]?.totalUs).toBeGreaterThan(0);
  }, 60_000);
});
