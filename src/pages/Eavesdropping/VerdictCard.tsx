import { verdictDetail, type Era } from "../../attacker";
import type { MethodName } from "../../shared/types";

type Props = {
    method: MethodName;
    era: Era;
    message?: string;
};

export default function VerdictCard({ method, era, message }: Props) {
  const v = verdictDetail(method, era);
    return (
        <div className={v.safe ? "card ev-verdict" : "card ev-verdict is-unsafe"}>
            <h3>
                <span className={v.safe ? "badge badge-ok" : "badge badge-fail"}>
                    {v.safe ? "Safe" : "Broken"}
                </span>{" "}
                {v.headline}
            </h3>
            <p>{v.reason}</p>
            {!v.safe && message !== undefined && (
                <p>
                    <code className="ev-recovered">Recovered: "{message}"</code>{" "}
                    <span className="badge">Simulation for teaching</span>
                </p>
            )}
        </div>
    );
}
