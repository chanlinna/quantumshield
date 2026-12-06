import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CorrectnessSummary } from "../../crypto/correctness";
import { RunProvider } from "../../state/RunContext";
import type { MethodResult } from "../../shared/types";
import CorrectnessTable from "./CorrectnessTable";
import ExperimentPage from "./ExperimentPage";
import MethodCard from "./MethodCard";

const goodResult: MethodResult = {
  method: "X25519",
  correct: { secretsMatch: true, tagValid: true, plaintextMatches: true },
  decryptedMessage: "Hello Alice!",
  transmitted: [
    { label: "AES-GCM IV", from: "Bob", bytes: 12, hex: "00" },
    { label: "AES-GCM ciphertext + tag", from: "Bob", bytes: 28, hex: "00" },
  ],
  timings: {},
  totalUs: 0,
  totalBytes: 40,
};

describe("ExperimentPage (first render)", () => {
  const html = renderToStaticMarkup(
    <RunProvider>
      <ExperimentPage />
    </RunProvider>,
  );

  it("shows the Bob to Alice message box with the default message", () => {
    expect(html).toContain("Message from Bob to Alice");
    expect(html).toMatch(/<input[^>]*id="message"[^>]*value="Hello Alice!"/);
  });

  it("shows the empty state before the first run", () => {
    expect(html).toContain("to see the result.");
    expect(html).toContain("<b>Run all tests</b>");
  });

  it("enables Run all tests", () => {
    expect(html).toMatch(/<button[^>]*class="btn btn-primary"[^>]*>Run all tests<\/button>/);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Run all tests<\/button>/);
  });

  it("shows the Eve picker with Off selected and only the three tests that need no Eve", () => {
    expect(html).toContain("Eve on the network");
    for (const mode of ["Off", "Eavesdropping", "Tampering", "Man-in-the-middle", "Replay"]) {
      expect(html).toContain(`<span>${mode}</span>`);
    }
    expect(html).toMatch(/<input type="radio" name="eve" checked="" value="off"/);
    for (const test of ["Correctness", "Performance", "Overhead"]) expect(html).toContain(`. ${test}</span>`);
    expect(html).not.toContain("Attack Simulation");
    expect(html).not.toContain("Limitations");
  });

  it("shows no run progress before the first run", () => {
    expect(html).not.toContain("tb-prog");
  });
});

describe("MethodCard", () => {
  it("shows a loading state", () => {
    const html = renderToStaticMarkup(<MethodCard method="X25519" state={{ status: "running" }} />);
    expect(html).toContain("Running");
  });

  it("shows only its own error", () => {
    const html = renderToStaticMarkup(
      <MethodCard method="ML-KEM-512" state={{ status: "error", error: "boom" }} />,
    );
    expect(html).toContain("This method failed: boom");
    expect(html).toContain("Failed");
  });

  it("shows correctness, decrypted message, nonce/tag and 'Not measured yet'", () => {
    const html = renderToStaticMarkup(
      <MethodCard method="X25519" state={{ status: "done", result: goodResult }} />,
    );
    expect(html).toContain("Shared secrets match");
    expect(html).toContain("Authentication tag valid");
    expect(html).toContain("Alice decrypted: “Hello Alice!”");
    expect(html).toContain("Nonce 12 B · ciphertext 12 B + 16 B tag");
    expect(html).toContain("Not measured yet");
    expect(html).not.toContain("0 µs");
  });

  it("explains an empty message: 0 byte ciphertext plus the 16 byte tag", () => {
    const empty: MethodResult = {
      ...goodResult,
      decryptedMessage: "",
      transmitted: [
        { label: "AES-GCM IV", from: "Bob", bytes: 12, hex: "00" },
        { label: "AES-GCM ciphertext + tag", from: "Bob", bytes: 16, hex: "00" },
      ],
    };
    const html = renderToStaticMarkup(
      <MethodCard method="X25519" state={{ status: "done", result: empty }} />,
    );
    expect(html).toContain("Alice decrypted an empty message.");
    expect(html).toContain("ciphertext 0 B + 16 B tag");
  });

  it("shows a rejected tag as a problem", () => {
    const bad: MethodResult = {
      ...goodResult,
      correct: { secretsMatch: true, tagValid: false, plaintextMatches: false },
      decryptedMessage: "",
    };
    const html = renderToStaticMarkup(
      <MethodCard method="X25519" state={{ status: "done", result: bad }} />,
    );
    expect(html).toContain("Authentication tag rejected");
    expect(html).toContain("Problem");
  });
});

describe("CorrectnessTable", () => {
  const perfect: CorrectnessSummary = {
    method: "X25519",
    runs: 100,
    secretsMatched: 100,
    tagsValid: 100,
    plaintextMatched: 100,
    tamperRejected: 100,
    tamperAccepted: 0,
    errors: 0,
  };

  it("shows counts as x / 100 and derives Pass from them", () => {
    const html = renderToStaticMarkup(<CorrectnessTable summaries={[perfect]} />);
    expect(html).toContain("Tampered messages rejected");
    expect(html).toContain("100 / 100");
    expect(html).toContain("✓ Pass");
  });

  it("marks Fail and explains accepted tampered messages and errors", () => {
    const html = renderToStaticMarkup(
      <CorrectnessTable
        summaries={[{ ...perfect, tamperRejected: 97, tamperAccepted: 3, errors: 1, firstError: "oops" }]}
      />,
    );
    expect(html).toContain("97 / 100");
    expect(html).toContain("✗ Fail");
    expect(html).toContain("3 tampered message(s) were wrongly accepted");
    expect(html).toContain("first error: oops");
  });
});