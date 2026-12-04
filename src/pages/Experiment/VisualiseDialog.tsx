import { useEffect, useRef } from "react";
import type { MethodResult } from "../../shared/types";
import type { RunAttack } from "../../state/RunContext";
import ExchangeSteps from "./ExchangeSteps";

/**
 * The "Visualise exchange" window. It only opens and closes a <dialog>; the animation inside is the
 * existing ExchangeSteps / LiveExchange, used unchanged.
 */
export default function VisualiseDialog({
  open,
  onClose,
  results,
  attack = null,
}: {
  open: boolean;
  onClose: () => void;
  results: MethodResult[];
  /** Eve's setup and outcomes from the same run, so the animation starts on that attack. */
  attack?: RunAttack | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="visualise-dialog" aria-label="Visualise exchange" onClose={onClose}>
      {/* LiveExchange draws its own "Visualise exchange" heading, so this bar only holds Close. */}
      <div className="visualise-head">
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
      {/* Mounted only while open, so the animation starts from the beginning each time. */}
      <div className="visualise-body">{open && <ExchangeSteps results={results} eve={attack?.eve} eveResult={attack?.eveResult} />}</div>
    </dialog>
  );
}
