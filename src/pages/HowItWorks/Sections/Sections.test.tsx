import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ML_DSA_SIZES } from "../../../attacker";
import { EXPECTED_SIZES } from "../../../shared/constants";
import { GLOSSARY } from "../Glossary/glossaryData";
import { linkedTerms } from "../Mlkem/mlkemStepsData";
import HowItWorksPage from "../HowItWorksPage";
import { x25519Steps } from "./x25519StepsData";

describe("X25519 in 5 steps: content", () => {
    it("has 5 numbered steps in the Alice, network, Bob, network, Alice order", () => {
        const rows = x25519Steps();
        expect(rows.map((r) => r.n)).toEqual([1, 2, 3, 4, 5]);
        expect(rows.map((r) => r.column)).toEqual(["alice", "net", "bob", "net", "alice"]);
        expect(rows[1].direction).toBe("toBob");
        expect(rows[3].direction).toBe("toAlice");
    });

    it("takes the public key size from EXPECTED_SIZES", () => {
        const text = (n: number) =>
            x25519Steps()[n].text.map((p) => (typeof p === "string" ? p : p.text)).join("");
        expect(text(1)).toContain(`${EXPECTED_SIZES.X25519.pk} B`);
        expect(text(3)).toContain(`${EXPECTED_SIZES.X25519.pk} B`);
    });

    it("every linked term has a glossary entry", () => {
        const ids = GLOSSARY.map((g) => g.id);
        linkedTerms(x25519Steps()).forEach((term) => expect(ids).toContain(term));
    });
});

describe("glossary", () => {
    it("has unique ids", () => {
        const ids = GLOSSARY.map((g) => g.id);
        expect(new Set(ids).size).toBe(ids.length);
    });
});

describe("How it works page", () => {
    const html = renderToStaticMarkup(
        <MemoryRouter>
            <HowItWorksPage />
        </MemoryRouter>,
    );

    it("shows every section", () => {
        for (const title of [
            "Why post-quantum?",
            "ML-KEM in 5 steps",
            "X25519 in 5 steps",
            "What AES-256-GCM does",
            "Why signatures stop a man-in-the-middle",
            "What each attack showed",
            "Glossary",
        ]) {
            expect(html).toContain(title);
        }
    });

    it("shows the real ML-DSA sizes", () => {
        expect(html).toContain(`${ML_DSA_SIZES.publicKey.toLocaleString("en-US")} B`);
        expect(html).toContain(`${ML_DSA_SIZES.signature.toLocaleString("en-US")} B`);
    });

    it("links every glossary term used on the page to an existing entry", () => {
        const ids = new Set(GLOSSARY.map((g) => g.id));
        const hrefs = [...html.matchAll(/href="#(g-[a-z0-9-]+)"/g)].map((m) => m[1]);
        expect(hrefs.length).toBeGreaterThan(0);
        hrefs.forEach((id) => expect(ids.has(id as (typeof GLOSSARY)[number]["id"])).toBe(true));
    });
});
