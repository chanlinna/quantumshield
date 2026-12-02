import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EXPECTED_SIZES } from "../../../shared/constants";
import MlkemSteps from "./MlkemSteps";
import { MLKEM_GLOSSARY, linkedTerms, mlkemSteps } from "./mlkemStepsData";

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
    const ids = MLKEM_GLOSSARY.map((g) => g.id);
    linkedTerms(mlkemSteps()).forEach((term) => expect(ids).toContain(term));
  });

  it("glossary ids are unique and use the mock's g-… naming", () => {
    const ids = MLKEM_GLOSSARY.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^g-[a-z]+$/));
  });

  it("links the key terms from the issue: KEM ideas, encapsulation, decapsulation", () => {
    const terms = linkedTerms(mlkemSteps());
    expect(terms).toEqual(expect.arrayContaining(["g-keys", "g-encaps", "g-decaps", "g-ciphertext", "g-secret"]));
  });
});

describe("ML-KEM in 5 steps: rendered section", () => {
  const html = renderToStaticMarkup(<MlkemSteps />);

  it("shows the title, the three columns and all 5 steps", () => {
    expect(html).toContain("ML-KEM in 5 steps");
    ["Bob", "Network (Eve sees this)", "Alice"].forEach((c) => expect(html).toContain(c));
    [1, 2, 3, 4, 5].forEach((n) => expect(html).toContain(`<b class="mk-n">${n}.</b>`));
  });

  it("every term link points at an anchor that exists on the page", () => {
    const hrefs = [...html.matchAll(/href="#(g-[a-z]+)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(0);
    hrefs.forEach((id) => expect(html).toContain(`id="${id}"`));
  });

  it("'In plain words' and 'ML-KEM terms' sit behind one closed 'Read more' link", () => {
    const panels = [...html.matchAll(/<details class="mk-more"[^>]*>/g)].map((m) => m[0]);
    expect(panels).toHaveLength(1);
    expect(panels[0]).not.toContain("open");
    expect(html).toContain(`Read more: in plain words · ${MLKEM_GLOSSARY.length} terms explained`);
  });

  it("the explanation and every glossary entry are inside that panel, so links must open it", () => {
    const panel = html.slice(html.indexOf('<details class="mk-more"'));
    expect(panel).toContain("In plain words");
    expect(panel).toContain('id="mlkem-glossary"');
    MLKEM_GLOSSARY.forEach((g) => expect(panel).toContain(`id="${g.id}"`));
  });

  it("labels each cell for the phone layout", () => {
    expect(html).toContain('data-label="Alice → Bob (Eve sees this)"');
    expect(html).toContain('data-label="Bob → Alice (Eve sees this)"');
  });
});
