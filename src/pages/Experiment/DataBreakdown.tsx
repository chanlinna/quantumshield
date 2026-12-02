import { METHODS } from "../../shared/constants";
import type { MethodResult } from "../../shared/types";
import { formatBytes } from "./comparison";

const ITEM_ORDER = [
  "Alice public key",
  "Bob public key",
  "ML-KEM ciphertext",
  "AES-GCM IV",
  "AES-GCM ciphertext + tag",
];
export default function DataBreakdown({ results }: { results: MethodResult[] }) {
  if (results.length === 0) return null;

  const items: { label: string; from: string }[] = [];
  for (const result of results) {
    for (const item of result.transmitted) {
      if (!items.some((known) => known.label === item.label)) {
        items.push({ label: item.label, from: item.from });
      }
    }
  }
  const rank = (label: string) => {
    const index = ITEM_ORDER.indexOf(label);
    return index === -1 ? ITEM_ORDER.length : index;
  };
  items.sort((a, b) => rank(a.label) - rank(b.label));
  const shown = METHODS.filter((m) => results.some((r) => r.method === m));

  return (
    <section className="card">
      <h2>Data breakdown</h2>
      <p className="hint">What Bob and Alice sent over the network, in bytes. All of it is public; no key or secret is sent.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              {shown.map((m) => (
                <th key={m}>{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(({ label, from }) => (
              <tr key={label}>
                <th scope="row">
                  {label}
                  <span className="sub">{from === "Bob" ? "Bob → Alice" : "Alice → Bob"}</span>
                </th>
                {shown.map((m) => {
                  const bytes = results
                    .find((r) => r.method === m)
                    ?.transmitted.find((t) => t.label === label)?.bytes;
                  return <td key={m}>{bytes === undefined ? "—" : formatBytes(bytes)}</td>;
                })}
              </tr>
            ))}
            <tr className="total-row">
              <th scope="row">Total</th>
              {shown.map((m) => (
                <td key={m}>{formatBytes(results.find((r) => r.method === m)?.totalBytes ?? 0)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
