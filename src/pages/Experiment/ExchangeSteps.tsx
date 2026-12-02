import LiveExchange from "../../animation/LiveExchange";
import type { MethodResult } from "../../shared/types";

type Props = {
  results: MethodResult[];
  /** true once the viewer has finished or skipped the animation; false again on Replay or a new Send. */
  onFinishedChange?: (finished: boolean) => void;
};

/** The live exchange for the last Send. Renders nothing before a Send. */
export default function ExchangeSteps({ results, onFinishedChange }: Props) {
  if (results.length === 0) return null;

  // Every Send makes new random keys, so their bytes identify the run: a new Send restarts the animation.
  const runId = results.map((r) => r.transmitted[0]?.hex ?? r.method).join("|");

  return (
    <LiveExchange
      key={runId}
      results={results}
      message={results[0].decryptedMessage ?? ""}
      onFinishedChange={onFinishedChange}
    />
  );
}
