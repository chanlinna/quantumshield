import { ML_DSA_SIZES } from "../../../attacker";
import TermLink from "../Glossary/TermLink";
import "./howItWorks.css";

const fmt = (b: number) => `${b.toLocaleString("en-US")} B`;

export default function MitmSection() {
    return (
        <section className="card hw" aria-labelledby="mitm-title">
            <h2 id="mitm-title">Why signatures stop a man-in-the-middle</h2>
            <p>
                A key exchange gives secrecy, not identity. In a <TermLink term="g-mitm">man-in-the-middle</TermLink>{" "}
                attack, Eve swaps Alice's public key for her own. Bob then locks his secret for Eve, Eve reads everything
                and passes it on, and neither side notices. This works against every method, including ML-KEM.
            </p>
            <p>
                The fix is a <TermLink term="g-mldsa">digital signature</TermLink>. Alice signs her public key with her
                ML-DSA identity key, and Bob checks the signature against Alice's key, which he already trusts. Eve cannot
                sign her own key as Alice, so Bob rejects it and stops before sending anything.
            </p>
            <div className="hw-facts">
                <div>
                    <b>{fmt(ML_DSA_SIZES.publicKey)}</b>ML-DSA-65 public key
                </div>
                <div>
                    <b>{fmt(ML_DSA_SIZES.signature)}</b>signature on Alice's key
                </div>
            </div>
            <p>
                Two limits to know: Bob must already hold Alice's real ML-DSA key (for example from a certificate), and
                here only Alice is authenticated. Signatures move the trust problem, they do not remove it.
            </p>
        </section>
    );
}
