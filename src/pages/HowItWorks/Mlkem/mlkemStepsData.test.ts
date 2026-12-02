import { describe, expect, it } from "vitest";
import { EXPECTED_SIZES } from "../../../shared/constants";
import { GLOSSARY } from "../Glossary/glossaryData";
import { linkedTerms, mlkemSteps } from "./mlkemStepsData";

describe("ML-KEM in 5 steps: content", () => {
  it("has 5 steps, numbered 1 to 5", () => {
    expect(mlkemSteps().map((r) => r.n)).toEqual([1, 2, 3, 4, 5]);
  });

  it("follows the ML-KEM order: Alice makes keys, Bob locks, Alice unlocks", () => {
    expect(mlkemSteps().map((r) => r.column)).toEqual(["alice", "net", "bob", "net", "alice"]);
    const [, pk, , ct] = mlkemSteps();
    expect(pk.direction).toBe("toBob");
    expect(ct.direction).toBe("toAlice");
  });

  it.each(["ML-KEM-512", "ML-KEM-768"] as const)("%s sizes come from EXPECTED_SIZES", (variant) => {
    const text = (n: number) =>
      mlkemSteps(variant)[n].text.map((p) => (typeof p === "string" ? p : p.text)).join("");
    const { pk, ct } = EXPECTED_SIZES[variant];
    expect(text(1)).toContain(`${pk.toLocaleString("en-US")} B`);
    expect(text(3)).toContain(`${ct!.toLocaleString("en-US")} B`);
  });
});

describe("ML-KEM in 5 steps: glossary links", () => {
  it("every linked term has a glossary entry", () => {
    const ids = GLOSSARY.map((g) => g.id);
    linkedTerms(mlkemSteps()).forEach((term) => expect(ids).toContain(term));
  });

  it("glossary ids are unique and use the g-… naming", () => {
    const ids = GLOSSARY.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^g-[a-z]+$/));
  });

  it("links the key terms from the issue: KEM ideas, encapsulation, decapsulation", () => {
    const terms = linkedTerms(mlkemSteps());
    expect(terms).toEqual(expect.arrayContaining(["g-keys", "g-encaps", "g-decaps", "g-ciphertext", "g-secret"]));
  });
});
