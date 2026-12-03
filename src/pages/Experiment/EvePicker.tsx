import type { EveMode, EveSetup, TamperTarget } from "./eveAttack";

const MODES: [EveMode, string][] = [
  ["off", "Off"],
  ["listen", "Eavesdropping"],
  ["tamper", "Tampering"],
  ["mitm", "Man-in-the-middle"],
  ["replay", "Replay"],
];

const TARGETS: [TamperTarget, string][] = [
  ["ciphertext", "Ciphertext"],
  ["tag", "Authentication tag"],
  ["nonce", "Nonce"],
  ["kx", "Key exchange value"],
];

type Option = { value: string; label: string };

/** A row of radio buttons styled as one segmented control. */
function Segmented({
  name,
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  name: string;
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={`tb-seg ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value}>
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}

const onOff = (on: string): Option[] => [
  { value: "0", label: "None" },
  { value: "1", label: on },
];

/** "Eve on the network", plus the target or defence for the chosen attack. */
export default function EvePicker({ setup, onChange }: { setup: EveSetup; onChange: (setup: EveSetup) => void }) {
  return (
    <div className="tb-setup">
      <span className="tb-setup-label">Eve on the network</span>
      <Segmented
        name="eve"
        label="Eve on the network"
        options={MODES.map(([value, label]) => ({ value, label }))}
        value={setup.mode}
        onChange={(mode) => onChange({ ...setup, mode: mode as EveMode })}
      />

      {setup.mode === "tamper" && (
        <>
          <span className="tb-setup-sub">Eve changes the</span>
          <Segmented
            name="target"
            label="Eve changes the"
            options={TARGETS.map(([value, label]) => ({ value, label }))}
            value={setup.target}
            onChange={(target) => onChange({ ...setup, target: target as TamperTarget })}
          />
        </>
      )}
      {setup.mode === "mitm" && (
        <>
          <span className="tb-setup-sub">Defence</span>
          <Segmented
            name="signed"
            label="Man-in-the-middle defence"
            className="tb-seg-defence"
            options={onOff("ML-DSA signature on Alice's key")}
            value={setup.signed ? "1" : "0"}
            onChange={(v) => onChange({ ...setup, signed: v === "1" })}
          />
        </>
      )}
      {setup.mode === "replay" && (
        <>
          <span className="tb-setup-sub">Defence</span>
          <Segmented
            name="sequence"
            label="Replay defence"
            className="tb-seg-defence"
            options={onOff("Sequence number")}
            value={setup.sequence ? "1" : "0"}
            onChange={(v) => onChange({ ...setup, sequence: v === "1" })}
          />
        </>
      )}
    </div>
  );
}
