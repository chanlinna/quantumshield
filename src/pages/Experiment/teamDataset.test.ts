import { describe, expect, it } from "vitest";
import { totalUsFor } from "../../benchmark/runExperiments";
import { datasetTimings, parseDatasetCsv, TEAM_DATASETS } from "./teamDataset";

const SAMPLE = `# QuantumShield benchmark dataset (issue #8)
# date: 2026-12-02T09:13:52.976Z
# machine: Test laptop

# Timings
method,operation,message_bytes,median_us,min_us,max_us,runs,batch
X25519,keygen,20,10.00,9.00,11.00,30,100
X25519,kex,20,20.00,19.00,21.00,30,100
X25519,hkdf,20,1.00,1.00,1.00,30,100
X25519,encrypt,20,2.00,2.00,2.00,30,100
X25519,decrypt,20,3.00,3.00,3.00,30,100
X25519,keygen,200,12.00,11.00,13.00,30,100

# Bytes sent over the network
method,message_bytes,public_key_bytes
X25519,20,32
`;

describe("parseDatasetCsv", () => {
  it("reads the header lines and only the timings table", () => {
    const { info, rows } = parseDatasetCsv(SAMPLE);
    expect(info.machine).toBe("Test laptop");
    expect(info.date).toBe("2026-12-02T09:13:52.976Z");
    expect(rows).toHaveLength(6);
    expect(rows[1]).toEqual({ method: "X25519", operation: "kex", messageBytes: 20, median: 20, min: 19, max: 21 });
  });
});

describe("datasetTimings", () => {
  it("uses the closest message size and totals one exchange with totalUsFor", () => {
    const { rows } = parseDatasetCsv(SAMPLE);
    const { byMethod, sizeUsed } = datasetTimings(rows, 12);
    expect(sizeUsed).toBe(20);
    // X25519: 2 × keygen + 2 × kex + 2 × hkdf + encrypt + decrypt = 20 + 40 + 2 + 2 + 3
    expect(byMethod.X25519?.totalUs).toBe(67);
    expect(datasetTimings(rows, 150).sizeUsed).toBe(200);
  });

  it("returns nothing for an empty dataset", () => {
    expect(datasetTimings([], 12)).toEqual({ byMethod: {}, sizeUsed: null });
  });
});

describe("TEAM_DATASETS (the CSV files committed in docs/)", () => {
  it("loads the Chrome and Safari datasets with all three methods", () => {
    expect(TEAM_DATASETS.map((d) => d.id)).toEqual(["chrome", "safari"]);
    for (const d of TEAM_DATASETS) {
      const { byMethod } = datasetTimings(d.rows, 12);
      for (const method of ["ML-KEM-512", "ML-KEM-768", "X25519"] as const) {
        const m = byMethod[method];
        expect(m?.totalUs).toBeGreaterThan(0);
        expect(m?.totalUs).toBe(totalUsFor(method, m!.timings));
      }
    }
  });
});
