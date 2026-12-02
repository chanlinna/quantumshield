import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { EXPECTED_SIZES } from "../../shared/constants";
import { makeFakeResult, makeFakeResults } from "../fixtures/fakeResults";
import { buildSteps } from "../../pages/Experiment/steps";
import {
  LAST_PHASE,
  PHASES,
  PHASE_COUNT,
  delivered,
  lanesFor,
  messageUs,
  soFar,
  speedRanks,
  wireKind,
} from "./phases";

const MSG = "Transfer approved: 2,500 USD"; // 28 bytes → 56 B sealed
const results = makeFakeResults(MSG);

describe("phases", () => {
  it("has the 6 phases from the design, in order", () => {
    expect(PHASE_COUNT).toBe(6);
    expect(PHASES.map((p) => p.label)).toEqual([
      "Make keys",
      "Send public key",
      "Create secret",
      "Send locked secret",
      "Unlock",
      "Encrypt & deliver",
    ]);
  });

  it("every phase builds lanes for all 3 methods (phase 6 is one shared lane)", () => {
    for (let p = 0; p < PHASE_COUNT; p++) {
      const lanes = lanesFor(results, p);
      expect(lanes.length).toBe(p === LAST_PHASE ? 1 : 3);
      lanes.forEach((l) => expect(l.props.length).toBeGreaterThan(0));
    }
  });

  it("X25519 shows 'Not needed' (skip) in phases 4 and 5 only", () => {
    const x = (p: number) => lanesFor(results, p).find((l) => l.key === "X25519")!;
    expect(x(3).kind).toBe("skip");
    expect(x(4).kind).toBe("skip");
    expect(x(3).skipText).toBeTruthy();
    [0, 1, 2].forEach((p) => expect(x(p).kind).not.toBe("skip"));
  });

  it("ML-KEM lanes never skip", () => {
    for (let p = 0; p < LAST_PHASE; p++) {
      lanesFor(results, p)
        .filter((l) => l.key !== "X25519")
        .forEach((l) => expect(l.kind).not.toBe("skip"));
    }
  });
});

describe("wireKind recognises the labels runExchange writes", () => {
  it.each([
    ["Alice public key", "publicKey"],
    ["Bob public key", "publicKey"],
    ["ML-KEM ciphertext", "ciphertext"],
    ["AES-GCM IV", "message"],
    ["AES-GCM ciphertext + tag", "message"],
    ["something else", null],
  ])("%s → %s", (label, kind) => {
    expect(wireKind(label)).toBe(kind);
  });
});

describe("works with the real runExchange output", () => {
  it.each(["ML-KEM-512", "ML-KEM-768", "X25519"] as const)("%s: every wire item is found", async (method) => {
    const real = await runExchange(method, MSG);
    const lane = (p: number) => lanesFor([real], p)[0];
    const size = EXPECTED_SIZES[method];

    expect(lane(1).bytes).toBe(method === "X25519" ? size.pk * 2 : size.pk);
    if (method !== "X25519") expect(lane(3).bytes).toBe(size.ct);
    expect(lane(LAST_PHASE).bytes).toBe(12 + 28 + 16);
    real.transmitted.forEach((t) => expect(wireKind(t.label)).not.toBeNull());
  });
});

describe("numbers come from MethodResult, not from the animation", () => {
  it("bytes on the wire are read from transmitted[]", () => {
    const k768 = (p: number) => lanesFor(results, p).find((l) => l.key === "ML-KEM-768")!;
    expect(k768(1).bytes).toBe(1184);
    expect(k768(3).bytes).toBe(1088);
    expect(lanesFor(results, 1).find((l) => l.key === "X25519")!.bytes).toBe(64);
    // IV 12 B + (28 B message + 16 B tag)
    expect(lanesFor(results, LAST_PHASE)[0].bytes).toBe(12 + 28 + 16);
  });

  it("a changed result changes the lane (nothing is hard-coded)", () => {
    const r = makeFakeResult("ML-KEM-768", MSG);
    r.transmitted[0].bytes = 999;
    r.timings.keygen.median = 123;
    expect(lanesFor([r], 1)[0].bytes).toBe(999);
    expect(lanesFor([r], 0)[0].us).toBe(123);
  });

  it("X25519 counts both sides' keygen and key agreement", () => {
    const x = makeFakeResult("X25519", MSG);
    expect(lanesFor([x], 0)[0].us).toBe(x.timings.keygen.median * 2);
    expect(lanesFor([x], 2)[0].us).toBe(x.timings.kex.median * 2);
  });

  it("phase 6 time = HKDF on both sides + encrypt + decrypt", () => {
    const r = results[0];
    expect(messageUs(r)).toBe(r.timings.hkdf.median * 2 + r.timings.encrypt.median + r.timings.decrypt.median);
  });
});

describe("speedRanks", () => {
  it("ranks the timed lanes from fastest to slowest", () => {
    const lanes = lanesFor(results, 0);
    const ranks = speedRanks(lanes);
    const ordered = [...ranks.entries()].sort((a, b) => a[1] - b[1]).map(([k]) => k);
    const times = ordered.map((k) => lanes.find((l) => l.key === k)!.us);
    expect(ordered).toHaveLength(3);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("does not rank network or skipped phases", () => {
    expect(speedRanks(lanesFor(results, 1)).size).toBe(0);
  });
});

describe("soFar", () => {
  it("is zero before the first phase finishes", () => {
    soFar(results, 0, false).forEach((t) => {
      expect(t.us).toBe(0);
      expect(t.bytes).toBe(0);
    });
  });

  it("after the last phase equals the full run's bytes", () => {
    soFar(results, LAST_PHASE, true).forEach((t, i) => {
      expect(t.bytes).toBe(results[i].totalBytes);
    });
  });

  it("only grows as phases finish", () => {
    let prev = soFar(results, 0, false);
    for (let p = 0; p < PHASE_COUNT; p++) {
      const now = soFar(results, p, true);
      now.forEach((t, i) => {
        expect(t.us).not.toBeNull();
        expect(t.us!).toBeGreaterThanOrEqual(prev[i].us!);
        expect(t.bytes).toBeGreaterThanOrEqual(prev[i].bytes);
      });
      prev = now;
    }
  });
});

describe("a real Send before the benchmark has run (no timings)", () => {
  const untimed = () => Promise.all((["ML-KEM-512", "ML-KEM-768", "X25519"] as const).map((m) => runExchange(m, MSG)));

  it("real results really have no timings yet", async () => {
    (await untimed()).forEach((r) => expect(Object.keys(r.timings)).toHaveLength(0));
  });

  it("timed steps are marked 'not measured', not shown as 0 ms", async () => {
    const real = await untimed();
    lanesFor(real, 0).forEach((l) => {
      expect(l.kind).toBe("op");
      expect(l.timed).toBe(false);
    });
  });

  it("no '1st fastest' ranking without real times", async () => {
    expect(speedRanks(lanesFor(await untimed(), 0)).size).toBe(0);
  });

  it("'so far' shows bytes but no time, even before the first phase ends", async () => {
    const real = await untimed();
    soFar(real, 0, false).forEach((t) => expect(t.us).toBeNull());
    soFar(real, LAST_PHASE, true).forEach((t, i) => {
      expect(t.us).toBeNull();
      expect(t.bytes).toBe(real[i].totalBytes);
    });
  });

  it("once timings arrive, times and ranks appear", () => {
    expect(lanesFor(results, 0).every((l) => l.timed)).toBe(true);
    expect(speedRanks(lanesFor(results, 0)).size).toBe(3);
    expect(soFar(results, 0, true).every((t) => t.us !== null)).toBe(true);
  });
});

describe("delivered", () => {
  it("is true only when the tag is valid and the message matches", () => {
    const ok = makeFakeResult("ML-KEM-768", MSG);
    expect(delivered(ok)).toBe(true);
    expect(delivered({ ...ok, correct: { ...ok.correct, tagValid: false } })).toBe(false);
    expect(delivered({ ...ok, correct: { ...ok.correct, plaintextMatches: false } })).toBe(false);
  });
});

describe("the animation matches the step panel", () => {
  const bytesIn = (steps: ReturnType<typeof buildSteps>, match: (label: string) => boolean) =>
    steps.flatMap((s) => s.sent).filter((t) => match(t.label)).reduce((a, t) => a + t.bytes, 0);

  it.each(["ML-KEM-512", "ML-KEM-768", "X25519"] as const)("%s: same bytes in both views", async (method) => {
    const real = await runExchange(method, MSG);
    const steps = buildSteps(real);
    const lane = (p: number) => lanesFor([real], p)[0];

    expect(lane(1).bytes).toBe(bytesIn(steps, (l) => l.endsWith("public key")));
    expect(lane(LAST_PHASE).bytes).toBe(bytesIn(steps, (l) => l.startsWith("AES-GCM")));
    if (method !== "X25519") expect(lane(3).bytes).toBe(bytesIn(steps, (l) => l === "ML-KEM ciphertext"));
  });

  it.each(["ML-KEM-512", "ML-KEM-768", "X25519"] as const)("%s: same story, step by step", async (method) => {
    const steps = buildSteps(await runExchange(method, MSG));
    const lanes = [0, 1, 2, 3, 4].map((p) => lanesFor([makeFakeResult(method, MSG)], p)[0]);
    if (method === "X25519") {
      expect(steps[0].text).toMatch(/each generate/);
      expect(lanes[0].caption).toMatch(/each make a key pair/);
      expect(lanes[3].kind).toBe("skip");
    } else {
      expect(steps[0].who).toBe("Alice");
      expect(lanes[0].caption).toMatch(/^Alice makes/);
      expect(steps[2].who).toBe("Bob");
      expect(lanes[2].caption).toMatch(/^Bob creates/);
      expect(steps[3].who).toBe("Alice");
      expect(lanes[4].caption).toMatch(/^Alice opens/);
    }
  });
});
