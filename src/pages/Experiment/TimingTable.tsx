import { METHODS } from "../../shared/constants";
import { formatUs } from "./comparison";
import type { BenchmarkTimings } from "./runBenchmark";

const KNOWN_OPERATIONS = ["keygen", "encaps", "decaps", "kex", "hkdf", "encrypt", "decrypt"];

export default function TimingTable({ byMethod }: { byMethod: BenchmarkTimings }) {
  const measured = new Set(METHODS.flatMap((m) => Object.keys(byMethod[m]?.timings ?? {})));
  const operations = [
    ...KNOWN_OPERATIONS.filter((op) => measured.has(op)),
    ...[...measured].filter((op) => !KNOWN_OPERATIONS.includes(op)).sort(),
  ];

  return (
    <div className="table-wrap">
      <table>
        <caption className="table-caption">
          Median time per call in microseconds (µs), with the fastest–slowest sample below. Lower is faster.
        </caption>
        <thead>
          <tr>
            <th>Operation</th>
            {METHODS.map((m) => (
              <th key={m}>{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {operations.map((op) => (
            <tr key={op}>
              <th scope="row">{op}</th>
              {METHODS.map((m) => {
                const timing = byMethod[m]?.timings[op];
                return (
                  <td key={m}>
                    {timing ? (
                      <>
                        {formatUs(timing.median)}
                        <span className="sub">
                          {formatUs(timing.min)} – {formatUs(timing.max)}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="total-row">
            <th scope="row">Total</th>
            {METHODS.map((m) => {
              const total = byMethod[m]?.totalUs;
              return <td key={m}>{total ? formatUs(total) : "—"}</td>;
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
