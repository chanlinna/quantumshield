import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { runAllAttacks, runPassive, type AttackOutcome, type Era } from "../../attacker";
import { EveAvatar } from "../../components/avatars/Avatars";
import { METHODS } from "../../shared/constants";
import type { MethodName, MethodResult } from "../../shared/types";
import { useRun } from "../../state/RunContext";
import CapturedTable from "./CapturedTable";
import Scoreboard from "./Scoreboard";
import SummaryTable from "./SummaryTable";
import AttackTheatre from "./theatre/AttackTheatre";
import { useAsync } from "../../attacker/useAsync";
import VerdictCard from "./VerdictCard";
import "./eavesdropping.css";

type Tab = "passive" | "mitm" | "tampering" | "replay";

const TABS: { key: Tab; label: string }[] = [
    { key: "passive", label: "Passive listening" },
    { key: "mitm", label: "Man-in-the-middle" },
    { key: "tampering", label: "Tampering" },
    { key: "replay", label: "Replay" },
];

const TAMPER_TARGETS = ["Encrypted message", "Authentication tag", "IV", "Key exchange"] as const;

const AT = { mitm: 0, tampering: 2, replay: 6 } as const;

const DEFAULT_MESSAGE = "Hello Alice!";

export default function EavesdroppingPage() {
    const { results } = useRun();
    return <EavesdroppingView results={results} />;
}

export function EavesdroppingView({ results }: { results: MethodResult[] | null }) {
    const [selected, setSelected] = useState<MethodName | null>(null);
    const [tab, setTab] = useState<Tab>("passive");
    const [era, setEra] = useState<Era>("classical");
    const [authenticated, setAuthenticated] = useState(false);
    const [tamperIndex, setTamperIndex] = useState(0);
    const [replayProtected, setReplayProtected] = useState(false);
    const theatreRef = useRef<HTMLDivElement>(null);

    const result = results?.find((r) => r.method === selected) ?? results?.[0];
    const method = result?.method;
    const message = result?.decryptedMessage ?? DEFAULT_MESSAGE;

    const attacks = useAsync(() => (method ? runAllAttacks(method, message) : Promise.resolve(null)), [method, message]);
    const passive = useAsync(() => (method ? runPassive(method, message) : Promise.resolve(null)), [method, message]);
    const passiveAll = useAsync(
        async () => {
            const entries = await Promise.all(METHODS.map(async (m) => [m, await runPassive(m, message)] as const));
            return Object.fromEntries(entries) as Record<MethodName, AttackOutcome[]>;
        },
        [message],
    );

  function watch(index: number) {
    const outcome = attacks.data?.[index];
    if (!outcome) return;
    setTab(outcome.attack === "eavesdropping" ? "passive" : (outcome.attack as Tab));
    if (outcome.attack === "mitm") setAuthenticated(index === AT.mitm + 1);
    if (outcome.attack === "tampering") setTamperIndex(index - AT.tampering);
    if (outcome.attack === "replay") setReplayProtected(index === AT.replay + 1);
    theatreRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

    const active =
        tab === "mitm"
            ? attacks.data?.[AT.mitm + (authenticated ? 1 : 0)]
            : tab === "tampering"
                ? attacks.data?.[AT.tampering + tamperIndex]
                : tab === "replay"
                    ? attacks.data?.[AT.replay + (replayProtected ? 1 : 0)]
                    : undefined;

    return (
        <section className="eavesdropping">
            <h1>Eavesdropping</h1>
            <p className="lead">See what Eve can and cannot do with your last message</p>

            {!results || !result || !method ? (
                <section className="preview">
                    <h2>Nothing captured yet</h2>
                    <p>
                        Eve has nothing to look at yet. <Link to="/">Send a message on the Experiment page</Link> first, then
                        come back to see what she captured.
                    </p>
                </section>
            ) : (
                <>
                    <p className="notice">
                        <b>Your last Send:</b> “{message}”. Every attack below runs on this message with real keys and real
                        encryption in your browser. Press <b>Next step</b> to watch it happen.
                    </p>

                    <div className="ev-toolbar">
                        <div className="segmented" role="group" aria-label="Method">
                            {results.map((r) => (
                                <button
                                    key={r.method}
                                    type="button"
                                    className="seg"
                                    aria-pressed={r.method === method}
                                    onClick={() => setSelected(r.method)}
                                >
                                    {r.method}
                                </button>
                            ))}
                        </div>
                        <div className="segmented" role="group" aria-label="Attack">
                            {TABS.map((t) => (
                                <button key={t.key} type="button" className="seg" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div ref={theatreRef} className="ev-anchor" />

                    {tab === "passive" && (
                        <>
                            <h2 className="ev-heading">
                                <EveAvatar size={32} /> What Eve captured
                            </h2>
                            <CapturedTable result={result} />

                            <h2>Can Eve read the message?</h2>
                            <div className="segmented" role="group" aria-label="When">
                                <button type="button" className="seg" aria-pressed={era === "classical"} onClick={() => setEra("classical")}>
                                    Today (classical computer)
                                </button>
                                <button type="button" className="seg" aria-pressed={era === "quantum"} onClick={() => setEra("quantum")}>
                                    Future quantum computer
                                </button>
                            </div>
                            <Loaded state={passive}>
                                {(outcomes) => {
                                    const outcome = outcomes[era === "classical" ? 0 : 1];
                                    return (
                                        <>
                                            <AttackTheatre key={`${method}-${era}-${message}`} outcome={outcome} />
                                            <VerdictCard outcome={outcome} era={era} />
                                        </>
                                    );
                                }}
                            </Loaded>
                            <p className="hint">
                                Why this matters: harvest now, decrypt later. Traffic recorded today can be decrypted once a large
                                quantum computer exists.
                            </p>
                            <Loaded state={passiveAll}>{(all) => <SummaryTable results={results} passive={all} />}</Loaded>
                        </>
                    )}

                    {tab === "mitm" && (
                        <>
                            <label className="ev-check">
                                <input type="checkbox" checked={authenticated} onChange={(e) => setAuthenticated(e.target.checked)} />
                                Alice signs her public key (ML-DSA) and Bob verifies it
                            </label>
                            <Loaded state={attacks}>{() => active && <AttackTheatre key={`${method}-mitm-${authenticated}-${message}`} outcome={active} />}</Loaded>
                        </>
                    )}

                    {tab === "tampering" && (
                        <>
                            <div className="segmented" role="group" aria-label="What Eve changes">
                                {TAMPER_TARGETS.map((label, i) => (
                                    <button key={label} type="button" className="seg" aria-pressed={tamperIndex === i} onClick={() => setTamperIndex(i)}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <Loaded state={attacks}>{() => active && <AttackTheatre key={`${method}-tamper-${tamperIndex}-${message}`} outcome={active} />}</Loaded>
                        </>
                    )}

                    {tab === "replay" && (
                        <>
                            <label className="ev-check">
                                <input type="checkbox" checked={replayProtected} onChange={(e) => setReplayProtected(e.target.checked)} />
                                Alice checks a sequence number inside each message
                            </label>
                            <Loaded state={attacks}>{() => active && <AttackTheatre key={`${method}-replay-${replayProtected}-${message}`} outcome={active} />}</Loaded>
                        </>
                    )}

                    <h2>All attacks on your message</h2>
                    <p className="hint">Computed live for {method}. Press Watch to play any row as an animation.</p>
                    <Loaded state={attacks}>{(outcomes) => <Scoreboard outcomes={outcomes} onWatch={watch} />}</Loaded>
                </>
            )}
        </section>
    );
}

function Loaded<T>({ state, children }: { state: { data: T | null; error: string | null }; children: (data: T) => React.ReactNode }) {
    if (state.error) {
        return (
            <p className="error-text" role="alert">
                The simulation could not finish: {state.error}
            </p>
        );
    }
    if (!state.data) return <p className="hint">Running the attack…</p>;
    return <>{children(state.data)}</>;
}
