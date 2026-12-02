import type { MethodName, MethodResult } from "../../shared/types";
import type { MethodState } from "./runAll";

const TAG_BYTES = 16;

function bytesOf(result: MethodResult, label: string): number | undefined {
  return result.transmitted.find((item) => item.label === label)?.bytes;
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={ok ? "check check-ok" : "check check-fail"}>
      <span aria-hidden="true">{ok ? "✓" : "✗"}</span> {label}
      <span className="visually-hidden">{ok ? " (passed)" : " (failed)"}</span>
    </li>
  );
}

function DoneBody({ result }: { result: MethodResult }) {
  const { correct, decryptedMessage } = result;
  const nonceBytes = bytesOf(result, "AES-GCM IV");
  const sealedBytes = bytesOf(result, "AES-GCM ciphertext + tag");

  let aliceSaw: string;
  if (!correct.tagValid) {
    aliceSaw = "Alice rejected the message and decrypted nothing.";
  } else if (decryptedMessage === "") {
    aliceSaw = "Alice decrypted an empty message.";
  } else {
    aliceSaw = `Alice decrypted: “${decryptedMessage ?? ""}”`;
  }

  return (
    <>
      <ul className="checks">
        <Check ok={correct.secretsMatch} label="Shared secrets match" />
        <Check
          ok={correct.tagValid}
          label={correct.tagValid ? "Authentication tag valid" : "Authentication tag rejected"}
        />
        <Check ok={correct.plaintextMatches} label="Decrypted message matches the original" />
      </ul>
      <p className="decrypted">{aliceSaw}</p>
      {nonceBytes !== undefined && sealedBytes !== undefined && (
        <p className="hint">
          Nonce {nonceBytes} B · ciphertext {Math.max(sealedBytes - TAG_BYTES, 0)} B + {TAG_BYTES} B tag
        </p>
      )}
      {Object.keys(result.timings).length === 0 && <p className="hint">Timing: Not measured yet</p>}
    </>
  );
}

export default function MethodCard({ method, state }: { method: MethodName; state: MethodState }) {
  const { result } = state;
  const allOk =
    state.status === "done" &&
    result !== undefined &&
    result.correct.secretsMatch &&
    result.correct.tagValid &&
    result.correct.plaintextMatches;

  let badge = "Not run yet";
  let badgeClass = "badge";
  if (state.status === "running") badge = "Running…";
  if (state.status === "error") {
    badge = "Failed";
    badgeClass = "badge badge-fail";
  }
  if (state.status === "done") {
    badge = allOk ? "Worked" : "Problem";
    badgeClass = allOk ? "badge badge-ok" : "badge badge-fail";
  }

  return (
    <article className="card method-card" aria-label={method}>
      <header className="method-card-header">
        <h3>{method}</h3>
        <span className={badgeClass}>{badge}</span>
      </header>

      {state.status === "idle" && <p className="hint">Press Send to run this method.</p>}
      {state.status === "running" && <p role="status">Running this method…</p>}
      {state.status === "error" && (
        <p className="error-text" role="alert">
          This method failed: {state.error}
        </p>
      )}
      {state.status === "done" && result && <DoneBody result={result} />}
    </article>
  );
}