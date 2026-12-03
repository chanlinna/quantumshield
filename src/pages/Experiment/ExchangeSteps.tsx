import { useState } from "react";
import VisualiseExchange, { type Attack } from "../../animation/VisualiseExchange";
import type { MethodResult } from "../../shared/types";

type Props = {
  results: MethodResult[];
  /** Eve's attack from the input screen; none until the Eve picker is wired in. */
  attack?: Attack;
};

/** The "Visualise exchange" button and its pop-up. Renders nothing before a Send. */
export default function ExchangeSteps({ results, attack }: Props) {
  const [open, setOpen] = useState(false);
  if (results.length === 0) return null;

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        Visualise exchange
      </button>
      <VisualiseExchange
        open={open}
        onClose={() => setOpen(false)}
        results={results}
        message={results[0].decryptedMessage ?? ""}
        attack={attack}
      />
    </>
  );
}
